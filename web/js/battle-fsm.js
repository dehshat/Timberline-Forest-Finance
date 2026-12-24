// Timberline v6 — Strict Finite Combat State Machine
// States: INTRO -> PLAYER_TURN -> ACTION_ANIMATION -> ENEMY_TURN -> CHECK_OUTCOME -> (VICTORY | DEFEAT | RETREAT)

import { COMPANIONS } from './schema.js';

export const BATTLE_PHASES = Object.freeze({
  INTRO: 'INTRO',
  PLAYER_TURN: 'PLAYER_TURN',
  ACTION_ANIMATION: 'ACTION_ANIMATION',
  ENEMY_TURN: 'ENEMY_TURN',
  CHECK_OUTCOME: 'CHECK_OUTCOME',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
  RETREAT: 'RETREAT',
});

export const ENEMY_INTENTS = Object.freeze({
  ATTACK: 'attack',
  DEFEND: 'defend',
  CHARGE: 'charge',
});

function pickNextIntent(turn, enemy, lastIntent, isTutorial = false) {
  if (isTutorial) {
    return turn === 1 ? ENEMY_INTENTS.ATTACK : ENEMY_INTENTS.ATTACK;
  }
  if (lastIntent === ENEMY_INTENTS.CHARGE) {
    return ENEMY_INTENTS.ATTACK; // Charged attack unleashed
  }
  if (enemy.isBoss && turn % 3 === 0) {
    return ENEMY_INTENTS.CHARGE;
  }
  const roll = (turn * 37 + enemy.hp) % 10;
  if (roll < 6) return ENEMY_INTENTS.ATTACK;
  if (roll < 8) return ENEMY_INTENTS.DEFEND;
  return ENEMY_INTENTS.CHARGE;
}

/**
 * Pure finite-state battle controller.
 * Emits structured state snapshots & ephemeral popup events for the 3-zone UI.
 */
export function createBattleEngine({
  enemy,
  companionId = 'ember',
  companionLevel = 1,
  streak = 0,
  resolveShields = 0,
  relics = [],
  stageName = 'Pine Foothills',
  nodeIndex = 1,
  totalNodes = 4,
  isTutorial = false,
  timings = { intro: 550, anim: 520, enemy: 620 },
  onStateChange = () => {},
  onPopup = () => {},
  onSfx = () => {},
  onComplete = () => {},
}) {
  const comp = COMPANIONS[companionId] || COMPANIONS.ember;
  const hasLantern = relics.some(r => r.relicId === 'amber_lantern');
  const hasCrown = relics.some(r => r.relicId === 'pine_crown');
  const hasBell = relics.some(r => r.relicId === 'glacier_bell');

  const maxHp = 68 + (companionLevel - 1) * 8 + (hasLantern ? 8 : 0);
  const maxResolve = 3;

  const battle = {
    phase: BATTLE_PHASES.INTRO,
    turn: 1,
    stageName,
    nodeIndex,
    totalNodes,
    isTutorial,
    companion: {
      id: comp.id,
      name: comp.name,
      species: comp.species,
      color: comp.color,
      skill: comp.skill,
      level: companionLevel,
    },
    player: {
      hp: maxHp,
      maxHp,
      resolve: isTutorial ? 2 : Math.min(maxResolve, 1 + (hasCrown ? 1 : 0)),
      maxResolve,
      defending: false,
      resolveShields: isTutorial ? Math.max(1, resolveShields) : resolveShields,
      shieldsUsed: 0,
    },
    enemy: {
      ...enemy,
      hp: enemy.hp,
      maxHp: enemy.hp,
      guarding: false,
      charged: false,
      intent: ENEMY_INTENTS.ATTACK,
    },
    ticker: `${enemy.name} blocks the trail!`,
    history: [`${enemy.name} appeared on the trail.`],
    lastAction: null,
    outcome: null, // 'VICTORY' | 'DEFEAT' | 'RETREAT'
    destroyed: false,
  };

  let timers = [];

  function schedule(fn, ms) {
    if (battle.destroyed) return;
    if (ms <= 0) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      if (!battle.destroyed) fn();
    }, ms);
    timers.push(id);
  }

  function pushTicker(msg) {
    battle.ticker = msg;
    battle.history.push(msg);
    if (battle.history.length > 24) battle.history.shift();
  }

  function snapshot() {
    return {
      ...battle,
      player: { ...battle.player },
      enemy: { ...battle.enemy },
      history: [...battle.history],
    };
  }

  function emit() {
    onStateChange(snapshot());
  }

  function transition(nextPhase) {
    battle.phase = nextPhase;
    emit();
  }

  function start() {
    battle.enemy.intent = pickNextIntent(1, battle.enemy, null, isTutorial);
    transition(BATTLE_PHASES.INTRO);
    schedule(() => {
      if (battle.phase !== BATTLE_PHASES.INTRO) return;
      pushTicker(isTutorial
        ? 'Tap Strike or Skill — your Resolve Shield protects you!'
        : `Your turn. ${battle.enemy.name} plans to ${battle.enemy.intent}.`);
      transition(BATTLE_PHASES.PLAYER_TURN);
    }, timings.intro);
  }

  function checkOutcomeAfterPlayer() {
    transition(BATTLE_PHASES.CHECK_OUTCOME);
    if (battle.enemy.hp <= 0) {
      battle.outcome = BATTLE_PHASES.VICTORY;
      pushTicker(`${battle.enemy.name} cleared!`);
      onSfx('victory');
      transition(BATTLE_PHASES.VICTORY);
      onComplete({
        outcome: BATTLE_PHASES.VICTORY,
        remainingHp: battle.player.hp,
        maxHp: battle.player.maxHp,
        shieldsUsed: battle.player.shieldsUsed,
        turns: battle.turn,
      });
      return true;
    }
    return false;
  }

  function checkOutcomeAfterEnemy() {
    transition(BATTLE_PHASES.CHECK_OUTCOME);
    if (battle.player.hp <= 0) {
      battle.outcome = BATTLE_PHASES.DEFEAT;
      pushTicker(`${comp.name} needs rest. Your savings are safe!`);
      onSfx('defeat');
      transition(BATTLE_PHASES.DEFEAT);
      onComplete({
        outcome: BATTLE_PHASES.DEFEAT,
        remainingHp: 0,
        maxHp: battle.player.maxHp,
        shieldsUsed: battle.player.shieldsUsed,
        turns: battle.turn,
      });
      return true;
    }
    // Advance to next player turn
    battle.turn += 1;
    battle.player.defending = false;
    battle.enemy.intent = pickNextIntent(battle.turn, battle.enemy, battle.enemy.intent, isTutorial);
    pushTicker(`Turn ${battle.turn} — ${battle.enemy.name} intends to ${battle.enemy.intent}.`);
    transition(BATTLE_PHASES.PLAYER_TURN);
    return false;
  }

  function runEnemyTurn() {
    if (battle.destroyed) return;
    transition(BATTLE_PHASES.ENEMY_TURN);

    const intent = battle.enemy.intent;
    battle.enemy.guarding = false;

    if (intent === ENEMY_INTENTS.DEFEND) {
      battle.enemy.guarding = true;
      pushTicker(`${battle.enemy.name} braces its guard.`);
      onPopup({ target: 'enemy', text: 'GUARD', kind: 'shield' });
      onSfx('shield');
      emit();
      schedule(() => checkOutcomeAfterEnemy(), timings.enemy);
      return;
    }

    if (intent === ENEMY_INTENTS.CHARGE) {
      battle.enemy.charged = true;
      pushTicker(`${battle.enemy.name} is charging a heavy blow!`);
      onPopup({ target: 'enemy', text: 'CHARGING!', kind: 'crit' });
      onSfx('hit');
      emit();
      schedule(() => checkOutcomeAfterEnemy(), timings.enemy);
      return;
    }

    // Enemy ATTACK
    const mult = battle.enemy.charged ? 1.55 : 1.0;
    battle.enemy.charged = false;
    let dmg = Math.max(3, Math.round(battle.enemy.atk * mult));

    // Resolve Shield (earned from Resisted Temptations) blocks 65% damage!
    if (battle.player.resolveShields > 0) {
      battle.player.resolveShields -= 1;
      battle.player.shieldsUsed += 1;
      dmg = Math.max(1, Math.round(dmg * 0.35));
      battle.player.hp = Math.max(0, battle.player.hp - dmg);
      battle.lastAction = { actor: 'enemy', type: 'attack_shielded', dmg };
      pushTicker(`Resolve Shield absorbed the blow! (-${dmg} HP)`);
      onPopup({ target: 'player', text: 'SHIELDED!', kind: 'shield' });
      onPopup({ target: 'player', text: `-${dmg}`, kind: 'damage', delay: 140 });
      onSfx('shield');
    } else if (battle.player.defending) {
      dmg = Math.max(1, Math.round(dmg * 0.45));
      battle.player.hp = Math.max(0, battle.player.hp - dmg);
      battle.lastAction = { actor: 'enemy', type: 'attack_guarded', dmg };
      pushTicker(`Guard softened ${battle.enemy.name}'s hit (-${dmg} HP).`);
      onPopup({ target: 'player', text: `-${dmg}`, kind: 'damage' });
      onSfx('hit');
    } else {
      battle.player.hp = Math.max(0, battle.player.hp - dmg);
      battle.lastAction = { actor: 'enemy', type: 'attack', dmg };
      pushTicker(`${battle.enemy.name} struck ${comp.name} for -${dmg} HP.`);
      onPopup({ target: 'player', text: `-${dmg}`, kind: 'damage' });
      onSfx('hit');
    }

    emit();
    schedule(() => checkOutcomeAfterEnemy(), timings.enemy);
  }

  /**
   * Player command dispatcher: 'strike' | 'defend' | 'skill' | 'retreat'
   */
  function performAction(actionType) {
    if (battle.phase !== BATTLE_PHASES.PLAYER_TURN || battle.destroyed) return false;

    if (actionType === 'retreat') {
      battle.outcome = BATTLE_PHASES.RETREAT;
      pushTicker('Retreated safely to Camp. Savings untouched.');
      onSfx('tap');
      transition(BATTLE_PHASES.RETREAT);
      onComplete({
        outcome: BATTLE_PHASES.RETREAT,
        remainingHp: battle.player.hp,
        maxHp: battle.player.maxHp,
        shieldsUsed: battle.player.shieldsUsed,
        turns: battle.turn,
      });
      return true;
    }

    if (actionType === 'skill' && battle.player.resolve < comp.skill.cost) {
      return false;
    }

    battle.player.defending = false;
    const baseAtk = 14 + (companionLevel - 1) * 3;
    const streakBoost = (comp.id === 'ember' && streak >= 3) ? 1.15 : 1.0;

    if (actionType === 'strike') {
      const critChance = comp.id === 'reed' ? 0.32 : 0.12;
      const isCrit = isTutorial ? (battle.turn >= 2) : (Math.random() < critChance);
      let dmg = Math.round(baseAtk * streakBoost * (isCrit ? 1.45 : 1.0));
      if (battle.enemy.guarding) dmg = Math.max(2, Math.round(dmg * 0.55));
      battle.enemy.hp = Math.max(0, battle.enemy.hp - dmg);
      battle.player.resolve = Math.min(battle.player.maxResolve, battle.player.resolve + 1);
      battle.lastAction = { actor: 'player', type: 'strike', dmg, isCrit };
      pushTicker(isCrit ? `CRIT! ${comp.name} struck for ${dmg}!` : `${comp.name} struck for ${dmg} (+1 Resolve).`);
      onPopup({ target: 'enemy', text: isCrit ? `CRIT! -${dmg}` : `-${dmg}`, kind: isCrit ? 'crit' : 'damage' });
      onSfx(isCrit ? 'crit' : 'strike');
    } else if (actionType === 'defend') {
      battle.player.defending = true;
      const heal = Math.round(battle.player.maxHp * 0.14);
      battle.player.hp = Math.min(battle.player.maxHp, battle.player.hp + heal);
      battle.player.resolve = Math.min(battle.player.maxResolve, battle.player.resolve + 1);
      battle.lastAction = { actor: 'player', type: 'defend', heal };
      pushTicker(`${comp.name} braced (+${heal} HP, +1 Resolve).`);
      onPopup({ target: 'player', text: `+${heal} HP`, kind: 'heal' });
      onSfx('shield');
    } else if (actionType === 'skill') {
      battle.player.resolve = Math.max(0, battle.player.resolve - comp.skill.cost);
      const bossBoost = (battle.enemy.isBoss && hasBell) ? 1.12 : 1.0;

      if (comp.skill.kind === 'heal_shield') {
        const heal = Math.round(battle.player.maxHp * comp.skill.healPct);
        battle.player.hp = Math.min(battle.player.maxHp, battle.player.hp + heal);
        battle.player.resolveShields = Math.min(5, battle.player.resolveShields + 1);
        battle.lastAction = { actor: 'player', type: 'skill_heal', heal };
        pushTicker(`${comp.name} used ${comp.skill.name}! +${heal} HP & Shield.`);
        onPopup({ target: 'player', text: `+${heal} HP`, kind: 'heal' });
        onPopup({ target: 'player', text: 'SHIELDED', kind: 'shield', delay: 140 });
        onSfx('shield');
      } else {
        const isCrit = comp.skill.kind === 'crit_strike' || isTutorial;
        let dmg = Math.round(baseAtk * comp.skill.multiplier * streakBoost * bossBoost * (isCrit ? 1.2 : 1.0));
        // Cinder Fang pierces guard
        if (battle.enemy.guarding && comp.skill.kind !== 'damage_burn') {
          dmg = Math.round(dmg * 0.7);
        }
        battle.enemy.hp = Math.max(0, battle.enemy.hp - dmg);
        if (comp.skill.kind === 'crit_strike') {
          battle.player.resolve = Math.min(battle.player.maxResolve, battle.player.resolve + 1);
        }
        battle.lastAction = { actor: 'player', type: 'skill_attack', dmg, isCrit };
        pushTicker(`${comp.name} unleashed ${comp.skill.name}! -${dmg} HP!`);
        onPopup({ target: 'enemy', text: isCrit ? `CRIT! -${dmg}` : `-${dmg}`, kind: 'crit' });
        onSfx('crit');
      }
    }

    transition(BATTLE_PHASES.ACTION_ANIMATION);

    schedule(() => {
      if (!checkOutcomeAfterPlayer()) {
        runEnemyTurn();
      }
    }, timings.anim);

    return true;
  }

  function destroy() {
    battle.destroyed = true;
    timers.forEach(clearTimeout);
    timers = [];
  }

  return {
    start,
    performAction,
    getState: snapshot,
    destroy,
  };
}
