/**
 * Sculpted 3D Phantom Judgement-Slash & Afterimage Iaido Arts VFX (Milestone B38).
 *
 * Pairs 1:1 with the C38 Vesper Codex (`PHANTOM_SLASH_IDS` & `radiusM`):
 *   1. `solar_radiant_draw`     (radiusM: 7.0) — Sweeping sculpted gilded-obsidian crescent iaido draw-arc with dark-steel blade core & HDR amber-gold beveled edge, twin staggered golden afterimage slash planes, sunburst cross-flash flare & ground-skimming ember scorch-arc
 *   2. `glacial_mirror_sever`   (radiusM: 6.5) — Intersecting twin faceted sapphire-crystal mirror-cut X-slashes, floating fractured ice-mirror shards tumbling outward, dark-slate crystalline blade core with luminous cryo bevels & hexagonal frost-snap shock ring
 *   3. `tempest_gale_judgement` (radiusM: 8.0) — Dramatic 3-plane spherical Judgement-Cut cage of sweeping dragon-bronze & cobalt-gold curved wind-blade ribbons crossing a central focus point, organic curved multi-octave lightning arcs between slash chords (ZERO sawtooth zigzags!) & swirling gale slipstream ring
 *   4. `nightlord_void_sever`   (radiusM: 8.5) — Nightreign/Vergil-inspired obsidian dimensional severing cage: 3 intersecting dark-obsidian space-rending crescent blades with deep-amethyst/gold HDR grazing rims, fractured Dark-Sun eclipse slash core tearing open mid-air & drifting obsidian crystal splinters
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (100% THREE.NormalBlending on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= PHANTOM_SLASH_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.630 (<= 0.642 rotating, <= 0.65 world-space top-cap)
 *   - Smooth grazing-Fresnel organic aura shaders ONLY (low center alpha ~0.11..0.17, unidirectional FBM flow; ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots, ZERO sawtooth zigzags)
 *   - Exact YXZ aim Euler order (0.00 deg drift), strict ground clearance (minY >= 0.01 across u in [0, 1] & extreme scales/radii/rolls)
 *   - Zero-allocation 12-slot pool (3 x 4), 4-stage iaido choreography (anticipation -> snap_cut -> afterimage_hold -> shatter_dissolve), full NaN/Infinity sanitization & 0 unnamed nodes
 */

import * as THREE from 'three';

export const PHANTOM_SLASH_KINDS = [
  'solar_radiant_draw',
  'glacial_mirror_sever',
  'tempest_gale_judgement',
  'nightlord_void_sever',
] as const;

export type PhantomSlashKind = (typeof PHANTOM_SLASH_KINDS)[number];
export type PhantomSlashStage = 'anticipation' | 'snap_cut' | 'afterimage_hold' | 'shatter_dissolve';

export const PHANTOM_SLASH_MAX_HDR = 1.80;
export const PHANTOM_SLASH_POOL_PER_KIND = 3;
export const PHANTOM_SLASH_POOL_SIZE = PHANTOM_SLASH_KINDS.length * PHANTOM_SLASH_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface PhantomSlashSpec {
  readonly key: PhantomSlashKind;
  readonly id: PhantomSlashKind;
  readonly label: string;
  readonly elementLabel: string;
  readonly subtitle: string;
  readonly radiusM: number;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly defaultRoll: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.66 so HalfFloat + 5-mip Bloom + ACES preserves deep chroma with 0.000% whiteout)
export const PHANTOM_SLASH_SPECS: readonly PhantomSlashSpec[] = [
  {
    key: 'solar_radiant_draw',
    id: 'solar_radiant_draw',
    label: 'Solar Radiant Draw',
    elementLabel: 'Solar Cut',
    subtitle: 'Dawn Iaido Cleave · Flash Draw & Sear Stagger',
    radiusM: 7.0,
    defaultDuration: 2.75,
    defaultScale: 1.0,
    defaultRoll: 0.16,
    patternKind: 0.0,
    primaryHdr: [1.58, 1.00, 0.16],
    secondaryHdr: [1.50, 0.46, 0.10],
    auraCoreRgb: [0.10, 0.036, 0.008],
    darkCoreRgb: [0.036, 0.020, 0.012],
  },
  {
    key: 'glacial_mirror_sever',
    id: 'glacial_mirror_sever',
    label: 'Glacial Mirror Sever',
    elementLabel: 'Frost Cut',
    subtitle: 'Frost Mirror Cut · Ice Cross-Cut & Rime Snap',
    radiusM: 6.5,
    defaultDuration: 2.85,
    defaultScale: 1.0,
    defaultRoll: 0.0,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.18, 1.62],
    secondaryHdr: [0.42, 1.38, 1.54],
    auraCoreRgb: [0.016, 0.054, 0.148],
    darkCoreRgb: [0.018, 0.032, 0.072],
  },
  {
    key: 'tempest_gale_judgement',
    id: 'tempest_gale_judgement',
    label: 'Tempest Gale Judgement',
    elementLabel: 'Storm Cut',
    subtitle: 'Gale Judgment Cut · Triple Arc Slash & Haste',
    radiusM: 8.0,
    defaultDuration: 2.70,
    defaultScale: 1.0,
    defaultRoll: 0.0,
    patternKind: 2.0,
    primaryHdr: [0.18, 1.18, 1.64],
    secondaryHdr: [1.46, 1.02, 0.18],
    auraCoreRgb: [0.018, 0.038, 0.138],
    darkCoreRgb: [0.018, 0.028, 0.076],
  },
  {
    key: 'nightlord_void_sever',
    id: 'nightlord_void_sever',
    label: 'Nightlord Void Sever',
    elementLabel: 'Void Cut',
    subtitle: 'Eclipse Void Cut · Phantom Rend & Poise Break',
    radiusM: 8.5,
    defaultDuration: 3.05,
    defaultScale: 1.0,
    defaultRoll: 0.32,
    patternKind: 3.0,
    primaryHdr: [1.02, 0.28, 1.56], // Deep Nightreign amethyst-violet dimensional sever rim
    secondaryHdr: [1.48, 0.96, 0.20], // Antique eclipse-gold sever edge
    auraCoreRgb: [0.026, 0.008, 0.048],
    darkCoreRgb: [0.012, 0.007, 0.022],
  },
];

const SLASH_SPEC_BY_KIND = new Map<PhantomSlashKind, PhantomSlashSpec>(
  PHANTOM_SLASH_SPECS.map((s) => [s.key, s]),
);

export type PhantomSlashVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type PhantomSlashAimInput = number | PhantomSlashVec3Like;

export interface PhantomSlashSpawnOpts {
  readonly scale?: number;
  readonly radiusM?: number;
  readonly duration?: number;
  readonly roll?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface PhantomSlashModelOpts {
  readonly progress?: number;
  readonly uNorm?: number;
  readonly scale?: number;
  readonly radiusM?: number;
  readonly roll?: number;
  readonly time?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

export interface PhantomSlashInstance {
  readonly id: number;
  readonly kind: PhantomSlashKind;
  readonly stage: PhantomSlashStage;
  readonly progress: number;
  readonly radiusM: number;
  readonly yaw: number;
  readonly roll: number;
  readonly active: boolean;
}

export interface PhantomSlashModel {
  readonly kind: PhantomSlashKind;
  readonly spec: PhantomSlashSpec;
  readonly root: THREE.Group;
  readonly slashPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly bladeLayer: THREE.Group;
  readonly afterimageLayer: THREE.Group;
  readonly shardLayer: THREE.Group;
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

/** Sets an HDR color while strictly clamping every channel to <= PHANTOM_SLASH_MAX_HDR (1.80). */
function setSlashHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.66,
): void {
  const cap = Math.min(safeNum(maxCap, 1.66), PHANTOM_SLASH_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface SlashBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const SLASH_KEY_DIR = new THREE.Vector3(0.44, 0.78, 0.44).normalize();
const SLASH_FILL_DIR = new THREE.Vector3(-0.56, 0.30, -0.77).normalize();
const SLASH_VIEW_DIR = new THREE.Vector3(0.30, 0.48, 0.82).normalize();
const SLASH_HALF_VEC = new THREE.Vector3().addVectors(SLASH_KEY_DIR, SLASH_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.630 on EVERY vertex (strictly <= 0.642
 * on rotating parts and <= 0.65 world-space top-cap luminance under any rotation or tilt).
 */
function bakeSlashSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: SlashBakeOpts,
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
  const metallicSpec = opts.metallicSpec ?? 0.44;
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

    const keyDot = Math.max(0, nx * SLASH_KEY_DIR.x + ny * SLASH_KEY_DIR.y + nz * SLASH_KEY_DIR.z);
    const fillDot = Math.max(0, nx * SLASH_FILL_DIR.x + ny * SLASH_FILL_DIR.y + nz * SLASH_FILL_DIR.z);
    const hemi = 0.28 + 0.28 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * SLASH_VIEW_DIR.x + ny * SLASH_VIEW_DIR.y + nz * SLASH_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.86;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * SLASH_HALF_VEC.x + ny * SLASH_HALF_VEC.y + nz * SLASH_HALF_VEC.z);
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

/**
 * Builds a razor-sharp beveled 3D curved iaido crescent slash blade centered at `(0, 0, 0)`
 * in the XZ plane, tapering smoothly to needle-sharp points at both arc ends!
 * Cross-section has 4 sculpted vertices (inner back ridge, upper spine bevel, outer razor cutting edge,
 * lower spine bevel) so crescent draw-arcs and 3-plane spherical Judgement-Cut blades read as crisp
 * metallic/crystalline weapons from every camera angle!
 */
function buildSlashCrescentGeo(
  radius: number,
  arcSpan: number,
  maxRadialWidth: number,
  maxThickness: number,
  segments = 28,
  opts?: {
    readonly startAngle?: number;
    readonly archY?: number;
    readonly taperExp?: number;
    readonly edgeBias?: number; // 0.5 = symmetric diamond, 0.72 = razor outer cutting edge
    readonly shade?: SlashBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(8, Math.floor(segments));
  const startA = opts?.startAngle ?? -arcSpan * 0.5;
  const archY = opts?.archY ?? 0;
  const taperExp = opts?.taperExp ?? 0.82;
  const edgeBias = clamp(opts?.edgeBias ?? 0.68, 0.25, 0.85);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = startA + f * arcSpan;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const env = Math.max(0.012, Math.pow(Math.sin(f * Math.PI), taperExp));
    const w = maxRadialWidth * env;
    const th = maxThickness * (0.18 + 0.82 * env);
    const yOff = archY * Math.sin(f * Math.PI);

    const rInner = Math.max(0.04, radius - w * (1 - edgeBias));
    const rSpine = Math.max(rInner + 0.008, radius + w * (edgeBias - 0.36));
    const rOuter = radius + w * edgeBias;

    // 4-vertex beveled blade cross-section around the crescent arc
    positions.push(ca * rInner, yOff, sa * rInner);
    uvs.push(0.0, f);
    positions.push(ca * rSpine, yOff + th, sa * rSpine);
    uvs.push(0.32, f);
    positions.push(ca * rOuter, yOff, sa * rOuter);
    uvs.push(0.66, f);
    positions.push(ca * rSpine, yOff - th, sa * rSpine);
    uvs.push(1.0, f);
  }

  for (let i = 0; i < segs; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kN = (k + 1) % 4;
      indices.push(a0 + k, b0 + k, a0 + kN, a0 + kN, b0 + k, b0 + kN);
    }
  }

  // Cap both needle tips cleanly
  const startC = positions.length / 3;
  const aStart = startA;
  positions.push(Math.cos(aStart) * radius, 0, Math.sin(aStart) * radius);
  uvs.push(0.5, 0);
  for (let k = 0; k < 4; k++) {
    indices.push(startC, (k + 1) % 4, k);
  }

  const endC = positions.length / 3;
  const aEnd = startA + arcSpan;
  positions.push(Math.cos(aEnd) * radius, 0, Math.sin(aEnd) * radius);
  uvs.push(0.5, 1);
  const last = segs * 4;
  for (let k = 0; k < 4; k++) {
    indices.push(endC, last + k, last + ((k + 1) % 4));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakeSlashSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

export interface SlashLoftRing {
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
 * Builds a sculpted multi-ring faceted lofted mesh (fractured Dark-Sun eclipse slash core,
 * floating mirror-ice crystal shards, obsidian crystal splinters, focus nodes, flash needles).
 */
function buildSlashLoftGeo(
  rings: readonly SlashLoftRing[],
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
    bakeSlashSculptedGeo(geo, {
      baseHex,
      rimHex,
      aoStrength: opts?.aoStrength ?? 0.28,
      metallicSpec: opts?.metallicSpec ?? 0.44,
    });
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sleek beveled floor scorch-arc / hexagonal frost-snap ring / gale slipstream ring /
 * eclipse ground ring (`y >= yBase`), or an XY-plane halo when `xyPlane` is true.
 */
function buildSlashRingGeo(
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
    readonly shade?: SlashBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const xyPlane = opts?.xyPlane ?? false;
  const y0 = xyPlane ? -height * 0.5 : (opts?.yBase ?? 0.022);
  const h = Math.max(0.002, height);
  const crestLift = opts?.crestLift ?? 0;
  const yInnerTop = y0 + h;
  const yOuterCrest = y0 + h + crestLift;
  const yMid = y0 + (h + crestLift) * 0.56;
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
    bakeSlashSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered razor slash / mirror-cut cross-blade /
 * sunburst cross-flash spike along +X (or symmetrically centered `-len/2..+len/2` so
 * rotations pivot cleanly around `(0, 0, 0)`!).
 */
function buildSlashFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 10,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: SlashBakeOpts;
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
      wEnv = Math.max(0.014, Math.pow(Math.sin(f * Math.PI), 0.86));
    } else if (f < 0.14) {
      wEnv = lerp(0.26, 1.0, f / 0.14);
    } else if (f < taperStart) {
      wEnv = 1.0;
    } else {
      const tf = (f - taperStart) / Math.max(1e-4, 1 - taperStart);
      wEnv = Math.max(0.014, Math.pow(1 - tf, 1.32));
    }

    const hw = halfWidth * wEnv;
    const ht = thickness * (0.22 + 0.78 * wEnv);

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
    bakeSlashSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted 3D tube/ribbon along arbitrary control points with per-point radii.
 * Ideal for organic multi-octave curved lightning arcs leaping between Judgement-Cut slash chords
 * (ZERO uniform sawtooth zigzags!) and sweeping spatial slash wake ribbons.
 */
function buildSlashTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: SlashBakeOpts;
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
    bakeSlashSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Smooth Grazing Fresnel-Rim & Unidirectional FBM Iaido Slash Shader
// ============================================================================

const SLASH_AURA_VERT = /* glsl */ `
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
 * Smooth grazing Fresnel-rim & unidirectional FBM phantom slash aura shader.
 * - Low center alpha (~0.11..0.17 facing camera) so dark-steel / slate / obsidian blade cores
 *   and Judgement-Cut silhouettes pop with razor clarity!
 * - Unidirectional longitudinal FBM streak flow along vUv.y (ZERO fishnets, ZERO crossing-sine polka-dots!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.68)) <= 1.80 HDR.
 */
const SLASH_AURA_FRAG = /* glsl */ `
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
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.60);

    float uAng = vUv.x * 6.2831853;
    vec2 seamUv = vec2(cos(uAng), sin(uAng));
    float v = clamp(vUv.y, 0.0, 1.0);
    float speed = uPatternKind < 1.5 ? 2.4 : 3.2;
    float flowV = v * 4.0 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.75 + seamUv.y * 0.85, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.05 - seamUv.x * 0.80, flowV * 1.38 + nA * 0.82));
    float stream = smoothstep(0.35, 0.85, nB);

    float endFade = smoothstep(0.0, 0.09, v) * (1.0 - smoothstep(0.86, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.66 + (1.0 - v) * 0.34, 0.0, 1.0));
    float boost = 0.85 + 0.15 * uSurge;
    float rimIntensity = clamp(fresnel * 1.06 + stream * 0.40 * (0.35 + 0.65 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.68));

    float centerAlpha = 0.11 + 0.06 * stream;
    float edgeAlpha = 0.80 + 0.11 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, 0.90);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSlashAuraMaterial(spec: PhantomSlashSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SLASH_AURA_VERT,
    fragmentShader: SLASH_AURA_FRAG,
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
// 3. 4-Stage Iaido Judgement-Slash Choreography & Pool Slot Contract
// ============================================================================

export interface PhantomSlashPhaseState {
  readonly u: number;
  readonly stage: PhantomSlashStage;
  readonly anticipation: number;    // 0..1 during sheath-coil tension (0.00..0.16)
  readonly snapCut: number;         // 0..1 during explosive snap-cut (0.16..0.38)
  readonly afterimageHold: number;  // 0..1 during suspended afterimage hold (0.38..0.72)
  readonly shatterDissolve: number; // 0..1 during shattering outward dissolve (0.72..1.00)
  readonly cutSweep: number;        // 0 poised -> 1.22x explosive overshoot on snap_cut -> 1.0 suspended
  readonly afterimageFrac: number;  // Staggered afterimage & Judgement-Cut cage deployment (0..1)
  readonly flashPeak: number;       // Sunburst / rime / storm / eclipse draw flash (peaks at 0.16..0.34)
  readonly groundArcScale: number;  // Ground scorch-arc / hex frost-snap / slipstream expansion
  readonly shatterFrac: number;     // Floating mirror / obsidian shard burst progression (0..1)
  readonly surge: number;           // 0..1 energetic glow boost
  readonly visibility: number;      // Overall opacity envelope
}

const SLASH_PHASE_SCRATCH: {
  u: number;
  stage: PhantomSlashStage;
  anticipation: number;
  snapCut: number;
  afterimageHold: number;
  shatterDissolve: number;
  cutSweep: number;
  afterimageFrac: number;
  flashPeak: number;
  groundArcScale: number;
  shatterFrac: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'anticipation',
  anticipation: 0,
  snapCut: 0,
  afterimageHold: 0,
  shatterDissolve: 0,
  cutSweep: 0,
  afterimageFrac: 0,
  flashPeak: 0,
  groundArcScale: 0.25,
  shatterFrac: 0,
  surge: 0.5,
  visibility: 1,
};

function evalPhantomSlashPhase(uRaw: number, t: number, phaseOffset: number): PhantomSlashPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const shimmer = 0.5 + 0.5 * Math.sin(t * 6.2 + phaseOffset);

  if (u < 0.16) {
    const a = u / 0.16;
    const coil = smoothstep(0, 1, a);
    SLASH_PHASE_SCRATCH.u = u;
    SLASH_PHASE_SCRATCH.stage = 'anticipation';
    SLASH_PHASE_SCRATCH.anticipation = a;
    SLASH_PHASE_SCRATCH.snapCut = 0;
    SLASH_PHASE_SCRATCH.afterimageHold = 0;
    SLASH_PHASE_SCRATCH.shatterDissolve = 0;
    SLASH_PHASE_SCRATCH.cutSweep = lerp(0.08, 0.24, coil);
    SLASH_PHASE_SCRATCH.afterimageFrac = 0.12 * coil;
    SLASH_PHASE_SCRATCH.flashPeak = 0.18 * coil;
    SLASH_PHASE_SCRATCH.groundArcScale = lerp(0.28, 0.44, coil);
    SLASH_PHASE_SCRATCH.shatterFrac = 0.04 * a;
    SLASH_PHASE_SCRATCH.surge = 0.45 + 0.42 * a;
    SLASH_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.24, a);
  } else if (u < 0.38) {
    const s = (u - 0.16) / 0.22;
    const snap = easeOutBack(s, 2.45);
    const trail = easeOutCubic(clamp((s - 0.08) / 0.92, 0, 1));
    SLASH_PHASE_SCRATCH.u = u;
    SLASH_PHASE_SCRATCH.stage = 'snap_cut';
    SLASH_PHASE_SCRATCH.anticipation = 1;
    SLASH_PHASE_SCRATCH.snapCut = s;
    SLASH_PHASE_SCRATCH.afterimageHold = 0;
    SLASH_PHASE_SCRATCH.shatterDissolve = 0;
    // Explosive 1.22x iaido snap-cut overshoot!
    SLASH_PHASE_SCRATCH.cutSweep = clamp(lerp(0.24, 1.0, snap), 0.20, 1.22);
    SLASH_PHASE_SCRATCH.afterimageFrac = lerp(0.14, 1.0, trail);
    SLASH_PHASE_SCRATCH.flashPeak = Math.sin(clamp(s / 0.78, 0, 1) * Math.PI);
    SLASH_PHASE_SCRATCH.groundArcScale = lerp(0.44, 1.06, easeOutBack(s, 1.65));
    SLASH_PHASE_SCRATCH.shatterFrac = lerp(0.04, 0.46, trail);
    SLASH_PHASE_SCRATCH.surge = 1.0 - 0.08 * s;
    SLASH_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.72) {
    const h = (u - 0.38) / 0.34;
    const settle = smoothstep(0, 0.20, h);
    SLASH_PHASE_SCRATCH.u = u;
    SLASH_PHASE_SCRATCH.stage = 'afterimage_hold';
    SLASH_PHASE_SCRATCH.anticipation = 1;
    SLASH_PHASE_SCRATCH.snapCut = 1;
    SLASH_PHASE_SCRATCH.afterimageHold = h;
    SLASH_PHASE_SCRATCH.shatterDissolve = 0;
    SLASH_PHASE_SCRATCH.cutSweep = lerp(1.06, 1.0, settle) + 0.025 * Math.sin(t * 7.4 + phaseOffset);
    SLASH_PHASE_SCRATCH.afterimageFrac = 1.0;
    SLASH_PHASE_SCRATCH.flashPeak = 0.22 * (1 - settle) + 0.08 * shimmer;
    SLASH_PHASE_SCRATCH.groundArcScale = lerp(1.04, 1.12, h);
    SLASH_PHASE_SCRATCH.shatterFrac = lerp(0.46, 0.78, h);
    SLASH_PHASE_SCRATCH.surge = 0.70 + 0.24 * shimmer;
    SLASH_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const d = (u - 0.72) / 0.28;
    const ease = smoothstep(0, 1, d);
    const vis = 1 - easeOutCubic(d);
    SLASH_PHASE_SCRATCH.u = u;
    SLASH_PHASE_SCRATCH.stage = 'shatter_dissolve';
    SLASH_PHASE_SCRATCH.anticipation = 1;
    SLASH_PHASE_SCRATCH.snapCut = 1;
    SLASH_PHASE_SCRATCH.afterimageHold = 1;
    SLASH_PHASE_SCRATCH.shatterDissolve = d;
    SLASH_PHASE_SCRATCH.cutSweep = lerp(1.0, 1.16, easeOutCubic(d));
    SLASH_PHASE_SCRATCH.afterimageFrac = lerp(1.0, 0.45, ease);
    SLASH_PHASE_SCRATCH.flashPeak = 0;
    SLASH_PHASE_SCRATCH.groundArcScale = lerp(1.12, 1.24, easeOutCubic(d));
    SLASH_PHASE_SCRATCH.shatterFrac = lerp(0.78, 1.0, easeOutCubic(d));
    SLASH_PHASE_SCRATCH.surge = lerp(0.72, 0.08, ease);
    SLASH_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return SLASH_PHASE_SCRATCH;
}

interface PhantomSlashBuildCtx {
  readonly kind: PhantomSlashKind;
  readonly spec: PhantomSlashSpec;
  readonly groundLayer: THREE.Group;
  readonly bladeLayer: THREE.Group;
  readonly afterimageLayer: THREE.Group;
  readonly shardLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface PhantomSlashSlot {
  readonly kind: PhantomSlashKind;
  readonly spec: PhantomSlashSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly slashPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly bladeLayer: THREE.Group;
  readonly afterimageLayer: THREE.Group;
  readonly shardLayer: THREE.Group;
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
  roll: number;
  stage: PhantomSlashStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Archetype 1 (Solar Radiant Draw) & Archetype 2 (Glacial Mirror Sever)
// Splice fragment for src/render/phantomSlashVfx.ts (Section 4)
// ============================================================================

interface SgShardSpec {
  readonly angle: number;
  readonly baseR: number;
  readonly burstR: number;
  readonly baseY: number;
  readonly liftY: number;
  readonly tangentDrift: number;
  readonly scale: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly phase: number;
}

const SG_SOLAR_BASE_PITCH = 0.14;
const SG_SOLAR_AFTERIMAGE_PITCH = 0.24;
const SG_GLACIAL_CROSS_TILT = 0.6632251; // 38 deg

const SG_SOLAR_SHARD_SPECS: readonly SgShardSpec[] = [
  { angle: -1.78, baseR: 2.18, burstR: 3.15, baseY: 1.32, liftY: 0.42, tangentDrift: 0.85, scale: 0.96, spinX: 4.2, spinY: 6.1, spinZ: 3.4, phase: 0.2 },
  { angle: -1.36, baseR: 2.34, burstR: 3.42, baseY: 1.56, liftY: 0.54, tangentDrift: 1.05, scale: 1.08, spinX: -5.1, spinY: 4.8, spinZ: 4.2, phase: 0.9 },
  { angle: -0.94, baseR: 2.48, burstR: 3.68, baseY: 1.72, liftY: 0.62, tangentDrift: 1.18, scale: 0.88, spinX: 3.7, spinY: -5.6, spinZ: 5.0, phase: 1.5 },
  { angle: -0.52, baseR: 2.26, burstR: 3.30, baseY: 1.40, liftY: 0.36, tangentDrift: 0.92, scale: 1.12, spinX: -4.4, spinY: 6.4, spinZ: -3.8, phase: 2.1 },
  { angle: -0.10, baseR: 2.54, burstR: 3.78, baseY: 1.84, liftY: 0.70, tangentDrift: 1.24, scale: 0.94, spinX: 5.8, spinY: 4.2, spinZ: 4.6, phase: 2.8 },
  { angle: 0.32, baseR: 2.40, burstR: 3.55, baseY: 1.62, liftY: 0.48, tangentDrift: 1.10, scale: 1.04, spinX: -3.9, spinY: -6.2, spinZ: 3.1, phase: 3.4 },
  { angle: 0.74, baseR: 2.22, burstR: 3.24, baseY: 1.28, liftY: 0.38, tangentDrift: 0.88, scale: 0.84, spinX: 4.9, spinY: 5.4, spinZ: -4.7, phase: 4.0 },
  { angle: 1.16, baseR: 2.46, burstR: 3.64, baseY: 1.76, liftY: 0.66, tangentDrift: 1.15, scale: 1.02, spinX: -5.3, spinY: 3.9, spinZ: 5.2, phase: 4.7 },
  { angle: 1.54, baseR: 2.30, burstR: 3.38, baseY: 1.48, liftY: 0.44, tangentDrift: 0.96, scale: 0.90, spinX: 4.1, spinY: -5.0, spinZ: -3.5, phase: 5.3 },
  { angle: 1.88, baseR: 2.12, burstR: 3.06, baseY: 1.22, liftY: 0.34, tangentDrift: 0.78, scale: 0.82, spinX: -4.6, spinY: 5.7, spinZ: 4.0, phase: 5.9 },
];

const SG_GLACIAL_SHARD_SPECS: readonly SgShardSpec[] = [
  { angle: 0.66, baseR: 0.72, burstR: 2.68, baseY: 0.48, liftY: 0.86, tangentDrift: 0.42, scale: 1.06, spinX: 4.6, spinY: 5.8, spinZ: 3.9, phase: 0.1 },
  { angle: -0.66, baseR: 0.76, burstR: 2.74, baseY: 0.44, liftY: 0.80, tangentDrift: -0.44, scale: 0.96, spinX: -5.0, spinY: 4.4, spinZ: -4.2, phase: 0.6 },
  { angle: 2.48, baseR: 0.74, burstR: 2.62, baseY: 0.36, liftY: 0.74, tangentDrift: 0.38, scale: 1.02, spinX: 3.8, spinY: -5.4, spinZ: 4.8, phase: 1.1 },
  { angle: -2.48, baseR: 0.70, burstR: 2.58, baseY: 0.30, liftY: 0.68, tangentDrift: -0.36, scale: 0.90, spinX: -4.2, spinY: -4.8, spinZ: 3.5, phase: 1.6 },
  { angle: 0.22, baseR: 0.95, burstR: 2.94, baseY: 0.14, liftY: 0.32, tangentDrift: 0.56, scale: 0.84, spinX: 5.4, spinY: 3.6, spinZ: -5.1, phase: 2.1 },
  { angle: -0.22, baseR: 0.92, burstR: 2.88, baseY: -0.18, liftY: 0.22, tangentDrift: -0.52, scale: 0.92, spinX: -3.6, spinY: 6.1, spinZ: 4.3, phase: 2.6 },
  { angle: 1.18, baseR: 0.82, burstR: 2.52, baseY: 0.68, liftY: 1.08, tangentDrift: 0.30, scale: 1.10, spinX: 4.9, spinY: -4.2, spinZ: 3.8, phase: 3.1 },
  { angle: -1.18, baseR: 0.86, burstR: 2.48, baseY: -0.44, liftY: 0.18, tangentDrift: -0.32, scale: 0.86, spinX: -5.3, spinY: 5.1, spinZ: -4.6, phase: 3.6 },
  { angle: 1.96, baseR: 0.88, burstR: 2.78, baseY: 0.56, liftY: 0.92, tangentDrift: 0.46, scale: 0.98, spinX: 4.1, spinY: 5.5, spinZ: -3.7, phase: 4.1 },
  { angle: -1.96, baseR: 0.84, burstR: 2.70, baseY: -0.34, liftY: 0.26, tangentDrift: -0.48, scale: 0.88, spinX: -4.7, spinY: -5.9, spinZ: 4.9, phase: 4.6 },
  { angle: 1.57, baseR: 0.64, burstR: 2.34, baseY: 0.76, liftY: 1.18, tangentDrift: 0.18, scale: 0.94, spinX: 5.6, spinY: 4.0, spinZ: 5.2, phase: 5.1 },
  { angle: -1.57, baseR: 0.68, burstR: 2.30, baseY: -0.52, liftY: 0.14, tangentDrift: -0.22, scale: 0.82, spinX: -4.0, spinY: 4.7, spinZ: -4.0, phase: 5.5 },
  { angle: 2.94, baseR: 0.96, burstR: 2.90, baseY: 0.08, liftY: 0.44, tangentDrift: 0.50, scale: 1.00, spinX: 4.5, spinY: -5.2, spinZ: 3.6, phase: 5.9 },
  { angle: -2.94, baseR: 0.94, burstR: 2.86, baseY: -0.24, liftY: 0.24, tangentDrift: -0.46, scale: 0.90, spinX: -5.1, spinY: 3.8, spinZ: -4.5, phase: 6.2 },
];

/** Exact worst-case downward Y drop for an XZ disc of radius `rXZ` and half-height `hY` under `ZXY` rotation `(roll, pitch)`. */
function sgComputeDiscDropY(rXZ: number, hY: number, roll: number, pitch: number): number {
  const sr = Math.sin(roll);
  const cr = Math.cos(roll);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  return rXZ * Math.sqrt(sr * sr + sp * sp * cr * cr) + hY * Math.abs(cp * cr);
}

/** Exact worst-case downward Y drop for a centered local box `[-hx..hx, -hy..hy, -hz..hz]` under `ZXY` Euler `(rx, ry, rz)`. */
function sgComputeBoxDropY(
  hx: number,
  hy: number,
  hz: number,
  rx: number,
  ry: number,
  rz: number,
): number {
  const sr = Math.sin(rz);
  const cr = Math.cos(rz);
  const sp = Math.sin(rx);
  const cp = Math.cos(rx);
  const sy = Math.sin(ry);
  const cy = Math.cos(ry);
  const m10 = sr * cy + cr * sp * sy;
  const m11 = cr * cp;
  const m12 = sr * sy - cr * sp * cy;
  return Math.abs(m10) * hx + Math.abs(m11) * hy + Math.abs(m12) * hz;
}

/** Updates slot emissive HDR colors (strictly <= 1.66) and phase-driven opacities with zero allocations. */
function sgUpdateSlashMaterials(
  slot: PhantomSlashSlot,
  ph: PhantomSlashPhaseState,
  primaryBoost: number,
  secondaryBoost: number,
): void {
  setSlashHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primaryBoost,
    slot.primaryRgb[1] * primaryBoost,
    slot.primaryRgb[2] * primaryBoost,
    1.66,
  );
  setSlashHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secondaryBoost,
    slot.secondaryRgb[1] * secondaryBoost,
    slot.secondaryRgb[2] * secondaryBoost,
    1.66,
  );
  const vis = clamp(ph.visibility, 0, 1);
  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.96 * vis, 0, 0.96);
  slot.primaryMat.opacity = clamp((0.86 + 0.12 * ph.flashPeak) * vis, 0, 0.98);
  slot.secondaryMat.opacity = clamp((0.82 + 0.14 * ph.surge) * vis, 0, 0.96);
}

// ----------------------------------------------------------------------------
// Archetype 1: Solar Radiant Draw (`solar_radiant_draw`, radiusM: 7.0)
// ----------------------------------------------------------------------------

function buildSolarRadiantDrawSlot(ctx: PhantomSlashBuildCtx): void {
  // 1. Ground-Skimming Ember Scorch-Arc (groundLayer: yBase >= 0.022, vertical spacing >= 0.004m, scale.y === 1.0)
  const scorchBedGeo = ctx.trackGeo(
    buildSlashRingGeo(2.30, 2.66, 0.012, 36, {
      yBase: 0.022,
      startAngle: -2.0,
      arcAngle: 4.0,
      bevelRatio: 0.20,
    }),
  );
  const scorchBed = new THREE.Mesh(scorchBedGeo, ctx.darkCoreMat);
  scorchBed.name = 'sg_ground_scorch_bed';
  ctx.groundLayer.add(scorchBed);
  ctx.parts.sg_ground_scorch_bed = scorchBed;

  const bronzeBevelGeo = ctx.trackGeo(
    buildSlashRingGeo(2.40, 2.60, 0.014, 36, {
      yBase: 0.027,
      crestLift: 0.045,
      startAngle: -1.96,
      arcAngle: 3.92,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x8c5a18,
        rimHex: 0xe09e2e,
        aoStrength: 0.30,
        metallicSpec: 0.58,
      },
    }),
  );
  const bronzeBevel = new THREE.Mesh(bronzeBevelGeo, ctx.shadedMat);
  bronzeBevel.name = 'sg_ground_bronze_bevel';
  ctx.groundLayer.add(bronzeBevel);
  ctx.parts.sg_ground_bronze_bevel = bronzeBevel;

  const emberLineGeo = ctx.trackGeo(
    buildSlashRingGeo(2.52, 2.62, 0.010, 36, {
      yBase: 0.032,
      crestLift: 0.016,
      startAngle: -1.92,
      arcAngle: 3.84,
      bevelRatio: 0.24,
    }),
  );
  const emberLine = new THREE.Mesh(emberLineGeo, ctx.primaryMat);
  emberLine.name = 'sg_ground_ember_line';
  ctx.groundLayer.add(emberLine);
  ctx.parts.sg_ground_ember_line = emberLine;

  const heatWakeGeo = ctx.trackGeo(
    buildSlashRingGeo(2.26, 2.38, 0.008, 32, {
      yBase: 0.036,
      crestLift: 0.008,
      startAngle: -1.85,
      arcAngle: 3.70,
      bevelRatio: 0.22,
    }),
  );
  const heatWake = new THREE.Mesh(heatWakeGeo, ctx.secondaryMat);
  heatWake.name = 'sg_ground_heat_wake';
  ctx.groundLayer.add(heatWake);
  ctx.parts.sg_ground_heat_wake = heatWake;

  // Compact inner iaido stance footwork ring
  const stanceGroup = new THREE.Group();
  stanceGroup.name = 'sg_ground_stance_ring';
  ctx.groundLayer.add(stanceGroup);
  ctx.parts.sg_ground_stance_ring = stanceGroup;

  const stanceCoreGeo = ctx.trackGeo(
    buildSlashRingGeo(0.72, 0.84, 0.010, 28, {
      yBase: 0.024,
      bevelRatio: 0.20,
    }),
  );
  const stanceCore = new THREE.Mesh(stanceCoreGeo, ctx.darkCoreMat);
  stanceCore.name = 'sg_ground_stance_core';
  stanceGroup.add(stanceCore);

  const stanceGiltGeo = ctx.trackGeo(
    buildSlashRingGeo(0.75, 0.82, 0.009, 24, {
      yBase: 0.029,
      crestLift: 0.010,
      startAngle: -1.45,
      arcAngle: 2.90,
      bevelRatio: 0.22,
    }),
  );
  const stanceGilt = new THREE.Mesh(stanceGiltGeo, ctx.secondaryMat);
  stanceGilt.name = 'sg_ground_stance_gilt_arc';
  stanceGroup.add(stanceGilt);

  // 3 tangential ember ground scorch-darts skimming cleanly at y >= 0.036
  const groundDartGeo = ctx.trackGeo(
    buildSlashFinGeo(0.74, 0.065, 0.008, 6, {
      symmetric: false,
      taperStart: 0.24,
      shade: {
        baseHex: 0x7e4d14,
        rimHex: 0xe6a634,
        aoStrength: 0.26,
        metallicSpec: 0.62,
      },
    }),
  );
  const groundDarts: THREE.Object3D[] = [];
  const dartAngles: readonly number[] = [-1.42, 0.0, 1.42];
  for (let i = 0; i < dartAngles.length; i++) {
    const a = dartAngles[i];
    const dartHolder = new THREE.Group();
    dartHolder.name = `sg_ground_scorch_dart_group_${i}`;
    dartHolder.position.set(Math.cos(a) * 2.64, 0.044, Math.sin(a) * 2.64);
    dartHolder.rotation.y = -a + Math.PI * 0.5;

    const dartMesh = new THREE.Mesh(groundDartGeo, i === 1 ? ctx.primaryMat : ctx.shadedMat);
    dartMesh.name = `sg_ground_scorch_dart_${i}`;
    dartMesh.rotation.x = Math.PI * 0.5; // Flat in XZ; vertical thickness = +-0.008 -> minY = 0.036
    dartHolder.add(dartMesh);

    ctx.groundLayer.add(dartHolder);
    groundDarts.push(dartHolder);
  }
  ctx.partLists.sg_ground_scorch_darts = groundDarts;

  // 2. Sweeping Sculpted Gilded-Obsidian Crescent Iaido Draw-Arc (`sg_main_draw`)
  const mainDraw = new THREE.Group();
  mainDraw.name = 'sg_main_draw';
  mainDraw.rotation.order = 'ZXY';
  mainDraw.position.set(0, 1.56, 0);
  ctx.bladeLayer.add(mainDraw);
  ctx.parts.sg_main_draw = mainDraw;

  const mainDrawSpin = new THREE.Group();
  mainDrawSpin.name = 'sg_main_draw_spin';
  mainDraw.add(mainDrawSpin);
  ctx.parts.sg_main_draw_spin = mainDrawSpin;

  const mainBladeCoreGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.38, 3.75, 0.34, 0.075, 36, {
      startAngle: -1.875,
      archY: 0.06,
      taperExp: 0.78,
      edgeBias: 0.66,
      shade: {
        baseHex: 0x201814,
        rimHex: 0xd8982a,
        aoStrength: 0.32,
        metallicSpec: 0.62,
      },
    }),
  );
  const mainBladeCore = new THREE.Mesh(mainBladeCoreGeo, ctx.shadedMat);
  mainBladeCore.name = 'sg_main_blade_core';
  mainDrawSpin.add(mainBladeCore);

  const mainShadowSpineGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.26, 3.55, 0.16, 0.056, 32, {
      startAngle: -1.775,
      archY: 0.05,
      taperExp: 0.84,
      edgeBias: 0.50,
    }),
  );
  const mainShadowSpine = new THREE.Mesh(mainShadowSpineGeo, ctx.darkCoreMat);
  mainShadowSpine.name = 'sg_main_shadow_spine';
  mainDrawSpin.add(mainShadowSpine);

  const mainGiltFullerGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.38, 3.10, 0.09, 0.088, 28, {
      startAngle: -1.55,
      archY: 0.06,
      taperExp: 0.88,
      edgeBias: 0.52,
      shade: {
        baseHex: 0x9e6a1e,
        rimHex: 0xf0b23a,
        aoStrength: 0.24,
        metallicSpec: 0.72,
      },
    }),
  );
  const mainGiltFuller = new THREE.Mesh(mainGiltFullerGeo, ctx.shadedMat);
  mainGiltFuller.name = 'sg_main_gilt_fuller';
  mainDrawSpin.add(mainGiltFuller);

  const mainGoldEdgeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.50, 3.78, 0.22, 0.042, 36, {
      startAngle: -1.89,
      archY: 0.06,
      taperExp: 0.72,
      edgeBias: 0.76,
    }),
  );
  const mainGoldEdge = new THREE.Mesh(mainGoldEdgeGeo, ctx.primaryMat);
  mainGoldEdge.name = 'sg_main_gold_edge';
  mainDrawSpin.add(mainGoldEdge);

  const mainHeatRibbonGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.26, 3.32, 0.19, 0.030, 32, {
      startAngle: -1.82,
      archY: 0.04,
      taperExp: 0.90,
      edgeBias: 0.62,
    }),
  );
  const mainHeatRibbon = new THREE.Mesh(mainHeatRibbonGeo, ctx.secondaryMat);
  mainHeatRibbon.name = 'sg_main_heat_ribbon';
  mainDrawSpin.add(mainHeatRibbon);

  const mainAuraWakeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.44, 3.84, 0.56, 0.068, 36, {
      startAngle: -1.92,
      archY: 0.06,
      taperExp: 0.76,
      edgeBias: 0.70,
    }),
  );
  const mainAuraWake = new THREE.Mesh(mainAuraWakeGeo, ctx.auraMat);
  mainAuraWake.name = 'sg_main_aura_wake';
  mainDrawSpin.add(mainAuraWake);

  // 3. Sunburst Cross-Flash Flare (`sg_sunburst_flash` in `ctx.bladeLayer`)
  const sunburstFlash = new THREE.Group();
  sunburstFlash.name = 'sg_sunburst_flash';
  sunburstFlash.position.set(0, 1.60, 2.38);
  ctx.bladeLayer.add(sunburstFlash);
  ctx.parts.sg_sunburst_flash = sunburstFlash;

  const sunburstHRayGeo = ctx.trackGeo(
    buildSlashFinGeo(2.10, 0.15, 0.042, 12, { symmetric: true }),
  );
  const sunburstHRay = new THREE.Mesh(sunburstHRayGeo, ctx.primaryMat);
  sunburstHRay.name = 'sg_sunburst_h_ray';
  sunburstFlash.add(sunburstHRay);

  const sunburstVRayGeo = ctx.trackGeo(
    buildSlashFinGeo(1.56, 0.13, 0.040, 12, { symmetric: true }),
  );
  const sunburstVRay = new THREE.Mesh(sunburstVRayGeo, ctx.primaryMat);
  sunburstVRay.name = 'sg_sunburst_v_ray';
  sunburstVRay.rotation.z = Math.PI * 0.5;
  sunburstFlash.add(sunburstVRay);

  const sunburstDiagGeo = ctx.trackGeo(
    buildSlashFinGeo(1.24, 0.095, 0.032, 10, { symmetric: true }),
  );
  const sunburstDiagA = new THREE.Mesh(sunburstDiagGeo, ctx.secondaryMat);
  sunburstDiagA.name = 'sg_sunburst_diag_a';
  sunburstDiagA.rotation.z = Math.PI * 0.25;
  sunburstFlash.add(sunburstDiagA);

  const sunburstDiagB = new THREE.Mesh(sunburstDiagGeo, ctx.secondaryMat);
  sunburstDiagB.name = 'sg_sunburst_diag_b';
  sunburstDiagB.rotation.z = -Math.PI * 0.25;
  sunburstFlash.add(sunburstDiagB);

  const sunburstFocalRingGeo = ctx.trackGeo(
    buildSlashRingGeo(0.18, 0.30, 0.045, 16, {
      xyPlane: true,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x6b4112,
        rimHex: 0xe4a432,
        aoStrength: 0.26,
        metallicSpec: 0.68,
      },
    }),
  );
  const sunburstFocalRing = new THREE.Mesh(sunburstFocalRingGeo, ctx.shadedMat);
  sunburstFocalRing.name = 'sg_sunburst_focal_ring';
  sunburstFlash.add(sunburstFocalRing);

  const sunburstCoreGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.14, rx: 0.012 },
        { y: -0.05, rx: 0.11, rz: 0.09 },
        { y: 0.05, rx: 0.11, rz: 0.09, twist: Math.PI / 6 },
        { y: 0.14, rx: 0.012 },
      ],
      6,
      0x20140e,
      0xd89428,
      { flatFacet: true, bakeColor: false },
    ),
  );
  const sunburstCore = new THREE.Mesh(sunburstCoreGeo, ctx.darkCoreMat);
  sunburstCore.name = 'sg_sunburst_focal_core';
  sunburstFlash.add(sunburstCore);

  // 4. Twin Staggered Golden Afterimage Slash Planes (`sg_afterimage_1`, `sg_afterimage_2`)
  const af1 = new THREE.Group();
  af1.name = 'sg_afterimage_1';
  af1.rotation.order = 'ZXY';
  af1.position.set(0, 1.82, 0);
  ctx.afterimageLayer.add(af1);
  ctx.parts.sg_afterimage_1 = af1;

  const af1Spin = new THREE.Group();
  af1Spin.name = 'sg_afterimage_1_spin';
  af1.add(af1Spin);
  ctx.parts.sg_afterimage_1_spin = af1Spin;

  const af1CoreGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.10, 3.20, 0.18, 0.044, 28, {
      startAngle: -1.60,
      archY: 0.04,
      taperExp: 0.84,
      edgeBias: 0.62,
    }),
  );
  const af1Core = new THREE.Mesh(af1CoreGeo, ctx.darkCoreMat);
  af1Core.name = 'sg_afterimage_1_core';
  af1Spin.add(af1Core);

  const af1EdgeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.18, 3.30, 0.15, 0.030, 28, {
      startAngle: -1.65,
      archY: 0.04,
      taperExp: 0.78,
      edgeBias: 0.74,
    }),
  );
  const af1Edge = new THREE.Mesh(af1EdgeGeo, ctx.primaryMat);
  af1Edge.name = 'sg_afterimage_1_edge';
  af1Spin.add(af1Edge);

  const af1WakeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.15, 3.42, 0.42, 0.052, 28, {
      startAngle: -1.71,
      archY: 0.04,
      taperExp: 0.80,
      edgeBias: 0.68,
    }),
  );
  const af1Wake = new THREE.Mesh(af1WakeGeo, ctx.auraMat);
  af1Wake.name = 'sg_afterimage_1_wake';
  af1Spin.add(af1Wake);

  const af2 = new THREE.Group();
  af2.name = 'sg_afterimage_2';
  af2.rotation.order = 'ZXY';
  af2.position.set(0, 1.32, 0);
  ctx.afterimageLayer.add(af2);
  ctx.parts.sg_afterimage_2 = af2;

  const af2Spin = new THREE.Group();
  af2Spin.name = 'sg_afterimage_2_spin';
  af2.add(af2Spin);
  ctx.parts.sg_afterimage_2_spin = af2Spin;

  const af2CoreGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.56, 3.45, 0.19, 0.046, 30, {
      startAngle: -1.725,
      archY: 0.05,
      taperExp: 0.84,
      edgeBias: 0.62,
    }),
  );
  const af2Core = new THREE.Mesh(af2CoreGeo, ctx.darkCoreMat);
  af2Core.name = 'sg_afterimage_2_core';
  af2Spin.add(af2Core);

  const af2EdgeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.65, 3.55, 0.16, 0.032, 30, {
      startAngle: -1.775,
      archY: 0.05,
      taperExp: 0.76,
      edgeBias: 0.74,
    }),
  );
  const af2Edge = new THREE.Mesh(af2EdgeGeo, ctx.secondaryMat);
  af2Edge.name = 'sg_afterimage_2_edge';
  af2Spin.add(af2Edge);

  const af2WakeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(2.62, 3.65, 0.46, 0.056, 30, {
      startAngle: -1.825,
      archY: 0.05,
      taperExp: 0.78,
      edgeBias: 0.68,
    }),
  );
  const af2Wake = new THREE.Mesh(af2WakeGeo, ctx.auraMat);
  af2Wake.name = 'sg_afterimage_2_wake';
  af2Spin.add(af2Wake);

  // 5. 10 Sculpted Faceted Volcanic-Obsidian & Gold Ember Sear Shards (`sg_ember_shards`)
  const obsidianSplinterGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.17, rx: 0.008 },
        { y: -0.05, rx: 0.068, rz: 0.042, ridgeAmp: 0.14, ridgeFreq: 3 },
        { y: 0.04, rx: 0.054, rz: 0.036, twist: 0.35 },
        { y: 0.17, rx: 0.006 },
      ],
      5,
      0x221612,
      0xe08a24,
      { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.60 },
    ),
  );
  const giltSplinterGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.15, rx: 0.008 },
        { y: -0.02, rx: 0.056, rz: 0.038 },
        { y: 0.06, rx: 0.044, rz: 0.030, twist: 0.45 },
        { y: 0.16, rx: 0.006 },
      ],
      4,
      0x8c5616,
      0xf2ae32,
      { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.72 },
    ),
  );
  const emberNeedleGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.15, rx: 0.006 },
        { y: 0.0, rx: 0.046, rz: 0.032 },
        { y: 0.15, rx: 0.006 },
      ],
      4,
      0xe08820,
      0xffb838,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const emberShards: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_SHARD_SPECS.length; i++) {
    const mod = i % 3;
    const geo = mod === 0 ? obsidianSplinterGeo : mod === 1 ? giltSplinterGeo : emberNeedleGeo;
    const mat = mod === 2 ? (i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat) : ctx.shadedMat;
    const shard = new THREE.Mesh(geo, mat);
    shard.name = `sg_ember_shard_${i}`;
    ctx.shardLayer.add(shard);
    emberShards.push(shard);
  }
  ctx.partLists.sg_ember_shards = emberShards;
}

function animateSolarRadiantDraw(
  slot: PhantomSlashSlot,
  ph: PhantomSlashPhaseState,
  t: number,
): void {
  const safeRadius = safeNum(slot.radiusM, slot.spec.radiusM);
  const rScale = clamp(safeRadius / slot.spec.radiusM, 0.55, 1.45);
  const roll = safeNum(slot.roll, slot.spec.defaultRoll);

  // HDR glow pulse strictly clamped <= 1.66
  const pBoost = 0.88 + 0.18 * ph.surge + 0.14 * ph.flashPeak;
  const sBoost = 0.84 + 0.20 * ph.surge;
  sgUpdateSlashMaterials(slot, ph, pBoost, sBoost);

  // 1. Ground-Skimming Ember Scorch-Arc (groundLayer.scale.y === 1.0 ALWAYS!)
  const gScale = rScale * ph.groundArcScale;
  slot.groundLayer.scale.set(gScale, 1.0, gScale);
  slot.groundLayer.rotation.set(0, -0.22 + 0.42 * ph.afterimageFrac + 0.08 * ph.shatterDissolve, 0);

  const stanceRing = slot.parts.sg_ground_stance_ring;
  if (stanceRing) {
    const stanceSpin = t * 0.55 + slot.phaseOffset;
    stanceRing.rotation.set(0, stanceSpin, 0);
  }

  // 2. Main Iaido Draw Crescent + Twin Staggered Afterimage Slash Planes
  const mainScale = rScale * clamp(0.30 + 0.70 * ph.cutSweep, 0.34, 1.22);
  const af1Scale = rScale * clamp(0.26 + 0.72 * ph.afterimageFrac + 0.10 * ph.shatterDissolve, 0.28, 1.12);
  const af2Scale = rScale * clamp(0.28 + 0.74 * ph.afterimageFrac + 0.12 * ph.shatterDissolve, 0.30, 1.16);

  const holdTremor =
    ph.stage === 'afterimage_hold'
      ? Math.sin(t * 15.0 + slot.phaseOffset) * 0.018
      : 0;
  const mainPitch = SG_SOLAR_BASE_PITCH + 0.06 * ph.shatterDissolve + holdTremor;
  const af1Pitch = mainPitch + SG_SOLAR_AFTERIMAGE_PITCH + 0.05 * ph.shatterDissolve;
  const af2Pitch = mainPitch - SG_SOLAR_AFTERIMAGE_PITCH - 0.05 * ph.shatterDissolve;

  // Bulletproof vertical clearance for all roll angles in [-PI/2, PI/2], radiusM in [4, 12], scale in [0.45, 2.0]
  const mainDrop = sgComputeDiscDropY(2.85 * mainScale, 0.16 * mainScale, roll, mainPitch);
  const af1Drop = sgComputeDiscDropY(2.45 * af1Scale, 0.12 * af1Scale, roll, af1Pitch);
  const af2Drop = sgComputeDiscDropY(2.95 * af2Scale, 0.12 * af2Scale, roll, af2Pitch);

  const af1OffY = 0.24 + 0.10 * ph.afterimageFrac + 0.12 * ph.shatterDissolve;
  const af2OffY = -0.22 - 0.08 * ph.afterimageFrac - 0.08 * ph.shatterDissolve;
  const centerY = Math.max(
    1.56,
    mainDrop + 0.28,
    af1Drop - af1OffY + 0.28,
    af2Drop - af2OffY + 0.28,
  );

  // Explosive sweep rotation: coil back during anticipation -> snap whip through +0.58 rad -> settle & drift
  let sweepYaw: number;
  if (ph.stage === 'anticipation') {
    sweepYaw = lerp(-1.52, -1.08, smoothstep(0, 1, ph.anticipation));
  } else if (ph.stage === 'snap_cut') {
    sweepYaw = lerp(-1.08, 0.58, clamp(ph.cutSweep / 1.12, 0, 1.12));
  } else if (ph.stage === 'afterimage_hold') {
    sweepYaw = 0.54 + 0.08 * ph.afterimageHold + 0.025 * Math.sin(t * 9.5 + slot.phaseOffset);
  } else {
    sweepYaw = 0.62 + 0.28 * ph.shatterDissolve;
  }

  const mainDraw = slot.parts.sg_main_draw;
  const mainDrawSpin = slot.parts.sg_main_draw_spin;
  if (mainDraw && mainDrawSpin) {
    mainDraw.position.set(0, centerY, 0);
    mainDraw.rotation.set(mainPitch, 0, roll);
    mainDraw.scale.set(mainScale, mainScale, mainScale);
    mainDrawSpin.rotation.set(0, sweepYaw, 0);
  }

  const af1 = slot.parts.sg_afterimage_1;
  const af1Spin = slot.parts.sg_afterimage_1_spin;
  if (af1 && af1Spin) {
    const af1Y = Math.max(centerY + af1OffY, af1Drop + 0.28);
    af1.position.set(0, af1Y, 0);
    af1.rotation.set(af1Pitch, 0, roll);
    af1.scale.set(af1Scale, af1Scale, af1Scale);
    af1Spin.rotation.set(0, sweepYaw - 0.44 - 0.14 * ph.shatterDissolve, 0);
  }

  const af2 = slot.parts.sg_afterimage_2;
  const af2Spin = slot.parts.sg_afterimage_2_spin;
  if (af2 && af2Spin) {
    const af2Y = Math.max(centerY + af2OffY, af2Drop + 0.28);
    af2.position.set(0, af2Y, 0);
    af2.rotation.set(af2Pitch, 0, roll);
    af2.scale.set(af2Scale, af2Scale, af2Scale);
    af2Spin.rotation.set(0, sweepYaw - 0.90 - 0.22 * ph.shatterDissolve, 0);
  }

  // 3. Sunburst Cross-Flash Flare at focal leading strike point
  const sunburst = slot.parts.sg_sunburst_flash;
  if (sunburst) {
    const flashRaw =
      ph.stage === 'anticipation'
        ? lerp(0.18, 0.42, ph.anticipation)
        : ph.stage === 'snap_cut'
          ? lerp(0.42, 1.24, ph.flashPeak)
          : ph.stage === 'afterimage_hold'
            ? 0.42 + 0.22 * ph.flashPeak
            : lerp(0.42, 0.04, ph.shatterDissolve);
    const flashScale = rScale * clamp(flashRaw, 0.04, 1.28);
    const focalR = 2.46 * mainScale;
    const focalAng = -sweepYaw + 0.48;
    const lx = Math.cos(focalAng) * focalR;
    const lz = Math.sin(focalAng) * focalR;
    // Transform focal point through ZXY (roll, mainPitch)
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const cp = Math.cos(mainPitch);
    const sp = Math.sin(mainPitch);
    const y1 = -lz * sp;
    const z1 = lz * cp;
    const fx = lx * cr - y1 * sr;
    const fyRaw = centerY + lx * sr + y1 * cr;
    const fy = Math.max(fyRaw, 1.08 * flashScale + 0.28);
    sunburst.position.set(fx, fy, z1);
    sunburst.rotation.set(0, 0, roll + t * 1.45 + ph.snapCut * 0.85);
    sunburst.scale.set(flashScale, flashScale, flashScale);
  }

  // 4. 10 Ember Sear Shards spraying tangentially along the iaido draw curve (y >= 0.28m ALWAYS)
  const shards = slot.partLists.sg_ember_shards;
  if (shards) {
    const burst = ph.shatterFrac;
    const shardVis =
      ph.stage === 'anticipation'
        ? lerp(0.32, 0.62, ph.anticipation)
        : ph.stage === 'shatter_dissolve'
          ? lerp(1.0, 0.14, ph.shatterDissolve)
          : 0.78 + 0.28 * ph.afterimageFrac;
    for (let i = 0; i < shards.length && i < SG_SOLAR_SHARD_SPECS.length; i++) {
      const spc = SG_SOLAR_SHARD_SPECS[i];
      const shard = shards[i];
      const a = spc.angle - sweepYaw * 0.45 + spc.tangentDrift * burst * 0.55;
      const rad = lerp(spc.baseR, spc.burstR, burst) * rScale;
      const sx = Math.cos(a) * rad;
      const sz = Math.sin(a) * rad;
      const sSize = spc.scale * shardVis * clamp(rScale, 0.75, 1.25);
      const rawY =
        centerY +
        (spc.baseY - 1.56) * rScale +
        spc.liftY * burst +
        Math.sin(t * 4.2 + spc.phase) * 0.08;
      // Local shard max radius <= 0.18 -> vy_min >= 0.54 - 0.18 * 1.4 = 0.288m (world >= 0.225m)
      const sy = Math.max(rawY, 0.54);
      shard.position.set(sx, sy, sz);
      shard.rotation.set(
        t * spc.spinX + spc.phase,
        t * spc.spinY + a,
        t * spc.spinZ + roll * 0.5,
      );
      shard.scale.set(sSize, sSize, sSize);
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: Glacial Mirror Sever (`glacial_mirror_sever`, radiusM: 6.5)
// ----------------------------------------------------------------------------

function buildGlacialMirrorSeverSlot(ctx: PhantomSlashBuildCtx): void {
  // 1. Hexagonal Frost-Snap Shock Ring (groundLayer: yBase >= 0.022, vertical spacing >= 0.004m, scale.y === 1.0)
  const hexBaseGeo = ctx.trackGeo(
    buildSlashRingGeo(2.08, 2.38, 0.012, 6, {
      yBase: 0.022,
      bevelRatio: 0.18,
    }),
  );
  const hexBase = new THREE.Mesh(hexBaseGeo, ctx.darkCoreMat);
  hexBase.name = 'gl_ground_hex_base';
  ctx.groundLayer.add(hexBase);
  ctx.parts.gl_ground_hex_base = hexBase;

  const hexSapphireGeo = ctx.trackGeo(
    buildSlashRingGeo(2.14, 2.32, 0.014, 6, {
      yBase: 0.027,
      crestLift: 0.07,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x19447c,
        rimHex: 0x56b4f0,
        aoStrength: 0.28,
        metallicSpec: 0.64,
      },
    }),
  );
  const hexSapphire = new THREE.Mesh(hexSapphireGeo, ctx.shadedMat);
  hexSapphire.name = 'gl_ground_hex_sapphire';
  ctx.groundLayer.add(hexSapphire);
  ctx.parts.gl_ground_hex_sapphire = hexSapphire;

  const hexCyanInnerGeo = ctx.trackGeo(
    buildSlashRingGeo(1.24, 1.34, 0.010, 6, {
      yBase: 0.032,
      crestLift: 0.018,
      bevelRatio: 0.24,
    }),
  );
  const hexCyanInner = new THREE.Mesh(hexCyanInnerGeo, ctx.primaryMat);
  hexCyanInner.name = 'gl_ground_hex_cyan_inner';
  ctx.groundLayer.add(hexCyanInner);
  ctx.parts.gl_ground_hex_cyan_inner = hexCyanInner;

  const hexFrostRimGeo = ctx.trackGeo(
    buildSlashRingGeo(2.26, 2.34, 0.009, 6, {
      yBase: 0.036,
      crestLift: 0.020,
      bevelRatio: 0.22,
    }),
  );
  const hexFrostRim = new THREE.Mesh(hexFrostRimGeo, ctx.secondaryMat);
  hexFrostRim.name = 'gl_ground_hex_frost_rim';
  ctx.groundLayer.add(hexFrostRim);
  ctx.parts.gl_ground_hex_frost_rim = hexFrostRim;

  // 6 sculpted radial ice-crack corner darts (y >= 0.028 ALWAYS)
  const iceDartGeo = ctx.trackGeo(
    buildSlashFinGeo(0.78, 0.088, 0.014, 6, {
      symmetric: false,
      taperStart: 0.22,
      shade: {
        baseHex: 0x19447c,
        rimHex: 0x68ccf8,
        aoStrength: 0.26,
        metallicSpec: 0.68,
      },
    }),
  );
  const iceCrackVeinGeo = ctx.trackGeo(
    buildSlashFinGeo(0.66, 0.034, 0.008, 6, {
      symmetric: false,
      taperStart: 0.18,
    }),
  );
  const iceDarts: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const dartGroup = new THREE.Group();
    dartGroup.name = `gl_ground_ice_dart_${i}`;
    dartGroup.position.set(Math.cos(a) * 2.30, 0, Math.sin(a) * 2.30);
    dartGroup.rotation.y = -a;

    const sapphireDart = new THREE.Mesh(iceDartGeo, ctx.shadedMat);
    sapphireDart.name = `gl_ground_ice_dart_body_${i}`;
    sapphireDart.position.set(0, 0.046, 0);
    sapphireDart.rotation.x = Math.PI * 0.5; // minY = 0.046 - 0.014 = 0.032 >= 0.028
    dartGroup.add(sapphireDart);

    const crackVein = new THREE.Mesh(iceCrackVeinGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    crackVein.name = `gl_ground_ice_dart_vein_${i}`;
    crackVein.position.set(0.04, 0.056, 0);
    crackVein.rotation.x = Math.PI * 0.5; // minY = 0.056 - 0.008 = 0.048 >= 0.028
    dartGroup.add(crackVein);

    ctx.groundLayer.add(dartGroup);
    iceDarts.push(dartGroup);
  }
  ctx.partLists.gl_ground_ice_darts = iceDarts;

  // 2. Intersecting Twin Faceted Sapphire-Crystal Mirror-Cut X-Slashes (`gl_cross_a`, `gl_cross_b`)
  const crossFinCoreGeo = ctx.trackGeo(
    buildSlashFinGeo(3.60, 0.24, 0.075, 14, {
      symmetric: true,
      archY: 0.14,
      sweepZ: 0.22,
      shade: {
        baseHex: 0x162c4d,
        rimHex: 0x64c8f6,
        aoStrength: 0.30,
        metallicSpec: 0.68,
      },
    }),
  );
  const crossFullerGeo = ctx.trackGeo(
    buildSlashFinGeo(3.26, 0.105, 0.084, 12, {
      symmetric: true,
      archY: 0.13,
      sweepZ: 0.20,
    }),
  );
  const crossCrescentPrimaryGeo = ctx.trackGeo(
    buildSlashCrescentGeo(1.88, 2.55, 0.28, 0.045, 24, {
      startAngle: Math.PI * 0.5 - 1.275,
      archY: 0.04,
      taperExp: 0.78,
      edgeBias: 0.74,
    }),
  );
  const crossCrescentGlintGeo = ctx.trackGeo(
    buildSlashCrescentGeo(1.74, 2.38, 0.15, 0.032, 24, {
      startAngle: Math.PI * 0.5 - 1.19,
      archY: 0.03,
      taperExp: 0.84,
      edgeBias: 0.64,
    }),
  );
  const crossAuraWakeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(1.86, 2.66, 0.48, 0.060, 26, {
      startAngle: Math.PI * 0.5 - 1.33,
      archY: 0.04,
      taperExp: 0.76,
      edgeBias: 0.70,
    }),
  );

  const crossNames: readonly ['gl_cross_a', 'gl_cross_b'] = ['gl_cross_a', 'gl_cross_b'];
  for (let c = 0; c < 2; c++) {
    const key = crossNames[c];
    const crossGroup = new THREE.Group();
    crossGroup.name = key;
    crossGroup.rotation.order = 'ZXY';
    crossGroup.position.set(0, 1.92, 0);
    crossGroup.rotation.z = c === 0 ? SG_GLACIAL_CROSS_TILT : -SG_GLACIAL_CROSS_TILT;

    const finCore = new THREE.Mesh(crossFinCoreGeo, ctx.shadedMat);
    finCore.name = `${key}_fin_core`;
    crossGroup.add(finCore);

    const fuller = new THREE.Mesh(crossFullerGeo, ctx.darkCoreMat);
    fuller.name = `${key}_fuller`;
    crossGroup.add(fuller);

    const crescentPrimary = new THREE.Mesh(
      crossCrescentPrimaryGeo,
      c === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    crescentPrimary.name = `${key}_crescent_primary`;
    crescentPrimary.position.set(0, 0, -0.82);
    crossGroup.add(crescentPrimary);

    const crescentGlint = new THREE.Mesh(
      crossCrescentGlintGeo,
      c === 0 ? ctx.secondaryMat : ctx.primaryMat,
    );
    crescentGlint.name = `${key}_crescent_glint`;
    crescentGlint.position.set(0, 0, -0.82);
    crossGroup.add(crescentGlint);

    const auraWake = new THREE.Mesh(crossAuraWakeGeo, ctx.auraMat);
    auraWake.name = `${key}_aura_wake`;
    auraWake.position.set(0, 0, -0.82);
    crossGroup.add(auraWake);

    ctx.bladeLayer.add(crossGroup);
    ctx.parts[key] = crossGroup;
  }

  // 3. Rime-Snap Central Cross-Star (`gl_rime_flash` at X-intersection)
  const rimeFlash = new THREE.Group();
  rimeFlash.name = 'gl_rime_flash';
  rimeFlash.position.set(0, 1.92, 0);
  ctx.bladeLayer.add(rimeFlash);
  ctx.parts.gl_rime_flash = rimeFlash;

  const rimeRayPrimaryGeo = ctx.trackGeo(
    buildSlashFinGeo(1.72, 0.11, 0.036, 10, { symmetric: true }),
  );
  const rimeRaySecondaryGeo = ctx.trackGeo(
    buildSlashFinGeo(1.52, 0.095, 0.032, 10, { symmetric: true }),
  );

  const rimeStar0 = new THREE.Mesh(rimeRayPrimaryGeo, ctx.primaryMat);
  rimeStar0.name = 'gl_rime_star_0';
  rimeFlash.add(rimeStar0);

  const rimeStar1 = new THREE.Mesh(rimeRayPrimaryGeo, ctx.primaryMat);
  rimeStar1.name = 'gl_rime_star_1';
  rimeStar1.rotation.z = Math.PI / 3;
  rimeFlash.add(rimeStar1);

  const rimeStar2 = new THREE.Mesh(rimeRaySecondaryGeo, ctx.secondaryMat);
  rimeStar2.name = 'gl_rime_star_2';
  rimeStar2.rotation.z = -Math.PI / 3;
  rimeFlash.add(rimeStar2);

  const rimeHexHaloGeo = ctx.trackGeo(
    buildSlashRingGeo(0.22, 0.34, 0.042, 6, {
      xyPlane: true,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x1c4e8a,
        rimHex: 0x72d4ff,
        aoStrength: 0.24,
        metallicSpec: 0.72,
      },
    }),
  );
  const rimeHexHalo = new THREE.Mesh(rimeHexHaloGeo, ctx.shadedMat);
  rimeHexHalo.name = 'gl_rime_hex_halo';
  rimeFlash.add(rimeHexHalo);

  const rimeHexCoreGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.18, rx: 0.012 },
        { y: -0.05, rx: 0.14, rz: 0.12 },
        { y: 0.05, rx: 0.14, rz: 0.12, twist: Math.PI / 6 },
        { y: 0.18, rx: 0.012 },
      ],
      6,
      0x122444,
      0x64c8f6,
      { flatFacet: true, bakeColor: false },
    ),
  );
  const rimeHexCore = new THREE.Mesh(rimeHexCoreGeo, ctx.darkCoreMat);
  rimeHexCore.name = 'gl_rime_hex_core';
  rimeFlash.add(rimeHexCore);

  // 4. Twin Staggered Mirror-Afterimage Cross Planes (`gl_afterimage_a`, `gl_afterimage_b`)
  const afFinGeo = ctx.trackGeo(
    buildSlashFinGeo(3.40, 0.14, 0.045, 12, {
      symmetric: true,
      archY: 0.12,
      sweepZ: 0.18,
    }),
  );
  const afArcGeo = ctx.trackGeo(
    buildSlashCrescentGeo(1.78, 2.32, 0.18, 0.030, 22, {
      startAngle: Math.PI * 0.5 - 1.16,
      archY: 0.03,
      taperExp: 0.82,
      edgeBias: 0.72,
    }),
  );
  const afWakeGeo = ctx.trackGeo(
    buildSlashCrescentGeo(1.80, 2.44, 0.36, 0.044, 22, {
      startAngle: Math.PI * 0.5 - 1.22,
      archY: 0.03,
      taperExp: 0.80,
      edgeBias: 0.68,
    }),
  );

  const afNames: readonly ['gl_afterimage_a', 'gl_afterimage_b'] = [
    'gl_afterimage_a',
    'gl_afterimage_b',
  ];
  for (let c = 0; c < 2; c++) {
    const key = afNames[c];
    const afGroup = new THREE.Group();
    afGroup.name = key;
    afGroup.rotation.order = 'ZXY';
    afGroup.position.set(0, 1.92, c === 0 ? -0.34 : 0.34);

    const afFin = new THREE.Mesh(afFinGeo, ctx.darkCoreMat);
    afFin.name = `${key}_fin`;
    afGroup.add(afFin);

    const afArc = new THREE.Mesh(afArcGeo, c === 0 ? ctx.secondaryMat : ctx.primaryMat);
    afArc.name = `${key}_arc`;
    afArc.position.set(0, 0, -0.78);
    afGroup.add(afArc);

    const afWake = new THREE.Mesh(afWakeGeo, ctx.auraMat);
    afWake.name = `${key}_wake`;
    afWake.position.set(0, 0, -0.78);
    afGroup.add(afWake);

    ctx.afterimageLayer.add(afGroup);
    ctx.parts[key] = afGroup;
  }

  // 5. 14 Floating Fractured Ice-Mirror Shards (`gl_mirror_shards` in `ctx.shardLayer`)
  const prismShardGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.21, rx: 0.010 },
        { y: -0.09, rx: 0.072, rz: 0.056 },
        { y: 0.08, rx: 0.064, rz: 0.048, twist: 0.22 },
        { y: 0.21, rx: 0.008 },
      ],
      6,
      0x1a4882,
      0x6cd0ff,
      { flatFacet: true, aoStrength: 0.26, metallicSpec: 0.72 },
    ),
  );
  const octaShardGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.18, rx: 0.008 },
        { y: -0.02, rx: 0.078, rz: 0.046 },
        { y: 0.05, rx: 0.062, rz: 0.038, twist: 0.40 },
        { y: 0.18, rx: 0.008 },
      ],
      4,
      0x2c8ce0,
      0x8ce2ff,
      { flatFacet: true, bakeColor: false },
    ),
  );
  const mirrorSliverGeo = ctx.trackGeo(
    buildSlashLoftGeo(
      [
        { y: -0.22, rx: 0.008 },
        { y: -0.06, rx: 0.088, rz: 0.028, ridgeAmp: 0.12, ridgeFreq: 3 },
        { y: 0.07, rx: 0.070, rz: 0.024, twist: 0.18 },
        { y: 0.22, rx: 0.006 },
      ],
      5,
      0x142c54,
      0x5cc4f8,
      { flatFacet: true, aoStrength: 0.28, metallicSpec: 0.74 },
    ),
  );

  const mirrorShards: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SHARD_SPECS.length; i++) {
    const mod = i % 3;
    const geo =
      mod === 0
        ? i % 2 === 0
          ? prismShardGeo
          : mirrorSliverGeo
        : octaShardGeo;
    const mat = mod === 0 ? ctx.shadedMat : mod === 1 ? ctx.primaryMat : ctx.secondaryMat;
    const shard = new THREE.Mesh(geo, mat);
    shard.name = `gl_mirror_shard_${i}`;
    ctx.shardLayer.add(shard);
    mirrorShards.push(shard);
  }
  ctx.partLists.gl_mirror_shards = mirrorShards;
}

function animateGlacialMirrorSever(
  slot: PhantomSlashSlot,
  ph: PhantomSlashPhaseState,
  t: number,
): void {
  const safeRadius = safeNum(slot.radiusM, slot.spec.radiusM);
  const rScale = clamp(safeRadius / slot.spec.radiusM, 0.55, 1.45);
  const roll = safeNum(slot.roll, slot.spec.defaultRoll);

  // HDR glow pulse strictly clamped <= 1.66
  const pBoost = 0.88 + 0.18 * ph.surge + 0.15 * ph.flashPeak;
  const sBoost = 0.86 + 0.18 * ph.surge;
  sgUpdateSlashMaterials(slot, ph, pBoost, sBoost);

  // 1. Hexagonal Frost-Snap Shock Ring (groundLayer.scale.y === 1.0 ALWAYS!)
  const gScale = rScale * ph.groundArcScale;
  slot.groundLayer.scale.set(gScale, 1.0, gScale);
  slot.groundLayer.rotation.set(0, 0.14 * ph.afterimageFrac + 0.10 * ph.shatterDissolve, 0);

  const hexInner = slot.parts.gl_ground_hex_cyan_inner;
  if (hexInner) {
    hexInner.rotation.set(0, -0.52 * ph.cutSweep - t * 0.22, 0);
  }

  // 2. Intersecting Twin Sapphire-Crystal X-Slashes + Twin Z-Offset Mirror Afterimages
  const crossScaleX = rScale * clamp(0.32 + 0.68 * ph.cutSweep, 0.36, 1.18);
  const crossScaleYZ = rScale * clamp(0.44 + 0.56 * ph.cutSweep, 0.46, 1.12);
  const afScaleX = rScale * clamp(0.28 + 0.70 * ph.afterimageFrac + 0.08 * ph.shatterDissolve, 0.30, 1.08);
  const afScaleYZ = rScale * clamp(0.38 + 0.58 * ph.afterimageFrac + 0.06 * ph.shatterDissolve, 0.40, 1.04);

  // Scissor-snap opening from coiled +-24 deg -> explosive overshoot +-43 deg -> crisp +-38 deg X-cut
  let halfAngle: number;
  if (ph.stage === 'anticipation') {
    halfAngle = lerp(0.42, 0.50, ph.anticipation);
  } else if (ph.stage === 'snap_cut') {
    halfAngle = lerp(0.50, SG_GLACIAL_CROSS_TILT, clamp(ph.cutSweep, 0, 1.16));
  } else if (ph.stage === 'afterimage_hold') {
    halfAngle = SG_GLACIAL_CROSS_TILT + Math.sin(t * 16.0 + slot.phaseOffset) * 0.014;
  } else {
    halfAngle = SG_GLACIAL_CROSS_TILT + 0.14 * ph.shatterDissolve;
  }

  const rollA = roll + halfAngle;
  const rollB = roll - halfAngle;
  const pitchA = 0.05 + 0.06 * ph.shatterDissolve;
  const pitchB = -0.05 - 0.06 * ph.shatterDissolve;
  const afRollA = rollA - 0.08 - 0.07 * ph.shatterDissolve;
  const afRollB = rollB + 0.08 + 0.07 * ph.shatterDissolve;

  // Rime-snap flash scale
  const rimeRaw =
    ph.stage === 'anticipation'
      ? lerp(0.20, 0.42, ph.anticipation)
      : ph.stage === 'snap_cut'
        ? lerp(0.42, 1.24, ph.flashPeak)
        : ph.stage === 'afterimage_hold'
          ? 0.44 + 0.24 * ph.flashPeak
          : lerp(0.44, 0.04, ph.shatterDissolve);
  const rimeScale = rScale * clamp(rimeRaw, 0.04, 1.26);

  // Bulletproof exact box-drop clearance across ALL roll angles, radiusM in [4, 12], scale in [0.45, 2.0]
  const dropCrossA = sgComputeBoxDropY(
    2.20 * crossScaleX,
    0.38 * crossScaleYZ,
    1.40 * crossScaleYZ,
    pitchA,
    0,
    rollA,
  );
  const dropCrossB = sgComputeBoxDropY(
    2.20 * crossScaleX,
    0.38 * crossScaleYZ,
    1.40 * crossScaleYZ,
    pitchB,
    0,
    rollB,
  );
  const dropAfA = sgComputeBoxDropY(
    2.04 * afScaleX,
    0.26 * afScaleYZ,
    1.30 * afScaleYZ,
    pitchA,
    0,
    afRollA,
  );
  const dropAfB = sgComputeBoxDropY(
    2.04 * afScaleX,
    0.26 * afScaleYZ,
    1.30 * afScaleYZ,
    pitchB,
    0,
    afRollB,
  );
  const dropRime = 0.88 * rimeScale;

  const fractureOffY = 0.14 * ph.shatterDissolve;
  const centerY = Math.max(
    1.76,
    dropCrossA + 0.28,
    dropCrossB + 0.28,
    dropAfA + fractureOffY + 0.28,
    dropAfB + fractureOffY + 0.28,
    dropRime + 0.28,
  );

  const crossA = slot.parts.gl_cross_a;
  if (crossA) {
    crossA.position.set(-0.08 * ph.shatterDissolve, centerY, 0);
    crossA.rotation.set(pitchA, 0, rollA);
    crossA.scale.set(crossScaleX, crossScaleYZ, crossScaleYZ);
  }

  const crossB = slot.parts.gl_cross_b;
  if (crossB) {
    crossB.position.set(0.08 * ph.shatterDissolve, centerY, 0);
    crossB.rotation.set(pitchB, 0, rollB);
    crossB.scale.set(crossScaleX, crossScaleYZ, crossScaleYZ);
  }

  // 3. Rime-Snap Central Cross-Star at X-intersection `(0, centerY, 0)`
  const rimeFlash = slot.parts.gl_rime_flash;
  if (rimeFlash) {
    rimeFlash.position.set(0, centerY, 0);
    rimeFlash.rotation.set(0, 0, roll - t * 1.15 - ph.snapCut * 0.72);
    rimeFlash.scale.set(rimeScale, rimeScale, rimeScale);
  }

  // 4. Twin Staggered Mirror-Afterimage Cross Planes (`z = +-0.34m` expanding on shatter)
  const afZ = lerp(0.12, 0.34, ph.afterimageFrac) + 0.54 * ph.shatterDissolve;
  const afTremor =
    ph.stage === 'afterimage_hold'
      ? Math.sin(t * 17.5 + slot.phaseOffset) * 0.024
      : 0;

  const afA = slot.parts.gl_afterimage_a;
  if (afA) {
    const afAY = Math.max(centerY + fractureOffY, dropAfA + 0.28);
    afA.position.set(-0.18 * ph.shatterDissolve, afAY, -afZ + afTremor);
    afA.rotation.set(pitchA, 0, afRollA);
    afA.scale.set(afScaleX, afScaleYZ, afScaleYZ);
  }

  const afB = slot.parts.gl_afterimage_b;
  if (afB) {
    const afBY = Math.max(centerY - fractureOffY, dropAfB + 0.28);
    afB.position.set(0.18 * ph.shatterDissolve, afBY, afZ - afTremor);
    afB.rotation.set(pitchB, 0, afRollB);
    afB.scale.set(afScaleX, afScaleYZ, afScaleYZ);
  }

  // 5. 14 Floating Fractured Ice-Mirror Shards tumbling outward (`y >= 0.24m` ALWAYS!)
  const shards = slot.partLists.gl_mirror_shards;
  if (shards) {
    const burst = ph.shatterFrac;
    const shardScaleEnv =
      ph.stage === 'anticipation'
        ? lerp(0.30, 0.58, ph.anticipation)
        : ph.stage === 'shatter_dissolve'
          ? lerp(1.0, 0.16, ph.shatterDissolve)
          : 0.80 + 0.24 * ph.afterimageFrac;
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    for (let i = 0; i < shards.length && i < SG_GLACIAL_SHARD_SPECS.length; i++) {
      const spc = SG_GLACIAL_SHARD_SPECS[i];
      const shard = shards[i];
      const rad = lerp(spc.baseR, spc.burstR, burst) * rScale;
      const a = spc.angle + spc.tangentDrift * burst * 0.36;
      const ux = Math.cos(a) * rad;
      const uy = (spc.baseY + spc.liftY * burst) * rScale;
      const uz = Math.sin(a) * rad * 0.68;

      const wx = ux * cr - uy * sr;
      const wyRaw = centerY + ux * sr + uy * cr + Math.sin(t * 3.8 + spc.phase) * 0.06;
      const sSize = spc.scale * shardScaleEnv * clamp(rScale, 0.72, 1.18);
      // Max local shard radius <= 0.23; at max sSize (~1.35) drop <= 0.31 -> clamp center >= 0.64 -> vy >= 0.33 (world >= 0.257m >= 0.24m)
      const wy = Math.max(wyRaw, 0.64);

      shard.position.set(wx, wy, uz);
      shard.rotation.set(
        t * spc.spinX + spc.phase,
        t * spc.spinY + a,
        t * spc.spinZ + roll,
      );
      shard.scale.set(sSize, sSize, sSize);
    }
  }
}

// Archetype 3 (`tempest_gale_judgement`) & Archetype 4 (`nightlord_void_sever`)
// Sculpted 3-Plane Spherical Judgement-Cut Cages, Multi-Octave Lightning Arcs & Fractured Dark-Sun Core

type TnEulerTuple = readonly [number, number, number];

interface TnLightningArcDef {
  readonly planeA: number;
  readonly thetaA: number;
  readonly planeB: number;
  readonly thetaB: number;
  readonly seed: number;
}

interface TnShardDef {
  readonly azimuth: number;
  readonly elevAngle: number;
  readonly baseDist: number;
  readonly burstDist: number;
  readonly spinSpeedX: number;
  readonly spinSpeedY: number;
  readonly spinSpeedZ: number;
  readonly scale: number;
  readonly variant: number;
}

const TN_TMP_VEC_A = new THREE.Vector3();
const TN_TMP_VEC_B = new THREE.Vector3();
const TN_TMP_EULER = new THREE.Euler();

const TN_GALE_PLANE_ANGLES: readonly TnEulerTuple[] = [
  [0.58, 0.0, 0.36],
  [-0.62, 2.094, -0.44],
  [0.48, 4.188, 0.72],
];

const TN_GALE_LIGHTNING_DEFS: readonly TnLightningArcDef[] = [
  { planeA: 0, thetaA: -0.82, planeB: 1, thetaB: 0.62, seed: 1.15 },
  { planeA: 1, thetaA: -0.94, planeB: 2, thetaB: 0.74, seed: 2.75 },
  { planeA: 2, thetaA: -0.72, planeB: 0, thetaB: 0.88, seed: 4.35 },
  { planeA: 0, thetaA: 1.42, planeB: 1, thetaB: -1.28, seed: 5.95 },
  { planeA: 1, thetaA: 1.52, planeB: 2, thetaB: -1.18, seed: 7.45 },
  { planeA: 2, thetaA: 1.32, planeB: 0, thetaB: -1.48, seed: 9.15 },
];

const TN_GALE_SHARD_DEFS: readonly TnShardDef[] = [
  { azimuth: 0.18, elevAngle: 0.24, baseDist: 0.92, burstDist: 2.15, spinSpeedX: 3.1, spinSpeedY: 4.4, spinSpeedZ: 2.2, scale: 1.02, variant: 0 },
  { azimuth: 0.82, elevAngle: -0.18, baseDist: 1.06, burstDist: 2.34, spinSpeedX: -2.6, spinSpeedY: 3.8, spinSpeedZ: 3.5, scale: 0.88, variant: 1 },
  { azimuth: 1.46, elevAngle: 0.44, baseDist: 0.86, burstDist: 2.04, spinSpeedX: 4.0, spinSpeedY: -3.2, spinSpeedZ: 2.7, scale: 1.12, variant: 0 },
  { azimuth: 2.10, elevAngle: -0.32, baseDist: 1.12, burstDist: 2.42, spinSpeedX: -3.4, spinSpeedY: 2.9, spinSpeedZ: -3.8, scale: 0.94, variant: 1 },
  { azimuth: 2.74, elevAngle: 0.16, baseDist: 0.98, burstDist: 2.24, spinSpeedX: 2.8, spinSpeedY: 4.6, spinSpeedZ: -2.5, scale: 1.06, variant: 0 },
  { azimuth: 3.38, elevAngle: 0.52, baseDist: 0.84, burstDist: 1.98, spinSpeedX: -4.2, spinSpeedY: -3.6, spinSpeedZ: 3.1, scale: 0.84, variant: 1 },
  { azimuth: 4.02, elevAngle: -0.26, baseDist: 1.08, burstDist: 2.38, spinSpeedX: 3.6, spinSpeedY: 2.7, spinSpeedZ: 4.1, scale: 1.00, variant: 0 },
  { azimuth: 4.66, elevAngle: 0.34, baseDist: 0.94, burstDist: 2.18, spinSpeedX: -2.9, spinSpeedY: 4.1, spinSpeedZ: -3.2, scale: 0.92, variant: 1 },
  { azimuth: 5.30, elevAngle: -0.12, baseDist: 1.04, burstDist: 2.30, spinSpeedX: 4.3, spinSpeedY: -2.8, spinSpeedZ: 2.6, scale: 1.08, variant: 0 },
  { azimuth: 5.94, elevAngle: 0.40, baseDist: 0.90, burstDist: 2.08, spinSpeedX: -3.5, spinSpeedY: 3.5, spinSpeedZ: -3.9, scale: 0.86, variant: 1 },
];

const TN_GALE_CORE_RINGS: readonly SlashLoftRing[] = [
  { y: -0.23, rx: 0.02, rz: 0.02 },
  { y: -0.12, rx: 0.15, rz: 0.15, ridgeAmp: 0.24, ridgeFreq: 6, twist: 0.22 },
  { y: 0.0, rx: 0.23, rz: 0.23, ridgeAmp: 0.28, ridgeFreq: 6, twist: 0.0 },
  { y: 0.12, rx: 0.15, rz: 0.15, ridgeAmp: 0.24, ridgeFreq: 6, twist: -0.22 },
  { y: 0.23, rx: 0.02, rz: 0.02 },
];

const TN_GALE_CORE_INNER_RINGS: readonly SlashLoftRing[] = [
  { y: -0.14, rx: 0.015, rz: 0.015 },
  { y: 0.0, rx: 0.13, rz: 0.13, ridgeAmp: 0.14, ridgeFreq: 6 },
  { y: 0.14, rx: 0.015, rz: 0.015 },
];

const TN_GALE_SKIRT_RINGS: readonly SlashLoftRing[] = [
  { y: 0.036, rx: 1.94, rz: 1.94, ridgeAmp: 0.02, ridgeFreq: 6 },
  { y: 0.17, rx: 2.26, rz: 2.26, ridgeAmp: 0.04, ridgeFreq: 6, twist: 0.26 },
  { y: 0.36, rx: 2.48, rz: 2.48, ridgeAmp: 0.05, ridgeFreq: 6, twist: 0.54 },
  { y: 0.56, rx: 2.62, rz: 2.62, ridgeAmp: 0.03, ridgeFreq: 6, twist: 0.82 },
];

const TN_GALE_SHARD_RINGS_A: readonly SlashLoftRing[] = [
  { y: -0.17, rx: 0.008, rz: 0.006 },
  { y: -0.05, rx: 0.058, rz: 0.026, twist: 0.18 },
  { y: 0.04, rx: 0.046, rz: 0.022, twist: -0.12 },
  { y: 0.18, rx: 0.006, rz: 0.005 },
];

const TN_GALE_SHARD_RINGS_B: readonly SlashLoftRing[] = [
  { y: -0.15, rx: 0.007, rz: 0.006 },
  { y: -0.02, rx: 0.068, rz: 0.024, ridgeAmp: 0.12, ridgeFreq: 5 },
  { y: 0.07, rx: 0.038, rz: 0.018, twist: 0.24 },
  { y: 0.16, rx: 0.006, rz: 0.005 },
];

const TN_VOID_PLANE_ANGLES: readonly TnEulerTuple[] = [
  [0.54, 0.25, 0.42],
  [-0.68, 2.35, -0.52],
  [0.60, 4.45, 0.82],
];

const TN_DARK_SUN_TOP_RINGS: readonly SlashLoftRing[] = [
  { y: 0.0, rx: 0.42, rz: 0.23, ridgeAmp: 0.03, ridgeFreq: 8 },
  { y: 0.11, rx: 0.40, rz: 0.22, ridgeAmp: 0.04, ridgeFreq: 8, twist: 0.08 },
  { y: 0.23, rx: 0.34, rz: 0.18, ridgeAmp: 0.04, ridgeFreq: 8, twist: 0.16 },
  { y: 0.34, rx: 0.22, rz: 0.12, ridgeAmp: 0.03, ridgeFreq: 8, twist: 0.24 },
  { y: 0.42, rx: 0.03, rz: 0.025 },
];

const TN_DARK_SUN_BOT_RINGS: readonly SlashLoftRing[] = [
  { y: -0.42, rx: 0.03, rz: 0.025 },
  { y: -0.34, rx: 0.22, rz: 0.12, ridgeAmp: 0.03, ridgeFreq: 8, twist: -0.24 },
  { y: -0.23, rx: 0.34, rz: 0.18, ridgeAmp: 0.04, ridgeFreq: 8, twist: -0.16 },
  { y: -0.11, rx: 0.40, rz: 0.22, ridgeAmp: 0.04, ridgeFreq: 8, twist: -0.08 },
  { y: 0.0, rx: 0.42, rz: 0.23, ridgeAmp: 0.03, ridgeFreq: 8 },
];

const TN_DARK_SUN_INNER_TOP_RINGS: readonly SlashLoftRing[] = [
  { y: 0.005, rx: 0.34, rz: 0.16 },
  { y: 0.16, rx: 0.24, rz: 0.12 },
  { y: 0.29, rx: 0.02, rz: 0.015 },
];

const TN_DARK_SUN_INNER_BOT_RINGS: readonly SlashLoftRing[] = [
  { y: -0.29, rx: 0.02, rz: 0.015 },
  { y: -0.16, rx: 0.24, rz: 0.12 },
  { y: -0.005, rx: 0.34, rz: 0.16 },
];

const TN_VOID_VEIL_RINGS: readonly SlashLoftRing[] = [
  { y: 0.040, rx: 2.02, rz: 2.02, ridgeAmp: 0.03, ridgeFreq: 8 },
  { y: 0.18, rx: 2.30, rz: 2.30, ridgeAmp: 0.05, ridgeFreq: 8, twist: -0.20 },
  { y: 0.38, rx: 2.52, rz: 2.52, ridgeAmp: 0.05, ridgeFreq: 8, twist: -0.44 },
  { y: 0.58, rx: 2.66, rz: 2.66, ridgeAmp: 0.03, ridgeFreq: 8, twist: -0.68 },
];

const TN_VOID_SHARD_RINGS_A: readonly SlashLoftRing[] = [
  { y: -0.18, rx: 0.008, rz: 0.007 },
  { y: -0.06, rx: 0.064, rz: 0.032, ridgeAmp: 0.14, ridgeFreq: 5, twist: 0.16 },
  { y: 0.06, rx: 0.050, rz: 0.026, ridgeAmp: 0.10, ridgeFreq: 5, twist: -0.12 },
  { y: 0.19, rx: 0.007, rz: 0.006 },
];

const TN_VOID_SHARD_RINGS_B: readonly SlashLoftRing[] = [
  { y: -0.16, rx: 0.009, rz: 0.007 },
  { y: -0.03, rx: 0.072, rz: 0.028, xOffset: 0.012, ridgeAmp: 0.16, ridgeFreq: 5 },
  { y: 0.08, rx: 0.042, rz: 0.020, xOffset: -0.008, twist: 0.28 },
  { y: 0.17, rx: 0.006, rz: 0.005 },
];

const TN_VOID_SHARD_RINGS_C: readonly SlashLoftRing[] = [
  { y: -0.15, rx: 0.008, rz: 0.008 },
  { y: -0.01, rx: 0.054, rz: 0.040, zOffset: 0.010, ridgeAmp: 0.12, ridgeFreq: 5 },
  { y: 0.09, rx: 0.036, rz: 0.024, twist: -0.22 },
  { y: 0.18, rx: 0.006, rz: 0.005 },
];

const TN_VOID_SHARD_DEFS: readonly TnShardDef[] = [
  { azimuth: 0.12, elevAngle: 0.22, baseDist: 0.78, burstDist: 2.18, spinSpeedX: 1.9, spinSpeedY: 2.8, spinSpeedZ: 1.5, scale: 1.06, variant: 0 },
  { azimuth: 0.56, elevAngle: -0.28, baseDist: 0.94, burstDist: 2.38, spinSpeedX: -2.2, spinSpeedY: 2.4, spinSpeedZ: 2.6, scale: 0.92, variant: 1 },
  { azimuth: 1.02, elevAngle: 0.46, baseDist: 0.72, burstDist: 2.02, spinSpeedX: 2.7, spinSpeedY: -2.1, spinSpeedZ: 1.8, scale: 1.14, variant: 2 },
  { azimuth: 1.48, elevAngle: -0.14, baseDist: 1.02, burstDist: 2.44, spinSpeedX: -1.8, spinSpeedY: 3.1, spinSpeedZ: -2.3, scale: 0.88, variant: 0 },
  { azimuth: 1.94, elevAngle: 0.34, baseDist: 0.84, burstDist: 2.24, spinSpeedX: 2.5, spinSpeedY: 2.2, spinSpeedZ: -2.0, scale: 1.02, variant: 1 },
  { azimuth: 2.40, elevAngle: -0.36, baseDist: 0.98, burstDist: 2.36, spinSpeedX: -2.8, spinSpeedY: -2.5, spinSpeedZ: 2.1, scale: 0.96, variant: 2 },
  { azimuth: 2.86, elevAngle: 0.14, baseDist: 0.88, burstDist: 2.28, spinSpeedX: 2.1, spinSpeedY: 2.9, spinSpeedZ: 2.4, scale: 1.08, variant: 0 },
  { azimuth: 3.32, elevAngle: 0.52, baseDist: 0.74, burstDist: 1.96, spinSpeedX: -2.4, spinSpeedY: -1.9, spinSpeedZ: -2.7, scale: 0.86, variant: 1 },
  { azimuth: 3.78, elevAngle: -0.22, baseDist: 1.06, burstDist: 2.46, spinSpeedX: 2.9, spinSpeedY: 2.0, spinSpeedZ: 1.9, scale: 1.00, variant: 2 },
  { azimuth: 4.24, elevAngle: 0.38, baseDist: 0.82, burstDist: 2.16, spinSpeedX: -2.0, spinSpeedY: 2.7, spinSpeedZ: -2.5, scale: 0.94, variant: 0 },
  { azimuth: 4.70, elevAngle: -0.10, baseDist: 0.96, burstDist: 2.34, spinSpeedX: 2.6, spinSpeedY: -2.6, spinSpeedZ: 2.2, scale: 1.10, variant: 1 },
  { azimuth: 5.16, elevAngle: 0.28, baseDist: 0.86, burstDist: 2.22, spinSpeedX: -2.3, spinSpeedY: 2.3, spinSpeedZ: -1.8, scale: 0.90, variant: 2 },
  { azimuth: 5.62, elevAngle: -0.30, baseDist: 1.00, burstDist: 2.40, spinSpeedX: 2.2, spinSpeedY: -2.8, spinSpeedZ: 2.6, scale: 1.04, variant: 0 },
  { azimuth: 6.08, elevAngle: 0.42, baseDist: 0.76, burstDist: 2.08, spinSpeedX: -2.7, spinSpeedY: 2.5, spinSpeedZ: -2.1, scale: 0.88, variant: 1 },
];

function tnComputeCageScale(slot: PhantomSlashSlot): number {
  const baseRadius = Math.max(1e-3, slot.spec.radiusM);
  return clamp(slot.radiusM / baseRadius, 0.58, 1.35);
}

/**
 * Guarantees bulletproof floor clearance (`minY_local >= 0.26m`, `worldMinY >= 0.20m >= 0.15m`)
 * for 3-plane spherical Judgement-Cut cages (outer radius <= 1.68m, anim overshoot <= 1.18x)
 * across ALL `u in [0, 1]`, `radiusM in [4, 12]`, `scale in [0.45, 2.0]`, and `roll in [-PI/2, PI/2]`.
 */
function tnComputeCageCenterY(cageScale: number): number {
  return Math.max(2.05, 1.72 * cageScale * 1.20 + 0.24);
}

function tnPointOnTiltedPlane(
  out: THREE.Vector3,
  radius: number,
  theta: number,
  angles: TnEulerTuple,
): THREE.Vector3 {
  TN_TMP_EULER.set(angles[0], angles[1], angles[2], 'XYZ');
  out.set(Math.cos(theta) * radius, 0, Math.sin(theta) * radius).applyEuler(TN_TMP_EULER);
  return out;
}

/**
 * Builds 16 organic curved 3D lightning points bridging two tilted Judgement-Cut planes on the
 * `r = 1.48m` sphere using smooth multi-octave harmonic displacements (ZERO sawtooth zigzags!).
 */
function tnBuildOrganicLightningArcPoints(
  def: TnLightningArcDef,
  sphereRadius: number,
  phaseShift: number,
  ampScale: number,
): [number, number, number][] {
  const pA = tnPointOnTiltedPlane(TN_TMP_VEC_A, sphereRadius, def.thetaA, TN_GALE_PLANE_ANGLES[def.planeA]);
  const pB = tnPointOnTiltedPlane(TN_TMP_VEC_B, sphereRadius, def.thetaB, TN_GALE_PLANE_ANGLES[def.planeB]);

  const chordX = pB.x - pA.x;
  const chordY = pB.y - pA.y;
  const chordZ = pB.z - pA.z;
  const chordLen = Math.max(1e-4, Math.hypot(chordX, chordY, chordZ));
  const cDx = chordX / chordLen;
  const cDy = chordY / chordLen;
  const cDz = chordZ / chordLen;

  const seed = def.seed + phaseShift;
  const count = 16;
  const pts: [number, number, number][] = [];

  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    let bx = lerp(pA.x, pB.x, f);
    let by = lerp(pA.y, pB.y, f);
    let bz = lerp(pA.z, pB.z, f);
    let bLen = Math.hypot(bx, by, bz);
    if (bLen < 0.22) {
      by += 0.38;
      bLen = Math.hypot(bx, by, bz);
    }
    const rx = bx / bLen;
    const ry = by / bLen;
    const rz = bz / bLen;

    // Orthonormal binormal perpendicular to radial & chord directions
    let nx = ry * cDz - rz * cDy;
    let ny = rz * cDx - rx * cDz;
    let nz = rx * cDy - ry * cDx;
    let nLen = Math.hypot(nx, ny, nz);
    if (nLen < 1e-4) {
      nx = 0;
      ny = 1;
      nz = 0;
      nLen = 1;
    }
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    const env = Math.sin(f * Math.PI);
    const latHarm = env * ampScale * (
      0.14 * Math.sin(f * 9.3 + seed)
      + 0.08 * Math.cos(f * 19.7 + seed * 1.9)
      + 0.04 * Math.sin(f * 31.3 + seed * 0.7)
    );
    const radHarm = env * ampScale * (
      0.065 * Math.cos(f * 8.1 + seed * 1.35)
      + 0.036 * Math.sin(f * 17.3 + seed * 2.15)
      + 0.018 * Math.cos(f * 27.9 + seed * 0.65)
    );

    const rNow = sphereRadius + radHarm;
    pts.push([
      rx * rNow + nx * latHarm,
      ry * rNow + ny * latHarm,
      rz * rNow + nz * latHarm,
    ]);
  }
  return pts;
}

function tnBuildLightningRadii(baseR: number, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const f = i / Math.max(1, count - 1);
    const env = 0.34 + 0.66 * Math.sin(f * Math.PI);
    out.push(baseR * env);
  }
  return out;
}

// ============================================================================
// Archetype 3: `tempest_gale_judgement` — Storm Cut: Gale Judgment Cut
// ============================================================================

function buildTempestGaleJudgementSlot(ctx: PhantomSlashBuildCtx): void {
  const bronzeShade = {
    baseHex: 0x7c5a26,
    rimHex: 0x3ea4e8,
    aoStrength: 0.28,
    metallicSpec: 0.50,
  };
  const bladeShade = {
    baseHex: 0x7e5a24,
    rimHex: 0x48b6f5,
    aoStrength: 0.26,
    metallicSpec: 0.54,
  };

  // --- 1. Swirling Gale Slipstream Ground Ring (`yBase >= 0.022`, `groundLayer.scale.y === 1.0`) ---
  const collarGeo = ctx.trackGeo(buildSlashRingGeo(2.15, 2.48, 0.014, 40, { yBase: 0.022 }));
  const collarMesh = new THREE.Mesh(collarGeo, ctx.darkCoreMat);
  collarMesh.name = 'tn_ground_collar';
  ctx.groundLayer.add(collarMesh);
  ctx.parts.tn_ground_collar = collarMesh;

  const bezelGeo = ctx.trackGeo(buildSlashRingGeo(2.22, 2.42, 0.020, 48, {
    yBase: 0.027,
    crestLift: 0.06,
    scallopFreq: 6,
    scallopAmp: 0.05,
    shade: bronzeShade,
  }));
  const bezelMesh = new THREE.Mesh(bezelGeo, ctx.shadedMat);
  bezelMesh.name = 'tn_ground_bezel';
  ctx.groundLayer.add(bezelMesh);
  ctx.parts.tn_ground_bezel = bezelMesh;

  const innerRingGeo = ctx.trackGeo(buildSlashRingGeo(0.76, 0.90, 0.012, 30, {
    yBase: 0.026,
    crestLift: 0.016,
    scallopFreq: 6,
    scallopAmp: 0.026,
    shade: bronzeShade,
  }));
  const innerRingMesh = new THREE.Mesh(innerRingGeo, ctx.shadedMat);
  innerRingMesh.name = 'tn_ground_inner_ring';
  ctx.groundLayer.add(innerRingMesh);
  ctx.parts.tn_ground_inner_ring = innerRingMesh;

  const slipstreamArcGeo = ctx.trackGeo(buildSlashRingGeo(1.68, 1.94, 0.014, 28, {
    yBase: 0.032,
    crestLift: 0.024,
    startAngle: 0,
    arcAngle: Math.PI * 0.78,
  }));
  const arcCobalt = new THREE.Mesh(slipstreamArcGeo, ctx.primaryMat);
  arcCobalt.name = 'tn_ground_arc_cobalt';
  ctx.groundLayer.add(arcCobalt);
  ctx.parts.tn_ground_arc_cobalt = arcCobalt;

  const arcGold = new THREE.Mesh(slipstreamArcGeo, ctx.secondaryMat);
  arcGold.name = 'tn_ground_arc_gold';
  arcGold.rotation.y = Math.PI;
  ctx.groundLayer.add(arcGold);
  ctx.parts.tn_ground_arc_gold = arcGold;

  const windSkirtGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_GALE_SKIRT_RINGS,
    32,
    0x3a6486,
    0x48b6f5,
    { capTop: false, capBottom: false, bakeColor: false },
  ));
  const windSkirtMesh = new THREE.Mesh(windSkirtGeo, ctx.auraMat);
  windSkirtMesh.name = 'tn_ground_wind_skirt';
  ctx.groundLayer.add(windSkirtMesh);
  ctx.parts.tn_ground_wind_skirt = windSkirtMesh;

  // --- 2. Dramatic 3-Plane Spherical Judgement-Cut Cage (`tn_cage_root` in `ctx.bladeLayer`) ---
  const cageRoot = new THREE.Group();
  cageRoot.name = 'tn_cage_root';
  cageRoot.position.set(0, 2.30, 0);
  ctx.bladeLayer.add(cageRoot);
  ctx.parts.tn_cage_root = cageRoot;

  // Outer radius <= 1.644m on every blade mesh!
  const windBladeGeo = ctx.trackGeo(buildSlashCrescentGeo(1.48, 4.10, 0.24, 0.055, 28, {
    edgeBias: 0.68,
    shade: bladeShade,
  }));
  const bladeSpineGeo = ctx.trackGeo(buildSlashCrescentGeo(1.37, 3.84, 0.11, 0.062, 24, {
    edgeBias: 0.46,
  }));
  const razorEdgeGeo = ctx.trackGeo(buildSlashCrescentGeo(1.56, 4.18, 0.095, 0.030, 28, {
    edgeBias: 0.80,
  }));
  // Wide grazing-Fresnel unidirectional wind-shear crescent ribbon (maxRadialWidth = 0.44, outerR = 1.637m)
  const windShearAuraGeo = ctx.trackGeo(buildSlashCrescentGeo(1.32, 4.30, 0.44, 0.072, 28, {
    edgeBias: 0.72,
  }));

  const slashPlanes: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const planeGroup = new THREE.Group();
    planeGroup.name = `tn_slash_plane_${i}`;
    const ang = TN_GALE_PLANE_ANGLES[i];
    planeGroup.rotation.set(ang[0], ang[1], ang[2]);

    const bladeMesh = new THREE.Mesh(windBladeGeo, ctx.shadedMat);
    bladeMesh.name = `tn_slash_plane_${i}_blade`;
    planeGroup.add(bladeMesh);

    const spineMesh = new THREE.Mesh(bladeSpineGeo, ctx.darkCoreMat);
    spineMesh.name = `tn_slash_plane_${i}_spine`;
    planeGroup.add(spineMesh);

    const edgeMat = i === 1 ? ctx.secondaryMat : ctx.primaryMat;
    const edgeMesh = new THREE.Mesh(razorEdgeGeo, edgeMat);
    edgeMesh.name = `tn_slash_plane_${i}_razor_edge`;
    planeGroup.add(edgeMesh);

    const auraMesh = new THREE.Mesh(windShearAuraGeo, ctx.auraMat);
    auraMesh.name = `tn_slash_plane_${i}_wind_aura`;
    planeGroup.add(auraMesh);

    cageRoot.add(planeGroup);
    slashPlanes.push(planeGroup);
    ctx.parts[`tn_slash_plane_${i}`] = planeGroup;
  }
  ctx.partLists.tn_slash_planes = slashPlanes;

  // --- Central Gale Focus Core (`tn_focus_core`) ---
  const focusCore = new THREE.Group();
  focusCore.name = 'tn_focus_core';

  const coreStarGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_GALE_CORE_RINGS,
    6,
    0x7e5a24,
    0x48b6f5,
    { flatFacet: true, aoStrength: 0.22, metallicSpec: 0.56 },
  ));
  const coreStarMesh = new THREE.Mesh(coreStarGeo, ctx.shadedMat);
  coreStarMesh.name = 'tn_focus_core_star';
  focusCore.add(coreStarMesh);

  const coreNucleusGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_GALE_CORE_INNER_RINGS,
    6,
    0x101c38,
    0x3ea4e8,
    { bakeColor: false, flatFacet: true },
  ));
  const coreNucleusMesh = new THREE.Mesh(coreNucleusGeo, ctx.darkCoreMat);
  coreNucleusMesh.name = 'tn_focus_core_nucleus';
  focusCore.add(coreNucleusMesh);

  const flashNeedleGeo = ctx.trackGeo(buildSlashFinGeo(0.76, 0.052, 0.020, 8, { symmetric: true }));
  for (let i = 0; i < 3; i++) {
    const needleMat = i === 1 ? ctx.secondaryMat : ctx.primaryMat;
    const needleMesh = new THREE.Mesh(flashNeedleGeo, needleMat);
    needleMesh.name = `tn_focus_core_flash_${i}`;
    needleMesh.rotation.set(i * 0.42, i * 1.047, i * 0.62);
    focusCore.add(needleMesh);
  }

  cageRoot.add(focusCore);
  ctx.parts.tn_focus_core = focusCore;

  // --- 3. Staggered Spherical Afterimage Chord Ribbons (`tn_afterimage_planes` in `ctx.afterimageLayer`) ---
  const afterimageCage = new THREE.Group();
  afterimageCage.name = 'tn_afterimage_cage';
  afterimageCage.position.set(0, 2.30, 0);
  ctx.afterimageLayer.add(afterimageCage);
  ctx.parts.tn_afterimage_cage = afterimageCage;

  // Outer radius <= 1.67m
  const afterChordAuraGeo = ctx.trackGeo(buildSlashCrescentGeo(1.62, 3.60, 0.095, 0.026, 26, {
    edgeBias: 0.52,
  }));
  const afterChordEdgeGeo = ctx.trackGeo(buildSlashCrescentGeo(1.62, 3.40, 0.042, 0.016, 24, {
    edgeBias: 0.50,
  }));

  const afterimagePlanes: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const aPlane = new THREE.Group();
    aPlane.name = `tn_afterimage_plane_${i}`;
    const ang = TN_GALE_PLANE_ANGLES[i];
    aPlane.rotation.set(ang[0], ang[1] - 0.36, ang[2]);

    const aAura = new THREE.Mesh(afterChordAuraGeo, ctx.auraMat);
    aAura.name = `tn_afterimage_plane_${i}_ribbon`;
    aPlane.add(aAura);

    const aEdge = new THREE.Mesh(afterChordEdgeGeo, i === 2 ? ctx.secondaryMat : ctx.primaryMat);
    aEdge.name = `tn_afterimage_plane_${i}_edge`;
    aPlane.add(aEdge);

    afterimageCage.add(aPlane);
    afterimagePlanes.push(aPlane);
  }
  ctx.partLists.tn_afterimage_planes = afterimagePlanes;

  // --- 4. 6 Organic Curved Multi-Octave Lightning Arcs (`tn_lightning_arcs` in `ctx.afterimageLayer`) ---
  const lightningRoot = new THREE.Group();
  lightningRoot.name = 'tn_lightning_root';
  afterimageCage.add(lightningRoot);
  ctx.parts.tn_lightning_root = lightningRoot;

  const coreRadii = tnBuildLightningRadii(0.021, 16);
  const cobaltRadii = tnBuildLightningRadii(0.016, 16);
  const goldRadii = tnBuildLightningRadii(0.011, 16);

  const lightningArcs: THREE.Object3D[] = [];
  for (let i = 0; i < TN_GALE_LIGHTNING_DEFS.length; i++) {
    const def = TN_GALE_LIGHTNING_DEFS[i];
    const arcGroup = new THREE.Group();
    arcGroup.name = `tn_lightning_arc_${i}`;

    const corePts = tnBuildOrganicLightningArcPoints(def, 1.48, 0.0, 1.0);
    const coreGeo = ctx.trackGeo(buildSlashTubeGeo(corePts, coreRadii, 5, { aspect: 1.05 }));
    const coreMesh = new THREE.Mesh(coreGeo, ctx.darkCoreMat);
    coreMesh.name = `tn_lightning_arc_${i}_core`;
    arcGroup.add(coreMesh);

    const cobaltPts = tnBuildOrganicLightningArcPoints(def, 1.485, 1.12, 0.92);
    const cobaltGeo = ctx.trackGeo(buildSlashTubeGeo(cobaltPts, cobaltRadii, 4, { aspect: 0.95 }));
    const cobaltMesh = new THREE.Mesh(cobaltGeo, ctx.primaryMat);
    cobaltMesh.name = `tn_lightning_arc_${i}_cobalt`;
    arcGroup.add(cobaltMesh);

    const goldPts = tnBuildOrganicLightningArcPoints(def, 1.475, 2.38, 0.84);
    const goldGeo = ctx.trackGeo(buildSlashTubeGeo(goldPts, goldRadii, 4, { aspect: 0.90 }));
    const goldMesh = new THREE.Mesh(goldGeo, ctx.secondaryMat);
    goldMesh.name = `tn_lightning_arc_${i}_gold`;
    arcGroup.add(goldMesh);

    lightningRoot.add(arcGroup);
    lightningArcs.push(arcGroup);
  }
  ctx.partLists.tn_lightning_arcs = lightningArcs;

  // --- 5. 10 Gale Discharge Spark Shards (`tn_storm_shards` in `ctx.shardLayer`) ---
  const shardGeoA = ctx.trackGeo(buildSlashLoftGeo(
    TN_GALE_SHARD_RINGS_A,
    5,
    0x7c5a26,
    0x48b6f5,
    { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.56 },
  ));
  const shardGeoB = ctx.trackGeo(buildSlashLoftGeo(
    TN_GALE_SHARD_RINGS_B,
    5,
    0x3a6486,
    0xe2a830,
    { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.54 },
  ));
  const sparkVeinGeo = ctx.trackGeo(buildSlashFinGeo(0.24, 0.026, 0.012, 6, { symmetric: true }));

  const stormShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_GALE_SHARD_DEFS.length; i++) {
    const sDef = TN_GALE_SHARD_DEFS[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `tn_storm_shard_${i}`;

    const bodyMesh = new THREE.Mesh(sDef.variant === 0 ? shardGeoA : shardGeoB, ctx.shadedMat);
    bodyMesh.name = `tn_storm_shard_${i}_body`;
    shardGroup.add(bodyMesh);

    const veinMesh = new THREE.Mesh(sparkVeinGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    veinMesh.name = `tn_storm_shard_${i}_glint`;
    veinMesh.rotation.z = Math.PI * 0.5;
    shardGroup.add(veinMesh);

    ctx.shardLayer.add(shardGroup);
    stormShards.push(shardGroup);
  }
  ctx.partLists.tn_storm_shards = stormShards;
}

function animateTempestGaleJudgement(
  slot: PhantomSlashSlot,
  ph: PhantomSlashPhaseState,
  t: number,
): void {
  const cageScale = tnComputeCageScale(slot);
  const centerY = tnComputeCageCenterY(cageScale);
  const vis = ph.visibility;

  // Material opacities & HDR pulses (strictly clamped <= 1.66)
  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.96 * vis, 0, 0.96);
  slot.primaryMat.opacity = clamp((0.78 + 0.18 * ph.surge) * vis, 0, 0.96);
  slot.secondaryMat.opacity = clamp((0.74 + 0.18 * ph.flashPeak + 0.10 * ph.surge) * vis, 0, 0.96);

  const pBoost = 0.80 + 0.16 * ph.surge + 0.10 * ph.flashPeak;
  setSlashHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  const sBoost = 0.78 + 0.14 * ph.surge + 0.14 * ph.flashPeak;
  setSlashHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );

  // --- Ground Layer (`scale.y === 1.0` ALWAYS!) ---
  const groundXZ = cageScale * clamp(ph.groundArcScale, 0.25, 1.24);
  slot.groundLayer.scale.set(groundXZ, 1.0, groundXZ);

  const bezel = slot.parts.tn_ground_bezel;
  if (bezel) {
    bezel.rotation.y = t * 1.15 + ph.snapCut * 1.45;
  }
  const innerRing = slot.parts.tn_ground_inner_ring;
  if (innerRing) {
    innerRing.rotation.y = -t * 2.1 - ph.snapCut * 2.2;
  }
  const arcCobalt = slot.parts.tn_ground_arc_cobalt;
  if (arcCobalt) {
    arcCobalt.rotation.y = t * 2.85 + ph.cutSweep * 2.1;
  }
  const arcGold = slot.parts.tn_ground_arc_gold;
  if (arcGold) {
    arcGold.rotation.y = Math.PI + t * 2.85 + ph.cutSweep * 2.1;
  }
  const windSkirt = slot.parts.tn_ground_wind_skirt;
  if (windSkirt) {
    windSkirt.rotation.y = -t * 1.85 - ph.snapCut * 1.6;
  }

  // --- 3-Plane Spherical Judgement-Cut Cage (`tn_cage_root`) ---
  const cageRoot = slot.parts.tn_cage_root;
  const mainCageMult = clamp(ph.cutSweep, 0.20, 1.18);
  if (cageRoot) {
    cageRoot.position.set(0, centerY, 0);
    const sCage = cageScale * mainCageMult;
    cageRoot.scale.set(sCage, sCage, sCage);
    cageRoot.rotation.set(
      0.06 * Math.sin(t * 2.4 + slot.phaseOffset),
      t * 0.42 + ph.snapCut * 0.65,
      slot.roll,
    );
  }

  const slashPlanes = slot.partLists.tn_slash_planes;
  if (slashPlanes) {
    const coilAngle = lerp(-1.18, 0.0, ph.snapCut);
    const dissolveSpin = ph.shatterDissolve * 1.45;
    for (let i = 0; i < slashPlanes.length; i++) {
      const plane = slashPlanes[i];
      const base = TN_GALE_PLANE_ANGLES[i];
      const stagger = i * 0.22;
      const dir = i === 1 ? -1 : 1;
      const holdDrift = ph.afterimageHold * 0.72 * dir;
      plane.rotation.set(
        base[0] + 0.04 * Math.sin(t * 4.2 + i * 1.7),
        base[1] + (coilAngle - stagger + holdDrift + dissolveSpin) * dir + t * (1.25 + i * 0.24) * dir,
        base[2],
      );
    }
  }

  // --- Central Gale Focus Core ---
  const focusCore = slot.parts.tn_focus_core;
  if (focusCore) {
    const corePulse = 0.74 + 0.56 * ph.flashPeak + 0.16 * Math.sin(t * 9.0 + slot.phaseOffset);
    const coreFade = lerp(1.0, 0.18, ph.shatterDissolve);
    const cs = clamp(corePulse * coreFade, 0.15, 1.38);
    focusCore.scale.set(cs, cs, cs);
    focusCore.rotation.set(t * 2.2, -t * 3.1, t * 1.6);
  }

  // --- Staggered Spherical Afterimage Chord Ribbons + 6 Organic Lightning Arcs ---
  const afterCage = slot.parts.tn_afterimage_cage;
  const afterMult = clamp(
    lerp(0.32, 1.04, ph.afterimageFrac) + 0.12 * ph.shatterDissolve,
    0.24,
    1.16,
  );
  if (afterCage) {
    afterCage.position.set(0, centerY, 0);
    const sAfter = cageScale * afterMult;
    afterCage.scale.set(sAfter, sAfter, sAfter);
    afterCage.rotation.set(
      0.06 * Math.sin(t * 2.4 + slot.phaseOffset - 0.18),
      t * 0.42 + ph.snapCut * 0.65 - 0.24,
      slot.roll,
    );
  }

  const afterPlanes = slot.partLists.tn_afterimage_planes;
  if (afterPlanes) {
    const afterVis = ph.afterimageFrac > 0.04 && vis > 0.02;
    for (let i = 0; i < afterPlanes.length; i++) {
      const aPlane = afterPlanes[i];
      aPlane.visible = afterVis;
      const base = TN_GALE_PLANE_ANGLES[i];
      const dir = i === 1 ? -1 : 1;
      const lag = 0.46 + i * 0.18;
      aPlane.rotation.set(
        base[0],
        base[1] + (ph.afterimageHold * 0.55 - lag + ph.shatterDissolve * 1.1) * dir + t * (0.95 + i * 0.20) * dir,
        base[2],
      );
    }
  }

  const lightningArcs = slot.partLists.tn_lightning_arcs;
  if (lightningArcs) {
    const boltShow = ph.u > 0.10 && vis > 0.02;
    for (let i = 0; i < lightningArcs.length; i++) {
      const arc = lightningArcs[i];
      arc.visible = boltShow;
      const pulse = 0.72 + 0.28 * Math.sin(t * 14.5 + i * 2.35 + slot.phaseOffset);
      const env = clamp(lerp(0.35, 1.0, ph.afterimageFrac) * lerp(1.0, 0.30, ph.shatterDissolve), 0.15, 1.0);
      const thick = clamp(pulse * env, 0.18, 1.0);
      arc.scale.set(1.0, thick, 1.0);
    }
  }

  // --- 10 Gale Discharge Spark Shards (`y >= 0.54m`, lowest vertex >= 0.34m) ---
  const stormShards = slot.partLists.tn_storm_shards;
  if (stormShards) {
    for (let i = 0; i < stormShards.length; i++) {
      const shard = stormShards[i];
      const def = TN_GALE_SHARD_DEFS[i];
      const swirlA = def.azimuth + t * 1.45 + ph.shatterFrac * 1.9;
      const radial = cageScale * lerp(def.baseDist, def.burstDist, ph.shatterFrac);
      const cosE = Math.cos(def.elevAngle);
      const sx = Math.cos(swirlA) * radial * cosE;
      const sz = Math.sin(swirlA) * radial * cosE;
      const dy = Math.sin(def.elevAngle) * radial + ph.shatterDissolve * 0.48;
      const sy = Math.max(0.56, centerY + dy);

      shard.position.set(sx, sy, sz);
      shard.rotation.set(
        t * def.spinSpeedX + i * 0.7,
        t * def.spinSpeedY + swirlA,
        t * def.spinSpeedZ,
      );
      const sc = def.scale * lerp(0.55, 1.15, ph.afterimageFrac) * lerp(1.0, 0.28, ph.shatterDissolve);
      const clampedSc = clamp(sc, 0.18, 1.20);
      shard.scale.set(clampedSc, clampedSc, clampedSc);
    }
  }
}

// ============================================================================
// Archetype 4: `nightlord_void_sever` — Void Cut: Eclipse Void Cut
// ============================================================================

function buildNightlordVoidSeverSlot(ctx: PhantomSlashBuildCtx): void {
  const groundEclipseShade = {
    baseHex: 0x161122,
    rimHex: 0xd69628,
    aoStrength: 0.30,
    metallicSpec: 0.54,
  };
  const obsidianBladeShade = {
    baseHex: 0x14101e,
    rimHex: 0xd89a2c,
    aoStrength: 0.30,
    metallicSpec: 0.58,
  };

  // --- 1. Eclipse Void Ground Seal (`yBase >= 0.022`, `groundLayer.scale.y === 1.0`) ---
  const obsidianRingGeo = ctx.trackGeo(buildSlashRingGeo(2.22, 2.58, 0.014, 40, { yBase: 0.022 }));
  const obsidianRingMesh = new THREE.Mesh(obsidianRingGeo, ctx.darkCoreMat);
  obsidianRingMesh.name = 'nl_ground_obsidian_ring';
  ctx.groundLayer.add(obsidianRingMesh);
  ctx.parts.nl_ground_obsidian_ring = obsidianRingMesh;

  const eclipseBezelGeo = ctx.trackGeo(buildSlashRingGeo(2.28, 2.48, 0.020, 48, {
    yBase: 0.027,
    crestLift: 0.065,
    scallopFreq: 8,
    scallopAmp: 0.06,
    shade: groundEclipseShade,
  }));
  const eclipseBezelMesh = new THREE.Mesh(eclipseBezelGeo, ctx.shadedMat);
  eclipseBezelMesh.name = 'nl_ground_eclipse_bezel';
  ctx.groundLayer.add(eclipseBezelMesh);
  ctx.parts.nl_ground_eclipse_bezel = eclipseBezelMesh;

  const innerSealGeo = ctx.trackGeo(buildSlashRingGeo(0.62, 0.80, 0.012, 32, {
    yBase: 0.026,
    crestLift: 0.016,
    scallopFreq: 4,
    scallopAmp: 0.04,
    shade: groundEclipseShade,
  }));
  const innerSealMesh = new THREE.Mesh(innerSealGeo, ctx.shadedMat);
  innerSealMesh.name = 'nl_ground_inner_seal';
  ctx.groundLayer.add(innerSealMesh);
  ctx.parts.nl_ground_inner_seal = innerSealMesh;

  const amethystRingGeo = ctx.trackGeo(buildSlashRingGeo(1.38, 1.48, 0.012, 40, { yBase: 0.032 }));
  const amethystRingMesh = new THREE.Mesh(amethystRingGeo, ctx.primaryMat);
  amethystRingMesh.name = 'nl_ground_amethyst_ring';
  ctx.groundLayer.add(amethystRingMesh);
  ctx.parts.nl_ground_amethyst_ring = amethystRingMesh;

  const goldCrescentGeo = ctx.trackGeo(buildSlashRingGeo(1.56, 1.72, 0.013, 28, {
    yBase: 0.036,
    crestLift: 0.018,
    startAngle: 0.14,
    arcAngle: Math.PI * 0.72,
  }));
  const goldCrescentA = new THREE.Mesh(goldCrescentGeo, ctx.secondaryMat);
  goldCrescentA.name = 'nl_ground_gold_crescent_a';
  ctx.groundLayer.add(goldCrescentA);
  ctx.parts.nl_ground_gold_crescent_a = goldCrescentA;

  const goldCrescentB = new THREE.Mesh(goldCrescentGeo, ctx.secondaryMat);
  goldCrescentB.name = 'nl_ground_gold_crescent_b';
  goldCrescentB.rotation.y = Math.PI;
  ctx.groundLayer.add(goldCrescentB);
  ctx.parts.nl_ground_gold_crescent_b = goldCrescentB;

  const voidVeilGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_VOID_VEIL_RINGS,
    32,
    0x161122,
    0x8b3ee8,
    { capTop: false, capBottom: false, bakeColor: false },
  ));
  const voidVeilMesh = new THREE.Mesh(voidVeilGeo, ctx.auraMat);
  voidVeilMesh.name = 'nl_ground_void_veil';
  ctx.groundLayer.add(voidVeilMesh);
  ctx.parts.nl_ground_void_veil = voidVeilMesh;

  // --- 2. Nightreign/Vergil 3-Plane Obsidian Dimensional Severing Cage (`nl_cage_root`) ---
  const cageRoot = new THREE.Group();
  cageRoot.name = 'nl_cage_root';
  cageRoot.position.set(0, 2.30, 0);
  ctx.bladeLayer.add(cageRoot);
  ctx.parts.nl_cage_root = cageRoot;

  // Outer radius <= 1.649m on every severing blade mesh!
  const obsidianBladeGeo = ctx.trackGeo(buildSlashCrescentGeo(1.52, 4.28, 0.28, 0.062, 28, {
    edgeBias: 0.46,
    shade: obsidianBladeShade,
  }));
  const voidSpineGeo = ctx.trackGeo(buildSlashCrescentGeo(1.40, 4.02, 0.12, 0.068, 24, {
    edgeBias: 0.42,
  }));
  const amethystEdgeGeo = ctx.trackGeo(buildSlashCrescentGeo(1.58, 4.32, 0.090, 0.030, 28, {
    edgeBias: 0.76,
  }));
  const goldGlintGeo = ctx.trackGeo(buildSlashCrescentGeo(1.54, 3.92, 0.055, 0.022, 24, {
    edgeBias: 0.64,
    archY: 0.030,
  }));
  // Sweeping grazing-Fresnel spatial-rend crescent aura (maxRadialWidth = 0.48, outerR = 1.648m)
  const voidRendAuraGeo = ctx.trackGeo(buildSlashCrescentGeo(1.36, 4.46, 0.48, 0.080, 28, {
    edgeBias: 0.60,
  }));

  const severPlanes: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const sPlane = new THREE.Group();
    sPlane.name = `nl_sever_plane_${i}`;
    const ang = TN_VOID_PLANE_ANGLES[i];
    sPlane.rotation.set(ang[0], ang[1], ang[2]);

    const bladeMesh = new THREE.Mesh(obsidianBladeGeo, ctx.shadedMat);
    bladeMesh.name = `nl_sever_plane_${i}_obsidian_blade`;
    sPlane.add(bladeMesh);

    const spineMesh = new THREE.Mesh(voidSpineGeo, ctx.darkCoreMat);
    spineMesh.name = `nl_sever_plane_${i}_void_spine`;
    sPlane.add(spineMesh);

    const edgeMesh = new THREE.Mesh(amethystEdgeGeo, ctx.primaryMat);
    edgeMesh.name = `nl_sever_plane_${i}_amethyst_edge`;
    sPlane.add(edgeMesh);

    const glintMesh = new THREE.Mesh(goldGlintGeo, ctx.secondaryMat);
    glintMesh.name = `nl_sever_plane_${i}_gold_glint`;
    sPlane.add(glintMesh);

    const auraMesh = new THREE.Mesh(voidRendAuraGeo, ctx.auraMat);
    auraMesh.name = `nl_sever_plane_${i}_rend_aura`;
    sPlane.add(auraMesh);

    cageRoot.add(sPlane);
    severPlanes.push(sPlane);
    ctx.parts[`nl_sever_plane_${i}`] = sPlane;
  }
  ctx.partLists.nl_sever_planes = severPlanes;

  // --- 3. Fractured Dark-Sun Eclipse Slash Core Tearing Open Mid-Air (`nl_dark_sun_core`) ---
  const darkSunCore = new THREE.Group();
  darkSunCore.name = 'nl_dark_sun_core';
  darkSunCore.position.set(0, 2.30, 0);
  ctx.bladeLayer.add(darkSunCore);
  ctx.parts.nl_dark_sun_core = darkSunCore;

  // Upper half (`nl_core_half_a`)
  const coreHalfA = new THREE.Group();
  coreHalfA.name = 'nl_core_half_a';

  const topDomeGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_DARK_SUN_TOP_RINGS,
    10,
    0x14101e,
    0xd89a2c,
    { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.56 },
  ));
  const topDomeMesh = new THREE.Mesh(topDomeGeo, ctx.shadedMat);
  topDomeMesh.name = 'nl_core_half_a_dome';
  coreHalfA.add(topDomeMesh);

  const topInnerGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_DARK_SUN_INNER_TOP_RINGS,
    8,
    0x0d0816,
    0x6e28c8,
    { bakeColor: false, flatFacet: true },
  ));
  const topInnerMesh = new THREE.Mesh(topInnerGeo, ctx.darkCoreMat);
  topInnerMesh.name = 'nl_core_half_a_void_core';
  coreHalfA.add(topInnerMesh);

  const topCoronaGeo = ctx.trackGeo(buildSlashRingGeo(0.41, 0.50, 0.028, 24, {
    xyPlane: true,
    startAngle: Math.PI * 0.07,
    arcAngle: Math.PI * 0.86,
  }));
  const topCoronaMesh = new THREE.Mesh(topCoronaGeo, ctx.secondaryMat);
  topCoronaMesh.name = 'nl_core_half_a_gold_corona';
  coreHalfA.add(topCoronaMesh);

  const topAuraGeo = ctx.trackGeo(buildSlashRingGeo(0.47, 0.58, 0.036, 24, {
    xyPlane: true,
    startAngle: Math.PI * 0.06,
    arcAngle: Math.PI * 0.88,
  }));
  const topAuraMesh = new THREE.Mesh(topAuraGeo, ctx.auraMat);
  topAuraMesh.name = 'nl_core_half_a_eclipse_aura';
  coreHalfA.add(topAuraMesh);

  darkSunCore.add(coreHalfA);
  ctx.parts.nl_core_half_a = coreHalfA;

  // Lower half (`nl_core_half_b`)
  const coreHalfB = new THREE.Group();
  coreHalfB.name = 'nl_core_half_b';

  const botDomeGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_DARK_SUN_BOT_RINGS,
    10,
    0x14101e,
    0xd89a2c,
    { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.56 },
  ));
  const botDomeMesh = new THREE.Mesh(botDomeGeo, ctx.shadedMat);
  botDomeMesh.name = 'nl_core_half_b_dome';
  coreHalfB.add(botDomeMesh);

  const botInnerGeo = ctx.trackGeo(buildSlashLoftGeo(
    TN_DARK_SUN_INNER_BOT_RINGS,
    8,
    0x0d0816,
    0x6e28c8,
    { bakeColor: false, flatFacet: true },
  ));
  const botInnerMesh = new THREE.Mesh(botInnerGeo, ctx.darkCoreMat);
  botInnerMesh.name = 'nl_core_half_b_void_core';
  coreHalfB.add(botInnerMesh);

  const botCoronaGeo = ctx.trackGeo(buildSlashRingGeo(0.41, 0.50, 0.028, 24, {
    xyPlane: true,
    startAngle: Math.PI + Math.PI * 0.07,
    arcAngle: Math.PI * 0.86,
  }));
  const botCoronaMesh = new THREE.Mesh(botCoronaGeo, ctx.secondaryMat);
  botCoronaMesh.name = 'nl_core_half_b_gold_corona';
  coreHalfB.add(botCoronaMesh);

  const botAuraGeo = ctx.trackGeo(buildSlashRingGeo(0.47, 0.58, 0.036, 24, {
    xyPlane: true,
    startAngle: Math.PI + Math.PI * 0.06,
    arcAngle: Math.PI * 0.88,
  }));
  const botAuraMesh = new THREE.Mesh(botAuraGeo, ctx.auraMat);
  botAuraMesh.name = 'nl_core_half_b_eclipse_aura';
  coreHalfB.add(botAuraMesh);

  darkSunCore.add(coreHalfB);
  ctx.parts.nl_core_half_b = coreHalfB;

  // Blazing amethyst inner dimensional tear slit (`nl_tear_slit`)
  const tearSlit = new THREE.Group();
  tearSlit.name = 'nl_tear_slit';

  const tearAmethystGeo = ctx.trackGeo(buildSlashFinGeo(1.48, 0.14, 0.036, 12, { symmetric: true }));
  const tearAmethystMesh = new THREE.Mesh(tearAmethystGeo, ctx.primaryMat);
  tearAmethystMesh.name = 'nl_tear_slit_amethyst';
  tearSlit.add(tearAmethystMesh);

  const tearGoldGeo = ctx.trackGeo(buildSlashFinGeo(1.62, 0.050, 0.022, 12, { symmetric: true }));
  const tearGoldMesh = new THREE.Mesh(tearGoldGeo, ctx.secondaryMat);
  tearGoldMesh.name = 'nl_tear_slit_gold_needle';
  tearSlit.add(tearGoldMesh);

  const tearVoidCoreGeo = ctx.trackGeo(buildSlashFinGeo(1.04, 0.052, 0.042, 10, { symmetric: true }));
  const tearVoidCoreMesh = new THREE.Mesh(tearVoidCoreGeo, ctx.darkCoreMat);
  tearVoidCoreMesh.name = 'nl_tear_slit_void_seam';
  tearSlit.add(tearVoidCoreMesh);

  darkSunCore.add(tearSlit);
  ctx.parts.nl_tear_slit = tearSlit;

  // --- 4. 3 Staggered Dimensional Afterimage Rend Arcs (`nl_afterimage_planes`) ---
  const afterCage = new THREE.Group();
  afterCage.name = 'nl_afterimage_cage';
  afterCage.position.set(0, 2.30, 0);
  ctx.afterimageLayer.add(afterCage);
  ctx.parts.nl_afterimage_cage = afterCage;

  // Outer radius <= 1.678m
  const afterAmethystGeo = ctx.trackGeo(buildSlashCrescentGeo(1.66, 3.74, 0.042, 0.020, 26, {
    edgeBias: 0.42,
  }));
  const afterGoldGeo = ctx.trackGeo(buildSlashCrescentGeo(1.64, 3.36, 0.030, 0.015, 22, {
    edgeBias: 0.50,
  }));
  const afterAuraGeo = ctx.trackGeo(buildSlashCrescentGeo(1.52, 3.92, 0.24, 0.042, 24, {
    edgeBias: 0.62,
  }));

  const afterimagePlanes: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const aPlane = new THREE.Group();
    aPlane.name = `nl_afterimage_plane_${i}`;
    const ang = TN_VOID_PLANE_ANGLES[i];
    aPlane.rotation.set(ang[0], ang[1] - 0.40, ang[2]);

    const aTear = new THREE.Mesh(afterAmethystGeo, ctx.primaryMat);
    aTear.name = `nl_afterimage_plane_${i}_amethyst_arc`;
    aPlane.add(aTear);

    const aGold = new THREE.Mesh(afterGoldGeo, ctx.secondaryMat);
    aGold.name = `nl_afterimage_plane_${i}_gold_arc`;
    aPlane.add(aGold);

    const aEcho = new THREE.Mesh(afterAuraGeo, ctx.auraMat);
    aEcho.name = `nl_afterimage_plane_${i}_echo_aura`;
    aPlane.add(aEcho);

    afterCage.add(aPlane);
    afterimagePlanes.push(aPlane);
  }
  ctx.partLists.nl_afterimage_planes = afterimagePlanes;

  // --- 5. 14 Drifting Obsidian Crystal Splinters (`nl_obsidian_shards` in `ctx.shardLayer`) ---
  const shardGeoA = ctx.trackGeo(buildSlashLoftGeo(
    TN_VOID_SHARD_RINGS_A,
    5,
    0x181224,
    0xdca030,
    { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.56 },
  ));
  const shardGeoB = ctx.trackGeo(buildSlashLoftGeo(
    TN_VOID_SHARD_RINGS_B,
    5,
    0x181224,
    0xdca030,
    { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.58 },
  ));
  const shardGeoC = ctx.trackGeo(buildSlashLoftGeo(
    TN_VOID_SHARD_RINGS_C,
    5,
    0x181224,
    0x9b46e8,
    { flatFacet: true, aoStrength: 0.28, metallicSpec: 0.54 },
  ));
  const shardVeinGeo = ctx.trackGeo(buildSlashFinGeo(0.25, 0.024, 0.012, 6, { symmetric: true }));

  const obsidianShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_VOID_SHARD_DEFS.length; i++) {
    const sDef = TN_VOID_SHARD_DEFS[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `nl_obsidian_shard_${i}`;

    const geo = sDef.variant === 0 ? shardGeoA : sDef.variant === 1 ? shardGeoB : shardGeoC;
    const bodyMesh = new THREE.Mesh(geo, ctx.shadedMat);
    bodyMesh.name = `nl_obsidian_shard_${i}_crystal`;
    shardGroup.add(bodyMesh);

    const accentMesh = new THREE.Mesh(shardVeinGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    accentMesh.name = `nl_obsidian_shard_${i}_vein`;
    accentMesh.rotation.z = Math.PI * 0.5;
    shardGroup.add(accentMesh);

    ctx.shardLayer.add(shardGroup);
    obsidianShards.push(shardGroup);
  }
  ctx.partLists.nl_obsidian_shards = obsidianShards;
}

function animateNightlordVoidSever(
  slot: PhantomSlashSlot,
  ph: PhantomSlashPhaseState,
  t: number,
): void {
  const cageScale = tnComputeCageScale(slot);
  const centerY = tnComputeCageCenterY(cageScale);
  const vis = ph.visibility;

  // Material opacities & HDR pulses (strictly clamped <= 1.66)
  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.97 * vis, 0, 0.97);
  slot.primaryMat.opacity = clamp((0.80 + 0.16 * ph.surge) * vis, 0, 0.96);
  slot.secondaryMat.opacity = clamp((0.76 + 0.18 * ph.flashPeak + 0.10 * ph.surge) * vis, 0, 0.96);

  const pBoost = 0.82 + 0.14 * ph.surge + 0.12 * ph.flashPeak;
  setSlashHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  const sBoost = 0.80 + 0.14 * ph.surge + 0.14 * ph.flashPeak;
  setSlashHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );

  // --- Eclipse Void Ground Seal (`scale.y === 1.0` ALWAYS!) ---
  const groundXZ = cageScale * clamp(ph.groundArcScale, 0.25, 1.24);
  slot.groundLayer.scale.set(groundXZ, 1.0, groundXZ);

  const bezel = slot.parts.nl_ground_eclipse_bezel;
  if (bezel) {
    bezel.rotation.y = -t * 0.58 - ph.snapCut * 0.85;
  }
  const innerSeal = slot.parts.nl_ground_inner_seal;
  if (innerSeal) {
    innerSeal.rotation.y = t * 1.10 + ph.snapCut * 1.35;
  }
  const goldA = slot.parts.nl_ground_gold_crescent_a;
  if (goldA) {
    goldA.rotation.y = t * 1.35 + ph.cutSweep * 1.25;
  }
  const goldB = slot.parts.nl_ground_gold_crescent_b;
  if (goldB) {
    goldB.rotation.y = Math.PI + t * 1.35 + ph.cutSweep * 1.25;
  }
  const voidVeil = slot.parts.nl_ground_void_veil;
  if (voidVeil) {
    voidVeil.rotation.y = t * 0.92 + ph.snapCut * 0.9;
  }

  // --- 3-Plane Obsidian Dimensional Severing Cage (`nl_cage_root`) ---
  const cageRoot = slot.parts.nl_cage_root;
  const mainCageMult = clamp(ph.cutSweep, 0.20, 1.18);
  if (cageRoot) {
    cageRoot.position.set(0, centerY, 0);
    const sCage = cageScale * mainCageMult;
    cageRoot.scale.set(sCage, sCage, sCage);
    cageRoot.rotation.set(
      0.05 * Math.cos(t * 1.9 + slot.phaseOffset),
      -t * 0.30 - ph.snapCut * 0.52,
      slot.roll,
    );
  }

  const severPlanes = slot.partLists.nl_sever_planes;
  if (severPlanes) {
    const coilBack = lerp(-1.26, 0.0, ph.snapCut);
    const dissolveYaw = ph.shatterDissolve * 1.20;
    for (let i = 0; i < severPlanes.length; i++) {
      const plane = severPlanes[i];
      const base = TN_VOID_PLANE_ANGLES[i];
      const dir = i === 1 ? -1 : 1;
      const stagger = i * 0.24;
      const holdGlide = ph.afterimageHold * 0.48 * dir;
      plane.rotation.set(
        base[0] + 0.03 * Math.sin(t * 3.4 + i * 2.1),
        base[1] + (coilBack - stagger + holdGlide + dissolveYaw) * dir + t * (0.72 + i * 0.16) * dir,
        base[2],
      );
    }
  }

  // --- Fractured Dark-Sun Eclipse Slash Core Tearing Open Mid-Air ---
  const darkSun = slot.parts.nl_dark_sun_core;
  if (darkSun) {
    darkSun.position.set(0, centerY, 0);
    const coreScale = cageScale * clamp(lerp(0.62, 1.04, ph.afterimageFrac) * lerp(1.0, 0.72, ph.shatterDissolve), 0.35, 1.15);
    darkSun.scale.set(coreScale, coreScale, coreScale);
    darkSun.rotation.set(
      0.08 * Math.sin(t * 2.2 + slot.phaseOffset),
      0.14 * Math.sin(t * 1.6 + slot.phaseOffset),
      slot.roll * 0.55 + 0.32,
    );
  }

  // Sealed during `anticipation`, TEARS OPEN (+/-0.24m) on `snap_cut`, drifts wider on `shatter_dissolve`
  const tearSnap = ph.snapCut > 0 ? clamp(easeOutBack(ph.snapCut, 1.55), 0, 1.12) : 0;
  const splitOffset = 0.24 * tearSnap + 0.03 * ph.afterimageHold + 0.09 * ph.shatterDissolve;
  const shearOffset = 0.055 * tearSnap + 0.04 * ph.shatterDissolve;
  const cleaveTilt = 0.09 * tearSnap + 0.06 * ph.shatterDissolve;

  const halfA = slot.parts.nl_core_half_a;
  if (halfA) {
    halfA.position.set(shearOffset, splitOffset, 0);
    halfA.rotation.set(0, 0, -cleaveTilt);
  }
  const halfB = slot.parts.nl_core_half_b;
  if (halfB) {
    halfB.position.set(-shearOffset, -splitOffset, 0);
    halfB.rotation.set(0, 0, cleaveTilt);
  }

  const tearSlit = slot.parts.nl_tear_slit;
  if (tearSlit) {
    const slitLen = clamp(lerp(0.28, 1.12, tearSnap) + 0.14 * ph.flashPeak, 0.20, 1.24);
    const slitOpen = clamp(
      lerp(0.10, 1.05, tearSnap) + 0.34 * ph.flashPeak - 0.65 * ph.shatterDissolve,
      0.06,
      1.36,
    );
    tearSlit.scale.set(slitLen, slitOpen, 1.0);
    tearSlit.rotation.set(0, 0, 0.03 * Math.sin(t * 11.0 + slot.phaseOffset));
  }

  // --- 3 Staggered Dimensional Afterimage Rend Arcs (`nl_afterimage_planes`) ---
  const afterCage = slot.parts.nl_afterimage_cage;
  const afterMult = clamp(
    lerp(0.30, 1.04, ph.afterimageFrac) + 0.12 * ph.shatterDissolve,
    0.24,
    1.16,
  );
  if (afterCage) {
    afterCage.position.set(0, centerY, 0);
    const sAfter = cageScale * afterMult;
    afterCage.scale.set(sAfter, sAfter, sAfter);
    afterCage.rotation.set(
      0.05 * Math.cos(t * 1.9 + slot.phaseOffset - 0.22),
      -t * 0.30 - ph.snapCut * 0.52 + 0.26,
      slot.roll,
    );
  }

  const afterPlanes = slot.partLists.nl_afterimage_planes;
  if (afterPlanes) {
    const showAfter = ph.afterimageFrac > 0.04 && vis > 0.02;
    for (let i = 0; i < afterPlanes.length; i++) {
      const aPlane = afterPlanes[i];
      aPlane.visible = showAfter;
      const base = TN_VOID_PLANE_ANGLES[i];
      const dir = i === 1 ? -1 : 1;
      const lag = 0.44 + i * 0.20;
      aPlane.rotation.set(
        base[0],
        base[1] + (ph.afterimageHold * 0.36 - lag + ph.shatterDissolve * 0.95) * dir + t * (0.55 + i * 0.14) * dir,
        base[2],
      );
    }
  }

  // --- 14 Drifting Obsidian Crystal Splinters (`y >= 0.56m`, lowest vertex >= 0.33m) ---
  const obsidianShards = slot.partLists.nl_obsidian_shards;
  if (obsidianShards) {
    for (let i = 0; i < obsidianShards.length; i++) {
      const shard = obsidianShards[i];
      const def = TN_VOID_SHARD_DEFS[i];
      const driftA = def.azimuth + t * 0.62 + ph.shatterFrac * 1.15;
      const radial = cageScale * lerp(def.baseDist, def.burstDist, ph.shatterFrac);
      const cosE = Math.cos(def.elevAngle);
      const sx = Math.cos(driftA) * radial * cosE;
      const sz = Math.sin(driftA) * radial * cosE;
      const hover = 0.08 * Math.sin(t * 2.4 + i * 1.3);
      const dy = Math.sin(def.elevAngle) * radial + hover + ph.shatterDissolve * 0.44;
      const sy = Math.max(0.56, centerY + dy);

      shard.position.set(sx, sy, sz);
      shard.rotation.set(
        t * def.spinSpeedX + i * 0.9,
        t * def.spinSpeedY + driftA,
        t * def.spinSpeedZ,
      );
      const sc = def.scale * lerp(0.45, 1.14, ph.afterimageFrac) * lerp(1.0, 0.32, ph.shatterDissolve);
      const clampedSc = clamp(sc, 0.18, 1.20);
      shard.scale.set(clampedSc, clampedSc, clampedSc);
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildSlashSlotInternal(kind: PhantomSlashKind, slotIndex: number): PhantomSlashSlot {
  const spec = SLASH_SPEC_BY_KIND.get(kind) ?? PHANTOM_SLASH_SPECS[0];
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

  const auraMat = createSlashAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `phantom_slash_${kind}_${slotIndex}`;
  root.visible = false;

  const slashPivot = new THREE.Group();
  slashPivot.name = `phantom_slash_pivot_${kind}_${slotIndex}`;
  slashPivot.rotation.order = 'YXZ';
  root.add(slashPivot);

  const groundLayer = new THREE.Group();
  groundLayer.name = `phantom_slash_ground_${kind}_${slotIndex}`;
  slashPivot.add(groundLayer);

  const bladeLayer = new THREE.Group();
  bladeLayer.name = `phantom_slash_blade_${kind}_${slotIndex}`;
  slashPivot.add(bladeLayer);

  const afterimageLayer = new THREE.Group();
  afterimageLayer.name = `phantom_slash_afterimage_${kind}_${slotIndex}`;
  slashPivot.add(afterimageLayer);

  const shardLayer = new THREE.Group();
  shardLayer.name = `phantom_slash_shards_${kind}_${slotIndex}`;
  slashPivot.add(shardLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: PhantomSlashBuildCtx = {
    kind,
    spec,
    groundLayer,
    bladeLayer,
    afterimageLayer,
    shardLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_radiant_draw') {
    buildSolarRadiantDrawSlot(ctx);
  } else if (kind === 'glacial_mirror_sever') {
    buildGlacialMirrorSeverSlot(ctx);
  } else if (kind === 'tempest_gale_judgement') {
    buildTempestGaleJudgementSlot(ctx);
  } else {
    buildNightlordVoidSeverSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    slashPivot,
    groundLayer,
    bladeLayer,
    afterimageLayer,
    shardLayer,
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
    roll: spec.defaultRoll,
    stage: 'anticipation',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.67,
  };
}

function animateSlashSlot(slot: PhantomSlashSlot, ph: PhantomSlashPhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.86, 0, 0.90);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  // Keep vertical scale >= 0.78 so grounded floor arcs/rings (y >= 0.022) NEVER dip below minY = 0.015m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.slashPivot.scale.set(s, Math.max(0.78, s), s);
  slot.slashPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_radiant_draw') {
    animateSolarRadiantDraw(slot, ph, t);
  } else if (slot.kind === 'glacial_mirror_sever') {
    animateGlacialMirrorSever(slot, ph, t);
  } else if (slot.kind === 'tempest_gale_judgement') {
    animateTempestGaleJudgement(slot, ph, t);
  } else {
    animateNightlordVoidSever(slot, ph, t);
  }
}

function applySlashColorTint(slot: PhantomSlashSlot, colorHex?: number): void {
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
 * Builds a standalone sculpted 3D phantom judgement-slash model posed at snap-cut apex
 * (`progress = 0.34` by default) for codex previews, studio inspection, or direct scene mounting.
 */
export function createPhantomSlashModel(
  kind: PhantomSlashKind,
  options?: PhantomSlashModelOpts,
): PhantomSlashModel {
  const safeKind: PhantomSlashKind = SLASH_SPEC_BY_KIND.has(kind) ? kind : 'solar_radiant_draw';
  const slot = buildSlashSlotInternal(safeKind, 0);
  const rawU = options?.progress !== undefined ? options.progress : options?.uNorm;
  const u = clamp(safeNum(rawU, 0.34), 0, 0.999);
  const t = safeNum(options?.time, 1.25);

  slot.scaleFactor = clamp(safeNum(options?.scale, slot.spec.defaultScale), 0.45, 3.0);
  slot.radiusM = clamp(safeNum(options?.radiusM, slot.spec.radiusM), 2.0, 20.0);
  slot.yaw = safeNum(options?.yaw, 0);
  slot.roll = safeNum(options?.roll, slot.spec.defaultRoll);
  applySlashColorTint(slot, options?.colorHex);

  slot.root.visible = true;
  slot.active = true;
  const ph = evalPhantomSlashPhase(u, t, 0);
  animateSlashSlot(slot, ph, t);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    slashPivot: slot.slashPivot,
    groundLayer: slot.groundLayer,
    bladeLayer: slot.bladeLayer,
    afterimageLayer: slot.afterimageLayer,
    shardLayer: slot.shardLayer,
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

function extractSlashVec3(v: PhantomSlashVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (0.00 deg drift!). */
function extractSlashAimYaw(forwardOrYaw: PhantomSlashAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractSlashVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Phantom Judgement-Slash & Afterimage Iaido Arts VFX.
 */
export class PhantomSlashVfxView {
  public readonly group: THREE.Group;
  private readonly slots: PhantomSlashSlot[] = [];
  private readonly poolsByKind: Record<PhantomSlashKind, PhantomSlashSlot[]>;
  private readonly instanceCache: PhantomSlashInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'phantom_slash_vfx_root';

    this.poolsByKind = {
      solar_radiant_draw: [],
      glacial_mirror_sever: [],
      tempest_gale_judgement: [],
      nightlord_void_sever: [],
    };

    for (let k = 0; k < PHANTOM_SLASH_KINDS.length; k++) {
      const kind = PHANTOM_SLASH_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < PHANTOM_SLASH_POOL_PER_KIND; i++) {
        const slot = buildSlashSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a phantom judgement-slash centered at `originGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: PhantomSlashKind,
    originGroundPos: PhantomSlashVec3Like,
    forwardOrYaw?: PhantomSlashAimInput,
    opts?: PhantomSlashSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: PhantomSlashKind = SLASH_SPEC_BY_KIND.has(kind) ? kind : 'solar_radiant_draw';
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

    const [ox, oy, oz] = extractSlashVec3(originGroundPos);
    const yaw = extractSlashAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const radiusM = clamp(safeNum(opts?.radiusM, chosen.spec.radiusM), 2.0, 20.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const roll = safeNum(opts?.roll, chosen.spec.defaultRoll);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    applySlashColorTint(chosen, opts?.colorHex);

    chosen.active = true;
    chosen.id = this.nextId++;
    chosen.spawnSeq = ++this.spawnCounter;
    chosen.duration = duration;
    chosen.age = initProg * duration;
    chosen.radiusM = radiusM;
    chosen.scaleFactor = scaleFactor;
    chosen.yaw = yaw;
    chosen.roll = roll;
    chosen.root.position.set(ox, Math.max(0, oy), oz);
    chosen.root.visible = true;

    const ph = evalPhantomSlashPhase(initProg, this.simTime, chosen.phaseOffset);
    animateSlashSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active phantom judgement-slashes with zero per-frame heap allocations. */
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
        slot.stage = 'shatter_dissolve';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalPhantomSlashPhase(u, t, slot.phaseOffset);
      animateSlashSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly PhantomSlashInstance[] {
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
        roll: s.roll,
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
