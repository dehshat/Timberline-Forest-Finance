// The app core: holds the state and model, applies changes and reports what happened.
// Screens listen for 'render'; main.js turns 'events' into popups.

import { uid, sod, fmtMoney, toINR, pct, isLate } from './util.js';
import { save as persist, vnow, markVisit, demoState, newForest, clearAll } from './state.js';
import { computeModel } from './model.js';
import { SPX } from './species.js';
import { ensureDirectives, evalDir, makeDir, pickKind, TREES_PER_CLAIM } from './directives.js';
import { awardPatches } from './patches.js';
import { pushDispatch, levelLine, candidates } from './dispatch.js';
import { rollDay } from './encounters.js';
import { labelEntry } from './garden.js';
import { rename } from './companion.js';
import { LEVELS } from './catalog.js';

const listeners = new Map();
export const app = {
  S: null,
  unsaved: false,
  previous: null,
  M: null,
  now() { return vnow(this.S); },
  fmt(inr) { return fmtMoney(inr, this.S?.currency || 'INR'); },
  on(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, new Set()); listeners.get(ev).add(fn); return () => listeners.get(ev).delete(fn); },
  emit(ev, data) { listeners.get(ev)?.forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); },
};

export function setState(S) {
  app.S = S;
  app.M = computeModel(S, app.now());
}

// Recomputes the model, records arrivals, departures, level-ups and patches, saves, and re-renders.
// Returns the events so callers can show them.
export function commit({ silent = false } = {}) {
  const S = app.S, now = app.now();
  rollDay(S, now);
  const M = app.M = computeModel(S, now);
  const prev = new Set(S.residing), cur = M.residents;
  const arrivals = cur.filter(id => !prev.has(id)), departures = [...prev].filter(id => !cur.includes(id));
  for (const id of arrivals) { S.seen[id] = S.seen[id] || now; S.arrived[id] = now; delete S.left[id]; }
  for (const id of departures) S.left[id] = now;
  S.residing = cur;
  const prevLevel = S.view.level || 1, levelUps = [];
  for (let n = prevLevel + 1; n <= M.level.n; n++) levelUps.push(n);
  const patches = awardPatches(S, M, now);
  ensureDirectives(S, M, now);
  const events = { arrivals, departures, levelUps, patches };
  if (!silent) {
    for (const id of departures) pushDispatch(S, `${SPX[id].name} moved off for now. ${SPX[id].gone}`, now, 'species');
    for (const id of arrivals) pushDispatch(S, SPX[id].arrive, now, 'species');
    for (const n of levelUps) pushDispatch(S, levelLine(n), now, 'level');
  }
  S.view.level = M.level.n;
  S.view.trees = M.trees;
  saveNow();
  app.emit('render');
  if (!silent) app.emit('events', events);
  return events;
}

export function saveNow() {
  if (!app.S || app.S.demo) return true;
  const ok=persist(app.S);
  if (app.unsaved!==!ok) {
    app.unsaved=!ok;
    app.emit('storage', !ok);
  }
  return ok;
}

export function restoreBackup(state) {
  if (app.unsaved || app.S?.demo || state.demo) return false;
  // Do not switch the live ledger until the replacement is durable.
  if (!persist(state)) return false;
  setState(state);
  return true;
}

/* ---------- ledger actions ---------- */
export function addEntry(e, source = 'text') {
  const S = app.S, now = app.now();
  const before = app.M;
  const t = { id: uid(), ts: e.ts ?? now, amount: Math.round(e.amount * 100) / 100, type: e.type, category: e.category, note: e.note || e.category, source };
  labelEntry(S,t,e.pocket);
  S.txns.unshift(t);
  markVisit(S, now);
  const m = computeModel(S, now);
  const fmt = v => app.fmt(v);
  let line;
  if (t.type === 'saving') {
    const grown = m.trees - before.trees;
    if (m.queued > before.queued) line = `${fmt(t.amount)} saved. ${m.queued} in the nursery. One seed sprouts each day.`;
    else if (grown > 0) line = `${fmt(t.amount)} into the ${S.goal.name}. A sapling went in by the creek.`;
    else line = `${fmt(t.amount)} into the ${S.goal.name}. ${fmt(m.treesToSave)} more earns the next seed.`;
  } else if (source === 'shared') line = `Picked up ${fmt(t.amount)} at ${t.note} from a shared message. Filed under ${t.category}.`;
  else if (isLate(t.ts) && t.category === 'Food') line = `Late order on the ridge, ${fmt(t.amount)} on ${t.note}. The heron notices those.`;
  else if (m.safe < 0) line = `${fmt(t.amount)} on ${t.note} puts today over the line. Haze is thickening by the creek.`;
  else line = `Logged ${fmt(t.amount)} for ${t.note}. ${fmt(m.safe)} of room left on today's line.`;
  pushDispatch(S, line, now, 'log');
  commit();
  return t;
}
export function removeEntry(id) {
  const S = app.S, i = S.txns.findIndex(t => t.id === id);
  if (i < 0) return null;
  const [t] = S.txns.splice(i, 1);
  commit({ silent: true });
  return t;
}
export function restoreEntry(t) {
  labelEntry(app.S,t,t.pocket);
  app.S.txns.push(t);
  app.S.txns.sort((a, b) => b.ts - a.ts);
  commit({ silent: true });
}
export function updateEntry(id, patch) {
  const t = app.S.txns.find(x => x.id === id);
  if (!t) return;
  Object.assign(t, patch);
  if (patch.category) t.type = patch.category === 'Savings' ? 'saving' : 'expense';
  labelEntry(app.S,t,t.pocket);
  commit();
}

/* ---------- directives ---------- */
export function claimDirective(id) {
  const S = app.S, M = app.M, now = app.now();
  const i = S.directives.findIndex(d => d.id === id);
  if (i < 0) return null;
  const d = S.directives[i];
  if (!evalDir(d, M, S, v => app.fmt(v)).done) return null;
  S.claims.push({ id: uid(), kind: d.kind, ts: now });
  S.directives.splice(i, 1);
  S.directives.splice(i, 0, makeDir(pickKind(S, M, S.claims.length, d.kind), M, now));
  pushDispatch(S, 'Directive complete. Three seeds earned for the nursery.', now, 'claim');
  const before = app.M.trees;
  commit();
  return { trees: app.M.trees - before };
}
export const TREES_FOR_CLAIM = TREES_PER_CLAIM;

/* ---------- dispatch on request ---------- */
export function freshDispatch() {
  const S = app.S, C = candidates(app.M, S, v => app.fmt(v)), cur = S.dispatches[0]?.text;
  for (let k = 0; k < C.length; k++) {
    S.dIdx = ((S.dIdx || 0) + 1) % 1000;
    const t = C[S.dIdx % C.length];
    if (t !== cur) return pushDispatch(S, t, app.now(), 'note');
  }
  return null;
}

/* ---------- forest lifecycle ---------- */
export function startForest(opts) {
  setState(newForest({ ...opts, now: Date.now() }));
  if (app.S.trail) rename(app.S.trail,opts.nickname);
  app.S.settings.sound = opts.sound !== false;
  app.S.view.guided = true;
  app.S.view.estimate = !!opts.estimate;
  ensureDirectives(app.S, app.M, app.now());
  pushDispatch(app.S, 'New ledger on CH-04. Log your first entry and I will start reading the valley.', app.now(), 'note');
  commit({ silent: true });
}
export function loadDemo(kind = 'demo') {
  if (app.S && !app.S.demo) app.previous=app.S;
  const cur = app.S?.currency || 'INR';
  setState(demoState(kind, Date.now(), cur));
  const S = app.S, M = app.M;
  // Everything that happened before the last visit counts as already seen.
  S.residing = M.residents.slice();
  for (const id of S.residing) { S.seen[id] = S.seen[id] || S.view.lastVisit; S.arrived[id] = S.arrived[id] || S.view.lastVisit; }
  const seenTrees = M.plantings.filter(p => p.ts <= S.view.lastVisit).length;
  S.view.trees = seenTrees;
  S.view.level = LEVELS.filter(L => L.at <= seenTrees).pop().n;
  awardPatches(S, M, S.view.lastVisit);
  ensureDirectives(S, M, app.now());
  saveNow();
  app.emit('render');
}
export function eraseAll() {
  if (!clearAll()) return false;
  app.unsaved=false;
  app.previous=null;
  app.emit('storage',false);
  app.S = null;
  app.M = null;
  return true;
}
export function setCurrency(c) { app.S.currency = c; commit({ silent: true }); }
export function setBudgetGoal({ budget, goalName, goalTarget, saved }) {
  const S = app.S;
  if (budget > 0) { S.budget = budget; S.view.estimate=false; }
  if (goalTarget > 0) S.goal.target = goalTarget;
  if (goalName) S.goal.name = goalName.slice(0, 28);
  if (saved != null && saved >= 0) S.reserveBase = saved;
  commit();
}
export const parseMoneyInput = (v, currency) => {
  const n = parseFloat(String(v).replace(/[,\s₹$€]/g, ''));
  return isFinite(n) && n >= 0 ? toINR(n, currency) : NaN;
};
export { pct, sod };
