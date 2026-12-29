// Making, visiting and changing worlds: the first question, the construction screen, postcards, comparing, decorating and the map.

import { app, fmt, pct, today, SIGN } from './state.js';
import { $, $$, attempt, bar, chips, closeSheet, confirm, err, esc, field, icon, item, on, radio, sheet, toast } from './kit.js';
import { BUILDINGS, FIXED, LIGHT, THEMES, applyEdit, describeEdit, forTheme, pickable, readWish, validate } from '../engine/blueprint.js';
import { findSpot } from '../engine/layout.js';
import { shareImage } from '../native.js';
import { hashStr, longDay } from '../util.js';
import { goalSheet, planLine } from './money.js';

const scene = (html, bind) => { const s = $('#scene'); s.innerHTML = html; s.hidden = !html; document.body.classList.toggle('clean', !!html); if (html) { const c = s.cloneNode(true); s.replaceWith(c); bind?.(c); const p = c.querySelector('.pan'); app.world?.lift(p ? Math.min(innerHeight * 0.7, p.offsetHeight) : 0); return c; } app.world?.lift(0); return s; };
export const clear = () => { scene(''); shot = null; };
export const sceneOpen = () => !$('#scene').hidden;
const LAMP = { clock: 'Your time', golden_hour: 'Golden hour', misty_morning: 'Misty morning', bright_noon: 'Noon', moonlit: 'Moonlight', underwater: 'Underwater' };

/* ---------- the wish ---------- */
const TRY = ['Travel to Japan', 'Go to Africa with my friends', 'Buy a motorcycle', 'Learn scuba diving', 'Build a gaming PC', 'Buy my first house'];
let typing = 0;
export function wish({ first = false, text = '', shared = false } = {}) {
  app.world?.setMode('orbit'); if (first) { app.world?.sync([{ id: 'dream', bp: forTheme('japan', 'Dream', 7), progress: 1 }]); app.world?.focusOn('dream', { instant: true, dist: 66, pitch: 0.34 }); }
  scene(`<div class="hero">${first ? '' : `<button class="rb" data-a="x" aria-label="Back">${icon('back')}</button>`}<h1>What are you looking forward to?</h1></div><div class="pan"><div class="wish"><textarea id="w" rows="1" maxlength="200" aria-label="What are you looking forward to?" placeholder="I want to travel to Japan">${esc(text)}</textarea><button class="fab" data-a="go" aria-label="Show me">${icon('go')}</button></div>${err}<div class="rail">${TRY.map((t, i) => `<button data-a="t${i}">${t}</button>`).join('')}</div>${first ? '<button class="btn txt" data-a="join">I have an invitation</button>' : ''}</div>`, r => {
    const w = $('#w', r), send = () => { const t = w.value.trim(); if (!t) { attempt(r, () => { throw Object.assign(new Error('Write a few words about it first.'), { friendly: true }); }); return; } imagineIt(t, { first, shared }); };
    on(r, { go: send, x: () => { clear(); app.go('home'); }, join: () => { finishFirst(); app.go('join'); }, ...Object.fromEntries(TRY.map((t, i) => [`t${i}`, () => { w.value = /^(travel|go|learn|build|buy)/i.test(t) ? `I want to ${t[0].toLowerCase()}${t.slice(1)}` : t; imagineIt(w.value, { first, shared }); }])) });
    w.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }); w.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => { const q = readWish(w.value); if (q.matched && app.world) showDream(q.blueprint, 1); }, 450); });
  });
}
const showDream = (bp, progress) => { const w = app.world; if (!w) return; const k = w.island('dream'); w.sync([...app.isles(), { id: 'dream', bp, progress }]); if (w.focus !== 'dream') w.focusOn('dream', { instant: !k }); else w.light(bp.lighting.style); };
// The finished world is shown first, behind the questions, so there is something to want before there is something to fill in.
export function imagineIt(text, { first = false, shared = false } = {}) {
  const q = readWish(text); let bp = q.blueprint; showDream(bp, 1); const cur = app.view.currency, year = today().slice(0, 4);
  scene(`<div class="hd"><button class="rb" data-a="x" aria-label="Back">${icon('back')}</button></div><div class="pan" style="max-height:64vh;overflow:auto"><div class="stack">${q.matched ? '' : `<p class="mut">I don't know that one by name, so pick the kind of place it feels like.</p><div class="rail">${pickable.map(k => `<button data-k="${k}" aria-pressed="${k === bp.theme}">${THEMES[k].label}</button>`).join('')}</div>`}${field('Name', `<input id="n" maxlength="40" value="${esc(q.name)}">`)}${chips('who', [['me', 'Just me'], ['us', 'With others']], shared || q.shared ? 'us' : 'me')}
    <div class="two">${field('Amount needed', `<input id="t" inputmode="decimal" placeholder="150000" autocomplete="off">`)}${field('Currency', `<select id="c">${Object.entries(SIGN).map(([k, s]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${s} ${k}</option>`).join('')}</select>`)}</div><div class="two">${field('Saved already', `<input id="s" inputmode="decimal" placeholder="0" autocomplete="off">`)}${field('By when?', `<input id="b" type="date" min="${today()}" max="${Number(year) + 40}-12-31">`)}</div></div>${err}<button class="btn" data-a="ok">Build this world</button></div>`, r => {
    if (app.view.entries && !first) $('#c', r).disabled = true;
    r.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { $$('[data-k]', r).forEach(x => x.setAttribute('aria-pressed', x === b)); bp = forTheme(b.dataset.k, $('#n', r).value, hashStr(text.toLowerCase()) >>> 1); showDream(bp, 1); } });
    on(r, { x: () => wish({ first, text, shared }), ok: b => { b.disabled = true; attempt(r, () => {
      if (!$('#c', r).disabled) app.do('settings', { currency: $('#c', r).value }); const name = $('#n', r).value.trim(), id = `g-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, seed = hashStr(id + text) >>> 1, world = validate({ ...bp, worldName: name, seed }).blueprint;
      if (radio(r, 'who') === 'us') { finishFirst(); return app.go('newShared', { name, wish: text, target: $('#t', r).value, saved: $('#s', r).value, by: $('#b', r).value || null, bp: { ...world, numberOfMembers: 1 } }); }
      app.do('createGoal', { id, name, targetText: $('#t', r).value, savedText: $('#s', r).value, by: $('#b', r).value || null, world }); if (!app.view.goals.some(g => g.id === app.view.focus && g.status === 'ACTIVE') || first) app.do('settings', { focus: id }); finishFirst(); construct({ goal: id, wish: text });
    }); b.disabled = false; } });
  });
}
function finishFirst() { if (!app.prefs.ready) { app.prefs.ready = true; app.save(); } }

/* ---------- construction ---------- */
// Nine named stages, each one ticked when its work is really finished. The job is stored, so closing the app only pauses it.
const STAGES = ['Understanding your dream', 'Exploring possible landscapes', 'Sculpting terrain', 'Creating rivers and water', 'Planting vegetation', 'Building camps and structures', 'Introducing wildlife', 'Preparing your companion', 'Finalising your world'];
export function construct(job) { app.prefs.job = { at: 0, ...job }; app.save(); return runJob(); }
let live = null;
export async function runJob() {
  const job = app.prefs.job, g = job && app.goal(job.goal); if (!g) { app.prefs.job = null; app.save(); return clear(); } const token = live = {}; let away = false, bp = app.bpOf(g); const frame = () => new Promise(f => (document.hidden ? setTimeout(f, 30) : requestAnimationFrame(() => setTimeout(f, 0))));
  const r = scene(`<div></div><div class="pan"><h2>Building ${esc(g.name)}</h2><ol class="steps" style="padding:0;margin:0;list-style:none">${STAGES.map(s => `<li>${icon('check')}${s}</li>`).join('')}</ol><p class="mut sm" id="why"></p><div class="btns"><button class="btn alt" data-a="stop">Cancel</button><button class="btn alt" data-a="away">Leave it running</button></div></div>`, q => on(q, { stop: () => { live = null; app.brain?.cancel(); app.prefs.job = null; app.save(); confirm('Stop building?', 'You can keep the goal with a simple world, or remove both.', 'Remove goal', () => { app.do('deleteGoal', { id: g.id }); clear(); app.go('home'); }); clear(); app.go('goal', g.id); }, away: () => { away = true; clear(); app.go('home'); toast('Still building. It opens from the map.'); } }));
  const stage = async i => { if (live !== token) throw 'stopped'; job.at = i; app.save(); if (!away) { $$('.steps li', r).forEach((li, k) => { li.className = k < i ? 'ok' : k === i ? 'now' : ''; }); } await frame(); }, say = t => { const w = $('#why', r); if (w && !away) w.textContent = t; };
  try {
    await stage(0); if (job.at <= 1 && job.wish && app.brain?.ready) { say('Pip is reading your wish on this phone.'); const made = await app.brain.blueprint(job.wish).catch(() => null); if (live !== token) return; if (made) { bp = validate({ ...bp, ...made, terrain: { ...bp.terrain, ...made.terrain }, wildlife: made.wildlife, seed: bp.seed, worldName: bp.worldName }).blueprint; app.do('setWorld', { id: g.id, world: bp }); } } say('');
    const { layout } = await import('../engine/layout.js'); await stage(1); const L = layout(bp); await stage(2); [0, 4, 8].forEach(v => L.terrain.height(v, v)); await stage(3); await stage(4);
    // The preview stands first. Full detail is added while it's already on screen.
    const w = app.world; if (w) { w.sync(app.isles()); } await stage(5); if (w && !away) w.focusOn(g.id, { instant: true, dist: 62 }); await stage(6); await stage(7); w?.pip.set('celebrate', 3); await stage(8); if (!g.world?.theme) app.do('setWorld', { id: g.id, world: bp });
    if (live !== token) return; live = null; app.prefs.job = null; app.save(); if (away) { toast(`${g.name} is ready`); app.draw(); return; } clear(); app.go('goal', g.id); app.world?.celebrate(bp.specialEvent); toast(app.hint('grow') ? 'It grows as you save. Drag to look round.' : `${g.name} is ready`);
  } catch (e) { if (e === 'stopped') return; console.error(e); live = null; clear(); app.go('goal', g.id); toast('Part of that world couldn\'t be built, so it uses a simpler one.'); }
}

/* ---------- postcards ---------- */
let shot = null;
export function postcard(id) {
  const w = app.world, s = app.isleInfo(id); if (!w || !s) return; w.focusOn(id); w.setMode('orbit'); w.spin(true); const h = app.prefs.share; const lights = ['clock', ...LIGHT.filter(l => l !== 'clock' && (l !== 'underwater' || s.bp.theme === 'reef'))], P = { wide: 'Whole island', low: 'Low', close: 'Close', top: 'From above', far: 'Far away' }; let style = s.bp.lighting.style;
  shot = { id }; scene(`<div class="hd"><button class="rb" data-a="x" aria-label="Back">${icon('back')}</button><h2>${esc(s.name)}</h2><button class="rb" data-a="walk" aria-label="Walk around in it">${icon('stand')}</button></div><div class="pan"><div class="rail" aria-label="Camera">${Object.entries(P).map(([k, l], i) => `<button data-c="${k}" aria-pressed="${!i}">${l}</button>`).join('')}</div><div class="rail" aria-label="Light">${lights.map(k => `<button data-l="${k}" aria-pressed="${k === style}">${LAMP[k]}</button>`).join('')}</div><div class="btns"><button class="btn alt" data-a="party">${icon('spark')}Play its moment</button><button class="btn" data-a="share">${icon('share')}Share</button></div></div>`, r => {
    r.addEventListener('click', e => { const c = e.target.closest('[data-c]'), l = e.target.closest('[data-l]'), b = c || l; if (!b) return; $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b)); if (c) w.view(c.dataset.c); else w.light(style = l.dataset.l); });
    on(r, { x: () => { clear(); w.light(s.bp.lighting.style); app.draw(); }, walk: () => { clear(); w.light(s.bp.lighting.style); w.setMode('walk'); app.draw(); }, party: () => w.celebrate(s.bp.specialEvent), share: () => shareCard(s) });
  }); return h;
}
export function drawCard(s, W = 1200, H = 1500, h = app.prefs.share) {
  const hide = h.avatar ? [] : ['people', 'pip'], pic = app.world.capture(W, H, { hide }), c = pic.getContext('2d'), lines = []; const g = c.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, 'rgba(18,36,32,0)'); g.addColorStop(1, 'rgba(18,36,32,.72)'); c.fillStyle = g; c.fillRect(0, H * 0.7, W, H * 0.3); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
  if (h.name) lines.push([700, 76, s.name]); const sub = [h.place ? THEMES[s.bp.theme].label : '', h.percent ? `${s.percent}% there` : ''].filter((x, i) => x && !(i === 0 && h.name && x === s.name)).join(', '); if (sub) lines.push([600, 40, sub]); let y = H - 70; for (const [wt, sz, t] of lines.reverse()) { let k = sz; do c.font = `${wt} ${k}px Barlow, sans-serif`; while (c.measureText(t).width > W - 140 && (k -= 4) > 24); c.fillText(t, 70, y); y -= sz * 1.12; } return pic;
}
function shareCard(s) {
  const h = app.prefs.share, group = s.zone === 'together'; sheet('Share this world', `<img id="pv" alt="Preview of the picture" style="width:min(62vw,250px);justify-self:center;border-radius:14px"><div>${toggle('name', group ? 'Expedition name' : 'Name', h.name)}${toggle('place', 'Kind of place', h.place)}${toggle('percent', 'How far along it is', h.percent)}${toggle('avatar', 'Pip and people', h.avatar)}</div><p class="mut sm">Amounts are never on the picture.</p>${err}<button class="btn" data-a="ok">Share picture</button>`, r => {
    const pv = () => { $('#pv', r).src = drawCard(s, 480, 600).toDataURL('image/jpeg', 0.85); }; pv(); r.addEventListener('change', e => { const k = e.target.dataset.t; if (k) { h[k] = e.target.checked; app.save(); pv(); } }); on(r, { ok: async b => { b.disabled = true; await attempt(r, async () => { const cv = drawCard(s), blob = await new Promise(f => cv.toBlob(f, 'image/png')); await shareImage(blob, '', 'timberline-world.png'); keepMoment(s); }); b.disabled = false; closeSheet(); } }); });
}
function toggle(id, l, v) { return `<label class="tg"><b>${l}</b><input type="checkbox" role="switch" data-t="${id}" ${v ? 'checked' : ''}></label>`; }
// Small pictures for the gallery stay on this phone.
function keepMoment(s) { const src = app.world.capture(240, 240).toDataURL('image/jpeg', 0.7); app.prefs.moments = [{ day: today(), name: s.name, src }, ...app.prefs.moments].slice(0, 24); app.save(); }

/* ---------- comparing two versions ---------- */
export function compare({ goal, amount, name }) {
  const g = app.goal(goal), w = app.world, now = Math.min(1, g.saved / g.target), then = Math.max(0, (g.saved - amount) / g.target), plus = Math.min(1, (g.saved + amount) / g.target); w.focusOn(goal); w.setMode('orbit');
  const V = { now: [now, 'Now', 'What you have really saved.'], buy: [then, 'If it came out of savings', `Imagined. ${fmt(amount)} taken from this goal to buy ${name}.`], keep: [plus, 'If you moved it here', `Imagined. ${fmt(amount)} moved into this goal instead.`] };
  scene(`<div class="hd"><button class="rb" data-a="x" aria-label="Back">${icon('back')}</button><h2>${esc(g.name)}</h2><span style="width:48px"></span></div><div class="pan"><div class="rail">${Object.entries(V).map(([k, v]) => `<button data-v="${k}" aria-pressed="${k === 'now'}">${v[1]}</button>`).join('')}</div><div class="big" id="vp"></div><p class="mut" id="vt"></p></div>`, r => { const show = k => { w.imagine(V[k][0]); $('#vp', r).textContent = `${Math.floor(V[k][0] * 100)}%`; $('#vt', r).textContent = V[k][2]; $$('[data-v]', r).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === k)); }; show('now'); r.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) show(b.dataset.v); }); on(r, { x: () => { w.imagine(now); clear(); app.draw(); } }); });
}

/* ---------- decorating ---------- */
const DECOR = ['bench', 'flower_bed', 'lantern_line', 'signpost', 'well', 'flag', 'telescope', 'picket_fence', 'garden_bed', 'swing', 'hot_spring', 'treehouse', 'cabin', 'windmill', 'waterfall', 'stone_lantern', 'torii', 'zen_garden', 'beach_umbrella', 'market_stall', 'shared_tree', 'planning_table', 'observatory', 'lighthouse'];
export function decorate(id, pickId = null) {
  const w = app.world, s = app.isleInfo(id); if (!w || !s) return; if (w.focus !== id) w.focusOn(id); w.setMode('orbit'); w.view('wide'); let undo = [];
  const change = async e => { const before = app.isleInfo(id).bp, out = applyEdit(before, e); if (out.error) { toast(out.error); return false; } if (s.zone === 'together') { await app.go('propose', { id, edit: e, text: describeEdit(e, before) }); return true; } undo.push(before); app.setWorld(id, out.blueprint); return true; };
  const draw = () => { const e = w.edit.state; const r = scene(`<div class="hd"><button class="rb" data-a="x" aria-label="Done">${icon('check')}</button><h2>${e ? esc(app.names[e.asset] || 'This') : 'Decorate'}</h2><button class="rb" data-a="undo" aria-label="Undo" ${undo.length ? '' : 'disabled style="opacity:.4"'}>${icon('undo')}</button></div><div class="pan">${e ? `<p class="mut">Drag it to a new spot.</p><div class="btns"><button class="btn alt" data-a="turn">${icon('turn')}Turn</button>${FIXED.includes(e.asset) || e.asset === 'member_cabin' ? '' : `<button class="btn alt" data-a="del">${icon('trash')}Remove</button>`}</div><div class="btns"><button class="btn alt" data-a="no">Cancel</button><button class="btn" data-a="put">${s.zone === 'together' ? 'Suggest it' : 'Put it here'}</button></div>` : `<p class="mut">Tap something to move it, or add one of these.${s.zone === 'together' ? ' The group decides on each change.' : ''}</p><div class="rail">${DECOR.map(k => `<button data-add="${k}">${BUILDINGS[k]}</button>`).join('')}</div>${id === 'home' ? '' : `<div class="rail">${LIGHT.filter(l => l !== 'underwater').map(k => `<button data-l="${k}" aria-pressed="${k === s.bp.lighting.style}">${LAMP[k]}</button>`).join('')}</div>`}`}</div>`, q => {
    q.addEventListener('click', async ev => { const a = ev.target.closest('[data-add]'), l = ev.target.closest('[data-l]'); if (a) { const bp = app.isleInfo(id).bp, at = findSpot(bp, 'front', 2) || findSpot(bp, 'behind', 1.6); if (!at) { toast('There\'s no open ground left'); return; } const oid = `o-${Date.now().toString(36)}`; if (await change({ op: 'add', object: { id: oid, asset: a.dataset.add, ...at, scale: 1 } }) && s.zone !== 'together') { w.edit.select(oid); draw(); } } if (l) { await change({ op: 'light', style: l.dataset.l }); w.light(l.dataset.l); draw(); } });
    on(q, { x: () => { w.edit.cancel(); clear(); app.editing = null; app.draw(); }, turn: () => w.edit.rotate(Math.PI / 8), no: () => { w.edit.cancel(); draw(); }, undo: () => { const b = undo.pop(); if (b) { w.edit.cancel(); app.setWorld(id, b); draw(); } }, del: async () => { const x = w.edit.state; w.edit.cancel(); await change({ op: 'remove', id: x.id }); draw(); }, put: async () => { const x = w.edit.state; if (!x.ok) { toast('That spot is taken or wet. Try open ground.'); return; } if (s.zone === 'together') w.edit.cancel(); else w.edit.done(); if (x.changed) await change({ op: 'move', id: x.id, x: x.x, z: x.z, rot: x.rot }); draw(); } });
  }); return r; };
  app.editing = { id, tap(t) { if (t.type === 'object' && w.edit.select(t.id)) draw(); } }; if (pickId) w.edit.select(pickId); draw();
}

/* ---------- the map ---------- */
const thumbs = new Map();
export function mapSheet({ done = false } = {}) {
  const v = app.view, list = v.goals.filter(g => (done ? g.status === 'COMPLETED' : g.status !== 'COMPLETED')), sh = done ? [] : app.shared, card = (id, name, sub, p) => `<button data-a="${esc(id)}"><span class="ph" data-th="${esc(id)}" style="padding:0">${thumbs.has(id) ? `<img src="${thumbs.get(id)}" alt="">` : icon('isle')}</span><span>${esc(name)}<small>${sub}</small>${p == null ? '' : bar(p, 'thin')}</span></button>`;
  sheet(done ? 'Memory gallery' : 'Your map', `${list.length || sh.length || !done ? `<div class="isles">${done ? '' : card('home', 'Your settlement', 'Home')}${list.map(g => card(g.id, g.name, app.prefs.job?.goal === g.id ? 'Still building' : done ? (g.doneDay ? longDay(g.doneDay) : 'Completed') : `${pct(g)}%, ${planLine(g).toLowerCase()}`, g.permille)).join('')}${sh.map(x => card(x.id, x.name, `Shared, ${x.count} ${x.count === 1 ? 'person' : 'people'}`, Math.round(x.readiness * 10))).join('')}</div>` : '<p class="lead">Worlds you complete are kept here, and you can walk around them whenever you like.</p>'}${done && app.prefs.moments.length ? `<h3>Pictures you shared</h3><div class="isles">${app.prefs.moments.map(m => `<div><img src="${m.src}" alt="${esc(m.name)}" style="border-radius:16px;width:100%"><small>${esc(m.name)}, ${longDay(m.day)}</small></div>`).join('')}</div>` : ''}${done ? '' : `<button class="btn" data-a="new">New goal</button>${item('done', 'card', 'Memory gallery', `${v.goals.filter(g => g.status === 'COMPLETED').length} completed`)}`}`, r => { on(r, { new: () => { closeSheet(); app.go('wish'); }, done: () => mapSheet({ done: true }), home: () => { closeSheet(); app.go('home'); }, ...Object.fromEntries(list.map(g => [g.id, () => { closeSheet(); if (app.prefs.job?.goal === g.id) runJob(); else app.go('goal', g.id); }])), ...Object.fromEntries(sh.map(x => [x.id, () => { closeSheet(); app.go('shared', x.id); }])) }); });
}
export function rememberThumb() { const w = app.world; if (!w?.focus || w.travelling || w.mode !== 'orbit') return; try { thumbs.set(w.focus, w.capture(240, 240).toDataURL('image/jpeg', 0.72)); } catch (e) { /* a missing picture is fine */ } }
export { goalSheet, scene };
