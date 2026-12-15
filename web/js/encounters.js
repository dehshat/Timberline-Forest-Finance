// Wildlife encounters: up to three a day an animal dashes across the map and hides.
// Find the rustling cover to log a sighting. Skipping one costs nothing.

import { sod, uid } from './util.js';
import { COVERS, zoneAt } from './catalog.js';
import { SPECIES, SPX } from './species.js';

export const MAX_PER_DAY = 3;
export const SPACING = 20 * 60e3; // at least 20 minutes between encounters

const PREFERS = {
  hare: ['bush', 'log', 'boulder'], fox: ['bush', 'log', 'boulder'], bear: ['bush', 'log'], redpanda: ['fern', 'bush'],
  stag: ['bush', 'fern'], owl: ['fern', 'bush'], otter: ['reeds', 'log'], beaver: ['log', 'reeds'], heron: ['reeds'],
  goat: ['boulder'], leopard: ['boulder'],
};

// Resets the daily counter and drops a hidden animal left over from another day.
export function rollDay(S, now) {
  const d = sod(now);
  if (S.enc.day !== d) {
    S.enc.day = d;
    S.enc.count = 0;
    S.enc.active = null;
  }
}

// Decides whether an encounter should start now and which animal it is.
export function planEncounter(S, m, now, R = Math.random) {
  rollDay(S, now);
  if (m.solo || S.enc.active || S.enc.count >= MAX_PER_DAY || now - (S.enc.last || 0) < SPACING) return null;
  const pool = m.residents.filter(id => PREFERS[id]);
  if (pool.length && m.health >= 25) {
    // favour the animals seen least often
    const seen = id => S.sightings.filter(s => s.species === id).length;
    const w = pool.map(id => 1 / (1 + seen(id)));
    let r = R() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < pool.length - 1 && (r -= w[i]) > 0) i++;
    return { species: pool[i], scout: false };
  }
  // A scout: the species closest to coming in looks in from the edge of the haze.
  let best = null;
  for (const sp of SPECIES) {
    if (!PREFERS[sp.id] || m.status[sp.id] === 'res') continue;
    const [p] = sp.prog(m);
    if (!best || p > best[1]) best = [sp.id, p];
  }
  return best ? { species: best[0], scout: true } : null;
}

// Picks hiding cover outside the current view, so the person has to look for it.
export function pickCover(speciesId, view, R = Math.random) {
  const kinds = PREFERS[speciesId] || ['bush'];
  const outside = c => c.x < view.x0 + 10 || c.x > view.x1 - 10;
  let pool = COVERS.filter(c => kinds.includes(c.kind) && outside(c));
  if (!pool.length) pool = COVERS.filter(outside);
  if (!pool.length) pool = COVERS;
  const c = pool[Math.floor(R() * pool.length)];
  return { cover: c.id, dir: c.x > view.cx ? 'e' : 'w', zone: zoneAt(c.x).id };
}

export function startEncounter(S, plan, place, now) {
  S.enc.active = { id: uid(), species: plan.species, scout: plan.scout, cover: place.cover, dir: place.dir, zone: place.zone, ts: now };
  S.enc.count++;
  S.enc.last = now;
  return S.enc.active;
}

export function findEncounter(S, now) {
  const a = S.enc.active;
  if (!a) return null;
  const sighting = { id: uid(), species: a.species, ts: now, cover: a.cover, zone: a.zone, scout: a.scout };
  S.sightings.unshift(sighting);
  if (S.sightings.length > 300) S.sightings.length = 300;
  if (!a.scout) S.seen[a.species] = S.seen[a.species] || now;
  S.enc.active = null;
  S.enc.last = now;
  return { sighting, count: S.sightings.filter(s => s.species === a.species && !s.scout).length, species: SPX[a.species] };
}
