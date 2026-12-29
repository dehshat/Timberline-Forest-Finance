// What a world is made of, as plain data. A blueprint is all that gets stored, shared or written by the
// on-device model, and every phone builds the same place from it. Nothing in here can run code.

import { hashStr } from '../util.js';
import { BUILD_KINDS, checkSpec } from './spec.js';

export const SCHEMA = 1, GENERATOR = 1;
export const LIMITS = { objects: 40, buildings: 12, wildlife: 6, radius: 21, name: 40, specParts: 40, bytes: 24000 };

export const TERRAIN = ['grassland', 'mountain', 'coast', 'forest', 'desert', 'reef', 'town', 'room'];
export const LIGHT = ['clock', 'golden_hour', 'misty_morning', 'bright_noon', 'moonlit', 'underwater'];

// Every building a blueprint may name. label is what people read; tall ones are landmarks.
export const BUILDINGS = {
  torii: 'Torii gate', pagoda: 'Pagoda', tea_house: 'Tea house', stone_lantern: 'Stone lanterns', red_bridge: 'Red bridge', zen_garden: 'Zen garden',
  safari_tent: 'Safari tents', safari_lodge: 'Safari lodge', observation_tower: 'Observation tower', balloon_station: 'Balloon station', jeep: 'Safari vehicle', watering_hole: 'Watering hole',
  tropical_house: 'Tropical house', fishing_boat: 'Fishing boat', temple_gate: 'Temple gate', beach_umbrella: 'Beach umbrellas', waterfall: 'Waterfall', surf_rack: 'Surfboard rack',
  garage: 'Garage', motorcycle: 'Motorcycle', road_sign: 'Road sign', fuel_pump: 'Fuel pump',
  lighthouse: 'Lighthouse', pier: 'Harbour pier', storm_shelter: 'Storm shelter', sailboat: 'Sailing boat',
  gaming_desk: 'Gaming desk', pc_tower: 'Computer', monitors: 'Monitors', game_shelf: 'Game shelf', lounge_chair: 'Lounge chair', arcade: 'Arcade cabinet',
  dream_house: 'The house', furniture: 'Furniture', garden_bed: 'Garden beds', swing: 'Swing', picket_fence: 'Picket fence',
  coral_garden: 'Coral garden', dive_centre: 'Dive centre', dive_boat: 'Dive boat', sunken_ruin: 'Sunken ruin',
  library: 'Library', classroom: 'Classroom', observatory: 'Observatory', study_desk: 'Study desk',
  workshop: 'Workshop', market_stall: 'Market stalls', office: 'Office', windmill: 'Windmill',
  cabin: 'Cabin', treehouse: 'Treehouse', wooden_bridge: 'Wooden bridge', campfire: 'Campfire', planning_table: 'Planning table', bench: 'Benches', hot_spring: 'Hot spring', flower_bed: 'Flower bed',
  lantern_line: 'Lantern line', signpost: 'Signpost', well: 'Well', flag: 'Flag', telescope: 'Telescope', shared_tree: 'Shared tree', gift_box: 'Gift',
  home: 'Your house', vault: 'Savings vault', gallery: 'Memory gallery', map_table: 'Map of ambitions', achievements: 'Achievement cairns',
};
export const WILDLIFE = {
  elephant: 'Elephants', giraffe: 'Giraffes', zebra: 'Zebras', lion: 'Lions', flamingo: 'Flamingos', deer: 'Deer', crane: 'Cranes', fox: 'Foxes', hare: 'Hares', koi: 'Koi', monkey: 'Macaques',
  gull: 'Gulls', turtle: 'Turtles', fish: 'Reef fish', manta: 'Manta rays', dolphin: 'Dolphins', heron: 'Herons', owl: 'Owls', goat: 'Mountain goats', cat: 'Cats', dog: 'Dogs', butterfly: 'Butterflies', otter: 'Otters', eagle: 'Eagles', bear: 'Bears',
};
export const EVENTS = { sunrise_balloon_flight: 'A balloon goes up at sunrise', lantern_festival: 'Lanterns rise over the island', petal_storm: 'Blossom fills the air', whale_song: 'Dolphins circle the island', fireworks: 'Fireworks over the island', first_ride: 'The engine starts', aurora: 'Northern lights' };

const theme = (label, terrain, buildings, wildlife, light, event, o = {}) => ({ label, terrain: { type: terrain, river: false, hills: true, waterfall: false, vegetationDensity: 0.5, ...o }, buildings, wildlife, light, event });
// Buildings are listed in the order they go up as the savings grow.
export const THEMES = {
  japan: theme('Japan', 'mountain', ['stone_lantern', 'red_bridge', 'tea_house', 'zen_garden', 'torii', 'pagoda'], ['deer', 'crane', 'koi'], 'golden_hour', 'petal_storm', { river: true, vegetationDensity: 0.6 }),
  savanna: theme('African safari', 'grassland', ['safari_tent', 'jeep', 'watering_hole', 'wooden_bridge', 'observation_tower', 'safari_lodge', 'balloon_station'], ['elephant', 'giraffe', 'zebra'], 'golden_hour', 'sunrise_balloon_flight', { river: true, vegetationDensity: 0.4 }),
  bali: theme('Bali', 'coast', ['beach_umbrella', 'fishing_boat', 'surf_rack', 'tropical_house', 'waterfall', 'temple_gate'], ['gull', 'monkey', 'turtle'], 'bright_noon', 'lantern_festival', { waterfall: true, vegetationDensity: 0.65 }),
  motorcycle: theme('Motorcycle', 'mountain', ['road_sign', 'garage', 'fuel_pump', 'bench', 'motorcycle'], ['eagle', 'goat', 'fox'], 'golden_hour', 'first_ride', { vegetationDensity: 0.4 }),
  harbour: theme('Emergency fund', 'coast', ['pier', 'storm_shelter', 'sailboat', 'lantern_line', 'lighthouse'], ['gull', 'dolphin', 'heron'], 'misty_morning', 'whale_song', { vegetationDensity: 0.35 }),
  gaming: theme('Gaming room', 'room', ['gaming_desk', 'lounge_chair', 'game_shelf', 'monitors', 'arcade', 'pc_tower'], ['cat'], 'moonlit', 'fireworks', { hills: false, vegetationDensity: 0.1 }),
  home: theme('First home', 'grassland', ['picket_fence', 'garden_bed', 'dream_house', 'swing', 'furniture'], ['dog', 'butterfly', 'hare'], 'golden_hour', 'fireworks', { vegetationDensity: 0.45 }),
  reef: theme('Scuba diving', 'reef', ['coral_garden', 'dive_boat', 'sunken_ruin', 'dive_centre'], ['fish', 'turtle', 'manta'], 'underwater', 'whale_song', { vegetationDensity: 0.6 }),
  study: theme('Education', 'forest', ['study_desk', 'bench', 'classroom', 'library', 'observatory'], ['owl', 'deer', 'butterfly'], 'misty_morning', 'aurora', { vegetationDensity: 0.55 }),
  business: theme('Business', 'town', ['market_stall', 'workshop', 'well', 'windmill', 'office'], ['cat', 'dog', 'butterfly'], 'bright_noon', 'fireworks', { vegetationDensity: 0.3 }),
  alpine: theme('Mountains', 'mountain', ['signpost', 'bench', 'campfire', 'cabin', 'hot_spring', 'telescope'], ['goat', 'eagle', 'fox'], 'golden_hour', 'aurora', { river: true, vegetationDensity: 0.6 }),
  meadow: theme('Somewhere new', 'grassland', ['signpost', 'flower_bed', 'wooden_bridge', 'treehouse', 'windmill', 'lantern_line'], ['hare', 'butterfly', 'deer'], 'golden_hour', 'lantern_festival', { river: true }),
  interior: theme('Inside', 'room', ['lounge_chair', 'study_desk', 'game_shelf', 'furniture', 'gallery'], ['cat'], 'moonlit', 'fireworks', { hills: false, vegetationDensity: 0 }),
  settlement: theme('Home', 'forest', ['campfire', 'home', 'garden_bed', 'vault', 'map_table', 'gallery', 'achievements'], ['hare', 'butterfly'], 'clock', 'lantern_festival', { river: true, vegetationDensity: 0.5 }),
};
export const pickable = Object.keys(THEMES).filter(k => !['settlement', 'interior'].includes(k));

/* ---------- validation: model output, shared worlds and backups all come through here ---------- */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const r2 = v => Math.round(v * 100) / 100;
const ID = /^[a-zA-Z0-9:_-]{1,48}$/;

export function checkObject(o, note = () => {}) {
  if (!isObj(o) || !ID.test(o.id || '')) { note('object without an id'); return null; }
  let spec = null;
  if (o.asset === 'custom') { const c = checkSpec(o.spec); if (!c.ok) { note(`custom object: ${c.error}`); return null; } spec = c.spec; } else if (!Object.hasOwn(BUILDINGS, o.asset)) { note(`unknown asset ${text(o.asset, 30)}`); return null; }
  let x = num(o.x, -30, 30, 0), z = num(o.z, -30, 30, 0); const d = Math.hypot(x, z); if (d > LIMITS.radius) { x *= LIMITS.radius / d; z *= LIMITS.radius / d; }
  return { id: o.id, asset: o.asset, x: r2(x), z: r2(z), rot: r2(num(o.rot, -7, 7, 0)), scale: r2(num(o.scale, 0.5, 1.8, 1)), ...(spec ? { spec } : {}), ...(o.label ? { label: text(o.label, 40) } : {}) };
}
// Returns { ok, blueprint, errors }. errors lists what was dropped or replaced. ok is false only when nothing usable is left.
export function validate(raw) {
  const errors = [], note = e => errors.push(e);
  if (!isObj(raw)) return { ok: false, blueprint: null, errors: ['not an object'] };
  if (JSON.stringify(raw).length > LIMITS.bytes) return { ok: false, blueprint: null, errors: ['too large'] };
  if (raw.schemaVersion > SCHEMA || raw.generatorVersion > GENERATOR) return { ok: false, blueprint: null, errors: ['made by a newer version'], newer: true };
  if (!Object.hasOwn(THEMES, raw.theme)) return { ok: false, blueprint: null, errors: [`unknown theme ${text(raw.theme, 30)}`] };
  const T = THEMES[raw.theme], t = isObj(raw.terrain) ? raw.terrain : {};
  const pick = (list, known, max, what) => { if (!Array.isArray(list)) return null; const out = []; for (const k of list) { if (typeof k === 'string' && Object.hasOwn(known, k)) { if (!out.includes(k) && out.length < max) out.push(k); } else note(`unknown ${what} ${text(k, 30)}`); } return out; };
  const b = pick(raw.buildings, BUILDINGS, LIMITS.buildings, 'building'), w = pick(raw.wildlife, WILDLIFE, LIMITS.wildlife, 'animal');
  const objects = [], ids = new Set(); for (const o of Array.isArray(raw.objects) ? raw.objects : []) { const c = checkObject(o, note); if (c && !ids.has(c.id) && objects.length < LIMITS.objects) { ids.add(c.id); objects.push(c); } }
  const moved = {}; if (isObj(raw.moved)) for (const [id, p] of Object.entries(raw.moved).slice(0, 60)) if (ID.test(id) && Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)) { const d = Math.max(1, Math.hypot(p[0], p[1]) / LIMITS.radius); moved[id] = [r2(p[0] / d), r2(p[1] / d), r2(p[2] % 6.2832)]; }
  const seed = Number.isInteger(raw.seed) && raw.seed >= 0 && raw.seed < 2 ** 31 ? raw.seed : hashStr(text(raw.worldName, 40) + raw.theme) >>> 1;
  return { ok: true, errors, blueprint: {
    schemaVersion: SCHEMA, generatorVersion: GENERATOR, worldName: text(raw.worldName, LIMITS.name) || T.label, theme: raw.theme, seed,
    terrain: { type: T.terrain.type, river: typeof t.river === 'boolean' ? t.river && !['room', 'reef'].includes(T.terrain.type) : T.terrain.river, hills: typeof t.hills === 'boolean' ? t.hills : T.terrain.hills, waterfall: typeof t.waterfall === 'boolean' ? t.waterfall : T.terrain.waterfall, vegetationDensity: r2(num(t.vegetationDensity, 0, 1, T.terrain.vegetationDensity)) },
    lighting: { style: LIGHT.includes(raw.lighting?.style) ? raw.lighting.style : T.light }, wildlife: w ?? [...T.wildlife], buildings: b?.length ? b : [...T.buildings],
    numberOfMembers: Math.round(num(raw.numberOfMembers, 1, 8, 1)), specialEvent: Object.hasOwn(EVENTS, raw.specialEvent) ? raw.specialEvent : T.event,
    objects, removed: (Array.isArray(raw.removed) ? raw.removed : []).filter(x => typeof x === 'string' && ID.test(x)).slice(0, 60), moved,
  } };
}

/* ---------- reading a wish without the model ---------- */
// Plain word matching, used when no model is loaded and to check the model's choice. It never pretends to be a conversation.
const WORDS = {
  japan: 'japan tokyo kyoto osaka hokkaido fuji sakura', savanna: 'africa african safari kenya tanzania serengeti masai botswana namibia savanna savannah kruger', bali: 'bali indonesia thailand phuket maldives goa beach tropical island hawaii andaman andamans lakshadweep vietnam philippines surf',
  motorcycle: 'motorcycle motorbike bike enfield ktm ducati harley scooter bullet', harbour: 'emergency rainy buffer cushion safety', gaming: 'gaming pc computer playstation ps5 xbox console rig laptop graphics',
  home: 'house home flat apartment downpayment deposit villa plot', reef: 'scuba diving dive snorkel reef padi underwater', study: 'college university degree course education masters study school tuition mba exam learn', business: 'business startup shop store cafe company studio bakery franchise',
  alpine: 'mountain mountains himalaya himalayas trek trekking ladakh manali alps switzerland ski hike hiking camping nepal everest spiti kashmir patagonia norway iceland',
};
const NEEDS = { waterfall: ['waterfall'], treehouse: ['treehouse', 'tree house'], hot_spring: ['hot spring', 'onsen'], balloon_station: ['balloon'], campfire: ['campfire', 'camp', 'camping'], lighthouse: ['lighthouse'], wooden_bridge: ['bridge'], windmill: ['windmill'], cabin: ['cabin'], observatory: ['observatory', 'stars', 'stargazing'], pagoda: ['pagoda', 'temple'], tea_house: ['tea house', 'traditional house', 'ryokan'] };
const ANIMALS = { elephant: 'elephant', giraffe: 'giraffe', zebra: 'zebra', lion: 'lion', deer: 'deer', turtle: 'turtle', dolphin: 'dolphin', monkey: 'monkey', fox: 'fox', eagle: 'eagle', manta: 'manta', flamingo: 'flamingo', bear: 'bear', cat: 'cat', dog: 'dog' };
const COUNT = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
export function readWish(wish) {
  const t = ' ' + String(wish || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ', has = w => t.includes(' ' + w + ' ') || t.includes(' ' + w + 's ');
  let best = 'meadow', top = 0; for (const [k, ws] of Object.entries(WORDS)) { const n = ws.split(' ').filter(has).length; if (n > top) { top = n; best = k; } }
  const T = THEMES[best], extra = Object.entries(NEEDS).filter(([k, ws]) => ws.some(has) && !T.buildings.includes(k)).map(([k]) => k), seen = Object.entries(ANIMALS).filter(([, w]) => has(w)).map(([k]) => k);
  const m = t.match(/ (two|three|four|five|six|seven|eight|[2-8]) (friends|people|of us|members|mates) /), n = m ? COUNT[m[1]] || Number(m[1]) : 1;
  const raw = String(wish || '').trim(), name = nameFrom(raw) || T.label;
  return { matched: top > 0, name, blueprint: validate({ schemaVersion: 1, generatorVersion: 1, worldName: name, theme: best, seed: hashStr(raw.toLowerCase() || best) >>> 1, terrain: { ...T.terrain, river: T.terrain.river || has('river'), waterfall: T.terrain.waterfall || has('waterfall') }, lighting: { style: has('night') ? 'moonlit' : T.light }, wildlife: [...new Set([...seen, ...T.wildlife])], buildings: [...T.buildings, ...extra], numberOfMembers: Math.min(8, Math.max(1, n)), specialEvent: T.event }).blueprint, shared: /\b(friends|together|we |us |our |family|group|crew)\b/.test(t) };
}
export function nameFrom(wish) {
  const s = String(wish).replace(/[.!?]+$/, '').replace(/^\s*(i|we)('d| would)?\s*(really )?(want|like|love|hope|plan|need|wish)?\s*(to )?(be able to )?(go on|go to|travel to|visit|buy|get|save for|save up for|build|see|own|start|do|have|take|learn)?\s*(a|an|my|our|the|some)?\s*(first )?/i, '').replace(/\s+with .*$/i, '').split(/,| and | so that | because /i)[0].trim();
  if (!s || s.length > 32) return ''; return s[0].toUpperCase() + s.slice(1);
}
export const forTheme = (k, name, seed, members = 1) => validate({ schemaVersion: 1, generatorVersion: 1, theme: k, worldName: name, seed, numberOfMembers: members }).blueprint;
export const settlementFor = seed => forTheme('settlement', 'Home', seed);

/* ---------- edits: the only way a world changes after it is made ---------- */
// Applies one edit and returns a new blueprint, or an error. The same function runs for solo edits and approved group proposals.
export function applyEdit(bp, e) {
  if (!isObj(e)) return { error: 'not an edit' }; const n = structuredClone(bp);
  if (e.op === 'add') { if (n.objects.length >= LIMITS.objects) return { error: 'This world is full. Remove something first.' }; const o = checkObject(e.object); if (!o) return { error: 'That object can\'t be built.' }; if (n.objects.some(x => x.id === o.id)) return { error: 'Already there.' }; n.objects.push(o); }
  else if (e.op === 'remove') { if (!ID.test(e.id || '')) return { error: 'Nothing to remove.' }; const i = n.objects.findIndex(o => o.id === e.id); if (i >= 0) n.objects.splice(i, 1); else if (/^b:/.test(e.id) && !FIXED.includes(e.id.split(':')[1])) n.removed.push(e.id); else return { error: 'That one stays.' }; delete n.moved[e.id]; }
  else if (e.op === 'move') { if (!ID.test(e.id || '') || ![e.x, e.z, e.rot].every(Number.isFinite)) return { error: 'Nothing to move.' }; const o = n.objects.find(x => x.id === e.id); if (o) Object.assign(o, checkObject({ ...o, x: e.x, z: e.z, rot: e.rot })); else n.moved[e.id] = [e.x, e.z, e.rot]; }
  else if (e.op === 'replace') { if (!Object.hasOwn(BUILDINGS, e.from) || !Object.hasOwn(BUILDINGS, e.to) || FIXED.includes(e.from)) return { error: 'I can\'t swap those.' }; const i = n.buildings.indexOf(e.from); if (i >= 0) { if (n.buildings.includes(e.to)) n.buildings.splice(i, 1); else n.buildings[i] = e.to; } let hit = i >= 0; for (const o of n.objects) if (o.asset === e.from) { o.asset = e.to; hit = true; } if (!hit) return { error: `There are no ${BUILDINGS[e.from].toLowerCase()} here.` }; }
  else if (e.op === 'light') { if (!LIGHT.includes(e.style)) return { error: 'Unknown light.' }; n.lighting.style = e.style; }
  else if (e.op === 'wildlife') { if (!Object.hasOwn(WILDLIFE, e.animal)) return { error: 'I don\'t know that animal.' }; if (n.wildlife.includes(e.animal)) return { error: 'They already live here.' }; if (n.wildlife.length >= LIMITS.wildlife) n.wildlife.shift(); n.wildlife.push(e.animal); }
  else return { error: 'Unknown edit.' };
  const v = validate(n); return v.ok ? { blueprint: v.blueprint } : { error: v.errors[0] };
}
export const FIXED = ['home', 'vault', 'gallery', 'map_table', 'campfire', 'planning_table', 'achievements'];
export function describeEdit(e, bp) {
  const name = id => { const a = bp?.objects.find(o => o.id === id)?.asset || id?.split(':')[1]; return (BUILDINGS[a] || 'an object').toLowerCase(); };
  if (e.op === 'add') return `Add: ${e.object.label || BUILDINGS[e.object.asset] || 'Custom build'}`; if (e.op === 'remove') return `Remove the ${name(e.id)}`; if (e.op === 'move') return `Move the ${name(e.id)}`;
  if (e.op === 'replace') return `Swap ${BUILDINGS[e.from]?.toLowerCase()} for ${BUILDINGS[e.to]?.toLowerCase()}`; if (e.op === 'light') return `Change the light to ${e.style.replace(/_/g, ' ')}`; if (e.op === 'wildlife') return `Bring in ${WILDLIFE[e.animal].toLowerCase()}`; return 'A change';
}
export { BUILD_KINDS };
