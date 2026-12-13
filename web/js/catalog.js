// Static game data: categories, icons, levels, map zones and sky palettes.

export const EXPENSE_CATS = ['Food', 'Transit', 'Shopping', 'Bills', 'Fun', 'Health', 'Other'];
export const CHIP_CATS = ['Food', 'Transit', 'Shopping', 'Bills', 'Fun', 'Health', 'Other', 'Savings'];
export const COLOR = {
  Food: '#f0a45a', Transit: '#7fa9c0', Shopping: '#e0805e', Bills: '#bcae95',
  Fun: '#e6cb72', Health: '#d79a9a', Other: '#8b9c9d', Savings: '#8fc49a',
};
// Categories that count as discretionary for late-night and impulse checks.
export const WANTS = ['Food', 'Shopping', 'Fun'];

const svgI = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICON = {
  Food: svgI('<path d="M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3c0 1.4 1 1.6 1 3M12.5 3c0 1.4 1 1.6 1 3"/>'),
  Transit: svgI('<rect x="5" y="3.5" width="14" height="14" rx="3"/><path d="M5 11h14M8.5 20.5l1-3M15.5 20.5l-1-3"/><path d="M8.8 14.5h.01M15.2 14.5h.01" stroke-width="2.6"/>'),
  Shopping: svgI('<path d="M5.5 8h13l-1 12h-11z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  Bills: svgI('<path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  Fun: svgI('<path d="M3.5 8.5V6h17v2.5a2.5 2.5 0 0 0 0 5V16h-17v-2.5a2.5 2.5 0 0 0 0-5z"/><path d="M14 6.5v9" stroke-dasharray="2 2"/>'),
  Health: svgI('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M8.5 12h2l1-2 1.5 4 1-2h1.5"/>'),
  Other: svgI('<circle cx="12" cy="12" r="7"/><path d="M9 12h6"/>'),
  Savings: svgI('<path d="M12 20v-8"/><path d="M12 12c0-4 3-6 7-6 0 4-3 6-7 6z"/><path d="M12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5z"/>'),
  close: svgI('<path d="M6 6l12 12M18 6L6 18"/>'),
  moon: svgI('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  haze: svgI('<path d="M3 9h11M6 13h15M3 17h12"/><path d="M17 9h4"/>'),
  pine: svgI('<path d="M12 3l5 7h-3l4 6h-5v5h-2v-5H6l4-6H7z"/>'),
  bank: svgI('<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'),
  gear: svgI('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  forest: svgI('<path d="M8 3l4 6h-2.5l3.5 5H3l3.5-5H4z"/><path d="M8 14v6"/><path d="M16 7l3.5 5h-2l3 4.5h-9l3-4.5h-2z"/><path d="M16 16.5V20"/>'),
  ledger: svgI('<rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  radio: svgI('<path d="M12 10v11M8 21l4-11 4 11M9.5 16h5"/><circle cx="12" cy="8" r="1.6"/><path d="M8.5 4.5a5 5 0 0 0 0 7M15.5 4.5a5 5 0 0 1 0 7"/>'),
  guide: svgI('<path d="M3 5.5c3-1.3 6-1.3 9 .5 3-1.8 6-1.8 9-.5V19c-3-1.3-6-1.3-9 .5-3-1.8-6-1.8-9-.5z"/><path d="M12 6v13.5"/>'),
  plus: svgI('<path d="M12 5v14M5 12h14"/>'),
  send: svgI('<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>'),
  share: svgI('<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4M12 2v13"/>'),
  download: svgI('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'),
  upload: svgI('<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'),
  bell: svgI('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  check: svgI('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  chev: svgI('<path d="M9 6l6 6-6 6"/>'),
  back: svgI('<path d="M15 6l-6 6 6 6"/>'),
  paw: svgI('<ellipse cx="12" cy="15.5" rx="3.6" ry="3"/><circle cx="6.8" cy="10.5" r="1.6"/><circle cx="10" cy="7" r="1.6"/><circle cx="14" cy="7" r="1.6"/><circle cx="17.2" cy="10.5" r="1.6"/>'),
  sun: svgI('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  info: svgI('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  trash: svgI('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  undo: svgI('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  lock: svgI('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  spark: svgI('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>'),
  flag: svgI('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  binoc: svgI('<circle cx="7" cy="15" r="3.5"/><circle cx="17" cy="15" r="3.5"/><path d="M10.5 15h3M5 12l2-7h3l.5 7M19 12l-2-7h-3l-.5 7"/>'),
};

/* ---------- forest levels ---------- */
// Trees come from: one per day under the line, one per 2% of the goal saved, three per directive.
export const LEVELS = [
  { n: 1, at: 0, id: 'burn', name: 'The burn', desc: 'Charred ground and stumps. Everything grows from here.' },
  { n: 2, at: 5, id: 'lantern', name: 'Tower lantern', desc: 'A light in the lookout window.', line: 'Lit the lantern in the tower. You can see it from the valley now.' },
  { n: 3, at: 12, id: 'meadow', name: 'Wildflower meadow', desc: 'Flowers come back across the west meadow.', line: 'Wildflowers coming up along the meadow. Took long enough.' },
  { n: 4, at: 20, id: 'markers', name: 'Trail markers', desc: 'Cairns and blazes mark the valley trail.', line: 'Marked the trail from the meadow to the creek. Easier to walk now.' },
  { n: 5, at: 30, id: 'cabin', name: 'Ranger cabin', desc: 'A cabin at the meadow edge, smoke in the chimney.', line: 'Fire going in the cabin stove. First smoke from that chimney in years.' },
  { n: 6, at: 42, id: 'bridge', name: 'Footbridge', desc: 'A plank bridge over the creek.', line: 'Footbridge is in over the creek. Planks are still green.' },
  { n: 7, at: 56, id: 'aspens', name: 'Aspen grove', desc: 'Aspens on the ridge slope. Gold in autumn.', line: 'Aspens took on the east slope of the ridge.' },
  { n: 8, at: 72, id: 'dock', name: 'Dock and rowboat', desc: 'A small dock on the lake with a boat tied up.', line: 'Dock is finished. Someone left a rowboat tied to it.' },
  { n: 9, at: 90, id: 'lanterns', name: 'Trail lanterns', desc: 'Lanterns along the trail after dark.', line: 'Hung lanterns along the trail. The valley has lights at night again.' },
  { n: 10, at: 110, id: 'spring', name: 'Hot spring', desc: 'A steaming pool below the summit.', line: 'Found the old hot spring below the summit. Still warm.' },
  { n: 11, at: 135, id: 'fireflies', name: 'Firefly hollow', desc: 'A fern hollow that fills with fireflies at dusk.', line: 'Fireflies in the hollow tonight. More than I can count.' },
  { n: 12, at: 165, id: 'hut', name: 'Summit hut', desc: 'A stone hut on the summit trail.', line: 'Stone hut on the summit trail is roofed. That was the last of it.' },
];
export const TREE_SLOTS = 200;

// Goal milestones placed along the summit trail.
export const MILESTONES = [
  { at: 0.25, id: 'cairn', name: 'Cairn', desc: 'A stack of stones at the trailhead.' },
  { at: 0.5, id: 'flags', name: 'Weather flags', desc: 'Prayer flags strung across the saddle.' },
  { at: 0.75, id: 'camp', name: 'High camp', desc: 'A tent pitched below the summit.' },
  { at: 1, id: 'summit', name: 'Summit flag', desc: 'A flag on the summit, and aurora on clear nights.' },
];

/* ---------- map ---------- */
export const MAP_W = 1600, MAP_H = 500;
export const ZONES = [
  { id: 'meadow', name: 'Meadow', x0: 0, x1: 400 },
  { id: 'ridge', name: 'Lookout ridge', x0: 400, x1: 800 },
  { id: 'lake', name: 'Creek and lake', x0: 800, x1: 1200 },
  { id: 'summit', name: 'Summit', x0: 1200, x1: 1600 },
];
export const zoneAt = x => ZONES.find(z => x >= z.x0 && x < z.x1) || ZONES[ZONES.length - 1];
export const TOWER_X = 600;

// Cover where an animal can hide during an encounter. All sit on the near ground so they are easy to tap.
export const COVERS = [
  { id: 'c1', kind: 'bush', x: 96, y: 462 },
  { id: 'c2', kind: 'log', x: 214, y: 472 },
  { id: 'c3', kind: 'boulder', x: 352, y: 466 },
  { id: 'c4', kind: 'bush', x: 470, y: 468 },
  { id: 'c5', kind: 'fern', x: 708, y: 470 },
  { id: 'c6', kind: 'reeds', x: 905, y: 466 },
  { id: 'c7', kind: 'log', x: 1040, y: 474 },
  { id: 'c8', kind: 'reeds', x: 1160, y: 466 },
  { id: 'c9', kind: 'boulder', x: 1290, y: 470 },
  { id: 'c10', kind: 'bush', x: 1420, y: 472 },
  { id: 'c11', kind: 'boulder', x: 1545, y: 466 },
];

/* ---------- sky palettes ---------- */
export const PAL_KEYS = ['sky0', 'sky1', 'sky2', 'sun', 'glow', 'far', 'farSnow', 'mid', 'midDark', 'hill', 'meadow', 'ground', 'burn', 'char',
  'pine1', 'pine2', 'pine3', 'aspen', 'trunk', 'water', 'waterHi', 'rock', 'rockDark', 'snow', 'wood', 'roof', 'fg'];
export const PALETTES = {
  dawn: {
    sky0: '#2b3a5c', sky1: '#c97f78', sky2: '#f6c9a0', sun: '#ffe2c4', glow: '#f7b98d', far: '#6a7a95', farSnow: '#e6dcd6',
    mid: '#44566a', midDark: '#3a4b5c', hill: '#2d4a42', meadow: '#38543f', ground: '#1b3024', burn: '#3f342d', char: '#211a16',
    pine1: '#21413a', pine2: '#284a40', pine3: '#1c372f', aspen: '#e1a85a', trunk: '#3d2d21', water: '#86b9c9', waterHi: '#f2e6dc',
    rock: '#6a7174', rockDark: '#4b5356', snow: '#eee6e0', wood: '#7a5838', roof: '#4d3628', fg: '#0f1b17', stars: 0.25, lights: 0.6,
  },
  day: {
    sky0: '#3d6f9a', sky1: '#8fb8cc', sky2: '#e9d6b0', sun: '#fff6dc', glow: '#fff1c9', far: '#7b93a6', farSnow: '#f1f4f2',
    mid: '#4f6f78', midDark: '#44616a', hill: '#3a5e47', meadow: '#4d7a4f', ground: '#24402c', burn: '#4a3d33', char: '#2a211b',
    pine1: '#2a5140', pine2: '#31604a', pine3: '#234536', aspen: '#e9b84f', trunk: '#4a3626', water: '#6fb3c9', waterHi: '#e8f6f8',
    rock: '#7d878a', rockDark: '#5a6467', snow: '#f4f6f4', wood: '#8a6240', roof: '#5a3f2d', fg: '#14261c', stars: 0, lights: 0,
  },
  dusk: {
    sky0: '#20344b', sky1: '#b8694a', sky2: '#f3bf78', sun: '#fbe3a8', glow: '#f7c46d', far: '#58728a', farSnow: '#d8dfe0',
    mid: '#36505f', midDark: '#2e4553', hill: '#24423a', meadow: '#2c4a36', ground: '#16291f', burn: '#3a2f28', char: '#1b1512',
    pine1: '#1c382f', pine2: '#22413a', pine3: '#17302a', aspen: '#e3ad4a', trunk: '#3a2a1e', water: '#7cc0cf', waterHi: '#e3f4f6',
    rock: '#5f6b6e', rockDark: '#3e484c', snow: '#e8ecea', wood: '#7a5536', roof: '#4a3426', fg: '#0c1814', stars: 0.55, lights: 1,
  },
  night: {
    sky0: '#070d18', sky1: '#0f2033', sky2: '#1d3346', sun: '#e8eef5', glow: '#8fa6c0', far: '#1d2c3c', farSnow: '#5c6d7d',
    mid: '#15222d', midDark: '#111c25', hill: '#0f1d1d', meadow: '#132420', ground: '#0a1411', burn: '#1a1714', char: '#0d0b0a',
    pine1: '#0d1d19', pine2: '#10231e', pine3: '#0a1714', aspen: '#6b5a35', trunk: '#1a140f', water: '#2d4d5c', waterHi: '#6f93a3',
    rock: '#2a3236', rockDark: '#1c2326', snow: '#8e9ba3', wood: '#3a2a1e', roof: '#2a1f18', fg: '#050b09', stars: 1, lights: 1,
  },
};
// Hour-of-day keyframes for the live sky.
export const SKY_KEYS = [[0, 'night'], [5, 'night'], [6.5, 'dawn'], [8, 'day'], [16.5, 'day'], [18, 'dusk'], [19.5, 'dusk'], [20.75, 'night'], [24, 'night']];
