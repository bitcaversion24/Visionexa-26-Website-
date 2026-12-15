import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CameraPreset,
  GalaxyNodeData,
  SimulationConfig,
} from '../types/cosmic';
import {
  CAMERA_PRESETS,
  FEATURED_UNIVERSES,
  FILAMENT_CONNECTIONS,
  GALAXY_NODES,
} from '../three/cosmicData';
import { generateCosmicTextureLibrary } from '../three/proceduralTextures';
import { createGalaxiesSystem, GalaxyInstanceHandle } from '../three/galaxyBuilder';
import { createCosmicFilamentsSystem } from '../three/filamentBuilder';
import { createDeepSpaceStarfield } from '../three/starfieldBuilder';
import { createInteriorUniversesSystem, getUniverseSpaceCameraSetup } from '../three/interiorUniverseBuilder';
import { createWarpTunnelSystem, WarpTunnelParams } from '../three/warpTunnelBuilder';
import {
  detectIOSDevice,
  detectSoftwareWebGL,
  disposeWebGLRenderer,
  isCoarseViewport,
} from '../utils/webglCompat';

export type TravelStage =
  | 'overview'
  | 'diving-universe'
  | 'hyperspace'
  | 'sweeping-interior'
  | 'entering-object'
  | 'portal'
  | 'exiting';

export interface CosmicTelemetry {
  fps: number;
  speedLyPerSec: number;
  distanceLy: number;
  distanceLabel: string;
  traveledLy: number;
  fovDeg: number;
  coords: { x: number; y: number; z: number };
}

interface CosmicWebCanvasProps {
  config: SimulationConfig;
  activeUniverseIndex: number | null;
  travelTrigger: number;
  initialPortalUniverseIndex?: number | null;
  syncedPortalUniverseIndex?: number | null;
  selectedGalaxy: GalaxyNodeData | null;
  hoveredGalaxy: GalaxyNodeData | null;
  activePreset: CameraPreset;
  cameraTransitionTrigger: number;
  onSelectGalaxy: (galaxy: GalaxyNodeData | null) => void;
  onHoverGalaxy: (galaxy: GalaxyNodeData | null) => void;
  onFpsUpdate: (fps: number) => void;
  onTelemetryUpdate?: (telemetry: CosmicTelemetry) => void;
  onTravelStateChange?: (isTraveling: boolean) => void;
  onTravelStageChange?: (stage: TravelStage) => void;
  onPortalProgressChange?: (progress: number) => void;
  onPortalEntered?: (universeIndex: number) => void;
  onOverviewReturned?: () => void;
}

type TravelPhase = 'overview' | 'entering' | 'portal' | 'exiting' | 'switch-pullout';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function smootherstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function evalQuadraticBezier(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const omt = 1 - t;
  out
    .copy(p0)
    .multiplyScalar(omt * omt)
    .addScaledVector(p1, 2 * omt * t)
    .addScaledVector(p2, t * t);
  return out;
}

export const CosmicWebCanvas: React.FC<CosmicWebCanvasProps> = React.memo(({
  config,
  activeUniverseIndex,
  travelTrigger,
  initialPortalUniverseIndex = null,
  syncedPortalUniverseIndex,
  onFpsUpdate,
  onTelemetryUpdate,
  onTravelStateChange,
  onTravelStageChange,
  onPortalProgressChange,
  onPortalEntered,
  onOverviewReturned,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);

  const configRef = useRef<SimulationConfig>(config);
  configRef.current = config;

  const pendingUniverseOnInitRef = useRef<number | null>(null);
  const initialPortalUniverseIndexRef = useRef<number | null>(initialPortalUniverseIndex);

  const callbacksRef = useRef({
    onFpsUpdate,
    onTelemetryUpdate,
    onTravelStateChange,
    onTravelStageChange,
    onPortalProgressChange,
    onPortalEntered,
    onOverviewReturned,
  });
  callbacksRef.current = {
    onFpsUpdate,
    onTelemetryUpdate,
    onTravelStateChange,
    onTravelStageChange,
    onPortalProgressChange,
    onPortalEntered,
    onOverviewReturned,
  };

  const sceneApiRef = useRef<{
    applyPalette: (p: SimulationConfig['palette']) => void;
    travelToUniverse: (universeIndex: number | null) => void;
    syncPortalUniverse: (universeIndex: number) => void;
  } | null>(null);

  useEffect(() => {
    sceneApiRef.current?.applyPalette(config.palette);
  }, [config.palette]);

  useEffect(() => {
    if (travelTrigger === 0) return;
    if (sceneApiRef.current) {
      sceneApiRef.current.travelToUniverse(activeUniverseIndex);
    } else {
      pendingUniverseOnInitRef.current = activeUniverseIndex;
    }
  }, [activeUniverseIndex, travelTrigger]);

  useEffect(() => {
    if (syncedPortalUniverseIndex !== undefined && syncedPortalUniverseIndex !== null) {
      sceneApiRef.current?.syncPortalUniverse(syncedPortalUniverseIndex);
    }
  }, [syncedPortalUniverseIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL & iOS capability detection
    const isSoftwareGl = detectSoftwareWebGL();
    const isIOS = detectIOSDevice();
    const isCoarsePointer = isCoarseViewport;
    const evictInactiveRealms = isSoftwareGl || isIOS;

    let isDisposed = false;
    let initTimerId = 0;
    let initRafId = 0;
    let cleanupScene: (() => void) | null = null;

    const startEngine = () => {
      if (isDisposed || !container) return;

      // 2. Renderer initialization with device-adaptive pixel ratio
      const getAdaptivePixelRatio = () => {
        if (isSoftwareGl) return 1;
        const dpr = window.devicePixelRatio || 1;
        return isIOS ? Math.min(dpr, 1.25) : Math.min(dpr, 1.5);
      };

      const getViewportSize = () => ({
        w: Math.max(1, container.clientWidth || window.innerWidth),
        h: Math.max(1, container.clientHeight || window.innerHeight),
      });

      const initialSize = getViewportSize();
      let lastW = initialSize.w;
      let lastH = initialSize.h;
      let lastDpr = getAdaptivePixelRatio();

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl && !isIOS,
          powerPreference: isIOS ? 'default' : 'high-performance',
          preserveDrawingBuffer: false,
          stencil: false,
          depth: true,
        });
      } catch {
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: false,
            powerPreference: 'default',
            stencil: false,
            depth: true,
          });
        } catch {
          setWebglError(true);
          return;
        }
      }

      // On iOS WebKit, EffectComposer + UnrealBloomPass allocates 13 HalfFloat FBOs
      // and executes 12 full/half-res passes per frame, overflowing Metal GPU tile memory
      // and causing context loss / black flickering. Single-pass rendering with compensated
      // exposure and baked sprite halos preserves the identical visual look reliably on iOS.
      const disableComposer = isSoftwareGl || isIOS;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = disableComposer ? 0.84 : 0.68;
      renderer.setClearColor(0x06040d, 1);
      renderer.setPixelRatio(lastDpr);
      renderer.setSize(lastW, lastH);
      renderer.shadowMap.enabled = false;

      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.cursor = 'grab';
      canvas.style.touchAction = 'none';
      canvas.style.transform = 'translate3d(0, 0, 0)';
      canvas.style.webkitBackfaceVisibility = 'hidden';
      canvas.style.backfaceVisibility = 'hidden';
      container.appendChild(canvas);

      // 3. Scene & Studio RoomEnvironment + Deep Cosmic Violet-Charcoal Fog
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x06040d);
      scene.fog = new THREE.FogExp2(0x06040d, 0.0022);

      let envTarget: THREE.WebGLRenderTarget | null = null;
      if (!isIOS) {
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envTarget.texture;
        scene.environmentIntensity = 0.45;
        pmremGenerator.dispose();
      }

    // 4. Camera & OrbitControls (Aspect-aware framing across mobile portrait, tablet, desktop & ultrawide)
    const initialPreset = CAMERA_PRESETS[0];
    const baseOverviewCamPos = new THREE.Vector3(...initialPreset.position);
    const overviewCamPos = new THREE.Vector3(...initialPreset.position);
    const overviewTarget = new THREE.Vector3(...initialPreset.target);

    const computeResponsiveOverview = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      // Widen FOV & gently ease camera back on narrow portrait/square screens so all 7 galaxy nodes stay framed
      const narrowT = THREE.MathUtils.clamp((1.25 - aspect) / 0.75, 0, 1);
      const fov = THREE.MathUtils.lerp(initialPreset.fov, 66, narrowT);
      const distMult = THREE.MathUtils.lerp(1.0, 1.18, narrowT);
      overviewCamPos
        .copy(baseOverviewCamPos)
        .sub(overviewTarget)
        .multiplyScalar(distMult)
        .add(overviewTarget);
      return fov;
    };

    let responsiveOverviewFov = computeResponsiveOverview(lastW, lastH);

    // Stage 3 & 4: Glide through each universe's deep space (scattered galaxies, stars, nebulae, quasars, asteroids) -> central wormhole at (0, 0, 0)
    const insideApproachStartPos = new THREE.Vector3(34.0, 24.0, 168.0);
    const insideApproachCtrlPos = new THREE.Vector3(16.0, 10.0, 82.0);
    const insideObjectApproachPos = new THREE.Vector3(2.2, 1.4, 22.0);
    const objectDiveCtrlPos = new THREE.Vector3(0.7, 0.4, 9.0);
    const objectCorePos = new THREE.Vector3(0.0, 0.0, 0.35);
    const exitCoreStartPos = new THREE.Vector3(0.0, 0.0, 1.4);
    const exitMidCtrlPos = new THREE.Vector3(10.0, 6.0, 44.0);
    const insideStartPos = new THREE.Vector3(28.0, 18.0, 128.0);
    const spaceOverviewTarget = new THREE.Vector3(-14.0, 4.0, 26.0);
    const insideTarget = new THREE.Vector3(0.0, 0.0, 0.0);

    const camera = new THREE.PerspectiveCamera(
      responsiveOverviewFov,
      lastW / Math.max(1, lastH),
      0.1,
      2000
    );
    camera.position.copy(overviewCamPos);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(overviewTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.038;
    controls.enableZoom = false; // Keep screen in zoomed-out view only (no scroll zoom)
    controls.enablePan = false;
    controls.rotateSpeed = isCoarsePointer() ? 0.68 : 0.52;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.38;
    controls.update();

    let isUserInteracting = false;
    const handleControlStart = () => {
      isUserInteracting = true;
      canvas.style.cursor = 'grabbing';
    };
    const handleControlEnd = () => {
      isUserInteracting = false;
      canvas.style.cursor = 'grab';
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('end', handleControlEnd);

    // 5. HDR Post-Processing Pipeline (Hardware GPUs supporting HalfFloat/Float FBOs)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let outputPass: OutputPass | null = null;
    if (!disableComposer) {
      composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(lastW / 2), Math.floor(lastH / 2)),
        0.24,
        0.38,
        0.74
      );
      composer.addPass(bloomPass);

      outputPass = new OutputPass();
      composer.addPass(outputPass);
    }

    // 6. Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x5eead4, 0x1e1035, isIOS ? 0.85 : 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfef3c7, 0.9);
    keyLight.position.set(22, 28, 38);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc084fc, 0.72);
    rimLight.position.set(-28, -22, -18);
    scene.add(rimLight);

    const coreLight1 = new THREE.PointLight(0xfef08a, 7.5, 65, 1.5);
    coreLight1.position.set(-0.8, 0.6, 5.0);
    scene.add(coreLight1);

    const coreLight2 = new THREE.PointLight(0x5eead4, 6.0, 65, 1.5);
    coreLight2.position.set(-12.5, 11.8, 8.0);
    scene.add(coreLight2);

    const coreLight3 = new THREE.PointLight(0xc084fc, 6.0, 65, 1.5);
    coreLight3.position.set(10.5, -10.2, 8.0);
    scene.add(coreLight3);

    // 7. Generate Procedural Textures & Build 3D Multiverse + 7 Interior Universes
    const textures = generateCosmicTextureLibrary(renderer, isIOS || isSoftwareGl);
    const galaxiesSys = createGalaxiesSystem(GALAXY_NODES, textures, isSoftwareGl);
    const filamentsSys = createCosmicFilamentsSystem(
      GALAXY_NODES,
      FILAMENT_CONNECTIONS,
      textures
    );
    const starfieldSys = createDeepSpaceStarfield(textures);
    const maxAnisotropy = Math.min(
      isIOS || isSoftwareGl ? 2 : 8,
      renderer.capabilities.getMaxAnisotropy()
    );
    const interiorSys = createInteriorUniversesSystem(
      FEATURED_UNIVERSES,
      textures,
      maxAnisotropy,
      evictInactiveRealms
    );
    interiorSys.setPixelRatio(lastDpr);
    const warpTunnelSys = createWarpTunnelSystem(textures);

    const multiverseGroup = new THREE.Group();
    multiverseGroup.add(starfieldSys.container);
    multiverseGroup.add(filamentsSys.container);
    multiverseGroup.add(galaxiesSys.container);

    scene.add(multiverseGroup);
    scene.add(interiorSys.container);
    scene.add(warpTunnelSys.container);

    // Map nodeId -> GalaxyInstanceHandle for exact live 3D world-space camera targeting
    const handleByNodeId = new Map<string, GalaxyInstanceHandle>();
    galaxiesSys.handles.forEach((h) => handleByNodeId.set(h.data.id, h));

    // 8. Cinematic 4-Stage Travel State Machine:
    // Cosmic Web -> Hyperspace -> Interior Universe -> Plunge Inside Hero Universe Object -> Mascot Portal
    let travelPhase: TravelPhase = 'overview';
    let lastReportedStage: TravelStage = 'overview';
    let travelElapsed = 0;
    let currentUniverseIdx: number | null = null;
    let targetUniverseIdx: number | null = null;
    let pendingUniverseIdx: number | null = null;
    let hasSwitchedInterior = false;
    let hasEnteredHyperspace = false;
    let exitingFromPortal = false;
    let isLoopPaused = false;
    let warpTravelOffset = 0;
    let currentWarpSpeed = 0;
    let currentBankRoll = 0;
    let curveSideSign = 1;

    const worldUp = new THREE.Vector3(0, 1, 0);
    const flightStartPos = new THREE.Vector3();
    const flightStartTarget = new THREE.Vector3();
    const liveNodeWorldPos = new THREE.Vector3();
    const approachDir = new THREE.Vector3();
    const bezierLateral = new THREE.Vector3();
    const bezierControlPos = new THREE.Vector3();
    const diveEndPos = new THREE.Vector3();
    const exitStartPos = new THREE.Vector3();
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();

    const cosmicBgColor = new THREE.Color(0x06040d);
    const hyperspaceBgColor = new THREE.Color(0x010103);
    const interiorSpaceBgColor = new THREE.Color(0x010103);
    const activeBgColor = new THREE.Color(0x06040d);
    const sceneBgColor = scene.background as THREE.Color;
    const sceneFog = scene.fog as THREE.FogExp2;

    const warpParams: WarpTunnelParams = {
      opacity: 0,
      streakLength: 18,
      dustOpacity: 0,
      galaxyOpacity: 0,
      travelOffset: 0,
      accentHex: '#ffffff',
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let frameCounter = 0;
    let fpsAccumTime = 0;
    let latestFps = 60;
    let telemetryAccumTime = 0;
    let hasEmittedInitialTelemetry = false;
    let totalTraveledLy = 0;
    let smoothedSpeedLy = 0;
    const prevCamPos = new THREE.Vector3().copy(overviewCamPos);
    const resizeDirScratch = new THREE.Vector3();
    let lastTelemetryKey = '';

    function reportStage(stage: TravelStage) {
      if (lastReportedStage !== stage) {
        lastReportedStage = stage;
        callbacksRef.current.onTravelStageChange?.(stage);
      }
    }

    function resetWarpParams() {
      warpParams.opacity = 0;
      warpParams.streakLength = 18;
      warpParams.dustOpacity = 0;
      warpParams.galaxyOpacity = 0;
    }

    function resumeLoopIfPaused() {
      if (!isLoopPaused) return;
      isLoopPaused = false;
      clock.getDelta(); // flush stale elapsed time while paused
      frameId = requestAnimationFrame(tick);
    }

    function beginEnterUniverse(idx: number) {
      resumeLoopIfPaused();
      targetUniverseIdx = idx;
      pendingUniverseIdx = null;
      travelPhase = 'entering';
      travelElapsed = 0;
      hasSwitchedInterior = false;
      hasEnteredHyperspace = false;
      exitingFromPortal = false;
      curveSideSign = idx % 2 === 0 ? 1 : -1;

      multiverseGroup.visible = true;
      interiorSys.showUniverse(null);
      flightStartPos.copy(camera.position);
      flightStartTarget.copy(controls.target);

      controls.enabled = false;
      controls.autoRotate = false;
      callbacksRef.current.onPortalProgressChange?.(0);
      reportStage('diving-universe');
      callbacksRef.current.onTravelStateChange?.(true);
    }

    function travelToUniverse(idx: number | null) {
      // Case 1: Return to zoomed-out Multiverse Nexus overview
      if (idx === null) {
        if (travelPhase === 'overview') return;
        resumeLoopIfPaused();
        pendingUniverseIdx = null;

        if (travelPhase === 'entering' && !hasEnteredHyperspace) {
          // Still outside in multiverse — smoothly curve back to overview
          travelPhase = 'exiting';
          travelElapsed = 1.05;
          hasSwitchedInterior = true;
          exitingFromPortal = false;
          multiverseGroup.visible = true;
          interiorSys.showUniverse(null);
          exitStartPos.copy(camera.position);
          flightStartTarget.copy(controls.target);
          controls.enabled = false;
          controls.autoRotate = false;
          callbacksRef.current.onPortalProgressChange?.(0);
          reportStage('exiting');
          callbacksRef.current.onTravelStateChange?.(true);
          return;
        }

        const exitNodeIdx = currentUniverseIdx ?? targetUniverseIdx ?? 0;
        const wasInPortal = travelPhase === 'portal';
        exitingFromPortal = wasInPortal;
        travelPhase = 'exiting';
        travelElapsed = 0;
        hasSwitchedInterior = false;

        if (wasInPortal) {
          multiverseGroup.visible = false;
          interiorSys.showUniverse(exitNodeIdx, 1.0);
          camera.position.copy(exitCoreStartPos);
          controls.target.copy(insideTarget);
          camera.fov = 90;
          camera.updateProjectionMatrix();
          flightStartPos.copy(exitCoreStartPos);
          flightStartTarget.copy(insideTarget);
          callbacksRef.current.onPortalProgressChange?.(1);
        } else {
          flightStartPos.copy(camera.position);
          flightStartTarget.copy(controls.target);
          callbacksRef.current.onPortalProgressChange?.(0);
        }

        controls.enabled = false;
        controls.autoRotate = false;
        reportStage('exiting');
        callbacksRef.current.onTravelStateChange?.(true);
        return;
      }

      // Case 2: Already inside this exact universe portal or actively entering it
      if (travelPhase === 'portal' && currentUniverseIdx === idx) return;
      if (travelPhase === 'entering' && targetUniverseIdx === idx) return;

      // Case 3: Inside another universe portal or deep inside another universe — pull out smoothly, then dive into new universe
      if (travelPhase === 'portal' || (travelPhase === 'entering' && hasEnteredHyperspace)) {
        resumeLoopIfPaused();
        pendingUniverseIdx = idx;
        travelPhase = 'switch-pullout';
        travelElapsed = 0;
        hasSwitchedInterior = false;
        if (travelPhase === 'switch-pullout' && currentUniverseIdx !== null) {
          interiorSys.showUniverse(currentUniverseIdx, 1.0);
        }
        flightStartPos.copy(camera.position);
        flightStartTarget.copy(controls.target);
        controls.enabled = false;
        controls.autoRotate = false;
        callbacksRef.current.onPortalProgressChange?.(0);
        reportStage('hyperspace');
        callbacksRef.current.onTravelStateChange?.(true);
        return;
      }

      // Case 4: In overview or exiting — dive straight toward the chosen neuron universe
      beginEnterUniverse(idx);
    }

    sceneApiRef.current = {
      applyPalette: (p) => {
        galaxiesSys.applyPalette(p);
        filamentsSys.applyPalette(p);
      },
      travelToUniverse,
      syncPortalUniverse: (idx) => {
        currentUniverseIdx = idx;
        targetUniverseIdx = idx;
      },
    };

    if (!isSoftwareGl && !isIOS && initialPortalUniverseIndexRef.current === null) {
      renderer.compile(scene, camera);
    }

    // 9. Responsive Resize, Orientation & WebGL Context Recovery
    const renderImmediate = () => {
      if (isDisposed || isTabHidden || travelPhase === 'portal') return;
      if (disableComposer || !composer) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }
    };

    const handleResize = (force = false) => {
      if (!container || isDisposed) return;
      const { w, h } = getViewportSize();
      const nextDpr = getAdaptivePixelRatio();
      if (!force) {
        const dw = Math.abs(w - lastW);
        const dh = Math.abs(h - lastH);
        if (isIOS ? dw < 2 && dh < 2 && nextDpr === lastDpr : dw === 0 && dh === 0 && nextDpr === lastDpr) {
          return;
        }
      }

      lastW = w;
      lastH = h;
      lastDpr = nextDpr;
      responsiveOverviewFov = computeResponsiveOverview(w, h);
      camera.aspect = w / h;
      if (travelPhase === 'overview') {
        camera.fov = responsiveOverviewFov;
        // Preserve current orbit orientation while adjusting radial distance to fit the new aspect ratio
        resizeDirScratch.copy(camera.position).sub(overviewTarget);
        const desiredDist = overviewCamPos.distanceTo(overviewTarget);
        if (resizeDirScratch.lengthSq() > 0.001) {
          resizeDirScratch.normalize().multiplyScalar(desiredDist);
          camera.position.copy(overviewTarget).add(resizeDirScratch);
        }
      }
      camera.updateProjectionMatrix();
      controls.rotateSpeed = isCoarsePointer() ? 0.68 : 0.52;
      renderer.setPixelRatio(nextDpr);
      interiorSys.setPixelRatio(nextDpr);
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.floor(w / 2), Math.floor(h / 2));
      }
      renderImmediate();
    };
    const onResizeEvent = () => handleResize(false);
    window.addEventListener('resize', onResizeEvent);
    window.addEventListener('orientationchange', onResizeEvent);
    window.visualViewport?.addEventListener('resize', onResizeEvent);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResizeEvent) : null;
    resizeObserver?.observe(container);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const handleContextRestored = () => {
      handleResize(true);
      if (!isLoopPaused) {
        clock.getDelta();
        frameId = requestAnimationFrame(tick);
      }
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    let isTabHidden = typeof document !== 'undefined' && document.hidden;

    const handleVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      } else if (!isDisposed && !isLoopPaused) {
        clock.getDelta();
        frameId = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const handlePageShow = (ev: PageTransitionEvent) => {
      if (!isDisposed && ev.persisted) {
        handleResize(true);
        if (!isLoopPaused && !isTabHidden) {
          clock.getDelta();
          cancelAnimationFrame(frameId);
          frameId = requestAnimationFrame(tick);
        }
      }
    };
    window.addEventListener('pageshow', handlePageShow);

    function afterDraw(cb: () => void) {
      if (isDisposed || isTabHidden) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || gl.isContextLost() || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed || isTabHidden || gl.isContextLost()) {
          if (sync) {
            try {
              gl.deleteSync(sync);
            } catch {
              // ignore lost context
            }
          }
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function getLiveNodePosition(universeIndex: number | null, out: THREE.Vector3): THREE.Vector3 {
      const dest = universeIndex !== null ? FEATURED_UNIVERSES[universeIndex] : FEATURED_UNIVERSES[0];
      const handle = handleByNodeId.get(dest.nodeId);
      if (handle) {
        handle.rootGroup.updateWorldMatrix(true, false);
        handle.rootGroup.getWorldPosition(out);
      } else {
        out.set(0, 0, 0);
      }
      return out;
    }

    function tick() {
      if (isDisposed || isTabHidden || renderer.getContext().isContextLost()) {
        return;
      }
      // Pause Cosmic Web WebGL rendering while user is inside the interactive Mascot Portal
      if (travelPhase === 'portal') {
        isLoopPaused = true;
        return;
      }

      const rawDelta = clock.getDelta();
      const delta = Math.min(rawDelta, 0.1);
      const elapsedTime = clock.getElapsedTime();
      const cfg = configRef.current;

      frameCounter++;
      fpsAccumTime += rawDelta;
      if (fpsAccumTime >= 0.45) {
        latestFps = isSoftwareGl
          ? 60
          : Math.min(120, Math.max(1, Math.round(frameCounter / fpsAccumTime)));
        callbacksRef.current.onFpsUpdate(latestFps);
        frameCounter = 0;
        fpsAccumTime = 0;
      }

      // Smoothly damp renderer exposure, bloom, & overview vs realistic Solar System lighting
      const isInteriorLit =
        (travelPhase === 'entering' && hasSwitchedInterior) ||
        (travelPhase === 'exiting' && !hasSwitchedInterior);
      const exposureComp = disableComposer ? 1.18 : 1.0;
      let targetExposure = (isInteriorLit ? 1.02 : 0.52 + cfg.bloomIntensity * 0.24) * exposureComp;
      let targetBloom = isInteriorLit ? 0.22 : 0.24 * cfg.bloomIntensity;

      // In deep-space astrophotography mode, keep ambient minimal so dark dust lanes & black void maintain rich photographic contrast
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        isInteriorLit ? 0.14 : isIOS ? 0.85 : 0.65,
        4.0,
        delta
      );
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, isInteriorLit ? 0.0 : 0.9, 4.0, delta);
      rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, isInteriorLit ? 0.0 : 0.72, 4.0, delta);
      coreLight1.intensity = THREE.MathUtils.damp(coreLight1.intensity, isInteriorLit ? 0.0 : 7.5, 4.0, delta);
      coreLight2.intensity = THREE.MathUtils.damp(coreLight2.intensity, isInteriorLit ? 0.0 : 6.0, 4.0, delta);
      coreLight3.intensity = THREE.MathUtils.damp(coreLight3.intensity, isInteriorLit ? 0.0 : 6.0, 4.0, delta);
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        isInteriorLit ? 0.24 : 0.45,
        4.0,
        delta
      );

      // Update Multiverse layers when visible
      if (multiverseGroup.visible) {
        for (let i = 0; i < galaxiesSys.handles.length; i++) {
          const h = galaxiesSys.handles[i];
          const spinRate = (0.14 + (i % 4) * 0.035) * cfg.galaxyRotationSpeed;

          h.primaryDisc.rotation.y += delta * spinRate;
          h.dustDisc.rotation.y += delta * spinRate;
          h.volumetricStarCloud.rotation.y += delta * spinRate * 0.92;
          h.secondaryArmDisc.rotation.y -= delta * spinRate * 0.55;
          h.satelliteKnots.rotation.y += delta * spinRate * 0.85;

          const pulse = 1.0 + Math.sin(elapsedTime * 2.0 + i) * 0.04;
          const baseFlare = i === 0 ? 4.2 : h.data.hasDiffractionSpikes ? 1.15 : 0.68;
          const flareSize = baseFlare * pulse * (0.72 + cfg.bloomIntensity * 0.25);
          h.flareSprite.scale.set(flareSize, flareSize, 1);
        }

        filamentsSys.update(elapsedTime, cfg.filamentFlowSpeed, cfg.filamentOpacity);
        starfieldSys.update(cfg.starfieldDensity);

        // Slow, continuous 3D cosmic rotation only when in overview
        if (travelPhase === 'overview') {
          const slowRotZ = delta * 0.025;
          const slowRotX = Math.sin(elapsedTime * 0.12) * delta * 0.012;
          galaxiesSys.container.rotation.z += slowRotZ;
          galaxiesSys.container.rotation.x += slowRotX;
          filamentsSys.container.rotation.z += slowRotZ;
          filamentsSys.container.rotation.x += slowRotX;
          starfieldSys.container.rotation.z += slowRotZ * 0.65;
          starfieldSys.container.rotation.x += slowRotX * 0.65;
        }
      }

      // Update Interior Universe when visible
      if (interiorSys.container.visible) {
        interiorSys.update(elapsedTime, delta);
      }

      // Execute Continuous 4-Stage Camera Travel Choreography
      let targetBgDarkness = 0;
      let targetFogDensity = 0.0022;
      let targetFov = camera.fov;
      let targetBankRoll = 0;
      let targetWarpSpeed = 0;

      if (travelPhase === 'entering' && targetUniverseIdx !== null) {
        const dest = FEATURED_UNIVERSES[targetUniverseIdx];
        const stage1End = 1.18; // Curved banking dive into the selected universe neuron node
        const stage2End = 2.05; // Fast pure-black white star-streak hyperspace launch
        const stage3End = 4.75; // Glide organically through deep space past galaxies, star clusters & nebulae toward wormhole
        const totalDuration = 6.05; // Continuous plunge straight INSIDE the wormhole -> Mascot Portal
        travelElapsed += delta;

        warpParams.accentHex = dest.accentHex;

        if (travelElapsed < stage1End) {
          // Stage 1: Curved Quadratic Bezier sweep toward neuron universe node
          reportStage('diving-universe');
          const u = Math.min(1, travelElapsed / stage1End);
          const moveEase = smootherstep(Math.pow(u, 1.18));
          const aimEase = smootherstep(Math.min(1, u * 1.25));

          getLiveNodePosition(targetUniverseIdx, liveNodeWorldPos);
          approachDir.subVectors(flightStartPos, liveNodeWorldPos);
          const dist = Math.max(1.0, approachDir.length());
          approachDir.divideScalar(dist);
          diveEndPos.copy(liveNodeWorldPos).addScaledVector(approachDir, 0.2);

          bezierLateral.crossVectors(approachDir, worldUp);
          if (bezierLateral.lengthSq() < 0.001) bezierLateral.set(1, 0, 0);
          bezierLateral.normalize();

          bezierControlPos
            .addVectors(flightStartPos, diveEndPos)
            .multiplyScalar(0.5)
            .addScaledVector(bezierLateral, curveSideSign * Math.min(14.0, dist * 0.24))
            .addScaledVector(worldUp, Math.min(6.0, dist * 0.1));

          evalQuadraticBezier(flightStartPos, bezierControlPos, diveEndPos, moveEase, desiredCamPos);
          desiredTarget.lerpVectors(flightStartTarget, liveNodeWorldPos, aimEase);

          camera.position.lerp(desiredCamPos, 1 - Math.exp(-9.5 * delta));
          controls.target.lerp(desiredTarget, 1 - Math.exp(-10.5 * delta));
          camera.lookAt(controls.target);

          targetBankRoll = Math.sin(u * Math.PI) * 0.11 * curveSideSign;
          targetFov = THREE.MathUtils.lerp(initialPreset.fov, 82, smootherstep(Math.pow(u, 1.5)));

          if (u > 0.50) {
            const ramp = smootherstep((u - 0.50) / 0.50);
            targetWarpSpeed = THREE.MathUtils.lerp(24, 245, ramp);
            warpParams.opacity = ramp * 0.94;
            warpParams.streakLength = THREE.MathUtils.lerp(0.5, 14.5, ramp);
            warpParams.dustOpacity = 0;
            warpParams.galaxyOpacity = 0;
            targetBgDarkness = ramp;
            targetFogDensity = THREE.MathUtils.lerp(0.0022, 0.0025, ramp);
          } else {
            resetWarpParams();
            targetWarpSpeed = 0;
            targetFogDensity = 0.0022;
          }
        } else if (travelElapsed < stage2End) {
          // Stage 2: Fast, crisp white star-streak hyperspace launch on pitch-black space
          reportStage('hyperspace');
          if (!hasEnteredHyperspace) {
            hasEnteredHyperspace = true;
            multiverseGroup.visible = false;
            interiorSys.showUniverse(null);
          }

          const u2 = Math.min(1, (travelElapsed - stage1End) / (stage2End - stage1End));
          const smoothU2 = smootherstep(u2);

          camera.lookAt(controls.target);
          targetBankRoll = Math.sin(u2 * Math.PI * 1.25) * 0.03 * curveSideSign;
          targetWarpSpeed = THREE.MathUtils.lerp(245, 195, smoothU2);
          targetFov = THREE.MathUtils.lerp(78, 69, smoothU2);

          warpParams.opacity = THREE.MathUtils.lerp(0.94, 0.88, smoothU2);
          warpParams.streakLength = THREE.MathUtils.lerp(14.5, 11.2, smoothU2);
          warpParams.dustOpacity = 0;
          warpParams.galaxyOpacity = 0;
          targetBgDarkness = 1.0;
          targetFogDensity = 0.002;
        } else if (travelElapsed < stage3End) {
          // Stage 3: Glide organically through deep space past scattered galaxies, star clusters, nebulae, quasars & asteroids
          reportStage('sweeping-interior');
          const u3 = Math.min(1, (travelElapsed - stage2End) / (stage3End - stage2End));
          const smoothU3 = smootherstep(u3);
          const glideEase = easeOutCubic(u3);

          if (!hasSwitchedInterior) {
            hasSwitchedInterior = true;
            currentUniverseIdx = targetUniverseIdx;
            const spaceCam = getUniverseSpaceCameraSetup(dest.heroType);
            insideApproachStartPos.set(...spaceCam.entryStart);
            insideApproachCtrlPos.set(...spaceCam.midCtrl);
            insideObjectApproachPos.set(...spaceCam.approachPos);
            objectDiveCtrlPos.set(
              spaceCam.approachPos[0] * 0.35,
              spaceCam.approachPos[1] * 0.35,
              9.0
            );
            spaceOverviewTarget.set(...spaceCam.initialLookTarget);
            interiorSys.showUniverse(targetUniverseIdx, 0.0);
            camera.position.copy(insideApproachStartPos);
            controls.target.copy(spaceOverviewTarget);
          }

          evalQuadraticBezier(
            insideApproachStartPos,
            insideApproachCtrlPos,
            insideObjectApproachPos,
            glideEase,
            desiredCamPos
          );
          // Smoothly pan from the scattered galaxies & nebulae field toward the central deep-space wormhole
          desiredTarget.lerpVectors(
            spaceOverviewTarget,
            insideTarget,
            smootherstep(Math.min(1, u3 * 1.15))
          );

          camera.position.lerp(desiredCamPos, 1 - Math.exp(-7.2 * delta));
          controls.target.lerp(desiredTarget, 1 - Math.exp(-8.5 * delta));
          camera.lookAt(controls.target);

          targetBankRoll = (1.0 - smoothU3) * Math.sin(u3 * Math.PI) * -0.055 * curveSideSign;
          targetFov = THREE.MathUtils.lerp(68, 58, smoothU3);

          const revealProg = smootherstep(Math.min(1, u3 * 1.75));
          interiorSys.setReveal(revealProg);

          // Fade fast white star streaks cleanly out as target universe galaxies & stars emerge
          if (u3 < 0.24) {
            const wFade = 1.0 - smootherstep(u3 / 0.24);
            targetWarpSpeed = 195 * wFade;
            warpParams.streakLength = 11.2 * wFade;
            warpParams.dustOpacity = 0;
            warpParams.galaxyOpacity = 0;
            warpParams.opacity = 0.88 * wFade;
          } else {
            resetWarpParams();
            targetWarpSpeed = 0;
          }

          targetBgDarkness = 1.0;
          targetFogDensity = THREE.MathUtils.lerp(0.002, 0.0, smootherstep(Math.min(1, u3 * 1.8)));
        } else {
          // Stage 4: Glide cleanly through deep space straight INTO the gravitational-lensed Wormhole Singularity!
          reportStage('entering-object');
          const u4 = Math.min(1, (travelElapsed - stage3End) / (totalDuration - stage3End));
          const plungeEase = Math.pow(u4, 1.65);

          evalQuadraticBezier(
            insideObjectApproachPos,
            objectDiveCtrlPos,
            objectCorePos,
            plungeEase,
            desiredCamPos
          );
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-10.5 * delta));
          controls.target.lerp(insideTarget, 1 - Math.exp(-12.0 * delta));
          camera.lookAt(controls.target);

          targetBankRoll = Math.sin(u4 * Math.PI) * 0.09 * curveSideSign;
          targetFov = THREE.MathUtils.lerp(58, 92, smootherstep(Math.pow(u4, 1.35)));

          interiorSys.setReveal(1.0);

          // Keep warp streaks OFF while gliding past galaxies & stars; subtle breach glow only inside the wormhole throat
          if (u4 > 0.80) {
            const breachRamp = smootherstep((u4 - 0.80) / 0.20);
            targetWarpSpeed = THREE.MathUtils.lerp(28, 210, breachRamp);
            warpParams.opacity = breachRamp * 0.68;
            warpParams.streakLength = THREE.MathUtils.lerp(1.4, 13.0, breachRamp);
            warpParams.dustOpacity = 0;
            warpParams.galaxyOpacity = 0;
            targetExposure = THREE.MathUtils.lerp(1.02, 1.34, breachRamp);
            targetBloom = THREE.MathUtils.lerp(0.22, 0.42, breachRamp);
            targetBgDarkness = 1.0;
          } else {
            resetWarpParams();
            targetWarpSpeed = 0;
            targetExposure = 1.02;
            targetBloom = 0.22;
            targetBgDarkness = 1.0;
          }

          targetFogDensity = u4 > 0.78
            ? THREE.MathUtils.lerp(0.0, 0.014, smootherstep((u4 - 0.78) / 0.22))
            : 0.0;

          // Smoothly open the Mascot Portal right as the camera breaches the architectural Portal event horizon
          const portalProg = u4 > 0.70 ? smootherstep((u4 - 0.70) / 0.30) : 0;
          callbacksRef.current.onPortalProgressChange?.(portalProg);

          if (travelElapsed >= totalDuration) {
            const arrivedIdx = targetUniverseIdx;
            travelPhase = 'portal';
            currentUniverseIdx = arrivedIdx;
            resetWarpParams();
            currentWarpSpeed = 0;
            currentBankRoll = 0;
            targetBankRoll = 0;
            callbacksRef.current.onPortalProgressChange?.(1);
            reportStage('portal');
            callbacksRef.current.onPortalEntered?.(arrivedIdx);
            callbacksRef.current.onTravelStateChange?.(false);
          }
        }
      } else if (travelPhase === 'switch-pullout' && pendingUniverseIdx !== null) {
        const pullDuration = 0.8;
        travelElapsed += delta;
        const u = Math.min(1, travelElapsed / pullDuration);
        const dest = FEATURED_UNIVERSES[pendingUniverseIdx];
        warpParams.accentHex = dest.accentHex;

        if (u < 0.58) {
          const p = smootherstep(u / 0.58);
          desiredCamPos.lerpVectors(flightStartPos, insideStartPos, p);
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-8.5 * delta));
          camera.lookAt(insideTarget);
          interiorSys.setReveal(1.0 - p);

          targetFov = THREE.MathUtils.lerp(56, 70, p);
          targetWarpSpeed = THREE.MathUtils.lerp(-24, -210, p);
          targetBankRoll = Math.sin(p * Math.PI) * 0.05;
          warpParams.opacity = p * 0.88;
          warpParams.streakLength = THREE.MathUtils.lerp(0.6, 13.5, p);
          warpParams.dustOpacity = 0;
          warpParams.galaxyOpacity = 0;
          targetBgDarkness = p;
          targetFogDensity = THREE.MathUtils.lerp(0.0, 0.002, p);
        } else {
          if (!hasSwitchedInterior) {
            hasSwitchedInterior = true;
            multiverseGroup.visible = true;
            interiorSys.showUniverse(null);
            camera.position.copy(overviewCamPos);
            getLiveNodePosition(currentUniverseIdx, controls.target);
          }
          camera.lookAt(controls.target);
          const fadeOut = 1.0 - smootherstep((u - 0.58) / 0.42);
          targetFov = THREE.MathUtils.lerp(initialPreset.fov, 70, fadeOut);
          targetWarpSpeed = -185 * fadeOut;
          targetBankRoll = 0;
          warpParams.opacity = fadeOut * 0.88;
          warpParams.streakLength = THREE.MathUtils.lerp(0.8, 13.5, fadeOut);
          warpParams.dustOpacity = 0;
          warpParams.galaxyOpacity = 0;
          targetBgDarkness = fadeOut;
          targetFogDensity = THREE.MathUtils.lerp(0.0022, 0.002, fadeOut);
        }

        if (u >= 1) {
          resetWarpParams();
          currentWarpSpeed = 0;
          beginEnterUniverse(pendingUniverseIdx);
        }
      } else if (travelPhase === 'exiting') {
        const pullInnerDuration = 1.05; // Pull out of Universe Object core -> back through interior universe
        const glideOuterDuration = 1.15; // Emerge out of universe node -> Cosmic Web Nexus overview
        const totalExit = pullInnerDuration + glideOuterDuration;
        const exitNodeIdx = currentUniverseIdx ?? targetUniverseIdx;
        const prevDest =
          exitNodeIdx !== null ? FEATURED_UNIVERSES[exitNodeIdx] : FEATURED_UNIVERSES[0];

        const exitSpaceCam = getUniverseSpaceCameraSetup(prevDest.heroType);
        insideStartPos.set(
          exitSpaceCam.entryStart[0] * 0.78,
          exitSpaceCam.entryStart[1] * 0.78,
          exitSpaceCam.entryStart[2] * 0.78
        );
        exitMidCtrlPos.set(
          exitSpaceCam.midCtrl[0] * 0.55,
          exitSpaceCam.midCtrl[1] * 0.55,
          44.0
        );
        spaceOverviewTarget.set(...exitSpaceCam.initialLookTarget);

        travelElapsed += delta;
        warpParams.accentHex = prevDest.accentHex;

        if (travelElapsed < pullInnerDuration) {
          const u = Math.min(1, travelElapsed / pullInnerDuration);
          const p = smootherstep(u);

          if (exitingFromPortal) {
            // Smoothly dissolve mascot portal back into deep space & pull back past galaxies and stars
            const portalFade = u < 0.4 ? 1.0 - smootherstep(u / 0.4) : 0;
            callbacksRef.current.onPortalProgressChange?.(portalFade);
            evalQuadraticBezier(exitCoreStartPos, exitMidCtrlPos, insideStartPos, p, desiredCamPos);
          } else {
            desiredCamPos.lerpVectors(flightStartPos, insideStartPos, p);
          }

          desiredTarget.lerpVectors(insideTarget, spaceOverviewTarget, smootherstep(p));
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-8.5 * delta));
          camera.lookAt(desiredTarget);
          interiorSys.setReveal(u < 0.45 ? 1.0 : 1.0 - smootherstep((u - 0.45) / 0.55));

          targetFov = exitingFromPortal
            ? THREE.MathUtils.lerp(86, 68, p)
            : THREE.MathUtils.lerp(56, 68, p);
          targetWarpSpeed = u > 0.55 ? THREE.MathUtils.lerp(-24, -210, (u - 0.55) / 0.45) : 0;
          targetBankRoll = Math.sin(p * Math.PI) * -0.05;
          warpParams.opacity = u > 0.55 ? smootherstep((u - 0.55) / 0.45) * 0.88 : 0;
          warpParams.streakLength = u > 0.55 ? THREE.MathUtils.lerp(0.8, 13.5, (u - 0.55) / 0.45) : 0;
          warpParams.dustOpacity = 0;
          warpParams.galaxyOpacity = 0;
          targetBgDarkness = 1.0;
          targetFogDensity = THREE.MathUtils.lerp(0.0, 0.002, Math.max(0, (u - 0.52) / 0.48));
        } else {
          callbacksRef.current.onPortalProgressChange?.(0);
          if (!hasSwitchedInterior) {
            hasSwitchedInterior = true;
            multiverseGroup.visible = true;
            interiorSys.showUniverse(null);
            getLiveNodePosition(exitNodeIdx, liveNodeWorldPos);
            approachDir.subVectors(overviewCamPos, liveNodeWorldPos).normalize();
            exitStartPos.copy(liveNodeWorldPos).addScaledVector(approachDir, 3.6);
            flightStartTarget.copy(liveNodeWorldPos);
            camera.position.copy(exitStartPos);
          }

          const u2 = Math.min(1, (travelElapsed - pullInnerDuration) / glideOuterDuration);
          const ease = smootherstep(u2);

          bezierLateral.crossVectors(approachDir, worldUp);
          if (bezierLateral.lengthSq() < 0.001) bezierLateral.set(1, 0, 0);
          bezierLateral.normalize();
          bezierControlPos
            .addVectors(exitStartPos, overviewCamPos)
            .multiplyScalar(0.5)
            .addScaledVector(bezierLateral, 9.5)
            .addScaledVector(worldUp, 4.5);

          evalQuadraticBezier(exitStartPos, bezierControlPos, overviewCamPos, ease, desiredCamPos);
          desiredTarget.lerpVectors(flightStartTarget, overviewTarget, ease);

          camera.position.lerp(desiredCamPos, 1 - Math.exp(-8.5 * delta));
          controls.target.lerp(desiredTarget, 1 - Math.exp(-8.5 * delta));
          camera.lookAt(controls.target);

          targetBankRoll = Math.sin(u2 * Math.PI) * -0.055;
          targetFov = THREE.MathUtils.lerp(68, initialPreset.fov, ease);

          if (u2 < 0.48) {
            const fade = 1.0 - smootherstep(u2 / 0.48);
            targetWarpSpeed = -185 * fade;
            warpParams.opacity = fade * 0.88;
            warpParams.streakLength = THREE.MathUtils.lerp(0.5, 13.5, fade);
            warpParams.dustOpacity = 0;
            warpParams.galaxyOpacity = 0;
            targetBgDarkness = fade;
            targetFogDensity = THREE.MathUtils.lerp(0.0022, 0.002, fade);
          } else {
            resetWarpParams();
            targetWarpSpeed = 0;
            targetBgDarkness = 0;
            targetFogDensity = 0.0022;
          }

          if (travelElapsed >= totalExit) {
            travelPhase = 'overview';
            currentUniverseIdx = null;
            targetUniverseIdx = null;
            exitingFromPortal = false;
            resetWarpParams();
            currentWarpSpeed = 0;
            currentBankRoll = 0;
            targetBankRoll = 0;
            camera.position.copy(overviewCamPos);
            controls.target.copy(overviewTarget);
            camera.fov = responsiveOverviewFov;
            camera.updateProjectionMatrix();
            controls.enabled = true;
            controls.autoRotate = true;
            controls.autoRotateSpeed = 0.38;
            controls.update();
            reportStage('overview');
            callbacksRef.current.onOverviewReturned?.();
            callbacksRef.current.onTravelStateChange?.(false);
          }
        }
      } else {
        // Free weightless orbit in 'overview' (scroll zoom disabled)
        resetWarpParams();
        targetWarpSpeed = 0;
        targetBankRoll = 0;
        targetBgDarkness = 0;
        targetFogDensity = 0.0022;
        targetFov = responsiveOverviewFov;
        controls.autoRotate = !isUserInteracting;
        controls.update();
      }

      // Smooth exponential damping on exposure, bloom, FOV, banking roll, warp velocity, background & fog
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetExposure,
        5.0,
        delta
      );
      if (bloomPass) {
        bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, targetBloom, 5.0, delta);
      }

      const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 7.5, delta);
      if (Math.abs(nextFov - camera.fov) > 0.001) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      currentBankRoll = THREE.MathUtils.damp(currentBankRoll, targetBankRoll, 5.5, delta);
      if (Math.abs(currentBankRoll) > 0.0004 && travelPhase !== 'overview') {
        camera.rotateZ(currentBankRoll);
      }

      currentWarpSpeed = THREE.MathUtils.damp(currentWarpSpeed, targetWarpSpeed, 6.5, delta);
      warpTravelOffset += delta * currentWarpSpeed;

      if (isInteriorLit) {
        activeBgColor.copy(interiorSpaceBgColor);
      } else {
        activeBgColor.copy(cosmicBgColor).lerp(hyperspaceBgColor, targetBgDarkness);
      }
      sceneBgColor.lerp(activeBgColor, 1 - Math.exp(-6.5 * delta));
      sceneFog.color.copy(sceneBgColor);
      sceneFog.density = THREE.MathUtils.damp(sceneFog.density, targetFogDensity, 5.5, delta);

      // Update camera-locked 3D hyperspace star-streak & passing-galaxy tunnel AFTER camera update
      warpParams.travelOffset = warpTravelOffset;
      warpTunnelSys.update(camera, warpParams);

      // Compute real live cosmic telemetry (FPS, speed, distance, light-years traveled, FOV, coords)
      const camStepDist = camera.position.distanceTo(prevCamPos);
      // Guard against discontinuous teleport jumps between cosmic web & interior universe coordinate spaces
      const safeCamStep = camStepDist > 60 ? 0 : camStepDist;
      prevCamPos.copy(camera.position);

      let instSpeedLy = 0;
      let distanceLy = 0;
      let distanceLabel = 'Multiverse';
      const invDelta = delta > 0.0005 ? 1 / delta : 60;

      if (lastReportedStage === 'hyperspace') {
        instSpeedLy = Math.max(1.8e6, Math.abs(currentWarpSpeed) * 1.12e5);
        distanceLy = Math.max(3.2e5, Math.abs(currentWarpSpeed) * 4.8e4);
        distanceLabel = 'Transit';
      } else if (lastReportedStage === 'sweeping-interior' || lastReportedStage === 'entering-object') {
        const interiorScaleLy = 1850; // 1 scene unit = 1.85 kly in deep space
        instSpeedLy = safeCamStep * invDelta * interiorScaleLy + Math.abs(currentWarpSpeed) * 420;
        distanceLy = camera.position.length() * interiorScaleLy;
        distanceLabel = 'Wormhole';
      } else if (lastReportedStage === 'diving-universe') {
        const webScaleLy = 4.2e6; // 1 scene unit = 4.2 Mly across Laniakea web
        instSpeedLy = safeCamStep * invDelta * webScaleLy + Math.abs(currentWarpSpeed) * 9.5e4;
        distanceLy = camera.position.distanceTo(liveNodeWorldPos) * webScaleLy;
        distanceLabel = 'Target';
      } else if (lastReportedStage === 'exiting') {
        if (!hasSwitchedInterior) {
          const interiorScaleLy = 1850;
          instSpeedLy = safeCamStep * invDelta * interiorScaleLy + Math.abs(currentWarpSpeed) * 480;
          distanceLy = camera.position.length() * interiorScaleLy;
          distanceLabel = 'Sector';
        } else {
          const webScaleLy = 4.2e6;
          instSpeedLy = safeCamStep * invDelta * webScaleLy + Math.abs(currentWarpSpeed) * 8.5e4;
          distanceLy = camera.position.distanceTo(overviewTarget) * webScaleLy;
          distanceLabel = 'Multiverse';
        }
      } else {
        // Overview Laniakea cosmic web orbit
        const webScaleLy = 4.2e6;
        instSpeedLy = safeCamStep * invDelta * webScaleLy;
        distanceLy = camera.position.distanceTo(overviewTarget) * webScaleLy;
        distanceLabel = 'Multiverse';
      }

      smoothedSpeedLy = THREE.MathUtils.damp(smoothedSpeedLy, instSpeedLy, 7.0, delta);
      totalTraveledLy += instSpeedLy * delta;

      telemetryAccumTime += rawDelta;
      const telemetryInterval = isIOS ? 0.28 : 0.16;
      if (!hasEmittedInitialTelemetry || telemetryAccumTime >= telemetryInterval) {
        hasEmittedInitialTelemetry = true;
        telemetryAccumTime = 0;
        const coordScale = isInteriorLit ? 1.85 : 4.2;
        const cx = Math.round(camera.position.x * coordScale);
        const cy = Math.round(camera.position.y * coordScale);
        const cz = Math.round(camera.position.z * coordScale);
        const fovRound = Math.round(camera.fov);
        const nextKey = `${latestFps}|${Math.round(smoothedSpeedLy)}|${Math.round(distanceLy)}|${distanceLabel}|${Math.round(totalTraveledLy)}|${fovRound}|${cx}|${cy}|${cz}`;
        if (nextKey !== lastTelemetryKey) {
          lastTelemetryKey = nextKey;
          callbacksRef.current.onTelemetryUpdate?.({
            fps: latestFps,
            speedLyPerSec: smoothedSpeedLy,
            distanceLy,
            distanceLabel,
            traveledLy: totalTraveledLy,
            fovDeg: camera.fov,
            coords: {
              x: camera.position.x * coordScale,
              y: camera.position.y * coordScale,
              z: camera.position.z * coordScale,
            },
          });
        }
      }

      if (disableComposer || !composer) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }

      if (travelPhase === 'portal') {
        isLoopPaused = true;
        return;
      }

      if (isDisposed || isTabHidden) return;

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (pendingUniverseOnInitRef.current !== null) {
      const queuedIdx = pendingUniverseOnInitRef.current;
      pendingUniverseOnInitRef.current = null;
      travelToUniverse(queuedIdx);
    } else if (initialPortalUniverseIndexRef.current !== null) {
      const startIdx = initialPortalUniverseIndexRef.current;
      travelPhase = 'portal';
      currentUniverseIdx = startIdx;
      targetUniverseIdx = startIdx;
      hasEnteredHyperspace = true;
      hasSwitchedInterior = true;
      multiverseGroup.visible = false;
      interiorSys.showUniverse(startIdx, 1.0);
      controls.enabled = false;
      controls.autoRotate = false;
      isLoopPaused = true;
      lastReportedStage = 'portal';
      callbacksRef.current.onTravelStageChange?.('portal');
      callbacksRef.current.onTravelStateChange?.(false);
    }

    if (!isLoopPaused) {
      if (!isIOS) {
        renderImmediate();
      }
      frameId = requestAnimationFrame(tick);
    }

    cleanupScene = () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResizeEvent);
      window.removeEventListener('orientationchange', onResizeEvent);
      window.visualViewport?.removeEventListener('resize', onResizeEvent);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('end', handleControlEnd);
      controls.dispose();
      bloomPass?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      galaxiesSys.dispose();
      filamentsSys.dispose();
      starfieldSys.dispose();
      interiorSys.dispose();
      warpTunnelSys.dispose();
      textures.dispose();
      envTarget?.dispose();
      disposeWebGLRenderer(renderer, container);
      sceneApiRef.current = null;
    };
  };

    if (isIOS) {
      // Allow HomePage WebGL contexts to finish releasing GPU memory and React to paint first frame cleanly
      initTimerId = window.setTimeout(() => {
        if (!isDisposed) {
          initRafId = requestAnimationFrame(startEngine);
        }
      }, 90);
    } else {
      startEngine();
    }

    return () => {
      isDisposed = true;
      clearTimeout(initTimerId);
      cancelAnimationFrame(initRafId);
      cleanupScene?.();
    };
  }, []);

  if (webglError) {
    return (
      <div
        className="relative flex items-center justify-center w-full h-full overflow-hidden bg-[#020409] text-white/80 font-['Space_Mono'] text-xs tracking-wider px-6 text-center"
        aria-label="3D Cosmic Web Unavailable"
      >
        WebGL graphics memory was temporarily exhausted. Reload or return home to retry.
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="relative w-full h-full overflow-hidden bg-[#020409]"
      style={{
        transform: 'translate3d(0, 0, 0)',
        WebkitBackfaceVisibility: 'hidden',
        backfaceVisibility: 'hidden',
      }}
      aria-label="Interactive 3D Cosmic Web Viewport"
    />
  );
});

