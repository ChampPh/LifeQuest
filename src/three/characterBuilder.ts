import * as THREE from 'three';
import type { AvatarPoseId, CharacterAppearance } from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  dispose: () => void;
}

export function buildStylizedCharacter(appearance: CharacterAppearance): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Materials with calibrated PBR roughness/metalness contrast
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.skinTone,
      roughness: 0.62,
      metalness: 0.02,
    })
  );

  const outfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.outfitColor,
      roughness: 0.78,
      metalness: 0.05,
    })
  );

  const outfitAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(appearance.outfitColor).lerp(new THREE.Color('#FFF9F0'), 0.45),
      roughness: 0.68,
      metalness: 0.05,
    })
  );

  const pantsColor =
    appearance.outfitStyle === 'academy'
      ? '#263448'
      : appearance.outfitStyle === 'casual'
      ? '#3F536E'
      : '#4B5E78';
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pantsColor,
      roughness: 0.85,
      metalness: 0.03,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.hairColor,
      roughness: 0.55,
      metalness: 0.08,
    })
  );

  const metalGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8C96B',
      roughness: 0.25,
      metalness: 0.78,
    })
  );

  const shoeColor =
    appearance.shoeStyle === 'boots'
      ? '#7A5438'
      : appearance.shoeStyle === 'loafers'
      ? '#263448'
      : appearance.shoeStyle === 'sandals'
      ? '#D9A773'
      : '#FFFFFF';
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: shoeColor,
      roughness: appearance.shoeStyle === 'loafers' ? 0.35 : 0.65,
      metalness: 0.08,
    })
  );
  const shoeSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#263448',
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.2, metalness: 0.0 })
  );
  const eyeDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1F2A3A', roughness: 0.15, metalness: 0.1 })
  );
  const cheekMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.7, metalness: 0.0 })
  );

  // Body proportions
  const widthScale =
    appearance.bodyType === 'athletic'
      ? 1.1
      : appearance.bodyType === 'compact'
      ? 0.94
      : appearance.bodyType === 'tall'
      ? 0.96
      : 1.0;

  // --- 1. Legs & Shoes (grounded at y = 0) ---
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.13 * widthScale, 0.52, 0);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.082 * widthScale, 0.28, 6, 12)),
      pantsMat
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    legPivot.add(thigh);

    // Shoe base + upper + sole
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.45, 0.03);

    const sole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.15 * widthScale, 0.04, 0.24)),
      shoeSoleMat
    );
    sole.position.set(0, -0.05, 0.01);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const upper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14 * widthScale, 0.09, 0.21)),
      shoeMat
    );
    upper.position.set(0, 0.01, 0);
    upper.castShadow = true;
    shoeGroup.add(upper);

    if (appearance.shoeStyle === 'boots') {
      const cuff = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.088 * widthScale, 0.088 * widthScale, 0.09, 12)),
        shoeMat
      );
      cuff.position.set(0, 0.08, -0.02);
      shoeGroup.add(cuff);
    }

    legPivot.add(shoeGroup);
    return legPivot;
  };

  const legL = buildLeg(-1);
  const legR = buildLeg(1);
  bodyGroup.add(legL, legR);

  // --- 2. Torso & Outfit ---
  const torsoMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.21 * widthScale, 0.24 * widthScale, 0.56, 16)),
    outfitMat
  );
  torsoMesh.position.y = 0.82;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  // Collar / Shirt front detail
  const collar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.14 * widthScale, 0.032, 8, 16)),
    outfitAccentMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.09, 0.01);
  bodyGroup.add(collar);

  // Outfit-specific details (Secondary & Accent silhouettes)
  if (appearance.outfitStyle === 'explorer' || appearance.outfitStyle === 'adventurer') {
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.242 * widthScale, 0.242 * widthScale, 0.06, 16)),
      shoeSoleMat
    );
    belt.position.y = 0.62;
    bodyGroup.add(belt);

    const buckle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.07, 0.04)),
      metalGoldMat
    );
    buckle.position.set(0, 0.62, 0.23 * widthScale);
    bodyGroup.add(buckle);

    const badge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12)),
      metalGoldMat
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.1 * widthScale, 0.94, 0.21 * widthScale);
    bodyGroup.add(badge);
  } else if (appearance.outfitStyle === 'academy') {
    const tie = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.045, 0.24, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.6 }))
    );
    tie.rotation.z = Math.PI;
    tie.position.set(0, 0.92, 0.22 * widthScale);
    bodyGroup.add(tie);
  } else {
    // Cozy hoodie pocket
    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24 * widthScale, 0.14, 0.05)),
      outfitAccentMat
    );
    pocket.position.set(0, 0.71, 0.21 * widthScale);
    bodyGroup.add(pocket);
  }

  // --- 3. Arms & Hands ---
  const buildArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.27 * widthScale, 1.03, 0);

    const sleeve = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, 0.26, 6, 12)),
      outfitMat
    );
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const hand = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.066, 12, 12)),
      skinMat
    );
    hand.position.y = -0.34;
    hand.castShadow = true;
    armPivot.add(hand);

    return armPivot;
  };

  const armL = buildArm(-1);
  const armR = buildArm(1);
  bodyGroup.add(armL, armR);

  // --- 4. Backpack Accessory (on torso back) ---
  if (appearance.accessory === 'backpack') {
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.84, -0.26 * widthScale);
    const packBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.16)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.72 }))
    );
    packBody.castShadow = true;
    const packFlap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.33, 0.12, 0.175)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0E6398', roughness: 0.65 }))
    );
    packFlap.position.y = 0.13;
    const clasp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.03)),
      metalGoldMat
    );
    clasp.position.set(0, 0.07, -0.09);
    packGroup.add(packBody, packFlap, clasp);
    bodyGroup.add(packGroup);
  }

  // --- 5. Head, Face & Hair ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.36, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 12)),
    skinMat
  );
  neck.position.y = -0.22;
  headGroup.add(neck);

  const headMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.26, 24, 20)),
    skinMat
  );
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 10));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.25, -0.02, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.25, -0.02, 0);
  headGroup.add(earL, earR);

  // Eyes & Expression
  const eyeScaleY =
    appearance.faceExpression === 'cheerful'
      ? 0.72
      : appearance.faceExpression === 'cool'
      ? 0.8
      : 1.05;
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.042, 12, 12));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.028, 10, 10));

  [-0.092, 0.092].forEach((ex) => {
    const eyeW = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    eyeW.scale.set(1, eyeScaleY, 0.65);
    eyeW.position.set(ex, 0.02, 0.235);
    headGroup.add(eyeW);

    const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
    pupil.scale.set(1, eyeScaleY, 0.65);
    pupil.position.set(ex, 0.02, 0.25);
    headGroup.add(pupil);

    const glint = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.01, 8, 8)),
      eyeWhiteMat
    );
    glint.position.set(ex + 0.012, 0.036, 0.265);
    headGroup.add(glint);
  });

  // Rosy cheeks
  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
  [-0.145, 0.145].forEach((cx) => {
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(cx, -0.045, 0.215);
    headGroup.add(cheek);
  });

  // Smile / Mouth
  const mouthGeo = trackGeo(new THREE.TorusGeometry(0.048, 0.012, 8, 16, Math.PI));
  const mouth = new THREE.Mesh(mouthGeo, eyeDarkMat);
  mouth.position.set(0, -0.075, 0.238);
  mouth.rotation.z = Math.PI;
  if (appearance.faceExpression === 'curious') {
    mouth.scale.set(0.55, 0.7, 1);
  } else if (appearance.faceExpression === 'cheerful') {
    mouth.scale.set(1.25, 1.25, 1);
  }
  headGroup.add(mouth);

  // Glasses Accessory
  if (appearance.accessory === 'glasses') {
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.062, 0.009, 8, 18));
    const rimL = new THREE.Mesh(rimGeo, metalGoldMat);
    rimL.position.set(-0.092, 0.02, 0.262);
    const rimR = new THREE.Mesh(rimGeo, metalGoldMat);
    rimR.position.set(0.092, 0.02, 0.262);
    const bridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.065, 0.012, 0.012)),
      metalGoldMat
    );
    bridge.position.set(0, 0.025, 0.262);
    headGroup.add(rimL, rimR, bridge);
  }

  // Hair styles + dynamic hair length
  const hairLenFactor = 0.65 + (appearance.hairLength / 100) * 0.75;
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  // Hair cap dome
  const hairCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.278, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat
  );
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  // Front bangs
  const bangs = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.1, 0.14)),
    hairMat
  );
  bangs.position.set(0, 0.16, 0.18);
  bangs.rotation.x = 0.25;
  hairGroup.add(bangs);

  if (appearance.hairStyle === 'bob') {
    const backBob = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.275, 0.29, 0.26 * hairLenFactor, 16, 1, false, Math.PI * 0.65, Math.PI * 1.7)),
      hairMat
    );
    backBob.position.set(0, -0.02 - 0.06 * (hairLenFactor - 1), -0.03);
    backBob.castShadow = true;
    hairGroup.add(backBob);
  } else if (appearance.hairStyle === 'wavy') {
    [-0.22, -0.12, 0, 0.12, 0.22].forEach((wx, idx) => {
      const curl = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.095, 10, 10)),
        hairMat
      );
      curl.position.set(wx, 0.12 + (idx % 2) * 0.04, -0.18 + Math.abs(wx) * 0.4);
      curl.scale.set(1, hairLenFactor * 0.95, 1);
      hairGroup.add(curl);
    });
  } else if (appearance.hairStyle === 'twintails') {
    [-1, 1].forEach((side) => {
      const tail = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.075, 0.24 * hairLenFactor, 6, 10)),
        hairMat
      );
      tail.position.set(side * 0.31, -0.02 - 0.05 * hairLenFactor, -0.06);
      tail.rotation.z = side * 0.24;
      tail.castShadow = true;
      hairGroup.add(tail);

      const tie = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.06, 0.018, 6, 12)),
        metalGoldMat
      );
      tie.position.set(side * 0.27, 0.1, -0.04);
      tie.rotation.y = Math.PI / 2;
      hairGroup.add(tie);
    });
  } else if (appearance.hairStyle === 'ponytail') {
    const pony = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.085, 0.28 * hairLenFactor, 8, 12)),
      hairMat
    );
    pony.position.set(0, 0.06 - 0.04 * hairLenFactor, -0.32);
    pony.rotation.x = 0.42;
    pony.castShadow = true;
    hairGroup.add(pony);

    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.075, 0.02, 6, 12)),
      metalGoldMat
    );
    band.position.set(0, 0.15, -0.24);
    hairGroup.add(band);
  }

  // Cap Accessory
  if (appearance.accessory === 'cap') {
    const capCrown = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.285, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0E6398', roughness: 0.72 }))
    );
    capCrown.position.y = 0.05;
    capCrown.rotation.x = -0.1;
    const brim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 16, 1, false, -Math.PI * 0.35, Math.PI * 0.7)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.65 }))
    );
    brim.position.set(0, 0.12, 0.15);
    brim.rotation.x = 0.12;
    headGroup.add(capCrown, brim);
  }

  // Height scaling (pivoted cleanly at feet y=0)
  const heightScale =
    (appearance.height / 100) *
    (appearance.bodyType === 'tall' ? 1.05 : appearance.bodyType === 'compact' ? 0.93 : 1.0);
  bodyGroup.scale.set(1, heightScale, 1);

  return {
    root,
    bodyGroup,
    headGroup,
    armL,
    armR,
    legL,
    legR,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  pose: AvatarPoseId,
  elapsed: number,
  isMoving: boolean,
  isSprinting: boolean,
  reducedMotion: boolean
): void {
  if (reducedMotion) {
    rig.bodyGroup.position.y = 0;
    rig.headGroup.rotation.set(0, 0, 0);
    rig.armL.rotation.set(0, 0, 0.08);
    rig.armR.rotation.set(0, 0, -0.08);
    rig.legL.rotation.set(0, 0, 0);
    rig.legR.rotation.set(0, 0, 0);
    return;
  }

  if (isMoving) {
    const freq = isSprinting ? 11.5 : 7.5;
    const swing = isSprinting ? 0.72 : 0.48;
    const s = Math.sin(elapsed * freq);
    rig.legL.rotation.x = s * swing;
    rig.legR.rotation.x = -s * swing;
    rig.armL.rotation.x = -s * swing * 0.85;
    rig.armR.rotation.x = s * swing * 0.85;
    rig.armL.rotation.z = 0.1;
    rig.armR.rotation.z = -0.1;
    rig.bodyGroup.position.y = Math.abs(Math.cos(elapsed * freq)) * 0.055;
    rig.headGroup.rotation.z = s * 0.03;
    return;
  }

  rig.legL.rotation.x = 0;
  rig.legR.rotation.x = 0;
  rig.armL.rotation.x = 0;
  rig.armR.rotation.x = 0;

  if (pose === 'wave') {
    rig.bodyGroup.position.y = Math.sin(elapsed * 2.6) * 0.02;
    rig.armL.rotation.z = 0.12;
    rig.armR.rotation.z = -2.35 + Math.sin(elapsed * 6.5) * 0.35;
    rig.headGroup.rotation.z = Math.sin(elapsed * 2.2) * 0.06;
  } else if (pose === 'cheer') {
    rig.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 5.2)) * 0.14;
    rig.armL.rotation.z = 2.4 + Math.sin(elapsed * 5.2) * 0.22;
    rig.armR.rotation.z = -2.4 - Math.sin(elapsed * 5.2) * 0.22;
    rig.headGroup.rotation.z = Math.sin(elapsed * 4.0) * 0.05;
  } else {
    rig.bodyGroup.position.y = Math.sin(elapsed * 2.2) * 0.018;
    rig.armL.rotation.z = 0.1 + Math.sin(elapsed * 2.2) * 0.03;
    rig.armR.rotation.z = -0.1 - Math.sin(elapsed * 2.2) * 0.03;
    rig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.08;
    rig.headGroup.rotation.z = 0;
  }
}
