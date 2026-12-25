// The story of the valley, in twelve parts. Each part has one goal, checked against what's already saved,
// and ends in a short scene. No logic for drawing here.

import { doneIn } from './wide.js';
import { dayOf } from './util.js';

const L = t => ['lookout', t], Q = t => ['silas', t];
const logged = S => new Set([...Object.keys(S.checkins), ...S.entries.map(e => e.day)]).size;
const C = (t, goal, need, have, go, scene, after) => ({ t, goal, need, have, go, scene, after });

export const PARTS = [
  C('First night', 'Log a day and plant a seed', 2, S => Math.min(1, logged(S)) + Math.min(1, S.trees.length), 'log', [
    L('You\'re the first person I\'ve seen at that camp in years.'),
    L('There used to be a fire on every ridge. People saved for something, and lit one each time they got closer.'),
    L('Then Silas Quill came up the trail with a cart, and there was always something on it. The fires went out one by one.'),
    L('He\'s on the trail now. Listen to what he says, and watch for what he leaves out.')], 'beacons'),
  C('The man with the cart', 'Hear Silas out', 1, S => S.errands || doneIn(S, 'tricks').length > 1 || doneIn(S, 'counters').length ? 1 : 0, 'silas', [
    Q('You read that twice. Nobody reads it twice.'),
    Q('I\'ve sold that brass lamp four hundred times. The old price was never true. Nobody ever asked.'),
    Q('No hard feelings. I\'ll be back tomorrow with something else. There\'s always something else.'),
    L('He\'s heading down with a full cart. I haven\'t seen that before.')]),
  C('Look before you buy', 'Check a price', 1, S => Math.min(1, S.checks.n), 'check', [
    Q('What\'s that you\'re holding up to my tags?'),
    Q('Days. You\'re counting it in days. That\'s a rotten thing to do to a salesman.'),
    L('Whatever you leave behind goes up as a lantern. I can count them from here.')]),
  C('The bench at the post', 'Hear a story at the trading post', 1, S => Math.min(1, Object.keys(S.learn.done).length), 'learn', [
    L('One story a day down there. Forty-two of them, and every one is about something money does.'),
    Q('I\'ve heard them all. I sat on that same bench, before I had the cart.'),
    L('He never told me that.')], 'places'),
  C('The Fair', 'Light 5 lamps at the Fair', 5, S => doneIn(S, 'tricks').length, 'fair', [
    Q('Every stall here is mine, or was. I taught half of them the clock.'),
    Q('Five lamps. People can read the small print now. Do you know what that does to a Saturday?'),
    L('He said it like a complaint. He stayed to look at the lights, though.')]),
  C('A week on the ridge', 'Log 7 days', 7, logged, 'log', [
    L('Seven days in the book. They were never meant to be in a row.'),
    Q('I\'ve got your week in my book too. What you looked at, and how long you stopped.'),
    Q('Yours is better. Yours is about you. Mine\'s about what you\'d fall for.')]),
  C('Behind the counter', 'Run a counter at the harbour', 1, S => Math.min(1, doneIn(S, 'counters').length), 'harbour', [
    Q('So now you\'ve stood where I stand. It\'s warm back there, isn\'t it.'),
    Q('My first year I only sold things I\'d buy myself. Then I learned to sell the month and hide the price, and I stopped checking.'),
    L('He\'s been standing at the end of the pier for a while now.')]),
  C('First light', 'Light the meadow beacon', 1, S => (S.regions > 1 ? 1 : 0), 'save', [
    L('Meadow beacon\'s burning. I had to sit down for a minute.'),
    L('I can see the lake from up here. I\'d forgotten it was that colour.'),
    Q('My mother lit that one when I was small. She was saving for a roof.')]),
  C('Old papers', 'Open 3 papers at the Archive', 3, S => doneIn(S, 'papers').length, 'archive', [
    Q('I came here once to find out how it all worked. I got as far as the loans.'),
    Q('Then I saw what a man could make out of them, and I closed the book.'),
    Q('You\'ve read further than I did.')]),
  C('Company', 'Plant 20 trees', 20, S => S.trees.length, 'log', [
    L('There\'s an owl down there. I\'d forgotten they answer each other.'),
    Q('The cart\'s getting light. I\'ve stopped restocking the clocks. Nobody up here is in a hurry any more.')]),
  C('Halfway', 'Light the lake beacon', 1, S => (S.regions > 2 ? 1 : 0), 'save', [
    Q('Can I ask you something, and not sell you anything?'),
    Q('Say I put a little by each week. Is it too late, at my age?'),
    L('It isn\'t, and I told him so. He wrote the number down.')]),
  C('The summit', 'Reach your goal', 1, S => (S.goals.some(g => g.doneAt) ? 1 : 0), 'save', [
    Q('I had the biggest cart in the valley, and I never owned one thing on it.'),
    Q('I\'m only carrying samples now. Tricks to show people, so they know them when they see them.'),
    Q('I\'ll still come up in the mornings. Somebody has to keep you sharp.'),
    L('Four fires. I can finally put my own lamp out.')]),
];
export const OPENING = 4; // The first parts follow one another. After that there's at most one a day, so none gets lost in a pile.

// Where the story is: the current part, how far along it is, and whether its scene can be shown now.
export function storyNow(S, day = dayOf()) {
  const i = S.story.n, P = PARTS[i]; if (!P) return null;
  const have = Math.min(P.need, P.have(S)), met = have >= P.need;
  return { i, P, have, met, ready: met && (i < OPENING || S.story.day !== day) };
}
export function finishPart(S, day = dayOf()) {
  const now = storyNow(S, day); if (!now?.ready) return null;
  S.story.n++; S.story.day = day; return now;
}
