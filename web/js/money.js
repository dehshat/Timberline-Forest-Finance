// Everything the app says about money is worked out here, from the ledger, with no side effects.

import { CURRENCY, FIXED } from './rules.js';
import { addDays, clamp, dayOf, daysBetween, daysInMonth, domOf, monthOf, round2 } from './util.js';

export function fmt(n, cur = 'INR') {
  const c = CURRENCY[cur] || CURRENCY.INR, v = Math.abs(n) >= 100 || Number.isInteger(round2(n)) ? Math.round(n) : round2(n);
  const dec = Number.isInteger(v) ? 0 : 2;
  return (v < 0 ? '-' : '') + c.sym + Math.abs(v).toLocaleString(c.locale, { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
const sum = a => round2(a.reduce((t, e) => t + e.amount, 0));
export const spends = S => S.entries.filter(e => e.type === 'spend');
export const flexible = e => e.type === 'spend' && !FIXED.includes(e.cat);

/* ---------- budget ---------- */
// The month you start in only gets the share of budget for the days that were left.
export function monthBudget(S, day) {
  if (!S.budget) return 0;
  if (monthOf(day) !== monthOf(S.startDay)) return S.budget;
  const n = daysInMonth(day);
  return round2(S.budget * (n - domOf(S.startDay) + 1) / n);
}
const inMonth = (S, day) => S.entries.filter(e => flexible(e) && monthOf(e.day) === monthOf(day) && e.day >= S.startDay);
export const spentOn = (S, day) => sum(S.entries.filter(e => flexible(e) && e.day === day));
// What's left of the month, shared equally over the days left, fixed at the start of the day.
export function dailyLine(S, day = dayOf()) {
  const before = sum(inMonth(S, day).filter(e => e.day < day));
  return Math.max(0, round2((monthBudget(S, day) - before) / (daysInMonth(day) - domOf(day) + 1)));
}
export const leftToday = (S, day = dayOf()) => round2(dailyLine(S, day) - spentOn(S, day));
export const underLine = (S, day) => spentOn(S, day) <= dailyLine(S, day) + 0.005;
export function month(S, day = dayOf()) {
  const all = S.entries.filter(e => monthOf(e.day) === monthOf(day));
  const flex = inMonth(S, day), budget = monthBudget(S, day), spent = sum(flex);
  const first = monthOf(day) === monthOf(S.startDay) ? domOf(S.startDay) : 1, days = daysInMonth(day) - first + 1;
  return {
    budget, spent, left: round2(budget - spent), bills: sum(all.filter(e => e.type === 'spend' && !flexible(e))), saved: sum(all.filter(e => e.type === 'save')),
    planned: round2(budget * (domOf(day) - first + 1) / days), daysLeft: daysInMonth(day) - domOf(day) + 1,
  };
}
// 0 is clear air. It reaches 1 when spending runs 60% past plan. The slack keeps one early big shop from mattering.
export function haze(S, day = dayOf()) {
  const m = month(S, day);
  if (!m.budget) return 0;
  return clamp((m.spent - m.planned - m.budget * 0.05) / (Math.max(m.planned, m.budget * 0.2) * 0.6));
}
export function byCategory(S, from, to) {
  const t = {};
  for (const e of spends(S)) if (e.day >= from && e.day <= to) t[e.cat] = round2((t[e.cat] || 0) + e.amount);
  return Object.entries(t).map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount);
}

/* ---------- goals ---------- */
export const activeGoal = S => S.goals.find(g => g.id === S.goalId) || null;
export const savedFor = (S, g) => (g ? Math.max(0, round2((g.base || 0) + sum(S.entries.filter(e => e.type === 'save' && e.goalId === g.id)))) : 0);
export const goalPct = (S, g) => (g ? clamp(savedFor(S, g) / g.target * 100, 0, 100) : 0);
export function goalPlan(S, g, day = dayOf()) {
  const saved = savedFor(S, g), left = Math.max(0, round2(g.target - saved)), days = g.by ? daysBetween(day, g.by) : null;
  const span = clamp(daysBetween(dayOf(g.createdAt), day) + 1, 7, 28), from = addDays(day, 1 - span);
  const recent = sum(S.entries.filter(e => e.type === 'save' && e.goalId === g.id && e.day >= from && e.day <= day));
  const perDay = Math.max(0, recent / span);
  const eta = left === 0 ? day : perDay > 0 && left / perDay < 3650 ? addDays(day, Math.ceil(left / perDay)) : null;
  return {
    saved, left, pct: goalPct(S, g), days, eta, perWeek: round2(perDay * 7),
    needWeek: left === 0 ? 0 : days === null ? null : days <= 0 ? left : round2(left / Math.max(1, days) * Math.min(7, days)),
    onPace: left === 0 ? true : eta && g.by ? eta <= g.by : null,
  };
}
// Trimming the largest flexible category by 10% and saving the difference: how much sooner is the goal reached?
export function lever(S, g, day = dayOf()) {
  if (!g) return null;
  const span = clamp(daysBetween(S.startDay, day) + 1, 1, 30);
  if (span < 7) return null;
  const top = byCategory(S, addDays(day, 1 - span), day).find(c => !FIXED.includes(c.cat));
  const p = goalPlan(S, g, day);
  if (!top || !p.left) return null;
  const extra = top.amount / span * 0.1, monthly = round2(extra * 30), perDay = p.perWeek / 7;
  if (monthly < g.target * 0.001) return null;
  const now = perDay > 0 ? p.left / perDay : null, then = p.left / (perDay + extra);
  return { cat: top.cat, monthly, sooner: now === null ? null : Math.floor(now - then), days: Math.ceil(then) };
}
