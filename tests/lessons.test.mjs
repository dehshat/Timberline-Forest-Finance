// Plays every lesson many times without a screen and checks the copy, the numbers and the answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, TOPICS, headStart, minTrap, routeCost, wellYears } from '../web/js/lessons.js';
import * as game from '../web/js/game.js';
import { normalize } from '../web/js/store.js';
import { addDays } from '../web/js/util.js';
import { state, START } from './helpers.mjs';

const m = n => { assert.ok(Number.isFinite(n), 'money is a number'); return '$' + Math.round(n * 100) / 100; };
const val = (x, ...a) => (typeof x === 'function' ? x(...a) : x), KINDS = ['pine', 'boat', 'mill', 'hut', 'stall', 'jar', 'chest', 'boulder', 'flag', 'lamp', 'well', 'tulip', 'bridge', 'coins'];
const text = (id, t) => { assert.equal(typeof t, 'string', id); assert.doesNotMatch(t, /undefined|NaN|null|Infinity|\[object|!|—|\p{Extended_Pictographic}/u, `${id}: ${t}`); };
const plots = (id, p) => { assert.ok(p.length >= 1 && p.length <= 6, id); for (const [k, l, v, t] of p) { assert.ok(KINDS.includes(k), `${id}: ${k}`); text(id, l); text(id, t); assert.ok(v >= 0 && v <= 1.08, `${id}: ${l} height ${v}`); assert.ok(l.length <= 28 && t.length <= 16, `${id}: label fits: ${l} / ${t}`); } };
const any = a => a[Math.floor(Math.random() * a.length)];

function playOnce(L) {
  const P = L.play, id = L.id;
  if (P.type === 'choose') return P.rounds.map(R => { text(id, val(R.say, m)); if (R.p) plots(id, val(R.p, m)); const o = any(R.o); text(id, val(o[0], m)); text(id, val(o[1], m)); if (o[2]) plots(id, val(o[2], m)); return 0; });
  if (P.type === 'sim') {
    const s = P.init(); s.k = 0; let guard = 0;
    while (!s.end && s.k < P.n) { assert.ok(guard++ < 60, id); const k = s.k; plots(id, P.p(s, m, k)); text(id, P.say(s, k, m)); s.say = null; const o = any(P.o(s, k, m)); text(id, o[0]); o[1](s); if (s.say) text(id, s.say); if (s.stay) s.stay = 0; else s.k++; plots(id, P.p(s, m, k)); }
    return s;
  }
  if (P.type === 'guess') { for (let k = 0; k <= P.steps; k++) plots(id, [P.at(k, m)]); assert.ok(P.answer >= P.min && P.answer <= P.max, id); assert.ok(Math.abs(P.start - P.answer) > (P.max - P.min) * 0.08, `${id}: the start gives it away`); return P.start; }
  if (P.type === 'tune') { const all = []; for (let v = P.min; v <= P.max; v += P.step) { all.push(v); const o = P.out(v, m); plots(id, o.p); text(id, o.say); text(id, P.f(v, m)); } P.goals.forEach((g, i) => { text(id, val(g.ask, m)); text(id, g.then); assert.ok(all.some(g.ok), `${id}: goal ${i} can be reached`); }); assert.equal(P.goals[0].ok(P.start), false, id); return P.start; }
  if (P.type === 'split') { assert.equal(P.start.reduce((a, b) => a + b), 6); let me = 100, r = 100; for (const R of P.rounds) { text(id, R.say); assert.equal(R.x.length, P.p.length); me *= P.start.reduce((a, c, i) => a + c / 6 * R.x[i], 0); r *= P.rival[1].reduce((a, c, i) => a + c * R.x[i], 0); } return { me, rival: r }; }
  if (P.type === 'market') { assert.equal(P.prices.length, P.say.length); return { me: 100, hold: 100 / P.prices[0] * P.prices.at(-1) }; }
  throw new Error('unknown play type in ' + id);
}
test('42 lessons, seven to a topic, with nothing repeated', () => {
  assert.equal(LESSONS.length, 42); for (const k of ['id', 't', 'name', 'keep']) assert.equal(new Set(LESSONS.map(l => l[k])).size, 42, k);
  for (const k of Object.keys(TOPICS)) assert.equal(LESSONS.filter(l => l.topic === k).length, 7);
  assert.equal(new Set(LESSONS.slice(0, 6).map(l => l.topic)).size, 6, 'the first six days cover six topics');
});
for (const L of LESSONS) test(`plays through: ${L.t}`, () => {
  text(L.id, val(L.story, m)); text(L.id, L.real); text(L.id, L.src); text(L.id, L.keep);
  assert.ok(!val(L.story, m).toLowerCase().includes(L.name.toLowerCase().replace(/^(an?|the) /, '')) || L.id === 'fees', 'the story does not give the name away');
  for (let i = 0; i < 60; i++) text(L.id, L.told(playOnce(L), m));
  const [q, o, a, why] = L.q; text(L.id, val(q, m)); text(L.id, why); assert.ok(o.length >= 2 && o.length <= 3 && o[a] !== undefined); o.forEach(x => text(L.id, val(x, m)));
  if (L.mine) { const x = { f: m, saved: 1000, budget: 500, goal: 'Laptop', by: '' }; text(L.id, L.mine(x)); text(L.id, L.mine({ ...x, saved: 0, budget: 0, goal: '' })); }
});
test('the numbers quoted in the copy are the numbers the maths gives', () => {
  const near = (a, b, e = 0.6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), by = id => LESSONS.find(l => l.id === id).play;
  near(100 * 1.2 ** 8, 430); near(100 / 1.06 ** 12, 50); near(100 * 1.07 ** 30, 761); near(100 * 1.055 ** 30, 498); near(minTrap(() => 10).n, 13); near(minTrap().n, 77);
  near(headStart(25, 34), 1574); near(headStart(35, 64), 1223); assert.ok(routeCost((a, b) => b.r - a.r) < routeCost((a, b) => a.b - b.b));
  near(100 * 1.05 ** 10, 163); near(50 * 1.4 * 0.7 * 1.5 * 0.65 + 50 * 1.05 * 1.05, 102.9); near(100 * 1.2 * 0.875 * 1.25 * 0.85, 111.56); near(100 * 1.14 * 1.14 * 0.4, 52); near(100 * 1.15 ** 3, 152);
  assert.ok(wellYears(4) > 30 && wellYears(4.5) < 30); near(by('credit').rounds[2].x[1], 0.4, 0);
  assert.equal([...Array(25)].findIndex((_, i) => 7 - 26.4 / Math.sqrt(i + 1) >= 0) + 1, 15);
});

const D = n => addDays(START, n), done = (S, n, ok = true) => game.finishLesson(S, game.lessonFor(S, D(n)).id, ok, D(n));
test('one new lesson a day, in order, and a missed day skips nothing', () => {
  const S = state(); assert.equal(game.lessonFor(S, D(0)).id, LESSONS[0].id); assert.deepEqual(done(S, 0), { fresh: true, count: 1 });
  assert.equal(game.lessonFor(S, D(0)).id, LESSONS[0].id, 'finished today, so today keeps it'); assert.equal(game.lessonFor(S, D(9)).id, LESSONS[1].id);
});
test('replaying an old lesson does not use up the day', () => {
  const S = state(); done(S, 0); const r = game.finishLesson(S, LESSONS[0].id, false, D(1)); assert.equal(r.fresh, false); assert.notEqual(S.learn.day, D(1)); assert.equal(S.learn.done[LESSONS[0].id].ok, true); assert.equal(game.lessonFor(S, D(1)).id, LESSONS[1].id);
});
test('after the last lesson the oldest comes round again', () => {
  const S = state(); for (let i = 0; i < 42; i++) assert.equal(done(S, i).count, i + 1); assert.equal(game.lessonFor(S, D(42)).id, LESSONS[0].id); assert.equal(done(S, 42).fresh, false); assert.equal(game.lessonFor(S, D(43)).id, LESSONS[1].id);
});
test('the look back asks about an older lesson and has one right name', () => {
  const S = state(); assert.equal(game.recallFor(S, D(0)), null); done(S, 0); assert.equal(game.recallFor(S, D(0)), null);
  for (let i = 1; i < 42; i++) { const r = game.recallFor(S, D(i)); assert.equal(r.names.length, 3); assert.equal(new Set(r.names).size, 3); assert.equal(r.names[r.right], r.lesson.name); assert.ok(S.learn.done[r.lesson.id]); assert.ok(!r.names.includes(game.lessonFor(S, D(i)).name), 'no spoiler'); done(S, i); }
});
test('progress survives saving, older saves start at zero, and junk is dropped', () => {
  const S = state(); done(S, 0); done(S, 1); assert.deepEqual(normalize(JSON.parse(JSON.stringify(S))).learn, S.learn);
  const old = JSON.parse(JSON.stringify(S)); delete old.learn; assert.deepEqual(normalize(old).learn, { day: null, id: null, done: {} });
  assert.deepEqual(normalize({ ...old, learn: { day: '2026-06-01', id: 'nope', done: { nope: { first: 'x' }, bond: 4 } } }).learn, { day: null, id: null, done: {} });
});
