// Progress in the places past the pass. Nothing here is due on any day, and nothing is ever lost.

import { TRICKS } from './tricks.js';
import { COUNTERS } from './counters.js';
import { PAPERS } from './papers.js';
import { STONES } from './stones.js';
import { dayOf } from './util.js';

export const SETS = {
  tricks: { items: TRICKS, by: 'stall', place: 'fair' }, counters: { items: COUNTERS, by: 'desk', place: 'harbour' }, papers: { items: PAPERS, by: 'shelf', place: 'archive' },
};
export const SET_AT = { fair: 'tricks', harbour: 'counters', archive: 'papers' };
export const itemById = (set, id) => SETS[set].items.find(i => i.id === id) || null;
export const itemsAt = (set, key) => SETS[set].items.filter(i => i[SETS[set].by] === key);
export const doneIn = (S, set) => SETS[set].items.filter(i => S.wide[set][i.id]);
export const openAt = (S, set, key) => itemsAt(set, key).filter(i => !S.wide[set][i.id]).length;
// The next one at a stall, desk or shelf. Once they've all been played, the one seen longest ago comes round again.
export function nextAt(S, set, key) {
  const all = itemsAt(set, key), D = S.wide[set];
  return all.find(i => !D[i.id]) || [...all].sort((a, b) => (D[a.id].last < D[b.id].last ? -1 : D[a.id].last > D[b.id].last ? 1 : D[a.id].n - D[b.id].n))[0] || null;
}
export function finishItem(S, set, id, ok, day = dayOf()) {
  const D = S.wide[set], d = D[id], n = SETS[set].items.length;
  D[id] = { first: d?.first || day, last: day, n: (d?.n || 0) + 1, ok: !!ok || !!d?.ok, ...(d?.got ? { got: 1 } : {}) };
  const count = doneIn(S, set).length;
  return { fresh: !d, count, total: n, all: !d && count === n };
}
export function readStone(S, id, day = dayOf()) { const fresh = !S.wide.stones[id]; if (fresh) S.wide.stones[id] = day; return fresh; }
export const progress = S => ({ ...Object.fromEntries(Object.entries(SETS).map(([k, s]) => [k, [doneIn(S, k).length, s.items.length]])), stones: [Object.keys(S.wide.stones).length, STONES.length] });
// What usually sells to this person, from the reasons noted on the waiting list.
export const PULLS = {
  sale: { label: 'It\'s on sale', why: 'The old price did the selling. If it had never been higher, would you still want it?' },
  ends: { label: 'The offer ends soon', why: 'A deadline takes away the time you\'d use to say no. You took the time.' },
  crowd: { label: 'Everyone has one', why: 'Other people wanting it told you it was good. They don\'t know what you need.' },
  easy: { label: 'Small payments', why: 'Cut into pieces, a price stops feeling like a price. The full amount is the one you pay.' },
  feed: { label: 'Saw it in a feed', why: 'Seeing a thing again and again feels a lot like wanting it. That\'s what the repeats are for.' },
  tired: { label: 'Long week', why: 'You wanted a rest, and this was the nearest thing for sale.' },
  need: { label: 'I need it', why: 'Needs hold up after a wait. Wants mostly don\'t.' },
};
export function pullCount(S) {
  const n = {}; for (const w of S.wants) if (PULLS[w.pull] && w.pull !== 'need') n[w.pull] = (n[w.pull] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1]);
}
