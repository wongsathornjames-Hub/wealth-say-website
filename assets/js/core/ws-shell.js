/**
 * Wealth Say — Shared App Shell (Header, Persistent Retention HUD, Global-6 Ticker,
 * Cart Drawer, Profile/Reset Modal, Lead Modal, Share Modal Bridge, Toast & Footer)
 */

import { WS_CONFIG, fmtTHB } from './ws-config.js';
import { wsStorage } from './ws-storage.js';
import { wsSfx } from './ws-sfx.js';
import { init3dCardTilt } from './ws-3d-tilt.js';
import { wsLiveMarket } from './ws-live-market.js';

const LAYER_IDS = ['ws-cart-drawer', 'ws-modal', 'ws-lead-modal', 'ws-share-modal'];
const ORDER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let shellInitialized = false;
let currentActiveNav = 'home';
let currentShowTicker = true;
let activeLayerId = null;
let lastFocusedElement = null;
let latestOrderReceipt = null;
let unsubscribeStorage = null;
let unsubscribeLive = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function generateOrderCode() {
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    const idx = Math.floor(Math.random() * ORDER_ALPHABET.length);
    suffix += ORDER_ALPHABET[idx];
  }
  return `WS-2026-${suffix}`;
}

async function copyTextWithFallback(text, fallbackTextarea) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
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
    // Reveal inline selectable fallback
  }

  if (fallbackTextarea) {
    fallbackTextarea.hidden = false;
    fallbackTextarea.value = text;
    fallbackTextarea.focus();
    fallbackTextarea.select();
  }
  return false;
}

function findSku(skuId) {
  return WS_CONFIG.playbookSkus.find((s) => s.id === skuId) || null;
}

function getOrCreateElement(id, tagName, parent, className = '') {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement(tagName);
    el.id = id;
    if (className) el.className = className;
    parent.appendChild(el);
  } else if (className) {
    for (const cls of className.split(' ').filter(Boolean)) {
      el.classList.add(cls);
    }
  }
  return el;
}

/* ==========================================================================
   Unified Overlay & Modal / Drawer Layer Manager
   ========================================================================== */
function openLayer(id) {
  if (!LAYER_IDS.includes(id)) return;
  const target = document.getElementById(id);
  const overlay = document.getElementById('ws-overlay');
  if (!target) return;

  if (!activeLayerId && document.activeElement instanceof HTMLElement) {
    lastFocusedElement = document.activeElement;
  }

  for (const lid of LAYER_IDS) {
    if (lid !== id) {
      const other = document.getElementById(lid);
      if (other) {
        other.classList.remove('is-open');
        other.setAttribute('aria-hidden', 'true');
      }
    }
  }

  target.classList.add('is-open');
  target.setAttribute('aria-hidden', 'false');
  if (overlay) {
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }
  document.body.classList.add('ws-scroll-locked');
  activeLayerId = id;

  const focusable = target.querySelector('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])');
  if (focusable instanceof HTMLElement) {
    focusable.focus({ preventScroll: true });
  }
}

function closeAllLayers() {
  for (const lid of LAYER_IDS) {
    const el = document.getElementById(lid);
    if (el) {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
    }
  }
  const overlay = document.getElementById('ws-overlay');
  if (overlay) {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }
  document.body.classList.remove('ws-scroll-locked');
  activeLayerId = null;

  if (lastFocusedElement && document.contains(lastFocusedElement)) {
    lastFocusedElement.focus({ preventScroll: true });
  }
  lastFocusedElement = null;
}

/* ==========================================================================
   Renderers (Header, Ticker, Cart Drawer, Modals, Footer, HUD Sync)
   ========================================================================== */
function renderHeader(activeNav) {
  const header = getOrCreateElement('ws-header', 'header', document.body);
  if (header.parentElement === document.body && document.body.firstChild !== header) {
    document.body.insertBefore(header, document.body.firstChild);
  }

  const navLinksHtml = WS_CONFIG.nav
    .map((item) => {
      const active = item.id === activeNav;
      return `<a class="ws-nav-link${active ? ' is-active' : ''}" href="${item.href}" data-nav-id="${item.id}"${active ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`;
    })
    .join('');

  header.innerHTML = `
    <div class="ws-header-inner">
      <a class="ws-brand-link" href="${WS_CONFIG.routes.home}" aria-label="Wealth Say หน้าหลัก">
        <img class="ws-brand-emblem" src="./assets/brand/ws_emblem.svg" width="34" height="34" alt="Wealth Say Emblem" />
        <img class="ws-brand-wordmark" src="./assets/brand/ws_wordmark.png" width="147" height="19" alt="WEALTH SAY" />
      </a>

      <nav id="ws-nav" aria-label="เมนูหลัก Wealth Say">
        ${navLinksHtml}
      </nav>

      <div class="ws-header-actions">
        <button type="button" id="ws-hud-profile-btn" aria-label="เปิดโปรไฟล์และสถิติ Wealth IQ">
          <span class="ws-hud-item"><span id="ws-hud-iq">0 IQ</span></span>
          <span class="ws-hud-divider" aria-hidden="true"></span>
          <span class="ws-hud-item"><span id="ws-hud-streak">0 วัน</span></span>
          <span class="ws-hud-divider" aria-hidden="true"></span>
          <span class="ws-hud-item"><span id="ws-hud-rank">มือใหม่ตั้งไข่</span></span>
        </button>

        <div class="ws-header-utility-btns">
          <button type="button" id="ws-theme-toggle" class="ws-icon-btn" aria-pressed="false" aria-label="สลับโหมดสว่างและโหมดมืด" title="สลับโหมดสว่าง / โหมดมืด">
            <svg data-theme-icon="sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="4"/>
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
            </svg>
            <svg data-theme-icon="moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
            <span data-theme-label>โหมดสว่าง</span>
          </button>

          <button type="button" id="ws-sfx-toggle" class="ws-icon-btn" aria-pressed="false" aria-label="เปิดหรือปิดเสียงเอฟเฟกต์">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M11 5L6 9H2v6h4l5 4V5z"/>
              <path data-sfx-wave d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>
            </svg>
            <span data-sfx-label>ปิดเสียง</span>
          </button>

          <button type="button" id="ws-cart-btn" class="ws-icon-btn" aria-label="เปิดตะกร้า Playbook">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M6 6h15l-1.5 9h-12z"/>
              <circle cx="9" cy="20" r="1.5"/>
              <circle cx="18" cy="20" r="1.5"/>
              <path d="M6 6L5 3H2"/>
            </svg>
            <span id="ws-cart-count" data-empty="true">0</span>
          </button>

          <button type="button" id="ws-menu-toggle" class="ws-icon-btn" aria-expanded="false" aria-controls="ws-nav" aria-label="เปิดหรือปิดเมนูนำทาง">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  `;

  const menuToggle = document.getElementById('ws-menu-toggle');
  const nav = document.getElementById('ws-nav');
  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(open));
      wsSfx.play('click');
    });
  }

  const profileBtn = document.getElementById('ws-hud-profile-btn');
  if (profileBtn) {
    profileBtn.addEventListener('click', () => {
      wsSfx.play('click');
      openProfileModal();
    });
  }

  const themeBtn = document.getElementById('ws-theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = wsStorage.getTheme() === 'light' ? 'dark' : 'light';
      wsStorage.setTheme(next);
      applyThemeToDom(next);
      wsSfx.play('click');
      showToast(
        next === 'light' ? 'สลับเป็นโหมดสว่าง (Ivory & Gold) แล้ว' : 'สลับเป็นโหมดมืด (Obsidian & Gold) แล้ว',
        'gold'
      );
    });
  }

  const sfxBtn = document.getElementById('ws-sfx-toggle');
  if (sfxBtn) {
    sfxBtn.addEventListener('click', () => {
      const enabled = wsSfx.toggle();
      syncSfxButton(enabled);
      showToast(enabled ? 'เปิดเสียงเอฟเฟกต์ Wealth Say แล้ว' : 'ปิดเสียงเอฟเฟกต์แล้ว', 'gold');
    });
  }

  const cartBtn = document.getElementById('ws-cart-btn');
  if (cartBtn) {
    cartBtn.addEventListener('click', () => {
      wsSfx.play('click');
      openCartDrawer();
    });
  }
}

function syncLiveDateBadges(snap = wsLiveMarket.getLiveMarketSnapshot()) {
  if (!snap || !snap.dataDateLabel) return;
  document.querySelectorAll('[data-ws-date-badge]').forEach((el) => {
    const mode = el.getAttribute('data-ws-date-badge');
    el.textContent = mode === 'prefix' ? `Global-6 · ${snap.dataDateLabel}` : snap.dataDateLabel;
  });
}

function renderTicker(showTicker, snap = wsLiveMarket.getLiveMarketSnapshot()) {
  let ticker = document.getElementById('ws-ticker-bar');
  const header = document.getElementById('ws-header');
  if (!ticker) {
    ticker = document.createElement('div');
    ticker.id = 'ws-ticker-bar';
    if (header && header.parentElement) {
      header.insertAdjacentElement('afterend', ticker);
    } else {
      document.body.prepend(ticker);
    }
  }
  ticker.setAttribute('role', 'region');
  ticker.setAttribute('aria-label', 'ภาพรวมตลาด Global-6');
  ticker.hidden = !showTicker;

  const tickersList = Array.isArray(snap?.tickers) && snap.tickers.length > 0 ? snap.tickers : WS_CONFIG.tickers;
  const dateLabel = snap?.dataDateLabel || WS_CONFIG.brand.dataDateLabel;
  const liveBadgeText = snap?.liveMode === 'realtime' ? 'LIVE' : 'AUTO';
  const liveBadgeTitle =
    snap?.liveMode === 'realtime'
      ? `คริปโตสตรีมสด (${snap.cryptoLiveAt || 'Real-time'}) + ข้อมูลตลาดอัปเดตอัตโนมัติทุก 30 นาที`
      : 'อัปเดตอัตโนมัติทุก 30 นาทีผ่าน GitHub Actions + รีเฟรชได้ทันที';

  // Fast in-place patch when structure already mounted (preserves horizontal scroll & button focus)
  const existingDateEl = ticker.querySelector('[data-ticker-date]');
  const existingTagEl = ticker.querySelector('.ws-ticker-live-tag');
  const existingChips = ticker.querySelectorAll('.ws-ticker-chip[data-ticker-id]');
  if (existingDateEl && existingTagEl && existingChips.length === tickersList.length) {
    existingTagEl.textContent = liveBadgeText;
    existingTagEl.setAttribute('title', liveBadgeTitle);
    existingDateEl.textContent = dateLabel;
    const byId = new Map(tickersList.map((it) => [it.id, it]));
    existingChips.forEach((chip) => {
      const id = chip.getAttribute('data-ticker-id');
      const item = id ? byId.get(id) : null;
      if (!item) return;
      chip.setAttribute('title', item.note || '');
      const valEl = chip.querySelector('.ws-ticker-val');
      const chgEl = chip.querySelector('.ws-ticker-chg');
      if (valEl) valEl.textContent = item.valueText;
      if (chgEl) {
        chgEl.textContent = item.changeText;
        chgEl.classList.toggle('ws-down', item.tone === 'down');
        chgEl.classList.toggle('ws-up', item.tone !== 'down');
      }
    });
    return;
  }

  const chipsHtml = tickersList
    .map((item) => {
      const meta = WS_CONFIG.global6Meta[item.cat];
      const toneClass = item.tone === 'down' ? 'ws-down' : 'ws-up';
      return `
        <div class="ws-ticker-chip" data-cat="${escapeHtml(item.cat)}" data-ticker-id="${escapeHtml(item.id)}" title="${escapeHtml(item.note || '')}">
          <span class="ws-ticker-cat">${escapeHtml(meta ? meta.shortEn : item.cat.toUpperCase())}</span>
          <span class="ws-ticker-sym">${escapeHtml(item.symbol)}</span>
          <span class="ws-ticker-val">${escapeHtml(item.valueText)}</span>
          <span class="ws-ticker-chg ${toneClass}">${escapeHtml(item.changeText)}</span>
        </div>
      `;
    })
    .join('');

  ticker.innerHTML = `
    <div class="ws-ticker-inner">
      <div class="ws-ticker-stamp">
        <span class="ws-ticker-live-tag" title="${escapeHtml(liveBadgeTitle)}">${liveBadgeText}</span>
        <span>Global-6</span>
        <span aria-hidden="true">·</span>
        <span data-ticker-date>${escapeHtml(dateLabel)}</span>
        <button type="button" id="ws-ticker-refresh" aria-label="รีเฟรชข้อมูลตลาดล่าสุด" title="รีเฟรชข้อมูลตลาดล่าสุด">↻</button>
      </div>
      <div class="ws-ticker-track" tabindex="0" aria-label="รายการดัชนีและสินทรัพย์ Global-6">
        ${chipsHtml}
      </div>
    </div>
  `;

  const refreshBtn = ticker.querySelector('#ws-ticker-refresh');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      if (refreshBtn.disabled) return;
      refreshBtn.disabled = true;
      wsSfx.play('click');
      try {
        await wsLiveMarket.refreshLiveMarketNow();
        wsSfx.play('pop');
        showToast('รีเฟรชข้อมูลตลาด Global-6 ล่าสุดแล้ว', 'gold');
      } finally {
        refreshBtn.disabled = false;
      }
    });
  }
}

function renderFooter() {
  const footer = getOrCreateElement('ws-footer', 'footer', document.body);
  const linksHtml = WS_CONFIG.nav
    .map((item) => `<li><a href="${item.href}">${escapeHtml(item.label)}</a></li>`)
    .join('');
  const liveSnap = wsLiveMarket.getLiveMarketSnapshot();

  footer.innerHTML = `
    <div class="ws-footer-inner">
      <div class="ws-footer-top">
        <div class="ws-footer-brand-stack">
          <div class="ws-footer-brand-row">
            <img src="./assets/brand/ws_emblem.svg" width="38" height="38" alt="Wealth Say Emblem" />
            <img class="ws-brand-wordmark" src="./assets/brand/ws_wordmark.png" width="164" height="21" style="height:21px;width:auto;" alt="WEALTH SAY" />
          </div>
          <img class="ws-footer-tagline" src="./assets/brand/ws_tagline.png" width="188" height="13" alt="INVESTMENT &amp; INSIGHTS" />
          <p class="ws-footer-meta">${escapeHtml(WS_CONFIG.brand.scopeNote)}</p>
        </div>

        <div>
          <h4 class="ws-footer-heading">NAVIGATION</h4>
          <ul class="ws-footer-links">
            ${linksHtml}
          </ul>
        </div>

        <div class="ws-stack">
          <h4 class="ws-footer-heading">A1 DAILY BRIEF</h4>
          <p class="ws-footer-meta">รับสรุปข่าวเศรษฐกิจโลก 3 รอบตลาด (08:00 · 16:00 · 20:00 น.) พร้อมกรณีศึกษาและเครื่องมือจำลองเชิงระบบ</p>
          <div>
            <button type="button" class="ws-btn ws-btn-outline ws-btn-sm" data-ws-open-lead>รับสรุปข่าว A1 Daily Brief</button>
          </div>
        </div>
      </div>

      <hr class="ws-rule" />

      <div class="ws-footer-bottom">
        <div class="ws-row">
          <span class="ws-badge ws-badge-disc">${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
          <span class="ws-badge ws-badge-sponsor" data-ws-date-badge>${escapeHtml(liveSnap.dataDateLabel || WS_CONFIG.brand.dataDateLabel)}</span>
        </div>
        <div class="ws-footer-meta">
          ${escapeHtml(WS_CONFIG.brand.lockup)} · ${escapeHtml(WS_CONFIG.contact.lineOaHandle)}
        </div>
      </div>
    </div>
  `;

  const leadTrigger = footer.querySelector('[data-ws-open-lead]');
  if (leadTrigger) {
    leadTrigger.addEventListener('click', () => {
      wsSfx.play('click');
      openLeadModal('A1 Daily Brief');
    });
  }
}

function mountOverlayAndContainers() {
  const overlay = getOrCreateElement('ws-overlay', 'div', document.body);
  overlay.setAttribute('aria-hidden', 'true');
  overlay.onclick = () => closeAllLayers();

  const drawer = getOrCreateElement('ws-cart-drawer', 'aside', document.body);
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', 'ตะกร้า Playbook & Template');
  drawer.setAttribute('aria-hidden', 'true');
  drawer.innerHTML = `
    <div class="ws-drawer-head">
      <div>
        <span class="ws-kicker">PLAYBOOK CART</span>
        <h3 class="ws-h3">ตะกร้าเครื่องมือ Wealth Say</h3>
      </div>
      <button type="button" class="ws-close-btn" data-ws-close-layer aria-label="ปิดตะกร้าสินค้า">✕</button>
    </div>
    <div class="ws-drawer-body">
      <div id="ws-cart-items"></div>
    </div>
    <div class="ws-drawer-foot">
      <div class="ws-cart-summary-row">
        <span class="ws-muted">ยอดรวมโดยประมาณ</span>
        <span id="ws-cart-total">฿0</span>
      </div>
      <button type="button" id="ws-cart-checkout" class="ws-btn ws-btn-gold ws-btn-block">ออกรหัสคำสั่งซื้อ (Order Code)</button>
      <p class="ws-footer-meta" style="margin:0;">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</p>
    </div>
  `;

  const closeDrawerBtn = drawer.querySelector('[data-ws-close-layer]');
  if (closeDrawerBtn) {
    closeDrawerBtn.addEventListener('click', () => closeCartDrawer());
  }

  const checkoutBtn = document.getElementById('ws-cart-checkout');
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', handleCartCheckout);
  }

  const genericModal = getOrCreateElement('ws-modal', 'section', document.body, 'ws-modal-shell');
  genericModal.setAttribute('role', 'dialog');
  genericModal.setAttribute('aria-modal', 'true');
  genericModal.setAttribute('aria-hidden', 'true');

  const leadModal = getOrCreateElement('ws-lead-modal', 'section', document.body, 'ws-modal-shell');
  leadModal.setAttribute('role', 'dialog');
  leadModal.setAttribute('aria-modal', 'true');
  leadModal.setAttribute('aria-label', 'รับสรุปข่าว A1 Daily Brief');
  leadModal.setAttribute('aria-hidden', 'true');

  const shareModal = getOrCreateElement('ws-share-modal', 'section', document.body, 'ws-modal-shell');
  shareModal.setAttribute('role', 'dialog');
  shareModal.setAttribute('aria-modal', 'true');
  shareModal.setAttribute('aria-label', 'ตัวอย่างการ์ดแชร์ผล Wealth Say');
  shareModal.setAttribute('aria-hidden', 'true');

  const toast = getOrCreateElement('ws-toast', 'div', document.body);
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
}

function applyThemeToDom(theme = wsStorage.getTheme()) {
  const safeTheme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = safeTheme;
  const btn = document.getElementById('ws-theme-toggle');
  if (!btn) return;
  const isLight = safeTheme === 'light';
  btn.setAttribute('aria-pressed', String(isLight));
  const labelEl = btn.querySelector('[data-theme-label]');
  if (labelEl) labelEl.textContent = isLight ? 'โหมดมืด' : 'โหมดสว่าง';
}

function syncSfxButton(enabled = wsSfx.isEnabled()) {
  const btn = document.getElementById('ws-sfx-toggle');
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(enabled));
  const labelEl = btn.querySelector('[data-sfx-label]');
  if (labelEl) labelEl.textContent = enabled ? 'เปิดเสียง' : 'ปิดเสียง';
  const waveEl = btn.querySelector('[data-sfx-wave]');
  if (waveEl) waveEl.style.opacity = enabled ? '1' : '0.28';
}

function syncHudAndCart(stateSnapshot = wsStorage.getState()) {
  const rankInfo = wsStorage.getRank(stateSnapshot.profile.wealthIq);
  const iqEl = document.getElementById('ws-hud-iq');
  const streakEl = document.getElementById('ws-hud-streak');
  const rankEl = document.getElementById('ws-hud-rank');
  const cartCountEl = document.getElementById('ws-cart-count');

  if (iqEl) iqEl.textContent = `${stateSnapshot.profile.wealthIq.toLocaleString('en-US')} IQ`;
  if (streakEl) streakEl.textContent = `${stateSnapshot.profile.streakDays} วัน`;
  if (rankEl) rankEl.textContent = rankInfo.current.title;

  const cartLen = stateSnapshot.monetization.cartIds.length;
  if (cartCountEl) {
    cartCountEl.textContent = String(cartLen);
    cartCountEl.setAttribute('data-empty', String(cartLen === 0));
  }

  applyThemeToDom(stateSnapshot.settings?.theme || 'dark');
  syncSfxButton(stateSnapshot.profile.sfxEnabled === true);
  renderCartItems(stateSnapshot);
}

function renderCartItems(stateSnapshot = wsStorage.getState()) {
  const container = document.getElementById('ws-cart-items');
  const totalEl = document.getElementById('ws-cart-total');
  if (!container || !totalEl) return;

  const skus = stateSnapshot.monetization.cartIds.map(findSku).filter(Boolean);
  const total = skus.reduce((sum, item) => sum + item.priceThb, 0);
  totalEl.textContent = fmtTHB(total);

  let html = '';
  if (latestOrderReceipt && skus.length === 0) {
    const summaryText = buildOrderLineSummary(latestOrderReceipt);
    html += `
      <div class="ws-order-box" data-order-code="${escapeHtml(latestOrderReceipt.orderCode)}">
        <span class="ws-kicker">ORDER CONFIRMED</span>
        <div class="ws-order-code">${escapeHtml(latestOrderReceipt.orderCode)}</div>
        <p style="font-size:0.86rem;margin:0;">
          บันทึกคำสั่งซื้อจำลองเรียบร้อย (${escapeHtml(String(latestOrderReceipt.items.length))} รายการ · ${escapeHtml(fmtTHB(latestOrderReceipt.totalThb))})
          ส่งรหัสนี้ผ่าน LINE OA <strong>${escapeHtml(WS_CONFIG.contact.lineOaHandle)}</strong> เพื่อรับลิงก์ชุดเครื่องมือ
        </p>
        <div class="ws-row">
          <button type="button" class="ws-btn ws-btn-outline ws-btn-sm" data-ws-copy-order>คัดลอกสรุปส่ง LINE OA</button>
        </div>
        <textarea class="ws-copy-fallback" data-ws-order-fallback readonly hidden aria-label="ข้อความสรุปคำสั่งซื้อ LINE OA">${escapeHtml(summaryText)}</textarea>
        <span class="ws-muted" style="font-size:0.78rem;">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
      </div>
    `;
  }

  if (skus.length === 0 && !latestOrderReceipt) {
    html += `
      <div class="ws-cart-empty">
        <p style="margin-bottom:8px;">ยังไม่มี Playbook ในตะกร้า</p>
        <p style="font-size:0.84rem;color:var(--m);margin:0;">เลือกชุดคู่มือหรือเทมเพลตจาก Playbook Store เพื่อสร้างรหัสคำสั่งซื้อ</p>
      </div>
    `;
  } else if (skus.length > 0) {
    html += skus
      .map(
        (sku) => `
          <div class="ws-cart-row" data-sku-id="${escapeHtml(sku.id)}">
            <div style="min-width:0;">
              <div style="font-weight:700;color:var(--w);line-height:1.35;">${escapeHtml(sku.title)}</div>
              <div style="font-size:0.8rem;color:var(--m);margin-top:2px;">${escapeHtml(sku.format)}</div>
              <div class="ws-num ws-champagne" style="font-weight:700;margin-top:6px;">${escapeHtml(fmtTHB(sku.priceThb))}</div>
            </div>
            <button type="button" class="ws-btn ws-btn-ghost ws-btn-sm" data-ws-remove-sku="${escapeHtml(sku.id)}" data-remove="${escapeHtml(sku.id)}" aria-label="ลบ ${escapeHtml(sku.title)} ออกจากตะกร้า">ลบ</button>
          </div>
        `
      )
      .join('');
  }

  container.innerHTML = html;

  container.querySelectorAll('[data-ws-remove-sku]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const skuId = btn.getAttribute('data-ws-remove-sku');
      if (!skuId) return;
      wsStorage.cartRemove(skuId);
      wsSfx.play('click');
      showToast('นำรายการออกจากตะกร้าแล้ว', 'gold');
    });
  });

  const copyOrderBtn = container.querySelector('[data-ws-copy-order]');
  const fallbackTa = container.querySelector('[data-ws-order-fallback]');
  if (copyOrderBtn && latestOrderReceipt) {
    copyOrderBtn.addEventListener('click', async () => {
      const text = buildOrderLineSummary(latestOrderReceipt);
      const copied = await copyTextWithFallback(text, fallbackTa);
      wsSfx.play('pop');
      showToast(
        copied ? 'คัดลอกสรุปคำสั่งซื้อสำหรับ LINE OA แล้ว' : 'เปิดกล่องข้อความให้คัดลอกด้วยตนเองแล้ว',
        'gold'
      );
    });
  }
}

function buildOrderLineSummary(order) {
  const itemLines = order.items.map((it) => `- ${it.title} (${fmtTHB(it.priceThb)})`).join('\n');
  return [
    `[Wealth Say Playbook Order]`,
    `รหัสคำสั่งซื้อ: ${order.orderCode}`,
    itemLines,
    `ยอดรวม: ${fmtTHB(order.totalThb)}`,
    `ช่องทาง: LINE OA ${WS_CONFIG.contact.lineOaHandle}`,
    `${WS_CONFIG.brand.hypotheticalTag} · ${WS_CONFIG.brand.disclaimer}`,
  ].join('\n');
}

function handleCartCheckout() {
  const snap = wsStorage.getState();
  const skus = snap.monetization.cartIds.map(findSku).filter(Boolean);
  if (skus.length === 0) {
    wsSfx.play('error');
    showToast('กรุณาเพิ่ม Playbook อย่างน้อย 1 รายการก่อนออกรหัสคำสั่งซื้อ', 'loss');
    return;
  }

  const totalThb = skus.reduce((sum, s) => sum + s.priceThb, 0);
  const orderCode = generateOrderCode();
  const order = {
    orderCode,
    items: skus.map((s) => ({ id: s.id, title: s.title, priceThb: s.priceThb })),
    totalThb,
    channel: WS_CONFIG.contact.lineOaHandle,
  };

  latestOrderReceipt = wsStorage.saveOrder(order);
  wsStorage.cartClear();
  wsSfx.play('success');
  showToast(`ออกรหัสคำสั่งซื้อ ${orderCode} เรียบร้อย`, 'gold');
}

/* ==========================================================================
   Public Modal, Drawer & Toast Helpers
   ========================================================================== */
export function showToast(msg, tone = 'gold') {
  const container = document.getElementById('ws-toast');
  if (!container) return;

  while (container.children.length >= 3) {
    container.firstElementChild?.remove();
  }

  const item = document.createElement('div');
  item.className = `ws-toast-item${tone === 'loss' || tone === 'error' ? ' tone-loss' : ''}`;
  item.textContent = String(msg ?? '');
  container.appendChild(item);

  setTimeout(() => {
    item.remove();
  }, 3400);
}

export function addToCart(skuId) {
  const sku = findSku(skuId);
  if (!sku) {
    wsSfx.play('error');
    showToast('ไม่พบรายการ Playbook ที่ระบุ', 'loss');
    return { added: false, duplicate: false };
  }
  latestOrderReceipt = null;
  const res = wsStorage.cartAdd(skuId);
  if (res.duplicate) {
    wsSfx.play('pop');
    showToast(`"${sku.title}" อยู่ในตะกร้าแล้ว`, 'gold');
  } else if (res.added) {
    wsSfx.play('success');
    showToast(`เพิ่ม "${sku.title}" ลงตะกร้าแล้ว`, 'gold');
  }
  return res;
}

export function openCartDrawer() {
  renderCartItems(wsStorage.getState());
  openLayer('ws-cart-drawer');
}

export function closeCartDrawer() {
  if (activeLayerId === 'ws-cart-drawer') {
    closeAllLayers();
  }
}

export function openModal(html, opts = {}) {
  const modal = document.getElementById('ws-modal');
  if (!modal) return;

  const title = opts.title ? escapeHtml(opts.title) : 'Wealth Say';
  const kicker = opts.kicker ? escapeHtml(opts.kicker) : 'WEALTH SAY';

  modal.innerHTML = `
    <div class="ws-modal-head">
      <div>
        <span class="ws-kicker">${kicker}</span>
        <h3 class="ws-h3">${title}</h3>
      </div>
      <button type="button" class="ws-close-btn" data-ws-close-modal aria-label="ปิดหน้าต่าง">✕</button>
    </div>
    <div class="ws-modal-body">${html}</div>
  `;

  const closeBtn = modal.querySelector('[data-ws-close-modal]');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => closeModal());
  }

  openLayer('ws-modal');
}

export function closeModal() {
  closeAllLayers();
}

export function openProfileModal() {
  const snap = wsStorage.getState();
  const rank = wsStorage.getRank(snap.profile.wealthIq);
  const nextLabel = rank.next
    ? `อีก ${(rank.next.minIq - rank.iq).toLocaleString('en-US')} IQ สู่แรงก์ ${rank.next.title}`
    : 'ถึงระดับสูงสุด Quant Strategist แล้ว';

  const bodyHtml = `
    <div class="ws-stack">
      <div class="ws-card ws-card-compact" style="box-shadow:none;">
        <div class="ws-row" style="justify-content:space-between;align-items:flex-start;">
          <div>
            <div style="font-weight:700;font-size:1.05rem;color:var(--w);">${escapeHtml(snap.profile.displayName)}</div>
            <div style="font-size:0.84rem;color:var(--m);margin-top:2px;">แรงก์ปัจจุบัน: <strong class="ws-champagne">${escapeHtml(rank.current.title)}</strong> (${escapeHtml(rank.current.badge)})</div>
          </div>
          <span class="ws-badge ws-badge-gold">${escapeHtml(String(snap.profile.wealthIq.toLocaleString('en-US')))} IQ</span>
        </div>

        <div style="margin-top:14px;">
          <div class="ws-row" style="justify-content:space-between;font-size:0.8rem;color:var(--m);margin-bottom:6px;">
            <span>ความคืบหน้าแรงก์</span>
            <span>${escapeHtml(String(rank.progressPct))}%</span>
          </div>
          <div class="ws-progress-track">
            <div class="ws-progress-fill" style="width:${rank.progressPct}%;"></div>
          </div>
          <div style="font-size:0.8rem;color:var(--m);margin-top:6px;">${escapeHtml(nextLabel)}</div>
        </div>
      </div>

      <div class="ws-grid-3" style="gap:10px;">
        <div class="ws-card ws-card-compact" style="box-shadow:none;">
          <div class="ws-muted" style="font-size:0.78rem;">สตรีครายวัน (UTC+7)</div>
          <div class="ws-num ws-gold" style="font-size:1.35rem;font-weight:800;">${escapeHtml(String(snap.profile.streakDays))} วัน</div>
        </div>
        <div class="ws-card ws-card-compact" style="box-shadow:none;">
          <div class="ws-muted" style="font-size:0.78rem;">รอบ RPG / Crisis</div>
          <div class="ws-num ws-champagne" style="font-size:1.35rem;font-weight:800;">${escapeHtml(String(snap.rpg.runsCompleted))} / ${escapeHtml(String(snap.crisis.runsCompleted))}</div>
        </div>
        <div class="ws-card ws-card-compact" style="box-shadow:none;">
          <div class="ws-muted" style="font-size:0.78rem;">คำสั่งซื้อบันทึกแล้ว</div>
          <div class="ws-num ws-champagne" style="font-size:1.35rem;font-weight:800;">${escapeHtml(String(snap.monetization.orders.length))}</div>
        </div>
      </div>

      <form id="ws-profile-name-form" class="ws-row" style="align-items:flex-end;">
        <div class="ws-form-field" style="flex:1 1 220px;margin:0;">
          <label class="ws-form-label" for="ws-profile-name-input">ชื่อโปรไฟล์ในเครื่อง</label>
          <input id="ws-profile-name-input" class="ws-input" type="text" maxlength="48" value="${escapeHtml(snap.profile.displayName)}" />
        </div>
        <button type="submit" class="ws-btn ws-btn-outline">บันทึกชื่อ</button>
      </form>

      <hr class="ws-rule" style="margin:6px 0;" />

      <div>
        <div class="ws-row" style="justify-content:space-between;">
          <span class="ws-muted" style="font-size:0.84rem;">รีเซ็ตความคืบหน้า Wealth IQ, สตรีค, ตะกร้า และการตั้งค่าเสียง</span>
          <button type="button" id="ws-profile-reset-trigger" class="ws-btn ws-btn-danger ws-btn-sm">ล้างข้อมูลทั้งหมด (Reset)</button>
        </div>

        <div id="ws-profile-reset-confirm" class="ws-reset-confirm" hidden>
          <p style="font-size:0.86rem;color:var(--w);margin-bottom:10px;">ยืนยันการล้างข้อมูลทั้งหมดในเครื่องนี้ใช่หรือไม่? (Wealth IQ, สตรีค, ตะกร้า และค่าเสียงจะกลับเป็นค่าเริ่มต้น)</p>
          <div class="ws-row">
            <button type="button" id="ws-profile-reset-yes" class="ws-btn ws-btn-danger ws-btn-sm">ยืนยันล้างข้อมูล</button>
            <button type="button" id="ws-profile-reset-no" class="ws-btn ws-btn-ghost ws-btn-sm">ยกเลิก</button>
          </div>
        </div>
      </div>
    </div>
  `;

  openModal(bodyHtml, { kicker: 'RETENTION PROFILE', title: 'โปรไฟล์และแรงก์ Wealth IQ' });

  const nameForm = document.getElementById('ws-profile-name-form');
  const nameInput = document.getElementById('ws-profile-name-input');
  if (nameForm && nameInput instanceof HTMLInputElement) {
    nameForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const val = nameInput.value.trim();
      if (val.length < 2) {
        showToast('กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร', 'loss');
        return;
      }
      wsStorage.setDisplayName(val);
      wsSfx.play('pop');
      showToast('อัปเดตชื่อโปรไฟล์แล้ว', 'gold');
      openProfileModal();
    });
  }

  const resetTrigger = document.getElementById('ws-profile-reset-trigger');
  const resetConfirm = document.getElementById('ws-profile-reset-confirm');
  const resetYes = document.getElementById('ws-profile-reset-yes');
  const resetNo = document.getElementById('ws-profile-reset-no');

  if (resetTrigger && resetConfirm) {
    resetTrigger.addEventListener('click', () => {
      resetConfirm.hidden = false;
      wsSfx.play('click');
    });
  }
  if (resetNo && resetConfirm) {
    resetNo.addEventListener('click', () => {
      resetConfirm.hidden = true;
      wsSfx.play('click');
    });
  }
  if (resetYes) {
    resetYes.addEventListener('click', () => {
      latestOrderReceipt = null;
      wsStorage.resetAll();
      closeModal();
      showToast('รีเซ็ตข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้นแล้ว', 'gold');
    });
  }
}

export function openLeadModal(topic = 'A1 Daily Brief') {
  const modal = document.getElementById('ws-lead-modal');
  if (!modal) return;

  const snap = wsStorage.getState();
  const prevLead = snap.monetization.leadSubmitted;
  const safeTopic = escapeHtml(topic || 'A1 Daily Brief');

  modal.innerHTML = `
    <div class="ws-modal-head">
      <div>
        <span class="ws-kicker">A1 DAILY BRIEF · LEAD FUNNEL</span>
        <h3 class="ws-h3">รับสรุปข่าว Global-6 &amp; บทวิเคราะห์เชิงระบบ</h3>
      </div>
      <button type="button" class="ws-close-btn" data-ws-close-lead aria-label="ปิดหน้าต่างรับข่าวสาร">✕</button>
    </div>
    <div class="ws-modal-body">
      <p style="font-size:0.9rem;margin-bottom:16px;">
        รับสรุปข่าวรอบตลาดโลก (08:00 · 16:00 · 20:00 น.) พร้อมเคสศึกษาและเครื่องมือจำลองการเงินจาก <strong>${escapeHtml(WS_CONFIG.brand.name)}</strong>
      </p>

      <div id="ws-lead-error" class="ws-form-error" role="alert" hidden></div>
      <div id="ws-lead-success" class="ws-order-box" hidden></div>

      <form id="ws-lead-form" novalidate>
        <div class="ws-form-field">
          <label class="ws-form-label" for="ws-lead-name">ชื่อ-นามสกุล หรือชื่อเรียก</label>
          <input id="ws-lead-name" class="ws-input" name="name" type="text" required minlength="2" maxlength="60"
                 placeholder="เช่น พิมพ์ชนก / ต้นกล้า" value="${escapeHtml(prevLead?.name || '')}" />
        </div>

        <div class="ws-grid-2" style="gap:12px;">
          <div class="ws-form-field">
            <label class="ws-form-label" for="ws-lead-channel">ช่องทางรับข่าวสาร</label>
            <select id="ws-lead-channel" class="ws-select" name="channel">
              <option value="LINE OA"${prevLead?.channel === 'LINE OA' ? ' selected' : ''}>LINE OA</option>
              <option value="Email"${prevLead?.channel === 'Email' ? ' selected' : ''}>Email</option>
            </select>
          </div>
          <div class="ws-form-field">
            <label class="ws-form-label" for="ws-lead-contact">LINE ID หรือ อีเมล</label>
            <input id="ws-lead-contact" class="ws-input" name="contact" type="text" required maxlength="80"
                   placeholder="เช่น @yourline หรือ name@email.com" value="${escapeHtml(prevLead?.contact || '')}" />
          </div>
        </div>

        <div class="ws-form-field">
          <label class="ws-form-label" for="ws-lead-topic">หัวข้อที่สนใจเป็นพิเศษ</label>
          <input id="ws-lead-topic" class="ws-input" name="topic" type="text" maxlength="80" value="${safeTopic}" />
        </div>

        <div class="ws-form-field">
          <label class="ws-checkbox-row">
            <input id="ws-lead-consent" name="consent" type="checkbox" checked />
            <span>ยินยอมรับข้อมูลความรู้ด้านการเงินและการลงทุนจาก Wealth Say (สามารถยกเลิกได้ทุกเมื่อ · ${escapeHtml(WS_CONFIG.brand.disclaimer)})</span>
          </label>
        </div>

        <button type="submit" class="ws-btn ws-btn-gold ws-btn-block">ยืนยันรับสรุปข่าว A1 Daily Brief</button>
      </form>
    </div>
  `;

  const closeBtn = modal.querySelector('[data-ws-close-lead]');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => closeAllLayers());
  }

  const form = document.getElementById('ws-lead-form');
  const errEl = document.getElementById('ws-lead-error');
  const okEl = document.getElementById('ws-lead-success');

  if (form && errEl && okEl) {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      errEl.hidden = true;
      okEl.hidden = true;

      const name = (document.getElementById('ws-lead-name')?.value || '').trim();
      const channel = (document.getElementById('ws-lead-channel')?.value || 'LINE OA').trim();
      const contact = (document.getElementById('ws-lead-contact')?.value || '').trim();
      const topicVal = (document.getElementById('ws-lead-topic')?.value || 'A1 Daily Brief').trim();
      const consent = Boolean(document.getElementById('ws-lead-consent')?.checked);

      if (name.length < 2) {
        errEl.textContent = 'กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร';
        errEl.hidden = false;
        wsSfx.play('error');
        return;
      }

      if (channel === 'Email') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
          errEl.textContent = 'กรุณากรอกรูปแบบอีเมลให้ถูกต้อง (เช่น name@example.com)';
          errEl.hidden = false;
          wsSfx.play('error');
          return;
        }
      } else if (contact.length < 3) {
        errEl.textContent = 'กรุณากรอก LINE ID หรือช่องทางติดต่ออย่างน้อย 3 ตัวอักษร';
        errEl.hidden = false;
        wsSfx.play('error');
        return;
      }

      if (!consent) {
        errEl.textContent = 'กรุณาติ๊กยืนยันความยินยอมก่อนส่งข้อมูล';
        errEl.hidden = false;
        wsSfx.play('error');
        return;
      }

      const saved = wsStorage.saveLead({ name, channel, contact, topic: topicVal, consent: true });
      wsSfx.play('success');
      okEl.innerHTML = `
        <span class="ws-kicker">SUBSCRIBED</span>
        <div style="font-weight:700;color:var(--y);">บันทึกข้อมูลรับสรุปข่าว A1 Daily Brief เรียบร้อยแล้ว</div>
        <p style="font-size:0.86rem;margin:0;">
          คุณ <strong>${escapeHtml(saved.name)}</strong> · ช่องทาง ${escapeHtml(saved.channel)} (${escapeHtml(saved.contact)}) · หัวข้อ ${escapeHtml(saved.topic)}
        </p>
        <span class="ws-muted" style="font-size:0.78rem;">${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
      `;
      okEl.hidden = false;
      showToast('ลงทะเบียนรับสรุปข่าว A1 Daily Brief เรียบร้อยแล้ว', 'gold');
    });
  }

  openLayer('ws-lead-modal');
}

/* ==========================================================================
   Idempotent Shell Bootstrap
   ========================================================================== */
export function initShell({ activeNav = 'home', showTicker = true } = {}) {
  currentActiveNav = activeNav || 'home';
  currentShowTicker = Boolean(showTicker);

  renderHeader(currentActiveNav);
  renderTicker(currentShowTicker);
  renderFooter();
  mountOverlayAndContainers();
  syncHudAndCart(wsStorage.getState());
  applyThemeToDom(wsStorage.getTheme());
  syncLiveDateBadges(wsLiveMarket.getLiveMarketSnapshot());
  init3dCardTilt();

  if (!shellInitialized) {
    shellInitialized = true;

    unsubscribeStorage = wsStorage.subscribe((nextState) => {
      syncHudAndCart(nextState);
    });

    unsubscribeLive = wsLiveMarket.subscribeLiveMarket((liveSnap) => {
      if (currentShowTicker) {
        renderTicker(true, liveSnap);
      }
      syncLiveDateBadges(liveSnap);
    });
    wsLiveMarket.initLiveMarket();

    window.addEventListener('ws:theme-change', (ev) => {
      applyThemeToDom(ev.detail?.theme || wsStorage.getTheme());
    });

    window.addEventListener('ws:sfx-change', (ev) => {
      syncSfxButton(Boolean(ev.detail?.enabled));
    });

    window.addEventListener('ws:open-layer', (ev) => {
      const id = ev.detail?.id;
      if (id) openLayer(id);
    });

    window.addEventListener('ws:close-layers', () => {
      closeAllLayers();
    });

    window.addEventListener('ws:toast', (ev) => {
      if (ev.detail?.msg) {
        showToast(ev.detail.msg, ev.detail.tone || 'gold');
      }
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (activeLayerId) {
          closeAllLayers();
        } else {
          const nav = document.getElementById('ws-nav');
          const menuToggle = document.getElementById('ws-menu-toggle');
          if (nav && nav.classList.contains('is-open')) {
            nav.classList.remove('is-open');
            if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
          }
        }
      }
    });
  }

  return {
    activeNav: currentActiveNav,
    showTicker: currentShowTicker,
    destroySubscription: () => {
      if (unsubscribeStorage) {
        unsubscribeStorage();
        unsubscribeStorage = null;
      }
      if (unsubscribeLive) {
        unsubscribeLive();
        unsubscribeLive = null;
      }
    },
  };
}
