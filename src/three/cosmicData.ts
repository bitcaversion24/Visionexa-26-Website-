import {
  GalaxyNodeData,
  FilamentConnection,
  CameraPreset,
  GalaxySpectralType,
  UniverseDestination,
} from '../types/cosmic';

function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const SPECTRAL_TYPES: GalaxySpectralType[] = [
  'golden-core',
  'violet-spiral',
  'sapphire-disc',
  'rose-elliptical',
];

const TINT_TYPES: FilamentConnection['colorTint'][] = [
  'violet-cyan',
  'blue-gold',
  'deep-blue',
  'warm-amber',
];

function buildUniverseCosmicWeb(): {
  nodes: GalaxyNodeData[];
  connections: FilamentConnection[];
} {
  const rand = createSeededRandom(20261129);
  const nodes: GalaxyNodeData[] = [];

  // 1. Central Supercluster Nexus at Origin
  nodes.push({
    id: 'uni-0',
    name: 'Universe 1',
    designation: 'NGC-1000',
    type: 'golden-core',
    position: [-0.8, 0.6, 2.0],
    rotation: [0.35, 0.2, -0.25],
    scale: 3.2,
    coreIntensity: 3.1,
    hasDiffractionSpikes: true,
    redshift: 'z = 0.0082',
    stellarMass: '3.8 × 10¹² M☉',
    haloRadius: '480 kpc',
    filamentCount: 6,
    description: 'Central supercluster core of the Multiverse cosmic web.',
  });

  let idx = 1;

  // 2. Inner Isotropic 3D Core Lattice: 4 x 4 x 4 = 64 cells across X, Y, Z in [-64, +64]
  // Slightly expanded spacing with controlled jitter so universes have breathing room between them
  const innerN = 4;
  const innerSpan = 128; // [-64, +64] in X, Y, and Z
  const innerStep = innerSpan / innerN;

  for (let iz = 0; iz < innerN; iz++) {
    for (let iy = 0; iy < innerN; iy++) {
      for (let ix = 0; ix < innerN; ix++) {
        const bx = -innerSpan / 2 + (ix + 0.5) * innerStep;
        const by = -innerSpan / 2 + (iy + 0.5) * innerStep;
        const bz = -innerSpan / 2 + (iz + 0.5) * innerStep;

        const x = bx + (rand() - 0.5) * innerStep * 0.50;
        const y = by + (rand() - 0.5) * innerStep * 0.50;
        const z = bz + (rand() - 0.5) * innerStep * 0.50;

        if (x * x + y * y + z * z < 100.0) continue;

        const type = SPECTRAL_TYPES[(idx + ix + iy + iz) % SPECTRAL_TYPES.length];
        const scale = 2.55 + rand() * 1.45;

        nodes.push({
          id: `uni-${idx}`,
          name: `Universe ${idx + 1}`,
          designation: `NGC-${1000 + idx * 73}`,
          type,
          position: [x, y, z],
          rotation: [
            (rand() - 0.5) * 2.2,
            (rand() - 0.5) * 2.2,
            (rand() - 0.5) * 2.2,
          ],
          scale,
          coreIntensity: 2.0 + rand() * 0.75,
          hasDiffractionSpikes: idx % 5 === 0,
          redshift: `z = ${(0.009 + rand() * 0.035).toFixed(4)}`,
          stellarMass: `${(1.3 + rand() * 2.6).toFixed(1)} × 10¹² M☉`,
          haloRadius: `${Math.round(300 + rand() * 260)} kpc`,
          filamentCount: 5,
          description: 'Interconnected universe node within the 3D neural web.',
        });
        idx++;
      }
    }
  }

  // 3. Outer Full-Viewport 3D Surround Lattice: 5 x 5 x 5 across X, Y, Z in [-175, +175]
  // Completely surrounds the inner core in all 3 dimensions (X, Y, Z) with balanced spacing
  const outerN = 5;
  const outerSpanX = 350; // [-175, +175]
  const outerSpanY = 288; // [-144, +144]
  const outerSpanZ = 350; // [-175, +175]
  const stepX = outerSpanX / outerN;
  const stepY = outerSpanY / outerN;
  const stepZ = outerSpanZ / outerN;

  for (let iz = 0; iz < outerN; iz++) {
    for (let iy = 0; iy < outerN; iy++) {
      for (let ix = 0; ix < outerN; ix++) {
        // Skip the central 3x3x3 cells where the inner lattice already sits
        if (ix >= 1 && ix <= 3 && iy >= 1 && iy <= 3 && iz >= 1 && iz <= 3) {
          continue;
        }

        const bx = -outerSpanX / 2 + (ix + 0.5) * stepX;
        const by = -outerSpanY / 2 + (iy + 0.5) * stepY;
        const bz = -outerSpanZ / 2 + (iz + 0.5) * stepZ;

        const x = bx + (rand() - 0.5) * stepX * 0.50;
        const y = by + (rand() - 0.5) * stepY * 0.50;
        const z = bz + (rand() - 0.5) * stepZ * 0.50;

        const type = SPECTRAL_TYPES[(idx + ix * 2 + iy + iz) % SPECTRAL_TYPES.length];
        const scale = 2.9 + rand() * 1.65;

        nodes.push({
          id: `uni-${idx}`,
          name: `Universe ${idx + 1}`,
          designation: `NGC-${1000 + idx * 73}`,
          type,
          position: [x, y, z],
          rotation: [
            (rand() - 0.5) * 2.2,
            (rand() - 0.5) * 2.2,
            (rand() - 0.5) * 2.2,
          ],
          scale,
          coreIntensity: 2.0 + rand() * 0.75,
          hasDiffractionSpikes: idx % 6 === 0,
          redshift: `z = ${(0.012 + rand() * 0.045).toFixed(4)}`,
          stellarMass: `${(1.4 + rand() * 2.8).toFixed(1)} × 10¹² M☉`,
          haloRadius: `${Math.round(310 + rand() * 280)} kpc`,
          filamentCount: 5,
          description: 'Interconnected universe node within the 3D neural web.',
        });
        idx++;
      }
    }
  }

  // Connect EVERY universe in the 3D volume to its 5 nearest 3D neighbors
  // forming a continuous, isotropic 360-degree 3D neural network in X, Y, and Z
  const connections: FilamentConnection[] = [];
  const existingPairs = new Set<string>();

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    const distances: { index: number; distSq: number }[] = [];

    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const b = nodes[j];
      const dx = a.position[0] - b.position[0];
      const dy = a.position[1] - b.position[1];
      const dz = a.position[2] - b.position[2];
      const distSq = dx * dx + dy * dy + dz * dz;
      distances.push({ index: j, distSq });
    }

    distances.sort((p1, p2) => p1.distSq - p2.distSq);

    const neighborCount = i === 0 ? 8 : 6;
    for (let k = 0; k < neighborCount; k++) {
      const targetIdx = distances[k].index;
      const pairKey = i < targetIdx ? `${i}-${targetIdx}` : `${targetIdx}-${i}`;
      if (existingPairs.has(pairKey)) continue;
      existingPairs.add(pairKey);

      const cIdx = connections.length;
      connections.push({
        id: `fil-${cIdx}`,
        fromId: a.id,
        toId: nodes[targetIdx].id,
        thickness: k < 4 ? 0.34 + (cIdx % 3) * 0.05 : 0.22 + (cIdx % 2) * 0.04,
        colorTint: TINT_TYPES[cIdx % TINT_TYPES.length],
        strandCount: 4,
      });
    }
  }

  return { nodes, connections };
}

const UNIVERSE_WEB = buildUniverseCosmicWeb();

export const GALAXY_NODES: GalaxyNodeData[] = UNIVERSE_WEB.nodes;
export const FILAMENT_CONNECTIONS: FilamentConnection[] = UNIVERSE_WEB.connections;

/**
 * Picks the closest real neuron universe node to a desired 3D anchor coordinate
 * so each of the 7 top buttons flies toward a distinct, visually spread-out
 * neuron universe inside the zoomed-out 3D web.
 */
function pickDistinctNodeId(
  targetPos: [number, number, number],
  usedIds: Set<string>
): string {
  let bestId = GALAXY_NODES[0].id;
  let bestDistSq = Infinity;

  for (let i = 0; i < GALAXY_NODES.length; i++) {
    const n = GALAXY_NODES[i];
    if (usedIds.has(n.id)) continue;
    const dx = n.position[0] - targetPos[0];
    const dy = n.position[1] - targetPos[1];
    const dz = n.position[2] - targetPos[2];
    const dSq = dx * dx + dy * dy + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestId = n.id;
    }
  }
  usedIds.add(bestId);
  return bestId;
}

const _usedFeaturedIds = new Set<string>(['uni-0']);

export const FEATURED_UNIVERSES: UniverseDestination[] = [
  {
    index: 0,
    number: 1,
    slug: 'techverse',
    nodeId: 'uni-0',
    name: 'Techverse',
    shortLabel: 'Techverse',
    objectLabel: 'Quantum Wormhole Singularity',
    accentHex: '#42d9ff',
    primaryColor: 0x42d9ff,
    secondaryColor: 0x0ea5e9,
    nebulaTint: 0x0369a1,
    interiorBgHex: 0x01040b,
    heroType: 'techverse-nexus',
    highlights: 'Sapphire Spiral Galaxies · Twin Pulsars · Ice Comets & Cyan Nebulae',
  },
  {
    index: 1,
    number: 2,
    slug: 'gameverse',
    nodeId: pickDistinctNodeId([-28, 22, 16], _usedFeaturedIds),
    name: 'Gameverse',
    shortLabel: 'Gameverse',
    objectLabel: 'Prismatic Dimensional Rift',
    accentHex: '#c084fc',
    primaryColor: 0xc084fc,
    secondaryColor: 0x3b82f6,
    nebulaTint: 0x7e22ce,
    interiorBgHex: 0x04020d,
    heroType: 'gameverse-arena',
    highlights: 'Violet Spiral Galaxies · Amethyst Pulsars · Drifting Crystal Shards',
  },
  {
    index: 2,
    number: 3,
    slug: 'vibeverse',
    nodeId: pickDistinctNodeId([30, 18, 14], _usedFeaturedIds),
    name: 'Vibeverse',
    shortLabel: 'Vibeverse',
    objectLabel: 'Harmonic Nebula Wormhole',
    accentHex: '#f472b6',
    primaryColor: 0xf472b6,
    secondaryColor: 0xa855f7,
    nebulaTint: 0xdb2777,
    interiorBgHex: 0x09020e,
    heroType: 'vibeverse-soundstage',
    highlights: 'Rose-Magenta Emission Nebulae · Supernova Shells · Dual-Tail Comets',
  },
  {
    index: 3,
    number: 4,
    slug: 'aiverse',
    nodeId: pickDistinctNodeId([-26, -20, 18], _usedFeaturedIds),
    name: 'AIverse',
    shortLabel: 'AIverse',
    objectLabel: 'Neural Singularity Oculus',
    accentHex: '#a5a6ff',
    primaryColor: 0xa5a6ff,
    secondaryColor: 0x67e8f9,
    nebulaTint: 0x818cf8,
    interiorBgHex: 0x02040e,
    heroType: 'aiverse-synapse',
    highlights: 'Relativistic Black-Hole Quasars · Indigo Mega-Galaxies · Star Clusters',
  },
  {
    index: 4,
    number: 5,
    slug: 'cyberverse',
    nodeId: pickDistinctNodeId([28, -22, 16], _usedFeaturedIds),
    name: 'Cyberverse',
    shortLabel: 'Cyberverse',
    objectLabel: 'Molten Horizon Singularity',
    accentHex: '#fb923c',
    primaryColor: 0xfb923c,
    secondaryColor: 0xfbbf24,
    nebulaTint: 0xc2410c,
    interiorBgHex: 0x080302,
    heroType: 'cyberverse-fortress',
    highlights: 'Starburst Amber Galaxies · Fiery Supernovae · Metallic Asteroid Fields',
  },
  {
    index: 5,
    number: 6,
    slug: 'humanverse',
    nodeId: pickDistinctNodeId([0, 32, -16], _usedFeaturedIds),
    name: 'Humanverse',
    shortLabel: 'Humanverse',
    objectLabel: 'Starlight Wormhole Core',
    accentHex: '#7dd3c7',
    primaryColor: 0x7dd3c7,
    secondaryColor: 0x3b82f6,
    nebulaTint: 0xc026d3,
    interiorBgHex: 0x02040a,
    heroType: 'humanverse-metropolis',
    highlights: 'Deep-Field Hubble Galaxies · Helix Planetary Nebulae · Rich Starfields',
  },
  {
    index: 6,
    number: 7,
    slug: 'futureverse',
    nodeId: pickDistinctNodeId([0, -32, -16], _usedFeaturedIds),
    name: 'Futureverse',
    shortLabel: 'Futureverse',
    objectLabel: 'Golden Chrono-Wormhole',
    accentHex: '#fbbf24',
    primaryColor: 0xfbbf24,
    secondaryColor: 0x38bdf8,
    nebulaTint: 0x22c55e,
    interiorBgHex: 0x020809,
    heroType: 'futureverse-solarpunk',
    highlights: 'Golden-Core Galaxies · Emerald Star-Forming Nebulae · Twin Comets',
  },
];

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'reference-match',
    label: 'Cosmic Neural Universe',
    position: [0.0, 0.0, 56.0],
    target: [0.0, 0.0, 0.0],
    fov: 62,
    description: 'Zoomed-out 360-degree isotropic 3D neural universe web',
  },
];
