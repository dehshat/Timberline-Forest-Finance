import { openFerry } from './ferry.js';
import { ferryHint } from '../ferry.js';
import { app, saveNow } from '../app.js';
import { $, sheet } from '../ui.js';
import { ICON } from '../catalog.js';
import { play } from '../sound.js';
import { esc, SYM, PRESETS } from '../util.js';
import { money } from '../express.js';
import { friendName, cleanName, STARTERS } from '../companion.js';
import { portrait } from '../trail-art.js';
import { treeScene, littleFriend } from '../wish-art.js';
import { VISITORS, ELEMENTS, progress, visitor, pageFor, chooseLeaf, trySpend } from '../wishes.js';

const elements=['sun','pine','haze'];
const badge=id=>`<svg viewBox="0 0 100 100" class="wishBadge" aria-hidden="true">${littleFriend(id)}</svg>`;
const sprout=`<svg viewBox="0 0 52 52" class="wishBadge" aria-hidden="true">
  <circle cx="26" cy="26" r="25" fill="#654853"/><path d="M25 43Q25 16 43 8" fill="none" stroke="#ffe599" stroke-width="3"/>
  <path d="M27 30Q25 7 44 10Q47 25 27 30" fill="#ffcf65"/><path d="M26 34Q8 34 8 17Q26 18 26 34" fill="#93e1b4"/>
  <path d="M17 5L19 11L25 13L19 15L17 20L15 15L10 13L15 11Z" fill="#fff5c0"/></svg>`;

export function goFerry() {
  if(!app.S.trail) return;
  if(progress(app.S).complete) openFerry(openWishes);
  else openWishes();
}

export function wishButton(S) {
  const {leaves,ready,complete}=progress(S), n=leaves.length, id=visitor(leaves);
  const line=complete ? ferryHint(S,app.M) :
    ready ? 'Choose leaf '+(n+1)+' of 7 · '+pageFor(S.trail,n).title :
    n ? n+' of 7 leaves · Visit another day' : 'Log one entry to grow a leaf';
  return `<button class="wishBtn${complete?' ferryBtn':''}" data-act="${complete?'ferry':'wish'}">${complete?badge(id):sprout}
    <span><strong>${complete?'Star Ferry':'The Wishing Tree'}</strong><small>${line}</small></span>${ICON.chev}</button>`;
}

function lesson(S,m,i) {
  const fmt=v=>money(v,S.currency,false);
  return [
    ['Today’s budget',S.view.estimate?'This budget is an example. Set your own in Settings when you’re ready.':
      m.safe<0?'You’re '+fmt(-m.safe)+' over today’s line. Your tree keeps all its leaves.':
        fmt(m.safe)+' left today. Your daily line adjusts as you log spending.'],
    ['Your companion','A quick visit to camp can strengthen your bond with '+friendName(S.trail)+'. Try a pat, a snack or a rest.'],
    ['A plan of your own','Tap the goal under Canopy Express to try a target date. No money moves when you plan.'],
    ['Your ledger','Tap an entry in Ledger to correct it. Your story remembers the leaves you’ve already grown.'],
    ['A little at a time','Each '+fmt(m.treeUnit)+' you log as savings earns a seed. One seed can sprout each day.'],
    ['Before a purchase','Tap “Try an amount” under your daily budget to see how a purchase would fit. The preview leaves your ledger alone.'],
    ['Your forest','Keep a copy of this tree and your ledger. Choose Export in Settings and keep the backup password somewhere safe.'],
  ][i];
}

export function openWishes() {
  const S=app.S,t=S.trail;
  sheet('',api=>{
    const root=$('.sc',api.el);
    function draw(which) {
      const {leaves,available,ready,complete}=progress(S);
      const n=leaves.length, i=which??(ready?n:Math.max(0,n-1)), done=i<n;
      const page=pageFor(t,i), k=leaves[i], active=leaves.slice(0,i+1);
      const guest=visitor(active), [tip,body]=lesson(S,app.M,i);
      const saved=done?page.options[k]:null;
      const next=done && i+1<available;
      const summary=done?`<div class="wishAnswer leaf${k}"><b>${saved[0]}</b><p>${saved[1]}</p></div>`:'';
      const buttons=page.options.map(([q],j)=>`<button data-leaf="${j}" data-page="${i}" class="leaf${j}">${ICON[elements[j]]}<span>${q}</span><small>${ELEMENTS[j]}</small></button>`).join('');
      const nav=Array.from({length:7},(_,j)=>`<button data-leaf-view="${j}" ${j>n||j>=available?'disabled':''}
        aria-label="Leaf ${j+1}${j<n?', '+ELEMENTS[leaves[j]]:''}" ${i===j?'aria-current="step"':''}>
        <span class="leaf${leaves[j]??'Empty'}">${j<n?ICON[elements[leaves[j]]]:j+1}</span></button>`).join('');
      root.innerHTML=`<div class="wishFrame">${treeScene(t,active)}<span>The Wishing Tree</span></div>
        <div class="leafRail">${nav}</div>
        <div class="trailLabel">Leaf ${i+1} of 7${done?' · '+ELEMENTS[k]:''}</div>
        <h2 tabindex="-1">${page.title}</h2><p class="wishLine">${esc(page.text)}</p>
        ${!available?'<p class="wishAnswer">Log one expense or deposit to wake the seed.</p>':!done?`<div class="wishChoices">${buttons}</div>`:summary}
        ${guest===null?'':`<div class="wishFriend">${badge(guest)}<div><b>${VISITORS[guest][0]} · ${VISITORS[guest][1]}</b><p>${VISITORS[guest][2]} Look for your new friend at camp.</p></div></div>`}
        ${guest===null?'':`<button class="btn pri wide" data-open-ferry>Board the Star Ferry ${ICON.chev}</button>`}
        ${done?`<p class="wishHint"><b>${tip}</b> ${body}</p>
          ${!complete&&!next?'<p class="wishWait">Visit on another day to grow leaf '+(n+1)+'. There’s no deadline.</p>':''}
          <button class="btn pri wide" ${next?'data-leaf-view="'+(i+1)+'"':'data-leaf-close'}>${next?'Next leaf':'Done'}${ICON.chev}</button>`:''}
        <details class="trailMore"><summary>How the tree grows</summary>
          <p>After your first entry, each day you visit or log unlocks a leaf. Past visits count. You can catch up anytime. Each leaf keeps the choice you make.</p>
          <p>After seven leaves, your most frequent element attracts a camp friend. In a tie, the most recent tied element wins. Tap a leaf to reread its story.</p></details>`;
      api.el.scrollTop=0;
      $('h2',root).focus({preventScroll:true});
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if (!b || b.disabled || api.closed || S!==app.S) return;
      const d=b.dataset;
      if ('openFerry' in d) { api.close(); goFerry(); return; }
      if ('leafClose' in d) return api.close();
      if ('leafView' in d) return draw(+d.leafView);
      if ('leaf' in d && chooseLeaf(S,+d.page,+d.leaf)) {
        saveNow();
        app.emit('render');
        play(t.friend.leaves.length===7?'blossom':'leaf'+d.leaf,S.settings.sound);
        draw(+d.page);
      }
    };
    draw();
  },{label:'The Wishing Tree',cls:'wishSheet'});
}

export function nameSheet(id,current,save) {
  const original=STARTERS[id].name;
  sheet(`<div class="nameFace">${portrait(id)}</div><h2>Name your companion</h2>
    <p class="sd">Your companion will answer to this name in camp and new stories. Leave it blank to use ${original}.</p>
    <label class="fld"><span>Nickname · optional</span><input id="friendName" autocomplete="off" maxlength="32" value="${esc(current||'')}" placeholder="${original}"></label>
    <p class="fine" id="nameHint" role="status">Up to 16 letters or numbers. Spaces, hyphens and apostrophes are welcome.</p>
    <button class="btn pri wide" id="keepName">Save name</button>`,api=>{
      const field=$('#friendName',api.el);
      const submit=()=>{
        const name=cleanName(field.value);
        if (!name && field.value.trim()) {
          $('#nameHint',api.el).textContent='Choose a shorter name starting with a letter or number. Leave out symbols and emoji.';
          field.focus();return;
        }
        api.close();
        save(name);
      };
      field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) submit();};
      $('#keepName',api.el).onclick=submit;
  },{label:'Companion name',cls:'nameSheet'});
}

export function openPreview() {
  const S=app.S, cur=S.currency;
  const fmt=n=>money(Math.abs(n),cur,n<0);
  sheet(`<h2>Try an amount</h2><p class="sd">What would a purchase do to today’s budget? This preview won’t log anything.</p>
    <div class="trialNow"></div>
    <label class="fld"><span>Possible purchase (${SYM[cur]})</span><input data-trial inputmode="decimal" autocomplete="off" placeholder="0.00" maxlength="15"></label>
    <div class="amts">${PRESETS[cur].map(n=>`<button data-price="${n}">${SYM[cur]}${n}</button>`).join('')}</div>
    <div class="trialCard" role="status"></div><button class="btn gh wide" data-trial-end>Done</button>`,api=>{
    const input=$('[data-trial]',api.el), result=$('.trialCard',api.el);
    function recalc() {
      const m=app.M, p=trySpend(m,cur,input.value);
      $('.trialNow',api.el).textContent=(S.view.estimate?'Sample budget · ':'')+fmt(m.safe)+(m.safe<0?' over today’s line':' left today');
      result.classList.toggle('over',!!p?.over);
      result.innerHTML=p ? `<b>${fmt(p.remaining)}</b><p>${p.over?'over today’s line':'left today'} after this purchase</p>` :
        input.value?'Enter a positive amount with up to two decimal places.':'Type a price or try one above.';
    }
    input.oninput=recalc;
    $('.amts',api.el).onclick=e=>{
      const b=e.target.closest('[data-price]');
      if (b) { input.value=b.dataset.price;recalc(); }
    };
    $('[data-trial-end]',api.el).onclick=api.close;
    recalc();
  },{label:'Try an amount'});
}
