// Timberline 3D Open World — Massive 800x800 Continent, 10 Regions, 3,200+ Assets, Collectibles, Habit Shrines & Enemies
import * as THREE from './vendor/three.module.min.js';
import {
  WORLD_SIZE, WALK_LIMIT, WATER_LEVEL, LANDMARKS, BRIDGES,
  getTerrainHeight, getWalkHeight, isWaterAt, getTrailFactor, getWaterDepth,
  getCanyonFactor, fbm2,
} from './valley3d-terrain.js';
import { createWildAnimal, createEnemyCharacter } from './valley3d-characters.js';

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mixHex(c1, c2, t) {
  return new THREE.Color(c1).lerp(new THREE.Color(c2), Math.max(0, Math.min(1, t)));
}

export const HABIT_STATIONS = [
  { id: 'breath',    x:    4, z:   -5, title: 'Mindful Breath Campfire',  action: 'Take 3 Deep Breaths',   desc: 'Pause for a calm 4-4-4 breathing reset by the fire.', reward: '+30 Buddy XP & Full Heal', color: '#f5b575' },
  { id: 'hydrate',   x:  -85, z:   46, title: 'Hydration Spring Well',    action: 'Log a Glass of Water',  desc: 'Stay hydrated on your adventure — sip water now!',     reward: '+25 Buddy XP & +2 Pinecones', color: '#38bdf8' },
  { id: 'focus',     x:   63, z:  -66, title: 'Lookout Focus Tower',      action: 'Start Focus Pledge',    desc: 'Commit to 15 mins of distraction-free deep focus.',    reward: '+40 Buddy XP & +2 Pinecones', color: '#e89b4c' },
  { id: 'save',      x:  -72, z:  -72, title: 'Crystal Savings Forge',    action: 'No-Spend Streak Boost', desc: 'Resist one impulse buy today and strengthen your vault.', reward: '+45 Buddy XP & +3 Pinecones', color: '#b794f4' },
  { id: 'move',      x:    5, z: -156, title: 'Alpine Trail Movement',    action: 'Quick Stretch / Walk',  desc: 'Roll your shoulders, stand up, or take a short walk.', reward: '+35 Buddy XP & +2 Pinecones', color: '#e2eef5' },
  { id: 'gratitude', x:  180, z:  140, title: 'Sunlit Gratitude Lantern', action: 'Release Sky Lantern',   desc: 'Name one good thing from today and light the harbor.', reward: '+35 Buddy XP & +2 Pinecones', color: '#ffd166' },
];

export function buildOpenWorld(scene, textures) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const dynamicLights = [];
  const glowingWindows = [];
  const relicMeshes = [];
  const clouds = [];
  const wildAgents = [];
  const enemyAgents = [];
  const collectibles = [];
  const habitBeacons = [];
  const lanternBulbs = [];

  // ============================================================================
  // 1. MASSIVE 800x800 HIGH-RES SCULPTED TERRAIN (220x220 segments)
  // ============================================================================
  const SEG = 220;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEG, SEG);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();

  const cGrassLow  = new THREE.Color('#387946');
  const cGrassMid  = new THREE.Color('#4f9152');
  const cGrassDry  = new THREE.Color('#749654');
  const cTrail     = new THREE.Color('#ad8e66');
  const cSand      = new THREE.Color('#dfc896');
  const cSeabed    = new THREE.Color('#1d4b58');
  const cRock      = new THREE.Color('#667178');
  const cCanyon    = new THREE.Color('#c86846');
  const cCanyonDk  = new THREE.Color('#8f4029');
  const cObsidian  = new THREE.Color('#2d2536');
  const cSnow      = new THREE.Color('#eef5fa');
  const cShrine    = new THREE.Color('#5a6b69');

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    const trail = getTrailFactor(x, z);
    const wDepth = getWaterDepth(x, z);
    const canyon = getCanyonFactor(x, z);
    const n1 = fbm2(x * 0.03 + 11, z * 0.03 - 7, 2);
    const slope = Math.hypot(
      getTerrainHeight(x + 2.2, z) - y,
      getTerrainHeight(x, z + 2.2) - y
    ) / 2.2;

    cTmp.copy(cGrassLow).lerp(cGrassMid, THREE.MathUtils.clamp((n1 + 0.5) * 0.9, 0, 1));
    if (y > 3.8) cTmp.lerp(cGrassDry, THREE.MathUtils.clamp((y - 3.8) * 0.1, 0, 0.55));

    // Redrock Canyon biome tint
    if (canyon > 0.02) {
      cTmp.lerp(slope > 0.4 ? cCanyonDk : cCanyon, THREE.MathUtils.clamp(canyon * 1.15, 0, 1));
    }

    // Obsidian Volcanic Isle tint (-195, 205)
    const dObs = Math.hypot(x + 195, z - 205);
    if (dObs < 78) {
      cTmp.lerp(cObsidian, THREE.MathUtils.clamp((1 - dObs / 78) * 1.2, 0, 0.92));
    }

    // Crystal Sanctuary mossy stone
    const dShrine = Math.hypot(x + 78, z + 78);
    if (dShrine < 22) cTmp.lerp(cShrine, (1 - dShrine / 22) * 0.45);

    // Coastal beaches, shores & seabed
    if (y < WATER_LEVEL + 0.95 || wDepth > 0.1) {
      const shoreT = THREE.MathUtils.clamp((WATER_LEVEL + 0.95 - y) * 1.15, 0, 1);
      cTmp.lerp(cSand, shoreT * 0.85);
      if (y < WATER_LEVEL - 0.35) {
        cTmp.lerp(cSeabed, THREE.MathUtils.clamp((WATER_LEVEL - 0.35 - y) * 0.45, 0, 0.96));
      }
    }

    // Dirt road trails
    if (trail > 0.02 && y > WATER_LEVEL + 0.3) {
      cTmp.lerp(cTrail, trail * 0.82);
    }

    // Steep rock cliffs
    if (slope > 0.48 && canyon < 0.35 && dObs > 75) {
      cTmp.lerp(cRock, THREE.MathUtils.clamp((slope - 0.48) * 2.0, 0, 1));
    }

    // Alpine snowcaps
    if (y > 12.5 && dObs > 78) {
      const snowT = THREE.MathUtils.clamp((y - 12.5) * 0.14 - slope * 0.22 + n1 * 0.18, 0, 1);
      cTmp.lerp(cSnow, snowT);
    }

    colors[i * 3]     = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terrainTex,
    roughness: 0.9,
    metalness: 0.02,
  }));
  terrainMesh.receiveShadow = true;
  terrainMesh.name = 'terrain';
  worldGroup.add(terrainMesh);

  // ============================================================================
  // 2. MASSIVE ANIMATED OCEAN, LAKE & RIVER WATER SHADER + WATERFALL
  // ============================================================================
  const waterUniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color('#34bfb7') },
    uDeep: { value: new THREE.Color('#0c3b52') },
    uSky: { value: new THREE.Color('#8ecae6') },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
  };

  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE * 1.15, WORLD_SIZE * 1.15, 96, 96);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.16 + uTime * 1.4) * 0.08 + cos(p.z * 0.19 - uTime * 1.15) * 0.07;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSky;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float r1 = sin(p.x * 0.45 + uTime * 1.8 + sin(p.y * 0.38) * 1.3);
        float r2 = cos(p.y * 0.52 - uTime * 1.5 + cos(p.x * 0.42) * 1.1);
        float ripple = (r1 + r2) * 0.5;
        vec3 n = normalize(vec3(ripple * 0.15, 1.0, (r1 - r2) * 0.13));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
        vec3 halfV = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(n, halfV), 0.0), 48.0);
        float distC = length(p);
        float depthT = smoothstep(180.0, 290.0, distC) * 0.65 + 0.25;
        vec3 col = mix(uShallow, uDeep, clamp(depthT, 0.0, 1.0));
        col = mix(col, uSky, clamp(fresnel * 0.55, 0.0, 0.65));
        col += vec3(1.0, 0.96, 0.88) * spec * 0.68;
        col += vec3(smoothstep(0.76, 0.95, ripple) * 0.16);
        gl_FragColor = vec4(col, 0.86);
      }
    `,
  }));
  waterMesh.position.y = WATER_LEVEL;
  worldGroup.add(waterMesh);

  // Cascading Waterfall into Emerald Lake at (119, 61)
  const wfMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: { uTime: waterUniforms.uTime, uColor: { value: new THREE.Color('#7ee8fa') } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float flow = fract(vUv.y * 3.0 + uTime * 1.45);
        float s = sin(vUv.x * 22.0 + sin(vUv.y * 9.0 + uTime * 3.2)) * 0.5 + 0.5;
        float foam = smoothstep(0.62, 1.0, s) * 0.5 + smoothstep(0.0, 0.25, 1.0 - vUv.y) * 0.48;
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        gl_FragColor = vec4(mix(uColor, vec3(0.96,0.99,1.0), clamp(foam+flow*0.2,0.0,1.0)), edge*0.84);
      }
    `,
  });
  const wfPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 13.5, 6, 12), wfMat);
  wfPlane.position.set(118, WATER_LEVEL + 6.2, 61);
  wfPlane.rotation.y = -Math.PI * 0.56;
  wfPlane.rotation.x = 0.22;
  worldGroup.add(wfPlane);

  // ============================================================================
  // SHARED MATERIALS
  // ============================================================================
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8f5d38', map: textures.woodTex, roughness: 0.82 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: '#583721', map: textures.woodTex, roughness: 0.86 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2e4a44', roughness: 0.78 });
  const roofAmberMat = new THREE.MeshStandardMaterial({ color: '#8c442a', roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#7a838a', map: textures.stoneTex, roughness: 0.9 });
  const redRockMat = new THREE.MeshStandardMaterial({ color: '#c45d3c', map: textures.stoneTex, roughness: 0.92 });
  const obsidianMat = new THREE.MeshStandardMaterial({ color: '#1b1626', roughness: 0.25, metalness: 0.55 });
  const lavaMat = new THREE.MeshStandardMaterial({ color: '#ff5722', emissive: '#ff3d00', emissiveIntensity: 1.0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f5c879', emissive: '#b87d28', emissiveIntensity: 0.3, roughness: 0.25, metalness: 0.85 });
  const winGlowMat = new THREE.MeshStandardMaterial({ color: '#ffe29a', emissive: '#ff9d3b', emissiveIntensity: 0.95, roughness: 0.25 });
  glowingWindows.push(winGlowMat);

  function placeOnGround(obj, x, z, yOff = 0) {
    obj.position.set(x, getTerrainHeight(x, z) + yOff, z);
    worldGroup.add(obj);
    return obj;
  }

  // ============================================================================
  // 3. ALL 10 HANDCRAFTED LANDMARKS
  // ============================================================================

  // 1) CAMPFIRE CLEARING (0, 0)
  const campGroup = new THREE.Group();
  campGroup.position.set(0, getTerrainHeight(0, 0), 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), stoneMat);
    st.position.set(Math.cos(a) * 1.15, 0.14, Math.sin(a) * 1.15);
    st.scale.set(1.15, 0.7, 1.0);
    campGroup.add(st);
  }
  const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.45, 12), new THREE.MeshBasicMaterial({ color: '#ff6d1f', transparent: true, opacity: 0.88 }));
  flameOuter.position.y = 0.75;
  campGroup.add(flameOuter);
  const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.98, 12), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.95 }));
  flameInner.position.y = 0.58;
  campGroup.add(flameInner);
  const campLight = new THREE.PointLight('#ff9436', 4.5, 28, 1.5);
  campLight.position.set(0, 1.8, 0);
  campGroup.add(campLight);
  dynamicLights.push({ light: campLight, baseIntensity: 4.5, flicker: true });

  for (const ang of [-0.6, 0.85, 2.35]) {
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 2.4, 12), woodMat);
    bench.rotation.z = Math.PI / 2;
    bench.rotation.y = ang + Math.PI / 2;
    bench.position.set(Math.cos(ang) * 3.1, 0.25, Math.sin(ang) * 3.1);
    campGroup.add(bench);
  }
  // Explorer Tent
  const tent = new THREE.Mesh(new THREE.CylinderGeometry(0, 2.3, 3.2, 3), new THREE.MeshStandardMaterial({ color: '#d4783b', roughness: 0.82 }));
  tent.rotation.set(0, Math.PI / 2 + 0.6, Math.PI / 2);
  tent.position.set(-6.5, 1.1, -3.5);
  tent.castShadow = true;
  campGroup.add(tent);
  worldGroup.add(campGroup);

  // 2) FIREWATCH LOOKOUT WATCHTOWER (68, -72)
  const tower = new THREE.Group();
  const tH = 12.0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, tH, 10), woodDarkMat);
      leg.position.set(sx * 2.3, tH * 0.5, sz * 2.3);
      leg.rotation.set(-sz * 0.06, 0, sx * 0.06);
      leg.castShadow = true;
      tower.add(leg);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.38, 6.2), woodMat);
  deck.position.y = tH;
  tower.add(deck);
  const cabinBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 4.2), woodMat);
  cabinBase.position.y = tH + 0.8;
  tower.add(cabinBase);
  const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.45, 4.1), winGlowMat);
  cabinWin.position.y = tH + 2.15;
  tower.add(cabinWin);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.4, 4), roofAmberMat);
  towerRoof.position.y = tH + 3.95;
  towerRoof.rotation.y = Math.PI / 4;
  tower.add(towerRoof);
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), beaconMat);
  beacon.position.set(0, tH + 6.4, 0);
  tower.add(beacon);
  placeOnGround(tower, 68, -72, -0.5);

  // 3) EMERALD LAKE DOCK & 2 ARCHED FOOTBRIDGES
  const lakeDock = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.28, 3.2), woodMat);
  lakeDock.position.set(70, WATER_LEVEL + 0.55, 55);
  lakeDock.rotation.y = -0.18;
  lakeDock.castShadow = true;
  worldGroup.add(lakeDock);

  for (const b of BRIDGES) {
    const bg = new THREE.Group();
    const steps = 13;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps - 0.5;
      const lx = u * b.length;
      const ly = WATER_LEVEL + 0.72 + Math.cos(u * Math.PI) * 0.85;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(b.length / steps * 0.94, 0.2, b.width), woodMat);
      plank.position.set(lx, ly, 0);
      plank.rotation.z = -Math.sin(u * Math.PI) * 0.14;
      plank.castShadow = true;
      bg.add(plank);
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.3, 8), woodDarkMat);
          post.position.set(lx, ly + 0.6, side * (b.width * 0.48));
          bg.add(post);
        }
      }
    }
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.yaw;
    worldGroup.add(bg);
  }

  // 4) TIMBERLINE VILLAGE (-88, 42) — 3 Cabins + Wishing Well + Waterwheel
  function buildCabin(x, z, rotY, scale = 1, warmRoof = false) {
    const cg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.0, 4.2), woodMat);
    body.position.y = 1.5;
    body.castShadow = true;
    cg.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.7, 4), warmRoof ? roofAmberMat : roofMat);
    roof.position.y = 4.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    cg.add(roof);
    for (const wx of [-1.4, 1.4]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.14), winGlowMat);
      win.position.set(wx, 1.75, 2.12);
      cg.add(win);
    }
    cg.scale.setScalar(scale);
    cg.rotation.y = rotY;
    placeOnGround(cg, x, z, -0.2);
  }
  buildCabin(-95, 36, 0.55, 1.08, true);
  buildCabin(-82, 50, 2.6, 1.0, false);
  buildCabin(-98, 50, 1.2, 0.95, true);

  const millWheel = new THREE.Group();
  millWheel.add(new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.2, 10, 24), woodDarkMat));
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.16), woodMat);
    sp.rotation.z = (i / 8) * Math.PI * 2;
    millWheel.add(sp);
  }
  millWheel.position.set(-78, WATER_LEVEL + 1.8, 34);
  worldGroup.add(millWheel);

  // 5) CRYSTAL SANCTUARY (-78, -78) — Monoliths + Floating Forged Relics + Sundial
  const shrine = new THREE.Group();
  shrine.position.set(-78, getTerrainHeight(-78, -78), -78);
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 9.2, 0.65, 24), stoneMat);
  dais.position.y = 0.28;
  shrine.add(dais);
  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(5.0, 5.45, 36),
    new THREE.MeshBasicMaterial({ color: '#b794f4', transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.65;
  shrine.add(runeRing);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const mono = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.2 + (i % 2) * 1.1, 0.85), stoneMat);
    mono.position.set(Math.cos(a) * 7.5, 2.5, Math.sin(a) * 7.5);
    mono.rotation.y = -a;
    mono.castShadow = true;
    shrine.add(mono);
  }
  const relicColors = ['#7df9ff', '#c084fc', '#fbbf24', '#34d399', '#f472b6', '#60a5fa', '#fb923c', '#a7f3d0'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52, 0),
      new THREE.MeshStandardMaterial({ color: relicColors[i], emissive: relicColors[i], emissiveIntensity: 0.7, roughness: 0.15 })
    );
    crystal.scale.set(0.75, 1.6, 0.75);
    crystal.position.set(Math.cos(a) * 3.8, 2.6, Math.sin(a) * 3.8);
    crystal.userData = { baseY: 2.6, phase: i * 0.85 };
    shrine.add(crystal);
    relicMeshes.push(crystal);
  }
  const sundial = new THREE.Group();
  const sdPed = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 1.5, 16), obsidianMat);
  sdPed.position.y = 1.0;
  sundial.add(sdPed);
  const sdDial = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.16, 24), goldMat);
  sdDial.position.y = 1.8;
  sundial.add(sdDial);
  shrine.add(sundial);
  worldGroup.add(shrine);

  // 6) ALPINE SUMMIT PASS (0, -165) — Grand Stone Arch & Cairn
  const summit = new THREE.Group();
  for (const sx of [-3.6, 3.6]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.8, 1.6), stoneMat);
    pil.position.set(sx, 3.2, 0);
    pil.castShadow = true;
    summit.add(pil);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.4, 1.8), stoneMat);
  lintel.position.set(0, 6.8, 0);
  summit.add(lintel);
  const summitFlag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.9, 6, 2), new THREE.MeshStandardMaterial({ color: '#e89b4c', side: THREE.DoubleSide }));
  summitFlag.position.set(6.2, 4.4, 2.5);
  summit.add(summitFlag);
  placeOnGround(summit, 0, -165, -0.5);

  // 7) SUNLIT HARBOR (185, 145) — Grand Pier + Coastal Lighthouse!
  const harbor = new THREE.Group();
  const pier = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 4.2), woodMat);
  pier.position.set(8, 0.8, 8);
  pier.rotation.y = -0.65;
  pier.castShadow = true;
  harbor.add(pier);
  // Coastal Lighthouse
  const lhTower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.5, 16, 16), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 }));
  lhTower.position.set(-4, 8, -4);
  lhTower.castShadow = true;
  harbor.add(lhTower);
  const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.25, 4.5, 16), new THREE.MeshStandardMaterial({ color: '#d9483b', roughness: 0.75 }));
  lhStripe.position.set(-4, 7.5, -4);
  harbor.add(lhStripe);
  const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.2, 16), winGlowMat);
  lhLamp.position.set(-4, 17, -4);
  harbor.add(lhLamp);
  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.4, 16), roofAmberMat);
  lhRoof.position.set(-4, 19.2, -4);
  harbor.add(lhRoof);
  placeOnGround(harbor, 185, 145, -0.3);

  // 8) REDROCK CANYON (-175, -25) — Giant Sandstone Arch & Mesa Spires
  const canyonGroup = new THREE.Group();
  for (const sx of [-5.5, 5.5]) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.2, 14, 8), redRockMat);
    spire.position.set(sx, 6.5, 0);
    spire.castShadow = true;
    canyonGroup.add(spire);
  }
  const canyonArch = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.8, 3.2), redRockMat);
  canyonArch.position.set(0, 13.2, 0);
  canyonGroup.add(canyonArch);
  placeOnGround(canyonGroup, -175, -25, -1.0);

  // 9) TREASURE ATOLL (235, -185) — Tropical Island & Giant Golden Treasure Shrine
  const atollGroup = new THREE.Group();
  const giantChest = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.2), woodDarkMat);
  giantChest.position.y = 1.1;
  giantChest.castShadow = true;
  atollGroup.add(giantChest);
  const chestGold = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.35, 2.35), goldMat);
  chestGold.position.y = 1.65;
  atollGroup.add(chestGold);
  placeOnGround(atollGroup, 235, -185, -0.1);

  // 10) OBSIDIAN SPIRE ISLE (-195, 205) — Volcanic Obelisks & Lava Ring
  const obsGroup = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(1.4, 8.5 + (i % 2) * 3.5, 5), obsidianMat);
    sp.position.set(Math.cos(a) * 9.5, 4.2, Math.sin(a) * 9.5);
    sp.rotation.z = Math.cos(a) * 0.14;
    sp.castShadow = true;
    obsGroup.add(sp);
  }
  const lavaPool = new THREE.Mesh(new THREE.CircleGeometry(5.2, 20), lavaMat);
  lavaPool.rotation.x = -Math.PI / 2;
  lavaPool.position.y = 0.25;
  obsGroup.add(lavaPool);
  placeOnGround(obsGroup, -195, 205, -0.2);

  // ============================================================================
  // 4. 3,200+ INSTANCED 3D ASSETS (60 FPS ACROSS 800x800 CONTINENT & ISLANDS!)
  // ============================================================================
  const rng = seededRng(20261223);

  function isClearForProp(x, z, pad = 10) {
    if (isWaterAt(x, z)) return false;
    if (getTrailFactor(x, z) > 0.22) return false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < pad) return false;
    }
    return true;
  }

  const MAX_SPRUCE = 1050;
  const MAX_PINE   = 820;
  const MAX_BIRCH  = 480;
  const MAX_PALM   = 240;

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 2.5, 8); trunkGeo.translate(0, 1.25, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3c24', map: textures.barkTex, roughness: 0.9 });
  const birchTrunkMat = new THREE.MeshStandardMaterial({ color: '#e6e2d8', roughness: 0.85 });

  const spC1 = new THREE.ConeGeometry(2.2, 4.2, 10); spC1.translate(0, 3.4, 0);
  const spC2 = new THREE.ConeGeometry(1.55, 3.4, 10); spC2.translate(0, 5.6, 0);
  const spMat1 = new THREE.MeshStandardMaterial({ color: '#21543d', roughness: 0.82 });
  const spMat2 = new THREE.MeshStandardMaterial({ color: '#307352', roughness: 0.78 });

  const piC1 = new THREE.ConeGeometry(1.55, 6.2, 10); piC1.translate(0, 5.2, 0);
  const piMat = new THREE.MeshStandardMaterial({ color: '#1b473a', roughness: 0.84 });

  const biCr = new THREE.DodecahedronGeometry(1.9, 1); biCr.translate(0, 4.5, 0);
  const biMat = new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.78 });

  const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.3, 5.2, 8); palmTrunkGeo.translate(0, 2.6, 0);
  const palmCrownGeo = new THREE.ConeGeometry(2.6, 1.35, 7); palmCrownGeo.translate(0, 5.2, 0);
  const palmMat = new THREE.MeshStandardMaterial({ color: '#3b8c47', roughness: 0.75 });

  const spruceTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_SPRUCE);
  const spruceL1 = new THREE.InstancedMesh(spC1, spMat1, MAX_SPRUCE);
  const spruceL2 = new THREE.InstancedMesh(spC2, spMat2, MAX_SPRUCE);

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_PINE);
  const pineL1 = new THREE.InstancedMesh(piC1, piMat, MAX_PINE);

  const birchTrunks = new THREE.InstancedMesh(trunkGeo, birchTrunkMat, MAX_BIRCH);
  const birchCrowns = new THREE.InstancedMesh(biCr, biMat, MAX_BIRCH);

  const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, MAX_PALM);
  const palmCrowns = new THREE.InstancedMesh(palmCrownGeo, palmMat, MAX_PALM);

  [spruceTrunks, spruceL1, spruceL2, pineTrunks, pineL1, birchTrunks, birchCrowns, palmTrunks, palmCrowns].forEach((im) => {
    im.castShadow = true;
    im.receiveShadow = true;
    worldGroup.add(im);
  });

  const dummy = new THREE.Object3D();
  const colVar = new THREE.Color();

  function scatterForest(maxCount, trunkIM, foliageIMs, colorsArr, mode) {
    let placed = 0, guard = 0;
    while (placed < maxCount && guard < maxCount * 10) {
      guard++;
      const x = (rng() - 0.5) * (WORLD_SIZE - 60);
      const z = (rng() - 0.5) * (WORLD_SIZE - 60);
      const y = getTerrainHeight(x, z);
      if (mode === 'palm') {
        if (y < WATER_LEVEL + 0.25 || y > 3.6 || !isClearForProp(x, z, 9)) continue;
        // Prefer coasts & tropical islands
        const r = Math.hypot(x, z);
        if (r < 145) continue;
      } else {
        if (y < WATER_LEVEL + 1.1 || y > 14.5 || !isClearForProp(x, z, 11)) continue;
        if (getCanyonFactor(x, z) > 0.45) continue;
        if (Math.hypot(x + 195, z - 205) < 75) continue;
      }

      const s = 0.8 + rng() * 0.85;
      dummy.position.set(x, y - 0.2, z);
      dummy.rotation.set((rng() - 0.5) * 0.1, rng() * Math.PI * 2, (rng() - 0.5) * 0.1);
      dummy.scale.set(s, s * (0.9 + rng() * 0.25), s);
      dummy.updateMatrix();
      trunkIM.setMatrixAt(placed, dummy.matrix);
      foliageIMs.forEach((fm, idx) => {
        fm.setMatrixAt(placed, dummy.matrix);
        colVar.set(colorsArr[idx]).offsetHSL((rng() - 0.5) * 0.03, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.06);
        fm.setColorAt(placed, colVar);
      });
      placed++;
    }
    trunkIM.count = placed;
    trunkIM.instanceMatrix.needsUpdate = true;
    foliageIMs.forEach((fm) => {
      fm.count = placed;
      fm.instanceMatrix.needsUpdate = true;
      if (fm.instanceColor) fm.instanceColor.needsUpdate = true;
    });
  }

  scatterForest(MAX_SPRUCE, spruceTrunks, [spruceL1, spruceL2], ['#21543d', '#307352'], 'forest');
  scatterForest(MAX_PINE, pineTrunks, [pineL1], ['#1b473a'], 'forest');
  scatterForest(MAX_BIRCH, birchTrunks, [birchCrowns], ['#d9a441'], 'forest');
  scatterForest(MAX_PALM, palmTrunks, [palmCrowns], ['#3b8c47'], 'palm');

  // Rocks & Redrock Boulders (320)
  const MAX_ROCKS = 320;
  const rockIM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.15, 1), stoneMat, MAX_ROCKS);
  rockIM.castShadow = true;
  let rPlaced = 0;
  for (let i = 0; i < MAX_ROCKS * 5 && rPlaced < MAX_ROCKS; i++) {
    const x = (rng() - 0.5) * (WORLD_SIZE - 50);
    const z = (rng() - 0.5) * (WORLD_SIZE - 50);
    if (!isClearForProp(x, z, 8)) continue;
    const y = getTerrainHeight(x, z);
    const sx = 0.8 + rng() * 2.2, sy = 0.6 + rng() * 1.6, sz = 0.8 + rng() * 2.0;
    dummy.position.set(x, y + sy * 0.22, z);
    dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockIM.setMatrixAt(rPlaced, dummy.matrix);
    colVar.set(getCanyonFactor(x, z) > 0.3 ? '#c45d3c' : '#6b767c').offsetHSL(0, 0, (rng() - 0.5) * 0.14);
    rockIM.setColorAt(rPlaced, colVar);
    rPlaced++;
  }
  rockIM.count = rPlaced;
  rockIM.instanceMatrix.needsUpdate = true;
  if (rockIM.instanceColor) rockIM.instanceColor.needsUpdate = true;
  worldGroup.add(rockIM);

  // Wildflowers (420) & Bushes (260)
  const MAX_BUSHES = 260;
  const bushIM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.82, 1), new THREE.MeshStandardMaterial({ color: '#397c47', roughness: 0.85 }), MAX_BUSHES);
  let bPlaced = 0;
  for (let i = 0; i < MAX_BUSHES * 5 && bPlaced < MAX_BUSHES; i++) {
    const x = (rng() - 0.5) * (WORLD_SIZE - 80);
    const z = (rng() - 0.5) * (WORLD_SIZE - 80);
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.5 || y > 9.5 || !isClearForProp(x, z, 7)) continue;
    const s = 0.75 + rng() * 0.9;
    dummy.position.set(x, y + s * 0.35, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.2, s * 0.78, s * 1.2);
    dummy.updateMatrix();
    bushIM.setMatrixAt(bPlaced, dummy.matrix);
    bPlaced++;
  }
  bushIM.count = bPlaced;
  bushIM.instanceMatrix.needsUpdate = true;
  worldGroup.add(bushIM);

  const MAX_FLOWERS = 420;
  const flowerIM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.28, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 }), MAX_FLOWERS);
  const fPal = ['#ffd166', '#ff8fab', '#a0c4ff', '#fefae0', '#cdb4db', '#ff9f1c'];
  let fPlaced = 0;
  for (let i = 0; i < MAX_FLOWERS * 4 && fPlaced < MAX_FLOWERS; i++) {
    const x = (rng() - 0.5) * (WORLD_SIZE - 80);
    const z = (rng() - 0.5) * (WORLD_SIZE - 80);
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.4 || y > 8.5 || isWaterAt(x, z)) continue;
    const s = 0.7 + rng() * 0.85;
    dummy.position.set(x, y + 0.18 * s, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.3, s * 0.7, s * 1.3);
    dummy.updateMatrix();
    flowerIM.setMatrixAt(fPlaced, dummy.matrix);
    flowerIM.setColorAt(fPlaced, colVar.set(fPal[Math.floor(rng() * fPal.length)]));
    fPlaced++;
  }
  flowerIM.count = fPlaced;
  flowerIM.instanceMatrix.needsUpdate = true;
  if (flowerIM.instanceColor) flowerIM.instanceColor.needsUpdate = true;
  worldGroup.add(flowerIM);

  // ============================================================================
  // 5. 45 GLOWING ANIMATED 3D COLLECTIBLES (Pinecones, Crystals, Chests)
  // ============================================================================
  const cPineMat = new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#e89b4c', emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.6 });
  const cCrysMat = new THREE.MeshStandardMaterial({ color: '#7df9ff', emissive: '#06b6d4', emissiveIntensity: 0.75, roughness: 0.15, metalness: 0.3 });
  const cChestMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.55 });

  // Place collectibles near landmarks, trails, beaches, and ocean islands!
  const cRng = seededRng(777888);
  let cId = 0;
  for (let i = 0; i < 45; i++) {
    let cx, cz;
    if (i < LANDMARKS.length * 2) {
      const lm = LANDMARKS[i % LANDMARKS.length];
      const ang = cRng() * Math.PI * 2;
      const dist = 10 + cRng() * 24;
      cx = lm.x + Math.cos(ang) * dist;
      cz = lm.z + Math.sin(ang) * dist;
    } else {
      cx = (cRng() - 0.5) * 580;
      cz = (cRng() - 0.5) * 580;
    }
    const onWater = isWaterAt(cx, cz);
    const cy = onWater ? WATER_LEVEL + 0.75 : getWalkHeight(cx, cz) + 0.95;
    const type = i % 5 === 0 ? 'chest' : (i % 3 === 0 ? 'crystal' : 'pinecone');

    const cg = new THREE.Group();
    if (type === 'chest') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 0.62), cChestMat);
      cg.add(box);
    } else if (type === 'crystal') {
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), cCrysMat);
      crys.scale.set(0.8, 1.5, 0.8);
      cg.add(crys);
    } else {
      const cone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), cPineMat);
      cone.scale.set(0.85, 1.25, 0.85);
      cg.add(cone);
    }
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.74, 18),
      new THREE.MeshBasicMaterial({ color: type === 'crystal' ? '#7df9ff' : '#ffe066', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.55;
    cg.add(halo);
    cg.position.set(cx, cy, cz);
    worldGroup.add(cg);

    collectibles.push({
      id: `col_${cId++}`,
      type,
      label: type === 'chest' ? 'Treasure Chest' : type === 'crystal' ? 'Crystal Shard' : 'Golden Pinecone',
      x: cx,
      z: cz,
      baseY: cy,
      mesh: cg,
      collected: false,
      phase: cRng() * Math.PI * 2,
    });
  }

  // ============================================================================
  // 6. 6 INTERACTIVE HABIT-BUILDING STATIONS (Glowing Golden Pillars on Map!)
  // ============================================================================
  for (const hs of HABIT_STATIONS) {
    const hg = new THREE.Group();
    const hy = getWalkHeight(hs.x, hs.z);
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.0, 28),
      new THREE.MeshBasicMaterial({ color: hs.color, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.08;
    hg.add(pad);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.9, 10.5, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: hs.color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 5.2;
    hg.add(beam);

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: hs.color, emissive: hs.color, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    orb.position.y = 2.2;
    hg.add(orb);

    hg.position.set(hs.x, hy, hs.z);
    worldGroup.add(hg);
    habitBeacons.push({ ...hs, group: hg, orb, pad, doneToday: false });
  }

  // ============================================================================
  // 7. 16 ROAMING 3D POKEMON-STYLE BATTLE ENEMIES ACROSS THE WORLD!
  // ============================================================================
  const enemySpawns = [
    { kind: 'slime',    hx:  18, hz:  12, r: 10 },
    { kind: 'slime',    hx: -22, hz: -14, r: 12 },
    { kind: 'slime',    hx: -60, hz:  32, r: 12 },
    { kind: 'slime',    hx:  45, hz:  38, r: 12 },
    { kind: 'wisp',     hx:  48, hz: -45, r: 14 },
    { kind: 'wisp',     hx: -52, hz: -52, r: 14 },
    { kind: 'wisp',     hx:  80, hz:  22, r: 14 },
    { kind: 'wisp',     hx: -115, hz: 18, r: 15 },
    { kind: 'golem',    hx: -150, hz: -15, r: 15 },
    { kind: 'golem',    hx: -185, hz: -48, r: 16 },
    { kind: 'golem',    hx:  145, hz: 118, r: 14 },
    { kind: 'phantom',  hx:  -12, hz: -135, r: 16 },
    { kind: 'phantom',  hx:   24, hz: -148, r: 16 },
    { kind: 'phantom',  hx: -175, hz: 185, r: 16 },
    { kind: 'dragonet', hx:  225, hz: -165, r: 18 },
    { kind: 'dragonet', hx: -205, hz: 215, r: 18 },
  ];

  enemySpawns.forEach((es, idx) => {
    const ec = createEnemyCharacter(es.kind);
    const ey = getWalkHeight(es.hx, es.hz);
    ec.root.position.set(es.hx, ey, es.hz);
    worldGroup.add(ec.root);
    enemyAgents.push({
      id: `en_${idx}`,
      ...es,
      char: ec,
      x: es.hx,
      z: es.hz,
      yaw: 0,
      tx: es.hx,
      tz: es.hz,
      wait: rng() * 2,
      cooldown: 0,
      defeatedTimer: 0,
    });
  });

  // ============================================================================
  // 8. SKY DOME, SUN/MOON, STARS, CLOUDS & ROAMING WILD ANIMALS
  // ============================================================================
  const skyUniforms = {
    uTop: { value: new THREE.Color('#2d6da8') },
    uHorizon: { value: new THREE.Color('#c8e4f5') },
    uGround: { value: new THREE.Color('#27473e') },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(560, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround; varying vec3 vPos;
        void main(){
          float h = vPos.y;
          vec3 col = h >= 0.0 ? mix(uHorizon, uTop, pow(clamp(h,0.0,1.0), 0.58)) : mix(uHorizon, uGround, clamp(-h*3.5,0.0,1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);

  const celestialOrb = new THREE.Mesh(
    new THREE.SphereGeometry(16, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#fff4cf', fog: false })
  );
  scene.add(celestialOrb);

  const starCount = 650;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(0.12 + rng() * 0.88);
    const r = 510;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 2.4, transparent: true, opacity: 0.0, fog: false });
  scene.add(new THREE.Points(starGeo, starMat));

  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, transparent: true, opacity: 0.86 });
  for (let i = 0; i < 28; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(5.5 + rng() * 4.5, 10, 8), cloudMat);
      puff.position.set((p - 1.5) * 6.0, (rng() - 0.5) * 2.0, (rng() - 0.5) * 4.0);
      puff.scale.set(1.4, 0.72, 1.0);
      cg.add(puff);
    }
    cg.position.set((rng() - 0.5) * 680, 56 + rng() * 24, (rng() - 0.5) * 680);
    cg.userData = { speed: 1.2 + rng() * 1.4 };
    scene.add(cg);
    clouds.push(cg);
  }

  // Roaming Wild Valley Buddies (16 friendly animals)
  const wildConfigs = [
    { kind: 'stag',    hx: -28, hz: -38, r: 16, speed: 1.7 },
    { kind: 'stag',    hx:  36, hz: -32, r: 16, speed: 1.6 },
    { kind: 'fox',     hx: -35, hz:  22, r: 14, speed: 2.2 },
    { kind: 'fox',     hx:  28, hz:  14, r: 14, speed: 2.1 },
    { kind: 'bear',    hx: 112, hz: -24, r: 14, speed: 1.3 },
    { kind: 'bear',    hx: -120, hz: -18, r: 14, speed: 1.2 },
    { kind: 'otter',   hx:  74, hz:  68, r: 10, speed: 1.9 },
    { kind: 'leopard', hx: -16, hz: -125, r: 16, speed: 2.3 },
    { kind: 'hare',    hx: -14, hz:  18, r: 10, speed: 2.5 },
    { kind: 'hare',    hx:  22, hz: -18, r: 10, speed: 2.4 },
    { kind: 'eagle',   hx:  30, hz: -65, r: 65, speed: 7.5, flying: true, alt: 32 },
    { kind: 'eagle',   hx: -45, hz:  45, r: 75, speed: 8.0, flying: true, alt: 38 },
  ];
  for (const cfg of wildConfigs) {
    const animal = createWildAnimal(cfg.kind);
    const a = rng() * Math.PI * 2;
    const x = cfg.hx + Math.cos(a) * (cfg.r * 0.5);
    const z = cfg.hz + Math.sin(a) * (cfg.r * 0.5);
    animal.root.position.set(x, cfg.flying ? cfg.alt : getWalkHeight(x, z), z);
    worldGroup.add(animal.root);
    wildAgents.push({ ...cfg, animal, x, z, yaw: a, tx: x, tz: z, wait: rng() * 3, phase: rng() * Math.PI * 2 });
  }

  // ============================================================================
  // 9. UPDATE & STATE SYNC
  // ============================================================================
  function syncWorldState({ treeRatio = 1, relicCount = 3, showSundial = true, seasonName = 'summer' }) {
    const ratio = THREE.MathUtils.clamp(0.55 + treeRatio * 0.45, 0.55, 1.0);
    spruceTrunks.count = Math.floor(MAX_SPRUCE * ratio);
    spruceL1.count = spruceTrunks.count;
    spruceL2.count = spruceTrunks.count;
    pineTrunks.count = Math.floor(MAX_PINE * ratio);
    pineL1.count = pineTrunks.count;
    birchTrunks.count = Math.floor(MAX_BIRCH * ratio);
    birchCrowns.count = birchTrunks.count;

    if (seasonName === 'autumn') biMat.color.set('#e07a32');
    else if (seasonName === 'winter') biMat.color.set('#dce8f0');
    else if (seasonName === 'spring') biMat.color.set('#84c96a');
    else biMat.color.set('#d9a441');

    const showRelics = Math.max(2, Math.min(8, relicCount + 2));
    relicMeshes.forEach((m, i) => { m.visible = i < showRelics; });
    sundial.visible = !!showSundial;
  }

  function updateLightingAndSky(skyTop, skyHor, fogHex, nightFactor, sunDir) {
    skyUniforms.uTop.value.set(skyTop);
    skyUniforms.uHorizon.value.set(skyHor);
    skyUniforms.uGround.value.set(fogHex);
    waterUniforms.uSky.value.set(skyHor);
    waterUniforms.uSunDir.value.copy(sunDir).normalize();

    celestialOrb.position.copy(sunDir).normalize().multiplyScalar(420);
    celestialOrb.material.color.set(nightFactor > 0.5 ? '#e8f1ff' : '#fff2c2');
    starMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.35) * 1.4, 0, 0.92);
    cloudMat.color.copy(mixHex('#ffffff', '#3d4f69', nightFactor * 0.72));
    glowingWindows.forEach((m) => { m.emissiveIntensity = 0.28 + nightFactor * 1.15; });
  }

  function update(dt, sec, nightFactor, battleEnemyId = null) {
    waterUniforms.uTime.value = sec;

    const fl = 0.88 + Math.sin(sec * 11.5) * 0.14;
    flameOuter.scale.set(1, fl, 1);
    flameInner.scale.set(1, fl * 0.95, 1);
    beaconMat.color.set(Math.sin(sec * 3.2) > 0.15 ? '#ff3b30' : '#4a1210');
    millWheel.rotation.z = -sec * 0.75;
    runeRing.rotation.z = sec * 0.18;
    summitFlag.rotation.y = Math.sin(sec * 4.5) * 0.18;

    for (const dl of dynamicLights) {
      if (dl.flicker) dl.light.intensity = dl.baseIntensity * fl * (0.65 + nightFactor * 0.85);
    }
    for (const rm of relicMeshes) {
      if (!rm.visible) continue;
      rm.position.y = rm.userData.baseY + Math.sin(sec * 2.1 + rm.userData.phase) * 0.3;
      rm.rotation.y = sec * 0.9 + rm.userData.phase;
    }
    for (const c of clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 360) c.position.x = -360;
    }

    // Animate collectibles
    for (const col of collectibles) {
      if (col.collected) continue;
      col.mesh.position.y = col.baseY + Math.sin(sec * 2.8 + col.phase) * 0.22;
      col.mesh.rotation.y = sec * 1.6 + col.phase;
    }

    // Animate Habit Station beacons
    for (const hb of habitBeacons) {
      hb.orb.position.y = 2.2 + Math.sin(sec * 2.4) * 0.28;
      hb.orb.rotation.y = sec * 1.2;
      hb.pad.scale.setScalar(0.95 + Math.sin(sec * 3.2) * 0.06);
    }

    // Animate & patrol Enemies
    for (const en of enemyAgents) {
      if (en.cooldown > 0) en.cooldown = Math.max(0, en.cooldown - dt);
      if (en.defeatedTimer > 0) {
        en.defeatedTimer = Math.max(0, en.defeatedTimer - dt);
        en.char.root.visible = en.defeatedTimer <= 0;
        continue;
      }
      en.char.update(dt, sec);
      if (en.id === battleEnemyId) continue; // Frozen in battle stance

      en.wait -= dt;
      const dx = en.tx - en.x;
      const dz = en.tz - en.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.8) {
        if (en.wait <= 0) {
          const a = rng() * Math.PI * 2;
          const rr = rng() * en.r;
          const nx = en.hx + Math.cos(a) * rr;
          const nz = en.hz + Math.sin(a) * rr;
          if (!isWaterAt(nx, nz)) { en.tx = nx; en.tz = nz; }
          en.wait = 1.6 + rng() * 2.5;
        }
      } else {
        const sp = 2.1;
        const nx = en.x + (dx / d) * Math.min(d, sp * dt);
        const nz = en.z + (dz / d) * Math.min(d, sp * dt);
        if (!isWaterAt(nx, nz)) {
          en.x = nx;
          en.z = nz;
          en.yaw = Math.atan2(dx, dz);
          en.char.root.position.set(en.x, getWalkHeight(en.x, en.z), en.z);
          en.char.root.rotation.y = en.yaw;
        } else {
          en.tx = en.x;
          en.tz = en.z;
        }
      }
    }

    // Animate Wild Animals
    for (const w of wildAgents) {
      if (w.flying) {
        const ang = sec * 0.16 + w.phase;
        const nx = w.hx + Math.cos(ang) * w.r;
        const nz = w.hz + Math.sin(ang) * w.r;
        w.animal.root.position.set(nx, w.alt + Math.sin(sec + w.phase) * 2.0, nz);
        w.animal.root.rotation.y = Math.atan2(nx - w.x, nz - w.z);
        w.x = nx; w.z = nz;
        if (w.animal.parts.wings) {
          const flp = Math.sin(sec * 4.2 + w.phase) * 0.25;
          w.animal.parts.wings[0].rotation.z = flp;
          w.animal.parts.wings[1].rotation.z = -flp;
        }
        continue;
      }
      w.wait -= dt;
      const dx = w.tx - w.x, dz = w.tz - w.z, dist = Math.hypot(dx, dz);
      if (dist < 0.7) {
        if (w.wait <= 0) {
          const a = rng() * Math.PI * 2;
          const nx = w.hx + Math.cos(a) * rng() * w.r;
          const nz = w.hz + Math.sin(a) * rng() * w.r;
          if (!isWaterAt(nx, nz)) { w.tx = nx; w.tz = nz; }
          w.wait = 2.0 + rng() * 3.0;
        }
      } else {
        const nx = w.x + (dx / dist) * Math.min(dist, w.speed * dt);
        const nz = w.z + (dz / dist) * Math.min(dist, w.speed * dt);
        if (!isWaterAt(nx, nz)) {
          w.x = nx; w.z = nz;
          w.yaw = Math.atan2(dx, dz);
          w.animal.root.position.set(w.x, getWalkHeight(w.x, w.z), w.z);
          w.animal.root.rotation.y = w.yaw;
        } else { w.tx = w.x; w.tz = w.z; }
      }
    }
  }

  return {
    worldGroup,
    terrainMesh,
    waterMesh,
    collectibles,
    habitBeacons,
    enemyAgents,
    syncWorldState,
    updateLightingAndSky,
    update,
  };
}
