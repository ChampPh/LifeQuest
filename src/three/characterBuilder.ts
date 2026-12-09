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

const PRIDE_COLORS = ['#FF595E', '#FF924C', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93'];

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

  // Soft 3D cartoon calibrated PBR materials
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.skinTone,
      roughness: 0.56,
      metalness: 0.02,
    })
  );

  const torsoBaseColor =
    appearance.outfitStyle === 'doctor'
      ? '#FFFFFF'
      : appearance.outfitStyle === 'stationmaster'
      ? '#263448'
      : appearance.outfitColor;

  const outfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: torsoBaseColor,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  const outfitAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(torsoBaseColor).lerp(new THREE.Color('#FFF9F0'), 0.48),
      roughness: 0.62,
      metalness: 0.05,
    })
  );

  const pantsColor =
    appearance.outfitStyle === 'academy' || appearance.outfitStyle === 'stationmaster'
      ? '#263448'
      : appearance.outfitStyle === 'doctor'
      ? '#496887'
      : appearance.outfitStyle === 'pride-hoodie'
      ? '#34415A'
      : appearance.outfitStyle === 'casual'
      ? '#3F536E'
      : '#4B5E78';

  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pantsColor,
      roughness: 0.82,
      metalness: 0.03,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.hairColor,
      roughness: 0.48,
      metalness: 0.08,
    })
  );

  const browMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(appearance.hairColor).lerp(new THREE.Color('#1B2432'), 0.45),
      roughness: 0.55,
      metalness: 0.05,
    })
  );

  const metalGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8C96B',
      roughness: 0.22,
      metalness: 0.82,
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
      roughness: appearance.shoeStyle === 'loafers' ? 0.32 : 0.6,
      metalness: 0.08,
    })
  );
  const shoeSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#263448',
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.16, metalness: 0.0 })
  );
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.eyeColor || '#263448',
      roughness: 0.18,
      metalness: 0.12,
    })
  );
  const eyeDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#182130', roughness: 0.14, metalness: 0.1 })
  );
  const mouthPinkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E36C7B', roughness: 0.42, metalness: 0.0 })
  );
  const cheekMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F58FA0',
      roughness: 0.72,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
    })
  );
  const freckleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#A86240', roughness: 0.75, metalness: 0.0 })
  );

  // Body proportions (respecting bodyType + optional subtle gender silhouette styling)
  const baseWidth =
    appearance.bodyType === 'athletic'
      ? 1.1
      : appearance.bodyType === 'compact'
      ? 0.94
      : appearance.bodyType === 'tall'
      ? 0.96
      : 1.0;
  const shoulderTopScale =
    appearance.genderIdentity === 'male'
      ? baseWidth * 1.06
      : appearance.genderIdentity === 'female'
      ? baseWidth * 0.95
      : baseWidth;
  const waistScale =
    appearance.genderIdentity === 'female' ? baseWidth * 0.94 : baseWidth;

  // --- 1. Legs & Shoes (grounded at y = 0) ---
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.13 * waistScale, 0.52, 0);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.082 * waistScale, 0.28, 8, 14)),
      pantsMat
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.45, 0.03);

    const sole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.15 * waistScale, 0.04, 0.24)),
      shoeSoleMat
    );
    sole.position.set(0, -0.05, 0.01);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const upper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14 * waistScale, 0.09, 0.21)),
      shoeMat
    );
    upper.position.set(0, 0.01, 0);
    upper.castShadow = true;
    shoeGroup.add(upper);

    if (appearance.shoeStyle === 'boots') {
      const cuff = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.088 * waistScale, 0.088 * waistScale, 0.09, 12)),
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
    trackGeo(new THREE.CylinderGeometry(0.21 * shoulderTopScale, 0.235 * waistScale, 0.56, 18)),
    outfitMat
  );
  torsoMesh.position.y = 0.82;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  const collar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.14 * shoulderTopScale, 0.032, 10, 18)),
    outfitAccentMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.09, 0.01);
  bodyGroup.add(collar);

  // Outfit-specific details
  if (appearance.outfitStyle === 'explorer' || appearance.outfitStyle === 'adventurer') {
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.238 * waistScale, 0.238 * waistScale, 0.06, 16)),
      shoeSoleMat
    );
    belt.position.y = 0.62;
    bodyGroup.add(belt);

    const buckle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.07, 0.04)),
      metalGoldMat
    );
    buckle.position.set(0, 0.62, 0.228 * waistScale);
    bodyGroup.add(buckle);

    const badge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12)),
      metalGoldMat
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.1 * shoulderTopScale, 0.94, 0.21 * shoulderTopScale);
    bodyGroup.add(badge);
  } else if (appearance.outfitStyle === 'pride-hoodie') {
    PRIDE_COLORS.forEach((hex, idx) => {
      const band = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.224 * shoulderTopScale, 0.227 * waistScale, 0.032, 18)),
        trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.52 }))
      );
      band.position.y = 0.93 - idx * 0.032;
      bodyGroup.add(band);
    });
    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22 * waistScale, 0.11, 0.05)),
      outfitAccentMat
    );
    pocket.position.set(0, 0.66, 0.21 * waistScale);
    bodyGroup.add(pocket);
  } else if (appearance.outfitStyle === 'academy') {
    const tie = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.045, 0.24, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.6 }))
    );
    tie.rotation.z = Math.PI;
    tie.position.set(0, 0.92, 0.22 * shoulderTopScale);
    bodyGroup.add(tie);
  } else if (appearance.outfitStyle === 'chef') {
    const apron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3 * waistScale, 0.44, 0.06)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#FFFDF7', roughness: 0.72 }))
    );
    apron.position.set(0, 0.74, 0.215 * waistScale);
    bodyGroup.add(apron);

    const bow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.05, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.5 }))
    );
    bow.position.set(0, 1.03, 0.21 * shoulderTopScale);
    bodyGroup.add(bow);
  } else if (appearance.outfitStyle === 'doctor') {
    const lapelL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#5799D2', roughness: 0.55 }))
    );
    lapelL.position.set(-0.07 * shoulderTopScale, 0.92, 0.21 * shoulderTopScale);
    lapelL.rotation.z = 0.2;
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.07 * shoulderTopScale;
    lapelR.rotation.z = -0.2;
    const crossV = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.035, 0.1, 0.03)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.45 }))
    );
    crossV.position.set(0.11 * shoulderTopScale, 0.85, 0.23 * shoulderTopScale);
    const crossH = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, 0.035, 0.03)),
      crossV.material
    );
    crossH.position.set(0.11 * shoulderTopScale, 0.85, 0.23 * shoulderTopScale);
    bodyGroup.add(lapelL, lapelR, crossV, crossH);
  } else if (appearance.outfitStyle === 'stationmaster') {
    [-0.08, 0.08].forEach((bx) => {
      [0.72, 0.88, 1.0].forEach((by) => {
        const btn = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.022, 8, 8)),
          metalGoldMat
        );
        btn.position.set(bx * shoulderTopScale, by, 0.225 * shoulderTopScale);
        bodyGroup.add(btn);
      });
    });
    const scarf = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.17 * shoulderTopScale, 0.038, 8, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.55 }))
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 1.06, 0.02);
    bodyGroup.add(scarf);
  } else if (appearance.outfitStyle === 'streetwear') {
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42 * shoulderTopScale, 0.1, 0.42 * shoulderTopScale)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.6 }))
    );
    stripe.position.set(0, 0.84, 0.01);
    const zip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 0.5, 0.04)),
      metalGoldMat
    );
    zip.position.set(0, 0.82, 0.22 * shoulderTopScale);
    bodyGroup.add(stripe, zip);
  } else {
    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24 * waistScale, 0.14, 0.05)),
      outfitAccentMat
    );
    pocket.position.set(0, 0.71, 0.21 * waistScale);
    bodyGroup.add(pocket);
  }

  // --- 3. Arms & Hands ---
  const buildArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.27 * shoulderTopScale, 1.03, 0);

    const sleeve = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, 0.26, 8, 14)),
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

  // --- 4. Torso / Neck / Hip Accessories ---
  if (appearance.accessory === 'backpack') {
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.84, -0.26 * waistScale);
    const packBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.16)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.7 }))
    );
    packBody.castShadow = true;
    const packFlap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.33, 0.12, 0.175)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0E6398', roughness: 0.62 }))
    );
    packFlap.position.y = 0.13;
    const clasp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.03)),
      metalGoldMat
    );
    clasp.position.set(0, 0.07, -0.09);
    packGroup.add(packBody, packFlap, clasp);
    bodyGroup.add(packGroup);
  } else if (appearance.accessory === 'satchel') {
    const strap = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.25 * waistScale, 0.024, 6, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#7A5438', roughness: 0.72 }))
    );
    strap.position.set(0, 0.84, 0);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.x = 0.65;
    const bag = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.22, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.68 }))
    );
    bag.position.set(0.26 * waistScale, 0.65, 0.02);
    bag.castShadow = true;
    bodyGroup.add(strap, bag);
  } else if (appearance.accessory === 'pride-scarf') {
    const segArc = (Math.PI * 2) / PRIDE_COLORS.length;
    PRIDE_COLORS.forEach((hex, idx) => {
      const seg = new THREE.Mesh(
        trackGeo(
          new THREE.TorusGeometry(
            0.165 * shoulderTopScale,
            0.04,
            10,
            10,
            segArc + 0.08
          )
        ),
        trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 }))
      );
      seg.rotation.x = Math.PI / 2;
      seg.rotation.z = idx * segArc;
      seg.position.set(0, 1.07, 0.01);
      bodyGroup.add(seg);
    });
    const tailDrop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.085, 0.22, 0.035)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#6A4C93', roughness: 0.55 }))
    );
    tailDrop.position.set(0.09 * shoulderTopScale, 0.94, 0.205 * shoulderTopScale);
    tailDrop.rotation.z = -0.08;
    bodyGroup.add(tailDrop);
  }

  // --- 5. Head, Detailed Face & Inclusive Hair ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.36, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.072, 0.082, 0.12, 12)),
    skinMat
  );
  neck.position.y = -0.22;
  headGroup.add(neck);

  const headMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.26, 28, 22)),
    skinMat
  );
  headMesh.scale.set(1.0, 0.97, 0.96);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Cute subtle nose
  const nose = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.022, 10, 8)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(appearance.skinTone).lerp(new THREE.Color('#D97F6F'), 0.25),
        roughness: 0.55,
      })
    )
  );
  nose.scale.set(1.1, 0.85, 0.9);
  nose.position.set(0, -0.015, 0.252);
  headGroup.add(nose);

  const earGeo = trackGeo(new THREE.SphereGeometry(0.052, 12, 12));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.25, -0.02, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.25, -0.02, 0);
  headGroup.add(earL, earR);

  // Gold Hoop Earrings
  if (appearance.accessory === 'earrings') {
    const hoopGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.008, 8, 16));
    const hoopL = new THREE.Mesh(hoopGeo, metalGoldMat);
    hoopL.position.set(-0.265, -0.075, 0.01);
    hoopL.rotation.y = Math.PI / 2;
    const hoopR = new THREE.Mesh(hoopGeo, metalGoldMat);
    hoopR.position.set(0.265, -0.075, 0.01);
    hoopR.rotation.y = Math.PI / 2;
    headGroup.add(hoopL, hoopR);
  }

  // --- Detailed Eyes (eyeStyle + eyeColor + eyelashes) ---
  const eyeStyle = appearance.eyeStyle || 'sparkle';
  const eyeScaleY = eyeStyle === 'almond' ? 0.78 : eyeStyle === 'sparkle' ? 1.15 : 1.0;
  const eyeScaleX = eyeStyle === 'almond' ? 1.12 : 1.0;
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.044, 14, 14));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.032, 14, 14));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.019, 10, 10));
  const glintGeo = trackGeo(new THREE.SphereGeometry(0.011, 8, 8));
  const miniGlintGeo = trackGeo(new THREE.SphereGeometry(0.006, 6, 6));

  [-1, 1].forEach((side) => {
    const ex = side * 0.092;
    const isClosedCrescent =
      eyeStyle === 'crescent' || (eyeStyle === 'wink' && side === 1);

    if (isClosedCrescent) {
      const winkArc = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.042, 0.011, 8, 16, Math.PI)),
        eyeDarkMat
      );
      winkArc.position.set(ex, 0.02, 0.242);
      headGroup.add(winkArc);
    } else {
      const eyeW = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      eyeW.scale.set(eyeScaleX, eyeScaleY, 0.58);
      eyeW.position.set(ex, 0.028, 0.228);
      headGroup.add(eyeW);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.scale.set(eyeScaleX, eyeScaleY, 0.55);
      iris.position.set(ex, 0.026, 0.238);
      headGroup.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
      pupil.scale.set(eyeScaleX, eyeScaleY, 0.55);
      pupil.position.set(ex, 0.026, 0.246);
      headGroup.add(pupil);

      const glint = new THREE.Mesh(glintGeo, eyeWhiteMat);
      glint.position.set(ex + 0.013, 0.042, 0.257);
      headGroup.add(glint);

      if (eyeStyle === 'sparkle') {
        const glint2 = new THREE.Mesh(miniGlintGeo, eyeWhiteMat);
        glint2.position.set(ex - 0.011, 0.016, 0.257);
        headGroup.add(glint2);
      }

      if (appearance.eyelashes) {
        const lash = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.008, 0.042, 4, 8)),
          eyeDarkMat
        );
        lash.position.set(ex + side * 0.036, 0.06, 0.234);
        lash.rotation.z = side * -0.95;
        headGroup.add(lash);
      }
    }
  });

  // --- Articulated Eyebrows (eyebrowStyle) ---
  const browStyle = appearance.eyebrowStyle || 'soft';
  const browRadius = browStyle === 'bold' ? 0.015 : 0.01;
  [-1, 1].forEach((side) => {
    const bx = side * 0.092;
    const brow = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(browRadius, 0.058, 6, 8)),
      browMat
    );
    brow.position.set(bx, 0.1, 0.236);
    if (browStyle === 'arch') {
      brow.rotation.z = Math.PI / 2 + side * -0.18;
      brow.position.y = 0.105;
    } else if (browStyle === 'curved') {
      brow.rotation.z = Math.PI / 2 + side * 0.12;
    } else {
      brow.rotation.z = Math.PI / 2 + side * -0.06;
    }
    headGroup.add(brow);
  });

  // --- Cheeks & Freckles (cheekStyle) ---
  const cheekStyle = appearance.cheekStyle || 'blush';
  if (cheekStyle !== 'none') {
    const cheekGeo = trackGeo(new THREE.SphereGeometry(0.038, 10, 8));
    const freckleGeo = trackGeo(new THREE.SphereGeometry(0.006, 6, 6));
    [-1, 1].forEach((side) => {
      const cx = side * 0.138;
      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.scale.set(1.25, 0.65, 0.35);
      cheek.position.set(cx, -0.042, 0.214);
      headGroup.add(cheek);

      if (cheekStyle === 'freckles') {
        [
          [-0.014, 0.006],
          [0.0, -0.005],
          [0.014, 0.004],
        ].forEach(([dx, dy]) => {
          const dot = new THREE.Mesh(freckleGeo, freckleMat);
          dot.position.set(cx + dx, -0.038 + dy, 0.228);
          headGroup.add(dot);
        });
      }
    });
  }

  // --- Detailed Mouth (mouthStyle) ---
  const mouthStyle = appearance.mouthStyle || 'smile';
  if (mouthStyle === 'grin') {
    const mouthBack = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.048, 16, Math.PI, Math.PI)),
      mouthPinkMat
    );
    mouthBack.position.set(0, -0.068, 0.247);
    const teeth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.072, 0.018, 0.01)),
      eyeWhiteMat
    );
    teeth.position.set(0, -0.075, 0.248);
    headGroup.add(mouthBack, teeth);
  } else if (mouthStyle === 'cat') {
    [-0.024, 0.024].forEach((mx) => {
      const arc = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.025, 0.009, 8, 14, Math.PI)),
        eyeDarkMat
      );
      arc.position.set(mx, -0.074, 0.242);
      arc.rotation.z = Math.PI;
      headGroup.add(arc);
    });
  } else if (mouthStyle === 'curious') {
    const oMouth = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.022, 0.009, 8, 16)),
      mouthPinkMat
    );
    oMouth.position.set(0, -0.085, 0.245);
    headGroup.add(oMouth);
  } else {
    const mouthGeo = trackGeo(new THREE.TorusGeometry(0.045, 0.011, 8, 16, Math.PI));
    const mouth = new THREE.Mesh(mouthGeo, eyeDarkMat);
    mouth.position.set(0, -0.072, 0.239);
    mouth.rotation.z = mouthStyle === 'smirk' ? Math.PI + 0.26 : Math.PI;
    if (mouthStyle === 'smirk') {
      mouth.scale.set(0.85, 0.8, 1);
    }
    headGroup.add(mouth);
  }

  // Glasses / Sunglasses
  if (appearance.accessory === 'glasses') {
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.062, 0.009, 8, 18));
    const rimL = new THREE.Mesh(rimGeo, metalGoldMat);
    rimL.position.set(-0.092, 0.025, 0.262);
    const rimR = new THREE.Mesh(rimGeo, metalGoldMat);
    rimR.position.set(0.092, 0.025, 0.262);
    const bridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.065, 0.012, 0.012)),
      metalGoldMat
    );
    bridge.position.set(0, 0.028, 0.262);
    headGroup.add(rimL, rimR, bridge);
  } else if (appearance.accessory === 'sunglasses') {
    const shadeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1F2A3A', roughness: 0.15, metalness: 0.6 })
    );
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.025));
    const lensL = new THREE.Mesh(lensGeo, shadeMat);
    lensL.position.set(-0.092, 0.026, 0.264);
    const lensR = new THREE.Mesh(lensGeo, shadeMat);
    lensR.position.set(0.092, 0.026, 0.264);
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.018, 0.022)),
      metalGoldMat
    );
    bar.position.set(0, 0.052, 0.266);
    headGroup.add(lensL, lensR, bar);
  }

  // --- Inclusive Hairstyles + Dynamic Hair Length ---
  const hairLenFactor = 0.65 + (appearance.hairLength / 100) * 0.75;
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  const hairCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.275, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.6)),
    hairMat
  );
  hairCap.rotation.x = -0.22;
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  // Soft sculpted bangs instead of blocky bar
  [-0.085, 0, 0.085].forEach((bx, idx) => {
    const strand = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.048, 0.08 + (idx === 1 ? 0.02 : 0), 6, 10)),
      hairMat
    );
    strand.position.set(bx, 0.155, 0.205);
    strand.rotation.x = 0.45;
    strand.rotation.z = -bx * 1.4;
    hairGroup.add(strand);
  });

  if (appearance.hairStyle === 'short-fade') {
    [-0.07, 0.02, 0.1].forEach((sx, idx) => {
      const tuft = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.075, 0.16, 10)),
        hairMat
      );
      tuft.position.set(sx, 0.27 + (idx === 1 ? 0.03 : 0), 0.08 - idx * 0.04);
      tuft.rotation.x = 0.35;
      tuft.rotation.z = -sx * 1.1;
      hairGroup.add(tuft);
    });
  } else if (appearance.hairStyle === 'wolf-cut') {
    [-1, 1].forEach((side) => {
      const sideLock = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.06, 0.2 * hairLenFactor, 6, 10)),
        hairMat
      );
      sideLock.position.set(side * 0.23, 0.02 - 0.03 * hairLenFactor, 0.11);
      sideLock.rotation.z = side * 0.16;
      hairGroup.add(sideLock);
    });
    [-0.14, 0, 0.14].forEach((wx) => {
      const mulletLayer = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.075, 0.24 * hairLenFactor, 6, 10)),
        hairMat
      );
      mulletLayer.position.set(wx, -0.02 - 0.05 * hairLenFactor, -0.2);
      mulletLayer.rotation.x = -0.18;
      mulletLayer.castShadow = true;
      hairGroup.add(mulletLayer);
    });
  } else if (appearance.hairStyle === 'bob') {
    const backBob = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          0.272,
          0.292,
          0.25 * hairLenFactor,
          18,
          1,
          false,
          Math.PI * 0.62,
          Math.PI * 1.76
        )
      ),
      hairMat
    );
    backBob.position.set(0, -0.02 - 0.055 * (hairLenFactor - 1), -0.03);
    backBob.castShadow = true;
    hairGroup.add(backBob);
  } else if (appearance.hairStyle === 'wavy') {
    [-0.2, -0.1, 0, 0.1, 0.2].forEach((wx, idx) => {
      const wave = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.085, 0.28 * hairLenFactor, 8, 12)),
        hairMat
      );
      wave.position.set(wx, -0.03 - 0.05 * hairLenFactor, -0.19 + Math.abs(wx) * 0.35);
      wave.rotation.x = idx % 2 === 0 ? -0.12 : -0.22;
      wave.castShadow = true;
      hairGroup.add(wave);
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
  } else if (appearance.hairStyle === 'bun') {
    const topBun = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.135, 16, 14)),
      hairMat
    );
    topBun.position.set(0, 0.3, -0.08);
    topBun.castShadow = true;
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.1, 0.022, 8, 16)),
      metalGoldMat
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.23, -0.08);
    hairGroup.add(topBun, band);
  }

  // Headwear / Headphones / Crown Accessories
  if (appearance.accessory === 'cap') {
    const capCrown = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.285, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0E6398', roughness: 0.7 }))
    );
    capCrown.position.y = 0.05;
    capCrown.rotation.x = -0.1;
    const brim = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          0.28,
          0.28,
          0.025,
          16,
          1,
          false,
          -Math.PI * 0.35,
          Math.PI * 0.7
        )
      ),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.6 }))
    );
    brim.position.set(0, 0.12, 0.15);
    brim.rotation.x = 0.12;
    headGroup.add(capCrown, brim);
  } else if (appearance.accessory === 'headphones') {
    const bandMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#5799D2', roughness: 0.32, metalness: 0.38 })
    );
    const headband = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.285, 0.024, 8, 20, Math.PI)),
      bandMat
    );
    headband.position.y = 0.02;
    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14));
    const cupL = new THREE.Mesh(cupGeo, metalGoldMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.29, -0.01, 0);
    const cupR = new THREE.Mesh(cupGeo, metalGoldMat);
    cupR.rotation.z = Math.PI / 2;
    cupR.position.set(0.29, -0.01, 0);
    headGroup.add(headband, cupL, cupR);
  } else if (appearance.accessory === 'beret') {
    const beret = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.26, 0.11, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#7666B3', roughness: 0.74 }))
    );
    beret.position.set(0.04, 0.24, -0.02);
    beret.rotation.z = -0.22;
    const stem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8)),
      metalGoldMat
    );
    stem.position.set(0.06, 0.31, -0.02);
    headGroup.add(beret, stem);
  } else if (appearance.accessory === 'crown') {
    const crownBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.145, 0.08, 16)),
      metalGoldMat
    );
    crownBase.position.set(0, 0.29, 0.01);
    headGroup.add(crownBase);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.036, 0.085, 6)),
        metalGoldMat
      );
      spike.position.set(Math.sin(a) * 0.14, 0.36, 0.01 + Math.cos(a) * 0.14);
      headGroup.add(spike);
    }
    const gem = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.028, 10, 10)),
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
    gem.position.set(0, 0.3, 0.155);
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
  } else if (pose === 'dance') {
    const beat = Math.sin(elapsed * 6.0);
    rig.bodyGroup.position.y = Math.abs(Math.cos(elapsed * 6.0)) * 0.09;
    rig.armL.rotation.z = 0.85 + beat * 0.55;
    rig.armR.rotation.z = -0.85 + beat * 0.55;
    rig.legL.rotation.x = beat * 0.2;
    rig.legR.rotation.x = -beat * 0.2;
    rig.headGroup.rotation.z = beat * 0.1;
  } else if (pose === 'salute') {
    rig.bodyGroup.position.y = Math.sin(elapsed * 2.0) * 0.015;
    rig.armL.rotation.z = 0.1;
    rig.armR.rotation.z = -2.5;
    rig.armR.rotation.x = -0.55;
    rig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.05;
    rig.headGroup.rotation.z = 0;
  } else {
    rig.bodyGroup.position.y = Math.sin(elapsed * 2.2) * 0.018;
    rig.armL.rotation.z = 0.1 + Math.sin(elapsed * 2.2) * 0.03;
    rig.armR.rotation.z = -0.1 - Math.sin(elapsed * 2.2) * 0.03;
    rig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.08;
    rig.headGroup.rotation.z = 0;
  }
}
