import express from 'express';
import mongoose from 'mongoose';
import User from '../models/user.model.js';
import AdminEmailLog from '../models/adminEmailLog.model.js';
import { verifyToken, verifyAdmin } from '../utils/verify.js';
import { sendEmailWithRetry } from '../utils/emailService.js';
import { getEmailTemplatesRegistry, getEmailTemplateFunction } from '../utils/emailTemplateRegistry.js';
import { getOrCreateYearInReviewToken } from '../utils/yearInReviewToken.js';
import { evaluateUserPolicyStatus, buildAnnualCycle, buildQuarterlyCycle } from '../utils/policyConsent.js';
import { renderRichMarkdownToEmailHtml } from '../utils/richEmailRenderer.js';
import { getQuarterInfo } from '../schedulers/termsUpdateScheduler.js';

const router = express.Router();
const MAX_RECIPIENTS_PER_DISPATCH = 500;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeUrl = (url = '') => {
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
};

const personalize = (text = '', recipient = {}) =>
  String(text)
    .replace(/\{\{\s*username\s*\}\}/gi, recipient.username || recipient.email?.split('@')[0] || 'User')
    .replace(/\{\{\s*email\s*\}\}/gi, recipient.email || '')
    .replace(/\{\{\s*role\s*\}\}/gi, recipient.role || 'user');

const personalizeDeep = (val, recipient = {}) => {
  if (typeof val === 'string') return personalize(val, recipient);
  if (Array.isArray(val)) return val.map((item) => personalizeDeep(item, recipient));
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = personalizeDeep(v, recipient);
    }
    return out;
  }
  return val;
};

const buildBrandedCustomHtml = ({ heading, preheader, body, ctaText, ctaUrl, recipient }) => {
  const personalizedHeading = escapeHtml(personalize(heading || 'Message from UrbanSetu', recipient));
  const personalizedBodyHtml = renderRichMarkdownToEmailHtml(personalize(body || '', recipient), { dark: true });
  const safePreheader = preheader ? escapeHtml(personalize(preheader, recipient)) : '';
  const safeCtaUrl = sanitizeUrl(ctaUrl);
  const safeCtaText = ctaText ? escapeHtml(personalize(ctaText, recipient)) : '';
  const year = new Date().getFullYear();

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    </head>
    <body style="margin:0;padding:0;background-color:#0f172a;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
      ${safePreheader ? `<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${safePreheader}</span>` : ''}
      <div style="max-width:600px;margin:0 auto;padding:24px 16px;">
        <div style="background:linear-gradient(135deg,#1e293b 0%,#0f172a 100%);border:1px solid rgba(255,255,255,0.1);border-radius:20px;padding:36px 28px;color:#e2e8f0;box-shadow:0 20px 25px -5px rgba(0,0,0,0.25);">
          <div style="text-align:center;margin-bottom:28px;">
            <h1 style="margin:0;font-size:28px;font-weight:800;color:#60a5fa;letter-spacing:-0.02em;">UrbanSetu</h1>
            <div style="height:3px;width:36px;background:#3b82f6;margin:10px auto 0;border-radius:2px;"></div>
          </div>

          <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#ffffff;line-height:1.3;">
            ${personalizedHeading}
          </h2>

          <div style="font-size:15px;line-height:1.7;color:#cbd5e1;margin-bottom:24px;">
            ${personalizedBodyHtml}
          </div>

          ${safeCtaUrl && safeCtaText ? `
            <div style="text-align:center;margin:28px 0;">
              <a href="${escapeHtml(safeCtaUrl)}" style="display:inline-block;background:linear-gradient(135deg,#3b82f6 0%,#6366f1 100%);color:#ffffff;text-decoration:none;padding:13px 32px;border-radius:999px;font-weight:700;font-size:15px;">
                ${safeCtaText}
              </a>
            </div>
          ` : ''}

          <div style="margin-top:32px;padding-top:20px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;font-size:12px;color:#64748b;line-height:1.6;">
            © ${year} UrbanSetu. All rights reserved.<br />
            Sent by the UrbanSetu Admin Team.
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
};

const normalizeRecipients = async (rawRecipients = []) => {
  if (!Array.isArray(rawRecipients)) return [];
  const dedup = new Map();

  const userIds = rawRecipients
    .map((r) => r?.userId)
    .filter((id) => id && mongoose.Types.ObjectId.isValid(id));
  const emails = rawRecipients
    .map((r) => String(r?.email || '').trim().toLowerCase())
    .filter((e) => EMAIL_REGEX.test(e));

  const users = await User.find({
    $or: [
      ...(userIds.length ? [{ _id: { $in: userIds } }] : []),
      ...(emails.length ? [{ email: { $in: emails } }] : []),
    ],
  })
    .select('_id email username role status isSubscribed yearInReviewSent yearInReviewTokens')
    .lean();

  const byId = new Map(users.map((u) => [u._id.toString(), u]));
  const byEmail = new Map(users.map((u) => [u.email.toLowerCase(), u]));

  for (const item of rawRecipients) {
    const email = String(item?.email || '').trim().toLowerCase();
    const matched = (item?.userId && byId.get(String(item.userId))) || byEmail.get(email);
    const resolvedEmail = matched?.email?.toLowerCase() || email;
    if (!EMAIL_REGEX.test(resolvedEmail)) continue;
    if (dedup.has(resolvedEmail)) continue;

    dedup.set(resolvedEmail, {
      userId: matched?._id || null,
      email: resolvedEmail,
      username: matched?.username || item?.username || resolvedEmail.split('@')[0],
      role: matched?.role || item?.role || 'user',
      userDoc: matched || null,
    });
  }

  return Array.from(dedup.values()).slice(0, MAX_RECIPIENTS_PER_DISPATCH);
};

// All routes require authenticated admin or rootadmin
router.use(verifyToken, verifyAdmin);

/**
 * GET /api/admin/emails/templates
 * Dynamically lists all exported send* email templates from api/utils/emailService.js
 */
router.get('/templates', (req, res) => {
  const { search = '', category = 'all', refresh = '0' } = req.query;
  const registry = getEmailTemplatesRegistry({ forceRefresh: refresh === '1' || refresh === 'true' });

  let filtered = registry.templates;
  if (category && category !== 'all') {
    filtered = filtered.filter((t) => t.category === category);
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.label.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.signature.toLowerCase().includes(q)
    );
  }

  res.json({
    success: true,
    total: registry.total,
    filteredCount: filtered.length,
    categories: registry.categories,
    sourceFile: registry.sourceFile,
    scannedAt: registry.scannedAt,
    templates: filtered,
  });
});

/**
 * GET /api/admin/emails/users
 * Searchable & filterable user directory for pinpoint recipient selection
 */
router.get('/users', async (req, res) => {
  try {
    const {
      search = '',
      role = 'all',
      status = 'all',
      subscribed = 'all',
      yirYear = '',
      yirStatus = 'all',
      termsFilter = 'all',
      policyStatus = 'all',
      page = '1',
      limit = '20',
    } = req.query;

    const currentQuarter = getQuarterInfo();
    const currentYearNum = currentQuarter.year;

    const query = {};
    if (role && role !== 'all') {
      query.role = role;
    }
    if (status && status !== 'all') {
      query.status = status;
    }
    if (subscribed === 'true') {
      query.isSubscribed = true;
    } else if (subscribed === 'false') {
      query.isSubscribed = false;
    }

    const parsedYear = parseInt(yirYear, 10);
    if (Number.isFinite(parsedYear) && parsedYear >= 2020 && parsedYear <= 2100) {
      if (yirStatus === 'sent') {
        query.yearInReviewSent = parsedYear;
      } else if (yirStatus === 'unsent') {
        query.yearInReviewSent = { $ne: parsedYear };
      }
    }

    if (termsFilter === 'annual_sent') {
      query.annualTermsSent = currentYearNum;
    } else if (termsFilter === 'annual_unsent') {
      query.annualTermsSent = { $ne: currentYearNum };
    } else if (termsFilter === 'quarterly_sent') {
      query.quarterlyTermsSent = currentQuarter.quarterKey;
    } else if (termsFilter === 'quarterly_unsent') {
      query.quarterlyTermsSent = { $ne: currentQuarter.quarterKey };
    }

    if (search && search.trim()) {
      const term = search.trim();
      const safeRegex = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const orClauses = [
        { email: { $regex: safeRegex, $options: 'i' } },
        { username: { $regex: safeRegex, $options: 'i' } },
        { mobileNumber: { $regex: safeRegex, $options: 'i' } },
      ];
      if (mongoose.Types.ObjectId.isValid(term)) {
        orClauses.push({ _id: new mongoose.Types.ObjectId(term) });
      }
      query.$or = orClauses;
    }

    const selectAll = req.query.all === 'true' || req.query.all === '1';
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = selectAll
      ? MAX_RECIPIENTS_PER_DISPATCH
      : Math.min(100, Math.max(5, parseInt(limit, 10) || 20));
    const skip = selectAll ? 0 : (pageNum - 1) * limitNum;

    const baseProjection =
      '_id username email role status mobileNumber isSubscribed isDefaultAdmin createdAt yearInReviewSent yearInReviewTokens annualTermsSent quarterlyTermsSent policyConsent avatar';

    const formatUser = (u) => {
      const tokens = u.yearInReviewTokens instanceof Map
        ? Object.fromEntries(u.yearInReviewTokens)
        : (u.yearInReviewTokens || {});
      const policyEval = evaluateUserPolicyStatus(u);
      return {
        _id: u._id,
        username: u.username,
        email: u.email,
        role: u.role || 'user',
        status: u.status || 'active',
        mobileNumber: u.mobileNumber || '',
        isSubscribed: Boolean(u.isSubscribed),
        isDefaultAdmin: Boolean(u.isDefaultAdmin),
        avatar: u.avatar || null,
        createdAt: u.createdAt,
        yearInReviewSent: u.yearInReviewSent || [],
        hasCurrentYearToken: Boolean(tokens[String(parsedYear || currentYearNum)]),
        annualTermsSent: u.annualTermsSent || [],
        quarterlyTermsSent: u.quarterlyTermsSent || [],
        policyAcceptedLatest: !policyEval.requiresAcceptance,
        policyRequiredVersion: policyEval.version,
        policyRequiredLabel: policyEval.periodLabel,
        policyLastAcceptedVersion: policyEval.lastAcceptedVersion,
        policyLastAcceptedType: policyEval.lastAcceptedType,
        policyLastAcceptedAt: policyEval.lastAcceptedAt,
      };
    };

    let formatted;
    let total;

    if (policyStatus === 'accepted' || policyStatus === 'pending') {
      // Evaluate policy acceptance precisely via the shared policyConsent utility
      const allMatched = await User.find(query).select(baseProjection).sort({ createdAt: -1 }).lean();
      const filteredByPolicy = allMatched
        .map(formatUser)
        .filter((u) => (policyStatus === 'accepted' ? u.policyAcceptedLatest : !u.policyAcceptedLatest));
      total = filteredByPolicy.length;
      formatted = filteredByPolicy.slice(skip, skip + limitNum);
    } else {
      const [users, totalCount] = await Promise.all([
        User.find(query)
          .select(baseProjection)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum)
          .lean(),
        User.countDocuments(query),
      ]);
      total = totalCount;
      formatted = users.map(formatUser);
    }

    res.json({
      success: true,
      currentYear: currentYearNum,
      currentQuarter: currentQuarter.quarterKey,
      currentQuarterLabel: currentQuarter.quarterLabel,
      users: formatted,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    console.error('[AdminEmail] Failed fetching users:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch users', error: err.message });
  }
});

/**
 * POST /api/admin/emails/send-template
 * Dispatches any exported send* template from emailService.js to selected recipients
 */
router.post('/send-template', async (req, res) => {
  try {
    const {
      templateName,
      recipients: rawRecipients = [],
      args = {},
      markYearInReviewSent = false,
      markPolicyTermsSent = false,
    } = req.body || {};

    const fn = getEmailTemplateFunction(templateName);
    if (!fn) {
      return res.status(400).json({
        success: false,
        message: `Template "${templateName}" was not found in emailService.js.`,
      });
    }

    const registry = getEmailTemplatesRegistry();
    const meta = registry.templates.find((t) => t.name === templateName);
    if (!meta) {
      return res.status(400).json({ success: false, message: 'Template metadata unavailable.' });
    }

    // Server-side validation for strict parameter rules (e.g., 6-digit OTP, year, quarter)
    for (const p of meta.params) {
      const val = args[p.name];
      if (p.kind === 'otp') {
        const cleaned = String(val ?? '').trim();
        if (!/^\d{6}$/.test(cleaned)) {
          return res.status(400).json({
            success: false,
            message: `Parameter "${p.name}" must be exactly 6 digits (0–9).`,
          });
        }
      }
      if (p.name.toLowerCase() === 'year' && val !== undefined && val !== '') {
        const yr = Number(val);
        if (!Number.isInteger(yr) || yr < 2000 || yr > 2100) {
          return res.status(400).json({
            success: false,
            message: 'Parameter "year" must be a valid 4-digit year (2000–2100).',
          });
        }
      }
      if (p.kind === 'quarter' && val !== undefined && val !== '') {
        if (!/^Q[1-4]$/i.test(String(val).trim())) {
          return res.status(400).json({
            success: false,
            message: 'Parameter "quarter" must be Q1, Q2, Q3, or Q4.',
          });
        }
      }
    }

    const recipients = await normalizeRecipients(rawRecipients);
    if (recipients.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one valid recipient email.',
      });
    }

    const results = [];
    let sentCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < recipients.length; i++) {
      const recipient = recipients[i];
      const builtArgs = [];
      let usedReviewToken = null;
      let yirYearNum = null;

      for (const param of meta.params) {
        const rawVal = args[param.name];
        const lower = param.name.toLowerCase();

        if (param.isDestructuredObject) {
          const obj = rawVal && typeof rawVal === 'object' ? personalizeDeep(rawVal, recipient) : {};
          if (param.destructuredKeys.includes('to') && !obj.to) obj.to = recipient.email;
          if (param.destructuredKeys.includes('email') && !obj.email) obj.email = recipient.email;
          if (param.destructuredKeys.includes('username') && !obj.username) obj.username = recipient.username;
          builtArgs.push(obj);
          continue;
        }

        if (param.isPrimaryEmail) {
          builtArgs.push(recipient.email);
          continue;
        }

        if (lower === 'adminemails') {
          if (Array.isArray(rawVal) && rawVal.length > 0) builtArgs.push(rawVal);
          else builtArgs.push([recipient.email]);
          continue;
        }

        if (templateName === 'sendYearInReviewEmail' && lower === 'reviewtoken') {
          const yr = parseInt(args.year || new Date().getFullYear(), 10);
          yirYearNum = yr;
          const explicitToken = typeof rawVal === 'string' ? rawVal.trim() : '';

          if (explicitToken && recipients.length === 1 && recipient.userId) {
            // Single recipient with admin-generated/custom token: persist it so the link works immediately
            await User.findByIdAndUpdate(recipient.userId, {
              $set: { [`yearInReviewTokens.${yr}`]: explicitToken },
            }).catch(() => {});
            usedReviewToken = explicitToken;
          } else if (explicitToken && !recipient.userId) {
            usedReviewToken = explicitToken;
          } else if (recipient.userId) {
            // Bulk send or blank token: auto-generate/reuse each user's unique DB token
            usedReviewToken = await getOrCreateYearInReviewToken(recipient.userId, yr);
          } else {
            usedReviewToken = explicitToken || null;
          }
          builtArgs.push(usedReviewToken);
          continue;
        }

        if (
          rawVal === undefined ||
          rawVal === null ||
          rawVal === ''
        ) {
          if (lower === 'username' || lower === 'recipientname' || lower === 'name') {
            builtArgs.push(recipient.username);
            continue;
          }
          if (lower === 'role') {
            builtArgs.push(recipient.role || 'user');
            continue;
          }
          if (templateName === 'sendYearInReviewEmail' && lower === 'year') {
            yirYearNum = new Date().getFullYear();
            builtArgs.push(yirYearNum);
            continue;
          }
          if (param.optional) {
            builtArgs.push(undefined);
            continue;
          }
          if (param.kind === 'object') {
            builtArgs.push({});
            continue;
          }
          if (param.kind === 'array') {
            builtArgs.push([]);
            continue;
          }
          builtArgs.push('');
          continue;
        }

        if (param.kind === 'number') {
          const num = Number(rawVal);
          builtArgs.push(Number.isFinite(num) ? num : rawVal);
          if (templateName === 'sendYearInReviewEmail' && lower === 'year') {
            yirYearNum = Number.isFinite(num) ? num : new Date().getFullYear();
          }
        } else if (param.kind === 'boolean') {
          builtArgs.push(Boolean(rawVal === true || rawVal === 'true'));
        } else if (param.kind === 'object' || param.kind === 'array') {
          builtArgs.push(personalizeDeep(rawVal, recipient));
        } else {
          builtArgs.push(personalize(String(rawVal), recipient));
        }
      }

      try {
        const sendResult = await fn(...builtArgs);
        const ok = Boolean(sendResult?.success);
        const skipped = Boolean(sendResult?.skipped);
        const status = ok ? (skipped ? 'skipped' : 'sent') : 'failed';

        if (status === 'sent') {
          sentCount++;
          if (templateName === 'sendYearInReviewEmail' && markYearInReviewSent && recipient.userId && yirYearNum) {
            await User.findByIdAndUpdate(recipient.userId, {
              $addToSet: { yearInReviewSent: yirYearNum },
            }).catch(() => {});
          }
          if (templateName === 'sendAnnualTermsUpdateEmail' && markPolicyTermsSent && recipient.userId) {
            const yr = parseInt(args.year || new Date().getFullYear(), 10);
            await User.findByIdAndUpdate(recipient.userId, {
              $addToSet: { annualTermsSent: yr },
            }).catch(() => {});
            const io = req.app.get('io');
            if (io) {
              const cycle = buildAnnualCycle(yr);
              io.to(recipient.userId.toString()).emit('policyUpdateRequired', {
                version: cycle?.version || `annual-${yr}`,
                type: 'annual',
              });
            }
          }
          if (templateName === 'sendQuarterlyTermsUpdateEmail' && markPolicyTermsSent && recipient.userId) {
            const yr = parseInt(args.year || new Date().getFullYear(), 10);
            const qLabel = String(args.quarter || getQuarterInfo().quarterLabel).toUpperCase();
            const qKey = `${yr}-${qLabel}`;
            const qNum = parseInt(qLabel.replace('Q', ''), 10);
            await User.findByIdAndUpdate(recipient.userId, {
              $addToSet: { quarterlyTermsSent: qKey },
            }).catch(() => {});
            const io = req.app.get('io');
            if (io) {
              const cycle = buildQuarterlyCycle(yr, qNum);
              io.to(recipient.userId.toString()).emit('policyUpdateRequired', {
                version: cycle?.version || `quarterly-${qKey}`,
                type: 'quarterly',
              });
            }
          }
        } else if (status === 'skipped') {
          skippedCount++;
        } else {
          failedCount++;
        }

        await AdminEmailLog.create({
          mode: 'template',
          templateName,
          templateCategory: meta.category,
          subject: meta.label,
          category: templateName === 'sendYearInReviewEmail' ? 'promotional' : 'essential',
          recipientEmail: recipient.email,
          recipientUserId: recipient.userId,
          recipientName: recipient.username,
          status,
          provider: sendResult?.provider || null,
          messageId: sendResult?.messageId || null,
          error: sendResult?.error || (skipped ? sendResult?.reason : null),
          metadata: usedReviewToken ? { year: yirYearNum, tokenGenerated: true } : null,
          sentBy: req.user._id,
          sentByEmail: req.user.email,
          sentByName: req.user.username,
        }).catch(() => {});

        results.push({
          email: recipient.email,
          username: recipient.username,
          status,
          messageId: sendResult?.messageId || null,
          error: sendResult?.error || (skipped ? sendResult?.reason : null),
        });
      } catch (err) {
        failedCount++;
        await AdminEmailLog.create({
          mode: 'template',
          templateName,
          templateCategory: meta.category,
          subject: meta.label,
          category: 'essential',
          recipientEmail: recipient.email,
          recipientUserId: recipient.userId,
          recipientName: recipient.username,
          status: 'failed',
          error: err.message,
          sentBy: req.user._id,
          sentByEmail: req.user.email,
          sentByName: req.user.username,
        }).catch(() => {});

        results.push({
          email: recipient.email,
          username: recipient.username,
          status: 'failed',
          error: err.message,
        });
      }

      if (i < recipients.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    res.json({
      success: true,
      summary: {
        total: recipients.length,
        sent: sentCount,
        skipped: skippedCount,
        failed: failedCount,
      },
      results,
    });
  } catch (err) {
    console.error('[AdminEmail] Template dispatch failed:', err);
    res.status(500).json({ success: false, message: 'Failed to dispatch template email', error: err.message });
  }
});

/**
 * POST /api/admin/emails/send-custom
 * Sends a random/custom email (branded template or raw HTML) to selected recipients
 */
router.post('/send-custom', async (req, res) => {
  try {
    const {
      recipients: rawRecipients = [],
      subject = '',
      heading = '',
      preheader = '',
      body = '',
      htmlMode = false,
      rawHtml = '',
      ctaText = '',
      ctaUrl = '',
      category = 'essential',
      replyTo = '',
    } = req.body || {};

    if (!subject.trim()) {
      return res.status(400).json({ success: false, message: 'Email subject is required.' });
    }
    if (htmlMode && !rawHtml.trim()) {
      return res.status(400).json({ success: false, message: 'HTML content is required in raw HTML mode.' });
    }
    if (!htmlMode && !body.trim()) {
      return res.status(400).json({ success: false, message: 'Email message body is required.' });
    }

    const recipients = await normalizeRecipients(rawRecipients);
    if (recipients.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one valid recipient email.',
      });
    }

    const safeCategory = category === 'promotional' ? 'promotional' : 'essential';
    const results = [];
    let sentCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < recipients.length; i++) {
      const recipient = recipients[i];
      const finalSubject = personalize(subject.trim(), recipient);
      const html = htmlMode
        ? personalize(rawHtml, recipient)
        : buildBrandedCustomHtml({ heading, preheader, body, ctaText, ctaUrl, recipient });

      const mailOptions = {
        from: `${process.env.EMAIL_FROM_NAME || 'UrbanSetu'} <${process.env.EMAIL_USER}>`,
        to: recipient.email,
        toName: recipient.username,
        subject: finalSubject,
        html,
        ...(replyTo && EMAIL_REGEX.test(replyTo.trim()) ? { replyTo: replyTo.trim() } : {}),
      };

      try {
        const sendResult = await sendEmailWithRetry(mailOptions, 3, 1000, safeCategory);
        const ok = Boolean(sendResult?.success);
        const skipped = Boolean(sendResult?.skipped);
        const status = ok ? (skipped ? 'skipped' : 'sent') : 'failed';

        if (status === 'sent') sentCount++;
        else if (status === 'skipped') skippedCount++;
        else failedCount++;

        await AdminEmailLog.create({
          mode: 'custom',
          templateName: null,
          templateCategory: 'Custom Email',
          subject: finalSubject,
          category: safeCategory,
          recipientEmail: recipient.email,
          recipientUserId: recipient.userId,
          recipientName: recipient.username,
          status,
          provider: sendResult?.provider || null,
          messageId: sendResult?.messageId || null,
          error: sendResult?.error || (skipped ? sendResult?.reason : null),
          metadata: { htmlMode: Boolean(htmlMode), hasCta: Boolean(ctaText && ctaUrl) },
          sentBy: req.user._id,
          sentByEmail: req.user.email,
          sentByName: req.user.username,
        }).catch(() => {});

        results.push({
          email: recipient.email,
          username: recipient.username,
          status,
          messageId: sendResult?.messageId || null,
          error: sendResult?.error || (skipped ? sendResult?.reason : null),
        });
      } catch (err) {
        failedCount++;
        await AdminEmailLog.create({
          mode: 'custom',
          templateName: null,
          templateCategory: 'Custom Email',
          subject: finalSubject,
          category: safeCategory,
          recipientEmail: recipient.email,
          recipientUserId: recipient.userId,
          recipientName: recipient.username,
          status: 'failed',
          error: err.message,
          sentBy: req.user._id,
          sentByEmail: req.user.email,
          sentByName: req.user.username,
        }).catch(() => {});

        results.push({
          email: recipient.email,
          username: recipient.username,
          status: 'failed',
          error: err.message,
        });
      }

      if (i < recipients.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    res.json({
      success: true,
      summary: {
        total: recipients.length,
        sent: sentCount,
        skipped: skippedCount,
        failed: failedCount,
      },
      results,
    });
  } catch (err) {
    console.error('[AdminEmail] Custom dispatch failed:', err);
    res.status(500).json({ success: false, message: 'Failed to send custom email', error: err.message });
  }
});

/**
 * GET /api/admin/emails/logs
 * Returns paginated audit history of admin-triggered email dispatches
 */
router.get('/logs', async (req, res) => {
  try {
    const {
      search = '',
      mode = 'all',
      status = 'all',
      page = '1',
      limit = '25',
    } = req.query;

    const query = {};
    if (mode === 'template' || mode === 'custom') query.mode = mode;
    if (status === 'sent' || status === 'skipped' || status === 'failed') query.status = status;
    if (search && search.trim()) {
      const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { recipientEmail: { $regex: safe, $options: 'i' } },
        { recipientName: { $regex: safe, $options: 'i' } },
        { templateName: { $regex: safe, $options: 'i' } },
        { subject: { $regex: safe, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(10, parseInt(limit, 10) || 25));
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [logs, total, sent24h, failed24h, totalTemplate, totalCustom] = await Promise.all([
      AdminEmailLog.find(query)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      AdminEmailLog.countDocuments(query),
      AdminEmailLog.countDocuments({ status: 'sent', createdAt: { $gte: since24h } }),
      AdminEmailLog.countDocuments({ status: 'failed', createdAt: { $gte: since24h } }),
      AdminEmailLog.countDocuments({ mode: 'template' }),
      AdminEmailLog.countDocuments({ mode: 'custom' }),
    ]);

    res.json({
      success: true,
      stats: { sent24h, failed24h, totalTemplate, totalCustom },
      logs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    console.error('[AdminEmail] Failed fetching logs:', err);
    res.status(500).json({ success: false, message: 'Failed to load email logs', error: err.message });
  }
});

export default router;
