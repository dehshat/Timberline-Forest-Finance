// Echo Trail. A three-class online softmax model learns route preferences from
// the two or three alternatives shown at each fork. 18 coefficients and recent choices stay local.
// Inference tilts the encounter draw, never the requirements for earning a page.
import { restoreGarden } from '../garden.js';
import { restoreCabin } from '../cabin.js';
import { restoreFerry } from '../ferry.js';
import { restoreExpress } from '../express.js';
import { restoreDream } from '../dream.js';
import { restoreSky, GUARDIANS, kindOf } from '../sky.js';
import { restoreRoad, FRIENDS } from '../villages.js';
import { predict, features } from './routes.js';
import { clamp, rng } from '../util.js';

import { STARTERS, friendName, bond, FINDS, restoreFriend, stage } from '../companion.js';
export { STARTERS, bond };

export const PATHS = ['Follow the tracks', 'Make camp', 'Answer the signal'];
export function newTrail(id, seed = Math.floor(Math.random() * 4294967296)) {
  if (!Object.hasOwn(STARTERS, id)) return null;
  return { id, seed, count: 0, pages: [], sky: restoreSky(), dream: restoreDream(), express: restoreExpress(), road: restoreRoad(), friend: restoreFriend(), guests: [], camp: null, weights: Array(18).fill(0) };
}

export function restoreTrail(t) {
  if (!t || !Number.isInteger(t.seed) || !Number.isSafeInteger(t.count) || t.count < 0 ||
      !Array.isArray(t.pages) || !Array.isArray(t.weights) || t.weights.length !== 18 ||
      !t.weights.every(Number.isFinite)) return null;
  if (typeof t.id !== 'string') return null;
  const trail = newTrail(t.id, t.seed);
  if (!trail) return null;
  const pages = t.pages.slice(0, 40);
  if (pages.length !== Math.min(40, t.count) || !pages.every((p, i) =>
    p && p.n === t.count - i && typeof p.name === 'string' && typeof p.text === 'string' &&
    typeof p.title === 'string' && typeof p.kind === 'string' && typeof p.mood === 'string' &&
    Number.isInteger(p.style) && p.style >= 0 && p.style < 6 &&
    (p.animal === null || ANIMALS.includes(p.animal)) &&
    Array.isArray(p.options) && [2, 3].includes(p.options.length) && p.options.every(o => Number.isInteger(o) && PATHS[o]) &&
    (p.options.includes(p.choice) || (i === 0 && p.choice === null)) &&
    Array.isArray(p.x) && p.x.length === 6 && p.x.every(v => Number.isFinite(v) && v >= 0 && v <= 1))) return null;
  const guests = Array.isArray(t.guests) ? t.guests.slice(0, 12).filter(g =>
    g && typeof g.name === 'string' && Number.isInteger(g.style) && g.style >= 0 && g.style < 6 &&
    (g.animal === null || g.animal === ANIMALS[g.style]) &&
    g.kind === (g.animal ? KINDS : ROLES)[g.style]) : [];
  const camp = Number.isInteger(t.camp) && guests[t.camp] ? t.camp : null;
  const friend=restoreFriend(t.friend);
  const ferry=friend.leaves?.length===7 && restoreFerry(t.ferry);
  const garden=restoreGarden(t.garden);
  if(garden) trail.garden=garden;
  if(t.cabin && typeof t.cabin==='object') trail.cabin=restoreCabin({friend,ferry,garden},t.cabin);
  return { ...trail, ...(ferry?{ferry}:{}), sky: restoreSky(t.sky), dream: restoreDream(t.dream), express: restoreExpress(t.express), road: restoreRoad(t.road), friend, count: t.count, pages, guests, camp, weights: t.weights.map(w => clamp(w, -3, 3)) };
}

export function choosePath(t, option) {
  const page = t.pages[0];
  if (!page || page.choice !== null || !page.options.includes(option)) return false;
  const { x, options } = page;
  const probabilities = predict(t.weights, x, options);
  options.forEach((k, j) => x.forEach((v, i) => {
    const index = k * x.length + i;
    const error = Number(k === option) - probabilities[j];
    t.weights[index] = clamp(t.weights[index] * 0.99 + 0.32 * error * v, -3, 3);
  }));
  page.choice = option;
  return true;
}

const ANIMALS = ['lynx', 'badger', 'puffin', 'raccoon', 'dormouse', 'boar'];
const KINDS = ['Tufted lynx', 'Honey badger', 'Atlantic puffin', 'Masked raccoon', 'Hazel dormouse', 'Wild boar'];
const ROLES = ['Trail cartographer', 'Seed keeper', 'Radio mechanic', 'Snow tracker', 'Camp cook', 'Bell maker'];
const NAMES = ['Tavi', 'Luma', 'Moss', 'Rook', 'Clover', 'Bram', 'Soot', 'Fern', 'Dot', 'Hazel', 'Ash', 'Skiff', 'Flint', 'Basil', 'Burr', 'Wisp'];
const PEOPLE = ['Anya', 'Ivo', 'Meera', 'Sol', 'Kavi', 'Ines', 'Sana', 'Theo', 'Niko', 'Noor', 'June', 'Kai', 'Leela', 'Rio', 'Uma', 'Bo'];
const PLACES = ['Copper Hollow', 'the Glass Ford', 'the North Cut', 'Juniper Pass', 'the Singing Steps', 'the drowned orchard', 'the old tramway', 'Hush Lake'];
const ARRIVAL = [
  ['The tracks end at', 'You follow a line of wet prints to', 'A split in the brush leads to'],
  ['You pitch your tent at', 'The kettle starts to sing at', 'You build a windbreak at'],
  ['A broken transmission leads to', 'A string of lights guides you to', 'You trace three low whistles to'],
];
const RESPONSES = {
  wary: ['keeps a few paces back. You wait until the trembling stops', 'won’t cross the open ground. You take the long way together', 'takes cover at the sound of thunder'],
  steady: ['waits for your nod before going ahead', 'matches your pace, step for step', 'stays beside you until the mist lifts'],
  close: ['guides you through a gap you would have missed', 'spots a shortcut and looks back with a grin', 'races ahead, then doubles back to show you the way'],
};
// Each case has a discovery, a witness, a reversal, and a resolution leading out.
// The first case pays off the broken bell in the prologue.
const CASES = [
  ['The buried bell',
    'A brass clapper hangs from @’s collar. The bell rings again. This time you feel it through your boots.',
    '“I took the tower bell down after the fire,” says @. “So why does the ground keep calling us?” A root curls around your wrist.',
    '@ scratches through the ash. Below lies a second tower, upside down, with a forest growing from its roof.',
    'You and @ fit the clapper into the buried bell. One note, and the roots carry a thousand seeds uphill. One seed has a tiny door.'],
  ['The missing hour',
    '@ carries a watch in its mouth. The hands spin back an hour every time you blink.',
    '@ holds up two portraits of you. “You came through here tomorrow. You asked me to keep you from coming back.”',
    '@ nudges a frozen stream. Under the ice your reflection is frantically pointing at the watch.',
    '@ sets the watch in the sun. The ice melts, releasing an hour of lost birdsong. A voice underneath it whispers directions.'],
  ['The night ferry',
    '@ stands in a paper boat. A ticket in the bow says “Two passengers, one shadow.”',
    '“Count your shadows,” @ warns. You have three. One is already boarding the ferry.',
    '@ pulls at the mooring. Your extra shadow waves from the far bank with the hands of a child.',
    '@ folds a second boat. The child sails home and sends you a paper star with a trail pricked through it.'],
  ['The star orchard',
    '@ rolls a warm, glowing fruit to your feet. Above you, one star goes out.',
    '“They fall when someone forgets a name,” says @. Your companion’s name is fading from your notebook.',
    '@ digs up a nest of fallen stars. Each beats like a tiny heart when you say a name from your travels.',
    'You and @ sing the names back into the sky. A new constellation draws a path over the ridge.'],
  ['Dead air',
    '@ is guarding a radio with no batteries. Your own voice comes through, asking you to turn around.',
    '@ plays the message backwards. A lullaby. “My sister sang that on her last patrol.”',
    '@ uncovers a coil of copper wire. It runs all the way into a tree that hums the last few notes.',
    '@ hums back. A laugh crackles through, then a promise to meet at the next crossing. The dial spins on its own.'],
  ['A house on feet',
    '@ drops a tiny chimney in your palm. The footprints ahead are exactly the shape of a cabin.',
    '“It ran off in the fire,” says @, unfolding a floor plan. “I left the stove on.”',
    '@ leads you to a clearing. A trembling house is sheltering a whole grove of young trees under its eaves.',
    'You put the chimney back. @ opens the door to let the saplings out. On the table is a map still wet with ink.'],
  ['The snow library',
    '@ shakes snow from a book. Every page is a different winter in this valley.',
    '“We are missing the last snowfall,” says @. All the footprints in the book lead off the page.',
    '@ sneezes. A blizzard bursts out of your coat pocket. Inside it, a tiny figure is still shovelling a path.',
    '@ catches the storm between the covers. The figure tips a hat to you and keeps digging, straight into the next book.'],
];

const pick = (r, list) => list[Math.floor(r() * list.length)];
// After the authored cases, build new four-part mysteries. A stable case seed
// keeps the clue, place, missing object and resolution consistent across opens.
function expedition(t, arc) {
  const r = rng(t.seed ^ Math.imul(arc, 2654435761));
  const relic = pick(r, ['ivory compass', 'paper moon', 'salt clock', 'mirror key', 'silver flute', 'hollow pearl', 'glass acorn', 'frost lantern']);
  const place = pick(r, ['the windmill', 'the schoolhouse', 'a mountain spring', 'the rope bridge', 'the old observatory', 'a summer market', 'the last train']);
  const mark = pick(r, ['seven tiny stars', 'a feather in blue ink', 'two crossed twigs', 'a red handprint', 'a spiral of moths']);
  const clue = pick(r, ['repeats the last thing you said', 'becomes warm when you face east', 'casts a shadow in the shape of a door', 'ticks in time with your heart']);
  const danger = pick(r, ['the tide turns', 'the last candle dies', 'the peaks lose their snow', 'the sun comes up']);
  const lead = pick(r, ['A bell rings deep in a glacier.', 'A letter addressed to your companion drifts down.', 'Far away a second sky opens.', 'A tiny train pulls out of your pocket.']);
  return [
    `The ${relic}`,
    `@ brings you a parcel marked with ${mark}. Inside, a ${relic} ${clue}.`,
    `“That ${relic} is the last thing left of ${place},” says @. “We have until ${danger} to bring it back.”`,
    `@ finds ${mark} on the bark of a birch. Through a crack you can see ${place}, no bigger than your thumb. Someone inside is waving.`,
    `@ holds the bark apart. You slip the ${relic} through the gap. In a rush of wind, ${place} springs back to full size. ${lead}`,
  ];
}

function caseFor(t, arc) {
  if (arc === 0) return CASES[0];
  if (arc >= CASES.length) return expedition(t, arc);
  // Shuffle the other mysteries once per forest.
  const order = CASES.slice(1), r = rng(t.seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order[arc - 1];
}

export function nextTitle(t) { return caseFor(t, Math.floor(t.count / 4))[0]; }

export function discover(t, m) {
  const last = t.pages[0];
  if (last?.choice === null || t.count >= m.chapters) return null;
  const n = t.count + 1, r = rng(t.seed ^ Math.imul(n, 0x9e3779b1));
  const x = features(m, n), { mood } = bond(m, t.id);
  const route = last?.choice ?? Object.keys(STARTERS).indexOf(t.id);
  const probabilities = predict(t.weights, x, [0, 1, 2]);
  const wild = n % 2 === 1;
  // Sample without immediate repeats. Each route has two associated visitors.
  const pool = ROLES.map((_, i) => i).filter(i => i !== t.pages[1]?.style);
  const weight = i => 0.35 + 3 * probabilities[i % 3] + (i % 3 === route ? 1.8 : 0)
    + (i === (m.save7 ? 4 : m.streak ? 0 : 2) ? 0.8 : 0);
  let roll = r() * pool.reduce((s, i) => s + weight(i), 0);
  const style = pool.find(i => (roll -= weight(i)) <= 0) ?? pool[0];
  const kind = (wild ? KINDS : ROLES)[style];
  const known = t.guests.find(g => g.kind === kind);
  const reunion = known && (n <= 12 || r() < 0.45);
  const names = wild ? NAMES : PEOPLE;
  const available = names.filter(v => !t.guests.some(g => g.name === v) && !t.pages.slice(0, 8).some(p => p.name === v));
  const name = reunion ? known.name : pick(r, available);
  const story = caseFor(t, Math.floor(t.count / 4));
  const index = t.count % 4;
  const arrival = pick(r, ARRIVAL[route]) + ' ' + pick(r, PLACES) + '.';
  const reactions = RESPONSES[mood].filter(s => !last?.text.includes(s));
  const reaction = friendName(t) + ' ' + pick(r, reactions) + '.';
  const consequence = [
    'Your trail markers hold. You can lead the way back in the dark.',
    'At camp, you sew a patch for this case onto your pack.',
    'The signal carries. A distant voice reads your names back to you.',
  ][route];
  const scene = story[index + 1].replace('@', name);
  const hint = caseFor(t, Math.floor(t.count / 4) + 1)[0];
  const ending = mood === 'close' ? `${consequence} ${friendName(t)} finds a sealed envelope marked “${hint}”.`
    : mood === 'wary' ? 'The mist swallows the next trail marker. You spend the night side by side, keeping the fire alive.' : consequence;
  const item = t.friend.carry;
  const souvenir = item === null ? '' : [
    `${friendName(t)} stops at a fork. The ${FINDS[item][0].toLowerCase()} you found together is warm on the left path.`,
    `You set the ${FINDS[item][0].toLowerCase()} by the tent. Somebody has drawn its twin in the ash.`,
    `The ${FINDS[item][0].toLowerCase()} from camp hums in time with the signal.`,
  ][route];
  t.friend.carry = null;
  const walker = t.road.walker === null ? null : FRIENDS[t.road.towns[t.road.walker].friend];
  const aside = walker && n % 3 === 0 ? `${walker.name} ${walker.habit}.` : '';
  const watch = t.sky.active !== null && n % 4 === 0 ? GUARDIANS[kindOf(t.sky.active)].visit : '';
  const text = [arrival, reaction, aside, souvenir, scene, watch, index === 3 ? ending : ''].filter(Boolean).join(' ');
  const options = [0, 1, 2].filter(k => stage(t) >= 3 || k !== route);
  const page = { n, title: story[0], name, style, kind, reunion: !!reunion,
    animal: wild ? ANIMALS[style] : null, text, mood, options, choice: null, x };
  if (!known) t.guests.push({ name, style, kind, animal: page.animal });
  t.count = n;
  t.pages.unshift(page);
  t.pages.length = Math.min(40, t.pages.length);
  return page;
}

// Shared by the home panel, the journal and the Lookout.
export function trailHint(S, m) {
  const t = S.trail;
  if (!t) return 'Choose a companion to begin.';
  if (t.pages[0]?.choice === null) return 'Choose your route for the next encounter.';
  if (m.chapters > t.count) return `Meet ${t.count % 2 ? 'a traveller' : 'an animal'} in chapter ${t.count + 1}.`;
  const gap = t.count + 1 - m.chapters;
  if (gap > 1) return `Earn ${gap} more checkpoints after ledger changes.`;
  if (!S.txns.length) return 'Log your first entry to meet a wild visitor.';
  if (!m.savedToday) return 'Log any savings today or finish a directive.';
  if (m.safe < 0) return 'Claim a directive or save again tomorrow.';
  return 'Finish today under your line or claim a directive.';
}
