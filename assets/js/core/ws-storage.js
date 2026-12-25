/**
 * Wealth Say — Adapter-Backed State Store (Firestore-Ready Interface + LocalStorageAdapter)
 */

import { WS_CONFIG, getTodayBkk } from './ws-config.js';

const STORAGE_KEY = 'ws_state_v1';
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_SKU_IDS = new Set(WS_CONFIG.playbookSkus.map((s) => s.id));

const memoryFallbackStore = new Map();
let storageMode = 'localStorage';

function createDefaultState() {
  return {
    version: 1,
    profile: {
      displayName: 'นักวางแผน Wealth Say',
      wealthIq: 0,
      streakDays: 0,
      lastActiveDate: null,
      badges: [],
      sfxEnabled: false,
    },
    settings: {
      sfxEnabled: false,
      readingMode: '30s',
      theme: 'dark',
    },
    dailyQuiz: {
      completedDate: null,
      sessionId: null,
      answers: {},
      score: 0,
      completedKeys: [],
    },
    articles: {
      readSlugs: [],
      dilemmasAnswered: {},
      readingMode: '30s',
    },
    rpg: {
      runsCompleted: 0,
      bestWealth: 0,
      lastRun: null,
    },
    crisis: {
      runsCompleted: 0,
      bestDiscipline: 0,
      completedCrises: [],
      lastRun: null,
    },
    monetization: {
      cartIds: [],
      orders: [],
      leads: [],
      leadSubmitted: null,
      sponsorDrafts: [],
    },
  };
}

function cloneValue(val) {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(val);
    } catch {
      // Fallback to JSON deep clone
    }
  }
  return JSON.parse(JSON.stringify(val));
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function uniqueStringArray(arr, maxLen = 200) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
        if (out.length >= maxLen) break;
      }
    }
  }
  return out;
}

function nonNegInt(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

function nonNegNum(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function safeYmd(val) {
  return typeof val === 'string' && YMD_RE.test(val) ? val : null;
}

function normalizeState(raw) {
  const base = createDefaultState();
  if (!isPlainObject(raw)) return base;

  const p = isPlainObject(raw.profile) ? raw.profile : {};
  base.profile.displayName =
    typeof p.displayName === 'string' && p.displayName.trim()
      ? p.displayName.trim().slice(0, 48)
      : base.profile.displayName;
  base.profile.wealthIq = nonNegInt(p.wealthIq, 0);
  base.profile.streakDays = nonNegInt(p.streakDays, 0);
  base.profile.lastActiveDate = safeYmd(p.lastActiveDate);
  base.profile.badges = uniqueStringArray(p.badges, 100);
  const s = isPlainObject(raw.settings) ? raw.settings : {};
  const sfxVal = typeof s.sfxEnabled === 'boolean' ? s.sfxEnabled : p.sfxEnabled === true;
  base.profile.sfxEnabled = sfxVal;
  base.settings.sfxEnabled = sfxVal;

  const dq = isPlainObject(raw.dailyQuiz) ? raw.dailyQuiz : {};
  base.dailyQuiz.completedDate = safeYmd(dq.completedDate);
  base.dailyQuiz.sessionId =
    typeof dq.sessionId === 'string' && dq.sessionId.trim()
      ? dq.sessionId.trim().slice(0, 32)
      : null;
  base.dailyQuiz.answers = isPlainObject(dq.answers) ? cloneValue(dq.answers) : {};
  base.dailyQuiz.score = nonNegInt(dq.score, 0);
  base.dailyQuiz.completedKeys = uniqueStringArray(dq.completedKeys, 120);

  const art = isPlainObject(raw.articles) ? raw.articles : {};
  base.articles.readSlugs = uniqueStringArray(art.readSlugs, 200);
  base.articles.dilemmasAnswered = isPlainObject(art.dilemmasAnswered)
    ? cloneValue(art.dilemmasAnswered)
    : {};
  const modeRaw = typeof s.readingMode === 'string' ? s.readingMode : art.readingMode;
  const modeVal = modeRaw === 'deep' ? 'deep' : '30s';
  base.articles.readingMode = modeVal;
  base.settings.readingMode = modeVal;
  base.settings.theme = s.theme === 'light' ? 'light' : 'dark';

  const rpg = isPlainObject(raw.rpg) ? raw.rpg : {};
  base.rpg.runsCompleted = nonNegInt(rpg.runsCompleted, 0);
  base.rpg.bestWealth = nonNegNum(rpg.bestWealth, 0);
  base.rpg.lastRun = isPlainObject(rpg.lastRun) ? cloneValue(rpg.lastRun) : null;

  const crisis = isPlainObject(raw.crisis) ? raw.crisis : {};
  base.crisis.runsCompleted = nonNegInt(crisis.runsCompleted, 0);
  base.crisis.bestDiscipline = Math.min(100, nonNegNum(crisis.bestDiscipline, 0));
  base.crisis.completedCrises = uniqueStringArray(crisis.completedCrises, 50);
  base.crisis.lastRun = isPlainObject(crisis.lastRun) ? cloneValue(crisis.lastRun) : null;

  const mon = isPlainObject(raw.monetization) ? raw.monetization : {};
  base.monetization.cartIds = uniqueStringArray(mon.cartIds, 20).filter((id) =>
    VALID_SKU_IDS.has(id)
  );
  base.monetization.orders = Array.isArray(mon.orders)
    ? mon.orders.filter(isPlainObject).slice(-50).map(cloneValue)
    : [];
  base.monetization.leads = Array.isArray(mon.leads)
    ? mon.leads.filter(isPlainObject).slice(-50).map(cloneValue)
    : [];
  base.monetization.leadSubmitted = isPlainObject(mon.leadSubmitted)
    ? cloneValue(mon.leadSubmitted)
    : null;
  if (!base.monetization.leadSubmitted && base.monetization.leads.length > 0) {
    base.monetization.leadSubmitted = cloneValue(base.monetization.leads[base.monetization.leads.length - 1]);
  }
  base.monetization.sponsorDrafts = Array.isArray(mon.sponsorDrafts)
    ? mon.sponsorDrafts.filter(isPlainObject).slice(-20).map(cloneValue)
    : [];

  return base;
}

const LocalStorageAdapter = {
  load() {
    let rawStr = null;
    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        rawStr = globalThis.localStorage.getItem(STORAGE_KEY);
        storageMode = 'localStorage';
      } else {
        storageMode = 'memory';
        rawStr = memoryFallbackStore.get(STORAGE_KEY) ?? null;
      }
    } catch {
      storageMode = 'memory';
      rawStr = memoryFallbackStore.get(STORAGE_KEY) ?? null;
    }

    if (rawStr == null || rawStr === '') return null;
    try {
      const parsed = JSON.parse(rawStr);
      if (!isPlainObject(parsed)) {
        this.clear();
        return null;
      }
      return parsed;
    } catch {
      // Recover silently from corrupt JSON without logging console.error
      this.clear();
      return null;
    }
  },

  save(nextState) {
    const serialized = JSON.stringify(nextState);
    memoryFallbackStore.set(STORAGE_KEY, serialized);
    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.setItem(STORAGE_KEY, serialized);
        storageMode = 'localStorage';
      } else {
        storageMode = 'memory';
      }
    } catch {
      storageMode = 'memory';
    }
  },

  clear() {
    memoryFallbackStore.delete(STORAGE_KEY);
    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      storageMode = 'memory';
    }
  },
};

let activeAdapter = LocalStorageAdapter;
let state = normalizeState(LocalStorageAdapter.load());
const listeners = new Set();

function isThenable(val) {
  return val !== null && (typeof val === 'object' || typeof val === 'function') && typeof val.then === 'function';
}

function emitChange(meta = {}) {
  const snapshot = cloneValue(state);
  for (const fn of listeners) {
    try {
      fn(snapshot, meta);
    } catch {
      // Isolate subscriber errors so store stays consistent
    }
  }
  if (typeof globalThis.window !== 'undefined' && typeof globalThis.CustomEvent === 'function') {
    try {
      globalThis.window.dispatchEvent(
        new CustomEvent('ws:state-change', { detail: { state: snapshot, meta } })
      );
    } catch {
      // Ignore event dispatch failures in non-DOM contexts
    }
  }
}

function persistState(meta = {}) {
  try {
    const res = activeAdapter.save(cloneValue(state));
    if (isThenable(res)) {
      res.catch(() => {});
    }
  } catch {
    storageMode = 'memory';
    memoryFallbackStore.set(STORAGE_KEY, JSON.stringify(state));
  }
  emitChange(meta);
}

function prevCalendarDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

function touchDailyStreak(dateInput = new Date()) {
  const today = getTodayBkk(dateInput);
  const last = state.profile.lastActiveDate;
  if (!last) {
    state.profile.streakDays = 1;
    state.profile.lastActiveDate = today;
    return;
  }
  if (last === today) {
    state.profile.streakDays = Math.max(1, state.profile.streakDays);
    return;
  }
  const yesterday = prevCalendarDate(today);
  if (last === yesterday) {
    state.profile.streakDays = Math.max(1, state.profile.streakDays) + 1;
    state.profile.lastActiveDate = today;
    return;
  }
  // Gap of 2+ days or future clock skew resets streak to 1
  state.profile.streakDays = 1;
  state.profile.lastActiveDate = today;
}

function addBadgeInternal(badgeId) {
  if (typeof badgeId === 'string' && badgeId.trim()) {
    const clean = badgeId.trim().slice(0, 64);
    if (!state.profile.badges.includes(clean)) {
      state.profile.badges.push(clean);
    }
  }
}

/**
 * Swap storage backend (supports both synchronous and Promise-returning Firestore-style adapters).
 */
export function setStorageAdapter(adapter) {
  if (
    !adapter ||
    typeof adapter.load !== 'function' ||
    typeof adapter.save !== 'function' ||
    typeof adapter.clear !== 'function'
  ) {
    throw new TypeError('Storage adapter must provide load(), save(state), and clear() functions');
  }
  activeAdapter = adapter;
  storageMode = adapter === LocalStorageAdapter ? 'localStorage' : 'custom';

  try {
    const loaded = activeAdapter.load();
    if (isThenable(loaded)) {
      loaded
        .then((doc) => {
          state = normalizeState(doc);
          emitChange({ type: 'hydrate' });
        })
        .catch(() => {
          state = createDefaultState();
          emitChange({ type: 'hydrate-fallback' });
        });
    } else {
      state = normalizeState(loaded);
      emitChange({ type: 'hydrate' });
    }
  } catch {
    state = createDefaultState();
    emitChange({ type: 'hydrate-fallback' });
  }
  return getState();
}

export function getStorageMode() {
  return storageMode;
}

export function getState() {
  return cloneValue(state);
}

export function subscribe(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function resetAll() {
  state = createDefaultState();
  try {
    const res = activeAdapter.clear();
    if (isThenable(res)) {
      res.catch(() => {});
    }
  } catch {
    memoryFallbackStore.delete(STORAGE_KEY);
  }
  persistState({ type: 'reset' });
  return getState();
}

export function getRank(iq = state.profile.wealthIq) {
  const safeIq = nonNegInt(iq, 0);
  const ranks = WS_CONFIG.ranks;
  let idx = 0;
  for (let i = 0; i < ranks.length; i += 1) {
    if (safeIq >= ranks[i].minIq) idx = i;
  }
  const current = ranks[idx];
  const next = ranks[idx + 1] || null;
  let progressPct = 100;
  if (next) {
    const span = Math.max(1, next.minIq - current.minIq);
    progressPct = Math.min(100, Math.max(0, Math.round(((safeIq - current.minIq) / span) * 100)));
  }
  return { current, next, progressPct, iq: safeIq };
}

export function addWealthIq(points, reason = 'activity', badgeId = null) {
  const pts = Math.max(0, Math.round(Number(points) || 0));
  const beforeRank = getRank(state.profile.wealthIq).current.id;
  if (pts > 0) {
    state.profile.wealthIq += pts;
    touchDailyStreak();
  }
  addBadgeInternal(badgeId);
  const afterRank = getRank(state.profile.wealthIq);
  const leveledUp = afterRank.current.id !== beforeRank;
  persistState({ type: 'iq', points: pts, reason, leveledUp });
  return { state: getState(), rank: afterRank, leveledUp };
}

export function setDisplayName(displayName) {
  const clean = typeof displayName === 'string' ? displayName.trim().slice(0, 48) : '';
  if (!clean) return getState();
  state.profile.displayName = clean;
  persistState({ type: 'profile-name' });
  return getState();
}

export function setSfxEnabled(bool) {
  const val = bool === true;
  state.profile.sfxEnabled = val;
  state.settings.sfxEnabled = val;
  persistState({ type: 'sfx', enabled: val });
  return val;
}

export function setReadingMode(mode) {
  const val = mode === 'deep' ? 'deep' : '30s';
  state.articles.readingMode = val;
  state.settings.readingMode = val;
  persistState({ type: 'reading-mode', mode: val });
  return val;
}

export function getTheme() {
  return state.settings && state.settings.theme === 'light' ? 'light' : 'dark';
}

export function setTheme(theme) {
  const val = theme === 'light' ? 'light' : 'dark';
  if (!state.settings) state.settings = { sfxEnabled: false, readingMode: '30s', theme: 'dark' };
  state.settings.theme = val;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = val;
  }
  persistState({ type: 'theme', theme: val });
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('ws:theme-change', { detail: { theme: val } }));
  }
  return val;
}

export function recordDailyQuiz(dateStr, sessionId, answers = {}, score = 0, xp = 0) {
  const safeDate = safeYmd(dateStr) || getTodayBkk();
  const safeSession =
    typeof sessionId === 'string' && sessionId.trim() ? sessionId.trim().slice(0, 32) : '08:00';
  const key = `${safeDate}::${safeSession}`;
  const alreadyClaimed = state.dailyQuiz.completedKeys.includes(key);

  state.dailyQuiz.completedDate = safeDate;
  state.dailyQuiz.sessionId = safeSession;
  state.dailyQuiz.answers = isPlainObject(answers) ? cloneValue(answers) : {};
  state.dailyQuiz.score = nonNegInt(score, 0);

  let awardedXp = 0;
  let leveledUp = false;
  if (!alreadyClaimed) {
    state.dailyQuiz.completedKeys.push(key);
    awardedXp = Math.max(0, Math.round(Number(xp) || 0));
    const beforeRank = getRank(state.profile.wealthIq).current.id;
    state.profile.wealthIq += awardedXp;
    touchDailyStreak();
    leveledUp = getRank(state.profile.wealthIq).current.id !== beforeRank;
  }

  persistState({ type: 'daily-quiz', key, awardedXp, leveledUp });
  return { state: getState(), awardedXp, alreadyClaimed, leveledUp };
}

export function recordArticleRead(slug) {
  const clean = typeof slug === 'string' ? slug.trim().slice(0, 100) : '';
  if (!clean) return getState();
  if (!state.articles.readSlugs.includes(clean)) {
    state.articles.readSlugs.push(clean);
    touchDailyStreak();
    persistState({ type: 'article-read', slug: clean });
  }
  return getState();
}

export function recordDilemma(slug, choiceId, xp = 0) {
  const cleanSlug = typeof slug === 'string' ? slug.trim().slice(0, 100) : '';
  if (!cleanSlug) return { state: getState(), awardedXp: 0, alreadyClaimed: true, leveledUp: false };
  const alreadyClaimed = Object.prototype.hasOwnProperty.call(
    state.articles.dilemmasAnswered,
    cleanSlug
  );
  state.articles.dilemmasAnswered[cleanSlug] = {
    choiceId: String(choiceId || ''),
    answeredAt: getTodayBkk(),
  };

  let awardedXp = 0;
  let leveledUp = false;
  if (!alreadyClaimed) {
    awardedXp = Math.max(0, Math.round(Number(xp) || 0));
    const beforeRank = getRank(state.profile.wealthIq).current.id;
    state.profile.wealthIq += awardedXp;
    touchDailyStreak();
    leveledUp = getRank(state.profile.wealthIq).current.id !== beforeRank;
  }

  persistState({ type: 'dilemma', slug: cleanSlug, awardedXp, leveledUp });
  return { state: getState(), awardedXp, alreadyClaimed, leveledUp };
}

export function recordRpgResult(summary, xp = 0, badgeId = null) {
  const cleanSummary = isPlainObject(summary) ? cloneValue(summary) : {};
  cleanSummary.completedDate = getTodayBkk();
  state.rpg.runsCompleted += 1;
  const wealth = nonNegNum(cleanSummary.netWorth ?? cleanSummary.finalWealth ?? 0, 0);
  if (wealth > state.rpg.bestWealth) {
    state.rpg.bestWealth = wealth;
  }
  state.rpg.lastRun = cleanSummary;

  const pts = Math.max(0, Math.round(Number(xp) || 0));
  const beforeRank = getRank(state.profile.wealthIq).current.id;
  state.profile.wealthIq += pts;
  touchDailyStreak();
  addBadgeInternal(badgeId);
  const leveledUp = getRank(state.profile.wealthIq).current.id !== beforeRank;

  persistState({ type: 'rpg-result', points: pts, leveledUp });
  return { state: getState(), rank: getRank(), leveledUp };
}

export function recordCrisisResult(summary, xp = 0, badgeId = null) {
  const cleanSummary = isPlainObject(summary) ? cloneValue(summary) : {};
  cleanSummary.completedDate = getTodayBkk();
  state.crisis.runsCompleted += 1;
  const discipline = Math.min(100, nonNegNum(cleanSummary.disciplineScore ?? cleanSummary.discipline ?? 0, 0));
  if (discipline > state.crisis.bestDiscipline) {
    state.crisis.bestDiscipline = discipline;
  }
  const crisisId = typeof cleanSummary.crisisId === 'string' ? cleanSummary.crisisId.trim() : '';
  if (crisisId && !state.crisis.completedCrises.includes(crisisId)) {
    state.crisis.completedCrises.push(crisisId);
  }
  state.crisis.lastRun = cleanSummary;

  const pts = Math.max(0, Math.round(Number(xp) || 0));
  const beforeRank = getRank(state.profile.wealthIq).current.id;
  state.profile.wealthIq += pts;
  touchDailyStreak();
  addBadgeInternal(badgeId);
  const leveledUp = getRank(state.profile.wealthIq).current.id !== beforeRank;

  persistState({ type: 'crisis-result', points: pts, leveledUp });
  return { state: getState(), rank: getRank(), leveledUp };
}

export function getRecommendedPlaybook() {
  const findSku = (id) => WS_CONFIG.playbookSkus.find((s) => s.id === id) || null;
  const mapWeakness = (tag) => {
    const t = String(tag || '').toLowerCase();
    if (t.includes('cash') || t.includes('debt') || t.includes('emergency') || t.includes('salary')) {
      return 'pb-cashflow-os';
    }
    if (t.includes('crisis') || t.includes('panic') || t.includes('emotion') || t.includes('fomo')) {
      return 'pb-crisis-journal';
    }
    if (t.includes('risk') || t.includes('drawdown') || t.includes('sizing') || t.includes('volatility')) {
      return 'pb-global-risk';
    }
    if (t.includes('macro') || t.includes('news') || t.includes('a1')) {
      return 'pb-a1-macro';
    }
    return null;
  };

  const candidates = [state.crisis.lastRun, state.rpg.lastRun].filter(isPlainObject);
  for (const run of candidates) {
    if (typeof run.recommendedSku === 'string' && VALID_SKU_IDS.has(run.recommendedSku)) {
      return findSku(run.recommendedSku);
    }
    const mapped = mapWeakness(run.weaknessTag || run.weakness);
    if (mapped) return findSku(mapped);
  }
  return findSku('pb-cashflow-os') || WS_CONFIG.playbookSkus[0];
}

export function cartAdd(skuId) {
  if (typeof skuId !== 'string' || !VALID_SKU_IDS.has(skuId)) {
    return { added: false, duplicate: false, cartIds: [...state.monetization.cartIds] };
  }
  if (state.monetization.cartIds.includes(skuId)) {
    return { added: false, duplicate: true, cartIds: [...state.monetization.cartIds] };
  }
  state.monetization.cartIds.push(skuId);
  persistState({ type: 'cart-add', skuId });
  return { added: true, duplicate: false, cartIds: [...state.monetization.cartIds] };
}

export function cartRemove(skuId) {
  const before = state.monetization.cartIds.length;
  state.monetization.cartIds = state.monetization.cartIds.filter((id) => id !== skuId);
  const removed = state.monetization.cartIds.length !== before;
  if (removed) {
    persistState({ type: 'cart-remove', skuId });
  }
  return { removed, cartIds: [...state.monetization.cartIds] };
}

export function cartClear() {
  state.monetization.cartIds = [];
  persistState({ type: 'cart-clear' });
  return [];
}

export function saveOrder(order) {
  const record = isPlainObject(order) ? cloneValue(order) : {};
  record.createdAt = record.createdAt || new Date().toISOString();
  record.dateBkk = record.dateBkk || getTodayBkk();
  state.monetization.orders.push(record);
  if (state.monetization.orders.length > 50) {
    state.monetization.orders = state.monetization.orders.slice(-50);
  }
  persistState({ type: 'order-saved', orderCode: record.orderCode || null });
  return cloneValue(record);
}

export function saveLead(lead) {
  const record = isPlainObject(lead) ? cloneValue(lead) : {};
  record.submittedAt = record.submittedAt || new Date().toISOString();
  record.dateBkk = record.dateBkk || getTodayBkk();
  state.monetization.leadSubmitted = record;
  if (!Array.isArray(state.monetization.leads)) state.monetization.leads = [];
  state.monetization.leads.push(record);
  if (state.monetization.leads.length > 50) {
    state.monetization.leads = state.monetization.leads.slice(-50);
  }
  persistState({ type: 'lead-saved' });
  return cloneValue(record);
}

export function saveSponsorDraft(draft) {
  const record = isPlainObject(draft) ? cloneValue(draft) : {};
  record.savedAt = record.savedAt || new Date().toISOString();
  record.dateBkk = record.dateBkk || getTodayBkk();
  state.monetization.sponsorDrafts.push(record);
  if (state.monetization.sponsorDrafts.length > 20) {
    state.monetization.sponsorDrafts = state.monetization.sponsorDrafts.slice(-20);
  }
  persistState({ type: 'sponsor-draft-saved' });
  return cloneValue(record);
}

export const wsStorage = {
  setStorageAdapter,
  getStorageMode,
  getState,
  subscribe,
  resetAll,
  getRank,
  addWealthIq,
  setDisplayName,
  setSfxEnabled,
  setReadingMode,
  getTheme,
  setTheme,
  recordDailyQuiz,
  recordArticleRead,
  recordDilemma,
  recordRpgResult,
  recordCrisisResult,
  getRecommendedPlaybook,
  cartAdd,
  cartRemove,
  cartClear,
  saveOrder,
  saveLead,
  saveSponsorDraft,
};
