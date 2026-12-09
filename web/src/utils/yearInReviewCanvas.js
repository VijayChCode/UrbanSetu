const TAILWIND_DARK_COLORS = {
  'gray-900': '#111827',
  'indigo-950': '#1e1b4b',
  'emerald-950': '#022c22',
  'blue-950': '#172554',
  'purple-950': '#3b0764',
  'yellow-950': '#422006',
  'orange-950': '#431407',
  'pink-950': '#500724',
  'sky-950': '#082f49',
  'violet-950': '#2e1065',
  'red-950': '#450a0a',
  'cyan-950': '#083344',
  'amber-950': '#451a03',
  'rose-950': '#4c0519',
  'teal-950': '#042f2e',
  'green-950': '#052e16',
};

function resolveTailwindColor(token, fallback = '#0f172a') {
  if (!token) return fallback;
  const clean = token.replace(/^(from|via|to)-/, '').trim();
  const bracketMatch = clean.match(/^\[(.+)\]$/);
  if (bracketMatch) return bracketMatch[1];
  return TAILWIND_DARK_COLORS[clean] || fallback;
}

function parseGradientStops(colorClass = '') {
  const tokens = String(colorClass).split(/\s+/);
  const fromToken = tokens.find((t) => t.startsWith('from-'));
  const viaToken = tokens.find((t) => t.startsWith('via-'));
  const toToken = tokens.find((t) => t.startsWith('to-'));

  return [
    resolveTailwindColor(fromToken, '#0f172a'),
    resolveTailwindColor(viaToken, '#1e293b'),
    resolveTailwindColor(toToken, '#0f172a'),
  ];
}

function wrapLines(ctx, text, maxWidth) {
  if (!text) return [];
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTrackedText(ctx, text, centerX, y, trackingPx) {
  const chars = Array.from(String(text || ''));
  if (chars.length === 0) return;

  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + trackingPx * Math.max(0, chars.length - 1);

  let cursorX = centerX - totalWidth / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';

  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + trackingPx;
  }

  ctx.textAlign = prevAlign;
}

function loadSvgElementAsImage(svgEl, size = 96) {
  return new Promise((resolve) => {
    if (!svgEl) {
      resolve(null);
      return;
    }

    try {
      const computedColor = window.getComputedStyle(svgEl).color || '#ffffff';
      const clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', String(size));
      clone.setAttribute('height', String(size));
      clone.style.color = computedColor;

      if (!clone.getAttribute('fill') || clone.getAttribute('fill') === 'currentColor') {
        clone.setAttribute('fill', computedColor);
      }

      const serialized = new XMLSerializer().serializeToString(clone);
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    } catch {
      resolve(null);
    }
  });
}

export async function renderYearInReviewSlideToCanvas({
  slide,
  username = '',
  year = '',
  iconContainer = null,
}) {
  if (!slide) {
    throw new Error('Slide data is unavailable');
  }

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const isPortrait = vh > vw;

  const width = isPortrait ? Math.max(vw, 420) : Math.max(vw, 1280);
  const height = isPortrait ? Math.max(vh, 760) : Math.max(vh, 720);
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available');
  }

  ctx.scale(dpr, dpr);
  const fontStack = '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  // 1. Diagonal 3-stop gradient background matching the slide theme
  const [fromColor, viaColor, toColor] = parseGradientStops(slide.color);
  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, fromColor);
  bgGradient.addColorStop(0.5, viaColor);
  bgGradient.addColorStop(1, toColor);
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // 2. Soft ambient radial glows (matches live blurred orbs cleanly)
  const glows = [
    { x: width * 0.14, y: height * 0.18, r: Math.max(width, height) * 0.45, color: 'rgba(59, 130, 246, 0.18)' },
    { x: width * 0.86, y: height * 0.82, r: Math.max(width, height) * 0.48, color: 'rgba(99, 102, 241, 0.18)' },
    { x: width * 0.5, y: height * 0.5, r: Math.max(width, height) * 0.35, color: 'rgba(168, 85, 247, 0.10)' },
  ];
  for (const glow of glows) {
    const rad = ctx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, glow.r);
    rad.addColorStop(0, glow.color);
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  // 3. Large centered URBANSETU watermark
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.038)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const watermarkSize = Math.round(width * 0.145);
  ctx.font = `900 ${watermarkSize}px ${fontStack}`;
  ctx.fillText('URBANSETU', width / 2, height / 2);
  ctx.restore();

  // 4. Top-left Brand Pill & Username
  ctx.save();
  const padX = isPortrait ? 20 : 28;
  const padY = isPortrait ? 22 : 28;
  const boxSize = isPortrait ? 36 : 40;

  drawRoundedRect(ctx, padX, padY, boxSize, boxSize, 11);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 12px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('US', padX + boxSize / 2, padY + boxSize / 2 + 0.5);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = `900 11px ${fontStack}`;
  ctx.fillText('U R B A N S E T U', padX + boxSize + 12, padY + (username ? 5 : 13));

  if (username) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = `600 12px ${fontStack}`;
    ctx.fillText(String(username), padX + boxSize + 12, padY + 21);
  }
  ctx.restore();

  // 5. Measure centered slide stack so icon, subtitle, title, and content sit balanced vertically
  const maxTextWidth = isPortrait ? width * 0.84 : Math.min(820, width * 0.76);
  const contentMaxWidth = isPortrait ? width * 0.82 : Math.min(590, width * 0.68);

  const iconSize = isPortrait ? 76 : 92;
  const svgEl = iconContainer?.querySelector('svg') || null;
  const iconImage = await loadSvgElementAsImage(svgEl, iconSize);

  const subtitleText = slide.subtitle ? String(slide.subtitle).toUpperCase() : '';
  const titleText = String(slide.title || '');
  const contentText = String(slide.content || '');

  // Determine title font size fitting comfortably in max 2 lines
  let titleFontSize = isPortrait ? 48 : 84;
  ctx.font = `900 ${titleFontSize}px ${fontStack}`;
  let titleLines = wrapLines(ctx, titleText, maxTextWidth);
  while (titleLines.length > 2 && titleFontSize > 34) {
    titleFontSize -= 6;
    ctx.font = `900 ${titleFontSize}px ${fontStack}`;
    titleLines = wrapLines(ctx, titleText, maxTextWidth);
  }
  const titleLineHeight = Math.round(titleFontSize * 1.02);

  const contentFontSize = isPortrait ? 20 : 28;
  const contentLineHeight = Math.round(contentFontSize * 1.48);
  ctx.font = `500 ${contentFontSize}px ${fontStack}`;
  const contentLines = wrapLines(ctx, contentText, contentMaxWidth);

  const iconBlockH = iconImage ? iconSize + 26 : 0;
  const subtitleBlockH = subtitleText ? 26 : 0;
  const titleBlockH = titleLines.length * titleLineHeight + 24;
  const contentBlockH = contentLines.length * contentLineHeight;

  const totalStackHeight = iconBlockH + subtitleBlockH + titleBlockH + contentBlockH;
  let cursorY = Math.max(padY + boxSize + 32, (height - totalStackHeight) / 2);
  const centerX = width / 2;

  // Draw Icon
  if (iconImage) {
    try {
      ctx.drawImage(iconImage, centerX - iconSize / 2, cursorY, iconSize, iconSize);
    } catch {
      // Ignore rare SVG image draw failures
    }
    cursorY += iconBlockH;
  }

  // Draw Subtitle
  if (subtitleText) {
    ctx.save();
    ctx.fillStyle = '#818cf8';
    ctx.font = `900 ${isPortrait ? 10 : 12}px ${fontStack}`;
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, subtitleText, centerX, cursorY, isPortrait ? 1.5 : 2.1);
    ctx.restore();
    cursorY += subtitleBlockH;
  }

  // Draw Title
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 ${titleFontSize}px ${fontStack}`;
  if (slide.highlight) {
    const titleGrad = ctx.createLinearGradient(
      centerX - maxTextWidth / 2,
      cursorY,
      centerX + maxTextWidth / 2,
      cursorY + titleBlockH
    );
    titleGrad.addColorStop(0, '#fde047');
    titleGrad.addColorStop(0.5, '#fb923c');
    titleGrad.addColorStop(1, '#818cf8');
    ctx.fillStyle = titleGrad;
  } else {
    ctx.fillStyle = '#ffffff';
  }
  for (const line of titleLines) {
    ctx.fillText(line, centerX, cursorY);
    cursorY += titleLineHeight;
  }
  ctx.restore();
  cursorY += 24;

  // Draw Content Body
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(224, 231, 255, 0.84)';
  ctx.font = `500 ${contentFontSize}px ${fontStack}`;
  for (const line of contentLines) {
    ctx.fillText(line, centerX, cursorY);
    cursorY += contentLineHeight;
  }
  ctx.restore();

  // 6. Bottom Footer Attribution
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = `900 ${isPortrait ? 10 : 11}px ${fontStack}`;
  ctx.textBaseline = 'bottom';
  const footerText = `${username ? `${String(username).toUpperCase()} • ` : ''}VERIFIED STORY • ${year}`;
  drawTrackedText(ctx, footerText, centerX, height - 34, 1.4);
  ctx.restore();

  return canvas;
}
