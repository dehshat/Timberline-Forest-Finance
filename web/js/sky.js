// The Fifth Light. One chart at the first checkpoint and every two after.
// A day of care and a keepsake hunt can also open a chart. No ledger writes.
import { rng, sod, plural } from './util.js';
import { checkpoints } from './villages.js';
import { friendName, todayCare } from './companion.js';
import { predict, features } from './ai/routes.js';
import { chartCount, complete, restoreChart } from './constellations.js';

export const GUARDIANS = [
  {
    name:'Lumen', kind:'River stag', sign:'Ripples spread over a dry riverbed. There is a pair of antlers in the reflection.',
    place:'Willow Ferry', object:'a drop of the old river',
    question:'A river flows between Lumen’s antlers. A paper ferry circles one tine. “The ferryman left a seat for a missing star. Will you show it the way?”',
    paths:[
      ['Fold a sail from your map','The paper catches a breeze. At the far bank, Mara waves to a passenger no bigger than a firefly.','a paper sail'],
      ['Set the ferry on the water','Lumen bows. The river runs down to your feet, carrying the boat and a new star for the landing.','a silver wake'],
    ],
    visit:'A flicker between the pines. Lumen has left a river stone on your map.',
  },
  {
    name:'Sona', kind:'Sunbird', sign:'The wind is humming. In the east, a spark opens a pair of wings.',
    place:'Cider Mill', object:'a note of birdsong',
    question:'Sona shakes the last ember of summer from a wing. “Elio asked me to keep this warm. But the orchard needs it before dawn.”',
    paths:[
      ['Tuck the ember in a seed','A tiny tree grows in the palm of your hand. Three golden apples light the path to Elio’s mill.','a glowing apple'],
      ['Give the wind a melody','Sona sings the tune into the sails. The trees start to bloom one row at a time.','a summer song'],
    ],
    visit:'Sona whistles the first three notes of a tune. Your companion knows the rest.',
  },
  {
    name:'Vela', kind:'Sky ray', sign:'A wide shadow sails between the clouds. The lake rises a little with every turn.',
    place:'Blue Haven', object:'a piece of mirror',
    question:'Vela carries the reflection of a lighthouse on her back. “Someone on the other side has been flashing a question for years. Are we alone?”',
    paths:[
      ['Blink the answer with a mirror','A hundred small lights blink back. The reflection splits into a whole fleet of little boats.','a mirrored signal'],
      ['Send a ripple through the sky','Vela turns. The stars ripple in widening circles. On the other side of the water, someone laughs.','a ring of ripples'],
    ],
    visit:'Vela passes overhead. For one breath the trees look like a reef under a green sea.',
  },
  {
    name:'Nima', kind:'Moon lynx', sign:'Two pale eyes open above the ridge. A line of footprints climbs into the sky.',
    place:'Star Hill', object:'a claw of moonlight',
    question:'Nima is curled around a hole in the sky. “The fifth star slipped through here. I promised to keep a place for it.”',
    paths:[
      ['Sew a silver border','Nima draws a thread from the moon. You stitch a small door into the dark. There is a knock from inside.','a silver door'],
      ['Leave a light at the edge','A lantern floats into the dark. Something enormous blinks, and carefully nudges the lantern back.','a floating lantern'],
    ],
    visit:'Nima walks across your shadow. For the rest of the climb you have four ears.',
  },
  {
    name:'Aster', kind:'Aurora dragon', sign:'The four lights turn inward. Something vast is breathing on the other side of the stars.',
    place:'The fifth light', object:'a star that knows your name',
    question:'“I was the fifth light,” Aster whispers. “I came down to find out what made four stars choose your valley.” Your companion nudges your hand. What will you show Aster?',
    paths:[
      ['Show our first campsite','Aster curls around the little fire. “So this is what a star feels like from the outside.” A ribbon of light spills over the ridge.','a ribbon of dawn'],
      ['Introduce our friends','Four lights circle your camp. Aster makes room for one more. “Now I see. A sky is just a place to come back to.”','a circle of stars'],
    ],
    visit:'The aurora ripples. Aster has come back to see how your little fire is doing.',
  },
];

export const SKIES = [
  { name:'Dawn', intro:'Four lights went down to live in the valley. A fifth is trying to follow.' },
  { name:'Blossom', intro:'The orchard is in bloom. Each petal carries a message meant for the sky.' },
  { name:'Frost', intro:'One winter night the stars freeze over. Beneath the ice, old friends are stirring.' },
  { name:'Eclipse', intro:'A shadow has covered the sun. Follow the silver outlines to find the keepers of the dark.' },
];
export const kindOf = id => id % GUARDIANS.length;
export const aspectOf = id => Math.floor(id / GUARDIANS.length);
export const guardianName = id => SKIES[aspectOf(id)].name+' '+GUARDIANS[kindOf(id)].name;
const LIMIT = SKIES.length * GUARDIANS.length;
const validId = id => Number.isInteger(id) && id >= 0 && id < LIMIT;
const validChoice = n => n===0 || n===1;
const savedCount = n => Number.isSafeInteger(n) && n>0 && n<1e9 ? n : 0;
export const currentSky = s => Math.floor(s.count / 5) % SKIES.length;
export const inCycle = s => s.count % 5;
const record = item => ({id:item.id, choice:item.choice});

export function restoreSky(data) {
  const earned=[];
  for (const entry of Array.isArray(data?.earned)?data.earned.slice(0,LIMIT):[]) {
    if (!validId(entry?.id) || !validChoice(entry.choice) || earned.some(e=>e.id===entry.id)) break;
    if (aspectOf(entry.id)!==Math.floor(earned.length/5) || (kindOf(entry.id)===4)!==(earned.length%5===4)) break;
    earned.push(record(entry));
  }
  const count = earned.length===LIMIT ? Math.max(LIMIT,savedCount(data?.count)) : earned.length;
  const recent = Array.isArray(data?.recent) ? data.recent.slice(-5).filter(e=>
    validId(e?.id) && validChoice(e.choice) && earned.some(a=>a.id===e.id)).map(record) : [];
  const sky = {
    earned, count, recent:count<=LIMIT ? earned.slice(-5).map(record) : recent,
    active:earned.some(a=>a.id===data?.active) ? data.active : null,
    bonus:savedCount(data?.bonus),
    claimed:Number.isSafeInteger(data?.claimed) && data.claimed>0 && data.claimed<8640000000000000 ? data.claimed : 0,
    run:null,
  };
  const r=data?.run, chart=restoreChart(r);
  if (chart && candidates(sky).includes(r.id)) sky.run={...chart,id:r.id};
  return sky;
}

export function campTask(t,m) {
  const f=t.friend, day=m.t0;
  const care=todayCare(f, day).length>0;
  const find=f.searches.some(ts=>sod(ts)===day);
  const claimed=sod(t.sky.claimed)>=day;
  return {care,find,claimed,ready:!claimed && care && find && checkpoints(t,m)>0};
}

export function claimCamp(t,m) {
  if (!campTask(t,m).ready) return false;
  t.sky.bonus++;
  t.sky.claimed=m.now;
  return true;
}

export function skyProgress(t,m) {
  const s=t.sky, marks=checkpoints(t,m);
  const total=Math.ceil(marks/2)+s.bonus;
  const ready=Math.max(0,total-s.count);
  const next=2*(Math.max(total,s.count)-s.bonus)+1;
  return {marks,ready,next,started:!!s.run};
}

export function skyHint(t,m) {
  const s=t.sky, p=skyProgress(t,m);
  if (s.run) return complete(s.run)?'Answer '+GUARDIANS[kindOf(s.run.id)].name+'’s question.':'Finish your constellation.';
  if (!p.marks && !p.ready) return 'Log your first entry to reveal a star chart.';
  if (p.ready) return plural(p.ready,'chart')+' ready. Trace the stars.';
  if (campTask(t,m).ready) return 'Collect a bonus chart from camp.';
  return `Next chart at ${p.next} checkpoints. You have ${p.marks}.`;
}

function candidates(s) {
  const offset=currentSky(s)*5;
  if (inCycle(s)===4) return [offset+4];
  const used=inCycle(s) ? s.recent.slice(-inCycle(s)) : [];
  return [0,1,2,3].map(i=>i+offset).filter(id=>!used.some(e=>e.id===id));
}

// The local route model weights the draw. One encounter per species each
// season. A chart's identity is fixed before the first star is traced.
export function beginChart(t,m) {
  const s=t.sky;
  if (s.run || !skyProgress(t,m).ready) return false;
  const r=rng(t.seed ^ Math.imul(s.count+1,0x45d9f3b) ^ t.id.charCodeAt(0));
  const probabilities=predict(t.weights,features(m,t.count+1),[0,1,2]);
  const pool=candidates(s);
  const weights=pool.map(id=>{
    const k=kindOf(id);
    const village=t.road.towns[k];
    const closeness=village ? village.choices.length/4 : 0;
    const memory=s.recent.at(-1)?.choice;
    return .35 + probabilities[k%3]*2.5 + closeness + (memory === k%2 ? .45 : 0);
  });
  let roll=r()*weights.reduce((a,b)=>a+b,0);
  const id=pool[weights.findIndex(w=>(roll-=w)<0)] ?? pool[0];
  const shape=s.count<2 ? s.count : inCycle(s)===4 ? 9 : 2+Math.floor(r()*(chartCount-3));
  s.run={id,shape,mirror:Math.floor(r()*4),path:[0]};
  return true;
}

export function finishChart(t,choice) {
  const s=t.sky;
  if (!s.run || !complete(s.run) || !validChoice(choice)) return null;
  const entry={id:s.run.id,choice};
  if (!s.earned.some(e=>e.id===entry.id)) s.earned.push(entry);
  s.recent=[...s.recent.slice(-4),entry];
  s.count++;
  s.run=null;
  if (s.count===1) s.active=entry.id;
  return entry;
}

export function setGuardian(t,id) {
  if (id!==null && !t.sky.earned.some(e=>e.id===id)) return false;
  t.sky.active=id;
  return true;
}

// The four villagers' mysteries lead to a different fifth scene in each sky.
const visits = [
  null, [
    ['An orchard floats downstream, every root tied with a bow. “Mara asked for a garden. Where will we set it down?”',
      ['Plant it on the old ferry','The ferry takes root in the middle of the crossing. Each spring Mara rows a little farther out to pick the fruit.','a ferry blossom'],
      ['Let the trees choose','The roots stretch to touch both banks. Children race across the first bridge in the valley that grows its own apples.','a twig from the bridge']],
    ['Elio’s flour is turning pink. A single blossom is caught in the mill. “Can you get it down before the wheel turns?”',
      ['Whistle to the wind','The wind holds its breath. You catch the flower just in time to see a tiny miller step out and dust off his hat.','a tiny hat'],
      ['Turn the wheel by hand','Every turn shakes out a cloud of petals. Elio leans out of the window, pink from head to toe.','a handful of pink flour']],
    ['A bed of sea flowers has opened on the ceiling of the lighthouse. “Zoya can’t sleep. They sing whenever the lamp turns.”',
      ['Teach them a lullaby','By the third verse Zoya is asleep. Vela carries the last note out to sea.','a lullaby'],
      ['Give them a stage','You float a little raft out to the harbour. The flowers put on a concert for a very solemn audience of seals.','a shell ticket']],
    ['Somebody has planted a row of paw prints. “I thought they’d grow into more feet,” says Nima. “I could use a few.”',
      ['Water the prints','Four enormous footprints bloom beside the tiny ones. Aster must have been here while you were sleeping.','a dragon print'],
      ['Follow the empty row','The row goes right up to Tenzin’s door. Inside is a basket of four very small knitted boots.','a knitted boot']],
  ], [
    ['The river has frozen halfway through a wave. A shoal of silver fish is suspended over the ferry. “They need a little time.”',
      ['Wind the ferry clock','As the hands turn, the wave settles gently. One fish circles back to return a minute you lost last winter.','a spare minute'],
      ['Breathe on the ice','The fish swim through the clear patch. The last one leaves a perfect drawing of the river in the frost.','a frost map']],
    ['Snow has covered every blade of the mill. “Somewhere under that white hill is Elio’s favourite song.”',
      ['Hum the bass line','The packed snow vibrates. A tune comes tumbling down the slope with Elio laughing right behind it.','a low note'],
      ['Tap the frozen sails','Four notes ring out like glass. Sona catches one in a feather before it can break.','a ringing feather']],
    ['The beacon is shining straight down into the frozen lake. “It’s the only light the minnows have. How do we guide the boats?”',
      ['Make a mirror of snow','You smooth the snow until it catches the light. A white road appears between the islands.','a snow mirror'],
      ['Fly with the beacon','Vela carries the reflection up. A boat replies with a flash from a polished mug.','a tiny reflection']],
    ['A snowdrift has swallowed the steps to Star Hill. Only the sound of the observatory clock comes through.',
      ['Build a spiral stair','Nima bounds ahead, testing each stair with a paw. At the top Tenzin has put out two cups and a saucer.','a spiral of snow'],
      ['Dig towards the ticking','You break into a room filled with clocks, all keeping different winters. One is set to the day you first met.','a winter clock']],
  ], [
    ['In the midday dark, two ferries arrive at once. One carries the shadows of everyone on the other.',
      ['Tie the boats together','Mara calls the roll. Every passenger answers twice, except you. Your shadow is still rowing the boat.','a shadow oar'],
      ['Light a candle between them','For a moment you see the faces of the people who built the landing. One winks at you.','a little candle']],
    ['The mill’s shadow keeps turning long after the sails have stopped. “What could it be grinding?”',
      ['Catch what falls','It feels like flour and tastes of blackberries. Elio bakes a night loaf full of tiny stars.','a starry crumb'],
      ['Climb inside the shadow','The wheel is turning a miniature sky. Sona nudges a brass sun back into its groove.','a brass sun']],
    ['The harbour is full of stars instead of boats. “If we sail out now, where will we land?”',
      ['Aim for the brightest star','You land on Zoya’s windowsill, small enough to stand in a teacup. Vela laughs so hard the spell breaks.','a teacup star'],
      ['Follow the dark channel','A long line of boats follows you home. Each leaves a silver wake shaped like its name.','a silver signature']],
    ['The moon is missing from Tenzin’s telescope. A long silver tail is sticking out of the eyepiece.',
      ['Ask Nima to pounce','The tail twitches. Out rolls the moon, followed by a very surprised lynx.','a moon whisker'],
      ['Offer a quiet place to hide','The moon curls up by the stove for a minute. Tenzin carefully writes “tea break” in his log.','a page of the log']],
  ],
];


const returns = [
  null,
  ['Petals drift out of the sky, each folded around a tiny letter. “I can send one to the valley as it was, or as it will be. Who should read it?”',
    ['Write to our younger selves','The letter lands beside two sets of brand-new footprints. You remember finding that very petal on your first morning.','a familiar petal'],
    ['Write to our future friends','A reply buds on the nearest branch. “We kept your camp just as you left it.” You recognise the handwriting.','a folded letter']],
  ['The lake is ice from shore to shore. A small campfire is still burning underneath. “A traveller is waiting down there. How do we reach them?”',
    ['Knock on the ice','Two knocks answer. You teach each other a rhythm until the ice hums itself apart. A stranger steps out smiling.','a winter rhythm'],
    ['Share our lantern','The ice turns clear. A hand reaches up to light its wick from yours, then draws a new path in the snow.','a clear lantern']],
  ['For a moment the sun is a black coin. A bright thread hangs from its rim. “We could pull the morning back, or see what only comes out in the dark.”',
    ['Bring back the morning','Your hands glow as the thread unwinds. The first ray lands on your camp, as gently as a paw.','a sun thread'],
    ['Stay in the dark','In the silence a whole meadow opens its eyes. Tiny lamps blink on and off in the grass long after the sun returns.','a meadow lamp']],
];

export function encounter(t,id) {
  const g=GUARDIANS[kindOf(id)], sky=aspectOf(id), partner=friendName(t);
  const echo=visits[sky]?.[kindOf(id)] ?? returns[sky];
  if (!echo) return {question:g.question,paths:g.paths};
  return {question:`${g.name} brings ${g.object} to ${partner}. ${echo[0]}`,paths:echo.slice(1)};
}

export function skyLead(t) {
  const s=t.sky, prev=s.recent.at(-1);
  if (!prev || inCycle(s)===0) return SKIES[currentSky(s)].intro;
  const token=encounter(t,prev.id).paths[prev.choice][2];
  const place=s.run ? GUARDIANS[kindOf(s.run.id)].place : 'a new light';
  return `${GUARDIANS[kindOf(prev.id)].name} left you ${token}. Tonight it points to ${place==='The fifth light'?'the fifth light':place}.`;
}
