/**
 * Wealth Say — Hybrid Live Market & A1 Radar Sync Engine
 * 1. Fetches same-origin ./assets/data/live-market.json & ./assets/data/live-a1.json
 *    (updated every 30 min by GitHub Actions + 3x/day A1 Newsroom schedule)
 * 2. Streams real-time Crypto (BTC / ETH) via public Binance WebSocket on public hosts
 *    (with automatic CoinGecko REST fallback; zero console errors if offline/blocked)
 */

import { WS_CONFIG } from './ws-config.js';
import { A1_DATA_DATE, A1_SESSIONS, QUANT_GLOSSARY, DAILY_QUIZZES } from '../data/ws-data-a1.js';

const MARKET_POLL_MS = 5 * 60 * 1000;
const COINGECKO_POLL_MS = 60 * 1000;
const BKK_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

function cloneData(val) {
  return JSON.parse(JSON.stringify(val));
}

function formatBkkNowStamp() {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const get = (type) => parts.find((p) => p.type === type)?.value || '';
    const d = Number(get('day'));
    const mIdx = Math.max(0, Math.min(11, Number(get('month')) - 1));
    const y = get('year');
    const hh = get('hour');
    const mm = get('minute');
    return `${d} ${BKK_MONTHS[mIdx]} ${y} · ${hh}:${mm} น.`;
  } catch {
    return WS_CONFIG.brand.dataDateLabel;
  }
}

function formatUsdPrice(val, decimals = 2) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (decimals === 0) {
    return `$${Math.round(n).toLocaleString('en-US')}`;
  }
  return `$${n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function formatSignedPct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  const sign = n >= 0 ? '+' : '';
  return `${sign}${n.toFixed(2)}%`;
}

function shouldEnableExternalRealtime() {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('live') === '0') return false;
    if (params.get('live') === '1') return true;
  } catch {
    // Ignore URLSearchParams errors
  }
  const host = String(window.location.hostname || '').toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return false;
  }
  return true;
}

const marketListeners = new Set();
const a1Listeners = new Set();

let marketState = {
  tickers: cloneData(WS_CONFIG.tickers),
  macroSnapshot: cloneData(WS_CONFIG.macroSnapshot),
  dataDateLabel: WS_CONFIG.brand.dataDateLabel,
  updatedAtBkk: WS_CONFIG.macroSnapshot.asOf || WS_CONFIG.brand.dataDateLabel,
  updatedAtIso: null,
  sourceLabel: 'Market Snapshot',
  liveMode: 'static', // 'static' | 'synced' | 'realtime'
  cryptoLiveAt: null,
};

let a1State = {
  dataDate: A1_DATA_DATE,
  sessions: cloneData(A1_SESSIONS),
  quantGlossary: cloneData(QUANT_GLOSSARY),
  dailyQuizzes: cloneData(DAILY_QUIZZES),
  loadedFromJson: false,
};

let initialized = false;
let pollTimer = 0;
let fallbackTimer = 0;
let cryptoWs = null;
let wsReconnectAttempts = 0;

function emitMarketChange() {
  const snap = getLiveMarketSnapshot();
  for (const fn of marketListeners) {
    try {
      fn(snap);
    } catch {
      // Isolate subscriber errors
    }
  }
}

function emitA1Change() {
  const snap = getLiveA1Snapshot();
  for (const fn of a1Listeners) {
    try {
      fn(snap);
    } catch {
      // Isolate subscriber errors
    }
  }
}

function syncMacroIntoGlossary() {
  const m = marketState.macroSnapshot;
  if (!m || !Array.isArray(a1State.quantGlossary)) return;
  for (const item of a1State.quantGlossary) {
    if (item.id === 'dxy' && m.dxy) item.valueText = String(m.dxy);
    if (item.id === 'us10y' && m.us10y) item.valueText = String(m.us10y);
    if (item.id === 'vix' && m.vix) item.valueText = String(m.vix);
  }
}

export function getLiveMarketSnapshot() {
  return cloneData(marketState);
}

export function getLiveA1Snapshot() {
  return cloneData(a1State);
}

export function subscribeLiveMarket(fn) {
  if (typeof fn !== 'function') return () => {};
  marketListeners.add(fn);
  return () => marketListeners.delete(fn);
}

export function subscribeLiveA1(fn) {
  if (typeof fn !== 'function') return () => {};
  a1Listeners.add(fn);
  return () => a1Listeners.delete(fn);
}

function applyCryptoTick(id, priceNum, changePctNum, sourceTag = 'Live Stream') {
  const p = Number(priceNum);
  const pct = Number(changePctNum);
  if (!Number.isFinite(p) || p <= 0) return;

  const target = marketState.tickers.find((t) => t.id === id);
  if (!target) return;

  target.price = p;
  target.valueText = formatUsdPrice(p, id === 'btc' ? 0 : 2) || target.valueText;
  if (Number.isFinite(pct)) {
    target.changePct = Number(pct.toFixed(2));
    target.changeText = formatSignedPct(pct) || target.changeText;
    target.tone = pct < 0 ? 'down' : 'up';
  }
  const stamp = formatBkkNowStamp();
  target.note = `อัปเดตสด ${stamp} (${sourceTag})`;
  marketState.liveMode = 'realtime';
  marketState.cryptoLiveAt = stamp;
  emitMarketChange();
}

async function fetchJsonSafe(relPath, cacheBucketMs = 60000) {
  if (typeof fetch !== 'function') return null;
  try {
    const bucket = Math.floor(Date.now() / cacheBucketMs);
    const resp = await fetch(`${relPath}?v=${bucket}`, { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

async function fetchSameOriginMarketJson() {
  const doc = await fetchJsonSafe('./assets/data/live-market.json', 60000);
  if (!doc || !Array.isArray(doc.tickers) || doc.tickers.length === 0) return false;

  // Preserve real-time crypto tick if already streaming newer ticks
  const prevById = new Map(marketState.tickers.map((t) => [t.id, t]));
  const nextTickers = doc.tickers.map((row) => {
    const copy = cloneData(row);
    if (
      marketState.liveMode === 'realtime' &&
      (copy.id === 'btc' || copy.id === 'eth') &&
      prevById.has(copy.id)
    ) {
      const prev = prevById.get(copy.id);
      if (prev && prev.note && prev.note.startsWith('อัปเดตสด')) {
        return prev;
      }
    }
    return copy;
  });

  marketState.tickers = nextTickers;
  if (doc.macroSnapshot && typeof doc.macroSnapshot === 'object') {
    marketState.macroSnapshot = {
      ...marketState.macroSnapshot,
      ...cloneData(doc.macroSnapshot),
    };
  }
  if (typeof doc.dataDateLabel === 'string' && doc.dataDateLabel.trim()) {
    marketState.dataDateLabel = doc.dataDateLabel.trim();
  }
  if (typeof doc.updatedAtBkk === 'string' && doc.updatedAtBkk.trim()) {
    marketState.updatedAtBkk = doc.updatedAtBkk.trim();
  }
  if (typeof doc.updatedAtIso === 'string') {
    marketState.updatedAtIso = doc.updatedAtIso;
  }
  if (typeof doc.sourceLabel === 'string') {
    marketState.sourceLabel = doc.sourceLabel;
  }
  if (marketState.liveMode !== 'realtime') {
    marketState.liveMode = 'synced';
  }

  syncMacroIntoGlossary();
  emitMarketChange();
  emitA1Change();
  return true;
}

async function fetchSameOriginA1Json() {
  const doc = await fetchJsonSafe('./assets/data/live-a1.json', 120000);
  if (!doc || !Array.isArray(doc.sessions) || doc.sessions.length < 3) return false;

  if (typeof doc.dataDate === 'string' && doc.dataDate.trim()) {
    a1State.dataDate = doc.dataDate.trim();
  }
  a1State.sessions = cloneData(doc.sessions);
  if (Array.isArray(doc.quantGlossary) && doc.quantGlossary.length > 0) {
    a1State.quantGlossary = cloneData(doc.quantGlossary);
  }
  if (doc.dailyQuizzes && typeof doc.dailyQuizzes === 'object') {
    a1State.dailyQuizzes = cloneData(doc.dailyQuizzes);
  }
  a1State.loadedFromJson = true;
  syncMacroIntoGlossary();
  emitA1Change();
  return true;
}

async function fetchCoinGeckoFallback() {
  if (!shouldEnableExternalRealtime() || typeof fetch !== 'function') return false;
  try {
    const resp = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true',
      { cache: 'no-store' }
    );
    if (!resp.ok) return false;
    const data = await resp.json();
    if (data?.bitcoin?.usd) {
      applyCryptoTick('btc', data.bitcoin.usd, data.bitcoin.usd_24h_change, 'CoinGecko Live');
    }
    if (data?.ethereum?.usd) {
      applyCryptoTick('eth', data.ethereum.usd, data.ethereum.usd_24h_change, 'CoinGecko Live');
    }
    return true;
  } catch {
    return false;
  }
}

function startCoinGeckoPolling() {
  if (fallbackTimer || !shouldEnableExternalRealtime()) return;
  fetchCoinGeckoFallback();
  fallbackTimer = window.setInterval(() => {
    if (!document.hidden) fetchCoinGeckoFallback();
  }, COINGECKO_POLL_MS);
}

function startBinanceWebSocket() {
  if (!shouldEnableExternalRealtime() || typeof WebSocket !== 'function') return;
  if (cryptoWs && (cryptoWs.readyState === WebSocket.OPEN || cryptoWs.readyState === WebSocket.CONNECTING)) {
    return;
  }

  let lastBtcPaint = 0;
  let lastEthPaint = 0;

  try {
    const ws = new WebSocket(
      'wss://stream.binance.com:9443/stream?streams=btcusdt@ticker/ethusdt@ticker'
    );
    cryptoWs = ws;

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        const d = msg && msg.data;
        if (!d || !d.s) return;
        const now = Date.now();
        if (d.s === 'BTCUSDT' && now - lastBtcPaint >= 2500) {
          lastBtcPaint = now;
          applyCryptoTick('btc', d.c, d.P, 'Binance Live');
        } else if (d.s === 'ETHUSDT' && now - lastEthPaint >= 2500) {
          lastEthPaint = now;
          applyCryptoTick('eth', d.c, d.P, 'Binance Live');
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // Ignore close errors
      }
    };

    ws.onclose = () => {
      if (cryptoWs === ws) cryptoWs = null;
      if (!shouldEnableExternalRealtime()) return;
      wsReconnectAttempts += 1;
      if (wsReconnectAttempts <= 2) {
        window.setTimeout(() => {
          if (!document.hidden) startBinanceWebSocket();
        }, 6000 * wsReconnectAttempts);
      } else {
        // Switch silently to CoinGecko REST polling if WebSocket blocked
        startCoinGeckoPolling();
      }
    };
  } catch {
    startCoinGeckoPolling();
  }
}

export async function refreshLiveMarketNow() {
  const [mOk, aOk] = await Promise.all([
    fetchSameOriginMarketJson(),
    fetchSameOriginA1Json(),
  ]);
  if (shouldEnableExternalRealtime()) {
    if (!cryptoWs || cryptoWs.readyState !== WebSocket.OPEN) {
      await fetchCoinGeckoFallback();
    }
  }
  return { marketSynced: mOk, a1Synced: aOk, snapshot: getLiveMarketSnapshot() };
}

export function initLiveMarket() {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  // Immediate same-origin JSON sync
  fetchSameOriginMarketJson();
  fetchSameOriginA1Json();

  // Periodic JSON refresh every 5 min (picks up GitHub Actions 30-min commits automatically)
  pollTimer = window.setInterval(() => {
    if (!document.hidden) {
      fetchSameOriginMarketJson();
      fetchSameOriginA1Json();
    }
  }, MARKET_POLL_MS);

  // Real-time crypto stream on public hosts (or ?live=1)
  if (shouldEnableExternalRealtime()) {
    startBinanceWebSocket();
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      fetchSameOriginMarketJson();
      if (shouldEnableExternalRealtime() && !cryptoWs && wsReconnectAttempts <= 2) {
        startBinanceWebSocket();
      }
    }
  });
}

export const wsLiveMarket = {
  initLiveMarket,
  refreshLiveMarketNow,
  getLiveMarketSnapshot,
  getLiveA1Snapshot,
  subscribeLiveMarket,
  subscribeLiveA1,
};
