import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface SponsorSlide {
  id: string;
  name: string;
  tier: string;
  tagline?: string;
  url?: string;
  cardBg?: string;
  imageClassName?: string;
  imageCrop?: {
    aspectRatio: string;
    widthPct: number;
    heightPct: number;
    leftPct: number;
    topPct: number;
    boxWidthPct?: number;
    boxClassName?: string;
  };
  image?: {
    src: string;
    srcSet?: string;
    alt?: string;
  };
  accentHex?: string;
}

export interface SponsorCoverflowProps {
  slides: SponsorSlide[];
  cardWidth?: number;
  cardHeight?: number;
  radius?: number;
  tilt?: number;
  sideTilt?: number;
  gap?: number;
  opacity?: number;
  transition?: {
    type?: string;
    duration?: number;
    delay?: number;
    ease?: number[] | 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
  };
  autoplay?: boolean;
  autoplayDirection?: 'leftToRight' | 'rightToLeft';
  showTitle?: boolean;
  className?: string;
}

// Match Originkit Coverflow Gallery physics
const PERSPECTIVE = 1600;
const SCALE_STEP = 0.16;
const MAX_VISIBLE = 2;
const DEPTH = 240;

function cssTransition(t: SponsorCoverflowProps['transition']): {
  dur: number;
  ease: string;
} {
  const dur = t && typeof t.duration === 'number' ? t.duration : 0.6;
  let ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const e = t?.ease;
  if (Array.isArray(e) && e.length === 4) {
    ease = `cubic-bezier(${e[0]}, ${e[1]}, ${e[2]}, ${e[3]})`;
  } else if (typeof e === 'string') {
    const map: Record<string, string> = {
      linear: 'linear',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
    };
    ease = map[e] || 'ease';
  }
  return { dur, ease };
}

function SponsorFallbackEmblem({ accent = '#06b6d4', index }: { accent?: string; index: number }) {
  const variant = index % 5;
  return (
    <svg
      width="72"
      height="72"
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
      className="opacity-90"
    >
      <rect
        x="6"
        y="6"
        width="60"
        height="60"
        rx="14"
        stroke={accent}
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      {variant === 0 && (
        <>
          <polygon points="36,16 54,48 18,48" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.1" />
          <circle cx="36" cy="39" r="5" fill={accent} fillOpacity="0.85" />
        </>
      )}
      {variant === 1 && (
        <>
          <rect x="22" y="22" width="28" height="28" rx="4" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.08" />
          <path d="M22 36h28M36 22v28" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />
        </>
      )}
      {variant === 2 && (
        <>
          <circle cx="36" cy="36" r="16" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.08" />
          <circle cx="36" cy="36" r="6" stroke={accent} strokeWidth="1.5" />
        </>
      )}
      {variant === 3 && (
        <>
          <polygon points="36,18 52,27 52,45 36,54 20,45 20,27" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.08" />
          <polygon points="36,27 44,36 36,45 28,36" fill={accent} fillOpacity="0.45" />
        </>
      )}
      {variant === 4 && (
        <>
          <path d="M20 46L30 24L38 40L44 30L52 46" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="30" cy="24" r="3" fill={accent} />
        </>
      )}
    </svg>
  );
}

export const SponsorCoverflow: React.FC<SponsorCoverflowProps> = ({
  slides,
  cardWidth = 360,
  cardHeight = 360,
  radius = 3,
  tilt = 12,
  sideTilt = 8,
  gap = 8,
  opacity = 60,
  transition = {
    type: 'tween',
    duration: 0.6,
    delay: 2.5,
    ease: [0.22, 1, 0.36, 1],
  },
  autoplay = true,
  autoplayDirection = 'rightToLeft',
  showTitle = true,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(1100);
  const [active, setActive] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isPageVisible, setIsPageVisible] = useState(
    typeof document === 'undefined' ? true : !document.hidden
  );
  const [reducedMotion, setReducedMotion] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const n = slides.length;
  const isStatic = n <= 1;

  // Measure container width so coverflow scales seamlessly on mobile and desktop
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure, { passive: true });
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track reduced motion preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Pause autoplay when off-screen
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => setIsVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Pause autoplay when tab is hidden
  useEffect(() => {
    const sync = () => setIsPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    setActive((a) => (n === 0 ? 0 : Math.max(0, Math.min(n - 1, a))));
  }, [n]);

  const moveDur =
    transition && typeof transition.duration === 'number'
      ? transition.duration
      : 0.6;
  const lockRef = useRef(false);
  const lockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  const lock = useCallback(() => {
    lockRef.current = true;
    if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    lockTimerRef.current = window.setTimeout(
      () => {
        lockRef.current = false;
      },
      Math.max(50, moveDur * 1000)
    );
  }, [moveDur]);

  const step = useCallback(
    (dir: number) => {
      if (isStatic || lockRef.current) return;
      lock();
      setActive((a) => (((a + dir) % n) + n) % n);
    },
    [isStatic, n, lock]
  );

  const handleCardClick = useCallback(
    (i: number) => {
      if (isStatic || lockRef.current) return;
      lock();
      setActive((a) => (i === a ? (a + 1) % n : i));
    },
    [isStatic, n, lock]
  );

  // Autoplay rotation
  const delaySec =
    transition && typeof transition.delay === 'number'
      ? transition.delay
      : 2.5;
  useEffect(() => {
    if (
      isStatic ||
      !autoplay ||
      !isVisible ||
      !isPageVisible ||
      isPaused ||
      reducedMotion ||
      n < 2
    ) {
      return;
    }
    const ms = Math.max(0.6, delaySec) * 1000;
    const dir = autoplayDirection === 'leftToRight' ? -1 : 1;
    const id = window.setInterval(() => step(dir), ms);
    return () => window.clearInterval(id);
  }, [
    isStatic,
    autoplay,
    isVisible,
    isPageVisible,
    isPaused,
    reducedMotion,
    autoplayDirection,
    delaySec,
    n,
    step,
  ]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      }
    },
    [step]
  );

  if (n === 0) return null;

  // Responsive card dimensions and spacing derived from container width
  const responsiveW = Math.round(Math.min(cardWidth, Math.max(220, containerWidth - 56)));
  const scaleFactor = responsiveW / cardWidth;
  const responsiveH = Math.round(cardHeight * scaleFactor);
  const effectiveGapPx = gap * 30 * Math.max(0.55, scaleFactor);

  const { dur, ease } = cssTransition(transition);
  const effectiveDur = reducedMotion ? 0.01 : dur;
  const transitionCss = `transform ${effectiveDur}s ${ease}, opacity ${effectiveDur}s ${ease}`;

  // Radius scale 0–20 matching Originkit Coverflow Gallery
  const effectiveRadius =
    (Math.max(0, Math.min(20, radius)) / 20) *
    (Math.min(responsiveW, responsiveH) / 2);

  // Inactive overlay dimming (100% opacity = no dim, 0% = blacked out)
  const dim = 1 - Math.max(0, Math.min(100, opacity)) / 100;
  const activeSlide = slides[active];

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="group"
      aria-roledescription="carousel"
      aria-label="Sponsors showcase"
      onKeyDown={isStatic ? undefined : onKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`relative w-full overflow-hidden select-none flex flex-col items-center focus:outline-none ${className}`}
    >
      {/* 3D Perspective Stage */}
      <div
        className="relative w-full flex items-center justify-center"
        style={{
          height: `${responsiveH + Math.round(76 * Math.max(0.8, scaleFactor))}px`,
          perspective: `${PERSPECTIVE}px`,
        }}
      >
        <div
          className="relative"
          style={{
            width: `${responsiveW}px`,
            height: `${responsiveH}px`,
            transformStyle: 'preserve-3d',
          }}
        >
          {slides.map((slide, i) => {
            let rel = i - active;
            if (rel > n / 2) rel -= n;
            if (rel < -n / 2) rel += n;

            const ax = Math.abs(rel);
            const visible = ax <= MAX_VISIBLE;
            const isActive = rel === 0;
            const sc = Math.max(0.4, 1 - ax * SCALE_STEP);
            const tx = rel * effectiveGapPx;
            const tz = -ax * DEPTH * Math.max(0.65, scaleFactor);
            const ry = -rel * tilt;
            const rz = rel * sideTilt;
            const accent = slide.accentHex || '#06b6d4';
            const src = slide.image?.src || '';
            const showImage = Boolean(src) && !brokenImages[slide.id];

            return (
              <div
                key={slide.id}
                role="button"
                tabIndex={visible ? 0 : -1}
                onClick={() => handleCardClick(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardClick(i);
                  }
                }}
                aria-label={`${slide.name} — ${slide.tier}`}
                aria-hidden={!visible}
                className={`absolute left-1/2 top-1/2 overflow-hidden border bg-[#060b16] focus-visible:outline-2 focus-visible:outline-[#06b6d4] ${
                  isActive
                    ? 'border-[#06b6d4]/70 shadow-[0_18px_48px_rgba(0,0,0,0.68),0_0_32px_rgba(6,182,212,0.18)]'
                    : 'border-[#06b6d4]/25 shadow-[0_12px_32px_rgba(0,0,0,0.55)]'
                }`}
                style={{
                  width: `${responsiveW}px`,
                  height: `${responsiveH}px`,
                  borderRadius: `${effectiveRadius}px`,
                  transformStyle: 'preserve-3d',
                  transformOrigin: 'center center',
                  transform: `translate(-50%, -50%) translateX(${tx}px) translateZ(${tz}px) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sc})`,
                  transition: transitionCss,
                  opacity: visible ? 1 : 0,
                  cursor: isActive && !slide.url ? 'default' : 'pointer',
                  pointerEvents: visible && !isStatic ? 'auto' : 'none',
                }}
              >
                {showImage ? (
                  <div
                    className="absolute inset-0 flex items-center justify-center p-5 sm:p-7"
                    style={{ backgroundColor: slide.cardBg || '#070d1a' }}
                  >
                    {slide.imageCrop ? (
                      <div
                        className={`relative overflow-hidden ${slide.imageCrop.boxClassName || ''}`}
                        style={{
                          width: `${slide.imageCrop.boxWidthPct ?? 66}%`,
                          aspectRatio: slide.imageCrop.aspectRatio,
                        }}
                      >
                        <img
                          src={src}
                          srcSet={slide.image?.srcSet}
                          alt={slide.image?.alt || slide.name}
                          draggable={false}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [slide.id]: true }))
                          }
                          className="select-none pointer-events-none"
                          style={{
                            position: 'absolute',
                            width: `${slide.imageCrop.widthPct}%`,
                            height: `${slide.imageCrop.heightPct}%`,
                            left: `${slide.imageCrop.leftPct}%`,
                            top: `${slide.imageCrop.topPct}%`,
                            maxWidth: 'none',
                          }}
                        />
                      </div>
                    ) : (
                      <img
                        src={src}
                        srcSet={slide.image?.srcSet}
                        alt={slide.image?.alt || slide.name}
                        draggable={false}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [slide.id]: true }))
                        }
                        className={`w-full h-full select-none pointer-events-none ${
                          slide.imageClassName?.includes('object-') ? '' : 'object-contain'
                        } ${slide.imageClassName || ''}`}
                      />
                    )}
                  </div>
                ) : (
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-8 text-center"
                    style={{
                      background: `radial-gradient(circle at 50% 34%, ${accent}1f 0%, rgba(7,13,26,0.96) 58%, rgba(4,7,14,1) 100%)`,
                    }}
                  >
                    <SponsorFallbackEmblem accent={accent} index={i} />
                    <span
                      className="mt-5 font-['Space_Mono'] text-[11px] tracking-[0.18em] uppercase"
                      style={{ color: accent }}
                    >
                      {slide.tier}
                    </span>
                    <h3 className="mt-2 font-['Orbitron'] text-xl sm:text-2xl font-bold text-white tracking-wide leading-snug">
                      {slide.name}
                    </h3>
                    {slide.tagline && (
                      <p className="mt-2 font-['Plus_Jakarta_Sans'] text-xs sm:text-sm text-[#cbd5e1] max-w-[26ch] leading-relaxed">
                        {slide.tagline}
                      </p>
                    )}
                  </div>
                )}

                {showTitle && showImage && (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(0,0,0,0) 42%, rgba(2,6,14,0.88) 100%)',
                      }}
                    />
                    <div className="absolute left-5 right-5 bottom-5 text-left pointer-events-none">
                      <span
                        className="block font-['Space_Mono'] text-[10px] tracking-[0.16em] uppercase"
                        style={{ color: accent }}
                      >
                        {slide.tier}
                      </span>
                      <span className="mt-1 block font-['Orbitron'] text-lg font-bold text-white tracking-wide leading-tight">
                        {slide.name}
                      </span>
                    </div>
                  </>
                )}

                {/* Inactive card darkening veil matching Originkit */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-black pointer-events-none"
                  style={{
                    opacity: isActive ? 0 : dim,
                    transition: `opacity ${effectiveDur}s ${ease}`,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Active caption & navigation controls */}
      <div className="mt-2 flex flex-col items-center gap-4 z-20">
        {activeSlide && (
          <div className="text-center space-y-1">
            {activeSlide.url ? (
              <a
                href={activeSlide.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-['Orbitron'] text-lg sm:text-xl font-bold text-white tracking-wide hover:text-[#06b6d4] transition-colors underline underline-offset-4"
              >
                {activeSlide.name}
              </a>
            ) : (
              <div className="font-['Orbitron'] text-lg sm:text-xl font-bold text-white tracking-wide">
                {activeSlide.name}
              </div>
            )}
            <div
              className="font-['Space_Mono'] text-xs tracking-[0.14em] uppercase"
              style={{ color: activeSlide.accentHex || '#06b6d4' }}
            >
              {activeSlide.tier}
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => step(-1)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#050810]/90 border border-[#06b6d4]/30 text-[#94a3b8] hover:text-white hover:border-[#06b6d4]/70 transition-colors cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-[#06b6d4]"
            aria-label="Previous sponsor"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="font-['Space_Mono'] text-xs tracking-widest text-[#94a3b8] px-4 py-2.5 bg-[#050810]/90 border border-[#06b6d4]/30 rounded-xl tabular-nums">
            <span className="text-[#06b6d4] font-bold">
              {active + 1 < 10 ? `0${active + 1}` : active + 1}
            </span>
            <span className="text-white/30 mx-1.5">/</span>
            <span>{n < 10 ? `0${n}` : n}</span>
          </div>

          <button
            type="button"
            onClick={() => step(1)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#050810]/90 border border-[#06b6d4]/30 text-[#94a3b8] hover:text-white hover:border-[#06b6d4]/70 transition-colors cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-[#06b6d4]"
            aria-label="Next sponsor"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default SponsorCoverflow;
