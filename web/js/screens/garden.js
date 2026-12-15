import { app, saveNow } from '../app.js';
import { $, sheet, bar, confirmSheet } from '../ui.js';
import { ICON } from '../catalog.js';
import { esc, dlong, SYM, PRESETS, fromINR, plural } from '../util.js';
import { money } from '../express.js';
import { friendName } from '../companion.js';
import { play } from '../sound.js';
import { FLOWERS, pockets, pocketById, plant, labelEntry, retire, growth, befriend } from '../garden.js';
import { terrace, bloomIcon, bugIcon } from '../garden-art.js';

const h=text=>`<h2 tabindex="-1">${text}</h2>`;
const primary=(key,label)=>`<button class="btn wide pri" data-pg-${key}>${label} ${ICON.chev}</button>`;
const secondary=(key,label)=>`<button class="btn wide gh" data-pg-${key}>${label}</button>`;
const back=secondary('home','All gardens');
const amt=(n,c)=>money(n/100,c,false);
const stages=['Seedling','Sprout','Bud','Almost there','In bloom'];
const free=(S,m)=>S.txns.filter(x=>x.type==='saving' && !x.pocket && x.ts<=m.now);
const card=(id,label,photo,detail)=>`<button class="pgCard" data-pg-bed="${id}">${photo}<span><b>${esc(label)}</b>${detail}</span>${ICON.chev}</button>`;

export function gardenButton(S,m,forest=false){
  const beds=pockets(S);
  if(!S.trail||S.demo||(forest&&!beds.length)) return '';
  const chosen=beds.find(b=>growth(S,b,m.now).ready)||beds.find(b=>growth(S,b,m.now).remaining)||beds[0];
  const p=chosen?growth(S,chosen,m.now):null;
  const info=chosen?esc(chosen.name)+' · '+(p.ready?'Meet a visitor':p.remaining?money(p.remaining/100,S.currency)+' left':'In bloom'):'Give your savings a small goal';
  return `<button class="pgEntry" data-act="gardens">${bloomIcon(chosen?.kind??0)}
    <span><b>Pocket Gardens</b><small>${info}</small></span>${ICON.chev}</button>`;
}

function overview(S,m){
  const beds=pockets(S), friends=S.trail.garden?.friends||[null,null,null];
  const cards=beds.map(b=>{
    const p=growth(S,b,m.now);
    return card(b.id,b.name,bloomIcon(b.kind),`<small>${amt(p.saved,S.currency)} of ${amt(b.target,S.currency)} · ${p.ready?'Meet a visitor':stages[p.stage]}</small>${bar(p.saved/b.target,'sage')}`);
  }).join('');
  const gallery=friends.map((v,i)=>v==null?`<div>${ICON.lock}<small>${FLOWERS[i].name}</small></div>`:
    `<button data-pg-memory="${i}">${bugIcon(i)}<small>${FLOWERS[i].friend}</small></button>`).join('');
  const intro=beds.length?'Each deposit can grow one flower. Your main savings total includes it once.':
    'Set a small target and pick a flower. Add savings to grow it. At full bloom, a new friend arrives.';
  return (beds.length?'':`<div class="pgFrame">${terrace(S.trail,0,2)}</div>`)+h('Pocket Gardens')+
    `<p class="pgText">${intro}</p>${cards}`+
    (beds.length<3?primary('new',beds.length?'Plant another goal':'Plant a goal'):'')+
    `<div class="pgHead">Garden visitors · ${friends.filter(k=>k!==null).length} / 3</div><div class="pgGallery">${gallery}</div>
    <p class="fine">These goals organise your entries. No money moves. There’s no deadline.</p>`;
}

function editor(S,b,kind){
  const cur=S.currency;
  return h(b?'Edit your goal':'Plant a goal')+
  (b?'':`<div class="pgGallery">${FLOWERS.map((f,i)=>`<button aria-pressed="${kind===i}" data-pg-seed="${i}">${bloomIcon(i)}<small>${f.name}</small></button>`).join('')}</div>`)+
  `<label class="fld"><span>What are you saving for?</span><input data-pg-name maxlength="32" autocomplete="off" value="${esc(b?.name||'')}" placeholder="A weekend away"></label>
  <label class="fld"><span>Target (${SYM[cur]})</span><input data-pg-target autocomplete="off" inputmode="decimal" maxlength="13" value="${b?fromINR(b.target/100,cur):''}" placeholder="0.00"></label>
  <div class="amts">${PRESETS[cur].map(n=>`<button data-pg-preset="${n}">${SYM[cur]}${n}</button>`).join('')}</div>
  <p class="fine" data-pg-error role="status">Only deposits you assign count here. Your main goal stays the same.</p>`+
  primary('save',b?'Save changes':'Plant this seed')+secondary(b?'detail':'home','Cancel')+
  (b?'<button class="pgRemove" data-pg-retire>Remove this goal</button>':'');
}

function detail(S,m,b){
  const p=growth(S,b,m.now),f=FLOWERS[b.kind],cur=S.currency;
  const hint=p.stage===4?(p.ready?'Someone just landed on the petals.':f.friend+' is back for a visit.') : f.clues[p.stage];
  const next=p.stage===4?'Goal reached':money(p.gap/100,cur)+' to '+(p.stage+1)*25+'%';
  return `<div class="pgFrame">${terrace(S.trail,b.kind,p.stage,p.stage===4)}</div>
    <div class="pgTitle"><h2 tabindex="-1">${esc(b.name)}</h2><button data-pg-edit>Edit goal</button></div>
    <div class="pgBalance"><b>${amt(p.saved,cur)}</b> of ${amt(b.target,cur)} · ${plural(p.count,'deposit')}</div>
    ${bar(p.saved/b.target,'sage')}
    <div class="pgMeta"><b>${stages[p.stage]}</b><span>${next}</span></div>
    <p class="pgQuote">${esc(friendName(S.trail))} · “${hint}”</p>`+
    (p.ready?primary('meet','Meet your visitor'):p.stage===4?primary('memory="'+b.kind+'"','Visit '+f.friend):
      primary('log','Log a new deposit')+secondary('assign',free(S,m).length?'Use an existing deposit':'View assigned deposits'))+
    (p.stage===4?secondary('assign','View assigned deposits'):'')+back;
}

function deposits(S,m,b){
  const list=free(S,m);
  const mine=S.txns.filter(x=>x.type==='saving' && x.pocket===b.id && x.ts<=m.now);
  const row=(x,link)=>`<button class="pgRow" data-pg-txn="${esc(x.id)}"><span>${esc(x.note||'Savings')}<small>${dlong(x.ts)} · ${money(x.amount,S.currency,false)}</small></span><b>${link?'Assign':'Unlink'}</b></button>`;
  return h(esc(b.name))+`<p class="pgText">Each deposit belongs to at most one garden. Assigning or unlinking never changes your ledger total.</p>
    <div class="pgHead">Unassigned</div>${list.map(x=>row(x,true)).join('')||'<p class="fine">No unassigned deposits. To move one, edit the entry in Ledger.</p>'}
    <div class="pgHead">In this garden</div>${mine.map(x=>row(x,false)).join('')||'<p class="fine">No deposits assigned yet.</p>'}`+secondary('detail','Back to goal');
}

function story(t,i,meeting){
  const f=FLOWERS[i],k=t.garden.friends[i];
  return `<div class="pgFrame">${terrace(t,i,4,true)}</div><div class="trailLabel">${f.name} · ${f.kind}</div>`+
    h(f.friend)+`<p class="pgText">${f.story}</p>`+(meeting?f.paths.map(([a],j)=>secondary('choose="'+j+'"',a)).join(''):
    `<div class="pgQuote"><b>${f.paths[k][0]}</b><p>${f.paths[k][1]}</p></div><p class="fine">Invite ${f.friend} for tea from Cozy Cabin.</p>`)+back;
}

export function openGardens(log){
  const S=app.S,t=S.trail;
  if(!t||S.demo) return;
  sheet('',api=>{
    const root=$('.sc',api.el);
    let bed=null,kind=0,view='home';
    function draw(next){
      view=next;
      root.innerHTML=next==='home'?overview(S,app.M):next==='editor'?editor(S,bed,kind):
        next==='detail'?detail(S,app.M,bed):next==='assign'?deposits(S,app.M,bed):story(t,kind,next==='meet');
      api.el.scrollTop=0;
      $('h2',root).focus({preventScroll:true});
    }
    function store(next,sound){
      saveNow();app.emit('render');play(sound,S.settings.sound);draw(next);
    }
    root.onclick=e=>{
      const el=e.target.closest('button');
      if(!el||!root.contains(el)||api.closed||S!==app.S) return;
      const d=el.dataset;
      if('pgHome' in d) return draw('home');
      if('pgNew' in d){bed=null;kind=FLOWERS.findIndex((_,i)=>!pockets(S).some(b=>b.kind===i));if(kind<0)kind=0;return draw('editor');}
      if('pgBed' in d){bed=pocketById(S,d.pgBed);kind=bed.kind;return draw('detail');}
      if('pgEdit' in d) return draw('editor');
      if('pgDetail' in d) return draw('detail');
      if('pgSeed' in d){
        kind=+d.pgSeed;
        root.querySelectorAll('[data-pg-seed]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
        return;
      }
      if('pgPreset' in d){$('[data-pg-target]',root).value=d.pgPreset;return;}
      if('pgSave' in d){
        const input=$('[data-pg-target]',root);
        const result=plant(S,$('[data-pg-name]',root).value,bed&&input.value===input.defaultValue?null:input.value,kind,bed?.id);
        if(result.error){$('[data-pg-error]',root).textContent=result.error;return;}
        bed=result.bed;return store('detail','plant');
      }
      if('pgLog' in d){api.close();log({cat:'Savings',pocket:bed.id});return;}
      if('pgAssign' in d) return draw('assign');
      if('pgTxn' in d){
        const x=S.txns.find(x=>x.id===d.pgTxn);
        if(!x||x.type!=='saving'||(x.pocket&&x.pocket!==bed.id)) return;
        labelEntry(S,x,x.pocket?null:bed.id);return store('detail','water');
      }
      if('pgRetire' in d) return confirmSheet('Remove '+bed.name+'?','This removes the plant and unlinks its deposits. Your money entries and any visitors you met stay with you.','Remove',()=>{
        if(S===app.S&&!api.closed&&retire(S,bed.id)) store('home','rustle');
      },{danger:true});
      if('pgMeet' in d) return draw('meet');
      if('pgChoose' in d && view==='meet' && befriend(S,bed.id,+d.pgChoose,app.now())) return store('memory','nectar');
      if('pgMemory' in d){kind=+d.pgMemory;return draw('memory');}
    };
    draw('home');
  },{cls:'pgSheet',label:'Pocket Gardens'});
}
