// The Money, Goals and Journal pages.

import { app } from './app.js';
import { $, $$, closeSheet, icon, sheet } from './ui.js';
import { BEACON_NAME, CAMP, CATS, SPECIES } from './rules.js';
import { activeGoal, byCategory, dailyLine, fmt, goalPct, goalPlan, lever, month, savedFor } from './money.js';
import { beacons, campLevel, learned, lessonFor, nextCamp, resident } from './game.js';
import { budgetSheet, decideSheet, goalSheet, logSheet, settingsSheet, speciesSheet, wantSheet } from './sheets.js';
import { openLesson } from './lesson.js';
import { aroundCards, lanternCard, sawCard, sellsToYou, shelfSheet } from './around.js';
import { scene, storyCard, toggleParts } from './tale.js';
import { openCheck } from './offer.js';
import { LESSONS, TOPICS, lessonById } from './lessons.js';
import { portraits } from './world/portrait.js';
import { dayOf, daysBetween, esc, longDay, monthOf, niceDay } from './util.js';

const TOPO = `<svg class="topo" viewBox="0 0 390 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${215 + i * 22} 190C${190 + i * 24} ${120 + i * 8} ${262 + i * 14} ${92 + i * 12} ${278 + i * 12} ${40 + i * 18}S${356 + i * 7} ${-8 + i * 22} 410 ${10 + i * 26}"/>`).join('')}</svg>`;
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let shown = 40;

export function money(el) {
  const S = app.S, c = S.currency, t = dayOf(), m = month(S, t), g = activeGoal(S), lv = lever(S, g, t), cats = byCategory(S, monthOf(t) + '-01', t), top = cats[0]?.amount || 1;
  const list = [...S.entries].sort((a, b) => (a.day === b.day ? b.at - a.at : a.day < b.day ? 1 : -1)); let last = '';
  el.innerHTML = `<div class="head">${TOPO}<h1>${MONTH[Number(t.slice(5, 7)) - 1]}</h1>
      <p class="fig n">${fmt(Math.abs(m.left), c)}</p><p>${m.left < 0 ? 'over' : 'left of'} <span class="n">${fmt(m.budget, c)}</span>${m.left < 0 ? ' budget' : `, with ${m.daysLeft} ${m.daysLeft === 1 ? 'day' : 'days'} to go`}</p>
      <div class="bar" role="img" aria-label="${Math.round(m.spent / (m.budget || 1) * 100)}% of the budget spent"><b class="${m.spent > m.planned ? 'over' : ''}" style="width:${Math.min(100, m.spent / (m.budget || 1) * 100)}%"></b><u style="left:${Math.min(99.5, m.planned / (m.budget || 1) * 100)}%"></u></div><p class="mut sm">The mark is where an even month would be today.${monthOf(S.startDay) === monthOf(t) && Number(S.startDay.slice(8)) > 1 ? ` This month counts from ${niceDay(S.startDay) === 'Today' ? 'today' : longDay(S.startDay)}, so it gets a share of your ${fmt(S.budget, c)}.` : ''}</p></div>
    <div class="sec"><button class="btn" id="mlog">${icon('plus')}Log spending</button></div>
    <div class="sec"><div class="card duo"><div><span class="mut sm">Today's line</span><b class="n">${fmt(dailyLine(S, t), c)}</b></div><div><span class="mut sm">Spent this month</span><b class="n">${fmt(m.spent, c)}</b></div><div><span class="mut sm">Bills, outside the line</span><b class="n">${fmt(m.bills, c)}</b></div><div><span class="mut sm">Saved this month</span><b class="n sav">${fmt(m.saved, c)}</b></div></div></div>
    ${lv ? `<div class="sec"><h2>Fastest lever</h2><div class="card"><p>${lv.cat} is your largest flexible spend. Trim it by 10% and save the difference, about <b class="n">${fmt(Math.max(1, Math.round(lv.monthly)), c)}</b> a month${lv.sooner > 0 ? `, and ${esc(g.name)} lands <b>${lv.sooner} ${lv.sooner === 1 ? 'day' : 'days'} sooner</b>` : `. Over a year that's <b class="n">${fmt(Math.max(12, Math.round(lv.monthly * 12)), c)}</b> toward ${esc(g.name)}`}.</p></div></div>` : ''}
    ${cats.length ? `<div class="sec"><h2>Where it went</h2><div class="card">${cats.map((x, i) => `<div ${i ? 'style="margin-top:14px"' : ''}><div class="row"><span class="g">${x.cat}</span><span class="n">${fmt(x.amount, c)}</span></div><div class="bar"><b style="width:${Math.max(2, x.amount / top * 100)}%;background:${CATS[x.cat].color}"></b></div></div>`).join('')}</div></div>` : ''}
    <div class="sec"><div class="row"><h2>Entries</h2><button class="link" id="mb">Change budget</button></div>
      ${list.length ? list.slice(0, shown).map(e => { const h = e.day !== last ? `${last ? '</div>' : ''}<div class="day"><span>${niceDay(e.day)}</span></div><div class="card list">` : ''; last = e.day; return `${h}<button class="row" data-e="${esc(e.id)}"><i class="dotc" style="background:${e.type === 'save' ? 'var(--leaf)' : CATS[e.cat].color}"></i><span class="g cut">${esc(e.note || (e.type === 'save' ? 'Saved' : e.cat))}<br><span class="mut sm">${e.type === 'save' ? esc(S.goals.find(x => x.id === e.goalId)?.name || 'Savings') : e.cat}</span></span><span class="n ${e.type === 'save' ? 'sav' : ''}">${e.type === 'save' ? '+' : ''}${fmt(e.amount, c)}</span></button>`; }).join('') + '</div>' : '<div class="card"><p>No entries yet. Log what you spent today and it shows up here.</p></div>'}
      ${list.length > shown ? '<button class="btn alt" id="mm" style="margin-top:12px;background:var(--card)">Show older entries</button>' : ''}</div>`;
  $('#mb', el).onclick = budgetSheet; $('#mlog', el).onclick = () => logSheet(); if ($('#mm', el)) $('#mm', el).onclick = () => { shown += 60; money(el); };
  $$('[data-e]', el).forEach(b => { b.onclick = () => logSheet({ edit: S.entries.find(e => e.id === b.dataset.e) }); });
}

export function goals(el) {
  const S = app.S, c = S.currency, t = dayOf(), g = activeGoal(S), p = goalPlan(S, g, t), bs = beacons(S, g), others = S.goals.filter(x => x !== g);
  const wait = S.wants.filter(w => w.state === 'waiting').sort((a, b) => (a.until < b.until ? -1 : 1)), passed = S.wants.filter(w => w.state === 'passed');
  const pace = p.left === 0 ? 'Fully saved.' : p.onPace === null ? (p.eta ? `At the last four weeks' pace you'll get there around <b>${longDay(p.eta)}</b>.` : 'Log a saving and the arrival date shows here.') : p.onPace ? `On pace. You'll get there around <b>${longDay(p.eta)}</b>.` : `At this pace it lands around <b>${longDay(p.eta)}</b>, after your target date. ${fmt(p.needWeek, c)} a week gets it back on time.`;
  el.innerHTML = `<div class="head">${TOPO}<div class="row"><h1 class="g cut">${esc(g.name)}</h1><button class="ib" id="ge2" aria-label="Edit goal">${icon('pen')}</button></div>
      <p class="fig n">${fmt(p.saved, c)}</p><p>of <span class="n">${fmt(g.target, c)}</span>${g.by && !g.doneAt ? ` by ${longDay(g.by)}` : ''}</p><div class="bar" role="img" aria-label="${Math.floor(p.pct)}% saved"><b style="width:${p.pct}%"></b></div>
      <p class="mut sm">${Math.floor(p.pct)}% saved${p.left && p.needWeek ? `. ${fmt(p.needWeek, c)} a week keeps the date.` : ''}</p></div>
    <div class="sec"><button class="btn" id="gs">${g.doneAt ? 'Set the next goal' : 'Log a saving'}</button><p class="note" style="background:var(--card)">${pace}</p></div>
    <div class="sec"><h2>Beacons</h2><div class="card list">${bs.map(b => `<div class="row"><span class="bk ${b.lit ? 'lit' : b.ready ? 'rdy' : ''}">${icon('flame')}</span><span class="g"><b>${BEACON_NAME[b.i]}</b><br><span class="mut sm">${b.lit ? `Lit ${longDay(dayOf(g.lit[b.i]))}` : b.ready ? 'Ready to light' : b.short ? `<span class="n">${fmt(b.short, c)}</span> to go` : 'Light the one before it first'}</span></span>${b.ready ? `<button class="link" data-b="${b.i}">Light it</button>` : `<span class="n mut">${fmt(b.amount, c)}</span>`}</div>`).join('')}</div></div>
    <div class="sec"><div class="row"><h2>Wait list</h2><button class="link" id="ga">Add</button></div>${wait.length ? `<div class="card list">${wait.map(w => { const n = daysBetween(t, w.until); return `<button class="row" data-w="${esc(w.id)}"><span class="bk ${n <= 0 ? 'rdy' : ''}">${icon('wait')}</span><span class="g cut">${esc(w.name)}<br><span class="mut sm">${n <= 0 ? 'Time to decide' : n === 1 ? '1 day left' : n + ' days left'}</span></span><span class="n">${fmt(w.amount, c)}</span></button>`; }).join('')}</div>` : '<div class="card"><p>About to buy something you didn\'t plan? Check it first, then wait three days.</p><button class="btn alt" id="gc" style="margin-top:12px">Check a price</button></div>'}
      ${passed.length ? `<p class="mut sm" style="margin:10px 4px">Left behind so far: ${passed.length}, worth <span class="n">${fmt(passed.reduce((a, w) => a + w.amount, 0), c)}</span>.</p>` : ''}</div>
    ${sellsToYou(S)}
    <div class="sec"><div class="row"><h2>${others.length ? 'Other goals' : 'Another goal'}</h2><button class="link" id="gn3">New goal</button></div>${others.length ? `<div class="card list">${others.map(o => `<button class="row" data-g="${esc(o.id)}"><span class="g cut">${esc(o.name)}<br><span class="mut sm">${o.doneAt ? `Funded ${longDay(dayOf(o.doneAt))}` : `${Math.floor(goalPct(S, o))}% of ${fmt(o.target, c)}`}</span></span>${o.doneAt ? `<span class="n sav">${fmt(savedFor(S, o), c)}</span>` : '<span class="link">Switch</span>'}</button>`).join('')}</div>` : '<div class="card"><p>The mountain follows one goal at a time. You can keep others here and switch.</p></div>'}</div>`;
  $('#ge2', el).onclick = () => goalSheet(g); $('#gs', el).onclick = () => (g.doneAt ? goalSheet() : logSheet({ type: 'save' })); $('#ga', el).onclick = wantSheet; if ($('#gc', el)) $('#gc', el).onclick = () => openCheck(); $('#gn3', el).onclick = () => goalSheet();
  $$('[data-w]', el).forEach(b => { b.onclick = () => decideSheet(S.wants.find(w => w.id === b.dataset.w)); });
  $$('[data-g]', el).forEach(b => { b.onclick = () => { const o = S.goals.find(x => x.id === b.dataset.g); if (o.doneAt) return; S.goalId = o.id; app.commit(); }; });
  $$('[data-b]', el).forEach(b => { b.onclick = () => { if (app.world) { app.show('valley'); app.world.take('beacon'); } else app.light(Number(b.dataset.b)); }; });
}

// Field notes: every lesson finished, newest first, each with its one line to keep.
let allNotes = false;
const topicDone = (S, k) => LESSONS.filter(l => l.topic === k && S.learn.done[l.id]).length;
function noteSheet(id) {
  const l = lessonById(id), d = app.S.learn.done[id];
  sheet(l.name, `<p style="font-size:19px;font-weight:600;line-height:1.35">${l.keep}</p><p style="margin-top:12px">${l.real}</p>${l.src ? `<p class="mut" style="margin-top:10px">${l.src}</p>` : ''}<p class="mut sm" style="margin-top:12px">From "${l.t}", ${niceDay(d.first).toLowerCase()}.</p><button class="btn" id="np" style="margin-top:16px">Play it again</button>`, r => { $('#np', r).onclick = () => { closeSheet(); openLesson(id); }; });
}
function notes(S, t) {
  const got = learned(S).sort((a, b) => (S.learn.done[a.id].first < S.learn.done[b.id].first ? 1 : -1)), due = S.learn.day !== t, list = allNotes ? got : got.slice(0, 4);
  return `<div class="sec"><div class="row"><h2>Field notes</h2><span class="mut" style="margin-right:4px"><span class="n">${got.length}</span> of ${LESSONS.length}</span></div>
    ${due ? `<div class="card"><b>${lessonFor(S, t).t}</b><p class="mut">Today's story from the trading post. About three minutes.</p><button class="btn" id="jl" style="margin-top:12px">Play today's lesson</button></div>` : ''}
    ${got.length ? `<div class="card list">${list.map(l => `<button class="lnote" data-n="${l.id}" style="--c:${TOPICS[l.topic].color}"><span class="fl">${icon('learn')}</span><span><b>${l.name}</b><br><span class="mut">${l.keep}</span></span></button>`).join('')}${got.length > 4 ? `<button class="link" id="jm">${allNotes ? 'Show fewer' : 'Show all notes'}</button>` : ''}</div>
    <div class="card duo">${Object.entries(TOPICS).map(([k, x]) => `<div><span class="mut sm">${x.name}</span><div class="bar"><b style="width:${topicDone(S, k) / 7 * 100}%;background:${x.color}"></b></div></div>`).join('')}</div>` : ''}</div>`;
}

export function journal(el) {
  const S = app.S, t = dayOf(), seen = Object.keys(S.sightings).length, lvl = campLevel(S), nx = nextCamp(S), done = S.goals.filter(g => g.doneAt), im = portraits([...SPECIES.map(s => s.id), 'camp' + lvl]);
  el.innerHTML = `<div class="head">${TOPO}<div class="row"><h1 class="g">Journal</h1><button class="btn" id="js" style="width:auto;min-height:44px;background:var(--pine2);color:#fff;font-size:16px">Settings</button></div>
      <p style="margin-top:10px"><span class="n">${S.trees.length}</span> ${S.trees.length === 1 ? 'tree' : 'trees'} planted, <span class="n">${seen}</span> of ${SPECIES.length} species</p></div>
    ${storyCard(S)}
    ${lanternCard(S)}
    ${sawCard(S)}
    ${notes(S, t)}
    ${aroundCards(S)}
    <div class="sec"><h2>Camp</h2><div class="card">${im['camp' + lvl] ? `<img class="campimg" src="${im['camp' + lvl]}" alt="Your camp">` : ''}<b>${CAMP[lvl - 1].name}</b><p class="mut">${nx ? `${nx.need - S.errands} more ${nx.need - S.errands === 1 ? 'visit' : 'visits'} from Silas until: ${nx.name.toLowerCase()}. He leaves something for camp each time.` : 'Everything is built.'}</p></div></div>
    <div class="sec"><h2>Wildlife</h2><div class="grid">${SPECIES.map(s => { const r = resident(S, s), k = S.sightings[s.id]; return `<button class="sp ${k ? '' : 'no'}" data-sp="${s.id}">${im[s.id] ? `<i><img src="${im[s.id]}" alt=""></i>` : ''}<b>${k || r ? s.name : 'Unknown'}</b><span class="mut sm">${k ? `Seen on ${k.n} ${k.n === 1 ? 'day' : 'days'}` : r ? 'In the valley now' : `At ${s.trees} trees`}</span></button>`; }).join('')}</div></div>
    ${done.length ? `<div class="sec"><h2>Funded goals</h2><div class="card list">${done.map(g => `<div class="row"><span class="bk lit">${icon('flame')}</span><span class="g cut"><b>${esc(g.name)}</b><br><span class="mut sm">${longDay(dayOf(g.doneAt))}</span></span><span class="n">${fmt(savedFor(S, g), S.currency)}</span></div>`).join('')}</div></div>` : ''}`;
  $('#js', el).onclick = settingsSheet; if ($('#jp', el)) $('#jp', el).onclick = () => { toggleParts(); journal(el); }; $$('[data-part]', el).forEach(b => { b.onclick = () => scene(Number(b.dataset.part)); }); $$('[data-shelf]', el).forEach(b => { b.onclick = () => shelfSheet(b.dataset.shelf); }); if ($('#jl', el)) $('#jl', el).onclick = () => openLesson(); if ($('#jm', el)) $('#jm', el).onclick = () => { allNotes = !allNotes; journal(el); }; $$('[data-n]', el).forEach(b => { b.onclick = () => noteSheet(b.dataset.n); }); $$('[data-sp]', el).forEach(b => { b.onclick = () => speciesSheet(b.dataset.sp); });
}
