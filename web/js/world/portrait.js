// Still portraits of the 3D models for cards. One small renderer is made, used once per model and released.

import { T, U, paletteAt } from './gfx.js';
import { ANIMAL, COMPANION, ranger } from './fauna.js';
import { beacon, camp } from './props.js';
import { customer, goods, quill } from './places.js';

const cache = {};
const MAKE = {
  ...ANIMAL, ...COMPANION, ranger, silas: quill, tower: () => { const t = camp().pop(3); t.visible = true; return t; },
  beaconLit: () => { const b = beacon(); b.userData.setLit(true); b.children.filter(c => c.isMesh && c.geometry.type === 'CylinderGeometry').forEach(c => { c.visible = false; }); return b; },
  ...Object.fromEntries([1, 2, 3, 4, 5].map(n => ['camp' + n, () => { const c = camp(); c.setLevel(n); return c.group; }])),
};
// 'cast:silas' is the same model again, closer and larger, for the story. 'goods:tags' is a stall's table, 'who:7' one customer and 'who:7:3' a group.
const made = id => { const [k, a, n] = id.split(':'); return k === 'cast' ? MAKE[a]() : k === 'goods' ? goods(a) : k === 'who' ? customer(Number(a), Number(n) || 1) : MAKE[id](); };
export function portraits(ids, size = 220) {
  const need = ids.filter(i => !(i in cache));
  if (need.length) {
    if (need[0].startsWith('cast')) size = 640;
    let r;
    try {
      r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size, false);
      const keep = [U.uRim.value.clone(), U.uHaze.value, U.uFog.value.clone()], p = paletteAt(12);
      U.uRim.value.set('#fff2d0').multiplyScalar(0.7); U.uHaze.value = 0; U.uFog.value.set(0, 0);
      for (const id of need) {
        const s = new T.Scene(), o = made(id); s.fog = new T.Fog('#fff', 1, 2);
        const h = new T.HemisphereLight(p.hs, p.hg, 2.1), d = new T.DirectionalLight(p.sun, 3); d.position.set(3, 5, 4); s.add(o, h, d);
        o.userData.tick?.(0.4, 0.016, 0); o.rotation.y = id.startsWith('camp') ? 0 : id.startsWith('goods') ? 0.3 : id.startsWith('who') ? 0.35 : 0.62; o.updateMatrixWorld(true);
        const box = new T.Box3(); o.traverseVisible(m => { if (m.isMesh) box.expandByObject(m); });
        const c = box.getCenter(new T.Vector3()), rad = box.getSize(new T.Vector3()).length() / 2, cam = new T.PerspectiveCamera(28, 1, 0.1, 200);
        const k = rad / Math.sin(0.244) * (id.startsWith('camp') ? 0.74 : 0.86); cam.position.set(c.x, c.y + k * (id.startsWith('camp') ? 0.36 : 0.16), c.z + k); cam.lookAt(c);
        if (id === 'cast:silas') { cam.position.set(0, 1.95, 4.1); cam.lookAt(0, 1.55, 0); }
        r.render(s, cam); cache[id] = r.domElement.toDataURL('image/png');
        s.traverse(m => m.geometry?.dispose());
      }
      U.uRim.value.copy(keep[0]); U.uHaze.value = keep[1]; U.uFog.value.copy(keep[2]);
    } catch { need.forEach(i => { cache[i] ??= ''; }); }
    r?.dispose(); r?.forceContextLoss();
  }
  return Object.fromEntries(ids.map(i => [i, cache[i]]));
}
