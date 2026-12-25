// The Lookout's voice rules: the stamp, at most two sentences, no exclamation marks, hype or emoji.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { state, spend, put } from './helpers.mjs';
import * as voice from '../web/js/voice.js';
import { lightBeacon } from '../web/js/game.js';
import { addWant } from '../web/js/store.js';
import { CAMP } from '../web/js/rules.js';
import { addDays } from '../web/js/util.js';

const lines = () => {
  const out = [], D = '2026-06-01', S = state();
  out.push(voice.morning(S, D), voice.checkin(), voice.planted(S), voice.dayDone(S, D));
  out.push(voice.afterLog(S, spend(S, D, 40), D), voice.afterLog(S, spend(S, D, 900, 'Bills'), D), voice.dayDone(S, D));
  for (let i = 1; i < 8; i++) out.push(voice.morning(S, addDays(D, i)));
  for (let i = 1; i < 6; i++) { spend(S, addDays(D, i), 10); out.push(voice.morning(S, addDays(D, i + 1))); }
  out.push(voice.afterLog(S, spend(S, '2026-06-08', 1800), '2026-06-08'), voice.dayDone(S, '2026-06-08'), voice.morning(S, '2026-06-09'), voice.morning(S, '2026-06-11'));
  out.push(voice.afterLog(S, put(S, '2026-06-09', 100), '2026-06-09'), voice.afterLog(S, put(S, '2026-06-09', 3000), '2026-06-09'), voice.morning(S, '2026-06-10')); lightBeacon(S, 0);
  out.push(voice.afterLog(S, put(S, '2026-06-10', 9000), '2026-06-10'), voice.afterLog(S, spend(S, '2026-06-02', 1), '2026-06-10'));
  out.push(voice.raised('A bond', 1, 42), voice.raised('Mr Market', 9, 42), voice.raised('A bond', 42, 42));
  for (const [n, days] of [[1, 5], [2, 5], [3, 1], [4, 900]]) { while (S.wants.length < n) addWant(S, { name: 'x', amount: 1499, days: 0 }).state = 'passed'; out.push(voice.left(S, { id: 'a' + n, amount: 1499 }, days), voice.left(S, { id: 'b' + n, amount: 1499 }, days)); }
  out.push(voice.silasGone(''), ...CAMP.slice(1).map(c => voice.silasGone(c.name)));
  return out;
};
test('every dispatch keeps to the voice', () => {
  for (const l of lines()) {
    assert.ok(l.length > 8 && l.length < 130, l);
    assert.ok((l.match(/[.?](\s|$)/g) || []).length <= 2, 'over two sentences: ' + l);
    assert.doesNotMatch(l, /!|undefined|NaN|\p{Extended_Pictographic}|\b(great|awesome|amazing|congrat|keep it up|well done|streak)/iu, l);
  }
});
test('the stamp format', () => assert.equal(voice.stamp(new Date(2026, 0, 1, 6, 5)), 'CH-04 // 06:05'));
test('no emoji or exclamation marks in interface copy', () => {
  for (const f of ['sheets', 'screens', 'firstrun', 'main', 'rules', 'lesson', 'lessons', 'shell', 'games', 'around', 'wide', 'tricks', 'counters', 'papers', 'stones', 'check', 'offer', 'story', 'tale']) { const t = readFileSync(new URL(`../web/js/${f}.js`, import.meta.url), 'utf8'); assert.doesNotMatch(t, /\p{Extended_Pictographic}/u, f); assert.doesNotMatch(t, /[a-z]!['"<`]/, f); assert.doesNotMatch(t, /\u2014/, f); }
});
