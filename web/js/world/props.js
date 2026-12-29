// Everything built or grown: trees, rocks, grass, the camp's five stages, beacons, lanterns.

import { T, G, part, merge, mesh, solid, glowMat, halo, U, rng } from './gfx.js';

const TAU = Math.PI * 2;
export const MAT = { solid: solid(), tree: solid({ sway: 0.006, fade: true }), wild: solid({ fade: true }), sway: solid({ sway: 0.006 }), grass: solid({ sway: 0.16, rim: 0.1, side: T.DoubleSide }) };

/* ---------- trees: one merged geometry per kind, height about 4 to 6 units ---------- */
const tiers = (n, r, h, y0, c0, c1, seg = 8, squash = 0.62) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1 || 1), rr = r * (1 - t * 0.72), hh = h * (1 - t * 0.25);
  return part(G.cone(rr, hh, seg), [c0, c1], [0, y0 + i * h * squash, 0], [0.05 * (i % 2 ? 1 : -1), i * 1.1, 0], 1, 0.14);
});
export const TREE_GEO = {
  pine: merge([part(G.cyl(0.14, 0.24, 1.5, 6), ['#4a3428', '#6d4c38'], [0, 0.7, 0]), ...tiers(4, 1.45, 1.75, 1.75, '#1f4a3e', '#4f9070')]),
  spruce: merge([part(G.cyl(0.1, 0.2, 1.2, 6), ['#43342c', '#5f4a3c'], [0, 0.5, 0]), ...tiers(5, 1.05, 1.5, 1.4, '#1f4650', '#5c9491', 7, 0.7)]),
  birch: merge([
    part(G.cyl(0.09, 0.15, 3, 6), ['#cfc9ba', '#f2ede0'], [0, 1.4, 0], [0, 0, 0.04]),
    ...[0.6, 1.25, 1.9].map((y, i) => part(G.box(0.2, 0.06, 0.2), '#4b4742', [0.02 * i, y, 0.02], [0, i, 0])),
    part(G.ball(1.05), ['#c98a35', '#f2c45c'], [0, 3.5, 0], [0, 0, 0], [1, 1.12, 1], 0.24),
    part(G.ball(0.72), ['#c07f30', '#eab24e'], [0.72, 2.9, 0.25], [0, 1, 0], 1, 0.2), part(G.ball(0.62), ['#c98a35', '#f5d075'], [-0.6, 3.05, -0.35], [0, 2, 0], 1, 0.2)]),
  rowan: merge([
    part(G.cyl(0.1, 0.19, 1.7, 6), ['#4d382c', '#7a5843'], [0, 0.8, 0]), part(G.cyl(0.05, 0.08, 0.9, 5), '#6a4c3a', [0.32, 1.55, 0], [0, 0, -0.7]),
    part(G.ball(1.1), ['#3f7a4c', '#84b85c'], [0, 2.55, 0], [0, 0, 0], [1.1, 0.85, 1.1], 0.24), part(G.ball(0.7), ['#3b7349', '#9ac468'], [0.75, 2.2, 0.3], [0, 1, 0], 1, 0.2),
    ...Array.from({ length: 9 }, (_, i) => part(G.ball(0.12, 0), '#e2603e', [Math.cos(i * 2.4) * 1.05, 2.05 + (i % 3) * 0.38, Math.sin(i * 2.4) * 1.05]))]),
};
// The hundreds of trees on the valley walls are never seen up close, so they're built from under half the triangles.
const FAR_GEO = {
  pine: merge([part(new T.CylinderGeometry(0.16, 0.26, 1.5, 4, 1, true), ['#4a3428', '#6d4c38'], [0, 0.7, 0]), ...tiers(3, 1.5, 2.1, 1.85, '#1f4a3e', '#4f9070', 6, 0.74)]),
  spruce: merge([part(new T.CylinderGeometry(0.12, 0.22, 1.2, 4, 1, true), ['#43342c', '#5f4a3c'], [0, 0.5, 0]), ...tiers(3, 1.1, 2.2, 1.7, '#1f4650', '#5c9491', 6, 0.86)]),
};
export const KIND_BY_REGION = [['pine', 'rowan', 'pine', 'birch'], ['birch', 'pine', 'rowan', 'birch'], ['spruce', 'pine', 'spruce', 'birch'], ['spruce', 'spruce', 'spruce', 'pine']];
const SNAG = merge([part(G.cyl(0.07, 0.24, 3, 6), ['#3a3433', '#6b6260'], [0, 1.4, 0], [0, 0, 0.07], 1, 0.06), part(G.cyl(0.03, 0.07, 0.9, 5), '#5a5250', [0.3, 1.9, 0], [0, 0, -0.95]), part(G.cyl(0.03, 0.06, 0.7, 5), '#5a5250', [-0.25, 1.35, 0.06], [0.2, 0, 1])]);
const ROCK = part(G.ball(0.7, 1), ['#565e6b', '#9a9ea3'], [0, 0.25, 0], [0, 0, 0], [1.2, 0.8, 1], 0.32);
const BUSH = merge([part(G.ball(0.5), ['#466b48', '#83a55a'], [0, 0.3, 0], [0, 0, 0], [1.1, 0.8, 1], 0.14), part(G.ball(0.34), ['#466b48', '#93b365'], [0.45, 0.2, 0.15], [0, 1, 0], 1, 0.1)]);
export const TUFT = (() => {
  const v = [], c = [], n = [], a = new T.Color('#b3bd69'), b = new T.Color('#e3dc92');
  for (let i = 0; i < 5; i++) {
    const t = i / 5 * TAU, x = Math.cos(t) * 0.16, z = Math.sin(t) * 0.16, w = 0.05, h = 0.38 + (i % 3) * 0.12, px = Math.cos(t + 1.57) * w, pz = Math.sin(t + 1.57) * w;
    v.push(x - px, 0, z - pz, x + px, 0, z + pz, x * 2.1, h, z * 2.1);
    for (const k of [a, a, b]) { c.push(k.r, k.g, k.b); n.push(0, 1, 0); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  return g;
})();
export const FLOWER = c => merge([part(G.cyl(0.012, 0.016, 0.4, 4), '#6f9a58', [0, 0.2, 0]), ...[0, 1, 2, 3, 4].map(i => part(G.ball(0.07, 0), c, [Math.cos(i * 1.257) * 0.08, 0.41, Math.sin(i * 1.257) * 0.08], [0, 0, 0], [1, 0.5, 1])), part(G.ball(0.045, 0), '#ffe08a', [0, 0.44, 0])]);

// An instanced group whose members can be set one at a time.
export class Flock {
  constructor(geo, mat, max, shadow = true) {
    this.m = new T.InstancedMesh(geo, mat, max); this.m.count = 0; this.m.frustumCulled = false;
    this.m.castShadow = shadow; this.m.receiveShadow = true; this.max = max; this.o = new T.Object3D(); this.items = [];
  }
  add(x, y, z, s = 1, r = 0, tilt = 0) {
    if (this.items.length >= this.max) return -1;
    this.items.push({ x, y, z, s, r, tilt }); this.m.count = this.items.length;
    this.set(this.items.length - 1, s); return this.items.length - 1;
  }
  set(i, s) {
    const t = this.items[i], o = this.o; t.s = s;
    o.position.set(t.x, t.y, t.z); o.rotation.set(t.tilt, t.r, t.tilt * 0.6); o.scale.setScalar(Math.max(0.0001, s)); o.updateMatrix();
    this.m.setMatrixAt(i, o.matrix); this.m.instanceMatrix.needsUpdate = true;
  }
  clear() { this.items = []; this.m.count = 0; }
}
export const flocks = () => ({
  trees: Object.fromEntries(Object.entries(TREE_GEO).map(([k, g]) => [k, new Flock(g, MAT.tree, 420)])),
  wild: Object.fromEntries(['pine', 'spruce'].map(k => [k, [0, 1, 2].map(() => new Flock(FAR_GEO[k], MAT.wild, 260, false))])), // three bands from south to north, so the ones behind you aren't drawn
  snag: new Flock(SNAG, MAT.solid, 60), rock: new Flock(ROCK, MAT.solid, 170), bush: new Flock(BUSH, MAT.sway, 150),
  grass: new Flock(TUFT, MAT.grass, 5200, false),
  flowers: ['#f0a0a0', '#f7e3a1', '#a9b6ee', '#ffffff'].map(c => new Flock(FLOWER(c), MAT.grass, 260, false)),
});

// Trees, rocks and grass for one of the far places. Each set is drawn only when it's in view.
export function wingFlocks() {
  const F = { pine: new Flock(FAR_GEO.pine, MAT.wild, 130, false), spruce: new Flock(FAR_GEO.spruce, MAT.wild, 130, false), birch: new Flock(TREE_GEO.birch, MAT.wild, 90, false), rock: new Flock(ROCK, MAT.solid, 70, false), bush: new Flock(BUSH, MAT.sway, 70, false), grass: new Flock(TUFT, MAT.grass, 1500, false) };
  return { F, all: Object.values(F), seal() { for (const f of Object.values(F)) { f.m.visible = f.items.length > 0; if (f.items.length) { f.m.computeBoundingSphere(); f.m.frustumCulled = true; } } } };
}

/* ---------- fire ---------- */
export function fire(size = 1) {
  const g = new T.Group();
  const cones = [['#e8622c', 0.5, 1.3], ['#f79a3b', 0.34, 1], ['#ffe08a', 0.18, 0.62]].map(([c, r, h], i) => {
    const m = new T.Mesh(new T.ConeGeometry(r, h, 7).translate(0, h / 2, 0), glowMat(c, [0.62, 0.8, 1][i])); m.material.transparent = true; m.material.depthWrite = false; m.renderOrder = 2 + i; m.rotation.y = i; g.add(m); return m;
  });
  const h = halo('#ff9a45', 4.2, 0.6); h.position.y = 0.6; g.add(h);
  g.scale.setScalar(size);
  g.userData.tick = t => { cones.forEach((c, i) => { const w = 1 + Math.sin(t * (7 + i * 2.3) + i * 2) * 0.12; c.scale.set(2 - w, w + Math.sin(t * 11 + i) * 0.06, 2 - w); c.rotation.y += 0.02 * (i + 1); }); h.material.opacity = 0.5 + Math.sin(t * 9) * 0.07; };
  return g;
}

/* ---------- beacons ---------- */
export function beacon() {
  const g = new T.Group();
  const stones = Array.from({ length: 11 }, (_, i) => part(G.box(0.95, 0.62, 0.7), ['#5d6470', '#8d9298'], [Math.cos(i / 11 * TAU) * 1.55, 0.25, Math.sin(i / 11 * TAU) * 1.55], [0, -i / 11 * TAU, 0], 1, 0.13));
  const legs = [0, 1, 2, 3].map(i => part(G.cyl(0.1, 0.14, 3.5, 6), ['#4f382b', '#8a6247'], [Math.cos(i * 1.571 + 0.785) * 0.72, 1.9, Math.sin(i * 1.571 + 0.785) * 0.72], [Math.sin(i * 1.571 + 0.785) * -0.2, 0, Math.cos(i * 1.571 + 0.785) * 0.2]));
  g.add(mesh([
    part(G.cyl(1.6, 1.8, 0.35, 11), ['#4f5661', '#7b8088'], [0, 0.12, 0]), ...stones, ...legs,
    part(G.ring(0.72, 0.05, 5, 14), '#6b4c38', [0, 1.55, 0], [1.571, 0, 0]), part(G.cyl(0.62, 0.62, 0.12, 10), '#6d4c38', [0, 3.35, 0]),
    part(G.cyl(0.95, 0.55, 0.7, 10), ['#2b3138', '#4a525c'], [0, 3.75, 0]), part(G.ring(0.95, 0.06, 5, 16), '#5a636e', [0, 4.1, 0], [1.571, 0, 0]),
    ...[0, 1, 2, 3, 4].map(i => part(G.cyl(0.11, 0.11, 1.3, 6), ['#6b4a35', '#a87a55'], [Math.cos(i * 1.25) * 0.25, 4.15 + (i % 2) * 0.12, Math.sin(i * 1.25) * 0.25], [1.35, i * 1.25, 0])),
  ], MAT.solid));
  const f = fire(1.7); f.position.y = 4.2; f.visible = false; g.add(f);
  const star = halo('#ffb35a', 9, 0.9); star.position.y = 5; star.visible = false; g.add(star);
  const beam = new T.Mesh(new T.CylinderGeometry(0.5, 1.1, 70, 12, 1, true).translate(0, 35, 0), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...U, uC: { value: new T.Color('#ffb866') }, uA: { value: 0.5 } },
    vertexShader: 'varying vec2 u; varying vec3 n,p; void main(){u=uv; n=normalize(normalMatrix*vec3(normal.x,0.0,normal.z)); vec4 q=modelViewMatrix*vec4(position,1.0); p=q.xyz; gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec2 u; varying vec3 n,p; uniform vec3 uC; uniform float uA,uTime; void main(){ float e=pow(abs(dot(normalize(n),normalize(p))),2.5); gl_FragColor=vec4(uC, e*uA*pow(1.0-u.y,1.7)*(0.8+0.2*sin(uTime*2.0))*0.6); }',
  }));
  beam.position.y = 4.4; beam.visible = false; g.add(beam);
  const ready = new T.Mesh(new T.TorusGeometry(2.7, 0.07, 5, 40).rotateX(Math.PI / 2), glowMat('#ffc46b', 0.85)); ready.position.y = 0.35; ready.visible = false; g.add(ready);
  g.userData = {
    lit: false,
    setLit(on) { this.lit = on; f.visible = star.visible = beam.visible = on; },
    setReady(on) { ready.visible = on; if (!this.lit) { beam.visible = on; beam.material.uniforms.uA.value = on ? 0.28 : 0.5; } },
    tick(t) { if (f.visible) { f.userData.tick(t); star.material.opacity = 0.75 + Math.sin(t * 3) * 0.12; } if (ready.visible) { const s = 1 + Math.sin(t * 2.4) * 0.06; ready.scale.set(s, 1, s); } },
  };
  return g;
}

/* ---------- the camp: five stages, each added to the last ---------- */
const canvasTri = (w, h, l, c) => {
  const g = new T.BufferGeometry(), a = [-w, 0, l], b = [w, 0, l], t = [0, h, l], A = [-w, 0, -l], B = [w, 0, -l], Tt = [0, h, -l];
  const f = [a, t, A, A, t, Tt, b, B, t, t, B, Tt, A, Tt, B]; g.setAttribute('position', new T.Float32BufferAttribute(f.flat(), 3));
  return part(g, c);
};
const canvasMat = solid({ side: T.DoubleSide });
export function camp() {
  const g = new T.Group(), stages = [], fires = [], lights = [];
  const stage = (...o) => { const s = new T.Group(); s.add(...o); g.add(s); stages.push(s); return s; };
  const at = (o, x, z, r = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = r; return o; };
  // 1: tent, fire ring, pack
  const tent = new T.Group();
  tent.add(mesh([canvasTri(1.7, 2.1, 1.9, ['#c4622f', '#f0a45a'])], canvasMat), mesh([
    part(G.cyl(0.05, 0.05, 2.3, 5), '#7a5843', [0, 1.1, 1.92]), part(G.cyl(0.05, 0.05, 2.3, 5), '#7a5843', [0, 1.1, -1.92]), part(G.cyl(0.04, 0.04, 4.2, 5), '#7a5843', [0, 2.12, 0], [1.571, 0, 0]),
    part(G.box(1.5, 0.12, 2.4), ['#35566b', '#5f8aa3'], [0, 0.1, 0]), part(G.cap(0.16, 0.7), '#ece6d9', [0, 0.28, -0.8], [0, 0, 1.571])], MAT.solid));
  const pit = new T.Group();
  pit.add(mesh([...Array.from({ length: 9 }, (_, i) => part(G.ball(0.26, 0), ['#4e5661', '#8f949b'], [Math.cos(i / 9 * TAU) * 0.85, 0.12, Math.sin(i / 9 * TAU) * 0.85], [i, i, 0], 1, 0.1)),
    ...[0, 1, 2].map(i => part(G.cyl(0.1, 0.1, 1.1, 6), ['#3a2c25', '#7a573f'], [0, 0.2, 0], [1.4, i * 1.05, 0]))], MAT.solid));
  const f = fire(0.8); f.position.y = 0.2; pit.add(f); fires.push(f);
  const pack = mesh([part(G.box(0.6, 0.75, 0.4), ['#2f5d57', '#4f8c7e'], [0, 0.4, 0], [0, 0, 0], 1, 0.05), part(G.cap(0.14, 0.42), '#e0b25c', [0, 0.86, 0], [0, 0, 1.571]), part(G.box(0.4, 0.28, 0.1), '#7fb3a0', [0, 0.32, 0.24])], MAT.solid);
  stage(at(tent, -4.6, -0.4, 0.75), at(pit, 0, -2.4), at(pack, -2.4, 1.6, 0.5));
  // 2: benches, crates, lantern line
  const bench = () => mesh([part(G.cyl(0.24, 0.24, 2, 8), ['#5a4030', '#9a7050'], [0, 0.42, 0], [0, 0, 1.571]), part(G.cyl(0.16, 0.16, 0.3, 6), '#4a3428', [-0.65, 0.14, 0]), part(G.cyl(0.16, 0.16, 0.3, 6), '#4a3428', [0.65, 0.14, 0])], MAT.solid);
  const crates = mesh([part(G.box(0.8, 0.7, 0.8), ['#7a5638', '#b98a5a'], [0, 0.35, 0]), part(G.box(0.6, 0.5, 0.6), ['#7a5638', '#c79a68'], [0.1, 0.95, 0], [0, 0.4, 0]), part(G.cyl(0.32, 0.32, 0.75, 9), ['#5f7f84', '#8fb0ae'], [0.95, 0.38, 0.1])], MAT.solid);
  const line = new T.Group();
  line.add(mesh([part(G.cyl(0.06, 0.08, 3.2, 6), '#6b4c38', [-3, 1.6, 0]), part(G.cyl(0.06, 0.08, 3.2, 6), '#6b4c38', [3, 1.6, 0])], MAT.solid));
  for (let i = 0; i < 7; i++) { const x = -3 + i, y = 3.1 - Math.sin(i / 6 * Math.PI) * 0.75; const b = new T.Mesh(new T.IcosahedronGeometry(0.13, 1), glowMat('#ffd58a')); b.position.set(x, y, 0); const h = halo('#ffb866', 1.1, 0.5); h.position.copy(b.position); line.add(b, h); lights.push(h); }
  stage(at(bench(), 0.2, -0.3, 0.1), at(bench(), 2.1, -2.6, 1.5), at(crates, -6.6, 2.4, 0.3), at(line, -3.6, 3.2, 0.1));
  // 3: cabin
  const cabin = new T.Group();
  const logs = []; for (let i = 0; i < 7; i++) { const y = 0.35 + i * 0.36, c = ['#6a4731', i % 2 ? '#a5744d' : '#976846']; logs.push(part(G.cyl(0.2, 0.2, 4.4, 6), c, [0, y, 1.6], [0, 0, 1.571]), part(G.cyl(0.2, 0.2, 4.4, 6), c, [0, y, -1.6], [0, 0, 1.571]), part(G.cyl(0.2, 0.2, 3.6, 6), c, [2, y, 0], [1.571, 0, 0]), part(G.cyl(0.2, 0.2, 3.6, 6), c, [-2, y, 0], [1.571, 0, 0])); }
  const roof = s => part(G.box(3.1, 0.16, 4.7), ['#2c4a4a', '#4c7672'], [s * 1.18, 3.55, 0], [0, 0, -s * 0.72]);
  const gable = z => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute([-2, 2.7, z, 2, 2.7, z, 0, 4.4, z], 3)); return part(b, ['#7d553a', '#a5744d']); };
  const inner = mesh([...logs, gable(1.62), gable(-1.62)], solid({ side: T.DoubleSide }));
  inner.add(mesh([roof(1), roof(-1), part(G.box(0.7, 2.3, 0.7), ['#5d6470', '#93979c'], [1.2, 4, -0.8], [0, 0, 0], 1, 0.08), part(G.box(1, 1.9, 0.12), ['#4a3023', '#7a5138'], [0.7, 1.15, 1.82]), part(G.box(1.1, 0.12, 0.8), '#8a6247', [0.7, 0.12, 2.3]), part(G.ball(0.06, 0), '#f0c060', [1.02, 1.15, 1.92])], MAT.solid));
  for (const [x, z, r] of [[-0.95, 1.85, 0], [-2.22, 0, 1.571], [2.22, 0, 1.571]]) { const w = new T.Mesh(new T.BoxGeometry(0.9, 0.8, 0.06), glowMat('#ffd27a')); w.position.set(x, 1.6, z); w.rotation.y = r; const fr = mesh([part(G.box(1.06, 0.08, 0.1), '#4a3023', [0, 0.42, 0]), part(G.box(1.06, 0.08, 0.1), '#4a3023', [0, -0.42, 0]), part(G.box(0.08, 0.86, 0.1), '#4a3023', [0, 0, 0]), part(G.box(0.08, 0.86, 0.1), '#4a3023', [0.5, 0, 0]), part(G.box(0.08, 0.86, 0.1), '#4a3023', [-0.5, 0, 0])], MAT.solid); w.add(fr); inner.add(w); }
  const smoke = [0, 1, 2, 3].map(() => { const s = halo('#e8e4de', 1, 0.2, false); inner.add(s); return s; });
  cabin.add(inner); stage(at(cabin, 6.4, 1.2, -0.62));
  // 4: fire watchtower
  const tower = new T.Group(), bp = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bp.push(part(G.cyl(0.13, 0.17, 7.2, 6), ['#503829', '#8c6448'], [sx * 1.35, 3.5, sz * 1.35], [sz * -0.06, 0, sx * 0.06]));
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) { bp.push(part(G.box(3.3, 0.11, 0.11), '#7a5640', [0, 1.4 + i * 2.1, s * 1.42], [0, 0, i % 2 ? 0.5 : -0.5]), part(G.box(0.11, 0.11, 3.3), '#7a5640', [s * 1.42, 1.4 + i * 2.1, 0], [i % 2 ? 0.5 : -0.5, 0, 0])); }
  bp.push(part(G.box(4, 0.2, 4), ['#6b4a35', '#a07350'], [0, 7.1, 0]), part(G.box(2.9, 0.95, 2.9), ['#7d553a', '#b07c52'], [0, 7.7, 0]), part(G.cone(2.7, 1.5, 4), ['#a8452c', '#dd7a48'], [0, 10.1, 0], [0, 0.785, 0]), part(G.cyl(0.03, 0.03, 1.4, 4), '#d8d8d0', [0, 11.3, 0]));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bp.push(part(G.box(0.12, 1.3, 0.12), '#5a3f2e', [sx * 1.38, 8.8, sz * 1.38]), part(G.box(0.09, 0.8, 0.09), '#7a5640', [sx * 1.92, 7.6, sz * 1.92]));
  for (const s of [1, -1]) bp.push(part(G.box(3.9, 0.08, 0.08), '#8c6448', [0, 8, s * 1.92]), part(G.box(0.08, 0.08, 3.9), '#8c6448', [s * 1.92, 8, 0]));
  tower.add(mesh(bp, MAT.solid)); const glass = new T.Mesh(new T.BoxGeometry(2.7, 1.2, 2.7), glowMat('#ffd98f', 0.72)); glass.position.y = 8.8; tower.add(glass);
  const th = halo('#ffc070', 7, 0.45); th.position.y = 8.8; tower.add(th); lights.push(th);
  stage(at(tower, -8.2, -6.6, 0.3));
  // 5: telescope, flags, garden
  const scope = mesh([...[0, 1, 2].map(i => part(G.cyl(0.04, 0.05, 1.5, 5), '#7a5640', [Math.cos(i * 2.09) * 0.3, 0.7, Math.sin(i * 2.09) * 0.3], [Math.sin(i * 2.09) * -0.4, 0, Math.cos(i * 2.09) * 0.4])), part(G.cyl(0.15, 0.2, 1.5, 9), ['#b88a3c', '#f0cf7e'], [0, 1.6, 0], [-1, 0, 0]), part(G.cyl(0.23, 0.23, 0.14, 9), '#35566b', [0, 2, -0.62], [-1, 0, 0])], MAT.solid);
  const poles = new T.Group(); poles.add(mesh([part(G.cyl(0.05, 0.07, 4, 6), '#6b4c38', [-3.4, 2, 0]), part(G.cyl(0.05, 0.07, 4, 6), '#6b4c38', [3.4, 2, 0])], MAT.solid));
  const FL = ['#e07a55', '#f0c060', '#8fc49a', '#7fa9c0', '#ece6d9']; const fl = [];
  for (let i = 0; i < 13; i++) { const x = -3.2 + i * 0.533, y = 3.9 - Math.sin(i / 12 * Math.PI) * 0.9; const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute([x - 0.2, y, 0, x + 0.2, y, 0, x, y - 0.5, 0.06], 3)); fl.push(part(b, FL[i % 5])); }
  poles.add(mesh(fl, canvasMat));
  const bed = mesh([part(G.box(2.4, 0.35, 1.1), ['#5a4030', '#8a6247'], [0, 0.17, 0]), ...Array.from({ length: 10 }, (_, i) => part(G.ball(0.2, 0), ['#4d8450', i % 3 ? '#8fc46a' : '#e2795a'], [-0.95 + (i % 5) * 0.47, 0.48, i < 5 ? -0.25 : 0.25], [i, i, 0], [1, 1.2, 1]))], MAT.solid);
  stage(at(scope, 3.2, -5.6, 0.4), at(poles, 2.6, 5.4, -0.25), at(bed, 7.6, 5.4, -0.6));
  let level = 1;
  return {
    group: g,
    setLevel(n) { level = n; stages.forEach((s, i) => { s.visible = i < n; s.scale.setScalar(1); }); },
    pop(i) { return stages[i]; },
    colliders: () => [[-4.6, -0.4, 2], [0, -2.4, 1], ...(level > 2 ? [[6.4, 1.2, 3]] : []), ...(level > 3 ? [[-8.2, -6.6, 2.2]] : []), ...(level > 4 ? [[7.6, 5.4, 1.4]] : [])],
    tick(t, glow) {
      fires.forEach(x => x.userData.tick(t)); lights.forEach(l => { l.material.opacity = 0.12 + glow * 0.5; });
      if (level > 2) smoke.forEach((s, i) => { const k = (t * 0.22 + i / 4) % 1; s.position.set(1.2 + k * 0.9, 5.3 + k * 3.2, -0.8 + Math.sin(k * 5) * 0.2); s.scale.setScalar(0.6 + k * 1.8); s.material.opacity = 0.3 * (1 - k); });
    },
  };
}

/* ---------- small things on the trail ---------- */

export function goalCairn(color = '#e07a55') {
  const flag = new T.BufferGeometry(); flag.setAttribute('position', new T.Float32BufferAttribute([0.05, 3.3, 0, 0.05, 2.4, 0, 1.4, 2.85, 0.1], 3));
  const g = new T.Group();
  g.add(mesh([...[0.75, 0.6, 0.44, 0.3].map((r, i) => part(G.ball(r, 1), ['#5d6470', '#a5a8aa'], [Math.sin(i * 2) * 0.08, 0.3 + i * 0.5, 0], [0, i, 0], [1.1, 0.55, 1], 0.12)), part(G.cyl(0.035, 0.045, 2.2, 5), '#7a5640', [0, 2.4, 0])], MAT.solid), mesh([part(flag, color)], canvasMat));
  return g;
}
// The trading post: a covered table with a board, open to the trail.
export function post() {
  const g = new T.Group();
  g.add(mesh([
    ...[[-1.7, -1], [1.7, -1], [-1.7, 1], [1.7, 1]].map(([x, z]) => part(G.cyl(0.09, 0.12, 2.9, 6), ['#4f382b', '#8a6247'], [x, 1.4, z])),
    part(G.box(4.4, 0.14, 1.7), ['#8e3a26', '#c65a3a'], [0, 3.05, 0.75], [0.42, 0, 0], 1, 0.05), part(G.box(4.4, 0.14, 1.7), ['#a8452c', '#d2683f'], [0, 3.05, -0.75], [-0.42, 0, 0], 1, 0.05),
    part(G.box(3, 0.14, 1.1), ['#a87a54', '#c79a68'], [0, 1.05, 0.1]), ...[-1.2, 1.2].map(x => part(G.box(0.16, 1, 0.8), '#6d4c38', [x, 0.5, 0.1])),
    ...[[-0.9, 0.3], [-0.55, 0.45], [-0.75, 0.2]].map(([x, y], i) => part(G.cyl(0.16, 0.16, y, 10), ['#c98a2e', '#ffd672'], [x, 1.12 + y / 2, 0.1 + i * 0.16])),
    part(G.box(0.5, 0.4, 0.4), ['#6b4a35', '#c1946b'], [0.75, 1.32, 0.05], [0, 0.3, 0]), part(G.cone(0.2, 0.5, 6), ['#1f4a3e', '#4f9070'], [0.1, 1.4, 0.2]),
    part(G.box(1.5, 0.95, 0.08), ['#23463e', '#2f5a50'], [0, 2.1, -0.95]), part(G.box(0.8, 0.07, 0.1), '#eb9a45', [-0.2, 2.25, -0.9]), part(G.box(0.5, 0.07, 0.1), '#d5e4dc', [-0.35, 2.02, -0.9]),
  ], MAT.solid));
  const c = halo('#ffc46a', 2.6, 0.7); c.position.set(1.55, 2.3, 1.1); g.add(new T.Mesh(new T.BoxGeometry(0.24, 0.32, 0.24).translate(1.55, 2.3, 1.1), glowMat('#ffe0a0')), c);
  const ring = new T.Mesh(new T.TorusGeometry(2.9, 0.06, 5, 40).rotateX(Math.PI / 2), glowMat('#ffd07a', 0.9)); ring.position.y = 0.25; const ray = halo('#ffd07a', 1, 0.4); ray.scale.set(1.8, 17, 1); ray.position.y = 7.5; g.add(ring, ray);
  g.userData.open = on => { ring.visible = ray.visible = on; }; return g;
}
// One flag per finished lesson, up the side of the trail.
export function trailFlags(places) {
  const pole = new Flock(part(G.cyl(0.035, 0.05, 2.5, 5), ['#4f382b', '#a87a54'], [0, 1.25, 0]), MAT.solid, places.length);
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([0.03, 2.45, 0, 0.03, 1.8, 0, 1.15, 2.1, 0.08], 3));
  const cloth = new Flock(part(tri, '#ffffff'), solid({ sway: 0.03, side: T.DoubleSide }), places.length); const col = new T.Color();
  return { meshes: [pole.m, cloth.m], set(colors) { while (pole.items.length > colors.length) { pole.clear(); cloth.clear(); } for (let i = pole.items.length; i < colors.length; i++) { const p = places[i]; pole.add(p.x, p.y, p.z, 1, 0); cloth.m.setColorAt(cloth.add(p.x, p.y, p.z, 1, -0.35), col.set(colors[i])); } if (cloth.m.instanceColor) cloth.m.instanceColor.needsUpdate = true; } };
}
export function wantLantern() {
  const g = new T.Group();
  g.add(new T.Mesh(new T.CylinderGeometry(0.26, 0.2, 0.5, 8), glowMat('#ffd9a0', 0.92)), mesh([part(G.cyl(0.28, 0.28, 0.05, 8), '#a8452c', [0, 0.27, 0]), part(G.cyl(0.21, 0.21, 0.05, 8), '#a8452c', [0, -0.27, 0])], MAT.solid));
  g.add(halo('#ffb866', 2, 0.5)); return g;
}
// A bank of cloud across a gate. It lifts and thins as it opens.
// Everything left behind, as paper lanterns over the valley. Two draws however many there are.
export function skyLanterns(heightAt, max = 160) {
  const body = new T.InstancedMesh(new T.CylinderGeometry(0.85, 0.6, 1.55, 7, 1, true), new T.MeshBasicMaterial({ color: '#ffd59a', fog: false, side: T.DoubleSide }), max), o = new T.Object3D(), P = new Float32Array(max * 3); body.count = 0; body.frustumCulled = false;
  const glow = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(P, 3)), new T.PointsMaterial({ map: halo('#fff', 1).material.map, color: '#ffb05a', size: 6.5, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending, fog: false })); glow.frustumCulled = false; glow.geometry.setDrawRange(0, 0);
  const g = new T.Group(); g.add(body, glow); let n = 0;
  // The first dozen hang where the camp can see them. The rest fill the sky toward the summit.
  const spot = Array.from({ length: max }, (_, i) => { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12543.123, r = a - Math.floor(a), q = b - Math.floor(b), far = Math.min(1, i / 60), x = (r - 0.5) * (24 + far * 24), z = -8 - q * (30 + far * 80); return new T.Vector3(x, heightAt(x, z) + 4.5 + (i * 0.618 % 1) * (5 + far * 12), z); });
  return {
    group: g, slot: i => spot[Math.max(0, Math.min(max - 1, i))],
    set(k) { n = Math.max(0, Math.min(max, k)); body.count = n; glow.geometry.setDrawRange(0, n); g.visible = n > 0; },
    tick(t, dark) {
      if (!n) return; for (let i = 0; i < n; i++) { const p = spot[i], x = p.x + Math.sin(t * 0.13 + i * 2.1) * 1.4, y = p.y + Math.sin(t * 0.4 + i * 1.7) * 0.5, z = p.z + Math.cos(t * 0.11 + i) * 1.1; o.position.set(x, y, z); o.rotation.set(Math.sin(t * 0.7 + i) * 0.07, i, Math.cos(t * 0.6 + i) * 0.07); o.updateMatrix(); body.setMatrixAt(i, o.matrix); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
      body.instanceMatrix.needsUpdate = glow.geometry.attributes.position.needsUpdate = true; glow.material.opacity = 0.28 + dark * 0.5;
    },
  };
}
export function cloudBank(z, heightAt) {
  const r = rng(Math.round(-z * 7)), n = 120, mat = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#8aa0a8', emissiveIntensity: 0.55, transparent: true, opacity: 0.97, fog: false, flatShading: true });
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mat, n), o = new T.Object3D(); m.frustumCulled = false;
  const it = Array.from({ length: n }, (_, i) => { const x = (i / (n - 1) - 0.5) * 78 + (r() - 0.5) * 3, zz = z - 1 - r() * 7; return { x, z: zz, y: heightAt(x, zz) + 0.2 + Math.pow(r(), 1.8) * 3.4, s: 1.1 + r() * 1.7, p: r() * TAU }; });
  let open = 0, target = 0;
  const g = { mesh: m, opened: () => target === 1, open(now) { target = 1; if (now) { open = 1; m.visible = false; } }, close() { target = open = 0; m.visible = true; },
    tint(p) { mat.color.copy(p.fog).lerp(new T.Color('#fff'), 0.6); mat.emissive.copy(p.fog).lerp(p.low, 0.4); },
    tick(t, dt) {
      if (!m.visible) return; if (target) { open = Math.min(1, open + dt / 3.2); if (open >= 1) m.visible = false; }
      it.forEach((c, i) => { const s = c.s * (1 - open) + 0.001; o.position.set(c.x + Math.sin(t * 0.22 + c.p) * 0.9 + Math.sign(c.x || 1) * open * 12, c.y + Math.sin(t * 0.4 + c.p) * 0.3 + open * 7, c.z); o.scale.set(s * 1.25, s * 0.82, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.instanceMatrix.needsUpdate = true; mat.opacity = 0.96 * (1 - open);
    } };
  g.tick(0, 0); return g;
}
