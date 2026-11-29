import React, { useEffect, useRef } from 'react';
import BoxCarousel, { type CarouselItem } from './BoxCarousel';
import VisionexaCountdown from './VisionexaCountdown';
import { FESTIVAL_DATE } from './visionexa.config';
import './visionexa.css';

const eventImages: CarouselItem[] = [
  {
    id: 'visionexa-community',
    type: 'image',
    srcUrl: '/visionexa/visionexa-community.webp',
    alt: 'Visionexa community group portrait in the auditorium',
    objectFit: 'contain',
    objectPosition: '50% 50%',
  },
  {
    id: 'visionexa-collage-01',
    type: 'image',
    srcUrl: '/visionexa/visionexa-collage-01.webp',
    alt: 'Visionexa technical challenges, hackathon stage, and campus highlights',
    objectFit: 'contain',
    objectPosition: '50% 50%',
  },
  {
    id: 'visionexa-collage-02',
    type: 'image',
    srcUrl: '/visionexa/visionexa-collage-02.webp',
    alt: 'Visionexa cultural showcases, fashion walk, and live music performances',
    objectFit: 'contain',
    objectPosition: '50% 50%',
  },
  {
    id: 'visionexa-collage-03',
    type: 'image',
    srcUrl: '/visionexa/visionexa-collage-03.webp',
    alt: 'Visionexa gaming arenas, festival courtyard, and student moments',
    objectFit: 'contain',
    objectPosition: '50% 50%',
  },
];

export const VisionexaSections: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const computeCubeSize = () => {
    if (typeof window === 'undefined') return 360;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w < 360) return 195;
    if (w < 430) return 225;
    if (w < 600) return 260;
    if (w < 1024) return 310;
    return h < 820 ? 330 : 360;
  };

  const [cubeSize, setCubeSize] = React.useState<number>(computeCubeSize);

  useEffect(() => {
    const updateSize = () => setCubeSize(computeCubeSize());
    updateSize();
    window.addEventListener('resize', updateSize, { passive: true });
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root.classList.add('vx-ready');
    const targets = Array.from(root.querySelectorAll<HTMLElement>('.vx-reveal'));
    if (targets.length === 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-in'));
      return;
    }

    const revealInViewport = () => {
      const vh = window.innerHeight || 900;
      let remaining = 0;
      targets.forEach((el) => {
        if (el.classList.contains('is-in')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh * 0.92 && rect.bottom >= 0) {
          el.classList.add('is-in');
          observer.unobserve(el);
        } else {
          remaining++;
        }
      });
      if (remaining === 0) {
        window.removeEventListener('scroll', revealInViewport);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
        if (targets.every((el) => el.classList.contains('is-in'))) {
          window.removeEventListener('scroll', revealInViewport);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    revealInViewport();

    window.addEventListener('scroll', revealInViewport, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', revealInViewport);
    };
  }, []);

  return (
    <div ref={rootRef} className="vx-root vx-embedded">
      {/* Section One — Visionexa Countdown */}
      <section
        id="visionexa-countdown"
        className="py-16 sm:py-24 px-4 sm:px-8 lg:px-16 relative"
      >
        <div className="max-w-7xl mx-auto vx-reveal">
          <VisionexaCountdown target={FESTIVAL_DATE} />
        </div>
      </section>

      {/* Section Two — About Visionexa + 3D Gallery Cube */}
      <section
        id="visionexa-gallery"
        className="py-24 sm:py-36 px-4 sm:px-8 lg:px-16 relative"
      >
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            {/* Left: Animated 3D Photo Cube */}
            <div className="lg:col-span-5 flex justify-center lg:justify-start vx-reveal">
              <div className="vx-about__cube">
                <BoxCarousel
                  items={eventImages}
                  direction="right"
                  imageWidth={cubeSize}
                  imageHeight={cubeSize}
                  animation="autoplay"
                  dragSensitivity={5}
                  ease={{
                    duration: 1.9,
                    delay: 1.6,
                    ease: [0.44, 0, 0.56, 1],
                  }}
                />
              </div>
            </div>

            {/* Right: Header & Copy wrapped in matching About BitCA panel */}
            <div className="lg:col-span-7 vx-reveal">
              <div className="bg-[#050810]/90 border border-[#06b6d4]/30 p-6 sm:p-8 rounded-xl shadow-2xl space-y-6">
                <div className="flex items-center gap-4">
                  <img
                    src="/visionexa-emblem.webp"
                    alt="Visionexa emblem"
                    loading="lazy"
                    decoding="async"
                    className="vx-logo3d object-contain select-none"
                  />
                  <div className="space-y-2">
                    <span className="font-['Space_Mono'] text-xs uppercase tracking-widest text-[#94a3b8] block">
                      FLAGSHIP TECH FEST
                    </span>
                    <h2 className="font-['Orbitron'] font-bold text-3xl sm:text-4xl text-white tracking-wide">
                      About Visionexa
                    </h2>
                  </div>
                </div>

                <div className="space-y-4 font-['Plus_Jakarta_Sans'] text-base text-white leading-relaxed">
                  <p>
                    Visionexa is our college&rsquo;s flagship celebration of
                    innovation &mdash; a festival built to bring curious minds
                    together around the technologies shaping tomorrow and the
                    creativity that gives them meaning.
                  </p>
                  <p>
                    From hands-on technical challenges to expressive non-technical
                    showcases, Visionexa is designed so every student can find a
                    stage, a team, and a reason to build something remarkable.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default VisionexaSections;
