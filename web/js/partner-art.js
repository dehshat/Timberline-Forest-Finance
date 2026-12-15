// One 96-unit rig is used on the ridge, in portraits and at camp. Keep the
// eyes, muzzle and ear bases in place as the companion grows. Each SVG needs
// its own paint IDs because several versions can be on screen at once.
let serial = 0;
const both = part => part + `<g transform="translate(96 0) scale(-1 1)">${part}</g>`;
const put = (x,y,r,s,part) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${part}</g>`;
const tones = {
  marten: {
    ink:'#783635', fur:['#ffd18b','#ff9e46','#dc592c'], tips:['#fff3bf','#ffc05b','#ff7544'], bib:'#fff1d5',
    feet:'#9c4633', toe:'#d6744c', band:['#79edcb','#229e8a','#176662'], lining:'#c8574b',
  },
  pika: {
    ink:'#78472e', fur:['#ffdeaa','#efb469','#c27a47'], tips:['#eff9a0','#a2d14d','#469960'], bib:'#fff2cd',
    feet:'#bd6b3e', toe:'#f6c88b', band:['#d7eb8a','#84b94f','#3a8955'], lining:'#db8163',
  },
  kingfisher: {
    ink:'#163e61', fur:['#92f2fb','#41bfdc','#2675b4'], tips:['#acefff','#72cafa','#517bdb'], bib:'#fff5d6',
    feet:'#e68237', toe:'#ffb239', band:['#ff9979','#e94c44','#ad3651'], lining:'#194c82',
  },
};
const seasonal = {
  marten: ['#ffe4a9','#ffb777','#ee795b'],
  pika: ['#ffefca','#ffcc80','#df8b60'],
  kingfisher: ['#bdfaff','#81d6ff','#6386da'],
};

function paint(id,n) {
  const sky=n===5, base=tones[id];
  const k='friend'+(++serial)+'-';
  const glow=(key,stops,cy='.2')=>`<radialGradient id="${k+key}" cx=".42" cy="${cy}" r=".8">
    ${stops.map((v,i)=>`<stop offset="${[0,.53,1][i]}" stop-color="${v}"/>`).join('')}</radialGradient>`;
  const defs=`<defs>
    ${glow('fur',sky?seasonal[id]:base.fur)}
    ${glow('tips',sky?['#fff9eb','#baf6fe','#9984e9']:base.tips)}
    ${glow('band',sky?['#abaafc','#7973db','#51498d']:base.band)}
    ${glow('bib',['#fffcf1','#fff5df',base.bib])}
    ${glow('ear',['#ffb28f','#fd977e',base.lining],'.78')}
    ${glow('blush',['#ff8585','#ff9c83','#ffb497'],'.5')}
    <linearGradient id="${k}eye" x2="0" y2="1"><stop stop-color="#241520"/><stop offset=".6" stop-color="#3a2730"/><stop offset="1" stop-color="${id==='kingfisher'?'#4874a7':'#945043'}"/></linearGradient>
  </defs>`;
  const ref=key=>`url(#${k+key})`;
  return {...base,defs,sky,fur:ref('fur'),tips:ref('tips'),band:ref('band'),bib:ref('bib'),eye:ref('eye'),ear:ref('ear'),blush:ref('blush')};
}

const spark = '<path d="M0-6Q.8-.8 5 0Q.8.8 0 6Q-.8.8-5 0Q-.8-.8 0-6Z" fill="#fff4ae" stroke="#fff7cf" stroke-width=".5"/>';
const heart = '<path fill="#ff8883" stroke="#c3525c" stroke-width=".8" d="M0-2C-4-8-10 0 0 5C10 0 4-8 0-2"/><ellipse cx="-2.4" cy="-2" rx="1.2" ry=".7" fill="#fff5e2"/>';
const petal = `<g fill="#fff9e2" stroke="#d88b49" stroke-width=".6">${Array.from({length:6},(_,i)=>`<ellipse cy="-4.3" ry="4.4" rx="3.1" transform="rotate(${i*60})"/>`).join('')}</g><circle r="3.6" fill="#ffba3b" stroke="#f99c22" stroke-width=".7"/><ellipse cx="-1" cy="-1" rx="1.4" ry=".9" fill="#fff58f"/>`;
const flame = '<path d="M0 8Q-12 6-6-5Q-5-1-3-2Q1-4 0-12Q6-9 5-4L7-6Q12 5 0 8" fill="#ff8550" stroke="#ae4b33" stroke-width="1"/><path d="M0 7Q-6 5-2 0L0 1L2-5Q9 5 0 7" fill="#ffdd65"/><ellipse cy="4" rx="1.7" ry="2.5" fill="#fff6c0"/>';
const drop = '<path d="M0-10C-1-5-9-2-7 4C-5 11 5 11 7 4Q9 .5 0-10Z" fill="#7ce8ff" stroke="#537acd"/><path d="M-6 3Q-2 8 6 1Q5 8 0 8Q-5 7-6 3Z" fill="#5471d6"/><ellipse cx="-2.5" cy="0" rx="1.6" ry="2.7" fill="#fff"/>';
const tinyMoon = '<path d="M3-9A9.5 9.5 0 1 0 9 4Q-5 5 3-9" fill="#ffe68c" stroke="#cc7c48" stroke-width=".8"/>'+put(5,-4,20,.83,spark);
const emblems={marten:flame,pika:petal,kingfisher:drop};

function face(c,bird,pika) {
  // Low, wide-set eyes with two catchlights. Highlights are kept on the
  // same side, as if both eyes are lit by the campfire.
  const y=bird?46:47, dx=pika?16.6:15.8;
  const eyes=[48-dx,48+dx].map(x=>put(x,y,0,1,`<g class="${x<48?'leftEye':'rightEye'}"><g class="campEye">
    <ellipse cy=".5" rx="6.35" ry="7.45" fill="#fff4dc" opacity=".8"/>
    <ellipse cy="-.1" rx="6.05" ry="7.15" fill="${c.eye}" stroke="#321d2b" stroke-width=".75"/>
    <ellipse cy="-1.45" rx="4.9" ry="5.3" fill="#241b2b"/>
    <path d="M-3.8 3.4Q0 6.8 3.8 3.4Q2.4 6.1 0 6Q-2.4 6-3.8 3.4Z" fill="${bird?'#94f5ff':'#ffcc8d'}"/>
    <circle cx="-2.1" cy="-3.25" r="2.25" fill="white"/><circle cx="2.5" cy="1.6" r="1.12" fill="#fff8e6"/>
    </g>
    <path class="campLid" display="none" d="M-5.4 1Q0-5 5.4 1" stroke="#533039" fill="none" stroke-linecap="round" stroke-width="2.3"/>
    <path class="dreamLid" display="none" d="M-5.4 0Q0 5.5 5.4 0" stroke="#533039" fill="none" stroke-linecap="round" stroke-width="2.1"/></g>`)).join('');
  const cheeks=both(`<ellipse cx="23.6" cy="54" rx="6.6" ry="3.65" fill="${c.blush}" opacity=".86"/>
    <path stroke-linecap="round" stroke="#ffddc3" d="M21.5 53l-1 1.5m4-1.5-1 1.5"/>
    <path d="M28 35Q30 33 33 34" fill="none" stroke="${bird?'#f2fff5':'#fff0c3'}" stroke-width="2.2" stroke-linecap="round"/>`);
  const mouth=bird?`<path d="M40.8 51Q48 44.3 55.2 51Q48 61.8 40.8 51Z" fill="#ffb243" stroke="#bb642e" stroke-width="1.1"/>
    <path d="M41.2 51.4Q47 53.1 54.8 51.4Q48 60.7 41.2 51.4" fill="#e07a2b"/>
    <ellipse cx="46" cy="49.6" rx="2" ry="1" fill="#ffe38d"/>`:
    `<path d="M44.45 50Q48 48.25 51.55 50Q52 52.5 48 53.5Q44 52.5 44.45 50" fill="#482537"/>
    <path d="M45.9 50.4l1.3-.15" stroke="#d49186" stroke-width=".8" stroke-linecap="round"/>
    ${pika?'<path class="purr" d="M45.6 55H50.4V57.8Q48 59.8 45.6 57.8Z" fill="#fff" stroke="#914a38" stroke-width=".7"/>':''}
    <g class="purr" fill="none" stroke="#572839" stroke-linecap="round" stroke-width="1.22"><path d="M48 53v1.7Q45 57.9 43.3 55M48 54.7Q51 57.9 52.7 55"/></g>`;
  const smile=bird ? `<path d="M41 51Q48 53 55 51Q48 64 41 51Z" fill="#782c39"/><path d="M44.5 55Q48 53 51.5 55Q48 59.5 44.5 55Z" fill="#ff9a96"/>` : `
    <path d="M43 54Q48 55.5 53 54Q53 61.6 48 61.5Q43 61.6 43 54" fill="#6a2937" stroke="#512c36" stroke-width="1.2"/>
    <path d="M44.6 58Q48 56 51.4 58Q48 63.8 44.6 58" fill="#ff92a3"/>`;
  return `${cheeks}${eyes}${mouth}<g class="delighted" display="none">${smile}</g>`;
}

function ears(c,pika,n) {
  const fill=n>=4?c.tips:c.fur;
  return both(`<g class="${pika?'pikaEars':'martenEar'}">
      ${pika ? `<circle cx="22.8" cy="24" r="15" fill="${fill}" stroke="${c.ink}" stroke-width="1.55"/>
        <circle cx="22.8" cy="24" r="10" fill="${c.ear}" stroke="#fff3d7" stroke-width="1.35"/>
        <path d="M13 18Q16 11 24 12" fill="none" stroke="#fff8dd" stroke-width="2.3" stroke-linecap="round"/>` :
        `<path fill="${fill}" stroke="${c.ink}" stroke-width="1.55" d="M13.5 38C6 29 6 11 13.3 7.7Q26 2.9 39 21L23 39Z"/>
        <path d="M17 34Q10 20 15.2 14Q21 10 32 24Z" fill="${c.ear}" stroke="#ffdfad" stroke-width="2.4"/>
        <path d="M13 29L14 35L22 28L21 33L29 26Q23 27 22 22L19 29L17 24L17 30Z" fill="#fff1d4"/>`}
    </g>`);
}

function head(c,n,id) {
  const bird=id==='kingfisher', pika=id==='pika';
  const extras=bird ? `<path d="M26 25C16 25 9 14 12 12Q24 10 34 17C28 11 30 5 32 5C41 5 53 11 57 19" fill="${c.tips}" stroke="${c.ink}" stroke-width="1.5"/>` : ears(c,pika,n);
  let markings;
  if (bird) {
    markings=`<path d="M12 47Q33 58 48 39Q63 58 84 47Q84 68 48 68Q12 68 12 47" fill="${c.bib}"/>
      ${both(`<path d="M11.6 43C11 36 21 37 25 39Q37 35 42 46Q28 40 22 48Q14 47 11.6 43" fill="#215582"/>
        <path fill="#b5f7f3" d="M19 30Q25 21 35 23Q33 32 19 30M29 31Q33 24 40 25Q40 31 29 31"/>`)}
      <path fill="#ffb95b" d="M27 65Q48 70 69 65Q47 75 27 65Z"/>`;
  } else if (pika) {
    markings=`<path d="M12.5 49Q14 44 21 47Q30 54 40 50Q48 44 56 50Q66 54 75 47Q82 44 83.5 49Q84 68 48 68Q12 68 12.5 49Z" fill="${c.bib}"/>
      ${both('<circle cx="18" cy="40" r="1.5" fill="#ffe7b0"/><circle cx="20" cy="36" r="1.1" fill="#ffe7b0"/>')}`;
  } else {
    markings=`<path d="M12 45Q17 42 24 47Q33 51 40 48Q48 43 56 48Q63 51 72 47Q79 42 84 45Q86 68 48 68Q10 68 12 45" fill="${c.bib}"/>
      ${both('<path d="M15 46Q16 39 25 39Q22 42 22 46Q17 44 15 46" fill="#af4835"/><path d="M19 43l-5 1 4-4" fill="#af4835"/>')}
      <path d="M35 22Q39 28 44 28L48 33Q53 27 61 22Q57 29 54 32Q50 37 48 42Q45 36 41 33Z" fill="#fff0c8" opacity=".78"/>`;
  }
  const silhouette='M48 14C65 14 77 20 81.8 35C83.4 40 87 44 86 50C85 62 72 68.5 48 68.5C24 68.5 11 62 10 50C9 44 12.6 40 14.2 35C19 20 31 14 48 14Z';
  const tuft=bird? '' : `<path d="M36 16Q32 12 34 10Q41 8 47 14Q48 9 53 9Q53 13 59 15" fill="${c.fur}" stroke="${c.ink}" stroke-width="1.5" stroke-linejoin="round"/>
     <path d="M34 14Q40 10 47 16L53 12L60 17Q43 24 34 14Z" fill="${pika?'#ffdeaa':'#ffd18b'}" opacity=".8"/>`;
  const tilt = bird ? -5 : pika ? 4 : -2;
  return `<g class="campHead" transform="rotate(${tilt} 48 52)">${extras}<path fill="${c.fur}" d="${silhouette}"/>${markings}
    <path fill="none" stroke="${c.ink}" stroke-width="1.55" d="${silhouette}"/>
    ${tuft}${face(c,bird,pika)}${headdress(c,n,id)}</g>`;
}

function headdress(c,n,id) {
  const sprig=`<path fill="none" stroke="#508144" stroke-width="2.1" stroke-linecap="round" d="M-1 1Q0-8 7-12"/>
    <path fill="${c.tips}" stroke="#54833f" d="M2-6Q2-18 15-16Q15-6 2-6ZM0-3Q-12-5-10-14Q-1-15 0-3Z"/>`;
  if(n===1) return id==='pika'?put(55,17,3,.88,sprig):'';
  if(n===2) return put(48,16,-11,1,`<path d="M-26 1Q-28-9-12-11Q-9-18 2-13Q18-16 23-7Q29 3 17 5Q-3 0-22 6Z" fill="${c.band}" stroke="${c.ink}" stroke-width="1.4"/>
    <path d="M-23 3Q-17-3 9 0C33 4 13 11 8 9Q-4 4-23 6Z" fill="#ffe5ab" stroke="#984c31" stroke-width="1.2"/>
    <path d="M1-12Q1-9 0-6M-5-6L-12-7" fill="none" stroke="#fff" opacity=".48" stroke-width="1.4" stroke-linecap="round"/>
    ${put(16,-2,14,.44,petal)}`);
  const emblem=emblems[id];
  if(n===3){
    if(id==='pika') return put(62,19,6,1,sprig)+put(64,19,6,1.07,petal)+put(55,21,0,.48,petal);
    if(id==='marten') return put(62,18,24,1.27,flame)+put(74,14,22,.65,spark)+put(53,24,0,.53,spark);
    return `<path fill="${c.tips}" stroke="${c.ink}" stroke-width="1.2" d="M52 17Q68-4 86 7Q85 13 72 16Q78 16 80 21Q73 29 58 23Z"/>`+put(60,18,21,.93,drop)+put(78,8,0,.65,spark);
  }
  const rim=`<path d="M16 26Q48 7 80 26" stroke="#9b5433" stroke-width="4.1" fill="none"/><path d="M16 26Q48 7 80 26" stroke="#ffe383" stroke-width="2.6" fill="none"/>
    ${both(put(20,23,-12,.68,n===5?spark:emblem)+put(29,19,-8,.42,petal))}`;
  if(n===4) return rim+both(put(36,16,-20,.71,emblem))+put(48,13,0,1.1,emblem)+put(48,23,0,.62,spark);
  return rim+both(put(35,18,-14,.64,emblem))+put(48,18,15,1.12,tinyMoon)+
    '<ellipse cx="48" cy="2" rx="22" ry="4.3" fill="none" stroke="#ffd780" stroke-width="2.4"/><ellipse cx="48" cy="1.5" rx="22" ry="4.3" fill="none" stroke="#fffbe6" stroke-width=".95"/>'+put(30,4,0,.7,spark);
}

function tail(c,n,id) {
  if(id==='marten')return `<g class="martenTail">
    <path d="M51 82Q70 90 70 67C69 48 85 49 89 36C99 44 96 78 81 86Q69 96 51 90Z"
       fill="${c.fur}" stroke="${c.ink}" stroke-width="1.5"/>
    <path d="M71 66C70 49 86 50 89 37Q96 45 93 65L88 62L88 69L81 64L78 69Z" fill="${n>=3?c.tips:c.bib}"/>
    ${n>=3?put(87,51,20,.64,spark):''}</g>`;
  if(id==='pika')return `<circle cx="71" cy="77" r="9" fill="${c.bib}" stroke="${c.ink}" stroke-width="1.4"/>`;
  return `<path fill="${c.tips}" stroke="${c.ink}" stroke-width="1.5" d="M54 76C81 78 83 59 90 61Q95 69 79 78Q99 80 79 86L59 88Z"/>`;
}

function wings(c,n) {
  if(n<4) return '';
  return both(`<g class="tinyWings">
   <path fill="${c.tips}" stroke="${c.sky?'#714eab':c.ink}" stroke-width="1.3" d="M34 63C20 68 9 49 3 51Q-3 58 10 67C-1 67 3 78 16 78Q6 83 21 86Q36 83 34 63Z"/>
   <path fill="none" stroke="${c.bib}" stroke-width="2.2" stroke-linecap="round" d="M8 58Q16 69 24 69M11 72Q15 75 21 75"/>
   ${c.sky?put(12,66,7,.72,spark):''}</g>`);
}

function coat(c,n,id) {
  const bird=id==='kingfisher';
  const puff=`<path d="M20 57L76 57Q82 77 68 86Q48 96 28 86Q14 77 20 57Z" fill="${c.fur}" stroke="${c.ink}" stroke-width="1.45"/>
    <ellipse cx="48" cy="76" rx="18" ry="13.6" fill="${bird?'#ffb04d':c.bib}"/>
    ${both(`<g transform="translate(32 85) rotate(-22)">
      <ellipse rx="9.1" ry="8.4" fill="${c.feet}" stroke="${c.ink}" stroke-width="1.4"/>
      <ellipse cx="-1" cy="-.8" rx="7.4" ry="6.6" fill="${c.toe}"/>
      ${bird ? '<path d="M-3 1v4M1 1v4" stroke="#cf7129" stroke-width="1.5" stroke-linecap="round"/>' :
        '<g fill="#ffc3a7"><ellipse cy="1.2" rx="3.8" ry="2.7"/><circle cx="-4.8" cy="-2" r="1.15"/><circle cx="-1.3" cy="-3.6" r="1.15"/><circle cx="2.5" cy="-2.9" r="1.15"/></g>'}
    </g>`)}`;
  const rucksack=n===2?`<rect x="10" y="57" width="25" height="26" rx="6" fill="#ac5b35" stroke="#663229" stroke-width="1.5"/>
    <rect x="10.5" y="58" width="23" height="14" rx="5" fill="#eda45e" stroke="#824432" stroke-width="1.2"/>
    <rect x="14" y="68" width="5.2" height="8.5" rx="2" fill="#ffdb83"/>`:'';
  const scarf=`<path d="M26 63Q12 64 13 76Q23 76 32 72" fill="${c.band}" stroke="${c.ink}" stroke-width="1.3"/>
    <path d="M24 58H72Q76 69 63 71Q57 74 48 76Q24 73 24 66Z" fill="${c.band}" stroke="${c.ink}" stroke-width="1.3"/>
    <path d="M26 65Q48 73 69 65" stroke="#fff" stroke-width="1.7" fill="none" opacity=".46"/>`;
  const arms=both(`<g class="cuddlePaw ${bird?'reedWing':''}">
    <path d="M25 65Q30 64 39 71C45 80 35 82 30 79Q18 73 25 65" fill="${bird?c.fur:c.feet}" stroke="${c.ink}" stroke-width="1.3"/>
    <path fill="${bird?'#a3ecfc':c.toe}" d="M29 67Q46 69 38 77Q32 80 27 72Q26 68 29 67"/>
    <path d="M36 76l2 1M33 78l1.5 1" stroke="${c.ink}" stroke-linecap="round" opacity=".58"/></g>`);
  const trim=n>=3?both(put(30,67,-18,.49,n===5?spark:emblems[id])):'';
  const badge=n===5?tinyMoon:n>=3?emblems[id]:heart;
  return `${tail(c,n,id)}${wings(c,n)}${rucksack}${puff}${scarf}${arms}${trim}${put(48,73,0,n <= 2 ? .83 : .65,badge)}`;
}

const tokens = {
  pet:put(48,77,14,1.04,petal),
  feed:put(48,78,-14,1,'<circle r="8.3" fill="#f04d5a" stroke="#863648"/><ellipse cx="-2.4" cy="-3" rx="2.3" ry="1.6" fill="#ffcccc"/><path d="M0-7Q1-14 10-11Q7-5 0-7" fill="#7ac656" stroke="#4f813e"/>'),
  play:put(48,78,27,1,'<circle r="9" fill="#8adccf" stroke="#37627a"/><path d="M-9 0A9 9 0 0 1 9 0" fill="#f98462"/><path d="M-9 0H9" stroke="#fff3c7" stroke-width="3.5"/><circle r="3.1" fill="#ffd46d" stroke="#885253"/>'),
  rest:put(48,77,0,1,'<path fill="#ffdd77" stroke="#ba7731" stroke-width="1.2" d="M0-9L3-3L10-2L5 3L6 9L0 6L-6 9L-5 3L-10-2L-3-3Z"/>'+put(-1,-1,0,.53,spark)),
};

export function partner(id,n=1,gift=null) {
  const c=paint(id,n);
  const sky=c.sky;
  return `<g class="pal pal-${id} look${n}" stroke-linejoin="round">
    ${c.defs}${sky ? '<g transform="translate(48 48) scale(.92) translate(-48 -46)">':''}
    ${coat(c,n,id)}${head(c,n,id)}
    ${gift ? `<g class="palGift gift-${gift}">${tokens[gift]}</g>` : ''}
    ${sky?both(put(8,39,-10,.9,spark)+put(13,77,23,.56,spark))+'</g>':''}
    </g>`;
}
