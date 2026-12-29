/**
 * Wealth Say — Newsroom Engine
 * A1 3-Session Radar, Quant Glossary, Daily 3-Question Macro Quiz,
 * 5 Deep Case Studies Library & Interactive Article Lab (30s/Deep, Simulator, Dilemma)
 */

import { WS_CONFIG, fmtTHB, getTodayBkk } from '../core/ws-config.js';
import { wsStorage } from '../core/ws-storage.js';
import { wsSfx } from '../core/ws-sfx.js';
import { wsShareCard } from '../core/ws-share-card.js';
import { openModal, showToast } from '../core/ws-shell.js';
import { wsLiveMarket } from '../core/ws-live-market.js';
import { CASE_CATEGORIES, CASE_STUDIES } from '../data/ws-data-articles.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clampSimSalary(raw, min = 15000, max = 80000) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return min;
  return Math.min(Math.max(0, max), Math.max(0, n));
}

function findSku(skuId) {
  return WS_CONFIG.playbookSkus.find((s) => s.id === skuId) || WS_CONFIG.playbookSkus[0];
}

function getInitialSessionId() {
  try {
    const now = new Date();
    const bkkHours = (now.getUTCHours() + 7) % 24;
    if (bkkHours >= 5 && bkkHours < 14) return '08:00';
    if (bkkHours >= 14 && bkkHours < 19) return '16:00';
    return '20:00';
  } catch {
    return '08:00';
  }
}

let activeSessionId = getInitialSessionId();
let activeCategory = 'all';
let activeSlug = CASE_STUDIES[0].slug;
let radarContainerRef = null;
let tabsContainerRef = null;
let radarOnSessionChange = null;
let quantContainerRef = null;
let quizContainerRef = null;
let readerContainerRef = null;
let liveA1Subscribed = false;

function ensureLiveA1Subscription() {
  if (liveA1Subscribed) return;
  liveA1Subscribed = true;
  wsLiveMarket.subscribeLiveA1(() => {
    if (radarContainerRef) {
      mountA1Radar(radarContainerRef, {
        tabsEl: tabsContainerRef,
        onSessionChange: radarOnSessionChange,
      });
    }
    if (quantContainerRef) {
      mountQuantStrip(quantContainerRef);
    }
    if (quizContainerRef) {
      const hasUserSelection = Boolean(
        quizContainerRef.querySelector('#ws-daily-quiz-form input[type="radio"]:checked:not(:disabled)')
      );
      if (!hasUserSelection) {
        mountDailyQuiz(quizContainerRef);
      }
    }
  });
}

function renderA1RadarContent(radarEl, session) {
  const z0Html = session.zone0
    .map(
      (a) => `
        <li>
          <span class="${a.severity === 'high' ? 'ws-alert-sev-high' : 'ws-alert-sev-watch'}">[${escapeHtml(a.sevLabel)}]</span>
          <strong style="color:var(--w);">${escapeHtml(a.title)}</strong>
          <div class="ws-pulse-note">${escapeHtml(a.impact)}</div>
        </li>
      `
    )
    .join('');

  const z1Html = session.zone1
    .map(
      (row) => `
        <li>
          <div class="ws-pulse-row">
            <span class="ws-pulse-sym">${escapeHtml(row.sym)}</span>
            <span class="ws-pulse-val ${row.tone === 'down' ? 'ws-down' : 'ws-up'}">${escapeHtml(row.val)} · ${escapeHtml(row.delta)}</span>
          </div>
          <div class="ws-pulse-note">${escapeHtml(row.note)}</div>
        </li>
      `
    )
    .join('');

  const z3Html = session.zone3.map((idea) => `<li>${escapeHtml(idea)}</li>`).join('');

  radarEl.innerHTML = `
    <div class="ws-eyebrow-row">
      <div>
        <span class="ws-kicker">A1 GLOBAL RADAR · ${escapeHtml(session.label)}</span>
        <h2 class="ws-h2" style="margin-top:6px;">${escapeHtml(session.headline)}</h2>
      </div>
      <span class="ws-badge ws-badge-gold">${escapeHtml(session.dataDate)}</span>
    </div>
    <p class="ws-muted" style="font-size:0.9rem;margin-bottom:16px;">${escapeHtml(session.subtitle)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</p>

    <div class="ws-zone-grid">
      <article class="ws-zone-card">
        <span class="ws-zone-tag">ZONE 0 · ข่าวด่วนระดับโลก</span>
        <ul class="ws-zone-list">${z0Html}</ul>
      </article>

      <article class="ws-zone-card">
        <span class="ws-zone-tag">ZONE 1 · ตลาดสด Global-6 &amp; ทองแท่งไทย</span>
        <ul class="ws-zone-list">${z1Html}</ul>
      </article>

      <article class="ws-zone-card">
        <span class="ws-zone-tag">ZONE 2 · เคสศึกษาประจำรอบ</span>
        <h3 class="ws-h3">${escapeHtml(session.zone2.title)}</h3>
        <p style="font-size:0.92rem;line-height:1.65;">${escapeHtml(session.zone2.summary)}</p>
        <div style="margin-top:auto;">
          <a class="ws-btn ws-btn-outline ws-btn-sm" href="./newsroom.html?slug=${encodeURIComponent(session.zone2.slug)}#ws-article-reader">อ่านเคสศึกษานี้</a>
        </div>
      </article>

      <article class="ws-zone-card">
        <span class="ws-zone-tag">ZONE 3 · ไอเดียคอนเทนต์และมุมมองเชิงระบบ</span>
        <ul class="ws-zone-list">${z3Html}</ul>
      </article>
    </div>
  `;
}

export function mountA1Radar(radarEl, { tabsEl, onSessionChange } = {}) {
  if (!radarEl) return;
  radarContainerRef = radarEl;
  const tabsTarget = tabsEl || document.getElementById('ws-a1-session-tabs');
  tabsContainerRef = tabsTarget;
  if (typeof onSessionChange === 'function') {
    radarOnSessionChange = onSessionChange;
  }
  ensureLiveA1Subscription();

  const liveA1 = wsLiveMarket.getLiveA1Snapshot();
  const sessions = liveA1.sessions;

  const renderTabs = () => {
    if (!tabsTarget) return;
    tabsTarget.setAttribute('role', 'tablist');
    tabsTarget.innerHTML = sessions
      .map((s) => {
        const active = s.id === activeSessionId;
        return `<button type="button" role="tab" class="ws-tab-btn${active ? ' is-active' : ''}" data-session-id="${escapeHtml(s.id)}" aria-selected="${String(active)}">${escapeHtml(s.label)}</button>`;
      })
      .join('');

    tabsTarget.querySelectorAll('[data-session-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-session-id');
        if (!sid || sid === activeSessionId) return;
        activeSessionId = sid;
        wsSfx.play('click');
        renderTabs();
        const latestSessions = wsLiveMarket.getLiveA1Snapshot().sessions;
        const found = latestSessions.find((s) => s.id === activeSessionId) || latestSessions[0];
        renderA1RadarContent(radarEl, found);
        if (quizContainerRef) {
          mountDailyQuiz(quizContainerRef);
        }
        if (typeof radarOnSessionChange === 'function') radarOnSessionChange(found);
      });
    });
  };

  renderTabs();
  const current = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  renderA1RadarContent(radarEl, current);
}

export function mountQuantStrip(el) {
  if (!el) return;
  quantContainerRef = el;
  ensureLiveA1Subscription();

  const liveA1 = wsLiveMarket.getLiveA1Snapshot();
  const liveMarket = wsLiveMarket.getLiveMarketSnapshot();
  const quantList = liveA1.quantGlossary;
  const dateLabel = liveMarket.dataDateLabel || liveA1.dataDate;

  el.innerHTML = `
    <div class="ws-eyebrow-row">
      <div>
        <span class="ws-kicker">QUANT METRICS &amp; 1-CLICK GLOSSARY</span>
        <h2 class="ws-h2" style="margin-top:6px;">ตัวชี้วัดเชิงปริมาณ (คลิกคำศัพท์เพื่ออ่านคำอธิบายภาษาไทย)</h2>
      </div>
      <span class="ws-badge ws-badge-sponsor">${escapeHtml(dateLabel)}</span>
    </div>
    <div class="ws-quant-grid">
      ${quantList
        .map((g) => {
          const cls = g.tone === 'loss' ? 'ws-down' : g.tone === 'pending' ? 'ws-quant-pending' : 'ws-gold';
          return `
          <button type="button" class="ws-quant-btn" data-term="${escapeHtml(g.id)}" aria-label="อ่านความหมาย ${escapeHtml(g.term)}">
            <span class="ws-quant-term">${escapeHtml(g.term)}</span>
            <span class="ws-quant-val ${cls}">${escapeHtml(g.valueText)}</span>
            <span class="ws-quant-hint">${escapeHtml(g.hint)}</span>
          </button>
        `;
        })
        .join('')}
    </div>
  `;

  el.querySelectorAll('[data-term]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-term');
      const latestA1 = wsLiveMarket.getLiveA1Snapshot();
      const latestDate = wsLiveMarket.getLiveMarketSnapshot().dataDateLabel || latestA1.dataDate;
      const item = latestA1.quantGlossary.find((g) => g.id === id);
      if (!item) return;
      wsSfx.play('pop');
      openModal(
        `
          <div class="ws-stack">
            <div class="ws-badge ws-badge-gold" style="width:max-content;">${escapeHtml(item.term)} · ${escapeHtml(item.valueText)}</div>
            <p style="font-size:0.96rem;line-height:1.7;">${escapeHtml(item.definition)}</p>
            <div class="ws-quiz-feedback">
              <strong style="color:var(--y);">ตัวอย่างในบริบทตลาด:</strong> ${escapeHtml(item.example)}
            </div>
            <div class="ws-row">
              <span class="ws-badge ws-badge-disc">${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
              <span class="ws-muted" style="font-size:0.8rem;">${escapeHtml(latestDate)}</span>
            </div>
          </div>
        `,
        { title: item.titleTh, kicker: 'QUANT GLOSSARY · THAI' }
      );
    });
  });
}

export function mountDailyQuiz(el) {
  if (!el) return;
  quizContainerRef = el;
  ensureLiveA1Subscription();

  const liveA1 = wsLiveMarket.getLiveA1Snapshot();
  const quizzes = liveA1.dailyQuizzes;
  const sessionId = quizzes[activeSessionId] ? activeSessionId : '08:00';
  const questions = quizzes[sessionId];
  const today = getTodayBkk();
  const state = wsStorage.getState();
  const key = `${today}::${sessionId}`;
  const isCompletedToday = state.dailyQuiz.completedKeys.includes(key);
  const savedAnswers =
    isCompletedToday && state.dailyQuiz.sessionId === sessionId ? state.dailyQuiz.answers || {} : {};
  const savedScore =
    isCompletedToday && state.dailyQuiz.sessionId === sessionId ? state.dailyQuiz.score : null;

  const computeScore = (answersMap) => {
    let sc = 0;
    for (const q of questions) {
      if (Number(answersMap[q.id]) === q.correctIndex) sc += 1;
    }
    return sc;
  };

  const displayScore =
    savedScore !== null
      ? savedScore
      : isCompletedToday
        ? computeScore(state.dailyQuiz.answers || {})
        : null;

  const fieldsetsHtml = questions
    .map((q, qi) => {
      const pickedIdx = savedAnswers[q.id] !== undefined ? Number(savedAnswers[q.id]) : null;
      const optsHtml = q.options
        .map((opt, oi) => {
          let cls = 'ws-quiz-option';
          if (isCompletedToday) {
            if (oi === q.correctIndex) cls += ' is-correct';
            else if (pickedIdx === oi && oi !== q.correctIndex) cls += ' is-wrong';
          }
          const checked = pickedIdx === oi ? ' checked' : '';
          const disabled = isCompletedToday ? ' disabled' : '';
          return `
            <label class="${cls}">
              <input type="radio" name="quiz-${escapeHtml(sessionId)}-${escapeHtml(q.id)}" value="${oi}"${checked}${disabled} />
              <span>${escapeHtml(opt)}</span>
            </label>
          `;
        })
        .join('');

      const feedbackHtml = isCompletedToday
        ? `<div class="ws-quiz-feedback"><strong>เฉลย:</strong> ${escapeHtml(q.explanation)}</div>`
        : '';

      return `
        <fieldset class="ws-quiz-fieldset" data-question="${qi}" data-qid="${escapeHtml(q.id)}">
          <legend class="ws-quiz-legend">${qi + 1}. ${escapeHtml(q.question)}</legend>
          ${optsHtml}
          ${feedbackHtml}
        </fieldset>
      `;
    })
    .join('');

  el.innerHTML = `
    <div class="ws-quiz-card">
      <div class="ws-eyebrow-row" style="margin-bottom:0;">
        <div>
          <span class="ws-kicker">DAILY A1 MACRO QUIZ · ${escapeHtml(sessionId)} น.</span>
          <h2 class="ws-h2" style="margin-top:6px;">ควิซทบทวนความรู้ 3 ข้อประจำวัน</h2>
        </div>
        <span class="ws-badge ws-badge-gold">สูงสุด +90 Wealth IQ</span>
      </div>

      ${
        isCompletedToday
          ? `
            <div class="ws-quiz-result-box">
              <div>
                <div class="ws-muted" style="font-size:0.82rem;">บันทึกผลประจำวันที่ ${escapeHtml(today)} · รอบ ${escapeHtml(sessionId)} น. แล้ว</div>
                <div class="ws-quiz-score">${displayScore !== null ? `${displayScore} / 3` : 'เสร็จสิ้น'}</div>
              </div>
              <div class="ws-row">
                <button type="button" class="ws-btn ws-btn-gold ws-btn-sm" data-quiz-share>แชร์ผลควิซ 1080×1350</button>
                <span class="ws-badge ws-badge-disc">${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
              </div>
            </div>
          `
          : `<p class="ws-muted" style="font-size:0.9rem;margin:0;">ตอบครบทั้ง 3 ข้อเพื่อรับ Wealth IQ และต่อสตรีครายวัน (UTC+7) สูงสุด 1 ครั้งต่อรอบต่อวัน · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</p>`
      }

      <form id="ws-daily-quiz-form" novalidate>
        ${fieldsetsHtml}
        <div id="ws-quiz-err" class="ws-form-error" role="alert" style="margin-top:14px;" hidden></div>
        <div class="ws-row" style="margin-top:18px;">
          <button type="submit" class="ws-btn ws-btn-gold" ${isCompletedToday ? 'disabled' : ''}>
            ${isCompletedToday ? 'ส่งคำตอบของรอบนี้แล้ว' : 'ส่งคำตอบและตรวจคะแนน'}
          </button>
          <span class="ws-badge ws-badge-hypo">เพื่อการศึกษา · ไม่ใช้เงินจริง</span>
        </div>
      </form>
    </div>
  `;

  const shareBtn = el.querySelector('[data-quiz-share]');
  if (shareBtn) {
    shareBtn.addEventListener('click', () => {
      const snap = wsStorage.getState();
      const rk = wsStorage.getRank(snap.profile.wealthIq);
      const latestDate = wsLiveMarket.getLiveMarketSnapshot().dataDateLabel || liveA1.dataDate;
      wsShareCard.openShareCardModal({
        kicker: `DAILY A1 QUIZ · ${sessionId} น.`,
        title: 'ผลควิซอ่านตลาดโลก Wealth Say',
        headline: `คะแนน ${displayScore ?? 0} / 3`,
        subtitle: `สะสม Wealth IQ รวม ${snap.profile.wealthIq} คะแนน · แรงก์ ${rk.current.title}`,
        stats: [
          { label: 'คะแนนรอบนี้', value: `${displayScore ?? 0}/3`, tone: 'gold' },
          { label: 'Wealth IQ', value: String(snap.profile.wealthIq), tone: 'gold' },
          { label: 'Daily Streak', value: `${snap.profile.streakDays} วัน`, tone: 'gold' },
        ],
        footnote: `รอบ ${sessionId} น. · ${latestDate}`,
        isHypothetical: true,
        filename: 'wealth-say-daily-quiz.png',
      });
    });
  }

  const form = el.querySelector('#ws-daily-quiz-form');
  const errEl = el.querySelector('#ws-quiz-err');
  if (form && !isCompletedToday) {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (errEl) errEl.hidden = true;
      const answers = {};
      for (const q of questions) {
        const checked = form.querySelector(`input[name="quiz-${sessionId}-${q.id}"]:checked`);
        if (!checked) {
          if (errEl) {
            errEl.textContent = 'กรุณาเลือกคำตอบให้ครบทั้ง 3 ข้อก่อนตรวจคะแนน';
            errEl.hidden = false;
          }
          wsSfx.play('error');
          return;
        }
        answers[q.id] = Number(checked.value);
      }

      const score = computeScore(answers);
      const xp = score * 30;
      const res = wsStorage.recordDailyQuiz(today, sessionId, answers, score, xp);
      if (res.leveledUp) {
        wsSfx.play('levelup');
      } else {
        wsSfx.play(score > 0 ? 'success' : 'pop');
      }
      showToast(
        res.awardedXp > 0
          ? `ได้คะแนน ${score}/3 · รับ +${res.awardedXp} Wealth IQ`
          : `ได้คะแนน ${score}/3 · บันทึกการทบทวนประจำวันแล้ว`,
        'gold'
      );
      mountDailyQuiz(el);
    });
  }
}

export function mountArticleLibrary(gridEl, { filtersEl, onSelectArticle } = {}) {
  if (!gridEl) return;
  const fTarget = filtersEl || document.getElementById('ws-case-filters');

  const renderFilters = () => {
    if (!fTarget) return;
    fTarget.innerHTML = CASE_CATEGORIES.map((cat) => {
      const active = cat.id === activeCategory;
      return `<button type="button" role="tab" class="ws-tab-btn${active ? ' is-active' : ''}" data-cat="${escapeHtml(cat.id)}" aria-selected="${String(active)}">${escapeHtml(cat.label)}</button>`;
    }).join('');

    fTarget.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat') || 'all';
        wsSfx.play('click');
        renderFilters();
        renderCards();
      });
    });
  };

  const renderCards = () => {
    const items =
      activeCategory === 'all'
        ? CASE_STUDIES
        : CASE_STUDIES.filter((c) => c.category === activeCategory);

    gridEl.innerHTML = items
      .map(
        (c) => `
          <article class="ws-case-card${c.slug === activeSlug ? ' is-selected' : ''}" data-slug="${escapeHtml(c.slug)}">
            <span class="ws-zone-tag">${escapeHtml(c.categoryLabel)}</span>
            <h3 class="ws-case-card-title">
              <a href="./newsroom.html?slug=${encodeURIComponent(c.slug)}#ws-article-reader" data-open-slug="${escapeHtml(c.slug)}">${escapeHtml(c.title)}</a>
            </h3>
            <p class="ws-case-card-summary">${escapeHtml(c.cardSummary)}</p>
            <div class="ws-case-card-foot">
              <span>${escapeHtml(c.readTime)}</span>
              <a href="./newsroom.html?slug=${encodeURIComponent(c.slug)}#ws-article-reader" data-open-slug="${escapeHtml(c.slug)}">เปิดอ่าน →</a>
            </div>
          </article>
        `
      )
      .join('');

    gridEl.querySelectorAll('[data-open-slug]').forEach((lnk) => {
      lnk.addEventListener('click', (ev) => {
        const slug = lnk.getAttribute('data-open-slug');
        if (!slug) return;
        if (readerContainerRef) {
          ev.preventDefault();
          activeSlug = slug;
          wsSfx.play('click');
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('slug', slug);
            window.history.replaceState({}, '', url.toString());
          } catch {
            // Ignore history restrictions
          }
          renderCards();
          mountArticleReader(readerContainerRef, slug);
          if (typeof onSelectArticle === 'function') onSelectArticle(slug);
        }
      });
    });
  };

  renderFilters();
  renderCards();
}

export function mountArticleReader(readerEl, requestedSlug) {
  if (!readerEl) return;
  readerContainerRef = readerEl;

  const found = CASE_STUDIES.find((c) => c.slug === requestedSlug) || CASE_STUDIES[0];
  activeSlug = found.slug;
  wsStorage.recordArticleRead(found.slug);

  const state = wsStorage.getState();
  const mode = state.settings?.readingMode || state.articles?.readingMode || '30s';
  const prevDilemma = state.articles?.dilemmasAnswered?.[found.slug] || null;
  const sku = findSku(found.recommendedSku);

  const sim = found.simConfig;
  const renderSimOutputs = (salaryVal) => {
    const safeSalary = clampSimSalary(salaryVal, sim.min, sim.max);
    const annualInvested = safeSalary * sim.savingsPct * 12;
    const concentratedLoss = annualInvested * sim.shockDropPct;
    const cappedLoss = annualInvested * sim.diversifiedPct * sim.shockDropPct;
    return {
      safeSalary,
      annualInvested,
      concentratedLoss,
      cappedLoss,
    };
  };

  const timelineHtml = found.timeline
    ? `
      <div class="ws-table-scroll">
        <table class="ws-timeline-table" aria-label="ไทม์ไลน์ข้อเท็จจริง">
          <thead><tr><th>ช่วงเวลา</th><th>เหตุการณ์สำคัญ</th><th>ตัวเลขอ้างอิง</th></tr></thead>
          <tbody>
            ${found.timeline
              .map(
                (t) =>
                  `<tr><td>${escapeHtml(t.date)}</td><td>${escapeHtml(t.event)}</td><td class="ws-num" style="color:var(--y);font-weight:700;">${escapeHtml(t.value)}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `
    : '';

  const contentHtml =
    mode === 'deep'
      ? `
        <div class="ws-reader-body">
          <div class="ws-reader-lead">${escapeHtml(found.summary30s[0])}</div>
          ${timelineHtml}
          ${found.deepSections
            .map(
              (sec) => `
                <section class="ws-reader-section">
                  <h3>${escapeHtml(sec.heading)}</h3>
                  <p>${escapeHtml(sec.body)}</p>
                </section>
              `
            )
            .join('')}
        </div>
      `
      : `
        <div class="ws-reader-body">
          <div class="ws-reader-lead">โหมดสรุปไว 30 วินาที: ประเด็นแก่นสำคัญที่คุณต้องรู้ทันที</div>
          <ul class="ws-zone-list">
            ${found.summary30s.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join('')}
          </ul>
          ${timelineHtml}
        </div>
      `;

  const initSim = renderSimOutputs(sim.defaultVal);

  const dilemmaChoicesHtml = found.dilemma.choices
    .map((ch) => {
      const picked = prevDilemma && prevDilemma.choiceId === ch.id;
      return `
        <button type="button" class="ws-dilemma-btn${picked ? ' is-picked' : ''}" data-dilemma-choice="${escapeHtml(ch.id)}" ${prevDilemma ? 'disabled' : ''}>
          ${escapeHtml(ch.label)}
        </button>
      `;
    })
    .join('');

  const pickedChoiceObj = prevDilemma
    ? found.dilemma.choices.find((c) => c.id === prevDilemma.choiceId)
    : null;

  readerEl.innerHTML = `
    <div class="ws-reader-shell">
      <header class="ws-reader-head">
        <div class="ws-row">
          <span class="ws-kicker">${escapeHtml(found.kicker)}</span>
          <span class="ws-badge ws-badge-gold">${escapeHtml(found.dataDate)}</span>
          <span class="ws-badge ws-badge-hypo">ภาพประกอบเป็นกราฟิก ไม่ใช่ภาพบุคคลจริง</span>
        </div>
        <h2 class="ws-h2">${escapeHtml(found.title)}</h2>
        <div class="ws-row" style="justify-content:space-between;align-items:center;">
          <div id="ws-mode-toggle" role="group" aria-label="เลือกโหมดการอ่าน">
            <button type="button" class="ws-mode-btn${mode === '30s' ? ' is-active' : ''}" data-read-mode="30s" aria-pressed="${String(mode === '30s')}">สรุปไว 30 วิ</button>
            <button type="button" class="ws-mode-btn${mode === 'deep' ? ' is-active' : ''}" data-read-mode="deep" aria-pressed="${String(mode === 'deep')}">เจาะลึก (Deep)</button>
          </div>
          <span class="ws-muted" style="font-size:0.84rem;">แหล่งอ้างอิง: ${escapeHtml(found.sources.join(' · '))}</span>
        </div>
      </header>

      ${contentHtml}

      <!-- Inline Personal Simulator -->
      <section id="ws-article-sim" class="ws-lab-block" aria-label="สไลเดอร์ลองแทนค่าด้วยเงินเดือนของคุณ">
        <div class="ws-row" style="justify-content:space-between;">
          <div>
            <span class="ws-kicker">INLINE ARTICLE LAB · SIMULATOR</span>
            <h3 class="ws-h3" style="margin-top:4px;">${escapeHtml(sim.label)}</h3>
          </div>
          <span class="ws-badge ws-badge-hypo">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>
        </div>
        <div>
          <label for="ws-sim-salary-range" style="display:flex;justify-content:space-between;font-size:0.9rem;color:var(--w-soft);margin-bottom:8px;">
            <span>รายได้ต่อเดือนสมมติ</span>
            <strong id="ws-sim-salary-label" class="ws-num ws-champagne">${escapeHtml(fmtTHB(initSim.safeSalary))}</strong>
          </label>
          <input id="ws-sim-salary-range" class="ws-range-slider" type="range" min="${sim.min}" max="${sim.max}" step="${sim.step}" value="${initSim.safeSalary}" />
        </div>
        <div class="ws-sim-metrics">
          <div class="ws-sim-metric">
            <div id="ws-sim-invested" class="ws-sim-metric-val">${escapeHtml(fmtTHB(initSim.annualInvested))}</div>
            <div class="ws-sim-metric-lbl">เงินออมลงทุนจำลอง 12 เดือน</div>
          </div>
          <div class="ws-sim-metric">
            <div id="ws-sim-loss-single" class="ws-sim-metric-val ws-down">-${escapeHtml(fmtTHB(initSim.concentratedLoss))}</div>
            <div class="ws-sim-metric-lbl">หากกระจุกตัว 100% ในสินทรัพย์เดียว</div>
          </div>
          <div class="ws-sim-metric">
            <div id="ws-sim-loss-cap" class="ws-sim-metric-val ws-gold">-${escapeHtml(fmtTHB(initSim.cappedLoss))}</div>
            <div class="ws-sim-metric-lbl">หากจำกัดสัดส่วนตามระบบ ${Math.round(sim.diversifiedPct * 100)}%</div>
          </div>
        </div>
        <p class="ws-muted" style="font-size:0.84rem;margin:0;">${escapeHtml(sim.explain)} · ${escapeHtml(WS_CONFIG.brand.disclaimer)}</p>
      </section>

      <!-- Interactive Dilemma Checkpoint -->
      <section id="ws-article-dilemma" class="ws-lab-block" aria-label="แบบทดสอบการตัดสินใจ">
        <div class="ws-row" style="justify-content:space-between;">
          <span class="ws-kicker">WHAT WOULD YOU DO? · +${found.dilemma.xp} WEALTH IQ</span>
          <span class="ws-badge ws-badge-hypo">${escapeHtml(WS_CONFIG.brand.hypotheticalTag)}</span>
        </div>
        <p style="font-weight:700;color:var(--w);margin:0;">${escapeHtml(found.dilemma.prompt)}</p>
        <div class="ws-dilemma-choices">${dilemmaChoicesHtml}</div>
        <div id="ws-dilemma-feedback" class="ws-quiz-feedback"${pickedChoiceObj ? '' : ' hidden'}>
          ${pickedChoiceObj ? `<strong>มุมมองเชิงระบบ:</strong> ${escapeHtml(pickedChoiceObj.feedback)}` : ''}
        </div>
      </section>

      <footer class="ws-reader-cta">
        <div>
          <span class="ws-kicker">RECOMMENDED PLAYBOOK</span>
          <div style="font-weight:700;color:var(--w);margin-top:2px;">${escapeHtml(sku.title)} (${escapeHtml(fmtTHB(sku.priceThb))})</div>
          <span class="ws-badge ws-badge-disc" style="margin-top:6px;">${escapeHtml(WS_CONFIG.brand.disclaimer)}</span>
        </div>
        <div class="ws-row">
          <a class="ws-btn ws-btn-gold ws-btn-sm" href="./store.html?highlight=${encodeURIComponent(sku.id)}">ดู Playbook ที่แนะนำ</a>
          <a class="ws-btn ws-btn-outline ws-btn-sm" href="./crisis.html">ฝึกต่อใน Crisis Arena</a>
        </div>
      </footer>
    </div>
  `;

  // Bind reading mode toggle
  readerEl.querySelectorAll('[data-read-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.getAttribute('data-read-mode');
      if (!nextMode) return;
      wsStorage.setReadingMode(nextMode);
      wsSfx.play('click');
      mountArticleReader(readerEl, found.slug);
    });
  });

  // Bind simulator slider
  const slider = readerEl.querySelector('#ws-sim-salary-range');
  if (slider) {
    slider.addEventListener('input', () => {
      const calc = renderSimOutputs(slider.value);
      const lbl = readerEl.querySelector('#ws-sim-salary-label');
      const inv = readerEl.querySelector('#ws-sim-invested');
      const ls = readerEl.querySelector('#ws-sim-loss-single');
      const lc = readerEl.querySelector('#ws-sim-loss-cap');
      if (lbl) lbl.textContent = fmtTHB(calc.safeSalary);
      if (inv) inv.textContent = fmtTHB(calc.annualInvested);
      if (ls) ls.textContent = `-${fmtTHB(calc.concentratedLoss)}`;
      if (lc) lc.textContent = `-${fmtTHB(calc.cappedLoss)}`;
    });
  }

  // Bind dilemma checkpoint (idempotent XP per slug)
  readerEl.querySelectorAll('[data-dilemma-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-dilemma-choice');
      if (!cid) return;
      const choice = found.dilemma.choices.find((c) => c.id === cid);
      if (!choice) return;
      const res = wsStorage.recordDilemma(found.slug, cid, found.dilemma.xp);
      readerEl.querySelectorAll('[data-dilemma-choice]').forEach((b) => {
        b.disabled = true;
        b.classList.toggle('is-picked', b.getAttribute('data-dilemma-choice') === cid);
      });
      const fb = readerEl.querySelector('#ws-dilemma-feedback');
      if (fb) {
        fb.innerHTML = `<strong>มุมมองเชิงระบบ:</strong> ${escapeHtml(choice.feedback)}`;
        fb.hidden = false;
      }
      if (res.leveledUp) wsSfx.play('levelup');
      else wsSfx.play('pop');
      showToast(
        res.awardedXp > 0
          ? `บันทึกการตัดสินใจแล้ว · รับ +${res.awardedXp} Wealth IQ`
          : 'บันทึกการตัดสินใจแล้ว',
        'gold'
      );
    });
  });
}
