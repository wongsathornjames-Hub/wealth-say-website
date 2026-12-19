/**
 * Wealth Say — Partner & Media Kit Page Controller
 */

import { initShell } from '../core/ws-shell.js';
import { mountMediaKit, mountLeadSection } from '../engines/ws-monetization.js';

initShell({ activeNav: 'partner', showTicker: true });

mountMediaKit({
  estimatorEl: document.getElementById('ws-media-estimator'),
  sponsoredEl: document.getElementById('ws-sponsored-preview'),
  brandedEl: document.getElementById('ws-branded-challenge-preview'),
  composerEl: document.getElementById('ws-sponsor-composer'),
});

mountLeadSection(document.getElementById('ws-lead-section'));
