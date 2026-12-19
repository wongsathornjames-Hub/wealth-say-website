/**
 * Wealth Say — Monetization Engine
 * Playbook Store + Contextual Recommender, Regulated Global-6 Affiliate Hub,
 * Corporate Sponsor Media Kit Estimator, Sponsored Previews, Inquiry & Lead Funnel
 */

import { WS_CONFIG, fmtTHB } from '../core/ws-config.js';
import { wsStorage } from '../core/ws-storage.js';
import { wsSfx } from '../core/ws-sfx.js';
import { addToCart, openModal, showToast } from '../core/ws-shell.js';
import {
  PLAYBOOK_CURRICULUM,
  AFFILIATE_PLATFORMS,
  SPONSOR_TIERS,
  SPONSORED_INSIGHT_PREVIEW,
  BRANDED_CHALLENGE_PREVIEW,
} from '../data/ws-data-monetization.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function mountStore(gridEl, { recoEl, highlightSkuId } = {}) {
  const recoTarget = recoEl || document.getElementById('ws-store-reco');
  const recoSku = wsStorage.getRecommendedPlaybook() || WS_CONFIG.playbookSkus[0];

  if (recoTarget) {
    recoTarget.innerHTML = `
      <div class="ws-store-reco-banner">
        <div style="min-width:0;max-width:62ch;">
          <span class="ws-kicker">CONTEXTUAL RECOMMENDATION · แนะนำตามผลล่าสุดของคุณ</span>
          <h2 class="ws-h2" style="margin-top:6px;font-size:1.38rem;">${escapeHtml(recoSku.title)}</h2>
          <p style="font-size:0.9rem;margin:6px 0 0;color:var(--w-soft);">${escapeHtml(recoSku.summary)}</p>
        </div>
        <div class="ws-row">
          <span class="ws-sku-price">${escapeHtml(fmtTHB(recoSku.priceThb))}</span>
          <button type="button" class="ws-btn ws-btn-gold" data-add-cart="${escapeHtml(recoSku.id)}">เพิ่มลงตะกร้า</button>
        </div>
      </div>
    `;
    recoTarget.querySelectorAll('[data-add-cart]').forEach((btn) => {
      btn.addEventListener('click', () => addToCart(btn.getAttribute('data-add-cart')));
    });
  }

  if (!gridEl) return;

  const validHighlight = WS_CONFIG.playbookSkus.some((s) => s.id === highlightSkuId)
    ? highlightSkuId
    : '';

  gridEl.innerHTML = WS_CONFIG.playbookSkus.map((sku) => {
    const isHl = validHighlight && sku.id === validHighlight;
    return `
      <article class="ws-sku-card${isHl ? ' is-highlighted' : ''}" data-sku="${escapeHtml(sku.id)}"${isHl ? ' data-highlight="true"' : ''}>
        <div class="ws-row" style="justify-content:space-between;">
          <span class="ws-zone-tag">${escapeHtml(sku.tag)}</span>
          ${isHl ? '<span class="ws-badge ws-badge-gold">แนะนำสำหรับคุณ</span>' : ''}
        </div>
        <h3 class="ws-h3" style="color:var(--w);">${escapeHtml(sku.title)}</h3>
        <p style="font-size:0.88rem;color:var(--m);margin:0;">${escapeHtml(sku.summary)}</p>
        <div style="font-size:0.82rem;color:var(--w-soft);">${escapeHtml(sku.format)}</div>
        <div class="ws-sku-price-row" style="margin-top:auto;">
          <span class="ws-sku-price">${escapeHtml(fmtTHB(sku.priceThb))}</span>
          <span class="ws-sku-orig">${escapeHtml(fmtTHB(sku.originalThb))}</span>
        </div>
        <div class="ws-row">
          <button type="button" class="ws-btn ws-btn-gold ws-btn-sm" data-add-cart="${escapeHtml(sku.id)}">เพิ่มลงตะกร้า</button>
          <button type="button" class="ws-btn ws-btn-outline ws-btn-sm" data-preview="${escapeHtml(sku.id)}">ดูสารบัญ / รายละเอียด</button>
        </div>
      </article>
    `;
  }).join('');

  gridEl.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', () => addToCart(btn.getAttribute('data-add-cart')));
  });

  gridEl.querySelectorAll('[data-preview]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-preview');
      const sku = WS_CONFIG.playbookSkus.find((s) => s.id === id);
      if (!sku) return;
      const items = PLAYBOOK_CURRICULUM[id] || [];
      wsSfx.play('pop');
      openModal(
        `
          <div class="ws-stack">
            <span class="ws-badge ws-badge-gold" style="width:max-content;">${escapeHtml(sku.format)}</span>
            <p style="font-size:0.94rem;margin:0;">${escapeHtml(sku.summary)}</p>
            <div style="font-size:0.86rem;color:var(--m);">เหมาะสำหรับ: ${escapeHtml(sku.targetAudience)}</div>
            <ul class="ws-curr-list">
              ${items.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}
            </ul>
            <div class="ws-row" style="justify-content:space-between;padding-top:8px;">
              <span class="ws-sku-price">${escapeHtml(fmtTHB(sku.priceThb))}</span>
              <button type="button" class="ws-btn ws-btn-gold" data-modal-add="${escapeHtml(sku.id)}">เพิ่มลงตะกร้า</button>
            </div>
            <span class="ws-badge ws-badge-disc" style="width:max-content;">${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
          </div>
        `,
        { title: sku.title, kicker: 'CURRICULUM PREVIEW' }
      );
      const modalAdd = document.querySelector(`[data-modal-add="${sku.id}"]`);
      if (modalAdd) {
        modalAdd.addEventListener('click', () => addToCart(sku.id));
      }
    });
  });
}

export function mountAffiliates(affEl) {
  if (!affEl) return;
  affEl.innerHTML = AFFILIATE_PLATFORMS.map(
    (p) => `
      <article class="ws-aff-card">
        <div class="ws-row" style="justify-content:space-between;">
          <span class="ws-zone-tag">${escapeHtml(p.category)}</span>
          <span class="ws-badge ws-badge-sponsor">${escapeHtml('ลิงก์พันธมิตร')}</span>
        </div>
        <h3 class="ws-h3" style="color:var(--w);">${escapeHtml(p.name)}</h3>
        <p style="font-size:0.88rem;color:var(--w-soft);margin:0;">${escapeHtml(p.summary)}</p>
        <p class="ws-muted" style="font-size:0.8rem;margin:0;">${escapeHtml(p.regulation)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</p>
        <div style="margin-top:auto;padding-top:6px;">
          <a class="ws-btn ws-btn-outline ws-btn-sm" href="${p.href}">${escapeHtml(p.ctaLabel)}</a>
        </div>
      </article>
    `
  ).join('');
}

export function mountMediaKit({ estimatorEl, sponsoredEl, brandedEl, composerEl } = {}) {
  // Interactive Sponsorship Estimator
  if (estimatorEl) {
    estimatorEl.innerHTML = `
      <div class="ws-card ws-est-grid">
        <div class="ws-stack">
          <div>
            <span class="ws-kicker">SPONSORSHIP ESTIMATOR</span>
            <h2 class="ws-h2" style="margin-top:6px;">ประเมินงบประมาณและการเข้าถึงแคมเปญ</h2>
          </div>

          <div class="ws-form-field">
            <label class="ws-form-label" for="ws-est-tier">รูปแบบแพ็กเกจหลัก</label>
            <select id="ws-est-tier" class="ws-select">
              ${SPONSOR_TIERS.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`).join('')}
            </select>
          </div>

          <div class="ws-form-field">
            <label class="ws-form-label" for="ws-est-qty" style="display:flex;justify-content:space-between;">
              <span>จำนวนรอบแคมเปญ (Episode / เดือน)</span>
              <strong id="ws-est-qty-lbl" class="ws-num ws-champagne">2 รอบ</strong>
            </label>
            <input id="ws-est-qty" class="ws-range-slider" type="range" min="1" max="12" step="1" value="2" />
          </div>

          <label class="ws-checkbox-row">
            <input id="ws-est-addon" type="checkbox" />
            <span>เพิ่มหน้า Branded Quiz Challenge + รายงานสรุปการมีส่วนร่วม (+฿25,000 / รอบ)</span>
          </label>
        </div>

        <div class="ws-est-output">
          <span class="ws-kicker">ESTIMATED INVESTMENT</span>
          <div id="ws-est-budget" class="ws-est-big">฿90,000</div>
          <div class="ws-muted" style="font-size:0.86rem;">ประมาณการ Reach รวม: <strong id="ws-est-reach" class="ws-num ws-champagne">170,000</strong> ครั้ง</div>
          <div class="ws-muted" style="font-size:0.86rem;">ระยะเวลาเฉลี่ยบนหน้า Interactive: <strong class="ws-num ws-gold">9–15 นาที</strong></div>
          <span class="ws-badge ws-badge-hypo" style="width:max-content;">สถานการณ์สมมติ · ประมาณการเบื้องต้น</span>
        </div>
      </div>
    `;

    const tierSel = estimatorEl.querySelector('#ws-est-tier');
    const qtyRange = estimatorEl.querySelector('#ws-est-qty');
    const addonCb = estimatorEl.querySelector('#ws-est-addon');

    const recalc = () => {
      const tier = SPONSOR_TIERS.find((t) => t.id === tierSel?.value) || SPONSOR_TIERS[0];
      const qtyRaw = Number(qtyRange?.value ?? 1);
      const qty = Number.isFinite(qtyRaw) ? Math.min(12, Math.max(1, Math.round(qtyRaw))) : 1;
      const addon = Boolean(addonCb?.checked);
      const discount = qty >= 6 ? 0.88 : qty >= 3 ? 0.94 : 1;
      const totalBudget = Math.round((tier.basePrice + (addon ? 25000 : 0)) * qty * discount);
      const totalReach = Math.round((tier.baseReach + (addon ? 65000 : 0)) * qty);

      const ql = estimatorEl.querySelector('#ws-est-qty-lbl');
      const bl = estimatorEl.querySelector('#ws-est-budget');
      const rl = estimatorEl.querySelector('#ws-est-reach');
      if (ql) ql.textContent = `${qty} รอบ`;
      if (bl) bl.textContent = fmtTHB(totalBudget);
      if (rl) rl.textContent = totalReach.toLocaleString('en-US');
    };

    tierSel?.addEventListener('change', recalc);
    qtyRange?.addEventListener('input', recalc);
    addonCb?.addEventListener('change', recalc);
    recalc();
  }

  // Sponsored Insight Preview
  if (sponsoredEl) {
    sponsoredEl.innerHTML = `
      <div class="ws-row" style="justify-content:space-between;">
        <span class="ws-badge ws-badge-sponsor">${escapeHtml(SPONSORED_INSIGHT_PREVIEW.badge)}</span>
        <span class="ws-muted" style="font-size:0.78rem;">แยกจากข่าวอิสระชัดเจน</span>
      </div>
      <h3 class="ws-h3" style="color:var(--w);">${escapeHtml(SPONSORED_INSIGHT_PREVIEW.title)}</h3>
      <p style="font-size:0.9rem;color:var(--w-soft);margin:0;">${escapeHtml(SPONSORED_INSIGHT_PREVIEW.summary)}</p>
      <div class="ws-muted" style="font-size:0.82rem;margin-top:auto;">${escapeHtml(SPONSORED_INSIGHT_PREVIEW.metrics)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</div>
    `;
  }

  // Branded Game Challenge Preview
  if (brandedEl) {
    brandedEl.innerHTML = `
      <span class="ws-kicker">${escapeHtml(BRANDED_CHALLENGE_PREVIEW.kicker)}</span>
      <h3 class="ws-h3" style="color:var(--w);">${escapeHtml(BRANDED_CHALLENGE_PREVIEW.title)}</h3>
      <p style="font-size:0.9rem;color:var(--w-soft);margin:0;">${escapeHtml(BRANDED_CHALLENGE_PREVIEW.summary)}</p>
      <div class="ws-muted" style="font-size:0.82rem;margin-top:auto;">${escapeHtml(BRANDED_CHALLENGE_PREVIEW.metrics)} · ${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</div>
    `;
  }

  // Sponsor Inquiry Composer
  if (composerEl) {
    composerEl.innerHTML = `
      <div class="ws-card ws-stack">
        <div>
          <span class="ws-kicker">B2B SPONSOR INQUIRY COMPOSER</span>
          <h2 class="ws-h2" style="margin-top:6px;">ส่งรายละเอียดแคมเปญเพื่อให้ทีมติดต่อกลับ</h2>
        </div>

        <div id="ws-sponsor-err" class="ws-form-error" role="alert" hidden></div>
        <div id="ws-sponsor-ok" class="ws-order-box" hidden></div>

        <form id="ws-sponsor-form" novalidate class="ws-stack">
          <div class="ws-form-grid-2">
            <div class="ws-form-field">
              <label class="ws-form-label" for="ws-sp-brand">ชื่อแบรนด์ / องค์กร</label>
              <input id="ws-sp-brand" class="ws-input" type="text" required placeholder="เช่น Acme Global Insights" />
            </div>
            <div class="ws-form-field">
              <label class="ws-form-label" for="ws-sp-email">อีเมลผู้ติดต่อ</label>
              <input id="ws-sp-email" class="ws-input" type="email" required placeholder="partner@company.com" />
            </div>
          </div>
          <div class="ws-form-field">
            <label class="ws-form-label" for="ws-sp-note">งบประมาณโดยประมาณ หรือเป้าหมายแคมเปญ</label>
            <textarea id="ws-sp-note" class="ws-textarea" rows="3" placeholder="ระบุช่วงเวลาแคมเปญ หรือรูปแบบ Sponsored Insight / Branded Game ที่สนใจ"></textarea>
          </div>
          <div class="ws-row">
            <button type="submit" class="ws-btn ws-btn-gold">บันทึกร่างข้อเสนอพาร์ทเนอร์</button>
            <span class="ws-muted" style="font-size:0.82rem;">ข้อมูลเก็บเป็นร่างในเบราว์เซอร์เพื่อทดสอบ · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
          </div>
        </form>
      </div>
    `;

    const form = composerEl.querySelector('#ws-sponsor-form');
    const errEl = composerEl.querySelector('#ws-sponsor-err');
    const okEl = composerEl.querySelector('#ws-sponsor-ok');

    if (form && errEl && okEl) {
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        errEl.hidden = true;
        okEl.hidden = true;
        const brand = (composerEl.querySelector('#ws-sp-brand')?.value || '').trim();
        const email = (composerEl.querySelector('#ws-sp-email')?.value || '').trim();
        const note = (composerEl.querySelector('#ws-sp-note')?.value || '').trim();

        if (brand.length < 2) {
          errEl.textContent = 'กรุณากรอกชื่อแบรนด์หรือองค์กรอย่างน้อย 2 ตัวอักษร';
          errEl.hidden = false;
          wsSfx.play('error');
          return;
        }
        if (!EMAIL_RE.test(email)) {
          errEl.textContent = 'กรุณากรอกอีเมลติดต่อให้ถูกต้อง';
          errEl.hidden = false;
          wsSfx.play('error');
          return;
        }

        const draft = wsStorage.saveSponsorDraft({ brand, email, note });
        wsSfx.play('success');
        okEl.innerHTML = `
          <span class="ws-kicker">DRAFT SAVED</span>
          <div style="font-weight:700;color:var(--y);">บันทึกร่างข้อเสนอสำหรับ ${escapeHtml(draft.brand)} เรียบร้อยแล้ว</div>
          <div class="ws-muted" style="font-size:0.84rem;">ผู้ติดต่อ: ${escapeHtml(draft.email)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</div>
        `;
        okEl.hidden = false;
        showToast('บันทึกร่างข้อเสนอพาร์ทเนอร์เรียบร้อยแล้ว', 'gold');
      });
    }
  }
}

export function mountLeadSection(leadEl) {
  if (!leadEl) return;
  leadEl.innerHTML = `
    <div class="ws-card ws-stack">
      <div>
        <span class="ws-kicker">A1 DAILY BRIEF · LEAD FUNNEL</span>
        <h2 class="ws-h2" style="margin-top:6px;">รับสรุปข่าว Global-6 3 รอบ/วัน ทาง LINE OA หรืออีเมล</h2>
        <p class="ws-muted" style="font-size:0.9rem;margin:6px 0 0;">ไม่มีค่าใช้จ่าย ยกเลิกได้ทุกเมื่อ · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</p>
      </div>

      <div id="ws-lead-sec-err" class="ws-form-error" role="alert" hidden></div>
      <div id="ws-lead-sec-ok" class="ws-order-box" hidden></div>

      <form id="ws-lead-sec-form" novalidate class="ws-stack">
        <div class="ws-form-grid-2">
          <div class="ws-form-field">
            <label class="ws-form-label" for="ws-lsec-name">ชื่อที่ใช้เรียก</label>
            <input id="ws-lsec-name" class="ws-input" type="text" required placeholder="เช่น ต้นกล้า / พิมพ์ชนก" />
          </div>
          <div class="ws-form-field">
            <label class="ws-form-label" for="ws-lsec-email">อีเมลสำหรับรับสรุปข่าว</label>
            <input id="ws-lsec-email" class="ws-input" type="email" required placeholder="reader@example.com" />
          </div>
        </div>
        <div class="ws-row">
          <button type="submit" class="ws-btn ws-btn-gold">สมัครรับสรุปข่าว A1 Daily Brief</button>
        </div>
      </form>
    </div>
  `;

  const form = leadEl.querySelector('#ws-lead-sec-form');
  const errEl = leadEl.querySelector('#ws-lead-sec-err');
  const okEl = leadEl.querySelector('#ws-lead-sec-ok');

  if (form && errEl && okEl) {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      errEl.hidden = true;
      okEl.hidden = true;
      const name = (leadEl.querySelector('#ws-lsec-name')?.value || '').trim();
      const email = (leadEl.querySelector('#ws-lsec-email')?.value || '').trim();

      if (name.length < 2) {
        errEl.textContent = 'กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร';
        errEl.hidden = false;
        wsSfx.play('error');
        return;
      }
      if (!EMAIL_RE.test(email)) {
        errEl.textContent = 'กรุณากรอกรูปแบบอีเมลให้ถูกต้อง (เช่น name@example.com)';
        errEl.hidden = false;
        wsSfx.play('error');
        return;
      }

      const saved = wsStorage.saveLead({ name, channel: 'Email', contact: email, topic: 'A1 Daily Brief', consent: true });
      wsSfx.play('success');
      okEl.innerHTML = `
        <span class="ws-kicker">SUBSCRIBED</span>
        <div style="font-weight:700;color:var(--y);">ลงทะเบียนเรียบร้อยแล้ว: ${escapeHtml(saved.name)}</div>
        <div class="ws-muted" style="font-size:0.84rem;">อีเมล: ${escapeHtml(saved.contact)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</div>
      `;
      okEl.hidden = false;
      showToast('ลงทะเบียนรับสรุปข่าว A1 Daily Brief สำเร็จ', 'gold');
    });
  }
}
