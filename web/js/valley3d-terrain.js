// Timberline 3D Open World — Massive 800x800 Continent, Ocean Archipelago, 10 Regions & Procedural Textures
import * as THREE from './vendor/three.module.min.js';

export const WORLD_SIZE = 800;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WALK_LIMIT = 385;
export const WATER_LEVEL = -0.35;

export const LANDMARKS = [
  { id: 'camp',     name: 'Campfire Clearing',    short: 'Camp',     x:    0, z:    0, spawnX:    0, spawnZ:    5, color: '#f5b575', radius: 22, habit: 'breath' },
  { id: 'tower',    name: 'Lookout Watchtower',   short: 'Tower',    x:   68, z:  -72, spawnX:   60, spawnZ:  -62, color: '#e89b4c', radius: 24, habit: 'focus' },
  { id: 'lake',     name: 'Emerald Lake & Falls', short: 'Lake',     x:   92, z:   58, spawnX:   68, spawnZ:   54, color: '#63c5da', radius: 34 },
  { id: 'village',  name: 'Timberline Village',   short: 'Village',  x:  -88, z:   42, spawnX:  -76, spawnZ:   38, color: '#8fc49a', radius: 30, habit: 'hydrate' },
  { id: 'shrine',   name: 'Crystal Sanctuary',    short: 'Shrine',   x:  -78, z:  -78, spawnX:  -66, spawnZ:  -66, color: '#b794f4', radius: 26, habit: 'save' },
  { id: 'summit',   name: 'Alpine Summit Pass',   short: 'Summit',   x:    0, z: -165, spawnX:    0, spawnZ: -150, color: '#e2eef5', radius: 30, habit: 'move' },
  { id: 'harbor',   name: 'Sunlit Harbor',        short: 'Harbor',   x:  185, z:  145, spawnX:  172, spawnZ:  136, color: '#ffd166', radius: 32, habit: 'gratitude' },
  { id: 'canyon',   name: 'Redrock Canyon',       short: 'Canyon',   x: -175, z:  -25, spawnX: -160, spawnZ:  -20, color: '#e07a5f', radius: 34 },
  { id: 'atoll',    name: 'Treasure Atoll',       short: 'Atoll',    x:  235, z: -185, spawnX:  224, spawnZ: -175, color: '#4fd1c5', radius: 36 },
  { id: 'obsidian', name: 'Obsidian Spire Isle',  short: 'Obsidian', x: -195, z:  205, spawnX: -182, spawnZ:  192, color: '#f472b6', radius: 36 },
];

// Deterministic 2D hash & smooth value noise
function hash2(ix, iz) {
  let n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2(x, z, octaves = 4) {
  let v = 0, amp = 0.5, freq = 1.0, sum = 0;
  for (let i = 0; i < octaves; i++) {
    v += (noise2(x * freq, z * freq) * 2 - 1) * amp;
    sum += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return v / sum;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

// Main dirt road network connecting mainland landmarks
const TRAILS = [
  [0, 0, 68, -72],       // Camp -> Watchtower
  [0, 0, -78, -78],      // Camp -> Crystal Sanctuary
  [0, 0, -88, 42],       // Camp -> Timberline Village
  [0, 0, 68, 54],        // Camp -> Emerald Lake Shore
  [0, 0, 0, -165],       // Camp -> Alpine Summit Pass
  [68, 54, 185, 145],    // Lake -> Sunlit Harbor
  [-88, 42, -175, -25],  // Village -> Redrock Canyon
  [-78, -78, -175, -25], // Sanctuary -> Redrock Canyon
  [-78, -78, 0, -165],   // Sanctuary -> Summit
  [68, -72, 0, -165],    // Watchtower -> Summit
];

export function getTrailFactor(x, z) {
  let minD = 999;
  for (let i = 0; i < TRAILS.length; i++) {
    const t = TRAILS[i];
    const d = distToSeg(x, z, t[0], t[1], t[2], t[3]);
    if (d < minD) minD = d;
  }
  return 1 - smoothstep(2.0, 4.8, minD);
}

// Winding navigable Crystal River flowing from West sea through the valley to Emerald Lake & East sea
export function getRiverCenterZ(x) {
  return 26 + Math.sin(x * 0.022) * 18 + Math.cos(x * 0.011 + 0.6) * 9;
}

export function getWaterDepth(x, z) {
  let depth = 0;

  // 1. Emerald Lake (large navigable alpine lake centered at 92, 58)
  const dl = Math.hypot((x - 92) * 0.85, (z - 58) * 1.0);
  if (dl < 32) {
    depth = Math.max(depth, (1 - smoothstep(10, 32, dl)) * 3.8);
  }

  // 2. Navigable Crystal River across the mainland
  if (x > -240 && x < 240) {
    const rz = getRiverCenterZ(x);
    const dr = Math.abs(z - rz);
    if (dr < 11) {
      depth = Math.max(depth, (1 - smoothstep(4.2, 11, dr)) * 2.6);
    }
  }

  return depth;
}

export const BRIDGES = [
  { x: -34, z: getRiverCenterZ(-34), yaw: 0.16, length: 16.5, width: 3.8 },
  { x:  32, z: getRiverCenterZ(32),  yaw: -0.22, length: 16.5, width: 3.8 },
];

// Biome masks
export function getCanyonFactor(x, z) {
  const d = Math.hypot((x + 175) * 0.85, (z + 25) * 0.95);
  return 1 - smoothstep(32, 95, d);
}

export function getIslandHeight(x, z) {
  let ih = -99;
  // Tropical Treasure Atoll (NE Ocean: 235, -185)
  const dAtoll = Math.hypot(x - 235, z + 185);
  if (dAtoll < 78) {
    const t = 1 - smoothstep(18, 72, dAtoll);
    ih = Math.max(ih, -3.5 + t * (7.2 + fbm2(x * 0.03, z * 0.03, 3) * 2.4));
  }
  // Obsidian Spire Volcanic Isle (SW Ocean: -195, 205)
  const dObs = Math.hypot(x + 195, z - 205);
  if (dObs < 80) {
    const t = 1 - smoothstep(14, 74, dObs);
    const peak = (1 - smoothstep(0, 26, Math.hypot(x + 210, z - 218))) * 15;
    ih = Math.max(ih, -3.5 + t * (7.5 + fbm2(x * 0.035, z * 0.035, 3) * 2.5) + peak);
  }
  // Small North-West Lighthouse Islet (-255, -210)
  const dNW = Math.hypot(x + 255, z + 210);
  if (dNW < 52) {
    const t = 1 - smoothstep(12, 48, dNW);
    ih = Math.max(ih, -3.5 + t * (6.2 + fbm2(x * 0.04, z * 0.04, 2) * 1.6));
  }
  // Small South-East Coral Cay (270, 225)
  const dSE = Math.hypot(x - 270, z - 225);
  if (dSE < 48) {
    const t = 1 - smoothstep(10, 44, dSE);
    ih = Math.max(ih, -3.5 + t * (5.2 + fbm2(x * 0.04, z * 0.04, 2) * 1.2));
  }
  return ih;
}

export function getTerrainHeight(x, z) {
  const r = Math.hypot(x, z);

  // Mainland coastline shape (organic continent ~235 units radius surrounded by navigable open ocean!)
  const coastWarp = fbm2(x * 0.008 + 3.1, z * 0.008 - 2.4, 3) * 42;
  const coastDist = r + coastWarp;
  const continentMask = 1 - smoothstep(195, 258, coastDist);

  // Rolling hills & highlands on mainland
  let h = 1.2 + fbm2(x * 0.011, z * 0.011, 4) * 7.5 + fbm2(x * 0.032, z * 0.032, 2) * 1.4;

  // Northern Alpine Summit Mountain Range (around 0, -165)
  const dSummit = Math.hypot((x) * 0.72, z + 165);
  if (dSummit < 92) {
    h += (1 - smoothstep(12, 92, dSummit)) * 16.5;
  }

  // Lookout Watchtower Hill (68, -72)
  const dTower = Math.hypot(x - 68, z + 72);
  if (dTower < 46) {
    h += (1 - smoothstep(10, 46, dTower)) * 8.2;
  }

  // Redrock Canyon Terraced Mesa (-175, -25)
  const canyonT = getCanyonFactor(x, z);
  if (canyonT > 0.01) {
    const mesa = Math.round((h + 4.5) / 2.8) * 2.8;
    h = h * (1 - canyonT * 0.55) + mesa * (canyonT * 0.55);
  }

  // Waterfall cliff behind Emerald Lake (122, 62)
  const dCliff = Math.hypot(x - 124, z - 62);
  if (dCliff < 28) {
    h += (1 - smoothstep(6, 28, dCliff)) * 11.5;
  }

  // Blend continent down into ocean seabed (-3.6)
  h = -3.6 + (h + 3.6) * continentMask;

  // Raise archipelago islands out of the ocean!
  const islandH = getIslandHeight(x, z);
  if (islandH > h) h = islandH;

  // Carve navigable Emerald Lake & Crystal River
  const wd = getWaterDepth(x, z);
  if (wd > 0.01) {
    h -= wd;
  }

  // Gentle flat pads at main hubs for clean architecture & habit stations
  const dCamp = Math.hypot(x, z);
  if (dCamp < 18) {
    const f = 1 - smoothstep(6, 18, dCamp);
    h = h * (1 - f) + 1.15 * f;
  }
  const dVil = Math.hypot(x + 88, z - 42);
  if (dVil < 22) {
    const f = 1 - smoothstep(8, 22, dVil);
    h = h * (1 - f) + 1.3 * f;
  }
  const dShrine = Math.hypot(x + 78, z + 78);
  if (dShrine < 18) {
    const f = 1 - smoothstep(7, 18, dShrine);
    h = h * (1 - f) + 2.2 * f;
  }
  const dHarbor = Math.hypot(x - 185, z - 145);
  if (dHarbor < 20) {
    const f = 1 - smoothstep(7, 20, dHarbor);
    h = h * (1 - f) + 0.55 * f;
  }

  return h;
}

export function getWalkHeight(x, z) {
  let h = getTerrainHeight(x, z);
  for (const b of BRIDGES) {
    const dx = x - b.x;
    const dz = z - b.z;
    const c = Math.cos(-b.yaw), s = Math.sin(-b.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= b.length * 0.52 && Math.abs(lz) <= b.width * 0.58) {
      const u = lx / (b.length * 0.5);
      const arch = WATER_LEVEL + 0.72 + Math.cos(u * Math.PI * 0.5) * 0.85;
      if (arch > h) h = arch;
    }
  }
  return h;
}

export function isOnBridge(x, z) {
  for (const b of BRIDGES) {
    const dx = x - b.x;
    const dz = z - b.z;
    const c = Math.cos(-b.yaw), s = Math.sin(-b.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= b.length * 0.52 && Math.abs(lz) <= b.width * 0.58) return true;
  }
  return false;
}

// True when terrain is below navigable water level (triggers seamless Boat mode!)
export function isWaterAt(x, z) {
  if (isOnBridge(x, z)) return false;
  return getTerrainHeight(x, z) < WATER_LEVEL - 0.14;
}

export function getRegionAt(x, z) {
  for (const lm of LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) < lm.radius) return lm;
  }
  if (isWaterAt(x, z)) {
    const r = Math.hypot(x, z);
    if (r > 210) return { id: 'ocean', name: 'Timberline Open Sea' };
    return { id: 'river', name: 'Crystal River & Bay' };
  }
  if (getCanyonFactor(x, z) > 0.35) return { id: 'canyon_wilds', name: 'Redrock Badlands' };
  if (z < -120) return { id: 'alpine', name: 'Alpine Highlands' };
  return { id: 'wilds', name: 'Emerald Pine Wilds' };
}

// High-craft procedural canvas PBR textures (zero external URLs, strict CSP safe)
export function createProceduralTextures() {
  function makeCanvasTex(size, drawFn, repeat = 1) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const terrainTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const v = 205 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }, 48);

  const woodTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#d4b898';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) {
      const v = 165 + Math.floor(Math.sin(y * 0.25) * 18 + Math.random() * 14);
      ctx.fillStyle = `rgb(${v},${Math.floor(v * 0.85)},${Math.floor(v * 0.68)})`;
      ctx.fillRect(0, y, s, 2);
    }
  }, 2);

  const barkTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#a89480';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 4) {
      const v = 120 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${v},${Math.floor(v * 0.9)},${Math.floor(v * 0.8)})`;
      ctx.fillRect(x, 0, 2, s);
    }
  }, 2);

  const stoneTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#c8cfd4';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const v = 160 + Math.floor(Math.random() * 68);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }, 3);

  return { terrainTex, woodTex, barkTex, stoneTex };
}
