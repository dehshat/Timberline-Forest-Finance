// Finding your way: the map, the knowledge stones, and the journal's shelves for everything past the pass.

import { app } from './app.js';
import { $, $$, closeSheet, icon, sheet } from './ui.js';
import { STALL } from './tricks.js';
import { DESK } from './counters.js';
import { SHELF } from './papers.js';
import { STONES, stoneById } from './stones.js';
import { SETS, SET_AT, itemsAt, progress, pullCount, readStone, PULLS } from './wide.js';
import { openGame } from './games.js';
import { play } from './sound.js';
import { BEACONS, CAMP, GATES, LAKE, PLACES, POST, TRAILS, ZONES, stonePlaces } from './world/atlas.js';
import { beacons } from './game.js';
import { RULE_KEYS, goalPerDay, leftBehind, notSpent } from './check.js';
import { sawList } from './offer.js';
import { fmt } from './money.js';
import { dayOf, esc, niceDay } from './util.js';

const PLACE_COLOR = { fair: '#c8553a', harbour: '#3d7590', archive: '#8a6a2f' };

/* ---------- the map ---------- */
const path = p => p.map(([x, z], i) => `${i ? 'L' : 'M'}${x} ${z}`).join('');
export function mapSvg(S, me) {
  const P = progress(S), bs = beacons(S), found = S.wide.stones, ink = '#17302b';
  const open = `<path d="M-27 38Q-24 45-8 45H8Q24 45 27 38C24 20 30 4 25-14 22-36 29-52 25-70 20-90 24-104 14-116 6-122-6-122-13-116-24-104-20-88-25-70-29-50-22-34-26-14-30 6-24 20-27 38Z"/><path d="M-22 14-66 12M22 16 66 11M0 38 2 62" stroke="#dfe3c0" stroke-width="16"/>${Object.values(PLACES).map(p => `<circle cx="${p.x}" cy="${p.z}" r="${p.r}"/>`).join('')}`;
  const label = (x, y, t, s = '', c = ink) => `<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" stroke="#eef0d8" stroke-width="2.400" stroke-linejoin="round" paint-order="stroke"><tspan font-weight="700">${t}</tspan>${s ? `<tspan x="${x}" dy="9" font-size="7.6" font-family="Space Mono, monospace">${s}</tspan>` : ''}</text>`;
  return `<svg class="map" viewBox="-108 -126 216 242" role="img" aria-label="Map of the valley" font-size="8.6" font-family="Barlow, sans-serif">
    <rect x="-108" y="-126" width="216" height="242" fill="#8fae95"/><path d="M-108 98C-70 88-40 90-20 93S20 88 40 94 84 90 108 98V116H-108Z" fill="#7fa9b4"/><g fill="#dfe3c0" stroke-linejoin="round">${open}</g>
    <rect x="7.300" y="85" width="3.400" height="22" fill="#8a6247"/><ellipse cx="${LAKE.x - 1}" cy="${LAKE.z}" rx="10" ry="11" fill="#7fa9b4"/>
    <g fill="none" stroke="#c39a5c" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round">${TRAILS.map(t => `<path d="${path(t)}"/>`).join('')}</g>
    ${stonePlaces().filter(p => found[p.id]).map(p => `<circle cx="${p.x}" cy="${p.z}" r="1.700" fill="#2f7a50"/>`).join('')}
    <path d="M${CAMP.x - 5} ${CAMP.z + 3}l5-9 5 9Z" fill="#c4622f"/><rect x="${POST.x - 2.5}" y="${POST.z - 2.5}" width="5" height="5" fill="#a8452c"/>
    ${BEACONS.map((b, i) => `<circle cx="${b.x}" cy="${b.z}" r="3.600" fill="${bs[i].lit ? '#eb9a45' : '#f8fbf8'}" stroke="${ink}" stroke-width="1.400"/>`).join('')}
    ${S.regions < 4 ? `<g fill="#f8fbf8" opacity=".93">${Array.from({ length: Math.ceil((GATES[S.regions - 1] + 126) / 9) }, (_, r) => [-24, -12, 0, 12, 24].map(x => `<circle cx="${x + (r % 2 ? 4 : -3)}" cy="${GATES[S.regions - 1] - 7 - r * 9}" r="${8 + (r * 3 + x + 30) % 4}"/>`).join('')).join('')}</g>` : ''}
    ${label(-14, 31, 'Camp')}${Object.entries(PLACES).map(([k, p]) => label(p.x - (k === 'harbour' ? 6 : 0), p.z - (k === 'harbour' ? 6 : -9), p.name.replace('The ', '').replace('Crooked ', ''), P[SET_AT[k]].join('/'), PLACE_COLOR[k])).join('')}
    ${me ? `<g transform="translate(${me.x} ${me.z}) rotate(${-me.yaw * 180 / Math.PI})"><path d="M0-7 5 5 0 2-5 5Z" fill="#b8431f" stroke="#fff" stroke-width="1.300" stroke-linejoin="round"/></g>` : ''}</svg>`;
}
export function mapSheet() {
  const S = app.S, P = progress(S), W = app.world, near = zone => STONES.filter(s => s.zone === zone && S.wide.stones[s.id]).length;
  const go = (k, l, s) => `<button class="row" data-go="${k}"><span class="g"><b>${l}</b><br><span class="mut sm">${s}</span></span><span class="link">Walk there</span></button>`;
  sheet('The valley', `${mapSvg(S, W?.where())}<div class="list">
    ${Object.entries(PLACES).map(([k, p]) => go(k, p.name, `${p.way[0].toUpperCase() + p.way.slice(1)} of camp. ${P[SET_AT[k]][0]} of ${P[SET_AT[k]][1]} lights on`)).join('')}
    ${P.stones[0] < P.stones[1] ? go('stone', 'Nearest unread stone', `${P.stones[0]} of ${P.stones[1]} read`) : ''}${go('camp', 'Camp', 'Back to the fire')}</div>
    <h3 class="gh">Knowledge stones</h3><div class="duo" style="margin-top:8px">${Object.entries(ZONES).map(([k, z]) => `<div><span class="mut sm">${z.name[0].toUpperCase() + z.name.slice(1)}${S.regions > z.region ? '' : ', under cloud'}</span><b class="n">${near(k)}/${z.n}</b></div>`).join('')}</div>`, d => {
    $$('[data-go]', d).forEach(b => { b.onclick = () => { closeSheet(); play('tap'); app.show('valley'); W?.take(b.dataset.go); }; });
  });
}

/* ---------- stones ---------- */
export function stoneSheet(id) {
  const S = app.S, s = stoneById(id), fresh = readStone(S, id), z = ZONES[s.zone], n = STONES.filter(x => x.zone === s.zone && S.wide.stones[x.id]).length, P = progress(S).stones, more = P[0] < P[1] && app.world;
  if (fresh) { play('sight'); app.commit(); }
  sheet(s.t, `<p style="font-size:19px;line-height:1.4">${s.x}</p><p class="mut sm" style="margin-top:14px">${fresh ? 'Added to your journal. ' : ''}${n} of ${z.n} stones read in ${z.name}, ${P[0]} of ${P[1]} in all.</p>${more ? '<button class="btn alt" id="sn" style="margin-top:16px">Walk to the next one</button>' : ''}`, d => { if (more) $('#sn', d).onclick = () => { closeSheet(); app.show('valley'); app.world.take('stone'); }; });
}

/* ---------- the journal's shelves ---------- */
const KEYS = { tricks: STALL, counters: DESK, papers: SHELF }, TITLE = { tricks: 'The Fair', counters: 'Crooked Harbour', papers: 'The Archive', stones: 'Knowledge stones' };
const LINE = { tricks: 'Thirty offers. Find the line that\'s working on you.', counters: 'Run the counter, and see the deal from the other side.', papers: 'Thirty documents that moved fortunes.', stones: 'Short facts, cut into rocks all over the valley.' };
const name = (set, i) => (set === 'papers' ? i.t : i.name);
export function shelfSheet(set) {
  const S = app.S;
  if (set === 'stones') {
    // Without the 3D valley there's nowhere to find them, so they can all be read here.
    const all = !app.world, has = s => all || S.wide.stones[s.id];
    sheet(TITLE.stones, Object.entries(ZONES).map(([k, z]) => { const L = STONES.filter(s => s.zone === k), got = L.filter(has); return `<h3 class="gh">${z.name[0].toUpperCase() + z.name.slice(1)}</h3>${got.map(s => `<p class="fact"><b>${s.t}.</b> ${s.x}</p>`).join('')}${got.length < L.length ? `<p class="mut">${L.length - got.length} still to find.</p>` : ''}`; }).join('')); return;
  }
  const D = S.wide[set];
  sheet(TITLE[set], `<p class="mut">${LINE[set]} Play them in any order, as many times as you like.</p>${Object.entries(KEYS[set]).map(([k, g]) => `<h3 class="gh">${g.name}</h3><div class="list">${itemsAt(set, k).map((i, n) => `<button class="row" data-i="${i.id}"><i class="dotc" style="background:${D[i.id] ? g.color : 'var(--line)'}"></i><span class="g">${D[i.id] ? `<b>${name(set, i)}</b>${set === 'papers' ? `<br><span class="mut sm">${i.by}, ${i.y}</span>` : ''}` : set === 'counters' ? i.t : set === 'papers' ? `${i.kind}, ${i.y}` : `Offer ${n + 1}`}</span>${D[i.id] ? '<span class="mut sm">Again</span>' : '<span class="link">Play</span>'}</button>`).join('')}</div>`).join('')}`, d => {
    $$('[data-i]', d).forEach(b => { b.onclick = () => { closeSheet(); openGame(set, b.dataset.i); }; });
  });
}
export function aroundCards(S) {
  const P = progress(S);
  return `<div class="sec"><h2>Around the valley</h2><div class="card list">${['tricks', 'counters', 'papers', 'stones'].map(k => `<button class="row" data-shelf="${k}"><span class="g"><b>${TITLE[k]}</b><br><span class="mut sm">${LINE[k]}</span><span class="bar" style="display:block"><b style="width:${P[k][0] / P[k][1] * 100}%;background:var(--leaf)"></b></span></span><span class="n mut">${P[k][0]}/${P[k][1]}</span></button>`).join('')}</div></div>`;
}
// What usually sells to you: reasons from the wait list, and tricks that got you before.
export function sawCard(S) {
  const L = sawList(S); if (!L.length) return '';
  return `<div class="sec"><div class="row"><h2>Tricks you've caught</h2><span class="mut" style="margin-right:4px"><span class="n">${L.length}</span> of ${RULE_KEYS.length}</span></div><div class="card"><p class="mut">Found in real offers you checked.</p><p class="caught">${L.map(([r, n]) => `<span>${r.name}${n > 1 ? ` <b class="n">${n}</b>` : ''}</span>`).join('')}</p></div></div>`;
}
export function lanternCard(S) {
  const L = leftBehind(S), per = goalPerDay(S), sum = notSpent(S); if (!L.length) return '<div class="sec"><h2>Lanterns</h2><div class="card"><p>Check a price and leave the thing behind, and a lantern goes up over the valley.</p></div></div>';
  return `<div class="sec"><div class="row"><h2>Lanterns</h2><span class="mut" style="margin-right:4px"><span class="n">${L.length}</span> up</span></div><div class="card"><p><b class="n">${fmt(sum, S.currency)}</b> left behind${per && sum / per >= 1.5 ? `. That's ${Math.round(sum / per)} days of saving you still have` : ''}.</p></div>
    <div class="card list">${[...L].reverse().slice(0, 6).map(w => `<div class="row"><span class="bk lit">${icon('lantern')}</span><span class="g cut">${esc(w.name)}<br><span class="mut sm">${niceDay(w.doneDay || w.until)}</span></span><span class="n">${fmt(w.amount, S.currency)}</span></div>`).join('')}</div></div>`;
}
export function sellsToYou(S) {
  const pulls = pullCount(S), got = SETS.tricks.items.filter(t => S.wide.tricks[t.id]?.got); if (!pulls.length && !got.length) return '';
  const top = pulls[0] && PULLS[pulls[0][0]];
  return `<div class="sec"><h2>What usually sells to you</h2><div class="card">${top ? `<p><b>${top.label}.</b> ${top.why}</p>${pulls.length > 1 ? `<p class="mut sm" style="margin-top:8px">Also: ${pulls.slice(1, 4).map(p => PULLS[p[0]].label.toLowerCase()).join(', ')}.</p>` : ''}` : ''}${got.length ? `<p ${top ? 'style="margin-top:12px"' : ''}>Tricks that have worked on you: ${got.slice(-6).map(t => `<b>${t.name.toLowerCase()}</b>`).join(', ')}.</p>` : ''}</div></div>`;
}

/* ---------- once, for people who knew the app before ---------- */
export function newsSheet(done) {
  const S = app.S; S.seen.six = S.seen.wide = true;
  const r = (i, t, x) => `<div class="row" style="align-items:flex-start;padding:10px 0">${icon(i)}<span class="g"><b>${t}</b><br><span class="mut">${x}</span></span></div>`;
  sheet('What\'s new', `${r('tag', 'Check a price before you pay', 'Paste or share an offer. It marks the tricks and shows the cost in days of your goal.')}${r('lantern', 'Lanterns', 'Everything you leave behind goes up over the valley.')}${r('go', 'One next thing', 'The four buttons are gone. The valley shows the next thing to do, and tells you when the day is done.')}${r('cart', 'Silas Quill', 'He comes up the trail every day with something to sell, and there\'s a story to go with him.')}<button class="btn" id="bg" style="margin-top:14px">Go to the valley</button>`, d => { $('#bg', d).onclick = closeSheet; }, { onClose: done });
}
export const markVisit = (S, k) => { const first = !S.wide.visited[k]; if (first) S.wide.visited[k] = dayOf(); return first; };
