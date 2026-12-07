import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SafeImage } from './SafeImage';
import { STITCH_IMAGES } from '../data/assets';
import { animateCharacterRig, buildStylizedCharacter, type CharacterRig } from '../three/characterBuilder';
import { createContactShadowTexture, detectSoftwareWebGL, isWebGLAvailable } from '../three/webglUtils';
import type { CharacterAppearance, NpcId } from '../types/game';

export interface PlayerWorldState {
  x: number;
  z: number;
  zoneName: string;
  nearestNpc: NpcId | null;
  statusAction: 'idle' | 'walk' | 'run' | 'jump';
}

export interface WorldControlsApi {
  setVirtualInput: (dx: number, dz: number) => void;
  setSprint: (sprinting: boolean) => void;
  triggerJump: () => void;
  teleportTo: (x: number, z: number) => void;
}

interface LinguaTownCanvasProps {
  appearance: CharacterAppearance;
  reducedMotion: boolean;
  onWorldUpdate: (state: PlayerWorldState) => void;
  onInteractNpc: (npcId: NpcId) => void;
  controlsApiRef: React.MutableRefObject<WorldControlsApi | null>;
}

const NPC_STATIONS: {
  id: NpcId;
  x: number;
  z: number;
  rotY: number;
  appearance: CharacterAppearance;
}[] = [
  {
    id: 'emma',
    x: -7.6,
    z: -5.4,
    rotY: 0.65,
    appearance: {
      hairStyle: 'ponytail',
      hairColor: '#8A5438',
      hairLength: 75,
      bodyType: 'balanced',
      height: 105,
      faceExpression: 'cheerful',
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
    x: 8.2,
    z: -4.8,
    rotY: -0.65,
    appearance: {
      hairStyle: 'wavy',
      hairColor: '#263448',
      hairLength: 45,
      bodyType: 'athletic',
      height: 106,
      faceExpression: 'smile',
      skinTone: '#DF9F70',
      outfitStyle: 'casual',
      outfitColor: '#7666B3',
      shoeStyle: 'sneakers',
      accessory: 'cap',
      pose: 'idle',
    },
  },
  {
    id: 'maya',
    x: 7.4,
    z: 6.4,
    rotY: -2.4,
    appearance: {
      hairStyle: 'twintails',
      hairColor: '#263448',
      hairLength: 70,
      bodyType: 'balanced',
      height: 100,
      faceExpression: 'cheerful',
      skinTone: '#F2C19B',
      outfitStyle: 'adventurer',
      outfitColor: '#F8C96B',
      shoeStyle: 'boots',
      accessory: 'backpack',
      pose: 'cheer',
    },
  },
];

function resolveZoneName(x: number, z: number): string {
  if (x < -3 && z < -2) return 'Word Academy';
  if (x > 3 && z < -1.5) return 'Cozy Café';
  if (x > 2 && z > 2.5) return 'Sunny Park';
  return 'Welcome Plaza';
}

export function LinguaTownCanvas({
  appearance,
  reducedMotion,
  onWorldUpdate,
  onInteractNpc,
  controlsApiRef,
}: LinguaTownCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());

  const appearanceRef = useRef(appearance);
  const reducedMotionRef = useRef(reducedMotion);
  const onWorldUpdateRef = useRef(onWorldUpdate);
  const onInteractNpcRef = useRef(onInteractNpc);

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
    onWorldUpdateRef.current = onWorldUpdate;
    onInteractNpcRef.current = onInteractNpc;
  }, [onWorldUpdate, onInteractNpc]);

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
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const skyColor = new THREE.Color('#DDF0FF');
    scene.background = skyColor;
    scene.fog = new THREE.Fog('#DDF0FF', 26, 62);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 120);
    camera.position.set(0, 6.2, 11.5);

    // Warm morning sun + cool sky hemisphere fill
    const hemi = new THREE.HemisphereLight('#B4DCFF', '#7FC997', 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF3D6', 1.6);
    sun.position.set(16, 24, 14);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 60;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -22;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // --- Ground & Plaza ---
    const grassGeo = track(new THREE.CircleGeometry(65, 48));
    const grassMat = track(
      new THREE.MeshStandardMaterial({ color: '#9BD6A2', roughness: 0.92, metalness: 0.0 })
    );
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    scene.add(grass);

    // Welcome Plaza Stone Disc
    const plazaGeo = track(new THREE.CylinderGeometry(8.2, 8.4, 0.06, 40));
    const plazaMat = track(
      new THREE.MeshStandardMaterial({ color: '#FFF4E0', roughness: 0.85, metalness: 0.02 })
    );
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);

    const plazaRingGeo = track(new THREE.RingGeometry(7.7, 8.2, 48));
    const plazaRingMat = track(
      new THREE.MeshStandardMaterial({
        color: '#E2CBB0',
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

    // Footpaths leading to Academy, Cafe, Park
    const pathMat = track(
      new THREE.MeshStandardMaterial({ color: '#F3E5CE', roughness: 0.86 })
    );
    const buildPath = (x: number, z: number, len: number, rotY: number) => {
      const pGeo = track(new THREE.BoxGeometry(2.4, 0.04, len));
      const p = new THREE.Mesh(pGeo, pathMat);
      p.position.set(x, 0.025, z);
      p.rotation.y = rotY;
      p.receiveShadow = true;
      scene.add(p);
    };
    buildPath(-5.5, -5.2, 10, 0.78);
    buildPath(5.5, -4.8, 10, -0.82);
    buildPath(4.8, 5.2, 10, 0.78);

    // --- Center Plaza Fountain (Composite 4-part landmark) ---
    const fountainGroup = new THREE.Group();
    const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#E8F2FF', roughness: 0.6 }));
    const waterMat = track(
      new THREE.MeshStandardMaterial({ color: '#5799D2', roughness: 0.15, metalness: 0.2 })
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

    // --- Helper to build stylized Lingua Town Buildings ---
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
    }) => {
      const grp = new THREE.Group();
      grp.position.set(opts.x, 0, opts.z);
      grp.rotation.y = opts.rotY;

      const wallMat = track(new THREE.MeshStandardMaterial({ color: opts.wallColor, roughness: 0.78 }));
      const roofMat = track(new THREE.MeshStandardMaterial({ color: opts.roofColor, roughness: 0.65 }));
      const trimMat = track(new THREE.MeshStandardMaterial({ color: opts.trimColor, roughness: 0.5 }));
      const doorMat = track(new THREE.MeshStandardMaterial({ color: '#7A5438', roughness: 0.7 }));
      const winMat = track(
        new THREE.MeshStandardMaterial({
          color: '#FFF2C6',
          emissive: '#F8C96B',
          emissiveIntensity: 0.35,
          roughness: 0.2,
        })
      );

      // Foundation plinth
      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w + 0.4, 0.25, opts.d + 0.4)),
        stoneMat
      );
      plinth.position.y = 0.125;
      plinth.receiveShadow = true;
      grp.add(plinth);

      // Main walls
      const walls = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w, opts.h, opts.d)),
        wallMat
      );
      walls.position.y = 0.25 + opts.h / 2;
      walls.castShadow = true;
      walls.receiveShadow = true;
      grp.add(walls);

      // Pitched Roof
      const roof = new THREE.Mesh(
        track(new THREE.ConeGeometry(Math.max(opts.w, opts.d) * 0.78, 2.2, 4)),
        roofMat
      );
      roof.position.y = 0.25 + opts.h + 1.1;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      grp.add(roof);

      // Door
      const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.85, 0.15)), doorMat);
      door.position.set(0, 1.18, opts.d / 2 + 0.05);
      grp.add(door);

      // Windows
      [-opts.w * 0.3, opts.w * 0.3].forEach((wx) => {
        const win = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.9, 0.15)), winMat);
        win.position.set(wx, 1.85, opts.d / 2 + 0.05);
        grp.add(win);
      });

      // Signboard above door
      const sign = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.55, 0.2)), trimMat);
      sign.position.set(0, opts.h - 0.35, opts.d / 2 + 0.12);
      grp.add(sign);

      if (opts.hasAwning) {
        const awning = new THREE.Mesh(
          track(new THREE.BoxGeometry(opts.w * 0.75, 0.18, 1.2)),
          trimMat
        );
        awning.position.set(0, 2.35, opts.d / 2 + 0.55);
        awning.rotation.x = 0.22;
        awning.castShadow = true;
        grp.add(awning);
      }

      scene.add(grp);
    };

    // 1. Word Academy (NW)
    buildBuilding({
      x: -11.5,
      z: -9.5,
      rotY: 0.62,
      w: 5.4,
      h: 3.8,
      d: 4.4,
      wallColor: '#FFFFFF',
      roofColor: '#5799D2',
      trimColor: '#F8C96B',
    });

    // 2. Cozy Café (NE)
    buildBuilding({
      x: 11.5,
      z: -9.0,
      rotY: -0.62,
      w: 4.8,
      h: 3.3,
      d: 4.0,
      wallColor: '#FFF9F0',
      roofColor: '#F09B9D',
      trimColor: '#65BEA2',
      hasAwning: true,
    });

    // 3. Sunny Park Gazebo / Ranger Station (SE)
    buildBuilding({
      x: 11.0,
      z: 9.5,
      rotY: -2.4,
      w: 3.6,
      h: 2.8,
      d: 3.6,
      wallColor: '#FFEFD6',
      roofColor: '#65BEA2',
      trimColor: '#7666B3',
    });

    // --- InstancedMesh Stylized Trees around Sunny Park & Natural Perimeter ---
    const treePositions: [number, number, number][] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 21 + (i % 3) * 3.5;
      treePositions.push([Math.cos(a) * r, 0, Math.sin(a) * r]);
    }
    // Add Sunny Park trees
    treePositions.push([6.2, 0, 10.5], [12.5, 0, 4.8], [4.5, 0, 12.2], [-8.5, 0, 11.5], [-13.0, 0, 6.0]);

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

    // --- NPC Characters + Floating Quest Markers ---
    const npcRigs: { id: NpcId; rig: CharacterRig; marker: THREE.Mesh; x: number; z: number }[] = [];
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

    NPC_STATIONS.forEach((npc) => {
      const rig = buildStylizedCharacter(npc.appearance);
      rig.root.position.set(npc.x, 0, npc.z);
      rig.root.rotation.y = npc.rotY;
      scene.add(rig.root);

      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.set(npc.x, 2.35, npc.z);
      scene.add(marker);

      npcRigs.push({ id: npc.id, rig, marker, x: npc.x, z: npc.z });
    });

    // --- Player Character + Contact Shadow ---
    const playerRig = buildStylizedCharacter(appearanceRef.current);
    playerRig.root.position.set(0, 0, 3.6);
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
    playerShadow.position.set(0, 0.04, 3.6);
    scene.add(playerShadow);
    disposables.push(shadowTex);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // --- Input State ---
    const keys: Record<string, boolean> = {};
    let virtualDx = 0;
    let virtualDz = 0;
    let virtualSprint = false;
    let velocityY = 0;
    let playerY = 0;
    let currentNearestNpc: NpcId | null = null;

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
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
      if (e.code === 'Space' && playerY <= 0.01) {
        e.preventDefault();
        velocityY = 6.2;
      }
      if (e.code === 'KeyE' && currentNearestNpc) {
        onInteractNpcRef.current(currentNearestNpc);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = Math.max(100, entry.contentRect.width);
        const nh = Math.max(100, entry.contentRect.height);
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const camTargetPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    let frameId = 0;
    let disposed = false;
    let lastReportTime = 0;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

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
        const speed = isSprinting ? 7.8 : 4.6;

        if (isMoving) {
          const nx = moveX / Math.max(1, len);
          const nz = moveZ / Math.max(1, len);
          let nextX = activePlayer.root.position.x + nx * speed * delta;
          let nextZ = activePlayer.root.position.z + nz * speed * delta;

          // Keep inside playable Lingua Town circle (radius 16.5) & away from center fountain (radius 2.2)
          const distFromCenter = Math.hypot(nextX, nextZ);
          if (distFromCenter > 16.5) {
            nextX = (nextX / distFromCenter) * 16.5;
            nextZ = (nextZ / distFromCenter) * 16.5;
          } else if (distFromCenter < 2.25 && distFromCenter > 0.001) {
            nextX = (nextX / distFromCenter) * 2.25;
            nextZ = (nextZ / distFromCenter) * 2.25;
          }

          activePlayer.root.position.x = nextX;
          activePlayer.root.position.z = nextZ;

          // Smoothly face movement direction
          const targetRot = Math.atan2(nx, nz);
          let diff = targetRot - activePlayer.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          activePlayer.root.rotation.y += diff * Math.min(1, delta * 12);
        }

        // Jump & Gravity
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

        // Smooth 3rd-person chase camera
        camTargetPos.set(
          activePlayer.root.position.x,
          5.8 + playerY * 0.4,
          activePlayer.root.position.z + 8.6
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPos.x, 6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPos.y, 6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetPos.z, 6, delta);
        lookTarget.set(
          activePlayer.root.position.x,
          1.15 + playerY * 0.5,
          activePlayer.root.position.z
        );
        camera.lookAt(lookTarget);

        // Detect nearest NPC
        let bestNpc: NpcId | null = null;
        let bestDist = 3.8;
        for (const n of npcRigs) {
          const d = Math.hypot(activePlayer.root.position.x - n.x, activePlayer.root.position.z - n.z);
          if (d < bestDist) {
            bestDist = d;
            bestNpc = n.id;
          }
        }
        currentNearestNpc = bestNpc;

        // Throttle React HUD state updates (~12Hz)
        if (elapsed - lastReportTime > 0.08) {
          lastReportTime = elapsed;
          const statusAction =
            playerY > 0.05 ? 'jump' : isMoving ? (isSprinting ? 'run' : 'walk') : 'idle';
          onWorldUpdateRef.current({
            x: activePlayer.root.position.x,
            z: activePlayer.root.position.z,
            zoneName: resolveZoneName(activePlayer.root.position.x, activePlayer.root.position.z),
            nearestNpc: bestNpc,
            statusAction,
          });
        }
      }

      // Animate NPCs & floating quest markers
      npcRigs.forEach((n, idx) => {
        animateCharacterRig(
          n.rig,
          idx === 0 ? 'wave' : idx === 2 ? 'cheer' : 'idle',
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

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        frameId = window.setTimeout(() => {
          if (!disposed) frameId = requestAnimationFrame(tick);
        }, 80);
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
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (playerRigRef.current) {
        scene.remove(playerRigRef.current.root);
        playerRigRef.current.dispose();
        playerRigRef.current = null;
      }
      npcRigs.forEach((n) => n.rig.dispose());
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
