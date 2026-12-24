// First run. Setup asks for a goal, a budget and a companion, then the tour runs in the valley.
// Neither can be skipped. Progress is saved after every step.

import { app } from './app.js';
import { $, $$, icon } from './ui.js';
import { CURRENCY } from './rules.js';
import { newGoal } from './store.js';
import { dailyLine, fmt } from './money.js';
import { beacons, loggedOn, seedsLeft } from './game.js';
import { goalForm, importFlow, logSheet, petPicker } from './sheets.js';
import { play } from './sound.js';
import { dayOf } from './util.js';

const pips = (n, i) => `<div class="pips" role="img" aria-label="Step ${i + 1} of ${n}">${Array.from({ length: n }, (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>`;

export function setup() {
  const el = $('#setup'), S = app.S; el.hidden = false; document.body.classList.add('touring');
  const panel = h => { el.innerHTML = `<div class="panel">${h}</div>`; el.scrollTop = 0; };
  const welcome = () => {
    el.className = ''; panel(`<p class="brand">Timberline</p><p style="margin-top:12px;font-size:18px">Save for one real goal, and learn one new thing about money every day. What you put aside takes you up this mountain.</p><p class="mut" style="margin-top:8px">It takes about five minutes a day. Nothing you enter leaves this phone.</p><button class="btn" id="a">Set my goal</button><button class="btn warn" id="b" style="margin-top:4px;color:var(--ink2)">I have a backup</button>`);
    $('#a').onclick = () => { play('tap'); goal(); }; $('#b').onclick = importFlow;
  };
  const goal = () => {
    el.className = 'full'; panel(`${pips(3, 0)}<h1>Your goal</h1><div class="seg" style="margin-top:12px">${Object.entries(CURRENCY).map(([k, c]) => `<button data-c="${k}" aria-pressed="${k === S.currency}">${c.sym} ${k}</button>`).join('')}</div><div id="gf"></div><button class="btn" id="a">Continue</button>`);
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
    $('#a').onclick = () => { S.setup = true; if (!S.moved) S.gift = 2; S.tour = 0; el.hidden = true; app.begin(); };
  };
  if (S.goals.length) (S.budget ? pet : budget)(); else welcome();
}

/* ---------- the tour ---------- */
export function tour() {
  const S = app.S, W = app.world, panel = $('#panel');
  if (S.tour < 0) return finish();
  document.body.classList.add('touring'); app.show('valley');
  const next = () => { app.logged = app.didPlant = null; W?.skip(); S.tour++; app.commit(); if (S.tour >= 6) { S.tour = -1; app.commit(); finish(); } else tour(); };
  const card = (h, p, btn, f) => { panel.innerHTML = `<div class="tourcard">${pips(6, S.tour)}<h2>${h}</h2><p>${p}</p>${btn ? `<button class="btn" id="tb">${btn}</button>` : ''}</div>`; if (btn) $('#tb').onclick = f; app.fit(); };
  const steps = [
    () => { if (!W) return next(); W.setTour('walk'); W.setMarker(() => { play('spot'); next(); }); card('Walk to the light', 'The stick walks. Drag anywhere else to look round, or tap a spot and your ranger goes there.', 'Walk there for me', () => W.take('marker')); },
    () => { W?.setTour('log'); if (loggedOn(S, dayOf())) return next(); app.logged = next; card('Log your day', 'This is the habit everything else grows from. Add one thing you spent today, or say you spent nothing.', 'Log today', () => logSheet()); },
    () => { W?.setTour('plant'); if (!seedsLeft(S)) return next(); app.didPlant = next; card('Plant your seed', 'Each day you log earns a seed. Trees bring the wildlife back, and planted trees are never taken away.', 'Find a good spot', () => (W ? W.take('plant') : app.plantAuto())); },
    () => { const b = beacons(S), c = S.currency, n = b.find(x => !x.lit) || b[3]; W?.setTour('beacons'); W?.showBeacons(); card('Four beacons to the top', `Your savings light them. ${n.short ? `The next needs <b class="n">${fmt(n.short, c)}</b> more, and` : 'The first is ready, and'} each one clears the cloud from another part of the mountain.`, 'Got it', next); },
    () => { S.seen.wide = true; if (!W) return next(); W.setTour('places'); W.showPlaces(); card('Three places to wander', 'A Fair full of selling tricks, a harbour where you run the counter, and an Archive of papers that moved fortunes. None of it is due. The compass opens the map.', 'Got it', next); },
    () => { W?.setTour('day'); card("A day's work", 'Log, hear a story at the trading post, plant, then run one short errand. Each story is a small game, and it teaches one idea about money. After that the day is done.', 'Start', next); },
  ];
  steps[S.tour]();
}
function finish() { document.body.classList.remove('touring'); app.world?.hour(null); app.world?.setTour(null); app.logged = app.didPlant = null; app.commit(); app.greet(true); }
