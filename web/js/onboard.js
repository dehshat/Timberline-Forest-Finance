// First run: a short welcome, then the budget and goal that set the daily line.

import { $, $$, toast } from './ui.js';
import { esc, toINR, SYM } from './util.js';
import { ICON } from './catalog.js';
import { pine } from './art.js';

const DEFAULTS = { INR: [30000, 50000], USD: [2000, 3000], EUR: [1800, 2500] };

function scene() {
  let snags = '', saplings = '';
  [[40, 236, 30], [86, 242, 22], [128, 230, 34], [262, 236, 26], [318, 240, 32], [362, 232, 24]].forEach(([x, y, h]) => {
    snags += `M${x - 1.5},${y}h3l-.5,-${h}l-1,-3l-1,${h * 0.4}l-2.4,-4l1.6,5.4z`;
  });
  [[168, 252, 16], [236, 256, 12], [214, 262, 18]].forEach(([x, y, h]) => { saplings += pine(x, y, h, h * 0.36); });
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<circle cx="300" cy="150" r="60" fill="#f7c46d" opacity=".16"/><circle cx="300" cy="150" r="22" fill="#fbe3a8"/>
<path fill="#58728a" d="M0 190L50 152L84 168L132 116L172 150L210 128L262 170L304 140L352 176L400 150V300H0Z"/>
<path fill="#d8dfe0" d="M132 116L146 130L139 129L134 137L128 129L121 132Z"/>
<path fill="#36505f" d="M0 214L70 196L140 208L220 188L300 206L400 192V300H0Z"/>
<path fill="#3a2f28" d="M0 236L90 226L170 234L250 222L330 232L400 226V300H0Z"/>
<path fill="#1b1512" d="${snags}"/>
<path fill="#2c4a36" d="${saplings}"/>
<g fill="#0c1814"><path d="M0 268L120 258L230 266L400 256V300H0Z"/>
<path d="M192 262L197 180H211L216 262H210L206 196H202L198 262Z"/><path d="M190 180H218V176H190Z"/><path d="M193 176V158H215V176Z"/><path d="M187 159L204 146L221 159Z"/></g>
<rect x="196" y="162" width="16" height="8" fill="#ffd27a"/>
</svg>`;
}

export function showOnboarding({ onStart, onDemo }) {
  const el = $('#onboard');
  el.hidden = false;
  document.body.classList.add('lock');
  welcome();

  function welcome() {
    el.innerHTML = `<div class="scene">${scene()}</div><div class="body">
<h1>Grow back the valley</h1>
<p class="lead">A fire went through this valley a few years ago, and you're the new lookout. Spend less than you planned and save what you can, and the forest grows back. The wildlife follows.</p>
<div class="steps">
  <div><i>${ICON.ledger}</i><span>Log spending like a note: "240 coffee".</span></div>
  <div><i>${ICON.pine}</i><span>Finish a day under your daily line and a sapling goes in overnight.</span></div>
  <div><i>${ICON.paw}</i><span>Twelve species move back as your habits settle. Some dash across the map, so follow the tracks.</span></div>
</div>
<div class="cta"><button class="btn pri" id="obStart">Start my forest</button><button class="btn gh" id="obDemo">Look around a demo valley</button></div>
<p class="priv">${ICON.lock}<span>Everything stays on this phone. No account and no network.</span></p>
</div>`;
    $('#obStart', el).onclick = setup;
    $('#obDemo', el).onclick = () => { hide(); onDemo(); };
    el.scrollTop = 0;
  }

  function setup() {
    let cur = 'INR';
    el.innerHTML = `<div class="body" style="margin-top:0;padding-top:calc(var(--st) + 28px);border-radius:0">
<button class="link" id="obBack" style="display:inline-flex;align-items:center;gap:4px;margin:0 0 14px -4px">${ICON.back.replace('<svg', '<svg width="18" height="18"')}Back</button>
<h1>Set your lines</h1>
<p class="lead">Your monthly budget sets the daily line. Change either of these later in settings.</p>
<div class="fl" style="margin-top:20px">Currency</div>
<div class="seg3" id="obCur">${['INR', 'USD', 'EUR'].map(c => `<button data-c="${c}" class="${c === cur ? 'on' : ''}" aria-pressed="${c === cur}">${SYM[c]} ${c}</button>`).join('')}</div>
<label class="fld"><span id="obBL">Monthly budget</span><input id="obBudget" inputmode="decimal" autocomplete="off"></label>
<label class="fld"><span>Savings goal</span><input id="obGoal" maxlength="28" value="Reserve fund"></label>
<label class="fld"><span id="obTL">Goal amount</span><input id="obTarget" inputmode="decimal" autocomplete="off"></label>
<label class="fld"><span id="obSL">Already saved toward it (optional)</span><input id="obSaved" inputmode="decimal" autocomplete="off" placeholder="0"></label>
<div class="cta"><button class="btn pri" id="obGo">Start my forest</button></div>
<p class="priv">${ICON.lock}<span>These numbers never leave this phone.</span></p>
</div>`;
    const sync = () => {
      const [b, t] = DEFAULTS[cur];
      $('#obBudget', el).placeholder = b.toLocaleString('en-US');
      $('#obTarget', el).placeholder = t.toLocaleString('en-US');
      $('#obBL', el).textContent = `Monthly budget (${SYM[cur]})`;
      $('#obTL', el).textContent = `Goal amount (${SYM[cur]})`;
      $('#obSL', el).textContent = `Already saved toward it (${SYM[cur]}, optional)`;
    };
    sync();
    $$('#obCur button', el).forEach(b => b.onclick = () => {
      cur = b.dataset.c;
      $$('#obCur button', el).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      sync();
    });
    $('#obBack', el).onclick = welcome;
    $('#obGo', el).onclick = () => {
      const n = id => { const v = $(id, el).value.trim(); return v ? parseFloat(v.replace(/[,\s]/g, '')) : NaN; };
      const [db, dt] = DEFAULTS[cur];
      const budget = isNaN(n('#obBudget')) ? db : n('#obBudget');
      const target = isNaN(n('#obTarget')) ? dt : n('#obTarget');
      const saved = isNaN(n('#obSaved')) ? 0 : n('#obSaved');
      if (!(budget > 0) || !(target > 0) || saved < 0) { toast('Budget and goal need amounts above zero.'); return; }
      // Read every field before hide() clears the markup.
      const goalName = $('#obGoal', el).value.trim() || 'Reserve fund';
      hide();
      onStart({ currency: cur, budget: toINR(budget, cur), goalName, goalTarget: toINR(target, cur), saved: toINR(saved, cur) });
    };
    el.scrollTop = 0;
  }

  function hide() {
    el.hidden = true;
    el.innerHTML = '';
    document.body.classList.remove('lock');
  }
}
export const onboardingOpen = () => !$('#onboard').hidden;
export { esc };
