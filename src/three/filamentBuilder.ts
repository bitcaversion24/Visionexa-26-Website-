import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FilamentConnection, GalaxyNodeData, SpectralPaletteId } from '../types/cosmic';
import { interfaceTextureSet } from './proceduralTextures';

const _spinePoint = new THREE.Vector3();
const _vertexPos = new THREE.Vector3();
const _radialDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _altUp = new THREE.Vector3(1, 0, 0);

function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createSculptedTendrilTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  baseRadius: number,
  radialSegments: number,
  mode: 'plasma-veil' | 'plasma-core'
): THREE.BufferGeometry {
  const geo = new THREE.TubeGeometry(curve, tubularSegments, baseRadius, radialSegments, false);
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const ringStride = radialSegments + 1;

  for (let seg = 0; seg <= tubularSegments; seg++) {
    const u = seg / tubularSegments;
    // Fast direct parameter evaluation (1x per ring instead of arc-length binary search per vertex)
    curve.getPoint(u, _spinePoint);

    let radiusMultiplier = 1.0;
    if (mode === 'plasma-veil') {
      const distFromCenter = Math.abs(u - 0.5) * 2.0;
      const organicWave = 0.88 + 0.25 * Math.sin(u * Math.PI * 4.0);
      const hubFlare = 1.75 * distFromCenter * distFromCenter;
      radiusMultiplier = (0.72 + hubFlare) * organicWave;
    } else {
      const distFromCenter = Math.abs(u - 0.5) * 2.0;
      const hubFlare = 1.3 * Math.pow(distFromCenter, 2.2);
      radiusMultiplier = 0.48 + hubFlare;
    }

    const rowOffset = seg * ringStride;
    for (let r = 0; r < ringStride; r++) {
      const i = rowOffset + r;
      if (i >= posAttr.count) break;
      _vertexPos.fromBufferAttribute(posAttr, i);
      _radialDir.subVectors(_vertexPos, _spinePoint);
      _vertexPos.copy(_spinePoint).addScaledVector(_radialDir, radiusMultiplier);
      posAttr.setXYZ(i, _vertexPos.x, _vertexPos.y, _vertexPos.z);
      uvAttr.setXY(i, u * 3.0, uvAttr.getY(i));
    }
  }

  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Photorealistic Volumetric Ionized Plasma & Lightning Shader
 * Uses Gaussian view-angle feathering (zero hard tube edges) + domain-warped FBM turbulence.
 */
function createPlasmaLightningShader(
  textures: interfaceTextureSet,
  coreColorHex: number,
  rimColorHex: number,
  baseOpacity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreColorHex) },
      uRimColor: { value: new THREE.Color(rimColorHex) },
      uFilamentMap: { value: textures.filamentMap },
      uAlphaMap: { value: textures.filamentAlphaMap },
      uTime: { value: 0 },
      uOpacity: { value: baseOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform sampler2D uFilamentMap;
      uniform sampler2D uAlphaMap;
      uniform float uTime;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float normLen = length(vNormal);
        vec3 safeNormal = normLen > 0.0001 ? vNormal / normLen : vec3(0.0, 0.0, 1.0);
        float ndotv = abs(dot(viewDir, safeNormal));

        // Smooth Gaussian cross-section: zero hard cylindrical rim, pure volumetric gas falloff
        float softEdgeMask = smoothstep(0.0, 0.52, ndotv);
        float coreBeam = pow(max(ndotv, 0.0001), 2.2);
        float gasAura = pow(max(ndotv, 0.0001), 0.9) * softEdgeMask;

        // Domain-warped multi-layer plasma turbulence
        vec2 warpUv = vec2(vUv.x * 0.85 - uTime * 0.035, vUv.y * 1.5);
        vec2 warpSample = texture2D(uFilamentMap, warpUv).rg * 0.22;

        vec2 flowUv1 = vec2(vUv.x - uTime * 0.042, vUv.y * 1.8) + warpSample;
        vec2 flowUv2 = vec2(vUv.x * 1.35 + uTime * 0.028, vUv.y * 2.6 + 0.35) - warpSample * 0.8;

        vec4 tex1 = texture2D(uFilamentMap, flowUv1);
        float density1 = texture2D(uAlphaMap, flowUv1).r;
        float density2 = texture2D(uAlphaMap, flowUv2).r;
        float plasmaDensity = density1 * 0.65 + density2 * 0.55;

        // Sharp undulating lightning ridge inside the gas cloud
        float lightningRidge = pow(clamp(plasmaDensity, 0.0001, 1.0), 2.4) * coreBeam;

        float uNorm = clamp(vUv.x / 3.0, 0.0, 1.0);
        float endFade = smoothstep(0.0, 0.09, uNorm) * smoothstep(1.0, 0.91, uNorm);

        vec3 gasColor = mix(uRimColor, uCoreColor, coreBeam * 0.65 + plasmaDensity * 0.35);
        vec3 hotWhite = vec3(0.97, 0.99, 1.0) * lightningRidge * 0.35;
        vec3 finalRgb = gasColor * (tex1.rgb * 0.35 + gasAura * 0.45) + hotWhite;

        float finalAlpha = (gasAura * plasmaDensity * 0.28 + lightningRidge * 0.22) * endFade * uOpacity;
        gl_FragColor = vec4(finalRgb, clamp(finalAlpha, 0.0, 0.28));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Custom Animated Shader for Branches Made of Stars
 * Renders thousands of closely-packed blue, red, and white stars that form the 3D neural branches.
 */
function createBranchShinyStarShader(): THREE.ShaderMaterial {
  const maxPointSize = '17.5';
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.9999 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;

      uniform float uTime;

      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = aColor;

        // Asynchronous twinkle at 0.9999 intensity along the star-branches
        float wave1 = 0.5 + 0.5 * sin(uTime * 3.6 + aPhase * 6.28318);
        float wave2 = 0.5 + 0.5 * cos(uTime * 6.0 - aPhase * 12.56636);
        float glint = pow(wave1 * wave2, 1.45);
        vTwinkle = (0.72 + 0.68 * glint) * 0.9999;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.2, -mvPosition.z);

        // Luminous pinpoint size scaled for 0.9999 intensity
        float ptSize = aSize * (0.90 + 0.38 * glint) * (142.0 / dist);
        gl_PointSize = clamp(ptSize, 2.0, ${maxPointSize});

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;

      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;

        // Bright pinpoint core + 0.9999 inner halo glow intensity
        float core = exp(-d * d * 32.0);
        float innerHalo = exp(-d * d * 9.5) * 0.9999;

        // Crisp 4-point optical glint at 0.9999 intensity
        float axX = exp(-abs(uv.y) * 40.0) * exp(-abs(uv.x) * 4.8);
        float axY = exp(-abs(uv.x) * 40.0) * exp(-abs(uv.y) * 4.8);
        float spikes = (axX + axY) * 0.9999 * smoothstep(1.0, 0.08, d);

        float intensity = (core * 1.85 + innerHalo * 1.25 + spikes * 1.15) * vTwinkle;
        float pinCenter = exp(-d * d * 85.0);
        vec3 hotWhite = vec3(1.0, 1.0, 1.0) * (pinCenter * 0.55) * vTwinkle;
        vec3 finalRgb = vColor * intensity + hotWhite;

        float alpha = clamp((core + innerHalo + spikes) * vTwinkle * uOpacity, 0.0, 0.9999);
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createCosmicFilamentsSystem(
  nodes: GalaxyNodeData[],
  connections: FilamentConnection[],
  textures: interfaceTextureSet,
  _lowPowerMode = false
) {
  const container = new THREE.Group();
  const nodeMap = new Map<string, GalaxyNodeData>();
  nodes.forEach((n) => nodeMap.set(n.id, n));

  const rand = createSeededRandom(61208);
  const geometriesToDispose: THREE.BufferGeometry[] = [];

  // Subtle gossamer aura so the stars themselves visibly form the branches
  const tintConfigs: Record<
    FilamentConnection['colorTint'],
    { core: number; rim: number; opacity: number }
  > = {
    'violet-cyan': { core: 0x99f6e4, rim: 0xa855f7, opacity: 0.14 },
    'blue-gold': { core: 0x5eead4, rim: 0x14b8a6, opacity: 0.15 },
    'deep-blue': { core: 0xf3e8ff, rim: 0x9333ea, opacity: 0.13 },
    'warm-amber': { core: 0xa5f3fc, rim: 0xc084fc, opacity: 0.14 },
  };

  const materials: Record<FilamentConnection['colorTint'], THREE.ShaderMaterial> = {
    'blue-gold': createPlasmaLightningShader(
      textures,
      tintConfigs['blue-gold'].core,
      tintConfigs['blue-gold'].rim,
      tintConfigs['blue-gold'].opacity
    ),
    'violet-cyan': createPlasmaLightningShader(
      textures,
      tintConfigs['violet-cyan'].core,
      tintConfigs['violet-cyan'].rim,
      tintConfigs['violet-cyan'].opacity
    ),
    'warm-amber': createPlasmaLightningShader(
      textures,
      tintConfigs['warm-amber'].core,
      tintConfigs['warm-amber'].rim,
      tintConfigs['warm-amber'].opacity
    ),
    'deep-blue': createPlasmaLightningShader(
      textures,
      tintConfigs['deep-blue'].core,
      tintConfigs['deep-blue'].rim,
      tintConfigs['deep-blue'].opacity
    ),
  };

  const geomBuckets: Record<FilamentConnection['colorTint'], THREE.BufferGeometry[]> = {
    'blue-gold': [],
    'violet-cyan': [],
    'warm-amber': [],
    'deep-blue': [],
  };

  const hubGlowPositions: number[] = [];
  const hubGlowColors: number[] = [];

  // Arrays for the stars that form all macro, dendritic, & micro branches
  const branchStarPositions: number[] = [];
  const branchStarColors: number[] = [];
  const branchStarSizes: number[] = [];
  const branchStarPhases: number[] = [];

  const cAquaTeal = new THREE.Color(0x5eead4);
  const cMintCyan = new THREE.Color(0x67e8f9);
  const cLavender = new THREE.Color(0xd8b4fe);
  const cAmethyst = new THREE.Color(0xa855f7);
  const cWhiteViolet = new THREE.Color(0xf3e8ff);
  const cWarmCream = new THREE.Color(0xfef3c7);

  // Vivid Blue, Red, and White palette for the star-branches
  const cStarBlue = new THREE.Color(0x3b82f6);
  const cStarDeepBlue = new THREE.Color(0x2563eb);
  const cStarSkyBlue = new THREE.Color(0x60a5fa);
  const cStarRed = new THREE.Color(0xef4444);
  const cStarCrimsonRed = new THREE.Color(0xf43f5e);
  const cStarWhite = new THREE.Color(0xffffff);

  const cTempA = new THREE.Color();
  const cTempB = new THREE.Color();
  const _twigPt = new THREE.Vector3();

  function pushBranchShinyStar(
    pt: THREE.Vector3,
    ortho1: THREE.Vector3,
    ortho2: THREE.Vector3,
    jitterRadius: number,
    baseSize: number,
    colorSeed: number
  ) {
    const jAngle = rand() * Math.PI * 2.0;
    // Gaussian-like radial concentration so stars form a crisp, dense branch spine
    const radialWeight = Math.pow(rand(), 1.65);
    const jDist = radialWeight * jitterRadius;
    const sx = pt.x + Math.cos(jAngle) * ortho1.x * jDist + Math.sin(jAngle) * ortho2.x * jDist;
    const sy = pt.y + Math.cos(jAngle) * ortho1.y * jDist + Math.sin(jAngle) * ortho2.y * jDist;
    const sz = pt.z + Math.cos(jAngle) * ortho1.z * jDist + Math.sin(jAngle) * ortho2.z * jDist;

    branchStarPositions.push(sx, sy, sz);

    const pick = (colorSeed + Math.floor(rand() * 10)) % 10;
    const starCol =
      pick < 5
        ? cStarWhite
        : pick === 5
        ? cStarBlue
        : pick === 6
        ? cStarSkyBlue
        : pick === 7
        ? cStarDeepBlue
        : pick === 8
        ? cStarWhite
        : cStarRed;

    branchStarColors.push(starCol.r, starCol.g, starCol.b);
    branchStarSizes.push(baseSize * (0.68 + rand() * 0.72));
    branchStarPhases.push(rand());
  }

  // ============================================================================
  // PART 1: MACRO & MESO STAR-BRANCHES (Branches Formed Out of Stars)
  // ============================================================================
  connections.forEach((conn, cIdx) => {
    const fromNode = nodeMap.get(conn.fromId);
    const toNode = nodeMap.get(conn.toId);
    if (!fromNode || !toNode) return;

    const pStart = new THREE.Vector3(...fromNode.position);
    const pEnd = new THREE.Vector3(...toNode.position);
    const dist = pStart.distanceTo(pEnd);

    const axis = new THREE.Vector3().subVectors(pEnd, pStart).normalize();
    const refUp = Math.abs(axis.dot(_up)) > 0.9 ? _altUp : _up;
    const ortho1 = new THREE.Vector3().crossVectors(axis, refUp).normalize();
    const ortho2 = new THREE.Vector3().crossVectors(axis, ortho1).normalize();

    const curvePts: THREE.Vector3[] = [pStart.clone()];
    const numCtrl = 7;
    const waveAmp = Math.min(3.2, dist * 0.125);
    for (let s = 1; s < numCtrl; s++) {
      const u = s / numCtrl;
      const env = Math.sin(u * Math.PI);
      const wave1 =
        Math.sin(u * Math.PI * 2.4 + cIdx * 1.9) * waveAmp * env +
        (rand() - 0.5) * waveAmp * 0.45 * env;
      const wave2 =
        Math.cos(u * Math.PI * 2.0 + cIdx * 2.7) * waveAmp * 0.82 * env +
        (rand() - 0.5) * waveAmp * 0.45 * env;

      const ctrlPt = new THREE.Vector3()
        .lerpVectors(pStart, pEnd, u)
        .addScaledVector(ortho1, wave1)
        .addScaledVector(ortho2, wave2);
      curvePts.push(ctrlPt);
    }
    curvePts.push(pEnd.clone());

    const mainCurve = new THREE.CatmullRomCurve3(curvePts);

    // 1. Subtle Gossamer Aura Veil underneath the star-branch
    const veilGeo = createSculptedTendrilTube(
      mainCurve,
      16,
      conn.thickness * 1.1,
      5,
      'plasma-veil'
    );
    geomBuckets[conn.colorTint].push(veilGeo);

    // 2. Intertwined Secondary Star-Branch Curve
    const subPts: THREE.Vector3[] = Array.from({ length: 7 }, () => new THREE.Vector3());
    const phase = cIdx * 1.65;
    for (let step = 0; step <= 6; step++) {
      const u = step / 6;
      const pt = mainCurve.getPoint(u, subPts[step]);
      const env = 0.25 + 0.75 * Math.sin(u * Math.PI);
      const offsetR = conn.thickness * 1.25 * env;
      const ang = phase + u * Math.PI * 3.0;
      pt.addScaledVector(ortho1, Math.cos(ang) * offsetR).addScaledVector(
        ortho2,
        Math.sin(ang) * offsetR
      );
    }
    const subCurve = new THREE.CatmullRomCurve3(subPts);

    // 3. Dense Continuous Spine of Stars Forming the Primary Branch
    const numMainStars = 125 + (cIdx % 30);
    for (let s = 0; s < numMainStars; s++) {
      const u = Math.min(0.99, Math.max(0.01, (s + rand() * 0.85) / numMainStars));
      mainCurve.getPoint(u, _spinePoint);
      // Tight radial clustering so the stars visually form a solid, glittering branch
      const flareEnv = 1.0 + 1.2 * Math.pow(Math.abs(u - 0.5) * 2.0, 2.2);
      pushBranchShinyStar(
        _spinePoint,
        ortho1,
        ortho2,
        conn.thickness * 0.42 * flareEnv,
        1.08,
        cIdx + s
      );
    }

    // 4. Braided Secondary Star-Branch Twisting Around the Main Branch
    const numSubStars = 78 + (cIdx % 20);
    for (let s = 0; s < numSubStars; s++) {
      const u = Math.min(0.99, Math.max(0.01, (s + rand() * 0.85) / numSubStars));
      subCurve.getPoint(u, _spinePoint);
      pushBranchShinyStar(
        _spinePoint,
        ortho1,
        ortho2,
        conn.thickness * 0.30,
        0.94,
        cIdx * 3 + s
      );
    }

    // 5. Forking Dendritic Star-Twigs (Smaller side-branches made of stars sprouting off the main branch)
    const twigCount = 2 + (cIdx % 2);
    for (let t = 0; t < twigCount; t++) {
      const branchU = 0.22 + t * 0.28 + (rand() - 0.5) * 0.12;
      mainCurve.getPoint(branchU, _spinePoint);
      const twigAngle = cIdx * 2.1 + t * 2.4 + rand() * 0.8;
      const twigLen = 2.2 + rand() * 3.2;
      const twigDir1 = Math.cos(twigAngle);
      const twigDir2 = Math.sin(twigAngle);

      const twigStars = 18 + (t % 6);
      for (let ts = 1; ts <= twigStars; ts++) {
        const f = ts / twigStars;
        const curveBend = Math.sin(f * Math.PI * 1.4) * 0.65;
        _twigPt
          .copy(_spinePoint)
          .addScaledVector(axis, f * twigLen * 0.75)
          .addScaledVector(ortho1, (twigDir1 * f + curveBend * twigDir2) * twigLen)
          .addScaledVector(ortho2, (twigDir2 * f - curveBend * twigDir1) * twigLen);

        pushBranchShinyStar(
          _twigPt,
          ortho1,
          ortho2,
          0.12 * (1.0 - f * 0.6),
          0.88 * (1.05 - f * 0.45),
          cIdx * 11 + ts
        );
      }
    }
  });

  // Luminous Plasma Hub Glows + Dense Star-Branch Root Clusters at EVERY Universe Node
  const rootClusterCount = 22;
  nodes.forEach((n, m) => {
    hubGlowPositions.push(n.position[0], n.position[1], n.position[2]);
    const hubCol = m % 2 === 0 ? cWhiteViolet : m % 3 === 0 ? cMintCyan : cAmethyst;
    hubGlowColors.push(hubCol.r, hubCol.g, hubCol.b);

    _spinePoint.set(n.position[0], n.position[1], n.position[2]);
    for (let j = 0; j < rootClusterCount; j++) {
      pushBranchShinyStar(_spinePoint, _up, _altUp, 1.45, 1.18, m * 7 + j);
    }
  });

  // ============================================================================
  // PART 2: FAR-AWAY & POCKET MICRO-UNIVERSE STAR-BRANCH SUB-WEB
  // ============================================================================
  const microNodes: THREE.Vector3[] = [];
  const microScales: number[] = [];

  const subGridN = 7;
  const subSpan = 208; // [-104, +104] — slightly wider spacing between mini-universes
  const subStep = subSpan / subGridN;

  for (let iz = 0; iz < subGridN; iz++) {
    for (let iy = 0; iy < subGridN; iy++) {
      for (let ix = 0; ix < subGridN; ix++) {
        const bx = -subSpan / 2 + (ix + 0.5) * subStep;
        const by = -subSpan / 2 + (iy + 0.5) * subStep;
        const bz = -subSpan / 2 + (iz + 0.5) * subStep;

        const mx = bx + (rand() - 0.5) * subStep * 0.54;
        const my = by + (rand() - 0.5) * subStep * 0.54;
        const mz = bz + (rand() - 0.5) * subStep * 0.54;

        if (mx * mx + my * my + mz * mz < 64.0) continue;

        microNodes.push(new THREE.Vector3(mx, my, mz));
        microScales.push(0.80 + rand() * 1.15);
      }
    }
  }

  const outerMicroCount = 180;
  for (let i = 0; i < outerMicroCount; i++) {
    const u1 = rand();
    const u2 = rand();
    const r = 92.0 + rand() * 95.0;
    const theta = u1 * Math.PI * 2.0;
    const phi = Math.acos(2.0 * u2 - 1.0);

    const mx = r * Math.sin(phi) * Math.cos(theta);
    const my = r * Math.sin(phi) * Math.sin(theta);
    const mz = r * Math.cos(phi);

    microNodes.push(new THREE.Vector3(mx, my, mz));
    microScales.push(0.72 + rand() * 1.05);
  }

  const microLinePositions: number[] = [];
  const microLineColors: number[] = [];
  const microSomaGlowPositions: number[] = [];
  const microSomaGlowColors: number[] = [];

  const _mAxis = new THREE.Vector3();
  const _mOrtho1 = new THREE.Vector3();
  const _mOrtho2 = new THREE.Vector3();
  const _prev1 = new THREE.Vector3();
  const _prev2 = new THREE.Vector3();
  const _cur1 = new THREE.Vector3();
  const _cur2 = new THREE.Vector3();
  const microCtrlSteps = 5;
  const microCtrlPool1 = Array.from({ length: microCtrlSteps - 1 }, () => new THREE.Vector3());
  const microCtrlPool2 = Array.from({ length: microCtrlSteps - 1 }, () => new THREE.Vector3());

  function addBraidedMicroNeuralBridge(
    pA: THREE.Vector3,
    pB: THREE.Vector3,
    seedIdx: number,
    makeTube: boolean
  ) {
    const dist = pA.distanceTo(pB);
    _mAxis.subVectors(pB, pA).normalize();
    const refUp = Math.abs(_mAxis.dot(_up)) > 0.9 ? _altUp : _up;
    _mOrtho1.crossVectors(_mAxis, refUp).normalize();
    _mOrtho2.crossVectors(_mAxis, _mOrtho1).normalize();

    const waveAmp = Math.min(2.1, dist * 0.13);
    const pts1: THREE.Vector3[] = [pA];
    const pts2: THREE.Vector3[] = [pA];

    for (let s = 1; s < microCtrlSteps; s++) {
      const u = s / microCtrlSteps;
      const env = Math.sin(u * Math.PI);
      const ang1 = u * Math.PI * 2.5 + seedIdx * 1.7;
      const ang2 = ang1 + Math.PI * 0.85;

      const c1 = microCtrlPool1[s - 1]
        .lerpVectors(pA, pB, u)
        .addScaledVector(_mOrtho1, Math.cos(ang1) * waveAmp * env)
        .addScaledVector(_mOrtho2, Math.sin(ang1) * waveAmp * env);

      const c2 = microCtrlPool2[s - 1]
        .lerpVectors(pA, pB, u)
        .addScaledVector(_mOrtho1, Math.cos(ang2) * waveAmp * 0.85 * env)
        .addScaledVector(_mOrtho2, Math.sin(ang2) * waveAmp * 0.85 * env);

      pts1.push(c1);
      pts2.push(c2);
    }
    pts1.push(pB);
    pts2.push(pB);

    const curve1 = new THREE.CatmullRomCurve3(pts1);
    const curve2 = new THREE.CatmullRomCurve3(pts2);

    if (makeTube) {
      const microTubeGeo = createSculptedTendrilTube(
        curve1,
        10,
        0.11 + (seedIdx % 3) * 0.025,
        4,
        'plasma-core'
      );
      const bucketKey: FilamentConnection['colorTint'] =
        seedIdx % 2 === 0 ? 'violet-cyan' : 'blue-gold';
      geomBuckets[bucketKey].push(microTubeGeo);
    }

    // Form the fine micro-neural branches out of closely-spaced blue, red, and white stars
    const microStarsCount = 28 + (seedIdx % 10);
    for (let ms = 0; ms < microStarsCount; ms++) {
      const u = Math.min(0.98, Math.max(0.02, (ms + rand() * 0.8) / microStarsCount));
      const activeCurve = ms % 2 === 0 ? curve1 : curve2;
      activeCurve.getPoint(u, _spinePoint);
      pushBranchShinyStar(_spinePoint, _mOrtho1, _mOrtho2, 0.09, 0.88, seedIdx + ms);
    }

    const segs = 10;
    const colA1 = seedIdx % 2 === 0 ? cAquaTeal : cMintCyan;
    const colB1 = seedIdx % 2 === 0 ? cLavender : cAmethyst;

    curve1.getPoint(0, _prev1);
    curve2.getPoint(0, _prev2);
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      curve1.getPoint(t, _cur1);
      curve2.getPoint(t, _cur2);

      microLinePositions.push(
        _prev1.x,
        _prev1.y,
        _prev1.z,
        _cur1.x,
        _cur1.y,
        _cur1.z,
        _prev2.x,
        _prev2.y,
        _prev2.z,
        _cur2.x,
        _cur2.y,
        _cur2.z
      );

      const fade = 0.65 + 0.35 * Math.sin(t * Math.PI);
      cTempA.copy(colA1).lerp(cWhiteViolet, t * 0.4).multiplyScalar(fade);
      cTempB.copy(colB1).lerp(cAquaTeal, t * 0.4).multiplyScalar(fade);

      microLineColors.push(
        cTempA.r,
        cTempA.g,
        cTempA.b,
        cTempA.r,
        cTempA.g,
        cTempA.b,
        cTempB.r,
        cTempB.g,
        cTempB.b,
        cTempB.r,
        cTempB.g,
        cTempB.b
      );

      _prev1.copy(_cur1);
      _prev2.copy(_cur2);
    }
  }

  const microPairs = new Set<string>();
  for (let i = 0; i < microNodes.length; i++) {
    const pA = microNodes[i];
    microSomaGlowPositions.push(pA.x, pA.y, pA.z);
    const glowCol = i % 3 === 0 ? cAquaTeal : i % 3 === 1 ? cLavender : cWarmCream;
    microSomaGlowColors.push(glowCol.r, glowCol.g, glowCol.b);

    const dists: { idx: number; dSq: number }[] = [];
    for (let j = 0; j < microNodes.length; j++) {
      if (i === j) continue;
      const dSq = pA.distanceToSquared(microNodes[j]);
      if (dSq < 3800) {
        dists.push({ idx: j, dSq });
      }
    }
    dists.sort((a, b) => a.dSq - b.dSq);

    const count = Math.min(4, dists.length);
    for (let k = 0; k < count; k++) {
      const targetIdx = dists[k].idx;
      const key = i < targetIdx ? `${i}-${targetIdx}` : `${targetIdx}-${i}`;
      if (microPairs.has(key)) continue;
      microPairs.add(key);

      const makeTube = (i + k) % 3 === 0 && pA.lengthSq() < 12500;
      addBraidedMicroNeuralBridge(pA, microNodes[targetIdx], i * 5 + k, makeTube);
    }

    if (i % 2 === 0) {
      let bestMacroIdx = 0;
      let bestMacroDistSq = Infinity;
      for (let m = 0; m < nodes.length; m++) {
        const mp = nodes[m].position;
        const dx = pA.x - mp[0];
        const dy = pA.y - mp[1];
        const dz = pA.z - mp[2];
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestMacroDistSq) {
          bestMacroDistSq = dSq;
          bestMacroIdx = m;
        }
      }
      if (bestMacroDistSq < 2650) {
        const macroPt = new THREE.Vector3(...nodes[bestMacroIdx].position);
        addBraidedMicroNeuralBridge(pA, macroPt, i + 999, i % 4 === 0);
      }
    }
  }

  (Object.keys(geomBuckets) as FilamentConnection['colorTint'][]).forEach((key) => {
    const bucket = geomBuckets[key];
    if (bucket.length === 0) return;
    const mergedGeo = mergeGeometries(bucket, false);
    bucket.forEach((g) => g.dispose());
    if (mergedGeo) {
      geometriesToDispose.push(mergedGeo);
      const mesh = new THREE.Mesh(mergedGeo, materials[key]);
      mesh.renderOrder = 1;
      container.add(mesh);
    }
  });

  const microLineGeo = new THREE.BufferGeometry();
  microLineGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(microLinePositions, 3)
  );
  microLineGeo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(microLineColors, 3)
  );
  geometriesToDispose.push(microLineGeo);

  const microLineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const microLinesMesh = new THREE.LineSegments(microLineGeo, microLineMat);
  microLinesMesh.renderOrder = 1;
  container.add(microLinesMesh);

  // Small Shiny Twinkling Stars Points Layer along all branches
  const branchStarGeo = new THREE.BufferGeometry();
  branchStarGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(branchStarPositions, 3)
  );
  branchStarGeo.setAttribute(
    'aColor',
    new THREE.Float32BufferAttribute(branchStarColors, 3)
  );
  branchStarGeo.setAttribute(
    'aSize',
    new THREE.Float32BufferAttribute(branchStarSizes, 1)
  );
  branchStarGeo.setAttribute(
    'aPhase',
    new THREE.Float32BufferAttribute(branchStarPhases, 1)
  );
  geometriesToDispose.push(branchStarGeo);

  const branchStarMat = createBranchShinyStarShader();
  const branchStarPoints = new THREE.Points(branchStarGeo, branchStarMat);
  branchStarPoints.renderOrder = 3;
  container.add(branchStarPoints);

  const miniDiscGeo = new THREE.CircleGeometry(1.0, 24);
  geometriesToDispose.push(miniDiscGeo);

  const miniDiscMat = new THREE.MeshBasicMaterial({
    map: textures.galaxyMaps['golden-core'].albedo,
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const miniGalaxiesInstanced = new THREE.InstancedMesh(
    miniDiscGeo,
    miniDiscMat,
    microNodes.length
  );
  const miniTints = [0xfef3c7, 0xe9d5ff, 0x99f6e4, 0xfde68a, 0xcbd5e1];

  for (let i = 0; i < microNodes.length; i++) {
    _dummy.position.copy(microNodes[i]);
    _dummy.rotation.set(
      (i * 1.37) % Math.PI,
      (i * 2.19) % Math.PI,
      (i * 0.83) % Math.PI
    );
    const s = microScales[i];
    _dummy.scale.set(s, s * (0.55 + (i % 4) * 0.12), s);
    _dummy.updateMatrix();
    miniGalaxiesInstanced.setMatrixAt(i, _dummy.matrix);

    _color.setHex(miniTints[i % miniTints.length]);
    miniGalaxiesInstanced.setColorAt(i, _color);
  }
  miniGalaxiesInstanced.instanceMatrix.needsUpdate = true;
  if (miniGalaxiesInstanced.instanceColor) {
    miniGalaxiesInstanced.instanceColor.needsUpdate = true;
  }
  miniGalaxiesInstanced.computeBoundingSphere();
  miniGalaxiesInstanced.renderOrder = 2;
  container.add(miniGalaxiesInstanced);

  const microSomaGeo = new THREE.BufferGeometry();
  microSomaGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(microSomaGlowPositions, 3)
  );
  microSomaGeo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(microSomaGlowColors, 3)
  );
  geometriesToDispose.push(microSomaGeo);

  const microSomaMat = new THREE.PointsMaterial({
    size: 1.65,
    map: textures.softGlowSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const microSomaPoints = new THREE.Points(microSomaGeo, microSomaMat);
  microSomaPoints.renderOrder = 2;
  container.add(microSomaPoints);

  const hubGlowGeo = new THREE.BufferGeometry();
  hubGlowGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(hubGlowPositions, 3)
  );
  hubGlowGeo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(hubGlowColors, 3)
  );
  geometriesToDispose.push(hubGlowGeo);

  const hubGlowMat = new THREE.PointsMaterial({
    size: 5.4,
    map: textures.softGlowSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const hubGlowPoints = new THREE.Points(hubGlowGeo, hubGlowMat);
  hubGlowPoints.renderOrder = 2;
  container.add(hubGlowPoints);

  function update(elapsedTime: number, flowSpeed: number, opacityScale: number) {
    (Object.keys(materials) as FilamentConnection['colorTint'][]).forEach((k) => {
      materials[k].uniforms.uTime.value = elapsedTime * flowSpeed;
      materials[k].uniforms.uOpacity.value = tintConfigs[k].opacity * opacityScale;
    });
    branchStarMat.uniforms.uTime.value = elapsedTime;
    branchStarMat.uniforms.uOpacity.value = 0.9999 * opacityScale;
    microLineMat.opacity = 0.16 * opacityScale;
    miniDiscMat.opacity = 0.85 * opacityScale;
    microSomaMat.opacity = 0.38 * opacityScale;
    hubGlowMat.opacity = 0.42 * opacityScale;
  }

  function applyPalette(palette: SpectralPaletteId) {
    if (palette === 'reference') {
      materials['violet-cyan'].uniforms.uCoreColor.value.setHex(0x99f6e4);
      materials['violet-cyan'].uniforms.uRimColor.value.setHex(0xa855f7);
      materials['blue-gold'].uniforms.uCoreColor.value.setHex(0x5eead4);
      materials['blue-gold'].uniforms.uRimColor.value.setHex(0x14b8a6);
      materials['deep-blue'].uniforms.uCoreColor.value.setHex(0xf3e8ff);
      materials['deep-blue'].uniforms.uRimColor.value.setHex(0x9333ea);
      materials['warm-amber'].uniforms.uCoreColor.value.setHex(0xa5f3fc);
      materials['warm-amber'].uniforms.uRimColor.value.setHex(0xc084fc);
    }
  }

  function dispose() {
    geometriesToDispose.forEach((g) => g.dispose());
    (Object.keys(materials) as FilamentConnection['colorTint'][]).forEach((k) =>
      materials[k].dispose()
    );
    branchStarMat.dispose();
    microLineMat.dispose();
    miniDiscMat.dispose();
    microSomaMat.dispose();
    hubGlowMat.dispose();
  }

  return {
    container,
    update,
    applyPalette,
    dispose,
  };
}
