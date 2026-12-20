import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { SponsorCoverflow, type SponsorSlide } from './SponsorCoverflow';

export const VISIONEXA_SPONSORS: SponsorSlide[] = [
  {
    id: 'cd',
    name: 'CD',
    tier: 'Powered By',
    cardBg: '#000000',
    accentHex: '#cbd5e1',
    image: {
      src: '/assets/aistudio/image_27d47320.png',
      alt: 'CD — Powered By',
    },
  },
  {
    id: 'hp',
    name: 'HP',
    tier: 'Associate Partner',
    cardBg: '#ffffff',
    accentHex: '#42d9ff',
    image: {
      src: '/assets/aistudio/image_c7cf4e07.png',
      alt: 'HP (Hindustan Petroleum) — Associate Partner',
    },
    imageCrop: {
      // Crop out baked-in checkerboard borders around the 336x425 blue HP card (728x508 source)
      aspectRatio: '336 / 425',
      boxWidthPct: 62,
      widthPct: (728 / 336) * 100,
      heightPct: (508 / 425) * 100,
      leftPct: (-196 / 336) * 100,
      topPct: (-42 / 425) * 100,
    },
  },
  {
    id: 'dvoc',
    name: 'DVOC Institute',
    tier: 'Education Partner',
    cardBg: '#ffffff',
    accentHex: '#fb923c',
    image: {
      src: '/assets/aistudio/image_ae58ac83.png',
      alt: 'DVOC Institute — Education Partner',
    },
  },
  {
    id: 'sairaj-sports',
    name: 'Sairaj Sports',
    tier: 'Jersey Partner',
    cardBg: '#ffffff',
    accentHex: '#fbbf24',
    image: {
      src: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_3.12.22_PM_885645d9.jpeg',
      alt: 'Sairaj Sports — Jersey Partner',
    },
  },
  {
    id: 'indianoil',
    name: 'IndianOil',
    tier: 'Sponsor',
    cardBg: '#000000',
    accentHex: '#f97316',
    image: {
      src: '/assets/aistudio/image_dd7a03a0.png',
      alt: 'IndianOil Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan outer border from 220x220 source to 160x168 inner frame
      aspectRatio: '160 / 168',
      boxWidthPct: 84,
      widthPct: (220 / 160) * 100,
      heightPct: (220 / 168) * 100,
      leftPct: (-30 / 160) * 100,
      topPct: (-26 / 168) * 100,
    },
  },
  {
    id: 'redgear',
    name: 'REDGEAR',
    tier: 'Sponsor',
    cardBg: '#000000',
    accentHex: '#ef4444',
    image: {
      src: '/assets/aistudio/image_db304a2d.png',
      alt: 'REDGEAR Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan outer border from 225x222 source to 197x95 wordmark region
      aspectRatio: '197 / 95',
      boxWidthPct: 96,
      widthPct: (225 / 197) * 100,
      heightPct: (222 / 95) * 100,
      leftPct: (-14 / 197) * 100,
      topPct: (-70 / 95) * 100,
    },
  },
  {
    id: 'zest-global-education',
    name: 'Zest Global Education',
    tier: 'Sponsor',
    cardBg: '#ffffff',
    accentHex: '#0284c7',
    image: {
      src: '/assets/aistudio/image_7bacaab3.png',
      alt: 'Zest Global Education (ZGE) Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan/black border from 220x222 source to 178x177 white canvas
      aspectRatio: '178 / 177',
      boxWidthPct: 94,
      widthPct: (220 / 178) * 100,
      heightPct: (222 / 177) * 100,
      leftPct: (-22 / 178) * 100,
      topPct: (-22 / 177) * 100,
    },
  },
  {
    id: 'jagrook-times',
    name: 'Jagrook Times',
    tier: 'Sponsor',
    cardBg: '#ffffff',
    accentHex: '#f59e0b',
    image: {
      src: '/assets/aistudio/image_041e9a87.png',
      alt: 'Jagrook Times Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan/black border from 220x220 source to 159x159 white canvas
      aspectRatio: '159 / 159',
      boxWidthPct: 94,
      widthPct: (220 / 159) * 100,
      heightPct: (220 / 159) * 100,
      leftPct: (-30 / 159) * 100,
      topPct: (-30 / 159) * 100,
    },
  },
  {
    id: 'next-gen-esports',
    name: 'Next Gen Esports 2.0',
    tier: 'Sponsor',
    cardBg: '#ffffff',
    accentHex: '#94a3b8',
    image: {
      src: '/assets/aistudio/image_2cf7b12b.png',
      alt: 'Next Gen Esports 2.0 Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan/black border from 215x216 source to 183x183 white canvas
      aspectRatio: '183 / 183',
      boxWidthPct: 94,
      widthPct: (215 / 183) * 100,
      heightPct: (216 / 183) * 100,
      leftPct: (-18 / 183) * 100,
      topPct: (-18 / 183) * 100,
    },
  },
  {
    id: 'ek-attar',
    name: 'Ek Attar',
    tier: 'Sponsor',
    cardBg: '#ffd29c',
    accentHex: '#f59e0b',
    image: {
      src: '/assets/aistudio/image_810700b4.png',
      alt: 'Ek Attar — Experience The Difference',
    },
    imageCrop: {
      // Crop cyan/black border from 215x213 source to 183x183 peach canvas
      aspectRatio: '183 / 183',
      boxWidthPct: 96,
      widthPct: (215 / 183) * 100,
      heightPct: (213 / 183) * 100,
      leftPct: (-16 / 183) * 100,
      topPct: (-16 / 183) * 100,
    },
  },
  {
    id: 'khandelwal-classes',
    name: 'Khandelwal Classes',
    tier: 'Sponsor',
    cardBg: '#f8f8f8',
    accentHex: '#ef4444',
    image: {
      src: '/assets/aistudio/image_85812ab9.png',
      alt: 'Khandelwal Classes Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan/black border from 211x212 source to circular 160x160 emblem
      aspectRatio: '160 / 160',
      boxWidthPct: 86,
      boxClassName: 'rounded-full',
      widthPct: (211 / 160) * 100,
      heightPct: (212 / 160) * 100,
      leftPct: (-26 / 160) * 100,
      topPct: (-28 / 160) * 100,
    },
  },
  {
    id: 'hamza-caterers',
    name: 'Hamza Caterers',
    tier: 'Sponsor',
    cardBg: '#fbf6e4',
    accentHex: '#0284c7',
    image: {
      src: '/assets/aistudio/image_d5b933ce.png',
      alt: 'Hamza Caterers Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan/black border from 215x213 source to 180x160 cream canvas
      aspectRatio: '180 / 160',
      boxWidthPct: 96,
      widthPct: (215 / 180) * 100,
      heightPct: (213 / 160) * 100,
      leftPct: (-16 / 180) * 100,
      topPct: (-27 / 160) * 100,
    },
  },
  {
    id: '18-productions',
    name: '18 Productions',
    tier: 'Sponsor',
    cardBg: '#ffffff',
    accentHex: '#cbd5e1',
    image: {
      src: '/assets/aistudio/image_800dd961.png',
      alt: '18 Productions Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan/black border from 212x212 source to 162x157 white canvas
      aspectRatio: '162 / 157',
      boxWidthPct: 94,
      widthPct: (212 / 162) * 100,
      heightPct: (212 / 157) * 100,
      leftPct: (-25 / 162) * 100,
      topPct: (-28 / 157) * 100,
    },
  },
  {
    id: 'merch-monk',
    name: 'Merch Monk',
    tier: 'Sponsor',
    cardBg: '#fef6ad',
    accentHex: '#f59e0b',
    image: {
      src: '/assets/aistudio/image_46de3218.png',
      alt: 'Merch Monk Sponsor Logo',
    },
    imageCrop: {
      // Crop cyan/black border from 215x215 source to 173x173 pale-yellow canvas
      aspectRatio: '173 / 173',
      boxWidthPct: 96,
      widthPct: (215 / 173) * 100,
      heightPct: (215 / 173) * 100,
      leftPct: (-21 / 173) * 100,
      topPct: (-21 / 173) * 100,
    },
  },
];

export const SponsorsSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const checkVisible = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.9 && rect.bottom >= 0) {
        setInView(true);
        return true;
      }
      return false;
    };

    if (checkVisible()) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);

    const onScroll = () => {
      if (checkVisible()) window.removeEventListener('scroll', onScroll);
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="sponsors"
      className="py-16 sm:py-24 px-4 sm:px-8 lg:px-16 relative overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[#050810]/90 border border-[#06b6d4]/30 p-6 sm:p-8 rounded-xl shadow-2xl text-center max-w-3xl mx-auto mb-10 space-y-3"
        >
          <span className="font-['Space_Mono'] text-xs tracking-widest text-[#94a3b8] block">
            VISIONEXA ’26 PARTNERS
          </span>
          <h2 className="font-['Orbitron'] font-bold text-3xl sm:text-4xl text-white tracking-wide">
            Our Sponsors
          </h2>
          <p className="font-['Plus_Jakarta_Sans'] text-base text-white leading-relaxed">
            Supporting innovation, creativity, and the Multiverse 404 experience.
          </p>
        </motion.div>

        <SponsorCoverflow
          slides={VISIONEXA_SPONSORS}
          cardWidth={360}
          cardHeight={360}
          radius={3}
          tilt={12}
          sideTilt={8}
          gap={8}
          opacity={60}
          showTitle={false}
          autoplay={true}
          autoplayDirection="rightToLeft"
          transition={{
            type: 'tween',
            duration: 0.6,
            delay: 2.5,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      </div>
    </section>
  );
};

export default SponsorsSection;
