// Camp actions are deliberately independent of the ledger. A player can spend
// time here even on a day when there is nothing to log.
import { clamp, pct, rng, sod, plural } from './util.js';

export const STARTERS = {
  marten: { name: 'Ember', kind: 'Pine marten', habit: 'I make impulse buys', skill: 'Gains trust on days under your line.', color: '#f5b575', action: 'sniffs out a seam under the floorboards' },
  pika: { name: 'Pip', kind: 'Mountain pika', habit: 'I save in small bits', skill: 'Gains extra trust on deposit days.', color: '#c6db91', action: 'taps twice on a hollow stone' },
  kingfisher: { name: 'Reed', kind: 'Kingfisher', habit: 'I lose track of spending', skill: 'Gains extra trust for regular logging.', color: '#92d5e6', action: 'dives after a flash of silver' },
};

export function bond(m, id) {
  const bonus = id === 'marten' ? m.streak : id === 'pika' ? m.savingDays7 : Math.max(0, m.loggedDays4 - 1);
  const strength = Math.min(100, 45 + 6 * m.under7 + 10 * m.savingDays7 + 6 * Math.min(3, bonus));
  const loss = m.safe < 0 ? (m.guardian ? 16 : 32) : 0;
  const trust = clamp(strength + (m.careBonus || 0) - 10 * m.over7 - loss, 10, 100);
  const mood = trust < 40 ? 'wary' : trust >= 70 ? 'close' : 'steady';
  return { trust, mood };
}

export const CARE = ['pet', 'feed', 'play', 'rest'];
export const SKILLS = {
  marten: {
    crest: 'Flamecrest', ability: 'Track a hidden path', verb: 'tracks a winding path to',
    intro: 'See those prints? They head somewhere the map says we can’t go.',
    sites: [['Old pine', 'The last print is sticky with resin.'], ['Creek', 'The tracks fill with water as soon as I lift my paw.'], ['Cairn', 'The prints circle a stack of stones.']],
    scenes: [
      'Ember noses a brass button out of the ash. On the back, a paw print fits perfectly over your thumb.',
      'A line of green sparks runs down Ember’s tail. Two sets of tracks appear on a trail you thought you walked alone.',
      'A crown of fire catches the wind. The tracks lead straight up the bare trunk of a lightning-struck pine.',
      'You climb together. In the treetop hangs a coat with one button missing. Its pockets are full of maps of your camp.',
      'You fasten the old button. The coat spreads into a sky full of paths. Every one has two sets of prints.',
    ],
  },
  pika: {
    crest: 'Bloomcrest', ability: 'Dig for treasure', verb: 'digs up a cache beside',
    intro: 'I buried three things here. One of them just tapped back.',
    sites: [['Root cellar', 'It’s under a tangle of roots.'], ['Berry bush', 'My paws smell like jam.'], ['Stone wall', 'Look for a loose brick.']],
    scenes: [
      'Pip gives you a thimble filled with soil. Tucked inside is a seed that clicks like a tiny clock.',
      'A shoot uncoils from the thimble. Pip cups it in both paws. There are two leaves, one for each of you.',
      'The shoot blooms. When you lean in, you hear every sound the valley made before the fire.',
      'Pip plants the flower beside your bedroll. In the night, the roots grow into a little staircase.',
      'Downstairs lies a seed library. Pip opens the drawer marked “Tomorrow”. Your thimble fits the empty space.',
    ],
  },
  kingfisher: {
    crest: 'Tidecrest', ability: 'Scout from above', verb: 'spots a glint above',
    intro: 'Up here I can see the whole valley. Something down there is flashing back.',
    sites: [['Waterfall', 'White spray hangs in the air.'], ['Footbridge', 'I count twelve planks from bank to bank.'], ['Watchtower', 'It’s right below the radio aerial.']],
    scenes: [
      'Reed drops a silver scale on your map. A thin blue line runs across the paper, well above the lake.',
      'Reed’s wings shimmer at the water’s edge. The blue line is moving upstream, against the current.',
      'You follow the line to a waterfall. In the water’s reflection, Reed is flying beside a river in the sky.',
      'Reed lifts the scale into the wind. A thousand silver fish rise from the lake and join the river overhead.',
      'You see the first fish leap from the sky. It lands on your map, a silver scale pointing to another valley.',
    ],
  },
};

export const POWERS = [
  'One search each day', 'Two searches each day', 'A third route at new story forks',
  'Half the bond loss from going over today’s line', 'An aurora at camp and a new message in the stars each night',
];
export const REQUIREMENTS = ['Choose a partner', '7 days under budget', '25% of goal', '50% of goal', 'Reach your goal'];
const GOALS = [0, 0, 0.25, 0.5, 1];

export const stage = t => 1 + t.friend.forms.length;
// A saved look is cosmetic. Stage always comes from permanent evolution dates.
export const look = t => t.friend.look ?? stage(t);
export function wear(t, n) {
  if (!Number.isInteger(n) || n < 1 || n > stage(t)) return false;
  if (n === stage(t)) delete t.friend.look;
  else t.friend.look = n;
  return true;
}

// Optional, bounded and validated on input and on restore. Nicknames are
// inserted into dialogue as plain words, including in an SVG's accessible label.
export function cleanName(value) {
  if (typeof value!=='string') return '';
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'-]{0,15}$/u.test(name) ? name : '';
}
export const friendName = t => cleanName(t.friend?.nickname) || STARTERS[t.id].name;
export function rename(t, value) {
  if (typeof value!=='string') return false;
  const name=cleanName(value);
  if (!name && value.trim()) return false;
  if (name && name!==STARTERS[t.id].name) t.friend.nickname=name;
  else delete t.friend.nickname;
  return true;
}

export const formName = (t, n = stage(t)) => [null, 'Little', 'Trail', SKILLS[t.id].crest, 'Guardian', 'Celestial'][n] + ' ' + friendName(t);

export function evolution(t, m) {
  const n = stage(t);
  if (n === 5) return null;
  const progress = n === 1 ? m.cleanDays / 7 : m.reservePct / GOALS[n];
  const hint = n === 1 ? (m.hasEntry ? `${Math.min(7,m.cleanDays)} of 7 days under budget. Visit or log on any seven days and stay within your daily line.` : 'Log your first entry, then finish 7 days under budget.')
    : `Reach ${pct(GOALS[n])} of your savings goal.`;
  return { next: n + 1, name: formName(t, n + 1), progress: clamp(progress), ready: progress >= 1, hint };
}

export function evolve(t, m) {
  const next = evolution(t, m);
  if (!next?.ready) return false;
  t.friend.forms.push(m.now);
  return true;
}

export const FINDS = [
  ['Sun compass', 'The needle points to the warmest place in camp. Somehow it always finds you.'],
  ['Fern print', 'A tiny fossil holds the outline of a forest older than this valley.'],
  ['Star glass', 'Hold it to the light and a second moon swims into view.'],
  ['Bell shard', 'A soft note follows you all the way up the ridge.'],
  ['River pearl', 'Inside the pearl, a storm is passing over a very small sea.'],
  ['Dawn feather', 'By the time you reach camp, its tip has turned the colour of sunrise.'],
  ['Cloud seed', 'You breathe on it. A cloud the size of a mitten slips through your fingers.'],
  ['Foxglove seal', 'A wax stamp shows the tower long before it burned.'],
  ['Moss key', 'Every lock in the valley turns a little as you pick it up.'],
  ['Snow prism', 'It scatters six blue stars across the inside of your tent.'],
  ['Tide stone', 'A little wave runs around the edge every time you laugh.'],
  ['Moon dial', 'In moonlight it tells you how long until the next owl calls.'],
];

// forms holds permanent unlock times. Only one timestamp per gesture and a
// bounded collection are needed even after years of use.
export function restoreFriend(data) {
  const validTime = x => Number.isSafeInteger(x) && x > 0 && x < 8640000000000000;
  const list = a => Array.isArray(a) ? a : [];
  const touches = Object.fromEntries(CARE.filter(k => validTime(data?.touches?.[k])).map(k => [k, data.touches[k]]));
  const finds = [...new Set(list(data?.finds).filter(i => Number.isInteger(i) && i >= 0 && i < FINDS.length))];
  const forms = list(data?.forms).filter(validTime).slice(0, 4);
  const custom = Number.isInteger(data?.look) && data.look >= 1 && data.look <= forms.length;
  return {
    ...(cleanName(data?.nickname) ? {nickname:cleanName(data.nickname)} : {}),
    ...(Array.isArray(data?.leaves) && data.leaves.length>0 && data.leaves.length<=7 &&
      data.leaves.every(k=>[0,1,2].includes(k)) ? {leaves:[...data.leaves]} : {}),
    forms, touches, ...(custom ? { look: data.look } : {}),
    days: Number.isSafeInteger(data?.days) && data.days > 0 ? data.days : 0,
    first: validTime(data?.first) ? data.first : null, finds,
    searches: list(data?.searches).filter(validTime).slice(-2),
    lastFind: finds.includes(data?.lastFind) ? data.lastFind : null,
    carry: finds.includes(data?.carry) ? data.carry : null,
  };
}

export const todayCare = (f, day) => CARE.filter(k => sod(f.touches[k]) === day);
export const careBonus = (f, day) => f ? Math.min(f.days, 10) + 2 * todayCare(f, day).length : 0;

export function interact(t, m, action) {
  if (!CARE.includes(action)) return false;
  const f = t.friend, done = todayCare(f, m.t0);
  if (!done.length) f.days++;
  f.first ??= m.now;
  f.touches[action] = m.now;
  return !done.includes(action);
}

export function searchPlan(t, m) {
  const f = t.friend;
  const used = f.searches.filter(ts => sod(ts) === m.t0).length;
  const remaining = (stage(t) >= 2 ? 2 : 1) - used;
  if (remaining <= 0) return null;
  const random = rng(t.seed ^ Math.floor(m.t0 / 60000) ^ t.id.charCodeAt(0));
  const site = (Math.floor(random() * 3) + used) % 3;
  const all = FINDS.map((_, i) => i);
  const pool = f.finds.length < all.length ? all.filter(i => !f.finds.includes(i)) : all.filter(i => i !== f.lastFind);
  return { remaining, site, item: pool[Math.floor(random() * pool.length)] };
}

export function search(t, m, site) {
  const plan = searchPlan(t, m);
  if (!plan || plan.site !== site) return null;
  const f = t.friend;
  f.searches = [...f.searches.slice(-1), m.now];
  const fresh = !f.finds.includes(plan.item);
  if (fresh) f.finds.push(plan.item);
  f.carry = f.lastFind = plan.item;
  return { item: plan.item, fresh };
}

export function starMessage(t, m) {
  const r = rng(t.seed ^ Math.floor(m.t0 / 60000));
  const pick = list => list[Math.floor(r() * list.length)];
  const sign = pick(['A stag of blue fire', 'A ship made of frost', 'A silver pine', 'The old tower', 'A golden feather', 'A tiny island']);
  const place = pick(['above the ridge', 'in the lake’s reflection', 'in the north', 'beyond the treetops']);
  const voice = pick(['Leave a light for the next traveller.', 'Even the longest trail has a warm fire at the end.', 'Count the friends you brought home.', 'A forest starts with one small seed.', 'Look how far those two sets of footprints go.', 'Tomorrow belongs to both of you.']);
  return `${sign} appears ${place}. The stars spell out “${voice}”`;
}

const VOICE = {
  marten: {
    hello: 'I checked the trail twice. Ready to race me to the bend?',
    wary: 'Rough day? There’s room by the fire. I’ll keep watch.',
    close: 'I could find my way back to you with my eyes closed. Watch!',
    pet: ['Right behind the ears. How did you know?', 'All right, one more. Then we race.'],
    feed: ['A berry! Bet I can catch the next one midair.', 'I saved the biggest one for you.'],
    play: ['You found my hiding spot! Was it the tail?', 'Last one back has to sweep the tent!'],
    rest: ['I’ll close just one eye…', 'The trail will still be there tomorrow.'],
  },
  pika: {
    hello: 'I made a little nest by the fire. There’s room for two.',
    wary: 'Some days we use what we put away. Have half my blanket.',
    close: 'I’ve been collecting the softest moss for your pillow.',
    pet: ['You have such warm hands.', 'That tickles my whiskers!'],
    feed: ['A whole clover leaf! I’ll save half for later.', 'This one tastes like the first day of spring.'],
    play: ['I can balance the ball on my nose. For a second.', 'Quick, catch it before it rolls under your boot!'],
    rest: ['Listen. You can hear the roots growing.', 'I’ll be right here when you wake up.'],
  },
  kingfisher: {
    hello: 'I saw your reflection in the lake before I heard your boots.',
    wary: 'The water is choppy today. Let’s wait here until it settles.',
    close: 'I fly a little farther now. I know you’ll be here when I land.',
    pet: ['Careful with the crest. That took all morning.', 'You found the soft feathers.'],
    feed: ['A silver minnow, straight from the shallows!', 'Down in one gulp. Did you see it?'],
    play: ['How many ripples can we make in one dive?', 'Try to follow my shadow across the water!'],
    rest: ['Even the river takes a quiet turn.', 'I’ll tuck my head under one wing. Stay a while.'],
  },
};

// A later visit gets the same welcome whether a day or a month passed.
const WELCOME = {
  marten: {
    pet: 'You found my favourite spot behind my ears. I found a flower for yours.',
    feed: 'I saved you a berry. Look, it’s the biggest one!',
    play: 'I found our ball under the pine. You get the first throw.',
    rest: 'I kept watch while you slept. A little star fell into my paws.',
  },
  pika: {
    pet: 'Your hands were so warm. I picked this for you on my way back.',
    feed: 'I found a berry under the clover you gave me. Half each?',
    play: 'I’ve been practising! Want to see me balance this on one ear?',
    rest: 'Remember our nap by the fire? I made a little star for your pillow.',
  },
  kingfisher: {
    pet: 'I tucked a flower into my crest where you patted me. It’s yours now.',
    feed: 'I brought you a berry for breakfast. I even washed it in the stream.',
    play: 'I caught our ball before it hit the lake. Shall we try a higher throw?',
    rest: 'I saw this star in the lake when we rested. I brought you its reflection.',
  },
};
export function welcome(t, m) {
  const touches = t.friend.touches;
  const key = CARE.filter(k => touches[k]).sort((a, b) => touches[b] - touches[a])[0];
  if (!key || sod(touches[key]) >= m.t0) return null;
  return { key, line: WELCOME[t.id][key] };
}

export function greeting(t, m, gift = welcome(t, m)) {
  const v = VOICE[t.id], f = t.friend;
  const { mood } = bond(m, t.id);
  if (m.safe < 0 || mood === 'wary') return v.wary;
  if (gift) return gift.line;
  const memories = [mood === 'close' ? v.close : v.hello];
  if (m.trees === 1) return 'Our first tree! Shall we measure it against your boot?';
  if (f.lastFind !== null) memories.push(`Remember that ${FINDS[f.lastFind][0].toLowerCase()} we found? I kept it safe for you.`);
  if (t.pages[0]?.name) memories.push(`I’m still thinking about ${t.pages[0].name}. Do you think we’ll meet again?`);
  if (f.days > 1) memories.push(`${plural(f.days, 'day')} together by this fire. I know the sound of your footsteps now.`);
  const day = Math.floor(m.t0 / 86400000);
  return memories[(day + t.count + f.finds.length) % memories.length];
}
export function reaction(t, key, repeat) {
  return VOICE[t.id][key][repeat ? 1 : 0];
}
