// Row and block builders shared by several screens.

import { esc, hhmm, dayLabel } from '../util.js';
import { ICON, COLOR } from '../catalog.js';

export function catIcon(c) {
  const col = COLOR[c] || COLOR.Other;
  return `<span class="ic" style="background:${col}1f;color:${col}">${ICON[c] || ICON.Other}</span>`;
}

// One ledger entry. `when` is 'time' inside a day group, or 'day' in mixed lists.
export function txRow(t, fmt, now, when = 'time', garden = '') {
  const meta = when === 'day' ? `${dayLabel(t.ts, now)}, ${hhmm(t.ts)}` : `${t.category}, ${hhmm(t.ts)}`;
  const tag = t.source === 'shared' ? '<span class="tag">shared</span>' : t.source === 'radio' ? '<span class="tag">radio</span>' : '';
  const sv = t.type === 'saving';
  return `<button class="tx" data-tx="${esc(t.id)}">${catIcon(t.category)}<span><span class="n">${esc(t.note)}${tag}</span><span class="m">${esc(meta)}${garden?' · '+esc(garden):''}</span></span><span class="v mono${sv ? ' sv' : ''}">${sv ? '+' : ''}${fmt(t.amount)}</span></button>`;
}

export const stamp = t => `CH-04 // ${hhmm(t)}`;

export function catBars(cats, total, fmt) {
  const rows = Object.entries(cats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return '<p class="empty">No spending in this window.</p>';
  const max = rows[0][1];
  return rows.map(([c, v]) => `<div class="cb"><span class="k"><i style="background:${COLOR[c] || COLOR.Other}"></i>${esc(c)}</span><span class="t"><b style="width:${(v / max * 100).toFixed(1)}%;background:${COLOR[c] || COLOR.Other}"></b></span><span class="v">${fmt(v)}${total ? ` <span class="muted">${Math.round(v / total * 100)}%</span>` : ''}</span></div>`).join('');
}
