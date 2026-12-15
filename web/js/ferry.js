// The Star Ferry. Only the crossing in progress, first postcards and
// current circuit are persisted. No transaction or goal is changed here.
import { rng, sod, toINR } from './util.js';
import { visitor, VISITORS } from './wishes.js';
import { features, predict } from './ai/routes.js';
import { money } from './express.js';

export const ISLANDS=[
  ['Kelp Cove','Ollie','otter','A pocket watch is ticking inside a clam. Ollie has been waiting all afternoon for it to yawn.',
    ['Tick back','The shell giggles open. A little brass hand points to the next island.','a brass hand'],
    ['Tell a bedtime story','The clam falls asleep halfway through. Ollie slips a tiny pillow under it.','a shell pillow']],
  ['Snowcap','Bean','penguin','Bean has built a snowman for every sailor who never came home. One still needs a heart.',
    ['Lend a warm mitten','The snowman waves. Bean takes its other hand and teaches it to waddle.','a spare mitten'],
    ['Sing into the snow','A heartbeat keeps time with the tune. Bean presses a snowflake into your palm.','a singing snowflake']],
  ['Lily Steps','Fig','tree frog','Fig points at the moon in the pond. “That one fell in yesterday. How do we get it out?”',
    ['Lift it in a spoon','Fig tips the spoon skyward. A new crescent settles beside the old one.','a silver spoon'],
    ['Make a ripple','The moon scatters into a hundred tiny lights. Fig names every single one.','a bottle of moonlight']],
  ['Coral Bells','Peach','axolotl','A bell has grown inside the reef. Peach can hear a small voice asking to be let out.',
    ['Tap the bell twice','A little echo slips out and follows Peach home, repeating every third word.','a pocket echo'],
    ['Blow a bubble','The voice floats up in a bubble and bursts into laughter at the surface.','a laughing pearl']],
  ['Cloudbank','Blue','whale calf','Blue has hiccups. Each one puts a rain cloud over a different house in the village.',
    ['Count the stars together','By star nine, Blue is fast asleep. A single soft cloud stays to keep watch.','a tuft of cloud'],
    ['Make a silly face','Blue laughs so hard that all the clouds turn into rainbows. The village cheers.','a rainbow ribbon']],
  ['Sundial Bay','Miso','sea turtle','Miso carries a garden on her shell. One sunflower keeps turning towards the dark.',
    ['Follow the flower','Its shadow draws a map on the sand. Miso copies it before the tide turns.','a map on a leaf'],
    ['Plant a second seed','The new shoot turns to face the first. They lean together for the night.','a sunflower seed']],
];

const revisits=[
  ['Ollie is opening a library for clams. Everyone is too shy to ask for a book.',
    ['Read to the whole beach','One by one, the shells open. Ollie lends you the very first library card.','a library card'],
    ['Make a secret book chute','A shell slides down the chute with a note inside. “One more chapter, please.”','a folded note']],
  ['Bean’s snowmen want to see the summer fireworks. They might melt before the show.',
    ['Put on a winter show','You shake stardust onto the ice. Bean skates through a fountain of sparks.','a jar of stardust'],
    ['Send them a reflection','Bean holds up a mirror. Pink and gold flowers burst across the snow.','a little mirror']],
  ['Fig is teaching tadpoles to jump. Today they invented a sport that needs no legs.',
    ['Join the bubble race','You lose to the smallest tadpole by a whisker. Fig gives you a medal anyway.','a lily medal'],
    ['Referee the final','Three tails cross together. Fig cuts the prize cake into equal pieces.','a slice of cake']],
  ['Peach has collected a hundred sounds in shells. One contains the sound of your first day in the forest.',
    ['Listen closely','Three knocks, then a laugh. Your captain has been with you since the beginning.','a seed-shaped shell'],
    ['Add a new sound','Peach seals the sound of your boat approaching the dock inside a conch.','a pink conch']],
  ['Blue has grown too big for the nursery pool. Tonight is the first night in the open sea.',
    ['Float beside Blue','Your boat rocks with each breath until dawn. A little fin holds the rope.','a length of rope'],
    ['Draw a path home','You tie lanterns to the buoys. Blue swims out to the last light and back.','a wick of gold']],
  ['Miso’s garden is in bloom. A bee on the far shore is too tired to fly home.',
    ['Build a floating garden','Miso plants flowers on a raft. The bee falls asleep halfway across.','a petal blanket'],
    ['Offer a ride','The bee takes the wheel. Your ferry draws perfect circles until sunset.','a drop of honey']],
];

// A saved card always opens the first story. Later circuits alternate the two sets.
export function island(id,n=0) {
  const original=ISLANDS[id];
  return Math.floor(n/6)%2 ? [...original.slice(0,3),...revisits[id]] : original;
}
export function souvenir(f) {
  const card=f.round.at(-1);
  return card ? island(card[0],f.n-1)[4+card[1]][2] : null;
}

const clues=[
  'A star is missing from the lighthouse. Inside the first buoy you find a drawing of your boat.',
  'The drawing has changed. A dotted line now leads underneath the lake.',
  'Through the water you see a second lighthouse. Someone below is waving.',
  'A message rises in a bottle. “We borrowed your star. Our little ones were afraid of the dark.”',
  'A tiny keeper appears in a diving bell. “Can you make one light reach both shores?”',
  'The six island lanterns have formed a ring. Your captain tilts the mirror between them.',
];
const returns=[
  'It’s lantern night. Your old friend has saved you a place on the pier.',
  'A paper boat races you to shore. Inside is an invitation in familiar handwriting.',
  'The underwater lighthouse blinks twice. An old friend is waiting at the water’s edge.',
  'Your captain recognises a whistle through the mist. Someone remembers your last visit.',
];
export const captain=t=>VISITORS[visitor(t.friend.leaves)]?.[0];
const validId=id=>Number.isInteger(id) && id>=0 && id<ISLANDS.length;
const validCard=c=>Array.isArray(c) && c.length===2 && validId(c[0]) && [0,1].includes(c[1]);
const validGoal=n=>Number.isSafeInteger(n) && n>0 && n<=1e12;
const unique=cards=>new Set(cards.map(c=>c[0])).size===cards.length;

export function restoreFerry(f) {
  if(!f || !Number.isSafeInteger(f.n) || f.n<0 || !validGoal(f.goal) ||
    !Number.isSafeInteger(f.since) || f.since<0 || f.since>=8640000000000000 ||
    !Array.isArray(f.first) || f.first.length!==Math.min(f.n,6) || !f.first.every(validCard) || !unique(f.first) ||
    !Array.isArray(f.round) || f.round.length!==(f.n?1+(f.n-1)%6:0) || !f.round.every(validCard) || !unique(f.round)) return null;
  const copy=cards=>cards.map(c=>c.slice());
  const first=copy(f.first), round=f.n<=6?copy(first):copy(f.round);
  const pin=first.some(c=>c[0]===f.pin)?f.pin:null;
  const r=f.run;
  const run=r && validId(r.id) && (round.length===6 || !round.some(c=>c[0]===r.id)) &&
    Number.isInteger(r.mask) && r.mask>=0 && r.mask<=LIT ? {id:r.id,mask:r.mask}:null;
  return {n:f.n,goal:f.goal,since:f.since,first,round,pin,run};
}

export function crossing(S,m) {
  const f=S.trail?.ferry;
  const open=!!S.trail && !!captain(S.trail);
  if(!open || !f?.n || f.run) return {ready:open,open};
  // Amounts in integer paise. A corrected or deleted entry only affects
  // the next unstarted trip. Yesterday's completed day cannot count twice.
  const saved=S.txns.reduce((v,t)=>t.type==='saving' && t.ts>f.since && t.ts<=m.now?
    v+Math.round(t.amount*100):v,0);
  const day=m.plantings.some(p=>p.kind==='day' && p.day>=sod(f.since) && p.ts>f.since);
  return {open,ready:day || saved>=f.goal,day,saved,remaining:Math.max(0,f.goal-saved)};
}
export function ferryHint(S,m) {
  const p=crossing(S,m),f=S.trail?.ferry;
  if(!p.open) return 'Grow seven Wishing Tree leaves to meet your captain. Log your first entry, then visit on seven days.';
  if(f?.run) return f.run.mask===LIT?'Meet your island friend':'Resume the lantern puzzle';
  if(p.ready) return f?.n?'Your next crossing is ready':'First crossing with '+captain(S.trail)+' · Free';
  return 'Save '+money(p.remaining/100,S.currency)+' more or finish a day under budget';
}
export function setFerryGoal(S,input) {
  const f=S.trail?.ferry,raw=String(input).trim();
  if(!f?.n || f.run || !/^\d{1,10}(\.\d{1,2})?$/.test(raw)) return false;
  const cents=Math.round(toINR(Number(raw),S.currency)*100);
  if(!validGoal(cents)) return false;
  f.goal=cents;
  return true;
}

// Tapping flips the central cell and its orthogonal neighbours. On a 3x3
// square each possible pattern has a unique set of taps that solves it.
export const LIT=511;
const cross=[11,23,38,89,186,308,200,464,416];
const answers=new Map();
for(let taps=0;taps<=LIT;taps++){
  let mask=LIT;
  const moves=[];
  for(let i=0;i<9;i++) if(taps & (1<<i)){mask^=cross[i];moves.push(i);}
  answers.set(mask,moves);
}
export const nextLight=mask=>answers.get(mask)?.[0];
export function light(run,i) {
  if(!run || run.mask===LIT || !Number.isInteger(i) || i<0 || i>8) return false;
  run.mask^=cross[i];
  return true;
}
export function lanterns(seed,n) {
  const r=rng(seed ^ Math.imul(n+1,7919));
  const steps=Math.min(2+Math.floor(n/2),5);
  const options=Array.from(answers).filter(([,moves])=>moves.length===steps);
  return options[Math.floor(r()*options.length)][0];
}
export function embark(S,m) {
  const t=S.trail;
  if(!crossing(S,m).ready || t.ferry?.run) return false;
  const f=t.ferry??={n:0,goal:Math.round(toINR(S.currency==='INR'?100:2,S.currency)*100),
    since:0,first:[],round:[],pin:null,run:null};
  const prev=f.round.at(-1);
  const options=ISLANDS.map((_,i)=>i).filter(i=>f.round.length===6 ? i!==prev[0] : !f.round.some(c=>c[0]===i));
  const bud=visitor(t.friend.leaves);
  const odds=predict(t.weights,features(m,f.n),[0,1,2]);
  const random=rng(t.seed ^ Math.imul(f.n+1,19571) ^ (bud<<24) ^ (prev?.[1]||0));
  const score=i=>odds[i%3]+.15+(i%3===bud ? .2 : 0);
  let draw=random()*options.reduce((a,k)=>a+score(k),0);
  const id=options.find(k=>(draw-=score(k))<0)??options[0];
  f.run={id,mask:lanterns(t.seed,f.n)};
  return true;
}
export function meeting(t) {
  const f=t.ferry;
  if(f?.run?.mask!==LIT) return null;
  const gift=souvenir(f);
  const line=clues[f.n] || returns[(f.n+Math.floor(f.n/6))%returns.length];
  return {id:f.run.id, line, gift};
}
export function collect(t,choice,now) {
  const f=t.ferry;
  if(!meeting(t) || ![0,1].includes(choice) || !Number.isSafeInteger(now) || now<f.since) return false;
  const card=[f.run.id,choice];
  if(f.n<6) f.first.push(card);
  if(f.round.length===6) f.round=[];
  f.round.push(card);
  f.since=now;
  f.n++;
  f.pin??=card[0];
  f.run=null;
  return true;
}
export function pin(t,id) {
  if(!t.ferry?.first.some(c=>c[0]===id)) return false;
  t.ferry.pin=id;
  return true;
}
