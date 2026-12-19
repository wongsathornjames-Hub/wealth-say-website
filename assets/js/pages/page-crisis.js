/**
 * Wealth Say — Market Crisis Arena Page Controller (?id= deep link)
 */

import { initShell } from '../core/ws-shell.js';
import { createCrisisController } from '../engines/ws-crisis-engine.js';

initShell({ activeNav: 'crisis', showTicker: true });

let crisisIdParam = '';
try {
  const params = new URLSearchParams(window.location.search);
  crisisIdParam = (params.get('id') || '').trim();
} catch {
  crisisIdParam = '';
}

createCrisisController(document.getElementById('ws-crisis-root'), {
  initialCrisisId: crisisIdParam,
});
