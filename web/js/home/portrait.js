// A small turntable for the person being edited. Its own little renderer, gone when the sheet closes.
import { T } from '../engine/build.js';
import { person } from '../engine/creatures.js';
export function portrait(host, look) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true }), s = new T.Scene(), c = new T.PerspectiveCamera(30, host.clientWidth / host.clientHeight, 0.1, 50); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(host.clientWidth, host.clientHeight, false); host.append(r.domElement); s.fog = new T.FogExp2('#dbe5d6', 0.0001); const sun = new T.DirectionalLight('#fff1cf', 2.8); sun.position.set(2, 4, 5); s.add(sun, new T.HemisphereLight('#e6f0ee', '#7a7a64', 2)); c.position.set(0, 1.5, 5); c.lookAt(0, 1.05, 0);
  let p = person(look), raf = 0, last = 0, t = 0; s.add(p); p.userData.do('wave', 2); const loop = n => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (n - last) / 1000); last = n; t += dt; p.rotation.y = Math.sin(t * 0.7) * 0.7; p.userData.tick(t, dt, 0); r.render(s, c); }; raf = requestAnimationFrame(loop);
  const stop = () => { cancelAnimationFrame(raf); r.dispose(); r.forceContextLoss(); r.domElement.remove(); }; stop.set = l => { p.removeFromParent(); p = person(l); s.add(p); }; return stop;
}
