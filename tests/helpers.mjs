import * as store from '../web/js/store.js';
import { addDays } from '../web/js/util.js';

// A set-up state that started on `start`, with one goal of 10,000 and a budget of 3,000 a month.
export const START = '2026-06-01';
export const at = day => new Date(day + 'T10:00:00').getTime();
export function state(start = START, o = {}) {
  const S = store.fresh(at(start)), g = store.newGoal({ name: 'Laptop', target: 10000, by: addDays(start, 100), createdAt: at(start), ...o });
  Object.assign(S, { goals: [g], goalId: g.id, budget: 3000, setup: true, tour: -1 });
  return S;
}
export const spend = (S, day, amount, cat = 'Food') => store.addEntry(S, { type: 'spend', amount, cat, day });
export const put = (S, day, amount) => store.addEntry(S, { type: 'save', amount, day });
