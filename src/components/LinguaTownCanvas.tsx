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
import {
  HARBOR_BAY_START_X,
  SPACE_LAUNCH_PAD_POS,
  VOICE_LAUNCH_PAD_POS,
  WORLD_PLAYABLE_RADIUS,
  ZOMBIE_GATE_POS,
} from '../data/worldConfig';
import {
  animateCharacterRig,
  buildStylizedCharacter,
  type CharacterRig,
} from '../three/characterBuilder';
import {
  buildBoulevardRoad,
  buildButterflyGroup,
  buildSongbirdFlock,
  buildTownShuttle,
} from '../three/livingEcosystem';
import { createProceduralPbrLibrary } from '../three/proceduralTextures';
import {
  createContactShadowTexture,
  detectSoftwareWebGL,
  isWebGLAvailable,
} from '../three/webglUtils';
import type {
  AvatarPoseId,
  CharacterAppearance,
  GraphicsQualityId,
  NpcId,
  WorldAtmosphereSettings,
  WorldPropDefinition,
} from '../types/game';

export { SPACE_LAUNCH_PAD_POS, VOICE_LAUNCH_PAD_POS, ZOMBIE_GATE_POS };

export interface PlayerWorldState {
  x: number;
  z: number;
  yaw: number;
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
    x: -17.8,
    z: -14.2,
    rotY: 0.65,
    pose: 'wave',
    appearance: {
      genderIdentity: 'female',
      pronouns: 'she',
      hairStyle: 'ponytail',
      hairColor: '#8A5438',
      hairLength: 75,
      bodyType: 'balanced',
      height: 104,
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
    x: 17.5,
    z: -13.4,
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
    x: 17.2,
    z: 19.6,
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
    x: -16.8,
    z: 25.4,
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
    z: -30.5,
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
    x: -30.4,
    z: 4.5,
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
    z: -4.2,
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
const _skyZenithTarget = new THREE.Color();
const _skyHorizonTarget = new THREE.Color();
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
  }, [
    onWorldUpdate,
    onInteractNpc,
    onInspectProp,
    onLaunchRocket,
    onLaunchVoiceRocket,
    onLaunchZombieDefense,
  ]);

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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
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
    const skyColor = new THREE.Color('#70C4FF');
    scene.background = skyColor;
    const fog = new THREE.Fog('#BDE6FF', 85, 200);
    scene.fog = fog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.36;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(46, w / h, 0.15, 260);
    camera.position.set(0, 6.6, 13.8);

    const hemi = new THREE.HemisphereLight('#9FD9FF', '#62BA78', 0.72);
    scene.add(hemi);

    // Player-following crisp 2048px Directional Sun Rig (razor-sharp animated-cinema shadows)
    const sun = new THREE.DirectionalLight('#FFF5DE', 1.92);
    sun.position.set(22, 32, 18);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 96;
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.018;
    scene.add(sun);
    scene.add(sun.target);

    const rimLight = new THREE.DirectionalLight('#A6DCFF', 0.42);
    rimLight.position.set(-22, 16, -24);
    scene.add(rimLight);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // 512px Procedural PBR Texture Library
    const pbrLib = createProceduralPbrLibrary(renderer.capabilities.getMaxAnisotropy());
    disposables.push(pbrLib);

    // Subtle Bloom for twilight & night glow (disabled during crisp daytime)
    const composer = !isSoftwareGl ? new EffectComposer(renderer) : null;
    const renderPass = composer ? new RenderPass(scene, camera) : null;
    const bloomPass = composer
      ? new UnrealBloomPass(new THREE.Vector2(w, h), 0.14, 0.22, 1.45)
      : null;
    const outputPass = composer ? new OutputPass() : null;
    if (composer && renderPass && bloomPass && outputPass) {
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
    }

    // --- Atmospheric Gradient Sky Dome ---
    const skyUniforms = {
      topColor: { value: new THREE.Color('#2E8EEA') },
      bottomColor: { value: new THREE.Color('#CBEBFF') },
    };
    const skyDomeMat = track(
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vWorldPosition;
          void main() {
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPosition.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          varying vec3 vWorldPosition;
          void main() {
            float h = normalize(vWorldPosition).y;
            float mixAmt = pow(max(h, 0.0), 0.58);
            gl_FragColor = vec4(mix(bottomColor, topColor, mixAmt), 1.0);
          }
        `,
      })
    );
    const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(180, 32, 18)), skyDomeMat);
    scene.add(skyDome);

    // --- Soft Stylized Cinema Clouds ---
    const cloudGroup = new THREE.Group();
    const cloudMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#EAF6FF',
        emissiveIntensity: 0.22,
        roughness: 0.94,
      })
    );
    const cloudPuffGeo = track(new THREE.SphereGeometry(1, 12, 10));
    const cloudSeeds: [number, number, number, number][] = [
      [-34, 24.5, -28, 2.2],
      [26, 26.5, -40, 2.5],
      [-45, 25.0, 22, 2.1],
      [40, 24.0, 18, 2.3],
      [0, 28.0, -52, 2.8],
      [5, 25.5, 44, 2.1],
      [55, 24.0, -18, 2.0],
      [-52, 26.0, -4, 2.2],
    ];
    cloudSeeds.forEach(([cx, cy, cz, cs]) => {
      const c = new THREE.Group();
      c.position.set(cx, cy, cz);
      const p1 = new THREE.Mesh(cloudPuffGeo, cloudMat);
      p1.scale.set(2.0 * cs, 1.05 * cs, 1.25 * cs);
      const p2 = new THREE.Mesh(cloudPuffGeo, cloudMat);
      p2.position.set(-1.35 * cs, -0.15 * cs, 0.2 * cs);
      p2.scale.set(1.3 * cs, 0.85 * cs, 1.0 * cs);
      const p3 = new THREE.Mesh(cloudPuffGeo, cloudMat);
      p3.position.set(1.35 * cs, -0.1 * cs, -0.1 * cs);
      p3.scale.set(1.4 * cs, 0.9 * cs, 1.05 * cs);
      c.add(p1, p2, p3);
      cloudGroup.add(c);
    });
    scene.add(cloudGroup);

    // --- Terrain, Outer Rolling Hills & Cobblestone Welcome Plaza ---
    const grassGeo = track(new THREE.CircleGeometry(148, 72));
    const grassMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: pbrLib.grassMap,
        bumpMap: pbrLib.grassBump,
        bumpScale: 0.055,
        roughness: 0.88,
        metalness: 0.0,
      })
    );
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    scene.add(grass);

    // Distant scenic green hills framing the West/North/South horizon
    const hillMat = track(new THREE.MeshStandardMaterial({ color: '#58B46D', roughness: 0.92 }));
    const hillGeo = track(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5));
    const hillSeeds: [number, number, number, number][] = [
      [-68, -56, 22, 8.5],
      [-26, -74, 25, 9.2],
      [24, -72, 21, 8.0],
      [-78, 8, 24, 9.5],
      [-64, 58, 22, 8.2],
      [18, 72, 23, 7.6],
    ];
    hillSeeds.forEach(([hx, hz, hr, hh]) => {
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(hx, -0.2, hz);
      hill.scale.set(hr, hh, hr * 0.85);
      hill.receiveShadow = true;
      scene.add(hill);
    });

    // Central Cobblestone Welcome Plaza (larger 11.6m radius)
    const plazaGeo = track(new THREE.CylinderGeometry(11.6, 12.0, 0.07, 48));
    const plazaMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: pbrLib.cobbleMap,
        bumpMap: pbrLib.cobbleBump,
        bumpScale: 0.045,
        roughness: 0.8,
        metalness: 0.03,
      })
    );
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);

    const plazaRingGeo = track(new THREE.RingGeometry(10.9, 11.6, 56));
    const plazaRingMat = track(
      new THREE.MeshStandardMaterial({
        color: '#D9BC94',
        roughness: 0.85,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const plazaRing = new THREE.Mesh(plazaRingGeo, plazaRingMat);
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.y = 0.05;
    scene.add(plazaRing);

    // Wide Sandstone Paths connecting Plaza to all 8 outer zones & 3 game pads
    const pathMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: pbrLib.cobbleMap,
        bumpMap: pbrLib.cobbleBump,
        bumpScale: 0.035,
        roughness: 0.82,
      })
    );
    const connectPathTo = (tx: number, tz: number, width = 3.2) => {
      const dist = Math.hypot(tx, tz);
      const len = Math.max(2, dist - 9.5);
      const angle = Math.atan2(tx, tz);
      const pGeo = track(new THREE.BoxGeometry(width, 0.045, len));
      const p = new THREE.Mesh(pGeo, pathMat);
      p.position.set(tx * 0.5, 0.026, tz * 0.5);
      p.rotation.y = angle;
      p.receiveShadow = true;
      scene.add(p);
    };
    connectPathTo(-23.0, -19.5); // Academy
    connectPathTo(0, -38.5, 3.6); // Station
    connectPathTo(23.0, -18.5); // Cafe
    connectPathTo(-38.0, 4.5, 3.4); // Clinic
    connectPathTo(-21.5, 32.0); // Market
    connectPathTo(21.5, 24.5); // Sunny Park
    connectPathTo(35.0, 27.5, 2.8); // Waterfront Park
    connectPathTo(HARBOR_BAY_START_X, 1.5, 3.6); // East Harbor Promenade

    // --- East Crystal Ocean Bay + Sandy Beach Shoreline ---
    const sandMat = track(new THREE.MeshStandardMaterial({ color: '#F0DCB7', roughness: 0.92 }));
    const oceanMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#2DAEE8',
        emissive: '#0B6AA8',
        emissiveIntensity: 0.14,
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        normalMap: pbrLib.waterNormalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
      })
    );

    const beachStrip = new THREE.Mesh(track(new THREE.BoxGeometry(6.5, 0.03, 130)), sandMat);
    beachStrip.position.set(HARBOR_BAY_START_X - 1.2, 0.012, 0);
    beachStrip.receiveShadow = true;
    scene.add(beachStrip);

    const oceanPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(115, 240)), oceanMat);
    oceanPlane.rotation.x = -Math.PI / 2;
    oceanPlane.position.set(HARBOR_BAY_START_X + 57.0, 0.045, 0);
    oceanPlane.receiveShadow = true;
    scene.add(oceanPlane);

    // Foam shoreline shimmer strips along harbor coast
    const foamMat = track(
      new THREE.MeshStandardMaterial({
        color: '#D8F5FF',
        emissive: '#BAE8FF',
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.55,
      })
    );
    const shoreFoam = new THREE.Mesh(track(new THREE.PlaneGeometry(1.1, 136)), foamMat);
    shoreFoam.rotation.x = -Math.PI / 2;
    shoreFoam.position.set(HARBOR_BAY_START_X + 0.3, 0.052, 0);
    scene.add(shoreFoam);

    // --- Winding Sparkling Stream feeding Waterfront Splash Lake ---
    const riverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(34.0, 0, -40.0),
      new THREE.Vector3(31.5, 0, -18.0),
      new THREE.Vector3(28.5, 0, 1.5),
      new THREE.Vector3(31.5, 0, 16.5),
      new THREE.Vector3(35.0, 0, 27.5),
    ]);

    const buildRibbonGeometry = (
      curve: THREE.CatmullRomCurve3,
      halfWidth: number,
      yPos: number,
      segs: number
    ) => {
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

    const riverBank = new THREE.Mesh(buildRibbonGeometry(riverCurve, 2.7, 0.015, 72), sandMat);
    riverBank.receiveShadow = true;
    scene.add(riverBank);

    const streamMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#4CC2F4',
        emissive: '#218AD6',
        emissiveIntensity: 0.16,
        roughness: 0.07,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        normalMap: pbrLib.waterNormalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const riverStream = new THREE.Mesh(buildRibbonGeometry(riverCurve, 2.0, 0.036, 72), streamMat);
    riverStream.receiveShadow = true;
    scene.add(riverStream);

    const highlightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#BCEEFF',
        emissive: '#9EDDFF',
        emissiveIntensity: 0.34,
        roughness: 0.1,
        transparent: true,
        opacity: 0.5,
      })
    );
    const riverHighlight = new THREE.Mesh(
      buildRibbonGeometry(riverCurve, 0.45, 0.042, 72),
      highlightMat
    );
    scene.add(riverHighlight);

    // --- Wooden Timber Materials (Bridges + Harbor Pier + Waterfront Boardwalk) ---
    const bridgeWoodMat = track(
      new THREE.MeshStandardMaterial({
        color: '#D8B498',
        map: pbrLib.woodMap,
        bumpMap: pbrLib.woodBump,
        bumpScale: 0.045,
        roughness: 0.72,
      })
    );
    const bridgeRailMat = track(new THREE.MeshStandardMaterial({ color: '#7D4B2A', roughness: 0.68 }));

    const buildArchBridge = (bx: number, bz: number, rotY: number) => {
      const bGrp = new THREE.Group();
      bGrp.position.set(bx, 0, bz);
      bGrp.rotation.y = rotY;
      const plankGeo = track(new THREE.BoxGeometry(0.5, 0.15, 2.8));
      for (let i = -6; i <= 6; i++) {
        const t = i / 6;
        const archY = 0.3 * (1 - t * t) + 0.08;
        const plank = new THREE.Mesh(plankGeo, bridgeWoodMat);
        plank.position.set(i * 0.48, archY, 0);
        plank.rotation.z = -t * 0.14;
        plank.castShadow = !isSoftwareGl;
        plank.receiveShadow = true;
        bGrp.add(plank);
      }
      const postGeo = track(new THREE.CylinderGeometry(0.075, 0.085, 0.9, 8));
      const railGeo = track(new THREE.BoxGeometry(5.9, 0.1, 0.1));
      for (const sideZ of [-1.28, 1.28]) {
        for (const postX of [-2.7, 0, 2.7]) {
          const t = postX / 2.8;
          const post = new THREE.Mesh(postGeo, bridgeRailMat);
          post.position.set(postX, 0.48 + 0.26 * (1 - t * t), sideZ);
          post.castShadow = !isSoftwareGl;
          bGrp.add(post);
        }
        const rail = new THREE.Mesh(railGeo, bridgeRailMat);
        rail.position.set(0, 0.98, sideZ);
        rail.castShadow = !isSoftwareGl;
        bGrp.add(rail);
      }
      scene.add(bGrp);
    };
    buildArchBridge(28.5, 1.5, 0); // East Harbor Promenade Bridge over creek
    buildArchBridge(29.8, -14.2, -0.2); // North-East Café Trail Bridge
    buildArchBridge(31.2, 16.5, 0.28); // Sunny Park -> Waterfront Bridge

    // --- Central Plaza Two-Tier Fountain ---
    const fountainGroup = new THREE.Group();
    const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#EAF2FC', roughness: 0.56 }));
    const waterMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#5CC3F2',
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        normalMap: pbrLib.waterNormalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
      })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.24, metalness: 0.78 })
    );

    const basin = new THREE.Mesh(track(new THREE.CylinderGeometry(2.3, 2.55, 0.6, 28)), stoneMat);
    basin.position.y = 0.3;
    basin.castShadow = true;
    basin.receiveShadow = true;
    const water = new THREE.Mesh(track(new THREE.CylinderGeometry(2.05, 2.05, 0.12, 28)), waterMat);
    water.position.y = 0.56;
    const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.55, 1.4, 18)), stoneMat);
    spire.position.y = 0.95;
    spire.castShadow = true;
    const upperBowl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.05, 0.65, 0.28, 24)),
      stoneMat
    );
    upperBowl.position.y = 1.55;
    upperBowl.castShadow = true;
    const upperSpire = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.18, 0.26, 0.75, 14)),
      stoneMat
    );
    upperSpire.position.y = 2.0;
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 16, 16)), goldMat);
    finial.position.y = 2.48;
    fountainGroup.add(basin, water, spire, upperBowl, upperSpire, finial);
    scene.add(fountainGroup);

    // --- Waterfront Splash Park District (x: 35.0, z: 27.5) ---
    const waterfrontGroup = new THREE.Group();
    waterfrontGroup.position.set(35.0, 0, 27.5);
    const wfPoolRim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(6.8, 7.2, 0.32, 32)),
      stoneMat
    );
    wfPoolRim.position.y = 0.16;
    wfPoolRim.receiveShadow = true;
    const wfWater = new THREE.Mesh(
      track(new THREE.CylinderGeometry(6.2, 6.2, 0.12, 32)),
      waterMat
    );
    wfWater.position.y = 0.28;
    const wfDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.2, 0.2, 4.6)),
      bridgeWoodMat
    );
    wfDeck.position.set(-5.8, 0.1, 2.6);
    wfDeck.receiveShadow = true;
    wfDeck.castShadow = !isSoftwareGl;

    // Colorful Blue & Coral Water Slide Tower
    const slideBlueMat = track(
      new THREE.MeshPhysicalMaterial({ color: '#0EA5E9', roughness: 0.2, clearcoat: 0.85 })
    );
    const slideCoralMat = track(
      new THREE.MeshPhysicalMaterial({ color: '#F09B9D', roughness: 0.24, clearcoat: 0.7 })
    );
    const slideTower = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 3.2, 1.5)), bridgeWoodMat);
    slideTower.position.set(3.2, 1.6, -4.4);
    slideTower.castShadow = !isSoftwareGl;
    const slideChute = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.48, 0.56, 4.8, 14, 1, true, 0, Math.PI)),
      slideBlueMat
    );
    slideChute.rotation.z = Math.PI;
    slideChute.rotation.x = 0.65;
    slideChute.position.set(2.2, 1.65, -2.5);
    slideChute.castShadow = !isSoftwareGl;
    const splashArch = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.4, 0.16, 10, 24, Math.PI)),
      slideCoralMat
    );
    splashArch.position.set(-1.5, 0.3, 0);
    splashArch.rotation.y = 0.5;
    waterfrontGroup.add(wfPoolRim, wfWater, wfDeck, slideTower, slideChute, splashArch);

    // Colorful Poolside Umbrellas & Lounge Mats
    [-4.2, -7.2].forEach((ux, idx) => {
      const pole = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8)),
        stoneMat
      );
      pole.position.set(ux, 1.3, 2.6);
      const canopy = new THREE.Mesh(
        track(new THREE.ConeGeometry(1.35, 0.55, 8)),
        idx === 0 ? slideCoralMat : slideBlueMat
      );
      canopy.position.set(ux, 2.45, 2.6);
      canopy.castShadow = !isSoftwareGl;
      waterfrontGroup.add(pole, canopy);
    });
    scene.add(waterfrontGroup);

    // --- East Harbor Pier, Lighthouse & Bobbing Sailboat (x: 47.0, z: 1.5) ---
    const harborGroup = new THREE.Group();
    const pierDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(15.5, 0.32, 5.4)),
      bridgeWoodMat
    );
    pierDeck.position.set(44.5, 0.34, 1.5);
    pierDeck.castShadow = !isSoftwareGl;
    pierDeck.receiveShadow = true;
    harborGroup.add(pierDeck);

    // Timber pilings & mooring bollards
    const pilingGeo = track(new THREE.CylinderGeometry(0.22, 0.24, 1.6, 10));
    const bollardMat = track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.55 }));
    for (let px = 39.5; px <= 51.5; px += 3.0) {
      for (const pz of [-0.95, 3.95]) {
        const piling = new THREE.Mesh(pilingGeo, bridgeRailMat);
        piling.position.set(px, 0.25, pz);
        piling.castShadow = !isSoftwareGl;
        const bollard = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.14, 0.16, 0.36, 10)),
          bollardMat
        );
        bollard.position.set(px, 0.64, pz);
        harborGroup.add(piling, bollard);
      }
    }

    // Coastal Red & White Striped Lighthouse
    const lhGroup = new THREE.Group();
    lhGroup.position.set(42.5, 0, -7.8);
    const lhBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.1, 2.5, 0.8, 16)), stoneMat);
    lhBase.position.y = 0.4;
    lhBase.receiveShadow = true;
    const lhRedMat = track(new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.52 }));
    const lhWhiteMat = track(new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: 0.48 }));
    const lhGlassMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFF6BA',
        emissive: '#FFE066',
        emissiveIntensity: 1.5,
        roughness: 0.15,
      })
    );
    const segHeights = [1.8, 1.7, 1.6, 1.5];
    let curY = 0.8;
    segHeights.forEach((sh, idx) => {
      const rBot = 1.45 - idx * 0.18;
      const rTop = 1.45 - (idx + 1) * 0.18;
      const seg = new THREE.Mesh(
        track(new THREE.CylinderGeometry(rTop, rBot, sh, 16)),
        idx % 2 === 0 ? lhWhiteMat : lhRedMat
      );
      seg.position.y = curY + sh / 2;
      seg.castShadow = !isSoftwareGl;
      lhGroup.add(seg);
      curY += sh;
    });
    const lhGallery = new THREE.Mesh(track(new THREE.CylinderGeometry(1.05, 0.95, 0.28, 16)), bollardMat);
    lhGallery.position.y = curY + 0.14;
    const lhBeacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 0.62, 0.95, 14)), lhGlassMat);
    lhBeacon.position.y = curY + 0.72;
    const lhRoof = new THREE.Mesh(track(new THREE.ConeGeometry(0.88, 0.95, 14)), lhRedMat);
    lhRoof.position.y = curY + 1.65;
    lhGroup.add(lhBase, lhGallery, lhBeacon, lhRoof);
    harborGroup.add(lhGroup);

    // Animated Docked Sailboat bobbing beside Pier
    const sailboatGroup = new THREE.Group();
    sailboatGroup.position.set(53.2, 0.08, 7.6);
    sailboatGroup.rotation.y = -0.35;
    const hull = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.75, 5.4)), lhWhiteMat);
    hull.position.y = 0.35;
    hull.castShadow = !isSoftwareGl;
    const stripeHull = new THREE.Mesh(track(new THREE.BoxGeometry(2.26, 0.22, 5.45)), slideBlueMat);
    stripeHull.position.y = 0.56;
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 10)), bridgeRailMat);
    mast.position.set(0, 2.7, -0.2);
    mast.castShadow = !isSoftwareGl;
    const mainSail = new THREE.Mesh(track(new THREE.ConeGeometry(1.65, 3.8, 3)), lhWhiteMat);
    mainSail.scale.set(0.18, 1, 1.35);
    mainSail.position.set(0, 3.0, 0.55);
    mainSail.castShadow = !isSoftwareGl;
    sailboatGroup.add(hull, stripeHull, mast, mainSail);
    harborGroup.add(sailboatGroup);
    scene.add(harborGroup);

    // Shared illuminated window material (lights up warmly at dusk & night)
    const winMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFF2C6',
        emissive: '#F8C96B',
        emissiveIntensity: 0.25,
        roughness: 0.18,
      })
    );
    const frameMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.45 }));

    // --- Multi-Part Animated-Cinema Architectural Building Builder ---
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

      const wallMat = track(
        new THREE.MeshStandardMaterial({
          color: opts.wallColor,
          map: pbrLib.stuccoMap,
          bumpMap: pbrLib.stuccoBump,
          bumpScale: 0.025,
          roughness: 0.74,
        })
      );
      const roofMat = track(
        new THREE.MeshStandardMaterial({
          color: opts.roofColor,
          bumpMap: pbrLib.roofTileBump,
          bumpScale: 0.05,
          roughness: 0.58,
        })
      );
      const trimMat = track(new THREE.MeshStandardMaterial({ color: opts.trimColor, roughness: 0.48 }));
      const doorMat = track(
        new THREE.MeshStandardMaterial({
          color: '#7A5438',
          map: pbrLib.woodMap,
          roughness: 0.65,
        })
      );

      // Two-step stone foundation plinth + molding cornice
      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w + 0.85, 0.34, opts.d + 0.85)),
        stoneMat
      );
      plinth.position.y = 0.17;
      plinth.receiveShadow = true;
      grp.add(plinth);

      const cornice = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w + 0.32, 0.2, opts.d + 0.32)),
        stoneMat
      );
      cornice.position.y = 0.34 + opts.h;
      grp.add(cornice);

      const walls = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w, opts.h, opts.d)),
        wallMat
      );
      walls.position.y = 0.34 + opts.h / 2;
      walls.castShadow = true;
      walls.receiveShadow = true;
      grp.add(walls);

      // Corner stone quoins for crisp architectural definition
      const quoinGeo = track(new THREE.BoxGeometry(0.32, opts.h, 0.32));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const quoin = new THREE.Mesh(quoinGeo, stoneMat);
          quoin.position.set(sx * (opts.w / 2 - 0.05), 0.34 + opts.h / 2, sz * (opts.d / 2 - 0.05));
          grp.add(quoin);
        }
      }

      if (opts.variant === 'station') {
        const flatRoof = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w + 0.9, 0.5, opts.d + 0.9)),
          roofMat
        );
        flatRoof.position.y = 0.34 + opts.h + 0.3;
        flatRoof.castShadow = true;
        const clockTower = new THREE.Mesh(
          track(new THREE.BoxGeometry(2.1, 2.5, 1.8)),
          wallMat
        );
        clockTower.position.set(0, 0.34 + opts.h + 1.5, 0);
        clockTower.castShadow = true;
        const clockFace = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 20)),
          winMat
        );
        clockFace.rotation.x = Math.PI / 2;
        clockFace.position.set(0, 0.34 + opts.h + 1.65, 0.92);
        const towerCap = new THREE.Mesh(track(new THREE.ConeGeometry(1.65, 1.45, 4)), roofMat);
        towerCap.rotation.y = Math.PI / 4;
        towerCap.position.set(0, 0.34 + opts.h + 3.45, 0);
        grp.add(flatRoof, clockTower, clockFace, towerCap);
      } else if (opts.variant === 'clinic') {
        const cap = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w + 0.6, 0.45, opts.d + 0.6)),
          roofMat
        );
        cap.position.y = 0.34 + opts.h + 0.25;
        const crossMat = track(
          new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.38 })
        );
        const crossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 1.35, 0.2)), crossMat);
        crossV.position.set(0, opts.h - 0.1, opts.d / 2 + 0.18);
        const crossH = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.4, 0.2)), crossMat);
        crossH.position.set(0, opts.h - 0.1, opts.d / 2 + 0.18);
        grp.add(cap, crossV, crossH);
      } else if (opts.variant === 'market') {
        const canopy = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w + 1.2, 0.4, opts.d + 1.6)),
          roofMat
        );
        canopy.position.set(0, 0.34 + opts.h + 0.22, 0.4);
        canopy.rotation.x = 0.12;
        canopy.castShadow = true;
        grp.add(canopy);
      } else {
        const roof = new THREE.Mesh(
          track(new THREE.ConeGeometry(Math.max(opts.w, opts.d) * 0.8, 2.6, 4)),
          roofMat
        );
        roof.position.y = 0.34 + opts.h + 1.35;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        grp.add(roof);
      }

      // Recessed framed entrance doorway & step
      const doorFrame = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.65, 2.35, 0.2)),
        frameMat
      );
      doorFrame.position.set(0, 1.48, opts.d / 2 + 0.04);
      const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 2.1, 0.18)), doorMat);
      door.position.set(0, 1.4, opts.d / 2 + 0.08);
      grp.add(doorFrame, door);

      // Mullioned multi-pane windows with stone sills & shutters
      [-opts.w * 0.31, opts.w * 0.31].forEach((wx) => {
        const winFrame = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.32, 1.28, 0.16)),
          frameMat
        );
        winFrame.position.set(wx, 2.15, opts.d / 2 + 0.04);
        const win = new THREE.Mesh(track(new THREE.BoxGeometry(1.08, 1.04, 0.18)), winMat);
        win.position.set(wx, 2.15, opts.d / 2 + 0.07);
        const sill = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.14, 0.28)), stoneMat);
        sill.position.set(wx, 1.48, opts.d / 2 + 0.12);
        grp.add(winFrame, win, sill);
      });

      const sign = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.64, 0.22)), trimMat);
      sign.position.set(0, opts.h - 0.2, opts.d / 2 + 0.14);
      grp.add(sign);

      if (opts.hasAwning) {
        const awning = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w * 0.8, 0.2, 1.45)),
          trimMat
        );
        awning.position.set(0, 2.75, opts.d / 2 + 0.68);
        awning.rotation.x = 0.22;
        awning.castShadow = true;
        grp.add(awning);
      }

      scene.add(grp);
    };

    // --- 6 Main Architectural District Landmarks at 2x Coordinates ---
    buildBuilding({
      x: -24.5,
      z: -20.8,
      rotY: 0.62,
      w: 6.8,
      h: 4.5,
      d: 5.4,
      wallColor: '#FFFFFF',
      roofColor: '#5799D2',
      trimColor: '#F8C96B',
    });

    buildBuilding({
      x: 24.5,
      z: -19.8,
      rotY: -0.62,
      w: 6.0,
      h: 4.0,
      d: 4.8,
      wallColor: '#FFF9F0',
      roofColor: '#F09B9D',
      trimColor: '#65BEA2',
      hasAwning: true,
    });

    buildBuilding({
      x: 22.8,
      z: 26.2,
      rotY: -2.4,
      w: 4.8,
      h: 3.4,
      d: 4.6,
      wallColor: '#FFEFD6',
      roofColor: '#65BEA2',
      trimColor: '#7666B3',
    });

    buildBuilding({
      x: 0,
      z: -39.5,
      rotY: 0,
      w: 10.2,
      h: 4.4,
      d: 5.4,
      wallColor: '#FFF4E0',
      roofColor: '#263448',
      trimColor: '#F8C96B',
      variant: 'station',
      hasAwning: true,
    });

    // Rail tracks & Express Train Car behind North Lingua Station
    const railMat = track(new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.35 }));
    for (const rz of [-43.8, -45.0]) {
      const trackBar = new THREE.Mesh(track(new THREE.BoxGeometry(58, 0.1, 0.14)), railMat);
      trackBar.position.set(0, 0.05, rz);
      scene.add(trackBar);
    }
    const trainCar = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.6, 1.9, 2.2)),
      track(new THREE.MeshPhysicalMaterial({ color: '#0E6398', roughness: 0.25, clearcoat: 0.8 }))
    );
    trainCar.position.set(-7.5, 1.15, -44.4);
    trainCar.castShadow = !isSoftwareGl;
    const trainStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.65, 0.35, 2.25)),
      goldMat
    );
    trainStripe.position.set(-7.5, 1.35, -44.4);
    scene.add(trainCar, trainStripe);

    buildBuilding({
      x: -39.8,
      z: 4.5,
      rotY: 1.57,
      w: 7.4,
      h: 4.5,
      d: 5.2,
      wallColor: '#FFFFFF',
      roofColor: '#5799D2',
      trimColor: '#65BEA2',
      variant: 'clinic',
    });

    buildBuilding({
      x: -22.8,
      z: 33.8,
      rotY: 2.42,
      w: 7.8,
      h: 3.7,
      d: 5.0,
      wallColor: '#FFEFD6',
      roofColor: '#F09B9D',
      trimColor: '#F8C96B',
      variant: 'market',
      hasAwning: true,
    });

    // --- Street Lamps along Main Boulevards ---
    const lampMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFF6D8',
        emissive: '#F8C96B',
        emissiveIntensity: 0.25,
        roughness: 0.2,
      })
    );
    const poleMat = track(new THREE.MeshStandardMaterial({ color: '#263448', roughness: 0.52, metalness: 0.45 }));
    const lampCoords: [number, number][] = [
      [-11.2, -9.2],
      [11.2, -9.2],
      [11.5, 12.2],
      [-10.5, 15.8],
      [0, -21.5],
      [-21.5, 2.2],
      [21.5, 1.5],
      [35.2, 1.5],
      [35.5, 20.5],
      [0, 23.5],
    ];
    lampCoords.forEach(([lx, lz]) => {
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.11, 3.1, 8)), poleMat);
      pole.position.set(lx, 1.55, lz);
      pole.castShadow = !isSoftwareGl;
      const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 10, 10)), lampMat);
      bulb.position.set(lx, 3.2, lz);
      scene.add(pole, bulb);
    });

    // --- InstancedMesh Stylized Trees across 2x Town Perimeter (leaving East Harbor Bay clear) ---
    const treePositions: [number, number, number][] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const r = 51.2 + (i % 5) * 4.5;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      if (tx > HARBOR_BAY_START_X - 4.0) continue; // Keep ocean bay open!
      treePositions.push([tx, 0, tz]);
    }
    treePositions.push(
      [14.5, 0, 29.0],
      [27.5, 0, 14.0],
      [-32.5, 0, 24.5],
      [-33.5, 0, -17.5],
      [32.5, 0, -28.0],
      [-14.5, 0, -28.0]
    );

    const trunkGeo = track(new THREE.CylinderGeometry(0.24, 0.34, 1.8, 8));
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#8A5A3C', roughness: 0.9 }));
    const canopyGeo = track(new THREE.SphereGeometry(1.35, 14, 12));
    const canopyMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.78 }));

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
    trunks.castShadow = !isSoftwareGl;
    canopies.castShadow = !isSoftwareGl;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const treeGreens = ['#65BEA2', '#52B788', '#74C69D', '#80C997'];
    treePositions.forEach(([tx, , tz], idx) => {
      const s = 0.9 + (idx % 5) * 0.1;
      dummy.position.set(tx, 0.9 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 2.35 * s, tz);
      dummy.scale.set(s, s * 1.12, s);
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

    // --- InstancedMesh Flower Beds & Park Meadow Clusters ---
    const flowerCoords: [number, number][] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + 0.1;
      if (Math.abs(Math.sin(a)) < 0.18 && Math.cos(a) > 0) continue;
      flowerCoords.push([Math.cos(a) * 12.6, Math.sin(a) * 12.6]);
    }
    const clusterCenters: [number, number, number][] = [
      [22.0, 21.0, 22],
      [32.0, 20.5, 18],
      [-31.2, 10.5, 16],
      [-26.5, -13.5, 14],
      [-12.5, -29.0, 12],
      [-14.5, 25.0, 12],
      [34.5, -4.5, 14],
    ];
    clusterCenters.forEach(([cx, cz, count], cIdx) => {
      for (let i = 0; i < count; i++) {
        const ang = i * 2.39996 + cIdx;
        const rad = 0.7 + Math.sqrt(i + 1) * 0.62;
        flowerCoords.push([cx + Math.cos(ang) * rad, cz + Math.sin(ang) * rad]);
      }
    });

    const leafGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 7));
    const leafMat = track(new THREE.MeshStandardMaterial({ color: '#4EA874', roughness: 0.85 }));
    const petalGeo = track(new THREE.DodecahedronGeometry(0.18, 0));
    const petalMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6 }));

    const flowerLeaves = new THREE.InstancedMesh(leafGeo, leafMat, flowerCoords.length);
    const flowerPetals = new THREE.InstancedMesh(petalGeo, petalMat, flowerCoords.length);
    const flowerPalette = ['#F09B9D', '#F8C96B', '#BA9CE8', '#FF85A1', '#7FD8BE', '#FFFFFF'];

    flowerCoords.forEach(([fx, fz], idx) => {
      const sc = 0.85 + (idx % 4) * 0.14;
      dummy.position.set(fx, 0.04, fz);
      dummy.rotation.set(0, idx * 0.8, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      flowerLeaves.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(fx, 0.22 * sc, fz);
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

    // --- Interactive 3D Vocabulary Props (18 click/proximity targets) ---
    const propHitTargets: THREE.Object3D[] = [];
    const propVisuals: {
      def: WorldPropDefinition;
      beacon: THREE.Mesh;
      beaconMat: THREE.MeshStandardMaterial;
    }[] = [];

    const propWoodMat = track(new THREE.MeshStandardMaterial({ color: '#A36B43', roughness: 0.78 }));
    const propBlueMat = track(new THREE.MeshStandardMaterial({ color: '#5799D2', roughness: 0.52 }));
    const propCoralMat = track(new THREE.MeshStandardMaterial({ color: '#F09B9D', roughness: 0.58 }));
    const propMintMat = track(new THREE.MeshStandardMaterial({ color: '#65BEA2', roughness: 0.52 }));
    const propWhiteMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.48 }));
    const proxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const proxyGeo = track(new THREE.BoxGeometry(1.6, 2.2, 1.6));
    const beaconGeo = track(new THREE.OctahedronGeometry(0.2, 0));

    WORLD_PROPS.forEach((prop) => {
      const pGrp = new THREE.Group();
      const baseY = prop.zoneId === 'harbor' && prop.x > HARBOR_BAY_START_X ? 0.46 : 0;
      pGrp.position.set(prop.x, baseY, prop.z);

      const basePedestal = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.48, 0.56, 0.14, 14)),
        stoneMat
      );
      basePedestal.position.y = 0.07;
      basePedestal.receiveShadow = true;
      pGrp.add(basePedestal);

      if (prop.kind === 'mailbox' || prop.kind === 'ticket-kiosk' || prop.kind === 'clock-post') {
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 1.2, 0.44)), propBlueMat);
        post.position.y = 0.7;
        post.castShadow = true;
        const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 0.18, 0.54)), goldMat);
        cap.position.y = 1.35;
        pGrp.add(post, cap);
      } else if (prop.kind === 'fruit-crate' || prop.kind === 'coffee-cart' || prop.kind === 'scale-stall') {
        const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.68, 0.68)), propWoodMat);
        crate.position.y = 0.48;
        crate.castShadow = true;
        const itemA = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 10, 10)), goldMat);
        itemA.position.set(-0.2, 0.92, 0.06);
        const itemB = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 10, 10)), propCoralMat);
        itemB.position.set(0.2, 0.92, -0.06);
        pGrp.add(crate, itemA, itemB);
      } else if (prop.kind === 'first-aid' || prop.kind === 'ambulance-cone') {
        const box = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.64, 0.48)), propWhiteMat);
        box.position.y = 0.46;
        box.castShadow = true;
        const plusV = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.38, 0.52)), propCoralMat);
        plusV.position.y = 0.5;
        const plusH = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.13, 0.52)), propCoralMat);
        plusH.position.y = 0.5;
        pGrp.add(box, plusV, plusH);
      } else if (prop.kind === 'flower-bed') {
        const planter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.52, 0.46, 0.4, 12)), propWoodMat);
        planter.position.y = 0.34;
        const bush = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 10, 8)), propMintMat);
        bush.position.y = 0.68;
        const flower = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 8, 8)), propCoralMat);
        flower.position.set(0, 1.04, 0);
        pGrp.add(planter, bush, flower);
      } else if (prop.kind === 'splash-fountain' || prop.kind === 'boardwalk-sign') {
        const buoy = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.11, 10, 18)), propCoralMat);
        buoy.position.y = 0.62;
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.15, 0.85, 10)), propBlueMat);
        post.position.y = 0.5;
        pGrp.add(post, buoy);
      } else if (prop.kind === 'lighthouse-plaque' || prop.kind === 'sailboat-helm') {
        const helmPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 10)), propWoodMat);
        helmPost.position.y = 0.52;
        const wheel = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.06, 8, 16)), goldMat);
        wheel.position.set(0, 1.0, 0.12);
        pGrp.add(helmPost, wheel);
      } else {
        const stand = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.84, 0.44)), propWoodMat);
        stand.position.y = 0.55;
        stand.castShadow = true;
        const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.78, 0.48, 0.12)), propMintMat);
        board.position.set(0, 1.12, 0);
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
      beacon.position.y = 1.78;
      pGrp.add(beacon);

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
    const markerGeo = track(new THREE.OctahedronGeometry(0.26, 0));
    const markerMat = track(
      new THREE.MeshStandardMaterial({
        color: '#F8C96B',
        emissive: '#F8C96B',
        emissiveIntensity: 0.48,
        roughness: 0.2,
        metalness: 0.4,
      })
    );
    const npcHitGeo = track(new THREE.CylinderGeometry(0.85, 0.85, 2.5, 8));

    NPC_STATIONS.forEach((npc) => {
      const rig = buildStylizedCharacter(npc.appearance);
      rig.root.position.set(npc.x, 0, npc.z);
      rig.root.rotation.y = npc.rotY;
      scene.add(rig.root);

      const npcHitMesh = new THREE.Mesh(npcHitGeo, proxyMat);
      npcHitMesh.position.set(npc.x, 1.25, npc.z);
      npcHitMesh.layers.set(1);
      npcHitMesh.userData.npcId = npc.id;
      scene.add(npcHitMesh);
      propHitTargets.push(npcHitMesh);

      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.set(npc.x, 2.55, npc.z);
      scene.add(marker);

      npcRigs.push({ id: npc.id, rig, marker, x: npc.x, z: npc.z, pose: npc.pose });
    });

    // --- Weather Particle System ---
    const PARTICLE_COUNT = 260;
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 60;
      particlePositions[i * 3 + 1] = Math.random() * 15 + 0.5;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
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

    // --- Living Ecosystem: Expanded Ring Boulevard, Dual Eco-Shuttles, Songbirds & Butterflies ---
    buildBoulevardRoad(scene, track, pbrLib.roadMap);
    const townShuttleA = buildTownShuttle(scene, track, isSoftwareGl, {
      initialAngle: 0.25,
      bodyColor: '#65BEA2',
    });
    const townShuttleB = buildTownShuttle(scene, track, isSoftwareGl, {
      initialAngle: Math.PI + 0.25,
      bodyColor: '#5799D2',
    });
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

    const padBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.85, 0.28, 8)), padDeckMat);
    padBase.position.y = 0.14;
    padBase.receiveShadow = true;
    padBase.castShadow = !isSoftwareGl;

    const padStep = new THREE.Mesh(track(new THREE.CylinderGeometry(1.75, 1.95, 0.16, 8)), padCautionMat);
    padStep.position.y = 0.34;
    padStep.receiveShadow = true;

    const padEnergyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.1, 0.06, 10, 32)),
      padCyanGlowMat
    );
    padEnergyRing.rotation.x = Math.PI / 2;
    padEnergyRing.position.y = 0.3;

    const bollardGeo = track(new THREE.CylinderGeometry(0.1, 0.12, 0.72, 8));
    const bollardTopGeo = track(new THREE.SphereGeometry(0.11, 8, 8));
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const bx = Math.cos(ang) * 2.2;
      const bz = Math.sin(ang) * 2.2;
      const post = new THREE.Mesh(bollardGeo, padDeckMat);
      post.position.set(bx, 0.5, bz);
      const top = new THREE.Mesh(bollardTopGeo, padCyanGlowMat);
      top.position.set(bx, 0.9, bz);
      launchPadGroup.add(post, top);
    }

    const gantryTower = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 3.3, 0.32)), padDeckMat);
    gantryTower.position.set(-1.15, 1.85, -0.9);
    gantryTower.castShadow = !isSoftwareGl;
    const gantryArm = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.18, 0.24)), padCautionMat);
    gantryArm.position.set(-0.62, 2.85, -0.45);
    gantryArm.rotation.y = -0.45;
    launchPadGroup.add(gantryTower, gantryArm);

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
      track(new THREE.CylinderGeometry(2.8, 2.8, 3.8, 10)),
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

    const vBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.4, 2.75, 0.28, 12)), padDeckMat);
    vBase.position.y = 0.14;
    vBase.receiveShadow = true;
    vBase.castShadow = !isSoftwareGl;

    const vStep = new THREE.Mesh(track(new THREE.CylinderGeometry(1.7, 1.9, 0.16, 12)), padCautionMat);
    vStep.position.y = 0.34;
    vStep.receiveShadow = true;

    const vEnergyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.05, 0.06, 10, 32)),
      voiceEmeraldGlowMat
    );
    vEnergyRing.rotation.x = Math.PI / 2;
    vEnergyRing.position.y = 0.3;

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const bx = Math.cos(ang) * 2.1;
      const bz = Math.sin(ang) * 2.1;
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
      track(new THREE.CylinderGeometry(2.8, 2.8, 3.8, 10)),
      proxyMat
    );
    voiceHitBox.position.y = 1.9;
    voiceHitBox.layers.set(1);
    voiceHitBox.userData.voicePad = true;
    propHitTargets.push(voiceHitBox);

    voicePadGroup.add(vBase, vStep, vEnergyRing, voiceDockedRocket, voiceBeacon, voiceHitBox);
    scene.add(voicePadGroup);

    // --- 3D Zombie Defense Outpost Gate (South Clearing) ---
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

    const zBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.85, 0.26, 8)), padDeckMat);
    zBase.position.y = 0.13;
    zBase.receiveShadow = true;
    zBase.castShadow = !isSoftwareGl;

    const zEnergyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.1, 0.06, 10, 32)),
      zombieLimeGlowMat
    );
    zEnergyRing.rotation.x = Math.PI / 2;
    zEnergyRing.position.y = 0.28;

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
      track(new THREE.CylinderGeometry(2.8, 2.8, 3.8, 10)),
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
    playerRig.root.position.set(0, 0, 5.5);
    playerRig.root.rotation.y = Math.PI;
    scene.add(playerRig.root);
    playerRigRef.current = playerRig;

    const shadowTex = createContactShadowTexture();
    const pShadowGeo = track(new THREE.PlaneGeometry(1.15, 1.15));
    const pShadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
      })
    );
    const playerShadow = new THREE.Mesh(pShadowGeo, pShadowMat);
    playerShadow.rotation.x = -Math.PI / 2;
    playerShadow.position.set(0, 0.04, 5.5);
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
    let camHeightOffset = 6.2;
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
          velocityY = 6.4;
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
        camHeightOffset = 6.2;
      },
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
      if (e.code === 'Space' && playerY <= 0.01) {
        e.preventDefault();
        velocityY = 6.4;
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
        camHeightOffset = THREE.MathUtils.clamp(camHeightOffset - dy * 0.025, 4.0, 9.6);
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

      // --- Dynamic Animated-Cinema Day / Sunset / Night Sky & Lighting ---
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
        _skyZenithTarget.set('#5C4D8C');
        _skyHorizonTarget.set('#FFB884');
        _hemiSkyTarget.set('#FFB997');
        _hemiGroundTarget.set('#6D6859');
        _sunTarget.set('#FFAD6E');
        sun.intensity = THREE.MathUtils.damp(sun.intensity, 1.55, 3, delta);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.65, 3, delta);
        cloudMat.color.lerp(_skyTarget, Math.min(1, delta * 2));
        winMat.emissiveIntensity = THREE.MathUtils.damp(winMat.emissiveIntensity, 1.2, 3, delta);
        lampMat.emissiveIntensity = THREE.MathUtils.damp(lampMat.emissiveIntensity, 1.4, 3, delta);
        if (bloomPass) {
          bloomPass.enabled = effectiveTier === 'high' && !isSoftwareGl;
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.16, 3, delta);
        }
      } else if (phase === 'night') {
        _skyTarget.set('#142038');
        _skyZenithTarget.set('#0B1426');
        _skyHorizonTarget.set('#233B63');
        _hemiSkyTarget.set('#446094');
        _hemiGroundTarget.set('#203033');
        _sunTarget.set('#AFC9FF');
        sun.intensity = THREE.MathUtils.damp(sun.intensity, 0.85, 3, delta);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.5, 3, delta);
        cloudMat.color.lerp(_hemiSkyTarget, Math.min(1, delta * 2));
        winMat.emissiveIntensity = THREE.MathUtils.damp(winMat.emissiveIntensity, 1.65, 3, delta);
        lampMat.emissiveIntensity = THREE.MathUtils.damp(lampMat.emissiveIntensity, 1.9, 3, delta);
        if (bloomPass) {
          bloomPass.enabled = effectiveTier === 'high' && !isSoftwareGl;
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.25, 3, delta);
        }
      } else {
        _skyTarget.set('#7EC8FF');
        _skyZenithTarget.set('#2B8BE6');
        _skyHorizonTarget.set('#D2EEFF');
        _hemiSkyTarget.set('#9FD9FF');
        _hemiGroundTarget.set('#62BA78');
        _sunTarget.set('#FFF5DE');
        sun.intensity = THREE.MathUtils.damp(sun.intensity, 1.92, 3, delta);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.72, 3, delta);
        cloudMat.color.set('#FFFFFF');
        winMat.emissiveIntensity = THREE.MathUtils.damp(winMat.emissiveIntensity, 0.2, 3, delta);
        lampMat.emissiveIntensity = THREE.MathUtils.damp(lampMat.emissiveIntensity, 0.18, 3, delta);
        if (bloomPass) {
          bloomPass.enabled = false;
        }
      }

      if (!reducedMotionRef.current) {
        cloudGroup.rotation.y = elapsed * 0.008;
        streamMat.emissiveIntensity = 0.14 + Math.sin(elapsed * 2.1) * 0.04;
        highlightMat.opacity = 0.42 + Math.sin(elapsed * 2.8) * 0.14;
        flowerPetals.position.y = Math.sin(elapsed * 2.0) * 0.018;
        pbrLib.waterNormalMap.offset.y = -(elapsed * 0.075) % 1;
        pbrLib.waterNormalMap.offset.x = Math.sin(elapsed * 0.45) * 0.035;
        sailboatGroup.position.y = 0.08 + Math.sin(elapsed * 1.45) * 0.12;
        sailboatGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.045;
        lhBeacon.rotation.y = elapsed * 1.2;
      }

      townShuttleA.update(elapsed, delta, reducedMotionRef.current);
      townShuttleB.update(elapsed, delta, reducedMotionRef.current);
      const birdCount = effectiveTier === 'high' ? 10 : effectiveTier === 'medium' ? 6 : 3;
      birdFlock.update(elapsed, reducedMotionRef.current, birdCount);
      butterflies.update(elapsed, reducedMotionRef.current, effectiveTier !== 'low');

      const blendStep = Math.min(1, delta * 2.5);
      skyColor.lerp(_skyTarget, blendStep);
      skyUniforms.topColor.value.lerp(_skyZenithTarget, blendStep);
      skyUniforms.bottomColor.value.lerp(_skyHorizonTarget, blendStep);
      fog.color.copy(skyColor);
      if (phase === 'morning') {
        fog.color.set('#BDE6FF');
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
        particleMat.size = isRain ? 0.22 : 0.34;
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
                arr[idx] = pxCenter + (Math.random() - 0.5) * 44;
                arr[idx + 1] = 14 + Math.random() * 4;
                arr[idx + 2] = pzCenter + (Math.random() - 0.5) * 44;
              }
            } else {
              arr[idx] += Math.sin(elapsed * 0.9 + i) * delta * 0.65;
              arr[idx + 1] = 0.8 + (i % 7) * 0.34 + Math.sin(elapsed * 2.1 + i) * 0.35;
              arr[idx + 2] += Math.cos(elapsed * 0.8 + i) * delta * 0.65;
            }
          }
          posAttr.needsUpdate = true;
        }
      }

      // --- Player Movement & 2x World Bounds (with Harbor Pier Walkable Deck) ---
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
        const speed = isSprinting ? 10.6 : 6.4;

        if (isMoving) {
          const nx = moveX / Math.max(1, len);
          const nz = moveZ / Math.max(1, len);
          const cosY = Math.cos(camYawOffset);
          const sinY = Math.sin(camYawOffset);
          const worldDx = nx * cosY + nz * sinY;
          const worldDz = -nx * sinY + nz * cosY;

          let nextX = activePlayer.root.position.x + worldDx * speed * delta;
          let nextZ = activePlayer.root.position.z + worldDz * speed * delta;

          // Keep feet dry on coastline unless walking out onto the Harbor Pier boardwalk!
          const onHarborPier = nextZ >= -0.95 && nextZ <= 3.95 && nextX >= HARBOR_BAY_START_X - 2.0;
          if (onHarborPier) {
            nextX = Math.min(51.4, nextX);
            nextZ = THREE.MathUtils.clamp(nextZ, -0.85, 3.85);
          } else {
            if (nextX > HARBOR_BAY_START_X) {
              nextX = HARBOR_BAY_START_X;
            }
            const distFromCenter = Math.hypot(nextX, nextZ);
            if (distFromCenter > WORLD_PLAYABLE_RADIUS) {
              nextX = (nextX / distFromCenter) * WORLD_PLAYABLE_RADIUS;
              nextZ = (nextZ / distFromCenter) * WORLD_PLAYABLE_RADIUS;
            } else if (distFromCenter < 2.85 && distFromCenter > 0.001) {
              nextX = (nextX / distFromCenter) * 2.85;
              nextZ = (nextZ / distFromCenter) * 2.85;
            }
          }

          activePlayer.root.position.x = nextX;
          activePlayer.root.position.z = nextZ;

          const targetRot = Math.atan2(worldDx, worldDz);
          let diff = targetRot - activePlayer.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          activePlayer.root.rotation.y += diff * Math.min(1, delta * 12);
        }

        const standingOnPier =
          activePlayer.root.position.x > HARBOR_BAY_START_X - 2.0 &&
          activePlayer.root.position.z >= -1.0 &&
          activePlayer.root.position.z <= 4.0;
        const floorY = standingOnPier ? 0.5 : 0;

        if (playerY > floorY || velocityY > 0) {
          playerY += velocityY * delta;
          velocityY -= 16.5 * delta;
          if (playerY <= floorY) {
            playerY = floorY;
            velocityY = 0;
          }
        } else {
          playerY = floorY;
        }
        activePlayer.root.position.y = playerY;
        playerShadow.position.set(
          activePlayer.root.position.x,
          floorY + 0.04,
          activePlayer.root.position.z
        );

        animateCharacterRig(
          activePlayer,
          appearanceRef.current.pose,
          elapsed,
          isMoving,
          isSprinting,
          reducedMotionRef.current,
          delta
        );

        // Snap shadow frustum center to player (texel-quantized to prevent shimmer)
        const snapStep = 0.5;
        const sx = Math.round(activePlayer.root.position.x / snapStep) * snapStep;
        const sz = Math.round(activePlayer.root.position.z / snapStep) * snapStep;
        sun.target.position.set(sx, 0, sz);
        sun.position.set(sx + 22, 32, sz + 18);

        const camDist = 9.6;
        camTargetPos.set(
          activePlayer.root.position.x + Math.sin(camYawOffset) * camDist,
          camHeightOffset + playerY * 0.45,
          activePlayer.root.position.z + Math.cos(camYawOffset) * camDist
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPos.x, 7, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPos.y, 7, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetPos.z, 7, delta);
        lookTarget.set(
          activePlayer.root.position.x,
          1.25 + playerY * 0.5,
          activePlayer.root.position.z
        );
        camera.lookAt(lookTarget);

        // Nearest NPC check
        let bestNpc: NpcId | null = null;
        let bestNpcDist = 3.8;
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
        let bestPropDist = 3.4;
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

        const distPad = Math.hypot(
          activePlayer.root.position.x - SPACE_LAUNCH_PAD_POS.x,
          activePlayer.root.position.z - SPACE_LAUNCH_PAD_POS.z
        );
        currentNearLaunchPad = distPad < 4.3;

        const distVoicePad = Math.hypot(
          activePlayer.root.position.x - VOICE_LAUNCH_PAD_POS.x,
          activePlayer.root.position.z - VOICE_LAUNCH_PAD_POS.z
        );
        currentNearVoicePad = distVoicePad < 4.3;

        const distZombieGate = Math.hypot(
          activePlayer.root.position.x - ZOMBIE_GATE_POS.x,
          activePlayer.root.position.z - ZOMBIE_GATE_POS.z
        );
        currentNearZombieGate = distZombieGate < 4.3;

        if (elapsed - lastReportTime > 0.08) {
          lastReportTime = elapsed;
          const zone = resolveNearestZone(activePlayer.root.position.x, activePlayer.root.position.z);
          const statusAction =
            playerY > floorY + 0.08 ? 'jump' : isMoving ? (isSprinting ? 'run' : 'walk') : 'idle';
          onWorldUpdateRef.current({
            x: activePlayer.root.position.x,
            z: activePlayer.root.position.z,
            yaw: camYawOffset,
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
          reducedMotionRef.current,
          delta
        );
        if (!reducedMotionRef.current) {
          n.marker.position.y = 2.55 + Math.sin(elapsed * 3.0 + idx) * 0.14;
          n.marker.rotation.y = elapsed * 1.6;
        }
      });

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

      propVisuals.forEach((pv, idx) => {
        const discovered = discoveredPropsRef.current.has(pv.def.id);
        pv.beaconMat.color.set(discovered ? '#65BEA2' : '#5799D2');
        pv.beaconMat.emissive.set(discovered ? '#65BEA2' : '#5799D2');
        if (!reducedMotionRef.current) {
          pv.beacon.position.y = 1.78 + Math.sin(elapsed * 2.6 + idx * 0.7) * 0.11;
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
