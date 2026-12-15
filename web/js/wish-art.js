import { partner } from './partner-art.js';
import { look } from './companion.js';
import { visitor } from './wishes.js';

let counter=0;
const at=(x,y,s,p)=>`<g transform="translate(${x} ${y}) scale(${s})">${p}</g>`;
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const palette=['#ffbd62','#9fea96','#88ddfd'];
const flower=`<g fill="#ffe7a9">${repeat(5,i=>`<ellipse cy="-4" ry="4" rx="2.7" transform="rotate(${72*i})"/>`)}<circle r="3" fill="#e09350"/></g>`;
const sparkle='<path fill="#ffedaa" d="M0-6 Q1-1 5 0 Q1 1 0 6 Q-1 1-5 0 Q-1-1 0-6"/>';

// Three visitors share a small seated body. Their profiles, ears and faces
// remain distinct at the 56-pixel camp size.
export function littleFriend(id) {
  const [coat,light,edge,inner,scarf]=[
    ['#c18b7d','#ffdcad','#855567','#ffab9f','#ffc24c'],
    ['#ffecd7','#fffced','#ad7985','#ffa5a5','#60bd94'],
    ['#7673a1','#c0b5db','#4e456c','#e6a4be','#5fc4df'],
  ][id];
  const ear=id===1 ?
    `<path fill="${coat}" stroke="${edge}" stroke-width="2" d="M22 39C-7-6 33-16 40 31Z"/><path fill="${inner}" d="M25 32C6-1 29 3 34 30Z"/>` :
    `<circle cx="${id===0?18:24}" cy="32" r="${id===0?17:14}" fill="${coat}" stroke="${edge}" stroke-width="2"/>
     <circle cx="${id===0?18:24}" cy="32" r="${id===0?12:9}" fill="${inner}"/>`;
  const both=part=>part+`<g transform="translate(100) scale(-1 1)">${part}</g>`;
  const eye=`<g class="budBlink"><ellipse cx="30" cy="52" rx="7.4" ry="9.6" fill="#30243f"/>
    <ellipse cx="30" cy="58" rx="4.6" ry="2.4" fill="#a87767"/>
    <circle cx="28" cy="48" r="3.1" fill="white"/><circle cx="33" cy="54" r="1.3" fill="white"/></g>`;
  return `<g class="wishPet petKind${id}">
    <ellipse cx="50" cy="94" rx="35" ry="5" fill="#19224266"/>
    ${id===0?'<path d="M29 88Q-2 96 6 74Q9 68 14 72" fill="none" stroke="#efa19d" stroke-width="4" stroke-linecap="round"/>':''}
    ${both(ear)}
    <ellipse cx="50" cy="76" rx="26" ry="20" fill="${coat}" stroke="${edge}" stroke-width="2"/>
    <ellipse cx="50" cy="80" rx="18" ry="14" fill="#fff2d8"/>
    ${both(`<ellipse cx="31" cy="88" rx="11" ry="9" fill="${light}" stroke="${edge}" stroke-width="1.6"/><ellipse cx="31" cy="89" rx="6" ry="4" fill="${inner}"/>
      <ellipse cx="33" cy="75" rx="9" ry="8" fill="${coat}" stroke="${edge}" stroke-width="1.5"/>`)}
    <path fill="${coat}" stroke="${edge}" stroke-width="2" d="M10 52C13 29 30 21 50 21S87 31 90 52Q96 75 50 75T10 52Z"/>
    <path fill="${light}" d="M13 55C18 62 34 42 50 50C67 42 82 62 87 55Q94 73 50 73T13 55Z"/>
    ${both(`<path fill="${light}" d="M28 39Q17 38 25 34Q36 34 28 39Z"/><ellipse cx="21" cy="61" rx="8" ry="4" fill="#ff8f8d" opacity=".86"/>${eye}`)}
    <ellipse cx="50" cy="61" rx="13" ry="9" fill="#fff6e0"/>
    <path d="M46 56Q50 54 54 56Q55 58 50 60Q45 58 46 56" fill="${id===0?'#bc5665':'#482d3f'}"/>
    <path d="M44 62Q47 66 50 60Q53 66 56 62" stroke="#4e3139" fill="none" stroke-width="1.8" stroke-linecap="round"/>
    ${id===0?both('<path d="M23 63L6 61M24 66L9 70" stroke="#fff4be" stroke-width="1.4"/>'):''}
    <path fill="${scarf}" stroke="${edge}" stroke-width="1.3" d="M29 73Q50 78 71 73Q67 82 50 83Q33 82 29 73"/>
    ${at(50,79,.89,flower)}${at(50,33,1.13,sparkle)}
    </g>`;
}

const spots=[[168,148,-23],[229,137,19],[133,107,-46],[267,99,45],[161,64,-21],[233,56,22],[197,28,0]];
function branch(i,k) {
  const [x,y,r]=spots[i];
  return `<path d="M200 197 Q${200+(x-200)*.12} ${y+27} ${x} ${y}" stroke="#79435a" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path d="M201 195 Q${202+(x-200)*.12} ${y+27} ${x} ${y}" stroke="#c77d60" stroke-width="4" stroke-linecap="round" fill="none"/>
    <g transform="translate(${x} ${y}) rotate(${r})"><g class="wishLeaf">
      <circle r="30" fill="${palette[k]}" opacity=".15"/>
      <path d="M0 22Q-28 13-17-7Q-14-15 0-23Q28-6 16 12Q12 19 0 22" fill="${palette[k]}" stroke="#37565e" stroke-width="1.6"/>
      <path d="M0 21Q-27 12-16-6Q-11-15 0-21Z" fill="#fffbea" opacity=".46"/>
      <path d="M0 21V-10M0 9L-10 1M0 5L9-2" stroke="#6d585488" fill="none" stroke-width="2" stroke-linecap="round"/>
    </g></g>`;
}

export function treeScene(t,leaves) {
  const n=leaves.length, id=visitor(leaves), uid='wishing'+ ++counter;
  const sky=['#664278','#323e74','#234667','#354479','#4c4587','#645493','#784689','#514087'][n];
  const pines=repeat(15,i=>at(i*30-12,175,.52+(i*7%9)*.08,'<path d="M-24 0L-13-26H-22L-9-45H-15L0-80L15-45H9L22-26H13L24 0Z" fill="#203853"/>'));
  const leavesArt=leaves.map((k,i)=>branch(i,k));
  return `<svg viewBox="0 0 400 236" class="wishScene" aria-hidden="true">
    <defs><linearGradient id="${uid}" x2="0" y2="1">
      <stop stop-color="${sky}"/><stop offset=".62" stop-color="#e79093"/><stop offset=".9" stop-color="#ffd78c"/>
    </linearGradient></defs><rect width="400" height="236" fill="url(#${uid})"/>
    <circle cx="300" cy="65" r="41" fill="#ffe4b443"/><circle cx="300" cy="65" r="27" fill="#fff2c1"/>
    ${repeat(20,i=>at((i*79+61)%400,(i*33+24)%100,.3+(i%5)*.15,sparkle))}
    <path fill="#705578" d="M0 120L88 60L164 134L258 85L326 125L400 46V200H0"/>
    <path fill="#f5b1aa" d="M53 84L88 60L109 80L90 72L79 78L80 72Z"/>
    <path fill="#364668" d="M0 77L94 135L223 101L295 144L400 93V199H0"/>
    ${pines}<path fill="#14334a" d="M0 131Q109 190 214 160T400 150V236H0"/>
    <path d="M0 194Q213 131 400 193V236H0Z" fill="#326361"/>
    <path d="M0 182Q130 212 216 188T400 191V236H0Z" fill="#21494c"/>
    <ellipse cx="200" cy="200" rx="57" ry="8" fill="#192e48"/>
    ${n?leavesArt.reverse().join(''):`<circle cx="203" cy="171" r="32" fill="#ffcc7655"/><circle cx="203" cy="171" r="23" fill="#ffe99355"/>
      <path d="M211 150C171 168 192 202 212 184Q223 175 211 150" fill="#ffdc70" stroke="#fff9ae" stroke-width="3"/>${at(201,166,1,sparkle)}`}
    ${n?'<path fill="#9f5b56" d="M174 201Q196 192 194 174H206Q204 190 226 201Q202 196 174 201"/>':''}
    ${at(27,91,1.26,partner(t.id,look(t)))}
    ${id!==null?at(266,95,1.17,littleFriend(id)):at(315,169,1.8,flower)}
    ${repeat(23,i=>at((i*101+55)%400,205+(i*43)%31,.38+(i%6)*.1,flower))}
    <g class="wishLights">${repeat(14,i=>at((i*37+22)%400,102+(i*13)%108,.38+(i%5)*.22,sparkle))}</g>
    </svg>`;
}
