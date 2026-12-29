// Check a price before paying it. The offer goes in on one side of a paper tag, and what it costs comes out on the other.

import { app } from './app.js';
import { $, $$, icon, toast } from './ui.js';
import { closeLesson, openShell } from './shell.js';
import { EXAMPLES, goalPerDay, priceLine, readOffer, ruleBy, weigh } from './check.js';
import { addWant } from './store.js';
import { handOver, park } from './mirror.js';
import { logSheet, paySheet } from './sheets.js';
import { activeGoal, fmt } from './money.js';
import { CURRENCY } from './rules.js';
import { PULLS } from './wide.js';
import { guessCat } from './parse.js';
import { left as leftLine } from './voice.js';
import { play as sfx } from './sound.js';
import { readClip, shareImage } from './native.js';
import { dayOf, esc, round2 } from './util.js';

const WORD = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const sized = t => `style="--fs:${Math.min(60, Math.round(300 / Math.max(5, t.length) * 1.7))}px"`;

export async function openCheck(text = '') {
  const S = app.S, c = S.currency, K = await openShell({ topic: 'check', label: 'Check a price', leave: 'Close', pips: 0, stage: false }); if (!K) return;
  const { top, panel, show, el } = K; let example = false, pull = null;
  top.innerHTML = `<div class="tag" id="tag"><svg class="string" viewBox="0 0 20 120" aria-hidden="true"><path d="M10 0V112" fill="none" stroke="currentColor" stroke-width="2"/></svg><div class="tag-in"><div class="face front"><p id="tn"></p><p id="tp" class="n"></p><s id="tw" class="n"></s></div><div class="face back" aria-live="polite"><p id="tb"></p><p id="ts"></p></div></div></div>`;
  const face = o => { const p = o?.price ? fmt(o.price, c) : `${CURRENCY[c].sym} ?`; $('#tn').textContent = o?.name || 'What does it cost you?'; $('#tp').outerHTML = `<p id="tp" class="n" ${sized(p)}>${p}</p>`; $('#tw').textContent = o?.was > o?.price ? fmt(o.was, c) : ''; $('#tw').hidden = !(o?.was > o?.price); };
  const flip = on => $('#tag').classList.toggle('flip', on);

  /* ---------- in ---------- */
  function ask(value = '', note = '') {
    el.dataset.wide = false; example = false; flip(false); face(null);
    show(`<h1>Check it before you pay</h1><p class="mut">Paste an offer, or type a price. It stays on this phone.</p><div class="paste"><textarea class="in" id="ot" rows="3" maxlength="2000" autocomplete="off" aria-label="The offer or the price" placeholder="Headphones ${fmt(CURRENCY[c].unit * 29.99, c)}, only 2 left">${esc(value)}</textarea><button class="link" id="op">Paste</button></div><p class="err" id="oe" role="alert">${note}</p>`,
      [['Check it', () => go($('#ot').value), 'btn'], ['Show me one first', () => { example = true; go(EXAMPLES[c]); }, 'btn alt']]);
    $('#op').onclick = async () => { const t = await readClip(); if (t) { $('#ot').value = t.slice(0, 2000); sfx('tap'); $('#oe').textContent = ''; } else { $('#oe').textContent = 'Nothing to paste. Hold the box and choose Paste, or type it in.'; $('#ot').focus(); } };
    $('#ot').oninput = () => { $('#oe').textContent = ''; };
  }
  function go(t) {
    const o = readOffer(t);
    if (!o.price && !o.hits.length) { ask(t, t.trim() ? 'No price in that. Add a number, like 1499.' : 'Paste an offer or type a price first.'); return; }
    S.checks.n++; if (!example) for (const k of new Set(o.hits.map(h => h.rule.key))) S.checks.saw[k] = (S.checks.saw[k] || 0) + 1;
    app.commit(); pull = o.hits.find(h => h.rule.pull)?.rule.pull || null; result(o);
  }

  /* ---------- out ---------- */
  function result(o) {
    const W = o.scam ? [] : weigh(S, o.price), main = W[0], n = o.hits.length; face(o); el.dataset.wide = 'check'; let k = 0;
    if (o.scam) { $('#tb').outerHTML = '<p id="tb" style="--fs:44px">Don\'t pay</p>'; $('#ts').textContent = 'This reads like a scam.'; } else if (main) { $('#tb').outerHTML = `<p id="tb" ${sized(main.big)}>${main.big}</p>`; $('#ts').textContent = main.small; }
    sfx('tap'); if (o.scam || main) setTimeout(() => { if (K.el.contains(top) && $('#tag')) { flip(true); sfx('save'); } }, K.calm ? 0 : 900);
    const also = W.slice(1).map((w, i) => `${i ? w.big.toLowerCase() : w.big} ${w.small}`).join(', or '), split = priceLine(S, o);
    const marked = () => { let h = '', at = 0; o.hits.forEach((x, i) => { if (!x.n || x.i < at) return; h += esc(o.text.slice(at, x.i)) + `<button class="mk" data-h="${i}" aria-pressed="false">${esc(o.text.slice(x.i, x.i + x.n))}</button>`; at = x.i + x.n; }); return h + esc(o.text.slice(at)); };
    show(`${also || split ? `<p class="also">${[split, also && `That's also ${also[0].toLowerCase()}${also.slice(1)}.`].filter(Boolean).join(' ')}</p>` : ''}
      ${n ? `<h2 class="chk-h">${WORD[n] || n} ${n === 1 ? 'thing here is' : 'things here are'} working on you</h2><div class="said">${marked()}</div><div class="why" id="why" aria-live="polite"></div>`
        : `<h2 class="chk-h">What's pulling you?</h2><div class="chips" id="pull">${Object.entries(PULLS).map(([v, p]) => `<button type="button" data-v="${v}" aria-pressed="false">${p.label}</button>`).join('')}</div><p class="note" id="pw" hidden></p>`}
      ${!o.price && !o.scam ? `<div class="f"><label for="oa">What does it cost?</label><input class="in n" id="oa" inputmode="decimal" maxlength="12" autocomplete="off"></div>` : ''}<p class="err" id="oe" role="alert"></p>`,
    example ? [['Now check one of mine', () => ask(), 'btn'], ['Done', closeLesson, 'btn alt']]
      : o.scam ? [['Close it', closeLesson, 'btn'], ['Check something else', () => ask(), 'btn alt']]
        : [['Leave it', () => leave(o), 'btn'], ['Wait 3 days', () => wait(o), 'btn alt'], ['I\'m buying it', () => buy(o), 'btn alt']], example || o.scam ? '' : 'trio');
    const pick = i => { k = i; const r = o.hits[i].rule; $$('[data-h]', panel).forEach(b => { const on = Number(b.dataset.h) === i; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest' }); });
      $('#why').innerHTML = `<p><b>${r.name}.</b> ${r.why}</p><p class="ask">${r.next}</p>${n > 1 ? `<button class="link" id="wn">Next one, ${(i + 1) % n + 1} of ${n}</button>` : ''}`; if (n > 1) $('#wn').onclick = () => { sfx('tap'); pick((k + 1) % n); }; };
    if (n) { pick(0); $$('[data-h]', panel).forEach(b => { b.onclick = () => { sfx('tap'); pick(Number(b.dataset.h)); }; }); }
    else $('#pull').onclick = e => { const b = e.target.closest('button'); if (!b) return; pull = b.dataset.v; $$('#pull button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#pw').hidden = false; $('#pw').textContent = PULLS[pull].why; };
    const more = document.createElement('div'); more.className = 'more';
    more.innerHTML = `${n && !example ? '<button class="link" id="os">Share what I spotted</button>' : ''}${!S.settings.pay && o.price && !example ? '<button class="link" id="oh">Show prices in hours of work</button>' : ''}`; panel.append(more);
    if ($('#os')) $('#os').onclick = () => shareCard(o); if ($('#oh')) $('#oh').onclick = () => paySheet(() => result(o));
    panel.scrollTop = 0;
  }
  const price = o => { if (!o.price && $('#oa')) o.price = round2(Number($('#oa').value.replace(/[,\s]/g, '')) || 0); if (o.price > 0 && o.price < 1e9) return true; $('#oe').textContent = 'Add the price first.'; $('#oa')?.focus(); return false; };
  const title = o => o.name || 'Something';
  function leave(o) {
    if (!price(o)) return; const w = addWant(S, { name: title(o), amount: o.price, days: 0, pull }); w.state = 'passed'; w.doneDay = dayOf(); park(S, w, true); closeLesson(); app.commit(); app.release(w);
  }
  function wait(o) { if (!price(o)) return; park(S, addWant(S, { name: title(o), amount: o.price, days: 3, pull })); closeLesson(); sfx('log'); app.commit(); app.say(`I'll keep a lantern at camp for ${title(o)}. Ask me again in three days.`); if (app.tab !== 'valley') toast('Waiting three days. It\'s on your Goals page.'); }
  function buy(o) { if (!price(o)) return; if (handOver(`log?a=${o.price}&n=${encodeURIComponent(title(o))}`)) return; closeLesson(); logSheet({ preset: { amount: o.price, note: title(o), cat: guessCat(title(o)) === 'Other' ? 'Shopping' : guessCat(title(o)) } }); }
  if (text) go(text); else ask();
}

// Something left behind: a lantern goes up, and the Lookout says what stayed in hand.
export function release(w) {
  const S = app.S, g = activeGoal(S), per = goalPerDay(S), say = () => app.say(leftLine(S, w, per && g ? Math.round(w.amount / per) : 0));
  if (app.tab !== 'valley') app.show('valley'); sfx('beacon'); if (app.world) app.world.showLantern(say); else { say(); toast('Left behind. You earned a seed.'); }
}

/* ---------- a picture to share: the tricks, and nothing about the person's money ---------- */
async function shareCard(o) {
  const names = [...new Set(o.hits.map(h => h.rule.name))].slice(0, 5), W = 1080, H = 1350, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = cv.getContext('2d'); if (!x) return;
  await document.fonts.ready; const sky = x.createLinearGradient(0, 0, 0, H); [[0, '#23463e'], [0.55, '#7f8f77'], [1, '#f0b878']].forEach(([a, b]) => sky.addColorStop(a, b)); x.fillStyle = sky; x.fillRect(0, 0, W, H);
  x.fillStyle = '#17302b'; x.beginPath(); x.moveTo(0, H); [[0, 1130], [170, 1010], [300, 1090], [520, 930], [700, 1080], [860, 1000], [W, 1120], [W, H]].forEach(p => x.lineTo(...p)); x.fill();
  x.strokeStyle = '#fffaf0'; x.lineWidth = 4; x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, 190); x.stroke();
  const [l, t, w, h] = [130, 150, 820, 300 + names.length * 104]; x.fillStyle = '#fffaf0'; x.beginPath(); [[l + 110, t], [l + w - 110, t], [l + w, t + 110], [l + w, t + h], [l, t + h], [l, t + 110]].forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.fill(); x.fillStyle = '#7f8f77'; x.beginPath(); x.arc(W / 2, t + 50, 20, 0, 7); x.fill();
  const put = (s, px, py, f, col, al = 'left') => { x.font = f; x.fillStyle = col; x.textAlign = al; let z = parseInt(f.match(/(\d+)px/)[1], 10); while (x.measureText(s).width > w - 140 && z > 24) x.font = f.replace(/\d+px/, `${--z}px`); x.fillText(s, px, py); };
  put(names.length === 1 ? 'One trick in one offer' : `${WORD[names.length]} tricks in one offer`, W / 2, t + 165, '700 60px Barlow', '#17302b', 'center'); names.forEach((s, i) => { x.fillStyle = '#eb9a45'; x.fillRect(l + 70, t + 236 + i * 104, 14, 54); put(s, l + 110, t + 280 + i * 104, '600 50px Barlow', '#17302b'); });
  put('Timberline', W / 2, 1220, '700 64px Barlow', '#ffffff', 'center'); put('Check a price before you pay it', W / 2, 1280, '400 38px Barlow', '#e6ede8', 'center');
  cv.toBlob(b => b && shareImage(b, `${names.length === 1 ? 'One trick' : `${WORD[names.length]} tricks`} in one offer: ${names.join(', ').toLowerCase()}.`), 'image/png');
}
export const sawList = S => Object.entries(S.checks.saw).sort((a, b) => b[1] - a[1]).map(([k, n]) => [ruleBy(k), n]);
