import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createContactShadowTexture, detectSoftwareWebGL } from './webglUtils';
import type { GraphicsQualityId } from '../types/game';

export type ZombieVariant = 'normal' | 'runner' | 'boss' | 'freeze' | 'bomb' | 'heal';

export interface ZombieEntityInput {
  id: string;
  worldX: number;
  worldZ: number;
  variant: ZombieVariant;
  isLocked: boolean;
  isDanger: boolean;
  isFrozen: boolean;
  walkPhase: number;
  hpRatio: number; // 0..1
}

export interface ProjectedZombiePoint {
  id: string;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface ZombieArenaEngineApi {
  setFrozenMode: (frozen: boolean) => void;
  setTurretTier: (tier: 0 | 1 | 2 | 3) => void;
  setReducedMotion: (reduced: boolean) => void;
  setGraphicsQuality: (quality: GraphicsQualityId) => void;
  triggerZombieShot: (
    targetX: number,
    targetZ: number,
    colorHex: string,
    isKill: boolean
  ) => void;
  triggerFreezeBurstEffect: () => void;
  triggerBarricadeHit: () => void;
  syncZombies: (zombies: ZombieEntityInput[]) => ProjectedZombiePoint[];
  dispose: () => void;
}

// Module-scope math helpers (zero per-frame GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

function createMoonlitGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#182235';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cobblestone & moss tiles
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 16;
      const shade = 24 + ((x * 3 + y * 5) % 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 10}, ${shade + 26})`;
      ctx.fillRect((x + offset) % 256 + 2, y + 2, 28, 28);
    }
  }
  // Subtle eerie moss flecks
  ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
  for (let i = 0; i < 42; i++) {
    const mx = (i * 53) % 256;
    const my = (i * 97) % 256;
    ctx.beginPath();
    ctx.arc(mx, my, 4 + (i % 5), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

interface ZombieRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  bossCrown: THREE.Group;
  powerCrystal: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
  coatMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshStandardMaterial;
}

export function createZombieArenaEngine(
  container: HTMLElement,
  initialQuality: GraphicsQualityId,
  initialReducedMotion: boolean
): ZombieArenaEngineApi {
  const isSoftwareGl = detectSoftwareWebGL();
  const w = Math.max(container.clientWidth || 800, 320);
  const h = Math.max(container.clientHeight || 560, 320);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const scene = new THREE.Scene();
  const bgHex = '#0D1322';
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, 0.023);

  // Elevated defender camera looking down the graveyard courtyard lane
  const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 120);
  camera.position.set(0, 6.4, 9.2);
  camera.lookAt(0, 1.1, -5.5);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(w, h);
  const initPr = isSoftwareGl
    ? 1
    : initialQuality === 'low'
    ? 1
    : Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(initPr);
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.65;
  pmrem.dispose();

  // --- 3-Point Moonlit + Lantern Lighting Rig ---
  const hemi = new THREE.HemisphereLight('#60A5FA', '#111827', 0.88);
  const moonLight = new THREE.DirectionalLight('#DBEAFE', 2.05);
  moonLight.position.set(7, 15, -10);
  moonLight.castShadow = !isSoftwareGl;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 45;
  moonLight.shadow.camera.left = -14;
  moonLight.shadow.camera.right = 14;
  moonLight.shadow.camera.top = 16;
  moonLight.shadow.camera.bottom = -16;
  moonLight.shadow.bias = -0.0005;

  const rimLight = new THREE.DirectionalLight('#34D399', 0.9);
  rimLight.position.set(-8, 6, -14);

  const barricadeTorchLight = new THREE.PointLight('#F59E0B', 2.2, 12);
  barricadeTorchLight.position.set(0, 2.2, 3.2);
  scene.add(hemi, moonLight, rimLight, barricadeTorchLight);

  // --- Ground Courtyard & Graveyard Lane ---
  const groundTex = track(createMoonlitGroundTexture());
  const groundMat = track(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.88,
      metalness: 0.08,
    })
  );
  const groundMesh = new THREE.Mesh(track(new THREE.CircleGeometry(46, 48)), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Glowing Moon Backdrop Sphere
  const moonMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(3.2, 24, 20)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#E0F2FE',
        fog: false,
      })
    )
  );
  moonMesh.position.set(6.5, 11.5, -36);
  const moonHalo = new THREE.Mesh(
    track(new THREE.RingGeometry(3.4, 5.2, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#93C5FD',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        fog: false,
      })
    )
  );
  moonHalo.position.copy(moonMesh.position);
  scene.add(moonMesh, moonHalo);

  // --- Lane Borders: Iron Fence Pillars, Lanterns, Tombstones & Dead Trees ---
  const stoneMat = track(
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85, metalness: 0.1 })
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.78 })
  );
  const lanternGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FDE68A',
      emissive: '#F59E0B',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  const deadWoodMat = track(
    new THREE.MeshStandardMaterial({ color: '#3B2F2F', roughness: 0.92 })
  );

  // Side lantern posts & gravestones framing the zombie lane
  const pillarGeo = track(new THREE.BoxGeometry(0.42, 2.2, 0.42));
  const lanternBoxGeo = track(new THREE.OctahedronGeometry(0.24, 0));
  const tombGeo = track(new THREE.BoxGeometry(0.85, 1.25, 0.28));
  const tombTopGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12));

  [-6.8, 6.8].forEach((sideX) => {
    for (let z = -18; z <= 0; z += 6) {
      const post = new THREE.Mesh(pillarGeo, ironMat);
      post.position.set(sideX, 1.1, z);
      post.castShadow = !isSoftwareGl;
      const bulb = new THREE.Mesh(lanternBoxGeo, lanternGlowMat);
      bulb.position.set(sideX, 2.42, z);
      scene.add(post, bulb);
    }
    for (let tz = -15; tz <= -3; tz += 4) {
      const gx = sideX + (sideX < 0 ? -1.8 : 1.8) + Math.sin(tz) * 0.5;
      const tombGrp = new THREE.Group();
      tombGrp.position.set(gx, 0, tz);
      tombGrp.rotation.y = sideX < 0 ? 0.22 : -0.22;
      const base = new THREE.Mesh(tombGeo, stoneMat);
      base.position.y = 0.62;
      base.castShadow = !isSoftwareGl;
      const cap = new THREE.Mesh(tombTopGeo, stoneMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.y = 1.24;
      tombGrp.add(base, cap);
      scene.add(tombGrp);
    }
  });

  // Spooky gnarled trees in background
  const treeCoords: [number, number][] = [
    [-11, -18],
    [11, -19],
    [-10, -8],
    [10.5, -7],
    [-4.8, -23],
    [5.2, -24],
  ];
  const trunkGeo = track(new THREE.CylinderGeometry(0.24, 0.48, 3.6, 8));
  const branchGeo = track(new THREE.CylinderGeometry(0.1, 0.18, 2.1, 6));
  treeCoords.forEach(([tx, tz], i) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(tx, 0, tz);
    tGrp.rotation.y = i * 1.1;
    const trunk = new THREE.Mesh(trunkGeo, deadWoodMat);
    trunk.position.y = 1.8;
    trunk.castShadow = !isSoftwareGl;
    const b1 = new THREE.Mesh(branchGeo, deadWoodMat);
    b1.position.set(0.6, 2.9, 0);
    b1.rotation.z = -0.85;
    const b2 = new THREE.Mesh(branchGeo, deadWoodMat);
    b2.position.set(-0.55, 2.5, 0.2);
    b2.rotation.z = 0.9;
    tGrp.add(trunk, b1, b2);
    scene.add(tGrp);
  });

  // --- Defensive Fortress Barricade (z = 2.8) ---
  const barricadeGroup = new THREE.Group();
  barricadeGroup.position.set(0, 0, 2.8);

  const woodWallMat = track(
    new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.78, metalness: 0.1 })
  );
  const barricadeGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: '#10B981',
      emissive: '#10B981',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );

  // Main fortified wooden-steel barrier planks + iron spikes
  const wallBeamGeo = track(new THREE.BoxGeometry(12.8, 0.42, 0.45));
  for (let row = 0; row < 2; row++) {
    const beam = new THREE.Mesh(wallBeamGeo, woodWallMat);
    beam.position.set(0, 0.42 + row * 0.56, 0);
    beam.castShadow = !isSoftwareGl;
    beam.receiveShadow = true;
    barricadeGroup.add(beam);
  }
  const postGeo = track(new THREE.BoxGeometry(0.36, 1.45, 0.52));
  for (let px = -5.4; px <= 5.4; px += 1.8) {
    const post = new THREE.Mesh(postGeo, ironMat);
    post.position.set(px, 0.72, 0);
    post.castShadow = !isSoftwareGl;
    barricadeGroup.add(post);
  }
  const spikeGeo = track(new THREE.ConeGeometry(0.11, 0.65, 6));
  for (let sx = -5.0; sx <= 5.0; sx += 1.0) {
    const spike = new THREE.Mesh(spikeGeo, ironMat);
    spike.position.set(sx, 0.95, -0.45);
    spike.rotation.x = -Math.PI / 3;
    barricadeGroup.add(spike);
  }
  const shieldStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(12.6, 0.14, 0.14)),
    barricadeGlowMat
  );
  shieldStrip.position.set(0, 1.24, 0);
  barricadeGroup.add(shieldStrip);
  scene.add(barricadeGroup);

  // --- Hero Plasma Crossbow Turret (z = 3.85) ---
  const turretRoot = new THREE.Group();
  turretRoot.position.set(0, 0, 3.85);

  const turretBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.75, 0.95, 0.45, 16)),
    ironMat
  );
  turretBase.position.y = 0.225;
  turretBase.castShadow = !isSoftwareGl;
  turretRoot.add(turretBase);

  const turretHead = new THREE.Group();
  turretHead.position.y = 0.68;

  const turretCoreMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#34D399',
      emissive: '#10B981',
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.4,
      clearcoat: 0.9,
    })
  );
  const turretHullMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#E2E8F0',
      metalness: 0.78,
      roughness: 0.24,
      clearcoat: 0.85,
    })
  );

  const carriage = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.36, 0.95)), turretHullMat);
  carriage.castShadow = !isSoftwareGl;
  const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 1.15, 12)), ironMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.08, -0.58);
  const coil = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 14, 12)), turretCoreMat);
  coil.position.set(0, 0.24, -0.1);

  // Dual crossbow bow limbs
  const limbGeo = track(new THREE.BoxGeometry(0.82, 0.1, 0.14));
  const leftLimb = new THREE.Mesh(limbGeo, turretHullMat);
  leftLimb.position.set(-0.48, 0.08, -0.78);
  leftLimb.rotation.y = 0.35;
  const rightLimb = new THREE.Mesh(limbGeo, turretHullMat);
  rightLimb.position.set(0.48, 0.08, -0.78);
  rightLimb.rotation.y = -0.35;
  const leftTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 8, 8)), turretCoreMat);
  leftTip.position.set(-0.85, 0.08, -0.62);
  const rightTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 8, 8)), turretCoreMat);
  rightTip.position.set(0.85, 0.08, -0.62);

  turretHead.add(carriage, barrel, coil, leftLimb, rightLimb, leftTip, rightTip);
  turretRoot.add(turretHead);
  scene.add(turretRoot);

  // --- Pooled Composite Multi-Part 3D Zombies (MAX 10) ---
  const MAX_ZOMBIES = 10;
  const zombiePool: ZombieRig[] = [];
  const contactTex = track(createContactShadowTexture());
  const zShadowGeo = track(new THREE.PlaneGeometry(1.25, 1.25));
  const zShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const torsoGeo = track(new THREE.BoxGeometry(0.64, 0.78, 0.36));
  const headGeo = track(new THREE.BoxGeometry(0.54, 0.52, 0.52));
  const armGeo = track(new THREE.BoxGeometry(0.18, 0.62, 0.18));
  const legGeo = track(new THREE.BoxGeometry(0.22, 0.62, 0.24));
  const eyeGeo = track(new THREE.SphereGeometry(0.072, 8, 8));
  const crownBaseGeo = track(new THREE.CylinderGeometry(0.32, 0.36, 0.18, 6));
  const crownSpikeGeo = track(new THREE.ConeGeometry(0.08, 0.28, 5));
  const crystalGeo = track(new THREE.OctahedronGeometry(0.24, 0));
  const trousersMat = track(
    new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.85 })
  );

  for (let i = 0; i < MAX_ZOMBIES; i++) {
    const root = new THREE.Group();
    root.visible = false;

    const shadow = new THREE.Mesh(zShadowGeo, zShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    root.add(shadow);

    const skinMat = track(
      new THREE.MeshStandardMaterial({
        color: '#65A30D',
        roughness: 0.68,
        metalness: 0.05,
      })
    );
    const coatMat = track(
      new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    const eyeMat = track(
      new THREE.MeshStandardMaterial({
        color: '#86EFAC',
        emissive: '#4ADE80',
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    const crystalMat = track(
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 1.35,
        roughness: 0.2,
        metalness: 0.4,
      })
    );

    // Legs (hinged at hip y = 0.62)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.16, 0.62, 0);
    const lLegMesh = new THREE.Mesh(legGeo, trousersMat);
    lLegMesh.position.y = -0.31;
    lLegMesh.castShadow = !isSoftwareGl;
    leftLeg.add(lLegMesh);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.16, 0.62, 0);
    const rLegMesh = new THREE.Mesh(legGeo, trousersMat);
    rLegMesh.position.y = -0.31;
    rLegMesh.castShadow = !isSoftwareGl;
    rightLeg.add(rLegMesh);

    // Torso
    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.y = 1.02;
    torso.castShadow = !isSoftwareGl;

    // Outstretched Arms (hinged at shoulders)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.42, 1.32, 0);
    const lArmMesh = new THREE.Mesh(armGeo, skinMat);
    lArmMesh.position.set(0, -0.26, 0);
    lArmMesh.castShadow = !isSoftwareGl;
    leftArm.add(lArmMesh);
    leftArm.rotation.x = -Math.PI / 2.25;

    const rightArm = new THREE.Group();
    rightArm.position.set(0.42, 1.32, 0);
    const rArmMesh = new THREE.Mesh(armGeo, skinMat);
    rArmMesh.position.set(0, -0.26, 0);
    rArmMesh.castShadow = !isSoftwareGl;
    rightArm.add(rArmMesh);
    rightArm.rotation.x = -Math.PI / 2.25;

    // Head + Glowing Eyes + Boss Crown
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.68, 0.04);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.castShadow = !isSoftwareGl;
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.13, 0.04, 0.25);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.13, 0.04, 0.25);

    const bossCrown = new THREE.Group();
    bossCrown.position.y = 0.33;
    const cBand = new THREE.Mesh(crownBaseGeo, ironMat);
    bossCrown.add(cBand);
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2;
      const sp = new THREE.Mesh(crownSpikeGeo, eyeMat);
      sp.position.set(Math.cos(ang) * 0.24, 0.16, Math.sin(ang) * 0.24);
      bossCrown.add(sp);
    }
    bossCrown.visible = false;

    headGroup.add(headMesh, leftEye, rightEye, bossCrown);

    // Floating Power-Up Crystal over special zombies
    const powerCrystal = new THREE.Mesh(crystalGeo, crystalMat);
    powerCrystal.position.set(0, 2.38, 0);
    powerCrystal.visible = false;

    root.add(leftLeg, rightLeg, torso, leftArm, rightArm, headGroup, powerCrystal);
    scene.add(root);

    zombiePool.push({
      root,
      headGroup,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      bossCrown,
      powerCrystal,
      skinMat,
      coatMat,
      eyeMat,
      crystalMat,
    });
  }

  // --- Projectile Bolt Pool, Shockwaves & Dissolve Sparks ---
  interface BoltBeam {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
  }
  const boltPool: BoltBeam[] = [];
  const boltGeo = track(new THREE.CylinderGeometry(0.048, 0.085, 1, 8));
  for (let i = 0; i < 6; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: '#34D399',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(boltGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    boltPool.push({ mesh, mat, life: 0, maxLife: 0.22 });
  }

  interface ShockRing {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
  }
  const shockPool: ShockRing[] = [];
  const shockGeo = track(new THREE.RingGeometry(0.25, 0.42, 24));
  for (let i = 0; i < 8; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: '#34D399',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    shockPool.push({ mesh, mat, life: 0, maxLife: 0.44 });
  }

  const MAX_SPARKS = 110;
  const sparkGeo = track(new THREE.OctahedronGeometry(0.095, 0));
  const sparkMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkInst.frustumCulled = false;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkVel = new Float32Array(MAX_SPARKS * 3);
  const sparkLife = new Float32Array(MAX_SPARKS);
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparkLife[i] = -1;
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    sparkInst.setMatrixAt(i, _dummy.matrix);
    _color.set('#34D399');
    sparkInst.setColorAt(i, _color);
  }
  scene.add(sparkInst);
  let sparkCursor = 0;

  // Drifting Graveyard Fireflies / Wisps
  const WISP_COUNT = isSoftwareGl ? 24 : 50;
  const wispGeo = track(new THREE.OctahedronGeometry(0.055, 0));
  const wispMat = track(
    new THREE.MeshBasicMaterial({
      color: '#A7F3D0',
      transparent: true,
      opacity: 0.72,
    })
  );
  const wispInst = new THREE.InstancedMesh(wispGeo, wispMat, WISP_COUNT);
  wispInst.frustumCulled = false;
  const wispBase = new Float32Array(WISP_COUNT * 3);
  for (let i = 0; i < WISP_COUNT; i++) {
    wispBase[i * 3] = (Math.random() - 0.5) * 18;
    wispBase[i * 3 + 1] = 0.5 + Math.random() * 3.5;
    wispBase[i * 3 + 2] = -18 + Math.random() * 20;
  }
  scene.add(wispInst);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let frozenMode = false;
  let turretTier: 0 | 1 | 2 | 3 = 0;
  let reducedMotion = initialReducedMotion;
  let quality: GraphicsQualityId = initialQuality;
  let camShake = 0;
  let barricadeFlash = 0;
  let turretAimYaw = 0;
  let viewWidth = w;
  let viewHeight = h;

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const nw = Math.max(240, entry.contentRect.width);
      const nh = Math.max(240, entry.contentRect.height);
      viewWidth = nw;
      viewHeight = nh;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    }
  });
  resizeObserver.observe(container);

  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;

  const glCtx = isSoftwareGl ? renderer.getContext() : null;
  const afterDraw = (cb: () => void) => {
    if (glCtx && typeof WebGL2RenderingContext !== 'undefined' && glCtx instanceof WebGL2RenderingContext) {
      const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        glCtx.flush();
        const poll = () => {
          if (disposed) {
            glCtx.deleteSync(sync);
            return;
          }
          const status = glCtx.clientWaitSync(sync, 0, 0);
          if (status === glCtx.TIMEOUT_EXPIRED) {
            frameId = window.setTimeout(poll, 16);
          } else {
            glCtx.deleteSync(sync);
            frameId = requestAnimationFrame(cb);
          }
        };
        frameId = window.setTimeout(poll, 16);
        return;
      }
    }
    frameId = window.setTimeout(() => {
      if (!disposed) frameId = requestAnimationFrame(cb);
    }, 64);
  };

  const tick = () => {
    if (disposed) return;
    const delta = Math.min(clock.getDelta(), 0.06);
    const elapsed = clock.getElapsedTime();

    // Turret Tier & Barricade Glow
    if (barricadeFlash > 0) {
      barricadeFlash = Math.max(0, barricadeFlash - delta * 2.8);
      barricadeGlowMat.color.set('#EF4444');
      barricadeGlowMat.emissive.set('#EF4444');
      barricadeGlowMat.emissiveIntensity = 1.6;
    } else if (frozenMode) {
      barricadeGlowMat.color.set('#38BDF8');
      barricadeGlowMat.emissive.set('#0EA5E9');
      barricadeGlowMat.emissiveIntensity = 1.2;
    } else {
      barricadeGlowMat.color.set('#34D399');
      barricadeGlowMat.emissive.set('#10B981');
      barricadeGlowMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 3.0) * 0.15;
    }

    const tierColors = ['#10B981', '#F59E0B', '#38BDF8', '#C084FC'];
    turretCoreMat.color.set(tierColors[turretTier]);
    turretCoreMat.emissive.set(tierColors[turretTier]);
    turretHead.rotation.y = THREE.MathUtils.damp(turretHead.rotation.y, turretAimYaw, 11, delta);
    if (!reducedMotion) {
      coil.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.08);
      lanternGlowMat.emissiveIntensity = 1.25 + Math.sin(elapsed * 7.2) * 0.25;
      barricadeTorchLight.intensity = 2.0 + Math.sin(elapsed * 8.1) * 0.25;
    }

    // Drifting graveyard wisps
    wispMat.color.set(frozenMode ? '#7DD3FC' : '#A7F3D0');
    for (let i = 0; i < WISP_COUNT; i++) {
      const bx = wispBase[i * 3];
      const by = wispBase[i * 3 + 1];
      const bz = wispBase[i * 3 + 2];
      const ox = reducedMotion ? 0 : Math.sin(elapsed * 0.8 + i) * 0.5;
      const oy = reducedMotion ? 0 : Math.cos(elapsed * 1.1 + i * 0.7) * 0.35;
      _dummy.position.set(bx + ox, by + oy, bz);
      _dummy.scale.setScalar(quality === 'low' && i % 2 === 1 ? 0 : 1);
      _dummy.updateMatrix();
      wispInst.setMatrixAt(i, _dummy.matrix);
    }
    wispInst.instanceMatrix.needsUpdate = true;

    // Spin power crystals on active zombies
    if (!reducedMotion) {
      for (const zRig of zombiePool) {
        if (zRig.root.visible && zRig.powerCrystal.visible) {
          zRig.powerCrystal.rotation.y += delta * 2.6;
          zRig.powerCrystal.position.y = 2.38 + Math.sin(elapsed * 4) * 0.1;
        }
      }
    }

    // Update Projectile Bolts
    for (const lb of boltPool) {
      if (lb.life > 0) {
        lb.life -= delta;
        lb.mat.opacity = Math.max(0, lb.life / lb.maxLife);
        if (lb.life <= 0) lb.mesh.visible = false;
      }
    }

    // Update Shockwaves
    for (const sw of shockPool) {
      if (sw.life > 0) {
        sw.life -= delta;
        const t = 1 - Math.max(0, sw.life / sw.maxLife);
        const s = 1 + t * 4.5;
        sw.mesh.scale.set(s, s, 1);
        sw.mat.opacity = (1 - t) * 0.82;
        if (sw.life <= 0) sw.mesh.visible = false;
      }
    }

    // Update Dissolve Sparks
    let sparksDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (sparkLife[i] > 0) {
        sparksDirty = true;
        sparkLife[i] -= delta;
        sparkPos[i * 3] += sparkVel[i * 3] * delta;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * delta;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * delta;
        sparkVel[i * 3 + 1] -= 5.2 * delta; // gentle gravity arc
        const s = Math.max(0, sparkLife[i] * 2.1);
        _dummy.position.set(sparkPos[i * 3], Math.max(0.05, sparkPos[i * 3 + 1]), sparkPos[i * 3 + 2]);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        sparkInst.setMatrixAt(i, _dummy.matrix);
      } else if (sparkLife[i] > -1) {
        sparkLife[i] = -1;
        sparksDirty = true;
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        sparkInst.setMatrixAt(i, _dummy.matrix);
      }
    }
    if (sparksDirty) sparkInst.instanceMatrix.needsUpdate = true;

    // Camera Shake
    camShake = Math.max(0, camShake - delta * 2.8);
    const sx = reducedMotion ? 0 : (Math.random() - 0.5) * camShake * 0.34;
    const sy = reducedMotion ? 0 : (Math.random() - 0.5) * camShake * 0.34;
    camera.position.set(sx, 6.4 + sy, 9.2);
    camera.lookAt(0, 1.1, -5.5);

    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };

  frameId = requestAnimationFrame(tick);

  return {
    setFrozenMode: (frozen) => {
      frozenMode = frozen;
    },
    setTurretTier: (tier) => {
      turretTier = tier;
    },
    setReducedMotion: (r) => {
      reducedMotion = r;
    },
    setGraphicsQuality: (q) => {
      quality = q;
      const pr = isSoftwareGl
        ? 1
        : q === 'low'
        ? 1
        : Math.min(window.devicePixelRatio, q === 'medium' ? 1.35 : 1.75);
      renderer.setPixelRatio(pr);
      renderer.setSize(viewWidth, viewHeight);
    },
    triggerZombieShot: (targetX, targetZ, colorHex, isKill) => {
      // Aim turret smoothly toward shot target
      turretAimYaw = THREE.MathUtils.clamp(
        Math.atan2(-(targetX - turretRoot.position.x), -(targetZ - turretRoot.position.z)),
        -0.95,
        0.95
      );
      if (!reducedMotion) {
        camShake = Math.min(0.85, camShake + (isKill ? 0.26 : 0.14));
      }

      // 1. Crossbow plasma bolt
      const lb = boltPool.find((l) => l.life <= 0) || boltPool[0];
      _v1.set(turretRoot.position.x, 0.85, turretRoot.position.z - 0.55);
      _v2.set(targetX, 1.25, targetZ);
      const dist = _v1.distanceTo(_v2);
      lb.mesh.position.copy(_v1).lerp(_v2, 0.5);
      lb.mesh.scale.set(1, Math.max(0.3, dist), 1);
      _v2.sub(_v1).normalize();
      lb.mesh.quaternion.setFromUnitVectors(_up, _v2);
      lb.mat.color.set(colorHex);
      lb.life = lb.maxLife;
      lb.mesh.visible = true;

      // 2. Ground Shockwave
      const sw = shockPool.find((s) => s.life <= 0) || shockPool[0];
      sw.mesh.position.set(targetX, 0.08, targetZ);
      sw.mesh.scale.set(1, 1, 1);
      sw.mat.color.set(colorHex);
      sw.life = sw.maxLife;
      sw.mesh.visible = true;

      // 3. Spark burst
      const burstCount = isKill ? (quality === 'low' ? 14 : 26) : 10;
      for (let i = 0; i < burstCount; i++) {
        const idx = sparkCursor % MAX_SPARKS;
        sparkCursor += 1;
        sparkPos[idx * 3] = targetX;
        sparkPos[idx * 3 + 1] = 1.25;
        sparkPos[idx * 3 + 2] = targetZ;
        const theta = Math.random() * Math.PI * 2;
        const spd = 2.2 + Math.random() * 4.4;
        sparkVel[idx * 3] = Math.cos(theta) * spd;
        sparkVel[idx * 3 + 1] = 1.6 + Math.random() * 3.2;
        sparkVel[idx * 3 + 2] = Math.sin(theta) * spd;
        sparkLife[idx] = 0.35 + Math.random() * 0.32;
        _color.set(i % 2 === 0 ? colorHex : '#FDE68A');
        sparkInst.setColorAt(idx, _color);
      }
      if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
    },
    triggerFreezeBurstEffect: () => {
      const sw = shockPool.find((s) => s.life <= 0) || shockPool[0];
      sw.mesh.position.set(0, 0.14, -4.5);
      sw.mesh.scale.set(2.5, 2.5, 1);
      sw.mat.color.set('#38BDF8');
      sw.life = 0.55;
      sw.mesh.visible = true;
    },
    triggerBarricadeHit: () => {
      barricadeFlash = 1.0;
      if (!reducedMotion) camShake = 1.25;
    },
    syncZombies: (zombies) => {
      const projected: ProjectedZombiePoint[] = [];

      for (let i = 0; i < MAX_ZOMBIES; i++) {
        const rig = zombiePool[i];
        const zItem = zombies[i];
        if (!zItem) {
          rig.root.visible = false;
          continue;
        }
        rig.root.visible = true;
        const isBoss = zItem.variant === 'boss';
        const isRunner = zItem.variant === 'runner';
        const isPower =
          zItem.variant === 'freeze' || zItem.variant === 'bomb' || zItem.variant === 'heal';

        const scaleVal = isBoss ? 1.48 : isRunner ? 0.92 : 1.05;
        rig.root.position.set(zItem.worldX, 0, zItem.worldZ);
        rig.root.scale.setScalar(scaleVal);

        // Face toward the defender barricade (+Z) with slight angle toward center
        rig.root.rotation.y = Math.atan2(-zItem.worldX * 0.25, 10);

        // Shambling walk animation
        const swing = zItem.isFrozen || reducedMotion ? 0 : Math.sin(zItem.walkPhase) * 0.55;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.leftArm.rotation.x = -Math.PI / 2.25 + swing * 0.22;
        rig.rightArm.rotation.x = -Math.PI / 2.25 - swing * 0.22;
        rig.headGroup.rotation.z = zItem.isFrozen ? 0.1 : Math.sin(zItem.walkPhase * 0.5) * 0.12;

        // Material tints by variant & freeze/lock state
        if (zItem.isFrozen) {
          rig.skinMat.color.set('#7DD3FC');
          rig.coatMat.color.set('#0284C7');
          rig.eyeMat.color.set('#E0F2FE');
          rig.eyeMat.emissive.set('#38BDF8');
        } else if (isBoss) {
          rig.skinMat.color.set('#9333EA');
          rig.coatMat.color.set('#7F1D1D');
          rig.eyeMat.color.set('#FCA5A5');
          rig.eyeMat.emissive.set('#EF4444');
        } else if (zItem.variant === 'freeze') {
          rig.skinMat.color.set('#38BDF8');
          rig.coatMat.color.set('#0369A1');
          rig.eyeMat.color.set('#BAE6FD');
          rig.eyeMat.emissive.set('#38BDF8');
          rig.crystalMat.color.set('#38BDF8');
          rig.crystalMat.emissive.set('#0EA5E9');
        } else if (zItem.variant === 'bomb') {
          rig.skinMat.color.set('#F59E0B');
          rig.coatMat.color.set('#92400E');
          rig.eyeMat.color.set('#FDE68A');
          rig.eyeMat.emissive.set('#F59E0B');
          rig.crystalMat.color.set('#F59E0B');
          rig.crystalMat.emissive.set('#EA580C');
        } else if (zItem.variant === 'heal') {
          rig.skinMat.color.set('#34D399');
          rig.coatMat.color.set('#065F46');
          rig.eyeMat.color.set('#A7F3D0');
          rig.eyeMat.emissive.set('#10B981');
          rig.crystalMat.color.set('#34D399');
          rig.crystalMat.emissive.set('#10B981');
        } else if (isRunner) {
          rig.skinMat.color.set('#A3E635');
          rig.coatMat.color.set('#4D7C0F');
          rig.eyeMat.color.set('#FDE047');
          rig.eyeMat.emissive.set(zItem.isDanger ? '#EF4444' : '#EAB308');
        } else {
          rig.skinMat.color.set('#65A30D');
          rig.coatMat.color.set(zItem.isLocked ? '#1E3A8A' : '#334155');
          rig.eyeMat.color.set(zItem.isDanger ? '#FCA5A5' : '#86EFAC');
          rig.eyeMat.emissive.set(zItem.isDanger ? '#EF4444' : '#4ADE80');
        }

        rig.bossCrown.visible = isBoss;
        rig.powerCrystal.visible = isPower;

        const headTopY = (isPower ? 2.85 : 2.35) * scaleVal;
        _proj.set(zItem.worldX, headTopY, zItem.worldZ).project(camera);
        projected.push({
          id: zItem.id,
          screenX: (_proj.x * 0.5 + 0.5) * viewWidth,
          screenY: (-_proj.y * 0.5 + 0.5) * viewHeight,
          visible: _proj.z < 1,
        });
      }

      return projected;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
