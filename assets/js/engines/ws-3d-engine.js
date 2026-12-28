/**
 * Wealth Say — Zero-Dependency Procedural Canvas 3D Global-6 Market Orrery
 * Real 3D icosahedron shading, tilted gyroscope rings, pointer drag-to-orbit with inertia,
 * hover parallax, ray-picking hit spheres, named camera vantages, keyboard orbit,
 * offscreen/hidden-tab pause, prefers-reduced-motion support, and live Dark/Light relighting.
 */

import { WS_CONFIG } from '../core/ws-config.js';
import { wsSfx } from '../core/ws-sfx.js';
import { wsLiveMarket } from '../core/ws-live-market.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// Build unit icosahedron vertices & triangle faces (12 verts, 20 faces)
function createIcosahedron(radius = 0.72) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const rawVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ];
  const verts = rawVerts.map(([x, y, z]) => {
    const len = Math.hypot(x, y, z) || 1;
    return [x / len * radius, y / len * radius, z / len * radius];
  });
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { verts, faces };
}

function rotatePoint([x, y, z], yaw, pitch) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y * cp - z1 * sp;
  const z2 = y * sp + z1 * cp;
  return [x1, y2, z2];
}

function tiltRingPoint(angle, radius, tiltX, tiltZ) {
  const x0 = Math.cos(angle) * radius;
  const y0 = 0;
  const z0 = Math.sin(angle) * radius;
  // Tilt around X
  const cx = Math.cos(tiltX);
  const sx = Math.sin(tiltX);
  const y1 = y0 * cx - z0 * sx;
  const z1 = y0 * sx + z0 * cx;
  // Tilt around Z
  const cz = Math.cos(tiltZ);
  const sz = Math.sin(tiltZ);
  const x2 = x0 * cz - y1 * sz;
  const y2 = x0 * sz + y1 * cz;
  return [x2, y2, z1];
}

function hexToRgbTuple(hex) {
  const c = hex.replace('#', '');
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ];
}

function mixRgb(a, b, t) {
  const u = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

function rgbStr(rgb, alpha = 1) {
  return alpha >= 1
    ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`
    : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
}

function getStudioPalette(theme) {
  if (theme === 'light') {
    return {
      isLight: true,
      haloInner: 'rgba(184,142,63,0.16)',
      haloOuter: 'rgba(248,244,236,0)',
      coreDark: hexToRgbTuple('#6B4D18'),
      coreMid: hexToRgbTuple('#9A7328'),
      coreBright: hexToRgbTuple('#E5C27A'),
      coreEdge: 'rgba(107,77,24,0.46)',
      ringBack: 'rgba(154,115,40,0.2)',
      ringFront: 'rgba(154,115,40,0.58)',
      tether: 'rgba(154,115,40,0.34)',
      goldUp: hexToRgbTuple('#9A7328'),
      goldUpHi: hexToRgbTuple('#F1DCA7'),
      redDown: hexToRgbTuple('#C92A3E'),
      redDownHi: hexToRgbTuple('#F5EFE3'),
      labelBg: 'rgba(255,253,248,0.9)',
      labelBgActive: '#9A7328',
      labelInk: '#171512',
      labelInkActive: '#FFFDF8',
      labelBorder: 'rgba(154,115,40,0.44)',
      emblemInk: '#FFFDF8',
      focusRing: 'rgba(154,115,40,0.7)',
    };
  }
  return {
    isLight: false,
    haloInner: 'rgba(212,175,106,0.18)',
    haloOuter: 'rgba(10,10,11,0)',
    coreDark: hexToRgbTuple('#2D2518'),
    coreMid: hexToRgbTuple('#A8843F'),
    coreBright: hexToRgbTuple('#F1DCA7'),
    coreEdge: 'rgba(241,220,167,0.4)',
    ringBack: 'rgba(212,175,106,0.14)',
    ringFront: 'rgba(241,220,167,0.52)',
    tether: 'rgba(212,175,106,0.28)',
    goldUp: hexToRgbTuple('#D4AF6A'),
    goldUpHi: hexToRgbTuple('#F1DCA7'),
    redDown: hexToRgbTuple('#FF4D5E'),
    redDownHi: hexToRgbTuple('#F5EFE3'),
    labelBg: 'rgba(20,20,19,0.88)',
    labelBgActive: '#D4AF6A',
    labelInk: '#F5EFE3',
    labelInkActive: '#0A0A0B',
    labelBorder: 'rgba(212,175,106,0.4)',
    emblemInk: '#0A0A0B',
    focusRing: 'rgba(241,220,167,0.82)',
  };
}

function buildGlobal6Nodes(tickers = wsLiveMarket.getLiveMarketSnapshot().tickers) {
  const sourceTickers = Array.isArray(tickers) && tickers.length > 0 ? tickers : WS_CONFIG.tickers;
  const tickerById = new Map(sourceTickers.map((t) => [t.id, t]));
  const specs = [
    { cat: 'us', tickerId: 'sp500', short: 'US', radius: 1.92, tiltX: 0.42, tiltZ: 0.14, phase: 0.35, speed: 0.16, href: './newsroom.html' },
    { cat: 'ai', tickerId: 'nvda', short: 'AI', radius: 1.62, tiltX: -0.52, tiltZ: 0.34, phase: 1.55, speed: 0.21, href: './newsroom.html?slug=jensen-huang-11-day-comeback#ws-article-reader' },
    { cat: 'gold', tickerId: 'xauusd', short: 'GOLD', radius: 1.92, tiltX: 0.42, tiltZ: 0.14, phase: 2.55, speed: 0.16, href: './newsroom.html?slug=gold-regime-real-yields#ws-article-reader' },
    { cat: 'china', tickerId: 'hsi', short: 'CN', radius: 2.18, tiltX: 0.18, tiltZ: -0.36, phase: 3.65, speed: 0.13, href: './newsroom.html?slug=china-ai-energy-repricing#ws-article-reader' },
    { cat: 'oil', tickerId: 'brent', short: 'OIL', radius: 1.62, tiltX: -0.52, tiltZ: 0.34, phase: 4.7, speed: 0.21, href: './newsroom.html' },
    { cat: 'crypto', tickerId: 'btc', short: 'BTC', radius: 2.18, tiltX: 0.18, tiltZ: -0.36, phase: 5.75, speed: 0.13, href: './crisis.html' },
  ];

  return specs.map((sp) => {
    const t = tickerById.get(sp.tickerId) || sourceTickers[0];
    const meta = WS_CONFIG.global6Meta[sp.cat] || { labelTh: sp.short, shortEn: sp.short };
    return {
      ...sp,
      symbol: t.symbol,
      valueText: t.valueText,
      changeText: t.changeText,
      tone: t.tone === 'down' ? 'down' : 'up',
      note: t.thGoldBar || t.note || '',
      labelTh: meta.labelTh,
    };
  });
}

const RINGS = [
  { radius: 1.62, tiltX: -0.52, tiltZ: 0.34, segs: 52 },
  { radius: 1.92, tiltX: 0.42, tiltZ: 0.14, segs: 56 },
  { radius: 2.18, tiltX: 0.18, tiltZ: -0.36, segs: 60 },
];

export function mountGlobal6Orrery(containerEl, options = {}) {
  if (!containerEl || typeof document === 'undefined') return null;

  const nodes = buildGlobal6Nodes();
  const icosa = createIcosahedron(0.68);
  const reducedMotionQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  let isReducedMotion = Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  let activeTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  let palette = getStudioPalette(activeTheme);

  let selectedCat = 'gold';
  let autoRotate = !isReducedMotion && options.autoRotate !== false;
  let activeVantage = 'overview';

  let yaw = -0.35;
  let pitch = 0.28;
  let velYaw = 0;
  let velPitch = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let orbitClock = 0;

  let flight = null;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragMoved = false;

  let inViewport = true;
  let pageVisible = !document.hidden;
  let rafId = 0;
  let lastTs = 0;
  let destroyed = false;

  let viewW = 360;
  let viewH = 260;
  let hitTargets = [];

  containerEl.innerHTML = `
    <div class="ws-3d-viewport" tabindex="0" role="application" aria-label="แบบจำลอง 3 มิติ Global-6 Market Orrery ลากเพื่อหมุน หรือใช้ปุ่มลูกศรและ Space เพื่อหยุด/เล่น">
      <canvas id="ws-3d-canvas" width="360" height="260"></canvas>
      <span class="ws-3d-hint">ลากหมุน 3D · คลิกจุดตลาด</span>
      <div class="ws-3d-vantages" role="group" aria-label="มุมกล้อง 3 มิติ">
        <button type="button" class="ws-3d-vantage-btn is-active" data-vantage="overview">Overview</button>
        <button type="button" class="ws-3d-vantage-btn" data-vantage="gold">Gold</button>
        <button type="button" class="ws-3d-vantage-btn" data-vantage="ai">AI</button>
        <button type="button" class="ws-3d-vantage-btn" data-vantage="reset" aria-label="รีเซ็ตมุมกล้อง 3 มิติ">Reset</button>
      </div>
    </div>
    <div class="ws-3d-pills" role="group" aria-label="เลือกโฟกัสตลาด Global-6">
      ${nodes
        .map(
          (n) =>
            `<button type="button" class="ws-3d-pill${n.tone === 'down' ? ' is-down' : ''}${n.cat === selectedCat ? ' is-active' : ''}" data-node-cat="${escapeHtml(n.cat)}" aria-pressed="${String(n.cat === selectedCat)}">${escapeHtml(n.short)}</button>`
        )
        .join('')}
    </div>
    <div id="ws-3d-readout" class="ws-3d-readout" aria-live="polite"></div>
  `;

  const viewportEl = containerEl.querySelector('.ws-3d-viewport');
  const canvas = containerEl.querySelector('#ws-3d-canvas');
  const readoutEl = containerEl.querySelector('#ws-3d-readout');
  const ctx = canvas ? canvas.getContext('2d') : null;

  function renderReadout() {
    if (!readoutEl) return;
    const node = nodes.find((n) => n.cat === selectedCat) || nodes[0];
    const deltaClass = node.tone === 'down' ? 'ws-down' : 'ws-up';
    readoutEl.innerHTML = `
      <div class="ws-3d-readout-main">
        <div class="ws-3d-readout-title">
          <span>${escapeHtml(node.symbol)}</span>
          <span class="ws-3d-readout-val">${escapeHtml(node.valueText)}</span>
        </div>
        <div class="ws-3d-readout-note">${escapeHtml(node.labelTh)} · ${escapeHtml(node.note)}</div>
      </div>
      <div class="ws-3d-readout-delta ${deltaClass}">${escapeHtml(node.changeText)}</div>
    `;

    containerEl.querySelectorAll('[data-node-cat]').forEach((btn) => {
      const active = btn.getAttribute('data-node-cat') === selectedCat;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    containerEl.querySelectorAll('[data-vantage]').forEach((btn) => {
      const v = btn.getAttribute('data-vantage');
      btn.classList.toggle('is-active', v === activeVantage);
    });
  }

  function resizeCanvas() {
    if (!canvas || !viewportEl) return;
    const rect = viewportEl.getBoundingClientRect();
    viewW = Math.max(220, Math.round(rect.width));
    viewH = Math.max(180, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    drawScene(performance.now());
  }

  function project([x, y, z]) {
    const camDist = 5.4;
    const fov = Math.min(viewW, viewH) * 1.18;
    const denom = Math.max(0.6, camDist - z);
    const scale = fov / denom;
    return {
      sx: viewW * 0.5 + x * scale,
      sy: viewH * 0.51 - y * scale,
      z,
      scale,
    };
  }

  function startFlight(targetYaw, targetPitch, durMs = 560) {
    if (isReducedMotion) {
      yaw = targetYaw;
      pitch = clamp(targetPitch, -1.05, 1.05);
      velYaw = 0;
      velPitch = 0;
      flight = null;
      drawScene(performance.now());
      return;
    }
    flight = {
      startYaw: yaw,
      startPitch: pitch,
      targetYaw,
      targetPitch: clamp(targetPitch, -1.05, 1.05),
      startTs: performance.now(),
      durMs,
    };
    velYaw = 0;
    velPitch = 0;
    ensureLoop();
  }

  function focusNode(cat, opts = {}) {
    const node = nodes.find((n) => n.cat === cat);
    if (!node) return;
    selectedCat = node.cat;
    activeVantage = cat === 'gold' || cat === 'ai' ? cat : 'overview';
    renderReadout();

    const angle = node.phase + orbitClock * node.speed;
    const [wx, wy, wz] = tiltRingPoint(angle, node.radius, node.tiltX, node.tiltZ);
    const targetYaw = -Math.atan2(wx, wz);
    const horiz = Math.hypot(wx, wz);
    const targetPitch = clamp(Math.atan2(wy, Math.max(0.2, horiz)) * 0.65 + 0.14, -0.78, 0.78);
    if (!opts.silent) wsSfx.play('click');
    startFlight(targetYaw, targetPitch, 560);
  }

  function setVantage(name) {
    activeVantage = name;
    if (name === 'gold') {
      focusNode('gold');
      return;
    }
    if (name === 'ai') {
      focusNode('ai');
      return;
    }
    if (name === 'reset') {
      activeVantage = 'overview';
      selectedCat = 'gold';
      autoRotate = !isReducedMotion;
      renderReadout();
      wsSfx.play('pop');
      startFlight(-0.35, 0.28, 520);
      return;
    }
    renderReadout();
    wsSfx.play('click');
    startFlight(-0.35, 0.28, 520);
  }

  function drawScene(nowTs) {
    if (!ctx || destroyed) return;
    ctx.clearRect(0, 0, viewW, viewH);

    // Subtle studio halo behind the golden core
    const halo = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.51,
      8,
      viewW * 0.5,
      viewH * 0.51,
      Math.min(viewW, viewH) * 0.46
    );
    halo.addColorStop(0, palette.haloInner);
    halo.addColorStop(1, palette.haloOuter);
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, viewW, viewH);

    const effYaw = yaw + parallaxX;
    const effPitch = clamp(pitch + parallaxY, -1.08, 1.08);
    const keyLight = [0.52, 0.62, 0.58];
    const rimLight = [-0.68, -0.25, 0.69];

    // 1. Pre-compute orbit rings split into back (z < 0) and front (z >= 0) segments
    const ringBackSegs = [];
    const ringFrontSegs = [];
    for (const r of RINGS) {
      let prev = null;
      for (let i = 0; i <= r.segs; i += 1) {
        const a = (i / r.segs) * Math.PI * 2;
        const p3 = rotatePoint(tiltRingPoint(a, r.radius, r.tiltX, r.tiltZ), effYaw, effPitch);
        const pp = project(p3);
        if (prev) {
          const avgZ = (prev.z + pp.z) * 0.5;
          const seg = { x1: prev.sx, y1: prev.sy, x2: pp.sx, y2: pp.sy, z: avgZ };
          if (avgZ < 0) ringBackSegs.push(seg);
          else ringFrontSegs.push(seg);
        }
        prev = pp;
      }
    }

    ctx.lineWidth = 1.1;
    ctx.strokeStyle = palette.ringBack;
    ctx.beginPath();
    for (const s of ringBackSegs) {
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    }
    ctx.stroke();

    // 2. Compute 6 Global-6 satellites & split back/front around core
    const projectedNodes = nodes.map((n) => {
      const a = n.phase + orbitClock * n.speed;
      const world = tiltRingPoint(a, n.radius, n.tiltX, n.tiltZ);
      const rot = rotatePoint(world, effYaw, effPitch);
      const pr = project(rot);
      return { node: n, pr, z: rot[2] };
    });

    const drawNode = ({ node, pr }) => {
      const isSelected = node.cat === selectedCat;
      const orbR = clamp(pr.scale * (isSelected ? 0.165 : 0.125), 7, 17);
      const baseRgb = node.tone === 'down' ? palette.redDown : palette.goldUp;
      const hiRgb = node.tone === 'down' ? palette.redDownHi : palette.goldUpHi;

      // Tether to center core
      const centerPr = project([0, 0, 0]);
      ctx.strokeStyle = isSelected ? palette.focusRing : palette.tether;
      ctx.lineWidth = isSelected ? 1.35 : 0.85;
      ctx.beginPath();
      ctx.moveTo(centerPr.sx, centerPr.sy);
      ctx.lineTo(pr.sx, pr.sy);
      ctx.stroke();

      // Active pulse halo
      if (isSelected) {
        const pulse = isReducedMotion ? 1.45 : 1.4 + Math.sin(nowTs * 0.0045) * 0.24;
        ctx.strokeStyle = node.tone === 'down' ? 'rgba(255,77,94,0.48)' : palette.focusRing;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, orbR * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shaded 3D satellite sphere
      const sg = ctx.createRadialGradient(
        pr.sx - orbR * 0.34,
        pr.sy - orbR * 0.34,
        orbR * 0.12,
        pr.sx,
        pr.sy,
        orbR
      );
      sg.addColorStop(0, rgbStr(hiRgb));
      sg.addColorStop(0.55, rgbStr(baseRgb));
      sg.addColorStop(1, rgbStr(mixRgb(baseRgb, [10, 10, 11], palette.isLight ? 0.35 : 0.6)));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, orbR, 0, Math.PI * 2);
      ctx.fill();

      // Pill label positioned cleanly beside sphere
      const lx = pr.sx;
      const ly = pr.sy - orbR - 11;
      ctx.font = `${isSelected ? 700 : 600} 10px "Cinzel", "Kanit", sans-serif`;
      const tw = ctx.measureText(node.short).width;
      const pw = tw + 12;
      const ph = 16;
      const px = clamp(lx - pw * 0.5, 4, viewW - pw - 4);
      const py = clamp(ly - ph * 0.5, 4, viewH - ph - 4);

      ctx.fillStyle = isSelected ? palette.labelBgActive : palette.labelBg;
      ctx.strokeStyle = isSelected ? palette.labelBgActive : palette.labelBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(px, py, pw, ph, 8);
      } else {
        ctx.rect(px, py, pw, ph);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSelected ? palette.labelInkActive : palette.labelInk;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.short, px + pw * 0.5, py + ph * 0.5 + 0.5);
    };

    const backNodes = projectedNodes.filter((p) => p.z < 0).sort((a, b) => a.z - b.z);
    const frontNodes = projectedNodes.filter((p) => p.z >= 0).sort((a, b) => a.z - b.z);

    backNodes.forEach(drawNode);

    // 3. Render 3D faceted golden icosahedron core
    const rotVerts = icosa.verts.map((v) => rotatePoint(v, effYaw * 1.15, effPitch * 0.9 + 0.12));
    const coreFaces = [];
    for (const [i0, i1, i2] of icosa.faces) {
      const a = rotVerts[i0];
      const b = rotVerts[i1];
      const c = rotVerts[i2];
      // Edge vectors & outward normal
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nx = e1[1] * e2[2] - e1[2] * e2[1];
      const ny = e1[2] * e2[0] - e1[0] * e2[2];
      const nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nLen = Math.hypot(nx, ny, nz) || 1;
      const n = [nx / nLen, ny / nLen, nz / nLen];
      // Backface culling (camera sits on +Z)
      if (n[2] <= -0.02) continue;

      const avgZ = (a[2] + b[2] + c[2]) / 3;
      const diff = Math.max(0, n[0] * keyLight[0] + n[1] * keyLight[1] + n[2] * keyLight[2]);
      const rim = Math.max(0, n[0] * rimLight[0] + n[1] * rimLight[1] + n[2] * rimLight[2]);
      const shade = clamp(0.18 + diff * 0.72 + rim * 0.25, 0, 1);

      const col =
        shade < 0.5
          ? mixRgb(palette.coreDark, palette.coreMid, shade * 2)
          : mixRgb(palette.coreMid, palette.coreBright, (shade - 0.5) * 2);

      coreFaces.push({
        pts: [project(a), project(b), project(c)],
        avgZ,
        col,
      });
    }

    coreFaces.sort((f1, f2) => f1.avgZ - f2.avgZ);
    for (const f of coreFaces) {
      ctx.beginPath();
      ctx.moveTo(f.pts[0].sx, f.pts[0].sy);
      ctx.lineTo(f.pts[1].sx, f.pts[1].sy);
      ctx.lineTo(f.pts[2].sx, f.pts[2].sy);
      ctx.closePath();
      ctx.fillStyle = rgbStr(f.col);
      ctx.fill();
      ctx.strokeStyle = palette.coreEdge;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }

    // Center monogram on core face
    const cCenter = project([0, 0, 0]);
    ctx.font = '800 11px "Cinzel", Georgia, serif';
    ctx.fillStyle = palette.emblemInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WS', cCenter.sx, cCenter.sy + 0.5);

    // 4. Front gyroscope ring arcs
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = palette.ringFront;
    ctx.beginPath();
    for (const s of ringFrontSegs) {
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    }
    ctx.stroke();

    // 5. Front orbiting nodes
    frontNodes.forEach(drawNode);

    // Cache ray-pick hit targets (frontmost first)
    hitTargets = [...projectedNodes]
      .sort((a, b) => b.z - a.z)
      .map(({ node, pr }) => ({
        cat: node.cat,
        sx: pr.sx,
        sy: pr.sy,
        r: Math.max(22, pr.scale * 0.22),
      }));
  }

  function stepFrame(ts) {
    rafId = 0;
    if (destroyed || !inViewport || !pageVisible) return;

    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;

    if (flight) {
      const p = clamp((ts - flight.startTs) / flight.durMs, 0, 1);
      const e = easeInOutCubic(p);
      yaw = lerpAngle(flight.startYaw, flight.targetYaw, e);
      pitch = flight.startPitch + (flight.targetPitch - flight.startPitch) * e;
      if (p >= 1) flight = null;
    } else if (!isDragging) {
      yaw += velYaw;
      pitch = clamp(pitch + velPitch, -1.05, 1.05);
      velYaw *= 0.92;
      velPitch *= 0.92;
      if (Math.abs(velYaw) < 0.0001) velYaw = 0;
      if (Math.abs(velPitch) < 0.0001) velPitch = 0;
      if (autoRotate && !isReducedMotion) {
        yaw += dt * 0.19;
        orbitClock += dt;
      }
    }

    drawScene(ts);

    const needsNext =
      Boolean(flight) ||
      isDragging ||
      (autoRotate && !isReducedMotion) ||
      Math.abs(velYaw) > 0.0001 ||
      Math.abs(velPitch) > 0.0001;
    if (needsNext) {
      rafId = window.requestAnimationFrame(stepFrame);
    }
  }

  function ensureLoop() {
    if (destroyed || !inViewport || !pageVisible || rafId) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(stepFrame);
  }

  // Pointer orbit + ray-picking
  const onPointerDown = (ev) => {
    if (!canvas) return;
    isDragging = true;
    dragMoved = false;
    flight = null;
    dragStartX = ev.clientX;
    dragStartY = ev.clientY;
    lastPointerX = ev.clientX;
    lastPointerY = ev.clientY;
    velYaw = 0;
    velPitch = 0;
    canvas.classList.add('is-dragging');
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture
    }
    ensureLoop();
  };

  const onPointerMove = (ev) => {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (isDragging) {
      const dx = ev.clientX - lastPointerX;
      const dy = ev.clientY - lastPointerY;
      if (Math.hypot(ev.clientX - dragStartX, ev.clientY - dragStartY) > 5) {
        dragMoved = true;
      }
      const dYaw = dx * 0.009;
      const dPitch = dy * 0.007;
      yaw += dYaw;
      pitch = clamp(pitch + dPitch, -1.05, 1.05);
      velYaw = dYaw * 0.65;
      velPitch = dPitch * 0.65;
      lastPointerX = ev.clientX;
      lastPointerY = ev.clientY;
      drawScene(performance.now());
      return;
    }

    if (!isReducedMotion && rect.width > 0 && rect.height > 0) {
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
      parallaxX = clamp(nx * 0.08, -0.08, 0.08);
      parallaxY = clamp(ny * 0.06, -0.06, 0.06);
      if (!rafId) drawScene(performance.now());
    }
  };

  const onPointerUp = (ev) => {
    if (!canvas) return;
    if (isDragging && !dragMoved) {
      const rect = canvas.getBoundingClientRect();
      const lx = ev.clientX - rect.left;
      const ly = ev.clientY - rect.top;
      const hit = hitTargets.find((t) => Math.hypot(lx - t.sx, ly - t.sy) <= t.r);
      if (hit) {
        focusNode(hit.cat);
      }
    }
    isDragging = false;
    canvas.classList.remove('is-dragging');
    try {
      canvas.releasePointerCapture(ev.pointerId);
    } catch {
      // Ignore synthetic events
    }
    ensureLoop();
  };

  const onPointerLeave = () => {
    parallaxX = 0;
    parallaxY = 0;
    if (!rafId) drawScene(performance.now());
  };

  const onKeyDown = (ev) => {
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      yaw -= 0.16;
      drawScene(performance.now());
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      yaw += 0.16;
      drawScene(performance.now());
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      pitch = clamp(pitch - 0.12, -1.05, 1.05);
      drawScene(performance.now());
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      pitch = clamp(pitch + 0.12, -1.05, 1.05);
      drawScene(performance.now());
    } else if (ev.key === ' ') {
      ev.preventDefault();
      autoRotate = !autoRotate;
      ensureLoop();
    }
  };

  const onThemeChange = (ev) => {
    activeTheme = (ev && ev.detail && ev.detail.theme) === 'light'
      ? 'light'
      : document.documentElement.dataset.theme === 'light'
        ? 'light'
        : 'dark';
    palette = getStudioPalette(activeTheme);
    drawScene(performance.now());
  };

  const onVisibilityChange = () => {
    pageVisible = !document.hidden;
    if (pageVisible) ensureLoop();
  };

  const onReducedMotionChange = (ev) => {
    isReducedMotion = Boolean(ev.matches);
    if (isReducedMotion) {
      autoRotate = false;
      flight = null;
      parallaxX = 0;
      parallaxY = 0;
    } else {
      autoRotate = true;
      ensureLoop();
    }
    drawScene(performance.now());
  };

  if (canvas) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
  }
  if (viewportEl) {
    viewportEl.addEventListener('keydown', onKeyDown);
  }

  containerEl.querySelectorAll('[data-node-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-node-cat');
      if (cat) focusNode(cat);
    });
  });

  containerEl.querySelectorAll('[data-vantage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-vantage');
      if (name) setVantage(name);
    });
  });

  window.addEventListener('ws:theme-change', onThemeChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);
  }

  const resizeObserver =
    typeof ResizeObserver === 'function' && viewportEl
      ? new ResizeObserver(() => resizeCanvas())
      : null;
  if (resizeObserver && viewportEl) {
    resizeObserver.observe(viewportEl);
  }

  const intersectObserver =
    typeof IntersectionObserver === 'function' && viewportEl
      ? new IntersectionObserver(
          (entries) => {
            inViewport = entries.some((e) => e.isIntersecting);
            if (inViewport) ensureLoop();
          },
          { threshold: 0.05 }
        )
      : null;
  if (intersectObserver && viewportEl) {
    intersectObserver.observe(viewportEl);
  }

  const unsubLive = wsLiveMarket.subscribeLiveMarket((snap) => {
    if (destroyed || !snap || !Array.isArray(snap.tickers)) return;
    const byId = new Map(snap.tickers.map((t) => [t.id, t]));
    for (const node of nodes) {
      const t = byId.get(node.tickerId);
      if (!t) continue;
      node.symbol = t.symbol;
      node.valueText = t.valueText;
      node.changeText = t.changeText;
      node.tone = t.tone === 'down' ? 'down' : 'up';
      node.note = t.thGoldBar || t.note || '';
      const pillBtn = containerEl.querySelector(`[data-node-cat="${node.cat}"]`);
      if (pillBtn) {
        pillBtn.classList.toggle('is-down', node.tone === 'down');
      }
    }
    renderReadout();
    drawScene(performance.now());
  });

  renderReadout();
  resizeCanvas();
  ensureLoop();

  return {
    focusNode,
    setVantage,
    resetView: () => setVantage('reset'),
    toggleAutoRotate: () => {
      autoRotate = !autoRotate;
      if (autoRotate) ensureLoop();
      return autoRotate;
    },
    getTelemetry: () => ({
      selectedCat,
      activeVantage,
      yaw: Number(yaw.toFixed(3)),
      pitch: Number(pitch.toFixed(3)),
      theme: activeTheme,
      autoRotate,
    }),
    destroy: () => {
      destroyed = true;
      if (typeof unsubLive === 'function') unsubLive();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectObserver) intersectObserver.disconnect();
      window.removeEventListener('ws:theme-change', onThemeChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (reducedMotionQuery && typeof reducedMotionQuery.removeEventListener === 'function') {
        reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
      }
      if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerLeave);
      }
      if (viewportEl) {
        viewportEl.removeEventListener('keydown', onKeyDown);
      }
    },
  };
}
