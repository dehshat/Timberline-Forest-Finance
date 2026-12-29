// The approved tools. The model picks one and Timberline does the work here: it reads the records, checks every
// value, does the sums and hands back finished sentences. Nothing in this file changes any money.

import { BUILDINGS, FIXED, applyEdit, describeEdit } from '../engine/blueprint.js';
import { findSpot } from '../engine/layout.js';
import { addDays, longDay } from '../util.js';
import { MONTHS, goalIn, numbersIn } from './prompt.js';

const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const lower = s => s[0].toLowerCase() + s.slice(1);
export const hours = min => (min < 90 ? many(Math.max(1, Math.round(min)), 'minute') : `${Math.round(min / 6) / 10} hours`);
const answer = (tool, facts, plain, rows = [], action = null, more = {}) => ({ tool, facts, plain, rows, action, ...more });
const byMonth = (name, today) => { const m = MONTHS.indexOf(name) + 1; if (!m) return null; const y = Number(today.slice(0, 4)), now = Number(today.slice(5, 7)); return `${m > now ? y : y + 1}-${String(m).padStart(2, '0')}-01`; };
export const periodIn = t => (/\btoday\b|\bso far today\b/i.test(t) ? 'today' : /\bweek\b|seven days|7 days/i.test(t) ? 'week' : 'month');

// ctx: { run, view, fmt, focus (goal), bp and place for the world on screen, group (the shared world's summary) or null }
export function useTool(name, text, ctx, args = {}) {
  const { view: v, fmt, run } = ctx, n = numbersIn(text), named = goalIn(text, v?.goals?.map(g => g.name) || []), g = named ? v.goals.find(x => x.name === named) : ctx.focus;
  const noGoal = tool => answer(tool, ['There is no goal yet.'], 'There\'s no goal yet. Tell me what you\'re looking forward to and we can start one.', [], { label: 'Start a goal', go: 'wish' });
  switch (name) {
    case 'get_goal_progress': {
      if (!g) return noGoal(name); const p = Math.floor(g.permille / 10), f = [`${g.name}: ${fmt(g.saved)} saved of ${fmt(g.target)}, ${p}%.`], rows = [['Saved', fmt(g.saved)], ['Still needed', fmt(g.left)], ['Progress', `${p}%`]];
      if (g.left > 0) f.push(`Still needed: ${fmt(g.left)}.`); else f.push('It is fully saved.'); if (g.days > 0) { f.push(`${many(g.days, 'day')} left.`); rows.push(['Days left', String(g.days)]); } if (g.pace > 0) { f.push(`Lately about ${fmt(g.pace)} a week goes in.`); rows.push(['Lately, a week', fmt(g.pace)]); } if (g.onPace != null) f.push(g.onPace ? 'At this pace it is on time.' : `At this pace it is late. On time needs ${fmt(g.perWeek)} a week.`);
      return answer(name, f, g.left > 0 ? `${g.name} is ${p}% there, with ${fmt(g.left)} still to save.${g.onPace === false ? ` To be on time it needs ${fmt(g.perWeek)} a week.` : g.onPace ? ' At your usual pace it\'s on time.' : ''}` : `${g.name} is fully saved.`, rows, { label: `Open ${g.name}`, go: 'goal', arg: g.id });
    }
    case 'get_spending_summary': {
      const k = periodIn(text), m = v.month, from = k === 'today' ? v.today : k === 'week' ? addDays(v.today, -6) : `${v.today.slice(0, 8)}01`, t = run('categories', { from, to: v.today }).total, label = { today: 'Today', week: 'Last 7 days', month: 'This month' }[k], f = [`${label}: ${fmt(t)} spent.`], rows = [[label, fmt(t)]]; let tail = '';
      if (v.budget) { f.push(`The month's budget is ${fmt(m.budget)}. ${m.left >= 0 ? `${fmt(m.left)} is left` : `It is over by ${fmt(-m.left)}`} with ${many(m.daysLeft, 'day')} to go.`); rows.push(['Budget', fmt(m.budget)], [m.left >= 0 ? 'Left' : 'Over by', fmt(Math.abs(m.left))]); tail = m.left >= 0 ? ` You have ${fmt(m.left)} left of this month's budget.` : ` That puts the month ${fmt(-m.left)} past its budget.`; } else f.push('No monthly budget is set.');
      return answer(name, f, `${k === 'today' ? 'Today' : k === 'week' ? 'In the last seven days' : 'This month'} you've spent ${fmt(t)}.${tail}`, rows, v.budget ? { label: 'See the month', go: 'month' } : { label: 'Set a budget', go: 'budget' });
    }
    case 'get_category_breakdown': {
      const b = run('categories', {}), top = b.categories.filter(c => c.amount > 0).slice(0, 4); if (!top.length) return answer(name, ['Nothing has been recorded in the last 30 days.'], 'I don\'t have any spending from the last 30 days to look at yet.', [], { label: 'Add an expense', go: 'log' });
      const share = c => Math.round(c.amount * 100 / b.total); return answer(name, [`Last 30 days: ${fmt(b.total)} in total.`, `Biggest: ${top[0].cat} ${fmt(top[0].amount)}, ${share(top[0])}%.`, ...top.slice(1).map(c => `${c.cat} ${fmt(c.amount)}, ${share(c)}%.`)], `${top[0].cat} is the biggest at ${fmt(top[0].amount)}, ${share(top[0])}% of the last 30 days.${top[1] ? ` Then ${top[1].cat} at ${fmt(top[1].amount)}.` : ''}`, top.map(c => [c.cat, fmt(c.amount)]), { label: 'See the month', go: 'month' });
    }
    case 'calculate_purchase_impact': {
      const a = n.amounts[0]; if (!a) return answer(name, [], 'What does it cost? Give me the price and I\'ll work it out.', []); const item = args.item || itemIn(text), o = run('purchase', { amount: Math.round(a * 100), ...(g ? { goal: g.id } : {}) }), f = [`Price ${fmt(o.amount)}.`], rows = [['Price', fmt(o.amount)]]; let s;
      if (o.hasBudget) { f.push(`Left this month ${fmt(Math.max(0, o.monthLeft))}.`, o.fitsMonth ? 'It fits this month.' : `It is ${fmt(o.amount - o.monthLeft)} more than this month has left.`); rows.push(['Left this month', fmt(o.monthLeft)]); s = o.fitsMonth ? `It fits. After it you'd have ${fmt(o.monthLeft - o.amount)} left this month.` : `It's ${fmt(o.amount - o.monthLeft)} more than you have left this month.`; } else { f.push('No monthly budget is set, so it is unknown whether it fits.'); s = 'I can\'t say if it fits without a monthly budget.'; }
      if (o.days) { f.push(`Same as ${many(o.days, 'day')} of saving for ${o.goal}.`); rows.push([`Saving for ${o.goal}`, many(o.days, 'day')]); s += ` It equals ${many(o.days, 'day')} of saving for ${o.goal}.`; } if (o.workMinutes) { f.push(`${hours(o.workMinutes)} of work.`); rows.push(['Work', hours(o.workMinutes)]); }
      return answer(name, f, s, rows, { label: 'Think it over', go: 'think', arg: { name: item, amount: o.amount } });
    }
    case 'calculate_required_savings': {
      if (!g) return noGoal(name); const by = byMonth(n.months[0], v.today) || (g.by > v.today ? g.by : null); if (!by) return answer(name, [`${g.name} has no target date.`], `${g.name} has no date yet. Tell me a month, or set one on the goal.`, [], { label: 'Set a date', go: 'goal', arg: g.id });
      if (!g.left) return useTool('get_goal_progress', text, ctx); const r = run('required', { goal: g.id, by }), when = longDay(r.by), monthly = /month/i.test(text) && !/week/i.test(text), main = monthly ? `${fmt(r.perMonth)} a month` : `${fmt(r.perWeek)} a week`;
      return answer(name, [`${g.name} by ${when}: ${fmt(r.left)} left to save in ${many(r.days, 'day')}.`, `That is ${main}.`, ...(g.pace > 0 ? [`Lately ${fmt(g.pace)} a week goes in.`] : [])], `To have ${g.name} ready by ${when}, put away about ${main}. That covers the ${fmt(r.left)} that's left.`, [['By', when], ['Still needed', fmt(r.left)], ['A week', fmt(r.perWeek)], ['A month', fmt(r.perMonth)]], { label: `Open ${g.name}`, go: 'goal', arg: g.id });
    }
    case 'calculate_cutback': {
      const percent = n.percents[0] || 25, w = run('whatIf', { cat: args.category || 'Other', percent, ...(g ? { goal: g.id } : {}) }); if (!w.spent) return answer(name, [`No ${w.cat} spending is recorded in the last 30 days.`], `I have no ${w.cat} spending from the last 30 days, so there's nothing to cut there.`, []);
      const f = [`${w.cat} was ${fmt(w.spent)} in the last ${many(w.spanDays, 'day')}.`, `${percent}% less frees about ${fmt(w.monthly)} a month.`]; let s = `${percent}% less on ${w.cat} would free about ${fmt(w.monthly)} a month.`; if (w.sooner > 0) { f.push(`If all of it went to ${w.goal}, it would be ready ${many(w.sooner, 'day')} sooner.`); s += ` Put toward ${w.goal}, that's about ${many(w.sooner, 'day')} sooner.`; } f.push('This is an estimate, nothing has changed.');
      return answer(name, f, `${s} It's only a what-if.`, [[w.cat, fmt(w.spent)], [`${percent}% less`, `${fmt(w.monthly)} a month`], ...(w.sooner > 0 ? [[w.goal, `${many(w.sooner, 'day')} sooner`]] : [])]);
    }
    case 'get_pending_decisions': { const l = v.wants.filter(w => w.state === 'waiting'), due = l.filter(w => w.until <= v.today); return answer(name, l.length ? [`${many(l.length, 'thing')} on the waiting list.`, ...l.slice(0, 3).map(w => `${w.name}, ${fmt(w.amount)}.`)] : ['The waiting list is empty.'], l.length ? `You're still thinking about ${l.slice(0, 3).map(w => `${w.name} (${fmt(w.amount)})`).join(', ')}.${due.length ? ` The wait on ${due[0].name} is over.` : ''}` : 'Nothing is on your waiting list.', l.slice(0, 4).map(w => [w.name, fmt(w.amount)]), l.length ? { label: 'Open the list', go: 'wants' } : null); }
    case 'get_transaction_candidates': { const k = v.candidates.length; return answer(name, [k ? `${many(k, 'transaction')} to review. None is recorded yet.` : 'Nothing is waiting for review.'], k ? `${many(k, 'transaction')} ${k === 1 ? 'is' : 'are'} waiting for you. Nothing is recorded until you confirm it.` : 'Nothing is waiting for review.', [], k ? { label: 'Review', go: 'review' } : { label: 'Read a bank message', go: 'read' }); }
    case 'get_expedition_progress': {
      const s = ctx.group; if (!s) return answer(name, ['No shared world is open.'], 'Open a shared world first, then ask me again.', []); const f = [`${s.name} is ${Math.floor(s.readiness)}% ready.`, `${many(s.members, 'person')} in the group.`.replace('persons', 'people')], shown = s.shown || []; if (s.lastWeek != null) f.push(s.lastWeek > 0 ? `It moved ${s.lastWeek} points in the last 7 days.` : 'It has not moved in the last 7 days.'); if (shown.length) f.push(`Shared progress: ${shown.map(m => `${m.name} ${m.percent}%`).join(', ')}.`); if (s.hidden) f.push(`${many(s.hidden, 'person')} keep${s.hidden === 1 ? 's' : ''} theirs private.`.replace('persons', 'people'));
      return answer(name, f, `${s.name} is ${Math.floor(s.readiness)}% ready.${s.lastWeek === 0 ? ' It hasn\'t moved in the last week. Any one person putting something in will start it again.' : s.lastWeek > 0 ? ` It moved ${s.lastWeek} points this week.` : ''}`, [['Ready', `${Math.floor(s.readiness)}%`], ...(s.lastWeek != null ? [['Last 7 days', `${s.lastWeek} points`]] : [])], { label: 'Open the group', go: 'group' });
    }
    case 'generate_world_blueprint': return answer(name, [], 'That sounds like a place worth building. I\'ll show you what it could look like.', [], { label: 'Show me', go: 'wish', arg: text }, { now: true });
    case 'propose_world_modification': return change(ctx, args);
    default: return null;
  }
}
// The thing being bought, taken from the message rather than the model.
export function itemIn(text) { const t = String(text).replace(/[₹$£€]?\s?\d[\d,.]*\s*(k|lakhs?|rupees|rs|inr|dollars|pounds|euros)?\b/gi, ' ').replace(/\b(can|could|should|would|i|we|is|are|it|that|ok|okay|fine|alright|afford|buy|get|getting|a|an|the|for|of|costs?|costing|price|priced|purchase|there|to|thinking|about|be|will|worth|do|you|think|each|pair|this|my|at|rupees|rs|thoughts|doable|good|idea)\b/gi, ' ').replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ').trim(); const w = t.split(' ').slice(0, 3).join(' '); return w ? w[0].toUpperCase() + w.slice(1) : 'Something'; }

/* ---------- changing a world ---------- */
// Turns the model's choice into one edit, tries it on a copy, and returns it for the person to accept. It never applies it.
export function change({ bp, place = 'here' }, { change: op, what, other, spec }) {
  const tool = 'propose_world_modification', no = m => answer(tool, [], m, []); if (!bp) return no('Open one of your worlds first, then ask me again.'); const label = k => lower(BUILDINGS[k] || k); let e;
  if (op === 'add' || op === 'custom') {
    const near = other && (['behind', 'front', 'left', 'right', 'center', 'edge'].includes(other) || bp.buildings.includes(other) || bp.objects.some(o => o.asset === other)) ? other : 'front', at = findSpot(bp, near, 2) || findSpot(bp, 'behind', 1.6); if (!at) return no('There\'s no open ground left. Take something away first.');
    e = { op: 'add', object: { id: `o-${Date.now().toString(36)}`, asset: op === 'custom' ? 'custom' : what, ...at, scale: 1, ...(op === 'custom' ? { spec: { ...spec, kind: what }, label: `Your ${what}` } : {}) } };
  } else if (op === 'swap') e = { op: 'replace', from: what, to: other };
  else if (op === 'remove') { const o = [...bp.objects].reverse().find(x => x.asset === what), i = bp.buildings.indexOf(what); if (FIXED.includes(what)) return no(`The ${label(what)} stays. You can move it though.`); if (!o && i < 0) return no(`There's no ${label(what)} ${place}.`); e = o ? { op: 'remove', id: o.id } : { op: 'remove', id: `b:${what}:0` }; }
  else if (op === 'light') e = { op: 'light', style: what }; else if (op === 'animal') e = { op: 'wildlife', animal: what }; else return no('I didn\'t catch what to change. Try "add a waterfall by the cabin".');
  const r = applyEdit(bp, e); if (r.error) return no(r.error); const t = describeEdit(e, bp), by = e.object && other ? ({ behind: ' at the back', front: ' at the front', left: ' on the left', right: ' on the right', center: ' in the middle', edge: ' near the edge' }[other] || (bp.buildings.includes(other) ? ` by the ${label(other)}` : '')) : ''; const say = op === 'add' ? `I can put ${/s$/.test(BUILDINGS[what]) ? 'some' : 'a'} ${label(what).replace(/^the /, '')} ${place}${by}.` : op === 'custom' ? `I've drawn a ${what} to your description${by ? `, to go${by}` : ''}.` : `${t}.`; return answer(tool, [], `${say} Want to see it first?`, [], null, { edit: e, title: t });
}
