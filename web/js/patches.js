// Ranger patches: milestones that stay earned once reached.

import { SPECIES } from './species.js';

export const PATCHES = [
  { id: 'first_log', name: 'First entry', desc: 'Log your first expense or deposit.', icon: 'ledger', color: '#7fa9c0', test: (S) => S.txns.length >= 1 },
  { id: 'log_7', name: 'Week of notes', desc: 'Log entries on 7 different days.', icon: 'ledger', color: '#bcae95', test: (S) => new Set(S.txns.map(t => new Date(t.ts).toDateString())).size >= 7 },
  { id: 'streak_3', name: 'Three clear days', desc: 'Stay under your line three days running.', icon: 'pine', color: '#8fc49a', test: (S, m) => m.streak >= 3 },
  { id: 'streak_7', name: 'Clear week', desc: 'Stay under your line seven days running.', icon: 'pine', color: '#6fae86', test: (S, m) => m.streak >= 7 },
  { id: 'streak_14', name: 'Two clear weeks', desc: 'Stay under your line fourteen days running.', icon: 'forest', color: '#4f9a72', test: (S, m) => m.streak >= 14 },
  { id: 'zero_day', name: 'Zero day', desc: 'Get through a whole day without spending.', icon: 'haze', color: '#c9b98f', test: (S, m) => m.zeroDays7 >= 1 },
  { id: 'first_save', name: 'First deposit', desc: 'Put money toward your goal.', icon: 'Savings', color: '#8fc49a', test: (S) => S.txns.some(t => t.type === 'saving') },
  { id: 'goal_25', name: 'Cairn', desc: 'Reach 25% of your savings goal.', icon: 'flag', color: '#bcae95', test: (S, m) => m.reservePct >= 0.25 },
  { id: 'goal_50', name: 'Weather flags', desc: 'Reach half of your savings goal.', icon: 'flag', color: '#e6cb72', test: (S, m) => m.reservePct >= 0.5 },
  { id: 'goal_75', name: 'High camp', desc: 'Reach 75% of your savings goal.', icon: 'flag', color: '#f0a45a', test: (S, m) => m.reservePct >= 0.75 },
  { id: 'goal_100', name: 'Summit', desc: 'Reach your savings goal.', icon: 'flag', color: '#e07a55', test: (S, m) => m.reservePct >= 1 },
  { id: 'tracker_5', name: 'Tracker', desc: 'Log five wildlife sightings.', icon: 'paw', color: '#c4622d', test: (S) => S.sightings.length >= 5 },
  { id: 'all_species', name: 'Full valley', desc: 'See all twelve species in the valley.', icon: 'binoc', color: '#7fa9c0', test: (S) => SPECIES.every(sp => S.seen[sp.id]) },
  { id: 'quests_5', name: 'Five directives', desc: 'Finish five field directives.', icon: 'check', color: '#e6cb72', test: (S) => S.claims.length >= 5 },
  { id: 'level_5', name: 'Cabin warming', desc: 'Grow the forest to level 5.', icon: 'forest', color: '#a7744d', test: (S, m) => m.level.n >= 5 },
  { id: 'level_10', name: 'Hot spring', desc: 'Grow the forest to level 10.', icon: 'forest', color: '#d98a6a', test: (S, m) => m.level.n >= 10 },
];

// Records newly earned patches on the state and returns them.
export function awardPatches(S, m, now) {
  const fresh = [];
  for (const p of PATCHES) if (!S.patches[p.id] && p.test(S, m)) { S.patches[p.id] = now; fresh.push(p); }
  return fresh;
}
