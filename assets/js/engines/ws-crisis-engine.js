/**
 * Wealth Say — Market Crisis & Quant Discipline Arena Engine
 * Pure calcMaxDrawdown() & calcQuantDiscipline() + Blinded Arena Controller + SVG Curve + Share Card
 */

import { WS_CONFIG, fmtPct, fmtTHB } from '../core/ws-config.js';
import { wsStorage } from '../core/ws-storage.js';
import { wsSfx } from '../core/ws-sfx.js';
import { wsShareCard } from '../core/ws-share-card.js';
import { CRISIS_RULES, CRISIS_SCENARIOS, SYSTEMATIC_BENCHMARKS } from '../data/ws-data-crisis.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}

function findSku(skuId) {
  return WS_CONFIG.playbookSkus.find((s) => s.id === skuId) || WS_CONFIG.playbookSkus[0];
}

/**
 * Pure Max Drawdown calculation (%) from equity curve array.
 */
export function calcMaxDrawdown(curve) {
  if (!Array.isArray(curve) || curve.length === 0) return 0;
  let peak = Number(curve[0]) || 1;
  let maxDd = 0;
  for (const raw of curve) {
    const val = Number(raw);
    if (!Number.isFinite(val)) continue;
    if (val > peak) peak = val;
    if (peak > 0) {
      const dd = ((peak - val) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
  }
  return Math.round(maxDd * 10) / 10;
}

/**
 * Pure Quant Discipline score (0..100) rewarding low drawdown & rule adherence.
 */
export function calcQuantDiscipline({ maxDrawdownPct = 0, ruleBonusAvg = 10, concentrationPenalty = 0 } = {}) {
  const dd = clamp(maxDrawdownPct, 0, 100);
  const bonus = clamp(ruleBonusAvg, 0, 20);
  const pen = clamp(concentrationPenalty, 0, 30);
  const score = 88 - dd * 0.85 + bonus - pen;
  return Math.round(clamp(score, 0, 100));
}

function normalizeWeights(eqRaw, goldRaw, cashRaw) {
  const eq = clamp(eqRaw, 0, 100);
  const gold = clamp(goldRaw, 0, 100);
  const cash = clamp(cashRaw, 0, 100);
  const sum = eq + gold + cash;
  if (sum <= 0) {
    // 0% across all sliders safely maps to 100% defensive cash (zero NaN/division by 0)
    return { eq: 0, gold: 0, cash: 1 };
  }
  return { eq: eq / sum, gold: gold / sum, cash: cash / sum };
}

function buildEquitySvg(playerCurve, benchCurve) {
  const all = [...playerCurve, ...benchCurve];
  const W = 760;
  const H = 250;
  const padL = 56;
  const padR = 20;
  const padT = 24;
  const padB = 34;

  const minV = Math.min(40, ...all) - 4;
  const maxV = Math.max(115, ...all) + 4;
  const span = Math.max(1, maxV - minV);

  const xOf = (i, len) => padL + (len <= 1 ? 0 : (i / (len - 1)) * (W - padL - padR));
  const yOf = (v) => padT + (1 - (v - minV) / span) * (H - padT - padB);

  const pLine = playerCurve.map((v, i) => `${xOf(i, playerCurve.length).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const bLine = benchCurve.map((v, i) => `${xOf(i, benchCurve.length).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');

  return `
    <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="กราฟเปรียบเทียบพอร์ตจำลองของคุณกับเกณฑ์กระจายความเสี่ยง">
      <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--line)" stroke-width="1" stroke-dasharray="4 4" />
      <line x1="${padL}" y1="${yOf(100).toFixed(1)}" x2="${W - padR}" y2="${yOf(100).toFixed(1)}" stroke="var(--line)" stroke-width="1" />
      <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="var(--m)" stroke-width="1.2" />
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="var(--line)" stroke-width="1.2" />
      <polyline points="${bLine}" fill="none" stroke="var(--m)" stroke-width="2" stroke-dasharray="6 5" />
      <polyline points="${pLine}" fill="none" stroke="var(--g)" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" />
      <text x="${padL - 8}" y="${yOf(100) + 4}" text-anchor="end" fill="var(--m)" font-size="11" font-family="Kanit, sans-serif">100</text>
      <text x="${padL - 8}" y="${padT + 4}" text-anchor="end" fill="var(--m)" font-size="11" font-family="Kanit, sans-serif">${Math.round(maxV)}</text>
      <text x="${padL - 8}" y="${H - padB}" text-anchor="end" fill="var(--m)" font-size="11" font-family="Kanit, sans-serif">${Math.round(minV)}</text>
      <text x="${padL}" y="${H - 10}" fill="var(--m)" font-size="11" font-family="IBM Plex Sans Thai, sans-serif">เริ่มต้น</text>
      <text x="${padL + 90}" y="${H - 10}" fill="var(--g)" font-size="11" font-family="IBM Plex Sans Thai, sans-serif">■ พอร์ตคุณ</text>
      <text x="${padL + 175}" y="${H - 10}" fill="var(--m)" font-size="11" font-family="IBM Plex Sans Thai, sans-serif">--- เกณฑ์หุ้น 100%</text>
      <text x="${W - padR}" y="${H - 10}" text-anchor="end" fill="var(--y)" font-size="11" font-family="IBM Plex Sans Thai, sans-serif">จบสนาม</text>
    </svg>
  `;
}

export function createCrisisController(rootEl, { initialCrisisId } = {}) {
  if (!rootEl) return null;

  const setupEl = document.getElementById('ws-crisis-setup');
  const arenaEl = document.getElementById('ws-crisis-arena');
  const resultEl = document.getElementById('ws-crisis-result');
  const chartEl = document.getElementById('ws-crisis-chart');
  const benchEl = document.getElementById('ws-crisis-benchmark');
  const shareBtn = document.getElementById('ws-crisis-share-btn');

  let selectedCrisisId = CRISIS_SCENARIOS.some((c) => c.id === initialCrisisId)
    ? initialCrisisId
    : CRISIS_SCENARIOS[0].id;
  let activeScenario = null;
  let phaseIdx = 0;
  let playerCurve = [100];
  let benchCurve = [100];
  let ruleBonuses = [];
  let concPenalties = [];
  let selectedRuleId = CRISIS_RULES[0].id;
  let allocEq = 40;
  let allocGold = 30;
  let allocCash = 30;
  let phaseLocked = false;
  let completedRecorded = false;
  let lastSharePayload = null;

  function setScreen(which) {
    if (setupEl) setupEl.hidden = which !== 'setup';
    if (arenaEl) arenaEl.hidden = which !== 'arena';
    if (resultEl) resultEl.hidden = which !== 'result';
  }

  function renderSetup() {
    setScreen('setup');
    if (!setupEl) return;

    const cardsHtml = CRISIS_SCENARIOS.map((sc) => {
      const sel = sc.id === selectedCrisisId;
      return `
        <button type="button" class="ws-crisis-option-btn${sel ? ' is-selected' : ''}" data-crisis-id="${escapeHtml(sc.id)}" aria-pressed="${String(sel)}">
          <span class="ws-zone-tag">${escapeHtml(sc.blindedCode)} · ซ่อนปีจริง</span>
          <span class="ws-crisis-title">${escapeHtml(sc.blindedTitle)}</span>
          <p style="font-size:0.86rem;color:var(--m);margin:0;">${escapeHtml(sc.blindedBrief)}</p>
        </button>
      `;
    }).join('');

    setupEl.innerHTML = `
      <div class="ws-card ws-stack">
        <div class="ws-eyebrow-row" style="margin-bottom:0;">
          <div>
            <span class="ws-kicker">BLINDED HISTORICAL REGIMES</span>
            <h2 class="ws-h2" style="margin-top:6px;">เลือกสนามทดสอบแบบปิดปีจริง (4 สถานการณ์)</h2>
          </div>
          <span class="ws-badge ws-badge-hypo">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>
        </div>
        <div class="ws-crisis-grid-2">${cardsHtml}</div>
        <div class="ws-row" style="justify-content:space-between;">
          <span class="ws-muted" style="font-size:0.86rem;">ระบบจะเปิดเผยปีและตัวเลขจริงหลังคุณจบครบทั้ง 4 เฟส</span>
          <button type="button" class="ws-btn ws-btn-gold" data-crisis-start>เข้าสู่สนามจำลอง</button>
        </div>
      </div>
    `;

    setupEl.querySelectorAll('[data-crisis-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCrisisId = btn.getAttribute('data-crisis-id') || CRISIS_SCENARIOS[0].id;
        wsSfx.play('click');
        renderSetup();
      });
    });

    const startBtn = setupEl.querySelector('[data-crisis-start]');
    if (startBtn) {
      startBtn.addEventListener('click', startArena);
    }
  }

  function startArena() {
    activeScenario = CRISIS_SCENARIOS.find((c) => c.id === selectedCrisisId) || CRISIS_SCENARIOS[0];
    phaseIdx = 0;
    playerCurve = [100];
    benchCurve = [100];
    ruleBonuses = [];
    concPenalties = [];
    allocEq = 40;
    allocGold = 30;
    allocCash = 30;
    selectedRuleId = CRISIS_RULES[0].id;
    completedRecorded = false;
    phaseLocked = false;
    wsSfx.play('whoosh');
    renderArena();
  }

  function renderArena() {
    setScreen('arena');
    if (!arenaEl || !activeScenario) return;
    const phase = activeScenario.phases[phaseIdx];
    const curEquity = playerCurve[playerCurve.length - 1];
    const curDd = calcMaxDrawdown(playerCurve);

    const w = normalizeWeights(allocEq, allocGold, allocCash);

    arenaEl.innerHTML = `
      <div class="ws-card ws-stack">
        <div class="ws-row" style="justify-content:space-between;">
          <span class="ws-kicker">${escapeHtml(activeScenario.blindedCode)} · ${escapeHtml(phase.label)} / ${activeScenario.phases.length}</span>
          <span class="ws-badge ws-badge-hypo">ปิดปีจริง · ${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>
        </div>

        <h2 class="ws-h2" style="font-size:clamp(1.22rem,2vw,1.55rem);">${escapeHtml(phase.clue)}</h2>

        <div class="ws-crisis-metrics" style="grid-template-columns:repeat(2,minmax(0,1fr));">
          <div class="ws-crisis-metric-card">
            <div class="ws-gauge-label">ดัชนีพอร์ตจำลอง (เริ่ม 100)</div>
            <div class="ws-crisis-metric-val">${curEquity.toFixed(1)}</div>
          </div>
          <div class="ws-crisis-metric-card">
            <div class="ws-gauge-label">Max Drawdown ปัจจุบัน</div>
            <div class="ws-crisis-metric-val${curDd > 0 ? ' ws-down' : ''}">-${curDd.toFixed(1)}%</div>
          </div>
        </div>

        <div>
          <span class="ws-kicker" style="display:block;margin-bottom:10px;">ปรับน้ำหนักจัดสรรสินทรัพย์ (ปรับเป็น 0 ทั้งหมด = ถือเงินสด 100%)</span>
          <div class="ws-crisis-sliders">
            <div class="ws-crisis-slider-box">
              <label for="ws-alloc-eq" style="display:flex;justify-content:space-between;font-size:0.88rem;">
                <span>ดัชนีหุ้นโลก</span>
                <strong id="ws-alloc-eq-lbl" class="ws-num ws-champagne">${Math.round(w.eq * 100)}%</strong>
              </label>
              <input id="ws-alloc-eq" class="ws-range-slider" type="range" min="0" max="100" step="5" value="${allocEq}" />
            </div>
            <div class="ws-crisis-slider-box">
              <label for="ws-alloc-gold" style="display:flex;justify-content:space-between;font-size:0.88rem;">
                <span>ทองคำ</span>
                <strong id="ws-alloc-gold-lbl" class="ws-num ws-champagne">${Math.round(w.gold * 100)}%</strong>
              </label>
              <input id="ws-alloc-gold" class="ws-range-slider" type="range" min="0" max="100" step="5" value="${allocGold}" />
            </div>
            <div class="ws-crisis-slider-box">
              <label for="ws-alloc-cash" style="display:flex;justify-content:space-between;font-size:0.88rem;">
                <span>เงินสดสำรอง</span>
                <strong id="ws-alloc-cash-lbl" class="ws-num ws-champagne">${Math.round(w.cash * 100)}%</strong>
              </label>
              <input id="ws-alloc-cash" class="ws-range-slider" type="range" min="0" max="100" step="5" value="${allocCash}" />
            </div>
          </div>
        </div>

        <div>
          <span class="ws-kicker" style="display:block;margin-bottom:10px;">เลือกกฎวินัยความเสี่ยงประจำเฟส</span>
          <div class="ws-crisis-rules">
            ${CRISIS_RULES.map((r) => {
              const sel = r.id === selectedRuleId;
              return `
                <button type="button" class="ws-rule-btn${sel ? ' is-selected' : ''}" data-rule="${escapeHtml(r.id)}" aria-pressed="${String(sel)}">
                  <strong style="font-size:0.9rem;">${escapeHtml(r.title)}</strong>
                  <span style="font-size:0.8rem;color:var(--m);">${escapeHtml(r.desc)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="ws-row" style="justify-content:flex-end;">
          <button type="button" class="ws-btn ws-btn-gold" data-crisis-commit>
            ${phaseIdx + 1 >= activeScenario.phases.length ? 'สรุปผลและเฉลยสถานการณ์' : 'ยืนยันแผนเฟสนี้'}
          </button>
        </div>
      </div>
    `;

    const eqInp = arenaEl.querySelector('#ws-alloc-eq');
    const goldInp = arenaEl.querySelector('#ws-alloc-gold');
    const cashInp = arenaEl.querySelector('#ws-alloc-cash');

    const updateWeightLabels = () => {
      allocEq = clamp(eqInp?.value ?? 0, 0, 100);
      allocGold = clamp(goldInp?.value ?? 0, 0, 100);
      allocCash = clamp(cashInp?.value ?? 0, 0, 100);
      const nw = normalizeWeights(allocEq, allocGold, allocCash);
      const l1 = arenaEl.querySelector('#ws-alloc-eq-lbl');
      const l2 = arenaEl.querySelector('#ws-alloc-gold-lbl');
      const l3 = arenaEl.querySelector('#ws-alloc-cash-lbl');
      if (l1) l1.textContent = `${Math.round(nw.eq * 100)}%`;
      if (l2) l2.textContent = `${Math.round(nw.gold * 100)}%`;
      if (l3) l3.textContent = `${Math.round(nw.cash * 100)}%`;
    };

    [eqInp, goldInp, cashInp].forEach((inp) => {
      if (inp) inp.addEventListener('input', updateWeightLabels);
    });

    arenaEl.querySelectorAll('[data-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedRuleId = btn.getAttribute('data-rule') || CRISIS_RULES[0].id;
        arenaEl.querySelectorAll('[data-rule]').forEach((b) => {
          const isSel = b.getAttribute('data-rule') === selectedRuleId;
          b.classList.toggle('is-selected', isSel);
          b.setAttribute('aria-pressed', String(isSel));
        });
        wsSfx.play('click');
      });
    });

    const commitBtn = arenaEl.querySelector('[data-crisis-commit]');
    if (commitBtn) {
      commitBtn.addEventListener('click', () => {
        if (phaseLocked || !activeScenario) return;
        phaseLocked = true;
        try {
          updateWeightLabels();
          const nw = normalizeWeights(allocEq, allocGold, allocCash);
          const curPhase = activeScenario.phases[phaseIdx];
          const ruleObj = CRISIS_RULES.find((r) => r.id === selectedRuleId) || CRISIS_RULES[0];
          const rawRet = nw.eq * curPhase.eq + nw.gold * curPhase.gold + nw.cash * curPhase.cash;
          // Systematic cap mitigates severe equity downside slightly
          const mitigated =
            ruleObj.id === 'systematic-cap' && rawRet < 0 ? rawRet * 0.78 : rawRet;

          const prevEq = playerCurve[playerCurve.length - 1];
          const prevBench = benchCurve[benchCurve.length - 1];
          playerCurve.push(Math.max(10, prevEq * (1 + mitigated)));
          benchCurve.push(Math.max(10, prevBench * (1 + curPhase.eq)));
          ruleBonuses.push(ruleObj.bonus);
          concPenalties.push(nw.eq >= 0.85 ? 18 : nw.eq >= 0.7 ? 8 : 0);

          wsSfx.play(mitigated < -0.08 ? 'impact' : 'pop');
          phaseIdx += 1;

          if (phaseIdx >= activeScenario.phases.length) {
            renderResult();
          } else {
            renderArena();
          }
        } finally {
          phaseLocked = false;
        }
      });
    }
  }

  function renderResult() {
    setScreen('result');
    if (!activeScenario || !resultEl) return;

    const rev = activeScenario.reveal;
    const endEq = playerCurve[playerCurve.length - 1];
    const totalRetPct = endEq - 100;
    const maxDd = calcMaxDrawdown(playerCurve);
    const avgBonus = ruleBonuses.reduce((a, b) => a + b, 0) / Math.max(1, ruleBonuses.length);
    const avgPen = concPenalties.reduce((a, b) => a + b, 0) / Math.max(1, concPenalties.length);
    const discipline = calcQuantDiscipline({
      maxDrawdownPct: maxDd,
      ruleBonusAvg: avgBonus,
      concentrationPenalty: avgPen,
    });
    const sku = findSku(rev.recommendedSku);

    if (!completedRecorded) {
      completedRecorded = true;
      const res = wsStorage.recordCrisisResult(
        {
          crisisId: activeScenario.id,
          year: rev.year,
          returnPct: Math.round(totalRetPct * 10) / 10,
          maxDrawdownPct: maxDd,
          disciplineScore: discipline,
          recommendedSku: sku.id,
        },
        50,
        'crisis-survivor'
      );
      if (res.leveledUp) wsSfx.play('levelup');
      else wsSfx.play('success');
    }

    lastSharePayload = {
      kicker: `CRISIS ARENA · ${rev.year}`,
      title: rev.title,
      headline: `วินัย ${discipline}/100`,
      subtitle: `ผลตอบแทนจำลอง ${fmtPct(totalRetPct, 1)} · Max Drawdown -${maxDd.toFixed(1)}%`,
      stats: [
        { label: 'ผลตอบแทน', value: fmtPct(totalRetPct, 1), tone: totalRetPct < 0 ? 'loss' : 'gold' },
        { label: 'Max Drawdown', value: `-${maxDd.toFixed(1)}%`, tone: maxDd > 0 ? 'loss' : 'gold' },
        { label: 'วินัย Quant', value: `${discipline}/100`, tone: 'gold' },
      ],
      footnote: `เทียบเกณฑ์ Jim Simons & Turtle Traders · สถานการณ์สมมติ`,
      isHypothetical: true,
      filename: `wealth-say-crisis-${rev.year}.png`,
    };

    const headSlot = document.getElementById('ws-crisis-result-head');
    if (headSlot) {
      headSlot.innerHTML = `
        <div class="ws-reveal-banner">
          <div class="ws-row" style="justify-content:space-between;">
            <span class="ws-kicker">UNMASKED HISTORICAL CRISIS · +50 WEALTH IQ</span>
            <span class="ws-badge ws-badge-gold">${escapeHtml(rev.year)}</span>
          </div>
          <h2 class="ws-h2">${escapeHtml(rev.title)}</h2>
          <p style="font-size:0.94rem;margin:0;color:var(--w-soft);">${escapeHtml(rev.summary)}</p>
          <div class="ws-row" style="margin-top:4px;">
            ${rev.stats
              .map(
                (st) =>
                  `<span class="ws-badge ${st.tone === 'loss' ? 'ws-badge-disc' : 'ws-badge-gold'}">${escapeHtml(st.label)}: ${escapeHtml(st.val)}</span>`
              )
              .join('')}
          </div>
        </div>

        <div class="ws-crisis-metrics">
          <div class="ws-crisis-metric-card">
            <div class="ws-gauge-label">ผลตอบแทนจำลอง</div>
            <div class="ws-crisis-metric-val ${totalRetPct < 0 ? 'ws-down' : 'ws-up'}">${escapeHtml(fmtPct(totalRetPct, 1))}</div>
          </div>
          <div class="ws-crisis-metric-card">
            <div class="ws-gauge-label">Max Drawdown</div>
            <div class="ws-crisis-metric-val ${maxDd > 0 ? 'ws-down' : 'ws-up'}">-${maxDd.toFixed(1)}%</div>
          </div>
          <div class="ws-crisis-metric-card">
            <div class="ws-gauge-label">คะแนนวินัย Quant</div>
            <div class="ws-crisis-metric-val">${discipline} / 100</div>
          </div>
          <div class="ws-crisis-metric-card">
            <div class="ws-gauge-label">พอร์ตเทียบหุ้น 100%</div>
            <div class="ws-crisis-metric-val ws-down">${escapeHtml(fmtPct(benchCurve[benchCurve.length - 1] - 100, 1))}</div>
          </div>
        </div>

        <div class="ws-quiz-feedback">
          <strong style="color:var(--y);">บทเรียนสำคัญ:</strong> ${escapeHtml(rev.lesson)}
        </div>
      `;
    }

    if (chartEl) {
      chartEl.innerHTML = buildEquitySvg(playerCurve, benchCurve);
    }

    if (benchEl) {
      benchEl.innerHTML = `
        <span class="ws-kicker">SYSTEMATIC BENCHMARKS</span>
        <div class="ws-bench-grid" style="margin-top:8px;">
          ${SYSTEMATIC_BENCHMARKS.map(
            (b) => `
              <article class="ws-bench-card">
                <strong style="color:var(--y);font-size:1rem;">${escapeHtml(b.name)}</strong>
                <div class="ws-num" style="font-size:0.88rem;color:var(--w);font-weight:600;">${escapeHtml(b.metric)}</div>
                <p style="font-size:0.84rem;color:var(--m);margin:0;">${escapeHtml(b.note)}</p>
              </article>
            `
          ).join('')}
        </div>
        <div class="ws-row" style="justify-content:space-between;margin-top:12px;">
          <span class="ws-muted" style="font-size:0.84rem;">Playbook ที่แนะนำ: <strong style="color:var(--w);">${escapeHtml(sku.title)}</strong> (${escapeHtml(fmtTHB(sku.priceThb))})</span>
          <a class="ws-btn ws-btn-outline ws-btn-sm" href="./store.html?highlight=${encodeURIComponent(sku.id)}">ดู Playbook</a>
        </div>
      `;
    }

    const restartBtn = resultEl.querySelector('[data-crisis-restart]');
    if (restartBtn) {
      restartBtn.onclick = () => {
        wsSfx.play('click');
        renderSetup();
      };
    }

    if (shareBtn) {
      shareBtn.onclick = () => {
        if (lastSharePayload) wsShareCard.openShareCardModal(lastSharePayload);
      };
    }
  }

  renderSetup();
  return {
    startArena,
    reset: renderSetup,
  };
}
