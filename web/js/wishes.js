import { friendName } from './companion.js';
import { toINR } from './util.js';

export const VISITORS = [
  ['Tuli','dormouse','Tuli curls up inside a walnut shell and leaves the other half for you.'],
  ['Clover','meadow rabbit','Clover ties a tiny bow around the gate. The ribbon leads all the way to your fire.'],
  ['Nori','bear cub','Nori brings two pillows of moss. One is very small. The other is exactly your size.'],
];
export const ELEMENTS = ['Sun','Breeze','Rain'];
const PAGES = [
  ['The hollow seed','While you wrote your first entry, # found a seed. Something inside knocked three times. What will coax it out?',
    ['Warm it in your hands','A gold shoot unfurls, holding a tiny sun.','the tiny sun'],
    ['Whistle into the shell','The seed whistles back. One green leaf folds itself into a flute.','the leaf flute'],
    ['Add a drop of water','A blue root draws a perfect circle in the dew. One drop floats up.','the floating drop']],
  ['The smallest post','At dawn, @ leads # to a letter no bigger than a thumbnail. “I am looking for my way home.” What will you send back?',
    ['A spark from camp','Your spark floats into a paper lantern. Footprints appear in its light.','the paper lantern'],
    ['A map on a feather','The feather spins twice, then draws a path in the ash.','the feather map'],
    ['A boat of bark','The little boat sets sail across a puddle that goes deeper than the sky.','the bark boat']],
  ['A bridge of sound','# follows @ to a creek. The bridge is gone, but the stones sing when you touch them. How will you cross?',
    ['Tap a bright rhythm','The stones rise like piano keys. The last one rings like a brass bell.','the brass bell'],
    ['Hum with the reeds','The reeds braid a swinging bridge and leave a green ribbon in your hand.','the green ribbon'],
    ['Listen to the current','The stream holds still for seven steps. A pearl rolls up to your boot.','the river pearl']],
  ['The night gardener','Someone has tucked @ under a blanket. # lifts a corner. Underneath is a garden of sleeping stars. What do you plant beside them?',
    ['A sunflower','It turns to face a single star. One warm petal falls into your pocket.','the golden petal'],
    ['A dandelion','A seed lands on your nose. It waits for you to make a wish.','the wishing seed'],
    ['A water lily','Its petals open around a small glass key. Inside the key it is raining.','the glass key']],
  ['A door in the sky','You raise @ above your head. A door swings open between two clouds. # peeks through. “There’s a bedroom, but it’s empty.” What would make it cosy?',
    ['A glowing nightlight','A sleepy voice calls, “Leave it on, please.” A lamp lights up in the valley.','the little lamp'],
    ['A wind chime','The chime plays a lullaby. Someone below hums the final note.','the silver chime'],
    ['A quilt of mist','The quilt curls around a small shape, then drifts down to the forest floor.','the mist quilt']],
  ['A trail of crumbs','Beside @ lies a trail of crumbs. # counts two sets of footprints going in and three coming out. Where does the third set go?',
    ['Towards the sunrise','A shadow on the ridge waves a red scarf at you.','the red scarf'],
    ['Through the long grass','The grass parts. A paper kite flutters just out of reach.','the paper kite'],
    ['Under the waterfall','A tiny paw presses a smooth blue stone into your hand.','the blue stone']],
  ['The seventh leaf','You and # bring @ back to the tree. The seed knocks again. This time you recognise the rhythm of your own footsteps. How will you answer?',
    ['Light the way','All seven leaves shine together.'],
    ['Sing a welcome','The leaves join in, one note at a time.'],
    ['Make a little pool','Seven reflections ripple into one.']],
];

export function progress(S) {
  const leaves=S.trail.friend.leaves || [];
  // Old visits count. A ledger correction never removes a choice already made.
  const days=S.txns.length || leaves.length ? new Set(S.visitDays).size : 0;
  const available=Math.min(7, Math.max(leaves.length, days));
  return {leaves,available,ready:leaves.length<available,complete:leaves.length===7};
}

export function visitor(leaves=[]) {
  if (leaves.length!==7) return null;
  const counts=ELEMENTS.map((_,i)=>leaves.filter(k=>k===i).length);
  // Your last choice among the most frequent elements decides a tie.
  return [...leaves].reverse().find(k=>counts[k]===Math.max(...counts));
}

export function chooseLeaf(S,number,choice) {
  const {leaves,ready}=progress(S);
  if (!ready || number!==leaves.length || ![0,1,2].includes(choice)) return false;
  S.trail.friend.leaves=[...leaves,choice];
  return true;
}

export function pageFor(t,i) {
  const leaves=t.friend.leaves || [];
  if (!Number.isInteger(i) || i<0 || i>leaves.length || i>=7) return null;
  const [title,story,...options]=PAGES[i];
  const token=i ? PAGES[i-1][2+leaves[i-1]][2] : '';
  const text=story.replace('@',token).replace('#',friendName(t));
  return {title,text,options};
}

export function trySpend(model,currency,input) {
  const raw=String(input).trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(raw) || Number(raw)<=0) return null;
  const amount=toINR(Number(raw),currency);
  const remaining=Math.round((model.safe-amount)*100)/100;
  return {amount,remaining,over:remaining<0};
}
