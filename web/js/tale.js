// Shows the scenes of the valley's story, one line at a time, and plays old ones back from the journal.

import { app } from './app.js';
import { $, icon, sheetOpen } from './ui.js';
import { closeLesson, lessonOpen, openShell } from './shell.js';
import { PARTS, finishPart, storyNow } from './story.js';
import { stamp } from './voice.js';
import { play as sfx } from './sound.js';
import { portraits } from './world/portrait.js';

const WHO = { silas: ['Silas Quill', 'cast:silas'], lookout: ['', 'cast:tower'] };
export async function scene(i, done) {
  const P = PARTS[i], K = await openShell({ topic: 'story', label: P.t, leave: 'Close the story', pips: P.scene.length, stage: false }); if (!K) return;
  const im = app.world ? portraits(['cast:silas', 'cast:tower']) : {}, end = closeLesson;
  const line = k => {
    const [who, t] = P.scene[k], [name, pic] = WHO[who], last = k === P.scene.length - 1, nx = PARTS[i + 1]; K.stepTo(k, false); K.el.dataset.who = who;
    K.top.innerHTML = im[pic] ? `<img class="cast" src="${im[pic]}" alt="">` : `<div class="cast none">${icon(who === 'silas' ? 'cart' : 'radio')}</div>`; sfx('tap');
    K.show(`${k ? '' : `<p class="mut sm">Part ${i + 1} of ${PARTS.length}: ${P.t}</p>`}<p class="${name ? 'speaker' : 'n sm mut'}">${name || stamp()}</p><p class="ls-q line">${t}</p>${last && nx ? `<p class="note"><b>Next in the story.</b> ${nx.goal}.</p>` : ''}`, [[last ? (done ? 'Back to the valley' : 'Close') : 'Continue', last ? end : () => line(k + 1), 'btn']]);
  };
  K.me.onClose = done; line(0);
}
// Called whenever the valley comes to rest. Plays the next scene if its goal has been met.
let t = 0;
export function maybeTale() {
  clearTimeout(t); const S = app.S; if (!S?.setup || S.tour >= 0 || !storyNow(S)?.ready) return;
  t = setTimeout(() => {
    if (app.tab !== 'valley' || document.hidden) return; if (lessonOpen() || sheetOpen() || app.world?.busy()) return maybeTale();
    const now = finishPart(app.S); if (!now) return; app.commit();
    scene(now.i, () => { const W = app.world, f = now.P.after; if (W && f === 'beacons') W.showBeacons(() => maybeTale()); else if (W && f === 'places' && !Object.keys(app.S.wide.visited).length) W.showPlaces(() => maybeTale()); else maybeTale(); });
  }, 900);
}
let all = false;
export const toggleParts = () => { all = !all; };
export function storyCard(S) {
  const now = storyNow(S), n = S.story.n;
  return `<div class="sec"><div class="row"><h2>The story so far</h2><span class="mut" style="margin-right:4px"><span class="n">${n}</span> of ${PARTS.length}</span></div><div class="card list">${now ? `<div class="part now"><b>${now.P.t}</b><br><span>${now.met ? 'Done. The next scene comes tomorrow.' : `${now.P.goal}.`}</span>${now.P.need > 1 ? `<span class="bar" style="display:block"><b style="width:${now.have / now.P.need * 100}%;background:var(--amber)"></b></span><span class="mut sm">${now.have} of ${now.P.need}</span>` : ''}</div>` : '<div class="part"><b>All twelve parts told</b><br><span class="mut">Silas still comes up most mornings.</span></div>'}
    ${PARTS.slice(0, n).map((P, i) => [P, i]).reverse().slice(0, all ? 12 : 2).map(([P, i]) => `<button class="row" data-part="${i}"><span class="n mut">${i + 1}</span><span class="g">${P.t}</span><span class="link">Read</span></button>`).join('')}${n > 2 ? `<button class="link" id="jp">${all ? 'Show fewer' : 'Show every part'}</button>` : ''}</div></div>`;
}
