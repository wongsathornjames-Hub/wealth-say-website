/**
 * Wealth Say — Opt-In Audio / SFX Manager (Muted by Default, Subpath-Safe, Autoplay-Safe)
 */

import { wsStorage } from './ws-storage.js';

const SFX_FILES = Object.freeze({
  click: 'click-soft.mp3',
  pop: 'pop.mp3',
  success: 'chime.mp3',
  error: 'error.mp3',
  levelup: 'sparkle.mp3',
  impact: 'impact-bass-1.mp3',
  whoosh: 'whoosh-short.mp3',
  notify: 'notification.mp3',
  ping: 'ping.mp3',
});

const SYNTH_RECIPES = Object.freeze({
  click: { freq: 520, endFreq: 380, duration: 0.06, type: 'triangle', gain: 0.05 },
  pop: { freq: 420, endFreq: 640, duration: 0.08, type: 'sine', gain: 0.05 },
  success: { freq: 587, endFreq: 880, duration: 0.16, type: 'sine', gain: 0.06 },
  error: { freq: 240, endFreq: 160, duration: 0.16, type: 'sawtooth', gain: 0.05 },
  levelup: { freq: 523, endFreq: 1046, duration: 0.2, type: 'triangle', gain: 0.07 },
  impact: { freq: 140, endFreq: 62, duration: 0.18, type: 'sine', gain: 0.07 },
  whoosh: { freq: 320, endFreq: 760, duration: 0.12, type: 'sine', gain: 0.04 },
  notify: { freq: 660, endFreq: 880, duration: 0.14, type: 'sine', gain: 0.06 },
  ping: { freq: 740, endFreq: 988, duration: 0.12, type: 'sine', gain: 0.05 },
});

let audioCtx = null;
let lastKnownEnabled = wsStorage.getState().profile.sfxEnabled === true;

function resolveSfxUrl(key) {
  const file = SFX_FILES[key];
  if (!file) return null;
  try {
    return new URL(`../../sfx/${file}`, import.meta.url).href;
  } catch {
    return `./assets/sfx/${file}`;
  }
}

function getOrCreateAudioContext() {
  if (typeof globalThis.window === 'undefined') return null;
  const Ctor = globalThis.window.AudioContext || globalThis.window.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      const p = audioCtx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playSynthFallback(key) {
  const recipe = SYNTH_RECIPES[key] || SYNTH_RECIPES.click;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = recipe.type;
    osc.frequency.setValueAtTime(recipe.freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, recipe.endFreq), now + recipe.duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.min(0.08, recipe.gain), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + recipe.duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + recipe.duration + 0.01);
  } catch {
    // Headless browsers without audio hardware silently no-op
  }
}

function emitSfxChange(enabled) {
  lastKnownEnabled = enabled;
  if (typeof globalThis.window !== 'undefined' && typeof globalThis.CustomEvent === 'function') {
    try {
      globalThis.window.dispatchEvent(
        new CustomEvent('ws:sfx-change', { detail: { enabled } })
      );
    } catch {
      // Ignore outside DOM
    }
  }
}

// Keep SFX state synchronized if wsStorage.resetAll() or external hydrate fires
wsStorage.subscribe((nextState) => {
  const nextEnabled = nextState.profile.sfxEnabled === true;
  if (nextEnabled !== lastKnownEnabled) {
    emitSfxChange(nextEnabled);
  }
});

export function isEnabled() {
  return wsStorage.getState().profile.sfxEnabled === true;
}

export function setEnabled(bool) {
  const next = wsStorage.setSfxEnabled(bool === true);
  emitSfxChange(next);
  return next;
}

export function toggle() {
  const next = !isEnabled();
  if (next) {
    getOrCreateAudioContext();
  }
  setEnabled(next);
  if (next) {
    play('ping');
  }
  return next;
}

export function play(key) {
  if (!isEnabled()) return false;
  if (!Object.prototype.hasOwnProperty.call(SFX_FILES, key)) return false;

  const url = resolveSfxUrl(key);
  if (!url || typeof globalThis.Audio !== 'function') {
    playSynthFallback(key);
    return true;
  }

  try {
    const audio = new globalThis.Audio(url);
    audio.volume = 0.35;
    audio.preload = 'auto';
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        playSynthFallback(key);
      });
    }
    return true;
  } catch {
    playSynthFallback(key);
    return true;
  }
}

export const wsSfx = {
  isEnabled,
  setEnabled,
  toggle,
  play,
};
