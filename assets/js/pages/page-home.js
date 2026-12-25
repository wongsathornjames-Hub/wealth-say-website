/**
 * Wealth Say — Home Hub (50/50 Interactive Newsroom + Playable Wealth Lab)
 */

import { WS_CONFIG, fmtTHB } from '../core/ws-config.js';
import { wsStorage } from '../core/ws-storage.js';
import { wsSfx } from '../core/ws-sfx.js';
import { wsShareCard } from '../core/ws-share-card.js';
import { initShell, openLeadModal, openProfileModal } from '../core/ws-shell.js';
import { CASE_STUDIES } from '../data/ws-data-articles.js';
import { A1_SESSIONS } from '../data/ws-data-a1.js';
import { mountGlobal6Orrery } from '../engines/ws-3d-engine.js';

initShell({ activeNav: 'home', showTicker: true });

const orreryStage = document.getElementById('ws-hero-3d-stage');
if (orreryStage) {
  mountGlobal6Orrery(orreryStage);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function syncSpotlight(state = wsStorage.getState()) {
  const rank = wsStorage.getRank(state.profile.wealthIq);
  const iq = document.getElementById('ws-spot-iq');
  const st = document.getElementById('ws-spot-streak');
  const rk = document.getElementById('ws-spot-rank');
  if (iq) iq.textContent = `${state.profile.wealthIq.toLocaleString('en-US')} IQ`;
  if (st) st.textContent = `${state.profile.streakDays} วัน`;
  if (rk) rk.textContent = rank.current.title;
}

syncSpotlight();
wsStorage.subscribe(syncSpotlight);

// Populate Home A1 Snapshot (3 top rows)
const pulseEl = document.getElementById('ws-home-pulse');
if (pulseEl) {
  const s08 = A1_SESSIONS[0];
  pulseEl.innerHTML = s08.zone1
    .slice(0, 4)
    .map(
      (item) => `
        <div class="ws-home-item">
          <div style="min-width:0;">
            <div class="ws-home-item-title">${escapeHtml(item.sym)}</div>
            <div class="ws-home-item-meta">${escapeHtml(item.note)}</div>
          </div>
          <span class="ws-home-item-delta ${item.tone === 'down' ? 'ws-down' : 'ws-up'}">${escapeHtml(item.delta)}</span>
        </div>
      `
    )
    .join('');
}

// Populate Top 3 Case Studies on Home
const casesEl = document.getElementById('ws-home-cases');
if (casesEl) {
  casesEl.innerHTML = CASE_STUDIES.slice(0, 3)
    .map(
      (c) => `
        <div class="ws-home-item">
          <div style="min-width:0;">
            <div class="ws-home-item-title">
              <a href="./newsroom.html?slug=${encodeURIComponent(c.slug)}#ws-article-reader">${escapeHtml(c.title)}</a>
            </div>
            <div class="ws-home-item-meta">${escapeHtml(c.categoryLabel)} · ${escapeHtml(c.readTime)}</div>
          </div>
        </div>
      `
    )
    .join('');
}

// Populate Contextual Recommended Playbook
const recoEl = document.getElementById('ws-home-reco');
if (recoEl) {
  const sku = wsStorage.getRecommendedPlaybook();
  recoEl.innerHTML = `
    <span class="ws-kicker">PLAYBOOK RECOMMENDED</span>
    <div style="font-weight:700;color:var(--w);font-size:1.04rem;">${escapeHtml(sku.title)}</div>
    <p style="font-size:0.86rem;color:var(--m);margin:0;">${escapeHtml(sku.summary)}</p>
    <div class="ws-row" style="justify-content:space-between;">
      <span class="ws-num ws-champagne" style="font-size:1.15rem;font-weight:800;">${escapeHtml(fmtTHB(sku.priceThb))}</span>
      <a class="ws-btn ws-btn-outline ws-btn-sm" href="./store.html?highlight=${encodeURIComponent(sku.id)}">ดูรายละเอียด</a>
    </div>
  `;
}

// Buttons
document.querySelectorAll('[data-open-lead]').forEach((btn) => {
  btn.addEventListener('click', () => {
    wsSfx.play('click');
    openLeadModal('A1 Daily Brief');
  });
});

const profileBtn = document.getElementById('ws-home-profile-btn');
if (profileBtn) {
  profileBtn.addEventListener('click', () => {
    wsSfx.play('click');
    openProfileModal();
  });
}

const shareBtn = document.getElementById('ws-home-share-btn');
if (shareBtn) {
  shareBtn.addEventListener('click', () => {
    const snap = wsStorage.getState();
    const rk = wsStorage.getRank(snap.profile.wealthIq);
    wsShareCard.openShareCardModal({
      kicker: 'WEALTH SAY · MEMBER CARD',
      title: 'บัตรประจำตัวนักวางแผนเชิงระบบ',
      headline: rk.current.title,
      subtitle: `สะสม Wealth IQ ${snap.profile.wealthIq} คะแนน · Daily Streak ${snap.profile.streakDays} วัน`,
      stats: [
        { label: 'Wealth IQ', value: String(snap.profile.wealthIq), tone: 'gold' },
        { label: 'Daily Streak', value: `${snap.profile.streakDays} วัน`, tone: 'gold' },
        { label: 'ขอบเขต', value: 'Global-6', tone: 'gold' },
      ],
      footnote: WS_CONFIG.brand.dataDateLabel,
      isHypothetical: true,
      filename: 'wealth-say-profile-card.png',
    });
  });
}
