// Shared 3D plumbing: palettes by time of day, one material family with haze and rim light,
// and a small builder that merges coloured primitives into a single geometry.

import * as T from '../vendor/three.module.min.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- sky and light by hour ---------- */
const P = {
  night: { top: '#0b1a30', mid: '#1c3d58', low: '#4a7a88', fog: '#2b5265', sunFog: '#5c93a0', sun: '#b9d6ee', sunI: 1.35, hs: '#6f9cc4', hg: '#243c46', hi: 1.75, disc: '#e8f1f4', stars: 1, glow: 1 },
  dawn: { top: '#47688c', mid: '#d59a8b', low: '#fbd09a', fog: '#dcaE9a', sunFog: '#ffd49a', sun: '#ffd9b0', sunI: 2.6, hs: '#bcc3de', hg: '#6b5a50', hi: 1.75, disc: '#fff0cf', stars: 0.12, glow: 0.5 },
  day: { top: '#3b84ae', mid: '#92c5d2', low: '#eef0d6', fog: '#b9d3d1', sunFog: '#f6ecc6', sun: '#fff1cf', sunI: 3.1, hs: '#cfe6ee', hg: '#6f7358', hi: 1.9, disc: '#fffbe8', stars: 0, glow: 0 },
  dusk: { top: '#2f4a72', mid: '#bd6a62', low: '#fbb062', fog: '#c98a72', sunFog: '#ffbd72', sun: '#ffc08c', sunI: 2.7, hs: '#a7acd6', hg: '#5a5358', hi: 1.9, disc: '#ffe9b8', stars: 0.2, glow: 0.8 },
};
const KEYS = [[0, 'night'], [5, 'night'], [6.4, 'dawn'], [8.6, 'day'], [15.8, 'day'], [18, 'dusk'], [19.2, 'dusk'], [20.6, 'night'], [24, 'night']];
export function paletteAt(hour, haze = 0) {
  let i = 0;
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1][0]) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
  const t = smooth(h0, h1, hour), A = P[a], B = P[b], out = {};
  for (const k in A) out[k] = typeof A[k] === 'number' ? lerp(A[k], B[k], t) : new T.Color(A[k]).lerp(new T.Color(B[k]), t);
  // Haze pulls every colour toward its own grey, and the fog toward smoke.
  for (const k in out) if (out[k].isColor) {
    const g = out[k].r * 0.3 + out[k].g * 0.55 + out[k].b * 0.15;
    out[k].lerp(new T.Color(g, g, g), haze * 0.55);
  }
  out.haze = haze;
  return out;
}

/* ---------- shared uniforms and materials ---------- */
export const U = {
  uTime: { value: 0 }, uSunDir: { value: new T.Vector3(0.3, 0.2, -1).normalize() }, uSunFog: { value: new T.Color() },
  uRim: { value: new T.Color() }, uFog: { value: new T.Vector2(0.0105, 0.035) }, uWind: { value: 1 }, uHaze: { value: 0 },
};
const FOG_FRAG = `
#ifdef USE_FOG
  vec3 wDir = transpose(mat3(viewMatrix)) * vFogView;
  float wy = wDir.y + cameraPosition.y;
  float d = length(vFogView);
  float f = 1.0 - exp(-d * uFog.x * (1.0 + 0.55 * exp(-max(wy, 0.0) * uFog.y * 2.0)));
  float toSun = pow(max(dot(normalize(wDir), uSunDir), 0.0), 5.0);
  vec3 fc = mix(fogColor, uSunFog, toSun * 0.85);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, clamp(f, 0.0, 0.94));
#endif`;
function hook(shader, { sway = 0, rim = 0.35, fade = false }) {
  Object.assign(shader.uniforms, U);
  shader.vertexShader = shader.vertexShader
    .replace('#include <fog_pars_vertex>', 'varying vec3 vFogView; uniform float uTime; uniform float uWind;')
    .replace('#include <fog_vertex>', 'vFogView = mvPosition.xyz;');
  if (sway) shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec2 o = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
    #else
      vec2 o = vec2(modelMatrix[3][0], modelMatrix[3][2]);
    #endif
    float b = position.y * position.y * ${sway.toFixed(4)} * uWind;
    transformed.x += sin(uTime * 1.3 + o.x * 0.35 + o.y * 0.2) * b;
    transformed.z += cos(uTime * 1.0 + o.y * 0.3) * b * 0.6;`);
  // Trees close to the lens thin out so they never hide the player.
  if (fade) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float fd = length(vFogView);
    if (fd < 11.0 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) > smoothstep(5.5, 11.0, fd)) discard;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <fog_pars_fragment>', 'uniform vec3 fogColor; varying vec3 vFogView; uniform vec2 uFog; uniform vec3 uSunDir; uniform vec3 uSunFog; uniform vec3 uRim; uniform float uHaze;')
    .replace('#include <fog_fragment>', FOG_FRAG)
    .replace('#include <opaque_fragment>', `${rim ? `
      float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      outgoingLight += uRim * fres * ${rim.toFixed(2)};` : ''}
      outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.3, 0.55, 0.15))), uHaze * 0.5);
      #include <opaque_fragment>`);
}
export function solid(o = {}) {
  const { sway, rim, fade, ...rest } = o;
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = s => hook(s, { sway, fade, rim: rim ?? 0.35 });
  m.customProgramCacheKey = () => `s${sway || 0}r${rim ?? 0.35}f${!!fade}`;
  return m;
}
export const glowMat = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, fog: false });

let softTex;
export function soft() {
  if (softTex) return softTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  softTex = new T.CanvasTexture(c);
  return softTex;
}
export function halo(color, size, opacity = 0.8, add = true) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: soft(), color, transparent: true, opacity, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending }));
  s.scale.setScalar(size);
  return s;
}

/* ---------- geometry builder ---------- */
const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
// part(geometry, colour or [bottom, top], position, rotation, scale, vertex jitter)
export function part(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, jit = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = g.attributes.position;
  if (jit) for (let i = 0; i < pos.count; i++) {
    // Hash by position so shared corners move together.
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h = k => { const v = Math.sin(Math.round(x * 97) * 12.9 + Math.round(y * 89) * 78.2 + Math.round(z * 83) * 37.7 + k * 11.3) * 43758.5; return (v - Math.floor(v) - 0.5) * jit; };
    pos.setXYZ(i, x + h(1), y + h(2), z + h(3));
  }
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const [c0, c1] = (Array.isArray(color) ? color : [color, color]).map(c => new T.Color(c));
  const col = new Float32Array(pos.count * 3), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(c0).lerp(c1, max.y > min.y ? (pos.getY(i) - min.y) / (max.y - min.y) : 0);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  const sc = Array.isArray(s) ? s : [s, s, s];
  g.applyMatrix4(m4.compose(new T.Vector3(...p), q.setFromEuler(e.set(...r)), new T.Vector3(...sc)));
  g.computeVertexNormals();
  return g;
}
export function merge(parts) {
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const out = new T.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const arr = new Float32Array(n * 3); let o = 0;
    for (const g of parts) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new T.BufferAttribute(arr, 3));
  }
  return out;
}
export const G = {
  box: (w = 1, h = 1, d = 1) => new T.BoxGeometry(w, h, d),
  cyl: (a = 0.5, b = 0.5, h = 1, n = 7) => new T.CylinderGeometry(a, b, h, n),
  cone: (r = 0.5, h = 1, n = 7) => new T.ConeGeometry(r, h, n),
  ball: (r = 0.5, d = 1) => new T.IcosahedronGeometry(r, d),
  ring: (r = 0.5, t = 0.1, n = 8, m = 16) => new T.TorusGeometry(r, t, n, m),
  cap: (r = 0.3, h = 0.5) => new T.CapsuleGeometry(r, h, 2, 7),
};
export const mesh = (parts, mat, shadow = true) => {
  const m = new T.Mesh(Array.isArray(parts) ? merge(parts) : parts, mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
};
export { T };
