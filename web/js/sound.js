// Small synthesised sounds, so no audio files ship. Wind and birds play quietly under the valley.

import { haptic } from './native.js';
let ctx = null, on = true, hap = true, air = null, birdT = 0;
export function configure(s) { on = s.sound; hap = s.haptics; if (!on) ambient(false); }
const get = () => { try { ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } };
function tone(f, d, { type = 'sine', v = 0.06, at = 0, to = f } = {}) {
  const c = get(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.05);
}
const S = {
  tap: () => tone(480, 0.05, { type: 'triangle', v: 0.03 }),
  log: () => { tone(392, 0.12, { type: 'triangle' }); tone(523, 0.2, { type: 'triangle', at: 0.08 }); },
  save: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.28, { type: 'triangle', v: 0.055, at: i * 0.08 })),
  plant: () => { tone(140, 0.12, { to: 90, v: 0.12 }); tone(660, 0.25, { at: 0.12, v: 0.035, to: 880 }); },
  spot: () => { tone(330, 0.1, { type: 'triangle' }); tone(494, 0.18, { type: 'triangle', at: 0.07 }); },
  sight: () => { tone(1320, 0.09, { v: 0.03, to: 1760 }); tone(1480, 0.14, { v: 0.03, at: 0.13, to: 1980 }); },
  beacon: () => { tone(98, 1.4, { type: 'sawtooth', v: 0.03, to: 196 }); [294, 392, 494, 587, 784].forEach((f, i) => tone(f, 1.1, { type: 'triangle', v: 0.05, at: 0.25 + i * 0.14 })); },
};
export function play(k) {
  if (hap) haptic(k === 'beacon' ? 'heavy' : k === 'tap' ? 'light' : 'success');
  if (on) S[k]?.();
}
export function ambient(want) {
  if (want && on && !air) {
    const c = get(); if (!c) return; const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3 * Math.min(1, i / 4000, (d.length - i) / 4000); }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0.05; s.connect(f).connect(g).connect(c.destination); s.start();
    birdT = setInterval(() => { const h = new Date().getHours(); if (document.hidden || h < 6 || h > 18 || Math.random() < 0.5) return; const p = 1900 + Math.random() * 900; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(p, 0.08, { v: 0.008, at: i * 0.13, to: p * (0.8 + Math.random() * 0.4) }); }, 5200);
    air = { stop() { s.stop(); clearInterval(birdT); } };
  } else if (!want && air) { air.stop(); air = null; }
}
