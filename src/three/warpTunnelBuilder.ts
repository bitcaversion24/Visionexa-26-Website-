import * as THREE from 'three';
import { interfaceTextureSet } from './proceduralTextures';

function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface WarpTunnelParams {
  /** 0..1 overall opacity of the crisp white hyperspace star streaks */
  opacity: number;
  /** Length of radial motion-blur star streaks */
  streakLength: number;
  /** Retained for interface compatibility (unused — pure pitch-black void with no clouds) */
  dustOpacity: number;
  /** Retained for interface compatibility (unused — pure pitch-black void with no clouds) */
  galaxyOpacity: number;
  /** Cumulative forward travel distance */
  travelOffset: number;
  /** Optional subtle destination accent tint */
  accentHex?: number | string;
}

/**
 * Builds a clean, fast, photorealistic white star-streak hyperspace launch on pitch-black space:
 *  1. 420 crisp, motion-blurred white/silver star streaks (InstancedBufferGeometry quads that
 *     naturally project as tiny white dots/ticks in the far center and stretch into sleek,
 *     fast-moving optical bokeh streaks as they rush past the camera periphery)
 *  2. 480 fine pinpoint white stars providing crisp spatial depth parallax from center outward
 */
export function createWarpTunnelSystem(_textures: interfaceTextureSet) {
  const container = new THREE.Group();
  container.visible = false;
  const rand = createSeededRandom(90421);

  const TUNNEL_DEPTH = 240.0;
  const NEAR_Z = 8.0;

  // ============================================================================
  // LAYER 1: 420 Fast, Crisp White Motion-Blurred Star Streaks (Instanced Quads)
  // ============================================================================
  const streakCount = 420;

  const baseGeo = new THREE.BufferGeometry();
  const baseVerts = new Float32Array([
    0, -1, 0,
    1, -1, 0,
    1,  1, 0,
    0,  1, 0,
  ]);
  const baseIndices = new Uint16Array([0, 1, 2, 0, 2, 3]);
  baseGeo.setAttribute('position', new THREE.BufferAttribute(baseVerts, 3));
  baseGeo.setIndex(new THREE.BufferAttribute(baseIndices, 1));

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.instanceCount = streakCount;

  const instOffset = new Float32Array(streakCount * 3);
  const instSpeed = new Float32Array(streakCount);
  const instWidth = new Float32Array(streakCount);
  const instBright = new Float32Array(streakCount);
  const instColor = new Float32Array(streakCount * 3);

  // Clean natural starlight palette (pure white & crisp silver-white)
  const starPalette = [
    new THREE.Color(0xffffff), // Pure white starlight
    new THREE.Color(0xffffff), // Pure white (weighted)
    new THREE.Color(0xf4f8ff), // Crisp cool white
    new THREE.Color(0xe6efff), // Silver-white
    new THREE.Color(0xd8e8ff), // Subtle ice-white
    new THREE.Color(0xfff8ec), // Subtle warm ivory star
  ];
  const cTmp = new THREE.Color();

  for (let i = 0; i < streakCount; i++) {
    const angle = rand() * Math.PI * 2.0;
    // Natural 3D radial scatter with clean center perspective
    const r = 1.0 + Math.pow(rand(), 1.24) * 43.0;
    instOffset[i * 3] = Math.cos(angle) * r;
    instOffset[i * 3 + 1] = Math.sin(angle) * r;
    instOffset[i * 3 + 2] = rand() * TUNNEL_DEPTH;

    // Fast, crisp forward parallax velocity
    instSpeed[i] = 0.85 + rand() * 0.95;
    const heroRoll = rand();
    instWidth[i] = heroRoll > 0.85 ? 0.14 + rand() * 0.11 : 0.055 + rand() * 0.065;
    instBright[i] = heroRoll > 0.85 ? 0.82 + rand() * 0.18 : 0.36 + rand() * 0.44;

    cTmp.copy(starPalette[Math.floor(rand() * starPalette.length)]);
    instColor[i * 3] = cTmp.r;
    instColor[i * 3 + 1] = cTmp.g;
    instColor[i * 3 + 2] = cTmp.b;
  }

  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(instOffset, 3));
  instGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(instSpeed, 1));
  instGeo.setAttribute('aWidth', new THREE.InstancedBufferAttribute(instWidth, 1));
  instGeo.setAttribute('aBright', new THREE.InstancedBufferAttribute(instBright, 1));
  instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(instColor, 3));

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: {
      uTravelOffset: { value: 0 },
      uStreakLength: { value: 14.0 },
      uOpacity: { value: 0 },
      uDepth: { value: TUNNEL_DEPTH },
      uNearZ: { value: NEAR_Z },
      uAccent: { value: new THREE.Color(0xe6f0ff) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute float aSpeed;
      attribute float aWidth;
      attribute float aBright;
      attribute vec3 aColor;

      uniform float uTravelOffset;
      uniform float uStreakLength;
      uniform float uDepth;
      uniform float uNearZ;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // position.x = 0 (leading head) .. 1 (trailing tail), position.y = -1..+1 across width
        float along = position.x;
        float across = position.y;

        float wrapped = mod(aOffset.z + uTravelOffset * aSpeed, uDepth);
        float headZ = wrapped - (uDepth - uNearZ);

        float radialDist = length(aOffset.xy);
        // Far stars near center stay short crisp ticks; stars sweeping past the edges elongate naturally
        float radialFactor = 0.24 + 0.92 * smoothstep(1.6, 24.0, radialDist);
        float proxFactor = 0.55 + 0.70 * smoothstep(-190.0, -22.0, headZ);
        float effLen = clamp(abs(uStreakLength) * aSpeed * radialFactor * proxFactor, 0.16, 22.0);
        float z = headZ - along * effLen;

        // Perpendicular tangent in camera-local XY plane
        vec2 radDir = normalize(aOffset.xy + vec2(0.0001));
        vec2 perp = vec2(-radDir.y, radDir.x);

        // Gentle distance compensation so far dots stay crisp while close peripheral streaks carry sleek bokeh width
        float distComp = 1.0 + max(0.0, -z) * 0.0042;
        float taper = mix(1.0, 0.40, along);
        float halfW = aWidth * distComp * taper;

        vec3 localPos = vec3(
          aOffset.x + perp.x * across * halfW,
          aOffset.y + perp.y * across * halfW,
          z
        );

        float farFade = smoothstep(-(uDepth - uNearZ), -(uDepth - uNearZ) + 55.0, headZ);
        float nearFade = 1.0 - smoothstep(uNearZ - 14.0, uNearZ - 1.5, headZ);
        float lengthFade = smoothstep(0.05, 0.85, abs(uStreakLength));

        vUv = vec2(along, across);
        vColor = aColor;
        vAlpha = farFade * nearFade * lengthFade * aBright;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(localPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uAccent;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float along = vUv.x;
        float across = vUv.y;

        // Soft camera shutter motion-blur profile across width
        float crossProfile = exp(-across * across * 6.8);
        // Smooth luminous leading head tapering cleanly down the motion trail
        float headCore = exp(-along * along * 24.0) * 0.58;
        float trailBody = smoothstep(0.0, 0.055, along) * pow(1.0 - along, 1.42);

        float shape = crossProfile * (trailBody + headCore);
        if (shape < 0.004) discard;

        vec3 baseCol = mix(vColor, uAccent, 0.04 * along);
        vec3 col = mix(baseCol, vec3(1.0), headCore * 0.55);

        float finalA = clamp(shape * vAlpha * uOpacity * 0.94, 0.0, 0.94);
        gl_FragColor = vec4(col, finalA);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const ribbonMesh = new THREE.Mesh(instGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 12;
  container.add(ribbonMesh);

  // ============================================================================
  // LAYER 2: 480 Crisp Pinpoint Center & Deep-Field Stars
  // ============================================================================
  const starCount = 480;
  const headPositions = new Float32Array(starCount * 3);
  const headSpeeds = new Float32Array(starCount);
  const headSizes = new Float32Array(starCount);
  const headColors = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount; i++) {
    const angle = rand() * Math.PI * 2.0;
    const r = 0.65 + Math.pow(rand(), 1.32) * 44.0;
    headPositions[i * 3] = Math.cos(angle) * r;
    headPositions[i * 3 + 1] = Math.sin(angle) * r;
    headPositions[i * 3 + 2] = rand() * TUNNEL_DEPTH;
    headSpeeds[i] = 0.55 + rand() * 0.72;
    headSizes[i] = 0.78 + Math.pow(rand(), 2.15) * 1.72;

    cTmp.copy(starPalette[i % starPalette.length]);
    headColors[i * 3] = cTmp.r;
    headColors[i * 3 + 1] = cTmp.g;
    headColors[i * 3 + 2] = cTmp.b;
  }

  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.BufferAttribute(headPositions, 3));
  headGeo.setAttribute('aSpeed', new THREE.BufferAttribute(headSpeeds, 1));
  headGeo.setAttribute('aSize', new THREE.BufferAttribute(headSizes, 1));
  headGeo.setAttribute('aColor', new THREE.BufferAttribute(headColors, 3));

  const headMat = new THREE.ShaderMaterial({
    uniforms: {
      uTravelOffset: { value: 0 },
      uOpacity: { value: 0 },
      uDepth: { value: TUNNEL_DEPTH },
      uNearZ: { value: NEAR_Z },
    },
    vertexShader: /* glsl */ `
      attribute float aSpeed;
      attribute float aSize;
      attribute vec3 aColor;

      uniform float uTravelOffset;
      uniform float uDepth;
      uniform float uNearZ;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float wrapped = mod(position.z + uTravelOffset * aSpeed, uDepth);
        float z = wrapped - (uDepth - uNearZ);

        float farFade = smoothstep(-(uDepth - uNearZ), -(uDepth - uNearZ) + 52.0, z);
        float nearFade = 1.0 - smoothstep(uNearZ - 14.0, uNearZ - 1.0, z);

        vColor = aColor;
        vAlpha = farFade * nearFade;

        vec4 mvPos = modelViewMatrix * vec4(position.x, position.y, z, 1.0);
        float dist = max(4.0, -mvPos.z);
        gl_PointSize = clamp(aSize * (120.0 / dist), 1.4, 4.8);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(uv, uv);
        if (r2 > 1.0) discard;
        float edge = 1.0 - smoothstep(0.55, 1.0, r2);
        float core = exp(-r2 * 18.0);
        float halo = exp(-r2 * 5.2) * 0.28;
        vec3 col = vColor * (core + halo) + vec3(1.0) * core * 0.30;
        float a = clamp((core + halo) * edge * vAlpha * uOpacity * 0.82, 0.0, 0.88);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const headPoints = new THREE.Points(headGeo, headMat);
  headPoints.frustumCulled = false;
  headPoints.renderOrder = 11;
  container.add(headPoints);

  function update(camera: THREE.PerspectiveCamera, params: WarpTunnelParams) {
    const isVisible = params.opacity > 0.003;
    container.visible = isVisible;
    if (!isVisible) return;

    container.position.copy(camera.position);
    container.quaternion.copy(camera.quaternion);

    ribbonMat.uniforms.uTravelOffset.value = params.travelOffset;
    ribbonMat.uniforms.uStreakLength.value = params.streakLength;
    ribbonMat.uniforms.uOpacity.value = params.opacity;

    headMat.uniforms.uTravelOffset.value = params.travelOffset;
    headMat.uniforms.uOpacity.value = params.opacity;

    if (params.accentHex !== undefined) {
      ribbonMat.uniforms.uAccent.value.set(params.accentHex);
    }
  }

  function dispose() {
    baseGeo.dispose();
    instGeo.dispose();
    ribbonMat.dispose();
    headGeo.dispose();
    headMat.dispose();
  }

  return {
    container,
    update,
    dispose,
  };
}
