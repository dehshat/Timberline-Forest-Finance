// The building language. A spec is a small tree of named shapes and numbers that the geometry engine turns
// into a mesh. It has no strings that run, no loops and no references outside itself, and every number is clamped.

const clampN = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const oneOf = (v, list, d) => (list.includes(v) ? v : d);
const int = (v, lo, hi, d) => Math.round(clampN(v, lo, hi, d));
const r2 = v => Math.round(v * 100) / 100;

export const WALLS = ['wood', 'plaster', 'stone', 'bamboo', 'brick', 'log', 'glass', 'canvas'];
export const ROOFS = ['gable', 'curved', 'hip', 'thatch', 'flat', 'dome', 'cone', 'tiered'];
export const COLORS = ['moss', 'forest', 'cream', 'sunset', 'blue', 'gold', 'earth', 'red', 'white', 'slate', 'rose', 'teal', 'sand', 'plum'];
export const TREES = ['pine', 'broadleaf', 'cherry', 'palm', 'acacia', 'maple', 'birch', 'bamboo', 'baobab'];
export const PRIMS = ['box', 'cylinder', 'cone', 'sphere', 'capsule', 'ring', 'wedge', 'arch', 'extrude', 'roof', 'stairs', 'fence', 'window', 'door', 'lantern', 'tree', 'rock'];

// Parametric kinds: field name to its checker.
const f = { size: (lo, hi, d) => v => r2(clampN(v, lo, hi, d)), count: (lo, hi, d) => v => int(v, lo, hi, d), pick: (l, d) => v => oneOf(v, l, d), flag: d => v => (typeof v === 'boolean' ? v : d) };
export const BUILD_KINDS = {
  house: { width: f.size(2, 9, 4.5), depth: f.size(2, 8, 3.8), floors: f.count(1, 4, 1), roof: f.pick(ROOFS, 'gable'), walls: f.pick(WALLS, 'wood'), windows: f.count(0, 12, 4), lanterns: f.flag(false), porch: f.flag(false), chimney: f.flag(false), stilts: f.size(0, 2, 0), color: f.pick(COLORS, 'earth'), roofColor: f.pick(COLORS, 'forest') },
  tower: { width: f.size(1.2, 5, 2.4), height: f.size(3, 14, 8), sides: f.count(4, 10, 6), roof: f.pick(ROOFS, 'cone'), walls: f.pick(WALLS, 'stone'), balcony: f.flag(true), light: f.flag(true), color: f.pick(COLORS, 'cream'), roofColor: f.pick(COLORS, 'red') },
  bridge: { length: f.size(3, 10, 5.5), width: f.size(1, 3, 1.6), arch: f.size(0, 2, 0.8), rails: f.flag(true), color: f.pick(COLORS, 'earth') },
  tree: { species: f.pick(TREES, 'broadleaf'), height: f.size(1.5, 10, 5), spread: f.size(0.6, 3, 1), color: f.pick(COLORS, 'moss') },
  fence: { length: f.size(2, 12, 6), height: f.size(0.4, 2, 0.9), color: f.pick(COLORS, 'cream') },
  furniture: { piece: f.pick(['table', 'bench', 'chair', 'desk', 'bed', 'shelf'], 'bench'), width: f.size(0.6, 3.5, 1.8), color: f.pick(COLORS, 'earth') },
  gate: { width: f.size(2, 8, 4), height: f.size(2, 7, 4), style: f.pick(['torii', 'arch', 'split'], 'arch'), color: f.pick(COLORS, 'red') },
  fountain: { radius: f.size(1, 4, 1.8), tiers: f.count(1, 3, 2), color: f.pick(COLORS, 'slate') },
  waterfall: { height: f.size(2.5, 9, 5), width: f.size(1, 5, 2.2) },
  rocks: { count: f.count(1, 9, 4), size: f.size(0.4, 2.5, 1.2), color: f.pick(COLORS, 'slate') },
  boat: { length: f.size(2, 7, 4), sail: f.flag(true), outriggers: f.flag(false), color: f.pick(COLORS, 'blue') },
  garden: { width: f.size(1.5, 6, 3), rows: f.count(1, 5, 3), color: f.pick(COLORS, 'rose') },
};
const LIMIT = { parts: 40, depth: 3, dim: 12, repeat: 12 };
const vec = (v, lo, hi, d) => [0, 1, 2].map(i => r2(clampN(Array.isArray(v) ? v[i] : NaN, lo, hi, d[i])));

function prim(p, budget, depth) {
  if (!p || typeof p !== 'object' || budget.n <= 0) return null; budget.n--;
  if (p.shape === 'group') { // a reusable set of shapes, optionally repeated in a line or a ring
    if (depth >= LIMIT.depth || !Array.isArray(p.parts)) return null; const start = budget.n, parts = p.parts.map(x => prim(x, budget, depth + 1)).filter(Boolean), times = int(p.repeat, 1, LIMIT.repeat, 1), used = start - budget.n;
    if (used * (times - 1) > budget.n) return null; budget.n -= used * (times - 1);
    return parts.length ? { shape: 'group', parts, at: vec(p.at, -LIMIT.dim, LIMIT.dim, [0, 0, 0]), turn: r2(clampN(p.turn, -7, 7, 0)), repeat: times, ring: p.ring === true, step: vec(p.step, -6, 6, [1.5, 0, 0]) } : null;
  }
  if (!PRIMS.includes(p.shape)) return null;
  const out = { shape: p.shape, at: vec(p.at, -LIMIT.dim, LIMIT.dim, [0, 0, 0]), size: vec(p.size, 0.05, LIMIT.dim, [1, 1, 1]), rot: vec(p.rot, -7, 7, [0, 0, 0]), color: oneOf(p.color, COLORS, 'earth'), bevel: r2(clampN(p.bevel, 0, 0.4, 0)) };
  if (p.shape === 'extrude') { const pts = Array.isArray(p.points) ? p.points.slice(0, 16).filter(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)).map(q => q.map(v => r2(clampN(v, -6, 6, 0)))) : []; if (pts.length < 3) return null; out.points = pts; }
  if (p.shape === 'roof') out.style = oneOf(p.style, ROOFS, 'gable'); if (p.shape === 'tree') out.species = oneOf(p.species, TREES, 'broadleaf'); return out;
}
// Returns { ok, spec } or { ok: false, error }.
export function checkSpec(s) {
  if (!s || typeof s !== 'object') return { ok: false, error: 'no description' };
  if (s.kind === 'shapes') { if (!Array.isArray(s.parts)) return { ok: false, error: 'no parts' }; const budget = { n: LIMIT.parts }, parts = s.parts.slice(0, LIMIT.parts).map(p => prim(p, budget, 0)).filter(Boolean); return parts.length ? { ok: true, spec: { kind: 'shapes', parts } } : { ok: false, error: 'no usable parts' }; }
  if (!Object.hasOwn(BUILD_KINDS, s.kind)) return { ok: false, error: `unknown kind ${String(s.kind).slice(0, 20)}` };
  const out = { kind: s.kind }; for (const [k, check] of Object.entries(BUILD_KINDS[s.kind])) out[k] = check(s[k]); return { ok: true, spec: out };
}
