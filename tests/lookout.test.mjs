import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify } from '../web/js/ai/nlu.js';
import { respond, suggestions } from '../web/js/ai/engine.js';
import { forest } from './helpers.mjs';

const parity = JSON.parse(readFileSync(new URL('./fixtures/nlu-parity.json', import.meta.url)));

test('the JS model matches the Python trainer', () => {
  for (const c of parity) {
    const r = classify(c.text);
    assert.equal(r.intent, c.intent, c.text);
    assert.ok(Math.abs(r.p - c.p) < 1e-4, `${c.text}: ${r.p} vs ${c.p}`);
  }
});

const ASK = [
  'hi', 'how much did i spend this week', 'how much on food this month', 'kitna kharcha hua aaj', 'can i spend 400 today',
  'budget left?', 'am i on track this month', 'where did my money go', 'biggest expense this month', 'show recent entries',
  'compare this month to last month', 'daily average', 'how much have i saved', 'when will i reach my goal', 'how can i save more',
  '240 coffee', 'log 1.2k groceries yesterday', '500 saved', 'undo last entry', 'what is my streak', 'what level is my forest',
  'forest health', 'how do i get the snow leopard', 'where is the fox', 'which animals are here', 'what are my directives',
  'late night orders', 'impulse buys', 'thanks', 'help', 'is my data private', 'who are you', 'change my budget',
  'remind me every evening', 'share my forest', 'what is the weather', 'should i buy bitcoin', 'asdkjh qwe',
  'Rs 1,250 debited from a/c XX1234 to VPA swiggy@icici on 12-12', 'Rs 5000 credited to your a/c XX99 from salary',
  'paise kaise bachaye', 'bhalu kab aayega',
];

const EXPECT = {
  '240 coffee': 'log_expense', '500 saved': 'log_saving', 'undo last entry': 'undo_last',
  'should i buy bitcoin': 'out_of_scope', 'Rs 1,250 debited from a/c XX1234 to VPA swiggy@icici on 12-12': 'log_expense',
  'can i spend 400 today': 'safe_today', 'how much did i spend this week': 'spend',
};

test('the Lookout answers everything in voice', () => {
  for (const k of ['demo', 'thriving', 'hazy', 'fresh']) {
    const ctx = forest(k);
    for (const q of [...ASK, ...suggestions(ctx)]) {
      const r = respond(q, ctx);
      assert.ok(r.text && r.text.length > 3, `${k}: "${q}" got no reply`);
      assert.doesNotMatch(r.text, /!/, `${k}: "${q}" -> ${r.text}`);
      assert.doesNotMatch(r.text, /[—–]/, `${k}: "${q}" -> ${r.text}`);
      assert.doesNotMatch(r.text, /\b(undefined|NaN|null|Infinity)\b/, `${k}: "${q}" -> ${r.text}`);
      if (EXPECT[q]) assert.equal(r.intent, EXPECT[q], `${k}: "${q}"`);
    }
  }
});

test('a month that started mid-way is called the first month', () => {
  for (const kind of ['fresh', 'demo']) {
    const f = forest(kind);
    const r = respond('am i on track this month', f);
    const rows = Object.fromEntries(r.card?.rows || []);
    if (f.M.firstDom > 1) {
      assert.match(r.text, /your first month/, kind);
      assert.ok('First month' in rows, kind);
    } else {
      assert.match(r.text, /of the month gone/, kind);
      assert.ok('Month' in rows, kind);
    }
  }
  assert.ok(forest('fresh').M.firstDom > 1, 'the fresh forest starts mid-month');
});
