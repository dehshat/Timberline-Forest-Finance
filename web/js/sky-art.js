import { rng } from './util.js';
import { pine } from './art.js';
import { chart, available, unused, label } from './constellations.js';
import { guardian, colorsFor } from './guardians.js';

const row = (count, draw) => Array.from({length:count},(_,i)=>draw(i)).join('');
const points = 'M0-9L2-2L8 0L2 2L0 9L-2 2L-8 0L-2-2Z';
export const skyIcon = `<svg viewBox="0 0 36 36" aria-hidden="true">
  <path d="M5 24L14 12L28 20L30 6" fill="none" stroke="#ada8ff" stroke-width="2"/>
  <path fill="#f8de88" d="M14 1L17 9L25 12L17 15L14 23L11 15L3 12L11 9Z"/>
  <circle cx="5" cy="24" r="3" fill="#bcdaff"/><circle cx="28" cy="20" r="4" fill="#b9a1ff"/><circle cx="30" cy="6" r="2" fill="#f8ebcd"/></svg>`;

const palettes = [
  ['#0b1236','#433989','#f89479','#60edcf'], ['#22173d','#783773','#ffbfa4','#f8a8ca'],
  ['#091838','#225e98','#9ee9ee','#76dffc'], ['#161139','#40206b','#d25a92','#e9a8ff'],
];

function landscape(sky, bright) {
  const [night,mid,low,glow]=palettes[sky], r=rng(842+sky);
  const woods=(y,max)=>row(37,k=>pine(k*12-16,y+r()*8,12+r()*max,4+r()*6));
  return `<defs>
    <linearGradient id="duskAtlas" x2="0" y2="1"><stop stop-color="${night}"/>
      <stop offset=".52" stop-color="${mid}"/><stop offset=".87" stop-color="${low}"/></linearGradient>
    <linearGradient id="streamer" x2="0" y2="1"><stop stop-color="${glow}" stop-opacity="0"/><stop offset=".86" stop-color="${glow}" stop-opacity=".6"/><stop offset="1" stop-color="${glow}" stop-opacity=".01"/></linearGradient>
    <radialGradient id="starMist"><stop stop-color="${glow}" stop-opacity=".44"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
    </defs>
    <path fill="url(#duskAtlas)" d="M0 0H400V356H0Z"/>
    <g class="skyRibbon" opacity="${bright?1:.46}" fill="url(#streamer)">
      <path d="M-44 8H446V128C274 215 225 77 99 171Q39 220-44 186Z"/>
      <path opacity=".6" d="M-44 81H455V202Q394 116 218 195T-44 122Z"/>
      ${row(40,k=>`<path opacity=".22" d="M${k*11-20} 51l-4 ${Math.round(98+34*Math.sin(k/5))}l11 -111Z"/>`)}
    </g>
    ${row(105,()=>`<circle fill="#fff4ca" cx="${Math.round(400*r())}" cy="${Math.round(285*r())}" r="${(.35+r()*.95).toFixed(1)}" opacity="${.25+r()*.73}"/>`)}
    <g fill="#fff6bf">${row(17,k=>`<g transform="translate(${Math.round(400*r())} ${Math.round(250*r())}) scale(${.26+r()*.42})">
      <path class="glint" style="animation-delay:-${k*.44}s" d="${points}"/></g>`)}</g>
    <path fill="#444275" d="M0 215L52 270L74 253L102 282L146 260L166 279L197 264L219 281L265 245L277 262L307 230L339 262L377 215L400 238V320H0Z"/>
    <path fill="#e7c4ed" d="M0 215L35 251L17 243L17 250L0 235ZM282 258L307 230L336 259L308 242L299 251L300 244ZM351 248L377 215L400 238L375 228L371 239L368 233Z"/>
    <path fill="#272e56" d="M0 247L87 277L140 284L168 301L231 297L258 280L303 272L359 259L400 240V321H0Z"/>
    <path fill="#151f3d" d="${woods(320,24)}"/>
    <ellipse fill="#49779a" cx="200" cy="344" rx="175" ry="26"/>
    <g fill="${glow}">${row(33,()=>`<rect x="${120+136*r()}" y="${319+36*r()}" width="${3+17*r()}" height="1.4" opacity=".55"/>`)}</g>
    <path fill="#101d31" d="M0 295Q78 299 158 344L93 351L198 357H0ZM400 284L298 318L232 342L274 348L221 356H400Z"/>
    <path fill="#0c182b" d="${row(10,i=>pine(10*i-3,335,100-7*i,16))}${row(11,i=>pine(305+10*i,341,40+7*i,15))}"/>
    <g transform="translate(197 317)">
      <circle cy="-26" r="30" fill="url(#starMist)"/>
      <path fill="#171831" d="M-11 0L-7-30H7L11 0ZM-13-31L0-46L13-31Z"/>
      <path fill="#ffdf8e" d="M-5-28H-1V-21H-5ZM1-28H5V-21H1Z"/>
    </g>
    ${row(18,()=>`<circle fill="#ffdf87" cx="${85+230*r()}" cy="${301+16*r()}" r="${.5+r()*1.5}"/>`)}`;
}

export function nightScene(sky,id=null,signal=false) {
  const color = id===null?'#fff1b8':colorsFor(id)[3];
  return `<svg class="nightArt" viewBox="0 0 400 356" aria-hidden="true">
    ${landscape(sky,id!==null)}
    ${signal && id===null?`<g transform="translate(200 160)">
      <circle r="104" fill="url(#starMist)"/>
      <circle stroke="#fae7bf" opacity=".55" stroke-dasharray="2 7" fill="none" r="79"/>
      <path fill="none" stroke="#e0f3ff" opacity=".55" stroke-width="1.5" d="M0-79L79 0L0 79L-79 0Z"/>
      ${row(4,i=>`<path transform="rotate(${i*90}) translate(0 -79) scale(1.6)" fill="#b7f6fd" d="${points}"/>`)}
      <path fill="#ffe394" transform="scale(5.8)" d="${points}"/><path fill="white" transform="scale(2.75)" d="${points}"/>
      </g>`:''}
    ${id===null?'':`<circle cx="200" cy="156" r="154" fill="url(#starMist)"/>
      <g transform="translate(200 158)"><g class="mythOrbit" stroke="${color}" fill="none">
       <circle r="114" opacity=".24"/><circle r="121" stroke-dasharray="2 11" stroke-width="2" opacity=".84"/>
       ${row(8,i=>`<path fill="${color}" transform="rotate(${i*45}) translate(0 -121)" d="${points}"/>`)}
      </g></g>
      <ellipse cx="200" cy="315" rx="86" ry="17" fill="url(#starMist)"/>
      <g transform="translate(84 46) scale(1.16)"><g class="mythRise"><g class="mythFloat">${guardian(id)}</g></g></g>`}
    </svg>`;
}

// Use HTML buttons over SVG lines to keep native touch targets and keyboard
// focus at every display width. Stars remain in the DOM between moves.
export function starControls(run) {
  const {stars} = chart(run.shape,run.mirror);
  return `<svg viewBox="0 0 400 356" class="skyLinks" aria-hidden="true"></svg>` +
    stars.map(([x,y],i)=>`<button class="skyStar" data-star="${i}" style="left:${x/4}%;top:${(y+26)/3.56}%">
    <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 0L28 17L45 24L28 30L24 48L20 30L3 24L20 17Z"/></svg>
    <b>${label(i)}</b></button>`).join('');
}

export function paintStars(root,run,tip) {
  const {stars,links} = chart(run.shape,run.mirror), path=run.path;
  const moves=available(run), from=path.at(-1);
  const line=(a,b,cls)=>`<line x1="${stars[a][0]}" y1="${stars[a][1]+26}" x2="${stars[b][0]}" y2="${stars[b][1]+26}" class="${cls}"/>`;
  root.querySelector('.skyLinks').innerHTML=unused(links,path).map(([a,b])=>line(a,b,'toTrace')).join('')+
    path.slice(1).map((b,i)=>line(path[i],b,'traced')).join('')+
    (tip!=null?line(from,tip,'hintLine'):'');
  root.querySelectorAll('[data-star]').forEach((button,i)=>{
    const state = from===i ? 'current' : moves.includes(i) ? 'reachable' : path.includes(i)?'visited':'waiting';
    button.className='skyStar '+state+(i===tip?' pointed':'');
    const desc = i===tip?'hint, go here':state==='reachable'?'connected, tap to trace':state;
    button.setAttribute('aria-label',`Star ${label(i)}, ${desc}`);
    button.setAttribute('aria-current',String(i===from));
  });
}
