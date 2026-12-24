// Plays a lesson: a look back, the story, the game, then the name for what just happened and one question.

import { app } from './app.js';
import { $, $$, icon } from './ui.js';
import { closeLesson, openShell } from './shell.js';
import { LESSONS, TOPICS, lessonById } from './lessons.js';
import { finishLesson, lessonFor, recallFor } from './game.js';
import { activeGoal, fmt, savedFor } from './money.js';
import { raised } from './voice.js';
import { play as sfx } from './sound.js';
import { clamp, dayOf, esc, longDay } from './util.js';

export { closeLesson, lessonOpen } from './shell.js';
const val = (x, ...a) => (typeof x === 'function' ? x(...a) : x);

export async function openLesson(id) {
  const S = app.S, today = dayOf(), daily = !id || lessonFor(S, today).id === id, L = id ? lessonById(id) : lessonFor(S, today), P = L.play;
  const K = await openShell({ topic: L.topic, label: 'Lesson', leave: 'Leave the lesson' }); if (!K) return;
  const { me, m, calm, panel, plots, fx, stepTo, show, next, ask } = K;

  /* ---------- the five kinds of play. Each ends with done(result) ---------- */
  const PLAY = {
    choose(done) {
      const r = [], round = k => { if (k >= P.rounds.length) return done(r); const R = P.rounds[k]; plots(val(R.p, m));
        show(`<p class="ls-q">${val(R.say, m)}</p>`, R.o.map(([t, reply, p, f], i) => [val(t, m), () => { r.push(i); plots(val(p, m)); fx(f); next(`<p class="ls-r">${val(reply, m)}</p>`, () => round(k + 1)); }])); };
      round(0);
    },
    sim(done) {
      const s = P.init(); s.k = 0;
      const turn = () => { if (s.end || s.k >= P.n) return done(s); const k = s.k; plots(P.p(s, m, k)); s.say = null;
        const os = P.o(s, k, m); show(`<p class="ls-q">${P.say(s, k, m)}</p>`, os.map(([t, f]) => [t, () => {
          f(s); const stay = s.stay; s.stay = 0; if (!stay) s.k++; plots(P.p(s, m, k)); fx(s.fx || (stay ? null : P.fx?.(k))); s.fx = null;
          if (s.say) next(`<p class="ls-r">${s.say}</p>`, turn); else turn();
        }]), os.length > 4 ? 'many' : ''); };
      turn();
    },
    guess(done) {
      let g = P.start; const gp = () => [P.at(0, m)[0], P.gl || 'Your guess', P.gv ? P.gv(g) : g / P.max, P.gt ? P.gt(g, m) : P.f(g, m)], blank = () => { const a = P.at(0, m); return [a[0], a[1], a[2], a[3]]; };
      plots([gp(), blank()]);
      show(`<p class="ls-q">${P.ask}</p>${slider(g, P.f(g, m))}`, [['Lock it in', () => {
        let k = 0; const every = calm ? 1 : clamp(5200 / P.steps, 60, 420); show('<p class="ls-r">Watch the one on the right.</p>');
        me.timer = setInterval(() => { k++; plots([gp(), P.at(k, m)]); if (k % Math.ceil(P.steps / 10) === 0) sfx('tap'); if (k >= P.steps) { clearInterval(me.timer); fx(['spark', 1]); next(`<p class="ls-r">${Math.abs(g - P.answer) <= (P.max - P.min) * 0.06 ? 'Very close.' : g < P.answer ? 'It came out higher than you said.' : 'It came out lower than you said.'}</p>`, () => done(g)); } }, every);
      }, 'btn']]);
      slide(v => { g = v; plots([gp(), blank()]); return P.f(g, m); });
    },
    tune(done) {
      let v = P.start, k = 0; const goal = () => { const G = P.goals[k]; const draw = () => { const o = P.out(v, m); plots(o.p); $('#lsay').textContent = o.say; const b = $('[data-o]', panel); b.disabled = !G.ok(v); b.textContent = G.ok(v) ? 'That\'s it' : 'Keep moving the slider'; return P.f(v, m); };
        show(`<p class="ls-q">${val(G.ask, m)}</p>${slider(v, P.f(v, m))}<p class="mut" id="lsay"></p>`, [['', () => { fx(['spark', 0]); next(`<p class="ls-r">${G.then}</p>`, () => { k++; if (k < P.goals.length) goal(); else done(v); }); }, 'btn']]);
        slide(x => { v = x; return draw(); }); draw(); };
      goal();
    },
    split(done) {
      const n = P.p.length, w = [...P.start], six = 6, map = P.p.map((_, i) => i); if (P.mix) map.sort(() => Math.random() - 0.5);
      let me100 = 100, rival = 100; const left = () => six - w.reduce((a, b) => a + b, 0), pl = () => P.p.map(([kd, l], i) => [kd, l, w[i] ? 0.2 + w[i] / six * 0.8 : 0.08, m(me100 * w[i] / six)]);
      const round = k => {
        if (k >= P.rounds.length) return done({ me: me100, rival }); plots(pl());
        show(`<p class="ls-q">${k ? `You have ${m(me100)}. Same split, or move some?` : `Place ${six} stacks. Together they're worth ${m(100)}.`}</p><div class="ls-split" style="grid-template-columns:repeat(${n},1fr)">${P.p.map((x, i) => `<div><button class="ib" data-up="${i}" aria-label="One more on ${x[1]}">${icon('plus')}</button><b class="n" data-w="${i}">${w[i]}</b><button class="ib" data-dn="${i}" aria-label="One less on ${x[1]}">${icon('minus')}</button></div>`).join('')}</div><p class="mut" id="lsay"></p>`, [['', () => {
          const R = P.rounds[k], x = map.map(i => R.x[i]); me100 *= w.reduce((a, c, i) => a + c / six * x[i], 0); rival *= P.rival[1].reduce((a, c, i) => a + c * x[i], 0);
          plots(P.p.map(([kd, l], i) => [kd, l, w[i] ? (0.2 + w[i] / six * 0.8) * x[i] : 0.08 * x[i], x[i] === 1 ? 'Same' : `${x[i] > 1 ? '+' : '-'}${Math.round(Math.abs(x[i] - 1) * 100)}%`])); fx([R.fx[0], map.indexOf(R.fx[1])]);
          next(`<p class="ls-r">${R.say} You have ${m(me100)}.</p>`, () => round(k + 1));
        }, 'btn']]);
        const upd = () => { $$('[data-w]', panel).forEach((b, i) => { b.textContent = w[i]; }); $$('[data-up]', panel).forEach(b => { b.disabled = left() === 0; }); $$('[data-dn]', panel).forEach((b, i) => { b.disabled = w[i] === 0; }); const g = $('[data-o]', panel); g.disabled = left() > 0; g.textContent = left() ? `${left()} left to place` : 'See what the year brings'; plots(pl()); };
        $$('[data-up]', panel).forEach((b, i) => { b.onclick = () => { if (left()) { w[i]++; sfx('tap'); upd(); } }; }); $$('[data-dn]', panel).forEach((b, i) => { b.onclick = () => { if (w[i]) { w[i]--; sfx('tap'); upd(); } }; }); upd();
      };
      round(0);
    },
    market(done) {
      let cash = P.cash, own = P.own; const top = Math.max(...P.prices);
      const day = k => { const p = P.prices[Math.min(k, P.prices.length - 1)], worth = cash + own * p; if (k >= P.prices.length) return done({ me: worth, hold: P.cash / P.prices[0] * last(P.prices) });
        plots([[P.kind, 'Today\'s price', p / top, m(p)], ['coins', own ? `Yours, in ${P.thing}` : 'Yours, in cash', worth / Math.max(worth, 200), m(worth)]]);
        if (k && p < P.prices[k - 1] * 0.6) fx(['storm', 0]);
        show(`<p class="ls-q">Day ${k + 1} of ${P.prices.length}. ${P.say[k]}</p>`, own ? [[k === P.prices.length - 1 ? 'Keep it to the end' : 'Hold', () => day(k + 1)], [`Sell at ${m(p)}`, () => { cash += own * p; own = 0; day(k + 1); }]] : [[`Buy at ${m(p)}`, () => { own = cash / p; cash = 0; day(k + 1); }], ['Ignore him', () => day(k + 1)]].map(o => (P.kind === 'tulip' && o[0] === 'Ignore him' ? ['Leave it', o[1]] : o))); };
      day(0);
    },
  };
  const last = a => a[a.length - 1];
  const slider = (v, t) => `<div class="ls-sl"><output class="n" id="lo">${t}</output><input type="range" id="lr" min="${P.min}" max="${P.max}" step="${P.step}" value="${v}" aria-label="${esc(val(P.ask, m) || 'Move to change the picture')}"></div>`;
  const slide = f => { const r = $('#lr'), o = $('#lo'), fill = () => r.style.setProperty('--p', `${(r.value - P.min) / (P.max - P.min) * 100}%`); r.oninput = () => { o.textContent = f(Number(r.value)); r.setAttribute('aria-valuetext', o.textContent); fill(); }; r.setAttribute('aria-valuetext', o.textContent); fill(); };

  /* ---------- the order of things ---------- */
  const story = () => { stepTo(0); const first = !Object.keys(S.learn.done).length; plots(preview()); next(`<h1>${L.t}</h1><p>${val(L.story, m)}</p>${first ? '<p class="mut sm" style="margin-top:10px">The numbers in these stories are made up. They teach how things work. They aren\'t advice on what to buy.</p>' : ''}`, () => { stepTo(1); PLAY[P.type](reveal); }, 'Play'); };
  const preview = () => (P.type === 'choose' ? val(P.rounds[0].p, m) : P.type === 'sim' ? P.p({ ...P.init(), k: 0 }, m, 0) : P.type === 'guess' ? [P.at(0, m), P.at(P.steps, m)].slice(0, 1) : P.type === 'tune' ? P.out(P.start, m).p : P.type === 'split' ? P.p.map(([k, l]) => [k, l, 0.6, '']) : [[P.kind, 'Today\'s price', P.prices[0] / Math.max(...P.prices), m(P.prices[0])]]);
  const reveal = r => { stepTo(2); fx(['spark', 0]); sfx('save'); next(`<p class="ls-told">${L.told(r, m)}</p><p class="mut">That has a name.</p><p class="ls-name">${L.name}</p><p>${L.real}</p>${L.src ? `<p class="mut sm" style="margin-top:10px">${L.src}</p>` : ''}`, check); };
  const check = () => { stepTo(3); const [q, o, a, why] = L.q; ask(val(q, m), o.map(x => val(x, m)), a, why, finish, '<p class="mut">Same idea, different place.</p>'); };
  const finish = ok => {
    const r = finishLesson(S, L.id, ok, today), g = activeGoal(S); app.commit(); sfx('beacon'); fx(['spark', 0]);
    const mine = L.mine?.({ f: n => fmt(Math.round(n), S.currency), saved: g ? savedFor(S, g) : 0, budget: S.budget, goal: g ? esc(g.name) : '', by: g?.by ? longDay(g.by) : '' });
    next(`<p class="mut">${L.name}</p><p class="ls-name ls-keep">${L.keep}</p>${mine ? `<p class="note"><b>With your numbers.</b> ${mine}</p>` : ''}<p class="mut sm" style="margin-top:12px">${r.fresh ? `Flag ${r.count} of ${LESSONS.length} goes up on the trail.` : 'This one\'s flag is already flying.'} It's in your journal.</p>`, () => { const tab = app.tab; closeLesson(); if (r.fresh && tab === 'valley') { app.world?.showFlag(r.count - 1); app.say(raised(L.name, r.count, LESSONS.length)); } }, r.fresh ? 'Raise the flag' : 'Done');
  };
  const back = daily && S.learn.day !== today ? recallFor(S, today) : null;
  if (back) { stepTo(-1); plots(preview()); ask(`"${back.lesson.t}" was about`, back.names, back.right, back.lesson.keep, story, '<p class="mut">Before today\'s story, one from earlier.</p>'); } else story();
}
export const topicOf = l => TOPICS[l.topic];
