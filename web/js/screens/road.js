import { app, saveNow } from '../app.js';
import { $, sheet, bar } from '../ui.js';
import { plural } from '../util.js';
import { ICON } from '../catalog.js';
import { play } from '../sound.js';
import { VILLAGES, FRIENDS, checkpoints, roadHint, nextStop, townStatus, arrive,
  dialogue, decide, collectStamp, walkWith, fireflies, offer, takePost, deliver, letterText } from '../villages.js';
import { MAP_POINTS, STAMPS, atlas, street, lanternIcon, seal } from '../road-art.js';
import { friendArt } from '../road-faces.js';

const stamps = t => t.road.towns.filter(town => town.stamp).length;
const lights = t => t.road.towns.filter(town => town.choices.length === 3).length;
const progress = (n,k) => `<span class="roadCount">${n} / ${k}</span>`;
const nextButton = (attrs,label,icon = ICON.chev) =>
  `<button class="btn wide roadGo" ${attrs}>${label}${icon}</button>`;
const badge = i => `<svg aria-hidden="true" class="roadFace" viewBox="0 0 96 96">${friendArt(i)}</svg>`;

export function roadButton(t,m) {
  if (!t) return '';
  const i = nextStop(t,m), v = VILLAGES[i], s = townStatus(t,m,i);
  const goal = t.road.post ? 'Deliver to '+v.person : s.ready ? 'Visit '+v.person :
    offer(t,m) ? 'Pick up mail' : !s.points ? 'Log an entry' : s.need ? 'Next stop at '+s.need : 'All 4 lit';
  return `<button class="roadBtn" data-act="road" aria-label="Lantern Road. ${roadHint(t,m)}">${lanternIcon}
   <span><strong>Lantern Road</strong><small>${goal}</small></span>
   <b>${lights(t)}/4 lit</b>${ICON.chev}</button>`;
}

function howTo(t,m,need) {
  const n = checkpoints(t,m);
  const line = !m.hasEntry ? 'Log an entry to start.' : m.safe < 0 ?
    'Claim a completed directive or finish a future day within budget.' :
    'Finish today within your daily line or claim a completed directive.';
  return `<div class="roadNeed">
    <div>${plural(Math.max(0,need - n), 'checkpoint')} to go ${progress(n,need)}</div>
    ${bar(n/need,'sage')}<p>${line}</p></div>`;
}

function mapView(t,m,i) {
  const r = t.road, v = VILLAGES[i], town = r.towns[i], {open,n,ready,need,points} = townStatus(t,m,i);
  const pickUp = offer(t,m), mail = r.post || pickUp, postAt = r.post ? mail.to : mail?.from;
  const pins = VILLAGES.map((place,k)=>{
    const [x,y] = MAP_POINTS[k], s = townStatus(t,m,k);
    const state = !s.open ? `Opens at ${s.need} checkpoints` : s.ready ? 'Story ready' : 'Open';
    return `<button data-pin="${k}" aria-pressed="${k===i}" aria-label="${place.name}. ${state}."
      class="roadPin ${s.open?'':'closed'}" style="left:${x/4}%;top:${y/3.72}%">
     <span>${!s.open?ICON.lock:postAt===k?ICON.send:s.ready?ICON.spark:s.n===3?lanternIcon:''}
       ${place.name}${s.open?'':' · '+s.need}</span></button>`;
  }).join('');
  let message = v.intro;
  if (postAt === i) message = r.post ? `${v.person} is waiting for a letter from ${VILLAGES[mail.from].person}.` :
    `${v.person} has a letter for ${VILLAGES[mail.to].person} in ${VILLAGES[mail.to].name}.`;
  else if (n === 3) message = `${v.person} lights the way with your ${dialogue(t,i,2).token}.`;
  else if (n > 0) message = ready ? `${v.person} has news about your ${dialogue(t,i,n-1).token}.` : `${v.person}’s next story opens at ${need} checkpoints.`;
  return `<div class="roadHeader">
    <div><span class="trailLabel">${plural(points,'checkpoint')}</span><h2>Lantern Road</h2></div>
    <button data-passport>${ICON.guide}Passport ${stamps(t)}/4</button></div>
    <div class="atlas">${atlas(t,m)}${pins}</div>
    <div class="roadPlace" aria-live="polite">
      <div class="roadTitle"><h3>${v.name}</h3><span>${open? n===3?'Lantern lit':n+' / 3 stories': 'Opens at '+need}</span></div>
      <p>${message}</p>
      ${open ? nextButton('data-visit', (postAt===i ? r.post?'Deliver in ':'Collect mail in ' : town.visited?'Return to ':'Visit ')+v.name) :
        howTo(t,m,need) + (m.hasEntry ? (nextStop(t,m)===i ? nextButton('data-echo','View Echo Trail',ICON.guide) : nextButton('data-pin="'+nextStop(t,m)+'"', 'Show next stop',ICON.flag)) : nextButton('data-entry','Log an entry', ICON.plus))}
    </div>
    ${mail && postAt !== i ? `<button class="mailRow" data-pin="${postAt}">${ICON.send} ${r.post?'Deliver to':'Pick up from'} ${VILLAGES[postAt].name} ${ICON.chev}</button>`:''}
    <details class="trailMore"><summary>How to unlock villages</summary>
    <p>Each Echo Trail chapter you earn also counts as one checkpoint here. Reading it is optional. The first entry, each savings day, tracked days within budget after logging starts, claimed directives and savings milestones all count.</p>
    <p>Tap a village, visit its keeper and choose how to help. Meet an animal in the second story. Light the village lantern in the third. Collect a hidden stamp in each village to bring fireflies to camp.</p>
    <p>One lit village and a visit with a second keeper open the post route. You can carry one letter at a time.</p>
    <button class="btn gh wide" data-echo>Open Echo Trail ${ICON.guide}</button></details>`;
}

const goMap = `<button class="roadBack" data-atlas>${ICON.back} Map</button>`;
function postal(t, m, i) {
  const r=t.road, p=r.post||offer(t,m);
  if (!p) return '';
  const target = r.post ? p.to : p.from;
  if (target !== i) return `<button class="mailRow" data-pin="${target}">${ICON.send}${r.post?'Deliver to':'Pick up from'} ${VILLAGES[target].name} ${ICON.chev}</button>`;
  return `<div class="postBox">
    <span class="trailLabel">${ICON.send} Letter ${r.count+1} · ${VILLAGES[p.from].person} to ${VILLAGES[p.to].person}</span>
    <p>“${letterText(t,p)[0]}”</p>
    ${r.post ? nextButton('data-deliver','Hand it to '+VILLAGES[i].person,ICON.send) : nextButton('data-pickup','Carry to '+VILLAGES[p.to].name, ICON.send)}</div>`;
}

function scene(t,m,i,notice) {
  const r = t.road, town = r.towns[i], v = VILLAGES[i], {n,need,ready} = townStatus(t,m,i);
  const [x,y] = STAMPS[i], friend = FRIENDS[town.friend];
  const status = `<div class="roadTitle"><h3>${v.person} <span>· ${v.trade}</span></h3>
      <span>${n===3?'Lantern lit':n+' / 3 stories'}</span></div>`;
  let body;
  if (notice) {
    body = `<div class="roadResult" role="status"><div class="trailLabel">${notice.label}</div>
      <p>${notice.line}</p>${nextButton('data-resume','Continue')}</div>`;
  } else if (ready) {
    const d = dialogue(t,i);
    body = `<div class="roadStory"><div class="trailLabel">${n+1} of 3 · ${d.title}</div><p>${d.line}</p>
     ${d.answers.map((a,k)=>`<button class="btn gh wide" data-answer="${k}" data-step="${n}">${a}${ICON.chev}</button>`).join('')}</div>`;
  } else if (n<3) {
    body = `<div class="roadStory"><div class="trailLabel">Next · ${dialogue(t,i).title}</div>
      ${howTo(t,m,need)}</div>`;
  } else {
    const final = dialogue(t,i,2);
    body = `<div class="roadStory"><div class="trailLabel">${v.name} restored</div><p>“We still tell the story of the ${final.token}. Come sit with us.”</p></div>`;
  }
  const walker = friend ? `<div class="roadFriend">${badge(town.friend)}<div><b>${friend.name} · ${friend.kind}</b>
    <p>${friend.name} ${friend.habit}.</p>
    <button class="btn sm gh" data-walk aria-pressed="${r.walker===i}">${ICON.paw}${r.walker===i?'Stay in the village':'Join me on the ridge'}</button></div></div>` : '';
  const stamp = town.stamp ? `<div class="stampHint">${seal(i)}${v.mark} stamp found</div>` :
    `<div class="stampHint">${ICON.spark}<span>Hidden stamp · ${v.clue}</span></div>`;
  return `<div class="street">${street(t,i)}${goMap}
    <span class="streetName">${v.name}</span>
    ${town.stamp?'':`<button class="stampSpot" data-stamp aria-label="Collect the hidden ${v.mark} stamp" style="left:${x/4}%;top:${y/2.46}%"></button>`}
    </div>
    ${status}${!notice && r.post?.to===i ? postal(t,m,i):''}${body}
    ${!notice && r.post?.to!==i ? postal(t,m,i):''}
    ${stamp}${walker}
    <div class="g2 roadFooter"><button class="btn gh" data-atlas>${ICON.back}Map</button><button class="btn gh" data-passport>${ICON.guide}Passport</button></div>`;
}

function passport(t,m) {
  const r=t.road;
  const line = r.post || offer(t,m) ? roadHintForMail(t,m) :
    !lights(t) ? 'Light a village lantern and meet a second keeper to start delivering letters.' :
    r.towns.filter(town=>town.choices.length>0).length<2 ? 'Meet a second keeper to open the post route.' :
    `The next letter arrives at ${4+r.count} checkpoints.`;
  return `<div class="passport">${goMap}<span class="trailLabel">Lantern Road</span><h2>Passport</h2>
    <p>${lights(t)} of 4 lanterns lit · ${stamps(t)} of 4 stamps</p>
    <div class="passportNote">${fireflies(t)?'All four stamps found. Fireflies now visit your camp.':'Collect all four stamps to bring fireflies to camp.'}</div>
    <div class="stampBook">${VILLAGES.map((v,i)=>`<button data-pin="${i}" class="${r.towns[i].stamp?'found':''}">${seal(i)}${v.name}</button>`).join('')}</div>
    <h3>Village memories</h3>
    ${VILLAGES.map((v,i)=>{
      const town = r.towns[i];
      return `<details class="trailMore"><summary>${v.name} · ${town.choices.length}/3</summary>
        ${town.choices.map((a,n)=>{
          const d = dialogue(t,i,n);
          return `<b>${d.title}</b><p>${d.answers[a]} · ${d.result}</p>`;
        }).join('')}
        ${town.friend===null?'':`<div class="passportFriend">${badge(town.friend)} ${FRIENDS[town.friend].name} · ${FRIENDS[town.friend].kind}</div>`}
        ${town.stamp?'<p>Stamp · '+v.mark+'</p>':''}
        <button class="btn gh wide" data-pin="${i}">Show on map ${ICON.chev}</button></details>`;
    }).join('')}
    <h3>Village post · ${r.count} delivered</h3><p>${line}</p>
    ${r.letters.map((p,k)=>`<details class="trailMore"><summary>${r.count-k}. ${VILLAGES[p.from].person} to ${VILLAGES[p.to].person}</summary>${letterText(t,p).map(text=>'<p>“'+text+'”</p>').join('')}</details>`).join('')}
    ${r.count>8?'<p>Showing the last eight deliveries.</p>':''}
    ${nextButton('data-atlas','Back to map',ICON.flag)}</div>`;
}
function roadHintForMail(t,m) {
  const p=t.road.post || offer(t,m);
  return t.road.post ? `Deliver a letter to ${VILLAGES[p.to].name}.` : `A letter is waiting in ${VILLAGES[p.from].name}.`;
}

export function openRoad(actions) {
  const S=app.S, t=S.trail;
  if (!t) return;
  let i=nextStop(t,app.M), panel='map', stop;
  sheet('',api=>{
    const root = $('.sc',api.el);
    const draw = (mode, notice=null, focus=null) => {
      panel = mode;
      const m=app.M;
      root.innerHTML = mode==='map' ? mapView(t,m,i) : mode==='town' ? scene(t,m,i,notice) : passport(t,m);
      api.el.scrollTop=0;
      const heading = $(focus || 'h2, .roadTitle h3',root);
      if (heading) {
        if (heading.tagName!=='BUTTON') heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      }
    };
    const record = sound => {
      saveNow();
      app.emit('render');
      play(sound,S.settings.sound);
    };
    root.addEventListener('click',async e=>{
      const btn=e.target.closest('button');
      if (!btn || api.closed || S!==app.S || panel==='walking') return;
      const d=btn.dataset, m=app.M, r=t.road;
      if ('entry' in d || 'echo' in d) {
        api.close();
        return 'entry' in d ? actions.log() : actions.trail();
      }
      if ('passport' in d) return draw('book');
      if ('atlas' in d) { i=nextStop(t,m); return draw('map'); }
      if ('pin' in d) {
        i=Number(d.pin);
        play('path',S.settings.sound);
        return draw('map',null,`[data-pin="${i}"]`);
      }
      if ('visit' in d) {
        const from = r.at ?? -1;
        if (!arrive(t,m,i)) return;
        record('travel');
        panel='walking';
        await journey(root,from,i);
        if (!api.closed && S===app.S) draw('town');
        return;
      }
      if (panel!=='town') return;
      if ('resume' in d) return draw('town');
      if ('answer' in d) {
        const n=Number(d.step), result=decide(t,m,i,n,Number(d.answer));
        if (!result) return;
        record(['path','meet','light'][n]);
        const label = n===2 ? 'Lantern lit · '+VILLAGES[i].name : n===1 ? 'New friend · '+FRIENDS[r.towns[i].friend].name : result.title;
        return draw('town',{label, line:result.result});
      }
      if ('walk' in d && walkWith(t,i)) {
        record('meet');
        const here=r.walker===i;
        return draw('town',{label:here?'Walking together':'Back in the village',line:FRIENDS[r.towns[i].friend].name + (here?' will appear beside you on the forest ridge.':' will wait here for your next visit.')});
      }
      if ('stamp' in d && collectStamp(t,i)) {
        record('stamp');
        return draw('town',{label:'Passport · '+stamps(t)+' of 4',line:'You found the '+VILLAGES[i].mark+' stamp.'+(fireflies(t)?' A ribbon of fireflies follows you back to camp.':'')});
      }
      if ('pickup' in d && takePost(t,m,i)) {
        record('letter');
        i=r.post.to;
        return draw('map');
      }
      if ('deliver' in d && deliver(t,i)) {
        record('letter');
        return draw('town',{label:VILLAGES[i].person+' replies · '+r.count+' delivered',line:'“'+letterText(t,r.letters[0])[1]+'”'});
      }
    });
    draw('map');
    let day=app.M.t0;
    stop=app.on('render',()=>{
      if (panel!=='walking' && S===app.S && app.M.t0!==day) { day=app.M.t0; draw(panel); }
    });
  },{label:'Lantern Road',cls:'roadSheet',onClose:()=>stop?.()});
}

// Sample the actual road curves, including reverse visits. The trip is saved
// before any animation so backgrounding the phone never loses the destination.
async function journey(root, from, to) {
  const party = $('.roadParty',root);
  if (from===to || !party?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const roads = root.querySelectorAll('.roadLeg');
  const direction = Math.sign(to-from), frames = [];
  const frame = (x,y) => ({transform: `translate(${x}px,${y}px)`});
  frames.push(frame(party.transform.baseVal[0].matrix.e, party.transform.baseVal[0].matrix.f));
  for (let i=from; i!==to; i+=direction) {
    const path = roads[direction>0 ? i+1 : i], len=path.getTotalLength();
    for (let k=0;k<=16;k++) {
      const p = path.getPointAtLength(len*(direction>0?k:16-k)/16);
      frames.push(frame(p.x,p.y - (k%2)*3));
    }
  }
  root.classList.add('walking');
  try {
    await party.animate(frames, {duration:320+220*Math.abs(to-from),easing:'ease-in-out',fill:'forwards'}).finished;
  } catch { /* Closing the sheet can cancel the animation. */ }
  finally { root.classList.remove('walking'); }
}
