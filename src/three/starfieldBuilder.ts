import * as THREE from 'three';
import { interfaceTextureSet } from './proceduralTextures';

export function createDeepSpaceStarfield(
  textures: interfaceTextureSet,
  _lowPowerMode = false
) {
  const container = new THREE.Group();

  // Layer 1: Crisp Pinpoint Field Stars (White, Warm Cream-Gold, Pale Aqua, Soft Lavender)
  const starCount = 6500;
  const starGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xfef9c3),
    new THREE.Color(0xfde68a),
    new THREE.Color(0xe2e8f0),
    new THREE.Color(0x99f6e4),
    new THREE.Color(0xe9d5ff),
    new THREE.Color(0xfef3c7),
  ];

  for (let i = 0; i < starCount; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 23421.631) % 1;
    const z = (Math.sin(i * 39.346) * 65432.123) % 1;

    positions[i * 3] = (x - Math.floor(x) - 0.5) * 340;
    positions[i * 3 + 1] = (y - Math.floor(y) - 0.5) * 300;
    positions[i * 3 + 2] = (z - Math.floor(z) - 0.5) * 340;

    const col = palette[i % palette.length];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 0.75,
    map: textures.starPointSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.80,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  container.add(starPoints);

  // Layer 2: Golden-White Star Swarms distributed across the central nexus AND throughout the 3D volume
  const swarmCount = 1600;
  const swarmGeo = new THREE.BufferGeometry();
  const swarmPositions = new Float32Array(swarmCount * 3);
  const swarmColors = new Float32Array(swarmCount * 3);

  const swarmPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xfef08a),
    new THREE.Color(0xfde68a),
    new THREE.Color(0xfef9c3),
    new THREE.Color(0x99f6e4),
  ];

  const clusterCenters = [
    [-0.8, 0.6, 2.0, 9.0],
    [-22.0, -14.0, 12.0, 14.0],
    [24.0, 16.0, -10.0, 14.0],
    [-28.0, 22.0, -18.0, 15.0],
    [26.0, -20.0, 18.0, 15.0],
    [0.0, 28.0, 26.0, 15.0],
    [0.0, -28.0, -26.0, 15.0],
    [-42.0, 0.0, 32.0, 18.0],
    [42.0, 0.0, -32.0, 18.0],
  ];

  for (let i = 0; i < swarmCount; i++) {
    const u1 = ((i * 16807) % 2147483647) / 2147483647;
    const u2 = ((i * 48271 + 19) % 2147483647) / 2147483647;
    const u3 = ((i * 69621 + 37) % 2147483647) / 2147483647;

    const cPick = i < swarmCount * 0.28 ? 0 : 1 + (i % (clusterCenters.length - 1));
    const [cx, cy, cz, maxSpread] = clusterCenters[cPick];

    const r = Math.pow(u1, 1.35) * maxSpread;
    const theta = u2 * Math.PI * 2.0;
    const phi = Math.acos(2.0 * u3 - 1.0);

    swarmPositions[i * 3] = cx + r * Math.sin(phi) * Math.cos(theta);
    swarmPositions[i * 3 + 1] = cy + r * Math.sin(phi) * Math.sin(theta);
    swarmPositions[i * 3 + 2] = cz + r * Math.cos(phi);

    const col = swarmPalette[i % swarmPalette.length];
    swarmColors[i * 3] = col.r;
    swarmColors[i * 3 + 1] = col.g;
    swarmColors[i * 3 + 2] = col.b;
  }

  swarmGeo.setAttribute('position', new THREE.BufferAttribute(swarmPositions, 3));
  swarmGeo.setAttribute('color', new THREE.BufferAttribute(swarmColors, 3));

  const swarmGlowMat = new THREE.PointsMaterial({
    size: 1.18,
    map: textures.softGlowSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const swarmGlowPoints = new THREE.Points(swarmGeo, swarmGlowMat);
  swarmGlowPoints.renderOrder = 3;
  container.add(swarmGlowPoints);

  const swarmPinMat = new THREE.PointsMaterial({
    size: 0.76,
    map: textures.starPointSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const swarmPinPoints = new THREE.Points(swarmGeo, swarmPinMat);
  swarmPinPoints.renderOrder = 4;
  container.add(swarmPinPoints);

  function update(densityScale: number) {
    starMat.opacity = Math.min(1.0, 0.80 * densityScale);
    swarmGlowMat.opacity = Math.min(1.0, 0.44 * densityScale);
    swarmPinMat.opacity = Math.min(1.0, 0.88 * densityScale);
  }

  function dispose() {
    starGeo.dispose();
    starMat.dispose();
    swarmGeo.dispose();
    swarmGlowMat.dispose();
    swarmPinMat.dispose();
  }

  return {
    container,
    update,
    dispose,
  };
}
