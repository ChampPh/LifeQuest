import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SafeImage } from './SafeImage';
import { STITCH_IMAGES } from '../data/assets';
import { animateCharacterRig, buildStylizedCharacter, type CharacterRig } from '../three/characterBuilder';
import { createContactShadowTexture, detectSoftwareWebGL, isWebGLAvailable } from '../three/webglUtils';
import type { CharacterAppearance } from '../types/game';

interface CharacterStudioCanvasProps {
  appearance: CharacterAppearance;
  turntableAngleDeg: number;
  zoomPercent: number;
  reducedMotion: boolean;
}

export function CharacterStudioCanvas({
  appearance,
  turntableAngleDeg,
  zoomPercent,
  reducedMotion,
}: CharacterStudioCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());

  const appearanceRef = useRef(appearance);
  const targetAngleRef = useRef((turntableAngleDeg * Math.PI) / 180);
  const targetZoomRef = useRef(zoomPercent);
  const reducedMotionRef = useRef(reducedMotion);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigRef = useRef<CharacterRig | null>(null);

  useEffect(() => {
    appearanceRef.current = appearance;
    if (sceneRef.current && rigRef.current) {
      const currentRotY = rigRef.current.root.rotation.y;
      sceneRef.current.remove(rigRef.current.root);
      rigRef.current.dispose();
      const nextRig = buildStylizedCharacter(appearance);
      nextRig.root.rotation.y = currentRotY;
      sceneRef.current.add(nextRig.root);
      rigRef.current = nextRig;
    }
  }, [appearance]);

  useEffect(() => {
    targetAngleRef.current = (turntableAngleDeg * Math.PI) / 180;
  }, [turntableAngleDeg]);

  useEffect(() => {
    targetZoomRef.current = zoomPercent;
  }, [zoomPercent]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || webglFailed) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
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

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, 1.35, 3.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.92, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight('#E8F2FF', '#F8C96B', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF6E5', 1.65);
    keyLight.position.set(3.2, 5.2, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 15;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.5;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#65BEA2', 0.75);
    rimLight.position.set(-3, 3.5, -3.2);
    scene.add(rimLight);

    // Turntable pedestal & contact shadow
    const pedestalGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.12, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.45,
      metalness: 0.06,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.06;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ringGeo = new THREE.TorusGeometry(0.96, 0.02, 10, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#5799D2',
      roughness: 0.35,
      metalness: 0.3,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.005;
    scene.add(ring);

    const shadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.012;
    scene.add(shadowPlane);

    // Initial character rig
    const rig = buildStylizedCharacter(appearanceRef.current);
    rig.root.rotation.y = targetAngleRef.current;
    scene.add(rig.root);
    rigRef.current = rig;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const baseDir = new THREE.Vector3();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (rigRef.current) {
        rigRef.current.root.rotation.y = THREE.MathUtils.damp(
          rigRef.current.root.rotation.y,
          targetAngleRef.current,
          8,
          delta
        );
        animateCharacterRig(
          rigRef.current,
          appearanceRef.current.pose,
          elapsed,
          false,
          false,
          reducedMotionRef.current
        );
      }

      // Smooth zoom adjustment keeping OrbitControls direction
      const desiredDist = THREE.MathUtils.mapLinear(targetZoomRef.current, 80, 130, 4.3, 2.55);
      baseDir.copy(camera.position).sub(controls.target);
      const currentDist = baseDir.length();
      if (currentDist > 0.001) {
        const nextDist = THREE.MathUtils.damp(currentDist, desiredDist, 8, delta);
        baseDir.normalize().multiplyScalar(nextDist);
        camera.position.copy(controls.target).add(baseDir);
      }

      controls.update();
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
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [webglFailed]);

  if (webglFailed) {
    return (
      <div className="relative w-full h-full min-h-[280px] flex items-center justify-center">
        <SafeImage
          src={STITCH_IMAGES.explorerFull}
          alt="ตัวอย่างตัวละคร 3 มิติเต็มตัว"
          className="w-[260px] md:w-[320px] h-[300px] md:h-[400px] object-cover object-top rounded-2xl shadow-xl border-2 border-surface-container-low"
          fallbackIcon="face"
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-label="มุมมองตัวละคร 3 มิติแบบหมุนได้ 360 องศา"
      className="w-full h-[270px] md:h-[430px] cursor-grab active:cursor-grabbing"
    />
  );
}
