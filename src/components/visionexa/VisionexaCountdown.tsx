import { useEffect, useMemo, useState } from 'react';

interface VisionexaCountdownProps {
  target: string | null;
}

function getRemaining(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

const pad = (value: number) => String(value).padStart(2, '0');

export default function VisionexaCountdown({ target }: VisionexaCountdownProps) {
  const targetMs = useMemo(() => {
    if (!target) return null;
    const parsed = new Date(target).getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }, [target]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (targetMs === null || Date.now() >= targetMs) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= targetMs) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  const remaining = targetMs === null
    ? { days: 0, hours: 0, minutes: 0, seconds: 0 }
    : getRemaining(targetMs - now);
  const complete = targetMs !== null && now >= targetMs;
  const dateLabel = targetMs === null
    ? 'Date to be announced'
    : new Date(targetMs).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
      });

  const units = [
    ['Days', remaining.days],
    ['Hours', remaining.hours],
    ['Minutes', remaining.minutes],
    ['Seconds', remaining.seconds],
  ] as const;

  return (
    <div className="bg-[#050810]/90 border border-[#06b6d4]/30 p-6 sm:p-8 rounded-xl shadow-2xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="font-['Space_Mono'] text-xs uppercase tracking-widest text-[#94a3b8] block">
            {complete ? 'VISIONEXA IS HERE' : 'NEXT UP'} · {dateLabel.toUpperCase()}
          </span>
          <h2 className="font-['Orbitron'] font-bold text-3xl sm:text-4xl text-white tracking-wide">
            The Countdown Is On
          </h2>
        </div>
        <p className="font-['Plus_Jakarta_Sans'] text-sm sm:text-base text-[#cbd5e1] max-w-sm leading-relaxed">
          Every second brings us closer to the next edition of Visionexa.
        </p>
      </div>

      <div
        className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4"
        role="timer"
        aria-label={`${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes and ${remaining.seconds} seconds remaining`}
      >
        {units.map(([label, value]) => (
          <div
            key={label}
            className="bg-black/70 border border-[#06b6d4]/25 rounded-xl px-4 py-5 sm:py-6 flex flex-col items-center justify-center gap-2 text-center"
          >
            <span className="font-['Orbitron'] font-bold text-3xl sm:text-5xl text-white tabular-nums tracking-tight">
              {complete ? '00' : pad(value)}
            </span>
            <span className="font-['Space_Mono'] text-[11px] uppercase tracking-widest text-[#94a3b8]">
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
