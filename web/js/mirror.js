// The old valley reads the 9.0 records and never writes them. Goals, entries, wants and the budget are copied in
// each time it opens; lessons, trees, story and everything else that belongs to the valley stay in its own save.

import { CATS } from './rules.js';
import { newGoal } from './store.js';

const major = n => Math.round(n) / 100;
let on = false, core = null;
export const mirrored = () => on;
// Money is only changed in one place, so the valley's own forms hand over to the new ones.
export const handOver = act => { if (on) location.href = `index.html#${act}`; return on; };

export function reflect(S, view, rows) {
  const was = new Map(S.goals.map(g => [g.id, g])), first = rows.reduce((d, e) => (e.day < d ? e.day : d), view.startDay);
  S.currency = view.currency; S.budget = major(view.budget); S.startDay = first < S.startDay ? first : S.startDay;
  const flow = new Map(); const add = (id, n) => flow.set(id, (flow.get(id) || 0) + n);
  S.entries = [];
  for (const e of rows) {
    const goal = e.goal && e.goal !== 'pool' ? e.goal : null;
    if (e.kind === 'SPEND') S.entries.push({ id: e.id, type: 'spend', amount: major(e.amount), cat: CATS[e.cat] ? e.cat : 'Other', note: (e.note || '').slice(0, 40), day: e.day, at: e.at });
    else if (e.kind === 'SAVE' && goal && !e.opening) { S.entries.push({ id: e.id, type: 'save', amount: major(e.amount), cat: 'Savings', note: (e.note || '').slice(0, 40), day: e.day, at: e.at, goalId: goal }); add(goal, e.amount); }
  }
  // The valley knows only savings that go in. Openings, withdrawals and moves are folded into the goal's starting figure.
  S.goals = view.goals.map(g => { const o = was.get(g.id); return { ...newGoal({ name: g.name, target: major(g.target), by: g.by, createdAt: g.createdAt, lit: o?.lit, doneAt: g.status === 'COMPLETED' ? o?.doneAt || Date.now() : null }), id: g.id, base: major(g.saved - (flow.get(g.id) || 0)) }; });
  // On the first copy after an update the ids are new, so beacons already lit are matched by name.
  for (const g of S.goals) if (!was.has(g.id)) { const o = [...was.values()].find(x => x.name === g.name); if (o) g.lit = o.lit; }
  S.goalId = S.goals.some(g => g.id === view.focus) ? view.focus : S.goals[0]?.id || null;
  S.wants = view.wants.map(w => ({ id: w.id, name: w.name, amount: major(w.amount), at: w.at, until: w.until, state: w.state, doneDay: w.doneDay || (w.state === 'waiting' ? null : w.until) }));
  if (!S.setup) { S.setup = true; S.tour = -1; }
  return S;
}
export async function bringAcross(S) {
  const { openCore } = await import('./core/host.js'); core = await openCore(); const view = core.run('view');
  if (!view.goals.length) return false;
  on = true; reflect(S, view, core.run('history', { limit: 1000 })); return true;
}
// The price check still works in the valley. What it parks or drops goes into the real waiting list.
export function park(S, w, dropped) { if (!on) return w; const r = core.run('addWant', { name: w.name, amount: Math.round(w.amount * 100), days: dropped ? 0 : 3, ...(dropped ? { passed: true } : {}), ...(w.pull ? { pull: w.pull } : {}) }); w.id = r.id; return w; }
