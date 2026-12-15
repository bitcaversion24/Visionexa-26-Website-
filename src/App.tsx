/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState, useCallback, useEffect, useRef } from 'react';
import HomePage from './pages/HomePage';
import { PortalTransition, PortalTransitionDirection } from './components/PortalTransition';
import { detectIOSDevice } from './utils/webglCompat';

const loadMultiversePage = () => import('./pages/MultiversePage');
const MultiversePage = lazy(loadMultiversePage);
const isDebugMode =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');
const DebugConsole = isDebugMode ? lazy(() => import('./components/DebugConsole')) : null;

type ActiveView = 'home' | 'multiverse';

interface ActiveTransition {
  id: number;
  direction: PortalTransitionDirection;
}

function isConstrainedConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g' || conn.effectiveType === '3g';
}

function getInitialView(): ActiveView {
  if (
    typeof window !== 'undefined' &&
    (window.location.hash === '#multiverse' || window.location.hash === '#techverse')
  ) {
    return 'multiverse';
  }
  return 'home';
}

function getInitialPortalSlug(): string | null {
  if (typeof window !== 'undefined' && window.location.hash === '#techverse') {
    return 'techverse';
  }
  return null;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>(getInitialView);
  const [directPortalUniverse, setDirectPortalUniverse] = useState<string | null>(
    getInitialPortalSlug
  );
  const [transition, setTransition] = useState<ActiveTransition | null>(null);
  const savedScrollYRef = useRef<number>(0);
  const prefetchedRef = useRef<boolean>(false);
  const transitionIdRef = useRef<number>(0);
  const pendingDirectUniverseRef = useRef<string | null>(null);
  const returnToHeroRef = useRef<boolean>(false);

  const handlePrefetchMultiverse = useCallback((eagerTextures = false) => {
    if (!prefetchedRef.current) {
      prefetchedRef.current = true;
      void loadMultiversePage();
    }
    if (eagerTextures && !detectIOSDevice() && !isConstrainedConnection()) {
      void import('./three/proceduralTextures').then((m) => m.prewarmCosmicTextures());
    }
  }, []);

  // Only prefetch Multiverse JS chunk when user scrolls close to the Events Portal (never burn CPU/network on initial hero load)
  useEffect(() => {
    if (activeView !== 'home' || prefetchedRef.current || isConstrainedConnection()) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const portalEl = document.getElementById('portal');
    if (!portalEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          handlePrefetchMultiverse(false);
          observer.disconnect();
        }
      },
      { rootMargin: '320px 0px' }
    );
    observer.observe(portalEl);

    return () => observer.disconnect();
  }, [activeView, handlePrefetchMultiverse]);

  // Lock page scrolling when viewing the full-screen 3D Multiverse experience
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    if (activeView === 'multiverse') {
      html.classList.add('multiverse-active');
      body.classList.add('multiverse-active');
    } else {
      html.classList.remove('multiverse-active');
      body.classList.remove('multiverse-active');
    }

    return () => {
      html.classList.remove('multiverse-active');
      body.classList.remove('multiverse-active');
    };
  }, [activeView]);

  // Keep view synchronized with browser Back / Forward navigation
  useEffect(() => {
    const syncViewWithHash = () => {
      const hash = window.location.hash;
      if (hash === '#techverse') {
        setDirectPortalUniverse('techverse');
        setActiveView('multiverse');
      } else if (hash === '#multiverse') {
        setDirectPortalUniverse(null);
        setActiveView('multiverse');
      } else {
        setDirectPortalUniverse(null);
        setActiveView('home');
      }
    };

    window.addEventListener('hashchange', syncViewWithHash);
    window.addEventListener('popstate', syncViewWithHash);
    return () => {
      window.removeEventListener('hashchange', syncViewWithHash);
      window.removeEventListener('popstate', syncViewWithHash);
    };
  }, []);

  const handleBreachPortal = useCallback(() => {
    if (transition) return;
    handlePrefetchMultiverse(true);
    pendingDirectUniverseRef.current = null;
    savedScrollYRef.current = window.scrollY;
    transitionIdRef.current += 1;
    setTransition({ id: transitionIdRef.current, direction: 'enter' });
  }, [transition, handlePrefetchMultiverse]);

  const handleEnterTechverse = useCallback(() => {
    if (transition) return;
    handlePrefetchMultiverse(false);
    pendingDirectUniverseRef.current = 'techverse';
    savedScrollYRef.current = window.scrollY;
    transitionIdRef.current += 1;
    setTransition({ id: transitionIdRef.current, direction: 'enter' });
  }, [transition, handlePrefetchMultiverse]);

  const handleReturnHome = useCallback((options?: { scrollToHero?: boolean }) => {
    if (transition) return;
    returnToHeroRef.current = Boolean(options?.scrollToHero);
    transitionIdRef.current += 1;
    setTransition({ id: transitionIdRef.current, direction: 'exit' });
  }, [transition]);

  const handleTransitionMidpoint = useCallback(() => {
    if (!transition) return;

    if (transition.direction === 'enter') {
      returnToHeroRef.current = false;
      const targetUniverse = pendingDirectUniverseRef.current;
      pendingDirectUniverseRef.current = null;
      const targetHash = targetUniverse === 'techverse' ? '#techverse' : '#multiverse';
      setDirectPortalUniverse(targetUniverse);
      if (window.location.hash !== targetHash) {
        window.history.pushState({ view: 'multiverse', universe: targetUniverse }, '', targetHash);
      }
      setActiveView('multiverse');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } else {
      const wasTechverse = window.location.hash === '#techverse';
      const goStraightToHero =
        returnToHeroRef.current || (wasTechverse && savedScrollYRef.current < 120);
      returnToHeroRef.current = false;
      if (window.location.hash === '#multiverse' || wasTechverse) {
        window.history.pushState(
          { view: 'home' },
          '',
          goStraightToHero ? '#hero' : '#portal'
        );
      }
      setDirectPortalUniverse(null);
      setActiveView('home');

      window.requestAnimationFrame(() => {
        if (goStraightToHero) {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          return;
        }
        const portalEl = document.getElementById('portal');
        if (portalEl) {
          portalEl.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'center' });
        } else if (savedScrollYRef.current > 0) {
          window.scrollTo({
            top: savedScrollYRef.current,
            behavior: 'instant' as ScrollBehavior,
          });
        }
      });
    }
  }, [transition]);

  const handleTransitionComplete = useCallback(() => {
    setTransition(null);
  }, []);

  return (
    <>
      {activeView === 'home' ? (
        <HomePage
          onBreachPortal={handleBreachPortal}
          onEnterTechverse={handleEnterTechverse}
          onPrefetchPortal={handlePrefetchMultiverse}
        />
      ) : (
        <Suspense
          fallback={
            <div className="fixed inset-0 bg-[#020409] flex items-center justify-center">
              <span className="font-['Space_Mono'] text-xs uppercase tracking-[0.28em] text-[#06b6d4]">
                Synchronizing Multiverse...
              </span>
            </div>
          }
        >
          <MultiversePage
            onReturnHome={handleReturnHome}
            initialPortalSlug={directPortalUniverse}
          />
        </Suspense>
      )}

      {/* Hyperspace Star-Warp & Event-Horizon Transition */}
      {transition && (
        <PortalTransition
          key={transition.id}
          direction={transition.direction}
          onMidpoint={handleTransitionMidpoint}
          onComplete={handleTransitionComplete}
        />
      )}

      {DebugConsole && (
        <Suspense fallback={null}>
          <DebugConsole activeView={activeView} />
        </Suspense>
      )}
    </>
  );
}