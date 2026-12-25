// Reads an offer before anyone pays for it. Finds the price, the words doing the selling, and what the thing
// costs in days of the goal. Everything here runs on the phone, from text the person typed, pasted or shared.

import { activeGoal, fmt, goalPlan } from './money.js';
import { trickById } from './tricks.js';
import { cap1, dayOf, round2 } from './util.js';

/* ---------- the words that sell ---------- */
// trick is the id of the same trick at the Fair. pull files it under what usually sells to you.
const R = (key, rx, why, next, o = {}) => ({ key, rx, why, next, ...o });
export const RULES = [
  R('phish', /(account|card|kyc|sim|wallet|service)[^.\n]{0,40}\b(blocked|suspended|deactivated|expired?|disconnected|on hold)\b|\b(update|complete|verify) (your )?(kyc|pan|account|bank|details)\b|\bshare (the |your )?otp\b/i, 'It scares you so that you act before you think. Real banks don\'t send links to fix an account.', 'Don\'t tap the link or call the number. Open the bank\'s own app and look there.', { trick: 'kyc', scam: 1 }),
  R('parcel', /\b(parcel|package|delivery|shipment|courier)\b[^\n]{0,60}\b(held|on hold|failed|unpaid|customs|re-?deliver|reschedule)\b/i, 'The fee is tiny so that you don\'t question it. Your card number is what they came for.', 'Check the order in the shop\'s own app. Never pay through the message.', { trick: 'parcel', scam: 1 }),
  R('prize', /\b(you('ve| have)? (been )?(won|selected)|lucky (draw|winner)|lottery|claim (your )?(prize|reward))\b/i, 'You can\'t win a draw you never entered. The prize is there so you\'ll pay to collect it.', 'Close it. Nobody charges a fee to give money away.', { name: 'A prize you never entered for', scam: 1 }),
  R('surething', /\b(guaranteed|assured|fixed|risk[- ]?free) (returns?|profits?|income)\b|\bdouble your money\b|\b\d+(\.\d+)?% (a|per|every) (day|week|month)\b[^\n]{0,20}\b(returns?|profits?)\b/i, 'High, steady and safe never come together. When someone promises all three, the money usually comes from the next person to join.', 'Ask where the return comes from. If the answer is long, that\'s the answer.', { trick: 'surething', scam: 1 }),
  R('taskjob', /\b(work from home|part[- ]?time job)\b[^\n]{0,80}\b(daily|per day|a day)\b/i, 'Easy money comes first, a deposit comes second, and then the chat goes quiet.', 'A job pays you. If it asks for money, it isn\'t a job.', { trick: 'taskjob', scam: 1 }),
  R('oldprice', /\b(was|m\.?r\.?p\.?|list price|rrp|originally|regular price)[\s:.*-]*(₹|rs\.?|inr|\$|€|£)\s?[\d,.]+|\b(up ?to|flat|extra|min\.?)?\s*\d{1,2}\s?% (off|discount)\b|\bsave\s*(₹|rs\.?|\$|€|£)\s?[\d,.]+/i, 'The bigger number is there to make this one look small. It tells you nothing about what the thing is worth.', 'Cover the old price. Would you pay what\'s left?', { trick: 'oldprice', pull: 'sale' }),
  R('countdown', /\b(ends? (in|today|tonight|soon|at midnight|on \w+)|today only|tonight only|last (day|chance)|limited[- ]time|lightning deal|deal of the day|flash sale|hurry|offer (valid|expires)|expires? (in|today|soon)|don'?t miss)\b/i, 'A deadline makes waiting feel like losing. It also stops you looking anywhere else.', 'Look again in three days. If there\'s a new deadline, there was never an old one.', { trick: 'countdown', pull: 'ends' }),
  R('lowstock', /\b(only|just) \d+ (left|remaining)\b|\b(few|limited) (left|stock|pieces|seats|units|slots)\b|\b(selling|going) fast\b|\balmost (gone|sold out)\b|\bwhile (stocks?|supplies) lasts?\b|\blast (few|piece|one|pair)\b/i, 'Things feel more valuable when they\'re running out, and only the seller can see the shelf.', 'Would you want it if there were two hundred?', { trick: 'lowstock', pull: 'ends' }),
  R('viewers', /\b\d[\d,.]*k?\+? (people|others|shoppers|customers) (are |have )?(looking|viewing|watching|bought|ordered|added)\b|\b[\d,.]+k?\+? (bought|sold)\b|\bin high demand\b/i, 'It turns a quiet choice into a race. You can\'t check the number, and they aren\'t buying it for you.', 'None of them know what\'s in your cupboard.', { trick: 'viewers', pull: 'crowd' }),
  R('popular', /\b(best ?sellers?|most popular|trending|#1|no\.? ?1|top[- ]rated|must[- ]have|everyone('s| is)|viral|loved by|customer favou?rite)\b/i, 'When you aren\'t sure, you do what others seem to do. The label is put where the shop needs it.', 'Decide what you need first. Then see if this is it.', { trick: 'popular', pull: 'crowd' }),
  R('expert', /\b(clinically (proven|tested)|doctor[- ]recommended|dermatologist|scientifically|experts? (say|recommend)|as seen (on|in))\b/i, 'It borrows trust from someone who isn\'t in the room and isn\'t named.', 'Ask who tested it, and who paid them.', { trick: 'expert', pull: 'crowd' }),
  R('pieces', /\b(no[- ]cost emi|emi|pay later|pay in \d|bnpl|instal?ments?|0% (interest|finance))\b|(₹|rs\.?|\$|€|£)\s?[\d,.]+\s*(\/|per|a|p\.?)\s?(mo\b|month|mth)/i, 'Cut into pieces, a price stops feeling like a price. You check whether the month fits and never see the total.', 'Multiply it out. The full amount is what you pay.', { trick: 'pieces', pull: 'easy' }),
  R('threshold', /\bfree (delivery|shipping)\b[^\n]{0,30}\b(over|above|from|orders?|on)\b|\badd (₹|rs\.?|\$|€|£)\s?[\d,.]+ (more|to)\b|\b(minimum|min\.?) (order|purchase|cart)\b/i, 'You buy something extra to avoid a smaller fee. The line sits just above what most people have in the basket.', 'Compare the two totals, with delivery and with the extra thing.', { trick: 'threshold', pull: 'sale' }),
  R('twoforone', /\bbuy (\d|one|two|any \d) ?,?(and )?get (\d|one|two)\b|\bbogo\b|\b\d (for|at) (the price of )?\d\b(?![\d,.])|\bbuy more\b/i, 'The saving only counts if you wanted more than one. Otherwise you\'ve paid for a second to feel good about the first.', 'How many did you come for?', { trick: 'twoforone', pull: 'sale' }),
  R('bundle', /\b(combo|bundle|value pack|frequently bought together|complete the (look|set))\b/i, 'The saving is worked out on things you weren\'t going to buy.', 'Price the one thing you came for, on its own.', { trick: 'bundle', pull: 'sale' }),
  R('gift', /\bfree (gift|\w+ with)\b|\bcomplimentary\b|\bfreebie\b/i, 'Free feels different from cheap, so you stop working out what the whole thing costs.', 'Take the gift away. Is the rest still worth it?', { trick: 'gift', pull: 'sale' }),
  R('trial', /\bfree trial\b|\bfirst (month|week|\d+ days?) (free|for)\b|\bauto[- ]?renew|\brenews? (at|automatically)\b|\bcancel any ?time\b|\bfree for \d+/i, 'It\'s free until you forget. Forgetting is what it\'s built for.', 'Set your own reminder for two days before it renews, or don\'t start.', { trick: 'trial', pull: 'easy' }),
  R('points', /\b(cash ?back|reward points?|super ?coins?|earn \d[\d,]* (points|coins)|points? (expire|expiring))\b/i, 'Points feel like yours, so you spend real money to look after them.', 'Would you buy it for the full price with no points?', { trick: 'points', pull: 'sale' }),
  R('chosen', /\b(just|only|specially|exclusive(ly)?) for you\b|\bexclusive (offer|deal|access|price)\b|\binvite[- ]only\b|\bmembers? only\b/i, 'Being picked feels like a favour, and favours are hard to turn down. The same message went to a list.', 'Ask what the price is for somebody who wasn\'t picked.', { name: 'The offer just for you', pull: 'crowd' }),
  R('pricelock', /\bprices? (goes|go|going|will go|increases?|rises?) up\b|\block (in )?(this|your|the) price\b|\bprice (hike|increase)\b/i, 'Nobody offered to raise it until they offered not to.', 'Ask what it costs over a year. Is it worth that?', { trick: 'pricelock', pull: 'ends' }),
  R('deserve', /\b(treat yourself|you deserve|because you'?re worth|go on\b|spoil yourself|me[- ]time)\b/i, 'It answers a tired day with a parcel. The parcel comes on Thursday and the day is still tired.', 'What would help tonight that isn\'t for sale?', { name: 'You deserve it', pull: 'tired' }),
  R('drip', /\b(convenience|handling|platform|processing|service|booking|packaging) (fee|charge)s?\b|(\b(excl(uding|\.)?|plus)|\+) ?(taxes|tax|gst|vat|fees)\b/i, 'The first price brings you in, and the rest turns up when going back feels like too much work.', 'Wait for the last screen before you decide it\'s cheap.', { trick: 'drip', pull: 'sale' }),
].map(r => ({ ...r, name: r.name || trickById(r.trick).name }));
const CHARM = { key: 'charm', name: trickById('charm').name, trick: 'charm', why: 'You read from the left, so the first digit sets the size of the number before you reach the end.', next: 'Round it up and say the bigger number.', pull: 'sale' };

export const RULE_KEYS = [...RULES, CHARM].map(r => r.key), ruleBy = k => [...RULES, CHARM].find(r => r.key === k);
// Which kind of pull each trick at the Fair is.
export const PULL_OF = Object.fromEntries([...RULES, CHARM].filter(r => r.trick && r.pull).map(r => [r.trick, r.pull]));

/* ---------- the price ---------- */
const NUM = '(\\d[\\d,]*(?:\\.\\d{1,2})?)(\\s?k\\b|\\s?lakhs?\\b|\\s?lacs?\\b)?';
const AMT = new RegExp(`(?:₹|\\brs\\.?|\\binr|\\$|\\busd|€|\\beur|£|\\bgbp)\\s?${NUM}|\\b${NUM}\\s?(?:rupees|rs\\b|inr|usd|dollars|euros?|€|£|pounds|/-)`, 'gi');
const value = (n, u = '') => { const v = parseFloat(n.replace(/,/g, '')); return /l/i.test(u) ? v * 1e5 : /k/i.test(u) ? v * 1000 : v; };
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|in|net|org|co|me|link|shop)\/\S*/gi;

export function readOffer(input) {
  const text = String(input || '').slice(0, 2000).trim(), bare = text.replace(LINK, m => ' '.repeat(m.length)), out = { text, price: 0, was: 0, monthly: 0, months: 0, total: 0, name: '', hits: [], scam: false };
  if (!text) return out;
  const found = []; let at = null;
  for (const m of bare.matchAll(AMT)) {
    const v = value(m[1] || m[3], m[2] || m[4]); if (!(v > 0) || v >= 1e9) continue;
    const pre = bare.slice(Math.max(0, m.index - 26), m.index).toLowerCase(), post = bare.slice(m.index + m[0].length, m.index + m[0].length + 22).toLowerCase();
    const kind = /(was|m\.?r\.?p\.?|list price|rrp|originally|regular price|usually|instead of|worth)[\s:.*-]*$/.test(pre) ? 'was'
      : /^\s*(\/|per|a|p\.?)\s?(mo\b|month|mth|m\b)|^\s*(x|×)\s?\d/.test(post) || /\bemi( of| from| at| starting)?( at| from)?[\s:]*$/.test(pre) ? 'monthly'
        : /(above|over|orders? of|minimum|min\.?|save|cash ?back( of)?|upto|up to|flat|earn|win|discount( of)?|add|fee|charge|delivery)[\s:]*$/.test(pre) || /^\s*(off|cash ?back|discount|more|fee|delivery|shipping)\b/.test(post) ? 'other' : 'price';
    found.push({ v, kind, i: m.index, n: m[0].length });
  }
  const prices = found.filter(f => f.kind === 'price'), was = found.find(f => f.kind === 'was'), mon = found.find(f => f.kind === 'monthly');
  if (!was && prices.length > 1 && /% ?off/i.test(bare)) { const two = prices.slice(0, 2).sort((a, b) => a.v - b.v); if (two[0].v < two[1].v) { at = two[0]; out.was = two[1].v; } }
  at ||= prices[0] || null; if (was) out.was = was.v;
  if (mon) { out.monthly = mon.v; const k = bare.match(/(\d{1,2})\s?-?(?:months?|mths?|emis?|instal?ments?|payments?)\b/i) || bare.match(/(?:x|×)\s?(\d{1,2})\b/i); out.months = k ? Math.min(99, Number(k[1])) : 0; out.total = round2(out.monthly * (out.months || 12)); }
  // Typed by hand with no symbol: "1499", "shoes 1499", "1.5k jacket".
  if (!found.length && bare.length < 70) { const ns = [...bare.matchAll(new RegExp(`(?<![\\w.])${NUM}(?![\\w%])`, 'gi'))]; if (ns.length === 1) { const v = value(ns[0][1], ns[0][2]); if (v > 0 && v < 1e9) at = { v, i: ns[0].index, n: ns[0][0].length }; } }
  out.price = round2(Math.max(at?.v || 0, out.months ? out.total : 0) || out.total);

  const taken = [], free = (i, n) => taken.every(([a, b]) => i >= b || i + n <= a);
  for (const r of RULES) { const m = bare.match(r.rx); if (!m) continue; const lead = m[0].length - m[0].trimStart().length, i = m.index + lead, n = m[0].trim().replace(/[.,;:]+$/, '').length; out.hits.push({ rule: r, i, n: free(i, n) ? n : 0 }); if (free(i, n)) taken.push([i, i + n]); if (r.scam) out.scam = true; }
  if (at && bare.length > at.n + 12 && !out.scam && /(9|95|90)$/.test(String(Math.round(at.v * 100) / 100)) && at.v >= 5) out.hits.push({ rule: CHARM, i: at.i, n: free(at.i, at.n) ? at.n : 0 });
  out.hits.sort((a, b) => a.i - b.i);
  out.name = nameOf(bare, found.length ? found : at ? [at] : []);
  return out;
}
function nameOf(t, cuts) {
  let s = [...t]; for (const c of cuts) for (let k = c.i; k < c.i + c.n; k++) s[k] = '\n';
  const lines = s.join('').replace(/\b(check out|have a look at|look at|i found|found) (this|the|these)?( amazing| great)?( product| deal| item)?( on [\w.]+)?( at)?\b/gi, '\n').replace(/\b(was|now|only|just|for|at|m\.?r\.?p\.?|price|deal|buy|get|pay|on|or|from|starting|add|and)\b\s*[:.]?\s*(?=\n|$)/gi, '').split(/[\n|]+|\.(?=\s|$)|\s-\s/).map(l => l.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})]+$/gu, '').replace(/^(for|a|an|the|on|at)\s+/i, ''));
  const good = lines.filter(l => /\p{L}{3}/u.test(l) && !RULES.some(r => r.rx.test(l)) && !/^(off|now|only|just|shop|buy|link|http|month|months)\b/i.test(l));
  const n = good[0] || ''; return (/^\p{Ll}\p{Lu}/u.test(n) ? n : cap1(n)).slice(0, 40).trim();
}

/* ---------- what it costs, in things that mean something ---------- */
const HOURS = 176; // a month of full-time work
const span = d => (d < 0.75 ? 'Under a day' : d < 1.5 ? '1 day' : d < 60 ? `${Math.round(d)} days` : `${Math.round(d / 30)} months`);
export function goalPerDay(S, day = dayOf()) {
  const g = activeGoal(S); if (!g || g.doneAt) return 0;
  const p = goalPlan(S, g, day); return p.left <= 0 ? 0 : p.days > 0 && p.needWeek ? p.left / Math.max(1, p.days) : Math.max(p.perWeek / 7, g.target / 180);
}
export function weigh(S, price, day = dayOf()) {
  const out = [], g = activeGoal(S), per = goalPerDay(S, day); if (!(price > 0)) return out;
  if (per) out.push({ k: 'goal', big: span(price / per), small: `of saving for ${g.name}` });
  if (S.budget) out.push({ k: 'line', big: span(price / (S.budget / 30)), small: 'of your spending money' });
  if (S.settings.pay) { const h = price / (S.settings.pay / HOURS); out.push({ k: 'work', big: h < 0.75 ? 'Under an hour' : h < 1.5 ? '1 hour' : h < 80 ? `${Math.round(h)} hours` : `${Math.round(h / 8)} days`, small: 'of work' }); }
  return out;
}
export const EXAMPLES = {
  INR: 'Wireless earbuds\nM.R.P. ₹4,999 now ₹1,499\nBestseller\nOnly 2 left. Deal ends tonight', USD: 'Wireless earbuds\nWas $79.99 now $29.99\nBestseller\nOnly 2 left. Deal ends tonight',
  EUR: 'Wireless earbuds\nWas €79.99 now €29.99\nBestseller\nOnly 2 left. Deal ends tonight', GBP: 'Wireless earbuds\nWas £69.99 now £24.99\nBestseller\nOnly 2 left. Deal ends tonight',
};
// Everything walked away from, and what it added up to.
export const leftBehind = S => S.wants.filter(w => w.state === 'passed');
export const notSpent = S => round2(leftBehind(S).reduce((t, w) => t + w.amount, 0));
export const priceLine = (S, o) => (o.months && o.price === o.total ? `${fmt(o.monthly, S.currency)} a month for ${o.months} months is ${fmt(o.total, S.currency)} in all.` : o.monthly && !o.months ? `${fmt(o.monthly, S.currency)} a month is ${fmt(round2(o.monthly * 12), S.currency)} a year.` : '');

// A bank message is something already paid, so it goes to the log. Anything else that gets shared is an offer.
export const isBank = t => /\b(debited|credited|withdrawn|spent|a\/c|acct|txn|upi|neft|imps|card ending|avl\.? bal|available balance)\b/i.test(t) && !/\b(% ?off|deal|sale|blocked|kyc|suspended)\b/i.test(t);
