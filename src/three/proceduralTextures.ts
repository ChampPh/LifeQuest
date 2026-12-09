import * as THREE from 'three';

export interface ProceduralPbrLibrary {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  roadMap: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx, size };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralPbrLibrary(maxAnisotropy: number): ProceduralPbrLibrary {
  const allTextures: THREE.CanvasTexture[] = [];
  const register = (tex: THREE.CanvasTexture) => {
    allTextures.push(tex);
    return tex;
  };

  // 1. Lush Stylized Grass Meadow (Albedo + Micro-blade Bump)
  const grassC = makeCanvas(256);
  const grassB = makeCanvas(256);
  grassC.ctx.fillStyle = '#62BF74';
  grassC.ctx.fillRect(0, 0, 256, 256);
  grassB.ctx.fillStyle = '#808080';
  grassB.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const shade = i % 3 === 0 ? '#50AD63' : i % 3 === 1 ? '#74CF84' : '#58B66B';
    grassC.ctx.fillStyle = shade;
    grassC.ctx.fillRect(x, y, 3, 6);
    grassB.ctx.fillStyle = i % 2 === 0 ? '#9E9E9E' : '#646464';
    grassB.ctx.fillRect(x, y, 2, 5);
  }
  const grassMap = register(configureTexture(grassC.canvas, true, 18, 18, maxAnisotropy));
  const grassBump = register(configureTexture(grassB.canvas, false, 18, 18, maxAnisotropy));

  // 2. Warm Sandstone Cobblestone Plaza (Albedo + Mortar Bump)
  const cobC = makeCanvas(256);
  const cobB = makeCanvas(256);
  cobC.ctx.fillStyle = '#C9AE8A';
  cobC.ctx.fillRect(0, 0, 256, 256);
  cobB.ctx.fillStyle = '#383838';
  cobB.ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 8;
  const cellW = 256 / cols;
  const cellH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cellW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + 2;
      const y = r * cellH + 2;
      const w = cellW - 4;
      const h = cellH - 4;
      const tone = (r * 7 + c * 11) % 3;
      cobC.ctx.fillStyle = tone === 0 ? '#F3DFC1' : tone === 1 ? '#EAD1AD' : '#E2C59E';
      cobC.ctx.beginPath();
      cobC.ctx.roundRect(x, y, w, h, 5);
      cobC.ctx.fill();

      cobB.ctx.fillStyle = tone === 0 ? '#DFDFDF' : '#C8C8C8';
      cobB.ctx.beginPath();
      cobB.ctx.roundRect(x, y, w, h, 5);
      cobB.ctx.fill();
    }
  }
  const cobbleMap = register(configureTexture(cobC.canvas, true, 5, 5, maxAnisotropy));
  const cobbleBump = register(configureTexture(cobB.canvas, false, 5, 5, maxAnisotropy));

  // 3. Natural Oak Timber Grain (Albedo + Plank Groove Bump)
  const woodC = makeCanvas(256);
  const woodB = makeCanvas(256);
  woodC.ctx.fillStyle = '#B87C4F';
  woodC.ctx.fillRect(0, 0, 256, 256);
  woodB.ctx.fillStyle = '#B0B0B0';
  woodB.ctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 4; p++) {
    const py = p * 64;
    woodC.ctx.fillStyle = p % 2 === 0 ? '#B57749' : '#C18556';
    woodC.ctx.fillRect(0, py + 2, 256, 60);
    woodC.ctx.fillStyle = '#7C4B2A';
    woodC.ctx.fillRect(0, py, 256, 2);
    woodB.ctx.fillStyle = '#303030';
    woodB.ctx.fillRect(0, py, 256, 3);
    for (let g = 0; g < 14; g++) {
      woodC.ctx.fillStyle = 'rgba(90, 48, 22, 0.14)';
      woodC.ctx.fillRect(0, py + 6 + g * 4, 256, 1.5);
    }
  }
  const woodMap = register(configureTexture(woodC.canvas, true, 2, 2, maxAnisotropy));
  const woodBump = register(configureTexture(woodB.canvas, false, 2, 2, maxAnisotropy));

  // 4. Scalloped Roof Shingle Bump
  const roofB = makeCanvas(256);
  roofB.ctx.fillStyle = '#909090';
  roofB.ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    const xOff = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const cx = c * 32 + xOff;
      roofB.ctx.fillStyle = '#D4D4D4';
      roofB.ctx.beginPath();
      roofB.ctx.arc(cx + 16, y + 16, 14, 0, Math.PI, false);
      roofB.ctx.fill();
      roofB.ctx.strokeStyle = '#404040';
      roofB.ctx.lineWidth = 2;
      roofB.ctx.stroke();
    }
  }
  const roofTileBump = register(configureTexture(roofB.canvas, false, 3, 2, maxAnisotropy));

  // 5. Scenic Ring Boulevard Asphalt (Subtle Slate Gray + Dashed Line)
  const roadC = makeCanvas(256);
  roadC.ctx.fillStyle = '#536278';
  roadC.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    roadC.ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(20,30,45,0.07)';
    roadC.ctx.fillRect((i * 59) % 256, (i * 97) % 256, 2, 2);
  }
  // Subtle cream dashed lane divider horizontally across UV
  roadC.ctx.fillStyle = '#FFF0C2';
  for (let x = 8; x < 256; x += 48) {
    roadC.ctx.fillRect(x, 124, 24, 8);
  }
  const roadMap = register(configureTexture(roadC.canvas, true, 16, 1, maxAnisotropy));

  // 6. Seamless Animated Water Ripple Normal Map
  const watN = makeCanvas(256);
  const imgData = watN.ctx.createImageData(256, 256);
  const d = imgData.data;
  const twoPi = Math.PI * 2;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * twoPi;
      const v = (y / 256) * twoPi;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.25 +
        Math.cos(u * 5 - v * 4) * 0.16 +
        Math.sin(u * 7 + v) * 0.08;
      const dy =
        Math.sin(v * 4 + u * 2) * 0.25 +
        Math.cos(v * 6 - u * 3) * 0.16 +
        Math.cos(u * 2 + v * 7) * 0.08;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, nz);
      const idx = (y * 256 + x) * 4;
      d[idx] = Math.round(((dx * invLen) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((dy * invLen) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  watN.ctx.putImageData(imgData, 0, 0);
  const waterNormalMap = register(configureTexture(watN.canvas, false, 2, 14, maxAnisotropy));

  return {
    grassMap,
    grassBump,
    cobbleMap,
    cobbleBump,
    woodMap,
    woodBump,
    roofTileBump,
    roadMap,
    waterNormalMap,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
