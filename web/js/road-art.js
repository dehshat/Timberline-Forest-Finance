// The map and the close-up views share their landmark silhouettes.
import { rng } from './util.js';
import { VILLAGES, townStatus } from './villages.js';
import { partner, hiker } from './trail-art.js';
import { look } from './companion.js';
import { host, friendArt } from './road-faces.js';

const draw = (n, fn) => Array.from({length:n}, (_,i) => fn(i)).join('');
const at = (x,y,s,body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const shine = '<path fill="#ffefa4" d="M0-9L2-2L7 0L2 2L0 9L-2 2L-7 0L-2-2Z"/>';
const tree = (x,y,size,c) => at(x,y,size,`<ellipse cy="-1" rx="10" ry="4" fill="#0c2f34" opacity=".3"/>
  <path fill="#523d35" d="M-1 0h2v-13h-2z"/><path fill="${c}" d="M0-35L7-21L4-22L10-13L6-14L13-5L0-3L-13-5L-6-14L-10-13L-4-22L-7-21Z"/>
  <path fill="#d1ed99" opacity=".17" d="M0-35L-1-20L-4-18L0-19V-6L-12-5L-6-14L-10-13L-4-22L-7-21Z"/>`);
const mountain = (x,y,s) => at(x,y,s,`<path fill="#546689" d="M-62 0L-39-25L-31-24L0-68L19-46L33-21L39-24L63 0Z"/>
 <path fill="#344d6f" d="M0-68L19-46L33-21L39-24L63 0H-4L9-27L-4-39Z"/>
 <path fill="#ffe8ca" d="M-23-35L0-68L26-34L8-46L3-40L-5-50L-18-36L-16-43Z"/>
 <path fill="#b4d8e4" d="M0-68L26-34L8-46L3-40L6-50Z"/>`);

function house(x,y,s,i,on) {
  const roof = ['#ce553b','#d3762e','#38768c','#7b6794'][i];
  return at(x,y,s,`<path d="M-23-27H22V0H-23Z" fill="#d8a269"/>
    <path d="M0 0V-21L12-42L24-21V0Z" fill="#ffe0a5"/>
    <path d="M-11-41V-51H-4V-41" fill="#6d3934"/>
    <path d="M-29-21L-17-43H12L0-21Z" fill="${roof}"/>
    <path d="M-30-21H0L12-43L28-20" fill="none" stroke="#632e2c" stroke-width="4"/>
    <path d="M-18-43H13L28-20" fill="none" stroke="#ffd38a" stroke-width="2.5"/>
    <path d="M9 0V-14Q14-20 19-14V0M-21-14H-6V-5H-21Z" fill="#604039"/>
    <path d="M-20-13H-15V-6H-20ZM-13-13H-7V-6H-13ZM11-27H15V-21H11Z" fill="${on?'#fff572':'#ffa660'}"/>
    <path d="M-24-1H24" stroke="#724033" stroke-width="2"/>`);
}

function landmark(i,on) {
  const light = on ? '#fffb8d' : '#9dd0cc';
  if (i === 0) return `${house(0,0,1.15,i,on)}
    <path fill="#934637" d="M-9-43V-66H9V-43Z"/><path fill="#ffb25a" d="M-15-64L1-80L15-64Z"/>
    <circle cy="-55" r="6" fill="${light}"/><path d="M0-79V-92" stroke="#744a37" stroke-width="2"/>
    <path fill="#f56543" d="M0-92L18-88L0-83Z"/>
    <path d="M-34 2H35M-29 2V10M26 2V10" stroke="#774332" stroke-width="4"/>`;
  if (i === 1) return `<path fill="#ffe4ae" d="M-27 0L-15-63H15L27 0Z"/><path fill="#e59d5c" d="M7 0L6-63H15L27 0Z"/>
    <path fill="#bc5434" d="M-23-59Q0-99 23-59Z"/><path stroke="#6a352a" d="M-23-59H23" stroke-width="4"/>
    <path d="M-6 0V-13Q0-22 6-13V0" fill="#8b4633"/><path d="M-18-22h8v9h-8z" fill="${light}"/>
    <g transform="translate(0 -52) rotate(32)"><g class="millWheel">${draw(4,k=>`<g transform="rotate(${90*k})"><path d="M0-11H-11V-45H0" fill="#ffeab1" stroke="#c97d49" stroke-width="1.2"/>
    <path d="M0 0V-48M0-21H-11M0-33H-11" stroke="#78412a" stroke-width="3"/></g>`)}
    <circle r="6" fill="#ffd361" stroke="#643d35" stroke-width="3"/></g></g>`;
  if (i === 2) return `<path d="M-18 0L-10-73H10L18 0Z" fill="#ffead0"/>
    <path fill="#d45148" d="M-14-39L12-54L11-68L-12-55ZM-17-7L15-24L14-39L-15-23Z"/>
    <path fill="#273f59" d="M-6 0V-11Q0-17 6-11V0M-14-66V-85H14V-66Z"/>
    <path fill="${light}" d="M-10-81H-2V-70H-10ZM2-81H10V-70H2Z"/>
    <path fill="#e47440" d="M-18-83L0-98L18-83Z"/><path d="M-18-65H18M0-97V-104" stroke="#253d4c" stroke-width="4"/>`;
  return `<path fill="#917aa9" d="M-33 0V-42H33V0Z"/><path fill="#59487e" d="M5 0V-42H33V0Z"/>
    <path fill="#4ac1bc" d="M-36-40A36 36 0 0 1 36-40Z"/><path fill="#2d7287" d="M-6-75Q13-59 10-40H36Q34-74-6-75Z"/>
    <path d="M-38-40H38" stroke="#ffe288" stroke-width="6"/>
    <path fill="#3e3657" d="M-8 0V-20Q0-34 8-20V0Z"/>
    <path d="M-26-27h9v12h-9zM17-27h9v12h-9z" fill="${light}"/>
    <g transform="rotate(-28 9 -58)"><path fill="#e5a454" d="M5-66H50V-49H5Z"/><path d="M47-70V-45M22-67V-49" stroke="#653c43" stroke-width="6"/><path d="M51-69V-47" stroke="#ffeba7" stroke-width="4"/></g>`;
}

function festoon(x,y,w) {
  return at(x,y,1,`<path fill="none" stroke="#473831" stroke-width="2" d="M0 0Q${w/2} 39 ${w} 0"/>
   ${draw(7,i=>{const f=(i+1)/8;return at(w*f,78*f*(1-f),.85,`<circle cy="6" r="13" fill="#fff794" opacity=".16"/><rect x="-4" width="8" height="13" rx="4" fill="${i%2?'#ff9e4a':'#ffdf63'}"/><path d="M-3 0H3M-3 13H3" stroke="#a95738" stroke-width="2"/>`);})}`);
}

export const MAP_POINTS = [[88,291],[297,229],[103,155],[289,93]];
const paths = ['M162 351Q164 326 88 298','M88 298C145 284 158 318 198 276S267 263 297 236','M297 236C378 172 263 171 210 200S153 186 103 162','M103 162C40 109 150 86 192 125S235 104 289 100'];
const woods = ['#1b5850','#154748','#146354','#407f50','#1a5652','#7d9747','#205559'];
function atlasBase() {
  const r = rng(9024);
  const river = 'M-6 171C67 192 113 227 159 217S239 153 286 154S376 176 368 247S394 312 316 358L294 403';
  const forest = [];
  for (let y = 72; y < 383; y+=12) for(let x=-14;x<417;x+=15) {
    const a = Math.round(x+r()*18), b = Math.round(y+r()*11);
    if(MAP_POINTS.some(([cx,cy])=>Math.abs(cx-a)<56 && Math.abs(cy-b)<28)) continue;
    if (r()<.27) continue;
    const edge = a<27 || a>373 || b>344;
    forest.push(tree(a,b, (edge ? .86 : .48) + r()*.47, woods[Math.floor(r()*woods.length)]));
  }
  return `<defs><linearGradient id="roadSky" x2="0" y2="1">
    <stop stop-color="#626191"/><stop offset=".25" stop-color="#e9a590"/><stop offset=".48" stop-color="#678273"/><stop offset="1" stop-color="#1d4642"/></linearGradient>
    <radialGradient id="roadPool"><stop stop-color="#ffdf68" stop-opacity=".6"/><stop offset="1" stop-color="#ffa041" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="372" fill="url(#roadSky)"/>
    <circle cx="95" cy="42" r="30" fill="#f9b78b" opacity=".55"/><circle cx="95" cy="42" r="20" fill="#fff4c7"/>
    ${draw(36,()=>at(r()*400,r()*63,r()*.33,shine))}
    ${draw(8,i=>mountain(i*60,98, .8 + r()*.7))}
    <path d="M0 62Q52 92 133 78T282 68T400 58V372H0Z" fill="#497475"/>
    <path d="M0 100Q100 73 196 108T400 84V372H0Z" fill="#618857"/>
    <path d="M0 194Q110 187 214 244T400 203V372H0Z" fill="#457757"/>
    ${forest.join('')}
    <g fill="none" stroke-linecap="round">
      <path d="${river}" stroke="#2a6965" stroke-width="41"/><path d="${river}" stroke="#65bcb1" stroke-width="34"/>
      <path d="${river}" stroke="#4397a0" stroke-width="24"/><path d="${river}" stroke="#b2ead9" stroke-width="2" stroke-dasharray="9 20 4 31" class="riverFlow"/>
    </g>
    ${MAP_POINTS.map(([x,y])=>at(x,y,1,'<ellipse rx="57" ry="17" fill="#2b5445"/><ellipse cy="-4" rx="56" ry="16" fill="#93a958"/>')).join('')}
    ${paths.map(d=>`<path d="${d}" stroke="#593e35" fill="none" stroke-width="14"/><path d="${d}" stroke="#a28358" fill="none" stroke-width="10"/>`).join('')}`;
}
let cachedMap;
export function atlas(t,m) {
  cachedMap ??= atlasBase();
  const here = t.road.at;
  const [x,y] = here === null ? [97,350] : MAP_POINTS[here];
  return `<svg class="atlasArt" viewBox="0 0 400 372" aria-hidden="true">${cachedMap}
    ${paths.map((d,i)=>`<path class="roadLeg" fill="none" stroke-linecap="round" d="${d}" stroke="${townStatus(t,m,i).open?'#ffda7d':'#e2c69f'}" stroke-width="${townStatus(t,m,i).open?7:3}" stroke-dasharray="${townStatus(t,m,i).open?'0':'3 8'}"/>`).join('')}
    ${MAP_POINTS.map(([x,y],i)=>{
      const {open,n}=townStatus(t,m,i);
      return at(x,y,1,`${n===3?'<ellipse cy="-24" rx="78" ry="66" fill="url(#roadPool)"/>':''}
        <g ${open?'':'style="filter:saturate(.48) brightness(.76)"'}>
        ${house(-35,-5,.63,i,n===3)}${house(36,-5,.65,i,n===3)}
        ${at(0,0,i===0?.85:.76,landmark(i,n===3))}
        ${n===3?festoon(-48,-36,96):''}</g>`);
    }).join('')}
    ${draw(15,k=>tree(k*27,383+(k%3)*5,1.2+(k%2)*.44,woods[k%3]))}
    <g class="roadParty" transform="translate(${x + (x>200?-69:65)} ${y+1})">
     <ellipse rx="22" ry="6" fill="#163639" opacity=".5"/>
     ${at(-31,-48,.55,hiker())}${at(-2,-26,.32,partner(t.id, look(t)))}
    </g>
    </svg>`;
}

const palettes = [
  ['#6e6898','#ffb776','#418580','#685341','#113c3a'],
  ['#5da9bd','#ffda8a','#7b9c49','#c19048','#3d6037'],
  ['#485389','#f89da7','#357e9a','#9e806d','#123549'],
  ['#1d235d','#886fba','#58789d','#9399bd','#293362'],
];

export const STAMPS = [[61,174],[61,189],[58,187],[61,163]];
const props = [
  `<path d="M12 178H104L87 193H28Z" fill="#6a3a32"/><path d="M14 180H104L96 185H18Z" fill="#f0ab60"/><path d="M52 178V133" stroke="#593732" stroke-width="3"/><path fill="#fff1c2" d="M55 134L85 171H55Z"/>`,
  `<path d="M28 183H93L89 203H36Z" fill="#a05032"/><path d="M28 185H93M31 194H90" stroke="#ecb45c" stroke-width="4"/>
   ${draw(7,k=>`<circle cx="${39+(k%4)*13+(k>3?6:0)}" cy="${k>3?172:181}" r="7" fill="${k%2?'#b83229':'#f2542f'}"/>`)}
   <circle cx="46" cy="204" r="9" fill="#4e382c" stroke="#b66d36" stroke-width="3"/><circle cx="79" cy="204" r="9" fill="#4e382c" stroke="#b66d36" stroke-width="3"/>`,
  `<path d="M11 200L24 170L45 166L54 191L79 174L106 203H76L58 212Z" fill="#334a5d"/><path fill="#7d8296" d="M11 200L24 170L45 166L30 188ZM53 199L79 174L100 198L79 190Z"/>
   <path fill="#ffd3c3" d="M49 193Q32 171 56 177Q79 165 74 189L59 194Z"/><circle cx="60" cy="186" r="6" fill="#fffdf4"/>`,
  `<path stroke="#533751" stroke-width="5" d="M60 170L36 214M60 170L79 214M60 170L58 203"/>
    <g transform="rotate(-25 60 165)"><path d="M34 158H84V173H34Z" fill="#ebae56"/><path stroke="#683d40" stroke-width="5" d="M40 156V177M84 153V178M59 158V174"/></g>`,
];

export function street(t,i) {
  const town = t.road.towns[i], on = town.choices.length === 3;
  const [sky,horizon,ground,path,dark] = palettes[i];
  const r = rng(i+809), water = i===0 || i===2;
  const [sx,sy] = STAMPS[i];
  return `<svg class="streetArt" viewBox="0 0 400 246" aria-hidden="true">
  <defs><linearGradient id="townSky${i}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".84" stop-color="${horizon}"/></linearGradient>
  <radialGradient id="townGlow${i}"><stop stop-color="#ffed86" stop-opacity=".55"/><stop offset="1" stop-color="#ffc65d" stop-opacity="0"/></radialGradient></defs>
  <rect width="400" height="174" fill="url(#townSky${i})"/>
  ${draw(i===3?70:12,()=>at(r()*400,r()*108,r()*.32,shine))}
  <circle cx="98" cy="68" r="38" fill="#ffdeb8" opacity=".24"/><circle cx="98" cy="68" r="26" fill="#fff5cd"/>
  ${draw(6,k=>mountain(k*80-12,152,1+r()*.77))}
  <path fill="${dark}" d="M0 109Q99 144 208 116T400 118V246H0Z"/>
  ${draw(30,k=>tree(k*15,148+r()*13,1+r()*1.1,i===3?'#2c456e':woods[k%5]))}
  <rect y="150" width="400" height="96" fill="${ground}"/>
  ${water ? draw(29,()=>`<path d="M${r()*216} ${156+r()*58}h${2+r()*35}" stroke="#bce8dd" stroke-width="2" opacity=".65"/>`) : ''}
  <path fill="${path}" d="M400 151Q230 148 164 173L${water?'92 197L0 208':'33 194L0 184'}V246H400Z"/>
  ${house(196,154,.92,i,on)}${house(352,157,1.15,i,on)}
  ${on?`<circle cx="277" cy="100" r="121" fill="url(#townGlow${i})"/>`:''}
  ${i===2 && on?'<path d="M280 62L0 43V115Z" fill="#fff9b3" opacity=".4"/>':''}
  ${at(277,162,i===0?1.52:1.33,landmark(i,on))}
  ${i===0?'<path d="M99 196L237 162H327L178 214Z" fill="#a86843"/><path d="M105 188L212 161M159 210L320 164" stroke="#6b3d32" stroke-width="6"/>':''}
  ${tree(2,186,4,dark)}${tree(394,183,4.2,dark)}
  ${on ? festoon(-14,76,226)+festoon(212,76,200) : ''}
  ${props[i]}
  ${!town.stamp ? at(sx,sy,1,`<g class="lostMark"><circle r="14" fill="url(#townGlow${i})"/>${shine}</g>`) : ''}
  <ellipse cx="197" cy="221" rx="47" ry="8" fill="#17202b" opacity=".45"/>
  <ellipse cx="123" cy="223" rx="33" ry="6" fill="#17202b" opacity=".4"/>
  ${at(151,113,.96,host(i))}
  ${at(86,156,.75,partner(t.id,look(t)))}
  ${town.friend!==null ? at(251,151,.78,`<ellipse cx="48" cy="90" rx="35" ry="6" fill="#17202b" opacity=".45"/>${friendArt(town.friend)}`) : ''}
  <path d="M0 213L43 227L37 216L67 229L87 226L126 246H0ZM400 190L367 211L369 197L345 223L327 219L300 241L221 246H400Z" fill="${dark}"/>
  ${draw(28,()=>`<circle cx="${r()*390}" cy="${225+r()*21}" r="${.6+r()*1.7}" fill="#fada7c"/>`)}
  ${on?draw(14,k=>at(15+r()*370,42+r()*153,.5+r()*.5,`<g class="townSpark" style="animation-delay:-${k*.32}s">${shine}</g>`)):''}
  </svg>`;
}

export const lanternIcon = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 10V6a4 4 0 0 1 8 0v4" fill="none" stroke="#fcdd92" stroke-width="2"/><path d="M11 7H21L26 12L23 26H9L6 12Z" fill="#f59153"/><path d="M11 13H21L20 24H12Z" fill="#ffed92"/><path d="M6 12H26M7 26H25M16 27V31" stroke="#dbac60" stroke-width="2.5"/></svg>`;

const emblems = [
  'M7 22Q2 7 26 5Q24 24 7 22ZM6 26L21 10',
  'M16 11C5 4 1 21 11 26L16 24L21 26C31 21 27 4 16 11ZM16 10L15 5Q19 2 23 5L16 10',
  'M13 26L3 12Q4 5 11 7Q16 1 21 7Q29 5 29 12L19 26ZM11 7L15 23M21 7L17 23',
  'M16 3L20 12L29 13L22 19L24 28L16 23L7 28L9 19L3 13L12 12Z',
];
export const seal = i => `<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="${VILLAGES[i].color}" stroke-width="2" stroke-linejoin="round"><circle cx="20" cy="20" r="18" stroke-dasharray="3 1"/><path transform="translate(4 4)" d="${emblems[i]}"/></svg>`;
