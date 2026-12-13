// Wildlife: twelve species, each drawn by one plain rule from the ledger.
// Rules read fields from the model (see model.js). Art is flat SVG, facing right.

import { pct } from './util.js';

export const ART = {
  fox: { vb: [48, 26], svg: `<g class="tail"><path fill="#c4622d" d="M14,11C8,9 2,12 1,19C4,17 7,17 9,18C11,19 13,17 15,15Z"/><path fill="#efe2cc" d="M1,19C2,17.2 3.8,16.6 5.6,17C4.2,18.4 2.6,19 1,19Z"/></g><path fill="#8e4320" d="M31,18L31.6,25L30,25L29.4,18.6ZM19,18.4L18.6,25L17,25L17.2,18Z"/><path fill="#c4622d" d="M13,10C18,7 30,7 35,9L38,6L39,2L41,5L43,2L44,7C46,8 48,10 48,11L44,12C42,13 40,14 38,15C37,17 36,18 36,19L36,25L34,25L33,18C28,19 22,19 18,18L16,25L14,25L14,17C12,15 12,12 13,10Z"/><path fill="#efe2cc" d="M44,12C42,13 40,14 38,15L39.5,12.4Z"/><path fill="#2a1a10" d="M39,2L41,5L40,5.6ZM43,2L44,7L43,6.2ZM47.4,10.4L48,11L46.9,11.4Z"/><circle cx="43.6" cy="8.6" r=".6" fill="#2a1a10"/>` },
  hare: { vb: [34, 27], svg: `<path fill="#8f7357" d="M5.5,24.2L16.6,24.2C17.6,24.4 17.8,26 16.8,26.4L5.4,26.4Z"/><path fill="#a88a6c" d="M5,24.4C1,24.4 1,17 4,14C7,10.5 13,9.5 18,11C20,11.6 21.5,12.6 22.5,13.6L23.4,9C23.1,5 23.8,1.2 25,1C26.2,.8 26.4,4.5 25.6,8.6L26.4,8.8C27.4,4.4 28.8,1.6 29.8,2C30.8,2.4 29.8,6.4 28.2,10.2C30.6,11.2 32.6,13.2 33,15.2C33.2,16.4 32.2,17 31,17L27.5,17.2C26,18.8 24,19.8 22,20.4L23.2,26L21.2,26L19.2,21.2C16.5,22.6 13,24.4 9.5,24.4Z"/><path fill="#ecdcc4" d="M3.2,15.4C1.8,16.4 1.4,18.8 3,19.4C4.4,19.8 5.2,17.6 4.6,15.8Z"/><path fill="#6f5640" d="M25.2,2.4L25.4,7.6L24.6,7.4ZM29.2,3L27.8,8.4L27.2,8.2Z"/><circle cx="29.6" cy="13" r=".7" fill="#20140c"/>` },
  bear: { vb: [50, 28], svg: `<path fill="#141110" d="M31,18.6L32,27L28.6,27L28,19.4ZM17.2,19.4L17.6,27L14.2,27L14.8,19.2Z"/><path fill="#221d1b" d="M3,15.6C3,8 10,4 20,4C26,4 31,4.6 34,6C36,4.4 39,3.8 41.2,4.4L42,3C42.8,2.4 43.8,2.8 43.8,3.8C45.6,5 47,7.2 47.6,9.4L49.2,10.6C49.8,11.4 49.4,12.4 48.4,12.6L45,13C43.4,14.4 41.6,15.6 40,16.2L39.2,27L35.6,27L34.6,19C29,20.4 20,20.4 14.6,19.4L13.6,27L10,27L9.6,20.6C5.6,20.2 3,18.4 3,15.6Z"/><path fill="#9c805f" d="M45.4,8.6C47,9 48.4,10 49.2,10.8C49.6,11.6 49.2,12.4 48.2,12.6L45,13C45.6,11.6 45.8,10 45.4,8.6Z"/><circle cx="48.7" cy="10.9" r=".6" fill="#141110"/><circle cx="44.3" cy="7.4" r=".6" fill="#cdbfa6"/>` },
  redpanda: { vb: [44, 23], svg: `<g class="tail"><path fill="#b4552c" d="M12,12C7,11 2.6,13.6 1.2,19C3.4,17.4 6,17 8.4,17.4C10.4,17.8 12.4,16.4 13.6,14.4Z"/><path fill="#6e3016" d="M3.6,16.2C4.4,15.4 5.6,14.8 6.8,14.6L7.6,16.8C6.2,16.9 4.8,17.2 3.6,17.8ZM9.4,13.4C10.2,13 11.2,12.8 12.2,12.8L12.6,14.8C11.6,15.2 10.6,15.6 9.8,16Z"/></g><path fill="#2a1712" d="M14.6,16.2L14,22.4L16.4,22.4L17.4,17ZM18.4,17.2L19,22.4L21.2,22.4L21,17.6ZM30.6,17.2L31.2,22.4L33.6,22.4L33.4,16.6ZM34.2,16.2L36.4,22.2L38.4,21.8L35.6,15Z"/><path fill="#b4552c" d="M11.6,11.6C14,8.4 20,7.2 26,7.6C29,7.8 31.4,8.6 33,9.4C34.4,7.6 36.4,6.6 38.6,6.6L39.4,5.2L40.4,6.8C42.2,7.6 43.4,9.4 43.6,11C43.7,12 43,12.6 42,12.6L39.6,12.8C38.4,14 36.6,14.8 35,15L34.2,17C28,18.4 19,18.2 14.4,16.6C12.6,15.6 11.4,13.6 11.6,11.6Z"/><path fill="#f0e4d0" d="M40.2,8.6C41.6,9 42.8,10 43.2,11L41.4,11.4C40.8,10.4 40.4,9.6 40.2,8.6ZM38.6,7L39.4,5.6L39.9,7.1Z"/><circle cx="40.5" cy="9.7" r=".6" fill="#1a0f0b"/>` },
  stag: { vb: [40, 41], svg: `<path fill="#3b2c21" d="M31,30L31.5,40L30,40L29.5,30ZM17,30L16.5,40L15,40L15.5,30Z"/><path fill="#5c4331" d="M12,21C16,18 30,18 34,20C37,21 38,24 37,27L36,40L34,40L33,30C28,31 19,31 15,30L14,40L12,40L12,29C10,27 10,23 12,21Z"/><path fill="#5c4331" d="M14,23L9,12C8,10 6,9.5 4,10.5L.5,13L1.2,14.5L5,14.2L10.5,25Z"/><path fill="#5c4331" d="M8,10.4L11.2,8.4L9.8,11.4Z"/><path fill="#d9c7a3" d="M36,21.2L38.6,22.4L36.6,24Z"/><circle cx="5.4" cy="11.6" r=".55" fill="#1d1510"/><path fill="none" stroke="#d6c4a0" stroke-width="1.3" stroke-linecap="round" d="M6,10L4.5,3M5.2,6.5L1.8,4M4.8,4.5L6.5,1M8,9.5L10.5,2.5M9.6,5.2L13,3.5M10.3,3.2L9.5,.5"/>` },
  owl: { vb: [20, 28], svg: `<path fill="#4a3a2c" d="M10,4.5L5.5,.5L6.8,6C3.5,8 2.2,12.5 3,18C3.8,23 6.8,26.5 10,26.5C13.2,26.5 16.2,23 17,18C17.8,12.5 16.5,8 13.2,6L14.5,.5Z"/><path fill="#7a6247" d="M6.2,14.5C7.4,21 12.6,21 13.8,14.5C13.4,22.5 6.6,22.5 6.2,14.5Z"/><g class="blink"><circle cx="7.6" cy="9.6" r="1.8" fill="#f4b24f"/><circle cx="12.4" cy="9.6" r="1.8" fill="#f4b24f"/><circle cx="7.6" cy="9.8" r=".75" fill="#140f0b"/><circle cx="12.4" cy="9.8" r=".75" fill="#140f0b"/></g><path fill="#241a12" d="M10,11L9.2,12.6L10,13.9L10.8,12.6Z"/><path stroke="#241a12" stroke-width="1" d="M8,26.3V28M12,26.3V28"/>` },
  otter: { vb: [40, 14], svg: `<g class="bob"><path fill="#4b3728" d="M8.5,10.2C12,4.6 22,4 27.5,9.8Z"/><path fill="#4b3728" d="M27,10C26.6,5.2 29.4,2 33.5,2C37,2 39.6,4 39.6,6.2C39.6,7.6 38.5,8.5 37,8.7L35,10Z"/><path fill="#4b3728" d="M30.4,3.2L30.8,1.2L32.2,2.4Z"/><circle cx="35.6" cy="4.7" r=".75" fill="#efe2cc"/><path fill="#4b3728" d="M1.5,10.2C3.5,8.6 6.4,8.6 8,10.2Z"/></g><path fill="none" stroke="#d9eef2" stroke-opacity=".75" stroke-width=".9" stroke-linecap="round" d="M0,11.2C4,10.4 7,12.2 12,11.2S22,12.2 28,11.2S36,12.2 40,11.2"/>` },
  beaver: { vb: [44, 19], svg: `<path fill="#3a2a1f" d="M1,13.4C.8,10.8 5,9.8 11,10.6L12.6,13C8,14.8 3,15.4 1,13.4Z"/><path fill="none" stroke="#2a1d15" stroke-width=".5" d="M3,11.6L5,14M6,11L8,13.8M9,10.8L10.6,13.2"/><path fill="#6b4a33" d="M11,12C11,6.5 17,3.5 25,3.8C30,4 33.5,5.8 35,8C37.5,7.6 40.5,8.4 42,10.2C43,11.4 42.6,12.6 41.2,12.8L38.6,13C37.4,14.6 35,15.4 33,15.6L33.4,17.6L31,17.6L30,15.8C25,16.4 19,16.4 15.6,16L15.6,17.6L13.4,17.6L13.4,15.4C12,14.6 11,13.4 11,12Z"/><path fill="#4e3626" d="M35.6,6.6L36.4,5L37.6,6.4Z"/><circle cx="38.4" cy="9.4" r=".7" fill="#1a110b"/><path fill="#e9dcc0" d="M41.2,12.6L41.4,14.2L40.3,14L40.3,12.7Z"/>` },
  heron: { vb: [26, 40], svg: `<path fill="none" stroke="#5e6a70" stroke-width="1.1" stroke-linecap="round" d="M13.4,25.4L12.8,38.6M15.4,25.2L16.4,38.6M12.8,38.6L10.6,39.4M16.4,38.6L18.6,39.2"/><path fill="#9aa7ad" d="M9,22C7,17 9,13 13,12.4C15,12.1 16.4,12.6 17.4,13.4C18,10 17,7.4 15.6,6C14.6,5 14.8,3 16.4,2.4C18,1.8 19.6,2.8 20,4.4L25.6,5.6L20.2,6.4C19.8,8.6 19.6,11.4 20,14C20.6,17.6 20,21 18,23.2C16,25.4 12.6,26 10.4,25C8,25.8 5.4,25.4 3.6,24.4C6,24 7.8,23.2 9,22Z"/><path fill="#6c787e" d="M9.4,21.6C10.6,18 13.6,16.6 16.6,17.4C14.6,19.6 12.4,21.6 9.4,21.6Z"/><path fill="#2d363b" d="M15.8,2.8L20.4,3.4L19.4,2.2ZM17.2,3.2L13.4,4.8L16.2,4Z"/><circle cx="18.5" cy="4.3" r=".55" fill="#1a1f22"/>` },
  goat: { vb: [38, 35], svg: `<path fill="#2b2824" d="M8.6,32.6h2.4V34.4H8.6ZM25.6,32.6H28V34.4H25.6Z"/><path fill="#d2cdc1" d="M23.4,22.8L24,32.6H21.8L21,23.2ZM13.6,23.2L13.6,32.6H11.6L11.8,22.8Z"/><path fill="#e8e4da" d="M6,14C6,10.5 10,9 16,9L26,9C27.5,7.2 28.5,5.8 29.5,5.2L30.5,3.5L31.5,5.4C33.5,6.2 35.5,8.6 36.5,11.2C37,12.4 36.4,13.2 35.2,13.2L33,13C32.6,14.6 32,16.4 31,17.6L30.4,20.8C29.6,21.6 28.8,21.8 28,21.4L28,32.6L25.6,32.6L25,23C21,23.8 15,23.8 11.6,22.8L11,32.6L8.6,32.6L8.4,21.4C6.8,20 6,17.6 6,14Z"/><path fill="#1d1a16" d="M29.4,5.6C29.4,3 30.2,1 31.6,.4C30.8,2.2 30.8,3.8 31.2,5.4Z"/><path fill="#cfc8b8" d="M31,17.6C30.6,19.8 29.8,21.6 28.6,22.2L29.6,17.8Z"/><circle cx="32.2" cy="9" r=".65" fill="#1d1a16"/><path fill="#c4bdad" d="M6.4,13C5,12.4 4.2,13.4 4.6,14.8C5.4,14.6 6.2,14 6.4,13Z"/>` },
  eagle: { vb: [60, 20], svg: `<path fill="#3a2d22" d="M30,7.5C24,5.5 16,3.8 8,4.8L2,3L4.8,6L.8,6.4L5.6,8L2,9.4L8,10C16,10.2 24,10 28,11L27.2,15.5L30,17.6L32.8,15.5L32,11C36,10 44,10.2 52,10L58,9.4L54.4,8L59.2,6.4L55.2,6L58,3L52,4.8C44,3.8 36,5.5 30,7.5Z"/><path fill="#b58b4e" d="M28.7,8C28.7,5.6 29.2,4.3 30,4.3C30.8,4.3 31.3,5.6 31.3,8Z"/>` },
  leopard: { vb: [54, 22], svg: `<path fill="#cfd2cb" d="M9,14C4,15 2,18 4,21C6,22.2 9,21.2 8.2,19.2C6.4,19.4 5.2,18.2 7,16.2Z"/><path fill="#cfd2cb" d="M8,14C10,10 16,8 24,8C30,8 34,9 38,10L40,7C41,6 43,6 44,7L46,6L47,8C49,9 50,11 49,12L46,13C44,14 42,15 40,15L40,20L37,20L36,16C30,17 22,17 16,16L15,20L12,20L12,16C10,16 8,15 8,14Z"/><g fill="#6c716e"><circle cx="16" cy="12.4" r="1"/><circle cx="20.5" cy="10.6" r="1"/><circle cx="25" cy="11.8" r="1.1"/><circle cx="29.5" cy="10.4" r=".9"/><circle cx="33.5" cy="12" r="1"/><circle cx="21.5" cy="14.2" r=".8"/><circle cx="28" cy="14.5" r=".8"/><circle cx="5.4" cy="19.6" r=".8"/><circle cx="7.2" cy="16.8" r=".7"/></g><circle cx="45.4" cy="9.3" r=".6" fill="#2b2f2d"/>` },
};

export const artSVG = (id, cls = '') => {
  const a = ART[id];
  return `<svg class="${cls}" viewBox="0 0 ${a.vb[0]} ${a.vb[1]}" aria-hidden="true">${a.svg}</svg>`;
};

// home: where a resident animal stands on the 1600x500 map. s is the drawing scale.
export const SPECIES = [
  {
    id: 'hare', name: 'Snowshoe hare', latin: 'Lepus americanus', zone: 'meadow', home: { x: 150, y: 458, s: 0.72 },
    rule: 'Log something on 3 of the last 4 days',
    test: m => m.loggedDays4 >= 3,
    prog: m => [m.loggedDays4 / 3, `${Math.min(m.loggedDays4, 3)} of 3 days logged`],
    arrive: 'Hare in the meadow grass. It likes a ledger that gets written in.',
    gone: 'Went to ground when the ledger went quiet.',
    note: 'Nervous and quick, always where the grass is short. Turns up for regular check-ins.',
  },
  {
    id: 'fox', name: 'Red fox', latin: 'Vulpes vulpes', zone: 'meadow', home: { x: 292, y: 452, s: 0.62 },
    rule: 'Three days in a row under your daily line',
    test: m => m.streak >= 3,
    prog: m => [m.streak / 3, `${Math.min(m.streak, 3)} of 3 days`],
    arrive: 'Fox is back on the meadow edge. Three clean days will do that.',
    gone: 'Left the meadow when the run of clean days ended.',
    note: 'Works the meadow edge at dusk. Does not care for delivery scooters.',
  },
  {
    id: 'bear', name: 'Black bear', latin: 'Ursus americanus', zone: 'meadow', home: { x: 372, y: 438, s: 0.74 },
    rule: 'One zero-spend day in the last week',
    test: m => m.zeroDays7 >= 1,
    prog: m => [m.zeroDays7 >= 1 ? 1 : 0, m.zeroDays7 ? 'A zero-spend day this week' : 'No zero-spend day this week'],
    arrive: 'Black bear came down to the meadow edge. A day with nothing spent brings it in.',
    gone: 'Went back up into the trees. A zero-spend day would bring it down again.',
    note: 'Big, slow and patient. Eats berries, ignores people, and trusts a quiet day.',
  },
  {
    id: 'redpanda', name: 'Red panda', latin: 'Ailurus fulgens', zone: 'ridge', home: { x: 512, y: 446, s: 0.56 },
    rule: 'No impulse buys for 7 days',
    test: m => m.history >= 3 && m.impulse7 === 0,
    prog: m => [Math.min(m.daysSinceImpulse, 7) / 7, m.impulse7 ? `${Math.min(m.daysSinceImpulse, 7)} of 7 days clear` : 'No impulse buys this week'],
    arrive: 'Red panda in the low branches by the ridge trail. A week with no impulse buys.',
    gone: 'Climbed out of sight after a big shopping day.',
    note: 'Shy and particular. An impulse buy is any shopping or fun entry over one and a half days of your line.',
  },
  {
    id: 'stag', name: 'Alpine stag', latin: 'Cervus elaphus', zone: 'ridge', home: { x: 668, y: 384, s: 0.7 },
    rule: 'Savings goal at 40%',
    test: m => m.reservePct >= 0.4,
    prog: m => [m.reservePct / 0.4, `${pct(m.reservePct)} of goal`],
    arrive: 'Stag on the ridge at first light. The goal is past 40%, so it has reason to stay.',
    gone: 'Moved off when the goal dipped under 40%.',
    note: 'Comes down to the ridge when the reserve runs deep. Spooks easily.',
  },
  {
    id: 'owl', name: 'Great horned owl', latin: 'Bubo virginianus', zone: 'ridge', home: { x: 757, y: 293, s: 0.72 },
    rule: "Food under three days' line across 7 days",
    test: m => m.history >= 3 && m.cat7.Food <= m.owlCap,
    prog: m => [m.cat7.Food > 0 ? m.owlCap / m.cat7.Food : 1, `Food at ${pct(m.cat7.Food / Math.max(1, m.owlCap))} of the cap`],
    arrive: 'Owl is back in the big pine. Kitchen has been quiet this week.',
    gone: 'Left the big pine when the kitchen got loud.',
    note: 'Roosts in the big pine on the ridge. Hears every late-night order.',
  },
  {
    id: 'otter', name: 'River otter', latin: 'Lontra canadensis', zone: 'lake', home: { x: 842, y: 463, s: 0.62 },
    rule: '7-day spend at or under 85% of the line',
    test: m => m.history >= 3 && m.ratio7 <= 0.85,
    prog: m => [m.ratio7 > 0 ? 0.85 / m.ratio7 : 1, `7-day spend at ${pct(m.ratio7)} of the line`],
    arrive: 'Otter spotted where the creek leaves the lake. Water is running high.',
    gone: 'Left the creek when spending ran over the line.',
    note: 'Needs the creek running high. It runs high when the week runs light.',
  },
  {
    id: 'beaver', name: 'Beaver', latin: 'Castor canadensis', zone: 'lake', home: { x: 1000, y: 437, s: 0.56 },
    rule: 'Two deposits in 7 days',
    test: m => m.deposits7 >= 2,
    prog: m => [m.deposits7 / 2, `${Math.min(m.deposits7, 2)} of 2 deposits`],
    arrive: 'Beavers are working on the lodge again. Two deposits in a week gets them building.',
    gone: 'Lodge has gone quiet. Small deposits count.',
    note: 'Builds in small pieces, every day. Any deposit counts, however small.',
  },
  {
    id: 'heron', name: 'Grey heron', latin: 'Ardea cinerea', zone: 'lake', home: { x: 1148, y: 444, s: 0.64 },
    rule: 'No late-night orders for 3 nights',
    test: m => m.history >= 2 && m.lateNights3 === 0,
    prog: m => [m.lateNights3 ? 0 : 1, m.lateNights3 ? 'A late order in the last 3 nights' : 'Three quiet nights'],
    arrive: 'Heron standing in the shallows. Three quiet nights in a row.',
    gone: 'Flew off after a late order. It hates being woken.',
    note: 'Stands still in the shallows for hours. A late-night order is anything for food, shopping or fun after 22:00.',
  },
  {
    id: 'goat', name: 'Mountain goat', latin: 'Oreamnos americanus', zone: 'summit', home: { x: 1318, y: 330, s: 0.6 },
    rule: 'Under the line on 5 of the last 7 days',
    test: m => m.under7 >= 5,
    prog: m => [m.under7 / 5, `${Math.min(m.under7, 5)} of 5 days`],
    arrive: 'Mountain goat on the cliffs below the summit. Five good days out of seven.',
    gone: 'Went back over the ridge. Five good days in a week brings it back.',
    note: 'Sure-footed. It does not need a perfect week, just a steady one.',
  },
  {
    id: 'eagle', name: 'Golden eagle', latin: 'Aquila chrysaetos', zone: 'summit', home: { x: 1340, y: 120, s: 0.6 },
    rule: 'Save 35% of what moves in 7 days',
    test: m => m.saveRate >= 0.35,
    prog: m => [m.saveRate / 0.35, `${pct(m.saveRate)} save rate`],
    arrive: 'Golden eagle overhead, riding the thermals. Save rate cleared 35%.',
    gone: 'Stopped circling when deposits dried up.',
    note: 'Rides the thermals over the summit. Shows up when deposits outpace spending.',
  },
  {
    id: 'leopard', name: 'Snow leopard', latin: 'Panthera uncia', zone: 'summit', home: { x: 1452, y: 262, s: 0.52 },
    rule: '7 days under the line with health at 85% or more',
    test: m => m.streak >= 7 && m.health >= 85,
    prog: m => [Math.min(m.streak / 7, m.health / 85), `${Math.min(m.streak, 7)} of 7 days, health ${m.health}%`],
    arrive: 'Snow leopard on the high ledge. I have seen it twice in four years up here.',
    gone: 'Went back up the scree.',
    note: 'Lives on the high ledge below the summit. Rare, and it knows it.',
  },
];
export const SPX = Object.fromEntries(SPECIES.map(s => [s.id, s]));
