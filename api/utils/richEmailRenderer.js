/**
 * Email-safe Markdown / Rich Text -> inline-styled HTML converter.
 * Designed for Gmail / Outlook / Apple Mail (no external CSS classes needed).
 */
const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeUrl = (url = '') => {
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
};

const renderInline = (raw = '', { dark = true } = {}) => {
  let out = escapeHtml(raw);

  // Inline code (protect first with placeholders)
  const codeTokens = [];
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    const bg = dark ? 'rgba(148,163,184,0.2)' : '#f1f5f9';
    const fg = dark ? '#93c5fd' : '#0f172a';
    codeTokens.push(
      `<code style="font-family:Consolas,Monaco,monospace;font-size:0.9em;padding:2px 6px;border-radius:4px;background:${bg};color:${fg};">${code}</code>`
    );
    return `%%US_CODE_${idx}%%`;
  });

  // Images: ![alt](https://...)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    const safe = sanitizeUrl(url.replace(/&amp;/g, '&'));
    if (!safe) return alt;
    return `<img src="${escapeHtml(safe)}" alt="${alt}" style="max-width:100%;height:auto;border-radius:10px;margin:10px 0;display:block;" />`;
  });

  // Links: [label](https://...)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safe = sanitizeUrl(url.replace(/&amp;/g, '&'));
    if (!safe) return label;
    const linkColor = dark ? '#60a5fa' : '#2563eb';
    return `<a href="${escapeHtml(safe)}" style="color:${linkColor};text-decoration:underline;font-weight:600;">${label}</a>`;
  });

  // Color tags: {color:#60a5fa|text}
  out = out.replace(/\{color:(#[0-9a-fA-F]{3,6}|[a-zA-Z]+)\|([^}]+)\}/g, (_, color, text) => {
    return `<span style="color:${color};">${text}</span>`;
  });

  // Bold, Italic, Underline, Strikethrough, Highlight
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<u style="text-decoration:underline;">$1</u>');
  out = out.replace(/\+\+([^+]+)\+\+/g, '<u style="text-decoration:underline;">$1</u>');
  out = out.replace(/~~([^~]+)~~/g, '<s style="text-decoration:line-through;opacity:0.8;">$1</s>');
  out = out.replace(/==([^=]+)==/g, (_, text) => {
    const bg = dark ? 'rgba(250,204,21,0.28)' : '#fef08a';
    const fg = dark ? '#fef08a' : '#713f12';
    return `<mark style="background:${bg};color:${fg};padding:1px 5px;border-radius:4px;">${text}</mark>`;
  });
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?]|$)/g, '$1<em>$2</em>');

  // Restore inline code
  out = out.replace(/%%US_CODE_(\d+)%%/g, (_, idx) => codeTokens[Number(idx)] || '');
  return out;
};

const CALLOUT_STYLES = {
  info: {
    dark: { bg: 'rgba(59,130,246,0.14)', border: '#3b82f6', title: '#93c5fd', text: '#dbeafe' },
    light: { bg: '#eff6ff', border: '#2563eb', title: '#1d4ed8', text: '#1e3a8a' },
    label: 'INFO',
  },
  success: {
    dark: { bg: 'rgba(16,185,129,0.14)', border: '#10b981', title: '#6ee7b7', text: '#d1fae5' },
    light: { bg: '#ecfdf5', border: '#059669', title: '#047857', text: '#065f46' },
    label: 'SUCCESS',
  },
  warning: {
    dark: { bg: 'rgba(245,158,11,0.14)', border: '#f59e0b', title: '#fcd34d', text: '#fef3c7' },
    light: { bg: '#fffbeb', border: '#d97706', title: '#b45309', text: '#92400e' },
    label: 'WARNING',
  },
};

export const renderRichMarkdownToEmailHtml = (input = '', { dark = true } = {}) => {
  const lines = String(input || '').replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let i = 0;

  const headingColor = dark ? '#ffffff' : '#0f172a';
  const bodyColor = dark ? '#cbd5e1' : '#334155';
  const borderColor = dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0';
  const quoteBg = dark ? 'rgba(255,255,255,0.05)' : '#f8fafc';
  const codeBlockBg = dark ? '#020617' : '#0f172a';

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```...```
    if (trimmed.startsWith('```')) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(escapeHtml(lines[i]));
        i++;
      }
      if (i < lines.length) i++;
      html.push(
        `<pre style="margin:14px 0;padding:14px 16px;border-radius:10px;background:${codeBlockBg};color:#e2e8f0;font-family:Consolas,Monaco,monospace;font-size:13px;line-height:1.5;overflow-x:auto;border:1px solid rgba(148,163,184,0.2);">${buf.join('\n')}</pre>`
      );
      continue;
    }

    // Callout box :::info / :::success / :::warning
    const calloutMatch = /^:::(info|success|warning)\s*$/i.exec(trimmed);
    if (calloutMatch) {
      const type = calloutMatch[1].toLowerCase();
      const palette = CALLOUT_STYLES[type][dark ? 'dark' : 'light'];
      const buf = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        buf.push(renderInline(lines[i], { dark }));
        i++;
      }
      if (i < lines.length) i++;
      html.push(
        `<div style="margin:14px 0;padding:14px 16px;border-radius:10px;background:${palette.bg};border-left:4px solid ${palette.border};color:${palette.text};font-size:14px;line-height:1.6;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:${palette.title};margin-bottom:4px;">${CALLOUT_STYLES[type].label}</div>
          ${buf.join('<br />')}
        </div>`
      );
      continue;
    }

    // Center block :::center
    if (/^:::center\s*$/i.test(trimmed)) {
      const buf = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        buf.push(renderInline(lines[i], { dark }));
        i++;
      }
      if (i < lines.length) i++;
      html.push(`<div style="text-align:center;margin:14px 0;color:${bodyColor};">${buf.join('<br />')}</div>`);
      continue;
    }

    // Horizontal rule
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) {
      html.push(`<hr style="border:none;border-top:1px solid ${borderColor};margin:20px 0;" />`);
      i++;
      continue;
    }

    // Headings (#, ##, ###)
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const level = hMatch[1].length;
      const size = level === 1 ? '24px' : level === 2 ? '20px' : '16px';
      html.push(
        `<h${level} style="margin:16px 0 8px;font-size:${size};font-weight:800;color:${headingColor};line-height:1.3;">${renderInline(hMatch[2], { dark })}</h${level}>`
      );
      i++;
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buf.push(renderInline(lines[i].trim().replace(/^>\s?/, ''), { dark }));
        i++;
      }
      html.push(
        `<blockquote style="margin:14px 0;padding:10px 16px;border-left:4px solid #3b82f6;background:${quoteBg};color:${bodyColor};font-style:italic;border-radius:0 8px 8px 0;">${buf.join('<br />')}</blockquote>`
      );
      continue;
    }

    // Unordered list (- item or * item)
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li style="margin:5px 0;">${renderInline(lines[i].trim().replace(/^[-*]\s+/, ''), { dark })}</li>`);
        i++;
      }
      html.push(`<ul style="margin:10px 0 14px;padding-left:22px;color:${bodyColor};line-height:1.6;">${items.join('')}</ul>`);
      continue;
    }

    // Ordered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li style="margin:5px 0;">${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''), { dark })}</li>`);
        i++;
      }
      html.push(`<ol style="margin:10px 0 14px;padding-left:22px;color:${bodyColor};line-height:1.6;">${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (combine consecutive plain lines)
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|[-*]\s|\d+\.\s|>|```|:::|-{3,}$|\*{3,}$)/.test(lines[i].trim())
    ) {
      para.push(renderInline(lines[i], { dark }));
      i++;
    }
    html.push(`<p style="margin:0 0 12px;color:${bodyColor};font-size:15px;line-height:1.7;">${para.join('<br />')}</p>`);
  }

  return html.join('\n');
};
