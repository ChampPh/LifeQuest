import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SafeImage } from './SafeImage';
import { STITCH_IMAGES } from '../data/assets';
import { TOWN_ZONES, WORLD_PROPS } from '../data/curriculum';
import { animateCharacterRig, buildStylizedCharacter, type CharacterRig } from '../three/characterBuilder';
import {
  buildBoulevardRoad,
  buildButterflyGroup,
  buildSongbirdFlock,
  buildTownShuttle,
} from '../three/livingEcosystem';
import { createProceduralPbrLibrary } from '../three/proceduralTextures';
import { createContactShadowTexture, detectSoftwareWebGL, isWebGLAvailable } from '../three/webglUtils';
import type {
  AvatarPoseId,
  CharacterAppearance,
  GraphicsQualityId,
  NpcId,
  WorldAtmosphereSettings,
  WorldPropDefinition,
} from '../types/game';

export interface PlayerWorldState {
  x: number;
  z: number;
  zoneName: string;
  zoneNameTh: string;
  nearestNpc: NpcId | null;
  nearestProp: WorldPropDefinition | null;
  nearLaunchPad: boolean;
  nearVoicePad: boolean;
  nearZombieGate: boolean;
  statusAction: 'idle' | 'walk' | 'run' | 'jump';
  effectiveDayPhase: 'morning' | 'sunset' | 'night';
  activeQualityTier: 'high' | 'medium' | 'low';
  currentFps: number;
}

export interface WorldControlsApi {
  setVirtualInput: (dx: number, dz: number) => void;
  setSprint: (sprinting: boolean) => void;
  triggerJump: () => void;
  teleportTo: (x: number, z: number) => void;
  resetCameraYaw?: () => void;
}

interface LinguaTownCanvasProps {
  appearance: CharacterAppearance;
  reducedMotion: boolean;
  atmosphere: WorldAtmosphereSettings;
  graphicsQuality?: GraphicsQualityId;
  discoveredProps: string[];
  paused?: boolean;
  onWorldUpdate: (state: PlayerWorldState) => void;
  onInteractNpc: (npcId: NpcId) => void;
  onInspectProp: (prop: WorldPropDefinition) => void;
  onLaunchRocket?: () => void;
  onLaunchVoiceRocket?: () => void;
  onLaunchZombieDefense?: () => void;
  controlsApiRef: React.MutableRefObject<WorldControlsApi | null>;
}

const NPC_STATIONS: {
  id: NpcId;
  x: number;
  z: number;
  rotY: number;
  pose: AvatarPoseId;
  appearance: CharacterAppearance;
}[] = [
  {
    id: 'emma',
    x: -9.5,
    z: -7.2,
    rotY: 0.65,
    pose: 'wave',
    appearance: {
      genderIdentity: 'female',
      pronouns: 'she',
      hairStyle: 'ponytail',
      hairColor: '#8A5438',
      hairLength: 75,
      bodyType: 'balanced',
      height: 105,
      faceExpression: 'cheerful',
      eyeStyle: 'sparkle',
      eyeColor: '#2E6F40',
      eyebrowStyle: 'curved',
      mouthStyle: 'smile',
      cheekStyle: 'blush',
      eyelashes: true,
      skinTone: '#F9D8C0',
      outfitStyle: 'academy',
      outfitColor: '#65BEA2',
      shoeStyle: 'loafers',
      accessory: 'glasses',
      pose: 'wave',
    },
  },
  {
    id: 'leo',
    x: 9.2,
    z: -6.5,
    rotY: -0.65,
    pose: 'idle',
    appearance: {
      genderIdentity: 'male',
      pronouns: 'he',
      hairStyle: 'wavy',
      hairColor: '#263448',
      hairLength: 45,
      bodyType: 'athletic',
      height: 106,
      faceExpression: 'smile',
      eyeStyle: 'almond',
      eyeColor: '#4A2C1D',
      eyebrowStyle: 'bold',
      mouthStyle: 'grin',
      cheekStyle: 'none',
      eyelashes: false,
      skinTone: '#DF9F70',
      outfitStyle: 'chef',
      outfitColor: '#7666B3',
      shoeStyle: 'sneakers',
      accessory: 'cap',
      pose: 'idle',
    },
  },
  {
    id: 'maya',
    x: 10.2,
    z: 11.2,
    rotY: -2.4,
    pose: 'cheer',
    appearance: {
      genderIdentity: 'lgbtq',
      pronouns: 'they',
      hairStyle: 'twintails',
      hairColor: '#263448',
      hairLength: 70,
      bodyType: 'balanced',
      height: 100,
      faceExpression: 'cheerful',
      eyeStyle: 'sparkle',
      eyeColor: '#6A4C93',
      eyebrowStyle: 'curved',
      mouthStyle: 'cat',
      cheekStyle: 'freckles',
      eyelashes: true,
      skinTone: '#F2C19B',
      outfitStyle: 'adventurer',
      outfitColor: '#F8C96B',
      shoeStyle: 'boots',
      accessory: 'backpack',
      pose: 'cheer',
    },
  },
  {
    id: 'may',
    x: -8.8,
    z: 13.8,
    rotY: 2.4,
    pose: 'wave',
    appearance: {
      genderIdentity: 'female',
      pronouns: 'she',
      hairStyle: 'bob',
      hairColor: '#633B27',
      hairLength: 60,
      bodyType: 'balanced',
      height: 101,
      faceExpression: 'cheerful',
      eyeStyle: 'crescent',
      eyeColor: '#1E2A3A',
      eyebrowStyle: 'soft',
      mouthStyle: 'grin',
      cheekStyle: 'blush',
      eyelashes: true,
      skinTone: '#F2C19B',
      outfitStyle: 'chef',
      outfitColor: '#F09B9D',
      shoeStyle: 'sandals',
      accessory: 'satchel',
      pose: 'wave',
    },
  },
  {
    id: 'arthur',
    x: 0,
    z: -16.8,
    rotY: 0,
    pose: 'salute',
    appearance: {
      genderIdentity: 'male',
      pronouns: 'he',
      hairStyle: 'short-fade',
      hairColor: '#515F75',
      hairLength: 40,
      bodyType: 'tall',
      height: 110,
      faceExpression: 'cool',
      eyeStyle: 'almond',
      eyeColor: '#2D6BA4',
      eyebrowStyle: 'bold',
      mouthStyle: 'smirk',
      cheekStyle: 'none',
      eyelashes: false,
      skinTone: '#F9D8C0',
      outfitStyle: 'stationmaster',
      outfitColor: '#263448',
      shoeStyle: 'boots',
      accessory: 'cap',
      pose: 'salute',
    },
  },
  {
    id: 'alice',
    x: -16.8,
    z: 2.5,
    rotY: 1.57,
    pose: 'wave',
    appearance: {
      genderIdentity: 'female',
      pronouns: 'she',
      hairStyle: 'ponytail',
      hairColor: '#263448',
      hairLength: 72,
      bodyType: 'balanced',
      height: 104,
      faceExpression: 'smile',
      eyeStyle: 'round',
      eyeColor: '#4A2C1D',
      eyebrowStyle: 'soft',
      mouthStyle: 'smile',
      cheekStyle: 'blush',
      eyelashes: true,
      skinTone: '#F9D8C0',
      outfitStyle: 'doctor',
      outfitColor: '#FFFFFF',
      shoeStyle: 'loafers',
      accessory: 'glasses',
      pose: 'wave',
    },
  },
  {
    id: 'mayor',
    x: 0,
    z: -2.4,
    rotY: 0,
    pose: 'cheer',
    appearance: {
      genderIdentity: 'lgbtq',
      pronouns: 'they',
      hairStyle: 'wolf-cut',
      hairColor: '#8392A9',
      hairLength: 45,
      bodyType: 'balanced',
      height: 108,
      faceExpression: 'cheerful',
      eyeStyle: 'wink',
      eyeColor: '#2D6BA4',
      eyebrowStyle: 'arch',
      mouthStyle: 'grin',
      cheekStyle: 'blush',
      eyelashes: true,
      skinTone: '#DF9F70',
      outfitStyle: 'pride-hoodie',
      outfitColor: '#7666B3',
      shoeStyle: 'loafers',
      accessory: 'beret',
      pose: 'cheer',
    },
  },
];

// Module-scope reusable helpers (zero GC inside render tick)
const _skyTarget = new THREE.Color();
const _hemiSkyTarget = new THREE.Color();
const _hemiGroundTarget = new THREE.Color();
const _sunTarget = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function resolveNearestZone(x: number, z: number) {
  let best = TOWN_ZONES[0];
  let bestDist = Infinity;
  for (const zone of TOWN_ZONES) {
    const d = Math.hypot(x - zone.x, z - zone.z);
    if (d < bestDist) {
      bestDist = d;
      best = zone;
    }
  }
  return best;
}

export const SPACE_LAUNCH_PAD_POS = { x: 13.2, z: -18.8 };
export const VOICE_LAUNCH_PAD_POS = { x: -14.2, z: -18.5 };
export const ZOMBIE_GATE_POS = { x: 0, z: 22.0 };

export function LinguaTownCanvas({
  appearance,
  reducedMotion,
  atmosphere,
  graphicsQuality = 'auto',
  discoveredProps,
  paused = false,
  onWorldUpdate,
  onInteractNpc,
  onInspectProp,
  onLaunchRocket,
  onLaunchVoiceRocket,
  onLaunchZombieDefense,
  controlsApiRef,
}: LinguaTownCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());

  const appearanceRef = useRef(appearance);
  const reducedMotionRef = useRef(reducedMotion);
  const atmosphereRef = useRef(atmosphere);
  const graphicsQualityRef = useRef<GraphicsQualityId>(graphicsQuality);
  const discoveredPropsRef = useRef<Set<string>>(new Set(discoveredProps));
  const pausedRef = useRef(paused);
  const onWorldUpdateRef = useRef(onWorldUpdate);
  const onInteractNpcRef = useRef(onInteractNpc);
  const onInspectPropRef = useRef(onInspectProp);
  const onLaunchRocketRef = useRef(onLaunchRocket);
  const onLaunchVoiceRocketRef = useRef(onLaunchVoiceRocket);
  const onLaunchZombieDefenseRef = useRef(onLaunchZombieDefense);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const playerRigRef = useRef<CharacterRig | null>(null);

  useEffect(() => {
    appearanceRef.current = appearance;
    if (sceneRef.current && playerRigRef.current) {
      const prevPos = playerRigRef.current.root.position.clone();
      const prevRot = playerRigRef.current.root.rotation.y;
      sceneRef.current.remove(playerRigRef.current.root);
      playerRigRef.current.dispose();
      const nextRig = buildStylizedCharacter(appearance);
      nextRig.root.position.copy(prevPos);
      nextRig.root.rotation.y = prevRot;
      sceneRef.current.add(nextRig.root);
      playerRigRef.current = nextRig;
    }
  }, [appearance]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    atmosphereRef.current = atmosphere;
  }, [atmosphere]);

  useEffect(() => {
    graphicsQualityRef.current = graphicsQuality;
  }, [graphicsQuality]);

  useEffect(() => {
    discoveredPropsRef.current = new Set(discoveredProps);
  }, [discoveredProps]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    onWorldUpdateRef.current = onWorldUpdate;
    onInteractNpcRef.current = onInteractNpc;
    onInspectPropRef.current = onInspectProp;
    onLaunchRocketRef.current = onLaunchRocket;
    onLaunchVoiceRocketRef.current = onLaunchVoiceRocket;
    onLaunchZombieDefenseRef.current = onLaunchZombieDefense;
  }, [onWorldUpdate, onInteractNpc, onInspectProp, onLaunchRocket, onLaunchVoiceRocket, onLaunchZombieDefense]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || webglFailed) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const skyColor = new THREE.Color('#7EC8FF');
    scene.background = skyColor;
    const fog = new THREE.Fog('#A8DCFF', 68, 155);
    scene.fog = fog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.32;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 150);
    camera.position.set(0, 6.4, 12.2);

    const hemi = new THREE.HemisphereLight('#8FD3FF', '#58B372', 0.68);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF6E0', 1.85);
    sun.position.set(18, 26, 16);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 75;
    sun.shadow.camera.left = -32;
    sun.shadow.camera.right = 32;
    sun.shadow.camera.top = 32;
    sun.shadow.camera.bottom = -32;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight('#A8DCFF', 0.38);
    rimLight.position.set(-16, 14, -18);
    scene.add(rimLight);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Procedural PBR texture library (albedo SRGB + bump + water normal)
    const pbrLib = createProceduralPbrLibrary(renderer.capabilities.getMaxAnisotropy());
    disposables.push(pbrLib);

    // Optional Bloom Post-Processing Pipeline (Hardware WebGL High Tier, HDR threshold > sunlit surfaces)
    const composer = !isSoftwareGl ? new EffectComposer(renderer) : null;
    const renderPass = composer ? new RenderPass(scene, camera) : null;
    const bloomPass = composer
      ? new UnrealBloomPass(new THREE.Vector2(w, h), 0.14, 0.2, 1.48)
      : null;
    const outputPass = composer ? new OutputPass() : null;
    if (composer && renderPass && bloomPass && outputPass) {
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
    }

    // Soft Floating Cartoon Clouds
    const cloudGroup = new THREE.Group();
    const cloudMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#EAF6FF',
        emissiveIntensity: 0.25,
        roughness: 0.95,
      })
    );
    const cloudPuffGeo = track(new THREE.SphereGeometry(1, 10, 8));
    const cloudSeeds: [number, number, number, number][] = [
      [-18, 16.5, -14, 1.35],
      [14, 18.0, -22, 1.5],
      [-24, 17.2, 12, 1.25],
      [22, 16.8, 8, 1.4],
      [0, 19.2, -30, 1.7],
      [2, 17.5, 24, 1.3],
    ];
    cloudSeeds.forEach(([cx, cy, cz, cs]) => {
      const c = new THREE.Group();
      c.position.set(cx, cy, cz);
      const p1 = new THREE.Mesh(cloudPuffGeo, cloudMat);
      p1.scale.set(1.9 * cs, 1.05 * cs, 1.2 * cs);
      const p2 = new THREE.Mesh(cloudPuffGeo, cloudMat);
      p2.position.set(-1.3 * cs, -0.15 * cs, 0.2 * cs);
      p2.scale.set(1.25 * cs, 0.85 * cs, 1.0 * cs);
      const p3 = new THREE.Mesh(cloudPuffGeo, cloudMat);
      p3.position.set(1.3 * cs, -0.1 * cs, -0.1 * cs);
      p3.scale.set(1.35 * cs, 0.9 * cs, 1.05 * cs);
      c.add(p1, p2, p3);
      cloudGroup.add(c);
    });
    scene.add(cloudGroup);

    // --- Ground & Plaza (PBR Textured Grass + Cobblestone) ---
    const grassGeo = track(new THREE.CircleGeometry(88, 56));
    const grassMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: pbrLib.grassMap,
        bumpMap: pbrLib.grassBump,
        bumpScale: 0.05,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    scene.add(grass);

    const plazaGeo = track(new THREE.CylinderGeometry(8.2, 8.4, 0.06, 40));
    const plazaMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: pbrLib.cobbleMap,
        bumpMap: pbrLib.cobbleBump,
        bumpScale: 0.04,
        roughness: 0.82,
        metalness: 0.03,
      })
    );
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);

    const plazaRingGeo = track(new THREE.RingGeometry(7.7, 8.2, 48));
    const plazaRingMat = track(
      new THREE.MeshStandardMaterial({
        color: '#D7B992',
        roughness: 0.88,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const plazaRing = new THREE.Mesh(plazaRingGeo, plazaRingMat);
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.y = 0.045;
    scene.add(plazaRing);

    // Footpaths connecting Welcome Plaza to all 6 outer districts
    const pathMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: pbrLib.cobbleMap,
        bumpMap: pbrLib.cobbleBump,
        bumpScale: 0.03,
        roughness: 0.84,
      })
    );
    const connectPathTo = (tx: number, tz: number) => {
      const len = Math.max(2, Math.hypot(tx, tz) - 6.5);
      const angle = Math.atan2(tx, tz);
      const pGeo = track(new THREE.BoxGeometry(2.3, 0.04, len));
      const p = new THREE.Mesh(pGeo, pathMat);
      p.position.set(tx * 0.48, 0.025, tz * 0.48);
      p.rotation.y = angle;
      p.receiveShadow = true;
      scene.add(p);
    };
    connectPathTo(-12.5, -10.5); // Academy
    connectPathTo(0, -21.5); // Station
    connectPathTo(12.5, -10.0); // Cafe
    connectPathTo(-21.5, 2.5); // Clinic
    connectPathTo(-11.5, 17.5); // Market
    connectPathTo(13.5, 14.5); // Park

    // East Riverside Path (from Plaza East across the bridge to Blossom Meadow)
    const eastPathGeo = track(new THREE.BoxGeometry(13.5, 0.04, 2.0));
    const eastPath = new THREE.Mesh(eastPathGeo, pathMat);
    eastPath.position.set(14.5, 0.025, 0.5);
    eastPath.receiveShadow = true;
    scene.add(eastPath);

    // --- Winding Sparkling 3D River & Sandy Banks ---
    const riverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(23.0, 0, -24.0),
      new THREE.Vector3(20.6, 0, -11.5),
      new THREE.Vector3(15.5, 0, 0.5),
      new THREE.Vector3(20.6, 0, 11.2),
      new THREE.Vector3(16.5, 0, 19.2),
      new THREE.Vector3(12.2, 0, 26.5),
    ]);

    const buildRibbonGeometry = (curve: THREE.CatmullRomCurve3, halfWidth: number, yPos: number, segs: number) => {
      const pts = curve.getSpacedPoints(segs);
      const positions = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const indices: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(segs, i + 1)];
        let tx = next.x - prev.x;
        let tz = next.z - prev.z;
        const tLen = Math.hypot(tx, tz) || 1;
        tx /= tLen;
        tz /= tLen;
        // Perpendicular in XZ plane
        const nx = -tz;
        const nz = tx;

        const vIdx = i * 6;
        positions[vIdx] = p.x + nx * halfWidth;
        positions[vIdx + 1] = yPos;
        positions[vIdx + 2] = p.z + nz * halfWidth;

        positions[vIdx + 3] = p.x - nx * halfWidth;
        positions[vIdx + 4] = yPos;
        positions[vIdx + 5] = p.z - nz * halfWidth;

        const uIdx = i * 4;
        uvs[uIdx] = 0;
        uvs[uIdx + 1] = i / segs;
        uvs[uIdx + 2] = 1;
        uvs[uIdx + 3] = i / segs;

        if (i < segs) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, c, b, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return track(geo);
    };

    const bankGeo = buildRibbonGeometry(riverCurve, 2.35, 0.014, 56);
    const bankMat = track(
      new THREE.MeshStandardMaterial({
        color: '#EBD9B8',
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const riverBank = new THREE.Mesh(bankGeo, bankMat);
    riverBank.receiveShadow = true;
    scene.add(riverBank);

    const streamGeo = buildRibbonGeometry(riverCurve, 1.75, 0.032, 56);
    const streamMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#57C4F5',
        emissive: '#2B8FD9',
        emissiveIntensity: 0.16,
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        normalMap: pbrLib.waterNormalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const riverStream = new THREE.Mesh(streamGeo, streamMat);
    riverStream.receiveShadow = true;
    scene.add(riverStream);

    // Subtle center water highlights along the curve
    const highlightGeo = buildRibbonGeometry(riverCurve, 0.38, 0.038, 56);
    const highlightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#B8ECFF',
        emissive: '#9EDDFF',
        emissiveIntensity: 0.35,
        roughness: 0.1,
        transparent: true,
        opacity: 0.52,
      })
    );
    const riverHighlight = new THREE.Mesh(highlightGeo, highlightMat);
    scene.add(riverHighlight);

    // --- Two Wooden Arch Bridges across the River ---
    const bridgeWoodMat = track(
      new THREE.MeshStandardMaterial({
        color: '#D8B498',
        map: pbrLib.woodMap,
        bumpMap: pbrLib.woodBump,
        bumpScale: 0.04,
        roughness: 0.76,
      })
    );
    const bridgeRailMat = track(new THREE.MeshStandardMaterial({ color: '#8A5632', roughness: 0.72 }));
    const buildArchBridge = (bx: number, bz: number, rotY: number) => {
      const bGrp = new THREE.Group();
      bGrp.position.set(bx, 0, bz);
      bGrp.rotation.y = rotY;
      const plankGeo = track(new THREE.BoxGeometry(0.46, 0.14, 2.35));
      for (let i = -5; i <= 5; i++) {
        const t = i / 5;
        const archY = 0.26 * (1 - t * t) + 0.08;
        const plank = new THREE.Mesh(plankGeo, bridgeWoodMat);
        plank.position.set(i * 0.45, archY, 0);
        plank.rotation.z = -t * 0.14;
        plank.castShadow = !isSoftwareGl;
        plank.receiveShadow = true;
        bGrp.add(plank);
      }
      const postGeo = track(new THREE.CylinderGeometry(0.07, 0.08, 0.85, 8));
      const railGeo = track(new THREE.BoxGeometry(4.8, 0.09, 0.09));
      for (const sideZ of [-1.08, 1.08]) {
        for (const postX of [-2.1, 0, 2.1]) {
          const t = postX / 2.25;
          const post = new THREE.Mesh(postGeo, bridgeRailMat);
          post.position.set(postX, 0.45 + 0.24 * (1 - t * t), sideZ);
          post.castShadow = !isSoftwareGl;
          bGrp.add(post);
        }
        const rail = new THREE.Mesh(railGeo, bridgeRailMat);
        rail.position.set(0, 0.94, sideZ);
        rail.castShadow = !isSoftwareGl;
        bGrp.add(rail);
      }
      scene.add(bGrp);
    };
    buildArchBridge(15.5, 0.5, 0.12); // Main East Riverside Bridge
    buildArchBridge(16.4, 19.2, 0.36); // South Park Scenic Bridge

    // --- Center Plaza Fountain ---
    const fountainGroup = new THREE.Group();
    const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#E8F2FF', roughness: 0.6 }));
    const waterMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#5CC3F2',
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        normalMap: pbrLib.waterNormalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
      })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.25, metalness: 0.75 })
    );

    const basin = new THREE.Mesh(track(new THREE.CylinderGeometry(1.7, 1.9, 0.55, 24)), stoneMat);
    basin.position.y = 0.275;
    basin.castShadow = true;
    basin.receiveShadow = true;
    const water = new THREE.Mesh(track(new THREE.CylinderGeometry(1.5, 1.5, 0.1, 24)), waterMat);
    water.position.y = 0.52;
    const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.45, 1.3, 16)), stoneMat);
    spire.position.y = 0.9;
    spire.castShadow = true;
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 14, 14)), goldMat);
    finial.position.y = 1.65;
    fountainGroup.add(basin, water, spire, finial);
    scene.add(fountainGroup);

    // Shared illuminated window material (lights up warmly at dusk & night)
    const winMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFF2C6',
        emissive: '#F8C96B',
        emissiveIntensity: 0.3,
        roughness: 0.2,
      })
    );

    const buildBuilding = (opts: {
      x: number;
      z: number;
      rotY: number;
      w: number;
      h: number;
      d: number;
      wallColor: string;
      roofColor: string;
      trimColor: string;
      hasAwning?: boolean;
      variant?: 'pitched' | 'station' | 'clinic' | 'market';
    }) => {
      const grp = new THREE.Group();
      grp.position.set(opts.x, 0, opts.z);
      grp.rotation.y = opts.rotY;

      const wallMat = track(new THREE.MeshStandardMaterial({ color: opts.wallColor, roughness: 0.78 }));
      const roofMat = track(
        new THREE.MeshStandardMaterial({
          color: opts.roofColor,
          bumpMap: pbrLib.roofTileBump,
          bumpScale: 0.04,
          roughness: 0.65,
        })
      );
      const trimMat = track(new THREE.MeshStandardMaterial({ color: opts.trimColor, roughness: 0.5 }));
      const doorMat = track(new THREE.MeshStandardMaterial({ color: '#7A5438', roughness: 0.7 }));

      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w + 0.6, 0.25, opts.d + 0.6)),
        stoneMat
      );
      plinth.position.y = 0.125;
      plinth.receiveShadow = true;
      grp.add(plinth);

      const walls = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w, opts.h, opts.d)),
        wallMat
      );
      walls.position.y = 0.25 + opts.h / 2;
      walls.castShadow = true;
      walls.receiveShadow = true;
      grp.add(walls);

      if (opts.variant === 'station') {
        const flatRoof = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w + 0.6, 0.45, opts.d + 0.6)),
          roofMat
        );
        flatRoof.position.y = 0.25 + opts.h + 0.2;
        flatRoof.castShadow = true;
        const clockTower = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.7, 2.0, 1.4)),
          wallMat
        );
        clockTower.position.set(0, 0.25 + opts.h + 1.15, 0);
        clockTower.castShadow = true;
        const clockFace = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 18)),
          winMat
        );
        clockFace.rotation.x = Math.PI / 2;
        clockFace.position.set(0, 0.25 + opts.h + 1.25, 0.72);
        const towerCap = new THREE.Mesh(track(new THREE.ConeGeometry(1.3, 1.2, 4)), roofMat);
        towerCap.rotation.y = Math.PI / 4;
        towerCap.position.set(0, 0.25 + opts.h + 2.75, 0);
        grp.add(flatRoof, clockTower, clockFace, towerCap);
      } else if (opts.variant === 'clinic') {
        const cap = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w + 0.4, 0.4, opts.d + 0.4)),
          roofMat
        );
        cap.position.y = 0.25 + opts.h + 0.2;
        const crossMat = track(
          new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.4 })
        );
        const crossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 1.1, 0.18)), crossMat);
        crossV.position.set(0, opts.h - 0.15, opts.d / 2 + 0.15);
        const crossH = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.35, 0.18)), crossMat);
        crossH.position.set(0, opts.h - 0.15, opts.d / 2 + 0.15);
        grp.add(cap, crossV, crossH);
      } else if (opts.variant === 'market') {
        const canopy = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w + 0.9, 0.35, opts.d + 1.2)),
          roofMat
        );
        canopy.position.set(0, 0.25 + opts.h + 0.15, 0.3);
        canopy.rotation.x = 0.12;
        canopy.castShadow = true;
        grp.add(canopy);
      } else {
        const roof = new THREE.Mesh(
          track(new THREE.ConeGeometry(Math.max(opts.w, opts.d) * 0.78, 2.2, 4)),
          roofMat
        );
        roof.position.y = 0.25 + opts.h + 1.1;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        grp.add(roof);
      }

      const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.85, 0.15)), doorMat);
      door.position.set(0, 1.18, opts.d / 2 + 0.05);
      grp.add(door);

      [-opts.w * 0.3, opts.w * 0.3].forEach((wx) => {
        const win = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.95, 0.15)), winMat);
        win.position.set(wx, 1.85, opts.d / 2 + 0.05);
        grp.add(win);
      });

      const sign = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.55, 0.2)), trimMat);
      sign.position.set(0, opts.h - 0.35, opts.d / 2 + 0.12);
      grp.add(sign);

      if (opts.hasAwning) {
        const awning = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w * 0.78, 0.18, 1.25)),
          trimMat
        );
        awning.position.set(0, 2.35, opts.d / 2 + 0.55);
        awning.rotation.x = 0.22;
        awning.castShadow = true;
        grp.add(awning);
      }

      scene.add(grp);
    };

    // Original 3 Landmarks (moved slightly outward to accommodate wider plazas)
    buildBuilding({
      x: -13.5,
      z: -11.2,
      rotY: 0.62,
      w: 5.4,
      h: 3.8,
      d: 4.4,
      wallColor: '#FFFFFF',
      roofColor: '#5799D2',
      trimColor: '#F8C96B',
    });

    buildBuilding({
      x: 13.5,
      z: -10.8,
      rotY: -0.62,
      w: 4.8,
      h: 3.3,
      d: 4.0,
      wallColor: '#FFF9F0',
      roofColor: '#F09B9D',
      trimColor: '#65BEA2',
      hasAwning: true,
    });

    buildBuilding({
      x: 14.2,
      z: 15.0,
      rotY: -2.4,
      w: 3.8,
      h: 2.9,
      d: 3.8,
      wallColor: '#FFEFD6',
      roofColor: '#65BEA2',
      trimColor: '#7666B3',
    });

    // 3 New District Landmarks
    // 4. Lingua Station (North)
    buildBuilding({
      x: 0,
      z: -23.0,
      rotY: 0,
      w: 8.2,
      h: 3.8,
      d: 4.6,
      wallColor: '#FFF4E0',
      roofColor: '#263448',
      trimColor: '#F8C96B',
      variant: 'station',
      hasAwning: true,
    });

    // 5. Care Clinic (West)
    buildBuilding({
      x: -23.2,
      z: 2.5,
      rotY: 1.57,
      w: 6.2,
      h: 3.9,
      d: 4.4,
      wallColor: '#FFFFFF',
      roofColor: '#5799D2',
      trimColor: '#65BEA2',
      variant: 'clinic',
    });

    // 6. Fresh Market (South-West)
    buildBuilding({
      x: -12.6,
      z: 19.2,
      rotY: 2.42,
      w: 6.4,
      h: 3.1,
      d: 4.2,
      wallColor: '#FFEFD6',
      roofColor: '#F09B9D',
      trimColor: '#F8C96B',
      variant: 'market',
      hasAwning: true,
    });

    // Street Lamps along footpaths (glow warmly at sunset/night)
    const lampMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFF6D8',
        emissive: '#F8C96B',
        emissiveIntensity: 0.25,
        roughness: 0.2,
      })
    );
    const poleMat = track(new THREE.MeshStandardMaterial({ color: '#263448', roughness: 0.55, metalness: 0.4 }));
    const lampCoords: [number, number][] = [
      [-6.5, -5.0],
      [6.5, -5.0],
      [6.8, 6.8],
      [-5.5, 9.2],
      [0, -12.2],
      [-12.2, 1.2],
    ];
    lampCoords.forEach(([lx, lz]) => {
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 2.7, 8)), poleMat);
      pole.position.set(lx, 1.35, lz);
      pole.castShadow = true;
      const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 10)), lampMat);
      bulb.position.set(lx, 2.8, lz);
      scene.add(pole, bulb);
    });

    // --- InstancedMesh Stylized Trees around Expanded Perimeter ---
    const treePositions: [number, number, number][] = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = 30.5 + (i % 4) * 3.2;
      treePositions.push([Math.cos(a) * r, 0, Math.sin(a) * r]);
    }
    treePositions.push(
      [18.2, 0, 9.2],
      [8.5, 0, 17.8],
      [17.5, 0, 17.5],
      [-17.8, 0, 14.5],
      [-18.5, 0, -9.2],
      [17.8, 0, -15.0]
    );

    const trunkGeo = track(new THREE.CylinderGeometry(0.22, 0.3, 1.5, 8));
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#8A5A3C', roughness: 0.9 }));
    const canopyGeo = track(new THREE.SphereGeometry(1.15, 12, 10));
    const canopyMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 }));

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
    trunks.castShadow = !isSoftwareGl;
    canopies.castShadow = !isSoftwareGl;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const treeGreens = ['#65BEA2', '#52B788', '#74C69D', '#80C997'];
    treePositions.forEach(([tx, , tz], idx) => {
      const s = 0.85 + (idx % 5) * 0.08;
      dummy.position.set(tx, 0.75 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 2.0 * s, tz);
      dummy.scale.set(s, s * 1.08, s);
      dummy.updateMatrix();
      canopies.setMatrixAt(idx, dummy.matrix);

      tint.set(treeGreens[idx % treeGreens.length]);
      canopies.setColorAt(idx, tint);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    scene.add(trunks, canopies);

    // --- InstancedMesh Colorful Flower Beds & Meadow Clusters ---
    const flowerCoords: [number, number][] = [];
    // Plaza outer ring flower accents
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + 0.12;
      if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0) continue; // keep east bridge path clear
      flowerCoords.push([Math.cos(a) * 8.9, Math.sin(a) * 8.9]);
    }
    // Sunny Park, Care Clinic, and Riverside Blossom Meadow clusters
    const clusterCenters: [number, number, number][] = [
      [20.2, 1.2, 24], // East Riverside Blossom Meadow
      [19.5, -2.2, 14],
      [12.4, 11.8, 16], // Sunny Park flower lawn
      [15.8, 12.6, 14],
      [-18.2, 6.4, 12], // Care Clinic garden
      [-15.6, -7.2, 12], // Word Academy courtyard
      [-6.8, -16.5, 10], // Station approach
      [-7.2, 13.8, 10], // Fresh Market floral border
    ];
    clusterCenters.forEach(([cx, cz, count], cIdx) => {
      for (let i = 0; i < count; i++) {
        const ang = i * 2.39996 + cIdx;
        const rad = 0.6 + Math.sqrt(i + 1) * 0.52;
        flowerCoords.push([cx + Math.cos(ang) * rad, cz + Math.sin(ang) * rad]);
      }
    });

    const leafGeo = track(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 7));
    const leafMat = track(new THREE.MeshStandardMaterial({ color: '#4EA874', roughness: 0.85 }));
    const petalGeo = track(new THREE.DodecahedronGeometry(0.16, 0));
    const petalMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6 }));

    const flowerLeaves = new THREE.InstancedMesh(leafGeo, leafMat, flowerCoords.length);
    const flowerPetals = new THREE.InstancedMesh(petalGeo, petalMat, flowerCoords.length);
    const flowerPalette = ['#F09B9D', '#F8C96B', '#BA9CE8', '#FF85A1', '#7FD8BE', '#FFFFFF'];

    flowerCoords.forEach(([fx, fz], idx) => {
      const sc = 0.82 + (idx % 4) * 0.14;
      dummy.position.set(fx, 0.04, fz);
      dummy.rotation.set(0, idx * 0.8, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      flowerLeaves.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(fx, 0.2 * sc, fz);
      dummy.rotation.set(0.12, idx * 1.1, 0);
      dummy.scale.set(sc, sc * 0.85, sc);
      dummy.updateMatrix();
      flowerPetals.setMatrixAt(idx, dummy.matrix);

      tint.set(flowerPalette[idx % flowerPalette.length]);
      flowerPetals.setColorAt(idx, tint);
    });
    flowerLeaves.instanceMatrix.needsUpdate = true;
    flowerPetals.instanceMatrix.needsUpdate = true;
    if (flowerPetals.instanceColor) flowerPetals.instanceColor.needsUpdate = true;
    flowerLeaves.computeBoundingSphere();
    flowerPetals.computeBoundingSphere();
    scene.add(flowerLeaves, flowerPetals);

    // --- Interactive 3D Vocabulary Props (14 click/proximity targets) ---
    const propHitTargets: THREE.Object3D[] = [];
    const propVisuals: {
      def: WorldPropDefinition;
      beacon: THREE.Mesh;
      beaconMat: THREE.MeshStandardMaterial;
    }[] = [];

    const propWoodMat = track(new THREE.MeshStandardMaterial({ color: '#A36B43', roughness: 0.8 }));
    const propBlueMat = track(new THREE.MeshStandardMaterial({ color: '#5799D2', roughness: 0.55 }));
    const propCoralMat = track(new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.6 }));
    const propMintMat = track(new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.55 }));
    const propWhiteMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.5 }));
    const proxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const proxyGeo = track(new THREE.BoxGeometry(1.4, 2.0, 1.4));
    const beaconGeo = track(new THREE.OctahedronGeometry(0.18, 0));

    WORLD_PROPS.forEach((prop) => {
      const pGrp = new THREE.Group();
      pGrp.position.set(prop.x, 0, prop.z);

      // Composite 3-part prop geometry grounded at y=0
      const basePedestal = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.45, 0.52, 0.14, 12)),
        stoneMat
      );
      basePedestal.position.y = 0.07;
      basePedestal.receiveShadow = true;
      pGrp.add(basePedestal);

      if (prop.kind === 'mailbox' || prop.kind === 'ticket-kiosk' || prop.kind === 'clock-post') {
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 1.15, 0.42)), propBlueMat);
        post.position.y = 0.68;
        post.castShadow = true;
        const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.16, 0.5)), goldMat);
        cap.position.y = 1.3;
        pGrp.add(post, cap);
      } else if (prop.kind === 'fruit-crate' || prop.kind === 'coffee-cart' || prop.kind === 'scale-stall') {
        const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.65, 0.65)), propWoodMat);
        crate.position.y = 0.46;
        crate.castShadow = true;
        const itemA = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 10, 10)), goldMat);
        itemA.position.set(-0.18, 0.88, 0.05);
        const itemB = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 10, 10)), propCoralMat);
        itemB.position.set(0.18, 0.88, -0.05);
        pGrp.add(crate, itemA, itemB);
      } else if (prop.kind === 'first-aid' || prop.kind === 'ambulance-cone') {
        const box = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.62, 0.46)), propWhiteMat);
        box.position.y = 0.45;
        box.castShadow = true;
        const plusV = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.36, 0.5)), propCoralMat);
        plusV.position.y = 0.48;
        const plusH = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.12, 0.5)), propCoralMat);
        plusH.position.y = 0.48;
        pGrp.add(box, plusV, plusH);
      } else if (prop.kind === 'flower-bed') {
        const planter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 0.44, 0.38, 12)), propWoodMat);
        planter.position.y = 0.32;
        const bush = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 10, 8)), propMintMat);
        bush.position.y = 0.65;
        const flower = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 8, 8)), propCoralMat);
        flower.position.set(0, 1.0, 0);
        pGrp.add(planter, bush, flower);
      } else {
        // bench, bookshelf, menu-board, luggage, fountain-plaque
        const stand = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.82, 0.42)), propWoodMat);
        stand.position.y = 0.54;
        stand.castShadow = true;
        const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.46, 0.12)), propMintMat);
        board.position.set(0, 1.1, 0);
        pGrp.add(stand, board);
      }

      const beaconMat = track(
        new THREE.MeshStandardMaterial({
          color: '#5799D2',
          emissive: '#5799D2',
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.35,
        })
      );
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 1.72;
      pGrp.add(beacon);

      // Simplified invisible raycast collider box on layer 1
      const hitMesh = new THREE.Mesh(proxyGeo, proxyMat);
      hitMesh.position.y = 1.0;
      hitMesh.layers.set(1);
      hitMesh.userData.propId = prop.id;
      pGrp.add(hitMesh);
      propHitTargets.push(hitMesh);

      scene.add(pGrp);
      propVisuals.push({ def: prop, beacon, beaconMat });
    });

    // --- NPC Characters + Floating Quest Markers (All 7 NPCs) ---
    const npcRigs: {
      id: NpcId;
      rig: CharacterRig;
      marker: THREE.Mesh;
      x: number;
      z: number;
      pose: AvatarPoseId;
    }[] = [];
    const markerGeo = track(new THREE.OctahedronGeometry(0.24, 0));
    const markerMat = track(
      new THREE.MeshStandardMaterial({
        color: '#F8C96B',
        emissive: '#F8C96B',
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.4,
      })
    );
    const npcHitGeo = track(new THREE.CylinderGeometry(0.75, 0.75, 2.3, 8));

    NPC_STATIONS.forEach((npc) => {
      const rig = buildStylizedCharacter(npc.appearance);
      rig.root.position.set(npc.x, 0, npc.z);
      rig.root.rotation.y = npc.rotY;
      scene.add(rig.root);

      const npcHitMesh = new THREE.Mesh(npcHitGeo, proxyMat);
      npcHitMesh.position.set(npc.x, 1.15, npc.z);
      npcHitMesh.layers.set(1);
      npcHitMesh.userData.npcId = npc.id;
      scene.add(npcHitMesh);
      propHitTargets.push(npcHitMesh);

      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.set(npc.x, 2.35, npc.z);
      scene.add(marker);

      npcRigs.push({ id: npc.id, rig, marker, x: npc.x, z: npc.z, pose: npc.pose });
    });

    // --- Weather Particle System (Pooled Points for Rain / Fireflies) ---
    const PARTICLE_COUNT = 220;
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 44;
      particlePositions[i * 3 + 1] = Math.random() * 14 + 0.5;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const particleGeo = track(new THREE.BufferGeometry());
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = track(
      new THREE.PointsMaterial({
        color: '#9ED8FF',
        size: 0.24,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    const weatherPoints = new THREE.Points(particleGeo, particleMat);
    weatherPoints.visible = false;
    weatherPoints.frustumCulled = false;
    scene.add(weatherPoints);

    // --- Living Ecosystem: Scenic Ring Boulevard, Town Eco-Shuttle, Songbirds & Butterflies ---
    buildBoulevardRoad(scene, track, pbrLib.roadMap);
    const townShuttle = buildTownShuttle(scene, track, isSoftwareGl);
    const birdFlock = buildSongbirdFlock(scene, track);
    const butterflies = buildButterflyGroup(scene, track);

    // --- 3D Lingua Spaceport Launch Pad (Rocket Word Blaster Entry) ---
    const launchPadGroup = new THREE.Group();
    launchPadGroup.position.set(SPACE_LAUNCH_PAD_POS.x, 0, SPACE_LAUNCH_PAD_POS.z);

    const padDeckMat = track(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.62 })
    );
    const padCautionMat = track(
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.3,
      })
    );
    const padCyanGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    const padRocketBodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#F8FAFC',
        roughness: 0.25,
        metalness: 0.35,
        clearcoat: 0.85,
      })
    );
    const padRocketAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: '#EF4444',
        roughness: 0.35,
        metalness: 0.45,
      })
    );

    const padBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.4, 2.75, 0.28, 8)), padDeckMat);
    padBase.position.y = 0.14;
    padBase.receiveShadow = true;
    padBase.castShadow = !isSoftwareGl;

    const padStep = new THREE.Mesh(track(new THREE.CylinderGeometry(1.7, 1.9, 0.16, 8)), padCautionMat);
    padStep.position.y = 0.34;
    padStep.receiveShadow = true;

    const padEnergyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.05, 0.06, 10, 32)),
      padCyanGlowMat
    );
    padEnergyRing.rotation.x = Math.PI / 2;
    padEnergyRing.position.y = 0.3;

    // 4 Corner Bollards
    const bollardGeo = track(new THREE.CylinderGeometry(0.1, 0.12, 0.72, 8));
    const bollardTopGeo = track(new THREE.SphereGeometry(0.11, 8, 8));
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const bx = Math.cos(ang) * 2.15;
      const bz = Math.sin(ang) * 2.15;
      const post = new THREE.Mesh(bollardGeo, padDeckMat);
      post.position.set(bx, 0.5, bz);
      const top = new THREE.Mesh(bollardTopGeo, padCyanGlowMat);
      top.position.set(bx, 0.9, bz);
      launchPadGroup.add(post, top);
    }

    // Steel Gantry Tower
    const gantryTower = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 3.3, 0.32)), padDeckMat);
    gantryTower.position.set(-1.15, 1.85, -0.9);
    gantryTower.castShadow = !isSoftwareGl;
    const gantryArm = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.18, 0.24)), padCautionMat);
    gantryArm.position.set(-0.62, 2.85, -0.45);
    gantryArm.rotation.y = -0.45;
    launchPadGroup.add(gantryTower, gantryArm);

    // Docked Mini-Rocket on Pad
    const dockedRocket = new THREE.Group();
    dockedRocket.position.set(0, 0.55, 0);
    const drNozzle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.34, 0.38, 12)), padDeckMat);
    drNozzle.position.y = 0.18;
    const drBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.42, 1.65, 16)), padRocketBodyMat);
    drBody.position.y = 1.15;
    drBody.castShadow = !isSoftwareGl;
    const drNose = new THREE.Mesh(track(new THREE.ConeGeometry(0.38, 0.78, 16)), padRocketAccentMat);
    drNose.position.y = 2.35;
    drNose.castShadow = !isSoftwareGl;
    const drWindow = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)), padCyanGlowMat);
    drWindow.position.set(0, 1.38, 0.33);
    const drFinGeo = track(new THREE.BoxGeometry(0.08, 0.55, 0.42));
    for (let f = 0; f < 4; f++) {
      const finHolder = new THREE.Group();
      finHolder.rotation.y = (f * Math.PI) / 2;
      const fin = new THREE.Mesh(drFinGeo, padRocketAccentMat);
      fin.position.set(0, 0.62, 0.44);
      fin.rotation.x = 0.22;
      finHolder.add(fin);
      dockedRocket.add(finHolder);
    }
    dockedRocket.add(drNozzle, drBody, drNose, drWindow);

    const launchBeacon = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.28, 0)),
      padCyanGlowMat
    );
    launchBeacon.position.y = 3.7;

    const launchHitBox = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.6, 2.6, 3.8, 10)),
      proxyMat
    );
    launchHitBox.position.y = 1.9;
    launchHitBox.layers.set(1);
    launchHitBox.userData.launchPad = true;
    propHitTargets.push(launchHitBox);

    launchPadGroup.add(padBase, padStep, padEnergyRing, dockedRocket, launchBeacon, launchHitBox);
    scene.add(launchPadGroup);

    // --- 3D Acoustic Voice Rocket Launch Pad (Voice Rocket Starfighter Entry) ---
    const voicePadGroup = new THREE.Group();
    voicePadGroup.position.set(VOICE_LAUNCH_PAD_POS.x, 0, VOICE_LAUNCH_PAD_POS.z);

    const voiceEmeraldGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: '#34D399',
        emissive: '#10B981',
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    const voiceGoldBodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ECFDF5',
        roughness: 0.22,
        metalness: 0.35,
        clearcoat: 0.85,
      })
    );
    const voiceFinMat = track(
      new THREE.MeshStandardMaterial({
        color: '#10B981',
        roughness: 0.3,
        metalness: 0.45,
      })
    );

    const vBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.3, 2.65, 0.28, 12)), padDeckMat);
    vBase.position.y = 0.14;
    vBase.receiveShadow = true;
    vBase.castShadow = !isSoftwareGl;

    const vStep = new THREE.Mesh(track(new THREE.CylinderGeometry(1.65, 1.85, 0.16, 12)), padCautionMat);
    vStep.position.y = 0.34;
    vStep.receiveShadow = true;

    const vEnergyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.0, 0.06, 10, 32)),
      voiceEmeraldGlowMat
    );
    vEnergyRing.rotation.x = Math.PI / 2;
    vEnergyRing.position.y = 0.3;

    // 4 Acoustic Wave Pillars + Microphone Sculpture Stand
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const bx = Math.cos(ang) * 2.05;
      const bz = Math.sin(ang) * 2.05;
      const post = new THREE.Mesh(bollardGeo, padDeckMat);
      post.position.set(bx, 0.5, bz);
      const top = new THREE.Mesh(bollardTopGeo, voiceEmeraldGlowMat);
      top.position.set(bx, 0.9, bz);
      voicePadGroup.add(post, top);
    }

    const micStand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.16, 1.6, 10)), padDeckMat);
    micStand.position.set(-1.15, 0.95, 0.9);
    const micCapsule = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 14, 12)), voiceEmeraldGlowMat);
    micCapsule.scale.set(0.85, 1.25, 0.85);
    micCapsule.position.set(-1.15, 1.9, 0.9);
    voicePadGroup.add(micStand, micCapsule);

    // Docked Emerald-Gold Voice Starfighter
    const voiceDockedRocket = new THREE.Group();
    voiceDockedRocket.position.set(0, 0.55, 0);
    const vrNozzle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.34, 0.38, 12)), padDeckMat);
    vrNozzle.position.y = 0.18;
    const vrBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.42, 1.65, 16)), voiceGoldBodyMat);
    vrBody.position.y = 1.15;
    vrBody.castShadow = !isSoftwareGl;
    const vrNose = new THREE.Mesh(track(new THREE.ConeGeometry(0.38, 0.78, 16)), voiceFinMat);
    vrNose.position.y = 2.35;
    vrNose.castShadow = !isSoftwareGl;
    const vrWindow = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)), padCautionMat);
    vrWindow.position.set(0, 1.38, 0.33);
    for (let f = 0; f < 4; f++) {
      const finHolder = new THREE.Group();
      finHolder.rotation.y = (f * Math.PI) / 2;
      const fin = new THREE.Mesh(drFinGeo, voiceFinMat);
      fin.position.set(0, 0.62, 0.44);
      fin.rotation.x = 0.22;
      finHolder.add(fin);
      voiceDockedRocket.add(finHolder);
    }
    voiceDockedRocket.add(vrNozzle, vrBody, vrNose, vrWindow);

    const voiceBeacon = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.28, 0)),
      voiceEmeraldGlowMat
    );
    voiceBeacon.position.y = 3.7;

    const voiceHitBox = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.6, 2.6, 3.8, 10)),
      proxyMat
    );
    voiceHitBox.position.y = 1.9;
    voiceHitBox.layers.set(1);
    voiceHitBox.userData.voicePad = true;
    propHitTargets.push(voiceHitBox);

    voicePadGroup.add(vBase, vStep, vEnergyRing, voiceDockedRocket, voiceBeacon, voiceHitBox);
    scene.add(voicePadGroup);

    // --- 3D Zombie Defense Outpost Gate (South-Center Clearing) ---
    const zombieGateGroup = new THREE.Group();
    zombieGateGroup.position.set(ZOMBIE_GATE_POS.x, 0, ZOMBIE_GATE_POS.z);

    const zombieLimeGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: '#84CC16',
        emissive: '#65A30D',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      })
    );
    const zombieSkinMat = track(
      new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.65 })
    );
    const zombieSlateMat = track(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72, metalness: 0.25 })
    );

    const zBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.4, 2.75, 0.26, 8)), padDeckMat);
    zBase.position.y = 0.13;
    zBase.receiveShadow = true;
    zBase.castShadow = !isSoftwareGl;

    const zEnergyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.05, 0.06, 10, 32)),
      zombieLimeGlowMat
    );
    zEnergyRing.rotation.x = Math.PI / 2;
    zEnergyRing.position.y = 0.28;

    // Twin Outpost Arch Pillars + Crossbeam
    const zPillarGeo = track(new THREE.BoxGeometry(0.45, 2.7, 0.45));
    const zLeftPillar = new THREE.Mesh(zPillarGeo, zombieSlateMat);
    zLeftPillar.position.set(-1.35, 1.45, 0);
    zLeftPillar.castShadow = !isSoftwareGl;
    const zRightPillar = new THREE.Mesh(zPillarGeo, zombieSlateMat);
    zRightPillar.position.set(1.35, 1.45, 0);
    zRightPillar.castShadow = !isSoftwareGl;
    const zBeam = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.42, 0.5)), zombieSlateMat);
    zBeam.position.set(0, 2.85, 0);
    zBeam.castShadow = !isSoftwareGl;

    const zLeftLantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 10)), zombieLimeGlowMat);
    zLeftLantern.position.set(-1.35, 3.02, 0);
    const zRightLantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 10)), zombieLimeGlowMat);
    zRightLantern.position.set(1.35, 3.02, 0);

    // Mini Barricade Wall + Cute Zombie Mascot Statue
    const zBarricade = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.55, 0.26)), bridgeWoodMat);
    zBarricade.position.set(0, 0.52, 0.55);
    zBarricade.castShadow = !isSoftwareGl;

    const zMascot = new THREE.Group();
    zMascot.position.set(0, 0.26, -0.15);
    const zmBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.72, 0.32)), zombieSlateMat);
    zmBody.position.y = 0.72;
    const zmHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.46, 0.46)), zombieSkinMat);
    zmHead.position.y = 1.32;
    const zmArmL = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.5, 0.16)), zombieSkinMat);
    zmArmL.position.set(-0.36, 0.96, 0.25);
    zmArmL.rotation.x = Math.PI / 2.2;
    const zmArmR = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.5, 0.16)), zombieSkinMat);
    zmArmR.position.set(0.36, 0.96, 0.25);
    zmArmR.rotation.x = Math.PI / 2.2;
    zMascot.add(zmBody, zmHead, zmArmL, zmArmR);

    const zombieBeacon = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.28, 0)),
      zombieLimeGlowMat
    );
    zombieBeacon.position.y = 3.7;

    const zombieHitBox = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.6, 2.6, 3.8, 10)),
      proxyMat
    );
    zombieHitBox.position.y = 1.9;
    zombieHitBox.layers.set(1);
    zombieHitBox.userData.zombieGate = true;
    propHitTargets.push(zombieHitBox);

    zombieGateGroup.add(
      zBase,
      zEnergyRing,
      zLeftPillar,
      zRightPillar,
      zBeam,
      zLeftLantern,
      zRightLantern,
      zBarricade,
      zMascot,
      zombieBeacon,
      zombieHitBox
    );
    scene.add(zombieGateGroup);

    // --- Player Character + Contact Shadow ---
    const playerRig = buildStylizedCharacter(appearanceRef.current);
    playerRig.root.position.set(0, 0, 4.2);
    playerRig.root.rotation.y = Math.PI;
    scene.add(playerRig.root);
    playerRigRef.current = playerRig;

    const shadowTex = createContactShadowTexture();
    const pShadowGeo = track(new THREE.PlaneGeometry(1.1, 1.1));
    const pShadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      })
    );
    const playerShadow = new THREE.Mesh(pShadowGeo, pShadowMat);
    playerShadow.rotation.x = -Math.PI / 2;
    playerShadow.position.set(0, 0.04, 4.2);
    scene.add(playerShadow);
    disposables.push(shadowTex);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // --- Input, Drag-to-Orbit Camera & Raycast State ---
    const keys: Record<string, boolean> = {};
    let virtualDx = 0;
    let virtualDz = 0;
    let virtualSprint = false;
    let velocityY = 0;
    let playerY = 0;
    let currentNearestNpc: NpcId | null = null;
    let currentNearestProp: WorldPropDefinition | null = null;
    let currentNearLaunchPad = false;
    let currentNearVoicePad = false;
    let currentNearZombieGate = false;

    let camYawOffset = 0;
    let camHeightOffset = 6.0;
    let orbitPointerId: number | null = null;
    let downPos = { x: 0, y: 0 };
    let lastOrbitPos = { x: 0, y: 0 };
    let pointerDragged = false;

    _raycaster.layers.set(1);

    controlsApiRef.current = {
      setVirtualInput: (dx, dz) => {
        virtualDx = dx;
        virtualDz = dz;
      },
      setSprint: (sprinting) => {
        virtualSprint = sprinting;
      },
      triggerJump: () => {
        if (playerY <= 0.01) {
          velocityY = 6.2;
        }
      },
      teleportTo: (tx, tz) => {
        if (playerRigRef.current) {
          playerRigRef.current.root.position.set(tx, 0, tz);
          playerY = 0;
          velocityY = 0;
        }
      },
      resetCameraYaw: () => {
        camYawOffset = 0;
        camHeightOffset = 6.0;
      },
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
      if (e.code === 'Space' && playerY <= 0.01) {
        e.preventDefault();
        velocityY = 6.2;
      }
      if (e.code === 'KeyE') {
        if (currentNearestNpc) {
          onInteractNpcRef.current(currentNearestNpc);
        } else if (currentNearZombieGate) {
          onLaunchZombieDefenseRef.current?.();
        } else if (currentNearVoicePad) {
          onLaunchVoiceRocketRef.current?.();
        } else if (currentNearLaunchPad) {
          onLaunchRocketRef.current?.();
        } else if (currentNearestProp) {
          onInspectPropRef.current(currentNearestProp);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (orbitPointerId !== null) return;
      orbitPointerId = e.pointerId;
      downPos = { x: e.clientX, y: e.clientY };
      lastOrbitPos = { x: e.clientX, y: e.clientY };
      pointerDragged = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (orbitPointerId !== e.pointerId) return;
      const totalDist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (totalDist > 8) {
        pointerDragged = true;
      }
      if (pointerDragged) {
        const dx = e.clientX - lastOrbitPos.x;
        const dy = e.clientY - lastOrbitPos.y;
        camYawOffset -= dx * 0.0065;
        camHeightOffset = THREE.MathUtils.clamp(camHeightOffset - dy * 0.025, 4.2, 8.8);
      }
      lastOrbitPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (orbitPointerId !== e.pointerId) return;
      orbitPointerId = null;
      if (pointerDragged || Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(propHitTargets, false);
      if (hits.length > 0) {
        const hitNpcId = hits[0].object.userData.npcId as NpcId | undefined;
        if (hitNpcId) {
          onInteractNpcRef.current(hitNpcId);
          return;
        }
        if (hits[0].object.userData.zombieGate) {
          onLaunchZombieDefenseRef.current?.();
          return;
        }
        if (hits[0].object.userData.voicePad) {
          onLaunchVoiceRocketRef.current?.();
          return;
        }
        if (hits[0].object.userData.launchPad) {
          onLaunchRocketRef.current?.();
          return;
        }
        const hitPropId = hits[0].object.userData.propId as string | undefined;
        const found = WORLD_PROPS.find((p) => p.id === hitPropId);
        if (found) {
          onInspectPropRef.current(found);
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (orbitPointerId === e.pointerId) {
        orbitPointerId = null;
        pointerDragged = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    let viewWidth = w;
    let viewHeight = h;
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = Math.max(100, entry.contentRect.width);
        const nh = Math.max(100, entry.contentRect.height);
        viewWidth = nw;
        viewHeight = nh;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
        if (composer) {
          composer.setPixelRatio(renderer.getPixelRatio());
          composer.setSize(nw, nh);
        }
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const camTargetPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    let frameId = 0;
    let disposed = false;
    let lastReportTime = 0;

    // Adaptive FPS & Quality Tier state
    let autoTier: 'high' | 'medium' | 'low' = isSoftwareGl
      ? 'low'
      : window.innerWidth < 768
      ? 'medium'
      : 'high';
    let appliedTier: 'high' | 'medium' | 'low' | null = null;
    let fpsFrames = 0;
    let fpsAccum = 0;
    let smoothedFps = isSoftwareGl ? 24 : 60;
    let lastAutoEval = 0;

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
      const rawDelta = clock.getDelta();
      if (pausedRef.current) {
        frameId = window.setTimeout(tick, 180);
        return;
      }
      const delta = Math.min(rawDelta, 0.08);
      const elapsed = clock.getElapsedTime();

      if (rawDelta > 0.0001 && rawDelta < 1.0) {
        fpsFrames += 1;
        fpsAccum += rawDelta;
        if (fpsAccum >= 0.6) {
          smoothedFps = Math.round(fpsFrames / fpsAccum);
          fpsFrames = 0;
          fpsAccum = 0;
        }
      }

      const prefQuality = graphicsQualityRef.current;
      if (prefQuality === 'auto' && !isSoftwareGl && elapsed - lastAutoEval > 2.2) {
        lastAutoEval = elapsed;
        if (smoothedFps < 34) {
          if (autoTier === 'high') autoTier = 'medium';
          else if (autoTier === 'medium') autoTier = 'low';
        } else if (smoothedFps > 54) {
          if (autoTier === 'low') autoTier = 'medium';
          else if (autoTier === 'medium') autoTier = 'high';
        }
      }

      const effectiveTier: 'high' | 'medium' | 'low' = isSoftwareGl
        ? 'low'
        : prefQuality === 'auto'
        ? autoTier
        : prefQuality;

      if (effectiveTier !== appliedTier) {
        appliedTier = effectiveTier;
        let targetPr = 1;
        if (effectiveTier === 'high' && !isSoftwareGl) {
          targetPr = Math.min(window.devicePixelRatio, 2);
          renderer.shadowMap.enabled = true;
          sun.castShadow = true;
          if (bloomPass) bloomPass.enabled = true;
        } else if (effectiveTier === 'medium' && !isSoftwareGl) {
          targetPr = Math.min(window.devicePixelRatio, 1.35);
          renderer.shadowMap.enabled = true;
          sun.castShadow = true;
          if (bloomPass) bloomPass.enabled = false;
        } else {
          targetPr = 1;
          renderer.shadowMap.enabled = false;
          sun.castShadow = false;
          if (bloomPass) bloomPass.enabled = false;
        }
        renderer.setPixelRatio(targetPr);
        renderer.setSize(viewWidth, viewHeight);
        if (composer) {
          composer.setPixelRatio(targetPr);
          composer.setSize(viewWidth, viewHeight);
        }
      }

      // --- Dynamic Day / Sunset / Night Lighting ---
      const atmo = atmosphereRef.current;
      let phase: 'morning' | 'sunset' | 'night' = 'morning';
      if (atmo.timeOfDay === 'auto') {
        const cycle = (elapsed % 75) / 75;
        phase = cycle < 0.4 ? 'morning' : cycle < 0.7 ? 'sunset' : 'night';
      } else {
        phase = atmo.timeOfDay;
      }

      if (phase === 'sunset') {
        _skyTarget.set('#F5B890');
        _hemiSkyTarget.set('#FFB997');
        _hemiGroundTarget.set('#6D6859');
        _sunTarget.set('#FFAD6E');
        sun.intensity = THREE.MathUtils.damp(sun.intensity, 1.5, 3, delta);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.62, 3, delta);
        cloudMat.color.lerp(_skyTarget, Math.min(1, delta * 2));
        winMat.emissiveIntensity = THREE.MathUtils.damp(winMat.emissiveIntensity, 1.15, 3, delta);
        lampMat.emissiveIntensity = THREE.MathUtils.damp(lampMat.emissiveIntensity, 1.35, 3, delta);
        if (bloomPass) {
          bloomPass.enabled = effectiveTier === 'high' && !isSoftwareGl;
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.16, 3, delta);
        }
      } else if (phase === 'night') {
        _skyTarget.set('#18243B');
        _hemiSkyTarget.set('#446094');
        _hemiGroundTarget.set('#203033');
        _sunTarget.set('#AFC9FF');
        sun.intensity = THREE.MathUtils.damp(sun.intensity, 0.78, 3, delta);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.48, 3, delta);
        cloudMat.color.lerp(_hemiSkyTarget, Math.min(1, delta * 2));
        winMat.emissiveIntensity = THREE.MathUtils.damp(winMat.emissiveIntensity, 1.65, 3, delta);
        lampMat.emissiveIntensity = THREE.MathUtils.damp(lampMat.emissiveIntensity, 1.85, 3, delta);
        if (bloomPass) {
          bloomPass.enabled = effectiveTier === 'high' && !isSoftwareGl;
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.25, 3, delta);
        }
      } else {
        _skyTarget.set('#7EC8FF');
        _hemiSkyTarget.set('#8FD3FF');
        _hemiGroundTarget.set('#58B372');
        _sunTarget.set('#FFF6E0');
        sun.intensity = THREE.MathUtils.damp(sun.intensity, 1.85, 3, delta);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.68, 3, delta);
        cloudMat.color.set('#FFFFFF');
        winMat.emissiveIntensity = THREE.MathUtils.damp(winMat.emissiveIntensity, 0.2, 3, delta);
        lampMat.emissiveIntensity = THREE.MathUtils.damp(lampMat.emissiveIntensity, 0.18, 3, delta);
        if (bloomPass) {
          // Keep daytime crisp & vibrant with zero white bloom haze
          bloomPass.enabled = false;
        }
      }

      if (!reducedMotionRef.current) {
        cloudGroup.rotation.y = elapsed * 0.012;
        streamMat.emissiveIntensity = 0.14 + Math.sin(elapsed * 2.1) * 0.04;
        highlightMat.opacity = 0.42 + Math.sin(elapsed * 2.8) * 0.15;
        flowerPetals.position.y = Math.sin(elapsed * 2.0) * 0.018;
        pbrLib.waterNormalMap.offset.y = -(elapsed * 0.085) % 1;
        pbrLib.waterNormalMap.offset.x = Math.sin(elapsed * 0.45) * 0.04;
      }

      // Update Living Ecosystem (Shuttle, Songbirds, Butterflies)
      townShuttle.update(elapsed, delta, reducedMotionRef.current);
      const birdCount = effectiveTier === 'high' ? 7 : effectiveTier === 'medium' ? 4 : 2;
      birdFlock.update(elapsed, reducedMotionRef.current, birdCount);
      butterflies.update(elapsed, reducedMotionRef.current, effectiveTier !== 'low');

      const blendStep = Math.min(1, delta * 2.5);
      skyColor.lerp(_skyTarget, blendStep);
      fog.color.copy(skyColor);
      if (phase === 'morning') {
        fog.color.set('#A8DCFF');
      }
      hemi.color.lerp(_hemiSkyTarget, blendStep);
      hemi.groundColor.lerp(_hemiGroundTarget, blendStep);
      sun.color.lerp(_sunTarget, blendStep);

      // --- Weather Particles ---
      if (atmo.weather === 'clear') {
        weatherPoints.visible = false;
      } else {
        weatherPoints.visible = true;
        const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const isRain = atmo.weather === 'rain';
        particleMat.color.set(isRain ? '#9ED8FF' : '#F8C96B');
        particleMat.size = isRain ? 0.2 : 0.32;
        particleMat.opacity = isRain ? 0.72 : 0.92;

        if (!reducedMotionRef.current) {
          const pxCenter = playerRigRef.current?.root.position.x ?? 0;
          const pzCenter = playerRigRef.current?.root.position.z ?? 0;
          for (let i = 0; i < PARTICLE_COUNT; i++) {
            const idx = i * 3;
            if (isRain) {
              arr[idx + 1] -= delta * 13.5;
              arr[idx] += delta * 1.1;
              if (arr[idx + 1] < 0.2) {
                arr[idx] = pxCenter + (Math.random() - 0.5) * 34;
                arr[idx + 1] = 13 + Math.random() * 4;
                arr[idx + 2] = pzCenter + (Math.random() - 0.5) * 34;
              }
            } else {
              arr[idx] += Math.sin(elapsed * 0.9 + i) * delta * 0.65;
              arr[idx + 1] = 0.8 + ((i % 7) * 0.32) + Math.sin(elapsed * 2.1 + i) * 0.35;
              arr[idx + 2] += Math.cos(elapsed * 0.8 + i) * delta * 0.65;
            }
          }
          posAttr.needsUpdate = true;
        }
      }

      // --- Player Movement & Bounds (Aligned with Camera Yaw) ---
      const activePlayer = playerRigRef.current;
      if (activePlayer) {
        let moveX = virtualDx;
        let moveZ = virtualDz;
        if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
        if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;

        const len = Math.hypot(moveX, moveZ);
        const isMoving = len > 0.05;
        const isSprinting = virtualSprint || Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
        const speed = isSprinting ? 8.6 : 5.2;

        if (isMoving) {
          const nx = moveX / Math.max(1, len);
          const nz = moveZ / Math.max(1, len);
          const cosY = Math.cos(camYawOffset);
          const sinY = Math.sin(camYawOffset);
          const worldDx = nx * cosY + nz * sinY;
          const worldDz = -nx * sinY + nz * cosY;

          let nextX = activePlayer.root.position.x + worldDx * speed * delta;
          let nextZ = activePlayer.root.position.z + worldDz * speed * delta;

          const distFromCenter = Math.hypot(nextX, nextZ);
          if (distFromCenter > 27.5) {
            nextX = (nextX / distFromCenter) * 27.5;
            nextZ = (nextZ / distFromCenter) * 27.5;
          } else if (distFromCenter < 2.25 && distFromCenter > 0.001) {
            nextX = (nextX / distFromCenter) * 2.25;
            nextZ = (nextZ / distFromCenter) * 2.25;
          }

          activePlayer.root.position.x = nextX;
          activePlayer.root.position.z = nextZ;

          const targetRot = Math.atan2(worldDx, worldDz);
          let diff = targetRot - activePlayer.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          activePlayer.root.rotation.y += diff * Math.min(1, delta * 12);
        }

        if (playerY > 0 || velocityY > 0) {
          playerY += velocityY * delta;
          velocityY -= 16.5 * delta;
          if (playerY <= 0) {
            playerY = 0;
            velocityY = 0;
          }
        }
        activePlayer.root.position.y = playerY;
        playerShadow.position.set(activePlayer.root.position.x, 0.04, activePlayer.root.position.z);

        animateCharacterRig(
          activePlayer,
          appearanceRef.current.pose,
          elapsed,
          isMoving,
          isSprinting,
          reducedMotionRef.current
        );

        const camDist = 9.0;
        camTargetPos.set(
          activePlayer.root.position.x + Math.sin(camYawOffset) * camDist,
          camHeightOffset + playerY * 0.4,
          activePlayer.root.position.z + Math.cos(camYawOffset) * camDist
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPos.x, 7, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPos.y, 7, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetPos.z, 7, delta);
        lookTarget.set(
          activePlayer.root.position.x,
          1.15 + playerY * 0.5,
          activePlayer.root.position.z
        );
        camera.lookAt(lookTarget);

        // Nearest NPC check
        let bestNpc: NpcId | null = null;
        let bestNpcDist = 3.6;
        for (const n of npcRigs) {
          const d = Math.hypot(activePlayer.root.position.x - n.x, activePlayer.root.position.z - n.z);
          if (d < bestNpcDist) {
            bestNpcDist = d;
            bestNpc = n.id;
          }
        }
        currentNearestNpc = bestNpc;

        // Nearest World Prop check
        let bestProp: WorldPropDefinition | null = null;
        let bestPropDist = 3.1;
        for (const pv of propVisuals) {
          const d = Math.hypot(
            activePlayer.root.position.x - pv.def.x,
            activePlayer.root.position.z - pv.def.z
          );
          if (d < bestPropDist) {
            bestPropDist = d;
            bestProp = pv.def;
          }
        }
        currentNearestProp = bestProp;

        // Nearest Space Launch Pad & Voice Launch Pad checks
        const distPad = Math.hypot(
          activePlayer.root.position.x - SPACE_LAUNCH_PAD_POS.x,
          activePlayer.root.position.z - SPACE_LAUNCH_PAD_POS.z
        );
        currentNearLaunchPad = distPad < 4.1;

        const distVoicePad = Math.hypot(
          activePlayer.root.position.x - VOICE_LAUNCH_PAD_POS.x,
          activePlayer.root.position.z - VOICE_LAUNCH_PAD_POS.z
        );
        currentNearVoicePad = distVoicePad < 4.1;

        const distZombieGate = Math.hypot(
          activePlayer.root.position.x - ZOMBIE_GATE_POS.x,
          activePlayer.root.position.z - ZOMBIE_GATE_POS.z
        );
        currentNearZombieGate = distZombieGate < 4.1;

        if (elapsed - lastReportTime > 0.08) {
          lastReportTime = elapsed;
          const zone = resolveNearestZone(activePlayer.root.position.x, activePlayer.root.position.z);
          const statusAction =
            playerY > 0.05 ? 'jump' : isMoving ? (isSprinting ? 'run' : 'walk') : 'idle';
          onWorldUpdateRef.current({
            x: activePlayer.root.position.x,
            z: activePlayer.root.position.z,
            zoneName: zone.name,
            zoneNameTh: zone.nameTh,
            nearestNpc: bestNpc,
            nearestProp: bestProp,
            nearLaunchPad: currentNearLaunchPad,
            nearVoicePad: currentNearVoicePad,
            nearZombieGate: currentNearZombieGate,
            statusAction,
            effectiveDayPhase: phase,
            activeQualityTier: effectiveTier,
            currentFps: smoothedFps,
          });
        }
      }

      // Animate NPCs & Markers
      npcRigs.forEach((n, idx) => {
        animateCharacterRig(
          n.rig,
          n.pose,
          elapsed + idx * 1.1,
          false,
          false,
          reducedMotionRef.current
        );
        if (!reducedMotionRef.current) {
          n.marker.position.y = 2.35 + Math.sin(elapsed * 3.0 + idx) * 0.14;
          n.marker.rotation.y = elapsed * 1.6;
        }
      });

      // Animate Space & Voice Launch Pad beacons & subtle glow
      if (!reducedMotionRef.current) {
        launchBeacon.position.y = 3.7 + Math.sin(elapsed * 2.8) * 0.14;
        launchBeacon.rotation.y = elapsed * 2.1;
        padCyanGlowMat.emissiveIntensity = 0.75 + Math.sin(elapsed * 3.4) * 0.25;
        dockedRocket.position.y = 0.55 + Math.sin(elapsed * 1.8) * 0.03;

        voiceBeacon.position.y = 3.7 + Math.sin(elapsed * 3.1 + 1.2) * 0.14;
        voiceBeacon.rotation.y = -elapsed * 2.1;
        voiceEmeraldGlowMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 3.8) * 0.25;
        voiceDockedRocket.position.y = 0.55 + Math.sin(elapsed * 2.0 + 0.8) * 0.03;

        zombieBeacon.position.y = 3.7 + Math.sin(elapsed * 2.9 + 2.1) * 0.14;
        zombieBeacon.rotation.y = elapsed * 2.2;
        zombieLimeGlowMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 3.5) * 0.25;
        zMascot.rotation.y = Math.sin(elapsed * 1.4) * 0.22;
      }

      // Animate Prop Beacons (change tint after discovery)
      propVisuals.forEach((pv, idx) => {
        const discovered = discoveredPropsRef.current.has(pv.def.id);
        pv.beaconMat.color.set(discovered ? '#65BEA2' : '#5799D2');
        pv.beaconMat.emissive.set(discovered ? '#65BEA2' : '#5799D2');
        if (!reducedMotionRef.current) {
          pv.beacon.position.y = 1.72 + Math.sin(elapsed * 2.6 + idx * 0.7) * 0.11;
          pv.beacon.rotation.y = elapsed * 1.3 + idx;
        }
      });

      if (composer && bloomPass?.enabled && !isSoftwareGl) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (playerRigRef.current) {
        scene.remove(playerRigRef.current.root);
        playerRigRef.current.dispose();
        playerRigRef.current = null;
      }
      npcRigs.forEach((n) => n.rig.dispose());
      bloomPass?.dispose();
      composer?.dispose();
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [webglFailed, controlsApiRef]);

  if (webglFailed) {
    return (
      <div className="absolute inset-0 z-0">
        <SafeImage
          src={STITCH_IMAGES.gameplayBg}
          alt="มุมมองบุคคลที่สามในเมือง Lingua Town ขณะเดินสำรวจจัตุรัส"
          className="w-full h-full object-cover object-center"
          fallbackIcon="location_city"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-dark-navy/25 via-transparent to-dark-navy/40" />
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 z-0" />;
}
