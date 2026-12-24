// Smooth, high-quality sculpted 3D characters for Timberline:
// 1) Animated User Explorer / Forest Ranger with hat, backpack, glowing camp lantern, and flowing scarf.
// 2) Smooth Pokemon/Nintendo-style Companion Buddies (Ember / Pip / Reed) with articulated limbs,
//    glossy multi-layered eyes, animated fluffy tails/wings, evolution crests & celestial halos.
// 3) Animated Wild Valley Wildlife (Alpine Stag, Red Fox, Black Bear, Snowshoe Hare, River Otter,
//    Great Horned Owl, Soaring Eagles, Snow Leopard) roaming the open-world map.

import * as THREE from './vendor/three.module.min.js';

// Shared smooth PBR material helper
function mat(color, roughness = 0.62, metalness = 0.04, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

// High-craft glossy anime/Pokemon eye pair (sclera + colored iris + dark pupil + double catchlight)
function buildGlossyEye(irisHex, scale = 1.0) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.SphereGeometry(0.085 * scale, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0x16121f, roughness: 0.12, metalness: 0.1 })
  );
  base.scale.set(0.88, 1.12, 0.55);
  g.add(base);

  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(0.064 * scale, 16, 14),
    new THREE.MeshStandardMaterial({ color: irisHex, roughness: 0.18, emissive: irisHex, emissiveIntensity: 0.18 })
  );
  iris.scale.set(0.85, 1.05, 0.48);
  iris.position.set(0, -0.012 * scale, 0.022 * scale);
  g.add(iris);

  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.036 * scale, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x0b0812, roughness: 0.08 })
  );
  pupil.scale.set(0.85, 1.05, 0.45);
  pupil.position.set(0, -0.004 * scale, 0.035 * scale);
  g.add(pupil);

  const hi1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.022 * scale, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  hi1.position.set(-0.022 * scale, 0.032 * scale, 0.046 * scale);
  g.add(hi1);

  const hi2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.011 * scale, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff8e7 })
  );
  hi2.position.set(0.018 * scale, -0.026 * scale, 0.045 * scale);
  g.add(hi2);

  return g;
}

// ============================================================================
// 1. ANIMATED 3D USER CHARACTER — "THE TIMBERLINE RANGER"
// ============================================================================
export function createRangerCharacter() {
  const root = new THREE.Group();
  root.name = 'RangerPlayer';

  const rig = new THREE.Group();
  root.add(rig);

  // Palette (Firewatch alpine ranger aesthetic)
  const mSkin    = mat(0xf4c49c, 0.65);
  const mHair    = mat(0x3a261c, 0.72);
  const mJacket  = mat(0x28594c, 0.74); // deep spruce green
  const mTrim    = mat(0xe89b4c, 0.55); // warm dusk amber
  const mShirt   = mat(0xf2e8d5, 0.78);
  const mPants   = mat(0x3d4856, 0.8);
  const mBoot    = mat(0x4b2e1e, 0.65);
  const mHat     = mat(0x6e472b, 0.75);
  const mPack    = mat(0xa85832, 0.72);
  const mRoll    = mat(0xd8c39e, 0.82);
  const mScarf   = mat(0xe46b3e, 0.72);
  const mBrass   = mat(0xf0c25b, 0.3, 0.65);

  // Soft ground contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 24),
    new THREE.MeshBasicMaterial({ color: 0x061014, transparent: true, opacity: 0.32, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Pelvis / Hips
  const hips = new THREE.Group();
  hips.position.y = 0.78;
  rig.add(hips);

  // Legs (articulated at hips)
  const makeLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 10, 16), mPants);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    leg.add(thigh);

    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.18, 10, 16), mBoot);
    boot.position.set(0, -0.56, 0.04);
    boot.rotation.x = 0.22;
    boot.castShadow = true;
    leg.add(boot);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), mBoot);
    toe.scale.set(1.0, 0.75, 1.35);
    toe.position.set(0, -0.66, 0.11);
    toe.castShadow = true;
    leg.add(toe);

    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  hips.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.05;
  hips.add(torso);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.38, 14, 22), mJacket);
  body.scale.set(1.05, 1.0, 0.85);
  body.position.y = 0.34;
  body.castShadow = true;
  torso.add(body);

  // Inner cream tunic stripe + amber belt
  const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 8, 14), mShirt);
  stripe.position.set(0, 0.35, 0.16);
  torso.add(stripe);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.045, 10, 24), mBoot);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.08, 0.88, 1);
  belt.position.y = 0.13;
  torso.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.06), mBrass);
  buckle.position.set(0, 0.13, 0.23);
  torso.add(buckle);

  // Cozy Explorer Scarf (collar + fluttering animated tail)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.075, 12, 24), mScarf);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.62;
  collar.castShadow = true;
  torso.add(collar);

  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.14, 0.58, -0.18);
  const s1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 8, 14), mScarf);
  s1.position.set(0.02, -0.14, -0.08);
  s1.rotation.set(0.45, 0, -0.15);
  s1.castShadow = true;
  scarfTail.add(s1);
  const s2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 8, 14), mTrim);
  s2.position.set(0.05, -0.32, -0.19);
  s2.rotation.set(0.65, 0, -0.18);
  scarfTail.add(s2);
  torso.add(scarfTail);

  // Hiking Backpack + Bedroll + Hanging Camp Lantern
  const pack = new THREE.Group();
  pack.position.set(0, 0.36, -0.27);
  const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.26, 12, 18), mPack);
  packBody.scale.set(1.12, 1.0, 0.78);
  packBody.castShadow = true;
  pack.add(packBody);

  const flap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), mHat);
  flap.scale.set(1.1, 0.55, 0.82);
  flap.position.set(0, 0.21, 0.01);
  pack.add(flap);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.52, 16), mRoll);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.31, -0.02);
  bedroll.castShadow = true;
  pack.add(bedroll);

  // Hanging glowing brass lantern on backpack
  const lanternGrp = new THREE.Group();
  lanternGrp.position.set(-0.24, -0.06, -0.06);
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.06, 12), mBrass);
  lCap.position.y = 0.08;
  const lGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffb347,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.13, 12), lGlassMat);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.04, 12), mBrass);
  lBase.position.y = -0.08;
  lanternGrp.add(lCap, lGlass, lBase);

  const lanternLight = new THREE.PointLight(0xffb55a, 0.0, 9.5, 1.6);
  lanternLight.position.set(0, 0, -0.05);
  lanternGrp.add(lanternLight);
  pack.add(lanternGrp);
  torso.add(pack);

  // Arms (articulated at shoulders)
  const makeArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.33, 0.54, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.32, 10, 14), mJacket);
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.07, 14), mTrim);
    cuff.position.y = -0.34;
    arm.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), mSkin);
    hand.position.y = -0.42;
    hand.castShadow = true;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Head + Expressive Face + Iconic Wide-Brim Ranger Hat
  const head = new THREE.Group();
  head.position.y = 0.72;
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 20), mSkin);
  skull.scale.set(1.0, 0.96, 0.98);
  skull.position.y = 0.19;
  skull.castShadow = true;
  head.add(skull);

  // Soft hair cap + side tufts
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.295, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair);
  hair.position.set(0, 0.22, -0.02);
  hair.rotation.x = -0.18;
  head.add(hair);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.058, 12, 10);
  const earL = new THREE.Mesh(earGeo, mSkin); earL.position.set(-0.27, 0.18, 0);
  const earR = new THREE.Mesh(earGeo, mSkin); earR.position.set(0.27, 0.18, 0);
  head.add(earL, earR);

  // Expressive glossy eyes + rosy cheeks + smile
  const eyeL = buildGlossyEye(0x4b9478, 0.78);
  eyeL.position.set(-0.105, 0.21, 0.245);
  eyeL.rotation.y = -0.18;
  const eyeR = buildGlossyEye(0x4b9478, 0.78);
  eyeR.position.set(0.105, 0.21, 0.245);
  eyeR.rotation.y = 0.18;
  head.add(eyeL, eyeR);

  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf48c82, transparent: true, opacity: 0.45 });
  const blushGeo = new THREE.CircleGeometry(0.048, 14);
  const blL = new THREE.Mesh(blushGeo, blushMat); blL.position.set(-0.16, 0.14, 0.255); blL.rotation.y = -0.35;
  const blR = new THREE.Mesh(blushGeo, blushMat); blR.position.set(0.16, 0.14, 0.255); blR.rotation.y = 0.35;
  head.add(blL, blR);

  // Ranger Hat (wide brim + pinched alpine crown + amber band + gold badge)
  const hat = new THREE.Group();
  hat.position.set(0, 0.40, -0.02);
  hat.rotation.x = -0.08;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 0.038, 28), mHat);
  brim.scale.set(1.0, 1.0, 1.08);
  brim.castShadow = true;
  hat.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.29, 0.22, 24), mHat);
  crown.position.y = 0.12;
  crown.castShadow = true;
  hat.add(crown);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.298, 0.055, 24), mTrim);
  hatBand.position.y = 0.045;
  hat.add(hatBand);

  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), mBrass);
  badge.scale.set(1, 1.2, 0.5);
  badge.position.set(0, 0.08, 0.285);
  hat.add(badge);
  head.add(hat);

  // Animation state
  let walkPhase = 0;
  let waveT = 0;

  function triggerWave() { waveT = 1.6; }

  function update(dt, sec, speedNorm, jumpY, lightsOn) {
    // Lantern intensity at dusk/night
    lanternLight.intensity = lightsOn * 2.2 * (0.92 + 0.08 * Math.sin(sec * 7.5));
    lGlassMat.emissiveIntensity = 0.4 + lightsOn * 1.8;

    const moving = speedNorm > 0.05;
    if (moving) {
      walkPhase += dt * (6.5 + speedNorm * 7.5);
    } else {
      // Gently return limbs to neutral
      walkPhase += dt * 1.6;
    }

    const swing = moving ? Math.sin(walkPhase) * (0.45 + speedNorm * 0.42) : 0;
    const bob = moving ? Math.abs(Math.sin(walkPhase)) * (0.06 + speedNorm * 0.07) : Math.sin(sec * 2.4) * 0.018;

    rig.position.y = jumpY + bob;
    torso.rotation.x = moving ? 0.08 + speedNorm * 0.12 : Math.sin(sec * 2.4) * 0.02;

    if (jumpY > 0.08) {
      // Mid-air joyful pose
      leftLeg.rotation.x = -0.38;
      rightLeg.rotation.x = 0.35;
      leftArm.rotation.x = -2.2;
      rightArm.rotation.x = -2.2;
      leftArm.rotation.z = -0.35;
      rightArm.rotation.z = 0.35;
    } else {
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.85;
      leftArm.rotation.z = -0.14;
      if (waveT > 0) {
        waveT = Math.max(0, waveT - dt);
        rightArm.rotation.x = -2.65;
        rightArm.rotation.z = 0.35 + Math.sin(sec * 16) * 0.28;
      } else {
        rightArm.rotation.x = swing * 0.85;
        rightArm.rotation.z = 0.14;
      }
    }

    // Scarf & lantern secondary physics
    scarfTail.rotation.x = 0.15 + speedNorm * 0.55 + Math.sin(sec * (5 + speedNorm * 8)) * (0.1 + speedNorm * 0.14);
    lanternGrp.rotation.z = Math.sin(walkPhase) * (moving ? 0.22 : 0.04);
    lanternGrp.rotation.x = speedNorm * 0.25;

    // Gentle head look while idle
    head.rotation.y = moving ? 0 : Math.sin(sec * 0.9) * 0.18;
    shadow.scale.setScalar(Math.max(0.55, 1 - jumpY * 0.18));
  }

  return { root, update, triggerWave };
}

// ============================================================================
// 2. SMOOTH SCULPTED POKEMON-STYLE COMPANION BUDDIES (Ember / Pip / Reed)
// ============================================================================
export function createBuddyCharacter(id = 'marten', evoStage = 1) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({ color: 0x061014, transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const palettes = {
    marten:     { fur: 0xf07b38, hi: 0xffc66e, bib: 0xfff3dd, scarf: 0x26b09c, paws: 0x5c2b21, earIn: 0xffa08e, tip: 0xffd25a, iris: 0x5ae07c },
    pika:       { fur: 0xf4c24d, hi: 0xffe89c, bib: 0xfff7e2, scarf: 0x4ca650, paws: 0x7d4c2a, earIn: 0xffa696, tip: 0x57cf64, iris: 0x4db8ff },
    kingfisher: { fur: 0x2ca9dc, hi: 0x8ae8ff, bib: 0xfff0d4, scarf: 0xe64848, paws: 0xee8532, earIn: 0x1e5c8a, tip: 0x7de6ff, iris: 0xffc44d },
  };
  const P = palettes[id] || palettes.marten;

  const mFur   = mat(P.fur, 0.52);
  const mBib   = mat(P.bib, 0.62);
  const mScarf = mat(P.scarf, 0.6);
  const mPaws  = mat(P.paws, 0.58);
  const mEarIn = mat(P.earIn, 0.65);
  const mTip   = mat(P.tip, 0.42, 0.05, { emissive: P.tip, emissiveIntensity: 0.15 });
  const mNose  = mat(0x23171d, 0.2);
  const mGold  = mat(0xffd659, 0.22, 0.72, { emissive: 0xffb830, emissiveIntensity: 0.25 });

  // Plump, smooth sculpted body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), mFur);
  body.scale.set(0.95, 1.08, 1.05);
  body.position.y = 0.42;
  body.castShadow = true;
  rig.add(body);

  // Soft cream belly / chest bib
  const bib = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), mBib);
  bib.scale.set(0.88, 1.02, 0.72);
  bib.position.set(0, 0.41, 0.16);
  rig.add(bib);

  // Explorer neckerchief
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.062, 12, 24), mScarf);
  neck.rotation.x = Math.PI / 2;
  neck.position.y = 0.64;
  rig.add(neck);
  const knot = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 8, 12), mScarf);
  knot.position.set(-0.18, 0.55, 0.12);
  knot.rotation.set(0.2, 0, 0.55);
  rig.add(knot);

  // Articulated paws / feet
  const makePaw = (x, y, z, r = 0.085) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mPaws);
    m.scale.set(1.0, 0.78, 1.25);
    m.castShadow = true;
    g.add(m);
    return g;
  };
  const footL = makePaw(-0.15, 0.10, 0.10, 0.095);
  const footR = makePaw( 0.15, 0.10, 0.10, 0.095);
  rig.add(footL, footR);

  // Arms or Animated Wings
  let limbL, limbR;
  if (id === 'kingfisher') {
    const makeWing = (side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.28, 0.48, 0);
      const wMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), mFur);
      wMesh.scale.set(0.38, 1.1, 1.45);
      wMesh.position.set(side * 0.06, -0.06, -0.05);
      wMesh.castShadow = true;
      wg.add(wMesh);
      const wTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mTip);
      wTip.scale.set(0.35, 0.8, 1.3);
      wTip.position.set(side * 0.07, -0.14, -0.14);
      wg.add(wTip);
      return wg;
    };
    limbL = makeWing(-1);
    limbR = makeWing(1);
  } else {
    limbL = makePaw(-0.24, 0.44, 0.16, 0.078);
    limbR = makePaw( 0.24, 0.44, 0.16, 0.078);
  }
  rig.add(limbL, limbR);

  // Smooth sculpted head
  const head = new THREE.Group();
  head.position.set(0, 0.86, 0.04);
  rig.add(head);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 26, 22), mFur);
  headSphere.scale.set(1.06, 0.94, 0.98);
  headSphere.castShadow = true;
  head.add(headSphere);

  // Soft cream cheeks / muzzle
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), mBib);
  muzzle.scale.set(1.22, 0.72, 0.85);
  muzzle.position.set(0, -0.08, 0.18);
  head.add(muzzle);

  // Big glossy expressive eyes + blush cheeks
  const eyeL = buildGlossyEye(P.iris, 1.05);
  eyeL.position.set(-0.135, 0.03, 0.265);
  eyeL.rotation.y = -0.22;
  const eyeR = buildGlossyEye(P.iris, 1.05);
  eyeR.position.set(0.135, 0.03, 0.265);
  eyeR.rotation.y = 0.22;
  head.add(eyeL, eyeR);

  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff7d85, transparent: true, opacity: 0.55 });
  const blGeo = new THREE.CircleGeometry(0.058, 14);
  const bL = new THREE.Mesh(blGeo, blushMat); bL.position.set(-0.21, -0.055, 0.25); bL.rotation.y = -0.45;
  const bR = new THREE.Mesh(blGeo, blushMat); bR.position.set( 0.21, -0.055, 0.25); bR.rotation.y =  0.45;
  head.add(bL, bR);

  // Species-specific smooth ears / beak / crest
  const earL = new THREE.Group(), earR = new THREE.Group();
  if (id === 'kingfisher') {
    // Sleek glossy amber beak
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 16), mat(0xffa834, 0.28));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.05, 0.36);
    head.add(beak);
    // Swept feather crest
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.055 - i * 0.01, 0.22 - i * 0.03, 8, 12), i === 0 ? mTip : mFur);
      f.position.set(0, 0.24 - i * 0.04, -0.10 - i * 0.09);
      f.rotation.x = -0.85 - i * 0.22;
      head.add(f);
    }
  } else if (id === 'pika') {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mNose);
    nose.position.set(0, -0.035, 0.31);
    head.add(nose);
    // Long rounded bunny/pika ears with emerald leaf tips
    for (const [side, grp] of [[-1, earL], [1, earR]]) {
      grp.position.set(side * 0.18, 0.24, -0.02);
      grp.rotation.z = -side * 0.22;
      const eMain = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 10, 14), mFur);
      eMain.position.y = 0.14;
      eMain.castShadow = true;
      const eIn = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.16, 8, 12), mEarIn);
      eIn.position.set(0, 0.13, 0.042);
      const eTip = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), mTip);
      eTip.scale.set(0.9, 1.25, 0.8);
      eTip.position.y = 0.29;
      grp.add(eMain, eIn, eTip);
      head.add(grp);
    }
  } else {
    // Ember (Fox / Pine Marten): cute dark nose + sculpted fox ears + head tuft
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), mNose);
    nose.scale.set(1.2, 0.9, 1.0);
    nose.position.set(0, -0.035, 0.315);
    head.add(nose);

    for (const [side, grp] of [[-1, earL], [1, earR]]) {
      grp.position.set(side * 0.19, 0.22, -0.01);
      grp.rotation.z = -side * 0.32;
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.34, 18), mFur);
      outer.position.y = 0.16;
      outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.23, 14), mEarIn);
      inner.position.set(0, 0.14, 0.042);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mTip);
      tip.position.y = 0.32;
      grp.add(outer, inner, tip);
      head.add(grp);
    }
    // Fluffy forehead tuft
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.15, 12), mTip);
    tuft.position.set(0, 0.31, 0.08);
    tuft.rotation.x = 0.35;
    head.add(tuft);
  }

  // Lush animated multi-segment fluffy tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.28, -0.26);
  if (id === 'kingfisher') {
    const tF = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 14), mTip);
    tF.rotation.x = -Math.PI * 0.62;
    tF.position.set(0, 0.06, -0.14);
    tail.add(tF);
  } else {
    const t1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), mFur);
    t1.scale.set(0.95, 1.05, 1.35);
    t1.position.set(0, 0.08, -0.12);
    t1.castShadow = true;
    const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), mFur);
    t2.scale.set(1.0, 1.2, 1.25);
    t2.position.set(0, 0.24, -0.26);
    t2.castShadow = true;
    const t3 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), mTip);
    t3.scale.set(0.9, 1.3, 0.9);
    t3.position.set(0, 0.42, -0.32);
    tail.add(t1, t2, t3);
  }
  rig.add(tail);

  // Evolution Crest (stage >= 3) & Celestial Halo (stage >= 5)
  let halo = null;
  if (evoStage >= 3) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 1), mGold);
    gem.scale.set(0.85, 1.35, 0.6);
    gem.position.set(0, 0.38, 0.14);
    head.add(gem);
  }
  if (evoStage >= 5) {
    halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 12, 32), mGold);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.56, 0);
    head.add(halo);
  }

  let phase = 0;
  function update(dt, sec, moveSpeed, jumpY) {
    const moving = moveSpeed > 0.06;
    phase += dt * (moving ? 11.0 : 3.2);

    if (id === 'kingfisher') {
      // Hovering / fluttering flight!
      rig.position.y = 0.45 + Math.sin(sec * 5.2) * 0.14 + jumpY;
      limbL.rotation.z =  0.4 + Math.sin(sec * (moving ? 22 : 13)) * 0.65;
      limbR.rotation.z = -0.4 - Math.sin(sec * (moving ? 22 : 13)) * 0.65;
    } else {
      const hop = moving ? Math.abs(Math.sin(phase)) * (id === 'pika' ? 0.24 : 0.13) : Math.sin(sec * 3.0) * 0.025;
      rig.position.y = hop + jumpY;
      const sw = moving ? Math.sin(phase) * 0.55 : 0;
      footL.rotation.x = sw;
      footR.rotation.x = -sw;
      limbL.rotation.x = -sw * 0.6;
      limbR.rotation.x = sw * 0.6;
    }

    // Expressive ear & tail wags
    tail.rotation.y = Math.sin(sec * (moving ? 9.5 : 4.2)) * 0.35;
    tail.rotation.x = Math.sin(sec * 3.1) * 0.12;
    if (earL.children.length) {
      earL.rotation.z =  0.26 + Math.sin(sec * 2.7) * 0.06;
      earR.rotation.z = -0.26 - Math.sin(sec * 2.7 + 0.6) * 0.06;
    }
    head.rotation.z = Math.sin(sec * 1.9) * 0.05;
    if (halo) halo.rotation.z = sec * 1.2;
    shadow.scale.setScalar(Math.max(0.45, 1 - (rig.position.y) * 0.25));
  }

  return { root, update };
}

// ============================================================================
// 3. SMOOTH SCULPTED WILD VALLEY BUDDIES (Roam & inhabit each biome!)
// ============================================================================
export function createWildAnimal(kind) {
  const g = new THREE.Group();
  const parts = {};

  if (kind === 'stag') {
    const mBody = mat(0x7c553b, 0.72), mBelly = mat(0xd8c3a2, 0.78), mHorn = mat(0xe6d7bc, 0.52), mHoof = mat(0x281e18, 0.5);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.95, 12, 18), mBody);
    body.rotation.x = Math.PI / 2;
    body.position.y = 1.25;
    body.castShadow = true;
    g.add(body);

    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 0.65, 10, 14), mBody);
    neck.position.set(0, 1.72, 0.55);
    neck.rotation.x = 0.38;
    neck.castShadow = true;
    g.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 2.08, 0.76);
    const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.26, 10, 14), mBody);
    skull.rotation.x = Math.PI / 2.2;
    skull.castShadow = true;
    head.add(skull);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mHoof);
    nose.position.set(0, -0.02, 0.25);
    head.add(nose);
    // Branching antlers
    for (const s of [-1, 1]) {
      const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.62, 8), mHorn);
      a1.position.set(s * 0.16, 0.34, -0.02);
      a1.rotation.set(-0.2, 0, -s * 0.42);
      head.add(a1);
      const a2 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.36, 8), mHorn);
      a2.position.set(s * 0.32, 0.46, 0.08);
      a2.rotation.set(0.45, 0, -s * 0.2);
      head.add(a2);
      const a3 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.30, 8), mHorn);
      a3.position.set(s * 0.28, 0.58, -0.10);
      a3.rotation.set(-0.35, 0, -s * 0.55);
      head.add(a3);
    }
    g.add(head);
    parts.head = head;

    parts.legs = [];
    for (const [lx, lz] of [[-0.22, 0.44], [0.22, 0.44], [-0.22, -0.44], [0.22, -0.44]]) {
      const lg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.85, 8, 12), mBody);
      lg.position.set(lx, 0.52, lz);
      lg.castShadow = true;
      g.add(lg);
      parts.legs.push(lg);
    }
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mBelly);
    tail.position.set(0, 1.32, -0.68);
    g.add(tail);
  } else if (kind === 'fox') {
    const mFur = mat(0xd96129, 0.62), mCream = mat(0xfaeed7, 0.72), mDark = mat(0x251812, 0.4);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.52, 12, 16), mFur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.55;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Group();
    head.position.set(0, 0.78, 0.44);
    const sk = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), mFur);
    sk.scale.set(1.0, 0.9, 1.25);
    head.add(sk);
    const eL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 12), mFur); eL.position.set(-0.12, 0.20, -0.02); eL.rotation.z = 0.25;
    const eR = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 12), mFur); eR.position.set( 0.12, 0.20, -0.02); eR.rotation.z = -0.25;
    const ns = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mDark); ns.position.set(0, -0.02, 0.28);
    head.add(eL, eR, ns);
    g.add(head);
    parts.head = head;

    const tail = new THREE.Group();
    tail.position.set(0, 0.58, -0.40);
    const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 10, 14), mFur);
    t1.rotation.x = -0.95; t1.position.set(0, 0.08, -0.22);
    const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mCream);
    t2.position.set(0, 0.20, -0.44);
    tail.add(t1, t2);
    g.add(tail);
    parts.tail = tail;

    parts.legs = [];
    for (const [lx, lz] of [[-0.14, 0.26], [0.14, 0.26], [-0.14, -0.26], [0.14, -0.26]]) {
      const lg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.32, 8, 10), mDark);
      lg.position.set(lx, 0.22, lz);
      g.add(lg);
      parts.legs.push(lg);
    }
  } else if (kind === 'bear') {
    const mFur = mat(0x2e2521, 0.8), mSnout = mat(0x9e7d5d, 0.72);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.85, 14, 18), mFur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.92;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Group();
    head.position.set(0, 1.15, 0.78);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), mFur));
    const sn = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), mSnout); sn.position.set(0, -0.06, 0.30);
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 10), mFur); eL.position.set(-0.26, 0.26, 0);
    const eR = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 10), mFur); eR.position.set( 0.26, 0.26, 0);
    head.add(sn, eL, eR);
    g.add(head);
    parts.head = head;
    parts.legs = [];
    for (const [lx, lz] of [[-0.32, 0.42], [0.32, 0.42], [-0.32, -0.42], [0.32, -0.42]]) {
      const lg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.44, 10, 12), mFur);
      lg.position.set(lx, 0.38, lz);
      lg.castShadow = true;
      g.add(lg);
      parts.legs.push(lg);
    }
  } else if (kind === 'otter') {
    const mFur = mat(0x5d4432, 0.45), mFace = mat(0xd8c3a5, 0.6);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 0.62, 12, 16), mFur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.16;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), mFur);
    head.position.set(0, 0.26, 0.44);
    g.add(head);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), mFace);
    muzzle.position.set(0, 0.22, 0.56);
    g.add(muzzle);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 12), mFur);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.14, -0.58);
    g.add(tail);
    parts.tail = tail;
  } else if (kind === 'eagle') {
    const mWing = mat(0x4b3626, 0.7), mHead = mat(0xf5f1e6, 0.6), mBeak = mat(0xf0b83a, 0.3);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.46, 10, 14), mWing);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), mHead);
    hd.position.set(0, 0.04, 0.34);
    g.add(hd);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 10), mBeak);
    bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.02, 0.48);
    g.add(bk);
    const makeW = (s) => {
      const wg = new THREE.Group();
      const wm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.38), mWing);
      wm.position.x = s * 0.58;
      wg.add(wm);
      return wg;
    };
    parts.wingL = makeW(-1);
    parts.wingR = makeW(1);
    g.add(parts.wingL, parts.wingR);
  } else {
    // Snow Leopard / Hare default
    const isLeo = kind === 'leopard';
    const mFur = mat(isLeo ? 0xd9ddd8 : 0xbca387, 0.65);
    const sc = isLeo ? 1.15 : 0.55;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * sc, 0.62 * sc, 12, 16), mFur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.58 * sc;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Group();
    head.position.set(0, 0.80 * sc, 0.46 * sc);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.22 * sc, 16, 14), mFur));
    if (!isLeo) {
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.05 * sc, 0.28 * sc, 8, 10), mFur);
        ear.position.set(s * 0.09 * sc, 0.28 * sc, 0);
        head.add(ear);
      }
    }
    g.add(head);
    parts.head = head;
    parts.legs = [];
    for (const [lx, lz] of [[-0.16, 0.28], [0.16, 0.28], [-0.16, -0.28], [0.16, -0.28]]) {
      const lg = new THREE.Mesh(new THREE.CapsuleGeometry(0.06 * sc, 0.35 * sc, 8, 10), mFur);
      lg.position.set(lx * sc, 0.24 * sc, lz * sc);
      g.add(lg);
      parts.legs.push(lg);
    }
  }

  return { root: g, parts, kind };
}


// ============================================================================
// 4. EXPLORER BOAT (Seamless Water Navigation Skiff with Sail, Lantern & Wake)
// ============================================================================
export function createBoatMesh() {
  const root = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: '#7d4a27', roughness: 0.72, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d4a36a', roughness: 0.65, metalness: 0.1 });
  const sailMat = new THREE.MeshStandardMaterial({ color: '#f7efe1', roughness: 0.78, side: THREE.DoubleSide });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e6b85c', roughness: 0.28, metalness: 0.85 });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#ffe599', emissive: '#ffaa33', emissiveIntensity: 1.1 });

  // Sculpted wooden boat hull
  const hull = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 20, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    hullMat
  );
  hull.scale.set(0.82, 0.52, 1.75);
  hull.position.y = 0.25;
  hull.castShadow = true;
  hull.receiveShadow = true;
  root.add(hull);

  // Gunwale trim ring
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.09, 10, 24), trimMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.95, 1.85, 1.0);
  rim.position.y = 0.34;
  root.add(rim);

  // Wooden deck floor & benches
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 3.2), trimMat);
  floor.position.y = 0.02;
  root.add(floor);

  const benchFront = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.45), trimMat);
  benchFront.position.set(0, 0.26, 0.95);
  root.add(benchFront);

  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.45), trimMat);
  benchBack.position.set(0, 0.26, -0.85);
  root.add(benchBack);

  // Mast + Crisp Timberline Triangle Sail (positioned slightly back so it doesn't block camera view of Ranger)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.75, 10), hullMat);
  mast.position.set(0, 1.55, -0.35);
  mast.castShadow = true;
  root.add(mast);

  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0, 2.1);
  sailShape.lineTo(-1.35, 0.25);
  sailShape.closePath();
  const sailGeo = new THREE.ShapeGeometry(sailShape);
  sailGeo.rotateY(Math.PI / 2);
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0, 0.72, -0.35);
  sail.castShadow = true;
  root.add(sail);

  // Glowing Bow Brass Lantern
  const bowPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.55, 8), brassMat);
  bowPost.position.set(0, 0.56, 2.15);
  root.add(bowPost);
  const bowLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), glowMat);
  bowLamp.position.set(0, 0.85, 2.15);
  root.add(bowLamp);

  // Animated Foam Wake Ring
  const wakeMat = new THREE.MeshBasicMaterial({
    color: '#e6fbff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
  });
  const wake = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.85, 24), wakeMat);
  wake.rotation.x = -Math.PI / 2;
  wake.scale.set(0.85, 1.75, 1);
  wake.position.set(0, 0.06, -0.3);
  root.add(wake);

  function update(dt, sec, speedNorm) {
    // Gentle buoyancy bob & roll
    root.rotation.z = Math.sin(sec * 2.4) * 0.045;
    root.rotation.x = Math.cos(sec * 1.9) * 0.03 - speedNorm * 0.07;
    sail.rotation.y = Math.sin(sec * 3.2) * (0.08 + speedNorm * 0.14);
    wake.scale.set(0.82 + speedNorm * 0.25, 1.65 + speedNorm * 0.7 + Math.sin(sec * 6) * 0.12, 1);
    wakeMat.opacity = 0.22 + speedNorm * 0.45;
  }

  return { root, update };
}

// ============================================================================
// 5. SCULPTED 3D POKEMON-STYLE BATTLE ENEMIES (5 Distinct Species!)
// ============================================================================
export function createEnemyCharacter(kind = 'slime') {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  // Soft ground shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 18),
    new THREE.MeshBasicMaterial({ color: '#081214', transparent: true, opacity: 0.35, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Glowing threat ring on ground so enemies are easy to spot while exploring!
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.08, 24),
    new THREE.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  root.add(auraRing);

  const eyeWhite = new THREE.MeshBasicMaterial({ color: '#fff59d' });
  const eyeRed   = new THREE.MeshBasicMaterial({ color: '#ff2a55' });
  const darkMat  = new THREE.MeshStandardMaterial({ color: '#1b1626', roughness: 0.6, metalness: 0.2 });

  const parts = {};

  if (kind === 'slime') {
    // IMPULSE SLIME — Glossy neon-magenta bouncy blob with mischievous glowing eyes
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#e040fb', emissive: '#5e1178', emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.1,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 16), bodyMat);
    body.scale.set(1.15, 0.85, 1.15);
    body.position.y = 0.58;
    body.castShadow = true;
    rig.add(body);
    parts.body = body;

    // Crown spikes
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), bodyMat);
      sp.position.set((i - 1) * 0.32, 1.16, 0);
      sp.rotation.z = (1 - i) * 0.25;
      rig.add(sp);
    }
    for (const sx of [-0.26, 0.26]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), eyeWhite);
      eye.position.set(sx, 0.68, 0.68);
      rig.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), darkMat);
      pupil.position.set(sx, 0.68, 0.78);
      rig.add(pupil);
    }
  } else if (kind === 'wisp') {
    // DOOMSCROLL WISP — Floating shadowed specter with glowing cyan-violet halo
    const cloakMat = new THREE.MeshStandardMaterial({
      color: '#2e1f4d', emissive: '#4c1d95', emissiveIntensity: 0.45, roughness: 0.45,
    });
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.45, 14), cloakMat);
    cloak.position.y = 1.15;
    cloak.castShadow = true;
    rig.add(cloak);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), cloakMat);
    hood.position.y = 1.62;
    rig.add(hood);
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    orbit.position.y = 1.25;
    orbit.rotation.x = 1.15;
    rig.add(orbit);
    parts.orbit = orbit;
    for (const sx of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      eye.position.set(sx, 1.64, 0.4);
      rig.add(eye);
    }
  } else if (kind === 'golem') {
    // BURNOUT GOLEM — Craggy volcanic rock elemental with glowing lava core
    const rockMat = new THREE.MeshStandardMaterial({ color: '#3c3638', roughness: 0.9, metalness: 0.15 });
    const lavaMat = new THREE.MeshStandardMaterial({ color: '#ff5722', emissive: '#ff3d00', emissiveIntensity: 0.95 });
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), rockMat);
    torso.position.y = 1.18;
    torso.scale.set(1.15, 1.05, 0.9);
    torso.castShadow = true;
    rig.add(torso);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lavaMat);
    core.position.set(0, 1.18, 0.56);
    rig.add(core);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), rockMat);
    head.position.y = 1.98;
    rig.add(head);
    for (const sx of [-0.15, 0.15]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), lavaMat);
      eye.position.set(sx, 2.0, 0.36);
      rig.add(eye);
    }
    parts.arms = [];
    for (const sx of [-0.95, 0.95]) {
      const arm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), rockMat);
      arm.scale.set(0.85, 1.65, 0.85);
      arm.position.set(sx, 1.02, 0.1);
      arm.castShadow = true;
      rig.add(arm);
      parts.arms.push(arm);
    }
  } else if (kind === 'phantom') {
    // FOMO PHANTOM — Horned obsidian shadow spirit with crimson flames
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#181424', emissive: '#881337', emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.4,
    });
    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), bodyMat);
    torso.scale.set(0.95, 1.4, 0.85);
    torso.position.y = 1.35;
    torso.castShadow = true;
    rig.add(torso);
    for (const sx of [-0.36, 0.36]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 8), eyeRed);
      horn.position.set(sx, 2.15, 0);
      horn.rotation.z = -sx * 0.85;
      rig.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), eyeRed);
      eye.position.set(sx * 0.55, 1.55, 0.52);
      rig.add(eye);
    }
  } else {
    // DEBT DRAGONET — Winged shadow-drake boss guarding Ocean Treasure Isles!
    const scaleMat = new THREE.MeshStandardMaterial({
      color: '#4c1d95', emissive: '#3b0764', emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.35,
    });
    const bellyMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 14), scaleMat);
    body.scale.set(0.95, 0.85, 1.45);
    body.position.y = 1.25;
    body.castShadow = true;
    rig.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), bellyMat);
    belly.scale.set(0.85, 0.72, 1.25);
    belly.position.set(0, 1.05, 0.12);
    rig.add(belly);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), scaleMat);
    head.scale.set(0.9, 0.82, 1.25);
    head.position.set(0, 1.65, 0.92);
    rig.add(head);
    for (const sx of [-0.2, 0.2]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), eyeWhite);
      eye.position.set(sx, 1.75, 1.32);
      rig.add(eye);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 8), bellyMat);
      horn.position.set(sx * 1.1, 2.08, 0.78);
      horn.rotation.x = -0.35;
      rig.add(horn);
    }
    parts.wings = [];
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.82), scaleMat);
      wing.position.set(sx * 1.1, 1.55, 0);
      wing.rotation.z = sx * 0.25;
      wing.castShadow = true;
      rig.add(wing);
      parts.wings.push(wing);
    }
  }

  let hurtFlash = 0;
  let lungeT = 0;

  function triggerHurt() { hurtFlash = 0.35; }
  function triggerLunge() { lungeT = 0.42; }

  function update(dt, sec) {
    // Idle bob/hover animation
    if (kind === 'slime') {
      const b = Math.abs(Math.sin(sec * 3.8));
      rig.position.y = b * 0.25;
      if (parts.body) parts.body.scale.set(1.18 - b * 0.12, 0.82 + b * 0.22, 1.18 - b * 0.12);
    } else if (kind === 'wisp' || kind === 'phantom') {
      rig.position.y = Math.sin(sec * 2.8) * 0.22;
      if (parts.orbit) parts.orbit.rotation.z = sec * 2.4;
    } else if (kind === 'dragonet') {
      rig.position.y = 0.35 + Math.sin(sec * 3.5) * 0.28;
      if (parts.wings) {
        const fl = Math.sin(sec * 7.5) * 0.42;
        parts.wings[0].rotation.z = 0.25 + fl;
        parts.wings[1].rotation.z = -0.25 - fl;
      }
    } else if (kind === 'golem' && parts.arms) {
      parts.arms[0].rotation.x = Math.sin(sec * 2.5) * 0.25;
      parts.arms[1].rotation.x = -Math.sin(sec * 2.5) * 0.25;
    }

    // Attack lunge forward
    if (lungeT > 0) {
      lungeT = Math.max(0, lungeT - dt);
      const p = Math.sin((lungeT / 0.42) * Math.PI);
      rig.position.z = p * 1.4;
    } else {
      rig.position.z = 0;
    }

    // Hurt shake
    if (hurtFlash > 0) {
      hurtFlash = Math.max(0, hurtFlash - dt);
      rig.position.x = Math.sin(sec * 55) * 0.18;
    } else {
      rig.position.x = 0;
    }

    auraRing.scale.setScalar(0.95 + Math.sin(sec * 4.2) * 0.08);
  }

  return { root, kind, update, triggerHurt, triggerLunge };
}
