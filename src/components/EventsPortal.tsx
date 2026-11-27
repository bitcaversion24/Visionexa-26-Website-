import React, { useState, useRef, useEffect } from 'react';
import { playCyberGlitchSound } from '../utils/audio';

interface EventsPortalProps {
  soundEnabled: boolean;
  onBreachPortal?: () => void;
  onPrefetchPortal?: () => void;
}

export const EventsPortal: React.FC<EventsPortalProps> = ({
  soundEnabled,
  onBreachPortal,
  onPrefetchPortal,
}) => {
  const [clicked, setClicked] = useState(false);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  const handlePortalClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (soundEnabled) {
      playCyberGlitchSound();
    }
    setClicked(true);
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = window.setTimeout(() => setClicked(false), 800);
    onBreachPortal?.();
  };

  return (
    <section
      id="portal"
      className="py-24 sm:py-36 px-4 sm:px-8 lg:px-16 relative overflow-hidden"
    >
      <div id="events-trigger" className="absolute -top-24" />
      <div className="max-w-4xl mx-auto">
        <div className="bg-[#050810]/90 border border-[#06b6d4]/30 p-6 sm:p-10 rounded-xl shadow-2xl text-center space-y-6">
          <div className="space-y-2">
            <span className="font-['Space_Mono'] text-xs uppercase tracking-widest text-[#94a3b8] block">
              MULTIVERSE 404 · PORTAL GATEWAY
            </span>
            <h2 className="font-['Orbitron'] font-bold text-3xl sm:text-4xl text-white tracking-wide">
              Events Portal
            </h2>
          </div>

          <p className="max-w-xl mx-auto font-['Plus_Jakarta_Sans'] text-base text-white leading-relaxed">
            Prepare for dimensional convergence. Enter the Multiverse Portal to explore the seven 3D universes of Multiverse 404.
          </p>

          <div className="pt-2">
            <a
              href="#multiverse"
              onClick={handlePortalClick}
              onMouseEnter={() => {
                onPrefetchPortal?.();
                if (soundEnabled) playCyberGlitchSound();
              }}
              onFocus={() => onPrefetchPortal?.()}
              className={`inline-flex items-center justify-center px-8 sm:px-12 py-4 rounded-xl bg-black/90 border border-[#06b6d4]/50 hover:border-[#06b6d4] hover:bg-[#06b6d4]/10 hover:shadow-[0_0_24px_rgba(6,182,212,0.25)] text-white font-['Space_Mono'] font-bold text-sm sm:text-base tracking-[0.18em] uppercase whitespace-nowrap transition-all duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06b6d4]/70 ${
                clicked ? 'border-[#06b6d4] bg-[#06b6d4]/15 shadow-[0_0_28px_rgba(6,182,212,0.38)] scale-[0.98]' : ''
              }`}
              title="Enter the Multiverse Portal"
            >
              [ MULTIVERSE PORTAL ]
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
