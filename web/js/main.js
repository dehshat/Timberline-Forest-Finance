// Boot, navigation and the visit loop: every open of the app brings something new into the valley.

import { app, setState, commit, addEntry, removeEntry, claimDirective, freshDispatch, startForest, loadDemo, eraseAll, saveNow } from './app.js';
import { recovery, watchStorage } from './screens/privacy.js';
import { readSnapshot, markVisit } from './state.js';
import { $, $$, toast, initToast, closeTop, closeAll, sheetCount } from './ui.js';
import { sod } from './util.js';
import { ICON, COVERS, zoneAt } from './catalog.js';
import { SPX } from './species.js';
import { morningReport, runLine, COVER_NAMES } from './dispatch.js';
import { planEncounter, pickCover, startEncounter, findEncounter } from './encounters.js';
import * as native from './native.js';
import { initForest, renderForest, getMap, holdTrees, playGrowth, heldOrders, showPing, hidePing, setTrackChip, setZoneHint } from './screens/forest.js';
import { initLedger, renderLedger } from './screens/ledger.js';
import { initRadio, renderRadio, send as radioSend } from './screens/radio.js';
import { initGuide, renderGuide, setGuideTab } from './screens/guide.js';
import * as sh from './sheets.js';
import { openShare } from './share.js';
import { showOnboarding, onboardingOpen } from './onboard.js';
import { openGardens } from './screens/garden.js';
import { openCabin, openWeek } from './screens/cabin.js';
import { goFerry } from './screens/wishes.js';
import { openExpress } from './screens/express.js';
import { openDream } from './screens/dream.js';
import { openSky } from './screens/sky.js';
import { openRoad } from './screens/road.js';
import { openCompanion } from './screens/companion.js';
import { openTrail } from './screens/trail.js';
import { play } from './sound.js';
import { modelInfo } from './ai/engine.js';

const TABS = ['forest', 'ledger', 'radio', 'guide'];
const LABEL = { forest: 'Forest', ledger: 'Ledger', radio: 'Radio', guide: 'Guide' };
const wait = ms => new Promise(r => setTimeout(r, ms));
let tab = 'forest';
let shownTrees = null; // trees whose growth has been shown (or is held for showing)
let lastVisitRun = 0, hiddenAt = 0, lastInput = Date.now();

/* ---------- navigation ---------- */
function go(t) {
  if (!TABS.includes(t)) t = 'forest';
  const prev = tab;
  tab = t;
  document.body.dataset.tab = t;
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === t));
  $$('.tab').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t);
  if (t === 'radio' && app.S) { app.S.view.radioSeen = app.now(); saveNow(); }
  render();
  if (t === 'radio') renderRadio({ scroll: true });
  else if (prev !== t) window.scrollTo(0, 0);
  if (t === 'forest') { getMap()?.measure(); flushMoments(); }
}

function buildTabbar() {
  $$('.tab').forEach(b => {
    const t = b.dataset.tab;
    b.innerHTML = `${ICON[t]}<span>${LABEL[t]}</span>${t === 'radio' ? '<span class="dot" hidden></span>' : ''}`;
    b.onclick = () => go(t);
  });
  $('#plusBtn').innerHTML = ICON.plus;
  $('#plusBtn').onclick = () => app.S && sh.openLog();
}

function render() {
  if (!app.S || !app.M) return;
  syncTrees();
  if (tab === 'forest') renderForest();
  else if (tab === 'ledger') renderLedger();
  else if (tab === 'radio') renderRadio();
  else renderGuide();
  const S = app.S, dot = $('.tab[data-tab="radio"] .dot');
  if (dot) dot.hidden = !(tab !== 'radio' && S.dispatches[0] && S.dispatches[0].t > (S.view.radioSeen || 0));
}

// New trees wait as stumps until the person is looking at the forest, then grow in.
function syncTrees() {
  const n = Math.min(200, app.M.trees);
  if (shownTrees == null) shownTrees = Math.min(n, app.S.view.trees ?? n);
  if (n > shownTrees) {
    const orders = [];
    for (let o = shownTrees; o < n; o++) orders.push(o);
    holdTrees(orders);
    shownTrees = n;
    if (!moments.some(m => m.kind === 'growth')) queueMoment('growth', () => playGrowth(heldOrders()), { forest: true });
  } else if (n < shownTrees) shownTrees = n;
}

/* ---------- moments: popups and animations, one at a time ---------- */
const moments = [];
let running = false, retry = 0;
function queueMoment(kind, fn, { forest = false, front = false } = {}) {
  const m = { kind, fn, forest };
  if (front) moments.unshift(m); else moments.push(m);
  flushMoments();
}
async function flushMoments() {
  if (running) return;
  running = true;
  try {
    while (moments.length) {
      const m = moments[0];
      if (sheetCount() || onboardingOpen() || document.hidden || (m.forest && tab !== 'forest')) break;
      moments.shift();
      try { await m.fn(); } catch (e) { console.error(e); }
      await wait(300);
    }
  } finally { running = false; }
  clearTimeout(retry);
  if (moments.length) retry = setTimeout(flushMoments, 700);
}

/* ---------- the visit ---------- */
const quietStart = S => S.view.guided && S.visitDays.length <= 7;
function visit() {
  const S = app.S;
  if (!S || Date.now() - lastVisitRun < 3000) return;
  lastVisitRun = Date.now();
  const now = app.now(), t0 = sod(now);
  lastDay = t0;
  markVisit(S, now);
  setState(S);
  const M = app.M;
  if (S.view.reportDay !== t0) {
    S.view.reportDay = t0;
    if (M.history > 0 && !quietStart(S)) {
      const newTrees = Math.max(0, M.trees - (S.view.trees || 0));
      const arrivals = M.residents.filter(id => !S.residing.includes(id));
      const departures = S.residing.filter(id => !M.residents.includes(id));
      const rep = morningReport(M, S, v => app.fmt(v), { newTrees, arrivals, departures });
      queueMoment('report', () => new Promise(r => sh.openReport(rep, r)), { front: true });
    }
  }
  commit();
  if (!quietStart(S)) queueMoment('encounter', encounterOrPing, { forest: true });
  S.view.lastVisit = now;
  saveNow();
}

app.on('render', render);
app.on('events', ev => {
  if (app.unsaved || quietStart(app.S)) return;
  if (ev.levelUps.length) {
    const n = ev.levelUps[ev.levelUps.length - 1];
    queueMoment('level', () => new Promise(r => sh.openLevelUp(n, r)));
  }
  for (const p of ev.patches) queueMoment('patch', () => { toast(`New patch: ${p.name}.`, 'View', () => sh.openPatch(p.id)); return wait(2200); });
  for (const id of ev.arrivals) {
    queueMoment('arrival', async () => {
      const sp = SPX[id];
      getMap().scrollToX(sp.home.x);
      showPing(sp.arrive);
      if (app.S.settings.haptics) native.haptic('light');
      await wait(3200);
    }, { forest: true });
  }
  for (const id of ev.departures) {
    queueMoment('departure', async () => { showPing(`${SPX[id].name} moved off for now. ${SPX[id].gone}`); await wait(2600); }, { forest: true });
  }
});

/* ---------- wildlife encounters ---------- */
async function encounterOrPing() {
  const S = app.S, M = app.M, now = app.now();
  if (M.solo) return;
  if (S.enc.active) { showClues(S.enc.active); showPing('Tracks are still fresh. Something is hiding in the valley.', now, undefined, 'tracks'); return; }
  const plan = planEncounter(S, M, now);
  if (plan) { await runEncounter(plan); return; }
  const last = S.dispatches[0];
  const d = !last || now - last.t > 30 * 60e3 ? freshDispatch() : last;
  if (d) { saveNow(); showPing(d.text, d.t); render(); }
}

async function runEncounter(plan) {
  const S = app.S, map = getMap(), now = app.now();
  const v = map.view();
  const a = startEncounter(S, plan, pickCover(plan.species, v), now);
  saveNow();
  await wait(500);
  showPing(runLine(map.zoneAt(v.cx).name, a.dir), now, undefined, 'tracks');
  if (S.settings.haptics) native.haptic('light');
  await map.runAcross(a.species, a.dir);
  if (S.enc.active?.id === a.id) showClues(a);
}

function showClues(a) {
  const map = getMap(), c = COVERS.find(x => x.id === a.cover);
  if (!c) return;
  map.setAway(a.scout ? null : a.species);
  map.showTracks(map.view().cx, a.cover, a.dir);
  map.setHiding(a.cover, true, `Check the ${COVER_NAMES[c.kind]}`);
  setZoneHint(zoneAt(c.x).id);
  updateTrackChip(map.view());
}

const TAP_LINE = { bush: 'Tap the rustling brush', fern: 'Tap the rustling ferns', reeds: 'Tap the rustling reeds', log: 'Tap the fallen log', boulder: 'Tap the boulders' };
function updateTrackChip(v) {
  const a = app.S?.enc.active;
  if (!a) { setTrackChip(null); return; }
  const c = COVERS.find(x => x.id === a.cover);
  const inView = c.x > v.x0 + 16 && c.x < v.x1 - 16;
  // In view, the chip hands focus to the hiding spot: keyboard and screen reader users land on it,
  // and on a touchscreen the spot shakes harder.
  setTrackChip(inView ? TAP_LINE[c.kind] : 'Follow the tracks', () => (inView ? getMap().nudgeCover(c.id) : getMap().scrollToX(c.x)));
}

function followTracks() {
  go('forest');
  const a = app.S.enc.active, c = a && COVERS.find(x => x.id === a.cover);
  if (c) getMap().scrollToX(c.x);
}

async function onCover(id) {
  const S = app.S, a = S.enc.active;
  if (!a || a.cover !== id) return;
  play('meet', S.settings.sound);
  const res = findEncounter(S, app.now());
  setTrackChip(null);
  setZoneHint(null);
  hidePing();
  if (S.settings.haptics) native.haptic('success');
  saveNow();
  await getMap().reveal(id, a.species);
  getMap().clearEncounter();
  await new Promise(r => sh.openSighting(res, r));
  commit();
}

function clearEncounterUI() {
  getMap()?.clearEncounter();
  setTrackChip(null);
  setZoneHint(null);
  hidePing();
}

/* ---------- actions ---------- */
function logged(e, source) {
  const previous = app.M.chapters;
  const t = addEntry(e, source);
  if (app.unsaved) return;
  const S = app.S;
  const ready = S.trail && app.M.chapters > previous && app.M.chapters > S.trail.count;
  play(e.type === 'saving' ? 'save' : app.M.safe < 0 ? 'wary' : 'log', S.settings.sound);
  if (S.settings.haptics) native.haptic(e.type === 'saving' ? 'success' : 'light');
  toast(e.type === 'saving' ? `Added ${app.fmt(t.amount)} to ${S.goal.name}.` : `Logged ${app.fmt(t.amount)} for ${t.note}.`, 'Undo', () => { hidePing(); removeEntry(t.id); });
  const d = S.dispatches[0];
  if (S.view.guided) return;
  if (tab === 'forest' && ready) showPing('New chapter on Echo Trail. Tap to meet your visitor.', app.now(), 7500, 'trail');
  else if (tab === 'forest' && d) showPing(d.text, d.t);
}

function claim(id) {
  const r = claimDirective(id);
  if (!r) return;
  if (app.S.settings.haptics) native.haptic('success');
  play('save', app.S.settings.sound);
  toast('Three seeds earned. A new chapter is ready.', 'Read', trail);
}

function resetTo(fn) {
  closeAll();
  clearEncounterUI();
  moments.length = 0;
  shownTrees = null;
  lastVisitRun = 0;
  fn();
}

function startDemo(kind) {
  resetTo(() => {
    loadDemo(kind);
    go('forest');
    visit();
  });
}

function showOnMap(x, id) {
  go('forest');
  getMap().scrollToX(x);
  if (id) setTimeout(() => getMap().root.querySelector(`.animal[data-sp="${id}"]`)?.focus({ preventScroll: true }), 500);
}

function begin() {
  showOnboarding({
    onStart: opts => resetTo(() => {
      startForest(opts);
      go('forest');
    }),
    onDemo: () => startDemo('demo'),
  });
}

/* ---------- boot ---------- */
function gardens() { hidePing(); openGardens(sh.openLog); }
function express() { hidePing(); openExpress(() => sh.openLog({cat:'Savings'})); }
function goalPlan() { hidePing(); openExpress(() => sh.openLog({cat:'Savings'}), 'plan'); }
function dream() { hidePing(); openDream(); }
function sky(id) { hidePing(); openSky({log: () => sh.openLog(), camp: companion}, id); }
function road() { hidePing(); openRoad({ log: () => sh.openLog(), trail }); }
function companion() { hidePing(); openCompanion(); }
function trail() { hidePing(); openTrail(o => sh.openLog(o)); }

function boot() {
  initToast();
  watchStorage();
  buildTabbar();
  initForest({
    gardens, trail, companion, road, sky, dream, express, goalPlan,
    species: id => sh.openSpecies(id), cover: onCover, settings: () => sh.openSettings(), levels: () => sh.openLevels(), health: () => sh.openHealth(),
    tab: go, claim, entry: id => sh.openEntry(id), log: o => sh.openLog(o), own: () => resetTo(()=>{
      if (app.previous) {
        setState(app.previous);
        app.previous=null;
        go('forest');
        visit();
      } else begin();
    }), scroll: updateTrackChip, track: followTracks,
  });
  initLedger({ gardens, entry: id => sh.openEntry(id), log: () => sh.openLog() });
  initRadio({
    ferry: goFerry, cabin: openCabin, weekLetter: openWeek,
    gardens, trail, companion, road, sky, dream, express, goalPlan,
    tab: go, entry: id => sh.openEntry(id), log: o => sh.openLog(o), species: id => sh.openSpecies(id), aiInfo: () => sh.openAiInfo(modelInfo()),
    settings: () => sh.openSettings(), levels: () => sh.openLevels(), health: () => sh.openHealth(), journal: () => { setGuideTab('journal'); go('guide'); },
    track: followTracks,
    share: () => { go('forest'); setTimeout(() => openShare(getMap()), 300); },
    saveSheet: () => sh.openLog({ cat: 'Savings' }), logged,
  });
  initGuide({ sky, species: id => sh.openSpecies(id), patch: id => sh.openPatch(id), share: () => openShare(getMap()) });
  sh.initSheets({
    logged,
    demo: startDemo,
    skipDay: () => { app.S.dayOffset = (app.S.dayOffset || 0) + 1; saveNow(); lastVisitRun = 0; clearEncounterUI(); go('forest'); visit(); },
    erase: () => {
      if (app.S.demo || !eraseAll()) return toast('Could not erase the ledger.');
      native.setReminder(false,'20:30','','');
      location.reload();
    },
    showOnMap,
    journal: () => { setGuideTab('journal'); go('guide'); },
    ask: q => { go('radio'); radioSend(q); },
  });

  native.onBack(() => {
    if (closeTop()) return true;
    if (onboardingOpen()) return false;
    if (tab !== 'forest') { go('forest'); return true; }
    return false;
  });
  native.onShared(text => openShared(text));
  native.onResume(() => resumed());
  native.onNotice(msg => toast(msg));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); if (app.S) saveNow(); }
    else resumed();
  });
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true }));
  setInterval(tick, 60e3);

  const {state:S,error} = readSnapshot();
  const first = (location.hash || '').slice(1);
  setTimeout(native.ready, 0); // the DOM is built by then; Android draws as soon as it hears this
  if (error) return recovery();
  if (!S) { go('forest'); begin(); return; }
  setState(S);
  go(TABS.includes(first) ? first : 'forest');
  visit();
  const shared = native.consumeSharedText();
  if (shared) openShared(shared);
}

function resumed() {
  if (!app.S) return;
  if (hiddenAt && Date.now() - hiddenAt > 10 * 60e3) visit();
  else if (sod(app.now()) !== lastDay) { lastVisitRun = 0; visit(); }
  else { render(); flushMoments(); }
  hiddenAt = 0;
  const shared = native.consumeSharedText();
  if (shared) openShared(shared);
}

function openShared(text) {
  if (!text || !app.S) return;
  closeAll();
  go('forest');
  sh.openLog({ text, source: 'shared' });
}

let lastDay = sod(Date.now());
function tick() {
  const S = app.S;
  if (!S || document.hidden) return;
  const now = app.now();
  if (sod(now) !== lastDay) { lastDay = sod(now); lastVisitRun = 0; visit(); return; }
  if (tab === 'forest' && !sheetCount()) renderForest();
  // Now and then, while the valley is open and idle, an animal makes a run for it.
  if (!quietStart(app.S) && tab === 'forest' && !sheetCount() && !moments.length && !S.enc.active && Date.now() - lastInput > 12e3 && Math.random() < 0.5) {
    const plan = planEncounter(S, app.M, now);
    if (plan) queueMoment('encounter', () => runEncounter(plan), { forest: true });
  }
}

boot();
