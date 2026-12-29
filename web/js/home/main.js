// Boot, the controls over the world, and getting from one place to another.

import { app, clamp, fmt, pct, quality, today } from './state.js';
import { $, $$, attempt, bar, closeSheet, confirm, err, esc, icon, item, on, pipFace, sheet, toast } from './kit.js';
import { BUILDINGS, forTheme, validate } from '../engine/blueprint.js';
import { sheetOpen } from '../ui.js';
import * as money from './money.js';
import * as worlds from './worlds.js';
import * as me from './me.js';
import * as pip from './pip.js';
import * as together from './together.js';
import * as native from '../native.js';
import { daysBetween } from '../util.js';

app.names = { ...BUILDINGS, member_cabin: 'Member cabin' };
app.hint = k => { if (app.prefs.hints[k]) return false; app.prefs.hints[k] = 1; app.save(); return true; };
const inside = forTheme('interior', 'Inside', 5);
// Everything that can be visited, in one shape whatever it is.
app.isleInfo = id => { const g = app.goal(id), s = app.shared.find(x => x.id === id); return g ? { id, name: g.name, bp: app.bpOf(g), progress: Math.min(1, g.permille / 1000), percent: pct(g), zone: 'solo' } : s ? { id, name: s.name, bp: s.bp, progress: s.readiness / 100, percent: Math.floor(s.readiness), zone: 'together' } : id === 'home' ? { id, name: 'Your settlement', bp: app.prefs.home, progress: 1, zone: 'home' } : id === 'inside' ? { id, name: 'Inside', bp: inside, progress: 1, zone: 'home' } : null; };
app.isles = () => [app.isleInfo('home'), ...app.view.goals.filter(g => app.prefs.job?.goal !== g.id || app.prefs.job.at > 3).map(g => app.isleInfo(g.id)), ...app.shared.map(s => app.isleInfo(s.id))].map(({ id, bp, progress, zone }) => ({ id, bp, progress, zone }));
app.setWorld = (id, bp) => { if (id === 'home') { app.prefs.home = bp; app.save(); app.changed(); } else app.do('setWorld', { id, world: bp }); };

/* ---------- going places ---------- */
const GO = {
  home: () => land('home'), goal: id => land(id), inside: () => { app.world?.sync([...app.isles(), { id: 'inside', bp: inside, progress: 1, zone: 'inside' }]); land('inside'); app.world?.zoomTo(38); },
  wish: o => worlds.wish(o), card: id => worlds.postcard(id), compare: o => worlds.compare(o), decorate: (id, p) => worlds.decorate(id, p), pip: q => pip.open(q),
  shared: id => together.visit(id), join: c => together.join(c), newShared: o => together.create(o), propose: o => together.propose(o), together: () => together.arrive(), solo: () => side('solo'),
};
app.go = (where, arg) => GO[where]?.(arg);
function land(id) {
  const s = app.isleInfo(id); if (!s) return land('home'); if (worlds.sceneOpen()) worlds.clear(); closeSheet(); app.editing = null; if (s.zone !== 'together' && app.net?.leaveWorld) app.net.leaveWorld(); app.prefs.focus = id === 'inside' ? 'home' : id; const to = s.zone === 'together' ? 'together' : 'solo';
  const w = app.world; if (w) { if (w.side !== to) { app.prefs.side = to; app.save(); w.sync(app.isles()); draw(); return w.travel(to, id).then(() => { draw(); }); } w.focusOn(id); if (id === 'home') w.light(app.prefs.light); } app.prefs.side = to; app.save(); if (app.goal(id)?.status === 'ACTIVE' && app.view.focus !== id) app.do('settings', { focus: id }); else draw(); return Promise.resolve(); }
app.land = land;
async function side(to) { if (app.world?.travelling) return; if (to === app.prefs.side) return; if (to === 'together') return together.arrive(); app.prefs.side = 'solo'; const id = app.goal(app.prefs.last) ? app.prefs.last : 'home'; land(id); }

/* ---------- the controls ---------- */
const TOOL = (id, ic, l) => `<button data-a="${id}">${icon(ic)}${l}</button>`;
function draw() {
  const p = app.prefs, w = app.world, id = p.focus, s = app.isleInfo(id) || app.isleInfo('home'), g = app.goal(id), two = p.side === 'together', walking = w?.mode === 'walk'; document.body.classList.toggle('lefty', p.stick === 'right'); if (w?.focus === 'inside') s.name = 'Inside your house';
  $('#who').innerHTML = icon('me'); const n = app.view.candidates.length + (app.net?.unread || 0) + app.view.wants.filter(x => x.state === 'waiting' && x.until <= today()).length; $('#news').innerHTML = icon('bell'); $('#news').classList.toggle('dot', n > 0); $('#news').setAttribute('aria-label', n ? `Activity, ${n} waiting` : 'Activity');
  $('#sides').classList.toggle('tog', two); $$('#sides button').forEach(b => b.setAttribute('aria-selected', (b.dataset.side === 'together') === two));
  $('#place').innerHTML = two && s.zone === 'together' ? `<b>${esc(s.name)}</b><span>${Math.floor(s.percent)}% ready</span>${bar(s.percent * 10)}` : g ? `<b>${esc(g.name)}</b><span>${pct(g)}% saved${g.status === 'PAUSED' ? ', paused' : g.status === 'COMPLETED' ? ', complete' : g.days > 0 ? `, ${g.days} days left` : ''}</span>${bar(g.permille)}` : `<b>${esc(s.name)}</b><span>${homeLine()}</span>`;
  $('#tools').innerHTML = !w ? '' : (w.focus === 'inside' ? TOOL('out', 'home', 'Outside') : TOOL('walk', walking ? 'eye' : 'stand', walking ? 'Look' : 'Walk')) + (g || two ? TOOL('card', 'card', 'Postcard') : '') + (w.focus === 'inside' || g?.status === 'COMPLETED' ? '' : TOOL('dec', 'move', 'Arrange')) + (two && app.net?.world ? TOOL('group', 'people', 'Group') : '') + (two || id === 'home' ? '' : TOOL('home', 'home', 'Home'));
  $('#dock').innerHTML = `<button class="rb pipb" data-a="pip" aria-label="Talk to Pip">${pipFace}</button><button class="fab" data-a="add" aria-label="Add">${icon(two && s.zone === 'together' ? 'down' : 'plus')}</button><button class="rb" data-a="map" aria-label="Map of your worlds">${icon('isle')}</button>`; $('#stick').hidden = !walking; if (!walking) $('#near').hidden = true;
}
app.draw = draw;
const homeLine = () => { const v = app.view, m = v.month, a = app.active.length; if (v.budget) return m.leftToday >= 0 ? `${fmt(m.leftToday)} left for today` : `${fmt(-m.leftToday)} past today's share`; const t = v.goals.reduce((x, g) => x + g.saved, 0) + v.pool; return t ? `${fmt(t)} put aside` : a ? `${a} ${a === 1 ? 'world' : 'worlds'} growing` : 'Start with something to look forward to'; };
app.changed = cmd => { const w = app.world; if (w) { if (w.focus === 'inside' && cmd) { draw(); return; } const news = w.sync(app.isles()); if (news.length) { w.pip.set('celebrate', 4); setTimeout(() => toast(`${news[0].label} built`), 900); } } draw(); app.net?.progressChanged?.(cmd); };
$('#sides').onclick = e => { const b = e.target.closest('button'); if (b) side(b.dataset.side); }; $('#who').onclick = () => me.profile(); $('#news').onclick = () => me.activity(); $('#place').onclick = () => { const id = app.prefs.focus; if (app.prefs.side === 'together') return together.group(); if (app.goal(id)) money.goalSheet(id); else money.monthSheet(); };
on($('#dock'), { pip: () => pip.open(), add: () => (app.prefs.side === 'together' && app.net?.world ? together.contribute() : money.addMenu()), map: () => { worlds.rememberThumb(); worlds.mapSheet(); } });
on($('#tools'), { walk: () => { const w = app.world; w.setMode(w.mode === 'walk' ? 'orbit' : 'walk'); if (w.mode === 'walk' && app.hint('walk')) toast('Left stick walks. Drag anywhere else to look.'); draw(); }, card: () => worlds.postcard(app.prefs.focus), dec: () => worlds.decorate(app.prefs.focus), home: () => { app.prefs.last = app.prefs.focus; land('home'); }, out: () => land('home'), group: () => together.group() });

/* ---------- what a tap on something means ---------- */
const PLACES = {
  home: ['Go inside', () => app.go('inside')], vault: ['Open the vault', () => money.monthSheet()], gallery: ['Memory gallery', () => worlds.mapSheet({ done: true })], map_table: ['Open the map', () => { worlds.rememberThumb(); worlds.mapSheet(); }], achievements: ['Achievements', () => me.achievements()], garden_bed: ['Waiting list', () => money.wantsSheet()],
  campfire: ['Sit down', () => { app.world.act('sit', 0); if (app.prefs.side === 'together' && app.net?.world) together.chat(); else pip.open(); }], planning_table: ['Plan together', () => (app.net?.world ? together.plan() : toast('A table for planning. It\'s busier in Together.'))], shared_tree: ['Tend the tree', () => { app.world.act('wave', 2); together.act?.('tree'); toast('Watered'); }], gift_box: ['Open', () => app.world.celebrate('fireworks')], telescope: ['Look through it', () => { app.world.setMode('orbit'); app.world.view('far'); draw(); }], study_desk: ['History', () => money.historySheet()], member_cabin: ['Visit', o => together.cabin?.(o.item?.member ?? o.member)],
};
function visit(o) { const a = PLACES[o.asset]; if (a && (app.prefs.focus === 'home' || app.prefs.side === 'together' || !['home', 'garden_bed', 'achievements'].includes(o.asset))) return a[1](o); info(o); }
function info(o) { const it = o.item || app.world.island(app.world.focus)?.L.objects.find(x => x.id === o.id), n = it?.label || app.names[o.asset] || 'Something you built', id = app.world.focus, g = app.goal(id); sheet(esc(n), `<p class="lead">${it?.added ? 'You added this.' : g && it?.stage ? `This went up at ${Math.round(it.stage * 100)}% of ${esc(g.name)}.` : 'Part of this place from the start.'}</p>${id === 'inside' ? '' : `<button class="btn alt" data-a="mv">${icon('move')}Move it</button>`}`, r => on(r, { mv: () => { closeSheet(); worlds.decorate(id, o.id); } })); }
function tapped(t) { if (app.editing) return app.editing.tap(t); if (worlds.sceneOpen()) { if (t.type === 'pip') app.world.pip.set('wave', 2); return; } if (t.type === 'pip') return pip.open(); if (t.type === 'person') return together.person(t.id); if (t.type === 'island') { return t.id === 'dream' ? null : app.isleInfo(t.id)?.zone === 'together' ? together.visit(t.id) : land(t.id); } if (t.type === 'site') { const n = app.world.island(app.world.focus).next; toast(`${app.names[t.asset]} goes up at ${Math.round(n.stage * 100)}%`); return; } if (t.type === 'object') visit(t); }
let nearO = null; function near(o) { nearO = o; const n = $('#near'), a = o && PLACES[o.asset]; n.hidden = !a || app.world?.mode !== 'walk'; if (a) { n.innerHTML = `<button class="btn">${a[0]}</button>`; n.firstChild.onclick = () => visit({ ...nearO, item: nearO }); } }
/* the walk stick stays where it is */
{ const s = $('#stick'), k = s.firstElementChild; let id = null; const set = e => { const b = s.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / (b.width / 2), y = (e.clientY - b.top - b.height / 2) / (b.height / 2), m = Math.max(1, Math.hypot(x, y)); app.world?.stick(x / m, y / m); k.style.transform = `translate(${x / m * 34}px, ${y / m * 34}px)`; }, end = () => { id = null; app.world?.stick(0, 0); k.style.transform = ''; }; s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); set(e); }); s.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); }); s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end); }
/* names over people, and what Pip says out loud */
let line = null; app.pipSay = (text, secs = 5) => { line = { text, until: performance.now() + secs * 1000 }; };
function tags() { const w = app.world, t = $('#tags'); if (!w) return; const out = []; if (!w.travelling && !worlds.sceneOpen()) { for (const p of w.peerSpots()) if (p.at) out.push([p.at, esc(p.name) + (p.away ? ', away' : ''), p.away ? 'away' : '']); for (const b of app.net?.bubbles?.() || []) { const p = w.peerSpots().find(x => x.id === b.id); if (p?.at) out.push([[p.at[0], p.at[1] - 26], esc(b.text), 'bub']); } if (line) { if (performance.now() > line.until) line = null; else { const a = w.pipSpot(); if (a) out.push([a, esc(line.text), 'bub']); } } } const html = out.map(([[x, y], s, c]) => `<span class="${c}" style="left:${Math.round(clamp(x, 60, innerWidth - 60))}px;top:${Math.round(y)}px">${s}</span>`).join(''); if (html !== tags.last) t.innerHTML = tags.last = html; }

/* ---------- start ---------- */
async function startWorld() {
  const v = $('#view'); if (new URLSearchParams(location.search).has('flat')) { v.innerHTML = '<p class="nogl">This phone can\'t draw the 3D world. Your goals, spending and savings all work as usual.</p>'; return; }
  try { const { createWorld } = await import('../engine/world.js'); v.innerHTML = ''; const w = app.world = createWorld(v, { quality: quality(), calm: app.prefs.calm || undefined, saver: app.prefs.saver, look: app.prefs.look, onLost: () => toast('The picture stopped. It comes back by itself.') }); w.on({ tap: tapped, near, travel: (k, to) => { const e = $('#veil'), a = k >= 1 ? 0 : Math.max(0, 1 - Math.abs(k - 0.52) / 0.24); e.hidden = a <= 0; e.style.opacity = a; } }); w.sync(app.isles()); w.play(); clearInterval(tags.timer); tags.timer = setInterval(tags, 90); }
  catch (e) { console.warn('no 3D', e); app.world = null; v.innerHTML = '<p class="nogl">This phone can\'t draw the 3D world. Your goals, spending and savings all work as usual.</p>'; }
}
app.restartWorld = async () => { app.world?.dispose(); app.world = null; await startWorld(); app.world?.play(); land(app.prefs.focus); };
function broken(e) { sheet('Your records need a look', `<p class="lead">${e.code === 'unreadable' ? 'What\'s stored on this phone can\'t be read, so nothing has been changed or replaced.' : esc(e.message)}</p>${err}<div class="stack"><button class="btn" data-a="again">Try again</button><button class="btn alt" data-a="copy">Save a copy of the file</button><button class="btn txt" data-a="fresh">Start again with nothing</button></div>`, r => on(r, { again: () => location.reload(), copy: () => attempt(r, () => native.saveTextFile('timberline-unreadable.json', globalThis.TimberlineNative?.coreRaw?.() || localStorage.getItem('timberline.core.v1') || '')), fresh: () => { if (!confirmFresh) { confirmFresh = true; $('[data-a=fresh]', r).textContent = 'Tap again to delete what\'s there'; return; } if (globalThis.TimberlineNative?.coreReset) globalThis.TimberlineNative.coreReset(); else localStorage.removeItem('timberline.core.v1'); location.reload(); } }), { locked: true }); } let confirmFresh = false;
// A save from version 6 or earlier is brought in once, the first time 9.0 opens. The old file is left as it was.
async function bringIn() { if (app.prefs.ready || app.view.goals.length || app.view.entries) return false; try { const old = await import('../store.js'), S = old.load(); const st = S?.S || S; if (!st?.goals?.length) return false; app.do('migrate', { state: st }); app.prefs.ready = true; const themes = await import('../engine/blueprint.js'); for (const g of app.view.goals) app.core.run('setWorld', { id: g.id, world: validate({ ...themes.readWish(g.name).blueprint, worldName: g.name, seed: Math.floor(Math.random() * 2 ** 30) }).blueprint }); app.refresh(); app.save(); return true; } catch (e) { console.warn('nothing to bring in', e.code || e.message); return false; } }
async function boot() {
  try { await app.open(); } catch (e) { console.error(e); return broken(e); } const moved = await bringIn(); document.documentElement.classList.toggle('calm', !!app.prefs.calm); await startWorld(); native.ready();
  if (!app.prefs.ready) { app.prefs.focus = 'home'; draw(); worlds.wish({ first: true }); } else { if (app.prefs.side === 'together') app.prefs.side = 'solo'; land(app.goal(app.prefs.focus) ? app.prefs.focus : 'home'); if (moved) sheet('Your valley has moved', '<p class="lead">Your goals, spending and savings came with you, and each goal now has its own world. The old valley, its lessons and its story are still there, under your profile.</p><button class="btn" data-x>Look around</button>'); else if (app.prefs.job) worlds.runJob(); else greet(); }
  await Promise.all([pip.start().catch(e => console.warn('pip', e.message)), together.start().catch(e => console.warn('together', e.message))]); draw(); shared(native.consumeSharedText()); const a = native.consumeAction(); if (a) act(a);
}
function greet() { const v = app.view, due = v.wants.find(w => w.state === 'waiting' && w.until <= today()), g = app.focusGoal; app.pipSay(v.candidates.length ? `${v.candidates.length} to review` : due ? `The wait on ${due.name} is over` : g?.next ? 'Welcome back' : 'Hello again', 4); }
function shared(t) { if (!t) return; const inv = t.match(/invite[/=#]([A-Za-z0-9_-]{20,64})/); if (inv) return app.go('join', inv[1]); import('../check.js').then(({ isBank }) => { if (isBank(t)) { money.readSheet(t); } else money.checkSheet(t); }); }
const act = a => ({ check: () => money.checkSheet(), log: () => money.entrySheet('SPEND'), review: () => money.reviewSheet(), save: () => money.entrySheet('SAVE') })[a]?.();
native.onShared(shared); native.onNotice?.(m => { if (m === 'review') { app.refresh(); app.changed(); } else act(m); }); native.onResume(() => { if (!app.core) return; const old = today(); app.refresh(); draw(); app.world?.play(); if (daysBetween(old, today())) app.world?.light(app.world.focus === 'home' ? app.prefs.light : app.isleInfo(app.world.focus)?.bp.lighting.style); });
native.onBack(() => { if (sheetOpen()) { closeSheet(); return true; } if (worlds.sceneOpen()) { const b = $('#scene [data-a=x]'); if (b) { b.click(); return true; } return false; } if (app.world?.mode === 'walk') { app.world.setMode('orbit'); draw(); return true; } if (app.prefs.side === 'together') { side('solo'); return true; } if (app.prefs.focus !== 'home') { land('home'); return true; } return false; });
addEventListener('unhandledrejection', e => console.error('unhandled', e.reason?.message || e.reason)); if (/[?&]debug/.test(location.search)) globalThis.tl = app;
boot().then(() => { app.booted = true; });
