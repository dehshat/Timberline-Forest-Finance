// Small helpers shared by the logic modules and the screens. Days are 'YYYY-MM-DD' strings in local time.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// A seeded random stream, so the valley is laid out the same way every time.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const cap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const round2 = n => Math.round(n * 100) / 100;
const pad = n => String(n).padStart(2, '0');
export const dayOf = (ts = Date.now()) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const dateOf = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (day, n) => { const d = dateOf(day); d.setDate(d.getDate() + n); return dayOf(d); };
export const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 86400000);
export const isDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayOf(dateOf(s)) === s;
export const monthOf = day => day.slice(0, 7);
export const daysInMonth = day => { const [y, m] = day.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const domOf = day => Number(day.slice(8));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceDay = (day, today = dayOf()) => {
  const n = daysBetween(day, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Yesterday';
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MON[m - 1]}${y !== Number(today.slice(0, 4)) ? ' ' + y : ''}`;
};
export const longDay = day => { const [y, m, d] = day.split('-').map(Number); return `${d} ${MON[m - 1]} ${y}`; };
export function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
