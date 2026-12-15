import { littleFriend } from './wish-art.js';
import { partner } from './partner-art.js';
import { look } from './companion.js';
import { visitor } from './wishes.js';

const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const at=(x,y,s,p)=>`<g transform="translate(${x} ${y}) scale(${s})">${p}</g>`;
const pair=s=>s+`<g transform="translate(100) scale(-1 1)">${s}</g>`;
const star='<path fill="#fff2a3" d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7"/>';
const gem='<path fill="#ffdb71" stroke="#e89746" d="M0-9L3-3L10-2L5 3L6 10L0 7L-6 10L-5 3L-10-2L-3-3Z"/>';
const colors=[
  ['#d78e63','#ffe0b1','#814a48'],['#536188','#fff6dd','#313452'],
  ['#a3df77','#f9f7b7','#43836d'],['#ffacc5','#ffe0dc','#be5789'],
  ['#70baee','#daf7ff','#375b97'],['#73d6ad','#f8eeac','#347471']
];

export function sailor(id) {
  const [fur,cream,edge]=colors[id];
  const body=`fill="${fur}" stroke="${edge}" stroke-width="2"`;
  const flipper=`<ellipse ${body} cx="23" cy="77" rx="10" ry="18" transform="rotate(37 23 77)"/>`;
  const frill=`<path stroke="#c14873" stroke-width="9" stroke-linecap="round" d="M22 40L7 18M22 45L4 36M22 45L7 53"/>
    <path stroke="#ff7097" stroke-width="6" stroke-linecap="round" d="M22 40L7 18M22 45L4 36M22 45L7 53"/>`;
  const detail=[
    pair(`<circle ${body} cx="20" cy="30" r="12"/><circle cx="20" cy="30" r="7" fill="#9d554b"/>`),
    '<path fill="#435387" d="M47 22Q37 6 27 9Q42 4 49 12Q51 8 62 7L54 20Z"/>',
    pair(`<circle ${body} cx="29" cy="31" r="18"/>`),
    pair(frill),
    '<path fill="#8ee3ff" d="M50 26C48-3 24 1 29 12Q32 17 37 11Q44 15 50 26C52 10 72-2 73 10Q71 17 64 12Z"/>',
    `<ellipse cx="50" cy="70" rx="43" ry="24" fill="#358971" stroke="#b7f897" stroke-width="3"/>`,
  ][id];
  const eyesY=id===2?35:47;
  const eye=`<g transform="translate(31 ${eyesY})"><g class="budBlink">
    <ellipse rx="8.5" ry="10.5" fill="#241c39"/><ellipse cy="6" rx="5.4" ry="3" fill="#70506c"/>
    <circle cx="-2.7" cy="-4.5" r="3.7" fill="#fff"/><circle cx="4" cy="2" r="1.7" fill="#ffeed8"/></g>
    <ellipse fill="#ff8b91" opacity=".9" cx="-7" cy="12" rx="7" ry="3.5"/></g>`;
  const face=[
    `<ellipse fill="${cream}" cx="50" cy="59" rx="16" ry="10"/>
     <path fill="#512835" d="M43 53Q50 49 57 53Q50 64 43 53"/>${pair('<path d="M25 60L10 58M26 63L11 66" stroke="#fffad1" stroke-width="1.6"/>')}`,
    `<path fill="${cream}" d="M14 55Q16 19 50 36Q84 19 86 55Q84 74 50 72Q16 73 14 55"/>
     <path fill="#ffb33b" stroke="#ce663b" d="M40 55Q50 45 60 55Q50 68 40 55"/>`,
    '<path fill="#407951" d="M38 48Q50 53 62 48Q50 70 38 48"/><ellipse cx="50" cy="55" rx="6" ry="3" fill="#ff9797"/>',
    pair('<circle cx="40" cy="33" r="3" fill="#ffe5dc"/>'),
    `<path fill="${cream}" d="M10 60Q50 68 90 60Q79 78 50 76Q20 78 10 60"/>`,
    pair('<path fill="#43ac8b" d="M35 28L41 23L48 26L45 33L38 34Z"/>'),
  ][id];
  return `<g>
    <ellipse fill="#14244966" cx="50" cy="93" rx="39" ry="5"/>
    ${detail}${pair(flipper)}
    <ellipse ${body} cx="50" cy="75" rx="28" ry="20"/><ellipse fill="${cream}" cx="50" cy="80" rx="20" ry="14"/>
    ${pair(`<ellipse fill="${id===1?'#ffa83e':fur}" stroke="${edge}" stroke-width="1.7" cx="30" cy="89" rx="12" ry="7"/>`)}
    <path ${body} d="M10 49Q${id===1?'12 14':'10 20'} 50 ${id===1?13:20}Q90 18 90 49Q94 75 50 75T10 49Z"/>
    ${face}${pair(eye)}
    ${[1,2].includes(id)?'':'<path d="M44 58Q50 65 56 58" fill="none" stroke="#422743" stroke-width="2.3" stroke-linecap="round"/>'}
    ${at(50,81,.82,gem)}
  </g>`;
}
export const portrait=id=>`<svg viewBox="-2 0 104 100" aria-hidden="true">${sailor(id)}</svg>`;
const lighthouse=lit=>`<path fill="#1f3654" d="M-60 3Q-10-26 35-13L66 3Z"/>
  <path fill="#ffd9a3" d="M-9-54H9L15-5H-15Z"/><path fill="#e27665" d="M-10-44L11-37L12-25L-11-32ZM-13-19L14-11L15-5H-3L-14-10Z"/>
  <path fill="#352944" d="M-15-57H15V-52H-15ZM-14-75L0-86L14-75ZM-10-75H10V-57H-10Z"/>
  ${lit?`<path fill="#ffed91" d="M-7-72H7V-60H-7Z"/><circle cy="-66" r="24" fill="#fff48d38"/>
  <path fill="#ffeba345" d="M-5-66L-152-84V-52Z"/>${at(0,-66,1.2,star)}`:'<rect x="-7" y="-72" width="14" height="12" fill="#68708a"/>'}`;
const lantern=`<circle r="28" fill="#ffe27d29"/><circle r="18" fill="#ffd68255"/>
  <path fill="#7e473e" d="M-9-12H9V12H-9Z"/><path fill="#ffdc67" d="M-7-10H7V9H-7Z"/>
  <path stroke="#663e48" d="M-12-12H12M-11 12H11" stroke-width="4"/>${star}`;
let serial=0;
export function lake(t,guest=null) {
  const uid='ferrySky'+ ++serial, f=t.ferry, pin=f?.pin;
  const skies=['#343776','#663e83','#205475','#843f6b','#2b528a','#285579'];
  const [sky,dusk]=guest===null?['#202755','#ae6b9c']:[skies[guest],['#f59277','#f294c0','#5edacf','#f09083','#96bcf4','#ffe1a3'][guest]];
  const water=repeat(34,i=>`<path d="M${(i*129)%400} ${132+(i*53)%108}h${i%5*7+6}" stroke="${i%3?'#91f2ec77':'#ffc69888'}" stroke-width="2" stroke-linecap="round"/>`);
  return `<svg viewBox="0 0 400 235" class="ferryLake" aria-hidden="true">
    <defs><linearGradient id="${uid}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".51" stop-color="${dusk}"/><stop offset=".54" stop-color="#467a99"/><stop offset="1" stop-color="#102842"/></linearGradient></defs>
    <rect width="400" height="235" fill="url(#${uid})"/>
    ${repeat(30,i=>at((i*51)%400,(i*33+20)%96,.25+.13*(i%6),star))}
    <circle cx="224" cy="62" r="44" fill="#ffe4ac22"/><circle cx="224" cy="62" r="31" fill="#ffe4ac33"/>
    <circle cx="224" cy="62" r="24" fill="#fff4c0"/>
    <path fill="#565280" d="M0 83L36 61L94 98L161 51L232 116L296 75L335 101L400 67V126H0Z"/>
    <path fill="#e8a5bc" d="M120 80L161 51L188 76L159 64L149 71L151 63Z"/>
    <path fill="#2c4264" d="M0 84L96 112L151 88L239 117L293 103L400 91V126H0Z"/>
    ${at(333,128,1.04,lighthouse(f?.n>=6))}
    ${repeat(10,i=>at(i*12,127,1-i/14,'<path fill="#183758" d="M-24 0L-10-24H-18L-7-44H-12L0-67L12-44H7L18-24H10L24 0Z"/>'))}
    ${water}<ellipse cx="191" cy="205" rx="152" ry="9" fill="#10223f77"/>
    <g class="ferryBob">
      <path fill="#5a384a" d="M50 165L84 194H290L330 165Z"/>
      <path fill="none" stroke="#533c4b" stroke-width="5" d="M81 170V64H117V82"/>
      ${at(117,92,.88,lantern)}
      ${at(116,77,1.02,partner(t.id,look(t)))}
      ${at(208,95,.86,littleFriend(visitor(t.friend.leaves)))}
      ${guest===null && pin!=null ? at(70,122,.55,sailor(pin)):''}
      <path fill="#a35445" stroke="#562e44" stroke-width="3" d="M40 162Q146 178 315 161L287 199Q178 213 81 201Z"/>
      <path fill="#79404a" d="M64 183Q190 199 302 179L287 199Q178 213 81 201Z"/>
      <path fill="none" stroke="#ffd08a" stroke-width="7" stroke-linecap="round" d="M39 161Q170 180 318 159"/>
      ${repeat(6,i=>at(105+i*30,187,.77,i<(f?.first.length||0)?gem:'<circle fill="#512f48" stroke="#d9905b" stroke-width="2" r="8"/>'))}
    </g>
    ${guest!==null?`<path fill="#397d79" d="M270 195Q323 171 400 176V235H316Z"/><path fill="#8bcaaa" d="M268 193Q314 162 400 171V192Q335 210 268 193"/>${at(277,78,1.17,sailor(guest))}`:''}
    <path d="M0 203Q22 193 54 204T118 205T178 209T253 206T312 207T408 206V235H0Z" fill="#19465d"/>
    ${repeat(8,i=>at(i*55+5,213+(i%3)*6,.42+(i%4)*.06,star))}
    ${at(34,185,.7,lantern)}
  </svg>`;
}
export const lamp=on=>`<svg aria-hidden="true" viewBox="-25 -23 50 46">${on?lantern:'<path fill="#223d5b" stroke="#93bacf" stroke-width="2" d="M-9-12H9V12H-9Z"/><path stroke="#9fb7c5" d="M-12-12H12M-11 12H11" stroke-width="4"/><circle r="3" fill="#81a6bc"/>'}</svg>`;
