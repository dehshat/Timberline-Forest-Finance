// The ranger, three companions and ten wild species, built from the same few parts.

import { T, G, part, mesh, solid, lerp } from './gfx.js';

const mat = solid({ rim: 0.5 }), matD = solid({ rim: 0.5, side: T.DoubleSide });
const M = p => mesh(p, mat);
const pivot = (x, y, z, ...kids) => { const g = new T.Group(); g.position.set(x, y, z); g.add(...kids); return g; };
const eye = (x, y, z, s = 0.045) => [part(G.ball(s, 1), '#14191c', [x, y, z]), part(G.ball(s, 1), '#14191c', [-x, y, z]), part(G.ball(s * 0.35, 0), '#ffffff', [x + s * 0.3, y + s * 0.4, z + s * 0.75]), part(G.ball(s * 0.35, 0), '#ffffff', [-x + s * 0.3, y + s * 0.4, z + s * 0.75])];

/* ---------- ranger ---------- */
export function ranger() {
  const g = new T.Group(), body = new T.Group(); g.add(body);
  body.add(M([
    part(G.cyl(0.27, 0.36, 0.72, 8), ['#2f5f58', '#4c8a78'], [0, 1.12, 0]), part(G.cyl(0.37, 0.34, 0.12, 8), '#6b4a35', [0, 0.8, 0]), part(G.box(0.12, 0.1, 0.04), '#f0c060', [0, 0.8, 0.35]),
    part(G.cyl(0.17, 0.27, 0.17, 7), '#e07a55', [0, 1.52, 0]), part(G.cone(0.13, 0.26, 3), '#e07a55', [0, 1.38, 0.24], [Math.PI, 0, 0], [1, 1, 0.5]),
    part(G.box(0.46, 0.6, 0.26), ['#a3532f', '#e0964e'], [0, 1.14, -0.4], [0, 0, 0], 1, 0.04), part(G.cap(0.11, 0.4), '#ece0c0', [0, 1.52, -0.4], [0, 0, 1.571]), part(G.box(0.3, 0.2, 0.08), '#c9783e', [0, 1, -0.56]),
    part(G.box(0.07, 0.62, 0.05), '#8a4a2c', [0.17, 1.2, 0.27], [0.12, 0, 0]), part(G.box(0.07, 0.62, 0.05), '#8a4a2c', [-0.17, 1.2, 0.27], [0.12, 0, 0]),
  ]));
  const head = pivot(0, 1.58, 0, M([
    part(G.ball(0.27, 2), ['#d99b70', '#f0bd92'], [0, 0.22, 0], [0, 0, 0], [1, 1.02, 0.96]), part(G.ball(0.285, 2), '#4a2f22', [0, 0.27, -0.05], [0, 0, 0], [1, 0.98, 0.95]), ...eye(0.1, 0.22, 0.235, 0.036), part(G.ball(0.045, 0), '#dd9a72', [0, 0.16, 0.27]),
    part(G.cyl(0.55, 0.58, 0.055, 14), ['#8f7a4c', '#c4ab70'], [0, 0.38, 0], [-0.06, 0, 0]), part(G.cyl(0.2, 0.29, 0.3, 9), ['#a08a58', '#d6bf84'], [0, 0.54, 0], [-0.06, 0, 0], 1, 0.03), part(G.cyl(0.295, 0.3, 0.075, 9), '#4c3a2b', [0, 0.43, 0], [-0.06, 0, 0]),
  ]));
  const limb = (c, h, r, tip) => M([part(G.cyl(r, r * 0.85, h, 6), c, [0, -h / 2, 0]), tip]);
  const leg = x => pivot(x, 0.78, 0, limb(['#37444e', '#55636c'], 0.6, 0.13, part(G.box(0.2, 0.17, 0.36), ['#3b2a20', '#6b4a35'], [0, -0.68, 0.05])));
  const arm = x => pivot(x, 1.42, 0, limb(['#3a7063', '#4c8a78'], 0.52, 0.095, part(G.ball(0.1, 1), '#e8b088', [0, -0.57, 0])));
  const L = leg(0.16), R = leg(-0.16), A = arm(0.36), B = arm(-0.36); A.rotation.z = 0.14; B.rotation.z = -0.14;
  body.add(head, L, R, A, B);
  let ph = 0, act = 0;
  g.userData = {
    act() { act = 1; },
    tick(t, dt, v) {
      ph += dt * (4 + v * 1.5); const w = Math.min(1, v / 4), s = Math.sin(ph) * 0.75 * w;
      L.rotation.x = s; R.rotation.x = -s; A.rotation.x = -s * 0.8; B.rotation.x = s * 0.8;
      body.position.y = Math.abs(Math.cos(ph)) * 0.07 * w + Math.sin(t * 1.8) * 0.012; body.rotation.x = 0.1 * w; head.rotation.y = Math.sin(t * 0.6) * 0.25 * (1 - w);
      if (act > 0) { act = Math.max(0, act - dt * 1.5); const k = Math.sin(act * Math.PI); body.rotation.x += k * 0.55; A.rotation.x -= k * 1.5; B.rotation.x -= k * 1.5; }
    },
  };
  return g;
}

/* ---------- four-legged animals ---------- */
// s size, body [length, girth], leg height, neck rise, colours, ears, tail and extras
export function quad({ s = 1, len = 1, girth = 0.3, leg = 0.4, neck = 0.15, c, belly, tip, ears = 'tri', tail = 'brush', head = 0.24, snout = 0.22, sock, spots, horns, hump = 0, gait = 9 }) {
  const g = new T.Group(), b = new T.Group(); g.add(b); g.scale.setScalar(s);
  const y = leg + girth * 0.75, dark = new T.Color(c).multiplyScalar(0.72).getStyle(), P = [];
  P.push(part(G.ball(1, 2), [belly || dark, c], [0, y, -len * 0.16], [0, 0, 0], [girth, girth * 1.02, len * 0.42]), part(G.ball(1, 2), [belly || dark, c], [0, y + girth * 0.08 + hump, len * 0.2], [0, 0, 0], [girth * 0.92, girth * (1.02 + hump), len * 0.34]));
  if (spots) for (let i = 0; i < 16; i++) { const a = -1.1 + (i % 4) * 0.72, zz = -len * 0.42 + Math.floor(i / 4) * len * 0.23; P.push(part(G.ball(0.055, 0), spots, [Math.sin(a) * girth * 0.96, y + Math.cos(a) * girth * 0.96, zz], [0, 0, 0], [1, 0.6, 1.2])); }
  b.add(M(P));
  const H = [part(G.ball(head, 2), [belly || c, c], [0, 0, 0], [0, 0, 0], [0.95, 0.95, 1]), part(G.cone(head * 0.62, snout * 1.6, 7), [c, belly || c], [0, -head * 0.22, head * 0.72 + snout * 0.3], [1.571, 0, 0]), part(G.ball(head * 0.17, 1), '#1c1a1c', [0, -head * 0.17, head * 0.78 + snout]), ...eye(head * 0.56, head * 0.16, head * 0.74, head * 0.17)];
  const ear = { tri: x => part(G.cone(head * 0.36, head * 0.85, 4), [c, tip || dark], [x * head * 0.6, head * 0.98, -head * 0.1], [0, 0.785, -x * 0.25], [1, 1, 0.6]), round: x => part(G.ball(head * 0.36, 1), [c, dark], [x * head * 0.72, head * 0.76, 0], [0, 0, 0], [1, 1, 0.6]), long: x => part(G.cap(head * 0.19, head * 1.15), [c, tip || c], [x * head * 0.36, head * 1.5, -head * 0.25], [-0.25, 0, -x * 0.14], [1, 1, 0.65]), side: x => part(G.cone(head * 0.26, head * 0.95, 5), c, [x * head * 0.98, head * 0.52, -head * 0.1], [0, 0, -x * 1.1], [1, 1, 0.6]) }[ears];
  H.push(ear(1), ear(-1));
  if (horns) for (const x of [1, -1]) { if (horns === 'antler') H.push(part(G.cyl(0.016, 0.03, 0.5, 5), '#8a6a4a', [x * 0.12, head + 0.24, -0.04], [-0.2, 0, -x * 0.35]), part(G.cyl(0.012, 0.02, 0.24, 4), '#a5835f', [x * 0.22, head + 0.32, 0.04], [0.7, 0, -x * 0.3])); else H.push(part(G.cone(0.05, 0.5, 6), ['#4a4440', '#8d857c'], [x * 0.09, head + 0.2, -0.1], [-0.55, 0, -x * 0.1])); }
  const hy = y + neck + girth * 0.5, hz = len * 0.5 + head * 0.35, hd = pivot(0, hy, hz, M(H)); b.add(hd);
  if (neck > 0.1) { const nl = Math.hypot(neck + girth * 0.4, head); b.add(M([part(G.cyl(head * 0.62, girth * 0.7, nl + 0.15, 7), [belly || c, c], [0, y + (hy - y) * 0.5, len * 0.42], [0.5, 0, 0])])); }
  const T1 = { brush: () => [part(G.ball(1, 2), [c, c], [0, 0.08, -0.24], [0.3, 0, 0], [0.13, 0.13, 0.32]), part(G.ball(1, 1), tip || c, [0, 0.17, -0.5], [0.3, 0, 0], [0.1, 0.1, 0.15])], puff: () => [part(G.ball(0.11, 1), tip || '#fff', [0, 0.04, -0.05])], long: () => [part(G.cyl(0.05, 0.07, 0.65, 6), c, [0, 0, -0.32], [-1.25, 0, 0]), part(G.ball(0.08, 1), tip || dark, [0, 0.1, -0.66], [0, 0, 0], [1, 1, 1.6])], flat: () => [part(G.cone(0.12, 0.7, 6), [c, dark], [0, -0.06, -0.33], [-1.75, 0, 0], [1, 1, 0.6])] }[tail]();
  const tl = pivot(0, y + girth * 0.35, -len * 0.55, M(T1)); b.add(tl);
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => { const p = pivot(x * girth * 0.55, leg + girth * 0.3, z * len * 0.29, M([part(G.cyl(girth * 0.27, girth * 0.19, leg + girth * 0.3, 6), [sock || dark, c], [0, -(leg + girth * 0.3) / 2, 0]), part(G.ball(girth * 0.24, 1), sock || dark, [0, -leg - girth * 0.2, 0.03], [0, 0, 0], [1, 0.6, 1.3])])); b.add(p); return p; });
  let ph = Math.random() * 9;
  g.userData.tick = (t, dt, v) => {
    ph += dt * (2 + v * gait * 0.28 / s); const w = Math.min(1, v / 1.5), k = Math.sin(ph) * 0.65 * w;
    legs[0].rotation.x = legs[3].rotation.x = k; legs[1].rotation.x = legs[2].rotation.x = -k;
    b.position.y = Math.abs(Math.sin(ph)) * 0.09 * w; tl.rotation.y = Math.sin(t * 2.4 + ph) * 0.3; tl.rotation.x = w * 0.2;
    hd.rotation.y = Math.sin(t * 0.7 + s * 9) * 0.45 * (1 - w); hd.rotation.x = Math.sin(t * 0.43 + s * 5) * 0.16 * (1 - w);
  };
  return g;
}

/* ---------- birds ---------- */
export function bird({ s = 1, c, belly, wing, beak = '#e9a23b', beakL = 0.2, legs = 0, tufts, crest, fly = 0, span = 0.7, face }) {
  const g = new T.Group(), b = new T.Group(); g.add(b); g.scale.setScalar(s);
  const y = 0.34 + legs;
  const P = [part(G.ball(1, 2), [belly, c], [0, y, 0], [0.35, 0, 0], [0.24, 0.32, 0.27]), part(G.ball(0.2, 2), c, [0, y + 0.42, 0.1]), part(G.cone(0.055, beakL, 5), beak, [0, y + 0.4, 0.27 + beakL / 2], [1.571, 0, 0]), ...eye(0.1, y + 0.47, 0.25, 0.04), part(G.box(0.2, 0.04, 0.34), wing, [0, y - 0.12, -0.34], [0.5, 0, 0])];
  if (face) P.push(...[1, -1].map(x => part(G.ball(0.1, 1), face, [x * 0.085, y + 0.46, 0.2], [0, 0, 0], [1, 1, 0.5])));
  if (tufts) P.push(...[1, -1].map(x => part(G.cone(0.05, 0.16, 4), c, [x * 0.12, y + 0.65, 0.06], [0, 0, -x * 0.3])));
  if (crest) P.push(part(G.cone(0.07, 0.34, 4), crest, [0, y + 0.55, -0.14], [-1.1, 0, 0]));
  for (const x of [1, -1]) P.push(part(G.cyl(0.018, 0.018, legs + 0.16, 4), beak, [x * 0.08, (legs + 0.16) / 2, 0]), part(G.box(0.08, 0.02, 0.14), beak, [x * 0.08, 0.01, 0.04]));
  b.add(M(P));
  if (legs > 0.3) b.add(M([part(G.cyl(0.05, 0.08, 0.4, 6), c, [0, y + 0.24, 0.09])]));
  const W = [1, -1].map(x => { const w = pivot(x * 0.2, y + 0.1, 0, mesh([part(G.ball(1, 1), [wing, c], [x * span * 0.45, 0, -0.04], [0, 0, 0], [span * 0.5, 0.035, 0.19]), part(G.ball(1, 1), wing, [x * span * 0.8, 0, -0.1], [0, x * 0.4, 0], [span * 0.3, 0.025, 0.12])], matD)); b.add(w); return w; });
  g.userData.tick = (t, dt, v) => {
    const air = fly || v > 0.6; const f = air ? Math.sin(t * (fly > 2 ? 2.2 : 13)) * (fly > 2 ? 0.22 : 0.75) : 0;
    W[0].rotation.z = air ? f : -1.35; W[1].rotation.z = air ? -f : 1.35; W.forEach(w => w.scale.setScalar(air ? 1 : 0.72));
    b.position.y = fly + (fly ? Math.sin(t * 1.7) * 0.15 : v > 0.6 ? 0.5 : 0); b.rotation.x = air ? 0.35 : 0; b.rotation.y = air ? 0 : Math.sin(t * 0.5 + s) * 0.3;
  };
  return g;
}

export const ANIMAL = {
  hare: () => quad({ s: 0.62, len: 0.8, girth: 0.3, leg: 0.2, neck: 0.12, c: '#d9cbb5', belly: '#f7f2e8', ears: 'long', tip: '#5a4a40', tail: 'puff', head: 0.23, snout: 0.09 }),
  fox: () => quad({ s: 0.95, len: 1, girth: 0.24, leg: 0.36, neck: 0.14, c: '#dd7135', belly: '#f7ead8', tip: '#fdf6ea', ears: 'tri', tail: 'brush', head: 0.22, snout: 0.24, sock: '#3a2a26' }),
  deer: () => quad({ s: 1.35, len: 1.15, girth: 0.27, leg: 0.75, neck: 0.5, c: '#b0774a', belly: '#e6c8a0', tip: '#fff', ears: 'side', tail: 'puff', head: 0.18, snout: 0.2, horns: 'antler' }),
  owl: () => bird({ s: 1.15, c: '#8a6748', belly: '#e2cba4', wing: '#6a4c35', beakL: 0.08, tufts: true, face: '#f1e2c4' }),
  otter: () => quad({ s: 0.85, len: 1.15, girth: 0.24, leg: 0.16, neck: 0.1, c: '#6f4d39', belly: '#d8bd9a', ears: 'round', tail: 'flat', head: 0.21, snout: 0.09 }),
  heron: () => bird({ s: 1.45, c: '#8398ab', belly: '#eef0ee', wing: '#4f6379', beakL: 0.42, legs: 0.62, crest: '#2b3440' }),
  goat: () => quad({ s: 1.3, len: 1, girth: 0.36, leg: 0.5, neck: 0.32, c: '#eeeae0', belly: '#d9d2c2', ears: 'side', tail: 'puff', head: 0.2, snout: 0.19, horns: 'curve' }),
  eagle: () => bird({ s: 1.7, c: '#5d4231', belly: '#7d5a40', wing: '#3e2c22', beakL: 0.16, fly: 6, span: 1.35 }),
  bear: () => quad({ s: 1.7, len: 1.25, girth: 0.47, leg: 0.42, neck: 0.12, c: '#6d4a35', belly: '#543728', ears: 'round', tail: 'puff', tip: '#6d4a35', head: 0.3, snout: 0.2, hump: 0.1 }),
  leopard: () => quad({ s: 1.25, len: 1.2, girth: 0.28, leg: 0.42, neck: 0.16, c: '#d6d5d0', belly: '#f6f4ee', ears: 'round', tail: 'long', tip: '#4c4c52', head: 0.23, snout: 0.12, spots: '#5b5b62' }),
};
export const COMPANION = {
  marten: () => quad({ s: 0.72, len: 1.05, girth: 0.23, leg: 0.24, neck: 0.13, c: '#8a5433', belly: '#f2bd72', tip: '#4c2e20', ears: 'round', tail: 'brush', head: 0.22, snout: 0.13, sock: '#4c2e20' }),
  pika: () => quad({ s: 0.62, len: 0.66, girth: 0.32, leg: 0.12, neck: 0.1, c: '#b59a78', belly: '#efe0c4', tip: '#b59a78', ears: 'round', tail: 'puff', head: 0.27, snout: 0.07 }),
  kingfisher: () => bird({ s: 0.8, c: '#2f8fb0', belly: '#f09a4e', wing: '#1f6688', beak: '#3a3a40', beakL: 0.36, fly: 1.5, span: 0.5, crest: '#1f6688' }),
};
export const turn = (o, dir, k) => { let d = dir - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y = lerp(o.rotation.y, o.rotation.y + d, k); };
