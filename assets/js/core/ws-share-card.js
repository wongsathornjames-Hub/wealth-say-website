/**
 * Wealth Say — Canvas 2D 1080x1350 Black & Gold PNG Share Card Generator
 * Features Thai Intl.Segmenter line wrapping, unicode-range font preloading,
 * pure-Canvas WS Shield + same-origin wordmark, and mandatory compliance stamps.
 */

import { WS_CONFIG } from './ws-config.js';
import { wsSfx } from './ws-sfx.js';

const CARD_W = 1080;
const CARD_H = 1350;
const SAMPLE_TH = 'Wealth Say ไม่ใช่คำแนะนำการลงทุน สถานการณ์สมมติ กขคง 0123456789 ฿+%';

const COMBINING_TH_RE = /^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/;
const ATTACH_PREV_RE = /^[.,%:;!?)}\]ฯๆ]+$/;
const ATTACH_NEXT_RE = /^[+\-$฿(\[{]+$/;

let cachedWordmarkPromise = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function resolveWordmarkUrl() {
  try {
    return new URL('../../brand/ws_wordmark.png', import.meta.url).href;
  } catch {
    return './assets/brand/ws_wordmark.png';
  }
}

async function ensureFontsLoaded() {
  if (typeof document === 'undefined' || !document.fonts) return;
  const specs = [
    ['900 92px "Kanit"', SAMPLE_TH],
    ['800 54px "Kanit"', SAMPLE_TH],
    ['700 36px "Kanit"', SAMPLE_TH],
    ['600 28px "IBM Plex Sans Thai"', SAMPLE_TH],
    ['500 24px "IBM Plex Sans Thai"', SAMPLE_TH],
    ['700 28px "Cinzel"', 'WEALTH SAY GLOBAL-6 INVESTMENT INSIGHTS'],
    ['700 28px "Noto Serif Thai"', SAMPLE_TH],
    ['600 28px "Noto Serif Thai"', SAMPLE_TH],
  ];
  try {
    await Promise.allSettled(specs.map(([font, sample]) => document.fonts.load(font, sample)));
    await document.fonts.ready;
  } catch {
    // Proceed cleanly even if font API partially rejects
  }
}

function loadWordmarkImage() {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  if (cachedWordmarkPromise) return cachedWordmarkPromise;

  cachedWordmarkPromise = new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    const timer = setTimeout(() => finish(null), 2500);
    img.onload = () => {
      clearTimeout(timer);
      finish(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    img.src = resolveWordmarkUrl();
  });

  return cachedWordmarkPromise;
}

function segmentWordsTh(text) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('th', { granularity: 'word' });
    return [...seg.segment(text)].map((s) => s.segment);
  }
  return text.split(/(\s+)/).filter(Boolean);
}

function segmentGraphemesTh(token) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
    return [...seg.segment(token)].map((s) => s.segment);
  }
  return Array.from(token);
}

/**
 * Post-pass token glue preventing orphan Thai tone marks/vowels and split punctuation/numbers.
 */
function glueTokens(rawTokens) {
  const pass1 = [];
  for (const tok of rawTokens) {
    if (!tok) continue;
    if (
      pass1.length > 0 &&
      !/^\s+$/.test(pass1[pass1.length - 1]) &&
      (COMBINING_TH_RE.test(tok) || ATTACH_PREV_RE.test(tok))
    ) {
      pass1[pass1.length - 1] += tok;
    } else {
      pass1.push(tok);
    }
  }

  const pass2 = [];
  for (let i = 0; i < pass1.length; i += 1) {
    const tok = pass1[i];
    if (
      ATTACH_NEXT_RE.test(tok) &&
      i + 1 < pass1.length &&
      !/^\s+$/.test(pass1[i + 1])
    ) {
      pass1[i + 1] = tok + pass1[i + 1];
    } else {
      pass2.push(tok);
    }
  }
  return pass2;
}

function clampWithEllipsis(ctx, line, maxWidth) {
  const ellipsis = '…';
  if (ctx.measureText(line).width <= maxWidth) return line;
  const clusters = segmentGraphemesTh(line.trimEnd());
  while (clusters.length > 0) {
    const candidate = `${clusters.join('').trimEnd()}${ellipsis}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      return candidate;
    }
    clusters.pop();
  }
  return ellipsis;
}

function wrapThaiText(ctx, text, maxWidth, maxLines = 3) {
  const clean = String(text ?? '').trim();
  if (!clean) return [];

  const paragraphs = clean.split(/\r?\n/);
  const lines = [];
  let truncated = false;

  for (const para of paragraphs) {
    const tokens = glueTokens(segmentWordsTh(para.trim()));
    let current = '';

    for (const token of tokens) {
      if (!current && /^\s+$/.test(token)) continue;
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current.trim()) {
        lines.push(current.trimEnd());
        if (lines.length >= maxLines) {
          truncated = true;
          break;
        }
        current = /^\s+$/.test(token) ? '' : token;
      } else {
        current = token;
      }

      // Handle single oversized token via grapheme-safe split
      while (ctx.measureText(current).width > maxWidth) {
        const clusters = segmentGraphemesTh(current);
        if (clusters.length <= 1) break;
        let splitIdx = 1;
        while (
          splitIdx < clusters.length &&
          ctx.measureText(clusters.slice(0, splitIdx + 1).join('')).width <= maxWidth
        ) {
          splitIdx += 1;
        }
        lines.push(clusters.slice(0, splitIdx).join(''));
        if (lines.length >= maxLines) {
          truncated = true;
          current = '';
          break;
        }
        current = clusters.slice(splitIdx).join('');
      }
      if (truncated) break;
    }

    if (truncated) break;
    if (current.trim()) {
      lines.push(current.trimEnd());
      if (lines.length >= maxLines) {
        if (paragraphs.indexOf(para) < paragraphs.length - 1) {
          truncated = true;
        }
        break;
      }
    }
  }

  if (truncated && lines.length > 0) {
    lines[lines.length - 1] = clampWithEllipsis(ctx, `${lines[lines.length - 1]}…`, maxWidth);
  }
  return lines.slice(0, maxLines);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCanvasEmblem(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 120;
  ctx.scale(scale, scale);

  const bgGrad = ctx.createRadialGradient(60, 38, 6, 60, 60, 62);
  bgGrad.addColorStop(0, '#1C1B18');
  bgGrad.addColorStop(0.6, '#141413');
  bgGrad.addColorStop(1, '#0A0A0B');

  const goldGrad = ctx.createLinearGradient(0, 0, 120, 120);
  goldGrad.addColorStop(0, '#F8E7B9');
  goldGrad.addColorStop(0.35, '#E8CA8C');
  goldGrad.addColorStop(0.68, '#D4AF6A');
  goldGrad.addColorStop(1, '#A8843F');

  // Disc
  ctx.beginPath();
  ctx.arc(60, 60, 56, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Concentric Gold Rings
  ctx.beginPath();
  ctx.arc(60, 60, 53.5, 0, Math.PI * 2);
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(60, 60, 47, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(212, 175, 106, 0.44)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Heraldic Shield
  ctx.beginPath();
  ctx.moveTo(60, 20);
  ctx.lineTo(92, 31.5);
  ctx.lineTo(92, 58.5);
  ctx.bezierCurveTo(92, 78.5, 77.5, 92.5, 60, 100);
  ctx.bezierCurveTo(42.5, 92.5, 28, 78.5, 28, 58.5);
  ctx.lineTo(28, 31.5);
  ctx.closePath();
  ctx.fillStyle = '#0E0D0C';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Vector W
  ctx.beginPath();
  ctx.moveTo(37.5, 46.5);
  ctx.lineTo(43.5, 71.5);
  ctx.lineTo(49.5, 53);
  ctx.lineTo(55.5, 71.5);
  ctx.lineTo(61.5, 46.5);
  ctx.strokeStyle = '#F1DCA7';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.stroke();

  // Vector S
  ctx.beginPath();
  ctx.moveTo(81.5, 51.2);
  ctx.bezierCurveTo(80.2, 46.8, 75.8, 45.6, 71.5, 46.2);
  ctx.bezierCurveTo(67.2, 46.8, 64.6, 49.6, 64.9, 53.1);
  ctx.bezierCurveTo(65.2, 56.9, 69.2, 58.1, 73.6, 59.3);
  ctx.bezierCurveTo(78.4, 60.6, 82, 62.4, 81.7, 67.1);
  ctx.bezierCurveTo(81.4, 71.1, 77.4, 73.2, 72.3, 73.2);
  ctx.bezierCurveTo(67.4, 73.2, 64.4, 70.6, 63.8, 67.2);
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

function resolveToneColor(tone) {
  if (tone === 'red' || tone === 'loss' || tone === 'down') return '#FF4D5E';
  if (tone === 'champagne' || tone === 'y') return '#F1DCA7';
  return '#D4AF6A';
}

function fitFontSize(ctx, text, maxWidth, family, weight, startPx, minPx) {
  let px = startPx;
  while (px > minPx) {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return px;
    px -= 4;
  }
  ctx.font = `${weight} ${minPx}px ${family}`;
  return minPx;
}

function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function buildSummaryCopyText(payload) {
  const p = payload || {};
  const lines = [
    `${WS_CONFIG.brand.lockup}`,
    p.title ? `${p.title}` : 'Wealth Say Interactive Result',
  ];
  if (p.heroStatLabel || p.heroStatValue) {
    lines.push(`${p.heroStatLabel || 'ผลลัพธ์'}: ${p.heroStatValue || '-'}`);
  }
  if (Array.isArray(p.metrics)) {
    for (const m of p.metrics.slice(0, 4)) {
      if (m && (m.label || m.value)) {
        lines.push(`• ${m.label || ''}: ${m.value || ''}`);
      }
    }
  }
  if (p.lessonLine) {
    lines.push(`บทเรียน: ${p.lessonLine}`);
  }
  const tags = [];
  if (p.isHypothetical !== false) tags.push(WS_CONFIG.brand.hypotheticalTag);
  tags.push(WS_CONFIG.brand.disclaimer);
  tags.push(p.dataDate || WS_CONFIG.brand.dataDateLabel);
  lines.push(tags.join(' · '));
  return lines.join('\n');
}

async function copyTextSafe(text, fallbackEl) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand && document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) return true;
  } catch {
    // Reveal selectable textarea fallback
  }

  if (fallbackEl) {
    fallbackEl.hidden = false;
    fallbackEl.value = text;
    fallbackEl.focus();
    fallbackEl.select();
  }
  return false;
}

/**
 * Render a genuine 1080x1350 Black & Gold PNG Share Card onto an offscreen Canvas 2D.
 */
export async function renderShareCardPng(payload = {}) {
  await ensureFontsLoaded();
  const wordmarkImg = await loadWordmarkImage();

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');

  // 1. Warm Obsidian Radial Vignette Background
  ctx.fillStyle = '#0A0A0B';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const bgGrad = ctx.createRadialGradient(CARD_W * 0.5, 180, 40, CARD_W * 0.5, CARD_H * 0.45, 980);
  bgGrad.addColorStop(0, '#221d14');
  bgGrad.addColorStop(0.52, '#0d0c0b');
  bgGrad.addColorStop(1, '#070707');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle deterministic film grain texture
  ctx.fillStyle = 'rgba(241, 220, 167, 0.024)';
  for (let i = 0; i < 420; i += 1) {
    const gx = (i * 197 + 43) % CARD_W;
    const gy = (i * 353 + 91) % CARD_H;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // 2. Crisp Flat Gold Double Frame (Outer 2px / Inner 1px)
  ctx.strokeStyle = 'rgba(212, 175, 106, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, CARD_W - 68, CARD_H - 68);

  ctx.strokeStyle = 'rgba(212, 175, 106, 0.34)';
  ctx.lineWidth = 1;
  ctx.strokeRect(44, 44, CARD_W - 88, CARD_H - 88);

  // Subtle Gold Corner Accents
  const corners = [
    [34, 34],
    [CARD_W - 34, 34],
    [34, CARD_H - 34],
    [CARD_W - 34, CARD_H - 34],
  ];
  ctx.fillStyle = '#F1DCA7';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Brand Header Strip (Emblem + Wordmark + Rank Badge)
  drawCanvasEmblem(ctx, 82, 74, 70);

  if (wordmarkImg) {
    const targetH = 34;
    const targetW = Math.round((wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * targetH);
    ctx.drawImage(wordmarkImg, 168, 92, targetW, targetH);
  } else {
    ctx.font = '700 32px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#F1DCA7';
    ctx.textBaseline = 'middle';
    ctx.fillText('WEALTH SAY', 168, 109);
  }

  const rankText = String(payload.rankBadge || 'Seedling · Wealth Lab').slice(0, 34);
  ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
  const rankW = Math.min(340, Math.max(150, Math.ceil(ctx.measureText(rankText).width) + 42));
  const rankX = CARD_W - 82 - rankW;
  drawRoundedRect(ctx, rankX, 85, rankW, 48, 24);
  ctx.fillStyle = '#1C1B18';
  ctx.fill();
  ctx.strokeStyle = '#A8843F';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#F1DCA7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clampWithEllipsis(ctx, rankText, rankW - 28), rankX + rankW / 2, 110);

  // Gold Hairline Divider
  const ruleGrad = ctx.createLinearGradient(82, 0, CARD_W - 82, 0);
  ruleGrad.addColorStop(0, 'rgba(212, 175, 106, 0)');
  ruleGrad.addColorStop(0.2, 'rgba(212, 175, 106, 0.85)');
  ruleGrad.addColorStop(0.5, '#F1DCA7');
  ruleGrad.addColorStop(0.8, 'rgba(212, 175, 106, 0.85)');
  ruleGrad.addColorStop(1, 'rgba(212, 175, 106, 0)');
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(82, 168, CARD_W - 164, 1.5);

  // 4. Editorial Kicker, Title & Subtitle
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const kicker = String(payload.kicker || 'WEALTH SAY · PLAYABLE WEALTH LAB').toUpperCase();
  ctx.font = '700 22px "Cinzel", Georgia, serif';
  ctx.fillStyle = '#D4AF6A';
  ctx.fillText(clampWithEllipsis(ctx, kicker, 910), 82, 224);

  const title = String(payload.title || 'สรุปผลจำลองวินัยการเงิน Wealth Say');
  ctx.font = '800 52px "Kanit", "IBM Plex Sans Thai", sans-serif';
  ctx.fillStyle = '#F5EFE3';
  const titleLines = wrapThaiText(ctx, title, 916, 2);
  let cursorY = 294;
  for (const line of titleLines) {
    ctx.fillText(line, 82, cursorY);
    cursorY += 70;
  }

  const subtitle = String(
    payload.subtitle || 'วางระบบกระแสเงินสดและคุมความเสี่ยงด้วยข้อมูลเชิงระบบ'
  );
  ctx.font = '500 26px "IBM Plex Sans Thai", sans-serif';
  ctx.fillStyle = '#D9D0BF';
  const subLines = wrapThaiText(ctx, subtitle, 916, 2);
  cursorY += 6;
  for (const line of subLines) {
    ctx.fillText(line, 82, cursorY);
    cursorY += 42;
  }

  // 5. Hero Stat Feature Card
  const heroBoxY = Math.max(450, cursorY + 14);
  const heroBoxH = 210;
  const heroToneColor = resolveToneColor(payload.heroTone || 'gold');

  drawRoundedRect(ctx, 82, heroBoxY, 916, heroBoxH, 16);
  ctx.fillStyle = '#141413';
  ctx.fill();
  ctx.strokeStyle = '#3A3326';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Accent top hairline inside Hero Box
  ctx.fillStyle = heroToneColor;
  ctx.fillRect(104, heroBoxY, 160, 4);

  const heroLabel = String(payload.heroStatLabel || 'มูลค่าพอร์ตจำลองสุทธิ');
  ctx.font = '600 25px "IBM Plex Sans Thai", sans-serif';
  ctx.fillStyle = '#A49A87';
  ctx.textAlign = 'center';
  ctx.fillText(clampWithEllipsis(ctx, heroLabel, 860), CARD_W / 2, heroBoxY + 56);

  const heroValue = String(payload.heroStatValue || '฿428,500');
  fitFontSize(ctx, heroValue, 840, '"Kanit", "IBM Plex Sans Thai", sans-serif', 900, 92, 52);
  ctx.fillStyle = heroToneColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(heroValue, CARD_W / 2, heroBoxY + 136);

  // 6. Metric Grid (Up to 4 Cards)
  ctx.textBaseline = 'alphabetic';
  const metrics = Array.isArray(payload.metrics) && payload.metrics.length > 0
    ? payload.metrics.slice(0, 4)
    : [
        { label: 'เงินสำรองฉุกเฉิน', value: '6.0 เดือน', tone: 'gold' },
        { label: 'Max Drawdown', value: '-14.2%', tone: 'red' },
        { label: 'Wealth IQ', value: '+80 IQ', tone: 'champagne' },
        { label: 'ความสม่ำเสมอ', value: '88/100', tone: 'gold' },
      ];

  const gridY = heroBoxY + heroBoxH + 20;
  const cols = metrics.length === 1 ? 1 : 2;
  const gapX = 20;
  const gapY = 16;
  const tileW = cols === 1 ? 916 : (916 - gapX) / 2;
  const tileH = 108;

  metrics.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = 82 + col * (tileW + gapX);
    const ty = gridY + row * (tileH + gapY);

    drawRoundedRect(ctx, tx, ty, tileW, tileH, 12);
    ctx.fillStyle = '#1C1B18';
    ctx.fill();
    ctx.strokeStyle = '#3A3326';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '500 22px "IBM Plex Sans Thai", sans-serif';
    ctx.fillStyle = '#A49A87';
    ctx.fillText(clampWithEllipsis(ctx, String(item.label || ''), tileW - 44), tx + 24, ty + 40);

    const valStr = String(item.value ?? '-');
    fitFontSize(ctx, valStr, tileW - 44, '"Kanit", "IBM Plex Sans Thai", sans-serif', 800, 35, 24);
    ctx.fillStyle = resolveToneColor(item.tone || 'gold');
    ctx.fillText(valStr, tx + 24, ty + 84);
  });

  // 7. Editorial Lesson Box
  const rowsUsed = Math.ceil(metrics.length / cols);
  const lessonY = gridY + rowsUsed * tileH + Math.max(0, rowsUsed - 1) * gapY + 20;
  const lessonMaxBottom = 1122;
  const lessonH = Math.max(138, Math.min(172, lessonMaxBottom - lessonY));

  drawRoundedRect(ctx, 82, lessonY, 916, lessonH, 14);
  ctx.fillStyle = '#141413';
  ctx.fill();
  ctx.strokeStyle = '#3A3326';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Left Gold Accent Bar
  ctx.fillStyle = '#D4AF6A';
  ctx.fillRect(82, lessonY + 18, 5, lessonH - 36);

  ctx.textAlign = 'left';
  ctx.font = '600 20px "IBM Plex Sans Thai", sans-serif';
  ctx.fillStyle = '#D4AF6A';
  ctx.fillText('บทเรียนเชิงระบบ · KEY TAKEAWAY', 112, lessonY + 38);

  const lessonLine = String(
    payload.lessonLine ||
      'วินัยการคุมความเสี่ยงและการอยู่รอดในวันที่ตลาดผันผวน สำคัญกว่าการคาดเดาทิศทางระยะสั้น'
  );
  ctx.font = '600 25px "Noto Serif Thai", "IBM Plex Sans Thai", serif';
  ctx.fillStyle = '#F5EFE3';
  const lessonLines = wrapThaiText(ctx, lessonLine, 856, lessonH >= 158 ? 3 : 2);
  let ly = lessonY + 78;
  for (const line of lessonLines) {
    ctx.fillText(line, 112, ly);
    ly += 38;
  }

  // 8. Mandatory Compliance Footer (Hypothetical Stamp + Disclaimer Pill + Date)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (payload.isHypothetical !== false) {
    const hypoText = WS_CONFIG.brand.hypotheticalTag;
    ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
    const hypoW = Math.ceil(ctx.measureText(hypoText).width) + 46;
    const hypoX = (CARD_W - hypoW) / 2;
    drawRoundedRect(ctx, hypoX, 1148, hypoW, 42, 21);
    ctx.fillStyle = 'rgba(241, 220, 167, 0.08)';
    ctx.fill();
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = '#F1DCA7';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#F1DCA7';
    ctx.fillText(hypoText, CARD_W / 2, 1170);
  }

  // Mandatory "ไม่ใช่คำแนะนำการลงทุน" Gold-Bordered Pill
  const discText = WS_CONFIG.brand.disclaimer;
  ctx.font = '700 26px "Noto Serif Thai", "IBM Plex Sans Thai", serif';
  const discW = Math.ceil(ctx.measureText(discText).width) + 64;
  const discX = (CARD_W - discW) / 2;
  drawRoundedRect(ctx, discX, 1204, discW, 50, 25);
  ctx.fillStyle = '#141413';
  ctx.fill();
  ctx.strokeStyle = '#D4AF6A';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#F1DCA7';
  ctx.fillText(discText, CARD_W / 2, 1230);

  // Brand & Data Timestamp Footer
  const dataDate = String(payload.dataDate || WS_CONFIG.brand.dataDateLabel);
  ctx.font = '500 20px "IBM Plex Sans Thai", sans-serif';
  ctx.fillStyle = '#A49A87';
  ctx.fillText(`${WS_CONFIG.brand.lockup} · ${dataDate}`, CARD_W / 2, 1282);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => resolve(b || dataUrlToBlob(dataUrl)), 'image/png');
    } else {
      resolve(dataUrlToBlob(dataUrl));
    }
  });

  return { dataUrl, blob, width: CARD_W, height: CARD_H };
}

export async function downloadShareCard(payload = {}, filename = 'wealth-say-share-card.png') {
  const result = await renderShareCardPng(payload);
  if (typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = result.dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  wsSfx.play('success');
  return result;
}

export async function openShareCardModal(payload = {}) {
  if (typeof document === 'undefined') return renderShareCardPng(payload);

  let modal = document.getElementById('ws-share-modal');
  if (!modal) {
    modal = document.createElement('section');
    modal.id = 'ws-share-modal';
    modal.className = 'ws-modal-shell';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'ตัวอย่างการ์ดแชร์ผล Wealth Say');
    document.body.appendChild(modal);
  }

  const summaryText = buildSummaryCopyText(payload);
  const safeTitle = escapeHtml(payload.title || 'การ์ดแชร์ผล Wealth Say');
  const fileName = String(payload.filename || 'wealth-say-share-card.png').replace(
    /[^a-zA-Z0-9._-]/g,
    '-'
  );

  modal.innerHTML = `
    <div class="ws-modal-head">
      <div>
        <span class="ws-kicker">SHARE CARD · 1080×1350 PNG</span>
        <h3 class="ws-h3">${safeTitle}</h3>
      </div>
      <button type="button" class="ws-close-btn" data-ws-close-share aria-label="ปิดหน้าต่างการ์ดแชร์">✕</button>
    </div>
    <div class="ws-modal-body ws-stack">
      <div class="ws-frame-double ws-share-preview-frame" data-ws-share-frame>
        <div class="ws-muted" style="padding:48px 16px;text-align:center;font-size:0.9rem;">กำลังสร้างการ์ด PNG 1080×1350…</div>
      </div>
      <div class="ws-row">
        <button type="button" class="ws-btn ws-btn-gold" data-ws-share-download>ดาวน์โหลด PNG (1080×1350)</button>
        <button type="button" class="ws-btn ws-btn-outline" data-ws-share-copy>คัดลอกสรุปผล</button>
      </div>
      <textarea class="ws-copy-fallback" data-ws-share-fallback readonly hidden aria-label="ข้อความสรุปผลสำหรับคัดลอก">${escapeHtml(summaryText)}</textarea>
      <div class="ws-row">
        ${payload.isHypothetical !== false ? `<span class="ws-badge ws-badge-hypo">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>` : ''}
        <span class="ws-badge ws-badge-disc">${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
        <span class="ws-muted" style="font-size:0.8rem;">${escapeHtml(payload.dataDate || WS_CONFIG.brand.dataDateLabel)}</span>
      </div>
    </div>
  `;

  const renderSeq = String((Number(modal.dataset.renderSeq || '0') || 0) + 1);
  modal.dataset.renderSeq = renderSeq;

  const frameEl = modal.querySelector('[data-ws-share-frame]');
  const closeBtn = modal.querySelector('[data-ws-close-share]');
  const dlBtn = modal.querySelector('[data-ws-share-download]');
  const copyBtn = modal.querySelector('[data-ws-share-copy]');
  const fallbackEl = modal.querySelector('[data-ws-share-fallback]');

  const renderPromise = renderShareCardPng(payload);

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('ws:close-layers'));
      modal.classList.remove('is-open');
    });
  }

  if (dlBtn) {
    dlBtn.addEventListener('click', async () => {
      const result = await renderPromise;
      const a = document.createElement('a');
      a.href = result.dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      wsSfx.play('success');
      window.dispatchEvent(
        new CustomEvent('ws:toast', { detail: { msg: 'ดาวน์โหลดการ์ด PNG 1080×1350 แล้ว', tone: 'gold' } })
      );
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const copied = await copyTextSafe(summaryText, fallbackEl);
      wsSfx.play('pop');
      window.dispatchEvent(
        new CustomEvent('ws:toast', {
          detail: {
            msg: copied
              ? 'คัดลอกสรุปผลสำหรับแชร์แล้ว'
              : 'เปิดช่องข้อความให้เลือกคัดลอกด้วยตนเองแล้ว',
            tone: 'gold',
          },
        })
      );
    });
  }

  wsSfx.play('whoosh');
  window.dispatchEvent(new CustomEvent('ws:open-layer', { detail: { id: 'ws-share-modal' } }));
  if (!modal.classList.contains('is-open')) {
    modal.classList.add('is-open');
  }

  const result = await renderPromise;
  if (frameEl && modal.dataset.renderSeq === renderSeq) {
    frameEl.innerHTML = `<img class="ws-share-preview-img" src="${result.dataUrl}" width="1080" height="1350" alt="การ์ดสรุปผล Wealth Say 1080x1350" />`;
  }
  return result;
}

export const wsShareCard = {
  renderShareCardPng,
  downloadShareCard,
  openShareCardModal,
};
