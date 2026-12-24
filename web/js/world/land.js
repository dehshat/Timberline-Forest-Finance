// The valley itself: height field, regions, ground colour that greens as trees go in,
// lake, waterfall, backdrop ranges and sky.

import { T, U, solid, clamp, lerp, smooth, rng } from './gfx.js';

export const CAMP = { x: 0, z: 27 };
export const LAKE = { x: 17, z: -39, r: 13, y: 4.8 };
export const POST = { x: 13, z: 10.5 }; // the trading post, where the day's lesson is
export const BEACONS = [{ x: -10, z: -14 }, { x: -13, z: -55 }, { x: 11, z: -87 }, { x: 0, z: -114 }];
export const GATES = [-20, -61, -93]; // cloud banks: region n+1 starts north of GATES[n]
export const REGIONS = ['Meadow', 'Mirror Lake', 'High Ridge', 'Summit'];
export const SPINE = [[0, 40], [0, 27], [8, 12], [-7, -4], [-10, -14], [-3, -25], [-3, -42], [-13, -55], [-4, -67], [12, -76], [11, -87], [-4, -99], [0, -114]];
export const BOUNDS = { x: 31, south: 44, north: -118 };
export const regionAt = z => (z > GATES[0] ? 0 : z > GATES[1] ? 1 : z > GATES[2] ? 2 : 3);

/* ---------- noise and height ---------- */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
const fbm = (x, y) => noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.12;
const PROFILE = [[60, -0.6], [40, 0], [20, 0.3], [-8, 1.9], [-20, 3.9], [-30, 5], [-48, 5.4], [-60, 8.6], [-76, 15], [-90, 20], [-104, 27], [-114, 32], [-121, 32], [-134, 14], [-150, -8], [-180, -30]];
function profile(z) {
  let i = 0;
  while (i < PROFILE.length - 2 && z < PROFILE[i + 1][0]) i++;
  const [a, ha] = PROFILE[i], [b, hb] = PROFILE[i + 1];
  return lerp(ha, hb, clamp((a - z) / (a - b)));
}
export function trailDist(x, z) {
  let best = 1e9;
  for (let i = 0; i < SPINE.length - 1; i++) {
    const [ax, az] = SPINE[i], [bx, bz] = SPINE[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
const pads = [[CAMP.x, CAMP.z, 11], ...BEACONS.map(b => [b.x, b.z, 4.5])].map(([x, z, r]) => ({ x, z, r, y: profile(z) + 0.25 }));
export function heightAt(x, z) {
  // Average the profile over a short span so slopes have no creases.
  let h = (profile(z + 5) + profile(z) * 2 + profile(z - 5)) / 4;
  const wall = Math.max(0, Math.abs(x) - 25 - 4 * Math.sin(z * 0.08)) * (1 - 0.75 * smooth(-95, -125, z));
  h += wall * 0.55 + Math.pow(wall, 1.7) * 0.06 + (fbm(x * 0.09 + 9, z * 0.09) - 0.5) * (2.2 + Math.min(16, wall * 0.75));
  const south = Math.max(0, z - 42); h += south * south * 0.03;
  const near = trailDist(x, z);
  h = lerp(profile(z) + 0.05, h, 0.35 + 0.65 * smooth(1, 6, near));
  const ld = Math.hypot(x - LAKE.x, (z - LAKE.z) * 0.92);
  h = lerp(LAKE.y - 2.4, h, smooth(LAKE.r * 0.55, LAKE.r + 4, ld));
  for (const p of pads) h = lerp(p.y, h, smooth(p.r * 0.7, p.r * 1.5, Math.hypot(x - p.x, z - p.z)));
  return h;
}
export const inLake = (x, z, m = 0) => Math.hypot(x - LAKE.x, (z - LAKE.z) * 0.92) < LAKE.r - 1.2 + m;

/* ---------- ground ---------- */
const X0 = -82, X1 = 82, Z0 = 62, Z1 = -172, NX = 104, NZ = 148;
const C = k => new T.Color(k);
const COL = {
  dry: C('#bfae68'), dry2: C('#9c9a58'), green: C('#6fa257'), green2: C('#4a8550'), path: C('#e6cb98'), rock: C('#7c7f86'), rock2: C('#5f6874'),
  snow: C('#eef3f5'), sand: C('#d8c08f'), forest: C('#48705a'), alpine: C('#96935f'),
};
export function buildGround() {
  const n = (NX + 1) * (NZ + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), base = [], idx = [];
  const life = new Float32Array(n);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const k = j * (NX + 1) + i;
    const jx = (hash(i, j) - 0.5) * 0.7, jz = (hash(j, i + 7) - 0.5) * 0.7;
    const x = lerp(X0, X1, i / NX) + jx, z = lerp(Z0, Z1, j / NZ) + jz, y = heightAt(x, z);
    pos.set([x, y, z], k * 3);
    const slope = Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;
    const v = noise(x * 0.16, z * 0.16), wall = Math.max(0, Math.abs(x) - 27);
    const live = COL.green.clone().lerp(COL.green2, v), dry = COL.dry.clone().lerp(COL.dry2, v);
    dry.lerp(COL.alpine, smooth(9, 22, y) * 0.7); live.lerp(COL.alpine, smooth(18, 31, y) * 0.4);
    const wood = smooth(2, 12, wall) * (1 - smooth(14, 29, y));
    dry.lerp(COL.forest, wood); live.lerp(COL.forest, wood);
    const over = (c, a) => { dry.lerp(c, a); live.lerp(c, a); };
    over(v > 0.5 ? COL.rock : COL.rock2, smooth(0.95, 1.6, slope) * 0.9);
    over(COL.snow, smooth(26, 34, y + v * 5) * (1 - smooth(1.5, 2.4, slope) * 0.7));
    over(COL.sand, (1 - smooth(LAKE.r - 1, LAKE.r + 2.2, Math.hypot(x - LAKE.x, (z - LAKE.z) * 0.92))) * 0.9);
    if (z < 44) over(COL.path, (1 - smooth(0.9, 2.1, trailDist(x, z))) * 0.95);
    over(COL.path, (1 - smooth(4.5, 7.5, Math.hypot(x - CAMP.x, z - CAMP.z))) * 0.6);
    base.push([dry, live]);
    if (i < NX && j < NZ) { const a = k, b = k + 1, c = k + NX + 1, d = c + 1; (i + j) % 2 ? idx.push(a, b, c, b, d, c) : idx.push(a, b, d, a, d, c); }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, solid({ flatShading: true, rim: 0.12 }));
  mesh.receiveShadow = true;
  const c = new T.Color();
  const paint = k => { c.copy(base[k][0]).lerp(base[k][1], life[k]); col.set([c.r, c.g, c.b], k * 3); };
  for (let k = 0; k < n; k++) paint(k);
  return {
    mesh,
    // Greens the ground around a tree. amount grows with the tree.
    enliven(x, z, amount, r = 9) {
      const ci = Math.round((x - X0) / (X1 - X0) * NX), cj = Math.round((z - Z0) / (Z1 - Z0) * NZ), w = 7;
      for (let j = Math.max(0, cj - w); j <= Math.min(NZ, cj + w); j++) for (let i = Math.max(0, ci - w); i <= Math.min(NX, ci + w); i++) {
        const k = j * (NX + 1) + i, d = Math.hypot(pos[k * 3] - x, pos[k * 3 + 2] - z);
        if (d < r) { life[k] = clamp(life[k] + (1 - d / r) * amount); paint(k); }
      }
      geo.attributes.color.needsUpdate = true;
    },
    lifeAt(x, z) {
      const i = clamp(Math.round((x - X0) / (X1 - X0) * NX), 0, NX), j = clamp(Math.round((z - Z0) / (Z1 - Z0) * NZ), 0, NZ);
      return life[j * (NX + 1) + i];
    },
    clear() { life.fill(0); for (let k = 0; k < n; k++) paint(k); geo.attributes.color.needsUpdate = true; },
  };
}

/* ---------- water ---------- */
const WATER_V = `varying vec3 vW; varying vec2 vUv2; void main(){ vUv2 = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
export function buildWater() {
  const g = new T.Group();
  const uni = { ...U, uDeep: { value: C('#2f6f7e') }, uSky: { value: C('#ffffff') } };
  const lake = new T.Mesh(new T.CircleGeometry(LAKE.r + 2.5, 40).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: uni, vertexShader: WATER_V, transparent: true,
    fragmentShader: `uniform float uTime; uniform vec3 uDeep,uSky,uSunFog; varying vec3 vW; ${NOISE}
      void main(){ vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - max(v.y,0.0), 2.2);
        float d = length(vec2(vW.x-${LAKE.x.toFixed(1)}, (vW.z+${(-LAKE.z).toFixed(1)})*0.92));
        vec2 p = vW.xz*vec2(0.5,1.5); float r = n2(p+uTime*0.25)+n2(p*1.7-uTime*0.18);
        vec3 c = mix(uDeep, uSky, clamp(fr*0.42 + (r-1.0)*0.14, 0.0, 0.55));
        c += uSunFog * smoothstep(1.52,1.62,r) * 0.45;
        float shore = smoothstep(${(LAKE.r - 3.4).toFixed(1)}, ${(LAKE.r - 0.6).toFixed(1)}, d + sin(uTime*0.7+vW.x*0.6)*0.25);
        c = mix(c, vec3(0.93,0.97,0.94), step(0.86, shore)*0.22);
        gl_FragColor = vec4(c, 0.9);
        #include <colorspace_fragment>
      }`,
  }));
  lake.position.set(LAKE.x, LAKE.y - 0.35, LAKE.z); g.add(lake);
  // Waterfall off the east wall into the lake.
  const fx = LAKE.x + LAKE.r + 0.6, top = LAKE.y + 11;
  const pts = [[fx + 9, top + 0.6], [fx + 4.5, top - 0.6], [fx + 2.6, top - 3.4], [fx + 0.9, LAKE.y + 1.6], [fx - 1.6, LAKE.y - 0.6]];
  const v = [], uv = [], ix = [];
  pts.forEach(([x, y], i) => { const w = 1.5 + i * 0.28, yy = Math.max(y, heightAt(x, LAKE.z) + 0.35); v.push(x, yy, LAKE.z - w, x, yy, LAKE.z + w); uv.push(0, i / 4, 1, i / 4); if (i) { const b = i * 2; ix.push(b - 2, b, b - 1, b - 1, b, b + 1); } });
  const fg = new T.BufferGeometry();
  fg.setAttribute('position', new T.Float32BufferAttribute(v, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fg.setIndex(ix);
  g.add(new T.Mesh(fg, new T.ShaderMaterial({
    uniforms: uni, vertexShader: WATER_V, transparent: true, side: T.DoubleSide,
    fragmentShader: `uniform float uTime; uniform vec3 uDeep,uSky; varying vec2 vUv2; ${NOISE}
      void main(){ float s = n2(vec2(vUv2.x*9.0, vUv2.y*7.0 - uTime*2.4)); float edge = smoothstep(0.0,0.16,vUv2.x)*smoothstep(1.0,0.84,vUv2.x);
        vec3 c = mix(mix(uDeep,uSky,0.5), vec3(0.95,0.98,1.0), step(0.52,s)*0.85+0.1); gl_FragColor = vec4(c, edge*0.95);
        #include <colorspace_fragment>
      }`,
  })));
  return { group: g, uni };
}

/* ---------- sky and backdrop ---------- */
export function buildSky() {
  const uni = { ...U, top: { value: C('#000') }, mid: { value: C('#000') }, low: { value: C('#000') }, disc: { value: C('#fff') }, stars: { value: 0 } };
  const dome = new T.Mesh(new T.SphereGeometry(420, 32, 20), new T.ShaderMaterial({
    uniforms: uni, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top,mid,low,disc,uSunDir,uSunFog; uniform float stars,uTime; varying vec3 d; ${NOISE}
      void main(){ vec3 n = normalize(d); float y = n.y;
        vec3 c = mix(low, mid, smoothstep(0.02,0.3,y)); c = mix(c, top, smoothstep(0.22,0.75,y));
        float s = max(dot(n,uSunDir),0.0); c += uSunFog*pow(s,14.0)*0.35; c = mix(c, disc, smoothstep(0.9975,0.9981,s));
        float band = n2(vec2(n.x*5.0/(abs(n.z)+0.3)+uTime*0.006, y*26.0)); c = mix(c, mix(low,disc,0.45), smoothstep(0.62,0.86,band)*smoothstep(0.05,0.16,y)*smoothstep(0.5,0.25,y)*0.38);
        vec2 g = vec2(atan(n.x,-n.z)*46.0, y*62.0); float h = h2(floor(g)); vec2 f = fract(g)-0.5;
        c += stars*step(0.955,h)*smoothstep(0.17,0.0,length(f))*(0.6+0.4*sin(uTime*1.5+h*90.0))*smoothstep(0.08,0.3,y);
        gl_FragColor = vec4(c,1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10;
  // Four flat ranges, each closer to the sky colour than the last.
  const ranges = [];
  const group = new T.Group();
  [[205, 26, 0.7, 5], [245, 44, 0.8, 23], [290, 66, 0.9, 41]].forEach(([r, h, mixA, seed]) => {
    const v = [], ix = [], N = 150, rand = rng(seed), off = rand() * 100;
    for (let i = 0; i <= N; i++) {
      const a = lerp(-2.3, 2.3, i / N), x = Math.sin(a) * r, z = -Math.cos(a) * r - 35;
      const peak = Math.exp(-Math.pow((a + 0.28 * Math.sin(seed)) / 0.55, 2)) * 0.5;
      const hh = h * (0.32 + peak + fbm(a * 4.2 + off, seed) * 0.62 + Math.abs(noise(a * 15 + off, 3) - 0.5) * 0.17);
      v.push(x, -30, z, x, hh, z); if (i) { const b = i * 2; ix.push(b - 2, b, b - 1, b - 1, b, b + 1); }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); geo.setIndex(ix);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false })); m.userData.mix = mixA; m.renderOrder = -5;
    ranges.push(m); group.add(m);
  });
  group.add(dome);
  return {
    group,
    apply(p) {
      uni.top.value.copy(p.top); uni.mid.value.copy(p.mid); uni.low.value.copy(p.low); uni.disc.value.copy(p.disc); uni.stars.value = p.stars;
      const far = C('#3f5f78'), near = p.fog.clone().lerp(p.mid, 0.35);
      for (const m of ranges) m.material.color.copy(far).multiply(new T.Color(0.35, 0.35, 0.35).lerp(p.hs, 0.7)).lerp(near, m.userData.mix);
    },
  };
}
