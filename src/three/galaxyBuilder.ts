import * as THREE from 'three';
import { GalaxyNodeData, GalaxySpectralType, SpectralPaletteId } from '../types/cosmic';
import { interfaceTextureSet } from './proceduralTextures';

export interface GalaxyInstanceHandle {
  data: GalaxyNodeData;
  rootGroup: THREE.Group;
  basePosition: THREE.Vector3;
  primaryDisc: THREE.Mesh;
  dustDisc: THREE.Mesh;
  secondaryArmDisc: THREE.Mesh;
  volumetricStarCloud: THREE.Points;
  coreBulge: THREE.Mesh;
  gravitationalSheath: THREE.Mesh;
  accretionRing: THREE.Mesh;
  satelliteKnots: THREE.Group;
  flareSprite: THREE.Sprite;
  selectionRing: THREE.Mesh;
}

const PALETTE_TINTS: Record<
  SpectralPaletteId,
  Record<GalaxySpectralType, { emissive: number; sheath: number; ring: number; rimSecondary: number }>
> = {
  reference: {
    'violet-spiral': { emissive: 0xe9d5ff, sheath: 0xc084fc, ring: 0xfef3c7, rimSecondary: 0x99f6e4 },
    'golden-core': { emissive: 0xfef08a, sheath: 0xfde68a, ring: 0xfef9c3, rimSecondary: 0xe2e8f0 },
    'sapphire-disc': { emissive: 0xe2e8f0, sheath: 0x99f6e4, ring: 0xf8fafc, rimSecondary: 0xd8b4fe },
    'rose-elliptical': { emissive: 0xffedd5, sheath: 0xe9d5ff, ring: 0xfde68a, rimSecondary: 0xcbd5e1 },
  },
  'jwst-infrared': {
    'violet-spiral': { emissive: 0xf97316, sheath: 0xdc2626, ring: 0xfbbf24, rimSecondary: 0xfde047 },
    'golden-core': { emissive: 0xfef08a, sheath: 0xf59e0b, ring: 0xf97316, rimSecondary: 0xef4444 },
    'sapphire-disc': { emissive: 0x38bdf8, sheath: 0xf97316, ring: 0xfde047, rimSecondary: 0xfb923c },
    'rose-elliptical': { emissive: 0xef4444, sheath: 0xb91c1c, ring: 0xfca5a5, rimSecondary: 0xf59e0b },
  },
  ultraviolet: {
    'violet-spiral': { emissive: 0xa855f7, sheath: 0x38bdf8, ring: 0xe879f9, rimSecondary: 0x818cf8 },
    'golden-core': { emissive: 0xe879f9, sheath: 0x6366f1, ring: 0xc084fc, rimSecondary: 0x22d3ee },
    'sapphire-disc': { emissive: 0x22d3ee, sheath: 0x818cf8, ring: 0x67e8f9, rimSecondary: 0xe879f9 },
    'rose-elliptical': { emissive: 0xd946ef, sheath: 0x60a5fa, ring: 0xf0abfc, rimSecondary: 0x38bdf8 },
  },
  'dark-matter': {
    'violet-spiral': { emissive: 0x6366f1, sheath: 0x2dd4bf, ring: 0x818cf8, rimSecondary: 0x38bdf8 },
    'golden-core': { emissive: 0x38bdf8, sheath: 0x6366f1, ring: 0x2dd4bf, rimSecondary: 0x818cf8 },
    'sapphire-disc': { emissive: 0x14b8a6, sheath: 0x3b82f6, ring: 0x5eead4, rimSecondary: 0x6366f1 },
    'rose-elliptical': { emissive: 0x8b5cf6, sheath: 0x0ea5e9, ring: 0xc4b5fd, rimSecondary: 0x2dd4bf },
  },
};

function createVolumetricSpiralGeometry(
  arms: number,
  tightness: number,
  primaryHex: number,
  secondaryHex: number,
  starCount = 720
): THREE.BufferGeometry {
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);

  const cCore = new THREE.Color(0xffffff);
  const cPrimary = new THREE.Color(primaryHex);
  const cSecondary = new THREE.Color(secondaryHex);
  const cTemp = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const u1 = ((i * 16807) % 2147483647) / 2147483647;
    const u2 = ((i * 48271 + 13) % 2147483647) / 2147483647;
    const u3 = ((i * 69621 + 29) % 2147483647) / 2147483647;

    // 25% form the 3D oblate central globular bulge, 75% trace the logarithmic spiral arms
    const isBulgeStar = i < starCount * 0.25;
    const r = isBulgeStar ? Math.pow(u1, 1.5) * 0.28 : Math.pow(u1, 0.85) * 0.9;
    const arm = i % arms;
    const baseAngle = (arm * Math.PI * 2) / arms;
    const angle = isBulgeStar
      ? u2 * Math.PI * 2
      : baseAngle + r * tightness * Math.PI + (u2 - 0.5) * (0.32 + r * 0.42);

    const verticalEnvelope = isBulgeStar ? 0.18 * (1.0 - r * 2.2) : (1.0 - r * 0.82) * 0.12;
    const y = (u3 - 0.5) * 2.0 * verticalEnvelope;

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    if (r < 0.22) {
      cTemp.copy(cCore).lerp(cPrimary, r / 0.22);
    } else {
      cTemp.copy(cPrimary).lerp(cSecondary, (r - 0.22) / 0.78);
    }
    colors[i * 3] = cTemp.r;
    colors[i * 3 + 1] = cTemp.g;
    colors[i * 3 + 2] = cTemp.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function createGalaxiesSystem(
  nodes: GalaxyNodeData[],
  textures: interfaceTextureSet,
  _isSoftwareGl: boolean,
  _lowPowerMode = false
) {
  const container = new THREE.Group();
  const handles: GalaxyInstanceHandle[] = [];
  const hitProxies: THREE.Mesh[] = [];
  const customGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials = new Set<THREE.Material>();

  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.add(m);
    return m;
  };

  const discGeo = new THREE.CircleGeometry(1.0, 48);
  discGeo.rotateX(-Math.PI / 2);
  discGeo.computeTangents();

  const bulgeGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const sheathGeo = new THREE.SphereGeometry(0.5, 6, 6);
  const accretionRingGeo = new THREE.RingGeometry(0.8, 0.82, 8);
  const selectionRingGeo = new THREE.RingGeometry(1.16, 1.22, 16);
  selectionRingGeo.rotateX(-Math.PI / 2);

  const proxyGeo = new THREE.SphereGeometry(1.15, 10, 10);
  const invisibleMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  const spiralStarCount = 720;
  const starCloudGeos: Record<GalaxySpectralType, THREE.BufferGeometry> = {
    'violet-spiral': createVolumetricSpiralGeometry(2, 3.45, 0xfef3c7, 0xe9d5ff, spiralStarCount),
    'golden-core': createVolumetricSpiralGeometry(2, 3.25, 0xffffff, 0xfde68a, spiralStarCount),
    'sapphire-disc': createVolumetricSpiralGeometry(2, 3.6, 0xf8fafc, 0xcbd5e1, spiralStarCount),
    'rose-elliptical': createVolumetricSpiralGeometry(2, 2.85, 0xffedd5, 0xe2e8f0, spiralStarCount),
  };
  Object.values(starCloudGeos).forEach((g) => customGeometries.push(g));

  // Shared materials per spectral type (eliminates ~1,000 duplicate WebGL materials & shader uniform setups)
  const spectralTypes: GalaxySpectralType[] = [
    'violet-spiral',
    'golden-core',
    'sapphire-disc',
    'rose-elliptical',
  ];

  const primaryMatByType = {} as Record<GalaxySpectralType, THREE.MeshStandardMaterial>;
  const secondaryMatByType = {} as Record<GalaxySpectralType, THREE.MeshStandardMaterial>;
  const dustMatByType = {} as Record<GalaxySpectralType, THREE.MeshBasicMaterial>;
  const knotTintMatByType = {} as Record<GalaxySpectralType, THREE.SpriteMaterial>;

  spectralTypes.forEach((type) => {
    const maps = textures.galaxyMaps[type];
    const tint = PALETTE_TINTS.reference[type];

    primaryMatByType[type] = trackMat(
      new THREE.MeshStandardMaterial({
        map: maps.albedo,
        emissiveMap: maps.emissive,
        emissive: new THREE.Color(tint.emissive),
        emissiveIntensity: 0.72,
        normalMap: maps.normal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: maps.roughness,
        roughness: 0.45,
        metalness: 0.08,
        transparent: true,
        opacity: 0.92,
        alphaTest: 0.005,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );

    secondaryMatByType[type] = trackMat(
      new THREE.MeshStandardMaterial({
        map: maps.albedo,
        emissiveMap: maps.emissive,
        emissive: new THREE.Color(tint.ring),
        emissiveIntensity: 0.44,
        roughness: 0.65,
        metalness: 0.25,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );

    dustMatByType[type] = trackMat(
      new THREE.MeshBasicMaterial({
        map: maps.dust,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      })
    );

    knotTintMatByType[type] = trackMat(
      new THREE.SpriteMaterial({
        map: textures.softGlowSprite,
        color: tint.emissive,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
  });

  // Dedicated subtle materials for the central blazing quasar node (idx === 0)
  const centralMaps = textures.galaxyMaps[nodes[0]?.type ?? 'golden-core'];
  const centralTint = PALETTE_TINTS.reference[nodes[0]?.type ?? 'golden-core'];
  const centralPrimaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: centralMaps.albedo,
      emissiveMap: centralMaps.emissive,
      emissive: new THREE.Color(centralTint.emissive),
      emissiveIntensity: (nodes[0]?.coreIntensity ?? 3.1) * 0.36,
      normalMap: centralMaps.normal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: centralMaps.roughness,
      roughness: 0.45,
      metalness: 0.08,
      transparent: true,
      opacity: 0.25,
      alphaTest: 0.005,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  const centralSecondaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: centralMaps.albedo,
      emissiveMap: centralMaps.emissive,
      emissive: new THREE.Color(centralTint.ring),
      emissiveIntensity: (nodes[0]?.coreIntensity ?? 3.1) * 0.22,
      roughness: 0.65,
      metalness: 0.25,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );

  const knotWarmSpriteMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.softGlowSprite,
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const centralFlareMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.diffractionFlare,
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const spikeFlareMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.softGlowSprite,
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const softFlareMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.softGlowSprite,
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const starCloudMatByBucket = new Map<number, THREE.PointsMaterial>();
  const getStarCloudMat = (scale: number) => {
    const bucket = Math.max(1, Math.round(scale * 4));
    let mat = starCloudMatByBucket.get(bucket);
    if (!mat) {
      mat = trackMat(
        new THREE.PointsMaterial({
          size: 0.105 * (bucket / 4),
          map: textures.starPointSprite,
          vertexColors: true,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          sizeAttenuation: true,
        })
      );
      starCloudMatByBucket.set(bucket, mat);
    }
    return mat;
  };

  nodes.forEach((node, idx) => {
    const isCentralCore = idx === 0;
    const rootGroup = new THREE.Group();
    rootGroup.position.set(...node.position);
    rootGroup.rotation.set(...node.rotation);
    rootGroup.scale.setScalar(node.scale);
    rootGroup.userData = { galaxyId: node.id };

    // Part 1: Primary Photometric Spiral Disc
    const primaryDisc = new THREE.Mesh(
      discGeo,
      isCentralCore ? centralPrimaryMat : primaryMatByType[node.type]
    );
    primaryDisc.renderOrder = 2;
    rootGroup.add(primaryDisc);

    // Part 2: Dark Interstellar Dust Absorption Lanes
    const dustDisc = new THREE.Mesh(discGeo, dustMatByType[node.type]);
    dustDisc.position.y = 0.006;
    dustDisc.scale.setScalar(0.96);
    dustDisc.renderOrder = 3;
    if (isCentralCore) dustDisc.visible = false;
    rootGroup.add(dustDisc);

    // Part 3: Secondary Volumetric Counter-Tilted Arm Layer
    const secondaryArmDisc = new THREE.Mesh(
      discGeo,
      isCentralCore ? centralSecondaryMat : secondaryMatByType[node.type]
    );
    secondaryArmDisc.rotation.set(0.08, 0.45, -0.06);
    secondaryArmDisc.scale.set(0.92, 1.0, 0.92);
    secondaryArmDisc.renderOrder = 2;
    rootGroup.add(secondaryArmDisc);

    // Part 4: Volumetric Logarithmic Spiral & Globular Halo Cloud
    const volumetricStarCloud = new THREE.Points(
      starCloudGeos[node.type],
      getStarCloudMat(node.scale)
    );
    volumetricStarCloud.renderOrder = 3;
    rootGroup.add(volumetricStarCloud);

    // Parts 5, 6, 7: Lightweight invisible placeholders for handle compatibility
    const coreBulge = new THREE.Mesh(bulgeGeo, invisibleMat);
    coreBulge.visible = false;
    const gravitationalSheath = new THREE.Mesh(sheathGeo, invisibleMat);
    gravitationalSheath.visible = false;
    const accretionRing = new THREE.Mesh(accretionRingGeo, invisibleMat);
    accretionRing.visible = false;
    const selectionRing = new THREE.Mesh(selectionRingGeo, invisibleMat);
    selectionRing.visible = false;

    // Part 8: Soft Volumetric Globular Cluster Satellites
    const satelliteKnots = new THREE.Group();
    const tintKnotMat = knotTintMatByType[node.type];
    const knotCount = 4;
    for (let k = 0; k < knotCount; k++) {
      const angle = (k / Math.max(1, knotCount)) * Math.PI * 2 + idx * 0.7;
      const dist = 0.38 + (k % 3) * 0.16;
      const knotSprite = new THREE.Sprite(k % 2 === 0 ? knotWarmSpriteMat : tintKnotMat);
      knotSprite.position.set(
        Math.cos(angle) * dist,
        (k % 2 === 0 ? 1 : -1) * 0.03,
        Math.sin(angle) * dist
      );
      const s = 0.16 + (k % 2) * 0.08;
      knotSprite.scale.set(s, s, 1);
      satelliteKnots.add(knotSprite);
    }
    rootGroup.add(satelliteKnots);

    // Part 9: Core Volumetric Corona Sprite
    const flareSprite = new THREE.Sprite(
      isCentralCore ? centralFlareMat : node.hasDiffractionSpikes ? spikeFlareMat : softFlareMat
    );
    const flareScale = isCentralCore ? 4.2 : node.hasDiffractionSpikes ? 1.15 : 0.68;
    flareSprite.scale.set(flareScale, flareScale, 1);
    flareSprite.renderOrder = 5;
    rootGroup.add(flareSprite);

    const proxy = new THREE.Mesh(proxyGeo, invisibleMat);
    proxy.layers.set(1);
    proxy.userData = { galaxyId: node.id };
    rootGroup.add(proxy);
    hitProxies.push(proxy);

    container.add(rootGroup);
    handles.push({
      data: node,
      rootGroup,
      basePosition: new THREE.Vector3(...node.position),
      primaryDisc,
      dustDisc,
      secondaryArmDisc,
      volumetricStarCloud,
      coreBulge,
      gravitationalSheath,
      accretionRing,
      satelliteKnots,
      flareSprite,
      selectionRing,
    });
  });

  function applyPalette(palette: SpectralPaletteId) {
    spectralTypes.forEach((type) => {
      const tint = PALETTE_TINTS[palette][type];
      primaryMatByType[type].emissive.setHex(tint.emissive);
      secondaryMatByType[type].emissive.setHex(tint.ring);
      knotTintMatByType[type].color.setHex(tint.emissive);
    });
    const centralType = nodes[0]?.type ?? 'golden-core';
    const cTint = PALETTE_TINTS[palette][centralType];
    centralPrimaryMat.emissive.setHex(cTint.emissive);
    centralSecondaryMat.emissive.setHex(cTint.ring);
  }

  function dispose() {
    discGeo.dispose();
    bulgeGeo.dispose();
    sheathGeo.dispose();
    accretionRingGeo.dispose();
    selectionRingGeo.dispose();
    proxyGeo.dispose();
    customGeometries.forEach((g) => g.dispose());
    ownedMaterials.forEach((m) => m.dispose());
    ownedMaterials.clear();
  }

  return {
    container,
    handles,
    hitProxies,
    applyPalette,
    dispose,
  };
}
