import test from 'node:test';
import assert from 'node:assert/strict';
import { load, save, clearAll, exportJSON, importJSON, normalize, migrateV1, newForest, KEY, SCHEMA } from '../web/js/state.js';
import { NOW, memoryStorage } from './helpers.mjs';

test('saves and loads through storage', () => {
  const store = memoryStorage();
  const S = newForest({ budget: 25000, goalName: 'Bike', goalTarget: 90000, now: NOW });
  S.txns.push({ id: 'a', ts: NOW, amount: 240, type: 'expense', category: 'Food', note: 'Coffee' });
  assert.equal(save(S, store), true);
  const back = load(store);
  assert.equal(back.budget, 25000);
  assert.equal(back.goal.name, 'Bike');
  assert.equal(back.txns.length, 1);
  clearAll(store);
  assert.equal(store.getItem(KEY), null);
  assert.equal(load(store), null);
});

test('backups round-trip and reject other files', () => {
  const S = newForest({ budget: 30000, goalTarget: 50000, now: NOW });
  S.txns.push({ id: 'b', ts: NOW, amount: 500, type: 'saving', category: 'Savings', note: 'Reserve fund' });
  const r = importJSON(exportJSON(S));
  assert.equal(r.error, undefined);
  assert.equal(r.state.txns[0].amount, 500);
  assert.match(importJSON('not json').error, /not a Timberline backup/);
  assert.match(importJSON(JSON.stringify({ app: 'other', state: {} })).error, /not a Timberline backup/);
  assert.match(importJSON(JSON.stringify({ app: 'timberline', state: { v: 99, txns: [] } })).error, /newer version/);
});

test('normalize fills missing fields and drops broken entries', () => {
  const s = normalize({ v: SCHEMA, createdAt: NOW, budget: 20000, goal: { name: 'x', target: 1000 }, txns: [{ ts: NOW, amount: 10 }, { ts: 'bad', amount: 5 }, null] });
  assert.equal(s.txns.length, 1);
  assert.ok(Array.isArray(s.sightings));
  assert.equal(s.settings.reminder.time, '20:30');
  assert.equal(normalize({ v: 1, txns: [] }), null);
});

test('v1 migration keeps only entries the person typed', () => {
  assert.equal(migrateV1({ v: 1, txns: [{ ts: NOW, amount: 10, source: 'sample' }] }), null);
  const S = migrateV1({ v: 1, budget: 18000, txns: [{ ts: NOW, amount: 10, source: 'sample' }, { id: 'm', ts: NOW, amount: 90, type: 'expense', category: 'Food', note: 'Chai', source: 'text' }] });
  assert.equal(S.v, SCHEMA);
  assert.equal(S.txns.length, 1);
  assert.equal(S.budget, 18000);
});

test('a storage getter that throws still lets the app start', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    assert.equal(load(), null);
    assert.equal(save(newForest({ budget: 20000, goalTarget: 40000, now: NOW })), false);
    assert.doesNotThrow(() => clearAll());
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
});
