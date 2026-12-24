// Bridge replacing v5's cluttered battle overlay inside valley3d.js:
// Delegates 3D world monster encounters directly to v6's clean 3-zone Battle FSM!

export function createBattleController(_uiParent, callbacks = {}) {
  let active = false;
  let currentEnemy = null;

  return {
    isActive: () => active,
    getEnemy: () => currentEnemy,
    getProgress: () => ({ lv: 1, xp: 0, wins: 0 }),
    startBattle(enemyAgent) {
      if (active) return;
      active = true;
      currentEnemy = enemyAgent;
      // Dispatch global event caught by main.js to open the clean v6 3D Battle UI
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('timberline:world-encounter', {
          detail: {
            enemyAgent,
            onFinish: (outcome, rewards) => {
              active = false;
              const finished = currentEnemy;
              currentEnemy = null;
              if (outcome === 'VICTORY') {
                callbacks.onVictory?.(finished, { xp: rewards?.xpGain || 20, loot: rewards?.timberGain || 8, leveledUp: Boolean(rewards?.leveledUp), lv: rewards?.newLevel || 1 });
              }
              callbacks.onEnd?.(outcome === 'VICTORY' ? 'victory' : 'run', finished);
            },
          },
        }));
      }
    },
    awardHabitXP: () => ({ lv: 1, leveledUp: false }),
    endBattle(outcome = 'run') {
      active = false;
      const finished = currentEnemy;
      currentEnemy = null;
      callbacks.onEnd?.(outcome, finished);
    },
  };
}
