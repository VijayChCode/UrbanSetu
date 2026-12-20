import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FaEnvelope, FaPaperPlane, FaSearch, FaSyncAlt, FaUsers, FaCode,
  FaHistory, FaCheckCircle, FaTimesCircle, FaExclamationTriangle,
  FaArrowLeft, FaPlus, FaTimes, FaEye, FaShieldAlt, FaFilter,
  FaMagic, FaChevronLeft, FaChevronRight, FaBookOpen, FaSun, FaMoon,
  FaCopy, FaCheck, FaInfoCircle, FaBold, FaItalic, FaUnderline,
  FaStrikethrough, FaListUl, FaListOl, FaQuoteRight, FaLink, FaImage,
  FaAlignCenter, FaMinus, FaHighlighter, FaPalette, FaUndo, FaFileContract
} from 'react-icons/fa';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import { authenticatedFetch } from '../utils/auth';
import { usePageTitle } from '../hooks/usePageTitle';
import { renderRichMarkdownToEmailHtml } from '../utils/richEmailRenderer';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const MAX_RECIPIENTS = 500;

const getCurrentQuarterInfo = () => {
  const now = new Date();
  const year = now.getFullYear();
  const qNum = Math.floor(now.getMonth() / 3) + 1;
  return { year, qLabel: `Q${qNum}`, qKey: `${year}-Q${qNum}` };
};

const formatTimeAgo = (iso) => {
  if (!iso) return '—';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return `${Math.max(0, diffSec)}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleString();
};

const getRandomBytes = (length) => {
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
};

const bytesToBase64Url = (bytes) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const bytesToHex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const generate6DigitOtp = () => {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
};

const generateCryptoToken = (format = 'base64url12') => {
  switch (format) {
    case 'hex16':
      return bytesToHex(getRandomBytes(8)); // 16 hex chars (matches sharedChat.controller.js)
    case 'code8': {
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const bytes = getRandomBytes(8);
      return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    }
    case 'ticket':
      return `TKT-${bytesToHex(getRandomBytes(4)).toUpperCase()}`;
    case 'base64url16':
      return bytesToBase64Url(getRandomBytes(12)); // 16 URL-safe chars
    case 'base64url12':
    default:
      return bytesToBase64Url(getRandomBytes(9)); // 12 URL-safe chars (matches yearInReviewToken.js)
  }
};

const getStarterJson = (param) => {
  const keys =
    (param.objectKeys && param.objectKeys.length > 0 && param.objectKeys) ||
    (param.destructuredKeys && param.destructuredKeys.length > 0 && param.destructuredKeys) ||
    [];

  if (keys.length > 0) {
    const sample = {};
    for (const key of keys) {
      const lower = key.toLowerCase();
      if (lower === 'username' || lower === 'name' || lower === 'recipientname') {
        sample[key] = '{{username}}';
      } else if (lower === 'email' || lower === 'useremail' || lower === 'to') {
        sample[key] = '{{email}}';
      } else if (lower === 'role') {
        sample[key] = '{{role}}';
      } else {
        sample[key] = '';
      }
    }
    return JSON.stringify(sample, null, 2);
  }
  if (param.kind === 'array') return '[]';
  return '{}';
};

const buildPreviewHtml = ({
  heading,
  preheader,
  body,
  ctaText,
  ctaUrl,
  htmlMode,
  rawHtml,
  sampleRecipient,
  previewBg = 'light',
  currentYear = new Date().getFullYear(),
}) => {
  const replaceTokens = (str = '') =>
    String(str)
      .replace(/\{\{\s*username\s*\}\}/gi, sampleRecipient?.username || 'Alex')
      .replace(/\{\{\s*email\s*\}\}/gi, sampleRecipient?.email || 'user@example.com')
      .replace(/\{\{\s*role\s*\}\}/gi, sampleRecipient?.role || 'user');

  const isDarkCanvas = previewBg === 'dark';
  const canvasBg = isDarkCanvas ? '#0f172a' : '#ffffff';
  const canvasText = isDarkCanvas ? '#e2e8f0' : '#111827';
  const mutedText = isDarkCanvas ? '#94a3b8' : '#64748b';

  if (htmlMode) {
    const content = replaceTokens(rawHtml || '').trim();
    const fallback = `<p style="font-family:'Segoe UI',sans-serif;padding:24px;color:${mutedText};margin:0;">Start typing HTML to preview it live…</p>`;
    const rendered = content || fallback;

    if (/<\s*html[\s>]/i.test(rendered) || /<\s*body[\s>]/i.test(rendered)) {
      const baseStyle = `<style>html,body{margin:0;padding:16px;background:${canvasBg};color:${canvasText};font-family:'Segoe UI',Tahoma,Arial,sans-serif;line-height:1.6;}a{color:${isDarkCanvas ? '#60a5fa' : '#2563eb'};}</style>`;
      if (/<\s*head[\s>]/i.test(rendered)) {
        return rendered.replace(/<\s*head([^>]*)>/i, `<head$1>${baseStyle}`);
      }
      return `${baseStyle}${rendered}`;
    }

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 20px;
      background-color: ${canvasBg};
      color: ${canvasText};
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      line-height: 1.6;
      word-wrap: break-word;
    }
    h1, h2, h3, h4, h5, h6 { margin-top: 0; line-height: 1.3; }
    a { color: ${isDarkCanvas ? '#60a5fa' : '#2563eb'}; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>${rendered}</body>
</html>`;
  }

  const escape = (s = '') =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const safeHeading = escape(replaceTokens(heading || 'Message from UrbanSetu'));
  const richBodyHtml = renderRichMarkdownToEmailHtml(
    replaceTokens(body || 'Use the formatting toolbar above to style headings, **bold**, _italic_, lists, callouts, colors, links & more.'),
    { dark: true }
  );
  const safeCtaText = escape(replaceTokens(ctaText || ''));
  const safeCtaUrl = /^https?:\/\//i.test((ctaUrl || '').trim()) ? escape(ctaUrl.trim()) : '';

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:${canvasBg};font-family:'Segoe UI',Tahoma,sans-serif;">
  ${preheader ? `<span style="display:none">${escape(replaceTokens(preheader))}</span>` : ''}
  <div style="max-width:560px;margin:0 auto;padding:20px 14px;">
    <div style="background:linear-gradient(135deg,#1e293b,#0f172a);border:1px solid rgba(255,255,255,0.12);border-radius:18px;padding:30px 24px;color:#e2e8f0;box-shadow:0 12px 24px -8px rgba(0,0,0,0.28);">
      <div style="text-align:center;margin-bottom:22px;">
        <h1 style="margin:0;font-size:24px;font-weight:800;color:#60a5fa;">UrbanSetu</h1>
        <div style="height:3px;width:32px;background:#3b82f6;margin:8px auto 0;border-radius:2px;"></div>
      </div>
      <h2 style="margin:0 0 14px;font-size:20px;font-weight:700;color:#fff;">${safeHeading}</h2>
      <div style="font-size:14px;line-height:1.7;color:#cbd5e1;margin-bottom:20px;">${richBodyHtml}</div>
      ${safeCtaText && safeCtaUrl ? `
        <div style="text-align:center;margin:22px 0;">
          <a href="${safeCtaUrl}" style="display:inline-block;background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff;text-decoration:none;padding:11px 28px;border-radius:999px;font-weight:700;font-size:14px;">${safeCtaText}</a>
        </div>
      ` : ''}
      <div style="margin-top:26px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;font-size:11px;color:#64748b;">
        © ${currentYear} UrbanSetu. All rights reserved.<br />Sent by the UrbanSetu Admin Team.
      </div>
    </div>
  </div>
</body>
</html>`;
};

function ConfirmDispatchModal({ modal, sending, onCancel, onConfirm }) {
  useEffect(() => {
    if (!modal) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !sending) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, sending, onCancel]);

  if (!modal) return null;

  const previewEmails = modal.recipients.slice(0, 5);
  const remaining = Math.max(0, modal.recipients.length - previewEmails.length);

  return (
    <div
      className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !sending && onCancel()}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-gray-100 dark:border-gray-700 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <FaPaperPlane className="text-sm" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Confirm Email Dispatch</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {modal.mode === 'template' ? 'Automated Template' : 'Custom / Random Email'}
              </p>
            </div>
          </div>
          {!sending && (
            <button
              type="button"
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1"
              aria-label="Close modal"
            >
              <FaTimes />
            </button>
          )}
        </div>

        <div className="p-5 space-y-3.5 text-xs">
          <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 space-y-1">
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400">
              {modal.mode === 'template' ? 'Template' : 'Subject'}
            </p>
            <p className="text-sm font-bold text-gray-900 dark:text-white break-words">{modal.title}</p>
            {modal.subtitle && (
              <p className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 break-all">{modal.subtitle}</p>
            )}
          </div>

          {modal.badges?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {modal.badges.map((badge) => (
                <span
                  key={badge}
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300"
                >
                  {badge}
                </span>
              ))}
            </div>
          )}

          <div>
            <p className="font-semibold text-gray-700 dark:text-gray-200 mb-1.5">
              Recipients ({modal.recipients.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {previewEmails.map((r) => (
                <span
                  key={r.email}
                  className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900/60 font-mono text-[11px] text-indigo-800 dark:text-indigo-200 truncate max-w-full"
                >
                  {r.email}
                </span>
              ))}
              {remaining > 0 && (
                <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-700 text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                  +{remaining} more
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-4 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-100 dark:border-gray-700 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={sending}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-semibold border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-md transition disabled:opacity-50"
          >
            {sending ? <UrbanSetuSpinner size="sm" isBright={true} /> : <FaPaperPlane />}
            {sending ? 'Sending…' : `Confirm & Send (${modal.recipients.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}

function RecipientPicker({
  selectedRecipients,
  setSelectedRecipients,
  manualEmailInput,
  setManualEmailInput,
  onAddManualEmails,
  currentYear,
  currentQuarterLabel,
  onMetaUpdate,
}) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [subscribed, setSubscribed] = useState('all');
  const [yirFilter, setYirFilter] = useState('all');
  const [termsFilter, setTermsFilter] = useState('all');
  const [policyStatus, setPolicyStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [selectingAll, setSelectingAll] = useState(false);

  const currentQuarterKey = `${currentYear}-${currentQuarterLabel}`;

  const hasActiveUserFilters =
    Boolean(search.trim()) ||
    role !== 'all' ||
    status !== 'all' ||
    subscribed !== 'all' ||
    yirFilter !== 'all' ||
    termsFilter !== 'all' ||
    policyStatus !== 'all';

  const resetUserFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setRole('all');
    setStatus('all');
    setSubscribed('all');
    setYirFilter('all');
    setTermsFilter('all');
    setPolicyStatus('all');
    setPage(1);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const buildQueryParams = useCallback((extra = {}) => {
    const params = new URLSearchParams({
      search: debouncedSearch,
      role,
      status,
      subscribed,
      termsFilter,
      policyStatus,
      ...extra,
    });
    if (yirFilter !== 'all') {
      params.set('yirYear', String(currentYear));
      params.set('yirStatus', yirFilter);
    }
    return params;
  }, [debouncedSearch, role, status, subscribed, yirFilter, termsFilter, policyStatus, currentYear]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = buildQueryParams({ page: String(page), limit: '12' });
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails/users?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setUsers(json.users || []);
        setPagination(json.pagination || { page: 1, total: 0, totalPages: 1 });
        if (onMetaUpdate && (json.currentYear || json.currentQuarterLabel)) {
          onMetaUpdate({
            year: json.currentYear || currentYear,
            qLabel: json.currentQuarterLabel || currentQuarterLabel,
          });
        }
      }
    } catch {
      toast.error('Failed to load user directory');
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams, page, onMetaUpdate, currentYear, currentQuarterLabel]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const selectedEmailSet = useMemo(
    () => new Set(selectedRecipients.map((r) => r.email.toLowerCase())),
    [selectedRecipients]
  );

  const toggleUser = (user) => {
    const emailKey = user.email.toLowerCase();
    if (selectedEmailSet.has(emailKey)) {
      setSelectedRecipients((prev) => prev.filter((r) => r.email.toLowerCase() !== emailKey));
    } else {
      if (selectedRecipients.length >= MAX_RECIPIENTS) {
        toast.warn(`Maximum ${MAX_RECIPIENTS} recipients per dispatch.`);
        return;
      }
      setSelectedRecipients((prev) => [
        ...prev,
        {
          userId: user._id,
          email: user.email,
          username: user.username,
          role: user.role,
          source: 'user',
        },
      ]);
    }
  };

  const allOnPageSelected =
    users.length > 0 && users.every((u) => selectedEmailSet.has(u.email.toLowerCase()));

  const toggleCurrentPage = () => {
    if (allOnPageSelected) {
      const pageEmails = new Set(users.map((u) => u.email.toLowerCase()));
      setSelectedRecipients((prev) => prev.filter((r) => !pageEmails.has(r.email.toLowerCase())));
      return;
    }
    selectCurrentPage();
  };

  const selectCurrentPage = () => {
    setSelectedRecipients((prev) => {
      const existing = new Set(prev.map((r) => r.email.toLowerCase()));
      const additions = [];
      for (const u of users) {
        if (!existing.has(u.email.toLowerCase()) && prev.length + additions.length < MAX_RECIPIENTS) {
          additions.push({
            userId: u._id,
            email: u.email,
            username: u.username,
            role: u.role,
            source: 'user',
          });
        }
      }
      return [...prev, ...additions];
    });
  };

  const selectAllMatching = async () => {
    if (pagination.total === 0) return;
    setSelectingAll(true);
    try {
      const params = buildQueryParams({ all: 'true' });
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails/users?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        const fetched = json.users || [];
        let addedCount = 0;
        setSelectedRecipients((prev) => {
          const existing = new Set(prev.map((r) => r.email.toLowerCase()));
          const additions = [];
          for (const u of fetched) {
            if (!existing.has(u.email.toLowerCase()) && prev.length + additions.length < MAX_RECIPIENTS) {
              additions.push({
                userId: u._id,
                email: u.email,
                username: u.username,
                role: u.role,
                source: 'user',
              });
            }
          }
          addedCount = additions.length;
          return [...prev, ...additions];
        });
        toast.success(
          addedCount > 0
            ? `Added ${addedCount} user(s) matching current filters`
            : 'All matching users are already selected'
        );
      } else {
        toast.error(json.message || 'Failed to select all users');
      }
    } catch {
      toast.error('Failed to fetch matching users');
    } finally {
      setSelectingAll(false);
    }
  };

  const removeRecipient = (email) => {
    setSelectedRecipients((prev) => prev.filter((r) => r.email.toLowerCase() !== email.toLowerCase()));
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <FaUsers className="text-sm" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              Select Recipients
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              {selectedRecipients.length} selected (max {MAX_RECIPIENTS} per send) • {pagination.total} matching users
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasActiveUserFilters && (
            <button
              type="button"
              onClick={resetUserFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
            >
              <FaUndo className="text-[10px]" /> Reset Filters
            </button>
          )}
          <button
            type="button"
            onClick={selectAllMatching}
            disabled={pagination.total === 0 || selectingAll}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition"
          >
            {selectingAll && <UrbanSetuSpinner size="sm" isBright={true} />}
            Select All ({Math.min(pagination.total, MAX_RECIPIENTS)})
          </button>
          <button
            type="button"
            onClick={selectCurrentPage}
            disabled={users.length === 0}
            className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 disabled:opacity-40 transition"
          >
            Select Page
          </button>
          {selectedRecipients.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedRecipients([])}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Selected chips */}
      {selectedRecipients.length > 0 && (
        <div className="mb-3 p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/60 max-h-24 overflow-y-auto flex flex-wrap gap-1.5">
          {selectedRecipients.map((r) => (
            <span
              key={r.email}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-gray-800 border border-indigo-200 dark:border-indigo-800 text-gray-800 dark:text-gray-100 shadow-xs"
            >
              <span className="truncate max-w-[180px]">{r.email}</span>
              <button
                type="button"
                onClick={() => removeRecipient(r.email)}
                className="text-gray-400 hover:text-red-500 transition"
                aria-label={`Remove ${r.email}`}
              >
                <FaTimes className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-2">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search email, name, phone, or ID…"
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={role}
          onChange={(e) => { setRole(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">All Roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
          <option value="rootadmin">Root Admin</option>
          <option value="agent">Agent</option>
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="pending">Pending</option>
        </select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-3">
        <select
          value={subscribed}
          onChange={(e) => { setSubscribed(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">Subscriptions: All</option>
          <option value="true">Subscribed Only</option>
          <option value="false">Unsubscribed Only</option>
        </select>
        <select
          value={yirFilter}
          onChange={(e) => { setYirFilter(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">YIR {currentYear}: All</option>
          <option value="sent">YIR {currentYear}: Sent</option>
          <option value="unsent">YIR {currentYear}: Pending</option>
        </select>
        <select
          value={termsFilter}
          onChange={(e) => { setTermsFilter(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">Terms Mail: All</option>
          <option value="annual_sent">Annual {currentYear}: Sent</option>
          <option value="annual_unsent">Annual {currentYear}: Not Sent</option>
          <option value="quarterly_sent">{currentQuarterLabel} {currentYear}: Sent</option>
          <option value="quarterly_unsent">{currentQuarterLabel} {currentYear}: Not Sent</option>
        </select>
        <select
          value={policyStatus}
          onChange={(e) => { setPolicyStatus(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">Policy Consent: All</option>
          <option value="accepted">Policy: Accepted Latest</option>
          <option value="pending">Policy: Pending Acceptance</option>
        </select>
      </div>

      {/* User List */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="max-h-64 overflow-y-auto overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-xs text-gray-500 dark:text-gray-400">
              <UrbanSetuSpinner size="sm" /> Loading users…
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-8 px-4 space-y-2.5">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                No users match the current filters.
              </p>
              {hasActiveUserFilters && (
                <button
                  type="button"
                  onClick={resetUserFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition"
                >
                  <FaUndo className="text-[10px]" /> Reset Filters
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gray-50 dark:bg-gray-700/90 text-gray-600 dark:text-gray-300 uppercase tracking-wider backdrop-blur-sm">
                <tr>
                  <th className="px-3 py-2 w-8">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleCurrentPage}
                      title="Toggle all users on this page"
                      aria-label="Toggle all users on this page"
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </th>
                  <th className="px-3 py-2 font-semibold">User</th>
                  <th className="px-3 py-2 font-semibold">Role</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold hidden md:table-cell">YIR {currentYear}</th>
                  <th className="px-3 py-2 font-semibold hidden sm:table-cell">Terms & Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {users.map((u) => {
                  const checked = selectedEmailSet.has(u.email.toLowerCase());
                  const yirSent = (u.yearInReviewSent || []).includes(currentYear);
                  const annualSent = (u.annualTermsSent || []).includes(currentYear);
                  const quarterlySent = (u.quarterlyTermsSent || []).includes(currentQuarterKey);
                  const acceptedTitle = u.policyLastAcceptedVersion
                    ? `Last accepted: ${u.policyLastAcceptedVersion}${u.policyLastAcceptedAt ? ` on ${new Date(u.policyLastAcceptedAt).toLocaleString()}` : ''}`
                    : 'No policy version accepted yet';

                  return (
                    <tr
                      key={u._id}
                      onClick={() => toggleUser(u)}
                      className={`cursor-pointer transition ${
                        checked
                          ? 'bg-indigo-50/80 dark:bg-indigo-900/25'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-700/40'
                      }`}
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {}}
                          className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-gray-900 dark:text-white truncate max-w-[170px]">
                          {u.username}
                        </div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate max-w-[210px]">
                          {u.email}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                          u.role === 'rootadmin'
                            ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300'
                            : u.role === 'admin'
                              ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                              : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                          u.status === 'active'
                            ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        }`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 hidden md:table-cell">
                        <span className={`text-[10px] font-semibold whitespace-nowrap ${
                          yirSent ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'
                        }`}>
                          {yirSent ? (u.hasCurrentYearToken ? 'Sent • Token' : 'Sent') : 'Pending'}
                        </span>
                      </td>
                      <td className="px-3 py-2 hidden sm:table-cell" title={acceptedTitle}>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            annualSent
                              ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                              : 'bg-gray-100 dark:bg-gray-700/70 text-gray-400'
                          }`}>
                            A:{annualSent ? '✓' : '—'}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            quarterlySent
                              ? 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300'
                              : 'bg-gray-100 dark:bg-gray-700/70 text-gray-400'
                          }`}>
                            {currentQuarterLabel}:{quarterlySent ? '✓' : '—'}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            u.policyAcceptedLatest
                              ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                          }`}>
                            {u.policyAcceptedLatest ? 'Accepted' : 'Pending'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-900/40 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300">
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-600 disabled:opacity-40 hover:bg-white dark:hover:bg-gray-700"
              >
                <FaChevronLeft className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-600 disabled:opacity-40 hover:bg-white dark:hover:bg-gray-700"
              >
                <FaChevronRight className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Manual Email */}
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={manualEmailInput}
          onChange={(e) => setManualEmailInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAddManualEmails();
            }
          }}
          placeholder="Add arbitrary email(s), comma-separated…"
          className="flex-1 px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={onAddManualEmails}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-gray-900 dark:bg-gray-700 text-white hover:bg-gray-800 dark:hover:bg-gray-600 transition shrink-0"
        >
          <FaPlus className="text-[10px]" /> Add Email
        </button>
      </div>
    </div>
  );
}

export default function AdminEmailCenter() {
  usePageTitle('Admin Email Center - UrbanSetu');
  const navigate = useNavigate();
  const { currentUser } = useSelector((state) => state.user);
  const isAuthorizedAdmin =
    currentUser?.role === 'admin' ||
    currentUser?.role === 'rootadmin' ||
    currentUser?.isDefaultAdmin;

  const initialQ = useMemo(() => getCurrentQuarterInfo(), []);
  const [periodMeta, setPeriodMeta] = useState({ year: initialQ.year, qLabel: initialQ.qLabel });
  const currentYear = periodMeta.year;
  const currentQuarterLabel = periodMeta.qLabel;

  const [activeTab, setActiveTab] = useState('template'); // template | custom | logs | manual

  // Templates state
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [templateTotal, setTemplateTotal] = useState(0);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategory, setTemplateCategory] = useState('all');
  const [selectedTemplateName, setSelectedTemplateName] = useState('');
  const [templateArgs, setTemplateArgs] = useState({});
  const [paramErrors, setParamErrors] = useState({});
  const [markYearInReviewSent, setMarkYearInReviewSent] = useState(false);
  const [markPolicyTermsSent, setMarkPolicyTermsSent] = useState(false);

  // Shared recipients
  const [selectedRecipients, setSelectedRecipients] = useState([]);
  const [manualEmailInput, setManualEmailInput] = useState('');

  // Custom email composer state
  const [customSubject, setCustomSubject] = useState('');
  const [customHeading, setCustomHeading] = useState('');
  const [customPreheader, setCustomPreheader] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [customHtmlMode, setCustomHtmlMode] = useState(false);
  const [customRawHtml, setCustomRawHtml] = useState('');
  const [customCtaText, setCustomCtaText] = useState('');
  const [customCtaUrl, setCustomCtaUrl] = useState('');
  const [customCategory, setCustomCategory] = useState('essential');
  const [customReplyTo, setCustomReplyTo] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [previewBg, setPreviewBg] = useState('light');
  const bodyTextareaRef = useRef(null);

  // Confirm modal & dispatch state
  const [confirmModal, setConfirmModal] = useState(null);
  const [sending, setSending] = useState(false);
  const [dispatchResult, setDispatchResult] = useState(null);

  // Inline Copy confirmation (no toast!)
  const [copiedKey, setCopiedKey] = useState(null);

  // Logs state
  const [logs, setLogs] = useState([]);
  const [logStats, setLogStats] = useState({ sent24h: 0, failed24h: 0, totalTemplate: 0, totalCustom: 0 });
  const [logsLoading, setLogsLoading] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [logModeFilter, setLogModeFilter] = useState('all');
  const [logStatusFilter, setLogStatusFilter] = useState('all');
  const [logPage, setLogPage] = useState(1);
  const [logPagination, setLogPagination] = useState({ page: 1, total: 0, totalPages: 1 });

  const handleMetaUpdate = useCallback((meta) => {
    setPeriodMeta((prev) =>
      prev.year === meta.year && prev.qLabel === meta.qLabel ? prev : meta
    );
  }, []);

  const handleInlineCopy = useCallback((key, text) => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    }).catch(() => {});
  }, []);

  const insertFormattedText = useCallback((before, after = '', placeholder = '') => {
    const el = bodyTextareaRef.current;
    const isHtml = customHtmlMode;
    const current = isHtml ? customRawHtml : customBody;
    const setter = isHtml ? setCustomRawHtml : setCustomBody;

    if (!el) {
      setter(`${current}${before}${placeholder}${after}`);
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholder;
    const next = current.slice(0, start) + before + selected + after + current.slice(end);
    setter(next);

    setTimeout(() => {
      el.focus();
      const cursorStart = start + before.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    }, 0);
  }, [customHtmlMode, customRawHtml, customBody]);

  const fetchTemplates = useCallback(async (forceRefresh = false) => {
    setTemplatesLoading(true);
    try {
      const qs = forceRefresh ? '?refresh=1' : '';
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails/templates${qs}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setTemplates(json.templates || []);
        setCategories(json.categories || []);
        setTemplateTotal(json.total || 0);
        if (forceRefresh) {
          toast.success(`Rescanned emailService.js (${json.total} templates found)`);
        }
      } else {
        toast.error(json.message || 'Failed to load email templates');
      }
    } catch {
      toast.error('Failed to connect to email templates API');
    } finally {
      setTemplatesLoading(false);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const params = new URLSearchParams({
        search: logSearch,
        mode: logModeFilter,
        status: logStatusFilter,
        page: String(logPage),
        limit: '25',
      });
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails/logs?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setLogs(json.logs || []);
        setLogStats(json.stats || { sent24h: 0, failed24h: 0, totalTemplate: 0, totalCustom: 0 });
        setLogPagination(json.pagination || { page: 1, total: 0, totalPages: 1 });
      }
    } catch {
      toast.error('Failed to fetch email dispatch logs');
    } finally {
      setLogsLoading(false);
    }
  }, [logSearch, logModeFilter, logStatusFilter, logPage]);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    fetchTemplates(false);
    fetchLogs();
  }, [isAuthorizedAdmin, fetchTemplates, fetchLogs]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      if (templateCategory !== 'all' && tpl.category !== templateCategory) return false;
      if (templateSearch.trim()) {
        const q = templateSearch.trim().toLowerCase();
        return (
          tpl.name.toLowerCase().includes(q) ||
          tpl.label.toLowerCase().includes(q) ||
          tpl.category.toLowerCase().includes(q) ||
          tpl.signature.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [templates, templateCategory, templateSearch]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.name === selectedTemplateName) || null,
    [templates, selectedTemplateName]
  );

  // Initialize parameter defaults whenever selectedTemplate changes
  useEffect(() => {
    if (!selectedTemplate) {
      setTemplateArgs({});
      setParamErrors({});
      return;
    }
    const defaults = {};
    for (const p of selectedTemplate.params) {
      if (p.isPrimaryEmail) continue;
      if (p.kind === 'object' || p.kind === 'array' || p.isDestructuredObject) {
        defaults[p.name] = getStarterJson(p);
      } else if (p.kind === 'boolean') {
        defaults[p.name] = Boolean(p.defaultValue);
      } else if (p.kind === 'quarter') {
        defaults[p.name] = currentQuarterLabel;
      } else if (p.kind === 'role') {
        defaults[p.name] = '';
      } else if (p.name.toLowerCase() === 'year') {
        defaults[p.name] = String(p.defaultValue ?? currentYear);
      } else if (p.defaultValue !== null && p.defaultValue !== undefined) {
        defaults[p.name] = String(p.defaultValue);
      } else {
        defaults[p.name] = '';
      }
    }
    setTemplateArgs(defaults);
    setParamErrors({});
    setMarkYearInReviewSent(false);
    setMarkPolicyTermsSent(false);
  }, [selectedTemplate, currentYear, currentQuarterLabel]);

  const handleAddManualEmails = () => {
    const raw = manualEmailInput
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const valid = raw.filter((e) => emailRegex.test(e));
    if (valid.length === 0) {
      toast.error('Enter at least one valid email address.');
      return;
    }
    setSelectedRecipients((prev) => {
      const existing = new Set(prev.map((r) => r.email.toLowerCase()));
      const additions = [];
      for (const email of valid) {
        if (!existing.has(email) && prev.length + additions.length < MAX_RECIPIENTS) {
          additions.push({
            userId: null,
            email,
            username: email.split('@')[0],
            role: 'user',
            source: 'manual',
          });
        }
      }
      return [...prev, ...additions];
    });
    setManualEmailInput('');
  };

  const requestSendTemplate = () => {
    if (!selectedTemplate) {
      toast.error('Please select an email template first.');
      return;
    }
    if (selectedRecipients.length === 0) {
      toast.error('Please select at least one recipient.');
      return;
    }

    const parsedArgs = {};
    const newErrors = {};
    for (const p of selectedTemplate.params) {
      if (p.isPrimaryEmail) continue;
      const val = templateArgs[p.name];

      if (p.kind === 'otp') {
        const cleaned = String(val ?? '').trim();
        if (!/^\d{6}$/.test(cleaned)) {
          newErrors[p.name] = 'OTP must be exactly 6 numeric digits (0–9).';
        } else {
          parsedArgs[p.name] = cleaned;
        }
      } else if (p.name.toLowerCase() === 'year' && val !== '' && val !== undefined) {
        const yr = Number(val);
        if (!Number.isInteger(yr) || yr < 2000 || yr > 2100) {
          newErrors[p.name] = 'Enter a valid 4-digit year (2000–2100).';
        } else {
          parsedArgs[p.name] = yr;
        }
      } else if (p.kind === 'object' || p.kind === 'array' || p.isDestructuredObject) {
        try {
          parsedArgs[p.name] = val && String(val).trim() ? JSON.parse(val) : (p.kind === 'array' ? [] : {});
        } catch (err) {
          newErrors[p.name] = `Invalid JSON: ${err.message}`;
        }
      } else if (p.kind === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim())) {
        newErrors[p.name] = 'Enter a valid email address.';
      } else {
        parsedArgs[p.name] = val;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setParamErrors(newErrors);
      toast.error('Please fix the highlighted validation errors before sending.');
      return;
    }
    setParamErrors({});

    const badges = [selectedTemplate.category];
    if (selectedTemplate.supportsSmartToken) badges.push('Auto Personal YIR Token');
    if (selectedTemplate.supportsSmartToken && markYearInReviewSent) badges.push('Marks yearInReviewSent');
    if (selectedTemplate.supportsPolicyTracking && markPolicyTermsSent) {
      badges.push(`Marks ${selectedTemplate.supportsPolicyTracking}TermsSent & notifies client`);
    }

    setConfirmModal({
      mode: 'template',
      title: selectedTemplate.label,
      subtitle: selectedTemplate.name,
      recipients: selectedRecipients,
      badges,
      payload: {
        templateName: selectedTemplate.name,
        recipients: selectedRecipients.map((r) => ({
          userId: r.userId,
          email: r.email,
          username: r.username,
          role: r.role,
        })),
        args: parsedArgs,
        markYearInReviewSent,
        markPolicyTermsSent,
      },
    });
  };

  const requestSendCustom = () => {
    if (selectedRecipients.length === 0) {
      toast.error('Please select at least one recipient.');
      return;
    }
    if (!customSubject.trim()) {
      toast.error('Email subject is required.');
      return;
    }
    if (customHtmlMode && !customRawHtml.trim()) {
      toast.error('Raw HTML body is required.');
      return;
    }
    if (!customHtmlMode && !customBody.trim()) {
      toast.error('Email message body is required.');
      return;
    }
    if (customReplyTo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customReplyTo.trim())) {
      toast.error('Reply-To email address is invalid.');
      return;
    }

    setConfirmModal({
      mode: 'custom',
      title: customSubject.trim(),
      subtitle: customHtmlMode ? 'Raw HTML Mode' : 'Branded Rich-Text Mode',
      recipients: selectedRecipients,
      badges: [
        customCategory === 'promotional' ? 'Promotional (respects opt-out)' : 'Essential',
        ...(customReplyTo.trim() ? [`Reply-To: ${customReplyTo.trim()}`] : []),
      ],
      payload: {
        recipients: selectedRecipients.map((r) => ({
          userId: r.userId,
          email: r.email,
          username: r.username,
          role: r.role,
        })),
        subject: customSubject.trim(),
        heading: customHeading.trim(),
        preheader: customPreheader.trim(),
        body: customBody,
        htmlMode: customHtmlMode,
        rawHtml: customRawHtml,
        ctaText: customCtaText.trim(),
        ctaUrl: customCtaUrl.trim(),
        category: customCategory,
        replyTo: customReplyTo.trim(),
      },
    });
  };

  const executeConfirmedDispatch = async () => {
    if (!confirmModal) return;
    setSending(true);
    setDispatchResult(null);
    try {
      const endpoint = confirmModal.mode === 'template' ? '/send-template' : '/send-custom';
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(confirmModal.payload),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setDispatchResult({ mode: confirmModal.mode, label: confirmModal.title, ...json });
        toast.success(`Dispatched: ${json.summary.sent} sent, ${json.summary.skipped} skipped, ${json.summary.failed} failed`);
        setConfirmModal(null);
        fetchLogs();
      } else {
        toast.error(json.message || 'Failed to dispatch email');
      }
    } catch {
      toast.error('Network error while sending email');
    } finally {
      setSending(false);
    }
  };

  const toolbarButtons = useMemo(() => {
    if (customHtmlMode) {
      return [
        { label: 'H1', text: 'H1', action: () => insertFormattedText('<h1>', '</h1>', 'Heading') },
        { label: 'H2', text: 'H2', action: () => insertFormattedText('<h2>', '</h2>', 'Subheading') },
        { label: 'Bold', icon: FaBold, action: () => insertFormattedText('<strong>', '</strong>', 'bold') },
        { label: 'Italic', icon: FaItalic, action: () => insertFormattedText('<em>', '</em>', 'italic') },
        { label: 'Underline', icon: FaUnderline, action: () => insertFormattedText('<u>', '</u>', 'underline') },
        { label: 'Strike', icon: FaStrikethrough, action: () => insertFormattedText('<s>', '</s>', 'text') },
        { label: 'Highlight', icon: FaHighlighter, action: () => insertFormattedText('<mark style="background:#fef08a;color:#713f12;padding:1px 4px;border-radius:4px;">', '</mark>', 'highlight') },
        { label: 'Bullet List', icon: FaListUl, action: () => insertFormattedText('<ul>\n  <li>', '</li>\n</ul>', 'List item') },
        { label: 'Numbered List', icon: FaListOl, action: () => insertFormattedText('<ol>\n  <li>', '</li>\n</ol>', 'Step 1') },
        { label: 'Quote', icon: FaQuoteRight, action: () => insertFormattedText('<blockquote style="border-left:4px solid #3b82f6;padding:8px 14px;margin:12px 0;">', '</blockquote>', 'Quote') },
        { label: 'Code', icon: FaCode, action: () => insertFormattedText('<code>', '</code>', 'code') },
        { label: 'Link', icon: FaLink, action: () => insertFormattedText('<a href="https://urbansetu.vercel.app" style="color:#2563eb;">', '</a>', 'Link text') },
        { label: 'Image', icon: FaImage, action: () => insertFormattedText('<img src="https://" alt="Image" style="max-width:100%;border-radius:8px;" />', '') },
        { label: 'Center', icon: FaAlignCenter, action: () => insertFormattedText('<div style="text-align:center;">', '</div>', 'Centered text') },
        { label: 'Divider', icon: FaMinus, action: () => insertFormattedText('\n<hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0;" />\n', '') },
      ];
    }

    return [
      { label: 'Heading 1', text: 'H1', action: () => insertFormattedText('# ', '', 'Heading') },
      { label: 'Heading 2', text: 'H2', action: () => insertFormattedText('## ', '', 'Subheading') },
      { label: 'Heading 3', text: 'H3', action: () => insertFormattedText('### ', '', 'Section Title') },
      { label: 'Bold', icon: FaBold, action: () => insertFormattedText('**', '**', 'bold text') },
      { label: 'Italic', icon: FaItalic, action: () => insertFormattedText('_', '_', 'italic text') },
      { label: 'Underline', icon: FaUnderline, action: () => insertFormattedText('__', '__', 'underlined') },
      { label: 'Strikethrough', icon: FaStrikethrough, action: () => insertFormattedText('~~', '~~', 'struck text') },
      { label: 'Highlight', icon: FaHighlighter, action: () => insertFormattedText('==', '==', 'important') },
      { label: 'Bullet List', icon: FaListUl, action: () => insertFormattedText('\n- ', '', 'List item') },
      { label: 'Numbered List', icon: FaListOl, action: () => insertFormattedText('\n1. ', '', 'First item') },
      { label: 'Blockquote', icon: FaQuoteRight, action: () => insertFormattedText('\n> ', '', 'Quoted text') },
      { label: 'Inline Code', icon: FaCode, action: () => insertFormattedText('`', '`', 'code') },
      { label: 'Code Block', text: '{ }', action: () => insertFormattedText('\n```\n', '\n```\n', 'code here') },
      { label: 'Link', icon: FaLink, action: () => insertFormattedText('[', '](https://urbansetu.vercel.app)', 'Link text') },
      { label: 'Image', icon: FaImage, action: () => insertFormattedText('![alt text](', ')', 'https://') },
      { label: 'Center Block', icon: FaAlignCenter, action: () => insertFormattedText('\n:::center\n', '\n:::\n', 'Centered text') },
      { label: 'Divider', icon: FaMinus, action: () => insertFormattedText('\n---\n', '') },
      { label: 'Info Callout', text: 'Info', action: () => insertFormattedText('\n:::info\n', '\n:::\n', 'Helpful note here') },
      { label: 'Success Callout', text: 'OK', action: () => insertFormattedText('\n:::success\n', '\n:::\n', 'Success update here') },
      { label: 'Warning Callout', text: 'Warn', action: () => insertFormattedText('\n:::warning\n', '\n:::\n', 'Important notice here') },
    ];
  }, [customHtmlMode, insertFormattedText]);

  const colorSwatches = [
    { label: 'Blue', hex: '#60a5fa', cls: 'bg-blue-400' },
    { label: 'Green', hex: '#34d399', cls: 'bg-emerald-400' },
    { label: 'Amber', hex: '#fbbf24', cls: 'bg-amber-400' },
    { label: 'Red', hex: '#f87171', cls: 'bg-red-400' },
  ];

  const manualExamples = [
    {
      key: 'activation',
      title: 'Example A: Account Activation',
      fn: 'sendAccountActivationEmail(email, userDetails)',
      note: 'Email auto-fills per recipient. Paste into userDetails JSON box:',
      code: `{\n  "username": "{{username}}",\n  "role": "{{role}}"\n}`,
    },
    {
      key: 'coins',
      title: 'Example B: SetuCoin Adjustment',
      fn: 'sendCoinAdjustmentEmail(email, details)',
      note: 'Use type "credit" (add coins) or "debit" (revoke coins):',
      code: `{\n  "type": "credit",\n  "amount": 100,\n  "reason": "Referral bonus adjustment",\n  "newBalance": 650\n}`,
    },
    {
      key: 'yir',
      title: `Example C: Year in Review (${currentYear})`,
      fn: 'sendYearInReviewEmail(email, username, year, role, reviewToken)',
      note: 'Leave reviewToken blank — backend auto-generates each user’s unique token & includes both links:',
      code: `year: ${currentYear}\nreviewToken: (leave blank for auto)\n[x] Also mark year in yearInReviewSent`,
    },
    {
      key: 'terms',
      title: `Example D: Annual / Quarterly Terms (${currentQuarterLabel} ${currentYear})`,
      fn: 'sendAnnualTermsUpdateEmail / sendQuarterlyTermsUpdateEmail',
      note: 'Filter users by Terms Mail or Policy Consent status. Check the tracking box to update annualTermsSent / quarterlyTermsSent & notify online users:',
      code: `year: ${currentYear}\nquarter: ${currentQuarterLabel}\n[x] Record sent status & prompt policy acceptance`,
    },
    {
      key: 'branded_style',
      title: 'Example E: Branded Rich-Text Styling',
      fn: 'Custom / Random Email → Branded Mode',
      note: 'Use the toolbar or type Markdown directly — preview and sent email match identically:',
      code: `## Welcome back, {{username}}!\nWe rolled out **new features** with ==instant preview== and _clean styling_.\n\n:::info\nYour account email is {{email}}.\n:::\n\n- Check your dashboard\n- Review ${currentQuarterLabel} ${currentYear} updates\n\n[Open UrbanSetu](https://urbansetu.vercel.app)`,
    },
    {
      key: 'raw_html',
      title: 'Example F: Raw HTML Custom Email (with CSS)',
      fn: 'Custom / Random Email → Raw HTML Mode',
      note: 'Test with both Light and Dark preview canvas toggles:',
      code: `<div style="padding:20px;border-radius:12px;border:1px solid #e2e8f0;background:#f8fafc;color:#0f172a;">\n  <h2 style="color:#2563eb;margin-top:0;">Hi {{username}}!</h2>\n  <p>Your account ({{email}}) has an important update.</p>\n  <a href="https://urbansetu.vercel.app" style="display:inline-block;padding:10px 20px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;">Open UrbanSetu</a>\n</div>`,
    },
  ];

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6">
        <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl border border-red-200 dark:border-red-900/50 p-8 text-center shadow-lg">
          <FaShieldAlt className="text-4xl text-red-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Admin Access Required</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
            The Email Center is restricted to administrators and root administrators.
          </p>
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-900 py-6 px-3 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <button
          onClick={() => navigate('/admin/settings')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 mb-4 transition"
        >
          <FaArrowLeft className="text-xs" /> Back to Settings
        </button>

        {/* Header */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 shadow-sm mb-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
                <FaEnvelope className="text-xl" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
                  Admin Email Center
                </h1>
                <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Dynamically synced with <code className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-[11px] font-mono">api/utils/emailService.js</code> • Active cycle: <strong>{currentQuarterLabel} {currentYear}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('manual')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 text-xs sm:text-sm font-semibold transition"
              >
                <FaBookOpen /> How to Use
              </button>
              <button
                type="button"
                onClick={() => fetchTemplates(true)}
                disabled={templatesLoading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition disabled:opacity-50"
              >
                <FaSyncAlt className={templatesLoading ? 'animate-spin' : ''} />
                Rescan Templates
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
            <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Live Templates</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums mt-0.5">{templateTotal}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Sent (24h)</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums mt-0.5">{logStats.sent24h}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">Failed (24h)</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums mt-0.5">{logStats.failed24h}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400">Total Logged</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums mt-0.5">
                {(logStats.totalTemplate || 0) + (logStats.totalCustom || 0)}
              </p>
            </div>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-5">
          {[
            { id: 'template', label: `Automated Templates (${templateTotal})`, icon: FaMagic },
            { id: 'custom', label: 'Custom / Random Email', icon: FaCode },
            { id: 'logs', label: 'Dispatch Logs', icon: FaHistory },
            { id: 'manual', label: 'Admin Manual', icon: FaBookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
              >
                <Icon className="text-xs" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Dispatch Result Banner */}
        {dispatchResult && (
          <div className="mb-5 bg-white dark:bg-gray-800 rounded-2xl border border-indigo-200 dark:border-indigo-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <FaCheckCircle className="text-emerald-500" />
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  Dispatch Complete — {dispatchResult.label}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="text-emerald-600 dark:text-emerald-400">{dispatchResult.summary.sent} sent</span>
                <span className="text-amber-600 dark:text-amber-400">{dispatchResult.summary.skipped} skipped</span>
                <span className="text-red-600 dark:text-red-400">{dispatchResult.summary.failed} failed</span>
                <button
                  type="button"
                  onClick={() => setDispatchResult(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <FaTimes />
                </button>
              </div>
            </div>
            <div className="max-h-36 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700 text-xs">
              {(dispatchResult.results || []).map((item, idx) => (
                <div key={`${item.email}-${idx}`} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-gray-800 dark:text-gray-200 truncate">{item.email}</span>
                  <span className={`font-semibold capitalize ${
                    item.status === 'sent'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : item.status === 'skipped'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}>
                    {item.status}{item.error ? ` — ${item.error}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── TAB 1: AUTOMATED TEMPLATES ────────────────────────── */}
        {activeTab === 'template' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-3 gap-2">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <FaFilter className="text-indigo-500 text-xs" /> Email Templates
                </h2>
                <div className="flex items-center gap-2">
                  {(Boolean(templateSearch.trim()) || templateCategory !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setTemplateSearch('');
                        setTemplateCategory('all');
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
                    >
                      <FaUndo className="text-[9px]" /> Reset
                    </button>
                  )}
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    {filteredTemplates.length} / {templateTotal}
                  </span>
                </div>
              </div>

              <div className="relative mb-2.5">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                <input
                  type="text"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder="Search template name or param…"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <select
                value={templateCategory}
                onChange={(e) => setTemplateCategory(e.target.value)}
                className="w-full mb-3 px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
              >
                <option value="all">All Categories ({templateTotal})</option>
                {categories.map((cat) => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name} ({cat.count})
                  </option>
                ))}
              </select>

              <div className="flex-1 max-h-[540px] overflow-y-auto space-y-1.5 pr-1">
                {templatesLoading ? (
                  <div className="flex items-center justify-center py-12 gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <UrbanSetuSpinner size="sm" /> Scanning emailService.js…
                  </div>
                ) : filteredTemplates.length === 0 ? (
                  <p className="text-center text-xs text-gray-500 dark:text-gray-400 py-10">
                    No matching templates found.
                  </p>
                ) : (
                  filteredTemplates.map((tpl) => {
                    const isSelected = tpl.name === selectedTemplateName;
                    return (
                      <button
                        key={tpl.name}
                        type="button"
                        onClick={() => setSelectedTemplateName(tpl.name)}
                        className={`w-full text-left p-3 rounded-xl border transition ${
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-400 dark:border-indigo-500 shadow-sm'
                            : 'bg-gray-50/60 dark:bg-gray-900/30 border-gray-100 dark:border-gray-700/70 hover:border-indigo-200 dark:hover:border-indigo-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-gray-900 dark:text-white leading-snug">
                            {tpl.label}
                          </span>
                          <span className="text-[10px] font-mono text-gray-400 shrink-0">
                            L{tpl.lineNumber}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 truncate mt-0.5">
                          {tpl.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300">
                            {tpl.category}
                          </span>
                          <span className="text-[10px] text-gray-400">
                            {tpl.params.length} param{tpl.params.length === 1 ? '' : 's'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-7 xl:col-span-8 space-y-5">
              <RecipientPicker
                selectedRecipients={selectedRecipients}
                setSelectedRecipients={setSelectedRecipients}
                manualEmailInput={manualEmailInput}
                setManualEmailInput={setManualEmailInput}
                onAddManualEmails={handleAddManualEmails}
                currentYear={currentYear}
                currentQuarterLabel={currentQuarterLabel}
                onMetaUpdate={handleMetaUpdate}
              />

              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 shadow-sm">
                {!selectedTemplate ? (
                  <div className="text-center py-12">
                    <FaMagic className="text-3xl text-indigo-300 dark:text-indigo-700 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                      Choose a template from the left list
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Required parameters and smart defaults will appear automatically.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 mb-4 border-b border-gray-100 dark:border-gray-700">
                      <div>
                        <h3 className="text-base font-bold text-gray-900 dark:text-white">
                          {selectedTemplate.label}
                        </h3>
                        <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400 mt-0.5 break-all">
                          {selectedTemplate.signature}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                        {selectedTemplate.category}
                      </span>
                    </div>

                    {selectedTemplate.supportsSmartToken && (
                      <div className="mb-4 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 space-y-2">
                        <p className="font-semibold">Smart Year in Review Token Enabled</p>
                        <p className="text-[11px] opacity-90">
                          Leave <code className="font-mono">reviewToken</code> blank to auto-generate/reuse each user’s unique DB token (best for bulk sends), or click the magic wand to generate a fresh 12-char crypto token (persisted for single-user sends).
                        </p>
                        <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                          <input
                            type="checkbox"
                            checked={markYearInReviewSent}
                            onChange={(e) => setMarkYearInReviewSent(e.target.checked)}
                            className="rounded border-blue-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="font-medium">Also mark this year in user’s <code>yearInReviewSent</code> list</span>
                        </label>
                      </div>
                    )}

                    {selectedTemplate.supportsPolicyTracking && (
                      <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 space-y-2">
                        <p className="font-semibold flex items-center gap-1.5">
                          <FaFileContract /> Policy Consent Tracking ({selectedTemplate.supportsPolicyTracking === 'annual' ? 'Annual' : 'Quarterly'})
                        </p>
                        <p className="text-[11px] opacity-90">
                          Use the <strong>Terms Mail</strong> and <strong>Policy Consent</strong> filters above to pinpoint who has already received or accepted the latest Terms & Privacy update.
                        </p>
                        <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                          <input
                            type="checkbox"
                            checked={markPolicyTermsSent}
                            onChange={(e) => setMarkPolicyTermsSent(e.target.checked)}
                            className="rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="font-medium">
                            Record in <code>{selectedTemplate.supportsPolicyTracking === 'annual' ? 'annualTermsSent' : 'quarterlyTermsSent'}</code> & emit live policy prompt
                          </span>
                        </label>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {selectedTemplate.params.map((p) => {
                        if (p.isPrimaryEmail) {
                          return (
                            <div key={p.name} className="sm:col-span-2 p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                              <FaCheckCircle className="shrink-0" />
                              <span>
                                <strong>{p.displayName}</strong> is auto-filled from each selected recipient ({selectedRecipients.length} selected).
                              </span>
                            </div>
                          );
                        }

                        const isWide = p.kind === 'object' || p.kind === 'array' || p.isDestructuredObject;
                        const autoHint =
                          ['username', 'name', 'recipientname', 'role'].includes(p.name.toLowerCase())
                            ? ' (auto-fills from user if blank)'
                            : '';
                        const errorMsg = paramErrors[p.name];

                        return (
                          <div key={p.name} className={isWide ? 'sm:col-span-2' : ''}>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">
                              {p.displayName}
                              <span className="ml-1.5 text-[10px] font-normal text-gray-400">
                                {p.kind === 'otp'
                                  ? '6-digit numeric OTP'
                                  : p.kind === 'token'
                                    ? `crypto token${p.tokenFormat ? ` (${p.tokenFormat})` : ''}`
                                    : p.kind}
                                {p.optional ? ' • optional' : ''}{autoHint}
                              </span>
                            </label>

                            {p.kind === 'otp' ? (
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={6}
                                  value={templateArgs[p.name] ?? ''}
                                  onChange={(e) => {
                                    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                                    setTemplateArgs((prev) => ({ ...prev, [p.name]: digitsOnly }));
                                    if (digitsOnly.length === 6) {
                                      setParamErrors((prev) => {
                                        const next = { ...prev };
                                        delete next[p.name];
                                        return next;
                                      });
                                    }
                                  }}
                                  placeholder="6 digits (e.g. 482910)"
                                  className={`flex-1 px-3 py-2 text-sm font-mono tracking-widest rounded-lg border bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:outline-none ${
                                    errorMsg
                                      ? 'border-red-400 focus:ring-red-400'
                                      : 'border-gray-200 dark:border-gray-600 focus:ring-indigo-500'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTemplateArgs((prev) => ({ ...prev, [p.name]: generate6DigitOtp() }));
                                    setParamErrors((prev) => {
                                      const next = { ...prev };
                                      delete next[p.name];
                                      return next;
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 shrink-0"
                                  title="Generate random 6-digit crypto OTP"
                                >
                                  <FaMagic /> Generate
                                </button>
                              </div>
                            ) : p.kind === 'token' ? (
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={templateArgs[p.name] ?? ''}
                                  onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                  placeholder={
                                    p.name.toLowerCase() === 'reviewtoken'
                                      ? 'Blank = auto DB token, or generate →'
                                      : `Enter or generate ${p.name}`
                                  }
                                  className={`flex-1 px-3 py-2 text-xs font-mono rounded-lg border bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:outline-none ${
                                    errorMsg
                                      ? 'border-red-400 focus:ring-red-400'
                                      : 'border-gray-200 dark:border-gray-600 focus:ring-indigo-500'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const generated = generateCryptoToken(p.tokenFormat || 'base64url12');
                                    setTemplateArgs((prev) => ({ ...prev, [p.name]: generated }));
                                    setParamErrors((prev) => {
                                      const next = { ...prev };
                                      delete next[p.name];
                                      return next;
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 shrink-0"
                                  title={`Generate crypto ${p.name}`}
                                >
                                  <FaMagic /> Generate
                                </button>
                              </div>
                            ) : p.kind === 'quarter' ? (
                              <select
                                value={templateArgs[p.name] || currentQuarterLabel}
                                onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                              >
                                <option value="Q1">Q1 (Jan – Mar)</option>
                                <option value="Q2">Q2 (Apr – Jun)</option>
                                <option value="Q3">Q3 (Jul – Sep)</option>
                                <option value="Q4">Q4 (Oct – Dec)</option>
                              </select>
                            ) : p.kind === 'role' ? (
                              <select
                                value={templateArgs[p.name] ?? ''}
                                onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                              >
                                <option value="">Auto (from recipient’s role)</option>
                                <option value="user">user</option>
                                <option value="agent">agent</option>
                                <option value="admin">admin</option>
                                <option value="rootadmin">rootadmin</option>
                              </select>
                            ) : p.kind === 'boolean' ? (
                              <label className="inline-flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer py-1.5">
                                <input
                                  type="checkbox"
                                  checked={Boolean(templateArgs[p.name])}
                                  onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.checked }))}
                                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                Enabled
                              </label>
                            ) : isWide ? (
                              <>
                                <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
                                  <FaInfoCircle className="text-indigo-500 mt-0.5 shrink-0" />
                                  <span>
                                    This JSON box is <strong>not</strong> the recipient email — it holds extra data fields read by <code className="font-mono">{selectedTemplate.name}</code>.
                                    {(p.objectKeys?.length > 0 || p.destructuredKeys?.length > 0)
                                      ? ` Expected keys are pre-filled below. You can use {{username}}, {{email}}, and {{role}} inside values.`
                                      : ` Leave as ${p.kind === 'array' ? '[]' : '{}'} if none are required, or see Admin Manual for examples.`}
                                  </span>
                                </div>
                                <textarea
                                  rows={Math.max(4, (templateArgs[p.name] || '').split('\n').length + 1)}
                                  value={templateArgs[p.name] ?? ''}
                                  onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                  className={`w-full px-3 py-2 text-xs font-mono rounded-lg border bg-gray-50 dark:bg-gray-900/60 text-gray-900 dark:text-white focus:ring-2 focus:outline-none ${
                                    errorMsg ? 'border-red-400 focus:ring-red-400' : 'border-gray-200 dark:border-gray-600 focus:ring-indigo-500'
                                  }`}
                                />
                              </>
                            ) : (
                              <input
                                type={p.kind === 'number' ? 'number' : p.kind === 'email' ? 'email' : 'text'}
                                min={p.name.toLowerCase() === 'year' ? 2000 : p.kind === 'number' ? 0 : undefined}
                                max={p.name.toLowerCase() === 'year' ? 2100 : undefined}
                                value={templateArgs[p.name] ?? ''}
                                onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                placeholder={
                                  p.defaultValue !== null && p.defaultValue !== undefined
                                    ? `Default: ${p.defaultValue}`
                                    : autoHint ? 'Auto-filled per recipient' : `Enter ${p.name}`
                                }
                                className={`w-full px-3 py-2 text-xs rounded-lg border bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:outline-none ${
                                  errorMsg ? 'border-red-400 focus:ring-red-400' : 'border-gray-200 dark:border-gray-600 focus:ring-indigo-500'
                                }`}
                              />
                            )}
                            {errorMsg && (
                              <p className="text-[11px] text-red-500 mt-1">{errorMsg}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Placeholders: <code className="font-mono">{'{{username}}'}</code>, <code className="font-mono">{'{{email}}'}</code>, <code className="font-mono">{'{{role}}'}</code>
                      </p>
                      <button
                        type="button"
                        onClick={requestSendTemplate}
                        disabled={sending || selectedRecipients.length === 0}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-semibold shadow-md transition disabled:opacity-50"
                      >
                        <FaPaperPlane />
                        {`Send Template (${selectedRecipients.length})`}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB 2: CUSTOM / RANDOM EMAIL ──────────────────────── */}
        {activeTab === 'custom' && (
          <div className="space-y-5">
            <RecipientPicker
              selectedRecipients={selectedRecipients}
              setSelectedRecipients={setSelectedRecipients}
              manualEmailInput={manualEmailInput}
              setManualEmailInput={setManualEmailInput}
              onAddManualEmails={handleAddManualEmails}
              currentYear={currentYear}
              currentQuarterLabel={currentQuarterLabel}
              onMetaUpdate={handleMetaUpdate}
            />

            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 sm:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-100 dark:border-gray-700">
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">Compose Custom Email</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Style your email with the formatting toolbar (identical live preview & delivered email) or switch to Raw HTML.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomHtmlMode((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      customHtmlMode
                        ? 'bg-purple-100 dark:bg-purple-900/40 border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300'
                        : 'bg-gray-50 dark:bg-gray-900/50 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    <FaCode className="text-[11px]" />
                    {customHtmlMode ? 'Raw HTML Mode' : 'Branded Rich Mode'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
                  >
                    <FaEye className="text-[11px]" />
                    {showPreview ? 'Hide Preview' : 'Live Preview'}
                  </button>
                </div>
              </div>

              <div className={`grid grid-cols-1 ${showPreview ? 'lg:grid-cols-2' : ''} gap-5`}>
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Subject *</label>
                      <input
                        type="text"
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        placeholder="Important update for {{username}}"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Category</label>
                      <select
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                      >
                        <option value="essential">Essential (Always send)</option>
                        <option value="promotional">Promotional (Respect opt-out)</option>
                      </select>
                    </div>
                  </div>

                  {!customHtmlMode && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Heading</label>
                        <input
                          type="text"
                          value={customHeading}
                          onChange={(e) => setCustomHeading(e.target.value)}
                          placeholder="Hi {{username}},"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Preheader (optional)</label>
                        <input
                          type="text"
                          value={customPreheader}
                          onChange={(e) => setCustomPreheader(e.target.value)}
                          placeholder="Short inbox preview line…"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  {/* Rich Editor Toolbar + Textarea */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                      <label className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                        {customHtmlMode ? 'Raw HTML Body *' : 'Styled Message Body *'}
                      </label>
                      <div className="flex flex-wrap gap-1">
                        {['{{username}}', '{{email}}', '{{role}}'].map((tok) => (
                          <button
                            key={tok}
                            type="button"
                            onClick={() => insertFormattedText(tok, '')}
                            className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40"
                          >
                            +{tok}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-gray-200 dark:border-gray-600 overflow-hidden bg-gray-50 dark:bg-gray-900/60 focus-within:ring-2 focus-within:ring-indigo-500">
                      <div className="flex flex-wrap items-center gap-0.5 p-1.5 bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                        {toolbarButtons.map((btn) => {
                          const Icon = btn.icon;
                          return (
                            <button
                              key={btn.label}
                              type="button"
                              onClick={btn.action}
                              title={btn.label}
                              className="px-2 py-1.5 rounded-md text-[11px] font-bold text-gray-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-white dark:hover:bg-gray-700 transition inline-flex items-center justify-center min-w-[28px]"
                            >
                              {Icon ? <Icon className="w-3 h-3" /> : btn.text}
                            </button>
                          );
                        })}
                        <span className="h-4 w-px bg-gray-300 dark:bg-gray-600 mx-1" />
                        <span className="inline-flex items-center gap-1 px-1" title="Text color">
                          <FaPalette className="w-3 h-3 text-gray-400" />
                          {colorSwatches.map((sw) => (
                            <button
                              key={sw.hex}
                              type="button"
                              title={`Color: ${sw.label}`}
                              onClick={() =>
                                customHtmlMode
                                  ? insertFormattedText(`<span style="color:${sw.hex};">`, '</span>', 'colored text')
                                  : insertFormattedText(`{color:${sw.hex}|`, '}', 'colored text')
                              }
                              className={`w-3.5 h-3.5 rounded-full ${sw.cls} border border-white/40 hover:scale-110 transition`}
                            />
                          ))}
                        </span>
                      </div>

                      <textarea
                        ref={bodyTextareaRef}
                        rows={customHtmlMode ? 11 : 9}
                        value={customHtmlMode ? customRawHtml : customBody}
                        onChange={(e) => (customHtmlMode ? setCustomRawHtml(e.target.value) : setCustomBody(e.target.value))}
                        placeholder={
                          customHtmlMode
                            ? '<h1>Hello {{username}}</h1><p>Write HTML & CSS here…</p>'
                            : '## Hello {{username}}!\nUse the toolbar above for **bold**, _italic_, __underline__, ==highlight==, lists, callouts, colors & more…'
                        }
                        className="w-full px-3.5 py-2.5 text-xs font-mono bg-transparent text-gray-900 dark:text-white border-none focus:ring-0 focus:outline-none resize-y"
                      />
                    </div>
                  </div>

                  {!customHtmlMode && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">CTA Button Text (optional)</label>
                        <input
                          type="text"
                          value={customCtaText}
                          onChange={(e) => setCustomCtaText(e.target.value)}
                          placeholder="Explore Dashboard"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">CTA Button URL (https://…)</label>
                        <input
                          type="url"
                          value={customCtaUrl}
                          onChange={(e) => setCustomCtaUrl(e.target.value)}
                          placeholder="https://urbansetu.vercel.app"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Reply-To Email (optional)</label>
                    <input
                      type="email"
                      value={customReplyTo}
                      onChange={(e) => setCustomReplyTo(e.target.value)}
                      placeholder="support@urbansetu.com"
                      className="w-full sm:w-1/2 px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                {showPreview && (
                  <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-slate-900 min-h-[450px] flex flex-col">
                    <div className="px-3 py-2 bg-gray-100 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-200">
                        Live Preview ({selectedRecipients[0]?.email || 'user@example.com'})
                      </span>
                      <div className="inline-flex items-center rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setPreviewBg('light')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 transition ${
                            previewBg === 'light'
                              ? 'bg-white text-gray-900 shadow-inner'
                              : 'bg-gray-200/70 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                          }`}
                        >
                          <FaSun className="text-[10px] text-amber-500" /> Light
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewBg('dark')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 transition ${
                            previewBg === 'dark'
                              ? 'bg-slate-900 text-white shadow-inner'
                              : 'bg-gray-200/70 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                          }`}
                        >
                          <FaMoon className="text-[10px] text-indigo-400" /> Dark
                        </button>
                      </div>
                    </div>
                    <iframe
                      title="Email Preview"
                      sandbox=""
                      className={`w-full flex-1 min-h-[410px] transition-colors ${
                        previewBg === 'dark' ? 'bg-slate-900' : 'bg-white'
                      }`}
                      srcDoc={buildPreviewHtml({
                        heading: customHeading,
                        preheader: customPreheader,
                        body: customBody,
                        ctaText: customCtaText,
                        ctaUrl: customCtaUrl,
                        htmlMode: customHtmlMode,
                        rawHtml: customRawHtml,
                        sampleRecipient: selectedRecipients[0],
                        previewBg,
                        currentYear,
                      })}
                    />
                  </div>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                  <FaExclamationTriangle className="text-amber-500 shrink-0" />
                  All custom sends are recorded in Dispatch Logs.
                </p>
                <button
                  type="button"
                  onClick={requestSendCustom}
                  disabled={sending || selectedRecipients.length === 0}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-sm font-semibold shadow-md transition disabled:opacity-50"
                >
                  <FaPaperPlane />
                  {`Send Custom Email (${selectedRecipients.length})`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB 3: DISPATCH LOGS ──────────────────────────────── */}
        {activeTab === 'logs' && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap gap-2 flex-1">
                <div className="relative flex-1 min-w-[200px]">
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => { setLogSearch(e.target.value); setLogPage(1); }}
                    placeholder="Search recipient, template, or subject…"
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                  />
                </div>
                <select
                  value={logModeFilter}
                  onChange={(e) => { setLogModeFilter(e.target.value); setLogPage(1); }}
                  className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                >
                  <option value="all">All Modes</option>
                  <option value="template">Template</option>
                  <option value="custom">Custom</option>
                </select>
                <select
                  value={logStatusFilter}
                  onChange={(e) => { setLogStatusFilter(e.target.value); setLogPage(1); }}
                  className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
                >
                  <option value="all">All Status</option>
                  <option value="sent">Sent</option>
                  <option value="skipped">Skipped</option>
                  <option value="failed">Failed</option>
                </select>
                {(Boolean(logSearch.trim()) || logModeFilter !== 'all' || logStatusFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogSearch('');
                      setLogModeFilter('all');
                      setLogStatusFilter('all');
                      setLogPage(1);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
                  >
                    <FaUndo className="text-[10px]" /> Reset Filters
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={fetchLogs}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-semibold hover:bg-gray-200 dark:hover:bg-gray-600 transition shrink-0"
              >
                <FaSyncAlt className={logsLoading ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>

            <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="max-h-[540px] overflow-auto">
                {logsLoading ? (
                  <div className="flex items-center justify-center py-12 gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <UrbanSetuSpinner size="sm" /> Loading logs…
                  </div>
                ) : logs.length === 0 ? (
                  <div className="text-center py-12 text-xs text-gray-500 dark:text-gray-400">
                    No admin email dispatches logged yet.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-gray-50 dark:bg-gray-700/90 text-gray-600 dark:text-gray-300 uppercase tracking-wider backdrop-blur-sm">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Recipient</th>
                        <th className="px-3 py-2.5 font-semibold">Mode</th>
                        <th className="px-3 py-2.5 font-semibold">Template / Subject</th>
                        <th className="px-3 py-2.5 font-semibold">Status</th>
                        <th className="px-3 py-2.5 font-semibold">Sent By</th>
                        <th className="px-3 py-2.5 font-semibold">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {logs.map((log) => (
                        <tr key={log._id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-gray-900 dark:text-white">{log.recipientEmail}</div>
                            {log.recipientName && (
                              <div className="text-[11px] text-gray-500 dark:text-gray-400">{log.recipientName}</div>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                              log.mode === 'template'
                                ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300'
                                : 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300'
                            }`}>
                              {log.mode}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-gray-900 dark:text-white truncate max-w-[240px]" title={log.subject || log.templateName}>
                              {log.subject || log.templateName}
                            </div>
                            {log.templateName && (
                              <div className="text-[10px] font-mono text-gray-400">{log.templateName}</div>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                              log.status === 'sent'
                                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                : log.status === 'skipped'
                                  ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                                  : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                            }`}>
                              {log.status === 'failed' && <FaTimesCircle className="text-[9px]" />}
                              {log.status}
                            </span>
                            {log.error && (
                              <div className="text-[10px] text-red-500 mt-0.5 max-w-[180px] truncate" title={log.error}>
                                {log.error}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                            {log.sentByName || log.sentByEmail || 'Admin'}
                          </td>
                          <td className="px-3 py-2.5 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {formatTimeAgo(log.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {logPagination.totalPages > 1 && (
                <div className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-900/40 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300">
                  <span>Page {logPagination.page} of {logPagination.totalPages} ({logPagination.total} total)</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={logPage <= 1}
                      onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                      className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-600 disabled:opacity-40"
                    >
                      <FaChevronLeft className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={logPage >= logPagination.totalPages}
                      onClick={() => setLogPage((p) => Math.min(logPagination.totalPages, p + 1))}
                      className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-600 disabled:opacity-40"
                    >
                      <FaChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── TAB 4: ADMIN MANUAL ──────────────────────────────── */}
        {activeTab === 'manual' && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 shadow-sm">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <FaBookOpen className="text-lg" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">Admin Email Center Manual</h2>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-0.5">
                    Dynamic cycle: <strong>{currentQuarterLabel} {currentYear}</strong> (auto-advances every year/quarter). Full copy saved at{' '}
                    <code className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-[11px] font-mono">docs/ADMIN_EMAIL_CENTER_GUIDE.md</code>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                  <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-200 mb-2">1. Access & Safety</h3>
                  <ul className="text-xs text-indigo-900/80 dark:text-indigo-200/80 space-y-1.5 list-disc list-inside">
                    <li>Strictly restricted to <strong>Admin</strong>, <strong>Root Admin</strong>, and <strong>Default Admin</strong>.</li>
                    <li>OTP fields enforce <strong>exactly 6 numeric digits</strong> on both frontend and backend (with a one-click <strong>Generate</strong> button).</li>
                    <li>Every send opens a <strong>Confirm Dispatch Modal</strong> and logs to <strong>Dispatch Logs</strong>.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
                  <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200 mb-2">2. Dynamic Tracking Filters</h3>
                  <ul className="text-xs text-emerald-900/80 dark:text-emerald-200/80 space-y-1.5 list-disc list-inside">
                    <li><strong>YIR {currentYear}</strong> tracks Flashback sends & unique token availability (automatically switches to {currentYear + 1} next year).</li>
                    <li><strong>Terms Mail</strong> tracks <code className="font-mono">annualTermsSent</code> ({currentYear}) and <code className="font-mono">quarterlyTermsSent</code> ({currentQuarterLabel} {currentYear}).</li>
                    <li><strong>Policy Consent</strong> checks real acceptance against <code className="font-mono">policyConsent.acceptedVersions</code>.</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Text Styling & Formatting Cheatsheet */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 shadow-sm">
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-2">
                Text Styling & Formatting Cheatsheet (Branded Rich Mode)
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">
                All formatting below compiles into <strong>email-safe inline CSS</strong>, so the <strong>Live Preview</strong> matches what Gmail, Outlook, and Apple Mail actually display.
              </p>
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 uppercase">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Style</th>
                      <th className="px-3 py-2 font-semibold">Syntax</th>
                      <th className="px-3 py-2 font-semibold">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700 text-gray-700 dark:text-gray-300">
                    <tr><td className="px-3 py-2 font-medium">Headings</td><td className="px-3 py-2 font-mono"># H1 / ## H2 / ### H3</td><td className="px-3 py-2">Large bold section titles</td></tr>
                    <tr><td className="px-3 py-2 font-medium">Bold / Italic</td><td className="px-3 py-2 font-mono">**bold** / _italic_</td><td className="px-3 py-2"><strong>bold</strong> / <em>italic</em></td></tr>
                    <tr><td className="px-3 py-2 font-medium">Underline / Strike</td><td className="px-3 py-2 font-mono">__underline__ / ~~strike~~</td><td className="px-3 py-2"><u>underline</u> / <s>strike</s></td></tr>
                    <tr><td className="px-3 py-2 font-medium">Highlight</td><td className="px-3 py-2 font-mono">==important==</td><td className="px-3 py-2">Yellow highlighted pill</td></tr>
                    <tr><td className="px-3 py-2 font-medium">Text Color</td><td className="px-3 py-2 font-mono">{'{color:#60a5fa|text}'}</td><td className="px-3 py-2">Custom inline text color</td></tr>
                    <tr><td className="px-3 py-2 font-medium">Lists & Quote</td><td className="px-3 py-2 font-mono">- item / 1. item / &gt; quote</td><td className="px-3 py-2">Bullets, numbered steps, blockquote</td></tr>
                    <tr><td className="px-3 py-2 font-medium">Code</td><td className="px-3 py-2 font-mono">`inline` or ```block```</td><td className="px-3 py-2">Monospace chip or dark code block</td></tr>
                    <tr><td className="px-3 py-2 font-medium">Links & Images</td><td className="px-3 py-2 font-mono">[label](https://...) / ![alt](https://...)</td><td className="px-3 py-2">Clickable link / responsive image</td></tr>
                    <tr><td className="px-3 py-2 font-medium">Callout Box</td><td className="px-3 py-2 font-mono">:::info ... ::: (or success / warning)</td><td className="px-3 py-2">Colored left-border alert card</td></tr>
                    <tr><td className="px-3 py-2 font-medium">Center / Divider</td><td className="px-3 py-2 font-mono">:::center ... ::: / ---</td><td className="px-3 py-2">Centered block / horizontal rule</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Why {} appears + Copyable Examples */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-amber-200 dark:border-amber-800/70 p-5 sm:p-6 shadow-sm">
              <div className="flex items-start gap-2.5 mb-3">
                <FaInfoCircle className="text-amber-500 text-lg mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Why do some templates show a JSON box <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 font-mono text-sm">{'{}'}</code>?
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-1">
                    <strong>Not an error!</strong> Recipient emails are already auto-bound from your selection above. The JSON box holds the <em>extra data object</em> (<code className="font-mono">userDetails</code>, <code className="font-mono">details</code>, <code className="font-mono">paymentDetails</code>, etc.) that the template reads inside its body — pre-filled automatically with detected keys and personalized per recipient via <code className="font-mono">{'{{username}}'}</code>, <code className="font-mono">{'{{email}}'}</code>, and <code className="font-mono">{'{{role}}'}</code>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
                {manualExamples.map((ex) => {
                  const isCopied = copiedKey === ex.key;
                  return (
                    <div key={ex.key} className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/60 overflow-hidden flex flex-col">
                      <div className="px-3.5 py-2.5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 dark:text-white">{ex.title}</p>
                          <p className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 truncate">{ex.fn}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleInlineCopy(ex.key, ex.code)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition shrink-0 ${
                            isCopied
                              ? 'bg-emerald-50 dark:bg-emerald-900/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                              : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                          }`}
                        >
                          {isCopied ? <FaCheck className="text-[9px]" /> : <FaCopy className="text-[9px]" />}
                          {isCopied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <p className="px-3.5 pt-2.5 text-[11px] text-gray-600 dark:text-gray-400">{ex.note}</p>
                      <pre className="p-3.5 text-[11px] font-mono text-gray-800 dark:text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
                        {ex.code}
                      </pre>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Custom Confirmation Modal */}
      <ConfirmDispatchModal
        modal={confirmModal}
        sending={sending}
        onCancel={() => setConfirmModal(null)}
        onConfirm={executeConfirmedDispatch}
      />
    </div>
  );
}
