// The Lookout's lines. One or two short sentences, dry, no exclamation marks.

import { fmt, activeGoal, goalPlan, leftToday, haze, month, dailyLine, spentOn, underLine } from './money.js';
import { beacons, loggedOn, nextSpecies, seedsForDay } from './game.js';
import { BEACON_NAME } from './rules.js';
import { addDays, dayOf, hashStr } from './util.js';

export const stamp = (t = new Date()) => `CH-04 // ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
const pick = (a, day) => a[hashStr(day) % a.length];

export function morning(S, day = dayOf()) {
  const y = addDays(day, -1), c = S.currency, g = activeGoal(S), line = fmt(dailyLine(S, day), c);
  if (beacons(S).some(b => b.ready)) return `${BEACON_NAME[beacons(S).find(b => b.ready).i]} is stacked and dry. Bring a match.`;
  if (y >= S.startDay && loggedOn(S, y) && S.budget) {
    if (underLine(S, y)) return pick([`Yesterday held under the line. Today's is ${line}.`, `Quiet night on the ridge, and yesterday came in under. ${line} for today.`, `Clear air to the north. Yesterday stayed under, today's line is ${line}.`], day);
    return `Yesterday ran ${fmt(spentOn(S, y) - dailyLine(S, y), c)} over, so there's haze in the valley. Today's line is ${line}.`;
  }
  if (haze(S, day) > 0.4) return `Haze is sitting low this month. ${line} a day clears it by the end.`;
  if (g) { const b = beacons(S, g).find(x => !x.lit); if (b?.short) return `${fmt(b.short, c)} to the ${BEACON_NAME[b.i].toLowerCase()}. Today's line is ${line}.`; }
  return `Nothing moving on the ridge. Today's line is ${line}.`;
}
export function afterLog(S, e, day = dayOf()) {
  const c = S.currency;
  if (e.type === 'save') {
    const g = S.goals.find(x => x.id === e.goalId), p = goalPlan(S, g, day), b = g.id === S.goalId ? beacons(S, g).find(x => !x.lit) : null;
    if (b?.ready) return `${fmt(e.amount, c)} logged. ${BEACON_NAME[b.i]} is ready to light.`;
    return p.left ? `${fmt(e.amount, c)} toward ${g.name}. ${fmt(p.left, c)} to go.` : `${g.name} is fully funded. Go up and light the beacons.`;
  }
  if (e.day !== day) return `Noted for the earlier date. The lines are redrawn.`;
  if (e.cat === 'Bills') return `Bill logged. It doesn't touch today's line.`;
  const left = leftToday(S, day);
  if (left < 0) return `That puts today ${fmt(-left, c)} over. Tomorrow's line will be a little lower.`;
  return pick([`Logged. ${fmt(left, c)} left under today's line.`, `Copy that. ${fmt(left, c)} still in hand for today.`], e.id);
}
export const checkin = () => `Nothing spent. The valley likes days like this.`;
export function planted(S) {
  const n = nextSpecies(S), d = n ? n.trees - S.trees.length : 0;
  return n && d > 0 && S.regions > n.region ? `Tree's in. ${d} more and a ${n.name.toLowerCase()} might move back.` : `Tree's in. It'll be full height in three days.`;
}
// Something was left on the shelf. days is what it would have cost in saving for the goal.
export function left(S, w, days) {
  const n = S.wants.filter(x => x.state === 'passed').length;
  if (n === 1) return `There goes a lantern. ${fmt(w.amount, S.currency)} stayed in your pocket.`;
  return days > 1 && days < 400 ? pick([`Lantern ${n} is up. That one would have cost ${days} days.`, `${days} days, still yours. ${n} lanterns over the valley.`], w.id) : `Lantern ${n} is up. ${fmt(w.amount, S.currency)} stayed in your pocket.`;
}
export const silasGone = built => (built ? `Silas left a cartload at camp. We have a new addition: ${built.toLowerCase()}.` : 'Silas is packing up. He left a few boards for camp.');
export const raised = (name, n, total) => (n >= total ? `Last flag's up. The whole trail is marked, and the old lessons come round again.` : `Flag's up for ${name.replace(/^(A|An|The) /, x => x.toLowerCase())}. ${n === 1 ? 'First one' : `${n}`} on the trail.`);
export function dayDone(S, day = dayOf()) {
  const m = month(S, day), left = leftToday(S, day), next = addDays(day, 1);
  const s = seedsForDay(S, day, next).line;
  return left < 0 ? `Day's logged. It ran over, and tomorrow starts clean.` : m.daysLeft > 1 && s ? `Day's logged. If nothing changes there's a seed for it in the morning.` : `Day's logged. Nothing else needs you here.`;
}
// For the places past the pass.
export const arrived = place => ({ fair: 'That\'s the Fair. Some of those signs aren\'t telling you everything.', harbour: 'Crooked Harbour. Silas Quill owns the pier, and most of the people on it.', archive: 'The Archive. Old papers, and a few of them moved more money than a war.' })[place];
export function filled(set, { count, total, all }) {
  if (all) return { tricks: 'Every lamp at the Fair is lit. I can read by it from up here.', counters: 'The lighthouse is turning again. Boats can see what they\'re heading for.', papers: 'Every window at the Archive is lit. Somebody will have to dust.' }[set];
  return { tricks: `Another lamp on at the Fair. That's ${count} of ${total}.`, counters: `The pier's a bit brighter tonight. ${count} of ${total}.`, papers: `A window came on at the Archive. ${count} of ${total}.` }[set];
}
