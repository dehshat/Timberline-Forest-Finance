import { partner } from './partner-art.js';
import { look } from './companion.js';

const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const at=(x,y,s,art,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${art}</g>`;
const both=art=>art+`<g transform="translate(100 0) scale(-1 1)">${art}</g>`;
const star='<path fill="#fff6b3" d="M0-8Q1-1 6 0Q1 1 0 8Q-1 1-6 0Q-1-1 0-8"/>';
const palettes=[
  ['#ffad32','#ffde61','#925044','#4b2942'],
  ['#9288f4','#e0caff','#574b97','#634685'],
  ['#ed535e','#ff988a','#932f52','#412543']
];

export function pollinator(id){
  const [coat,light,edge,dark]=palettes[id];
  const wing=[
    '<ellipse cx="24" cy="54" rx="16" ry="26" transform="rotate(-36 24 54)" fill="#b7f6ff" stroke="#6182ab" stroke-width="2"/><path fill="#f9ffff" d="M9 41Q7 29 19 35L13 36Z"/>',
    '<path d="M47 52Q-9-2 4 49Q5 59 17 61Q0 91 29 80Q47 74 47 52Z" fill="#9ee2d9" stroke="#62549a" stroke-width="2"/><path d="M5 30L31 48L7 46Z" fill="#ffc9e4"/><circle cx="17" cy="67" r="6" fill="#fff79b"/>',
    '<ellipse cx="24" cy="65" rx="19" ry="25" fill="#ff5d5c" stroke="#8f3649" stroke-width="2"/><g fill="#42223f"><circle cx="16" cy="58" r="5"/><circle cx="22" cy="77" r="6"/></g>'
  ][id];
  const antenna=`<path d="M40 32Q31 9 21 12" fill="none" stroke="${dark}" stroke-width="3"/><circle cx="21" cy="12" r="5.5" fill="${light}" stroke="${dark}" stroke-width="2"/>`;
  const eye=`<g class="budBlink"><ellipse cx="35" cy="45" rx="7.1" ry="8.9" fill="#261c35"/><ellipse cx="35" cy="50" rx="4" ry="2.5" fill="#875878"/>
    <circle cx="33" cy="42" r="3.3" fill="#fff"/><circle cx="38" cy="46" r="1.4" fill="#fff"/></g>
    <ellipse cx="27" cy="54" rx="6" ry="3.3" fill="#ff827e"/>`;
  return `<g class="pgBug">${both(wing+antenna)}
    <ellipse cx="50" cy="69" rx="23" ry="23" fill="${coat}" stroke="${dark}" stroke-width="2"/>
    <ellipse cx="50" cy="72" rx="17" ry="18" fill="${id===1?'#fff1ee':light}"/>
    ${id===0?'<path d="M28 66Q50 75 72 66L71 73Q50 82 29 73ZM31 80Q50 88 69 80L65 87Q50 93 35 87" fill="#663442"/>':''}
    ${both(`<ellipse cx="37" cy="88" rx="9" ry="6" fill="${dark}"/><circle cx="31" cy="68" r="7" fill="${light}" stroke="${edge}" stroke-width="2"/>`)}
    <path d="M16 46C16 8 84 8 84 46Q86 67 50 67T16 46" stroke="${dark}" stroke-width="2.3" fill="${id===2?dark:coat}"/>
    <path d="M19 50Q21 25 50 37Q79 25 81 50Q79 65 50 65Q21 65 19 50" fill="${id===0?'#fff1a3':'#ffecd8'}"/>
    ${both(eye)}<path d="M45 53Q50 59 55 53" fill="none" stroke="#442039" stroke-linecap="round" stroke-width="2.1"/>
    ${at(50,28,.86,star)}
    ${id===2?both('<circle cx="42" cy="24" r="4" fill="#ff6964"/>'):''}</g>`;
}
function flower(id){
  const [base,light,edge]=palettes[id];
  const petals=[13,7,5][id];
  return `${repeat(petals,i=>`<g transform="rotate(${360*i/petals})">
    <path d="${['M0 0Q-22-26 0-45Q22-26 0 0','M0 0Q-25-14 0-46Q27-15 0 0','M0 2Q-46-31-15-40Q-4-45 0-39Q25-45 26-27Q24-9 0 2'][id]}" stroke="${edge}" stroke-width="1.1" fill="${base}"/>
    <path fill="${light}" d="M0-5Q-13-25 0-38Q8-20 0-5"/></g>`)}
    <circle r="19" fill="${edge}"/><circle r="15" fill="${id===1?'#ffe9a2':'#73394c'}"/>
    ${repeat(10,i=>at(0,0,1,'<circle cy="-10" r="1.8" fill="#ffda84"/>',36*i))}${at(0,0,.85,star)}`;
}
const leaf='<path d="M0 0Q-33 5-45-32Q-3-32 0 0" fill="#9adb74" stroke="#336962" stroke-width="2"/><path d="M0 0Q-24-2-42-30" fill="#51ad78"/>';
function pot(id,stage){
  const [base,light,edge]=palettes[id];
  const y=150-stage*19;
  return `<ellipse cy="211" rx="58" ry="9" fill="#34254277"/>
  <g class="pgStem"><path d="M0 169Q13 142 0 ${y}" stroke="#326058" stroke-width="9" fill="none"/><path d="M0 169Q13 142 0 ${y}" stroke="#77c885" stroke-width="5" fill="none"/>
  ${at(5,154,.5+stage*.16,leaf)}
  <g transform="scale(-1 1)">${at(-5,150,.46+stage*.17,leaf,10)}</g>
  ${stage>=2?at(0,y,stage===2 ? .48 : stage===3 ? .76 : 1,stage===4?flower(id):`<path d="M0 12Q-39-6 0-37Q39-6 0 12" fill="${base}" stroke="${edge}" stroke-width="2"/><path d="M0 12Q-31 12-27-15Q-11-12 0 4Q11-12 27-15Q31 12 0 12" fill="#8bd285"/>`):''}</g>
  <path d="M-42 164L-33 205Q0 220 33 205L42 164Z" fill="${edge}" stroke="#572b48" stroke-width="2"/>
  <path d="M-39 170L-31 203Q-8 212 13 207L24 170Z" fill="${base}"/>
  <rect x="-47" y="159" width="94" height="16" rx="6" fill="${light}" stroke="${edge}" stroke-width="3"/>
  <path d="M0 203Q-25 185-11 182Q-5 179 0 186Q6 177 12 183Q23 188 0 203" fill="#fff4cd"/>`;
}

let serial=0;
export function terrace(t,id,stage,show=false) {
  const sky='garden'+ ++serial;
  const [top,base,far,near]=[
    ['#347bae','#ffdd93','#54899a','#205764'],
    ['#34295f','#ea98af','#685285','#313d60'],
    ['#995382','#ffcf8e','#9e6178','#493956']
  ][id];
  return `<svg viewBox="0 0 400 240" class="pgScene" aria-hidden="true">
    <defs><linearGradient id="${sky}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".72" stop-color="${base}"/></linearGradient></defs>
    <rect width="400" height="240" fill="url(#${sky})"/>
    <circle cx="298" cy="60" r="43" fill="#fff9cb33"/><circle cx="298" cy="60" r="28" fill="#fff2bf"/>
    ${repeat(13,i=>at(i*71%400,i*17%79+10,.31+i%4*.1,star))}
    <path fill="${far}" d="M0 89L86 47L161 114L242 63L330 123L400 73V169H0Z"/>
    <path fill="#ffebcc" d="M56 62L86 47L112 70L87 59L81 65L80 58Z"/>
    <path fill="${near}" d="M0 110Q79 129 137 112T286 122L400 97V220H0Z"/>
    <g fill="#173e4a">${repeat(17,i=>at(i*27,171,.32+i*11%6*.09,'<path d="M-27 0L-15-30H-22L-8-62H-13L0-96L13-62H8L22-30H15L27 0Z"/>'))}</g>
    <path fill="#713e48" d="M0 148H400V161H0ZM0 167H400V240H0Z"/>
    <path fill="#d98558" d="M0 145H400V151H0ZM0 169H400V187H0ZM0 190H400V209H0ZM0 212H400V234H0Z"/>
    <path fill="none" stroke="#985446" stroke-width="2" d="M30 167L0 233M130 167L107 233M270 167L298 233M370 167L400 218"/>
    <ellipse cx="78" cy="205" rx="58" ry="9" fill="#34254277"/>
    ${at(17,88,1.23,partner(t.id,look(t)))}
    ${at(197,0,1,pot(id,stage))}
    ${show?at(260,85,1.22,`<g class="pgFloat">${pollinator(id)}</g>`):
      `<g transform="translate(329 178)">
        <path d="M-15-20Q42-49 27 9H10M-18-2L-55-31L-49-40L-10-21" stroke="#254853" stroke-width="11" fill="none"/>
        <path d="M-15-20Q42-49 27 9H10M-18-2L-55-31L-49-40L-10-21" stroke="#90d1c2" stroke-width="6" fill="none"/>
        <rect x="-28" y="-28" width="48" height="46" rx="9" fill="#4f9799" stroke="#254853" stroke-width="2"/>
        <rect x="-28" y="-29" width="49" height="9" rx="3" fill="#9cdfc5"/>${at(-5,-3,1.35,star)}
      </g>`}
    ${repeat(16,i=>at(i*47%400,215+(i*17)%22,.24+i%4*.14,star))}</svg>`;
}
export const bloomIcon=id=>`<svg viewBox="-50 -50 100 100" aria-hidden="true">${flower(id)}</svg>`;
export const bugIcon=id=>`<svg viewBox="0 0 100 100" aria-hidden="true">${pollinator(id)}</svg>`;
