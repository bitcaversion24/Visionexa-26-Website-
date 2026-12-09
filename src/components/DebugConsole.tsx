import { useEffect, useRef, useState } from 'react';
import { detectIOSDevice, detectSoftwareWebGL } from '../utils/webglCompat';

interface DebugEntry {
  id: number;
  ts: string;
  level: 'info' | 'warn' | 'error';
  source: string;
  message: string;
}

interface DebugConsoleProps {
  activeView: 'home' | 'multiverse';
}

const MAX_LOG_ENTRIES = 100;

function formatArg(arg: unknown): string {
  if (typeof arg === 'string') return arg;
  if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

export default function DebugConsole({ activeView }: DebugConsoleProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [logs, setLogs] = useState<DebugEntry[]>([]);
  const [stats, setStats] = useState({
    fps: 0,
    frameMs: 0,
    heapMB: null as number | null,
    domNodes: 0,
    dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    viewport:
      typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '0x0',
    ios: detectIOSDevice(),
    softwareGl: detectSoftwareWebGL(),
    lastPortalEvent: 'none',
  });

  const nextIdRef = useRef(1);
  const logsRef = useRef<DebugEntry[]>([]);

  const pushLog = (level: DebugEntry['level'], source: string, message: string) => {
    const entry: DebugEntry = {
      id: nextIdRef.current++,
      ts: new Date().toISOString().slice(11, 23),
      level,
      source,
      message: message.slice(0, 320),
    };
    const next = [...logsRef.current.slice(-(MAX_LOG_ENTRIES - 1)), entry];
    logsRef.current = next;
    setLogs(next);
  };

  useEffect(() => {
    pushLog(
      'info',
      'boot',
      `Debug active | view=${activeView} | iOS=${detectIOSDevice()} | softwareGL=${detectSoftwareWebGL()} | dpr=${window.devicePixelRatio || 1}`
    );

    const origWarn = console.warn;
    const origError = console.error;

    console.warn = (...args: unknown[]) => {
      pushLog('warn', 'console.warn', args.map(formatArg).join(' '));
      origWarn.apply(console, args);
    };

    console.error = (...args: unknown[]) => {
      pushLog('error', 'console.error', args.map(formatArg).join(' '));
      origError.apply(console, args);
    };

    const onError = (ev: Event) => {
      if (ev instanceof ErrorEvent) {
        pushLog('error', 'runtime', `${ev.message} (${ev.filename}:${ev.lineno})`);
        return;
      }
      const target = ev.target as HTMLElement | null;
      if (target && 'tagName' in target) {
        const src =
          (target as HTMLImageElement | HTMLVideoElement).currentSrc ||
          (target as HTMLImageElement | HTMLVideoElement | HTMLScriptElement).src ||
          (target as HTMLLinkElement).href ||
          'unknown';
        pushLog('error', `asset:${target.tagName.toLowerCase()}`, `Failed to load ${src}`);
      }
    };

    const onRejection = (ev: PromiseRejectionEvent) => {
      pushLog('error', 'promise', formatArg(ev.reason));
    };

    const onContextLost = () => {
      pushLog('error', 'webgl', 'WebGL context lost');
    };

    const onContextRestored = () => {
      pushLog('info', 'webgl', 'WebGL context restored');
    };

    const onCustomDebug = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string; message?: string; level?: DebugEntry['level'] }>).detail;
      if (!detail?.message) return;
      if (detail.source === 'portal') {
        setStats((prev) => ({ ...prev, lastPortalEvent: detail.message! }));
      }
      pushLog(detail.level || 'info', detail.source || 'event', detail.message);
    };

    window.addEventListener('error', onError, true);
    window.addEventListener('unhandledrejection', onRejection);
    document.addEventListener('webglcontextlost', onContextLost, true);
    document.addEventListener('webglcontextrestored', onContextRestored, true);
    window.addEventListener('visionexa-debug', onCustomDebug);

    let frames = 0;
    let accumMs = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const sample = (now: number) => {
      if (document.hidden) {
        lastTs = now;
        rafId = requestAnimationFrame(sample);
        return;
      }
      const dt = Math.min(250, Math.max(0.1, now - lastTs));
      lastTs = now;
      frames++;
      accumMs += dt;

      if (accumMs >= 500) {
        const fps = Math.round((frames * 1000) / accumMs);
        const avgMs = +(accumMs / Math.max(1, frames)).toFixed(1);
        const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
        const heapMB = mem ? +(mem.usedJSHeapSize / (1024 * 1024)).toFixed(1) : null;
        setStats((prev) => ({
          ...prev,
          fps,
          frameMs: avgMs,
          heapMB,
          domNodes: document.getElementsByTagName('*').length,
          dpr: window.devicePixelRatio || 1,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
        }));
        frames = 0;
        accumMs = 0;
      }
      rafId = requestAnimationFrame(sample);
    };
    rafId = requestAnimationFrame(sample);

    return () => {
      cancelAnimationFrame(rafId);
      console.warn = origWarn;
      console.error = origError;
      window.removeEventListener('error', onError, true);
      window.removeEventListener('unhandledrejection', onRejection);
      document.removeEventListener('webglcontextlost', onContextLost, true);
      document.removeEventListener('webglcontextrestored', onContextRestored, true);
      window.removeEventListener('visionexa-debug', onCustomDebug);
    };
  }, []);

  const handleCopy = async () => {
    const payload = {
      capturedAt: new Date().toISOString(),
      activeView,
      userAgent: navigator.userAgent,
      stats,
      logs: logsRef.current,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushLog('warn', 'debug', 'Clipboard write failed');
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-3 right-3 z-[90] px-2.5 py-1.5 rounded-lg bg-black/85 border border-cyan-400/50 text-cyan-300 font-['Space_Mono'] text-[10px] tracking-wider uppercase shadow-lg cursor-pointer"
      >
        DBG {stats.fps} FPS
      </button>
    );
  }

  return (
    <aside
      aria-label="Diagnostics Console"
      className="fixed bottom-3 right-3 z-[90] w-[min(360px,calc(100vw-24px))] rounded-xl bg-[#050a14]/92 backdrop-blur-md border border-cyan-400/35 text-white font-['Space_Mono'] text-[10px] shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-white/[0.04]">
        <span className="text-cyan-300 font-bold tracking-wider uppercase">
          Diagnostics · {activeView}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
          >
            {copied ? 'Copied' : 'Copy Debug Logs'}
          </button>
          <button
            type="button"
            onClick={() => setLogs([])}
            className="px-2 py-0.5 rounded bg-white/10 border border-white/15 text-white/75 hover:text-white cursor-pointer"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="px-1.5 py-0.5 rounded bg-white/10 text-white/75 hover:text-white cursor-pointer"
            aria-label="Minimize diagnostics"
          >
            −
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-x-2 gap-y-1 px-3 py-2 border-b border-white/10 text-[9.5px] text-white/80">
        <div>FPS: <span className="text-white">{stats.fps}</span> ({stats.frameMs}ms)</div>
        <div>Heap: <span className="text-white">{stats.heapMB !== null ? `${stats.heapMB}MB` : 'n/a'}</span></div>
        <div>DOM: <span className="text-white">{stats.domNodes}</span></div>
        <div>DPR: <span className="text-white">{stats.dpr}</span></div>
        <div>View: <span className="text-white">{stats.viewport}</span></div>
        <div>iOS/SW: <span className="text-white">{stats.ios ? 'Y' : 'N'}/{stats.softwareGl ? 'Y' : 'N'}</span></div>
        <div className="col-span-3 truncate text-cyan-200/85">
          Portal: {stats.lastPortalEvent}
        </div>
      </div>

      <div className="max-h-36 overflow-y-auto px-3 py-2 space-y-1 text-[9.5px] leading-snug">
        {logs.length === 0 ? (
          <div className="text-white/45">No diagnostic events captured.</div>
        ) : (
          logs.slice(-25).map((entry) => (
            <div
              key={entry.id}
              className={
                entry.level === 'error'
                  ? 'text-rose-300'
                  : entry.level === 'warn'
                    ? 'text-amber-300'
                    : 'text-white/80'
              }
            >
              <span className="text-white/45">{entry.ts}</span> [{entry.source}] {entry.message}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
