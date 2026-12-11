// Pooled 3D Ambient Biome, Realm, Starfall, Turning & 5-Domain Weather Particle System.
// Renders 160 camera-relative drifting 3D motes wrapped seamlessly inside a 36x20x36 box
// around the player in a single instanced billboarded draw call with zero per-frame heap
// allocations, zero BoxGeometry, zero additive whiteout (NormalBlending), and strictly
// clamped HDR (<= 1.8 RGB) for crisp, depth-layered dark-fantasy atmosphere.
import * as THREE from 'three';
import { clamp, hash01, lerp } from '../core/noise';
import { BIOME } from '../data/biomes';

export const AMBIENT_PARTICLE_COUNT = 160;
export const AMBIENT_BOX_X = 36;
export const AMBIENT_BOX_Y = 20;
export const AMBIENT_BOX_Z = 36;
export const AMBIENT_MIN_RADIUS = 2.2;
export const AMBIENT_MAX_HDR = 1.8;

const HALF_X = AMBIENT_BOX_X * 0.5;
const HALF_Y = AMBIENT_BOX_Y * 0.5;
const HALF_Z = AMBIENT_BOX_Z * 0.5;
const MIN_RADIUS_SQ = AMBIENT_MIN_RADIUS * AMBIENT_MIN_RADIUS;
const PUSH_RADIUS = AMBIENT_MIN_RADIUS + 0.06;
const TAU = Math.PI * 2;

export type AmbientPresetId =
  | 'meadow_day'
  | 'meadow_night'
  | 'desert'
  | 'snow'
  | 'swamp'
  | 'hollow'
  | 'rift'
  | 'starfall'
  | 'turning'
  | 'domain_moon'
  | 'domain_tempest'
  | 'domain_solar'
  | 'domain_glacial'
  | 'domain_void';

type RGB = readonly [number, number, number];
type Vec4Tuple = readonly [number, number, number, number];

interface AmbientPreset {
  readonly id: AmbientPresetId;
  readonly colorA: RGB;
  readonly colorB: RGB;
  readonly darkRim: RGB;
  readonly velX: number;
  readonly velY: number;
  readonly velZ: number;
  readonly swirlAmp: number;
  readonly swirlFreq: number;
  readonly turbulence: number;
  readonly orbitSpeed: number;
  readonly sizeMin: number;
  readonly sizeMax: number;
  readonly stretchA: number;
  readonly stretchB: number;
  readonly velAlign: number;
  readonly spinSpeed: number;
  readonly pulseAmp: number;
  readonly pulseFreq: number;
  readonly opacity: number;
  readonly ashMix: number;
  readonly prismatic: number;
  readonly darkCore: number;
  /** Normalized weights: [orb/wisp, diamond/petal/star, streak/needle/meteor, snowflake/crystal] */
  readonly shapeA: Vec4Tuple;
  readonly shapeB: Vec4Tuple;
}

interface MutableBlendState {
  colorA: [number, number, number];
  colorB: [number, number, number];
  darkRim: [number, number, number];
  velX: number;
  velY: number;
  velZ: number;
  swirlAmp: number;
  swirlFreq: number;
  turbulence: number;
  orbitSpeed: number;
  sizeMin: number;
  sizeMax: number;
  stretchA: number;
  stretchB: number;
  velAlign: number;
  spinSpeed: number;
  pulseAmp: number;
  pulseFreq: number;
  opacity: number;
  ashMix: number;
  prismatic: number;
  darkCore: number;
  shapeA: [number, number, number, number];
  shapeB: [number, number, number, number];
}

const PRESETS: Record<AmbientPresetId, AmbientPreset> = {
  // Overworld meadows/forests by day: warm sunlit golden pollen orbs + fluttering blossom petals
  meadow_day: {
    id: 'meadow_day',
    colorA: [1.42, 1.14, 0.48],
    colorB: [1.58, 1.38, 0.94],
    darkRim: [0.24, 0.16, 0.06],
    velX: 0.48,
    velY: 0.12,
    velZ: 0.24,
    swirlAmp: 0.62,
    swirlFreq: 0.72,
    turbulence: 0.48,
    orbitSpeed: 0.0,
    sizeMin: 0.11,
    sizeMax: 0.24,
    stretchA: 1.0,
    stretchB: 1.58,
    velAlign: 0.08,
    spinSpeed: 1.15,
    pulseAmp: 0.30,
    pulseFreq: 1.45,
    opacity: 0.72,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.0,
    shapeA: [0.72, 0.28, 0.0, 0.0],
    shapeB: [0.16, 0.84, 0.0, 0.0],
  },
  // Overworld meadows/forests by night: gentle drifting bioluminescent chartreuse & amber fireflies
  meadow_night: {
    id: 'meadow_night',
    colorA: [1.20, 1.58, 0.38],
    colorB: [1.56, 1.24, 0.34],
    darkRim: [0.05, 0.10, 0.02],
    velX: 0.16,
    velY: 0.14,
    velZ: -0.14,
    swirlAmp: 0.88,
    swirlFreq: 0.56,
    turbulence: 0.78,
    orbitSpeed: 0.0,
    sizeMin: 0.14,
    sizeMax: 0.26,
    stretchA: 1.0,
    stretchB: 1.0,
    velAlign: 0.0,
    spinSpeed: 0.45,
    pulseAmp: 0.72,
    pulseFreq: 2.25,
    opacity: 0.88,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.0,
    shapeA: [0.90, 0.10, 0.0, 0.0],
    shapeB: [0.84, 0.16, 0.0, 0.0],
  },
  // Sand Country (Desert / Savanna): sweeping ochre heat-sand dust ribbons & shimmering mirage grit
  desert: {
    id: 'desert',
    colorA: [1.34, 0.96, 0.48],
    colorB: [1.58, 1.10, 0.42],
    darkRim: [0.28, 0.15, 0.06],
    velX: 3.65,
    velY: 0.42,
    velZ: 1.35,
    swirlAmp: 0.70,
    swirlFreq: 1.15,
    turbulence: 0.58,
    orbitSpeed: 0.0,
    sizeMin: 0.14,
    sizeMax: 0.30,
    stretchA: 3.6,
    stretchB: 1.35,
    velAlign: 0.86,
    spinSpeed: 1.3,
    pulseAmp: 0.32,
    pulseFreq: 2.1,
    opacity: 0.66,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.0,
    shapeA: [0.10, 0.10, 0.80, 0.0],
    shapeB: [0.42, 0.58, 0.0, 0.0],
  },
  // Snow / Tundra / Taiga / Peaks: diagonal wind-slanted 6-point crystal snow & frost glints
  snow: {
    id: 'snow',
    colorA: [1.26, 1.42, 1.62],
    colorB: [0.92, 1.32, 1.66],
    darkRim: [0.12, 0.22, 0.36],
    velX: 1.38,
    velY: -1.52,
    velZ: 0.58,
    swirlAmp: 0.92,
    swirlFreq: 0.98,
    turbulence: 0.48,
    orbitSpeed: 0.0,
    sizeMin: 0.15,
    sizeMax: 0.31,
    stretchA: 1.0,
    stretchB: 1.12,
    velAlign: 0.10,
    spinSpeed: 1.65,
    pulseAmp: 0.28,
    pulseFreq: 2.1,
    opacity: 0.84,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.0,
    shapeA: [0.0, 0.12, 0.0, 0.88],
    shapeB: [0.0, 0.42, 0.0, 0.58],
  },
  // Marsh / Swamp: rising bioluminescent emerald-teal & lime-moss marsh spores
  swamp: {
    id: 'swamp',
    colorA: [0.38, 1.48, 1.08],
    colorB: [0.76, 1.44, 0.52],
    darkRim: [0.03, 0.14, 0.10],
    velX: 0.20,
    velY: 0.62,
    velZ: -0.16,
    swirlAmp: 0.84,
    swirlFreq: 0.64,
    turbulence: 0.72,
    orbitSpeed: 0.04,
    sizeMin: 0.15,
    sizeMax: 0.30,
    stretchA: 1.12,
    stretchB: 1.0,
    velAlign: 0.16,
    spinSpeed: 0.60,
    pulseAmp: 0.58,
    pulseFreq: 1.75,
    opacity: 0.82,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.0,
    shapeA: [0.86, 0.14, 0.0, 0.0],
    shapeB: [0.72, 0.28, 0.0, 0.0],
  },
  // The Hollows (Dim 1): rising cavern ash-embers & bioluminescent violet-teal fungal spores
  hollow: {
    id: 'hollow',
    colorA: [0.98, 0.48, 1.66],
    colorB: [0.30, 1.52, 1.44],
    darkRim: [0.09, 0.04, 0.16],
    velX: 0.24,
    velY: 0.86,
    velZ: 0.20,
    swirlAmp: 0.88,
    swirlFreq: 0.84,
    turbulence: 0.66,
    orbitSpeed: 0.08,
    sizeMin: 0.14,
    sizeMax: 0.29,
    stretchA: 1.24,
    stretchB: 1.10,
    velAlign: 0.18,
    spinSpeed: 1.05,
    pulseAmp: 0.56,
    pulseFreq: 2.05,
    opacity: 0.86,
    ashMix: 0.26,
    prismatic: 0.0,
    darkCore: 0.14,
    shapeA: [0.46, 0.54, 0.0, 0.0],
    shapeB: [0.70, 0.30, 0.0, 0.0],
  },
  // Sky Islands / The Rift (Dim 2): ascending drifting prism-motes & celestial stardust diamonds
  rift: {
    id: 'rift',
    colorA: [0.78, 1.38, 1.74],
    colorB: [1.68, 1.40, 0.66],
    darkRim: [0.10, 0.12, 0.26],
    velX: 0.34,
    velY: 0.98,
    velZ: -0.28,
    swirlAmp: 0.96,
    swirlFreq: 0.90,
    turbulence: 0.54,
    orbitSpeed: 0.16,
    sizeMin: 0.15,
    sizeMax: 0.31,
    stretchA: 1.52,
    stretchB: 1.05,
    velAlign: 0.26,
    spinSpeed: 1.75,
    pulseAmp: 0.52,
    pulseFreq: 2.75,
    opacity: 0.88,
    ashMix: 0.0,
    prismatic: 0.46,
    darkCore: 0.0,
    shapeA: [0.06, 0.94, 0.0, 0.0],
    shapeB: [0.30, 0.45, 0.0, 0.25],
  },
  // Nighttime Starfall Meteor Shower: diagonal shooting-star streaks & twinkling celestial star-motes
  starfall: {
    id: 'starfall',
    colorA: [1.68, 1.42, 0.78],
    colorB: [0.72, 1.48, 1.76],
    darkRim: [0.06, 0.09, 0.22],
    velX: 3.45,
    velY: -5.60,
    velZ: 1.55,
    swirlAmp: 0.42,
    swirlFreq: 1.20,
    turbulence: 0.32,
    orbitSpeed: 0.12,
    sizeMin: 0.15,
    sizeMax: 0.30,
    stretchA: 5.5,
    stretchB: 1.15,
    velAlign: 0.92,
    spinSpeed: 2.2,
    pulseAmp: 0.64,
    pulseFreq: 3.6,
    opacity: 0.90,
    ashMix: 0.0,
    prismatic: 0.24,
    darkCore: 0.0,
    shapeA: [0.0, 0.10, 0.90, 0.0],
    shapeB: [0.12, 0.58, 0.0, 0.30],
  },
  // The Turning (post-fracture Overworld): drifting smoldering ash & pale-violet seam sparks
  turning: {
    id: 'turning',
    colorA: [1.42, 0.96, 0.62],
    colorB: [1.12, 0.84, 1.54],
    darkRim: [0.10, 0.06, 0.12],
    velX: 0.65,
    velY: 0.68,
    velZ: -0.45,
    swirlAmp: 1.05,
    swirlFreq: 0.95,
    turbulence: 0.76,
    orbitSpeed: 0.18,
    sizeMin: 0.14,
    sizeMax: 0.29,
    stretchA: 1.55,
    stretchB: 1.18,
    velAlign: 0.28,
    spinSpeed: 1.7,
    pulseAmp: 0.48,
    pulseFreq: 2.4,
    opacity: 0.84,
    ashMix: 0.32,
    prismatic: 0.0,
    darkCore: 0.28,
    shapeA: [0.14, 0.72, 0.14, 0.0],
    shapeB: [0.35, 0.65, 0.0, 0.0],
  },
  // Domain 1 — Sundered Moon: swirling crimson-violet eclipse petals & dark-rimmed rift embers
  domain_moon: {
    id: 'domain_moon',
    colorA: [1.70, 0.24, 0.52],
    colorB: [1.26, 0.36, 1.68],
    darkRim: [0.14, 0.02, 0.10],
    velX: 1.65,
    velY: 0.88,
    velZ: -1.10,
    swirlAmp: 1.55,
    swirlFreq: 1.35,
    turbulence: 0.85,
    orbitSpeed: 0.40,
    sizeMin: 0.18,
    sizeMax: 0.34,
    stretchA: 2.0,
    stretchB: 1.35,
    velAlign: 0.38,
    spinSpeed: 2.45,
    pulseAmp: 0.48,
    pulseFreq: 2.85,
    opacity: 0.90,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.36,
    shapeA: [0.06, 0.74, 0.20, 0.0],
    shapeB: [0.38, 0.62, 0.0, 0.0],
  },
  // Domain 2 — Tempest Eye: fast slanted storm rain-streaks & crackling electric cyan sparks
  domain_tempest: {
    id: 'domain_tempest',
    colorA: [0.64, 1.26, 1.68],
    colorB: [0.46, 1.64, 1.78],
    darkRim: [0.04, 0.10, 0.22],
    velX: 5.3,
    velY: -11.6,
    velZ: 2.45,
    swirlAmp: 0.58,
    swirlFreq: 2.5,
    turbulence: 0.72,
    orbitSpeed: 0.22,
    sizeMin: 0.15,
    sizeMax: 0.28,
    stretchA: 6.6,
    stretchB: 1.75,
    velAlign: 0.96,
    spinSpeed: 3.1,
    pulseAmp: 0.62,
    pulseFreq: 7.0,
    opacity: 0.86,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.0,
    shapeA: [0.0, 0.05, 0.95, 0.0],
    shapeB: [0.08, 0.77, 0.15, 0.0],
  },
  // Domain 3 — Solar Crucible: rising volcanic cinder-ash & molten gold-orange forge embers
  domain_solar: {
    id: 'domain_solar',
    colorA: [1.76, 0.84, 0.20],
    colorB: [1.70, 1.38, 0.40],
    darkRim: [0.16, 0.04, 0.02],
    velX: 0.95,
    velY: 2.80,
    velZ: -0.65,
    swirlAmp: 1.28,
    swirlFreq: 1.48,
    turbulence: 0.92,
    orbitSpeed: 0.28,
    sizeMin: 0.16,
    sizeMax: 0.34,
    stretchA: 1.70,
    stretchB: 1.25,
    velAlign: 0.34,
    spinSpeed: 2.65,
    pulseAmp: 0.54,
    pulseFreq: 3.9,
    opacity: 0.90,
    ashMix: 0.36,
    prismatic: 0.0,
    darkCore: 0.24,
    shapeA: [0.16, 0.64, 0.20, 0.0],
    shapeB: [0.40, 0.60, 0.0, 0.0],
  },
  // Domain 4 — Glacial Abyssal Spire: swirling horizontal blizzard ice-needles & 6-point frost diamonds
  domain_glacial: {
    id: 'domain_glacial',
    colorA: [0.94, 1.50, 1.78],
    colorB: [1.34, 1.64, 1.78],
    darkRim: [0.06, 0.14, 0.28],
    velX: 8.8,
    velY: -2.25,
    velZ: 3.25,
    swirlAmp: 1.38,
    swirlFreq: 1.90,
    turbulence: 0.86,
    orbitSpeed: 0.32,
    sizeMin: 0.15,
    sizeMax: 0.30,
    stretchA: 5.4,
    stretchB: 1.22,
    velAlign: 0.88,
    spinSpeed: 2.9,
    pulseAmp: 0.42,
    pulseFreq: 3.5,
    opacity: 0.88,
    ashMix: 0.0,
    prismatic: 0.0,
    darkCore: 0.0,
    shapeA: [0.0, 0.14, 0.86, 0.0],
    shapeB: [0.0, 0.38, 0.0, 0.62],
  },
  // Domain 5 — The Astral Singularity: swirling dark-core violet-crimson rift embers & twinkling pale moonlight star-motes
  domain_void: {
    id: 'domain_void',
    colorA: [1.48, 0.22, 1.74],
    colorB: [1.36, 1.54, 1.76],
    darkRim: [0.05, 0.02, 0.10],
    velX: 0.35,
    velY: 0.78,
    velZ: -0.30,
    swirlAmp: 1.42,
    swirlFreq: 0.96,
    turbulence: 0.68,
    orbitSpeed: 0.52,
    sizeMin: 0.16,
    sizeMax: 0.34,
    stretchA: 1.72,
    stretchB: 1.08,
    velAlign: 0.26,
    spinSpeed: 2.15,
    pulseAmp: 0.66,
    pulseFreq: 3.4,
    opacity: 0.92,
    ashMix: 0.0,
    prismatic: 0.12,
    darkCore: 0.88,
    shapeA: [0.08, 0.76, 0.16, 0.0],
    shapeB: [0.14, 0.58, 0.0, 0.28],
  },
};

/**
 * Resolves the active atmosphere preset from (dim, biomeId, isNight, domainId, turning?, starfall?).
 * Boss Domains (domainId 1..5) always override dimension, biome, starfall, and turning state.
 */
export function resolveAmbientPresetId(
  dim: number,
  biomeId: number,
  isNight: boolean,
  domainId: number,
  turning = false,
  starfall = false,
): AmbientPresetId {
  if (domainId === 1) return 'domain_moon';
  if (domainId === 2) return 'domain_tempest';
  if (domainId === 3) return 'domain_solar';
  if (domainId === 4) return 'domain_glacial';
  if (domainId === 5) return 'domain_void';

  if (dim === 1 || biomeId === BIOME.hollows || biomeId === BIOME.hollows_crystal) {
    return 'hollow';
  }
  if (dim === 2 || biomeId === BIOME.rift || biomeId === BIOME.rift_shards) {
    return 'rift';
  }

  if (starfall && isNight) {
    return 'starfall';
  }
  if (turning) {
    return 'turning';
  }

  if (biomeId === BIOME.desert || biomeId === BIOME.savanna) {
    return 'desert';
  }
  if (biomeId === BIOME.taiga || biomeId === BIOME.tundra || biomeId === BIOME.peaks) {
    return 'snow';
  }
  if (biomeId === BIOME.swamp) {
    return 'swamp';
  }

  return isNight ? 'meadow_night' : 'meadow_day';
}

function wrapAxis(val: number, center: number, span: number, half: number): number {
  let d = val - center;
  if (d < -half || d >= half) {
    d = ((((d + half) % span) + span) % span) - half;
  }
  return center + d;
}

function copyPresetToState(target: MutableBlendState, p: AmbientPreset): void {
  target.colorA[0] = clamp(p.colorA[0], 0, AMBIENT_MAX_HDR);
  target.colorA[1] = clamp(p.colorA[1], 0, AMBIENT_MAX_HDR);
  target.colorA[2] = clamp(p.colorA[2], 0, AMBIENT_MAX_HDR);
  target.colorB[0] = clamp(p.colorB[0], 0, AMBIENT_MAX_HDR);
  target.colorB[1] = clamp(p.colorB[1], 0, AMBIENT_MAX_HDR);
  target.colorB[2] = clamp(p.colorB[2], 0, AMBIENT_MAX_HDR);
  target.darkRim[0] = clamp(p.darkRim[0], 0, AMBIENT_MAX_HDR);
  target.darkRim[1] = clamp(p.darkRim[1], 0, AMBIENT_MAX_HDR);
  target.darkRim[2] = clamp(p.darkRim[2], 0, AMBIENT_MAX_HDR);
  target.velX = p.velX;
  target.velY = p.velY;
  target.velZ = p.velZ;
  target.swirlAmp = p.swirlAmp;
  target.swirlFreq = p.swirlFreq;
  target.turbulence = p.turbulence;
  target.orbitSpeed = p.orbitSpeed;
  target.sizeMin = p.sizeMin;
  target.sizeMax = p.sizeMax;
  target.stretchA = p.stretchA;
  target.stretchB = p.stretchB;
  target.velAlign = p.velAlign;
  target.spinSpeed = p.spinSpeed;
  target.pulseAmp = p.pulseAmp;
  target.pulseFreq = p.pulseFreq;
  target.opacity = p.opacity;
  target.ashMix = p.ashMix;
  target.prismatic = p.prismatic;
  target.darkCore = p.darkCore;
  for (let i = 0; i < 4; i++) {
    target.shapeA[i] = p.shapeA[i];
    target.shapeB[i] = p.shapeB[i];
  }
}

function blendStateToward(state: MutableBlendState, p: AmbientPreset, k: number): void {
  state.colorA[0] = clamp(lerp(state.colorA[0], p.colorA[0], k), 0, AMBIENT_MAX_HDR);
  state.colorA[1] = clamp(lerp(state.colorA[1], p.colorA[1], k), 0, AMBIENT_MAX_HDR);
  state.colorA[2] = clamp(lerp(state.colorA[2], p.colorA[2], k), 0, AMBIENT_MAX_HDR);
  state.colorB[0] = clamp(lerp(state.colorB[0], p.colorB[0], k), 0, AMBIENT_MAX_HDR);
  state.colorB[1] = clamp(lerp(state.colorB[1], p.colorB[1], k), 0, AMBIENT_MAX_HDR);
  state.colorB[2] = clamp(lerp(state.colorB[2], p.colorB[2], k), 0, AMBIENT_MAX_HDR);
  state.darkRim[0] = clamp(lerp(state.darkRim[0], p.darkRim[0], k), 0, AMBIENT_MAX_HDR);
  state.darkRim[1] = clamp(lerp(state.darkRim[1], p.darkRim[1], k), 0, AMBIENT_MAX_HDR);
  state.darkRim[2] = clamp(lerp(state.darkRim[2], p.darkRim[2], k), 0, AMBIENT_MAX_HDR);
  state.velX = lerp(state.velX, p.velX, k);
  state.velY = lerp(state.velY, p.velY, k);
  state.velZ = lerp(state.velZ, p.velZ, k);
  state.swirlAmp = lerp(state.swirlAmp, p.swirlAmp, k);
  state.swirlFreq = lerp(state.swirlFreq, p.swirlFreq, k);
  state.turbulence = lerp(state.turbulence, p.turbulence, k);
  state.orbitSpeed = lerp(state.orbitSpeed, p.orbitSpeed, k);
  state.sizeMin = lerp(state.sizeMin, p.sizeMin, k);
  state.sizeMax = lerp(state.sizeMax, p.sizeMax, k);
  state.stretchA = lerp(state.stretchA, p.stretchA, k);
  state.stretchB = lerp(state.stretchB, p.stretchB, k);
  state.velAlign = lerp(state.velAlign, p.velAlign, k);
  state.spinSpeed = lerp(state.spinSpeed, p.spinSpeed, k);
  state.pulseAmp = lerp(state.pulseAmp, p.pulseAmp, k);
  state.pulseFreq = lerp(state.pulseFreq, p.pulseFreq, k);
  state.opacity = lerp(state.opacity, p.opacity, k);
  state.ashMix = lerp(state.ashMix, p.ashMix, k);
  state.prismatic = lerp(state.prismatic, p.prismatic, k);
  state.darkCore = lerp(state.darkCore, p.darkCore, k);
  for (let i = 0; i < 4; i++) {
    state.shapeA[i] = lerp(state.shapeA[i], p.shapeA[i], k);
    state.shapeB[i] = lerp(state.shapeB[i], p.shapeB[i], k);
  }
}

// ============================================================================
// Single-Draw-Call Instanced Billboarded Diamond / Petal / Streak / Snowflake /
// Dark-Core Rift Ember Shader
// ============================================================================

const AMBIENT_VERT = /* glsl */ `
attribute vec3 aOffset;
attribute vec3 aVel;
attribute vec4 aSeed; // x: phase [0..TAU], y: sizeFrac [0..1], z: variant (0 or 1), w: speedMul

uniform float uTime;
uniform vec3 uCenter;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec2 uSizeRange;
uniform vec2 uStretch;
uniform float uVelAlign;
uniform float uSpinSpeed;
uniform vec2 uPulse;
uniform float uOpacity;
uniform float uAshMix;
uniform float uPrismatic;
uniform float uDarkCore;
uniform vec4 uShapeA;
uniform vec4 uShapeB;

varying vec2 vUv;
varying vec3 vColor;
varying vec4 vShape;
varying float vAlpha;
varying float vDarkCore;
varying float vDepth;

void main() {
  vUv = uv;

  // Soft proximity fade inside radius 2.5 of both player center & camera + outer 36x20x36 box fade
  float dCenter = length(aOffset - uCenter);
  float dCam = length(aOffset - cameraPosition);
  float nearFade = smoothstep(1.9, 2.5, min(dCenter, dCam));
  vec3 boxNorm = abs(aOffset - uCenter) / vec3(18.0, 10.0, 18.0);
  float edgeFade = 1.0 - smoothstep(0.76, 1.0, max(boxNorm.x, max(boxNorm.y, boxNorm.z)));
  vDepth = clamp((dCam - 2.5) / 18.0, 0.0, 1.0);

  float isB = step(0.5, aSeed.z);

  // Organic per-particle twinkle / firefly / spore breathing (sharper starlight sparkle on variant B in Singularity)
  float pulseFreq = uPulse.y * (0.75 + 0.5 * aSeed.w) * mix(1.0, 1.18, isB);
  float pulseWave = 0.5 + 0.5 * sin(uTime * pulseFreq + aSeed.x * 2.0);
  float twinkle = mix(pulseWave * pulseWave, pulseWave * pulseWave * pulseWave, isB * smoothstep(0.35, 0.8, uDarkCore));
  float pulse = (1.0 - uPulse.x) + uPulse.x * twinkle;

  vShape = mix(uShapeA, uShapeB, isB);

  vec3 baseCol = mix(uColorA, uColorB, isB);

  // Domain 5 (Astral Singularity) dual violet-crimson rift embers on variant A
  float voidEmber = (1.0 - isB) * smoothstep(0.5, 0.85, uDarkCore);
  if (voidEmber > 0.001) {
    float crimsonMix = smoothstep(0.32, 0.72, fract(aSeed.x * 2.71 + aSeed.y * 1.13));
    vec3 riftCrimson = vec3(1.66, 0.20, 0.52);
    baseCol = mix(baseCol, riftCrimson, crimsonMix * voidEmber * 0.82);
  }

  // Subtle Rift / Starfall prismatic astral tint shimmer (strictly clamped <= 1.8)
  if (uPrismatic > 0.001) {
    float h = aSeed.x + uTime * 0.92;
    vec3 prism = vec3(
      0.5 + 0.5 * sin(h),
      0.5 + 0.5 * sin(h + 2.0944),
      0.5 + 0.5 * sin(h + 4.1888)
    );
    baseCol = mix(baseCol, baseCol * (0.74 + 0.44 * prism), uPrismatic);
  }

  // Volcanic / cavern / Turning charred cinder-ash fraction
  if (uAshMix > 0.001) {
    float ashFlag = 1.0 - step(uAshMix, fract(aSeed.x * 3.17));
    baseCol = mix(baseCol, vec3(0.24, 0.14, 0.12), ashFlag * 0.78);
  }
  vColor = min(baseCol * (0.86 + 0.24 * pulse), vec3(1.8));
  vDarkCore = uDarkCore * (1.0 - isB);

  // Camera-facing billboard basis extracted from viewMatrix
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  vec2 vel2d = vec2(dot(aVel, camRight), dot(aVel, camUp));
  float velLen = length(vel2d);
  float v3Len = length(aVel);
  vec2 dirVel = velLen > 0.001 ? (vel2d / velLen) : vec2(0.0, 1.0);

  float spinAng = aSeed.x + uTime * uSpinSpeed * (0.55 + 0.65 * aSeed.w) * (isB > 0.5 ? -1.0 : 1.0);
  vec2 dirSpin = vec2(cos(spinAng), sin(spinAng));

  float rawStretch = mix(uStretch.x, uStretch.y, isB);
  float streakAlign = clamp(0.28 + 0.72 * smoothstep(1.15, 2.4, rawStretch), 0.0, 1.0);
  float alignFactor = uVelAlign * streakAlign * smoothstep(0.04, 0.45, velLen);
  vec2 axisY = mix(dirSpin, dirVel, alignFactor);
  float axLen = length(axisY);
  axisY = axLen > 0.001 ? (axisY / axLen) : vec2(0.0, 1.0);
  vec2 axisX = vec2(axisY.y, -axisY.x);

  float projRatio = v3Len > 0.001 ? clamp(velLen / v3Len, 0.18, 1.0) : 1.0;
  float effStretch = mix(1.0, rawStretch, mix(1.0, projRatio, alignFactor));

  float baseSize = mix(uSizeRange.x, uSizeRange.y, aSeed.y) * (0.85 + 0.25 * pulse);
  float wSize = baseSize / sqrt(max(effStretch, 1.0));
  float hSize = baseSize * effStretch;

  vec2 local2d = axisX * (position.x * wSize) + axisY * (position.y * hSize);
  vec3 worldPos = aOffset + camRight * local2d.x + camUp * local2d.y;

  float depthAlpha = mix(1.0, 0.66, vDepth * vDepth);
  vAlpha = nearFade * edgeFade * depthAlpha * uOpacity * (0.42 + 0.58 * pulse);
  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
}
`;

const AMBIENT_FRAG = /* glsl */ `
precision highp float;

uniform vec3 uDarkRim;

varying vec2 vUv;
varying vec3 vColor;
varying vec4 vShape;
varying float vAlpha;
varying float vDarkCore;
varying float vDepth;

void main() {
  if (vAlpha < 0.008) discard;
  vec2 p = vUv * 2.0 - 1.0;
  vec2 ap = abs(p);
  float r = length(p);

  // 1. Soft luminous firefly / marsh wisp / spore orb
  float orbCore = exp(-r * r * 5.8);
  float orbHalo = smoothstep(1.0, 0.12, r) * 0.60;
  float orbMask = clamp(orbCore * 0.94 + orbHalo * 0.54, 0.0, 1.0);
  float orbHot = clamp(orbCore * 1.15, 0.0, 1.0);

  // 2. Crisp faceted 4-point diamond / astral star-mote / fluttering petal / rift shard
  float dDia = ap.x + ap.y;
  float dStar = pow(max(ap.x, 1e-4), 0.64) + pow(max(ap.y, 1e-4), 0.64);
  float diaMask = 1.0 - smoothstep(0.76, 1.0, mix(dDia, dStar, 0.38));
  float starCross = exp(-min(ap.x, ap.y) * 9.0) * (1.0 - smoothstep(0.18, 0.92, r));
  float diaHot = clamp((1.0 - smoothstep(0.14, 0.56, dDia)) + starCross * 0.35, 0.0, 1.0);

  // 3. Tapered aerodynamic streak / storm rain / blizzard ice-needle / meteor streak / dust ribbon
  float taperX = max(0.07, 1.0 - ap.y * 0.93);
  float dx = ap.x / taperX;
  float envY = 1.0 - smoothstep(0.72, 1.0, ap.y);
  float streakMask = (1.0 - smoothstep(0.38, 1.0, dx)) * envY;
  float streakHot = (1.0 - smoothstep(0.0, 0.52, dx)) * (1.0 - smoothstep(0.28, 0.94, ap.y));

  // 4. Crisp 6-point dendritic crystalline snowflake / frost diamond / 6-ray star-mote
  float ang = atan(p.y, p.x + 1e-5);
  float hex6 = abs(cos(ang * 3.0));
  float hexRad = r / (0.54 + 0.46 * pow(max(hex6, 1e-4), 2.4));
  float crystalMask = 1.0 - smoothstep(0.74, 1.0, hexRad);
  float crystalHot = clamp((1.0 - smoothstep(0.10, 0.44, r)) + (1.0 - smoothstep(0.50, 0.84, hexRad)) * 0.48, 0.0, 1.0);

  float mask = dot(vShape, vec4(orbMask, diaMask, streakMask, crystalMask));
  float hot = dot(vShape, vec4(orbHot, diaHot, streakHot, crystalHot));

  float a = clamp(mask * vAlpha, 0.0, 0.92);
  if (a < 0.01) discard;

  // Dark-rim framing + clamped HDR <= 1.8 luminous core (or dark-core void rift ember)
  float rimEdge = smoothstep(0.08, 0.46, mask);
  vec3 col = mix(uDarkRim, vColor, rimEdge);

  if (vDarkCore > 0.001) {
    // Dark-core void/rift ember: abyssal obsidian center ringed by razor-sharp HDR corona
    float coronaRing = smoothstep(0.16, 0.54, mask) * (1.0 - smoothstep(0.46, 0.86, hot));
    float coreVoid = smoothstep(0.40, 0.84, hot);
    vec3 rimGlow = min(vColor * 1.20 + vec3(0.05, 0.01, 0.06), vec3(1.8));
    vec3 darkVoid = uDarkRim * 0.35;
    vec3 riftCol = mix(col, rimGlow, coronaRing * 0.72);
    riftCol = mix(riftCol, darkVoid, coreVoid * 0.86);
    col = mix(col, riftCol, vDarkCore);
  } else {
    vec3 hotCol = min(vColor * 1.15 + vec3(0.07), vec3(1.8));
    col = mix(col, hotCol, clamp(hot, 0.0, 1.0) * 0.52);
  }

  // Subtle depth-layered atmospheric contrast softening on distant motes
  col = mix(col, mix(uDarkRim, col, 0.84), vDepth * 0.25);
  col = min(col, vec3(1.8));

  gl_FragColor = vec4(col, a);
}
`;

export class AmbientFxView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly meshObj: THREE.Mesh;

  private readonly offsets: Float32Array;
  private readonly velocities: Float32Array;
  private readonly seeds: Float32Array;
  private readonly offsetAttr: THREE.InstancedBufferAttribute;
  private readonly velAttr: THREE.InstancedBufferAttribute;

  private readonly state: MutableBlendState;
  private _presetId: AmbientPresetId = 'meadow_day';
  private initialized = false;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;
    this.group.name = 'ambientFx';

    const geo = new THREE.InstancedBufferGeometry();
    geo.instanceCount = AMBIENT_PARTICLE_COUNT;

    // Shared 4-vertex unit billboard quad (zero BoxGeometry)
    const quadPos = new Float32Array([
      -0.5, -0.5, 0,
       0.5, -0.5, 0,
       0.5,  0.5, 0,
      -0.5,  0.5, 0,
    ]);
    const quadUv = new Float32Array([
      0, 0,
      1, 0,
      1, 1,
      0, 1,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(quadPos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(quadUv, 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);

    // Pre-allocated per-instance typed buffers (zero per-frame allocations)
    this.offsets = new Float32Array(AMBIENT_PARTICLE_COUNT * 3);
    this.velocities = new Float32Array(AMBIENT_PARTICLE_COUNT * 3);
    this.seeds = new Float32Array(AMBIENT_PARTICLE_COUNT * 4);

    for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
      const i4 = i * 4;
      this.seeds[i4] = hash01(i, 1, 17, 101) * TAU;                     // phase
      this.seeds[i4 + 1] = hash01(i, 2, 31, 211);                       // sizeFrac [0..1]
      this.seeds[i4 + 2] = hash01(i, 3, 47, 307) < 0.38 ? 1.0 : 0.0;    // variant (62% A / 38% B)
      this.seeds[i4 + 3] = 0.72 + hash01(i, 4, 59, 409) * 0.60;         // speedMul [0.72..1.32]
    }

    this.offsetAttr = new THREE.InstancedBufferAttribute(this.offsets, 3);
    this.offsetAttr.setUsage(THREE.DynamicDrawUsage);
    this.velAttr = new THREE.InstancedBufferAttribute(this.velocities, 3);
    this.velAttr.setUsage(THREE.DynamicDrawUsage);
    const seedAttr = new THREE.InstancedBufferAttribute(this.seeds, 4);

    geo.setAttribute('aOffset', this.offsetAttr);
    geo.setAttribute('aVel', this.velAttr);
    geo.setAttribute('aSeed', seedAttr);
    this.geometry = geo;

    const initPreset = PRESETS.meadow_day;
    this.state = {
      colorA: [initPreset.colorA[0], initPreset.colorA[1], initPreset.colorA[2]],
      colorB: [initPreset.colorB[0], initPreset.colorB[1], initPreset.colorB[2]],
      darkRim: [initPreset.darkRim[0], initPreset.darkRim[1], initPreset.darkRim[2]],
      velX: initPreset.velX,
      velY: initPreset.velY,
      velZ: initPreset.velZ,
      swirlAmp: initPreset.swirlAmp,
      swirlFreq: initPreset.swirlFreq,
      turbulence: initPreset.turbulence,
      orbitSpeed: initPreset.orbitSpeed,
      sizeMin: initPreset.sizeMin,
      sizeMax: initPreset.sizeMax,
      stretchA: initPreset.stretchA,
      stretchB: initPreset.stretchB,
      velAlign: initPreset.velAlign,
      spinSpeed: initPreset.spinSpeed,
      pulseAmp: initPreset.pulseAmp,
      pulseFreq: initPreset.pulseFreq,
      opacity: initPreset.opacity,
      ashMix: initPreset.ashMix,
      prismatic: initPreset.prismatic,
      darkCore: initPreset.darkCore,
      shapeA: [initPreset.shapeA[0], initPreset.shapeA[1], initPreset.shapeA[2], initPreset.shapeA[3]],
      shapeB: [initPreset.shapeB[0], initPreset.shapeB[1], initPreset.shapeB[2], initPreset.shapeB[3]],
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: AMBIENT_VERT,
      fragmentShader: AMBIENT_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uCenter: { value: new THREE.Vector3(0, 0, 0) },
        uColorA: { value: new THREE.Color().setRGB(initPreset.colorA[0], initPreset.colorA[1], initPreset.colorA[2]) },
        uColorB: { value: new THREE.Color().setRGB(initPreset.colorB[0], initPreset.colorB[1], initPreset.colorB[2]) },
        uDarkRim: { value: new THREE.Color().setRGB(initPreset.darkRim[0], initPreset.darkRim[1], initPreset.darkRim[2]) },
        uSizeRange: { value: new THREE.Vector2(initPreset.sizeMin, initPreset.sizeMax) },
        uStretch: { value: new THREE.Vector2(initPreset.stretchA, initPreset.stretchB) },
        uVelAlign: { value: initPreset.velAlign },
        uSpinSpeed: { value: initPreset.spinSpeed },
        uPulse: { value: new THREE.Vector2(initPreset.pulseAmp, initPreset.pulseFreq) },
        uOpacity: { value: initPreset.opacity },
        uAshMix: { value: initPreset.ashMix },
        uPrismatic: { value: initPreset.prismatic },
        uDarkCore: { value: initPreset.darkCore },
        uShapeA: { value: new THREE.Vector4(...initPreset.shapeA) },
        uShapeB: { value: new THREE.Vector4(...initPreset.shapeB) },
      },
    });

    this.meshObj = new THREE.Mesh(this.geometry, this.material);
    this.meshObj.frustumCulled = false;
    this.meshObj.renderOrder = 6;
    this.meshObj.name = 'ambientParticles';
    this.group.add(this.meshObj);
    this.scene.add(this.group);
  }

  /** Currently targeted atmosphere preset ID. */
  get presetId(): AmbientPresetId {
    return this._presetId;
  }

  /** Number of pooled ambient motes (160). */
  get particleCount(): number {
    return AMBIENT_PARTICLE_COUNT;
  }

  /** Underlying single-draw-call instanced particle mesh. */
  get mesh(): THREE.Mesh {
    return this.meshObj;
  }

  private seedPositionsAround(px: number, py: number, pz: number): void {
    const off = this.offsets;
    for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      let dx = (hash01(i, 7, 13, 521) - 0.5) * AMBIENT_BOX_X;
      let dy = (hash01(i, 11, 19, 613) - 0.5) * AMBIENT_BOX_Y;
      let dz = (hash01(i, 13, 23, 709) - 0.5) * AMBIENT_BOX_Z;

      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < MIN_RADIUS_SQ) {
        if (d2 > 1e-6) {
          const inv = PUSH_RADIUS / Math.sqrt(d2);
          dx *= inv;
          dy *= inv;
          dz *= inv;
        } else {
          const ang = this.seeds[i * 4];
          dx = Math.cos(ang) * PUSH_RADIUS;
          dy = 0.35;
          dz = Math.sin(ang) * PUSH_RADIUS;
        }
      }

      off[i3] = px + dx;
      off[i3 + 1] = py + dy;
      off[i3 + 2] = pz + dz;
    }
  }

  update(
    dt: number,
    time: number,
    px: number,
    py: number,
    pz: number,
    dim: number,
    biomeId: number,
    isNight: boolean,
    domainId: number,
    turning = false,
    starfall = false,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;
    const cx = Number.isFinite(px) ? px : 0;
    const cy = Number.isFinite(py) ? py : 0;
    const cz = Number.isFinite(pz) ? pz : 0;

    const nextId = resolveAmbientPresetId(dim, biomeId, isNight, domainId, turning, starfall);
    const target = PRESETS[nextId];
    this._presetId = nextId;

    if (!this.initialized) {
      this.initialized = true;
      copyPresetToState(this.state, target);
      this.seedPositionsAround(cx, cy, cz);
    } else if (safeDt > 0) {
      const rate = (domainId >= 1 && domainId <= 5) ? 4.5 : (starfall && isNight ? 3.8 : 2.6);
      const k = 1 - Math.exp(-safeDt * rate);
      blendStateToward(this.state, target, k);
    }

    const st = this.state;
    const off = this.offsets;
    const vel = this.velocities;
    const seeds = this.seeds;

    const baseVx = st.velX;
    const baseVy = st.velY;
    const baseVz = st.velZ;
    const swirlAmp = st.swirlAmp;
    const swirlFreq = st.swirlFreq;
    const turb = st.turbulence;
    const orbitSpeed = st.orbitSpeed;

    for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      const phase = seeds[i4];
      const variant = seeds[i4 + 2];
      const speedMul = seeds[i4 + 3];

      // Secondary particles (star-motes/sparks/frost diamonds) drift slightly more dynamically
      const varScale = variant > 0.5 ? 1.12 : 0.94;
      const tSwirl = safeTime * swirlFreq * speedMul + phase;
      const tTurb = safeTime * 0.73 + phase * 1.7;

      let vx =
        baseVx * speedMul * varScale +
        Math.cos(tSwirl) * swirlAmp +
        Math.sin(tTurb * 1.3) * turb * 0.55;
      const vy =
        baseVy * speedMul * (variant > 0.5 ? 0.88 : 1.06) +
        Math.sin(tSwirl * 0.85 + 0.9) * swirlAmp * 0.42 +
        Math.cos(tTurb * 0.9) * turb * 0.35;
      let vz =
        baseVz * speedMul * varScale +
        Math.sin(tSwirl) * swirlAmp +
        Math.cos(tTurb * 1.15) * turb * 0.55;

      // Tangential orbital vortex swirl around player center for Domains, Rift & Starfall
      if (orbitSpeed > 0.001) {
        const relX = off[i3] - cx;
        const relZ = off[i3 + 2] - cz;
        const rHoriz = Math.hypot(relX, relZ);
        if (rHoriz > 0.5) {
          const invR = 1 / rHoriz;
          const orbitMag = orbitSpeed * (0.65 + 0.55 * speedMul) * (variant > 0.5 ? 0.85 : 1.12);
          vx += -relZ * invR * orbitMag;
          vz += relX * invR * orbitMag;
        }
      }

      let x = wrapAxis(off[i3] + vx * safeDt, cx, AMBIENT_BOX_X, HALF_X);
      let y = wrapAxis(off[i3 + 1] + vy * safeDt, cy, AMBIENT_BOX_Y, HALF_Y);
      let z = wrapAxis(off[i3 + 2] + vz * safeDt, cz, AMBIENT_BOX_Z, HALF_Z);

      // Keep every mote at least AMBIENT_MIN_RADIUS (2.2) blocks away from player center
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < MIN_RADIUS_SQ) {
        if (d2 > 1e-6) {
          const inv = PUSH_RADIUS / Math.sqrt(d2);
          x = cx + dx * inv;
          y = cy + dy * inv;
          z = cz + dz * inv;
        } else {
          x = cx + Math.cos(phase) * PUSH_RADIUS;
          y = cy + 0.35;
          z = cz + Math.sin(phase) * PUSH_RADIUS;
        }
      }

      off[i3] = x;
      off[i3 + 1] = y;
      off[i3 + 2] = z;
      vel[i3] = vx;
      vel[i3 + 1] = vy;
      vel[i3 + 2] = vz;
    }

    this.offsetAttr.needsUpdate = true;
    this.velAttr.needsUpdate = true;

    // Update shader uniforms in place (zero allocations, strictly clamped <= 1.8 HDR)
    const u = this.material.uniforms;
    u.uTime.value = safeTime;
    (u.uCenter.value as THREE.Vector3).set(cx, cy, cz);
    (u.uColorA.value as THREE.Color).setRGB(
      clamp(st.colorA[0], 0, AMBIENT_MAX_HDR),
      clamp(st.colorA[1], 0, AMBIENT_MAX_HDR),
      clamp(st.colorA[2], 0, AMBIENT_MAX_HDR),
    );
    (u.uColorB.value as THREE.Color).setRGB(
      clamp(st.colorB[0], 0, AMBIENT_MAX_HDR),
      clamp(st.colorB[1], 0, AMBIENT_MAX_HDR),
      clamp(st.colorB[2], 0, AMBIENT_MAX_HDR),
    );
    (u.uDarkRim.value as THREE.Color).setRGB(
      clamp(st.darkRim[0], 0, AMBIENT_MAX_HDR),
      clamp(st.darkRim[1], 0, AMBIENT_MAX_HDR),
      clamp(st.darkRim[2], 0, AMBIENT_MAX_HDR),
    );
    (u.uSizeRange.value as THREE.Vector2).set(st.sizeMin, st.sizeMax);
    (u.uStretch.value as THREE.Vector2).set(st.stretchA, st.stretchB);
    u.uVelAlign.value = st.velAlign;
    u.uSpinSpeed.value = st.spinSpeed;
    (u.uPulse.value as THREE.Vector2).set(st.pulseAmp, st.pulseFreq);
    u.uOpacity.value = st.opacity;
    u.uAshMix.value = st.ashMix;
    u.uPrismatic.value = st.prismatic;
    u.uDarkCore.value = st.darkCore;
    (u.uShapeA.value as THREE.Vector4).set(st.shapeA[0], st.shapeA[1], st.shapeA[2], st.shapeA[3]);
    (u.uShapeB.value as THREE.Vector4).set(st.shapeB[0], st.shapeB[1], st.shapeB[2], st.shapeB[3]);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.group);
    this.geometry.dispose();
    this.material.dispose();
  }
}
