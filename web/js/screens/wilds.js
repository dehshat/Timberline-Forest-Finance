// Timberline v6 — Tab 2: Wilds (4-Stage Node-Based Expedition Map)
// Stage 1 (0-25%): Pine Foothills -> Boss at 25%
// Stage 2 (25-50%): Misty Gorge -> Boss at 50%
// Stage 3 (50-75%): Frozen Ridge -> Boss at 75%
// Stage 4 (75-100%): Timberline Summit -> Final Summit Boss at 100%

import {
  goalProgressPct,
  getActiveGoal,
  getExpeditionNodesForGoal,
} from '../finance-engine.js';
import { iconSvg } from '../art-svg.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderWildsScreen(container, state, actions) {
  const goal = getActiveGoal(state);
  if (!goal) {
    container.innerHTML = `
      <div class="screen-pad">
        <div class="empty-card">
          <h3>Create a Savings Goal First</h3>
          <p>Every Savings Goal maps 0% to 100% across the 4-stage Timberline Expedition.</p>
          <button type="button" class="btn btn-primary" data-act="new-goal">+ Create Savings Goal</button>
        </div>
      </div>`;
    container.querySelector('[data-act="new-goal"]')?.addEventListener('click', () => actions.openNewGoalModal());
    return;
  }

  const pct = goalProgressPct(goal);
  const stages = getExpeditionNodesForGoal(state, goal);
  const energy = state.camp.trailEnergy;

  const stagesHtml = stages.map(st => {
    const nodesHtml = st.nodes.map(node => {
      const isBoss = node.kind === 'boss' || node.kind === 'summit_boss';
      const stateCls = node.cleared ? 'is-cleared' : node.unlocked ? 'is-unlocked' : 'is-locked';
      const statusText = node.cleared
        ? 'Cleared · Replay'
        : node.unlocked
          ? (energy >= node.energyCost ? `Battle (${node.energyCost} Energy)` : 'Need Trail Energy')
          : node.lockReason;

      return `
        <button type="button"
          class="exp-node ${stateCls} ${isBoss ? 'is-boss' : ''}"
          data-node="${node.id}"
          data-stage="${st.stage}"
          ${!node.unlocked ? 'disabled' : ''}>
          <div class="exp-node-marker">
            ${node.cleared ? iconSvg('check') : !node.unlocked ? iconSvg('lock') : isBoss ? iconSvg('crown') : iconSvg('sword')}
          </div>
          <div class="exp-node-body">
            <div class="exp-node-top">
              <strong>${esc(node.enemy.name)}</strong>
              <span class="exp-node-pct">${node.unlockPct}%</span>
            </div>
            <span class="exp-node-tag">${esc(node.enemy.tag)}</span>
            <span class="exp-node-status">${esc(statusText)}</span>
          </div>
        </button>
      `;
    }).join('');

    return `
      <section class="stage-card ${st.unlocked ? '' : 'stage-locked'}" style="--stage-col:${st.themeColor}">
        <div class="stage-head">
          <div>
            <span class="stage-num">STAGE ${st.stage} · ${st.range[0]}%–${st.range[1]}%</span>
            <h3>${esc(st.name)}</h3>
          </div>
          <span class="stage-badge ${st.bossCleared ? 'is-done' : ''}">
            ${st.bossCleared ? 'Stage Cleared' : `Boss at ${st.bossUnlockPct}%`}
          </span>
        </div>
        <div class="stage-trail">
          ${nodesHtml}
        </div>
      </section>
    `;
  }).join('');

  container.innerHTML = `
    <div class="screen-pad">
      <header class="page-head">
        <div>
          <span class="eyebrow">EXPEDITION MAP</span>
          <h1>${esc(goal.name)}</h1>
        </div>
        <div class="wilds-stats">
          <span class="res-pill">${iconSvg('bolt')} <b>${energy}/${state.camp.maxTrailEnergy}</b></span>
          <span class="res-pill ${state.companion.resolveShields > 0 ? 'has-shield' : ''}">${iconSvg('shield')} <b>${state.companion.resolveShields}</b></span>
        </div>
      </header>

      <!-- Percentage-Normalized Expedition Progress Bar -->
      <section class="exp-progress-card">
        <div class="exp-prog-row">
          <span>Expedition Progress</span>
          <strong>${pct.toFixed(1)}%</strong>
        </div>
        <div class="exp-track">
          <div class="exp-fill" style="width:${pct}%"></div>
          <span class="exp-tick" style="left:25%">25%</span>
          <span class="exp-tick" style="left:50%">50%</span>
          <span class="exp-tick" style="left:75%">75%</span>
          <span class="exp-tick" style="left:100%">100%</span>
        </div>
        ${energy === 0 ? `
          <div class="exp-energy-note">
            Out of Trail Energy! Log a deposit or resist a temptation at Camp to refill immediately.
            <button type="button" class="link-btn" data-act="go-camp">Go to Camp</button>
          </div>
        ` : ''}
      </section>

      <div class="stages-stack">
        ${stagesHtml}
      </div>
    </div>
  `;

  container.querySelector('[data-act="go-camp"]')?.addEventListener('click', () => actions.switchTab('camp'));

  container.querySelectorAll('[data-node]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nodeId = btn.dataset.node;
      const stageNum = Number(btn.dataset.stage);
      const st = stages.find(s => s.stage === stageNum);
      const node = st?.nodes.find(n => n.id === nodeId);
      if (node) actions.startNodeBattle(goal, st, node);
    });
  });
}
