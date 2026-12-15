// The Lookout's replies. The intent model decides what is being asked; every figure is
// worked out here from the ledger, so answers are exact. Voice: dry, short, no exclamation marks.

import { gardenHint } from '../garden.js';
import { deliveries } from '../cabin.js';
import { ferryHint } from '../ferry.js';
import { plan, routeHint } from '../express.js';
import { dreamHint } from '../dream.js';
import { skyHint } from '../sky.js';
import { roadHint } from '../villages.js';
import { formName, evolution, friendName } from '../companion.js';
import { bond, trailHint } from './trail.js';
import { classify, modelMeta, normalize } from './nlu.js';
import { periodRange, entriesIn, healthWord } from '../model.js';
import { parseEntry, parseBankText, guessCat } from '../parse.js';
import { toINR, pct, plural, cap1, sum, dayLabel, addDays, DAY, word } from '../util.js';
import { MILESTONES, COVERS, EXPENSE_CATS } from '../catalog.js';
import { SPECIES, SPX } from '../species.js';
import { evalDir } from '../directives.js';
import { nearSpecies, COVER_NAMES } from '../dispatch.js';
import { canRemind } from '../native.js';

const MIN_P = 0.4;

/* ---------- slots ---------- */
const PERIODS = [
  [/\b(today|aaj|tonight|this morning|so far today)\b/, 'today'],
  [/\b(yesterday|last night|kal)\b/, 'yesterday'],
  [/\b(last|previous|pichle|pichhle) (week|hafte|hafta)\b/, 'last_week'],
  [/\b(last|previous|pichle|pichhle) (month|mahine|mahina)\b/, 'last_month'],
  [/\b(30|thirty) days\b/, '30d'],
  [/\b(this|is) (week|hafte|hafta)\b|\b(past|last) (7|seven) days\b|\bweek\b|\bweekend\b|\blately\b/, 'week'],
  [/\b(this|is) (month|mahine|mahina)\b|\bmonth\b|\bmonthly\b|\bdecember|january|february|march|april|may|june|july|august|september|october|november\b/, 'month'],
  [/\b(overall|in total|ever|all time|since i started|total|so far)\b/, 'all'],
];
export function periodOf(text) {
  const t = ' ' + normalize(text).replace(/\b0\b/g, '30') + ' ';
  for (const [rx, k] of PERIODS) if (rx.test(t)) return k;
  return null;
}
const CAT_SYN = {
  Food: /\b(food|grocer\w*|eating( out)?|khana|meals?|dining|restaurants?|kitchen)\b/,
  Transit: /\b(transport\w*|transit|travel|commut\w*|cabs?|taxis?|rides?)\b/,
  Shopping: /\b(shopping|clothes|shoes|stuff i bought)\b/,
  Bills: /\b(bills?|rent|utilities|emi)\b/,
  Fun: /\b(fun|entertainment|movies?|subscriptions?|going out)\b/,
  Health: /\b(health|medical|medicines?|doctors?|pharmacy)\b/,
  Other: /\b(other|misc\w*)\b/,
};
export function catOf(text) {
  const t = normalize(text);
  for (const [c, rx] of Object.entries(CAT_SYN)) if (rx.test(t)) return c;
  const g = guessCat(t);
  return g === 'Other' ? null : g;
}
const SP_WORDS = [['snow leopard', 'leopard'], ['leopard', 'leopard'], ['red panda', 'redpanda'], ['panda', 'redpanda'], ['fox', 'fox'], ['lomdi', 'fox'],
  ['eagle', 'eagle'], ['owl', 'owl'], ['ullu', 'owl'], ['bear', 'bear'], ['bhalu', 'bear'], ['stag', 'stag'], ['deer', 'stag'], ['hiran', 'stag'],
  ['otter', 'otter'], ['beaver', 'beaver'], ['heron', 'heron'], ['bagula', 'heron'], ['goat', 'goat'], ['bakri', 'goat'],
  ['hare', 'hare'], ['rabbit', 'hare'], ['bunny', 'hare'], ['khargosh', 'hare'], ['baaz', 'eagle'], ['tendua', 'leopard'], ['udbilav', 'otter']];
export function speciesOf(text) {
  const t = ' ' + normalize(text) + ' ';
  for (const [w, id] of SP_WORDS) if (new RegExp(`\\b${w}s?\\b`).test(t)) return id;
  return null;
}
function amountOf(text, S) {
  const p = parseEntry(text, null, S.goal.name);
  return p.valid ? toINR(p.amount, S.currency) : null;
}

/* ---------- small helpers ---------- */
const inWhen = label => (label.startsWith('the ') ? 'in ' + label : label);
const lc1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const whenOf = (ts, now) => { const l = dayLabel(ts, now); return l === 'Today' || l === 'Yesterday' ? l.toLowerCase() : 'on ' + l; };
const ZONE_AT = { meadow: 'in the meadow', ridge: 'on the ridge', lake: 'by the lake', summit: 'up on the summit' };
const ZONE_TO = { meadow: 'the meadow', ridge: 'the ridge', lake: 'the lake', summit: 'the summit' };
const goesUp = ms => `The ${ms.name.toLowerCase()} ${/s$/.test(ms.name) ? 'go' : 'goes'} up at ${pct(ms.at)}.`;
const YDAY = /\b(yesterday|kal|last night)\b/;
const snap = t => ({ id: t.id, ts: t.ts, amount: t.amount, type: t.type, category: t.category, note: t.note, source: t.source });
function catTotals(items) {
  const c = Object.fromEntries(EXPENSE_CATS.map(k => [k, 0]));
  for (const t of items) c[EXPENSE_CATS.includes(t.category) ? t.category : 'Other'] += t.amount;
  return c;
}
const SKY = h => (h >= 80 ? 'Clear skies over the valley' : h >= 60 ? 'Fair over the valley' : h >= 40 ? 'Light haze over the valley'
  : h >= 20 ? 'Heavy haze over the valley' : 'Smoke on the ridge');
function status(ctx) {
  const { M, fmt } = ctx;
  return M.safe >= 0 ? `${SKY(M.health)}, and ${fmt(M.safe)} left on today's line` : `${SKY(M.health)}, and today is ${fmt(-M.safe)} past the line`;
}
const nOf = (n, one, many = one + 's') => `${cap1(word(n))} ${n === 1 ? one : many}`;
const BANK_RX = /\b(debited|credited|a\/c|upi|txn|vpa|avl bal|neft|imps)\b/i;
let rot = 0;
const pick = a => a[(rot++) % a.length];

/* ---------- intents ---------- */
const I = {
  spend(ctx, text) {
    const { S, M, fmt } = ctx, cat = catOf(text);
    const per = periodOf(text) || (cat ? 'month' : 'week');
    const [from, to, label] = periodRange(per, M.now);
    const all = entriesIn(S, from, to, t => t.type === 'expense');
    const items = cat ? all.filter(t => t.category === cat) : all;
    const total = sum(items, t => t.amount), whole = sum(all, t => t.amount);
    if (!total) return { text: cat ? `Nothing on ${cat.toLowerCase()} ${inWhen(label)}.` : `Nothing spent ${inWhen(label)}. Quiet ledger.` };
    if (cat) {
      return {
        text: `${fmt(total)} on ${cat.toLowerCase()} ${inWhen(label)}, ${Math.round(total / whole * 100)}% of everything you spent.`,
        card: { type: 'entries', items: items.slice().sort((a, b) => b.amount - a.amount).slice(0, 5).map(snap) },
      };
    }
    return { text: `${fmt(total)} spent ${inWhen(label)}, across ${plural(items.length, 'entry', 'entries')}.`, card: { type: 'cats', cats: catTotals(items), total } };
  },

  safe_today(ctx, text) {
    const { S, M, fmt } = ctx, a = amountOf(text, S);
    if (a) {
      return M.safe - a >= 0
        ? { text: `${fmt(a)} fits. You'd still have ${fmt(M.safe - a)} on today's line.` }
        : { text: `${fmt(a)} would put today ${fmt(a - Math.max(0, M.safe))} past the line. Tomorrow's line would shrink to cover it.` };
    }
    if (M.safe < 0) return { text: `Today is ${fmt(-M.safe)} past the line. Tomorrow's line shrinks a little to cover it.` };
    return { text: `${fmt(M.safe)} left on today's line of ${fmt(M.todayAllow)}.` };
  },

  budget_left(ctx) {
    const { M, fmt } = ctx, left = M.monthBudget - M.monthSpent;
    if (left < 0) return { text: `The month is ${fmt(-left)} over budget. It resets on the 1st.` };
    return {
      text: `${fmt(left)} left this month, about ${fmt(left / M.daysLeft)} a day for the ${plural(M.daysLeft, 'day')} left.`,
      card: { type: 'stats', rows: [['Budget', fmt(M.monthBudget)], ['Spent', fmt(M.monthSpent)], ['Left', fmt(left)]] },
    };
  },

  on_track(ctx) {
    const { M, fmt } = ctx, frac = M.monthBudget ? M.monthSpent / M.monthBudget : 0, left = M.monthBudget - M.monthSpent;
    // The month the ledger starts in is prorated, so its pace counts from the start day.
    const first = M.firstDom > 1, gone = `${pct(M.pace)} of ${first ? 'your first month' : 'the month'} gone`;
    const card = { type: 'stats', rows: [['Spent', `${fmt(M.monthSpent)} of ${fmt(M.monthBudget)}`], [first ? 'First month' : 'Month', `${pct(M.pace)} gone`], ['Streak', plural(M.streak, 'day')]] };
    if (frac <= M.pace + 0.02) return { text: `On track. ${pct(frac)} of the budget is spent with ${gone}.`, card };
    if (frac <= 1) return { text: `Running ahead of the budget: ${pct(frac)} spent with ${gone}. ${fmt(left / M.daysLeft)} a day from here keeps it inside.`, card };
    return { text: `Past the month's budget by ${fmt(-left)}. The line resets on the 1st.`, card };
  },

  top_category(ctx, text) {
    const { S, M, fmt } = ctx, per = periodOf(text) || 'week';
    const [from, to, label] = periodRange(per, M.now);
    const items = entriesIn(S, from, to, t => t.type === 'expense'), total = sum(items, t => t.amount);
    if (!total) return { text: `Nothing spent ${inWhen(label)} to break down.` };
    const cats = catTotals(items), [top, v] = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
    return { text: `${top} leads ${inWhen(label)} at ${fmt(v)}, ${Math.round(v / total * 100)}% of spending.`, card: { type: 'cats', cats, total } };
  },

  biggest_expense(ctx, text) {
    const { S, M, fmt } = ctx, per = periodOf(text) || 'month';
    const [from, to, label] = periodRange(per, M.now);
    const items = entriesIn(S, from, to, t => t.type === 'expense').sort((a, b) => b.amount - a.amount);
    if (!items.length) return { text: `No spending ${inWhen(label)}.` };
    const t = items[0];
    return { text: `Biggest ${inWhen(label)}: ${fmt(t.amount)} on ${t.note}, ${whenOf(t.ts, M.now)}.`, card: { type: 'entries', items: items.slice(0, 3).map(snap) } };
  },

  recent_entries(ctx, text) {
    const { S, M } = ctx, per = periodOf(text);
    let items = S.txns;
    let lead = 'Latest on the ledger.';
    if (per) { const [from, to, label] = periodRange(per, M.now); items = entriesIn(S, from, to); lead = `Entries ${inWhen(label)}.`; }
    if (!items.length) return { text: 'Nothing on the ledger there yet.' };
    return { text: items.length > 6 ? `${lead} Showing the last six of ${items.length}.` : lead, card: { type: 'entries', items: items.slice(0, 6).map(snap) } };
  },

  compare_periods(ctx, text) {
    const { S, M, fmt } = ctx, t0 = M.t0;
    let a, b, la, lb;
    const startedAt = S.ledgerStart || 0;
    if (/month|mahin/.test(normalize(text))) {
      const elapsed = M.now - M.mStart, lmStart = periodRange('last_month', M.now)[0];
      if (startedAt > lmStart) return { text: "The ledger doesn't go back to last month yet, so there's nothing to compare against." };
      a = sum(entriesIn(S, M.mStart, M.now + 1, x => x.type === 'expense'), x => x.amount);
      b = sum(entriesIn(S, lmStart, lmStart + elapsed, x => x.type === 'expense'), x => x.amount);
      la = 'this month so far'; lb = 'over the same days last month';
    } else {
      a = sum(entriesIn(S, addDays(t0, -6), addDays(t0, 1), x => x.type === 'expense'), x => x.amount);
      b = sum(entriesIn(S, addDays(t0, -13), addDays(t0, -6), x => x.type === 'expense'), x => x.amount);
      la = 'in the last 7 days'; lb = 'the week before';
      if (startedAt > addDays(t0, -13)) return { text: `${fmt(a)} ${la}. The ledger is too new to have a week before it.` };
    }
    if (!b) return { text: `${fmt(a)} ${la}. Nothing on the ledger ${lb} to compare it with.` };
    const d = (a - b) / b;
    if (Math.abs(d) < 0.05) return { text: `${fmt(a)} ${la} against ${fmt(b)} ${lb}. About level.` };
    const change = a >= 2 * b ? `about ${word(Math.round(a / b))} times as much` : `${d > 0 ? 'up' : 'down'} ${Math.round(Math.abs(d) * 100)}%`;
    return { text: `${fmt(a)} ${la} against ${fmt(b)} ${lb}, ${change}.` };
  },

  daily_average(ctx, text) {
    const { S, M, fmt } = ctx, per = periodOf(text) || '30d';
    const [from, to, label] = periodRange(per, M.now);
    const total = sum(entriesIn(S, from, to, t => t.type === 'expense'), t => t.amount);
    const start = Math.max(from, M.t0 - M.history * DAY);
    const days = Math.max(1, Math.round((Math.min(to, M.t0 + DAY) - start) / DAY));
    return { text: `About ${fmt(total / days)} a day ${inWhen(label)}. Your base line is ${fmt(M.base)}.` };
  },

  savings_total(ctx, text) {
    const { S, M, fmt } = ctx, per = periodOf(text) || 'all';
    if (per === 'all') {
      return { text: `${fmt(M.saved)} logged as savings, plus ${fmt(S.reserveBase || 0)} from before. ${S.goal.name} stands at ${fmt(M.reserve)}.` };
    }
    const [from, to, label] = periodRange(per, M.now);
    const v = sum(entriesIn(S, from, to, t => t.type === 'saving'), t => t.amount);
    return { text: v ? `${fmt(v)} put away ${inWhen(label)}. ${S.goal.name} stands at ${fmt(M.reserve)}.` : `No deposits ${inWhen(label)}. ${S.goal.name} holds at ${fmt(M.reserve)}.` };
  },

  goal_progress(ctx) {
    const { S, M, fmt } = ctx, next = MILESTONES.find(ms => M.reservePct < ms.at);
    return {
      text: `${S.goal.name} is at ${fmt(M.reserve)} of ${fmt(S.goal.target)}, ${pct(M.reservePct)}. ${next ? goesUp(next) : 'The summit flag is up.'}`,
      acts: [{ label: 'Add savings', act: 'saveSheet' }],
    };
  },

  goal_eta(ctx) {
    const { S, M, fmt } = ctx, remaining = S.goal.target - M.reserve;
    if (remaining <= 0) return { text: 'Goal reached. The summit flag is up.' };
    const rate = sum(entriesIn(S, addDays(M.t0, -29), M.now + 1, t => t.type === 'saving'), t => t.amount) / 30;
    if (rate <= 0) return { text: "No deposits in the last 30 days, so there's no pace to measure yet. Even small ones set one.", acts: [{ label: 'Add savings', act: 'saveSheet' }] };
    const days = remaining / rate;
    const when = days < 14 ? plural(Math.ceil(days), 'day') : days < 120 ? `about ${plural(Math.round(days / 7), 'week')}` : `about ${plural(Math.round(days / 30), 'month')}`;
    return { text: `${fmt(remaining)} to go. At the last month's pace of ${fmt(rate * 30)}, that's ${when}.` };
  },

  save_tip(ctx, text) {
    const { S, M, fmt } = ctx, cat = catOf(text);
    if (cat) {
      const v = M.cat7[cat] || 0;
      return { text: v ? `${fmt(v)} on ${cat.toLowerCase()} in the last 7 days. A directive that caps it earns three seeds when it holds.` : `Nothing on ${cat.toLowerCase()} this week. Nothing to trim there.` };
    }
    if (M.lateFood.length >= 2) return { text: `${nOf(M.lateFood.length, 'late order')} in five days came to ${fmt(sum(M.lateFood, t => t.amount))}. That's the easiest line to trim.` };
    if (M.big.length) return { text: `${fmt(sum(M.big, t => t.amount))} went on ${word(M.big.length)} big unplanned ${M.big.length === 1 ? 'buy' : 'buys'} in five days. A day's wait before the next one usually settles it.` };
    if (M.top && M.last7 > 0 && M.top[1] / M.last7 > 0.4) return { text: `${M.top[0]} is ${Math.round(M.top[1] / M.last7 * 100)}% of this week's spending. A cap on it is the quickest saving on the board.` };
    if (M.safe > 0) return { text: `Today has ${fmt(M.safe)} of room. Moving some of it to ${S.goal.name} earns a seed for every ${fmt(M.treeUnit)}.`, acts: [{ label: 'Add savings', act: 'saveSheet' }] };
    return { text: 'A day with nothing spent resets more than it looks like. The bear comes down for those.' };
  },

  log_expense(ctx, text) {
    const { S, fmt } = ctx;
    const bank = /debited|credited|a\/c|upi|txn|vpa/i.test(text) ? parseBankText(text) : null;
    let e;
    if (bank && bank.type === 'income') return { text: 'That reads as money coming in. Only spending and savings go on this ledger.' };
    if (bank) e = { amount: toINR(bank.amount, bank.currency), type: bank.type, category: bank.category, note: bank.merchant };
    else {
      const p = parseEntry(text, null, S.goal.name);
      if (!p.valid) return { text: 'Didn\'t catch an amount. Try "240 coffee".' };
      if (p.type === 'saving') return I.log_saving(ctx, text);
      e = { amount: toINR(p.amount, S.currency), type: 'expense', category: p.category, note: p.note };
    }
    if (e.type === 'saving') return I.log_saving(ctx, text);
    if (YDAY.test(normalize(text))) e.ts = ctx.M.t0 - 12 * 36e5;
    return {
      text: `Log ${fmt(e.amount)} for ${bank ? e.note : e.note.toLowerCase()} under ${e.category.toLowerCase()}?`,
      card: { type: 'log', entry: e },
      acts: [{ label: 'Log it', act: 'log', arg: e }, { label: 'Change', act: 'edit', arg: text }],
    };
  },

  log_saving(ctx, text) {
    const { S, M, fmt } = ctx, p = parseEntry(text, 'Savings', S.goal.name);
    if (!p.valid) return { text: 'Didn\'t catch an amount. Try "500 saved".' };
    const amount = toINR(p.amount, S.currency), have = M.treeUnit - M.treesToSave;
    const trees = Math.floor((have + amount) / M.treeUnit + 1e-9);
    const note = /^(saved|savings|deposit)$/i.test(p.note) ? S.goal.name : p.note;
    const e = { amount, type: 'saving', category: 'Savings', note };
    if (YDAY.test(normalize(text))) e.ts = M.t0 - 12 * 36e5;
    return {
      text: `Add ${fmt(amount)} to ${S.goal.name}? ${trees ? `That earns ${trees === 1 ? 'a seed' : word(trees) + ' seeds'}. One sprouts per day.` : `${fmt(M.treesToSave - amount)} more after that earns the next seed.`}`,
      card: { type: 'log', entry: e },
      acts: [{ label: 'Add it', act: 'log', arg: e }, { label: 'Change', act: 'edit', arg: text }],
    };
  },

  undo_last(ctx) {
    const { S, M, fmt } = ctx, t = S.txns[0];
    if (!t) return { text: 'Nothing on the ledger to take back.' };
    return {
      text: `Last entry: ${fmt(t.amount)} for ${t.note}, ${whenOf(t.ts, M.now)}. Remove it?`,
      acts: [{ label: 'Remove it', act: 'remove', arg: t.id }, { label: 'Keep it', act: 'dismiss' }],
    };
  },

  streak(ctx) {
    const { M } = ctx, n = M.streak;
    const tail = n < 3 ? `${cap1(word(3 - n))} more and the fox comes back to the meadow.` : n < 7 ? 'The snow leopard wants seven.' : 'That is snow leopard country.';
    const head = !n ? 'No run going yet. Today can start one.' : n === 1 ? 'One day under the line so far.' : `${cap1(word(n))} days in a row under the line.`;
    return { text: `${head} ${tail}` };
  },

  forest_level(ctx) {
    const { M } = ctx, L = M.level, N = M.nextLevel;
    return { text: `Level ${L.n}, ${L.name.toLowerCase()}, with ${plural(M.trees, 'tree')}. ${N ? `${N.at - M.trees} more opens the ${N.name.toLowerCase()}.` : 'The trail continues beyond the summit.'}`, acts: [{ label: 'All levels', act: 'levels' }] };
  },

  grow_trees(ctx) {
    const { M, fmt } = ctx;
    return {
      text: `A day under the line plants one overnight, every ${fmt(M.treeUnit)} saved earns one seed, and a finished directive earns three. One seed sprouts each day. ${fmt(M.treesToSave)} to the next seed.`,
      acts: [{ label: 'Add savings', act: 'saveSheet' }, { label: 'Directives', act: 'tab', arg: 'forest' }],
    };
  },

  health(ctx) {
    const { M, fmt } = ctx;
    let drag = null;
    if (M.ratio7 > 1) drag = `spending ran ${pct(M.ratio7)} of the line this week`;
    else if (M.impulses) drag = `${plural(M.impulses, 'late order or big buy', 'late orders and big buys')} in five days`;
    else if (!M.streak) drag = 'no run of days under the line yet';
    else if (M.saveRate < 0.1) drag = 'not much went to savings this week';
    return {
      text: `Gauge reads ${M.health}%, ${lc1(healthWord(M.health))}. ${drag ? `Biggest drag: ${drag}.` : `Nothing pulling it down. ${fmt(M.safe > 0 ? M.safe : 0)} left today.`}`,
      acts: [{ label: 'What moves it', act: 'health' }],
    };
  },

  species_status(ctx, text) {
    const { M } = ctx, id = speciesOf(text);
    if (!id) return I.species_list(ctx);
    const sp = SPX[id], st = M.status[id], [, label] = sp.prog(M);
    const acts = [{ label: 'Field note', act: 'species', arg: id }];
    if (st === 'res') return { text: `${sp.name} is home ${ZONE_AT[sp.zone]}. It stays while this holds: ${lc1(sp.rule)}.`, acts };
    if (st === 'gone') return { text: `${sp.name} moved off. To bring it back: ${lc1(sp.rule)}. Right now: ${lc1(label)}.`, acts };
    return { text: `No ${sp.name.toLowerCase()} in the valley yet. What brings it in: ${lc1(sp.rule)}. Right now: ${lc1(label)}.`, acts };
  },

  species_list(ctx) {
    const { M } = ctx, names = M.residents.map(id => SPX[id].name.toLowerCase());
    const near = nearSpecies(M);
    if (!names.length) return { text: `No wildlife in the valley right now.${near ? ' ' + near : ''}`, acts: [{ label: 'Field guide', act: 'tab', arg: 'guide' }] };
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    return { text: `${names.length} of 12 species home: ${list}.`, acts: [{ label: 'Field guide', act: 'tab', arg: 'guide' }] };
  },

  encounter(ctx) {
    const { S } = ctx, a = S.enc.active;
    if (!a) return { text: 'Nothing on the move right now. Animals make a run for it up to three times a day while the valley is open.' };
    const c = COVERS.find(x => x.id === a.cover);
    return { text: `Tracks lead toward ${ZONE_TO[a.zone] || 'the trees'}. Look for the ${COVER_NAMES[c?.kind] || 'brush'} that moves.`, acts: [{ label: 'Follow the tracks', act: 'track' }] };
  },

  directives(ctx) {
    const { S, M, fmt } = ctx, ev = S.directives.map(d => evalDir(d, M, S, fmt));
    const ready = ev.filter(e => e.done).length;
    return {
      text: `${ready ? `${cap1(word(ready))} ready to claim.` : 'None ready yet.'} Each one earns three seeds.`,
      card: { type: 'stats', rows: ev.map(e => [e.title, e.done ? 'Done' : e.label]) },
      acts: [{ label: 'Open the forest', act: 'tab', arg: 'forest' }],
    };
  },

  late_night(ctx) {
    const { M, fmt } = ctx, n = M.late.length;
    if (!n) return { text: 'No late-night orders in the last five days. Food, shopping or fun after 22:00 counts.' };
    return { text: `${nOf(n, 'late order')} in the last five days, ${fmt(sum(M.late, t => t.amount))} in all. The heron stays away while they keep coming.`, card: { type: 'entries', items: M.late.slice(0, 5).map(snap) } };
  },

  impulse(ctx) {
    const { M, fmt } = ctx;
    const rule = `An impulse buy is shopping or fun over ${fmt(1.5 * M.base)}.`;
    return { text: M.impulse7 ? `${nOf(M.impulse7, 'impulse buy')} in the last 7 days. ${rule}` : `No impulse buys in the last 7 days. ${rule}` };
  },

  greeting(ctx) { return { text: `Lookout here. ${status(ctx)}.` }; },
  how_are_you(ctx) { return { text: `Quiet up here. ${status(ctx)}.` }; },
  thanks() { return { text: pick(['Copy that.', "Anytime. I'm up here all day.", 'Roger.', 'Noted.']) }; },
  help() { return { text: 'Ask about spending, your budget, savings, the forest or the wildlife. You can log from here too, like "240 coffee" or "500 saved".' }; },
  about_privacy() { return { text: 'I run on this phone, and the app has no network access. Nothing you type or log leaves it.', acts: [{ label: 'How it works', act: 'aiInfo' }] }; },
  who_are_you() { return { text: 'The Lookout on CH-04. I watch the valley from the tower and read the ledger you keep here.' }; },
  settings_budget() { return { text: 'Budget, goal and currency are in settings.', acts: [{ label: 'Open settings', act: 'settings' }] }; },
  reminder() {
    return canRemind()
      ? { text: 'I can call in once each evening, at a time you pick.', acts: [{ label: 'Open settings', act: 'settings' }] }
      : { text: 'Evening check-ins work in the Android app.' };
  },
  share() { return { text: 'I can draw a postcard of the valley. It leaves out every amount.', acts: [{ label: 'Make a postcard', act: 'share' }] }; },

  out_of_scope(ctx, text) {
    const t = normalize(text);
    if (/\b(bank|balance|upi|send money|transfer|pay my|atm)\b/.test(t)) return { text: "I only see what you log here. There's no bank connection, on purpose." };
    if (/\b(invest|stocks?|crypto|bitcoin|mutual funds?|loan|tax|credit score|fd)\b/.test(t)) return { text: "No investment or tax calls from this tower. I can tell you what you've saved." };
    if (/\b(weather|rain|mausam|forecast)\b/.test(t)) return { text: "Can't get forecasts up here. I can read your ledger though." };
    return { text: 'Out of range from up here. I read the ledger and watch the valley, nothing else.' };
  },
};

/* ---------- entry points ---------- */
export function respond(text, ctx) {
  const raw = String(text || '').trim();
  if (!raw) return { text: 'Go ahead.' };
  // A pasted bank or UPI message is always an entry to log, whatever the wording.
  if (BANK_RX.test(raw) && /\d/.test(raw)) return { ...I.log_expense(ctx, raw), intent: 'log_expense', p: 1 };
  if (ctx.S.trail && !/\d/.test(raw)) {
    const { S, M } = ctx;
    if (/\b(savings? plan|save (each|per) week|weekly savings?|target date|goal date)\b/i.test(raw)) {
      return { text: plan(S,M).line, acts: [{label:'Savings plan',act:'goalPlan'}], intent:'goal_plan', p:1 };
    }
    if (!S.demo && /\b(pocket gardens?|small savings? goals?|garden visitors?)\b/i.test(raw)) {
      return {text:gardenHint(S,M),acts:[{label:'Pocket Gardens',act:'gardens'}],intent:'gardens',p:1};
    }
    if (/\b(weekly letter|week in review|letter from my companion)\b/i.test(raw)) {
      return {text:'Your letter covers seven days including today. Blank days have no entries.',acts:[{label:'Weekly letter',act:'weekLetter'}],intent:'week_letter',p:1};
    }
    if (!S.demo && /\b(cozy cabin|cosy cabin|my cabin|cabin parcels?|decorate)\b/i.test(raw)) {
      const parcels=deliveries(S,M);
      const next=parcels.find(p=>!p.opened);
      const text=parcels.some(p=>p.ready)?'A parcel is ready in your cabin.':next?next.hint+' to unlock '+next.name+'.':'Every cabin parcel is open. Try a different look.';
      return {text,acts:M.hasEntry||S.trail.cabin?[{label:'Cozy Cabin',act:'cabin'}]:[],intent:'cabin',p:1};
    }
    if (/\b(star ferry|next crossing|island postcards?|lantern puzzle)\b/i.test(raw)) {
      return {text:ferryHint(S,M), acts:[{label:S.trail.friend.leaves?.length===7?'Star Ferry':'Wishing Tree',act:'ferry'}],intent:'ferry',p:1};
    }
    if (/\b(canopy express|railway|next station|train ride|catch the train|rail puzzle)\b/i.test(raw)) {
      return { text: routeHint(S.trail,M)+' Your checkpoints stay available for every journey.', acts: [{label:'Canopy Express',act:'express'}], intent:'express', p:1 };
    }
  }
  if (ctx.S.trail && /\b(dreams?|dream hollow|lullab(y|ies)|hatch|forest spirits?)\b/i.test(raw) && !/\d/.test(raw)) {
    return { text: dreamHint(ctx.S.trail, ctx.M) + ' Every six meetings make a lullaby.', acts: [{label:'Open Dream Hollow', act:'dream'}], intent:'dream', p:1 };
  }
  if (ctx.S.trail && /\b(guardians?|constellations?|fifth light|star charts?|sky watch)\b/i.test(raw) && !/\d/.test(raw)) {
    return { text: skyHint(ctx.S.trail,ctx.M) + ' Each chart reveals a sky guardian. You can also earn one bonus chart a day through camp activities.', acts: [{label:'Open the sky',act:'sky'}], intent:'sky',p:1 };
  }
  if (ctx.S.trail && /\b(villages?|lantern road|willow ferry|cider mill|blue haven|star hill|passport|deliveries|letters?)\b/i.test(raw) && !/\d/.test(raw)) {
    return { text: roadHint(ctx.S.trail,ctx.M) + ' Checkpoints also open chapters. Visiting a village keeps every chapter available.', acts: [{ label: 'Open Lantern Road', act: 'road' }], intent: 'road', p: 1 };
  }
  if (ctx.S.trail && /\b(evolve|evolution|camp|pet|feed|play with|bond)\b/i.test(raw) && !/\d/.test(raw)) {
    const { S, M } = ctx, t = S.trail, next = evolution(t, M);
    const status = !next ? 'You’ve reached the last form.' : next.ready ? `You can evolve into ${next.name} now.` : next.hint;
    return { text: `${formName(t)} has a ${bond(M,t.id).trust}% bond with you. ${status} Spend time together at camp.`, acts: [{ label: 'Visit camp', act: 'companion' }], intent: 'companion', p: 1 };
  }
  if (/\b(story|chapters?|companion|echo trail|bond|next checkpoint)\b/i.test(raw) && !/\d/.test(raw)) {
    const { S, M } = ctx;
    const t = S.trail;
    const line = t ? `${friendName(t)} is ${bond(M, t.id).mood}. ` : '';
    return { text: line + trailHint(S, M), acts: [{ label: 'Echo Trail', act: 'trail' }], intent: 'story', p: 1 };
  }
  let { intent, p } = classify(raw);
  if (p < MIN_P) {
    // Low confidence: fall back on what the message names before giving up.
    if (speciesOf(raw)) intent = 'species_status';
    else if (raw.split(/\s+/).length <= 5 && parseEntry(raw, null, ctx.S.goal.name).valid) intent = 'log_expense';
    else return { text: 'Static on that one. Try asking about spending, savings, the forest or the wildlife.', intent: null, p };
  }
  const h = I[intent] || I.out_of_scope;
  return { ...h(ctx, raw), intent, p };
}

export function suggestions(ctx) {
  const { S, M } = ctx, out = [];
  if (S.enc.active) out.push('Where did it go?');
  if (S.trail) out.push('How do I unlock the next chapter?', 'How do I evolve?', 'Which village is next?', 'How do I meet a guardian?', 'How do I hatch a forest spirit?');
  if (!S.txns.length) out.push('How do I log?');
  out.push('How much can I spend today?');
  out.push('Where did my money go this week?');
  let near = null;
  for (const sp of SPECIES) {
    if (M.status[sp.id] === 'res') continue;
    const [pp] = sp.prog(M);
    if (!near || pp > near[1]) near = [sp, pp];
  }
  if (near) out.push(`How do I get the ${near[0].name.toLowerCase()}?`);
  out.push('Am I on track this month?');
  out.push('When will I reach my goal?');
  out.push('How do I grow more trees?');
  return out.slice(0, 6);
}

export function modelInfo() {
  return {
    ...modelMeta(),
    examples: ['How much on food this week?', 'Can I afford 400 today?', 'Where did the fox go?', 'Am I spending more than last week?', '240 coffee', 'Paise kaise bachaye?'],
  };
}
