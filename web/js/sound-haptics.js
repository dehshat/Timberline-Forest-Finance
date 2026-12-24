// Timberline v6 — Tactile WebAudio Feedback & Android/Web Haptics Bridge

let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(freq, dur, type = 'sine', vol = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playSfx(kind, enabled = true) {
  if (!enabled) return;
  try {
    switch (kind) {
      case 'tap':
        tone(520, 0.05, 'triangle', 0.04);
        break;
      case 'deposit':
        tone(523.25, 0.12, 'triangle', 0.08, 0);
        tone(659.25, 0.14, 'triangle', 0.08, 0.08);
        tone(783.99, 0.22, 'sine', 0.09, 0.16);
        break;
      case 'shield':
        tone(392, 0.14, 'sine', 0.08, 0);
        tone(587.33, 0.22, 'triangle', 0.08, 0.09);
        break;
      case 'strike':
        tone(220, 0.09, 'sawtooth', 0.07, 0);
        tone(140, 0.12, 'triangle', 0.07, 0.05);
        break;
      case 'crit':
        tone(440, 0.08, 'sawtooth', 0.08, 0);
        tone(660, 0.12, 'triangle', 0.09, 0.06);
        tone(880, 0.18, 'sine', 0.08, 0.12);
        break;
      case 'hit':
        tone(150, 0.12, 'sawtooth', 0.07, 0);
        break;
      case 'victory':
        tone(523.25, 0.12, 'triangle', 0.09, 0);
        tone(659.25, 0.12, 'triangle', 0.09, 0.10);
        tone(783.99, 0.14, 'triangle', 0.09, 0.20);
        tone(1046.5, 0.32, 'sine', 0.10, 0.30);
        break;
      case 'defeat':
        tone(311, 0.16, 'sine', 0.07, 0);
        tone(261, 0.28, 'sine', 0.07, 0.14);
        break;
      default:
        tone(480, 0.06, 'sine', 0.04);
    }
  } catch {}
}

export function triggerHaptic(style = 'light', enabled = true) {
  if (!enabled) return;
  try {
    if (globalThis.TimberlineNative?.haptic) {
      globalThis.TimberlineNative.haptic(style);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      const pattern = style === 'heavy' ? [22] : style === 'success' ? [12, 35, 18] : [10];
      navigator.vibrate(pattern);
    }
  } catch {}
}
