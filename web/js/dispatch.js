// The Lookout's radio lines. One or two short sentences, dry, no exclamation marks.

import { uid, cap1, word, hhmm, pct, DAY, addDays } from './util.js';
import { SPECIES, SPX } from './species.js';
import { LEVELS } from './catalog.js';

export function pushDispatch(S, text, t, kind = 'note') {
  if (!text) return null;
  if (S.dispatches[0] && S.dispatches[0].text === text) return null;
  const d = { id: uid(), t, text, kind };
  S.dispatches.unshift(d);
  if (S.dispatches.length > 60) S.dispatches.length = 60;
  return d;
}

// Lines the Lookout can send right now, most pressing first.
export function candidates(m, S, fmt) {
  const C = [];
  if (m.lateFood.length >= 2) C.push(`${cap1(word(m.lateFood.length))} late-night delivery pings on the ridge this week. Haze is settling over the lake.`);
  if (m.lateFood.length) C.push(`Delivery scooter on the switchbacks at ${hhmm(m.lateFood[0].ts)}. The heron won't land while those are running.`);
  if (m.spentToday > m.todayAllow && m.spentToday > 0) C.push(`Today is ${fmt(m.spentToday - m.todayAllow)} past the line. Smoke on the north slope, nothing a quiet tomorrow won't clear.`);
  if (m.big[0]) C.push(`${fmt(m.big[0].amount)} on ${m.big[0].note} came through the valley. Dry brush is showing on the south slope.`);
  if (m.lastSave && m.now - m.lastSave.ts < 2 * DAY) C.push(`${S.goal.name} is at ${pct(m.reservePct)}. Every deposit counts toward the next seed.`);
  if (m.nextLevel && m.nextLevel.at - m.trees <= 3) {
    const n = m.nextLevel.at - m.trees;
    C.push(`${cap1(word(n))} more ${n === 1 ? 'tree' : 'trees'} to level ${m.nextLevel.n}. ${m.nextLevel.name} comes after that.`);
  }
  if (m.streak >= 3) C.push(`${cap1(word(m.streak))} clean days on the ledger. Creek is running high.`);
  const near = nearSpecies(m);
  if (near) C.push(near);
  if (m.top && m.last7 > 0) C.push(`${m.top[0]} is the loudest channel this week at ${Math.round(m.top[1] / m.last7 * 100)}% of spend. Worth turning down.`);
  if (m.spentToday === 0 && m.history > 0) C.push('No traffic on the ledger since dawn. Visibility is good.');
  if (m.safe > 0) C.push(`${fmt(m.safe)} left on today's line. Wind is calm.`);
  if (m.health >= 80) C.push(`Gauge reads ${m.health}%. Clear to the far ridge, nothing to report.`);
  if (m.health < 30) C.push("Can't see the creek from up here. One clean day would do more than you'd think.");
  C.push(`All quiet on CH-04. Forest holding at ${m.health}%.`);
  return C;
}

// A hint about the locked or departed species closest to coming in.
export function nearSpecies(m) {
  let best = null;
  for (const sp of SPECIES) {
    if (m.status[sp.id] === 'res') continue;
    const [p] = sp.prog(m);
    if (p >= 0.6 && p < 1 && (!best || p > best[1])) best = [sp, p];
  }
  if (!best) return null;
  const sp = best[0];
  const lines = {
    stag: 'Stag tracks on the ridge trail. A little more on the goal and it stays.',
    eagle: `Golden eagle has been circling the summit. Push the save rate from ${pct(m.saveRate)} to 35% and it lands.`,
    leopard: 'Fresh scrapes on the high ledge. The snow leopard is close.',
    redpanda: `Red panda was in the low branches again. ${cap1(word(Math.max(1, 7 - m.daysSinceImpulse)))} more days with no impulse buys.`,
    fox: 'Fox was watching the meadow from the treeline. Another clean day or two.',
    otter: 'Otter slides on the creek bank. A lighter week brings it in.',
    owl: 'Owl calls from the far side of the ridge. A quieter kitchen this week and it moves back.',
    beaver: 'Fresh-cut branches by the lake. One more deposit this week.',
    heron: 'Heron circled the shallows and kept going. Three quiet nights and it lands.',
    goat: 'Goat on the far cliffs, watching. A steady week brings it over.',
    hare: 'Hare tracks in the meadow. Keep logging and it stays.',
    bear: 'Bear scat on the meadow trail. A zero-spend day brings it down.',
  };
  return lines[sp.id] || null;
}

// The first open of the day gets a short report. Returns rows for the report sheet.
export function morningReport(m, S, fmt, { newTrees = 0, arrivals = [], departures = [] } = {}) {
  const y = addDays(m.t0, -1), spent = m.spentOn(y), line = m.allowOn(y);
  let yesterday;
  if (y < m.t0 - m.history * DAY) yesterday = null;
  else if (!m.tracked(y)) yesterday = { text: 'No word from you yesterday. The valley kept itself.', tone: 'mute' };
  else if (spent === 0) yesterday = { text: 'Nothing spent yesterday.', tone: 'good' };
  else if (spent <= line) yesterday = { text: `${fmt(spent)} spent, under the ${fmt(line)} line.`, tone: 'good' };
  else yesterday = { text: `${fmt(spent)} spent, ${fmt(spent - line)} over the line.`, tone: 'warn' };
  const rows = [];
  if (yesterday) rows.push({ k: 'Yesterday', ...yesterday });
  rows.push({ k: 'Overnight', text: newTrees ? `${cap1(word(newTrees))} ${newTrees === 1 ? 'sapling' : 'saplings'} went in.` : 'Nothing new went in.', tone: newTrees ? 'good' : 'mute' });
  rows.push({ k: 'Today', text: `Your line is ${fmt(m.todayAllow)}.`, tone: 'plain' });
  if (S.trail && m.chapters > S.trail.count) rows.push({ k: 'Echo Trail', text: `Chapter ${S.trail.count + 1} is ready on the ridge.`, tone: 'good' });
  if (arrivals.length) rows.push({ k: 'Moved in', text: `${nameList(arrivals)}.`, tone: 'good' });
  if (departures.length) rows.push({ k: 'Moved off', text: `${nameList(departures)}, for now.`, tone: 'warn' });
  // The first open of the day can come at any hour, so the greeting follows the clock.
  const part = partOfDay(new Date(m.now).getHours());
  const onRidge = part === 'night' ? 'Late on the ridge.' : `${cap1(part)} on the ridge.`;
  let line1;
  if (newTrees >= 3) line1 = 'Good night for the valley. Fresh saplings all along the trail.';
  else if (newTrees > 0) line1 = `${onRidge} Something new went in overnight.`;
  else if (m.haze > 0.4) line1 = `Haze is still sitting in the valley ${part === 'night' ? 'tonight' : 'this ' + part}. One quiet day thins it out.`;
  else line1 = `${onRidge} Quiet night.`;
  return { title: `${cap1(part)} report`, line: line1, rows };
}

const partOfDay = h => (h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night');

// "Red fox, beaver and grey heron": first name capitalized, the rest in running text.
const nameList = ids => {
  const n = ids.map((id, i) => (i ? SPX[id].name.toLowerCase() : SPX[id].name));
  return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0];
};

export const levelLine = n => LEVELS.find(L => L.n === n)?.line || null;

const DIR = { e: 'east', w: 'west' };
export const runLine = (zoneName, dir) => `Something just crossed the ${zoneName.toLowerCase()}, heading ${DIR[dir]}. Fresh tracks.`;

export function foundLine(sp, coverName, zoneName, count) {
  const nth = ['First', 'Second', 'Third', 'Fourth', 'Fifth'][count - 1];
  const tail = nth ? `${nth} sighting in the journal.` : `${count} sightings in the journal now.`;
  return `${sp.name} ${coverPhrase(coverName)} by the ${zoneName.toLowerCase()}. ${tail}`;
}
// Animals hide in brush, ferns and reeds, behind a log and among boulders.
const coverPhrase = name => ({ 'fallen log': 'behind the fallen log', boulders: 'among the boulders' })[name] || `in the ${name}`;
export function scoutLine(sp) {
  return `A ${sp.name.toLowerCase()} came to the edge of the haze and turned back. ${sp.rule} and it stays.`;
}
export const COVER_NAMES = { bush: 'brush', log: 'fallen log', boulder: 'boulders', fern: 'ferns', reeds: 'reeds' };

export const REMINDER = {
  title: 'Evening check-in',
  body: "Light's going on the ridge. Log today's spending before you turn in.",
};

