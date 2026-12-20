import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FaEnvelope, FaPaperPlane, FaSearch, FaSyncAlt, FaUsers, FaCode,
  FaHistory, FaCheckCircle, FaTimesCircle, FaExclamationTriangle,
  FaArrowLeft, FaPlus, FaTimes, FaEye, FaShieldAlt, FaFilter,
  FaMagic, FaChevronLeft, FaChevronRight, FaBookOpen, FaSun, FaMoon, FaCopy, FaInfoCircle
} from 'react-icons/fa';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import { authenticatedFetch } from '../utils/auth';
import { usePageTitle } from '../hooks/usePageTitle';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const CURRENT_YEAR = new Date().getFullYear();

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

const MAX_RECIPIENTS = 500;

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

    // If the user wrote a complete HTML document (with <html> or <body>), inject a minimal base only before it if needed
    if (/<\s*html[\s>]/i.test(rendered) || /<\s*body[\s>]/i.test(rendered)) {
      const baseStyle = `<style>html,body{margin:0;padding:16px;background:${canvasBg};color:${canvasText};font-family:'Segoe UI',Tahoma,Arial,sans-serif;line-height:1.6;}a{color:#2563eb;}</style>`;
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
  const safeBody = escape(replaceTokens(body || 'Your message body will appear here.')).replace(/\r?\n/g, '<br />');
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
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#fff;">${safeHeading}</h2>
      <div style="font-size:14px;line-height:1.7;color:#cbd5e1;margin-bottom:20px;">${safeBody}</div>
      ${safeCtaText && safeCtaUrl ? `
        <div style="text-align:center;margin:22px 0;">
          <a href="${safeCtaUrl}" style="display:inline-block;background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff;text-decoration:none;padding:11px 28px;border-radius:999px;font-weight:700;font-size:14px;">${safeCtaText}</a>
        </div>
      ` : ''}
      <div style="margin-top:26px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;font-size:11px;color:#64748b;">
        © ${CURRENT_YEAR} UrbanSetu. All rights reserved.<br />Sent by the UrbanSetu Admin Team.
      </div>
    </div>
  </div>
</body>
</html>`;
};

function RecipientPicker({
  selectedRecipients,
  setSelectedRecipients,
  manualEmailInput,
  setManualEmailInput,
  onAddManualEmails,
}) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [subscribed, setSubscribed] = useState('all');
  const [yirFilter, setYirFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [selectingAll, setSelectingAll] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search: debouncedSearch,
        role,
        status,
        subscribed,
        page: String(page),
        limit: '12',
      });
      if (yirFilter !== 'all') {
        params.set('yirYear', String(CURRENT_YEAR));
        params.set('yirStatus', yirFilter);
      }
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails/users?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setUsers(json.users || []);
        setPagination(json.pagination || { page: 1, total: 0, totalPages: 1 });
      }
    } catch {
      toast.error('Failed to load user directory');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, role, status, subscribed, yirFilter, page]);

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
      const params = new URLSearchParams({
        search: debouncedSearch,
        role,
        status,
        subscribed,
        all: 'true',
      });
      if (yirFilter !== 'all') {
        params.set('yirYear', String(CURRENT_YEAR));
        params.set('yirStatus', yirFilter);
      }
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 mb-3">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Email, name, phone, ID…"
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
        <select
          value={subscribed}
          onChange={(e) => { setSubscribed(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">All Subscriptions</option>
          <option value="true">Subscribed</option>
          <option value="false">Unsubscribed</option>
        </select>
        <select
          value={yirFilter}
          onChange={(e) => { setYirFilter(e.target.value); setPage(1); }}
          className="px-2.5 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white"
        >
          <option value="all">Flashback {CURRENT_YEAR}: All</option>
          <option value="sent">Sent {CURRENT_YEAR}</option>
          <option value="unsent">Not Sent {CURRENT_YEAR}</option>
        </select>
      </div>

      {/* User List */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="max-h-60 overflow-y-auto overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-xs text-gray-500 dark:text-gray-400">
              <UrbanSetuSpinner size="sm" /> Loading users…
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-8 text-xs text-gray-500 dark:text-gray-400">
              No users match the current filters.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gray-50 dark:bg-gray-700/80 text-gray-600 dark:text-gray-300 uppercase tracking-wider backdrop-blur-sm">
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
                  <th className="px-3 py-2 font-semibold hidden sm:table-cell">YIR {CURRENT_YEAR}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {users.map((u) => {
                  const checked = selectedEmailSet.has(u.email.toLowerCase());
                  const yirSent = (u.yearInReviewSent || []).includes(CURRENT_YEAR);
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
                        <div className="font-semibold text-gray-900 dark:text-white truncate max-w-[180px]">
                          {u.username}
                        </div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate max-w-[220px]">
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
                      <td className="px-3 py-2 hidden sm:table-cell">
                        <span className={`text-[10px] font-semibold ${
                          yirSent ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'
                        }`}>
                          {yirSent ? (u.hasCurrentYearToken ? 'Sent • Token' : 'Sent') : 'Pending'}
                        </span>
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

  const [activeTab, setActiveTab] = useState('template'); // template | custom | logs

  // Templates state
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [templateTotal, setTemplateTotal] = useState(0);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategory, setTemplateCategory] = useState('all');
  const [selectedTemplateName, setSelectedTemplateName] = useState('');
  const [templateArgs, setTemplateArgs] = useState({});
  const [jsonErrors, setJsonErrors] = useState({});
  const [markYearInReviewSent, setMarkYearInReviewSent] = useState(false);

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

  // Dispatching state
  const [sending, setSending] = useState(false);
  const [dispatchResult, setDispatchResult] = useState(null);

  // Logs state
  const [logs, setLogs] = useState([]);
  const [logStats, setLogStats] = useState({ sent24h: 0, failed24h: 0, totalTemplate: 0, totalCustom: 0 });
  const [logsLoading, setLogsLoading] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [logModeFilter, setLogModeFilter] = useState('all');
  const [logStatusFilter, setLogStatusFilter] = useState('all');
  const [logPage, setLogPage] = useState(1);
  const [logPagination, setLogPagination] = useState({ page: 1, total: 0, totalPages: 1 });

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
      setJsonErrors({});
      return;
    }
    const defaults = {};
    for (const p of selectedTemplate.params) {
      if (p.isPrimaryEmail) continue;
      if (p.kind === 'object' || p.kind === 'array' || p.isDestructuredObject) {
        defaults[p.name] = getStarterJson(p);
      } else if (p.kind === 'boolean') {
        defaults[p.name] = Boolean(p.defaultValue);
      } else if (p.name.toLowerCase() === 'year') {
        defaults[p.name] = String(p.defaultValue ?? CURRENT_YEAR);
      } else if (p.defaultValue !== null && p.defaultValue !== undefined) {
        defaults[p.name] = String(p.defaultValue);
      } else {
        defaults[p.name] = '';
      }
    }
    setTemplateArgs(defaults);
    setJsonErrors({});
    setMarkYearInReviewSent(false);
  }, [selectedTemplate]);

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

  const handleSendTemplate = async () => {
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
      if (p.kind === 'object' || p.kind === 'array' || p.isDestructuredObject) {
        try {
          parsedArgs[p.name] = val && String(val).trim() ? JSON.parse(val) : (p.kind === 'array' ? [] : {});
        } catch (err) {
          newErrors[p.name] = `Invalid JSON: ${err.message}`;
        }
      } else {
        parsedArgs[p.name] = val;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setJsonErrors(newErrors);
      toast.error('Please fix invalid JSON fields before sending.');
      return;
    }
    setJsonErrors({});

    const confirmMsg = `Send "${selectedTemplate.label}" (${selectedTemplate.name}) to ${selectedRecipients.length} recipient(s)?`;
    if (!window.confirm(confirmMsg)) return;

    setSending(true);
    setDispatchResult(null);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails/send-template`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateName: selectedTemplate.name,
          recipients: selectedRecipients.map((r) => ({
            userId: r.userId,
            email: r.email,
            username: r.username,
            role: r.role,
          })),
          args: parsedArgs,
          markYearInReviewSent,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setDispatchResult({ mode: 'template', label: selectedTemplate.label, ...json });
        toast.success(`Dispatched: ${json.summary.sent} sent, ${json.summary.skipped} skipped, ${json.summary.failed} failed`);
        fetchLogs();
      } else {
        toast.error(json.message || 'Failed to dispatch template email');
      }
    } catch {
      toast.error('Network error while sending email');
    } finally {
      setSending(false);
    }
  };

  const handleSendCustom = async () => {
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

    if (!window.confirm(`Send custom email "${customSubject.trim()}" to ${selectedRecipients.length} recipient(s)?`)) {
      return;
    }

    setSending(true);
    setDispatchResult(null);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/emails/send-custom`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setDispatchResult({ mode: 'custom', label: customSubject.trim(), ...json });
        toast.success(`Dispatched: ${json.summary.sent} sent, ${json.summary.skipped} skipped, ${json.summary.failed} failed`);
        fetchLogs();
      } else {
        toast.error(json.message || 'Failed to send custom email');
      }
    } catch {
      toast.error('Network error while sending email');
    } finally {
      setSending(false);
    }
  };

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
        {/* Top Bar */}
        <button
          onClick={() => navigate('/admin/settings')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 mb-4 transition"
        >
          <FaArrowLeft className="text-xs" /> Back to Settings
        </button>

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
                  Dynamically synced with <code className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-[11px] font-mono">api/utils/emailService.js</code> • Send automated templates or custom emails to pinpoint users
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

          {/* KPI Grid */}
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
            {/* Template Browser */}
            <div className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <FaFilter className="text-indigo-500 text-xs" /> Email Templates
                </h2>
                <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                  {filteredTemplates.length} / {templateTotal}
                </span>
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

            {/* Right Pane: Recipient Picker + Dynamic Template Form */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-5">
              <RecipientPicker
                selectedRecipients={selectedRecipients}
                setSelectedRecipients={setSelectedRecipients}
                manualEmailInput={manualEmailInput}
                setManualEmailInput={setManualEmailInput}
                onAddManualEmails={handleAddManualEmails}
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
                        <p className="font-semibold">
                          Smart Year in Review Token Enabled
                        </p>
                        <p className="text-[11px] opacity-90">
                          Leave <code className="font-mono">reviewToken</code> blank to automatically generate/reuse each user’s real personal tokenized URL (and include both the personal & standard links in the email).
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

                        return (
                          <div key={p.name} className={isWide ? 'sm:col-span-2' : ''}>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">
                              {p.displayName}
                              <span className="ml-1.5 text-[10px] font-normal text-gray-400">
                                {p.kind}{p.optional ? ' • optional' : ''}{autoHint}
                              </span>
                            </label>

                            {p.kind === 'boolean' ? (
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
                                    This JSON box is <strong>not</strong> the recipient email — it holds the extra data fields that <code className="font-mono">{selectedTemplate.name}</code> reads inside its email body.
                                    {(p.objectKeys?.length > 0 || p.destructuredKeys?.length > 0)
                                      ? ` Expected keys have been pre-filled below. You can use {{username}}, {{email}}, and {{role}} inside values.`
                                      : ` Leave as ${p.kind === 'array' ? '[]' : '{}'} if no extra fields are needed, or check the Admin Manual tab for examples.`}
                                  </span>
                                </div>
                                <textarea
                                  rows={Math.max(4, (templateArgs[p.name] || '').split('\n').length + 1)}
                                  value={templateArgs[p.name] ?? ''}
                                  onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/60 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                />
                                {jsonErrors[p.name] && (
                                  <p className="text-[11px] text-red-500 mt-1">{jsonErrors[p.name]}</p>
                                )}
                              </>
                            ) : (
                              <input
                                type={p.kind === 'number' ? 'number' : p.kind === 'email' ? 'email' : 'text'}
                                value={templateArgs[p.name] ?? ''}
                                onChange={(e) => setTemplateArgs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                placeholder={
                                  p.defaultValue !== null && p.defaultValue !== undefined
                                    ? `Default: ${p.defaultValue}`
                                    : autoHint ? 'Auto-filled per recipient' : `Enter ${p.name}`
                                }
                                className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Supports placeholders: <code className="font-mono">{'{{username}}'}</code>, <code className="font-mono">{'{{email}}'}</code>, <code className="font-mono">{'{{role}}'}</code>
                      </p>
                      <button
                        type="button"
                        onClick={handleSendTemplate}
                        disabled={sending || selectedRecipients.length === 0}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-semibold shadow-md transition disabled:opacity-50"
                      >
                        {sending ? <UrbanSetuSpinner size="sm" isBright={true} /> : <FaPaperPlane />}
                        {sending ? 'Sending…' : `Send Template (${selectedRecipients.length})`}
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
            />

            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 sm:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-100 dark:border-gray-700">
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">Compose Custom Email</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Send an ad-hoc branded message or raw HTML to any selected users or manual emails.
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
                    {customHtmlMode ? 'Raw HTML Mode' : 'Branded Mode'}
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

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                        {customHtmlMode ? 'Raw HTML Body *' : 'Message Body *'}
                      </label>
                      <div className="flex gap-1">
                        {['{{username}}', '{{email}}', '{{role}}'].map((tok) => (
                          <button
                            key={tok}
                            type="button"
                            onClick={() => {
                              if (customHtmlMode) setCustomRawHtml((v) => `${v}${tok}`);
                              else setCustomBody((v) => `${v}${tok}`);
                            }}
                            className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40"
                          >
                            +{tok}
                          </button>
                        ))}
                      </div>
                    </div>
                    {customHtmlMode ? (
                      <textarea
                        rows={10}
                        value={customRawHtml}
                        onChange={(e) => setCustomRawHtml(e.target.value)}
                        placeholder="<h1>Hello {{username}}</h1><p>Your custom HTML…</p>"
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/60 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    ) : (
                      <textarea
                        rows={7}
                        value={customBody}
                        onChange={(e) => setCustomBody(e.target.value)}
                        placeholder="Write your message here… line breaks are preserved automatically."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    )}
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
                  <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-slate-900 min-h-[420px] flex flex-col">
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
                      className={`w-full flex-1 min-h-[380px] transition-colors ${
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
                  onClick={handleSendCustom}
                  disabled={sending || selectedRecipients.length === 0}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-sm font-semibold shadow-md transition disabled:opacity-50"
                >
                  {sending ? <UrbanSetuSpinner size="sm" isBright={true} /> : <FaPaperPlane />}
                  {sending ? 'Sending…' : `Send Custom Email (${selectedRecipients.length})`}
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
                    Step-by-step guide with real examples for sending automated templates and custom emails. Full copy saved at{' '}
                    <code className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-[11px] font-mono">docs/ADMIN_EMAIL_CENTER_GUIDE.md</code>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                  <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-200 mb-2">1. Who Can Access?</h3>
                  <ul className="text-xs text-indigo-900/80 dark:text-indigo-200/80 space-y-1.5 list-disc list-inside">
                    <li>Strictly restricted to <strong>Admin</strong>, <strong>Root Admin</strong>, and <strong>Default Admin</strong>.</li>
                    <li>Regular users and unauthenticated visitors are blocked on both frontend and backend (<code className="font-mono">401/403</code>).</li>
                    <li>Every single send is permanently recorded under <strong>Dispatch Logs</strong>.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
                  <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200 mb-2">2. Selecting Recipients</h3>
                  <ul className="text-xs text-emerald-900/80 dark:text-emerald-200/80 space-y-1.5 list-disc list-inside">
                    <li>Use the search box to find users by <strong>email, username, phone, or Mongo ID</strong>.</li>
                    <li>Filter by <strong>Role</strong>, <strong>Status</strong>, <strong>Subscription</strong>, or <strong>Flashback {CURRENT_YEAR}</strong>.</li>
                    <li>Click <strong>Select All (N)</strong> to grab every user matching your current filters (up to {MAX_RECIPIENTS} per send), or <strong>Select Page</strong> / the header checkbox for just the current page.</li>
                    <li>Add external email addresses using the comma-separated input at the bottom.</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Why {} appears */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-amber-200 dark:border-amber-800/70 p-5 sm:p-6 shadow-sm">
              <div className="flex items-start gap-2.5 mb-3">
                <FaInfoCircle className="text-amber-500 text-lg mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Why do some templates show a JSON box <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 font-mono text-sm">{'{}'}</code>?
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-1">
                    <strong>That is NOT an error!</strong> The selected recipient email is already handled automatically at the top. The <code className="font-mono">{'{}'}</code> box represents the <em>extra data object</em> that the template function inside <code className="font-mono">emailService.js</code> reads to fill in the email body (for example: <code className="font-mono">userDetails</code>, <code className="font-mono">details</code>, <code className="font-mono">paymentDetails</code>, or <code className="font-mono">listingDetails</code>).
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                    The Email Center automatically scans each function’s body to pre-fill the expected keys for you, and replaces <code className="font-mono">{'{{username}}'}</code>, <code className="font-mono">{'{{email}}'}</code>, and <code className="font-mono">{'{{role}}'}</code> separately for each recipient when sending to multiple users.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
                {[
                  {
                    title: 'Example A: Account Activation',
                    fn: 'sendAccountActivationEmail(email, userDetails)',
                    note: 'Auto-fills email per recipient. Paste into the userDetails JSON box:',
                    code: `{\n  "username": "{{username}}",\n  "role": "{{role}}"\n}`,
                  },
                  {
                    title: 'Example B: SetuCoin Adjustment',
                    fn: 'sendCoinAdjustmentEmail(email, details)',
                    note: 'Use type "credit" (add coins) or "debit" (revoke coins):',
                    code: `{\n  "type": "credit",\n  "amount": 100,\n  "reason": "Referral bonus adjustment",\n  "newBalance": 650\n}`,
                  },
                  {
                    title: 'Example C: Year in Review (Flashback)',
                    fn: 'sendYearInReviewEmail(email, username, year, role, reviewToken)',
                    note: 'Leave reviewToken blank — backend auto-generates/reuses each user’s unique tokenized URL and sends both the personal & standard links.',
                    code: `year: ${CURRENT_YEAR}\nreviewToken: (leave blank for auto)\n[x] Also mark year in yearInReviewSent`,
                  },
                  {
                    title: 'Example D: Raw HTML Custom Email (with CSS)',
                    fn: 'Custom / Random Email → Raw HTML Mode',
                    note: 'Paste into Raw HTML Body. Toggle Light/Dark preview to test readability in both themes:',
                    code: `<div style="padding:20px;border-radius:12px;border:1px solid #e2e8f0;background:#f8fafc;color:#0f172a;">\n  <h2 style="color:#2563eb;margin-top:0;">Hi {{username}}!</h2>\n  <p>Your account ({{email}}) has an important update.</p>\n  <a href="https://urbansetu.vercel.app" style="display:inline-block;padding:10px 20px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;">Open UrbanSetu</a>\n</div>`,
                  },
                ].map((ex) => (
                  <div key={ex.title} className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/60 overflow-hidden flex flex-col">
                    <div className="px-3.5 py-2.5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 dark:text-white">{ex.title}</p>
                        <p className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 truncate">{ex.fn}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(ex.code).then(
                            () => toast.success('Example copied!'),
                            () => toast.error('Copy failed')
                          );
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 shrink-0"
                      >
                        <FaCopy className="text-[9px]" /> Copy
                      </button>
                    </div>
                    <p className="px-3.5 pt-2.5 text-[11px] text-gray-600 dark:text-gray-400">{ex.note}</p>
                    <pre className="p-3.5 text-[11px] font-mono text-gray-800 dark:text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
                      {ex.code}
                    </pre>
                  </div>
                ))}
              </div>
            </div>

            {/* Placeholders & Tips */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 sm:p-6 shadow-sm">
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-3">Quick Reference & Best Practices</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-700 dark:text-gray-300">
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                  <p className="font-bold text-gray-900 dark:text-white mb-1.5">Personalization Tokens</p>
                  <p><code className="font-mono text-indigo-600 dark:text-indigo-400">{'{{username}}'}</code> → User’s display name</p>
                  <p className="mt-1"><code className="font-mono text-indigo-600 dark:text-indigo-400">{'{{email}}'}</code> → Recipient email address</p>
                  <p className="mt-1"><code className="font-mono text-indigo-600 dark:text-indigo-400">{'{{role}}'}</code> → user / admin / rootadmin</p>
                </div>
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                  <p className="font-bold text-gray-900 dark:text-white mb-1.5">Branded vs Raw HTML Mode</p>
                  <p><strong>Branded Mode</strong> wraps plain text in UrbanSetu’s styled dark card with optional heading, preheader, and CTA button.</p>
                  <p className="mt-1"><strong>Raw HTML Mode</strong> sends your exact HTML + CSS. Always test readability with both the <strong>Light</strong> and <strong>Dark</strong> preview toggle.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                  <p className="font-bold text-gray-900 dark:text-white mb-1.5">Adding New Templates</p>
                  <p>Export any <code className="font-mono">export const sendMyNewEmail = async (email, ...)</code> in <code className="font-mono">api/utils/emailService.js</code>.</p>
                  <p className="mt-1">Then click <strong>Rescan Templates</strong> — it appears automatically with auto-detected category and parameter fields.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
