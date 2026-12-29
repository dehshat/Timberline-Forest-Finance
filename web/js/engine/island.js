// One world as an island: ground, water, plants, buildings and animals, built from a blueprint and shown up to a
// given progress. The same object is the postcard, the piece on the solo map and the place you walk around in.

import { T, G, part, merge, mesh, rng, MAT, FLORA, WALL, DARK, PAL, box, cyl, ball, TAU, solid } from './build.js';
import { TUFT, FLOWER } from '../world/props.js';
import { U } from '../world/gfx.js';
import { clamp, lerp, smooth } from '../util.js';
import { layout, noise, R } from './layout.js';
import { FLOATS, SPANS, buildAsset, scaffold } from './assets.js';
import { herd } from './creatures.js';
import { BUILDINGS } from './blueprint.js';

// Ground colours: low ground, high ground, steep rock, shore, path.
const SOIL = {
  japan: ['#5f8248', '#8ba85a', '#7b7d7a', '#b5a884', '#c5b48c'], savanna: ['#b08a45', '#d9b765', '#a3714a', '#c49a5c', '#d8b477'], bali: ['#4f8a4a', '#84b35a', '#8a7b68', '#eed9a4', '#e2c793'], motorcycle: ['#7c8250', '#a89a63', '#8d7664', '#b49b74', '#77736c'], harbour: ['#5b7a68', '#87a37c', '#707a80', '#b9b39c', '#a6a090'],
  gaming: ['#5a4152', '#6e4f60', '#3d3142', '#5a4152', '#5a4152'], interior: ['#8a5f42', '#a5744d', '#5f422f', '#8a5f42', '#8a5f42'], home: ['#6a9a50', '#a0c064', '#8d8a7c', '#b5a884', '#d2bb90'], reef: ['#c9b98a', '#e2d3a2', '#5f7f86', '#c9b98a', '#d8c896'], study: ['#53793f', '#86a052', '#7b7d7a', '#a8966c', '#b89c70'], business: ['#8a9a68', '#aab27c', '#8b8a84', '#b9ac8e', '#c9bda2'],
  alpine: ['#4f7a4e', '#8fa868', '#7d858c', '#a49c86', '#ad9a76'], meadow: ['#6b9a4c', '#a9c25e', '#8a8a7a', '#b8a77e', '#c8b184'], settlement: ['#4d7a4a', '#7fa254', '#767f80', '#ab9c78', '#bda27a'],
};
// What grows where, and how likely each is.
const GROWS = {
  japan: [['cherry', 5], ['pine', 3], ['maple', 2], ['bamboo', 2], ['shrub', 2], ['rock', 1]], savanna: [['acacia', 4], ['shrub', 3], ['rock', 1], ['baobab', 0.7]], bali: [['palm', 6], ['shrub', 3], ['broadleaf', 2], ['rock', 0.6]], motorcycle: [['pine', 4], ['shrub', 2], ['rock', 2]], harbour: [['pine', 2], ['rock', 3], ['shrub', 3], ['birch', 1]],
  gaming: [], interior: [], home: [['broadleaf', 4], ['birch', 2], ['shrub', 3]], reef: [['coral', 4], ['kelp', 4], ['brain', 2], ['rock', 2]], study: [['maple', 3], ['broadleaf', 3], ['birch', 2], ['shrub', 2]], business: [['broadleaf', 4], ['shrub', 3]], alpine: [['spruce', 6], ['pine', 3], ['rock', 2], ['shrub', 1]], meadow: [['broadleaf', 3], ['birch', 3], ['shrub', 3], ['rock', 0.6]], settlement: [['pine', 4], ['birch', 2], ['broadleaf', 2], ['shrub', 2], ['rock', 0.8]],
};
const WATERS = { bali: ['#2f8f9c', '#8fe0d2'], savanna: ['#5d8f88', '#a9cbb0'], harbour: ['#2c5f74', '#7fb0b8'], japan: ['#3a7f88', '#9fd2cc'], default: ['#34788a', '#93cbc8'] };
const GEO = {}; // plants are built once and shared by every island
const flora = k => (GEO[k] ||= merge(FLORA[k]()));
const FM = { sway: solid({ sway: 0.005, side: T.DoubleSide, fade: true }), still: MAT.solid };
const m4 = new T.Matrix4(), qt = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), v3 = new T.Vector3(), s3 = new T.Vector3();

function groundMesh(L, theme, lite) {
  const g = L.terrain, room = g.type === 'room', reef = g.type === 'reef', c = SOIL[theme].map(x => new T.Color(x)), rings = lite ? 13 : 30, segs = lite ? 40 : 84, pos = [], col = [], k = new T.Color(), tmp = new T.Color();
  const rim = Array.from({ length: segs }, (_, i) => { const a = i / segs * TAU, x = Math.cos(a), z = Math.sin(a); return room ? 15 : Math.max(5, g.edge(x * 0.001, z * 0.001)); });
  const P = (r, i) => { const a = (i % segs) / segs * TAU, q = rim[i % segs] * r, x = Math.cos(a) * q, z = Math.sin(a) * q; return [x, g.height(x, z), z]; };
  const paths = L.objects.filter(o => o.id !== 'b:campfire:0' && !FLOATS.has(o.asset) && !SPANS.has(o.asset) && !o.added).map(o => [o.x, o.z + 0.0]);
  const onPath = (x, z) => { if (room || reef) return 0; let m = Math.max(0, 1 - Math.abs(Math.sqrt(x * x + (z - 4.5) * (z - 4.5)) - 1) / 2.6); if (Math.hypot(x, z - 4.5) < 2.3) return 1; for (const [a, b] of paths) { const dx = a, dz = b - 4.5, l2 = dx * dx + dz * dz || 1, t = clamp((x * dx + (z - 4.5) * dz) / l2), d = Math.hypot(x - dx * t + Math.sin(t * 6) * 0.5, z - 4.5 - dz * t); m = Math.max(m, 1 - smooth(0.5, 1.05, d)); } return m; };
  const paint = (a, b, d) => { const x = (a[0] + b[0] + d[0]) / 3, y = (a[1] + b[1] + d[1]) / 3, z = (a[2] + b[2] + d[2]) / 3; v3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(s3.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); const steep = 1 - Math.abs(v3.y), n = noise(x * 0.5 + 40, z * 0.5 + 40, 5); k.copy(c[0]).lerp(c[1], clamp(n * 0.75 + y * 0.16)); if (!reef && !room) k.lerp(c[4], onPath(x, z) * 0.85 * (y > g.water ? 1 : 0)); k.lerp(c[2], smooth(0.2, 0.42, steep)); if (g.river || g.coast) k.lerp(c[3], 1 - smooth(g.water + 0.1, g.water + (g.coast ? 1.1 : 0.55), y)); if (g.type === 'mountain' && y > 4.4) k.lerp(tmp.set('#f3f5f4'), smooth(4.4, 5.2, y + n)); if (room) k.lerp(tmp.set('#8f6a50'), (Math.floor(x * 1.1) & 1) * 0.35); k.multiplyScalar(0.94 + n * 0.12); for (const p of [a, b, d]) { pos.push(...p); col.push(k.r, k.g, k.b); } };
  for (let r = 0; r < rings; r++) for (let i = 0; i < segs; i++) { const a = P(r / rings, i), b = P(r / rings, i + 1), d = P((r + 1) / rings, i + 1), e = P((r + 1) / rings, i); if (r) paint(a, b, d); paint(a, d, e); }
  // The underside: a rock keel that narrows to a point, with strata.
  const keel = [[1, 0], [0.99, -0.8], [0.9, -2.6], [0.68, -5.4], [0.42, -8.6], [0.16, -11.6], [0, -12.6]], rock = [new T.Color(c[2]), new T.Color(c[2]).multiplyScalar(0.55)], rn = rng(9);
  const jit = keel.map((_, j) => Array.from({ length: segs }, () => (j && j < 6 ? 0.86 + rn() * 0.26 : 1))), K = (j, i) => { i %= segs; const a = i / segs * TAU, [q, y] = keel[j], rr = rim[i] * q * jit[j][i], x = Math.cos(a) * rr, z = Math.sin(a) * rr; return [x, j ? y + (j < 6 ? (jit[j][i] - 1) * 4 : 0) : g.height(Math.cos(a) * rim[i], Math.sin(a) * rim[i]), z]; }, step = lite ? 2 : 1;
  for (let j = 0; j < 6; j++) for (let i = 0; i < segs; i += step) { const a = K(j, i), b = K(j, i + step), d = K(j + 1, i + step), e = K(j + 1, i); for (const t of [[a, d, b], [a, e, d]].map(t => [t[0], t[2], t[1]])) { const y = (t[0][1] + t[1][1] + t[2][1]) / 3; k.copy(rock[0]).lerp(rock[1], clamp(-y / 10 + 0.1)).multiplyScalar(0.88 + ((i * 7 + j * 3) % 5) * 0.05); if (!j) k.lerp(c[0], 0.35); for (const p of t) { pos.push(...p); col.push(k.r, k.g, k.b); } } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  // Keep every face pointing outwards whatever order it was written in.
  const m = new T.Mesh(geo, MAT_GROUND); m.receiveShadow = true; m.userData.rim = rim; return m;
}
const MAT_GROUND = solid({ rim: 0.12, side: T.DoubleSide });
function waterMesh(L, theme, rim) {
  const g = L.terrain, segs = rim.length, rings = 26, pos = [], dep = [], P = (r, i) => { const a = (i % segs) / segs * TAU, q = rim[i % segs] * r * 1.004, x = Math.cos(a) * q, z = Math.sin(a) * q; return [x, z, g.water - g.height(x * 0.995, z * 0.995)]; };
  const put = (...ps) => { if (ps.every(p => p[2] < -0.12)) return; for (const p of ps) { pos.push(p[0], g.water, p[1]); dep.push(p[2]); } }; for (let r = 0; r < rings; r++) for (let i = 0; i < segs; i++) { const a = P(r / rings, i), b = P(r / rings, i + 1), d = P((r + 1) / rings, i + 1), e = P((r + 1) / rings, i); put(a, d, b); put(a, e, d); }
  const fall = []; for (let i = 0; i < segs; i++) { const a = P(1, i), b = P(1, i + 1); if (a[2] > 0.02 && b[2] > 0.02) fall.push([a, b]); }
  for (const [a, b] of fall) for (let k = 0; k < 3; k++) { const q = t => [1 + Math.sqrt(t) * 0.03, g.water - t * 5.5], [s0, y0] = q(k / 3), [s1, y1] = q((k + 1) / 3), A = [a[0] * s0, y0, a[1] * s0], B = [b[0] * s0, y0, b[1] * s0], C = [b[0] * s1, y1, b[1] * s1], D = [a[0] * s1, y1, a[1] * s1]; for (const [p, d] of [[A, -10 - k], [C, -11 - k], [B, -10 - k], [A, -10 - k], [D, -11 - k], [C, -11 - k]]) { pos.push(...p); dep.push(d); } }
  if (!pos.length) return null; const [a, b] = WATERS[theme] || WATERS.default, geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('dep', new T.Float32BufferAttribute(dep, 1));
  const mat = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: { uTime: U.uTime, a: { value: new T.Color(a) }, b: { value: new T.Color(b) }, sun: U.uSunFog, l: LIGHT }, vertexShader: 'attribute float dep; varying float vD; varying vec3 vP; void main(){ vD=dep; vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uTime,l; uniform vec3 a,b,sun; varying float vD; varying vec3 vP; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ vec3 c; float al; if(vD<-9.0){ float k=-vD-10.0; float s=n(vec2(atan(vP.x,vP.z)*60.0,vP.y*0.9+uTime*3.0)); c=mix(b,vec3(0.95),step(0.45,s)*0.7+0.1); al=(1.0-k/3.0)*0.85; } else { float w=n(vP.xz*0.9+vec2(uTime*0.25,uTime*0.4))*0.6+n(vP.xz*2.3-uTime*0.35)*0.4; c=mix(b,a,smoothstep(0.0,0.85,vD+w*0.12)); float foam=step(vD+sin(uTime*0.9+w*5.0)*0.05,0.09); c=mix(c,vec3(0.96),max(foam*0.8,step(0.8,w)*0.35)); c=mix(c,sun,step(0.74,w)*0.18); al=0.9; } gl_FragColor=vec4(c*l,al);
    #include <colorspace_fragment>
    }` }); const m = new T.Mesh(geo, mat); m.renderOrder = 1; return m;
}
export const LIGHT = { value: 1 };

// Flattens a finished group into one mesh, for islands far from the camera.
function bake(group) {
  const parts = []; group.updateMatrixWorld(true); const inv = new T.Matrix4().copy(group.matrixWorld).invert(); group.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry.attributes.color) return; const src = o.geometry, g = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, src.attributes[k].clone()); parts.push(g.applyMatrix4(m4.copy(inv).multiply(o.matrixWorld))); }); return parts.length ? new T.Mesh(merge(parts), FM.still) : new T.Group();
}
const free = o => o.traverse(x => { if (x.geometry && !x.geometry.userData.keep) x.geometry.dispose(); });

export class Island {
  constructor(bp, { progress = 0, lite = false, quality = 2, members = null } = {}) { this.bp = bp; this.lite = lite; this.quality = quality; this.progress = progress; this.members = members; this.group = new T.Group(); this.L = layout(bp); this.world = this.space(); this.objects = new Map(); this.ticks = []; this.night = 0.3; this.build(); }
  // What walkers and animals need to know about the ground.
  space() { const g = this.L.terrain, solidAt = this.L.objects.filter(o => !SPANS.has(o.asset)), bridges = this.L.objects.filter(o => SPANS.has(o.asset)), room = g.type === 'room', onBridge = (x, z) => bridges.find(b => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot), u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < 2.9 && Math.abs(v) < 0.75; }); return { ...g, onBridge, inside: (x, z) => (room ? Math.hypot(x, z) < 13.6 : g.edge(x, z) > 0.8), open: (x, z) => (room ? Math.hypot(x, z) < 12.5 : g.edge(x, z) > 1.4) && !g.wet(x, z) && g.riverDist(x, z) > g.riverW + 0.4 && solidAt.every(o => (o.x - x) ** 2 + (o.z - z) ** 2 > (o.r * 0.62) ** 2) }; }
  floor(x, z) { const b = this.world.onBridge(x, z); if (b && this.shown(b)) { const dx = x - b.x, dz = z - b.z, u = dx * Math.cos(b.rot) - dz * Math.sin(b.rot); return this.bridgeY(b) + 0.4 + Math.sin((u / 5.8 + 0.5) * Math.PI) * (b.asset === 'red_bridge' ? 0.95 : 0.55); } return this.world.height(x, z); }
  bridgeY(o) { const c = Math.cos(o.rot) * 2.9, s = -Math.sin(o.rot) * 2.9; return Math.max(-0.35, Math.min(1.2, (this.world.height(o.x + c, o.z + s) + this.world.height(o.x - c, o.z - s)) / 2 - 0.2)); }
  shown(o) { return o.stage <= this.progress + 1e-9; }
  y(o) { if (FLOATS.has(o.asset)) return this.world.type === 'reef' ? 8.6 : this.world.coast ? this.world.water + 0.02 : this.world.height(o.x, o.z); if (SPANS.has(o.asset)) return this.world.river && this.world.riverDist(o.x, o.z) < 1 ? this.bridgeY(o) : this.world.height(o.x, o.z); if (o.asset === 'pier') return Math.max(this.world.height(o.x, o.z), this.world.water) - 0.1; return this.world.height(o.x, o.z); }
  build() {
    const { L, bp, lite } = this, theme = bp.theme, g = this.group; this.ground = groundMesh(L, theme, lite); g.add(this.ground); if ((L.terrain.river || L.terrain.coast)) { const w = waterMesh(L, theme, this.ground.userData.rim); if (w) g.add(this.water = w); }
    if (L.terrain.type === 'room') g.add(this.walls = roomWalls()); if (L.terrain.type === 'reef') { const s = new T.Mesh(new T.CircleGeometry(R * 0.96, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#9fe8e4', transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false })); s.position.y = 8.6; g.add(s); }
    this.things = new T.Group(); g.add(this.things); this.plants = new T.Group(); g.add(this.plants); this.plant(); this.stand(); if (!lite) this.populate();
  }
  // Instanced plants, up to the current progress.
  plant() {
    this.plants.children.forEach(m => m.dispose?.()); this.plants.clear(); const { L, bp, lite } = this, table = GROWS[bp.theme], total = table.reduce((a, [, w]) => a + w, 0); if (total) {
      const by = {}; L.flora.forEach((f, i) => { if (f.stage > this.progress + 0.001 && f.stage > 0) return; if (lite && i % 2) return; let v = f.v * total, k = table[0][0]; for (const [n, w] of table) { if (v < w) { k = n; break; } v -= w; } (by[k] ||= []).push(f); });
      for (const [k, list] of Object.entries(by)) { const m = new T.InstancedMesh(flora(k), k === 'rock' || k === 'coral' || k === 'brain' ? FM.still : FM.sway, list.length); m.castShadow = !lite; list.forEach((f, i) => { const s = f.s * (lite ? 1.15 : 1); m.setMatrixAt(i, m4.compose(v3.set(f.x, L.terrain.height(f.x, f.z) - 0.05, f.z), qt.setFromAxisAngle(UP, f.rot), s3.set(s, s * (0.9 + f.v * 0.25), s))); m.setColorAt(i, new T.Color().setScalar(0.88 + (f.rot % 1) * 0.2)); }); this.plants.add(m); }
    }
    if (lite || ['room', 'reef'].includes(L.terrain.type)) return; const r = rng(bp.seed + 7), n = Math.round([220, 520, 1000][this.quality] * (0.5 + bp.terrain.vegetationDensity)), spots = []; for (let i = 0; i < n * 2 && spots.length < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 22, x = Math.cos(a) * d, z = Math.sin(a) * d; if (L.terrain.edge(x, z) > 0.4 && L.terrain.height(x, z) > L.terrain.water + (L.terrain.coast ? 1 : 0.35) && this.world.open(x, z)) spots.push([x, z, 0.5 + r() * 0.7, r() * 6]); }
    const dry = bp.theme === 'savanna' || bp.theme === 'motorcycle', put = (geo, list, tint) => { const m = new T.InstancedMesh(geo, MAT.grass, list.length); list.forEach(([x, z, s, a], i) => { m.setMatrixAt(i, m4.compose(v3.set(x, L.terrain.height(x, z), z), qt.setFromAxisAngle(UP, a), s3.setScalar(s))); m.setColorAt(i, new T.Color(tint).multiplyScalar(0.85 + (a % 1) * 0.3)); }); m.receiveShadow = true; this.plants.add(m); };
    put(TUFT, spots, dry ? '#ffd58a' : '#ffffff'); if (!dry) for (const [i, c] of (bp.theme === 'japan' ? ['#f4b3c0', '#ffffff'] : ['#f7e3a1', '#a9b6ee', '#f0a0a0']).entries()) put(GEO['fl' + c] ||= FLOWER(c), spots.filter((_, k) => k % 14 === i * 3).map(([x, z, s, a]) => [x + 0.3, z + 0.3, s, a]), '#ffffff');
  }
  // Buildings that have been reached, and a building site for the next one.
  stand() {
    for (const [, g] of this.objects) free(g); this.objects.clear(); this.things.clear(); this.ticks = []; const next = this.L.objects.filter(o => !this.shown(o)).sort((a, b) => a.stage - b.stage)[0]; this.next = next || null;
    const parts = new T.Group(); for (const o of this.L.objects) { if (!this.shown(o)) continue; const g = this.make(o); (this.lite ? parts : this.things).add(g); if (!this.lite) { this.objects.set(o.id, g); if (g.userData.live) this.ticks.push(g.userData.tick); } }
    if (this.lite) { const m = bake(parts); free(parts); this.things.add(m); } else if (next && !FLOATS.has(next.asset)) { const g = scaffold(next.r); g.position.set(next.x, this.y(next), next.z); g.rotation.y = next.rot; g.userData.id = 'site'; g.userData.asset = next.asset; this.things.add(g); this.site = g; }
    this.lamps(this.night);
  }
  make(o) { const g = buildAsset(o.asset, o.spec), s = (this.world.type === 'room' ? 2.1 : 1) * (o.scale || 1); g.position.set(o.x, this.y(o), o.z); g.rotation.y = o.rot; g.scale.setScalar(s); g.userData.id = o.id; g.userData.asset = o.asset; g.userData.item = o; if (FLOATS.has(o.asset) && (this.world.coast || this.world.type === 'reef')) { const y = g.position.y, tick = g.userData.tick; g.userData.live = true; g.userData.tick = t => { tick(t); g.position.y = y + Math.sin(t * 1.1 + o.x) * 0.07; g.rotation.z = Math.sin(t * 0.9 + o.z) * 0.035; }; } return g; }
  populate() { this.wild?.forEach(a => this.group.remove(a)); const r = rng(this.bp.seed + 3); this.wild = this.L.homes.filter(h => h.stage <= this.progress + 0.001).slice(0, this.quality ? 6 : 2).map(h => herd(h.kind, h, this.world, r)).filter(Boolean); this.wild.forEach(a => { a.traverse(o => { if (o.isMesh) o.castShadow = this.quality > 0; }); this.group.add(a); }); }
  // Returns the names of what just appeared, so the interface can say so.
  setProgress(p, { animate = true } = {}) {
    p = clamp(p); const old = this.progress; if (Math.abs(p - old) < 1e-6) return []; const had = new Set(this.objects.keys()); this.progress = p; const fresh = this.L.objects.filter(o => o.stage <= p + 1e-9 && o.stage > old + 1e-9); this.stand(); this.plant(); if (!this.lite) this.populate();
    if (animate) for (const o of fresh) { const g = this.objects.get(o.id); if (g && !had.has(o.id)) { g.userData.born = 0; g.userData.size = g.scale.x; g.scale.setScalar(0.001); } } return fresh.map(o => ({ id: o.id, asset: o.asset, label: o.label || BUILDINGS[o.asset] || 'Custom build' }));
  }
  setBlueprint(bp) { this.bp = bp; const g = this.group; g.children.slice().forEach(c => { g.remove(c); if (c !== this.plants) free(c); }); this.L = layout(bp); this.world = this.space(); this.water = this.walls = null; this.wild = null; this.build(); }
  lamps(n) { this.night = n; for (const [, g] of this.objects) g.userData.lamp?.(n); }
  tick(t, dt) {
    for (const f of this.ticks) f(t, dt); if (this.wild) for (const a of this.wild) a.userData.tick(t, dt); for (const [, g] of this.objects) if (g.userData.born !== undefined) { const k = g.userData.born += dt * 1.5, s = g.userData.size; if (k >= 1) { g.scale.setScalar(s); delete g.userData.born; } else g.scale.set(s * (1 - (1 - k) ** 3), s * (1 + Math.sin(k * 9) * 0.18 * (1 - k)) * Math.min(1, k * 1.7), s * (1 - (1 - k) ** 3)); }
  }
  dispose() { this.plants.children.forEach(m => m.dispose?.()); this.group.removeFromParent(); free(this.things); this.ground.geometry.dispose(); this.water?.geometry.dispose(); }
}
for (const k of [TUFT]) k.userData.keep = true;

function roomWalls() {
  const b = [], g = new T.Group(), n = 14, a0 = Math.PI * 1.08, a1 = Math.PI * 1.92, rr = 14.2, h = 8; for (let i = 0; i < n; i++) { const a = lerp(a0, a1, (i + 0.5) / n), w = rr * (a1 - a0) / n + 0.1, x = Math.cos(a) * rr, z = Math.sin(a) * rr, r = -a - Math.PI / 2, win = i === 3 || i === 10; if (win) b.push(box(w, 2.2, 0.3, ['#3a2f4a', '#4a3d5e'], [x, 1.1, z], [0, r, 0]), box(w, 1.8, 0.3, '#54466a', [x, 7.1, z], [0, r, 0]), box(0.12, 4, 0.2, DARK, [x, 4.2, z], [0, r, 0]), box(w, 0.12, 0.2, DARK, [x, 4.2, z], [0, r, 0])); else b.push(box(w, h, 0.3, ['#3a2f4a', '#5b4c72'], [x, h / 2, z], [0, r, 0])); b.push(box(w, 0.35, 0.4, WALL.wood, [x, 0.18, z], [0, r, 0])); if (i === 6 || i === 7) { const q = 0.975; b.push(box(1.7, 2.2, 0.08, DARK, [x * q, 4.6, z * q], [0, r, 0]), box(1.5, 2, 0.1, PAL[i === 6 ? 'sunset' : 'teal'], [x * q, 4.6, z * q], [0, r, 0])); } }
  b.push(cyl(5.4, 5.4, 0.08, 24, ['#7a5a96', '#8d6ea3'], [0, 0.05, 1]), cyl(4.6, 4.6, 0.1, 24, ['#4b3558', '#5d4470'], [0, 0.05, 1])); g.add(mesh(b, MAT.solid)); const s = new T.Mesh(merge([0, 1, 2].map(i => part(G.box(2.4, 0.08, 0.08), ['#7ad0ff', '#c48bff', '#ff8fa8'][i], [(i - 1) * 4, 6.8 - Math.abs(i - 1) * 0.3, -13.1 + Math.abs(i - 1) * 0.95], [0, -(i - 1) * 0.3, 0]))), new T.MeshBasicMaterial({ vertexColors: true })); g.add(s); return g;
}
