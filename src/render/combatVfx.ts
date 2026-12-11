// Sculpted 3D Combat VFX Engine (Wave R2):
// Zero-allocation, fully pooled 3D combat impact visuals built strictly from sculpted procedural
// BufferGeometries (ZERO BoxGeometry, ZERO AdditiveBlending, strictly clamped HDR <= 1.8 RGB
// with dark-obsidian cores + razor HDR-rimmed NormalBlending silhouettes):
//   1. `spawnParryClash(pos, normal?, accentHex?)`
//      — Razor-faceted 8-point starburst cross, twin counter-rotating beveled metallic shock rings,
//        and 10 radial velocity-stretched sculpted spark needles with exponential snap -> decel.
//   2. `spawnHitImpact(pos, dir, style)`
//      — Directional sculpted shard burst + beveled impact-fracture ring oriented along strike dir,
//        with distinct 3D silhouettes & palettes for 'melee' | 'crit' | 'void' | 'solar' | 'frost' | 'lightning'.
//   3. `spawnDodgeVortex(pos, moveDir, accentHex?)`
//      — Swept aerodynamic helical wind-ribbon torus + 8 trailing slipstream crescent shards.
//   4. `spawnGroundSlam(pos, radius, accentHex?)`
//      — Radial ring of 12 tilted faceted earthen/obsidian rock-spike wedges erupting around the
//        perimeter with glowing fissure seams + rising concentric dust/energy shockwave dome.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

export const COMBAT_VFX_MAX_HDR = 1.8;

export const DEFAULT_MAX_PARRY_CLASHES = 8;
export const DEFAULT_MAX_HIT_IMPACTS = 16;
export const DEFAULT_MAX_DODGE_VORTICES = 8;
export const DEFAULT_MAX_GROUND_SLAMS = 6;
export const DEFAULT_MAX_SPARK_NEEDLES = 128;
export const DEFAULT_MAX_HIT_SHARDS = 160;
export const DEFAULT_MAX_CRESCENT_SHARDS = 80;
export const DEFAULT_MAX_ROCK_SPIKES = 72;

export const PARRY_SPARK_COUNT = 10;
export const DODGE_CRESCENT_COUNT = 8;
export const SLAM_ROCK_SPIKE_COUNT = 12;

export type CombatHitStyle = 'melee' | 'crit' | 'void' | 'solar' | 'frost' | 'lightning';

export interface Vec3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface CombatVfxPoolOptions {
  maxParryClashes?: number;
  maxHitImpacts?: number;
  maxDodgeVortices?: number;
  maxGroundSlams?: number;
  maxSparkNeedles?: number;
  maxHitShards?: number;
  maxCrescentShards?: number;
  maxRockSpikes?: number;
}

export interface CombatVfxStats {
  parryClashes: number;
  hitImpacts: number;
  dodgeVortices: number;
  groundSlams: number;
  sparkNeedles: number;
  hitShards: number;
  crescentShards: number;
  rockSpikes: number;
  totalActive: number;
}

// ============================================================================
// 1. Math, Easing & Clamped HDR Color Helpers (Zero Allocation)
// ============================================================================

const AXIS_Z = new THREE.Vector3(0, 0, 1);

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function isValidVec3(v: Vec3Like | null | undefined): v is Vec3Like {
  return (
    v !== null &&
    v !== undefined &&
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Number.isFinite(v.z)
  );
}

function safeUnitVec(
  src: Vec3Like | null | undefined,
  fx: number,
  fy: number,
  fz: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  if (isValidVec3(src)) {
    const len = Math.hypot(src.x, src.y, src.z);
    if (len > 1e-5) {
      const inv = 1 / len;
      return out.set(src.x * inv, src.y * inv, src.z * inv);
    }
  }
  const fLen = Math.hypot(fx, fy, fz) || 1;
  return out.set(fx / fLen, fy / fLen, fz / fLen);
}

function setClampedRGB(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = COMBAT_VFX_MAX_HDR,
): void {
  const cap = clamp(finiteOr(maxVal, COMBAT_VFX_MAX_HDR), 0, COMBAT_VFX_MAX_HDR);
  target.setRGB(
    clamp(finiteOr(r, 0), 0, cap),
    clamp(finiteOr(g, 0), 0, cap),
    clamp(finiteOr(b, 0), 0, cap),
  );
}

function setDarkCore(target: THREE.Color, src: THREE.Color, tint = 0.085): void {
  setClampedRGB(
    target,
    0.022 + src.r * tint,
    0.018 + src.g * (tint * 0.86),
    0.032 + src.b * (tint * 1.15),
    0.22,
  );
}

function easeOutExpo(t: number): number {
  const u = clamp(t, 0, 1);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

function easeOutBack(t: number, overshoot = 1.85): number {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (overshoot + 1) * u * u * u + overshoot * u * u;
}

function easeInQuad(t: number): number {
  const u = clamp(t, 0, 1);
  return u * u;
}

/** Builds an orthonormal tangent basis `(right, up)` perpendicular to unit `axis`. */
function buildOrthoBasis(
  axis: THREE.Vector3,
  rightOut: THREE.Vector3,
  upOut: THREE.Vector3,
): void {
  if (Math.abs(axis.y) < 0.92) {
    rightOut.set(0, 1, 0).cross(axis).normalize();
  } else {
    rightOut.set(1, 0, 0).cross(axis).normalize();
  }
  upOut.copy(axis).cross(rightOut).normalize();
}

// ============================================================================
// 2. Hit-Impact Style Presets (Strictly Clamped <= 1.8 HDR)
// ============================================================================

interface HitStylePreset {
  readonly rimHex: number;
  readonly hotHex: number;
  readonly coreTint: number;
  readonly hdrGain: number;
  readonly hotGain: number;
  readonly shardCount: number;
  readonly shardSpeedMin: number;
  readonly shardSpeedMax: number;
  readonly shardLen: number;
  readonly shardRad: number;
  readonly ringStart: number;
  readonly ringEnd: number;
  readonly ringDur: number;
  readonly ringNotchAmp: number;
  readonly accentKind: 'none' | 'cross' | 'lightning';
  readonly accentScale: number;
  readonly accentDur: number;
  readonly implodePinch: boolean;
}

const HIT_STYLE_PRESETS: Record<CombatHitStyle, HitStylePreset> = {
  melee: {
    rimHex: 0xf4b95a,
    hotHex: 0xffe4a8,
    coreTint: 0.08,
    hdrGain: 1.56,
    hotGain: 1.72,
    shardCount: 8,
    shardSpeedMin: 4.8,
    shardSpeedMax: 9.6,
    shardLen: 0.44,
    shardRad: 0.34,
    ringStart: 0.16,
    ringEnd: 1.32,
    ringDur: 0.24,
    ringNotchAmp: 0.45,
    accentKind: 'none',
    accentScale: 1.0,
    accentDur: 0.2,
    implodePinch: false,
  },
  crit: {
    rimHex: 0xff4c36,
    hotHex: 0xffd25a,
    coreTint: 0.095,
    hdrGain: 1.74,
    hotGain: 1.8,
    shardCount: 14,
    shardSpeedMin: 6.2,
    shardSpeedMax: 12.8,
    shardLen: 0.62,
    shardRad: 0.44,
    ringStart: 0.2,
    ringEnd: 1.88,
    ringDur: 0.3,
    ringNotchAmp: 0.88,
    accentKind: 'cross',
    accentScale: 1.55,
    accentDur: 0.28,
    implodePinch: false,
  },
  void: {
    rimHex: 0xb658ff,
    hotHex: 0xe6b8ff,
    coreTint: 0.055,
    hdrGain: 1.68,
    hotGain: 1.76,
    shardCount: 10,
    shardSpeedMin: 4.6,
    shardSpeedMax: 10.2,
    shardLen: 0.56,
    shardRad: 0.42,
    ringStart: 0.26,
    ringEnd: 1.62,
    ringDur: 0.32,
    ringNotchAmp: 0.78,
    accentKind: 'none',
    accentScale: 1.0,
    accentDur: 0.24,
    implodePinch: true,
  },
  solar: {
    rimHex: 0xffb230,
    hotHex: 0xffe88c,
    coreTint: 0.11,
    hdrGain: 1.72,
    hotGain: 1.8,
    shardCount: 12,
    shardSpeedMin: 5.8,
    shardSpeedMax: 11.8,
    shardLen: 0.58,
    shardRad: 0.4,
    ringStart: 0.18,
    ringEnd: 1.72,
    ringDur: 0.29,
    ringNotchAmp: 0.65,
    accentKind: 'cross',
    accentScale: 1.32,
    accentDur: 0.26,
    implodePinch: false,
  },
  frost: {
    rimHex: 0x58dcff,
    hotHex: 0xc8f4ff,
    coreTint: 0.075,
    hdrGain: 1.62,
    hotGain: 1.76,
    shardCount: 12,
    shardSpeedMin: 5.0,
    shardSpeedMax: 10.6,
    shardLen: 0.6,
    shardRad: 0.46,
    ringStart: 0.16,
    ringEnd: 1.54,
    ringDur: 0.3,
    ringNotchAmp: 0.96,
    accentKind: 'none',
    accentScale: 1.0,
    accentDur: 0.22,
    implodePinch: false,
  },
  lightning: {
    rimHex: 0x68c4ff,
    hotHex: 0xd8f0ff,
    coreTint: 0.085,
    hdrGain: 1.74,
    hotGain: 1.8,
    shardCount: 10,
    shardSpeedMin: 6.4,
    shardSpeedMax: 13.4,
    shardLen: 0.66,
    shardRad: 0.32,
    ringStart: 0.18,
    ringEnd: 1.66,
    ringDur: 0.25,
    ringNotchAmp: 1.0,
    accentKind: 'lightning',
    accentScale: 1.48,
    accentDur: 0.24,
    implodePinch: false,
  },
};

function resolveHitStyle(style: CombatHitStyle | string | undefined): HitStylePreset {
  if (style && Object.prototype.hasOwnProperty.call(HIT_STYLE_PRESETS, style)) {
    return HIT_STYLE_PRESETS[style as CombatHitStyle];
  }
  return HIT_STYLE_PRESETS.melee;
}

// ============================================================================
// 3. Sculpted Procedural BufferGeometry Builders (Strictly ZERO BoxGeometry)
// ============================================================================

/**
 * 3.1 Sculpted 8-point razor-faceted metallic parry starburst cross in the XY plane
 * (4 primary razor diamond blades + 4 staggered diagonal bevel blades tilted in Z + beveled core hub).
 */
function buildParryStarburstGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, rad: number, edge: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    aRad.push(rad);
    aEdge.push(edge);
    return idx;
  };

  const addBlade = (
    dx: number,
    dy: number,
    dz: number,
    len: number,
    halfW: number,
    halfThick: number,
  ): void => {
    const inv = 1 / Math.max(1e-6, Math.hypot(dx, dy, dz));
    const fx = dx * inv;
    const fy = dy * inv;
    const fz = dz * inv;

    const refX = Math.abs(fz) < 0.85 ? 0 : 1;
    const refZ = Math.abs(fz) < 0.85 ? 1 : 0;
    let ux = -refZ * fy;
    let uy = refZ * fx - refX * fz;
    let uz = refX * fy;
    const uInv = 1 / Math.max(1e-6, Math.hypot(ux, uy, uz));
    ux *= uInv;
    uy *= uInv;
    uz *= uInv;
    const vx = fy * uz - fz * uy;
    const vy = fz * ux - fx * uz;
    const vz = fx * uy - fy * ux;

    const sh = len * 0.22;
    const base = pushVert(0, 0, 0, 0.0, 0.0);
    const tip = pushVert(fx * len, fy * len, fz * len, 1.0, 1.0);
    const left = pushVert(fx * sh + ux * halfW, fy * sh + uy * halfW, fz * sh + uz * halfW, 0.28, 1.0);
    const right = pushVert(fx * sh - ux * halfW, fy * sh - uy * halfW, fz * sh - uz * halfW, 0.28, 1.0);
    const front = pushVert(fx * sh + vx * halfThick, fy * sh + vy * halfThick, fz * sh + vz * halfThick, 0.25, 0.14);
    const back = pushVert(fx * sh - vx * halfThick, fy * sh - vy * halfThick, fz * sh - vz * halfThick, 0.25, 0.14);

    indices.push(
      base, front, left,
      base, left, back,
      base, back, right,
      base, right, front,
      front, tip, left,
      left, tip, back,
      back, tip, right,
      right, tip, front,
    );
  };

  // 4 primary razor cross blades (cardinal X/Y)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addBlade(Math.cos(a), Math.sin(a), 0, 1.0, 0.115, 0.062);
  }
  // 4 staggered diagonal secondary blades tilted subtly in Z for 3D silhouette depth
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const zTilt = i % 2 === 0 ? 0.2 : -0.2;
    addBlade(Math.cos(a), Math.sin(a), zTilt, 0.66, 0.088, 0.048);
  }
  // Sculpted octahedral center core hub (2 axial Z pyramids tying all 8 blades)
  const hubR = 0.15;
  const hubZ = 0.22;
  const pF = pushVert(0, 0, hubZ, 0.36, 0.72);
  const pB = pushVert(0, 0, -hubZ, 0.36, 0.72);
  const h0 = pushVert(hubR, 0, 0, 0.18, 0.25);
  const h1 = pushVert(0, hubR, 0, 0.18, 0.25);
  const h2 = pushVert(-hubR, 0, 0, 0.18, 0.25);
  const h3 = pushVert(0, -hubR, 0, 0.18, 0.25);
  indices.push(
    h0, h1, pF, h1, h2, pF, h2, h3, pF, h3, h0, pF,
    h1, h0, pB, h2, h1, pB, h3, h2, pB, h0, h3, pB,
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.2 Sculpted beveled metallic shock-ring in the XY plane (axis along +Z) with raised obsidian
 * ridge and razor inner/outer rims.
 */
function buildMetallicRingGeo(segs = 36): THREE.BufferGeometry {
  const profile = [
    { r: 0.56, z: -0.016, rad: 0.0 },
    { r: 0.67, z: 0.026, rad: 0.28 },
    { r: 0.79, z: 0.042, rad: 0.55 },
    { r: 0.91, z: 0.018, rad: 0.82 },
    { r: 1.00, z: -0.014, rad: 1.0 },
  ];
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aRad: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (let p = 0; p < profile.length; p++) {
      const pr = profile[p];
      positions.push(ca * pr.r, sa * pr.r, pr.z);
      aAngle.push(u);
      aRad.push(pr.rad);
    }
  }

  const stride = profile.length;
  for (let i = 0; i < segs; i++) {
    const colA = i * stride;
    const colB = (i + 1) * stride;
    for (let p = 0; p < stride - 1; p++) {
      indices.push(colA + p, colA + p + 1, colB + p);
      indices.push(colA + p + 1, colB + p + 1, colB + p);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.3 Crisp beveled impact-fracture ring in the XY plane (axis along +Z) with jagged faceted
 * outer perimeter notches so impacts read as shattered kinetic fractures.
 */
function buildFractureRingGeo(segs = 32): THREE.BufferGeometry {
  const profile = [
    { r: 0.52, z: -0.014, rad: 0.0, notchMul: 0.15 },
    { r: 0.68, z: 0.036, rad: 0.36, notchMul: 0.38 },
    { r: 0.85, z: 0.022, rad: 0.72, notchMul: 0.76 },
    { r: 1.00, z: -0.012, rad: 1.0, notchMul: 1.0 },
  ];
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aRad: number[] = [];
  const aNotch: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Crisp 6-fold + 12-fold angular fracture tooth silhouette
    const tooth = 0.5 + 0.5 * Math.cos(ang * 6) * 0.72 + 0.28 * Math.sin(ang * 12 + 0.4);
    const radialJag = 1.0 + (tooth - 0.5) * 0.22;
    for (let p = 0; p < profile.length; p++) {
      const pr = profile[p];
      const rr = pr.r * lerp(1.0, radialJag, pr.notchMul);
      positions.push(ca * rr, sa * rr, pr.z);
      aAngle.push(u);
      aRad.push(pr.rad);
      aNotch.push(clamp(tooth * pr.notchMul, 0, 1));
    }
  }

  const stride = profile.length;
  for (let i = 0; i < segs; i++) {
    const colA = i * stride;
    const colB = (i + 1) * stride;
    for (let p = 0; p < stride - 1; p++) {
      indices.push(colA + p, colA + p + 1, colB + p);
      indices.push(colA + p + 1, colB + p + 1, colB + p);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aNotch', new THREE.Float32BufferAttribute(aNotch, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.4 Amplified curved crimson-gold / solar razor X-cross slash mesh (in XY plane, axis +Z).
 * Built from 4 lofted curved crescent blades curving cleanly outward from center.
 */
function buildCritCrossGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  const bladeAngles = [0.62, Math.PI - 0.62, Math.PI + 0.62, Math.PI * 2 - 0.62];
  const stations = [
    { t: 0.0, w: 0.03, th: 0.03, curve: 0.0 },
    { t: 0.24, w: 0.145, th: 0.068, curve: 0.055 },
    { t: 0.62, w: 0.095, th: 0.044, curve: 0.115 },
    { t: 1.0, w: 0.004, th: 0.004, curve: 0.045 },
  ];

  for (let b = 0; b < bladeAngles.length; b++) {
    const baseAng = bladeAngles[b];
    const flip = b % 2 === 0 ? 1 : -1;
    const len = b % 2 === 0 ? 1.05 : 0.88;
    const fx = Math.cos(baseAng);
    const fy = Math.sin(baseAng);
    const px = -fy;
    const py = fx;

    const baseVert = positions.length / 3;
    for (let s = 0; s < stations.length; s++) {
      const st = stations[s];
      const cx = fx * (st.t * len) + px * (st.curve * flip);
      const cy = fy * (st.t * len) + py * (st.curve * flip);
      // 4 diamond cross-section vertices: +perp (razor), +Z (ridge), -perp (razor), -Z (ridge)
      positions.push(cx + px * st.w, cy + py * st.w, 0);
      aRad.push(st.t);
      aEdge.push(1.0);

      positions.push(cx, cy, st.th);
      aRad.push(st.t);
      aEdge.push(0.15);

      positions.push(cx - px * st.w, cy - py * st.w, 0);
      aRad.push(st.t);
      aEdge.push(1.0);

      positions.push(cx, cy, -st.th);
      aRad.push(st.t);
      aEdge.push(0.15);
    }

    for (let s = 0; s < stations.length - 1; s++) {
      const rowA = baseVert + s * 4;
      const rowB = baseVert + (s + 1) * 4;
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        indices.push(rowA + k, rowB + k, rowA + kn);
        indices.push(rowA + kn, rowB + k, rowB + kn);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.5 Sculpted 3D jagged electric arc cluster (oriented along +Z) for `lightning` hits.
 * 4 multi-segment kinked faceted bolts radiating outward with sharp angular elbows.
 */
function buildLightningArcGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  const bolts: ReadonlyArray<ReadonlyArray<readonly [number, number, number, number]>> = [
    // Primary forward-kinked arc
    [
      [0.0, 0.0, 0.0, 0.045],
      [0.14, 0.09, 0.24, 0.052],
      [-0.12, 0.22, 0.48, 0.044],
      [0.16, -0.05, 0.74, 0.032],
      [0.04, 0.08, 1.04, 0.004],
    ],
    // Upper-left splayed arc
    [
      [0.0, 0.0, 0.0, 0.036],
      [-0.24, 0.18, 0.16, 0.042],
      [-0.42, 0.44, 0.22, 0.034],
      [-0.68, 0.34, 0.38, 0.022],
      [-0.86, 0.56, 0.46, 0.004],
    ],
    // Right-downward arc
    [
      [0.0, 0.0, 0.0, 0.036],
      [0.26, -0.14, 0.14, 0.042],
      [0.48, -0.36, 0.28, 0.032],
      [0.72, -0.22, 0.36, 0.02],
      [0.92, -0.44, 0.5, 0.004],
    ],
    // Upper-right transverse whip arc
    [
      [0.0, 0.0, 0.0, 0.032],
      [0.18, 0.24, -0.08, 0.038],
      [0.44, 0.38, 0.06, 0.028],
      [0.58, 0.64, -0.04, 0.018],
      [0.8, 0.76, 0.1, 0.004],
    ],
  ];

  const sides = 4;
  for (let b = 0; b < bolts.length; b++) {
    const pts = bolts[b];
    const baseVert = positions.length / 3;
    for (let s = 0; s < pts.length; s++) {
      const [px, py, pz, r] = pts[s];
      const frac = s / (pts.length - 1);
      // Tangent from previous/next point
      const prev = pts[Math.max(0, s - 1)];
      const next = pts[Math.min(pts.length - 1, s + 1)];
      let tx = next[0] - prev[0];
      let ty = next[1] - prev[1];
      let tz = next[2] - prev[2];
      const tInv = 1 / Math.max(1e-6, Math.hypot(tx, ty, tz));
      tx *= tInv;
      ty *= tInv;
      tz *= tInv;

      // Orthogonal frame (u, v) around tangent
      const rx = Math.abs(ty) < 0.85 ? 0 : 1;
      const ry = Math.abs(ty) < 0.85 ? 1 : 0;
      let ux = ry * tz;
      let uy = -rx * tz;
      let uz = rx * ty - ry * tx;
      const uInv = 1 / Math.max(1e-6, Math.hypot(ux, uy, uz));
      ux *= uInv;
      uy *= uInv;
      uz *= uInv;
      const vx = ty * uz - tz * uy;
      const vy = tz * ux - tx * uz;
      const vz = tx * uy - ty * ux;

      const twist = s * 0.45;
      for (let k = 0; k < sides; k++) {
        const ang = (k / sides) * Math.PI * 2 + twist;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const facet = k % 2 === 0 ? 1.2 : 0.78;
        positions.push(
          px + (ux * ca + vx * sa) * r * facet,
          py + (uy * ca + vy * sa) * r * facet,
          pz + (uz * ca + vz * sa) * r * facet,
        );
        aRad.push(frac);
        aEdge.push(k % 2 === 0 ? 1.0 : 0.2);
      }
    }

    for (let s = 0; s < pts.length - 1; s++) {
      const rowA = baseVert + s * sides;
      const rowB = baseVert + (s + 1) * sides;
      for (let k = 0; k < sides; k++) {
        const kn = (k + 1) % sides;
        indices.push(rowA + k, rowB + k, rowA + kn);
        indices.push(rowA + kn, rowB + k, rowB + kn);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.6 Swept aerodynamic wind-ribbon torus aligned around +Z (dodge `moveDir`).
 * Uses a cambered helical airfoil cross-section sweeping from leading edge (+Z) to trailing wake (-Z).
 */
function buildWindRibbonTorusGeo(segs = 40): THREE.BufferGeometry {
  const airfoil = [
    { r: 0.64, z: 0.24, rad: 0.0 },
    { r: 0.80, z: 0.10, rad: 0.32 },
    { r: 0.94, z: -0.10, rad: 0.68 },
    { r: 1.04, z: -0.34, rad: 1.0 },
  ];
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aRad: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Helical aerodynamic wave undulation along the vortex ring
    const zWave = 0.11 * Math.sin(ang * 2.0) + 0.045 * Math.cos(ang * 3.0);
    const rFlute = 1.0 + 0.05 * Math.cos(ang * 3.0 - 0.5);
    for (let p = 0; p < airfoil.length; p++) {
      const af = airfoil[p];
      const rr = af.r * rFlute;
      positions.push(ca * rr, sa * rr, af.z + zWave);
      aAngle.push(u);
      aRad.push(af.rad);
    }
  }

  const stride = airfoil.length;
  for (let i = 0; i < segs; i++) {
    const colA = i * stride;
    const colB = (i + 1) * stride;
    for (let p = 0; p < stride - 1; p++) {
      indices.push(colA + p, colA + p + 1, colB + p);
      indices.push(colA + p + 1, colB + p + 1, colB + p);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.7 Sculpted fluted concentric dust/energy shockwave dome (base on XZ at y=0, apex at y=0.72).
 */
function buildShockwaveDomeGeo(radialSegs = 28, heightSegs = 9): THREE.BufferGeometry {
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aHeight: number[] = [];
  const indices: number[] = [];

  for (let h = 0; h <= heightSegs; h++) {
    const v = h / heightSegs;
    const phi = v * Math.PI * 0.5;
    // Slight ground-skirt flare at the very base for grounded shockwave weight
    const skirt = h === 0 ? 1.06 : 1.0;
    const rRing = Math.cos(phi) * skirt;
    const yRing = Math.sin(phi) * 0.72;
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const ang = u * Math.PI * 2;
      const flute = 1.0 + 0.028 * Math.cos(ang * 12.0) * (1.0 - v * 0.7);
      const r = rRing * flute;
      positions.push(Math.cos(ang) * r, yRing, Math.sin(ang) * r);
      aAngle.push(u);
      aHeight.push(v);
    }
  }

  const stride = radialSegs + 1;
  for (let h = 0; h < heightSegs; h++) {
    const rowA = h * stride;
    const rowB = (h + 1) * stride;
    for (let s = 0; s < radialSegs; s++) {
      indices.push(rowA + s, rowB + s, rowA + s + 1);
      indices.push(rowA + s + 1, rowB + s, rowB + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aHeight', new THREE.Float32BufferAttribute(aHeight, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.8 Sculpted 4-sided diamond-spindle spark needle aligned along +Y (tail -0.34 -> tip +0.66).
 */
function buildSparkNeedleGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.34, r: 0.004, tip: 0.0 },
    { y: -0.08, r: 0.054, tip: 0.28 },
    { y: 0.18, r: 0.088, tip: 0.56 },
    { y: 0.44, r: 0.042, tip: 0.80 },
    { y: 0.66, r: 0.003, tip: 1.0 },
  ];
  const sides = 4;
  const positions: number[] = [];
  const aTip: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + Math.PI * 0.25;
      const facet = s % 2 === 0 ? 1.18 : 0.8;
      positions.push(Math.cos(a) * ring.r * facet, ring.y, Math.sin(a) * ring.r * facet);
      aTip.push(ring.tip);
      aEdge.push(s % 2 === 0 ? 1.0 : 0.2);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn);
      indices.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(aTip, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.9 Sculpted 6-sided faceted combat hit-impact crystal/blade shard aligned along +Y.
 */
function buildHitShardGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.32, r: 0.006, tip: 0.0, twist: 0.0 },
    { y: -0.06, r: 0.115, tip: 0.26, twist: 0.08 },
    { y: 0.18, r: 0.135, tip: 0.52, twist: 0.16 },
    { y: 0.44, r: 0.068, tip: 0.80, twist: 0.24 },
    { y: 0.68, r: 0.004, tip: 1.0, twist: 0.30 },
  ];
  const sides = 6;
  const positions: number[] = [];
  const aTip: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + ring.twist;
      // Asymmetric chiseled crystal silhouette (wider along X, slimmer along Z)
      const chiseled = s % 2 === 0 ? 1.24 : 0.72;
      const sx = Math.cos(a) * ring.r * chiseled * 1.15;
      const sz = Math.sin(a) * ring.r * chiseled * 0.72;
      positions.push(sx, ring.y, sz);
      aTip.push(ring.tip);
      aEdge.push(s % 2 === 0 ? 1.0 : 0.18);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn);
      indices.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(aTip, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.10 Sculpted aerodynamic slipstream crescent shard (swept curved boomerang blade along +Y).
 */
function buildSlipstreamCrescentGeo(): THREE.BufferGeometry {
  const segs = 6;
  const positions: number[] = [];
  const aTip: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = left trailing horn, 0.5 = leading crest, 1 = right trailing horn
    const s = (u - 0.5) * 2.0; // -1 .. +1
    const arch = 1.0 - s * s; // 1 at crest, 0 at tips
    const cx = s * 0.52;
    const cy = arch * 0.34 - 0.16;
    const chord = 0.012 + arch * 0.135;
    const thick = 0.008 + arch * 0.042;
    const tipMask = clamp(0.18 + arch * 0.82, 0, 1);

    // 4-point airfoil cross-section around the crescent spine: leading, +Z ridge, trailing, -Z ridge
    positions.push(cx, cy + chord * 0.72, 0);
    aTip.push(tipMask);
    aEdge.push(1.0);

    positions.push(cx, cy, thick);
    aTip.push(tipMask);
    aEdge.push(0.22);

    positions.push(cx, cy - chord * 0.92, 0);
    aTip.push(tipMask * 0.65);
    aEdge.push(0.85);

    positions.push(cx, cy, -thick);
    aTip.push(tipMask);
    aEdge.push(0.22);
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * 4;
    const rowB = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      indices.push(rowA + k, rowB + k, rowA + kn);
      indices.push(rowA + kn, rowB + k, rowB + kn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(aTip, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3.11 Sculpted multi-ring faceted earthen/obsidian rock-spike wedge (y = 0 base -> y = 1.0 apex).
 * Non-indexed with flat cleavage facet normals, baked directional + AO shading (`aShade`),
 * glowing fissure vein mask (`aCrack`), and vertical gradient (`aHeight`).
 */
function buildRockSpikeWedgeGeo(): THREE.BufferGeometry {
  const rings = [
    { y: 0.0, r: 0.34, ox: 0.0, oz: 0.0, twist: 0.0 },
    { y: 0.2, r: 0.30, ox: 0.02, oz: -0.015, twist: 0.1 },
    { y: 0.45, r: 0.23, ox: -0.025, oz: 0.02, twist: 0.22 },
    { y: 0.72, r: 0.14, ox: 0.02, oz: 0.015, twist: 0.34 },
    { y: 0.91, r: 0.055, ox: 0.01, oz: -0.01, twist: 0.44 },
  ];
  const sides = 6;
  const rawPos: number[] = [];
  const rawCrack: number[] = [];
  const rawHeight: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + ring.twist;
      const ridge = s % 2 === 0 ? 1.2 : 0.76;
      const notch = 1.0 + 0.14 * Math.sin(s * 2.5 + r * 1.7);
      // Wedge flattening (wider along X, sharper chisel along Z)
      const rad = ring.r * ridge * notch;
      rawPos.push(ring.ox + Math.cos(a) * rad * 1.16, ring.y, ring.oz + Math.sin(a) * rad * 0.82);
      // Fissure veins concentrate in recessed crevices (odd sides) and near fractured base
      const crevice = s % 2 === 1 ? 0.92 : 0.26;
      const baseGlow = 1.0 - smoothstep(0.18, 0.95, ring.y);
      rawCrack.push(clamp(crevice * (0.45 + 0.55 * baseGlow) + (s === 0 ? 0.35 : 0), 0, 1));
      rawHeight.push(ring.y);
    }
  }
  const tipIdx = rawPos.length / 3;
  rawPos.push(0.015, 1.0, 0.0);
  rawCrack.push(0.75);
  rawHeight.push(1.0);

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      // CCW outward winding
      indices.push(rowA + s, rowA + sn, rowB + s);
      indices.push(rowA + sn, rowB + sn, rowB + s);
    }
  }
  const topRow = (rings.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    indices.push(topRow + s, topRow + sn, tipIdx);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(rawPos, 3));
  indexed.setAttribute('aCrack', new THREE.Float32BufferAttribute(rawCrack, 1));
  indexed.setAttribute('aHeight', new THREE.Float32BufferAttribute(rawHeight, 1));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();

  // Bake crisp directional key light + vertical AO + bevel rim into `aShade`
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const hAttr = geo.attributes.aHeight as THREE.BufferAttribute;
  const count = nrm.count;
  const shade = new Float32Array(count);
  const kx = 0.38;
  const ky = 0.80;
  const kz = 0.46;
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = hAttr.getX(i);
    const ndl = clamp(nx * kx + ny * ky + nz * kz, -1, 1);
    const diff = 0.34 + 0.68 * smoothstep(-0.55, 0.86, ndl);
    const ao = 0.68 + 0.32 * yNorm;
    const grazing = Math.pow(clamp(1 - Math.abs(ny), 0, 1), 1.8) * 0.22;
    shade[i] = clamp(diff * ao + grazing, 0.18, 1.15);
  }
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  return geo;
}

/** Wraps a prototype BufferGeometry into an InstancedBufferGeometry with dynamic per-instance slots. */
function createInstancedGeo(
  proto: THREE.BufferGeometry,
  maxInstances: number,
  extraProtoAttrs: readonly string[],
): {
  geo: THREE.InstancedBufferGeometry;
  aPos: THREE.InstancedBufferAttribute;
  aDir: THREE.InstancedBufferAttribute;
  aScale: THREE.InstancedBufferAttribute;
  aColor: THREE.InstancedBufferAttribute;
  aCore: THREE.InstancedBufferAttribute;
  aLife: THREE.InstancedBufferAttribute;
} {
  const geo = new THREE.InstancedBufferGeometry();
  if (proto.index) geo.index = proto.index;
  geo.attributes.position = proto.attributes.position;
  for (let i = 0; i < extraProtoAttrs.length; i++) {
    const name = extraProtoAttrs[i];
    if (proto.attributes[name]) {
      geo.attributes[name] = proto.attributes[name];
    }
  }
  geo.instanceCount = maxInstances;

  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3);
  const aDir = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3);
  const aScale = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 2), 2);
  const aColor = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3);
  const aCore = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3);
  const aLife = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 2), 2);

  aPos.setUsage(THREE.DynamicDrawUsage);
  aDir.setUsage(THREE.DynamicDrawUsage);
  aScale.setUsage(THREE.DynamicDrawUsage);
  aColor.setUsage(THREE.DynamicDrawUsage);
  aCore.setUsage(THREE.DynamicDrawUsage);
  aLife.setUsage(THREE.DynamicDrawUsage);

  // Initialize direction buffer to safe unit +Y so inactive instances never normalize(0)
  const dirArr = aDir.array as Float32Array;
  for (let i = 0; i < maxInstances; i++) {
    dirArr[i * 3 + 1] = 1;
  }

  geo.setAttribute('aPos', aPos);
  geo.setAttribute('aDir', aDir);
  geo.setAttribute('aScale', aScale);
  geo.setAttribute('aColor', aColor);
  geo.setAttribute('aCoreColor', aCore);
  geo.setAttribute('aLife', aLife);

  return { geo, aPos, aDir, aScale, aColor, aCore, aLife };
}

// ============================================================================
// 4. Dark-Core + Clamped HDR-Rim GLSL Shaders (NormalBlending, Strictly <= 1.8)
// ============================================================================

const INSTANCED_SHARD_VERT = /* glsl */ `
attribute float aTip;
attribute float aEdge;
attribute vec3 aPos;
attribute vec3 aDir;
attribute vec2 aScale;
attribute vec3 aColor;
attribute vec3 aCoreColor;
attribute vec2 aLife;

varying float vTip;
varying float vEdge;
varying vec3 vColor;
varying vec3 vCoreColor;
varying vec2 vLife;

void main() {
  vTip = aTip;
  vEdge = aEdge;
  vColor = aColor;
  vCoreColor = aCoreColor;
  vLife = aLife;

  if (aLife.y <= 0.001) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }

  vec3 fwd = normalize(aDir);
  vec3 refUp = abs(fwd.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 right = normalize(cross(refUp, fwd));
  vec3 side = cross(fwd, right);

  vec3 worldPos = aPos
    + right * (position.x * aScale.y)
    + side  * (position.z * aScale.y)
    + fwd   * (position.y * aScale.x);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
}
`;

const INSTANCED_SHARD_FRAG = /* glsl */ `
varying float vTip;
varying float vEdge;
varying vec3 vColor;
varying vec3 vCoreColor;
varying vec2 vLife;

void main() {
  float alpha = vLife.y;
  if (alpha <= 0.01) discard;

  float prog = clamp(vLife.x, 0.0, 1.0);
  float tipHot = smoothstep(0.46, 0.96, vTip);
  float edgeRim = smoothstep(0.26, 0.92, vEdge + tipHot * 0.48);
  vec3 hot = min(vColor * 1.12 + vec3(0.22, 0.19, 0.14), vec3(1.8));

  vec3 col = mix(vCoreColor, vColor, edgeRim);
  col = mix(col, hot, tipHot * (0.68 - 0.30 * prog));
  col = clamp(col, vec3(0.0), vec3(1.8));

  float tailFade = smoothstep(0.0, 0.22, vTip);
  float finalAlpha = clamp((0.48 + 0.50 * edgeRim) * (0.38 + 0.62 * tailFade) * alpha, 0.0, 0.95);
  if (finalAlpha < 0.015) discard;
  gl_FragColor = vec4(col, finalAlpha);
}
`;

const ROCK_SPIKE_VERT = /* glsl */ `
attribute float aShade;
attribute float aCrack;
attribute float aHeight;
attribute vec3 aPos;
attribute vec3 aDir;
attribute vec2 aScale;
attribute vec3 aColor;
attribute vec3 aCoreColor;
attribute vec2 aLife;

varying float vShade;
varying float vCrack;
varying float vHeight;
varying vec3 vColor;
varying vec3 vCoreColor;
varying vec2 vLife;

void main() {
  vShade = aShade;
  vCrack = aCrack;
  vHeight = aHeight;
  vColor = aColor;
  vCoreColor = aCoreColor;
  vLife = aLife;

  if (aLife.y <= 0.001) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }

  vec3 upAxis = normalize(aDir);
  vec3 refVec = abs(upAxis.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 right = normalize(cross(refVec, upAxis));
  vec3 fwd = cross(upAxis, right);

  vec3 worldPos = aPos
    + right  * (position.x * aScale.y)
    + fwd    * (position.z * aScale.y)
    + upAxis * (position.y * aScale.x);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
}
`;

const ROCK_SPIKE_FRAG = /* glsl */ `
varying float vShade;
varying float vCrack;
varying float vHeight;
varying vec3 vColor;
varying vec3 vCoreColor;
varying vec2 vLife;

void main() {
  float alpha = vLife.y;
  if (alpha <= 0.015) discard;

  float prog = clamp(vLife.x, 0.0, 1.0);
  // Dark basalt/obsidian sculpted stone body shaded by baked directional + AO
  vec3 stoneBase = (vCoreColor * 1.45 + vec3(0.08, 0.075, 0.095)) * vShade;
  // Crisp HDR molten/energy fissure cracks glowing intensely on eruption and cooling over time
  float crackPulse = (1.0 - smoothstep(0.25, 0.95, prog)) * 0.95 + 0.15;
  float fissure = smoothstep(0.46, 0.86, vCrack) * crackPulse;
  float tipRim = smoothstep(0.76, 1.0, vHeight) * 0.42 * crackPulse;

  vec3 col = mix(stoneBase, vColor, clamp(fissure * 0.88 + tipRim, 0.0, 1.0));
  col = clamp(col, vec3(0.0), vec3(1.8));

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
}
`;

const STARBURST_VERT = /* glsl */ `
attribute float aRad;
attribute float aEdge;
varying float vRad;
varying float vEdge;

void main() {
  vRad = aRad;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const STARBURST_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uFlicker;

varying float vRad;
varying float vEdge;

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);
  float corePinch = 1.0 - smoothstep(0.08, 0.34, vRad);
  float rimBand = clamp(smoothstep(0.22, 0.84, vEdge) + smoothstep(0.40, 0.92, vRad) * 0.65, 0.0, 1.0);
  float razorTip = smoothstep(0.64, 0.98, vRad);

  float erode = smoothstep(prog * 0.96 - 0.14, prog * 0.96 + 0.18, vRad + vEdge * 0.26);
  float pulse = 1.0 - uFlicker * 0.25 * sin(prog * 48.0 + vRad * 14.0);

  vec3 col = mix(uCoreColor, uRimColor, rimBand * (1.0 - corePinch * 0.72));
  col = mix(col, uHotColor, razorTip * (0.76 - 0.34 * prog));
  col = clamp(col * pulse, vec3(0.0), vec3(1.8));

  float body = mix(0.84, 0.96, rimBand);
  float alpha = clamp(body * erode * uOpacity, 0.0, 0.95);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SHOCK_RING_VERT = /* glsl */ `
attribute float aAngle;
attribute float aRad;
varying float vAngle;
varying float vRad;

void main() {
  vAngle = aAngle;
  vRad = aRad;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHOCK_RING_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;
uniform float uTicks;
uniform float uMode; // 0 = metallic parry ring, 1 = fractured impact ring, 2 = swept wind-ribbon vortex

varying float vAngle;
varying float vRad;

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);
  float outerRim = smoothstep(0.72, 0.96, vRad);
  float innerRim = 1.0 - smoothstep(0.04, 0.24, vRad);
  float midDark = smoothstep(0.14, 0.36, vRad) * (1.0 - smoothstep(0.68, 0.88, vRad));

  float wave = 0.0;
  float alphaMask = 1.0;

  if (uMode > 1.5) {
    // Mode 2: Swept aerodynamic wind-ribbon streaks spiraling along the airfoil torus
    float spiral = sin(vAngle * 6.2831853 * uTicks - uTime * 16.0 + vRad * 9.0) * 0.5 + 0.5;
    float gust = smoothstep(0.32, 0.88, spiral);
    float trailDissolve = smoothstep(prog * 1.05 - 0.16, prog * 1.05 + 0.24, (1.0 - vRad) * 0.72 + spiral * 0.35);
    wave = gust * 0.82;
    alphaMask = (0.35 + 0.65 * gust) * trailDissolve;
  } else if (uMode > 0.5) {
    // Mode 1: Sharp radial fracture seams cracking across the impact ring
    float seam = abs(sin(vAngle * 3.14159265 * uTicks + prog * 1.8));
    float crack = smoothstep(0.78, 0.98, 1.0 - seam);
    float erode = smoothstep(prog * 0.92 - 0.15, prog * 0.92 + 0.22, vRad + crack * 0.32);
    wave = crack * 0.78;
    alphaMask = erode;
  } else {
    // Mode 0: Crisp metallic parry tick notches rotating cleanly around the rim
    float tickWave = cos(vAngle * 6.2831853 * uTicks + uTime * 8.0 + prog * 3.14159);
    wave = smoothstep(0.62, 0.94, tickWave) * smoothstep(0.30, 0.78, vRad) * 0.62;
  }

  float rimMask = clamp(outerRim * 1.04 + innerRim * 0.82 + wave, 0.0, 1.0);
  vec3 col = mix(uCoreColor, uRimColor, pow(rimMask, 1.12));
  col = mix(col, uHotColor, smoothstep(0.84, 0.99, vRad) * (0.76 - 0.32 * prog));
  col = clamp(col, vec3(0.0), vec3(1.8));

  float edgeCap = smoothstep(0.0, 0.06, vRad) * (1.0 - smoothstep(0.97, 1.0, vRad));
  float alpha = clamp((midDark * 0.76 + rimMask * 0.94) * edgeCap * alphaMask * uOpacity, 0.0, 0.95);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SHOCKWAVE_DOME_VERT = /* glsl */ `
attribute float aAngle;
attribute float aHeight;
varying float vAngle;
varying float vHeight;
varying vec3 vWorldN;
varying vec3 vViewDir;

void main() {
  vAngle = aAngle;
  vHeight = aHeight;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SHOCKWAVE_DOME_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;

varying float vAngle;
varying float vHeight;
varying vec3 vWorldN;
varying vec3 vViewDir;

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.25);
  float razorRim = pow(1.0 - ndv, 4.4);

  // Rising concentric shockwave contour bands + dark-obsidian ground collar
  float baseRim = smoothstep(0.20, 0.0, vHeight);
  float darkFrame = smoothstep(0.36, 0.14, vHeight) * smoothstep(0.0, 0.10, vHeight) * 0.56;
  float waveBand = pow(0.5 + 0.5 * sin(vHeight * 20.0 - uTime * 11.0 + prog * 7.5), 4.0);
  float radialRib = pow(0.5 + 0.5 * cos(vAngle * 6.2831853 * 12.0 + vHeight * 4.0), 4.0) * 0.34;

  float rimAmt = clamp(fresnel * 0.84 + razorRim * 0.92 + baseRim * 0.90 + waveBand * 0.38 + radialRib * fresnel, 0.0, 1.0);
  vec3 neon = mix(uRimColor, uHotColor, clamp(razorRim * 0.78 + baseRim * 0.58, 0.0, 1.0));
  vec3 col = mix(uCoreColor, neon, smoothstep(0.18, 0.76, rimAmt));
  col = clamp(col, vec3(0.0), vec3(1.8));

  float topFade = 1.0 - smoothstep(0.84, 1.0, vHeight);
  float shellAlpha = clamp((0.20 + darkFrame + fresnel * 0.60 + baseRim * 0.78 + waveBand * 0.20) * (0.45 + 0.55 * topFade), 0.0, 0.94);
  float alpha = clamp(shellAlpha * uOpacity, 0.0, 0.95);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

function makeStarburstMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: STARBURST_VERT,
    fragmentShader: STARBURST_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.03, 0.025, 0.035) },
      uRimColor: { value: new THREE.Color(1.65, 1.38, 0.42) },
      uHotColor: { value: new THREE.Color(1.8, 1.65, 1.05) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uFlicker: { value: 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeShockRingMat(mode: number, ticks: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SHOCK_RING_VERT,
    fragmentShader: SHOCK_RING_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.03, 0.025, 0.035) },
      uRimColor: { value: new THREE.Color(1.65, 1.38, 0.42) },
      uHotColor: { value: new THREE.Color(1.8, 1.62, 1.0) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uTicks: { value: ticks },
      uMode: { value: mode },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeDomeMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SHOCKWAVE_DOME_VERT,
    fragmentShader: SHOCKWAVE_DOME_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.04, 0.03, 0.04) },
      uRimColor: { value: new THREE.Color(1.62, 0.88, 0.32) },
      uHotColor: { value: new THREE.Color(1.8, 1.48, 0.92) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// ============================================================================
// 5. Pooled Slot Structures
// ============================================================================

interface BallisticSlot {
  active: boolean;
  age: number;
  dur: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  gravity: number;
  baseLen: number;
  baseRad: number;
  r: number;
  g: number;
  b: number;
  cr: number;
  cg: number;
  cb: number;
}

interface RockSpikeSlot {
  active: boolean;
  age: number;
  dur: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  dx: number;
  dy: number;
  dz: number;
  peakHeight: number;
  baseRadius: number;
  r: number;
  g: number;
  b: number;
  cr: number;
  cg: number;
  cb: number;
}

interface ParryClashSlot {
  active: boolean;
  age: number;
  dur: number;
  starDur: number;
  outerDur: number;
  innerDur: number;
  starSpin: number;
  outerSpin: number;
  innerSpin: number;
  starMesh: THREE.Mesh;
  starMat: THREE.ShaderMaterial;
  outerRingMesh: THREE.Mesh;
  outerRingMat: THREE.ShaderMaterial;
  innerRingMesh: THREE.Mesh;
  innerRingMat: THREE.ShaderMaterial;
}

interface HitImpactSlot {
  active: boolean;
  age: number;
  dur: number;
  ringDur: number;
  ringStart: number;
  ringEnd: number;
  ringSpin: number;
  implodePinch: boolean;
  accentActive: boolean;
  accentDur: number;
  accentScale: number;
  accentSpin: number;
  ringMesh: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  accentMesh: THREE.Mesh;
  accentMat: THREE.ShaderMaterial;
}

interface DodgeVortexSlot {
  active: boolean;
  age: number;
  dur: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  spinSpeed: number;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface GroundSlamSlot {
  active: boolean;
  age: number;
  dur: number;
  radius: number;
  domeMesh: THREE.Mesh;
  domeMat: THREE.ShaderMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
}

interface InstancedBallisticPool {
  readonly mesh: THREE.Mesh;
  readonly geo: THREE.InstancedBufferGeometry;
  readonly mat: THREE.ShaderMaterial;
  readonly aPos: THREE.InstancedBufferAttribute;
  readonly aDir: THREE.InstancedBufferAttribute;
  readonly aScale: THREE.InstancedBufferAttribute;
  readonly aColor: THREE.InstancedBufferAttribute;
  readonly aCore: THREE.InstancedBufferAttribute;
  readonly aLife: THREE.InstancedBufferAttribute;
  readonly slots: BallisticSlot[];
}

// ============================================================================
// 6. CombatVfxPool Engine
// ============================================================================

export class CombatVfxPool {
  readonly group = new THREE.Group();
  readonly sparkNeedleMesh: THREE.Mesh;
  readonly hitShardMesh: THREE.Mesh;
  readonly crescentShardMesh: THREE.Mesh;
  readonly rockSpikeMesh: THREE.Mesh;

  private readonly scene: THREE.Scene;

  // Shared sculpted procedural BufferGeometries (ZERO BoxGeometry)
  private readonly starburstGeo: THREE.BufferGeometry;
  private readonly metallicRingGeo: THREE.BufferGeometry;
  private readonly fractureRingGeo: THREE.BufferGeometry;
  private readonly critCrossGeo: THREE.BufferGeometry;
  private readonly lightningArcGeo: THREE.BufferGeometry;
  private readonly windRibbonGeo: THREE.BufferGeometry;
  private readonly domeGeo: THREE.BufferGeometry;

  // 4 instanced pools (1 draw call each)
  private readonly sparkPool: InstancedBallisticPool;
  private readonly hitShardPool: InstancedBallisticPool;
  private readonly crescentPool: InstancedBallisticPool;
  private readonly rockSpikeGeo: THREE.InstancedBufferGeometry;
  private readonly rockSpikeMat: THREE.ShaderMaterial;
  private readonly rockPosAttr: THREE.InstancedBufferAttribute;
  private readonly rockDirAttr: THREE.InstancedBufferAttribute;
  private readonly rockScaleAttr: THREE.InstancedBufferAttribute;
  private readonly rockColorAttr: THREE.InstancedBufferAttribute;
  private readonly rockCoreAttr: THREE.InstancedBufferAttribute;
  private readonly rockLifeAttr: THREE.InstancedBufferAttribute;
  private readonly rockSpikes: RockSpikeSlot[] = [];

  // 4 hero effect pools (strictly capped)
  private readonly parryClashes: ParryClashSlot[] = [];
  private readonly hitImpacts: HitImpactSlot[] = [];
  private readonly dodgeVortices: DodgeVortexSlot[] = [];
  private readonly groundSlams: GroundSlamSlot[] = [];

  // Zero-allocation scratch helpers & deterministic LCG
  private readonly tmpCol = new THREE.Color();
  private readonly tmpHot = new THREE.Color();
  private readonly tmpCore = new THREE.Color();
  private readonly tmpAxis = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpQuatA = new THREE.Quaternion();
  private readonly tmpQuatB = new THREE.Quaternion();

  private rngState = 0x6c8e9cf5;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, opts: CombatVfxPoolOptions = {}) {
    this.scene = scene;
    this.group.name = 'combatVfxRoot';
    this.group.frustumCulled = false;

    const maxParries = Math.max(1, Math.floor(finiteOr(opts.maxParryClashes ?? DEFAULT_MAX_PARRY_CLASHES, DEFAULT_MAX_PARRY_CLASHES)));
    const maxHits = Math.max(1, Math.floor(finiteOr(opts.maxHitImpacts ?? DEFAULT_MAX_HIT_IMPACTS, DEFAULT_MAX_HIT_IMPACTS)));
    const maxDodges = Math.max(1, Math.floor(finiteOr(opts.maxDodgeVortices ?? DEFAULT_MAX_DODGE_VORTICES, DEFAULT_MAX_DODGE_VORTICES)));
    const maxSlams = Math.max(1, Math.floor(finiteOr(opts.maxGroundSlams ?? DEFAULT_MAX_GROUND_SLAMS, DEFAULT_MAX_GROUND_SLAMS)));
    const maxNeedles = Math.max(1, Math.floor(finiteOr(opts.maxSparkNeedles ?? DEFAULT_MAX_SPARK_NEEDLES, DEFAULT_MAX_SPARK_NEEDLES)));
    const maxShards = Math.max(1, Math.floor(finiteOr(opts.maxHitShards ?? DEFAULT_MAX_HIT_SHARDS, DEFAULT_MAX_HIT_SHARDS)));
    const maxCrescents = Math.max(1, Math.floor(finiteOr(opts.maxCrescentShards ?? DEFAULT_MAX_CRESCENT_SHARDS, DEFAULT_MAX_CRESCENT_SHARDS)));
    const maxRocks = Math.max(1, Math.floor(finiteOr(opts.maxRockSpikes ?? DEFAULT_MAX_ROCK_SPIKES, DEFAULT_MAX_ROCK_SPIKES)));

    // Build shared sculpted geometries
    this.starburstGeo = buildParryStarburstGeo();
    this.metallicRingGeo = buildMetallicRingGeo(36);
    this.fractureRingGeo = buildFractureRingGeo(32);
    this.critCrossGeo = buildCritCrossGeo();
    this.lightningArcGeo = buildLightningArcGeo();
    this.windRibbonGeo = buildWindRibbonTorusGeo(40);
    this.domeGeo = buildShockwaveDomeGeo(28, 9);

    // Build instanced ballistic pools
    this.sparkPool = this.createBallisticPool(buildSparkNeedleGeo(), maxNeedles, 'combatVfxSparkNeedles', 11);
    this.hitShardPool = this.createBallisticPool(buildHitShardGeo(), maxShards, 'combatVfxHitShards', 11);
    this.crescentPool = this.createBallisticPool(buildSlipstreamCrescentGeo(), maxCrescents, 'combatVfxCrescentShards', 10);

    this.sparkNeedleMesh = this.sparkPool.mesh;
    this.hitShardMesh = this.hitShardPool.mesh;
    this.crescentShardMesh = this.crescentPool.mesh;

    // Build instanced sculpted rock-spike wedge pool
    const rockProto = buildRockSpikeWedgeGeo();
    const rockInst = createInstancedGeo(rockProto, maxRocks, ['aShade', 'aCrack', 'aHeight']);
    this.rockSpikeGeo = rockInst.geo;
    this.rockPosAttr = rockInst.aPos;
    this.rockDirAttr = rockInst.aDir;
    this.rockScaleAttr = rockInst.aScale;
    this.rockColorAttr = rockInst.aColor;
    this.rockCoreAttr = rockInst.aCore;
    this.rockLifeAttr = rockInst.aLife;

    this.rockSpikeMat = new THREE.ShaderMaterial({
      vertexShader: ROCK_SPIKE_VERT,
      fragmentShader: ROCK_SPIKE_FRAG,
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
      toneMapped: false,
    });
    this.rockSpikeMesh = new THREE.Mesh(this.rockSpikeGeo, this.rockSpikeMat);
    this.rockSpikeMesh.name = 'combatVfxRockSpikes';
    this.rockSpikeMesh.frustumCulled = false;
    this.rockSpikeMesh.renderOrder = 8;
    this.group.add(this.rockSpikeMesh);

    for (let i = 0; i < maxRocks; i++) {
      this.rockSpikes.push({
        active: false,
        age: 0,
        dur: 0.72,
        baseX: 0,
        baseY: 0,
        baseZ: 0,
        dx: 0,
        dy: 1,
        dz: 0,
        peakHeight: 1,
        baseRadius: 1,
        r: 1.5,
        g: 0.78,
        b: 0.3,
        cr: 0.04,
        cg: 0.035,
        cb: 0.045,
      });
    }

    // Pre-allocate Parry Clash slots (8-point starburst + twin counter-rotating metallic shock rings)
    for (let i = 0; i < maxParries; i++) {
      const starMat = makeStarburstMat();
      const starMesh = new THREE.Mesh(this.starburstGeo, starMat);
      starMesh.visible = false;
      starMesh.frustumCulled = false;
      starMesh.renderOrder = 12;

      const outerRingMat = makeShockRingMat(0, 12);
      const outerRingMesh = new THREE.Mesh(this.metallicRingGeo, outerRingMat);
      outerRingMesh.visible = false;
      outerRingMesh.frustumCulled = false;
      outerRingMesh.renderOrder = 10;

      const innerRingMat = makeShockRingMat(0, 8);
      const innerRingMesh = new THREE.Mesh(this.metallicRingGeo, innerRingMat);
      innerRingMesh.visible = false;
      innerRingMesh.frustumCulled = false;
      innerRingMesh.renderOrder = 10;

      this.group.add(starMesh, outerRingMesh, innerRingMesh);
      this.parryClashes.push({
        active: false,
        age: 0,
        dur: 0.34,
        starDur: 0.28,
        outerDur: 0.34,
        innerDur: 0.27,
        starSpin: 4.4,
        outerSpin: 5.2,
        innerSpin: -6.8,
        starMesh,
        starMat,
        outerRingMesh,
        outerRingMat,
        innerRingMesh,
        innerRingMat,
      });
    }

    // Pre-allocate Hit Impact slots (beveled fracture ring + style-specific accent mesh)
    for (let i = 0; i < maxHits; i++) {
      const ringMat = makeShockRingMat(1, 6);
      const ringMesh = new THREE.Mesh(this.fractureRingGeo, ringMat);
      ringMesh.visible = false;
      ringMesh.frustumCulled = false;
      ringMesh.renderOrder = 10;

      const accentMat = makeStarburstMat();
      const accentMesh = new THREE.Mesh(this.critCrossGeo, accentMat);
      accentMesh.visible = false;
      accentMesh.frustumCulled = false;
      accentMesh.renderOrder = 12;

      this.group.add(ringMesh, accentMesh);
      this.hitImpacts.push({
        active: false,
        age: 0,
        dur: 0.28,
        ringDur: 0.28,
        ringStart: 0.16,
        ringEnd: 1.4,
        ringSpin: 3.0,
        implodePinch: false,
        accentActive: false,
        accentDur: 0.24,
        accentScale: 1.0,
        accentSpin: 2.0,
        ringMesh,
        ringMat,
        accentMesh,
        accentMat,
      });
    }

    // Pre-allocate Dodge Vortex slots (swept aerodynamic wind-ribbon torus)
    for (let i = 0; i < maxDodges; i++) {
      const mat = makeShockRingMat(2, 4);
      const mesh = new THREE.Mesh(this.windRibbonGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 9;
      this.group.add(mesh);
      this.dodgeVortices.push({
        active: false,
        age: 0,
        dur: 0.36,
        x: 0,
        y: 0,
        z: 0,
        dx: 0,
        dy: 0,
        dz: 1,
        spinSpeed: 9.5,
        mesh,
        mat,
      });
    }

    // Pre-allocate Ground Slam slots (concentric shockwave dome + perimeter fracture ring)
    for (let i = 0; i < maxSlams; i++) {
      const domeMat = makeDomeMat();
      const domeMesh = new THREE.Mesh(this.domeGeo, domeMat);
      domeMesh.visible = false;
      domeMesh.frustumCulled = false;
      domeMesh.renderOrder = 9;

      const ringMat = makeShockRingMat(1, 12);
      const ringMesh = new THREE.Mesh(this.fractureRingGeo, ringMat);
      ringMesh.visible = false;
      ringMesh.frustumCulled = false;
      ringMesh.renderOrder = 9;

      this.group.add(domeMesh, ringMesh);
      this.groundSlams.push({
        active: false,
        age: 0,
        dur: 0.58,
        radius: 3.0,
        domeMesh,
        domeMat,
        ringMesh,
        ringMat,
      });
    }

    this.scene.add(this.group);
  }

  private createBallisticPool(
    proto: THREE.BufferGeometry,
    maxInstances: number,
    name: string,
    renderOrder: number,
  ): InstancedBallisticPool {
    const inst = createInstancedGeo(proto, maxInstances, ['aTip', 'aEdge']);
    const mat = new THREE.ShaderMaterial({
      vertexShader: INSTANCED_SHARD_VERT,
      fragmentShader: INSTANCED_SHARD_FRAG,
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(inst.geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    this.group.add(mesh);

    const slots: BallisticSlot[] = [];
    for (let i = 0; i < maxInstances; i++) {
      slots.push({
        active: false,
        age: 0,
        dur: 0.28,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 1,
        vz: 0,
        drag: 6,
        gravity: 8,
        baseLen: 0.45,
        baseRad: 0.35,
        r: 1.5,
        g: 1.2,
        b: 0.5,
        cr: 0.04,
        cg: 0.03,
        cb: 0.04,
      });
    }

    return {
      mesh,
      geo: inst.geo,
      mat,
      aPos: inst.aPos,
      aDir: inst.aDir,
      aScale: inst.aScale,
      aColor: inst.aColor,
      aCore: inst.aCore,
      aLife: inst.aLife,
      slots,
    };
  }

  private rand(): number {
    this.rngState = (Math.imul(this.rngState, 1664525) + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private acquireSlot<T extends { active: boolean; age: number }>(pool: T[]): T {
    let oldest = pool[0];
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private acquireIndex<T extends { active: boolean; age: number }>(pool: T[]): number {
    let oldestIdx = 0;
    let oldestAge = -1;
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      if (!s.active) return i;
      if (s.age > oldestAge) {
        oldestAge = s.age;
        oldestIdx = i;
      }
    }
    return oldestIdx;
  }

  private writeBallisticInstance(
    pool: InstancedBallisticPool,
    idx: number,
    s: BallisticSlot,
    prog: number,
    alpha: number,
    stretchGain: number,
  ): void {
    const pArr = pool.aPos.array as Float32Array;
    const dArr = pool.aDir.array as Float32Array;
    const sArr = pool.aScale.array as Float32Array;
    const cArr = pool.aColor.array as Float32Array;
    const kArr = pool.aCore.array as Float32Array;
    const lArr = pool.aLife.array as Float32Array;

    const i3 = idx * 3;
    const i2 = idx * 2;
    pArr[i3] = s.x;
    pArr[i3 + 1] = s.y;
    pArr[i3 + 2] = s.z;

    const speed = Math.hypot(s.vx, s.vy, s.vz);
    if (speed > 1e-5) {
      const inv = 1 / speed;
      dArr[i3] = s.vx * inv;
      dArr[i3 + 1] = s.vy * inv;
      dArr[i3 + 2] = s.vz * inv;
    } else {
      dArr[i3] = 0;
      dArr[i3 + 1] = 1;
      dArr[i3 + 2] = 0;
    }

    const stretch = 0.62 + clamp(speed * stretchGain, 0, 1.55);
    const taper = 1 - prog * 0.48;
    sArr[i2] = s.baseLen * stretch * taper;
    sArr[i2 + 1] = s.baseRad * (1 - prog * 0.34);

    cArr[i3] = s.r;
    cArr[i3 + 1] = s.g;
    cArr[i3 + 2] = s.b;

    kArr[i3] = s.cr;
    kArr[i3 + 1] = s.cg;
    kArr[i3 + 2] = s.cb;

    lArr[i2] = prog;
    lArr[i2 + 1] = alpha;
  }

  private markBallisticDirty(pool: InstancedBallisticPool): void {
    pool.aPos.needsUpdate = true;
    pool.aDir.needsUpdate = true;
    pool.aScale.needsUpdate = true;
    pool.aColor.needsUpdate = true;
    pool.aCore.needsUpdate = true;
    pool.aLife.needsUpdate = true;
  }

  private writeRockSpikeInstance(
    idx: number,
    s: RockSpikeSlot,
    prog: number,
    eruptScale: number,
    sinkOffset: number,
    alpha: number,
  ): void {
    const pArr = this.rockPosAttr.array as Float32Array;
    const dArr = this.rockDirAttr.array as Float32Array;
    const sArr = this.rockScaleAttr.array as Float32Array;
    const cArr = this.rockColorAttr.array as Float32Array;
    const kArr = this.rockCoreAttr.array as Float32Array;
    const lArr = this.rockLifeAttr.array as Float32Array;

    const i3 = idx * 3;
    const i2 = idx * 2;
    pArr[i3] = s.baseX - s.dx * sinkOffset;
    pArr[i3 + 1] = s.baseY - s.dy * sinkOffset;
    pArr[i3 + 2] = s.baseZ - s.dz * sinkOffset;

    dArr[i3] = s.dx;
    dArr[i3 + 1] = s.dy;
    dArr[i3 + 2] = s.dz;

    sArr[i2] = s.peakHeight * eruptScale;
    sArr[i2 + 1] = s.baseRadius * (0.76 + 0.24 * Math.min(1.15, eruptScale));

    cArr[i3] = s.r;
    cArr[i3 + 1] = s.g;
    cArr[i3 + 2] = s.b;

    kArr[i3] = s.cr;
    kArr[i3 + 1] = s.cg;
    kArr[i3 + 2] = s.cb;

    lArr[i2] = prog;
    lArr[i2 + 1] = alpha;
  }

  private markRockBuffersDirty(): void {
    this.rockPosAttr.needsUpdate = true;
    this.rockDirAttr.needsUpdate = true;
    this.rockScaleAttr.needsUpdate = true;
    this.rockColorAttr.needsUpdate = true;
    this.rockCoreAttr.needsUpdate = true;
    this.rockLifeAttr.needsUpdate = true;
  }

  private applyUniformColors(
    mat: THREE.ShaderMaterial,
    rimHex: number,
    hotHex: number,
    coreTint: number,
    rimGain: number,
    hotGain: number,
  ): void {
    this.tmpCol.setHex(rimHex & 0xffffff);
    this.tmpHot.setHex(hotHex & 0xffffff);
    const u = mat.uniforms;
    setDarkCore(u.uCoreColor.value as THREE.Color, this.tmpCol, coreTint);
    setClampedRGB(
      u.uRimColor.value as THREE.Color,
      this.tmpCol.r * rimGain,
      this.tmpCol.g * rimGain,
      this.tmpCol.b * rimGain,
    );
    setClampedRGB(
      u.uHotColor.value as THREE.Color,
      this.tmpHot.r * hotGain,
      this.tmpHot.g * hotGain,
      this.tmpHot.b * hotGain,
    );
  }

  // ==========================================================================
  // 7. Public Combat VFX Spawners
  // ==========================================================================

  /**
   * Spawns a Wuthering-Waves / Sekiro-style metallic parry clash at `pos` oriented to `normal`:
   * - Expanding razor-faceted 8-point starburst cross
   * - Twin counter-rotating beveled metallic shock rings
   * - 10 directional sculpted spark needles bursting radially with exponential snap -> decel
   */
  spawnParryClash(pos: Vec3Like, normal?: Vec3Like, accentHex = 0xffd45c): void {
    if (this.disposed || !isValidVec3(pos)) return;
    const safeHex = Number.isFinite(accentHex) ? (accentHex & 0xffffff) : 0xffd45c;

    safeUnitVec(normal, 0, 0, 1, this.tmpAxis);
    buildOrthoBasis(this.tmpAxis, this.tmpRight, this.tmpUp);

    const slot = this.acquireSlot(this.parryClashes);
    slot.active = true;
    slot.age = 0;
    slot.starDur = 0.28;
    slot.outerDur = 0.34;
    slot.innerDur = 0.27;
    slot.dur = slot.outerDur;
    slot.starSpin = (this.rand() > 0.5 ? 1 : -1) * (4.2 + this.rand() * 2.0);
    slot.outerSpin = 5.4 + this.rand() * 1.8;
    slot.innerSpin = -(6.6 + this.rand() * 2.0); // True counter-rotation

    // Orient XY-plane starburst & twin shock rings cleanly along clash normal
    this.tmpQuatA.setFromUnitVectors(AXIS_Z, this.tmpAxis);
    const roll = this.rand() * Math.PI * 2;
    this.tmpQuatB.setFromAxisAngle(AXIS_Z, roll);

    slot.starMesh.position.set(pos.x, pos.y, pos.z);
    slot.starMesh.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
    slot.starMesh.scale.setScalar(0.16);
    slot.starMesh.visible = true;

    slot.outerRingMesh.position.set(pos.x, pos.y, pos.z);
    slot.outerRingMesh.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
    slot.outerRingMesh.scale.setScalar(0.22);
    slot.outerRingMesh.visible = true;

    // Tilt inner counter-rotating ring subtly off-plane so the twin rings intersect dramatically in 3D
    this.tmpQuatB.setFromAxisAngle(this.tmpRight, 0.28);
    slot.innerRingMesh.position.set(pos.x, pos.y, pos.z);
    slot.innerRingMesh.quaternion.copy(this.tmpQuatB).multiply(this.tmpQuatA);
    slot.innerRingMesh.scale.setScalar(0.16);
    slot.innerRingMesh.visible = true;

    this.applyUniformColors(slot.starMat, safeHex, 0xfff0b8, 0.08, 1.72, 1.8);
    slot.starMat.uniforms.uProgress.value = 0;
    slot.starMat.uniforms.uOpacity.value = 1;
    slot.starMat.uniforms.uFlicker.value = 0;

    this.applyUniformColors(slot.outerRingMat, safeHex, 0xffebb0, 0.085, 1.66, 1.78);
    slot.outerRingMat.uniforms.uProgress.value = 0;
    slot.outerRingMat.uniforms.uOpacity.value = 1;
    slot.outerRingMat.uniforms.uTime.value = this.elapsed;

    this.applyUniformColors(slot.innerRingMat, safeHex, 0xfff4c8, 0.075, 1.58, 1.74);
    slot.innerRingMat.uniforms.uProgress.value = 0;
    slot.innerRingMat.uniforms.uOpacity.value = 1;
    slot.innerRingMat.uniforms.uTime.value = this.elapsed;

    // 10 directional sculpted spark needles bursting radially around the clash plane
    this.tmpCol.setHex(safeHex);
    setDarkCore(this.tmpCore, this.tmpCol, 0.085);
    const rr = clamp(this.tmpCol.r * 1.72, 0, COMBAT_VFX_MAX_HDR);
    const rg = clamp(this.tmpCol.g * 1.72, 0, COMBAT_VFX_MAX_HDR);
    const rb = clamp(this.tmpCol.b * 1.72, 0, COMBAT_VFX_MAX_HDR);

    const baseAngle = this.rand() * Math.PI * 2;
    for (let i = 0; i < PARRY_SPARK_COUNT; i++) {
      const idx = this.acquireIndex(this.sparkPool.slots);
      const s = this.sparkPool.slots[idx];

      // Evenly distributed radial burst in the clash plane + subtle forward normal cone spread
      const ang = baseAngle + (i / PARRY_SPARK_COUNT) * Math.PI * 2 + (this.rand() - 0.5) * 0.28;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const normBias = (this.rand() - 0.22) * 0.52;
      const dx = this.tmpRight.x * ca + this.tmpUp.x * sa + this.tmpAxis.x * normBias;
      const dy = this.tmpRight.y * ca + this.tmpUp.y * sa + this.tmpAxis.y * normBias;
      const dz = this.tmpRight.z * ca + this.tmpUp.z * sa + this.tmpAxis.z * normBias;
      const inv = 1 / Math.max(1e-6, Math.hypot(dx, dy, dz));
      const speed = lerp(8.4, 14.2, this.rand());

      s.active = true;
      s.age = 0;
      s.dur = lerp(0.24, 0.42, this.rand());
      s.x = pos.x + dx * inv * 0.08;
      s.y = pos.y + dy * inv * 0.08;
      s.z = pos.z + dz * inv * 0.08;
      s.vx = dx * inv * speed;
      s.vy = dy * inv * speed;
      s.vz = dz * inv * speed;
      s.drag = lerp(6.2, 8.6, this.rand());
      s.gravity = lerp(5.5, 9.5, this.rand());
      s.baseLen = lerp(0.52, 0.86, this.rand());
      s.baseRad = lerp(0.36, 0.52, this.rand());

      const vGain = 0.88 + this.rand() * 0.2;
      s.r = clamp(rr * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.g = clamp(rg * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.b = clamp(rb * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.cr = this.tmpCore.r;
      s.cg = this.tmpCore.g;
      s.cb = this.tmpCore.b;

      this.writeBallisticInstance(this.sparkPool, idx, s, 0, 0.95, 0.14);
    }
    this.markBallisticDirty(this.sparkPool);
  }

  /**
   * Spawns a directional sculpted hit-impact burst at `pos` oriented along strike `dir`,
   * styled by `'melee' | 'crit' | 'void' | 'solar' | 'frost' | 'lightning'`:
   * - Beveled impact-fracture ring perpendicular to `dir`
   * - Style-distinct 3D accent (crimson-gold X-cross for `crit`, gilded flare for `solar`,
   *   jagged 3D electric arc cluster for `lightning`, void pinch-fracture for `void`)
   * - Directional sculpted shard burst erupting along `dir`
   */
  spawnHitImpact(pos: Vec3Like, dir: Vec3Like, style: CombatHitStyle = 'melee'): void {
    if (this.disposed || !isValidVec3(pos)) return;
    const preset = resolveHitStyle(style);

    safeUnitVec(dir, 0, 0, 1, this.tmpAxis);
    buildOrthoBasis(this.tmpAxis, this.tmpRight, this.tmpUp);

    const slot = this.acquireSlot(this.hitImpacts);
    slot.active = true;
    slot.age = 0;
    slot.ringDur = preset.ringDur;
    slot.ringStart = preset.ringStart;
    slot.ringEnd = preset.ringEnd;
    slot.ringSpin = (this.rand() > 0.5 ? 1 : -1) * (2.6 + this.rand() * 2.2);
    slot.implodePinch = preset.implodePinch;
    slot.accentActive = preset.accentKind !== 'none';
    slot.accentDur = preset.accentDur;
    slot.accentScale = preset.accentScale;
    slot.accentSpin = preset.accentKind === 'lightning' ? 0 : (this.rand() > 0.5 ? 1 : -1) * 3.4;
    slot.dur = Math.max(slot.ringDur, slot.accentActive ? slot.accentDur : 0);

    // Orient beveled impact-fracture ring cleanly along strike direction
    this.tmpQuatA.setFromUnitVectors(AXIS_Z, this.tmpAxis);
    this.tmpQuatB.setFromAxisAngle(AXIS_Z, this.rand() * Math.PI * 2);

    slot.ringMesh.position.set(pos.x, pos.y, pos.z);
    slot.ringMesh.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
    slot.ringMesh.scale.setScalar(slot.ringStart);
    slot.ringMesh.visible = true;

    this.applyUniformColors(
      slot.ringMat,
      preset.rimHex,
      preset.hotHex,
      preset.coreTint,
      preset.hdrGain,
      preset.hotGain,
    );
    slot.ringMat.uniforms.uProgress.value = 0;
    slot.ringMat.uniforms.uOpacity.value = 1;
    slot.ringMat.uniforms.uTime.value = this.elapsed;
    slot.ringMat.uniforms.uTicks.value = style === 'frost' ? 6 : style === 'lightning' ? 10 : 8;

    // Configure style-distinct sculpted accent mesh (zero allocation geometry swap)
    if (slot.accentActive) {
      slot.accentMesh.geometry =
        preset.accentKind === 'lightning' ? this.lightningArcGeo : this.critCrossGeo;
      slot.accentMesh.position.set(pos.x, pos.y, pos.z);
      this.tmpQuatB.setFromAxisAngle(AXIS_Z, this.rand() * Math.PI * 2);
      slot.accentMesh.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
      slot.accentMesh.scale.setScalar(0.18 * slot.accentScale);
      slot.accentMesh.visible = true;

      this.applyUniformColors(
        slot.accentMat,
        preset.rimHex,
        preset.hotHex,
        preset.coreTint,
        preset.hdrGain,
        preset.hotGain,
      );
      slot.accentMat.uniforms.uProgress.value = 0;
      slot.accentMat.uniforms.uOpacity.value = 1;
      slot.accentMat.uniforms.uFlicker.value = preset.accentKind === 'lightning' ? 1.0 : 0.0;
    } else {
      slot.accentMesh.visible = false;
      slot.accentMat.uniforms.uOpacity.value = 0;
    }

    // Directional sculpted shard burst along strike `dir`
    this.tmpCol.setHex(preset.rimHex & 0xffffff);
    setDarkCore(this.tmpCore, this.tmpCol, preset.coreTint);
    const rr = clamp(this.tmpCol.r * preset.hdrGain, 0, COMBAT_VFX_MAX_HDR);
    const rg = clamp(this.tmpCol.g * preset.hdrGain, 0, COMBAT_VFX_MAX_HDR);
    const rb = clamp(this.tmpCol.b * preset.hdrGain, 0, COMBAT_VFX_MAX_HDR);

    for (let i = 0; i < preset.shardCount; i++) {
      const idx = this.acquireIndex(this.hitShardPool.slots);
      const s = this.hitShardPool.slots[idx];

      // 75% tight directional spray cone along strike dir, 25% wide radial ricochet shards
      const isRicochet = i % 4 === 3;
      const coneAng = (i / preset.shardCount) * Math.PI * 2 + (this.rand() - 0.5) * 0.45;
      const spread = isRicochet ? lerp(0.62, 1.15, this.rand()) : lerp(0.14, 0.56, this.rand());
      const fwdBias = isRicochet ? lerp(0.15, 0.55, this.rand()) : lerp(0.85, 1.28, this.rand());

      const ca = Math.cos(coneAng);
      const sa = Math.sin(coneAng);
      const dx = this.tmpAxis.x * fwdBias + (this.tmpRight.x * ca + this.tmpUp.x * sa) * spread;
      const dy = this.tmpAxis.y * fwdBias + (this.tmpRight.y * ca + this.tmpUp.y * sa) * spread;
      const dz = this.tmpAxis.z * fwdBias + (this.tmpRight.z * ca + this.tmpUp.z * sa) * spread;
      const inv = 1 / Math.max(1e-6, Math.hypot(dx, dy, dz));
      const speed = lerp(preset.shardSpeedMin, preset.shardSpeedMax, this.rand());

      s.active = true;
      s.age = 0;
      s.dur = lerp(0.22, 0.38, this.rand());
      s.x = pos.x + dx * inv * 0.07;
      s.y = pos.y + dy * inv * 0.07;
      s.z = pos.z + dz * inv * 0.07;
      s.vx = dx * inv * speed;
      s.vy = dy * inv * speed;
      s.vz = dz * inv * speed;
      s.drag = style === 'void' ? lerp(5.2, 7.2, this.rand()) : lerp(4.6, 6.8, this.rand());
      s.gravity = style === 'void' ? 1.8 : style === 'lightning' ? 3.5 : lerp(6.8, 10.5, this.rand());
      s.baseLen = preset.shardLen * lerp(0.76, 1.32, this.rand());
      s.baseRad = preset.shardRad * lerp(0.8, 1.24, this.rand());

      const vGain = 0.88 + this.rand() * 0.22;
      s.r = clamp(rr * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.g = clamp(rg * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.b = clamp(rb * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.cr = this.tmpCore.r;
      s.cg = this.tmpCore.g;
      s.cb = this.tmpCore.b;

      this.writeBallisticInstance(this.hitShardPool, idx, s, 0, 0.95, 0.13);
    }
    this.markBallisticDirty(this.hitShardPool);
  }

  /**
   * Spawns a swept aerodynamic dodge vortex at `pos` aligned with `moveDir`:
   * - Helical swept airfoil wind-ribbon torus expanding & swirling around `moveDir`
   * - 8 trailing slipstream crescent shards spiraling backward along `-moveDir`
   */
  spawnDodgeVortex(pos: Vec3Like, moveDir: Vec3Like, accentHex = 0x7ce8ff): void {
    if (this.disposed || !isValidVec3(pos)) return;
    const safeHex = Number.isFinite(accentHex) ? (accentHex & 0xffffff) : 0x7ce8ff;

    safeUnitVec(moveDir, 0, 0, 1, this.tmpAxis);
    buildOrthoBasis(this.tmpAxis, this.tmpRight, this.tmpUp);

    const slot = this.acquireSlot(this.dodgeVortices);
    slot.active = true;
    slot.age = 0;
    slot.dur = 0.36;
    slot.x = pos.x;
    slot.y = pos.y;
    slot.z = pos.z;
    slot.dx = this.tmpAxis.x;
    slot.dy = this.tmpAxis.y;
    slot.dz = this.tmpAxis.z;
    slot.spinSpeed = (this.rand() > 0.5 ? 1 : -1) * (8.6 + this.rand() * 2.8);

    this.tmpQuatA.setFromUnitVectors(AXIS_Z, this.tmpAxis);
    this.tmpQuatB.setFromAxisAngle(AXIS_Z, this.rand() * Math.PI * 2);
    slot.mesh.position.set(pos.x, pos.y, pos.z);
    slot.mesh.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
    slot.mesh.scale.set(0.38, 0.38, 0.65);
    slot.mesh.visible = true;

    this.applyUniformColors(slot.mat, safeHex, 0xdcf8ff, 0.075, 1.62, 1.78);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uOpacity.value = 1;
    slot.mat.uniforms.uTime.value = this.elapsed;

    // 8 trailing aerodynamic slipstream crescent shards spiraling along `-moveDir`
    this.tmpCol.setHex(safeHex);
    setDarkCore(this.tmpCore, this.tmpCol, 0.08);
    const rr = clamp(this.tmpCol.r * 1.65, 0, COMBAT_VFX_MAX_HDR);
    const rg = clamp(this.tmpCol.g * 1.65, 0, COMBAT_VFX_MAX_HDR);
    const rb = clamp(this.tmpCol.b * 1.65, 0, COMBAT_VFX_MAX_HDR);

    const baseAng = this.rand() * Math.PI * 2;
    const swirlDir = slot.spinSpeed >= 0 ? 1 : -1;
    for (let i = 0; i < DODGE_CRESCENT_COUNT; i++) {
      const idx = this.acquireIndex(this.crescentPool.slots);
      const s = this.crescentPool.slots[idx];

      const ang = baseAng + (i / DODGE_CRESCENT_COUNT) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // Tangent around the vortex ring for helical slipstream
      const ta = -sa * swirlDir;
      const tb = ca * swirlDir;

      const ringR = lerp(0.36, 0.68, this.rand());
      const zStagger = lerp(-0.35, 0.25, i / DODGE_CRESCENT_COUNT);

      s.active = true;
      s.age = 0;
      s.dur = lerp(0.26, 0.44, this.rand());
      s.x = pos.x + (this.tmpRight.x * ca + this.tmpUp.x * sa) * ringR + this.tmpAxis.x * zStagger;
      s.y = pos.y + (this.tmpRight.y * ca + this.tmpUp.y * sa) * ringR + this.tmpAxis.y * zStagger;
      s.z = pos.z + (this.tmpRight.z * ca + this.tmpUp.z * sa) * ringR + this.tmpAxis.z * zStagger;

      const backSpeed = lerp(4.2, 7.6, this.rand());
      const outSpeed = lerp(1.4, 2.8, this.rand());
      const swirlSpeed = lerp(2.2, 4.0, this.rand());
      s.vx = -this.tmpAxis.x * backSpeed + (this.tmpRight.x * ca + this.tmpUp.x * sa) * outSpeed + (this.tmpRight.x * ta + this.tmpUp.x * tb) * swirlSpeed;
      s.vy = -this.tmpAxis.y * backSpeed + (this.tmpRight.y * ca + this.tmpUp.y * sa) * outSpeed + (this.tmpRight.y * ta + this.tmpUp.y * tb) * swirlSpeed;
      s.vz = -this.tmpAxis.z * backSpeed + (this.tmpRight.z * ca + this.tmpUp.z * sa) * outSpeed + (this.tmpRight.z * ta + this.tmpUp.z * tb) * swirlSpeed;
      s.drag = lerp(4.4, 6.2, this.rand());
      s.gravity = 0.6;
      s.baseLen = lerp(0.46, 0.72, this.rand());
      s.baseRad = lerp(0.44, 0.64, this.rand());

      const vGain = 0.86 + this.rand() * 0.22;
      s.r = clamp(rr * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.g = clamp(rg * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.b = clamp(rb * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.cr = this.tmpCore.r;
      s.cg = this.tmpCore.g;
      s.cb = this.tmpCore.b;

      this.writeBallisticInstance(this.crescentPool, idx, s, 0, 0.92, 0.11);
    }
    this.markBallisticDirty(this.crescentPool);
  }

  /**
   * Spawns a heavy ground-slam impact at `pos` with perimeter `radius`:
   * - Radial ring of 12 tilted faceted earthen/obsidian rock-spike wedges erupting around the
   *   perimeter with glowing HDR fissure seams
   * - Rising concentric dust/energy shockwave dome + perimeter ground fracture ring
   */
  spawnGroundSlam(pos: Vec3Like, radius: number, accentHex = 0xff8438): void {
    if (this.disposed || !isValidVec3(pos)) return;
    const safeRadius = clamp(finiteOr(radius, 3.0), 0.6, 24.0);
    const safeHex = Number.isFinite(accentHex) ? (accentHex & 0xffffff) : 0xff8438;

    const slot = this.acquireSlot(this.groundSlams);
    slot.active = true;
    slot.age = 0;
    slot.dur = 0.58;
    slot.radius = safeRadius;

    // Rising concentric shockwave dome anchored on ground
    slot.domeMesh.position.set(pos.x, pos.y + 0.02, pos.z);
    slot.domeMesh.rotation.set(0, this.rand() * Math.PI * 2, 0);
    slot.domeMesh.scale.set(safeRadius * 0.22, safeRadius * 0.16, safeRadius * 0.22);
    slot.domeMesh.visible = true;

    this.applyUniformColors(slot.domeMat, safeHex, 0xffe2a4, 0.09, 1.62, 1.78);
    slot.domeMat.uniforms.uProgress.value = 0;
    slot.domeMat.uniforms.uOpacity.value = 1;
    slot.domeMat.uniforms.uTime.value = this.elapsed;

    // Ground-hugging perimeter fracture ring (XY ring rotated flat onto XZ plane)
    slot.ringMesh.position.set(pos.x, pos.y + 0.06, pos.z);
    slot.ringMesh.rotation.set(-Math.PI * 0.5, 0, this.rand() * Math.PI * 2);
    slot.ringMesh.scale.setScalar(safeRadius * 0.24);
    slot.ringMesh.visible = true;

    this.applyUniformColors(slot.ringMat, safeHex, 0xffe6b0, 0.085, 1.66, 1.8);
    slot.ringMat.uniforms.uProgress.value = 0;
    slot.ringMat.uniforms.uOpacity.value = 1;
    slot.ringMat.uniforms.uTime.value = this.elapsed;

    // Radial ring of 12 tilted faceted earthen/obsidian rock-spike wedges erupting around perimeter
    this.tmpCol.setHex(safeHex);
    setDarkCore(this.tmpCore, this.tmpCol, 0.09);
    const rr = clamp(this.tmpCol.r * 1.68, 0, COMBAT_VFX_MAX_HDR);
    const rg = clamp(this.tmpCol.g * 1.68, 0, COMBAT_VFX_MAX_HDR);
    const rb = clamp(this.tmpCol.b * 1.68, 0, COMBAT_VFX_MAX_HDR);

    const baseAng = this.rand() * Math.PI * 2;
    const heightScale = clamp(safeRadius * 0.34, 0.65, 2.35);
    const radScale = clamp(safeRadius * 0.22, 0.45, 1.55);

    for (let i = 0; i < SLAM_ROCK_SPIKE_COUNT; i++) {
      const idx = this.acquireIndex(this.rockSpikes);
      const s = this.rockSpikes[idx];

      const ang = baseAng + (i / SLAM_ROCK_SPIKE_COUNT) * Math.PI * 2 + (this.rand() - 0.5) * 0.16;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ringDist = safeRadius * lerp(0.76, 1.02, this.rand());
      const outTilt = lerp(0.24, 0.52, this.rand());
      const sinT = Math.sin(outTilt);
      const cosT = Math.cos(outTilt);

      s.active = true;
      s.age = 0;
      s.dur = lerp(0.62, 0.84, this.rand());
      s.baseX = pos.x + ca * ringDist;
      s.baseY = pos.y - 0.04;
      s.baseZ = pos.z + sa * ringDist;
      s.dx = ca * sinT;
      s.dy = cosT;
      s.dz = sa * sinT;
      // Alternating tall/medium wedge silhouette around the perimeter
      const alt = i % 2 === 0 ? 1.12 : 0.82;
      s.peakHeight = heightScale * alt * lerp(0.84, 1.18, this.rand());
      s.baseRadius = radScale * alt * lerp(0.82, 1.16, this.rand());

      const vGain = 0.88 + this.rand() * 0.2;
      s.r = clamp(rr * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.g = clamp(rg * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.b = clamp(rb * vGain, 0, COMBAT_VFX_MAX_HDR);
      s.cr = this.tmpCore.r;
      s.cg = this.tmpCore.g;
      s.cb = this.tmpCore.b;

      this.writeRockSpikeInstance(idx, s, 0, 0.12, s.peakHeight * 0.42, 0.96);
    }
    this.markRockBuffersDirty();
  }

  // ==========================================================================
  // 8. Frame Update (Zero Allocations, NaN-Safe), Clear & Idempotent Disposal
  // ==========================================================================

  private updateBallisticPool(pool: InstancedBallisticPool, step: number, stretchGain: number): void {
    let dirty = false;
    const lifeArr = pool.aLife.array as Float32Array;
    const slots = pool.slots;

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      dirty = true;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        lifeArr[i * 2] = 1;
        lifeArr[i * 2 + 1] = 0;
        continue;
      }

      const damp = Math.exp(-s.drag * step);
      s.vx *= damp;
      s.vy = s.vy * damp - s.gravity * step;
      s.vz *= damp;
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.z += s.vz * step;

      const u = clamp(s.age / s.dur, 0, 1);
      const alpha = u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.5);
      this.writeBallisticInstance(pool, i, s, u, alpha * 0.95, stretchGain);
    }

    if (dirty) this.markBallisticDirty(pool);
  }

  update(dt: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(dt) || dt <= 0) return;
    const step = Math.min(dt, 0.1);
    this.elapsed += step;

    // 1) Advance instanced ballistic spark needles, hit shards & slipstream crescents
    this.updateBallisticPool(this.sparkPool, step, 0.14);
    this.updateBallisticPool(this.hitShardPool, step, 0.13);
    this.updateBallisticPool(this.crescentPool, step, 0.11);

    // 2) Advance instanced erupting rock-spike wedges
    let rocksDirty = false;
    const rockLife = this.rockLifeAttr.array as Float32Array;
    for (let i = 0; i < this.rockSpikes.length; i++) {
      const s = this.rockSpikes[i];
      if (!s.active) continue;
      rocksDirty = true;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        rockLife[i * 2] = 1;
        rockLife[i * 2 + 1] = 0;
        continue;
      }

      const u = clamp(s.age / s.dur, 0, 1);
      let eruptScale: number;
      let sinkOffset: number;
      let alpha: number;
      if (u < 0.18) {
        // Explosive snap eruption from beneath the floor with slight overshoot
        const k = easeOutBack(u / 0.18, 1.75);
        eruptScale = clamp(lerp(0.12, 1.0, k), 0.1, 1.18);
        sinkOffset = (1 - clamp(k, 0, 1)) * s.peakHeight * 0.42;
        alpha = 0.98;
      } else if (u < 0.62) {
        // Weighted planted hold while magma/energy fissures pulse and cool
        const settle = smoothstep(0.18, 0.34, u);
        eruptScale = lerp(1.06, 1.0, settle);
        sinkOffset = 0;
        alpha = 0.98;
      } else {
        // Weighted subsidence back into terrain + clean dissolve
        const sub = (u - 0.62) / 0.38;
        const subEase = easeInQuad(sub);
        eruptScale = lerp(1.0, 0.45, subEase);
        sinkOffset = subEase * s.peakHeight * 0.72;
        alpha = Math.pow(1 - sub, 1.35) * 0.98;
      }

      this.writeRockSpikeInstance(i, s, u, eruptScale, sinkOffset, alpha);
    }
    if (rocksDirty) this.markRockBuffersDirty();

    // 3) Advance Parry Clash bursts (8-point starburst + twin counter-rotating metallic shock rings)
    for (let i = 0; i < this.parryClashes.length; i++) {
      const p = this.parryClashes[i];
      if (!p.active) continue;
      p.age += step;
      if (p.age >= p.dur) {
        p.active = false;
        p.starMesh.visible = false;
        p.outerRingMesh.visible = false;
        p.innerRingMesh.visible = false;
        p.starMat.uniforms.uOpacity.value = 0;
        p.outerRingMat.uniforms.uOpacity.value = 0;
        p.innerRingMat.uniforms.uOpacity.value = 0;
        continue;
      }

      // 8-point starburst: anticipation pop -> overshoot -> crisp hold -> razor erosion
      if (p.age < p.starDur) {
        const u = clamp(p.age / p.starDur, 0, 1);
        let sc: number;
        if (u < 0.18) {
          sc = lerp(0.16, 1.48, clamp(easeOutBack(u / 0.18, 2.1), 0, 1.24));
        } else if (u < 0.38) {
          sc = lerp(1.52, 1.28, (u - 0.18) / 0.2);
        } else {
          sc = lerp(1.28, 1.44, (u - 0.38) / 0.62);
        }
        p.starMesh.scale.setScalar(sc);
        this.tmpQuatB.setFromAxisAngle(AXIS_Z, p.starSpin * (1 - u * 0.65) * step);
        p.starMesh.quaternion.multiply(this.tmpQuatB);
        const fade = u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.45);
        p.starMat.uniforms.uProgress.value = u;
        p.starMat.uniforms.uOpacity.value = fade * 0.96;
      } else {
        p.starMesh.visible = false;
        p.starMat.uniforms.uOpacity.value = 0;
      }

      // Outer metallic shock ring (positive spin)
      if (p.age < p.outerDur) {
        const u = clamp(p.age / p.outerDur, 0, 1);
        const ease = easeOutExpo(u);
        p.outerRingMesh.scale.setScalar(lerp(0.22, 2.38, ease));
        this.tmpQuatB.setFromAxisAngle(AXIS_Z, p.outerSpin * (1 - u * 0.55) * step);
        p.outerRingMesh.quaternion.multiply(this.tmpQuatB);
        p.outerRingMat.uniforms.uProgress.value = u;
        p.outerRingMat.uniforms.uOpacity.value = Math.pow(1 - u, 1.42) * 0.95;
        p.outerRingMat.uniforms.uTime.value = this.elapsed;
      } else {
        p.outerRingMesh.visible = false;
        p.outerRingMat.uniforms.uOpacity.value = 0;
      }

      // Inner counter-rotating metallic shock ring (negative spin)
      if (p.age < p.innerDur) {
        const u = clamp(p.age / p.innerDur, 0, 1);
        const ease = easeOutExpo(u);
        p.innerRingMesh.scale.setScalar(lerp(0.16, 1.66, ease));
        this.tmpQuatB.setFromAxisAngle(AXIS_Z, p.innerSpin * (1 - u * 0.5) * step);
        p.innerRingMesh.quaternion.multiply(this.tmpQuatB);
        p.innerRingMat.uniforms.uProgress.value = u;
        p.innerRingMat.uniforms.uOpacity.value = Math.pow(1 - u, 1.38) * 0.94;
        p.innerRingMat.uniforms.uTime.value = this.elapsed;
      } else {
        p.innerRingMesh.visible = false;
        p.innerRingMat.uniforms.uOpacity.value = 0;
      }
    }

    // 4) Advance Hit Impact fracture rings & style accents
    for (let i = 0; i < this.hitImpacts.length; i++) {
      const h = this.hitImpacts[i];
      if (!h.active) continue;
      h.age += step;
      if (h.age >= h.dur) {
        h.active = false;
        h.ringMesh.visible = false;
        h.accentMesh.visible = false;
        h.ringMat.uniforms.uOpacity.value = 0;
        h.accentMat.uniforms.uOpacity.value = 0;
        continue;
      }

      if (h.age < h.ringDur) {
        const u = clamp(h.age / h.ringDur, 0, 1);
        let sc: number;
        if (h.implodePinch && u < 0.15) {
          // Void spatial micro-pinch anticipation before snapping open
          sc = lerp(h.ringStart * 1.15, h.ringStart * 0.62, u / 0.15);
        } else {
          const adjU = h.implodePinch ? (u - 0.15) / 0.85 : u;
          sc = lerp(h.ringStart, h.ringEnd, easeOutExpo(adjU));
        }
        h.ringMesh.scale.setScalar(sc);
        this.tmpQuatB.setFromAxisAngle(AXIS_Z, h.ringSpin * step);
        h.ringMesh.quaternion.multiply(this.tmpQuatB);
        h.ringMat.uniforms.uProgress.value = u;
        h.ringMat.uniforms.uOpacity.value = Math.pow(1 - u, 1.4) * 0.95;
        h.ringMat.uniforms.uTime.value = this.elapsed;
      } else {
        h.ringMesh.visible = false;
        h.ringMat.uniforms.uOpacity.value = 0;
      }

      if (h.accentActive && h.age < h.accentDur) {
        const u = clamp(h.age / h.accentDur, 0, 1);
        const pop = u < 0.22 ? clamp(easeOutBack(u / 0.22, 2.0), 0, 1.24) : lerp(1.12, 0.94, (u - 0.22) / 0.78);
        h.accentMesh.scale.setScalar(h.accentScale * lerp(0.18, 1.0, pop));
        if (h.accentSpin !== 0) {
          this.tmpQuatB.setFromAxisAngle(AXIS_Z, h.accentSpin * step);
          h.accentMesh.quaternion.multiply(this.tmpQuatB);
        }
        const fade = u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.45);
        h.accentMat.uniforms.uProgress.value = u;
        h.accentMat.uniforms.uOpacity.value = fade * 0.95;
      } else if (h.accentMesh.visible) {
        h.accentMesh.visible = false;
        h.accentMat.uniforms.uOpacity.value = 0;
      }
    }

    // 5) Advance Dodge Vortex wind-ribbon toruses
    for (let i = 0; i < this.dodgeVortices.length; i++) {
      const d = this.dodgeVortices[i];
      if (!d.active) continue;
      d.age += step;
      if (d.age >= d.dur) {
        d.active = false;
        d.mesh.visible = false;
        d.mat.uniforms.uOpacity.value = 0;
        continue;
      }

      const u = clamp(d.age / d.dur, 0, 1);
      const ease = easeOutExpo(u);
      const radial = lerp(0.38, 1.58, ease);
      const axial = lerp(0.65, 1.42, ease);
      // Aerodynamic slipstream drift trailing slightly behind movement
      const drift = (1 - Math.exp(-d.age * 4.6)) * 0.65;
      d.mesh.position.set(d.x - d.dx * drift, d.y - d.dy * drift, d.z - d.dz * drift);
      d.mesh.scale.set(radial, radial, axial);
      this.tmpQuatB.setFromAxisAngle(AXIS_Z, d.spinSpeed * (1 - u * 0.45) * step);
      d.mesh.quaternion.multiply(this.tmpQuatB);

      const fade = u < 0.1 ? u / 0.1 : Math.pow(1 - (u - 0.1) / 0.9, 1.38);
      d.mat.uniforms.uProgress.value = u;
      d.mat.uniforms.uOpacity.value = fade * 0.92;
      d.mat.uniforms.uTime.value = this.elapsed;
    }

    // 6) Advance Ground Slam shockwave domes & perimeter fracture rings
    for (let i = 0; i < this.groundSlams.length; i++) {
      const g = this.groundSlams[i];
      if (!g.active) continue;
      g.age += step;
      if (g.age >= g.dur) {
        g.active = false;
        g.domeMesh.visible = false;
        g.ringMesh.visible = false;
        g.domeMat.uniforms.uOpacity.value = 0;
        g.ringMat.uniforms.uOpacity.value = 0;
        continue;
      }

      const u = clamp(g.age / g.dur, 0, 1);
      const expand = easeOutExpo(u);
      const rad = g.radius * lerp(0.22, 1.08, expand);
      // Rising shockwave dome crests early (~24% life) then settles smoothly as pressure dissipates
      const yProfile = u < 0.26 ? easeOutBack(u / 0.26, 1.35) : lerp(1.06, 0.72, (u - 0.26) / 0.74);
      const domeH = clamp(g.radius * 0.56, 0.9, 4.4) * clamp(yProfile, 0.15, 1.2);
      g.domeMesh.scale.set(rad, domeH, rad);
      g.domeMesh.rotation.y += 1.4 * step;
      const domeFade = u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.45);
      g.domeMat.uniforms.uProgress.value = u;
      g.domeMat.uniforms.uOpacity.value = domeFade * 0.92;
      g.domeMat.uniforms.uTime.value = this.elapsed;

      g.ringMesh.scale.setScalar(g.radius * lerp(0.24, 1.18, expand));
      g.ringMesh.rotation.z += 2.2 * step;
      g.ringMat.uniforms.uProgress.value = u;
      g.ringMat.uniforms.uOpacity.value = Math.pow(1 - u, 1.35) * 0.94;
      g.ringMat.uniforms.uTime.value = this.elapsed;
    }
  }

  /** Immediately hides and resets every active VFX slot without disposing GPU resources. */
  clear(): void {
    const resetBallistic = (pool: InstancedBallisticPool): void => {
      const lifeArr = pool.aLife.array as Float32Array;
      for (let i = 0; i < pool.slots.length; i++) {
        pool.slots[i].active = false;
        pool.slots[i].age = 0;
        lifeArr[i * 2] = 0;
        lifeArr[i * 2 + 1] = 0;
      }
      pool.aLife.needsUpdate = true;
    };

    resetBallistic(this.sparkPool);
    resetBallistic(this.hitShardPool);
    resetBallistic(this.crescentPool);

    const rockLife = this.rockLifeAttr.array as Float32Array;
    for (let i = 0; i < this.rockSpikes.length; i++) {
      this.rockSpikes[i].active = false;
      this.rockSpikes[i].age = 0;
      rockLife[i * 2] = 0;
      rockLife[i * 2 + 1] = 0;
    }
    this.rockLifeAttr.needsUpdate = true;

    for (let i = 0; i < this.parryClashes.length; i++) {
      const p = this.parryClashes[i];
      p.active = false;
      p.age = 0;
      p.starMesh.visible = false;
      p.outerRingMesh.visible = false;
      p.innerRingMesh.visible = false;
      p.starMat.uniforms.uOpacity.value = 0;
      p.outerRingMat.uniforms.uOpacity.value = 0;
      p.innerRingMat.uniforms.uOpacity.value = 0;
    }

    for (let i = 0; i < this.hitImpacts.length; i++) {
      const h = this.hitImpacts[i];
      h.active = false;
      h.age = 0;
      h.ringMesh.visible = false;
      h.accentMesh.visible = false;
      h.ringMat.uniforms.uOpacity.value = 0;
      h.accentMat.uniforms.uOpacity.value = 0;
    }

    for (let i = 0; i < this.dodgeVortices.length; i++) {
      const d = this.dodgeVortices[i];
      d.active = false;
      d.age = 0;
      d.mesh.visible = false;
      d.mat.uniforms.uOpacity.value = 0;
    }

    for (let i = 0; i < this.groundSlams.length; i++) {
      const g = this.groundSlams[i];
      g.active = false;
      g.age = 0;
      g.domeMesh.visible = false;
      g.ringMesh.visible = false;
      g.domeMat.uniforms.uOpacity.value = 0;
      g.ringMat.uniforms.uOpacity.value = 0;
    }
  }

  /** Idempotent GPU + scene-graph cleanup. Safe to call multiple times. */
  dispose(): void {
    if (this.disposed) return;
    this.clear();
    this.disposed = true;

    this.group.visible = false;
    this.scene.remove(this.group);

    this.starburstGeo.dispose();
    this.metallicRingGeo.dispose();
    this.fractureRingGeo.dispose();
    this.critCrossGeo.dispose();
    this.lightningArcGeo.dispose();
    this.windRibbonGeo.dispose();
    this.domeGeo.dispose();

    this.sparkPool.geo.dispose();
    this.sparkPool.mat.dispose();
    this.hitShardPool.geo.dispose();
    this.hitShardPool.mat.dispose();
    this.crescentPool.geo.dispose();
    this.crescentPool.mat.dispose();

    this.rockSpikeGeo.dispose();
    this.rockSpikeMat.dispose();

    for (let i = 0; i < this.parryClashes.length; i++) {
      const p = this.parryClashes[i];
      p.starMat.dispose();
      p.outerRingMat.dispose();
      p.innerRingMat.dispose();
    }
    for (let i = 0; i < this.hitImpacts.length; i++) {
      const h = this.hitImpacts[i];
      h.ringMat.dispose();
      h.accentMat.dispose();
    }
    for (let i = 0; i < this.dodgeVortices.length; i++) {
      this.dodgeVortices[i].mat.dispose();
    }
    for (let i = 0; i < this.groundSlams.length; i++) {
      const g = this.groundSlams[i];
      g.domeMat.dispose();
      g.ringMat.dispose();
    }
  }

  // ==========================================================================
  // 9. Telemetry / Diagnostics (Zero-Allocation)
  // ==========================================================================

  get isDisposed(): boolean {
    return this.disposed;
  }

  activeParryCount(): number {
    let n = 0;
    for (let i = 0; i < this.parryClashes.length; i++) if (this.parryClashes[i].active) n++;
    return n;
  }

  activeHitImpactCount(): number {
    let n = 0;
    for (let i = 0; i < this.hitImpacts.length; i++) if (this.hitImpacts[i].active) n++;
    return n;
  }

  activeDodgeVortexCount(): number {
    let n = 0;
    for (let i = 0; i < this.dodgeVortices.length; i++) if (this.dodgeVortices[i].active) n++;
    return n;
  }

  activeGroundSlamCount(): number {
    let n = 0;
    for (let i = 0; i < this.groundSlams.length; i++) if (this.groundSlams[i].active) n++;
    return n;
  }

  activeSparkNeedleCount(): number {
    let n = 0;
    for (let i = 0; i < this.sparkPool.slots.length; i++) if (this.sparkPool.slots[i].active) n++;
    return n;
  }

  activeHitShardCount(): number {
    let n = 0;
    for (let i = 0; i < this.hitShardPool.slots.length; i++) if (this.hitShardPool.slots[i].active) n++;
    return n;
  }

  activeCrescentShardCount(): number {
    let n = 0;
    for (let i = 0; i < this.crescentPool.slots.length; i++) if (this.crescentPool.slots[i].active) n++;
    return n;
  }

  activeRockSpikeCount(): number {
    let n = 0;
    for (let i = 0; i < this.rockSpikes.length; i++) if (this.rockSpikes[i].active) n++;
    return n;
  }

  activeCount(): number {
    return (
      this.activeParryCount() +
      this.activeHitImpactCount() +
      this.activeDodgeVortexCount() +
      this.activeGroundSlamCount() +
      this.activeSparkNeedleCount() +
      this.activeHitShardCount() +
      this.activeCrescentShardCount() +
      this.activeRockSpikeCount()
    );
  }

  getStats(out?: CombatVfxStats): CombatVfxStats {
    const parryClashes = this.activeParryCount();
    const hitImpacts = this.activeHitImpactCount();
    const dodgeVortices = this.activeDodgeVortexCount();
    const groundSlams = this.activeGroundSlamCount();
    const sparkNeedles = this.activeSparkNeedleCount();
    const hitShards = this.activeHitShardCount();
    const crescentShards = this.activeCrescentShardCount();
    const rockSpikes = this.activeRockSpikeCount();
    const totalActive =
      parryClashes +
      hitImpacts +
      dodgeVortices +
      groundSlams +
      sparkNeedles +
      hitShards +
      crescentShards +
      rockSpikes;
    if (out) {
      out.parryClashes = parryClashes;
      out.hitImpacts = hitImpacts;
      out.dodgeVortices = dodgeVortices;
      out.groundSlams = groundSlams;
      out.sparkNeedles = sparkNeedles;
      out.hitShards = hitShards;
      out.crescentShards = crescentShards;
      out.rockSpikes = rockSpikes;
      out.totalActive = totalActive;
      return out;
    }
    return {
      parryClashes,
      hitImpacts,
      dodgeVortices,
      groundSlams,
      sparkNeedles,
      hitShards,
      crescentShards,
      rockSpikes,
      totalActive,
    };
  }
}
