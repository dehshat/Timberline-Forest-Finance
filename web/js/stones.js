// Knowledge stones. Forty-eight short facts, cut into rocks around the valley. The order matches stonePlaces() in atlas.js.

const Z = {
  meadow: [
    ['Salt', 'The word salary comes from the Latin for salt. Nobody is quite sure whether soldiers were paid in it or paid to buy it.'],
    ['The coffee sum', 'A small thing bought every working day is bought about 250 times a year. Multiply by 250 before you call it small.'],
    ['Cash and cards', 'In experiments, people offered to pay more for the same thing when they paid by card. Handing over notes hurts a little, and that\'s useful.'],
    ['Lifestyle creep', 'When pay goes up, spending usually follows within months. The gap between the two is the only part you keep.'],
    ['Three days', 'Most things you want badly on Monday are easy to pass on Thursday. That\'s all a waiting list is.'],
    ['The hungry shopper', 'People who shop hungry buy more, and not only food. One study found they took more binder clips.'],
    ['Price per use', 'Boots that cost 90 and last 300 walks cost less than boots that cost 30 and last 60. Divide by the number of uses.'],
    ['Leaks', 'A subscription doesn\'t ask you again. Once a year, read a whole bank statement and cancel one line.'],
    ['Net worth', 'What you own minus what you owe. It\'s one number, and it says more than a salary does.'],
    ['Gross and net', 'Gross is before tax and net is what lands in your account. Plan with the second one.'],
    ['Envelopes', 'Before spreadsheets, people split their pay into labelled envelopes. When one was empty, that was the answer.'],
    ['A named goal', 'Money saved for something with a name tends to stay saved. Money saved for nothing in particular tends to become dinner.'],
  ],
  lake: [
    ['Bank, the word', 'It comes from banco, the bench where Italian money changers sat. A broken bench gave us bankrupt.'],
    ['Where deposits go', 'A bank doesn\'t keep your money in a box. It lends most of it out, and pays you a part of what it earns.'],
    ['A bank run', 'If everyone asks for their money on the same morning, even a healthy bank can\'t pay. Deposit insurance exists to stop that morning.'],
    ['Insured up to', 'Most countries protect bank deposits up to a fixed amount per person, per bank. It\'s worth knowing yours.'],
    ['Simple and compound', 'Simple interest is paid on what you put in. Compound interest is paid on that and on the interest so far.'],
    ['APR and APY', 'APR leaves out interest on interest. APY includes it. Lenders like to quote the first and savers get shown the second.'],
    ['The quiet tax', 'If prices rise 6% and savings earn 4%, the number in the account grows while what it buys shrinks.'],
    ['Laddering', 'Split a deposit into parts that end in different months. One part is always about to come free.'],
  ],
  ridge: [
    ['The first share', 'The Dutch East India Company sold shares to the public in 1602. Buyers in Amsterdam were soon trading them on a bridge.'],
    ['Bulls and bears', 'A bull market is rising and a bear market has fallen by a fifth or more. Bears are usually shorter and feel longer.'],
    ['Market value', 'Share price times number of shares. A company with a low share price can still be enormous.'],
    ['An index', 'A list of companies with a rule for how much each counts. The Dow began in 1896 with twelve of them.'],
    ['The spread', 'There are two prices at any moment, one to buy and one to sell. The gap between them is somebody\'s wage.'],
    ['Ratings', 'Bonds are graded for how likely they are to be repaid. The grades are opinions, and in 2008 many were wrong.'],
    ['Volatility', 'How much a price jumps about. It\'s easy to measure, so people often use it when they mean risk.'],
    ['Best and worst days', 'The market\'s best days tend to come close to its worst ones. People who leave after a fall usually miss both.'],
  ],
  summit: [
    ['The magic ages', 'In one large study of mistakes with loans and cards, people made the fewest around age 53.'],
    ['Long averages', 'Shares have beaten cash over most long stretches of history. Over single years they lose about a quarter of the time.'],
    ['Enough', 'Joseph Heller was told a party host earned more in a day than his novel ever had. He said he had something the host never would: enough.'],
    ['Two futures', 'Asked to picture themselves in ten years, many people\'s brains react as if to a stranger. Saving is being kind to that stranger.'],
  ],
  fair: [
    ['Left digits', 'Prices ending in 99 were common by the late 1800s. They still work on people who know exactly how they work.'],
    ['The long walk', 'Milk is usually at the back of the shop. You pass everything else on the way.'],
    ['Slow music', 'In a 1982 supermarket study, slower music slowed the shoppers down, and sales went up by more than a third.'],
    ['Dark patterns', 'The name for screens built to trick you was coined in 2010. Several countries have since made some of them illegal.'],
    ['Loss leaders', 'Shops sell a few things below cost to get you through the door. Buying only those is allowed.'],
  ],
  harbour: [
    ['Dead pledge', 'Mortgage is old French for dead pledge. The pledge dies when the debt is paid, or when it can\'t be.'],
    ['Collateral', 'Something the lender may take if you stop paying. It makes a loan cheaper, because it moves the risk to you.'],
    ['Usury', 'For centuries many places banned lending at interest altogether. Most now cap the rate instead, and some don\'t.'],
    ['The cosigner', 'Signing for someone else\'s loan means owing it if they don\'t pay. It isn\'t a character reference.'],
    ['Good debt', 'A loan is easier to defend when it buys something that lasts longer than the payments.'],
  ],
  archive: [
    ['Clay receipts', 'Some of the oldest writing we have is about grain and beer owed. People wrote down debts before they wrote down stories.'],
    ['Paper money', 'China was using government paper money by the 11th century. It later printed too much of it, which became a tradition.'],
    ['Tally sticks', 'England recorded debts on notched sticks, split so each side kept half. In 1834 the old ones were burned, and so was Parliament.'],
    ['Off gold', 'In August 1971 the United States stopped swapping dollars for gold. Since then most money has rested on trust alone.'],
    ['Hyperinflation', 'In Germany in 1923 a loaf of bread cost billions of marks by autumn. Savings vanished and so did debts.'],
    ['M-Pesa', 'In 2007 Kenyans began sending money by text message. Within a few years most adults in the country were using it.'],
  ],
};
export const STONES = Object.entries(Z).flatMap(([zone, list]) => list.map(([t, x], i) => ({ id: zone + i, zone, t, x })));
export const stoneById = id => STONES.find(s => s.id === id) || null;
