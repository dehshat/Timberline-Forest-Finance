// The valley map: parallax layers, live palette, tree growth, residents and encounters.

import { friendArt } from './road-faces.js';
import { stage, look } from './companion.js';
import { partner, hiker, figure } from './trail-art.js';
import { clamp, mix, desat, hourOf } from './util.js';
import { PALETTES, PAL_KEYS, SKY_KEYS, LEVELS, MILESTONES, COVERS, MAP_W, MAP_H, ZONES, TOWER_X } from './catalog.js';
import { SPECIES, ART } from './species.js';
import { farSVG, midSVG, mainSVG, treeSlots } from './art.js';

const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------- palette ---------- */
export function paletteAt(hour, mode = 'live') {
  if (mode === 'dusk') return { ...PALETTES.dusk };
  let i = 0;
  while (i < SKY_KEYS.length - 2 && hour >= SKY_KEYS[i + 1][0]) i++;
  const [h0, a] = SKY_KEYS[i], [h1, b] = SKY_KEYS[i + 1];
  const t = h1 > h0 ? clamp((hour - h0) / (h1 - h0)) : 0;
  const A = PALETTES[a], B = PALETTES[b], out = {};
  for (const k of PAL_KEYS) out[k] = mix(A[k], B[k], t);
  out.stars = A.stars + (B.stars - A.stars) * t;
  out.lights = A.lights + (B.lights - A.lights) * t;
  return out;
}
export function season(month) {
  return month === 11 || month <= 1 ? 'winter' : month <= 4 ? 'spring' : month <= 7 ? 'summer' : 'autumn';
}
// growth 0..1 turns burnt ground green; haze 0..1 drains color toward grey.
export function finalPalette(base, { growth = 1, haze = 0, month = 6 }) {
  const p = { ...base };
  p.hill = mix(p.burn, p.hill, 0.25 + 0.75 * growth);
  p.meadow = mix(p.burn, p.meadow, 0.15 + 0.85 * growth);
  p.ground = mix(p.char, p.ground, 0.35 + 0.65 * growth);
  const s = season(month);
  if (s === 'spring' || s === 'summer') p.aspen = mix(p.aspen, p.pine2, 0.45);
  if (s === 'winter') { p.aspen = mix(p.aspen, p.snow, 0.35); p.meadow = mix(p.meadow, p.snow, 0.12); p.ground = mix(p.ground, p.snow, 0.08); }
  if (haze > 0) {
    for (const k of PAL_KEYS) p[k] = mix(desat(p[k], haze * 0.75), '#8f877b', haze * 0.16);
  }
  return p;
}

/* ---------- the map component ---------- */
export function createMap(root, handlers = {}) {
  root.classList.add('map');
  root.innerHTML = `
<div class="sky"><div class="stars"></div><div class="orb"><i></i></div><div class="shooting"></div></div>
<div class="layer far">${farSVG()}</div>
<div class="layer mid">${midSVG()}</div>
<div class="scroller" tabindex="0" aria-label="Valley map. Drag sideways to look around."><div class="track">${mainSVG()}</div></div>
<div class="weather"></div>
<div class="smoke"></div>`;
  const $ = s => root.querySelector(s);
  const scroller = $('.scroller'), track = $('.track'), svg = $('.main'), far = $('.layer.far'), mid = $('.layer.mid');
  const party = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  party.setAttribute('class', 'trailParty');
  party.setAttribute('role', 'button');
  svg.appendChild(party);
  let previousForest, previousTrail;
  const slotEls = [...svg.querySelectorAll('.slot')];
  const byOrder = new Map(slotEls.map(el => [+el.dataset.o, el]));
  const slotData = new Map(treeSlots().map(s => [s.o, s]));
  const animalEls = Object.fromEntries([...svg.querySelectorAll('.animal')].map(el => [el.dataset.sp, el]));
  const coverEls = Object.fromEntries([...svg.querySelectorAll('.cover')].map(el => [el.dataset.cover, el]));
  const runner = svg.querySelector('.runner'), tracks = svg.querySelector('.tracks');
  let scale = 1, maxScroll = 0, farF = 0.18, midF = 0.45, raf = 0, planted = -1;

  function measure() {
    const h = root.clientHeight || 400;
    scale = h / MAP_H;
    const w = MAP_W * scale, vw = root.clientWidth || 390;
    track.style.width = w + 'px';
    maxScroll = Math.max(1, w - vw);
    farF = Math.min(0.18, Math.max(0, (900 * scale - vw) / maxScroll));
    midF = Math.min(0.45, Math.max(0, (1100 * scale - vw) / maxScroll));
    parallax();
  }
  function parallax() {
    const sl = scroller.scrollLeft;
    far.style.transform = `translate3d(${(-sl * farF).toFixed(1)}px,0,0)`;
    mid.style.transform = `translate3d(${(-sl * midF).toFixed(1)}px,0,0)`;
    handlers.onScroll?.(view());
  }
  scroller.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; parallax(); }); }, { passive: true });
  new ResizeObserver(() => measure()).observe(root);

  // Mouse drag to pan on desktop; touch uses native scrolling.
  let drag = null, dragged = false;
  scroller.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, sl: scroller.scrollLeft }; dragged = false;
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) { dragged = true; scroller.classList.add('dragging'); }
    scroller.scrollLeft = drag.sl - dx;
  });
  addEventListener('pointerup', () => { drag = null; setTimeout(() => scroller.classList.remove('dragging'), 0); });
  scroller.addEventListener('click', e => {
    if (dragged) { dragged = false; e.stopPropagation(); return; }
    if (e.target.closest('.trailFriend')) { handlers.onCompanion?.(); return; }
    if (party.contains(e.target)) { handlers.onTrail?.(); return; }
    const an = e.target.closest('.animal');
    if (an && an.classList.contains('on')) { handlers.onAnimal?.(an.dataset.sp); return; }
    const cv = e.target.closest('.cover');
    if (cv && cv.classList.contains('rustle')) handlers.onCover?.(cv.dataset.cover);
  }, true);
  scroller.addEventListener('keydown', e => {
    // Animals and the hiding spot are SVG groups with role="button", so Enter and Space need wiring by hand.
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target === party) { e.preventDefault(); handlers.onTrail?.(); return; }
      const an = e.target.closest?.('.animal.on'), cv = e.target.closest?.('.cover.rustle');
      if (an) { e.preventDefault(); handlers.onAnimal?.(an.dataset.sp); return; }
      if (cv) { e.preventDefault(); handlers.onCover?.(cv.dataset.cover); return; }
    }
    if (e.key === 'ArrowRight') { scroller.scrollBy({ left: 120, behavior: 'smooth' }); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { scroller.scrollBy({ left: -120, behavior: 'smooth' }); e.preventDefault(); }
  });

  function view() {
    const sl = scroller.scrollLeft, vw = scroller.clientWidth;
    return { x0: sl / scale, x1: (sl + vw) / scale, cx: (sl + vw / 2) / scale, scale };
  }
  function scrollToX(x, smooth = true) {
    const left = clamp(x * scale - scroller.clientWidth / 2, 0, maxScroll);
    scroller.scrollTo({ left, behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' });
  }

  /* ---------- state rendering ---------- */
  function apply(m, S, { hour = hourOf(m.now), month = new Date(m.now).getMonth(), hold = [] } = {}) {
    // palette
    const growth = Math.pow(clamp(m.trees / 100), 0.8);
    const pal = finalPalette(paletteAt(hour, S.settings.sky), { growth, haze: m.haze, month });
    const st = root.style;
    for (const k of PAL_KEYS) st.setProperty('--' + k, pal[k]);
    st.setProperty('--stars', (pal.stars * (1 - m.haze * 0.8)).toFixed(2));
    st.setProperty('--lights', pal.lights.toFixed(2));
    st.setProperty('--haze', m.haze.toFixed(2));
    root.classList.toggle('night', pal.lights > 0.5);
    root.classList.toggle('winter', season(month) === 'winter');
    root.classList.toggle('aurora-on', m.reservePct >= 1 && pal.stars > 0.6 && m.haze < 0.3);
    placeOrb(hour, S.settings.sky);

    // unlocks and milestones
    for (const L of LEVELS) root.classList.toggle('u-' + L.id, m.trees >= L.at);
    for (const ms of MILESTONES) root.classList.toggle('m-' + ms.id, m.reservePct >= ms.at);

    // trees: planting i goes into the slot with order i; age sets the size.
    // Slots in `hold` stay as stumps until growIn() animates them.
    const n = Math.min(m.plantings.length, slotEls.length), holdSet = new Set(hold);
    for (let i = 0; i < slotEls.length; i++) {
      const el = byOrder.get(i);
      if (!el) continue;
      if (i < n) {
        const age = (m.now - m.plantings[i].ts) / 864e5;
        el.classList.add('on');
        el.classList.toggle('pending', holdSet.has(i));
        el.style.setProperty('--s', age < 1 ? 0.5 : age < 4 ? 0.75 : 1);
      } else el.classList.remove('on', 'pending', 'grow');
    }
    planted = n;
    svg.querySelector('.snags').style.opacity = (1 - clamp(m.trees / 60)).toFixed(2);

    root.classList.toggle('solo', m.solo);
    const t = S.trail;
    party.setAttribute('tabindex', t ? '0' : '-1');
    party.setAttribute('aria-hidden', String(!t));
    party.setAttribute('aria-label', 'Open Echo Trail');
    if (previousForest !== S || previousTrail !== t) {
      previousTrail = t;
      previousForest = S;
      measure();
      scrollToX(t ? TOWER_X : 200, false);
    }
    if (t) {
      const sprite = (x, y, size, art, animate = false) => `<g transform="translate(${x} ${y})">
        <ellipse rx="${size * 0.38}" ry="4" fill="#0c161d" opacity=".5"/>
        <g transform="scale(${size / 96}) translate(-48 -90)"><g class="${animate ? 'trailFriend' : ''}">${art}</g></g></g>`;
      const visitor = t.guests[t.camp] || t.pages[0];
      party.innerHTML = `<rect x="535" y="390" width="148" height="80" fill="transparent"/>
        <circle cx="589" cy="439" r="65" fill="url(#glowG)"/>
        ${t.road.walker === null ? '' : sprite(513, 451, 52, friendArt(t.road.towns[t.road.walker].friend))}
        ${sprite(565, 457, 76, hiker())}
        ${sprite(610, 461, 54 + 3 * stage(t), partner(t.id, look(t)), true)}
        ${visitor ? sprite(664, 449, visitor.animal ? 46 : 68, figure(visitor)) : ''}`;
    } else party.innerHTML = '';
    // residents
    for (const sp of SPECIES) {
      const el = animalEls[sp.id], on = m.status[sp.id] === 'res';
      el.classList.toggle('on', on);
      el.setAttribute('tabindex', on ? '0' : '-1');
      el.setAttribute('aria-hidden', on ? 'false' : 'true');
    }
  }

  function placeOrb(hour, mode) {
    const orb = $('.orb');
    let x, y, moon = false;
    if (mode === 'dusk') { x = 78; y = 62; }
    else if (hour >= 6 && hour < 19.5) {
      const t = (hour - 6) / 13.5;
      x = 12 + t * 76; y = 66 - Math.sin(Math.PI * t) * 52;
    } else {
      moon = true;
      const t = ((hour + 24 - 19.5) % 24) / 10.5;
      x = 14 + t * 72; y = 60 - Math.sin(Math.PI * t) * 44;
    }
    orb.style.left = x.toFixed(1) + '%';
    orb.style.top = y.toFixed(1) + '%';
    orb.classList.toggle('moon', moon);
  }

  /* ---------- new growth ---------- */
  function growIn(orders) {
    orders.forEach((o, k) => {
      const el = byOrder.get(o);
      if (!el) return;
      el.classList.remove('pending');
      if (reduceMotion()) return;
      el.style.setProperty('--d', (k * 0.16).toFixed(2) + 's');
      el.classList.add('grow');
      setTimeout(() => el.classList.remove('grow'), 2400 + k * 160);
    });
  }
  function freshSlotsCenter(orders) {
    const xs = orders.map(o => slotData.get(o)?.x).filter(x => x != null).sort((a, b) => a - b);
    return xs.length ? xs[Math.floor(xs.length / 2)] : null;
  }

  /* ---------- encounters ---------- */
  const GROUND_Y = 486;
  function artG(id, s) {
    const [w, h] = ART[id].vb;
    return { html: `<g transform="translate(${(-w * s / 2).toFixed(1)},${(-h * s).toFixed(1)}) scale(${s})">${ART[id].svg}</g>`, w: w * s, h: h * s };
  }
  function runScale(id) { return { eagle: 0.55, bear: 0.85, stag: 0.68, goat: 0.62, heron: 0.62, owl: 0.7 }[id] || 0.7; }

  // The animal dashes across the visible part of the map. Resolves when it is gone.
  function runAcross(id, dir) {
    return new Promise(resolve => {
      const v = view(), a = artG(id, runScale(id));
      const flip = dir === 'w' ? -1 : 1;
      const y = id === 'eagle' ? 150 : id === 'owl' ? 380 : GROUND_Y;
      runner.innerHTML = `<g class="run-body"><g transform="scale(${flip},1)"><g class="hop">${a.html}</g></g></g>`;
      const body = runner.firstElementChild;
      const from = dir === 'e' ? v.x0 - 40 : v.x1 + 40, to = dir === 'e' ? v.x1 + 50 : v.x0 - 50;
      if (animalEls[id]) animalEls[id].classList.add('away');
      if (reduceMotion() || !body.animate) { runner.innerHTML = ''; resolve(to); return; }
      const dur = Math.max(1600, Math.abs(to - from) * 5.2);
      const anim = body.animate([{ transform: `translate(${from}px,${y}px)` }, { transform: `translate(${to}px,${y}px)` }], { duration: dur, easing: 'cubic-bezier(.35,.1,.6,.95)' });
      anim.onfinish = () => { runner.innerHTML = ''; resolve(to); };
    });
  }
  function showTracks(fromX, cover, dir) {
    const c = COVERS.find(x => x.id === cover);
    if (!c) return;
    const step = 22, prints = [];
    const a = dir === 'e' ? Math.min(fromX, c.x) : Math.max(fromX, c.x);
    const b = c.x + (dir === 'e' ? -20 : 20);
    const n = Math.min(80, Math.floor(Math.abs(b - a) / step));
    for (let i = 0; i <= n; i++) {
      const x = a + (b - a) * (i / Math.max(1, n)), y = GROUND_Y - 4 + (i % 2 ? 3 : -1) + Math.sin(x / 70) * 2;
      prints.push(`<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${dir === 'e' ? 1 : -1},1)"><ellipse cx="0" cy="0" rx="1.9" ry="1.2"/><circle cx="2.4" cy="-1.3" r=".6"/><circle cx="2.6" cy=".2" r=".6"/><circle cx="2.2" cy="1.5" r=".55"/></g>`);
    }
    tracks.innerHTML = prints.join('');
    tracks.classList.add('on');
  }
  // Only the spot where something is hiding can be tapped or focused.
  function setHiding(cover, on = true, label = 'Check the hiding spot') {
    for (const [id, el] of Object.entries(coverEls)) {
      const hiding = on && id === cover;
      el.classList.toggle('rustle', hiding);
      el.classList.remove('nudge');
      if (hiding) { el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('aria-label', label); }
      else { el.removeAttribute('role'); el.removeAttribute('tabindex'); el.removeAttribute('aria-label'); }
    }
  }
  function nudgeCover(cover) {
    const el = coverEls[cover];
    if (!el?.classList.contains('rustle')) return;
    el.focus({ preventScroll: true });
    el.classList.remove('nudge');
    void el.getBoundingClientRect();
    el.classList.add('nudge');
    setTimeout(() => el.classList.remove('nudge'), 1200);
  }
  function reveal(cover, id) {
    return new Promise(resolve => {
      const c = COVERS.find(x => x.id === cover);
      const a = artG(id, runScale(id));
      setHiding(null, false);
      tracks.classList.remove('on');
      runner.innerHTML = `<g class="peek" transform="translate(${c.x},${c.y - 2})"><g class="peek-in">${a.html}</g></g>`;
      const g = runner.querySelector('.peek-in');
      if (reduceMotion() || !g.animate) { setTimeout(() => { runner.innerHTML = ''; resolve(); }, 900); return; }
      const anim = g.animate([
        { transform: 'translateY(10px)', opacity: 0 },
        { transform: 'translateY(-14px)', opacity: 1, offset: 0.25 },
        { transform: 'translateY(-14px)', opacity: 1, offset: 0.8 },
        { transform: 'translateY(-8px)', opacity: 0 },
      ], { duration: 2400, easing: 'ease-out' });
      anim.onfinish = () => { runner.innerHTML = ''; resolve(); };
    });
  }
  function setAway(id) {
    for (const [k, el] of Object.entries(animalEls)) el.classList.toggle('away', k === id);
  }
  function clearEncounter() {
    setHiding(null, false);
    tracks.innerHTML = '';
    tracks.classList.remove('on');
    runner.innerHTML = '';
    for (const el of Object.values(animalEls)) el.classList.remove('away');
  }
  function coverToClient(cover) {
    const c = COVERS.find(x => x.id === cover), r = scroller.getBoundingClientRect();
    return { x: r.left + c.x * scale - scroller.scrollLeft, y: r.top + c.y * scale };
  }

  /* ---------- snow ---------- */
  function setSnow(on) {
    const w = $('.weather');
    if (!on || reduceMotion()) { w.innerHTML = ''; return; }
    if (w.childElementCount) return;
    let h = '';
    for (let i = 0; i < 34; i++) {
      const left = (i * 37) % 100, size = 1.5 + (i % 3), dur = 7 + (i % 5) * 1.6, delay = -(i * 0.9) % dur;
      h += `<i style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s,${(dur / 2.2).toFixed(1)}s;animation-delay:${delay.toFixed(1)}s,${(delay / 2).toFixed(1)}s"></i>`;
    }
    w.innerHTML = h;
  }

  measure();
  return {
    root, scroller, apply, measure, view, scrollToX, runAcross, showTracks, setHiding, nudgeCover, setAway, reveal, clearEncounter, coverToClient,
    growIn, freshSlotsCenter, setSnow, planted: () => planted, zoneAt: x => ZONES.find(z => x >= z.x0 && x < z.x1) || ZONES[3], towerX: TOWER_X,
  };
}
