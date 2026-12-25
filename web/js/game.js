// The valley's rules. Seeds and beacons come from the ledger, so playing can never stand in for saving.

import { BEACON_NAME, BEACON_PCT, CAMP, SPECIES } from './rules.js';
import { activeGoal, goalPct, savedFor, underLine } from './money.js';
import { LESSONS, lessonById } from './lessons.js';
import { SETS, itemById, nextAt, pullCount } from './wide.js';
import { PULL_OF } from './check.js';
import { clamp, dayOf, daysBetween, hashStr } from './util.js';

/* ---------- seeds and trees ---------- */
export const loggedOn = (S, day) => !!S.checkins[day] || S.entries.some(e => e.day === day);
export function seedsForDay(S, day, today = dayOf()) {
  if (day < S.startDay || day > today) return { log: 0, line: 0, save: 0, want: 0, total: 0 };
  const log = loggedOn(S, day) ? 1 : 0;
  const line = log && day < today && S.budget && underLine(S, day) ? 1 : 0;
  const pct = S.entries.filter(e => e.type === 'save' && e.day === day).reduce((t, e) => {
    const g = S.goals.find(x => x.id === e.goalId); return t + (g ? e.amount / g.target * 100 : 0);
  }, 0);
  const save = pct > 0 ? Math.min(4, 1 + Math.floor(pct + 1e-6)) : 0;
  const want = Math.min(2, S.wants.filter(w => w.state === 'passed' && w.doneDay === day).length);
  return { log, line, save, want, total: log + line + save + want };
}
export function seedsEarned(S, today = dayOf()) {
  const days = new Set([...Object.keys(S.checkins), ...S.entries.map(e => e.day), ...S.wants.map(w => w.doneDay).filter(Boolean)]);
  let n = S.gift || 0;
  for (const d of days) n += seedsForDay(S, d, today).total;
  return n;
}
// Editing the ledger can lower what was earned. Planted trees stay, and new seeds wait until the count catches up.
export const seedsLeft = (S, today = dayOf()) => Math.max(0, seedsEarned(S, today) - S.trees.length);
// Trees take three days to reach full height.
export const treeSize = (t, today = dayOf()) => [0.34, 0.58, 0.8, 1][clamp(daysBetween(t.day, today), 0, 3)];

/* ---------- beacons and regions ---------- */
export function beacons(S, g = activeGoal(S)) {
  const pct = goalPct(S, g);
  return BEACON_PCT.map((at, i) => {
    const lit = !!g?.lit[i], prior = i === 0 || !!g?.lit[i - 1];
    return { i, at, lit, ready: !!g && !lit && prior && pct >= at - 1e-9, amount: g ? g.target * at / 100 : 0, short: g ? Math.max(0, g.target * at / 100 - savedFor(S, g)) : 0 };
  });
}
export function lightBeacon(S, i, now = Date.now()) {
  const g = activeGoal(S);
  if (!g || !beacons(S, g)[i]?.ready) return null;
  g.lit[i] = now;
  const opened = i < 3 && S.regions < i + 2;
  if (opened) S.regions = i + 2;
  if (i === 3) g.doneAt = now;
  return { opened, finished: i === 3, goal: g };
}

/* ---------- wildlife ---------- */
export const resident = (S, s) => S.trees.length >= s.trees && S.regions > s.region;
export const residents = S => SPECIES.filter(s => resident(S, s));
export const nextSpecies = S => SPECIES.find(s => !resident(S, s)) || null;
export function sight(S, id, day = dayOf()) {
  const s = S.sightings[id], first = !s;
  if (s && s.last === day) return { first: false, repeat: true };
  S.sightings[id] = { first: s?.first || day, last: day, n: (s?.n || 0) + 1 };
  return { first, repeat: false };
}

/* ---------- Silas Quill and camp ---------- */
export const campLevel = S => CAMP.filter(c => S.errands >= c.need).length;
export const nextCamp = S => CAMP[campLevel(S)] || null;
// Silas stands somewhere on the open trail each day with one thing to show. Mostly it's an offer to read, and every
// fourth visit he needs somebody to mind a counter. Tricks that tend to work on this person come up sooner.
export function silasFor(S, day = dayOf()) {
  if (S.silas?.day === day) return S.silas;
  const h = hashStr('silas' + day), open = set => SETS[set].items.filter(i => !S.wide[set][i.id]); let set = 'tricks', from = open('tricks');
  const desks = open('counters'); if (desks.length && (S.errands % 4 === 3 || !from.length)) { set = 'counters'; from = desks; }
  if (set === 'tricks' && S.errands < 3) from = from.filter(t => t.hit.length).concat(from.filter(t => !t.hit.length)).slice(0, Math.max(1, from.filter(t => t.hit.length).length));
  const weak = pullCount(S)[0]?.[0], mine = set === 'tricks' && h % 2 ? from.filter(t => weak && PULL_OF[t.id] === weak) : [];
  if (mine.length) from = mine;
  const it = from.length ? from[(h >>> 4) % from.length] : nextAt(S, 'tricks', SETS.tricks.items[h % SETS.tricks.items.length].stall);
  S.silas = { day, set, id: it.id, region: S.errands ? h % S.regions : 0, seed: h, done: false };
  return S.silas;
}
// Hearing him out is what counts. Getting it wrong costs nothing.
export function heardSilas(S, day = dayOf()) {
  const s = silasFor(S, day); if (s.done) return null;
  const before = campLevel(S); s.done = true; S.errands++;
  return { upgraded: campLevel(S) > before ? campLevel(S) : 0 };
}
export const silasItem = S => itemById(S.silas.set, S.silas.id);

/* ---------- the daily lesson ---------- */
export const learned = S => LESSONS.filter(l => S.learn.done[l.id]);
// One new lesson a day, in order. Once they've all been played, the one seen longest ago comes round again.
export function lessonFor(S, day = dayOf()) {
  if (S.learn.day === day) return lessonById(S.learn.id);
  return LESSONS.find(l => !S.learn.done[l.id]) || [...LESSONS].sort((a, b) => (S.learn.done[a.id].last < S.learn.done[b.id].last ? -1 : 1))[0];
}
// A quick look back before the new one: an older lesson's story, and three names to match it with.
export function recallFor(S, day = dayOf()) {
  const now = lessonFor(S, day), old = learned(S).filter(l => l.id !== now.id && S.learn.done[l.id].last < day);
  if (!old.length) return null;
  // Yesterday's lesson and older ones take turns.
  const h = hashStr('recall' + day), recent = [...old].sort((a, b) => (S.learn.done[a.id].last < S.learn.done[b.id].last ? 1 : -1)), l = h % 2 ? recent[0] : old[(h >>> 3) % old.length];
  const rest = LESSONS.filter(x => x.id !== l.id && x.id !== now.id), a = (h >>> 5) % rest.length, names = [rest[a].name, rest[(a + 7) % rest.length].name];
  names.splice(h % 3, 0, l.name);
  return { lesson: l, names, right: h % 3 };
}
export function finishLesson(S, id, ok, day = dayOf()) {
  const today = lessonFor(S, day), d = S.learn.done[id], fresh = !d;
  S.learn.done[id] = { first: d?.first || day, last: day, n: (d?.n || 0) + 1, ok: ok || !!d?.ok };
  if (today.id === id) { S.learn.day = day; S.learn.id = id; }
  return { fresh, count: learned(S).length };
}

/* ---------- the day ---------- */
// A day is up to three things: log it, hear Silas out, hear a story. The story of the valley introduces them one at a time.
export function today(S, day = dayOf()) {
  const seeds = seedsLeft(S, day), log = loggedOn(S, day), n = S.story.n, silas = silasFor(S, day).done, learn = S.learn.day === day;
  const parts = [['log', log && !seeds], ...(n > 0 ? [['silas', silas]] : []), ...(n === 2 ? [['check', S.checks.n > 0]] : []), ...(n > 2 ? [['learn', learn]] : [])];
  return { log, seeds, silas, learn, parts, all: parts.every(p => p[1]) };
}
// The single next thing to do. Everything else on the screen is optional.
export function nextStep(S, day = dayOf()) {
  const d = today(S, day), b = beacons(S).find(x => x.ready), open = k => d.parts.some(p => p[0] === k && !p[1]), due = S.wants.find(w => w.state === 'waiting' && w.until <= day);
  if (b) return { k: 'beacon', t: `Light the ${BEACON_NAME[b.i].toLowerCase()}`, icon: 'flame' };
  if (!d.log) return { k: 'log', t: 'Log what you spent today', icon: 'plus' };
  if (d.seeds) return { k: 'plant', t: d.seeds === 1 ? 'Plant your seed' : `Plant ${d.seeds} seeds`, icon: 'seed' };
  if (open('silas')) return { k: 'silas', t: S.errands ? 'See what Silas has today' : 'Meet Silas on the trail', icon: 'cart' };
  if (open('check')) return { k: 'check', t: 'Check a price before you pay', icon: 'tag' };
  if (open('learn')) return { k: 'learn', t: 'Hear today\'s story', icon: 'learn' };
  if (due) return { k: 'want', t: `Decide about ${due.name}`, icon: 'wait', id: due.id };
  return null;
}
