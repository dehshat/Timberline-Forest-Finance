// First run: a short welcome, then the budget and goal that set the daily line.

import { $, $$, toast } from './ui.js';
import { toINR, SYM } from './util.js';
import { ICON } from './catalog.js';
import { picker, bindPicker } from './screens/trail.js';
import { partner } from './partner-art.js';
import { STARTERS } from './companion.js';
import { nameSheet } from './screens/wishes.js';
import { importBackup } from './screens/privacy.js';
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
<path fill="#1b3530" d="M0 244Q70 219 162 252T400 239V300H0Z"/>
<path fill="#2a4a3a" d="M0 265Q211 238 400 267V300H0Z"/>
<g transform="translate(83 189) scale(.85)">${partner('pika')}</g>
<g transform="translate(238 190) scale(.85)">${partner('kingfisher')}</g>
<g transform="translate(149 167) scale(1.09)">${partner('marten')}</g>
<g fill="#ffe799">${[23,60,77,112,146,246,297,341,370].map((x,i)=>`<circle class="glint" cx="${x}" cy="${180+(i*37)%90}" r="${i%3+1}" style="animation-delay:-${i*.35}s"/>`).join('')}</g>
</svg>`;
}

export function showOnboarding({onStart,onDemo}) {
  const el=$('#onboard');
  const nicknames={};
  let cur='INR', starter=null, sound=true, draft={};
  el.hidden=false;
  el.style.zIndex='50';
  document.body.classList.add('lock');
  function screen(html) {
    el.innerHTML=html;
    el.scrollTop=0;
    const heading=$('h1,h2',el);
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  }
  function welcome() {
    screen(`<div class="scene">${scene()}</div><div class="body firstLight">
      <div class="trailLabel">Timberline</div>
      <h1>A forest of your own</h1>
      <p class="lead">A fire swept through this valley. Pick a friend to help you bring it back. Days within budget grow trees, and savings bring wildlife home.</p>
      <div class="cta"><button class="btn pri" id="obStart">Meet your companions ${ICON.chev}</button>
      <div class="g2"><button class="btn gh" id="obDemo">Try a demo</button><button class="btn gh" id="obRestore">Restore backup</button></div></div>
      <p class="priv">${ICON.lock} Offline on your device. No sign-in.</p></div>`);
    $('#obStart').onclick=choose;
    $('#obDemo').onclick=()=>{hide();onDemo();};
    $('#obRestore').onclick=importBackup;
  }
  function choose() {
    screen(`<div class="body choose"><button class="link" id="obBack">‹ Back</button>
      ${picker(true)}
      <button class="toggle" role="switch" id="obSound" aria-checked="${sound}"><span>Sound effects</span><span class="sw2"></span></button></div>`);
    $('#obBack').onclick=welcome;
    $('#obSound').onclick=e=>{sound=!sound;e.currentTarget.setAttribute('aria-checked',String(sound));};
    bindPicker(el,id=>{starter=id;setup();},()=>sound);
    if (starter) $('button[data-starter="'+starter+'"]',el).click();
  }
  function setup() {
    const friend=STARTERS[starter].name;
    screen(`<div class="body choose">
      <button class="link" id="obEdit">‹ Change companion</button>
      <div class="obFriend"><svg viewBox="0 0 96 96" aria-hidden="true">${partner(starter)}</svg>
      <div><button class="nameBtn" id="obName">${nicknames[starter]||friend} · Rename ${ICON.chev}</button><h1>One number to start</h1></div></div>
      <p class="lead">How much do you want to spend this month? We’ll show what’s left for today.</p>
      <div class="seg3" id="obCur">${Object.keys(DEFAULTS).map(c=>`<button data-c="${c}">${SYM[c]} ${c}</button>`).join('')}</div>
      <label class="fld"><span>Monthly spending budget</span><input id="obBudget" inputmode="decimal" autocomplete="off"></label>
      <details class="trailMore" id="obMore"><summary>Add a savings goal · optional</summary>
        <label class="fld"><span>Goal name</span><input id="obGoal" maxlength="28" placeholder="Reserve fund"></label>
        <label class="fld"><span>Goal amount</span><input id="obTarget" inputmode="decimal"></label>
        <label class="fld"><span>Already saved</span><input id="obSaved" inputmode="decimal" placeholder="0"></label>
      </details>
      <div class="cta"><button class="btn pri" id="obGo">Enter the forest</button>
        <button class="btn gh" id="obLater">Set my budget later</button></div>
      <p class="fine" id="obHint"></p></div>`);
    $('#obName').onclick=()=>nameSheet(starter,nicknames[starter],name=>{
      nicknames[starter]=name;
      $('#obName').innerHTML=(name||friend)+' · Rename '+ICON.chev;
    });
    const fields=['obBudget','obGoal','obTarget','obSaved'];
    for (const k of fields) $('#'+k).value=draft[k] || '';
    $('#obMore').open=!!draft.open;
    $('#obEdit').onclick=()=>{
      for (const k of fields) draft[k]=$('#'+k).value;
      draft.open=$('#obMore').open;
      choose();
    };
    const sync=()=>{
      for (const b of $$('#obCur button')) {
        b.classList.toggle('on',b.dataset.c===cur);
        b.setAttribute('aria-pressed',String(b.dataset.c===cur));
      }
      const [b,t]=DEFAULTS[cur], money=n=>SYM[cur]+n.toLocaleString('en-US');
      $('#obBudget').placeholder='e.g. '+money(b);
      $('#obTarget').placeholder=money(t);
      $('#obHint').textContent='If you skip, we’ll use a sample budget of '+money(b)+'. The starter goal is '+money(t)+'. Change both anytime in Settings.';
    };
    $$('#obCur button').forEach(b=>b.onclick=()=>{cur=b.dataset.c;sync();});
    sync();
    function finish(later) {
      const number=(id,fallback)=>{
        const text=$(id).value.trim().replace(/[,\s]/g,'');
        return !text ? fallback : /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : NaN;
      };
      const [b,t]=DEFAULTS[cur], budget=later?b:number('#obBudget',NaN);
      const target=number('#obTarget',t), saved=number('#obSaved',0);
      if (!(budget>0 && budget<1e12)) {toast('Enter a monthly budget or choose to set it later.');return;}
      if (!(target>0 && target<1e12 && saved>=0 && saved<1e12)) {
        $('#obMore').open=true;
        toast('Check the goal amount and savings.');return;
      }
      const goalName=$('#obGoal').value.trim() || 'Reserve fund';
      hide();
      onStart({currency:cur, budget:toINR(budget,cur),goalName,goalTarget:toINR(target,cur),
        saved:toINR(saved,cur), starter,sound,nickname:nicknames[starter],estimate:later});
    }
    $('#obGo').onclick=()=>finish(false);
    $('#obLater').onclick=()=>finish(true);
  }
  function hide() {
    el.hidden=true;
    el.innerHTML='';
    document.body.classList.remove('lock');
  }
  welcome();
}
export const onboardingOpen=()=>!$('#onboard').hidden;
