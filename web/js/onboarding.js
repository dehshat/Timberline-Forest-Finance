// Timberline v6 — 4-Step First-Run Onboarding Flow
// Step 1: Set first real financial goal (with quick presets)
// Step 2: Pick 1 of 3 starter companions (distinct battle skill)
// Step 3: Play a fast 2-turn guided tutorial battle (clean UI & Resolve Shield)
// Step 4: Arrive at Camp with an actionable Daily Savings Quest

import { CURRENCIES, GOAL_PRESETS, COMPANIONS, TUTORIAL_ENEMY, dateKey } from './schema.js';
import { companionSvg, iconSvg } from './art-svg.js';
import { mountBattleScreen } from './battle-ui.js';
import { playSfx, triggerHaptic } from './sound-haptics.js';

export function runOnboarding(container, battleContainer, { onComplete }) {
  let step = 1;
  let currency = 'INR';
  let selectedPreset = GOAL_PRESETS[0];
  let goalName = selectedPreset.name;
  let targetAmount = Math.round(CURRENCIES[currency].defaultTarget * selectedPreset.ratio);
  let deadline = dateKey(Date.now() + selectedPreset.days * 86400000);
  let companionId = 'ember';

  container.hidden = false;

  function render() {
    if (step === 1) renderStepGoal();
    else if (step === 2) renderStepCompanion();
    else if (step === 3) renderStepTutorialBattle();
    else renderStepCampArrival();
  }

  function stepIndicator(activeStep) {
    return `
      <div class="onb-steps" aria-label="Onboarding step ${activeStep} of 4">
        ${[1, 2, 3, 4].map(n => `<span class="onb-dot ${n <= activeStep ? 'is-on' : ''}"></span>`).join('')}
      </div>
    `;
  }

  function renderStepGoal() {
    const curCfg = CURRENCIES[currency];
    container.innerHTML = `
      <div class="onb-shell">
        ${stepIndicator(1)}
        <div class="onb-head">
          <span class="eyebrow">STEP 1 OF 4 · YOUR EXPEDITION</span>
          <h1>Set your first real savings goal</h1>
          <p>Every goal maps 0% to 100% across four alpine stages—so your progress is always fair, no matter the target size.</p>
        </div>

        <div class="onb-cur-row">
          ${Object.values(CURRENCIES).map(c => `
            <button type="button" class="cur-chip ${c.code === currency ? 'is-on' : ''}" data-cur="${c.code}">${c.symbol} ${c.code}</button>
          `).join('')}
        </div>

        <div class="preset-grid">
          ${GOAL_PRESETS.map(p => `
            <button type="button" class="preset-card ${p.id === selectedPreset.id ? 'is-on' : ''}" data-preset="${p.id}">
              <div class="preset-ico">${iconSvg(p.icon)}</div>
              <strong>${p.name}</strong>
              <span>${p.desc}</span>
            </button>
          `).join('')}
        </div>

        <div class="form-stack">
          <label class="field">
            <span>Goal Name</span>
            <input type="text" id="onbGoalName" maxlength="32" value="${goalName}">
          </label>
          <div class="field-row">
            <label class="field">
              <span>Target (${curCfg.symbol})</span>
              <input type="number" id="onbGoalTarget" min="1" step="any" value="${targetAmount}">
            </label>
            <label class="field">
              <span>Target Date</span>
              <input type="date" id="onbGoalDate" value="${deadline}">
            </label>
          </div>
        </div>

        <div class="onb-footer">
          <button type="button" class="btn btn-primary wide" id="onbStep1Next">Continue to Companion</button>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-cur]').forEach(btn => {
      btn.onclick = () => {
        currency = btn.dataset.cur;
        targetAmount = Math.round(CURRENCIES[currency].defaultTarget * selectedPreset.ratio);
        playSfx('tap', true);
        renderStepGoal();
      };
    });

    container.querySelectorAll('[data-preset]').forEach(btn => {
      btn.onclick = () => {
        selectedPreset = GOAL_PRESETS.find(p => p.id === btn.dataset.preset) || GOAL_PRESETS[0];
        goalName = selectedPreset.name;
        targetAmount = Math.round(CURRENCIES[currency].defaultTarget * selectedPreset.ratio);
        deadline = dateKey(Date.now() + selectedPreset.days * 86400000);
        playSfx('tap', true);
        renderStepGoal();
      };
    });

    container.querySelector('#onbStep1Next').onclick = () => {
      const nameVal = container.querySelector('#onbGoalName').value.trim();
      const targetVal = Number(container.querySelector('#onbGoalTarget').value);
      const dateVal = container.querySelector('#onbGoalDate').value;
      if (!nameVal || !Number.isFinite(targetVal) || targetVal <= 0) return;
      goalName = nameVal;
      targetAmount = targetVal;
      deadline = dateVal || deadline;
      playSfx('tap', true);
      triggerHaptic('light', true);
      step = 2;
      render();
    };
  }

  function renderStepCompanion() {
    const cards = Object.values(COMPANIONS).map(c => `
      <button type="button" class="comp-pick-card ${c.id === companionId ? 'is-on' : ''}" data-comp="${c.id}" style="--comp-col:${c.color}">
        <div class="comp-pick-art">${companionSvg(c.id)}</div>
        <div class="comp-pick-copy">
          <div class="comp-pick-top">
            <strong>${c.name}</strong>
            <span class="role-tag">${c.role}</span>
          </div>
          <span class="comp-pick-skill"><b>Skill — ${c.skill.name}:</b> ${c.skill.desc}</span>
          <small>${c.passive}</small>
        </div>
      </button>
    `).join('');

    container.innerHTML = `
      <div class="onb-shell">
        ${stepIndicator(2)}
        <div class="onb-head">
          <span class="eyebrow">STEP 2 OF 4 · YOUR PARTNER</span>
          <h1>Choose your trail companion</h1>
          <p>Your companion levels up from your real savings streaks and fights alongside you on the mountain.</p>
        </div>

        <div class="comp-pick-stack">${cards}</div>

        <div class="onb-footer onb-footer-row">
          <button type="button" class="btn btn-ghost" id="onbBack1">Back</button>
          <button type="button" class="btn btn-primary" id="onbStep2Next">Start 2-Turn Practice Battle</button>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-comp]').forEach(btn => {
      btn.onclick = () => {
        companionId = btn.dataset.comp;
        playSfx('tap', true);
        triggerHaptic('light', true);
        renderStepCompanion();
      };
    });

    container.querySelector('#onbBack1').onclick = () => { step = 1; render(); };
    container.querySelector('#onbStep2Next').onclick = () => {
      playSfx('deposit', true);
      step = 3;
      render();
    };
  }

  function renderStepTutorialBattle() {
    container.hidden = true;
    mountBattleScreen(battleContainer, {
      enemy: TUTORIAL_ENEMY,
      companionId,
      companionLevel: 1,
      streak: 0,
      resolveShields: 1,
      relics: [],
      stageName: 'Pine Foothills · Tutorial',
      nodeIndex: 1,
      totalNodes: 1,
      isTutorial: true,
      sound: true,
      haptics: true,
      onBattleFinished: () => ({ timberGain: 10, xpGain: 20 }),
      onNextStep: () => {
        container.hidden = false;
        step = 4;
        render();
      },
    });
  }

  function renderStepCampArrival() {
    const comp = COMPANIONS[companionId];
    container.innerHTML = `
      <div class="onb-shell onb-arrive">
        ${stepIndicator(4)}
        <div class="arrive-badge">CAMP READY</div>
        <div class="arrive-avatar">${companionSvg(companionId)}</div>
        <h1>Welcome to Timberline</h1>
        <p>You and <strong>${comp.name}</strong> are pitched at Pine Foothills, heading toward <strong>${goalName}</strong>.</p>

        <div class="arrive-quest-preview">
          <span class="eyebrow">YOUR FIRST DAILY QUEST</span>
          <ul>
            <li>Log your first <strong>+ Deposit Savings</strong> to charge Trail Energy.</li>
            <li>Log a <strong>+ Resisted Temptation</strong> to earn a combat Resolve Shield.</li>
            <li>Reach <strong>25%</strong> of your goal to unlock the Pine Foothills Boss.</li>
          </ul>
        </div>

        <div class="onb-footer">
          <button type="button" class="btn btn-primary wide" id="onbFinish">Enter Timberline Camp</button>
        </div>
      </div>
    `;

    container.querySelector('#onbFinish').onclick = () => {
      playSfx('victory', true);
      triggerHaptic('success', true);
      container.hidden = true;
      container.innerHTML = '';
      onComplete({
        goal: {
          name: goalName,
          targetAmount,
          currency,
          deadline,
          categoryIcon: selectedPreset.icon,
        },
        companionId,
      });
    };
  }

  render();
}
