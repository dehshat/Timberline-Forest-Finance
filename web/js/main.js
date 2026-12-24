// Timberline v6 — Main Application Controller (Live 3D Open-World Valley + 3D Battle Arena + Full v6 Architecture)

import {
  CURRENCIES,
  COMPANIONS,
  CATEGORY_ICONS,
  TEMPTATION_PRESETS,
  EXPEDITION_STAGES,
  createEmptyState,
  dateKey,
} from './schema.js';
import {
  formatMoney,
  goalProgressPct,
  getActiveGoal,
  getStageForPct,
  createGoal,
  updateGoal,
  setActiveGoal,
  logDeposit,
  logResistedTemptation,
  ensureDailyRest,
  claimDailyQuest,
  recordNodeVictory,
  awardCompanionXP,
  computeCampTier,
  computeAnalytics,
  loadState,
  saveState,
  exportBackupJSON,
  importBackupJSON,
} from './finance-engine.js';
import { BATTLE_PHASES } from './battle-fsm.js';
import { mountBattleScreen } from './battle-ui.js';
import { createValley3D } from './valley3d.js';
import { runOnboarding } from './onboarding.js';
import { renderCampScreen } from './screens/camp.js';
import { renderWildsScreen } from './screens/wilds.js';
import { renderPartyScreen } from './screens/party.js';
import { renderLedgerScreen } from './screens/ledger.js';
import { iconSvg } from './art-svg.js';
import { playSfx, triggerHaptic } from './sound-haptics.js';

const COMP_TO_3D = { ember: 'marten', pip: 'pika', reed: 'kingfisher' };

let state = null;
let activeTab = 'camp';
let toastTimer = null;
let valley3d = null;
let worldBattleActive = false;

const $ = (sel) => document.querySelector(sel);

function showToast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
    setTimeout(() => { el.hidden = true; }, 220);
  }, 2800);
}

function syncValley3D() {
  if (!valley3d || !state) return;
  const goal = getActiveGoal(state);
  const pct = goal ? goalProgressPct(goal) : 0;
  const tier = computeCampTier(state.camp).tier;
  const buddy3d = COMP_TO_3D[state.companion.id] || 'marten';
  const evoStage = Math.min(5, Math.max(1, Math.ceil(state.companion.level / 2)));

  valley3d.apply(
    {
      trail: { id: buddy3d, stage: evoStage },
      camp: state.camp,
      settings: { sky: 'live' },
    },
    {
      now: Date.now(),
      trees: Math.round(4 + (pct / 100) * 32 + tier * 2),
      health: 0.92,
      haze: 0,
    }
  );
}

function initValley3D() {
  const host = $('#valley3dHost');
  if (!host || valley3d) return;
  try {
    valley3d = createValley3D(host, {
      isLocked: () => worldBattleActive || !state?.onboarded || !$('#battleOverlay').hidden,
      getPatrol: () => ({
        habits: state?.dailyQuest?.loggedSavings ? 1 : 0,
        pinecones: Math.min(3, Math.floor((state?.camp?.timber || 0) / 8)),
        battles: state?.dailyQuest?.resistedOrBattled ? 1 : 0,
        claimed: Boolean(state?.dailyQuest?.claimed),
      }),
      onTap: () => {
        playSfx('tap', state?.settings?.sound);
        triggerHaptic('light', state?.settings?.haptics);
      },
      onPinecone: (amt) => {
        if (!state) return;
        state.camp.timber += Math.max(2, Number(amt) || 2);
        state.camp.tier = computeCampTier(state.camp).tier;
        playSfx('deposit', state.settings.sound);
        persistAndRender();
        showToast(`Found alpine timber! +${Math.max(2, Number(amt) || 2)} Camp Timber.`);
      },
      onHabit: (hb) => {
        if (!state) return;
        state.camp.timber += 5;
        awardCompanionXP(state, 15);
        playSfx('shield', state.settings.sound);
        persistAndRender();
        showToast(`Visited ${hb?.title || 'Habit Shrine'}! +5 Timber, +15 XP.`);
      },
    });
  } catch (err) {
    console.warn('3D Valley init fallback:', err);
  }
}

function persistAndRender() {
  saveState(state);
  syncValley3D();
  renderActiveTab();
}

function closeModal() {
  const host = $('#modalHost');
  host.hidden = true;
  host.innerHTML = '';
}

function openModal(html, onBind) {
  const host = $('#modalHost');
  host.hidden = false;
  host.innerHTML = `
    <div class="sheet-backdrop" data-close="1"></div>
    <div class="sheet-card" role="dialog" aria-modal="true">
      ${html}
    </div>
  `;
  host.querySelector('[data-close]')?.addEventListener('click', closeModal);
  onBind?.(host);
}

function openDepositModal() {
  const goal = getActiveGoal(state);
  if (!goal) { openNewGoalModal(); return; }
  const cur = CURRENCIES[goal.currency] || CURRENCIES.INR;

  openModal(`
    <div class="sheet-head">
      <h3>+ Deposit Savings</h3>
      <button type="button" class="sheet-x" data-close="1" aria-label="Close">✕</button>
    </div>
    <p class="sheet-sub">Log real savings toward <strong>${goal.name}</strong> to charge Trail Energy, Camp Timber, and your 3D alpine forest.</p>
    <div class="quick-amt-row">
      ${cur.quickDeposits.map(v => `<button type="button" class="amt-chip" data-amt="${v}">+${cur.symbol}${v}</button>`).join('')}
    </div>
    <div class="form-stack">
      <label class="field">
        <span>Amount (${cur.symbol})</span>
        <input type="number" id="depAmt" min="1" step="any" placeholder="e.g. ${cur.quickDeposits[1]}" autofocus>
      </label>
      <label class="field">
        <span>Note (optional)</span>
        <input type="text" id="depNote" maxlength="60" placeholder="e.g. Payday transfer">
      </label>
    </div>
    <button type="button" class="btn btn-primary wide" id="depSubmit">Log Deposit</button>
  `, (host) => {
    host.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
    host.querySelectorAll('[data-amt]').forEach(b => {
      b.onclick = () => {
        host.querySelector('#depAmt').value = b.dataset.amt;
        playSfx('tap', state.settings.sound);
      };
    });
    host.querySelector('#depSubmit').onclick = () => {
      const amount = Number(host.querySelector('#depAmt').value);
      const note = host.querySelector('#depNote').value;
      const res = logDeposit(state, { goalId: goal.id, amount, note });
      if (!res.ok) { showToast(res.error); return; }
      playSfx('deposit', state.settings.sound);
      triggerHaptic('success', state.settings.haptics);
      closeModal();
      persistAndRender();
      valley3d?.burst('gold');
      if (res.unlockedMilestones.length) {
        showToast(`Milestone ${res.unlockedMilestones[0]}% reached! Boss unlocked in Wilds!`);
      } else {
        showToast(`+${formatMoney(amount, goal.currency)} saved! +${res.energyGain} Energy, +${res.timberGain} Timber.`);
      }
    };
  });
}

function openTemptationModal() {
  const goal = getActiveGoal(state);
  if (!goal) { openNewGoalModal(); return; }
  const cur = CURRENCIES[goal.currency] || CURRENCIES.INR;

  openModal(`
    <div class="sheet-head">
      <h3>+ Resisted Temptation</h3>
      <button type="button" class="sheet-x" data-close="1" aria-label="Close">✕</button>
    </div>
    <p class="sheet-sub">Turn skipped impulse buys into combat <strong>Resolve Shields</strong> that block 65% of enemy damage in 3D battles.</p>
    <div class="quick-amt-row">
      ${TEMPTATION_PRESETS.map(p => `<button type="button" class="amt-chip" data-tlabel="${p.label}">${p.label}</button>`).join('')}
    </div>
    <div class="form-stack">
      <label class="field">
        <span>Avoided Purchase</span>
        <input type="text" id="temptLabel" maxlength="60" placeholder="e.g. Skipped late-night takeout">
      </label>
      <label class="field">
        <span>Amount Saved (${cur.symbol})</span>
        <input type="number" id="temptAmt" min="1" step="any" placeholder="e.g. ${cur.quickDeposits[0]}">
      </label>
      <label class="check-row">
        <input type="checkbox" id="temptAddGoal" checked>
        <span>Add this amount to <strong>${goal.name}</strong> progress</span>
      </label>
    </div>
    <button type="button" class="btn btn-primary wide" id="temptSubmit">Claim Resolve Shield</button>
  `, (host) => {
    host.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
    host.querySelectorAll('[data-tlabel]').forEach(b => {
      b.onclick = () => {
        host.querySelector('#temptLabel').value = b.dataset.tlabel;
        playSfx('tap', state.settings.sound);
      };
    });
    host.querySelector('#temptSubmit').onclick = () => {
      const label = host.querySelector('#temptLabel').value.trim() || 'Resisted impulse';
      const amount = Number(host.querySelector('#temptAmt').value);
      const addToGoal = host.querySelector('#temptAddGoal').checked;
      const res = logResistedTemptation(state, { goalId: goal.id, amount, label, addToGoal });
      if (!res.ok) { showToast(res.error); return; }
      playSfx('shield', state.settings.sound);
      triggerHaptic('success', state.settings.haptics);
      closeModal();
      persistAndRender();
      valley3d?.burst('relic');
      showToast(`+${res.shieldGain} Resolve Shield granted! +${res.timberGain} Timber.`);
    };
  });
}

function openNewGoalModal(editingGoal = null) {
  const curCode = editingGoal?.currency || state.settings.currency || 'INR';
  const cur = CURRENCIES[curCode] || CURRENCIES.INR;

  openModal(`
    <div class="sheet-head">
      <h3>${editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}</h3>
      <button type="button" class="sheet-x" data-close="1" aria-label="Close">✕</button>
    </div>
    <div class="form-stack">
      <label class="field">
        <span>Goal Name</span>
        <input type="text" id="gName" maxlength="32" value="${editingGoal ? editingGoal.name : ''}" placeholder="e.g. Japan Trip">
      </label>
      <div class="field-row">
        <label class="field">
          <span>Target Amount</span>
          <input type="number" id="gTarget" min="1" step="any" value="${editingGoal ? editingGoal.targetAmount : cur.defaultTarget}">
        </label>
        <label class="field">
          <span>Currency</span>
          <select id="gCur">
            ${Object.values(CURRENCIES).map(c => `<option value="${c.code}" ${c.code === curCode ? 'selected' : ''}>${c.symbol} ${c.code}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="field">
        <span>Target Deadline</span>
        <input type="date" id="gDeadline" value="${editingGoal ? editingGoal.deadline : dateKey(Date.now() + 90 * 86400000)}">
      </label>
      <div class="field">
        <span>Category Icon</span>
        <div class="icon-pick-row">
          ${CATEGORY_ICONS.map(ic => `
            <button type="button" class="icon-pick ${(editingGoal?.categoryIcon || 'shield') === ic.id ? 'is-on' : ''}" data-ic="${ic.id}" title="${ic.label}">
              ${iconSvg(ic.id)}
            </button>
          `).join('')}
        </div>
      </div>
    </div>
    <button type="button" class="btn btn-primary wide" id="gSave">${editingGoal ? 'Save Changes' : 'Launch Expedition Goal'}</button>
  `, (host) => {
    let pickedIcon = editingGoal?.categoryIcon || 'shield';
    host.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
    host.querySelectorAll('[data-ic]').forEach(b => {
      b.onclick = () => {
        pickedIcon = b.dataset.ic;
        host.querySelectorAll('[data-ic]').forEach(x => x.classList.toggle('is-on', x === b));
      };
    });
    host.querySelector('#gSave').onclick = () => {
      const name = host.querySelector('#gName').value.trim();
      const targetAmount = Number(host.querySelector('#gTarget').value);
      const currency = host.querySelector('#gCur').value;
      const deadline = host.querySelector('#gDeadline').value;
      if (!name || !Number.isFinite(targetAmount) || targetAmount <= 0) {
        showToast('Enter a valid goal name and target amount.');
        return;
      }
      if (editingGoal) {
        updateGoal(state, editingGoal.id, { name, targetAmount, currency, deadline, categoryIcon: pickedIcon });
        showToast('Goal updated.');
      } else {
        const g = createGoal(state, { name, targetAmount, currency, deadline, categoryIcon: pickedIcon });
        setActiveGoal(state, g.id);
        showToast(`Expedition started: ${g.name}!`);
      }
      playSfx('deposit', state.settings.sound);
      closeModal();
      persistAndRender();
    };
  });
}

function openGoalsModal() {
  const rows = state.goals.map(g => {
    const pct = Math.round(goalProgressPct(g));
    const isAct = g.id === state.activeGoalId;
    return `
      <div class="goal-list-row ${isAct ? 'is-active' : ''}">
        <div class="gl-info" data-activate="${g.id}">
          <strong>${g.name} ${g.status === 'completed' ? '★' : ''}</strong>
          <span>${formatMoney(g.savedAmount, g.currency)} / ${formatMoney(g.targetAmount, g.currency)} (${pct}%)</span>
        </div>
        <div class="gl-actions">
          ${!isAct ? `<button type="button" class="btn btn-ghost btn-xs" data-activate="${g.id}">Prioritize</button>` : '<span class="active-pill">Active</span>'}
          <button type="button" class="btn btn-ghost btn-xs" data-edit="${g.id}">Edit</button>
        </div>
      </div>
    `;
  }).join('');

  openModal(`
    <div class="sheet-head">
      <h3>Your Savings Goals</h3>
      <button type="button" class="sheet-x" data-close="1" aria-label="Close">✕</button>
    </div>
    <p class="sheet-sub">Prioritize any goal to make it your active Timberline Expedition.</p>
    <div class="goal-list-stack">${rows}</div>
    <button type="button" class="btn btn-primary wide" id="addAnotherGoal">+ Create New Savings Goal</button>
  `, (host) => {
    host.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
    host.querySelectorAll('[data-activate]').forEach(b => {
      b.onclick = () => {
        setActiveGoal(state, b.dataset.activate);
        playSfx('tap', state.settings.sound);
        closeModal();
        persistAndRender();
      };
    });
    host.querySelectorAll('[data-edit]').forEach(b => {
      b.onclick = () => {
        const g = state.goals.find(x => x.id === b.dataset.edit);
        if (g) openNewGoalModal(g);
      };
    });
    host.querySelector('#addAnotherGoal').onclick = () => openNewGoalModal(null);
  });
}

function openGoalCelebrationModal(goal, awardedRelic) {
  const analytics = computeAnalytics(state, goal);
  openModal(`
    <div class="celebrate-card">
      <div class="cel-badge">100% SUMMIT CONQUERED</div>
      <div class="cel-relic" style="--rc:${awardedRelic?.color || '#F2B866'}">
        ${iconSvg(awardedRelic?.icon || 'crown')}
      </div>
      <h2>${goal.name} Complete!</h2>
      <p class="sheet-sub">You defeated the Apex Sovereign and reached your real-world financial summit.</p>

      <div class="cel-stats">
        <div><strong>${formatMoney(goal.savedAmount, goal.currency)}</strong><span>Total Saved</span></div>
        <div><strong>${analytics.goalDaysTaken}</strong><span>Days Taken</span></div>
        <div><strong>${analytics.goalTemptationsResisted}</strong><span>Temptations Resisted</span></div>
      </div>

      ${awardedRelic ? `
        <div class="cel-relic-box">
          <span>PERMANENT CAMP RELIC AWARDED</span>
          <strong>${awardedRelic.name}</strong>
          <small>${awardedRelic.bonus}</small>
        </div>
      ` : ''}

      <div class="cel-actions">
        <button type="button" class="btn btn-primary wide" id="celNextGoal">Launch Next Savings Expedition</button>
        <button type="button" class="btn btn-ghost wide" data-close="1">Admire 3D Camp Trophy</button>
      </div>
    </div>
  `, (host) => {
    host.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
    host.querySelector('#celNextGoal').onclick = () => {
      closeModal();
      openNewGoalModal(null);
    };
  });
}

function startNodeBattle(goal, stage, node) {
  if (state.camp.trailEnergy < node.energyCost) {
    showToast('Out of Trail Energy! Log a deposit or temptation at Camp to recharge.');
    return;
  }

  state.camp.trailEnergy = Math.max(0, state.camp.trailEnergy - node.energyCost);
  saveState(state);

  const analytics = computeAnalytics(state, goal);
  const battleContainer = $('#battleOverlay');
  worldBattleActive = true;

  mountBattleScreen(battleContainer, {
    enemy: node.enemy,
    companionId: state.companion.id,
    companionLevel: state.companion.level,
    streak: analytics.streak,
    resolveShields: state.companion.resolveShields,
    relics: state.camp.relics,
    stageName: stage.name,
    nodeIndex: node.index,
    totalNodes: stage.nodes.length,
    skyTop: stage.skyTop,
    skyBot: stage.skyBot,
    sound: state.settings.sound,
    haptics: state.settings.haptics,
    onBattleFinished: (result) => {
      state.companion.resolveShields = Math.max(0, state.companion.resolveShields - (result.shieldsUsed || 0));
      if (result.outcome === BATTLE_PHASES.VICTORY) {
        const rewards = recordNodeVictory(state, goal.id, node);
        saveState(state);
        return rewards;
      }
      saveState(state);
      return null;
    },
    onNextStep: (choice, rewards) => {
      worldBattleActive = false;
      syncValley3D();
      renderActiveTab();
      if (rewards?.goalCompletedNow) {
        openGoalCelebrationModal(goal, rewards.awardedRelic);
        return;
      }
      if (choice === 'camp') switchTab('camp');
      else switchTab('wilds');
    },
  });
}

// Route 3D open-world encounters straight into the clean v6 3-zone 3D Battle UI
window.addEventListener('timberline:world-encounter', (ev) => {
  const { enemyAgent, onFinish } = ev.detail || {};
  if (!state || !state.onboarded) { onFinish?.('RETREAT', null); return; }

  const goal = getActiveGoal(state);
  const pct = goal ? goalProgressPct(goal) : 0;
  const stage = getStageForPct(pct);
  const kindMap = {
    slime:    { id: 'impulse_imp', name: 'Impulse Imp',        tag: '3D Valley Encounter', hp: 46, atk: 8,  timber: 10, xp: 24, sprite: 'imp',     color: '#F472B6' },
    wisp:     { id: 'flash_wisp',  name: 'Flash-Sale Wisp',    tag: '3D Valley Encounter', hp: 58, atk: 10, timber: 12, xp: 28, sprite: 'wisp',    color: '#38BDF8' },
    golem:    { id: 'golem',       name: 'Stress-Buy Golem',   tag: '3D Valley Encounter', hp: 74, atk: 12, timber: 16, xp: 36, sprite: 'golem',   color: '#F97316' },
    phantom:  { id: 'phantom',     name: 'FOMO Phantom',       tag: '3D Valley Encounter', hp: 82, atk: 14, timber: 18, xp: 40, sprite: 'phantom', color: '#F43F5E' },
    dragonet: { id: 'drake',       name: 'Installment Drake',  tag: '3D Valley Encounter', hp: 96, atk: 16, timber: 22, xp: 50, sprite: 'drake',   color: '#C084FC' },
  };
  const enemy = kindMap[enemyAgent?.kind] || kindMap.slime;
  const analytics = computeAnalytics(state, goal);
  worldBattleActive = true;

  mountBattleScreen($('#battleOverlay'), {
    enemy,
    companionId: state.companion.id,
    companionLevel: state.companion.level,
    streak: analytics.streak,
    resolveShields: state.companion.resolveShields,
    relics: state.camp.relics,
    stageName: `${stage.name} · 3D Patrol`,
    nodeIndex: 1,
    totalNodes: 1,
    skyTop: stage.skyTop,
    skyBot: stage.skyBot,
    sound: state.settings.sound,
    haptics: state.settings.haptics,
    onBattleFinished: (result) => {
      state.companion.resolveShields = Math.max(0, state.companion.resolveShields - (result.shieldsUsed || 0));
      let rewards = null;
      if (result.outcome === BATTLE_PHASES.VICTORY) {
        state.camp.timber += enemy.timber;
        state.companion.battlesWon += 1;
        const lvl = awardCompanionXP(state, enemy.xp);
        state.camp.tier = computeCampTier(state.camp).tier;
        if (state.dailyQuest) state.dailyQuest.resistedOrBattled = true;
        rewards = { timberGain: enemy.timber, xpGain: enemy.xp, leveledUp: lvl.leveledUp, newLevel: lvl.level };
      }
      saveState(state);
      onFinish?.(result.outcome, rewards);
      return rewards;
    },
    onNextStep: () => {
      worldBattleActive = false;
      syncValley3D();
      renderActiveTab();
    },
  });
});

const actions = {
  switchTab,
  openDepositModal,
  openTemptationModal,
  openGoalsModal,
  openNewGoalModal,
  startNodeBattle,
  claimDailyQuest: () => {
    const res = claimDailyQuest(state);
    if (!res.ok) return;
    playSfx('victory', state.settings.sound);
    triggerHaptic('success', state.settings.haptics);
    persistAndRender();
    valley3d?.burst('gold');
    showToast(`Daily Quest claimed! +${res.timber} Timber, +${res.energy} Energy, +${res.xp} XP.`);
  },
  selectCompanion: (compId) => {
    if (!COMPANIONS[compId]) return;
    state.companion.id = compId;
    state.companion.nickname = COMPANIONS[compId].name;
    playSfx('tap', state.settings.sound);
    triggerHaptic('light', state.settings.haptics);
    persistAndRender();
    showToast(`${COMPANIONS[compId].name} is now leading your party.`);
  },
  toggleSetting: (key) => {
    state.settings[key] = !state.settings[key];
    playSfx('tap', state.settings.sound);
    persistAndRender();
  },
  exportBackup: () => {
    const json = exportBackupJSON(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timberline-backup-${dateKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup JSON exported.');
  },
  importBackupFile: (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJSON(String(reader.result || ''));
      if (!res.ok) { showToast(res.error); return; }
      state = res.state;
      ensureDailyRest(state);
      persistAndRender();
      showToast('Backup restored successfully!');
    };
    reader.readAsText(file);
  },
};

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const isAct = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', isAct);
    btn.setAttribute('aria-selected', String(isAct));
  });
  // Show the live 3D Valley viewport on Camp tab, keep WebGL context alive when hidden
  const v3dWrap = $('#camp3dWrap');
  if (v3dWrap) {
    v3dWrap.hidden = tab !== 'camp';
    if (tab === 'camp') requestAnimationFrame(() => valley3d?.resize());
  }
  renderActiveTab();
}

function renderActiveTab() {
  const host = $('#screenHost');
  if (!host || !state) return;
  $('#scrollShell').scrollTop = 0;
  if (activeTab === 'camp') renderCampScreen(host, state, actions);
  else if (activeTab === 'wilds') renderWildsScreen(host, state, actions);
  else if (activeTab === 'party') renderPartyScreen(host, state, actions);
  else if (activeTab === 'ledger') renderLedgerScreen(host, state, actions);
}

function initNav() {
  const nav = $('#tabbar');
  const tabs = [
    { id: 'camp',   label: 'Camp',   icon: 'camp' },
    { id: 'wilds',  label: 'Wilds',  icon: 'wilds' },
    { id: 'party',  label: 'Party',  icon: 'party' },
    { id: 'ledger', label: 'Ledger', icon: 'ledger' },
  ];
  nav.innerHTML = tabs.map(t => `
    <button type="button" class="tab-btn ${t.id === activeTab ? 'is-active' : ''}" data-tab="${t.id}" role="tab" aria-selected="${t.id === activeTab}">
      ${iconSvg(t.icon)}
      <span>${t.label}</span>
    </button>
  `).join('');

  nav.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    playSfx('tap', state?.settings?.sound);
    triggerHaptic('light', state?.settings?.haptics);
    switchTab(btn.dataset.tab);
  });
}

function bootstrap() {
  initNav();
  state = loadState();
  if (!state || !state.onboarded) {
    state = createEmptyState();
    runOnboarding($('#onboardingHost'), $('#battleOverlay'), {
      onComplete: ({ goal, companionId }) => {
        state.onboarded = true;
        state.companion.id = companionId;
        state.companion.nickname = COMPANIONS[companionId]?.name || 'Ember';
        state.companion.resolveShields = 1;
        state.camp.timber = 10;
        createGoal(state, goal);
        ensureDailyRest(state);
        initValley3D();
        switchTab('camp');
        persistAndRender();
      },
    });
  } else {
    ensureDailyRest(state);
    initValley3D();
    switchTab('camp');
    persistAndRender();
  }
}

document.addEventListener('DOMContentLoaded', bootstrap);
