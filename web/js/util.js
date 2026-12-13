// Pure helpers. No DOM access at import time, so Node tests can load this file.

export const DAY = 864e5;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const r100 = v => Math.round(v / 100) * 100;
export const pct = v => Math.round(v * 100) + '%';
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const word = n => WORDS[n] ?? String(n);
export const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const sum = (arr, f = x => x) => arr.reduce((s, x) => s + f(x), 0);

// Small deterministic PRNG (mulberry32).
export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- time ---------- */
export const sod = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
export const daysBetween = (a, b) => Math.round((sod(b) - sod(a)) / DAY);
export const p2 = n => String(n).padStart(2, '0');
export const hhmm = ms => { const d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dstr = ms => { const d = new Date(ms); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
export const dlong = ms => { const d = new Date(ms); return `${d.getDate()} ${MONL[d.getMonth()]}`; };
export const isLate = ms => { const h = new Date(ms).getHours(); return h >= 22 || h < 4; };
export function dayLabel(ms, now) {
  const t0 = sod(now), a = sod(ms);
  if (a === t0) return 'Today';
  if (a === addDays(t0, -1)) return 'Yesterday';
  return dstr(ms);
}
// Fractional hour of the day, 0..24.
export const hourOf = ms => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60; };

/* ---------- money ---------- */
export const RATE = { INR: 1, USD: 88, EUR: 96 };
export const SYM = { INR: '₹', USD: '$', EUR: '€' };
export const PRESETS = { INR: [100, 250, 500, 1000], USD: [5, 10, 20, 50], EUR: [5, 10, 20, 50] };
// Amounts are stored in rupees. Formats an INR amount in the display currency.
export function fmtMoney(inr, currency = 'INR') {
  const c = RATE[currency] ? currency : 'INR';
  const v = inr / RATE[c], a = Math.abs(v);
  const dp = (c === 'INR' || a >= 100 || Math.abs(a - Math.round(a)) < 0.005) ? 0 : 2;
  const n = a.toLocaleString(c === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return (v < -0.004 ? '−' : '') + SYM[c] + n;
}
export const toINR = (v, currency) => Math.round(v * (RATE[currency] || 1) * 100) / 100;
export const fromINR = (v, currency) => Math.round(v / (RATE[currency] || 1) * 100) / 100;

/* ---------- color ---------- */
const hx = h => h.replace('#', '').match(/\w\w/g).map(x => parseInt(x, 16));
const toHex = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export function mix(a, b, t) {
  const pa = hx(a), pb = hx(b);
  return toHex(pa.map((v, i) => v + (pb[i] - v) * t));
}
// Pulls a color toward the grey of the same luminance. Haze is desaturation, not a new color.
export function desat(h, amt) {
  const [r, g, b] = hx(h), l = 0.299 * r + 0.587 * g + 0.114 * b;
  return toHex([r + (l - r) * amt, g + (l - g) * amt, b + (l - b) * amt]);
}
export function lighten(h, amt) { return mix(h, '#ffffff', amt); }
export function darken(h, amt) { return mix(h, '#000000', amt); }
