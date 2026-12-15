import { ENDS, makeTrack, trace } from './rail.js';

// Coordinates line up in button SVGs and in the moving train's overlay.
const edge=[[32,0],[64,32],[32,64],[0,32]];
const names=['north','east','south','west'];
const point=(i,n,side)=>[i%n*64+edge[side][0],Math.floor(i/n)*64+edge[side][1]];
const section=(i,n,a,b)=>`${(a+2)%4===b?'L':'Q'+(i%n*64+32)+' '+(Math.floor(i/n)*64+32)+' '}${point(i,n,b).join(' ')}`;
const tree=`<path d="M32 12L20 31H25L15 44H29V51H35V44H49L39 31H44Z" fill="#426c56"/><path d="M32 12V44H15L25 31H20Z" fill="#75a075"/>`;
function tile(p) {
  if (p===-1) return tree;
  const [a,b]=ENDS[p], d='M'+edge[a].join(' ')+section(0,1,a,b);
  return `<g fill="none"><path d="${d}" stroke="#61453a" stroke-width="21" stroke-dasharray="4 5"/>
    <path d="${d}" stroke="#202c32" stroke-width="15"/><path d="${d}" stroke="var(--steel)" stroke-width="13"/>
    <path d="${d}" stroke="#473f3c" stroke-width="8"/><path d="${d}" stroke="#372921" stroke-width="8" stroke-dasharray="4 5"/></g>`;
}

export function layout(board) {
  const n=Math.sqrt(board.pieces.length);
  const {start,end}=makeTrack(board.seed,n);
  return `<div class="railBoard" style="--n:${n}">
    <span class="origin" style="top:${100*(start+.5)/n}%" aria-label="Start at row ${start+1}">➜</span>
    <span class="terminus" style="top:${100*(end+.5)/n}%" aria-label="Exit at row ${end+1}">★</span>
    ${board.pieces.map((p,i)=>p===-1 ? `<span class="exTree"><svg viewBox="0 0 64 64" aria-hidden="true">${tree}</svg></span>` : `<button data-rail="${i}"></button>`).join('')}
    <div class="railOverlay"></div></div>`;
}

export function paintBoard(root,board,hint=null) {
  const n=Math.sqrt(board.pieces.length);
  const {path,connected}=trace(board);
  for (const b of root.querySelectorAll('[data-rail]')) {
    const i=Number(b.dataset.rail), p=board.pieces[i], live=path.some(v=>v.cell===i);
    b.classList.toggle('linked',live);
    b.classList.toggle('aligned',i===hint);
    const row=Math.floor(i/n)+1, col=(i%n)+1;
    b.setAttribute('aria-label',`Row ${row}, column ${col}, ${ENDS[p].map(k=>names[k]).join(' to ')}${live?', on route':''}. Rotate clockwise`);
    b.innerHTML=`<svg viewBox="0 0 64 64" aria-hidden="true">${tile(p)}</svg>`;
  }
  const overlay=root.querySelector('.railOverlay');
  let motion='';
  if (connected && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const d='M'+point(path[0].cell,n,3).join(' ')+path.map(p=>section(p.cell,n,p.enter,p.exit)).join('');
    motion=`<svg viewBox="0 0 ${n*64} ${n*64}" aria-hidden="true"><g>
      <rect x="-16" y="-10" width="29" height="20" rx="5" fill="#d45032" stroke="#592a21" stroke-width="2"/>
      <rect x="-13" y="-8" width="12" height="16" rx="3" fill="#143e42" stroke="#ffca72"/>
      <circle cx="7" r="4.5" fill="#ffe088"/><animateMotion path="${d}" rotate="auto" dur="${Math.max(1.6,path.length*.34)}s" repeatCount="indefinite"/></g></svg>`;
  }
  overlay.innerHTML=motion;
  root.querySelector('[data-depart]').disabled=!connected;
  root.querySelector('.railStatus').textContent=connected ? 'Track connected. All aboard!' :
    hint!==null ? `Aligned row ${Math.floor(hint/n)+1}, column ${hint%n+1}. Follow the gold rails.` :
    path.length ? 'Follow the gold rails to the star on the right.' : 'Start at the arrow. Tap a track to turn it.';
}
