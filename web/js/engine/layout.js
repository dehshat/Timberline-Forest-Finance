// Turns a blueprint into exact positions: the shape of the ground, the river, and where everything stands.
// It is pure and seeded, and rounds to centimetres, so two phones with the same blueprint get the same world.
// Only + - * / and Math.sqrt are used on anything that is shared: those are exact everywhere. Sines and cosines are rounded.

import { clamp, lerp, rng, smooth, hashStr } from '../util.js';
import { FIXED } from './blueprint.js';

export const R = 24; // the island's radius
const cm = v => Math.round(v * 100) / 100, cos = a => Math.round(Math.cos(a) * 1e6) / 1e6, sin = a => Math.round(Math.sin(a) * 1e6) / 1e6, TAU = 6.283185;
// Integer hash noise: no trigonometry, so there is nothing for two phones to disagree about.
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, s) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(h2(i, j, s), h2(i + 1, j, s), a), lerp(h2(i, j + 1, s), h2(i + 1, j + 1, s), a), b); }
const fbm = (x, y, s) => noise(x, y, s) * 0.62 + noise(x * 2.3, y * 2.3, s + 1) * 0.27 + noise(x * 4.7, y * 4.7, s + 2) * 0.11;

// How much room each thing needs, how far out it likes to stand, and whether it belongs at the water.
const NEED = {
  pagoda: [3.6, 'back'], safari_lodge: [4, 'back'], balloon_station: [3.6, 'side'], lighthouse: [3.2, 'shore'], observatory: [3.4, 'back'], office: [3.4, 'back'], library: [4, 'back'], windmill: [3, 'back'], temple_gate: [2.8, 'back'], dream_house: [4.2, 'back'], home: [4, 'back'],
  observation_tower: [2.6, 'side'], torii: [2.4, 'side'], tea_house: [3.6, 'side'], tropical_house: [3.4, 'side'], garage: [3.8, 'side'], storm_shelter: [3, 'side'], cabin: [3.2, 'side'], treehouse: [2.6, 'side'], classroom: [3.4, 'side'], workshop: [3.4, 'side'], dive_centre: [3.4, 'side'], gallery: [3, 'side'], vault: [2.6, 'side'], safari_tent: [3.2, 'side'], zen_garden: [2.8, 'side'], market_stall: [3.2, 'side'], sunken_ruin: [3.4, 'side'],
  red_bridge: [2.6, 'river'], wooden_bridge: [2.6, 'river'], waterfall: [2.8, 'back'], watering_hole: [2.8, 'side'], hot_spring: [2.6, 'side'],
  fishing_boat: [2.4, 'shore'], sailboat: [2.6, 'shore'], pier: [2.8, 'shore'], dive_boat: [2.6, 'shore'], beach_umbrella: [2.6, 'shore'], surf_rack: [1.6, 'shore'],
};
const need = k => NEED[k] || [1.9, 'near'];

export function terrainOf(bp) {
  const s = bp.seed % 100000, t = bp.terrain, type = t.type, amp = type === 'room' ? 0 : type === 'town' ? 0.5 : type === 'mountain' ? 3.4 : type === 'coast' ? 1.5 : type === 'reef' ? 1.7 : 1.5;
  const river = t.river, coast = type === 'coast', bend = (h2(1, 7, s) - 0.5) * 5, flip = h2(3, 9, s) < 0.5 ? -1 : 1, shoreAt = 9.5;
  // The river runs from the hills at the back, past the camp, and off the front corner of the island.
  const riverX = z => flip * (8.4 + bend * 0.25 + (noise(z * 0.09, 3, s) - 0.5) * 5 + smooth(4, 24, z) * 3), riverW = 1.75;
  const riverDist = (x, z) => (river ? Math.abs(x - riverX(z)) : 99);
  const edge = (x, z) => { // how far inside the rim, with a wandering outline
    const d = Math.sqrt(x * x + z * z) || 0.001, nx = x / d, nz = z / d; return R * (0.93 + (noise(nx * 2.2 + 5, nz * 2.2 + 5, s + 3) - 0.5) * 0.16) - d;
  };
  const height = (x, z) => {
    if (type === 'room') return 0;
    const back = smooth(4, -21, z), side = smooth(9, 21, Math.abs(x)) * smooth(15, 2, z);
    let h = (fbm(x * 0.13, z * 0.13, s) - 0.42) * (t.hills ? 1.7 : 0.7) * smooth(3, 11, Math.sqrt(x * x + z * z));
    if (t.hills) h += amp * back * (0.55 + fbm(x * 0.16 + 9, z * 0.16, s + 5)) + amp * 0.45 * side;
    if (type === 'mountain') h += 2.6 * smooth(-11, -20, z) * noise(x * 0.24, 2, s + 8);
    if (coast) h = lerp(h, -1.3, smooth(shoreAt - 3, shoreAt + 4.5, z + Math.abs(x) * 0.12 + (noise(x * 0.18, 1, s) - 0.5) * 3));
    if (river) { const d = riverDist(x, z); h = lerp(Math.min(h, -0.95), h, smooth(riverW * 0.55, riverW + 1.7, d)); }
    return h;
  };
  return { height, river, riverX, riverW, riverDist, edge, coast, shoreAt, flip, water: coast ? -0.55 : -0.5, type, wet: (x, z) => type !== 'reef' && type !== 'room' && height(x, z) < (coast ? -0.5 : -0.45) };
}

// Growth order: how much has to be saved before each building stands. The first comes early and the last at the end.
export const stageOf = (i, n) => (n < 2 ? 0.5 : cm(0.06 + 0.86 * i / (n - 1)));

export function layout(bp) {
  const g = terrainOf(bp), r = rng(bp.seed), settlement = bp.theme === 'settlement' || bp.theme === 'interior', out = [], taken = [[0, 4.5, 2.6]], removed = new Set(bp.removed);
  const free = (x, z, m) => g.edge(x, z) > m * 0.62 + 0.7 && taken.every(([a, b, c]) => (a - x) * (a - x) + (b - z) * (b - z) > (c + m) * (c + m));
  const place = (k, i) => {
    const [m, where] = need(k); let best = null, score = -1e9;
    if (where === 'river' && g.river) { for (const z of [2.5, 6, -2, 9.5]) { const x = g.riverX(z); if (free(x, z, 1.7)) return { x: cm(x), z: cm(z), rot: 0, m: 2 }; } }
    for (let k2 = 0; k2 < 90; k2++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 19.5, x = cm(cos(a) * d), z = cm(sin(a) * d); r();
      if (!free(x, z, m) || (g.river && g.riverDist(x, z) < g.riverW + m * 0.75)) continue;
      const hh = g.height(x, z), slope = Math.abs(g.height(x + 1.5, z) - g.height(x - 1.5, z)) + Math.abs(g.height(x, z + 1.5) - g.height(x, z - 1.5)), shore = where === 'shore' && g.coast;
      if (!shore && g.wet(x, z)) continue; if (shore && (hh > 0.2 || hh < -1.6)) continue; if (slope > 2.6 && k !== 'waterfall') continue;
      const want = where === 'back' ? -Math.abs(z + 11) * 0.9 - Math.abs(x) * 0.12 : where === 'side' ? -Math.abs(z + 1.5) * 0.4 - Math.abs(Math.abs(x) - 10) * 0.7 : shore ? -Math.abs(z - g.shoreAt - (k === 'beach_umbrella' || k === 'surf_rack' ? -1.5 : 2.2)) : -Math.abs(d - 8) * 0.6;
      const s = want - slope * 1.2 + r() * 1.4; if (s > score) { score = s; best = { x, z, rot: 0, m }; }
    }
    if (!best) return null;
    best.rot = cm(where === 'shore' && g.coast ? (k === 'pier' ? 0 : (r() - 0.5) * 0.8) : Math.atan2(-best.x * 0.55, 6 - best.z) + (r() - 0.5) * 0.25); return best;
  };
  const order = bp.buildings; const n = order.length;
  // The biggest things choose first, so they always find room. What unlocks when is still the blueprint's order.
  order.map((k, i) => [k, i]).sort((a, b) => need(b[0])[0] - need(a[0])[0] || a[1] - b[1]).forEach(([k, i]) => {
    const id = `b:${k}:0`; let p = k === 'campfire' ? { x: 0, z: 4.5, rot: 0, m: 0 } : place(k, i); if (!p) return; const mv = bp.moved[id]; taken.push([p.x, p.z, p.m]);
    if (mv) p = { ...p, x: mv[0], z: mv[1], rot: mv[2] };
    if (!removed.has(id) || FIXED.includes(k)) out.push({ id, asset: k, x: p.x, z: p.z, rot: p.rot, scale: 1, stage: settlement ? 0 : stageOf(i, n), r: p.m });
  });
  if (!order.includes('campfire') && !['room', 'reef'].includes(g.type)) out.push({ id: 'b:campfire:0', asset: 'campfire', x: 0, z: 4.5, rot: 0, scale: 1, stage: 0, r: 1 });
  // Shared worlds get a planning table and one cabin for each member, in a half circle behind the fire.
  if (bp.numberOfMembers > 1 && !settlement) {
    const add = (id, asset, x, z, rot, extra = {}) => { const mv = bp.moved[id]; out.push({ id, asset, x: mv?.[0] ?? cm(x), z: mv?.[1] ?? cm(z), rot: mv?.[2] ?? cm(rot), scale: 1, stage: 0, r: 1.3, ...extra }); taken.push([x, z, 1.6]); };
    add('b:planning_table:0', 'planning_table', g.river && g.flip > 0 ? -4.4 : 4.4, 6.4, 0.4);
    for (let i = 0; i < bp.numberOfMembers; i++) { let x = 0, z = 0, ok = false; for (let k = 0; k < 240 && !ok; k++) { const a = Math.PI * (0.98 + 1.04 * ((i + 0.5) / bp.numberOfMembers)) + (r() - 0.5) * (0.5 + k * 0.03), d = 6.4 + (k % 60) / 60 * 12 + r(); x = cos(a) * d; z = 4 + sin(a) * d * 0.8; ok = !g.wet(x, z) && g.riverDist(x, z) > g.riverW + 1.3 && free(x, z, k < 120 ? 1.5 : 1.15); } if (ok) add(`b:member_cabin:${i}`, 'member_cabin', x, z, Math.atan2(-x, 4.5 - z), { member: i }); }
  }
  for (const o of bp.objects) { out.push({ ...o, stage: 0, r: 1.6, added: true }); taken.push([o.x, o.z, 2]); }
  // Plants fill whatever room is left. They come in as the savings grow, a third of them from the start.
  const flora = [], dense = bp.terrain.vegetationDensity, trees = g.type === 'room' ? 0 : Math.round(16 + dense * 92);
  for (let i = 0; i < trees * 5 && flora.length < trees; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 22.5, x = cm(cos(a) * d), z = cm(sin(a) * d), v = r(), s = cm(0.7 + r() * 0.7), rot = cm(r() * TAU);
    if (g.edge(x, z) < 0.9 || (g.type !== 'reef' && g.wet(x, z)) || g.riverDist(x, z) < g.riverW + 0.9 || taken.some(([p, q, c]) => (p - x) * (p - x) + (q - z) * (q - z) < (c + 0.7) * (c + 0.7)) || (d < 9 && v < 0.75) || (z > 9 && Math.abs(x) < 7 && v < 0.85)) continue;
    if (flora.some(f => (f.x - x) * (f.x - x) + (f.z - z) * (f.z - z) < 1.7)) continue;
    flora.push({ x, z, s, rot, v: cm(v), stage: flora.length % 3 === 0 ? 0 : cm((flora.length % 17) / 17) });
  }
  const homes = bp.wildlife.map((k, i) => { let x = 0, z = 0; for (let j = 0; j < 40; j++) { const a = (i / bp.wildlife.length) * TAU + r() * 1.6, d = 7 + r() * 9; x = cm(cos(a) * d); z = cm(sin(a) * d); if (g.edge(x, z) > 2.5 && (!g.wet(x, z)) && g.riverDist(x, z) > g.riverW + 1 && taken.every(([p, q, c]) => (p - x) * (p - x) + (q - z) * (q - z) > (c + 0.6) * (c + 0.6))) break; } return { kind: k, x, z, stage: cm(0.15 + 0.6 * i / Math.max(1, bp.wildlife.length)) }; });
  return { terrain: g, objects: out, flora, homes, taken };
}
// A fingerprint of the layout. Members of a shared world compare it to know they are standing in the same place.
export function checksum(bp) {
  const L = layout(bp); return (hashStr(JSON.stringify([L.objects.map(o => [o.id, o.x, o.z, o.rot, o.stage]), L.flora.map(f => [f.x, f.z, f.s]), L.homes, [-15, -5, 5, 15].map(v => Math.round(L.terrain.height(v, v * 0.7) * 100))])) >>> 0).toString(16).padStart(8, '0');
}
// Finds open ground for something new, as near as possible to where it was asked for.
const HINT = { behind: [0, -12], front: [0, 13], left: [-11, 0], right: [11, 0], center: [3.5, 1], near_fire: [4, 6], edge: [14, -8] };
export function findSpot(bp, near = 'behind', room = 2.2) {
  const L = layout(bp), g = L.terrain; let base = HINT[near]; if (!base) { const o = L.objects.find(o => o.asset === near || o.id === near); base = o ? [o.x, o.z - 4] : HINT.behind; }
  const all = [[0, 4.5, 1.6], ...L.objects.map(o => [o.x, o.z, Math.max(1.4, o.r * 0.8)])];
  for (let k = 0; k < 400; k++) { const d = 0.25 * k ** 0.62 * 1.4, a = k * 2.39996, x = cm(base[0] + cos(a) * d), z = cm(base[1] + sin(a) * d); if (g.edge(x, z) > room * 0.7 + 0.6 && !g.wet(x, z) && g.riverDist(x, z) > g.riverW + room * 0.6 && all.every(([p, q, c]) => (p - x) * (p - x) + (q - z) * (q - z) > (c + room) * (c + room))) return { x, z, rot: cm(Math.atan2(-x * 0.55, 6 - z)) }; }
  return null;
}
export { clamp };
