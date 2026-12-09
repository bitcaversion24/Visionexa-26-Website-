import React, { useEffect, useRef } from 'react';

export const AboutBitCA: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const logoWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const logoWrapper = logoWrapperRef.current;
    const section = sectionRef.current;
    if (!logoWrapper) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      logoWrapper.style.animationPlayState = 'paused';
      return;
    }

    let isInView = false;
    const syncPlayback = () => {
      logoWrapper.style.animationPlayState = isInView && !document.hidden ? 'running' : 'paused';
    };

    let observer: IntersectionObserver | null = null;
    if (section && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          isInView = Boolean(entry?.isIntersecting);
          syncPlayback();
        },
        { threshold: 0.01 }
      );
      observer.observe(section);
    } else {
      isInView = true;
      syncPlayback();
    }

    document.addEventListener('visibilitychange', syncPlayback);

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
    };
  }, []);

  return (
    <section ref={sectionRef} id="about" className="py-24 sm:py-36 px-4 sm:px-8 lg:px-16 relative">
      <div className="max-w-7xl mx-auto">
        {/* 2-Column Center-Avoidant Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          
          {/* Left: Floating BitCA Logo directly over the cosmic background */}
          <div className="lg:col-span-5 flex justify-center lg:justify-start">
            <div
              ref={logoWrapperRef}
              className="bitca-logo-float relative w-60 sm:w-72 md:w-80 aspect-square flex items-center justify-center"
            >
              <img
                src="/bitca logo.jpeg"
                alt="BitCa v2.4"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain drop-shadow-[0_0_24px_rgba(6,182,212,0.35)]"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.dataset.fallbackApplied) return;
                  target.dataset.fallbackApplied = '1';
                  target.src = '/bitca%20logo.jpeg';
                }}
              />
            </div>
          </div>

          {/* Right: Header & Copy wrapped in dark glass panel */}
          <div className="lg:col-span-7">
            <div className="bg-[#050810]/90 border border-[#06b6d4]/30 p-6 sm:p-8 rounded-xl shadow-2xl space-y-6">
              
              <div className="space-y-2">
                <span className="font-['Space_Mono'] text-xs uppercase tracking-widest text-[#94a3b8] block">
                  DEPARTMENT OF COMPUTER APPLICATIONS
                </span>
                <h2 className="font-['Orbitron'] font-bold text-3xl sm:text-4xl text-[#ffffff] tracking-wide">
                  About BitCa v2.4
                </h2>
              </div>

              <p className="font-['Plus_Jakarta_Sans'] text-base text-white leading-relaxed">
                BitCa v2.4 is the official tech club of the Department of Computer Applications at K.C. College, under HSNC University. We are a community of passionate tech enthusiasts dedicated to exploring the ever-evolving world of technology, with a primary focus on Artificial Intelligence, emerging technologies, and hands-on technical learning.
We regularly organize interactive workshops, seminars, and events on topics like AI, Cybersecurity, Web Development, and Data Science. At BitCa v2.4, we encourage innovation and knowledge sharing to prepare students for the tech-driven future. Whether you're a beginner or an advanced learner, BitCa v2.4 is the place for you to innovate, explore, and create.
              </p>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
