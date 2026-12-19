/**
 * Wealth Say — Playbook Store & Affiliate Hub Controller (?highlight= deep link)
 */

import { initShell } from '../core/ws-shell.js';
import { mountStore, mountAffiliates } from '../engines/ws-monetization.js';

initShell({ activeNav: 'store', showTicker: true });

let highlightSku = '';
try {
  const params = new URLSearchParams(window.location.search);
  highlightSku = (params.get('highlight') || '').trim();
} catch {
  highlightSku = '';
}

mountStore(document.getElementById('ws-store-grid'), {
  recoEl: document.getElementById('ws-store-reco'),
  highlightSkuId: highlightSku,
});
mountAffiliates(document.getElementById('ws-affiliate-grid'));
