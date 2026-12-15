// Small round travellers drawn in a 100-unit frame, at both ticket and
// portrait sizes. Every passenger wears the railway's teal neckerchief.
let serial=0;
const mirror = art => art+`<g transform="translate(100 0) scale(-1 1)">${art}</g>`;
const colors=[
  ['#ffca72','#f0813d','#a43e34','#703135','#ffe7c4','#57303a'],
  ['#fffbd2','#ffdc62','#ffac39','#af5a36','#fff9d6','#ffa635'],
  ['#ffe89f','#f4ad53','#c86e3f','#793a2b','#fff2df','#eed2a0'],
  ['#fffefa','#ddf5ff','#9ac6dc','#3d5776','#fffaf1','#9fcde5'],
  ['#ffdf9c','#d58c56','#a45b36','#6c3934','#fff4da','#955438'],
  ['#7c83a1','#464961','#282c45','#23273b','#fff6e5','#f7eedd'],
];
const outline=(c,w=1.6)=>`stroke="${c}" stroke-width="${w}"`;
function ears(id,fur,ink,cream) {
  const shell=`fill="${fur}" ${outline(ink)}`;
  if (id===1) return `<path ${shell} d="M40 24Q25 12 37 10Q44 10 48 16Q48 0 59 7Q66 11 54 24"/>`;
  if (id===3) return '';
  if (id===4) return mirror(`<path fill="none" stroke="#7a4736" stroke-width="5" stroke-linecap="round" d="M36 25Q23 17 32 5M28 17Q21 15 20 10"/>
    <path ${shell} d="M30 39Q3 42 3 18Q22 15 30 39"/><path fill="#ffa398" d="M24 34Q10 34 9 23Q20 21 24 34"/>`);
  const d=id===0?'M17 40Q2 30 8 13Q17 2 38 25':id===2?'M14 44Q6 26 9 9Q15-3 39 24':'M14 41Q10 27 15 8Q19 0 39 26';
  return mirror(`<path d="${d}" ${shell}/><path fill="${id===0 ? '#733941':'#f59995'}" stroke="${cream}" stroke-width="2.7" d="M18 35Q10 22 16 14Q22 11 33 26Z"/>`);
}
function markings(id,cream) {
  if (id===0) return mirror(`<path fill="#813134" d="M21 40Q36 34 42 47L31 70Q20 65 21 40Z"/>
    <path fill="${cream}" d="M10 56Q19 50 25 40L21 51L31 46Q22 61 27 67L18 64Z"/>
    <path fill="${cream}" d="M24 36Q26 28 36 32Q39 36 35 37Z"/>`);
  if (id===1) return `<path fill="${cream}" d="M12 56Q23 52 28 59Q50 71 72 59Q77 52 88 56Q81 76 50 73Q19 76 12 56"/>`;
  if (id===3) return mirror('<g fill="#9bb9d2"><circle cx="32" cy="35" r="2.2"/><circle cx="25" cy="38" r="1.3"/></g>');
  if (id===4) return mirror(`<g fill="${cream}"><ellipse cx="34" cy="30" rx="3.6" ry="2.3"/><circle cx="25" cy="34" r="2.3"/><circle cx="42" cy="34" r="1.6"/></g>`);
  return `<path fill="${cream}" d="M12 57Q38 70 46 35Q50 18 54 35Q62 70 88 57Q82 74 50 74Q18 74 12 57"/>`+
    mirror(`<path d="M28 36Q30 34 34 35" stroke="${cream}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`);
}
function features(id,cream) {
  const eyes=[33,67].map(x=>`<g transform="translate(${x} 48)"><g class="paxEye">
    <ellipse cy=".3" rx="6.8" ry="8.3" fill="#fff4d0"/>
    <ellipse rx="6.5" ry="7.6" fill="#211a2c"/>
    <path d="M-5 3Q0 7 5 3C4 8-4 8-5 3" fill="${id===3 || id===5 ? '#77c9da':'#e19758'}"/>
    <circle cx="-1.9" cy="-3" r="2.6" fill="white"/><circle cx="2.5" cy="1.7" r="1.1" fill="#fff8de"/>
    </g></g>`).join('');
  const blush=mirror(`<ellipse cx="23" cy="57" rx="7.2" ry="4" fill="#ff9192" opacity=".85"/>
    <path d="M21 56l-1 2m5-2-1 2" stroke="#ffe1c7" stroke-linecap="round"/>`);
  const mouth = id===1 ? '<path fill="#ff9847" stroke="#c4602b" stroke-width="1.3" d="M39 56Q50 47 61 56Q51 67 39 56Z"/><path d="M41 56Q50 58 59 56" stroke="#b6552d" fill="none"/><ellipse cx="47" cy="54" rx="3" ry="1" fill="#ffe7a2"/>' :
    `<ellipse cx="50" cy="59" rx="15" ry="10" fill="${cream}"/>
     <path d="M45 53Q50 51 55 53Q54 57 50 57.5Q46 57 45 53" fill="${id===5?'#e7837b':'#432434'}"/>
     <path d="M47 53.8h1.6" stroke="#ffb6ae" stroke-linecap="round"/>
     ${id===2?'<path d="M46 60Q47 72 53 65L54 60" fill="#ff929f" stroke="#683541"/>':''}
     <path fill="none" d="M50 57v2Q46 64 44 60M50 59Q54 64 56 60" stroke="#522537" stroke-linecap="round" stroke-width="1.45"/>
     ${id===3||id===5 ? mirror('<path d="M37 58L16 55M37 61L14 63" stroke="#794458" opacity=".58" fill="none" stroke-width="1.1"/>'):''}`;
  return blush+eyes+mouth;
}
export function passenger(id) {
  const [light,mid,dark,ink,cream,paw]=colors[id];
  const uid='pax'+ ++serial, fur='url(#'+uid+')';
  const body=`<ellipse cx="50" cy="73" rx="26" ry="21" fill="${fur}" ${outline(ink)}/>
    <ellipse cx="50" cy="79" rx="17" ry="14" fill="${cream}"/>
    ${mirror(`<g transform="rotate(-19 32 87)"><ellipse cx="32" cy="87" rx="9.5" ry="8.8" fill="${paw}" ${outline(ink,1.4)}/>
      <ellipse cx="32" cy="88" rx="4.7" ry="3.8" fill="${id===1?'#ffc963':'#ffa6a1'}"/></g>`)}
    <path d="M29 68Q13 69 11 80L30 77M24 65Q50 72 76 65L70 73L50 81L30 74Z" fill="#249486" stroke="#24545e" stroke-width="1.55"/>
    <circle cx="50" cy="77" r="4.7" fill="#ffce63" stroke="#995537"/><circle cx="49" cy="76" r="1.7" fill="#fff4bb"/>
    ${mirror(`<ellipse cx="33" cy="77" rx="10" ry="6.7" transform="rotate(31 33 77)" fill="${id===0?paw:fur}" ${outline(ink,1.3)}/>`)}`;
  const tail=id===0 ? `<path d="M57 84Q83 84 78 61Q81 46 91 51Q106 66 89 85Q75 95 57 91Z" fill="${fur}" ${outline(ink)}/><path fill="#793b36" d="M77 74L95 77L92 83L73 80ZM83 57L95 54L97 63L83 64Z"/>` :
    id===3 ? `<path ${outline(ink)} fill="${fur}" d="M59 81Q79 80 87 66Q94 58 95 69L87 78Q102 78 89 86Q79 91 59 90"/>` : '';
  const face='M50 18C73 18 81 30 86 44C94 65 76 73 50 73C24 73 6 65 14 44C19 30 27 18 50 18Z';
  const cap=id===2 || id===5 ? atCap(id===2?26:-19) : '';
  return `<g class="pax pax${id}" stroke-linejoin="round">
    <defs><radialGradient id="${uid}" cx=".42" cy=".16" r=".88"><stop stop-color="${light}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>
    ${tail}${body}
    <g transform="rotate(${[-3,5,3,-5,3,-3][id]} 50 55)">
      ${ears(id,fur,ink,cream)}<path d="${face}" fill="${fur}"/>${markings(id,cream)}<path d="${face}" fill="none" ${outline(ink)}/>
      ${features(id,cream)}${cap}
    </g></g>`;
}

function atCap(angle) {
  return `<g transform="translate(${angle>0?59:40} 17) rotate(${angle})">
    <path d="M-14 3Q-24-8-12-9Q0-16 14-9Q23-7 14 4Z" fill="#235564" stroke="#193448" stroke-width="1.7"/>
    <path d="M-13 0H14V4H-13Z" fill="#ef8357"/><path d="M-13 4H14Q4 13-13 4" fill="#182d43" stroke="#f9cc72"/>
    <circle cy="-3.7" r="3.3" fill="#ffcd60"/></g>`;
}

export const portrait = id => `<svg aria-hidden="true" viewBox="0 0 100 100">${passenger(id)}</svg>`;
