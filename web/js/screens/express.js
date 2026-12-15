import { app, saveNow } from '../app.js';
import { $, $$, sheet, bar } from '../ui.js';
import { esc, addDays, clamp, plural } from '../util.js';
import { ICON } from '../catalog.js';
import { play } from '../sound.js';
import { STOPS, SEASONS, PASSENGERS, season, startTrip, finishTrip, depart, service,
  plan, dayKey, dateLabel, setDate, chapter, routeHint, setPassenger, money } from '../express.js';
import { newBoard, turn, align, trace } from '../rail.js';
import { layout, paintBoard } from '../rail-art.js';
import { scene, ticketTrain } from '../express-art.js';
import { portrait } from '../passengers.js';

const pct = value => Math.floor(clamp(value)*100+1e-8)+'%';
const title = text => `<h2 tabindex="-1">${text}</h2>`;
const primary = (attr,text) => `<button class="btn wide exGo" ${attr}>${text}${ICON.chev}</button>`;
const secondary = (attr,text) => `<button class="btn wide gh" ${attr}>${text}</button>`;
const back = '<button class="exBack" data-ex-home>'+ICON.back+' Canopy Express</button>';
const numberLabel = n => SEASONS[season(n)]+' · Trip '+(n+1);
const bookButton = r => `<button class="exBookBtn" data-ex-book>${ICON.guide} ${r.first.length}/6</button>`;
const frame = (art,tag) => `<div class="exFrame">${art}<span class="exLabel">${tag}</span></div>`;
const firstBoard = r => r.run ? (r.run.arrived?'Meet your passenger':'Resume track') : 'Connect the rails';

export function expressTicket(S,m) {
  const t=S.trail, r=t.express, {stop,ready,need,marks,fraction}=service(t,m);
  const label = r.run ? r.run.arrived ? 'Meet '+PASSENGERS[r.run.id][0] : 'Resume trip' :
    ready ? 'Board now' : fraction ? 'Reach '+Math.round(fraction*100)+'% or earn '+plural(need-marks,'checkpoint') :
    plural(need-marks,'more checkpoint','more checkpoints');
  return `<section class="expressTicket">
    <button class="expressBtn" data-act="express" aria-label="Canopy Express. ${routeHint(t,m)}">
      <span><strong>Canopy Express</strong><small>${ready?label+' · '+stop.name:label}</small></span>
      ${ticketTrain(t)}${ICON.chev}
    </button>
    <button class="planBtn" data-act="goalPlan" aria-label="Savings plan for ${esc(S.goal.name)}">
      <span>${esc(S.goal.name)}</span>${bar(clamp(m.reservePct),'sage')}<b>${pct(m.reservePct)}</b>${ICON.chev}
    </button>
  </section>`;
}

function route(t,m) {
  const r=t.express, p=service(t,m);
  return `<div class="exLine">${STOPS.map((s,i)=>{
    const state=i<p.index ? 'visited' : i===p.index ? 'current' : '';
    const tag=i<p.index ? 'Visited' : i===p.index ? 'Next stop' : 'Coming up';
    return `<button data-stop="${i}" class="${state}" aria-label="${s.name}. ${tag}" ${i===p.index?'aria-current="step"':''}>
      <span>${i<p.index?ICON.check:i+1}</span></button>`;
  }).join('')}</div>`;
}

function hub(S,m) {
  const t=S.trail, r=t.express, {stop,marks,need,fraction,ready}=service(t,m);
  const funds=fraction!==null ? Math.max(0,S.goal.target*fraction-m.reserve) : 0;
  const info=ready ? (r.run?.arrived ? 'Your train has arrived. A passenger is waiting for you.' :
    r.count ? 'Your ticket is ready. Repair the track to continue.' : 'Your first ticket is ready. Connect the rails to meet a passenger.') :
    fraction ? `${money(funds,S.currency)} more saved toward ${esc(S.goal.name)} or ${plural(need-marks,'more checkpoint','more checkpoints')} opens this stop.` :
    `${plural(need-marks,'more checkpoint','more checkpoints')} until departure.`;
  return frame(scene(t,m,r.count),'Canopy Express')+`
    <div class="exRow"><div><div class="exKicker">${numberLabel(r.count)}</div>${title(stop.name)}</div>${bookButton(r)}</div>
    <p class="exText">${r.count<6 ? stop.clue : stop.encore}</p>${route(t,m)}
    <div class="exRow exMeta"><span>${plural(marks,'checkpoint')}</span><button data-ex-plan>${pct(m.reservePct)} saved · Plan ${ICON.chev}</button></div>
    <p class="exNotice">${info}</p>
    ${ready ? primary('data-ex-start',firstBoard(r)) : primary('data-ex-practice','Try a practice track')}
    ${ready ? '' : secondary('data-ex-plan','Plan my savings')}
    <details class="trailMore"><summary>How do tickets work?</summary>
      <p>Visit the six stops in order. Each unlocks at its savings milestone or its Echo Trail checkpoint count. Tap a stop above to see both. Your first entry, savings days, tracked days within budget, claimed directives and savings milestones earn checkpoints.</p>
      <p>Tickets never spend savings or chapters. After your first circuit the season changes. Two more checkpoints earn another ride. Your first six passengers stay with you.</p>
      ${ready ? secondary('data-ex-practice','Practise without a ticket') : ''}
    </details>`;
}

function stopPage(t,m,i) {
  const r=t.express, {index}=service(t,m), s=STOPS[i];
  const number=r.count-index+i, prior=i<index;
  const need=r.count<6 ? `${s.fraction*100}% of your goal or ${plural(s.marks,'checkpoint')}` :
    plural(r.next+(i-index)*2,'checkpoint');
  const status=prior ? 'Visited this season' : i===index && service(t,m).ready ? 'Ticket ready' : 'Opens at '+need;
  return frame(scene(t,m,number),numberLabel(number))+back+title(s.name)+
    `<p class="exText">${number<6?s.clue:s.encore}</p><p class="exNotice">${status}</p>
    ${prior ? primary('data-ex-visit="'+i+'"','Read this visit') : i===index && service(t,m).ready ?
      primary('data-ex-start',firstBoard(r)) : primary('data-ex-home','Back to the route')}`;
}

function boardPage(t,board,practice) {
  const r=t.express;
  return back+title(practice?'Practice track':STOPS[r.count%6].name)+
    `<p class="exText">Turn each rail with a tap. Link the arrow to the star.</p>
    ${layout(board)}
    <div class="exRow exTools"><button data-rail-reset>Reset</button>
      <span class="railStatus" role="status"></span><button data-rail-hint>${ICON.spark}Hint</button></div>
    ${primary('data-depart',practice?'Take a test ride':'Depart for '+STOPS[r.count%6].name)}
    <p class="exFoot">${practice?'Practice leaves your tickets and progress untouched.':'Your track saves after every turn.'} A hint aligns one rail.</p>`;
}

function arrival(t,m) {
  const r=t.express, id=r.run.id, [name,kind,action]=PASSENGERS[id], story=chapter(t,r.count);
  return frame(scene(t,m,r.count,id),STOPS[r.count%6].name)+`<div class="exKicker">${kind} · ${r.count<6?'New passenger':'Reunion'}</div>
    ${title(name)}<p class="exText">${r.count<6 ? name+' '+action+' ' : ''}${story.text}</p>
    ${story.paths.map(([q],i)=>secondary('data-ex-choice="'+i+'"',q)).join('')}`;
}

function memory(t,m,number,entry,isNew) {
  const r=t.express, name=PASSENGERS[entry.id][0], [label,reply]=chapter(t,number).paths[entry.choice];
  const selected=r.guest===entry.id;
  const next=service(t,m);
  return frame(scene(t,m,number,entry.id),STOPS[number%6].name)+
    `<div class="exRow">${title(name)}${bookButton(r)}</div>
      <div class="exKicker">${label}</div>
      <p class="exText">${reply}</p>
      ${isNew?`<p class="exNotice">${r.count%6===0 ? SEASONS[season(r.count)]+' has arrived. ' : ''}${routeHint(t,m)}</p>`:''}
      ${secondary('data-ex-guest="'+entry.id+'"',selected?'Let this passenger rest':'Invite '+name+' aboard')}
      ${primary('data-ex-home',isNew && next.ready ? 'Next stop · '+next.stop.name : 'Back to the route')}`;
}

function book(t) {
  const r=t.express;
  return back+title('Passenger book')+`<p class="exText">${r.first.length} of 6 · Choose a passenger to ride with you. Tap a portrait to revisit your first meeting.</p>
    <div class="exRoster">${STOPS.map((s,i)=>{
      const entry=r.first[i];
      return entry ? `<button data-ex-pass="${i}">${portrait(entry.id)}<b>${PASSENGERS[entry.id][0]}</b>
      <small>${r.guest===entry.id?'On board':s.name}</small></button>` :
       `<span>${ICON.lock}<b>${s.name}</b><small>${s.fraction*100}% or ${plural(s.marks,'checkpoint')}</small></span>`;
    }).join('')}</div>
    <p class="exNotice">${plural(r.count,'trip')} · ${plural(Math.floor(r.count/6),'complete circuit')}. Each season brings new rides through the valley.</p>
    ${primary('data-ex-home','Back to the route')}`;
}

function planner(S,m) {
  const r=S.trail.express, rate=plan(S,m);
  return back+title('Savings plan')+`<div class="exBudget"><div class="exRow"><b>${esc(S.goal.name)}</b><span>${pct(m.reservePct)}</span></div>
    ${bar(clamp(m.reservePct),'sage')}
    <p>${money(m.reserve,S.currency,false)} saved of ${money(S.goal.target,S.currency,false)}</p>
    <strong>${money(rate.remaining,S.currency)} left</strong></div>
    <label class="fld"><span>Target date · optional</span><input data-due type="date" value="${r.date}" min="${dayKey(m.t0)}" max="9999-12-31"></label>
    <div class="exDates">${[30,90,180].map(n=>`<button data-days="${n}">+${n} days</button>`).join('')}</div>
    <div class="exNotice" data-ex-rate role="status"></div>
    <p class="exFoot">An estimate using today’s balance. The first week starts today and a partial week counts as one. It does not move money or change your daily spending line.</p>
    ${primary('data-ex-date','Save target date')}
    ${r.date ? secondary('data-ex-clear','Clear date') : ''}
    ${secondary('data-ex-add',ICON.Savings+' Log savings')}`;
}

export function openExpress(addSavings,initial='home') {
  const S=app.S, t=S?.trail;
  if (!t) return;
  const r=t.express;
  sheet('',api=>{
    const root=$('.sc',api.el);
    const changed=()=>{saveNow();app.emit('render');};
    const sound=key=>play(key,S.settings.sound);
    let board=null, practice=false;
    function rate() {
      const input=$('[data-due]',root), p=plan(S,app.M,input.value);
      const invalid=!p.due || p.days<1 || !input.validity.valid;
      $('[data-ex-date]',root).disabled=invalid;
      $('[data-ex-rate]',root).textContent=p.due ? dateLabel(p.due)+' · '+p.line : p.line;
    }
    function draw(mode='home',arg=null) {
      const m=app.M;
      board=null;
      practice=mode==='practice';
      if (mode==='plan') {
        root.innerHTML=planner(S,m);
        $('[data-due]',root).oninput=rate;
        rate();
      } else if (mode==='book') root.innerHTML=book(t);
      else if (mode==='stop') root.innerHTML=stopPage(t,m,arg);
      else if (mode==='visit') root.innerHTML=memory(t,m,arg.number,arg.entry,arg.newly);
      else if (mode==='test') {
        root.innerHTML=frame(scene(t,m,r.count),'Practice')+title('First whistle')+
          `<p class="exText">The train rolls onto the bridge. A ticket slips out from under the seat. Someone has written your name on both sides.</p>
          <p class="exNotice">${routeHint(t,m)}</p>${primary('data-ex-home','Back to the route')}${secondary('data-ex-practice','Try another track')}`;
      } else if (mode==='start' || practice) {
        if (!practice && startTrip(t,m)) changed();
        if (!practice && !r.run) return draw();
        if (!practice && r.run.arrived) root.innerHTML=arrival(t,m);
        else {
          board=practice ? newBoard(Math.floor(Math.random()*2**32),3) : r.run.board;
          root.innerHTML=boardPage(t,board,practice);
          paintBoard(root,board);
        }
      } else root.innerHTML=hub(S,m);
      api.el.scrollTop=0;
      $('h2',root)?.focus({preventScroll:true});
    }

    root.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if (!b || b.disabled || api.closed || app.S!==S) return;
      const d=b.dataset, m=app.M;
      if ('exHome' in d) return draw();
      if ('exPlan' in d) return draw('plan');
      if ('exAdd' in d) { api.close(); return addSavings(); }
      if ('days' in d) {
        $('[data-due]',root).value=dayKey(addDays(m.t0,Number(d.days)));
        return rate();
      }
      if ('exDate' in d || 'exClear' in d) {
        if (!setDate(r,'exClear' in d ? '' : $('[data-due]',root).value,m.t0)) return rate();
        changed();
        sound('save');
        draw('plan');
        $('[data-ex-rate]',root).textContent=(r.date?'Date saved. ':'Date cleared. ')+$('[data-ex-rate]',root).textContent;
        return;
      }
      if ('exBook' in d) return draw('book');
      if ('stop' in d) return draw('stop',Number(d.stop));
      if ('exStart' in d) return draw('start');
      if ('exPractice' in d) return draw('practice');
      if ('exPass' in d) {
        const number=Number(d.exPass);
        return draw('visit',{number,entry:r.first[number]});
      }
      if ('exVisit' in d) {
        const i=Number(d.exVisit);
        return draw('visit',{number:r.count-r.count%6+i,entry:r.recent[i]});
      }
      if ('exGuest' in d) {
        const id=Number(d.exGuest);
        if (setPassenger(r,r.guest===id?null:id)) {
          changed();
          sound('meet');
          b.textContent=r.guest===id?'Let this passenger rest':'Invite '+PASSENGERS[id][0]+' aboard';
        }
        return;
      }
      if ('exChoice' in d) {
        const number=r.count, entry=finishTrip(t,m,Number(d.exChoice));
        if (entry) {
          sound('ticket');
          changed();
          draw('visit',{number,entry,newly:true});
        }
        return;
      }
      if (!board) return;
      if ('depart' in d) {
        if (!trace(board).connected) return;
        sound('whistle');
        if (practice) return draw('test');
        if (depart(r)) { changed(); draw('start'); }
        return;
      }
      let hint=null;
      if ('rail' in d) {
        if (!turn(board,Number(d.rail))) return;
      } else if ('railHint' in d) hint=align(board);
      else if ('railReset' in d) board.pieces=newBoard(board.seed,Math.sqrt(board.pieces.length)).pieces;
      else return;
      sound(trace(board).connected?'match':'switchTrack');
      paintBoard(root,board,hint);
      if (!practice) saveNow();
    });
    draw(initial);
  },{label:'Canopy Express',cls:'expressSheet'});
}
