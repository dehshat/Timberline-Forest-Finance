// First run. It opens with one offer to read, because that's what the app is for. Setup then asks for a goal,
// a budget and a companion, and a three-step tour runs in the valley. The story introduces everything after that.
// Neither can be skipped. Progress is saved after every step.

import { app } from './app.js';
import { $, $$, icon } from './ui.js';
import { CURRENCY } from './rules.js';
import { newGoal } from './store.js';
import { dailyLine, fmt } from './money.js';
import { portraits } from './world/portrait.js';
import { loggedOn, seedsLeft } from './game.js';
import { finishItem } from './wide.js';
import { goalForm, importFlow, logSheet, petPicker } from './sheets.js';
import { play } from './sound.js';
import { dayOf } from './util.js';

const pips = (n, i) => `<div class="pips" role="img" aria-label="Step ${i + 1} of ${n}">${Array.from({ length: n }, (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>`;

export function setup() {
  const el = $('#setup'), S = app.S; el.hidden = false; document.body.classList.add('touring');
  const panel = h => { el.innerHTML = `<div class="panel">${h}</div>`; el.scrollTop = 0; };
  const welcome = () => {
    el.className = ''; panel(`<p class="brand">Timberline</p><p style="margin-top:12px;font-size:19px;line-height:1.35">Shops are very good at selling. This is where you get good at noticing.</p><p class="mut" style="margin-top:8px">Works offline. Nothing you enter leaves this phone.</p><button class="btn" id="a">Start</button><button class="btn warn" id="b" style="margin-top:4px;color:var(--ink2)">I have a backup</button>`);
    $('#a').onclick = () => { play('tap'); offer(); }; $('#b').onclick = importFlow;
  };
  // Played before anything is explained or asked for.
  const offer = () => {
    const C = CURRENCY[S.currency], m = n => fmt(n * C.unit, S.currency), im = app.world ? portraits(['cast:silas'])['cast:silas'] : ''; let tries = 0;
    const L = [['h', 'Brass lamp'], ['was', `Was ${m(80)}`], ['now', m(35)], ['p', 'Works with any standard bulb']];
    el.className = 'full'; panel(`<div class="meet">${im ? `<img src="${im}" alt="">` : ''}<p><b>A man with a cart stops you on the trail.</b><br><span id="oq">One line on his tag is working on you. Tap it.</span></p></div><div class="lamp">${L.map(([k, t], i) => `<button class="ol ol-${k}" data-l="${i}"><span>${t}</span></button>`).join('')}</div><div id="oa"></div>`);
    $$('[data-l]', el).forEach(b => { b.onclick = () => {
      if (b.dataset.l !== '1' && tries++ < 1) { play('tap'); b.classList.add('not'); b.disabled = true; $('#oq').textContent = 'That one\'s only a fact. Which line makes the price look good?'; return; }
      play('spot'); $$('[data-l]', el).forEach(x => { x.disabled = true; x.classList.toggle('hit', x.dataset.l === '1'); }); finishItem(S, 'tricks', 'oldprice', b.dataset.l === '1' && tries < 2); app.commit();
      $('#oq').textContent = b.dataset.l === '1' ? 'That\'s the one.' : 'It was the old price.';
      $('#oa').innerHTML = `<p class="ls-name" style="font-size:27px;margin-top:16px">A made-up old price</p><p>Nobody ever paid ${m(80)}. It's printed there so that ${m(35)} feels like a win.</p><p style="margin-top:10px">Timberline finds lines like that in real offers, and shows you what a price costs in days of something you want more.</p><button class="btn" id="a">So what do I want?</button>`;
      $('#a').onclick = () => { play('tap'); goal(); }; $('#oa').scrollIntoView({ block: 'end' });
    }; });
  };
  const goal = () => {
    el.className = 'full'; panel(`${pips(3, 0)}<h1>What do you want more?</h1><p class="mut">One real thing to save for. Every price you check is counted against it.</p><div class="seg" style="margin-top:12px">${Object.entries(CURRENCY).map(([k, c]) => `<button data-c="${k}" aria-pressed="${k === S.currency}">${c.sym} ${k}</button>`).join('')}</div><div id="gf"></div><button class="btn" id="a">Continue</button>`);
    const f = goalForm($('#gf'), null, S.currency);
    $$('[data-c]', el).forEach(b => { b.onclick = () => { S.currency = b.dataset.c; goal(); }; });
    $('#a').onclick = () => { const x = f.read(); if (!x) return; const g = newGoal({ name: x.name, target: x.target, by: x.by, base: x.saved }); S.goals = [g]; S.goalId = g.id; app.commit(); budget(); };
  };
  const budget = () => {
    el.className = 'full'; const C = CURRENCY[S.currency];
    panel(`${pips(3, 1)}<h1>Your monthly spending</h1><p class="mut">What you can spend in a month after rent, bills and savings. A rough figure is fine, and you can change it later.</p><label class="lab" for="ba" style="margin-top:18px">Per month</label><div class="amt"><span class="n">${C.sym}</span><input id="ba" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="${C.budget}" value="${S.budget || ''}"></div><p class="note" id="bn">This sets your daily line: how much you can spend today and still finish the month on plan.</p><p class="err" id="be" role="alert"></p><button class="btn" id="a">Continue</button>`);
    const read = () => { const n = Number($('#ba').value.replace(/[,\s]/g, '')); return n > 0 && n < 1e9 ? n : 0; };
    $('#ba').oninput = () => { const n = read(); if (n) { S.budget = n; $('#bn').innerHTML = `Today's line would be <b class="n">${fmt(dailyLine(S), S.currency)}</b>.`; } };
    $('#a').onclick = () => { const n = read(); if (!n) { $('#be').textContent = 'Enter an amount above zero.'; return; } S.budget = n; app.commit(); pet(); };
  };
  const pet = () => {
    el.className = 'full'; panel(`${pips(3, 2)}<h1>Who's coming with you?</h1><p class="mut">Company for the trail. You can swap any time.</p>${petPicker(S.companion)}<button class="btn" id="a">Go to camp</button>`);
    $$('[data-pet]', el).forEach(b => { b.onclick = () => { S.companion = b.dataset.pet; $$('[data-pet]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); app.world?.refresh(S); play('tap'); }; });
    $('#a').onclick = () => { S.setup = true; if (!S.moved) S.gift = 2; S.tour = 0; S.seen.six = S.seen.wide = true; el.hidden = true; app.begin(); };
  };
  if (S.goals.length) (S.budget ? pet : budget)(); else welcome();
}

/* ---------- the tour ---------- */
export function tour() {
  const S = app.S, W = app.world, panel = $('#panel');
  if (S.tour > 2) S.tour = -1; // left part-way through an older, longer tour
  if (S.tour < 0) return finish();
  document.body.classList.add('touring'); app.show('valley');
  const next = () => { app.logged = app.didPlant = null; W?.skip(); S.tour++; app.commit(); if (S.tour >= 3) { S.tour = -1; app.commit(); finish(); } else tour(); };
  const card = (h, p, btn, f) => { panel.innerHTML = `<div class="tourcard">${pips(3, S.tour)}<h2>${h}</h2><p>${p}</p>${btn ? `<button class="btn" id="tb">${btn}</button>` : ''}</div>`; if (btn) $('#tb').onclick = f; app.fit(); };
  const steps = [
    () => { if (!W) return next(); W.setTour('walk'); W.setMarker(() => { play('spot'); next(); }); card('Walk to the light', 'The stick walks. Drag anywhere else to look round, or tap a spot and your ranger goes there.', 'Walk there for me', () => W.take('marker')); },
    () => { W?.setTour('log'); if (loggedOn(S, dayOf())) return next(); app.logged = next; card('Log your day', 'Add one thing you spent today, or say you spent nothing. It takes ten seconds, and it\'s the only thing to keep up.', 'Log today', () => logSheet()); },
    () => { W?.setTour('plant'); if (!seedsLeft(S)) return next(); app.didPlant = next; card('Plant your seed', 'Each day you log earns a seed. Trees bring the wildlife back, and planted trees are never taken away.', 'Find a good spot', () => (W ? W.take('plant') : app.plantAuto())); },
  ];
  steps[S.tour]();
}
function finish() { const S = app.S; document.body.classList.remove('touring'); app.world?.hour(null); app.world?.setTour(null); app.logged = app.didPlant = null; S.seen.day = dayOf(); app.commit(); }
