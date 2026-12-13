import * as THREE from 'three';
import {
  RING_ROAD_CENTER_R,
  RING_ROAD_INNER_R,
  RING_ROAD_OUTER_R,
} from '../data/worldConfig';

type TrackFn = <T extends { dispose: () => void }>(item: T) => T;

export interface TownShuttleRig {
  root: THREE.Group;
  update: (elapsed: number, delta: number, reducedMotion: boolean) => void;
}

export interface BirdFlockRig {
  group: THREE.Group;
  update: (elapsed: number, reducedMotion: boolean, activeCount: number) => void;
}

export interface ButterflyRig {
  group: THREE.Group;
  update: (elapsed: number, reducedMotion: boolean, visible: boolean) => void;
}

/**
 * Circular Scenic Boulevard Road surrounding the expanded 2x districts cleanly at r = 46.1m
 */
export function buildBoulevardRoad(
  scene: THREE.Scene,
  track: TrackFn,
  roadTexture: THREE.Texture
) {
  const innerR = RING_ROAD_INNER_R;
  const outerR = RING_ROAD_OUTER_R;
  const segs = 144;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    positions.push(cos * innerR, 0.025, sin * innerR);
    positions.push(cos * outerR, 0.025, sin * outerR);
    uvs.push(t * 28, 0);
    uvs.push(t * 28, 1);

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const roadGeo = track(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();

  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTexture,
      roughness: 0.76,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Cream granite inner & outer curbs
  const curbMat = track(new THREE.MeshStandardMaterial({ color: '#EAE0CF', roughness: 0.82 }));
  const innerCurb = new THREE.Mesh(
    track(new THREE.RingGeometry(innerR - 0.28, innerR, 144)),
    curbMat
  );
  innerCurb.rotation.x = -Math.PI / 2;
  innerCurb.position.y = 0.03;
  const outerCurb = new THREE.Mesh(
    track(new THREE.RingGeometry(outerR, outerR + 0.28, 144)),
    curbMat
  );
  outerCurb.rotation.x = -Math.PI / 2;
  outerCurb.position.y = 0.03;
  scene.add(innerCurb, outerCurb);

  // Crisp pedestrian crosswalk stripes at North Station, West Clinic, South Gate, East Harbor
  const stripeMat = track(
    new THREE.MeshStandardMaterial({ color: '#FFFDF7', roughness: 0.68 })
  );
  const stripeGeo = track(new THREE.BoxGeometry(3.4, 0.014, 0.42));
  const crosswalkAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  crosswalkAngles.forEach((ang) => {
    const cwGroup = new THREE.Group();
    const cx = Math.cos(ang) * RING_ROAD_CENTER_R;
    const cz = Math.sin(ang) * RING_ROAD_CENTER_R;
    cwGroup.position.set(cx, 0.032, cz);
    cwGroup.rotation.y = -ang;
    for (let s = -2; s <= 2; s++) {
      const bar = new THREE.Mesh(stripeGeo, stripeMat);
      bar.position.z = s * 0.72;
      cwGroup.add(bar);
    }
    scene.add(cwGroup);
  });
}

/**
 * Composite 10-part Electric Town Eco-Shuttle cruising the expanded scenic loop boulevard
 */
export function buildTownShuttle(
  scene: THREE.Scene,
  track: TrackFn,
  isSoftwareGl: boolean,
  options?: { initialAngle?: number; bodyColor?: string }
): TownShuttleRig {
  const root = new THREE.Group();

  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: options?.bodyColor || '#65BEA2',
      roughness: 0.22,
      metalness: 0.14,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    })
  );
  const creamMat = track(
    new THREE.MeshStandardMaterial({ color: '#FFF7E8', roughness: 0.45, metalness: 0.08 })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: '#263448', roughness: 0.4, metalness: 0.65 })
  );
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#BEE6FF',
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 0.72,
      clearcoat: 1.0,
    })
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFF9D8',
      emissive: '#FFE896',
      emissiveIntensity: 1.45,
      roughness: 0.2,
    })
  );
  const taillightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FF758F',
      emissive: '#FF4D6D',
      emissiveIntensity: 1.15,
      roughness: 0.2,
    })
  );

  // 1. Chassis
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.65, 0.22, 3.4)), darkMetalMat);
  chassis.position.y = 0.34;
  chassis.castShadow = !isSoftwareGl;
  root.add(chassis);

  // 2. Lower hull
  const lowerBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.66, 3.35)), bodyMat);
  lowerBody.position.y = 0.76;
  lowerBody.castShadow = !isSoftwareGl;
  root.add(lowerBody);

  // 3. Panoramic Cabin Glass
  const cabinGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 0.64, 2.85)), glassMat);
  cabinGlass.position.y = 1.38;
  root.add(cabinGlass);

  // 4. Rounded Roof Canopy + Solar Strip
  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.16, 3.05)), creamMat);
  roof.position.y = 1.76;
  roof.castShadow = !isSoftwareGl;
  const solarPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 0.06, 2.2)), darkMetalMat);
  solarPanel.position.y = 1.86;
  root.add(roof, solarPanel);

  // 5. Front & Back Bumpers + Lights (facing +Z local)
  const frontBumper = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.18, 0.16)), creamMat);
  frontBumper.position.set(0, 0.42, 1.68);
  root.add(frontBumper);

  const headGeo = track(new THREE.SphereGeometry(0.11, 10, 10));
  for (const lx of [-0.55, 0.55]) {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(lx, 0.68, 1.69);
    const tl = new THREE.Mesh(headGeo, taillightMat);
    tl.position.set(lx, 0.68, -1.69);
    root.add(hl, tl);
  }

  // 6. Destination Sign Strip
  const signMat = track(
    new THREE.MeshStandardMaterial({
      color: '#F8C96B',
      emissive: '#F8C96B',
      emissiveIntensity: 0.9,
    })
  );
  const signBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 0.14, 0.08)), signMat);
  signBar.position.set(0, 1.68, 1.54);
  root.add(signBar);

  // 7. Four Rotating Wheels with Cream Rims
  const wheelGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 16));
  const rimGeo = track(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 12));
  const wheelCoords: [number, number][] = [
    [-0.82, 1.08],
    [0.82, 1.08],
    [-0.82, -1.08],
    [0.82, -1.08],
  ];
  const wheels: THREE.Group[] = [];
  wheelCoords.forEach(([wx, wz]) => {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.34, wz);
    const tire = new THREE.Mesh(wheelGeo, darkMetalMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(rimGeo, creamMat);
    rim.rotation.z = Math.PI / 2;
    wGrp.add(tire, rim);
    root.add(wGrp);
    wheels.push(wGrp);
  });

  scene.add(root);

  let orbitAngle = options?.initialAngle ?? 0.2;
  const radius = RING_ROAD_CENTER_R;

  return {
    root,
    update: (_elapsed, delta, reducedMotion) => {
      // Gentle slowdown near North Station (-PI/2) and East Harbor Pier (0)
      const stationDiff = Math.abs(
        Math.atan2(Math.sin(orbitAngle + Math.PI / 2), Math.cos(orbitAngle + Math.PI / 2))
      );
      const harborDiff = Math.abs(Math.atan2(Math.sin(orbitAngle), Math.cos(orbitAngle)));
      const speedFactor = stationDiff < 0.14 || harborDiff < 0.14 ? 0.4 : 1.0;
      const angularSpeed = (reducedMotion ? 0.03 : 0.1) * speedFactor;
      orbitAngle += delta * angularSpeed;

      const x = Math.cos(orbitAngle) * radius;
      const z = Math.sin(orbitAngle) * radius;
      root.position.set(x, 0, z);
      root.rotation.y = Math.atan2(-Math.sin(orbitAngle), Math.cos(orbitAngle));

      const wheelSpin = delta * speedFactor * (reducedMotion ? 1.2 : 6.0);
      for (const w of wheels) {
        w.rotation.x += wheelSpin;
      }
    },
  };
}

/**
 * Flock of Composite 5-part Songbirds gliding over Expanded Lingua Town, Lake & Harbor
 */
export function buildSongbirdFlock(scene: THREE.Scene, track: TrackFn): BirdFlockRig {
  const group = new THREE.Group();
  const bodyGeo = track(new THREE.ConeGeometry(0.12, 0.44, 7));
  bodyGeo.rotateX(Math.PI / 2);
  const headGeo = track(new THREE.SphereGeometry(0.085, 8, 8));
  const beakGeo = track(new THREE.ConeGeometry(0.036, 0.12, 5));
  beakGeo.rotateX(Math.PI / 2);
  const wingGeo = track(new THREE.BoxGeometry(0.45, 0.025, 0.17));
  wingGeo.translate(0.225, 0, 0);

  const beakMat = track(new THREE.MeshStandardMaterial({ color: '#F8C96B', roughness: 0.4 }));
  const palette = ['#FFFFFF', '#76B5FF', '#F5B8C6', '#FFE59E'];

  const birds: {
    root: THREE.Group;
    wingL: THREE.Group;
    wingR: THREE.Group;
    radiusX: number;
    radiusZ: number;
    baseY: number;
    speed: number;
    phase: number;
  }[] = [];

  for (let i = 0; i < 10; i++) {
    const birdMat = track(
      new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.65 })
    );
    const bRoot = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, birdMat);
    const head = new THREE.Mesh(headGeo, birdMat);
    head.position.set(0, 0.04, 0.23);
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.set(0, 0.03, 0.32);

    const wingL = new THREE.Group();
    wingL.position.set(0.05, 0.03, 0);
    const wingLMesh = new THREE.Mesh(wingGeo, birdMat);
    wingL.add(wingLMesh);

    const wingR = new THREE.Group();
    wingR.position.set(-0.05, 0.03, 0);
    const wingRMesh = new THREE.Mesh(wingGeo, birdMat);
    wingRMesh.scale.x = -1;
    wingR.add(wingRMesh);

    bRoot.add(body, head, beak, wingL, wingR);
    group.add(bRoot);

    birds.push({
      root: bRoot,
      wingL,
      wingR,
      radiusX: 18 + (i % 4) * 6.5,
      radiusZ: 15 + ((i + 1) % 4) * 6.0,
      baseY: 9.2 + (i % 4) * 1.4,
      speed: 0.16 + (i % 3) * 0.04,
      phase: i * 0.85,
    });
  }

  scene.add(group);

  return {
    group,
    update: (elapsed, reducedMotion, activeCount) => {
      birds.forEach((b, idx) => {
        b.root.visible = idx < activeCount;
        if (!b.root.visible) return;
        const t = elapsed * (reducedMotion ? b.speed * 0.25 : b.speed) + b.phase;
        const x = Math.cos(t) * b.radiusX + 8.0;
        const z = Math.sin(t * 1.15) * b.radiusZ;
        const y = b.baseY + Math.sin(t * 2.0) * 0.75;
        const dx = -Math.sin(t) * b.radiusX * b.speed;
        const dz = Math.cos(t * 1.15) * b.radiusZ * 1.15 * b.speed;

        b.root.position.set(x, y, z);
        b.root.rotation.y = Math.atan2(dx, dz);

        const flap = reducedMotion ? 0.15 : Math.sin(elapsed * 9.5 + idx * 1.4) * 0.58;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
      });
    },
  };
}

/**
 * Fluttering Blossom Meadow, Sunny Park & Waterfront Butterflies
 */
export function buildButterflyGroup(scene: THREE.Scene, track: TrackFn): ButterflyRig {
  const group = new THREE.Group();
  const wingGeo = track(new THREE.PlaneGeometry(0.2, 0.16));
  const colors = ['#FF9BB3', '#FFE066', '#9BF6FF', '#CDB4DB'];

  const butterflies: {
    root: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    cx: number;
    cz: number;
    phase: number;
  }[] = [];

  const anchorCenters: [number, number][] = [
    [22.5, 19.5],
    [26.2, 23.0],
    [32.0, 21.5],
    [-31.0, 10.0],
    [-19.5, -13.5],
    [17.5, -12.5],
  ];

  for (let i = 0; i < 14; i++) {
    const [cx, cz] = anchorCenters[i % anchorCenters.length];
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
      })
    );
    const root = new THREE.Group();
    const wingL = new THREE.Mesh(wingGeo, mat);
    wingL.position.x = 0.09;
    const wingR = new THREE.Mesh(wingGeo, mat);
    wingR.position.x = -0.09;
    root.add(wingL, wingR);
    group.add(root);

    butterflies.push({
      root,
      wingL,
      wingR,
      cx: cx + ((i % 3) - 1) * 1.6,
      cz: cz + ((i % 2) - 0.5) * 1.8,
      phase: i * 0.9,
    });
  }

  scene.add(group);

  return {
    group,
    update: (elapsed, reducedMotion, visible) => {
      group.visible = visible;
      if (!visible) return;
      butterflies.forEach((bf, idx) => {
        const t = elapsed * (reducedMotion ? 0.35 : 1.15) + bf.phase;
        bf.root.position.set(
          bf.cx + Math.cos(t) * 1.4,
          1.05 + Math.sin(t * 2.3) * 0.32,
          bf.cz + Math.sin(t * 1.3) * 1.4
        );
        bf.root.rotation.y = -t;
        const flap = reducedMotion ? 0.4 : 0.3 + Math.abs(Math.sin(elapsed * 12 + idx)) * 0.85;
        bf.wingL.rotation.y = flap;
        bf.wingR.rotation.y = -flap;
      });
    },
  };
}
