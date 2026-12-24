// Timberline v6 — Financial Goal Engine (Percentage-Normalized Economy)
// Manages SavingsGoals, Transactions, Streaks, Projections, Camp Progression & Local Persistence.

import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  CURRENCIES,
  COMPANIONS,
  CAMP_TIERS,
  EXPEDITION_STAGES,
  RELIC_CATALOG,
  uid,
  dateKey,
  createEmptyState,
  createInitialExpeditionMap,
} from './schema.js';

export function formatMoney(amount, currencyCode = 'INR') {
  const cfg = CURRENCIES[currencyCode] || CURRENCIES.INR;
  const val = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const rounded = Math.abs(val) >= 100 ? Math.round(val) : Math.round(val * 100) / 100;
  return `${cfg.symbol}${rounded.toLocaleString(cfg.locale)}`;
}

export function goalProgressPct(goal) {
  if (!goal || !goal.targetAmount || goal.targetAmount <= 0) return 0;
  return Math.max(0, Math.min(100, (goal.savedAmount / goal.targetAmount) * 100));
}

export function xpForNextLevel(level) {
  return 50 + level * 30;
}

export function getActiveGoal(state) {
  if (!state?.goals?.length) return null;
  return state.goals.find(g => g.id === state.activeGoalId)
    || state.goals.find(g => g.status === 'active')
    || state.goals[0];
}

export function getStageForPct(pct) {
  if (pct >= 75) return EXPEDITION_STAGES[3];
  if (pct >= 50) return EXPEDITION_STAGES[2];
  if (pct >= 25) return EXPEDITION_STAGES[1];
  return EXPEDITION_STAGES[0];
}

export function computeCampTier(camp) {
  let best = CAMP_TIERS[0];
  for (const t of CAMP_TIERS) {
    if (camp.milestonesCleared >= t.minMilestones || camp.timber >= t.minTimber) {
      best = t;
    }
  }
  return best;
}

/**
 * Create a new SavingsGoal and initialize its 4-Stage Expedition node map.
 */
export function createGoal(state, { name, targetAmount, savedAmount = 0, currency, deadline, categoryIcon = 'shield' }, now = Date.now()) {
  const cleanName = String(name || 'Savings Goal').trim().slice(0, 32) || 'Savings Goal';
  const target = Math.max(1, Number(targetAmount) || 1000);
  const saved = Math.max(0, Number(savedAmount) || 0);
  const cur = CURRENCIES[currency] ? currency : (state.settings.currency || 'INR');

  const goal = {
    id: uid('goal'),
    name: cleanName,
    targetAmount: target,
    savedAmount: saved,
    currency: cur,
    deadline: deadline || dateKey(now + 90 * 86400000),
    categoryIcon,
    status: 'active', // 'active' | 'completed'
    createdAt: now,
    completedAt: null,
    celebrated: false,
    relicId: null,
  };

  state.goals.push(goal);
  state.expeditions[goal.id] = createInitialExpeditionMap();
  if (!state.activeGoalId) state.activeGoalId = goal.id;
  state.settings.currency = cur;

  if (saved > 0) {
    state.transactions.unshift({
      id: uid('tx'),
      goalId: goal.id,
      type: 'deposit',
      amount: saved,
      currency: cur,
      note: 'Starting balance',
      addedToGoal: true,
      pctDelta: Number(((saved / target) * 100).toFixed(2)),
      timestamp: now,
      date: dateKey(now),
    });
  }

  return goal;
}

export function updateGoal(state, goalId, patch) {
  const goal = state.goals.find(g => g.id === goalId);
  if (!goal) return null;
  if (patch.name !== undefined) goal.name = String(patch.name).trim().slice(0, 32) || goal.name;
  if (patch.targetAmount !== undefined && Number(patch.targetAmount) > 0) {
    goal.targetAmount = Number(patch.targetAmount);
  }
  if (patch.deadline !== undefined) goal.deadline = patch.deadline;
  if (patch.categoryIcon !== undefined) goal.categoryIcon = patch.categoryIcon;
  if (patch.currency && CURRENCIES[patch.currency]) goal.currency = patch.currency;
  return goal;
}

export function setActiveGoal(state, goalId) {
  const goal = state.goals.find(g => g.id === goalId);
  if (!goal) return false;
  state.activeGoalId = goal.id;
  if (!state.expeditions[goal.id]) {
    state.expeditions[goal.id] = createInitialExpeditionMap();
  }
  return true;
}

/**
 * Quick Action A: "+ Deposit Savings"
 * Adds real money to active goal, grants percentage-normalized Trail Energy & Camp Timber, advances Expedition bar.
 */
export function logDeposit(state, { goalId, amount, note = '' }, now = Date.now()) {
  const goal = state.goals.find(g => g.id === (goalId || state.activeGoalId)) || getActiveGoal(state);
  const val = Number(amount);
  if (!goal || !Number.isFinite(val) || val <= 0) return { ok: false, error: 'Enter a valid positive amount.' };

  const prevPct = goalProgressPct(goal);
  goal.savedAmount = Math.round((goal.savedAmount + val) * 100) / 100;
  const nextPct = goalProgressPct(goal);
  const pctDelta = Math.max(0, nextPct - prevPct);

  const tx = {
    id: uid('tx'),
    goalId: goal.id,
    type: 'deposit',
    amount: val,
    currency: goal.currency,
    note: String(note || '').trim().slice(0, 60) || 'Savings deposit',
    addedToGoal: true,
    pctDelta: Number(pctDelta.toFixed(2)),
    timestamp: now,
    date: dateKey(now),
  };
  state.transactions.unshift(tx);

  // Percentage-normalized rewards: fair across all income levels
  const hasCompass = state.camp.relics.some(r => r.relicId === 'sun_compass');
  const baseEnergy = pctDelta >= 5 ? 2 : 1;
  const energyGain = hasCompass ? baseEnergy + 1 : baseEnergy;
  const timberGain = Math.max(4, Math.min(35, Math.round(4 + pctDelta * 1.8)));

  state.camp.trailEnergy = Math.min(state.camp.maxTrailEnergy, state.camp.trailEnergy + energyGain);
  state.camp.timber += timberGain;
  state.camp.tier = computeCampTier(state.camp).tier;

  ensureDailyQuest(state, now);
  state.dailyQuest.loggedSavings = true;

  // Check if any milestone boss just unlocked
  const unlockedMilestones = [25, 50, 75, 100].filter(m => prevPct < m && nextPct >= m);

  return {
    ok: true,
    tx,
    goal,
    prevPct,
    nextPct,
    pctDelta,
    energyGain,
    timberGain,
    unlockedMilestones,
  };
}

/**
 * Quick Action B: "+ Resisted Temptation"
 * Logs an avoided impulse purchase, optionally adds it to goal progress, and grants a combat "Resolve Shield" buff.
 */
export function logResistedTemptation(state, { goalId, amount, label = 'Resisted impulse', addToGoal = true }, now = Date.now()) {
  const goal = state.goals.find(g => g.id === (goalId || state.activeGoalId)) || getActiveGoal(state);
  const val = Number(amount);
  if (!goal || !Number.isFinite(val) || val <= 0) return { ok: false, error: 'Enter the impulse amount you resisted.' };

  const prevPct = goalProgressPct(goal);
  if (addToGoal) {
    goal.savedAmount = Math.round((goal.savedAmount + val) * 100) / 100;
  }
  const nextPct = goalProgressPct(goal);
  const pctDelta = Math.max(0, nextPct - prevPct);

  const tx = {
    id: uid('tx'),
    goalId: goal.id,
    type: 'temptation',
    amount: val,
    currency: goal.currency,
    note: String(label || 'Resisted impulse').trim().slice(0, 60),
    addedToGoal: Boolean(addToGoal),
    pctDelta: Number(pctDelta.toFixed(2)),
    timestamp: now,
    date: dateKey(now),
  };
  state.transactions.unshift(tx);

  // Grant Resolve Shield buff (Pip passive grants +1 bonus shield)
  const shieldGain = state.companion.id === 'pip' ? 2 : 1;
  state.companion.resolveShields = Math.min(5, (state.companion.resolveShields || 0) + shieldGain);

  const timberGain = 6;
  const energyGain = 1;
  state.camp.timber += timberGain;
  state.camp.trailEnergy = Math.min(state.camp.maxTrailEnergy, state.camp.trailEnergy + energyGain);
  state.camp.tier = computeCampTier(state.camp).tier;

  ensureDailyQuest(state, now);
  state.dailyQuest.resistedOrBattled = true;
  if (addToGoal) state.dailyQuest.loggedSavings = true;

  const unlockedMilestones = [25, 50, 75, 100].filter(m => prevPct < m && nextPct >= m);

  return {
    ok: true,
    tx,
    goal,
    shieldGain,
    timberGain,
    energyGain,
    prevPct,
    nextPct,
    unlockedMilestones,
  };
}

/**
 * Daily Camp Rest: refreshes Trail Energy once per calendar day (ensures defeat is never a softlock).
 */
export function ensureDailyRest(state, now = Date.now()) {
  const today = dateKey(now);
  if (state.camp.lastRestDate !== today) {
    state.camp.lastRestDate = today;
    state.camp.trailEnergy = Math.max(state.camp.trailEnergy, 3);
  }
  ensureDailyQuest(state, now);
}

export function ensureDailyQuest(state, now = Date.now()) {
  const today = dateKey(now);
  if (!state.dailyQuest || state.dailyQuest.date !== today) {
    state.dailyQuest = {
      date: today,
      loggedSavings: false,
      resistedOrBattled: false,
      claimed: false,
    };
  }
}

export function claimDailyQuest(state, now = Date.now()) {
  ensureDailyQuest(state, now);
  const q = state.dailyQuest;
  if (q.claimed || !q.loggedSavings || !q.resistedOrBattled) return { ok: false };
  q.claimed = true;
  state.camp.timber += 15;
  state.camp.trailEnergy = Math.min(state.camp.maxTrailEnergy, state.camp.trailEnergy + 2);
  const lvl = awardCompanionXP(state, 30);
  state.camp.tier = computeCampTier(state.camp).tier;
  return { ok: true, timber: 15, energy: 2, xp: 30, leveledUp: lvl.leveledUp };
}

export function awardCompanionXP(state, xpAmount) {
  const c = state.companion;
  c.xp += xpAmount;
  let leveledUp = false;
  while (c.xp >= xpForNextLevel(c.level)) {
    c.xp -= xpForNextLevel(c.level);
    c.level += 1;
    leveledUp = true;
  }
  return { level: c.level, xp: c.xp, leveledUp };
}

/**
 * Evaluates all nodes for a goal's 4-stage expedition based on current % progress.
 */
export function getExpeditionNodesForGoal(state, goal) {
  if (!goal) return [];
  if (!state.expeditions[goal.id]) {
    state.expeditions[goal.id] = createInitialExpeditionMap();
  }
  const nodeStateMap = state.expeditions[goal.id];
  const pct = goalProgressPct(goal);

  const stages = EXPEDITION_STAGES.map(stageDef => {
    let prevCleared = true;
    // Stage N requires previous stage's boss cleared OR pct reached stage start
    if (stageDef.stage > 1) {
      const prevStage = EXPEDITION_STAGES[stageDef.stage - 2];
      const prevBossId = prevStage.nodes[prevStage.nodes.length - 1].id;
      prevCleared = Boolean(nodeStateMap[prevBossId]?.cleared);
    }

    const nodes = stageDef.nodes.map((n, idx) => {
      const st = nodeStateMap[n.id] || { cleared: false, attempts: 0 };
      const prevNodeCleared = idx === 0
        ? (stageDef.stage === 1 ? true : prevCleared)
        : Boolean(nodeStateMap[stageDef.nodes[idx - 1].id]?.cleared);

      const meetsPct = pct >= n.unlockPct;
      const unlocked = st.cleared || (prevNodeCleared && meetsPct);
      let lockReason = '';
      if (!unlocked) {
        if (!meetsPct) lockReason = `Reach ${n.unlockPct}% of goal`;
        else if (!prevNodeCleared) lockReason = 'Clear previous trail node';
      }

      return {
        ...n,
        stage: stageDef.stage,
        stageName: stageDef.name,
        cleared: Boolean(st.cleared),
        clearedAt: st.clearedAt || null,
        attempts: st.attempts || 0,
        unlocked,
        meetsPct,
        lockReason,
      };
    });

    return {
      ...stageDef,
      nodes,
      bossCleared: nodes[nodes.length - 1].cleared,
      unlocked: stageDef.stage === 1 || prevCleared || pct >= stageDef.range[0],
    };
  });

  return stages;
}

/**
 * Records a battle victory on an expedition node, awarding Timber, XP, Camp Tier upgrades,
 * and triggering Goal Completion + Relic award when the 100% Summit Boss falls.
 */
export function recordNodeVictory(state, goalId, nodeDef, now = Date.now()) {
  const goal = state.goals.find(g => g.id === goalId);
  if (!goal) return null;
  if (!state.expeditions[goalId]) state.expeditions[goalId] = createInitialExpeditionMap();

  const entry = state.expeditions[goalId][nodeDef.id] || { nodeId: nodeDef.id, cleared: false, attempts: 0 };
  const firstClear = !entry.cleared;
  entry.cleared = true;
  entry.clearedAt = entry.clearedAt || now;
  entry.attempts = (entry.attempts || 0) + 1;
  state.expeditions[goalId][nodeDef.id] = entry;

  const hasPrism = state.camp.relics.some(r => r.relicId === 'aurora_prism');
  const reedBonus = state.companion.id === 'reed' ? 1 : 0;
  let timberGain = firstClear ? nodeDef.enemy.timber : Math.max(3, Math.round(nodeDef.enemy.timber * 0.35));
  if (hasPrism) timberGain = Math.round(timberGain * 1.2);
  timberGain += reedBonus;

  const xpGain = firstClear ? nodeDef.enemy.xp : Math.round(nodeDef.enemy.xp * 0.4);

  state.camp.timber += timberGain;
  state.companion.battlesWon += 1;
  const lvl = awardCompanionXP(state, xpGain);

  if (firstClear && (nodeDef.kind === 'boss' || nodeDef.kind === 'summit_boss')) {
    state.camp.milestonesCleared += 1;
  }

  const prevTier = state.camp.tier;
  const nextTierObj = computeCampTier(state.camp);
  state.camp.tier = nextTierObj.tier;

  ensureDailyQuest(state, now);
  state.dailyQuest.resistedOrBattled = true;

  // Goal Completion Check (100% Summit Boss defeated)
  let goalCompletedNow = false;
  let awardedRelic = null;
  if (nodeDef.kind === 'summit_boss' && goal.status !== 'completed') {
    goal.status = 'completed';
    goal.completedAt = now;
    goalCompletedNow = true;

    const ownedIds = new Set(state.camp.relics.map(r => r.relicId));
    const nextRelic = RELIC_CATALOG.find(r => !ownedIds.has(r.id)) || RELIC_CATALOG[state.camp.relics.length % RELIC_CATALOG.length];
    awardedRelic = {
      relicId: nextRelic.id,
      name: nextRelic.name,
      bonus: nextRelic.bonus,
      icon: nextRelic.icon,
      color: nextRelic.color,
      goalName: goal.name,
      earnedAt: now,
    };
    goal.relicId = nextRelic.id;
    state.camp.relics.push(awardedRelic);
  }

  return {
    firstClear,
    timberGain,
    xpGain,
    leveledUp: lvl.leveledUp,
    newLevel: lvl.level,
    campUpgraded: nextTierObj.tier > prevTier,
    newCampTier: nextTierObj,
    goalCompletedNow,
    awardedRelic,
  };
}

/**
 * Analytics: Savings Streak, Calendar Activity, Totals, and Projected Goal Completion Date.
 */
export function computeAnalytics(state, goal = getActiveGoal(state), now = Date.now()) {
  const txns = state.transactions || [];
  const activeDates = new Set(txns.map(t => t.date || dateKey(t.timestamp)));

  // Current consecutive-day savings streak (today or yesterday counts as active)
  let streak = 0;
  const todayStr = dateKey(now);
  const yesterdayStr = dateKey(now - 86400000);
  let cursor = activeDates.has(todayStr) ? now : (activeDates.has(yesterdayStr) ? now - 86400000 : null);
  while (cursor != null && activeDates.has(dateKey(cursor))) {
    streak += 1;
    cursor -= 86400000;
  }

  const totalDeposits = txns.filter(t => t.type === 'deposit').reduce((s, t) => s + t.amount, 0);
  const temptations = txns.filter(t => t.type === 'temptation');
  const totalTemptationsCount = temptations.length;
  const totalTemptationsValue = temptations.reduce((s, t) => s + t.amount, 0);
  const totalSavedAll = txns.filter(t => t.addedToGoal).reduce((s, t) => s + t.amount, 0);

  // 28-day streak calendar grid (oldest to newest)
  const calendarDays = [];
  for (let i = 27; i >= 0; i--) {
    const ts = now - i * 86400000;
    const dk = dateKey(ts);
    const dayTxns = txns.filter(t => (t.date || dateKey(t.timestamp)) === dk);
    calendarDays.push({
      date: dk,
      dayNum: new Date(ts).getDate(),
      active: dayTxns.length > 0,
      hasTemptation: dayTxns.some(t => t.type === 'temptation'),
      total: dayTxns.reduce((s, t) => s + (t.addedToGoal ? t.amount : 0), 0),
      isToday: i === 0,
    });
  }

  // Projected completion date for active goal based on saving pace
  let projectedDate = null;
  let dailyPace = 0;
  let daysRemaining = null;
  if (goal) {
    const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
    if (remaining <= 0) {
      projectedDate = 'Goal Reached!';
      daysRemaining = 0;
    } else {
      const goalTxns = txns.filter(t => t.goalId === goal.id && t.addedToGoal);
      const elapsedDays = Math.max(1, Math.ceil((now - goal.createdAt) / 86400000));
      const windowDays = Math.min(30, elapsedDays);
      const recentCutoff = now - windowDays * 86400000;
      const recentSaved = goalTxns.filter(t => t.timestamp >= recentCutoff).reduce((s, t) => s + t.amount, 0);
      dailyPace = recentSaved / windowDays;
      if (dailyPace > 0) {
        daysRemaining = Math.ceil(remaining / dailyPace);
        const projTs = now + daysRemaining * 86400000;
        projectedDate = new Date(projTs).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
    }
  }

  // Goal completion summary metrics
  let goalDaysTaken = 1;
  let goalTemptationsResisted = 0;
  if (goal) {
    const endTs = goal.completedAt || now;
    goalDaysTaken = Math.max(1, Math.ceil((endTs - goal.createdAt) / 86400000));
    goalTemptationsResisted = txns.filter(t => t.goalId === goal.id && t.type === 'temptation').length;
  }

  return {
    streak,
    totalDeposits,
    totalSavedAll,
    totalTemptationsCount,
    totalTemptationsValue,
    calendarDays,
    dailyPace,
    daysRemaining,
    projectedDate,
    goalDaysTaken,
    goalTemptationsResisted,
  };
}

/* ---------- Persistence & JSON Backup ---------- */
function getStorageBackend() {
  const N = globalThis.TimberlineNative;
  if (N?.readLedger && N?.saveLedger) {
    return {
      get: () => N.readLedger(),
      set: (txt) => N.saveLedger(txt),
      clear: () => N.eraseLedger?.(),
    };
  }
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    return {
      get: () => ls.getItem(STORAGE_KEY),
      set: (txt) => ls.setItem(STORAGE_KEY, txt),
      clear: () => ls.removeItem(STORAGE_KEY),
    };
  } catch {
    return null;
  }
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== SCHEMA_VERSION) return null;
  const base = createEmptyState(raw.createdAt || Date.now());
  const merged = {
    ...base,
    ...raw,
    companion: { ...base.companion, ...(raw.companion || {}) },
    camp: { ...base.camp, ...(raw.camp || {}) },
    dailyQuest: { ...base.dailyQuest, ...(raw.dailyQuest || {}) },
    settings: { ...base.settings, ...(raw.settings || {}) },
  };
  if (!COMPANIONS[merged.companion.id]) merged.companion.id = 'ember';
  if (!Array.isArray(merged.goals)) merged.goals = [];
  if (!Array.isArray(merged.transactions)) merged.transactions = [];
  if (!merged.expeditions || typeof merged.expeditions !== 'object') merged.expeditions = {};
  for (const g of merged.goals) {
    if (!merged.expeditions[g.id]) merged.expeditions[g.id] = createInitialExpeditionMap();
  }
  return merged;
}

export function loadState() {
  const backend = getStorageBackend();
  if (!backend) return null;
  try {
    const raw = backend.get();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch {
    return null;
  }
}

export function saveState(state) {
  const backend = getStorageBackend();
  if (!backend) return false;
  try {
    backend.set(JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetState() {
  const backend = getStorageBackend();
  try { backend?.clear(); } catch {}
}

export function exportBackupJSON(state) {
  return JSON.stringify({
    app: 'timberline',
    schema: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    state,
  }, null, 2);
}

export function importBackupJSON(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }
  if (!parsed || parsed.app !== 'timberline' || !parsed.state) {
    return { ok: false, error: 'This file is not a valid Timberline backup.' };
  }
  const normalized = normalizeState(parsed.state);
  if (!normalized) {
    return { ok: false, error: 'Incompatible backup schema version.' };
  }
  return { ok: true, state: normalized };
}
