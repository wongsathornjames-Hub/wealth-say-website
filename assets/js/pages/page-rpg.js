/**
 * Wealth Say — Salary-to-Freedom RPG Page Controller (?archetype= deep link)
 */

import { initShell } from '../core/ws-shell.js';
import { createRpgController } from '../engines/ws-rpg-engine.js';

initShell({ activeNav: 'rpg', showTicker: true });

let archetypeParam = '';
try {
  const params = new URLSearchParams(window.location.search);
  archetypeParam = (params.get('archetype') || '').trim();
} catch {
  archetypeParam = '';
}

createRpgController(document.getElementById('ws-rpg-root'), {
  initialArchetypeId: archetypeParam,
});
