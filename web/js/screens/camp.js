// Timberline v6 — Tab 1: Camp (Home)
// Hosts the LIVE Three.js 3D Open-World Alpine Valley + Active Goal Ring + 5-Tier Camp Badge + Daily Quest + Quick Log Actions

import { CAMP_TIERS } from '../schema.js';
import {
  formatMoney,
  goalProgressPct,
  getActiveGoal,
  getStageForPct,
  computeCampTier,
  computeAnalytics,
} from '../finance-engine.js';
import { iconSvg } from '../art-svg.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderCampScreen(container, state, actions) {
  const goal = getActiveGoal(state);
  const analytics = computeAnalytics(state, goal);
  const campTier = computeCampTier(state.camp);
  const nextTier = CAMP_TIERS.find(t => t.tier === campTier.tier + 1) || null;
  const pct = goal ? goalProgressPct(goal) : 0;
  const stage = getStageForPct(pct);

  const ringRadius = 40;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - pct / 100);

  const q = state.dailyQuest || {};
  const questReady = q.loggedSavings && q.resistedOrBattled && !q.claimed;
  const questDone = Boolean(q.claimed);
  const nextMilestone = [25, 50, 75, 100].find(m => pct < m) || 100;

  container.innerHTML = `
    <div class="screen-pad camp-screen-pad">
      <!-- Top Resource Strip -->
      <header class="camp-topbar">
        <div class="brand-lockup">
          <span class="brand-title">TIMBERLINE</span>
          <span class="tier-pill">Tier ${campTier.tier} · ${campTier.name}</span>
        </div>
        <div class="res-pills">
          <span class="res-pill" title="Trail Energy">${iconSvg('bolt')} <b>${state.camp.trailEnergy}/${state.camp.maxTrailEnergy}</b></span>
          <span class="res-pill" title="Camp Timber">${iconSvg('timber')} <b>${state.camp.timber}</b></span>
          <span class="res-pill ${state.companion.resolveShields > 0 ? 'has-shield' : ''}" title="Resolve Shields">${iconSvg('shield')} <b>${state.companion.resolveShields}</b></span>
        </div>
      </header>

      <!-- Camp Tier & Streak Banner right below the live 3D Valley -->
      <section class="camp-tier-strip">
        <div class="camp-tier-caption">
          <strong>${campTier.name} (Tier ${campTier.tier}/5)</strong>
          <span>${nextTier
            ? `Next: ${nextTier.name} (${state.camp.timber}/${nextTier.minTimber} Timber or ${state.camp.milestonesCleared}/${nextTier.minMilestones} Bosses)`
            : 'Max Mountain Sanctuary Reached'}</span>
        </div>
        ${analytics.streak > 0 ? `<span class="streak-chip">${iconSvg('flame')} ${analytics.streak}d</span>` : ''}
      </section>

      <!-- Active Goal Ring & Expedition Link -->
      ${goal ? `
        <section class="goal-card">
          <div class="goal-ring-wrap">
            <svg class="goal-ring" viewBox="0 0 96 96" aria-hidden="true">
              <circle class="ring-bg" cx="48" cy="48" r="${ringRadius}"/>
              <circle class="ring-fg" cx="48" cy="48" r="${ringRadius}"
                stroke-dasharray="${ringCirc.toFixed(1)}"
                stroke-dashoffset="${ringOffset.toFixed(1)}"/>
            </svg>
            <div class="goal-ring-center">
              <strong>${Math.round(pct)}%</strong>
              <span>saved</span>
            </div>
          </div>
          <div class="goal-card-body">
            <div class="goal-card-top">
              <span class="goal-stage-tag">${stage.name}</span>
              <button type="button" class="link-btn" data-act="manage-goals">Goals (${state.goals.length}) ${iconSvg('edit')}</button>
            </div>
            <h2 class="goal-name">${esc(goal.name)}</h2>
            <div class="goal-amounts">
              <strong>${formatMoney(goal.savedAmount, goal.currency)}</strong>
              <span>of ${formatMoney(goal.targetAmount, goal.currency)}</span>
            </div>
            <div class="goal-next-hint">
              ${pct >= 100
                ? '100% reached! Challenge the Summit Boss in Wilds.'
                : `Next Milestone Boss unlocks at ${nextMilestone}% (${formatMoney(Math.max(0, goal.targetAmount * (nextMilestone / 100) - goal.savedAmount), goal.currency)} to go)`}
            </div>
          </div>
        </section>
      ` : `
        <section class="empty-card">
          <h3>No Active Savings Goal</h3>
          <p>Create your first financial goal to unlock the Pine Foothills expedition.</p>
          <button type="button" class="btn btn-primary" data-act="new-goal">+ Create Savings Goal</button>
        </section>
      `}

      <!-- Quick Log Actions (Always 1-tap from Camp) -->
      <section class="quick-actions" aria-label="Quick Log Savings">
        <button type="button" class="qa-btn qa-deposit" data-act="deposit">
          <div class="qa-icon">${iconSvg('plus')}</div>
          <div class="qa-copy">
            <strong>+ Deposit Savings</strong>
            <span>+Energy, +Timber &amp; Goal %</span>
          </div>
        </button>
        <button type="button" class="qa-btn qa-tempt" data-act="temptation">
          <div class="qa-icon">${iconSvg('shield')}</div>
          <div class="qa-copy">
            <strong>+ Resisted Temptation</strong>
            <span>Grants combat Resolve Shield</span>
          </div>
        </button>
      </section>

      <!-- Daily Savings Quest -->
      <section class="quest-card">
        <div class="quest-head">
          <div>
            <span class="eyebrow">DAILY SAVINGS QUEST</span>
            <h3>Keep the Campfire Burning</h3>
          </div>
          ${questReady
            ? '<button type="button" class="btn btn-primary btn-sm" data-act="claim-quest">Claim +15 Timber</button>'
            : questDone
              ? '<span class="quest-done-badge">Completed</span>'
              : '<span class="quest-reward-hint">+15 Timber · +2 Energy</span>'}
        </div>
        <ul class="quest-list">
          <li class="${q.loggedSavings ? 'is-done' : ''}">
            <span class="q-check">${q.loggedSavings ? iconSvg('check') : ''}</span>
            <span>Log a savings deposit toward your active goal</span>
          </li>
          <li class="${q.resistedOrBattled ? 'is-done' : ''}">
            <span class="q-check">${q.resistedOrBattled ? iconSvg('check') : ''}</span>
            <span>Resist a temptation or clear a Wilds trail encounter</span>
          </li>
        </ul>
      </section>
    </div>
  `;

  container.querySelector('[data-act="deposit"]')?.addEventListener('click', () => actions.openDepositModal());
  container.querySelector('[data-act="temptation"]')?.addEventListener('click', () => actions.openTemptationModal());
  container.querySelector('[data-act="manage-goals"]')?.addEventListener('click', () => actions.openGoalsModal());
  container.querySelector('[data-act="new-goal"]')?.addEventListener('click', () => actions.openNewGoalModal());
  container.querySelector('[data-act="claim-quest"]')?.addEventListener('click', () => actions.claimDailyQuest());
}
