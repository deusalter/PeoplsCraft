// Active mobility artifact specs shared by simulation (body, stats, movement anti-cheat) and rendering
// (3D player wings, particle wakes, grapple cable). Pure data with zero runtime dependencies.

export interface WingSpec {
  key: string;
  tier: number;          // 1..6 (higher tier wins if multiple worn)
  time: number;          // powered flight seconds before switching to slow-fall glide
  ascent: number;        // upward acceleration above gravity (blocks/s^2)
  maxVy: number;         // peak upward climb velocity (blocks/s)
  glideVy: number;       // slow-fall terminal velocity when holding Space (negative, blocks/s)
  horizMul: number;      // horizontal air-speed multiplier while flying/gliding
  hover: boolean;        // sneaking + holding Space hovers level at half fuel burn
  color: number;         // primary wing membrane / feather colour
  trim: number;          // leading edge / highlight colour
  glow: number;          // emissive intensity (0..1)
  pattern: number;       // BoxBatch procedural surface pattern (4 glow-dots, 7 weave, 8 crystal, 10 runes, 11 plumes)
  span: number;          // 3D wingspan scale multiplier (0.85..1.25)
  wakeColor: number;     // midair particle trail colour
}

export interface DashSpec {
  key: string;
  tier: number;          // 1..2
  speed: number;         // horizontal burst speed (blocks/s)
  dur: number;           // burst duration (seconds)
  cd: number;            // cooldown (seconds)
  iframe: number;        // invulnerability window on dash start (seconds)
  color: number;         // dash streak particle colour
  decoy?: boolean;       // leaves a 2.2s crystal decoy pulling hostile aggro
}

export interface GrappleSpec {
  key: string;
  tier: number;          // 1..2
  range: number;         // max latch distance (blocks)
  pullSpeed: number;     // reel-in speed (blocks/s)
  cd: number;            // cooldown between latches (seconds)
  color: number;         // cable/vine colour
  hookColor: number;     // anchor claw colour
}

export const WING_LIST: readonly WingSpec[] = [
  {
    key: 'leaf_glider', tier: 1, time: 1.2, ascent: 7.2, maxVy: 5.2, glideVy: -2.4, horizMul: 1.12, hover: false,
    color: 0x62b84a, trim: 0x9ae072, glow: 0, pattern: 7, span: 0.9, wakeColor: 0x86c653,
  },
  {
    key: 'dune_wings', tier: 2, time: 2.0, ascent: 10.5, maxVy: 6.8, glideVy: -2.1, horizMul: 1.32, hover: false,
    color: 0xe6a842, trim: 0xffd27a, glow: 0.15, pattern: 11, span: 1.0, wakeColor: 0xf4cb3a,
  },
  {
    key: 'sporeveil_wings', tier: 3, time: 2.8, ascent: 12.2, maxVy: 7.6, glideVy: -1.65, horizMul: 1.24, hover: true,
    color: 0x4ae6b8, trim: 0xc07bff, glow: 0.55, pattern: 4, span: 1.05, wakeColor: 0x8efae0,
  },
  {
    key: 'stormplume_wings', tier: 4, time: 3.4, ascent: 16.5, maxVy: 9.8, glideVy: -1.85, horizMul: 1.38, hover: false,
    color: 0x9ab6ff, trim: 0xfff3a8, glow: 0.7, pattern: 11, span: 1.12, wakeColor: 0xfff0a0,
  },
  {
    key: 'prismglass_wings', tier: 5, time: 4.2, ascent: 17.5, maxVy: 10.4, glideVy: -1.4, horizMul: 1.5, hover: true,
    color: 0xf6a0f0, trim: 0x5ab8ff, glow: 0.9, pattern: 8, span: 1.18, wakeColor: 0xf6a0f0,
  },
  {
    key: 'solar_cairn_wings', tier: 6, time: 5.5, ascent: 20.0, maxVy: 11.8, glideVy: -1.2, horizMul: 1.65, hover: true,
    color: 0xffd27a, trim: 0xffffff, glow: 1.0, pattern: 10, span: 1.26, wakeColor: 0xffd27a,
  },
];

export const DASH_LIST: readonly DashSpec[] = [
  { key: 'grit_sash', tier: 1, speed: 17, dur: 0.19, cd: 1.35, iframe: 0.22, color: 0xf6b83a },
  { key: 'eclipse_veil', tier: 2, speed: 22, dur: 0.22, cd: 0.9, iframe: 0.3, color: 0xc07bff },
  { key: 'prism_blink', tier: 3, speed: 24, dur: 0.24, cd: 0.8, iframe: 0.35, color: 0xf6a0f0, decoy: true },
];

export const GRAPPLE_LIST: readonly GrappleSpec[] = [
  { key: 'root_tether', tier: 1, range: 24, pullSpeed: 19, cd: 0.55, color: 0x6ae05a, hookColor: 0x8a5f3c },
  { key: 'prism_tether', tier: 2, range: 34, pullSpeed: 26, cd: 0.35, color: 0x5ab8ff, hookColor: 0xf6a0f0 },
];

export const WINGS = new Map<string, WingSpec>(WING_LIST.map((w) => [w.key, w]));
export const DASHES = new Map<string, DashSpec>(DASH_LIST.map((d) => [d.key, d]));
export const GRAPPLES = new Map<string, GrappleSpec>(GRAPPLE_LIST.map((g) => [g.key, g]));

export const wingOf = (key: string): WingSpec | null => WINGS.get(key) ?? null;
export const dashOf = (key: string): DashSpec | null => DASHES.get(key) ?? null;
export const grappleOf = (key: string): GrappleSpec | null => GRAPPLES.get(key) ?? null;
/** Particle tint for Spore-Wind Launch Pad updraft bursts. */
export const UPDRAFT_COLOR = 0x4ae6b8;
