// Timberline v6 — Clean 3-Zone Mobile Viewport Battle UI with Live Three.js 3D Arena
// TOP ZONE: Enemy name, thematic tag, HP bar, single Enemy Next-Intent icon
// MIDDLE ZONE: Live 3D Three.js Battle Arena + 800ms ephemeral floating popups
// BOTTOM ZONE: Single-line status ticker (+ collapsible history icon), Player HP/Resolve bar, 4 clean action buttons

import { BATTLE_PHASES, ENEMY_INTENTS, createBattleEngine } from './battle-fsm.js';
import { createBattle3DStage } from './battle-3d-stage.js';
import { companionSvg, enemySvg, iconSvg } from './art-svg.js';
import { playSfx, triggerHaptic } from './sound-haptics.js';

const INTENT_META = {
  [ENEMY_INTENTS.ATTACK]: { label: 'Attack', icon: 'sword',  cls: 'intent-atk' },
  [ENEMY_INTENTS.DEFEND]: { label: 'Defend', icon: 'shield', cls: 'intent-def' },
  [ENEMY_INTENTS.CHARGE]: { label: 'Charge', icon: 'bolt',   cls: 'intent-chg' },
};

export function mountBattleScreen(container, {
  enemy,
  companionId,
  companionLevel,
  streak,
  resolveShields,
  relics,
  stageName,
  nodeIndex,
  totalNodes,
  skyTop = '#102421',
  skyBot = '#1E3D34',
  isTutorial = false,
  sound = true,
  haptics = true,
  onBattleFinished,
  onNextStep,
}) {
  let historyOpen = false;
  let engine = null;
  let stage3d = null;

  container.hidden = false;
  container.innerHTML = `
    <div class="bt-viewport" style="--bt-sky-top:${skyTop};--bt-sky-bot:${skyBot}">
      <!-- TOP ZONE: Enemy HUD + Single Next-Intent Icon -->
      <header class="bt-top">
        <div class="bt-stage-pill">
          <span>${stageName}</span>
          <span>Encounter ${nodeIndex} / ${totalNodes}</span>
        </div>
        <div class="bt-enemy-hud">
          <div class="bt-enemy-meta">
            <div class="bt-enemy-titles">
              <strong class="bt-enemy-name" data-el="eName"></strong>
              <span class="bt-enemy-tag" data-el="eTag"></span>
            </div>
            <div class="bt-intent-badge" data-el="eIntent" title="Enemy next intent"></div>
          </div>
          <div class="bt-bar-track">
            <div class="bt-bar-fill bt-bar-enemy" data-el="eHpFill"></div>
          </div>
          <div class="bt-bar-nums">
            <span data-el="eHpText"></span>
            <span class="bt-guard-pill" data-el="eGuard" hidden>GUARDING</span>
          </div>
        </div>
      </header>

      <!-- MIDDLE ZONE: Live Three.js 3D Arena + 800ms Ephemeral Floating Popups -->
      <main class="bt-arena">
        <div class="bt-3d-host" data-el="stage3d"></div>
        <div class="bt-slot bt-slot-enemy" data-el="enemySlot">
          <div class="bt-popup-layer" data-el="enemyPopups"></div>
          <div class="bt-sprite bt-sprite-enemy bt-svg-fallback" data-el="enemySprite">${enemySvg(enemy.sprite, enemy.color)}</div>
        </div>
        <div class="bt-slot bt-slot-player" data-el="playerSlot">
          <div class="bt-popup-layer" data-el="playerPopups"></div>
          <div class="bt-sprite bt-sprite-player bt-svg-fallback" data-el="playerSprite">${companionSvg(companionId)}</div>
          <div class="bt-shield-aura bt-svg-fallback" data-el="shieldAura" hidden></div>
        </div>
      </main>

      <!-- BOTTOM ZONE: 1-Line Ticker (+ History Toggle), Player HP/Resolve, 4 Clean Action Buttons -->
      <footer class="bt-bottom">
        <div class="bt-ticker-row">
          <div class="bt-ticker-text" data-el="ticker" aria-live="polite"></div>
          <button type="button" class="bt-hist-btn" data-el="histBtn" aria-label="Toggle turn history" aria-expanded="false">
            ${iconSvg('history')}
          </button>
        </div>

        <div class="bt-hist-drawer" data-el="histDrawer" hidden></div>

        <div class="bt-player-hud">
          <div class="bt-player-row">
            <strong data-el="pName"></strong>
            <div class="bt-badges">
              <span class="bt-shield-chip" data-el="pShields" hidden></span>
              <span class="bt-resolve-pips" data-el="pResolve"></span>
            </div>
          </div>
          <div class="bt-bar-track">
            <div class="bt-bar-fill bt-bar-player" data-el="pHpFill"></div>
          </div>
          <div class="bt-bar-nums">
            <span data-el="pHpText"></span>
            <span class="bt-resolve-label" data-el="pResolveLabel"></span>
          </div>
        </div>

        <div class="bt-actions" data-el="actions">
          <button type="button" class="bt-btn bt-btn-strike" data-act="strike">
            ${iconSvg('sword')}
            <span>Strike</span>
          </button>
          <button type="button" class="bt-btn bt-btn-defend" data-act="defend">
            ${iconSvg('shield')}
            <span>Defend</span>
          </button>
          <button type="button" class="bt-btn bt-btn-skill" data-act="skill">
            ${iconSvg('bolt')}
            <span data-el="skillName">Skill</span>
          </button>
          <button type="button" class="bt-btn bt-btn-retreat" data-act="retreat">
            ${iconSvg('retreat')}
            <span>Retreat</span>
          </button>
        </div>
      </footer>

      <!-- Victory / Defeat / Retreat Summary Modal -->
      <div class="bt-summary-backdrop" data-el="summaryModal" hidden>
        <div class="bt-summary-card" data-el="summaryCard"></div>
      </div>
    </div>
  `;

  const q = (name) => container.querySelector(`[data-el="${name}"]`);
  const els = {
    stage3d: q('stage3d'),
    eName: q('eName'),
    eTag: q('eTag'),
    eIntent: q('eIntent'),
    eHpFill: q('eHpFill'),
    eHpText: q('eHpText'),
    eGuard: q('eGuard'),
    enemySprite: q('enemySprite'),
    playerSprite: q('playerSprite'),
    enemyPopups: q('enemyPopups'),
    playerPopups: q('playerPopups'),
    shieldAura: q('shieldAura'),
    ticker: q('ticker'),
    histBtn: q('histBtn'),
    histDrawer: q('histDrawer'),
    pName: q('pName'),
    pShields: q('pShields'),
    pResolve: q('pResolve'),
    pHpFill: q('pHpFill'),
    pHpText: q('pHpText'),
    pResolveLabel: q('pResolveLabel'),
    skillName: q('skillName'),
    actions: q('actions'),
    summaryModal: q('summaryModal'),
    summaryCard: q('summaryCard'),
  };

  // Mount live Three.js 3D battle arena; hide 2D SVG fallbacks when WebGL is active
  stage3d = createBattle3DStage(els.stage3d, {
    companionId,
    companionLevel,
    enemySprite: enemy.sprite,
    enemyColor: enemy.color,
    isBoss: Boolean(enemy.isBoss),
    skyTop,
    skyBot,
  });
  if (stage3d) {
    container.querySelectorAll('.bt-svg-fallback').forEach(el => { el.style.display = 'none'; });
  }

  function spawnPopup({ target, text, kind = 'damage', delay = 0 }) {
    const layer = target === 'enemy' ? els.enemyPopups : els.playerPopups;
    setTimeout(() => {
      if (!layer.isConnected) return;
      const pop = document.createElement('span');
      pop.className = `bt-popup bt-popup-${kind}`;
      pop.textContent = text;
      layer.appendChild(pop);
      setTimeout(() => pop.remove(), 780);
    }, delay);
  }

  function triggerBattleVisuals(s) {
    if (!s.lastAction) return;
    if (s.phase === BATTLE_PHASES.ACTION_ANIMATION && s.lastAction.actor === 'player') {
      if (s.lastAction.type === 'strike' || s.lastAction.type === 'skill_attack') {
        stage3d?.playPlayerAttack(s.lastAction.type === 'skill_attack');
      } else {
        stage3d?.playPlayerHeal();
      }
      if (!stage3d) {
        els.playerSprite.classList.remove('anim-lunge');
        void els.playerSprite.offsetWidth;
        els.playerSprite.classList.add('anim-lunge');
      }
    } else if (s.phase === BATTLE_PHASES.ENEMY_TURN && s.lastAction.actor === 'enemy') {
      stage3d?.playEnemyAttack();
    } else if (s.phase === BATTLE_PHASES.VICTORY) {
      stage3d?.playVictory();
    }
  }

  function renderState(s) {
    els.eName.textContent = s.enemy.name;
    els.eTag.textContent = s.enemy.tag;
    const ePct = Math.max(0, Math.min(100, (s.enemy.hp / s.enemy.maxHp) * 100));
    els.eHpFill.style.width = `${ePct}%`;
    els.eHpText.textContent = `HP ${Math.ceil(s.enemy.hp)} / ${s.enemy.maxHp}`;
    els.eGuard.hidden = !s.enemy.guarding;

    const intent = INTENT_META[s.enemy.intent] || INTENT_META.attack;
    els.eIntent.className = `bt-intent-badge ${intent.cls}`;
    els.eIntent.innerHTML = `${iconSvg(intent.icon)}<span>${intent.label}</span>`;

    els.pName.textContent = `${s.companion.name} · Lv.${s.companion.level}`;
    const pPct = Math.max(0, Math.min(100, (s.player.hp / s.player.maxHp) * 100));
    els.pHpFill.style.width = `${pPct}%`;
    els.pHpFill.dataset.low = pPct <= 30 ? '1' : '0';
    els.pHpText.textContent = `HP ${Math.ceil(s.player.hp)} / ${s.player.maxHp}`;

    els.pShields.hidden = s.player.resolveShields <= 0;
    els.pShields.innerHTML = `${iconSvg('shield')} ${s.player.resolveShields}`;
    els.shieldAura.hidden = s.player.resolveShields <= 0;
    stage3d?.setShieldVisible(s.player.resolveShields > 0);

    let pips = '';
    for (let i = 0; i < s.player.maxResolve; i++) {
      pips += `<i class="bt-pip ${i < s.player.resolve ? 'filled' : ''}"></i>`;
    }
    els.pResolve.innerHTML = pips;
    els.pResolveLabel.textContent = `Resolve ${s.player.resolve}/${s.player.maxResolve}`;
    els.skillName.textContent = `${s.companion.skill.name} (${s.companion.skill.cost})`;

    els.ticker.textContent = s.ticker;
    els.histDrawer.innerHTML = s.history
      .slice()
      .reverse()
      .map(line => `<div class="bt-hist-line">${line}</div>`)
      .join('');

    const locked = s.phase !== BATTLE_PHASES.PLAYER_TURN;
    els.actions.querySelectorAll('button').forEach(btn => {
      const act = btn.dataset.act;
      if (act === 'skill') {
        btn.disabled = locked || s.player.resolve < s.companion.skill.cost;
      } else if (act === 'retreat') {
        btn.disabled = locked || isTutorial;
      } else {
        btn.disabled = locked;
      }
    });

    triggerBattleVisuals(s);
  }

  function showSummaryModal(result, rewards) {
    const isWin = result.outcome === BATTLE_PHASES.VICTORY;
    const isDefeat = result.outcome === BATTLE_PHASES.DEFEAT;
    const title = isWin
      ? (isTutorial ? 'Training Complete!' : (enemy.isBoss ? 'Milestone Boss Cleared!' : 'Encounter Cleared!'))
      : isDefeat
        ? 'Rest Needed at Camp'
        : 'Retreated Safely';

    const subtitle = isWin
      ? (isTutorial
          ? 'Clean 3-zone 3D combat & Resolve Shields mastered.'
          : (rewards?.campUpgraded ? `Camp upgraded to Tier ${rewards.newCampTier.tier}: ${rewards.newCampTier.name}!` : `Cleared ${enemy.name} on the ${stageName} trail.`))
      : isDefeat
        ? 'Your real-world savings are 100% untouched. Recover Trail Energy at Camp via your next deposit or daily rest.'
        : 'You stepped back from the trail. Your savings and goal progress remain safe.';

    const rewardRows = isWin && rewards ? `
      <div class="bt-reward-grid">
        <div class="bt-reward-item"><strong>+${rewards.timberGain || 0}</strong><span>Camp Timber</span></div>
        <div class="bt-reward-item"><strong>+${rewards.xpGain || 0}</strong><span>Companion XP</span></div>
        <div class="bt-reward-item"><strong>${Math.ceil(result.remainingHp)}/${result.maxHp}</strong><span>HP Left</span></div>
      </div>
    ` : `
      <div class="bt-reward-grid">
        <div class="bt-reward-item"><strong>${Math.ceil(result.remainingHp)}/${result.maxHp}</strong><span>HP Left</span></div>
        <div class="bt-reward-item"><strong>${result.turns}</strong><span>Turns</span></div>
        <div class="bt-reward-item"><strong>100%</strong><span>Savings Safe</span></div>
      </div>
    `;

    const primaryLabel = isTutorial
      ? 'Arrive at 3D Camp'
      : isWin
        ? (rewards?.goalCompletedNow ? 'Celebrate 100% Goal!' : 'Continue Trail')
        : 'Return to Camp';

    els.summaryCard.innerHTML = `
      <div class="bt-sum-badge ${isWin ? 'is-win' : 'is-retreat'}">${isWin ? 'VICTORY' : isDefeat ? 'RECOVER' : 'RETREAT'}</div>
      <h2>${title}</h2>
      <p class="bt-sum-sub">${subtitle}</p>
      ${rewardRows}
      <div class="bt-sum-actions">
        <button type="button" class="btn btn-primary wide" data-sum="continue">${primaryLabel}</button>
        ${!isTutorial && isWin && !rewards?.goalCompletedNow
          ? '<button type="button" class="btn btn-ghost wide" data-sum="camp">Return to Camp</button>'
          : ''}
      </div>
    `;

    els.summaryModal.hidden = false;
    els.summaryCard.querySelectorAll('[data-sum]').forEach(btn => {
      btn.onclick = () => {
        playSfx('tap', sound);
        triggerHaptic('light', haptics);
        cleanup();
        onNextStep?.(btn.dataset.sum, rewards);
      };
    });
  }

  els.histBtn.onclick = () => {
    historyOpen = !historyOpen;
    els.histDrawer.hidden = !historyOpen;
    els.histBtn.setAttribute('aria-expanded', String(historyOpen));
  };

  els.actions.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    triggerHaptic('light', haptics);
    engine.performAction(btn.dataset.act);
  });

  engine = createBattleEngine({
    enemy,
    companionId,
    companionLevel,
    streak,
    resolveShields,
    relics,
    stageName,
    nodeIndex,
    totalNodes,
    isTutorial,
    onStateChange: renderState,
    onPopup: spawnPopup,
    onSfx: (kind) => playSfx(kind, sound),
    onComplete: (result) => {
      const rewards = onBattleFinished?.(result) || null;
      setTimeout(() => showSummaryModal(result, rewards), 360);
    },
  });

  engine.start();

  function cleanup() {
    engine?.destroy();
    stage3d?.destroy();
    stage3d = null;
    container.hidden = true;
    container.innerHTML = '';
  }

  return { cleanup };
}
