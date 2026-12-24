// Crooked Harbour. You stand behind Silas Quill's counter and set the deal, so you find out how it works from his side.
// unit scales the money. rate, days and count say what kind of number the customer hears.
// lv: the sliders [key, label, min, max, step, start, format(v, m)].
// out(v) gives { hear, pay, keep }: what the customer is told, what they pay in all, and what you keep. Numbers are made up.
// Each customer has ok(v, o): true, or the reason they walk. The last one asks the right question.

const pct = v => `${Math.round(v * 10) / 10}%`, yrs = n => (n % 12 ? `${n} months` : n === 12 ? '1 year' : `${n / 12} years`);
export const instalment = (p, yearly, n) => { const r = yearly / 1200; return r ? p * r / (1 - (1 + r) ** -n) : p / n; };
const grow = (r, y) => 100 * (1 + r / 100) ** y;

export const DESK = { lend: { name: 'The loan desk', color: '#5f9cc0' }, shop: { name: 'The chandlery', color: '#6fb07a' }, fund: { name: 'The end of the pier', color: '#eb9a45' } };

export const COUNTERS = [
  { id: 'boat', desk: 'lend', t: 'The boat loan', name: 'Selling the monthly payment', kinds: ['lamp', 'boat', 'chest'],
    story: m => `Fishers come here to borrow ${m(100)} for a boat. You choose the rate and how long they pay. Silas says the trick is to only ever talk about the month.`,
    lv: [['r', 'Yearly rate', 6, 30, 1, 12, v => pct(v)], ['n', 'Paid over', 12, 84, 12, 24, v => yrs(v)]],
    out: v => { const a = instalment(100, v.r, v.n); return { hear: a, pay: a * v.n, keep: a * v.n - 100, say: 'a month' }; }, unit: 20,
    who: [
      { n: 'Tobias', say: m => `"I can spare ${m(2.7)} a month. Anything under that and I'll sign."`, ok: (v, o) => o.hear <= 2.7 || 'Too much each month. Stretch it out and the month gets smaller.', yes: 'He looks at the month, nods, and never asks how many of them there are.' },
      { n: 'Marta', say: m => `"${m(3)} a month at the most. And my cousin says to stay under 20%."`, ok: (v, o) => (v.r >= 20 ? 'Her cousin was clear about the rate.' : o.hear <= 3 || 'Too much each month. She can\'t see how long it runs.'), yes: 'She checked the rate. She didn\'t check the seven years.' },
      { n: 'Inès', say: m => `"Forget the month. What do I pay back in all? Over ${m(120)} and I'll ask the bank."`, ok: (v, o) => o.pay <= 120 || 'That\'s over her total. Shorter, or cheaper.', yes: 'She asked for one number and most of your profit went out of the window.' }],
    real: 'Car dealers and furniture shops open with "what monthly payment works for you?" for the same reason. A longer loan always makes the month look better and the total look worse.',
    q: ['Two loans for the same bike. One is 5 a month for 24 months, the other 3 a month for 48. Which costs more?', ['5 for 24 months', '3 for 48 months', 'They\'re the same'], 1, '120 against 144. The smaller payment is the bigger bill.'], keep: 'What do I pay back in all?' },

  { id: 'payday', desk: 'lend', t: 'Until Friday', name: 'A flat fee is an interest rate', kinds: ['lamp', 'coins', 'chest'],
    story: m => `A small loan for two weeks, ${m(10)} at a time. You don't call it interest. You call it a fee, and if Friday goes badly they may pay the fee again and keep the loan.`,
    lv: [['f', 'Fee for two weeks, per 100', 1, 30, 1, 8, v => `${v}`], ['x', 'Times they may put it off', 0, 8, 1, 0, v => (v ? `${v}` : 'Never')]],
    out: v => ({ hear: v.f / 10, pay: 10 + v.f / 10 * (1 + v.x), keep: v.f / 10 * (1 + v.x), say: 'fee' }), unit: 10,
    who: [
      { n: 'Jory', say: m => `"Only ${m(2)}? That's nothing. I'm only short until Friday."`, ok: v => v.f <= 20 || 'The fee looks big next to what he\'s borrowing. Keep it at 20 per 100.', yes: 'Friday came and went. He put it off as many times as you let him.' },
      { n: 'Wren', say: () => '"I might need to put it off a few times. Not more than four, I\'d feel daft. And 25 per 100 is my limit."', ok: v => (v.x > 4 ? 'More than four sounds like a trap to them.' : v.f <= 25 || 'Over 25 per 100.'), yes: 'Five fees on one small loan. The loan itself is still there.' },
      { n: 'Oskar', say: () => '"Two weeks, is it? So what\'s that over a year? My card is 40%, and I think that\'s robbery."', ok: v => v.f * 26 <= 40 || `He did the sum. ${v.f} per 100 every two weeks is ${v.f * 26}% a year.`, yes: 'There are 26 fortnights in a year, and he knew it.' }],
    real: 'Payday lenders in many places charge 15 per 100 for two weeks. Written as a yearly rate that\'s close to 400%, which is why the law often makes them print it.',
    q: ['A shop charges a fee of 2 to borrow 20 for one month. Roughly what yearly rate is that?', ['10%', '24%', '120%'], 2, '2 on 20 is 10% for one month. Twelve of those is 120.'], keep: 'What is that as a yearly rate?' },

  { id: 'teaser', desk: 'lend', t: 'The friendly first year', name: 'The teaser rate', kinds: ['lamp', 'hut', 'chest'],
    story: m => `Five-year loans of ${m(100)} for a roof. You set a rate for the first year and another for the four after it. Only one of them goes on the sign.`,
    lv: [['a', 'First year', 0, 12, 1, 9, v => pct(v)], ['b', 'After that', 6, 30, 1, 10, v => pct(v)]],
    out: v => ({ hear: v.a, pay: 100 + v.a + v.b * 4, keep: v.a + v.b * 4, say: 'on the sign', rate: true }), unit: 50,
    who: [
      { n: 'Pell', say: () => '"What\'s the rate? The bank\'s sign says 7."', ok: v => v.a <= 6 || 'The bank\'s sign looks better. Bring the first year down.', yes: 'Signed on the strength of one number, on a sign, about one year in five.' },
      { n: 'Dunya', say: () => '"Under 4, please. And I\'ve seen the word later in small print before, so not a silly number there. 24 at most."', ok: v => (v.a > 3 ? 'Under 4 for the first year, she said.' : v.b <= 24 || 'She read the small print. 24 at most.'), yes: 'She read the small print and guessed at what was fair. You had already guessed higher.' },
      { n: 'Bram', say: m => `"What do I pay across all five years? The bank says ${m(140)}."`, ok: (v, o) => o.pay <= 140 || 'The bank is cheaper over five years.', yes: 'Across all five years, the sign stopped mattering.' }],
    real: 'Before 2008, many home loans in the United States began with a low rate for two years and then jumped. Millions of people had been shown the first number.',
    q: ['A card offers 0% for six months, then 27%. What matters most?', ['That it starts at 0%', 'Whether you\'ll have paid it off in six months', 'The colour of the card'], 1, 'Paid off in time, it really is free. If not, you bought the 27%.'], keep: 'What happens after the first year?' },

  { id: 'later', desk: 'shop', t: 'Four easy pieces', name: 'Pay later', kinds: ['lamp', 'stall', 'chest'],
    story: m => `A storm coat costs you ${m(60)}. You choose the price, and how many pieces to cut it into. Silas prints the piece in large type and the price in small.`,
    lv: [['p', 'Full price', 60, 140, 5, 80, (v, m) => m(v)], ['n', 'Pieces', 1, 12, 1, 1, v => (v === 1 ? 'All at once' : `${v}`)]],
    out: v => ({ hear: v.p / v.n, pay: v.p, keep: v.p - 60, say: v.n === 1 ? 'today' : 'each time' }), unit: 1,
    who: [
      { n: 'Asha', say: m => `"I've got ${m(12)} on me. If it fits in that, I'll take it."`, ok: (v, o) => o.hear <= 12 || 'It doesn\'t fit in her pocket. Cut it smaller.', yes: 'She compared it with her pocket. You could have asked for more.' },
      { n: 'Colm', say: m => `"Under ${m(20)} each time, and no more than six times. I lose track after that."`, ok: (v, o) => (v.n > 6 ? 'More than six and he loses track.' : o.hear < 20 || 'Too much each time.'), yes: 'He was careful about the pieces, and never added them up.' },
      { n: 'Freya', say: m => `"What's it cost, though? The whole coat. It's ${m(70)} at the shop on the hill."`, ok: v => v.p <= 70 || 'The shop on the hill is cheaper, and she knows it.', yes: 'One price, compared with one price. Very little left for you.' }],
    real: 'Shops pay a fee of several percent to offer pay later at the till. They do it because people buy more often, and buy bigger, when the price arrives in slices.',
    q: ['Three things on pay later: 15, 20 and 25, each due this month. What do you owe this month?', ['Whichever is largest', '60', 'Nothing until the last one'], 1, 'Each piece looked small. Together they\'re a bill.'], keep: 'What does the whole thing cost?' },

  { id: 'sale', desk: 'shop', t: 'The sale that never ends', name: 'The reference price', kinds: ['flag', 'stall', 'chest'],
    story: m => `Oil lamps cost you ${m(35)}. Last month they sold for ${m(50)}. You may write any old price you like above the new one. Nobody has ever checked.`,
    lv: [['w', 'The old price, crossed out', 50, 200, 10, 60, (v, m) => m(v)], ['p', 'The sale price', 40, 120, 5, 50, (v, m) => m(v)]],
    out: v => ({ hear: Math.max(0, Math.round((1 - v.p / v.w) * 100)), pay: v.p, keep: v.p - 35, say: 'off', rate: true }), unit: 1,
    who: [
      { n: 'Lotte', say: () => '"I only buy things at half price. It\'s a rule."', ok: (v, o) => o.hear >= 50 || 'Not half price. The old price is yours to choose, remember.', yes: 'She kept to her rule. You wrote the number the rule was measured from.' },
      { n: 'Hamid', say: m => `"Sixty percent off, or I'll wait. And ${m(75)} is the most I'd pay for a lamp."`, ok: (v, o) => (v.p > 75 ? 'More than he would pay for any lamp.' : o.hear >= 60 || 'Not sixty off yet.'), yes: 'He had a limit, which helped him. He\'d still have paid less last month.' },
      { n: 'Nils', say: () => '"What did it sell for last month?"', ok: v => v.p <= 50 || 'He asked the baker, and she remembers what they cost last month.', yes: 'He never looked at the old price at all.' }],
    real: 'Several countries now make shops show the lowest price from the past 30 days beside any discount, because so many old prices turned out to be new.',
    q: ['A jacket is "70% off, now 60". What does the 70 tell you?', ['That it used to be worth 200', 'Very little, until you know what it usually sells for', 'That it\'s a good jacket'], 1, 'The seller picked both numbers. Only one of them is yours to pay.'], keep: 'What did it sell for last month?' },

  { id: 'cancel', desk: 'shop', t: 'Fish on Fridays', name: 'A subscription built to be forgotten', kinds: ['flag', 'jar', 'chest'],
    story: m => `A box of fish every Friday, ${m(5)} a month. The first weeks are free. You also decide how many steps it takes to stop.`,
    lv: [['d', 'Free days', 0, 30, 1, 0, v => (v ? `${v} days` : 'None')], ['s', 'Steps to cancel', 1, 10, 1, 2, v => (v === 1 ? 'One tap' : `${v}, one by post`)]],
    out: v => { const forget = 0.06 + v.d * 0.014 + v.s * 0.035; return { hear: v.d, pay: 5 * (1 + v.s), keep: 5 * (1 + v.s) * forget, say: 'days free', days: true }; }, unit: 1,
    who: [
      { n: 'Ottilie', say: () => '"Two weeks free? I\'ll try anything that\'s free for two weeks."', ok: v => v.d >= 14 || 'Two weeks free, or she isn\'t interested.', yes: 'She meant to stop. The form had to be posted, and she was out of stamps.' },
      { n: 'Idris', say: () => '"A week would do me. A long free spell makes me suspicious, so ten days at most. And I\'m not doing more than five steps."', ok: v => (v.d > 10 ? 'Too generous. He\'s suspicious.' : v.d < 7 ? 'He\'d like at least a week.' : v.s <= 5 || 'More than five steps to stop.'), yes: 'Five steps sounded fair to him. It takes about a season.' },
      { n: 'Sunniva', say: () => '"How do I stop it? Show me now, before I start."', ok: v => v.s === 1 || 'She found the form. It has to be one tap.', yes: 'She saw the way out first, so she could leave whenever she liked. She stayed for the fish.' }],
    real: 'Many people pay for something each month that they\'ve stopped using. Some countries now require that stopping is as easy as starting.',
    q: ['Which question tells you most about a free trial?', ['How long is it?', 'How do I stop it?', 'How many people use it?'], 1, 'A company that\'s proud of the product makes the way out easy to find.'], keep: 'How do I stop it? Show me first.' },

  { id: 'warranty', desk: 'shop', t: 'Just in case', name: 'The extended warranty', kinds: ['boulder', 'lamp', 'chest'],
    story: m => `You've sold a lantern for ${m(100)}. Now for the real money: cover, in case it breaks. About five in a hundred do, and a repair is ${m(40)}. You choose the price, and how worried to sound.`,
    lv: [['p', 'Price of cover', 2, 30, 1, 5, (v, m) => m(v)], ['w', 'How worried you sound', 0, 10, 1, 0, v => ['Cheerful', 'Calm', 'Calm', 'Thoughtful', 'Thoughtful', 'Concerned', 'Concerned', 'Grave', 'Grave', 'Haunted', 'Haunted'][v]]],
    out: v => ({ hear: 5 + v.w * 4, pay: v.p, keep: v.p - 2, say: 'in 100 break, they think', count: true }), unit: 1,
    who: [
      { n: 'Percy', say: () => '"Break? Do they break? I hadn\'t thought about it breaking."', ok: v => v.p <= 4 + v.w * 2.2 || 'He isn\'t worried enough to pay that much. You could fix that.', yes: 'You gave him the worry first, and then sold him the cure.' },
      { n: 'Agnes', say: () => '"Don\'t put on that voice with me. Thoughtful is my limit."', ok: v => (v.w > 4 ? 'You laid it on too thick.' : v.p <= 4 + v.w * 2.2 || 'Not worth that to her.'), yes: 'A steady hand on the voice, and she still paid about six times what it\'s worth.' },
      { n: 'Lune', say: () => '"How many of these come back broken? And what does a repair cost?"', ok: v => v.p <= 2 || 'One in twenty breaks, she reckons, so she\'ll pay a twentieth of a repair.', yes: 'She multiplied. At a fair price, there was nothing in it for you.' }],
    real: 'Shops often earn more from the cover than from the thing it covers. It\'s sold at the till because that\'s when the thing is new, and the thought of losing it is newest too.',
    q: ['Cover costs 15. One in twenty break, and a repair is 60. What is the cover worth on average?', ['3', '15', '60'], 0, 'One in twenty of 60 is 3. Pay more only if the 60 would really hurt.'], keep: 'How often does it break, and what does a repair cost?' },

  { id: 'twopercent', desk: 'fund', t: 'Only two percent', name: 'Fees grow too', kinds: ['lamp', 'pine', 'chest'],
    story: m => `Silas will look after ${m(100)} for you, for a small yearly fee. The money grows 7% a year before his share. You set the fee, and how long they stay.`,
    lv: [['f', 'Yearly fee', 0.1, 3, 0.1, 0.5, v => pct(v)], ['y', 'They stay', 5, 40, 5, 10, v => `${v} years`]],
    out: v => { const all = grow(7, v.y), get = grow(7 - v.f, v.y); return { hear: v.f, pay: get, keep: all - get, say: 'a year', rate: true, get: true }; }, unit: 10,
    who: [
      { n: 'Hettie', say: () => '"Two percent? That\'s hardly anything. I\'m saving for when I\'m old, so take your time."', ok: v => v.f <= 2 || 'Over two percent she starts to frown.', yes: 'Two sounded small, because nobody said two percent of what, or how many times.' },
      { n: 'Joss', say: () => '"I\'ll be gone in twenty years. Two and a half at the most."', ok: v => (v.y > 20 ? 'He won\'t stay that long.' : v.f <= 2.5 || 'Two and a half at the most.'), yes: 'He haggled over the half and shook hands on the two.' },
      { n: 'Mirela', say: m => `"Say it in money. Thirty years from now, how much of it will be yours?" She'll accept ${m(60)}.`, ok: (v, o) => (v.y < 30 ? 'She means to stay thirty years.' : o.keep <= 60 || 'In money, it\'s far more than she\'ll accept.'), yes: 'Said in money, a small percentage stopped being small.' }],
    real: 'At 7% a year, a 2% fee takes over two fifths of the final pot after thirty years. The fee is charged on everything, every year, including the growth.',
    q: ['Fund A charges 0.2% a year and Fund B charges 1.2%. Over thirty years, the gap is', ['about 1% of your money', 'about a quarter of your money', 'nothing, if B is good'], 1, 'One percent a year, thirty times over, on a pot that keeps growing.'], keep: 'How much is that in money, by the end?' },

  { id: 'tombola', desk: 'fund', t: 'The pier tombola', name: 'Expected value', kinds: ['flag', 'coins', 'chest'],
    story: m => `A hundred tickets, one prize. You set the price of a ticket and the size of the prize. The prize goes on the banner, and the odds go nowhere.`,
    lv: [['p', 'A ticket', 1, 10, 1, 2, (v, m) => m(v)], ['j', 'The prize', 50, 600, 50, 100, (v, m) => m(v)]],
    out: v => ({ hear: v.j, pay: v.p * 100, keep: v.p * 100 - v.j, say: 'on the banner', crowd: true }), unit: 1,
    who: [
      { n: 'The Saturday crowd', say: m => `"Is there a big prize? ${m(300)} would be big. And tickets under ${m(9)}, we've got children with us."`, ok: v => (v.j < 300 ? 'Not a big enough prize to stop walking for.' : v.p < 9 || 'Tickets are too dear for a family.'), yes: 'All hundred tickets went in an hour. Somebody did win.' },
      { n: 'The regulars', say: m => `"Same as ever? We'd want to see ${m(500)} up there."`, ok: v => v.j >= 500 || 'The banner needs a bigger number.', yes: 'A bigger prize and a dearer ticket. They argued about the prize all evening.' },
      { n: 'A schoolteacher', say: () => '"If I bought every ticket, how much would I get back? I\'d want nine tenths, at least."', ok: v => v.j >= v.p * 90 || 'She\'d get back far less than she put in.', yes: 'She asked about all the tickets at once, and the banner went quiet.' }],
    real: 'Many big lotteries pay back about half of what goes in. As a treat that\'s one thing. As a plan, half of it is gone when you buy the ticket.',
    q: ['A ticket costs 2. There\'s a 1 in 100 chance to win 100. What is it worth on average?', ['1', '2', '100'], 0, 'One hundredth of 100 is 1. You pay 2 for it.'], keep: 'If I bought every ticket, what would I get back?' },

  { id: 'surebet', desk: 'fund', t: 'The end of the pier', name: 'Where the return comes from', kinds: ['flag', 'hut', 'chest'],
    story: m => `There is no fund. New money comes in, some goes out to earlier members so they'll talk about it, and you keep the rest. You choose the promise, and how much to pay out.`,
    lv: [['g', 'Promised each month', 1, 20, 1, 2, v => pct(v)], ['x', 'New money paid to old members', 0, 100, 5, 20, v => pct(v)]],
    out: v => ({ hear: v.g, pay: 100, keep: 100 - v.x, say: 'a month', rate: true }), unit: 1,
    who: [
      { n: 'Gil', say: () => '"My brother-in-law got paid last month. Is it true, 8% a month?"', ok: v => (v.g < 8 ? 'He heard 8.' : v.x >= 40 || 'His brother-in-law has to be paid, or he\'ll say so.'), yes: 'He saw a real payment, made with the money of the man behind him.' },
      { n: 'Thea', say: () => '"8 sounds too good. I\'d believe 4. But I want to see people being paid. Most of it."', ok: v => (v.g > 5 ? 'Too good. She stops believing above 5.' : v.x >= 65 || 'She wants to see more people paid.'), yes: 'A modest promise fooled the careful one.' },
      { n: 'Ruben', say: () => '"What does it earn the money from? And who checks the books?"', ok: () => 'There\'s no answer to that. Nothing you move will make one.', yes: '', never: true }],
    real: 'Bernard Madoff promised a steady 1% or so a month, never anything wild, and it ran for decades. The paper wealth that vanished in 2008 came to about 65 billion dollars.',
    q: ['Which of these should worry you most?', ['Returns that go up and down', 'Steady returns that nobody can explain', 'A fund that says it might lose money'], 1, 'Real returns wobble, and real funds say so.'], keep: 'Where does the return come from, and who checks?' },
];
// The most a seller with no conscience could take from one customer.
export function bestFor(c, w) {
  if (w.never) return { keep: 0, v: null };
  const [A, B] = c.lv; let best = { keep: -1e9, v: null };
  for (let i = 0; A[2] + i * A[4] <= A[3] + 1e-9; i++) for (let j = 0; B[2] + j * B[4] <= B[3] + 1e-9; j++) {
    const v = { [A[0]]: Math.round((A[2] + i * A[4]) * 10) / 10, [B[0]]: Math.round((B[2] + j * B[4]) * 10) / 10 }, o = c.out(v);
    if (w.ok(v, o) === true && o.keep > best.keep) best = { keep: o.keep, v };
  }
  return best;
}
export const counterById = id => COUNTERS.find(c => c.id === id) || null;
