import { partner } from './partner-art.js';
import { spirit } from './dream-art.js';
import { guardian } from './guardians.js';
import { look } from './companion.js';
import { passenger } from './passengers.js';
import { rng } from './util.js';
import { season } from './express.js';

const at=(x,y,s,art)=>`<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const star='<path d="M0-5Q1-1 5 0Q1 1 0 5Q-1 1-5 0Q-1-1 0-5" fill="#fffabd"/>';
const pine='<path d="M0-87L-12-53L-4-55L-20-29L-9-32L-28-3L-2-10V3H2V-10L28-3L9-32L20-29L4-55L12-53Z"/>';
const cloud='<path d="M0 0Q-3-10 15-11Q17-22 37-20C48-45 80-27 82-13Q106-16 110 0Z" fill="#fffae9" opacity=".65"/>';
const palettes=[
  ['#58bccc','#ffe99c','#72a6a6','#2c7168','#9bb74c','#ffce63'],
  ['#5796ce','#ffcc96','#6582a5','#246375','#5bbfae','#c6e8d5'],
  ['#b16e8e','#ffc984','#9a5668','#70394a','#cf6440','#fa9a36'],
  ['#5898c3','#fff3db','#8199bc','#42736b','#79b778','#eae4a1'],
  ['#242558','#c695ca','#50548b','#233a57','#548b9c','#b0c9ed'],
  ['#795d99','#ffca71','#a06382','#373964','#b45764','#ffbb62'],
];

const wheel = `<g class="exWheel"><circle r="15" fill="#192d38" stroke="#122030" stroke-width="2"/>
  <circle r="11.4" fill="#ad483a" stroke="#ed9a58" stroke-width="1.5"/>
  <path d="M-10 0H10M0-10V10M-7-7L7 7M-7 7L7-7" stroke="#ffb96d" stroke-width="1.9"/>
  <circle r="4.6" fill="#ffdb91" stroke="#63392b"/><circle cx="-2.5" cy="6" r="1.6" fill="#5c3028"/></g>`;
const pane = `<rect width="50" height="45" rx="8" fill="#ffdf9e" stroke="#154046" stroke-width="2"/>
  <rect x="3" y="3" width="44" height="39" rx="6" fill="#312f39"/><path d="M5 12L21 4H40L5 23Z" fill="#645456" opacity=".7"/>`;

export function expressTrain(t, small=false) {
  const r=t.express, f=t.dream.friends.find(e=>e.id===t.dream.active);
  const companion=partner(t.id,look(t));
  const carriage=small?'':`<rect x="0" y="20" width="137" height="67" rx="8" fill="#19796e" stroke="#103749" stroke-width="2"/>
    <path d="M-4 23Q-5 10 12 10H124Q141 10 141 23Z" fill="#203d47" stroke="#122e3a" stroke-width="2"/>
    <path d="M1 23H137M6 75H131" stroke="#ffc873" stroke-width="3"/>
    ${at(12,26,1,pane)}${at(74,26,1,pane)}
    ${f?at(15,27,.43,spirit(f.id,f.choice)):at(37,48,2,star)}
    ${r.guest!==null?at(77,27,.43,passenger(r.guest)):at(99,48,2,star)}
    <path d="M-1 83H153V91H-1Z" fill="#1e303c"/>
    ${[20,43,95,118].map(x=>at(x,93,.77,wheel)).join('')}`;
  return `<g class="exTrain" stroke-linejoin="round">
    ${carriage}
    <g transform="translate(149 0)">
    <rect x="-4" y="15" width="78" height="73" rx="6" fill="#b84334" stroke="#513040" stroke-width="2"/>
    <rect x="2" y="19" width="66" height="56" rx="9" fill="#ffdd99"/>
    <rect x="5" y="22" width="60" height="50" rx="7" fill="#392e35"/>
    ${at(6,15,.6,companion)}
    <path d="M-10 16Q-12 4 4 3H65Q82 4 80 16Z" fill="#204557" stroke="#112d40" stroke-width="2"/>
    <path d="M-8 16H79M-1 76H72" fill="none" stroke="#ffbf67" stroke-width="3.5"/>
    <path d="M75 51Q72 33 87 31Q101 31 98 50Z" fill="#f7bd57" stroke="#72403c" stroke-width="2"/>
    <path d="M123 46L120 20L115 16V8H145V16L140 20L138 46" fill="#26434d" stroke="#112936" stroke-width="2"/>
    <path d="M115 11H145M122 26H140" stroke="#fdb653" stroke-width="4"/>
    <rect x="63" y="41" width="94" height="43" rx="11" fill="#1c796f" stroke="#113543" stroke-width="2.5"/>
    <path d="M69 48H148" stroke="#75c6a8" stroke-width="4" stroke-linecap="round"/>
    <path d="M77 43V82M106 42V82M138 43V82" stroke="#f8b75a" stroke-width="4"/>
    <ellipse cx="150" cy="62" rx="10" ry="21" fill="#233844" stroke="#f4aa56" stroke-width="2.5"/>
    <circle cx="156" cy="48" r="9" fill="#fff5ad" stroke="#c3833e" stroke-width="3"/>
    <path d="M-7 80H165V90H-7Z" fill="#263340" stroke="#192331" stroke-width="2"/>
    <path d="M142 78H166L181 101H150Z" fill="#cc5538" stroke="#773641" stroke-width="1.7"/>
    <path d="M152 83L158 97M161 83L168 97M144 81H166" stroke="#ffd279" stroke-width="2.5"/>
    ${at(18,91,.92,wheel)}${at(50,89,1.08,wheel)}${at(86,89,1.08,wheel)}${at(124,94,.72,wheel)}
    <path d="M48 89H86" stroke="#18232d" stroke-width="6" stroke-linecap="round"/>
    <path d="M48 89H86" stroke="#fce3ac" stroke-width="3" stroke-linecap="round"/>
    </g>
    ${[0,1,2,3].map(i=>`<circle class="exSteam" cx="278" cy="3" r="7" fill="#fff9e7" opacity=".45" style="animation-delay:-${i*.67}s"/>`).join('')}
    </g>`;
}

export function ticketTrain(t) {
  return `<svg viewBox="125 -22 220 137" aria-hidden="true" class="ticketTrain">${expressTrain(t,true)}</svg>`;
}

function landmark(i) {
  const cabin=`<path d="M2 3H68V44H2" fill="#ffe2a1" stroke="#814856" stroke-width="2"/>
    <path d="M-7 9L9-16H60L77 9Z" fill="#d25e42" stroke="#75394a" stroke-width="2"/>
    <path d="M5-7H66M1 1H71" stroke="#ff9870" stroke-width="2.5"/>
    <rect x="29" y="17" width="14" height="27" fill="#6a4951"/>
    <path d="M9 18H21V30H9ZM50 18H62V30H50Z" fill="#fcb84c" stroke="#734752" stroke-width="2"/>`;
  const blades=repeat(4,k=>`<path transform="rotate(${k*90})" fill="#fff7cb" stroke="#895745" d="M-2 0L-6-38H4V0Z"/>`);
  if (i===3) return `<path d="M9-39L23-53L36-39L45 47H0Z" fill="#f9deab"/><path d="M7-32H37L34-12H10Z" fill="#da654d"/>
    <g transform="translate(23 -28)"><g class="exBlades">${blades}<circle r="5" fill="#694048"/></g></g>`;
  if (i===1) return '<path fill="#ffe6bc" d="M18-34H37L46 46H8Z"/><path fill="#de6348" d="M12 11H42L44 27H10ZM16-23H39L41-8H14Z"/><path d="M12-35H43L27-53Z" fill="#80424c"/><rect x="20" y="-34" width="16" height="10" fill="#ffef83"/>';
  if (i===4) return at(13,10,.7,cabin)+at(42,6,1.3,pine);
  if (i===5) return '<path fill="#435676" d="M0 40L34-59L74 42Z"/><path d="M34-59L54 0L34-13L23 2L15-3Z" fill="#fff5d7"/><path stroke="#734655" stroke-width="3" d="M34-59V-89"/><path d="M34-89L68-83L34-76" fill="#e95745"/>';
  return cabin+(i===2?at(36,-18,1.4,star):'');
}

let serial=0;
function landscape(index,round,trees) {
  const uid='railSky'+ ++serial;
  const [sky,horizon,rock,wood,meadow,flowers]=palettes[index];
  const [forest,grass,bloom]=[
    [wood,meadow,flowers], ['#19665e','#69aa61','#ffe879'],
    ['#863d3e','#d97236','#ffe189'], ['#386286','#cae6ed','#ffffff'],
  ][round];
  const night=index===4, random=rng(292+index);
  const mountains=repeat(6,k=>{
    const x=k*87-19, y=40+random()*57;
    return `<path d="M${x-93} 157L${x} ${y}L${x+91} 157Z" fill="${rock}"/>
      <path d="M${x} ${y}l23 29-16-8-6 8-6-13-18 13Z" fill="#fff0da" opacity=".85"/>`;
  });
  const dense=9+Math.min(20,Math.floor(trees/3));
  const ridge=repeat(dense,()=>at(Math.floor(random()*444),146,.32+random()*.55,pine));
  const drift=['#ffc6c2','#fff6a5','#ffa345','#f1fbff'][round];
  return `<defs><linearGradient id="${uid}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".58" stop-color="${horizon}"/></linearGradient></defs>
    <rect width="420" height="242" fill="url(#${uid})"/>
    <circle cx="290" cy="59" r="34" fill="#fffae0" opacity=".22"/>
    <circle cx="290" cy="59" r="24" fill="#fff6cc"/>
    ${night ? repeat(32,()=>at(random()*420,random()*87,.25+random()*.54,star)) :
      `<g class="exClouds">${at(22,71,.8,cloud)}${at(187,39,.52,cloud)}${at(323,89,.76,cloud)}</g>`}
    ${mountains}
    <path fill="${forest}" d="M0 84L77 122L134 90L253 134L331 109L420 72V167H0Z"/>
    <path fill="${grass}" d="M0 109Q102 116 210 145T420 108V194H0Z"/>
    <path fill="#70bbbf" d="M0 148Q117 143 200 152T420 143V224H0Z"/>
    <path d="M13 157h77m35 4h41m134-8h88m-183 5h40" fill="none" stroke="#ffefbd" stroke-width="2"/>
    <g fill="${forest}">${ridge}${at(5,174,1.65,pine)}${at(406,173,1.57,pine)}</g>
    ${at(331,110,.78,landmark(index))}
    <path fill="#394957" d="M0 201H420V242H399Q366 201 332 242H308Q270 201 232 242H200Q164 201 126 242H100Q66 201 31 242H0Z"/>
    <path d="M0 205H420" stroke="#efc188" stroke-width="5"/>
    <path d="M0 201H420M0 210H420" stroke="#293544" stroke-width="3"/>
    <path fill="${grass}" d="M0 171L35 189L71 234L139 242H0ZM420 156L393 179L344 242H420Z"/>
    ${repeat(28,i=>`<circle cx="${i%2?random()*55:420-random()*55}" cy="${211+random()*31}" r="${1+random()*2.8}" fill="${bloom}"/>`)}
    <g class="exFlecks" fill="${drift}">${repeat(16,()=>`<ellipse cx="${random()*420}" cy="${random()*150}" rx="2.1" ry="1.4"/>`)}</g>`;
}

export function scene(t,m,number,pet=null) {
  const index=number%6, moment=pet!==null, watcher=t.sky?.active;
  const train=moment ? at(25,135,.62,expressTrain(t)) : at(35,94,1.03,expressTrain(t));
  return `<svg class="exScene" viewBox="0 0 420 241" aria-hidden="true">
    ${landscape(index,season(number),m.trees)}
    ${watcher!=null ? at(155,15,.34,guardian(watcher)) : ''}
    <g class="exArrival">${train}</g>
    ${moment ? `<ellipse cx="307" cy="214" rx="82" ry="11" fill="#1f243f77"/>
      ${at(216,36,1.83,`<g class="paxHello">${passenger(pet)}</g>`)}` : ''}
    </svg>`;
}
