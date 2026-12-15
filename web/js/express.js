// Canopy Express. Route progress belongs to the journey, not the ledger.
// Saved dates use local calendar days so travelling never shifts a deadline.
import { rng, p2, dlong, daysBetween, RATE, SYM, plural } from './util.js';
import { checkpoints } from './villages.js';
import { predict, features } from './ai/routes.js';
import { friendName } from './companion.js';
import { newBoard, loadBoard, trace } from './rail.js';

export const PASSENGERS = [
  ['Roo','Red panda','has fallen asleep on a pile of tickets. One ear twitches at the sound of your boots.'],
  ['Puddle','Duckling','marches up the aisle in a pair of enormous boots. Squeak. Squeak.'],
  ['Biscuit','Corgi pup','tries to salute the conductor. The little cap tips over both eyes.'],
  ['Pearl','Seal pup','slides along the luggage rack and lands neatly in your scarf.'],
  ['Fenn','Fawn','has a lantern tangled in two tiny antlers. It lights up when you come close.'],
  ['Ink','Tuxedo kitten','has a smudge of soot on one whisker and a very official-looking clipboard.'],
];
export const STOPS = [
  {
    name:'Honeyfield', marks:1, fraction:.05, clue:'An empty coach. Six seats. Seven tickets.',
    text:'The conductor checks your ticket. “You’ve already travelled today.” Behind her, a seventh ticket flutters in a window with your name on it.',
    paths:[
      ['Hold it to the sun','A second name appears in the paper. The ink smells like the sea.','the sunlit ticket'],
      ['Ask the conductor','She hands you a brass punch. “Find the passenger who left this. Tell them I waited.”','the brass punch'],
    ],
    encore:'Bees have filled the station clock with honey. The minute hand is stuck at teatime.',
    returns:[['Lay out six cups','A tiny queen taps a spoon against your cup. The clock chimes and the train rolls on.'],['Open the clock face','A golden swarm pours out and writes the departure time in the sky.']],
  },
  {
    name:'Glasswater', marks:2, fraction:.1, clue:'A second train runs beneath the water.',
    text:'You hold @ over the lake. In the reflection, someone in the empty seat writes HELP on the glass.',
    paths:[
      ['Write back on the window','“I lost my way home.” A small hand presses a blue feather through the glass.','the blue feather'],
      ['Pull the whistle cord','The other train stops. A paper boat slips out of its door and floats up into your hands.','the paper boat'],
    ],
    encore:'The stationmaster has caught a reflection in a net. It is asking for a window seat.',
    returns:[['Offer your seat','Your reflection spends the ride pointing out things you almost missed.'],['Share the driver’s view','Your reflection drives the train in the lake. For once both trains arrive together.']],
  },
  {
    name:'Maple Post', marks:4, fraction:.25, clue:'A letter has been waiting here for a hundred autumns.',
    text:'A postmaster recognises @ and pulls down a letter. It is addressed to # in your own handwriting. The envelope is still warm.',
    paths:[
      ['Read it together','“When you hear the bell, bring my shadow home.” A pressed maple leaf falls out.','the maple leaf'],
      ['Let # open it','Inside is a sketch of # beside a smaller silhouette. A silver thread joins their feet.','the silver thread'],
    ],
    encore:'Letters are falling from the trees. Each one thanks somebody who never got to hear it.',
    returns:[['Read one aloud','An old bench sighs. Somebody remembered the morning it sheltered them from the rain.'],['Hang them like lanterns','By dusk, every path through the woods is lit by a small act of kindness.']],
  },
  {
    name:'Cloudmill', marks:7, fraction:.5, clue:'The windmill turns backwards when it hears your name.',
    text:'You place @ on the millstone. A storm unfolds from it. Through the rain you see the first night after the forest fire.',
    paths:[
      ['Step into the memory','A small shadow is still holding the gate open for you. It puts a warm key in your hand.','the warm key'],
      ['Turn the sails forward','The rain lifts. A tiny shadow waves beside a locked gate and rolls you a wheel of amber.','the amber wheel'],
    ],
    encore:'A cloud has caught its sleeve in a sail. Snow is spilling out of a pocket.',
    returns:[['Stitch up the pocket','The grateful cloud follows the train with a patch of shade all afternoon.'],['Catch a little snow','You build a snowman on the roof. He wears the conductor’s spare hat.']],
  },
  {
    name:'Moonpine', marks:10, fraction:.75, clue:'Someone has been keeping your place by the fire.',
    text:'At midnight, @ fits a hollow in the gate. The shadow takes the shape of #. “I stayed behind so the last seed could escape.”',
    paths:[
      ['Offer a warm scarf','The shadow takes one end. You carry the other all the way back to the train.','the shared scarf'],
      ['Hum the camp song','A quiet voice joins in. The shadow follows you aboard, carrying a single glowing seed.','the glowing seed'],
    ],
    encore:'The northern lights have dropped a long green ribbon across the tracks.',
    returns:[['Tie a bow around the moon','The moon blushes a soft peach. Snow falls like confetti.'],['Weave a new blanket','The smallest passengers sleep beneath a sky that never stops dancing.']],
  },
  {
    name:'Sunrise Summit', marks:14, fraction:1, clue:'The seventh passenger is ready to come home.',
    text:'You carry @ to the summit. The shadow stands beside #. “You came back for me.” The first light of morning touches the rails.',
    paths:[
      ['Make room by the fire','The two shadows fold into one. A little tree opens its leaves beside the old fire. Under it lies a timetable for spring.','a spring timetable'],
      ['Plant a tree together','Seven tiny leaves unfurl. # steps into the sunlight with a whole shadow again. A whistle calls from the next valley.','a seven-leaf sapling'],
    ],
    encore:'At the last platform a child is drawing a railway over the edge of the map. “Where should it go?”',
    returns:[['Toward the sea','A line of shells marks the next track. You can already hear the waves.'],['Into the clouds','A cloud drifts up to the platform. A conductor made of mist tips her hat.']],
  },
];
export const SEASONS=['Spring','Summer','Autumn','Winter'];
const count=STOPS.length;
export const season = number => Math.floor(number/count)%SEASONS.length;
export const boardSize = number => number<2 ? 3 : number<4 ? 4 : 5;
const valid = (n,limit) => Number.isInteger(n) && n>=0 && n<limit;
const copy = e => ({id:e.id,choice:e.choice});
function records(data) {
  const result=[];
  if (Array.isArray(data)) for (const e of data.slice(0,count)) {
    if (!valid(e?.id,count) || !valid(e.choice,2) || result.some(v=>e.id===v.id)) break;
    result.push(copy(e));
  }
  return result;
}
function candidates(r) {
  const used=r.count%count ? r.recent : r.recent.slice(-1);
  return PASSENGERS.map((_,i)=>i).filter(id=>!used.some(e=>e.id===id));
}

export function restoreExpress(data) {
  const first=records(data?.first);
  const r={count:first.length, first, recent:first.map(copy), next:null, guest:null, run:null,
    date:parseDay(data?.date)!==null ? data.date : ''};
  if (first.some(e=>e.id===data?.guest)) r.guest=data.guest;
  if (first.length===count) {
    const recent=records(data.recent);
    if (valid(data.count,1e8) && data.count>count && recent.length===(data.count%count || count)) {
      r.count=data.count;
      r.recent=recent;
    }
    const lower=(r.count-count+1)*2;
    r.next=valid(data.next,lower+15) && data.next>=lower ? data.next : lower+14;
  }
  const run=data?.run;
  if (run && candidates(r).includes(run.id)) {
    const board=loadBoard(run.board,boardSize(r.count));
    if (board) r.run={id:run.id,board,arrived:run.arrived===true && trace(board).connected};
  }
  return r;
}

export function service(t,m) {
  const r=t.express, index=r.count%count, stop=STOPS[index];
  const marks=checkpoints(t,m), need=r.next ?? stop.marks;
  const fraction=r.count<count ? stop.fraction : null;
  const ready=!!r.run || marks>=need || (fraction!==null && m.reservePct>=fraction);
  return {index,stop,marks,need,fraction,ready};
}

export function routeHint(t,m) {
  const {stop,ready,need,marks,fraction}=service(t,m);
  if (t.express.run?.arrived) return 'Meet '+PASSENGERS[t.express.run.id][0]+' at '+stop.name+'.';
  if (t.express.run) return 'Resume your trip to '+stop.name+'.';
  if (ready) return 'Repair the track to '+stop.name+'.';
  const gap=plural(need-marks,'more checkpoint','more checkpoints');
  return stop.name+' opens at '+(fraction ? Math.round(fraction*100)+'% of your goal or ' : '')+gap+'.';
}

export function startTrip(t,m) {
  const r=t.express;
  if (r.run || !service(t,m).ready) return false;
  const random=rng(t.seed ^ Math.imul(r.count+5,0x27d4eb2d) ^ t.id.charCodeAt(0));
  const pool=candidates(r), prediction=predict(t.weights,features(m,r.count+1),[0,1,2]);
  const weights=pool.map(i=>.6+prediction[i%3]*3+(t.dream.active===i ? 1 : 0)+
    (r.recent.at(-1)?.choice===i%2 ? .5 : 0));
  let draw=random()*weights.reduce((a,b)=>a+b,0);
  const id=pool[weights.findIndex(v=>(draw-=v)<0)] ?? pool[0];
  r.run={id,board:newBoard(Math.floor(random()*2**32),boardSize(r.count)),arrived:false};
  return true;
}
export function depart(r) {
  if (!r.run || r.run.arrived || !trace(r.run.board).connected) return false;
  r.run.arrived=true;
  return true;
}
export function finishTrip(t,m,choice) {
  const r=t.express;
  if (!r.run?.arrived || !valid(choice,2)) return null;
  const entry={id:r.run.id,choice};
  if (r.count<count) r.first.push(copy(entry));
  if (r.count===0) r.guest=entry.id;
  if (r.count%count===0) r.recent=[];
  r.recent.push(entry);
  r.count++;
  if (r.count===count) r.next=Math.min(checkpoints(t,m),14)+2;
  else if (r.count>count) r.next+=2;
  r.run=null;
  return entry;
}
export function setPassenger(r,id) {
  if (id!==null && !r.first.some(e=>e.id===id)) return false;
  r.guest=id;
  return true;
}

export function chapter(t,number) {
  const index=number%count, s=STOPS[index], first=number<count;
  const prev=index>0 && first ? STOPS[index-1].paths[t.express.first[index-1].choice][2] : '';
  const fill=str=>str.replaceAll('#',friendName(t)).replace('@',prev);
  return { text:fill(first?s.text:s.encore), paths:(first?s.paths:s.returns).map(([q,a])=>[fill(q),fill(a)]) };
}

export function dayKey(timestamp) {
  const d=new Date(timestamp);
  return [d.getFullYear(),p2(d.getMonth()+1),p2(d.getDate())].join('-');
}
export function parseDay(key) {
  if (typeof key!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year,month,day]=key.split('-').map(Number);
  const ms=new Date(year,month-1,day).getTime();
  return dayKey(ms)===key ? ms : null;
}
export const dateLabel = ms => dlong(ms)+' '+new Date(ms).getFullYear();
export function setDate(r,key,today) {
  const ms=parseDay(key);
  if (key!=='' && (ms===null || ms<today)) return false;
  r.date=key;
  return true;
}

// Work in minor units to avoid displaying a zero goal gap near the finish.
export function money(inr,currency,roundUp=true) {
  const cur=RATE[currency]?currency:'INR';
  const minor=inr*100/RATE[cur];
  const amount=(roundUp ? Math.ceil(minor-1e-7) : Math.round(minor))/100 || 0;
  return SYM[cur]+amount.toLocaleString(cur==='INR'?'en-IN':'en-US',{maximumFractionDigits:2});
}
export function plan(S,m,key=S.trail.express.date) {
  const due=parseDay(key), remaining=Math.max(0, Math.round((S.goal.target-m.reserve)*100)/100);
  const days=due===null ? null : daysBetween(m.t0,due)+1;
  const weeks=days>0 ? Math.ceil(days/7) : 0;
  let line='Choose a date to see a weekly savings target.';
  if (!remaining) line='Goal reached. All first-season tickets are unlocked.';
  else if (due!==null && days<1) line='Your date has passed. Pick a new date whenever you like.';
  else if (weeks) line=money(remaining/weeks,S.currency)+' per week for '+plural(weeks,'week')+' from today.';
  return {due,remaining,days,weeks,line};
}
