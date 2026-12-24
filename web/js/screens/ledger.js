// Timberline v6 — Tab 4: Ledger (Deposit History, Streak Calendar, Analytics & JSON Backup)

import {
  formatMoney,
  getActiveGoal,
  computeAnalytics,
} from '../finance-engine.js';
import { iconSvg } from '../art-svg.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let currentFilter = 'all';

export function renderLedgerScreen(container, state, actions) {
  const goal = getActiveGoal(state);
  const cur = goal?.currency || state.settings.currency || 'INR';
  const analytics = computeAnalytics(state, goal);

  const txns = (state.transactions || []).filter(t => {
    if (currentFilter === 'all') return true;
    return t.type === currentFilter;
  });

  const calHtml = analytics.calendarDays.map(d => `
    <div class="cal-cell ${d.active ? 'is-active' : ''} ${d.hasTemptation ? 'has-shield' : ''} ${d.isToday ? 'is-today' : ''}"
      title="${d.date}${d.total ? ` · ${formatMoney(d.total, cur)}` : ''}">
      <span>${d.dayNum}</span>
    </div>
  `).join('');

  const txRowsHtml = txns.length ? txns.slice(0, 60).map(t => {
    const goalName = state.goals.find(g => g.id === t.goalId)?.name || 'Savings Goal';
    const isTempt = t.type === 'temptation';
    const dateStr = new Date(t.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `
      <div class="tx-row">
        <div class="tx-icon ${isTempt ? 'is-tempt' : 'is-dep'}">
          ${isTempt ? iconSvg('shield') : iconSvg('plus')}
        </div>
        <div class="tx-main">
          <strong>${esc(t.note)}</strong>
          <span>${esc(goalName)} · ${dateStr}${t.pctDelta > 0 ? ` · +${t.pctDelta}%` : ''}${isTempt && !t.addedToGoal ? ' · Shield only' : ''}</span>
        </div>
        <div class="tx-amt ${isTempt ? 'is-tempt' : 'is-dep'}">
          +${formatMoney(t.amount, t.currency || cur)}
        </div>
      </div>
    `;
  }).join('') : `
    <div class="empty-inline">
      <p>No entries logged yet. Use <strong>+ Deposit Savings</strong> or <strong>+ Resisted Temptation</strong> on the Camp tab.</p>
    </div>
  `;

  container.innerHTML = `
    <div class="screen-pad">
      <header class="page-head">
        <div>
          <span class="eyebrow">FINANCIAL LEDGER</span>
          <h1>Savings Analytics</h1>
        </div>
        <span class="streak-chip">${iconSvg('flame')} ${analytics.streak}d streak</span>
      </header>

      <!-- KPI Analytics Grid -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <span>Total Saved</span>
          <strong>${formatMoney(analytics.totalSavedAll, cur)}</strong>
        </div>
        <div class="kpi-card">
          <span>Temptations Resisted</span>
          <strong>${analytics.totalTemptationsCount} <small>(${formatMoney(analytics.totalTemptationsValue, cur)})</small></strong>
        </div>
        <div class="kpi-card kpi-wide">
          <div>
            <span>Projected Goal Completion</span>
            <strong>${analytics.projectedDate || 'Log deposits to calculate pace'}</strong>
          </div>
          <small>${analytics.dailyPace > 0 ? `Pace: ${formatMoney(analytics.dailyPace, cur)}/day` : (goal ? `Target: ${goal.deadline}` : '')}</small>
        </div>
      </section>

      <!-- 28-Day Savings Streak Calendar -->
      <section class="section-block">
        <div class="section-head">
          <h3>28-Day Savings Streak Calendar</h3>
          <span>Green = Saved · Ring = Shield</span>
        </div>
        <div class="cal-grid">${calHtml}</div>
      </section>

      <!-- Deposit & Temptation History -->
      <section class="section-block">
        <div class="section-head">
          <h3>Activity History</h3>
          <div class="seg-pills">
            <button type="button" class="${currentFilter === 'all' ? 'on' : ''}" data-filter="all">All</button>
            <button type="button" class="${currentFilter === 'deposit' ? 'on' : ''}" data-filter="deposit">Deposits</button>
            <button type="button" class="${currentFilter === 'temptation' ? 'on' : ''}" data-filter="temptation">Resisted</button>
          </div>
        </div>
        <div class="tx-list">${txRowsHtml}</div>
      </section>

      <!-- Settings & Local JSON Backup -->
      <section class="section-block settings-card">
        <div class="section-head">
          <h3>Settings &amp; Local Backup</h3>
          <span>100% Private On-Device</span>
        </div>
        <div class="toggle-row">
          <span>Sound Effects</span>
          <button type="button" class="toggle-btn ${state.settings.sound ? 'on' : ''}" data-set="sound">${state.settings.sound ? 'ON' : 'OFF'}</button>
        </div>
        <div class="toggle-row">
          <span>Haptic Feedback</span>
          <button type="button" class="toggle-btn ${state.settings.haptics ? 'on' : ''}" data-set="haptics">${state.settings.haptics ? 'ON' : 'OFF'}</button>
        </div>
        <div class="backup-actions">
          <button type="button" class="btn btn-ghost" data-act="export">${iconSvg('download')} Export JSON</button>
          <button type="button" class="btn btn-ghost" data-act="import">${iconSvg('upload')} Import JSON</button>
        </div>
        <input type="file" id="importJsonInput" accept="application/json,.json" hidden>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      renderLedgerScreen(container, state, actions);
    });
  });

  container.querySelectorAll('[data-set]').forEach(btn => {
    btn.addEventListener('click', () => actions.toggleSetting(btn.dataset.set));
  });

  container.querySelector('[data-act="export"]')?.addEventListener('click', () => actions.exportBackup());
  const fileInput = container.querySelector('#importJsonInput');
  container.querySelector('[data-act="import"]')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) actions.importBackupFile(file);
  });
}
