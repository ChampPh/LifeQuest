import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detectSoftwareWebGL } from './webglUtils';
import type { GraphicsQualityId } from '../types/game';

export type RocketMorphTier = 0 | 1 | 2 | 3;

export interface ProjectedWordInput {
  id: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  isPowerUp: boolean;
  isDanger: boolean;
  isLocked: boolean;
}

export interface ProjectedMeteorInput {
  id: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  progress: number; // 0..1 toward rocket
}

export interface ProjectedScreenPoint {
  id: string;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface RocketSpaceEngineApi {
  setMorphTier: (tier: RocketMorphTier) => void;
  setBoostActive: (active: boolean) => void;
  setShieldActive: (active: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setGraphicsQuality: (quality: GraphicsQualityId) => void;
  triggerLaserStrike: (targetX: number, targetY: number, targetZ: number, colorHex: string) => void;
  triggerRocketHitShake: () => void;
  syncDynamicEntities: (
    words: ProjectedWordInput[],
    meteors: ProjectedMeteorInput[]
  ) => ProjectedScreenPoint[];
  dispose: () => void;
}

// Reusable module-scope math helpers (zero per-frame GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

function createNebulaTexture(c1: string, c2: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.5, c2);
  grad.addColorStop(1, 'rgba(7, 13, 25, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlanetTexture(baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = stripeHex;
  for (let y = 8; y < 128; y += 16) {
    ctx.globalAlpha = 0.25 + ((y * 7) % 10) * 0.03;
    ctx.fillRect(0, y, 256, 6 + (y % 5));
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRocketSpaceEngine(
  container: HTMLElement,
  initialQuality: GraphicsQualityId,
  initialReducedMotion: boolean,
  themeVariant: 'arcade' | 'voice' = 'arcade'
): RocketSpaceEngineApi {
  const isVoiceTheme = themeVariant === 'voice';
  const isSoftwareGl = detectSoftwareWebGL();
  const w = Math.max(container.clientWidth || 800, 320);
  const h = Math.max(container.clientHeight || 560, 320);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const scene = new THREE.Scene();
  const bgHex = isVoiceTheme ? '#0B0924' : '#070D19';
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, 0.016);

  const camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 140);
  camera.position.set(0, 1.4, 9.8);
  camera.lookAt(0, 0.9, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setSize(w, h);
  const initPr = isSoftwareGl
    ? 1
    : initialQuality === 'low'
    ? 1
    : Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(initPr);
  container.appendChild(renderer.domElement);

  // Studio environment reflections for metallic rocket hull
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  // 3-point space lighting rig
  const hemi = new THREE.HemisphereLight(
    isVoiceTheme ? '#6EE7B7' : '#7DD3FC',
    isVoiceTheme ? '#311042' : '#1E1B4B',
    0.95
  );
  const keyLight = new THREE.DirectionalLight('#FFF7E6', 2.1);
  keyLight.position.set(6, 9, 8);
  const rimLight = new THREE.DirectionalLight(isVoiceTheme ? '#10B981' : '#38BDF8', 1.45);
  rimLight.position.set(-7, -3, -6);
  const thrusterLight = new THREE.PointLight(isVoiceTheme ? '#10B981' : '#38BDF8', 2.4, 9);
  thrusterLight.position.set(0, -3.5, 0.4);
  scene.add(hemi, keyLight, rimLight, thrusterLight);

  // --- Deep Space Starfield (InstancedMesh) ---
  const STAR_COUNT = isSoftwareGl ? 150 : 320;
  const starGeo = track(new THREE.OctahedronGeometry(0.055, 0));
  const starMat = track(
    new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
    })
  );
  const starInst = new THREE.InstancedMesh(starGeo, starMat, STAR_COUNT);
  starInst.frustumCulled = false;
  const starCoords = new Float32Array(STAR_COUNT * 4); // x, y, z, speed
  const starColors = ['#FFFFFF', '#BAE6FD', '#FDE68A', '#DDD6FE'];
  for (let i = 0; i < STAR_COUNT; i++) {
    starCoords[i * 4] = (Math.random() - 0.5) * 38;
    starCoords[i * 4 + 1] = (Math.random() - 0.5) * 32;
    starCoords[i * 4 + 2] = -4 - Math.random() * 44;
    starCoords[i * 4 + 3] = 0.65 + Math.random() * 1.4;
    _color.set(starColors[i % starColors.length]);
    starInst.setColorAt(i, _color);
  }
  if (starInst.instanceColor) starInst.instanceColor.needsUpdate = true;
  scene.add(starInst);

  // --- Speed Streak Lines (InstancedMesh, visible during Boost / Combo) ---
  const STREAK_COUNT = 36;
  const streakGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 5));
  const streakMat = track(
    new THREE.MeshBasicMaterial({
      color: isVoiceTheme ? '#34D399' : '#38BDF8',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const streakInst = new THREE.InstancedMesh(streakGeo, streakMat, STREAK_COUNT);
  streakInst.frustumCulled = false;
  const streakCoords = new Float32Array(STREAK_COUNT * 3);
  for (let i = 0; i < STREAK_COUNT; i++) {
    const ang = (i / STREAK_COUNT) * Math.PI * 2;
    const rad = 3.2 + (i % 4) * 1.3;
    streakCoords[i * 3] = Math.cos(ang) * rad;
    streakCoords[i * 3 + 1] = (Math.random() - 0.5) * 24;
    streakCoords[i * 3 + 2] = -2 - Math.random() * 10;
  }
  scene.add(streakInst);

  // --- Drifting Nebulae & Passing 3D Planets ---
  const nebTex1 = track(
    createNebulaTexture(
      isVoiceTheme ? 'rgba(16, 185, 129, 0.34)' : 'rgba(56, 189, 248, 0.34)',
      isVoiceTheme ? 'rgba(245, 158, 11, 0.14)' : 'rgba(99, 102, 241, 0.14)'
    )
  );
  const nebTex2 = track(
    createNebulaTexture(
      isVoiceTheme ? 'rgba(139, 92, 246, 0.28)' : 'rgba(244, 114, 182, 0.25)',
      isVoiceTheme ? 'rgba(52, 211, 153, 0.12)' : 'rgba(139, 92, 246, 0.12)'
    )
  );
  const nebPlaneGeo = track(new THREE.PlaneGeometry(24, 24));
  const neb1 = new THREE.Mesh(
    nebPlaneGeo,
    track(
      new THREE.MeshBasicMaterial({
        map: nebTex1,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );
  neb1.position.set(-7, 5, -28);
  const neb2 = new THREE.Mesh(
    nebPlaneGeo,
    track(
      new THREE.MeshBasicMaterial({
        map: nebTex2,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );
  neb2.position.set(8, -4, -34);
  scene.add(neb1, neb2);

  // Passing Planet 1 (Ringed Amber Gas Giant)
  const planet1Group = new THREE.Group();
  const planet1Tex = track(createPlanetTexture('#C08457', '#FDE68A'));
  const planet1Mesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.6, 28, 22)),
    track(new THREE.MeshStandardMaterial({ map: planet1Tex, roughness: 0.72, metalness: 0.08 }))
  );
  const planet1Ring = new THREE.Mesh(
    track(new THREE.RingGeometry(3.3, 4.7, 36)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#FCD34D',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    )
  );
  planet1Ring.rotation.x = 1.25;
  planet1Ring.rotation.y = 0.25;
  planet1Group.add(planet1Mesh, planet1Ring);
  planet1Group.position.set(-10.5, 13, -24);
  scene.add(planet1Group);

  // Passing Planet 2 (Icy Sapphire Moon)
  const planet2Tex = track(createPlanetTexture('#38BDF8', '#E0F2FE'));
  const planet2Mesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.5, 24, 18)),
    track(new THREE.MeshStandardMaterial({ map: planet2Tex, roughness: 0.55, metalness: 0.15 }))
  );
  planet2Mesh.position.set(11.5, -2, -20);
  scene.add(planet2Mesh);

  // --- Composite Multi-Part 3D Metallic Rocket (`THREE.Group` with 10+ parts) ---
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(0, -2.35, 0);

  const hullMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#E2E8F0',
      metalness: 0.85,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      emissive: '#000000',
      emissiveIntensity: 0,
    })
  );
  const noseMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isVoiceTheme ? '#10B981' : '#0EA5E9',
      metalness: 0.55,
      roughness: 0.22,
      clearcoat: 0.9,
      emissive: isVoiceTheme ? '#059669' : '#0284C7',
      emissiveIntensity: 0.2,
    })
  );
  const finMat = track(
    new THREE.MeshStandardMaterial({
      color: isVoiceTheme ? '#059669' : '#0284C7',
      metalness: 0.65,
      roughness: 0.28,
      emissive: isVoiceTheme ? '#34D399' : '#06B6D4',
      emissiveIntensity: 0.24,
    })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      metalness: 0.92,
      roughness: 0.16,
      emissive: '#F59E0B',
      emissiveIntensity: 0.18,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1E293B',
      metalness: 0.9,
      roughness: 0.38,
    })
  );
  const visorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isVoiceTheme ? '#FBBF24' : '#38BDF8',
      metalness: 0.15,
      roughness: 0.08,
      clearcoat: 1.0,
      emissive: isVoiceTheme ? '#F59E0B' : '#06B6D4',
      emissiveIntensity: 0.45,
    })
  );

  // 1. Nose Cone (LatheGeometry curved ogive)
  const nosePoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const radius = Math.pow(1 - t, 0.68) * 0.44;
    nosePoints.push(new THREE.Vector2(Math.max(0.005, radius), t * 0.95));
  }
  const noseGeo = track(new THREE.LatheGeometry(nosePoints, 24));
  const noseMesh = new THREE.Mesh(noseGeo, noseMat);
  noseMesh.position.y = 0.85;
  rocketGroup.add(noseMesh);

  // 2. Main Fuselage Body
  const bodyGeo = track(new THREE.CylinderGeometry(0.44, 0.48, 1.55, 24));
  const bodyMesh = new THREE.Mesh(bodyGeo, hullMat);
  bodyMesh.position.y = 0.08;
  rocketGroup.add(bodyMesh);

  // 3. Upper & Lower Metallic Collar Rings
  const collarGeo = track(new THREE.TorusGeometry(0.455, 0.038, 12, 28));
  const upperCollar = new THREE.Mesh(collarGeo, trimMat);
  upperCollar.rotation.x = Math.PI / 2;
  upperCollar.position.y = 0.82;
  const lowerCollar = new THREE.Mesh(collarGeo, trimMat);
  lowerCollar.rotation.x = Math.PI / 2;
  lowerCollar.position.y = -0.62;
  rocketGroup.add(upperCollar, lowerCollar);

  // 4. Cockpit Canopy Frame & Visor
  const bezelMesh = new THREE.Mesh(track(new THREE.TorusGeometry(0.2, 0.036, 10, 24)), darkMetalMat);
  bezelMesh.position.set(0, 0.4, 0.43);
  const visorMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 16, 14)), visorMat);
  visorMesh.scale.set(1, 1.15, 0.55);
  visorMesh.position.set(0, 0.4, 0.41);
  rocketGroup.add(bezelMesh, visorMesh);

  // 5. Four Swept Stabilizing Fins (ExtrudeGeometry with bevel)
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.52, -0.35);
  finShape.lineTo(0.44, -0.78);
  finShape.lineTo(0, -0.58);
  finShape.closePath();
  const finGeo = track(
    new THREE.ExtrudeGeometry(finShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    })
  );
  finGeo.center();
  for (let i = 0; i < 4; i++) {
    const finHolder = new THREE.Group();
    finHolder.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(0.6, -0.32, 0);
    finHolder.add(fin);
    rocketGroup.add(finHolder);
  }

  // 6. Engine Bell Nozzle
  const bellPoints = [
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.24, -0.14),
    new THREE.Vector2(0.36, -0.44),
  ];
  const bellGeo = track(new THREE.LatheGeometry(bellPoints, 20));
  const bellMesh = new THREE.Mesh(bellGeo, darkMetalMat);
  bellMesh.position.y = -0.68;
  rocketGroup.add(bellMesh);

  // 7. Animated Thruster Plume (Outer + Inner Core)
  const flameOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flameInnerMat = track(
    new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flameOuter = new THREE.Mesh(track(new THREE.ConeGeometry(0.3, 1.35, 16)), flameOuterMat);
  flameOuter.rotation.x = Math.PI;
  flameOuter.position.y = -1.65;
  const flameInner = new THREE.Mesh(track(new THREE.ConeGeometry(0.16, 0.9, 12)), flameInnerMat);
  flameInner.rotation.x = Math.PI;
  flameInner.position.y = -1.42;
  rocketGroup.add(flameOuter, flameInner);

  // 8. Transformation Energy Halo Ring + Shield Dome
  const auraRingMat = track(
    new THREE.MeshBasicMaterial({
      color: '#F59E0B',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const auraRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.82, 0.03, 10, 36)), auraRingMat);
  auraRing.rotation.x = Math.PI / 2.2;
  auraRing.position.y = 0.05;
  rocketGroup.add(auraRing);

  const shieldMat = track(
    new THREE.MeshBasicMaterial({
      color: '#22D3EE',
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
    })
  );
  const shieldMesh = new THREE.Mesh(track(new THREE.IcosahedronGeometry(1.25, 1)), shieldMat);
  shieldMesh.position.y = 0.25;
  rocketGroup.add(shieldMesh);

  scene.add(rocketGroup);

  // --- Object-Pooled Laser Beams, Shockwaves, Spark Particles, Word Crystals & Meteors ---
  interface LaserBeam {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
  }
  const laserPool: LaserBeam[] = [];
  const laserGeo = track(new THREE.CylinderGeometry(0.045, 0.085, 1, 8));
  for (let i = 0; i < 6; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(laserGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    laserPool.push({ mesh, mat, life: 0, maxLife: 0.22 });
  }

  interface Shockwave {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
  }
  const shockPool: Shockwave[] = [];
  const shockGeo = track(new THREE.RingGeometry(0.22, 0.34, 24));
  for (let i = 0; i < 8; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    shockPool.push({ mesh, mat, life: 0, maxLife: 0.42 });
  }

  // Particle explosion pool via InstancedMesh (96 active sparks)
  const MAX_SPARKS = 96;
  const sparkGeo = track(new THREE.OctahedronGeometry(0.085, 0));
  const sparkMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkInst.frustumCulled = false;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkVel = new Float32Array(MAX_SPARKS * 3);
  const sparkLife = new Float32Array(MAX_SPARKS);
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparkLife[i] = 0;
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    sparkInst.setMatrixAt(i, _dummy.matrix);
    _color.set('#38BDF8');
    sparkInst.setColorAt(i, _color);
  }
  scene.add(sparkInst);
  let sparkCursor = 0;

  // Pooled 3D Word Target Beacons (up to 8 simultaneous floating targets)
  const MAX_BEACONS = 8;
  const beaconMeshes: THREE.Mesh[] = [];
  const beaconGeo = track(new THREE.OctahedronGeometry(0.24, 0));
  for (let i = 0; i < MAX_BEACONS; i++) {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: '#06B6D4',
        emissive: '#06B6D4',
        emissiveIntensity: 0.8,
        roughness: 0.25,
        metalness: 0.4,
      })
    );
    track(mat);
    const m = new THREE.Mesh(beaconGeo, mat);
    m.visible = false;
    scene.add(m);
    beaconMeshes.push(m);
  }

  // Pooled 3D Fiery Meteors (up to 6)
  const MAX_METEORS = 6;
  const meteorMeshes: THREE.Mesh[] = [];
  const meteorGeo = track(new THREE.DodecahedronGeometry(0.36, 0));
  for (let i = 0; i < MAX_METEORS; i++) {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: '#7F1D1D',
        emissive: '#EF4444',
        emissiveIntensity: 1.05,
        roughness: 0.65,
        metalness: 0.25,
      })
    );
    track(mat);
    const m = new THREE.Mesh(meteorGeo, mat);
    m.visible = false;
    scene.add(m);
    meteorMeshes.push(m);
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Runtime states
  let morphTier: RocketMorphTier = 0;
  let boostActive = false;
  let shieldActive = false;
  let reducedMotion = initialReducedMotion;
  let quality: GraphicsQualityId = initialQuality;
  let camShake = 0;
  let camZoomBoost = 0;
  let rocketAimX = 0;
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

    const speedMul =
      (boostActive ? 2.4 : 1.0) * (1 + morphTier * 0.42);

    // Rocket Morph Visuals
    if (morphTier === 0) {
      finMat.color.set(isVoiceTheme ? '#059669' : '#0284C7');
      finMat.emissive.set(isVoiceTheme ? '#34D399' : '#06B6D4');
      finMat.emissiveIntensity = 0.25;
      hullMat.color.set(isVoiceTheme ? '#ECFDF5' : '#E2E8F0');
      hullMat.emissive.set('#000000');
      flameOuterMat.color.set(isVoiceTheme ? '#10B981' : '#38BDF8');
      thrusterLight.color.set(isVoiceTheme ? '#34D399' : '#38BDF8');
      auraRingMat.opacity = THREE.MathUtils.damp(auraRingMat.opacity, 0, 6, delta);
    } else if (morphTier === 1) {
      finMat.color.set('#F97316');
      finMat.emissive.set('#FB923C');
      finMat.emissiveIntensity = 0.75;
      hullMat.color.set('#F8FAFC');
      hullMat.emissive.set('#EA580C');
      hullMat.emissiveIntensity = 0.14;
      flameOuterMat.color.set('#F97316');
      thrusterLight.color.set('#FB923C');
      auraRingMat.color.set('#F97316');
      auraRingMat.opacity = THREE.MathUtils.damp(auraRingMat.opacity, 0.35, 6, delta);
    } else if (morphTier === 2) {
      finMat.color.set('#F59E0B');
      finMat.emissive.set('#FCD34D');
      finMat.emissiveIntensity = 1.0;
      hullMat.color.set('#FEF3C7');
      hullMat.emissive.set('#D97706');
      hullMat.emissiveIntensity = 0.25;
      flameOuterMat.color.set('#FBBF24');
      thrusterLight.color.set('#FCD34D');
      auraRingMat.color.set('#FCD34D');
      auraRingMat.opacity = THREE.MathUtils.damp(auraRingMat.opacity, 0.7, 6, delta);
    } else {
      finMat.color.set('#A855F7');
      finMat.emissive.set('#22D3EE');
      finMat.emissiveIntensity = 1.25;
      hullMat.color.set('#E0F2FE');
      hullMat.emissive.set('#6366F1');
      hullMat.emissiveIntensity = 0.35;
      flameOuterMat.color.set('#C084FC');
      thrusterLight.color.set('#22D3EE');
      auraRingMat.color.set('#22D3EE');
      auraRingMat.opacity = THREE.MathUtils.damp(auraRingMat.opacity, 0.85, 6, delta);
    }

    // Rocket Hover, Aim Bank & Thruster Flicker
    if (!reducedMotion) {
      rocketGroup.position.x = THREE.MathUtils.damp(rocketGroup.position.x, rocketAimX * 0.65, 6, delta);
      rocketGroup.position.y = -2.35 + Math.sin(elapsed * 3.4) * 0.08 + (boostActive ? 0.25 : 0);
      rocketGroup.rotation.z = THREE.MathUtils.damp(rocketGroup.rotation.z, -rocketAimX * 0.22, 7, delta);
      rocketGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.14;

      const flameScale = (1 + morphTier * 0.22 + (boostActive ? 0.55 : 0)) * (0.9 + Math.sin(elapsed * 34) * 0.12);
      flameOuter.scale.set(1 + morphTier * 0.12, flameScale, 1 + morphTier * 0.12);
      flameInner.scale.set(1, flameScale * 0.95, 1);
      auraRing.rotation.z = elapsed * 2.4;
      shieldMesh.rotation.y = elapsed * 0.9;
    }
    shieldMat.opacity = THREE.MathUtils.damp(shieldMat.opacity, shieldActive ? 0.32 : 0, 7, delta);

    // Scroll Starfield & Speed Streaks
    const activeStarCount = quality === 'low' ? Math.min(120, STAR_COUNT) : STAR_COUNT;
    for (let i = 0; i < STAR_COUNT; i++) {
      if (i >= activeStarCount) {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        starInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      if (!reducedMotion) {
        starCoords[i * 4 + 1] -= delta * starCoords[i * 4 + 3] * 5.4 * speedMul;
        if (starCoords[i * 4 + 1] < -16) {
          starCoords[i * 4 + 1] = 16;
          starCoords[i * 4] = (Math.random() - 0.5) * 38;
        }
      }
      _dummy.position.set(starCoords[i * 4], starCoords[i * 4 + 1], starCoords[i * 4 + 2]);
      _dummy.scale.set(1, 1 + (speedMul - 1) * 0.9, 1);
      _dummy.updateMatrix();
      starInst.setMatrixAt(i, _dummy.matrix);
    }
    starInst.instanceMatrix.needsUpdate = true;

    const showStreaks = !reducedMotion && (boostActive || morphTier >= 1);
    streakInst.visible = showStreaks;
    if (showStreaks) {
      streakMat.opacity = boostActive ? 0.65 : 0.25 + morphTier * 0.12;
      for (let i = 0; i < STREAK_COUNT; i++) {
        streakCoords[i * 3 + 1] -= delta * 24 * speedMul;
        if (streakCoords[i * 3 + 1] < -12) streakCoords[i * 3 + 1] = 12;
        _dummy.position.set(streakCoords[i * 3], streakCoords[i * 3 + 1], streakCoords[i * 3 + 2]);
        _dummy.scale.set(1, 0.8 + speedMul * 0.5, 1);
        _dummy.updateMatrix();
        streakInst.setMatrixAt(i, _dummy.matrix);
      }
      streakInst.instanceMatrix.needsUpdate = true;
    }

    // Slow Passing Planets & Nebula Drift
    if (!reducedMotion) {
      planet1Group.position.y -= delta * 0.22 * speedMul;
      planet1Mesh.rotation.y += delta * 0.14;
      if (planet1Group.position.y < -15) planet1Group.position.y = 16;

      planet2Mesh.position.y -= delta * 0.34 * speedMul;
      planet2Mesh.rotation.y -= delta * 0.2;
      if (planet2Mesh.position.y < -14) planet2Mesh.position.y = 15;

      neb1.rotation.z += delta * 0.025;
      neb2.rotation.z -= delta * 0.02;
    }

    // Update Laser Beams
    for (const lb of laserPool) {
      if (lb.life > 0) {
        lb.life -= delta;
        const ratio = Math.max(0, lb.life / lb.maxLife);
        lb.mat.opacity = ratio * 0.95;
        if (lb.life <= 0) lb.mesh.visible = false;
      }
    }

    // Update Shockwaves
    for (const sw of shockPool) {
      if (sw.life > 0) {
        sw.life -= delta;
        const t = 1 - Math.max(0, sw.life / sw.maxLife);
        const s = 1 + t * 5.2;
        sw.mesh.scale.set(s, s, 1);
        sw.mat.opacity = (1 - t) * 0.85;
        if (sw.life <= 0) sw.mesh.visible = false;
      }
    }

    // Update Explosion Sparks
    let sparksDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (sparkLife[i] > 0) {
        sparksDirty = true;
        sparkLife[i] -= delta;
        sparkPos[i * 3] += sparkVel[i * 3] * delta;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * delta;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * delta;
        const s = Math.max(0, sparkLife[i] * 2.2);
        _dummy.position.set(sparkPos[i * 3], sparkPos[i * 3 + 1], sparkPos[i * 3 + 2]);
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

    // Spin active beacons & meteors
    if (!reducedMotion) {
      for (const b of beaconMeshes) {
        if (b.visible) {
          b.rotation.y += delta * 2.2;
          b.rotation.x += delta * 1.1;
        }
      }
      for (const m of meteorMeshes) {
        if (m.visible) {
          m.rotation.x += delta * 4.5;
          m.rotation.z += delta * 3.8;
        }
      }
    }

    // Camera Shake & Zoom-in on Acceleration
    camZoomBoost = THREE.MathUtils.damp(camZoomBoost, boostActive ? 1.1 : morphTier * 0.25, 4, delta);
    camShake = Math.max(0, camShake - delta * 2.6);
    const sx = reducedMotion ? 0 : (Math.random() - 0.5) * camShake * 0.35;
    const sy = reducedMotion ? 0 : (Math.random() - 0.5) * camShake * 0.35;
    camera.position.set(sx, 1.4 + sy, 9.8 - camZoomBoost);
    camera.lookAt(0, 0.9, 0);

    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };

  frameId = requestAnimationFrame(tick);

  return {
    setMorphTier: (tier) => {
      morphTier = tier;
    },
    setBoostActive: (active) => {
      boostActive = active;
    },
    setShieldActive: (active) => {
      shieldActive = active;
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
    triggerLaserStrike: (targetX, targetY, targetZ, colorHex) => {
      rocketAimX = THREE.MathUtils.clamp(targetX * 0.35, -1.2, 1.2);
      if (!reducedMotion) {
        camShake = Math.min(1.0, camShake + 0.32);
      }

      // 1. Spawn Laser Beam from rocket nose to target
      const lb = laserPool.find((l) => l.life <= 0) || laserPool[0];
      _v1.set(rocketGroup.position.x, rocketGroup.position.y + 1.5, rocketGroup.position.z);
      _v2.set(targetX, targetY, targetZ);
      const dist = _v1.distanceTo(_v2);
      lb.mesh.position.copy(_v1).lerp(_v2, 0.5);
      lb.mesh.scale.set(1, Math.max(0.2, dist), 1);
      _v2.sub(_v1).normalize();
      lb.mesh.quaternion.setFromUnitVectors(_up, _v2);
      lb.mat.color.set(colorHex);
      lb.life = lb.maxLife;
      lb.mesh.visible = true;

      // 2. Spawn Shockwave Ring
      const sw = shockPool.find((s) => s.life <= 0) || shockPool[0];
      sw.mesh.position.set(targetX, targetY, targetZ);
      sw.mesh.scale.set(1, 1, 1);
      sw.mat.color.set(colorHex);
      sw.life = sw.maxLife;
      sw.mesh.visible = true;

      // 3. Burst Explosion Sparks
      const burstCount = quality === 'low' ? 12 : 24;
      for (let i = 0; i < burstCount; i++) {
        const idx = sparkCursor % MAX_SPARKS;
        sparkCursor += 1;
        sparkPos[idx * 3] = targetX;
        sparkPos[idx * 3 + 1] = targetY;
        sparkPos[idx * 3 + 2] = targetZ;
        const theta = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.5) * Math.PI;
        const spd = 2.8 + Math.random() * 4.5;
        sparkVel[idx * 3] = Math.cos(theta) * Math.cos(phi) * spd;
        sparkVel[idx * 3 + 1] = Math.sin(phi) * spd + 0.8;
        sparkVel[idx * 3 + 2] = Math.sin(theta) * Math.cos(phi) * spd;
        sparkLife[idx] = 0.32 + Math.random() * 0.28;
        _color.set(i % 2 === 0 ? colorHex : '#FDE68A');
        sparkInst.setColorAt(idx, _color);
      }
      if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
    },
    triggerRocketHitShake: () => {
      if (!reducedMotion) {
        camShake = 1.25;
      }
    },
    syncDynamicEntities: (words, meteors) => {
      // Update 3D Beacons behind words and project screen coords
      const projected: ProjectedScreenPoint[] = [];
      for (let i = 0; i < MAX_BEACONS; i++) {
        const bm = beaconMeshes[i];
        const wItem = words[i];
        if (!wItem) {
          bm.visible = false;
          continue;
        }
        bm.visible = true;
        bm.position.set(wItem.worldX, wItem.worldY + 0.42, wItem.worldZ);
        const bMat = bm.material as THREE.MeshStandardMaterial;
        const col = wItem.isPowerUp
          ? '#F59E0B'
          : wItem.isDanger
          ? '#EF4444'
          : wItem.isLocked
          ? '#22D3EE'
          : '#38BDF8';
        bMat.color.set(col);
        bMat.emissive.set(col);
        bMat.emissiveIntensity = wItem.isLocked || wItem.isPowerUp ? 1.3 : 0.7;

        _proj.set(wItem.worldX, wItem.worldY, wItem.worldZ).project(camera);
        projected.push({
          id: wItem.id,
          screenX: (_proj.x * 0.5 + 0.5) * viewWidth,
          screenY: (-_proj.y * 0.5 + 0.5) * viewHeight,
          visible: _proj.z < 1,
        });
      }

      // Update 3D Fiery Meteors
      for (let i = 0; i < MAX_METEORS; i++) {
        const mm = meteorMeshes[i];
        const met = meteors[i];
        if (!met) {
          mm.visible = false;
          continue;
        }
        mm.visible = true;
        const rx = rocketGroup.position.x;
        const ry = rocketGroup.position.y + 0.2;
        mm.position.set(
          THREE.MathUtils.lerp(met.worldX, rx, met.progress),
          THREE.MathUtils.lerp(met.worldY, ry, met.progress),
          THREE.MathUtils.lerp(met.worldZ, 0, met.progress)
        );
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
