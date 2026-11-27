import React, { useEffect, useRef } from 'react';

export type PortalTransitionDirection = 'enter' | 'exit';

interface PortalTransitionProps {
  direction: PortalTransitionDirection;
  onMidpoint: () => void;
  onComplete: () => void;
}

interface WarpStar {
  x: number;
  y: number;
  z: number;
  prevZ: number;
  size: number;
  color: string;
  alpha: number;
}

const STAR_COLORS = ['#ffffff', '#e0f2fe', '#bae6fd', '#67e8f9', '#fef3c7'];

function easeInExpo(t: number): number {
  return t <= 0 ? 0 : Math.pow(2, 10 * t - 10);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const PortalTransition: React.FC<PortalTransitionProps> = ({
  direction,
  onMidpoint,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onMidpointRef = useRef(onMidpoint);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onMidpointRef.current = onMidpoint;
    onCompleteRef.current = onComplete;
  }, [onMidpoint, onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const totalDuration = reducedMotion ? 220 : direction === 'enter' ? 540 : 440;
    const midpointMs = reducedMotion ? 110 : direction === 'enter' ? 175 : 150;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const starCount = reducedMotion ? 0 : direction === 'enter' ? 140 : 80;
    const stars: WarpStar[] = [];
    const maxDepth = 1200;

    for (let i = 0; i < starCount; i++) {
      // Avoid spawning right on the dead center pixel so streaks radiate cleanly
      const angle = Math.random() * Math.PI * 2;
      const radius = 32 + Math.pow(Math.random(), 0.72) * Math.max(width, height) * 0.95;
      const z = 40 + Math.random() * (maxDepth - 40);
      stars.push({
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z,
        prevZ: z,
        size: 0.75 + Math.random() * 1.45,
        color: STAR_COLORS[i % STAR_COLORS.length],
        alpha: 0.45 + Math.random() * 0.55,
      });
    }

    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;
    let midpointFired = false;
    let finished = false;

    const render = (now: number) => {
      if (!startTime) {
        startTime = now;
        lastTime = now;
      }

      const elapsed = now - startTime;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!midpointFired && elapsed >= midpointMs) {
        midpointFired = true;
        onMidpointRef.current();
      }

      const progress = Math.min(1, elapsed / totalDuration);
      const midRatio = midpointMs / totalDuration;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxRadius = Math.hypot(cx, cy) * 1.12;

      // 1. Deep Obsidian Space Backdrop — fades cleanly to full opacity at midpoint, then dissolves smoothly
      let veilAlpha = 0;
      if (progress < midRatio) {
        const tIn = progress / midRatio;
        veilAlpha = easeInOutCubic(tIn);
      } else {
        const tOut = (progress - midRatio) / (1 - midRatio);
        const holdAdjusted = Math.max(0, (tOut - 0.06) / 0.94);
        veilAlpha = 1 - easeOutCubic(holdAdjusted);
      }

      ctx.fillStyle = `rgba(2, 4, 9, ${veilAlpha.toFixed(4)})`;
      ctx.fillRect(0, 0, width, height);

      if (!reducedMotion) {
        // 2. Precision Event-Horizon Aperture Rings (crisp 1-1.5px optical lines, zero muddy glow)
        if (direction === 'enter') {
          const ringProgress = Math.min(1, elapsed / 460);
          const ringEase = easeOutCubic(ringProgress);
          const primaryRadius = 18 + ringEase * maxRadius * 1.08;
          const secondaryRadius = 8 + easeInExpo(ringProgress * 0.92) * maxRadius * 0.95;
          const ringAlpha = Math.sin(ringProgress * Math.PI) * 0.72;

          if (ringAlpha > 0.01) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, primaryRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(186, 230, 253, ${(ringAlpha * 0.85).toFixed(4)})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx, cy, secondaryRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(103, 232, 249, ${(ringAlpha * 0.55).toFixed(4)})`;
            ctx.lineWidth = 1;
            ctx.stroke();

            // Subtle crisp optical crosshair ticks around the aperture during entry
            if (progress < midRatio + 0.15) {
              const tickAlpha = ringAlpha * 0.45;
              ctx.strokeStyle = `rgba(224, 242, 254, ${tickAlpha.toFixed(4)})`;
              ctx.lineWidth = 1;
              const tickLen = 14 + ringEase * 24;
              for (let k = 0; k < 4; k++) {
                const a = (k * Math.PI) / 2;
                const x1 = cx + Math.cos(a) * (primaryRadius - tickLen * 0.5);
                const y1 = cy + Math.sin(a) * (primaryRadius - tickLen * 0.5);
                const x2 = cx + Math.cos(a) * (primaryRadius + tickLen * 0.5);
                const y2 = cy + Math.sin(a) * (primaryRadius + tickLen * 0.5);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
        }

        // 3. Perspective-Projected Hyperspace Star Streaks
        // Smooth velocity bell-curve peaking cleanly at midpoint
        const speedEnvelope =
          progress < midRatio
            ? easeInExpo(progress / midRatio)
            : 1 - easeOutCubic((progress - midRatio) / (1 - midRatio));

        const baseSpeed = direction === 'enter' ? 2450 : -1500;
        const speed = baseSpeed * (0.16 + speedEnvelope * 1.15);
        const streakVisibility = Math.min(1, Math.sin(progress * Math.PI) * 1.35);

        if (streakVisibility > 0.01) {
          const focal = Math.min(width, height) * 0.62;
          ctx.lineCap = 'round';

          for (let i = 0; i < stars.length; i++) {
            const s = stars[i];
            s.prevZ = s.z;
            s.z -= speed * dt;

            if (s.z <= 12) {
              s.z = maxDepth;
              s.prevZ = maxDepth;
            } else if (s.z > maxDepth) {
              s.z = 20;
              s.prevZ = 20;
            }

            const sx = cx + (s.x / s.z) * focal;
            const sy = cy + (s.y / s.z) * focal;

            // Stretch streak slightly behind current position for crisp velocity trails
            const trailZ =
              direction === 'enter'
                ? Math.min(maxDepth, s.z + Math.abs(speed * dt) * (2.6 + speedEnvelope * 3.8))
                : Math.max(12, s.z - Math.abs(speed * dt) * (2.0 + speedEnvelope * 2.4));

            const px = cx + (s.x / trailZ) * focal;
            const py = cy + (s.y / trailZ) * focal;

            if (
              (sx < -60 || sx > width + 60 || sy < -60 || sy > height + 60) &&
              (px < -60 || px > width + 60 || py < -60 || py > height + 60)
            ) {
              continue;
            }

            const depthFactor = 1 - s.z / maxDepth;
            const lineAlpha = Math.min(1, s.alpha * streakVisibility * (0.25 + depthFactor * 0.95));
            const lineWidth = Math.max(0.6, s.size * (0.45 + depthFactor * 1.1));

            ctx.globalAlpha = lineAlpha;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = lineWidth;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(sx, sy);
            ctx.stroke();
          }

          ctx.globalAlpha = 1;
        }
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(render);
      } else if (!finished) {
        finished = true;
        onCompleteRef.current();
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [direction]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] block"
    />
  );
};
