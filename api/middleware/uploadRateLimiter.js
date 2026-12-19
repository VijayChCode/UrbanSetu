import UploadRateLimitEvent from '../models/uploadRateLimitEvent.model.js';
import { getDeviceInfo, getLocationFromIP } from '../utils/sessionManager.js';

const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours in MongoDB (TTL)
const BLOCK_LOG_THROTTLE_MS = 60 * 1000; // Max 1 blocked DB log per ip:bucket:scope per 60s
const MB = 1024 * 1024;

const parsePositiveInt = (val, fallback) => {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
};

export const UPLOAD_RATE_LIMIT_WINDOW_MS = parsePositiveInt(
  process.env.UPLOAD_RATE_LIMIT_WINDOW_MS,
  DEFAULT_WINDOW_MS
);

/**
 * Role-aware quotas per sliding window (default: 15 minutes).
 * Dual-key enforced: BOTH client IP and authenticated userId are checked independently
 * to prevent both multi-account IP flooding and VPN/IP-hopping abuse.
 */
export const UPLOAD_RATE_LIMITS = {
  media: {
    label: 'Images, Docs & Audio',
    public: { maxFiles: 5, maxBytes: 15 * MB },
    user: {
      maxFiles: parsePositiveInt(process.env.UPLOAD_LIMIT_MEDIA_USER_FILES, 25),
      maxBytes: parsePositiveInt(process.env.UPLOAD_LIMIT_MEDIA_USER_MB, 100) * MB,
    },
    admin: {
      maxFiles: parsePositiveInt(process.env.UPLOAD_LIMIT_MEDIA_ADMIN_FILES, 60),
      maxBytes: parsePositiveInt(process.env.UPLOAD_LIMIT_MEDIA_ADMIN_MB, 300) * MB,
    },
    rootadmin: { unlimited: true, maxFiles: 0, maxBytes: 0 },
  },
  video: {
    label: 'Videos & Direct Signatures',
    public: { maxFiles: 2, maxBytes: 100 * MB },
    user: {
      maxFiles: parsePositiveInt(process.env.UPLOAD_LIMIT_VIDEO_USER_FILES, 6),
      maxBytes: parsePositiveInt(process.env.UPLOAD_LIMIT_VIDEO_USER_MB, 300) * MB,
    },
    admin: {
      maxFiles: parsePositiveInt(process.env.UPLOAD_LIMIT_VIDEO_ADMIN_FILES, 20),
      maxBytes: parsePositiveInt(process.env.UPLOAD_LIMIT_VIDEO_ADMIN_MB, 1024) * MB,
    },
    rootadmin: { unlimited: true, maxFiles: 0, maxBytes: 0 },
  },
  control: {
    label: 'Direct Upload Confirm / Fail',
    public: { maxFiles: 5, maxBytes: 0 },
    user: {
      maxFiles: parsePositiveInt(process.env.UPLOAD_LIMIT_CONTROL_USER_REQS, 20),
      maxBytes: 0,
    },
    admin: {
      maxFiles: parsePositiveInt(process.env.UPLOAD_LIMIT_CONTROL_ADMIN_REQS, 60),
      maxBytes: 0,
    },
    rootadmin: { unlimited: true, maxFiles: 0, maxBytes: 0 },
  },
};

// In-memory sliding-window fallback (used only if MongoDB is temporarily unavailable)
const fallbackStore = new Map();
// Throttle map for blocked event DB inserts to prevent log-flood DoS
const blockedLogThrottle = new Map();

// Periodic cleanup of stale in-memory fallback / throttle entries
setInterval(() => {
  const now = Date.now();
  const windowStart = now - UPLOAD_RATE_LIMIT_WINDOW_MS;

  for (const [key, entries] of fallbackStore.entries()) {
    const active = entries.filter((entry) => entry.ts >= windowStart);
    if (active.length === 0) fallbackStore.delete(key);
    else fallbackStore.set(key, active);
  }

  for (const [key, ts] of blockedLogThrottle.entries()) {
    if (now - ts > BLOCK_LOG_THROTTLE_MS) blockedLogThrottle.delete(key);
  }
}, 5 * 60 * 1000).unref?.();

/**
 * Extract the real client IP reliably behind Cloudflare / Render / Nginx proxies.
 * Normalizes IPv6-mapped IPv4 addresses (e.g. `::ffff:1.2.3.4` -> `1.2.3.4`).
 */
export const getClientIP = (req) => {
  const readHeader = (name) => {
    const raw = req?.headers?.[name];
    if (Array.isArray(raw)) return raw[0] || '';
    return typeof raw === 'string' ? raw : '';
  };

  const candidates = [
    readHeader('cf-connecting-ip'),
    readHeader('x-forwarded-for').split(',')[0],
    readHeader('x-real-ip'),
    req?.ip,
    req?.socket?.remoteAddress,
    req?.connection?.remoteAddress,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    let ip = String(candidate).trim();
    if (!ip) continue;
    if (ip.toLowerCase().startsWith('::ffff:')) {
      ip = ip.slice(7);
    }
    if (ip) return ip;
  }

  return 'unknown';
};

export const resolveRoleKey = (user) => {
  if (!user) return 'public';
  if (user.role === 'rootadmin') return 'rootadmin';
  if (user.role === 'admin') return 'admin';
  return 'user';
};

const getQuotaFor = (bucket, roleKey) => {
  const bucketConfig = UPLOAD_RATE_LIMITS[bucket] || UPLOAD_RATE_LIMITS.media;
  return bucketConfig[roleKey] || bucketConfig.user;
};

/**
 * Pure helper to evaluate sliding-window usage against a quota.
 * Exported for unit testing.
 */
export const evaluateSlidingWindow = ({
  usedFiles = 0,
  usedBytes = 0,
  oldestTimestampMs = null,
  incomingFiles = 0,
  incomingBytes = 0,
  maxFiles = 0,
  maxBytes = 0,
  windowMs = UPLOAD_RATE_LIMIT_WINDOW_MS,
  nowMs = Date.now(),
  preCheckOnly = false,
}) => {
  const safeUsedFiles = Math.max(0, Number(usedFiles) || 0);
  const safeUsedBytes = Math.max(0, Number(usedBytes) || 0);
  const safeIncomingFiles = preCheckOnly ? 0 : Math.max(0, Number(incomingFiles) || 0);
  const safeIncomingBytes = preCheckOnly ? 0 : Math.max(0, Number(incomingBytes) || 0);

  const countExceeded = preCheckOnly
    ? maxFiles > 0 && safeUsedFiles >= maxFiles
    : maxFiles > 0 && safeUsedFiles + safeIncomingFiles > maxFiles;

  const bytesExceeded = preCheckOnly
    ? maxBytes > 0 && safeUsedBytes >= maxBytes
    : maxBytes > 0 && safeUsedBytes + safeIncomingBytes > maxBytes;

  const blocked = countExceeded || bytesExceeded;
  const resetMs =
    oldestTimestampMs && Number.isFinite(oldestTimestampMs)
      ? Math.max(nowMs + 1000, oldestTimestampMs + windowMs)
      : nowMs + windowMs;
  const retryAfterSec = Math.max(1, Math.ceil((resetMs - nowMs) / 1000));

  const reason = countExceeded
    ? 'file_limit_exceeded'
    : bytesExceeded
      ? 'bandwidth_limit_exceeded'
      : '';

  return {
    blocked,
    reason,
    usedFiles: safeUsedFiles,
    usedBytes: safeUsedBytes,
    remainingFiles: maxFiles > 0 ? Math.max(0, maxFiles - safeUsedFiles) : 0,
    remainingBytes: maxBytes > 0 ? Math.max(0, maxBytes - safeUsedBytes) : 0,
    resetUnixSec: Math.ceil(resetMs / 1000),
    retryAfterSec,
  };
};

const getFallbackUsage = (key, windowStartMs) => {
  const entries = (fallbackStore.get(key) || []).filter((entry) => entry.ts >= windowStartMs);
  fallbackStore.set(key, entries);

  let usedFiles = 0;
  let usedBytes = 0;
  let oldestTs = null;

  for (const entry of entries) {
    usedFiles += entry.fileCount;
    usedBytes += entry.bytes;
    if (oldestTs === null || entry.ts < oldestTs) oldestTs = entry.ts;
  }

  return { usedFiles, usedBytes, oldestTs };
};

const recordFallbackUsage = (key, fileCount, bytes, nowMs = Date.now()) => {
  const entries = fallbackStore.get(key) || [];
  entries.push({ ts: nowMs, fileCount, bytes });
  fallbackStore.set(key, entries);
};

const queryBucketUsageFromDB = async ({ match, windowStart }) => {
  const result = await UploadRateLimitEvent.aggregate([
    {
      $match: {
        ...match,
        status: 'allowed',
        createdAt: { $gte: windowStart },
      },
    },
    {
      $group: {
        _id: null,
        usedFiles: { $sum: '$fileCount' },
        usedBytes: { $sum: '$bytes' },
        oldestTs: { $min: '$createdAt' },
      },
    },
  ]);

  const row = result[0];
  return {
    usedFiles: row?.usedFiles || 0,
    usedBytes: row?.usedBytes || 0,
    oldestTs: row?.oldestTs ? new Date(row.oldestTs).getTime() : null,
  };
};

const getUsage = async ({ ip, userId, bucket, windowStart }) => {
  const windowStartMs = windowStart.getTime();
  try {
    const [ipUsage, userUsage] = await Promise.all([
      queryBucketUsageFromDB({ match: { ip, bucket }, windowStart }),
      userId
        ? queryBucketUsageFromDB({ match: { userId, bucket }, windowStart })
        : Promise.resolve(null),
    ]);
    return { ipUsage, userUsage, source: 'db' };
  } catch (err) {
    console.warn('[UploadRateLimit] DB check failed, using in-memory fallback:', err.message);
    const ipUsage = getFallbackUsage(`ip:${ip}:${bucket}`, windowStartMs);
    const userUsage = userId ? getFallbackUsage(`user:${String(userId)}:${bucket}`, windowStartMs) : null;
    return { ipUsage, userUsage, source: 'memory' };
  }
};

const persistAllowedEvent = async ({ ip, userId, username, role, bucket, endpoint, fileCount, bytes, req }) => {
  const nowMs = Date.now();
  const userAgent = req.get?.('User-Agent') || req.headers?.['user-agent'] || '';

  try {
    await UploadRateLimitEvent.create({
      ip,
      userId: userId || null,
      username: username || '',
      role,
      bucket,
      endpoint,
      fileCount,
      bytes,
      status: 'allowed',
      location: getLocationFromIP(ip),
      device: getDeviceInfo(userAgent, req.headers),
      userAgent: String(userAgent).slice(0, 300),
      createdAt: new Date(nowMs),
      expiresAt: new Date(nowMs + RETENTION_MS),
    });
  } catch (err) {
    // Mirror into memory fallback so DB blip doesn't bypass rate limit
    console.warn('[UploadRateLimit] Failed to persist allowed event, caching in memory:', err.message);
    recordFallbackUsage(`ip:${ip}:${bucket}`, fileCount, bytes, nowMs);
    if (userId) {
      recordFallbackUsage(`user:${String(userId)}:${bucket}`, fileCount, bytes, nowMs);
    }
  }
};

const persistBlockedEventThrottled = ({ ip, userId, username, role, bucket, endpoint, fileCount, bytes, reason, scope, req }) => {
  const nowMs = Date.now();
  const throttleKey = `${ip}:${bucket}:${scope}`;
  const lastLogged = blockedLogThrottle.get(throttleKey) || 0;
  if (nowMs - lastLogged < BLOCK_LOG_THROTTLE_MS) return;

  blockedLogThrottle.set(throttleKey, nowMs);
  const userAgent = req.get?.('User-Agent') || req.headers?.['user-agent'] || '';

  // Fire-and-forget so blocked responses return immediately
  UploadRateLimitEvent.create({
    ip,
    userId: userId || null,
    username: username || '',
    role,
    bucket,
    endpoint,
    fileCount,
    bytes,
    status: 'blocked',
    reason: `${scope}:${reason}`,
    location: getLocationFromIP(ip),
    device: getDeviceInfo(userAgent, req.headers),
    userAgent: String(userAgent).slice(0, 300),
    createdAt: new Date(nowMs),
    expiresAt: new Date(nowMs + RETENTION_MS),
  }).catch((err) => {
    console.warn('[UploadRateLimit] Failed to log blocked event:', err.message);
  });
};

const applyRateLimitHeaders = (res, { quota, evalResult, scope }) => {
  res.setHeader('X-RateLimit-Limit', String(quota.maxFiles));
  res.setHeader('X-RateLimit-Remaining', String(evalResult.remainingFiles));
  res.setHeader('X-RateLimit-Reset', String(evalResult.resetUnixSec));
  res.setHeader('X-RateLimit-Window', String(Math.round(UPLOAD_RATE_LIMIT_WINDOW_MS / 1000)));
  res.setHeader('X-RateLimit-Scope', scope);
  if (quota.maxBytes > 0) {
    res.setHeader('X-RateLimit-Bytes-Limit', String(quota.maxBytes));
    res.setHeader('X-RateLimit-Bytes-Remaining', String(evalResult.remainingBytes));
  }
  if (evalResult.blocked) {
    res.setHeader('Retry-After', String(evalResult.retryAfterSec));
  }
};

const formatMB = (bytes) => `${(bytes / MB).toFixed(1)} MB`;

const sendBlockedResponse = (res, { bucket, quota, evalResult, scope }) => {
  const windowMinutes = Math.max(1, Math.round(UPLOAD_RATE_LIMIT_WINDOW_MS / 60000));
  const targetLabel = scope === 'user' ? 'your account' : 'your network/IP address';
  const bucketLabel = (UPLOAD_RATE_LIMITS[bucket]?.label || bucket).toLowerCase();

  const detail =
    evalResult.reason === 'bandwidth_limit_exceeded'
      ? `size quota (${formatMB(quota.maxBytes)}) for ${bucketLabel}`
      : `upload limit (${quota.maxFiles} ${bucket === 'control' ? 'requests' : 'files'}) for ${bucketLabel}`;

  applyRateLimitHeaders(res, { quota, evalResult, scope });

  return res.status(429).json({
    success: false,
    code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
    bucket,
    scope,
    reason: evalResult.reason,
    retryAfter: evalResult.retryAfterSec,
    limitFiles: quota.maxFiles,
    usedFiles: evalResult.usedFiles,
    limitBytes: quota.maxBytes,
    usedBytes: evalResult.usedBytes,
    message: `Too many uploads from ${targetLabel}. You reached the ${windowMinutes}-minute ${detail}. Please wait ${evalResult.retryAfterSec}s before trying again.`,
  });
};

const inspectIncomingRequest = (req, bucket) => {
  if (Array.isArray(req.files) && req.files.length > 0) {
    return {
      fileCount: req.files.length,
      bytes: req.files.reduce((sum, file) => sum + (Number(file?.size) || 0), 0),
    };
  }
  if (req.file) {
    return {
      fileCount: 1,
      bytes: Number(req.file.size) || 0,
    };
  }
  if (bucket === 'video' && req.body?.fileSize !== undefined) {
    const raw = Number(req.body.fileSize);
    return {
      fileCount: 1,
      bytes: Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0,
    };
  }
  if (bucket === 'media' && req.body?.image) {
    // Estimate decoded byte size for base64/data URL uploads (e.g. Year in Review)
    const rawStr = typeof req.body.image === 'string' ? req.body.image : '';
    const isDataUrl = rawStr.startsWith('data:');
    const approxBytes = isDataUrl
      ? Math.max(0, Math.floor((rawStr.length - rawStr.indexOf(',') - 1) * 0.75))
      : 0;
    return { fileCount: 1, bytes: approxBytes };
  }
  return { fileCount: 1, bytes: 0 };
};

const extractRequestIdentity = (req) => {
  const ip = getClientIP(req);
  const role = resolveRoleKey(req.user);
  const userId = req.user?._id || req.user?.id || null;
  const username = req.user?.username || req.user?.email || '';
  const endpoint = `${req.baseUrl || ''}${req.path || ''}` || req.originalUrl || '';
  return { ip, role, userId, username, endpoint };
};

const pickStricterEvaluation = ({ ipEval, userEval }) => {
  if (userEval?.blocked && !ipEval.blocked) {
    return { chosen: userEval, scope: 'user' };
  }
  if (ipEval.blocked) {
    return { chosen: ipEval, scope: 'ip' };
  }
  if (userEval && userEval.remainingFiles < ipEval.remainingFiles) {
    return { chosen: userEval, scope: 'user' };
  }
  return { chosen: ipEval, scope: 'ip' };
};

/**
 * Lightweight gate executed BEFORE multer so blocked requests return HTTP 429
 * immediately without buffering uploaded files into RAM.
 */
export const uploadRateLimitPreCheck = (bucket = 'media') => {
  return async (req, res, next) => {
    try {
      const identity = extractRequestIdentity(req);
      const quota = getQuotaFor(bucket, identity.role);

      if (quota.unlimited) {
        res.setHeader('X-RateLimit-Scope', 'role');
        res.setHeader('X-RateLimit-Limit', 'unlimited');
        return next();
      }

      const nowMs = Date.now();
      const windowStart = new Date(nowMs - UPLOAD_RATE_LIMIT_WINDOW_MS);
      const { ipUsage, userUsage } = await getUsage({
        ip: identity.ip,
        userId: identity.userId,
        bucket,
        windowStart,
      });

      const ipEval = evaluateSlidingWindow({
        usedFiles: ipUsage.usedFiles,
        usedBytes: ipUsage.usedBytes,
        oldestTimestampMs: ipUsage.oldestTs,
        maxFiles: quota.maxFiles,
        maxBytes: quota.maxBytes,
        nowMs,
        preCheckOnly: true,
      });

      const userEval = userUsage
        ? evaluateSlidingWindow({
            usedFiles: userUsage.usedFiles,
            usedBytes: userUsage.usedBytes,
            oldestTimestampMs: userUsage.oldestTs,
            maxFiles: quota.maxFiles,
            maxBytes: quota.maxBytes,
            nowMs,
            preCheckOnly: true,
          })
        : null;

      const { chosen, scope } = pickStricterEvaluation({ ipEval, userEval });

      if (chosen.blocked) {
        persistBlockedEventThrottled({
          ...identity,
          bucket,
          fileCount: 0,
          bytes: 0,
          reason: chosen.reason,
          scope,
          req,
        });
        return sendBlockedResponse(res, { bucket, quota, evalResult: chosen, scope });
      }

      applyRateLimitHeaders(res, { quota, evalResult: chosen, scope });
      return next();
    } catch (err) {
      console.error('[UploadRateLimit] Pre-check error (failing open):', err.message);
      return next();
    }
  };
};

/**
 * Exact quota check & event recorder executed AFTER multer (or directly on JSON endpoints).
 * When `immediate: true`, records the request immediately before handler executes
 * (prevents concurrent signature-minting / failure-spam races).
 * Otherwise records on `res.on('finish')` only when the upload succeeds (`statusCode < 400`).
 */
export const uploadRateLimitCommit = (bucket = 'media', { immediate = false } = {}) => {
  return async (req, res, next) => {
    try {
      const identity = extractRequestIdentity(req);
      const quota = getQuotaFor(bucket, identity.role);

      if (quota.unlimited) {
        res.setHeader('X-RateLimit-Scope', 'role');
        res.setHeader('X-RateLimit-Limit', 'unlimited');
        return next();
      }

      const { fileCount, bytes } = inspectIncomingRequest(req, bucket);
      const nowMs = Date.now();
      const windowStart = new Date(nowMs - UPLOAD_RATE_LIMIT_WINDOW_MS);

      const { ipUsage, userUsage } = await getUsage({
        ip: identity.ip,
        userId: identity.userId,
        bucket,
        windowStart,
      });

      const ipEval = evaluateSlidingWindow({
        usedFiles: ipUsage.usedFiles,
        usedBytes: ipUsage.usedBytes,
        oldestTimestampMs: ipUsage.oldestTs,
        incomingFiles: fileCount,
        incomingBytes: bytes,
        maxFiles: quota.maxFiles,
        maxBytes: quota.maxBytes,
        nowMs,
      });

      const userEval = userUsage
        ? evaluateSlidingWindow({
            usedFiles: userUsage.usedFiles,
            usedBytes: userUsage.usedBytes,
            oldestTimestampMs: userUsage.oldestTs,
            incomingFiles: fileCount,
            incomingBytes: bytes,
            maxFiles: quota.maxFiles,
            maxBytes: quota.maxBytes,
            nowMs,
          })
        : null;

      const { chosen, scope } = pickStricterEvaluation({ ipEval, userEval });

      if (chosen.blocked) {
        persistBlockedEventThrottled({
          ...identity,
          bucket,
          fileCount,
          bytes,
          reason: chosen.reason,
          scope,
          req,
        });
        return sendBlockedResponse(res, { bucket, quota, evalResult: chosen, scope });
      }

      const projectedRemainingFiles = Math.max(0, quota.maxFiles - (chosen.usedFiles + fileCount));
      const projectedRemainingBytes =
        quota.maxBytes > 0 ? Math.max(0, quota.maxBytes - (chosen.usedBytes + bytes)) : 0;

      applyRateLimitHeaders(res, {
        quota,
        evalResult: {
          ...chosen,
          remainingFiles: projectedRemainingFiles,
          remainingBytes: projectedRemainingBytes,
        },
        scope,
      });

      if (immediate) {
        await persistAllowedEvent({
          ...identity,
          bucket,
          fileCount,
          bytes,
          req,
        });
      } else {
        let recorded = false;
        res.on('finish', () => {
          if (recorded || res.locals?.skipUploadRateLimitRecord) return;
          if (res.statusCode >= 200 && res.statusCode < 400) {
            recorded = true;
            persistAllowedEvent({
              ...identity,
              bucket,
              fileCount,
              bytes,
              req,
            }).catch(() => {});
          }
        });
      }

      return next();
    } catch (err) {
      console.error('[UploadRateLimit] Commit check error (failing open):', err.message);
      return next();
    }
  };
};

/**
 * Aggregated overview for the admin Cloudinary Pool Dashboard.
 */
export const getUploadRateLimitOverview = async () => {
  const now = Date.now();
  const windowStart = new Date(now - UPLOAD_RATE_LIMIT_WINDOW_MS);
  const last24h = new Date(now - RETENTION_MS);

  const [blockedLast24h, allowedLast24h, uniqueBlockedIPs, recentBlocked, activeHotspotsRaw] =
    await Promise.all([
      UploadRateLimitEvent.countDocuments({ status: 'blocked', createdAt: { $gte: last24h } }),
      UploadRateLimitEvent.countDocuments({ status: 'allowed', createdAt: { $gte: last24h } }),
      UploadRateLimitEvent.distinct('ip', { status: 'blocked', createdAt: { $gte: last24h } }),
      UploadRateLimitEvent.find({ status: 'blocked', createdAt: { $gte: last24h } })
        .sort({ createdAt: -1 })
        .limit(30)
        .select('ip userId username role bucket endpoint fileCount bytes reason location device createdAt')
        .lean(),
      UploadRateLimitEvent.aggregate([
        { $match: { status: 'allowed', createdAt: { $gte: windowStart } } },
        {
          $group: {
            _id: { ip: '$ip', bucket: '$bucket' },
            files: { $sum: '$fileCount' },
            bytes: { $sum: '$bytes' },
            lastSeen: { $max: '$createdAt' },
            location: { $last: '$location' },
            username: { $last: '$username' },
            role: { $last: '$role' },
          },
        },
        { $sort: { files: -1, bytes: -1 } },
        { $limit: 12 },
      ]),
    ]);

  const activeHotspots = activeHotspotsRaw.map((row) => {
    const bucket = row._id.bucket;
    const role = row.role || 'user';
    const quota = getQuotaFor(bucket, role);
    const filePct = quota.maxFiles > 0 ? Math.round((row.files / quota.maxFiles) * 100) : 0;
    const bytePct = quota.maxBytes > 0 ? Math.round((row.bytes / quota.maxBytes) * 100) : 0;

    return {
      ip: row._id.ip,
      bucket,
      location: row.location || 'Unknown',
      username: row.username || 'Unknown',
      role,
      files: row.files,
      bytes: row.bytes,
      limitFiles: quota.maxFiles,
      limitBytes: quota.maxBytes,
      utilizationPct: quota.unlimited ? 0 : Math.min(100, Math.max(filePct, bytePct)),
      unlimited: Boolean(quota.unlimited),
      lastSeen: row.lastSeen,
    };
  });

  return {
    windowMinutes: Math.max(1, Math.round(UPLOAD_RATE_LIMIT_WINDOW_MS / 60000)),
    limits: UPLOAD_RATE_LIMITS,
    stats: {
      blockedLast24h,
      allowedLast24h,
      uniqueBlockedIPs24h: uniqueBlockedIPs.length,
      activeHotspots15m: activeHotspots.length,
    },
    activeHotspots,
    recentBlocked,
  };
};
