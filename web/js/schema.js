// Timberline v6 — Unified Data Schema, Game Constants & World Templates
// Connects: SavingsGoal, Transaction, ExpeditionNode, BattleState, Companion, CampProgress

export const SCHEMA_VERSION = 6;
export const STORAGE_KEY = 'timberline.v6.state';

export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', defaultTarget: 50000, quickDeposits: [250, 500, 1000, 2500] },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', defaultTarget: 2000,  quickDeposits: [10, 25, 50, 100] },
  EUR: { code: 'EUR', symbol: '€', locale: 'de-DE', defaultTarget: 1800,  quickDeposits: [10, 25, 50, 100] },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', defaultTarget: 1500,  quickDeposits: [10, 20, 50, 100] },
};

export const GOAL_PRESETS = [
  { id: 'emergency', name: 'Emergency Fund',  icon: 'shield',   ratio: 1.0,  days: 120, desc: 'Calm safety cushion for surprises' },
  { id: 'travel',    name: 'Mountain Escape', icon: 'compass',  ratio: 0.6,  days: 90,  desc: 'Flights, stays & trail memories' },
  { id: 'gadget',    name: 'Next-Gen Gear',   icon: 'laptop',   ratio: 0.8,  days: 75,  desc: 'Upgrade without debt or guilt' },
  { id: 'home',      name: 'Sanctuary Fund',  icon: 'cabin',    ratio: 1.5,  days: 180, desc: 'Deposit, decor, or future base' },
];

export const CATEGORY_ICONS = [
  { id: 'shield',  label: 'Safety' },
  { id: 'compass', label: 'Travel' },
  { id: 'laptop',  label: 'Tech' },
  { id: 'cabin',   label: 'Home' },
  { id: 'spark',   label: 'Dream' },
  { id: 'edu',     label: 'Growth' },
];

export const TEMPTATION_PRESETS = [
  { label: 'Skipped takeout',    pctOfDaily: 0.8 },
  { label: 'Skipped impulse cart', pctOfDaily: 1.2 },
  { label: 'Made coffee at home', pctOfDaily: 0.35 },
  { label: 'Canceled unused sub', pctOfDaily: 1.0 },
];

// 3 Starter Companions (preserving Timberline's Ember, Pip & Reed with distinct battle skills)
export const COMPANIONS = {
  ember: {
    id: 'ember',
    name: 'Ember',
    species: 'Pine Marten',
    role: 'Burst Striker',
    color: '#E89B4C',
    accent: '#FF7B29',
    passive: '+15% Strike damage when your savings streak is 3+ days',
    skill: {
      name: 'Cinder Fang',
      cost: 2,
      kind: 'damage_burn',
      multiplier: 1.85,
      desc: 'Deals heavy fire damage and pierces enemy guard.',
    },
  },
  pip: {
    id: 'pip',
    name: 'Pip',
    species: 'Mountain Pika',
    role: 'Resolve Guardian',
    color: '#A7D184',
    accent: '#6BBF59',
    passive: '+1 bonus Resolve Shield charge after every Resisted Temptation',
    skill: {
      name: 'Aegis Burrow',
      cost: 2,
      kind: 'heal_shield',
      healPct: 0.32,
      desc: 'Restores 32% HP and grants an instant Resolve Shield.',
    },
  },
  reed: {
    id: 'reed',
    name: 'Reed',
    species: 'Alpine Kingfisher',
    role: 'Precision Scout',
    color: '#73C2DC',
    accent: '#38BDF8',
    passive: '+20% Crit chance and +1 bonus Camp Timber on every battle win',
    skill: {
      name: 'Gale Dive',
      cost: 2,
      kind: 'crit_strike',
      multiplier: 1.6,
      desc: 'Guaranteed critical strike that refunds 1 Resolve.',
    },
  },
};

// 5 Visual Tiers of Timberline Camp (upgraded by lifetime milestones / timber)
export const CAMP_TIERS = [
  { tier: 1, name: 'Tent',               minMilestones: 0,  minTimber: 0,   desc: 'A weatherproof canvas tent pitched at the edge of the pines.' },
  { tier: 2, name: 'Campfire Outpost',   minMilestones: 1,  minTimber: 40,  desc: 'Warm stone hearth, supply crate, and lantern post.' },
  { tier: 3, name: 'Timber Cabin',       minMilestones: 2,  minTimber: 110, desc: 'Hand-hewn cedar cabin with a glowing loft window.' },
  { tier: 4, name: 'Watchtower Lodge',   minMilestones: 4,  minTimber: 220, desc: 'Elevated alpine lookout scanning the whole ridge.' },
  { tier: 5, name: 'Mountain Sanctuary', minMilestones: 6,  minTimber: 360, desc: 'A beacon of financial calm beneath the northern aurora.' },
];

// Permanent Relics awarded upon completing a 100% Savings Goal & Summit Boss
export const RELIC_CATALOG = [
  { id: 'sun_compass',   name: 'Sun Compass',     bonus: '+10% Trail Energy from deposits',  icon: 'compass', color: '#F2B866' },
  { id: 'amber_lantern', name: 'Amber Lantern',   bonus: '+8 Max HP in Wild Expeditions',    icon: 'lantern', color: '#E89B4C' },
  { id: 'glacier_bell',  name: 'Glacier Bell',    bonus: '+12% Skill damage vs Bosses',      icon: 'bell',    color: '#7DD3FC' },
  { id: 'pine_crown',    name: 'Summit Crown',    bonus: '+1 starting Resolve each battle',  icon: 'crown',   color: '#86EFAC' },
  { id: 'aurora_prism',  name: 'Aurora Prism',    bonus: '+20% Camp Timber on victories',    icon: 'prism',   color: '#C4B5FD' },
];

// 4-Stage Expedition Region mapped directly to Goal Progress (0% -> 100%)
export const EXPEDITION_STAGES = [
  {
    stage: 1,
    id: 'pine_foothills',
    name: 'Pine Foothills',
    range: [0, 25],
    bossUnlockPct: 25,
    themeColor: '#4B8B6B',
    skyTop: '#102421',
    skyBot: '#1E3D34',
    nodes: [
      { id: 's1_n1', index: 1, kind: 'wild', unlockPct: 0,  energyCost: 1, enemy: { id: 'impulse_imp',   name: 'Impulse Imp',        tag: 'Impulse Creature',   hp: 44, atk: 7,  timber: 8,  xp: 22, sprite: 'imp',     color: '#F472B6' } },
      { id: 's1_n2', index: 2, kind: 'wild', unlockPct: 8,  energyCost: 1, enemy: { id: 'snack_gremlin', name: 'Takeout Gremlin',    tag: 'Late-Night Craving', hp: 52, atk: 8,  timber: 10, xp: 26, sprite: 'gremlin', color: '#FB923C' } },
      { id: 's1_n3', index: 3, kind: 'wild', unlockPct: 16, energyCost: 1, enemy: { id: 'sub_leech',     name: 'Subscription Leech', tag: 'Recurring Drain',    hp: 60, atk: 9,  timber: 12, xp: 30, sprite: 'leech',   color: '#A78BFA' } },
      { id: 's1_boss', index: 4, kind: 'boss', unlockPct: 25, energyCost: 1, enemy: { id: 'foothills_guardian', name: 'Bramble Hoarder', tag: '25% Milestone Boss', hp: 92, atk: 12, timber: 28, xp: 60, sprite: 'boss_bramble', color: '#F59E0B', isBoss: true } },
    ],
  },
  {
    stage: 2,
    id: 'misty_gorge',
    name: 'Misty Gorge',
    range: [25, 50],
    bossUnlockPct: 50,
    themeColor: '#4B7F9E',
    skyTop: '#10202C',
    skyBot: '#214254',
    nodes: [
      { id: 's2_n1', index: 1, kind: 'wild', unlockPct: 25, energyCost: 1, enemy: { id: 'flash_wisp',    name: 'Flash-Sale Wisp',   tag: 'FOMO Illusion',      hp: 68, atk: 11, timber: 14, xp: 34, sprite: 'wisp',    color: '#38BDF8' } },
      { id: 's2_n2', index: 2, kind: 'wild', unlockPct: 33, energyCost: 1, enemy: { id: 'cart_mimic',    name: 'Cart Mimic',        tag: 'One-Click Trap',     hp: 76, atk: 12, timber: 16, xp: 38, sprite: 'mimic',   color: '#FBBF24' } },
      { id: 's2_n3', index: 3, kind: 'wild', unlockPct: 42, energyCost: 1, enemy: { id: 'fee_stalker',   name: 'Hidden-Fee Shade',  tag: 'Silent Siphon',      hp: 84, atk: 13, timber: 18, xp: 42, sprite: 'shade',   color: '#94A3B8' } },
      { id: 's2_boss', index: 4, kind: 'boss', unlockPct: 50, energyCost: 1, enemy: { id: 'gorge_guardian', name: 'Mire Leviathan', tag: '50% Milestone Boss', hp: 122, atk: 15, timber: 38, xp: 85, sprite: 'boss_mire', color: '#06B6D4', isBoss: true } },
    ],
  },
  {
    stage: 3,
    id: 'frozen_ridge',
    name: 'Frozen Ridge',
    range: [50, 75],
    bossUnlockPct: 75,
    themeColor: '#6C84C2',
    skyTop: '#141B30',
    skyBot: '#2B3A5E',
    nodes: [
      { id: 's3_n1', index: 1, kind: 'wild', unlockPct: 50, energyCost: 1, enemy: { id: 'fomo_phantom',  name: 'FOMO Phantom',      tag: 'Hype Mirage',        hp: 94,  atk: 15, timber: 20, xp: 48, sprite: 'phantom', color: '#F43F5E' } },
      { id: 's3_n2', index: 2, kind: 'wild', unlockPct: 58, energyCost: 1, enemy: { id: 'burnout_golem', name: 'Stress-Buy Golem',  tag: 'Retail Therapy',     hp: 106, atk: 16, timber: 22, xp: 52, sprite: 'golem',   color: '#F97316' } },
      { id: 's3_n3', index: 3, kind: 'wild', unlockPct: 67, energyCost: 1, enemy: { id: 'credit_drake',  name: 'Installment Drake', tag: 'Deferred Weight',    hp: 116, atk: 17, timber: 25, xp: 58, sprite: 'drake',   color: '#C084FC' } },
      { id: 's3_boss', index: 4, kind: 'boss', unlockPct: 75, energyCost: 1, enemy: { id: 'ridge_guardian', name: 'Glacier Warden', tag: '75% Milestone Boss', hp: 156, atk: 19, timber: 50, xp: 115, sprite: 'boss_glacier', color: '#818CF8', isBoss: true } },
    ],
  },
  {
    stage: 4,
    id: 'timberline_summit',
    name: 'Timberline Summit',
    range: [75, 100],
    bossUnlockPct: 100,
    themeColor: '#D98A42',
    skyTop: '#1A1826',
    skyBot: '#4A2F33',
    nodes: [
      { id: 's4_n1', index: 1, kind: 'wild', unlockPct: 75, energyCost: 1, enemy: { id: 'lifestyle_wyrm', name: 'Creep Wyrm',        tag: 'Lifestyle Creep',    hp: 124, atk: 18, timber: 26, xp: 64, sprite: 'drake',   color: '#FB7185' } },
      { id: 's4_n2', index: 2, kind: 'wild', unlockPct: 83, energyCost: 1, enemy: { id: 'drift_titan',    name: 'Apathy Sentinel',   tag: 'Goal Drift',         hp: 136, atk: 19, timber: 28, xp: 70, sprite: 'golem',   color: '#FBBF24' } },
      { id: 's4_n3', index: 3, kind: 'wild', unlockPct: 92, energyCost: 1, enemy: { id: 'echo_wraith',    name: 'Doubt Wraith',      tag: 'Final Hesitation',   hp: 148, atk: 20, timber: 32, xp: 78, sprite: 'phantom', color: '#E879F9' } },
      { id: 's4_boss', index: 4, kind: 'summit_boss', unlockPct: 100, energyCost: 1, enemy: { id: 'summit_sovereign', name: 'Apex Sovereign', tag: '100% Summit Boss', hp: 195, atk: 22, timber: 80, xp: 160, sprite: 'boss_summit', color: '#F59E0B', isBoss: true, isSummit: true } },
    ],
  },
];

// Tutorial enemy for Onboarding Step 3 (fast 2-turn guided battle)
export const TUTORIAL_ENEMY = {
  id: 'tutorial_imp',
  name: 'Impulse Imp',
  tag: 'Training Encounter',
  hp: 32,
  atk: 8,
  timber: 10,
  xp: 20,
  sprite: 'imp',
  color: '#F472B6',
};

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function dateKey(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createInitialExpeditionMap() {
  const map = {};
  for (const st of EXPEDITION_STAGES) {
    for (const node of st.nodes) {
      map[node.id] = {
        nodeId: node.id,
        stage: st.stage,
        kind: node.kind,
        unlockPct: node.unlockPct,
        cleared: false,
        clearedAt: null,
        attempts: 0,
      };
    }
  }
  return map;
}

/**
 * Creates a fresh unified state matching the v6 schema:
 * - goals: SavingsGoal[]
 * - transactions: Transaction[]
 * - expeditions: Record<goalId, Record<nodeId, ExpeditionNodeState>>
 * - companion: Companion
 * - camp: CampProgress
 * - dailyQuest: DailyQuestState
 * - settings: AppSettings
 */
export function createEmptyState(now = Date.now()) {
  return {
    version: SCHEMA_VERSION,
    onboarded: false,
    createdAt: now,
    activeGoalId: null,
    goals: [],
    transactions: [],
    expeditions: {},
    companion: {
      id: 'ember',
      nickname: 'Ember',
      level: 1,
      xp: 0,
      streakBonusActive: false,
      resolveShields: 0,
      battlesWon: 0,
    },
    camp: {
      tier: 1,
      timber: 0,
      trailEnergy: 3,
      maxTrailEnergy: 5,
      lastRestDate: dateKey(now),
      milestonesCleared: 0,
      relics: [],
    },
    dailyQuest: {
      date: dateKey(now),
      loggedSavings: false,
      resistedOrBattled: false,
      claimed: false,
    },
    settings: {
      currency: 'INR',
      sound: true,
      haptics: true,
    },
  };
}
