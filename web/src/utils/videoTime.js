/**
 * Parse a video timestamp value (number, "111s", "1m51s", "1h2m3s", or "1:51")
 * into seconds. Returns 0 for invalid, empty, or non-positive inputs.
 */
export const parseVideoTimestamp = (rawValue) => {
  if (rawValue === null || rawValue === undefined) return 0;
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) && rawValue > 0 ? rawValue : 0;
  }

  const str = String(rawValue).trim().toLowerCase();
  if (!str) return 0;

  // Numeric seconds with optional trailing "s" (e.g. "111", "111.5", "111s")
  if (/^\d+(?:\.\d+)?s?$/.test(str)) {
    const num = parseFloat(str.replace(/s$/, ''));
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  // HMS duration format (e.g. "1m51s", "1h2m3s", "2m")
  const hmsMatch = str.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s?)?$/);
  if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
    const hours = parseFloat(hmsMatch[1] || 0);
    const mins = parseFloat(hmsMatch[2] || 0);
    const secs = parseFloat(hmsMatch[3] || 0);
    const total = hours * 3600 + mins * 60 + secs;
    return Number.isFinite(total) && total > 0 ? total : 0;
  }

  // Colon format (e.g. "1:51", "01:02:03")
  if (/^\d+:\d{1,2}(?::\d{1,2}(?:\.\d+)?)?$/.test(str)) {
    const parts = str.split(':').map(Number);
    if (parts.every((n) => Number.isFinite(n) && n >= 0)) {
      const total = parts.reduce((acc, val) => acc * 60 + val, 0);
      return total > 0 ? total : 0;
    }
  }

  return 0;
};

/**
 * Clamp a requested initial start time against the known media duration.
 * If requestedTime meets or exceeds duration, clamps slightly before the end
 * so the player opens cleanly instead of immediately firing ended.
 */
export const clampVideoStartTime = (requestedTime, mediaDuration) => {
  if (!Number.isFinite(requestedTime) || requestedTime <= 0) return 0;
  if (!Number.isFinite(mediaDuration) || mediaDuration <= 0) return requestedTime;
  if (requestedTime >= mediaDuration) {
    return mediaDuration > 1 ? Math.max(0, mediaDuration - 0.5) : 0;
  }
  return requestedTime;
};

/**
 * Extract an initial playback timestamp (in seconds) from URL query params
 * (`?t=` or `?start=`) or a media-fragment hash (`#t=`).
 */
export const extractTimestampFromLocation = (search = '', hash = '') => {
  if (search) {
    const searchParams = new URLSearchParams(search);
    const tParam = searchParams.get('t') ?? searchParams.get('start');
    if (tParam !== null) {
      return parseVideoTimestamp(tParam);
    }
  }

  if (hash) {
    const hashMatch = hash.match(/^#t=([^&]+)/i);
    if (hashMatch) {
      try {
        return parseVideoTimestamp(decodeURIComponent(hashMatch[1]));
      } catch {
        return parseVideoTimestamp(hashMatch[1]);
      }
    }
  }

  return 0;
};
