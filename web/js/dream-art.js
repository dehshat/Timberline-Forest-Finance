// The spirits share a 100-unit campsite scale. Separate silhouettes,
// palettes and face markings keep the six friends legible in the songbook.
import { rng } from './util.js';
import { partner } from './partner-art.js';
import { look } from './companion.js';

let serial = 0;
const twice = part => part + `<g transform="translate(100 0) scale(-1 1)">${part}</g>`;
const at = (x,y,s,content,angle=0) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">${content}</g>`;
const row = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
const sparkle = '<path d="M0-7Q.9-.9 6 0Q.9.9 0 7Q-.9.9-6 0Q-.9-.9 0-7" fill="#fff3b0"/>';
const star = '<path d="M0-15Q2-16 6-7L15-5Q17-4 10 4Q14 19 0 11Q-14 19-10 4Q-17-4-15-5L-6-7Q-2-16 0-15" fill="#ffda6b" stroke="#d78738" stroke-width="1.4"/><path d="M-7-3L-3-4L0-10" fill="none" stroke="#fff6bf" stroke-width="2.2" stroke-linecap="round"/>';
const flower = row(6,i=>at(0,0,1,'<ellipse cy="-9" rx="6" ry="7" fill="#fff6df" stroke="#ec9863" stroke-width=".9"/>',i*60))+'<circle r="6" fill="#ffb641"/><circle r="2" cx="-2" cy="-2" fill="#fff3ae"/>';
const leaf = '<path d="M-9 11Q-22-12 13-15Q18 16-9 11" fill="#a6ec8c" stroke="#397e68" stroke-width="1.5"/><path fill="#5fbc83" d="M-8 10Q8-1 12-13Q15 15-8 10"/><path d="M-14 16L7-7M-4 5L-6-4M-4 5L5 4" stroke="#366f60" stroke-width="2.4" stroke-linecap="round" fill="none"/>';
const moon = '<path d="M3-15A15.5 15.5 0 1 0 15 7Q-5 9 3-15Z" fill="#ffdd97" stroke="#e89749" stroke-width="1.5"/>'+at(10,-7,.85,sparkle);
const berry = '<path d="M0-3Q-15-12-15 2Q-14 14 0 16Q14 14 15 2Q15-12 0-3" fill="#f77583" stroke="#a3385e" stroke-width="1.6"/><ellipse cx="-7" cy="1" rx="3.6" ry="2.5" fill="#ffced4"/><path d="M0-3Q-10-5-10-14Q-2-14 0-7Q5-16 14-15Q12-3 0-3" fill="#97de81" stroke="#458762" stroke-width="1.3"/>';
const acorn = '<path d="M-12-3Q-13 10 0 16Q13 10 12-3" fill="#ffb672" stroke="#a65c44" stroke-width="1.5"/><path d="M-7 1L-5 6" stroke="#fff3da" stroke-width="3" stroke-linecap="round"/><path d="M0-9Q-1-15 5-16M-15-1Q-15-12 0-11Q15-11 15-1Z" stroke-linejoin="round" fill="#b56849" stroke="#783f46" stroke-width="2"/><path d="M-9-5Q-7-8 0-8" stroke="#f5b178" fill="none" stroke-width="2"/>';
const tokens = [star,flower,acorn,moon,leaf,berry];
export const symbol = i => `<svg viewBox="-21 -21 42 42" aria-hidden="true">${tokens[i]}</svg>`;

const palettes = [
  ['#f0ffd5','#9ce7ba','#53b597','#285758','#ffaf98'],
  ['#fffdf6','#ffe9bf','#efa476','#784558','#ffb6a1'],
  ['#fff1d9','#ffb5ac','#f37592','#903d60','#fa6b84'],
  ['#ffe9b7','#ffb964','#da7344','#773e35','#f79b80'],
  ['#eadcff','#bb9dea','#8059b7','#462d61','#f593b7'],
  ['#ffffff','#daefff','#86aedf','#345079','#8edada'],
];

function profile(i, paint, ink, pink) {
  const outline=`stroke="${ink}" stroke-width="1.55" stroke-linejoin="round"`;
  const fur=`fill="${paint}" ${outline}`;
  switch(i) {
    case 0: return twice(`<g class="bunnyEar"><path ${fur} d="M24 43C16 37 5 2 21 3Q38 2 40 39Z"/>
      <path fill="${pink}" d="M26 34Q14 8 22 9Q29 8 34 32Z"/><path stroke="white" stroke-width="2" d="M21 12L21 17" stroke-linecap="round"/></g>`);
    case 1: return twice(`<path ${fur} d="M29 29C2 15-5 45 14 44L32 39"/><path fill="${pink}" d="M25 32Q4 27 8 40Q17 42 25 32"/>
      <path fill="#bb6b48" ${outline} d="M26 37Q9 26 20 16Q30 8 39 24Z"/><path d="M19 26Q12 22 23 17Q35 15 28 24" fill="none" stroke="#ffd58a" stroke-width="4" stroke-linecap="round"/>`);
    case 2: return twice(`<g class="frills" ${outline} fill="${pink}"><path d="M22 47Q0 32 8 22Q18 19 27 42Q7 38 1 46Q-3 57 20 54Q0 59 7 68Q20 72 28 52Z"/>
      <path d="M19 44L12 29M19 49L6 48M20 54L11 63" fill="none" stroke="#ffbac2" stroke-width="2.5" stroke-linecap="round"/></g>`);
    case 3: return twice(`<circle cx="22" cy="27" r="15" ${fur}/><circle cx="22" cy="27" r="9" fill="#aa5741"/><circle cx="22" cy="29" r="7" fill="#ffb590"/>`);
    case 4: return twice(`<path ${fur} d="M17 44Q6 26 12 9Q31 9 43 36"/><path fill="${pink}" d="M20 37Q13 29 15 15Q27 19 34 31Z"/>
      <path fill="#9571da" ${outline} d="M35 64Q12 46 1 60Q11 61 7 73Q16 70 18 83Q21 78 35 79Z"/><path d="M11 62L26 72" stroke="#d4c0ff" stroke-width="2"/>`);
    case 5: return twice(`<path ${fur} d="M17 42Q7 31 12 14Q17 22 43 24"/><path fill="${pink}" d="M17 23Q22 26 36 27L19 35Z"/>`);
  }
}

function face(i, ink) {
  const eye = x => at(x,53,1,`<g class="dreamEye"><ellipse rx="6.55" ry="7.7" fill="#fff4df" cy=".55"/>
    <ellipse rx="6.25" ry="7.2" fill="#261d32"/><path fill="#9a5b51" d="M-5 2Q0 7 5 2Q3 10-4 5Z"/>
    <ellipse cx="-2" cy="-3.15" rx="2.4" ry="2.2" fill="white"/><circle cx="2.7" cy="1.4" r="1.15" fill="white"/></g>
    <path class="dLash" display="none" d="M-5 1Q0 6 5 1" fill="none" stroke="#482c3d" stroke-linecap="round" stroke-width="2.6"/>`);
  const mask = [
    `<path d="M15 53Q24 44 40 55Q50 59 60 55Q76 44 85 53Q87 72 50 73Q13 72 15 53" fill="#fff9e8"/>`,
    `<ellipse cx="50" cy="53" rx="29" ry="19" fill="#ffd7aa"/>`,
    twice('<circle cx="24" cy="43" r="2" fill="#fff7db"/><circle cx="29" cy="40" r="1.5" fill="#fff7db"/>'),
    `<ellipse cx="50" cy="61" rx="13.5" ry="10" fill="#fff1cf"/>`,
    `<path d="M17 55Q17 31 39 40L50 49L61 40Q83 31 83 55Q80 72 50 73Q20 72 17 55" fill="#ecdafe"/>`,
    twice('<ellipse cx="34" cy="52" rx="18" ry="19" fill="#fffef5"/><path fill="#b7d9f4" d="M21 36Q28 29 45 43Q31 37 21 36"/>'),
  ][i];
  const nose = i===5 ? '<path d="M44 56Q50 52 56 56L50 63Z" fill="#ffae4b" stroke="#be6642"/>' :
    i===2 ? '<path d="M44 57Q49 63 56 57" fill="none" stroke="#692640" stroke-width="1.8" stroke-linecap="round"/><circle fill="#a5515a" cx="48" cy="54" r=".78"/><circle fill="#a5515a" cx="52" cy="54" r=".78"/>' :
    `<path d="M46 56Q50 54 54 56Q51 62 46 56" fill="${ink}"/>
    <path d="M50 58V60Q47 64 44.5 60M50 60Q53 64 55.5 60" fill="none" stroke="#552736" stroke-width="1.4" stroke-linecap="round"/>
    ${i===4?'<path fill="white" d="M45 62l2 3 1-3M52 62l1 3 2-3" stroke="#522736" stroke-width=".6"/>':''}`;
  return mask+twice(`<ellipse cx="24" cy="60" rx="6.5" ry="3.6" fill="#ff8c8c" opacity=".85"/>
    <path d="M22 59l-1 2m4-2-1 2" stroke="#ffe4d6" stroke-linecap="round"/>`)+eye(33)+eye(67)+nose;
}

export function spirit(i, choice = null) {
  const [light,mid,dark,ink,pink] = palettes[i];
  const id = 'wisp' + ++serial, paint='url(#'+id+')';
  const wool = row(10,k => {
    const a=k*Math.PI/5;
    return `<circle cx="${(50+29*Math.cos(a)).toFixed(2)}" cy="${(47+22*Math.sin(a)).toFixed(2)}" r="12"/>`;
  });
  const head = i===1 ? `<g fill="#fff6da" stroke="${ink}" stroke-width="3">${wool}</g><g fill="#fff6da">${wool}<ellipse cx="50" cy="47" rx="32" ry="23"/></g>` :
    `<path fill="${paint}" stroke="${ink}" stroke-width="1.7" d="M50 21C77 21 85 35 87 53Q90 76 50 75Q10 76 13 53C15 35 23 21 50 21Z"/>`;
  const tuft=[
    at(51,24,.63,leaf,10)+at(42,21,.43,leaf,-75),
    '<path d="M33 37Q26 26 41 23Q41 12 56 20Q68 17 69 32Q63 41 54 34Q46 42 33 37" fill="#fffdf6" stroke="#dc9959"/>',
    '<path d="M36 32Q44 23 57 28" fill="none" stroke="#fff6da" stroke-width="4" stroke-linecap="round"/>',
    '<path d="M37 26Q38 15 48 22Q57 12 63 23Q51 25 47 32" fill="#ffdf9a"/>',
    at(50,31,.49,moon,10),
    twice('<path d="M32 27L38 28L41 34Z" fill="#86aedf"/>') + '<path d="M46 25H54L50 32Z" fill="#86aedf"/>',
  ][i];
  return `<g class="dreamPet pet${i}" stroke-linejoin="round">
    <defs><radialGradient id="${id}" cx=".42" cy=".16" r=".88"><stop stop-color="${light}"/><stop offset=".53" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>
    ${profile(i,paint,ink,pink)}
    <ellipse cx="50" cy="73" rx="26" ry="21" fill="${paint}" stroke="${ink}" stroke-width="1.55"/>
    <ellipse cx="50" cy="81" rx="17" ry="12" fill="#fff8e0"/>
    ${twice(`<g transform="rotate(-20 32 86)"><ellipse cx="32" cy="87" rx="8" ry="7.8" fill="${i===5?'#ffbf65':mid}" stroke="${ink}" stroke-width="1.4"/><ellipse cx="32" cy="87" rx="4.5" ry="3" fill="${pink}"/></g>`)}
    <g transform="rotate(${[3,-4,-2,4,-4,4][i]} 50 52)">${head}${tuft}${face(i,ink)}</g>
    ${twice(`<ellipse cx="35" cy="77" rx="8.6" ry="6.7" transform="rotate(30 35 77)" fill="${light}" stroke="${ink}" stroke-width="1.3"/>`)}
    ${choice===null ? '' : at(50,79,.53,choice===0 ? flower : star)}
  </g>`;
}

export const miniature = (i,choice) => `<svg aria-hidden="true" viewBox="0 0 100 100">${spirit(i,choice)}</svg>`;

export function egg(cracks=0) {
  const id = 'shell'+ ++serial;
  return `<g class="dreamEgg">
    <defs><radialGradient id="${id}" cx=".38" cy=".22" r=".82"><stop stop-color="#fffcee"/><stop offset=".45" stop-color="#ffe2ac"/><stop offset=".83" stop-color="#ffac93"/><stop offset="1" stop-color="#d3759a"/></radialGradient></defs>
    <path d="M50 5C31 5 12 42 15 65C18 103 82 103 85 65C88 42 69 5 50 5" fill="url(#${id})" stroke="#fff1bf" stroke-width="2"/>
    <path d="M18 66Q49 83 82 66Q80 88 50 90Q21 87 18 66" fill="#d57bab"/>
    <path d="M17 65Q27 74 34 68Q42 81 51 71Q62 81 69 66Q76 74 83 64" fill="none" stroke="#fff1bc" stroke-width="3"/>
    <path d="M29 35Q31 27 40 20" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>
    ${at(49,50,1.12,moon,-18)}${at(67,28,.8,sparkle)}${at(27,58,.7,sparkle)}
    ${cracks ? '<path d="M52 6L47 15L56 21L51 30" fill="none" stroke="#a25473" stroke-width="2.5"/>' : ''}
    ${cracks>1 ? '<path d="M16 52L24 46L29 50L36 44M84 56L73 49L68 58L60 55" fill="none" stroke="#a25473" stroke-width="2.4"/>' : ''}
  </g>`;
}

const mushroom = `<path d="M-4 0Q-6-7-2-15L3-16L6 0Z" fill="#ffe9b9" stroke="#c18ca3"/>
  <path d="M-15-12Q-12-27 0-26Q12-27 16-12Q4-8-15-12" fill="#f67785" stroke="#ffd29d"/>
  <ellipse cx="-4" cy="-21" rx="4" ry="2.6" fill="#ffefdc"/><circle cx="7" cy="-17" r="2.5" fill="#fff8d6"/>`;
const fir = '<path d="M0-85L-12-51L-5-54L-19-28L-8-32L-25-3L-2-11V4H2V-11L25-3L9-32L19-28L5-54L12-51Z"/>';
function grove() {
  const r=rng(27);
  const trees = row(18,i=>at(i*25,143,.32+r()*.55,fir));
  const dust = row(37,()=>at(r()*400,r()*122,.18+r()*.33,sparkle));
  const bank = row(23,i=>at(i*19,199+r()*24,.22+r()*.43,leaf,r()*100-88));
  return `<defs>
    <linearGradient id="hollowSky" x2="0" y2="1"><stop stop-color="#171838"/><stop offset=".43" stop-color="#6a609e"/><stop offset=".64" stop-color="#f19b9f"/><stop offset="1" stop-color="#1c3a61"/></linearGradient>
    <radialGradient id="hollowGlow"><stop stop-color="#ffda87" stop-opacity=".95"/><stop offset="1" stop-color="#ffb96b" stop-opacity="0"/></radialGradient>
    <linearGradient id="hollowBank" x2="0" y2="1"><stop stop-color="#4c9b81"/><stop offset="1" stop-color="#0c293e"/></linearGradient>
  </defs>
  <path d="M0 0H400V212H0Z" fill="url(#hollowSky)"/>
  <circle cx="197" cy="78" r="111" fill="url(#hollowGlow)" opacity=".46"/>
  <path d="M-5 94Q53 103 84 76T195 108L257 70L284 89L346 43L400 72V155H0" fill="#544580"/>
  <g fill="#393968">${trees}</g>
  <path d="M0 127H400V180H0" fill="#7785b9"/>
  <path d="M6 130H280m5 0h45m-250 7h37m119 2h67m-58 5h31" stroke="#f9bca0" stroke-width="2" opacity=".8"/>
  <g fill="#212746">${at(3,146,1.9,fir)}${at(38,146,1.4,fir)}${at(80,146,.9,fir)}${at(336,155,1.2,fir)}${at(385,150,1.96,fir)}</g>
  ${at(299,48,1.15,moon,4)}
  <g class="dDust">${dust}</g>
  <path fill="url(#hollowBank)" d="M0 134Q105 170 197 149T400 136V212H0"/>
  <path fill="#142d40" d="M0 168Q97 211 199 200T400 158V218H0"/>
  <g opacity=".7">${bank}</g>
  ${at(20,182,.88,mushroom,-11)}${at(34,185,.57,mushroom,17)}
  ${at(343,177,1.28,mushroom,7)}${at(365,183,.8,mushroom,-3)}
  ${at(316,187,.43,flower)}${at(102,191,.44,flower)}${at(116,188,.29,flower)}
  <circle cx="200" cy="128" r="113" fill="url(#hollowGlow)"/>
  <g class="dMotes">${row(22,()=>at(20+r()*355,66+r()*130,.3+r()*.62,sparkle))}</g>
  <ellipse cx="201" cy="181" rx="89" ry="15" fill="#0c1b35" opacity=".5"/>
  <ellipse cx="201" cy="171" rx="83" ry="18" fill="#ad694c" stroke="#e3985f" stroke-width="3"/>
  ${row(11,i=>at(128+i*14,176+8*Math.sin(i*.31),.8,leaf,(i-5)*13-44))}
  <ellipse cx="201" cy="171" rx="70" ry="12" fill="#3b4b49"/>`;
}

const background = grove();
export function dreamScene(t, id=null, choice=null, cracks=0, encore=false) {
  const reveal = id !== null;
  const main = reveal ? spirit(id,choice) : encore ? at(50,51,2.6,star) : egg(cracks);
  return `<svg viewBox="0 0 400 212" aria-hidden="true" class="hollowScene">
    ${background}
    ${at(40,96,.87,partner(t.id,look(t)))}
    ${at(118,22,1.64,`<g class="dLead">${main}</g>`)}
    ${at(121,178,.7,flower)}${at(278,182,.6,flower)}
    ${at(289,182,.35,flower)}${at(133,184,.38,flower)}
  </svg>`;
}
