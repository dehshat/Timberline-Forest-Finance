import { clamp } from '../util.js';

export const features = (m, n) => [1, clamp(m.saveRate * 3), clamp(m.streak / 5), m.safe < 0 ? 1 : 0, m.loggedDays4 / 4, n % 2];

export function predict(weights, x, options) {
  const scores = options.map(k => Math.exp(x.reduce((s, v, i) => s + v * weights[k * x.length + i], 0)));
  const sum = scores.reduce((a, b) => a + b);
  return scores.map(s => s / sum);
}
