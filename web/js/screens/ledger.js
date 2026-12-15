// The ledger tab: month summary, category breakdown and every entry, grouped by day.

import { gardenButton } from './garden.js';
import { pocketById } from '../garden.js';
import { openWeek } from './cabin.js';
import { app } from '../app.js';
import { $, $$ } from '../ui.js';
import { esc, sod, dayLabel, MONL, plural } from '../util.js';
import { EXPENSE_CATS } from '../catalog.js';
import { txRow, catBars } from './common.js';

let H = {}, win = 7, filter = 'all', limit = 60;

export function initLedger(handlers) {
  H = handlers;
  $('#ledger').addEventListener('click', e => {
    if(e.target.closest('[data-act="gardens"]')) return H.gardens?.();
    const tx = e.target.closest('[data-tx]');
    if (tx) { H.entry?.(tx.dataset.tx); return; }
    if (e.target.closest('[data-week-letter]')) return openWeek();
    const w = e.target.closest('[data-w]');
    if (w) { win = +w.dataset.w; renderLedger(); return; }
    const f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; limit = 60; renderLedger(); return; }
    if (e.target.closest('[data-more]')) { limit += 60; renderLedger(); return; }
    if (e.target.closest('[data-log]')) H.log?.();
  });
}

export function renderLedger() {
  const S = app.S, M = app.M, el = $('#ledger');
  if (!S || !M) return;
  const fmt = v => app.fmt(v);
  const now = M.now;
  const monthTx = S.txns.filter(t => t.ts >= M.mStart && t.ts <= now + 6e4);
  const savedMonth = monthTx.filter(t => t.type === 'saving').reduce((s, t) => s + t.amount, 0);
  const left = M.monthBudget - M.monthSpent;
  const cats = win === 7 ? M.cat7 : M.cat30;
  const total = Object.values(cats).reduce((a, b) => a + b, 0);

  const list = S.txns.filter(t => filter === 'all' || t.type === filter);
  const shown = list.slice(0, limit);
  let groups = '', day = null, dayTotal = 0, rows = '';
  const flush = () => {
    if (day == null) return;
    groups += `<div class="dayh"><span>${esc(dayLabel(day, now))}</span><span>${dayTotal ? fmt(dayTotal) : ''}</span></div>${rows}`;
  };
  for (const t of shown) {
    const d = sod(t.ts);
    if (d !== day) {
      flush();
      day = d; rows = '';
      dayTotal = S.txns.filter(x => x.type === 'expense' && sod(x.ts) === d).reduce((s, x) => s + x.amount, 0);
    }
    rows += txRow(t, fmt, now, 'time', pocketById(S,t.pocket)?.name);
  }
  flush();

  el.innerHTML = `
<div class="ph"><h1>Ledger</h1><p>${MONL[new Date(now).getMonth()]}, ${plural(monthTx.length, 'entry', 'entries')} so far</p></div>
<div class="sum3">
  <div><b>${fmt(M.monthSpent)}</b><span>Spent this month</span></div>
  <div><b${left < 0 ? ' style="color:var(--ember)"' : ''}>${fmt(Math.abs(left))}</b><span>${left < 0 ? 'Over budget' : 'Left in budget'}</span></div>
  <div><b style="color:var(--sage)">${fmt(savedMonth)}</b><span>Saved this month</span></div>
</div>
${gardenButton(S,M)}
${S.trail && S.txns.length?'<button data-week-letter class="cbLedger">Read your weekly letter <span>7 days ›</span></button>':''}
<div class="blk">
  <div class="bh"><h3>Where it went</h3><div class="seg" role="group" aria-label="Window"><button data-w="7" class="${win === 7 ? 'on' : ''}" aria-pressed="${win === 7}">7 days</button><button data-w="30" class="${win === 30 ? 'on' : ''}" aria-pressed="${win === 30}">30 days</button></div></div>
  <div style="margin-top:10px">${catBars(Object.fromEntries(EXPENSE_CATS.map(c => [c, cats[c] || 0])), total, fmt)}</div>
</div>
<div class="filters" role="group" aria-label="Show">${[['all', 'All'], ['expense', 'Spending'], ['saving', 'Savings']].map(([k, n]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}" aria-pressed="${filter === k}">${n}</button>`).join('')}</div>
<div class="lglist">${groups || `<p class="empty">No entries here yet.</p><button class="btn pri" data-log style="margin-top:8px">Log an entry</button>`}</div>
${list.length > limit ? `<button class="more" data-more>Show ${Math.min(60, list.length - limit)} more</button>` : ''}`;
}

export const ledgerFocus = () => $$('#ledger [data-tx]')[0];
