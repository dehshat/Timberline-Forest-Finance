// Boot, the valley's panel, tabs, and the glue between state, screens and world.

import { app } from './app.js';
import { $, $$, icon, closeSheet, sheet, sheetLocked, sheetOpen, toast } from './ui.js';
import * as store from './store.js';
import { BEACON_NAME, CAMP, ERRANDS, SPECIES } from './rules.js';
import { activeGoal, fmt, goalPct, leftToday, savedFor } from './money.js';
import { beacons, doSpot, lightBeacon, residents, seedsLeft, sight, today } from './game.js';
import { arrived, dayDone, morning, planted, stamp } from './voice.js';
import { decideSheet, goalDone, goalSheet, importFlow, logSheet, speciesSheet } from './sheets.js';
import { closeLesson, lessonOpen, openLesson } from './lesson.js';
import * as screens from './screens.js';
import { setup, tour } from './firstrun.js';
import { openGame } from './games.js';
import { biggerSheet, mapSheet, markVisit, stoneSheet } from './around.js';
import { PLACES } from './world/atlas.js';
import { ambient, configure, play } from './sound.js';
import * as native from './native.js';
import { parseBankText } from './parse.js';
import { dayOf, esc } from './util.js';

const TABS = [['valley', 'Valley'], ['money', 'Money'], ['add', ''], ['goals', 'Goals'], ['journal', 'Journal']];
let radioT, whereT, warned = false, lastDay = dayOf();

/* ---------- drawing ---------- */
function drawTabs() {
  const due = app.S.wants.some(w => w.state === 'waiting' && w.until <= dayOf());
  $('#tabs').innerHTML = TABS.map(([k, l]) => (k === 'add' ? `<button class="add" data-tab="add" aria-label="Log spending or saving">${icon('plus')}</button>` : `<button data-tab="${k}" ${app.tab === k ? 'aria-current="page"' : ''}><span class="${k === 'goals' && due ? 'dot' : ''}">${icon(k)}</span>${l}</button>`)).join('');
}
function drawValley() {
  const S = app.S, g = activeGoal(S), c = S.currency, bs = beacons(S);
  $('#goalbar').innerHTML = g ? `<span class="row"><span class="t">${esc(g.name)}</span><span class="n">${fmt(savedFor(S, g), c)} / ${fmt(g.target, c)}</span></span><span class="track" style="display:block"><b style="width:${goalPct(S, g)}%"></b>${bs.map(b => `<i class="${b.lit ? 'lit' : b.ready ? 'rdy' : ''}" style="left:${b.at}%">${icon('flame')}</i>`).join('')}</span>` : '';
  document.body.dataset.stick = S.settings.stick; $('#compass b').hidden = Object.keys(PLACES).every(k => S.wide.visited[k]);
  if (document.body.classList.contains('touring')) return;
  const d = today(S), left = leftToday(S), ready = bs.find(b => b.ready), E = ERRANDS[S.errand.kind], p = $('#panel');
  const step = (k, ok, t, s, now) => `<button data-step="${k}" class="${ok ? 'ok' : now ? 'now' : ''}"><span>${t}<small>${s}</small></span>${ok ? icon('check') : ''}</button>`;
  const closing = d.all && S.seen.done !== S.errand.day; document.body.classList.toggle('closing', closing);
  $('#ready').innerHTML = ready && !closing ? call(ready) : '';
  if (closing) {
    p.innerHTML = `<h2>That's today done</h2><p class="mut" style="margin:4px 0 14px">${dayDone(S)}</p>${ready ? call(ready) + '<div style="height:12px"></div>' : ''}<div class="btns"><button class="btn alt" id="stay">Look around</button><button class="btn" id="leave">${native.isAndroid() ? 'Close for today' : 'Done'}</button></div>`;
    $('#stay').onclick = () => { S.seen.done = S.errand.day; app.commit(); };
    $('#leave').onclick = () => { S.seen.done = S.errand.day; app.commit(); native.exitApp(); };
  } else {
    p.innerHTML = `<div class="row"><span class="g"><span class="n big ${left < 0 ? 'over' : ''}">${fmt(Math.abs(left), c)}</span> <span class="mut">${left < 0 ? 'over today' : 'left today'}</span></span></div>
      <div class="steps">${step('log', d.log, 'Log', d.log ? 'Add more' : 'Today', !d.log)}${step('learn', d.learn, 'Learn', d.learn ? 'Done' : 'A new idea', d.log && !d.learn)}${step('plant', d.plant, 'Plant', d.seeds ? `${d.seeds} ${d.seeds === 1 ? 'seed' : 'seeds'}` : d.log ? 'All planted' : 'Log first', d.log && d.learn && d.seeds > 0)}${step('errand', d.errand, 'Errand', `${d.spots} of 3`, d.plant && d.learn && !d.errand)}</div>`;
    $$('[data-step]', p).forEach(b => { b.onclick = () => { play('tap'); const k = b.dataset.step; if (k === 'log') logSheet(); else if (k === 'learn') app.learn(); else if (k === 'plant') { if (d.seeds) { if (app.world) app.world.take('plant'); else app.plantAuto(); } else if (!d.log) logSheet(); else toast('No seeds left. Log tomorrow for another.'); } else if (d.errand) toast('Errand done. A new one comes tomorrow.'); else { if (app.world) app.world.take('errand'); app.say(`${E.title}. Three spots, marked with a light.`); } }; });
  }
  if ($('#call')) $('#call').onclick = () => { play('tap'); if (app.world) app.world.take('beacon'); else app.light(ready.i); };
  fit();
}
const call = b => `<button class="call" id="call">${icon('flame')}<span>${BEACON_NAME[b.i]} is ready</span>Go${icon('go')}</button>`;
function fit() { const h = $('#dock').offsetHeight; document.documentElement.style.setProperty('--dock', h + 'px'); app.world?.setPad(h); }
app.fit = fit;
app.draw = () => { drawTabs(); drawValley(); if (app.tab !== 'valley') screens[app.tab]($('#' + app.tab)); };
app.commit = () => {
  if (!store.save(app.S) && !warned) { warned = true; toast("This phone isn't letting Timberline save. Free some space, then export a backup."); }
  if (app.S.goals.length) app.world?.refresh(app.S);
  if (app.S.setup) app.draw();
};
app.say = msg => {
  const r = $('#radio'); clearTimeout(radioT); r.hidden = true; r.innerHTML = `<span>${stamp()}</span>`; r.append(msg); void r.offsetWidth; r.hidden = false;
  radioT = setTimeout(() => { r.hidden = true; }, 5000 + msg.length * 55);
};
app.learn = () => { if (app.S.learn.day === dayOf()) toast('Today\'s lesson is done. Past ones are in the journal.'); else if (app.world) app.world.take('learn'); else openLesson(); };
app.show = t => {
  closeSheet(); app.tab = t; document.body.dataset.tab = t;
  for (const s of $$('.screen')) s.hidden = s.id !== t;
  if (t !== 'valley') $('#' + t).scrollTop = 0;
  drawTabs(); run(); if (t !== 'valley') screens[t]($('#' + t)); else drawValley();
};
function run() { const on = app.tab === 'valley' && !document.hidden && !lessonOpen(); if (on) app.world?.start(); else app.world?.stop(); ambient(on && !!app.S?.setup && touched); }

/* ---------- what the valley reports ---------- */
app.light = i => {
  const S = app.S, r = lightBeacon(S, i); if (!r) return; play('beacon'); app.commit();
  const end = () => { app.say(r.finished ? `Summit beacon is lit. ${r.goal.name} is paid for.` : r.opened ? `${BEACON_NAME[i]} is lit. The cloud's lifting off ${['Mirror Lake', 'the High Ridge', 'the summit'][i]}.` : `${BEACON_NAME[i]} is lit.`); arrivals(); if (r.finished) goalDone(r.goal); };
  if (app.world) app.world.showLight(i, end); else end();
};
app.plantAuto = () => { const S = app.S; while (seedsLeft(S)) S.trees.push({ x: (Math.random() - 0.5) * 40, z: 20 - Math.random() * 30, k: 'pine', day: dayOf() }); app.commit(); app.didPlant?.(); arrivals(); toast('Seeds planted.'); };
function arrivals() {
  const S = app.S, n = residents(S).filter(s => !S.met.includes(s.id)); if (!n.length) return;
  S.met.push(...n.map(s => s.id)); store.save(S);
  // Wait for a clear channel, so this never talks over another dispatch or gets lost behind a lesson.
  const tell = () => { if (lessonOpen() || !$('#radio').hidden) setTimeout(tell, 1200); else app.say(n.length > 1 ? `${n.length} species are back in the valley. Go and have a look.` : `${n[0].name} just moved in near the trail. Walk up slowly.`); };
  setTimeout(tell, 2600);
}
const events = {
  plant(list) { const S = app.S; for (const t of list) S.trees.push({ ...t, day: dayOf() }); play('plant'); app.commit(); if (app.didPlant) { app.didPlant(); return; } app.say(planted(S)); arrivals(); },
  spot(i) { const S = app.S, r = doSpot(S, i); if (!r) return; play('spot'); app.commit(); if (r.finished) { app.world.cheer(); app.say(r.upgraded ? `Errand's done, and camp has something new: ${CAMP[r.upgraded - 1].name.toLowerCase()}.` : `Errand's done. Camp is a bit better for it.`); } else toast(`${r.left} to go.`); },
  sight(id) { const S = app.S, r = sight(S, id), s = SPECIES.find(x => x.id === id); play('sight'); app.commit(); if (r.first) speciesSheet(id, true); else toast(`${s.name} recorded.`); },
  light: i => app.light(i),
  play: (set, id) => { play('tap'); if (set === 'stones') stoneSheet(id); else openGame(set, id); },
  turn: yaw => { $('#needle').style.transform = `rotate(${yaw}rad)`; },
  place(k) {
    const w = $('#where'), S = app.S; w.hidden = true; if (!k) return; const p = PLACES[k];
    w.innerHTML = `${p.name}<small>${p.line}</small>`; void w.offsetWidth; w.hidden = false; clearTimeout(whereT); whereT = setTimeout(() => { w.hidden = true; }, 3400);
    if (markVisit(S, k)) { app.commit(); app.say(arrived(k)); }
  },
  learn: () => openLesson(),
  action(a) { const b = $('#act'); b.hidden = !a || (a.off && !document.body.classList.contains('touring')); if (a) { b.className = 'act' + (a.off ? ' off' : ''); b.innerHTML = `${a.off ? '' : icon({ plant: 'seed', light: 'flame', learn: 'learn', spot: 'check', sight: 'journal', trick: 'tag', counter: 'coins', paper: 'journal', stone: 'stone' }[a.kind])}<span>${a.name ? `<small>${a.name}</small>` : ''}${a.label}</span>`; b.disabled = !!a.off; } },
};

/* ---------- start, resume, share ---------- */
app.greet = force => { const S = app.S, d = dayOf(); if (!force && S.seen.day === d) return; S.seen.day = d; store.save(S); app.say(morning(S)); setTimeout(arrivals, 9000); };
app.replay = () => { app.S.tour = 0; app.show('valley'); tour(); };
app.replaceState = n => { app.S = n; configure(n.settings); $('#setup').hidden = true; app.commit(); begin(); };
app.begin = begin;
function begin() {
  const S = app.S; document.body.classList.toggle('touring', !S.setup || S.tour >= 0); document.body.classList.toggle('setup', !S.setup);
  app.world?.hour(!S.setup || S.tour >= 0 ? 17.6 : null); // First run is always at golden hour. After that the sky follows the clock.
  if (!S.setup) { app.world?.setTour('setup'); setup(); fit(); return; }
  // Bring progress from an older version in as grown trees, and leave a few seeds to plant by hand.
  if (S.moved && !S.trees.length) { const n = Math.min(80, seedsLeft(S) - 3); if (n > 0 && app.world) S.trees = app.world.scatter(n).map(t => ({ ...t, day: S.startDay })); S.met = residents(S).map(s => s.id); store.save(S); }
  app.commit(); app.show('valley'); if (S.tour >= 0) tour(); else { app.world?.setTour(null); if (!S.seen.wide) biggerSheet(() => { store.save(S); if (app.world) app.world.showPlaces(() => app.greet()); else app.greet(); }); else app.greet(); shared(); }
}
function shared() {
  const t = native.consumeSharedText(); if (!t || !app.S?.setup || app.S.tour >= 0) return; const p = parseBankText(t);
  if (!p) toast('No amount found in that message.'); else if (p.type === 'income') toast('That looks like money coming in. Timberline only logs spending and saving.'); else logSheet({ type: p.type === 'saving' ? 'save' : 'spend', preset: { amount: p.amount, cat: p.category === 'Savings' ? undefined : p.category, note: p.merchant } });
}
function resume() { if (!app.S) return; run(); if (dayOf() !== lastDay) { lastDay = dayOf(); if (app.S.setup) { app.commit(); if (app.S.tour < 0) app.greet(); } } else if (app.S.setup) app.world?.refresh(app.S); if (!lessonOpen()) shared(); }

$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; play('tap'); if (b.dataset.tab === 'add') logSheet(); else app.show(b.dataset.tab); });
$('#goalbar').onclick = () => { if (!document.body.classList.contains('touring')) app.show('goals'); };
$('#radio').onclick = () => { $('#radio').hidden = true; };
$('#act').onclick = () => app.world?.act();
$('#compass').innerHTML = `<svg viewBox="0 0 34 34" aria-hidden="true"><g id="needle" style="transform-origin:17px 17px"><path d="M17 4 22 17H12Z" fill="#eb9a45"/><path d="M17 30 12 17H22Z" fill="#cfe0d9"/></g></svg><b></b>`;
$('#compass').onclick = () => { play('tap'); mapSheet(); };
let touched = false; addEventListener('pointerdown', () => { if (!touched) { touched = true; run(); } }, { capture: true });
document.addEventListener('visibilitychange', () => (document.hidden ? run() : resume()));
native.onResume(resume); native.onShared(shared); native.onNotice(toast);
native.onBack(() => { if (sheetLocked()) return false; if (closeSheet() || closeLesson()) return true; if (app.tab !== 'valley') { app.show('valley'); return true; } return false; });

(async function boot() {
  const { state, broken } = store.load();
  app.S = state || store.fresh(); configure(app.S.settings); drawTabs();
  try {
    const { createValley } = await import('./world/valley.js'); app.world = createValley($('#world'), $('#stick'), events); app.world.refresh(app.S);
  } catch (e) { console.warn('3D valley unavailable:', e.message); app.world = null; $('#world').innerHTML = '<p class="nogl">This phone can\'t draw the 3D valley. Logging, goals and the journal all still work.</p>'; }
  if (broken) sheet('Your saved data can\'t be read', '<p>The file is there, but it didn\'t open. Restore a backup if you have one, or start over. Starting over replaces the unreadable file.</p><button class="btn" id="bi" style="margin-top:16px">Import a backup</button><button class="btn warn" id="bs">Start over</button>', d => { $('#bi', d).onclick = importFlow; $('#bs', d).onclick = () => { closeSheet(); begin(); }; }, { locked: true });
  else begin();
  run(); requestAnimationFrame(() => requestAnimationFrame(native.ready));
  if (/[?&]debug\b/.test(location.search)) globalThis.tl = app;
})();
