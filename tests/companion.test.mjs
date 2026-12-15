import test from 'node:test';
import assert from 'node:assert/strict';
import { newForest, exportJSON, importJSON, normalize } from '../web/js/state.js';
import { computeModel } from '../web/js/model.js';
import { newTrail, discover, choosePath } from '../web/js/ai/trail.js';
import { respond } from '../web/js/ai/engine.js';
import { addDays, sod } from '../web/js/util.js';
import { CARE, FINDS, SKILLS, bond, evolve, evolution, formName, greeting, interact, restoreFriend,
  look, search, searchPlan, stage, starMessage, todayCare, wear, welcome } from '../web/js/companion.js';
import { NOW } from './helpers.mjs';

const day = n => addDays(NOW, n);
const roundTrip = S => importJSON(exportJSON(S)).state;
const fresh = starter => newForest({ starter, now: day(-11), goalTarget: 50000, budget: 30000 });
const saving = (amount, ts = day(-9)) => ({ id: 'seed', type: 'saving', category: 'Savings', amount, ts });

test('Trail form needs seven completed, tracked days after logging starts, even with savings', () => {
  const S = fresh('pika'), t = S.trail;
  S.visitDays = [-11,-10,-9,-8,-7,-6,-5,-4,-3,0].map(day);
  assert.equal(computeModel(S, NOW).cleanDays, 0);
  S.txns.push(saving(50000), { ts: day(-5), amount: 1800, type: 'expense', category: 'Food' });
  const M = computeModel(S, NOW);
  assert.equal(M.cleanDays, 6);
  assert.equal(evolve(t, M), false);
  assert.match(respond('How do I evolve?', { S, M }).text, /6 of 7/);
  assert.equal(respond('visit camp', { S, M }).acts[0].act, 'companion');
  const tomorrow = computeModel(S, day(1));
  assert.equal(tomorrow.cleanDays, 7);
  assert.equal(evolve(t, tomorrow), true);
  assert.equal(formName(t), 'Trail Pip');
});

test('all three stories evolve in order and keep their forms after goal changes or corrections', () => {
  for (const id of Object.keys(SKILLS)) {
    const S = fresh(id), t = S.trail;
    S.visitDays = Array.from({ length: 7 }, (_, i) => day(-7 + i));
    S.txns.push(saving(1));
    const model = () => computeModel(S, NOW);
    assert.equal(evolve(t, model()), true);
    for (const amount of [12500, 25000, 50000]) {
      S.txns[0].amount = amount - 1;
      assert.equal(evolve(t, model()), false);
      S.txns[0].amount++;
      const before = stage(t);
      assert.equal(evolve(t, model()), true);
      assert.equal(stage(t), before + 1);
      if (stage(t) === 3) assert.ok(formName(t).startsWith(SKILLS[id].crest));
    }
    S.txns = [];
    S.goal.target *= 2;
    assert.equal(evolution(t, model()), null);
    assert.equal(evolve(t, model()), false);
    assert.equal(model().guardian, true);
    assert.deepEqual(roundTrip(S).trail, t);
    assert.match(starMessage(t, model()), /stars/);
    assert.equal(starMessage(t, model()), starMessage(roundTrip(S).trail, model()));
  }
});

test('companion care is repeatable, resets by local day, and caps the lasting bonus', () => {
  const S = fresh('kingfisher'), t = S.trail;
  const M = computeModel(S, NOW), start = bond(M, t.id).trust;
  assert.equal(interact(t, M, 'missing'), false);
  for (const key of CARE) {
    assert.ok(interact(t, M, key));
    assert.equal(interact(t, M, key), false);
  }
  assert.equal(t.friend.days, 1);
  assert.equal(bond(computeModel(S, NOW), t.id).trust, start + 9);
  assert.deepEqual(todayCare(t.friend, sod(day(1))), []);
  assert.equal(computeModel(S, day(1)).careBonus, 1);
  for (let n = 1; n <= 12; n++) assert.ok(interact(t, computeModel(S, day(n)), 'pet'));
  assert.equal(computeModel(S, day(13)).careBonus, 10);
  assert.equal(t.friend.first, NOW);
  assert.equal(t.friend.days, 13);
  assert.deepEqual(S.txns, []);
  assert.deepEqual(roundTrip(S).trail, t);
});

test('Guardian softens the current overage, with supportive dialogue, even at high trust', () => {
  const S = fresh('marten');
  const m = { ...computeModel(S, NOW), safe: -1, under7: 6, over7: 0, savingDays7: 3 };
  const before = bond(m, S.trail.id).trust;
  m.guardian = true;
  assert.equal(bond(m, S.trail.id).trust - before, 16);
  assert.match(greeting(S.trail, m), /keep watch/);
});

test('search retries cost nothing, a second search opens at Trail, and finds cycle after all twelve', () => {
  for (const id of Object.keys(SKILLS)) {
    const S = fresh(id), t = S.trail = newTrail(id, 879);
    const M = computeModel(S, NOW), plan = searchPlan(t, M);
    assert.equal(plan.remaining, 1);
    assert.equal(search(t, M, (plan.site + 1) % 3), null);
    assert.deepEqual(searchPlan(t, M), plan);
    assert.ok(search(t, M, plan.site).fresh);
    assert.equal(searchPlan(t, M), null);
    assert.ok(evolve(t, { ...M, cleanDays: 7 }));
    assert.notEqual(searchPlan(t, M).site, plan.site);
    for (let i = 1; i < 24; i++) {
      const m = computeModel(S, day(Math.floor(i / 2)));
      const next = searchPlan(t, m), prev = t.friend.lastFind;
      assert.equal(next.remaining, 2 - (i % 2));
      assert.notEqual(next.item, prev);
      assert.equal(search(t, m, next.site).fresh, i < FINDS.length);
      if (i % 2) assert.equal(searchPlan(t, m), null);
    }
    assert.equal(t.friend.searches.length, 2);
    assert.equal(t.friend.finds.length, 12);
    assert.deepEqual(roundTrip(S).trail, t);
    assert.deepEqual(S.txns, []);
  }
});

test('1.1 migration preserves a pending fork, new forks get a third option and use each find once', () => {
  const S = fresh('marten');
  const m = { ...computeModel(S, NOW), cleanDays: 7, reservePct: .25, chapters: 4 };
  const old = discover(S.trail, m);
  delete S.trail.friend;
  const upgraded = normalize(S), t = upgraded.trail;
  assert.deepEqual(t.friend, restoreFriend());
  assert.deepEqual(t.pages[0], old);
  assert.equal(evolve(t, m), true);
  assert.equal(evolve(t, m), true);
  const { item } = search(t, m, searchPlan(t, m).site);
  const name = FINDS[item][0].toLowerCase();
  assert.equal(discover(t, m), null);
  assert.equal(t.friend.carry, item);
  assert.equal(t.pages[0].options.length, 2);
  assert.ok(choosePath(t, old.options[0]));
  const page = discover(t, m);
  assert.ok(page.text.includes(name));
  assert.equal(t.friend.carry, null);
  assert.deepEqual(page.options, [0,1,2]);
  assert.deepEqual(roundTrip(upgraded).trail, t);
  assert.ok(choosePath(t, 2));
  assert.ok(!discover(t, m).text.includes(name));
});

test('malformed camp data is bounded and cannot replace the ledger or companion', () => {
  const S = fresh('pika');
  S.txns.push(saving(10));
  S.trail.friend = { forms: [null, -5, NOW], days: -1, finds: [0,0,45], carry: 45,
    searches: [NOW,NOW,NOW], touches: { pet: {}, feed: NOW } };
  const copy = normalize(S);
  assert.equal(stage(copy.trail), 2);
  assert.deepEqual(copy.trail.friend.finds, [0]);
  assert.equal(copy.trail.friend.carry, null);
  assert.equal(copy.trail.friend.searches.length, 2);
  assert.deepEqual(copy.trail.friend.touches, { feed: NOW });
  assert.deepEqual(copy.txns, S.txns);
  assert.equal(copy.trail.id, 'pika');
});

test('a favourite look survives evolution, export and import without changing abilities', () => {
  for (const id of Object.keys(SKILLS)) {
    const S = fresh(id), t = S.trail;
    const ready = { ...computeModel(S, NOW), cleanDays: 7, reservePct: 1, chapters: 4 };
    assert.equal(look(t), 1);
    assert.ok(evolve(t, ready));
    assert.equal(look(t), 2);
    assert.ok(wear(t, 1));
    for (let n = 3; n <= 5; n++) {
      assert.ok(evolve(t, ready));
      assert.equal(stage(t), n);
      assert.equal(look(t), 1);
    }
    const copy = roundTrip(S), restored = copy.trail, m = computeModel(copy, NOW);
    assert.deepEqual(restored, t);
    assert.equal(m.guardian, true);
    assert.equal(searchPlan(restored, m).remaining, 2);
    assert.equal(evolution(restored, m), null);
    assert.equal(formName(restored), formName(t, 5));
    assert.deepEqual(discover(restored, ready).options, [0, 1, 2]);
    assert.deepEqual(copy.txns, S.txns);
    assert.ok(wear(restored, 5));
    assert.equal('look' in restored.friend, false);
    assert.equal(look(roundTrip(copy).trail), 5);
  }
});

test('locked and malformed appearances are ignored and choosing the latest resumes automatic changes', () => {
  const S = fresh('marten'), t = S.trail;
  const ready = { ...computeModel(S, NOW), cleanDays: 7, reservePct: 1 };
  evolve(t, ready);
  for (const invalid of [0, -1, 1.1, '1', 3, 5, null, {}, NaN]) {
    assert.equal(wear(t, invalid), false);
    assert.equal(restoreFriend({ ...t.friend, look: invalid }).look, undefined);
  }
  assert.equal(restoreFriend({ ...t.friend, look: 2 }).look, undefined);
  wear(t, 1);
  wear(t, 2);
  evolve(t, ready);
  assert.equal(look(t), 3);
});

test('the last care action determines a later welcome, even after a long break', () => {
  for (const id of Object.keys(SKILLS)) {
    const S = fresh(id), t = S.trail, m = computeModel(S, NOW);
    assert.equal(welcome(t, m), null);
    for (const [i, key] of CARE.entries()) {
      interact(t, { ...m, now: NOW + i }, key);
      assert.equal(welcome(t, m), null);
      const back = roundTrip(S).trail;
      const tomorrow = computeModel(S, day(1));
      const gift = welcome(back, tomorrow);
      assert.equal(gift.key, key);
      assert.equal(greeting(back, tomorrow), gift.line);
      assert.deepEqual(welcome(back, computeModel(S, day(80))), gift);
      assert.deepEqual(welcome(back, { ...tomorrow, safe: -1 }), gift);
      assert.notEqual(greeting(back, { ...tomorrow, safe: -1 }), gift.line);
      assert.deepEqual(back, t);
    }
    interact(t, { ...m, now: NOW + 10 }, 'pet');
    assert.equal(welcome(t, computeModel(S, day(1))).key, 'pet');
    assert.equal(t.friend.days, 1);
    assert.deepEqual(S.txns, []);
  }
});
