/**
 * Wealth Say — Newsroom Page Controller (?slug= deep link support)
 */

import { initShell } from '../core/ws-shell.js';
import {
  mountA1Radar,
  mountQuantStrip,
  mountDailyQuiz,
  mountArticleLibrary,
  mountArticleReader,
} from '../engines/ws-newsroom-engine.js';

initShell({ activeNav: 'newsroom', showTicker: true });

let requestedSlug = '';
try {
  const params = new URLSearchParams(window.location.search);
  requestedSlug = (params.get('slug') || '').trim();
} catch {
  requestedSlug = '';
}

mountA1Radar(document.getElementById('ws-a1-radar'), {
  tabsEl: document.getElementById('ws-a1-session-tabs'),
});
mountQuantStrip(document.getElementById('ws-quant-strip'));
mountDailyQuiz(document.getElementById('ws-daily-quiz'));
mountArticleLibrary(document.getElementById('ws-case-grid'), {
  filtersEl: document.getElementById('ws-case-filters'),
});
mountArticleReader(document.getElementById('ws-article-reader'), requestedSlug);
