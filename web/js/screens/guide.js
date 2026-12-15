// The field guide: species, the sighting journal and ranger patches.

import { collection } from './sky.js';
import { app } from '../app.js';
import { $, bar } from '../ui.js';
import { esc, dstr, hhmm, plural, clamp } from '../util.js';
import { ICON, ZONES } from '../catalog.js';
import { SPECIES, SPX, artSVG } from '../species.js';
import { PATCHES } from '../patches.js';
import { COVER_NAMES } from '../dispatch.js';
import { COVERS } from '../catalog.js';

let H = {}, tab = 'species';
const STATUS = { res: 'In the valley', gone: 'Moved off', locked: 'Not seen yet' };

export function initGuide(handlers) {
  H = handlers;
  $('#guide').addEventListener('click', e => {
    const t = e.target.closest('[data-gt]');
    if (t) { tab = t.dataset.gt; renderGuide(); return; }
    const keeper = e.target.closest('[data-keeper]');
    if (keeper) return H.sky?.(Number(keeper.dataset.keeper));
    if (e.target.closest('[data-sky-play]')) return H.sky?.();
    const sp = e.target.closest('[data-sp]');
    if (sp) { H.species?.(sp.dataset.sp); return; }
    const p = e.target.closest('[data-patch]');
    if (p) { H.patch?.(p.dataset.patch); return; }
    if (e.target.closest('[data-share]')) H.share?.();
  });
}
export function setGuideTab(t) { tab = t; }

export function renderGuide() {
  const S = app.S, M = app.M, el = $('#guide');
  if (!S || !M) return;
  const residents = M.residents.length;
  const earned = PATCHES.filter(p => S.patches[p.id]).length;
  const tabs = [['species', 'Species'], ['journal', 'Journal'], ['patches', 'Patches'], ['sky', 'Sky']];
  let body = '';
  if (tab === 'sky') body = collection(S.trail);
  else if (tab === 'species') {
    body = `<div class="grid">${SPECIES.map(sp => {
      const st = M.status[sp.id], [p, label] = sp.prog(M);
      return `<button class="sp ${st}" data-sp="${sp.id}"><span class="art">${artSVG(sp.id)}</span><h3>${esc(st === 'locked' ? 'Unknown tracks' : sp.name)}</h3><span class="lt">${esc(st === 'locked' ? zoneName(sp.zone) : sp.latin)}</span>
      <span class="pill ${st}"><i></i>${STATUS[st]}</span><span class="rl">${esc(sp.rule)}</span>${bar(st === 'res' ? 1 : clamp(p))}<span class="rl" style="margin-top:4px">${esc(st === 'res' ? 'Holding' : label)}</span></button>`;
    }).join('')}</div>`;
  } else if (tab === 'journal') {
    const list = S.sightings.slice(0, 80);
    body = list.length ? `<div style="margin-top:12px">${list.map(sg => {
      const sp = SPX[sg.species];
      const cv = COVERS.find(c => c.id === sg.cover);
      const where = sg.zone ? `${zoneName(sg.zone)}${cv ? `, in the ${COVER_NAMES[cv.kind]}` : ''}` : 'Seen from the tower';
      return `<button class="jrow" data-sp="${sg.species}" style="width:100%"><span class="ja">${artSVG(sg.species)}</span><span><b>${esc(sp.name)}${sg.scout ? ' <span class="tag">scout</span>' : ''}</b><span>${esc(where)}</span></span><time>${dstr(sg.ts)}<br>${hhmm(sg.ts)}</time></button>`;
    }).join('')}</div>`
      : `<p class="empty" style="margin-top:12px">No sightings yet. When an animal dashes across the valley, follow its tracks and tap the cover that moves.</p>`;
  } else {
    body = `<div class="patches">${PATCHES.map(p => {
      const got = S.patches[p.id];
      return `<button class="patch${got ? '' : ' no'}" data-patch="${p.id}" style="--pc:${p.color}"><span class="pb">${ICON[p.icon] || ICON.pine}</span><b>${esc(p.name)}</b><span>${got ? dstr(got) : 'Not yet'}</span></button>`;
    }).join('')}</div>`;
  }
  el.innerHTML = `
<div class="ph"><h1>Field guide</h1><p>${residents} of 12 species in the valley. ${plural(S.sightings.length, 'sighting')} logged, ${earned} of ${PATCHES.length} patches.</p></div>
<div class="seg" role="tablist" aria-label="Guide sections" style="margin-top:16px">${tabs.map(([k, n]) => `<button role="tab" data-gt="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>
${body}
<div class="sharecta"><button class="btn gh wide" data-share>${ICON.share}Share a postcard of your valley</button><p class="fine" style="text-align:center">The postcard shows your forest and wildlife. It never shows amounts.</p></div>`;
}

const zoneName = id => ZONES.find(z => z.id === id)?.name || '';
