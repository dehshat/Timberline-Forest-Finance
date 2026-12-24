// Where everything is. Pure numbers and no 3D, so the valley, the map screen and the tests share one source.
// North is minus z. Camp sits in the middle, the mountain is north, and three places lie west, south and east.

import { clamp, rng } from '../util.js';

export const CAMP = { x: 0, z: 27 };
export const LAKE = { x: 17, z: -39, r: 13, y: 4.8 };
export const POST = { x: 13, z: 10.5 }; // the trading post, where the day's lesson is
export const BEACONS = [{ x: -10, z: -14 }, { x: -13, z: -55 }, { x: 11, z: -87 }, { x: 0, z: -114 }];
export const GATES = [-20, -61, -93]; // cloud banks: region n+1 starts north of GATES[n]
export const BOUNDS = { x: 27, south: 42, north: -118 };
export const regionAt = z => (z > GATES[0] ? 0 : z > GATES[1] ? 1 : z > GATES[2] ? 2 : 3);
export const SEA = -2.3; // water level south of the harbour

export const PLACES = {
  fair: { name: 'The Fair', x: -82, z: 12, r: 21, way: 'west', line: 'Every stall here uses a trick. Find it.' },
  harbour: { name: 'Crooked Harbour', x: 2, z: 79, r: 23, way: 'south', line: 'Run the counter, and see the deal from the other side.' },
  archive: { name: 'The Archive', x: 82, z: 10, r: 20, way: 'east', line: 'Thirty papers that moved fortunes.' },
};
// Things to walk up to, as offsets from the middle of their place. Ids match the content in tricks.js, counters.js and papers.js.
const ring = (keys, r, from, to) => Object.fromEntries(keys.map((k, i) => { const a = from + (to - from) * i / (keys.length - 1); return [k, [Math.cos(a) * r, Math.sin(a) * r]]; }));
export const STALLS = ring(['tags', 'clock', 'till', 'free', 'crowd', 'wire'], 12, 0.75, Math.PI * 2 - 0.75);
export const DESKS = { lend: [-11, -4], shop: [13, -5], fund: [7, 23.5] };
// Which way each harbour desk faces. Stalls and reading desks face the middle of their ring.
export const DESK_TURN = { lend: 0.75, shop: -0.85, fund: Math.PI };
export const SHELVES = ring(['markets', 'mind', 'warn', 'build', 'machines', 'money'], 10.5, 2.1, -2.1);
export const PIER = { x: 9, from: 85, to: 107, w: 1.7, y: -1.15 };
export const spotAt = (place, [dx, dz]) => ({ x: PLACES[place].x + dx, z: PLACES[place].z + dz });
export const STANDS = { fair: STALLS, harbour: DESKS, archive: SHELVES };
// Where to stand to use one: in front of it, where the ring of light is.
export function frontOf(place, id) {
  const at = STANDS[place][id], p = spotAt(place, at), d = place === 'archive' ? 1.6 : 2.4;
  if (id === 'fund') return p;
  const a = place === 'harbour' ? DESK_TURN[id] : Math.atan2(-at[0], -at[1]);
  return { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d };
}

/* ---------- trails ---------- */
export const SPINE = [[0, 40], [0, 33], [0, 27], [4, 19.5], [8, 12], [-7, -4], [-10, -14], [-3, -25], [-3, -42], [-13, -55], [-4, -67], [12, -76], [11, -87], [-4, -99], [0, -114]];
export const TRAILS = [SPINE,
  [[0, 33], [-13, 28], [-25, 16], [-44, 11], [-62, 13], [-82, 12]],
  [[4, 19.5], [15, 18.5], [27, 17], [44, 13], [62, 11], [82, 10]],
  [[0, 40], [1, 52], [-1, 64], [3, 75], [9, 86]]];
const SEGS = TRAILS.flatMap(t => t.slice(1).map((b, i) => [...t[i], ...b]));
const onSeg = (x, z, [ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), px = ax + dx * t, pz = az + dz * t; return [px, pz, Math.hypot(x - px, z - pz)]; };
export function trailDist(x, z) { let best = 1e9; for (const s of SEGS) { const d = onSeg(x, z, s)[2]; if (d < best) best = d; } return best; }

const key = ([x, z]) => x + ',' + z, NODES = new Map();
for (const t of TRAILS) t.forEach((p, i) => { const n = NODES.get(key(p)) || { p, to: [] }; NODES.set(key(p), n); for (const q of [t[i - 1], t[i + 1]]) if (q) n.to.push([key(q), Math.hypot(p[0] - q[0], p[1] - q[1])]); });
const nearestSeg = (x, z) => SEGS.map(s => ({ s, at: onSeg(x, z, s) })).sort((a, b) => a.at[2] - b.at[2])[0];
// Points to walk through from one spot to another. Short hops go straight, longer ones follow the trails.
export function route(from, to) {
  // The pier has one way on and one way off.
  const pier = { x: PIER.x, z: PIER.from + 1.5 }, a0 = onDeck(from.x, from.z) && from.z > pier.z + 1, b0 = onDeck(to.x, to.z) && to.z > pier.z + 1;
  if (a0 !== b0) return b0 ? [...route(from, pier), to] : [pier, ...route(pier, to)];
  const straight = Math.hypot(to.x - from.x, to.z - from.z), a = nearestSeg(from.x, from.z), b = nearestSeg(to.x, to.z);
  if (straight < 15 || a.s === b.s) return [to];
  const ends = s => [[s[0], s[1]], [s[2], s[3]]], dist = new Map(), prev = new Map(), open = new Set();
  for (const p of ends(a.s)) { dist.set(key(p), Math.hypot(p[0] - a.at[0], p[1] - a.at[1])); open.add(key(p)); }
  while (open.size) {
    const k = [...open].sort((x, y) => dist.get(x) - dist.get(y))[0]; open.delete(k);
    for (const [q, d] of NODES.get(k).to) if (dist.get(k) + d < (dist.get(q) ?? 1e9)) { dist.set(q, dist.get(k) + d); prev.set(q, k); open.add(q); }
  }
  let k = ends(b.s).map(p => [key(p), dist.get(key(p)) + Math.hypot(p[0] - b.at[0], p[1] - b.at[1])]).sort((x, y) => x[1] - y[1])[0][0];
  const path = []; for (; k; k = prev.get(k)) path.unshift(NODES.get(k).p);
  // Beacons stand on their trail points, so the walker goes past them and not into them.
  const mid = path.filter(([x, z]) => BEACONS.every(q => q.x !== x || q.z !== z)).map(([x, z]) => ({ x, z }));
  if (a.at[2] > 6) mid.unshift({ x: a.at[0], z: a.at[1] });
  return [...mid, to];
}

/* ---------- open ground ---------- */
// Shapes the ranger can walk in: a box, three passes and three round clearings. The terrain rises outside them.
const PASS = [[-20, 15, -66, 12, 7], [20, 17, 66, 11, 7], [0, 38, 2, 62, 8]];
const wide = z => BOUNDS.x - 2 + 4 * Math.sin(z * 0.08);
export function wallAt(x, z) {
  let w = Math.hypot(Math.max(0, Math.abs(x) - wide(z)), Math.max(0, z - BOUNDS.south - 1));
  if (w < 0.01) return 0;
  for (const s of PASS) w = Math.min(w, Math.max(0, onSeg(x, z, s)[2] - s[4]));
  for (const p of Object.values(PLACES)) w = Math.min(w, Math.max(0, Math.hypot(x - p.x, z - p.z) - p.r));
  return w;
}
const inPier = (x, z, m = 0) => Math.abs(x - PIER.x) <= PIER.w - 0.4 + m && z >= PIER.from - 1 && z <= PIER.to - 0.6 + m;
export const onDeck = (x, z) => inPier(x, z, 0.5);
// The nearest point a ranger can stand on. north is how far the clouds let them go.
export function keepIn(x, z, north) {
  const out = [], put = (qx, qz) => out.push([qx, qz, Math.hypot(x - qx, z - qz)]);
  put(clamp(x, -BOUNDS.x, BOUNDS.x), clamp(z, north, BOUNDS.south));
  for (const s of PASS) { const [px, pz, d] = onSeg(x, z, s), r = s[4] - 1; if (d <= r) put(x, z); else put(px + (x - px) / d * r, pz + (z - pz) / d * r); }
  for (const [k, p] of Object.entries(PLACES)) { const r = p.r - 1, d = Math.hypot(x - p.x, z - p.z) || 1; let qx = x, qz = z; if (d > r) { qx = p.x + (x - p.x) / d * r; qz = p.z + (z - p.z) / d * r; } if (k === 'harbour') qz = Math.min(qz, 89.5); put(qx, qz); }
  put(clamp(x, PIER.x - PIER.w + 0.4, PIER.x + PIER.w - 0.4), clamp(z, PIER.from - 1, PIER.to - 0.6));
  const b = out.reduce((m, q) => (q[2] < m[2] ? q : m)); return { x: b[0], z: b[1] };
}
export const canStand = (x, z, north) => { const q = keepIn(x, z, north); return Math.hypot(q.x - x, q.z - z) < 0.01; };
export const inLake = (x, z, m = 0) => Math.hypot(x - LAKE.x, (z - LAKE.z) * 0.92) < LAKE.r - 1.2 + m;
export const placeAt = (x, z, m = 0) => Object.keys(PLACES).find(k => Math.hypot(x - PLACES[k].x, z - PLACES[k].z) < PLACES[k].r + m) || null;

/* ---------- knowledge stones ---------- */
export const ZONES = {
  meadow: { name: 'the Meadow', n: 12, region: 0 }, lake: { name: 'Mirror Lake', n: 8, region: 1 }, ridge: { name: 'the High Ridge', n: 8, region: 2 }, summit: { name: 'the Summit', n: 4, region: 3 },
  fair: { name: 'the Fair', n: 5, region: 0 }, harbour: { name: 'Crooked Harbour', n: 5, region: 0 }, archive: { name: 'the Archive', n: 6, region: 0 },
};
const BOX = { meadow: [-24, 24, -14, 40], lake: [-23, 24, -57, -25], ridge: [-22, 22, -89, -66], summit: [-15, 15, -115, -98] };
let stones = null;
export function stonePlaces() {
  if (stones) return stones;
  const r = rng(2027), fixed = [CAMP, POST, ...BEACONS]; stones = [];
  for (const [zone, { n }] of Object.entries(ZONES)) {
    const p = PLACES[zone], stands = p ? Object.values({ fair: STALLS, harbour: DESKS, archive: SHELVES }[zone]).map(s => spotAt(zone, s)) : [];
    for (let i = 0, k = 0; i < n && k < 4000; k++) {
      const gap = k < 2000 ? 8 : 5; let x, z;
      if (p) { const a = r() * 6.283, d = p.r * (0.74 + r() * 0.17); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; } else { const b = BOX[zone]; x = b[0] + r() * (b[1] - b[0]); z = b[2] + r() * (b[3] - b[2]); }
      if (z > 86 || !canStand(x, z, BOUNDS.north) || inLake(x, z, 2.2) || trailDist(x, z) < (zone === 'summit' ? 2.4 : 3.6)) continue;
      if (fixed.some(q => Math.hypot(q.x - x, q.z - z) < (q === CAMP ? 13 : 5.5)) || stands.some(q => Math.hypot(q.x - x, q.z - z) < 4.2) || stones.some(q => Math.hypot(q.x - x, q.z - z) < gap)) continue;
      if (zone === 'archive' && x > p.x + 8) continue; // the building stands there
      stones.push({ id: `${zone}${i}`, zone, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }); i++;
    }
  }
  return stones;
}
