// The twelve parts of the story, and the way they open the day up one step at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { state, spend, put } from './helpers.mjs';
import { OPENING, PARTS, finishPart, storyNow } from '../web/js/story.js';
import { heardSilas, nextStep, silasFor, today } from '../web/js/game.js';
import { finishItem } from '../web/js/wide.js';
import { normalize } from '../web/js/store.js';
import { readFileSync } from 'node:fs';

const D1 = '2026-06-01', D2 = '2026-06-02', tree = S => S.trees.push({ x: 0, z: 0, k: 'pine', day: D1 }), keys = (S, d) => today(S, d).parts.map(p => p[0]);

test('twelve parts, each with a goal and a short scene', () => {
  assert.equal(PARTS.length, 12); const js = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  for (const P of PARTS) { assert.ok(P.t && P.goal && P.need > 0 && P.scene.length >= 2 && P.scene.length <= 4, P.t); assert.ok(['log', 'save', 'silas', 'check', 'learn', 'fair', 'harbour', 'archive'].includes(P.go)); for (const [who, t] of P.scene) { assert.ok(['silas', 'lookout'].includes(who)); assert.ok(t.length < 150, t); assert.doesNotMatch(t, /!|\u2014|streak/); if (who === 'lookout') { assert.ok(t.length < 130, t); assert.ok((t.match(/[.?](\s|$)/g) || []).length <= 2, t); } } }
  assert.match(js, /maybeTale/);
});
test('the first day opens up one thing at a time', () => {
  const S = state(); assert.deepEqual(keys(S, D1), ['log']); assert.equal(nextStep(S, D1).k, 'log');
  S.gift = 0; spend(S, D1, 5); assert.equal(nextStep(S, D1).k, 'plant'); tree(S); assert.equal(storyNow(S, D1).ready, true); assert.equal(finishPart(S, D1).i, 0);
  assert.deepEqual(keys(S, D1), ['log', 'silas']); assert.equal(nextStep(S, D1).k, 'silas'); assert.equal(silasFor(S, D1).set, 'tricks'); heardSilas(S, D1); assert.equal(finishPart(S, D1).i, 1);
  assert.equal(nextStep(S, D1).k, 'check'); assert.equal(today(S, D1).all, false); S.checks.n = 1; assert.equal(finishPart(S, D1).i, 2);
  assert.deepEqual(keys(S, D1), ['log', 'silas', 'learn']); assert.equal(nextStep(S, D1).k, 'learn'); S.learn.done.x = { first: D1, last: D1, n: 1 }; S.learn.day = D1; assert.equal(finishPart(S, D1).i, 3);
  assert.equal(today(S, D1).all, true); assert.equal(nextStep(S, D1), null);
});
test('after the opening there is at most one part a day', () => {
  const S = state(); S.story = { n: OPENING, day: D1 }; for (const id of ['oldprice', 'charm', 'decoy', 'shrink', 'rice']) finishItem(S, 'tricks', id, true, D1);
  assert.equal(storyNow(S, D1).met, true); assert.equal(storyNow(S, D1).ready, false); assert.equal(finishPart(S, D1), null); assert.equal(storyNow(S, D2).ready, true); assert.equal(finishPart(S, D2).i, 4);
});
test('the last part ends the story', () => { const S = state(); S.story.n = 11; assert.equal(storyNow(S, D1).ready, false); S.goals[0].doneAt = 1; assert.equal(finishPart(S, D1).i, 11); assert.equal(storyNow(S, D2), null); });
test('a ready beacon comes before anything else, and a finished wait is offered last', () => {
  const S = state(); S.story.n = 12; put(S, D1, 2600); assert.equal(nextStep(S, D1).k, 'beacon'); S.goals[0].lit = [1, null, null, null]; S.wants.push({ id: 'w', name: 'Shoes', amount: 5, state: 'waiting', until: D1 });
  for (let i = 0; i < 9; i++) tree(S); heardSilas(S, D1); S.learn.day = D1; assert.deepEqual([nextStep(S, D1).k, nextStep(S, D1).id], ['want', 'w']);
});
test('older saves join the story where they already are', () => {
  const S = state(); spend(S, D1, 5); tree(S); const raw = JSON.parse(JSON.stringify(S)); for (const k of ['story', 'checks', 'silas']) delete raw[k]; raw.errand = { day: D1, kind: 'wood', region: 0, seed: 1, done: [true, true, true], paid: true };
  assert.equal(normalize({ ...raw, errands: 0 }).story.n, 1); const o = normalize({ ...raw, errands: 4 }); assert.equal(o.story.n, 2); assert.equal(o.errands, 4); assert.equal(o.checks.n, 0); assert.equal('errand' in o, false);
  assert.equal(normalize({ ...raw, setup: false }).story.n, 0);
});
test('junk in the new fields is thrown away', () => {
  const S = state(), o = normalize({ ...JSON.parse(JSON.stringify(S)), story: { n: 99, day: 'x' }, checks: { n: -4, saw: { oldprice: 2, evil: 9, charm: 'x' } }, silas: { day: D1, set: 'papers', id: 'x' }, settings: { pay: -5 } });
  assert.deepEqual(o.story, { n: 12, day: null }); assert.deepEqual(o.checks, { n: 0, saw: { oldprice: 2 } }); assert.equal(o.silas, null); assert.equal(o.settings.pay, 0);
});
