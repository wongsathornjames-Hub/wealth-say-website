/**
 * Wealth Say — Tactile 3D Perspective Card Tilt & Gold Specular Sheen
 * Activates only on fine-pointer hover devices without prefers-reduced-motion.
 */

const TILT_SELECTOR = [
  '.ws-drop-card',
  '.ws-home-panel .ws-card',
  '.ws-rpg-arch-btn',
  '.ws-crisis-option-btn',
  '.ws-sku-card',
  '.ws-aff-card',
  '.ws-case-card',
].join(', ');

const MAX_TILT_DEG = 4.5;

let tiltInitialized = false;
let tiltObserver = null;

function canUseTilt() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return fineHover && !reduced;
}

function resetCard(el) {
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
  el.classList.remove('ws-tilt-active');
}

function bindCard(el) {
  if (!(el instanceof HTMLElement) || el.dataset.wsTiltBound === '1') return;
  el.dataset.wsTiltBound = '1';
  el.classList.add('ws-tilt-ready');

  let rafId = 0;
  let lastEvent = null;

  const flush = () => {
    rafId = 0;
    if (!lastEvent || !canUseTilt()) {
      resetCard(el);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = Math.min(1, Math.max(0, (lastEvent.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (lastEvent.clientY - rect.top) / rect.height));
    const nx = px * 2 - 1;
    const ny = py * 2 - 1;

    el.style.setProperty('--rx', `${(-ny * MAX_TILT_DEG).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(nx * MAX_TILT_DEG).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.classList.add('ws-tilt-active');
  };

  el.addEventListener('pointermove', (ev) => {
    if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return;
    lastEvent = ev;
    if (!rafId) {
      rafId = window.requestAnimationFrame(flush);
    }
  });

  el.addEventListener('pointerleave', () => {
    lastEvent = null;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    resetCard(el);
  });

  el.addEventListener('pointerdown', () => {
    lastEvent = null;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    resetCard(el);
  });
}

export function bindTiltElements(root = document) {
  if (!canUseTilt() || !root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll(TILT_SELECTOR).forEach((el) => bindCard(el));
}

export function init3dCardTilt() {
  if (typeof document === 'undefined' || tiltInitialized) return;
  tiltInitialized = true;

  if (!canUseTilt()) return;
  bindTiltElements(document);

  const mainEl = document.getElementById('ws-main') || document.body;
  if (typeof MutationObserver === 'function' && mainEl) {
    tiltObserver = new MutationObserver(() => {
      bindTiltElements(mainEl);
    });
    tiltObserver.observe(mainEl, { childList: true, subtree: true });
  }
}
