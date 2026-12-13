import * as THREE from 'three';
import type { AvatarPoseId, CharacterAppearance } from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  forearmL: THREE.Group;
  forearmR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  eyelids: THREE.Mesh[];
  dispose: () => void;
}

const PRIDE_COLORS = ['#FF595E', '#FF924C', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93'];

export function buildStylizedCharacter(appearance: CharacterAppearance): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.78;
  bodyGroup.add(torsoGroup);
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

  // Animated-cinema calibrated PBR materials (Physical skin warmth + layered fabrics)
  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.skinTone,
      roughness: 0.52,
      metalness: 0.01,
      clearcoat: 0.08,
      clearcoatRoughness: 0.65,
    })
  );

  const torsoBaseColor =
    appearance.outfitStyle === 'doctor'
      ? '#FFFFFF'
      : appearance.outfitStyle === 'stationmaster'
      ? '#243246'
      : appearance.outfitColor;

  const outfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: torsoBaseColor,
      roughness: 0.68,
      metalness: 0.04,
    })
  );

  const outfitShadowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(torsoBaseColor).lerp(new THREE.Color('#131C28'), 0.28),
      roughness: 0.75,
      metalness: 0.04,
    })
  );

  const outfitAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(torsoBaseColor).lerp(new THREE.Color('#FFF9F0'), 0.52),
      roughness: 0.58,
      metalness: 0.06,
    })
  );

  const pantsColor =
    appearance.outfitStyle === 'academy' || appearance.outfitStyle === 'stationmaster'
      ? '#233044'
      : appearance.outfitStyle === 'doctor'
      ? '#446585'
      : appearance.outfitStyle === 'pride-hoodie'
      ? '#303D56'
      : appearance.outfitStyle === 'casual'
      ? '#3B506B'
      : '#475A74';

  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pantsColor,
      roughness: 0.8,
      metalness: 0.03,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.hairColor,
      roughness: 0.42,
      metalness: 0.06,
      clearcoat: 0.25,
      clearcoatRoughness: 0.45,
    })
  );

  const browMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(appearance.hairColor).lerp(new THREE.Color('#18202C'), 0.48),
      roughness: 0.52,
      metalness: 0.04,
    })
  );

  const metalGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8C96B',
      roughness: 0.22,
      metalness: 0.84,
    })
  );

  const shoeColor =
    appearance.shoeStyle === 'boots'
      ? '#7A5438'
      : appearance.shoeStyle === 'loafers'
      ? '#233044'
      : appearance.shoeStyle === 'sandals'
      ? '#D9A773'
      : '#FFFFFF';
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: shoeColor,
      roughness: appearance.shoeStyle === 'loafers' ? 0.28 : 0.56,
      metalness: 0.08,
    })
  );
  const shoeSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#202B3D',
      roughness: 0.85,
      metalness: 0.03,
    })
  );

  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.14, metalness: 0.0 })
  );
  const irisMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: appearance.eyeColor || '#263448',
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.9,
    })
  );
  const eyeDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141D2A', roughness: 0.12, metalness: 0.08 })
  );
  const mouthPinkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E26A7B', roughness: 0.4, metalness: 0.0 })
  );
  const cheekMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F58FA0',
      roughness: 0.72,
      metalness: 0.0,
      transparent: true,
      opacity: 0.68,
    })
  );
  const freckleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#A86240', roughness: 0.75, metalness: 0.0 })
  );

  // Articulated Humanoid Proportions (realistic stylized animation ratio ~1.76m)
  const baseWidth =
    appearance.bodyType === 'athletic'
      ? 1.09
      : appearance.bodyType === 'compact'
      ? 0.94
      : appearance.bodyType === 'tall'
      ? 0.96
      : 1.0;
  const shoulderTopScale =
    appearance.genderIdentity === 'male'
      ? baseWidth * 1.07
      : appearance.genderIdentity === 'female'
      ? baseWidth * 0.93
      : baseWidth;
  const waistScale =
    appearance.genderIdentity === 'female' ? baseWidth * 0.91 : baseWidth * 0.97;

  // --- 1. Articulated Legs (Hip + Thigh + Knee + Shin + Sculpted Footwear) ---
  const buildLeg = (side: -1 | 1): { legPivot: THREE.Group; shinPivot: THREE.Group } => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.118 * waistScale, 0.78, 0);

    // Thigh (0 -> -0.36)
    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.074 * waistScale, 0.25, 8, 14)),
      pantsMat
    );
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    legPivot.add(thigh);

    // Knee joint sphere
    const kneeCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.068 * waistScale, 10, 10)),
      pantsMat
    );
    kneeCap.position.y = -0.36;
    legPivot.add(kneeCap);

    // Shin pivot at knee
    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.36, 0);
    legPivot.add(shinPivot);

    const shin = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.062 * waistScale, 0.25, 8, 14)),
      pantsMat
    );
    shin.position.y = -0.18;
    shin.castShadow = true;
    shinPivot.add(shin);

    // Sculpted Footwear grounded at total leg drop (-0.78)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.37, 0.032);

    const sole = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.066 * waistScale, 0.12, 6, 12)),
      shoeSoleMat
    );
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.02, 1, 0.42);
    sole.position.set(0, -0.025, 0.015);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const shoeUpper = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.062 * waistScale, 0.1, 8, 12)),
      shoeMat
    );
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(0.98, 1, 0.78);
    shoeUpper.position.set(0, 0.015, 0.01);
    shoeUpper.castShadow = true;
    shoeGroup.add(shoeUpper);

    if (appearance.shoeStyle === 'sneakers') {
      const toeCap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.058 * waistScale, 10, 8)),
        eyeWhiteMat
      );
      toeCap.scale.set(1.0, 0.62, 1.05);
      toeCap.position.set(0, 0.005, 0.085);
      shoeGroup.add(toeCap);
    } else if (appearance.shoeStyle === 'boots') {
      const cuff = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.072 * waistScale, 0.068 * waistScale, 0.11, 14)),
        shoeMat
      );
      cuff.position.set(0, 0.08, -0.02);
      shoeGroup.add(cuff);
    }

    shinPivot.add(shoeGroup);
    return { legPivot, shinPivot };
  };

  const legLData = buildLeg(-1);
  const legRData = buildLeg(1);
  const legL = legLData.legPivot;
  const legR = legRData.legPivot;
  const shinL = legLData.shinPivot;
  const shinR = legRData.shinPivot;
  bodyGroup.add(legL, legR);

  // --- 2. Pelvis & Layered Sculpted Torso (y local inside torsoGroup: 0..0.58) ---
  const pelvis = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.188 * waistScale, 0.175 * waistScale, 0.14, 20)),
    pantsMat
  );
  pelvis.position.y = 0.03;
  pelvis.scale.set(1.06, 1, 0.78);
  pelvis.castShadow = true;
  torsoGroup.add(pelvis);

  // Lower hem of jacket/shirt
  const shirtHem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.195 * waistScale, 0.212 * waistScale, 0.16, 22)),
    outfitShadowMat
  );
  shirtHem.position.y = 0.13;
  shirtHem.scale.set(1.08, 1, 0.76);
  shirtHem.castShadow = true;
  torsoGroup.add(shirtHem);

  // Main contoured upper torso (chest wider than waist)
  const torsoMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.215 * shoulderTopScale, 0.188 * waistScale, 0.42, 22)),
    outfitMat
  );
  torsoMesh.position.y = 0.36;
  torsoMesh.scale.set(1.08, 1, 0.74);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Layered Jacket / Collar Detail
  const collar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.125 * shoulderTopScale, 0.028, 10, 20)),
    outfitAccentMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.06, 0.85, 1);
  collar.position.set(0, 0.565, 0.01);
  torsoGroup.add(collar);

  // Outfit-specific 3D dimensionality
  const frontZChest = 0.162 * shoulderTopScale;
  const frontZWaist = 0.155 * waistScale;

  if (appearance.outfitStyle === 'explorer' || appearance.outfitStyle === 'adventurer') {
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.198 * waistScale, 0.198 * waistScale, 0.055, 20)),
      shoeSoleMat
    );
    belt.scale.set(1.09, 1, 0.77);
    belt.position.y = 0.14;
    torsoGroup.add(belt);

    const buckle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.075, 0.065, 0.036)),
      metalGoldMat
    );
    buckle.position.set(0, 0.14, frontZWaist + 0.012);
    torsoGroup.add(buckle);

    // Open vest lapels
    [-1, 1].forEach((s) => {
      const lapel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.07, 0.36, 0.035)),
        outfitShadowMat
      );
      lapel.position.set(s * 0.08 * shoulderTopScale, 0.37, frontZChest);
      lapel.rotation.z = s * -0.06;
      torsoGroup.add(lapel);
    });

    const badge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12)),
      metalGoldMat
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.11 * shoulderTopScale, 0.44, frontZChest + 0.014);
    torsoGroup.add(badge);
  } else if (appearance.outfitStyle === 'pride-hoodie') {
    PRIDE_COLORS.forEach((hex, idx) => {
      const band = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.214 * shoulderTopScale, 0.208 * waistScale, 0.028, 20)),
        trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5 }))
      );
      band.scale.set(1.09, 1, 0.76);
      band.position.y = 0.45 - idx * 0.03;
      torsoGroup.add(band);
    });
    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22 * waistScale, 0.11, 0.045)),
      outfitAccentMat
    );
    pocket.position.set(0, 0.19, frontZWaist);
    torsoGroup.add(pocket);
  } else if (appearance.outfitStyle === 'academy') {
    const shirtFront = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.12, 0.34, 0.03)),
      eyeWhiteMat
    );
    shirtFront.position.set(0, 0.39, frontZChest - 0.005);
    const tie = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.042, 0.24, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.55 }))
    );
    tie.rotation.z = Math.PI;
    tie.position.set(0, 0.39, frontZChest + 0.014);
    torsoGroup.add(shirtFront, tie);
  } else if (appearance.outfitStyle === 'chef') {
    const apron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28 * waistScale, 0.42, 0.045)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#FFFDF7', roughness: 0.72 }))
    );
    apron.position.set(0, 0.25, frontZWaist + 0.006);
    const bow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.046, 0.035)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.5 }))
    );
    bow.position.set(0, 0.52, frontZChest + 0.01);
    torsoGroup.add(apron, bow);
  } else if (appearance.outfitStyle === 'doctor') {
    const lapelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5799D2', roughness: 0.52 }));
    const lapelL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.072, 0.36, 0.034)),
      lapelMat
    );
    lapelL.position.set(-0.068 * shoulderTopScale, 0.39, frontZChest);
    lapelL.rotation.z = 0.16;
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.068 * shoulderTopScale;
    lapelR.rotation.z = -0.16;
    const crossMat = trackMat(new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.45 }));
    const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.09, 0.025)), crossMat);
    crossV.position.set(0.115 * shoulderTopScale, 0.36, frontZChest + 0.016);
    const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.032, 0.025)), crossMat);
    crossH.position.set(0.115 * shoulderTopScale, 0.36, frontZChest + 0.016);
    torsoGroup.add(lapelL, lapelR, crossV, crossH);
  } else if (appearance.outfitStyle === 'stationmaster') {
    [-0.075, 0.075].forEach((bx) => {
      [0.24, 0.36, 0.48].forEach((by) => {
        const btn = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.02, 8, 8)),
          metalGoldMat
        );
        btn.position.set(bx * shoulderTopScale, by, frontZChest + 0.01);
        torsoGroup.add(btn);
      });
    });
    const scarf = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.145 * shoulderTopScale, 0.034, 8, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.52 }))
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.scale.set(1.06, 0.85, 1);
    scarf.position.set(0, 0.55, 0.015);
    torsoGroup.add(scarf);
  } else if (appearance.outfitStyle === 'streetwear') {
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.41 * shoulderTopScale, 0.085, 0.32 * shoulderTopScale)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.58 }))
    );
    stripe.position.set(0, 0.34, 0.005);
    const zip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.028, 0.44, 0.032)),
      metalGoldMat
    );
    zip.position.set(0, 0.34, frontZChest + 0.01);
    torsoGroup.add(stripe, zip);
  } else {
    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22 * waistScale, 0.13, 0.04)),
      outfitAccentMat
    );
    pocket.position.set(0, 0.21, frontZWaist + 0.005);
    torsoGroup.add(pocket);
  }

  // --- 3. Articulated Arms (Shoulder Ball + Upper Arm + Elbow + Forearm + Cuff + Hand) ---
  const buildArm = (side: -1 | 1): { armPivot: THREE.Group; forearmPivot: THREE.Group } => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.255 * shoulderTopScale, 0.51, 0);

    // Shoulder deltoid cap (seamless joint with torso)
    const shoulderCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.068, 12, 12)),
      outfitMat
    );
    shoulderCap.castShadow = true;
    armPivot.add(shoulderCap);

    // Upper sleeve (0 -> -0.22)
    const upperSleeve = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.056, 0.16, 8, 12)),
      outfitMat
    );
    upperSleeve.position.y = -0.11;
    upperSleeve.castShadow = true;
    armPivot.add(upperSleeve);

    // Elbow joint sphere
    const elbowCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.054, 10, 10)),
      outfitMat
    );
    elbowCap.position.y = -0.22;
    armPivot.add(elbowCap);

    // Articulated Forearm Pivot
    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.22, 0);
    armPivot.add(forearmPivot);

    const forearmSleeve = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.048, 0.14, 8, 12)),
      appearance.outfitStyle === 'casual' ? skinMat : outfitShadowMat
    );
    forearmSleeve.position.y = -0.1;
    forearmSleeve.castShadow = true;
    forearmPivot.add(forearmSleeve);

    const cuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.048, 0.035, 12)),
      outfitAccentMat
    );
    cuff.position.y = -0.18;
    forearmPivot.add(cuff);

    const hand = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.054, 12, 12)),
      skinMat
    );
    hand.scale.set(0.92, 1.12, 0.82);
    hand.position.y = -0.23;
    hand.castShadow = true;
    forearmPivot.add(hand);

    const thumb = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.016, 0.028, 4, 6)),
      skinMat
    );
    thumb.position.set(-side * 0.038, -0.22, 0.025);
    thumb.rotation.z = side * 0.45;
    forearmPivot.add(thumb);

    return { armPivot, forearmPivot };
  };

  const armLData = buildArm(-1);
  const armRData = buildArm(1);
  const armL = armLData.armPivot;
  const armR = armRData.armPivot;
  const forearmL = armLData.forearmPivot;
  const forearmR = armRData.forearmPivot;
  torsoGroup.add(armL, armR);

  // --- 4. Torso / Neck / Hip Accessories ---
  if (appearance.accessory === 'backpack') {
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.34, -0.19 * waistScale);
    const packBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.35, 0.15)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.68 }))
    );
    packBody.castShadow = true;
    const packFlap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.31, 0.11, 0.165)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0E6398', roughness: 0.6 }))
    );
    packFlap.position.y = 0.13;
    const clasp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.03)),
      metalGoldMat
    );
    clasp.position.set(0, 0.07, -0.085);
    packGroup.add(packBody, packFlap, clasp);
    torsoGroup.add(packGroup);
  } else if (appearance.accessory === 'satchel') {
    const strap = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.22 * waistScale, 0.022, 6, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#7A5438', roughness: 0.72 }))
    );
    strap.position.set(0, 0.33, 0);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.x = 0.62;
    const bag = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.13, 0.21, 0.22)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.66 }))
    );
    bag.position.set(0.23 * waistScale, 0.15, 0.02);
    bag.castShadow = true;
    torsoGroup.add(strap, bag);
  } else if (appearance.accessory === 'pride-scarf') {
    const segArc = (Math.PI * 2) / PRIDE_COLORS.length;
    PRIDE_COLORS.forEach((hex, idx) => {
      const seg = new THREE.Mesh(
        trackGeo(
          new THREE.TorusGeometry(
            0.145 * shoulderTopScale,
            0.035,
            10,
            10,
            segArc + 0.08
          )
        ),
        trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 }))
      );
      seg.rotation.x = Math.PI / 2;
      seg.rotation.z = idx * segArc;
      seg.position.set(0, 0.56, 0.01);
      torsoGroup.add(seg);
    });
    const tailDrop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.078, 0.22, 0.032)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#6A4C93', roughness: 0.55 }))
    );
    tailDrop.position.set(0.085 * shoulderTopScale, 0.43, frontZChest + 0.012);
    tailDrop.rotation.z = -0.08;
    torsoGroup.add(tailDrop);
  }

  // --- 5. Head, Neck, Blinking Eyelids, & Inclusive Hair ---
  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.062, 0.074, 0.15, 14)),
    skinMat
  );
  neck.position.y = 0.62;
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.8, 0);
  torsoGroup.add(headGroup);

  const headMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.235, 32, 24)),
    skinMat
  );
  headMesh.scale.set(0.96, 1.03, 0.96);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Subtle refined nose
  const nose = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.022, 10, 8)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(appearance.skinTone).lerp(new THREE.Color('#D97F6F'), 0.24),
        roughness: 0.52,
      })
    )
  );
  nose.scale.set(1.05, 0.95, 1.1);
  nose.position.set(0, -0.016, 0.23);
  headGroup.add(nose);

  const earGeo = trackGeo(new THREE.SphereGeometry(0.046, 12, 12));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.65, 1.08, 0.85);
  earL.position.set(-0.224, -0.015, -0.01);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.scale.set(0.65, 1.08, 0.85);
  earR.position.set(0.224, -0.015, -0.01);
  headGroup.add(earL, earR);

  // Gold Hoop Earrings
  if (appearance.accessory === 'earrings') {
    const hoopGeo = trackGeo(new THREE.TorusGeometry(0.028, 0.007, 8, 16));
    const hoopL = new THREE.Mesh(hoopGeo, metalGoldMat);
    hoopL.position.set(-0.235, -0.068, 0);
    hoopL.rotation.y = Math.PI / 2;
    const hoopR = new THREE.Mesh(hoopGeo, metalGoldMat);
    hoopR.position.set(0.235, -0.068, 0);
    hoopR.rotation.y = Math.PI / 2;
    headGroup.add(hoopL, hoopR);
  }

  // --- Detailed Eyes + Natural Blinking Eyelids ---
  const eyeStyle = appearance.eyeStyle || 'sparkle';
  const eyeScaleY = eyeStyle === 'almond' ? 0.78 : eyeStyle === 'sparkle' ? 1.14 : 1.0;
  const eyeScaleX = eyeStyle === 'almond' ? 1.12 : 1.0;
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.04, 14, 14));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.029, 14, 14));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.017, 10, 10));
  const glintGeo = trackGeo(new THREE.SphereGeometry(0.01, 8, 8));
  const miniGlintGeo = trackGeo(new THREE.SphereGeometry(0.0055, 6, 6));
  const eyelidGeo = trackGeo(new THREE.SphereGeometry(0.042, 12, 10));
  const eyelidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(appearance.skinTone).lerp(new THREE.Color('#B5705E'), 0.14),
      roughness: 0.55,
    })
  );
  const eyelids: THREE.Mesh[] = [];

  [-1, 1].forEach((side) => {
    const ex = side * 0.084;
    const isClosedCrescent =
      eyeStyle === 'crescent' || (eyeStyle === 'wink' && side === 1);

    if (isClosedCrescent) {
      const winkArc = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.038, 0.01, 8, 16, Math.PI)),
        eyeDarkMat
      );
      winkArc.position.set(ex, 0.02, 0.22);
      headGroup.add(winkArc);
    } else {
      const eyeW = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      eyeW.scale.set(eyeScaleX, eyeScaleY, 0.58);
      eyeW.position.set(ex, 0.026, 0.205);
      headGroup.add(eyeW);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.scale.set(eyeScaleX, eyeScaleY, 0.55);
      iris.position.set(ex, 0.024, 0.214);
      headGroup.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
      pupil.scale.set(eyeScaleX, eyeScaleY, 0.55);
      pupil.position.set(ex, 0.024, 0.222);
      headGroup.add(pupil);

      const glint = new THREE.Mesh(glintGeo, eyeWhiteMat);
      glint.position.set(ex + 0.012, 0.039, 0.232);
      headGroup.add(glint);

      if (eyeStyle === 'sparkle') {
        const glint2 = new THREE.Mesh(miniGlintGeo, eyeWhiteMat);
        glint2.position.set(ex - 0.01, 0.015, 0.232);
        headGroup.add(glint2);
      }

      const lid = new THREE.Mesh(eyelidGeo, eyelidMat);
      lid.position.set(ex, 0.044, 0.211);
      lid.scale.set(eyeScaleX * 1.08, 0.14, 0.68);
      headGroup.add(lid);
      eyelids.push(lid);

      if (appearance.eyelashes) {
        const lash = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.007, 0.038, 4, 8)),
          eyeDarkMat
        );
        lash.position.set(ex + side * 0.033, 0.054, 0.212);
        lash.rotation.z = side * -0.95;
        headGroup.add(lash);
      }
    }
  });

  // --- Articulated Eyebrows ---
  const browStyle = appearance.eyebrowStyle || 'soft';
  const browRadius = browStyle === 'bold' ? 0.013 : 0.009;
  [-1, 1].forEach((side) => {
    const bx = side * 0.084;
    const brow = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(browRadius, 0.052, 6, 8)),
      browMat
    );
    brow.position.set(bx, 0.092, 0.214);
    if (browStyle === 'arch') {
      brow.rotation.z = Math.PI / 2 + side * -0.18;
      brow.position.y = 0.097;
    } else if (browStyle === 'curved') {
      brow.rotation.z = Math.PI / 2 + side * 0.12;
    } else {
      brow.rotation.z = Math.PI / 2 + side * -0.06;
    }
    headGroup.add(brow);
  });

  // --- Cheeks & Freckles ---
  const cheekStyle = appearance.cheekStyle || 'blush';
  if (cheekStyle !== 'none') {
    const cheekGeo = trackGeo(new THREE.SphereGeometry(0.034, 10, 8));
    const freckleGeo = trackGeo(new THREE.SphereGeometry(0.0055, 6, 6));
    [-1, 1].forEach((side) => {
      const cx = side * 0.124;
      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.scale.set(1.25, 0.62, 0.35);
      cheek.position.set(cx, -0.04, 0.194);
      headGroup.add(cheek);

      if (cheekStyle === 'freckles') {
        [
          [-0.012, 0.005],
          [0.0, -0.004],
          [0.012, 0.003],
        ].forEach(([dx, dy]) => {
          const dot = new THREE.Mesh(freckleGeo, freckleMat);
          dot.position.set(cx + dx, -0.036 + dy, 0.207);
          headGroup.add(dot);
        });
      }
    });
  }

  // --- Detailed Mouth ---
  const mouthStyle = appearance.mouthStyle || 'smile';
  if (mouthStyle === 'grin') {
    const mouthBack = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.044, 16, Math.PI, Math.PI)),
      mouthPinkMat
    );
    mouthBack.position.set(0, -0.064, 0.223);
    const teeth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.065, 0.016, 0.01)),
      eyeWhiteMat
    );
    teeth.position.set(0, -0.07, 0.224);
    headGroup.add(mouthBack, teeth);
  } else if (mouthStyle === 'cat') {
    [-0.022, 0.022].forEach((mx) => {
      const arc = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.022, 0.008, 8, 14, Math.PI)),
        eyeDarkMat
      );
      arc.position.set(mx, -0.07, 0.219);
      arc.rotation.z = Math.PI;
      headGroup.add(arc);
    });
  } else if (mouthStyle === 'curious') {
    const oMouth = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.02, 0.008, 8, 16)),
      mouthPinkMat
    );
    oMouth.position.set(0, -0.08, 0.222);
    headGroup.add(oMouth);
  } else {
    const mouthGeo = trackGeo(new THREE.TorusGeometry(0.04, 0.01, 8, 16, Math.PI));
    const mouth = new THREE.Mesh(mouthGeo, eyeDarkMat);
    mouth.position.set(0, -0.068, 0.217);
    mouth.rotation.z = mouthStyle === 'smirk' ? Math.PI + 0.26 : Math.PI;
    if (mouthStyle === 'smirk') {
      mouth.scale.set(0.85, 0.8, 1);
    }
    headGroup.add(mouth);
  }

  // Glasses / Sunglasses
  if (appearance.accessory === 'glasses') {
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.008, 8, 18));
    const rimL = new THREE.Mesh(rimGeo, metalGoldMat);
    rimL.position.set(-0.084, 0.024, 0.238);
    const rimR = new THREE.Mesh(rimGeo, metalGoldMat);
    rimR.position.set(0.084, 0.024, 0.238);
    const bridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.058, 0.011, 0.011)),
      metalGoldMat
    );
    bridge.position.set(0, 0.026, 0.238);
    headGroup.add(rimL, rimR, bridge);
  } else if (appearance.accessory === 'sunglasses') {
    const shadeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1F2A3A', roughness: 0.14, metalness: 0.6 })
    );
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.068, 0.022));
    const lensL = new THREE.Mesh(lensGeo, shadeMat);
    lensL.position.set(-0.084, 0.024, 0.24);
    const lensR = new THREE.Mesh(lensGeo, shadeMat);
    lensR.position.set(0.084, 0.024, 0.24);
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.25, 0.016, 0.02)),
      metalGoldMat
    );
    bar.position.set(0, 0.048, 0.242);
    headGroup.add(lensL, lensR, bar);
  }

  // --- Inclusive Hairstyles + Dynamic Hair Length ---
  const hairLenFactor = 0.65 + (appearance.hairLength / 100) * 0.75;
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  const hairCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.252, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat
  );
  hairCap.scale.set(0.97, 1.03, 0.97);
  hairCap.rotation.x = -0.22;
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  [-0.075, 0, 0.075].forEach((bx, idx) => {
    const strand = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.044, 0.075 + (idx === 1 ? 0.02 : 0), 6, 10)),
      hairMat
    );
    strand.position.set(bx, 0.145, 0.19);
    strand.rotation.x = 0.45;
    strand.rotation.z = -bx * 1.4;
    hairGroup.add(strand);
  });

  if (appearance.hairStyle === 'short-fade') {
    [-0.062, 0.018, 0.09].forEach((sx, idx) => {
      const tuft = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.068, 0.15, 10)),
        hairMat
      );
      tuft.position.set(sx, 0.255 + (idx === 1 ? 0.028 : 0), 0.075 - idx * 0.036);
      tuft.rotation.x = 0.35;
      tuft.rotation.z = -sx * 1.1;
      hairGroup.add(tuft);
    });
  } else if (appearance.hairStyle === 'wolf-cut') {
    [-1, 1].forEach((side) => {
      const sideLock = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.055, 0.18 * hairLenFactor, 6, 10)),
        hairMat
      );
      sideLock.position.set(side * 0.21, 0.02 - 0.03 * hairLenFactor, 0.1);
      sideLock.rotation.z = side * 0.16;
      hairGroup.add(sideLock);
    });
    [-0.125, 0, 0.125].forEach((wx) => {
      const mulletLayer = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.068, 0.22 * hairLenFactor, 6, 10)),
        hairMat
      );
      mulletLayer.position.set(wx, -0.02 - 0.05 * hairLenFactor, -0.18);
      mulletLayer.rotation.x = -0.18;
      mulletLayer.castShadow = true;
      hairGroup.add(mulletLayer);
    });
  } else if (appearance.hairStyle === 'bob') {
    const backBob = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          0.246,
          0.266,
          0.23 * hairLenFactor,
          18,
          1,
          false,
          Math.PI * 0.62,
          Math.PI * 1.76
        )
      ),
      hairMat
    );
    backBob.position.set(0, -0.02 - 0.05 * (hairLenFactor - 1), -0.025);
    backBob.castShadow = true;
    hairGroup.add(backBob);
  } else if (appearance.hairStyle === 'wavy') {
    [-0.18, -0.09, 0, 0.09, 0.18].forEach((wx, idx) => {
      const wave = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.078, 0.25 * hairLenFactor, 8, 12)),
        hairMat
      );
      wave.position.set(wx, -0.03 - 0.045 * hairLenFactor, -0.175 + Math.abs(wx) * 0.32);
      wave.rotation.x = idx % 2 === 0 ? -0.12 : -0.22;
      wave.castShadow = true;
      hairGroup.add(wave);
    });
  } else if (appearance.hairStyle === 'twintails') {
    [-1, 1].forEach((side) => {
      const tail = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.068, 0.22 * hairLenFactor, 6, 10)),
        hairMat
      );
      tail.position.set(side * 0.28, -0.02 - 0.045 * hairLenFactor, -0.05);
      tail.rotation.z = side * 0.24;
      tail.castShadow = true;
      hairGroup.add(tail);

      const tie = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.054, 0.016, 6, 12)),
        metalGoldMat
      );
      tie.position.set(side * 0.245, 0.09, -0.035);
      tie.rotation.y = Math.PI / 2;
      hairGroup.add(tie);
    });
  } else if (appearance.hairStyle === 'ponytail') {
    const pony = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.076, 0.26 * hairLenFactor, 8, 12)),
      hairMat
    );
    pony.position.set(0, 0.055 - 0.04 * hairLenFactor, -0.29);
    pony.rotation.x = 0.42;
    pony.castShadow = true;
    hairGroup.add(pony);

    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.068, 0.018, 6, 12)),
      metalGoldMat
    );
    band.position.set(0, 0.14, -0.22);
    hairGroup.add(band);
  } else if (appearance.hairStyle === 'bun') {
    const topBun = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.125, 16, 14)),
      hairMat
    );
    topBun.position.set(0, 0.28, -0.07);
    topBun.castShadow = true;
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.092, 0.02, 8, 16)),
      metalGoldMat
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.215, -0.07);
    hairGroup.add(topBun, band);
  }

  // Headwear / Headphones / Crown Accessories
  if (appearance.accessory === 'cap') {
    const capCrown = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.262, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0E6398', roughness: 0.7 }))
    );
    capCrown.position.y = 0.05;
    capCrown.rotation.x = -0.1;
    const brim = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          0.258,
          0.258,
          0.022,
          16,
          1,
          false,
          -Math.PI * 0.35,
          Math.PI * 0.7
        )
      ),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.6 }))
    );
    brim.position.set(0, 0.11, 0.14);
    brim.rotation.x = 0.12;
    headGroup.add(capCrown, brim);
  } else if (appearance.accessory === 'headphones') {
    const bandMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#5799D2', roughness: 0.3, metalness: 0.4 })
    );
    const headband = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.262, 0.022, 8, 20, Math.PI)),
      bandMat
    );
    headband.position.y = 0.025;
    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.055, 14));
    const cupL = new THREE.Mesh(cupGeo, metalGoldMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.265, -0.01, 0);
    const cupR = new THREE.Mesh(cupGeo, metalGoldMat);
    cupR.rotation.z = Math.PI / 2;
    cupR.position.set(0.265, -0.01, 0);
    headGroup.add(headband, cupL, cupR);
  } else if (appearance.accessory === 'beret') {
    const beret = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.29, 0.235, 0.1, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#7666B3', roughness: 0.74 }))
    );
    beret.position.set(0.035, 0.225, -0.02);
    beret.rotation.z = -0.22;
    const stem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.045, 8)),
      metalGoldMat
    );
    stem.position.set(0.055, 0.29, -0.02);
    headGroup.add(beret, stem);
  } else if (appearance.accessory === 'crown') {
    const crownBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.145, 0.132, 0.075, 16)),
      metalGoldMat
    );
    crownBase.position.set(0, 0.275, 0.01);
    headGroup.add(crownBase);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.032, 0.078, 6)),
        metalGoldMat
      );
      spike.position.set(Math.sin(a) * 0.128, 0.34, 0.01 + Math.cos(a) * 0.128);
      headGroup.add(spike);
    }
    const gem = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.025, 10, 10)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#5799D2',
          roughness: 0.15,
          metalness: 0.2,
          emissive: '#1D62A6',
          emissiveIntensity: 0.4,
        })
      )
    );
    gem.position.set(0, 0.285, 0.14);
    headGroup.add(gem);
  }

  // Height scaling (pivoted cleanly at feet y=0)
  const heightScale =
    (appearance.height / 100) *
    (appearance.bodyType === 'tall' ? 1.05 : appearance.bodyType === 'compact' ? 0.93 : 1.0);
  bodyGroup.scale.set(1, heightScale, 1);

  return {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    armL,
    armR,
    forearmL,
    forearmR,
    legL,
    legR,
    shinL,
    shinR,
    eyelids,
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
  reducedMotion: boolean,
  delta = 0.016
): void {
  const dampFactor = Math.min(18, 12);

  // Subtle natural blinking regardless of pose (disabled when reducedMotion)
  if (rig.eyelids.length > 0) {
    const blinkCycle = elapsed % 3.6;
    const isBlinking = !reducedMotion && blinkCycle > 3.44;
    const lidScaleY = isBlinking ? 1.02 : 0.14;
    for (const lid of rig.eyelids) {
      lid.scale.y = THREE.MathUtils.damp(lid.scale.y, lidScaleY, 24, delta);
      lid.position.y = THREE.MathUtils.damp(lid.position.y, isBlinking ? 0.026 : 0.044, 24, delta);
    }
  }

  if (reducedMotion) {
    rig.bodyGroup.position.y = 0;
    rig.torsoGroup.rotation.set(0, 0, 0);
    rig.headGroup.rotation.set(0, 0, 0);
    rig.armL.rotation.set(0, 0, 0.08);
    rig.armR.rotation.set(0, 0, -0.08);
    rig.forearmL.rotation.set(-0.18, 0, 0);
    rig.forearmR.rotation.set(-0.18, 0, 0);
    rig.legL.rotation.set(0, 0, 0);
    rig.legR.rotation.set(0, 0, 0);
    rig.shinL.rotation.set(0, 0, 0);
    rig.shinR.rotation.set(0, 0, 0);
    return;
  }

  if (isMoving) {
    const freq = isSprinting ? 11.2 : 7.4;
    const swing = isSprinting ? 0.68 : 0.46;
    const phase = elapsed * freq;
    const s = Math.sin(phase);
    const c = Math.cos(phase);

    // Thigh swing
    rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, s * swing, dampFactor, delta);
    rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, -s * swing, dampFactor, delta);

    // Articulated knee bend (shins bend backward during stride recovery)
    const kneeBendAmp = isSprinting ? 0.92 : 0.56;
    const kneeL = Math.max(0.06, (-c * 0.5 + 0.5) * kneeBendAmp);
    const kneeR = Math.max(0.06, (c * 0.5 + 0.5) * kneeBendAmp);
    rig.shinL.rotation.x = THREE.MathUtils.damp(rig.shinL.rotation.x, kneeL, dampFactor, delta);
    rig.shinR.rotation.x = THREE.MathUtils.damp(rig.shinR.rotation.x, kneeR, dampFactor, delta);

    // Opposite arm swing + articulated elbow flexion
    rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, -s * swing * 0.85, dampFactor, delta);
    rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, s * swing * 0.85, dampFactor, delta);
    rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.1, dampFactor, delta);
    rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -0.1, dampFactor, delta);

    const baseElbow = isSprinting ? -1.05 : -0.45;
    rig.forearmL.rotation.x = THREE.MathUtils.damp(
      rig.forearmL.rotation.x,
      baseElbow - Math.max(0, s) * 0.35,
      dampFactor,
      delta
    );
    rig.forearmR.rotation.x = THREE.MathUtils.damp(
      rig.forearmR.rotation.x,
      baseElbow - Math.max(0, -s) * 0.35,
      dampFactor,
      delta
    );
    rig.forearmL.rotation.z = THREE.MathUtils.damp(rig.forearmL.rotation.z, 0, dampFactor, delta);
    rig.forearmR.rotation.z = THREE.MathUtils.damp(rig.forearmR.rotation.z, 0, dampFactor, delta);

    // Natural body stride bob + slight athletic forward lean & counter-twist
    rig.bodyGroup.position.y = Math.abs(c) * (isSprinting ? 0.065 : 0.045);
    rig.torsoGroup.rotation.x = THREE.MathUtils.damp(
      rig.torsoGroup.rotation.x,
      isSprinting ? 0.15 : 0.05,
      dampFactor,
      delta
    );
    rig.torsoGroup.rotation.y = THREE.MathUtils.damp(
      rig.torsoGroup.rotation.y,
      s * 0.08,
      dampFactor,
      delta
    );
    rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, s * 0.025, dampFactor, delta);
    rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, -s * 0.04, dampFactor, delta);
    return;
  }

  // Smooth return to standing posture
  rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, 0, 10, delta);
  rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, 0, 10, delta);
  rig.shinL.rotation.x = THREE.MathUtils.damp(rig.shinL.rotation.x, 0.02, 10, delta);
  rig.shinR.rotation.x = THREE.MathUtils.damp(rig.shinR.rotation.x, 0.02, 10, delta);
  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, 0, 10, delta);
  rig.torsoGroup.rotation.y = THREE.MathUtils.damp(rig.torsoGroup.rotation.y, 0, 10, delta);

  const breath = Math.sin(elapsed * 2.2);

  if (pose === 'wave') {
    rig.bodyGroup.position.y = breath * 0.015;
    rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 0, 10, delta);
    rig.armL.rotation.z = THREE.MathUtils.damp(rig.armL.rotation.z, 0.12, 10, delta);
    rig.forearmL.rotation.x = THREE.MathUtils.damp(rig.forearmL.rotation.x, -0.22, 10, delta);
    rig.forearmL.rotation.z = THREE.MathUtils.damp(rig.forearmL.rotation.z, 0, 10, delta);

    rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, -0.25, 10, delta);
    rig.armR.rotation.z = THREE.MathUtils.damp(rig.armR.rotation.z, -2.05, 10, delta);
    rig.forearmR.rotation.x = THREE.MathUtils.damp(rig.forearmR.rotation.x, -0.4, 10, delta);
    rig.forearmR.rotation.z = Math.sin(elapsed * 6.2) * 0.35;
    rig.headGroup.rotation.z = Math.sin(elapsed * 2.2) * 0.05;
  } else if (pose === 'cheer') {
    rig.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 5.0)) * 0.12;
    rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, -0.2, 10, delta);
    rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, -0.2, 10, delta);
    rig.armL.rotation.z = 2.25 + Math.sin(elapsed * 5.0) * 0.2;
    rig.armR.rotation.z = -2.25 - Math.sin(elapsed * 5.0) * 0.2;
    rig.forearmL.rotation.x = -0.35;
    rig.forearmR.rotation.x = -0.35;
    rig.forearmL.rotation.z = 0;
    rig.forearmR.rotation.z = 0;
    rig.headGroup.rotation.z = Math.sin(elapsed * 4.0) * 0.05;
  } else if (pose === 'dance') {
    const beat = Math.sin(elapsed * 6.0);
    rig.bodyGroup.position.y = Math.abs(Math.cos(elapsed * 6.0)) * 0.08;
    rig.torsoGroup.rotation.y = beat * 0.14;
    rig.armL.rotation.z = 0.75 + beat * 0.45;
    rig.armR.rotation.z = -0.75 + beat * 0.45;
    rig.forearmL.rotation.x = -0.75;
    rig.forearmR.rotation.x = -0.75;
    rig.forearmL.rotation.z = 0;
    rig.forearmR.rotation.z = 0;
    rig.legL.rotation.x = beat * 0.16;
    rig.legR.rotation.x = -beat * 0.16;
    rig.shinL.rotation.x = Math.max(0.08, -beat * 0.25);
    rig.shinR.rotation.x = Math.max(0.08, beat * 0.25);
    rig.headGroup.rotation.z = beat * 0.09;
  } else if (pose === 'salute') {
    rig.bodyGroup.position.y = breath * 0.012;
    rig.armL.rotation.x = 0;
    rig.armL.rotation.z = 0.09;
    rig.forearmL.rotation.x = -0.18;
    rig.forearmL.rotation.z = 0;

    rig.armR.rotation.z = -1.65;
    rig.armR.rotation.x = -0.55;
    rig.forearmR.rotation.x = -1.35;
    rig.forearmR.rotation.z = 0.35;
    rig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.05;
    rig.headGroup.rotation.z = 0;
  } else {
    rig.bodyGroup.position.y = breath * 0.014;
    rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, 0.03 * breath, 10, delta);
    rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, -0.03 * breath, 10, delta);
    rig.armL.rotation.z = 0.08 + breath * 0.025;
    rig.armR.rotation.z = -0.08 - breath * 0.025;
    rig.forearmL.rotation.x = THREE.MathUtils.damp(rig.forearmL.rotation.x, -0.22, 10, delta);
    rig.forearmR.rotation.x = THREE.MathUtils.damp(rig.forearmR.rotation.x, -0.22, 10, delta);
    rig.forearmL.rotation.z = THREE.MathUtils.damp(rig.forearmL.rotation.z, 0, 10, delta);
    rig.forearmR.rotation.z = THREE.MathUtils.damp(rig.forearmR.rotation.z, 0, 10, delta);
    rig.headGroup.rotation.y = Math.sin(elapsed * 0.85) * 0.07;
    rig.headGroup.rotation.z = 0;
  }
}
