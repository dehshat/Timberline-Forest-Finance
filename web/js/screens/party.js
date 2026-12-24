// Timberline v6 — Tab 3: Party (Companion Progression, Skills & Permanent Relics)

import { COMPANIONS, RELIC_CATALOG } from '../schema.js';
import { computeAnalytics, xpForNextLevel } from '../finance-engine.js';
import { companionSvg, iconSvg } from '../art-svg.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderPartyScreen(container, state, actions) {
  const activeComp = COMPANIONS[state.companion.id] || COMPANIONS.ember;
  const analytics = computeAnalytics(state);
  const nextXp = xpForNextLevel(state.companion.level);
  const xpPct = Math.min(100, Math.round((state.companion.xp / nextXp) * 100));
  const streakActive = analytics.streak >= 3;

  const rosterHtml = Object.values(COMPANIONS).map(c => {
    const selected = c.id === state.companion.id;
    return `
      <button type="button" class="roster-card ${selected ? 'is-selected' : ''}" data-comp="${c.id}">
        <div class="roster-art">${companionSvg(c.id)}</div>
        <div class="roster-info">
          <div class="roster-top">
            <strong>${c.name}</strong>
            <span class="role-tag">${c.role}</span>
          </div>
          <span class="roster-skill"><b>${c.skill.name}:</b> ${c.skill.desc}</span>
          <span class="roster-passive">${c.passive}</span>
        </div>
      </button>
    `;
  }).join('');

  const ownedRelics = state.camp.relics || [];
  const relicsHtml = RELIC_CATALOG.map(r => {
    const earned = ownedRelics.find(o => o.relicId === r.id);
    return `
      <div class="relic-card ${earned ? 'is-owned' : 'is-locked'}">
        <div class="relic-icon" style="--rc:${r.color}">${iconSvg(r.icon)}</div>
        <div class="relic-copy">
          <strong>${esc(r.name)}</strong>
          <span>${esc(r.bonus)}</span>
          <small>${earned ? `Earned from ${esc(earned.goalName)}` : 'Complete a 100% Goal & Summit Boss'}</small>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="screen-pad">
      <header class="page-head">
        <div>
          <span class="eyebrow">COMPANION &amp; RELICS</span>
          <h1>Trail Party</h1>
        </div>
        <span class="res-pill ${state.companion.resolveShields > 0 ? 'has-shield' : ''}">
          ${iconSvg('shield')} <b>${state.companion.resolveShields} Shields</b>
        </span>
      </header>

      <!-- Active Companion Showcase -->
      <section class="party-hero">
        <div class="party-avatar" style="--comp-col:${activeComp.color}">
          ${companionSvg(activeComp.id)}
        </div>
        <div class="party-stats">
          <div class="party-title-row">
            <h2>${esc(state.companion.nickname || activeComp.name)}</h2>
            <span class="lv-pill">Lv.${state.companion.level}</span>
          </div>
          <p class="party-species">${activeComp.species} · ${activeComp.role}</p>
          <div class="xp-row">
            <span>XP ${state.companion.xp} / ${nextXp}</span>
            <span>${state.companion.battlesWon} wins</span>
          </div>
          <div class="xp-track"><div class="xp-fill" style="width:${xpPct}%"></div></div>
          <div class="streak-buff-row ${streakActive ? 'is-live' : ''}">
            ${iconSvg('flame')}
            <span>${streakActive
              ? `Streak Synergy Active (${analytics.streak} days!)`
              : `Build a 3-day savings streak to empower ${activeComp.name} (${analytics.streak}/3)`}</span>
          </div>
        </div>
      </section>

      <!-- Switch Companion Roster -->
      <section class="section-block">
        <div class="section-head">
          <h3>Companion Roster</h3>
          <span>Tap to switch active partner</span>
        </div>
        <div class="roster-stack">
          ${rosterHtml}
        </div>
      </section>

      <!-- Permanent Relics / Trophies -->
      <section class="section-block">
        <div class="section-head">
          <h3>Camp Relics (${ownedRelics.length}/${RELIC_CATALOG.length})</h3>
          <span>Permanent Goal Trophies</span>
        </div>
        <div class="relic-grid">
          ${relicsHtml}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-comp]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.comp !== state.companion.id) {
        actions.selectCompanion(btn.dataset.comp);
      }
    });
  });
}
