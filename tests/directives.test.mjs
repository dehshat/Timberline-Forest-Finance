import test from 'node:test';
import assert from 'node:assert/strict';
import { forest } from './helpers.mjs';
import { ensureDirectives, evalDir, makeDir, KINDS } from '../web/js/directives.js';

test('directives always have targets, even from older saves', () => {
  const { S, M, now, fmt } = forest('demo');
  S.directives = [{ id: 'x', kind: 'cap', issued: now, issuedDay: M.t0 }, { id: 'y', kind: 'reserve', issued: now, issuedDay: M.t0 }];
  ensureDirectives(S, M, now);
  for (const d of S.directives) {
    if (d.kind === 'cap') assert.ok(d.cat && d.cap > 0);
    if (d.kind === 'reserve') assert.ok(d.amount > 0);
    const r = evalDir(d, M, S, fmt);
    assert.ok(r.title && r.label);
    assert.ok(Number.isFinite(r.pct) && r.pct >= 0, `${d.kind} pct ${r.pct}`);
  }
});

test('every directive kind evaluates on every forest', () => {
  for (const k of ['demo', 'thriving', 'hazy', 'fresh']) {
    const { S, M, now, fmt } = forest(k);
    for (const kind of KINDS) {
      const d = makeDir(kind, M, now);
      const r = evalDir(d, M, S, fmt);
      assert.ok(Number.isFinite(r.pct) && r.pct >= 0, `${k}/${kind} pct ${r.pct}`);
      assert.ok(!/undefined|NaN/.test(r.title + r.label), `${k}/${kind}: ${r.title} / ${r.label}`);
      assert.doesNotMatch(r.label, /!/);
    }
  }
});
