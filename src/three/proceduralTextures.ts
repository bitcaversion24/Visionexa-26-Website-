import * as THREE from 'three';
import { GalaxySpectralType } from '../types/cosmic';

export interface interfaceTextureSet {
  galaxyMaps: Record<
    GalaxySpectralType,
    {
      albedo: THREE.CanvasTexture;
      emissive: THREE.CanvasTexture;
      dust: THREE.CanvasTexture;
      normal: THREE.DataTexture;
      roughness: THREE.DataTexture;
    }
  >;
  filamentMap: THREE.CanvasTexture;
  filamentAlphaMap: THREE.CanvasTexture;
  filamentNormalMap: THREE.DataTexture;
  diffractionFlare: THREE.CanvasTexture;
  softGlowSprite: THREE.CanvasTexture;
  starPointSprite: THREE.CanvasTexture;
  nebulaCloudSprite: THREE.CanvasTexture;
  dispose: () => void;
}

interface RawGalaxyAssets {
  albedoCanvas: HTMLCanvasElement;
  dustCanvas: HTMLCanvasElement;
  normalData: Uint8Array;
  roughData: Uint8Array;
  normalSize: number;
}

interface RawCosmicAssets {
  galaxies: Record<GalaxySpectralType, RawGalaxyAssets>;
  filamentCanvas: HTMLCanvasElement;
  filamentAlphaCanvas: HTMLCanvasElement;
  filamentNormalData: Uint8Array;
  filamentNormalSize: number;
  diffractionFlareCanvas: HTMLCanvasElement;
  softGlowCanvas: HTMLCanvasElement;
  starPointCanvas: HTMLCanvasElement;
  nebulaCloudCanvas: HTMLCanvasElement;
}

let cachedRawAssets: RawCosmicAssets | null = null;

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hash2(x: number, y: number, seed: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function noise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uy = fy * fy * (3.0 - 2.0 * fy);

  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy * (1.0 - ux) + (d - b) * ux * uy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 3): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, y * freq, seed + i * 19);
    freq *= 2.05;
    amp *= 0.5;
  }
  return val;
}

/**
 * Pre-renders a tiny 32x32 radial glow stamp so galaxy canvases can draw
 * hundreds of knots with drawImage() (35x faster than creating CanvasGradients in a loop).
 */
function createRadialStamp(innerColor: string, midColor: string): HTMLCanvasElement {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const half = s / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.38, midColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  return c;
}

function createRealisticGalaxyCanvas(
  type: GalaxySpectralType,
  mode: 'albedo' | 'dust',
  dustStamp: HTMLCanvasElement
): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.46;

  const palettes: Record<
    GalaxySpectralType,
    {
      coreInner: string;
      coreBulge: string;
      armInner: string;
      armOuter: string;
      knotColors: string[];
      seed: number;
      arms: number;
      tightness: number;
      barRatio: number;
    }
  > = {
    'golden-core': {
      coreInner: '#ffffff',
      coreBulge: 'rgba(254, 243, 199, 0.96)',
      armInner: 'rgba(238, 205, 155, 0.78)',
      armOuter: 'rgba(165, 138, 112, 0.36)',
      knotColors: ['#ffffff', '#fef9c3', '#fde68a', '#e2e8f0', '#fed7aa'],
      seed: 202,
      arms: 2,
      tightness: 3.25,
      barRatio: 1.16,
    },
    'violet-spiral': {
      coreInner: '#ffffff',
      coreBulge: 'rgba(254, 243, 199, 0.94)',
      armInner: 'rgba(222, 206, 238, 0.76)',
      armOuter: 'rgba(148, 130, 178, 0.35)',
      knotColors: ['#ffffff', '#fef3c7', '#e9d5ff', '#cbd5e1', '#fde68a'],
      seed: 101,
      arms: 2,
      tightness: 3.45,
      barRatio: 1.22,
    },
    'sapphire-disc': {
      coreInner: '#ffffff',
      coreBulge: 'rgba(248, 250, 252, 0.95)',
      armInner: 'rgba(203, 213, 225, 0.76)',
      armOuter: 'rgba(125, 150, 178, 0.34)',
      knotColors: ['#ffffff', '#f8fafc', '#cbd5e1', '#99f6e4', '#fef08a'],
      seed: 303,
      arms: 2,
      tightness: 3.6,
      barRatio: 1.24,
    },
    'rose-elliptical': {
      coreInner: '#ffffff',
      coreBulge: 'rgba(255, 237, 213, 0.95)',
      armInner: 'rgba(232, 198, 182, 0.75)',
      armOuter: 'rgba(162, 132, 145, 0.34)',
      knotColors: ['#ffffff', '#ffedd5', '#fde68a', '#e9d5ff', '#fecdd3'],
      seed: 404,
      arms: 2,
      tightness: 2.85,
      barRatio: 1.18,
    },
  };

  const p = palettes[type];
  const rand = seededRandom(p.seed + (mode === 'dust' ? 199 : 0));

  ctx.clearRect(0, 0, size, size);

  if (mode === 'dust') {
    for (let i = 0; i < 210; i++) {
      const t = 0.06 + Math.pow(rand(), 0.82) * 0.8;
      const r = t * maxR;
      const armIndex = i % p.arms;
      const baseAngle = (armIndex * Math.PI * 2) / p.arms;
      const spiralAngle = baseAngle + t * p.tightness * Math.PI - 0.16 + (rand() - 0.5) * 0.26;

      const x = cx + Math.cos(spiralAngle) * r;
      const y = cy + Math.sin(spiralAngle) * r;
      const dustR = (5 + rand() * 17) * (1.0 - t * 0.35);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spiralAngle + Math.PI / 2);
      ctx.scale(2.4, 0.58);
      ctx.drawImage(dustStamp, -dustR, -dustR, dustR * 2, dustR * 2);
      ctx.restore();
    }
    return canvas;
  }

  // 1. Exponential Photometric Stellar Disc Halo
  const baseGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, maxR * 0.94);
  baseGrad.addColorStop(0.0, p.coreInner);
  baseGrad.addColorStop(0.11, p.coreBulge);
  baseGrad.addColorStop(0.32, p.armInner);
  baseGrad.addColorStop(0.62, p.armOuter);
  baseGrad.addColorStop(0.84, 'rgba(90, 85, 110, 0.06)');
  baseGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fill();

  // Pre-render tiny 32x32 stamps for each knot color (5 stamps total instead of 3,600 gradients)
  const starStamps = p.knotColors.map((col) => createRadialStamp('#ffffff', col + 'aa'));
  const cloudStamps = p.knotColors.map((col) => createRadialStamp(col, col + '44'));

  // 2. Logarithmic Spiral Density Waves & Flocculent Star-Forming Spurs
  ctx.globalCompositeOperation = 'lighter';
  const totalNebulaKnots = 960;

  for (let i = 0; i < totalNebulaKnots; i++) {
    const t = Math.pow(rand(), 0.8);
    const r = t * maxR * 0.86;
    const armIndex = i % p.arms;
    const baseAngle = (armIndex * Math.PI * 2) / p.arms;
    const spiralAngle = baseAngle + t * p.tightness * Math.PI;

    const isSpur = i % 4 === 0;
    const spurOffset = isSpur ? (rand() - 0.3) * 0.68 : (rand() - 0.5) * (0.22 + t * 0.34);
    const angle = spiralAngle + spurOffset;

    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;

    const isPinpointStar = i % 3 !== 0;
    const knotRadius = isPinpointStar
      ? (1.1 + rand() * 2.6) * (1.0 - t * 0.45)
      : (5.5 + rand() * 14.5) * (1.0 - t * 0.5);

    const colorIdx = Math.floor(rand() * p.knotColors.length);
    if (isPinpointStar) {
      ctx.drawImage(starStamps[colorIdx], x - knotRadius, y - knotRadius, knotRadius * 2, knotRadius * 2);
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.scale(1.9, 0.72);
      ctx.drawImage(cloudStamps[colorIdx], -knotRadius, -knotRadius, knotRadius * 2, knotRadius * 2);
      ctx.restore();
    }
  }

  // 3. Dark Interstellar Dust Absorption Lanes Carved into Albedo
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 160; i++) {
    const t = 0.05 + Math.pow(rand(), 0.85) * 0.76;
    const r = t * maxR;
    const armIndex = i % p.arms;
    const baseAngle = (armIndex * Math.PI * 2) / p.arms;
    const spiralAngle = baseAngle + t * p.tightness * Math.PI - 0.15 + (rand() - 0.5) * 0.2;

    const x = cx + Math.cos(spiralAngle) * r;
    const y = cy + Math.sin(spiralAngle) * r;
    const dustR = (3.5 + rand() * 11.5) * (1.0 - t * 0.3);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spiralAngle + Math.PI / 2);
    ctx.scale(2.6, 0.52);
    ctx.drawImage(dustStamp, -dustR, -dustR, dustR * 2, dustR * 2);
    ctx.restore();
  }

  // 4. Warm Golden-Cream Galactic Nucleus & Bar
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(p.barRatio, 1.0);
  const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR * 0.32);
  coreGrad.addColorStop(0.0, '#ffffff');
  coreGrad.addColorStop(0.18, '#ffffff');
  coreGrad.addColorStop(0.48, p.coreBulge);
  coreGrad.addColorStop(1.0, 'rgba(0,0,0,0)');

  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return canvas;
}

function createGalaxyNormalAndRoughnessData(arms: number, tightness: number) {
  const size = 128;
  const normalData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.48;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.sqrt(dx * dx + dy * dy);
      const normR = Math.min(1.0, r / maxR);
      const angle = Math.atan2(dy, dx);

      const turb = fbm2D(x * 0.11, y * 0.11, 42, 2);
      const spiralPhase = Math.sin(angle * arms - normR * tightness * Math.PI * 2 + turb * 2.2);
      const radialFalloff = 1.0 - normR;

      const nx = Math.cos(angle) * spiralPhase * 0.45 * radialFalloff;
      const ny = Math.sin(angle) * spiralPhase * 0.45 * radialFalloff;
      const nz = Math.sqrt(Math.max(0.1, 1.0 - nx * nx - ny * ny));

      const idx = (y * size + x) * 4;
      normalData[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      normalData[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      normalData[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      normalData[idx + 3] = 255;

      const roughVal = Math.floor((0.15 + (1.0 - (spiralPhase * 0.5 + 0.5)) * 0.6) * 255);
      roughData[idx] = roughVal;
      roughData[idx + 1] = roughVal;
      roughData[idx + 2] = roughVal;
      roughData[idx + 3] = 255;
    }
  }

  return { normalData, roughData, normalSize: size };
}

function createFilamentRawAssets() {
  const width = 256;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = width;
  alphaCanvas.height = height;
  const alphaCtx = alphaCanvas.getContext('2d')!;

  const imgData = ctx.createImageData(width, height);
  const alphaData = alphaCtx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const crossFade = Math.sin(v * Math.PI);

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const nx = Math.cos(u * Math.PI * 2.0) * 2.2 + 4.0;
      const ny = Math.sin(u * Math.PI * 2.0) * 2.2 + v * 6.0;

      const warp1 = fbm2D(nx * 1.4, ny * 1.4, 17, 3);
      const warp2 = fbm2D(nx * 2.8 + warp1 * 2.2, ny * 2.8 - warp1 * 1.8, 53, 3);
      const ridge = 1.0 - Math.abs(warp2 * 2.0 - 1.0);
      const sharpLightning = Math.pow(ridge, 3.2);
      const softCloud = Math.pow(warp1, 1.5);

      const combined = (sharpLightning * 0.72 + softCloud * 0.48) * (0.35 + 0.65 * crossFade);
      const val = Math.min(1.0, Math.max(0.0, combined));

      const r = Math.min(255, Math.floor((110 + warp1 * 115 + sharpLightning * 90) * val));
      const g = Math.min(255, Math.floor((185 + (1.0 - warp1) * 65 + sharpLightning * 70) * val));
      const b = Math.min(255, Math.floor((225 + sharpLightning * 55) * val));

      const idx = (y * width + x) * 4;
      imgData.data[idx] = r;
      imgData.data[idx + 1] = g;
      imgData.data[idx + 2] = b;
      imgData.data[idx + 3] = 255;

      const aByte = Math.min(255, Math.floor(val * 255));
      alphaData.data[idx] = aByte;
      alphaData.data[idx + 1] = aByte;
      alphaData.data[idx + 2] = aByte;
      alphaData.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  alphaCtx.putImageData(alphaData, 0, 0);

  const nSize = 64;
  const nData = new Uint8Array(nSize * nSize * 4);
  for (let y = 0; y < nSize; y++) {
    const wave = Math.sin((y / nSize) * Math.PI * 16);
    const ny = wave * 0.45;
    const nz = Math.sqrt(1.0 - ny * ny);
    const nyByte = Math.floor((ny * 0.5 + 0.5) * 255);
    const nzByte = Math.floor((nz * 0.5 + 0.5) * 255);
    for (let x = 0; x < nSize; x++) {
      const idx = (y * nSize + x) * 4;
      nData[idx] = 128;
      nData[idx + 1] = nyByte;
      nData[idx + 2] = nzByte;
      nData[idx + 3] = 255;
    }
  }

  return {
    filamentCanvas: canvas,
    filamentAlphaCanvas: alphaCanvas,
    filamentNormalData: nData,
    filamentNormalSize: nSize,
  };
}

function createDiffractionFlareCanvas(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';

  const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  radial.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  radial.addColorStop(0.08, 'rgba(254, 249, 195, 0.92)');
  radial.addColorStop(0.24, 'rgba(253, 230, 138, 0.42)');
  radial.addColorStop(0.52, 'rgba(192, 132, 252, 0.14)');
  radial.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  const spikeAngles = [0, Math.PI / 2, Math.PI / 4, (3 * Math.PI) / 4];
  spikeAngles.forEach((angle, idx) => {
    const isPrimary = idx < 2;
    const spikeLen = isPrimary ? size * 0.46 : size * 0.32;
    const spikeWidth = isPrimary ? 1.5 : 0.9;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    const grad = ctx.createLinearGradient(-spikeLen, 0, spikeLen, 0);
    grad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.3, 'rgba(254, 240, 138, 0.32)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.7, 'rgba(254, 240, 138, 0.32)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, spikeLen, spikeWidth, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  return canvas;
}

function createSoftGlowSpriteCanvas(): HTMLCanvasElement {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.38, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.04)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function createStarPointSpriteCanvas(): HTMLCanvasElement {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.34, 'rgba(254, 249, 195, 0.32)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function createNebulaCloudSpriteCanvas(): HTMLCanvasElement {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const radialMask = Math.max(0, 1.0 - dist);
      const smoothMask = radialMask * radialMask * (3.0 - 2.0 * radialMask);

      const n = fbm2D(x * 0.05, y * 0.05, 71, 3);
      const alpha = Math.min(255, Math.floor(smoothMask * n * 210));

      const idx = (y * size + x) * 4;
      imgData.data[idx] = 255;
      imgData.data[idx + 1] = 255;
      imgData.data[idx + 2] = 255;
      imgData.data[idx + 3] = alpha;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function getOrBuildRawCosmicAssets(): RawCosmicAssets {
  if (cachedRawAssets) return cachedRawAssets;

  const types: GalaxySpectralType[] = [
    'violet-spiral',
    'golden-core',
    'sapphire-disc',
    'rose-elliptical',
  ];

  const dustStamp = createRadialStamp('rgba(6, 4, 12, 0.72)', 'rgba(18, 11, 24, 0.34)');
  const galaxies = {} as Record<GalaxySpectralType, RawGalaxyAssets>;

  types.forEach((t, idx) => {
    const albedoCanvas = createRealisticGalaxyCanvas(t, 'albedo', dustStamp);
    const dustCanvas = createRealisticGalaxyCanvas(t, 'dust', dustStamp);
    const { normalData, roughData, normalSize } = createGalaxyNormalAndRoughnessData(
      2,
      2.8 + idx * 0.25
    );
    galaxies[t] = {
      albedoCanvas,
      dustCanvas,
      normalData,
      roughData,
      normalSize,
    };
  });

  const filamentRaw = createFilamentRawAssets();

  cachedRawAssets = {
    galaxies,
    ...filamentRaw,
    diffractionFlareCanvas: createDiffractionFlareCanvas(),
    softGlowCanvas: createSoftGlowSpriteCanvas(),
    starPointCanvas: createStarPointSpriteCanvas(),
    nebulaCloudCanvas: createNebulaCloudSpriteCanvas(),
  };

  return cachedRawAssets;
}

/**
 * Can be invoked during browser idle time or on Portal button hover so
 * all procedural canvases are already cached in memory before entering the 3D Multiverse.
 */
export function prewarmCosmicTextures(): void {
  if (typeof document === 'undefined' || cachedRawAssets) return;
  getOrBuildRawCosmicAssets();
}

export function generateCosmicTextureLibrary(
  renderer: THREE.WebGLRenderer,
  lowMemoryMode = false
): interfaceTextureSet {
  const raw = getOrBuildRawCosmicAssets();
  const maxAnisotropy = Math.min(lowMemoryMode ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
  const configureCanvasTex = (tex: THREE.CanvasTexture) => {
    if (lowMemoryMode) {
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
    }
    return tex;
  };
  const types: GalaxySpectralType[] = [
    'violet-spiral',
    'golden-core',
    'sapphire-disc',
    'rose-elliptical',
  ];

  const galaxyMaps = {} as interfaceTextureSet['galaxyMaps'];

  types.forEach((t) => {
    const g = raw.galaxies[t];
    const albedo = configureCanvasTex(new THREE.CanvasTexture(g.albedoCanvas));
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.anisotropy = maxAnisotropy;

    const dust = configureCanvasTex(new THREE.CanvasTexture(g.dustCanvas));
    dust.colorSpace = THREE.SRGBColorSpace;
    dust.anisotropy = maxAnisotropy;

    const normalTex = new THREE.DataTexture(
      g.normalData,
      g.normalSize,
      g.normalSize,
      THREE.RGBAFormat
    );
    normalTex.anisotropy = maxAnisotropy;
    normalTex.needsUpdate = true;

    const roughTex = new THREE.DataTexture(
      g.roughData,
      g.normalSize,
      g.normalSize,
      THREE.RGBAFormat
    );
    roughTex.anisotropy = maxAnisotropy;
    roughTex.needsUpdate = true;

    galaxyMaps[t] = {
      albedo,
      // Reuse albedo GPU texture for emissiveMap — identical glow profile with half the VRAM & upload time
      emissive: albedo,
      dust,
      normal: normalTex,
      roughness: roughTex,
    };
  });

  const filamentMap = configureCanvasTex(new THREE.CanvasTexture(raw.filamentCanvas));
  filamentMap.colorSpace = THREE.SRGBColorSpace;
  filamentMap.wrapS = THREE.RepeatWrapping;
  filamentMap.wrapT = THREE.RepeatWrapping;
  filamentMap.anisotropy = maxAnisotropy;

  const filamentAlphaMap = configureCanvasTex(new THREE.CanvasTexture(raw.filamentAlphaCanvas));
  filamentAlphaMap.wrapS = THREE.RepeatWrapping;
  filamentAlphaMap.wrapT = THREE.RepeatWrapping;
  filamentAlphaMap.anisotropy = maxAnisotropy;

  const filamentNormalMap = new THREE.DataTexture(
    raw.filamentNormalData,
    raw.filamentNormalSize,
    raw.filamentNormalSize,
    THREE.RGBAFormat
  );
  filamentNormalMap.wrapS = THREE.RepeatWrapping;
  filamentNormalMap.wrapT = THREE.RepeatWrapping;
  filamentNormalMap.needsUpdate = true;

  const diffractionFlare = configureCanvasTex(new THREE.CanvasTexture(raw.diffractionFlareCanvas));
  diffractionFlare.colorSpace = THREE.SRGBColorSpace;
  diffractionFlare.anisotropy = maxAnisotropy;

  const softGlowSprite = configureCanvasTex(new THREE.CanvasTexture(raw.softGlowCanvas));
  softGlowSprite.colorSpace = THREE.SRGBColorSpace;

  const starPointSprite = configureCanvasTex(new THREE.CanvasTexture(raw.starPointCanvas));
  starPointSprite.colorSpace = THREE.SRGBColorSpace;

  const nebulaCloudSprite = configureCanvasTex(new THREE.CanvasTexture(raw.nebulaCloudCanvas));
  nebulaCloudSprite.colorSpace = THREE.SRGBColorSpace;

  const dispose = () => {
    types.forEach((t) => {
      galaxyMaps[t].albedo.dispose();
      galaxyMaps[t].dust.dispose();
      galaxyMaps[t].normal.dispose();
      galaxyMaps[t].roughness.dispose();
    });
    filamentMap.dispose();
    filamentAlphaMap.dispose();
    filamentNormalMap.dispose();
    diffractionFlare.dispose();
    softGlowSprite.dispose();
    starPointSprite.dispose();
    nebulaCloudSprite.dispose();
  };

  return {
    galaxyMaps,
    filamentMap,
    filamentAlphaMap,
    filamentNormalMap,
    diffractionFlare,
    softGlowSprite,
    starPointSprite,
    nebulaCloudSprite,
    dispose,
  };
}
