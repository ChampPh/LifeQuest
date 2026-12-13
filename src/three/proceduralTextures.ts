import * as THREE from 'three';

export interface ProceduralPbrLibrary {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  stuccoMap: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  roadMap: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 512) {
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
  tex.anisotropy = Math.min(16, Math.max(1, maxAniso));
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

  // 1. 512px Lush Animated-Cinema Meadow Grass (Albedo + Micro-Blade Bump)
  const grassC = makeCanvas(512);
  const grassB = makeCanvas(512);
  grassC.ctx.fillStyle = '#5CB96E';
  grassC.ctx.fillRect(0, 0, 512, 512);
  grassB.ctx.fillStyle = '#808080';
  grassB.ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit mowing bands & clover patches
  for (let band = 0; band < 8; band++) {
    grassC.ctx.fillStyle = band % 2 === 0 ? 'rgba(130, 224, 146, 0.14)' : 'rgba(60, 148, 84, 0.10)';
    grassC.ctx.fillRect(0, band * 64, 512, 64);
  }
  for (let i = 0; i < 4200; i++) {
    const x = (i * 113 + (i % 17) * 7) % 512;
    const y = (i * 227 + (i % 23) * 5) % 512;
    const shade =
      i % 4 === 0
        ? '#4CA65E'
        : i % 4 === 1
        ? '#72CF82'
        : i % 4 === 2
        ? '#64C275'
        : '#81DA8F';
    grassC.ctx.fillStyle = shade;
    grassC.ctx.fillRect(x, y, 2.5, 7);
    grassB.ctx.fillStyle = i % 2 === 0 ? '#ACACAC' : '#585858';
    grassB.ctx.fillRect(x, y, 2, 6);
  }
  const grassMap = register(configureTexture(grassC.canvas, true, 28, 28, maxAnisotropy));
  const grassBump = register(configureTexture(grassB.canvas, false, 28, 28, maxAnisotropy));

  // 2. 512px Detailed Sandstone Cobblestone Plaza (Albedo + Grain + Deep Mortar Bump)
  const cobC = makeCanvas(512);
  const cobB = makeCanvas(512);
  cobC.ctx.fillStyle = '#B99C77';
  cobC.ctx.fillRect(0, 0, 512, 512);
  cobB.ctx.fillStyle = '#2A2A2A';
  cobB.ctx.fillRect(0, 0, 512, 512);
  const rows = 10;
  const cols = 10;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cellW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + 3;
      const y = r * cellH + 3;
      const w = cellW - 6;
      const h = cellH - 6;
      const tone = (r * 7 + c * 13) % 4;
      cobC.ctx.fillStyle =
        tone === 0
          ? '#F6E5CA'
          : tone === 1
          ? '#ECD4B0'
          : tone === 2
          ? '#E3C59B'
          : '#F1DBBA';
      cobC.ctx.beginPath();
      cobC.ctx.roundRect(x, y, w, h, 7);
      cobC.ctx.fill();

      // Subtle bevel highlight on top edge
      cobC.ctx.strokeStyle = 'rgba(255, 252, 244, 0.45)';
      cobC.ctx.lineWidth = 1.5;
      cobC.ctx.stroke();

      cobB.ctx.fillStyle = tone === 0 ? '#EBEBEB' : tone === 1 ? '#D6D6D6' : '#C4C4C4';
      cobB.ctx.beginPath();
      cobB.ctx.roundRect(x, y, w, h, 7);
      cobB.ctx.fill();
    }
  }
  for (let i = 0; i < 1600; i++) {
    cobC.ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 95, 55, 0.08)' : 'rgba(255, 255, 255, 0.1)';
    cobC.ctx.fillRect((i * 89) % 512, (i * 151) % 512, 2, 2);
  }
  const cobbleMap = register(configureTexture(cobC.canvas, true, 8, 8, maxAnisotropy));
  const cobbleBump = register(configureTexture(cobB.canvas, false, 8, 8, maxAnisotropy));

  // 3. 512px Harbor Timber & Oak Deck Planks (Albedo + Wood Grain + Seam Bump)
  const woodC = makeCanvas(512);
  const woodB = makeCanvas(512);
  woodC.ctx.fillStyle = '#B5784B';
  woodC.ctx.fillRect(0, 0, 512, 512);
  woodB.ctx.fillStyle = '#B8B8B8';
  woodB.ctx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 8; p++) {
    const py = p * 64;
    const tone = p % 3 === 0 ? '#BA7E51' : p % 3 === 1 ? '#C68C5F' : '#AE7246';
    woodC.ctx.fillStyle = tone;
    woodC.ctx.fillRect(0, py + 2, 512, 60);
    woodC.ctx.fillStyle = '#6B3E21';
    woodC.ctx.fillRect(0, py, 512, 3);
    woodB.ctx.fillStyle = '#242424';
    woodB.ctx.fillRect(0, py, 512, 4);

    for (let g = 0; g < 16; g++) {
      woodC.ctx.fillStyle = g % 3 === 0 ? 'rgba(85, 44, 18, 0.16)' : 'rgba(255, 224, 186, 0.09)';
      woodC.ctx.fillRect(0, py + 5 + g * 3.5, 512, 1.5);
      woodB.ctx.fillStyle = g % 2 === 0 ? '#A2A2A2' : '#CECECE';
      woodB.ctx.fillRect(0, py + 5 + g * 3.5, 512, 1.2);
    }

    // Plank butt joints + brass fasteners
    const jointX = ((p * 173 + 96) % 420) + 40;
    woodC.ctx.fillStyle = '#6B3E21';
    woodC.ctx.fillRect(jointX, py, 2.5, 64);
    woodB.ctx.fillStyle = '#242424';
    woodB.ctx.fillRect(jointX, py, 3, 64);
    for (const ny of [py + 14, py + 50]) {
      woodC.ctx.fillStyle = '#4A3423';
      woodC.ctx.beginPath();
      woodC.ctx.arc(jointX - 10, ny, 2.4, 0, Math.PI * 2);
      woodC.ctx.arc(jointX + 12, ny, 2.4, 0, Math.PI * 2);
      woodC.ctx.fill();
    }
  }
  const woodMap = register(configureTexture(woodC.canvas, true, 3, 3, maxAnisotropy));
  const woodBump = register(configureTexture(woodB.canvas, false, 3, 3, maxAnisotropy));

  // 4. 512px Crisp Architectural Stucco / Fine Masonry (for vibrant animated buildings)
  const stucC = makeCanvas(512);
  const stucB = makeCanvas(512);
  stucC.ctx.fillStyle = '#FAF6EE';
  stucC.ctx.fillRect(0, 0, 512, 512);
  stucB.ctx.fillStyle = '#888888';
  stucB.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const x = (i * 131) % 512;
    const y = (i * 197) % 512;
    stucC.ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(180,165,142,0.09)';
    stucC.ctx.fillRect(x, y, 3, 2);
    stucB.ctx.fillStyle = i % 2 === 0 ? '#A2A2A2' : '#707070';
    stucB.ctx.fillRect(x, y, 2, 2);
  }
  const stuccoMap = register(configureTexture(stucC.canvas, true, 2, 2, maxAnisotropy));
  const stuccoBump = register(configureTexture(stucB.canvas, false, 2, 2, maxAnisotropy));

  // 5. 512px Scalloped Barrel Roof Shingle Bump
  const roofB = makeCanvas(512);
  roofB.ctx.fillStyle = '#888888';
  roofB.ctx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 12; r++) {
    const y = r * (512 / 12);
    const step = 512 / 12;
    const xOff = (r % 2) * (step * 0.5);
    for (let c = -1; c < 13; c++) {
      const cx = c * step + xOff;
      roofB.ctx.fillStyle = '#DFDFDF';
      roofB.ctx.beginPath();
      roofB.ctx.arc(cx + step * 0.5, y + step * 0.5, step * 0.44, 0, Math.PI, false);
      roofB.ctx.fill();
      roofB.ctx.strokeStyle = '#363636';
      roofB.ctx.lineWidth = 2.5;
      roofB.ctx.stroke();
    }
  }
  const roofTileBump = register(configureTexture(roofB.canvas, false, 4, 3, maxAnisotropy));

  // 6. 512px Scenic Ring Boulevard Asphalt (Shoulder Lines + Dashed Divider)
  const roadC = makeCanvas(512);
  roadC.ctx.fillStyle = '#4B5A70';
  roadC.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    roadC.ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(15,24,38,0.08)';
    roadC.ctx.fillRect((i * 107) % 512, (i * 179) % 512, 2.2, 2.2);
  }
  // Crisp outer & inner lane edge lines
  roadC.ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  roadC.ctx.fillRect(0, 22, 512, 10);
  roadC.ctx.fillRect(0, 480, 512, 10);
  // Warm cream center dashed lane divider
  roadC.ctx.fillStyle = '#FFE89E';
  for (let x = 16; x < 512; x += 64) {
    roadC.ctx.fillRect(x, 250, 34, 12);
  }
  const roadMap = register(configureTexture(roadC.canvas, true, 28, 1, maxAnisotropy));

  // 7. 512px Seamless Multi-Octave Animated Water Ripple Normal Map
  const watN = makeCanvas(512);
  const imgData = watN.ctx.createImageData(512, 512);
  const d = imgData.data;
  const twoPi = Math.PI * 2;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = (x / 512) * twoPi;
      const v = (y / 512) * twoPi;
      const dx =
        Math.cos(u * 4 + v * 2) * 0.24 +
        Math.cos(u * 7 - v * 5) * 0.14 +
        Math.sin(u * 11 + v * 3) * 0.08;
      const dy =
        Math.sin(v * 5 + u * 3) * 0.24 +
        Math.cos(v * 8 - u * 4) * 0.14 +
        Math.cos(u * 3 + v * 10) * 0.08;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, nz);
      const idx = (y * 512 + x) * 4;
      d[idx] = Math.round(((dx * invLen) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((dy * invLen) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  watN.ctx.putImageData(imgData, 0, 0);
  const waterNormalMap = register(configureTexture(watN.canvas, false, 3, 18, maxAnisotropy));

  return {
    grassMap,
    grassBump,
    cobbleMap,
    cobbleBump,
    woodMap,
    woodBump,
    stuccoMap,
    stuccoBump,
    roofTileBump,
    roadMap,
    waterNormalMap,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
