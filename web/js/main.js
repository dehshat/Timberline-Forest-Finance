// Boot, the valley's panel, tabs, and the glue between state, screens and world.

import { app } from './app.js';
import { $, $$, icon, closeSheet, sheet, sheetLocked, sheetOpen, toast } from './ui.js';
import * as store from './store.js';
import { bringAcross, mirrored } from './mirror.js';
import { BEACON_NAME, SPECIES } from './rules.js';
import { activeGoal, fmt, goalPct, leftToday, savedFor } from './money.js';
import { beacons, lightBeacon, nextStep, residents, seedsLeft, sight, today } from './game.js';
import { arrived, dayDone, morning, planted, stamp } from './voice.js';
import { decideSheet, goalDone, goalSheet, importFlow, logSheet, speciesSheet } from './sheets.js';
import { closeLesson, lessonOpen, openLesson } from './lesson.js';
import * as screens from './screens.js';
import { setup, tour } from './firstrun.js';
import { openGame, openSilas } from './games.js';
import { mapSheet, markVisit, newsSheet, shelfSheet, stoneSheet } from './around.js';
import { openCheck, release } from './offer.js';
import { maybeTale } from './tale.js';
import { PARTS, storyNow } from './story.js';
import { isBank } from './check.js';
import { PLACES } from './world/atlas.js';
import { ambient, configure, play } from './sound.js';
import * as native from './native.js';
import { parseBankText } from './parse.js';
import { dayOf, esc } from './util.js';

const TABS = [['valley', 'Valley'], ['money', 'Money'], ['check', 'Check'], ['goals', 'Goals'], ['journal', 'Journal']];
let radioT, whereT, warned = false, lastDay = dayOf();

/* ---------- drawing ---------- */
function drawTabs() {
  const due = app.S.wants.some(w => w.state === 'waiting' && w.until <= dayOf());
  $('#tabs').innerHTML = TABS.map(([k, l]) => (k === 'check' ? `<button class="add" data-tab="check" aria-label="Check a price before you pay">${icon('tag')}${l}</button>` : `<button data-tab="${k}" ${app.tab === k ? 'aria-current="page"' : ''}><span class="${k === 'goals' && due ? 'dot' : ''}">${icon(k)}</span>${l}</button>`)).join('');
}
function drawValley() {
  const S = app.S, g = activeGoal(S), c = S.currency, bs = beacons(S);
  $('#goalbar').innerHTML = g ? `<span class="row"><span class="t">${esc(g.name)}</span><span class="n">${fmt(savedFor(S, g), c)} / ${fmt(g.target, c)}</span></span><span class="track" style="display:block"><b style="width:${goalPct(S, g)}%"></b>${bs.map(b => `<i class="${b.lit ? 'lit' : b.ready ? 'rdy' : ''}" style="left:${b.at}%">${icon('flame')}</i>`).join('')}</span>` : '';
  document.body.dataset.stick = S.settings.stick; $('#compass b').hidden = Object.keys(PLACES).every(k => S.wide.visited[k]);
  if (document.body.classList.contains('touring')) return;
  const d = today(S), left = leftToday(S), t = dayOf(), nx = nextStep(S), tale = storyNow(S), p = $('#panel');
  const closing = d.all && S.story.n > 0 && !(tale?.ready) && S.seen.done !== t; document.body.classList.toggle('closing', closing);
  if (closing) {
    p.innerHTML = `<h2>That's today done</h2><p class="mut" style="margin:4px 0 14px">${dayDone(S)}</p>${nx?.k === 'beacon' ? go(nx) + '<div style="height:12px"></div>' : ''}<div class="btns"><button class="btn alt" id="stay">Look around</button><button class="btn" id="leave">${native.isAndroid() ? 'Close for today' : 'Done'}</button></div>`;
    $('#stay').onclick = () => { S.seen.done = t; app.commit(); };
    $('#leave').onclick = () => { S.seen.done = t; app.commit(); native.exitApp(); };
  } else {
    // One next thing, how far through the day it is, and the longer goal under it.
    const did = d.parts.filter(x => x[1]).length, at = tale && S.story.n > 3 ? `<button class="aim" id="aim"><span class="g cut"><b>${tale.P.t}.</b> ${tale.met ? 'More of the story tomorrow' : tale.P.goal}</span>${tale.met ? '' : `<span class="n">${tale.have}/${tale.P.need}</span>`}${tale.met ? '' : icon('go')}</button>` : '';
    p.innerHTML = `<div class="row"><span class="g"><span class="n big ${left < 0 ? 'over' : ''}">${fmt(Math.abs(left), c)}</span> <span class="mut">${left < 0 ? 'over today' : 'left today'}</span></span>${nx?.k === 'log' ? '' : `<button class="btn alt logb" id="log">${icon('plus')}Log</button>`}</div>
      ${nx ? go(nx, `<span class="dots" role="img" aria-label="${did} of ${d.parts.length} done today">${d.parts.map(x => `<i class="${x[1] ? 'on' : ''}"></i>`).join('')}</span>`) : `<p class="alldone">${icon('check')}Today's done. The rest is just for fun.</p>`}${at}`;
    if ($('#log')) $('#log').onclick = () => { play('tap'); logSheet(); };
    if ($('#aim')) $('#aim').onclick = () => { play('tap'); if (!tale.met) toward(tale.P); };
  }
  if ($('#next')) $('#next').onclick = () => { play('tap'); DO[nx.k](nx); };
  fit();
}
const go = (s, x = '') => `<button class="next" id="next" data-k="${s.k}">${icon(s.icon)}<span class="g cut">${esc(s.t)}</span>${x}${icon('go')}</button>`;
const DO = {
  beacon: () => (app.world ? app.world.take('beacon') : app.light(beacons(app.S).find(b => b.ready).i)),
  log: () => logSheet(), plant: () => (app.world ? app.world.take('plant') : app.plantAuto()), check: () => openCheck(), learn: () => app.learn(),
  silas: () => (app.world ? app.world.take('silas') : openSilas()), want: s => decideSheet(app.S.wants.find(w => w.id === s.id)),
};
// The way to the goal of the current part of the story.
function toward(P) {
  const S = app.S, W = app.world; if (P.go === 'save') { logSheet({ type: 'save' }); return; } if (DO[P.go] && P.go !== 'log') { DO[P.go](); return; }
  if (P.go === 'log') { if (today(S).log) toast(P === PARTS[9] ? `${S.trees.length} trees so far. Logging and saving earn the seeds.` : 'Today\'s logged. Tomorrow counts too.'); else logSheet(); return; }
  if (W) { W.take(P.go); app.say(`On the way to ${PLACES[P.go].name.replace(/^The /, 'the ')}.`); } else shelfSheet({ fair: 'tricks', harbour: 'counters', archive: 'papers' }[P.go]);
}
function fit() { const h = $('#dock').offsetHeight; document.documentElement.style.setProperty('--dock', h + 'px'); app.world?.setPad(h); }
app.fit = fit;
app.draw = () => { drawTabs(); drawValley(); if (app.tab !== 'valley') screens[app.tab]($('#' + app.tab)); };
app.commit = () => {
  if (!store.save(app.S) && !warned) { warned = true; toast("This phone isn't letting Timberline save. Free some space, then export a backup."); }
  if (app.S.goals.length) app.world?.refresh(app.S);
  if (app.S.setup) app.draw();
  maybeTale();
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
  drawTabs(); run(); if (t === 'valley') maybeTale(); if (t !== 'valley') screens[t]($('#' + t)); else drawValley();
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
  silas: () => { play('tap'); openSilas(); },
  action(a) { const b = $('#act'); b.hidden = !a || (a.off && !document.body.classList.contains('touring')); if (a) { b.className = 'act' + (a.off ? ' off' : ''); b.innerHTML = `${a.off ? '' : icon({ plant: 'seed', light: 'flame', learn: 'learn', silas: 'cart', sight: 'journal', trick: 'tag', counter: 'coins', paper: 'journal', stone: 'stone' }[a.kind])}<span>${a.name ? `<small>${a.name}</small>` : ''}${a.label}</span>`; b.disabled = !!a.off; } },
};

/* ---------- start, resume, share ---------- */
app.greet = force => { const S = app.S, d = dayOf(); if (!force && S.seen.day === d) return; S.seen.day = d; store.save(S); app.say(morning(S)); setTimeout(arrivals, 9000); };
app.replay = () => { app.S.tour = 0; app.show('valley'); tour(); };
app.replaceState = n => { app.S = n; configure(n.settings); $('#setup').hidden = true; app.commit(); begin(); };
app.begin = begin; app.release = release; app.check = openCheck;
function begin() {
  const S = app.S; document.body.classList.toggle('touring', !S.setup || S.tour >= 0); document.body.classList.toggle('setup', !S.setup);
  app.world?.hour(!S.setup || S.tour >= 0 ? 17.6 : null); // First run is always at golden hour. After that the sky follows the clock.
  if (!S.setup) { app.world?.setTour('setup'); setup(); fit(); return; }
  // Bring progress from an older version in as grown trees, and leave a few seeds to plant by hand.
  if (S.moved && !S.trees.length) { const n = Math.min(80, seedsLeft(S) - 3); if (n > 0 && app.world) S.trees = app.world.scatter(n).map(t => ({ ...t, day: S.startDay })); S.met = residents(S).map(s => s.id); store.save(S); }
  app.commit(); app.show('valley'); if (S.tour >= 0) tour(); else { app.world?.setTour(null); if (!S.seen.six) newsSheet(() => { store.save(S); app.greet(); maybeTale(); shared(); }); else { app.greet(); shared(); } }
}
// Text shared or selected in another app. A bank message was already paid, so it's logged. Anything else is an offer to check.
function shared() {
  if (!app.S?.setup || app.S.tour >= 0) return; const t = native.consumeSharedText(), a = native.consumeAction();
  if (!t) { if (a === 'check') openCheck(); else if (a === 'log') logSheet(); return; }
  if (!isBank(t)) { closeSheet(); openCheck(t); return; } const p = parseBankText(t);
  if (!p) toast('No amount found in that message.'); else if (p.type === 'income') toast('That looks like money coming in. Timberline only logs spending and saving.'); else logSheet({ type: p.type === 'saving' ? 'save' : 'spend', preset: { amount: p.amount, cat: p.category === 'Savings' ? undefined : p.category, note: p.merchant } });
}
function resume() { if (!app.S) return; run(); if (dayOf() !== lastDay) { lastDay = dayOf(); if (app.S.setup) { app.commit(); if (app.S.tour < 0) app.greet(); } } else if (app.S.setup) app.world?.refresh(app.S); if (!lessonOpen() || $('#lesson').dataset.topic === 'check') shared(); }

$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; play('tap'); if (b.dataset.tab === 'check') openCheck(); else app.show(b.dataset.tab); });
$('#goalbar').onclick = () => { if (!document.body.classList.contains('touring')) app.show('goals'); };
$('#radio').onclick = () => { $('#radio').hidden = true; };
$('#act').onclick = () => app.world?.act();
$('#compass').innerHTML = `<svg viewBox="0 0 34 34" aria-hidden="true"><g id="needle" style="transform-origin:17px 17px"><path d="M17 4 22 17H12Z" fill="#eb9a45"/><path d="M17 30 12 17H22Z" fill="#cfe0d9"/></g></svg><b></b>`;
$('#compass').onclick = () => { play('tap'); mapSheet(); };
let touched = false; addEventListener('pointerdown', () => { if (!touched) { touched = true; run(); } }, { capture: true });
document.addEventListener('visibilitychange', () => (document.hidden ? run() : resume()));
native.onResume(resume); native.onShared(shared); native.onNotice(toast);
native.onBack(() => { if (sheetLocked()) return false; if (closeSheet() || closeLesson()) return true; if (app.tab !== 'valley') { app.show('valley'); return true; } if (mirrored()) { location.href = 'index.html'; return true; } return false; });
$('#homeward').innerHTML = icon('go') + '<span>Settlement</span>'; $('#homeward').onclick = () => { location.href = 'index.html'; };

(async function boot() {
  const { state, broken } = store.load();
  app.S = state || store.fresh();
  try { await bringAcross(app.S); } catch (e) { console.warn('records not copied', e.code || e.message); }
  configure(app.S.settings); drawTabs(); $('#homeward').hidden = !mirrored();
  try {
    const { createValley } = await import('./world/valley.js'); app.world = createValley($('#world'), $('#stick'), events); app.world.refresh(app.S);
  } catch (e) { console.warn('3D valley unavailable:', e.message); app.world = null; $('#world').innerHTML = '<p class="nogl">This phone can\'t draw the 3D valley. Logging, goals and the journal all still work.</p>'; }
  if (broken) sheet('Your saved data can\'t be read', '<p>The file is there, but it didn\'t open. Restore a backup if you have one, or start over. Starting over replaces the unreadable file.</p><button class="btn" id="bi" style="margin-top:16px">Import a backup</button><button class="btn warn" id="bs">Start over</button>', d => { $('#bi', d).onclick = importFlow; $('#bs', d).onclick = () => { closeSheet(); begin(); }; }, { locked: true });
  else begin();
  run(); requestAnimationFrame(() => requestAnimationFrame(native.ready));
  if (/[?&]debug\b/.test(location.search)) globalThis.tl = app;
})();
