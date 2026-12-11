/**
 * Sculpted 3D Elemental Resonance Pulse-Wave Combat Arts VFX (Milestone B37).
 *
 * Pairs 1:1 with the C37 Solstice Codex (`RESONANCE_PULSE_IDS` & `radiusM`):
 *   1. `solar_flare_ripple`     (radiusM: 8.0) — Multi-tiered brass-and-solar beveled shock-crest wave ring, concentric gilded sunburst ripple collars with dark-bronze cores & warm HDR gold outer bevels, rising solar petal-flare fins & shimmering ember mote ring
 *   2. `glacial_frost_nova`     (radiusM: 7.5) — Hexagonal faceted sapphire-and-glacial frost-wave crown expanding outward, bursting tilted prismatic ice-shard rim wavelets, radial carved frost-crack ground petals & crystalline snow-mist rim collar
 *   3. `tempest_sonic_boom`     (radiusM: 9.0) — Swept aerodynamic wind-shear mach-cone collar, twin counter-rotating cobalt-gold gale ribbons, organic curved multi-octave lightning discharge filaments along the wavefront (ZERO sawtooth zigzags!) & outward rushing air-fin chevrons
 *   4. `nightlord_abyssal_toll` (radiusM: 8.5) — Resonating sculpted gothic obsidian-and-gold phantom toll-bell crest overhead sending out concentric dark-core + pale-violet/gold harmonic standing-wave rings, eclipsed dusk runes & drifting void ash motes
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (100% THREE.NormalBlending on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= RESONANCE_PULSE_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.630 (<= 0.642 on rotating parts, <= 0.65 world-space top-cap)
 *   - Smooth grazing-Fresnel organic aura shaders ONLY (low center alpha ~0.11..0.16, unidirectional FBM flow; ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots, ZERO sawtooth zigzags)
 *   - Exact YXZ aim Euler order (0.00 deg drift), strict ground clearance (minY >= 0.01 across u in [0, 1] & extreme scales)
 *   - Zero-allocation 12-slot pool (3 x 4), 4-stage choreography (anticipation -> detonation -> harmonic -> dissolve), full NaN/Infinity sanitization & 0 unnamed nodes
 */

import * as THREE from 'three';

export const RESONANCE_PULSE_KINDS = [
  'solar_flare_ripple',
  'glacial_frost_nova',
  'tempest_sonic_boom',
  'nightlord_abyssal_toll',
] as const;

export type ResonancePulseKind = (typeof RESONANCE_PULSE_KINDS)[number];
export type ResonancePulseStage = 'anticipation' | 'detonation' | 'harmonic' | 'dissolve';

export const RESONANCE_PULSE_MAX_HDR = 1.80;
export const RESONANCE_PULSE_POOL_PER_KIND = 3;
export const RESONANCE_PULSE_POOL_SIZE = RESONANCE_PULSE_KINDS.length * RESONANCE_PULSE_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface ResonancePulseSpec {
  readonly key: ResonancePulseKind;
  readonly id: ResonancePulseKind;
  readonly label: string;
  readonly elementLabel: string;
  readonly subtitle: string;
  readonly radiusM: number;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.68 so HalfFloat + 5-mip Bloom + ACES preserves deep chroma with 0.000% whiteout)
export const RESONANCE_PULSE_SPECS: readonly ResonancePulseSpec[] = [
  {
    key: 'solar_flare_ripple',
    id: 'solar_flare_ripple',
    label: 'Solar Flare Ripple',
    elementLabel: 'Solar Pulse',
    subtitle: 'Gold Shock Wave · Armour Sear & Poise Stagger',
    radiusM: 8.0,
    defaultDuration: 2.85,
    defaultScale: 1.0,
    patternKind: 0.0,
    primaryHdr: [1.58, 1.02, 0.16],
    secondaryHdr: [1.50, 0.48, 0.10],
    auraCoreRgb: [0.105, 0.038, 0.008],
    darkCoreRgb: [0.044, 0.020, 0.008],
  },
  {
    key: 'glacial_frost_nova',
    id: 'glacial_frost_nova',
    label: 'Glacial Frost Nova',
    elementLabel: 'Frost Pulse',
    subtitle: 'Cryo Ice Ring · Deep Chill & Frost Crack',
    radiusM: 7.5,
    defaultDuration: 2.95,
    defaultScale: 1.0,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.18, 1.62],
    secondaryHdr: [0.42, 1.38, 1.54],
    auraCoreRgb: [0.016, 0.056, 0.150],
    darkCoreRgb: [0.014, 0.034, 0.090],
  },
  {
    key: 'tempest_sonic_boom',
    id: 'tempest_sonic_boom',
    label: 'Tempest Sonic Boom',
    elementLabel: 'Storm Pulse',
    subtitle: 'Cobalt Gale Wave · Gale Knockback & Haste Surge',
    radiusM: 9.0,
    defaultDuration: 2.65,
    defaultScale: 1.0,
    patternKind: 2.0,
    primaryHdr: [0.18, 1.18, 1.64],
    secondaryHdr: [1.46, 1.02, 0.18],
    auraCoreRgb: [0.018, 0.038, 0.138],
    darkCoreRgb: [0.016, 0.026, 0.080],
  },
  {
    key: 'nightlord_abyssal_toll',
    id: 'nightlord_abyssal_toll',
    label: 'Nightlord Abyssal Toll',
    elementLabel: 'Void Pulse',
    subtitle: 'Dark Bell Wave · Poise Drain & Void Silence',
    radiusM: 8.5,
    defaultDuration: 3.15,
    defaultScale: 1.0,
    patternKind: 3.0,
    primaryHdr: [0.96, 0.42, 1.56], // Pale-violet harmonic abyssal standing-wave resonance
    secondaryHdr: [1.48, 0.96, 0.22], // Antique eclipse-gold toll-bell filigree
    auraCoreRgb: [0.028, 0.010, 0.052],
    darkCoreRgb: [0.014, 0.008, 0.028],
  },
];

const PULSE_SPEC_BY_KIND = new Map<ResonancePulseKind, ResonancePulseSpec>(
  RESONANCE_PULSE_SPECS.map((s) => [s.key, s]),
);

export type ResonancePulseVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type ResonancePulseAimInput = number | ResonancePulseVec3Like;

export interface ResonancePulseSpawnOpts {
  readonly scale?: number;
  readonly radiusM?: number;
  readonly duration?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface ResonancePulseModelOpts {
  readonly progress?: number;
  readonly uNorm?: number;
  readonly scale?: number;
  readonly radiusM?: number;
  readonly time?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

export interface ResonancePulseInstance {
  readonly id: number;
  readonly kind: ResonancePulseKind;
  readonly stage: ResonancePulseStage;
  readonly progress: number;
  readonly radiusM: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface ResonancePulseModel {
  readonly kind: ResonancePulseKind;
  readonly spec: ResonancePulseSpec;
  readonly root: THREE.Group;
  readonly pulsePivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly waveLayer: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly moteLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly ownedGeos: THREE.BufferGeometry[];
  readonly ownedMats: THREE.Material[];
  dispose(): void;
}

// ============================================================================
// 1. Math Helpers, sRGB-to-Linear Shading (Isotropic Lum <= 0.630) & Geometry
// ============================================================================

const TAU = Math.PI * 2;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function safeNum(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  const t = clamp(denom === 0 ? 0 : (x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

function easeOutBack(t: number, overshoot = 1.70158): number {
  const c = clamp(t, 0, 1) - 1;
  return 1 + (overshoot + 1) * c * c * c + overshoot * c * c;
}

/** Decodes a packed sRGB hex color (0xRRGGBB) into linear RGB via Math.pow(c, 2.2). */
export function srgbHexToLinear(hex: number): RGB {
  const safeHex = Number.isFinite(hex) ? Math.floor(hex) >>> 0 : 0xffffff;
  const sr = ((safeHex >> 16) & 255) / 255;
  const sg = ((safeHex >> 8) & 255) / 255;
  const sb = (safeHex & 255) / 255;
  return [
    Math.pow(clamp(sr, 0, 1), 2.2),
    Math.pow(clamp(sg, 0, 1), 2.2),
    Math.pow(clamp(sb, 0, 1), 2.2),
  ];
}

/** Sets an HDR color while strictly clamping every channel to <= RESONANCE_PULSE_MAX_HDR (1.80). */
function setPulseHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.68,
): void {
  const cap = Math.min(safeNum(maxCap, 1.68), RESONANCE_PULSE_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface PulseBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const PULSE_KEY_DIR = new THREE.Vector3(0.44, 0.78, 0.44).normalize();
const PULSE_FILL_DIR = new THREE.Vector3(-0.56, 0.30, -0.77).normalize();
const PULSE_VIEW_DIR = new THREE.Vector3(0.30, 0.48, 0.82).normalize();
const PULSE_HALF_VEC = new THREE.Vector3().addVectors(PULSE_KEY_DIR, PULSE_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.630 on EVERY vertex (strictly <= 0.642
 * on rotating parts and <= 0.65 world-space top-cap luminance under any rotation or tilt).
 */
function bakePulseSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: PulseBakeOpts,
): THREE.BufferGeometry {
  geo.computeVertexNormals();
  geo.computeBoundingBox();

  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const [br, bg, bb] = srgbHexToLinear(opts.baseHex);
  const [rr, rg, rb] = srgbHexToLinear(opts.rimHex);
  const aoStrength = opts.aoStrength ?? 0.28;
  const metallicSpec = opts.metallicSpec ?? 0.42;
  const maxLum = Math.min(opts.maxLuminance ?? 0.630, 0.630);

  const bbox = geo.boundingBox;
  const minY = bbox ? bbox.min.y : 0;
  const spanY = bbox ? Math.max(1e-4, bbox.max.y - bbox.min.y) : 1;

  for (let i = 0; i < count; i++) {
    const py = pos.getY(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    const hFrac = clamp((py - minY) / spanY, 0, 1);
    const ao = lerp(1 - aoStrength, 1.0, Math.pow(hFrac, 0.65));

    const keyDot = Math.max(0, nx * PULSE_KEY_DIR.x + ny * PULSE_KEY_DIR.y + nz * PULSE_KEY_DIR.z);
    const fillDot = Math.max(0, nx * PULSE_FILL_DIR.x + ny * PULSE_FILL_DIR.y + nz * PULSE_FILL_DIR.z);
    const hemi = 0.28 + 0.28 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * PULSE_VIEW_DIR.x + ny * PULSE_VIEW_DIR.y + nz * PULSE_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.86;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * PULSE_HALF_VEC.x + ny * PULSE_HALF_VEC.y + nz * PULSE_HALF_VEC.z);
    const spec = Math.pow(ndh, 14) * metallicSpec * (1 - ny * ny * 0.52);

    const lit = (hemi + 0.55 * keyDot + 0.20 * fillDot) * ao;
    let r = br * lit + rr * (rim + spec * 0.70);
    let g = bg * lit + rg * (rim + spec * 0.70);
    let b = bb * lit + rb * (rim + spec * 0.70);

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > maxLum) {
      const s = maxLum / Math.max(1e-5, lum);
      r *= s;
      g *= s;
      b *= s;
    }

    colors[i * 3] = clamp(r, 0, 0.86);
    colors[i * 3 + 1] = clamp(g, 0, 0.86);
    colors[i * 3 + 2] = clamp(b, 0, 0.86);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export interface PulseLoftRing {
  readonly y: number;
  readonly rx: number;
  readonly rz?: number;
  readonly xOffset?: number;
  readonly zOffset?: number;
  readonly twist?: number;
  readonly ridgeAmp?: number;
  readonly ridgeFreq?: number;
}

/**
 * Builds a sculpted multi-ring lofted mesh (gothic phantom toll-bell, faceted ice-shard rim
 * wavelets, solar petal pylons, mach-cone gale collars, ember/ash motes, clapper finials).
 */
function buildPulseLoftGeo(
  rings: readonly PulseLoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts?: {
    readonly capTop?: boolean;
    readonly capBottom?: boolean;
    readonly aoStrength?: number;
    readonly metallicSpec?: number;
    readonly bakeColor?: boolean;
    readonly flatFacet?: boolean;
  },
): THREE.BufferGeometry {
  const segs = Math.max(3, Math.floor(sides));
  const rCount = rings.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushPt = (lx: number, ly: number, lz: number, u: number, v: number): number => {
    const idx = positions.length / 3;
    positions.push(lx, ly, lz);
    uvs.push(u, v);
    return idx;
  };

  for (let ri = 0; ri < rCount; ri++) {
    const ring = rings[ri];
    const rx = Math.max(1e-4, ring.rx);
    const rz = Math.max(1e-4, ring.rz ?? ring.rx);
    const twist = ring.twist ?? 0;
    const xOff = ring.xOffset ?? 0;
    const zOff = ring.zOffset ?? 0;
    const ridgeAmp = ring.ridgeAmp ?? 0;
    const ridgeFreq = ring.ridgeFreq ?? segs;
    const vCoord = rCount > 1 ? ri / (rCount - 1) : 0;

    for (let si = 0; si <= segs; si++) {
      const frac = si / segs;
      const a = frac * TAU + twist;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ridge = ridgeAmp !== 0 ? 1 + ridgeAmp * Math.cos(a * ridgeFreq) : 1;
      pushPt(ca * rx * ridge + xOff, ring.y, sa * rz * ridge + zOff, frac, vCoord);
    }
  }

  const stride = segs + 1;
  for (let ri = 0; ri < rCount - 1; ri++) {
    const rowA = ri * stride;
    const rowB = (ri + 1) * stride;
    for (let si = 0; si < segs; si++) {
      const a = rowA + si;
      const b = rowA + si + 1;
      const c = rowB + si;
      const d = rowB + si + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (opts?.capBottom !== false && rCount > 0) {
    const bot = rings[0];
    const cIdx = pushPt(bot.xOffset ?? 0, bot.y, bot.zOffset ?? 0, 0.5, 0);
    for (let si = 0; si < segs; si++) {
      indices.push(cIdx, si, si + 1);
    }
  }

  if (opts?.capTop !== false && rCount > 0) {
    const top = rings[rCount - 1];
    const topRow = (rCount - 1) * stride;
    const cIdx = pushPt(top.xOffset ?? 0, top.y, top.zOffset ?? 0, 0.5, 1);
    for (let si = 0; si < segs; si++) {
      indices.push(cIdx, topRow + si + 1, topRow + si);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);

  let geo: THREE.BufferGeometry = indexed;
  if (opts?.flatFacet) {
    geo = indexed.toNonIndexed();
    indexed.dispose();
  }

  if (opts?.bakeColor !== false) {
    bakePulseSculptedGeo(geo, {
      baseHex,
      rimHex,
      aoStrength: opts?.aoStrength ?? 0.28,
      metallicSpec: opts?.metallicSpec ?? 0.42,
    });
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sleek beveled shock-crest wave ring or segmented harmonic arc (`y >= yBase`),
 * with optional outer crest flare (`crestLift`) so expanding pulse waves read as sculpted
 * three-dimensional beveled crests rather than flat floor stickers!
 */
function buildPulseRingGeo(
  innerR: number,
  outerR: number,
  height: number,
  segments: number,
  opts?: {
    readonly yBase?: number;
    readonly crestLift?: number;
    readonly scallopFreq?: number;
    readonly scallopAmp?: number;
    readonly innerScallopAmp?: number;
    readonly startAngle?: number;
    readonly arcAngle?: number;
    readonly bevelRatio?: number;
    readonly xyPlane?: boolean;
    readonly shade?: PulseBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const xyPlane = opts?.xyPlane ?? false;
  const y0 = xyPlane ? -height * 0.5 : (opts?.yBase ?? 0.022);
  const h = Math.max(0.002, height);
  const crestLift = opts?.crestLift ?? 0;
  const yInnerTop = y0 + h;
  const yOuterCrest = y0 + h + crestLift;
  const yMid = y0 + (h + crestLift) * 0.55;
  const sFreq = opts?.scallopFreq ?? 0;
  const sAmp = opts?.scallopAmp ?? 0;
  const isAmp = opts?.innerScallopAmp ?? 0;
  const startA = opts?.startAngle ?? 0;
  const arcA = opts?.arcAngle ?? TAU;
  const fullLoop = Math.abs(arcA - TAU) < 1e-3;
  const bevel = clamp(opts?.bevelRatio ?? 0.18, 0.04, 0.36);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushPt = (px: number, py: number, pz: number, u: number, v: number): void => {
    if (xyPlane) {
      positions.push(px, pz, py);
    } else {
      positions.push(px, py, pz);
    }
    uvs.push(u, v);
  };

  const ringStride = 5;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = startA + f * arcA;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sw = sFreq > 0 ? Math.cos(a * sFreq) : 0;
    const rIn = Math.max(0.02, innerR + isAmp * sw);
    const rOut = Math.max(rIn + 0.015, outerR + sAmp * sw);
    const span = rOut - rIn;
    const rInTop = rIn + span * bevel;
    const rOutTop = rOut - span * bevel;

    pushPt(ca * rIn, y0, sa * rIn, f, 0.0);
    pushPt(ca * rInTop, yInnerTop, sa * rInTop, f, 0.28);
    pushPt(ca * rOutTop, yOuterCrest, sa * rOutTop, f, 0.72);
    pushPt(ca * rOut, yMid, sa * rOut, f, 0.90);
    pushPt(ca * rOut, y0, sa * rOut, f, 1.0);
  }

  for (let i = 0; i < segs; i++) {
    const a0 = i * ringStride;
    const b0 = (i + 1) * ringStride;
    for (let k = 0; k < ringStride; k++) {
      const kNext = (k + 1) % ringStride;
      const v0 = a0 + k;
      const v1 = a0 + kNext;
      const v2 = b0 + k;
      const v3 = b0 + kNext;
      indices.push(v0, v2, v1, v1, v2, v3);
    }
  }

  if (!fullLoop) {
    const capEnd = (base: number, flip: boolean): void => {
      if (flip) {
        indices.push(base + 0, base + 2, base + 1);
        indices.push(base + 0, base + 3, base + 2);
        indices.push(base + 0, base + 4, base + 3);
      } else {
        indices.push(base + 0, base + 1, base + 2);
        indices.push(base + 0, base + 2, base + 3);
        indices.push(base + 0, base + 3, base + 4);
      }
    };
    capEnd(0, false);
    capEnd(segs * ringStride, true);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakePulseSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered fin / solar petal-flare / frost-crack petal /
 * air-fin chevron / gothic bell buttress rib along +X (or centered `-len/2..+len/2`).
 */
function buildPulseFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 8,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: PulseBakeOpts;
  },
): THREE.BufferGeometry {
  const n = Math.max(2, Math.floor(steps));
  const sym = opts?.symmetric ?? false;
  const archY = opts?.archY ?? 0;
  const sweepZ = opts?.sweepZ ?? 0;
  const taperStart = opts?.taperStart ?? 0.34;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x = sym ? lerp(-length * 0.5, length * 0.5, f) : f * length;
    const y = archY * Math.sin(f * Math.PI);
    const z = sweepZ * (sym ? Math.sin(f * Math.PI) : f * f);

    let wEnv: number;
    if (sym) {
      wEnv = Math.max(0.015, Math.pow(Math.sin(f * Math.PI), 0.88));
    } else if (f < 0.14) {
      wEnv = lerp(0.28, 1.0, f / 0.14);
    } else if (f < taperStart) {
      wEnv = 1.0;
    } else {
      const tf = (f - taperStart) / Math.max(1e-4, 1 - taperStart);
      wEnv = Math.max(0.015, Math.pow(1 - tf, 1.32));
    }

    const hw = halfWidth * wEnv;
    const ht = thickness * (0.24 + 0.76 * wEnv);

    positions.push(x, y + hw, z);
    uvs.push(0.0, f);
    positions.push(x, y, z + ht);
    uvs.push(0.33, f);
    positions.push(x, y - hw, z);
    uvs.push(0.66, f);
    positions.push(x, y, z - ht);
    uvs.push(1.0, f);
  }

  for (let i = 0; i < n; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kN = (k + 1) % 4;
      indices.push(a0 + k, b0 + k, a0 + kN, a0 + kN, b0 + k, b0 + kN);
    }
  }

  const rootC = positions.length / 3;
  positions.push(sym ? -length * 0.5 : 0, 0, 0);
  uvs.push(0.5, 0);
  for (let k = 0; k < 4; k++) {
    indices.push(rootC, (k + 1) % 4, k);
  }
  const tipC = positions.length / 3;
  positions.push(sym ? length * 0.5 : length, 0, sym ? 0 : sweepZ);
  uvs.push(0.5, 1);
  const last = n * 4;
  for (let k = 0; k < 4; k++) {
    indices.push(tipC, last + k, last + ((k + 1) % 4));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakePulseSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted 3D tube/ribbon along arbitrary control points with per-point radii.
 * Ideal for swept cobalt-gold gale ribbons, organic curved multi-octave lightning discharge
 * filaments along the wavefront (ZERO sawtooth zigzags!), and gothic toll-bell harmonic arcs.
 */
function buildPulseTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: PulseBakeOpts;
  },
): THREE.BufferGeometry {
  const n = points.length;
  const rSegs = Math.max(3, Math.floor(radialSegs));
  const aspect = opts?.aspect ?? 1.0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tang = new THREE.Vector3();
  const prevP = new THREE.Vector3();
  const nextP = new THREE.Vector3();
  const normalV = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 1, 0);
  const refAlt = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(n - 1, i + 1)];
    prevP.set(pPrev[0], pPrev[1], pPrev[2]);
    nextP.set(pNext[0], pNext[1], pNext[2]);
    tang.subVectors(nextP, prevP);
    if (tang.lengthSq() < 1e-8) {
      tang.set(0, 1, 0);
    } else {
      tang.normalize();
    }

    const ref = Math.abs(tang.y) > 0.92 ? refAlt : refUp;
    normalV.crossVectors(ref, tang).normalize();
    binorm.crossVectors(tang, normalV).normalize();

    const r = Math.max(0.002, radii[Math.min(i, radii.length - 1)] ?? 0.025);
    const vCoord = n > 1 ? i / (n - 1) : 0;

    for (let s = 0; s <= rSegs; s++) {
      const u = s / rSegs;
      const a = u * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      positions.push(
        p[0] + normalV.x * ca + binorm.x * sa,
        p[1] + normalV.y * ca + binorm.y * sa,
        p[2] + normalV.z * ca + binorm.z * sa,
      );
      uvs.push(u, vCoord);
    }
  }

  const stride = rSegs + 1;
  for (let i = 0; i < n - 1; i++) {
    const rowA = i * stride;
    const rowB = (i + 1) * stride;
    for (let s = 0; s < rSegs; s++) {
      const a = rowA + s;
      const b = rowA + s + 1;
      const c = rowB + s;
      const d = rowB + s + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (opts?.capEnds !== false && n >= 2) {
    const startC = positions.length / 3;
    positions.push(points[0][0], points[0][1], points[0][2]);
    uvs.push(0.5, 0);
    for (let s = 0; s < rSegs; s++) {
      indices.push(startC, s + 1, s);
    }
    const endC = positions.length / 3;
    const lastP = points[n - 1];
    positions.push(lastP[0], lastP[1], lastP[2]);
    uvs.push(0.5, 1);
    const lastRow = (n - 1) * stride;
    for (let s = 0; s < rSegs; s++) {
      indices.push(endC, lastRow + s, lastRow + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakePulseSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Smooth Grazing Fresnel-Rim & Unidirectional FBM Resonance Wave Shader
// ============================================================================

const PULSE_AURA_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vNormalV = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

/**
 * Smooth grazing Fresnel-rim & unidirectional FBM shock-crest aura shader.
 * - Low center alpha (~0.11..0.17 facing camera) so dark-core sculpted rings, sapphire shards,
 *   mach-cone collars, and gothic obsidian toll-bells pop crisply!
 * - Unidirectional longitudinal FBM flow along vUv.y (ZERO fishnet grids, ZERO crossing-sine polka-dots!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.68)) <= 1.80 HDR.
 */
const PULSE_AURA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSurge;
  uniform float uPatternKind;
  uniform vec3 uCoreColor;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;

  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float amp = 0.54;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.04 + vec2(1.9, 2.7);
      amp *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vNormalV);
    vec3 V = normalize(vViewPos);
    float ndv = abs(dot(N, V));
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.65);

    float uAng = vUv.x * 6.2831853;
    vec2 seamUv = vec2(cos(uAng), sin(uAng));
    float v = clamp(vUv.y, 0.0, 1.0);
    float speed = uPatternKind < 1.5 ? 2.1 : 2.9;
    float flowV = v * 3.6 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.80 + seamUv.y * 0.85, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.10 - seamUv.x * 0.82, flowV * 1.38 + nA * 0.82));
    float stream = smoothstep(0.35, 0.85, nB);

    float endFade = smoothstep(0.0, 0.11, v) * (1.0 - smoothstep(0.84, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.68 + (1.0 - v) * 0.34, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.05 + stream * 0.40 * (0.35 + 0.65 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.68));

    float centerAlpha = 0.11 + 0.07 * stream;
    float edgeAlpha = 0.78 + 0.12 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, 0.90);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createPulseAuraMaterial(spec: ResonancePulseSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PULSE_AURA_VERT,
    fragmentShader: PULSE_AURA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.86 },
      uSurge: { value: 0.5 },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Resonance Pulse-Wave Choreography & Pool Slot Contract
// ============================================================================

export interface ResonancePulsePhaseState {
  readonly u: number;
  readonly stage: ResonancePulseStage;
  readonly anticipation: number; // 0..1 during coil-in anticipation (0.00..0.18)
  readonly detonation: number;   // 0..1 during explosive shock-crest detonation (0.18..0.40)
  readonly harmonic: number;     // 0..1 during sustained harmonic ripple sweep (0.40..0.74)
  readonly dissolve: number;     // 0..1 during weighted outward dissolve (0.74..1.00)
  readonly waveRadiusFrac: number; // Normalized outward pulse radius (0.14 coil -> 0.50 detonation -> 0.94 harmonic -> 1.00 dissolve)
  readonly crestFlare: number;   // 0..1.18 elastic vertical crest overshoot peaking at detonation!
  readonly harmonicEcho: number; // Secondary trailing harmonic wave progress (0..1)
  readonly focalCharge: number;  // Central crest / bell / mach-core charge & toll vibration
  readonly moteFrac: number;     // Outward drifting ember / snow / air / void ash progression
  readonly surge: number;        // 0..1 energetic glow boost
  readonly visibility: number;   // Overall opacity envelope
}

const PULSE_PHASE_SCRATCH: {
  u: number;
  stage: ResonancePulseStage;
  anticipation: number;
  detonation: number;
  harmonic: number;
  dissolve: number;
  waveRadiusFrac: number;
  crestFlare: number;
  harmonicEcho: number;
  focalCharge: number;
  moteFrac: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'anticipation',
  anticipation: 0,
  detonation: 0,
  harmonic: 0,
  dissolve: 0,
  waveRadiusFrac: 0.16,
  crestFlare: 0,
  harmonicEcho: 0,
  focalCharge: 0,
  moteFrac: 0,
  surge: 0.5,
  visibility: 1,
};

function evalResonancePulsePhase(uRaw: number, t: number, phaseOffset: number): ResonancePulsePhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const pulseHum = 0.5 + 0.5 * Math.sin(t * 5.6 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    // Inward tension compression before detonation
    const coil = smoothstep(0, 1, a);
    PULSE_PHASE_SCRATCH.u = u;
    PULSE_PHASE_SCRATCH.stage = 'anticipation';
    PULSE_PHASE_SCRATCH.anticipation = a;
    PULSE_PHASE_SCRATCH.detonation = 0;
    PULSE_PHASE_SCRATCH.harmonic = 0;
    PULSE_PHASE_SCRATCH.dissolve = 0;
    PULSE_PHASE_SCRATCH.waveRadiusFrac = lerp(0.24, 0.15, coil);
    PULSE_PHASE_SCRATCH.crestFlare = lerp(0.18, 0.42, coil);
    PULSE_PHASE_SCRATCH.harmonicEcho = 0;
    PULSE_PHASE_SCRATCH.focalCharge = easeOutBack(a, 1.35);
    PULSE_PHASE_SCRATCH.moteFrac = 0.08 * a;
    PULSE_PHASE_SCRATCH.surge = 0.48 + 0.40 * a;
    PULSE_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.24, a);
  } else if (u < 0.40) {
    const d = (u - 0.18) / 0.22;
    const snap = easeOutBack(d, 2.30);
    const radialBurst = easeOutCubic(d);
    PULSE_PHASE_SCRATCH.u = u;
    PULSE_PHASE_SCRATCH.stage = 'detonation';
    PULSE_PHASE_SCRATCH.anticipation = 1;
    PULSE_PHASE_SCRATCH.detonation = d;
    PULSE_PHASE_SCRATCH.harmonic = 0;
    PULSE_PHASE_SCRATCH.dissolve = 0;
    PULSE_PHASE_SCRATCH.waveRadiusFrac = lerp(0.16, 0.56, radialBurst);
    // Crisp 1.18x detonation crest flare overshoot!
    PULSE_PHASE_SCRATCH.crestFlare = clamp(lerp(0.42, 1.0, snap), 0.35, 1.20);
    PULSE_PHASE_SCRATCH.harmonicEcho = easeOutCubic(clamp((d - 0.18) / 0.82, 0, 1)) * 0.45;
    PULSE_PHASE_SCRATCH.focalCharge = 1.0 + 0.18 * Math.sin(d * Math.PI);
    PULSE_PHASE_SCRATCH.moteFrac = lerp(0.08, 0.52, radialBurst);
    PULSE_PHASE_SCRATCH.surge = 1.0 - 0.10 * d;
    PULSE_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.74) {
    const h = (u - 0.40) / 0.34;
    const settle = smoothstep(0, 0.22, h);
    PULSE_PHASE_SCRATCH.u = u;
    PULSE_PHASE_SCRATCH.stage = 'harmonic';
    PULSE_PHASE_SCRATCH.anticipation = 1;
    PULSE_PHASE_SCRATCH.detonation = 1;
    PULSE_PHASE_SCRATCH.harmonic = h;
    PULSE_PHASE_SCRATCH.dissolve = 0;
    PULSE_PHASE_SCRATCH.waveRadiusFrac = lerp(0.56, 0.92, easeOutCubic(h));
    PULSE_PHASE_SCRATCH.crestFlare = lerp(1.06, 0.88, settle) + 0.06 * Math.sin(h * Math.PI * 3.0);
    PULSE_PHASE_SCRATCH.harmonicEcho = lerp(0.45, 0.88, easeOutCubic(h));
    PULSE_PHASE_SCRATCH.focalCharge = lerp(1.0, 0.82, h) + 0.08 * pulseHum;
    PULSE_PHASE_SCRATCH.moteFrac = lerp(0.52, 0.84, h);
    PULSE_PHASE_SCRATCH.surge = 0.66 + 0.24 * pulseHum;
    PULSE_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const ds = (u - 0.74) / 0.26;
    const ease = smoothstep(0, 1, ds);
    const vis = 1 - easeOutCubic(ds);
    PULSE_PHASE_SCRATCH.u = u;
    PULSE_PHASE_SCRATCH.stage = 'dissolve';
    PULSE_PHASE_SCRATCH.anticipation = 1;
    PULSE_PHASE_SCRATCH.detonation = 1;
    PULSE_PHASE_SCRATCH.harmonic = 1;
    PULSE_PHASE_SCRATCH.dissolve = ds;
    PULSE_PHASE_SCRATCH.waveRadiusFrac = lerp(0.92, 1.0, easeOutCubic(ds));
    PULSE_PHASE_SCRATCH.crestFlare = lerp(0.86, 0.42, ease);
    PULSE_PHASE_SCRATCH.harmonicEcho = lerp(0.88, 1.0, easeOutCubic(ds));
    PULSE_PHASE_SCRATCH.focalCharge = lerp(0.82, 0.15, ease);
    PULSE_PHASE_SCRATCH.moteFrac = lerp(0.84, 1.0, easeOutCubic(ds));
    PULSE_PHASE_SCRATCH.surge = lerp(0.68, 0.08, ease);
    PULSE_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return PULSE_PHASE_SCRATCH;
}

interface ResonancePulseBuildCtx {
  readonly kind: ResonancePulseKind;
  readonly spec: ResonancePulseSpec;
  readonly groundLayer: THREE.Group;
  readonly waveLayer: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly moteLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface ResonancePulseSlot {
  readonly kind: ResonancePulseKind;
  readonly spec: ResonancePulseSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly pulsePivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly waveLayer: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly moteLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly ownedGeos: THREE.BufferGeometry[];
  readonly ownedMats: THREE.Material[];
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  active: boolean;
  id: number;
  age: number;
  duration: number;
  radiusM: number;
  scaleFactor: number;
  yaw: number;
  stage: ResonancePulseStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Archetypes 1 & 2: Solar Flare Ripple & Glacial Frost Nova
// ============================================================================

const SG_SOLAR_WAVE_NOMINAL_R = 3.90;
const SG_SOLAR_ECHO_NOMINAL_R = 2.66;
const SG_GLACIAL_WAVE_NOMINAL_R = 3.64;
const SG_GLACIAL_ECHO_NOMINAL_R = 2.50;

const SG_SOLAR_RAY_COUNT = 12;
const SG_SOLAR_PETAL_COUNT = 8;
const SG_SOLAR_MOTE_COUNT = 12;

const SG_GLACIAL_PETAL_COUNT = 12;
const SG_GLACIAL_WAVELET_COUNT = 12;
const SG_GLACIAL_MOTE_COUNT = 12;

interface SgGroundLanceOpts {
  readonly xStart: number;
  readonly length: number;
  readonly halfWidth: number;
  readonly yBase: number;
  readonly height: number;
  readonly steps?: number;
  readonly taperStart?: number;
  readonly shade?: PulseBakeOpts;
}

/**
 * Builds a sculpted 3D faceted beveled lance/chevron petal strictly flat along the floor
 * (`minY === yBase >= 0.022`) with a raised central ridge crest and crisp tapered flanks.
 */
function sgBuildGroundLanceGeo(opts: SgGroundLanceOpts): THREE.BufferGeometry {
  const n = Math.max(3, Math.floor(opts.steps ?? 7));
  const x0 = opts.xStart;
  const len = Math.max(0.05, opts.length);
  const hwMax = Math.max(0.01, opts.halfWidth);
  const yBase = Math.max(0.022, opts.yBase);
  const hMax = Math.max(0.004, opts.height);
  const taperStart = clamp(opts.taperStart ?? 0.30, 0.12, 0.75);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x = x0 + f * len;

    let env: number;
    if (f < 0.16) {
      env = lerp(0.24, 1.0, f / 0.16);
    } else if (f < taperStart) {
      env = 1.0;
    } else {
      const tf = (f - taperStart) / Math.max(1e-4, 1 - taperStart);
      env = Math.max(0.02, Math.pow(1 - tf, 1.38));
    }

    const hw = hwMax * env;
    const h = hMax * (0.28 + 0.72 * env);
    const ySide = yBase + h * 0.24;
    const yCrest = yBase + h;

    // 4-point diamond-bevel cross-section: every vertex strictly >= yBase
    positions.push(x, yCrest, 0);
    uvs.push(0.0, f);
    positions.push(x, ySide, hw);
    uvs.push(0.33, f);
    positions.push(x, yBase, 0);
    uvs.push(0.66, f);
    positions.push(x, ySide, -hw);
    uvs.push(1.0, f);
  }

  for (let i = 0; i < n; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kN = (k + 1) % 4;
      indices.push(a0 + k, a0 + kN, b0 + k, a0 + kN, b0 + kN, b0 + k);
    }
  }

  const rootC = positions.length / 3;
  positions.push(x0, yBase + hMax * 0.18, 0);
  uvs.push(0.5, 0);
  for (let k = 0; k < 4; k++) {
    indices.push(rootC, (k + 1) % 4, k);
  }

  const tipC = positions.length / 3;
  positions.push(x0 + len, yBase + hMax * 0.10, 0);
  uvs.push(0.5, 1);
  const last = n * 4;
  for (let k = 0; k < 4; k++) {
    indices.push(tipC, last + k, last + ((k + 1) % 4));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts.shade) {
    bakePulseSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Maps `ph.waveRadiusFrac` smoothly to world-space pulse radius relative to `slot.radiusM`:
 * coils inward to `~innerAtUnit * rScale` during anticipation, snaps through `~0.51 * radiusM`
 * at detonation apex (`u = 0.34`), sweeps through `~0.92 * radiusM` during harmonic, and
 * reaches `1.00 * slot.radiusM` at dissolve.
 */
function sgComputeWaveRadius(
  ph: ResonancePulsePhaseState,
  slot: ResonancePulseSlot,
  innerAtUnit: number,
): number {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.35, 2.5);
  const tR = clamp((ph.waveRadiusFrac - 0.15) / 0.85, 0, 1);
  return lerp(innerAtUnit * rScale, slot.radiusM, Math.pow(tR, 1.14));
}

// ----------------------------------------------------------------------------
// Archetype 1: Solar Flare Ripple (`solar_flare_ripple`, radiusM: 8.0)
// ----------------------------------------------------------------------------

function buildSolarFlareRippleSlot(ctx: ResonancePulseBuildCtx): void {
  // 1. Concentric Gilded Sunburst Ground Reticle & Ripple Collars (groundLayer, scale.y === 1.0)
  const daisGroup = new THREE.Group();
  daisGroup.name = 'sg_dais_group';
  ctx.groundLayer.add(daisGroup);
  ctx.parts.sg_dais_group = daisGroup;

  const daisDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(1.24, 1.50, 0.016, 48, {
      yBase: 0.022,
      crestLift: 0.012,
    }),
  );
  const daisDarkMesh = new THREE.Mesh(daisDarkGeo, ctx.darkCoreMat);
  daisDarkMesh.name = 'sg_dais_dark_collar';
  daisGroup.add(daisDarkMesh);

  const daisInnerDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(0.72, 0.94, 0.012, 40, {
      yBase: 0.024,
      crestLift: 0.008,
    }),
  );
  const daisInnerDarkMesh = new THREE.Mesh(daisInnerDarkGeo, ctx.darkCoreMat);
  daisInnerDarkMesh.name = 'sg_dais_inner_dark_collar';
  daisGroup.add(daisInnerDarkMesh);

  const daisBrassGeo = ctx.trackGeo(
    buildPulseRingGeo(1.28, 1.46, 0.020, 48, {
      yBase: 0.028,
      crestLift: 0.020,
      scallopFreq: 12,
      scallopAmp: 0.06,
      shade: {
        baseHex: 0x8c5e18,
        rimHex: 0xdca030,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );
  const daisBrassMesh = new THREE.Mesh(daisBrassGeo, ctx.shadedMat);
  daisBrassMesh.name = 'sg_dais_brass_bezel';
  daisGroup.add(daisBrassMesh);

  const daisRuneGeo = ctx.trackGeo(
    buildPulseRingGeo(0.78, 0.88, 0.014, 40, {
      yBase: 0.032,
      crestLift: 0.010,
    }),
  );
  const daisRuneMesh = new THREE.Mesh(daisRuneGeo, ctx.primaryMat);
  daisRuneMesh.name = 'sg_dais_gold_rune_ring';
  daisGroup.add(daisRuneMesh);

  const daisOuterTrimGeo = ctx.trackGeo(
    buildPulseRingGeo(1.52, 1.60, 0.012, 48, {
      yBase: 0.026,
      crestLift: 0.010,
      scallopFreq: 12,
      scallopAmp: 0.04,
    }),
  );
  const daisOuterTrimMesh = new THREE.Mesh(daisOuterTrimGeo, ctx.secondaryMat);
  daisOuterTrimMesh.name = 'sg_dais_amber_fillet';
  daisGroup.add(daisOuterTrimMesh);

  // 12 sculpted radial gilded sunburst ray-chevrons (y >= 0.028, alternating shadedMat & primaryMat)
  const raysGroup = new THREE.Group();
  raysGroup.name = 'sg_sunburst_rays_group';
  ctx.groundLayer.add(raysGroup);
  ctx.parts.sg_sunburst_rays_group = raysGroup;

  const rayMajorDarkGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 0.90,
      length: 1.24,
      halfWidth: 0.135,
      yBase: 0.024,
      height: 0.014,
      steps: 6,
      taperStart: 0.28,
    }),
  );
  const rayMajorBrassGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 0.94,
      length: 1.18,
      halfWidth: 0.105,
      yBase: 0.028,
      height: 0.024,
      steps: 7,
      taperStart: 0.30,
      shade: {
        baseHex: 0x94641c,
        rimHex: 0xe2a434,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );
  const rayMajorSpineGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 1.00,
      length: 1.06,
      halfWidth: 0.040,
      yBase: 0.036,
      height: 0.016,
      steps: 6,
      taperStart: 0.32,
    }),
  );
  const rayMinorDarkGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 0.96,
      length: 0.84,
      halfWidth: 0.100,
      yBase: 0.024,
      height: 0.012,
      steps: 5,
      taperStart: 0.26,
    }),
  );
  const rayMinorGoldGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 1.00,
      length: 0.78,
      halfWidth: 0.068,
      yBase: 0.030,
      height: 0.020,
      steps: 6,
      taperStart: 0.28,
    }),
  );

  const rayList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_RAY_COUNT; i++) {
    const rayPivot = new THREE.Group();
    rayPivot.name = `sg_sunburst_ray_${i}`;
    rayPivot.rotation.y = -(i / SG_SOLAR_RAY_COUNT) * TAU;

    if (i % 2 === 0) {
      const darkBase = new THREE.Mesh(rayMajorDarkGeo, ctx.darkCoreMat);
      darkBase.name = `sg_sunburst_ray_dark_${i}`;
      rayPivot.add(darkBase);

      const brassChevron = new THREE.Mesh(rayMajorBrassGeo, ctx.shadedMat);
      brassChevron.name = `sg_sunburst_ray_brass_${i}`;
      rayPivot.add(brassChevron);

      const goldSpine = new THREE.Mesh(rayMajorSpineGeo, ctx.primaryMat);
      goldSpine.name = `sg_sunburst_ray_spine_${i}`;
      rayPivot.add(goldSpine);
    } else {
      const darkBase = new THREE.Mesh(rayMinorDarkGeo, ctx.darkCoreMat);
      darkBase.name = `sg_sunburst_ray_dark_${i}`;
      rayPivot.add(darkBase);

      const goldChevron = new THREE.Mesh(rayMinorGoldGeo, ctx.primaryMat);
      goldChevron.name = `sg_sunburst_ray_gold_${i}`;
      rayPivot.add(goldChevron);
    }

    raysGroup.add(rayPivot);
    rayList.push(rayPivot);
  }
  ctx.partLists.sg_sunburst_rays = rayList;

  // 2. Multi-Tiered Brass-and-Solar Beveled Shock-Crest Wave Ring (waveLayer)
  const primaryWave = new THREE.Group();
  primaryWave.name = 'sg_primary_wave';
  ctx.waveLayer.add(primaryWave);
  ctx.parts.sg_primary_wave = primaryWave;

  const waveTroughGeo = ctx.trackGeo(
    buildPulseRingGeo(3.42, 3.66, 0.08, 64, {
      yBase: 0.024,
      crestLift: 0.14,
    }),
  );
  const waveTroughMesh = new THREE.Mesh(waveTroughGeo, ctx.darkCoreMat);
  waveTroughMesh.name = 'sg_primary_wave_trough';
  primaryWave.add(waveTroughMesh);

  const waveBrassGeo = ctx.trackGeo(
    buildPulseRingGeo(3.56, 3.84, 0.14, 64, {
      yBase: 0.028,
      crestLift: 0.28,
      scallopFreq: 16,
      scallopAmp: 0.08,
      shade: {
        baseHex: 0x94641c,
        rimHex: 0xe0a232,
        aoStrength: 0.30,
        metallicSpec: 0.58,
      },
    }),
  );
  const waveBrassMesh = new THREE.Mesh(waveBrassGeo, ctx.shadedMat);
  waveBrassMesh.name = 'sg_primary_wave_brass_crest';
  primaryWave.add(waveBrassMesh);

  const waveAmberFilletGeo = ctx.trackGeo(
    buildPulseRingGeo(3.48, 3.58, 0.06, 64, {
      yBase: 0.032,
      crestLift: 0.14,
    }),
  );
  const waveAmberFilletMesh = new THREE.Mesh(waveAmberFilletGeo, ctx.secondaryMat);
  waveAmberFilletMesh.name = 'sg_primary_wave_amber_fillet';
  primaryWave.add(waveAmberFilletMesh);

  const waveGoldLipGeo = ctx.trackGeo(
    buildPulseRingGeo(3.74, 3.90, 0.08, 64, {
      yBase: 0.036,
      crestLift: 0.24,
      scallopFreq: 16,
      scallopAmp: 0.05,
    }),
  );
  const waveGoldLipMesh = new THREE.Mesh(waveGoldLipGeo, ctx.primaryMat);
  waveGoldLipMesh.name = 'sg_primary_wave_gold_lip';
  primaryWave.add(waveGoldLipMesh);

  const shockWallGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: 0.04, rx: 3.70, rz: 3.70 },
        { y: 0.26, rx: 3.88, rz: 3.88 },
        { y: 0.56, rx: 3.95, rz: 3.95 },
        { y: 0.82, rx: 3.82, rz: 3.82 },
      ],
      48,
      0x94641c,
      0xe0a232,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );
  const shockWallMesh = new THREE.Mesh(shockWallGeo, ctx.auraMat);
  shockWallMesh.name = 'sg_primary_shock_wall';
  primaryWave.add(shockWallMesh);
  ctx.parts.sg_primary_shock_wall = shockWallMesh;

  // Trailing harmonic ripple collar (`sg_echo_wave`, nominal radius 2.65m)
  const echoWave = new THREE.Group();
  echoWave.name = 'sg_echo_wave';
  ctx.waveLayer.add(echoWave);
  ctx.parts.sg_echo_wave = echoWave;

  const echoDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(2.38, 2.58, 0.06, 56, {
      yBase: 0.024,
      crestLift: 0.11,
    }),
  );
  const echoDarkMesh = new THREE.Mesh(echoDarkGeo, ctx.darkCoreMat);
  echoDarkMesh.name = 'sg_echo_wave_dark_core';
  echoWave.add(echoDarkMesh);

  const echoBrassGeo = ctx.trackGeo(
    buildPulseRingGeo(2.43, 2.56, 0.07, 56, {
      yBase: 0.028,
      crestLift: 0.14,
      shade: {
        baseHex: 0x885814,
        rimHex: 0xd89828,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const echoBrassMesh = new THREE.Mesh(echoBrassGeo, ctx.shadedMat);
  echoBrassMesh.name = 'sg_echo_wave_brass_collar';
  echoWave.add(echoBrassMesh);

  const echoAmberGeo = ctx.trackGeo(
    buildPulseRingGeo(2.50, 2.66, 0.09, 56, {
      yBase: 0.032,
      crestLift: 0.20,
      scallopFreq: 12,
      scallopAmp: 0.05,
    }),
  );
  const echoAmberMesh = new THREE.Mesh(echoAmberGeo, ctx.secondaryMat);
  echoAmberMesh.name = 'sg_echo_wave_amber_crest';
  echoWave.add(echoAmberMesh);

  // 3. 8 Rising Solar Petal-Flare Fins (`sg_solar_petals` in crestLayer)
  const petalsRing = new THREE.Group();
  petalsRing.name = 'sg_solar_petals_ring';
  ctx.crestLayer.add(petalsRing);
  ctx.parts.sg_solar_petals_ring = petalsRing;

  const petalBrassGeo = ctx.trackGeo(
    buildPulseFinGeo(1.42, 0.23, 0.068, 10, {
      archY: 0.26,
      sweepZ: 0.14,
      taperStart: 0.32,
      shade: {
        baseHex: 0x94641c,
        rimHex: 0xe6a834,
        aoStrength: 0.30,
        metallicSpec: 0.58,
      },
    }),
  );
  const petalKeelGeo = ctx.trackGeo(
    buildPulseFinGeo(1.22, 0.135, 0.084, 8, {
      archY: 0.18,
      sweepZ: 0.10,
      taperStart: 0.28,
    }),
  );
  const petalEdgeGeo = ctx.trackGeo(
    buildPulseFinGeo(1.52, 0.105, 0.036, 10, {
      archY: 0.31,
      sweepZ: 0.15,
      taperStart: 0.36,
    }),
  );

  const petalList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_PETAL_COUNT; i++) {
    const a = (i / SG_SOLAR_PETAL_COUNT) * TAU;
    const petalPivot = new THREE.Group();
    petalPivot.name = `sg_solar_petal_${i}`;
    petalPivot.rotation.order = 'YXZ';
    petalPivot.rotation.y = -a;

    const brassBlade = new THREE.Mesh(petalBrassGeo, ctx.shadedMat);
    brassBlade.name = `sg_solar_petal_brass_${i}`;
    petalPivot.add(brassBlade);

    const darkKeel = new THREE.Mesh(petalKeelGeo, ctx.darkCoreMat);
    darkKeel.name = `sg_solar_petal_keel_${i}`;
    darkKeel.position.set(0.02, -0.015, 0);
    petalPivot.add(darkKeel);

    const goldEdge = new THREE.Mesh(petalEdgeGeo, ctx.primaryMat);
    goldEdge.name = `sg_solar_petal_edge_${i}`;
    goldEdge.position.set(0.04, 0.075, 0.005);
    petalPivot.add(goldEdge);

    petalsRing.add(petalPivot);
    petalList.push(petalPivot);
  }
  ctx.partLists.sg_solar_petals = petalList;

  // 4. 12 Shimmering Ember Mote Ring (`sg_ember_motes` in moteLayer)
  const motesRing = new THREE.Group();
  motesRing.name = 'sg_ember_motes_ring';
  ctx.moteLayer.add(motesRing);
  ctx.parts.sg_ember_motes_ring = motesRing;

  const emberGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: -0.14, rx: 0.004, rz: 0.004 },
        { y: -0.02, rx: 0.056, rz: 0.044 },
        { y: 0.04, rx: 0.064, rz: 0.050 },
        { y: 0.18, rx: 0.004, rz: 0.004 },
      ],
      4,
      0xc07a18,
      0xffbe3b,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const moteList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_MOTE_COUNT; i++) {
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const mote = new THREE.Mesh(emberGeo, mat);
    mote.name = `sg_ember_mote_${i}`;
    motesRing.add(mote);
    moteList.push(mote);
  }
  ctx.partLists.sg_ember_motes = moteList;
}

function animateSolarFlareRipple(slot: ResonancePulseSlot, ph: ResonancePulsePhaseState, t: number): void {
  const vis = clamp(ph.visibility, 0, 1);
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.35, 2.5);
  const waveR = sgComputeWaveRadius(ph, slot, 1.30);

  // Material opacities & HDR clamp <= 1.66
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.12 * ph.surge), 0, 0.92);

  const priBoost = 0.86 + 0.18 * ph.surge;
  const secBoost = 0.84 + 0.18 * ph.surge;
  setPulseHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priBoost,
    slot.primaryRgb[1] * priBoost,
    slot.primaryRgb[2] * priBoost,
    1.66,
  );
  setPulseHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secBoost,
    slot.secondaryRgb[1] * secBoost,
    slot.secondaryRgb[2] * secBoost,
    1.66,
  );

  // Ground layer ALWAYS keeps scale.y === 1.0
  slot.groundLayer.scale.set(1, 1, 1);
  slot.waveLayer.scale.set(1, 1, 1);

  const daisGroup = slot.parts.sg_dais_group;
  if (daisGroup) {
    const daisS = lerp(0.84, 1.04, clamp(ph.focalCharge, 0, 1.2)) * clamp(0.75 + 0.25 * rScale, 0.65, 1.45);
    daisGroup.scale.set(daisS, 1.0, daisS);
    daisGroup.rotation.y = t * 0.42 + slot.phaseOffset * 0.3;
  }

  const raysGroup = slot.parts.sg_sunburst_rays_group;
  if (raysGroup) {
    raysGroup.scale.set(1, 1, 1);
    raysGroup.rotation.y = -t * 0.24;
  }
  const rays = slot.partLists.sg_sunburst_rays;
  if (rays) {
    const rayDeploy =
      ph.stage === 'anticipation'
        ? lerp(0.56, 0.72, ph.anticipation)
        : ph.stage === 'dissolve'
          ? lerp(1.10, 0.86, ph.dissolve)
          : lerp(0.72, 1.16, clamp(ph.crestFlare / 1.18, 0, 1));
    const rayScaleX = rayDeploy * clamp(0.76 + 0.24 * rScale, 0.65, 1.55);
    for (let i = 0; i < rays.length; i++) {
      const flutter = 1 + 0.04 * Math.sin(t * 7.2 + i * 1.1 + slot.phaseOffset);
      rays[i].scale.set(rayScaleX * flutter, 1.0, 0.94 + 0.08 * ph.surge);
    }
  }

  // Primary expanding shock-crest wave ring
  const waveYaw = t * 0.36 + ph.u * 0.85;
  const primaryWave = slot.parts.sg_primary_wave;
  if (primaryWave) {
    const waveXZ = waveR / SG_SOLAR_WAVE_NOMINAL_R;
    const waveY = clamp(0.72 + 0.48 * ph.crestFlare, 0.68, 1.28);
    primaryWave.scale.set(waveXZ, waveY, waveXZ);
    // Keep ring base >= 0.024 even under low scaleY & extreme pulsePivot scaleFactor
    primaryWave.position.y = 0.008;
    primaryWave.rotation.y = waveYaw;
  }

  const shockWall = slot.parts.sg_primary_shock_wall;
  if (shockWall) {
    const wallY = clamp(0.58 + 0.68 * ph.crestFlare, 0.55, 1.38);
    shockWall.scale.set(1, wallY, 1);
  }

  // Trailing harmonic echo collar
  const echoWave = slot.parts.sg_echo_wave;
  if (echoWave) {
    const echoActive = ph.harmonicEcho > 0.005;
    echoWave.visible = echoActive && vis > 0.01;
    if (echoActive) {
      const echoR = lerp(1.18 * rScale, slot.radiusM * 0.78, ph.harmonicEcho);
      const echoXZ = echoR / SG_SOLAR_ECHO_NOMINAL_R;
      const echoY = clamp(0.66 + 0.44 * Math.sin(clamp(ph.harmonicEcho, 0, 1) * Math.PI), 0.65, 1.15);
      echoWave.scale.set(echoXZ, echoY, echoXZ);
      echoWave.position.y = 0.008;
      echoWave.rotation.y = -t * 0.54 - ph.harmonicEcho * 0.9;
    }
  }

  // 8 Rising Solar Petal-Flare Fins riding the shock-crest (strictly minY >= 0.08m ALWAYS)
  const petalsRing = slot.parts.sg_solar_petals_ring;
  if (petalsRing) {
    petalsRing.rotation.y = waveYaw;
  }
  const petals = slot.partLists.sg_solar_petals;
  if (petals) {
    const flare = clamp(ph.crestFlare, 0.18, 1.20);
    const petalMountR = waveR * 0.92;
    const petalScaleXZ = clamp((0.52 + 0.58 * flare) * clamp(0.82 + 0.18 * rScale, 0.65, 1.45), 0.42, 1.55);
    const petalScaleY = clamp(0.56 + 0.54 * flare, 0.48, 1.22);
    // Coiled steeper during anticipation, flares dramatically outward & upward during detonation
    const baseTilt =
      ph.stage === 'anticipation'
        ? lerp(0.96, 0.84, ph.anticipation)
        : ph.stage === 'detonation'
          ? lerp(0.84, 0.62, clamp(ph.detonation, 0, 1))
          : ph.stage === 'harmonic'
            ? lerp(0.62, 0.72, ph.harmonic)
            : lerp(0.72, 0.86, ph.dissolve);
    const baseMountY = 0.26 + 0.16 * flare;

    for (let i = 0; i < petals.length; i++) {
      const a = (i / petals.length) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const waveOsc = Math.sin(t * 6.4 + i * 0.85 + slot.phaseOffset);
      const p = petals[i];
      p.position.set(ca * petalMountR, baseMountY + 0.03 * waveOsc, sa * petalMountR);
      p.rotation.y = -a + 0.08 * Math.sin(t * 3.8 + i);
      p.rotation.z = clamp(baseTilt + 0.05 * waveOsc, 0.56, 1.08);
      p.scale.set(petalScaleXZ, petalScaleY, petalScaleXZ);
    }
  }

  // 12 Shimmering Ember Motes orbiting & surging outward along the shock-crest (y >= 0.28m)
  const motes = slot.partLists.sg_ember_motes;
  if (motes) {
    const moteSpread = lerp(1.15 * rScale, slot.radiusM * 1.02, clamp(ph.moteFrac, 0, 1));
    const moteScale = clamp(0.58 + 0.52 * ph.crestFlare, 0.42, 1.22) * (0.35 + 0.65 * vis);
    for (let i = 0; i < motes.length; i++) {
      const orbitA = (i / motes.length) * TAU + t * (1.25 + 0.18 * (i % 3)) + ph.moteFrac * 1.6;
      const radJitter = 0.86 + 0.18 * ((i * 5) % 4) / 3;
      const r = moteSpread * radJitter;
      const elevBase = 0.56 + 0.34 * ((i * 7) % 5) / 4 + 0.52 * ph.crestFlare * (0.5 + 0.5 * ((i + 1) % 2));
      const bob = 0.09 * Math.sin(t * 5.2 + i * 1.37 + slot.phaseOffset);
      const m = motes[i];
      m.position.set(Math.cos(orbitA) * r, Math.max(0.48, elevBase + bob), Math.sin(orbitA) * r);
      m.rotation.set(t * 2.4 + i, orbitA * 1.5, t * 1.8 - i * 0.7);
      m.scale.setScalar(moteScale * (0.82 + 0.28 * ((i * 3) % 3) / 2));
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: Glacial Frost Nova (`glacial_frost_nova`, radiusM: 7.5)
// ----------------------------------------------------------------------------

function buildGlacialFrostNovaSlot(ctx: ResonancePulseBuildCtx): void {
  // 1. Radial Carved Frost-Crack Ground Petals & Hex Seal (groundLayer, scale.y === 1.0)
  const hexSealGroup = new THREE.Group();
  hexSealGroup.name = 'gl_hex_seal_group';
  ctx.groundLayer.add(hexSealGroup);
  ctx.parts.gl_hex_seal_group = hexSealGroup;

  const hexDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(1.20, 1.48, 0.018, 6, {
      yBase: 0.022,
      crestLift: 0.012,
    }),
  );
  const hexDarkMesh = new THREE.Mesh(hexDarkGeo, ctx.darkCoreMat);
  hexDarkMesh.name = 'gl_hex_dark_collar';
  hexSealGroup.add(hexDarkMesh);

  const hexInnerDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(0.68, 0.90, 0.012, 6, {
      yBase: 0.024,
      crestLift: 0.008,
    }),
  );
  const hexInnerDarkMesh = new THREE.Mesh(hexInnerDarkGeo, ctx.darkCoreMat);
  hexInnerDarkMesh.name = 'gl_hex_inner_dark_collar';
  hexSealGroup.add(hexInnerDarkMesh);

  const hexCorniceGeo = ctx.trackGeo(
    buildPulseRingGeo(1.24, 1.42, 0.022, 6, {
      yBase: 0.028,
      crestLift: 0.022,
      shade: {
        baseHex: 0x18427a,
        rimHex: 0x4ca8e8,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );
  const hexCorniceMesh = new THREE.Mesh(hexCorniceGeo, ctx.shadedMat);
  hexCorniceMesh.name = 'gl_hex_sapphire_cornice';
  hexSealGroup.add(hexCorniceMesh);

  const hexRuneGeo = ctx.trackGeo(
    buildPulseRingGeo(0.74, 0.84, 0.016, 6, {
      yBase: 0.032,
      crestLift: 0.010,
    }),
  );
  const hexRuneMesh = new THREE.Mesh(hexRuneGeo, ctx.primaryMat);
  hexRuneMesh.name = 'gl_hex_cryo_rune';
  hexSealGroup.add(hexRuneMesh);

  // 12 Radial Carved Frost-Crack Ground Petals (6 primary 2.15m + 6 secondary 1.45m, flat y >= 0.024)
  const frostPetalsGroup = new THREE.Group();
  frostPetalsGroup.name = 'gl_frost_petals_group';
  ctx.groundLayer.add(frostPetalsGroup);
  ctx.parts.gl_frost_petals_group = frostPetalsGroup;

  const priCrackDarkGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 0.84,
      length: 2.15,
      halfWidth: 0.165,
      yBase: 0.024,
      height: 0.014,
      steps: 8,
      taperStart: 0.26,
    }),
  );
  const priCrackSapphireGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 0.88,
      length: 2.08,
      halfWidth: 0.125,
      yBase: 0.028,
      height: 0.024,
      steps: 8,
      taperStart: 0.28,
      shade: {
        baseHex: 0x18427a,
        rimHex: 0x4ca8e8,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );
  const priCrackFrostEdgeGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 0.94,
      length: 1.98,
      halfWidth: 0.044,
      yBase: 0.036,
      height: 0.016,
      steps: 8,
      taperStart: 0.30,
    }),
  );

  const secCrackDarkGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 0.98,
      length: 1.45,
      halfWidth: 0.120,
      yBase: 0.024,
      height: 0.012,
      steps: 6,
      taperStart: 0.24,
    }),
  );
  const secCrackSapphireGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 1.02,
      length: 1.38,
      halfWidth: 0.088,
      yBase: 0.028,
      height: 0.020,
      steps: 6,
      taperStart: 0.26,
      shade: {
        baseHex: 0x163b6e,
        rimHex: 0x48a2e4,
        aoStrength: 0.30,
        metallicSpec: 0.52,
      },
    }),
  );
  const secCrackFrostEdgeGeo = ctx.trackGeo(
    sgBuildGroundLanceGeo({
      xStart: 1.06,
      length: 1.28,
      halfWidth: 0.034,
      yBase: 0.036,
      height: 0.014,
      steps: 6,
      taperStart: 0.28,
    }),
  );

  const frostPetalList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_PETAL_COUNT; i++) {
    const isPrimary = i % 2 === 0;
    const angle = (i / SG_GLACIAL_PETAL_COUNT) * TAU;
    const petalPivot = new THREE.Group();
    petalPivot.name = `gl_frost_petal_${i}`;
    petalPivot.rotation.y = -angle;

    const darkSpine = new THREE.Mesh(isPrimary ? priCrackDarkGeo : secCrackDarkGeo, ctx.darkCoreMat);
    darkSpine.name = `gl_frost_petal_dark_${i}`;
    petalPivot.add(darkSpine);

    const sapphireFlange = new THREE.Mesh(
      isPrimary ? priCrackSapphireGeo : secCrackSapphireGeo,
      ctx.shadedMat,
    );
    sapphireFlange.name = `gl_frost_petal_sapphire_${i}`;
    petalPivot.add(sapphireFlange);

    const frostEdge = new THREE.Mesh(
      isPrimary ? priCrackFrostEdgeGeo : secCrackFrostEdgeGeo,
      isPrimary ? ctx.primaryMat : ctx.secondaryMat,
    );
    frostEdge.name = `gl_frost_petal_edge_${i}`;
    petalPivot.add(frostEdge);

    frostPetalsGroup.add(petalPivot);
    frostPetalList.push(petalPivot);
  }
  ctx.partLists.gl_frost_petals = frostPetalList;

  // 2. Hexagonal Faceted Sapphire-and-Glacial Frost-Wave Crown (waveLayer)
  const primaryWave = new THREE.Group();
  primaryWave.name = 'gl_primary_wave';
  ctx.waveLayer.add(primaryWave);
  ctx.parts.gl_primary_wave = primaryWave;

  const waveDarkHexGeo = ctx.trackGeo(
    buildPulseRingGeo(3.16, 3.44, 0.09, 6, {
      yBase: 0.024,
      crestLift: 0.14,
    }),
  );
  const waveDarkHexMesh = new THREE.Mesh(waveDarkHexGeo, ctx.darkCoreMat);
  waveDarkHexMesh.name = 'gl_primary_dark_hex';
  primaryWave.add(waveDarkHexMesh);

  const waveSapphireGeo = ctx.trackGeo(
    buildPulseRingGeo(3.30, 3.60, 0.16, 6, {
      yBase: 0.028,
      crestLift: 0.30,
      shade: {
        baseHex: 0x1b4c8a,
        rimHex: 0x5ec0f2,
        aoStrength: 0.30,
        metallicSpec: 0.58,
      },
    }),
  );
  const waveSapphireMesh = new THREE.Mesh(waveSapphireGeo, ctx.shadedMat);
  waveSapphireMesh.name = 'gl_primary_sapphire_crown';
  primaryWave.add(waveSapphireMesh);

  const waveCyanRimGeo = ctx.trackGeo(
    buildPulseRingGeo(3.48, 3.64, 0.08, 6, {
      yBase: 0.036,
      crestLift: 0.26,
    }),
  );
  const waveCyanRimMesh = new THREE.Mesh(waveCyanRimGeo, ctx.primaryMat);
  waveCyanRimMesh.name = 'gl_primary_cyan_rim';
  primaryWave.add(waveCyanRimMesh);

  // Delicate Crystalline Snow-Mist Rim Collar (open-ended 6-sided grazing-Fresnel veil)
  const snowMistGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: 0.04, rx: 3.36, rz: 3.36 },
        { y: 0.28, rx: 3.58, rz: 3.58 },
        { y: 0.60, rx: 3.68, rz: 3.68 },
        { y: 0.88, rx: 3.50, rz: 3.50 },
      ],
      6,
      0x1b4c8a,
      0x5ec0f2,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );
  const snowMistMesh = new THREE.Mesh(snowMistGeo, ctx.auraMat);
  snowMistMesh.name = 'gl_snow_mist_collar';
  primaryWave.add(snowMistMesh);
  ctx.parts.gl_snow_mist_collar = snowMistMesh;

  // Secondary trailing hexagonal frost-crack ripple (`gl_echo_wave`)
  const echoWave = new THREE.Group();
  echoWave.name = 'gl_echo_wave';
  ctx.waveLayer.add(echoWave);
  ctx.parts.gl_echo_wave = echoWave;

  const echoDarkHexGeo = ctx.trackGeo(
    buildPulseRingGeo(2.22, 2.42, 0.06, 6, {
      yBase: 0.024,
      crestLift: 0.10,
    }),
  );
  const echoDarkHexMesh = new THREE.Mesh(echoDarkHexGeo, ctx.darkCoreMat);
  echoDarkHexMesh.name = 'gl_echo_dark_hex';
  echoWave.add(echoDarkHexMesh);

  const echoCryoCrestGeo = ctx.trackGeo(
    buildPulseRingGeo(2.32, 2.50, 0.09, 6, {
      yBase: 0.030,
      crestLift: 0.18,
    }),
  );
  const echoCryoCrestMesh = new THREE.Mesh(echoCryoCrestGeo, ctx.secondaryMat);
  echoCryoCrestMesh.name = 'gl_echo_cryo_crest';
  echoWave.add(echoCryoCrestMesh);

  // 3. 12 Bursting Tilted Prismatic Ice-Shard Rim Wavelets (`gl_ice_wavelets` in crestLayer)
  const waveletsRing = new THREE.Group();
  waveletsRing.name = 'gl_ice_wavelets_ring';
  ctx.crestLayer.add(waveletsRing);
  ctx.parts.gl_ice_wavelets_ring = waveletsRing;

  const majorShardGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: 0.0, rx: 0.08, rz: 0.07 },
        { y: 0.24, rx: 0.23, rz: 0.18, twist: 0.10 },
        { y: 0.68, rx: 0.19, rz: 0.15, twist: 0.18 },
        { y: 1.18, rx: 0.10, rz: 0.08, twist: 0.24 },
        { y: 1.52, rx: 0.006, rz: 0.006, twist: 0.28 },
      ],
      5,
      0x194884,
      0x60c2f4,
      { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.62 },
    ),
  );
  const majorVeinGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: 0.06, rx: 0.04, rz: 0.04 },
        { y: 0.30, rx: 0.11, rz: 0.20, twist: 0.10 },
        { y: 0.84, rx: 0.08, rz: 0.15, twist: 0.18 },
        { y: 1.56, rx: 0.004, rz: 0.004, twist: 0.28 },
      ],
      5,
      0x2288dd,
      0x88e8ff,
      { flatFacet: true, bakeColor: false },
    ),
  );
  const minorShardGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: 0.0, rx: 0.07, rz: 0.06 },
        { y: 0.20, rx: 0.19, rz: 0.15, twist: -0.08 },
        { y: 0.56, rx: 0.15, rz: 0.12, twist: -0.14 },
        { y: 0.92, rx: 0.08, rz: 0.06, twist: -0.20 },
        { y: 1.16, rx: 0.006, rz: 0.006, twist: -0.24 },
      ],
      5,
      0x18427c,
      0x58bcf0,
      { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.60 },
    ),
  );
  const minorVeinGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: 0.05, rx: 0.035, rz: 0.035 },
        { y: 0.24, rx: 0.09, rz: 0.16, twist: -0.08 },
        { y: 0.68, rx: 0.065, rz: 0.12, twist: -0.14 },
        { y: 1.20, rx: 0.004, rz: 0.004, twist: -0.24 },
      ],
      5,
      0x2288dd,
      0x88e8ff,
      { flatFacet: true, bakeColor: false },
    ),
  );
  const shardSocketGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: 0.0, rx: 0.09, rz: 0.08 },
        { y: 0.14, rx: 0.25, rz: 0.21 },
        { y: 0.30, rx: 0.18, rz: 0.15 },
      ],
      5,
      0x0e1d42,
      0x244888,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const waveletList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_WAVELET_COUNT; i++) {
    const isCorner = i % 2 === 0;
    const angle = (i / SG_GLACIAL_WAVELET_COUNT) * TAU;
    const waveletPivot = new THREE.Group();
    waveletPivot.name = `gl_ice_wavelet_${i}`;
    waveletPivot.rotation.order = 'YXZ';
    waveletPivot.rotation.y = -angle;

    const socket = new THREE.Mesh(shardSocketGeo, ctx.darkCoreMat);
    socket.name = `gl_ice_wavelet_socket_${i}`;
    waveletPivot.add(socket);

    const shard = new THREE.Mesh(isCorner ? majorShardGeo : minorShardGeo, ctx.shadedMat);
    shard.name = `gl_ice_wavelet_shard_${i}`;
    waveletPivot.add(shard);

    const vein = new THREE.Mesh(isCorner ? majorVeinGeo : minorVeinGeo, ctx.primaryMat);
    vein.name = `gl_ice_wavelet_vein_${i}`;
    waveletPivot.add(vein);

    waveletsRing.add(waveletPivot);
    waveletList.push(waveletPivot);
  }
  ctx.partLists.gl_ice_wavelets = waveletList;

  // 4. 12 Drifting Crystalline Snow & Diamond Motes (`gl_frost_motes` in moteLayer)
  const frostMotesRing = new THREE.Group();
  frostMotesRing.name = 'gl_frost_motes_ring';
  ctx.moteLayer.add(frostMotesRing);
  ctx.parts.gl_frost_motes_ring = frostMotesRing;

  const frostMoteShadedGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: -0.11, rx: 0.004, rz: 0.004 },
        { y: 0.0, rx: 0.088, rz: 0.088 },
        { y: 0.11, rx: 0.004, rz: 0.004 },
      ],
      4,
      0x1c5092,
      0x68c8f8,
      { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.62 },
    ),
  );
  const frostMoteGlowGeo = ctx.trackGeo(
    buildPulseLoftGeo(
      [
        { y: -0.10, rx: 0.004, rz: 0.004 },
        { y: 0.0, rx: 0.076, rz: 0.076 },
        { y: 0.10, rx: 0.004, rz: 0.004 },
      ],
      4,
      0x2288dd,
      0x88e8ff,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const frostMoteList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_MOTE_COUNT; i++) {
    const useShaded = i % 2 === 0;
    const mote = new THREE.Mesh(
      useShaded ? frostMoteShadedGeo : frostMoteGlowGeo,
      useShaded ? ctx.shadedMat : ctx.primaryMat,
    );
    mote.name = `gl_frost_mote_${i}`;
    frostMotesRing.add(mote);
    frostMoteList.push(mote);
  }
  ctx.partLists.gl_frost_motes = frostMoteList;
}

function animateGlacialFrostNova(slot: ResonancePulseSlot, ph: ResonancePulsePhaseState, t: number): void {
  const vis = clamp(ph.visibility, 0, 1);
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.35, 2.5);
  const waveR = sgComputeWaveRadius(ph, slot, 1.22);

  // Material opacities & HDR clamp <= 1.66
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.12 * ph.surge), 0, 0.92);

  const priBoost = 0.88 + 0.16 * ph.surge;
  const secBoost = 0.84 + 0.18 * ph.surge;
  setPulseHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priBoost,
    slot.primaryRgb[1] * priBoost,
    slot.primaryRgb[2] * priBoost,
    1.66,
  );
  setPulseHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secBoost,
    slot.secondaryRgb[1] * secBoost,
    slot.secondaryRgb[2] * secBoost,
    1.66,
  );

  // Ground layer ALWAYS keeps scale.y === 1.0
  slot.groundLayer.scale.set(1, 1, 1);
  slot.waveLayer.scale.set(1, 1, 1);

  const crownYaw = t * 0.18 + ph.u * 0.26;

  const hexSeal = slot.parts.gl_hex_seal_group;
  if (hexSeal) {
    const hexS = lerp(0.86, 1.05, clamp(ph.focalCharge, 0, 1.2)) * clamp(0.75 + 0.25 * rScale, 0.65, 1.45);
    hexSeal.scale.set(hexS, 1.0, hexS);
    hexSeal.rotation.y = crownYaw * 0.5;
  }

  const frostPetalsGroup = slot.parts.gl_frost_petals_group;
  if (frostPetalsGroup) {
    frostPetalsGroup.scale.set(1, 1, 1);
    frostPetalsGroup.rotation.y = crownYaw * 0.5;
  }
  const frostPetals = slot.partLists.gl_frost_petals;
  if (frostPetals) {
    const crackGrow =
      ph.stage === 'anticipation'
        ? lerp(0.46, 0.62, ph.anticipation)
        : ph.stage === 'detonation'
          ? lerp(0.62, 1.14, easeOutCubic(ph.detonation))
          : ph.stage === 'harmonic'
            ? lerp(1.14, 1.24, ph.harmonic)
            : lerp(1.24, 1.08, ph.dissolve);
    const radialFactor = clamp(0.76 + 0.24 * rScale, 0.62, 1.65);
    for (let i = 0; i < frostPetals.length; i++) {
      const isPrimary = i % 2 === 0;
      const sx = crackGrow * radialFactor * (isPrimary ? 1.0 : 0.94);
      frostPetals[i].scale.set(sx, 1.0, 0.92 + 0.08 * ph.surge);
    }
  }

  // Hexagonal expanding frost-wave crown (`gl_primary_wave`)
  const primaryWave = slot.parts.gl_primary_wave;
  if (primaryWave) {
    const waveXZ = waveR / SG_GLACIAL_WAVE_NOMINAL_R;
    const waveY = clamp(0.72 + 0.48 * ph.crestFlare, 0.68, 1.28);
    primaryWave.scale.set(waveXZ, waveY, waveXZ);
    primaryWave.position.y = 0.008;
    primaryWave.rotation.y = crownYaw;
  }

  const snowMist = slot.parts.gl_snow_mist_collar;
  if (snowMist) {
    const mistY = clamp(0.62 + 0.64 * ph.crestFlare, 0.58, 1.34);
    snowMist.scale.set(1, mistY, 1);
  }

  // Secondary trailing hexagonal frost-crack ripple (`gl_echo_wave`)
  const echoWave = slot.parts.gl_echo_wave;
  if (echoWave) {
    const echoActive = ph.harmonicEcho > 0.005;
    echoWave.visible = echoActive && vis > 0.01;
    if (echoActive) {
      const echoR = lerp(1.14 * rScale, slot.radiusM * 0.76, ph.harmonicEcho);
      const echoXZ = echoR / SG_GLACIAL_ECHO_NOMINAL_R;
      const echoY = clamp(0.66 + 0.42 * Math.sin(clamp(ph.harmonicEcho, 0, 1) * Math.PI), 0.65, 1.14);
      echoWave.scale.set(echoXZ, echoY, echoXZ);
      echoWave.position.y = 0.008;
      // Offset 30 deg (PI/6) from primary hex for crisp overlapping crystalline star geometry
      echoWave.rotation.y = crownYaw + Math.PI / 6;
    }
  }

  // 12 Bursting Tilted Prismatic Ice-Shard Rim Wavelets locked to hexagonal crown perimeter (minY >= 0.04m ALWAYS)
  const waveletsRing = slot.parts.gl_ice_wavelets_ring;
  if (waveletsRing) {
    waveletsRing.rotation.y = crownYaw;
  }
  const wavelets = slot.partLists.gl_ice_wavelets;
  if (wavelets) {
    const flare = clamp(ph.crestFlare, 0.18, 1.20);
    const tiltOut =
      ph.stage === 'anticipation'
        ? lerp(0.34, 0.38, ph.anticipation)
        : ph.stage === 'detonation'
          ? lerp(0.38, 0.52, easeOutCubic(ph.detonation))
          : ph.stage === 'harmonic'
            ? lerp(0.52, 0.46, ph.harmonic)
            : lerp(0.46, 0.40, ph.dissolve);
    const shardScaleXZ = clamp((0.62 + 0.42 * flare) * clamp(0.84 + 0.16 * rScale, 0.65, 1.40), 0.48, 1.32);
    const shardScaleY = clamp(0.48 + 0.60 * flare, 0.44, 1.20);
    const mountY = 0.18 + 0.06 * flare;

    for (let i = 0; i < wavelets.length; i++) {
      const isCorner = i % 2 === 0;
      const a = (i / wavelets.length) * TAU;
      // Match exact hexagonal crown perimeter: 0.94 at vertices, 0.83 at hex edge midpoints
      const mountR = waveR * (isCorner ? 0.94 : 0.83);
      const shiver = 0.025 * Math.sin(t * 7.8 + i * 1.2 + slot.phaseOffset);
      const w = wavelets[i];
      w.position.set(Math.cos(a) * mountR, mountY, Math.sin(a) * mountR);
      w.rotation.y = -a;
      // Negative Z rotation tilts local +Y radially outward along +X (+0.34..+0.52 rad)
      w.rotation.z = -clamp(tiltOut + shiver, 0.32, 0.54);
      w.scale.set(shardScaleXZ, shardScaleY * (isCorner ? 1.0 : 0.94), shardScaleXZ);
    }
  }

  // 12 Drifting Crystalline Snow & Diamond Motes swirling above frost wave (y >= 0.32m)
  const frostMotes = slot.partLists.gl_frost_motes;
  if (frostMotes) {
    const moteSpread = lerp(1.10 * rScale, slot.radiusM * 1.02, clamp(ph.moteFrac, 0, 1));
    const moteScale = clamp(0.60 + 0.48 * ph.crestFlare, 0.44, 1.18) * (0.35 + 0.65 * vis);
    for (let i = 0; i < frostMotes.length; i++) {
      const swirlA = (i / frostMotes.length) * TAU - t * (1.05 + 0.16 * (i % 3)) - ph.moteFrac * 1.4;
      const radJitter = 0.84 + 0.20 * ((i * 7) % 4) / 3;
      const r = moteSpread * radJitter;
      const elevBase = 0.60 + 0.38 * ((i * 5) % 5) / 4 + 0.48 * ph.crestFlare * (0.5 + 0.5 * (i % 2));
      const drift = 0.08 * Math.sin(t * 4.4 + i * 1.45 + slot.phaseOffset);
      const m = frostMotes[i];
      m.position.set(Math.cos(swirlA) * r, Math.max(0.54, elevBase + drift), Math.sin(swirlA) * r);
      m.rotation.set(t * 1.9 + i * 0.8, swirlA * 1.4, t * 2.2 - i * 0.6);
      m.scale.setScalar(moteScale * (0.84 + 0.26 * ((i * 3) % 3) / 2));
    }
  }
}

// ============================================================================
// Archetypes 3 & 4: Tempest Sonic Boom & Nightlord Abyssal Toll (B37)
// ============================================================================

const TN_TEMPEST_NOMINAL_R = 4.15;
const TN_NIGHTLORD_NOMINAL_R = 3.90;
const TN_LIGHTNING_COUNT = 6;
const TN_CHEVRON_COUNT = 8;
const TN_STORM_MOTE_COUNT = 12;
const TN_BELL_BUTTRESS_COUNT = 6;
const TN_DUSK_RUNE_COUNT = 8;
const TN_VOID_ASH_COUNT = 12;

function tnMakeGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

function tnMakeMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

/**
 * Maps normalized pulse phase `waveRadiusFrac` smoothly to world radius:
 * ~1.3m coil (u=0.18) -> ~0.49 * radiusM detonation crest apex (u=0.34) ->
 * ~0.91 * radiusM harmonic (u=0.74) -> 1.00 * radiusM dissolve (u=1.0).
 */
function tnComputeWaveRadius(radiusM: number, waveRadiusFrac: number): number {
  const safeR = Math.max(2.0, radiusM);
  const coilR = clamp(safeR * 0.145, 0.48, 1.45);
  const normF = clamp((waveRadiusFrac - 0.15) / 0.85, 0, 1);
  const shaped = Math.pow(normF, 1.20);
  return lerp(coilR, safeR, shaped);
}

/** Builds smooth 28-point helical wind-ribbon control points & tapered radii (y in 0.36..1.18m). */
function tnBuildGaleRibbonData(
  baseR: number,
  startAngle: number,
  arcAngle: number,
  yStart: number,
  yEnd: number,
  radialOffset: number,
  verticalOffset: number,
  radiusScale: number,
  phaseSign: number,
): {
  readonly points: [number, number, number][];
  readonly radii: number[];
} {
  const steps = 27;
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const a = startAngle + f * arcAngle;
    const env = Math.sin(f * Math.PI);
    const r =
      baseR +
      radialOffset +
      0.22 * env +
      0.07 * phaseSign * Math.sin(f * Math.PI * 3.0);
    const y = Math.max(
      0.35,
      lerp(yStart, yEnd, f) + verticalOffset + 0.11 * Math.sin(f * Math.PI * 2.0),
    );
    points.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    radii.push((0.020 + 0.044 * Math.pow(Math.max(0, env), 0.72)) * radiusScale);
  }
  return { points, radii };
}

/**
 * Builds 16-point organic multi-octave non-uniform curved lightning discharge filament
 * along the expanding wavefront (STRICTLY ZERO alternating (-1)^i sawtooth zigzags!).
 */
function tnBuildLightningFilamentData(
  nominalR: number,
  arcSpan: number,
  baseY: number,
  seed: number,
  radialBias: number,
  verticalBias: number,
  thickness: number,
): {
  readonly points: [number, number, number][];
  readonly radii: number[];
} {
  const segs = 15;
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = (f - 0.5) * arcSpan;
    const env = Math.sin(f * Math.PI);
    // Smooth organic multi-octave non-uniform harmonic offsets
    const wRad =
      env *
      (0.13 * Math.sin(f * 9.7 + seed) +
        0.07 * Math.cos(f * 19.3 + seed * 1.7) +
        0.04 * Math.sin(f * 31.1 + seed * 0.6));
    const wY =
      env *
      (0.14 * Math.cos(f * 8.3 + seed * 1.3) +
        0.08 * Math.sin(f * 17.9 + seed * 2.1) +
        0.04 * Math.cos(f * 29.7 + seed * 0.9));
    const r = nominalR + radialBias + wRad;
    const y = clamp(baseY + verticalBias + 0.20 * env + wY, 0.42, 1.35);
    points.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    radii.push(thickness * (0.28 + 0.72 * Math.pow(Math.max(0, env), 0.65)));
  }
  return { points, radii };
}

// ============================================================================
// Archetype 3: Tempest Sonic Boom (Storm Pulse — Cobalt Gale Wave, radiusM 9.0)
// ============================================================================

function buildTempestSonicBoomSlot(ctx: ResonancePulseBuildCtx): void {
  // 1. Storm Compass Ground Ring (ctx.groundLayer, y >= 0.022, scale.y === 1.0 ALWAYS)
  const darkGroundGeo = ctx.trackGeo(
    buildPulseRingGeo(1.24, 1.50, 0.016, 48, {
      yBase: 0.022,
      crestLift: 0.006,
      bevelRatio: 0.22,
    }),
  );
  const darkGroundMesh = tnMakeMesh('tn_ground_dark_ring', darkGroundGeo, ctx.darkCoreMat);
  ctx.groundLayer.add(darkGroundMesh);
  ctx.parts['tn_ground_dark_ring'] = darkGroundMesh;

  const compassBezelGeo = ctx.trackGeo(
    buildPulseRingGeo(1.28, 1.46, 0.018, 64, {
      yBase: 0.028,
      crestLift: 0.010,
      scallopFreq: 8,
      scallopAmp: 0.05,
      innerScallopAmp: -0.02,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x7a5824,
        rimHex: 0x389ee0,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const compassBezelMesh = tnMakeMesh('tn_ground_compass_bezel', compassBezelGeo, ctx.shadedMat);
  ctx.groundLayer.add(compassBezelMesh);
  ctx.parts['tn_ground_compass_bezel'] = compassBezelMesh;

  const innerRushGeo = ctx.trackGeo(
    buildPulseRingGeo(0.78, 0.88, 0.014, 44, {
      yBase: 0.032,
      crestLift: 0.008,
      bevelRatio: 0.22,
    }),
  );
  const innerRushMesh = tnMakeMesh('tn_ground_inner_rush', innerRushGeo, ctx.primaryMat);
  ctx.groundLayer.add(innerRushMesh);
  ctx.parts['tn_ground_inner_rush'] = innerRushMesh;

  const goldAccentGeo = ctx.trackGeo(
    buildPulseRingGeo(1.02, 1.09, 0.012, 44, {
      yBase: 0.036,
      crestLift: 0.006,
      bevelRatio: 0.24,
    }),
  );
  const goldAccentMesh = tnMakeMesh('tn_ground_gold_accent', goldAccentGeo, ctx.secondaryMat);
  ctx.groundLayer.add(goldAccentMesh);
  ctx.parts['tn_ground_gold_accent'] = goldAccentMesh;

  // 4 cardinal storm-bronze wind-rose pointers hovering cleanly at y >= 0.038
  const needleGeo = ctx.trackGeo(
    buildPulseFinGeo(0.46, 0.044, 0.006, 6, {
      archY: 0,
      sweepZ: 0.012,
      taperStart: 0.26,
      shade: {
        baseHex: 0x745422,
        rimHex: 0x42acf0,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );
  const compassNeedles: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5);
    const pivot = tnMakeGroup(`tn_compass_needle_pivot_${i}`);
    pivot.position.set(Math.cos(a) * 1.12, 0.044, Math.sin(a) * 1.12);
    pivot.rotation.y = -a;
    const mesh = tnMakeMesh(`tn_compass_needle_${i}`, needleGeo, ctx.shadedMat);
    mesh.rotation.x = -Math.PI * 0.5;
    pivot.add(mesh);
    ctx.groundLayer.add(pivot);
    compassNeedles.push(pivot);
  }
  ctx.partLists['tn_compass_needles'] = compassNeedles;

  // 2. Swept Aerodynamic Wind-Shear Mach-Cone Collar (tn_mach_wave in ctx.waveLayer)
  const machWave = tnMakeGroup('tn_mach_wave');
  ctx.waveLayer.add(machWave);
  ctx.parts['tn_mach_wave'] = machWave;

  const machShroudRings: readonly PulseLoftRing[] = [
    { y: 0.04, rx: 4.22 },
    { y: 0.16, rx: 4.06, ridgeAmp: 0.012, ridgeFreq: 8 },
    { y: 0.36, rx: 3.74, ridgeAmp: 0.016, ridgeFreq: 8 },
    { y: 0.62, rx: 3.36, ridgeAmp: 0.018, ridgeFreq: 8 },
    { y: 0.90, rx: 2.98, ridgeAmp: 0.015, ridgeFreq: 8 },
    { y: 1.18, rx: 2.66, ridgeAmp: 0.010, ridgeFreq: 8 },
    { y: 1.42, rx: 2.42 },
  ];
  const machShroudGeo = ctx.trackGeo(
    buildPulseLoftGeo(machShroudRings, 48, 0x162448, 0x44b6f8, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  machWave.add(tnMakeMesh('tn_mach_shroud', machShroudGeo, ctx.auraMat));

  const machDarkBaseGeo = ctx.trackGeo(
    buildPulseRingGeo(3.82, 4.08, 0.09, 56, {
      yBase: 0.024,
      crestLift: 0.16,
      bevelRatio: 0.20,
    }),
  );
  machWave.add(tnMakeMesh('tn_mach_dark_base', machDarkBaseGeo, ctx.darkCoreMat));

  const machBronzeLipGeo = ctx.trackGeo(
    buildPulseRingGeo(3.96, 4.22, 0.13, 56, {
      yBase: 0.028,
      crestLift: 0.28,
      scallopFreq: 8,
      scallopAmp: 0.04,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x785626,
        rimHex: 0x46b4f4,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );
  machWave.add(tnMakeMesh('tn_mach_bronze_lip', machBronzeLipGeo, ctx.shadedMat));

  const machCobaltRimGeo = ctx.trackGeo(
    buildPulseRingGeo(4.10, 4.26, 0.06, 56, {
      yBase: 0.036,
      crestLift: 0.30,
      bevelRatio: 0.24,
    }),
  );
  machWave.add(tnMakeMesh('tn_mach_cobalt_rim', machCobaltRimGeo, ctx.primaryMat));

  // Secondary trailing slipstream harmonic wave
  const machTrailing = tnMakeGroup('tn_mach_trailing');
  ctx.waveLayer.add(machTrailing);
  ctx.parts['tn_mach_trailing'] = machTrailing;

  const machTrailDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(3.56, 3.74, 0.06, 48, {
      yBase: 0.024,
      crestLift: 0.09,
      bevelRatio: 0.20,
    }),
  );
  machTrailing.add(tnMakeMesh('tn_mach_trail_dark', machTrailDarkGeo, ctx.darkCoreMat));

  const machTrailGoldGeo = ctx.trackGeo(
    buildPulseRingGeo(3.66, 3.80, 0.05, 48, {
      yBase: 0.030,
      crestLift: 0.13,
      bevelRatio: 0.22,
    }),
  );
  machTrailing.add(tnMakeMesh('tn_mach_trail_gold', machTrailGoldGeo, ctx.secondaryMat));

  // 3. Twin Counter-Rotating Sculpted Cobalt-Gold Gale Ribbons (ctx.waveLayer)
  const galeRibbonCw = tnMakeGroup('tn_gale_ribbon_cw');
  ctx.waveLayer.add(galeRibbonCw);
  ctx.parts['tn_gale_ribbon_cw'] = galeRibbonCw;

  const cwCobaltData = tnBuildGaleRibbonData(3.94, 0, Math.PI * 1.5, 0.38, 1.10, 0, 0, 1.0, 1);
  const cwCobaltGeo = ctx.trackGeo(
    buildPulseTubeGeo(cwCobaltData.points, cwCobaltData.radii, 5, {
      aspect: 2.6,
      capEnds: true,
    }),
  );
  galeRibbonCw.add(tnMakeMesh('tn_gale_ribbon_cw_cobalt', cwCobaltGeo, ctx.primaryMat));

  const cwSpineData = tnBuildGaleRibbonData(3.94, 0.03, Math.PI * 1.46, 0.38, 1.10, -0.05, -0.02, 0.72, 1);
  const cwSpineGeo = ctx.trackGeo(
    buildPulseTubeGeo(cwSpineData.points, cwSpineData.radii, 5, {
      aspect: 2.2,
      capEnds: true,
    }),
  );
  galeRibbonCw.add(tnMakeMesh('tn_gale_ribbon_cw_spine', cwSpineGeo, ctx.darkCoreMat));

  const galeRibbonCcw = tnMakeGroup('tn_gale_ribbon_ccw');
  ctx.waveLayer.add(galeRibbonCcw);
  ctx.parts['tn_gale_ribbon_ccw'] = galeRibbonCcw;

  const ccwGoldData = tnBuildGaleRibbonData(3.68, Math.PI, Math.PI * 1.5, 1.12, 0.42, 0, 0, 0.96, -1);
  const ccwGoldGeo = ctx.trackGeo(
    buildPulseTubeGeo(ccwGoldData.points, ccwGoldData.radii, 5, {
      aspect: 2.6,
      capEnds: true,
    }),
  );
  galeRibbonCcw.add(tnMakeMesh('tn_gale_ribbon_ccw_gold', ccwGoldGeo, ctx.secondaryMat));

  const ccwBronzeData = tnBuildGaleRibbonData(3.68, Math.PI + 0.03, Math.PI * 1.46, 1.12, 0.42, -0.05, -0.02, 0.76, -1);
  const ccwBronzeGeo = ctx.trackGeo(
    buildPulseTubeGeo(ccwBronzeData.points, ccwBronzeData.radii, 5, {
      aspect: 2.2,
      capEnds: true,
      shade: {
        baseHex: 0x7a5824,
        rimHex: 0xe6b244,
        aoStrength: 0.26,
        metallicSpec: 0.54,
      },
    }),
  );
  galeRibbonCcw.add(tnMakeMesh('tn_gale_ribbon_ccw_bronze', ccwBronzeGeo, ctx.shadedMat));

  // 4. 6 Organic Curved Multi-Octave Lightning Discharge Filaments (ctx.crestLayer)
  const lightningRing = tnMakeGroup('tn_lightning_ring');
  ctx.crestLayer.add(lightningRing);
  ctx.parts['tn_lightning_ring'] = lightningRing;

  const lightningArcs: THREE.Object3D[] = [];
  for (let k = 0; k < TN_LIGHTNING_COUNT; k++) {
    const arcGroup = tnMakeGroup(`tn_lightning_arc_${k}`);
    arcGroup.rotation.y = -(k * (TAU / TN_LIGHTNING_COUNT));
    const seed = k * 2.37 + 0.71;
    const baseY = 0.56 + (k % 3) * 0.24;
    const arcSpan = 0.78 + (k % 2) * 0.14;

    const coreData = tnBuildLightningFilamentData(4.06, arcSpan, baseY, seed, -0.03, -0.015, 0.022);
    const coreGeo = ctx.trackGeo(
      buildPulseTubeGeo(coreData.points, coreData.radii, 4, { aspect: 1.25, capEnds: true }),
    );
    arcGroup.add(tnMakeMesh(`tn_lightning_arc_${k}_core`, coreGeo, ctx.darkCoreMat));

    const cobaltData = tnBuildLightningFilamentData(4.06, arcSpan, baseY, seed, 0.025, 0.018, 0.017);
    const cobaltGeo = ctx.trackGeo(
      buildPulseTubeGeo(cobaltData.points, cobaltData.radii, 4, { aspect: 1.35, capEnds: true }),
    );
    arcGroup.add(tnMakeMesh(`tn_lightning_arc_${k}_cobalt`, cobaltGeo, ctx.primaryMat));

    const goldData = tnBuildLightningFilamentData(4.06, arcSpan * 0.88, baseY + 0.04, seed + 1.15, 0.055, 0.032, 0.011);
    const goldGeo = ctx.trackGeo(
      buildPulseTubeGeo(goldData.points, goldData.radii, 4, { aspect: 1.2, capEnds: true }),
    );
    arcGroup.add(tnMakeMesh(`tn_lightning_arc_${k}_gold`, goldGeo, ctx.secondaryMat));

    lightningRing.add(arcGroup);
    lightningArcs.push(arcGroup);
  }
  ctx.partLists['tn_lightning_arcs'] = lightningArcs;

  // 5. 8 Outward Rushing Air-Fin Chevrons (ctx.crestLayer, minY >= 0.12m ALWAYS)
  const chevronBodyGeo = ctx.trackGeo(
    buildPulseFinGeo(0.76, 0.135, 0.038, 8, {
      archY: 0.16,
      sweepZ: 0.22,
      taperStart: 0.28,
      shade: {
        baseHex: 0x6e5226,
        rimHex: 0x48b8f8,
        aoStrength: 0.26,
        metallicSpec: 0.58,
      },
    }),
  );
  const chevronKeelGeo = ctx.trackGeo(
    buildPulseFinGeo(0.64, 0.085, 0.028, 6, {
      archY: 0.11,
      sweepZ: 0.18,
      taperStart: 0.26,
    }),
  );
  const chevronEdgeGeo = ctx.trackGeo(
    buildPulseFinGeo(0.62, 0.052, 0.018, 6, {
      archY: 0.18,
      sweepZ: 0.20,
      taperStart: 0.24,
    }),
  );

  const airChevrons: THREE.Object3D[] = [];
  for (let k = 0; k < TN_CHEVRON_COUNT; k++) {
    const a = k * (TAU / TN_CHEVRON_COUNT);
    const chevGroup = tnMakeGroup(`tn_air_chevron_${k}`);
    chevGroup.rotation.order = 'YXZ';
    chevGroup.rotation.y = -a;
    chevGroup.rotation.z = -0.18;

    const bodyMesh = tnMakeMesh(`tn_air_chevron_${k}_body`, chevronBodyGeo, ctx.shadedMat);
    const keelMesh = tnMakeMesh(`tn_air_chevron_${k}_keel`, chevronKeelGeo, ctx.darkCoreMat);
    keelMesh.position.y = -0.025;
    const edgeMesh = tnMakeMesh(`tn_air_chevron_${k}_edge`, chevronEdgeGeo, ctx.primaryMat);
    edgeMesh.position.y = 0.048;

    chevGroup.add(bodyMesh, keelMesh, edgeMesh);
    ctx.crestLayer.add(chevGroup);
    airChevrons.push(chevGroup);
  }
  ctx.partLists['tn_air_chevrons'] = airChevrons;

  // 6. 12 Slipstream Spark Motes (ctx.moteLayer, y >= 0.32m ALWAYS)
  const sparkMoteRings: readonly PulseLoftRing[] = [
    { y: -0.09, rx: 0.008 },
    { y: -0.02, rx: 0.046 },
    { y: 0.03, rx: 0.034 },
    { y: 0.12, rx: 0.006 },
  ];
  const sparkMoteGeo = ctx.trackGeo(
    buildPulseLoftGeo(sparkMoteRings, 5, 0x38a4f4, 0xf2c24a, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
      flatFacet: true,
    }),
  );

  const stormMotes: THREE.Object3D[] = [];
  for (let i = 0; i < TN_STORM_MOTE_COUNT; i++) {
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const mote = tnMakeMesh(`tn_storm_mote_${i}`, sparkMoteGeo, mat);
    ctx.moteLayer.add(mote);
    stormMotes.push(mote);
  }
  ctx.partLists['tn_storm_motes'] = stormMotes;
}

function animateTempestSonicBoom(
  slot: ResonancePulseSlot,
  ph: ResonancePulsePhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const surge = ph.surge;
  const flicker = 0.94 + 0.06 * Math.sin(t * 24.0 + slot.phaseOffset);

  // Strictly clamp HDR <= 1.66 (<= 1.80)
  const primBoost = (0.86 + 0.16 * surge) * flicker;
  const secBoost = 0.86 + 0.14 * surge;
  setPulseHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primBoost,
    slot.primaryRgb[1] * primBoost,
    slot.primaryRgb[2] * primBoost,
    1.66,
  );
  setPulseHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secBoost,
    slot.secondaryRgb[1] * secBoost,
    slot.secondaryRgb[2] * secBoost,
    1.66,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.84 + 0.12 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.14 * surge), 0, 0.94);

  // 1. Storm Compass Ground Ring — keep groundLayer.scale.y === 1.0 ALWAYS!
  const compassScaleXZ =
    ph.stage === 'anticipation'
      ? lerp(1.10, 0.88, smoothstep(0, 1, ph.anticipation))
      : lerp(0.92, 1.18, clamp(ph.detonation * 0.65 + ph.harmonic * 0.35, 0, 1));
  slot.groundLayer.scale.set(compassScaleXZ, 1.0, compassScaleXZ);
  slot.groundLayer.rotation.y = t * 0.65 + ph.detonation * 0.72 + ph.harmonic * 0.85;

  const innerRush = slot.parts['tn_ground_inner_rush'];
  if (innerRush) {
    innerRush.rotation.y = -t * 2.4 - ph.detonation * 1.4;
    const rushScale = 0.90 + 0.18 * ph.focalCharge;
    innerRush.scale.set(rushScale, 1.0, rushScale);
  }

  // 2. Mach-Cone Collar & Trailing Harmonic Wave (1.3m -> ~0.49*R -> ~0.91*R -> 1.0*R)
  const waveR = tnComputeWaveRadius(slot.radiusM, ph.waveRadiusFrac);
  const machScaleXZ = waveR / TN_TEMPEST_NOMINAL_R;
  // Keep scale.y >= 0.96 so yBase 0.024 * 0.96 * 0.78 >= 0.0179m >= 0.015m ALWAYS!
  const machScaleY = 0.96 + 0.44 * ph.crestFlare;

  const machWave = slot.parts['tn_mach_wave'];
  if (machWave) {
    machWave.scale.set(machScaleXZ, machScaleY, machScaleXZ);
    machWave.rotation.y = t * 1.55 + ph.detonation * 1.35 + ph.harmonic * 1.10;
  }

  const machTrailing = slot.parts['tn_mach_trailing'];
  if (machTrailing) {
    const trailFrac = clamp(0.15 + (ph.waveRadiusFrac - 0.15) * 0.68, 0.15, 0.84);
    const trailR = tnComputeWaveRadius(slot.radiusM, trailFrac);
    const trailScaleXZ = trailR / 3.74;
    const trailScaleY = 0.96 + 0.28 * ph.crestFlare;
    machTrailing.visible = ph.u >= 0.16;
    machTrailing.scale.set(trailScaleXZ, trailScaleY, trailScaleXZ);
    machTrailing.rotation.y = -t * 1.85;
  }

  // 3. Twin Counter-Rotating Sculpted Cobalt-Gold Gale Ribbons
  const cwRibbon = slot.parts['tn_gale_ribbon_cw'];
  if (cwRibbon) {
    const cwScaleXZ = machScaleXZ * (0.98 + 0.04 * Math.sin(t * 6.0));
    const cwScaleY = 0.94 + 0.32 * ph.crestFlare;
    cwRibbon.scale.set(cwScaleXZ, cwScaleY, cwScaleXZ);
    cwRibbon.rotation.y = -(t * 3.8 + ph.detonation * 2.4 + ph.harmonic * 2.6);
  }

  const ccwRibbon = slot.parts['tn_gale_ribbon_ccw'];
  if (ccwRibbon) {
    const ccwScaleXZ = machScaleXZ * (0.94 + 0.05 * Math.cos(t * 5.2));
    const ccwScaleY = 0.94 + 0.30 * ph.crestFlare;
    ccwRibbon.scale.set(ccwScaleXZ, ccwScaleY, ccwScaleXZ);
    ccwRibbon.rotation.y = t * 4.2 + ph.detonation * 2.6 + ph.harmonic * 2.8;
  }

  // 4. 6 Organic Curved Multi-Octave Lightning Discharge Filaments
  const lightningRing = slot.parts['tn_lightning_ring'];
  if (lightningRing) {
    lightningRing.scale.set(machScaleXZ, 0.94 + 0.28 * ph.crestFlare, machScaleXZ);
    lightningRing.rotation.y = t * 2.75 + ph.detonation * 1.9;
  }
  const lightningArcs = slot.partLists['tn_lightning_arcs'];
  if (lightningArcs) {
    for (let k = 0; k < lightningArcs.length; k++) {
      const arc = lightningArcs[k];
      const arcPulse = 0.92 + 0.18 * Math.sin(t * 19.0 + k * 2.15 + slot.phaseOffset);
      arc.scale.set(1.0, arcPulse, 1.0);
    }
  }

  // 5. 8 Outward Rushing Air-Fin Chevrons (minY >= 0.12m ALWAYS, flaring 1.18x on crestFlare!)
  const airChevrons = slot.partLists['tn_air_chevrons'];
  if (airChevrons) {
    const chevBaseR = Math.max(0.82, waveR * 0.96);
    const chevSpin = t * 1.15 + ph.detonation * 0.85 + ph.harmonic * 0.65;
    const chevFlare = clamp(0.68 + 0.44 * ph.crestFlare, 0.68, 1.22);
    for (let k = 0; k < airChevrons.length; k++) {
      const chev = airChevrons[k];
      const a = k * (TAU / TN_CHEVRON_COUNT) + chevSpin;
      const radialWave = 1.0 + 0.04 * Math.sin(t * 11.0 + k * 1.4);
      const r = chevBaseR * radialWave;
      const y = 0.50 + 0.24 * ph.crestFlare + 0.06 * Math.sin(t * 8.5 + k * 1.1);
      chev.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      chev.rotation.y = -a;
      chev.rotation.z = -0.18 - 0.07 * ph.detonation + 0.05 * ph.dissolve;
      chev.scale.set(chevFlare, chevFlare * (0.95 + 0.14 * ph.crestFlare), chevFlare);
    }
  }

  // 6. 12 Slipstream Spark Motes (y >= 0.32m ALWAYS)
  const stormMotes = slot.partLists['tn_storm_motes'];
  if (stormMotes) {
    const moteSpread = lerp(1.15, slot.radiusM * 1.02, ph.moteFrac);
    for (let i = 0; i < stormMotes.length; i++) {
      const mote = stormMotes[i];
      const band = i % 3;
      const a =
        i * (TAU / TN_STORM_MOTE_COUNT) +
        t * (2.6 + band * 0.55) +
        ph.detonation * 1.6;
      const r = moteSpread * (0.76 + band * 0.13);
      const y =
        0.54 +
        band * 0.34 +
        0.38 * ph.moteFrac +
        0.14 * Math.sin(t * 9.5 + i * 1.7 + slot.phaseOffset);
      mote.position.set(Math.cos(a) * r, Math.max(0.46, y), Math.sin(a) * r);
      mote.rotation.set(0.45, -a + Math.PI * 0.5, 0.82);
      const ms = (0.72 + 0.45 * ph.crestFlare) * (0.85 + 0.25 * Math.sin(t * 14.0 + i));
      mote.scale.set(ms, ms * 1.35, ms);
    }
  }
}

// ============================================================================
// Archetype 4: Nightlord Abyssal Toll (Void Pulse — Dark Bell Wave, radiusM 8.5)
// ============================================================================

function buildNightlordAbyssalTollSlot(ctx: ResonancePulseBuildCtx): void {
  // 1. Inward-to-Outward Eclipsed Dusk Runes Ground Seal (ctx.groundLayer, y >= 0.022, scale.y === 1.0)
  const obsidianGroundGeo = ctx.trackGeo(
    buildPulseRingGeo(1.32, 1.60, 0.016, 48, {
      yBase: 0.022,
      crestLift: 0.006,
      bevelRatio: 0.22,
    }),
  );
  const obsidianGroundMesh = tnMakeMesh('nl_ground_obsidian_ring', obsidianGroundGeo, ctx.darkCoreMat);
  ctx.groundLayer.add(obsidianGroundMesh);
  ctx.parts['nl_ground_obsidian_ring'] = obsidianGroundMesh;

  const crownBezelGeo = ctx.trackGeo(
    buildPulseRingGeo(1.36, 1.56, 0.018, 64, {
      yBase: 0.028,
      crestLift: 0.012,
      scallopFreq: 8,
      scallopAmp: 0.065,
      innerScallopAmp: -0.025,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x161122,
        rimHex: 0xd89a2c,
        aoStrength: 0.34,
        metallicSpec: 0.56,
      },
    }),
  );
  const crownBezelMesh = tnMakeMesh('nl_ground_crown_bezel', crownBezelGeo, ctx.shadedMat);
  ctx.groundLayer.add(crownBezelMesh);
  ctx.parts['nl_ground_crown_bezel'] = crownBezelMesh;

  const violetSealGeo = ctx.trackGeo(
    buildPulseRingGeo(0.92, 1.02, 0.012, 40, {
      yBase: 0.032,
      crestLift: 0.006,
      bevelRatio: 0.22,
    }),
  );
  const violetSealMesh = tnMakeMesh('nl_ground_violet_seal', violetSealGeo, ctx.primaryMat);
  ctx.groundLayer.add(violetSealMesh);
  ctx.parts['nl_ground_violet_seal'] = violetSealMesh;

  // 8 Sculpted Eclipsed Dusk-Rune Crescent Pillars/Slivers (pull inward -> sweep outward, y >= 0.028m)
  const runePillarRings: readonly PulseLoftRing[] = [
    { y: 0.034, rx: 0.068, rz: 0.038 },
    { y: 0.14, rx: 0.056, rz: 0.032 },
    { y: 0.26, rx: 0.036, rz: 0.022 },
    { y: 0.36, rx: 0.006, rz: 0.006 },
  ];
  const runePillarGeo = ctx.trackGeo(
    buildPulseLoftGeo(runePillarRings, 6, 0x1a1328, 0xdca030, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.32,
      metallicSpec: 0.54,
      flatFacet: true,
    }),
  );
  const runeCrescentGeo = ctx.trackGeo(
    buildPulseRingGeo(0.10, 0.155, 0.016, 12, {
      yBase: 0.036,
      crestLift: 0.010,
      startAngle: -1.1,
      arcAngle: 2.2,
      bevelRatio: 0.22,
    }),
  );
  const runeVeinRings: readonly PulseLoftRing[] = [
    { y: 0.052, rx: 0.022, rz: 0.016 },
    { y: 0.19, rx: 0.026, rz: 0.018 },
    { y: 0.31, rx: 0.005, rz: 0.005 },
  ];
  const runeVeinGeo = ctx.trackGeo(
    buildPulseLoftGeo(runeVeinRings, 4, 0x9b4ae6, 0xe0a636, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
      flatFacet: true,
    }),
  );

  const duskRunes: THREE.Object3D[] = [];
  for (let k = 0; k < TN_DUSK_RUNE_COUNT; k++) {
    const a = k * (TAU / TN_DUSK_RUNE_COUNT);
    const runeGroup = tnMakeGroup(`nl_dusk_rune_${k}`);
    runeGroup.position.set(Math.cos(a) * 1.95, 0, Math.sin(a) * 1.95);
    runeGroup.rotation.y = -a;

    const pillar = tnMakeMesh(`nl_dusk_rune_${k}_pillar`, runePillarGeo, ctx.shadedMat);
    const crescent = tnMakeMesh(`nl_dusk_rune_${k}_crescent`, runeCrescentGeo, ctx.secondaryMat);
    const vein = tnMakeMesh(`nl_dusk_rune_${k}_vein`, runeVeinGeo, ctx.primaryMat);
    vein.position.x = 0.048;

    runeGroup.add(pillar, crescent, vein);
    ctx.groundLayer.add(runeGroup);
    duskRunes.push(runeGroup);
  }
  ctx.partLists['nl_dusk_runes'] = duskRunes;

  // 2. Resonating Sculpted Gothic Obsidian-and-Gold Phantom Toll-Bell Crest Overhead (y = 2.15..3.95m)
  const phantomBell = tnMakeGroup('nl_phantom_bell');
  phantomBell.position.set(0, 2.30, 0);
  ctx.crestLayer.add(phantomBell);
  ctx.parts['nl_phantom_bell'] = phantomBell;

  const bellBodyRings: readonly PulseLoftRing[] = [
    { y: 0.00, rx: 0.86, ridgeAmp: 0.045, ridgeFreq: 8 },
    { y: 0.14, rx: 0.74, ridgeAmp: 0.045, ridgeFreq: 8 },
    { y: 0.36, rx: 0.58, ridgeAmp: 0.042, ridgeFreq: 8 },
    { y: 0.62, rx: 0.52, ridgeAmp: 0.040, ridgeFreq: 8 },
    { y: 0.88, rx: 0.55, ridgeAmp: 0.042, ridgeFreq: 8 },
    { y: 1.12, rx: 0.56, ridgeAmp: 0.038, ridgeFreq: 8 },
    { y: 1.32, rx: 0.40, ridgeAmp: 0.030, ridgeFreq: 8 },
    { y: 1.48, rx: 0.24, ridgeAmp: 0.020, ridgeFreq: 8 },
  ];
  const bellBodyGeo = ctx.trackGeo(
    buildPulseLoftGeo(bellBodyRings, 32, 0x161122, 0xd49628, {
      capTop: true,
      capBottom: false,
      aoStrength: 0.34,
      metallicSpec: 0.58,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_body', bellBodyGeo, ctx.shadedMat));

  const bellInnerRings: readonly PulseLoftRing[] = [
    { y: 0.02, rx: 0.79 },
    { y: 0.22, rx: 0.62 },
    { y: 0.58, rx: 0.46 },
    { y: 1.06, rx: 0.48 },
    { y: 1.38, rx: 0.20 },
  ];
  const bellInnerGeo = ctx.trackGeo(
    buildPulseLoftGeo(bellInnerRings, 24, 0x0e0a18, 0x261a44, {
      capTop: true,
      capBottom: false,
      bakeColor: false,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_inner_chamber', bellInnerGeo, ctx.darkCoreMat));

  const crownSpireRings: readonly PulseLoftRing[] = [
    { y: 1.44, rx: 0.26, ridgeAmp: 0.06, ridgeFreq: 6 },
    { y: 1.52, rx: 0.16, ridgeAmp: 0.05, ridgeFreq: 6 },
    { y: 1.58, rx: 0.21, ridgeAmp: 0.07, ridgeFreq: 6 },
    { y: 1.66, rx: 0.09 },
    { y: 1.72, rx: 0.015 },
  ];
  const crownSpireGeo = ctx.trackGeo(
    buildPulseLoftGeo(crownSpireRings, 12, 0x92661c, 0xe2a838, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.28,
      metallicSpec: 0.62,
      flatFacet: true,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_crown_spire', crownSpireGeo, ctx.shadedMat));

  // 6 sculpted gothic flying-buttress filigree ribs climbing the bell exterior
  const buttressGeo = ctx.trackGeo(
    buildPulseFinGeo(1.42, 0.068, 0.028, 10, {
      archY: -0.16,
      sweepZ: 0,
      taperStart: 0.36,
      shade: {
        baseHex: 0x9e7020,
        rimHex: 0xe0a636,
        aoStrength: 0.28,
        metallicSpec: 0.60,
      },
    }),
  );
  const bellButtresses: THREE.Object3D[] = [];
  for (let k = 0; k < TN_BELL_BUTTRESS_COUNT; k++) {
    const a = k * (TAU / TN_BELL_BUTTRESS_COUNT);
    const ribPivot = tnMakeGroup(`nl_bell_buttress_pivot_${k}`);
    ribPivot.rotation.y = -a;
    const ribMesh = tnMakeMesh(`nl_bell_buttress_${k}`, buttressGeo, ctx.shadedMat);
    ribMesh.position.set(0.84, 0.06, 0);
    ribMesh.rotation.z = Math.PI * 0.5 + 0.32;
    ribPivot.add(ribMesh);
    phantomBell.add(ribPivot);
    bellButtresses.push(ribPivot);
  }
  ctx.partLists['nl_bell_buttresses'] = bellButtresses;

  // Twin engraved eclipse-gold sound-bow & shoulder inscription rings
  const mouthDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(0.84, 0.90, 0.052, 44, {
      yBase: 0.015,
      crestLift: 0.010,
      bevelRatio: 0.24,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_mouth_dark', mouthDarkGeo, ctx.darkCoreMat));

  const mouthGoldGeo = ctx.trackGeo(
    buildPulseRingGeo(0.86, 0.93, 0.040, 44, {
      yBase: 0.024,
      crestLift: 0.012,
      scallopFreq: 12,
      scallopAmp: 0.014,
      bevelRatio: 0.26,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_mouth_gold', mouthGoldGeo, ctx.secondaryMat));

  const shoulderDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(0.55, 0.61, 0.044, 36, {
      yBase: 1.04,
      crestLift: 0.008,
      bevelRatio: 0.22,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_shoulder_dark', shoulderDarkGeo, ctx.darkCoreMat));

  const shoulderGoldGeo = ctx.trackGeo(
    buildPulseRingGeo(0.57, 0.63, 0.034, 36, {
      yBase: 1.05,
      crestLift: 0.010,
      scallopFreq: 8,
      scallopAmp: 0.012,
      bevelRatio: 0.24,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_shoulder_gold', shoulderGoldGeo, ctx.secondaryMat));

  // Suspended faceted obsidian-and-violet bell clapper (pivots at local y = 0.56, hangs down to -0.22)
  const bellClapper = tnMakeGroup('nl_bell_clapper');
  bellClapper.position.set(0, 0.56, 0);
  phantomBell.add(bellClapper);
  ctx.parts['nl_bell_clapper'] = bellClapper;

  const clapperRodRings: readonly PulseLoftRing[] = [
    { y: -0.56, rx: 0.036 },
    { y: -0.26, rx: 0.028 },
    { y: 0.0, rx: 0.022 },
  ];
  const clapperRodGeo = ctx.trackGeo(
    buildPulseLoftGeo(clapperRodRings, 8, 0x201730, 0xd49628, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.30,
      metallicSpec: 0.52,
    }),
  );
  bellClapper.add(tnMakeMesh('nl_clapper_rod', clapperRodGeo, ctx.shadedMat));

  const clapperBulbRings: readonly PulseLoftRing[] = [
    { y: -0.78, rx: 0.016 },
    { y: -0.70, rx: 0.115 },
    { y: -0.60, rx: 0.155 },
    { y: -0.50, rx: 0.110 },
    { y: -0.44, rx: 0.042 },
  ];
  const clapperBulbGeo = ctx.trackGeo(
    buildPulseLoftGeo(clapperBulbRings, 8, 0x1c142e, 0xc07ef4, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.30,
      metallicSpec: 0.58,
      flatFacet: true,
    }),
  );
  bellClapper.add(tnMakeMesh('nl_clapper_bulb', clapperBulbGeo, ctx.shadedMat));

  const clapperCoreRings: readonly PulseLoftRing[] = [
    { y: -0.68, rx: 0.118 },
    { y: -0.60, rx: 0.166 },
    { y: -0.52, rx: 0.112 },
  ];
  const clapperCoreGeo = ctx.trackGeo(
    buildPulseLoftGeo(clapperCoreRings, 8, 0x9b48e8, 0xdca032, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
      flatFacet: true,
    }),
  );
  bellClapper.add(tnMakeMesh('nl_clapper_violet_core', clapperCoreGeo, ctx.primaryMat));

  // Grazing-Fresnel translucent phantom-bell acoustic aura shroud (open-ended ghost shell)
  const bellAuraRings: readonly PulseLoftRing[] = [
    { y: -0.04, rx: 0.98 },
    { y: 0.16, rx: 0.85 },
    { y: 0.42, rx: 0.69 },
    { y: 0.72, rx: 0.63 },
    { y: 1.02, rx: 0.67 },
    { y: 1.30, rx: 0.52 },
    { y: 1.56, rx: 0.32 },
  ];
  const bellAuraGeo = ctx.trackGeo(
    buildPulseLoftGeo(bellAuraRings, 36, 0x241440, 0xa860f2, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  phantomBell.add(tnMakeMesh('nl_bell_aura_shroud', bellAuraGeo, ctx.auraMat));

  // 3. 3 Staggered Concentric Harmonic Standing-Wave Rings (nl_wave_1, nl_wave_2, nl_wave_3)
  const waveDarkGeo = ctx.trackGeo(
    buildPulseRingGeo(3.66, 3.88, 0.08, 56, {
      yBase: 0.024,
      crestLift: 0.14,
      bevelRatio: 0.20,
    }),
  );
  const waveVioletGeo = ctx.trackGeo(
    buildPulseRingGeo(3.80, 3.98, 0.10, 56, {
      yBase: 0.028,
      crestLift: 0.26,
      scallopFreq: 12,
      scallopAmp: 0.025,
      bevelRatio: 0.22,
    }),
  );
  const waveGoldGeo = ctx.trackGeo(
    buildPulseRingGeo(3.92, 4.04, 0.06, 56, {
      yBase: 0.034,
      crestLift: 0.20,
      bevelRatio: 0.24,
    }),
  );
  const waveVeilRings: readonly PulseLoftRing[] = [
    { y: 0.04, rx: 3.98 },
    { y: 0.24, rx: 3.90, ridgeAmp: 0.010, ridgeFreq: 12 },
    { y: 0.50, rx: 3.78, ridgeAmp: 0.012, ridgeFreq: 12 },
    { y: 0.76, rx: 3.68, ridgeAmp: 0.010, ridgeFreq: 12 },
    { y: 0.96, rx: 3.60 },
  ];
  const waveVeilGeo = ctx.trackGeo(
    buildPulseLoftGeo(waveVeilRings, 44, 0x241240, 0x9c4ce8, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );

  const nlWaves: THREE.Object3D[] = [];
  for (let idx = 1; idx <= 3; idx++) {
    const waveGroup = tnMakeGroup(`nl_wave_${idx}`);
    waveGroup.add(
      tnMakeMesh(`nl_wave_${idx}_dark_trough`, waveDarkGeo, ctx.darkCoreMat),
      tnMakeMesh(`nl_wave_${idx}_violet_crest`, waveVioletGeo, ctx.primaryMat),
      tnMakeMesh(`nl_wave_${idx}_gold_filigree`, waveGoldGeo, ctx.secondaryMat),
      tnMakeMesh(`nl_wave_${idx}_veil`, waveVeilGeo, ctx.auraMat),
    );
    ctx.waveLayer.add(waveGroup);
    ctx.parts[`nl_wave_${idx}`] = waveGroup;
    nlWaves.push(waveGroup);
  }
  ctx.partLists['nl_waves'] = nlWaves;

  // 4. 12 Drifting Void Ash Motes (ctx.moteLayer, y >= 0.34m ALWAYS)
  const ashRings: readonly PulseLoftRing[] = [
    { y: -0.075, rx: 0.010, rz: 0.008 },
    { y: -0.01, rx: 0.052, rz: 0.030 },
    { y: 0.04, rx: 0.036, rz: 0.024 },
    { y: 0.095, rx: 0.008, rz: 0.006 },
  ];
  const ashShadedGeo = ctx.trackGeo(
    buildPulseLoftGeo(ashRings, 5, 0x1b142a, 0xd69a2e, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.30,
      metallicSpec: 0.54,
      flatFacet: true,
    }),
  );
  const ashEmissiveGeo = ctx.trackGeo(
    buildPulseLoftGeo(ashRings, 5, 0x9644e4, 0xdc9e2a, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
      flatFacet: true,
    }),
  );

  const ashMotes: THREE.Object3D[] = [];
  for (let i = 0; i < TN_VOID_ASH_COUNT; i++) {
    const mod = i % 3;
    const mat = mod === 0 ? ctx.shadedMat : mod === 1 ? ctx.primaryMat : ctx.secondaryMat;
    const geo = mod === 0 ? ashShadedGeo : ashEmissiveGeo;
    const mote = tnMakeMesh(`nl_ash_mote_${i}`, geo, mat);
    ctx.moteLayer.add(mote);
    ashMotes.push(mote);
  }
  ctx.partLists['nl_ash_motes'] = ashMotes;
}

function animateNightlordAbyssalToll(
  slot: ResonancePulseSlot,
  ph: ResonancePulsePhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const surge = ph.surge;
  const bellResonance = 0.94 + 0.06 * Math.sin(t * 14.0 + slot.phaseOffset);

  // Strictly clamp HDR <= 1.66 (<= 1.80)
  const primBoost = (0.86 + 0.16 * surge) * bellResonance;
  const secBoost = 0.86 + 0.14 * surge;
  setPulseHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primBoost,
    slot.primaryRgb[1] * primBoost,
    slot.primaryRgb[2] * primBoost,
    1.66,
  );
  setPulseHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secBoost,
    slot.secondaryRgb[1] * secBoost,
    slot.secondaryRgb[2] * secBoost,
    1.66,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.84 + 0.12 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.14 * surge), 0, 0.94);

  // 1. Eclipsed Dusk Runes Ground Seal — keep groundLayer.scale.y === 1.0 ALWAYS!
  const sealScaleXZ =
    ph.stage === 'anticipation'
      ? lerp(1.12, 0.88, smoothstep(0, 1, ph.anticipation))
      : lerp(0.92, 1.14, clamp(ph.detonation * 0.6 + ph.harmonic * 0.4, 0, 1));
  slot.groundLayer.scale.set(sealScaleXZ, 1.0, sealScaleXZ);
  slot.groundLayer.rotation.y = -t * 0.32 - ph.detonation * 0.45 - ph.harmonic * 0.55;

  const violetSeal = slot.parts['nl_ground_violet_seal'];
  if (violetSeal) {
    violetSeal.rotation.y = t * 1.4;
    const vs = 0.92 + 0.16 * ph.focalCharge;
    violetSeal.scale.set(vs, 1.0, vs);
  }

  // 8 Sculpted Eclipsed Dusk-Rune Pillars: pull INWARD (1.95 -> 1.15m) then sweep OUTWARD (1.15 -> 3.45m)
  const duskRunes = slot.partLists['nl_dusk_runes'];
  if (duskRunes) {
    const rFactor = clamp(slot.radiusM / 8.5, 0.55, 1.6);
    let runeR: number;
    if (ph.stage === 'anticipation') {
      runeR = lerp(1.95, 1.15, smoothstep(0, 1, ph.anticipation)) * rFactor;
    } else if (ph.stage === 'detonation') {
      runeR = lerp(1.15, 2.35, easeOutCubic(ph.detonation)) * rFactor;
    } else if (ph.stage === 'harmonic') {
      runeR = lerp(2.35, 3.45, easeOutCubic(ph.harmonic)) * rFactor;
    } else {
      runeR = lerp(3.45, 3.75, smoothstep(0, 1, ph.dissolve)) * rFactor;
    }
    // Divide by sealScaleXZ so world radial sweep matches exact 1.95 -> 1.15 -> 3.45m bounds
    const localRuneR = runeR / Math.max(0.5, sealScaleXZ);
    const runeScaleY = 0.92 + 0.34 * ph.crestFlare;
    const runeScaleXZ = 0.88 + 0.22 * ph.crestFlare;

    for (let k = 0; k < duskRunes.length; k++) {
      const rune = duskRunes[k];
      const a = k * (TAU / TN_DUSK_RUNE_COUNT);
      rune.position.set(Math.cos(a) * localRuneR, 0, Math.sin(a) * localRuneR);
      rune.rotation.y = -a;
      rune.scale.set(runeScaleXZ, runeScaleY, runeScaleXZ);
    }
  }

  // 2. Overhead Gothic Obsidian-and-Gold Phantom Toll-Bell & Swinging Clapper
  const phantomBell = slot.parts['nl_phantom_bell'];
  const bellClapper = slot.parts['nl_bell_clapper'];
  if (phantomBell) {
    let bellY = 2.30;
    let bellSwayZ = 0;
    let bellScale = 1.0;

    if (ph.stage === 'anticipation') {
      const a = smoothstep(0, 1, ph.anticipation);
      bellY = lerp(2.26, 2.36, a);
      bellSwayZ = -0.15 * a;
      bellScale = lerp(0.76, 1.02, easeOutBack(ph.anticipation, 1.2));
    } else if (ph.stage === 'detonation') {
      const d = ph.detonation;
      bellY = 2.36 + 0.10 * Math.sin(d * Math.PI);
      // Damped harmonic cathedral toll sway triggered by clapper strike
      bellSwayZ = 0.22 * Math.exp(-2.2 * d) * Math.sin(d * Math.PI * 3.0 - 0.35);
      // Crisp 1.18x resonance flare overshoot at detonation crest!
      bellScale = clamp(0.96 + 0.20 * ph.crestFlare, 0.94, 1.20);
    } else if (ph.stage === 'harmonic') {
      const h = ph.harmonic;
      bellY = 2.34 + 0.05 * Math.sin(t * 3.2 + slot.phaseOffset);
      bellSwayZ = 0.11 * Math.exp(-1.8 * h) * Math.sin(h * Math.PI * 4.0 + 0.4);
      bellScale = 0.98 + 0.08 * ph.crestFlare + 0.03 * Math.sin(t * 7.5);
    } else {
      const ds = smoothstep(0, 1, ph.dissolve);
      bellY = lerp(2.34, 2.52, ds);
      bellSwayZ = 0.04 * (1 - ds) * Math.sin(t * 5.0);
      bellScale = lerp(1.02, 0.86, ds);
    }

    phantomBell.position.set(0, Math.max(2.26, bellY), 0);
    phantomBell.rotation.set(0.04 * Math.sin(t * 2.4), t * 0.42 + ph.harmonic * 0.5, bellSwayZ);
    phantomBell.scale.set(bellScale, bellScale, bellScale);
  }

  if (bellClapper) {
    let clapperZ = 0;
    if (ph.stage === 'anticipation') {
      // Draw clapper back during anticipation
      clapperZ = -0.84 * smoothstep(0, 1, ph.anticipation);
    } else if (ph.stage === 'detonation') {
      const d = ph.detonation;
      // Explosive strike against the bell rim at d ~ 0.28..0.42 (u = 0.24..0.28), then rebound!
      if (d < 0.34) {
        const strikeT = easeOutCubic(d / 0.34);
        clapperZ = lerp(-0.84, 0.88, strikeT);
      } else {
        const reb = (d - 0.34) / 0.66;
        clapperZ = 0.88 * Math.exp(-2.6 * reb) * Math.cos(reb * Math.PI * 2.5);
      }
    } else if (ph.stage === 'harmonic') {
      const h = ph.harmonic;
      clapperZ = -0.34 * Math.exp(-2.1 * h) * Math.sin(h * Math.PI * 4.0);
    } else {
      clapperZ = 0.06 * (1 - ph.dissolve) * Math.sin(t * 5.0);
    }
    bellClapper.rotation.set(0, 0, clapperZ);
  }

  // 3. 3 Staggered Concentric Harmonic Standing-Wave Rings (nl_wave_1, nl_wave_2, nl_wave_3)
  const wave1 = slot.parts['nl_wave_1'];
  if (wave1) {
    const r1 = tnComputeWaveRadius(slot.radiusM, ph.waveRadiusFrac);
    const s1XZ = r1 / TN_NIGHTLORD_NOMINAL_R;
    // Strictly scale.y >= 0.96 so yBase 0.024 * 0.96 * 0.78 >= 0.0179m >= 0.015m
    const s1Y = 0.96 + 0.44 * ph.crestFlare;
    wave1.visible = true;
    wave1.scale.set(s1XZ, s1Y, s1XZ);
    wave1.rotation.y = t * 0.65 + ph.detonation * 0.6;
  }

  const wave2 = slot.parts['nl_wave_2'];
  if (wave2) {
    const wf2 = clamp(0.15 + (ph.waveRadiusFrac - 0.15) * 0.64, 0.15, 0.82);
    const r2 = tnComputeWaveRadius(slot.radiusM, wf2);
    const s2XZ = r2 / TN_NIGHTLORD_NOMINAL_R;
    const s2Y = 0.96 + 0.32 * ph.crestFlare;
    wave2.visible = ph.u >= 0.16;
    wave2.scale.set(s2XZ, s2Y, s2XZ);
    wave2.rotation.y = -t * 0.82 - ph.harmonic * 0.75;
  }

  const wave3 = slot.parts['nl_wave_3'];
  if (wave3) {
    const wf3 = clamp(0.15 + (ph.waveRadiusFrac - 0.15) * 0.36, 0.15, 0.62);
    const r3 = tnComputeWaveRadius(slot.radiusM, wf3);
    const s3XZ = r3 / TN_NIGHTLORD_NOMINAL_R;
    const s3Y = 0.96 + 0.24 * ph.crestFlare;
    wave3.visible = ph.u >= 0.24;
    wave3.scale.set(s3XZ, s3Y, s3XZ);
    wave3.rotation.y = t * 1.05 + ph.harmonic * 0.9;
  }

  // 4. 12 Drifting Void Ash Motes ascending gently around the toll-bell & standing waves (y >= 0.34m)
  const ashMotes = slot.partLists['nl_ash_motes'];
  if (ashMotes) {
    const rOuter = lerp(1.35, slot.radiusM * 0.86, ph.moteFrac);
    for (let i = 0; i < ashMotes.length; i++) {
      const mote = ashMotes[i];
      const tier = i % 3;
      const a =
        i * (TAU / TN_VOID_ASH_COUNT) +
        t * (0.65 + tier * 0.22) * (tier === 1 ? -1 : 1);
      // Inner tier orbits around the phantom toll-bell; outer tiers drift above the standing waves
      const r = tier === 0 ? lerp(1.10, 1.95, ph.moteFrac) : rOuter * (0.58 + tier * 0.20);
      const baseH = tier === 0 ? 1.85 : 0.62 + tier * 0.42;
      const y =
        baseH +
        0.92 * ph.moteFrac +
        0.18 * Math.sin(t * 2.8 + i * 1.3 + slot.phaseOffset);
      mote.position.set(Math.cos(a) * r, Math.max(0.48, y), Math.sin(a) * r);
      mote.rotation.set(t * 1.1 + i, a, t * 0.85 + i * 0.7);
      const ms = (0.76 + 0.34 * ph.crestFlare) * (0.86 + 0.18 * Math.sin(t * 4.5 + i));
      mote.scale.set(ms, ms, ms);
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildPulseSlotInternal(kind: ResonancePulseKind, slotIndex: number): ResonancePulseSlot {
  const spec = PULSE_SPEC_BY_KIND.get(kind) ?? RESONANCE_PULSE_SPECS[0];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    ownedGeos.push(geo);
    return geo;
  };

  const shadedMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.98,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });

  const primaryMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]),
    transparent: true,
    opacity: 0.94,
    blending: THREE.NormalBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  const secondaryMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]),
    transparent: true,
    opacity: 0.90,
    blending: THREE.NormalBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  const darkCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
    transparent: true,
    opacity: 0.96,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });

  const auraMat = createPulseAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `resonance_pulse_${kind}_${slotIndex}`;
  root.visible = false;

  const pulsePivot = new THREE.Group();
  pulsePivot.name = `resonance_pulse_pivot_${kind}_${slotIndex}`;
  pulsePivot.rotation.order = 'YXZ';
  root.add(pulsePivot);

  const groundLayer = new THREE.Group();
  groundLayer.name = `resonance_pulse_ground_${kind}_${slotIndex}`;
  pulsePivot.add(groundLayer);

  const waveLayer = new THREE.Group();
  waveLayer.name = `resonance_pulse_wave_${kind}_${slotIndex}`;
  pulsePivot.add(waveLayer);

  const crestLayer = new THREE.Group();
  crestLayer.name = `resonance_pulse_crest_${kind}_${slotIndex}`;
  pulsePivot.add(crestLayer);

  const moteLayer = new THREE.Group();
  moteLayer.name = `resonance_pulse_motes_${kind}_${slotIndex}`;
  pulsePivot.add(moteLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: ResonancePulseBuildCtx = {
    kind,
    spec,
    groundLayer,
    waveLayer,
    crestLayer,
    moteLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_flare_ripple') {
    buildSolarFlareRippleSlot(ctx);
  } else if (kind === 'glacial_frost_nova') {
    buildGlacialFrostNovaSlot(ctx);
  } else if (kind === 'tempest_sonic_boom') {
    buildTempestSonicBoomSlot(ctx);
  } else {
    buildNightlordAbyssalTollSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    pulsePivot,
    groundLayer,
    waveLayer,
    crestLayer,
    moteLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    ownedGeos,
    ownedMats,
    primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
    secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
    active: false,
    id: 0,
    age: 0,
    duration: spec.defaultDuration,
    radiusM: spec.radiusM,
    scaleFactor: spec.defaultScale,
    yaw: 0,
    stage: 'anticipation',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.73,
  };
}

function animatePulseSlot(slot: ResonancePulseSlot, ph: ResonancePulsePhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.86, 0, 0.90);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  // Keep vertical scale >= 0.78 so grounded floor rings/petals (y >= 0.022) NEVER dip below minY = 0.015m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.pulsePivot.scale.set(s, Math.max(0.78, s), s);
  slot.pulsePivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_flare_ripple') {
    animateSolarFlareRipple(slot, ph, t);
  } else if (slot.kind === 'glacial_frost_nova') {
    animateGlacialFrostNova(slot, ph, t);
  } else if (slot.kind === 'tempest_sonic_boom') {
    animateTempestSonicBoom(slot, ph, t);
  } else {
    animateNightlordAbyssalToll(slot, ph, t);
  }
}

function applyPulseColorTint(slot: ResonancePulseSlot, colorHex?: number): void {
  if (typeof colorHex === 'number' && Number.isFinite(colorHex)) {
    const [lr, lg, lb] = srgbHexToLinear(colorHex);
    const maxC = Math.max(lr, lg, lb, 1e-4);
    const normScale = 1.54 / maxC;
    slot.primaryRgb[0] = clamp(lr * normScale, 0.08, 1.64);
    slot.primaryRgb[1] = clamp(lg * normScale, 0.08, 1.64);
    slot.primaryRgb[2] = clamp(lb * normScale, 0.08, 1.64);
  } else {
    slot.primaryRgb[0] = slot.spec.primaryHdr[0];
    slot.primaryRgb[1] = slot.spec.primaryHdr[1];
    slot.primaryRgb[2] = slot.spec.primaryHdr[2];
  }
  slot.auraMat.uniforms.uPrimaryColor.value.setRGB(
    slot.primaryRgb[0],
    slot.primaryRgb[1],
    slot.primaryRgb[2],
  );
  slot.secondaryRgb[0] = slot.spec.secondaryHdr[0];
  slot.secondaryRgb[1] = slot.spec.secondaryHdr[1];
  slot.secondaryRgb[2] = slot.spec.secondaryHdr[2];
}

/**
 * Builds a standalone sculpted 3D resonance pulse-wave model posed at detonation crest apex
 * (`progress = 0.34` by default) for codex previews, studio inspection, or direct scene mounting.
 */
export function createResonancePulseModel(
  kind: ResonancePulseKind,
  options?: ResonancePulseModelOpts,
): ResonancePulseModel {
  const safeKind: ResonancePulseKind = PULSE_SPEC_BY_KIND.has(kind) ? kind : 'solar_flare_ripple';
  const slot = buildPulseSlotInternal(safeKind, 0);
  const rawU = options?.progress !== undefined ? options.progress : options?.uNorm;
  const u = clamp(safeNum(rawU, 0.34), 0, 0.999);
  const t = safeNum(options?.time, 1.25);

  slot.scaleFactor = clamp(safeNum(options?.scale, slot.spec.defaultScale), 0.45, 3.0);
  slot.radiusM = clamp(safeNum(options?.radiusM, slot.spec.radiusM), 2.0, 20.0);
  slot.yaw = safeNum(options?.yaw, 0);
  applyPulseColorTint(slot, options?.colorHex);

  slot.root.visible = true;
  slot.active = true;
  const ph = evalResonancePulsePhase(u, t, 0);
  animatePulseSlot(slot, ph, t);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    pulsePivot: slot.pulsePivot,
    groundLayer: slot.groundLayer,
    waveLayer: slot.waveLayer,
    crestLayer: slot.crestLayer,
    moteLayer: slot.moteLayer,
    shadedMat: slot.shadedMat,
    primaryMat: slot.primaryMat,
    secondaryMat: slot.secondaryMat,
    darkCoreMat: slot.darkCoreMat,
    auraMat: slot.auraMat,
    parts: slot.parts,
    partLists: slot.partLists,
    ownedGeos: slot.ownedGeos,
    ownedMats: slot.ownedMats,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (let i = 0; i < slot.ownedGeos.length; i++) {
        slot.ownedGeos[i].dispose();
      }
      for (let i = 0; i < slot.ownedMats.length; i++) {
        slot.ownedMats[i].dispose();
      }
    },
  };
}

function extractPulseVec3(v: ResonancePulseVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (0.00 deg drift!). */
function extractPulseAimYaw(forwardOrYaw: ResonancePulseAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractPulseVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Resonance Pulse-Wave Combat Arts VFX.
 */
export class ResonancePulseVfxView {
  public readonly group: THREE.Group;
  private readonly slots: ResonancePulseSlot[] = [];
  private readonly poolsByKind: Record<ResonancePulseKind, ResonancePulseSlot[]>;
  private readonly instanceCache: ResonancePulseInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'resonance_pulse_vfx_root';

    this.poolsByKind = {
      solar_flare_ripple: [],
      glacial_frost_nova: [],
      tempest_sonic_boom: [],
      nightlord_abyssal_toll: [],
    };

    for (let k = 0; k < RESONANCE_PULSE_KINDS.length; k++) {
      const kind = RESONANCE_PULSE_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < RESONANCE_PULSE_POOL_PER_KIND; i++) {
        const slot = buildPulseSlotInternal(kind, i);
        this.slots.push(slot);
        bucket.push(slot);
        this.group.add(slot.root);
      }
    }

    if (parent) {
      parent.add(this.group);
    }
  }

  /**
   * Spawns (or recycles the oldest slot for) a resonance pulse-wave centered at `originGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: ResonancePulseKind,
    originGroundPos: ResonancePulseVec3Like,
    forwardOrYaw?: ResonancePulseAimInput,
    opts?: ResonancePulseSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: ResonancePulseKind = PULSE_SPEC_BY_KIND.has(kind) ? kind : 'solar_flare_ripple';
    const bucket = this.poolsByKind[safeKind];

    let chosen = bucket[0];
    let foundInactive = false;
    for (let i = 0; i < bucket.length; i++) {
      if (!bucket[i].active) {
        chosen = bucket[i];
        foundInactive = true;
        break;
      }
    }
    if (!foundInactive) {
      for (let i = 1; i < bucket.length; i++) {
        if (bucket[i].spawnSeq < chosen.spawnSeq) {
          chosen = bucket[i];
        }
      }
    }

    const [ox, oy, oz] = extractPulseVec3(originGroundPos);
    const yaw = extractPulseAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const radiusM = clamp(safeNum(opts?.radiusM, chosen.spec.radiusM), 2.0, 20.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    applyPulseColorTint(chosen, opts?.colorHex);

    chosen.active = true;
    chosen.id = this.nextId++;
    chosen.spawnSeq = ++this.spawnCounter;
    chosen.duration = duration;
    chosen.age = initProg * duration;
    chosen.radiusM = radiusM;
    chosen.scaleFactor = scaleFactor;
    chosen.yaw = yaw;
    chosen.root.position.set(ox, Math.max(0, oy), oz);
    chosen.root.visible = true;

    const ph = evalResonancePulsePhase(initProg, this.simTime, chosen.phaseOffset);
    animatePulseSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active resonance pulse waves with zero per-frame heap allocations. */
  public update(dt: number, time?: number): void {
    if (this.disposed) return;
    const safeDt = clamp(safeNum(dt, 0), 0, 0.25);
    if (typeof time === 'number' && Number.isFinite(time)) {
      this.simTime = time;
    } else {
      this.simTime += safeDt;
    }

    const t = this.simTime;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      slot.age += safeDt;
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.progress = 1;
        slot.stage = 'dissolve';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalResonancePulsePhase(u, t, slot.phaseOffset);
      animatePulseSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly ResonancePulseInstance[] {
    this.instanceCache.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      this.instanceCache.push({
        id: s.id,
        kind: s.kind,
        stage: s.stage,
        progress: s.progress,
        radiusM: s.radiusM,
        yaw: s.yaw,
        active: true,
      });
    }
    return this.instanceCache;
  }

  public clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.age = 0;
      s.progress = 0;
      s.stage = 'anticipation';
      s.root.visible = false;
    }
    this.instanceCache.length = 0;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      for (let g = 0; g < slot.ownedGeos.length; g++) {
        slot.ownedGeos[g].dispose();
      }
      for (let m = 0; m < slot.ownedMats.length; m++) {
        slot.ownedMats[m].dispose();
      }
    }
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
