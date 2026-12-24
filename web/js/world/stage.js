// The small 3D table a lesson is played on. It shows up to six plots and animates between heights.

import { T, U, G, part, merge, mesh, solid, halo, clamp, lerp, rng, paletteAt } from './gfx.js';
import { TREE_GEO } from './props.js';
import { COMPANION } from './fauna.js';

const W = 9, TAU = Math.PI * 2;
const wood = ['#6b4a35', '#c1946b'], roof = '#a8452c';
const blade = i => part(G.box(0.34, 1.5, 0.05), ['#e9dcc0', '#fff6e2'], [Math.sin(i * TAU / 4) * 0.85, Math.cos(i * TAU / 4) * 0.85, 0], [0, 0, -i * TAU / 4]);
// Every model stands on y = 0 and is about 3 units tall.
const MAKE = {
  pine: () => [part(TREE_GEO.pine, ['#4a3428', '#4f9070'], [0, 0, 0], [0, 0, 0], 0.6)],
  boat: () => [part(G.box(2, 0.6, 0.9), wood, [0, 0.5, 0], [0, 0, 0], 1, 0.12), part(G.cone(0.5, 0.8, 4), wood, [1.25, 0.55, 0], [0, 0, -1.571]), part(G.cyl(0.05, 0.07, 2.6, 5), '#6d4c38', [0, 1.9, 0]), part(G.cone(0.95, 2, 3), ['#fff3da', '#f3dcb0'], [0.42, 2, 0], [0, 0.5, 0], [0.8, 1, 0.12])],
  mill: () => [part(G.cyl(0.55, 0.95, 2.1, 8), ['#b9a88c', '#efe3cc'], [0, 1.05, 0]), part(G.cone(0.78, 0.9, 8), roof, [0, 2.5, 0]), part(G.box(0.4, 0.7, 0.1), '#5a3f30', [0, 0.35, 0.9])],
  hut: () => [part(G.box(1.8, 1.2, 1.4), wood, [0, 0.6, 0], [0, 0, 0], 1, 0.05), part(G.cone(1.55, 1.1, 4), ['#8e3a26', '#c65a3a'], [0, 1.72, 0], [0, TAU / 8, 0]), part(G.box(0.4, 0.75, 0.1), '#4a3428', [0, 0.38, 0.72]), part(G.box(0.3, 0.3, 0.1), '#ffd98a', [0.58, 0.75, 0.72]), part(G.box(0.26, 0.7, 0.26), '#7b7f85', [0.6, 2, -0.2])],
  stall: () => [...[-0.8, 0.8].map(x => part(G.cyl(0.05, 0.06, 2, 5), wood, [x, 1, 0.4])), part(G.box(1.9, 0.6, 0.8), wood, [0, 0.4, 0]), ...[0, 1, 2, 3, 4].map(i => part(G.box(0.4, 0.08, 1.3), i % 2 ? '#fff3da' : roof, [-0.8 + i * 0.4, 2.02, 0.1], [0.28, 0, 0]))],
  jar: () => [part(G.cyl(0.78, 0.66, 1.5, 9), ['#7fb2b5', '#b9dcd6'], [0, 0.75, 0]), part(G.cyl(0.5, 0.74, 0.3, 9), '#b9dcd6', [0, 1.65, 0]), part(G.cyl(0.56, 0.56, 0.25, 9), wood, [0, 1.9, 0])],
  chest: () => [part(G.box(1.7, 0.9, 1.1), wood, [0, 0.45, 0], [0, 0, 0], 1, 0.04), part(G.cyl(0.55, 0.55, 1.7, 8), ['#7a5640', '#c79a68'], [0, 0.95, 0], [0, 0, 1.571]), ...[-0.55, 0.55].map(x => part(G.box(0.14, 1, 1.16), '#e6b34d', [x, 0.52, 0])), part(G.box(0.3, 0.36, 0.1), '#e6b34d', [0, 0.8, 0.6])],
  boulder: () => [part(G.ball(1.15, 1), ['#5b5560', '#a59da0'], [0, 0.95, 0], [0, 0, 0], [1.05, 0.95, 1], 0.4)],
  flag: () => [part(G.cyl(0.06, 0.09, 3, 6), wood, [-0.4, 1.5, 0]), part(G.box(1.3, 0.75, 0.06), ['#d2683f', '#eb9a45'], [0.28, 2.55, 0], [0, 0, 0], 1, 0.05)],
  lamp: () => [part(G.cyl(0.5, 0.6, 0.18, 8), '#3d4a52', [0, 0.1, 0]), part(G.cyl(0.42, 0.42, 1.1, 8), ['#ffd98a', '#fff1c4'], [0, 0.75, 0]), part(G.cone(0.6, 0.5, 8), '#3d4a52', [0, 1.55, 0]), part(G.ring(0.3, 0.05, 5, 12), '#3d4a52', [0, 2, 0])],
  well: () => [part(G.cyl(1, 1.05, 0.9, 10), ['#6d727a', '#b3b1ab'], [0, 0.45, 0], [0, 0, 0], 1, 0.06), part(G.cyl(0.78, 0.78, 0.06, 10), '#4aa0b0', [0, 0.92, 0]), ...[-0.85, 0.85].map(x => part(G.cyl(0.07, 0.08, 1.9, 5), wood, [x, 1.4, 0])), part(G.cone(1.35, 0.8, 4), ['#8e3a26', '#c65a3a'], [0, 2.6, 0], [0, TAU / 8, 0])],
  tulip: () => [part(G.cyl(0.05, 0.07, 1.7, 5), '#4f8a4f', [0, 0.85, 0]), ...[-1, 1].map(s => part(G.cone(0.2, 1.1, 4), ['#3f7a4c', '#7db86a'], [s * 0.3, 0.6, 0], [0, 0, -s * 0.5], [1, 1, 0.4])), ...[0, 1, 2, 3, 4].map(i => part(G.cone(0.3, 1.1, 4), i % 2 ? '#fff3da' : ['#a8324a', '#e2607a'], [Math.cos(i * TAU / 5) * 0.24, 2, Math.sin(i * TAU / 5) * 0.24]))],
  bridge: () => [...[-0.9, 0.9].map(x => part(G.box(0.3, 1.5, 0.9), ['#6d727a', '#b3b1ab'], [x, 0.75, 0], [0, 0, 0], 1, 0.06)), ...[-2, -1, 0, 1, 2].map(i => part(G.box(0.46, 0.14, 1), i % 2 ? '#c1946b' : '#a87a54', [i * 0.48, 1.55 + 0.12 * (2 - Math.abs(i)), 0]))],
};
const COIN = part(G.cyl(0.62, 0.62, 0.17, 12), ['#c98a2e', '#ffd672']);

export function createStage(host, pet, calm) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); host.append(r.domElement);
  r.domElement.setAttribute('aria-hidden', 'true'); r.shadowMap.enabled = true;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-W / 2, W / 2, 4, -1, 0.1, 60), p = paletteAt(17); scene.fog = new T.Fog('#fff', 1, 2);
  U.uFog.value.set(0, 0); U.uHaze.value = 0; U.uRim.value.set('#ffd9a0').multiplyScalar(0.6); U.uWind.value = calm ? 0.25 : 1;
  const mat = solid(), hemi = new T.HemisphereLight('#dfe8f4', '#7a6a58', 2.1), sun = new T.DirectionalLight(p.sun, 2.9); sun.position.set(-5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(hemi, sun);
  // The table: a slab of meadow with a ridge behind it.
  const rr = rng(9);
  scene.add(mesh([part(G.box(15, 1.6, 4.4), ['#6b4f3c', '#8a6a4c'], [0, -0.98, 0], [0, 0, 0], 1, 0.1), part(G.box(15, 0.22, 4.5), ['#6f9a58', '#8fb865'], [0, -0.1, 0], [0, 0, 0], 1, 0.05)], mat));
  const ridge = new T.Mesh(merge([0, 1, 2, 3, 4, 5, 6].map(i => part(G.cone(1.9 + rr() * 1.2, 1.5 + rr() * 1.5, 5), ['#3f6b62', '#7fa79a'], [-6 + i * 2, 0.4, -6 - rr() * 2], [0, rr() * 3, 0], 1, 0.3))), mat); scene.add(ridge);
  const friend = COMPANION[pet]?.(); let hop = 0; if (friend) { friend.position.set(-3.9, 0.02, 1.55); friend.rotation.y = 0.7; friend.scale.multiplyScalar(0.8); scene.add(friend); }
  const cloud = mesh([[0, 0, 1], [0.8, -0.1, 0.7], [-0.8, -0.05, 0.75], [0.2, 0.35, 0.7]].map(([x, y, s]) => part(G.ball(0.8, 1), ['#4b5663', '#8b97a3'], [x, y, 0], [0, x, 0], s, 0.2)), mat, false); cloud.visible = false; scene.add(cloud);
  const rain = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#cfe3ee', transparent: true, opacity: 0.75, fog: false })); { const v = []; for (let i = 0; i < 26; i++) { const x = (rr() - 0.5) * 2, y = rr() * 3, z = (rr() - 0.5); v.push(x, y, z, x - 0.08, y + 0.35, z); } rain.geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3)); } rain.visible = false; scene.add(rain);
  const sparks = Array.from({ length: 18 }, () => { const s = halo('#ffd27a', 0.3, 0); scene.add(s); return { s, l: 0, v: new T.Vector3() }; });

  const geos = {}; let items = [], storm = null, raf = 0, prev = 0, t = 0, dead = false;
  const xAt = (i, n) => (i - (n - 1) / 2) * W / n;
  function build(kind) {
    const g = new T.Group();
    if (kind === 'coins') { g.add(...Array.from({ length: 14 }, (_, i) => { const m = new T.Mesh(COIN, mat); m.castShadow = m.receiveShadow = true; m.position.set(Math.sin(i * 2.4) * 0.05, 0.1 + i * 0.19, Math.cos(i * 1.7) * 0.05); m.rotation.y = i; return m; })); return g; }
    geos[kind] ||= merge(MAKE[kind]()); const m = new T.Mesh(geos[kind], mat); m.castShadow = m.receiveShadow = true; g.add(m);
    if (kind === 'mill') { const b = mesh([0, 1, 2, 3].map(blade), mat); b.position.set(0, 2.2, 0.85); g.add(b); g.userData.spin = b; }
    if (kind === 'lamp') { const h = halo('#ffc46a', 2.6, 0.5); h.position.y = 0.8; g.add(h); }
    return g;
  }
  function pose(it) {
    const k = it.fit, v = it.v;
    if (it.kind === 'coins') { const n = v < 0.004 ? 0 : clamp(Math.round(v * 14), 1, 14); it.o.children.forEach((c, i) => { c.visible = i < n; }); it.o.scale.setScalar(k * 1.1 * (1 + it.pop * 0.06)); }
    else { const s = v < 0.004 ? 0.0001 : k * (0.3 + 0.78 * v) * (1 + it.pop * 0.08); it.o.scale.set(s, s, s); }
  }
  // plots: [kind, label, height 0..1, text]. Matching kinds grow or shrink, the rest are swapped.
  function set(plots) {
    const n = plots.length, same = n === items.length;
    if (!same) { items.forEach(i => scene.remove(i.o)); items = []; }
    plots.forEach(([kind, , v], i) => {
      v = clamp(Number.isFinite(v) ? v : 0, 0, 1.05); let it = items[i];
      if (!it || it.kind !== kind) { if (it) scene.remove(it.o); it = items[i] = { kind, o: build(kind), v: same || calm ? v : v * 0.6, to: v, fit: n > 4 ? 0.62 : n > 3 ? 0.78 : n > 2 ? 0.94 : 1.1, pop: 1, shake: 0 }; it.o.position.x = xAt(i, n); scene.add(it.o); }
      else if (Math.abs(it.to - v) > 0.003) { it.pop = 1; if (v > it.to) hop = 1; }
      it.to = v; if (calm) it.v = v; pose(it);
    });
  }
  function fx([kind, i]) {
    const x = items[i]?.o.position.x ?? 0;
    if (kind === 'storm') { storm = { i, t: 0, x }; cloud.visible = rain.visible = true; }
    if (kind === 'spark') sparks.forEach((p, k) => { p.l = 1; p.s.position.set(x, 1.4, 0.6); const a = k / sparks.length * TAU; p.v.set(Math.cos(a) * 1.6, 1.8 + (k % 3), Math.sin(a) * 0.6); });
  }
  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); const H = W * h / w; cam.left = -W / 2; cam.right = W / 2; cam.top = H * 0.8; cam.bottom = -H * 0.2; cam.position.set(0, 3.4, 12); cam.lookAt(0, 0.4, 0); cam.updateProjectionMatrix(); }
  function step(dt) {
    t += dt; U.uTime.value = t;
    for (const it of items) { it.v = lerp(it.v, it.to, 1 - Math.exp(-dt * 7)); it.pop = Math.max(0, it.pop - dt * 2.6); it.shake = Math.max(0, it.shake - dt); it.o.rotation.z = Math.sin(t * 24) * 0.06 * it.shake; if (it.o.userData.spin) it.o.userData.spin.rotation.z = calm ? 0.4 : t * 0.7; pose(it); }
    if (storm) { storm.t += dt; const k = storm.t / 2.1; cloud.position.set(storm.x + (1 - clamp(k * 4)) * -3, 3.9, 0.3); rain.position.set(storm.x, 0.2 - (t * 6) % 0.7, 0.5); rain.visible = k > 0.22 && k < 0.85; if (k > 0.25 && k < 0.8 && items[storm.i]) items[storm.i].shake = 0.5; cloud.scale.setScalar(k > 0.85 ? Math.max(0.01, 1 - (k - 0.85) * 6) : 1); if (k > 1) { storm = null; cloud.visible = rain.visible = false; } }
    sparks.forEach(q => { if (q.l > 0) { q.l -= dt; q.v.y -= dt * 3; q.s.position.addScaledVector(q.v, dt); q.s.material.opacity = Math.max(0, q.l); q.s.scale.setScalar(0.2 + q.l * 0.4); } });
    if (friend) { hop = Math.max(0, hop - dt * 1.8); friend.position.y = 0.02 + Math.sin(hop * Math.PI) * 0.5; friend.userData.tick(t, dt, 0); }
    r.render(scene, cam);
  }
  function frame(ms) { if (dead) return; raf = requestAnimationFrame(frame); step(Math.min(0.05, (ms - prev) / 1000 || 0)); prev = ms; }
  const ro = new ResizeObserver(resize); ro.observe(host); resize(); raf = requestAnimationFrame(frame);
  return { set, fx, dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); Object.values(geos).forEach(g => g.dispose()); scene.traverse(o => { if (o.isMesh && o.geometry !== COIN) o.geometry.dispose(); }); r.dispose(); r.forceContextLoss(); r.domElement.remove(); } };
}
