// The fixed parts of the game and the ledger. No logic here.

export const CURRENCY = {
  INR: { sym: '₹', locale: 'en-IN', goal: 50000, budget: 15000, unit: 100, quick: [100, 250, 500, 1000] },
  USD: { sym: '$', locale: 'en-US', goal: 1500, budget: 700, unit: 1, quick: [5, 10, 25, 50] },
  EUR: { sym: '€', locale: 'en-IE', goal: 1500, budget: 650, unit: 1, quick: [5, 10, 25, 50] },
  GBP: { sym: '£', locale: 'en-GB', goal: 1200, budget: 600, unit: 1, quick: [5, 10, 25, 50] },
};
export const CATS = {
  Food: { color: '#d9823b' }, Transit: { color: '#4f86a6' }, Shopping: { color: '#b8648a' }, Fun: { color: '#8a72b8' },
  Health: { color: '#4d9a72' }, Bills: { color: '#66757f' }, Other: { color: '#a08a5a' },
};
// Rent and utilities are planned for already, so they don't use up the daily line.
export const FIXED = ['Bills'];
export const GOAL_IDEAS = [
  { name: 'Emergency fund', k: 1, days: 180, icon: 'shield' }, { name: 'A trip', k: 0.7, days: 150, icon: 'compass' },
  { name: 'New laptop', k: 1.2, days: 210, icon: 'laptop' }, { name: 'Pay off a debt', k: 0.8, days: 180, icon: 'check' },
];
export const BEACON_PCT = [25, 50, 75, 100];
export const BEACON_NAME = ['Meadow beacon', 'Lake beacon', 'Ridge beacon', 'Summit beacon'];
export const REGION_NAME = ['Meadow', 'Mirror Lake', 'High Ridge', 'Summit'];
export const SPECIES = [
  { id: 'hare', name: 'Mountain hare', trees: 3, region: 0, fact: 'Changes coat twice a year, brown for summer and white for snow.' },
  { id: 'fox', name: 'Red fox', trees: 7, region: 0, fact: 'Buries spare food and remembers most of the hiding places.' },
  { id: 'deer', name: 'Roe deer', trees: 13, region: 0, fact: 'Keeps to the edge of the trees, where it can eat and still leave quickly.' },
  { id: 'owl', name: 'Tawny owl', trees: 20, region: 0, fact: 'The classic owl call is two birds, one asking and one answering.' },
  { id: 'otter', name: 'River otter', trees: 28, region: 1, fact: 'Needs clean water. If an otter stays, the lake is doing well.' },
  { id: 'heron', name: 'Grey heron', trees: 37, region: 1, fact: 'Can stand still for an hour waiting for one fish.' },
  { id: 'goat', name: 'Mountain goat', trees: 47, region: 2, fact: 'Grips with soft pads inside a hard hoof, so near-vertical rock is fine.' },
  { id: 'eagle', name: 'Golden eagle', trees: 58, region: 2, fact: 'Uses the same nest for decades and adds sticks each spring.' },
  { id: 'bear', name: 'Brown bear', trees: 72, region: 2, fact: 'Eats all autumn so it can sleep through the lean months.' },
  { id: 'leopard', name: 'Snow leopard', trees: 90, region: 3, fact: 'So rarely seen that locals call it the ghost of the mountain.' },
];
export const CAMP = [
  { need: 0, name: 'Tent and fire' }, { need: 3, name: 'Benches and lanterns' }, { need: 8, name: 'Log cabin' },
  { need: 16, name: 'Fire watchtower' }, { need: 28, name: 'Telescope and garden' },
];
export const COMPANIONS = {
  marten: { name: 'Ember', kind: 'Pine marten' }, pika: { name: 'Pip', kind: 'Mountain pika' }, kingfisher: { name: 'Reed', kind: 'Kingfisher' },
};
export const ERRANDS = {
  ember: { title: 'Stamp out the smoulders', verb: 'Stamp out', one: 'smoulder' },
  lantern: { title: 'Light the trail lanterns', verb: 'Light', one: 'lantern' },
  wood: { title: 'Gather firewood', verb: 'Pick up', one: 'bundle' },
  sign: { title: 'Straighten the trail signs', verb: 'Straighten', one: 'sign' },
};
export const SPOTS = 3;
export const WAITS = [1, 3, 7];
