// What the screens share: the money engine's current view, the person's own settings, and money formatting.

import { openCore } from '../core/host.js';
import { settlementFor, validate } from '../engine/blueprint.js';
import { defaultLook } from '../engine/creatures.js';
import { clamp, dayOf, daysBetween, hashStr } from '../util.js';

const PREF = 'timberline.app.v1';
export const SIGN = { INR: '₹', USD: '$', GBP: '£', EUR: '€' };
const LOCALE = { INR: 'en-IN', USD: 'en-US', GBP: 'en-GB', EUR: 'en-IE' };
// Amounts arrive as whole paise or cents. Paise are shown only when there are any.
export const fmt = (minor, cur = app.view?.currency || 'INR') => { const v = Math.abs(minor), n = (v / 100).toLocaleString(LOCALE[cur], v % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }); return (minor < 0 ? '−' : '') + SIGN[cur] + n; };
export const plain = minor => (minor % 100 ? (minor / 100).toFixed(2) : String(minor / 100));
export const pct = g => Math.floor((g.permille || 0) / 10);

const blank = () => { const seed = Math.floor(Math.random() * 2 ** 30); return { v: 1, ready: false, name: '', look: defaultLook(seed), home: settlementFor(seed), side: 'solo', focus: 'home', quality: 'auto', calm: false, saver: false, light: 'clock', stick: 'left', hints: {}, stood: {}, moments: [], pip: { personal: true, memory: [] }, share: { percent: true, name: true, avatar: true, place: true }, remind: false, job: null, met: [] }; };
function loadPrefs() { const b = blank(); let o = {}; try { o = JSON.parse(localStorage.getItem(PREF) || '{}'); } catch (e) { /* settings only, never money */ } const p = { ...b, ...o, pip: { ...b.pip, ...o.pip }, share: { ...b.share, ...o.share } }; p.home = validate(p.home).blueprint || b.home; return p; }

export const app = {
  core: null, view: null, prefs: loadPrefs(), world: null, net: null, brain: null, shared: [],
  async open() { this.core = await openCore(); this.refresh(); },
  refresh() { this.view = this.core.run('view'); return this.view; },
  // Runs a command that changes something, then redraws. Errors are shown by the caller, next to the button that caused them.
  do(cmd, args) { const r = this.core.run(cmd, args); this.refresh(); this.changed(cmd); return r; },
  save() { try { localStorage.setItem(PREF, JSON.stringify(this.prefs)); } catch (e) { /* the money is stored separately */ } },
  goal(id) { return this.view.goals.find(g => g.id === id); },
  get active() { return this.view.goals.filter(g => g.status === 'ACTIVE'); },
  get focusGoal() { return this.goal(this.view.focus) || this.active[0] || null; },
  bpOf(g) { return validate(g.world).blueprint || validate({ theme: 'meadow', worldName: g.name, seed: hashStr(g.id) >>> 1 }).blueprint; },
  // How far a shared world has moved lately, from what this phone saw on earlier days. Null until a day has passed.
  lastWeek(w) { const s = this.prefs.seen ||= {}, l = (s[w.id] || []).filter(x => daysBetween(x[0], today()) <= 7), t = l.find(x => x[0] === today()); if (t) t[1] = w.readiness; else l.push([today(), w.readiness]); if (JSON.stringify(s[w.id]) !== JSON.stringify(l)) { s[w.id] = l; this.save(); } return l.length > 1 ? Math.round(w.readiness - l[0][1]) : null; },
  changed() {}, go() {}, draw() {}, say() {},
};
export const quality = () => { const q = app.prefs.quality; if (q !== 'auto') return { low: 0, medium: 1, high: 2 }[q]; const mem = navigator.deviceMemory || 4, cpu = navigator.hardwareConcurrency || 4; return mem <= 2 || cpu <= 4 && mem < 4 ? 0 : mem <= 4 ? 1 : 2; };
export const today = () => app.view?.today || dayOf();
export { clamp };
