import { app, saveNow } from '../app.js';
import { $, sheet } from '../ui.js';
import { dlong, esc, plural } from '../util.js';
import { ICON } from '../catalog.js';
import { money } from '../express.js';
import { friendName } from '../companion.js';
import { littleFriend } from '../wish-art.js';
import { VISITORS, visitor } from '../wishes.js';
import { ISLANDS } from '../ferry.js';
import { GUEST_BASE, FLOWERS } from '../garden.js';
import { pollinator } from '../garden-art.js';
import { sailor } from '../ferry-art.js';
import { play } from '../sound.js';
import { SLOTS, ITEMS, PARCELS, roomOf, deliveries, unpack, furnish, visitors, invite, owned, origin, weekLetter } from '../cabin.js';
import { roomScene, sample, giftBox } from '../cabin-art.js';

const homeIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M2 12L12 3L22 12M5 10V21H19V10M10 21V15H14V21M16 6V3H19V9"/></svg>';
const title=text=>`<h2 tabindex="-1">${text}</h2>`;
const back=`<button class="btn gh wide" data-cb-home>${ICON.back} Back to cabin</button>`;
const go=(key,text)=>`<button class="btn pri wide" data-cb-${key}>${text} ${ICON.chev}</button>`;
const present=(list)=>list.filter(p=>p.ready).length;
const itemNames=p=>p.items.map(([s,k])=>ITEMS[s][k]).join(' + ');
export function cabinButton(S,m) {
  if(!S?.trail || S.demo || (!m.hasEntry&&!S.trail.cabin)) return '';
  const n=present(deliveries(S,m));
  return `<button class="cabinBtn" data-act="cabin">${homeIcon}<b>Cozy Cabin</b>
    <small>${n?plural(n,'parcel')+' ready':'Decorate'}</small>${ICON.chev}</button>`;
}

function weekly(S,m) {
  const w=weekLetter(S,m), a=friendName(S.trail), fmt=n=>money(n,S.currency,false);
  const start=w.days[0].date;
  const notes=[];
  if(!w.logged) notes.push('There are no entries on these seven pages. Let’s start with one thing you remember from today.');
  if(w.saved) notes.push('You put aside '+fmt(w.saved)+' this week. I marked each saving day with a leaf.');
  if(w.over && w.under) notes.push('We stayed within the line on '+plural(w.under,'day')+'. On the harder days, we still came home together.');
  else if(w.over) notes.push('Some days went over the line. We can look back at one of those entries together when you’re ready.');
  else if(w.under) notes.push('You finished '+plural(w.under,'logged day')+' within budget. I saved you the sunny spot by the window.');
  if(!notes.length) notes.push('I’ve written down today’s numbers. We’ll see how the day went tomorrow morning.');
  const max=Math.max(1,...w.days.flatMap(d=>[d.spent,d.saved]));
  const bars=w.days.map((d,i)=>`<button data-cb-day="${i}" aria-label="${dlong(d.date)}, ${d.entries?fmt(d.spent)+' spent, '+fmt(d.saved)+' saved':'no entries'}" aria-pressed="false">
    <strong>${d.saved?ICON.Savings:''}</strong><span>${d.entries?`<i style="height:${100*d.spent/max}%"></i><i style="height:${100*d.saved/max}%"></i>`:'—'}</span>${d.day}</button>`).join('');
  return `<div class="trailLabel">${dlong(start)} – ${dlong(m.t0)} · Includes today</div>
    ${title('A letter from '+esc(a))}
    <div class="cbLetter"><p>Dear trail buddy,</p><p>${notes.join(' ')}</p>
      <b>With love, ${esc(a)}</b></div>
    <div class="cbTotals"><span>Spent<b>${fmt(w.spent)}</b></span><span>Saved<b>${fmt(w.saved)}</b></span></div>
    <div class="cbWeek">${bars}</div>
    <p class="cbDay" role="status">${w.logged} of 7 days have entries. Tap a day for details.</p>
    <p class="fine">${w.top?`Largest spending category · ${w.top.category} (${fmt(w.top.amount)}). `:''}A dash means no entries. The letter uses your current ledger and counts only completed days with entries for budget comparisons.</p>`;
}

export function openWeek() {
  const S=app.S;
  if(!S?.trail) return;
  sheet(weekly(S,app.M),api=>{
    const week=weekLetter(S,app.M);
    const fmt=n=>money(n,S.currency,false);
    api.el.onclick=e=>{
      const b=e.target.closest('[data-cb-day]');
      if(!b) return;
      const d=week.days[+b.dataset.cbDay];
      api.el.querySelectorAll('[data-cb-day]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      $('.cbDay',api.el).textContent=dlong(d.date)+' · '+(d.entries?fmt(d.spent)+' spent · '+fmt(d.saved)+' saved':'No entries');
    };
    play('rustle',S.settings.sound);
  },{cls:'cbSheet cbWeekly',label:'Weekly letter'});
}

function guestName(t,id){
  return id===-1?VISITORS[visitor(t.friend.leaves)][0]:id>=GUEST_BASE?FLOWERS[id-GUEST_BASE].friend:ISLANDS[id][1];
}
function guests(t,r) {
  const friends=visitors(t);
  const cards=friends.map(id=>`<button data-cb-invite="${id}" aria-pressed="${r.guest===id}">
    <svg viewBox="0 0 100 100" aria-hidden="true">${id===-1?littleFriend(visitor(t.friend.leaves)):id>=GUEST_BASE?pollinator(id-GUEST_BASE):sailor(id)}</svg>
    ${guestName(t,id)}</button>`).join('');
  return title('Invite a friend')+'<p class="fine">Friends from the Wishing Tree, Star Ferry and Pocket Gardens can visit. Their usual spots stay reserved.</p>'+
    `<div class="cbGuests">${cards}</div>`+(r.guest===null?'':'<button class="btn wide gh" data-cb-alone>Just us for now</button>')+back;
}

export function openCabin(){
  const S=app.S,t=S?.trail;
  if(!t || S.demo) return;
  sheet('',api=>{
    const root=$('.sc',api.el);
    let slot=0, selected=0, opened=null;
    function draw(mode='home',focus=null) {
      const r=roomOf(t), list=deliveries(S,app.M), n=present(list);
      const preview={...r,items:[...r.items]};
      if(mode==='edit') preview.items[slot]=selected;
      const name=esc(friendName(t));
      let body='';
      if(mode==='home'){
        const hint=list.find(p=>!p.opened);
        const msg=r.guest!=null?guestName(t,r.guest)+' is here for tea.':
          r.opened.length?'“I kept the lamp on for you.”':'“I found a key with both our names on it.”';
        const tiles=SLOTS.map((label,i)=>`<button data-cb-slot="${i}">${sample(i,r.items[i])}${label}</button>`).join('');
        body=title('Cozy Cabin')+`<p class="cbTalk">${name} · ${msg}</p>
          <button class="cbParcel" data-cb-list>${giftBox}<span><b>${n?plural(n,'parcel')+' ready to open':'Parcels · '+r.opened.length+' of 6'}</b>
          <small>${n?'Unwrap new decorations':hint?hint.hint:'Read your memories'}</small></span>${ICON.chev}</button>
          <div class="cbSlots">${tiles}</div>
          <div class="cbActions"><button data-cb-week>${ICON.guide} Weekly letter</button>
          ${visitors(t).length?' <button data-cb-guests>'+ICON.paw+' Invite a friend</button>':''}</div>
          <p class="fine">Tap a furnishing to try a new look. ${!visitors(t).length?'Grow seven Wishing Tree leaves or finish a Pocket Garden to invite a friend.':''}</p>`;
      } else if(mode==='edit'){
        const ok=owned(r,slot,selected), source=origin(slot,selected);
        const options=ITEMS[slot].map((label,k)=>`<button data-cb-option="${k}" aria-label="${label}${owned(r,slot,k)?'':', locked'}" aria-pressed="${selected===k}">
          ${sample(slot,k)}${!owned(r,slot,k)?ICON.lock:r.items[slot]===k?ICON.check:''}</button>`).join('');
        body=title(ITEMS[slot][selected])+`<p class="cbTalk">${SLOTS[slot]} · ${ok?(r.items[slot]===selected?'In your cabin':'Preview'):'Locked preview'}</p>
          <div class="cbSlots cbOptions">${options}</div>`+
          (ok?(r.items[slot]===selected?'':go('apply','Use this look')):
            `<p class="fine">${list[source].name} · ${list[source].hint}.</p>`+
            (list[source].ready?go('unpack="'+source+'"','Open parcel'):''))
          +back;
      } else if(mode==='guests') body=guests(t,r);
      else if(mode==='list'){
        body=title('Cabin parcels')+`<p class="fine">Opened gifts stay yours, even if you edit an entry.</p>
          <div class="cbList">${list.map((p,i)=>`<button data-cb-unpack="${i}" ${p.ready||p.opened?'':'disabled'}>
            ${p.opened?sample(...p.items[0]):p.ready?giftBox:ICON.lock}
            <span><b>${p.name}</b><small>${p.opened?itemNames(p):p.ready?'Open · '+itemNames(p):p.hint}</small>
            ${!p.opened && !p.ready && p.count?`<small>${p.count}</small>`:''}</span>${p.ready||p.opened?ICON.chev:''}</button>`).join('')}</div>`+back;
      } else {
        const p=list[opened];
        body=title(p.name)+`<p class="cbTalk">${p.story.replace('#',name)}</p>
          <div class="cbGifts">${p.items.map(([s,k])=>`<span>${sample(s,k)}${ITEMS[s][k]}</span>`).join('')}</div>`+
          go('pair','Use both decorations')+back;
      }
      const show=['home','edit','guests','story'].includes(mode);
      root.innerHTML=(show?`<div class="cbFrame">${roomScene(t,preview,n>0&&mode==='home')}
        ${mode==='home' && n?'<button class="cbTap" aria-label="View parcels" data-cb-list></button>':''}</div>`:'')+body;
      if(!focus) api.el.scrollTop=0;
      $(focus||'h2',root)?.focus({preventScroll:true});
    }
    function update(sound,mode='home'){
      saveNow();app.emit('render');play(sound,S.settings.sound);draw(mode);
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b || !root.contains(b) || b.disabled || api.closed || app.S!==S) return;
      const d=b.dataset;
      if('cbHome' in d) return draw();
      if('cbWeek' in d) return openWeek();
      if('cbList' in d) return draw('list');
      if('cbGuests' in d) return draw('guests');
      if('cbInvite' in d && invite(t,+d.cbInvite)) return update('knock');
      if('cbAlone' in d && invite(t,null)) return update('knock');
      if('cbSlot' in d){
        slot=+d.cbSlot; selected=roomOf(t).items[slot];return draw('edit');
      }
      if('cbOption' in d){
        selected=+d.cbOption;
        return draw('edit','[data-cb-option="'+selected+'"]');
      }
      if('cbApply' in d && furnish(t,slot,selected)) return update('place');
      if('cbUnpack' in d){
        opened=+d.cbUnpack;
        if(unpack(S,app.M,opened)) return update('unpack','story');
        if(roomOf(t).opened.includes(opened)) return draw('story');
      }
      if('cbPair' in d){
        for(const [s,k] of PARCELS[opened][2]) furnish(t,s,k);
        update('place');
      }
    };
    draw();
  },{cls:'cbSheet',label:'Cozy Cabin'});
}
