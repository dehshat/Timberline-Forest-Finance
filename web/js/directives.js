// Field directives: three short goals at a time. Finishing one plants three trees.

import { uid, sod, addDays, r100, isLate, DAY } from './util.js';
import { WANTS } from './catalog.js';

export const KINDS = ['zero', 'cap', 'reserve', 'streak', 'quiet'];
export const TREES_PER_CLAIM = 3;
export const capValid = m => !!m.top && m.top[1] >= 0.7 * m.base;

export function makeDir(kind, m, now) {
  const d = { id: uid(), kind, issued: now, issuedDay: sod(now) };
  if (kind === 'cap') {
    const [cat, amt] = m.top || ['Food', m.base * 3];
    d.cat = cat;
    d.cap = cat === 'Food' ? Math.min(r100(m.owlCap), Math.max(100, r100(amt * 0.7))) : Math.max(r100(m.base * 0.3), r100(amt * 0.7));
  }
  if (kind === 'reserve') d.amount = Math.max(100, r100(m.base));
  return d;
}

// Picks a kind that is not already active, skipping a category cap when there is nothing to cap.
export function pickKind(S, m, seed = 0, not = null) {
  const open = KINDS.filter(k => k !== not && !S.directives.some(d => d.kind === k) && (k !== 'cap' || capValid(m)));
  return open.length ? open[seed % open.length] : 'reserve';
}

export function ensureDirectives(S, m, now) {
  // Fill in targets a directive was saved without (demo valleys, older saves).
  for (const d of S.directives) {
    if (d.kind === 'cap' && (!d.cat || !(d.cap > 0))) { const f = makeDir('cap', m, d.issued); d.cat = f.cat; d.cap = f.cap; }
    if (d.kind === 'reserve' && !(d.amount > 0)) d.amount = makeDir('reserve', m, d.issued).amount;
  }
  let i = S.claims.length;
  while (S.directives.length < 3) S.directives.push(makeDir(pickKind(S, m, i++), m, now));
}

// Progress for one directive. fmt formats an INR amount for display.
export function evalDir(d, m, S, fmt) {
  const days = [];
  for (let n = 1; n <= 30; n++) { const a = addDays(m.t0, -n); if (a < d.issuedDay) break; days.push(a); }
  if (d.kind === 'zero') {
    const done = days.some(a => m.tracked(a) && m.spentOn(a) === 0);
    const clean = m.spentToday === 0, frac = (m.now - m.t0) / DAY;
    return {
      title: 'Zero-spend day', desc: 'Go one full day without an expense.',
      pct: done ? 1 : clean ? frac * 0.96 : 0, done,
      label: done ? 'Held a full day at zero' : clean ? 'Nothing logged today. It counts at midnight.' : 'Not today. Tomorrow is a fresh try.',
    };
  }
  if (d.kind === 'cap') {
    const spent = m.cat7[d.cat] || 0, done = spent <= d.cap && days.length >= 1;
    return {
      title: `Keep ${d.cat.toLowerCase()} under ${fmt(d.cap)} this week`, desc: 'Rolling 7 days. Old days drop off as new ones come in.',
      pct: done ? 1 : Math.min(0.99, spent > 0 ? d.cap / spent : 0.99), done,
      label: `${fmt(spent)} of ${fmt(d.cap)}`,
    };
  }
  if (d.kind === 'reserve') {
    const saved = S.txns.filter(t => t.type === 'saving' && t.ts >= d.issued).reduce((s, t) => s + t.amount, 0);
    return {
      title: `Add ${fmt(d.amount)} to ${S.goal.name}`, desc: 'Any deposit counts. Try typing "500 saved".',
      pct: saved / d.amount, done: saved >= d.amount,
      label: `${fmt(Math.min(saved, d.amount))} of ${fmt(d.amount)}`,
    };
  }
  if (d.kind === 'streak') {
    let n = 0;
    for (const a of days) { if (!m.tracked(a)) continue; if (m.held(a)) n++; else break; }
    return { title: 'Hold the line for 3 days', desc: 'Three days in a row under your daily line.', pct: n / 3, done: n >= 3, label: `${Math.min(n, 3)} of 3 days` };
  }
  // quiet: no food, shopping or fun after 22:00 for three nights
  const lateOn = a => S.txns.some(t => t.type === 'expense' && t.ts >= a && t.ts < addDays(a, 1) && isLate(t.ts) && WANTS.includes(t.category));
  const lateToday = lateOn(m.t0);
  let n = 0;
  for (const a of days) { if (lateOn(a)) break; n++; }
  if (lateToday) n = 0;
  return {
    title: 'Three quiet nights', desc: 'No food, shopping or fun orders after 22:00.',
    pct: n / 3, done: n >= 3, label: lateToday ? 'An order tonight reset it' : `${Math.min(n, 3)} of 3 nights`,
  };
}

export const dirIcon = kind => ({ zero: 'haze', cap: 'Food', reserve: 'Savings', streak: 'pine', quiet: 'moon' }[kind] || 'pine');
