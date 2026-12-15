// Small foreground set for the companion. Landscape, body, and moving parts
// have separate pivots. Gradients are scoped to this open camp.
import { visitor } from './wishes.js';
import { littleFriend } from './wish-art.js';
import { rng } from './util.js';
import { spirit } from './dream-art.js';
import { partner } from './trail-art.js';
import { stage, look } from './companion.js';
import { fireflies } from './villages.js';
import { guardian } from './guardians.js';
import { pine } from './art.js';

const row = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
function scenery(star, hasVisitor) {
  const r = rng(222);
  const grove = (x, dx, y, height, count) => row(count, i => {
    const h = height * (.45 + r() * .55);
    return pine(x + dx * i, y + 4 * r(), h, h * .26);
  });
  const stars = row(42, () => `<circle cx="${(r() * 400).toFixed(1)}" cy="${(r() * 83).toFixed(1)}" r="${(.4 + r()).toFixed(1)}"/>`);
  const pineEdge = [-6, 21, 51, 352, 387, 412].map((x,i) => {
    const h = [222, 157, 101, 103, 149, 240][i];
    return pine(x, 168, h, h * .25);
  }).join('');
  return `<defs>
    <linearGradient id="campSky" x2="0" y2="1">
      <stop stop-color="${star ? '#121833' : '#243151'}"/><stop offset=".39" stop-color="${star ? '#385884' : '#b4697b'}"/>
      <stop offset=".64" stop-color="${star ? '#6cdcbb' : '#ffba72'}"/></linearGradient>
    <radialGradient id="campFlare"><stop stop-color="#ffa756" stop-opacity=".69"/><stop offset="1" stop-color="#f69b51" stop-opacity="0"/></radialGradient>
    <linearGradient id="campAurora" x2="0" y2="1"><stop stop-color="#90ffe7" stop-opacity="0"/><stop offset=".85" stop-color="#76ffde" stop-opacity=".7"/><stop offset="1" stop-color="#b3b4ff" stop-opacity=".28"/></linearGradient>
  </defs>
  <path fill="url(#campSky)" d="M0 0H400V230H0Z"/>
  <g fill="#fff5c9" opacity=".86">${stars}</g>
  ${star ? '<path class="campAurora" fill="url(#campAurora)" d="M-32 -30H444V26C323 137 339 1 190 80C98 139 116 22 -32 56Z"/>' : ''}
  <path fill="#ffefc3" d="M304 23A19 19 0 1 0 325 48A20 20 0 0 1 304 23"/>
  <path fill="#695577" d="M0 95L42 59L74 76L124 36L182 91L211 63L249 84L276 54L352 98L377 79L400 95V147H0Z"/>
  <path fill="#ffceb2" d="M99 56L124 36L153 64L135 54L140 65L121 49L113 56L114 48ZM259 73L276 54L303 70L277 62L279 69L273 64Z"/>
  <path fill="#394466" d="M0 58L89 99L145 76L244 114L331 78L400 49V154H0Z"/>
  <path fill="#253a50" d="${grove(0, 6, 123, 30, 68)}M0 123H400V147H0Z"/>
  <path fill="#599395" d="M0 128H400V159H0Z"/>
  <path fill="none" stroke="#fbdbad" opacity=".7" stroke-width="1.2" d="M275 131h22m6 0h19m-48 5h34m-22 4h45m-231-6h25m-58 5h45"/>
  <path fill="#18353c" d="${grove(-1, 9, 153, 89, 14)}${grove(287, 10, 155, 85, 13)}M0 124L121 146L241 152L384 142V200H0Z"/>
  <path fill="#102931" d="${pineEdge}M0 145Q106 168 232 155T400 146V230H0Z"/>
  <path fill="#29413a" d="M-5 195Q100 159 191 163T408 176V230H-5Z"/>
  <path fill="#715344" d="M45 197L119 172L223 166L346 187L387 209L254 218L131 215Z"/>
  <path fill="#a86a41" d="M10 170L64 107L106 120L145 171Z"/>
  <path fill="#df954f" d="M10 170L64 107L105 172Z"/>
  <path fill="#8b4932" d="M26 168L64 107L87 169Z"/>
  <path fill="#ffc96e" d="M42 167L64 107L75 168Z"/>
  <path stroke="#513735" fill="none" stroke-width="2" d="M103 171L59 101M2 176L69 101M63 106L106 119L148 175"/>
  <path fill="#141f26" d="M0 159L47 171L103 166L61 176L0 190ZM400 165L379 168L329 166L400 188Z"/>
  <ellipse fill="#321f23" opacity=".6" cx="194" cy="194" rx="75" ry="10"/>
  <g transform="${hasVisitor?'translate(149 57) scale(.69)':''}">
  <ellipse fill="#392127" cx="310" cy="190" rx="38" ry="7"/>
  <circle cx="308" cy="168" r="87" fill="url(#campFlare)"/>
  <g stroke-linecap="round"><path stroke="#3d262a" stroke-width="9" d="M287 181L333 190M330 178L290 192"/><path stroke="#98634a" stroke-width="3" d="M287 181L302 184M330 177L290 190"/></g>
  <g class="campFire"><path fill="#fb622f" d="M295 182Q283 174 296 149L301 160Q313 149 306 132Q322 142 318 165L325 154Q337 176 318 184Z"/>
  <path fill="#ffc145" d="M299 181Q292 173 301 161L303 171L315 148L314 172L322 164Q322 186 299 181Z"/>
  <path fill="#fff6ac" d="M305 183Q301 176 311 166L315 180L311 183Z"/></g>
  <g fill="#ffd779">${row(7, i => `<circle class="campEmber" style="animation-delay:-${i * .29}s" cx="${298 + r()*25}" cy="148" r="1.5"/>`)}</g>
  </g>
  <path fill="#172e2e" d="M0 202Q60 193 127 218Q290 233 400 193V230H0Z"/>
  <path fill="#10272c" d="M0 186L32 206L43 180L44 205L63 193L54 211L111 219L156 230H0ZM400 180L371 211L364 193L357 213L333 201L340 215L254 230H400Z"/>
  <g fill="#ffd277">${row(20, () => `<circle cx="${r()*395}" cy="${199+r()*29}" r="${r()*1.8}"/>`)}</g>`;
}

const snacks = {
  marten: '<circle fill="#c94146" r="8"/><path fill="#77c577" d="M0 -6Q1 -17 12 -13Q9 -6 0 -6Z"/><circle fill="#ffb587" r="2.5" cx="-3" cy="-2"/>',
  pika: '<path fill="#96dd6e" d="M-2 8Q-19 5 -10 -3Q-3 -6 -3 -1Q-12 -16 3 -13Q8 -10 2 -3Q14 -10 13 1Q10 10 1 5L5 14H2Z"/>',
  kingfisher: '<path fill="#95e3f1" d="M-15 0Q-9 -12 6 -3L13 -8V8L6 3Q-9 12 -15 0Z"/><circle cx="-8" cy="-1" r="1.8"/>',
};

export function campsite(t, appearance = look(t), gift = null) {
  const n = stage(t);
  const buddy=visitor(t.friend.leaves);
  const guest = t.dream?.friends.find(e => e.id === t.dream.active);
  return `<svg class="campScene" viewBox="0 0 400 230" aria-hidden="true">
    ${scenery(n === 5, buddy!==null)}
    ${t.sky?.active != null ? `<g transform="translate(65 50) scale(.285)"><g class="mythFloat">${guardian(t.sky.active)}</g></g>` : ''}
    ${fireflies(t) ? `<g class="campFireflies">${row(16, i => `<g transform="translate(${20+i*23} ${58+(i*43)%113})">
      <g class="townSpark" style="animation-delay:-${i*.73}s"><circle r="6" fill="#fff49c" opacity=".28"/><circle r="2" fill="#fcff9c"/></g></g>`)}</g>` : ''}
    ${guest ? `<g class="campGuest" transform="translate(30 104) scale(.69)"><ellipse cx="50" cy="94" rx="41" ry="5" fill="#25182888"/>${spirit(guest.id, guest.choice)}</g>` : ''}
    ${buddy!==null?`<g class="treeGuest" transform="translate(268 124) scale(.76)"><ellipse fill="#321f2388" cx="50" cy="94" rx="38" ry="6"/>${littleFriend(buddy)}</g>`:''}
    <g transform="translate(108 26) scale(1.8)"><g class="campActor">${partner(t.id, appearance, gift)}</g></g>
    <g class="campEffect">
      <g class="petMark" transform="translate(253 64)"><path fill="#ff797a" stroke="#ffd9b8" stroke-width="2" d="M0 12L-10 2C-20 -8 -5 -16 0 -7C6 -16 20 -8 10 2Z"/></g>
      <g class="snack" transform="translate(194 128)">${snacks[t.id]}</g>
      <g class="toy" transform="translate(302 102)"><circle r="14" fill="#8adccf"/><path fill="#f98462" d="M-14 0A14 14 0 0 1 14 0Z"/><path d="M-14 0H14" stroke="#fff3c7" stroke-width="5"/><circle r="4.6" fill="#ffd46d" stroke="#885253"/></g>
      <g class="sleep" fill="#fff5cf" font-size="18" font-weight="700"><text x="250" y="81">z</text><text x="263" y="63">Z</text></g>
    </g>
    <g class="radiance" fill="#ffec99">${row(14, i => `<g transform="rotate(${i * 360/14} 194 123)"><path d="M194 13l3 10 6 3-6 3-3 10-3-10-6-3 6-3Z"/></g>`)}</g>
  </svg>`;
}
