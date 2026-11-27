import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  Sliders,
  Layers,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  CameraPreset,
  GalaxyNodeData,
  SimulationConfig,
  SpectralPaletteId,
} from '../types/cosmic';
import { CAMERA_PRESETS, GALAXY_NODES } from '../three/cosmicData';

interface ControlOverlayProps {
  config: SimulationConfig;
  selectedGalaxy: GalaxyNodeData | null;
  hoveredGalaxy: GalaxyNodeData | null;
  activePreset: CameraPreset;
  fps: number;
  audioEnabled: boolean;
  onUpdateConfig: (partial: Partial<SimulationConfig>) => void;
  onSelectPreset: (preset: CameraPreset) => void;
  onSelectGalaxy: (galaxy: GalaxyNodeData | null) => void;
  onToggleAudio: () => void;
  onReset: () => void;
}

const PALETTE_OPTIONS: { id: SpectralPaletteId; label: string; swatch: string }[] = [
  { id: 'reference', label: 'Reference Spectrum', swatch: '#a855f7' },
  { id: 'jwst-infrared', label: 'Mid-Infrared', swatch: '#f97316' },
  { id: 'ultraviolet', label: 'Lyman-Alpha UV', swatch: '#38bdf8' },
  { id: 'dark-matter', label: 'Baryon Density', swatch: '#2dd4bf' },
];

export const ControlOverlay: React.FC<ControlOverlayProps> = ({
  config,
  selectedGalaxy,
  hoveredGalaxy,
  activePreset,
  fps,
  audioEnabled,
  onUpdateConfig,
  onSelectPreset,
  onSelectGalaxy,
  onToggleAudio,
  onReset,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'camera' | 'physics' | 'spectrum'>('camera');
  const [showReferenceModal, setShowReferenceModal] = useState(false);

  // Keyboard shortcut 'H' to toggle Cinema / Zen Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') {
        setIsCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowReferenceModal(false);
        onSelectGalaxy(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelectGalaxy]);

  const inspectedNode = selectedGalaxy || hoveredGalaxy;

  const stepGalaxy = (dir: 1 | -1) => {
    if (!selectedGalaxy) {
      onSelectGalaxy(GALAXY_NODES[0]);
      return;
    }
    const idx = GALAXY_NODES.findIndex((g) => g.id === selectedGalaxy.id);
    const nextIdx = (idx + dir + GALAXY_NODES.length) % GALAXY_NODES.length;
    onSelectGalaxy(GALAXY_NODES[nextIdx]);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: Minimal Brand Title & Active Galaxy Readout (Zero Side-Panel Clutter) */}
      <header className="flex items-start justify-between gap-6">
        <div className="pointer-events-auto bg-[#070b14]/90 border border-slate-800/80 rounded-xl px-4 py-3 shadow-lg max-w-xl">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-white whitespace-nowrap">
              Laniakea Cosmic Web
            </h1>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-tabular text-xs text-slate-400 whitespace-nowrap">
              {GALAXY_NODES.length} Supercluster Nodes
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline font-mono-tabular text-xs text-sky-400 whitespace-nowrap">
              {fps} FPS
            </span>
          </div>

          {/* Unboxed Astrophysical Telemetry Line for Hovered / Selected Galaxy */}
          {inspectedNode ? (
            <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
              <span className="font-semibold text-white">{inspectedNode.name}</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-tabular text-sky-300">{inspectedNode.redshift}</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-tabular text-amber-300">{inspectedNode.stellarMass}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">Halo {inspectedNode.haloRadius}</span>
              {selectedGalaxy && (
                <button
                  onClick={() => onSelectGalaxy(null)}
                  className="ml-2 text-xs text-slate-400 hover:text-white underline cursor-pointer whitespace-nowrap"
                >
                  Release Focus
                </button>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs text-slate-400">
              Drag to orbit 360° · Scroll to fly through filaments · Click any galaxy core to inspect
            </p>
          )}
        </div>

        {/* Top-Right Reference Image Comparison Toggle */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowReferenceModal((prev) => !prev)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              showReferenceModal
                ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                : 'bg-[#070b14]/90 text-slate-200 border-slate-800/80 hover:border-slate-700 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showReferenceModal ? 'Hide Reference Picture' : 'Compare Reference'}</span>
          </button>
        </div>
      </header>

      {/* Optional Reference Picture Comparison Card (Dismissible) */}
      {showReferenceModal && (
        <div className="pointer-events-auto self-end mt-2 bg-[#070b14]/95 border border-slate-800 rounded-xl p-3 shadow-2xl w-64 sm:w-72">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-200">
              Source Reference Portrait
            </span>
            <button
              onClick={() => setShowReferenceModal(false)}
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
              aria-label="Close reference preview"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 aspect-[9/16] max-h-64 mx-auto">
            <img
              src="/assets/aistudio/image_4ea9a7c6.png"
              alt="Cosmic Web Reference Portrait"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Match View: Reference Composition</span>
            <button
              onClick={() => {
                onSelectGalaxy(null);
                onSelectPreset(CAMERA_PRESETS[0]);
              }}
              className="text-sky-400 hover:text-sky-300 font-medium cursor-pointer whitespace-nowrap"
            >
              Snap Camera
            </button>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className="pointer-events-auto mx-auto w-full transition-transform duration-200 ease-out"
        style={{
          maxWidth: 'min(920px, 94vw)',
          transform: isCollapsed ? 'translateY(calc(100% - 34px))' : 'translateY(0)',
        }}
      >
        {/* Collapse / Expand Drawer Tab */}
        <div className="flex justify-center">
          <button
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-t-lg bg-[#070b14]/95 border-t border-x border-slate-800/90 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            title="Toggle Controls (Shortcut: H)"
          >
            {isCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
                <span>Show Controls (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                <span>Hide Controls (H)</span>
              </>
            )}
          </button>
        </div>

        {/* Main Dock Surface (Solid RGBA without backdrop-filter for WebGL stability) */}
        <div className="bg-[#070b14]/95 border border-slate-800/90 rounded-2xl p-3.5 sm:p-4 shadow-2xl">
          {/* Top Row: Segmented Mode Tabs + Quick Utility Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            {/* Segmented Control Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-900/90 rounded-lg border border-slate-800/80">
              <button
                onClick={() => setActiveTab('camera')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'camera'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Camera & Nodes</span>
              </button>
              <button
                onClick={() => setActiveTab('physics')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'physics'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Kinematics & Halo</span>
              </button>
              <button
                onClick={() => setActiveTab('spectrum')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'spectrum'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Spectral Mapping</span>
              </button>
            </div>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-2">
              {/* Galaxy Tour Stepper */}
              <div className="flex items-center bg-slate-900/90 border border-slate-800/80 rounded-lg p-0.5">
                <button
                  onClick={() => stepGalaxy(-1)}
                  className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
                  title="Previous Galaxy Node"
                  aria-label="Previous Galaxy Node"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs text-slate-300 font-medium whitespace-nowrap">
                  {selectedGalaxy ? selectedGalaxy.name : 'Tour Galaxies'}
                </span>
                <button
                  onClick={() => stepGalaxy(1)}
                  className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
                  title="Next Galaxy Node"
                  aria-label="Next Galaxy Node"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Auto-Cruise Toggle */}
              <button
                onClick={() => onUpdateConfig({ autoCruise: !config.autoCruise })}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  config.autoCruise
                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50'
                    : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Orbit</span>
              </button>

              {/* Web Audio Soundscape Toggle */}
              <button
                onClick={onToggleAudio}
                className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  audioEnabled
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                    : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
                title={audioEnabled ? 'Mute Cosmic Drone' : 'Enable Cosmic Soundscape'}
                aria-label="Toggle Sound"
              >
                {audioEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Reset View */}
              <button
                onClick={onReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Reset to Reference Composition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </div>

          {/* Bottom Row: Active Tab Content */}
          <div className="pt-3">
            {activeTab === 'camera' && (
              <div className="flex flex-wrap items-center gap-2">
                {CAMERA_PRESETS.map((preset) => {
                  const isActive = !selectedGalaxy && activePreset.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => {
                        onSelectGalaxy(null);
                        onSelectPreset(preset);
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-slate-100 text-slate-950 border-white font-semibold'
                          : 'bg-slate-900/80 text-slate-300 border-slate-800/90 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'physics' && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Sheath Expansion</span>
                    <span className="font-mono-tabular text-sky-400">
                      {Math.round(config.explosionScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={config.explosionScale}
                    onChange={(e) =>
                      onUpdateConfig({ explosionScale: parseFloat(e.target.value) })
                    }
                    className="cosmic-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Filament Plasma Flow</span>
                    <span className="font-mono-tabular text-sky-400">
                      {config.filamentFlowSpeed.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={0.1}
                    value={config.filamentFlowSpeed}
                    onChange={(e) =>
                      onUpdateConfig({ filamentFlowSpeed: parseFloat(e.target.value) })
                    }
                    className="cosmic-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Galactic Disc Spin</span>
                    <span className="font-mono-tabular text-sky-400">
                      {config.galaxyRotationSpeed.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={0.1}
                    value={config.galaxyRotationSpeed}
                    onChange={(e) =>
                      onUpdateConfig({ galaxyRotationSpeed: parseFloat(e.target.value) })
                    }
                    className="cosmic-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Light & Core Intensity</span>
                    <span className="font-mono-tabular text-sky-400">
                      {Math.round(config.bloomIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1.8}
                    step={0.05}
                    value={config.bloomIntensity}
                    onChange={(e) =>
                      onUpdateConfig({ bloomIntensity: parseFloat(e.target.value) })
                    }
                    className="cosmic-slider w-full"
                  />
                </div>
              </div>
            )}

            {activeTab === 'spectrum' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {PALETTE_OPTIONS.map((p) => {
                    const isSelected = config.palette === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => onUpdateConfig({ palette: p.id })}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isSelected
                            ? 'bg-slate-100 text-slate-950 border-white font-semibold'
                            : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: p.swatch }}
                        />
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 min-w-[200px] flex-1 max-w-xs">
                  <span className="text-xs text-slate-300 whitespace-nowrap">
                    Filament Density
                  </span>
                  <input
                    type="range"
                    min={0.25}
                    max={1.6}
                    step={0.05}
                    value={config.filamentOpacity}
                    onChange={(e) =>
                      onUpdateConfig({ filamentOpacity: parseFloat(e.target.value) })
                    }
                    className="cosmic-slider flex-1"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
