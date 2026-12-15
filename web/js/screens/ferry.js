import { app, saveNow } from '../app.js';
import { $, bar, sheet } from '../ui.js';
import { ICON } from '../catalog.js';
import { play } from '../sound.js';
import { esc, SYM, fromINR, PRESETS } from '../util.js';
import { money } from '../express.js';
import { friendName } from '../companion.js';
import { ISLANDS, island, souvenir, captain, crossing, ferryHint, setFerryGoal, LIT, lanterns, nextLight, light, embark, meeting, collect, pin } from '../ferry.js';
import { lake, portrait, lamp } from '../ferry-art.js';

const primary=(key,label)=>`<button class="btn pri wide" data-ferry-${key}>${label}${ICON.chev}</button>`;
const alt=(key,label)=>`<button class="btn gh wide" data-ferry-${key}>${label}</button>`;
const title=text=>`<h2 tabindex="-1">${text}</h2>`;
const tag=text=>`<span class="trailLabel">${text}</span>`;
const frame=(t,label,id)=>`<div class="wishFrame">${lake(t,id)}<span>${label}</span></div>`;
const mark=f=>`<div class="jetty"><b>${f?.first.length||0} / 6 islands</b>
  <button data-ferry-album>${ICON.guide} Postcards ${ICON.chev}</button></div>`;

function dock(S,m) {
  const t=S.trail, f=t.ferry, p=crossing(S,m), a=captain(t);
  const first=!f?.n;
  const fmt=n=>money(n/100,S.currency);
  const cost=first||f.run?'':`<div class="ferryGoal">
    <div><strong>${fmt(p.saved)} of ${fmt(f.goal)}</strong><button data-ferry-edit>Change target ${ICON.chev}</button></div>
    ${bar(p.saved/f.goal,'sage')}
    <p>${p.day?'A day under budget opened this crossing.':p.ready?'You reached your savings target.':ferryHint(S,m)+'.'} </p>
    <small>Counts savings logged since the last crossing. No deadline. Your main goal stays the same.</small>
  </div>`;
  const call=f?.run ? (f.run.mask===LIT?'Meet your friend':'Resume puzzle') : first?'Set sail for free':'Set sail';
  const intro=first ? `${a} unfolds a boat from the seventh leaf. “The star in the lighthouse has gone out. Will you help me light the way?”` :
    f.run ? 'The ferry is waiting right where you left it.' :
    f.n===6?'Both lighthouses are shining. Your friends have more stories to tell.':
    `${a} has packed ${souvenir(f)} for the next trip.`;
  return frame(t,'Star Ferry · Route '+(Math.floor((f?.n||0)/6)+1))+mark(f)+title(first?'The missing star':'Crossing '+(f.n+1))+
    `<p class="ferryStory">${esc(intro)}</p>${cost}`+
    (p.ready?primary('sail',call):'')+
    `<div class="ferryLinks"><button data-ferry-tree>Read the Wishing Tree</button><button data-ferry-practice>Practice</button></div>`;
}

function goalForm(S) {
  const cur=S.currency;
  return tag('Star Ferry')+title('A little at a time')+
    `<p class="sd">Pick a savings target for each crossing. Change it whenever you need. Savings already logged since your last trip still count.</p>
    <label class="fld"><span>Target (${SYM[cur]})</span><input inputmode="decimal" maxlength="13" data-ferry-input autocomplete="off" value="${fromINR(S.trail.ferry.goal/100,cur)}"></label>
    <div class="amts">${PRESETS[cur].map(n=>`<button data-ferry-amount="${n}">${SYM[cur]}${n}</button>`).join('')}</div>
    <p class="fine" role="status" data-ferry-error>One tracked day under your daily line also unlocks a trip. No money moves when you change this target.</p>`+
    primary('set','Set target')+alt('dock','Cancel');
}

function album(t) {
  const cards=t.ferry?.first||[];
  return tag('Star Ferry · '+cards.length+' / 6')+title('Island postcards')+
    `<p class="sd">${cards.length?'Open a first meeting and choose a passenger for your ferry.':'Meet a friend on each island to collect their postcard.'}</p>
    <div class="islandGrid">${ISLANDS.map(([place,name],id)=>cards.some(c=>c[0]===id)?
      `<button data-ferry-card="${id}">${portrait(id)}<b>${name}</b><small>${t.ferry.pin===id?'On board':place}</small></button>`:
      `<div>${ICON.lock}<small>${place}</small></div>`).join('')}</div>`+primary('dock','Back to the ferry');
}

function postcard(t,[id,k],fresh) {
  const f=t.ferry, [place,name,kind,story,...paths]=island(id,fresh?f.n-1:0);
  const [answer,result,gift]=paths[k];
  const ending=fresh && f.n===6?'The missing star shines in two places at once. Above, a beam sweeps the trees. Below, six little faces at a window wave goodnight.':'';
  const label=fresh?(f.n<=6?'New postcard':'Return voyage'):'First meeting';
  return frame(t,label,id)+tag(place+' · '+kind)+title(name)+
    `${fresh?'':`<p class="ferryStory">${story}</p>`}
    <div class="ferryNote"><b>${answer}</b><p>${result}</p><small>You take home ${gift}.</small></div>
    ${ending?`<p class="ferryStory">${ending}</p>`:''}`+
    (fresh?primary('dock','Plan the next crossing'):
      (f.pin===id?'<p class="fine">Already on board</p>':primary('invite','Invite '+name+' aboard'))+alt('album','All postcards'));
}

function encounter(t) {
  const {id,line,gift}=meeting(t), [place,name,kind,story,...paths]=island(id,t.ferry.n);
  const intro=gift?friendName(t)+' brings '+gift+' ashore. ':'';
  return frame(t,place,id)+tag('Crossing '+(t.ferry.n+1)+' · '+kind)+title('Meet '+name)+
    `<p class="ferryStory">${esc(intro+line)}</p><p class="ferryStory">${story}</p>
    <div class="ferryReplies">${paths.map(([answer],k)=>`<button data-ferry-choice="${k}">${answer} ${ICON.chev}</button>`).join('')}</div>`;
}

function puzzle(run,practice,a) {
  const on=run.mask.toString(2).replaceAll('0','').length;
  if(run.mask===LIT) return tag('Star Ferry')+title('All nine are glowing')+
    `<p class="sd">Practice complete. ${a} steers back to the dock. Your crossing and postcards are unchanged.</p>`+primary('dock','Back to the ferry');
  const cells=Array.from({length:9},(_,i)=>{
    const lit=!!(run.mask & 1<<i);
    return `<button data-lamp="${i}" aria-label="Lantern ${i+1}" aria-pressed="${lit}">${lamp(lit)}</button>`;
  });
  return tag(practice?'Practice · No rewards':'Star Ferry · '+a)+title('Light the channel')+
    `<p class="sd">Tap a lantern to switch it and its neighbours above, below and beside it. Light all nine to cross.</p>
    <div class="lampGrid">${cells.join('')}</div>
    <div class="jetty"><b role="status">${on} of 9 lit</b><button data-ferry-help>${a}’s hint</button></div>
    <p class="fine" data-ferry-guide aria-live="polite">No time limit. Use as many hints as you like.</p>`+alt('dock',practice?'End practice':'Pause at the dock');
}

export function openFerry(readTree) {
  const S=app.S, t=S.trail;
  if(!crossing(S,app.M).open) return;
  sheet('',api=>{
    const root=$('.sc',api.el);
    let practice=null,card=null,view='dock';
    function draw(next,focus) {
      view=next;
      const run=practice||t.ferry?.run;
      root.innerHTML=next==='dock'?dock(S,app.M):next==='album'?album(t):
        next==='edit'?goalForm(S):next==='board'?puzzle(run,!!practice,captain(t)):
        next==='meet'?encounter(t):postcard(t,card,next==='arrival');
      if(!focus) api.el.scrollTop=0;
      ($(focus||'h2',root)||$('h2',root))?.focus({preventScroll:true});
    }
    function update(sound) {
      if(!practice){saveNow();app.emit('render');}
      if(sound) play(sound,S.settings.sound);
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b || !root.contains(b) || api.closed || S!==app.S) return;
      const d=b.dataset, f=t.ferry;
      if('ferryTree' in d){ api.close(); readTree(); return; }
      if('ferryDock' in d){ practice=null; draw('dock'); return; }
      if('ferryAlbum' in d) return draw('album');
      if('ferryEdit' in d) return draw('edit');
      if('ferryAmount' in d){ $('[data-ferry-input]',root).value=d.ferryAmount;return; }
      if('ferrySet' in d){
        if(!setFerryGoal(S,$('[data-ferry-input]',root).value)){
          $('[data-ferry-error]',root).textContent='Enter a positive amount with up to two decimal places. Try a smaller number if needed.';
          return;
        }
        update();return draw('dock');
      }
      if('ferryPractice' in d){
        practice={mask:lanterns(t.seed^8461,Math.floor(Math.random()*10))};
        return draw('board');
      }
      if('ferrySail' in d){
        if(!f?.run && embark(S,app.M)) update('castOff');
        return draw(!t.ferry?.run?'dock':meeting(t)?'meet':'board');
      }
      if(view==='board'){
        const r=practice||f.run;
        if('ferryHelp' in d){
          const i=nextLight(r.mask);
          const hint=$(`[data-lamp="${i}"]`,root);
          hint.classList.add('litHint');
          $('[data-ferry-guide]',root).textContent='Try lantern '+(i+1)+', counting across from the top left.';
          hint.focus({preventScroll:true});return;
        }
        if('lamp' in d && light(r,+d.lamp)){
          update(r.mask===LIT?'beacon':r.mask & (1<<d.lamp)?'buoy':'tide');
          if(r.mask===LIT) return draw(practice?'board':'meet');
          return draw('board',`[data-lamp="${d.lamp}"]`);
        }
      }
      if('ferryChoice' in d && collect(t,+d.ferryChoice,app.now())){
        card=f.round.at(-1);update('postcard');return draw('arrival');
      }
      if('ferryCard' in d){
        card=f.first.find(c=>c[0]===+d.ferryCard);
        return draw('card');
      }
      if('ferryInvite' in d && pin(t,card[0])){update('postcard');draw('dock');}
    };
    draw('dock');
  },{label:'Star Ferry',cls:'wishSheet ferrySheet'});
}
