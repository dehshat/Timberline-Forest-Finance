// State shape, loading, saving, backups and migration from v6 (goals and deposits) and v2 (budget and ledger).

import { CURRENCY, CATS, COMPANIONS } from './rules.js';
import { lessonById } from './lessons.js';
import { PULLS, SETS, itemById } from './wide.js';
import { RULE_KEYS } from './check.js';
import { PARTS } from './story.js';
import { PLACES, stonePlaces } from './world/atlas.js';
import { addDays, dayOf, isDay, round2, uid } from './util.js';

export const V = 7, KEY = 'timberline.v7';
const OLD6 = 'timberline.v6.state', OLD2 = 'timberline.v2';

export const newGoal = o => ({ id: uid(), name: String(o.name || '').trim().slice(0, 32) || 'Savings goal', target: round2(o.target), by: o.by || null, base: round2(o.base || 0), createdAt: o.createdAt ?? Date.now(), lit: o.lit || [null, null, null, null], doneAt: o.doneAt || null });
export function fresh(now = Date.now()) {
  return {
    v: V, createdAt: now, startDay: dayOf(now), currency: 'INR', budget: 0, companion: 'marten',
    goals: [], goalId: null, entries: [], checkins: {}, wants: [],
    trees: [], gift: 0, regions: 1, sightings: {}, met: [], errands: 0, silas: null, // errands counts the days Silas was heard out, which is what builds the camp
    story: { n: 0, day: null }, checks: { n: 0, saw: {} }, // checks: how many offers were read, and which tricks turned up in them
    learn: { day: null, id: null, done: {} }, // done: lesson id to { first, last, n, ok }
    wide: { tricks: {}, counters: {}, papers: {}, stones: {}, visited: {} }, // what has been played or read past the pass
    setup: false, tour: 0, // tour: next step to show; -1 when finished
    seen: { day: null, done: null, wide: false, six: false }, moved: false,
    settings: { sound: true, haptics: true, reminder: false, remindAt: '20:30', detail: 'auto', calm: false, stick: 'left', pay: 0 },
  };
}

/* ---------- validation: imported files and old saves both pass through here ---------- */
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
const str = (v, n = 60) => String(v ?? '').slice(0, n);
export function normalize(raw) {
  if (!raw || raw.v !== V) return null;
  const b = fresh(num(raw.createdAt, Date.now())), S = { ...b };
  if (isDay(raw.startDay)) S.startDay = raw.startDay;
  S.currency = CURRENCY[raw.currency] ? raw.currency : 'INR';
  S.budget = Math.max(0, num(raw.budget)); S.companion = COMPANIONS[raw.companion] ? raw.companion : 'marten';
  S.goals = arr(raw.goals).filter(g => num(g.target) > 0).map(g => ({ id: str(g.id) || uid(), name: str(g.name, 32) || 'Savings goal', target: num(g.target), by: isDay(g.by) ? g.by : null, base: Math.max(0, num(g.base)), createdAt: num(g.createdAt, b.createdAt), lit: [0, 1, 2, 3].map(i => (g.lit?.[i] ? num(g.lit[i], 1) : null)), doneAt: g.doneAt ? num(g.doneAt) : null }));
  S.goalId = S.goals.some(g => g.id === raw.goalId) ? raw.goalId : S.goals[0]?.id || null;
  S.entries = arr(raw.entries).filter(e => num(e.amount) > 0 && isDay(e.day)).map(e => ({ id: str(e.id) || uid(), type: e.type === 'save' ? 'save' : 'spend', amount: num(e.amount), cat: e.type === 'save' ? 'Savings' : CATS[e.cat] ? e.cat : 'Other', note: str(e.note, 40), day: e.day, at: num(e.at), ...(e.type === 'save' ? { goalId: str(e.goalId) } : {}) }));
  S.checkins = Object.fromEntries(Object.keys(obj(raw.checkins)).filter(isDay).map(d => [d, 1]));
  S.wants = arr(raw.wants).filter(w => num(w.amount) > 0).map(w => ({ id: str(w.id) || uid(), name: str(w.name, 40), amount: num(w.amount), at: num(w.at), until: isDay(w.until) ? w.until : dayOf(), state: ['waiting', 'passed', 'bought'].includes(w.state) ? w.state : 'waiting', doneDay: isDay(w.doneDay) ? w.doneDay : null, ...(PULLS[w.pull] ? { pull: w.pull } : {}) }));
  S.trees = arr(raw.trees).filter(t => Number.isFinite(t.x) && Number.isFinite(t.z)).slice(0, 400).map(t => ({ x: t.x, z: t.z, k: ['pine', 'spruce', 'birch', 'rowan'].includes(t.k) ? t.k : 'pine', day: isDay(t.day) ? t.day : S.startDay }));
  S.gift = Math.min(20, Math.max(0, num(raw.gift))); S.regions = Math.min(4, Math.max(1, Math.round(num(raw.regions, 1))));
  S.sightings = Object.fromEntries(Object.entries(obj(raw.sightings)).filter(([, s]) => isDay(s?.first) && isDay(s?.last)).map(([k, s]) => [str(k, 12), { first: s.first, last: s.last, n: Math.max(1, num(s.n, 1)) }]));
  S.met = Array.isArray(raw.met) ? raw.met.map(m => str(m, 12)) : []; S.errands = Math.max(0, Math.round(num(raw.errands)));
  const q = obj(raw.silas), ck = obj(raw.checks), sy = obj(raw.story);
  S.silas = isDay(q.day) && ['tricks', 'counters'].includes(q.set) && itemById(q.set, q.id) ? { day: q.day, set: q.set, id: q.id, region: Math.min(S.regions - 1, Math.max(0, Math.round(num(q.region)))), seed: num(q.seed), done: !!q.done } : null;
  S.checks = { n: Math.max(0, Math.round(num(ck.n))), saw: Object.fromEntries(Object.entries(obj(ck.saw)).filter(([k, v]) => RULE_KEYS.includes(k) && num(v) > 0).map(([k, v]) => [k, Math.round(num(v))])) };
  const l = obj(raw.learn);
  S.learn.done = Object.fromEntries(Object.entries(obj(l.done)).filter(([k, d]) => lessonById(k) && isDay(d?.first) && isDay(d?.last)).map(([k, d]) => [k, { first: d.first, last: d.last, n: Math.max(1, Math.round(num(d.n, 1))), ok: !!d.ok }]));
  if (isDay(l.day) && S.learn.done[l.id]) { S.learn.day = l.day; S.learn.id = l.id; }
  const w = obj(raw.wide), known = stonePlaces().map(p => p.id);
  for (const k of Object.keys(SETS)) S.wide[k] = Object.fromEntries(Object.entries(obj(w[k])).filter(([id, d]) => itemById(k, id) && isDay(d?.first) && isDay(d?.last)).map(([id, d]) => [id, { first: d.first, last: d.last, n: Math.max(1, Math.round(num(d.n, 1))), ok: !!d.ok, ...(d.got ? { got: 1 } : {}) }]));
  S.wide.stones = Object.fromEntries(Object.entries(obj(w.stones)).filter(([id, d]) => known.includes(id) && isDay(d)));
  S.wide.visited = Object.fromEntries(Object.keys(PLACES).filter(k => isDay(obj(w.visited)[k])).map(k => [k, w.visited[k]]));
  S.setup = !!raw.setup && !!S.goals.length; S.tour = Math.round(num(raw.tour)); S.moved = !!raw.moved;
  S.seen = { day: isDay(raw.seen?.day) ? raw.seen.day : null, done: isDay(raw.seen?.done) ? raw.seen.done : null, wide: !!raw.seen?.wide, six: !!raw.seen?.six };
  const t = obj(raw.settings);
  S.settings = { sound: t.sound !== false, haptics: t.haptics !== false, reminder: !!t.reminder, remindAt: /^([01]\d|2[0-3]):[0-5]\d$/.test(t.remindAt) ? t.remindAt : '20:30', detail: ['auto', 'low', 'high'].includes(t.detail) ? t.detail : 'auto', calm: !!t.calm, stick: t.stick === 'right' ? 'right' : 'left', pay: Math.max(0, num(t.pay)) };
  // A save from before the story starts at the first part it hasn't already lived through.
  S.story.day = isDay(sy.day) ? sy.day : null; S.story.n = 'n' in sy ? Math.min(PARTS.length, Math.max(0, Math.round(num(sy.n)))) : 0;
  if (!('n' in sy) && S.setup) while (S.story.n < PARTS.length && PARTS[S.story.n].have(S) >= PARTS[S.story.n].need) S.story.n++;
  return S;
}

/* ---------- migration ---------- */
const CAT2 = c => (CATS[c] ? c : 'Other');
export function fromV6(o) {
  if (!o || o.version !== 6) return null;
  const S = fresh(num(o.createdAt, Date.now()));
  S.moved = true;
  S.currency = CURRENCY[o.settings?.currency] ? o.settings.currency : 'INR';
  S.companion = { ember: 'marten', pip: 'pika', reed: 'kingfisher' }[o.companion?.id] || 'marten';
  S.settings.sound = o.settings?.sound !== false; S.settings.haptics = o.settings?.haptics !== false;
  const tx = arr(o.transactions).filter(t => num(t.amount) > 0);
  for (const g of arr(o.goals)) {
    if (!(num(g.targetAmount) > 0)) continue;
    const mine = tx.filter(t => t.goalId === g.id && (t.type === 'deposit' || t.addedToGoal));
    const map = obj(obj(o.expeditions)[g.id]), at = num(g.completedAt, 0) || Date.now();
    const lit = ['s1_boss', 's2_boss', 's3_boss', 's4_boss'].map(k => (map[k]?.cleared ? num(map[k].clearedAt, at) || at : null));
    // v6 allowed gaps. Beacons light in order, so keep only the unbroken run.
    for (let i = 1; i < 4; i++) if (!lit[i - 1]) lit[i] = null;
    const n = newGoal({ name: g.name, target: g.targetAmount, by: isDay(g.deadline) ? g.deadline : null, createdAt: num(g.createdAt, S.createdAt), lit, doneAt: lit[3], base: Math.max(0, num(g.savedAmount) - mine.reduce((t, x) => t + num(x.amount), 0)) });
    S.goals.push(n);
    if (g.id === o.activeGoalId) S.goalId = n.id;
    S.regions = Math.max(S.regions, Math.min(4, lit.filter(Boolean).length + 1));
    for (const t of mine) S.entries.push({ id: uid(), type: 'save', amount: num(t.amount), cat: 'Savings', note: str(t.note, 40), day: isDay(t.date) ? t.date : dayOf(num(t.timestamp, S.createdAt)), at: num(t.timestamp), goalId: n.id });
  }
  for (const t of tx) if (t.type === 'temptation' && !t.addedToGoal) { const d = isDay(t.date) ? t.date : S.startDay; S.wants.push({ id: uid(), name: str(t.note, 40), amount: num(t.amount), at: num(t.timestamp), until: d, state: 'passed', doneDay: d }); }
  S.goalId ||= S.goals[0]?.id || null;
  const first = S.entries.map(e => e.day).sort()[0];
  if (first && first < S.startDay) S.startDay = first;
  S.errands = [0, 0, 3, 8, 16, 28][Math.min(5, Math.max(0, num(o.camp?.tier)))] || 0;
  return S;
}
export function fromV2(o) {
  if (!o || o.v !== 2 || !Array.isArray(o.txns)) return null;
  const S = fresh(num(o.createdAt, Date.now()));
  S.moved = true; S.budget = Math.max(0, num(o.budget));
  const g = newGoal({ name: o.goal?.name, target: num(o.goal?.target) > 0 ? o.goal.target : 50000, base: num(o.reserveBase), createdAt: S.createdAt });
  S.goals = [g]; S.goalId = g.id;
  for (const t of arr(o.txns)) {
    if (!(num(t.amount) > 0)) continue;
    const at = num(t.ts ?? t.date ?? t.at, S.createdAt), save = t.type === 'saving' || t.category === 'Savings';
    S.entries.push({ id: uid(), type: save ? 'save' : 'spend', amount: num(t.amount), cat: save ? 'Savings' : CAT2(t.category), note: str(t.note, 40), day: dayOf(at), at, ...(save ? { goalId: g.id } : {}) });
  }
  if (S.budget) S.setup = true;
  return S;
}

/* ---------- persistence ---------- */
// The Android shell keeps one encrypted file. Browsers use localStorage.
const bridge = () => (globalThis.TimberlineNative?.readLedger ? globalThis.TimberlineNative : null);
const local = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const parse = t => { try { return t ? JSON.parse(t) : null; } catch { return null; } };
export const upgrade = o => normalize(o) || fromV6(o) || fromV2(o);
// Returns { state, broken }. broken means saved data exists but can't be read, so it must not be overwritten silently.
export function load() {
  let broken = false;
  const read = f => { try { const t = f(); if (!t) return null; const s = upgrade(parse(t)); if (!s) broken = true; return s; } catch { broken = true; return null; } };
  const N = bridge(), L = local();
  const state = (N && read(() => N.readLedger())) || (L && (read(() => L.getItem(KEY)) || read(() => L.getItem(OLD6)) || read(() => L.getItem(OLD2)))) || null;
  return { state, broken: broken && !state };
}
export function save(S) {
  const t = JSON.stringify(S), N = bridge();
  try { if (N) return N.saveLedger(t) !== false; local().setItem(KEY, t); return true; } catch { return false; }
}
export function erase() {
  try { bridge()?.eraseLedger(); } catch { /* nothing stored */ }
  try { for (const k of [KEY, OLD6, OLD2, 'timberline.v1']) local()?.removeItem(k); } catch { /* nothing stored */ }
}
export const backup = S => JSON.stringify({ app: 'timberline', v: V, exportedAt: new Date().toISOString(), state: S }, null, 1);
export function restore(text) {
  const o = parse(text);
  return o?.app === 'timberline' ? upgrade(o.state) : null;
}

/* ---------- ledger edits ---------- */
export function addEntry(S, { type, amount, cat, note, day = dayOf(), goalId }) {
  const e = { id: uid(), type, amount: round2(amount), cat: type === 'save' ? 'Savings' : CAT2(cat), note: str(note, 40), day, at: Date.now() };
  if (type === 'save') e.goalId = goalId || S.goalId;
  S.entries.push(e);
  return e;
}
export function addWant(S, { name, amount, days, pull }) {
  const w = { id: uid(), name: str(name, 40) || 'Something', amount: round2(amount), at: Date.now(), until: addDays(dayOf(), days), state: 'waiting', doneDay: null, ...(PULLS[pull] ? { pull } : {}) };
  S.wants.push(w); return w;
}
