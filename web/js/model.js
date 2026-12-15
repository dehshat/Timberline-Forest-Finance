// Derives everything the game shows from the ledger. Pure: no DOM, no storage.

import { DAY, clamp, sod, addDays, isLate, hourOf } from './util.js';
import { LEVELS, MILESTONES, WANTS, EXPENSE_CATS } from './catalog.js';
import { SPECIES } from './species.js';
import { careBonus, stage } from './companion.js';
import { treeUnitFor } from './state.js';

export const healthWord = h => h >= 80 ? 'Clear skies' : h >= 60 ? 'Fair' : h >= 40 ? 'Light haze' : h >= 20 ? 'Heavy haze' : 'Smoke on the ridge';

export function levelFor(trees) {
  let lvl = LEVELS[0];
  for (const L of LEVELS) if (trees >= L.at) lvl = L;
  return lvl;
}

export function computeModel(S, now) {
  const t0 = sod(now);
  const base = S.budget / 30; // fixed daily line for thresholds such as impulse buys
  const ex = [], sv = [];
  const dayTot = new Map(), dayN = new Map();
  for (const t of S.txns) {
    if (t.ts > now + 6e4) continue;
    const d = sod(t.ts);
    dayN.set(d, (dayN.get(d) || 0) + 1);
    if (t.type === 'saving') sv.push(t);
    else { ex.push(t); dayTot.set(d, (dayTot.get(d) || 0) + t.amount); }
  }
  ex.sort((a, b) => a.ts - b.ts);
  sv.sort((a, b) => a.ts - b.ts);
  const visits = new Set(S.visitDays.map(sod));
  const spentOn = d => dayTot.get(d) || 0;
  const tracked = d => visits.has(d) || dayN.has(d);
  const start = Math.min(sod(S.ledgerStart), t0);

  // Each day's line is what is left of the month's budget spread over the days left.
  // The month the ledger starts in gets a prorated budget.
  const allow = new Map(), days = [];
  let mKey = -1, mBudget = 0, mSpent = 0;
  for (let d = start; d <= t0; d = addDays(d, 1)) {
    const dt = new Date(d), key = dt.getFullYear() * 12 + dt.getMonth();
    const dim = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate(), dom = dt.getDate();
    if (key !== mKey) { mKey = key; mSpent = 0; mBudget = d === start && dom > 1 ? S.budget * (dim - dom + 1) / dim : S.budget; }
    allow.set(d, Math.max(0, (mBudget - mSpent) / (dim - dom + 1)));
    mSpent += spentOn(d);
    if (d < t0) days.push(d);
  }
  const held = d => spentOn(d) <= (allow.get(d) ?? base) + 0.005;

  /* ---------- trees ---------- */
  const plantings = [];
  for (const d of days) if (tracked(d) && held(d)) plantings.push({ ts: addDays(d, 1), kind: 'day', day: d });
  const unit = S.treeUnit || treeUnitFor(S.goal.target, S.budget);
  // A deposit or directive earns seeds immediately. A single nursery slot opens
  // each calendar day, independently of the overnight tree for holding the line.
  // Schedule from the day earned, so missed days cannot be banked in advance.
  const grants = [];
  let cum = 0, made = 0;
  for (const t of sv) {
    cum += t.amount;
    const k = Math.floor(cum / unit + 1e-9);
    if (k > made) grants.push({ ts: t.ts, kind: 'save', count: k - made });
    made = k;
  }
  for (const c of S.claims) grants.push({ ts: c.ts, kind: 'claim', count: 3 });
  let freeDay = 0, queued = 0, olderTrees = 0;
  for (const g of grants.sort((a, b) => a.ts - b.ts)) {
    const gradual = S.nurseryStart != null && g.ts >= S.nurseryStart;
    for (let i = 0; i < g.count; i++) {
      const ts = gradual ? Math.max(g.ts, freeDay) : g.ts;
      if (ts > now) { queued += g.count - i; break; }
      // Preserve mature legacy counts beyond the 200 drawable slots without
      // allocating millions of entries for a large imported deposit.
      if (!gradual && plantings.length >= 200) { olderTrees += g.count - i; break; }
      plantings.push({ ts, kind: g.kind });
      if (gradual) freeDay = addDays(sod(ts), 1);
    }
  }
  plantings.sort((a, b) => a.ts - b.ts);
  const trees = plantings.length + olderTrees;
  const level = levelFor(trees);
  const nextLevel = LEVELS.find(L => L.at > trees) || null;
  const treesToSave = unit - (cum - made * unit); // savings still needed for the next tree

  /* ---------- streaks and recent days ---------- */
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (!tracked(d)) continue; // a day off pauses the run, it does not break it
    if (held(d)) streak++; else break;
  }
  const history = Math.round((t0 - start) / DAY);
  const recent = n => days.filter(d => d >= addDays(t0, -n));
  const last7days = recent(7);
  const under7 = last7days.filter(d => tracked(d) && held(d)).length;
  const active = ex.length + sv.length >= 3;
  const zeroDays7 = active ? last7days.filter(d => tracked(d) && spentOn(d) === 0).length : 0;
  let loggedDays4 = 0;
  for (let n = 0; n < 4; n++) if (dayN.has(addDays(t0, -n))) loggedDays4++;

  /* ---------- spending ---------- */
  const w7 = addDays(t0, -6), w5 = addDays(t0, -4), w30 = addDays(t0, -29), w3 = addDays(t0, -2);
  const n7 = Math.min(7, history + 1);
  let last7 = 0, save7 = 0, deposits7 = 0;
  const cat7 = {}, cat30 = {};
  for (const c of EXPENSE_CATS) { cat7[c] = 0; cat30[c] = 0; }
  for (const t of ex) {
    const c = c7(t.category);
    if (t.ts >= w7) { last7 += t.amount; cat7[c] += t.amount; }
    if (t.ts >= w30) cat30[c] += t.amount;
  }
  for (const t of sv) if (t.ts >= w7) { save7 += t.amount; deposits7++; }
  const ratio7 = last7 / (n7 * base);
  const top = Object.entries(cat7).filter(([c, v]) => c !== 'Bills' && v > 0).sort((a, b) => b[1] - a[1])[0] || null;
  const saveRate = save7 + last7 > 0 ? save7 / (save7 + last7) : 0;
  const lateWant = t => isLate(t.ts) && WANTS.includes(t.category);
  const isImpulse = t => (t.category === 'Shopping' || t.category === 'Fun') && t.amount > 1.5 * base;
  const late = ex.filter(t => t.ts >= w5 && lateWant(t)).sort((a, b) => b.ts - a.ts);
  const lateFood = late.filter(t => t.category === 'Food');
  const big = ex.filter(t => t.ts >= w5 && isImpulse(t)).sort((a, b) => b.ts - a.ts);
  const impulses = late.length + big.filter(t => !late.includes(t)).length;
  const impulse7 = ex.filter(t => t.ts >= w7 && isImpulse(t)).length;
  const lastImpulse = ex.filter(isImpulse).pop();
  const daysSinceImpulse = lastImpulse ? Math.floor((t0 - sod(lastImpulse.ts)) / DAY) : history;
  const lateNights3 = ex.filter(t => t.ts >= w3 && lateWant(t)).length;

  /* ---------- savings goal ---------- */
  const saved = sv.reduce((s, t) => s + t.amount, 0);
  const reserve = (S.reserveBase || 0) + saved;
  const reservePct = S.goal.target > 0 ? Math.max(0, reserve / S.goal.target) : 0;
  const lastSave = sv[sv.length - 1] || null;
  const milestones = MILESTONES.filter(ms => reservePct >= ms.at);

  /* ---------- month ---------- */
  const dt = new Date(now), y = dt.getFullYear(), mo = dt.getMonth();
  const mStart = new Date(y, mo, 1).getTime(), dim = new Date(y, mo + 1, 0).getDate(), dom = dt.getDate();
  const firstDom = start > mStart ? new Date(start).getDate() : 1;
  const monthBudget = firstDom > 1 ? S.budget * (dim - firstDom + 1) / dim : S.budget;
  let monthSpent = 0;
  for (const t of ex) if (t.ts >= mStart) monthSpent += t.amount;
  const spentToday = spentOn(t0);
  const todayAllow = allow.get(t0) ?? base;
  const safe = todayAllow - spentToday;
  const pace = clamp((dom - firstDom + hourOf(now) / 24) / (dim - firstDom + 1));
  const daysLeft = dim - dom + 1;

  /* ---------- health ---------- */
  const recentClaims = S.claims.filter(c => c.ts >= w7).length;
  const raw = 12 + 45 * clamp((1.5 - ratio7) / 0.9) + 20 * Math.min(streak, 7) / 7 + 22 * clamp(saveRate / 0.3)
    + 8 * clamp(reservePct) - Math.min(12, impulses * 3) + Math.min(9, recentClaims * 3);
  const health = Math.round(clamp(raw, 0, 100));
  const haze = clamp((70 - health) / 60);

  // Trail checkpoints come from the ledger, never from opening the app repeatedly.
  const savingDays = new Set(sv.map(t => sod(t.ts)));
  const savingDays7 = [...savingDays].filter(d => d >= w7).length;
  const over7 = last7days.filter(d => tracked(d) && !held(d)).length;
  const goalSteps = [0.05, 0.1, 0.25, 0.5, 0.75, 1].filter(p => S.reserveBase < S.goal.target * p);
  const reached = goalSteps.filter(p => reservePct >= p).length;
  const first = Math.min(ex[0]?.ts ?? Infinity, sv[0]?.ts ?? Infinity);
  const firstDay = Number.isFinite(first) ? sod(first) : Infinity;
  const clean = days.filter(d => d >= firstDay && tracked(d) && held(d)).length;
  const chapters = Number(isFinite(first)) + savingDays.size + clean + S.claims.length + reached;
  const solo = !!S.trail && !S.demo && !S.trail.count && !chapters && S.trail.road.at === null;
  const m = {
    cleanDays: clean, hasEntry: Number.isFinite(first),
    careBonus: careBonus(S.trail?.friend, t0), guardian: !!S.trail && stage(S.trail) >= 4,
    chapters, solo, queued, over7, savingDays7, savedToday: savingDays.has(t0),
    nextGoal: goalSteps[reached],
    now, t0, base, line: todayAllow, spentOn, held, tracked, allowOn: d => allow.get(d) ?? base,
    trees, plantings, level, nextLevel, treeUnit: unit, treesToSave,
    streak, history, under7, zeroDays7, loggedDays4,
    last7, save7, deposits7, ratio7, cat7, cat30, top, saveRate, late, lateFood, big, impulses, impulse7, daysSinceImpulse, lateNights3,
    saved, reserve, reservePct, lastSave, milestones,
    monthSpent, monthBudget, mStart, dim, dom, daysLeft, firstDom, pace, spentToday, todayAllow, safe,
    health, haze, owlCap: 3 * base, month: mo, status: {}, residents: [],
  };
  for (const sp of SPECIES) m.status[sp.id] = !solo && sp.test(m) && health >= 25 ? 'res' : S.seen[sp.id] ? 'gone' : 'locked';
  m.residents = SPECIES.filter(sp => m.status[sp.id] === 'res').map(sp => sp.id);
  return m;
}
const c7 = c => (EXPENSE_CATS.includes(c) ? c : 'Other');

/* ---------- period helpers, shared by the ledger and the Lookout ---------- */
export function periodRange(kind, now) {
  const t0 = sod(now), d = new Date(now);
  switch (kind) {
    case 'today': return [t0, addDays(t0, 1), 'today'];
    case 'yesterday': return [addDays(t0, -1), t0, 'yesterday'];
    case 'week': return [addDays(t0, -6), addDays(t0, 1), 'the last 7 days'];
    case 'last_week': return [addDays(t0, -13), addDays(t0, -6), 'the 7 days before that'];
    case 'month': return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), addDays(t0, 1), 'this month'];
    case 'last_month': return [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime(), 'last month'];
    case '30d': return [addDays(t0, -29), addDays(t0, 1), 'the last 30 days'];
    default: return [0, addDays(t0, 1), 'since you started'];
  }
}
export function entriesIn(S, from, to, f = () => true) {
  return S.txns.filter(t => t.ts >= from && t.ts < to && f(t));
}
export function spendIn(S, from, to, cat) {
  return entriesIn(S, from, to, t => t.type === 'expense' && (!cat || t.category === cat)).reduce((s, t) => s + t.amount, 0);
}
