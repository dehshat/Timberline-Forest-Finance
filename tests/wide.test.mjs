// The places past the pass: where things are, what the games hold, and that nothing is lost or repeated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from './helpers.mjs';
import * as A from '../web/js/world/atlas.js';
import { TRICKS, STALL } from '../web/js/tricks.js';
import { COUNTERS, DESK, bestFor } from '../web/js/counters.js';
import { PAPERS, SHELF } from '../web/js/papers.js';
import { STONES } from '../web/js/stones.js';
import { PULLS, SETS, finishItem, itemsAt, nextAt, openAt, progress, pullCount, readStone } from '../web/js/wide.js';
import * as store from '../web/js/store.js';
import * as voice from '../web/js/voice.js';

const m = n => '₹' + Math.round(n * 100) / 100, ids = L => new Set(L.map(x => x.id)).size === L.length;
const clean = (t, id) => { assert.ok(t && t.length > 0, id); assert.doesNotMatch(t, /!|—|undefined|NaN|null|Infinity|\[object|=>|\p{Extended_Pictographic}/u, `${id}: ${t}`); };
const val = x => (typeof x === 'function' ? x(m) : x);

test('every stall, desk, shelf and stone can be stood at and walked to', () => {
  const spots = [...Object.entries(A.STANDS).flatMap(([p, s]) => Object.keys(s).map(k => [`${p} ${k}`, A.frontOf(p, k)])), ...A.stonePlaces().map(s => [s.id, s])];
  for (const [n, q] of spots) {
    assert.ok(A.canStand(q.x, q.z, A.BOUNDS.north), n + ' is out of reach'); assert.ok(!A.inLake(q.x, q.z), n + ' is in the lake');
    let at = A.CAMP; for (const next of A.route(A.CAMP, q)) { const d = Math.hypot(next.x - at.x, next.z - at.z); for (let i = 0; i <= d; i++) { const x = at.x + (next.x - at.x) * i / (d || 1), z = at.z + (next.z - at.z) * i / (d || 1), k = A.keepIn(x, z, A.BOUNDS.north); assert.ok(Math.hypot(k.x - x, k.z - z) < 3, `${n}: the way leaves open ground at ${x.toFixed()},${z.toFixed()}`); } at = next; }
    assert.ok(Math.hypot(at.x - q.x, at.z - q.z) < 0.01, n);
  }
});
test('nobody can be steered outside the valley or through a cloud bank', () => {
  for (let x = -120; x <= 120; x += 7) for (let z = -130; z <= 125; z += 7) { const q = A.keepIn(x, z, A.GATES[0]), r = A.keepIn(q.x, q.z, A.GATES[0]); assert.ok(Math.hypot(q.x - r.x, q.z - r.z) < 0.01); assert.ok(q.z >= A.GATES[0] - 0.01); }
});
test('the content fits the places', () => {
  assert.deepEqual([TRICKS.length, COUNTERS.length, PAPERS.length, STONES.length], [30, 10, 30, 48]); for (const L of [TRICKS, COUNTERS, PAPERS, STONES]) assert.ok(ids(L));
  assert.deepEqual(Object.keys(STALL).sort(), Object.keys(A.STALLS).sort()); assert.deepEqual(Object.keys(DESK).sort(), Object.keys(A.DESKS).sort()); assert.deepEqual(Object.keys(SHELF).sort(), Object.keys(A.SHELVES).sort());
  for (const [set, { place }] of Object.entries(SETS)) for (const k of Object.keys(A.STANDS[place])) assert.ok(itemsAt(set, k).length, `${set} ${k} is empty`);
  assert.deepEqual(A.stonePlaces().map(s => s.id).sort(), STONES.map(s => s.id).sort());
});
test('tricks: marked lines exist, the name waits until after, copy is clean', () => {
  for (const t of TRICKS) {
    const L = t.lines(m).map(l => l[1]), before = [val(t.say), ...L].join(' ').toLowerCase(); assert.ok(L.length >= 4 && t.hit.every(i => L[i]), t.id); for (const x of [...L, val(t.say), t.name, val(t.why), val(t.who), val(t.next)]) clean(x, t.id);
    assert.ok(!before.includes(t.name.toLowerCase()), `${t.id} gives its name away`);
  }
  assert.ok(TRICKS.filter(t => !t.hit.length).length >= 3, 'some offers are fair');
});
test('counters: the first two can be taken for a lot, and the one who asks cannot', () => {
  for (const c of COUNTERS) {
    const [a, b, z] = c.who.map(w => bestFor(c, w)); assert.ok(a?.keep > 0 && b?.keep > 0, c.id); if (!c.who[2].never) assert.ok(z.keep < Math.max(a.keep, b.keep) * 0.6, `${c.id}: ${z.keep} against ${a.keep}`); else assert.equal(z.keep, 0, c.id);
    assert.ok(c.q[1][c.q[2]], c.id); for (const x of [c.t, c.story(m), c.name, c.real, c.keep, c.q[0], c.q[3], ...c.q[1], ...c.who.flatMap(w => [w.say(m), w.yes].filter(Boolean))]) clean(x, c.id);
    for (const w of c.who) { const v = Object.fromEntries(c.lv.map(l => [l[0], l[5]])), r = w.ok(v, c.out(v)); if (r !== true) clean(r, c.id); }
    assert.ok(!c.story(m).toLowerCase().includes(c.name.toLowerCase()), c.id + ' gives its name away');
  }
});
test('papers and stones: complete, answerable, clean', () => {
  for (const p of PAPERS) { assert.ok(p.o[p.a], p.id); assert.ok(p.y >= 1400 && p.y < 2026, p.id); for (const x of [p.t, p.by, p.kind, p.set, p.ask, p.then, p.use, ...p.o]) clean(String(x), p.id); assert.ok(!(p.set + p.ask).includes(p.t), p.id + ' gives its title away'); }
  for (const s of STONES) { clean(s.t, s.id); clean(s.x, s.id); assert.ok(s.x.length < 260, s.id); }
});
test('playing fills a set once, and a finished shelf starts over with the oldest', () => {
  const S = state(), L = itemsAt('tricks', 'tags'), first = nextAt(S, 'tricks', 'tags'); assert.equal(first, L[0]);
  assert.deepEqual(finishItem(S, 'tricks', first.id, false, '2026-06-01'), { fresh: true, count: 1, total: 30, all: false }); S.wide.tricks[first.id].got = 1;
  assert.equal(finishItem(S, 'tricks', first.id, true, '2026-06-02').fresh, false); assert.deepEqual(S.wide.tricks[first.id], { first: '2026-06-01', last: '2026-06-02', n: 2, ok: true, got: 1 });
  for (const t of L.slice(1)) finishItem(S, 'tricks', t.id, true, '2026-06-03'); assert.equal(openAt(S, 'tricks', 'tags'), 0); assert.equal(nextAt(S, 'tricks', 'tags').id, first.id);
  let last; for (const c of COUNTERS) last = finishItem(S, 'counters', c.id, true); assert.equal(last.all, true); assert.equal(readStone(S, 'meadow0'), true); assert.equal(readStone(S, 'meadow0'), false); assert.deepEqual(progress(S).stones, [1, 48]); assert.equal(S.entries.length, 0);
});
test('saves keep all of it, older saves get an empty start, bad values are dropped', () => {
  const S = state(); finishItem(S, 'papers', PAPERS[0].id, true, '2026-06-01'); finishItem(S, 'tricks', TRICKS[0].id, true, '2026-06-01'); S.wide.tricks[TRICKS[0].id].got = 1; readStone(S, 'lake2', '2026-06-01'); S.settings.stick = 'right'; store.addWant(S, { name: 'Shoes', amount: 5, days: 3, pull: 'sale' });
  const n = store.restore(store.backup(S)); assert.deepEqual(n.wide, S.wide); assert.equal(n.settings.stick, 'right'); assert.equal(n.wants[0].pull, 'sale'); assert.deepEqual(pullCount(n), [['sale', 1]]);
  const old = JSON.parse(JSON.stringify(state())); delete old.wide; delete old.settings.stick; delete old.seen.wide; const o = store.normalize(old); assert.deepEqual(progress(o), { tricks: [0, 30], counters: [0, 10], papers: [0, 30], stones: [0, 48] }); assert.equal(o.settings.stick, 'left'); assert.equal(!!o.seen.wide, false);
  const bad = JSON.parse(JSON.stringify(state())); bad.wide = { tricks: { nope: { n: 1 }, [TRICKS[0].id]: 'x' }, stones: { zzz: 'soon' }, papers: 4 }; bad.settings.stick = 'up'; const b = store.normalize(bad); assert.deepEqual(progress(b).stones, [0, 48]); assert.equal(b.settings.stick, 'left');
});
test('the Lookout keeps to the voice out there, and pull reasons are clean', () => {
  for (const p of Object.values(PULLS)) { clean(p.label, 'pull'); clean(p.why, 'pull'); }
  const out = Object.keys(A.PLACES).map(voice.arrived); for (const [set, s] of Object.entries(SETS)) for (const count of [1, s.items.length]) out.push(voice.filled(set, { count, total: s.items.length, all: count === s.items.length }));
  for (const l of out) { assert.ok(l.length < 130, l); assert.ok((l.match(/[.?](\s|$)/g) || []).length <= 2, 'over two sentences: ' + l); clean(l, 'voice'); }
});
