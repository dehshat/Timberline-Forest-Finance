// The forest tab: the valley map, its overlay and the logbook panel underneath.

import { app } from '../app.js';
import { createMap } from '../map.js';
import { $, $$, bar } from '../ui.js';
import { esc, pct, plural, ordinal, MONL, clamp } from '../util.js';
import { ICON, LEVELS, MILESTONES, ZONES, MAP_W } from '../catalog.js';
import { evalDir, dirIcon, TREES_PER_CLAIM } from '../directives.js';
import { txRow, stamp } from './common.js';

let map = null, H = {};
const hold = new Set();
let pingTimer = 0, pingAct = null, zoneHint = null;

export const getMap = () => map;

export function initForest(handlers) {
  H = handlers;
  map = createMap($('#map'), {
    onAnimal: id => H.species?.(id),
    onCover: c => H.cover?.(c),
    onScroll: updateZones,
  });
  $('#gearBtn').innerHTML = ICON.gear;
  $('#gearBtn').onclick = () => H.settings?.();
  $('#lvChip').onclick = () => H.levels?.();
  $('#wxChip').onclick = () => H.health?.();
  // A ping about fresh tracks leads to the tracks. Any other ping opens the radio log.
  $('#ping').onclick = () => { const act = pingAct; hidePing(); if (act === 'tracks' && app.S?.enc.active) H.track?.(); else H.tab?.('radio'); };
  $('#zones').innerHTML = '<span class="win2"></span>' + ZONES.map(z => `<button data-z="${z.id}"><span class="paw">${ICON.paw}</span>${esc(z.name === 'Lookout ridge' ? 'Ridge' : z.name === 'Creek and lake' ? 'Lake' : z.name)}</button>`).join('');
  $$('#zones button').forEach(b => b.onclick = () => {
    const z = ZONES.find(x => x.id === b.dataset.z);
    map.scrollToX((z.x0 + z.x1) / 2);
  });
  $('#forestPanel').addEventListener('click', onPanelClick);
  return map;
}

/* ---------- held trees: new growth waits as stumps until it is shown ---------- */
export function holdTrees(orders) { orders.forEach(o => hold.add(o)); }
export function releaseTrees(orders) { orders.forEach(o => hold.delete(o)); }
export const heldOrders = () => [...hold].sort((a, b) => a - b);

// Pans to the new trees and grows them in. Resolves when the animation has had time to land.
export function playGrowth(orders) {
  return new Promise(resolve => {
    const visible = orders.filter(o => o < 200);
    if (!visible.length) { releaseTrees(orders); resolve(); return; }
    const cx = map.freshSlotsCenter(visible);
    if (cx != null) map.scrollToX(cx);
    setTimeout(() => {
      releaseTrees(orders);
      map.growIn(visible);
      setTimeout(resolve, 1300 + Math.min(visible.length, 12) * 120);
    }, 650);
  });
}

/* ---------- rendering ---------- */
export function renderForest() {
  const S = app.S, M = app.M;
  if (!S || !M || !map) return;
  map.apply(M, S, { hold: [...hold] });
  map.setSnow(map.root.classList.contains('winter') && M.haze < 0.5);
  renderHud(M);
  $('#forestPanel').innerHTML = panelHTML(S, M);
  updateZones(map.view());
}

function renderHud(M) {
  const L = M.level, N = M.nextLevel;
  const p = N ? (M.trees - L.at) / (N.at - L.at) : 1;
  const C = 100.53;
  $('#lvChip').innerHTML = `<span class="ring"><svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="16" fill="none" stroke="rgba(236,230,217,.15)" stroke-width="3"/><circle cx="19" cy="19" r="16" fill="none" stroke="#f5c879" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(clamp(p) * C).toFixed(1)} ${C}"/></svg><b>${L.n}</b></span><span><span class="t1">${esc(L.name)}</span><br><span class="t2">${N ? `${plural(N.at - M.trees, 'tree')} to level ${N.n}` : 'Valley fully grown'}</span></span>`;
  $('#lvChip').setAttribute('aria-label', `Level ${L.n}, ${L.name}. ${N ? `${N.at - M.trees} trees to level ${N.n}.` : ''} Show all levels.`);
  const col = M.health >= 60 ? 'var(--sage)' : M.health >= 40 ? 'var(--gold)' : 'var(--ember)';
  $('#wxChip').innerHTML = `<i style="background:${col}"></i><b>${M.health}%</b>`;
  $('#wxChip').setAttribute('aria-label', `Forest health ${M.health}%. Show what moves it.`);
}

function panelHTML(S, M) {
  const fmt = v => app.fmt(v);
  const over = M.safe < 0;
  const last = S.dispatches[0];
  const demo = S.demo ? `<div class="radio" style="margin:0 0 16px"><div class="s">Demo valley</div><p>This valley runs on sample entries. Start your own whenever you're ready.</p><div class="acts" style="margin-top:10px"><button class="btn sm pri" data-act="own">Start my own forest</button></div></div>` : '';

  const today = `<div class="today${over ? ' over' : ''}">
  <div>
    <div class="k"><i></i>${over ? "Over today's line by" : 'Safe to spend today'}</div>
    <div class="amt mono">${fmt(over ? -M.safe : M.safe)}</div>
    <div class="sub">${fmt(M.spentToday)} spent of a ${fmt(M.todayAllow)} line</div>
  </div>
  <button class="streak" data-act="streak" aria-label="${M.streak} days under the line in a row"><b>${M.streak}</b><span>${M.streak === 1 ? 'day' : 'days'} under<br>the line</span></button>
</div>`;

  const radio = last ? `<button class="radiostrip" data-act="radio"><div class="st"><span>${stamp(last.t)}</span><span>Radio</span></div><p>${esc(last.text)}</p></button>` : '';

  const L = M.level, N = M.nextLevel;
  const growth = `<div class="blk">
  <div class="bh"><h3>Forest growth</h3><button class="link" data-act="levels">All levels</button></div>
  <div class="growth"><div class="lvl">${L.n}</div><div class="nm">${esc(L.name)}</div>
  <div class="nx">${plural(M.trees, 'tree')} standing. ${N ? `${N.at - M.trees} more for the ${esc(N.name.toLowerCase())}.` : 'Every unlock is open.'}</div></div>
  ${bar(N ? (M.trees - L.at) / (N.at - L.at) : 1, 'sage')}
  <div class="ways"><span><b>+1</b> each day under the line</span><span><b>+1</b> per ${fmt(M.treeUnit)} saved</span><span><b>+${TREES_PER_CLAIM}</b> per directive</span></div>
</div>`;

  const dirs = S.directives.map(d => {
    const e = evalDir(d, M, S, fmt);
    return `<div class="dir${e.done ? ' done' : ''}"><span class="di">${ICON[e.done ? 'check' : dirIcon(d.kind)]}</span><h4>${esc(e.title)}</h4><p>${esc(e.desc)}</p>
    <div>${bar(e.pct)}<div class="rw"><span>${esc(e.label)}</span><span>${e.done ? 'Done' : pct(clamp(e.pct))}</span></div></div>
    ${e.done ? `<button class="btn sm pri" data-claim="${esc(d.id)}">${ICON.pine}Plant ${TREES_PER_CLAIM} trees</button>` : ''}</div>`;
  }).join('');
  const directives = `<div class="blk"><div class="bh"><h3>Field directives</h3><span class="aside">${TREES_PER_CLAIM} trees each</span></div><div class="checklist">${dirs}</div></div>`;

  const rp = clamp(M.reservePct);
  const nextMs = MILESTONES.find(ms => M.reservePct < ms.at);
  const marks = MILESTONES.map(ms => `<span class="mk${M.reservePct >= ms.at ? ' on' : ''}" style="left:${ms.at * 100}%" title="${esc(ms.name)}">${ICON.flag}</span>`).join('');
  const goal = `<div class="blk gauge">
  <div class="bh"><h3>${esc(S.goal.name)}</h3><span class="aside">${pct(M.reservePct)}</span></div>
  <div class="big mono">${fmt(M.reserve)} <small>of ${fmt(S.goal.target)}</small></div>
  <div class="trail" aria-hidden="true"><div class="ln"><i style="width:${(rp * 100).toFixed(1)}%"></i></div>${marks}<span class="me" style="left:${(rp * 100).toFixed(1)}%"></span></div>
  <div class="row small" style="margin-top:8px"><span>${nextMs ? `${esc(nextMs.name)} ${/s$/.test(nextMs.name) ? 'go' : 'goes'} up at ${pct(nextMs.at)}` : 'Summit reached. Clear nights bring aurora.'}</span><button class="btn sm gh" data-act="save">${ICON.Savings}Add savings</button></div>
</div>`;

  const frac = M.monthBudget > 0 ? M.monthSpent / M.monthBudget : 0;
  const left = M.monthBudget - M.monthSpent;
  const mcls = frac > 1 ? 'ember' : frac > M.pace + 0.03 ? '' : 'sage';
  // The month the ledger starts in has a prorated budget. Say so, or the smaller number looks wrong.
  const first = M.firstDom > 1;
  const month = `<div class="blk gauge">
  <div class="bh"><h3>${MONL[new Date(M.now).getMonth()]}</h3><span class="aside">${plural(M.daysLeft, 'day')} left</span></div>
  <div class="big mono">${fmt(M.monthSpent)} <small>of ${fmt(M.monthBudget)}</small></div>
  ${first ? `<p class="small prorate">Counted from the ${ordinal(M.firstDom)}, when you started. Full months get the whole ${fmt(S.budget)}.</p>` : ''}
  <div class="bar ${mcls}"><i style="width:${(clamp(frac) * 100).toFixed(1)}%"></i><span class="pace" style="left:${(M.pace * 100).toFixed(1)}%"></span></div>
  <div class="row small"><span>${left >= 0 ? `${fmt(left)} left, about ${fmt(left / M.daysLeft)} a day` : `${fmt(-left)} over the month`}</span><span>${pct(M.pace)} of ${first ? 'your first month' : 'the month'} gone</span></div>
</div>`;

  const recentTx = S.txns.slice(0, 4);
  const recent = `<div class="blk recent"><div class="bh"><h3>Recent entries</h3><button class="link" data-act="ledger">Ledger</button></div>
  ${recentTx.length ? recentTx.map(t => txRow(t, fmt, M.now, 'day')).join('') : '<p class="empty">Nothing logged yet. Tap the plus button and type something like "240 coffee".</p>'}</div>`;

  return demo + today + radio + growth + directives + goal + month + recent;
}

function onPanelClick(e) {
  const c = e.target.closest('[data-claim]');
  if (c) { H.claim?.(c.dataset.claim); return; }
  const tx = e.target.closest('[data-tx]');
  if (tx) { H.entry?.(tx.dataset.tx); return; }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  ({
    radio: () => H.tab?.('radio'), ledger: () => H.tab?.('ledger'), levels: () => H.levels?.(), save: () => H.log?.({ cat: 'Savings' }),
    streak: () => H.health?.(), own: () => H.own?.(),
  })[a.dataset.act]?.();
}

/* ---------- overlay: zones, radio ping, track chip ---------- */
function updateZones(v) {
  if (!v) return;
  const win = $('#zones .win2');
  if (win) {
    win.style.left = `calc(${(v.x0 / MAP_W * 100).toFixed(2)}% + 3px)`;
    win.style.width = `calc(${((v.x1 - v.x0) / MAP_W * 100).toFixed(2)}% - 6px)`;
  }
  $$('#zones button').forEach(b => {
    const z = ZONES.find(x => x.id === b.dataset.z);
    b.classList.toggle('on', v.cx >= z.x0 && v.cx < z.x1);
    b.classList.toggle('has-tracks', zoneHint === z.id);
  });
  H.scroll?.(v);
}
export function setZoneHint(id) { zoneHint = id; if (map) updateZones(map.view()); }

// `act` names what a tap does: 'tracks' follows an active hunt, anything else opens the radio.
export function showPing(text, t = app.now(), ms = 6500, act = null) {
  const p = $('#ping');
  pingAct = act;
  $('.st', p).textContent = stamp(t);
  $('p', p).textContent = text;
  p.classList.add('show');
  clearTimeout(pingTimer);
  pingTimer = setTimeout(hidePing, ms);
}
export function hidePing() { clearTimeout(pingTimer); $('#ping')?.classList.remove('show'); }

export function setTrackChip(text, onClick) {
  const b = $('#trackChip');
  if (!text) { b.hidden = true; b.onclick = null; return; }
  b.innerHTML = `${ICON.paw}<span>${esc(text)}</span>`;
  b.onclick = onClick;
  b.hidden = false;
}
