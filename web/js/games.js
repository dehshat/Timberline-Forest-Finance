// The games in the far places: read an offer at the Fair, run a counter at the harbour, open a paper in the Archive.
// Each is played first and named afterwards, the same way the daily lessons are.

import { app } from './app.js';
import { $, $$, icon } from './ui.js';
import { closeLesson, openShell } from './shell.js';
import { bestFor, DESK } from './counters.js';
import { STALL } from './tricks.js';
import { SHELF } from './papers.js';
import { SETS, finishItem, itemById, nextAt, openAt } from './wide.js';
import { filled, silasGone } from './voice.js';
import { heardSilas, silasFor } from './game.js';
import { CAMP } from './rules.js';
import { play as sfx } from './sound.js';
import { portraits } from './world/portrait.js';
import { esc, hashStr } from './util.js';

const pic = (id, cls) => { const src = app.world && portraits([id])[id]; return src ? `<img class="${cls}" src="${src}" alt="">` : ''; };
const val = (x, m) => (typeof x === 'function' ? x(m) : x);
const GROUP = { tricks: STALL, counters: DESK, papers: SHELF };
const MARK = { tricks: n => `Lamp ${n} of 30 is lit at the Fair.`, counters: n => `Lamp ${n} of 10 is lit on the pier.`, papers: n => `Window ${n} of 30 is lit at the Archive.` };
const FIRST = {
  tricks: 'The shops, prices and people are made up. The tricks are real.',
  counters: 'You play the seller here, so you\'ll know the deal when somebody offers it to you. The numbers are made up.',
  papers: 'These are real documents. The summaries are ours, and short.',
};

let cart = false; // true while the game on screen is the one Silas brought today
export const openGame = (set, id) => { cart = false; const it = itemById(set, id) || nextAt(app.S, set, id); if (it) return PLAY[set](it); };
export const openSilas = () => { const s = silasFor(app.S), it = itemById(s.set, s.id); cart = !s.done; return PLAY[s.set](it); };
const PATTER = {
  tags: 'Silas turns a price tag round so you can read it.', clock: 'Silas taps his watch, and shows you this.', till: 'Silas has it all written up. You only need to pay.',
  free: 'Silas says this one is practically a present.', crowd: 'Silas says everybody down the valley has one.', wire: 'Silas holds out a phone. This came in this morning, and he wants to know what you make of it.',
};
const intro = set => (Object.keys(app.S.wide[set]).length ? '' : `<p class="mut sm" style="margin-top:12px">${FIRST[set]}</p>`);

// Saves the result, then offers the next one at the same stall, desk or shelf.
function wrapUp(K, set, it, ok) {
  const r = finishItem(app.S, set, it.id, ok); app.commit(); sfx(r.fresh ? 'beacon' : 'save');
  if (cart) {
    cart = false; const h = heardSilas(app.S); app.commit();
    return { line: r.fresh ? MARK[set](r.count) : 'You\'d seen this one before, and he knew it.', btns: [['Done', () => { const valley = app.tab === 'valley'; closeLesson(); if (valley && h) app.say(silasGone(h.upgraded ? CAMP[h.upgraded - 1].name : '')); }, 'btn']] };
  }
  const key = it[SETS[set].by], left = openAt(app.S, set, key), leave = () => { const valley = app.tab === 'valley'; closeLesson(); if (r.fresh && valley) app.say(filled(set, r)); };
  return { line: r.fresh ? MARK[set](r.count) : 'You\'ve played this one before. Its light is already on.', btns: [...(left ? [[set === 'counters' ? 'Next customer' : set === 'papers' ? 'Next paper on this shelf' : 'Next offer at this stall', () => openGame(set, key), 'btn']] : []), [left ? 'Done for now' : `${GROUP[set][key].name}: all done`, leave, left ? 'btn alt' : 'btn']] };
}

/* ---------- the Fair: find the line that does the work ---------- */
async function trick(T) {
  const K = await openShell({ topic: 'fair', label: 'An offer', leave: cart ? 'Walk away' : 'Leave the stall', pips: 3, stage: false }); if (!K) return;
  const { m, top, panel, show, stepTo } = K; let tries = 0, over = false;
  top.innerHTML = `<div class="offer"><p class="offer-at" style="background:${STALL[T.stall].color}">${cart ? 'From the cart of Silas Quill' : STALL[T.stall].name}</p>${pic(`goods:${T.stall}`, 'offer-pic')}${T.lines(m).map(([k, t], i) => `<button class="ol ol-${k}" data-l="${i}">${k === 'chk' ? icon('check') : ''}<span>${esc(t)}</span></button>`).join('')}</div>`;
  const lines = $$('[data-l]', top);
  const pick = i => {
    if (over) return; const right = i === null ? !T.hit.length : T.hit.includes(i);
    if (!right && tries === 0) { tries++; sfx('tap'); if (i !== null) { lines[i].classList.add('not'); lines[i].disabled = true; } $('#gsay', panel).textContent = i === null ? 'Not quite. One line here is working on you. Look again.' : 'That line is only telling you a fact. One more look.'; return; }
    over = true; lines.forEach((b, k) => { b.disabled = true; b.classList.toggle('hit', T.hit.includes(k)); }); reveal(right && !tries, right);
  };
  lines.forEach((b, i) => { b.onclick = () => pick(i); });
  stepTo(0, true);
  show(`${cart ? `<p class="mut" style="margin-bottom:6px">${PATTER[T.stall]}</p>` : ''}<p class="ls-q">${val(T.say, m)}</p><p id="gsay" class="mut" style="margin-top:8px">Tap the line that's working on you. Some offers have nothing to hide.</p>${intro('tricks')}`, [['This offer is fair', () => pick(null), 'btn alt']]);
  const reveal = (first, right) => {
    stepTo(1, false); sfx(right ? 'spot' : 'tap'); const fair = !T.hit.length;
    show(`<p class="mut">${fair ? (right ? 'Nothing hidden. You read it right.' : 'This one was honest, start to finish.') : first ? 'You found it first time. It\'s called' : right ? 'That\'s the one. It\'s called' : 'It was the marked line. It\'s called'}</p><p class="ls-name">${T.name}</p>
      <h3 class="gh">${fair ? 'Why it\'s fair' : 'Why it sells you things'}</h3><p>${val(T.why, m)}</p><h3 class="gh">What the seller gets</h3><p>${val(T.who, m)}</p><p class="note"><b>Next time.</b> ${val(T.next, m)}</p>
      ${fair ? '' : '<p class="ls-q" style="margin-top:18px">Has this one ever sold you something?</p>'}`, fair ? [['Continue', () => end(first), 'btn']] : [['Yes, it has', () => end(first, 1)], ['Not that I know of', () => end(first, 0)]]);
  };
  const end = (first, got) => {
    stepTo(2, false); const w = wrapUp(K, 'tricks', T, first), D = app.S.wide.tricks[T.id]; if (got) D.got = 1; else if (got === 0) delete D.got; app.commit();
    show(`<p class="ls-name ls-keep">${val(T.next, m)}</p>${got ? '<p>Good to know. It\'s on your Goals page now, under what usually sells to you.</p>' : ''}<p class="mut" style="margin-top:12px">${w.line}</p>`, w.btns);
  };
}

/* ---------- the harbour: set the deal, three customers ---------- */
async function counter(C) {
  const K = await openShell({ topic: 'harbour', label: C.t, leave: 'Leave the counter', pips: 5 }); if (!K) return;
  const { panel, show, next, ask, plots, stepTo, fx } = K, m = n => K.m(n * C.unit), [A, B] = C.lv, v = { [A[0]]: A[5], [B[0]]: B[5] }, kept = [];
  // Heights are measured against the most each number can reach on these sliders.
  let hi = { hear: 0, pay: 0, keep: 0 }; for (let a = A[2]; a <= A[3] + 1e-9; a += A[4]) for (let b = B[2]; b <= B[3] + 1e-9; b += B[4]) { const o = C.out({ [A[0]]: a, [B[0]]: b }); for (const k in hi) hi[k] = Math.max(hi[k], o[k]); }
  hi.keep = Math.max(hi.keep, hi.pay * 0.35);
  const heard = o => (o.rate ? `${Math.round(o.hear * 10) / 10}%` : o.days || o.count ? `${Math.round(o.hear)}` : m(o.hear));
  const pl = () => { const o = C.out(v); return [[C.kinds[0], `They hear, ${o.say}`, 0.12 + o.hear / hi.hear * 0.88, heard(o)], [C.kinds[1], o.get ? 'They end up with' : o.crowd ? 'They pay between them' : 'They pay in all', 0.12 + o.pay / hi.pay * 0.88, m(o.pay)], [C.kinds[2], 'You keep', Math.max(0, o.keep / hi.keep), m(o.keep)]]; };
  const slider = ([k, l, min, max, step], f) => `<div class="ls-sl"><label for="g-${k}"><span>${l}</span><output class="n" id="o-${k}">${f}</output></label><input type="range" id="g-${k}" min="${min}" max="${max}" step="${step}" value="${v[k]}"></div>`;
  plots(pl()); stepTo(0);
  next(`${cart ? '<p class="mut" style="margin-bottom:6px">Silas has somewhere to be. You\'re minding a counter for him.</p>' : ''}<h1>${C.t}</h1><p>${C.story(m)}</p>${intro('counters')}`, () => serve(0), 'Open the counter');
  function serve(i, tries = 0, why = '') {
    if (i >= C.who.length) return tell(); const W = C.who[i]; stepTo(i + 1, false); K.el.dataset.wide = 'duo';
    show(`<div class="who">${pic(`who:${hashStr(C.id + i) % 40}${/crowd|regulars/.test(W.n) ? ':3' : ''}`, 'who-pic')}<p class="ls-q"><span class="mut">${W.n}</span><br>${W.say(m)}</p></div><p class="gs-no" role="status" ${why ? '' : 'hidden'}>${why}</p>${C.lv.map(L => slider(L, L[6](v[L[0]], m))).join('')}`, [['Make the offer', () => {
      const o = C.out(v), a = W.ok(v, o);
      if (a === true) { kept[i] = o.keep; fx(['spark', 2]); next(`<p class="ls-r">${W.yes}</p><p class="mut" style="margin-top:10px">You keep ${m(o.keep)}.</p>`, () => serve(i + 1)); return; }
      sfx('tap'); if (tries >= 2) return gone(i, a); serve(i, tries + 1, a);
    }, 'btn'], ...(tries ? [[`Let ${W.n} go`, () => gone(i, why), 'btn alt']] : [])]);
    for (const L of C.lv) { const r = $(`#g-${L[0]}`, panel), fill = () => r.style.setProperty('--p', `${(r.value - L[2]) / (L[3] - L[2]) * 100}%`); r.setAttribute('aria-valuetext', L[6](v[L[0]], m)); r.oninput = () => { v[L[0]] = Number(r.value); const t = L[6](v[L[0]], m); $(`#o-${L[0]}`, panel).textContent = t; r.setAttribute('aria-valuetext', t); fill(); plots(pl()); }; fill(); }
    plots(pl());
  }
  function gone(i, why) { kept[i] = 0; fx(['storm', 2]); const W = C.who[i], b = bestFor(C, W); next(`<p class="ls-r">${W.never ? `${W.n} waits, and then goes home with the money still in a pocket.` : `${W.n} thanks you and walks off.`}</p><p class="mut" style="margin-top:10px">${W.never ? 'There was no deal that would have worked.' : `${why} ${b.keep > 0 ? `There was a deal here worth ${m(b.keep)} to you.` : 'A fair price would have left you nothing.'}`}</p>`, () => serve(i + 1)); }
  function tell() {
    stepTo(4); const best = C.who.map(w => bestFor(C, w).keep), two = kept[0] + kept[1]; plots([[C.kinds[2], C.who[0].n, Math.max(0.05, kept[0] / best[0]), m(kept[0])], [C.kinds[2], C.who[1].n, Math.max(0.05, kept[1] / best[0]), m(kept[1])], [C.kinds[2], C.who[2].n, kept[2] / best[0], m(kept[2])]]);
    next(`<p class="ls-told">You kept ${m(two)} from the first two${two >= (best[0] + best[1]) * 0.97 ? ', which is all there was to take' : `. Silas would have got ${m(best[0] + best[1])}`}. From the last one you kept ${m(kept[2])}${best[2] > 0 ? '' : ', and nobody could have done better'}. The deal didn't change. The question did.</p><p class="mut">That has a name.</p><p class="ls-name">${C.name}</p><p>${C.real}</p>`, () => { const [q, o, a, y] = C.q; ask(q, o, a, y, end, '<p class="mut">Now you\'re on the other side.</p>'); });
  }
  function end(ok) { const w = wrapUp(K, 'counters', C, ok); fx(['spark', 0]); show(`<p class="mut">The question to ask</p><p class="ls-name ls-keep">"${C.keep}"</p><p class="mut" style="margin-top:12px">${w.line}</p>`, w.btns); }
}

/* ---------- the Archive: guess what it said, then see what it moved ---------- */
async function paper(P) {
  const K = await openShell({ topic: 'archive', label: 'A paper', leave: 'Put the paper back', pips: 3, stage: false }); if (!K) return;
  const { top, ask, show, stepTo } = K, bar = w => `<i style="width:${w}%"></i>`;
  top.innerHTML = `<div class="doc"><p class="doc-k">${P.kind}</p><p class="doc-t" id="dt"><i style="width:86%"></i><i style="width:58%"></i></p><p class="doc-b" id="db">${bar(34)}</p><p class="doc-y n">${P.y}</p><div class="doc-x">${[96, 100, 91, 98, 64, 0, 97, 93, 100, 72].map(bar).join('')}</div></div>`;
  stepTo(0, false);
  ask(P.ask, P.o, P.a, P.then, ok => {
    stepTo(2, false); const w = wrapUp(K, 'papers', P, ok);
    show(`<p class="ls-name" style="font-size:27px">${P.t}</p><p class="mut">${P.by}, ${P.y}. ${SHELF[P.shelf].name}.</p><p class="note"><b>What to take from it.</b> ${P.use}</p><p class="mut" style="margin-top:12px">${w.line}</p>`, w.btns);
  }, `<p style="margin-bottom:14px">${P.set}</p>`);
  if (intro('papers')) K.panel.insertAdjacentHTML('beforeend', intro('papers'));
  $$('[data-o]', K.panel).forEach(b => b.addEventListener('click', () => { stepTo(1, false); $('#dt').textContent = P.t; $('#db').textContent = P.by; $('.doc', top).classList.add('open'); }));
}
const PLAY = { tricks: trick, counters: counter, papers: paper };
