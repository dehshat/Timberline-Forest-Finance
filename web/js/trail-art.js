// Original 96-unit field portraits. The same figures stand on the ridge.
import { partner } from './partner-art.js';
export { partner };
import { STARTERS } from './ai/trail.js';

const eyes = (x, y) => [x, 96 - x].map(cx => `<g class="campEye"><ellipse cx="${cx}" cy="${y}" rx="3.7" ry="4.8" fill="#191922"/><circle cx="${cx - 1}" cy="${y - 2}" r="1.45" fill="#fff"/></g><path class="campLid" display="none" fill="none" stroke="#261829" stroke-linecap="round" stroke-width="2.3" d="M${cx - 4} ${y}q4 4 8 0"/>`).join('');
const snout = `<path fill="#fff0cd" d="M29 54Q32 43 48 48Q64 43 67 54Q66 65 48 66Q30 65 29 54"/>
<path fill="#342326" d="M42 50Q48 48 54 50Q53 55 48 56Q43 55 42 50"/>
<path fill="none" stroke="#62352b" stroke-width="1.4" stroke-linecap="round" d="M48 55v2q-3 4-6 1m6-1q3 4 6 1"/>`;
const scarf = color => `<path fill="${color}" d="M57 64Q69 65 82 58L78 66L84 70Q69 73 57 69ZM25 58Q47 68 71 58L68 68L45 75L27 67Z"/><path fill="#fff" opacity=".32" d="M33 63L47 66L62 63L45 70Z"/><circle cx="56" cy="69" r="4" fill="#ffdd88"/>`;
const bird = (crown = '') => `<path stroke="#eb7737" stroke-width="4" stroke-linecap="round" d="M38 80L36 89H29M58 80L60 89H67"/>
<path fill="#214e73" d="M22 53L7 80L26 74Q48 95 71 74L85 78L74 51Z"/>
<ellipse cx="48" cy="61" rx="25" ry="24" fill="#ed8a3b"/>
<path fill="#ffdf9f" d="M32 57Q48 76 64 57L60 76L48 81L36 76Z"/>
<g class="campHead"><path fill="#288eae" d="M18 47Q12 36 19 23L6 20L27 14L15 8L49 12Q82 13 81 43L76 55Q48 73 18 47Z"/>
<path fill="#6dd6db" d="M17 17L42 15L35 10L58 14L72 25L49 21L31 28Z"/>
<path fill="#193958" d="M16 31Q31 27 49 37Q68 24 80 33L78 45L62 51L48 47L30 51L18 44Z"/>
<path fill="#fff1cf" d="M17 43L34 49L48 44L61 49L79 43Q75 63 48 65Q21 63 17 43"/>
${eyes(32,38)}<path fill="#feac44" d="M37 44L48 40L59 44L48 59Z"/><path fill="#994729" d="M37 44L48 47L59 44L48 59Z"/>${crown}</g>${scarf('#bd4736')}<g class="reedWing"><path fill="#236488" d="M23 56Q9 66 12 83Q24 81 30 67Z"/><path fill="#5bd2dc" d="M19 68L16 78L24 70Z"/></g>`;
const cloth = ['#769fa5','#86a952','#cf6544','#a68abf','#ecad4a','#2d948a'];

function visitor(id) {
  if (id === 'puffin') return bird().replace('#288eae','#354052').replace('#6dd6db','#56617b').replace('#ed8a3b','#e9dac6');
  const color = { lynx:'#c28a44', badger:'#535162', raccoon:'#83828b', dormouse:'#b96a49', boar:'#85554b' }[id];
  const marks = {
    lynx: '<path fill="#332a29" d="M21 24L12 3L29 20ZM75 24L84 3L67 20Z"/><path fill="#67462e" d="M36 23L42 35L43 20L48 33L54 20L55 35L61 23Z"/>',
    badger: '<path fill="#fff2dc" d="M41 18L55 18L51 46L65 57H31L45 46Z"/>',
    raccoon: '<path fill="#34313e" d="M15 34L48 39L81 34L65 56L48 48L31 56Z"/>',
    dormouse: '<path stroke="#fff3ca" stroke-width="2" d="M29 52L6 48M29 55L5 57M67 52L90 48M67 55L91 57"/>',
    boar: '<path fill="#ffe5c9" d="M29 60Q20 54 23 46L37 58M67 60Q76 54 73 46L59 58"/>',
  };
  return `<g fill="${color}"><ellipse cx="48" cy="69" rx="28" ry="21"/><path d="M18 40L13 12L36 23H60L83 12L78 40Z"/><ellipse cx="48" cy="43" rx="34" ry="26"/></g>
  ${marks[id]}${eyes(32,43)}${snout}${id === 'boar' ? '<ellipse cx="48" cy="54" rx="12" ry="8" fill="#d79482"/><path stroke="#623936" stroke-width="3" d="M44 51v6m8-6v6"/>' : ''}${scarf('#42767a')}`;
}

export function hiker(style = 4) {
  const skin = ['#ba7756','#e3a677','#985739','#eca77d','#ca8661','#a46852'][style];
  return `<path fill="#1c2026" d="M36 65H60L63 90H50L48 74L46 90H33Z"/>
  <rect x="22" y="44" width="24" height="27" rx="6" fill="#643d32"/>
  <path fill="${cloth[style]}" d="M38 37H58L69 57L63 61L59 54L62 70H33L36 54L30 61L25 57Z"/>
  <path stroke="#67402a" stroke-width="3" d="M38 40L57 65"/>
  <rect x="48" y="57" width="15" height="11" rx="2" fill="#935937"/>
  <circle cx="48" cy="29" r="15" fill="${skin}"/>
  <path fill="#302329" d="M33 35L30 21L55 16L67 25L64 36L59 29L49 25L39 29L36 37Z"/>
  <path fill="${cloth[style]}" d="M28 24L34 20Q34 7 48 8Q62 7 62 20L71 24Q46 28 28 24Z"/>
  <path fill="#2b3437" d="M34 16L62 16L63 21H33Z"/><path fill="#f4de8b" d="M54 15h5v5h-5z"/>
  <path stroke="#291c22" stroke-width="2.5" stroke-linecap="round" d="M43 31v2m11-2v2"/>
  <path fill="#c6402e" d="M33 39Q48 44 63 39L60 46L40 49L35 57L33 51L26 53L36 45Z"/>
  <path stroke="#633e2c" stroke-width="2" d="M68 41L65 87"/>
  <circle cx="68" cy="44" r="11" fill="url(#glowG)"/><rect x="66" y="40" width="5" height="7" fill="#ffdc82"/>`;
}

export const figure = p => p.animal ? visitor(p.animal) : hiker(p.style);
// Layers share a 96-unit view box across camp, map, home and the trail journal.
export function portrait(id, p = null, n = 1) {
  return `<svg class="trailPortrait" viewBox="0 0 96 96" aria-hidden="true">
  <circle cx="48" cy="48" r="46" fill="${p ? '#e3b779' : STARTERS[id].color}" opacity=".18"/>
  <path fill="#ffe2a0" d="M11 40L13 45L17 47L13 49L11 54L9 49L5 47L9 45ZM80 6L81 10L85 11L81 12L80 16L79 12L75 11L79 10Z"/>
  ${p ? figure(p) : partner(id, n)}</svg>`;
}
