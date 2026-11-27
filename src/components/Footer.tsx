import React from 'react';
import { ArrowUp, Instagram } from 'lucide-react';

export const Footer: React.FC = () => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-[#06b6d4]/30 bg-[#04070e]/95 relative z-10 py-12 px-4 sm:px-8 lg:px-16">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
        
        {/* Left: Brand & Institution */}
        <div className="text-center md:text-left space-y-2">
          <span className="font-['Orbitron'] font-bold text-base text-white tracking-widest block">
            MULTIVERSE 404
          </span>
          <p className="font-['Plus_Jakarta_Sans'] text-xs text-[#94a3b8] max-w-sm leading-relaxed">
            The official annual technology symposium presented by BitCa v2.4. Department of Computer Applications, K.C. College, HSNC University.
          </p>
          <p className="font-['Space_Mono'] text-[11px] text-[#94a3b8]/70">
            © 2026 BitCa v2.4 Tech Club. All dimensions reserved.
          </p>
        </div>

        {/* Center: Navigation Mirror */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-['Space_Mono'] text-[#94a3b8]">
          <a href="#hero" className="hover:text-white transition-colors">
            ORIGIN
          </a>
          <a href="#about" className="hover:text-white transition-colors">
            ABOUT BitCa v2.4
          </a>
          <a href="#people" className="hover:text-white transition-colors">
            THE ARCHITECTS
          </a>
          <a href="#portal" className="hover:text-[#06b6d4] transition-colors">
            PORTAL
          </a>
        </div>

        {/* Right: Instagram & Back to Top */}
        <div className="flex items-center gap-3">
          <a
            href="https://www.instagram.com/bitcav2.4?vrfl=aWViamY2ZmQzb2xv"
            target="_blank"
            rel="noopener noreferrer"
            className="p-2.5 rounded-xl bg-black/80 border border-[#06b6d4]/30 text-[#94a3b8] hover:text-white hover:border-[#06b6d4]/70 transition-colors"
            aria-label="Instagram"
          >
            <Instagram className="w-4 h-4" />
          </a>

          <button
            onClick={scrollToTop}
            type="button"
            className="p-2.5 rounded-xl bg-black/80 border border-[#06b6d4]/30 text-[#94a3b8] hover:text-white hover:border-[#06b6d4]/70 transition-colors cursor-pointer"
            title="Scroll to dimension origin"
            aria-label="Scroll to top"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>

      </div>
    </footer>
  );
};
