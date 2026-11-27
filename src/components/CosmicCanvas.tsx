import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CosmicFilter } from '../data/epochs';
import { createCinematicPlasmaCore } from './plasmaCore';

interface CosmicCanvasProps {
  scrollRef: React.MutableRefObject<number>;
  activeFilter: CosmicFilter;
  detonationPulseRef: React.MutableRefObject<number>;
}

export default function CosmicCanvas({
  scrollRef,
  activeFilter,
  detonationPulseRef,
}: CosmicCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const filterRef = useRef<CosmicFilter>(activeFilter);

  useEffect(() => {
    filterRef.current = activeFilter;
  }, [activeFilter]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const maxDpr = isSoftwareGl ? 1 : isCoarsePointer ? 1.25 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    const preExpBgColor = new THREE.Color(0x020204);
    const postExpBgColor = new THREE.Color(0x020204);
    const activeBgColor = new THREE.Color(0x020204);

    const scene = new THREE.Scene();
    scene.background = activeBgColor;
    const sceneFog = new THREE.FogExp2(0x020204, 0.0055);
    scene.fog = sceneFog;

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 350);
    camera.position.set(0, 0, 14);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const disposables: { dispose: () => void }[] = [];

    // =========================================================================
    // 1. DEEP BACKGROUND MOVING STARFIELD
    //    - Pre-Explosion (Section 01): Preserves original ambient starfield look
    //    - Post-Explosion (Sections 02-08): Reveals the reference video's sweeping
    //      lower galactic band, upper-left blue star cluster, warm orange-red star,
    //      dark dust rift, and razor-sharp pinpoint star aesthetic.
    // =========================================================================
    const lowTier = isSoftwareGl || isCoarsePointer;
    const preExpStarCount = lowTier ? 1400 : 2400;
    const bgStarCount = lowTier ? 7500 : 14000;
    const bgStarGeo = new THREE.BufferGeometry();
    const bgPositions = new Float32Array(bgStarCount * 3);
    const bgColors = new Float32Array(bgStarCount * 3);
    const bgSizes = new Float32Array(bgStarCount);
    const bgPhases = new Float32Array(bgStarCount);

    // Original Section 1 pre-explosion star palette
    const preExpPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#e2e8f0'),
      new THREE.Color('#bae6fd'),
      new THREE.Color('#38bdf8'),
      new THREE.Color('#c4b5fd'),
      new THREE.Color('#cbd5e1'),
      new THREE.Color('#f1f5f9'),
      new THREE.Color('#a5f3fc'),
    ];

    // Post-explosion reference video star palette (cool silver-white, steel-blue, ice-blue, and rare warm orange-red giants)
    const postExpPalette = [
      new THREE.Color('#ffffff'), // Pure pinpoint white
      new THREE.Color('#f1f5f9'), // Crisp silver-white
      new THREE.Color('#cbd5e1'), // Cool slate-silver
      new THREE.Color('#93c5fd'), // Steel-blue galactic star
      new THREE.Color('#bae6fd'), // Ice-blue OB star
      new THREE.Color('#e2e8f0'), // Soft starlight white
      new THREE.Color('#60a5fa'), // Deep sapphire-blue star
      new THREE.Color('#cbd5e1'), // Cool silver
    ];

    for (let i = 0; i < bgStarCount; i++) {
      const isPostExplosionLayer = i >= preExpStarCount;

      if (!isPostExplosionLayer) {
        // Wider spatial separation for Section 1 / base star layer (kept behind the core so stars never plunge across the camera lens)
        bgPositions[i * 3] = (Math.random() - 0.5) * 250;
        bgPositions[i * 3 + 1] = (Math.random() - 0.5) * 185;
        bgPositions[i * 3 + 2] = -24.0 - Math.random() * 175.0;

        const c = preExpPalette[i % preExpPalette.length];
        bgColors[i * 3] = c.r;
        bgColors[i * 3 + 1] = c.g;
        bgColors[i * 3 + 2] = c.b;

        const r = Math.random();
        bgSizes[i] = r > 0.96 ? 4.2 : r > 0.8 ? 2.6 : 1.5;
        bgPhases[i] = Math.random() * Math.PI * 2;
      } else {
        // Post-explosion reference video deep-space structures with wider spacing between stars
        const postIdx = i - preExpStarCount;
        const roll = Math.random();

        if (postIdx === 0) {
          // Primary signature orange-red giant star with 4-point diffraction spikes
          bgPositions[i * 3] = -26.5;
          bgPositions[i * 3 + 1] = 29.5;
          bgPositions[i * 3 + 2] = -68.0;
        } else if (postIdx >= 1 && postIdx <= 4) {
          // Additional prominent giant stars spaced further apart across the post-explosion sky
          const redGiantCoords = [
            [24.0, 19.5, -64.0],
            [-52.0, -7.5, -66.0],
            [44.0, -22.0, -70.0],
            [-12.5, -28.0, -62.0],
          ];
          const rg = redGiantCoords[postIdx - 1];
          bgPositions[i * 3] = rg[0];
          bgPositions[i * 3 + 1] = rg[1];
          bgPositions[i * 3 + 2] = rg[2];
        } else if (postIdx >= 5 && postIdx <= 20) {
          // Companion white star asterism with wider distance around the primary giant star
          const asterismOffsets = [
            [-4.2, 3.2, 0.2],
            [-3.7, 4.3, -0.3],
            [-2.2, 3.6, 0.1],
            [-1.1, 4.1, -0.2],
            [0.4, 5.1, 0.3],
            [-2.3, 5.8, -0.4],
            [-4.1, -0.4, 0.2],
            [-2.1, -2.5, -0.1],
            [-2.7, -3.5, 0.2],
            [0.1, -3.9, -0.2],
            [-1.2, -5.8, 0.1],
            [5.8, 6.2, -0.5],
            [5.4, 3.9, 0.2],
            [5.8, 3.6, -0.1],
            [3.2, -3.8, 0.3],
            [-5.6, 1.8, -0.2],
          ];
          const off = asterismOffsets[postIdx - 5];
          bgPositions[i * 3] = -26.5 + off[0] * 1.45;
          bgPositions[i * 3 + 1] = 29.5 + off[1] * 1.45;
          bgPositions[i * 3 + 2] = -68.0 + off[2] * 1.45;
        } else if (postIdx >= 21 && postIdx <= 52) {
          // Open star clusters with wider inter-star spacing
          const isLowerCluster = postIdx > 34;
          const cx = isLowerCluster ? -64.0 : -46.0;
          const cy = isLowerCluster ? -18.0 : 6.5;
          const cz = isLowerCluster ? -64.0 : -68.0;
          const spread = isLowerCluster ? 12.5 : 5.8;
          const a = Math.random() * Math.PI * 2.0;
          const r = Math.pow(Math.random(), 1.15) * spread;
          bgPositions[i * 3] = cx + Math.cos(a) * r;
          bgPositions[i * 3 + 1] = cy + Math.sin(a) * r * 0.85;
          bgPositions[i * 3 + 2] = cz + (Math.random() - 0.5) * 7.5;
        } else if (postIdx >= 53 && postIdx <= 57) {
          // Prominent beacon stars with wider separation
          const blueBeaconCoords = [
            [-42.0, 18.5, -65.0],
            [-33.5, 13.5, -66.5],
            [30.5, -14.0, -64.0],
            [34.2, -16.8, -65.0],
            [36.5, -23.0, -63.5],
          ];
          const bb = blueBeaconCoords[postIdx - 53];
          bgPositions[i * 3] = bb[0];
          bgPositions[i * 3 + 1] = bb[1];
          bgPositions[i * 3 + 2] = bb[2];
        } else if (roll < 0.28) {
          // Diagonal Galactic Plane Star Band with wider spacing
          const along = (Math.random() - 0.5) * 265.0;
          const perp = (Math.random() - 0.5) * (Math.random() < 0.65 ? 28.0 : 58.0);
          const tiltAngle = 0.275;
          const ca = Math.cos(tiltAngle);
          const sa = Math.sin(tiltAngle);
          bgPositions[i * 3] = along * ca - perp * sa;
          bgPositions[i * 3 + 1] = along * sa + perp * ca;
          bgPositions[i * 3 + 2] = -46.0 - Math.random() * 145.0;
        } else if (roll < 0.50) {
          // Sweeping lower galactic star-cloud arc with wider spacing
          const x = (Math.random() - 0.5) * 270.0;
          const arcY = -44.0 + Math.pow(x / 115.0, 2.0) * 16.0 + (Math.random() - 0.5) * 38.0;
          const z = -45.0 - Math.random() * 150.0;
          bgPositions[i * 3] = x;
          bgPositions[i * 3 + 1] = arcY;
          bgPositions[i * 3 + 2] = z;
        } else if (roll < 0.66) {
          // Upper-left star-forming cluster with wider spacing
          const angle = Math.random() * Math.PI * 2.0;
          const rad = Math.pow(Math.random(), 1.15) * 42.0;
          bgPositions[i * 3] = -30.0 + Math.cos(angle) * rad * 1.45;
          bgPositions[i * 3 + 1] = 44.0 + Math.sin(angle) * rad * 0.85;
          bgPositions[i * 3 + 2] = -58.0 - Math.random() * 105.0;
        } else {
          // Deep-field stars filling a larger 3D volume so stars have ample distance between them
          const u = (Math.random() - 0.5) * 2.0;
          const phi = Math.acos(u);
          const theta = Math.random() * Math.PI * 2.0;
          const rad = 60.0 + Math.random() * 155.0;
          let px = Math.sin(phi) * Math.cos(theta) * rad;
          let py = Math.cos(phi) * rad;
          if (py > -10.0 && py < 11.0 && px < 10.0 && Math.random() < 0.42) {
            py -= 28.0;
          }
          bgPositions[i * 3] = px;
          bgPositions[i * 3 + 1] = py;
          bgPositions[i * 3 + 2] = -Math.abs(Math.sin(phi) * Math.sin(theta) * rad) - 22.0;
        }

        const isProminentBgGiant = postIdx <= 4 || (postIdx % 140 === 0 && roll > 0.45);
        const isSpikedOrangeGiant = isProminentBgGiant && postIdx % 2 === 0;
        const isWhiteBeacon =
          (isProminentBgGiant && postIdx % 2 === 1) || (postIdx >= 53 && postIdx <= 57);
        const isMediumWarm = !isProminentBgGiant && postIdx % 52 === 0 && roll > 0.35;
        const isMediumWhite = !isProminentBgGiant && postIdx % 52 === 26 && roll > 0.35;

        let c: THREE.Color;
        if (isSpikedOrangeGiant) {
          c = new THREE.Color('#ea580c'); // Rich crimson-amber / burnt-orange giant
        } else if (isWhiteBeacon) {
          c = new THREE.Color('#ffffff'); // Balanced crisp pure-white giant beacon star
        } else if (postIdx >= 5 && postIdx <= 20) {
          c = new THREE.Color('#f8fafc'); // Crisp pure white asterism companions
        } else if (isMediumWarm) {
          c = new THREE.Color('#fdba74');
        } else if (isMediumWhite) {
          c = new THREE.Color('#ffffff');
        } else {
          c = postExpPalette[postIdx % postExpPalette.length];
        }
        bgColors[i * 3] = c.r;
        bgColors[i * 3 + 1] = c.g;
        bgColors[i * 3 + 2] = c.b;

        const r = Math.random();
        bgSizes[i] =
          postIdx === 0
            ? 24.0
            : isSpikedOrangeGiant || isWhiteBeacon
            ? 17.5 + Math.random() * 5.0
            : isMediumWarm || isMediumWhite
            ? 3.2 + Math.random() * 1.4
            : postIdx >= 5 && postIdx <= 9
            ? 3.8 + Math.random() * 0.9
            : postIdx >= 10 && postIdx <= 20
            ? 2.2 + Math.random() * 1.1
            : postIdx >= 21 && postIdx <= 52
            ? 2.2 + Math.random() * 1.8
            : r > 0.98
            ? 3.4
            : r > 0.90
            ? 2.2
            : r > 0.58
            ? 1.45
            : 0.95;
        // Phase >= 60.0 marks a glowing white giant star; >= 40.0 marks a spiked orange-red giant; >= 20.0 standard post-explosion star
        bgPhases[i] =
          Math.random() * Math.PI * 2 +
          (isWhiteBeacon ? 60.0 : isSpikedOrangeGiant ? 40.0 : 20.0);
      }
    }

    bgStarGeo.setAttribute('position', new THREE.BufferAttribute(bgPositions, 3));
    bgStarGeo.setAttribute('aColor', new THREE.BufferAttribute(bgColors, 3));
    bgStarGeo.setAttribute('aSize', new THREE.BufferAttribute(bgSizes, 1));
    bgStarGeo.setAttribute('aPhase', new THREE.BufferAttribute(bgPhases, 1));
    disposables.push(bgStarGeo);

    const bgStarMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uScrollWarp: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uHoverActive: { value: 0 },
        uShockCenterNdc: { value: new THREE.Vector2(0, 0) },
        uShockScreenR: { value: 10.0 },
        uAspect: { value: width / Math.max(1, height) },
        uBlastCenter: { value: new THREE.Vector3(0, 0, 0) },
        uShockProgress: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uScrollWarp;
        uniform vec2 uMouse;
        uniform float uHoverActive;
        uniform vec2 uShockCenterNdc;
        uniform float uShockScreenR;
        uniform float uAspect;
        uniform vec3 uBlastCenter;
        uniform float uShockProgress;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vHover;
        varying float vPostExpBlend;
        varying float vSpikedGiant;
        varying float vBlueBeacon;

        void main() {
          vColor = aColor;
          float isBackPostExp = step(10.0, aPhase);
          vBlueBeacon = step(55.0, aPhase);
          vSpikedGiant = step(35.0, aPhase) * (1.0 - vBlueBeacon);
          float phase = mod(aPhase, 10.0);

          // 0.0 in Section 1 before explosion; progresses from 0.0 to 1.0 after Big Bang explosion
          float rawExp = clamp((uScrollWarp - 0.085) / 0.915, 0.0, 1.0);
          float postExpBlend = smoothstep(0.085, 0.19, uScrollWarp);
          vPostExpBlend = max(isBackPostExp, postExpBlend);

          vec3 targetPos = position;
          float randSpeedA = fract(sin(phase * 12.9898) * 43758.5453);
          float randSpeedB = fract(sin(phase * 78.233) * 24634.6345);

          // Radial eruption progress from the exact explosion core center (100% scroll-driven: 0.0 at detonation -> 1.0 across the sky)
          float safeShock = clamp(uShockProgress, 0.0, 1.0);
          float burstFromCore = safeShock > 1e-4 ? pow(safeShock, 0.56 + 0.36 * randSpeedB) : 0.0;
          float movingStarBlend = smoothstep(0.08, 0.42, burstFromCore);
          float postBlastBlend = smoothstep(0.42, 1.0, safeShock);

          // Blend emerged stars smoothly into the gentle ambient moving-starfield drift
          float driftSpeedX = 0.18 + 0.32 * randSpeedA;
          float driftSpeedY = 0.14 + 0.28 * randSpeedB;
          targetPos.x += sin(uTime * driftSpeedX + phase) * (0.85 + 1.15 * randSpeedB) * movingStarBlend;
          targetPos.y += cos(uTime * driftSpeedY + phase * 1.3) * (0.72 + 0.95 * randSpeedA) * movingStarBlend;

          // Deep-space cosmic expansion after the initial core blast + smooth ambient starfield orbital drift
          float safeRawExp = max(rawExp, 1e-4);
          float deepSpaceGrow = mix(
            1.0 + rawExp * 0.28,
            0.66 + 0.64 * (rawExp > 1e-4 ? pow(safeRawExp, 0.78) : 0.0),
            isBackPostExp
          );
          float keplerSwirl =
            postBlastBlend * isBackPostExp * rawExp * (0.16 + 0.12 * randSpeedA)
            + movingStarBlend * uTime * (0.010 + 0.012 * randSpeedB);
          float cs = cos(keplerSwirl);
          float sn = sin(keplerSwirl);

          vec2 swirledXY = vec2(
            targetPos.x * cs - targetPos.y * sn,
            targetPos.x * sn + targetPos.y * cs
          ) * deepSpaceGrow;
          vec3 finalLocalPos = vec3(swirledXY, targetPos.z);

          // Multi-layer depth parallax coupled with mouse hover (scaled by burstFromCore so launch stays centered on core)
          float depthFactor = clamp((finalLocalPos.z + 115.0) / 165.0, 0.18, 1.25);
          finalLocalPos.x += uMouse.x * 6.5 * depthFactor * burstFromCore;
          finalLocalPos.y += uMouse.y * 4.8 * depthFactor * burstFromCore;

          // Burst radially in world space straight out from the incandescent explosion core center!
          vec3 targetWorldPos = (modelMatrix * vec4(finalLocalPos, 1.0)).xyz;
          vec3 worldPos = mix(uBlastCenter, targetWorldPos, burstFromCore);

          vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
          vec4 clipPos = projectionMatrix * mvPosition;

          vec2 ndc = clipPos.xy / max(0.0001, clipPos.w);
          vec2 toMouse = ndc - uMouse;
          float mouseDist = length(toMouse);
          float hoverMask = smoothstep(0.36, 0.0, mouseDist) * uHoverActive;

          // Reveal stars strictly INSIDE the expanding Big Bang shockwave frontier
          // so every star visibly erupts outward from the core inside the shockwave ring
          vec2 shockDelta = vec2((ndc.x - uShockCenterNdc.x) * uAspect, ndc.y - uShockCenterNdc.y);
          float starScreenDist = length(shockDelta);
          float waveEdge = max(0.02, uShockScreenR);
          float insideShockWave = 1.0 - smoothstep(waveEdge * 0.92, waveEdge * 1.04, starScreenDist);
          float dWaveFront = (starScreenDist - waveEdge) / max(0.04, waveEdge * 0.10);
          float waveFrontIgnition = exp(-dWaveFront * dWaveFront) * smoothstep(4.5, 1.2, waveEdge) * 0.55;

          gl_Position = clipPos;
          float twinkleFreq = mix(2.2, 1.4, vPostExpBlend);
          float twinkleAmp = mix(0.38, 0.22, vPostExpBlend);
          float twinkle = (1.0 - twinkleAmp) + twinkleAmp * sin(uTime * twinkleFreq + phase);
          vHover = clamp(hoverMask + waveFrontIgnition, 0.0, 1.0);

          // Stars ignite right as they burst out of the core and remain vivid as the universe expands
          float coreEmerge = smoothstep(0.015, 0.14 + 0.18 * randSpeedA, safeShock);
          float starReveal = mix(coreEmerge * (0.95 + 0.05 * twinkle), max(coreEmerge, smoothstep(0.0, 0.10 + 0.18 * randSpeedA, rawExp)), isBackPostExp);
          float dustDim = 1.0;
          if (isBackPostExp < 0.5 && finalLocalPos.y > -12.0 && finalLocalPos.y < 12.0 && finalLocalPos.x < 10.0) {
            dustDim = mix(1.0, 0.55, postExpBlend);
          }

          float depthBrightness = mix(
            clamp(1.28 - (-mvPosition.z / 165.0), 0.25, 1.0),
            clamp(1.28 - (-mvPosition.z / 180.0), 0.28, 0.98),
            vPostExpBlend
          );
          vAlpha = min(1.0, (twinkle * depthBrightness * dustDim + hoverMask * 0.35 + waveFrontIgnition) * starReveal) * insideShockWave;

          float postExpHoverScale = 1.0 + hoverMask * 0.65 + waveFrontIgnition * 0.5;
          float maxPostSize = (vSpikedGiant > 0.5 || vBlueBeacon > 0.5) ? 34.0 : 7.5;
          float postExpSize = clamp((aSize * mix(0.80, 1.0, isBackPostExp)) * postExpHoverScale * starReveal * uPixelRatio * (21.5 / max(1.0, -mvPosition.z)), 0.0, maxPostSize) * step(0.005, insideShockWave);

          gl_PointSize = postExpSize;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vHover;
        varying float vPostExpBlend;
        varying float vSpikedGiant;
        varying float vBlueBeacon;
        void main() {
          if (vAlpha <= 0.002) discard;
          vec2 uv = gl_PointCoord.xy - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          if (vBlueBeacon > 0.5) {
            // Luminous Pure-White / Diamond-White Giant Star with soft halo & 4-point diffraction spikes (balancing the orange-red giants)
            float ca = 0.990;
            float sa = 0.139;
            vec2 rUv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);

            float whiteCore = exp(-d * d * 115.0);
            float whiteInnerHalo = exp(-d * 8.2) * 0.78;
            float silverOuterMist = exp(-d * 4.4) * 0.36;
            float spikeVert = exp(-abs(rUv.x) * 48.0) * exp(-abs(rUv.y) * 5.2);
            float spikeHoriz = exp(-abs(rUv.y) * 48.0) * exp(-abs(rUv.x) * 5.2);
            float spikes = (spikeVert + spikeHoriz) * 0.92 * smoothstep(0.5, 0.05, d);

            float totalGlow = clamp(whiteCore + whiteInnerHalo + silverOuterMist + spikes, 0.0, 1.0);
            vec3 beaconCol = mix(vec3(0.82, 0.90, 1.0), vec3(1.0, 1.0, 1.0), clamp(whiteCore + whiteInnerHalo * 0.8 + spikes * 0.7, 0.0, 1.0));
            gl_FragColor = vec4(beaconCol, totalGlow * vAlpha);
            return;
          }

          if (vSpikedGiant > 0.5) {
            // Luminous Orange-Red Giant Star with 4-point telescope diffraction spikes (matching reference image)
            // Slight ~8 degree tilt matching the telescope diffraction cross in the reference photo
            float ca = 0.990;
            float sa = 0.139;
            vec2 rUv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);

            float intenseCore = exp(-d * d * 115.0);
            float warmAmberCorona = exp(-d * 8.2) * 0.78;
            float outerCrimsonGlow = exp(-d * 4.4) * 0.36;

            // Crisp 4-point telescope diffraction spikes tapering out from the orange-red giant
            float spikeVert = exp(-abs(rUv.x) * 48.0) * exp(-abs(rUv.y) * 5.2);
            float spikeHoriz = exp(-abs(rUv.y) * 48.0) * exp(-abs(rUv.x) * 5.2);
            float spikes = (spikeVert + spikeHoriz) * 0.92 * smoothstep(0.5, 0.05, d);

            float totalGlow = clamp(intenseCore + warmAmberCorona + outerCrimsonGlow + spikes, 0.0, 1.0);
            vec3 crimsonHalo = vec3(0.86, 0.24, 0.06);
            vec3 brightOrange = vec3(0.99, 0.54, 0.18);
            vec3 hotWhiteGold = vec3(1.0, 0.98, 0.92);

            vec3 giantCol = mix(crimsonHalo, brightOrange, clamp(warmAmberCorona + spikes * 0.75, 0.0, 1.0));
            giantCol = mix(giantCol, hotWhiteGold, clamp(intenseCore * 1.15 + spikes * 0.35, 0.0, 1.0));
            gl_FragColor = vec4(giantCol, totalGlow * vAlpha);
            return;
          }

          // Pre-explosion Section 1 soft star glow vs Post-explosion razor-sharp documentary pinpoint core
          float core = exp(-d * d * mix(28.0, 44.0, vPostExpBlend));
          float skirt = exp(-d * mix(5.2, 7.5, vPostExpBlend)) * mix(0.65, 0.28, vPostExpBlend);
          float glow = clamp(core + skirt, 0.0, 1.0);
          vec3 finalCol = mix(vColor, vec3(1.0), core * 0.55 + vHover * mix(0.6, 0.35, vPostExpBlend));
          gl_FragColor = vec4(finalCol, glow * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(bgStarMat);

    const bgStarField = new THREE.Points(bgStarGeo, bgStarMat);
    bgStarField.frustumCulled = false;
    scene.add(bgStarField);

    const cameraLookTarget = new THREE.Vector3();
    const blastCenterTemp = new THREE.Vector3();

    // =========================================================================
    // 2. SECTION 01: CINEMATIC 3D VOLUMETRIC QUARK-GLUON PLASMA CORE
    //    - True 3D raymarched volumetric plasma with Beer-Lambert absorption & ACES filmic rolloff
    //    - 3D magnetic reconnection coronal flux loops arcing off the photosphere
    //    - Tilted relativistic equatorial plasma shear halo
    //    - Optical camera-grade Rayleigh/Mie corona & restrained anamorphic lens flare
    //    - 3D Lorentz-orbiting ionized plasma sparks & embers
    // =========================================================================
    const plasmaCore = createCinematicPlasmaCore(isSoftwareGl);
    const moonGroup = plasmaCore.group;
    scene.add(moonGroup);
    disposables.push(plasmaCore);

    // =========================================================================
    // 3. SECTION 02: REALISTIC SUPERNOVA SHOCKWAVE EXPLOSION
    //    - Incandescent white-hot central core with subtle concentric shock ripples
    //    - Clear dark rarefaction cavity revealing deep-space stars inside the blast
    //    - Frothy, granular pale-cyan/silver-white shockwave ring & 3D particle shell
    // =========================================================================

    // 3B-1. Camera-Facing Incandescent White Core (with subtle concentric compression ripples)
    const coreGeo = new THREE.PlaneGeometry(2.0, 2.0, 1, 1);
    disposables.push(coreGeo);
    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uShockProgress: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uShockProgress;
        varying vec2 vUv;

        float hash31(vec3 p) {
          p = fract(p * vec3(0.1031, 0.1030, 0.0973));
          p += dot(p, p.yxz + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float noise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
              f.y
            ),
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
              f.y
            ),
            f.z
          );
        }

        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * noise3(p);
            p = p * 2.04 + vec3(11.3, -7.1, 5.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float appear = smoothstep(0.0, 0.07, uShockProgress);
          float coreFadeOut = 1.0 - smoothstep(0.55, 0.90, uShockProgress);
          float fade = appear * coreFadeOut;
          if (fade <= 0.001) discard;

          float r = length(vUv);
          if (r > 1.0) discard;

          vec2 dirUv = vUv / max(r, 1e-4);
          float coreEdgeNoise = (fbm3(vec3(dirUv * 3.8, r * 4.5 - uTime * 0.55)) - 0.5) * 0.055;
          float coreGrain = (noise3(vec3(dirUv * 12.0, r * 14.0 - uTime * 1.10)) - 0.5) * 0.030;
          float rCore = max(0.0, r + coreEdgeNoise + coreGrain);

          float coreRadius = 0.58;
          float coreBody = 1.0 - smoothstep(coreRadius * 0.62, coreRadius * 1.12, rCore);
          float dCoreHalo = max(0.0, rCore - coreRadius * 0.74) / 0.21;
          float coreHalo = exp(-dCoreHalo * dCoreHalo) * 0.78;
          float coreOuterMist = exp(-rCore * 4.5) * 0.24;

          // Subtle concentric acoustic/compression ripples visible inside the white core
          float rNormCore = clamp(r / coreRadius, 0.0, 1.2);
          float rippleWave = 0.5 + 0.5 * cos(rNormCore * 20.5 - uTime * 2.2);
          float rippleMask = smoothstep(0.05, 0.18, rNormCore) * (1.0 - smoothstep(0.65, 0.92, rNormCore));
          float rippleDip = rippleWave * rippleMask * 0.24;

          vec3 pureWhite = vec3(0.98, 0.99, 1.0);
          vec3 coolRippleTint = vec3(0.74, 0.80, 0.88);
          vec3 coreIceHalo = vec3(0.74, 0.89, 0.93);

          vec3 coreCol = mix(coreIceHalo, pureWhite, clamp(coreBody * 1.15, 0.0, 1.0));
          coreCol = mix(coreCol, coolRippleTint, rippleDip);
          float edgeSoft = smoothstep(1.0, 0.82, r);
          float coreAlpha = clamp((coreBody * 0.92 + coreHalo * 0.68 + coreOuterMist) * (1.0 - rippleDip * 0.28) * edgeSoft * fade, 0.0, 0.96);

          gl_FragColor = vec4(coreCol, coreAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(coreMat);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.frustumCulled = false;
    scene.add(coreMesh);

    // 3B-2. Granular, Frothy Outer Shockwave Ring Traveling Across the Screen
    const shockGeo = new THREE.PlaneGeometry(2.0, 2.0, 1, 1);
    disposables.push(shockGeo);
    const shockMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uShockProgress: { value: 0 },
        uRingScale: { value: 1.5 },
        uScrollActivity: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uShockProgress;
        uniform float uRingScale;
        uniform float uScrollActivity;
        varying vec2 vUv;

        float hash31(vec3 p) {
          p = fract(p * vec3(0.1031, 0.1030, 0.0973));
          p += dot(p, p.yxz + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float noise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
              f.y
            ),
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
              f.y
            ),
            f.z
          );
        }

        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise3(p);
            p = p * 2.03 + vec3(13.7, -9.3, 6.1);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float appear = smoothstep(0.0, 0.08, uShockProgress);
          float fadeOut = 1.0 - smoothstep(0.84, 1.0, uShockProgress);
          float fade = appear * fadeOut;
          if (fade <= 0.001) discard;

          float r = length(vUv);
          if (r > 1.0) discard;

          vec2 dirUv = vUv / max(r, 1e-4);

          // Granular, dusty, frothy pale-cyan / silver shockwave ring (100% scroll-driven radial outward flow!)
          // Positioned around r = 0.725 (plane scaled by shockRadius * 1.38 -> ring sits right at shockRadius)
          float ringCenter = 0.725;
          float radFlow = uShockProgress * 2.8;
          float idleShimmer = sin(uTime * 0.65) * 0.018;
          mat2 rotSpeckle = mat2(0.80, -0.60, 0.60, 0.80);
          vec2 dirRot = rotSpeckle * dirUv;

          // Cylindrical 3D coordinates (dirUv.xy, r - radFlow): strictly advances radially outward ONLY as user scrolls
          float cloudMacro = fbm3(vec3(dirUv * 3.6, r * 4.2 - radFlow * 0.75 + idleShimmer));
          float cloudMid = fbm3(vec3(dirRot * 8.5, r * 9.0 - radFlow * 1.15 - idleShimmer));
          float fineSpeckle = fbm3(vec3(dirUv * 20.0, r * 22.0 - radFlow * 1.65 + idleShimmer * 1.5));
          float microDust = noise3(vec3(dirRot * 44.0, r * 46.0 - radFlow * 2.15));

          float ringWarp = (cloudMacro - 0.5) * 0.052 + (cloudMid - 0.5) * 0.024;
          float rRing = r + ringWarp;
          float ringDist = abs(rRing - ringCenter);

          // Keeps the ring crisp in world space while carrying the expanding star-filled universe inside it
          float bandWidth = mix(0.044, 0.025, smoothstep(0.25, 0.95, uShockProgress));
          float dRing = ringDist / bandWidth;
          float dOuterMist = max(0.0, rRing - ringCenter) / (bandWidth * 1.45);
          float ringEnvelope = exp(-dRing * dRing);
          float outerMist = exp(-dOuterMist * dOuterMist) * 0.22;

          // Strict interior mask: radial plasma rays flare up while scrolling & settle smoothly when paused
          float insideUniverse = 1.0 - smoothstep(ringCenter - bandWidth * 0.5, ringCenter + bandWidth * 0.65, rRing);

          // Seamless 360-degree radial starburst filaments driven strictly by scroll progression
          float radialRayA = fbm3(vec3(dirUv * 7.2, r * 2.6 - radFlow * 1.60));
          float radialRayB = fbm3(vec3(dirRot * 14.5, r * 3.8 - radFlow * 2.20));
          float starburstRays = pow(max(clamp(radialRayA * 0.62 + radialRayB * 0.48, 0.0, 1.0), 1e-4), 2.15) * insideUniverse;
          float coreRayEnv = smoothstep(0.02, 0.16, r) * (0.28 + 0.72 * exp(-r * 1.65));
          float cosmicVeil = starburstRays * coreRayEnv * (0.42 + 0.40 * cloudMid) * (0.28 + 0.72 * uScrollActivity);

          // Fine ionized plasma sparkles riding strictly radially outward along the shockwave wavefront
          float granularTex = clamp(
            cloudMacro * 0.34 +
            cloudMid * 0.30 +
            pow(max(fineSpeckle, 1e-4), 1.35) * 0.44 +
            pow(max(microDust, 1e-4), 1.85) * 0.48,
            0.0,
            1.35
          );
          float ringIntensity = (ringEnvelope * 0.94 + outerMist) * (0.30 + 0.94 * granularTex);
          float rimSparkle = pow(max(fineSpeckle * microDust, 1e-4), 2.2) * ringEnvelope * 2.2;

          vec3 deepCosmosBlue = vec3(0.08, 0.24, 0.58);
          vec3 nebulaViolet = vec3(0.24, 0.16, 0.52);
          vec3 outerDustCyan = vec3(0.32, 0.68, 0.92);
          vec3 midShockIce = vec3(0.72, 0.90, 1.00);
          vec3 peakSpeckleWhite = vec3(0.98, 0.99, 1.00);

          vec3 ringCol = mix(outerDustCyan, midShockIce, smoothstep(0.26, 0.70, granularTex));
          ringCol = mix(ringCol, peakSpeckleWhite, smoothstep(0.70, 1.15, granularTex) * ringEnvelope);

          vec3 interiorCol = mix(deepCosmosBlue, nebulaViolet, smoothstep(0.35, 0.75, cloudMid));
          interiorCol = mix(interiorCol, outerDustCyan, smoothstep(0.45, 0.85, radialRayA) * 0.65);
          interiorCol = mix(interiorCol, midShockIce, exp(-r * 5.0) * 0.55);

          vec3 finalCol =
            ringCol * ringIntensity +
            interiorCol * cosmicVeil * 0.78 +
            peakSpeckleWhite * rimSparkle;

          float radialEdgeFade = smoothstep(1.0, 0.84, r);
          float totalAlpha = clamp(
            (ringIntensity * 0.78 + cosmicVeil * 0.46 + rimSparkle * 0.65) * radialEdgeFade * fade,
            0.0,
            0.96
          );

          gl_FragColor = vec4(finalCol, totalAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(shockMat);
    const shockRing = new THREE.Mesh(shockGeo, shockMat);
    shockRing.frustumCulled = false;
    scene.add(shockRing);

    // 3C. 3D Expanding Universe & Star-Woven Shockwave Particles
    //     Carries thousands of crisp newborn stars BOTH along the shockwave ring AND filling its entire 3D interior!
    const shellParticleCount = lowTier ? 3200 : 5800;
    const shellDirs = new Float32Array(shellParticleCount * 3);
    const shellParams = new Float32Array(shellParticleCount * 4); // x: shellRadius, y: size, z: brightness, w: seed
    const shellColors = new Float32Array(shellParticleCount * 3);

    const blastStarPalette = [
      new THREE.Color('#ffffff'), // Pure newborn white star
      new THREE.Color('#f1f5f9'), // Diamond silver-white
      new THREE.Color('#bae6fd'), // Ice-blue OB star
      new THREE.Color('#60a5fa'), // Electric sapphire star
      new THREE.Color('#93c5fd'), // Crisp blue-white star
      new THREE.Color('#e0f2fe'), // Frost starlight
      new THREE.Color('#fde68a'), // Rare warm gold protostar
      new THREE.Color('#fb923c'), // Rare warm amber giant
    ];

    for (let i = 0; i < shellParticleCount; i++) {
      // Uniform 3D spherical explosion rays emanating directly outward from the core center
      const u = (Math.random() - 0.5) * 2.0;
      const phi = Math.acos(u);
      const theta = Math.random() * Math.PI * 2.0;

      const rimCutoff = Math.floor(shellParticleCount * 0.28);
      const burstCutoff = Math.floor(shellParticleCount * 0.70);
      const isRimParticle = i < rimCutoff;
      const isBurstStar = i >= rimCutoff && i < burstCutoff;
      const isCoreStreamStar = i >= burstCutoff;

      const rawRadial = isRimParticle
        ? 0.92 + (((Math.random() + Math.random() + Math.random()) / 3.0 - 0.5) * 2.0) * 0.085
        : isBurstStar
        ? 0.12 + Math.pow(Math.random(), 0.72) * 0.82
        : 0.08 + Math.pow(Math.random(), 0.88) * 0.84;

      const clump = Math.sin(theta * 7.0 + phi * 5.0) * 0.025 + Math.cos(theta * 13.0 - phi * 9.0) * 0.016;
      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.cos(phi);
      const dz = Math.sin(phi) * Math.sin(theta);

      shellDirs[i * 3] = dx;
      shellDirs[i * 3 + 1] = dy;
      shellDirs[i * 3 + 2] = dz;

      const radius = Math.max(0.05, rawRadial + (isRimParticle ? clump * 0.45 : 0.0));
      const starRoll = Math.random();
      const size = isRimParticle
        ? (starRoll > 0.86 ? 4.4 + Math.random() * 3.2 : 1.5 + Math.pow(Math.random(), 1.4) * 3.0)
        : (starRoll > 0.94 ? 5.8 + Math.random() * 3.6 : starRoll > 0.76 ? 2.8 + Math.random() * 2.0 : 1.3 + Math.random() * 1.4);
      const brightness = isRimParticle
        ? 0.45 + Math.random() * 0.55
        : (starRoll > 0.90 ? 0.86 + Math.random() * 0.14 : 0.48 + Math.random() * 0.48);
      // Role encoded in seed: 0..99 rim shockwave particles, 100..199 early scroll-burst stars, 200..299 secondary scroll-burst wave
      const roleOffset = isCoreStreamStar ? 200.0 : isBurstStar ? 100.0 : 0.0;
      const seed = roleOffset + Math.random() * 99.0;

      shellParams[i * 4] = radius;
      shellParams[i * 4 + 1] = size;
      shellParams[i * 4 + 2] = brightness;
      shellParams[i * 4 + 3] = seed;

      const colIdx =
        starRoll > 0.96
          ? 7
          : starRoll > 0.91
          ? 6
          : i % 6;
      const c = blastStarPalette[colIdx];
      shellColors[i * 3] = c.r;
      shellColors[i * 3 + 1] = c.g;
      shellColors[i * 3 + 2] = c.b;
    }

    const blastShellGeo = new THREE.BufferGeometry();
    blastShellGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shellParticleCount * 3), 3));
    blastShellGeo.setAttribute('aDir', new THREE.BufferAttribute(shellDirs, 3));
    blastShellGeo.setAttribute('aParams', new THREE.BufferAttribute(shellParams, 4));
    blastShellGeo.setAttribute('aColor', new THREE.BufferAttribute(shellColors, 3));
    disposables.push(blastShellGeo);

    const blastShellMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uShockProgress: { value: 0 },
        uPixelRatio: { value: dpr },
        uScrollActivity: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aDir;
        attribute vec4 aParams;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uShockProgress;
        uniform float uPixelRatio;
        uniform float uScrollActivity;
        varying float vAlpha;
        varying float vIsStar;
        varying float vBright;
        varying float vCoreHeat;
        varying vec3 vColor;

        void main() {
          float shellR = aParams.x;
          float size = aParams.y;
          float brightness = aParams.z;
          float rawSeed = aParams.w;
          float isSecondWave = step(200.0, rawSeed);
          float isFirstWave = step(100.0, rawSeed) * (1.0 - isSecondWave);
          float isInterior = max(isFirstWave, isSecondWave);
          float seed = mod(rawSeed, 100.0);

          float randA = fract(seed * 0.371);
          float randB = fract(seed * 0.713);
          float randC = fract(seed * 0.197);

          // Stars ONLY launch radially out of the core as the user scrolls (100% scroll-driven uShockProgress)
          vec3 dir = normalize(aDir);
          float currentR = shellR;
          float lifeMask = 1.0;

          if (isInterior > 0.5) {
            // Multi-wave staggered radial launch straight from core center (r = 0.02 -> shellR) driven strictly by scroll
            float delay = isSecondWave > 0.5
              ? (0.14 + randC * 0.34)
              : (randC * 0.22);
            float tBurst = clamp((uShockProgress - delay) / max(0.001, 1.0 - delay), 0.0, 1.0);
            float easedR = tBurst > 1e-4 ? pow(tBurst, 0.54 + 0.34 * randA) : 0.0;
            currentR = mix(0.02, shellR, easedR);
            lifeMask = smoothstep(0.0, 0.12, tBurst);
          }

          // Once emerged away from the core, blend smoothly into the gentle ambient moving-starfield motion
          float emergedBlend = isInterior > 0.5 ? smoothstep(0.08, 0.36, currentR) : 0.65;
          float orbitAngle = uTime * (0.012 + 0.014 * randB) * emergedBlend;
          float cs = cos(orbitAngle);
          float sn = sin(orbitAngle);
          vec3 movedDir = vec3(
            dir.x * cs - dir.z * sn,
            dir.y,
            dir.x * sn + dir.z * cs
          );

          // Subtle sinusoidal starlight float synchronized with the moving background starfield
          float floatAmp = 0.016 * emergedBlend;
          vec3 ambientFloat = vec3(
            sin(uTime * (0.20 + 0.30 * randA) + seed * 6.2831) * floatAmp,
            cos(uTime * (0.16 + 0.26 * randB) + seed * 4.13) * floatAmp,
            sin(uTime * (0.18 + 0.24 * randC) + seed * 5.47) * floatAmp
          );

          vec3 localPos = movedDir * currentR + ambientFloat;
          vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);
          gl_Position = projectionMatrix * mvPos;

          // Rim particles stack with bright star-woven shockwave energy; interior stars stay vivid across the full ring
          vec3 viewDir = normalize(-mvPos.xyz);
          vec3 worldNormal = normalize((modelMatrix * vec4(movedDir, 0.0)).xyz);
          float ndotv = abs(dot(worldNormal, viewDir));
          float rimLimb = 0.48 + 0.52 * pow(max(1.0 - ndotv, 1e-4), 1.35);
          float visibilityWeight = mix(rimLimb, 0.95, isInterior);

          float appear = smoothstep(0.01, 0.09, uShockProgress);
          float fadeOut = 1.0 - smoothstep(0.86, 1.0, uShockProgress);
          float twinkle = 0.76 + 0.24 * sin(uTime * (2.4 + randB * 3.0) + seed * 6.2831);

          // Newborn stars blaze hot white-cyan right as they emerge from the core while scrolling
          vCoreHeat = smoothstep(0.26, 0.03, currentR) * isInterior * (0.35 + 0.65 * uScrollActivity);
          vAlpha = appear * fadeOut * lifeMask * brightness * visibilityWeight * twinkle;
          vIsStar = max(isInterior, step(0.62, brightness));
          vBright = brightness;
          vColor = aColor;

          float expandScale = 1.0 + 0.35 * smoothstep(0.08, 0.85, uShockProgress) + vCoreHeat * 0.35;
          float maxPt = isInterior > 0.5 ? 12.5 : 14.0;
          gl_PointSize = clamp(size * expandScale * uPixelRatio * (22.0 / max(1.8, -mvPos.z)), 1.0, maxPt);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        varying float vIsStar;
        varying float vBright;
        varying float vCoreHeat;
        varying vec3 vColor;

        void main() {
          if (vAlpha <= 0.002) discard;
          vec2 uv = gl_PointCoord.xy - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          if (vIsStar > 0.5) {
            // Razor-sharp newborn pinpoint star with subtle diffraction glint on bright giants & hot core birth glow
            float starCore = exp(-d * d * 64.0);
            float starHalo = exp(-d * 7.8) * (0.42 + vCoreHeat * 0.32);
            float crossSpike = (exp(-abs(uv.x) * 44.0) * exp(-abs(uv.y) * 7.0) +
                                exp(-abs(uv.y) * 44.0) * exp(-abs(uv.x) * 7.0)) * 0.55 * step(0.80, vBright + vCoreHeat * 0.25);
            float intensity = clamp(starCore * 1.15 + starHalo + crossSpike, 0.0, 1.0);
            vec3 hotCoreCol = mix(vColor, vec3(0.84, 0.96, 1.0), vCoreHeat * 0.72);
            vec3 col = mix(hotCoreCol, vec3(1.0, 0.99, 0.98), clamp(starCore * 0.82 + crossSpike * 0.5 + vCoreHeat * 0.35, 0.0, 1.0));
            gl_FragColor = vec4(col, intensity * vAlpha * 0.94);
          } else {
            // Glowing ionized stardust riding the shockwave wavefront
            float core = exp(-d * d * 24.0);
            float mist = exp(-d * 5.2) * 0.46;
            float intensity = clamp(core * 0.78 + mist, 0.0, 1.0);
            vec3 col = mix(vec3(0.42, 0.78, 0.98), vColor, 0.55);
            gl_FragColor = vec4(col, intensity * vAlpha * 0.58);
          }
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(blastShellMat);
    const blastShellPoints = new THREE.Points(blastShellGeo, blastShellMat);
    blastShellPoints.frustumCulled = false;
    scene.add(blastShellPoints);

    // =========================================================================
    // 5. SECTION 04 & SECTION 05: BILLOWING NEBULAE (JWST Domain-Warped Pillars & Dust Lanes)
    // =========================================================================
    // 5B. Realistic Deep-Space Galactic Star-Clouds, Dark Dust Lanes, Faint Distant Galaxies
    //     + Sculpted Bottom-Right Indigo-Violet/Cyan-Rim Molecular Pillars, Emerald-Teal Veil & Left Plum Haze
    const nebulaCloudCount = isSoftwareGl ? 14 : 20;
    const nebulaPlaneGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
    const nebulaInstGeo = new THREE.InstancedBufferGeometry();
    nebulaInstGeo.index = nebulaPlaneGeo.index;
    nebulaInstGeo.attributes.position = nebulaPlaneGeo.attributes.position;
    nebulaInstGeo.attributes.uv = nebulaPlaneGeo.attributes.uv;
    disposables.push(nebulaPlaneGeo, nebulaInstGeo);

    const nebDirs = new Float32Array(nebulaCloudCount * 3);
    const nebCoreColors = new Float32Array(nebulaCloudCount * 3);
    const nebRimColors = new Float32Array(nebulaCloudCount * 3);
    const nebDustColors = new Float32Array(nebulaCloudCount * 3);
    const nebParams = new Float32Array(nebulaCloudCount * 4); // x: scale, y: seed, z: speed, w: aspect/tilt

    // Authentic Deep-Space Documentary Palettes + Attached Nebula Image Palettes
    const nebulaSpectra: {
      core: THREE.Color;
      rim: THREE.Color;
      dust: THREE.Color;
    }[] = [
      {
        // 0: Upper-Left Star-Forming Cloud (Crisp Ice-White Core + Steel-Blue Mist & Dark Slate Dust)
        core: new THREE.Color('#e2e8f0'),
        rim: new THREE.Color('#60a5fa'),
        dust: new THREE.Color('#090d16'),
      },
      {
        // 1: Sweeping Galactic Band Cloud (Silver-Blue Starlight + Deep Cobalt Mist)
        core: new THREE.Color('#cbd5e1'),
        rim: new THREE.Color('#3b82f6'),
        dust: new THREE.Color('#050811'),
      },
      {
        // 2: Faint Distant Spiral/Elliptical Galaxy Smudge (Soft Ivory-Silver Core + Slate Disk)
        core: new THREE.Color('#f1f5f9'),
        rim: new THREE.Color('#94a3b8'),
        dust: new THREE.Color('#0f172a'),
      },
      {
        // 3: Deep-Field Ionized H-II Patch (Cool Azure-White + Subtle Slate-Indigo)
        core: new THREE.Color('#e0f2fe'),
        rim: new THREE.Color('#64748b'),
        dust: new THREE.Color('#020617'),
      },
      {
        // 4: Bottom-Right Sculpted Molecular Dust Pillar (Luminous Cyan-Silver Rim + Deep Indigo-Violet Fold + Obsidian Dust)
        core: new THREE.Color('#7dd3fc'),
        rim: new THREE.Color('#4c1d95'),
        dust: new THREE.Color('#050714'),
      },
      {
        // 5: Mid-Right / Upper-Right Emerald-Teal & Deep Cyan Atmospheric Veil
        core: new THREE.Color('#2dd4bf'),
        rim: new THREE.Color('#0f766e'),
        dust: new THREE.Color('#021014'),
      },
      {
        // 6: Left-Side Deep Violet-Plum / Magenta Nebula Haze
        core: new THREE.Color('#a855f7'),
        rim: new THREE.Color('#4a154b'),
        dust: new THREE.Color('#0c0414'),
      },
    ];

    // Anchor clusters combining the existing universe with the new nebula features:
    // Clusters 0..5: Existing upper-left blue cluster & sweeping lower galactic arc
    // Clusters 6..9: Existing distant deep-field galaxies across the dark void
    // Clusters 10..12: Bottom-right sculpted indigo-violet & cyan-rim molecular dust pillars (from attached image)
    // Clusters 13..14: Mid-right / upper-right emerald-teal atmospheric veil (from attached image)
    // Clusters 15..16: Left-side deep plum / violet-magenta nebula haze (from attached image)
    const clusterCount = 17;
    const clusterCenters: THREE.Vector3[] = [
      new THREE.Vector3(-0.38, 0.56, -0.73).normalize(),  // 0: Upper-left bright blue nebula cluster
      new THREE.Vector3(-0.62, -0.48, -0.62).normalize(), // 1: Bottom-left galactic band
      new THREE.Vector3(-0.24, -0.58, -0.78).normalize(), // 2: Bottom-mid-left galactic band
      new THREE.Vector3(0.18, -0.60, -0.78).normalize(),  // 3: Bottom-mid-right galactic band
      new THREE.Vector3(0.58, -0.46, -0.67).normalize(),  // 4: Bottom-right galactic band
      new THREE.Vector3(-0.48, 0.42, -0.77).normalize(),  // 5: Upper-left secondary cloud
      new THREE.Vector3(0.45, 0.34, -0.82).normalize(),   // 6: Upper-right distant galaxy field
      new THREE.Vector3(0.12, 0.14, -0.98).normalize(),   // 7: Center-right distant galaxy smudge
      new THREE.Vector3(-0.52, -0.12, -0.84).normalize(), // 8: Mid-left faint galaxy smudge
      new THREE.Vector3(0.64, -0.08, -0.76).normalize(),  // 9: Far-right faint galaxy smudge
      new THREE.Vector3(0.44, -0.34, -0.74).normalize(),  // 10: Bottom-right primary sculpted molecular pillar
      new THREE.Vector3(0.28, -0.46, -0.76).normalize(),  // 11: Bottom-right lower sweeping cyan-rimmed ridge
      new THREE.Vector3(0.56, -0.20, -0.74).normalize(),  // 12: Bottom-right upper billowing indigo-blue peak
      new THREE.Vector3(0.36, 0.08, -0.82).normalize(),   // 13: Mid-right emerald-teal diffuse veil
      new THREE.Vector3(0.58, 0.18, -0.76).normalize(),   // 14: Upper-right dark teal-cyan atmospheric mist
      new THREE.Vector3(-0.54, 0.06, -0.78).normalize(),  // 15: Mid-left deep plum / violet-magenta haze
      new THREE.Vector3(-0.62, -0.24, -0.72).normalize(), // 16: Lower-left violet-indigo nebula glow
    ];
    const clusterSpeeds: number[] = [
      32.0, 37.0, 35.0, 36.0, 39.0, 34.0,
      50.0, 56.0, 48.0, 53.0,
      31.5, 33.0, 34.5,
      36.5, 38.5,
      35.0, 37.0,
    ];

    for (let i = 0; i < nebulaCloudCount; i++) {
      const cIdx = i % clusterCount;
      const baseDir = clusterCenters[cIdx];
      const isSculptedPillar = cIdx >= 10 && cIdx <= 12;
      const isTealVeil = cIdx === 13 || cIdx === 14;
      const isPlumHaze = cIdx === 15 || cIdx === 16;
      const isDistantGalaxy = cIdx >= 6 && cIdx <= 9;

      const jitterScale = isSculptedPillar ? 0.18 : 0.28;
      const jitter = new THREE.Vector3(
        (Math.random() - 0.5) * jitterScale,
        (Math.random() - 0.5) * jitterScale,
        (Math.random() - 0.5) * jitterScale
      );
      const dir = baseDir.clone().add(jitter).normalize();

      nebDirs[i * 3] = dir.x;
      nebDirs[i * 3 + 1] = dir.y;
      nebDirs[i * 3 + 2] = dir.z;

      const palette = isSculptedPillar
        ? nebulaSpectra[4]
        : isTealVeil
        ? nebulaSpectra[5]
        : isPlumHaze
        ? nebulaSpectra[6]
        : isDistantGalaxy
        ? nebulaSpectra[2]
        : nebulaSpectra[i % 4];

      nebCoreColors[i * 3] = palette.core.r;
      nebCoreColors[i * 3 + 1] = palette.core.g;
      nebCoreColors[i * 3 + 2] = palette.core.b;

      nebRimColors[i * 3] = palette.rim.r;
      nebRimColors[i * 3 + 1] = palette.rim.g;
      nebRimColors[i * 3 + 2] = palette.rim.b;

      nebDustColors[i * 3] = palette.dust.r;
      nebDustColors[i * 3 + 1] = palette.dust.g;
      nebDustColors[i * 3 + 2] = palette.dust.b;

      const worldScale = isDistantGalaxy
        ? 2.4 + Math.random() * 2.4
        : isSculptedPillar
        ? 10.5 + Math.random() * 4.5
        : isTealVeil || isPlumHaze
        ? 10.0 + Math.random() * 5.0
        : cIdx === 0
        ? 7.5 + Math.random() * 4.0
        : 8.5 + Math.random() * 5.5;

      // Encode cloud type in seed:
      // 0..100: standard galactic cloud / veil
      // 200..300: distant galaxy smudge
      // 300..400: sculpted bottom-right indigo-violet & cyan-rim molecular pillar
      const typeOffset = isSculptedPillar ? 300.0 : isDistantGalaxy ? 200.0 : 0.0;
      const seed = Math.random() * 100.0 + typeOffset;
      const speed = clusterSpeeds[cIdx] * (0.92 + Math.random() * 0.16);
      const rotAngle = isSculptedPillar
        ? -0.55 + (Math.random() - 0.5) * 0.35
        : Math.random() * Math.PI * 2.0;

      nebParams[i * 4] = worldScale;
      nebParams[i * 4 + 1] = seed;
      nebParams[i * 4 + 2] = speed;
      nebParams[i * 4 + 3] = rotAngle;
    }

    nebulaInstGeo.setAttribute('aDir', new THREE.InstancedBufferAttribute(nebDirs, 3));
    nebulaInstGeo.setAttribute('aCoreColor', new THREE.InstancedBufferAttribute(nebCoreColors, 3));
    nebulaInstGeo.setAttribute('aRimColor', new THREE.InstancedBufferAttribute(nebRimColors, 3));
    nebulaInstGeo.setAttribute('aDustColor', new THREE.InstancedBufferAttribute(nebDustColors, 3));
    nebulaInstGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(nebParams, 4));

    const nebulaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uExpansion: { value: 0 },
        uFilterOpacity: { value: 1 },
      },
      vertexShader: `
        attribute vec3 aDir;
        attribute vec3 aCoreColor;
        attribute vec3 aRimColor;
        attribute vec3 aDustColor;
        attribute vec4 aParams;
        uniform float uTime;
        uniform float uExpansion;
        varying vec2 vUv;
        varying vec3 vCoreColor;
        varying vec3 vRimColor;
        varying vec3 vDustColor;
        varying float vSeed;
        varying float vAlpha;

        void main() {
          vUv = uv;
          vCoreColor = aCoreColor;
          vRimColor = aRimColor;
          vDustColor = aDustColor;

          float worldScale = aParams.x;
          float seed = aParams.y;
          float speed = aParams.z;
          float isPillar = step(290.0, seed);
          float isGalaxy = step(150.0, seed) * (1.0 - isPillar);
          float rawSeed = mod(seed, 100.0);
          float rotAngle = aParams.w + uTime * 0.006 * (mod(rawSeed, 2.0) > 1.0 ? 1.0 : -1.0);
          vSeed = seed;

          // Zero presence in Section 1 before explosion; expands continuously across the 8 scroll sections at anchored directions
          float safeExp = max(uExpansion, 1e-4);
          float expRadius = (0.18 + 0.82 * (uExpansion > 1e-4 ? pow(safeExp, 0.75) : 0.0)) * speed;
          float swirlAngle = (1.0 - uExpansion) * 0.35 + uExpansion * 0.25;
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);

          vec3 centerPos = vec3(
            (aDir.x * cs - aDir.z * sn) * expRadius,
            aDir.y * expRadius,
            (aDir.x * sn + aDir.z * cs) * expRadius
          );

          vec4 mvCenter = modelViewMatrix * vec4(centerPos, 1.0);
          float emerge = smoothstep(0.01, 0.16, uExpansion);
          float continuousScale = 0.35 + 0.85 * (uExpansion > 1e-4 ? pow(safeExp, 0.55) : 0.0);
          float aspect = isGalaxy > 0.5
            ? (1.85 + 0.65 * sin(rawSeed * 4.1))
            : isPillar > 0.5
            ? (1.55 + 0.25 * sin(rawSeed * 2.9))
            : (1.45 + 0.35 * sin(rawSeed * 3.7));
          vec2 scaledQuad = vec2(position.x * aspect, position.y) * worldScale * continuousScale;

          float cr = cos(rotAngle);
          float sr = sin(rotAngle);
          vec2 rotatedQuad = vec2(
            scaledQuad.x * cr - scaledQuad.y * sr,
            scaledQuad.x * sr + scaledQuad.y * cr
          );

          mvCenter.xy += rotatedQuad;
          gl_Position = projectionMatrix * mvCenter;

          float camDistFade = smoothstep(2.5, 9.0, -mvCenter.z);
          float baseOpacity = isGalaxy > 0.5 ? 0.18 : isPillar > 0.5 ? 0.24 : 0.14;
          vAlpha = emerge * camDistFade * baseOpacity;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFilterOpacity;
        varying vec2 vUv;
        varying vec3 vCoreColor;
        varying vec3 vRimColor;
        varying vec3 vDustColor;
        varying float vSeed;
        varying float vAlpha;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = rot * p * 2.03;
            a *= 0.5;
          }
          return v;
        }

        float ridgedFbm(vec2 p) {
          float v = 0.0;
          float weight = 1.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
            n = n * n * weight;
            weight = clamp(n * 1.8, 0.0, 1.0);
            v += n * a;
            p = rot * p * 2.12;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          if (uFilterOpacity <= 0.01 || vAlpha <= 0.001) discard;

          vec2 centered = (vUv - vec2(0.5)) * 2.0;
          float r2 = dot(centered, centered);
          if (r2 > 1.0) discard;

          float isPillar = step(290.0, vSeed);
          float isGalaxy = step(150.0, vSeed) * (1.0 - isPillar);
          float rawSeed = mod(vSeed, 100.0);

          if (isGalaxy > 0.5) {
            // Faint, soft-focus distant galaxy smudge
            float rEllip = length(vec2(centered.x, centered.y * 1.85));
            if (rEllip > 1.0) discard;
            float angle = atan(centered.y * 1.85, centered.x);
            float spiral = 0.65 + 0.35 * cos(angle * 2.0 - rEllip * 7.5 + rawSeed);
            float dust = fbm(centered * 4.5 + rawSeed);
            float coreBulge = exp(-rEllip * rEllip * 14.0);
            float disk = exp(-rEllip * 3.6) * spiral * (0.6 + 0.4 * dust);
            vec3 galCol = mix(vec3(0.58, 0.68, 0.84), vec3(0.94, 0.92, 0.88), coreBulge);
            float alpha = (coreBulge * 0.85 + disk * 0.45) * smoothstep(1.0, 0.25, rEllip) * vAlpha * uFilterOpacity;
            gl_FragColor = vec4(galCol, clamp(alpha, 0.0, 0.38));
            return;
          }

          vec2 seedOffset = vec2(fract(rawSeed * 0.173) * 12.0, fract(rawSeed * 0.317) * 12.0);
          vec2 flow = vec2(uTime * 0.008, -uTime * 0.006);

          if (isPillar > 0.5) {
            // Sculpted Billowing Molecular Pillar with Crisp Photoionized Silver-Cyan Rim Ridges
            // & Deep Indigo-Violet / Cobalt Folds (matching bottom-right of attached image)
            vec2 pPillar = centered * vec2(1.65, 1.95) + seedOffset;
            vec2 qP = vec2(fbm(pPillar + flow), fbm(pPillar + vec2(4.1, 2.3) - flow));
            vec2 warpP = vec2(
              fbm(pPillar + 2.3 * qP + vec2(1.7, 9.2)),
              fbm(pPillar + 2.3 * qP + vec2(8.3, 2.8))
            );

            float billowBody = fbm(pPillar * 1.35 + 2.2 * warpP);
            float sharpRidges = ridgedFbm(pPillar * 2.1 + 1.65 * warpP);
            float darkCavity = smoothstep(0.38, 0.72, fbm(pPillar * 2.6 - warpP * 1.8));

            float envWarp = (qP.x - 0.5) * 0.42 + (warpP.y - 0.5) * 0.36;
            float envDist = length(centered * vec2(0.88, 1.05)) + envWarp;
            float pillarMask = smoothstep(0.96, 0.18, envDist);
            if (pillarMask <= 0.002) discard;

            // Directional photoionized rim lighting along the upper-left ridge of the billowing pillar
            float eps = 0.035;
            float bNext = fbm((pPillar + vec2(-eps, eps)) * 1.35 + 2.2 * warpP);
            float rimSlope = clamp((bNext - billowBody) * 9.5, 0.0, 1.0);
            float ionizedEdge = pow(sharpRidges, 1.8) * (0.45 + 0.85 * rimSlope);

            vec3 deepIndigoBody = vec3(0.11, 0.14, 0.38);
            vec3 violetFold = vec3(0.32, 0.16, 0.52);
            vec3 cyanSilverRim = vec3(0.62, 0.88, 1.00);
            vec3 darkMolecularDust = vec3(0.02, 0.04, 0.10);

            vec3 col = mix(deepIndigoBody, violetFold, smoothstep(0.32, 0.74, billowBody));
            col = mix(col, darkMolecularDust, darkCavity * 0.72);
            col += cyanSilverRim * ionizedEdge * 0.92;

            float alpha = clamp((billowBody * 0.65 + ionizedEdge * 0.75) * (1.0 - darkCavity * 0.45) * pillarMask, 0.0, 1.0) * vAlpha * uFilterOpacity;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.48));
            return;
          }

          // Fine-grained wispy galactic dust cloud / atmospheric veil with dark dust lanes
          vec2 p = centered * vec2(1.75, 2.15) + seedOffset;
          vec2 q = vec2(
            fbm(p + flow),
            fbm(p + vec2(5.2, 1.3) - flow)
          );
          vec2 warp = vec2(
            fbm(p + 2.2 * q + vec2(1.7, 9.2)),
            fbm(p + 2.2 * q + vec2(8.3, 2.8))
          );

          float boundaryWarp = (q.x - 0.5) * 0.44 + (warp.y - 0.5) * 0.34;
          float warpedDist = length(centered * vec2(0.90, 1.12)) + boundaryWarp;
          float cloudEnvelope = smoothstep(0.96, 0.15, warpedDist);
          if (cloudEnvelope <= 0.002) discard;

          float diffuseGas = fbm(p * 1.45 + 2.1 * warp);
          float filaments = ridgedFbm(p * 1.85 + 1.55 * warp);
          float dustLane = smoothstep(0.44, 0.72, fbm(p * 2.4 - warp * 1.6));

          // Fine resolved micro-star dust embedded inside the galactic cloud
          vec2 nurseryUv = centered * 9.5 + seedOffset;
          vec2 nCell = floor(nurseryUv);
          vec2 nFract = fract(nurseryUv) - vec2(0.5);
          float cellRand = hash(nCell + floor(rawSeed));
          vec2 starJitter = (vec2(hash(nCell + 13.7), hash(nCell + 29.3)) - vec2(0.5)) * 0.55;
          float distN = length(nFract - starJitter);
          float microStar = exp(-distN * distN * 260.0) * step(0.64, cellRand) * smoothstep(0.38, 0.68, diffuseGas);

          vec3 gasCol = mix(vRimColor * 0.65, vCoreColor, smoothstep(0.38, 0.84, diffuseGas + filaments * 0.25));
          gasCol = mix(gasCol, vDustColor * 0.25, dustLane * 0.68);
          gasCol += vec3(0.88, 0.94, 1.0) * microStar * 0.75;

          float density = clamp((diffuseGas * 0.58 + filaments * 0.42) * cloudEnvelope, 0.0, 1.0);
          float gasAlpha = pow(density, 1.45) * (1.0 - dustLane * 0.52) * vAlpha;
          float finalAlpha = (gasAlpha + microStar * cloudEnvelope * 0.22) * uFilterOpacity;

          gl_FragColor = vec4(gasCol, clamp(finalAlpha, 0.0, 0.36));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(nebulaMat);
    const nebulaPoints = new THREE.Mesh(nebulaInstGeo, nebulaMat);
    nebulaPoints.frustumCulled = false;
    scene.add(nebulaPoints);

    // 5C. 3D Stellar Nursery Pinpoint Clusters (Fine Resolved Micro-Stars Inside Galactic Clouds)
    const nurseryStarCount = isSoftwareGl ? 320 : 650;
    const nurseryStarGeo = new THREE.BufferGeometry();
    const nurseryDirs = new Float32Array(nurseryStarCount * 3);
    const nurseryColors = new Float32Array(nurseryStarCount * 3);
    const nurseryParams = new Float32Array(nurseryStarCount * 4);

    for (let i = 0; i < nurseryStarCount; i++) {
      // Spread nursery stars with wider local distance across the clusters
      const cIdx = i < nurseryStarCount * 0.35 ? 0 : (i % 6);
      const baseDir = clusterCenters[cIdx];
      const localOffset = new THREE.Vector3(
        (Math.random() - 0.5) * 0.34,
        (Math.random() - 0.5) * 0.28,
        (Math.random() - 0.5) * 0.34
      );
      const dir = baseDir.clone().add(localOffset).normalize();
      nurseryDirs[i * 3] = dir.x;
      nurseryDirs[i * 3 + 1] = dir.y;
      nurseryDirs[i * 3 + 2] = dir.z;

      const roll = Math.random();
      const col =
        roll < 0.55
          ? new THREE.Color('#ffffff')
          : roll < 0.88
          ? new THREE.Color('#93c5fd')
          : new THREE.Color('#cbd5e1');
      nurseryColors[i * 3] = col.r;
      nurseryColors[i * 3 + 1] = col.g;
      nurseryColors[i * 3 + 2] = col.b;

      const speed = clusterSpeeds[cIdx] * (0.85 + Math.random() * 0.38);
      const seed = Math.random() * 100.0;
      const size = 0.8 + Math.pow(Math.random(), 2.2) * 1.4;
      const twinkleSpeed = 1.6 + Math.random() * 2.5;

      nurseryParams[i * 4] = speed;
      nurseryParams[i * 4 + 1] = seed;
      nurseryParams[i * 4 + 2] = size;
      nurseryParams[i * 4 + 3] = twinkleSpeed;
    }

    nurseryStarGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nurseryStarCount * 3), 3));
    nurseryStarGeo.setAttribute('aDir', new THREE.BufferAttribute(nurseryDirs, 3));
    nurseryStarGeo.setAttribute('aColor', new THREE.BufferAttribute(nurseryColors, 3));
    nurseryStarGeo.setAttribute('aParams', new THREE.BufferAttribute(nurseryParams, 4));
    disposables.push(nurseryStarGeo);

    const nurseryStarMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uExpansion: { value: 0 },
        uFilterOpacity: { value: 1 },
        uPixelRatio: { value: dpr },
      },
      vertexShader: `
        attribute vec3 aDir;
        attribute vec3 aColor;
        attribute vec4 aParams;
        uniform float uTime;
        uniform float uExpansion;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          float speed = aParams.x;
          float seed = aParams.y;
          float size = aParams.z;
          float twinkleSpeed = aParams.w;

          float randExpPower = 0.72 + 0.18 * fract(seed * 0.317);
          float randSwirlSpeed = 0.006 + 0.014 * fract(seed * 0.713);
          float expRadius = (0.18 + 0.82 * (uExpansion > 1e-4 ? pow(max(uExpansion, 1e-4), randExpPower) : 0.0)) * speed;
          float swirlAngle = (1.0 - uExpansion) * 0.35 + uExpansion * 0.25 + uTime * randSwirlSpeed;
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);

          vec3 pos = vec3(
            (aDir.x * cs - aDir.z * sn) * expRadius,
            aDir.y * expRadius,
            (aDir.x * sn + aDir.z * cs) * expRadius
          );

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float twinkle = 0.65 + 0.35 * sin(uTime * twinkleSpeed + seed * 6.2831);
          float appear = smoothstep(0.02, 0.20, uExpansion);
          vAlpha = appear * (0.45 + 0.45 * twinkle);

          gl_PointSize = clamp(size * appear * uPixelRatio * (14.0 / max(2.5, -mvPosition.z)), 0.8, 4.2);
        }
      `,
      fragmentShader: `
        uniform float uFilterOpacity;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (uFilterOpacity <= 0.01 || vAlpha <= 0.001) discard;
          vec2 uv = gl_PointCoord.xy - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          float core = exp(-d * d * 55.0);
          float halo = exp(-d * 9.0) * 0.22;
          float intensity = clamp(core + halo, 0.0, 1.0);
          vec3 col = mix(vColor, vec3(1.0), core * 0.6);
          gl_FragColor = vec4(col, intensity * vAlpha * uFilterOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(nurseryStarMat);
    const nurseryStarPoints = new THREE.Points(nurseryStarGeo, nurseryStarMat);
    nurseryStarPoints.frustumCulled = false;
    scene.add(nurseryStarPoints);

    // =========================================================================
    // 6. SECTION 06: IGNITION OF FIRST SUNS & SECTION 07: SPIRAL STREAMS & GIANTS
    //    (32,000 Living Stars Across Near, Mid & Deep Galactic Streams)
    // =========================================================================
    const starExplosionCount = lowTier ? 8000 : 14000;
    const starExpGeo = new THREE.BufferGeometry();
    const starExpDirs = new Float32Array(starExplosionCount * 3);
    const starExpColors = new Float32Array(starExplosionCount * 3);
    const starExpSizes = new Float32Array(starExplosionCount);
    const starExpSpeeds = new Float32Array(starExplosionCount);
    const starExpSeeds = new Float32Array(starExplosionCount);

    // Realistic Deep-Space Star Colors (Crisp White, Silver-Blue, Steel-Blue, and Rare Warm Orange-Red)
    const stellarClasses = [
      new THREE.Color('#ffffff'), // Pure Pinpoint White
      new THREE.Color('#f1f5f9'), // Crisp Silver-White
      new THREE.Color('#cbd5e1'), // Cool Slate-Silver
      new THREE.Color('#93c5fd'), // Steel-Blue Galactic Star
      new THREE.Color('#bae6fd'), // Ice-Blue Star
      new THREE.Color('#e2e8f0'), // Starlight White
      new THREE.Color('#f8fafc'), // Diamond White
      new THREE.Color('#fb923c'), // Warm Orange-Red Giant
    ];

    for (let i = 0; i < starExplosionCount; i++) {
      const radialFrac = Math.pow(Math.random(), 0.78);
      const u = (Math.random() - 0.5) * 2.0;
      const phi = Math.acos(u);
      const streamTwist = (i % 6) * ((Math.PI * 2) / 6) + radialFrac * 2.2;
      const theta = streamTwist + (Math.random() - 0.5) * 2.35;

      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.cos(phi);
      const dz = Math.sin(phi) * Math.sin(theta);

      const dir = new THREE.Vector3(dx, dy, dz).normalize();

      starExpDirs[i * 3] = dir.x;
      starExpDirs[i * 3 + 1] = dir.y;
      starExpDirs[i * 3 + 2] = dir.z;

      // Balanced 50/50 split between glowing Pure White Giant stars and Warm Orange-Red Giant stars
      const isProminentGiant = i % 34 === 0;
      const isOrangeRedGiant = isProminentGiant && Math.floor(i / 34) % 2 === 0;
      const isWhiteGiant = isProminentGiant && Math.floor(i / 34) % 2 === 1;
      const c = isOrangeRedGiant
        ? stellarClasses[7]
        : isWhiteGiant
        ? stellarClasses[0]
        : stellarClasses[i % 7];
      starExpColors[i * 3] = c.r;
      starExpColors[i * 3 + 1] = c.g;
      starExpColors[i * 3 + 2] = c.b;

      const lum = Math.random();
      starExpSizes[i] =
        isOrangeRedGiant || isWhiteGiant
          ? 5.8 + Math.random() * 4.2
          : lum > 0.98
          ? 4.8
          : lum > 0.90
          ? 3.0
          : lum > 0.58
          ? 1.85
          : 1.05 + Math.random() * 0.55;

      // Wider multi-tier radial speed distribution so every star has more distance from neighboring stars
      const tierRoll = i % 10;
      const speedJitter = 0.82 + Math.random() * 0.52;
      if (tierRoll < 5) {
        starExpSpeeds[i] = (7.5 + radialFrac * 38.0) * speedJitter;
      } else if (tierRoll < 8) {
        starExpSpeeds[i] = (24.0 + radialFrac * 54.0) * speedJitter;
      } else {
        starExpSpeeds[i] = (46.0 + radialFrac * 78.0) * speedJitter;
      }
      starExpSeeds[i] = Math.random() * Math.PI * 2;
    }

    starExpGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(starExplosionCount * 3), 3)
    );
    starExpGeo.setAttribute('aDir', new THREE.BufferAttribute(starExpDirs, 3));
    starExpGeo.setAttribute('aColor', new THREE.BufferAttribute(starExpColors, 3));
    starExpGeo.setAttribute('aSize', new THREE.BufferAttribute(starExpSizes, 1));
    starExpGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starExpSpeeds, 1));
    starExpGeo.setAttribute('aSeed', new THREE.BufferAttribute(starExpSeeds, 1));
    disposables.push(starExpGeo);

    const starExpMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uExpansion: { value: 0 },
        uFilterOpacity: { value: 1 },
        uPixelRatio: { value: dpr },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uHoverActive: { value: 0 },
        uShockCenterNdc: { value: new THREE.Vector2(0, 0) },
        uShockScreenR: { value: 10.0 },
        uAspect: { value: width / Math.max(1, height) },
        uShockProgress: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aDir;
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aSpeed;
        attribute float aSeed;
        uniform float uTime;
        uniform float uExpansion;
        uniform float uPixelRatio;
        uniform vec2 uMouse;
        uniform float uHoverActive;
        uniform vec2 uShockCenterNdc;
        uniform float uShockScreenR;
        uniform float uAspect;
        uniform float uShockProgress;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vLuminosity;

        void main() {
          vColor = aColor;
          vLuminosity = smoothstep(2.2, 5.2, aSize);

          // Pure radial core-burst during shockwave, transitioning smoothly into Keplerian spiral spin
          float randExpA = fract(aSeed * 3.173);
          float randExpB = fract(aSeed * 7.431);
          float expExponent = 0.72 + 0.22 * randExpA;
          float peculiarDrift = sin(uTime * (0.28 + 0.55 * randExpB) + aSeed) * (0.16 + 0.34 * randExpA) * smoothstep(0.04, 0.22, uExpansion);
          float expDist = (uExpansion > 1e-4 ? pow(max(uExpansion, 1e-4), expExponent) : 0.0) * aSpeed + peculiarDrift;

          float emergedOrbitBlend = smoothstep(0.08, 0.38, uShockProgress);
          float postShockBlend = smoothstep(0.35, 1.0, uShockProgress);
          float randOrbitRate = 0.012 + 0.028 * randExpB;
          float keplerSpin = uExpansion * (0.85 + 0.95 * randExpA) * postShockBlend + uTime * randOrbitRate * emergedOrbitBlend;
          float cs = cos(keplerSpin);
          float sn = sin(keplerSpin);

          vec3 dir = vec3(
            aDir.x * cs - aDir.z * sn,
            aDir.y,
            aDir.x * sn + aDir.z * cs
          );

          vec3 pos = dir * expDist;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vec4 clipPos = projectionMatrix * mvPosition;

          vec2 ndc = clipPos.xy / max(0.0001, clipPos.w);
          vec2 toMouse = ndc - uMouse;
          float mouseDist = length(toMouse);
          float hoverBoost = smoothstep(0.32, 0.0, mouseDist) * uHoverActive * smoothstep(0.03, 0.15, uExpansion);

          // Keep explosion stars cleanly inside the expanding shockwave frontier
          vec2 shockDelta = vec2((ndc.x - uShockCenterNdc.x) * uAspect, ndc.y - uShockCenterNdc.y);
          float starScreenDist = length(shockDelta);
          float waveEdge = max(0.02, uShockScreenR);
          float insideShockWave = 1.0 - smoothstep(waveEdge * 0.90, waveEdge * 1.03, starScreenDist);

          gl_Position = clipPos;

          float birth = smoothstep(0.01, 0.08, uExpansion);
          float twinkle = 0.84 + 0.16 * sin(uTime * 2.2 + aSeed * 7.0);
          vAlpha = min(1.0, birth * twinkle + hoverBoost * 0.35) * insideShockWave;
          vLuminosity = clamp(vLuminosity + hoverBoost * 0.45, 0.0, 1.0);

          gl_PointSize = clamp(aSize * (1.0 + hoverBoost * 0.42) * birth * uPixelRatio * (20.5 / max(1.6, -mvPosition.z)), 1.0, 16.5) * step(0.005, insideShockWave);
        }
      `,
      fragmentShader: `
        uniform float uFilterOpacity;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vLuminosity;

        void main() {
          if (uFilterOpacity <= 0.01 || vAlpha <= 0.001) discard;
          vec2 uv = gl_PointCoord.xy - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          // Both White Giants and Warm Orange-Red Giants share the same luminous halo & 4-point diffraction spikes
          float isWarmGiant = step(0.45, vColor.r - vColor.b);
          float isGiantStar = step(0.55, vLuminosity);
          float ca = 0.990;
          float sa = 0.139;
          vec2 rUv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);

          // Razor-sharp pinpoint stellar photosphere + balanced airy halo + telescope diffraction spikes on both white & red giants
          float core = exp(-d * d * mix(42.0, 72.0, isGiantStar));
          float halo = exp(-d * mix(7.8, 6.2, isGiantStar)) * (0.22 + mix(0.26, 0.54, isGiantStar) * vLuminosity);
          float subtleCross = (exp(-abs(rUv.x) * 42.0) * exp(-abs(rUv.y) * 6.5) + exp(-abs(rUv.y) * 42.0) * exp(-abs(rUv.x) * 6.5)) * mix(0.24, 0.78, isGiantStar) * vLuminosity;

          float intensity = clamp(core + halo + subtleCross, 0.0, 1.0);
          vec3 baseCol = isWarmGiant > 0.5
            ? mix(vec3(0.88, 0.26, 0.06), vColor, 0.65)
            : mix(vec3(0.88, 0.94, 1.0), vec3(1.0, 1.0, 1.0), 0.75);
          vec3 finalColor = mix(baseCol, vec3(1.0, 0.99, 0.97), core * 0.75);
          gl_FragColor = vec4(finalColor, intensity * vAlpha * uFilterOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(starExpMat);
    const starExplosionPoints = new THREE.Points(starExpGeo, starExpMat);
    starExplosionPoints.frustumCulled = false;
    scene.add(starExplosionPoints);

    // 6B. 3D Resolved Living Suns (Main-Sequence & Supergiant Spheres)
    const heroStarsGroup = new THREE.Group();
    scene.add(heroStarsGroup);

    const heroStarCount = isSoftwareGl ? 10 : 18;
    const heroStarGeo = new THREE.SphereGeometry(0.026, isSoftwareGl ? 14 : 20, isSoftwareGl ? 14 : 20);
    disposables.push(heroStarGeo);

    const heroStarFlareGeo = new THREE.PlaneGeometry(0.68, 0.68);
    disposables.push(heroStarFlareGeo);

    interface HeroStarNode {
      mesh: THREE.Mesh;
      flareMesh: THREE.Mesh;
      mat: THREE.ShaderMaterial;
      flareMat: THREE.ShaderMaterial;
      dir: THREE.Vector3;
      speed: number;
      expPower: number;
      orbitSpeed: number;
      baseScale: number;
    }
    const heroStarNodes: HeroStarNode[] = [];

    const heroStarSpectra = [
      { core: new THREE.Color('#fff7ed'), limb: new THREE.Color('#ea580c'), scale: 0.90 }, // Warm Orange-Red Giant
      { core: new THREE.Color('#ffffff'), limb: new THREE.Color('#e2e8f0'), scale: 0.90 }, // Pure Diamond-White Giant
      { core: new THREE.Color('#fff7ed'), limb: new THREE.Color('#dc2626'), scale: 0.90 }, // Crimson-Amber Red Giant
      { core: new THREE.Color('#ffffff'), limb: new THREE.Color('#bae6fd'), scale: 0.90 }, // Crisp Ice-White Supergiant
    ];

    for (let i = 0; i < heroStarCount; i++) {
      const spec = heroStarSpectra[i % heroStarSpectra.length];
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCoreColor: { value: spec.core },
          uLimbColor: { value: spec.limb },
          uOpacity: { value: 1 },
          uSeed: { value: i * 13.7 },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vObjPos;
          varying vec3 vWorldPos;
          void main() {
            vObjPos = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uCoreColor;
          uniform vec3 uLimbColor;
          uniform float uOpacity;
          uniform float uSeed;
          varying vec3 vNormal;
          varying vec3 vObjPos;
          varying vec3 vWorldPos;

          void main() {
            if (uOpacity <= 0.01) discard;
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float mu = clamp(dot(normalize(vNormal), viewDir), 0.0, 1.0);

            // Soft radial falloff to zero at the sphere limb so it never looks like a solid ball
            float coreIntensity = pow(mu, 1.9);
            float whiteHotCenter = pow(mu, 4.2);
            vec3 col = mix(uLimbColor, uCoreColor * 1.35, coreIntensity);
            col = mix(col, vec3(1.0, 0.99, 0.96), whiteHotCenter);

            gl_FragColor = vec4(col * 1.4, coreIntensity * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      disposables.push(mat);

      const flareMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCoreColor: { value: spec.core },
          uLimbColor: { value: spec.limb },
          uOpacity: { value: 1 },
          uSeed: { value: i * 9.3 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv - vec2(0.5);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uCoreColor;
          uniform vec3 uLimbColor;
          uniform float uOpacity;
          uniform float uSeed;
          varying vec2 vUv;
          void main() {
            if (uOpacity <= 0.01) discard;
            float d = length(vUv);
            if (d > 0.5) discard;

            // ~8 degree tilt matching the telescope diffraction cross in the reference photo
            float ca = 0.990;
            float sa = 0.139;
            vec2 rUv = vec2(vUv.x * ca - vUv.y * sa, vUv.x * sa + vUv.y * ca);

            float pulse = 0.92 + 0.08 * sin(uTime * 2.6 + uSeed);
            float intensePinpoint = exp(-d * d * 240.0);
            float innerCorona = exp(-d * 14.5) * 0.85 * pulse;
            float outerHalo = exp(-d * 5.6) * 0.42;

            float spikeV = exp(-abs(rUv.x) * 58.0) * exp(-abs(rUv.y) * 6.2);
            float spikeH = exp(-abs(rUv.y) * 58.0) * exp(-abs(rUv.x) * 6.2);
            float spikes = (spikeV + spikeH) * 0.95 * smoothstep(0.5, 0.03, d);

            float totalGlow = clamp((intensePinpoint * 1.3 + innerCorona + outerHalo + spikes) * smoothstep(0.5, 0.06, d), 0.0, 1.0);
            vec3 col = mix(uLimbColor * 0.95, uCoreColor, clamp(innerCorona + spikes * 0.65, 0.0, 1.0));
            col = mix(col, vec3(1.0, 0.99, 0.95), clamp(intensePinpoint * 1.2 + spikes * 0.35, 0.0, 1.0));
            gl_FragColor = vec4(col * 1.25, totalGlow * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      disposables.push(flareMat);

      const mesh = new THREE.Mesh(heroStarGeo, mat);
      mesh.frustumCulled = false;
      const flareMesh = new THREE.Mesh(heroStarFlareGeo, flareMat);
      flareMesh.frustumCulled = false;
      mesh.add(flareMesh);

      const fibU = 1.0 - (2.0 * (i + 0.5)) / heroStarCount;
      const fibPhi = Math.acos(THREE.MathUtils.clamp(fibU, -1, 1));
      const fibTheta = Math.PI * (1.0 + Math.sqrt(5.0)) * i;
      const dir =
        i === 0
          ? new THREE.Vector3(-0.38, 0.24, -0.45).normalize()
          : new THREE.Vector3(
              Math.sin(fibPhi) * Math.cos(fibTheta),
              Math.cos(fibPhi) * 0.92,
              Math.sin(fibPhi) * Math.sin(fibTheta)
            ).normalize();

      heroStarsGroup.add(mesh);
      heroStarNodes.push({
        mesh,
        flareMesh,
        mat,
        flareMat,
        dir,
        speed: (8.5 + (i % 6) * 5.8) * (0.85 + Math.random() * 0.38),
        expPower: 0.68 + Math.random() * 0.24,
        orbitSpeed: 0.014 + Math.random() * 0.032,
        baseScale: spec.scale,
      });
    }

    // =========================================================================
    // 7. SECTION 08: REALISTIC DEAD STARS, PULSARS, MAGNETARS & BLACK HOLE REMNANTS
    // =========================================================================
    const deadStarCount = isSoftwareGl ? 60 : 96;
    const deadStarGeo = new THREE.BufferGeometry();
    const deadDirs = new Float32Array(deadStarCount * 3);
    const deadColors = new Float32Array(deadStarCount * 3);
    const deadSizes = new Float32Array(deadStarCount);
    const deadSpeeds = new Float32Array(deadStarCount);
    const deadTypes = new Float32Array(deadStarCount);
    const deadSeeds = new Float32Array(deadStarCount);

    const deadStarPalette = [
      new THREE.Color('#93c5fd'), // Pulsar Wind X-Ray Steel-Blue
      new THREE.Color('#cbd5e1'), // White Dwarf Silver-Blue Remnant
      new THREE.Color('#7dd3fc'), // Synchrotron Ice-Cyan
      new THREE.Color('#fcd34d'), // Relativistic Black Hole Photon Ring Gold
    ];

    for (let i = 0; i < deadStarCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const u = (Math.random() - 0.5) * 2;
      const phi = Math.acos(u);

      deadDirs[i * 3] = Math.sin(phi) * Math.cos(theta);
      deadDirs[i * 3 + 1] = Math.cos(phi);
      deadDirs[i * 3 + 2] = Math.sin(phi) * Math.sin(theta);

      const isBlackHoleSprite = i % 2 === 0;
      const c = isBlackHoleSprite ? deadStarPalette[3] : deadStarPalette[i % 3];
      deadColors[i * 3] = c.r;
      deadColors[i * 3 + 1] = c.g;
      deadColors[i * 3 + 2] = c.b;

      deadSizes[i] = isBlackHoleSprite ? 9.5 + Math.random() * 8.5 : 6.0 + Math.random() * 6.5;
      deadSpeeds[i] = 15.0 + Math.random() * 92.0;
      deadTypes[i] = isBlackHoleSprite ? 2 : i % 2;
      deadSeeds[i] = Math.random();
    }

    deadStarGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(deadStarCount * 3), 3)
    );
    deadStarGeo.setAttribute('aDir', new THREE.BufferAttribute(deadDirs, 3));
    deadStarGeo.setAttribute('aColor', new THREE.BufferAttribute(deadColors, 3));
    deadStarGeo.setAttribute('aSize', new THREE.BufferAttribute(deadSizes, 1));
    deadStarGeo.setAttribute('aSpeed', new THREE.BufferAttribute(deadSpeeds, 1));
    deadStarGeo.setAttribute('aType', new THREE.BufferAttribute(deadTypes, 1));
    deadStarGeo.setAttribute('aSeed', new THREE.BufferAttribute(deadSeeds, 1));
    disposables.push(deadStarGeo);

    const deadStarMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uExpansion: { value: 0 },
        uFilterOpacity: { value: 1 },
        uPixelRatio: { value: dpr },
      },
      vertexShader: `
        attribute vec3 aDir;
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aSpeed;
        attribute float aType;
        attribute float aSeed;
        uniform float uTime;
        uniform float uExpansion;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vType;
        varying float vAlpha;
        varying float vSeed;

        void main() {
          vColor = aColor;
          vType = aType;
          vSeed = aSeed;

          float expDist = (uExpansion > 1e-4 ? pow(max(uExpansion, 1e-4), 0.82) : 0.0) * aSpeed;
          float angle = uExpansion * 0.9 - uTime * 0.018;
          float cs = cos(angle);
          float sn = sin(angle);

          vec3 dir = vec3(
            aDir.x * cs - aDir.z * sn,
            aDir.y,
            aDir.x * sn + aDir.z * cs
          );

          vec3 pos = normalize(dir) * expDist;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float emerge = smoothstep(0.05, 0.25, uExpansion);
          vAlpha = emerge * 0.82;
          gl_PointSize = clamp(aSize * emerge * uPixelRatio * (20.0 / max(2.2, -mvPosition.z)), 0.0, 32.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFilterOpacity;
        varying vec3 vColor;
        varying float vType;
        varying float vAlpha;
        varying float vSeed;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm2(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += amp * noise2(p);
            p = rot * p * 2.05;
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          if (uFilterOpacity <= 0.01 || vAlpha <= 0.001) discard;
          vec2 uv = gl_PointCoord.xy - vec2(0.5);
          float r = length(uv);
          if (r > 0.5) discard;

          float tiltAngle = vSeed * 6.2831853;
          float ca = cos(tiltAngle);
          float sa = sin(tiltAngle);
          vec2 rotUv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
          float aspect = 1.85 + fract(vSeed * 13.7) * 1.45;
          float radialMask = smoothstep(0.5, 0.12, r);

          if (vType < 0.5) {
            float wdCore = exp(-r * r * 210.0);
            float wdGlint = (exp(-abs(rotUv.x) * 34.0) * exp(-abs(rotUv.y) * 9.0) +
                             exp(-abs(rotUv.y) * 34.0) * exp(-abs(rotUv.x) * 9.0)) * 0.35;

            float n1 = fbm2(rotUv * 8.5 + vec2(vSeed * 9.1, uTime * 0.12));
            float n2 = fbm2(rotUv * 15.0 - vec2(uTime * 0.08, vSeed * 5.7));
            float ridgeFilaments = pow(max(1.0 - abs(n2 * 2.0 - 1.0), 1e-4), 2.4);

            vec2 lobeUv = vec2(rotUv.x * (1.45 - abs(rotUv.y) * 1.6), rotUv.y * 1.15);
            float rLobe = length(lobeUv) + (n1 - 0.5) * 0.14;
            float dLobe = (rLobe - 0.19) * 9.5;
            float shockedShell = exp(-dLobe * dLobe) * (0.35 + 0.65 * ridgeFilaments);
            float innerSynchrotron = exp(-rLobe * 7.5) * (0.35 + 0.45 * n1);

            vec3 innerCol = vec3(0.68, 0.85, 1.0);
            vec3 filamentCol = mix(vColor, vec3(0.82, 0.88, 0.98), ridgeFilaments * 0.5);
            vec3 col = mix(innerCol, filamentCol, smoothstep(0.08, 0.26, rLobe));
            col += vec3(0.96, 0.98, 1.0) * (wdCore * 1.35 + wdGlint);

            float alpha = clamp((wdCore * 1.1 + wdGlint + innerSynchrotron * 0.45 + shockedShell * 0.65) * radialMask, 0.0, 1.0);
            gl_FragColor = vec4(col, alpha * vAlpha * uFilterOpacity);
          } else if (vType < 1.5) {
            float pulse = 0.82 + 0.38 * sin(uTime * 16.0 + vSeed * 40.0);
            float neutronCore = exp(-r * r * 195.0) * pulse;

            float wispNoise = fbm2(rotUv * 9.0 + vec2(uTime * 0.45, vSeed * 12.0));
            float rTorus = length(vec2(rotUv.x, rotUv.y * aspect)) + (wispNoise - 0.5) * 0.055;
            float dTorus = (rTorus - 0.16) * 14.0;
            float torusGlow = exp(-dTorus * dTorus) * (0.45 + 0.55 * wispNoise);
            float innerDisk = exp(-rTorus * 9.5) * 0.45;

            float jetPrecession = sin(uTime * 3.2 + vSeed * 19.0) * 0.09;
            float jetX = rotUv.x - rotUv.y * jetPrecession;
            float jetWidth = 0.016 + abs(rotUv.y) * 0.085;
            float dJet = jetX / jetWidth;
            float jetSpine = exp(-dJet * dJet) * smoothstep(0.01, 0.08, abs(rotUv.y)) * smoothstep(0.49, 0.12, abs(rotUv.y));
            float jetKnots = 0.62 + 0.38 * sin(abs(rotUv.y) * 38.0 - uTime * 11.0 + vSeed * 10.0);
            float polarJets = jetSpine * jetKnots * 0.95;

            vec3 torusCol = mix(vColor, vec3(0.58, 0.82, 1.0), 0.55);
            vec3 jetCol = mix(vec3(0.68, 0.88, 1.0), vec3(0.96, 0.99, 1.0), jetSpine);
            vec3 col = torusCol * (torusGlow + innerDisk) + jetCol * polarJets + vec3(1.0) * neutronCore * 1.25;

            float alpha = clamp((neutronCore + torusGlow * 0.75 + innerDisk * 0.5 + polarJets) * radialMask, 0.0, 1.0);
            gl_FragColor = vec4(col, alpha * vAlpha * uFilterOpacity);
          } else {
            float eventHorizonShadow = smoothstep(0.068, 0.105, r);
            float dopplerShift = 0.58 + 0.62 * clamp(rotUv.x * 6.5, -0.7, 0.9);
            float dPhoton = (r - 0.112) * 26.0;
            float photonRing = exp(-dPhoton * dPhoton) * (0.75 + 0.55 * dopplerShift);

            float diskTurb = fbm2(vec2(rotUv.x * 7.0 + uTime * 0.5, rotUv.y * 14.0 + vSeed * 8.0));
            float rDisk = length(vec2(rotUv.x, rotUv.y * 3.1));
            float dDisk = (rDisk - 0.21) * 10.5;
            float eqDisk = exp(-dDisk * dDisk) * (0.55 + 0.65 * diskTurb) * dopplerShift;

            float rLensed = length(vec2(rotUv.x * 1.12, abs(rotUv.y) * 1.48));
            float dLensed = (rLensed - 0.15) * 15.0;
            float lensedArch = exp(-dLensed * dLensed) * 0.65 * dopplerShift;

            vec3 warmGold = vec3(0.96, 0.78, 0.48);
            vec3 hotBlueWhite = vec3(0.98, 0.96, 0.92);
            vec3 redshiftAmber = vec3(0.82, 0.42, 0.24);
            vec3 diskCol = mix(redshiftAmber, warmGold, clamp(dopplerShift * 0.75, 0.0, 1.0));
            diskCol = mix(diskCol, hotBlueWhite, clamp(photonRing * 0.85, 0.0, 1.0));

            float glowIntensity = (photonRing * 1.15 + eqDisk * 0.95 + lensedArch * 0.75) * eventHorizonShadow;
            float outerAlpha = clamp(glowIntensity * radialMask, 0.0, 1.0);
            gl_FragColor = vec4(diskCol * glowIntensity, outerAlpha * vAlpha * uFilterOpacity);
          }
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(deadStarMat);
    const deadStarPoints = new THREE.Points(deadStarGeo, deadStarMat);
    deadStarPoints.frustumCulled = false;
    scene.add(deadStarPoints);

    // 7B. 3D Resolved Pulsar, Magnetosphere & Relativistic Accretion Assemblies
    const pulsarClusterGroup = new THREE.Group();
    scene.add(pulsarClusterGroup);

    const pulsarCount = isSoftwareGl ? 3 : 4;
    const pulsarCoreGeo = new THREE.SphereGeometry(0.16, 32, 32);
    // Seamless quad plane for FBM accretion disk (eliminates artificial polygonal ring edges)
    const pulsarDiskGeo = new THREE.PlaneGeometry(2.8, 2.8, 1, 1);
    const pulsarBeamGeo = new THREE.ConeGeometry(0.24, 3.6, 32, 1, true);
    disposables.push(pulsarCoreGeo, pulsarDiskGeo, pulsarBeamGeo);

    // Build 3D dipole magnetic flux loop geometries curving from north to south pole
    const dipoleLoopGeos: THREE.TubeGeometry[] = [];
    for (let m = 0; m < 4; m++) {
      const az = (m / 4) * Math.PI * 2;
      const loopPts: THREE.Vector3[] = [];
      const steps = 20;
      for (let s = 0; s <= steps; s++) {
        const t = (s / steps) * Math.PI; // 0 (north pole) to PI (south pole)
        // Dipole field line r = L * sin^2(theta)
        const sinT = Math.sin(t);
        const rDipole = 0.14 + 0.62 * sinT * sinT;
        const x = rDipole * sinT * Math.cos(az);
        const y = rDipole * Math.cos(t);
        const z = rDipole * sinT * Math.sin(az);
        loopPts.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(loopPts);
      const tGeo = new THREE.TubeGeometry(curve, 20, 0.014, 6, false);
      dipoleLoopGeos.push(tGeo);
      disposables.push(tGeo);
    }

    // Custom GLSL Neutron Core with Thermal X-Ray Polar Hotspots & Magnetospheric Limb Glow
    const pulsarCoreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vObjPos;
        varying vec3 vViewDir;
        void main() {
          vObjPos = normalize(position);
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vObjPos;
        varying vec3 vViewDir;
        void main() {
          if (uOpacity <= 0.01) discard;
          float poleHotspot = pow(max(abs(vObjPos.y), 1e-4), 3.2);
          float fresnel = pow(max(1.0 - max(0.0, dot(vNormal, vViewDir)), 1e-4), 2.2);
          float crustArcs = 0.5 + 0.5 * sin(vObjPos.x * 18.0 + vObjPos.z * 18.0 + uTime * 6.0);

          vec3 crustCol = vec3(0.32, 0.68, 0.98);
          vec3 arcCol = vec3(0.68, 0.92, 1.0);
          vec3 poleCol = vec3(1.0, 0.99, 1.0);

          vec3 col = mix(crustCol, arcCol, crustArcs * 0.45);
          col = mix(col, poleCol, clamp(poleHotspot + fresnel * 0.65, 0.0, 1.0));
          gl_FragColor = vec4(col * 1.45, uOpacity);
        }
      `,
      transparent: true,
    });

    // Custom GLSL Relativistic Accretion & Pulsar Wind Torus (Seamless FBM Spiral Plasma & Doppler Beaming)
    const pulsarDiskMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          if (uOpacity <= 0.01) discard;
          float r = length(vPos);
          if (r > 1.38 || r < 0.16) discard;

          float normR = clamp((r - 0.18) / (1.35 - 0.18), 0.0, 1.0);
          float angle = atan(vPos.y, vPos.x);

          // Differential Keplerian shear + FBM plasma turbulence
          float shearPhase = angle * 3.0 - log(max(0.18, r)) * 9.5 + uTime * 5.5;
          float spiral1 = sin(shearPhase) * 0.5 + 0.5;
          float spiral2 = sin(angle * 7.0 - normR * 22.0 + uTime * 9.0) * 0.5 + 0.5;
          float turb = noise2(vec2(normR * 10.0 - uTime * 1.2, angle * 3.0 + normR * 6.0));
          float plasmaFilament = pow(max(mix(spiral1, spiral2, 0.45) * (0.55 + 0.65 * turb), 1e-4), 1.35);

          // Innermost stable circular orbit (ISCO) photon ring + smooth inner/outer Gaussian falloff
          float innerCavFade = smoothstep(0.16, 0.25, r);
          float dOuter = normR * 1.85;
          float dInner = (r - 0.25) * 16.0;
          float outerFade = exp(-dOuter * dOuter) * smoothstep(1.38, 0.95, r);
          float innerPhotonRing = exp(-dInner * dInner) * innerCavFade;

          // Relativistic Doppler boosting on approaching side of the disk
          float doppler = 0.68 + 0.42 * cos(angle - uTime * 2.4);

          vec3 innerCol = vec3(0.98, 0.98, 1.0);
          vec3 midCol = vec3(0.32, 0.85, 1.0);
          vec3 outerCol = vec3(0.68, 0.36, 0.98);

          vec3 col = mix(outerCol, midCol, exp(-normR * 2.2));
          col = mix(col, innerCol, clamp(innerPhotonRing * 1.1, 0.0, 1.0)) * doppler;

          float alpha = (innerPhotonRing * 0.95 + plasmaFilament * outerFade * innerCavFade * 0.82) * uOpacity;
          gl_FragColor = vec4(col * 1.35, clamp(alpha, 0.0, 0.94));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    // Custom GLSL Relativistic Synchrotron Jet Beams & Dipole Field Loops (Volumetric Fresnel Edge Softening)
    const pulsarBeamMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          if (uOpacity <= 0.01) discard;
          // Volumetric Fresnel silhouette softening so cones & flux tubes never show hard polygon edges
          float edgeSoftness = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 1e-4), 1.55);

          float axialDist = 1.0 - vUv.y;
          float dSpine = abs(vUv.x - 0.5) * 4.8;
          float coreSpine = exp(-dSpine * dSpine);
          // Superluminal relativistic plasma knots racing outward along the magnetic axis
          float knots = 0.52 + 0.48 * sin(axialDist * 26.0 - uTime * 15.0);
          float helix1 = 0.5 + 0.5 * sin(vUv.x * 18.849 + axialDist * 16.0 - uTime * 11.0);
          float helix2 = 0.5 + 0.5 * sin(-vUv.x * 12.566 + axialDist * 22.0 - uTime * 9.0);
          float braidedHelix = mix(helix1, helix2, 0.45);
          float lengthFade = pow(max(smoothstep(1.0, 0.0, axialDist), 1e-4), 1.45) * smoothstep(0.0, 0.09, axialDist);

          vec3 jetCyan = vec3(0.32, 0.86, 1.0);
          vec3 jetViolet = vec3(0.78, 0.52, 1.0);
          vec3 col = mix(jetViolet, jetCyan, braidedHelix);
          col = mix(col, vec3(0.98, 0.99, 1.0), coreSpine * 0.72);

          float alpha = edgeSoftness * lengthFade * knots * (0.38 + coreSpine * 0.72) * 0.75 * uOpacity;
          gl_FragColor = vec4(col * 1.35, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(pulsarCoreMat, pulsarDiskMat, pulsarBeamMat);

    interface PulsarNode {
      group: THREE.Group;
      dir: THREE.Vector3;
      speed: number;
      rotSpeed: THREE.Vector3;
    }
    const pulsarNodes: PulsarNode[] = [];

    for (let i = 0; i < pulsarCount; i++) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(pulsarCoreGeo, pulsarCoreMat);
      core.frustumCulled = false;
      const disk = new THREE.Mesh(pulsarDiskGeo, pulsarDiskMat);
      disk.frustumCulled = false;
      disk.rotation.x = Math.PI * 0.5;

      const beamTop = new THREE.Mesh(pulsarBeamGeo, pulsarBeamMat);
      beamTop.frustumCulled = false;
      beamTop.position.y = 1.9;
      beamTop.rotation.x = Math.PI;

      const beamBottom = new THREE.Mesh(pulsarBeamGeo, pulsarBeamMat);
      beamBottom.frustumCulled = false;
      beamBottom.position.y = -1.9;

      g.add(core, disk, beamTop, beamBottom);

      // Attach 3D dipole magnetosphere field loops around the neutron star core
      for (let m = 0; m < dipoleLoopGeos.length; m++) {
        const loopMesh = new THREE.Mesh(dipoleLoopGeos[m], pulsarBeamMat);
        loopMesh.frustumCulled = false;
        g.add(loopMesh);
      }

      // Frame Pulsars clearly inside the forward -Z deep-space viewport so they are prominent in Section 08
      const pulsarDirs = [
        new THREE.Vector3(-0.62, 0.32, 0.45).normalize(),
        new THREE.Vector3(0.55, -0.28, -0.48).normalize(),
        new THREE.Vector3(-0.35, -0.48, -0.62).normalize(),
        new THREE.Vector3(0.42, 0.44, 0.52).normalize(),
      ];
      const dir = pulsarDirs[i % pulsarDirs.length];

      pulsarClusterGroup.add(g);
      pulsarNodes.push({
        group: g,
        dir,
        speed: 11.5 + (i % 4) * 5.4,
        rotSpeed: new THREE.Vector3(
          1.4 + (i % 3) * 0.9,
          3.8 + (i % 2) * 2.1,
          0.9 + (i % 4) * 0.7
        ),
      });
    }

    // =========================================================================
    // 7C. 3D RESOLVED RELATIVISTIC KERR BLACK HOLES (Gargantua-Style Event Horizon,
    //     Photon Ring, Doppler-Boosted Accretion Disk & Gravitational Lensing Halo)
    // =========================================================================
    const blackHoleClusterGroup = new THREE.Group();
    scene.add(blackHoleClusterGroup);

    const blackHoleCount = isSoftwareGl ? 2 : 3;
    const bhHorizonGeo = new THREE.SphereGeometry(0.46, 36, 36);
    const bhDiskGeo = new THREE.PlaneGeometry(4.6, 4.6, 1, 1);
    const bhLensGeo = new THREE.PlaneGeometry(3.4, 3.4, 1, 1);
    disposables.push(bhHorizonGeo, bhDiskGeo, bhLensGeo);

    // 1. Event Horizon Shadow Sphere + Razor-Sharp Golden-White Relativistic Photon Ring
    const bhHorizonMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          if (uOpacity <= 0.01) discard;
          float ndotv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
          float limb = 1.0 - ndotv;
          // Sharp photon sphere capture ring right at the boundary of the black hole shadow
          float dPhotonLimb = (limb - 0.86) * 14.0;
          float photonRing = pow(max(limb, 1e-4), 4.2) * 2.4 + exp(-dPhotonLimb * dPhotonLimb) * 1.6;
          float shimmer = 0.88 + 0.12 * sin(uTime * 5.0 + vNormal.x * 12.0);
          vec3 ringCol = mix(vec3(0.96, 0.58, 0.18), vec3(1.0, 0.96, 0.86), clamp(photonRing * 0.65, 0.0, 1.0));
          // Absolute black event horizon core with glowing relativistic photon ring
          vec3 finalCol = ringCol * photonRing * shimmer;
          gl_FragColor = vec4(finalCol, uOpacity);
        }
      `,
      transparent: true,
      depthWrite: true,
    });

    // 2. Relativistic Equatorial Accretion Disk (Keplerian Spiral Plasma + Doppler Beaming)
    const bhDiskMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = p * 2.04 + vec2(3.1, 1.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          if (uOpacity <= 0.01) discard;
          float r = length(vPos);
          if (r > 2.25 || r < 0.45) discard;

          float normR = clamp((r - 0.46) / (2.22 - 0.46), 0.0, 1.0);
          float angle = atan(vPos.y, vPos.x);

          // Differential relativistic Keplerian shear
          float shear = angle * 2.0 - log(max(0.46, r)) * 11.5 + uTime * 4.2;
          float spiralA = sin(shear) * 0.5 + 0.5;
          float spiralB = sin(angle * 5.0 - normR * 18.0 + uTime * 6.8) * 0.5 + 0.5;
          float turb = fbm(vec2(normR * 8.5 - uTime * 0.9, angle * 2.5 + normR * 5.0));
          float rings = 0.65 + 0.35 * sin(normR * 28.0 - uTime * 3.5 + turb * 4.0);
          float plasma = pow(max(mix(spiralA, spiralB, 0.45) * (0.5 + 0.65 * turb) * rings, 1e-4), 1.2);

          // Innermost Stable Circular Orbit (ISCO) blazing ring + smooth outer Gaussian taper
          float innerCut = smoothstep(0.45, 0.54, r);
          float dOuterBh = normR * 1.75;
          float dIsco = (r - 0.53) * 14.0;
          float outerFade = exp(-dOuterBh * dOuterBh) * smoothstep(2.25, 1.65, r);
          float iscoRing = exp(-dIsco * dIsco) * innerCut;

          // Relativistic Doppler beaming (left/approaching side brighter & hotter)
          float doppler = 0.72 + 0.52 * clamp(-vPos.x / max(0.5, r), -0.8, 0.9);

          vec3 iscoWhite = vec3(1.0, 0.98, 0.92);
          vec3 midGold = vec3(0.98, 0.72, 0.32);
          vec3 outerAmber = vec3(0.82, 0.28, 0.08);

          vec3 col = mix(outerAmber, midGold, exp(-normR * 1.9));
          col = mix(col, iscoWhite, clamp(iscoRing * 1.15 + exp(-normR * 5.5) * 0.65, 0.0, 1.0)) * doppler;

          float alpha = (iscoRing * 1.1 + plasma * outerFade * innerCut * 0.92) * uOpacity;
          gl_FragColor = vec4(col * 1.45, clamp(alpha, 0.0, 0.96));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    // 3. Gravitationally Lensed Einstein Arch (Upper & Lower Bent Accretion Halo)
    const bhLensMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vPos;
        void main() {
          if (uOpacity <= 0.01) discard;
          float r = length(vPos);
          if (r > 1.65 || r < 0.44) discard;

          // Lensed upper and lower arches curving around the event horizon shadow
          float rArch = length(vec2(vPos.x * 0.92, vPos.y * 1.06));
          float dPC = (r - 0.50) * 18.0;
          float dArch = (rArch - 0.62) * 7.5;
          float photonCircle = exp(-dPC * dPC);
          float lensedHalo = exp(-dArch * dArch) * pow(max(abs(vPos.y) / max(0.3, r), 1e-4), 0.75);
          float swirl = 0.78 + 0.22 * sin(atan(vPos.y, vPos.x) * 4.0 - uTime * 4.5);
          float doppler = 0.75 + 0.45 * clamp(-vPos.x / max(0.45, r), -0.8, 0.9);

          vec3 goldCol = vec3(0.98, 0.74, 0.36);
          vec3 whiteGold = vec3(1.0, 0.96, 0.88);
          vec3 col = mix(goldCol, whiteGold, clamp(photonCircle * 0.9, 0.0, 1.0)) * doppler;

          float alpha = (photonCircle * 0.85 + lensedHalo * swirl * 0.78) * smoothstep(1.65, 0.95, r) * uOpacity;
          gl_FragColor = vec4(col * 1.35, clamp(alpha, 0.0, 0.92));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(bhHorizonMat, bhDiskMat, bhLensMat);

    interface BlackHoleNode {
      group: THREE.Group;
      lensMesh: THREE.Mesh;
      dir: THREE.Vector3;
      speed: number;
      baseScale: number;
    }
    const blackHoleNodes: BlackHoleNode[] = [];

    const bhConfigs = [
      {
        // Primary flagship Black Hole positioned with ample distance in the left-center vista
        dir: new THREE.Vector3(-0.34, 0.14, -0.52).normalize(),
        speed: 13.5,
        scale: 0.95,
        tiltX: Math.PI * 0.41,
        tiltZ: -0.22,
      },
      {
        // Secondary Black Hole in the right-hand galactic stream
        dir: new THREE.Vector3(0.42, -0.22, 0.48).normalize(),
        speed: 18.0,
        scale: 0.82,
        tiltX: Math.PI * 0.38,
        tiltZ: 0.28,
      },
      {
        // Deep-horizon Black Hole visible in the final Section 08 vista
        dir: new THREE.Vector3(-0.52, -0.16, -0.34).normalize(),
        speed: 22.5,
        scale: 0.78,
        tiltX: Math.PI * 0.43,
        tiltZ: -0.16,
      },
    ];

    for (let i = 0; i < blackHoleCount; i++) {
      const cfg = bhConfigs[i];
      const g = new THREE.Group();

      const horizonMesh = new THREE.Mesh(bhHorizonGeo, bhHorizonMat);
      horizonMesh.frustumCulled = false;
      const diskMesh = new THREE.Mesh(bhDiskGeo, bhDiskMat);
      diskMesh.frustumCulled = false;
      diskMesh.rotation.x = cfg.tiltX;
      diskMesh.rotation.z = cfg.tiltZ;

      const lensMesh = new THREE.Mesh(bhLensGeo, bhLensMat);
      lensMesh.frustumCulled = false;

      g.add(horizonMesh, diskMesh, lensMesh);
      blackHoleClusterGroup.add(g);
      blackHoleNodes.push({
        group: g,
        lensMesh,
        dir: cfg.dir,
        speed: cfg.speed,
        baseScale: cfg.scale,
      });
    }

    // =========================================================================
    // 8. POINTER HOVER, DRAG-TO-MOVE BACKGROUND & RESIZE INTERACTION
    // =========================================================================
    const targetPointer = new THREE.Vector2(0, 0);
    const currentPointer = new THREE.Vector2(0, 0);
    let hoverStrengthTarget = 0;
    let hoverStrengthCurrent = 0;

    // Interactive mouse click-and-drag orbital pan state with bounded range & auto-centering spring
    let isDragging = false;
    const prevDragMouse = new THREE.Vector2(0, 0);
    const dragOffset = new THREE.Vector2(0, 0);
    const dragVelocity = new THREE.Vector2(0, 0);

    const handlePointerDown = (e: PointerEvent) => {
      // Only pan background on primary mouse button outside interactive UI/carousels
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        targetEl.closest(
          'button, a, input, textarea, select, [role="button"], [role="dialog"], .vx-cube, .vx-carousel, canvas, nav, header, footer'
        )
      ) {
        return;
      }
      isDragging = true;
      prevDragMouse.set(e.clientX, e.clientY);
      dragVelocity.set(0, 0);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      const x = THREE.MathUtils.clamp((e.clientX / w) * 2 - 1, -1, 1);
      const y = THREE.MathUtils.clamp(-(e.clientY / h) * 2 + 1, -1, 1);
      targetPointer.set(x, y);
      hoverStrengthTarget = 1.0;

      if (isDragging) {
        const dx = (e.clientX - prevDragMouse.x) / w;
        const dy = (e.clientY - prevDragMouse.y) / h;
        prevDragMouse.set(e.clientX, e.clientY);

        const panX = dx * Math.PI * 1.15;
        const panY = dy * Math.PI * 0.85;
        dragOffset.x = THREE.MathUtils.clamp(dragOffset.x + panX, -0.85, 0.85);
        dragOffset.y = THREE.MathUtils.clamp(dragOffset.y + panY, -0.65, 0.65);
        dragVelocity.set(panX, panY);
      }
    };

    const handlePointerUp = () => {
      isDragging = false;
    };

    const handlePointerLeave = () => {
      isDragging = false;
      hoverStrengthTarget = 0.0;
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });
    window.addEventListener('blur', handlePointerUp);
    document.addEventListener('mouseleave', handlePointerLeave);

    const handleResize = () => {
      if (!container || isDisposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;

      const nextDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      bgStarMat.uniforms.uPixelRatio.value = nextDpr;
      blastShellMat.uniforms.uPixelRatio.value = nextDpr;
      nurseryStarMat.uniforms.uPixelRatio.value = nextDpr;
      starExpMat.uniforms.uPixelRatio.value = nextDpr;
      deadStarMat.uniforms.uPixelRatio.value = nextDpr;
    };
    window.addEventListener('resize', handleResize, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    }

    // =========================================================================
    // 9. ANIMATION & 8-SECTION SCROLL-DRIVEN BIG BANG EXPANSION LOOP
    // =========================================================================
    const clock = new THREE.Clock();
    let smoothScroll = Number.isFinite(scrollRef.current)
      ? THREE.MathUtils.clamp(scrollRef.current, 0, 1)
      : 0;
    let scrollActivity = 0;
    let frameId = 0;
    let isDisposed = false;
    let isContextLost = false;
    let isPageHidden = typeof document !== 'undefined' && document.hidden;

    const filterOpacities = {
      nebulae: 1,
      stars: 1,
      dead_stars: 1,
    };

    const scheduleNextFrame = () => {
      if (isDisposed || isContextLost || isPageHidden) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || gl.isContextLost() || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      let polls = 0;
      const poll = () => {
        if (isDisposed || isContextLost || isPageHidden || gl.isContextLost()) {
          try {
            gl.deleteSync(sync);
          } catch {
            // ignore if context is already lost
          }
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && polls < 40) {
          polls++;
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };

    const handleContextRestored = () => {
      if (isDisposed) return;
      isContextLost = false;
      clock.getDelta();
      handleResize();
      if (!isPageHidden) {
        tick();
      }
    };

    const handleVisibilityChange = () => {
      if (isDisposed) return;
      isPageHidden = document.hidden;
      if (isPageHidden) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      } else if (!isContextLost) {
        clock.getDelta();
        handleResize();
        tick();
      }
    };

    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Ensure initial sizing & CSS fill are exact
    handleResize();

    function tick() {
      if (isDisposed || isContextLost || isPageHidden) return;
      const delta = Math.min(Math.max(clock.getDelta(), 0.001), 0.1);
      const elapsed = clock.getElapsedTime();

      const rawTargetScroll = scrollRef.current;
      const targetScroll = Number.isFinite(rawTargetScroll)
        ? THREE.MathUtils.clamp(rawTargetScroll, 0, 1)
        : 0;
      if (!Number.isFinite(smoothScroll)) {
        smoothScroll = targetScroll;
      }

      // Snappier catch-up when scrolling back up toward Hero so the plasma core never lags or disappears
      const prevSmoothScroll = smoothScroll;
      const scrollDampLambda = targetScroll < smoothScroll && targetScroll < 0.16 ? 14.0 : 10.0;
      smoothScroll = THREE.MathUtils.damp(smoothScroll, targetScroll, scrollDampLambda, delta);
      if (Math.abs(targetScroll - smoothScroll) < 0.0004) {
        smoothScroll = targetScroll;
      }

      const scrollSpeed = Math.abs(smoothScroll - prevSmoothScroll) / Math.max(delta, 0.001);
      const targetScrollActivity = THREE.MathUtils.clamp(scrollSpeed * 12.0, 0, 1);
      scrollActivity = THREE.MathUtils.damp(
        scrollActivity,
        targetScrollActivity,
        targetScrollActivity > scrollActivity ? 14.0 : 5.5,
        delta
      );

      currentPointer.x = THREE.MathUtils.damp(currentPointer.x, targetPointer.x, 5.5, delta);
      currentPointer.y = THREE.MathUtils.damp(currentPointer.y, targetPointer.y, 5.5, delta);
      hoverStrengthCurrent = THREE.MathUtils.damp(
        hoverStrengthCurrent,
        hoverStrengthTarget,
        5.0,
        delta
      );

      // Apply bounded inertia & gentle auto-centering spring when not actively dragging
      if (!isDragging) {
        dragOffset.x = THREE.MathUtils.clamp(dragOffset.x + dragVelocity.x, -0.85, 0.85);
        dragOffset.y = THREE.MathUtils.clamp(dragOffset.y + dragVelocity.y, -0.65, 0.65);
        dragVelocity.multiplyScalar(Math.pow(0.90, delta * 60));

        // Gently recenter camera so scrolling back to Hero always frames the plasma core dead-center
        const recenterSpeed = smoothScroll < 0.14 ? 3.2 : 1.4;
        dragOffset.x = THREE.MathUtils.damp(dragOffset.x, 0, recenterSpeed, delta);
        dragOffset.y = THREE.MathUtils.damp(dragOffset.y, 0, recenterSpeed, delta);
      }

      if (detonationPulseRef.current > 0) {
        detonationPulseRef.current = Math.max(0, detonationPulseRef.current - delta * 1.4);
      }

      // 0. UPDATE CAMERA FIRST so all billboards & lookAt() calls use exact current-frame matrices!
      const camOrbitAngle =
        smoothScroll * Math.PI * 0.72 + currentPointer.x * 0.42 + dragOffset.x;
      const camRadius = 13.5 + Math.sin(smoothScroll * Math.PI) * 8.5 + smoothScroll * 6.8;
      const camElevation =
        Math.sin(smoothScroll * Math.PI * 2.0) * 3.2 +
        currentPointer.y * 3.2 +
        dragOffset.y * 5.2;

      const horizontalOrbitInfluence = 0.45 + smoothScroll * 0.55;
      camera.position.x = Math.sin(camOrbitAngle) * camRadius * horizontalOrbitInfluence;
      camera.position.y = camElevation;
      camera.position.z = Math.cos(camOrbitAngle) * camRadius;
      cameraLookTarget.set(
        currentPointer.x * 1.4 + dragOffset.x * 0.45,
        currentPointer.y * 1.1 - dragOffset.y * 0.35,
        0
      );
      camera.lookAt(cameraLookTarget);
      camera.updateMatrixWorld();

      // 8-Section Phase Choreography
      const preExplosionStress = THREE.MathUtils.clamp(smoothScroll / 0.115, 0, 1);
      const moonFade = 1.0 - THREE.MathUtils.smoothstep(smoothScroll, 0.105, 0.138);
      const rawExpansion = THREE.MathUtils.clamp((smoothScroll - 0.095) / 0.905, 0, 1);
      const shockWaveProgress = THREE.MathUtils.clamp((smoothScroll - 0.085) / 0.115, 0, 1);

      // 1. Update Cinematic 3D Volumetric Quark-Gluon Plasma Core (Section 01):
      //    At rest in Section 01, breathes organically at full cinematic scale.
      //    As detonation begins, implodes inward into an infinite-density pinpoint.
      const currentStress = Math.max(preExplosionStress, detonationPulseRef.current);
      const implosionSqueeze = THREE.MathUtils.smoothstep(smoothScroll, 0.045, 0.118);
      const moonScale =
        (1.0 + Math.sin(elapsed * 1.85) * 0.015) * (1.0 - implosionSqueeze * 0.94);
      const isDesktop = (container?.clientWidth || window.innerWidth) >= 1024;
      const baseOffsetX = 0;
      const baseOffsetY = isDesktop ? 1.12 : 1.62;
      const targetScale = (isDesktop ? 2.48 : 1.28) * Math.max(0.05, moonScale);

      moonGroup.scale.setScalar(targetScale);
      moonGroup.rotation.y =
        elapsed * 0.10 + smoothScroll * 3.2 + currentPointer.x * 0.45 + dragOffset.x * 0.6;
      moonGroup.rotation.x =
        Math.sin(elapsed * 0.28) * 0.07 - currentPointer.y * 0.35 + dragOffset.y * 0.5;

      moonGroup.position.x = baseOffsetX + currentPointer.x * 0.35 * moonFade;
      moonGroup.position.y = baseOffsetY + currentPointer.y * 0.25 * moonFade;
      moonGroup.visible = moonFade > 0.005;
      if (moonGroup.visible) {
        plasmaCore.update(elapsed, delta, currentStress, moonFade, camera);
      }

      // 2. Update Realistic Supernova Shockwave Explosion (Section 02 -> ring carries the expanding universe!)
      const isBlastActive = shockWaveProgress > 0.001 && shockWaveProgress < 0.999;
      coreMesh.visible = isBlastActive && shockWaveProgress < 0.92;
      shockRing.visible = isBlastActive;
      blastShellPoints.visible = isBlastActive;

      // Compute exact aspect-corrected screen radius of the expanding shockwave ring so background stars
      // erupt strictly from the core center and stay INSIDE the ring as it sweeps outward.
      let shockScreenR = shockWaveProgress >= 0.999 ? 10.0 : 0.0;
      let shockCenterNdcX = 0.0;
      let shockCenterNdcY = 0.0;
      const blastY =
        baseOffsetY * (1.0 - THREE.MathUtils.smoothstep(shockWaveProgress, 0.0, 0.45));

      if (isBlastActive) {
        const shockRadius = (isDesktop ? 1.25 : 0.95) + Math.pow(shockWaveProgress, 0.78) * (isDesktop ? 36.0 : 28.0);

        const coreGrow = THREE.MathUtils.smoothstep(shockWaveProgress, 0.0, 0.24);
        const coreScale =
          (isDesktop ? 1.10 : 0.82) +
          coreGrow * (isDesktop ? 2.10 : 1.50) +
          THREE.MathUtils.smoothstep(shockWaveProgress, 0.24, 0.75) * (isDesktop ? 0.35 : 0.25);

        coreMat.uniforms.uTime.value = elapsed;
        coreMat.uniforms.uShockProgress.value = shockWaveProgress;
        coreMesh.position.set(0, blastY, 0);
        coreMesh.scale.setScalar(coreScale);
        coreMesh.lookAt(camera.position);

        shockMat.uniforms.uTime.value = elapsed;
        shockMat.uniforms.uShockProgress.value = shockWaveProgress;
        shockMat.uniforms.uRingScale.value = shockRadius;
        shockMat.uniforms.uScrollActivity.value = scrollActivity;
        shockRing.position.set(0, blastY, 0);
        shockRing.scale.setScalar(shockRadius * 1.38);
        shockRing.lookAt(camera.position);

        blastShellMat.uniforms.uTime.value = elapsed;
        blastShellMat.uniforms.uShockProgress.value = shockWaveProgress;
        blastShellMat.uniforms.uScrollActivity.value = scrollActivity;
        blastShellPoints.position.set(0, blastY, 0);
        blastShellPoints.scale.setScalar(shockRadius);

        // Project blast center into NDC & compute exact ring screen radius
        blastCenterTemp.set(0, blastY, 0);
        const camDist = Math.max(0.5, camera.position.distanceTo(blastCenterTemp));
        const halfFrustumH = camDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        shockScreenR = shockRadius / Math.max(0.1, halfFrustumH);
        blastCenterTemp.project(camera);
        shockCenterNdcX = blastCenterTemp.x;
        shockCenterNdcY = blastCenterTemp.y;
      }

      // Filter Opacity Interpolation
      const f = filterRef.current;
      const targetNeb = f === 'all' || f === 'nebulae' ? 1.0 : 0.08;
      const targetStars = f === 'all' || f === 'stars' ? 1.0 : 0.08;
      const targetDead = f === 'all' || f === 'dead_stars' ? 1.0 : 0.08;

      const lerpRate = Math.min(1, delta * 6.0);
      filterOpacities.nebulae += (targetNeb - filterOpacities.nebulae) * lerpRate;
      filterOpacities.stars += (targetStars - filterOpacities.stars) * lerpRate;
      filterOpacities.dead_stars += (targetDead - filterOpacities.dead_stars) * lerpRate;

      // Keep Section 01 as a pure deep black void (#020204) before explosion; reveal starfield strictly through the shockwave ring
      const postExpEnv = THREE.MathUtils.smoothstep(smoothScroll, 0.085, 0.185);
      activeBgColor.copy(preExpBgColor).lerp(postExpBgColor, postExpEnv);
      sceneFog.color.copy(activeBgColor);
      sceneFog.density = THREE.MathUtils.lerp(0.0055, 0.0052, postExpEnv);

      // 4. Update Billowing Nebulae (Section 04 & Section 05)
      nebulaPoints.visible = rawExpansion > 0.01 && filterOpacities.nebulae > 0.02;
      nebulaMat.uniforms.uTime.value = elapsed;
      nebulaMat.uniforms.uExpansion.value = rawExpansion;
      nebulaMat.uniforms.uFilterOpacity.value = filterOpacities.nebulae;

      nurseryStarPoints.visible = rawExpansion > 0.02 && filterOpacities.nebulae > 0.02;
      nurseryStarMat.uniforms.uTime.value = elapsed;
      nurseryStarMat.uniforms.uExpansion.value = rawExpansion;
      nurseryStarMat.uniforms.uFilterOpacity.value = filterOpacities.nebulae;

      // 5. Update Ignition of First Suns (Section 06) & Spiral Streams & Giants (Section 07)
      starExplosionPoints.visible = rawExpansion > 0.005 && filterOpacities.stars > 0.02;
      if (starExplosionPoints.visible) {
        starExplosionPoints.position.set(0, blastY, 0);
        starExpMat.uniforms.uTime.value = elapsed;
        starExpMat.uniforms.uExpansion.value = rawExpansion;
        starExpMat.uniforms.uFilterOpacity.value = filterOpacities.stars;
        starExpMat.uniforms.uMouse.value.copy(currentPointer);
        starExpMat.uniforms.uHoverActive.value = hoverStrengthCurrent;
        starExpMat.uniforms.uShockCenterNdc.value.set(shockCenterNdcX, shockCenterNdcY);
        starExpMat.uniforms.uShockScreenR.value = shockScreenR;
        starExpMat.uniforms.uAspect.value = camera.aspect;
        starExpMat.uniforms.uShockProgress.value = shockWaveProgress;
      }

      const heroStarEmerge =
        THREE.MathUtils.smoothstep(rawExpansion, 0.05, 0.28) * filterOpacities.stars;
      heroStarsGroup.visible = heroStarEmerge > 0.02;
      if (heroStarsGroup.visible) {
        for (let i = 0; i < heroStarNodes.length; i++) {
          const node = heroStarNodes[i];
          const dist = Math.pow(rawExpansion, node.expPower) * node.speed;
          const angle = rawExpansion * (1.1 + node.orbitSpeed * 12.0) + elapsed * node.orbitSpeed;
          const cs = Math.cos(angle);
          const sn = Math.sin(angle);
          node.mesh.position.set(
            (node.dir.x * cs - node.dir.z * sn) * dist,
            node.dir.y * dist,
            (node.dir.x * sn + node.dir.z * cs) * dist
          );
          node.mesh.scale.setScalar(node.baseScale * heroStarEmerge);
          node.mat.uniforms.uTime.value = elapsed;
          node.mat.uniforms.uOpacity.value = filterOpacities.stars;
          node.flareMat.uniforms.uTime.value = elapsed;
          node.flareMat.uniforms.uOpacity.value = filterOpacities.stars;
          node.flareMesh.lookAt(camera.position);
        }
      }

      // 6. Update Dead Stars, Pulsars & Relativistic Remnants (Section 08)
      deadStarPoints.visible = rawExpansion > 0.02 && filterOpacities.dead_stars > 0.02;
      if (deadStarPoints.visible) {
        deadStarMat.uniforms.uTime.value = elapsed;
        deadStarMat.uniforms.uExpansion.value = rawExpansion;
        deadStarMat.uniforms.uFilterOpacity.value = filterOpacities.dead_stars;
      }

      const pulsarScale =
        THREE.MathUtils.smoothstep(rawExpansion, 0.04, 0.25) * filterOpacities.dead_stars;
      pulsarClusterGroup.visible = pulsarScale > 0.02;
      if (pulsarClusterGroup.visible) {
        pulsarCoreMat.uniforms.uTime.value = elapsed;
        pulsarCoreMat.uniforms.uOpacity.value = filterOpacities.dead_stars;
        pulsarDiskMat.uniforms.uTime.value = elapsed;
        pulsarDiskMat.uniforms.uOpacity.value = filterOpacities.dead_stars;
        pulsarBeamMat.uniforms.uTime.value = elapsed;
        pulsarBeamMat.uniforms.uOpacity.value = filterOpacities.dead_stars;

        for (let i = 0; i < pulsarNodes.length; i++) {
          const node = pulsarNodes[i];
          const dist = Math.pow(rawExpansion, 0.85) * node.speed;
          node.group.position.copy(node.dir).multiplyScalar(dist);
          node.group.scale.setScalar(pulsarScale * 0.42);
          node.group.rotation.x += delta * node.rotSpeed.x;
          node.group.rotation.y += delta * node.rotSpeed.y;
          node.group.rotation.z += delta * node.rotSpeed.z;
        }
      }

      const bhEmerge =
        THREE.MathUtils.smoothstep(rawExpansion, 0.04, 0.24) * filterOpacities.dead_stars;
      blackHoleClusterGroup.visible = bhEmerge > 0.02;
      if (blackHoleClusterGroup.visible) {
        bhHorizonMat.uniforms.uTime.value = elapsed;
        bhHorizonMat.uniforms.uOpacity.value = filterOpacities.dead_stars;
        bhDiskMat.uniforms.uTime.value = elapsed;
        bhDiskMat.uniforms.uOpacity.value = filterOpacities.dead_stars;
        bhLensMat.uniforms.uTime.value = elapsed;
        bhLensMat.uniforms.uOpacity.value = filterOpacities.dead_stars;

        for (let i = 0; i < blackHoleNodes.length; i++) {
          const bh = blackHoleNodes[i];
          const dist = Math.pow(rawExpansion, 0.84) * bh.speed;
          bh.group.position.copy(bh.dir).multiplyScalar(dist);
          bh.group.scale.setScalar(bh.baseScale * bhEmerge);
          // Keep the gravitationally lensed Einstein arch facing the camera
          bh.lensMesh.lookAt(camera.position);
        }
      }

      // 7. Update Background Starfield Stream (erupting radially from the explosion core inside the shockwave frontier!)
      bgStarField.visible = shockWaveProgress > 0.001;
      if (bgStarField.visible) {
        bgStarMat.uniforms.uTime.value = elapsed;
        bgStarMat.uniforms.uScrollWarp.value = smoothScroll;
        bgStarMat.uniforms.uMouse.value.copy(currentPointer);
        bgStarMat.uniforms.uHoverActive.value = hoverStrengthCurrent;
        bgStarMat.uniforms.uShockCenterNdc.value.set(shockCenterNdcX, shockCenterNdcY);
        bgStarMat.uniforms.uShockScreenR.value = shockScreenR;
        bgStarMat.uniforms.uAspect.value = camera.aspect;
        bgStarMat.uniforms.uBlastCenter.value.set(0, blastY, 0);
        bgStarMat.uniforms.uShockProgress.value = shockWaveProgress;

        const ambientRotBlend = THREE.MathUtils.smoothstep(shockWaveProgress, 0.12, 0.72);
        const postBlastRotBlend = THREE.MathUtils.smoothstep(shockWaveProgress, 0.35, 1.0);
        bgStarField.rotation.y =
          elapsed * 0.012 * ambientRotBlend +
          (smoothScroll * 0.55 + currentPointer.x * 0.32 + dragOffset.x * 0.85) *
            postBlastRotBlend;
        bgStarField.rotation.x =
          Math.sin(elapsed * 0.08) * 0.03 * ambientRotBlend +
          (-currentPointer.y * 0.26 + dragOffset.y * 0.75) * postBlastRotBlend;
        bgStarField.position.x = -currentPointer.x * 2.4 * postBlastRotBlend;
        bgStarField.position.y = -currentPointer.y * 1.8 * postBlastRotBlend;
      }

      renderer.render(scene, camera);
      scheduleNextFrame();
    }

    tick();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', handlePointerUp);
      document.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollRef, detonationPulseRef]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
}
