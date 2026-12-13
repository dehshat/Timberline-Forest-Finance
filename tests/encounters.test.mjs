import test from 'node:test';
import assert from 'node:assert/strict';
import { forest } from './helpers.mjs';
import { planEncounter, pickCover, startEncounter, findEncounter, MAX_PER_DAY, SPACING } from '../web/js/encounters.js';
import { COVERS } from '../web/js/catalog.js';
import { DAY } from '../web/js/util.js';

const view = { x0: 0, x1: 400, cx: 200 };

test('an encounter ends in a sighting', () => {
  const { S, M, now } = forest('demo');
  S.enc = { day: 0, count: 0, last: 0, active: null };
  const plan = planEncounter(S, M, now, () => 0.3);
  assert.ok(plan && M.residents.includes(plan.species));
  const place = pickCover(plan.species, view, () => 0.5);
  const cover = COVERS.find(c => c.id === place.cover);
  assert.ok(cover.x < view.x0 + 10 || cover.x > view.x1 - 10, 'animals hide outside the current view');
  startEncounter(S, plan, place, now);
  const before = S.sightings.length;
  const found = findEncounter(S, now + 1000);
  assert.equal(found.sighting.species, plan.species);
  assert.equal(S.sightings.length, before + 1);
  assert.equal(S.enc.active, null);
});

test('encounters are spaced out and capped per day', () => {
  const { S, M, now } = forest('demo');
  S.enc = { day: 0, count: 0, last: 0, active: null };
  let t = now, started = 0;
  for (let i = 0; i < 10; i++) {
    const plan = planEncounter(S, M, t, () => 0.5);
    if (plan) { startEncounter(S, plan, pickCover(plan.species, view, () => 0.1), t); findEncounter(S, t); started++; }
    assert.equal(planEncounter(S, M, t + 60e3, () => 0.5), null, 'too soon after the last one');
    t += SPACING + 1;
  }
  assert.equal(started, MAX_PER_DAY);
  assert.ok(planEncounter(S, M, now + DAY, () => 0.5), 'the count resets the next day');
});

test('a hazy valley only gets scouts', () => {
  const { S, M, now } = forest('hazy');
  S.enc = { day: 0, count: 0, last: 0, active: null };
  const plan = planEncounter(S, M, now, () => 0.5);
  assert.ok(plan === null || plan.scout === true);
});
