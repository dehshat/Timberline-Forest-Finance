// Lantern Road uses the same checkpoints as Echo Trail. Visiting never spends one.
import { rng, plural } from './util.js';
import { friendName } from './companion.js';
import { predict, features } from './ai/routes.js';

export const VILLAGES = [
  {
    name: 'Willow Ferry', person: 'Mara', trade: 'Ferry keeper', color: '#f09b62',
    stops: [1, 2, 4], mark: 'Willow leaf', clue: 'Check the little boat by the bank.',
    intro: 'An empty ferry docks with a passenger list in your handwriting.',
    story: [
      ['The last crossing', '“Two names on this list. Yours and #’s. But the ink is still wet, and I saw that boat leave forty years ago.”',
        ['Ring the ferry bell', 'The river rings back. Mara retrieves a little brass bell from the reeds. Inside is a folded fare ticket.', 'brass bell'],
        ['Read the list backwards', 'The ink swims into the shape of a boat. Mara folds the list along the lines and a ticket slides out.', 'paper boat']],
      ['A stowaway', '“Your @ is rattling. There’s something underneath the seat.” # spots two bright eyes beside a punched ticket.',
        ['Offer the ticket', '* climbs out and stamps it with one tiny footprint. On the back you find a map of a drowned village.', 'stamped ticket'],
        ['Make room beside you', '* settles beside you. On the seat between you, a blue thread unravels into a map of a drowned village.', 'blue thread']],
      ['The missing shore', 'Mara holds your @ against the setting sun. “There it is. Our old landing. I can only light one way across.”',
        ['Float a river of candles', 'The candles stand still. The current runs around invisible houses. One by one, the windows glow. Mara calls out each family’s name.', 'river candles'],
        ['Hang a lantern on the bow', 'A second bow touches yours, then a third. Every lost boat has found its way home. Mara unties the oldest one for you.', 'bow lantern']],
    ],
  },
  {
    name: 'Cider Mill', person: 'Elio', trade: 'Miller', color: '#f6c65e',
    stops: [3, 5, 8], mark: 'Apple blossom', clue: 'Look in the fruit cart beside the mill.',
    intro: 'The windmill turns once every night, even when the air is still.',
    story: [
      ['An hour of wind', '“My sister wound up a whole summer of wind in here. Now I can’t find the key.” # hears laughter behind the wheel.',
        ['Turn the wheel backwards', 'Summer rushes out in a single warm gust. An apple drops into your hands, cold as winter.', 'winter apple'],
        ['Whistle into the sails', 'A voice whistles the harmony. Elio catches a wooden flute as it rolls down the chute.', 'wooden flute']],
      ['A small thief', 'A trail of flour ends at your @. “That’s the third time this week,” Elio whispers. A little shadow moves.',
        ['Leave a flour handprint', '* presses a print beside yours. The flour blows away to reveal a tiny door with a copper handle.', 'copper handle'],
        ['Follow the trail upstairs', '* leads you to a door under the eaves. A red ribbon slips through the keyhole.', 'red ribbon']],
      ['Summer in a box', 'Your @ opens the door. Inside is a music box. Elio recognises his sister’s handwriting. “Play this when you miss me.”',
        ['Wind it up slowly', 'Each note opens a blossom on the old trees. At the last one the breeze carries her voice up from the orchard. Elio runs outside.', 'orchard song'],
        ['Let the sails play it', 'The sails sing loud enough to cross the valley. A whistle comes back over the hill. Elio puts a second cup on the table.', 'singing sails']],
    ],
  },
  {
    name: 'Blue Haven', person: 'Zoya', trade: 'Lightkeeper', color: '#84dadb',
    stops: [6, 9, 13], mark: 'Silver shell', clue: 'Look for a pearl among the rocks on the shore.',
    intro: 'A second lighthouse flashes from beneath the lake.',
    story: [
      ['The other light', '“Every night that beam gets closer. Tonight it blinked my name.” Zoya hands you a mirror while # watches the water.',
        ['Send your own name', 'The beam draws a circle around you. A piece of sea glass rises to your feet, engraved with both names.', 'sea glass'],
        ['Cover the lamp', 'In the dark you see the outline of a tower below you. A white shell floats up a stair at a time.', 'white shell']],
      ['The low tide door', 'Your @ gives a sharp little click. The lake parts to reveal a staircase. Someone has left damp tracks on the steps.',
        ['Count the steps aloud', 'On thirteen, * comes bounding into view with a tiny prism. Through it, the stairs go up instead of down.', 'tiny prism'],
        ['Follow the damp tracks', '* is waiting at the last step with a compass. Its needle points straight up at the moon.', 'moon compass']],
      ['Turn the sky over', 'Zoya fits your @ to the lamp. “The other tower is ours. We’re looking at tomorrow. What should we tell them?”',
        ['Warn of the coming storm', 'Three bright flashes. Tomorrow’s fishing boats turn for home. At dawn, every boat is snug in the harbour.', 'storm signal'],
        ['Show the safe passage', 'A band of light bends around the rocks. By morning Zoya can see a new channel, just where the light fell.', 'safe passage']],
    ],
  },
  {
    name: 'Star Hill', person: 'Tenzin', trade: 'Astronomer', color: '#c9b6ff',
    stops: [10, 15, 21], mark: 'Falling star', clue: 'A star landed in the brass telescope.',
    intro: 'There is a dark patch in the night sky shaped exactly like your valley.',
    story: [
      ['The little dark', '“I counted the stars twice. We’re missing four.” # nudges a heavy envelope marked with the date you arrived.',
        ['Hold it up to the sky', 'Four pinholes let the starlight through. One casts the shadow of a pine across your palm.', 'pierced envelope'],
        ['Open it by the fire', 'A strip of midnight silk spills out. Someone stitched the valley paths into it with gold thread.', 'midnight silk']],
      ['The keeper of names', 'The pattern on your @ changes when you breathe. Tenzin points to a moving speck near the edge of the map.',
        ['Call out to the speck', '* answers from under your coat and shakes loose a handful of star dust. It smells of woodsmoke.', 'star dust'],
        ['Draw a path home', '* follows the line to your fingertips, trailing a fine string of light from the valley floor.', 'thread of light']],
      ['Four lights', 'Tenzin smiles. “The missing stars came down to live among us.” Your @ glows. For a heartbeat you see every friend you’ve made.',
        ['Make a constellation', 'Four points join above the road. From the valley it looks like a pair of travellers walking side by side. At the edge, a fifth point flickers.', 'travellers’ constellation'],
        ['Leave the sky open', 'On the blank patch of sky, a hand begins to write. “Is there room for another?” Tenzin sends up a paper lantern in reply.', 'paper star']],
    ],
  },
];

export const FRIENDS = [
  { name: 'Puddle', kind: 'River otter', habit: 'keeps offering you the same smooth stone' },
  { name: 'Sorrel', kind: 'Red panda', habit: 'uses a striped tail as your scarf' },
  { name: 'Lyra', kind: 'Luna moth', habit: 'traces a little crescent in the air' },
  { name: 'Thimble', kind: 'Hedgehog', habit: 'collects petals on the way home' },
  { name: 'Taro', kind: 'Crowned crane', habit: 'bows when you return the greeting' },
  { name: 'Puff', kind: 'Snow hare', habit: 'can hear a snowflake land' },
];

const valid = (i, list = VILLAGES) => Number.isInteger(i) && i >= 0 && i < list.length;
const index = n => Number.isSafeInteger(n) && n >= 0 && n < 1e9;
function validPost(p, towns) {
  return p && valid(p.from) && valid(p.to) && p.from !== p.to && towns[p.from].choices.length === 3 &&
    towns[p.to].choices.length > 0 && valid(p.kind, MAIL) && valid(p.token, PARCELS);
}

export function restoreRoad(r) {
  const used = new Set();
  const towns = VILLAGES.map((v, i) => {
    const old = r?.towns?.[i], choices = [];
    for (const a of Array.isArray(old?.choices) ? old.choices.slice(0,3) : []) {
      if (a !== 0 && a !== 1) break;
      choices.push(a);
    }
    const visited = old?.visited === true || !!choices.length;
    let friend = null;
    if (choices.length >= 2) {
      friend = valid(old?.friend, FRIENDS) && !used.has(old.friend) ? old.friend : FRIENDS.findIndex((_, k) => !used.has(k));
      used.add(friend);
    }
    return { visited, choices, friend, stamp: visited && old?.stamp === true };
  });
  const count = index(r?.count) ? r.count : 0;
  const last = Array.isArray(r?.letters) ? r.letters.filter(p => validPost(p, towns)).slice(0, Math.min(8, count)) : [];
  const copyPost = ({from, to, kind, token}) => ({from, to, kind, token});
  return { towns, at: valid(r?.at) && towns[r.at].visited ? r.at : null,
    walker: valid(r?.walker) && towns[r.walker].friend !== null ? r.walker : null,
    count, post: validPost(r?.post, towns) ? copyPost(r.post) : null, letters: last.map(copyPost) };
}

export const checkpoints = (t, m) => Math.max(t.count, m.chapters);
export function townStatus(t, m, i) {
  const town = t.road.towns[i], v = VILLAGES[i], n = town.choices.length;
  const points = checkpoints(t, m);
  const open = town.visited || points >= v.stops[0];
  const need = v.stops[n] ?? null;
  return { n, open, need, points, ready: n < 3 && (n === 0 ? open : points >= need) };
}

export function arrive(t, m, i) {
  if (!valid(i) || !townStatus(t,m,i).open) return false;
  t.road.towns[i].visited = true;
  t.road.at = i;
  return true;
}

// Use the same local preference model as the trail. Draw without replacement,
// then retain the result so later changes to spending never reroll a friend.
function meet(t, m, i, choice) {
  const probs = predict(t.weights, features(m, t.count + 1), [0,1,2]);
  const scores = FRIENDS.map((_, k) => t.road.towns.some(v => v.friend === k) ? 0 :
    .3 + 3 * probs[k % 3] + ((i + choice) % 3 === k % 3 ? 1 : 0));
  const random = rng(t.seed ^ Math.imul(i + 1, 0x9e3779b1) ^ (choice + t.id.charCodeAt(0)));
  let x = random() * scores.reduce((a,b) => a + b, 0);
  for (const [k,w] of scores.entries()) if ((x -= w) < 0) return k;
  return scores.findIndex(w => w > 0);
}

export function dialogue(t, i, step = t.road.towns[i].choices.length) {
  const town = t.road.towns[i], v = VILLAGES[i];
  if (step < 0 || step > 2 || step > town.choices.length) return null;
  const [title, line, ...options] = v.story[step];
  const token = step ? v.story[step - 1][2 + town.choices[step - 1]][2] : '';
  const choice = town.choices[step];
  return { title, line: line.replace('@', token).replace('#', friendName(t)),
    answers: options.map(o => o[0]), choice,
    result: choice == null ? null : options[choice][1].replace('*', FRIENDS[town.friend]?.name ?? ''),
    token: choice == null ? null : options[choice][2] };
}

export function decide(t, m, i, step, choice) {
  if (!valid(i) || t.road.at !== i || (choice !== 0 && choice !== 1)) return null;
  const status = townStatus(t,m,i);
  if (!status.ready || step !== status.n) return null;
  const town = t.road.towns[i];
  if (step === 1) town.friend = meet(t,m,i,choice);
  town.choices.push(choice);
  return dialogue(t, i, step);
}

export const fireflies = t => !!t.road?.towns.every(town => town.stamp);

export function collectStamp(t, i) {
  if (!valid(i) || t.road.at !== i || t.road.towns[i].stamp) return false;
  t.road.towns[i].stamp = true;
  return true;
}

export function walkWith(t, i) {
  if (!valid(i) || t.road.towns[i].friend === null) return false;
  t.road.walker = t.road.walker === i ? null : i;
  return true;
}

// Letters keep the road active after the twelve written scenes. Only an
// in-flight parcel, the delivery total and the last eight replies are stored.
const PARCELS = ['a silver plum', 'a feather from a dream', 'a bottle of warm rain', 'a map of the wind', 'a tiny wooden fox', 'a paper moon', 'a forgotten lullaby', 'a pressed fern'];
const MAIL = [
  ['I found % tucked into my window frame. Do you remember why we hid it there?', 'I laugh every time I think of it. We were saving it for the first traveller to walk this road. Give it to #.'],
  ['I promised to send you % the day our lantern came back on. Keep it near your bed.', 'Last night I dreamt the road was a river and we went sailing down it. # was at the helm.'],
  ['Someone traded me % for a story. I told them about you and #. How much did I get right?', 'You left out the best part. When we were lost, # looked up at the stars and led us all home.'],
  ['Can you mend %? It keeps drifting towards the ridge when I let go.', 'It knows the way home. I tied a bell to it. If # hears it tonight, leave the door open.'],
  ['I’m sending you % from a place beyond the last hill. There’s a little writing on the back.', 'I held it up to the mirror. It says “Thank you for keeping the light on.” Tell # we have company coming.'],
];

export function letterText(t,p) {
  const expand = s => s.replace('%', PARCELS[p.token]).replace('#', friendName(t));
  return MAIL[p.kind].map(expand);
}

export function offer(t, m) {
  const r = t.road;
  if (r.post || checkpoints(t,m) < 4 + r.count) return null;
  const ids = VILLAGES.map((_,i) => i);
  const origins = ids.filter(i => r.towns[i].choices.length === 3);
  if (!origins.length) return null;
  const random = rng(t.seed ^ Math.imul(r.count + 7, 0x85ebca6b));
  const pick = a => a[Math.floor(random() * a.length)];
  const from = pick(origins);
  const targets = ids.filter(i => i !== from && r.towns[i].choices.length > 0);
  if (!targets.length) return null;
  const last = r.letters[0];
  return { from, to: pick(targets), kind: pick(MAIL.map((_, i) => i).filter(i => i !== last?.kind)),
    token: pick(PARCELS.map((_, i) => i).filter(i => i !== last?.token)) };
}

export function takePost(t,m,i) {
  const p = offer(t,m);
  if (!p || t.road.at !== i || p.from !== i) return false;
  t.road.post = p;
  return true;
}

export function deliver(t,i) {
  const r = t.road, p = r.post;
  if (!p || r.at !== i || p.to !== i) return false;
  r.letters.unshift(p);
  r.letters.length = Math.min(8, r.letters.length);
  r.count++;
  r.post = null;
  return true;
}

export function nextStop(t,m) {
  const r = t.road;
  if (r.post) return r.post.to;
  const todo = VILLAGES.map((_,i) => ({i, ...townStatus(t,m,i)}))
    .filter(s => s.need !== null).sort((a,b) => Number(b.ready) - Number(a.ready) || a.need - b.need);
  const letter = offer(t,m);
  return todo.find(s => s.ready)?.i ?? letter?.from ?? todo[0]?.i ?? r.at ?? 0;
}

export function roadHint(t,m) {
  const i = nextStop(t,m), v = VILLAGES[i], s = townStatus(t,m,i);
  if (t.road.post) return `Deliver a letter to ${v.person} in ${v.name}.`;
  if (s.ready) return `${s.n ? 'Return to' : 'Meet'} ${v.person} in ${v.name}.`;
  if (offer(t,m)) return `Pick up a letter in ${v.name}.`;
  if (!s.points) return 'Log your first entry to open Willow Ferry.';
  const gap = (s.need ?? (4 + t.road.count)) - s.points;
  return `${plural(gap, 'more checkpoint', 'more checkpoints')} until ${s.need ? v.name : 'the next letter'}.`;
}
