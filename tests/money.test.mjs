import test from 'node:test';
import assert from 'node:assert/strict';
import { state, spend, put } from './helpers.mjs';
import { byCategory, dailyLine, fmt, goalPlan, haze, leftToday, lever, month, monthBudget, savedFor, underLine } from '../web/js/money.js';
import { addDays, daysBetween, isDay } from '../web/js/util.js';

test('formats money per currency', () => {
  assert.equal(fmt(125000, 'INR'), '₹1,25,000');
  assert.equal(fmt(12.5, 'USD'), '$12.50');
  assert.equal(fmt(-40, 'GBP'), '-£40');
});
test('the daily line shares what is left over the days left', () => {
  const S = state(); // June has 30 days
  assert.equal(dailyLine(S, '2026-06-01'), 100);
  spend(S, '2026-06-01', 390);
  assert.equal(dailyLine(S, '2026-06-01'), 100, 'spending today does not move today\'s line');
  assert.equal(leftToday(S, '2026-06-01'), -290);
  assert.equal(dailyLine(S, '2026-06-02'), 90);
  assert.equal(underLine(S, '2026-06-01'), false);
  assert.equal(dailyLine(S, '2026-07-01'), Math.round(3000 / 31 * 100) / 100, 'a new month starts clean');
});
test('bills sit outside the daily line', () => {
  const S = state(); spend(S, '2026-06-01', 2500, 'Bills');
  assert.equal(leftToday(S, '2026-06-01'), 100);
  assert.equal(month(S, '2026-06-01').bills, 2500);
});
test('the first month is prorated', () => {
  const S = state('2026-06-16');
  assert.equal(monthBudget(S, '2026-06-20'), 1500);
  assert.equal(dailyLine(S, '2026-06-16'), 100);
  assert.equal(monthBudget(S, '2026-07-01'), 3000);
});
test('the line never goes below zero', () => { const S = state(); spend(S, '2026-06-01', 9000); assert.equal(dailyLine(S, '2026-06-02'), 0); });
test('haze appears only when spending runs past plan', () => {
  const S = state(); spend(S, '2026-06-10', 900);
  assert.equal(haze(S, '2026-06-10'), 0);
  spend(S, '2026-06-10', 1200);
  assert.ok(haze(S, '2026-06-10') > 0.5 && haze(S, '2026-06-10') <= 1);
});
test('goal plan: weekly need, pace and arrival', () => {
  const S = state(); put(S, '2026-06-07', 700);
  const p = goalPlan(S, S.goals[0], '2026-06-07');
  assert.equal(p.saved, 700); assert.equal(p.left, 9300); assert.equal(p.perWeek, 700);
  assert.equal(p.eta, addDays('2026-06-07', 93));
  assert.equal(p.onPace, true);
  assert.equal(p.needWeek, 692.55);
});
test('no savings means no made-up arrival date', () => { const S = state(); const p = goalPlan(S, S.goals[0], '2026-06-20'); assert.equal(p.eta, null); assert.equal(p.onPace, null); });
test('lever waits a week, then names the top flexible category', () => {
  const S = state(); for (let i = 0; i < 10; i++) { spend(S, addDays('2026-06-01', i), 90); }
  spend(S, '2026-06-02', 5000, 'Bills'); put(S, '2026-06-03', 500);
  assert.equal(lever(S, S.goals[0], '2026-06-04'), null);
  const l = lever(S, S.goals[0], '2026-06-10');
  assert.equal(l.cat, 'Food'); assert.equal(l.monthly, 270); assert.ok(l.sooner > 0);
});
test('totals by category, and savings per goal', () => {
  const S = state(); spend(S, '2026-06-01', 10); spend(S, '2026-06-02', 5); spend(S, '2026-06-02', 40, 'Fun'); put(S, '2026-06-02', 300);
  assert.deepEqual(byCategory(S, '2026-06-01', '2026-06-30'), [{ cat: 'Fun', amount: 40 }, { cat: 'Food', amount: 15 }]);
  assert.equal(savedFor(S, S.goals[0]), 300);
});
test('day helpers survive month ends and bad input', () => {
  assert.equal(addDays('2026-02-28', 1), '2026-03-01'); assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(isDay('2026-02-30'), false); assert.equal(isDay('nope'), false);
});
