// The Lookout's intent model, run on the phone. Mirrors the featurizer in tools/train_lookout.py:
// hashed word unigrams and bigrams plus character 3- and 4-grams, TF-IDF, L2 norm, then a
// multinomial logistic regression with int8 weights.

import MODEL from './model-data.js';

const D = MODEL.D;
export const LABELS = MODEL.labels;
const K = LABELS.length;
let W = null, IDF = null;

function fromB64(s) {
  if (typeof atob === 'function') {
    const bin = atob(s), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  return Uint8Array.from(globalThis.Buffer.from(s, 'base64'));
}
function init() {
  if (W) return;
  const w = fromB64(MODEL.W);
  W = new Int8Array(w.buffer, w.byteOffset, w.byteLength);
  const q = fromB64(MODEL.idf), span = MODEL.idfMax - MODEL.idfMin;
  IDF = new Float64Array(D);
  for (let j = 0; j < D; j++) IDF[j] = MODEL.idfMin + q[j] * span / 255;
}

export function normalize(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[₹$€]/g, ' cur ')
    .replace(/[0-9]+(?:[.,][0-9]+)*/g, ' 0 ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/ +/g, ' ')
    .trim();
}

export function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function featurize(text) {
  const s = normalize(text), toks = s ? s.split(' ') : [], out = new Map();
  const add = f => { const j = fnv(f) % D; out.set(j, (out.get(j) || 0) + 1); };
  for (const t of toks) add('w:' + t);
  for (let i = 0; i < toks.length - 1; i++) add('b:' + toks[i] + ' ' + toks[i + 1]);
  for (const t of toks) {
    const w = ' ' + t + ' ';
    for (const n of [3, 4]) for (let i = 0; i + n <= w.length; i++) add('c:' + w.slice(i, i + n));
  }
  return out;
}

// Returns { intent, p, ranked: [[intent, p], ...] } with the top three.
export function classify(text) {
  init();
  const f = featurize(text), row = [];
  let n2 = 0;
  for (const [j, v] of f) { const x = (1 + Math.log(v)) * IDF[j]; row.push([j, x]); n2 += x * x; }
  const norm = Math.sqrt(n2) || 1;
  const z = Float64Array.from(MODEL.bias);
  for (const [j, x] of row) {
    const xn = x / norm, base = j * K;
    for (let k = 0; k < K; k++) z[k] += xn * W[base + k] * MODEL.scale[k];
  }
  let mx = -Infinity;
  for (let k = 0; k < K; k++) if (z[k] > mx) mx = z[k];
  let sum = 0;
  for (let k = 0; k < K; k++) { z[k] = Math.exp(z[k] - mx); sum += z[k]; }
  const ranked = [...z].map((v, k) => [LABELS[k], v / sum]).sort((a, b) => b[1] - a[1]);
  return { intent: ranked[0][0], p: ranked[0][1], ranked: ranked.slice(0, 3) };
}

export const modelMeta = () => ({
  intents: K,
  kb: Math.round((MODEL.W.length + MODEL.idf.length) * 0.75 / 1024),
  examples: MODEL.examples,
  accuracy: MODEL.accuracy,
});
