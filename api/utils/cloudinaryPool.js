import cloudinary from 'cloudinary';
import CloudinaryAccount from '../models/cloudinaryAccount.model.js';

/**
 * CloudinaryPool — Smart Dynamic Multi-Account Rotation Manager
 * 
 * Reads CLOUDINARY_POOL_<N>_CLOUD_NAME / API_KEY / API_SECRET from env,
 * tracks usage per account in MongoDB + short-lived in-flight reservations,
 * and dynamically maps each upload based on:
 *   1. Real credits remaining (primary major factor)
 *   2. Media type & file size (heavy/video/large files -> highest credits remaining;
 *      light/small files -> balanced across healthy clouds to preserve mega-reserves)
 *   3. Monthly upload count & monthly bytes uploaded
 *   4. Real storage & bandwidth headroom
 *   5. Reliability (consecutive failures & usage fetch health)
 * 
 * For delete operations, resolves the correct account from the cloud name
 * embedded in the Cloudinary URL.
 */

// In-memory cache of account credentials (loaded from env on init)
let accountPool = [];
let initialized = false;

// In-flight reservation tracker to avoid thundering-herd collisions on concurrent batch uploads
const RESERVATION_TTL_MS = 120 * 1000;
const inFlightReservations = new Map();

function pruneExpiredReservations(accountIndex, now = Date.now()) {
  const entries = inFlightReservations.get(accountIndex);
  if (!entries || entries.length === 0) return [];
  const active = entries.filter(e => e.expiresAt > now);
  if (active.length === 0) {
    inFlightReservations.delete(accountIndex);
  } else if (active.length !== entries.length) {
    inFlightReservations.set(accountIndex, active);
  }
  return active;
}

function getInFlightStats(accountIndex) {
  const active = pruneExpiredReservations(accountIndex);
  let bytes = 0;
  for (const entry of active) {
    bytes += entry.bytes || 0;
  }
  return { count: active.length, bytes };
}

function reserveUploadSlot(accountIndex, bytes = 0) {
  const active = pruneExpiredReservations(accountIndex);
  active.push({
    bytes: Math.max(0, Number(bytes) || 0),
    expiresAt: Date.now() + RESERVATION_TTL_MS,
  });
  inFlightReservations.set(accountIndex, active);
}

export function releaseUploadSlot(accountIndex) {
  const active = pruneExpiredReservations(accountIndex);
  if (active.length > 0) {
    active.shift();
    if (active.length === 0) {
      inFlightReservations.delete(accountIndex);
    } else {
      inFlightReservations.set(accountIndex, active);
    }
  }
}

/**
 * Load all CLOUDINARY_POOL_* env vars into memory.
 * Legacy single-account vars (CLOUDINARY_CLOUD_NAME etc.) are always
 * included as the "Fallback" account with index -1, provided their
 * cloudName doesn't duplicate a pool account.
 */
function loadAccountsFromEnv() {
  const accounts = [];

  // Try indexed pool vars: CLOUDINARY_POOL_0_CLOUD_NAME, etc.
  for (let i = 0; i < 50; i++) {
    const cloudName = process.env[`CLOUDINARY_POOL_${i}_CLOUD_NAME`];
    const apiKey = process.env[`CLOUDINARY_POOL_${i}_API_KEY`];
    const apiSecret = process.env[`CLOUDINARY_POOL_${i}_API_SECRET`];

    if (cloudName && apiKey && apiSecret) {
      accounts.push({ index: i, cloudName, apiKey, apiSecret, isFallback: false });
    }
  }

  // Always include legacy vars as "Fallback" (index -1) if they exist
  const legacyCloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const legacyApiKey = process.env.CLOUDINARY_API_KEY;
  const legacyApiSecret = process.env.CLOUDINARY_API_SECRET;

  if (legacyCloudName && legacyApiKey && legacyApiSecret) {
    const isDuplicate = accounts.some(a => a.cloudName === legacyCloudName);
    if (!isDuplicate) {
      accounts.unshift({ index: -1, cloudName: legacyCloudName, apiKey: legacyApiKey, apiSecret: legacyApiSecret, isFallback: true });
      console.log('[CloudinaryPool] ✅ Legacy fallback account included (index -1)');
    } else {
      console.log('[CloudinaryPool] Legacy vars found but cloudName already in pool — skipping fallback');
    }
  }

  if (accounts.length === 0) {
    console.log('[CloudinaryPool] ⚠️ No Cloudinary accounts found in env');
  }

  return accounts;
}

/**
 * Initialize the pool: load env vars, sync with MongoDB.
 * Called once on server startup.
 */
export async function initializePool() {
  if (initialized) return;

  // Drop any stale unique index on cloudName that may cause E11000 errors
  try {
    const collection = CloudinaryAccount.collection;
    const indexes = await collection.indexes();
    const cloudNameIndex = indexes.find(idx => idx.name === 'cloudName_1' && idx.unique);
    if (cloudNameIndex) {
      await collection.dropIndex('cloudName_1');
      console.log('[CloudinaryPool] 🗑️ Dropped stale unique index on cloudName');
    }
  } catch (err) {
    // Index may not exist, that's fine
  }

  accountPool = loadAccountsFromEnv();

  if (accountPool.length === 0) {
    console.error('[CloudinaryPool] ❌ No Cloudinary accounts configured! Check env vars.');
    return;
  }

  console.log(`[CloudinaryPool] Found ${accountPool.length} Cloudinary account(s) in env`);

  // Sync each account with MongoDB (upsert)
  for (const acc of accountPool) {
    try {
      await CloudinaryAccount.findOneAndUpdate(
        { accountIndex: acc.index },
        {
          $setOnInsert: {
            isEnabled: true,
            uploadCount: 0,
            totalBytesUploaded: 0,
            monthlyUploadCount: 0,
            monthlyBytesUploaded: 0,
            monthlyResetAt: new Date(),
            failureCount: 0,
          },
          $set: {
            cloudName: acc.cloudName,
            accountIndex: acc.index,
            isFallback: acc.isFallback || false,
          }
        },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.error(`[CloudinaryPool] Error syncing account ${acc.index} (${acc.cloudName}):`, err.message);
    }
  }

  // Disable any DB accounts that are no longer in env
  const activeIndices = accountPool.map(a => a.index);
  await CloudinaryAccount.updateMany(
    { accountIndex: { $nin: activeIndices } },
    { $set: { isEnabled: false, notes: 'Removed from env — auto-disabled' } }
  );

  initialized = true;
  console.log(`[CloudinaryPool] ✅ Pool initialized with ${accountPool.length} account(s)`);
}

/**
 * Get the credentials for a specific account index from the in-memory pool.
 */
function getCredentials(accountIndex) {
  return accountPool.find(a => a.index === accountIndex) || null;
}

/**
 * Get credentials by cloud name (for delete operations).
 */
function getCredentialsByCloudName(cloudName) {
  return accountPool.find(a => a.cloudName === cloudName) || null;
}

/**
 * Classify incoming media upload context into category, sizeTier, and intensity [0.08..1.0].
 * Higher intensity (e.g. videos, large APKs/docs, large images) strongly favors clouds
 * with the highest remaining credits and bandwidth/storage headroom.
 */
export function classifyMediaContext(mediaContext = {}) {
  const fileSize = Math.max(0, Number(mediaContext?.fileSize) || 0);
  const rawMediaType = String(mediaContext?.mediaType || '').toLowerCase();
  const rawResourceType = String(mediaContext?.resourceType || '').toLowerCase();
  const rawMimeType = String(mediaContext?.mimeType || '').toLowerCase();

  let category = 'image';
  if (rawMediaType === 'audio' || rawMimeType.startsWith('audio/')) {
    category = 'audio';
  } else if (rawMediaType === 'video' || rawResourceType === 'video' || rawMimeType.startsWith('video/')) {
    category = 'video';
  } else if (
    rawMediaType === 'document' ||
    rawResourceType === 'raw' ||
    rawMimeType.startsWith('application/') ||
    rawMimeType.startsWith('text/')
  ) {
    category = 'document';
  }

  // Logarithmic byte intensity normalized from 0 B to 100 MB
  const sizeFactor = fileSize > 0
    ? Math.min(1, Math.log10(1 + fileSize / (256 * 1024)) / Math.log10(1 + (100 * 1024 * 1024) / (256 * 1024)))
    : 0;

  const typeBaseWeight =
    category === 'video' ? 0.62 :
    category === 'document' ? 0.25 :
    category === 'audio' ? 0.20 :
    0.08;

  const mediaIntensity = Math.min(1, Math.max(typeBaseWeight, sizeFactor));
  const sizeTier = (category === 'video' || mediaIntensity >= 0.55)
    ? 'heavy'
    : mediaIntensity >= 0.25
      ? 'medium'
      : 'light';

  return { fileSize, category, sizeTier, mediaIntensity };
}

/**
 * Compute per-account credit & capacity snapshot incorporating in-flight reservations.
 */
function buildAccountSnapshot(acc, now = Date.now()) {
  const inFlight = getInFlightStats(acc.accountIndex);
  const hasRealData = Boolean(acc.realUsageLastFetchedAt);
  const creditsLimit = acc.realCreditsLimit > 0 ? acc.realCreditsLimit : 25;

  let baseCreditsRemaining;
  let usedPercent;
  if (hasRealData) {
    const rawUsed = Math.max(0, acc.realCreditsUsed || 0);
    baseCreditsRemaining = Math.max(0, creditsLimit - rawUsed);
    usedPercent = typeof acc.realCreditsUsedPercent === 'number'
      ? acc.realCreditsUsedPercent
      : (rawUsed / creditsLimit) * 100;
  } else {
    // Conservative estimate before first Cloudinary API usage sync
    const estimatedUsed = Math.min(
      creditsLimit * 0.8,
      ((acc.monthlyUploadCount || 0) * 0.04) + ((acc.monthlyBytesUploaded || 0) / (500 * 1024 * 1024))
    );
    baseCreditsRemaining = Math.max(0, creditsLimit - estimatedUsed);
    usedPercent = (estimatedUsed / creditsLimit) * 100;
  }

  // Estimate credit pressure from un-synced in-flight uploads (25 MB ~ 0.1 credit reserve)
  const inFlightCreditReserve = (inFlight.count * 0.15) + (inFlight.bytes / (25 * 1024 * 1024)) * 0.25;
  const effectiveCreditsRemaining = Math.max(0, baseCreditsRemaining - inFlightCreditReserve);

  // Recent activity after last real usage fetch gives a gentle staleness signal
  const uploadedAfterSync = Boolean(
    hasRealData &&
    acc.lastUploadAt &&
    new Date(acc.lastUploadAt).getTime() > new Date(acc.realUsageLastFetchedAt).getTime()
  );

  const effectiveMonthlyUploads = (acc.monthlyUploadCount || 0) + inFlight.count;
  const effectiveMonthlyBytes = (acc.monthlyBytesUploaded || 0) + inFlight.bytes;
  const lastUploadAgeHours = acc.lastUploadAt
    ? Math.max(0, (now - new Date(acc.lastUploadAt).getTime()) / (1000 * 60 * 60))
    : 720;

  return {
    acc,
    hasRealData,
    creditsLimit,
    baseCreditsRemaining,
    effectiveCreditsRemaining,
    usedPercent,
    uploadedAfterSync,
    effectiveMonthlyUploads,
    effectiveMonthlyBytes,
    lastUploadAgeHours,
    inFlight,
  };
}

/**
 * Score an account snapshot for a specific media profile.
 * Returns normalized score (higher = stronger candidate) along with breakdown metadata.
 */
function scoreAccountSnapshot(snap, poolStats, mediaProfile) {
  const {
    acc,
    effectiveCreditsRemaining,
    usedPercent,
    effectiveMonthlyUploads,
    effectiveMonthlyBytes,
    lastUploadAgeHours,
    uploadedAfterSync,
  } = snap;

  const { fileSize, sizeTier, mediaIntensity } = mediaProfile;

  // 1. Major factor: Credits remaining (linear for heavy media, gently capped for tiny light media
  //    so small thumbnails don't needlessly drain high-credit reserves when healthy 25-credit clouds are idle)
  const linearCreditRatio = effectiveCreditsRemaining / poolStats.maxCreditsRemaining;
  const cappedMax = Math.min(poolStats.maxCreditsRemaining, 25);
  const satCreditRatio = Math.min(effectiveCreditsRemaining, 25) / Math.max(1, cappedMax);
  const reserveBlend = 1 - mediaIntensity; // high for light media, low for heavy media
  const blendedCreditRatio = ((1 - reserveBlend) * linearCreditRatio) + (reserveBlend * satCreditRatio);
  const headroomRatio = Math.max(0, 1 - (usedPercent / 100));
  const creditScore = (0.72 * blendedCreditRatio) + (0.28 * headroomRatio);

  // 2. Monthly uploads & bandwidth balance (plus recency anti-burst)
  const monthlyCountScore = poolStats.maxMonthlyUploads > 0
    ? 1 - (effectiveMonthlyUploads / poolStats.maxMonthlyUploads)
    : 1;
  const monthlyBytesScore = poolStats.maxMonthlyBytes > 0
    ? 1 - (effectiveMonthlyBytes / poolStats.maxMonthlyBytes)
    : 1;
  const recencyScore = Math.min(1, lastUploadAgeHours / 24);
  const stalenessPenalty = uploadedAfterSync ? 0.03 : 0;
  const loadScore = Math.max(0, (0.50 * monthlyCountScore) + (0.35 * monthlyBytesScore) + (0.15 * recencyScore) - stalenessPenalty);

  // 3. Storage & bandwidth capacity headroom
  const storageUsedAfter = (acc.realStorageUsed || 0) + fileSize;
  const storageRatio = acc.realStorageLimit > 0
    ? Math.max(0, 1 - (storageUsedAfter / acc.realStorageLimit))
    : Math.max(0, 1 - (storageUsedAfter / (4 * 1024 * 1024 * 1024)));
  const bandwidthRatio = acc.realBandwidthLimit > 0
    ? Math.max(0, 1 - ((acc.realBandwidthUsed || 0) / acc.realBandwidthLimit))
    : Math.max(0, 1 - ((acc.realBandwidthUsed || 0) / (20 * 1024 * 1024 * 1024)));
  const capacityScore = (0.55 * storageRatio) + (0.45 * bandwidthRatio);

  // 4. Health & size-matching penalties
  const failurePenalty = Math.min(0.45, (acc.failureCount || 0) * 0.12);
  const fetchErrorPenalty = acc.realUsageFetchError ? 0.08 : 0;
  const lowCreditHeavyPenalty = (
    sizeTier === 'heavy' &&
    effectiveCreditsRemaining < 10 &&
    poolStats.maxCreditsRemaining >= 15
  ) ? 0.25 : 0;
  const preserveHighReservePenalty = (
    sizeTier === 'light' &&
    effectiveCreditsRemaining > 35 &&
    poolStats.hasHealthyStandardAccount
  ) ? 0.06 : 0;

  // Dynamic weights shift with media intensity while keeping credits remaining #1
  const creditWeight = 0.50 + (0.22 * mediaIntensity); // 0.52 (light) -> 0.72 (heavy)
  const loadWeight = 0.32 - (0.16 * mediaIntensity);   // 0.31 (light) -> 0.16 (heavy)
  const capacityWeight = Math.max(0, 1 - creditWeight - loadWeight);

  const score =
    (creditWeight * creditScore) +
    (loadWeight * loadScore) +
    (capacityWeight * capacityScore) -
    failurePenalty -
    fetchErrorPenalty -
    lowCreditHeavyPenalty -
    preserveHighReservePenalty;

  return {
    score,
    creditScore,
    loadScore,
    capacityScore,
  };
}

/**
 * Score & rank enabled accounts for a given media context.
 */
export function rankAccountsForMedia(enabledAccounts, mediaContext = {}) {
  const mediaProfile = classifyMediaContext(mediaContext);
  const now = Date.now();
  const snapshots = enabledAccounts.map(acc => buildAccountSnapshot(acc, now));

  // Filter out accounts near exhaustion or unable to fit fileSize
  const safeSnapshots = snapshots.filter(snap => {
    const { acc, hasRealData, effectiveCreditsRemaining, usedPercent } = snap;
    if (hasRealData && (usedPercent >= 92 || effectiveCreditsRemaining <= 0.5)) {
      return false;
    }
    if (acc.realStorageLimit > 0 && ((acc.realStorageUsed || 0) + mediaProfile.fileSize) >= acc.realStorageLimit * 0.98) {
      return false;
    }
    if (acc.realBandwidthLimit > 0 && (acc.realBandwidthUsed || 0) >= acc.realBandwidthLimit * 0.95) {
      return false;
    }
    return true;
  });

  const activePool = safeSnapshots.length > 0 ? safeSnapshots : snapshots;

  const poolStats = {
    maxCreditsRemaining: Math.max(1, ...activePool.map(s => s.effectiveCreditsRemaining)),
    maxMonthlyUploads: Math.max(0, ...activePool.map(s => s.effectiveMonthlyUploads)),
    maxMonthlyBytes: Math.max(0, ...activePool.map(s => s.effectiveMonthlyBytes)),
    hasHealthyStandardAccount: activePool.some(s =>
      s.effectiveCreditsRemaining >= 15 && s.effectiveCreditsRemaining <= 35 && s.usedPercent < 60
    ),
  };

  const ranked = activePool.map(snap => ({
    ...snap,
    ...scoreAccountSnapshot(snap, poolStats, mediaProfile),
  }));

  ranked.sort((a, b) => {
    const scoreDiff = b.score - a.score;
    if (Math.abs(scoreDiff) > 0.0001) return scoreDiff;
    const creditDiff = b.effectiveCreditsRemaining - a.effectiveCreditsRemaining;
    if (Math.abs(creditDiff) > 0.01) return creditDiff;
    return a.effectiveMonthlyUploads - b.effectiveMonthlyUploads;
  });

  return { ranked, mediaProfile };
}

/**
 * Select the next account to use via Smart Dynamic Cloud Mapping.
 * 
 * @param {number[]} [excludeIndices] - Account indices to skip (e.g. after failure)
 * @param {Object} [mediaContext] - { fileSize, mediaType, resourceType, mimeType }
 * @returns {Object|null} { accountIndex, cloudName, apiKey, apiSecret, routingMeta }
 */
export async function getNextAccount(excludeIndices = [], mediaContext = {}) {
  if (!initialized) await initializePool();

  // Get all enabled accounts from DB
  const enabledAccounts = await CloudinaryAccount.find({
    isEnabled: true,
    accountIndex: { $nin: excludeIndices },
  }).lean();

  if (enabledAccounts.length === 0) {
    console.error('[CloudinaryPool] ❌ No enabled accounts available!');
    return null;
  }

  const { ranked, mediaProfile } = rankAccountsForMedia(enabledAccounts, mediaContext);

  // Pick randomly only among top candidates within epsilon (0.01) for natural tie distribution
  const topScore = ranked[0].score;
  const topCandidates = ranked.filter(item => (topScore - item.score) <= 0.01);
  const chosen = topCandidates[Math.floor(Math.random() * topCandidates.length)];

  // Get credentials from in-memory pool
  const creds = getCredentials(chosen.acc.accountIndex);
  if (!creds) {
    console.error(`[CloudinaryPool] Account ${chosen.acc.accountIndex} in DB but not in env!`);
    return getNextAccount([...excludeIndices, chosen.acc.accountIndex], mediaContext);
  }

  // Reserve slot in-memory to protect concurrent batch uploads
  reserveUploadSlot(creds.index, mediaProfile.fileSize);

  return {
    accountIndex: creds.index,
    cloudName: creds.cloudName,
    apiKey: creds.apiKey,
    apiSecret: creds.apiSecret,
    routingMeta: {
      sizeTier: mediaProfile.sizeTier,
      category: mediaProfile.category,
      fileSize: mediaProfile.fileSize,
      creditsRemaining: Number(chosen.effectiveCreditsRemaining.toFixed(2)),
      score: Number(chosen.score.toFixed(3)),
    },
  };
}

/**
 * Create a configured cloudinary instance for a specific account.
 * Returns a fresh cloudinary.v2 config object.
 * 
 * IMPORTANT: cloudinary.v2 is a singleton, so we configure it in-place
 * and return the reference. Callers should use this immediately and
 * not store it long-term.
 * 
 * @param {Object} account - { cloudName, apiKey, apiSecret }
 * @returns {Object} cloudinary.v2 configured instance
 */
export function configureCloudinaryInstance(account) {
  cloudinary.v2.config({
    cloud_name: account.cloudName,
    api_key: account.apiKey,
    api_secret: account.apiSecret,
  });
  return cloudinary.v2;
}

/**
 * Get a ready-to-use cloudinary instance selected by Smart Dynamic Cloud Mapping.
 * Returns both the instance and account info (for recording after upload).
 * 
 * @param {number[]} [excludeIndices] - Indices to skip
 * @param {Object} [mediaContext] - { fileSize, mediaType, resourceType, mimeType }
 * @returns {{ instance: Object, account: Object }|null}
 */
export async function getCloudinaryInstance(excludeIndices = [], mediaContext = {}) {
  const account = await getNextAccount(excludeIndices, mediaContext);
  if (!account) return null;

  const instance = configureCloudinaryInstance(account);
  return { instance, account };
}

/**
 * Get a cloudinary instance for a specific cloud name.
 * Used for delete operations where you need to use the same account
 * that originally uploaded the file.
 * 
 * @param {string} cloudName - The cloud_name to find
 * @returns {{ instance: Object, account: Object }|null}
 */
export function getCloudinaryInstanceByCloudName(cloudName) {
  const creds = getCredentialsByCloudName(cloudName);
  if (!creds) {
    console.warn(`[CloudinaryPool] Cloud name "${cloudName}" not found in pool, using first available`);
    // Fallback: use first account (for legacy URLs)
    if (accountPool.length > 0) {
      const fallback = accountPool[0];
      return {
        instance: configureCloudinaryInstance(fallback),
        account: fallback,
      };
    }
    return null;
  }

  return {
    instance: configureCloudinaryInstance(creds),
    account: creds,
  };
}

/**
 * Extract cloud name from a Cloudinary URL.
 * URL format: https://res.cloudinary.com/<cloud_name>/image/upload/...
 * 
 * @param {string} url - Cloudinary URL
 * @returns {string|null}
 */
export function extractCloudNameFromUrl(url) {
  if (!url) return null;
  try {
    const match = url.match(/res\.cloudinary\.com\/([^/]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Record a successful upload for the given account.
 * 
 * @param {number} accountIndex
 * @param {number} [bytes=0] - File size in bytes
 */
export async function recordUpload(accountIndex, bytes = 0) {
  releaseUploadSlot(accountIndex);
  try {
    await CloudinaryAccount.findOneAndUpdate(
      { accountIndex },
      {
        $inc: {
          uploadCount: 1,
          monthlyUploadCount: 1,
          totalBytesUploaded: bytes,
          monthlyBytesUploaded: bytes,
        },
        $set: {
          lastUploadAt: new Date(),
          failureCount: 0, // Reset failure count on success
        },
      }
    );
  } catch (err) {
    console.error(`[CloudinaryPool] Error recording upload for account ${accountIndex}:`, err.message);
  }
}

/**
 * Record a failure for the given account.
 * Auto-disables account if failure count exceeds threshold.
 * 
 * @param {number} accountIndex
 * @param {string} [errorMessage]
 */
export async function recordFailure(accountIndex, errorMessage = '') {
  releaseUploadSlot(accountIndex);
  const FAILURE_THRESHOLD = 5;

  try {
    const updated = await CloudinaryAccount.findOneAndUpdate(
      { accountIndex },
      {
        $inc: { failureCount: 1 },
        $set: {
          lastFailureAt: new Date(),
          lastFailureMessage: errorMessage.substring(0, 500),
        },
      },
      { new: true }
    );

    if (updated && updated.failureCount >= FAILURE_THRESHOLD) {
      await CloudinaryAccount.findOneAndUpdate(
        { accountIndex },
        {
          $set: {
            isEnabled: false,
            notes: `Auto-disabled after ${FAILURE_THRESHOLD} consecutive failures. Last error: ${errorMessage.substring(0, 200)}`,
          },
        }
      );
      console.warn(`[CloudinaryPool] ⚠️ Account ${accountIndex} (${updated.cloudName}) auto-disabled after ${FAILURE_THRESHOLD} failures`);
    }
  } catch (err) {
    console.error(`[CloudinaryPool] Error recording failure for account ${accountIndex}:`, err.message);
  }
}

/**
 * Reset monthly counters for all accounts.
 * Called by the monthly scheduler.
 */
export async function resetMonthlyCounters() {
  try {
    const allAccounts = await CloudinaryAccount.find({});
    const now = new Date();
    // Use the month identifier (e.g. 2026-08)
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const monthKey = `${year}-${month}`;

    // Archive current month stats to history for each account
    for (const acc of allAccounts) {
      if (acc.monthlyUploadCount > 0 || acc.monthlyBytesUploaded > 0) {
        await CloudinaryAccount.updateOne(
          { _id: acc._id },
          {
            $push: {
              monthlyHistory: {
                month: monthKey,
                uploadCount: acc.monthlyUploadCount,
                bytesUploaded: acc.monthlyBytesUploaded,
                realCreditsUsed: acc.realCreditsUsed || 0,
                archivedAt: now,
              }
            }
          }
        );
      }
    }

    const result = await CloudinaryAccount.updateMany(
      {},
      {
        $set: {
          monthlyUploadCount: 0,
          monthlyBytesUploaded: 0,
          monthlyResetAt: now,
        },
      }
    );
    console.log(`[CloudinaryPool] 🔄 Monthly counters reset and archived for ${result.modifiedCount} account(s)`);

    // Re-enable auto-disabled accounts (new month = fresh credits)
    const reEnabled = await CloudinaryAccount.updateMany(
      {
        isEnabled: false,
        notes: { $regex: /^Auto-disabled/ },
      },
      {
        $set: {
          isEnabled: true,
          failureCount: 0,
          notes: 'Re-enabled on monthly reset',
        },
      }
    );
    if (reEnabled.modifiedCount > 0) {
      console.log(`[CloudinaryPool] ✅ Re-enabled ${reEnabled.modifiedCount} auto-disabled account(s)`);
    }
  } catch (err) {
    console.error('[CloudinaryPool] Error resetting monthly counters:', err.message);
  }
}

/**
 * Fetch real usage from Cloudinary API for a single account.
 * Calls cloudinary.v2.api.usage() with that account's credentials.
 * 
 * @param {number} accountIndex
 * @returns {Object|null} Usage data or null on error
 */
export async function fetchRealUsageForAccount(accountIndex) {
  const creds = getCredentials(accountIndex);
  if (!creds) return null;

  try {
    // Configure cloudinary with this account's credentials
    const instance = configureCloudinaryInstance(creds);
    const usage = await instance.api.usage();

    // Save to DB
    await CloudinaryAccount.findOneAndUpdate(
      { accountIndex },
      {
        $set: {
          realCreditsUsed: usage.credits?.usage || 0,
          realCreditsLimit: usage.credits?.limit || 25,
          realCreditsUsedPercent: usage.credits?.used_percent || 0,
          realBandwidthUsed: usage.bandwidth?.usage || 0,
          realBandwidthLimit: usage.bandwidth?.limit || 0,
          realStorageUsed: usage.storage?.usage || 0,
          realStorageLimit: usage.storage?.limit || 0,
          realTransformationsUsed: usage.transformations?.usage || 0,
          realTransformationsLimit: usage.transformations?.limit || 0,
          realUsageLastFetchedAt: new Date(),
          realUsageFetchError: null,
        },
      }
    );

    // Auto-disable if credits are 90%+ used
    const usedPercent = usage.credits?.used_percent || 0;
    if (usedPercent >= 90) {
      await CloudinaryAccount.findOneAndUpdate(
        { accountIndex },
        {
          $set: {
            isEnabled: false,
            notes: `Auto-disabled: ${usedPercent.toFixed(1)}% credits used (${usage.credits?.usage}/${usage.credits?.limit})`,
          },
        }
      );
      console.warn(`[CloudinaryPool] ⚠️ Account ${accountIndex} (${creds.cloudName}) auto-disabled at ${usedPercent.toFixed(1)}% credit usage`);
    }

    return {
      accountIndex,
      cloudName: creds.cloudName,
      credits: usage.credits,
      bandwidth: usage.bandwidth,
      storage: usage.storage,
      transformations: usage.transformations,
    };
  } catch (err) {
    console.error(`[CloudinaryPool] Error fetching usage for account ${accountIndex} (${creds.cloudName}):`, err.message);
    await CloudinaryAccount.findOneAndUpdate(
      { accountIndex },
      {
        $set: {
          realUsageFetchError: err.message,
          realUsageLastFetchedAt: new Date(),
        },
      }
    );
    return null;
  }
}

/**
 * Fetch real usage from Cloudinary API for ALL accounts in the pool.
 * Used by the scheduler and admin API.
 * 
 * @returns {Array} Results for each account
 */
export async function fetchAllRealUsage() {
  if (!initialized) await initializePool();

  const results = [];
  for (const acc of accountPool) {
    const result = await fetchRealUsageForAccount(acc.index);
    results.push(result);
    // Small delay between API calls to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  const successful = results.filter(r => r !== null);
  console.log(`[CloudinaryPool] 📊 Fetched real usage for ${successful.length}/${accountPool.length} accounts`);
  return results;
}

/**
 * Get status of all accounts in the pool.
 * Used by admin API.
 * 
 * @returns {Array} Account status objects
 */
export async function getPoolStatus() {
  try {
    const accounts = await CloudinaryAccount.find().sort({ accountIndex: 1 }).lean();
    const enabledAccounts = accounts.filter(a => a.isEnabled);

    // Compute smart scores for heavy (25MB video) and light (300KB image) media across enabled accounts
    const heavyRanks = new Map();
    const lightRanks = new Map();
    if (enabledAccounts.length > 0) {
      const heavy = rankAccountsForMedia(enabledAccounts, { fileSize: 25 * 1024 * 1024, mediaType: 'video', resourceType: 'video' }).ranked;
      const light = rankAccountsForMedia(enabledAccounts, { fileSize: 300 * 1024, mediaType: 'image', resourceType: 'image' }).ranked;
      heavy.forEach((item, idx) => heavyRanks.set(item.acc.accountIndex, { rank: idx + 1, score: item.score }));
      light.forEach((item, idx) => lightRanks.set(item.acc.accountIndex, { rank: idx + 1, score: item.score }));
    }

    return accounts.map(acc => {
      const limit = acc.realCreditsLimit > 0 ? acc.realCreditsLimit : 25;
      const used = acc.realUsageLastFetchedAt ? Math.max(0, acc.realCreditsUsed || 0) : 0;
      const creditsRemaining = Math.max(0, limit - used);
      const heavyInfo = heavyRanks.get(acc.accountIndex);
      const lightInfo = lightRanks.get(acc.accountIndex);

      let routingTier = 'disabled';
      if (acc.isEnabled) {
        if (acc.realUsageLastFetchedAt && (acc.realCreditsUsedPercent >= 90 || creditsRemaining <= 1)) {
          routingTier = 'critical';
        } else if (heavyInfo && heavyInfo.rank <= Math.max(1, Math.ceil(enabledAccounts.length * 0.25)) && creditsRemaining >= 15) {
          routingTier = 'heavy_priority';
        } else if (creditsRemaining >= 12 && (acc.realCreditsUsedPercent || 0) < 75) {
          routingTier = 'balanced';
        } else {
          routingTier = 'light_only';
        }
      }

      return {
        accountIndex: acc.accountIndex,
        cloudName: acc.cloudName,
        isEnabled: acc.isEnabled,
        isFallback: acc.isFallback || acc.accountIndex === -1,
        // Our tracking
        uploadCount: acc.uploadCount,
        monthlyUploadCount: acc.monthlyUploadCount,
        monthlyBytesUploaded: acc.monthlyBytesUploaded,
        totalBytesUploaded: acc.totalBytesUploaded,
        lastUploadAt: acc.lastUploadAt,
        failureCount: acc.failureCount,
        lastFailureAt: acc.lastFailureAt,
        lastFailureMessage: acc.lastFailureMessage,
        monthlyResetAt: acc.monthlyResetAt,
        notes: acc.notes,
        hasCredentials: !!getCredentials(acc.accountIndex),
        // Real Cloudinary usage
        realCreditsUsed: acc.realCreditsUsed,
        realCreditsLimit: acc.realCreditsLimit,
        realCreditsUsedPercent: acc.realCreditsUsedPercent,
        creditsRemaining: Number(creditsRemaining.toFixed(2)),
        realBandwidthUsed: acc.realBandwidthUsed,
        realBandwidthLimit: acc.realBandwidthLimit,
        realStorageUsed: acc.realStorageUsed,
        realStorageLimit: acc.realStorageLimit,
        realTransformationsUsed: acc.realTransformationsUsed,
        realTransformationsLimit: acc.realTransformationsLimit,
        realUsageLastFetchedAt: acc.realUsageLastFetchedAt,
        realUsageFetchError: acc.realUsageFetchError,
        // Smart routing metrics
        smartHeavyRank: heavyInfo?.rank || null,
        smartHeavyScore: heavyInfo ? Math.round(Math.max(0, Math.min(1, heavyInfo.score)) * 100) : null,
        smartLightRank: lightInfo?.rank || null,
        smartLightScore: lightInfo ? Math.round(Math.max(0, Math.min(1, lightInfo.score)) * 100) : null,
        routingTier,
        // Monthly History records
        monthlyHistory: acc.monthlyHistory || [],
      };
    });
  } catch (err) {
    console.error('[CloudinaryPool] Error getting pool status:', err.message);
    return [];
  }
}

/**
 * Toggle an account's enabled state.
 * 
 * @param {number} accountIndex
 * @param {boolean} enabled
 * @param {string} [note]
 */
export async function toggleAccount(accountIndex, enabled, note = '') {
  try {
    await CloudinaryAccount.findOneAndUpdate(
      { accountIndex },
      {
        $set: {
          isEnabled: enabled,
          ...(note ? { notes: note } : {}),
          ...(enabled ? { failureCount: 0 } : {}),
        },
      }
    );
    console.log(`[CloudinaryPool] Account ${accountIndex} ${enabled ? 'enabled' : 'disabled'}${note ? ': ' + note : ''}`);
  } catch (err) {
    console.error(`[CloudinaryPool] Error toggling account ${accountIndex}:`, err.message);
  }
}

export default {
  initializePool,
  classifyMediaContext,
  rankAccountsForMedia,
  getNextAccount,
  getCloudinaryInstance,
  getCloudinaryInstanceByCloudName,
  extractCloudNameFromUrl,
  configureCloudinaryInstance,
  releaseUploadSlot,
  recordUpload,
  recordFailure,
  resetMonthlyCounters,
  getPoolStatus,
  toggleAccount,
  fetchRealUsageForAccount,
  fetchAllRealUsage,
};
