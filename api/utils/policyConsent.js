import User from '../models/user.model.js';

// Effective rollout cutoff in IST: prevents historical quarters (e.g. Oct 2026 Q4)
// before this feature was introduced from triggering unless explicitly dispatched to a user.
const POLICY_ROLLOUT_AT = new Date('2026-12-10T00:00:00+05:30');

const QUARTER_METADATA = {
  1: {
    monthDay: '01-05',
    effectiveLabelPrefix: 'January 5',
    periodLabel: 'Q1 (Jan – Mar)'
  },
  2: {
    monthDay: '04-05',
    effectiveLabelPrefix: 'April 5',
    periodLabel: 'Q2 (Apr – Jun)'
  },
  3: {
    monthDay: '07-05',
    effectiveLabelPrefix: 'July 5',
    periodLabel: 'Q3 (Jul – Sep)'
  },
  4: {
    monthDay: '10-05',
    effectiveLabelPrefix: 'October 5',
    periodLabel: 'Q4 (Oct – Dec)'
  }
};

const ANNUAL_HIGHLIGHTS = [
  'Updated annual User & Marketplace Terms, transaction transparency, and dispute resolution standards.',
  'Clarified data retention, account security protections, and yearly consent controls.',
  'Reaffirmed privacy safeguards governing bookings, verified listings, messages, and rent wallet records.'
];

const QUARTERLY_HIGHLIGHTS = [
  'Updated quarterly Terms of Service and operational guidelines for listings, bookings, and rentals.',
  'Refined Privacy Policy disclosures covering analytics, session security, and third-party integrations.',
  'Aligned platform usage protections and community policies for the active quarter.'
];

export const buildAnnualCycle = (year) => {
  const numericYear = Number(year);
  if (!Number.isInteger(numericYear) || numericYear < 2025) return null;
  const effectiveAt = new Date(`${numericYear}-12-15T00:00:00+05:30`);
  return {
    version: `annual-${numericYear}`,
    type: 'annual',
    year: numericYear,
    quarter: null,
    periodLabel: `Annual ${numericYear}`,
    effectiveDate: `December 15, ${numericYear}`,
    effectiveAt,
    title: `Annual ${numericYear} Terms & Privacy Update`,
    subtitle: 'Please review and accept our updated Terms of Service and Privacy Policy to continue using UrbanSetu.',
    highlights: ANNUAL_HIGHLIGHTS
  };
};

export const buildQuarterlyCycle = (year, quarterNumber) => {
  const numericYear = Number(year);
  const numericQuarter = Number(quarterNumber);
  const meta = QUARTER_METADATA[numericQuarter];
  if (!Number.isInteger(numericYear) || numericYear < 2025 || !meta) return null;
  const effectiveAt = new Date(`${numericYear}-${meta.monthDay}T00:00:00+05:30`);
  return {
    version: `quarterly-${numericYear}-Q${numericQuarter}`,
    type: 'quarterly',
    year: numericYear,
    quarter: `Q${numericQuarter}`,
    periodLabel: `Q${numericQuarter} ${numericYear}`,
    effectiveDate: `${meta.effectiveLabelPrefix}, ${numericYear}`,
    effectiveAt,
    title: `Q${numericQuarter} ${numericYear} Terms & Privacy Update`,
    subtitle: 'We have completed our quarterly policy review. Please review and accept the updated Terms & Privacy Policy to continue.',
    highlights: QUARTERLY_HIGHLIGHTS
  };
};

export const parsePolicyVersion = (version) => {
  if (typeof version !== 'string') return null;
  const trimmed = version.trim();
  const annualMatch = /^annual-(\d{4})$/.exec(trimmed);
  if (annualMatch) {
    return buildAnnualCycle(Number(annualMatch[1]));
  }
  const quarterlyMatch = /^quarterly-(\d{4})-Q([1-4])$/.exec(trimmed);
  if (quarterlyMatch) {
    return buildQuarterlyCycle(Number(quarterlyMatch[1]), Number(quarterlyMatch[2]));
  }
  return null;
};

const getISTCalendarParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  return {
    year: parseInt(parts.find((p) => p.type === 'year')?.value || date.getFullYear(), 10),
    month: parseInt(parts.find((p) => p.type === 'month')?.value || date.getMonth() + 1, 10),
    day: parseInt(parts.find((p) => p.type === 'day')?.value || date.getDate(), 10)
  };
};

export const getScheduledPolicyCyclesUpTo = (now = new Date()) => {
  const { year: istYear } = getISTCalendarParts(now);
  const candidates = [];

  for (let y = 2026; y <= istYear; y++) {
    for (let q = 1; q <= 4; q++) {
      candidates.push(buildQuarterlyCycle(y, q));
    }
    candidates.push(buildAnnualCycle(y));
  }

  return candidates
    .filter(
      (cycle) =>
        cycle &&
        cycle.effectiveAt >= POLICY_ROLLOUT_AT &&
        cycle.effectiveAt.getTime() <= now.getTime()
    )
    .sort((a, b) => a.effectiveAt.getTime() - b.effectiveAt.getTime());
};

export const getLatestScheduledPolicyCycle = (now = new Date()) => {
  const active = getScheduledPolicyCyclesUpTo(now);
  return active.length > 0 ? active[active.length - 1] : null;
};

const getLatestDispatchedCycleForUser = (user) => {
  const candidates = [];

  if (Array.isArray(user?.annualTermsSent)) {
    for (const yr of user.annualTermsSent) {
      const cycle = buildAnnualCycle(yr);
      if (cycle) candidates.push(cycle);
    }
  }

  if (Array.isArray(user?.quarterlyTermsSent)) {
    for (const qKey of user.quarterlyTermsSent) {
      const match = /^(\d{4})-Q([1-4])$/.exec(String(qKey || '').trim());
      if (match) {
        const cycle = buildQuarterlyCycle(Number(match[1]), Number(match[2]));
        if (cycle) candidates.push(cycle);
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.effectiveAt.getTime() - b.effectiveAt.getTime());
  return candidates[candidates.length - 1];
};

export const hasUserAcceptedVersion = (user, version) => {
  if (!user || !version) return false;
  const consent = user.policyConsent;
  if (!consent) return false;

  if (consent.lastAcceptedVersion === version) {
    return true;
  }

  if (Array.isArray(consent.acceptedVersions)) {
    return consent.acceptedVersions.some((entry) => entry && entry.version === version);
  }

  return false;
};

export const evaluateUserPolicyStatus = (user, now = new Date()) => {
  const scheduled = getLatestScheduledPolicyCycle(now);
  const dispatched = getLatestDispatchedCycleForUser(user);

  let requiredCycle = null;
  if (scheduled && dispatched) {
    requiredCycle =
      dispatched.effectiveAt.getTime() >= scheduled.effectiveAt.getTime() ? dispatched : scheduled;
  } else {
    requiredCycle = dispatched || scheduled || null;
  }

  const lastAcceptedVersion = user?.policyConsent?.lastAcceptedVersion || null;
  const lastAcceptedType = user?.policyConsent?.lastAcceptedType || null;
  const lastAcceptedAt = user?.policyConsent?.lastAcceptedAt || null;

  if (!requiredCycle) {
    return {
      requiresAcceptance: false,
      version: null,
      type: null,
      title: null,
      subtitle: null,
      periodLabel: null,
      effectiveDate: null,
      highlights: [],
      lastAcceptedVersion,
      lastAcceptedType,
      lastAcceptedAt
    };
  }

  const accepted = hasUserAcceptedVersion(user, requiredCycle.version);

  return {
    requiresAcceptance: !accepted,
    version: requiredCycle.version,
    type: requiredCycle.type,
    title: requiredCycle.title,
    subtitle: requiredCycle.subtitle,
    periodLabel: requiredCycle.periodLabel,
    effectiveDate: requiredCycle.effectiveDate,
    highlights: requiredCycle.highlights,
    lastAcceptedVersion,
    lastAcceptedType,
    lastAcceptedAt
  };
};

export const buildInitialPolicyConsent = (req = null, now = new Date()) => {
  const activeCycle = getLatestScheduledPolicyCycle(now);
  if (!activeCycle) {
    return undefined;
  }

  const ip =
    req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    req?.ip ||
    req?.connection?.remoteAddress ||
    null;
  const userAgent = typeof req?.get === 'function' ? req.get('User-Agent') || null : null;

  return {
    lastAcceptedVersion: activeCycle.version,
    lastAcceptedType: activeCycle.type,
    lastAcceptedAt: now,
    acceptedVersions: [
      {
        version: activeCycle.version,
        type: activeCycle.type,
        acceptedAt: now,
        ip,
        userAgent
      }
    ]
  };
};

export const recordPolicyAcceptance = async (userId, { version, req = null } = {}) => {
  const user = await User.findById(userId);
  if (!user) {
    return { notFound: true };
  }

  const currentStatus = evaluateUserPolicyStatus(user);
  const targetVersion = (typeof version === 'string' && version.trim()) || currentStatus.version;
  const parsedCycle = parsePolicyVersion(targetVersion);

  if (!parsedCycle) {
    return { invalidVersion: true };
  }

  if (hasUserAcceptedVersion(user, parsedCycle.version)) {
    // Ensure top-level lastAccepted* reflects this latest cycle if only present in array
    if (user.policyConsent?.lastAcceptedVersion !== parsedCycle.version) {
      const updated = await User.findByIdAndUpdate(
        userId,
        {
          $set: {
            'policyConsent.lastAcceptedVersion': parsedCycle.version,
            'policyConsent.lastAcceptedType': parsedCycle.type,
            'policyConsent.lastAcceptedAt': user.policyConsent?.lastAcceptedAt || new Date()
          }
        },
        { new: true }
      );
      return {
        success: true,
        alreadyAccepted: true,
        policyConsent: updated.policyConsent,
        policyStatus: evaluateUserPolicyStatus(updated)
      };
    }

    return {
      success: true,
      alreadyAccepted: true,
      policyConsent: user.policyConsent,
      policyStatus: evaluateUserPolicyStatus(user)
    };
  }

  const now = new Date();
  const ip =
    req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    req?.ip ||
    req?.connection?.remoteAddress ||
    null;
  const userAgent = typeof req?.get === 'function' ? req.get('User-Agent') || null : null;

  const entry = {
    version: parsedCycle.version,
    type: parsedCycle.type,
    acceptedAt: now,
    ip,
    userAgent
  };

  // Conditionally push to prevent duplicate entries from concurrent requests/tabs
  await User.updateOne(
    {
      _id: userId,
      'policyConsent.acceptedVersions.version': { $ne: parsedCycle.version }
    },
    {
      $push: {
        'policyConsent.acceptedVersions': entry
      }
    }
  );

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        'policyConsent.lastAcceptedVersion': parsedCycle.version,
        'policyConsent.lastAcceptedType': parsedCycle.type,
        'policyConsent.lastAcceptedAt': now
      }
    },
    { new: true }
  );

  return {
    success: true,
    alreadyAccepted: false,
    policyConsent: updatedUser.policyConsent,
    policyStatus: evaluateUserPolicyStatus(updatedUser)
  };
};
