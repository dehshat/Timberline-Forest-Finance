// Timberline 3D Open-World Engine — 800x800 Full Exploration, Seamless Boat, Collectibles, Habit Shrines & Pokemon-Style Buddy Battles
import * as THREE from './vendor/three.module.min.js';
import { clamp, hourOf } from './util.js';
import { paletteAt, finalPalette, season } from './map.js';
import { look } from './companion.js';
import { forgedRelics, prestigeSummary } from './prestige.js';
import {
  WORLD_SIZE, WALK_LIMIT, WATER_LEVEL, LANDMARKS,
  getTerrainHeight, getWalkHeight, isWaterAt, getRegionAt,
  createProceduralTextures,
} from './valley3d-terrain.js';
import { createRangerCharacter, createBuddyCharacter, createBoatMesh } from './valley3d-characters.js';
import { buildOpenWorld } from './valley3d-world.js';
import { createBattleController } from './valley3d-battle.js';

const SAVE_KEY = 'timberline_v3_explore_v1';

function loadExploreSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { collected: [], pinecones: 0, habitsDone: 0 };
}

function saveExploreSave(data) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (_) {}
}

export function createValley3D(host, handlers = {}) {
  host.innerHTML = '';

  const saveData = loadExploreSave();
  const collectedSet = new Set(saveData.collected || []);

  // ============================================================================
  // 1. RENDERER, SCENE, CAMERA & LIGHTING
  // ============================================================================
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'valley3d-canvas';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#8dbad4', 0.0024);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 720);

  const hemiLight = new THREE.HemisphereLight('#c8e6ff', '#31543d', 0.88);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff5de', 1.65);
  sunLight.position.set(50, 72, 40);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 210;
  const sCam = 56;
  sunLight.shadow.camera.left = -sCam;
  sunLight.shadow.camera.right = sCam;
  sunLight.shadow.camera.top = sCam;
  sunLight.shadow.camera.bottom = -sCam;
  sunLight.shadow.bias = -0.0006;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // ============================================================================
  // 2. BUILD MASSIVE 800x800 WORLD, RANGER, BOAT & BUDDY
  // ============================================================================
  const textures = createProceduralTextures();
  const world = buildOpenWorld(scene, textures);

  // Restore previously collected items
  for (const col of world.collectibles) {
    if (collectedSet.has(col.id)) {
      col.collected = true;
      col.mesh.visible = false;
    }
  }

  const ranger = createRangerCharacter();
  const boat = createBoatMesh();
  boat.root.visible = false;
  scene.add(boat.root);

  const player = {
    x: LANDMARKS[0].spawnX,
    z: LANDMARKS[0].spawnZ,
    y: getWalkHeight(LANDMARKS[0].spawnX, LANDMARKS[0].spawnZ),
    yaw: Math.PI,
    vy: 0,
    jumpY: 0,
    speedNorm: 0,
    inBoat: false,
    walkTarget: null,
  };
  ranger.root.position.set(player.x, player.y, player.z);
  ranger.root.rotation.y = player.yaw;
  scene.add(ranger.root);

  let currentBuddyId = 'marten';
  let currentEvoStage = 1;
  let buddy = createBuddyCharacter(currentBuddyId, currentEvoStage);
  const buddyState = {
    x: player.x + 1.8,
    z: player.z + 1.4,
    y: getWalkHeight(player.x + 1.8, player.z + 1.4),
    yaw: Math.PI,
    vy: 0,
    jumpY: 0,
  };
  buddy.root.position.set(buddyState.x, buddyState.y, buddyState.z);
  scene.add(buddy.root);

  // Waypoint ring (works on both land and water!)
  const waypointRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.9, 24),
    new THREE.MeshBasicMaterial({ color: '#ffdf8e', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  waypointRing.rotation.x = -Math.PI / 2;
  waypointRing.visible = false;
  scene.add(waypointRing);

  // ============================================================================
  // 3. PARTICLES & 3D BATTLE PROJECTILES
  // ============================================================================
  const burstParticles = [];
  const projectiles = [];
  const burstGeo = new THREE.OctahedronGeometry(0.18, 0);
  const projGeo = new THREE.SphereGeometry(0.32, 12, 10);

  function spawnBurst(cx, cy, cz, colorHex = '#ffd166', count = 20, scale = 1.0) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(burstGeo, mat.clone());
      m.position.set(cx, cy, cz);
      m.scale.setScalar(scale);
      const a = Math.random() * Math.PI * 2;
      const sp = (2.0 + Math.random() * 4.2) * scale;
      scene.add(m);
      burstParticles.push({
        mesh: m,
        vx: Math.cos(a) * sp,
        vy: (2.8 + Math.random() * 3.8) * scale,
        vz: Math.sin(a) * sp,
        life: 0.95 + Math.random() * 0.45,
        maxLife: 1.4,
      });
    }
  }

  function launchProjectile(from, to, colorHex, isSpecial = false) {
    const count = isSpecial ? 5 : 1;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        projGeo,
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      m.scale.setScalar(isSpecial ? 1.55 : 0.95);
      m.position.copy(from);
      scene.add(m);
      projectiles.push({
        mesh: m,
        from: from.clone().add(new THREE.Vector3((i - (count - 1) / 2) * 0.45, (i % 2) * 0.35, 0)),
        to: to.clone(),
        t: -i * 0.12,
        dur: isSpecial ? 0.55 : 0.42,
        color: colorHex,
        isSpecial,
      });
    }
  }

  // ============================================================================
  // 4. OVERLAY HUD: RPG STATS, FULLSCREEN, WORLD MAP, JOYSTICK, HABIT CARD & BATTLE UI
  // ============================================================================
  const ui = document.createElement('div');
  ui.className = 'v3d-ui';
  ui.innerHTML = `
    <div class="v3d-stats">
      <span class="v3d-stat" data-stat="lv">★ LV.1</span>
      <span class="v3d-stat" data-stat="loot">🌲 0</span>
      <span class="v3d-stat v3d-boat-badge" data-stat="boat" hidden>⛵ Sailing</span>
    </div>
    <button type="button" class="v3d-mission" data-act="mission" title="Daily Patrol Goals">
      <span class="v3d-m-dot"></span>
      <span data-stat="mission">Patrol 0/3</span>
    </button>
    <div class="v3d-mission-card" hidden>
      <div class="v3d-maphead">
        <span>Daily Ranger Patrol (+3 Trees)</span>
        <button type="button" class="v3d-mapclose" data-act="mission">✕</button>
      </div>
      <div class="v3d-m-list" data-mlist></div>
    </div>
    <div class="v3d-zone" aria-live="polite">Campfire Clearing</div>
    <div class="v3d-top">
      <button type="button" class="v3d-btn" data-act="map" title="World Map">Map</button>
      <button type="button" class="v3d-btn" data-act="cam" title="Camera View">Follow</button>
      <button type="button" class="v3d-btn v3d-fsbtn" data-act="fs" title="Explore Fullscreen">⤢</button>
    </div>
    <div class="v3d-mapcard" hidden>
      <div class="v3d-maphead">
        <span>Timberline Continent (800m)</span>
        <button type="button" class="v3d-mapclose" data-act="map">✕</button>
      </div>
      <canvas class="v3d-minimap" width="200" height="200"></canvas>
      <div class="v3d-maplegend">
        <span><i style="background:#34d399"></i>Habit</span>
        <span><i style="background:#f43f5e"></i>Enemy</span>
        <span><i style="background:#ffd166"></i>Loot</span>
      </div>
      <div class="v3d-tp"></div>
    </div>
    <div class="v3d-habitcard" hidden>
      <div class="v3d-hb-title" data-hb="title">Habit Station</div>
      <div class="v3d-hb-desc" data-hb="desc"></div>
      <div class="v3d-hb-row">
        <span class="v3d-hb-rew" data-hb="rew"></span>
        <button type="button" class="v3d-hb-btn" data-act="doHabit">Complete</button>
      </div>
    </div>
    <div class="v3d-joy" aria-label="Move character">
      <div class="v3d-joy-knob"></div>
    </div>
    <div class="v3d-acts">
      <button type="button" class="v3d-actbtn" data-act="wave" title="Wave">👋</button>
      <button type="button" class="v3d-actbtn v3d-jumpbtn" data-act="jump" title="Jump">↑</button>
    </div>
    <div class="hint3d">Explore land &amp; sea · Walk into water to sail · Battle enemies!</div>
  `;
  host.appendChild(ui);

  const statLvEl     = ui.querySelector('[data-stat="lv"]');
  const statLootEl   = ui.querySelector('[data-stat="loot"]');
  const statBoatEl   = ui.querySelector('[data-stat="boat"]');
  const missionBtn   = ui.querySelector('.v3d-mission');
  const missionTxtEl = ui.querySelector('[data-stat="mission"]');
  const missionCard  = ui.querySelector('.v3d-mission-card');
  const missionList  = ui.querySelector('[data-mlist]');
  let movedDist = 0;
  let notifiedMove = false;
  const spawnGraceUntil = performance.now() + 4500;
  const zoneEl     = ui.querySelector('.v3d-zone');
  const mapCard    = ui.querySelector('.v3d-mapcard');
  const miniCanvas = ui.querySelector('.v3d-minimap');
  const miniCtx    = miniCanvas.getContext('2d');
  const tpWrap     = ui.querySelector('.v3d-tp');
  const habitCard  = ui.querySelector('.v3d-habitcard');
  const hbTitleEl  = ui.querySelector('[data-hb="title"]');
  const hbDescEl   = ui.querySelector('[data-hb="desc"]');
  const hbRewEl    = ui.querySelector('[data-hb="rew"]');
  const hbBtnEl    = ui.querySelector('[data-act="doHabit"]');
  const camBtn     = ui.querySelector('[data-act="cam"]');
  const fsBtn      = ui.querySelector('[data-act="fs"]');
  const joyEl      = ui.querySelector('.v3d-joy');
  const joyKnob    = ui.querySelector('.v3d-joy-knob');
  const actsEl     = ui.querySelector('.v3d-acts');
  const hintEl     = ui.querySelector('.hint3d');

  // ============================================================================
  // 5. POKEMON-STYLE BATTLE CONTROLLER INTEGRATION
  // ============================================================================
  const battle = createBattleController(ui, {
    onBuddyAttack(color, isSpecial, en) {
      buddyState.vy = isSpecial ? 7.5 : 5.2;
      const from = new THREE.Vector3(buddyState.x, buddyState.y + 1.0, buddyState.z);
      const to   = new THREE.Vector3(en.x, getWalkHeight(en.x, en.z) + 1.2, en.z);
      launchProjectile(from, to, color, isSpecial);
      setTimeout(() => {
        en.char.triggerHurt();
        spawnBurst(to.x, to.y, to.z, color, isSpecial ? 34 : 18, isSpecial ? 1.45 : 1.0);
      }, isSpecial ? 420 : 320);
    },
    onBuddyHeal(color) {
      buddyState.vy = 5.5;
      spawnBurst(buddyState.x, buddyState.y + 1.0, buddyState.z, color, 22, 1.1);
    },
    onEnemyAttack(color, en) {
      en.char.triggerLunge();
      const from = new THREE.Vector3(en.x, getWalkHeight(en.x, en.z) + 1.2, en.z);
      const to   = new THREE.Vector3(buddyState.x, buddyState.y + 1.0, buddyState.z);
      launchProjectile(from, to, color, false);
      setTimeout(() => {
        spawnBurst(to.x, to.y, to.z, color, 16, 0.9);
      }, 320);
    },
    onVictory(en, rewards) {
      saveData.pinecones = (saveData.pinecones || 0) + rewards.loot;
      saveExploreSave(saveData);
      updateStatsHUD();
      spawnBurst(en.x, getWalkHeight(en.x, en.z) + 1.2, en.z, '#ffd166', 36, 1.5);
      en.defeatedTimer = 45; // Respawns after 45s
      en.char.root.visible = false;
      handlers.onBattleWin?.(en, rewards);
      if (rewards.leveledUp) showZoneBanner(`★ Buddy reached Level ${rewards.lv}!`);
      renderMissionHUD();
    },
    onEnd(outcome, en) {
      joyEl.style.display = '';
      actsEl.style.display = '';
      if (en && outcome !== 'victory') {
        en.cooldown = 7.0; // Grace period after running/retreat
        // Step player slightly back from enemy
        const dx = player.x - en.x;
        const dz = player.z - en.z;
        const d = Math.hypot(dx, dz) || 1;
        player.x = clamp(player.x + (dx / d) * 4.5, -WALK_LIMIT, WALK_LIMIT);
        player.z = clamp(player.z + (dz / d) * 4.5, -WALK_LIMIT, WALK_LIMIT);
      }
      updateStatsHUD();
    },
  });

  function renderMissionHUD() {
    const p = handlers.getPatrol?.() || { habits: 0, pinecones: 0, battles: 0, claimed: false };
    const hDone = (p.habits || 0) >= 1;
    const cCount = Math.min(3, p.pinecones || 0);
    const cDone = cCount >= 3;
    const bDone = (p.battles || 0) >= 1;
    const done = (hDone ? 1 : 0) + (cDone ? 1 : 0) + (bDone ? 1 : 0);
    missionTxtEl.textContent = done === 3 ? 'Patrol ✓ 3/3' : `Patrol ${done}/3`;
    missionBtn.classList.toggle('done', done === 3);
    missionList.innerHTML = [
      { id: 'habit', done: hDone, label: 'Visit 1 Habit Shrine', prog: `${Math.min(1, p.habits || 0)}/1` },
      { id: 'pinecone', done: cDone, label: 'Collect 3 Pinecones', prog: `${cCount}/3` },
      { id: 'battle', done: bDone, label: 'Defeat 1 Impulse Monster', prog: `${Math.min(1, p.battles || 0)}/1` },
    ].map(item => `
      <div class="v3d-m-row${item.done ? ' done' : ''}">
        <span class="v3d-m-chk">${item.done ? '✓' : '○'}</span>
        <span class="v3d-m-lbl">${item.label} <small>${item.prog}</small></span>
        ${item.done ? '' : `<button type="button" class="v3d-m-go" data-guide="${item.id}">Guide</button>`}
      </div>
    `).join('');
  }

  function guideToNearest(kind) {
    let target = null;
    let bestD = Infinity;
    if (kind === 'habit') {
      for (const hb of world.habitBeacons) {
        const d = Math.hypot(hb.x - player.x, hb.z - player.z);
        if (d < bestD) { bestD = d; target = { x: hb.x, z: hb.z, label: hb.title }; }
      }
    } else if (kind === 'pinecone') {
      for (const col of world.collectibles) {
        if (col.collected) continue;
        const d = Math.hypot(col.x - player.x, col.z - player.z);
        if (d < bestD) { bestD = d; target = { x: col.x, z: col.z, label: col.label }; }
      }
    } else if (kind === 'battle') {
      for (const en of world.enemyAgents) {
        if (en.defeatedTimer > 0) continue;
        const d = Math.hypot(en.x - player.x, en.z - player.z);
        if (d < bestD) { bestD = d; target = { x: en.x, z: en.z, label: 'Impulse Monster' }; }
      }
    }
    if (target) {
      player.walkTarget = { x: target.x, z: target.z };
      const wy = isWaterAt(target.x, target.z) ? WATER_LEVEL + 0.15 : getWalkHeight(target.x, target.z) + 0.15;
      waypointRing.position.set(target.x, wy, target.z);
      waypointRing.visible = true;
      missionCard.hidden = true;
      showZoneBanner(`🧭 Heading to ${target.label} (${Math.round(bestD)}m)`);
    }
  }

  function updateStatsHUD() {
    const bp = battle.getProgress();
    statLvEl.textContent = `★ LV.${bp.lv}`;
    statLootEl.textContent = `🌲 ${saveData.pinecones || 0}`;
    statBoatEl.hidden = !player.inBoat;
    renderMissionHUD();
  }
  updateStatsHUD();

  function triggerBattle(en) {
    if (battle.isActive() || en.cooldown > 0 || en.defeatedTimer > 0) return;
    player.walkTarget = null;
    waypointRing.visible = false;
    habitCard.hidden = true;
    joyEl.style.display = 'none';
    actsEl.style.display = 'none';

    // Face Buddy & Ranger toward Enemy
    const dx = en.x - player.x;
    const dz = en.z - player.z;
    const yawToEnemy = Math.atan2(dx, dz);
    player.yaw = yawToEnemy;
    en.yaw = Math.atan2(-dx, -dz);
    en.char.root.rotation.y = en.yaw;

    // Position Buddy in front of Ranger facing the Enemy
    const dist = Math.hypot(dx, dz) || 1;
    buddyState.x = player.x + (dx / dist) * 2.2;
    buddyState.z = player.z + (dz / dist) * 2.2;
    buddyState.y = getWalkHeight(buddyState.x, buddyState.z);
    buddyState.yaw = yawToEnemy;

    battle.startBattle(en, currentBuddyId);
  }

  // ============================================================================
  // 6. HIGH-RES WORLD MINIMAP (800x800 Continent + Ocean + Islands!)
  // ============================================================================
  const miniBg = document.createElement('canvas');
  miniBg.width = 200;
  miniBg.height = 200;
  (function bakeMinimap() {
    const ctx = miniBg.getContext('2d');
    const img = ctx.createImageData(200, 200);
    for (let py = 0; py < 200; py++) {
      for (let px = 0; px < 200; px++) {
        const wx = ((px / 199) - 0.5) * WORLD_SIZE;
        const wz = ((py / 199) - 0.5) * WORLD_SIZE;
        const h = getTerrainHeight(wx, wz);
        const w = isWaterAt(wx, wz);
        let r = 52, g = 112, b = 70;
        if (w) { r = 24; g = 108; b = 136; }
        else if (h > 12.0) { r = 224; g = 236; b = 244; }
        else if (Math.hypot(wx + 175, wz + 25) < 75) { r = 192; g = 104; b = 72; }
        else if (Math.hypot(wx + 195, wz - 205) < 72) { r = 74; g = 58; b = 88; }
        else if (h < 0.7) { r = 212; g = 192; b = 142; }
        const idx = (py * 200 + px) * 4;
        img.data[idx] = r; img.data[idx + 1] = g; img.data[idx + 2] = b; img.data[idx + 3] = 245;
      }
    }
    ctx.putImageData(img, 0, 0);
  })();

  // Fast-travel buttons for all 10 regions!
  for (const lm of LANDMARKS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'v3d-tppill';
    b.textContent = lm.short;
    b.style.setProperty('--lmc', lm.color);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      teleportToLandmark(lm);
    });
    tpWrap.appendChild(b);
  }

  let lastRegionId = 'camp';
  let zoneTimer = 0;
  function showZoneBanner(text) {
    zoneEl.textContent = text;
    zoneEl.classList.add('show');
    clearTimeout(zoneTimer);
    zoneTimer = setTimeout(() => zoneEl.classList.remove('show'), 2600);
  }

  function teleportToLandmark(lm) {
    if (battle.isActive()) battle.endBattle('run');
    player.x = lm.spawnX;
    player.z = lm.spawnZ;
    player.inBoat = isWaterAt(player.x, player.z);
    player.y = player.inBoat ? WATER_LEVEL : getWalkHeight(player.x, player.z);
    player.walkTarget = null;
    waypointRing.visible = false;
    buddyState.x = player.x + 1.8;
    buddyState.z = player.z + 1.4;
    buddyState.y = getWalkHeight(buddyState.x, buddyState.z);
    spawnBurst(player.x, player.y + 1.5, player.z, lm.color, 22);
    lastRegionId = lm.id;
    showZoneBanner(lm.name);
    mapCard.hidden = true;
    updateStatsHUD();
  }

  // Habit station interaction state
  let activeHabit = null;

  // Camera state
  let camMode = 'follow';
  let camYaw = 0;
  let camPitch = 0.42;
  let camDist = 12.5;
  let isFullscreen = false;
  const camLookAt = new THREE.Vector3(player.x, player.y + 1.6, player.z);

  function setFullscreen(on) {
    isFullscreen = !!on;
    host.classList.toggle('fs3d', isFullscreen);
    fsBtn.textContent = isFullscreen ? '✕' : '⤢';
    resize();
  }

  ui.addEventListener('click', (e) => {
    const guideBtn = e.target.closest('[data-guide]');
    if (guideBtn) {
      e.stopPropagation();
      guideToNearest(guideBtn.dataset.guide);
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    e.stopPropagation();
    const act = btn.dataset.act;
    hintEl.classList.add('gone');
    if (act === 'fs') setFullscreen(!isFullscreen);
    else if (act === 'map') { mapCard.hidden = !mapCard.hidden; missionCard.hidden = true; }
    else if (act === 'mission') {
      missionCard.hidden = !missionCard.hidden;
      mapCard.hidden = true;
      renderMissionHUD();
      handlers.onMissionTap?.();
    }
    else if (act === 'cam') {
      camMode = camMode === 'follow' ? 'aerial' : 'follow';
      camBtn.textContent = camMode === 'follow' ? 'Follow' : 'Aerial';
    } else if (act === 'jump') {
      triggerJump();
    } else if (act === 'wave') {
      ranger.triggerWave();
      spawnBurst(player.x, player.y + 2.0, player.z, '#ffdf8e', 12);
    } else if (act === 'doHabit' && activeHabit) {
      activeHabit.doneToday = true;
      saveData.habitsDone = (saveData.habitsDone || 0) + 1;
      saveData.pinecones = (saveData.pinecones || 0) + 2;
      saveExploreSave(saveData);
      const res = battle.awardHabitXP(35);
      handlers.onHabit?.(activeHabit, res);
      updateStatsHUD();
      spawnBurst(player.x, player.y + 1.6, player.z, activeHabit.color, 30, 1.3);
      triggerJump();
      showZoneBanner(res.leveledUp
        ? `✨ Habit Complete! Buddy grew to LV.${res.lv}!`
        : `✨ ${activeHabit.title} Complete! +35 XP & +2 Pinecones`);
      habitCard.hidden = true;
    }
  });

  function triggerJump() {
    if (player.inBoat) return;
    if (player.jumpY <= 0.02) player.vy = 6.4;
    if (buddyState.jumpY <= 0.02) buddyState.vy = 7.0;
  }

  // ============================================================================
  // 7. INPUTS: JOYSTICK, ORBIT, PINCH-ZOOM, TAP-TO-EXPLORE (LAND & SEA!) & KEYBOARD
  // ============================================================================
  const joyState = { active: false, id: null, dx: 0, dy: 0, cx: 0, cy: 0 };
  const JOY_MAX = 36;

  function updateJoy(clientX, clientY) {
    let dx = clientX - joyState.cx;
    let dy = clientY - joyState.cy;
    const len = Math.hypot(dx, dy);
    if (len > JOY_MAX) { dx = (dx / len) * JOY_MAX; dy = (dy / len) * JOY_MAX; }
    joyState.dx = dx / JOY_MAX;
    joyState.dy = dy / JOY_MAX;
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    if (len > 4) {
      player.walkTarget = null;
      waypointRing.visible = false;
      hintEl.classList.add('gone');
    }
  }

  joyEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    joyEl.setPointerCapture(e.pointerId);
    const rect = joyEl.getBoundingClientRect();
    joyState.active = true; joyState.id = e.pointerId;
    joyState.cx = rect.left + rect.width / 2;
    joyState.cy = rect.top + rect.height / 2;
    updateJoy(e.clientX, e.clientY);
  });
  joyEl.addEventListener('pointermove', (e) => {
    if (!joyState.active || e.pointerId !== joyState.id) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  });
  function endJoy(e) {
    if (!joyState.active || e.pointerId !== joyState.id) return;
    joyState.active = false; joyState.dx = 0; joyState.dy = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
  }
  joyEl.addEventListener('pointerup', endJoy);
  joyEl.addEventListener('pointercancel', endJoy);

  const activePointers = new Map();
  let dragMoved = 0;
  let lastPinchDist = 0;
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const canvas = renderer.domElement;

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMoved = 0;
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = activePointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    dragMoved += Math.hypot(dx, dy);
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      camDist = clamp(camDist - (dist - lastPinchDist) * 0.05, 6.0, 36);
      lastPinchDist = dist;
    } else if (activePointers.size === 1) {
      camYaw -= dx * 0.0075;
      camPitch = clamp(camPitch + dy * 0.0055, 0.16, 1.25);
      if (dragMoved > 10) hintEl.classList.add('gone');
    }
  });
  function onCanvasPointerEnd(e) {
    const p = activePointers.get(e.pointerId);
    activePointers.delete(e.pointerId);
    if (p && dragMoved < 10 && activePointers.size === 0 && !battle.isActive()) {
      handleCanvasTap(e.clientX, e.clientY);
    }
  }
  canvas.addEventListener('pointerup', onCanvasPointerEnd);
  canvas.addEventListener('pointercancel', onCanvasPointerEnd);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camDist = clamp(camDist + e.deltaY * 0.015, 6.0, 36);
  }, { passive: false });

  function handleCanvasTap(clientX, clientY) {
    hintEl.classList.add('gone');
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    // 1. Tap Buddy -> Jump & Sparkle
    if (raycaster.intersectObject(buddy.root, true).length > 0) {
      triggerJump();
      spawnBurst(buddyState.x, buddyState.y + 1.0, buddyState.z, '#ffdf8e', 20);
      handlers.onTap?.();
      return;
    }

    // 2. Tap an Enemy -> Walk to or immediately start battle if close!
    for (const en of world.enemyAgents) {
      if (en.defeatedTimer > 0) continue;
      if (raycaster.intersectObject(en.char.root, true).length > 0) {
        if (Math.hypot(en.x - player.x, en.z - player.z) < 12) {
          triggerBattle(en);
        } else {
          player.walkTarget = { x: en.x, z: en.z };
          waypointRing.position.set(en.x, getWalkHeight(en.x, en.z) + 0.1, en.z);
          waypointRing.visible = true;
        }
        return;
      }
    }

    // 3. Tap anywhere on Terrain OR Water -> Walk or Sail there!
    const hits = raycaster.intersectObjects([world.terrainMesh, world.waterMesh], false);
    if (hits.length > 0) {
      const pt = hits[0].point;
      const tx = clamp(pt.x, -WALK_LIMIT, WALK_LIMIT);
      const tz = clamp(pt.z, -WALK_LIMIT, WALK_LIMIT);
      player.walkTarget = { x: tx, z: tz };
      const wy = isWaterAt(tx, tz) ? WATER_LEVEL + 0.14 : getWalkHeight(tx, tz) + 0.1;
      waypointRing.position.set(tx, wy, tz);
      waypointRing.visible = true;
    }
  }

  const keys = new Set();
  function onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    keys.add(e.code);
    if (e.code === 'Space' && isFullscreen && !battle.isActive()) { e.preventDefault(); triggerJump(); }
  }
  function onKeyUp(e) { keys.delete(e.code); }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // ============================================================================
  // 8. STATE SYNC (apply(M, S))
  // ============================================================================
  let nightFactor = 0.0;
  function apply(M, S) {
    if (!M || !S) return;
    const hr = hourOf(M.now);
    const skyMode = S.settings?.sky || 'auto';
    let effHour = hr;
    if (skyMode === 'dawn') effHour = 6.5;
    else if (skyMode === 'day') effHour = 13.0;
    else if (skyMode === 'dusk') effHour = 18.5;
    else if (skyMode === 'night') effHour = 23.0;

    if (effHour >= 8 && effHour <= 16.5) nightFactor = 0;
    else if (effHour >= 20.5 || effHour <= 4.5) nightFactor = 1;
    else if (effHour > 16.5 && effHour < 20.5) nightFactor = (effHour - 16.5) / 4.0;
    else nightFactor = 1 - (effHour - 4.5) / 3.5;

    const pal = finalPalette(paletteAt(M.now, skyMode), M.health ?? 0.85, M.haze ?? 0);
    const skyTop = pal?.sky?.[0] || (nightFactor > 0.5 ? '#0b1829' : '#2d6da8');
    const skyHor = pal?.sky?.[2] || pal?.sky?.[1] || (nightFactor > 0.5 ? '#1b2d42' : '#c8e4f5');

    scene.fog.color.set(skyHor);
    scene.fog.density = 0.0020 + (M.haze || 0) * 0.004 + nightFactor * 0.0012;

    const sunAngle = ((effHour - 6) / 12) * Math.PI;
    const sunDir = new THREE.Vector3(Math.cos(sunAngle) * 85, Math.max(22, Math.sin(sunAngle) * 95), 48);
    sunLight.intensity = 1.65 - nightFactor * 1.1;
    sunLight.color.set(nightFactor > 0.5 ? '#9cb9e8' : (effHour > 17 || effHour < 7.5 ? '#ffb570' : '#fff5de'));
    hemiLight.intensity = 0.88 - nightFactor * 0.42;
    hemiLight.color.set(skyHor);

    world.updateLightingAndSky(skyTop, skyHor, skyHor, nightFactor, sunDir);

    const t = S.trail || { id: 'marten' };
    const lk = look(t);
    const nextId = t.id || 'marten';
    const nextStage = lk?.stage || 1;
    if (nextId !== currentBuddyId || nextStage !== currentEvoStage) {
      scene.remove(buddy.root);
      currentBuddyId = nextId;
      currentEvoStage = nextStage;
      buddy = createBuddyCharacter(currentBuddyId, currentEvoStage);
      buddy.root.position.set(buddyState.x, buddyState.y, buddyState.z);
      scene.add(buddy.root);
    }

    const relics = forgedRelics(S, M.now) || [];
    const pres = prestigeSummary(S, M);
    world.syncWorldState({
      treeRatio: clamp((M.trees || 0) / 40, 0, 1),
      relicCount: relics.length,
      showSundial: !!(pres?.sundial || true),
      seasonName: season ? season(M.now) : 'summer',
    });
  }

  // ============================================================================
  // 9. LIVE WORLD MINIMAP RENDERING
  // ============================================================================
  function drawMinimap() {
    if (mapCard.hidden) return;
    miniCtx.clearRect(0, 0, 200, 200);
    miniCtx.drawImage(miniBg, 0, 0);

    const toMini = (wx, wz) => [
      ((wx / WORLD_SIZE) + 0.5) * 200,
      ((wz / WORLD_SIZE) + 0.5) * 200,
    ];

    // Uncollected collectibles (small yellow dots)
    miniCtx.fillStyle = '#ffd166';
    for (const c of world.collectibles) {
      if (c.collected) continue;
      const [cx, cy] = toMini(c.x, c.z);
      miniCtx.fillRect(cx - 1.2, cy - 1.2, 2.4, 2.4);
    }

    // Active Enemies (red dots)
    miniCtx.fillStyle = '#f43f5e';
    for (const en of world.enemyAgents) {
      if (en.defeatedTimer > 0) continue;
      const [ex, ey] = toMini(en.x, en.z);
      miniCtx.beginPath();
      miniCtx.arc(ex, ey, 2.6, 0, Math.PI * 2);
      miniCtx.fill();
    }

    // Habit Stations (emerald diamonds)
    miniCtx.fillStyle = '#34d399';
    for (const hb of world.habitBeacons) {
      const [hx, hy] = toMini(hb.x, hb.z);
      miniCtx.beginPath();
      miniCtx.arc(hx, hy, 3.3, 0, Math.PI * 2);
      miniCtx.fill();
    }

    // Landmarks
    for (const lm of LANDMARKS) {
      const [mx, my] = toMini(lm.x, lm.z);
      miniCtx.fillStyle = lm.color;
      miniCtx.beginPath();
      miniCtx.arc(mx, my, 3.8, 0, Math.PI * 2);
      miniCtx.fill();
      miniCtx.strokeStyle = '#081216';
      miniCtx.lineWidth = 1.2;
      miniCtx.stroke();
    }

    // Ranger arrow
    const [px, py] = toMini(player.x, player.z);
    miniCtx.save();
    miniCtx.translate(px, py);
    miniCtx.rotate(player.yaw);
    miniCtx.fillStyle = '#ffffff';
    miniCtx.beginPath();
    miniCtx.moveTo(0, 6);
    miniCtx.lineTo(-4.2, -4.5);
    miniCtx.lineTo(4.2, -4.5);
    miniCtx.closePath();
    miniCtx.fill();
    miniCtx.restore();
  }

  // ============================================================================
  // 10. MAIN 60 FPS GAME LOOP
  // ============================================================================
  let rafId = 0;
  let lastT = performance.now();
  let destroyed = false;

  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();

  function tick(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(tick);

    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const sec = now * 0.001;
    const inBattle = battle.isActive();

    // 1. Movement (disabled during turn-based battle)
    let moveX = 0, moveZ = 0, speedNorm = 0;
    if (!inBattle) {
      let inX = joyState.dx, inY = joyState.dy;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inY -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inY += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;

      const inLen = Math.hypot(inX, inY);
      if (inLen > 0.08) {
        const clamped = Math.min(1, inLen);
        const nx = inX / inLen, ny = inY / inLen;
        const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw);
        moveX = nx * cosY + ny * sinY;
        moveZ = -nx * sinY + ny * cosY;
        speedNorm = clamped * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.35 : 1.0);
      } else if (player.walkTarget) {
        const dx = player.walkTarget.x - player.x;
        const dz = player.walkTarget.z - player.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.0) {
          player.walkTarget = null;
          waypointRing.visible = false;
        } else {
          moveX = dx / d; moveZ = dz / d;
          speedNorm = Math.min(1, d * 0.38);
          waypointRing.scale.setScalar(0.92 + Math.sin(sec * 6) * 0.14);
        }
      }

      // Unrestricted Movement across the ENTIRE 800x800 Land & Sea!
      const MAX_SPEED = player.inBoat ? 20.5 : 11.8;
      if (speedNorm > 0.04) {
        const stepDist = MAX_SPEED * speedNorm * dt;
        player.x = clamp(player.x + moveX * stepDist, -WALK_LIMIT, WALK_LIMIT);
        player.z = clamp(player.z + moveZ * stepDist, -WALK_LIMIT, WALK_LIMIT);
        movedDist += stepDist;
        if (!notifiedMove && movedDist > 1.2) {
          notifiedMove = true;
          handlers.onMove?.();
        }

        const targetYaw = Math.atan2(moveX, moveZ);
        let diff = targetYaw - player.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.yaw += diff * Math.min(1, dt * (player.inBoat ? 7.5 : 11));
      }

      // Seamless Land <-> Boat Transition!
      const nowInWater = isWaterAt(player.x, player.z);
      if (nowInWater !== player.inBoat) {
        player.inBoat = nowInWater;
        boat.root.visible = player.inBoat;
        spawnBurst(player.x, WATER_LEVEL + 0.5, player.z, '#7ee8fa', 14, 0.9);
        updateStatsHUD();
      }
    }

    // Jump physics on land
    if (player.jumpY > 0 || player.vy !== 0) {
      player.jumpY += player.vy * dt;
      player.vy -= 18.5 * dt;
      if (player.jumpY <= 0) { player.jumpY = 0; player.vy = 0; }
    }
    player.speedNorm = THREE.MathUtils.lerp(player.speedNorm, speedNorm, Math.min(1, dt * 10));

    if (player.inBoat) {
      player.y = WATER_LEVEL + Math.sin(sec * 2.4) * 0.06;
      boat.root.position.set(player.x, player.y, player.z);
      boat.root.rotation.y = player.yaw;
      boat.update(dt, sec, player.speedNorm);
      // Ranger stands proudly at helm
      ranger.root.position.set(player.x - Math.sin(player.yaw) * 0.45, player.y + 0.14, player.z - Math.cos(player.yaw) * 0.45);
      ranger.root.rotation.y = player.yaw;
      ranger.update(dt, sec, 0, 0, nightFactor > 0.35);
      // Buddy rides happily at the bow!
      buddyState.x = player.x + Math.sin(player.yaw) * 1.15;
      buddyState.z = player.z + Math.cos(player.yaw) * 1.15;
      buddyState.y = player.y + 0.35;
      buddyState.yaw = player.yaw;
      buddy.root.position.set(buddyState.x, buddyState.y, buddyState.z);
      buddy.root.rotation.y = buddyState.yaw;
      buddy.update(dt, sec, player.speedNorm * 0.3, 0);
    } else {
      player.y = getWalkHeight(player.x, player.z);
      ranger.root.position.set(player.x, player.y, player.z);
      ranger.root.rotation.y = player.yaw;
      ranger.update(dt, sec, player.speedNorm, player.jumpY, nightFactor > 0.35);

      // Buddy follow AI on land
      let bSpeed = 0;
      if (!inBattle) {
        const desiredX = player.x - Math.sin(player.yaw) * 2.1 + Math.cos(player.yaw) * 1.25;
        const desiredZ = player.z - Math.cos(player.yaw) * 2.1 - Math.sin(player.yaw) * 1.25;
        const bdx = desiredX - buddyState.x, bdz = desiredZ - buddyState.z;
        const bDist = Math.hypot(bdx, bdz);
        if (bDist > 22) {
          buddyState.x = desiredX; buddyState.z = desiredZ;
        } else if (bDist > 0.6) {
          const sp = Math.min(bDist * 4.2, 13.5);
          buddyState.x += (bdx / bDist) * sp * dt;
          buddyState.z += (bdz / bDist) * sp * dt;
          const bYawTarget = Math.atan2(bdx, bdz);
          let bDiff = bYawTarget - buddyState.yaw;
          while (bDiff > Math.PI) bDiff -= Math.PI * 2;
          while (bDiff < -Math.PI) bDiff += Math.PI * 2;
          buddyState.yaw += bDiff * Math.min(1, dt * 10);
          bSpeed = Math.min(1, sp / 7.5);
        }
      }
      if (buddyState.jumpY > 0 || buddyState.vy !== 0) {
        buddyState.jumpY += buddyState.vy * dt;
        buddyState.vy -= 18.0 * dt;
        if (buddyState.jumpY <= 0) { buddyState.jumpY = 0; buddyState.vy = 0; }
      }
      buddyState.y = isWaterAt(buddyState.x, buddyState.z) ? WATER_LEVEL + 0.1 : getWalkHeight(buddyState.x, buddyState.z);
      buddy.root.position.set(buddyState.x, buddyState.y, buddyState.z);
      buddy.root.rotation.y = buddyState.yaw;
      buddy.update(dt, sec, bSpeed, buddyState.jumpY);
    }

    // 2. Exploration Checks: Region Banner, Collectibles, Habit Stations & Enemy Encounters
    if (!inBattle) {
      const reg = getRegionAt(player.x, player.z);
      if (reg && reg.id !== lastRegionId) {
        lastRegionId = reg.id;
        showZoneBanner(reg.name);
      }

      // Auto-collect glowing 3D collectibles!
      for (const col of world.collectibles) {
        if (col.collected) continue;
        if (Math.hypot(col.x - player.x, col.z - player.z) < 3.4) {
          col.collected = true;
          col.mesh.visible = false;
          collectedSet.add(col.id);
          saveData.collected = [...collectedSet];
          const amt = col.type === 'chest' ? 5 : col.type === 'crystal' ? 3 : 1;
          saveData.pinecones = (saveData.pinecones || 0) + amt;
          saveExploreSave(saveData);
          handlers.onPinecone?.(amt, col.label);
          updateStatsHUD();
          spawnBurst(col.x, col.baseY + 0.4, col.z, '#ffd166', 24, 1.15);
          showZoneBanner(`✨ Found ${col.label}! (+${amt} Pinecones)`);
        }
      }

      // Check proximity to Habit-Building Stations
      let nearHabit = null;
      for (const hb of world.habitBeacons) {
        if (Math.hypot(hb.x - player.x, hb.z - player.z) < 5.5) {
          nearHabit = hb;
          break;
        }
      }
      if (nearHabit !== activeHabit) {
        activeHabit = nearHabit;
        if (activeHabit) {
          hbTitleEl.textContent = activeHabit.title;
          hbDescEl.textContent = activeHabit.desc;
          hbRewEl.textContent = activeHabit.reward;
          hbBtnEl.textContent = activeHabit.doneToday ? 'Do Again' : activeHabit.action;
          habitCard.hidden = false;
        } else {
          habitCard.hidden = true;
        }
      }

      // Check proximity to Roaming 3D Enemies -> Start Pokemon-Style Battle! (Blocked during tutorial & spawn grace)
      if (!handlers.isLocked?.() && now > spawnGraceUntil) {
        for (const en of world.enemyAgents) {
          if (en.defeatedTimer > 0 || en.cooldown > 0) continue;
          if (Math.hypot(en.x - player.x, en.z - player.z) < 4.2) {
            triggerBattle(en);
            break;
          }
        }
      }
    }

    // 3. Camera (Exploration Follow / Aerial vs Dramatic Pokemon Battle Framing!)
    if (inBattle && battle.getEnemy()) {
      const en = battle.getEnemy();
      const midX = (buddyState.x + en.x) * 0.5;
      const midZ = (buddyState.z + en.z) * 0.5;
      const midY = (buddyState.y + getWalkHeight(en.x, en.z)) * 0.5 + 1.1;
      const dx = en.x - buddyState.x, dz = en.z - buddyState.z;
      const ang = Math.atan2(dx, dz) + Math.PI * 0.34;
      const bCamPos = new THREE.Vector3(midX + Math.sin(ang) * 9.5, midY + 3.2, midZ + Math.cos(ang) * 9.5);
      camera.position.lerp(bCamPos, Math.min(1, dt * 6));
      camLookAt.lerp(new THREE.Vector3(midX, midY, midZ), Math.min(1, dt * 8));
      camera.lookAt(camLookAt);
    } else {
      const baseDist = player.inBoat ? Math.max(camDist, 14.5) : camDist;
      const effDist = camMode === 'aerial' ? Math.max(baseDist * 2.5, 42) : baseDist;
      const effPitch = camMode === 'aerial' ? Math.max(camPitch, 0.96) : camPitch;
      const targetCamX = player.x + Math.sin(camYaw) * Math.cos(effPitch) * effDist;
      const targetCamZ = player.z + Math.cos(camYaw) * Math.cos(effPitch) * effDist;
      const groundAtCam = Math.max(WATER_LEVEL, getTerrainHeight(targetCamX, targetCamZ));
      const targetCamY = Math.max(groundAtCam + 1.6, player.y + 2.0 + Math.sin(effPitch) * effDist);

      camera.position.lerp(new THREE.Vector3(targetCamX, targetCamY, targetCamZ), Math.min(1, dt * 8.5));
      camLookAt.lerp(new THREE.Vector3(player.x, player.y + 1.6, player.z), Math.min(1, dt * 10));
      camera.lookAt(camLookAt);
    }

    // Shadow frustum follows player smoothly everywhere across the 800x800 world!
    sunLight.target.position.set(player.x, player.y, player.z);
    sunLight.position.set(player.x + 42, player.y + 62, player.z + 32);

    // 4. Update World, Battle Projectiles & Particles
    world.update(dt, sec, nightFactor, inBattle ? battle.getEnemy()?.id : null);

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.t += dt / pr.dur;
      if (pr.t >= 1) {
        scene.remove(pr.mesh);
        pr.mesh.material.dispose();
        projectiles.splice(i, 1);
      } else if (pr.t >= 0) {
        pr.mesh.position.lerpVectors(pr.from, pr.to, pr.t);
        pr.mesh.position.y += Math.sin(pr.t * Math.PI) * (pr.isSpecial ? 2.2 : 0.9);
      }
    }

    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const bp = burstParticles[i];
      bp.life -= dt;
      if (bp.life <= 0) {
        scene.remove(bp.mesh);
        bp.mesh.material.dispose();
        burstParticles.splice(i, 1);
      } else {
        bp.mesh.position.x += bp.vx * dt;
        bp.mesh.position.y += bp.vy * dt;
        bp.mesh.position.z += bp.vz * dt;
        bp.vy -= 9.5 * dt;
        bp.mesh.rotation.x += dt * 4;
        bp.mesh.rotation.y += dt * 5;
        bp.mesh.material.opacity = clamp(bp.life / bp.maxLife, 0, 1);
      }
    }

    drawMinimap();
    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(tick);

  return {
    apply,
    jump() { triggerJump(); },
    burst(kind = 'save') {
      const col = kind === 'gold' ? '#ffd166' : kind === 'relic' ? '#c084fc' : '#63e6be';
      spawnBurst(buddyState.x, buddyState.y + 1.1, buddyState.z, col, 24);
      spawnBurst(player.x, player.y + 1.6, player.z, col, 16);
      triggerJump();
    },
    resize,
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.dispose();
      host.innerHTML = '';
    },
  };
}
