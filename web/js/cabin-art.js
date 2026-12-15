import { partner } from './partner-art.js';
import { look } from './companion.js';
import { visitor } from './wishes.js';
import { littleFriend } from './wish-art.js';
import { GUEST_BASE } from './garden.js';
import { pollinator } from './garden-art.js';
import { sailor } from './ferry-art.js';

let serial=0;
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const put=(x,y,s,body,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
const star='<path fill="#fff6ad" d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7"/>';
const flower=(a,b)=>rep(5,i=>`<ellipse fill="${a}" cy="-6" rx="4.7" ry="6" transform="rotate(${i*72})"/>`)+`<circle r="4" fill="${b}"/>`;
const leaf='<path fill="#8dc573" d="M0 0Q-23-9 0-33Q20-8 0 0"/><path fill="#468871" d="M0 0Q-18-11 0-33Z"/>';
function windowPane(k){
  const uid='pane'+ ++serial;
  const [top,base,mount,wood]=[
    ['#564b90','#ffa471','#744e7a','#353354'],['#527bc6','#c5eaff','#799ec4','#255274'],
    ['#f38b90','#fff6a3','#ce7888','#764263'],['#151741','#309aab','#254270','#172956']
  ][k];
  const tree='<path d="M-16 0L-8-15H-13L-5-28H-10L0-51L10-28H5L13-15H8L16 0Z"/>';
  const aurora=`<g class="cbAurora">${rep(16,i=>`<path fill="none" d="M-80 ${28-i*2}Q-38 ${65-i*2} -5 ${33-i}T80 ${47-2*i}" stroke="${i<7?'#5dffb6':'#8d82fc'}" opacity="${.85-i*.049}" stroke-width="3"/>`)}</g>`;
  return `<defs>
    <linearGradient id="${uid}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".83" stop-color="${base}"/></linearGradient>
    <clipPath id="${uid}c"><path d="M-77 132V62C-77-19 77-19 77 62V132Z"/></clipPath>
  </defs>
  <path fill="#43283a" stroke="#321c30" stroke-width="4" d="M-88 139V59C-88-30 88-30 88 59V139Z"/>
  <path fill="#cd8053" d="M-84 136V59C-84-26 84-26 84 59V136Z"/>
  <g clip-path="url(#${uid}c)">
    <rect x="-77" width="154" height="135" fill="url(#${uid})"/>
    ${k===3?aurora:''}
    <circle cx="28" cy="47" r="25" fill="#ffe8ac55"/><circle cx="28" cy="47" r="17" fill="#fff2c5"/>
    ${k===3?'<circle cx="34" cy="41" r="15" fill="#243e69"/>':''}
    ${rep(14,i=>put(i*33%143-70,i*23%60+6,.2+i%4*.1,star))}
    <path fill="${mount}" d="M-78 88L-35 45L18 90L54 61L80 93V136H-78Z"/>
    <path fill="#fff5e5" opacity=".89" d="M-55 65L-35 45L-15 62L-31 57L-34 62L-39 56Z"/>
    <path fill="${wood}" d="M-78 68L-30 101L43 80L82 103V140H-78Z"/>
    <path fill="${base}" d="M-80 101H80V119H-80Z"/>
    <g fill="${wood}">${rep(10,i=>put(i<5?-70+i*12:20+(i-5)*13,126,(i<5?1-i*.16:.4+(i-5)*.18),tree))}</g>
    <path fill="${k===1?'#d8f5ff':wood}" d="M-80 108Q20 131 80 108V136H-80Z"/>
    ${k===1?`<g fill="#fff" class="cbSnow">${rep(49,i=>`<circle cx="${i*37%153-75}" cy="${i*29%154-20}" r="${.8+i%4*.39}"/>`)}</g>`:''}
    <path fill="#fffcdd25" d="M-71 120L-40 2H-20L-51 120ZM-41 120L-10 2H-4L-34 120Z"/>
  </g>
  <path stroke="#603849" stroke-width="6" d="M0 1V134M-80 72H80"/>
  <path stroke="#e29760" stroke-width="2" d="M3 1V134M-80 69H80"/>
  <rect x="-94" y="130" width="188" height="10" rx="4" fill="#69394a"/>
  <rect x="-94" y="127" width="188" height="7" rx="3" fill="#f1b073"/>`;
}
function light(k){
  const glow=['#ffc568','#ff9e54','#ffc3d6','#94dcff'][k];
  const head=[
    '<path fill="#ffbd59" stroke="#833e41" stroke-width="4" d="M-23-17H23L34 18H-34Z"/><path d="M-13-16H1V16H-23" fill="#ffe89c"/><path d="M-34 16H34" stroke="#ffdf8b" stroke-width="5"/>',
    '<path fill="#fff1b0" d="M-8 11H8L16 39Q0 45-16 39Z"/><ellipse cy="11" rx="34" ry="10" fill="#ffd988"/><path fill="#fe714e" stroke="#aa4441" stroke-width="2" d="M-36 12C-33-34 28-38 36 12Q0 2-36 12Z"/><g fill="#fff6ce"><circle cx="-17" cy="-2" r="5"/><circle cx="3" cy="-12" r="6"/><circle cx="19" cy="1" r="4"/></g>',
    '<path stroke="#81b962" stroke-width="6" fill="none" d="M0 40Q-45-28 2-30Q14-30 14-15"/><path fill="#ff95ad" stroke="#c25b7b" stroke-width="2" d="M-16 13Q-7-21 14-19Q35-17 36 14Q27 20 19 15Q11 23 4 15Q-5 21-16 13Z"/><circle cx="12" cy="13" r="10" fill="#ffef9d"/>',
    '<path d="M12-27A32 32 0 1 0 31 14A29 29 0 0 1 12-27" fill="#fff499" stroke="#fbb349" stroke-width="2"/>'+put(16,-5,1.9,star)
  ][k];
  return `<ellipse cy="47" rx="25" ry="5" fill="#351e37"/><rect x="-4" width="8" height="44" fill="#94504c"/><ellipse cy="41" rx="20" ry="5" fill="#fdb55c"/>
  <g class="cbGlow" fill="${glow}"><circle r="67" opacity=".09"/><circle r="50" opacity=".14"/><circle r="39" opacity=".22"/></g>${head}`;
}
function garden(k){
  const pot=`<path fill="#9d504c" stroke="#552c42" stroke-width="2" d="M-26 7L-19 39Q0 48 19 39L26 7Z"/>
    <path fill="#e08759" d="M-23 9L-16 37Q-9 40 7 39L12 9Z"/><rect x="-29" y="3" width="58" height="10" rx="4" fill="#ffc074"/>
    ${put(0,26,.66,flower('#fff2af','#c36257'))}`;
  const flowers=rep(14,i=>put(Math.sin(i*2.39)*Math.sqrt(i)*8,-21+Math.cos(i*2.39)*Math.sqrt(i)*6,.92,i%2?flower('#ffa3bc','#ffe692'):flower('#ffdbd2','#fb9a62')));
  const lotus=`<path fill="#4c95ac" stroke="#243b64" stroke-width="3" d="M-37 5Q-37 43 0 44T37 5Z"/><ellipse cy="5" rx="37" ry="10" fill="#93eeed"/>
    <path fill="#a5fff1" d="M-22 19Q-16 34 0 35Q-20 38-28 20Z"/><ellipse cx="10" cy="4" rx="23" ry="6" fill="#509f71"/>
    ${rep(5,i=>put(0,1,1,'<path d="M0 0Q-19-6 0-34Q18-6 0 0" fill="'+(i%2?'#f584ab':'#ffc5db')+'" stroke="#c2608e" stroke-width="1.5"/>',(i-2)*34))}${put(0,0,1.1,star)}`;
  return [
    rep(7,i=>put(0,5,1.1+i%3*.24,leaf,i*27-81))+pot,
    '<path fill="#398374" d="M0-55L22-20H14L30-2L14 7H-14L-30-2L-14-20H-22Z"/><path fill="#d3faff" d="M0-55L19-25Q9-18 0-29Q-12-16-19-25ZM-17-16Q0-6 17-16L30-2Q11 5 0-4Q-14 6-30-2Z"/>'+put(0,-53,1.3,star)+pot,
    '<path d="M1 12Q-9-18 14-38M0 0L-15-25" stroke="#673540" stroke-width="7" fill="none"/>'+flowers+pot,
    lotus
  ][k];
}
function rug(k){
  const [base,rim,ink]=[['#b45743','#e8965e','#ffe2a0'],['#407793','#8bd2da','#e5fbff'],['#b55471','#f68e98','#ffedb4'],['#287d87','#60c8b3','#cbf4cc']][k];
  const sign=[star,rep(3,i=>`<path stroke="#fff" stroke-width="1.7" d="M0-6V6" transform="rotate(${60*i})"/>`),flower('#ffced3','#fff6bd'),'<circle r="6" stroke="#b6fff2" stroke-width="2" fill="none"/>'][k];
  return `<ellipse cy="5" rx="143" ry="43" fill="#40233a88"/><ellipse rx="142" ry="42" fill="${rim}"/><ellipse rx="134" ry="38" fill="${base}" stroke="${ink}" stroke-width="2" stroke-dasharray="5 3"/><ellipse rx="108" ry="28" fill="none" stroke="${rim}" stroke-width="3"/>
    ${rep(26,i=>put(Math.cos(i*.24166)*121,Math.sin(i*.24166)*32,.52,sign))}`;
}
export function sample(s,k){
  const box=['-100 -12 200 166','-59 -60 118 118','-148 -92 296 184','-56 -66 112 119'][s];
  return `<svg viewBox="${box}" aria-hidden="true">${[windowPane,light,rug,garden][s](k)}</svg>`;
}

const shelf=`<rect x="-37" y="1" width="74" height="8" fill="#48253a" rx="2"/><rect x="-39" y="-3" width="78" height="7" fill="#f9ae68" rx="2"/>
  ${rep(4,i=>`<g transform="translate(${i*8-30} -3) rotate(${i===3?12:0})">
  <rect y="${-24-i%3*4}" width="8" height="${24+i%3*4}" rx="1" fill="${['#ec6254','#6fb0a1','#ffbf61','#55618b'][i]}"/><path d="M1-5H7" stroke="#ffedab" stroke-width="2"/></g>`)}
  <path fill="#f9d694" d="M13-18H31V-8Q23 1 13-8Z"/><circle fill="none" stroke="#ffdb98" stroke-width="3" cx="31" cy="-12" r="5"/>`;
const parcel=`<rect x="-25" y="-15" width="50" height="35" rx="5" fill="#dd6c4a"/><rect x="-28" y="-20" width="56" height="13" rx="4" fill="#ff9e62"/>
  <path stroke="#ffdd7b" stroke-width="9" d="M0-20V20"/><path fill="none" stroke="#ffce70" stroke-width="5" d="M0-20C-40-26-11-49 0-20C38-25 9-49 0-20Z"/>${star}`;
export const giftBox=`<svg viewBox="-35 -39 70 68" aria-hidden="true">${parcel}</svg>`;
export function roomScene(t,r,ready=false) {
  const [view,lamp,mat,plant]=r.items;
  const id='cabinSky'+ ++serial;
  const buddy=r.guest===-1?littleFriend(visitor(t.friend.leaves)):r.guest==null?'':r.guest>=GUEST_BASE?pollinator(r.guest-GUEST_BASE):sailor(r.guest);
  return `<svg class="cbRoom" viewBox="0 0 400 284" aria-hidden="true">
  <defs>
    <radialGradient id="${id}"><stop stop-color="#c87545"/><stop offset="1" stop-color="#5d3340"/></radialGradient>
    <linearGradient id="${id}f" x2="0" y2="1"><stop stop-color="#d08052"/><stop offset="1" stop-color="#934a40"/></linearGradient>
  </defs>
  <rect width="400" height="215" fill="url(#${id})"/>
  ${rep(9,i=>`<path stroke="#47244088" stroke-width="3" d="M0 ${i*23}h400"/><path stroke="#f29d6355" stroke-width="2" d="M0 ${i*23+2}h400"/>`)}
  <rect y="197" width="400" height="90" fill="url(#${id}f)"/>
  <g stroke="#54273988" stroke-width="2">${rep(13,i=>`<path d="M${i*34} 196L${i*65-190} 284"/>`)}
    <path d="M0 216H400M0 245H400M0 282H400"/></g>
  <path fill="#492335" d="M0 0H400V24L214 0H190L0 36ZM0 184H400V198H0Z"/>
  <path fill="#824237" d="M0 183H400V191H0Z"/>
  ${[18,95,305,382].map(x=>`<rect x="${x-8}" width="16" height="197" fill="#50283a"/><rect x="${x-5}" width="10" height="194" fill="#97503e"/>`).join('')}
  ${put(200,25,1,windowPane(view))}
  ${put(350,98,.87,shelf)}
  ${put(52,92,.78,shelf)}
  <path d="M0 25Q72 83 151 9Q202 43 253 9Q330 87 400 25" fill="none" stroke="#3f2436" stroke-width="3"/>
  ${[[22,38],[49,49],[77,51],[107,41],[132,24],[167,20],[200,26],[233,20],[266,20],[293,40],[325,52],[356,49],[383,37]].map(([x,y],i)=>put(x,y,.86,`<circle r="12" fill="#ffdf7350"/><circle r="5" fill="${i%3?'#ffe888':'#ffad88'}"/><circle cy="-1" r="2.3" fill="#fffac2"/>`)).join('')}
  ${put(198,232,1,rug(mat))}
  <ellipse cx="58" cy="216" rx="52" ry="9" fill="#53253788"/>
  <path d="M24 211V168H91V211" fill="#9e5040" stroke="#502841" stroke-width="6"/>
  <rect x="14" y="163" width="88" height="10" rx="4" fill="#f4af65"/><rect x="30" y="179" width="54" height="18" rx="4" fill="#b86945"/>
  <circle cx="57" cy="187" r="4" fill="#ffcd73"/>
  ${put(58,127,.84,light(lamp))}
  <ellipse cx="346" cy="219" rx="43" ry="9" fill="#40243977"/>
  ${put(346,177,.99,garden(plant))}
  <ellipse cx="${buddy?171:200}" cy="232" rx="64" ry="8" fill="#52253699"/>
  ${put(buddy?105:133,107,1.36,`<g class="campActor">${partner(t.id,look(t))}</g>`)}
  ${buddy?put(238,154,.83,buddy):''}
  ${ready?put(61,244,.85,parcel):''}
  ${rep(11,i=>put((i*117+8)%400,232+i*11%52,.29+i%4*.08,star))}
  </svg>`;
}
