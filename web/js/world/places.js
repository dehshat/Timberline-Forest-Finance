// The three places past the pass: the Fair, Crooked Harbour and the Archive, plus the knowledge stones.
// Each place owns a set of lamps. One lights for every game finished there.

import { T, G, part, mesh, solid, glowMat, halo, U } from './gfx.js';
import { DESKS, DESK_TURN, PIER, PLACES, SEA, SHELVES, STALLS, heightAt } from './land.js';

const TAU = Math.PI * 2, mat = solid(), cloth = solid({ side: T.DoubleSide }), wood = ['#5a4030', '#9a7050'], pale = ['#8a6247', '#c79a68'];
const COL = { tags: '#c8553a', clock: '#4f86a6', till: '#4d9a72', free: '#d9943c', crowd: '#8a6aa8', wire: '#5d6f7c' };
const tri = (a, b, c, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c], 3)); return part(g, col); };
const put = (o, x, y, z, r = 0) => { o.position.set(x, y, z); o.rotation.y = r; return o; };

// Lamps that light one by one.
function lamps(points, size = 0.13) {
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(size * 1.1, 0), new T.MeshBasicMaterial({ color: '#ffffff', fog: false }), points.length), o = new T.Object3D(), on = new T.Color('#ffd68a'), off = new T.Color('#a08a72');
  points.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, off); }); m.frustumCulled = false;
  const glow = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: '#ffb866', size: 1.5, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, fog: false, map: halo('#fff', 1).material.map })); glow.frustumCulled = false;
  const g = new T.Group(); g.add(m, glow);
  g.userData.light = n => { points.forEach((_, i) => m.setColorAt(i, i < n ? on : off)); m.instanceColor.needsUpdate = true; glow.geometry.setAttribute('position', new T.Float32BufferAttribute(points.slice(0, n).flat(), 3)); glow.visible = n > 0; };
  g.userData.light(0); return g;
}
// The ring and light over something still worth a visit.
function mark(r = 1.7) {
  const g = new T.Group(), ring = new T.Mesh(new T.TorusGeometry(r, 0.05, 5, 36).rotateX(Math.PI / 2), glowMat('#ffd07a', 0.9)), ray = halo('#ffd07a', 1, 0.3);
  ring.position.y = 0.22; ray.scale.set(1.1, 11, 1); ray.position.y = 5; g.add(ring, ray); return g;
}
// A keeper: a coat, a hat and a slow sway.
export function keeper(coat, hat, skin = '#e8b088') {
  const g = new T.Group();
  g.add(mesh([part(G.cyl(0.24, 0.46, 1.25, 8), coat, [0, 0.68, 0]), part(G.cyl(0.2, 0.28, 0.18, 7), hat[1], [0, 1.36, 0]), part(G.ball(0.25, 2), skin, [0, 1.62, 0]),
    ...[1, -1].map(s => part(G.ball(0.032, 1), '#14191c', [s * 0.09, 1.65, 0.225])), ...[1, -1].map(s => part(G.cyl(0.08, 0.1, 0.72, 6), coat, [s * 0.33, 0.98, 0.12], [-0.5, 0, s * 0.18])),
    part(G.cyl(0.42, 0.44, 0.05, 12), hat, [0, 1.8, 0]), part(G.cyl(0.21, 0.24, 0.36, 9), hat, [0, 1.97, 0])], mat));
  const k = Math.random() * 6; g.userData.tick = t => { g.rotation.z = Math.sin(t * 1.1 + k) * 0.025; g.scale.y = 1 + Math.sin(t * 1.8 + k) * 0.012; }; return g;
}
// Silas Quill: a long dark coat, a red scarf, and a hat that's a little too good for the trail.
export function quill() {
  const g = new T.Group(), coat = ['#23242c', '#4b4e60'], hat = ['#1d1e25', '#3a3c48'], skin = '#d8a27c';
  g.add(mesh([part(G.cyl(0.21, 0.5, 1.42, 9), coat, [0, 0.74, 0]), part(G.cyl(0.25, 0.27, 0.16, 9), ['#a8351f', '#d2573a'], [0, 1.45, 0]), part(G.box(0.13, 0.52, 0.06), ['#a8351f', '#d2573a'], [0.12, 1.2, 0.27], [0.16, 0, 0.1]), part(G.ball(0.25, 2), skin, [0, 1.72, 0]), part(G.cone(0.055, 0.2, 5), '#c48a62', [0, 1.71, 0.28], [1.45, 0, 0]),
    ...[1, -1].flatMap(s => [part(G.ball(0.03, 1), '#14191c', [s * 0.09, 1.77, 0.225]), part(G.box(0.1, 0.022, 0.03), '#3a2c25', [s * 0.095, 1.835 + s * 0.012, 0.23], [0, 0, s * -0.16]), part(G.cone(0.034, 0.15, 5), '#3a2c25', [s * 0.075, 1.63, 0.235], [0, 0, s * -1.45])]),
    part(G.cyl(0.075, 0.1, 0.78, 6), coat, [-0.34, 1.08, 0.1], [-0.35, 0, -0.2]), part(G.cyl(0.075, 0.1, 0.78, 6), coat, [0.34, 1.08, 0.14], [-0.5, 0, 0.25]), part(G.ball(0.085, 1), skin, [0.44, 0.73, 0.33]), part(G.ball(0.085, 1), skin, [-0.41, 0.72, 0.22]),
    part(G.cyl(0.45, 0.47, 0.045, 14), hat, [0, 1.92, 0], [0.05, 0, 0.06]), part(G.cyl(0.25, 0.22, 0.38, 10), hat, [0.01, 2.11, 0], [0.05, 0, 0.06]), part(G.cyl(0.235, 0.235, 0.08, 10), ['#c98a2e', '#ffd672'], [0, 1.98, 0], [0.05, 0, 0.06])], mat));
  g.userData.tick = t => { g.rotation.z = Math.sin(t * 1.1) * 0.03; g.scale.y = 1 + Math.sin(t * 1.8) * 0.012; }; return g;
}
// Silas and the cart, with a light over them while there's something to hear.
export function silasCart() {
  const g = new T.Group(), man = quill(), tag = (x, y, r) => [part(G.box(0.2, 0.28, 0.03), '#fff3da', [x, y, 0.93], [0, 0, r]), part(G.box(0.11, 0.04, 0.035), '#c8553a', [x, y - 0.03, 0.935], [0, 0, r])], wheel = z => [part(G.ring(0.42, 0.055, 5, 16), wood, [0.55, 0.45, z]), ...[0, 1, 2].map(i => part(G.box(0.05, 0.8, 0.05), wood, [0.55, 0.45, z], [0, 0, i * 1.047])), part(G.ball(0.09, 0), '#c98a2e', [0.55, 0.45, z])];
  const cart = mesh([part(G.box(2.3, 0.14, 1.4), pale, [0, 0.8, 0]), ...[0.72, -0.72].map(z => part(G.box(2.3, 0.34, 0.08), ['#8e3a26', '#c65a3a'], [0, 1, z])), part(G.box(0.08, 0.34, 1.4), ['#8e3a26', '#c65a3a'], [1.12, 1, 0]), ...wheel(0.84), ...wheel(-0.84), part(G.cyl(0.06, 0.06, 0.75, 6), wood, [-0.85, 0.4, 0]), ...[0.5, -0.5].map(z => part(G.cyl(0.045, 0.045, 1.3, 6), wood, [-1.6, 0.9, z], [0, 0, 1.45])),
    ...[[-1, 0.62], [1, 0.62], [-1, -0.62], [1, -0.62]].map(([x, z]) => part(G.cyl(0.045, 0.055, 1.7, 6), wood, [x, 1.65, z])), ...Array.from({ length: 6 }, (_, i) => part(G.box(0.42, 0.07, 1.9), i % 2 ? '#f6ead2' : '#c8553a', [-1.05 + i * 0.42, 2.52 + (i % 2) * 0.012, 0], [0.12, 0, 0])), part(G.cyl(0.02, 0.02, 2.1, 4), '#7a5843', [0, 1.94, 0.93], [0, 0, 1.571]), ...tag(-0.7, 1.75, 0.08), ...tag(-0.25, 1.73, -0.06), ...tag(0.25, 1.76, 0.04), ...tag(0.7, 1.74, -0.09),
    part(G.cyl(0.05, 0.16, 0.36, 8), ['#c98a2e', '#ffd672'], [-0.6, 1.18, 0.2]), part(G.cone(0.24, 0.26, 9), ['#d9943c', '#ffe08a'], [-0.6, 1.46, 0.2]), part(G.box(0.46, 0.4, 0.42), ['#2f5d57', '#4f8c7e'], [0, 1.07, 0.1], [0, 0.3, 0]), part(G.box(0.4, 0.34, 0.4), ['#8a72b8', '#b79ad6'], [0.02, 1.44, 0.1], [0, -0.2, 0]), part(G.cyl(0.15, 0.17, 0.42, 9), ['#3d7590', '#7fb0cc'], [0.55, 1.08, 0.25]), part(G.ball(0.2, 1), ['#b8431f', '#e08a72'], [0.56, 1.42, 0.25])], mat);
  cart.position.set(1.7, 0, -0.5); cart.rotation.y = -0.3; g.add(man, cart, put(new T.Mesh(new T.BoxGeometry(0.2, 0.28, 0.2), glowMat('#ffe0a0')), 0.75, 1.9, 0.75)); const lamp = halo('#ffc46a', 2, 0.6); lamp.position.set(0.75, 1.9, 0.75); g.add(lamp);
  const m = mark(1.3); m.children[1].scale.set(1.3, 15, 1); m.children[1].position.y = 7; g.add(m);
  g.userData.open = on => { m.visible = on; }; g.userData.tick = t => { man.userData.tick(t); if (m.visible) { const k = 1 + Math.sin(t * 2.6) * 0.07; m.children[0].scale.set(k, 1, k); } }; return g;
}
function awning(c, w = 2.6, d = 1.7, y = 2.5) {
  const n = 6, P = [];
  for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * w - w / 2, k = i % 2 ? '#f6ead2' : c; P.push(part(G.box(w / n, 0.08, d), k, [x, y, 0.25], [0.34, 0, 0]), part(G.box(w / n, 0.3, 0.05), k, [x, y - 0.42, 0.25 + d / 2 - 0.05])); }
  return P;
}
const legs = (w, d, h) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(G.cyl(0.06, 0.08, h, 6), wood, [x * w / 2, h / 2, z * d / 2]));

// Still figures for the cards: what a stall sells, and the people who come to the counter.
export const goods = k => mesh(GOODS[k](), solid());
const COATS = ['#8e4a3a', '#3f6f68', '#b07a3a', '#5a5f86', '#7a4f6a', '#4d7a4f', '#a65f4a', '#46708a'], HATS = ['#3b3a44', '#7a5a3a', '#b8a27a', '#5a3a34', '#38524e'], SKIN = ['#f0c4a0', '#e0a880', '#c48a62', '#9a6846', '#7a4e34'];
export function customer(seed, n = 1) {
  const g = new T.Group(); for (let i = 0; i < n; i++) { const s = seed + i * 5, k = keeper([COATS[s % 8], '#e6d5b4'], [HATS[s % 5], '#d9c7a4'], SKIN[(s * 3 + 1) % 5]); k.position.set(n > 1 ? (i - 1) * 0.75 : 0, i === 1 ? 0.12 : 0, i === 1 ? -0.3 : 0); g.add(k); } return g;
}

/* ---------- the Fair ---------- */
// What stands on each stall's table says what it is about.
const GOODS = {
  tags: () => [-0.7, 0, 0.7].flatMap((x, i) => [part(G.box(0.42, 0.55, 0.05), '#fff3da', [x, 1.5, 0], [-0.2, 0, 0.1 * (i - 1)]), part(G.box(0.26, 0.07, 0.06), '#c8553a', [x, 1.56, 0.02], [-0.2, 0, 0.1 * (i - 1)])]),
  clock: () => [part(G.cyl(0.42, 0.42, 0.16, 16), ['#c98a2e', '#ffd672'], [0, 1.62, 0], [1.571, 0, 0]), part(G.cyl(0.34, 0.34, 0.18, 16), '#fff3da', [0, 1.62, 0.01], [1.571, 0, 0]), part(G.box(0.05, 0.28, 0.02), '#17302b', [0, 1.72, 0.12]), part(G.box(0.2, 0.05, 0.02), '#17302b', [0.08, 1.6, 0.12])],
  till: () => [part(G.box(0.8, 0.45, 0.6), ['#2f5d57', '#4f8c7e'], [0, 1.4, 0]), part(G.box(0.6, 0.3, 0.1), '#d5e4dc', [0, 1.75, -0.1], [-0.3, 0, 0]), part(G.cyl(0.13, 0.13, 0.2, 9), ['#c98a2e', '#ffd672'], [0.8, 1.27, 0.1])],
  free: () => [part(G.box(0.62, 0.52, 0.62), ['#b8431f', '#dc6a48'], [0, 1.44, 0]), part(G.box(0.14, 0.54, 0.64), '#ffe08a', [0, 1.44, 0]), part(G.box(0.64, 0.54, 0.14), '#ffe08a', [0, 1.44, 0]), ...[1, -1].map(s => part(G.ring(0.13, 0.04, 5, 10), '#ffe08a', [s * 0.13, 1.82, 0], [0, 0, s * 0.5]))],
  crowd: () => [-0.8, -0.4, 0, 0.4, 0.8].map((x, i) => part(G.ball(0.16, 0), ['#c98a2e', '#ffd672'], [x, 1.38 + (i % 2) * 0.16, 0], [i, 0.4, 0], [1, 1, 0.5])),
  wire: () => [part(G.box(0.5, 0.86, 0.09), ['#23312f', '#3a4d49'], [-0.25, 1.6, 0], [-0.15, 0.2, 0]), part(G.box(0.4, 0.66, 0.1), '#bfe0dc', [-0.25, 1.62, 0.01], [-0.15, 0.2, 0]), part(G.box(0.5, 0.32, 0.03), '#fff3da', [0.6, 1.4, 0.1], [-0.3, -0.2, 0])],
};
export function fair() {
  const g = new T.Group(), c = PLACES.fair, y = heightAt(c.x, c.z), marks = {}, ticks = []; g.position.set(c.x, y, c.z);
  for (const [k, [x, z]] of Object.entries(STALLS)) {
    const s = put(new T.Group(), x, heightAt(c.x + x, c.z + z) - y, z, Math.atan2(-x, -z));
    s.add(mesh([...legs(2.5, 1.3, 2.6), ...awning(COL[k]), part(G.box(2.4, 0.12, 0.9), pale, [0, 1.12, 0.2]), part(G.box(2.3, 1, 0.08), [COL[k], '#f6ead2'], [0, 0.56, 0.6]), ...GOODS[k]()], mat));
    const who = put(keeper([COL[k], '#d9c7a4'], ['#3b3a44', '#6a6672']), 0, 0, -0.75); s.add(who); ticks.push(who.userData.tick);
    marks[k] = put(mark(), 0, 0, 2.3); s.add(marks[k]); g.add(s);
  }
  // The pole in the middle, with a string of lamps out to every stall.
  const lampAt = [], FL = ['#e07a55', '#f0c060', '#8fc49a', '#7fa9c0', '#ece6d9'], bits = [part(G.cyl(0.13, 0.2, 7.4, 8), wood, [0, 3.7, 0]), part(G.ball(0.34, 1), ['#c98a2e', '#ffd672'], [0, 7.5, 0]), part(G.cyl(1.5, 1.7, 0.4, 10), ['#6d727a', '#a5a8aa'], [0, 0.15, 0], [0, 0, 0], 1, 0.08)], flags = [];
  for (const [x, z] of Object.values(STALLS)) for (let i = 1; i < 11; i++) { const t = i / 11, p = [x * t, 7 - t * 4 - Math.sin(t * Math.PI) * 1.1, z * t]; if (i % 2) lampAt.push(p); else flags.push(tri([p[0] - z * 0.016, p[1], p[2] + x * 0.016], [p[0] + z * 0.016, p[1], p[2] - x * 0.016], [p[0], p[1] - 0.5, p[2]], FL[(i / 2 + Math.round(x)) % 5 | 0] || FL[0])); }
  const cord = []; for (const [x, z] of Object.values(STALLS)) for (let i = 0; i < 11; i++) for (const k of [i, i + 1]) { const t = k / 11; cord.push(x * t, 7.02 - t * 4 - Math.sin(t * Math.PI) * 1.1, z * t); }
  g.add(mesh(bits, mat), mesh(flags, cloth, false), new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(cord, 3)), new T.LineBasicMaterial({ color: '#5a4030', fog: false })));
  // One lamp per stall lights before any stall gets its second.
  const order = lampAt.map((p, i) => [p, i % 5, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(a => a[0]), L = lamps(order); g.add(L);
  // The way in.
  const gate = put(new T.Group(), 17, 0, 0.5, Math.PI / 2);
  gate.add(mesh([...[-2.6, 2.6].flatMap(x => [part(G.cyl(0.18, 0.26, 7, 7), wood, [x, 3.5, 0]), part(G.ball(0.3, 1), ['#c98a2e', '#ffd672'], [x, 7.2, 0])]), part(G.box(5.6, 0.8, 0.16), ['#a8452c', '#d2683f'], [0, 6.3, 0]), ...[-1.8, -0.9, 0, 0.9, 1.8].map(x => part(G.box(0.5, 0.4, 0.05), '#f6ead2', [x, 6.3, 0.1], [0, 0, 0.785 * (x ? 1 : 0)], [0.6, 0.6, 1]))], mat)); g.add(gate);
  // The big wheel stands just past the edge, tall enough to see from the pass.
  const W = put(new T.Group(), -18, heightAt(c.x - 18, c.z - 13) - y - 0.6, -13, 0.95), wheel = new T.Group(), R = 6.4, cabs = [];
  W.add(mesh([-1, 1].flatMap(s => [part(G.cyl(0.16, 0.22, 9.4, 6), ['#3d5a66', '#7fa0a8'], [-1.9, 4.3, s * 0.9], [0, 0, -0.42]), part(G.cyl(0.16, 0.22, 9.4, 6), ['#3d5a66', '#7fa0a8'], [1.9, 4.3, s * 0.9], [0, 0, 0.42])]).concat(part(G.cyl(0.2, 0.2, 2.4, 8), '#e6b34d', [0, 8.2, 0], [1.571, 0, 0])), mat));
  wheel.position.y = 8.2; wheel.add(mesh([-0.5, 0.5].flatMap(z => [part(G.ring(R, 0.09, 5, 32), '#f0c060', [0, 0, z]), part(G.ring(R * 0.55, 0.06, 5, 24), '#e07a55', [0, 0, z]), ...Array.from({ length: 5 }, (_, i) => part(G.box(R * 2, 0.08, 0.08), '#ece0c0', [0, 0, z], [0, 0, i * TAU / 10]))]), mat));
  for (let i = 0; i < 10; i++) { const p = new T.Group(), b = mesh([part(G.box(0.9, 0.7, 0.9), FL[i % 5], [0, -0.75, 0], [0, 0, 0], 1, 0.03), part(G.cone(0.75, 0.4, 6), '#f6ead2', [0, -0.05, 0])], mat); p.add(b); p.position.set(Math.cos(i * TAU / 10) * R, Math.sin(i * TAU / 10) * R, 0); wheel.add(p); cabs.push(p); }
  W.add(wheel); W.scale.setScalar(1.25); g.add(W);
  // A balloon that never quite leaves.
  const B = new T.Group(); B.add(mesh([...Array.from({ length: 10 }, (_, i) => { const s = new T.SphereGeometry(2.6, 2, 8, i * TAU / 10, TAU / 10, 0, 2.5); return part(s, i % 2 ? '#f6ead2' : '#c8553a', [0, 4.6, 0], [0, 0, 0], [1, 1.12, 1]); }), part(G.box(0.9, 0.7, 0.9), ['#7a5638', '#b98a5a'], [0, 0.35, 0]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => part(G.cyl(0.02, 0.02, 2, 4), '#6b4c38', [a * 0.55, 1.5, b * 0.55], [b * 0.12, 0, -a * 0.12]))], cloth)); g.add(B);
  return { group: g, marks, lamps: L.userData.light, colliders: [...Object.values(STALLS).map(([x, z]) => [c.x + x, c.z + z, 1.5]), [c.x, c.z, 1.9], [c.x + 17, c.z - 2.1, 0.5], [c.x + 17, c.z + 3.1, 0.5]],
    tick(t) { ticks.forEach(f => f(t)); wheel.rotation.z = t * 0.09 * U.uWind.value; cabs.forEach(p => { p.rotation.z = -wheel.rotation.z; }); B.position.set(9 + Math.sin(t * 0.07) * 5, 15 + Math.sin(t * 0.31) * 0.9, 17 + Math.cos(t * 0.05) * 5); } };
}

/* ---------- Crooked Harbour ---------- */
const hull = (l, w, c) => [part(G.box(l, 0.7, w), c, [0, 0.25, 0], [0, 0, 0], 1, 0.06), part(G.cone(w * 0.62, l * 0.4, 4), c, [l * 0.66, 0.32, 0], [0, 0, -1.571], [1, 1, 1]), part(G.box(l * 0.9, 0.1, w * 1.1), '#e9dcc0', [0, 0.62, 0])];
export function harbour() {
  const g = new T.Group(), c = PLACES.harbour, marks = {}, ticks = [], at = (dx, dz) => heightAt(c.x + dx, c.z + dz); g.position.set(c.x, 0, c.z);
  const stand = (k, o, front, who) => { const [x, z] = DESKS[k], s = put(new T.Group(), x, k === 'fund' ? PIER.y : at(x, z), z, front); s.add(o); if (who) { s.add(who); ticks.push(who.userData.tick); } marks[k] = put(mark(1.6), 0, 0, k === 'fund' ? 0 : 2.5); s.add(marks[k]); g.add(s); return s; };
  // The loan desk: a leaning shed with a brass grille.
  stand('lend', mesh([part(G.box(3.4, 2.5, 2.2), ['#3b4f58', '#6d8a90'], [0, 1.25, -0.9], [0, 0, 0.025], 1, 0.05), part(G.box(3.9, 0.16, 2.9), ['#27353c', '#46585f'], [0, 2.75, -0.7], [0.16, 0, 0.03]), part(G.box(1.9, 1, 0.1), '#f3dcb0', [0, 1.55, 0.22]), ...[-0.7, -0.35, 0, 0.35, 0.7].map(x => part(G.cyl(0.03, 0.03, 1, 5), '#d8a94a', [x, 1.55, 0.3])), part(G.box(2.3, 0.12, 0.6), pale, [0, 1.02, 0.45]), part(G.box(1.5, 0.42, 0.08), ['#8e3a26', '#c65a3a'], [0, 2.4, 0.42], [0, 0, 0.05]), part(G.cyl(0.2, 0.2, 0.34, 10), ['#c98a2e', '#ffd672'], [0.8, 1.25, 0.5])], mat), DESK_TURN.lend);
  // The chandler's stall.
  stand('shop', mesh([...legs(2.8, 1.5, 2.6), ...awning('#3d7590', 3, 1.9), part(G.box(2.7, 0.12, 1), pale, [0, 1.12, 0.2]), part(G.box(2.6, 1, 0.08), ['#35566b', '#6d93a6'], [0, 0.56, 0.66]), part(G.ring(0.34, 0.1, 6, 14), '#e07a55', [-0.75, 1.55, 0.2]), part(G.cyl(0.18, 0.22, 0.5, 8), ['#ffd98a', '#fff1c4'], [0.1, 1.45, 0.2]), part(G.box(0.5, 0.44, 0.4), wood, [0.85, 1.4, 0.2])], mat), DESK_TURN.shop, put(keeper(['#2f5f78', '#5f93ad'], ['#4c3a2b', '#7a5f45']), 0, 0, -0.75));
  // Silas himself, with a table at the end of the pier.
  const silas = put(quill(), 0, 0, -0.62), table = mesh([part(G.box(1.5, 0.1, 0.7), pale, [0, 1, 0]), ...[-0.6, 0.6].map(x => part(G.box(0.1, 1, 0.5), wood, [x, 0.5, 0])), part(G.box(0.55, 0.05, 0.4), '#fff3da', [-0.2, 1.08, 0], [0, 0.2, 0]), part(G.cyl(0.13, 0.13, 0.3, 9), ['#c98a2e', '#ffd672'], [0.45, 1.2, 0])], mat);
  const S = stand('fund', table, DESK_TURN.fund, silas); S.position.z += 1.9; marks.fund.position.z = 1.9;
  // The pier.
  const P = [], lampAt = []; for (let i = 0, z = PIER.from; z <= PIER.to; z += 0.62, i++) P.push(part(G.box(PIER.w * 2 + 0.3, 0.12, 0.54), i % 3 ? ['#7a5a42', '#a98663'] : ['#6d4f3a', '#94724f'], [0, -0.07, z - c.z], [0, (i % 2 - 0.5) * 0.02, 0]));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = PIER.from + 2.4 + i * 4.7 - c.z; P.push(part(G.cyl(0.13, 0.16, 6, 6), wood, [s * (PIER.w + 0.12), -1.6, z]), part(G.cyl(0.05, 0.06, 1.5, 5), wood, [s * (PIER.w + 0.12), 1.8, z])); lampAt.push([PIER.x - c.x + s * (PIER.w + 0.12), PIER.y + 2.6, z]); }
  g.add(put(mesh(P, mat), PIER.x - c.x, PIER.y, 0)); const L = lamps(lampAt, 0.19); g.add(L);
  // Lighthouse on the west rocks. It starts turning once every deal has been done.
  const H = put(new T.Group(), -31, 1.2, 25), stripes = []; for (let i = 0; i < 6; i++) stripes.push(part(G.cyl(1.7 - i * 0.14, 1.84 - i * 0.14, 1.75, 12), i % 2 ? ['#a8452c', '#d2683f'] : ['#e6dcc6', '#fbf4e4'], [0, 1 + i * 1.75, 0]));
  H.add(mesh([part(G.ball(4.6, 1), ['#4c5661', '#8a9094'], [0, -1.8, 0], [0, 0, 0], [1.3, 0.7, 1.1], 0.7), ...stripes, part(G.cyl(1.5, 1.5, 0.2, 12), '#3d4a52', [0, 11, 0]), part(G.cone(1.15, 1.1, 10), ['#8e3a26', '#c65a3a'], [0, 13.2, 0]), ...[0, 1, 2, 3, 4, 5].map(i => part(G.cyl(0.05, 0.05, 1.5, 4), '#3d4a52', [Math.cos(i * TAU / 6) * 0.85, 11.9, Math.sin(i * TAU / 6) * 0.85]))], mat));
  const eye = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 1.2, 10), glowMat('#8a7f6c')), rays = new T.Group(), hal = halo('#ffd98a', 9, 0.7); eye.position.y = hal.position.y = rays.position.y = 11.9;
  const rayM = new T.MeshBasicMaterial({ color: '#ffe6a8', transparent: true, opacity: 0.16, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending }); for (const s of [0, Math.PI]) { const r = new T.Mesh(new T.ConeGeometry(4.2, 46, 12, 1, true).translate(0, -23, 0).rotateZ(Math.PI / 2), rayM); r.rotation.y = s; rays.add(r); }
  H.add(eye, rays, hal); g.add(H);
  // Boats, nets, crates and barrels.
  const boat = (x, z, c1, sail) => { const b = new T.Group(); b.add(mesh([...hull(3, 1.2, c1), part(G.cyl(0.05, 0.07, 4, 5), '#6d4c38', [0.2, 2.4, 0]), ...(sail ? [tri([0.3, 4.2, 0], [0.3, 1, 0], [2.2, 1.1, 0.15], ['#f3dcb0', '#fff6e2']), tri([0.1, 4, 0], [0.1, 1, 0], [-1.3, 1.1, 0.15], ['#e2a86a', '#f3dcb0'])] : [])], cloth)); b.position.set(x, SEA, z); g.add(b); return b; };
  const boats = [[boat(-9, 21, ['#8e3a26', '#c65a3a'], 0), 0.4], [boat(15.5, 24, ['#2f5d57', '#5a9484'], 0), -0.6], [boat(-26, 52, ['#35566b', '#5f8aa3'], 1), 0], [boat(38, 70, ['#8a6247', '#c79a68'], 1), 2]];
  const J = (x, z, r, P) => { const m = mesh(P, mat); g.add(put(m, x, at(x, z), z, r)); };
  J(-6, 6, 0.3, [part(G.box(0.9, 0.8, 0.9), wood, [0, 0.4, 0]), part(G.box(0.7, 0.6, 0.7), pale, [0.1, 1.1, 0], [0, 0.4, 0]), part(G.cyl(0.4, 0.4, 0.95, 9), ['#5f7f84', '#8fb0ae'], [1.05, 0.48, 0.2])]); J(17, 3, 1.2, [part(G.cyl(0.42, 0.42, 1, 9), ['#7a5638', '#b98a5a'], [0, 0.5, 0]), part(G.cyl(0.42, 0.42, 1, 9), ['#7a5638', '#b98a5a'], [0.95, 0.5, 0.2]), part(G.cyl(0.42, 0.42, 1, 9), ['#6d4c38', '#a87a54'], [0.45, 1.4, 0.1], [0, 0, 1.571])]);
  J(-15, 4, 0.5, [-1.6, 0, 1.6].map(x => part(G.cyl(0.05, 0.07, 2, 5), wood, [x, 1, 0])).concat(part(G.cyl(0.03, 0.03, 3.4, 4), '#c79a68', [0, 1.95, 0], [0, 0, 1.571]), [...Array(9)].map((_, i) => part(G.box(0.05, 1.1, 0.03), '#9fb3ac', [-1.4 + i * 0.35, 1.35, 0], [0, 0, (i % 2 - 0.5) * 0.5]))));
  return { group: g, marks, colliders: [[c.x + DESKS.lend[0] - 0.6, c.z + DESKS.lend[1] - 0.6, 2.1], [c.x + DESKS.shop[0], c.z + DESKS.shop[1], 1.6], [c.x - 6, c.z + 6, 1], [c.x + 17.4, c.z + 3, 1.1], [c.x + DESKS.fund[0], c.z + DESKS.fund[1] + 1.9, 1.1]],
    lamps(n, all) { L.userData.light(n); const on = n >= all; rays.visible = hal.visible = on; eye.material.color.set(on ? '#fff1c4' : '#8a7f6c'); },
    tick(t) { ticks.forEach(f => f(t)); rays.rotation.y = t * 0.45; boats.forEach(([b, k], i) => { b.position.y = SEA + 0.05 + Math.sin(t * 0.9 + i * 2) * 0.1; b.rotation.set(Math.sin(t * 0.8 + i) * 0.05, i > 1 ? Math.cos(t * 0.03 + k) > 0 ? 0 : Math.PI : k, Math.sin(t * 0.7 + i * 1.3) * 0.03); if (i > 1) b.position.x = (i === 2 ? -26 : 38) + Math.sin(t * 0.03 + k) * 26; }); } };
}

/* ---------- the Archive ---------- */
export function archive() {
  const g = new T.Group(), c = PLACES.archive, y = heightAt(c.x + 4, c.z), marks = {}; g.position.set(c.x, y, c.z);
  const stone = ['#8f8a80', '#d8cfba'], win = [], P = [], D = put(new T.Group(), 19, 0, 0, -Math.PI / 2);
  P.push(part(G.cyl(8.3, 8.6, 0.4, 16), ['#6d6f70', '#a29d90'], [0, 0.2, 0]), part(G.cyl(7.7, 7.9, 0.4, 16), ['#7b7a74', '#b3ac9c'], [0, 0.6, 0]), part(G.cyl(5.7, 5.9, 5.4, 16), stone, [0, 3.4, 0]), part(G.cyl(7, 7, 0.55, 16), ['#a79f8d', '#e6dcc6'], [0, 6.2, 0]), part(G.cyl(5.2, 5.6, 1.5, 16), stone, [0, 7.2, 0]),
    part(new T.SphereGeometry(5.1, 16, 6, 0, TAU, 0, Math.PI / 2), ['#3f6f68', '#7fae9a'], [0, 7.9, 0], [0, 0, 0], [1, 0.82, 1]), part(G.cyl(0.6, 0.7, 1, 8), stone, [0, 12.3, 0]), part(G.cone(0.75, 0.9, 8), ['#3f6f68', '#7fae9a'], [0, 13.2, 0]), part(G.box(2, 3.4, 0.4), ['#4a3023', '#7a5138'], [0, 2.4, 5.75]), part(G.box(2.7, 0.4, 0.6), '#e6dcc6', [0, 4.3, 5.8]), part(G.box(4, 0.3, 1.4), '#a29d90', [0, 0.15, 8.6]));
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + TAU / 24; P.push(part(G.cyl(0.34, 0.4, 5.1, 8), ['#b8b09e', '#efe6d2'], [Math.sin(a) * 6.6, 3.4, Math.cos(a) * 6.6])); }
  // Thirty windows in two rows, front rows first so each one lit can be seen.
  for (const [n, r, h] of [[15, 5.86, 3.6], [15, 5.62, 7.3]]) for (let i = 0; i < n; i++) { const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TAU / 24) * 0.92 + (h < 5 ? (i % 2 || !i ? 0.42 : -0.42) : 0); win.push([a, r, h]); }
  D.add(mesh(P, mat));
  const on = new T.Color('#ffd98a'), off = new T.Color('#46525a'), wm = new T.InstancedMesh(new T.BoxGeometry(0.62, 1.15, 0.12), new T.MeshBasicMaterial({ fog: false }), 30), o = new T.Object3D(); wm.frustumCulled = false;
  win.forEach(([a, r, h], i) => { o.position.set(Math.sin(a) * r, h, Math.cos(a) * r); o.rotation.set(0, a, 0); o.scale.setScalar(h < 5 ? 1 : 0.7); o.updateMatrix(); wm.setMatrixAt(i, o.matrix); wm.setColorAt(i, off); }); D.add(wm); g.add(D);
  const glow = halo('#ffc46a', 15, 0); glow.position.set(12.4, 4.6, 0); g.add(glow);
  // Six reading desks, each with a carved stone behind it.
  const TOP = { markets: '#6fb07a', mind: '#b98ac9', warn: '#dc6a48', build: '#eb9a45', machines: '#5f9cc0', money: '#e6c65a' };
  for (const [k, [x, z]] of Object.entries(SHELVES)) {
    const s = put(new T.Group(), x, heightAt(c.x + x, c.z + z) - y, z, Math.atan2(-x, -z));
    s.add(mesh([part(G.box(1.9, 3, 0.55), ['#6d6f70', '#aaa595'], [0, 1.4, -1], [0, 0, 0], 1, 0.16), part(G.box(1.1, 0.16, 0.06), TOP[k], [0, 2.3, -0.7]), ...[0, 1, 2].map(i => part(G.box(0.9 - i * 0.16, 0.08, 0.05), '#e6dcc6', [0, 1.9 - i * 0.26, -0.7])), part(G.cyl(0.13, 0.2, 1.1, 7), wood, [0, 0.55, 0.1]), part(G.box(1, 0.08, 0.7), pale, [0, 1.14, 0.12], [0.35, 0, 0]), part(G.box(0.4, 0.05, 0.52), '#fff6e2', [-0.21, 1.21, 0.13], [0.35, 0, 0.1]), part(G.box(0.4, 0.05, 0.52), '#fff6e2', [0.21, 1.21, 0.13], [0.35, 0, -0.1])], mat));
    marks[k] = put(mark(1.5), 0, 0, 1.6); s.add(marks[k]); g.add(s);
  }
  // Pages that drift up from the middle of the ring.
  const pages = Array.from({ length: 9 }, () => { const m = new T.Mesh(new T.PlaneGeometry(0.36, 0.48), new T.MeshLambertMaterial({ color: '#fff6e2', side: T.DoubleSide, transparent: true })); g.add(m); return m; });
  return { group: g, marks, colliders: [[c.x + 19, c.z, 8.4], ...Object.values(SHELVES).map(([x, z]) => [c.x + x * 1.05, c.z + z * 1.05, 1.1])],
    lamps(n) { win.forEach((_, i) => wm.setColorAt(i, i < n ? on : off)); wm.instanceColor.needsUpdate = true; glow.material.opacity = Math.min(0.4, n / 60); },
    tick(t) { pages.forEach((p, i) => { const k = (t * 0.035 * U.uWind.value + i / 9) % 1, a = k * 7 + i * 2.2; p.position.set(Math.cos(a) * (1.2 + k * 4), 0.6 + k * 8, Math.sin(a) * (1.2 + k * 4)); p.rotation.set(t * 0.4 + i, a, t * 0.3); p.material.opacity = Math.sin(k * Math.PI) * 0.9; }); } };
}

/* ---------- knowledge stones ---------- */
export function stones(places) {
  const n = places.length, o = new T.Object3D(), slab = mesh([part(G.box(0.85, 1.7, 0.36), ['#59626c', '#9aa0a2'], [0, 0.75, 0], [0.06, 0, 0.03], 1, 0.16), part(G.ball(0.42, 1), ['#59626c', '#8d9298'], [0.5, 0.05, 0.1], [0, 0, 0], [1, 0.6, 1], 0.12)], mat).geometry;
  const body = new T.InstancedMesh(slab, mat, n), rune = new T.InstancedMesh(new T.TorusGeometry(0.17, 0.035, 4, 6), new T.MeshBasicMaterial({ fog: false }), n), on = new T.Color('#8fd0a0'), off = new T.Color('#ffc862');
  body.castShadow = true; body.frustumCulled = rune.frustumCulled = false;
  places.forEach((p, i) => { const y = heightAt(p.x, p.z) - 0.1, r = (i * 1.9) % 1.4 - 0.7; o.position.set(p.x, y, p.z); o.rotation.set(0, r, 0); o.updateMatrix(); body.setMatrixAt(i, o.matrix); o.position.set(p.x + Math.sin(r) * 0.24, y + 1.12, p.z + Math.cos(r) * 0.24); o.updateMatrix(); rune.setMatrixAt(i, o.matrix); rune.setColorAt(i, off); });
  const glints = [0, 1, 2].map(() => { const h = halo('#ffd07a', 1, 0); h.scale.set(0.9, 7, 1); return h; }), group = new T.Group(); group.add(body, rune, ...glints);
  let left = places;
  return { group,
    set(found) { places.forEach((p, i) => rune.setColorAt(i, found[p.id] ? on : off)); rune.instanceColor.needsUpdate = true; left = places.filter(p => !found[p.id]); },
    // A faint light stands over the nearest unread ones, so they can be spotted from the trail.
    tick(t, pos) { const near = left.map(p => [p, Math.hypot(p.x - pos.x, p.z - pos.z)]).filter(p => p[1] < 34).sort((a, b) => a[1] - b[1]); glints.forEach((h, i) => { const q = near[i]; h.visible = !!q; if (q) { h.position.set(q[0].x, heightAt(q[0].x, q[0].z) + 3.4, q[0].z); h.material.opacity = (0.34 + Math.sin(t * 2 + i) * 0.08) * Math.min(1, (34 - q[1]) / 10); } }); } };
}
