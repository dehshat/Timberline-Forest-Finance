// SVG builders for the valley map. Colors come from CSS classes (c-*) that read the
// palette variables, so time of day and haze recolor everything without redrawing.

import { rng } from './util.js';
import { MAP_W, MAP_H, COVERS, TREE_SLOTS, TOWER_X } from './catalog.js';
import { SPECIES, ART } from './species.js';

const f1 = n => (Math.round(n * 10) / 10).toString();

/* ---------- geometry helpers ---------- */
// Smooth curve through points (Catmull-Rom converted to cubic Bezier).
export function smooth(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)},${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)},${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`;
  }
  return d;
}
const band = (pts, bottom = MAP_H) => smooth(pts) + `L${pts[pts.length - 1][0]},${bottom}L${pts[0][0]},${bottom}Z`;
export function yAt(pts, x) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (x >= x0 && x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
}
// Points spaced evenly along a polyline.
function along(pts, step, from = 0) {
  const out = [];
  let acc = -from;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], len = Math.hypot(x1 - x0, y1 - y0);
    let t = (step - acc) / len;
    while (t <= 1) { out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); t += step / len; }
    acc = (acc + len) % step;
  }
  return out;
}

export function pine(x, by, h, w) {
  let d = `M${f1(x - h * 0.03)},${f1(by)}h${f1(h * 0.06)}v${f1(-h * 0.16)}h${f1(-h * 0.06)}Z`;
  for (let i = 0; i < 4; i++) {
    const top = by - h + i * h * 0.19, bot = top + h * 0.34 + i * h * 0.02, hw = w * (0.38 + 0.62 * i / 3), my = top + (bot - top) * 0.6;
    d += `M${f1(x)},${f1(top)}Q${f1(x + hw * 0.32)},${f1(my)} ${f1(x + hw)},${f1(bot)}L${f1(x - hw)},${f1(bot)}Q${f1(x - hw * 0.32)},${f1(my)} ${f1(x)},${f1(top)}Z`;
  }
  return d;
}
const aspen = (x, by, h) => `<path class="c-trunkL" d="M${f1(x - 0.7)},${f1(by)}h1.4v${f1(-h * 0.55)}h-1.4z"/><ellipse class="c-aspen" cx="${f1(x)}" cy="${f1(by - h * 0.62)}" rx="${f1(h * 0.2)}" ry="${f1(h * 0.36)}"/>`;

/* ---------- terrain profiles (1600 x 500 map units) ---------- */
export const P_HILL = [[0, 372], [80, 362], [170, 368], [260, 352], [340, 350], [420, 338], [500, 318], [560, 303], [600, 298], [640, 302], [700, 318], [770, 344], [840, 376], [900, 398], [960, 404], [1040, 405], [1120, 401], [1180, 392], [1240, 380], [1300, 370], [1360, 374], [1420, 384], [1480, 390], [1540, 392], [1600, 394]];
export const P_MEADOW = [[0, 420], [100, 414], [200, 422], [300, 414], [400, 418], [480, 410], [560, 404], [640, 406], [720, 414], [800, 422], [870, 416], [940, 410], [1030, 408], [1120, 410], [1190, 414], [1260, 410], [1330, 404], [1400, 410], [1480, 416], [1540, 412], [1600, 414]];
export const P_GROUND = [[0, 456], [120, 450], [240, 458], [360, 452], [480, 458], [600, 452], [720, 460], [840, 454], [960, 458], [1080, 454], [1200, 460], [1320, 452], [1440, 458], [1560, 452], [1600, 454]];
const TRAIL = [[0, 452], [110, 447], [235, 441], [330, 434], [420, 426], [480, 412], [540, 392], [520, 372], [566, 350], [548, 330], [590, 310], [600, 300], [628, 316], [668, 338], [712, 362], [756, 392], [790, 420], [812, 446], [860, 458], [940, 462], [1030, 464], [1110, 460], [1176, 448], [1228, 426], [1262, 404], [1300, 384], [1336, 356], [1372, 330], [1404, 300], [1430, 268], [1452, 238], [1468, 204], [1482, 168], [1494, 128]];
const CREEK_IN = [[1330, 372], [1296, 384], [1262, 392], [1222, 404], [1190, 418], [1168, 428]];
const CREEK_OUT = [[884, 432], [850, 442], [818, 452], [786, 466], [756, 482], [736, 500]];
const LAKE = 'M878,430C896,410 976,403 1030,404C1092,405 1150,410 1174,428C1152,446 1084,452 1022,452C952,452 896,446 878,430Z';

/* ---------- tree slots ---------- */
// 200 places a tree can grow, sorted back to front. `o` is the planting order:
// the first trees go in around the lookout tower, then spread across the valley.
const KEEP_OUT = [
  [586, 280, 616, 312], // tower legs
  [218, 404, 292, 446], // cabin
  [736, 300, 778, 352], // big pine
  [440, 334, 548, 396], // aspen grove
  [870, 398, 1182, 456], // lake
  [1240, 396, 1296, 432], // hot spring
  [600, 424, 690, 452], // firefly hollow
];
let SLOT_CACHE = null;
export function treeSlots() {
  if (SLOT_CACHE) return SLOT_CACHE;
  const R = rng(4242), slots = [];
  let guard = 0;
  while (slots.length < TREE_SLOTS && guard++ < 20000) {
    const x = 8 + R() * (MAP_W - 16);
    const top = yAt(P_HILL, x) + 6, bottom = yAt(P_GROUND, x) - 3;
    if (x > 1210 && R() < 0.35) continue; // thinner forest on the rocky summit side
    const y = top + Math.pow(R(), 0.8) * (bottom - top);
    if (KEEP_OUT.some(([a, b, c, d]) => x > a && x < c && y > b && y < d)) continue;
    if (slots.some(s => Math.abs(s.x - x) < 9 && Math.abs(s.y - y) < 7)) continue;
    const near = (y - 370) / 90;
    const h = (20 + near * 34) * (0.85 + R() * 0.3);
    slots.push({ x, y, h, w: h * (0.32 + R() * 0.06), tone: 1 + Math.floor(R() * 3), key: Math.abs(x - TOWER_X) * (0.8 + R() * 0.5) + (R() * 60) });
  }
  slots.slice().sort((a, b) => a.key - b.key).forEach((s, i) => { s.o = i; });
  slots.sort((a, b) => a.y - b.y);
  SLOT_CACHE = slots;
  return slots;
}

/* ---------- far and mid parallax layers ---------- */
export function farSVG() {
  const P1 = [[0, 262], [60, 226], [110, 238], [170, 186], [220, 214], [280, 168], [330, 196], [390, 150], [450, 190], [520, 176], [580, 214], [640, 172], [700, 204], [760, 182], [830, 226], [900, 212]];
  const P2 = [[0, 300], [90, 272], [160, 290], [240, 258], [320, 286], [400, 262], [480, 292], [560, 268], [650, 296], [730, 270], [820, 298], [900, 284]];
  // snow caps on the higher peaks
  const caps = [[170, 186], [280, 168], [390, 150], [520, 176], [640, 172], [760, 182]].map(([x, y]) =>
    `<path class="c-farSnow" d="M${x},${y}L${x + 14},${y + 13}L${x + 8},${y + 11}L${x + 3},${y + 16}L${x - 3},${y + 11}L${x - 9},${y + 14}Z"/>`).join('');
  const clouds = [[120, 92, 1], [460, 70, 0.8], [760, 112, 1.1]].map(([x, y, s], i) =>
    `<g class="cloud" style="animation-delay:${-i * 37}s"><g transform="translate(${x},${y}) scale(${s})"><ellipse cx="0" cy="0" rx="46" ry="9"/><ellipse cx="-14" cy="-6" rx="20" ry="9"/><ellipse cx="12" cy="-8" rx="22" ry="11"/></g></g>`).join('');
  return `<svg viewBox="0 0 900 ${MAP_H}" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
<g class="c-cloud">${clouds}</g>
<path class="c-far" d="${band(P1)}"/>${caps}
<path class="c-farB" d="${band(P2)}"/>
</svg>`;
}
export function midSVG() {
  const R = rng(99);
  const P = [[0, 338], [90, 318], [180, 330], [260, 300], [330, 318], [420, 296], [520, 326], [600, 304], [690, 330], [780, 308], [880, 334], [980, 312], [1100, 336]];
  let tl = '';
  for (let x = -4; x < 1104; x += 5 + R() * 4) {
    const by = yAt(P, Math.max(0, Math.min(1100, x))) + 8, h = 7 + R() * 10, w = h * 0.34;
    tl += `M${f1(x)},${f1(by - h)}L${f1(x + w)},${f1(by)}L${f1(x - w)},${f1(by)}Z`;
  }
  return `<svg viewBox="0 0 1100 ${MAP_H}" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
<path class="c-mid" d="${band(P)}"/>
<path class="c-midDark" d="${tl}"/>
<path class="c-midDark" d="${band(P.map(([x, y]) => [x, y + 22]))}"/>
</svg>`;
}

/* ---------- landmarks ---------- */
function tower() {
  const x = TOWER_X, b = 300;
  return `<g class="tower">
<path class="c-fgS" stroke-width="2" fill="none" d="M${x - 11},${b}L${x - 7},${b - 62}M${x + 11},${b}L${x + 7},${b - 62}M${x - 10},${b - 10}L${x + 9},${b - 30}M${x + 10},${b - 10}L${x - 9},${b - 30}M${x - 9},${b - 32}L${x + 8},${b - 52}M${x + 9},${b - 32}L${x - 8},${b - 52}M${x - 10},${b - 31}H${x + 10}"/>
<path class="c-fg" d="M${x - 12},${b - 64}h24v3h-24zM${x - 10},${b - 80}h20v16h-20zM${x - 14},${b - 80}L${x},${b - 92}L${x + 14},${b - 80}Z"/>
<path class="c-fgS" stroke-width="1.2" d="M${x},${b - 92}v-6" fill="none"/>
<rect class="win" x="${x - 7.5}" y="${b - 76.5}" width="15" height="6.5"/>
<circle class="lamp tower-lamp lv-lantern" cx="${x}" cy="${b - 73}" r="26"/>
</g>`;
}
function cabin() {
  const x = 250, b = 440;
  return `<g class="lv lv-cabin">
<path class="c-wood" d="M${x - 26},${b}v-22h52v22z"/>
<path class="c-woodD" d="M${x - 26},${b - 7}h52v1.6h-52zM${x - 26},${b - 14}h52v1.6h-52z"/>
<path class="c-roof" d="M${x - 31},${b - 21}L${x},${b - 40}L${x + 31},${b - 21}Z"/>
<path class="c-woodD" d="M${x + 12},${b - 36}h6v-10h-6z"/>
<rect class="win" x="${x - 18}" y="${b - 16}" width="9" height="7"/>
<path class="c-woodD" d="M${x + 4},${b}v-14h9v14z"/>
<g class="smoke"><circle cx="${x + 15}" cy="${b - 50}" r="3"/><circle cx="${x + 15}" cy="${b - 50}" r="3"/><circle cx="${x + 15}" cy="${b - 50}" r="3"/></g>
</g>`;
}
function bigPine() {
  return `<g><path class="c-pine3" d="${pine(758, 352, 128, 40)}"/></g>`;
}
function bridge() {
  const x = 816, y = 451;
  return `<g class="lv lv-bridge">
<path class="c-woodD" d="M${x - 24},${y + 4}v-12M${x + 24},${y + 5}v-12M${x - 8},${y + 2}v-10M${x + 8},${y + 3}v-10" stroke-width="1.6"/>
<path class="c-wood" d="M${x - 28},${y}Q${x},${y - 7} ${x + 28},${y + 1}v3Q${x},${y - 4} ${x - 28},${y + 3}z"/>
<path class="c-woodS" fill="none" stroke-width="1" d="M${x - 24},${y - 8}Q${x},${y - 15} ${x + 24},${y - 7}"/>
</g>`;
}
function dock() {
  const x = 1086, y = 438;
  return `<g class="lv lv-dock">
<path class="c-woodD" d="M${x},${y + 8}v-9M${x + 16},${y + 8}v-9M${x + 32},${y + 7}v-9" stroke-width="1.6"/>
<path class="c-wood" d="M${x - 4},${y - 2}h40v3h-40z"/>
<g class="boat"><path class="c-wood" d="M${x + 40},${y + 2}h26l-4,5h-18z"/><path class="c-woodD" d="M${x + 46},${y + 2}l3,-7M${x + 58},${y + 2}l-3,-7" stroke-width="1"/></g>
</g>`;
}
function spring() {
  const x = 1268, y = 416;
  return `<g class="lv lv-spring">
<ellipse class="c-rockDark" cx="${x}" cy="${y}" rx="26" ry="7"/>
<ellipse class="c-water" cx="${x}" cy="${y - 1}" rx="21" ry="5"/>
<path class="c-rock" d="M${x - 30},${y + 2}l6,-6 8,2 2,5zM${x + 22},${y + 3}l5,-7 7,3 -1,5z"/>
<g class="steam"><ellipse cx="${x - 7}" cy="${y - 10}" rx="5" ry="3"/><ellipse cx="${x + 4}" cy="${y - 10}" rx="5" ry="3"/><ellipse cx="${x + 12}" cy="${y - 10}" rx="4" ry="2.6"/></g>
</g>`;
}
function hollow(R) {
  let ferns = '', ff = '';
  for (let i = 0; i < 9; i++) {
    const x = 606 + i * 9 + R() * 6, y = 448 + R() * 4, s = 0.8 + R() * 0.5;
    ferns += `<path d="M${f1(x)},${f1(y)}q${f1(-6 * s)},${f1(-4 * s)} ${f1(-9 * s)},${f1(-12 * s)}M${f1(x)},${f1(y)}q${f1(1 * s)},${f1(-8 * s)} ${f1(-1 * s)},${f1(-15 * s)}M${f1(x)},${f1(y)}q${f1(6 * s)},${f1(-4 * s)} ${f1(9 * s)},${f1(-12 * s)}"/>`;
  }
  for (let i = 0; i < 16; i++) ff += `<circle cx="${f1(596 + R() * 110)}" cy="${f1(396 + R() * 52)}" r="1.5" style="animation-delay:${f1(-R() * 4)}s;animation-duration:${f1(2.4 + R() * 2.4)}s"/>`;
  return `<g class="hollow"><g class="c-pine2S" fill="none" stroke-width="1.6" stroke-linecap="round">${ferns}</g><g class="ff lv lv-fireflies">${ff}</g></g>`;
}
function summitHut() {
  const x = 1392, y = 318;
  return `<g class="lv lv-hut">
<path class="c-rockDark" d="M${x - 18},${y}v-15h36v15z"/>
<path class="c-rock" d="M${x - 18},${y - 6}h36v1.4h-36zM${x - 18},${y - 11}h36v1.4h-36z" opacity=".6"/>
<path class="c-roof" d="M${x - 22},${y - 14}L${x},${y - 27}L${x + 22},${y - 14}Z"/>
<rect class="win" x="${x - 4}" y="${y - 11}" width="8" height="6"/>
</g>`;
}
function milestones() {
  return `<g class="ms ms-cairn"><ellipse class="c-rockDark" cx="1236" cy="400" rx="7" ry="3"/><ellipse class="c-rock" cx="1236" cy="396" rx="5.5" ry="2.6"/><ellipse class="c-rockDark" cx="1236" cy="392.4" rx="4" ry="2.2"/><ellipse class="c-rock" cx="1236" cy="389.4" rx="2.6" ry="1.8"/></g>
<g class="ms ms-flags"><path class="c-woodS" fill="none" stroke-width="1.4" d="M1322,366v-30M1368,338v-30"/><path fill="none" stroke="#e8e2d2" stroke-width=".7" d="M1322,338Q1345,330 1368,310"/><g class="flags">${[0, 1, 2, 3, 4, 5].map(i => { const t = (i + 0.6) / 6.6, x = 1322 + 46 * t, y = 338 - 6 * t - 22 * t * t + 8 * t; return `<path fill="${['#d9534f', '#f0d35a', '#5cb85c', '#e8e2d2', '#4a90d9', '#d9534f'][i]}" d="M${f1(x)},${f1(y)}l2.6,5.4h-5.2z"/>`; }).join('')}</g></g>
<g class="ms ms-camp"><path class="c-tent" d="M1414,288L1426,272L1438,288Z"/><path class="c-tentD" d="M1426,272L1429,288H1426Z"/></g>
<g class="ms ms-summit"><path class="c-fgS" fill="none" stroke-width="1.4" d="M1499,106v-22"/><path class="flag" fill="#e07a55" d="M1499,84h13l-3,4 3,4h-13z"/></g>`;
}
function summitMassif() {
  return `<path class="c-rock" d="M1120,420L1180,382L1228,352L1268,322L1300,300L1330,270L1360,242L1392,214L1420,190L1446,164L1470,134L1490,110L1500,102L1512,114L1532,140L1556,164L1582,182L1600,190V420Z"/>
<path class="c-rockDark" d="M1500,102L1512,114L1532,140L1556,164L1582,182L1600,190V420H1462L1474,330L1486,246L1494,170Z"/>
<path class="c-snow" d="M1470,134L1490,110L1500,102L1512,114L1532,140L1520,137L1510,147L1500,135L1488,146Z"/>
<path class="c-snow" opacity=".7" d="M1420,190L1434,176L1440,184L1430,188ZM1556,164L1566,170L1558,172Z"/>
<path class="c-rockDark" d="M1296,338L1344,330L1350,334L1300,342Z"/>
<path class="c-rockDark" d="M1440,264L1500,256L1506,261L1446,268Z"/>
<path class="c-rockDark" opacity=".55" d="M1340,262l22,-4M1372,236l18,-3M1404,212l20,-3M1300,300l18,-2"/>`;
}

/* ---------- cover spots ---------- */
function coverShape(c) {
  switch (c.kind) {
    case 'bush': return `<circle class="c-pine3" cx="-7" cy="-6" r="7"/><circle class="c-pine2" cx="5" cy="-8" r="9"/><circle class="c-pine3" cx="12" cy="-4" r="5.5"/>`;
    case 'log': return `<rect class="c-trunk" x="-16" y="-7" width="32" height="7" rx="3.5"/><ellipse class="c-woodL" cx="15.5" cy="-3.5" rx="2.4" ry="3.4"/><path class="c-pine2S" fill="none" stroke-width="1.3" d="M-12,-7q-2,-5 -6,-6M-8,-7q1,-6 -2,-9"/>`;
    case 'boulder': return `<path class="c-rock" d="M-15,0L-12,-10L-3,-15L9,-13L15,-4L14,0Z"/><path class="c-rockDark" d="M9,-13L15,-4L14,0L4,0L6,-9Z"/>`;
    case 'fern': return `<g class="c-pine2S" fill="none" stroke-width="1.6" stroke-linecap="round"><path d="M0,0q-7,-4 -11,-14M0,0q0,-9 -2,-17M0,0q6,-5 10,-14M-4,0q-7,-2 -12,-7M4,0q7,-2 12,-8"/></g>`;
    default: return `<g class="c-reedS" fill="none" stroke-width="1.3" stroke-linecap="round"><path d="M-8,0q-1,-10 -4,-18M-3,0v-21M2,0q1,-10 3,-19M7,0q2,-8 6,-14"/></g><g class="c-trunk"><rect x="-4.2" y="-23" width="2.4" height="6" rx="1.2"/><rect x="1.8" y="-21" width="2.4" height="6" rx="1.2"/></g>`;
  }
}
function covers() {
  return COVERS.map(c => `<g class="cover" data-cover="${c.id}" transform="translate(${c.x},${c.y})"><g class="shake">${coverShape(c)}</g><rect class="hit" x="-26" y="-34" width="52" height="44" rx="10" fill="transparent"/></g>`).join('');
}

/* ---------- animals at home ---------- */
export function animalBox(id, s) {
  const [w, h] = ART[id].vb;
  return { w: w * s, h: h * s };
}
function animals() {
  return SPECIES.map(sp => {
    const { x, y, s } = sp.home, [w, h] = ART[sp.id].vb;
    const tx = f1(x - w * s / 2), ty = f1(y - h * s);
    return `<g class="animal${sp.id === 'eagle' ? ' soar' : ''}" data-sp="${sp.id}" role="button" tabindex="-1" aria-label="${sp.name}"><g transform="translate(${tx},${ty}) scale(${s})"><rect class="hit" x="-10" y="-12" width="${w + 20}" height="${h + 18}" fill="transparent"/>${ART[sp.id].svg}</g></g>`;
  }).join('');
}

/* ---------- the main valley ---------- */
export function mainSVG() {
  const R = rng(77);
  const slots = treeSlots();
  const slotG = slots.map(s => `<g class="slot t${s.tone}" data-o="${s.o}"><path class="stump" d="M${f1(s.x - 1.5)},${f1(s.y)}h3v-${f1(3 + s.h * 0.08)}l-.9,-1.6-.6,1.1-.9,-1.3z"/><path class="tree" d="${pine(s.x, s.y, s.h, s.w)}"/></g>`).join('');
  // dead snags in the burn, fading out as the forest returns
  let snags = '';
  for (let i = 0; i < 14; i++) {
    const x = 30 + R() * 1180, y = yAt(P_MEADOW, x) + 6 + R() * 26, h = 24 + R() * 22;
    if (x > 870 && x < 1180) continue;
    snags += `<path d="M${f1(x - 1.4)},${f1(y)}h2.8l-.4,-${f1(h)}l-1,-3l-.9,${f1(h * 0.4)}l-2.4,-4l1.6,5.4z"/>`;
  }
  let flowers = '';
  const FC = ['#f3c76f', '#efe4cf', '#e08d68', '#d9b1d6'];
  for (let i = 0; i < 70; i++) {
    const x = 6 + R() * 420, y = yAt(P_GROUND, x) + 4 + R() * 34;
    flowers += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(1 + R() * 1.1)}" fill="${FC[i % 4]}"/>`;
  }
  let grass = '';
  for (let i = 0; i < 120; i++) {
    const x = R() * MAP_W, y = yAt(P_GROUND, x) + 6 + R() * 36;
    if (x > 730 && x < 770 && y > 470) continue;
    grass += `M${f1(x)},${f1(y)}l-2,-5M${f1(x)},${f1(y)}l0,-6M${f1(x)},${f1(y)}l2,-5`;
  }
  const tp = along(TRAIL, 92, 40);
  const markers = tp.map(([x, y]) => `<g transform="translate(${f1(x)},${f1(y)})"><ellipse class="c-rockDark" cx="0" cy="0" rx="3.2" ry="1.4"/><ellipse class="c-rock" cx="0" cy="-2" rx="2.4" ry="1.3"/><ellipse class="c-rockDark" cx="0" cy="-3.8" rx="1.6" ry="1"/></g>`).join('');
  const lanterns = along(TRAIL, 92, 86).map(([x, y]) => `<g transform="translate(${f1(x)},${f1(y)})"><path class="c-woodS" stroke-width="1" d="M0,0v-9" fill="none"/><circle class="c-woodD" cx="0" cy="-10" r="1.8"/><circle class="lamp trail-lamp" cx="0" cy="-10" r="7"/></g>`).join('');
  const birds = `<g class="birds"><path d="M0,0q4,-3 8,0q4,-3 8,0M14,-9q3,-2 6,0q3,-2 6,0M-12,-6q3,-2 6,0q3,-2 6,0" fill="none" stroke-width="1.3" stroke-linecap="round"/></g>`;
  const fish = `<g class="fish"><path class="c-waterHiS" fill="none" stroke-width="1.2" stroke-linecap="round" d="M1000,428q6,-10 12,0"/><ellipse class="ring c-waterHiS" fill="none" stroke-width=".8" cx="1012" cy="430" rx="5" ry="1.4"/></g>`;
  const aspens = [[452, 372], [466, 364], [478, 380], [492, 358], [506, 372], [520, 352], [534, 366], [470, 388], [512, 390]].map(([x, y]) => aspen(x, y, 22 + (y - 350) * 0.3)).join('');
  return `<svg class="main" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMinYMax meet" role="img" aria-label="The valley map">
<defs><radialGradient id="glowG"><stop offset="0" stop-color="#ffd27a" stop-opacity=".5"/><stop offset=".45" stop-color="#ffc061" stop-opacity=".16"/><stop offset="1" stop-color="#ffc061" stop-opacity="0"/></radialGradient></defs>
<g class="sky-life">${birds}<g class="aurora"><path d="M820,40C980,10 1160,70 1360,30S1560,40 1600,30V110C1500,120 1380,80 1240,110S960,90 820,120Z"/></g></g>
${summitMassif()}
<path class="c-hill" d="${band(P_HILL)}"/>
<g class="c-char snags">${snags}</g>
<g class="lv lv-aspens">${aspens}</g>
${bigPine()}
${tower()}
<path class="c-meadow" d="${band(P_MEADOW)}"/>
<path class="c-water" d="${LAKE}"/>
<path class="c-waterHiS shimmer" fill="none" stroke-width="1" stroke-linecap="round" stroke-dasharray="10 22" d="M904,422C960,414 1060,414 1150,424M930,436C990,440 1070,440 1130,434"/>
${fish}
<path class="c-waterS creek" fill="none" stroke-width="5" stroke-linecap="round" d="${smooth(CREEK_IN)}"/>
<path class="c-waterHiS flow" fill="none" stroke-width="1" stroke-dasharray="5 12" stroke-linecap="round" d="${smooth(CREEK_IN)}"/>
${spring()}
${milestones()}
${summitHut()}
<g class="slots">${slotG}</g>
<path class="c-trailS trail" fill="none" stroke-width="1.6" stroke-dasharray="3 5" stroke-linecap="round" d="${smooth(TRAIL)}"/>
<g class="lv lv-markers">${markers}</g>
${cabin()}
${dock()}
<path class="c-ground" d="${band(P_GROUND)}"/>
<path class="c-waterS creek" fill="none" stroke-width="7" stroke-linecap="round" d="${smooth(CREEK_OUT)}"/>
<path class="c-waterHiS flow" fill="none" stroke-width="1.2" stroke-dasharray="6 13" stroke-linecap="round" d="${smooth(CREEK_OUT)}"/>
${bridge()}
${hollow(R)}
<g class="lv lv-meadow">${flowers}</g>
<path class="c-grassS" fill="none" stroke-width="1" stroke-linecap="round" d="${grass}"/>
<g class="lv lv-lanterns">${lanterns}</g>
<g class="tracks"></g>
${covers()}
<g class="animals">${animals()}</g>
<g class="runner"></g>
<path class="c-fg" d="${pine(6, 506, 150, 44)}"/>
<path class="c-fg" d="${pine(1594, 506, 160, 46)}"/>
</svg>`;
}
