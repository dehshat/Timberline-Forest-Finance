import test from 'node:test';
import assert from 'node:assert/strict';
import { forest } from './helpers.mjs';
import { levelFor } from '../web/js/model.js';

test('restraint shows up as a healthier forest', () => {
  const thriving = forest('thriving').M, demo = forest('demo').M, hazy = forest('hazy').M;
  assert.ok(thriving.health > demo.health && demo.health > hazy.health);
  assert.ok(thriving.trees > demo.trees);
  assert.ok(thriving.residents.length > demo.residents.length);
  assert.equal(hazy.residents.length, 0, 'wildlife stays away from a hazy valley');
});

test('a new forest starts empty', () => {
  const { M } = forest('fresh');
  assert.equal(M.trees, 0);
  assert.equal(M.residents.length, 0);
  assert.ok(M.health >= 0 && M.health <= 100);
});

test('health and levels stay in range', () => {
  for (const k of ['demo', 'thriving', 'hazy', 'fresh']) {
    const { M } = forest(k);
    assert.ok(M.health >= 0 && M.health <= 100, `${k} health ${M.health}`);
  }
  let prev = 0;
  for (const t of [0, 5, 20, 60, 120, 400]) {
    const n = levelFor(t).n ?? levelFor(t);
    assert.ok(n >= prev);
    prev = n;
  }
});
