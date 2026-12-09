import * as THREE from 'three';
import { UniverseDestination } from '../types/cosmic';
import { interfaceTextureSet } from './proceduralTextures';

interface SpinEntry {
  obj: THREE.Object3D;
  rx?: number;
  ry?: number;
  rz?: number;
}

interface BuiltUniverseSpace {
  group: THREE.Group;
  shaderMaterials: THREE.ShaderMaterial[];
  starMaterials: THREE.ShaderMaterial[];
  revealMaterials: { mat: THREE.Material; baseOpacity: number }[];
  spinners: SpinEntry[];
  disposables: { dispose: () => void }[];
}

export interface InteriorUniversesSystem {
  container: THREE.Group;
  showUniverse: (index: number | null, initialReveal?: number) => void;
  setReveal: (progress: number) => void;
  setPixelRatio: (dpr: number) => void;
  update: (elapsedTime: number, delta: number) => void;
  dispose: () => void;
}

interface GalaxyColorScheme {
  coreHex: number;
  innerArmHex: number;
  outerArmHex: number;
  dustHex: number;
  armCount: number;
  tightness: number;
  asymmetry: number;
}

interface UniverseAstroProfile {
  // Pitch-black astrophotography sky dome with ultra-fine distant stars
  voidHex: number;
  galacticTilt: [number, number, number];

  // Volumetric pinpoint starfield tuning
  starCount: number;
  brightBlueBias: number; // authentic O/B cobalt-blue jewel stars like deep-sky photography
  accentStarHex: number;
  openClusterCount: number;
  clusterGlowHex: number;

  // Authentic Andromeda/Whirlpool/Sombrero galaxy schemes
  galaxyCount: number;
  galaxySchemes: GalaxyColorScheme[];

  // Deep-space astronomical objects (black holes/quasars, Veil/Helix remnants, comets, dark rocks)
  blackHoles: { pos: [number, number, number]; scale: number; rot: [number, number, number]; innerHex: number; outerHex: number }[];
  remnants: { pos: [number, number, number]; scale: number; innerHex: number; outerHex: number }[];
  comets: { pos: [number, number, number]; rot: [number, number, number]; scale: number; ionHex: number; dustHex: number }[];
  darkAsteroids: { count: number; center: [number, number, number]; spread: [number, number, number]; rimHex: number };

  // Central gravitational-lensed wormhole singularity at (0, 0, 0)
  wormholeCoreHex: number;
  wormholeGasHex: number;
  wormholeRimHex: number;
  wormholeSeed: number;

  // Unique 3D deep-space flight trajectory
  cameraEntryStart: [number, number, number];
  cameraMidCtrl: [number, number, number];
  cameraApproachPos: [number, number, number];
  initialLookTarget: [number, number, number];
}

const UNIVERSE_ASTRO_PROFILES: Record<UniverseDestination['heroType'], UniverseAstroProfile> = {
  /* 01. TECHVERSE — Deep Cobalt-Sapphire Telescope Field, Blue-White Spirals, Cyan-Edge Ionization Ridges */
  'techverse-nexus': {
    voidHex: 0x010205,
    galacticTilt: [0.35, 0.22, -0.32],
    starCount: 16500,
    brightBlueBias: 0.34,
    accentStarHex: 0x4db8ff,
    openClusterCount: 4,
    clusterGlowHex: 0x1d4ed8,
    galaxyCount: 20,
    galaxySchemes: [
      { coreHex: 0xfff8f0, innerArmHex: 0x6cb8ff, outerArmHex: 0x1e3a8a, dustHex: 0x0b0e1c, armCount: 2, tightness: 3.6, asymmetry: 0.14 },
      { coreHex: 0xf4f8ff, innerArmHex: 0x38bdf8, outerArmHex: 0x172554, dustHex: 0x110c14, armCount: 2, tightness: 4.1, asymmetry: 0.22 },
      { coreHex: 0xfff3dc, innerArmHex: 0x93c5fd, outerArmHex: 0x1e293b, dustHex: 0x140d0a, armCount: 3, tightness: 3.1, asymmetry: 0.10 },
    ],
    blackHoles: [
      { pos: [48, 20, 62], scale: 1.25, rot: [0.35, -0.25, -0.42], innerHex: 0xe0f2fe, outerHex: 0x0284c7 },
    ],
    remnants: [
      { pos: [-48, -24, -18], scale: 17, innerHex: 0xe0f2fe, outerHex: 0x2563eb },
    ],
    comets: [
      { pos: [-26, 16, 98], rot: [0.25, 0.18, -0.92], scale: 1.1, ionHex: 0x7dd3fc, dustHex: 0xeef6ff },
    ],
    darkAsteroids: { count: 110, center: [14, -10, 68], spread: [76, 44, 96], rimHex: 0x7dd3fc },
    wormholeCoreHex: 0xf0f9ff,
    wormholeGasHex: 0x0284c7,
    wormholeRimHex: 0x67e8f9,
    wormholeSeed: 1.3,
    cameraEntryStart: [32, 22, 166],
    cameraMidCtrl: [14, 9, 80],
    cameraApproachPos: [2.0, 1.2, 21.0],
    initialLookTarget: [-14, 5, 28],
  },

  /* 02. GAMEVERSE — Authentic Andromeda Violet-Sapphire Astrophotography (Direct Match to Reference Photos 2 & 3) */
  'gameverse-arena': {
    voidHex: 0x010104,
    galacticTilt: [-0.42, -0.26, 0.44],
    starCount: 17000,
    brightBlueBias: 0.38,
    accentStarHex: 0x818cf8,
    openClusterCount: 4,
    clusterGlowHex: 0x3b82f6,
    galaxyCount: 20,
    galaxySchemes: [
      { coreHex: 0xfff7ff, innerArmHex: 0xb553d6, outerArmHex: 0x2a1f7a, dustHex: 0x120618, armCount: 2, tightness: 3.7, asymmetry: 0.18 },
      { coreHex: 0xfef2ff, innerArmHex: 0x9333ea, outerArmHex: 0x1e1b6e, dustHex: 0x0d0414, armCount: 2, tightness: 4.2, asymmetry: 0.15 },
      { coreHex: 0xf5f3ff, innerArmHex: 0x6366f1, outerArmHex: 0x1e2b7a, dustHex: 0x0a0718, armCount: 2, tightness: 3.3, asymmetry: 0.12 },
    ],
    blackHoles: [
      { pos: [-50, 22, 66], scale: 1.35, rot: [-0.28, 0.3, 0.48], innerHex: 0xf3e8ff, outerHex: 0x7e22ce },
    ],
    remnants: [
      { pos: [52, -26, -24], scale: 18, innerHex: 0xf3e8ff, outerHex: 0x6d28d9 },
    ],
    comets: [
      { pos: [30, -14, 96], rot: [-0.2, -0.25, 0.85], scale: 1.05, ionHex: 0xc084fc, dustHex: 0xe0e7ff },
    ],
    darkAsteroids: { count: 105, center: [-14, 6, 68], spread: [78, 44, 98], rimHex: 0xc084fc },
    wormholeCoreHex: 0xfaf5ff,
    wormholeGasHex: 0x7e22ce,
    wormholeRimHex: 0xc084fc,
    wormholeSeed: 2.7,
    cameraEntryStart: [-34, 18, 166],
    cameraMidCtrl: [-14, 7, 80],
    cameraApproachPos: [-2.2, 1.0, 21.0],
    initialLookTarget: [14, 4, 28],
  },

  /* 03. VIBEVERSE — Carina Rose-Crimson Ionization Fronts, Magenta-Gold Galaxies & Pinpoint Star Clouds */
  'vibeverse-soundstage': {
    voidHex: 0x020104,
    galacticTilt: [0.24, -0.36, -0.54],
    starCount: 16500,
    brightBlueBias: 0.24,
    accentStarHex: 0xf472b6,
    openClusterCount: 4,
    clusterGlowHex: 0x9d174d,
    galaxyCount: 19,
    galaxySchemes: [
      { coreHex: 0xfff5fa, innerArmHex: 0xdb4c91, outerArmHex: 0x4c1d57, dustHex: 0x16050d, armCount: 2, tightness: 3.6, asymmetry: 0.16 },
      { coreHex: 0xfff7ed, innerArmHex: 0xe879f9, outerArmHex: 0x3b0764, dustHex: 0x140610, armCount: 2, tightness: 3.9, asymmetry: 0.20 },
      { coreHex: 0xfef3c7, innerArmHex: 0xf472b6, outerArmHex: 0x31103f, dustHex: 0x12060c, armCount: 3, tightness: 3.2, asymmetry: 0.12 },
    ],
    blackHoles: [],
    remnants: [
      { pos: [48, 22, 58], scale: 17.5, innerHex: 0xfdf2f8, outerHex: 0xdb2777 },
      { pos: [-54, -22, -28], scale: 15.5, innerHex: 0xfef3c7, outerHex: 0xa855f7 },
    ],
    comets: [
      { pos: [34, 18, 98], rot: [0.22, -0.3, 0.92], scale: 1.15, ionHex: 0xf472b6, dustHex: 0xfde68a },
    ],
    darkAsteroids: { count: 95, center: [10, 12, 64], spread: [74, 42, 92], rimHex: 0xf472b6 },
    wormholeCoreHex: 0xfdf2f8,
    wormholeGasHex: 0xbe185d,
    wormholeRimHex: 0xf472b6,
    wormholeSeed: 4.1,
    cameraEntryStart: [28, -20, 166],
    cameraMidCtrl: [12, -8, 80],
    cameraApproachPos: [1.8, -1.1, 21.0],
    initialLookTarget: [-12, -3, 28],
  },

  /* 04. AIVERSE — Ultra-Deep JWST Indigo-Platinum Field, Gargantua Black Holes, Blue-White Spirals */
  'aiverse-synapse': {
    voidHex: 0x010105,
    galacticTilt: [-0.2, 0.42, 0.28],
    starCount: 17500,
    brightBlueBias: 0.36,
    accentStarHex: 0xa5b4fc,
    openClusterCount: 5,
    clusterGlowHex: 0x4338ca,
    galaxyCount: 22,
    galaxySchemes: [
      { coreHex: 0xffffff, innerArmHex: 0x818cf8, outerArmHex: 0x1e1b5c, dustHex: 0x0a0a1a, armCount: 2, tightness: 3.8, asymmetry: 0.12 },
      { coreHex: 0xf8fafc, innerArmHex: 0x67e8f9, outerArmHex: 0x172554, dustHex: 0x080c18, armCount: 2, tightness: 4.3, asymmetry: 0.16 },
      { coreHex: 0xfff8eb, innerArmHex: 0xa5b4fc, outerArmHex: 0x221d52, dustHex: 0x100c14, armCount: 2, tightness: 3.4, asymmetry: 0.10 },
    ],
    blackHoles: [
      { pos: [48, 14, 62], scale: 1.65, rot: [0.28, -0.22, -0.36], innerHex: 0xf8fafc, outerHex: 0x6366f1 },
      { pos: [-60, -24, -18], scale: 1.2, rot: [-0.38, 0.28, 0.42], innerHex: 0xe0f2fe, outerHex: 0x4f46e5 },
    ],
    remnants: [
      { pos: [52, -26, -34], scale: 16, innerHex: 0xf8fafc, outerHex: 0x6366f1 },
    ],
    comets: [
      { pos: [-24, -18, 100], rot: [-0.18, 0.28, -0.82], scale: 1.05, ionHex: 0x67e8f9, dustHex: 0xeef2ff },
    ],
    darkAsteroids: { count: 100, center: [-14, -6, 66], spread: [76, 44, 94], rimHex: 0xa5b4fc },
    wormholeCoreHex: 0xffffff,
    wormholeGasHex: 0x4338ca,
    wormholeRimHex: 0xa5b4fc,
    wormholeSeed: 5.5,
    cameraEntryStart: [-30, -18, 166],
    cameraMidCtrl: [-13, -7, 80],
    cameraApproachPos: [-1.9, -1.0, 21.0],
    initialLookTarget: [15, 4, 26],
  },

  /* 05. CYBERVERSE — Pillars of Creation Amber-Crimson Dust Ridges, Golden-Core Starburst Galaxies */
  'cyberverse-fortress': {
    voidHex: 0x030101,
    galacticTilt: [0.46, -0.2, 0.24],
    starCount: 16000,
    brightBlueBias: 0.18,
    accentStarHex: 0xfb923c,
    openClusterCount: 3,
    clusterGlowHex: 0xb45309,
    galaxyCount: 19,
    galaxySchemes: [
      { coreHex: 0xfffbeb, innerArmHex: 0xf59e0b, outerArmHex: 0x5c1d0c, dustHex: 0x170804, armCount: 2, tightness: 3.5, asymmetry: 0.18 },
      { coreHex: 0xfff7ed, innerArmHex: 0xea580c, outerArmHex: 0x450a0a, dustHex: 0x140504, armCount: 2, tightness: 4.0, asymmetry: 0.22 },
      { coreHex: 0xfef3c7, innerArmHex: 0xd97706, outerArmHex: 0x3b130a, dustHex: 0x120705, armCount: 3, tightness: 3.1, asymmetry: 0.14 },
    ],
    blackHoles: [
      { pos: [-48, 16, 60], scale: 1.5, rot: [0.32, 0.28, 0.4], innerHex: 0xfef3c7, outerHex: 0xea580c },
    ],
    remnants: [
      { pos: [46, -20, 66], scale: 16.5, innerHex: 0xfef08a, outerHex: 0xdc2626 },
    ],
    comets: [
      { pos: [28, 20, 100], rot: [0.16, -0.26, 0.88], scale: 1.05, ionHex: 0xfb923c, dustHex: 0xfef3c7 },
    ],
    darkAsteroids: { count: 145, center: [6, -4, 68], spread: [82, 46, 102], rimHex: 0xfb923c },
    wormholeCoreHex: 0xfffbeb,
    wormholeGasHex: 0xc2410c,
    wormholeRimHex: 0xfb923c,
    wormholeSeed: 6.9,
    cameraEntryStart: [36, 15, 166],
    cameraMidCtrl: [16, 6, 80],
    cameraApproachPos: [2.2, 0.9, 21.0],
    initialLookTarget: [-14, 2, 26],
  },

  /* 06. HUMANVERSE — Classic Natural-Color Hubble Deep Field (Warm Gold + Cobalt Blue + Rose Spirals & Teal Veil Nebula) */
  'humanverse-metropolis': {
    voidHex: 0x010204,
    galacticTilt: [0.3, 0.34, -0.4],
    starCount: 18000,
    brightBlueBias: 0.32,
    accentStarHex: 0x7dd3c7,
    openClusterCount: 5,
    clusterGlowHex: 0x2563eb,
    galaxyCount: 23,
    galaxySchemes: [
      { coreHex: 0xfff8e7, innerArmHex: 0xd4b483, outerArmHex: 0x2b4570, dustHex: 0x120c08, armCount: 2, tightness: 3.6, asymmetry: 0.14 },
      { coreHex: 0xf8fafc, innerArmHex: 0x5eead4, outerArmHex: 0x1e3a5f, dustHex: 0x0a1016, armCount: 2, tightness: 4.0, asymmetry: 0.16 },
      { coreHex: 0xfff5f7, innerArmHex: 0xa78bfa, outerArmHex: 0x1e2959, dustHex: 0x120a14, armCount: 2, tightness: 3.4, asymmetry: 0.12 },
    ],
    blackHoles: [
      { pos: [54, -18, 44], scale: 1.2, rot: [-0.25, 0.38, 0.34], innerHex: 0xf0fdfa, outerHex: 0x0d9488 },
    ],
    remnants: [
      { pos: [-46, 20, 68], scale: 17.0, innerHex: 0xccfbf1, outerHex: 0x0d9488 },
      { pos: [46, 26, -34], scale: 14.5, innerHex: 0xfef3c7, outerHex: 0x2563eb },
    ],
    comets: [
      { pos: [-30, -14, 96], rot: [-0.2, 0.28, -0.88], scale: 1.1, ionHex: 0x5eead4, dustHex: 0xfef3c7 },
    ],
    darkAsteroids: { count: 95, center: [-10, 8, 66], spread: [74, 42, 92], rimHex: 0x7dd3c7 },
    wormholeCoreHex: 0xf0fdfa,
    wormholeGasHex: 0x0f766e,
    wormholeRimHex: 0x7dd3c7,
    wormholeSeed: 8.3,
    cameraEntryStart: [-26, 24, 166],
    cameraMidCtrl: [-11, 11, 80],
    cameraApproachPos: [-1.7, 1.4, 21.0],
    initialLookTarget: [12, 5, 28],
  },

  /* 07. FUTUREVERSE — Golden-Emerald JWST Star-Forming Cosmos, Luminous Gold Spirals & Emerald Ionization Ridges */
  'futureverse-solarpunk': {
    voidHex: 0x010303,
    galacticTilt: [-0.32, 0.24, -0.46],
    starCount: 16800,
    brightBlueBias: 0.26,
    accentStarHex: 0xfbbf24,
    openClusterCount: 4,
    clusterGlowHex: 0x059669,
    galaxyCount: 21,
    galaxySchemes: [
      { coreHex: 0xfffef0, innerArmHex: 0xeab308, outerArmHex: 0x134e4a, dustHex: 0x0c100a, armCount: 2, tightness: 3.7, asymmetry: 0.14 },
      { coreHex: 0xfefce8, innerArmHex: 0x34d399, outerArmHex: 0x0c4a6e, dustHex: 0x07120e, armCount: 2, tightness: 4.1, asymmetry: 0.16 },
      { coreHex: 0xfffbeb, innerArmHex: 0x60a5fa, outerArmHex: 0x064e3b, dustHex: 0x09100c, armCount: 3, tightness: 3.3, asymmetry: 0.10 },
    ],
    blackHoles: [
      { pos: [-50, -16, 56], scale: 1.35, rot: [0.34, -0.26, 0.44], innerHex: 0xfef9c3, outerHex: 0x059669 },
    ],
    remnants: [
      { pos: [52, -24, -26], scale: 17.0, innerHex: 0xfef9c3, outerHex: 0x10b981 },
    ],
    comets: [
      { pos: [32, -16, 98], rot: [-0.18, -0.26, 0.86], scale: 1.15, ionHex: 0x34d399, dustHex: 0xfef08a },
    ],
    darkAsteroids: { count: 105, center: [12, 6, 66], spread: [76, 44, 94], rimHex: 0xfbbf24 },
    wormholeCoreHex: 0xfefce8,
    wormholeGasHex: 0x059669,
    wormholeRimHex: 0xfbbf24,
    wormholeSeed: 9.7,
    cameraEntryStart: [26, 24, 166],
    cameraMidCtrl: [10, 11, 80],
    cameraApproachPos: [1.7, 1.3, 21.0],
    initialLookTarget: [-12, 5, 28],
  },
};

export function getUniverseSpaceCameraSetup(heroType: UniverseDestination['heroType']) {
  const p = UNIVERSE_ASTRO_PROFILES[heroType];
  return {
    entryStart: p.cameraEntryStart,
    midCtrl: p.cameraMidCtrl,
    approachPos: p.cameraApproachPos,
    initialLookTarget: p.initialLookTarget,
  };
}

function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ============================================================================
 * 1. PITCH-BLACK TELESCOPE DEEP-SKY DOME (MICRO-STARS + FAINT GALACTIC DUST)
 * ============================================================================ */

function createAstrophotographySkyDome(
  profile: UniverseAstroProfile,
  _seedOffset: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uVoid: { value: new THREE.Color(profile.voidHex) },
      uReveal: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uVoid;
      uniform float uReveal;
      varying vec3 vDir;

      float hash3(vec3 p) {
        p = fract(p * vec3(443.8975, 397.2973, 491.1871));
        p += dot(p.zxy, p.yxz + 19.19);
        return fract(p.x * p.y * p.z);
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 col = uVoid;

        // Pure pitch-black deep space studded with ultra-fine distant unresolved background stars
        vec3 cellA = floor(d * 520.0);
        float hA = hash3(cellA);
        float starA = smoothstep(0.9952, 0.9999, hA);

        vec3 cellB = floor(d * 280.0 + 31.0);
        float hB = hash3(cellB);
        float starB = smoothstep(0.9972, 0.99995, hB);

        float temp = hash3(cellB + 7.0);
        vec3 sCol = temp < 0.32
          ? vec3(0.42, 0.64, 1.0)
          : (temp < 0.70 ? vec3(0.96, 0.96, 0.98) : vec3(1.0, 0.80, 0.58));

        col += sCol * (starA * 0.36 + starB * 0.78);

        gl_FragColor = vec4(col * uReveal, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/* ============================================================================
 * 2. CUSTOM ASTROPHOTOGRAPHY PINPOINT STAR SHADER (AIRY-DISK HALO + POWER-LAW MAGNITUDE)
 *    Directly captures Reference Photo 1: razor-sharp 1-3px pinpoint stars + cobalt-blue jewels
 * ============================================================================ */

function createAstrophotographyStarMaterial(pixelRatio = Math.min(window.devicePixelRatio || 1, 2)): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 1 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aBrightness;
      attribute float aPhase;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vBright;
      varying float vIsJewel;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(6.0, -mvPos.z);

        // True perspective pinpoint sizing with smooth circular floor so stars never look square
        float pxSize = aSize * (185.0 / dist) * uPixelRatio;
        gl_PointSize = clamp(pxSize, 2.0, 18.0);

        float twinkle = 0.94 + 0.06 * sin(uTime * 1.6 + aPhase);
        vColor = aColor;
        vBright = aBrightness * twinkle;
        vIsJewel = step(2.6, aSize);

        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uReveal;
      varying vec3 vColor;
      varying float vBright;
      varying float vIsJewel;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 1.0) discard;

        float edgeMask = 1.0 - smoothstep(0.64, 1.0, r2);

        // Photographic Airy-disk profile: razor-sharp white-hot center + saturated chromatic optical halo
        float core = exp(-r2 * 22.0);
        float innerGlow = exp(-r2 * 6.0);
        float outerHalo = exp(-r2 * 2.6) * vIsJewel * 0.42;

        vec3 col = mix(vColor, vec3(1.0), clamp(core * 1.15, 0.0, 1.0)) * (core * 1.45 + innerGlow * 0.72)
                 + vColor * outerHalo;

        float alpha = clamp((core + innerGlow * 0.58 + outerHalo) * edgeMask * vBright * uReveal, 0.0, 1.0);
        gl_FragColor = vec4(col * vBright * edgeMask, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/* ============================================================================
 * 3. PHOTOREALISTIC ANDROMEDA-GRADE SPIRAL GALAXY SHADER (WITH REAL DARK DUST LANES!)
 *    Directly captures Reference Photo 2: blinding white core, sweeping arms, dark absorption veins
 * ============================================================================ */

function createPhotorealisticGalaxyMaterial(
  scheme: GalaxyColorScheme,
  seed: number,
  isEdgeOn = false
): THREE.ShaderMaterial {
  const fbmOctaves = 5;
  return new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: new THREE.Color(scheme.coreHex) },
      uInnerArm: { value: new THREE.Color(scheme.innerArmHex) },
      uOuterArm: { value: new THREE.Color(scheme.outerArmHex) },
      uDust: { value: new THREE.Color(scheme.dustHex) },
      uArmCount: { value: scheme.armCount },
      uTightness: { value: scheme.tightness },
      uAsym: { value: scheme.asymmetry },
      uEdgeOn: { value: isEdgeOn ? 1.0 : 0.0 },
      uSeed: { value: seed },
      uTime: { value: 0 },
      uReveal: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCore;
      uniform vec3 uInnerArm;
      uniform vec3 uOuterArm;
      uniform vec3 uDust;
      uniform float uArmCount;
      uniform float uTightness;
      uniform float uAsym;
      uniform float uEdgeOn;
      uniform float uSeed;
      uniform float uTime;
      uniform float uReveal;
      varying vec2 vUv;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < ${fbmOctaves}; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05 + vec2(4.7, 2.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;

        // Slight elliptical projection for tilted Andromeda / edge-on Sombrero look
        vec2 diskP = vec2(p.x, p.y * mix(1.0, 3.1, uEdgeOn));
        float r = length(diskP);
        if (r > 1.0) discard;

        float angle = atan(diskP.y, diskP.x) + uTime * 0.015;
        float logR = log(r + 0.065);

        // Domain-warped logarithmic spiral density waves
        vec2 warp = vec2(
          fbm(diskP * 4.5 + vec2(uSeed, 1.7)),
          fbm(diskP * 4.5 + vec2(8.2, uSeed))
        ) - 0.5;
        vec2 wp = diskP + warp * (0.14 + r * 0.16);
        float wR = length(wp);
        float wAngle = atan(wp.y, wp.x) + uTime * 0.015;

        float spiralPhase = wAngle * uArmCount + log(wR + 0.055) * uTightness;
        float armWave = 0.5 + 0.5 * cos(spiralPhase);
        float armRidge = pow(max(armWave, 0.0001), 1.85);
        float subArm = pow(max(0.5 + 0.5 * cos(spiralPhase * 2.0 + 1.1), 0.0001), 2.4) * 0.45;

        // Smooth organic filamentary structure along arms
        float clump = fbm(vec2(cos(wAngle) * 3.8, sin(wAngle) * 3.8) * (1.2 + wR * 3.2) + uSeed);
        float fineKnots = fbm(wp * 18.0 + uSeed * 2.3);

        // Resolved outer star-forming speckles (like Andromeda's blue/violet outer stellar halo)
        float starSpeckle = smoothstep(0.90, 0.995, hash2(floor(wp * 135.0 + uSeed * 17.0)));
        float outerHaloMask = smoothstep(0.14, 0.45, r) * (1.0 - smoothstep(0.52, 0.98, r));

        // Intense photographic galactic bulge (white-hot center fading naturally)
        float bulge = exp(-r * 6.8) * 2.6 + exp(-r * 3.1) * 0.92;
        float diskEnvelope = exp(-r * 2.55) * (1.0 - smoothstep(0.68, 1.0, r));

        // DARK VEINED INTERSTELLAR DUST LANES cutting sharply across near side & trailing arm edge!
        float dustWave = pow(max(0.5 + 0.5 * cos(spiralPhase - 0.85), 0.0001), 2.6);
        float dustFbm = fbm(wp * 10.5 + vec2(uSeed * 1.4, -3.2));
        float nearSideBoost = smoothstep(-0.35, 0.45, -diskP.y + uAsym);
        float edgeBand = uEdgeOn * exp(-pow(p.y * 14.0 + (dustFbm - 0.5) * 1.4, 2.0));
        float dustMask = clamp(
          (dustWave * smoothstep(0.36, 0.74, dustFbm) * (0.45 + 0.75 * nearSideBoost) * smoothstep(0.06, 0.22, r) * (1.0 - smoothstep(0.55, 0.88, r)))
          + edgeBand * smoothstep(0.32, 0.68, dustFbm) * 1.35,
          0.0,
          0.92
        );

        // Color progression: white-hot core -> inner violet/magenta/gold -> deep sapphire/outer halo
        float armStrength = (armRidge + subArm) * (0.45 + 0.75 * clump) * diskEnvelope;
        vec3 col = mix(uOuterArm, uInnerArm, smoothstep(0.65, 0.14, r));
        col *= (0.42 + armStrength * 2.25 + fineKnots * diskEnvelope * 0.55);

        // Add resolved bright star-forming knots & speckled outer blue-violet stars
        col += mix(uInnerArm, vec3(0.75, 0.85, 1.0), 0.55) * starSpeckle * outerHaloMask * (0.45 + armRidge * 1.15);

        // Add blinding photographic galactic core bulge
        col += uCore * bulge;

        // Apply real optical dust lane absorption (veins actually darken the bulge & arms behind them!)
        col = mix(col, uDust * 0.35, dustMask * 0.88);

        float radialEdge = 1.0 - smoothstep(0.52, 0.92, r);
        if (radialEdge <= 0.001) discard;
        float lum = max(col.r, max(col.g, col.b));
        float alpha = clamp((lum * 0.85 + dustMask * diskEnvelope * 0.85) * radialEdge * uReveal, 0.0, 1.0);

        gl_FragColor = vec4(col * radialEdge, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
}

/* ============================================================================
 * 5. RELATIVISTIC BLACK HOLE / QUASAR, VEIL REMNANT, COMET & CENTRAL WORMHOLE SHADERS
 * ============================================================================ */

function createBlackHoleAccretionMaterial(innerHex: number, outerHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: new THREE.Color(innerHex) },
      uOuter: { value: new THREE.Color(outerHex) },
      uTime: { value: 0 },
      uReveal: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInner;
      uniform vec3 uOuter;
      uniform float uTime;
      uniform float uReveal;
      varying vec2 vUv;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r < 0.22 || r > 1.0) discard;

        float a = atan(p.y, p.x);
        float streak1 = noise2(vec2(a * 4.0 + uTime * 1.1, r * 14.0));
        float streak2 = noise2(vec2(a * 9.0 + uTime * 2.1, r * 26.0));
        float gas = 0.45 + 0.55 * mix(streak1, streak2, 0.5);

        float innerCut = smoothstep(0.22, 0.30, r);
        float outerFade = 1.0 - smoothstep(0.42, 1.0, r);
        float photonRing = exp(-pow((r - 0.25) * 34.0, 2.0)) * 2.4;
        float doppler = 0.65 + 0.52 * cos(a - 0.7);

        vec3 col = mix(vec3(1.0), uInner, smoothstep(0.25, 0.44, r));
        col = mix(col, uOuter, smoothstep(0.44, 0.90, r));
        col *= (gas * doppler + photonRing);

        float alpha = (innerCut * outerFade * gas * 0.85 + photonRing * 0.72) * uReveal;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createVeilRemnantMaterial(innerHex: number, outerHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: new THREE.Color(innerHex) },
      uOuter: { value: new THREE.Color(outerHex) },
      uTime: { value: 0 },
      uReveal: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInner;
      uniform vec3 uOuter;
      uniform float uTime;
      uniform float uReveal;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;

      float hash3(vec3 p) {
        p = fract(p * vec3(443.8975, 397.2973, 491.1871));
        p += dot(p.zxy, p.yxz + 19.19);
        return fract(p.x * p.y * p.z);
      }
      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float rim = pow(max(1.0 - ndv, 0.0001), 3.0);
        float n1 = noise3(vPos * 6.5 + vec3(uTime * 0.04, 0.0, 1.4));
        float n2 = noise3(vPos * 14.0 - vec3(1.1, uTime * 0.05, 0.0));
        // Thin lace-like shockwave filaments (like the Veil Nebula)
        float lace = pow(max(1.0 - abs(n1 * 2.0 - 1.0), 0.0001), 2.5) * 0.7 + pow(max(1.0 - abs(n2 * 2.0 - 1.0), 0.0001), 3.0) * 0.5;

        vec3 col = mix(uInner, uOuter, rim);
        float alpha = clamp(rim * lace * 0.95 * uReveal, 0.0, 0.78);
        gl_FragColor = vec4(col * (0.9 + rim * 0.7), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createCometPlumeMaterial(ionHex: number, dustHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIon: { value: new THREE.Color(ionHex) },
      uDust: { value: new THREE.Color(dustHex) },
      uReveal: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uIon;
      uniform vec3 uDust;
      uniform float uReveal;
      varying vec2 vUv;

      void main() {
        // Head at uv = (0.14, 0.5), tail streaming toward +x
        vec2 headPos = vec2(0.14, 0.5);
        vec2 d = vUv - headPos;
        float coma = exp(-dot(d, d) * 340.0);
        float comaHalo = exp(-dot(d, d) * 58.0) * 0.45;

        float tx = clamp(d.x / 0.84, 0.0, 1.0);
        float maskTail = smoothstep(-0.02, 0.06, d.x) * pow(max(1.0 - tx, 0.0001), 1.8);

        // Straight crisp blue/tinted ion tail
        float ionWidth = 0.014 + tx * 0.055;
        float ionTail = exp(-pow(d.y / ionWidth, 2.0)) * maskTail * 0.62;

        // Slightly curved softer dust tail
        float dustY = d.y - tx * tx * 0.14;
        float dustWidth = 0.022 + tx * 0.11;
        float dustTail = exp(-pow(dustY / dustWidth, 2.0)) * maskTail * 0.36;

        vec3 col = vec3(1.0) * coma * 1.8 + uIon * (comaHalo + ionTail) + uDust * dustTail;
        float alpha = clamp((coma + comaHalo + ionTail + dustTail) * uReveal, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createGravitationalWormholeMaterial(
  coreHex: number,
  gasHex: number,
  rimHex: number,
  seed: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: new THREE.Color(coreHex) },
      uGas: { value: new THREE.Color(gasHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uSeed: { value: seed },
      uTime: { value: 0 },
      uReveal: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCore;
      uniform vec3 uGas;
      uniform vec3 uRim;
      uniform float uSeed;
      uniform float uTime;
      uniform float uReveal;
      varying vec2 vUv;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float a = atan(p.y, p.x);
        float invR = 1.0 / (r + 0.16);

        // Deep relativistic throat with subtle lensed starlight & smoky interstellar swirl
        float swirl = noise2(vec2(a * 3.0 + invR * 0.8 + uTime * 0.22, invR * 1.4 - uTime * 0.55 + uSeed));
        float fineSwirl = noise2(vec2(a * 7.0 - uTime * 0.35, invR * 2.8 - uTime * 0.85));
        float flow = mix(swirl, fineSwirl, 0.42);

        // Pitch-black gravitational shadow interior with faint distant star-field glints inside
        vec3 interior = mix(vec3(0.005, 0.006, 0.012), uGas * 0.55, flow * smoothstep(0.06, 0.58, r));
        float lensedStar = smoothstep(0.975, 0.999, hash2(floor(vec2(a * 22.0, invR * 14.0 - uTime * 0.25))));
        interior += uCore * lensedStar * 0.65 * smoothstep(0.10, 0.56, r) * (1.0 - smoothstep(0.60, 0.72, r));

        // Razor-sharp optical Einstein photon ring at r = 0.62
        float photonRing = exp(-pow((r - 0.62) * 32.0, 2.0));
        float outerGlow = exp(-pow((r - 0.64) * 7.5, 2.0)) * (0.55 + 0.45 * flow);
        float centerSpark = exp(-r * r * 52.0);

        vec3 col = interior + mix(uRim, uCore, 0.72) * photonRing * 2.1 + uGas * outerGlow * 0.68 + uCore * centerSpark * 0.95;

        float diskMask = 1.0 - smoothstep(0.64, 0.96, r);
        float alpha = clamp((diskMask * 0.96 + photonRing * 0.95 + outerGlow * 0.48) * uReveal, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
}

/* ============================================================================
 * 6. SCENE POPULATION HELPERS (17,000+ PINPOINT STARS, REAL GALAXIES, NEBULA RIDGES)
 * ============================================================================ */

function buildPinpointStarfieldAndOpenClusters(
  parent: THREE.Group,
  profile: UniverseAstroProfile,
  textures: interfaceTextureSet,
  rand: () => number,
  realm: BuiltUniverseSpace,
  pixelRatio: number
) {
  const starMat = createAstrophotographyStarMaterial(pixelRatio);
  realm.shaderMaterials.push(starMat);
  realm.starMaterials.push(starMat);
  realm.disposables.push(starMat);

  // 1. Main 3D Pinpoint Volumetric Starfield
  const n = profile.starCount;
  const positions = new Float32Array(n * 3);
  const colors = new Float32Array(n * 3);
  const sizes = new Float32Array(n);
  const brightness = new Float32Array(n);
  const phases = new Float32Array(n);

  // Authentic astronomical spectral colors matching Reference Photo 1 (including intense cobalt-blue jewels!)
  const cobaltBlue = new THREE.Color(0x3b6eff);
  const sapphireBlue = new THREE.Color(0x6fa8ff);
  const pureWhite = new THREE.Color(0xf8fbff);
  const warmCream = new THREE.Color(0xfff0d4);
  const dustyAmber = new THREE.Color(0xffb570);
  const roseRed = new THREE.Color(0xff8e9e);
  const accentCol = new THREE.Color(profile.accentStarHex);

  for (let i = 0; i < n; i++) {
    let x: number;
    let y: number;
    let z: number;

    if (i < Math.floor(n * 0.42)) {
      // Dense 3D deep-space volume surrounding the camera flight corridor (strong authentic parallax!)
      x = (rand() - 0.5) * 320;
      y = (rand() - 0.5) * 230;
      z = -120 + rand() * 320;
      if (Math.hypot(x, y, z) < 9.5) {
        x += x >= 0 ? 12 : -12;
      }
    } else {
      // Wide celestial sphere shell
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 160 + Math.pow(rand(), 0.72) * 460;
      x = r * Math.sin(phi) * Math.cos(theta);
      y = r * Math.cos(phi);
      z = r * Math.sin(phi) * Math.sin(theta);
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    // Power-law astronomical magnitude distribution:
    // 87% tiny pinpoint micro-stars, 11% crisp medium stars, 2% bright jewel stars (just like Ref Photo 1)
    const magRoll = rand();
    let sz: number;
    let br: number;
    if (magRoll < 0.87) {
      sz = 0.75 + rand() * 0.75;
      br = 0.25 + rand() * 0.48;
    } else if (magRoll < 0.982) {
      sz = 1.55 + rand() * 1.15;
      br = 0.62 + rand() * 0.34;
    } else {
      sz = 2.8 + rand() * 2.4;
      br = 0.92 + rand() * 0.25;
    }

    const colorRoll = rand();
    let c: THREE.Color;
    if (magRoll >= 0.982 && colorRoll < profile.brightBlueBias + 0.25) {
      c = rand() < 0.65 ? cobaltBlue : sapphireBlue;
    } else if (colorRoll < profile.brightBlueBias) {
      c = rand() < 0.55 ? sapphireBlue : cobaltBlue;
    } else if (colorRoll < 0.64) {
      c = pureWhite;
    } else if (colorRoll < 0.80) {
      c = warmCream;
    } else if (colorRoll < 0.91) {
      c = dustyAmber;
    } else if (colorRoll < 0.96) {
      c = roseRed;
    } else {
      c = accentCol;
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = sz;
    brightness[i] = br;
    phases[i] = rand() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  starGeo.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  realm.disposables.push(starGeo);

  parent.add(new THREE.Points(starGeo, starMat));

  // 2. Authentic Pleiades / Jewel-Box Open Star Clusters (like upper-right & mid-right of Ref Photo 1!)
  const clusterCount = profile.openClusterCount;
  for (let c = 0; c < clusterCount; c++) {
    const side = c % 2 === 0 ? 1 : -1;
    const cx = side * (26 + rand() * 48);
    const cy = (rand() - 0.5) * 44;
    const cz = -20 + rand() * 145;
    const cRad = 5.5 + rand() * 5.5;

    const clN = 115;
    const cPos = new Float32Array(clN * 3);
    const cCol = new Float32Array(clN * 3);
    const cSize = new Float32Array(clN);
    const cBright = new Float32Array(clN);
    const cPhase = new Float32Array(clN);

    for (let s = 0; s < clN; s++) {
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      const rad = Math.pow(rand(), 1.9) * cRad;
      cPos[s * 3] = Math.sin(ph) * Math.cos(th) * rad;
      cPos[s * 3 + 1] = Math.cos(ph) * rad;
      cPos[s * 3 + 2] = Math.sin(ph) * Math.sin(th) * rad;

      const isJewel = s < 10;
      const col = isJewel ? cobaltBlue : (rand() < 0.72 ? sapphireBlue : pureWhite);
      cCol[s * 3] = col.r;
      cCol[s * 3 + 1] = col.g;
      cCol[s * 3 + 2] = col.b;
      cSize[s] = isJewel ? 2.8 + rand() * 1.9 : 0.85 + rand() * 1.1;
      cBright[s] = isJewel ? 1.0 : 0.45 + rand() * 0.5;
      cPhase[s] = rand() * Math.PI * 2;
    }

    const clGeo = new THREE.BufferGeometry();
    clGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    clGeo.setAttribute('aColor', new THREE.BufferAttribute(cCol, 3));
    clGeo.setAttribute('aSize', new THREE.BufferAttribute(cSize, 1));
    clGeo.setAttribute('aBrightness', new THREE.BufferAttribute(cBright, 1));
    clGeo.setAttribute('aPhase', new THREE.BufferAttribute(cPhase, 1));
    realm.disposables.push(clGeo);

    const clGroup = new THREE.Group();
    clGroup.position.set(cx, cy, cz);
    clGroup.add(new THREE.Points(clGeo, starMat));

    // Faint blue reflection nebulosity whispering behind the open cluster (like Pleiades)
    const veilMat = new THREE.SpriteMaterial({
      map: textures.softGlowSprite,
      color: profile.clusterGlowHex,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    realm.disposables.push(veilMat);
    realm.revealMaterials.push({ mat: veilMat, baseOpacity: 0.16 });
    const veil = new THREE.Sprite(veilMat);
    veil.scale.set(cRad * 3.1, cRad * 2.5, 1);
    clGroup.add(veil);

    parent.add(clGroup);
  }
}

function buildPhotorealisticGalaxies(
  parent: THREE.Group,
  profile: UniverseAstroProfile,
  textures: interfaceTextureSet,
  sharedPlane: THREE.PlaneGeometry,
  rand: () => number,
  realm: BuiltUniverseSpace,
  pixelRatio: number
) {
  const starMat = createAstrophotographyStarMaterial(pixelRatio);
  realm.shaderMaterials.push(starMat);
  realm.starMaterials.push(starMat);
  realm.disposables.push(starMat);
  const cInner = new THREE.Color();
  const cOuter = new THREE.Color();
  const cOuterTint = new THREE.Color(0x93c5fd);
  const cCore = new THREE.Color();
  const cTmp = new THREE.Color();

  const galaxyTotal = profile.galaxyCount;
  for (let i = 0; i < galaxyTotal; i++) {
    const scheme = profile.galaxySchemes[i % profile.galaxySchemes.length];
    const isEdgeOn = i % 5 === 3;

    let gx: number;
    let gy: number;
    let gz: number;
    let scale: number;

    if (i < 8) {
      // Hero mid-range Andromeda-style galaxies flanking the 3D flight path at varied depths & inclinations
      const side = i % 2 === 0 ? 1 : -1;
      const tier = Math.floor(i / 2);
      const latR = 26 + rand() * 34;
      const ang = (side > 0 ? -0.35 : Math.PI - 0.35) + (rand() - 0.5) * 1.25;
      gx = Math.cos(ang) * latR;
      gy = Math.sin(ang) * (18 + rand() * 24) + (tier % 2 === 0 ? 6 : -6);
      gz = 132 - tier * 33 + (rand() - 0.5) * 14;
      scale = 20 + rand() * 18;
    } else {
      // Deep-field panoramic galaxies wrapping 360° across the dark cosmos
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      const dist = 125 + rand() * 235;
      gx = dist * Math.sin(ph) * Math.cos(th);
      gy = dist * Math.cos(ph) * 0.72;
      gz = dist * Math.sin(ph) * Math.sin(th) - 24;
      if (Math.hypot(gx, gy) < 30 && gz > -20 && gz < 160) {
        gx += gx >= 0 ? 36 : -36;
      }
      scale = 24 + rand() * 38;
    }

    const galGroup = new THREE.Group();
    galGroup.position.set(gx, gy, gz);
    // Natural oblique 3D galactic inclination (like Andromeda's 77° tilt in Reference Photo 2!)
    galGroup.rotation.set(
      (rand() - 0.5) * 1.9 + (isEdgeOn ? 0.15 : 0.65),
      (rand() - 0.5) * 1.8,
      (rand() - 0.5) * 2.4
    );

    const galMat = createPhotorealisticGalaxyMaterial(
      scheme,
      12.7 + i * 7.3,
      isEdgeOn
    );
    realm.shaderMaterials.push(galMat);
    realm.disposables.push(galMat);

    const galMesh = new THREE.Mesh(sharedPlane, galMat);
    galMesh.scale.set(scale, scale, 1);
    galGroup.add(galMesh);

    // 3D Resolved Star Halo & Companion Dwarf Galaxies (like M32 & M110 in Reference Photo 2!)
    if (i < 8) {
      const sCount = 260;
      const sPos = new Float32Array(sCount * 3);
      const sCol = new Float32Array(sCount * 3);
      const sSize = new Float32Array(sCount);
      const sBright = new Float32Array(sCount);
      const sPhase = new Float32Array(sCount);

      cInner.setHex(scheme.innerArmHex);
      cOuter.setHex(scheme.outerArmHex).lerp(cOuterTint, 0.45);
      cCore.setHex(scheme.coreHex);

      for (let s = 0; s < sCount; s++) {
        const arm = s % scheme.armCount;
        const t = Math.pow(rand(), 0.78);
        const rad = (0.08 + t * 0.44) * scale;
        const ang = (arm / scheme.armCount) * Math.PI * 2 + Math.log(t + 0.08) * scheme.tightness + (rand() - 0.5) * 1.25;
        sPos[s * 3] = Math.cos(ang) * rad;
        sPos[s * 3 + 1] = Math.sin(ang) * rad * (isEdgeOn ? 0.34 : 1.0);
        sPos[s * 3 + 2] = (rand() - 0.5) * scale * 0.05;

        cTmp.copy(cCore).lerp(cInner, Math.min(1, t * 1.4)).lerp(cOuter, Math.max(0, t - 0.45));
        sCol[s * 3] = cTmp.r;
        sCol[s * 3 + 1] = cTmp.g;
        sCol[s * 3 + 2] = cTmp.b;
        sSize[s] = 0.8 + rand() * 1.0;
        sBright[s] = 0.35 + rand() * 0.55;
        sPhase[s] = rand() * Math.PI * 2;
      }

      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      sGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
      sGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
      sGeo.setAttribute('aBrightness', new THREE.BufferAttribute(sBright, 1));
      sGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
      realm.disposables.push(sGeo);
      const resolvedStars = new THREE.Points(sGeo, starMat);
      galGroup.add(resolvedStars);

      // 1–2 Companion Dwarf Elliptical Galaxies (M32 & M110 style) orbiting near the grand spiral!
      const dwarfCount = i < 4 ? 2 : 1;
      for (let d = 0; d < dwarfCount; d++) {
        const dMat = new THREE.SpriteMaterial({
          map: textures.softGlowSprite,
          color: d === 0 ? scheme.coreHex : scheme.innerArmHex,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        realm.disposables.push(dMat);
        realm.revealMaterials.push({ mat: dMat, baseOpacity: 0.82 });
        const dwarf = new THREE.Sprite(dMat);
        const da = (d === 0 ? 1.15 : -2.2) + rand() * 0.5;
        const dr = scale * (0.38 + d * 0.22);
        dwarf.position.set(Math.cos(da) * dr, Math.sin(da) * dr, (rand() - 0.5) * 3.0);
        const dScale = scale * (d === 0 ? 0.13 : 0.18);
        dwarf.scale.set(dScale, dScale * (d === 0 ? 0.92 : 0.65), 1);
        galGroup.add(dwarf);
      }

      realm.spinners.push({ obj: resolvedStars, rz: 0.015 });
    }

    parent.add(galGroup);
    realm.spinners.push({ obj: galMesh, rz: 0.015 });
  }
}

function buildDeepSpaceObjects(
  parent: THREE.Group,
  profile: UniverseAstroProfile,
  sharedPlane: THREE.PlaneGeometry,
  sharedSphere: THREE.SphereGeometry,
  rand: () => number,
  realm: BuiltUniverseSpace
) {
  // 1. Relativistic Gargantua-Style Black Holes / Quasars
  for (let i = 0; i < profile.blackHoles.length; i++) {
    const bh = profile.blackHoles[i];
    const bhGroup = new THREE.Group();
    bhGroup.position.set(...bh.pos);
    bhGroup.rotation.set(...bh.rot);
    bhGroup.scale.setScalar(bh.scale);

    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const shadow = new THREE.Mesh(sharedSphere, shadowMat);
    shadow.scale.setScalar(2.3);
    bhGroup.add(shadow);

    const diskMat = createBlackHoleAccretionMaterial(bh.innerHex, bh.outerHex);
    realm.shaderMaterials.push(diskMat);
    const eqDisk = new THREE.Mesh(sharedPlane, diskMat);
    eqDisk.scale.set(22, 22, 1);
    eqDisk.rotation.x = Math.PI / 2;
    bhGroup.add(eqDisk);

    const lensedDisk = new THREE.Mesh(sharedPlane, diskMat);
    lensedDisk.scale.set(13.5, 13.5, 1);
    bhGroup.add(lensedDisk);

    realm.disposables.push(shadowMat, diskMat);
    parent.add(bhGroup);
    realm.spinners.push({ obj: eqDisk, rz: 0.24 });
  }

  // 3. Filamentous Veil / Helix Supernova Remnants
  for (let i = 0; i < profile.remnants.length; i++) {
    const sn = profile.remnants[i];
    const mat = createVeilRemnantMaterial(sn.innerHex, sn.outerHex);
    realm.shaderMaterials.push(mat);
    realm.disposables.push(mat);

    const shell = new THREE.Mesh(sharedSphere, mat);
    shell.position.set(...sn.pos);
    shell.scale.set(sn.scale, sn.scale * 0.86, sn.scale * 1.08);
    parent.add(shell);
    realm.spinners.push({ obj: shell, ry: 0.025, rx: 0.01 });
  }

  // 4. Photorealistic Dual-Tail Deep-Space Comets (Smooth GLSL Plume)
  for (let i = 0; i < profile.comets.length; i++) {
    const cm = profile.comets[i];
    const mat = createCometPlumeMaterial(cm.ionHex, cm.dustHex);
    realm.shaderMaterials.push(mat);
    realm.disposables.push(mat);

    const mesh = new THREE.Mesh(sharedPlane, mat);
    mesh.position.set(...cm.pos);
    mesh.rotation.set(...cm.rot);
    mesh.scale.set(28 * cm.scale, 11 * cm.scale, 1);
    parent.add(mesh);
  }

  // 5. Realistic Dark Carbonaceous & Silicate Space Rocks (Subtle Starlight Rim, Never Neon)
  const af = profile.darkAsteroids;
  const asteroidCount = af.count;
  const rockGeo = new THREE.DodecahedronGeometry(0.58, 1);
  const posAttr = rockGeo.attributes.position as THREE.BufferAttribute;
  for (let v = 0; v < posAttr.count; v++) {
    const vx = posAttr.getX(v);
    const vy = posAttr.getY(v);
    const vz = posAttr.getZ(v);
    const n = 0.72 + 0.44 * (0.5 + 0.5 * Math.sin(vx * 7.3 + vy * 5.1) * Math.cos(vz * 6.2));
    posAttr.setXYZ(v, vx * n, vy * n * 0.82, vz * n);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.14,
    flatShading: true,
  });

  const inst = new THREE.InstancedMesh(rockGeo, rockMat, asteroidCount);
  const dummy = new THREE.Object3D();
  const baseCol = new THREE.Color(0x2c2b30);
  const paleCol = new THREE.Color(0x52525b);
  const cTmp = new THREE.Color();

  for (let i = 0; i < asteroidCount; i++) {
    let ax = af.center[0] + (rand() - 0.5) * af.spread[0];
    let ay = af.center[1] + (rand() - 0.5) * af.spread[1];
    let az = af.center[2] + (rand() - 0.5) * af.spread[2];

    const radXY = Math.hypot(ax, ay);
    if (radXY < 13 && az > -10 && az < 155) {
      const k = 14 / Math.max(0.5, radXY);
      ax *= k;
      ay *= k;
    }

    dummy.position.set(ax, ay, az);
    dummy.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28);
    const sc = 0.35 + Math.pow(rand(), 2.0) * 1.9;
    dummy.scale.set(sc * (0.78 + rand() * 0.45), sc * (0.72 + rand() * 0.45), sc * (0.8 + rand() * 0.45));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);

    cTmp.copy(baseCol).lerp(paleCol, rand());
    inst.setColorAt(i, cTmp);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
  realm.disposables.push(rockGeo, rockMat, inst);
  realm.spinners.push({ obj: inst, ry: 0.005 });

  // 6. Central Photorealistic Gravitational-Lensed Wormhole Singularity at (0, 0, 0)
  const whGroup = new THREE.Group();
  const whMat = createGravitationalWormholeMaterial(
    profile.wormholeCoreHex,
    profile.wormholeGasHex,
    profile.wormholeRimHex,
    profile.wormholeSeed
  );
  realm.shaderMaterials.push(whMat);
  const whDisc = new THREE.Mesh(sharedPlane, whMat);
  whDisc.scale.set(16.0, 16.0, 1);
  whGroup.add(whDisc);

  const accMat = createBlackHoleAccretionMaterial(profile.wormholeRimHex, profile.wormholeGasHex);
  realm.shaderMaterials.push(accMat);
  const accDisc = new THREE.Mesh(sharedPlane, accMat);
  accDisc.scale.set(25.0, 25.0, 1);
  accDisc.rotation.set(1.24, 0.2, 0.3);
  whGroup.add(accDisc);

  realm.disposables.push(whMat, accMat);
  parent.add(whGroup);
  realm.spinners.push({ obj: accDisc, rz: 0.22 });
}

/* ============================================================================
 * 7. MAIN INTERIOR UNIVERSES SYSTEM
 * ============================================================================ */

export function createInteriorUniversesSystem(
  destinations: UniverseDestination[],
  textures: interfaceTextureSet,
  _maxAnisotropy = 4,
  evictInactiveRealms = false
): InteriorUniversesSystem {
  const container = new THREE.Group();
  container.visible = false;

  const builtRealms = new Map<number, BuiltUniverseSpace>();
  const maxCachedRealms = evictInactiveRealms ? 1 : 2;
  const sharedSkySphere = new THREE.SphereGeometry(920, 48, 32);
  const sharedPlane = new THREE.PlaneGeometry(1, 1);
  const sharedSphere = new THREE.SphereGeometry(1, 32, 24);

  let activeIndex: number | null = null;
  let currentReveal = 0;
  let currentPixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  function disposeRealmEntry(key: number, realm: BuiltUniverseSpace) {
    container.remove(realm.group);
    realm.disposables.forEach((d) => d.dispose());
    builtRealms.delete(key);
  }

  function buildRealm(dest: UniverseDestination): BuiltUniverseSpace {
    const profile = UNIVERSE_ASTRO_PROFILES[dest.heroType];
    const rand = createSeededRandom(95003 + dest.index * 8191);

    const group = new THREE.Group();
    const realm: BuiltUniverseSpace = {
      group,
      shaderMaterials: [],
      starMaterials: [],
      revealMaterials: [],
      spinners: [],
      disposables: [],
    };

    // 1. Pitch-Black Telescope Sky Dome
    const skyMat = createAstrophotographySkyDome(profile, dest.index * 4.3 + 1.1);
    realm.shaderMaterials.push(skyMat);
    realm.disposables.push(skyMat);
    const skyDome = new THREE.Mesh(sharedSkySphere, skyMat);
    skyDome.renderOrder = -25;
    group.add(skyDome);

    // 2. Crisp Distant Starlight Key & Rim for Dark Carbonaceous Space Rocks
    const starKey = new THREE.DirectionalLight(0xfff5e8, 1.4);
    starKey.position.set(70, 50, 90);
    group.add(starKey);

    const starRim = new THREE.DirectionalLight(profile.darkAsteroids.rimHex, 0.75);
    starRim.position.set(-80, -30, -40);
    group.add(starRim);

    // 3. Pinpoint Astrophotography Stars & Pleiades Open Clusters
    buildPinpointStarfieldAndOpenClusters(group, profile, textures, rand, realm, currentPixelRatio);

    // 4. Photorealistic Andromeda/Sombrero/Spiral Galaxies with Real Dark Dust Lanes & Dwarf Satellites
    buildPhotorealisticGalaxies(group, profile, textures, sharedPlane, rand, realm, currentPixelRatio);

    // 5. Relativistic Black Holes, Veil Remnants, Comets, Dark Asteroids & Central Wormhole
    buildDeepSpaceObjects(group, profile, sharedPlane, sharedSphere, rand, realm);

    group.visible = false;
    container.add(group);
    return realm;
  }

  function applyRevealToRealm(realm: BuiltUniverseSpace, reveal: number) {
    const r = Math.max(0, Math.min(1, reveal));
    for (let i = 0; i < realm.shaderMaterials.length; i++) {
      const m = realm.shaderMaterials[i];
      if (m.uniforms.uReveal) {
        m.uniforms.uReveal.value = r;
      }
    }
    for (let i = 0; i < realm.revealMaterials.length; i++) {
      const entry = realm.revealMaterials[i];
      entry.mat.opacity = entry.baseOpacity * r;
    }
  }

  function setReveal(progress: number) {
    currentReveal = Math.max(0, Math.min(1, progress));
    if (activeIndex === null) return;
    const realm = builtRealms.get(activeIndex);
    if (!realm) return;
    applyRevealToRealm(realm, currentReveal);
  }

  function setPixelRatio(dpr: number) {
    currentPixelRatio = dpr;
    builtRealms.forEach((realm) => {
      for (let i = 0; i < realm.starMaterials.length; i++) {
        realm.starMaterials[i].uniforms.uPixelRatio.value = dpr;
      }
    });
  }

  function showUniverse(index: number | null, initialReveal = 1.0) {
    if (activeIndex !== null) {
      const prev = builtRealms.get(activeIndex);
      if (prev) prev.group.visible = false;
    }

    activeIndex = index;
    if (index === null) {
      if (evictInactiveRealms && builtRealms.size > 0) {
        for (const [key, realm] of Array.from(builtRealms.entries())) {
          disposeRealmEntry(key, realm);
        }
      }
      container.visible = false;
      return;
    }

    let realm = builtRealms.get(index);
    if (realm) {
      // Refresh LRU position
      builtRealms.delete(index);
      builtRealms.set(index, realm);
    } else {
      while (builtRealms.size >= maxCachedRealms) {
        const oldestKey = builtRealms.keys().next().value;
        if (oldestKey === undefined) break;
        const oldestRealm = builtRealms.get(oldestKey);
        if (oldestRealm) disposeRealmEntry(oldestKey, oldestRealm);
        else builtRealms.delete(oldestKey);
      }
      const dest = destinations[index];
      if (!dest) return;
      realm = buildRealm(dest);
      builtRealms.set(index, realm);
    }

    currentReveal = Math.max(0, Math.min(1, initialReveal));
    applyRevealToRealm(realm, currentReveal);
    realm.group.visible = true;
    container.visible = true;
  }

  function update(elapsedTime: number, delta: number) {
    if (activeIndex === null) return;
    const realm = builtRealms.get(activeIndex);
    if (!realm || !realm.group.visible) return;

    for (let i = 0; i < realm.shaderMaterials.length; i++) {
      const mat = realm.shaderMaterials[i];
      if (mat.uniforms.uTime) {
        mat.uniforms.uTime.value = elapsedTime;
      }
    }
    for (let i = 0; i < realm.spinners.length; i++) {
      const s = realm.spinners[i];
      if (s.rx) s.obj.rotation.x += delta * s.rx;
      if (s.ry) s.obj.rotation.y += delta * s.ry;
      if (s.rz) s.obj.rotation.z += delta * s.rz;
    }
  }

  function dispose() {
    builtRealms.forEach((realm) => {
      realm.disposables.forEach((d) => d.dispose());
    });
    builtRealms.clear();
    sharedSkySphere.dispose();
    sharedPlane.dispose();
    sharedSphere.dispose();
  }

  return {
    container,
    showUniverse,
    setReveal,
    setPixelRatio,
    update,
    dispose,
  };
}
