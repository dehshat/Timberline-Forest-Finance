// The full-screen frame every game is played in: a picture on top, words and answers underneath.
// Lessons, the Fair, the harbour counters and the Archive all use it, one at a time.

import { app } from './app.js';
import { $, $$, icon } from './ui.js';
import { fmt } from './money.js';
import { CURRENCY } from './rules.js';
import { play as sfx } from './sound.js';
import { clamp } from './util.js';

let open = null;
export const lessonOpen = () => !!open;
const shade = on => ['main', '#tabs'].forEach(q => { $(q).inert = on; });
export function closeLesson() {
  if (!open) return false;
  clearInterval(open.timer); open.stage?.dispose();
  const f = open.onClose; open = null;
  const el = $('#lesson'); el.hidden = true; delete el.dataset.who; el.innerHTML = ''; delete el.dataset.wide; shade(false); app.show(app.tab); f?.(); return true;
}
// Resolves to the tools a game needs, or null if another one opened first. stage: false leaves the top free for a drawing in HTML.
export async function openShell({ topic, label, leave, pips = 4, stage = true }) {
  closeLesson();
  const S = app.S, scale = CURRENCY[S.currency].unit, m = n => fmt(Math.round(n * scale * 100) / 100, S.currency), calm = S.settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = $('#lesson'), me = open = { stage: null, timer: 0 }; el.hidden = false; shade(true); app.world?.stop();
  el.dataset.topic = topic; el.setAttribute('aria-label', label);
  el.innerHTML = `<div class="ls-stage"><div class="ls-cv"></div><div class="ls-labs" ${stage ? '' : 'hidden'}></div><div class="ls-top"><button class="ib" id="lx" aria-label="${leave}">${icon('close')}</button><div class="pips" role="img">${'<i></i>'.repeat(pips)}</div></div></div><div class="ls-panel" id="lp" tabindex="-1" aria-live="polite"></div>`;
  $('#lx').onclick = closeLesson;
  if (stage && app.world) try { const { createStage } = await import('./world/stage.js'); if (open !== me) return null; me.stage = createStage($('.ls-cv', el), S.companion, calm); } catch (e) { console.warn('Lesson stage unavailable:', e.message); }

  const labs = $('.ls-labs', el), panel = $('#lp');
  const plots = p => {
    if (!p) return; me.stage?.set(p);
    const key = p.length + (me.stage ? '' : 'b'); if (labs.dataset.k !== key) { labs.dataset.k = key; labs.style.gridTemplateColumns = `repeat(${p.length}, 1fr)`; labs.classList.toggle('flat', !me.stage); labs.innerHTML = p.map(() => `<div>${me.stage ? '' : '<u><i></i></u>'}<b class="n"></b><span></span></div>`).join(''); }
    [...labs.children].forEach((d, i) => { $('b', d).textContent = p[i][3] ?? ''; $('span', d).textContent = p[i][1]; if (!me.stage) $('i', d).style.height = `${clamp(p[i][2]) * 100}%`; });
  };
  const fx = f => { if (!f) return; me.stage?.fx(f); sfx(f[0] === 'storm' ? 'plant' : 'spot'); };
  const stepTo = (n, wide = n < 2) => { el.dataset.wide = wide; $$('.pips i', el).forEach((i, k) => i.classList.toggle('on', k <= n)); };
  // Every screen is some copy and a set of answers. Answers call back with their index.
  const show = (h, btns = [], cls = '') => { panel.innerHTML = `${h}<div class="ls-o ${cls}">${btns.map((b, i) => `<button class="${b[2] || 'opt'}" data-o="${i}">${b[0]}</button>`).join('')}</div>`; panel.scrollTop = 0; $$('[data-o]', panel).forEach((b, i) => { b.onclick = () => { sfx('tap'); btns[i][1](i); }; }); panel.focus({ preventScroll: true }); };
  const next = (h, f, t = 'Continue') => show(h, [[t, f, 'btn']]);
  const ask = (q, opts, right, why, done, head = '') => show(`${head}<p class="ls-q">${q}</p>`, opts.map((o, i) => [o, () => {
    const ok = i === right; $$('[data-o]', panel).forEach((b, k) => { b.disabled = true; if (k === right) b.classList.add('yes'); else if (k === i) b.classList.add('not'); }); sfx(ok ? 'spot' : 'tap');
    const d = document.createElement('div'); d.innerHTML = `<p class="note"><b>${ok ? 'Yes.' : 'Not quite.'}</b> ${why}</p>`; const b = document.createElement('button'); b.className = 'btn'; b.id = 'lc'; b.textContent = 'Continue'; b.onclick = () => { sfx('tap'); done(ok); }; d.append(b); panel.append(d); d.scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' });
  }]));
  return { me, el, top: $('.ls-cv', el), panel, m, calm, plots, fx, stepTo, show, next, ask };
}
