// A postcard of the valley to share: the live map, the level and the wildlife count. Never amounts.

import { app } from './app.js';
import { sheet, toast, $ } from './ui.js';
import { shareImage } from './native.js';
import { clamp, plural } from './util.js';
import { ICON } from './catalog.js';
import { renderForest } from './screens/forest.js';

const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'display', 'visibility', 'transform', 'transform-origin', 'transform-box'];

// Copies the computed look of every element into inline styles, so the SVG renders the same as an image.
function inlineClone(src) {
  const clone = src.cloneNode(true);
  const a = src.querySelectorAll('*'), b = clone.querySelectorAll('*');
  for (let i = 0; i < a.length; i++) {
    const cs = getComputedStyle(a[i]);
    let st = '';
    for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v && v !== 'normal') st += `${p}:${v};`; }
    b[i].setAttribute('style', st);
    b[i].removeAttribute('class');
  }
  clone.removeAttribute('class');
  clone.removeAttribute('style');
  return clone;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

export async function makePostcard(map) {
  // The map is only painted while the forest tab is open; paint it now so its colours resolve.
  renderForest();
  const S = app.S, M = app.M, root = map.root;
  const W = 1080, H = 1350, SH = 860;
  const cw = 680, cx = clamp(map.view().cx, cw / 2 + 60, 1600 - cw / 2 - 60), x0 = cx - cw / 2;
  const css = getComputedStyle(root), v = k => css.getPropertyValue('--' + k).trim() || '#20344b';
  const far = inlineClone(root.querySelector('.layer.far svg'));
  const mid = inlineClone(root.querySelector('.layer.mid svg'));
  const main = inlineClone(root.querySelector('svg.main'));
  far.setAttribute('x', x0 - 110); far.setAttribute('y', 0); far.setAttribute('width', 900); far.setAttribute('height', 500);
  mid.setAttribute('x', x0 - 220); mid.setAttribute('y', 0); mid.setAttribute('width', 1100); mid.setAttribute('height', 500);
  main.setAttribute('x', 0); main.setAttribute('y', 0); main.setAttribute('width', 1600); main.setAttribute('height', 500);
  const night = root.classList.contains('night');
  const orb = root.querySelector('.orb');
  const ox = x0 + cw * clamp(parseFloat(orb.style.left || '70') / 100, 0.12, 0.88), oy = 30 + 300 * parseFloat(orb.style.top || '50') / 100;
  let stars = '';
  if (+css.getPropertyValue('--stars') > 0.3) {
    for (let i = 0; i < 46; i++) stars += `<circle cx="${(x0 + (i * 151) % cw).toFixed(1)}" cy="${(-80 + (i * 89) % 300).toFixed(1)}" r="${i % 3 ? 0.9 : 1.4}" fill="#fff6e0" opacity="${(0.5 + (i % 4) * 0.12).toFixed(2)}"/>`;
  }
  const sun = night
    ? `<circle cx="${ox}" cy="${oy}" r="11" fill="${v('sun')}"/><circle cx="${ox + 5}" cy="${oy - 3}" r="10" fill="${v('sky0')}"/>`
    : `<circle cx="${ox}" cy="${oy}" r="60" fill="${v('glow')}" opacity=".18"/><circle cx="${ox}" cy="${oy}" r="16" fill="${v('sun')}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${SH}" viewBox="${x0} -120 ${cw} 620" preserveAspectRatio="xMidYMax slice">
<defs><linearGradient id="pcSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v('sky0')}"/><stop offset=".6" stop-color="${v('sky1')}"/><stop offset=".86" stop-color="${v('sky2')}"/></linearGradient></defs>
<rect x="${x0 - 10}" y="-130" width="${cw + 20}" height="640" fill="url(#pcSky)"/>${stars}${sun}
${far.outerHTML}${mid.outerHTML}${main.outerHTML}
<rect x="${x0 - 10}" y="-130" width="${cw + 20}" height="640" fill="#8c857a" opacity="${(M.haze * 0.35).toFixed(2)}"/>
</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await loadImage(url);
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = cv.getContext('2d');
    g.fillStyle = '#0e181c';
    g.fillRect(0, 0, W, H);
    g.drawImage(img, 0, 0, W, SH);
    // logbook panel
    g.fillStyle = '#0e181c';
    g.beginPath();
    g.moveTo(0, SH - 34); g.arcTo(0, SH - 70, 36, SH - 70, 36); g.lineTo(W - 36, SH - 70); g.arcTo(W, SH - 70, W, SH - 34, 36); g.lineTo(W, H); g.lineTo(0, H);
    g.fill();
    await Promise.all(['600 30px Barlow', '700 60px Barlow', '400 28px Barlow', '700 54px "Space Mono"'].map(f => document.fonts.load(f).catch(() => null)));
    const L = M.level;
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#f0a45a';
    g.font = '400 26px "Space Mono", monospace';
    g.fillText('CH-04 // Timberline', 64, SH + 2);
    g.fillStyle = '#ece6d9';
    g.font = '700 60px Barlow, sans-serif';
    g.fillText(`Level ${L.n}: ${L.name}`, 64, SH + 82);
    const daysUnder = M.plantings.filter(p => p.kind === 'day').length;
    const stats = [[String(M.trees), M.trees === 1 ? 'tree grown' : 'trees grown'], [String(M.residents.length), 'species home'], [String(daysUnder), daysUnder === 1 ? 'day under budget' : 'days under budget']];
    stats.forEach(([n, l], i) => {
      const x = 64 + i * 330;
      g.fillStyle = i === 0 ? '#8fc49a' : '#ece6d9';
      g.font = '700 54px "Space Mono", monospace';
      g.fillText(n, x, SH + 196);
      g.fillStyle = '#a3b0ae';
      g.font = '500 27px Barlow, sans-serif';
      g.fillText(l, x, SH + 238);
    });
    g.fillStyle = '#8a9b9c';
    g.font = '400 27px Barlow, sans-serif';
    g.fillText('Every tree is a day I spent less than planned, or money I put away.', 64, H - 66);
    return await new Promise(r => cv.toBlob(r, 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function openShare(map) {
  let blob;
  try { blob = await makePostcard(map); } catch (e) { console.error(e); toast('Could not draw the postcard.'); return; }
  if (!blob) { toast('Could not draw the postcard.'); return; }
  const url = URL.createObjectURL(blob);
  sheet(`<h2>Postcard from the valley</h2><p class="sd">Your forest, level and wildlife. No amounts.</p>
<img class="postcard" src="${url}" alt="Postcard of your valley">
<div class="g2"><button class="btn gh" id="pcClose">Close</button><button class="btn pri" id="pcShare">${ICON.share}Share</button></div>`, api => {
    $('#pcClose', api.el).onclick = api.close;
    $('#pcShare', api.el).onclick = async () => {
      const r = await shareImage(blob, `My valley in Timberline: level ${app.M.level.n}, ${plural(app.M.trees, 'tree')}.`);
      if (r === 'downloaded') toast('Postcard saved to downloads.');
    };
  }, { label: 'Share postcard', onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000) });
}
