/**
 * Wealth Say — Salary-to-Freedom RPG Engine
 * Pure stepRpgQuarter() simulation + accessible UI controller + Weakness Diagnostic + Share Card
 */

import { WS_CONFIG, fmtTHB } from '../core/ws-config.js';
import { wsStorage } from '../core/ws-storage.js';
import { wsSfx } from '../core/ws-sfx.js';
import { wsShareCard } from '../core/ws-share-card.js';
import { RPG_ARCHETYPES, RPG_HORIZONS, RPG_ACTIONS, RPG_EVENTS } from '../data/ws-data-rpg.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function finiteNonNeg(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function clamp(val, lo, hi) {
  const n = Number(val);
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}

function findSku(skuId) {
  return WS_CONFIG.playbookSkus.find((s) => s.id === skuId) || WS_CONFIG.playbookSkus[0];
}

/**
 * Pure simulation step for 1 quarter (3 months). Zero DOM/storage side effects.
 */
export function stepRpgQuarter(simState, actionId, event) {
  const s = simState;
  const income = finiteNonNeg(s.income, 18000);
  const expenses = finiteNonNeg(s.expenses, 12000);
  const quarterlySurplus = Math.max(1500, (income - expenses) * 3);

  let cash = finiteNonNeg(s.cash, 0);
  let debt = finiteNonNeg(s.debt, 0);
  let portfolio = finiteNonNeg(s.portfolio, 0);
  let nextIncome = income;
  let stress = clamp(s.stress, 0, 100);

  // Quarterly interest on existing debt (~4.5% per quarter for high-interest consumer debt)
  const debtInterest = Math.round(debt * 0.045);
  debt += debtInterest;

  let actionNote = '';
  if (actionId === 'build-reserve') {
    cash += quarterlySurplus * 0.9;
    stress -= 9;
    actionNote = `กันเงินสำรองฉุกเฉิน +${fmtTHB(quarterlySurplus * 0.9)}`;
  } else if (actionId === 'pay-debt') {
    const payment = Math.min(debt, quarterlySurplus * 0.95 + cash * 0.15);
    const fromCash = Math.max(0, payment - quarterlySurplus * 0.95);
    debt = Math.max(0, debt - payment);
    cash = Math.max(0, cash - fromCash);
    cash += Math.max(0, quarterlySurplus * 0.95 - payment);
    stress -= debt === 0 ? 12 : 4;
    actionNote = payment > 0 ? `ชำระหนี้ลดต้น ${fmtTHB(payment)}` : 'ปลอดหนี้แล้ว โอนเข้าเงินสำรองแทน';
  } else if (actionId === 'upskill-income') {
    const boost = 1400;
    nextIncome += boost;
    cash += quarterlySurplus * 0.35;
    stress += 5;
    actionNote = `อัปสกิลสำเร็จ รายได้ต่อเดือน +${fmtTHB(boost)}`;
  } else {
    // invest-global6
    const contrib = quarterlySurplus * 0.78;
    portfolio += contrib;
    cash += quarterlySurplus * 0.22;
    stress += 2;
    actionNote = `ทยอยสะสม Global-6 +${fmtTHB(contrib)}`;
  }

  // Apply quarter macro/life event safely
  const ev = event || RPG_EVENTS[0];
  cash += Number(ev.cashDelta) || 0;
  nextIncome = Math.max(12000, nextIncome + (Number(ev.incomeDelta) || 0));
  const pf = Number.isFinite(Number(ev.portFactor)) ? Number(ev.portFactor) : 1;
  portfolio = Math.max(0, portfolio * pf);
  stress = clamp(stress + (Number(ev.stressDelta) || 0), 0, 100);

  // If cash drops below 0, borrow shortfall into debt (never negative cash)
  if (cash < 0) {
    debt += Math.abs(cash);
    cash = 0;
    stress = clamp(stress + 8, 0, 100);
  }

  const netWorth = Math.round(cash + portfolio - debt);
  const runwayMonths = expenses > 0 ? Math.min(36, Math.round((cash / expenses) * 10) / 10) : 0;

  return {
    quarter: (s.quarter || 0) + 1,
    totalQuarters: s.totalQuarters || 12,
    income: Math.round(nextIncome),
    expenses: Math.round(expenses),
    cash: Math.round(cash),
    debt: Math.round(debt),
    portfolio: Math.round(portfolio),
    stress: Math.round(stress),
    netWorth,
    runwayMonths,
    actionNote,
    eventTitle: ev.title,
    eventDetail: ev.detail,
  };
}

function diagnoseWeakness(sim) {
  if (sim.debt > sim.income * 2) {
    return {
      weaknessTag: 'debt-cashflow',
      label: 'ภาระหนี้สูงกว่า 2 เท่าของรายได้ต่อเดือน',
      advice: 'ควรจัดลำดับกันเงินสำรองขั้นต่ำ 1–2 เดือน แล้วเร่งตัดหนี้ดอกเบี้ยสูงก่อนเพิ่มสัดส่วนสินทรัพย์ผันผวน',
      recommendedSku: 'pb-cashflow-os',
    };
  }
  if (sim.runwayMonths < 3) {
    return {
      weaknessTag: 'emergency-cash',
      label: 'เงินสำรองฉุกเฉิน (Runway) ต่ำกว่า 3 เดือน',
      advice: 'การไม่มีเงินสดกันชนทำให้ต้องขายสินทรัพย์ยามตลาดย่อตัว ควรตั้งระบบออมเงินสำรองอัตโนมัติให้ครบ 6 เดือน',
      recommendedSku: 'pb-cashflow-os',
    };
  }
  if (sim.stress >= 68) {
    return {
      weaknessTag: 'stress-emotion',
      label: 'ระดับความเครียดสะสมสูงเกินเกณฑ์สมดุล',
      advice: 'ความเครียดสูงมักทำให้ตัดสินใจด้วยอารมณ์ FOMO หรือ Panic ควรใช้ Decision Journal และลดภาระความผันผวนลง',
      recommendedSku: 'pb-crisis-journal',
    };
  }
  return {
    weaknessTag: 'risk-sizing',
    label: 'ฐานะการเงินเริ่มมั่นคง พร้อมยกระดับการคุมความเสี่ยงพอร์ต',
    advice: 'ต่อยอดจากวินัยเงินสำรองไปสู่การจัดสัดส่วน Global-6 และการคุม Drawdown ด้วย ATR (N) อย่างเป็นระบบ',
    recommendedSku: 'pb-global-risk',
  };
}

function buildProgressionSvg(history) {
  const pts = history.length > 0 ? history : [0];
  const W = 720;
  const H = 220;
  const padL = 62;
  const padR = 20;
  const padT = 22;
  const padB = 34;

  const minV = Math.min(0, ...pts);
  const maxV = Math.max(10000, ...pts);
  const span = Math.max(1, maxV - minV);

  const xOf = (i) => padL + (pts.length <= 1 ? 0 : (i / (pts.length - 1)) * (W - padL - padR));
  const yOf = (v) => padT + (1 - (v - minV) / span) * (H - padT - padB);

  const poly = pts.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const area = `${padL},${yOf(0).toFixed(1)} ${poly} ${xOf(pts.length - 1).toFixed(1)},${yOf(0).toFixed(1)}`;
  const zeroY = yOf(0).toFixed(1);

  return `
    <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="กราฟความมั่งคั่งสุทธิจำลองรายไตรมาส">
      <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--line)" stroke-width="1" stroke-dasharray="4 4" />
      <line x1="${padL}" y1="${zeroY}" x2="${W - padR}" y2="${zeroY}" stroke="var(--m)" stroke-width="1.2" />
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="var(--line)" stroke-width="1.2" />
      <polygon points="${area}" fill="var(--g)" fill-opacity="0.16" />
      <polyline points="${poly}" fill="none" stroke="var(--g)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
      <circle cx="${xOf(pts.length - 1).toFixed(1)}" cy="${yOf(pts[pts.length - 1]).toFixed(1)}" r="5" fill="var(--y)" />
      <text x="${padL - 8}" y="${padT + 4}" text-anchor="end" fill="var(--m)" font-size="11" font-family="Kanit, sans-serif">${escapeHtml(fmtTHB(maxV))}</text>
      <text x="${padL - 8}" y="${Number(zeroY) + 4}" text-anchor="end" fill="var(--m)" font-size="11" font-family="Kanit, sans-serif">฿0</text>
      <text x="${padL}" y="${H - 10}" fill="var(--m)" font-size="11" font-family="IBM Plex Sans Thai, sans-serif">เริ่มต้น</text>
      <text x="${W - padR}" y="${H - 10}" text-anchor="end" fill="var(--y)" font-size="11" font-family="IBM Plex Sans Thai, sans-serif">จบเกม (Q${pts.length - 1})</text>
    </svg>
  `;
}

export function createRpgController(rootEl, { initialArchetypeId } = {}) {
  if (!rootEl) return null;

  const setupEl = document.getElementById('ws-rpg-setup');
  const stageEl = document.getElementById('ws-rpg-stage');
  const resultEl = document.getElementById('ws-rpg-result');
  const gaugesEl = document.getElementById('ws-rpg-gauges');
  const actionsEl = document.getElementById('ws-rpg-actions');
  const logEl = document.getElementById('ws-rpg-event-log');
  const shareBtn = document.getElementById('ws-rpg-share-btn');

  let selectedArchId = RPG_ARCHETYPES.some((a) => a.id === initialArchetypeId)
    ? initialArchetypeId
    : RPG_ARCHETYPES[0].id;
  let selectedHorizon = RPG_HORIZONS[0];
  let sim = null;
  let history = [];
  let logs = [];
  let turnLocked = false;
  let completedRecorded = false;
  let lastResultPayload = null;

  function pickEvent(quarterIdx, archId) {
    const offset = archId === 'arch-25k-freelance' ? 3 : archId === 'arch-0-restart' ? 1 : 0;
    return RPG_EVENTS[(quarterIdx + offset) % RPG_EVENTS.length];
  }

  function setScreen(which) {
    if (setupEl) setupEl.hidden = which !== 'setup';
    if (stageEl) stageEl.hidden = which !== 'stage';
    if (resultEl) resultEl.hidden = which !== 'result';
    if (logEl) logEl.hidden = which === 'setup';
  }

  function renderSetup() {
    setScreen('setup');
    if (!setupEl) return;

    const archHtml = RPG_ARCHETYPES.map((a) => {
      const sel = a.id === selectedArchId;
      return `
        <button type="button" class="ws-rpg-arch-btn${sel ? ' is-selected' : ''}" data-archetype="${escapeHtml(a.id)}" aria-pressed="${String(sel)}">
          <span class="ws-zone-tag">${escapeHtml(a.shortLabel)}</span>
          <span class="ws-rpg-arch-title">${escapeHtml(a.title)}</span>
          <p style="font-size:0.86rem;color:var(--m);margin:0;">${escapeHtml(a.summary)}</p>
          <span class="ws-rpg-arch-meta">เงินสด ${escapeHtml(fmtTHB(a.initial.cash))} · หนี้ ${escapeHtml(fmtTHB(a.initial.debt))}</span>
        </button>
      `;
    }).join('');

    const horHtml = RPG_HORIZONS.map((h) => {
      const sel = h.years === selectedHorizon.years;
      return `<button type="button" class="ws-rpg-horizon-btn${sel ? ' is-selected' : ''}" data-horizon="${h.years}" aria-pressed="${String(sel)}">${escapeHtml(h.label)} (${h.quarters} ไตรมาส)</button>`;
    }).join('');

    setupEl.innerHTML = `
      <div class="ws-card ws-stack">
        <div class="ws-eyebrow-row" style="margin-bottom:0;">
          <div>
            <span class="ws-kicker">STEP 1 · เลือกจุดเริ่มต้นชีวิต (สถานการณ์สมมติ)</span>
            <h2 class="ws-h2" style="margin-top:6px;">คุณอยากจำลองเส้นทางการเงินของใคร?</h2>
          </div>
          <span class="ws-badge ws-badge-hypo">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>
        </div>

        <div class="ws-rpg-grid-3">${archHtml}</div>

        <hr class="ws-rule" style="margin:6px 0;" />

        <div class="ws-row" style="justify-content:space-between;align-items:flex-end;">
          <div>
            <span class="ws-kicker">STEP 2 · เลือกระยะเวลาจำลอง</span>
            <div class="ws-rpg-horizon-row" role="group" aria-label="เลือกระยะเวลาจำลอง">
              ${horHtml}
            </div>
          </div>
          <button type="button" class="ws-btn ws-btn-gold" data-rpg-start>เริ่มจำลองเส้นทาง</button>
        </div>
      </div>
    `;

    setupEl.querySelectorAll('[data-archetype]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedArchId = btn.getAttribute('data-archetype') || RPG_ARCHETYPES[0].id;
        wsSfx.play('click');
        renderSetup();
      });
    });

    setupEl.querySelectorAll('[data-horizon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const y = Number(btn.getAttribute('data-horizon'));
        selectedHorizon = RPG_HORIZONS.find((h) => h.years === y) || RPG_HORIZONS[0];
        wsSfx.play('click');
        renderSetup();
      });
    });

    const startBtn = setupEl.querySelector('[data-rpg-start]');
    if (startBtn) {
      startBtn.addEventListener('click', startGame);
    }
  }

  function renderLog() {
    if (!logEl) return;
    if (logs.length === 0) {
      logEl.innerHTML = `
        <span class="ws-kicker">EVENT LOG</span>
        <p class="ws-muted" style="font-size:0.86rem;margin:6px 0 0;">เลือกการตัดสินใจในแต่ละไตรมาสเพื่อบันทึกเส้นทางการเงินของคุณ</p>
      `;
      return;
    }
    logEl.innerHTML = `
      <span class="ws-kicker">EVENT LOG (${logs.length} ไตรมาส)</span>
      <ul class="ws-rpg-log-list">
        ${logs
          .slice(0, 12)
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')}
      </ul>
    `;
  }

  function renderStage() {
    setScreen('stage');
    if (!sim) return;

    const currentEvent = pickEvent(sim.quarter, selectedArchId);
    const runwayPct = Math.min(100, Math.round((sim.runwayMonths / 6) * 100));
    const incomePct = Math.min(100, Math.round((sim.income / 60000) * 100));
    const portPct = Math.min(100, Math.round((sim.portfolio / 350000) * 100));

    if (gaugesEl) {
      gaugesEl.innerHTML = `
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">เงินสำรองฉุกเฉิน (${sim.runwayMonths.toFixed(1)} เดือน)</span>
          <span class="ws-gauge-val">${escapeHtml(fmtTHB(sim.cash))}</span>
          <div class="ws-gauge-bar"><i style="width:${runwayPct}%;"></i></div>
        </div>
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">รายได้ / ทักษะต่อเดือน</span>
          <span class="ws-gauge-val">${escapeHtml(fmtTHB(sim.income))}</span>
          <div class="ws-gauge-bar"><i style="width:${incomePct}%;"></i></div>
        </div>
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">พอร์ตสะสม Global-6</span>
          <span class="ws-gauge-val">${escapeHtml(fmtTHB(sim.portfolio))}</span>
          <div class="ws-gauge-bar"><i style="width:${portPct}%;"></i></div>
        </div>
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">ความเครียด / หนี้คงค้าง ${escapeHtml(fmtTHB(sim.debt))}</span>
          <span class="ws-gauge-val${sim.stress >= 65 ? ' ws-down' : ''}">${sim.stress} / 100</span>
          <div class="ws-gauge-bar is-stress"><i style="width:${sim.stress}%;"></i></div>
        </div>
      `;
    }

    const headEl = document.getElementById('ws-rpg-event-banner');
    if (headEl) {
      headEl.innerHTML = `
        <div class="ws-row" style="justify-content:space-between;">
          <span class="ws-kicker">ไตรมาสที่ ${sim.quarter + 1} / ${sim.totalQuarters} · ความมั่งคั่งสุทธิ ${escapeHtml(fmtTHB(sim.netWorth))}</span>
          <span class="ws-badge ws-badge-hypo">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>
        </div>
        <h2 class="ws-h2" style="font-size:clamp(1.2rem,2vw,1.5rem);">เหตุการณ์ประจำรอบ: ${escapeHtml(currentEvent.title)}</h2>
        <p style="font-size:0.9rem;margin:0;color:var(--w-soft);">${escapeHtml(currentEvent.detail)}</p>
      `;
    }

    if (actionsEl) {
      actionsEl.innerHTML = RPG_ACTIONS.map(
        (act) => `
          <button type="button" class="ws-rpg-action-btn" data-action-id="${escapeHtml(act.id)}">
            <span class="ws-rpg-action-title">${escapeHtml(act.title)}</span>
            <span class="ws-rpg-action-desc">${escapeHtml(act.desc)}</span>
          </button>
        `
      ).join('');

      actionsEl.querySelectorAll('[data-action-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (turnLocked || !sim) return;
          turnLocked = true;
          try {
            const aid = btn.getAttribute('data-action-id');
            const evObj = pickEvent(sim.quarter, selectedArchId);
            const next = stepRpgQuarter(sim, aid, evObj);
            sim = next;
            history.push(next.netWorth);
            logs.unshift(
              `Q${next.quarter}: ${next.actionNote} · เหตุการณ์ “${next.eventTitle}” → สุทธิ ${fmtTHB(next.netWorth)} (เครียด ${next.stress})`
            );
            wsSfx.play('pop');
            if (sim.quarter >= sim.totalQuarters) {
              finishGame();
            } else {
              renderStage();
              renderLog();
            }
          } finally {
            turnLocked = false;
          }
        });
      });
    }

    renderLog();
  }

  function finishGame() {
    setScreen('result');
    renderLog();

    const arch = RPG_ARCHETYPES.find((a) => a.id === selectedArchId) || RPG_ARCHETYPES[0];
    const diag = diagnoseWeakness(sim);
    const sku = findSku(diag.recommendedSku);

    if (!completedRecorded) {
      completedRecorded = true;
      const res = wsStorage.recordRpgResult(
        {
          archetypeId: arch.id,
          years: selectedHorizon.years,
          netWorth: sim.netWorth,
          cash: sim.cash,
          debt: sim.debt,
          portfolio: sim.portfolio,
          runwayMonths: sim.runwayMonths,
          stress: sim.stress,
          weaknessTag: diag.weaknessTag,
          recommendedSku: sku.id,
        },
        50,
        'rpg-finisher'
      );
      if (res.leveledUp) wsSfx.play('levelup');
      else wsSfx.play('success');
    }

    lastResultPayload = {
      kicker: `SALARY-TO-FREEDOM RPG · ${selectedHorizon.years} ปี`,
      title: arch.shortLabel,
      headline: fmtTHB(sim.netWorth),
      subtitle: `จุดพัฒนาสำคัญ: ${diag.label}`,
      stats: [
        { label: 'เงินสำรอง', value: `${sim.runwayMonths.toFixed(1)} ด.`, tone: 'gold' },
        { label: 'พอร์ต Global-6', value: fmtTHB(sim.portfolio), tone: 'gold' },
        { label: 'ความเครียด', value: `${sim.stress}/100`, tone: sim.stress >= 65 ? 'loss' : 'gold' },
      ],
      footnote: `สถานการณ์สมมติ · แนะนำ ${sku.title} (${fmtTHB(sku.priceThb)})`,
      isHypothetical: true,
      filename: 'wealth-say-salary-rpg.png',
    };

    if (!resultEl) return;

    const bodySlot = resultEl.querySelector('#ws-rpg-result-body') || resultEl;
    bodySlot.innerHTML = `
      <div class="ws-eyebrow-row" style="margin-bottom:0;">
        <div>
          <span class="ws-kicker">SIMULATION COMPLETE · +50 WEALTH IQ</span>
          <h2 class="ws-h2" style="margin-top:6px;">สรุปเส้นทางการเงิน ${selectedHorizon.years} ปี (${escapeHtml(arch.shortLabel)})</h2>
        </div>
        <span class="ws-badge ws-badge-hypo">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>
      </div>

      <div class="ws-rpg-gauges-grid">
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">ความมั่งคั่งสุทธิ</span>
          <span class="ws-gauge-val${sim.netWorth < 0 ? ' ws-down' : ''}">${escapeHtml(fmtTHB(sim.netWorth))}</span>
        </div>
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">เงินสำรองฉุกเฉิน</span>
          <span class="ws-gauge-val">${escapeHtml(fmtTHB(sim.cash))} (${sim.runwayMonths.toFixed(1)} ด.)</span>
        </div>
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">พอร์ตสะสม Global-6</span>
          <span class="ws-gauge-val">${escapeHtml(fmtTHB(sim.portfolio))}</span>
        </div>
        <div class="ws-gauge-box">
          <span class="ws-gauge-label">หนี้คงค้าง / ความเครียด</span>
          <span class="ws-gauge-val">${escapeHtml(fmtTHB(sim.debt))} · ${sim.stress}</span>
        </div>
      </div>

      <div class="ws-rpg-chart-wrap">${buildProgressionSvg(history)}</div>

      <div class="ws-quiz-feedback">
        <strong style="color:var(--y);">ผลการวิเคราะห์จุดพัฒนา (Diagnostic):</strong> ${escapeHtml(diag.label)} — ${escapeHtml(diag.advice)}
      </div>

      <div class="ws-rpg-reco-box">
        <div style="min-width:0;">
          <span class="ws-kicker">CONTEXTUAL PLAYBOOK MATCH</span>
          <div style="font-weight:700;font-size:1.06rem;color:var(--w);margin-top:2px;">${escapeHtml(sku.title)}</div>
          <div class="ws-muted" style="font-size:0.86rem;">${escapeHtml(fmtTHB(sku.priceThb))} · ${escapeHtml(sku.format)}</div>
        </div>
        <a class="ws-btn ws-btn-gold ws-btn-sm" href="./store.html?highlight=${encodeURIComponent(sku.id)}">ดู Playbook ที่เหมาะกับผลลัพธ์นี้</a>
      </div>

      <p class="ws-muted" style="font-size:0.82rem;margin:0;">
        ${escapeHtml(WS_CONFIG.brand.hypotheticalTag)} · ภาพประกอบเป็นกราฟิก ไม่ใช่ภาพบุคคลจริง · ${escapeHtml(WS_CONFIG.brand.disclaimer)}
      </p>
    `;

    // Bind restart cleanly
    const restartBtn = resultEl.querySelector('[data-rpg-restart]');
    if (restartBtn) {
      restartBtn.onclick = () => {
        wsSfx.play('click');
        renderSetup();
      };
    }

    if (shareBtn) {
      shareBtn.onclick = () => {
        if (lastResultPayload) wsShareCard.openShareCardModal(lastResultPayload);
      };
    }
  }

  function startGame() {
    const arch = RPG_ARCHETYPES.find((a) => a.id === selectedArchId) || RPG_ARCHETYPES[0];
    sim = {
      quarter: 0,
      totalQuarters: selectedHorizon.quarters,
      ...arch.initial,
      netWorth: arch.initial.cash + arch.initial.portfolio - arch.initial.debt,
      runwayMonths: Math.round((arch.initial.cash / arch.initial.expenses) * 10) / 10,
    };
    history = [sim.netWorth];
    logs = [`เริ่มต้น: ${arch.shortLabel} (${selectedHorizon.years} ปี) · สุทธิ ${fmtTHB(sim.netWorth)}`];
    completedRecorded = false;
    turnLocked = false;
    wsSfx.play('whoosh');
    renderStage();
  }

  renderSetup();
  return {
    startGame,
    reset: renderSetup,
  };
}
