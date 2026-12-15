// Dream Hollow. Each set of six meetings writes a new lullaby. Progress is
// derived from the same checkpoints as the trail and never spends them.
import { rng, plural } from './util.js';
import { checkpoints } from './villages.js';
import { predict, features } from './ai/routes.js';
import { friendName } from './companion.js';

export const SPIRITS = [
  {
    name: 'Mochi', kind: 'Fern rabbit', sign: 'A pair of soft thumps. Two leaves poke through the shell.',
    question: 'Mochi hops into your pocket and offers you a seed. Inside it, something is singing. Where will you plant it?',
    choices: [
      ['By the old bell', 'A vine winds around the bell. When Mochi tugs the smallest leaf, the whole ridge hums.'],
      ['In my pocket', 'A flower opens over your heart. Mochi curls up inside it and sings in time with your pulse.'],
    ],
    again: 'Mochi has grown a garden of tiny bells. One rings every time somebody tells the truth.',
    replies: [['Tell it a secret', 'The bell keeps your secret. A warm, clear note slips out instead.'], ['Let Mochi try', '“I ate all the strawberries.” Six bells ring at once.']],
  },
  {
    name: 'Puff', kind: 'Cloud lamb', sign: 'A scrap of cloud catches on a twig. Someone inside the shell sneezes.',
    question: 'Puff shakes out a tiny rain cloud. “I can’t sleep until I know where the rain goes.” Which drop will you follow?',
    choices: [
      ['The one on my sleeve', 'It rolls down your arm. Puff catches it on a woolly ear and hears the sea.'],
      ['The one in the brook', 'You float a leaf downstream. The drop on its bow steers you to a cove of sleeping clouds.'],
    ],
    again: 'Puff is knitting a scarf out of fog. Both ends trail off into the sky.',
    replies: [['Pull the short end', 'A little cloud tumbles into your lap and bleats in harmony.'], ['Tie a bow', 'A perfect rainbow springs up between Puff’s ears.']],
  },
  {
    name: 'Ripple', kind: 'Peach axolotl', sign: 'Pink bubbles drift up from the nest. They pop in time with your footsteps.',
    question: 'Ripple catches a bubble. A girl inside is knocking on the glass from the bottom of a lake. “Can you hear me?”',
    choices: [
      ['Knock twice', 'Two knocks come back. The girl grins and taps out the first tune you ever learned.'],
      ['Whisper hello', 'A tiny “hello” reaches the shore. Ripple shows you how to blow a bubble big enough for a reply.'],
    ],
    again: 'A bubble arrives in the shape of an envelope. Inside is an invitation to an underwater dance.',
    replies: [['Take the first dance', 'Ripple steps on both your feet. You laugh so hard that you float up to the ceiling.'], ['Play the water glasses', 'A school of minnows spins silver circles around the dancers.']],
  },
  {
    name: 'Nori', kind: 'Honey cub', sign: 'You smell warm honey. A sticky paw print appears from the inside.',
    question: 'Nori unfolds a picnic cloth. There are three cups and four shadows. A small voice asks, “Is there room for me?”',
    choices: [
      ['Share my cup', 'The fourth shadow cups your hands. A spoon stirs by itself and chimes against the rim.'],
      ['Fold a cup from a leaf', 'The leaf fills with honey. Nori spots a smiling reflection with a familiar pair of eyes.'],
    ],
    again: 'Nori has baked a mooncake. A little bite is missing from exactly the same side as the moon.',
    replies: [['Offer another bite', 'A star licks the crumbs off your fingers. The sky fills with tiny, hopeful faces.'], ['Fill it with honey', 'The moon turns gold. Nori licks one sticky paw and looks extremely proud.']],
  },
  {
    name: 'Plum', kind: 'Velvet bat', sign: 'The egg rocks upside down. A squeak comes back as two squeaks.',
    question: 'Plum hangs from your thumb by two tiny feet. “I sent my echo out to play. It came back with a different voice.”',
    choices: [
      ['Call into the hollow', 'Your echo returns as a child’s laugh. Plum laughs too, and the whole hillside joins in.'],
      ['Listen with Plum', 'You hear a bed creak, a page turn, and a voice whisper the first line of a bedtime story.'],
    ],
    again: 'Plum is carrying a little jar of quiet. A thunderstorm is rattling the lid.',
    replies: [['Open it together', 'A thunderclap comes out as a hiccup. Plum gives it a sip of water.'], ['Rock the jar gently', 'The storm falls asleep. One last raindrop taps the glass.']],
  },
  {
    name: 'Tilly', kind: 'Snow owl', sign: 'A white feather floats down. Two round eyes blink in the frost.',
    question: 'Tilly has a key made of ice. A music box in the snow has two locks. The key will melt after one turn.',
    choices: [
      ['Open the lid', 'Tiny dancers spin inside. One has your boots, right down to the mud on the heels.'],
      ['Open the secret drawer', 'A folded score slips out. Tilly tilts it toward the moon and a note blossoms on the page.'],
    ],
    again: 'Tilly sets a clock on your knee. The hands have stopped at the very best minute of the day.',
    replies: [['Wind it gently', 'The clock skips forward one second. A dozen owlets clap their wings.'], ['Stay here a little longer', 'You tuck the minute into your coat. It ticks softly all the way home.']],
  },
];

export const SYMBOLS = ['Star', 'Flower', 'Acorn', 'Moon', 'Leaf', 'Berry'];
const SIX = SPIRITS.length;
const validId = n => Number.isInteger(n) && n >= 0 && n < SIX;
const choiceOK = n => n === 0 || n === 1;
const within = (n, limit) => Number.isInteger(n) && n >= 0 && n < limit;
const record = ({id, choice}) => ({id, choice});

// Save a deck seed, not an arbitrary list of cards. Every restored board
// therefore has exactly two cards for each symbol.
export function deck(run) {
  const random = rng(run.seed);
  const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const symbols = shuffle(SYMBOLS.map((_, i) => i)).slice(0, run.size);
  return shuffle([...symbols, ...symbols]);
}

export function board(seed, size = 3) {
  return { seed, size, matched: [], turned: [] };
}
export const solved = r => r.matched.length === r.size;

export function turnCard(r, index) {
  if (!within(index, r.size * 2) || solved(r)) return false;
  const cards = deck(r), symbol = cards[index];
  if (r.matched.includes(symbol)) return false;
  // A mismatch stays visible until the next tap. No timer or missed turns.
  if (r.turned.length === 2) r.turned = [];
  if (r.turned[0] === index) return false;
  r.turned.push(index);
  if (r.turned.length === 2 && cards[r.turned[0]] === symbol) {
    r.matched.push(symbol);
    r.turned = [];
  }
  return true;
}

export function hintPair(r) {
  const cards = deck(r);
  const symbol = r.turned.length === 1 ? cards[r.turned[0]] : cards.find(c => !r.matched.includes(c));
  return cards.flatMap((c,i) => c === symbol ? [i] : []);
}

function readSong(data) {
  const notes = [];
  if (Array.isArray(data)) for (const e of data.slice(0,SIX)) {
    if (!validId(e?.id) || !choiceOK(e.choice) || notes.some(v => v.id === e.id)) break;
    notes.push(record(e));
  }
  return notes;
}

function candidates(d) {
  const used = d.count % SIX ? d.song : [];
  const last = d.song.at(-1)?.id;
  return SPIRITS.map((_, i) => i).filter(i => !used.some(e => e.id === i) && i !== last);
}

const boardSize = count => [3, 3, 4, 4, 6, 6][count % SIX];
export function restoreDream(data) {
  const friends = readSong(data?.friends);
  const d = { friends, count: friends.length, song: friends.map(record), active: null, run: null };
  if (friends.some(e => e.id === data?.active)) d.active = data.active;
  if (friends.length === SIX && within(data.count, 1e9) && data.count > SIX) {
    const song = readSong(data.song);
    if (song.length === (data.count % SIX || SIX)) {
      d.song = song;
      d.count = data.count;
    }
  }
  const r = data?.run;
  if (!r || !candidates(d).includes(r.id) || !within(r.seed, 2**32)) return d;
  const run = { ...board(r.seed, boardSize(d.count)), id: r.id };
  const cards = deck(run);
  const matched = Array.isArray(r.matched) ? r.matched.slice(0,run.size) : [];
  run.matched = [...new Set(matched.filter(n => cards.includes(n)))];
  if (Array.isArray(r.turned)) {
    for (const i of r.turned.slice(0,2)) {
      if (within(i, cards.length) && !run.matched.includes(cards[i]) &&
          !run.turned.some(j => cards[j] === cards[i])) run.turned.push(i);
    }
  }
  d.run = run;
  return d;
}

export function dreamProgress(t, m) {
  const d = t.dream, marks = checkpoints(t, m), need = Math.max(1, d.count * 2);
  return { marks, need, ready: marks >= need || !!d.run, encore: d.count >= SIX };
}
export function dreamHint(t, m) {
  const { marks, need, ready, encore } = dreamProgress(t, m);
  if (t.dream.run && solved(t.dream.run)) return 'Choose how to help your dream friend.';
  if (ready) return 'Match the pairs to ' + (encore ? 'meet an old friend again.' : 'hatch a forest spirit.');
  if (!marks && need === 1) return 'Your first logged entry opens a dream. You can practise the pairs now.';
  return plural(need - marks, 'more checkpoint', 'more checkpoints') + ' until the next dream. A day with savings or a tracked day within budget earns one.';
}

export function beginDream(t, m) {
  const d = t.dream;
  if (d.run || !dreamProgress(t, m).ready) return false;
  const random = rng(t.seed ^ Math.imul(d.count + 1, 0x27d4eb2d) ^ t.id.charCodeAt(0));
  const prediction = predict(t.weights, features(m, d.count + 1), [0,1,2]);
  const pool = candidates(d);
  const weights = pool.map(i => 0.4 + 3 * prediction[i % 3] +
    (d.song.at(-1)?.choice === i % 2 ? 0.5 : 0) + (t.friend.finds.includes(i) ? 0.35 : 0));
  let draw = random() * weights.reduce((a,b) => a+b, 0);
  const id = pool[weights.findIndex(w => (draw -= w) < 0)] ?? pool[0];
  d.run = { ...board(Math.floor(random() * 2**32), boardSize(d.count)), id };
  return true;
}

export function finishDream(t, choice) {
  const d = t.dream;
  if (!d.run || !solved(d.run) || !choiceOK(choice)) return null;
  const e = { id: d.run.id, choice };
  if (d.count < SIX) d.friends.push(record(e));
  if (d.count === 0) d.active = e.id;
  if (d.count % SIX === 0) d.song = [];
  d.song.push(e);
  d.count++;
  d.run = null;
  return e;
}

export function invite(d, id) {
  if (id !== null && !d.friends.some(e => e.id === id)) return false;
  d.active = id;
  return true;
}

const mystery = [
  '# finds a music box under your blanket. Inside, an egg rocks to a tune with six missing notes.',
  'There’s a second egg in the box. The brass handle turns by itself when you hum the first note.',
  'A tiny house appears inside the lid. Light shines under its door.',
  'A pair of boots stands outside the little house. One has a scuff exactly like yours.',
  'The door opens a crack. Inside, a sleepy voice asks for the part of the song you always forget.',
  'The final egg is warm. Through the open door you see a child asleep beside a very familiar friend.',
];
const places = ['a garden under the lake', 'a treehouse on the moon', 'the roof of the last train', 'a boat made of leaves', 'a library of birdsong', 'a lantern in the snow'];
export function prologue(t) {
  const { count, song } = t.dream;
  if (count < SIX) return mystery[count].replace('#',friendName(t));
  const friend = SPIRITS[song.at(-1).id].name;
  const place = places[Math.floor(rng(t.seed ^ count)() * places.length)];
  return `${friend} has left a ticket for ${place}. ${friendName(t)} spots a paw print on the back. Whose dream is it this time?`;
}
export function ending(t) {
  return `You recognise the sleeping child. It’s you, on your first night in the valley. ${friendName(t)} was already there, saving you a place by the fire. The music box begins again.`;
}
export function coda(t) {
  const d = t.dream;
  if (d.count === SIX) return ending(t);
  if (d.count % SIX === 0) return 'A new song fills the box. A little paper boat sails out carrying the first clue to another dream.';
  return prologue(t);
}

// The first and last tones frame the six notes chosen by the player.
const notes = [[523, 659], [587, 784], [659, 880], [784, 523], [880, 659], [1047, 784]];
export const melody = song => song.map(e => notes[e.id][e.choice]);
