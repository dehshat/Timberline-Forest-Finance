import { app, saveNow } from '../app.js';
import { $, $$, bar, sheet } from '../ui.js';
import { ICON } from '../catalog.js';
import { play, lullaby } from '../sound.js';
import { SPIRITS, SYMBOLS, beginDream, board, coda, deck, dreamHint, dreamProgress, ending,
  finishDream, hintPair, invite, melody, prologue, solved, turnCard } from '../dream.js';
import { dreamScene, egg, miniature, symbol } from '../dream-art.js';

const noteIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 17V6l12-3v12M9 10l12-3"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/></svg>';
const eggIcon = () => `<svg viewBox="0 0 100 100" aria-hidden="true">${egg()}</svg>`;
const title = text => `<h2 tabindex="-1">${text}</h2>`;
const go = (attr,text,secondary=false) => `<button class="btn wide ${secondary?'gh':'dreamGo'}" ${attr}>${text}</button>`;
const stage = (caption,art) => `<div class="dreamStage">${art}<span class="dTag">${caption}</span></div>`;
const shelf = n => `<button data-d-book>${ICON.guide}Friends · ${n}/6</button>`;
const steps = `<details class="trailMore"><summary>How do I open more dreams?</summary>
  <p>Your first entry opens the first dream. Next come 2, 4, 6, 8 and 10 Echo Trail checkpoints, then every two. Each new day with savings, tracked day within budget and claimed directive counts. Savings milestones also count. Playing leaves all your chapters available.</p>
  <p>Every six meetings make a lullaby. Friends return for new stories after your first song. Hints are free and you can leave at any time.</p></details>`;

export function dreamButton(t,m,camp=false) {
  const p = dreamProgress(t,m), r=t.dream.run;
  const label = r ? (solved(r) ? 'Meet a friend' : 'Resume pairs') :
    p.ready ? (p.encore ? 'New song' : 'Egg ready') : p.marks ? 'Next at '+p.need : 'Try pairs';
  return `<button class="dreamBtn" data-act="dream" aria-label="Dream Hollow. ${dreamHint(t,m)}">
    ${eggIcon()}<span><strong>Dream Hollow</strong><small>${camp ? dreamHint(t,m) : label}</small></span>${ICON.chev}</button>`;
}

function waiting(t,m) {
  const d=t.dream, p=dreamProgress(t,m), friend=d.friends.find(e=>e.id===d.active);
  return stage('Dream Hollow',dreamScene(t,friend?.id,friend?.choice,0,p.encore))+
    `<div class="dreamRow">${title(d.count?'A quiet night':'The silent music box')}${shelf(d.friends.length)}</div>
     <p class="dreamCopy">${prologue(t)}</p>
     <div class="dreamNext"><div class="dreamRow"><b>Next dream</b><small>${p.marks} / ${p.need} checkpoints</small></div>
     ${bar(p.marks/p.need,'sage')}<p>${dreamHint(t,m)}</p></div>
     ${go('data-d-practice','Practise matching pairs') + steps}`;
}

function puzzle(t,run,practice) {
  const d=t.dream, encore=!practice && d.count>=6;
  const line = practice ? 'Try the game without using a dream. Your collection stays the same.' : prologue(t);
  return `<div class="dBackdrop">${stage(practice?'Practice':'Dream '+(d.count+1),dreamScene(t,null,null,run.matched.length,encore))}</div>
    <div class="dreamRow">${title('Dream Hollow')}${shelf(d.friends.length)}</div>
    <p class="dreamCopy">${line}</p>
    <div class="dreamRow dGame"><b>Match the pairs</b><span class="dScore"></span></div>
    <div class="dreamTiles cols${run.size===3?3:4}">${deck(run).map((_,i)=>`<button data-card="${i}"></button>`).join('')}</div>
    <div class="dreamRow dTools"><p role="status" class="dTip"></p><button data-d-hint>${ICON.spark}Hint</button></div>
    ${practice ? go('data-d-home','End practice',true) : steps}`;
}

function paint(root,run,tips=[]) {
  const cards=deck(run);
  $$('.dreamTiles button',root).forEach((b,i)=>{
    const symbolId=cards[i], locked=run.matched.includes(symbolId), up=locked || run.turned.includes(i);
    b.classList.toggle('up',up);
    b.classList.toggle('paired',locked);
    b.classList.toggle('hinted',tips.includes(i));
    b.disabled=locked;
    b.setAttribute('aria-label',`Card ${i+1}, ${up?SYMBOLS[symbolId]:'face down'}${locked?', matched':''}`);
    b.innerHTML=up ? symbol(symbolId)+(locked?ICON.check:'') : `<span>${i+1}</span>${ICON.moon}`;
  });
  $('.dScore',root).textContent=run.matched.length+' / '+run.size;
  $('.dTip',root).textContent=tips.length ? 'Pair cards '+(tips[0]+1)+' and '+(tips[1]+1)+'.' :
    run.turned.length===2 ? 'Try again. Tap any free card.' :
    run.turned.length ? 'Find the other '+SYMBOLS[cards[run.turned[0]]].toLowerCase()+'.' :
    run.matched.length ? 'A match! Choose another card.' : 'Turn over two cards at a time.';
}

function reveal(t) {
  const d=t.dream, r=d.run, pet=SPIRITS[r.id], old=d.friends.find(e=>e.id===r.id);
  const choices=old?pet.replies:pet.choices;
  const memory=old ? `${pet.name} still carries the ${old.choice===0?'flower':'star'} from your first night. ` : '';
  return stage(old?'Together again':'Just hatched',dreamScene(t,r.id,old?.choice))+
    `<div class="dIntro"><div class="trailLabel">${pet.kind} · Note ${d.count%6+1} of 6</div>
     ${title(pet.name)}<p class="dreamCopy">${memory}${old?pet.again:pet.question}</p></div>
     ${choices.map(([label],i)=>go('data-d-answer="'+i+'"',symbol(old ? (i?3:4) : i?0:1)+label+ICON.chev,true)).join('')}`;
}

function song(t, first=false) {
  const d=t.dream, notes=first ? d.friends : d.song;
  if (!d.count) return '<p class="dreamCopy">Each friend adds one note. Find all six to hear your first lullaby.</p>';
  return `<div class="dreamSong"><div class="dreamRow"><b>Lullaby ${first ? 1 : Math.ceil(d.count/6)}</b>
      <button data-d-listen="${first?'first':'current'}">${noteIcon} Play ${notes.length===6?'lullaby':'notes'}</button></div>
    <div class="dNotes">${SPIRITS.map((_,i)=>{
      const e=notes[i];
      return e ? `<span role="img" class="hasNote" aria-label="${SPIRITS[e.id].name}">${miniature(e.id)}</span>` : `<span>${noteIcon}</span>`;
    }).join('')}</div><p role="status" class="dCaption">${notes.length} of 6 notes · Each choice changes the tune.</p></div>`;
}

function collection(t) {
  const d=t.dream;
  return `<div class="dShelf"><div class="trailLabel">Dream Hollow · ${d.friends.length} of 6</div>
    ${title('Dream friends')}
    <p class="dreamCopy">Tap a friend to revisit your first meeting or invite them to camp.</p>
    <div class="dFriends">${SPIRITS.map((pet,i)=>{
      const e=d.friends.find(v=>v.id===i);
      return e ? `<button data-d-pet="${i}">${miniature(i,e.choice)}<b>${pet.name}</b><small>${i===d.active?'At camp':pet.kind}</small></button>` :
        `<span>${ICON.lock}Unhatched</span>`;
    }).join('')}</div>
    ${song(t)}
    ${d.count>=6 ? `<details class="dFirst"><summary>The first lullaby</summary>
      <p class="dreamCopy">${ending(t)}</p>${d.count>6 ? song(t,true) : ''}</details>` : ''}
    ${go('data-d-home',d.run?'Resume dream':'Back to the hollow')}
    ${go('data-d-practice','Practise pairs',true)}</div>`;
}

function visit(t,m,e,newly) {
  const d=t.dream, pet=SPIRITS[e.id], pinned=e.id===d.active;
  const first=d.friends.find(v=>v.id===e.id);
  const [answer,result]=(newly && d.count>6 ? pet.replies : pet.choices)[e.choice];
  const next=dreamProgress(t,m);
  return stage(newly?'Note '+d.song.length+' of 6':'First meeting',dreamScene(t,e.id,first.choice))+
    `<div class="dreamRow">${title(pet.name)}${shelf(d.friends.length)}</div>
     <div class="trailLabel">${answer}</div>
     <p class="dreamCopy">${result}</p>
     ${newly?`<p class="dCoda">${coda(t)}</p>`:''}
     ${song(t)}
     ${go('data-d-invite="'+e.id+'"',pinned?'At camp · Let '+pet.name+' rest':'Invite '+pet.name+' to camp',true)}
     ${go('data-d-home',d.run?'Resume dream':next.ready?'Start the next dream':'Back to the hollow')}
     ${newly && !next.ready ? `<p class="dCaption">${dreamHint(t,m)}</p>`:''}`;
}

export function openDream() {
  const S=app.S, t=S?.trail;
  if (!t) return;
  const d=t.dream;
  sheet('',api=>{
    const root=$('.sc',api.el);
    let run, practice;
    const changed=()=>{saveNow();app.emit('render');};
    const sound=key=>play(key,S.settings.sound);
    function draw(mode='home',entry=null) {
      run=null;
      practice=mode==='practice';
      if (mode==='friends') root.innerHTML=collection(t);
      else if (mode==='visit' || mode==='new') root.innerHTML=visit(t,app.M,entry,mode==='new');
      else if (mode==='done') {
        root.innerHTML=stage('Practice',dreamScene(t))+title('All pairs found!')+
          `<p class="dreamCopy">${dreamHint(t,app.M)}</p>`+go('data-d-home','Back to the hollow')+go('data-d-practice','Play again',true);
      } else {
        if (!practice && beginDream(t,app.M)) changed();
        run=practice ? board(Math.floor(Math.random()*2**32)) : d.run;
        if (!run) root.innerHTML=waiting(t,app.M);
        else if (solved(run)) root.innerHTML=reveal(t);
        else {
          root.innerHTML=puzzle(t,run,practice);
          paint(root,run);
        }
      }
      api.el.scrollTop=0;
      $('h2',root)?.focus({preventScroll:true});
    }
    root.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if (!b || b.disabled || api.closed || app.S!==S) return;
      const a=b.dataset;
      if ('dHome' in a) return draw();
      if ('dBook' in a) return draw('friends');
      if ('dPractice' in a) return draw('practice');
      if ('dPet' in a) return draw('visit',d.friends.find(e=>e.id===Number(a.dPet)));
      if ('dListen' in a) {
        const tune=a.dListen==='first' ? d.friends : d.song;
        const panel=b.closest('.dreamSong');
        lullaby(melody(tune),S.settings.sound);
        $('.dCaption',panel).textContent=S.settings.sound ? 'Playing · '+tune.map(e=>SPIRITS[e.id].name).join(' · ') :
          'Sound is off. Turn on sound effects in Settings to listen.';
        const notes=$('.dNotes',panel);
        notes.classList.remove('singing');
        void notes.offsetWidth;
        notes.classList.add('singing');
        return;
      }
      if ('dInvite' in a) {
        const id=Number(a.dInvite);
        if (invite(d,d.active===id?null:id)) {
          changed();
          sound('meet');
          b.textContent=d.active===id?'At camp · Let '+SPIRITS[id].name+' rest':'Invite '+SPIRITS[id].name+' to camp';
        }
        return;
      }
      if ('dAnswer' in a) {
        const entry=finishDream(t,Number(a.dAnswer));
        if (entry) {
          changed();
          if (d.song.length===6) lullaby(melody(d.song),S.settings.sound);
          else sound('find');
          draw('new',entry);
        }
        return;
      }
      if (!run || solved(run)) return;
      if ('dHint' in a) return paint(root,run,hintPair(run));
      if (!('card' in a)) return;
      const before=run.matched.length;
      if (!turnCard(run,Number(a.card))) return;
      if (!practice) saveNow();
      if (solved(run)) {
        sound('hatch');
        if (!practice) app.emit('render');
        return draw(practice?'done':'home');
      }
      const found=before<run.matched.length;
      sound(found?'match':'flip');
      paint(root,run);
      if (found) {
        if (before<2 && (practice || d.count<6)) {
          $('.dBackdrop',root).innerHTML=stage(practice?'Practice':'Dream '+(d.count+1),dreamScene(t,null,null,run.matched.length));
        }
        $('.dreamTiles button:not(:disabled)',root)?.focus({preventScroll:true});
        if (!practice && d.count<6 && run.matched.length===run.size-1) $('.dTip',root).textContent=SPIRITS[run.id].sign;
      }
    });
    draw();
  },{label:'Dream Hollow',cls:'dreamSheet'});
}
