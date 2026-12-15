import { app, saveNow } from '../app.js';
import { $, sheet, bar, toast } from '../ui.js';
import { ICON } from '../catalog.js';
import { plural } from '../util.js';
import { play } from '../sound.js';
import { label, complete, chart, tapStar, available, undoStar, hint } from '../constellations.js';
import { GUARDIANS, SKIES, kindOf, aspectOf, guardianName, currentSky, inCycle, skyLead,
  skyHint, campTask, claimCamp, skyProgress, beginChart, finishChart, setGuardian, encounter } from '../sky.js';
import { skyIcon, nightScene, starControls, paintStars } from '../sky-art.js';
import { miniature } from '../guardians.js';

const go = (attr, text, icon=ICON.chev) => `<button class="btn wide skyGo" ${attr}>${text}${icon}</button>`;
const link = (attr,text) => `<button class="btn gh wide" ${attr}>${text}</button>`;

export function skyButton(t,m) {
  const p=skyProgress(t,m), r=t.sky.run;
  const line=r ? complete(r)?'Meet a guardian':'Resume chart' : p.ready?plural(p.ready,'chart')+' ready':
    campTask(t,m).ready?'Claim a chart':p.marks?'Next at '+p.next+' points':'Your first chart';
  return `<button data-act="sky" class="skyBtn" aria-label="The Fifth Light. ${skyHint(t,m)}">
    ${skyIcon}<span><strong>Fifth Light</strong><small>${line}</small></span>${ICON.chev}</button>`;
}

export function collection(t) {
  if (!t) return '<p class="empty">Choose a companion on the Forest screen to start watching the sky.</p>';
  const s=t.sky;
  return `<div class="constBook">
    <span class="trailLabel">Guardians · ${s.earned.length} / 20</span>
    <p>Meet four guardians to call the aurora dragon. A new sky appears after each set of five. Tap a portrait to choose who watches over your valley.</p>
    ${SKIES.map((sky,k)=>{
      const first=k*5;
      const got=s.earned.filter(e=>aspectOf(e.id)===k).length;
      return `<section><h3>${sky.name} <small>${got} / 5</small></h3>
        <div>${GUARDIANS.map((g,i)=>{
          const id=first+i, known=s.earned.some(e=>e.id===id);
          return known ? `<button data-keeper="${id}" aria-label="${guardianName(id)}" aria-pressed="${s.active===id}">${miniature(id)}<span>${g.name}</span></button>` :
            `<span class="keeperUnknown" aria-label="Undiscovered">${i===4?ICON.lock:ICON.spark}</span>`;
        }).join('')}</div></section>`;
    }).join('')}
    ${s.active===null?'':`<p>Watching over the ridge · ${guardianName(s.active)}</p>`}
    <button class="btn wide skyGo" data-sky-play>${skyIcon} Open the sky</button>
  </div>`;
}

function rewards(t,m) {
  const p=skyProgress(t,m), task=campTask(t,m);
  return `<div class="skyReward">
    <div class="skyRow"><b>Next chart</b><span>${p.marks} / ${p.next} checkpoints</span></div>
    ${bar(p.marks/p.next,'sage')}
    <p>One chart at the first Echo Trail checkpoint, then one every two. Each savings day, tracked day within budget and claimed directive counts.</p>
    <div class="skyRow"><b>Daily bonus</b><span>${task.claimed?'Collected':Number(task.care)+Number(task.find)+' / 2'}</span></div>
    <p>${task.claimed?'You earned an extra chart today. Come back tomorrow for another.':'After your first checkpoint, complete both activities at camp to claim another chart today.'}</p>
    ${task.claimed?'':`<div class="skyTasks"><span class="${task.care?'done':''}">${task.care?ICON.check:ICON.Health}Care for your friend</span>
      <span class="${task.find?'done':''}">${task.find?ICON.check:ICON.paw}Find a keepsake</span></div>
      ${task.ready ? go('data-claim-sky','Collect bonus chart',ICON.spark) : link('data-to-camp','Visit camp')}`}
  </div>`;
}
const book = '<button data-sky-book class="skyBookBtn">'+ICON.guide+' Collection</button>';
const top = text => `<span class="skyTag">${skyIcon}${text}</span>`;
const heading = text => `<h2 tabindex="-1">${text}</h2>`;
const header = (title, subtitle) => `<div class="skyRow skyTitle">${heading(title)}${book}</div><p class="skySub">${subtitle}</p>`;

function puzzle(t,m,run,practice) {
  const s=t.sky, k=practice ? currentSky(s) : aspectOf(run.id);
  const title = practice ? 'Practice' : SKIES[k].name+' · '+(inCycle(s)+1)+' of 5';
  const sub=practice?'Practice as often as you like. Your collection stays the same.' : skyLead(t);
  return `<div class="skyStage">${nightScene(k)}${top(title)}${starControls(run)}</div>
    ${header('The Fifth Light',sub)}
    <div class="skyPuzzle">
      <div class="skyRow"><b>Trace every line once</b><span class="traceCount"></span></div>
      <div class="traceBar"></div><p class="skyHelp" role="status" aria-live="polite"></p>
      <div class="skyControls">
        <button data-undo>${ICON.back}Undo</button><button data-reset>Restart</button><button data-hint>${ICON.spark}Hint</button>
      </div>
    </div>
    ${practice ? link('data-sky-play','End practice') : `<details class="trailMore"><summary>How to earn charts${campTask(t,m).ready?' · Bonus ready':''}</summary>${rewards(t,m)}${link('data-practice','Try a practice chart')}</details>`}`;
}

function waiting(t,m) {
  const p=skyProgress(t,m), s=t.sky, k=currentSky(s);
  const txt=!p.marks ? 'The lookout has caught a fifth signal above the valley. Log your first entry to meet the guardian behind it.' :
    `${skyLead(t)} ${skyHint(t,m)}`;
  return `<div class="skyStage">${nightScene(k,s.active,true)}${top('The Fifth Light')}</div>
    ${header(SKIES[k].name+' sky',txt)}
    ${!p.marks?`<div class="g2">${go('data-sky-log','Log an entry',ICON.plus)}${link('data-practice','Practice')}</div>`:link('data-practice','Try a practice chart')}
    ${rewards(t,m)}`;
}

function reveal(t) {
  const id=t.sky.run.id, g=GUARDIANS[kindOf(id)], k=aspectOf(id), d=encounter(t,id);
  return `<div class="skyStage">${nightScene(k,id)}${top('Signal found · '+SKIES[k].name)}</div>
    <div class="skyArrival"><div class="trailLabel">${g.kind} · ${g.place}</div>${heading(g.name)}
    <p>${d.question}</p>
    ${d.paths.map(([a],i)=>`<button class="btn gh wide" data-ritual="${i}">${a}${ICON.chev}</button>`).join('')}</div>`;
}

function portrait(t,m,e,newly) {
  const {id,choice}=e, s=t.sky, pinned=s.active===id, g=GUARDIANS[kindOf(id)];
  const k=aspectOf(id), path=encounter(t,id).paths[choice];
  const p=skyProgress(t,m);
  const next = newly && inCycle(s)===0 ? `<p class="newSky">${SKIES[currentSky(s)].name} sky is open. ${SKIES[currentSky(s)].intro}</p>`:'';
  return `<div class="skyStage">${nightScene(k,id)}${top('Collection · '+s.earned.length+' / 20')}</div>
    ${header(guardianName(id),g.kind+' · '+g.place)}
    <div class="skyMemory"><div class="trailLabel">${path[0]}</div><p>${path[1]}</p>${next}</div>
    <p class="watchStatus" role="status">${pinned?g.name+' watches over your forest and camp.':'Invite '+g.name+' to watch over the valley.'}</p>
    ${link('data-set-keeper="'+id+'"',pinned?'Let '+g.name+' rest':'Choose '+g.name+' as guardian')}
    ${go('data-sky-play',p.started?'Resume chart':p.ready?'Next constellation':'Back to the sky')}`;
}

function update(root,run,message='',tip=null) {
  paintStars(root,run,tip);
  const n=run.path.length-1, goal=chart(run.shape).links.length;
  const moves=available(run), at=label(run.path.at(-1));
  const help=!moves.length?'No open lines here. Undo your last step or use Hint.' :
    !n ? 'The gold star is your start. Tap a linked star to follow a dotted line. You can revisit stars.' :
    `From ${at}, go to ${moves.map(label).join(' or ')}. You can revisit stars.`;
  $('.traceCount',root).textContent=n+' / '+goal;
  $('.traceBar',root).innerHTML=bar(n/goal,'gold');
  $('.skyHelp',root).textContent=message||help;
  $('[data-undo]',root).disabled=!n;
  $('[data-reset]',root).disabled=!n;
}

export function openSky(actions,selected=null) {
  const S=app.S,t=S?.trail;
  if (!t) return;
  const s=t.sky;
  let stop;
  sheet('',api=>{
    const root=$('.sc',api.el);
    let mode, run, trial=false, last, day=app.M.t0;
    const sound=k=>play(k,S.settings.sound);
    const changed=()=>{saveNow();app.emit('render');};
    function draw(screen='play', entry=null) {
      mode=screen;
      trial=screen==='practice';
      const m=app.M;
      if (mode==='book') root.innerHTML=`<div class="skyShelf">${heading('Sky guardians')}${collection(t)}</div>`;
      else if (mode==='portrait' || mode==='earned') {
        last=entry;
        root.innerHTML=portrait(t,m,entry,mode==='earned');
      } else if (mode==='practiceDone') {
        root.innerHTML=`<div class="skyStage">${nightScene(currentSky(s))}${top('Practice')}</div>
          ${heading('Constellation complete')}<p class="skySub">You traced all the lines. ${skyHint(t,m)}</p>
          ${go('data-sky-play','Back to the sky')}${link('data-practice','Play again')}`;
      } else {
        if (!trial && beginChart(t,m)) changed();
        run=trial ? {shape:2,mirror:0,path:[0]} : s.run;
        if (!run) root.innerHTML=waiting(t,m);
        else if (complete(run)) root.innerHTML=reveal(t);
        else {
          root.innerHTML=puzzle(t,m,run,trial);
          update(root,run);
        }
      }
      api.el.scrollTop=0;
      $('h2',root)?.focus({preventScroll:true});
    }

    root.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if (!button || api.closed || app.S!==S) return;
      const d=button.dataset;
      if ('skyBook' in d) return draw('book');
      if ('skyPlay' in d) return draw();
      if ('practice' in d) return draw('practice');
      if ('skyLog' in d || 'toCamp' in d) {
        api.close();
        return 'skyLog' in d ? actions.log() : actions.camp();
      }
      if ('claimSky' in d && claimCamp(t,app.M)) {
        changed();
        sound('find');
        toast('Bonus chart collected.');
        return draw();
      }
      if ('keeper' in d) return draw('portrait',s.earned.find(e=>e.id===Number(d.keeper)));
      if ('setKeeper' in d) {
        const id=Number(d.setKeeper);
        if (setGuardian(t,s.active===id?null:id)) {
          sound('watch');
          changed();
          const row=$('.watchStatus',root);
          row.textContent=s.active===null?'Your guardian is resting.':GUARDIANS[kindOf(id)].name+' watches over your forest and camp.';
          button.textContent=s.active===null?'Choose '+GUARDIANS[kindOf(id)].name+' as guardian':'Let '+GUARDIANS[kindOf(id)].name+' rest';
        }
        return;
      }
      if ('ritual' in d) {
        const e=finishChart(t,Number(d.ritual));
        if (!e) return;
        changed();
        sound('watch');
        return draw('earned',e);
      }
      if (!run || complete(run)) return;
      if ('star' in d) {
        if (!tapStar(run,Number(d.star))) {
          update(root,run,'Follow a dotted line from '+label(run.path.at(-1))+'. Use Hint for a safe next step.');
          return;
        }
        if (!trial) saveNow();
        if (complete(run)) {
          sound('constellation');
          if (!trial) app.emit('render');
          return draw(trial?'practiceDone':'play');
        }
        sound('note'+(run.path.length-2)%5);
      } else if ('hint' in d) {
        const tip=hint(run);
        if (!tip) return;
        if (tip.back) return update(root,run,`Undo ${plural(tip.back,'step')}, then tap ${label(tip.next)}. Your earlier lines are safe.`);
        return update(root,run,`Tap ${label(tip.next)} next. Follow the gold line from ${label(run.path.at(-1))}.`,tip.next);
      } else if ('reset' in d) run.path=[0];
      else if ('undo' in d) undoStar(run);
      else return;
      if (!trial && !('star' in d)) saveNow();
      update(root,run);
    });
    const first=s.earned.find(e=>e.id===selected);
    draw(first?'portrait':'play',first);
    stop=app.on('render',()=>{
      if (app.S!==S || day===app.M.t0) return;
      day=app.M.t0;
      if (!trial) draw(mode,last);
    });
  },{label:'The Fifth Light', cls:'skySheet',onClose:()=>stop?.()});
}
