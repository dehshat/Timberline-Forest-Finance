import test from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../web/js/store.js';
import { state, spend, put } from './helpers.mjs';
import { savedFor } from '../web/js/money.js';

const v6 = () => ({
  version: 6, onboarded: true, createdAt: new Date('2026-11-01T10:00').getTime(), activeGoalId: 'g1',
  goals: [{ id: 'g1', name: 'Trip', targetAmount: 1000, savedAmount: 600, currency: 'USD', deadline: '2027-03-01', status: 'active', createdAt: 1 }],
  transactions: [
    { id: 'a', goalId: 'g1', type: 'deposit', amount: 400, note: 'Pay day', addedToGoal: true, timestamp: 5, date: '2026-11-02' },
    { id: 'b', goalId: 'g1', type: 'temptation', amount: 100, note: 'Skipped takeout', addedToGoal: true, timestamp: 6, date: '2026-11-03' },
    { id: 'c', goalId: 'g1', type: 'temptation', amount: 50, note: 'Shoes', addedToGoal: false, timestamp: 7, date: '2026-11-04' }],
  expeditions: { g1: { s1_boss: { cleared: true, clearedAt: 9 }, s2_boss: { cleared: false }, s3_boss: { cleared: true } } },
  companion: { id: 'pip' }, camp: { tier: 3, timber: 120 }, settings: { currency: 'USD', sound: false, haptics: true },
});

test('v6 saves move over with every deposit, beacon and setting', () => {
  const S = store.upgrade(v6()), g = S.goals[0];
  assert.equal(savedFor(S, g), 600); assert.equal(g.base, 100); assert.equal(g.target, 1000); assert.equal(g.by, '2027-03-01');
  assert.equal(S.entries.length, 2); assert.equal(S.wants[0].state, 'passed'); assert.equal(S.currency, 'USD'); assert.equal(S.companion, 'pika');
  assert.deepEqual(g.lit.map(Boolean), [true, false, false, false], 'only the unbroken run stays lit'); assert.equal(S.regions, 2);
  assert.equal(S.errands, 8); assert.equal(S.settings.sound, false); assert.equal(S.setup, false, 'the budget still has to be asked for');
  assert.ok(store.normalize(JSON.parse(JSON.stringify(S))));
});
test('v2 saves move over with budget, spending and savings', () => {
  const ts = new Date('2026-05-05T12:00').getTime();
  const S = store.upgrade({ v: 2, createdAt: ts, budget: 12000, reserveBase: 500, goal: { name: 'Reserve', target: 20000 }, txns: [{ ts, amount: 240, type: 'expense', category: 'Food', note: 'Lunch' }, { ts, amount: 1000, type: 'saving', category: 'Savings', note: 'x' }] });
  assert.equal(S.budget, 12000); assert.equal(savedFor(S, S.goals[0]), 1500); assert.equal(S.entries[0].day, '2026-05-05'); assert.equal(S.setup, true);
});
test('a backup restores to the same state', () => {
  const S = state(); spend(S, '2026-06-01', 12.5); put(S, '2026-06-02', 100); S.trees.push({ x: 1, z: 2, k: 'birch', day: '2026-06-01' });
  assert.deepEqual(store.restore(store.backup(S)), JSON.parse(JSON.stringify(S)));
});
test('bad files are refused and hostile values are cleaned', () => {
  for (const t of ['', 'x', '{}', '{"app":"other","state":{}}', '{"app":"timberline","state":null}']) assert.equal(store.restore(t), null);
  const S = state(); S.entries = [{ id: '1', type: 'spend', amount: 'NaN', day: '2026-06-01' }, { id: '2', type: 'spend', amount: 5, cat: '<img>', note: 7, day: '2026-06-01' }, { id: '3', type: 'spend', amount: 5, day: 'soon' }];
  S.regions = 99; S.goalId = 'missing'; S.trees = [{ x: 'a', z: 1 }];
  const n = store.normalize(JSON.parse(JSON.stringify(S)));
  assert.equal(n.entries.length, 1); assert.equal(n.entries[0].cat, 'Other'); assert.equal(n.regions, 4); assert.equal(n.goalId, n.goals[0].id); assert.equal(n.trees.length, 0);
});
test('unreadable saved data is reported, not replaced', () => {
  const mem = { [store.KEY]: '{oops' }; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } };
  assert.deepEqual(store.load(), { state: null, broken: true }); assert.equal(mem[store.KEY], '{oops');
  store.save(state()); assert.equal(store.load().state.goals[0].name, 'Laptop'); store.erase(); assert.deepEqual(store.load(), { state: null, broken: false });
  delete globalThis.localStorage;
});
test('the Android shell file is used when present', () => {
  let file = ''; globalThis.TimberlineNative = { readLedger: () => file, saveLedger: t => { file = t; return true; }, eraseLedger: () => { file = ''; return true; } };
  assert.equal(store.save(state()), true); assert.equal(store.load().state.budget, 3000);
  globalThis.TimberlineNative.readLedger = () => { throw new Error('Error calling method'); }; assert.equal(store.load().broken, true);
  delete globalThis.TimberlineNative;
});
