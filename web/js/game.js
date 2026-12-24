// The valley's rules. Seeds and beacons come from the ledger, so playing can never stand in for saving.

import { BEACON_PCT, CAMP, ERRANDS, SPECIES, SPOTS } from './rules.js';
import { activeGoal, dailyLine, goalPct, savedFor, spentOn, underLine } from './money.js';
import { LESSONS, lessonById } from './lessons.js';
import { addDays, clamp, dayOf, daysBetween, hashStr } from './util.js';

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

/* ---------- daily errand and camp ---------- */
export const campLevel = S => CAMP.filter(c => S.errands >= c.need).length;
export const nextCamp = S => CAMP[campLevel(S)] || null;
// A day over the line leaves smoulders. Otherwise the errand rotates by date.
export function errandFor(S, day = dayOf()) {
  if (S.errand?.day === day) return S.errand;
  const y = addDays(day, -1), over = S.budget && y >= S.startDay && loggedOn(S, y) && spentOn(S, y) > dailyLine(S, y) + 0.005;
  const kinds = Object.keys(ERRANDS).filter(k => k !== 'ember'), h = hashStr('errand' + day);
  S.errand = { day, kind: over ? 'ember' : kinds[h % kinds.length], region: h % S.regions, seed: h, done: Array(SPOTS).fill(false), paid: false };
  return S.errand;
}
export function doSpot(S, i) {
  const e = S.errand;
  if (!e || e.done[i]) return null;
  const before = campLevel(S);
  e.done[i] = true;
  const finished = e.done.every(Boolean);
  if (finished && !e.paid) { e.paid = true; S.errands++; }
  return { left: e.done.filter(d => !d).length, finished, upgraded: campLevel(S) > before ? campLevel(S) : 0 };
}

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

/* ---------- the day's four steps ---------- */
export function today(S, day = dayOf()) {
  const e = errandFor(S, day), seeds = seedsLeft(S, day), log = loggedOn(S, day);
  const steps = { log, learn: S.learn.day === day, plant: log && seeds === 0, errand: e.done.every(Boolean) };
  return { ...steps, seeds, spots: e.done.filter(Boolean).length, all: Object.values(steps).every(Boolean) };
}
