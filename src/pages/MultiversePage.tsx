/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { CosmicTelemetry, CosmicWebCanvas, TravelStage } from '../components/CosmicWebCanvas';
import { GalaxyNodeData, SimulationConfig } from '../types/cosmic';
import { CAMERA_PRESETS, FEATURED_UNIVERSES } from '../three/cosmicData';

const IS_DEBUG_QUERY =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

function emitPortalDebug(message: string, level: 'info' | 'warn' | 'error' = 'info') {
  if (!IS_DEBUG_QUERY || typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('visionexa-debug', {
      detail: { source: 'portal', level, message },
    })
  );
}

const DEFAULT_CONFIG: SimulationConfig = {
  filamentFlowSpeed: 1.0,
  galaxyRotationSpeed: 1.0,
  bloomIntensity: 1.0,
  filamentOpacity: 1.0,
  starfieldDensity: 1.0,
  explosionScale: 0.0,
  autoCruise: true,
  palette: 'reference',
};

const INITIAL_TELEMETRY: CosmicTelemetry = {
  fps: 60,
  speedLyPerSec: 0,
  distanceLy: 226_800_000,
  distanceLabel: 'Multiverse',
  traveledLy: 0,
  fovDeg: CAMERA_PRESETS[0].fov,
  coords: { x: 0, y: 0, z: 0 },
};

function formatLightYearsParts(ly: number): { value: string; unit: string } {
  const abs = Math.max(0, ly);
  if (abs >= 1e9) return { value: (abs / 1e9).toFixed(2), unit: 'Gly' };
  if (abs >= 1e6) return { value: (abs / 1e6).toFixed(2), unit: 'Mly' };
  if (abs >= 1e3) return { value: (abs / 1e3).toFixed(1), unit: 'kly' };
  return { value: abs.toFixed(1), unit: 'ly' };
}

function formatSpeedParts(lyPerSec: number): { value: string; unit: string } {
  const abs = Math.max(0, lyPerSec);
  if (abs >= 1e6) return { value: (abs / 1e6).toFixed(2), unit: 'Mly/s' };
  if (abs >= 1e3) return { value: (abs / 1e3).toFixed(1), unit: 'kly/s' };
  return { value: abs.toFixed(1), unit: 'ly/s' };
}

const STAGE_SUBTITLE: Record<TravelStage, string> = {
  overview: '',
  'diving-universe': 'Approaching Universe Node',
  hyperspace: 'Traversing Quantum Hyperspace',
  'sweeping-interior': 'Gliding Through Deep Space · Galaxies & Starfields',
  'entering-object': 'Entering Dimensional Wormhole Core',
  portal: 'Reality Synchronized',
  exiting: 'Returning to Multiverse',
};

const UNIVERSE_DOCK_LABELS: Record<string, string> = {
  techverse: 'TECH',
  gameverse: 'GAME',
  vibeverse: 'VIBE',
  aiverse: 'AI',
  cyberverse: 'CYBER',
  humanverse: 'HUMAN',
  futureverse: 'FUTURE',
};

function renderUniverseIcon(slug: string) {
  const props = {
    width: 13,
    height: 13,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    className: 'shrink-0',
  };

  switch (slug) {
    case 'techverse':
      return (
        <svg {...props}>
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    case 'gameverse':
      return (
        <svg {...props}>
          <line x1="6" y1="12" x2="10" y2="12" />
          <line x1="8" y1="10" x2="8" y2="14" />
          <line x1="15" y1="13" x2="15.01" y2="13" />
          <line x1="18" y1="11" x2="18.01" y2="11" />
          <rect x="2" y="6" width="20" height="12" rx="2" />
        </svg>
      );
    case 'vibeverse':
      return (
        <svg {...props}>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      );
    case 'aiverse':
      return (
        <svg {...props}>
          <path d="M12 8V4H8" />
          <rect width="16" height="12" x="4" y="8" rx="2" />
          <path d="M2 14h2" />
          <path d="M20 14h2" />
          <path d="M15 13v2" />
          <path d="M9 13v2" />
        </svg>
      );
    case 'cyberverse':
      return (
        <svg {...props}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case 'humanverse':
      return (
        <svg {...props}>
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      );
    case 'futureverse':
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      );
  }
}

interface MultiversePageProps {
  onReturnHome?: (options?: { scrollToHero?: boolean }) => void;
  initialPortalSlug?: string | null;
}

export default function MultiversePage({
  onReturnHome,
  initialPortalSlug = null,
}: MultiversePageProps) {
  const initialDest = initialPortalSlug
    ? FEATURED_UNIVERSES.find((u) => u.slug === initialPortalSlug) ?? null
    : null;

  const [selectedGalaxy, setSelectedGalaxy] = useState<GalaxyNodeData | null>(null);
  const [hoveredGalaxy, setHoveredGalaxy] = useState<GalaxyNodeData | null>(null);
  const [activeUniverseIndex, setActiveUniverseIndex] = useState<number | null>(
    initialDest ? initialDest.index : null
  );
  const [travelTrigger, setTravelTrigger] = useState(0);
  const [isTraveling, setIsTraveling] = useState(false);
  const [travelStage, setTravelStage] = useState<TravelStage>(
    initialDest ? 'portal' : 'overview'
  );
  const [telemetry, setTelemetry] = useState<CosmicTelemetry>(INITIAL_TELEMETRY);

  // Portal (mascot-section) state
  const [portalMounted, setPortalMounted] = useState(Boolean(initialDest));
  const [portalInteractive, setPortalInteractive] = useState(false);
  const [portalInitialSlug, setPortalInitialSlug] = useState<string>(
    initialDest ? initialDest.slug : 'techverse'
  );
  const [portalInitialRequestId, setPortalInitialRequestId] = useState(initialDest ? 1 : 0);
  const [syncedPortalUniverseIndex, setSyncedPortalUniverseIndex] = useState<number | null>(
    initialDest ? initialDest.index : null
  );
  const [portalLoadState, setPortalLoadState] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    initialDest ? 'loading' : 'idle'
  );
  const [portalErrorMsg, setPortalErrorMsg] = useState<string | null>(null);
  const [awaitingPortalArrival, setAwaitingPortalArrival] = useState(Boolean(initialDest));

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const portalWrapperRef = useRef<HTMLDivElement>(null);
  const portalFlashRef = useRef<HTMLDivElement>(null);
  const desiredSlugRef = useRef<string>(initialDest ? initialDest.slug : 'techverse');
  const pendingPortalSwitchSlugRef = useRef<string | null>(null);
  const lastLoadedPortalSlugRef = useRef<string | null>(null);
  const iframeDomLoadedRef = useRef<boolean>(false);
  const readyUniverseSlugRef = useRef<string | null>(null);
  const requestIdRef = useRef<number>(initialDest ? 1 : 0);
  const awaitingPortalReadyRef = useRef<boolean>(Boolean(initialDest));
  const portalLoadTimerRef = useRef<number | null>(null);
  const initialPortalSlugRef = useRef<string | null>(initialDest ? initialDest.slug : null);

  const clearPortalLoadTimer = useCallback(() => {
    if (portalLoadTimerRef.current !== null) {
      window.clearTimeout(portalLoadTimerRef.current);
      portalLoadTimerRef.current = null;
    }
  }, []);

  const revealReadyPortal = useCallback(() => {
    clearPortalLoadTimer();
    awaitingPortalReadyRef.current = false;
    setAwaitingPortalArrival(false);
    setPortalLoadState('ready');
    setPortalErrorMsg(null);
    if (portalWrapperRef.current) {
      portalWrapperRef.current.style.visibility = 'visible';
      portalWrapperRef.current.style.opacity = '1';
      portalWrapperRef.current.style.transform = 'none';
    }
    if (portalFlashRef.current) {
      portalFlashRef.current.style.visibility = 'hidden';
      portalFlashRef.current.style.opacity = '0';
    }
    setPortalInteractive(true);
  }, [clearPortalLoadTimer]);

  const startPortalLoadTimeout = useCallback(
    (reqId: number, slug: string) => {
      clearPortalLoadTimer();
      portalLoadTimerRef.current = window.setTimeout(() => {
        if (requestIdRef.current !== reqId || desiredSlugRef.current !== slug) return;
        if (readyUniverseSlugRef.current === slug) return;
        setPortalLoadState('error');
        setPortalErrorMsg('Universe environment took too long to respond. Please retry or return to the Multiverse.');
      }, 15000);
    },
    [clearPortalLoadTimer]
  );

  const handleSelectGalaxy = useCallback((galaxy: GalaxyNodeData | null) => {
    setSelectedGalaxy((prev) => (prev?.id === galaxy?.id ? null : galaxy));
  }, []);

  const noopFps = useCallback(() => {}, []);

  const handleTelemetryUpdate = useCallback((next: CosmicTelemetry) => {
    setTelemetry(next);
  }, []);

  const postToPortal = useCallback((payload: Record<string, unknown>) => {
    try {
      const targetOrigin = window.location.origin;
      iframeRef.current?.contentWindow?.postMessage(payload, targetOrigin);
    } catch {
      // Ignore cross-frame messaging errors while iframe initializes
    }
  }, []);

  const handleSelectUniverse = useCallback(
    (idx: number) => {
      const dest = FEATURED_UNIVERSES[idx];
      if (!dest) return;

      const reqId = ++requestIdRef.current;
      desiredSlugRef.current = dest.slug;
      pendingPortalSwitchSlugRef.current = null;
      awaitingPortalReadyRef.current = false;
      setAwaitingPortalArrival(false);
      setPortalInteractive(false);
      setPortalErrorMsg(null);

      if (readyUniverseSlugRef.current !== dest.slug) {
        readyUniverseSlugRef.current = null;
        setPortalLoadState('loading');
        startPortalLoadTimeout(reqId, dest.slug);
      } else {
        setPortalLoadState('ready');
      }

      if (!portalMounted) {
        iframeDomLoadedRef.current = false;
        readyUniverseSlugRef.current = null;
        lastLoadedPortalSlugRef.current = null;
        setPortalLoadState('loading');
        setPortalInitialSlug(dest.slug);
        setPortalInitialRequestId(reqId);
        setPortalMounted(true);
        startPortalLoadTimeout(reqId, dest.slug);
      } else if (iframeDomLoadedRef.current) {
        postToPortal({ type: 'RESUME_RENDER' });
        postToPortal({ type: 'SELECT_UNIVERSE', universe: dest.slug, requestId: reqId });
      }

      setActiveUniverseIndex(idx);
      setSyncedPortalUniverseIndex(idx);
      setTravelTrigger((t) => t + 1);
    },
    [portalMounted, postToPortal, startPortalLoadTimeout]
  );

  const handleReturnOverview = useCallback(() => {
    clearPortalLoadTimer();
    requestIdRef.current++;
    pendingPortalSwitchSlugRef.current = null;
    awaitingPortalReadyRef.current = false;
    setAwaitingPortalArrival(false);
    setPortalInteractive(false);
    setPortalLoadState('idle');
    setPortalErrorMsg(null);
    postToPortal({ type: 'PAUSE_RENDER' });
    setActiveUniverseIndex(null);
    setTravelTrigger((t) => t + 1);
  }, [clearPortalLoadTimer, postToPortal]);

  const handleRetryPortalLoad = useCallback(() => {
    const slug = desiredSlugRef.current;
    const reqId = ++requestIdRef.current;
    pendingPortalSwitchSlugRef.current = null;
    readyUniverseSlugRef.current = null;
    setPortalLoadState('loading');
    setPortalErrorMsg(null);
    startPortalLoadTimeout(reqId, slug);

    if (!portalMounted) {
      iframeDomLoadedRef.current = false;
      lastLoadedPortalSlugRef.current = null;
      setPortalInitialSlug(slug);
      setPortalInitialRequestId(reqId);
      setPortalMounted(true);
    } else if (iframeDomLoadedRef.current) {
      postToPortal({ type: 'RESUME_RENDER' });
      postToPortal({ type: 'SELECT_UNIVERSE', universe: slug, requestId: reqId, retry: true });
    } else if (iframeRef.current) {
      iframeRef.current.src = `/mascot-section/index.html?universe=${encodeURIComponent(slug)}&req=${reqId}`;
    }
  }, [portalMounted, postToPortal, startPortalLoadTimeout]);

  // Direct DOM opacity/bloom updates at 60fps during Universe Object core breach — zero React re-renders
  const handlePortalProgressChange = useCallback((progress: number) => {
    const p = Math.max(0, Math.min(1, progress));
    if (portalWrapperRef.current) {
      const canShowIframe = readyUniverseSlugRef.current === desiredSlugRef.current;
      portalWrapperRef.current.style.visibility = canShowIframe && p > 0.002 ? 'visible' : 'hidden';
      portalWrapperRef.current.style.opacity = canShowIframe ? String(p) : '0';
      const scale = 1.08 - p * 0.08;
      portalWrapperRef.current.style.transform = p < 0.999 ? `scale(${scale.toFixed(4)})` : 'none';
    }
    if (portalFlashRef.current) {
      // Bell-curve luminous singularity flash peaking at p = 0.52 as camera crosses the core
      const flash = Math.sin(p * Math.PI);
      const canShowIframe = readyUniverseSlugRef.current === desiredSlugRef.current;
      const baseFlash = Math.pow(flash, 1.4) * 0.72;
      // If destination textures are still loading past peak breach, hold a seamless luminous veil
      const holdVeil = !canShowIframe && p > 0.52 ? Math.max(baseFlash, 0.78) : baseFlash;
      portalFlashRef.current.style.visibility = holdVeil > 0.002 ? 'visible' : 'hidden';
      portalFlashRef.current.style.opacity = String(holdVeil);
    }
  }, []);

  const handlePortalEntered = useCallback(
    (universeIndex: number) => {
      const dest = FEATURED_UNIVERSES[universeIndex];
      if (!dest) return;

      desiredSlugRef.current = dest.slug;
      postToPortal({ type: 'RESUME_RENDER' });

      if (readyUniverseSlugRef.current === dest.slug) {
        revealReadyPortal();
      } else {
        awaitingPortalReadyRef.current = true;
        setAwaitingPortalArrival(true);
        if (portalWrapperRef.current) {
          portalWrapperRef.current.style.visibility = 'hidden';
          portalWrapperRef.current.style.opacity = '0';
          portalWrapperRef.current.style.transform = 'none';
        }
        if (portalFlashRef.current) {
          portalFlashRef.current.style.visibility = 'visible';
          portalFlashRef.current.style.opacity = '0.82';
        }
        const reqId = requestIdRef.current || ++requestIdRef.current;
        requestIdRef.current = reqId;
        if (portalLoadState !== 'error') {
          if (iframeDomLoadedRef.current) {
            postToPortal({ type: 'SELECT_UNIVERSE', universe: dest.slug, requestId: reqId });
          }
          setPortalLoadState('loading');
          startPortalLoadTimeout(reqId, dest.slug);
        }
      }
    },
    [portalLoadState, postToPortal, revealReadyPortal, startPortalLoadTimeout]
  );

  const handleOverviewReturned = useCallback(() => {
    clearPortalLoadTimer();
    awaitingPortalReadyRef.current = false;
    setAwaitingPortalArrival(false);
    setPortalInteractive(false);
    setPortalMounted(false);
    iframeDomLoadedRef.current = false;
    readyUniverseSlugRef.current = null;
    lastLoadedPortalSlugRef.current = null;
    pendingPortalSwitchSlugRef.current = null;
    setPortalLoadState('idle');
    setPortalErrorMsg(null);
    setSyncedPortalUniverseIndex(null);
    if (portalWrapperRef.current) {
      portalWrapperRef.current.style.visibility = 'hidden';
      portalWrapperRef.current.style.opacity = '0';
    }
    if (portalFlashRef.current) {
      portalFlashRef.current.style.visibility = 'hidden';
      portalFlashRef.current.style.opacity = '0';
    }
  }, [clearPortalLoadTimer]);

  useEffect(() => {
    if (initialPortalSlugRef.current) {
      startPortalLoadTimeout(1, initialPortalSlugRef.current);
      initialPortalSlugRef.current = null;
    }
    return () => clearPortalLoadTimer();
  }, [clearPortalLoadTimer, startPortalLoadTimeout]);

  // Listen to messages from the embedded mascot-section experience with strict origin/source validation
  useEffect(() => {
    const validSlugs = new Set(FEATURED_UNIVERSES.map((u) => u.slug));

    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;

      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'RETURN_TO_NEXUS') {
        emitPortalDebug('RETURN_TO_NEXUS');
        handleReturnOverview();
      } else if (msg.type === 'RETURN_TO_HOME') {
        emitPortalDebug('RETURN_TO_HOME');
        clearPortalLoadTimer();
        onReturnHome?.({ scrollToHero: true });
      } else if (
        msg.type === 'UNIVERSE_CHANGED' &&
        typeof msg.universe === 'string' &&
        validSlugs.has(msg.universe)
      ) {
        if (msg.requestId !== requestIdRef.current || !portalInteractive) return;
        const matched = FEATURED_UNIVERSES.find((u) => u.slug === msg.universe);
        if (matched) {
          emitPortalDebug(`UNIVERSE_CHANGED -> ${matched.slug} (#${msg.requestId})`);
          pendingPortalSwitchSlugRef.current = matched.slug;
          desiredSlugRef.current = matched.slug;
          readyUniverseSlugRef.current = null;
          setSyncedPortalUniverseIndex(matched.index);
          setPortalLoadState('loading');
          setPortalErrorMsg(null);
        }
      } else if (
        msg.type === 'MASCOT_READY' &&
        typeof msg.universe === 'string' &&
        validSlugs.has(msg.universe)
      ) {
        if (msg.requestId !== requestIdRef.current) {
          return; // Ignore outdated asynchronous readiness messages
        }
        if (msg.universe !== desiredSlugRef.current) {
          return;
        }
        emitPortalDebug(`MASCOT_READY -> ${msg.universe} (#${msg.requestId})`);
        readyUniverseSlugRef.current = msg.universe;
        lastLoadedPortalSlugRef.current = msg.universe;
        pendingPortalSwitchSlugRef.current = null;
        clearPortalLoadTimer();
        setPortalLoadState('ready');
        setPortalErrorMsg(null);

        if (awaitingPortalReadyRef.current) {
          revealReadyPortal();
        }
      } else if (
        msg.type === 'MASCOT_ERROR' &&
        typeof msg.universe === 'string' &&
        validSlugs.has(msg.universe)
      ) {
        if (msg.requestId !== requestIdRef.current) {
          return;
        }
        const errorText =
          typeof msg.error === 'string' && msg.error.trim()
            ? msg.error
            : 'Unable to load universe textures. Please retry or return to the Multiverse.';
        emitPortalDebug(`MASCOT_ERROR (${msg.universe}): ${errorText}`, 'error');

        if (portalInteractive) {
          const isRelevantSwitch =
            msg.universe === desiredSlugRef.current ||
            msg.universe === pendingPortalSwitchSlugRef.current ||
            validSlugs.has(msg.universe);
          if (!isRelevantSwitch) {
            return;
          }
          const reportedActive =
            typeof msg.activeUniverse === 'string' && validSlugs.has(msg.activeUniverse)
              ? msg.activeUniverse
              : lastLoadedPortalSlugRef.current;

          if (reportedActive && validSlugs.has(reportedActive)) {
            const activeMatch = FEATURED_UNIVERSES.find((u) => u.slug === reportedActive);
            pendingPortalSwitchSlugRef.current = null;
            desiredSlugRef.current = reportedActive;
            readyUniverseSlugRef.current = reportedActive;
            lastLoadedPortalSlugRef.current = reportedActive;
            if (activeMatch) {
              setSyncedPortalUniverseIndex(activeMatch.index);
            }
            clearPortalLoadTimer();
            setPortalLoadState('ready');
            setPortalErrorMsg(null);
            return;
          }

          pendingPortalSwitchSlugRef.current = null;
          readyUniverseSlugRef.current = null;
          lastLoadedPortalSlugRef.current = null;
          clearPortalLoadTimer();
          setPortalInteractive(false);
          setPortalLoadState('error');
          setPortalErrorMsg(errorText);
          return;
        }

        if (msg.universe !== desiredSlugRef.current) {
          return;
        }
        pendingPortalSwitchSlugRef.current = null;
        readyUniverseSlugRef.current = null;
        clearPortalLoadTimer();
        setPortalLoadState('error');
        setPortalErrorMsg(errorText);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [clearPortalLoadTimer, handleReturnOverview, onReturnHome, revealReadyPortal, portalInteractive]);

  const activeUniverse =
    activeUniverseIndex !== null
      ? FEATURED_UNIVERSES[activeUniverseIndex]
      : syncedPortalUniverseIndex !== null
        ? FEATURED_UNIVERSES[syncedPortalUniverseIndex]
        : null;

  const showCosmicNav = !portalInteractive && travelStage !== 'portal';
  const speedDisplay = formatSpeedParts(telemetry.speedLyPerSec);
  const distDisplay = formatLightYearsParts(telemetry.distanceLy);
  const traveledDisplay = formatLightYearsParts(telemetry.traveledLy);
  const speedGaugePct = Math.min(
    100,
    Math.max(7, (Math.log10(Math.max(0, telemetry.speedLyPerSec) + 1) / 8.2) * 100)
  );
  const hudAccent = activeUniverse?.accentHex ?? '#7dd3fc';

  return (
    <main
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#020409] select-none"
      style={{ isolation: 'isolate' }}
    >
      {/* Return to BitCA Home Page Button (Top-Left Liquid-Glass Pill) */}
      {onReturnHome && (
        <button
          type="button"
          onClick={() => onReturnHome()}
          aria-label="Return to Home Page"
          title="Return to BitCA v2.4 Home Page"
          className={`fixed top-[max(0.65rem,env(safe-area-inset-top))] left-[max(0.6rem,env(safe-area-inset-left))] sm:top-[max(0.95rem,env(safe-area-inset-top))] sm:left-[max(0.9rem,env(safe-area-inset-left))] z-20 transform-gpu inline-flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2 rounded-full bg-[#071122]/80 backdrop-blur-2xl hover:bg-[#0d1d38]/90 border border-white/40 text-white hover:border-[#00D9FF] shadow-[0_10px_28px_rgba(0,0,0,0.65),0_0_16px_rgba(0,217,255,0.2),inset_0_1px_1px_rgba(255,255,255,0.28)] text-[11px] sm:text-xs font-['Space_Mono'] font-bold tracking-[0.14em] uppercase transition-all duration-300 active:scale-95 cursor-pointer ${
            showCosmicNav
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-4 pointer-events-none'
          }`}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>HOME</span>
        </button>
      )}

      {/* Compact Left-Side Liquid-Glass 7-Universe Capsule Dock */}
      <nav
        aria-label="Travel to Universe"
        className={`fixed left-[max(0.6rem,env(safe-area-inset-left))] sm:left-[max(0.9rem,env(safe-area-inset-left))] top-[calc(50%-1.5rem)] sm:top-1/2 -translate-y-1/2 z-20 transform-gpu transition-all duration-300 ${
          showCosmicNav
            ? 'opacity-100 translate-x-0 pointer-events-auto'
            : 'opacity-0 -translate-x-6 pointer-events-none'
        }`}
      >
        <div className="cosmic-scroll transform-gpu flex flex-col items-center gap-[3px] sm:gap-[4px] p-1.5 sm:p-[6px] rounded-full bg-[#071122]/78 backdrop-blur-2xl border border-white/30 shadow-[0_14px_36px_rgba(0,0,0,0.62),inset_0_1px_1px_rgba(255,255,255,0.24),inset_0_-1px_1px_rgba(255,255,255,0.08)] max-h-[calc(100dvh-7.5rem)] sm:max-h-[calc(100dvh-8.5rem)] overflow-y-auto">
          {activeUniverseIndex !== null && (
            <>
              <button
                type="button"
                onClick={handleReturnOverview}
                aria-label="Return to Multiverse"
                title="Return to Multiverse"
                className="flex flex-col items-center justify-center gap-[2px] w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-white/25 bg-white/[0.08] text-white hover:bg-white/[0.18] hover:border-white/50 active:scale-95 transition-all duration-200 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/50"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>
                <span className="text-[5.5px] sm:text-[6px] font-bold tracking-[0.02em] uppercase leading-none whitespace-nowrap">
                  MULTIVERSE
                </span>
              </button>
              <div className="w-5 h-px bg-white/25 my-0.5 shrink-0" aria-hidden="true" />
            </>
          )}

          {FEATURED_UNIVERSES.map((u) => {
            const isActive = activeUniverseIndex === u.index;
            const label = UNIVERSE_DOCK_LABELS[u.slug] ?? u.shortLabel.toUpperCase();
            return (
              <button
                key={u.nodeId}
                type="button"
                onClick={() => handleSelectUniverse(u.index)}
                aria-label={`Travel into ${u.name}`}
                aria-pressed={isActive}
                title={`Travel into ${u.name} · ${u.objectLabel}`}
                style={
                  isActive
                    ? {
                        color: u.accentHex,
                        background: `radial-gradient(circle at 35% 25%, ${u.accentHex}38 0%, ${u.accentHex}16 68%, rgba(255,255,255,0.04) 100%)`,
                        borderColor: `${u.accentHex}55`,
                        boxShadow: `0 0 14px ${u.accentHex}38, inset 0 1px 1px rgba(255,255,255,0.34)`,
                      }
                    : undefined
                }
                className={`relative flex flex-col items-center justify-center gap-[2px] w-10 h-10 sm:w-11 sm:h-11 rounded-full border transition-all duration-200 cursor-pointer shrink-0 active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/50 ${
                  isActive
                    ? ''
                    : 'border-white/[0.08] bg-white/[0.04] text-white/90 hover:text-white hover:bg-white/[0.16] hover:border-white/30'
                }`}
              >
                {renderUniverseIcon(u.slug)}
                <span className="text-[7px] sm:text-[7.5px] font-semibold tracking-[0.05em] uppercase leading-none whitespace-nowrap">
                  {label}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-[3px] h-[3px] rounded-full transition-all duration-200 ${
                    isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-0'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: u.accentHex,
                          boxShadow: `0 0 6px ${u.accentHex}`,
                        }
                      : undefined
                  }
                />
              </button>
            );
          })}
        </div>
      </nav>

      {/* Frosted Liquid-Glass Flight Telemetry Instrument (Bottom-Left, 2-Tier HUD) */}
      <aside
        aria-label="Cosmic Telemetry"
        className={`pointer-events-none fixed bottom-[max(0.65rem,env(safe-area-inset-bottom))] left-[max(0.6rem,env(safe-area-inset-left))] sm:bottom-[max(0.95rem,env(safe-area-inset-bottom))] sm:left-[max(0.9rem,env(safe-area-inset-left))] z-20 transform-gpu max-w-[calc(100vw-1.2rem)] transition-all duration-500 ${
          showCosmicNav
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-3'
        }`}
      >
        <div className="transform-gpu flex flex-col gap-1.5 sm:gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl bg-[#071122]/74 backdrop-blur-2xl border border-white/25 shadow-[0_12px_36px_rgba(0,0,0,0.58),inset_0_1px_1px_rgba(255,255,255,0.22),inset_0_-1px_1px_rgba(255,255,255,0.06)] min-w-[218px] sm:min-w-[272px]">
          {/* Top Row: Live Velocity + Compact FPS / FOV Glass Readouts */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-[8px] sm:text-[8.5px] font-semibold tracking-[0.14em] uppercase text-white/55">
                VEL
              </span>
              <span className="font-mono-tabular text-[12px] sm:text-[13px] font-semibold text-white leading-none whitespace-nowrap">
                {speedDisplay.value}
              </span>
              <span className="font-mono-tabular text-[9px] sm:text-[9.5px] text-white/55 leading-none whitespace-nowrap">
                {speedDisplay.unit}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full bg-white/[0.08] border border-white/[0.14] font-mono-tabular text-[9px] sm:text-[9.5px] text-white/90 leading-none">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: hudAccent,
                    boxShadow: `0 0 6px ${hudAccent}`,
                  }}
                />
                {telemetry.fps} <span className="text-white/50 text-[8px]">FPS</span>
              </span>
              <span className="hidden sm:inline-flex items-center px-1.5 py-[2px] rounded-full bg-white/[0.06] border border-white/[0.12] font-mono-tabular text-[9px] text-white/75 leading-none">
                {telemetry.fovDeg.toFixed(0)}° <span className="ml-0.5 text-white/45 text-[7.5px]">FOV</span>
              </span>
            </div>
          </div>

          {/* Live Kinetic Velocity Gauge */}
          <div className="relative h-[2.5px] w-full rounded-full bg-white/[0.12] overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full transition-[width] duration-200 ease-out"
              style={{
                width: `${speedGaugePct.toFixed(1)}%`,
                background: `linear-gradient(90deg, rgba(255,255,255,0.45) 0%, ${hudAccent} 100%)`,
                boxShadow: `0 0 8px ${hudAccent}`,
              }}
            />
          </div>

          {/* Bottom Spatial Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 sm:gap-x-4 gap-y-0.5 pt-0.5">
            <div className="flex flex-col min-w-0">
              <span className="text-[7.5px] sm:text-[8px] font-medium tracking-[0.12em] uppercase text-white/50 truncate">
                {telemetry.distanceLabel}
              </span>
              <span className="font-mono-tabular text-[10.5px] sm:text-[11px] font-medium text-white/95 leading-tight whitespace-nowrap">
                {distDisplay.value}{' '}
                <span className="text-[8.5px] sm:text-[9px] font-normal text-white/50">{distDisplay.unit}</span>
              </span>
            </div>

            <div className="flex flex-col min-w-0">
              <span className="text-[7.5px] sm:text-[8px] font-medium tracking-[0.12em] uppercase text-white/50 whitespace-nowrap">
                Light Years
              </span>
              <span className="font-mono-tabular text-[10.5px] sm:text-[11px] font-medium text-white/95 leading-tight whitespace-nowrap">
                {traveledDisplay.value}{' '}
                <span className="text-[8.5px] sm:text-[9px] font-normal text-white/50">{traveledDisplay.unit}</span>
              </span>
            </div>

            <div className="hidden sm:flex flex-col min-w-0">
              <span className="text-[8px] font-medium tracking-[0.12em] uppercase text-white/50 whitespace-nowrap">
                Sector XYZ
              </span>
              <span className="font-mono-tabular text-[10.5px] font-medium text-white/85 leading-tight whitespace-nowrap">
                {telemetry.coords.x.toFixed(0)}·{telemetry.coords.y.toFixed(0)}·{telemetry.coords.z.toFixed(0)}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Collision-Free Liquid-Glass Transit Caption: Top-Right on Compact Mobile, Bottom-Right on Tablet/Desktop */}
      {activeUniverse && isTraveling && !portalInteractive && (
        <div className="pointer-events-none fixed top-[max(0.65rem,env(safe-area-inset-top))] right-[max(0.65rem,env(safe-area-inset-right))] sm:top-auto sm:bottom-[max(0.95rem,env(safe-area-inset-bottom))] sm:right-[max(0.9rem,env(safe-area-inset-right))] z-20 transform-gpu max-w-[calc(100vw-4.75rem)] sm:max-w-xs transition-opacity duration-300">
          <div className="transform-gpu px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl bg-[#071122]/78 backdrop-blur-2xl border border-white/25 shadow-[0_12px_32px_rgba(0,0,0,0.58),inset_0_1px_1px_rgba(255,255,255,0.22)]">
            <div className="flex items-center gap-2">
              <span
                className="font-mono-tabular text-[10px] tracking-[0.14em]"
                style={{ color: activeUniverse.accentHex }}
              >
                0{activeUniverse.number}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="text-xs font-medium tracking-wide text-white truncate">
                {activeUniverse.name}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] sm:text-[10.5px] tracking-wide text-white/65 truncate">
              {travelStage === 'entering-object'
                ? `Diving inside ${activeUniverse.objectLabel}...`
                : STAGE_SUBTITLE[travelStage] || activeUniverse.highlights}
            </p>
          </div>
        </div>
      )}

      {/* 3D Cosmic Neural Web + 7 Interior Universes + Hero Universe Objects */}
      <CosmicWebCanvas
        config={DEFAULT_CONFIG}
        activeUniverseIndex={activeUniverseIndex}
        travelTrigger={travelTrigger}
        initialPortalUniverseIndex={initialDest ? initialDest.index : null}
        syncedPortalUniverseIndex={syncedPortalUniverseIndex}
        selectedGalaxy={selectedGalaxy}
        hoveredGalaxy={hoveredGalaxy}
        activePreset={CAMERA_PRESETS[0]}
        cameraTransitionTrigger={0}
        onSelectGalaxy={handleSelectGalaxy}
        onHoverGalaxy={setHoveredGalaxy}
        onFpsUpdate={noopFps}
        onTelemetryUpdate={handleTelemetryUpdate}
        onTravelStateChange={setIsTraveling}
        onTravelStageChange={setTravelStage}
        onPortalProgressChange={handlePortalProgressChange}
        onPortalEntered={handlePortalEntered}
        onOverviewReturned={handleOverviewReturned}
      />

      {/* Imported Mascot-Section Reality Portal (Revealed Seamlessly Inside Each Universe Object) */}
      {portalMounted && (
        <div
          ref={portalWrapperRef}
          className={`fixed inset-0 z-30 will-change-[opacity,transform] ${
            portalInteractive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <iframe
            ref={iframeRef}
            src={`/mascot-section/index.html?universe=${encodeURIComponent(portalInitialSlug)}&req=${portalInitialRequestId}`}
            title="Multiverse 404 Reality Portal"
            className="w-full h-full border-0 block bg-[#030711]"
            allow="autoplay; fullscreen"
            onLoad={() => {
              iframeDomLoadedRef.current = true;
              if (
                desiredSlugRef.current !== portalInitialSlug ||
                requestIdRef.current !== portalInitialRequestId
              ) {
                postToPortal({
                  type: 'SELECT_UNIVERSE',
                  universe: desiredSlugRef.current,
                  requestId: requestIdRef.current,
                });
              }
            }}
          />
        </div>
      )}

      {/* Luminous Singularity Core Breach Veil */}
      <div
        ref={portalFlashRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 transition-opacity duration-200"
        style={{
          opacity: 0,
          visibility: 'hidden',
          background: activeUniverse
            ? `radial-gradient(circle at center, #ffffff 0%, ${activeUniverse.accentHex}cc 38%, rgba(3, 7, 17, 0.92) 100%)`
            : 'radial-gradient(circle at center, #ffffff 0%, #42d9ffcc 38%, rgba(3, 7, 17, 0.92) 100%)',
        }}
      />

      {/* Seamless Post-Arrival Sync / Bounded Timeout & Retry Overlay */}
      {(awaitingPortalArrival || (portalLoadState === 'error' && activeUniverseIndex !== null)) &&
        !portalInteractive && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030711]/75 backdrop-blur-md">
            <div className="w-full max-w-md rounded-2xl bg-[#070d1b]/95 border border-white/[0.18] p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.7)]">
              {portalLoadState === 'error' ? (
                <>
                  <div className="text-xs font-['Space_Mono'] uppercase tracking-[0.2em] text-[#ff8b8b] mb-2">
                    Dimensional Sync Interrupted
                  </div>
                  <h2 className="text-lg font-semibold text-white mb-2">
                    {activeUniverse ? activeUniverse.name : 'Universe Portal'}
                  </h2>
                  <p className="text-xs text-white/70 leading-relaxed mb-5">
                    {portalErrorMsg ||
                      'Unable to finish loading the destination universe textures. You can retry loading or return to the Multiverse overview.'}
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleRetryPortalLoad}
                      className="px-4 py-2 rounded-full bg-[#42d9ff]/20 hover:bg-[#42d9ff]/30 border border-[#42d9ff]/50 text-[#e8fbff] text-xs font-['Space_Mono'] uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Retry Sync
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnOverview}
                      className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-white/90 text-xs font-['Space_Mono'] uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Return to Multiverse
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="w-9 h-9 mx-auto mb-3 rounded-full border-2 border-white/20 border-t-[#42d9ff] animate-spin"
                    style={
                      activeUniverse
                        ? { borderTopColor: activeUniverse.accentHex }
                        : undefined
                    }
                  />
                  <div className="text-xs font-['Space_Mono'] uppercase tracking-[0.18em] text-white/90">
                    Synchronizing {activeUniverse ? activeUniverse.name : 'Reality'}...
                  </div>
                  <p className="text-[11px] text-white/55 mt-1.5 mb-4">
                    Preparing 3D panorama and mascot shaders
                  </p>
                  <button
                    type="button"
                    onClick={handleReturnOverview}
                    className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/20 text-white/75 hover:text-white text-[10px] font-['Space_Mono'] uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Cancel &amp; Return
                  </button>
                </>
              )}
            </div>
          </div>
        )}
    </main>
  );
}
