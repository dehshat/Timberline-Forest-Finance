import test from 'node:test';
import assert from 'node:assert/strict';
import { newForest, exportJSON, importJSON, normalize } from '../web/js/state.js';
import { STARTERS, newTrail, discover, choosePath, bond, trailHint, nextTitle } from '../web/js/ai/trail.js';
import { respond } from '../web/js/ai/engine.js';
import { computeModel } from '../web/js/model.js';
import { planEncounter } from '../web/js/encounters.js';
import { addDays } from '../web/js/util.js';
import { NOW } from './helpers.mjs';

const fresh = (starter = 'marten', saved = 0) => newForest({ now: NOW, starter, budget: 30000, goalTarget: 50000, saved });
const entry = (amount, type = 'saving', ts = NOW) => ({ amount, type, ts, category: type === 'saving' ? 'Savings' : 'Food' });

test('every companion starts alone even with a pre-funded goal', () => {
  assert.equal(Object.keys(STARTERS).length, 3);
  for (const id of Object.keys(STARTERS)) {
    const S = fresh(id, 50000), M = computeModel(S, NOW);
    assert.equal(S.trail.id, id);
    assert.deepEqual(M.residents, []);
    assert.equal(planEncounter(S, M, NOW), null);
    assert.equal(discover(S.trail, M), null);
    assert.match(trailHint(S, M), /first entry/);
    assert.equal(respond('next chapter', { S, M }).acts[0].act, 'trail');
  }
});

test('small wins, goal thresholds, undo and missed days use ledger facts', () => {
  const S = fresh();
  S.txns.push(entry(3, 'expense'));
  assert.equal(computeModel(S, NOW).chapters, 1);
  S.txns.push(entry(1), entry(2));
  assert.equal(computeModel(S, NOW).chapters, 2, 'one savings checkpoint per date');
  S.txns.push(entry(2497));
  assert.equal(computeModel(S, NOW).chapters, 3);
  S.txns.pop();
  assert.equal(computeModel(S, NOW).chapters, 2);
  S.claims.push({ ts: NOW });
  assert.equal(computeModel(S, addDays(NOW, 5)).chapters, 4);
  S.txns.push(entry(49997));
  assert.equal(computeModel(S, NOW).chapters, 9);
});

test('growth is spaced over calendar days without banking empty days', () => {
  const S = fresh(), late = addDays(NOW, 10);
  S.txns.push(entry(50000, 'saving', late));
  S.claims.push({ ts: late });
  for (const days of [0, 1, 2, 52, 90]) {
    const m = computeModel(S, addDays(late, days));
    const planted = Math.min(days + 1, 53);
    assert.equal(m.plantings.filter(p => p.kind !== 'day').length, planted);
    assert.equal(m.queued, 53 - planted);
  }
});

test('overspending weakens trust, and restraint and deposits rebuild it', () => {
  const S = fresh('pika');
  const trust = d => bond(computeModel(S, addDays(NOW, d)), S.trail.id);
  const before = trust(0);
  S.txns.push(entry(2000, 'expense'));
  assert.equal(trust(0).mood, 'wary');
  S.txns.push(entry(1, 'saving', addDays(NOW, 1)), entry(1, 'saving', addDays(NOW, 2)));
  assert.ok(trust(1).trust > before.trust);
  assert.equal(trust(2).mood, 'close');
  assert.ok(trust(2).trust > bond(computeModel(S, addDays(NOW, 2)), 'marten').trust);
});

test('encounters vary by forest, choices train once and backups preserve the next scene', () => {
  const S = fresh(), M = { ...computeModel(S, NOW), chapters: 2 };
  const kinds = new Set(Array.from({length: 40}, (_, i) => discover(newTrail('pika', i), M).animal));
  assert.ok(kinds.size > 3);
  const t = S.trail, first = discover(t, M);
  assert.ok(first.animal);
  assert.equal(discover(t, M), null);
  assert.ok(choosePath(t, first.options[0]));
  assert.ok(t.weights.some(w => w > 0));
  assert.equal(choosePath(t, first.options[1]), false);
  t.camp = 0;
  const copy = importJSON(exportJSON(S)).state.trail;
  assert.deepEqual(copy, t);
  const second = discover(t, M);
  assert.equal(second.animal, null);
  assert.deepEqual(discover(copy, M), second);
  choosePath(t, second.options[0]);
  assert.equal(discover(t, M), null);
});

test('story continues after all authored cases with bounded memory and permanent guests', () => {
  const S = fresh(), M = { ...computeModel(S, NOW), chapters: 1000 };
  const t = S.trail = newTrail('marten', 989);
  let title;
  for (let i = 0; i < 1000; i++) {
    if (i % 4 === 0) title = nextTitle(t);
    const page = discover(t, M);
    assert.equal(page.title, title);
    assert.doesNotMatch(page.text, /undefined|NaN|@/);
    assert.ok(choosePath(t, page.options[i % 2]));
  }
  assert.equal(t.pages.length, 40);
  assert.equal(t.guests.length, 12);
  assert.deepEqual(importJSON(exportJSON(S)).state.trail, t);
});

test('older and malformed saves keep the ledger and offer a fresh choice', () => {
  const S = fresh();
  delete S.trail;
  delete S.nurseryStart;
  S.txns.push(entry(3000, 'saving', NOW - 86400000));
  const old = normalize(S);
  assert.equal(old.trail, null);
  assert.equal(computeModel(old, NOW).trees, 3);
  S.trail = { id: '__proto__', pages: [null] };
  assert.equal(normalize(S).trail, null);
  assert.equal(S.txns.length, 1);
});
