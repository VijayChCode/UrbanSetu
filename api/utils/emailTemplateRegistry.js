import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as emailService from './emailService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const EMAIL_SERVICE_PATH = path.resolve(__dirname, './emailService.js');

const INTERNAL_EXPORTS = new Set([
  'sendEmailWithRetry',
  'sendEmail',
  'sendCustomEmail',
]);

let cachedRegistry = null;
let cachedMtimeMs = 0;

/**
 * Turns "sendYearInReviewEmail" into "Year In Review".
 */
const humanizeTemplateName = (fnName) => {
  const stripped = fnName
    .replace(/^send/, '')
    .replace(/Email$/, '')
    .replace(/Notification$/, ' Notification');
  return stripped
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Auto-categorizes templates by function name so newly added templates
 * in emailService.js are automatically grouped without manual config.
 */
const categorizeTemplate = (fnName) => {
  const lower = fnName.toLowerCase();

  if (lower.includes('otp') || lower.includes('password')) return 'Authentication & OTP';
  if (lower.includes('cloudinary') || lower.includes('maintenance') || lower.includes('rootadmin')) {
    return 'Infrastructure & System';
  }
  if (
    lower.includes('yearinreview') ||
    lower.includes('terms') ||
    lower.includes('festival') ||
    lower.includes('dataexport') ||
    lower.includes('creatorfeedback')
  ) {
    return 'Year in Review, Legal & Seasonal';
  }
  if (
    lower.includes('login') ||
    lower.includes('logout') ||
    lower.includes('session') ||
    lower.includes('lock') ||
    lower.includes('unlock') ||
    lower.includes('suspend') ||
    lower.includes('softban') ||
    lower.includes('deletion') ||
    lower.includes('purge') ||
    lower.includes('activation') ||
    lower.includes('restoration') ||
    lower.includes('promotion') ||
    lower.includes('demotion') ||
    lower.includes('adminapproval') ||
    lower.includes('adminrejection') ||
    lower.includes('welcome') ||
    lower.includes('profileupdate') ||
    lower.includes('reengagement')
  ) {
    return 'Account & Security';
  }
  if (lower.includes('appointment') || lower.includes('call') || lower.includes('prebooking') || lower.includes('chat')) {
    return 'Appointments, Calls & Chat';
  }
  if (lower.includes('loan') || lower.includes('emi') || lower.includes('autodebit') || lower.includes('rentpayment') || lower.includes('escrow') || lower.includes('contract') || lower.includes('lease') || lower.includes('checklist') || lower.includes('dispute')) {
    return 'Rentals, Contracts & Loans';
  }
  if (lower.includes('payment') || lower.includes('refund') || lower.includes('tokenreceived')) {
    return 'Payments & Refunds';
  }
  if (lower.includes('coin') || lower.includes('referral') || lower.includes('referred') || lower.includes('leaderboard') || lower.includes('badge')) {
    return 'Coins, Rewards & Referrals';
  }
  if (
    lower.includes('property') ||
    lower.includes('listing') ||
    lower.includes('pricedrop') ||
    lower.includes('search') ||
    lower.includes('trending') ||
    lower.includes('owner') ||
    lower.includes('verification') ||
    lower.includes('route') ||
    lower.includes('service') ||
    lower.includes('movers') ||
    lower.includes('agent')
  ) {
    return 'Properties, Listings & Services';
  }
  if (lower.includes('blog') || lower.includes('post') || lower.includes('comment') || lower.includes('community') || lower.includes('review') || lower.includes('rating')) {
    return 'Community, Blogs & Reviews';
  }
  if (lower.includes('support') || lower.includes('report') || lower.includes('subscription') || lower.includes('optout') || lower.includes('reminder') || lower.includes('updateannouncement') || lower.includes('message')) {
    return 'Support, Subscriptions & Updates';
  }
  return 'Other';
};

/**
 * Splits a parameter list string on top-level commas (ignoring nested {}, [], (), quotes).
 */
const splitTopLevelParams = (paramStr) => {
  const parts = [];
  let current = '';
  let braceDepth = 0;
  let bracketDepth = 0;
  let parenDepth = 0;
  let quote = null;

  for (let i = 0; i < paramStr.length; i++) {
    const ch = paramStr[i];
    const prev = paramStr[i - 1];

    if (quote) {
      current += ch;
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }

    if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth--;
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth--;
    else if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth--;
    else if (ch === ',' && braceDepth === 0 && bracketDepth === 0 && parenDepth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }

    current += ch;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
};

/**
 * Infers input control type for each function parameter.
 */
const inferParamInfo = (rawParam, index) => {
  // Find top-level '=' for default value
  let eqIdx = -1;
  let depth = 0;
  let quote = null;
  for (let i = 0; i < rawParam.length; i++) {
    const ch = rawParam[i];
    const prev = rawParam[i - 1];
    if (quote) {
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{' || ch === '[' || ch === '(') depth++;
    else if (ch === '}' || ch === ']' || ch === ')') depth--;
    else if (ch === '=' && depth === 0) {
      eqIdx = i;
      break;
    }
  }

  const namePart = (eqIdx >= 0 ? rawParam.slice(0, eqIdx) : rawParam).trim();
  const defaultRaw = eqIdx >= 0 ? rawParam.slice(eqIdx + 1).trim() : null;
  const isDestructuredObject = namePart.startsWith('{') && namePart.endsWith('}');

  let defaultValue = null;
  if (defaultRaw !== null) {
    if (
      (defaultRaw.startsWith("'") && defaultRaw.endsWith("'")) ||
      (defaultRaw.startsWith('"') && defaultRaw.endsWith('"'))
    ) {
      defaultValue = defaultRaw.slice(1, -1);
    } else if (defaultRaw === 'true') {
      defaultValue = true;
    } else if (defaultRaw === 'false') {
      defaultValue = false;
    } else if (defaultRaw === 'null') {
      defaultValue = null;
    } else if (/^-?\d+(\.\d+)?$/.test(defaultRaw)) {
      defaultValue = Number(defaultRaw);
    } else if (defaultRaw === 'new Date().getFullYear()') {
      defaultValue = new Date().getFullYear();
    } else {
      defaultValue = defaultRaw;
    }
  }

  const lower = namePart.toLowerCase();
  let kind = 'text';
  let tokenFormat = null;
  if (isDestructuredObject) {
    kind = 'object';
  } else if (lower.includes('emails') || defaultRaw === '[]') {
    kind = 'array';
  } else if (
    lower.includes('details') ||
    namePart === 'update' ||
    namePart === 'blog' ||
    namePart === 'transaction' ||
    namePart === 'searchCriteria' ||
    namePart === 'listingDraft' ||
    defaultRaw === '{}'
  ) {
    kind = 'object';
  } else if (typeof defaultValue === 'boolean' || lower.startsWith('is') || lower.startsWith('has')) {
    kind = 'boolean';
  } else if (lower === 'otp' || (lower.endsWith('otp') && !lower.includes('link'))) {
    kind = 'otp';
  } else if (lower === 'reviewtoken') {
    kind = 'token';
    tokenFormat = 'base64url12';
  } else if (lower === 'sharetoken') {
    kind = 'token';
    tokenFormat = 'hex16';
  } else if (
    (lower === 'token' || lower.endsWith('token') || lower === 'secret' || lower === 'nonce') &&
    !lower.includes('link') &&
    !lower.includes('url') &&
    !lower.includes('amount')
  ) {
    kind = 'token';
    tokenFormat = 'base64url16';
  } else if (lower === 'referralcode') {
    kind = 'token';
    tokenFormat = 'code8';
  } else if (lower === 'ticketid') {
    kind = 'token';
    tokenFormat = 'ticket';
  } else if (lower === 'quarter') {
    kind = 'quarter';
  } else if (lower === 'role') {
    kind = 'role';
  } else if (
    typeof defaultValue === 'number' ||
    lower === 'year' ||
    lower === 'amount' ||
    lower === 'balance' ||
    lower === 'rank' ||
    lower.includes('days') ||
    lower.includes('count') ||
    lower.includes('earned')
  ) {
    kind = 'number';
  } else if (lower.includes('email')) {
    kind = 'email';
  }

  const isPrimaryEmail =
    !isDestructuredObject &&
    index === 0 &&
    (lower === 'email' || lower === 'useremail' || lower === 'toemail' || lower === 'tenantemail' || lower === 'buyeremail');

  let destructuredKeys = [];
  if (isDestructuredObject) {
    const inner = namePart.slice(1, -1).trim();
    destructuredKeys = splitTopLevelParams(inner)
      .map((p) => p.split('=')[0].trim())
      .filter(Boolean);
  }

  return {
    name: isDestructuredObject ? 'payload' : namePart,
    displayName: isDestructuredObject ? `{ ${destructuredKeys.join(', ')} }` : namePart,
    kind,
    tokenFormat,
    optional: defaultRaw !== null,
    defaultRaw,
    defaultValue,
    isPrimaryEmail,
    isDestructuredObject,
    destructuredKeys,
  };
};

/**
 * Extracts balanced parenthesized parameter list starting at index of '('.
 */
const extractBalancedParens = (src, openIdx) => {
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    const prev = src[i - 1];
    if (quote) {
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return src.slice(openIdx + 1, i);
    }
  }
  return '';
};

/**
 * Inspects a function body slice to discover nested keys read from an object parameter,
 * e.g. `const { username, role } = userDetails;` or `details?.amount`.
 */
const extractObjectKeysFromBody = (bodySlice, paramName) => {
  if (!bodySlice || !paramName || !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(paramName)) return [];
  const keys = new Set();
  const escaped = paramName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 1. Destructuring: const { a, b = 'x', c: alias } = paramName
  const destructRe = new RegExp(`(?:const|let|var)\\s*\\{([^}]{1,400})\\}\\s*=\\s*${escaped}(?:\\s*\\|\\|\\s*\\{\\s*\\})?\\s*[;\\n]`, 'g');
  let m;
  while ((m = destructRe.exec(bodySlice)) !== null) {
    for (const rawEntry of splitTopLevelParams(m[1])) {
      const cleaned = rawEntry.replace(/^\.\.\./, '').trim();
      const beforeDefault = cleaned.split('=')[0].trim();
      const keyName = beforeDefault.split(':')[0].trim();
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(keyName)) {
        keys.add(keyName);
      }
    }
  }

  // 2. Direct property access: paramName.foo or paramName?.foo
  const dotRe = new RegExp(`\\b${escaped}\\??\\.([A-Za-z_$][A-Za-z0-9_$]*)`, 'g');
  while ((m = dotRe.exec(bodySlice)) !== null) {
    const key = m[1];
    // Skip common JS built-in methods
    if (!['toString', 'toLocaleString', 'valueOf', 'hasOwnProperty', 'map', 'filter', 'forEach', 'length', 'join', 'slice', 'push', 'includes', 'replace', 'trim', 'toLowerCase', 'toUpperCase', 'split'].includes(key)) {
      keys.add(key);
    }
  }

  return Array.from(keys).slice(0, 20);
};

/**
 * Scans api/utils/emailService.js dynamically (cached by file mtime) and returns
 * metadata for every callable exported `send*` function.
 */
export const getEmailTemplatesRegistry = ({ forceRefresh = false } = {}) => {
  try {
    const stat = fs.statSync(EMAIL_SERVICE_PATH);
    if (!forceRefresh && cachedRegistry && stat.mtimeMs === cachedMtimeMs) {
      return cachedRegistry;
    }

    const source = fs.readFileSync(EMAIL_SERVICE_PATH, 'utf8');
    const regex = /^export\s+const\s+(send[A-Za-z0-9_]*)\s*=\s*async\s*\(/gm;
    const rawMatches = [];
    let match;
    while ((match = regex.exec(source)) !== null) {
      rawMatches.push({ index: match.index, length: match[0].length, fnName: match[1] });
    }

    const templates = [];
    const seen = new Set();

    for (let i = 0; i < rawMatches.length; i++) {
      const { index, length, fnName } = rawMatches[i];
      if (INTERNAL_EXPORTS.has(fnName) || seen.has(fnName)) continue;
      if (typeof emailService[fnName] !== 'function') continue;

      seen.add(fnName);
      const openParenIdx = index + length - 1;
      const paramStr = extractBalancedParens(source, openParenIdx);
      const nextFnStart = i + 1 < rawMatches.length ? rawMatches[i + 1].index : source.length;
      const bodySlice = source.slice(openParenIdx + paramStr.length + 2, nextFnStart);

      const params = splitTopLevelParams(paramStr).map((raw, idx) => {
        const info = inferParamInfo(raw, idx);
        if (info.kind === 'object' && !info.isDestructuredObject) {
          info.objectKeys = extractObjectKeysFromBody(bodySlice, info.name);
        } else {
          info.objectKeys = info.destructuredKeys || [];
        }
        return info;
      });
      const lineNumber = source.slice(0, index).split('\n').length;

      const hasDestructuredEmail =
        params.length === 1 &&
        params[0].isDestructuredObject &&
        params[0].destructuredKeys.some((k) => k.toLowerCase().includes('email') || k.toLowerCase() === 'to');

      const supportsSmartToken = fnName === 'sendYearInReviewEmail';
      const supportsPolicyTracking =
        fnName === 'sendAnnualTermsUpdateEmail'
          ? 'annual'
          : fnName === 'sendQuarterlyTermsUpdateEmail'
            ? 'quarterly'
            : null;
      const acceptsRecipient = params.some((p) => p.isPrimaryEmail || p.kind === 'email' || p.name === 'adminEmails') || hasDestructuredEmail;

      templates.push({
        name: fnName,
        label: humanizeTemplateName(fnName),
        category: categorizeTemplate(fnName),
        lineNumber,
        params,
        acceptsRecipient,
        supportsSmartToken,
        supportsPolicyTracking,
        signature: `${fnName}(${paramStr.replace(/\s+/g, ' ').trim()})`,
      });
    }

    templates.sort((a, b) => a.label.localeCompare(b.label));

    const categoryCounts = {};
    for (const tpl of templates) {
      categoryCounts[tpl.category] = (categoryCounts[tpl.category] || 0) + 1;
    }

    cachedRegistry = {
      templates,
      categories: Object.entries(categoryCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      total: templates.length,
      sourceFile: 'api/utils/emailService.js',
      scannedAt: new Date().toISOString(),
    };
    cachedMtimeMs = stat.mtimeMs;
    return cachedRegistry;
  } catch (err) {
    console.error('[EmailTemplateRegistry] Failed scanning emailService.js:', err.message);
    return {
      templates: [],
      categories: [],
      total: 0,
      sourceFile: 'api/utils/emailService.js',
      scannedAt: new Date().toISOString(),
      error: err.message,
    };
  }
};

export const getEmailTemplateFunction = (fnName) => {
  if (!fnName || INTERNAL_EXPORTS.has(fnName) || !/^send[A-Za-z0-9_]*$/.test(fnName)) {
    return null;
  }
  const fn = emailService[fnName];
  return typeof fn === 'function' ? fn : null;
};
