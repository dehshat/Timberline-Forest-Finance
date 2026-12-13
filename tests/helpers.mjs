// Shared setup for the tests: the web modules run unchanged under Node.
import { demoState, newForest } from '../web/js/state.js';
import { computeModel } from '../web/js/model.js';
import { ensureDirectives } from '../web/js/directives.js';
import { fmtMoney } from '../web/js/util.js';

// A fixed clock keeps the demo forests identical from run to run.
export const NOW = Date.UTC(2026, 11, 13, 7, 30); // 13 Dec 2026, 13:00 IST

export function forest(kind = 'demo', now = NOW) {
  const S = kind === 'fresh'
    ? newForest({ currency: 'INR', budget: 30000, goalName: 'Trip to Spiti', goalTarget: 60000, now })
    : demoState(kind, now, 'INR');
  const M = computeModel(S, now);
  ensureDirectives(S, M, now);
  return { S, M, now, fmt: v => fmtMoney(v, 'INR') };
}

export function memoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
  };
}
