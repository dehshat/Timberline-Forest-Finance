// Reading an offer: the price, the words doing the selling, and what it costs in days.
import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from './helpers.mjs';
import { EXAMPLES, PULL_OF, RULES, RULE_KEYS, isBank, leftBehind, notSpent, priceLine, readOffer, weigh } from '../web/js/check.js';
import { TRICKS, trickById } from '../web/js/tricks.js';
import { PULLS } from '../web/js/wide.js';
import { addWant } from '../web/js/store.js';

const keys = t => readOffer(t).hits.map(h => h.rule.key), D = '2026-06-01';

test('every rule has a name, a reason and a question, and points at a real trick', () => {
  for (const r of RULES) { assert.ok(r.name && r.why && r.next, r.key); if (r.trick) assert.ok(trickById(r.trick), r.key); if (r.pull) assert.ok(PULLS[r.pull], r.key); assert.ok(r.scam || r.pull, r.key); }
  assert.equal(new Set(RULE_KEYS).size, RULE_KEYS.length); for (const t in PULL_OF) assert.ok(TRICKS.some(x => x.id === t));
});
test('finds the price that will be paid', () => {
  const T = [
    ['1499', 1499], ['shoes 1499', 1499], ['1.5k jacket', 1500], ['Rice 5 kg Rs 420', 420], ['Nike Air shoes ₹3,499 ₹6,999 50% off', 3499, 6999], ['M.R.P. ₹4,999 now ₹1,499', 1499, 4999],
    ['Prestige Kettle 1.5L ₹749 M.R.P: ₹1,345 (44% off) https://amzn.in/d/xyz99', 749, 1345], ['Was $79.99 now $29.99', 29.99, 79.99], ['Buy 2 get 1 free on all T-shirts ₹599', 599], ['Sofa for 499 pounds', 499], ['Flat ₹200 off. Kettle at ₹999', 999],
    ['Course INR 1,25,000', 125000], ['Plot 12 lakh rupees', 1200000], ['2 items at 450 and 300', 0], ['hello there', 0], ['', 0], [null, 0], ['₹0', 0],
  ];
  for (const [t, price, was] of T) { const o = readOffer(t); assert.equal(o.price, price, String(t)); if (was) assert.equal(o.was, was, t); }
});
test('monthly prices are added up', () => {
  const a = readOffer('iPhone 17 from ₹3,299/month for 24 months. No cost EMI'); assert.equal(a.monthly, 3299); assert.equal(a.months, 24); assert.equal(a.price, 3299 * 24); assert.equal(a.name, 'iPhone 17'); assert.ok(a.hits.some(h => h.rule.key === 'pieces'));
  const S = state(); assert.match(priceLine(S, a), /24 months is ₹79,176 in all/);
  const b = readOffer('Netflix $15.49/month, cancel anytime'); assert.equal(b.price, 185.88); assert.match(priceLine(S, b), /a year/); assert.deepEqual(b.hits.map(h => h.rule.key), ['pieces', 'trial']);
  const c = readOffer('Sofa £499 or £20.79 x 24'); assert.equal(c.price, 499); assert.equal(priceLine(S, c), '');
});
test('marks the words that sell, in place', () => {
  for (const t of Object.values(EXAMPLES)) { const o = readOffer(t); assert.deepEqual(o.hits.map(h => h.rule.key), ['oldprice', 'charm', 'popular', 'lowstock', 'countdown']); assert.equal(o.name, 'Wireless earbuds'); let at = 0; for (const h of o.hits) { assert.ok(h.i >= at, 'no overlaps'); at = h.i + h.n; } }
  const T = { countdown: ['Hurry, sale ends in 2 hours', 'Today only'], lowstock: ['Only 3 left in stock', 'Selling fast'], viewers: ['37 people are looking at this', '2,000+ bought in the past month'], threshold: ['Free delivery on orders over $35', 'Add ₹120 more to unlock'], twoforone: ['Buy 1 get 1 free', '3 for 2 on books'], trial: ['Free trial for 7 days', 'renews automatically'], gift: ['Free gift inside'], points: ['Earn 500 points'], chosen: ['An exclusive offer, only for you'], pricelock: ['Prices go up on Monday'], deserve: ['Treat yourself'], drip: ['₹499 + taxes'], bundle: ['Combo pack'], popular: ['Bestseller', 'As everyone is saying'] };
  for (const k in T) for (const t of T[k]) assert.ok(keys(t).includes(k), `${k}: ${t}: ${keys(t)}`);
});
test('leaves an honest offer alone', () => { for (const t of ['Rice, 5 kg, ₹420. That\'s ₹84 a kilo', 'Trail boots ₹3,200. Leather, resoleable', 'The Low Tide Band, 14 June, ₹600. Refunds until Wednesday', 'Dinner 850']) assert.deepEqual(keys(t), [], t); });
test('messages that read like scams are flagged, and never weighed as a price', () => {
  for (const t of ['Dear customer, your account will be blocked today. Update KYC: http://sbi-kyc.link/a', 'Your parcel is held. Pay ₹25 to redeliver', 'You have won ₹25,00,000 in the lucky draw', 'Guaranteed returns of 5% per month', 'Part-time job, earn ₹3,000 daily from your phone']) assert.equal(readOffer(t).scam, true, t);
  assert.equal(readOffer(EXAMPLES.INR).scam, false);
});
test('long, odd or hostile text is handled quickly', () => {
  const t0 = performance.now(); for (const t of ['9'.repeat(5000), 'a '.repeat(3000), '₹'.repeat(3000), 'free '.repeat(900), '1,'.repeat(2500), 'account '.repeat(400), '<img src=x onerror=1> ₹5'.repeat(90)]) assert.ok(readOffer(t).text.length <= 2000);
  assert.ok(performance.now() - t0 < 1500);
});
test('a price is counted in days of the goal, days of spending money, and hours of work', () => {
  const S = state(), w = weigh(S, 1000, D); assert.equal(w[0].k, 'goal'); assert.equal(w[0].big, '10 days'); assert.match(w[0].small, /Laptop/); assert.deepEqual([w[1].k, w[1].big], ['line', '10 days']); assert.equal(w.length, 2);
  S.settings.pay = 17600; assert.equal(weigh(S, 1000, D)[2].big, '10 hours'); assert.equal(weigh(S, 5, D)[0].big, 'Under a day'); assert.equal(weigh(S, 100, D)[0].big, '1 day'); assert.match(weigh(S, 9000, D)[0].big, /3 months/); assert.deepEqual(weigh(S, 0, D), []);
  S.goals[0].by = null; assert.ok(weigh(S, 1000, D)[0].big, 'works with no target date'); S.goals[0].doneAt = 1; assert.equal(weigh(S, 1000, D)[0].k, 'line');
});
test('what was left behind adds up', () => { const S = state(); for (const [n, st] of [[500, 'passed'], [250.5, 'passed'], [900, 'bought'], [80, 'waiting']]) addWant(S, { name: 'x', amount: n, days: 0 }).state = st; assert.equal(leftBehind(S).length, 2); assert.equal(notSpent(S), 750.5); });
test('bank messages go to the log and offers to the checker', () => {
  for (const t of ['Rs.349.00 debited from a/c XX12 to Zomato on 02-06', 'INR 1,200 spent on card ending 4411 at BigBasket', 'You paid ₹60 via UPI to Ravi. UPI Ref 12345']) assert.equal(isBank(t), true, t);
  for (const t of [EXAMPLES.INR, 'Nike Air shoes ₹3,499 50% off https://x.in/a', 'Your account will be blocked. Update KYC', 'shoes 1499']) assert.equal(isBank(t), false, t);
});
