export type GalaxySpectralType = 'violet-spiral' | 'golden-core' | 'sapphire-disc' | 'rose-elliptical';

export type SpectralPaletteId = 'reference' | 'jwst-infrared' | 'ultraviolet' | 'dark-matter';

export interface GalaxyNodeData {
  id: string;
  name: string;
  designation: string;
  type: GalaxySpectralType;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  coreIntensity: number;
  hasDiffractionSpikes: boolean;
  redshift: string;
  stellarMass: string;
  haloRadius: string;
  filamentCount: number;
  description: string;
}

export interface FilamentConnection {
  id: string;
  fromId: string;
  toId: string;
  controlPoints?: [number, number, number][];
  thickness: number;
  colorTint: 'blue-gold' | 'violet-cyan' | 'warm-amber' | 'deep-blue';
  strandCount: number;
}

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  description: string;
}

export interface SimulationConfig {
  filamentFlowSpeed: number;
  galaxyRotationSpeed: number;
  bloomIntensity: number;
  filamentOpacity: number;
  starfieldDensity: number;
  explosionScale: number; // Web expansion / exploded filament layer separation
  autoCruise: boolean;
  palette: SpectralPaletteId;
}

export type UniverseSlug =
  | 'techverse'
  | 'gameverse'
  | 'vibeverse'
  | 'aiverse'
  | 'cyberverse'
  | 'humanverse'
  | 'futureverse';

export interface UniverseDestination {
  index: number; // 0..6
  number: number; // 1..7
  slug: UniverseSlug;
  nodeId: string; // Matches a real GalaxyNodeData id in the neural web
  name: string;
  shortLabel: string;
  objectLabel: string; // Central hero cosmic object the camera plunges inside
  accentHex: string;
  primaryColor: number;
  secondaryColor: number;
  nebulaTint: number;
  interiorBgHex: number; // Matching ambient/fog backdrop color inside the universe
  heroType:
    | 'techverse-nexus'
    | 'gameverse-arena'
    | 'vibeverse-soundstage'
    | 'aiverse-synapse'
    | 'cyberverse-fortress'
    | 'humanverse-metropolis'
    | 'futureverse-solarpunk';
  highlights: string;
}


