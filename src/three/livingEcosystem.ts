import * as THREE from 'three';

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
 * Circular Scenic Boulevard Road surrounding the 7 districts cleanly at r = 27.0
 */
export function buildBoulevardRoad(
  scene: THREE.Scene,
  track: TrackFn,
  roadTexture: THREE.Texture
) {
  const innerR = 25.7;
  const outerR = 28.3;
  const segs = 96;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    positions.push(cos * innerR, 0.022, sin * innerR);
    positions.push(cos * outerR, 0.022, sin * outerR);
    uvs.push(t * 16, 0);
    uvs.push(t * 16, 1);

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
      roughness: 0.78,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Subtle cream stone outer & inner curbs
  const curbMat = track(new THREE.MeshStandardMaterial({ color: '#E4D8C4', roughness: 0.85 }));
  const innerCurb = new THREE.Mesh(
    track(new THREE.RingGeometry(innerR - 0.18, innerR, 96)),
    curbMat
  );
  innerCurb.rotation.x = -Math.PI / 2;
  innerCurb.position.y = 0.026;
  const outerCurb = new THREE.Mesh(
    track(new THREE.RingGeometry(outerR, outerR + 0.18, 96)),
    curbMat
  );
  outerCurb.rotation.x = -Math.PI / 2;
  outerCurb.position.y = 0.026;
  scene.add(innerCurb, outerCurb);
}

/**
 * Composite 10-part Electric Town Eco-Shuttle cruising the scenic loop boulevard
 */
export function buildTownShuttle(
  scene: THREE.Scene,
  track: TrackFn,
  isSoftwareGl: boolean
): TownShuttleRig {
  const root = new THREE.Group();

  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#65BEA2',
      roughness: 0.25,
      metalness: 0.15,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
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
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.22, 3.2)), darkMetalMat);
  chassis.position.y = 0.34;
  chassis.castShadow = !isSoftwareGl;
  root.add(chassis);

  // 2. Lower hull
  const lowerBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.65, 3.15)), bodyMat);
  lowerBody.position.y = 0.76;
  lowerBody.castShadow = !isSoftwareGl;
  root.add(lowerBody);

  // 3. Panoramic Cabin Glass
  const cabinGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.62, 2.7)), glassMat);
  cabinGlass.position.y = 1.38;
  root.add(cabinGlass);

  // 4. Rounded Roof Canopy + Solar Strip
  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 0.16, 2.9)), creamMat);
  roof.position.y = 1.74;
  roof.castShadow = !isSoftwareGl;
  const solarPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.06, 2.1)), darkMetalMat);
  solarPanel.position.y = 1.84;
  root.add(roof, solarPanel);

  // 5. Front & Back Bumpers + Lights (facing +Z local)
  const frontBumper = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.18, 0.16)), creamMat);
  frontBumper.position.set(0, 0.42, 1.58);
  root.add(frontBumper);

  const headGeo = track(new THREE.SphereGeometry(0.11, 10, 10));
  for (const lx of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(lx, 0.68, 1.59);
    const tl = new THREE.Mesh(headGeo, taillightMat);
    tl.position.set(lx, 0.68, -1.59);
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
  const signBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.14, 0.08)), signMat);
  signBar.position.set(0, 1.66, 1.46);
  root.add(signBar);

  // 7. Four Rotating Wheels with Cream Rims
  const wheelGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14));
  const rimGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 10));
  const wheelCoords: [number, number][] = [
    [-0.78, 1.02],
    [0.78, 1.02],
    [-0.78, -1.02],
    [0.78, -1.02],
  ];
  const wheels: THREE.Group[] = [];
  wheelCoords.forEach(([wx, wz]) => {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.32, wz);
    const tire = new THREE.Mesh(wheelGeo, darkMetalMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(rimGeo, creamMat);
    rim.rotation.z = Math.PI / 2;
    wGrp.add(tire, rim);
    root.add(wGrp);
    wheels.push(wGrp);
  });

  scene.add(root);

  let orbitAngle = 0.2;
  const radius = 27.0;

  return {
    root,
    update: (_elapsed, delta, reducedMotion) => {
      // Gentle slowdown briefly near North Station (-PI/2)
      const stationDiff = Math.abs(Math.atan2(Math.sin(orbitAngle + Math.PI / 2), Math.cos(orbitAngle + Math.PI / 2)));
      const speedFactor = stationDiff < 0.18 ? 0.35 : 1.0;
      const angularSpeed = (reducedMotion ? 0.04 : 0.16) * speedFactor;
      orbitAngle += delta * angularSpeed;

      const x = Math.cos(orbitAngle) * radius;
      const z = Math.sin(orbitAngle) * radius;
      root.position.set(x, 0, z);
      // Tangent heading along counterclockwise circle
      root.rotation.y = Math.atan2(-Math.sin(orbitAngle), Math.cos(orbitAngle));

      const wheelSpin = delta * speedFactor * (reducedMotion ? 1.2 : 5.2);
      for (const w of wheels) {
        w.rotation.x += wheelSpin;
      }
    },
  };
}

/**
 * Flock of Composite 5-part Songbirds gliding over Lingua Town & River
 */
export function buildSongbirdFlock(scene: THREE.Scene, track: TrackFn): BirdFlockRig {
  const group = new THREE.Group();
  const bodyGeo = track(new THREE.ConeGeometry(0.11, 0.42, 7));
  bodyGeo.rotateX(Math.PI / 2);
  const headGeo = track(new THREE.SphereGeometry(0.08, 8, 8));
  const beakGeo = track(new THREE.ConeGeometry(0.035, 0.11, 5));
  beakGeo.rotateX(Math.PI / 2);
  const wingGeo = track(new THREE.BoxGeometry(0.42, 0.025, 0.16));
  wingGeo.translate(0.21, 0, 0);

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

  for (let i = 0; i < 7; i++) {
    const birdMat = track(
      new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.65 })
    );
    const bRoot = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, birdMat);
    const head = new THREE.Mesh(headGeo, birdMat);
    head.position.set(0, 0.04, 0.22);
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.set(0, 0.03, 0.31);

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
      radiusX: 11 + (i % 3) * 5.5,
      radiusZ: 9 + ((i + 1) % 3) * 5.0,
      baseY: 7.4 + (i % 4) * 1.25,
      speed: 0.22 + (i % 3) * 0.05,
      phase: i * 1.15,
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
        const x = Math.cos(t) * b.radiusX + 3.0;
        const z = Math.sin(t * 1.15) * b.radiusZ;
        const y = b.baseY + Math.sin(t * 2.0) * 0.65;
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
 * Fluttering Blossom Meadow & Sunny Park Butterflies
 */
export function buildButterflyGroup(scene: THREE.Scene, track: TrackFn): ButterflyRig {
  const group = new THREE.Group();
  const wingGeo = track(new THREE.PlaneGeometry(0.18, 0.15));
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
    [20.2, 1.2],
    [19.5, -2.0],
    [13.0, 11.8],
    [15.4, 12.6],
    [-17.8, 6.2],
  ];

  for (let i = 0; i < 10; i++) {
    const [cx, cz] = anchorCenters[i % anchorCenters.length];
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
      })
    );
    const root = new THREE.Group();
    const wingL = new THREE.Mesh(wingGeo, mat);
    wingL.position.x = 0.08;
    const wingR = new THREE.Mesh(wingGeo, mat);
    wingR.position.x = -0.08;
    root.add(wingL, wingR);
    group.add(root);

    butterflies.push({
      root,
      wingL,
      wingR,
      cx: cx + ((i % 3) - 1) * 1.2,
      cz: cz + ((i % 2) - 0.5) * 1.4,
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
          bf.cx + Math.cos(t) * 1.1,
          0.95 + Math.sin(t * 2.3) * 0.28,
          bf.cz + Math.sin(t * 1.3) * 1.1
        );
        bf.root.rotation.y = -t;
        const flap = reducedMotion ? 0.4 : 0.3 + Math.abs(Math.sin(elapsed * 12 + idx)) * 0.85;
        bf.wingL.rotation.y = flap;
        bf.wingR.rotation.y = -flap;
      });
    },
  };
}
