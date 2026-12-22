import * as THREE from 'three';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function gaussian3(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const dz = (z - cz) / rz;
  const d2 = dx * dx + dy * dy + dz * dz;
  return d2 > 9 ? 0 : Math.exp(-d2);
}

function mixColor(out: THREE.Color, target: THREE.Color, weight: number): void {
  if (weight <= 0.0001) return;
  const w = Math.max(0, Math.min(1, weight));
  out.r += (target.r - out.r) * w;
  out.g += (target.g - out.g) * w;
  out.b += (target.b - out.b) * w;
}

/**
 * Generates smooth, UV-free, seamless anatomical skin vertex colors for the
 * pre-fitted NIH Visible Human Female & Male meshes (no patchwork seams, lifelike SSS tinting).
 * Operates in Z-Anatomy metric space (feet at y~0, height ~1.70–1.74m).
 */
export function applyLivingSkinVertexColors(
  geometry: THREE.BufferGeometry,
  isFemale: boolean
): void {
  const posAttr = geometry.attributes.position as THREE.BufferAttribute | undefined;
  const nrmAttr = geometry.attributes.normal as THREE.BufferAttribute | undefined;
  if (!posAttr) return;

  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  // Rich warm lifelike clinical atlas skin palette (prevents ACES overexposure!)
  const baseTone = new THREE.Color(isFemale ? '#c99072' : '#be8464');
  const warmSubsurface = new THREE.Color('#ba725a');
  const rosyFlush = new THREE.Color('#b4645c');
  const lipColor = new THREE.Color('#9f504e');
  const areolaColor = new THREE.Color(isFemale ? '#985b52' : '#8f564c');
  const nippleTipColor = new THREE.Color('#78423b');
  const browShade = new THREE.Color('#563a2d');
  const creaseShade = new THREE.Color('#8f624d');
  const coolVeinHint = new THREE.Color('#a88476');

  // Exact measured landmarks in fitted Z-Anatomy metric space
  const noseX = 0.001;
  const noseY = isFemale ? 1.55 : 1.598;
  const noseZ = isFemale ? 0.139 : 0.153;

  const kneeY = isFemale ? 0.579 : 0.576;
  const kneeZ = isFemale ? 0.096 : 0.123;
  const kneeX = isFemale ? 0.095 : 0.093;

  const leftNipple: [number, number, number] = isFemale ? [0.101, 1.211, 0.161] : [0.103, 1.279, 0.141];
  const rightNipple: [number, number, number] = isFemale ? [-0.101, 1.21, 0.161] : [-0.101, 1.279, 0.141];

  const c = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = nrmAttr ? nrmAttr.getY(i) : 0;
    const nz = nrmAttr ? nrmAttr.getZ(i) : 1;

    c.copy(baseTone);

    // 1. Subtle organic micro-variation (no stripes, no patchwork)
    const macroVar =
      Math.sin(x * 11.3 + y * 5.7) * Math.cos(z * 9.1 - y * 4.2) * 0.5 +
      Math.sin(y * 19.7 + z * 13.3) * 0.25;
    mixColor(c, macroVar > 0 ? warmSubsurface : coolVeinHint, Math.abs(macroVar) * 0.09);

    // 2. Soft underside ambient occlusion (under chin, breasts, arms, glutes)
    const downwardFactor = smoothstep(0.08, -0.78, ny);
    mixColor(c, creaseShade, downwardFactor * 0.22);

    // 3. Facial landmarks (only computed near face/head)
    if (y > noseY - 0.14 && z > noseZ - 0.12) {
      // Natural rosy cheeks & nose tip
      const noseTip = gaussian3(x, y, z, noseX, noseY, noseZ, 0.022, 0.018, 0.022);
      mixColor(c, rosyFlush, noseTip * 0.28);

      const cheekL = gaussian3(x, y, z, noseX + 0.042, noseY + 0.008, noseZ - 0.025, 0.032, 0.024, 0.028);
      const cheekR = gaussian3(x, y, z, noseX - 0.042, noseY + 0.008, noseZ - 0.025, 0.032, 0.024, 0.028);
      mixColor(c, rosyFlush, (cheekL + cheekR) * 0.24);

      // Natural soft lips (below nose tip)
      const lips = gaussian3(x, y, z, noseX, noseY - 0.036, noseZ - 0.014, 0.024, 0.011, 0.018);
      mixColor(c, lipColor, lips * 0.65);

      // Subtle brow & eyelid depth so eyes/brows read cleanly from medical distance
      const browL = gaussian3(x, y, z, noseX + 0.032, noseY + 0.048, noseZ - 0.024, 0.025, 0.007, 0.018);
      const browR = gaussian3(x, y, z, noseX - 0.032, noseY + 0.048, noseZ - 0.024, 0.025, 0.007, 0.018);
      mixColor(c, browShade, (browL + browR) * (isFemale ? 0.44 : 0.50));

      const lidL = gaussian3(x, y, z, noseX + 0.029, noseY + 0.027, noseZ - 0.026, 0.018, 0.009, 0.018);
      const lidR = gaussian3(x, y, z, noseX - 0.029, noseY + 0.027, noseZ - 0.026, 0.018, 0.009, 0.018);
      mixColor(c, creaseShade, (lidL + lidR) * 0.34);

      // Ears warm flush
      const earL = gaussian3(x, y, z, noseX + 0.075, noseY + 0.012, noseZ - 0.085, 0.018, 0.028, 0.024);
      const earR = gaussian3(x, y, z, noseX - 0.075, noseY + 0.012, noseZ - 0.085, 0.018, 0.028, 0.024);
      mixColor(c, rosyFlush, (earL + earR) * 0.24);

      // Under-chin shadow for crisp jawline
      const underChin = gaussian3(x, y, z, noseX, noseY - 0.095, noseZ - 0.055, 0.052, 0.026, 0.048);
      mixColor(c, creaseShade, underChin * 0.32);
    }

    // 4. Breast / Chest soft subsurface warmth & subtle areola/nipple shading
    if (y > (isFemale ? 1.11 : 1.19) && y < (isFemale ? 1.34 : 1.36) && nz > 0.05) {
      const areolaR = isFemale ? 0.021 : 0.013;
      const nipR = isFemale ? 0.008 : 0.0055;

      const aL = gaussian3(x, y, z, leftNipple[0], leftNipple[1], leftNipple[2], areolaR, areolaR, 0.028);
      const aR = gaussian3(x, y, z, rightNipple[0], rightNipple[1], rightNipple[2], areolaR, areolaR, 0.028);
      mixColor(c, areolaColor, (aL + aR) * 0.58);

      const nL = gaussian3(x, y, z, leftNipple[0], leftNipple[1], leftNipple[2], nipR, nipR, 0.022);
      const nR = gaussian3(x, y, z, rightNipple[0], rightNipple[1], rightNipple[2], nipR, nipR, 0.022);
      mixColor(c, nippleTipColor, (nL + nR) * 0.50);

      if (isFemale) {
        // Subtle inframammary crease shade for sculptural realism
        const infraL = gaussian3(x, y, z, leftNipple[0] - 0.012, 1.166, 0.101, 0.058, 0.016, 0.048);
        const infraR = gaussian3(x, y, z, rightNipple[0] + 0.012, 1.166, 0.101, 0.058, 0.016, 0.048);
        mixColor(c, creaseShade, (infraL + infraR) * 0.30);
      }
    }

    // 5. Knees subtle rosy joint blush
    if (y > kneeY - 0.08 && y < kneeY + 0.08 && nz > 0.1) {
      const kL = gaussian3(x, y, z, kneeX, kneeY, kneeZ, 0.044, 0.052, 0.045);
      const kR = gaussian3(x, y, z, -kneeX, kneeY, kneeZ, 0.044, 0.052, 0.045);
      mixColor(c, rosyFlush, (kL + kR) * 0.22);
    }

    // 6. Hands & fingers subtle warm blush
    if (Math.abs(x) > 0.24 && y > 0.65 && y < 0.86) {
      mixColor(c, rosyFlush, 0.15);
    }

    // 7. Ankles & toes subtle warm blush
    if (y < 0.14) {
      const tipWarm = smoothstep(0.11, 0.02, y) * 0.14;
      mixColor(c, rosyFlush, tipWarm + 0.06);
    }

    colors[i * 3] = Math.max(0, Math.min(1, c.r));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, c.g));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, c.b));
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Generates a subtle procedural seamless skin micro-bump & roughness texture
 * (100% self-contained CanvasTexture — zero external downloads!)
 */
export function createMicroSkinBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Multi-scale deterministic cellular pore noise
        const h1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const n1 = h1 - Math.floor(h1);
        const n2 =
          Math.sin((x / size) * Math.PI * 16) * Math.cos((y / size) * Math.PI * 16) * 0.5 + 0.5;
        const val = Math.floor(110 + n1 * 48 + n2 * 30);
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

/**
 * Creates a soft radial pedestal floor texture beneath the human figure.
 */
export function createStudioPedestalTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    grad.addColorStop(0.35, 'rgba(14, 165, 233, 0.08)');
    grad.addColorStop(0.7, 'rgba(15, 23, 42, 0.03)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp concentric calibration rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.5;
    [0.24, 0.42].forEach((r) => {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * r, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLivingSkinMaterial(
  bumpMap: THREE.CanvasTexture | null
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.68,
    sheen: 0.14,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#d99a7e'),
    envMapIntensity: 0.20,
    bumpMap: bumpMap || undefined,
    bumpScale: 0.0025,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Generates a subtle procedural seamless striated cardiac muscle fiber bump texture
 * (100% self-contained CanvasTexture — zero external downloads!).
 */
export function createMyocardiumBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Fine helical myocardial fiber striations + subtle organic micro-noise
        const u = x / size;
        const v = y / size;
        const warp = Math.sin(u * Math.PI * 6 + v * Math.PI * 4) * 0.22;
        const fiber1 = Math.sin((u * 18 + v * 10 + warp) * Math.PI * 2) * 0.5 + 0.5;
        const fiber2 = Math.sin((u * 42 + v * 24 - warp * 0.6) * Math.PI * 2) * 0.5 + 0.5;
        const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const micro = h - Math.floor(h);
        const val = Math.floor(78 + fiber1 * 90 + fiber2 * 45 + micro * 30);
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Generates a subtle fibrous collagen weave bump texture for heart valve cusps & chordae tendineae.
 */
export function createFibrousValveBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const weave =
          Math.sin(u * Math.PI * 24) * 0.35 +
          Math.cos(v * Math.PI * 16 + u * Math.PI * 8) * 0.35;
        const h = Math.sin(x * 21.13 + y * 91.71) * 29483.17;
        const n = h - Math.floor(h);
        const val = Math.floor(128 + weave * 56 + (n - 0.5) * 34);
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}
