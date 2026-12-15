// App state: shape, persistence, migration, backup and demo data.
// Amounts are stored in rupees (INR) and converted for display.

import { DAY, uid, sod, addDays, rng, clamp } from './util.js';
import { labelEntry } from './garden.js';
import { newTrail, restoreTrail } from './ai/trail.js';

export const KEY = 'timberline.v2';
const LEGACY_KEY = 'timberline.v1';
export const SCHEMA = 2;

export function baseState(o = {}) {
  const now = o.now ?? Date.now();
  const budget = o.budget ?? 30000, target = o.goalTarget ?? 50000;
  return {
    v: SCHEMA,
    createdAt: now,
    currency: o.currency || 'INR',
    budget,
    goal: { name: o.goalName || 'Reserve fund', target },
    reserveBase: o.saved ?? 0,
    // Savings per tree, fixed when the forest starts so later goal edits never remove trees.
    treeUnit: treeUnitFor(target, budget),
    ledgerStart: sod(now),
    dayOffset: 0,
    demo: false,
    trail: null,
    nurseryStart: null,
    txns: [],
    visitDays: [sod(now)],
    directives: [],
    claims: [],
    seen: {}, arrived: {}, left: {}, residing: [],
    sightings: [],
    enc: { day: 0, count: 0, last: 0, active: null },
    patches: {},
    dispatches: [],
    chat: [],
    inbox: [],
    view: { lastVisit: now, trees: 0, level: 1, reportDay: 0, scrollX: null, seenPatches: 0 },
    settings: { sky: 'live', reminder: { on: false, time: '20:30' }, haptics: true, sound: true },
  };
}
export const treeUnitFor = (target, budget) => Math.max(1, Math.round(Math.max(target / 50, budget / 60)));

export const vnow = S => Date.now() + (S?.dayOffset || 0) * DAY;

export function markVisit(S, now) {
  const d = sod(now);
  if (!S.visitDays.includes(d)) {
    S.visitDays.push(d);
    S.visitDays.sort((a, b) => a - b);
    // Completed days contribute to lifetime chapters. Keep one timestamp per day.
  }
}

/* ---------- persistence ---------- */
// Some webviews and sandboxed frames throw on the localStorage getter itself.
const local = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
// Android keeps the snapshot in an authenticated, device-encrypted file.
// The old WebView copy is retired only after a verified write succeeds.
function backend() {
  const N=globalThis.TimberlineNative, legacy=local();
  if (!N?.readLedger) return legacy;
  function retire() {
    legacy?.removeItem(KEY);
    legacy?.removeItem(LEGACY_KEY);
  }
  return {
    verifiedWrite: true,
    getItem(key) {
      const text=N.readLedger();
      if (text==null) throw new Error('Could not open the encrypted ledger');
      if (text) return key===KEY ? text : null;
      if (!legacy) throw new Error('Could not check for a previous ledger');
      return legacy.getItem(key);
    },
    setItem(key,text) {
      if (!N.saveLedger(text)) throw new Error('Write failed');
      retire();
    },
    removeItem(key) {
      retire();
      if (key===KEY && !N.eraseLedger()) throw new Error('Erase failed');
    },
  };
}

export function readSnapshot(storage=backend()) {
  try {
    if (!storage) throw new Error('No storage');
    const raw=storage.getItem(KEY);
    if (raw!=null) {
      const state=normalize(JSON.parse(raw));
      return state ? {state} : {error:true};
    }
    const old=storage.getItem(LEGACY_KEY);
    return {state:old ? migrateV1(JSON.parse(old)) : null};
  } catch { return {error:true}; }
}
export function load(storage=backend()) { return readSnapshot(storage).state ?? null; }
export function save(S, storage=backend()) {
  if (!storage) return false;
  try {
    const raw=JSON.stringify(S);
    storage.setItem(KEY,raw);
    return storage.verifiedWrite===true || storage.getItem(KEY)===raw;
  } catch { return false; }
}
export function clearAll(storage=backend()) {
  if (!storage) return false;
  try {
    storage.removeItem(LEGACY_KEY);
    storage.removeItem(KEY);
    return !storage.getItem(KEY) && !storage.getItem(LEGACY_KEY);
  } catch { return false; }
}

// Fills any fields a stored state is missing, so older saves keep working.
export function normalize(s) {
  if (!s || typeof s !== 'object' || s.v !== SCHEMA || !Array.isArray(s.txns)) return null;
  const b = baseState({ now: s.createdAt || Date.now(), budget: s.budget, goalTarget: s.goal?.target });
  for (const k of Object.keys(b)) if (s[k] === undefined) s[k] = b[k];
  s.view = { ...b.view, ...s.view };
  s.settings = { ...b.settings, ...s.settings, reminder: { ...b.settings.reminder, ...(s.settings?.reminder || {}) } };
  s.trail = restoreTrail(s.trail);
  s.nurseryStart ??= Date.now();
  s.enc = { ...b.enc, ...s.enc };
  s.txns = s.txns.filter(t => t && isFinite(t.ts) && isFinite(t.amount) && t.amount > 0);
  for(const t of s.txns) if('pocket' in t) labelEntry(s,t,t.pocket);
  return s;
}

// The v1 prototype seeded sample data for everyone. Only carry over a ledger the person actually typed.
export function migrateV1(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.txns)) return null;
  const own = o.txns.filter(t => t.source !== 'sample');
  if (!own.length) return null;
  const now = Date.now();
  const S = baseState({ now, currency: o.currency, budget: o.budget, goalName: o.goal?.name, goalTarget: o.goal?.target, saved: o.reserveBase });
  S.txns = own.map(t => ({ id: t.id || uid(), ts: t.ts, amount: t.amount, type: t.type, category: t.category, note: t.note, source: t.source || 'text' }));
  S.nurseryStart = now;
  S.ledgerStart = sod(Math.min(o.ledgerStart || now, ...S.txns.map(t => t.ts)));
  S.visitDays = [...new Set(S.txns.map(t => sod(t.ts)).concat(sod(now)))].sort((a, b) => a - b);
  S.seen = { ...(o.seen || {}) };
  for (let i = 0; i < (o.claimed || 0); i++) S.claims.push({ id: uid(), kind: 'v1', ts: now });
  return S;
}

/* ---------- backup ---------- */
export function exportJSON(S) {
  return JSON.stringify({ app: 'timberline', format: 1, exportedAt: new Date().toISOString(), state: S }, null, 1);
}
export function importJSON(text) {
  let o;
  try { o = JSON.parse(text); } catch (e) { return { error: 'That file is not a Timberline backup.' }; }
  if (!o || o.app !== 'timberline' || !o.state) return { error: 'That file is not a Timberline backup.' };
  const s = normalize(o.state);
  if (!s) return { error: 'This backup comes from a newer version of Timberline.' };
  return { state: s };
}

/* ---------- new forest ---------- */
export function newForest({ currency = 'INR', budget, goalName, goalTarget, saved = 0, starter, now = Date.now() }) {
  const S = baseState({ now, currency, budget, goalName, goalTarget, saved });
  S.trail = newTrail(starter);
  S.nurseryStart = now;
  S.view.reportDay = sod(now); // no morning report on the very first open
  return S;
}

/* ---------- demo forests ---------- */
// Each demo is generated from a fixed seed relative to today, so it always looks lived in.
const SLOTS = {
  am: [['Chai', 'Food', 30, 60], ['Coffee', 'Food', 150, 240], ['Metro', 'Transit', 40, 80], ['Rapido', 'Transit', 60, 120], ['Bakery', 'Food', 80, 180]],
  noon: [['Lunch', 'Food', 160, 300], ['Lunch', 'Food', 180, 280], ['Bus', 'Transit', 30, 60]],
  pm: [['Groceries', 'Food', 300, 520], ['Blinkit', 'Food', 220, 420], ['Uber', 'Transit', 180, 340], ['Pharmacy', 'Health', 120, 360], ['Books', 'Shopping', 250, 450], ['Movie', 'Fun', 250, 420]],
  big: [['Dinner out', 'Food', 1300, 1800], ['Weekend groceries', 'Food', 1500, 1900], ['Cab to the airport', 'Transit', 1200, 1600]],
  late: [['Swiggy', 'Food', 380, 620], ['Zomato', 'Food', 400, 640]],
  impulse: [['Headphones', 'Shopping', 1899, 1899], ['Sneakers', 'Shopping', 2499, 3199], ['Concert tickets', 'Fun', 1800, 2500]],
  bill: [['Electricity bill', 'Bills', 2100, 2400], ['Wifi bill', 'Bills', 699, 699], ['Phone recharge', 'Bills', 299, 479]],
};
const pick = (R, a) => a[Math.floor(R() * a.length)];
const amt = (R, lo, hi) => Math.round((lo + R() * (hi - lo)) / 10) * 10 || lo;

// One day of entries for a plan letter: u under, o over, z zero, L late order, i impulse, b bill, t today so far.
function dayRows(R, n, mode) {
  const rows = [], add = (h, mi, [note, cat, lo, hi]) => rows.push([n, h, mi, amt(R, lo, hi), cat, note]);
  if (mode === 'z') return rows;
  if (mode === 't') { add(8, 30, pick(R, SLOTS.am)); add(13, 10, pick(R, SLOTS.noon)); return rows; }
  add(8 + Math.floor(R() * 2), Math.floor(R() * 50), pick(R, SLOTS.am));
  add(12 + Math.floor(R() * 2), Math.floor(R() * 50), pick(R, SLOTS.noon));
  if (mode === 'u' && R() < 0.55) add(18 + Math.floor(R() * 3), Math.floor(R() * 50), pick(R, SLOTS.pm));
  if (mode === 'o') add(19 + Math.floor(R() * 2), Math.floor(R() * 50), pick(R, SLOTS.big));
  if (mode === 'L') add(22 + Math.floor(R() * 2), Math.floor(R() * 50), pick(R, SLOTS.late));
  if (mode === 'i') add(20, 40, pick(R, SLOTS.impulse));
  if (mode === 'b') add(18, 5, SLOTS.bill[0]);
  return rows;
}

const DEMOS = {
  // About level 5: eight residents, four species within reach.
  demo: {
    seed: 7, base: 12000,
    plan: 'uubuuzuuouuuouuiuzuut',
    saves: [[20, 10, 0, 2000, 'Monthly SIP'], [13, 20, 0, 1500, 'Emergency fund'], [8, 10, 0, 2000, 'Monthly SIP'], [6, 20, 30, 1000, 'Reserve top-up'], [1, 21, 0, 500, 'Round-up']],
    claims: [[15, 'zero'], [9, 'streak'], [4, 'reserve']],
    dirs: [['streak', 2], ['cap', 1], ['reserve', 3]],
    sightings: [['owl', 4, 21, 5], ['fox', 2, 19, 10], ['otter', 1, 8, 20], ['beaver', 1, 18, 40]],
    left: { redpanda: [5, 21, 0] },
    log: [[4, 19, 5, 'Reserve directive closed out. Three saplings went in by the creek.'], [3, 21, 0, 'Nothing on the ledger today. A black bear came down to the meadow edge at dusk.'], [1, 21, 10, 'Round-up deposit logged. Beavers are working on the lodge again.']],
  },
  // About level 9 with every species home.
  thriving: {
    seed: 21, base: 20000,
    plan: 'uuuuzuuuuuuuuuouuuuuuuzuuuuuuuuuuubuuuuuuuuzuuuuuuuuuuuuzuut',
    saves: Array.from({ length: 13 }, (_, i) => [56 - i * 4, 10, 0, i % 2 ? 2000 : 1800, i % 2 ? 'Monthly SIP' : 'Emergency fund']).concat([[2, 20, 0, 1500, 'Reserve top-up'], [1, 20, 30, 1000, 'Round-up']]),
    claims: [[54, 'zero'], [47, 'streak'], [40, 'reserve'], [33, 'quiet'], [26, 'cap'], [19, 'zero'], [12, 'streak'], [6, 'reserve']],
    dirs: [['zero', 1], ['quiet', 2], ['reserve', 1]],
    sightings: [['eagle', 9, 12, 0], ['leopard', 3, 6, 40], ['stag', 2, 7, 15], ['fox', 1, 19, 0], ['heron', 1, 8, 5]],
    left: {},
    log: [[3, 6, 45, 'Snow leopard on the high ledge at first light. I have seen it twice in four years.'], [1, 20, 35, 'Round-up logged. The canopy over the creek has closed in.']],
  },
  // Overspent week: heavy haze, but the trees grown earlier are still standing.
  hazy: {
    seed: 33, base: 5000,
    plan: 'uuuuuuuzuuuuuuuouuuuuLoiLooLiLt',
    saves: [[29, 10, 0, 1500, 'Monthly SIP'], [18, 20, 0, 1000, 'Emergency fund']],
    claims: [[20, 'zero']],
    dirs: [['zero', 1], ['quiet', 1], ['cap', 1]],
    sightings: [['fox', 14, 19, 0], ['otter', 12, 8, 0]],
    left: { fox: [5, 23, 50], otter: [4, 22, 30], hare: [2, 23, 0], heron: [6, 0, 10] },
    log: [[5, 23, 55, 'Third late order this week. Fox left the meadow around midnight.'], [2, 23, 45, "Can't see the creek from the tower. Haze is down to the treeline."]],
  },
};

export function demoState(kind = 'demo', now = Date.now(), currency = 'INR') {
  const D = DEMOS[kind] || DEMOS.demo;
  const R = rng(D.seed), t0 = sod(now), days = D.plan.length;
  const at = (n, h, mi) => {
    let ts = addDays(t0, -n) + (h * 60 + mi) * 6e4;
    if (n === 0 && ts > now) ts = Math.max(t0 + 6e4, now - (h < 12 ? 95 : 35) * 6e4);
    return ts;
  };
  const S = baseState({ now, currency, budget: 30000, goalName: 'Reserve fund', goalTarget: 50000, saved: D.base });
  S.demo = kind;
  S.nurseryStart = now;
  S.trail = newTrail('pika', D.seed);
  S.ledgerStart = addDays(t0, -(days - 1));
  const rows = [];
  [...D.plan].forEach((mode, i) => rows.push(...dayRows(R, days - 1 - i, mode)));
  S.txns = rows.map(([n, h, mi, amount, category, note]) => ({ id: uid(), ts: at(n, h, mi), amount, type: 'expense', category, note, source: 'demo' }))
    .concat(D.saves.map(([n, h, mi, amount, note]) => ({ id: uid(), ts: at(n, h, mi), amount, type: 'saving', category: 'Savings', note, source: 'demo' })))
    .filter(t => t.ts <= now + 6e4)
    .sort((a, b) => b.ts - a.ts);
  S.visitDays = Array.from({ length: days }, (_, i) => addDays(t0, -i)).sort((a, b) => a - b);
  S.claims = D.claims.map(([n, kind]) => ({ id: uid(), kind, ts: at(n, 19, 0) }));
  S.directives = D.dirs.map(([kind, n]) => ({ id: uid(), kind, issued: at(n, 7, 0), issuedDay: addDays(t0, -n) }));
  S.sightings = D.sightings.map(([species, n, h, mi]) => ({ id: uid(), species, ts: at(n, h, mi) }));
  for (const sg of S.sightings) S.seen[sg.species] = Math.min(S.seen[sg.species] || Infinity, sg.ts);
  for (const [id, [n, h, mi]] of Object.entries(D.left)) { S.left[id] = at(n, h, mi); S.seen[id] = S.seen[id] || at(n + 6, 18, 0); }
  S.dispatches = D.log.map(([n, h, mi, text]) => ({ id: uid(), t: at(n, h, mi), text })).sort((a, b) => b.t - a.t);
  S.view.lastVisit = at(1, 21, 30);
  S.view.reportDay = 0;
  return S;
}

export const DEMO_KINDS = Object.keys(DEMOS);
export const isDemo = S => !!S?.demo;
export const clampPct = v => clamp(v, 0, 1);
