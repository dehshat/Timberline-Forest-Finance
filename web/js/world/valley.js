// The playable valley. It reads the app state, draws it, and reports what the player does.
// It never changes the ledger: every action goes back through the callbacks.

import { T, U, solid, halo, soft, paletteAt, clamp, lerp, smooth, rng, glowMat } from './gfx.js';
import { heightAt, standAt, onDeck, trailDist, inLake, regionAt, wallAt, keepIn, canStand, placeAt, frontOf, route as pathTo, stonePlaces, buildGround, buildWater, buildSky, CAMP, LAKE, BEACONS, GATES, SPINE, BOUNDS, POST, PLACES, STANDS, SEA } from './land.js';
import { flocks, wingFlocks, KIND_BY_REGION, beacon, camp, cloudBank, goalCairn, skyLanterns, wantLantern, post, trailFlags } from './props.js';
import { ranger, ANIMAL, COMPANION, turn } from './fauna.js';
import * as built from './places.js';
import { beacons, campLevel, learned, residents, seedsLeft, silasFor, treeSize } from '../game.js';
import { haze } from '../money.js';
import { BEACON_NAME, SPECIES } from '../rules.js';
import { LESSONS, TOPICS } from '../lessons.js';
import { SETS, SET_AT, openAt, progress } from '../wide.js';
import { STALL } from '../tricks.js';
import { DESK } from '../counters.js';
import { SHELF } from '../papers.js';
import { dayOf } from '../util.js';

const HOME = { hare: [9, 3], fox: [-16, 5], deer: [15, -7], owl: [-17, -9], otter: [2.2, -37], heron: [7.4, -49.5], goat: [-11, -80], eagle: [6, -78], bear: [18, -69], leopard: [-10, -105] };
const SPAN = [[36, -15], [-24, -52], [-65, -84], [-97, -110]];
const GROUPS = { fair: STALL, harbour: DESK, archive: SHELF }, KIND = { fair: 'trick', harbour: 'counter', archive: 'paper' }, WORD = { fair: 'Look at an offer', harbour: 'Take the counter', archive: 'Read a paper' };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const V3 = (x, y, z) => new T.Vector3(x, y, z);

export function createValley(host, stick, cb) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  host.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(); scene.fog = new T.Fog('#ffffff', 1, 100);
  const cam = new T.PerspectiveCamera(52, 1, 0.3, 700);
  const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight();
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 130 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(hemi, sun, sun.target);

  /* ---------- fixed scenery ---------- */
  const ground = buildGround(), water = buildWater(), sky = buildSky(), F = flocks();
  scene.add(ground.mesh, water.group, sky.group);
  for (const f of [...Object.values(F.trees), ...Object.values(F.wild).flat(), F.snag, F.rock, F.bush, F.grass, ...F.flowers]) scene.add(f.m);
  const clear = (x, z, m = 0) => !inLake(x, z, 1.6 + m) && Math.hypot(x - CAMP.x, z - CAMP.z) > 9 + m && Math.hypot(x - POST.x, z - POST.z) > 4 + m && BEACONS.every(b => Math.hypot(x - b.x, z - b.z) > 4 + m);
  (function dress() {
    const r = rng(77), wild = (kind, x, y, z, s, a) => F.wild[kind][z > -2 ? 0 : z > -58 ? 1 : 2].add(x, y, z, s, a);
    for (let i = 0; i < 1900; i++) {
      const side = r() < 0.5 ? -1 : 1, x = side * (25 + Math.pow(r(), 1.4) * 34), z = 62 - r() * 190, y = heightAt(x, z), w = wallAt(x, z), t = trailDist(x, z);
      if (t < 5 || inLake(x, z, 4) || y > 31 || z < -124 || (Math.abs(z - LAKE.z) < 5 && x > 26) || r() < smooth(16, 31, y) * 0.8 || (w < 1.5 && r() < 0.7)) continue;
      wild(y > 12 || r() < 0.35 ? 'spruce' : 'pine', x, y - 0.25, z, 0.9 + r() * 0.95, r() * 6.3);
    }
    const inside = () => [(r() - 0.5) * 58, 40 - r() * 156];
    for (let i = 0; i < 48; i++) { const [x, z] = inside(); if (clear(x, z, 1) && trailDist(x, z) > 2.5) F.snag.add(x, heightAt(x, z) - 0.1, z, 0.8 + r() * 0.6, r() * 6, (r() - 0.5) * 0.2); }
    for (let i = 0; i < 230; i++) { const [x, z] = inside(); if (clear(x, z) && trailDist(x, z) > 2) F.rock.add(x, heightAt(x, z) - 0.12, z, 0.3 + r() * r() * (trailDist(x, z) < 6 ? 0.7 : z < -60 ? 2.6 : 1.5), r() * 6, r() * 0.5); }
    for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = LAKE.r + r() * 1.6, x = LAKE.x + Math.cos(a) * d, z = LAKE.z + Math.sin(a) * d / 0.92; F.rock.add(x, heightAt(x, z) - 0.1, z, 0.35 + r() * 0.8, r() * 6); }
    for (let i = 0; i < 150; i++) { const s = r() < 0.5 ? -1 : 1, x = s * (9 + r() * 21), z = 40 - r() * 125; if (clear(x, z) && trailDist(x, z) > 2.4) F.bush.add(x, heightAt(x, z) - 0.05, z, 0.8 + r() * 0.9, r() * 6); }
    // A few trees that made it through the fire, off the trail and near the edges.
    for (let i = 0; i < 90; i++) { const s = r() < 0.5 ? -1 : 1, x = s * (14 + r() * 14), z = 38 - r() * 118; if (clear(x, z, 1) && trailDist(x, z) > 5) wild(z < -58 ? 'spruce' : 'pine', x, heightAt(x, z) - 0.15, z, 0.75 + r() * 0.6, r() * 6); }
    for (let i = 0; i < 6400; i++) { const [x, z] = inside(); if (z < -98 || !clear(x, z, -3) || trailDist(x, z) < 1.4) continue; F.grass.add(x, heightAt(x, z) - 0.03, z, 0.55 + r() * 0.75, r() * 6); }
    for (let i = 0; i < 1100; i++) { const [x, z] = inside(); if (z < -92 || !clear(x, z) || trailDist(x, z) < 1.6) continue; F.flowers[i % 4].add(x, heightAt(x, z), z, 0.0001, r() * 6); }
  })();
  for (const f of Object.values(F.wild).flat()) { f.m.computeBoundingSphere(); f.m.frustumCulled = true; }
  // The far places get their own trees and grass. Each set is drawn only while it's in view.
  const wings = Object.entries(PLACES).map(([k, p], n) => {
    const w = wingFlocks(), W = w.F, r = rng(300 + n), stands = Object.keys(STANDS[k]).map(id => frontOf(k, id)), far = (x, z, d) => stands.every(q => Math.hypot(q.x - x, q.z - z) > d) && Math.hypot(x - p.x, z - p.z) > (k === 'harbour' ? 0 : 5.5);
    const at = d => { const a = r() * 6.283, m = Math.sqrt(r()) * d; return [p.x + Math.cos(a) * m, p.z + Math.sin(a) * m]; }, dry = (x, z) => heightAt(x, z) > SEA + 1, main = (x, z) => Math.abs(x) < 31 && z < 45;
    for (let i = 0; i < 1500; i++) {
      const [x, z] = at(56), wall = wallAt(x, z); if (wall < 2.4 || main(x, z) || !dry(x, z) || trailDist(x, z) < 6) continue;
      const kind = k === 'archive' ? (r() < 0.55 ? 'birch' : 'spruce') : k === 'fair' ? (r() < 0.75 ? 'pine' : 'birch') : r() < 0.8 ? 'pine' : 'spruce'; W[kind].add(x, heightAt(x, z) - 0.25, z, 0.8 + r() * 0.9, r() * 6.3);
    }
    for (let i = 0; i < 260; i++) { const [x, z] = at(p.r + 8); if (main(x, z) || trailDist(x, z) < 3.4 || !far(x, z, 4) || (k === 'archive' && Math.hypot(x - p.x - 19, z - p.z) < 10)) continue; const rim = Math.hypot(x - p.x, z - p.z) > p.r * 0.72; if (i % 2 && (rim || k === 'harbour')) W.rock.add(x, heightAt(x, z) - 0.12, z, 0.3 + r() * r() * (rim ? 1.9 : 0.6), r() * 6, r() * 0.5); else if (rim && dry(x, z) && z < 82) W.bush.add(x, heightAt(x, z) - 0.05, z, 0.7 + r() * 0.8, r() * 6); }
    for (let i = 0; i < 3400; i++) { const [x, z] = at(p.r + 14); if (main(x, z) || wallAt(x, z) > 7 || trailDist(x, z) < 1.7 || !far(x, z, 1.5) || heightAt(x, z) < -1.05) continue; const g = W.grass.add(x, heightAt(x, z) - 0.03, z, 0.5 + r() * 0.8, r() * 6); if (g >= 0) W.grass.m.setColorAt(g, new T.Color('#ffe9b0').lerp(new T.Color(k === 'archive' ? '#d9a860' : '#a9c274'), r() * 0.8)); }
    w.seal(); scene.add(...w.all.map(f => f.m)); return { k, p, w };
  });
  const grassBase = F.grass.items.map(i => i.s), cGreen = new T.Color('#86bb62'), cDry = new T.Color('#ffe9b0'), tint = new T.Color();
  function greenGrass() {
    F.grass.items.forEach((g, i) => { const l = ground.lifeAt(g.x, g.z); F.grass.set(i, grassBase[i] * (0.75 + l * 0.65)); F.grass.m.setColorAt(i, tint.copy(cDry).lerp(cGreen, l)); });
    if (F.grass.m.instanceColor) F.grass.m.instanceColor.needsUpdate = true;
    F.flowers.forEach(f => f.items.forEach((g, i) => f.set(i, ground.lifeAt(g.x, g.z) > 0.32 ? 0.9 : 0)));
  }

  const beaconObj = BEACONS.map(b => { const o = beacon(); o.position.set(b.x, heightAt(b.x, b.z), b.z); scene.add(o); return o; });
  const base = camp(); base.group.position.set(CAMP.x, heightAt(CAMP.x, CAMP.z), CAMP.z); scene.add(base.group);
  const clouds = GATES.map(z => { const c = cloudBank(z, heightAt); scene.add(c.mesh); return c; });
  const fireLight = new T.PointLight('#ff9a4a', 0, 20, 1.6); fireLight.position.set(CAMP.x, heightAt(CAMP.x, CAMP.z) + 1.6, CAMP.z - 2.4); scene.add(fireLight);

  const spots3 = Object.fromEntries(Object.keys(PLACES).map(k => { const o = built[k](); scene.add(o.group); return [k, o]; })), rocks = built.stones(stonePlaces()); scene.add(rocks.group);
  const gulls = new T.Group(); for (let i = 0; i < 6; i++) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -0.7, 0.16, 0.3, -0.07, 0, 0.3, 0, 0, 0, 0.07, 0, 0.3, 0.7, 0.16, 0.3], 3)); gulls.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: '#f4efe4', side: T.DoubleSide, fog: false }))); } scene.add(gulls);
  const FIXED = [...BEACONS.map(b => [b.x, b.z, 2.2]), [POST.x, POST.z, 2], ...Object.values(spots3).flatMap(o => o.colliders), ...stonePlaces().map(p => [p.x, p.z, 0.75])];
  const shop = post(); shop.position.set(POST.x, heightAt(POST.x, POST.z), POST.z); shop.rotation.y = 0.35; scene.add(shop);
  const silas = built.silasCart(), stand = [0, 0, 0], aloft = skyLanterns(heightAt); let silasKey = '', silasDue = false, rising = null; scene.add(silas, aloft.group); FIXED.push(stand);
  // Flag places: evenly spaced along the trail from camp to the summit, on alternating sides.
  const flagAt = (() => {
    const seg = SPINE.slice(1).map(([x, z], i, a) => (i ? Math.hypot(x - a[i - 1][0], z - a[i - 1][1]) : 0)), total = seg.reduce((a, b) => a + b), n = LESSONS.length;
    return LESSONS.map((_, i) => { let d = 9 + (total - 12) * i / (n - 1), k = 1; while (k < seg.length - 1 && d > seg[k]) d -= seg[k++]; const [x0, z0] = SPINE[k], [x1, z1] = SPINE[k + 1], t = d / seg[k], s = i % 2 ? 1.5 : -1.5, x = lerp(x0, x1, t) - (z1 - z0) / seg[k] * s, z = lerp(z0, z1, t) + (x1 - x0) / seg[k] * s; return { x, y: heightAt(x, z) - 0.1, z }; }).map(p => { const b = BEACONS.find(b => Math.hypot(p.x - b.x, p.z - b.z) < 3); if (b) { p.x = b.x + 3.4; p.y = heightAt(p.x, p.z) - 0.1; } return p; });
  })();
  const flags = trailFlags(flagAt); scene.add(...flags.meshes);

  // Motes by day, fireflies by night, always around the player.
  const N = 90, mp = new Float32Array(N * 3), mr = rng(5), seeds = Array.from({ length: N }, () => [mr() * 34 - 17, mr() * 6, mr() * 34 - 17, mr() * 9]);
  const motes = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(mp, 3)), new T.PointsMaterial({ map: soft(), size: 0.22, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, opacity: 0.6 }));
  motes.frustumCulled = false; scene.add(motes);
  const birds = new T.Group();
  for (let i = 0; i < 7; i++) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -1.1, 0.25, 0.5, -0.1, 0, 0.45, 0, 0, 0, 0.1, 0, 0.45, 1.1, 0.25, 0.5], 3)); birds.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: '#33424c', side: T.DoubleSide, fog: false }))); }
  scene.add(birds);

  /* ---------- player and companion ---------- */
  const me = ranger(); scene.add(me);
  const pos = V3(CAMP.x + 0.6, 0, CAMP.z + 5.2); let vel = 0, heading = Math.PI; me.rotation.y = Math.PI;
  let pal = null, palKind = '', petV = 0, petPos = V3(pos.x + 1.2, 0, pos.z + 0.6);
  let S = null, today = dayOf(), animals = [], lanterns = [], cairns = [], marker = null, treeRef = null;
  const treeShown = [];

  /* ---------- sync with the app state ---------- */
  // Where Silas stops today: beside the trail, somewhere in the open part of the valley.
  function silasPlace(e) {
    const r = rng(e.seed), [a, b] = e.region ? SPAN[e.region] : [4, -13], things = [...S.trees, ...Object.values(F.wild).flat().flatMap(f => f.items)];
    const open = (x, z) => things.every(t => (Math.abs(t.x - x - 0.8) > 2.6 || t.z < z - 2 || t.z > z + 5.5));
    for (const strict of [1, 0])
      for (let k = 0; k < 40; k++) {
        const z = lerp(a, b, 0.2 + r() * 0.6);
        let sx = 0; for (let j = 0; j < SPINE.length - 1; j++) if (z <= SPINE[j][1] && z >= SPINE[j + 1][1]) sx = lerp(SPINE[j][0], SPINE[j + 1][0], (SPINE[j][1] - z) / (SPINE[j][1] - SPINE[j + 1][1]));
        const x = clamp(sx + (r() < 0.5 ? -1 : 1) * (3.2 + r() * 2.5), -24, 24);
        if (clear(x, z, 1.6) && (!strict || open(x, z))) return { x, z };
      }
      return { x: SPINE[4][0], z: (a + b) / 2 };
  }
  function setTreeSize(t, s) { F.trees[t.k].set(t.i, s * t.v); }
  function buildTrees() {
    Object.values(F.trees).forEach(f => f.clear()); ground.clear(); treeShown.length = 0;
    for (const t of S.trees) addTree(t, treeSize(t, today));
    greenGrass();
  }
  function addTree(t, size) {
    const h = rng(Math.round(t.x * 91 + t.z * 57)), v = 0.82 + h() * 0.36;
    const i = F.trees[t.k].add(t.x, heightAt(t.x, t.z) - 0.08, t.z, size * v, h() * 6.3);
    treeShown.push({ k: t.k, i, v, s: size, to: treeSize(t, today) });
    ground.enliven(t.x, t.z, 0.6 + 0.6 * size);
  }
  function refresh(state, now = Date.now()) {
    S = state; today = dayOf(now);
    if (treeRef !== S || S.trees.length < treeShown.length) { treeRef = S; buildTrees(); }
    else if (S.trees.length > treeShown.length) { for (const t of S.trees.slice(treeShown.length)) addTree(t, 0.02); greenGrass(); }
    S.trees.forEach((t, i) => { treeShown[i].to = treeSize(t, today); });
    const bs = beacons(S);
    beaconObj.forEach((b, i) => { b.userData.setReady(bs[i].ready); b.userData.setLit(bs[i].lit); });
    clouds.forEach((c, i) => { const want = S.regions > i + 1; if (want && !c.opened()) c.open(!c.seen); else if (!want && c.opened()) c.close(); c.seen = true; });
    base.setLevel(campLevel(S));
    if (palKind !== S.companion) { if (pal) scene.remove(pal); pal = COMPANION[S.companion](); pal.position.copy(petPos); scene.add(pal); palKind = S.companion; }
    const here = residents(S).map(s => s.id);
    animals = animals.filter(a => here.includes(a.id) || (scene.remove(a.o), false));
    for (const id of here) if (!animals.some(a => a.id === id)) {
      const o = ANIMAL[id](), [x, z] = HOME[id]; o.position.set(x, heightAt(x, z), z); o.rotation.y = Math.random() * 6; scene.add(o);
      const star = halo('#ffd27a', 1.1, 0.8); star.position.y = 2.4; o.add(star); star.scale.setScalar(0.7 / o.scale.x); star.position.y = 1.9 + (id === 'eagle' ? 5.5 : 0);
      animals.push({ id, o, star, home: [x, z], to: null, wait: Math.random() * 4, v: 0 });
    }
    animals.forEach(a => { a.star.visible = S.sightings[a.id]?.last !== today; });
    const e = silasFor(S, today), key = S.createdAt + e.day + e.seed;
    if (silasKey !== key) { silasKey = key; const p = silasPlace(e); silas.position.set(p.x, heightAt(p.x, p.z), p.z); silas.rotation.y = p.x > 0 ? -0.25 : 0.25; stand[0] = p.x; stand[1] = p.z; }
    silasDue = !e.done && S.story.n > 0; silas.visible = S.story.n > 0; stand[2] = silas.visible ? 1.5 : 0; silas.userData.open(silasDue && !tour);
    aloft.set(S.wants.filter(w => w.state === 'passed').length - (rising ? 1 : 0));
    shop.userData.open(!tour && S.learn.day !== today);
    flags.set(learned(S).sort((a, b) => (S.learn.done[a.id].first < S.learn.done[b.id].first ? -1 : 1)).map(l => TOPICS[l.topic].color));
    const waiting = S.wants.filter(w => w.state === 'waiting').length;
    while (lanterns.length < Math.min(6, waiting)) { const l = wantLantern(); scene.add(l); lanterns.push(l); }
    lanterns.forEach((l, i) => { l.visible = i < waiting; });
    const done = S.goals.filter(g => g.doneAt).length;
    while (cairns.length < Math.min(8, done)) { const i = cairns.length, c = goalCairn(['#e07a55', '#f0c060', '#8fc49a', '#7fa9c0'][i % 4]), x = 5 + (i % 4) * 2.4, z = -110 - Math.floor(i / 4) * 2.6; c.position.set(x, heightAt(x, z) - 0.1, z); scene.add(c); cairns.push(c); }
    const P = progress(S); for (const [k, o] of Object.entries(spots3)) { const set = SET_AT[k]; o.lamps ? o.lamps(P[set][0], P[set][1]) : 0; for (const id in o.marks) o.marks[id].visible = !tour && openAt(S, set, id) > 0; }
    rocks.set(S.wide.stones);
    U.uWind.value = S.settings.calm ? 0.25 : 1; motes.visible = !S.settings.calm;
    relight(now); applyDetail(); resize();
  }
  let glow = 0;
  function relight(now = Date.now()) {
    const d = new Date(now), hr = forceHour ?? d.getHours() + d.getMinutes() / 60, hz = S ? haze(S, today) : 0, p = paletteAt(hr, hz);
    scene.fog.color.copy(p.fog); U.uSunFog.value.copy(p.sunFog); U.uRim.value.copy(p.sunFog).multiplyScalar(0.75); U.uHaze.value = hz;
    U.uFog.value.set(0.0048 + hz * 0.012, 0.045);
    hemi.color.copy(p.hs); hemi.groundColor.copy(p.hg); hemi.intensity = p.hi; sun.color.copy(p.sun); sun.intensity = p.sunI * (1 - hz * 0.4);
    const day = clamp((hr - 5) / 15), low = hr > 8 && hr < 16.5 ? 1 : 0.35;
    U.uSunDir.value.set(lerp(0.55, -0.42, day), hr > 20 || hr < 5.4 ? 0.36 : low > 0.5 ? 0.55 : 0.17, -0.85).normalize();
    sun.userData.dir = V3(lerp(0.75, -0.75, day), low > 0.5 ? 1 : 0.62, 0.42).normalize();
    water.uni.uFar.value.copy(p.fog).lerp(p.low, 0.35); sky.apply(p); water.uni.uSky.value.copy(p.mid).lerp(p.low, 0.5); water.uni.uDeep.value.set('#2f7280').multiply(new T.Color().setScalar(0.45).lerp(p.hs, 0.7));
    clouds.forEach(c => c.tint(p)); glow = p.glow; motes.material.color.set(glow > 0.6 ? '#ffe28a' : '#fff3cf'); motes.material.opacity = glow > 0.6 ? 0.95 : 0.4;
  }
  let forceHour = null;

  /* ---------- size and detail ---------- */
  let dprCap = 2, slow = 0, frames = 0, tier = 2, lastDetail = '';
  function applyDetail() {
    const d = S.settings.detail; if (d === lastDetail) return; lastDetail = d;
    tier = d === 'low' ? 0 : 2; setTier();
  }
  function setTier() {
    dprCap = [1, 1.4, 2][tier]; renderer.shadowMap.enabled = tier > 0; sun.castShadow = tier > 0;
    for (const f of [F.grass, ...wings.map(w => w.w.F.grass)]) f.m.count = Math.floor(f.items.length * [0.4, 0.75, 1][tier]);
    scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); resize();
  }
  let pad = 0, lastSize = '';
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, dprCap), k = [w, h, dpr, pad].join(); if (k === lastSize) return; lastSize = k;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h;
    // Shift the picture up so the player stands clear of the bottom panel.
    cam.fov = w > h ? 46 : 54; cam.setViewOffset(w, h, 0, pad ? pad * 0.6 + 38 : 0, w, h); cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(host);

  /* ---------- moving ---------- */
  const input = { x: 0, y: 0 }, keys = new Set(), PITCH = [-0.95, 0.75]; let route = null, routeDone = null, ptr = null, grip = null, yaw = 0, pitch = 0, looked = 9, turned = 0;
  const north = () => (S.regions >= 4 ? BOUNDS.north : GATES[S.regions - 1] + 2.5);
  function pushOut(p) {
    const q = keepIn(p.x, p.z, north()); p.x = q.x; p.z = q.z;
    const ld = Math.hypot(p.x - LAKE.x, (p.z - LAKE.z) * 0.92), R = LAKE.r - 0.6;
    if (ld < R) { const k = R / (ld || 1); p.x = LAKE.x + (p.x - LAKE.x) * k; p.z = LAKE.z + (p.z - LAKE.z) * k; }
    for (const [x, z, r] of [...base.colliders().map(([x, z, r]) => [x + CAMP.x, z + CAMP.z, r]), ...FIXED]) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < r) { p.x = x + dx / d * r; p.z = z + dz / d * r; }
    }
  }
  function goTo(x, z, stop = 0.5, done = null) {
    const pts = pathTo(pos, { x, z }).map((p, i, all) => ({ ...p, r: i === all.length - 1 ? stop : 2 })); route = pts; routeDone = done; route.t = 0;
  }
  const STAND = Object.entries(STANDS).flatMap(([k, o]) => Object.keys(o).map(id => ({ k, id, ...frontOf(k, id) })));
  const nearStand = (x, z, d) => { let best = null, m = d; for (const s of STAND) { const q = Math.hypot(s.x - x, s.z - z); if (q < m) { m = q; best = s; } } return best; };
  let aim = null; // the open ground the ranger was sent to. It counts as a planting spot on arrival.
  function plantSpot(also = []) {
    const ok = (x, z) => canStand(x, z, north()) && !onDeck(x, z) && heightAt(x, z) > SEA + 1 && FIXED.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + 1) && !inLake(x, z, 1.8) && trailDist(x, z) > 1.6 && Math.hypot(x - CAMP.x, z - CAMP.z) > 8.6 && Math.hypot(x - POST.x, z - POST.z) > 4 && BEACONS.every(b => Math.hypot(x - b.x, z - b.z) > 4) && nearStand(x, z, 3.2) === null && [...S.trees, ...also].every(t => Math.hypot(t.x - x, t.z - z) > 2.1);
    if (aim && Math.hypot(aim.x - pos.x, aim.z - pos.z) < 2.6 && ok(aim.x, aim.z)) return { x: aim.x, z: aim.z };
    for (const r of [1.7, 2.6, 3.8]) for (const a of [0, 0.7, -0.7, 1.4, -1.4]) { const x = pos.x + Math.sin(heading + a) * r, z = pos.z + Math.cos(heading + a) * r; if (ok(x, z)) return { x, z }; }
    return null;
  }
  const kindFor = (z, i = 0) => { const k = KIND_BY_REGION[regionAt(z)]; return k[(S.trees.length + i) % k.length]; };
  // Places older progress into the valley without asking for a tap per tree.
  function scatter(n) {
    const r = rng(41 + S.trees.length), out = [];
    for (let i = 0; i < n * 60 && out.length < n; i++) { const x = (r() - 0.5) * 46, z = lerp(34, north() + 3, r()); if (trailDist(x, z) > 2 && clear(x, z) && [...S.trees, ...out].every(t => Math.hypot(t.x - x, t.z - z) > 2.4)) out.push({ x, z, k: kindFor(z, i) }); }
    return out;
  }

  /* ---------- the stick walks, dragging anywhere else looks round, a tap goes there ---------- */
  // The two pointers are separate, so both thumbs can work at once.
  const knob = stick.firstElementChild;
  const steer = e => { const b = stick.getBoundingClientRect(), R = b.width / 2, dx = (e.clientX - b.left - R) / (R * 0.72), dy = (e.clientY - b.top - R) / (R * 0.72), d = Math.hypot(dx, dy), k = d > 1 ? 1 / d : 1, dead = d < 0.14 ? 0 : 1; input.x = dx * k * dead; input.y = dy * k * dead; knob.style.transform = `translate(${dx * k * R * 0.56}px,${dy * k * R * 0.56}px)`; if (dead) { route = null; asked = null; } };
  const letGo = () => { grip = null; input.x = input.y = 0; knob.style.transform = ''; stick.classList.remove('held'); };
  stick.addEventListener('pointerdown', e => { if (cine?.skip) cine.t = 1e9; if (grip !== null) return; grip = e.pointerId; try { stick.setPointerCapture(grip); } catch { /* synthetic pointer */ } stick.classList.add('held'); steer(e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === grip) steer(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, e => { if (e.pointerId === grip) letGo(); });
  const look = (dx, dy) => { yaw = wrap(yaw - dx); pitch = clamp(pitch - dy, ...PITCH); looked = 0; turned += Math.abs(dx) + Math.abs(dy); if (turned > 0.9) { turned = 0; cb.look?.(); } };
  const down = e => { if (ptr || cine) { if (cine?.skip) cine.t = 1e9; return; } ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: performance.now(), drag: false }; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } };
  const move = e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    if (!ptr.drag && Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) > 9) { ptr.drag = true; ptr.px = e.clientX; ptr.py = e.clientY; }
    if (ptr.drag) { look((e.clientX - ptr.px) * 0.0062, (e.clientY - ptr.py) * 0.0046); ptr.px = e.clientX; ptr.py = e.clientY; }
  };
  const up = e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    if (!ptr.drag && e.type === 'pointerup' && performance.now() - ptr.t < 400) tap(e.clientX, e.clientY);
    ptr = null;
  };
  function tap(cx, cy) {
    const b = host.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((cx - b.left) / b.width * 2 - 1, 1 - (cy - b.top) / b.height * 2), cam);
    const o = ray.ray.origin, d = ray.ray.direction;
    for (let t = 2; t < 90; t += 0.4) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < Math.max(standAt(x, z), SEA)) { const near = nearStand(x, z, 3.4), q = near || keepIn(x, z, north()); asked = near ? KIND[near.k] : null; goTo(q.x, q.z, near ? 0.8 : 0.4); ping(q.x, q.z); return; } }
  }
  const pingM = new T.Mesh(new T.TorusGeometry(0.6, 0.05, 5, 28).rotateX(Math.PI / 2), glowMat('#fff2c8', 0.9)); pingM.visible = false; scene.add(pingM); let pingT = 0;
  function ping(x, z) { pingM.position.set(x, standAt(x, z) + 0.2, z); pingT = 1; pingM.visible = true; }
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', KeyQ: 'q', KeyR: 'e' };
  addEventListener('keydown', e => { if (paused || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const k = KEY[e.code]; if (k) { keys.add(k); if (!'qe'.includes(k)) { route = null; asked = null; } if (e.code.startsWith('Arrow')) e.preventDefault(); } else if (e.code === 'KeyE') act(); });
  addEventListener('keyup', e => keys.delete(KEY[e.code])); addEventListener('blur', () => keys.clear());

  /* ---------- what can be done here ---------- */
  let action = null, tour = null, busy = 0; const PLAYS = { trick: 'tricks', counter: 'counters', paper: 'papers', stone: 'stones' };
  // What the ranger was sent to do wins over whatever else is in reach, until it's done or the player steers.
  const MEANS = { silas: 'silas', beacon: 'light', plant: 'plant', learn: 'learn', marker: null, fair: 'trick', harbour: 'counter', archive: 'paper', stone: 'stone' }; let asked = null;
  function findAction() {
    if (cine || !S) return null;
    const all = actions(); return all.find(a => a.kind === asked && !a.off) || all[0] || null;
  }
  function actions() {
    const out = [];
    if (tour === 'walk') return out;
    const near = (x, z) => Math.hypot(pos.x - x, pos.z - z);
    if (!tour) {
      const b = beacons(S).find(b => b.ready && near(BEACONS[b.i].x, BEACONS[b.i].z) < 5.5); if (b) out.push({ kind: 'light', id: b.i, label: `Light the ${BEACON_NAME[b.i].toLowerCase()}` });
      if (S.learn.day !== today && near(POST.x, POST.z) < 4.4) out.push({ kind: 'learn', id: 0, label: 'Hear today\'s story' });
      if (silasDue && near(silas.position.x, silas.position.z) < 4) out.push({ kind: 'silas', id: 0, label: 'Hear him out', name: 'Silas Quill' });
      const a = animals.find(a => a.star.visible && near(a.o.position.x, a.o.position.z) < (a.id === 'eagle' ? 10 : 5.5)); if (a) out.push({ kind: 'sight', id: a.id, label: `Record the ${SPECIES.find(s => s.id === a.id).name.toLowerCase()}` });
    }
    if (!tour) {
      const st = nearStand(pos.x, pos.z, 3), g = st && GROUPS[st.k][st.id]; if (st) out.push({ kind: KIND[st.k], id: st.id, label: openAt(S, SET_AT[st.k], st.id) ? WORD[st.k] : 'Play one again', name: g.name });
      const q = stonePlaces().find(p => near(p.x, p.z) < 2.6 && (!S.wide.stones[p.id] || asked === 'stone')); if (q) out.push({ kind: 'stone', id: q.id, label: 'Read the stone' });
    }
    if (seedsLeft(S, today) > 0 && (!tour || tour === 'plant')) { const p = plantSpot(); out.push(p ? { kind: 'plant', id: 0, label: !tour && seedsLeft(S, today) > 5 ? 'Plant 3 seeds here' : 'Plant a seed here' } : { kind: 'plant', id: -1, label: 'Step onto open ground to plant', off: true }); }
    return out;
  }
  function act() {
    const a = findAction(); if (!a || a.off || busy > 0) return;
    if (a.kind === 'learn') { route = null; asked = null; cb.learn(); return; }
    if (a.kind === 'silas') { route = null; asked = null; cb.silas(); return; }
    if (a.kind in PLAYS) { route = null; asked = null; if (a.kind === 'stone') { const p = stonePlaces().find(q => q.id === a.id); burst(p.x, p.z, '#ffe9b0', 10); } cb.play(PLAYS[a.kind], a.id); emit(true); return; }
    busy = 0.55; me.userData.act(); route = null; asked = null;
    if (a.kind === 'plant') { const n = !tour && seedsLeft(S, today) > 5 ? 3 : 1, got = [];
      for (let i = 0; i < n; i++) { const p = plantSpot(got); if (!p) break; got.push({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), k: kindFor(p.z, i) }); burst(p.x, p.z, '#b7e08a', 8); }
      cb.plant(got); }
    if (a.kind === 'sight') { const o = animals.find(x => x.id === a.id).o.position; burst(o.x, o.z, '#ffe9b0'); cb.sight(a.id); }
    if (a.kind === 'light') { cb.light(a.id); }
    emit(true);
  }
  let lastA = '';
  function emit(force) { action = findAction(); const k = JSON.stringify(action); if (force || k !== lastA) { lastA = k; cb.action(action); } }

  // Rising sparks for anything finished.
  const sparks = Array.from({ length: 26 }, () => { const s = halo('#fff', 0.3, 0); scene.add(s); return { s, l: 0, v: V3(0, 0, 0) }; });
  function burst(x, z, c, n = 14) { const y = heightAt(x, z); sparks.filter(p => p.l <= 0).slice(0, n).forEach((p, i) => { p.l = 1; p.s.material.color.set(c); p.s.position.set(x, y + 0.3, z); const a = i / n * 6.28; p.v.set(Math.cos(a) * 1.4, 2 + (i % 4) * 0.8, Math.sin(a) * 1.4); }); }

  /* ---------- camera moves ---------- */
  let cine = null; const camPos = V3(0, 8, 50), camLook = V3(0, 3, 0);
  function play(shots, done, skip = true) { cine = { shots, i: 0, t: 0, done, skip, from: camPos.clone(), fromL: camLook.clone() }; route = null; input.x = input.y = 0; emit(true); }
  const at = (x, z, up = 0) => V3(x, heightAt(x, z) + up, z);
  function showBeacons(done) {
    play([...BEACONS.map((b, i) => ({ p: at(b.x + (i % 2 ? 7 : -7), b.z + 15, 6 + i), l: at(b.x, b.z, 4), d: i ? 1.9 : 1.6 })), { back: 1, d: 1.6 }], done);
  }
  function showLight(i, done) {
    const b = BEACONS[i], s = [{ p: at(b.x + 4.5, b.z + 10, 4.5), l: at(b.x, b.z, 3.6), d: 1 }, { hold: 1.6 }];
    if (i < 3) s.push({ p: at(b.x * 0.4, b.z + 13, 9), l: at(0, GATES[i] - 16, 6), d: 1.6 }, { hold: 1.8 });
    else s.push({ p: at(-9, -98, 16), l: at(0, -114, 5), d: 2.4 }, { hold: 2 });
    play([...s, { back: 1, d: 1.4 }], done, false);
  }
  function showFlag(i) { const p = flagAt[i]; if (!p) return; play([{ p: at(p.x + 2.4, Math.min(p.z + 7, 40), 3.4), l: V3(p.x, p.y + 1.7, p.z), d: 1.3 }, { hold: 1.5 }, { back: 1, d: 1.2 }]); burst(p.x, p.z, '#ffd27a', 24); }
  // One lantern goes up from the ranger's hands to its place over the valley.
  function showLantern(done) {
    const n = S.wants.filter(w => w.state === 'passed').length, to = aloft.slot(n - 1), from = V3(pos.x + 0.5, pos.y + 1.7, pos.z - 0.6), o = wantLantern(); o.position.copy(from); o.scale.setScalar(1.2); scene.add(o); rising = { o, from, to, t: 0 }; aloft.set(n - 1); burst(from.x, from.z, '#ffd27a', 12);
    const up = V3(lerp(from.x, to.x, 0.55), lerp(from.y, to.y, 0.55), lerp(from.z, to.z, 0.55));
    const sd = [...BIG, ...base.colliders().map(([x, z, r]) => [x + CAMP.x, z + CAMP.z, r])].some(([x, z, r]) => r > 1.5 && x > pos.x && Math.hypot(x - pos.x, z - pos.z) < r + 9) ? -1 : 1; // film from the side with nothing in the way
    play([{ p: V3(pos.x + 2.2 * sd, pos.y + 1.5, pos.z + 4.6), l: V3(pos.x, pos.y + 2.7, pos.z - 0.6), d: 1 }, { p: V3(pos.x + 2.6 * sd, pos.y + 2.4, pos.z + 6), l: up, d: 2.8 }, { hold: 2 }, { back: 1, d: 1.5 }], done);
  }
  function lift(dt) { const r = rising; r.t += dt; const k = clamp(r.t / 6.5), q = Math.pow(k, 2.2) * (1 + 0.6 * (1 - k)); r.o.scale.setScalar(1.2 + k * 2); r.o.position.lerpVectors(r.from, r.to, q); r.o.position.x += Math.sin(r.t * 1.3) * 0.5 * Math.sin(k * 3.14); if (k >= 1) { scene.remove(r.o); rising = null; aloft.set(S.wants.filter(w => w.state === 'passed').length); } }
  // A look at the three places past the pass, then back.
  function showPlaces(done) {
    play([{ p: V3(-52, 12, 30), l: V3(-86, 5, 8), d: 2 }, { hold: 1 }, { p: V3(-8, 13, 60), l: V3(4, -1, 98), d: 2.2 }, { hold: 1 }, { p: V3(63, 13, 15), l: V3(98, 5, 9), d: 2.2 }, { hold: 1 }, { back: 1, d: 1.8 }], done);
  }
  const want = { p: V3(0, 0, 0), l: V3(0, 0, 0) };
  function follow() {
    // Looking down lifts the camera, looking up drops it behind the ranger's shoulder.
    const dn = Math.max(0, -pitch), upw = Math.max(0, pitch), hgt = 4.9 + dn * 8.5 - Math.min(3.4, upw * 6); let dist = 11.5 - dn * 4 - upw * 3;
    const sx = Math.sin(yaw), cz = Math.cos(yaw), g = 0.04 - pitch;
    for (const [x, z, r] of BIG) while (dist > 3 && Math.hypot(pos.x + sx * dist - x, pos.z + cz * dist - z) < r) dist -= 0.5;
    want.p.set(pos.x + sx * dist, pos.y + hgt, pos.z + cz * dist); want.p.y = Math.max(want.p.y, heightAt(want.p.x, want.p.z) + 1.7, SEA + 1.2);
    want.l.set(want.p.x - sx * 20 * Math.cos(g), want.p.y - 20 * Math.sin(g), want.p.z - cz * 20 * Math.cos(g));
  }

  // Buildings the camera must not end up inside.
  const BIG = [[PLACES.archive.x + 19, PLACES.archive.z, 9.4], [PLACES.harbour.x + STANDS.harbour.lend[0] - 0.8, PLACES.harbour.z + STANDS.harbour.lend[1] - 0.8, 2.8]];

  /* ---------- frame ---------- */
  let toldYaw = 9, inPlace = null, paused = true, last = 0, raf = 0, clock = 0, acc = 0, skipF = false;
  function frame(ms) {
    if (paused) return; raf = requestAnimationFrame(frame);
    if (S?.settings.calm && (skipF = !skipF)) return;
    // A frame can be stamped before start() ran, and time must never run backwards.
    const raw = Math.max(0, ms - last); last = ms; step(Math.min(0.05, raw / 1000)); renderer.render(scene, cam);
    // Drop one detail step after a sustained slow stretch.
    if (S?.settings.detail === 'auto' && !S.settings.calm && raw < 400) { frames++; slow += raw; if (frames >= 90) { if (slow / frames > 27 && tier > 0) { tier--; setTier(); } frames = slow = 0; } }
  }
  function step(dt) {
    if (!S) return; clock += dt; U.uTime.value = clock; busy = Math.max(0, busy - dt);
    let ix = input.x + (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), iy = input.y + (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
    let mag = Math.min(1, Math.hypot(ix, iy)), dir = heading, speed = 7;
    if (cine) mag = 0;
    if (mag > 0.08) { dir = Math.atan2(ix, iy) + yaw; } else if (route && !cine) {
      const w = route[0], dx = w.x - pos.x, dz = w.z - pos.z, d = Math.hypot(dx, dz); route.t += dt;
      if (d < w.r || route.t > 9) { route.shift(); route.t = 0; if (!route.length) { route = null; const f = routeDone; routeDone = null; f?.(); } mag = route ? 1 : 0; } else { mag = 1; dir = Math.atan2(dx, dz); speed = 8.2; }
    } else mag = 0;
    if (busy > 0) mag = 0;
    vel = lerp(vel, mag * speed, 1 - Math.exp(-dt * 9));
    if (mag > 0.05) heading = dir;
    if (vel > 0.05) { const f = me.rotation.y; pos.x += Math.sin(f) * vel * dt; pos.z += Math.cos(f) * vel * dt; pushOut(pos); }
    turn(me, heading, 1 - Math.exp(-dt * 11));
    const gy = standAt(pos.x, pos.z); pos.y = vel < 0.05 && Math.abs(pos.y - gy) > 3 ? gy : lerp(pos.y, gy, 1 - Math.exp(-dt * 16)); me.position.copy(pos); me.userData.tick(clock, dt, vel);
    // The camera drifts round behind the ranger, unless you've just looked somewhere yourself.
    if (!cine) {
      const kx = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0); if (kx) look(kx * dt * 1.9, 0);
      looked += ptr?.drag ? 0 : dt; const off = wrap(heading + Math.PI - yaw), moving = mag > 0.05, self = !!route;
      if (moving && looked > 1.1 && (self || Math.abs(off) < 2.1)) { yaw = wrap(yaw + off * (1 - Math.exp(-dt * (self ? 1.7 : 0.6)))); pitch = lerp(pitch, 0, 1 - Math.exp(-dt * 0.8)); }
    }
    if (pal) {
      const tx = pos.x - Math.sin(me.rotation.y - 0.7) * 1.7, tz = pos.z - Math.cos(me.rotation.y - 0.7) * 1.7, dx = tx - petPos.x, dz = tz - petPos.z, d = Math.hypot(dx, dz);
      const v = d > 26 ? (petPos.set(tx, 0, tz), 0) : d > 0.5 ? Math.min(9.5, d * 3.4) : 0; petV = lerp(petV, v, 1 - Math.exp(-dt * 7));
      if (d > 0.3) { petPos.x += dx / d * petV * dt; petPos.z += dz / d * petV * dt; turn(pal, Math.atan2(dx, dz), 1 - Math.exp(-dt * 8)); } else turn(pal, me.rotation.y, 1 - Math.exp(-dt * 2));
      pal.position.set(petPos.x, standAt(petPos.x, petPos.z), petPos.z); pal.userData.tick(clock, dt, petV);
    }
    for (const a of animals) {
      const o = a.o;
      if (a.id === 'eagle') { const k = clock * 0.22, x = a.home[0] + Math.cos(k) * 9, z = a.home[1] + Math.sin(k) * 9; o.position.set(x, lerp(o.position.y, heightAt(x, z) + 1, 0.02), z); o.rotation.y = -k; o.userData.tick(clock, dt, 3); continue; }
      if (a.to) { const dx = a.to[0] - o.position.x, dz = a.to[1] - o.position.z, d = Math.hypot(dx, dz); if (d < 0.4) { a.to = null; a.wait = 2 + Math.random() * 6; } else { a.v = lerp(a.v, 1.7, dt * 3); turn(o, Math.atan2(dx, dz), dt * 4); o.position.x += Math.sin(o.rotation.y) * a.v * dt; o.position.z += Math.cos(o.rotation.y) * a.v * dt; } }
      else { a.v = lerp(a.v, 0, dt * 6); a.wait -= dt; if (Math.hypot(pos.x - o.position.x, pos.z - o.position.z) < 6) { turn(o, Math.atan2(pos.x - o.position.x, pos.z - o.position.z), dt * 3); a.wait = Math.max(a.wait, 1.5); } else if (a.wait < 0) { const q = Math.random() * 6.3, r = Math.random() * (a.id === 'heron' ? 1.2 : 5), x = a.home[0] + Math.cos(q) * r, z = a.home[1] + Math.sin(q) * r; if (!inLake(x, z, 0.4)) a.to = [x, z]; else a.wait = 1; } }
      o.position.y = heightAt(o.position.x, o.position.z); o.userData.tick(clock + a.home[0], dt, a.v);
    }
    let grew = false;
    treeShown.forEach(t => { if (t.s < t.to - 0.002) { t.s = Math.min(t.to, t.s + dt * 0.45); setTreeSize(t, t.s * (1 + Math.sin(clamp((t.to - t.s) * 6) * 3.1) * 0.08)); grew = true; } });
    if (grew && Math.random() < 0.05) greenGrass();
    beaconObj.forEach(b => b.userData.tick(clock)); base.tick(clock, glow); clouds.forEach(c => c.tick(clock, dt));
    if (silas.visible) silas.userData.tick(clock); aloft.tick(clock, glow); if (rising) lift(dt);
    if (marker) { const k = 1 + Math.sin(clock * 3) * 0.09; marker.children[0].scale.set(k, 1, k); if (Math.hypot(pos.x - marker.position.x, pos.z - marker.position.z) < 2.2) { const f = marker.userData.f; burst(marker.position.x, marker.position.z, '#ffd27a'); scene.remove(marker); marker = null; route = null; f(); } }
    lanterns.forEach((l, i) => l.position.set(CAMP.x - 7.6 + i * 1.5, heightAt(CAMP.x, CAMP.z) + 4.4 + Math.sin(clock * 0.8 + i * 1.7) * 0.25 + (i % 2) * 0.7, CAMP.z - 4.6 + Math.sin(i * 2) * 0.8));
    fireLight.intensity = (4 + glow * 22) * (0.9 + Math.sin(clock * 11) * 0.07);
    if (motes.visible) { for (let i = 0; i < N; i++) { const [x, y, z, p] = seeds[i], k = clock * 0.25 + p, wx = ((x + k * 0.8 - pos.x + 1700) % 34) - 17 + pos.x, wz = ((z - pos.z + 1700) % 34) - 17 + pos.z; mp.set([wx + Math.sin(k * 2 + p) * 0.6, pos.y + y * (glow > 0.6 ? 0.5 : 1) + Math.sin(k * 3) * 0.5 + 0.4, wz + Math.cos(k * 1.6) * 0.6], i * 3); } motes.geometry.attributes.position.needsUpdate = true; }
    birds.children.forEach((b, i) => { const k = clock * 0.035 + i * 0.03, side = i % 2 ? 1 : -1; b.position.set(Math.sin(k) * 75 + side * Math.ceil(i / 2) * 2.6, 44 + Math.sin(clock * 0.4 + i) * 0.8, -62 + Math.cos(k) * 26 + Math.ceil(i / 2) * 2); b.rotation.y = k * 1; b.scale.set(1, 1 + Math.sin(clock * 6 + i) * 2.4, 1); });
    sparks.forEach(p => { if (p.l > 0) { p.l -= dt * 0.85; p.v.y -= dt * 1.4; p.s.position.addScaledVector(p.v, dt); p.s.material.opacity = Math.max(0, p.l); p.s.scale.setScalar(0.18 + p.l * 0.34); } });
    if (pingT > 0) { pingT -= dt * 1.3; pingM.scale.setScalar(1.7 - pingT); pingM.material.opacity = Math.max(0, pingT); pingM.visible = pingT > 0; }

    for (const [k, o] of Object.entries(spots3)) if (Math.hypot(pos.x - PLACES[k].x, pos.z - PLACES[k].z) < 115 || cine) { o.tick(clock); for (const m of Object.values(o.marks)) if (m.visible) { const q = 1 + Math.sin(clock * 2.6) * 0.07; m.children[0].scale.set(q, 1, q); } }
    rocks.tick(clock, pos); wings.forEach(({ p, w }) => { w.F.grass.m.visible = Math.hypot(pos.x - p.x, pos.z - p.z) < 62; });
    if (gulls.visible = pos.z > 28) gulls.children.forEach((b, i) => { const k = clock * (0.16 + i * 0.012) + i * 1.05; b.position.set(4 + Math.cos(k) * (14 + i * 3), 9 + i * 1.2 + Math.sin(clock * 0.5 + i), 96 + Math.sin(k) * (11 + i * 2)); b.rotation.y = -k; b.scale.set(1, 1 + Math.sin(clock * 5 + i * 2) * 1.6, 1); });
    follow();
    if (cine) {
      const s = cine.shots[cine.i], d = s.hold || s.d, P = s.back ? want.p : s.p, L = s.back ? want.l : s.l; cine.t += dt; const k = clamp(cine.t / d), q = k * k * (3 - 2 * k);
      if (!s.hold) { camPos.lerpVectors(cine.from, P, q); camLook.lerpVectors(cine.fromL, L, q); camPos.y = Math.max(camPos.y + Math.min(16, cine.from.distanceTo(P) * 0.16) * Math.sin(Math.PI * q), heightAt(camPos.x, camPos.z) + 3); } // over the hills between places, never through them
      if (k >= 1) { cine.i++; cine.t = cine.t > 1e8 ? 1e9 : 0; cine.from.copy(camPos); cine.fromL.copy(camLook); if (cine.i >= cine.shots.length) { const f = cine.done; cine = null; f?.(); emit(true); } }
    } else { const k = 1 - Math.exp(-dt * 4.2); camPos.lerp(want.p, k); camLook.lerp(want.l, k); }
    cam.position.copy(camPos); cam.lookAt(camLook);
    sun.target.position.set(pos.x - Math.sin(yaw) * 7, pos.y, pos.z - Math.cos(yaw) * 7); sun.position.copy(sun.target.position).addScaledVector(sun.userData.dir, 60);
    if (Math.abs(yaw - toldYaw) > 0.01) { toldYaw = yaw; cb.turn?.(yaw); }
    acc += dt; if (acc > 0.12) { acc = 0; emit(); const pl = placeAt(pos.x, pos.z, inPlace ? 4 : -1); if (pl !== inPlace && !cine) { inPlace = pl; cb.place?.(pl); } if (Math.random() < 0.002) relight(); }
  }

  return {
    refresh, act, showBeacons, showLight, showFlag, showPlaces, showLantern, scatter, busy: () => !!cine,
    where: () => ({ x: pos.x, z: pos.z, yaw }),
    start() { if (!paused) return; paused = false; last = performance.now(); resize(); if (S) relight(); follow(); if (camPos.distanceTo(want.p) > 60) { camPos.copy(want.p); camLook.copy(want.l); } raf = requestAnimationFrame(frame); },
    stop() { paused = true; cancelAnimationFrame(raf); ptr = null; letGo(); keys.clear(); },
    setPad(px) { if (px !== pad) { pad = px; resize(); } },
    setTour(t) { tour = t; if (S) for (const [k, o] of Object.entries(spots3)) for (const id in o.marks) o.marks[id].visible = !tour && openAt(S, SET_AT[k], id) > 0; if (S) shop.userData.open(!tour && S.learn.day !== today); silas.userData.open(silasDue && !tour); emit(true); },
    // A ring to walk into, used by the first tour step.
    setMarker(f) {
      if (marker) scene.remove(marker); marker = new T.Group(); const x = 5.5, z = 13.5; marker.position.set(x, heightAt(x, z) + 0.25, z);
      marker.add(new T.Mesh(new T.TorusGeometry(1.6, 0.08, 6, 40).rotateX(Math.PI / 2), glowMat('#ffc862', 0.95))); const h = halo('#ffc862', 1, 0.5); h.scale.set(2.4, 16, 1); h.position.y = 6; marker.add(h); marker.userData.f = f; scene.add(marker);
    },
    take(where) {
      if (cine) return;
      asked = where in MEANS ? MEANS[where] : 'sight';
      if (where === 'marker' && marker) goTo(marker.position.x, marker.position.z, 1);
      if (where === 'silas') goTo(silas.position.x + 0.4, silas.position.z + 2.6, 1);
      if (PLACES[where]) { const near = STAND.filter(s => s.k === where).map(s => [s, (openAt(S, SET_AT[where], s.id) ? 0 : 500) + Math.hypot(s.x - pos.x, s.z - pos.z)]).sort((a, b) => a[1] - b[1])[0][0]; goTo(near.x, near.z, 1); }
      if (where === 'stone') { const q = stonePlaces().filter(p => !S.wide.stones[p.id] && p.z > north()).map(p => [p, Math.hypot(p.x - pos.x, p.z - pos.z)]).sort((a, b) => a[1] - b[1])[0]?.[0]; if (!q) return false; goTo(q.x, q.z + 1.6, 0.9); }
      if (where === 'camp') { asked = null; goTo(CAMP.x + 1, CAMP.z + 5.5, 1); }
      if (where === 'learn') goTo(POST.x - 2.2, POST.z + 2.6, 1, () => cb.learn());
      if (where === 'beacon') { const b = beacons(S).find(b => b.ready); if (b) goTo(BEACONS[b.i].x, BEACONS[b.i].z + 2.6, 1); }
      if (where === 'plant') { if (!plantSpot()) { const p = scatter(12).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0]; if (p) { aim = p; goTo(p.x, p.z, 1); } } }
      const a = animals.find(a => a.id === where); if (a) goTo(a.o.position.x, a.o.position.z, 4);
    },
    skip() { if (cine?.skip) { cine.i = cine.shots.length - 1; cine.t = 0; cine.from.copy(camPos); cine.fromL.copy(camLook); } },
    cheer() { burst(pos.x, pos.z, '#ffd27a', 24); },
    hour(h) { forceHour = h; relight(); },
    debug: { pos, cam, step: (n = 1, dt = 0.05) => { for (let i = 0; i < n; i++) step(dt); renderer.render(scene, cam); }, info: () => renderer.info.render, turn(y, p = 0) { yaw = y; pitch = p; looked = 0; follow(); camPos.copy(want.p); camLook.copy(want.l); }, place(x, z, h = Math.PI) { pos.set(x, standAt(x, z), z); heading = h; me.rotation.y = h; petPos.set(x + 1.5, 0, z + 0.4); yaw = wrap(h + Math.PI); pitch = 0; follow(); camPos.copy(want.p); camLook.copy(want.l); }, view(p, l) { cine = { shots: [{ hold: 1e6 }], i: 0, t: 0, from: camPos, fromL: camLook }; camPos.set(...p); camLook.set(...l); }, free() { cine = null; }, silas: () => silas, tier: () => tier },
  };
}
