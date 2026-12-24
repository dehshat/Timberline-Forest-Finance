// Timberline v6 — Live Three.js 3D Battle Arena for the Middle Zone of battle-ui.js
// Renders real 3D Companion (Ember/Pip/Reed) vs 3D Creature/Boss with 3D projectiles, bursts & Resolve Shield dome.

import * as THREE from './vendor/three.module.min.js';
import { createBuddyCharacter, createEnemyCharacter } from './valley3d-characters.js';

const COMPANION_TO_3D = {
  ember: 'marten',
  pip: 'pika',
  reed: 'kingfisher',
};

const ENEMY_TO_3D = {
  imp: 'slime',
  gremlin: 'slime',
  leech: 'wisp',
  wisp: 'wisp',
  mimic: 'golem',
  shade: 'phantom',
  phantom: 'phantom',
  golem: 'golem',
  drake: 'dragonet',
  boss_bramble: 'golem',
  boss_mire: 'phantom',
  boss_glacier: 'dragonet',
  boss_summit: 'dragonet',
};

export function createBattle3DStage(host, {
  companionId = 'ember',
  companionLevel = 1,
  enemySprite = 'imp',
  enemyColor = '#F472B6',
  isBoss = false,
  skyTop = '#102421',
  skyBot = '#1E3D34',
}) {
  let destroyed = false;
  let rafId = 0;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null; // Graceful fallback if WebGL is unavailable
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.className = 'bt-3d-canvas';
  host.innerHTML = '';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(skyBot, 0.045);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  camera.position.set(0.4, 3.1, 7.6);
  camera.lookAt(0, 1.15, 0);

  // Alpine dusk lighting
  const hemi = new THREE.HemisphereLight('#D8ECFF', '#1C3029', 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#FFE5BC', 1.65);
  keyLight.position.set(5, 9, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(enemyColor, 0.75);
  rimLight.position.set(-6, 4, -5);
  scene.add(rimLight);

  // 3D Alpine Clearing Platform + Pine Ring
  const groundGeo = new THREE.CylinderGeometry(5.8, 6.6, 0.6, 32);
  const groundMat = new THREE.MeshStandardMaterial({ color: '#1F3A2F', roughness: 0.92, metalness: 0.04 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = -0.3;
  scene.add(ground);

  const ringGeo = new THREE.RingGeometry(2.7, 2.85, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#E89B4C', side: THREE.DoubleSide, transparent: true, opacity: 0.35 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  // Decorative background pines
  const pineMat = new THREE.MeshStandardMaterial({ color: '#132922', roughness: 0.9 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4A3426', roughness: 0.95 });
  [[-4.4, -2.8, 1.1], [-2.6, -4.1, 1.35], [0.4, -4.5, 1.0], [3.0, -3.9, 1.25], [4.6, -2.5, 1.05]].forEach(([x, z, s]) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 0.8 * s, 6), trunkMat);
    t.position.y = 0.4 * s;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.85 * s, 1.8 * s, 7), pineMat);
    c1.position.y = 1.5 * s;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.62 * s, 1.4 * s, 7), pineMat);
    c2.position.y = 2.4 * s;
    g.add(t, c1, c2);
    g.position.set(x, 0, z);
    scene.add(g);
  });

  // 3D Companion (left foreground)
  const evoStage = Math.min(5, Math.max(1, Math.ceil(companionLevel / 2)));
  const buddy = createBuddyCharacter(COMPANION_TO_3D[companionId] || 'marten', evoStage);
  buddy.root.position.set(-1.85, 0, 1.05);
  buddy.root.rotation.y = Math.PI * 0.36;
  buddy.root.scale.setScalar(1.38);
  scene.add(buddy.root);

  // 3D Resolve Shield Dome around Companion
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 22, 18),
    new THREE.MeshBasicMaterial({ color: '#6CC4DC', transparent: true, opacity: 0.22, wireframe: false })
  );
  shieldMesh.position.set(-1.85, 0.95, 1.05);
  shieldMesh.visible = false;
  scene.add(shieldMesh);

  // 3D Wild Creature / Milestone Boss (right midground)
  const enemy3dKind = ENEMY_TO_3D[enemySprite] || 'slime';
  const enemy = createEnemyCharacter(enemy3dKind);
  enemy.root.position.set(1.85, 0, -0.75);
  enemy.root.rotation.y = -Math.PI * 0.65;
  enemy.root.scale.setScalar(isBoss ? 1.55 : 1.18);
  scene.add(enemy.root);

  // Golden crown aura for Milestone Bosses
  let bossRing = null;
  if (isBoss) {
    bossRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.06, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#F59E0B', transparent: true, opacity: 0.72 })
    );
    bossRing.rotation.x = Math.PI / 2;
    bossRing.position.set(1.85, 0.14, -0.75);
    scene.add(bossRing);
  }

  // Dynamic projectiles & particle bursts
  const projectiles = [];
  const particles = [];
  let buddyHop = 0;
  let camShake = 0;

  function spawnBurst(pos, hex, count = 18, scale = 1) {
    const geo = new THREE.OctahedronGeometry(0.11 * scale, 0);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.4;
      scene.add(m);
      particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * 3.2,
        vz: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
      });
    }
  }

  function launchProjectile(from, to, hex, big = false) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(big ? 0.34 : 0.2, 14, 14),
      new THREE.MeshBasicMaterial({ color: hex })
    );
    mesh.position.copy(from);
    scene.add(mesh);
    projectiles.push({ mesh, from: from.clone(), to: to.clone(), t: 0, dur: big ? 0.34 : 0.26, big, color: hex });
  }

  function resize() {
    if (destroyed) return;
    const w = Math.max(120, host.clientWidth || 360);
    const h = Math.max(120, host.clientHeight || 220);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(host);

  let lastT = performance.now();
  function tick(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const sec = now / 1000;

    if (buddyHop > 0) buddyHop = Math.max(0, buddyHop - dt * 2.8);
    const hopY = Math.sin(buddyHop * Math.PI) * 0.9;
    buddy.update(dt, sec, 0.15, hopY);
    enemy.update(dt, sec);

    if (shieldMesh.visible) {
      shieldMesh.rotation.y = sec * 0.7;
      shieldMesh.material.opacity = 0.16 + Math.sin(sec * 3.2) * 0.06;
    }
    if (bossRing) {
      bossRing.rotation.z = sec * 0.9;
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.t += dt / p.dur;
      if (p.t >= 1) {
        scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        spawnBurst(p.to, p.color, p.big ? 26 : 14, p.big ? 1.3 : 0.95);
        camShake = p.big ? 0.22 : 0.12;
        projectiles.splice(i, 1);
      } else {
        p.mesh.position.lerpVectors(p.from, p.to, p.t);
        p.mesh.position.y += Math.sin(p.t * Math.PI) * (p.big ? 1.35 : 0.65);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const bp = particles[i];
      bp.life -= dt;
      if (bp.life <= 0) {
        scene.remove(bp.mesh);
        bp.mesh.material.dispose();
        particles.splice(i, 1);
      } else {
        bp.mesh.position.x += bp.vx * dt;
        bp.mesh.position.y += bp.vy * dt;
        bp.mesh.position.z += bp.vz * dt;
        bp.vy -= 8.5 * dt;
        bp.mesh.material.opacity = Math.max(0, bp.life / bp.maxLife);
      }
    }

    // Gentle cinematic camera sway + impact shake
    const sx = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
    const sy = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
    if (camShake > 0) camShake = Math.max(0, camShake - dt * 1.4);

    camera.position.set(0.35 + Math.sin(sec * 0.45) * 0.35 + sx, 3.05 + Math.cos(sec * 0.35) * 0.1 + sy, 7.5);
    camera.lookAt(0, 1.1, 0);

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(tick);

  return {
    setShieldVisible(on) {
      shieldMesh.visible = Boolean(on);
    },
    playPlayerAttack(isSkill = false) {
      buddyHop = 1;
      const from = new THREE.Vector3(-1.4, 1.0, 0.85);
      const to = new THREE.Vector3(1.75, 1.15, -0.65);
      launchProjectile(from, to, isSkill ? '#FFD166' : '#E89B4C', isSkill);
      setTimeout(() => enemy.triggerHurt?.(), isSkill ? 300 : 220);
    },
    playPlayerHeal() {
      buddyHop = 0.85;
      spawnBurst(new THREE.Vector3(-1.85, 1.05, 1.05), '#7CC494', 20, 1.1);
    },
    playEnemyAttack() {
      enemy.triggerLunge?.();
      const from = new THREE.Vector3(1.6, 1.15, -0.55);
      const to = new THREE.Vector3(-1.75, 1.0, 0.95);
      launchProjectile(from, to, enemyColor, isBoss);
    },
    playVictory() {
      buddyHop = 1;
      spawnBurst(new THREE.Vector3(1.85, 1.2, -0.75), '#FFD166', 32, 1.35);
      enemy.root.visible = false;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      renderer.dispose();
      host.innerHTML = '';
    },
  };
}
