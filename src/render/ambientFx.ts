// Pooled 3D Ambient Biome, Realm & Boss-Domain Weather Particle System.
// Renders 160 camera-relative drifting 3D motes wrapped seamlessly inside a 36x20x36 box
// around the player in a single instanced billboarded draw call with zero per-frame heap
// allocations and strictly clamped HDR (<= 1.8 RGB) for dreamy dark-fantasy atmosphere.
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
  | 'domain_moon'
  | 'domain_tempest'
  | 'domain_solar'
  | 'domain_glacial';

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
  /** Normalized weights: [orb/wisp, diamond/petal, streak/needle, snowflake/crystal] */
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
  shapeA: [number, number, number, number];
  shapeB: [number, number, number, number];
}

const PRESETS: Record<AmbientPresetId, AmbientPreset> = {
  // Overworld meadows/forests by day: warm sunlit floating golden pollen motes
  meadow_day: {
    id: 'meadow_day',
    colorA: [1.38, 1.12, 0.54],
    colorB: [1.50, 1.32, 0.80],
    darkRim: [0.24, 0.16, 0.05],
    velX: 0.42,
    velY: 0.14,
    velZ: 0.22,
    swirlAmp: 0.55,
    swirlFreq: 0.65,
    turbulence: 0.45,
    sizeMin: 0.11,
    sizeMax: 0.22,
    stretchA: 1.0,
    stretchB: 1.25,
    velAlign: 0.05,
    spinSpeed: 0.9,
    pulseAmp: 0.28,
    pulseFreq: 1.4,
    opacity: 0.68,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.65, 0.35, 0.0, 0.0],
    shapeB: [0.30, 0.70, 0.0, 0.0],
  },
  // Overworld meadows/forests by night: gentle drifting bioluminescent fireflies
  meadow_night: {
    id: 'meadow_night',
    colorA: [1.24, 1.56, 0.42],
    colorB: [1.54, 1.22, 0.36],
    darkRim: [0.06, 0.10, 0.02],
    velX: 0.16,
    velY: 0.12,
    velZ: -0.14,
    swirlAmp: 0.85,
    swirlFreq: 0.55,
    turbulence: 0.75,
    sizeMin: 0.14,
    sizeMax: 0.26,
    stretchA: 1.0,
    stretchB: 1.0,
    velAlign: 0.0,
    spinSpeed: 0.4,
    pulseAmp: 0.68,
    pulseFreq: 2.2,
    opacity: 0.86,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.92, 0.08, 0.0, 0.0],
    shapeB: [0.85, 0.15, 0.0, 0.0],
  },
  // Desert / Savanna: windblown sweeping golden dust wisps & rising heat-haze motes
  desert: {
    id: 'desert',
    colorA: [1.28, 0.96, 0.52],
    colorB: [1.54, 1.08, 0.44],
    darkRim: [0.26, 0.16, 0.07],
    velX: 3.4,
    velY: 0.38,
    velZ: 1.25,
    swirlAmp: 0.65,
    swirlFreq: 1.1,
    turbulence: 0.55,
    sizeMin: 0.14,
    sizeMax: 0.30,
    stretchA: 3.2,
    stretchB: 1.45,
    velAlign: 0.82,
    spinSpeed: 1.2,
    pulseAmp: 0.30,
    pulseFreq: 2.0,
    opacity: 0.62,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.15, 0.10, 0.75, 0.0],
    shapeB: [0.55, 0.45, 0.0, 0.0],
  },
  // Taiga / Tundra / Peaks: gently spiraling crystalline snowflakes
  snow: {
    id: 'snow',
    colorA: [1.26, 1.38, 1.56],
    colorB: [0.96, 1.28, 1.58],
    darkRim: [0.14, 0.22, 0.34],
    velX: 0.55,
    velY: -1.35,
    velZ: 0.32,
    swirlAmp: 0.95,
    swirlFreq: 0.95,
    turbulence: 0.50,
    sizeMin: 0.15,
    sizeMax: 0.30,
    stretchA: 1.0,
    stretchB: 1.05,
    velAlign: 0.0,
    spinSpeed: 1.45,
    pulseAmp: 0.22,
    pulseFreq: 1.8,
    opacity: 0.82,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.05, 0.15, 0.0, 0.80],
    shapeB: [0.05, 0.35, 0.0, 0.60],
  },
  // Swamp / Bog / Mire: rising emerald-teal marsh wisps
  swamp: {
    id: 'swamp',
    colorA: [0.42, 1.44, 1.06],
    colorB: [0.78, 1.38, 0.56],
    darkRim: [0.03, 0.14, 0.10],
    velX: 0.18,
    velY: 0.58,
    velZ: -0.15,
    swirlAmp: 0.78,
    swirlFreq: 0.62,
    turbulence: 0.68,
    sizeMin: 0.16,
    sizeMax: 0.30,
    stretchA: 1.15,
    stretchB: 1.0,
    velAlign: 0.18,
    spinSpeed: 0.55,
    pulseAmp: 0.52,
    pulseFreq: 1.65,
    opacity: 0.78,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.84, 0.16, 0.0, 0.0],
    shapeB: [0.76, 0.24, 0.0, 0.0],
  },
  // The Hollow (Dim 1): rising bioluminescent violet-teal fungal spores & glowing cave motes
  hollow: {
    id: 'hollow',
    colorA: [0.96, 0.52, 1.62],
    colorB: [0.32, 1.48, 1.42],
    darkRim: [0.08, 0.04, 0.18],
    velX: 0.22,
    velY: 0.72,
    velZ: 0.18,
    swirlAmp: 0.82,
    swirlFreq: 0.78,
    turbulence: 0.62,
    sizeMin: 0.14,
    sizeMax: 0.28,
    stretchA: 1.05,
    stretchB: 1.20,
    velAlign: 0.12,
    spinSpeed: 0.85,
    pulseAmp: 0.55,
    pulseFreq: 1.9,
    opacity: 0.84,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.78, 0.22, 0.0, 0.0],
    shapeB: [0.42, 0.58, 0.0, 0.0],
  },
  // The Islands / Rift (Dim 2): ascending prismatic astral star-shards & drifting golden stardust
  rift: {
    id: 'rift',
    colorA: [0.84, 1.34, 1.72],
    colorB: [1.68, 1.38, 0.68],
    darkRim: [0.10, 0.10, 0.22],
    velX: 0.28,
    velY: 0.96,
    velZ: -0.24,
    swirlAmp: 0.90,
    swirlFreq: 0.88,
    turbulence: 0.52,
    sizeMin: 0.15,
    sizeMax: 0.30,
    stretchA: 1.45,
    stretchB: 1.0,
    velAlign: 0.25,
    spinSpeed: 1.65,
    pulseAmp: 0.48,
    pulseFreq: 2.6,
    opacity: 0.86,
    ashMix: 0.0,
    prismatic: 0.32,
    shapeA: [0.12, 0.88, 0.0, 0.0],
    shapeB: [0.45, 0.55, 0.0, 0.0],
  },
  // Domain 1 — Sundered Moon: swirling crimson-violet eclipse petals & embers
  domain_moon: {
    id: 'domain_moon',
    colorA: [1.68, 0.26, 0.54],
    colorB: [1.24, 0.38, 1.66],
    darkRim: [0.14, 0.02, 0.10],
    velX: 1.65,
    velY: 0.85,
    velZ: -1.10,
    swirlAmp: 1.55,
    swirlFreq: 1.35,
    turbulence: 0.85,
    sizeMin: 0.18,
    sizeMax: 0.34,
    stretchA: 1.95,
    stretchB: 1.35,
    velAlign: 0.38,
    spinSpeed: 2.4,
    pulseAmp: 0.46,
    pulseFreq: 2.8,
    opacity: 0.90,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.08, 0.72, 0.20, 0.0],
    shapeB: [0.42, 0.58, 0.0, 0.0],
  },
  // Domain 2 — Tempest Eye: slanted crackling storm rain-streaks & electric cyan sparks
  domain_tempest: {
    id: 'domain_tempest',
    colorA: [0.66, 1.24, 1.64],
    colorB: [0.48, 1.62, 1.76],
    darkRim: [0.04, 0.10, 0.20],
    velX: 5.2,
    velY: -11.5,
    velZ: 2.4,
    swirlAmp: 0.55,
    swirlFreq: 2.4,
    turbulence: 0.70,
    sizeMin: 0.15,
    sizeMax: 0.28,
    stretchA: 6.4,
    stretchB: 1.8,
    velAlign: 0.96,
    spinSpeed: 3.0,
    pulseAmp: 0.58,
    pulseFreq: 6.5,
    opacity: 0.84,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.0, 0.05, 0.95, 0.0],
    shapeB: [0.10, 0.75, 0.15, 0.0],
  },
  // Domain 3 — Solar Crucible: rising volcanic cinder-ash & molten gold embers
  domain_solar: {
    id: 'domain_solar',
    colorA: [1.74, 0.84, 0.22],
    colorB: [1.68, 1.36, 0.42],
    darkRim: [0.16, 0.05, 0.02],
    velX: 0.95,
    velY: 2.65,
    velZ: -0.65,
    swirlAmp: 1.25,
    swirlFreq: 1.45,
    turbulence: 0.90,
    sizeMin: 0.16,
    sizeMax: 0.34,
    stretchA: 1.65,
    stretchB: 1.25,
    velAlign: 0.32,
    spinSpeed: 2.6,
    pulseAmp: 0.52,
    pulseFreq: 3.8,
    opacity: 0.90,
    ashMix: 0.34,
    prismatic: 0.0,
    shapeA: [0.18, 0.62, 0.20, 0.0],
    shapeB: [0.45, 0.55, 0.0, 0.0],
  },
  // Domain 4 — Glacial Spire: swirling horizontal blizzard ice-needles & frost diamonds
  domain_glacial: {
    id: 'domain_glacial',
    colorA: [0.96, 1.48, 1.76],
    colorB: [1.36, 1.62, 1.78],
    darkRim: [0.06, 0.14, 0.26],
    velX: 8.6,
    velY: -2.2,
    velZ: 3.2,
    swirlAmp: 1.35,
    swirlFreq: 1.85,
    turbulence: 0.85,
    sizeMin: 0.15,
    sizeMax: 0.30,
    stretchA: 5.2,
    stretchB: 1.25,
    velAlign: 0.88,
    spinSpeed: 2.8,
    pulseAmp: 0.40,
    pulseFreq: 3.4,
    opacity: 0.88,
    ashMix: 0.0,
    prismatic: 0.0,
    shapeA: [0.0, 0.15, 0.85, 0.0],
    shapeB: [0.0, 0.40, 0.0, 0.60],
  },
};

/**
 * Resolves the active atmosphere preset from (dim, biomeId, isNight, domainId).
 * Boss Domains (domainId 1..4) always override dimension and biome.
 */
export function resolveAmbientPresetId(
  dim: number,
  biomeId: number,
  isNight: boolean,
  domainId: number,
): AmbientPresetId {
  if (domainId === 1) return 'domain_moon';
  if (domainId === 2) return 'domain_tempest';
  if (domainId === 3) return 'domain_solar';
  if (domainId === 4) return 'domain_glacial';

  if (dim === 1 || biomeId === BIOME.hollows || biomeId === BIOME.hollows_crystal) {
    return 'hollow';
  }
  if (dim === 2 || biomeId === BIOME.rift || biomeId === BIOME.rift_shards) {
    return 'rift';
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
  for (let i = 0; i < 4; i++) {
    state.shapeA[i] = lerp(state.shapeA[i], p.shapeA[i], k);
    state.shapeB[i] = lerp(state.shapeB[i], p.shapeB[i], k);
  }
}

// ============================================================================
// Single-Draw-Call Instanced Billboarded Diamond / Petal / Streak / Snowflake Shader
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
uniform vec4 uShapeA;
uniform vec4 uShapeB;

varying vec2 vUv;
varying vec3 vColor;
varying vec4 vShape;
varying float vAlpha;

void main() {
  vUv = uv;

  // Soft proximity fade inside radius 2.5 of both player center & camera + outer 36x20x36 box fade
  float dCenter = length(aOffset - uCenter);
  float dCam = length(aOffset - cameraPosition);
  float nearFade = smoothstep(1.9, 2.5, min(dCenter, dCam));
  vec3 boxNorm = abs(aOffset - uCenter) / vec3(18.0, 10.0, 18.0);
  float edgeFade = 1.0 - smoothstep(0.76, 1.0, max(boxNorm.x, max(boxNorm.y, boxNorm.z)));

  // Organic per-particle twinkle / firefly / spore breathing
  float pulseWave = 0.5 + 0.5 * sin(uTime * uPulse.y * (0.75 + 0.5 * aSeed.w) + aSeed.x * 2.0);
  float pulse = (1.0 - uPulse.x) + uPulse.x * (pulseWave * pulseWave);

  float isB = step(0.5, aSeed.z);
  vShape = mix(uShapeA, uShapeB, isB);

  vec3 baseCol = mix(uColorA, uColorB, isB);
  // Subtle Rift prismatic astral tint shimmer (strictly clamped <= 1.8)
  if (uPrismatic > 0.001) {
    float h = aSeed.x + uTime * 0.9;
    vec3 prism = vec3(
      0.5 + 0.5 * sin(h),
      0.5 + 0.5 * sin(h + 2.0944),
      0.5 + 0.5 * sin(h + 4.1888)
    );
    baseCol = mix(baseCol, baseCol * (0.72 + 0.46 * prism), uPrismatic);
  }
  // Volcanic charred cinder-ash fraction for Solar Crucible domain
  if (uAshMix > 0.001) {
    float ashFlag = 1.0 - step(uAshMix, fract(aSeed.x * 3.17));
    baseCol = mix(baseCol, vec3(0.24, 0.14, 0.11), ashFlag * 0.78);
  }
  vColor = min(baseCol * (0.86 + 0.24 * pulse), vec3(1.8));

  // Camera-facing billboard basis extracted from viewMatrix
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  vec2 vel2d = vec2(dot(aVel, camRight), dot(aVel, camUp));
  float velLen = length(vel2d);
  float v3Len = length(aVel);
  vec2 dirVel = velLen > 0.001 ? (vel2d / velLen) : vec2(0.0, 1.0);

  float spinAng = aSeed.x + uTime * uSpinSpeed * (0.55 + 0.65 * aSeed.w) * (isB > 0.5 ? -1.0 : 1.0);
  vec2 dirSpin = vec2(cos(spinAng), sin(spinAng));

  float alignFactor = uVelAlign * smoothstep(0.04, 0.45, velLen);
  vec2 axisY = mix(dirSpin, dirVel, alignFactor);
  float axLen = length(axisY);
  axisY = axLen > 0.001 ? (axisY / axLen) : vec2(0.0, 1.0);
  vec2 axisX = vec2(axisY.y, -axisY.x);

  float rawStretch = mix(uStretch.x, uStretch.y, isB);
  float projRatio = v3Len > 0.001 ? clamp(velLen / v3Len, 0.18, 1.0) : 1.0;
  float effStretch = mix(1.0, rawStretch, mix(1.0, projRatio, alignFactor));

  float baseSize = mix(uSizeRange.x, uSizeRange.y, aSeed.y) * (0.85 + 0.25 * pulse);
  float wSize = baseSize / sqrt(max(effStretch, 1.0));
  float hSize = baseSize * effStretch;

  vec2 local2d = axisX * (position.x * wSize) + axisY * (position.y * hSize);
  vec3 worldPos = aOffset + camRight * local2d.x + camUp * local2d.y;

  vAlpha = nearFade * edgeFade * uOpacity * (0.42 + 0.58 * pulse);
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

void main() {
  if (vAlpha < 0.008) discard;
  vec2 p = vUv * 2.0 - 1.0;
  vec2 ap = abs(p);
  float r = length(p);

  // 1. Soft luminous firefly / marsh wisp / spore orb
  float orbCore = exp(-r * r * 5.6);
  float orbHalo = smoothstep(1.0, 0.10, r) * 0.62;
  float orbMask = clamp(orbCore * 0.92 + orbHalo * 0.56, 0.0, 1.0);
  float orbHot = clamp(orbCore * 1.15, 0.0, 1.0);

  // 2. Faceted 4-point diamond / astral star-shard / eclipse petal
  float dDia = ap.x + ap.y;
  float dStar = pow(max(ap.x, 1e-4), 0.68) + pow(max(ap.y, 1e-4), 0.68);
  float diaMask = 1.0 - smoothstep(0.80, 1.0, mix(dDia, dStar, 0.34));
  float diaHot = 1.0 - smoothstep(0.16, 0.58, dDia);

  // 3. Tapered aerodynamic streak / storm rain / blizzard ice-needle / dust wisp
  float taperX = max(0.08, 1.0 - ap.y * 0.92);
  float dx = ap.x / taperX;
  float envY = 1.0 - smoothstep(0.74, 1.0, ap.y);
  float streakMask = (1.0 - smoothstep(0.42, 1.0, dx)) * envY;
  float streakHot = (1.0 - smoothstep(0.0, 0.56, dx)) * (1.0 - smoothstep(0.32, 0.95, ap.y));

  // 4. 6-point crystalline snowflake / frost diamond
  float ang = atan(p.y, p.x + 1e-5);
  float hex6 = abs(cos(ang * 3.0));
  float hexRad = r / (0.58 + 0.42 * pow(max(hex6, 1e-4), 2.2));
  float crystalMask = 1.0 - smoothstep(0.78, 1.0, hexRad);
  float crystalHot = clamp((1.0 - smoothstep(0.12, 0.46, r)) + (1.0 - smoothstep(0.55, 0.85, hexRad)) * 0.45, 0.0, 1.0);

  float mask = dot(vShape, vec4(orbMask, diaMask, streakMask, crystalMask));
  float hot = dot(vShape, vec4(orbHot, diaHot, streakHot, crystalHot));

  float a = clamp(mask * vAlpha, 0.0, 0.92);
  if (a < 0.01) discard;

  // Dark-rim framing + clamped HDR <= 1.8 luminous core
  vec3 col = mix(uDarkRim, vColor, smoothstep(0.10, 0.54, mask));
  vec3 hotCol = min(vColor * 1.15 + vec3(0.08), vec3(1.8));
  col = mix(col, hotCol, clamp(hot, 0.0, 1.0) * 0.52);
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

    // Shared 4-vertex unit billboard quad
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
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;
    const cx = Number.isFinite(px) ? px : 0;
    const cy = Number.isFinite(py) ? py : 0;
    const cz = Number.isFinite(pz) ? pz : 0;

    const nextId = resolveAmbientPresetId(dim, biomeId, isNight, domainId);
    const target = PRESETS[nextId];
    this._presetId = nextId;

    if (!this.initialized) {
      this.initialized = true;
      copyPresetToState(this.state, target);
      this.seedPositionsAround(cx, cy, cz);
    } else if (safeDt > 0) {
      const rate = domainId >= 1 && domainId <= 4 ? 4.5 : 2.6;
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

    for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      const phase = seeds[i4];
      const variant = seeds[i4 + 2];
      const speedMul = seeds[i4 + 3];

      // Secondary particles (sparks/embers/frost diamonds) drift slightly more dynamically
      const varScale = variant > 0.5 ? 1.12 : 0.94;
      const tSwirl = safeTime * swirlFreq * speedMul + phase;
      const tTurb = safeTime * 0.73 + phase * 1.7;

      const vx =
        baseVx * speedMul * varScale +
        Math.cos(tSwirl) * swirlAmp +
        Math.sin(tTurb * 1.3) * turb * 0.55;
      const vy =
        baseVy * speedMul * (variant > 0.5 ? 0.88 : 1.06) +
        Math.sin(tSwirl * 0.85 + 0.9) * swirlAmp * 0.42 +
        Math.cos(tTurb * 0.9) * turb * 0.35;
      const vz =
        baseVz * speedMul * varScale +
        Math.sin(tSwirl) * swirlAmp +
        Math.cos(tTurb * 1.15) * turb * 0.55;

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
