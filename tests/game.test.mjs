import test from 'node:test';
import assert from 'node:assert/strict';
import { state, spend, put, at } from './helpers.mjs';
import * as game from '../web/js/game.js';
import { addWant, newGoal } from '../web/js/store.js';
import { PULL_OF } from '../web/js/check.js';
import { finishItem, itemById } from '../web/js/wide.js';
import { CAMP, SPECIES } from '../web/js/rules.js';
import { addDays, dayOf } from '../web/js/util.js';

const D1 = '2026-06-01', D2 = '2026-06-02', plant = (S, n) => { for (let i = 0; i < n; i++) S.trees.push({ x: i, z: 0, k: 'pine', day: D1 }); };

test('a logged day earns a seed, and a day under the line earns another once it is over', () => {
  const S = state(); spend(S, D1, 50);
  assert.equal(game.seedsEarned(S, D1), 1); assert.equal(game.seedsEarned(S, D2), 2);
  spend(S, D1, 500); assert.equal(game.seedsEarned(S, D2), 1);
});
test('saying nothing was spent counts as logging', () => { const S = state(); S.checkins[D1] = 1; assert.equal(game.seedsEarned(S, D2), 2); });
test('savings earn by share of the goal, capped, and splitting a deposit gains nothing', () => {
  const S = state(); put(S, D1, 50); assert.equal(game.seedsForDay(S, D1, D1).save, 1);
  put(S, D1, 250); assert.equal(game.seedsForDay(S, D1, D1).save, 4);
  put(S, D1, 5000); assert.equal(game.seedsForDay(S, D1, D1).save, 4);
  const T = state(); for (let i = 0; i < 20; i++) put(T, D1, 5); assert.equal(game.seedsForDay(T, D1, D1).save, 2);
});
test('days before the start, or in the future, earn nothing', () => { const S = state(); spend(S, '2026-05-20', 5); spend(S, '2026-06-09', 5); assert.equal(game.seedsEarned(S, D2), 0); });
test('deleting entries never removes trees or goes negative', () => { const S = state(); spend(S, D1, 5); plant(S, 1); S.entries = []; assert.equal(game.seedsLeft(S, D1), 0); assert.equal(S.trees.length, 1); });
test('trees are full height after three days', () => { const t = { day: D1 }; assert.ok(game.treeSize(t, D1) < 0.4); assert.equal(game.treeSize(t, '2026-06-04'), 1); assert.equal(game.treeSize(t, '2027-01-01'), 1); });

test('beacons light in order, only when the money is there, and open the next region', () => {
  const S = state(); assert.equal(game.lightBeacon(S, 0), null);
  put(S, D1, 5000);
  assert.deepEqual(game.beacons(S).map(b => b.ready), [true, false, false, false]);
  assert.equal(game.lightBeacon(S, 1), null);
  assert.equal(game.lightBeacon(S, 0).opened, true); assert.equal(S.regions, 2);
  assert.equal(game.beacons(S)[1].ready, true); game.lightBeacon(S, 1); assert.equal(S.regions, 3);
  assert.equal(game.beacons(S)[2].ready, false);
});
test('the summit beacon finishes the goal, and regions stay open for the next one', () => {
  const S = state(); put(S, D1, 10000); for (let i = 0; i < 3; i++) game.lightBeacon(S, i);
  assert.equal(game.lightBeacon(S, 3, 99).finished, true); assert.equal(S.goals[0].doneAt, 99);
  const g = newGoal({ name: 'Trip', target: 100 }); S.goals.push(g); S.goalId = g.id;
  assert.equal(S.regions, 4); assert.equal(game.beacons(S).some(b => b.lit), false);
});
test('wildlife needs both trees and an open region', () => {
  const S = state(); plant(S, 28); assert.ok(!game.residents(S).some(s => s.id === 'otter'));
  S.regions = 2; assert.ok(game.residents(S).some(s => s.id === 'otter'));
  assert.ok(SPECIES.every((s, i) => !i || s.trees > SPECIES[i - 1].trees));
});
test('a species is recorded once a day', () => { const S = state(); assert.equal(game.sight(S, 'fox', D1).first, true); assert.equal(game.sight(S, 'fox', D1).repeat, true); game.sight(S, 'fox', D2); assert.equal(S.sightings.fox.n, 2); });

test('Silas brings one thing a day, and hearing him out builds the camp', () => {
  const S = state(), s = game.silasFor(S, D1); assert.equal(game.silasFor(S, D1), s); assert.equal(s.set, 'tricks'); assert.equal(s.region, 0);
  S.errands = CAMP[1].need - 1; assert.equal(game.heardSilas(S, D1).upgraded, 2); assert.equal(game.heardSilas(S, D1), null); assert.equal(S.errands, CAMP[1].need); assert.equal(game.silasFor(S, D2).done, false);
});
test('forty days with Silas bring forty different things, a counter every fourth, and then he keeps coming', () => {
  const S = state(), seen = []; for (let i = 0; i < 44; i++) { const d = addDays(D1, i), s = game.silasFor(S, d); seen.push(s.set + s.id); if (i < 3) assert.ok(itemById(s.set, s.id).hit.length, 'the first few have something to find'); if (i < 40 && i % 4 === 3) assert.equal(s.set, 'counters'); finishItem(S, s.set, s.id, true, d); game.heardSilas(S, d); }
  assert.equal(new Set(seen.slice(0, 40)).size, 40); assert.equal(S.errands, 44);
});
test('what usually works on you comes up sooner', () => {
  const S = state(); S.errands = 5; for (let i = 0; i < 3; i++) addWant(S, { name: 'x', amount: 5, days: 1, pull: 'ends' }); let n = 0; for (let i = 0; i < 60; i++) if (PULL_OF[game.silasFor(S, addDays(D1, i)).id] === 'ends') n++;
  assert.ok(n > 20, String(n));
});
test('letting a want go earns a seed', () => { const S = state(dayOf()); const w = addWant(S, { name: 'Shoes', amount: 900, days: 3 }); assert.equal(w.until, addDays(dayOf(), 3)); w.state = 'passed'; w.doneDay = dayOf(); assert.equal(game.seedsEarned(S), 1); });
test('the day is done when every part is', () => {
  const S = state(); S.story.n = 12; assert.equal(game.today(S, D1).all, false); spend(S, D1, 5); assert.deepEqual(game.today(S, D1).parts.map(p => p[1]), [false, false, false]);
  plant(S, 1); game.heardSilas(S, D1); assert.equal(game.today(S, D1).all, false); game.finishLesson(S, game.lessonFor(S, D1).id, true, D1); assert.equal(game.today(S, D1).all, true);
  assert.equal(at(D1) > 0, true);
});
