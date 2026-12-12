/**
 * Zero-dependency Web Audio synthesizer for atmospheric alpine footsteps, gear chimes,
 * encounter alerts, return-pass collapse rumbles, and run-end chords.
 * Muted by default and safe under headless browser captures without audio hardware.
 */

let audioCtx = null;
let muted = true;

function ensureContext() {
  if (muted || typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Play a brief procedural tone envelope (`freq` Hz, `dur` seconds, `type` oscillator). */
function playTone(freq, dur, type = 'triangle', gainPeak = 0.08, endFreq = null) {
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // Ignore audio errors in sandboxed contexts.
  }
}

export function isMuted() {
  return muted;
}

export function toggleAudio() {
  muted = !muted;
  if (!muted) playTone(523.25, 0.14, 'sine', 0.06, 659.25);
  return muted;
}

export const sfx = {
  step() { playTone(165, 0.045, 'triangle', 0.035, 110); },
  gear() { playTone(587.3, 0.16, 'sine', 0.07, 880); },
  clue() { playTone(440, 0.22, 'sine', 0.07, 659.25); },
  encounter() { playTone(220, 0.18, 'sawtooth', 0.05, 146.8); },
  tactic() { playTone(392, 0.14, 'triangle', 0.06, 523.25); },
  hurt() { playTone(125, 0.2, 'sawtooth', 0.08, 70); },
  collapse() { playTone(98, 0.45, 'sawtooth', 0.09, 44); },
  victory() {
    playTone(523.25, 0.22, 'sine', 0.08, 783.99);
  },
};
