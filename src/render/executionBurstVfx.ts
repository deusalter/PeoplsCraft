/**
 * Sculpted 3D Soul-Shatter Execution Finisher Bursts (Milestone B36).
 *
 * Four iconic lethal riposte & posture-break execution spectacles:
 *   1. `solar_verdict_cleave`      — Towering beveled gilded-bronze solar verdict greatsword descending through a sun-crest floor reticle, intersecting golden judgment cross-arcs, laurel shock-ring & embers
 *   2. `glacial_shatter_judgment`  — 6 faceted royal-sapphire crystal monolith shards snapping inward into a translucent prism cage, then explosively bursting outward with frost-hex shockwave & octahedral diamond splinters
 *   3. `tempest_thunder_verdict`   — 3 sculpted fluted dragon-bronze storm-spears plunging at 120 deg inward angles onto a spinning bronze compass seal, linked by organic non-uniform cobalt-gold lightning arcs & double gale shock-ring
 *   4. `nightlord_destined_end`    — Colossal diagonal crimson-gold razor spatial cleave slicing right through a hovering fractured Dark-Sun eclipse emblem, 8 obsidian-gold crown shards blasting outward & dark-core mortality shock-ring
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (THREE.NormalBlending exclusively on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= EXECUTION_BURST_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.635
 *   - True grazing Fresnel-rim aura shaders ONLY (low center alpha ~0.11 + unidirectional flow;
 *     ZERO diamond fishnet grids, ZERO crossing-sine waffle/polka-dots, ZERO uniform alternating sawtooth zigzags)
 *   - Exact YXZ forward aim alignment (0.00 deg drift), centered rotated swords/clefts at (0,0,0),
 *     and strict ground clearance (minY >= 0.01 across u in [0, 1] + extreme scales/rolls)
 *   - Zero-allocation 12-slot pool (3 x 4) with full NaN/Infinity input sanitization and 0 unnamed nodes
 */

import * as THREE from 'three';

export const EXECUTION_BURST_KINDS = [
  'solar_verdict_cleave',
  'glacial_shatter_judgment',
  'tempest_thunder_verdict',
  'nightlord_destined_end',
] as const;

export type ExecutionBurstKind = (typeof EXECUTION_BURST_KINDS)[number];
export type ExecutionBurstStage = 'lock' | 'verdict' | 'hold' | 'fade';

export const EXECUTION_BURST_MAX_HDR = 1.80;
export const EXECUTION_BURST_POOL_PER_KIND = 3;
export const EXECUTION_BURST_POOL_SIZE = EXECUTION_BURST_KINDS.length * EXECUTION_BURST_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface ExecutionBurstSpec {
  readonly key: ExecutionBurstKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly defaultRoll: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.70 so ACES Filmic preserves deep saturation with 0% clipped white)
export const EXECUTION_BURST_SPECS: readonly ExecutionBurstSpec[] = [
  {
    key: 'solar_verdict_cleave',
    label: 'Solar Verdict Cleave',
    subtitle: 'Towering Solar Verdict Greatsword, Judgment Cross-Arcs, Sun Reticle & Laurel Shock',
    defaultDuration: 3.10,
    defaultScale: 1.0,
    defaultRoll: 0.0,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.16],
    secondaryHdr: [1.54, 0.46, 0.10],
    auraCoreRgb: [0.11, 0.040, 0.008],
    darkCoreRgb: [0.048, 0.020, 0.008],
  },
  {
    key: 'glacial_shatter_judgment',
    label: 'Glacial Shatter Judgment',
    subtitle: '6 Royal-Sapphire Prism Cage Monoliths, Shattering Bloom, Frost-Hex Shock & Diamonds',
    defaultDuration: 3.20,
    defaultScale: 1.0,
    defaultRoll: 0.0,
    patternKind: 1.0,
    primaryHdr: [0.24, 1.24, 1.66],
    secondaryHdr: [0.46, 1.44, 1.56],
    auraCoreRgb: [0.018, 0.058, 0.155],
    darkCoreRgb: [0.016, 0.036, 0.094],
  },
  {
    key: 'tempest_thunder_verdict',
    label: 'Tempest Thunder Verdict',
    subtitle: '3 Dragon-Bronze Storm-Spears (120 deg), Organic Lightning Arcs & Double Gale Shock',
    defaultDuration: 2.95,
    defaultScale: 1.0,
    defaultRoll: 0.0,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.26, 1.66],
    secondaryHdr: [1.50, 1.04, 0.18],
    auraCoreRgb: [0.022, 0.038, 0.142],
    darkCoreRgb: [0.018, 0.028, 0.082],
  },
  {
    key: 'nightlord_destined_end',
    label: 'Nightlord Destined End',
    subtitle: 'Crimson-Gold Diagonal Spatial Cleave, Fractured Dark-Sun Emblem & 8 Obsidian Shards',
    defaultDuration: 3.35,
    defaultScale: 1.0,
    defaultRoll: 0.48,
    patternKind: 3.0,
    primaryHdr: [1.46, 0.18, 0.56], // Deep Nightreign crimson-amethyst destined mortality glow!
    secondaryHdr: [1.54, 0.96, 0.18],
    auraCoreRgb: [0.030, 0.008, 0.044],
    darkCoreRgb: [0.014, 0.006, 0.024],
  },
];

const SPEC_BY_KIND = new Map<ExecutionBurstKind, ExecutionBurstSpec>(
  EXECUTION_BURST_SPECS.map((s) => [s.key, s]),
);

export type ExecutionBurstVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type ExecutionBurstAimInput = number | ExecutionBurstVec3Like;

export interface ExecutionBurstSpawnOpts {
  readonly scale?: number;
  readonly duration?: number;
  readonly roll?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface ExecutionBurstInstance {
  readonly id: number;
  readonly kind: ExecutionBurstKind;
  readonly stage: ExecutionBurstStage;
  readonly progress: number;
  readonly yaw: number;
  readonly roll: number;
  readonly active: boolean;
}

export interface ExecutionBurstModel {
  readonly kind: ExecutionBurstKind;
  readonly spec: ExecutionBurstSpec;
  readonly root: THREE.Group;
  readonly execPivot: THREE.Group;
  readonly reticleLayer: THREE.Group;
  readonly strikeLayer: THREE.Group;
  readonly debrisLayer: THREE.Group;
  readonly flashLayer: THREE.Group;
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
// 1. Math Helpers, sRGB-to-Linear Shading (Isotropic Lum <= 0.635) & Geometry
// ============================================================================

const TAU = Math.PI * 2;
const EXEC_ANGLES_120: readonly [number, number, number] = [
  Math.PI * 0.5,
  Math.PI * 0.5 + TAU / 3,
  Math.PI * 0.5 + (2 * TAU) / 3,
];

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

/** Sets an HDR color while strictly clamping every channel to <= EXECUTION_BURST_MAX_HDR (1.80). */
function setExecHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.72,
): void {
  const cap = Math.min(safeNum(maxCap, 1.72), EXECUTION_BURST_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface ExecBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const EXEC_KEY_DIR = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const EXEC_FILL_DIR = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
const EXEC_VIEW_DIR = new THREE.Vector3(0.32, 0.48, 0.82).normalize();
const EXEC_HALF_VEC = new THREE.Vector3().addVectors(EXEC_KEY_DIR, EXEC_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.635 on EVERY vertex so world-space
 * upward-facing facets never exceed 0.65 linear luminance under any rotation or tilt.
 */
function bakeExecSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: ExecBakeOpts,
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
  const maxLum = Math.min(opts.maxLuminance ?? 0.635, 0.635);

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

    const keyDot = Math.max(0, nx * EXEC_KEY_DIR.x + ny * EXEC_KEY_DIR.y + nz * EXEC_KEY_DIR.z);
    const fillDot = Math.max(0, nx * EXEC_FILL_DIR.x + ny * EXEC_FILL_DIR.y + nz * EXEC_FILL_DIR.z);
    const hemi = 0.28 + 0.30 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * EXEC_VIEW_DIR.x + ny * EXEC_VIEW_DIR.y + nz * EXEC_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.54;

    const ndh = Math.max(0, nx * EXEC_HALF_VEC.x + ny * EXEC_HALF_VEC.y + nz * EXEC_HALF_VEC.z);
    const spec = Math.pow(ndh, 14) * metallicSpec * (1 - ny * ny * 0.50);

    const lit = (hemi + 0.56 * keyDot + 0.20 * fillDot) * ao;
    let r = br * lit + rr * (rim + spec * 0.72);
    let g = bg * lit + rg * (rim + spec * 0.72);
    let b = bb * lit + rb * (rim + spec * 0.72);

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > maxLum) {
      const s = maxLum / Math.max(1e-5, lum);
      r *= s;
      g *= s;
      b *= s;
    }

    colors[i * 3] = clamp(r, 0, 0.88);
    colors[i * 3 + 1] = clamp(g, 0, 0.88);
    colors[i * 3 + 2] = clamp(b, 0, 0.88);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export interface ExecLoftRing {
  readonly y: number;
  readonly rx: number;
  readonly rz?: number;
  readonly xOffset?: number;
  readonly zOffset?: number;
  readonly twist?: number;
  readonly ridgeAmp?: number;
  readonly ridgeFreq?: number;
  readonly diamondBevel?: boolean;
}

/**
 * Builds a sculpted multi-ring faceted lofted mesh (towering greatsword blades, crossguards,
 * sapphire crystal prism monoliths, fluted dragon-bronze thunder-spears, octahedral diamonds,
 * Dark-Sun eclipse cores, crown shards).
 */
function buildExecLoftGeo(
  rings: readonly ExecLoftRing[],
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
    bakeExecSculptedGeo(geo, {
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
 * Builds a sleek beveled horizontal ring or segmented arc band (`y >= yBase`) for floor reticles,
 * dark-core-framed concentric shockwaves, and rising laurel/gale rings (or XY-plane emblems when `xyPlane` is true).
 */
function buildExecRingGeo(
  innerR: number,
  outerR: number,
  height: number,
  segments: number,
  opts?: {
    readonly yBase?: number;
    readonly scallopFreq?: number;
    readonly scallopAmp?: number;
    readonly innerScallopAmp?: number;
    readonly startAngle?: number;
    readonly arcAngle?: number;
    readonly bevelRatio?: number;
    readonly xyPlane?: boolean;
    readonly shade?: ExecBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const xyPlane = opts?.xyPlane ?? false;
  const y0 = xyPlane ? -height * 0.5 : (opts?.yBase ?? 0.018);
  const h = Math.max(0.002, height);
  const y1 = y0 + h;
  const yMid = y0 + h * 0.58;
  const sFreq = opts?.scallopFreq ?? 0;
  const sAmp = opts?.scallopAmp ?? 0;
  const isAmp = opts?.innerScallopAmp ?? 0;
  const startA = opts?.startAngle ?? 0;
  const arcA = opts?.arcAngle ?? TAU;
  const fullLoop = Math.abs(arcA - TAU) < 1e-3;
  const bevel = clamp(opts?.bevelRatio ?? 0.15, 0.04, 0.35);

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
    pushPt(ca * rInTop, y1, sa * rInTop, f, 0.25);
    pushPt(ca * rOutTop, y1, sa * rOutTop, f, 0.72);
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
    bakeExecSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a grounded horizontal polygonal floor disc (`y >= yBase`) with radial UVs.
 */
function buildExecDiscGeo(
  radius: number,
  sides: number,
  yBase: number,
  thickness = 0.004,
  rings = 4,
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(sides));
  const rSteps = Math.max(2, Math.floor(rings));
  const yTop = yBase + Math.max(0.001, thickness);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ri = 0; ri <= rSteps; ri++) {
    const rf = ri / rSteps;
    const rad = Math.max(0.004, radius * rf);
    const y = ri === rSteps ? yBase : lerp(yTop, yBase + thickness * 0.35, rf * rf);
    for (let si = 0; si <= segs; si++) {
      const frac = si / segs;
      const a = frac * TAU;
      positions.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
      uvs.push(frac, rf);
    }
  }

  const stride = segs + 1;
  for (let ri = 0; ri < rSteps; ri++) {
    const rowA = ri * stride;
    const rowB = (ri + 1) * stride;
    for (let si = 0; si < segs; si++) {
      const a = rowA + si;
      const b = rowA + si + 1;
      const c = rowB + si;
      const d = rowB + si + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered blade / judgment cross-arc / spatial cleave / spear fin
 * along +X (or symmetrically centered `-len/2..+len/2` so rotations pivot cleanly around `(0, 0, 0)`!).
 */
function buildExecFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 8,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: ExecBakeOpts;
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
      wEnv = Math.max(0.015, Math.pow(Math.sin(f * Math.PI), 0.90));
    } else if (f < 0.14) {
      wEnv = lerp(0.28, 1.0, f / 0.14);
    } else if (f < taperStart) {
      wEnv = 1.0;
    } else {
      const tf = (f - taperStart) / Math.max(1e-4, 1 - taperStart);
      wEnv = Math.max(0.015, Math.pow(1 - tf, 1.35));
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
    bakeExecSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted tube/ribbon along arbitrary 3D points with per-point radii.
 * Ideal for golden judgment cross-arcs, organic non-uniform crackling lightning arcs between
 * converging bronze storm-spears, and crimson-gold mortality energy ribbons.
 */
function buildExecTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: ExecBakeOpts;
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
    bakeExecSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. True Grazing Fresnel-Rim & Unidirectional Execution Aura Shader
// ============================================================================

const EXEC_AURA_VERT = /* glsl */ `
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
 * True grazing Fresnel-rim & unidirectional FBM execution aura shader.
 * - Low center alpha (~0.11..0.16 facing camera) so solid blades, crystal monoliths, spears, and Dark-Sun pop!
 * - Unidirectional longitudinal FBM flow along vUv.y (ZERO diamond fishnet grids, ZERO crossing-sine polka-dots!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.70)) <= 1.80 HDR.
 */
const EXEC_AURA_FRAG = /* glsl */ `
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
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.7);

    float uAng = vUv.x * 6.2831853;
    vec2 seamUv = vec2(cos(uAng), sin(uAng));
    float v = clamp(vUv.y, 0.0, 1.0);
    float speed = uPatternKind < 1.5 ? 2.2 : 3.0;
    float flowV = v * 3.8 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.85 + seamUv.y * 0.90, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.15 - seamUv.x * 0.85, flowV * 1.42 + nA * 0.85));
    float stream = smoothstep(0.36, 0.84, nB);

    float endFade = smoothstep(0.0, 0.10, v) * (1.0 - smoothstep(0.84, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.72 + (1.0 - v) * 0.34, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.05 + stream * 0.42 * (0.35 + 0.65 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.70));

    float centerAlpha = 0.11 + 0.09 * stream;
    float edgeAlpha = 0.78 + 0.14 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, 0.92);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createExecAuraMaterial(spec: ExecutionBurstSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: EXEC_AURA_VERT,
    fragmentShader: EXEC_AURA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.88 },
      uSurge: { value: 0.5 },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Lethal Execution Choreography & Pool Slot Contract
// ============================================================================

export interface ExecutionBurstPhaseState {
  readonly u: number;
  readonly stage: ExecutionBurstStage;
  readonly lock: number;         // 0..1 during anticipation lock-in (0.00..0.18)
  readonly verdict: number;      // 0..1 during devastating strike / implosion snap (0.18..0.38)
  readonly hold: number;         // 0..1 during sustained shock & debris hold (0.38..0.72)
  readonly fade: number;         // 0..1 during clean dissipation (0.72..1.00)
  readonly reticleScale: number; // Floor reticle XZ lock-in (Y ALWAYS === 1.0!)
  readonly strikeDrive: number;  // 0 (poised high/wide) -> 1.20x overshoot on verdict -> 1.0 settled
  readonly flashIntensity: number; // Razor hit-stop flash peaking during 0.18..0.34
  readonly shockScale: number;   // 0 before verdict -> 1.20x overshoot -> sustained shock hold
  readonly shockOpacity: number; // Shock-ring visibility
  readonly debrisFrac: number;   // 0 before verdict -> outward radial shatter burst
  readonly surge: number;        // 0..1 energetic glow boost
  readonly visibility: number;   // Overall opacity envelope
}

const EXEC_PHASE_SCRATCH: {
  u: number;
  stage: ExecutionBurstStage;
  lock: number;
  verdict: number;
  hold: number;
  fade: number;
  reticleScale: number;
  strikeDrive: number;
  flashIntensity: number;
  shockScale: number;
  shockOpacity: number;
  debrisFrac: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'lock',
  lock: 0,
  verdict: 0,
  hold: 0,
  fade: 0,
  reticleScale: 1,
  strikeDrive: 0,
  flashIntensity: 0,
  shockScale: 0,
  shockOpacity: 0,
  debrisFrac: 0,
  surge: 0.5,
  visibility: 1,
};

function evalExecutionBurstPhase(uRaw: number, t: number, phaseOffset: number): ExecutionBurstPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const hum = 0.5 + 0.5 * Math.sin(t * 5.2 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    const snap = easeOutBack(a, 1.50);
    EXEC_PHASE_SCRATCH.u = u;
    EXEC_PHASE_SCRATCH.stage = 'lock';
    EXEC_PHASE_SCRATCH.lock = a;
    EXEC_PHASE_SCRATCH.verdict = 0;
    EXEC_PHASE_SCRATCH.hold = 0;
    EXEC_PHASE_SCRATCH.fade = 0;
    EXEC_PHASE_SCRATCH.reticleScale = clamp(lerp(0.22, 1.0, snap), 0.20, 1.12);
    EXEC_PHASE_SCRATCH.strikeDrive = 0;
    EXEC_PHASE_SCRATCH.flashIntensity = 0;
    EXEC_PHASE_SCRATCH.shockScale = 0.02;
    EXEC_PHASE_SCRATCH.shockOpacity = 0;
    EXEC_PHASE_SCRATCH.debrisFrac = 0;
    EXEC_PHASE_SCRATCH.surge = 0.45 + 0.35 * a;
    EXEC_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.22, a);
  } else if (u < 0.38) {
    const v = (u - 0.18) / 0.20;
    // Devastating 1.20x elastic overshoot!
    const snap = easeOutBack(v, 2.35);
    const shockSnap = easeOutBack(clamp((v - 0.10) / 0.90, 0, 1), 2.30);
    EXEC_PHASE_SCRATCH.u = u;
    EXEC_PHASE_SCRATCH.stage = 'verdict';
    EXEC_PHASE_SCRATCH.lock = 1;
    EXEC_PHASE_SCRATCH.verdict = v;
    EXEC_PHASE_SCRATCH.hold = 0;
    EXEC_PHASE_SCRATCH.fade = 0;
    EXEC_PHASE_SCRATCH.reticleScale = 1.0 + 0.08 * Math.sin(v * Math.PI);
    EXEC_PHASE_SCRATCH.strikeDrive = clamp(snap, 0, 1.22);
    EXEC_PHASE_SCRATCH.flashIntensity = Math.sin(clamp(v / 0.72, 0, 1) * Math.PI);
    EXEC_PHASE_SCRATCH.shockScale = clamp(lerp(0.18, 1.0, shockSnap), 0.16, 1.22);
    EXEC_PHASE_SCRATCH.shockOpacity = smoothstep(0.05, 0.25, v);
    EXEC_PHASE_SCRATCH.debrisFrac = easeOutCubic(clamp((v - 0.12) / 0.88, 0, 1)) * 0.55;
    EXEC_PHASE_SCRATCH.surge = 1.0 - 0.12 * v;
    EXEC_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.72) {
    const h = (u - 0.38) / 0.34;
    const settle = smoothstep(0, 0.18, h);
    EXEC_PHASE_SCRATCH.u = u;
    EXEC_PHASE_SCRATCH.stage = 'hold';
    EXEC_PHASE_SCRATCH.lock = 1;
    EXEC_PHASE_SCRATCH.verdict = 1;
    EXEC_PHASE_SCRATCH.hold = h;
    EXEC_PHASE_SCRATCH.fade = 0;
    EXEC_PHASE_SCRATCH.reticleScale = 1.0 + 0.02 * Math.sin(t * 3.8 + phaseOffset);
    EXEC_PHASE_SCRATCH.strikeDrive = lerp(1.08, 1.0, settle);
    EXEC_PHASE_SCRATCH.flashIntensity = 0;
    EXEC_PHASE_SCRATCH.shockScale = lerp(1.08, 1.0, settle) + 0.025 * Math.sin(t * 4.4 + phaseOffset);
    EXEC_PHASE_SCRATCH.shockOpacity = 1.0;
    EXEC_PHASE_SCRATCH.debrisFrac = lerp(0.55, 0.82, h);
    EXEC_PHASE_SCRATCH.surge = 0.64 + 0.28 * hum;
    EXEC_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const f = (u - 0.72) / 0.28;
    const ease = smoothstep(0, 1, f);
    const vis = 1 - easeOutCubic(f);
    EXEC_PHASE_SCRATCH.u = u;
    EXEC_PHASE_SCRATCH.stage = 'fade';
    EXEC_PHASE_SCRATCH.lock = 1;
    EXEC_PHASE_SCRATCH.verdict = 1;
    EXEC_PHASE_SCRATCH.hold = 1;
    EXEC_PHASE_SCRATCH.fade = f;
    EXEC_PHASE_SCRATCH.reticleScale = lerp(1.0, 0.45, ease);
    EXEC_PHASE_SCRATCH.strikeDrive = lerp(1.0, 0.82, ease);
    EXEC_PHASE_SCRATCH.flashIntensity = 0;
    EXEC_PHASE_SCRATCH.shockScale = lerp(1.0, 1.24, easeOutCubic(f));
    EXEC_PHASE_SCRATCH.shockOpacity = clamp(vis, 0, 1);
    EXEC_PHASE_SCRATCH.debrisFrac = lerp(0.82, 1.0, easeOutCubic(f));
    EXEC_PHASE_SCRATCH.surge = lerp(0.72, 0.08, ease);
    EXEC_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return EXEC_PHASE_SCRATCH;
}

interface ExecutionBurstBuildCtx {
  readonly kind: ExecutionBurstKind;
  readonly spec: ExecutionBurstSpec;
  readonly reticleLayer: THREE.Group;
  readonly strikeLayer: THREE.Group;
  readonly debrisLayer: THREE.Group;
  readonly flashLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface ExecutionBurstSlot {
  readonly kind: ExecutionBurstKind;
  readonly spec: ExecutionBurstSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly execPivot: THREE.Group;
  readonly reticleLayer: THREE.Group;
  readonly strikeLayer: THREE.Group;
  readonly debrisLayer: THREE.Group;
  readonly flashLayer: THREE.Group;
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
  scaleFactor: number;
  yaw: number;
  roll: number;
  stage: ExecutionBurstStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Archetypes 1 & 2: Solar Verdict Cleave & Glacial Shatter Judgment
// (Spliced directly into Section 4 of src/render/executionBurstVfx.ts)
// ============================================================================

interface SgDebrisSeed {
  readonly angle: number;
  readonly rStart: number;
  readonly rEnd: number;
  readonly yStart: number;
  readonly yPeak: number;
  readonly yEnd: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly scale: number;
}

const SG_EMBER_SEEDS: readonly SgDebrisSeed[] = [
  { angle: 0.18, rStart: 0.32, rEnd: 2.32, yStart: 0.48, yPeak: 1.72, yEnd: 0.52, spinX: 6.4, spinY: 4.8, spinZ: 5.1, scale: 1.06 },
  { angle: 0.84, rStart: 0.28, rEnd: 2.08, yStart: 0.62, yPeak: 2.12, yEnd: 0.74, spinX: -5.8, spinY: 7.2, spinZ: -4.2, scale: 0.88 },
  { angle: 1.46, rStart: 0.36, rEnd: 2.46, yStart: 0.44, yPeak: 1.54, yEnd: 0.46, spinX: 7.1, spinY: -5.4, spinZ: 6.3, scale: 1.12 },
  { angle: 2.12, rStart: 0.30, rEnd: 1.98, yStart: 0.76, yPeak: 2.28, yEnd: 0.88, spinX: -6.2, spinY: -6.1, spinZ: 4.9, scale: 0.94 },
  { angle: 2.74, rStart: 0.34, rEnd: 2.38, yStart: 0.52, yPeak: 1.84, yEnd: 0.58, spinX: 5.5, spinY: 6.8, spinZ: -7.0, scale: 1.02 },
  { angle: 3.38, rStart: 0.26, rEnd: 2.16, yStart: 0.68, yPeak: 2.04, yEnd: 0.66, spinX: -7.4, spinY: 4.5, spinZ: 5.8, scale: 0.86 },
  { angle: 4.02, rStart: 0.38, rEnd: 2.52, yStart: 0.46, yPeak: 1.62, yEnd: 0.48, spinX: 6.0, spinY: -7.1, spinZ: -5.4, scale: 1.10 },
  { angle: 4.68, rStart: 0.30, rEnd: 2.04, yStart: 0.80, yPeak: 2.36, yEnd: 0.92, spinX: -5.1, spinY: -4.9, spinZ: 6.7, scale: 0.92 },
  { angle: 5.30, rStart: 0.34, rEnd: 2.28, yStart: 0.56, yPeak: 1.90, yEnd: 0.60, spinX: 7.6, spinY: 5.3, spinZ: -4.8, scale: 1.04 },
  { angle: 5.92, rStart: 0.28, rEnd: 2.18, yStart: 0.64, yPeak: 1.98, yEnd: 0.70, spinX: -6.8, spinY: 6.4, spinZ: 5.9, scale: 0.96 },
];

const SG_SPLINTER_SEEDS: readonly SgDebrisSeed[] = [
  { angle: 0.08, rStart: 0.58, rEnd: 2.56, yStart: 0.52, yPeak: 1.82, yEnd: 0.62, spinX: 8.2, spinY: 6.4, spinZ: 7.1, scale: 1.08 },
  { angle: 0.60, rStart: 0.52, rEnd: 2.24, yStart: 0.84, yPeak: 2.26, yEnd: 0.94, spinX: -7.4, spinY: 8.6, spinZ: -6.2, scale: 0.86 },
  { angle: 1.12, rStart: 0.64, rEnd: 2.68, yStart: 0.48, yPeak: 1.64, yEnd: 0.54, spinX: 9.0, spinY: -6.8, spinZ: 7.8, scale: 1.12 },
  { angle: 1.64, rStart: 0.56, rEnd: 2.38, yStart: 0.96, yPeak: 2.42, yEnd: 1.06, spinX: -8.1, spinY: -7.5, spinZ: 6.6, scale: 0.92 },
  { angle: 2.16, rStart: 0.60, rEnd: 2.52, yStart: 0.60, yPeak: 1.94, yEnd: 0.70, spinX: 7.2, spinY: 8.2, spinZ: -8.4, scale: 1.04 },
  { angle: 2.68, rStart: 0.50, rEnd: 2.18, yStart: 0.78, yPeak: 2.14, yEnd: 0.86, spinX: -8.8, spinY: 5.9, spinZ: 7.3, scale: 0.84 },
  { angle: 3.20, rStart: 0.66, rEnd: 2.72, yStart: 0.50, yPeak: 1.72, yEnd: 0.56, spinX: 7.6, spinY: -8.5, spinZ: -6.9, scale: 1.10 },
  { angle: 3.72, rStart: 0.54, rEnd: 2.32, yStart: 0.92, yPeak: 2.38, yEnd: 1.02, spinX: -6.9, spinY: -6.4, spinZ: 8.1, scale: 0.90 },
  { angle: 4.24, rStart: 0.62, rEnd: 2.60, yStart: 0.64, yPeak: 2.02, yEnd: 0.74, spinX: 8.6, spinY: 7.0, spinZ: -6.1, scale: 1.02 },
  { angle: 4.76, rStart: 0.52, rEnd: 2.26, yStart: 0.86, yPeak: 2.22, yEnd: 0.92, spinX: -7.9, spinY: 7.8, spinZ: 7.5, scale: 0.88 },
  { angle: 5.28, rStart: 0.64, rEnd: 2.64, yStart: 0.54, yPeak: 1.78, yEnd: 0.60, spinX: 8.4, spinY: -7.6, spinZ: 6.4, scale: 1.06 },
  { angle: 5.80, rStart: 0.56, rEnd: 2.40, yStart: 0.74, yPeak: 2.08, yEnd: 0.82, spinX: -7.2, spinY: -8.1, spinZ: -7.7, scale: 0.94 },
];

const SG_MONOLITH_HEIGHT_SCALES: readonly number[] = [1.06, 0.94, 1.02, 0.96, 1.08, 0.98];

function sgAddNamedMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function sgUpdateDebrisList(
  list: readonly THREE.Object3D[] | undefined,
  seeds: readonly SgDebrisSeed[],
  debrisFrac: number,
  visibility: number,
  t: number,
  phaseOffset: number,
  minCenterY: number,
): void {
  if (!list || list.length === 0) return;
  const f = clamp(debrisFrac, 0, 1);
  const arcLift = Math.sin(f * Math.PI);
  const fadeScale = clamp(visibility * 1.15, 0.15, 1.0);
  const n = Math.min(list.length, seeds.length);
  for (let i = 0; i < n; i++) {
    const obj = list[i];
    const seed = seeds[i];
    const rad = lerp(seed.rStart, seed.rEnd, f);
    const ang = seed.angle + f * 0.24 * (i % 2 === 0 ? 1 : -1);
    const baseLineY = lerp(seed.yStart, seed.yEnd, f);
    const yPos = Math.max(minCenterY, baseLineY + (seed.yPeak - baseLineY) * arcLift);
    obj.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
    const spinT = f * 1.55 + t * 0.45 + phaseOffset * 0.35 + i * 0.53;
    obj.rotation.set(seed.spinX * spinT, seed.spinY * spinT, seed.spinZ * spinT);
    const s = seed.scale * (0.45 + 0.55 * smoothstep(0.0, 0.16, f)) * fadeScale;
    obj.scale.set(s, s, s);
  }
}

// ----------------------------------------------------------------------------
// Archetype 1: Solar Verdict Cleave
// ----------------------------------------------------------------------------

function buildSolarVerdictCleaveSlot(ctx: ExecutionBurstBuildCtx): void {
  // 1. Floor Sun-Crest Reticle (yBase >= 0.024 so world minY >= 0.018 at scaleFactor = 0.45)
  const reticleDarkOuterGeo = ctx.trackGeo(
    buildExecRingGeo(1.46, 1.74, 0.005, 48, { yBase: 0.024 }),
  );
  sgAddNamedMesh(ctx.reticleLayer, reticleDarkOuterGeo, ctx.darkCoreMat, 'sg_reticle_dark_outer');

  const reticleSunCrestGeo = ctx.trackGeo(
    buildExecRingGeo(1.50, 1.66, 0.014, 48, {
      yBase: 0.030,
      scallopFreq: 12,
      scallopAmp: 0.06,
      innerScallopAmp: -0.02,
      bevelRatio: 0.18,
      shade: {
        baseHex: 0x9a6d20,
        rimHex: 0xd99b2e,
        aoStrength: 0.26,
        metallicSpec: 0.56,
      },
    }),
  );
  sgAddNamedMesh(ctx.reticleLayer, reticleSunCrestGeo, ctx.shadedMat, 'sg_reticle_sun_crest');

  const reticleDarkInnerGeo = ctx.trackGeo(
    buildExecRingGeo(0.89, 1.05, 0.004, 36, { yBase: 0.025 }),
  );
  sgAddNamedMesh(ctx.reticleLayer, reticleDarkInnerGeo, ctx.darkCoreMat, 'sg_reticle_dark_inner');

  const reticleInnerRingGeo = ctx.trackGeo(
    buildExecRingGeo(0.92, 1.02, 0.010, 36, { yBase: 0.031 }),
  );
  sgAddNamedMesh(ctx.reticleLayer, reticleInnerRingGeo, ctx.primaryMat, 'sg_reticle_inner_ring');

  const reticleCompassGeo = ctx.trackGeo(
    buildExecRingGeo(1.22, 1.28, 0.006, 36, {
      yBase: 0.028,
      scallopFreq: 8,
      scallopAmp: 0.022,
    }),
  );
  sgAddNamedMesh(ctx.reticleLayer, reticleCompassGeo, ctx.secondaryMat, 'sg_reticle_compass_ring');

  const chevronGeo = ctx.trackGeo(
    buildExecFinGeo(0.46, 0.092, 0.014, 6, {
      taperStart: 0.24,
      shade: {
        baseHex: 0x8f621a,
        rimHex: 0xe0a636,
        aoStrength: 0.24,
        metallicSpec: 0.58,
      },
    }),
  );
  const chevronRibGeo = ctx.trackGeo(
    buildExecFinGeo(0.32, 0.028, 0.008, 4, { taperStart: 0.20 }),
  );
  const sunChevrons: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i * TAU) / 8;
    const chevGroup = new THREE.Group();
    chevGroup.name = `sg_sun_chevron_group_${i}`;
    chevGroup.rotation.order = 'YXZ';
    chevGroup.rotation.y = -ang;
    chevGroup.position.set(Math.cos(ang) * 1.62, 0.044, Math.sin(ang) * 1.62);

    const blade = sgAddNamedMesh(chevGroup, chevronGeo, ctx.shadedMat, `sg_sun_chevron_blade_${i}`);
    blade.rotation.x = Math.PI * 0.5;

    if (i % 2 === 0) {
      const rib = sgAddNamedMesh(chevGroup, chevronRibGeo, ctx.primaryMat, `sg_sun_chevron_rib_${i}`);
      rib.rotation.x = Math.PI * 0.5;
      rib.position.set(0.08, 0.012, 0);
    }

    ctx.reticleLayer.add(chevGroup);
    sunChevrons.push(chevGroup);
  }
  ctx.partLists.sg_sun_chevrons = sunChevrons;

  // 2. Rising Laurel-Gold Shock-Ring (dark-core framed + grazing-Fresnel hollow halo cylinder)
  const laurelShockGroup = new THREE.Group();
  laurelShockGroup.name = 'sg_laurel_shock_group';
  ctx.strikeLayer.add(laurelShockGroup);
  ctx.parts.sg_laurel_shock_group = laurelShockGroup;

  const laurelDarkGeo = ctx.trackGeo(
    buildExecRingGeo(1.16, 1.44, 0.008, 44, { yBase: 0.044 }),
  );
  sgAddNamedMesh(laurelShockGroup, laurelDarkGeo, ctx.darkCoreMat, 'sg_laurel_shock_dark');

  const laurelOuterGeo = ctx.trackGeo(
    buildExecRingGeo(1.24, 1.38, 0.018, 48, {
      yBase: 0.052,
      scallopFreq: 16,
      scallopAmp: 0.055,
      innerScallopAmp: -0.02,
    }),
  );
  sgAddNamedMesh(laurelShockGroup, laurelOuterGeo, ctx.primaryMat, 'sg_laurel_shock_outer');

  const laurelInnerGeo = ctx.trackGeo(
    buildExecRingGeo(1.14, 1.22, 0.014, 40, {
      yBase: 0.056,
      scallopFreq: 8,
      scallopAmp: 0.024,
    }),
  );
  sgAddNamedMesh(laurelShockGroup, laurelInnerGeo, ctx.secondaryMat, 'sg_laurel_shock_inner');

  const laurelHaloGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.06, rx: 1.22, rz: 1.22 },
        { y: 0.34, rx: 1.30, rz: 1.30 },
        { y: 0.72, rx: 1.42, rz: 1.42 },
        { y: 1.08, rx: 1.54, rz: 1.54 },
      ],
      28,
      0x8c5f18,
      0xdca234,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );
  sgAddNamedMesh(laurelShockGroup, laurelHaloGeo, ctx.auraMat, 'sg_laurel_halo_cylinder');

  // 3. Towering Beveled Solar Verdict Greatsword (point-down: local y = 0 tip -> y = 3.68m pommel)
  const verdictSword = new THREE.Group();
  verdictSword.name = 'sg_verdict_sword';
  ctx.strikeLayer.add(verdictSword);
  ctx.parts.sg_verdict_sword = verdictSword;

  const bladeGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.00, rx: 0.008, rz: 0.005 },
        { y: 0.28, rx: 0.138, rz: 0.036 },
        { y: 0.80, rx: 0.198, rz: 0.052 },
        { y: 1.55, rx: 0.238, rz: 0.062 },
        { y: 2.16, rx: 0.272, rz: 0.072 },
        { y: 2.46, rx: 0.220, rz: 0.076 },
      ],
      4,
      0x3a2510,
      0xc88a24,
      { flatFacet: true, aoStrength: 0.28, metallicSpec: 0.62 },
    ),
  );
  sgAddNamedMesh(verdictSword, bladeGeo, ctx.shadedMat, 'sg_sword_blade');

  const spineGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.34, rx: 0.020, rz: 0.044 },
        { y: 0.90, rx: 0.052, rz: 0.066 },
        { y: 1.75, rx: 0.064, rz: 0.078 },
        { y: 2.38, rx: 0.056, rz: 0.082 },
      ],
      4,
      0x1a0e06,
      0x402410,
      { bakeColor: false },
    ),
  );
  sgAddNamedMesh(verdictSword, spineGeo, ctx.darkCoreMat, 'sg_sword_dark_spine');

  const fullerGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.42, rx: 0.010, rz: 0.052 },
        { y: 0.96, rx: 0.026, rz: 0.074 },
        { y: 1.78, rx: 0.034, rz: 0.086 },
        { y: 2.32, rx: 0.024, rz: 0.088 },
      ],
      4,
      0xdaa028,
      0xffd060,
      { bakeColor: false },
    ),
  );
  sgAddNamedMesh(verdictSword, fullerGeo, ctx.primaryMat, 'sg_sword_solar_fuller');

  const bossGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 2.44, rx: 0.20, rz: 0.095, ridgeAmp: 0.08, ridgeFreq: 8 },
        { y: 2.58, rx: 0.29, rz: 0.132, ridgeAmp: 0.14, ridgeFreq: 8 },
        { y: 2.72, rx: 0.18, rz: 0.090, ridgeAmp: 0.08, ridgeFreq: 8 },
      ],
      8,
      0x8c5f18,
      0xdca234,
      { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.64 },
    ),
  );
  sgAddNamedMesh(verdictSword, bossGeo, ctx.shadedMat, 'sg_sword_crossguard_boss');

  const bossGemGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 2.49, rx: 0.012, rz: 0.012 },
        { y: 2.58, rx: 0.088, rz: 0.148 },
        { y: 2.67, rx: 0.012, rz: 0.012 },
      ],
      6,
      0xdaa028,
      0xffd060,
      { bakeColor: false, flatFacet: true },
    ),
  );
  sgAddNamedMesh(verdictSword, bossGemGeo, ctx.primaryMat, 'sg_sword_boss_gem');

  const quillonGeo = ctx.trackGeo(
    buildExecFinGeo(0.76, 0.124, 0.052, 8, {
      archY: 0.14,
      taperStart: 0.28,
      shade: {
        baseHex: 0x8c5f18,
        rimHex: 0xdca234,
        aoStrength: 0.24,
        metallicSpec: 0.62,
      },
    }),
  );
  const quillonR = sgAddNamedMesh(verdictSword, quillonGeo, ctx.shadedMat, 'sg_sword_quillon_right');
  quillonR.position.set(0.14, 2.58, 0);
  quillonR.rotation.z = 0.24;

  const quillonL = sgAddNamedMesh(verdictSword, quillonGeo, ctx.shadedMat, 'sg_sword_quillon_left');
  quillonL.position.set(-0.14, 2.58, 0);
  quillonL.rotation.order = 'YXZ';
  quillonL.rotation.y = Math.PI;
  quillonL.rotation.z = 0.24;

  const barbGeo = ctx.trackGeo(
    buildExecFinGeo(0.42, 0.054, 0.028, 6, { archY: -0.06, taperStart: 0.25 }),
  );
  const barbR = sgAddNamedMesh(verdictSword, barbGeo, ctx.secondaryMat, 'sg_sword_wing_barb_right');
  barbR.position.set(0.20, 2.50, 0);
  barbR.rotation.z = -0.32;

  const barbL = sgAddNamedMesh(verdictSword, barbGeo, ctx.secondaryMat, 'sg_sword_wing_barb_left');
  barbL.position.set(-0.20, 2.50, 0);
  barbL.rotation.order = 'YXZ';
  barbL.rotation.y = Math.PI;
  barbL.rotation.z = -0.32;

  const gripGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 2.72, rx: 0.082, rz: 0.068, ridgeAmp: 0.08, ridgeFreq: 8 },
        { y: 2.86, rx: 0.058, rz: 0.050 },
        { y: 2.98, rx: 0.076, rz: 0.064, ridgeAmp: 0.10, ridgeFreq: 8 },
        { y: 3.12, rx: 0.056, rz: 0.048 },
        { y: 3.24, rx: 0.074, rz: 0.062, ridgeAmp: 0.10, ridgeFreq: 8 },
        { y: 3.36, rx: 0.088, rz: 0.076 },
      ],
      8,
      0x3b2210,
      0xb87e28,
      { aoStrength: 0.30, metallicSpec: 0.48 },
    ),
  );
  sgAddNamedMesh(verdictSword, gripGeo, ctx.shadedMat, 'sg_sword_fluted_grip');

  const pommelCollarGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 3.34, rx: 0.095, rz: 0.082 },
        { y: 3.43, rx: 0.132, rz: 0.112, ridgeAmp: 0.14, ridgeFreq: 6 },
        { y: 3.48, rx: 0.090, rz: 0.080 },
      ],
      6,
      0x8c5f18,
      0xdca234,
      { flatFacet: true, metallicSpec: 0.62 },
    ),
  );
  sgAddNamedMesh(verdictSword, pommelCollarGeo, ctx.shadedMat, 'sg_sword_pommel_collar');

  const pommelCrystalGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 3.44, rx: 0.022, rz: 0.022 },
        { y: 3.55, rx: 0.118, rz: 0.118 },
        { y: 3.68, rx: 0.008, rz: 0.008 },
      ],
      6,
      0xdaa028,
      0xffd060,
      { bakeColor: false, flatFacet: true },
    ),
  );
  sgAddNamedMesh(verdictSword, pommelCrystalGeo, ctx.primaryMat, 'sg_sword_pommel_crystal');

  const sheathGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.14, rx: 0.15, rz: 0.085 },
        { y: 0.78, rx: 0.28, rz: 0.125 },
        { y: 1.65, rx: 0.34, rz: 0.150 },
        { y: 2.38, rx: 0.31, rz: 0.142 },
      ],
      12,
      0x8c5f18,
      0xdca234,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );
  sgAddNamedMesh(verdictSword, sheathGeo, ctx.auraMat, 'sg_sword_aura_sheath');

  // 4. Twin Intersecting Horizontal + Vertical Golden Judgment Cross-Arcs (centered at y = 1.60)
  const crossArcs = new THREE.Group();
  crossArcs.name = 'sg_cross_arcs';
  crossArcs.position.set(0, 1.60, 0);
  ctx.strikeLayer.add(crossArcs);
  ctx.parts.sg_cross_arcs = crossArcs;

  const arcCoreGeo = ctx.trackGeo(
    buildExecFinGeo(2.02, 0.072, 0.036, 12, { symmetric: true, archY: 0.15, sweepZ: 0.18 }),
  );
  const arcPrimaryGeo = ctx.trackGeo(
    buildExecFinGeo(2.12, 0.112, 0.024, 12, { symmetric: true, archY: 0.16, sweepZ: 0.20 }),
  );
  const arcRimGeo = ctx.trackGeo(
    buildExecFinGeo(2.18, 0.050, 0.018, 12, { symmetric: true, archY: 0.21, sweepZ: 0.24 }),
  );

  const crossArcH = new THREE.Group();
  crossArcH.name = 'sg_cross_arc_horizontal';
  sgAddNamedMesh(crossArcH, arcCoreGeo, ctx.darkCoreMat, 'sg_cross_h_core');
  sgAddNamedMesh(crossArcH, arcPrimaryGeo, ctx.primaryMat, 'sg_cross_h_primary');
  sgAddNamedMesh(crossArcH, arcRimGeo, ctx.secondaryMat, 'sg_cross_h_rim');
  crossArcs.add(crossArcH);

  const crossArcV = new THREE.Group();
  crossArcV.name = 'sg_cross_arc_vertical';
  crossArcV.rotation.order = 'YXZ';
  crossArcV.rotation.z = Math.PI * 0.5;
  crossArcV.rotation.y = 0.14;
  crossArcV.scale.set(0.95, 0.95, 0.95);
  sgAddNamedMesh(crossArcV, arcCoreGeo, ctx.darkCoreMat, 'sg_cross_v_core');
  sgAddNamedMesh(crossArcV, arcPrimaryGeo, ctx.primaryMat, 'sg_cross_v_primary');
  sgAddNamedMesh(crossArcV, arcRimGeo, ctx.secondaryMat, 'sg_cross_v_rim');
  crossArcs.add(crossArcV);

  // 5. Hit-Stop Flash Cross (centered at y = 1.56)
  const flashCross = new THREE.Group();
  flashCross.name = 'sg_flash_cross';
  flashCross.position.set(0, 1.56, 0);
  ctx.flashLayer.add(flashCross);
  ctx.parts.sg_flash_cross = flashCross;

  const flashRayMainGeo = ctx.trackGeo(
    buildExecFinGeo(2.12, 0.105, 0.020, 8, { symmetric: true }),
  );
  const flashRayDiagGeo = ctx.trackGeo(
    buildExecFinGeo(1.38, 0.052, 0.015, 6, { symmetric: true }),
  );
  const flashCoreGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.17, rx: 0.008, rz: 0.008 },
        { y: 0.0, rx: 0.16, rz: 0.16 },
        { y: 0.17, rx: 0.008, rz: 0.008 },
      ],
      6,
      0xdaa028,
      0xffd060,
      { bakeColor: false, flatFacet: true },
    ),
  );

  sgAddNamedMesh(flashCross, flashRayMainGeo, ctx.primaryMat, 'sg_flash_ray_horizontal');
  const flashRayV = sgAddNamedMesh(flashCross, flashRayMainGeo, ctx.primaryMat, 'sg_flash_ray_vertical');
  flashRayV.rotation.z = Math.PI * 0.5;
  const flashDiagA = sgAddNamedMesh(flashCross, flashRayDiagGeo, ctx.secondaryMat, 'sg_flash_ray_diag_a');
  flashDiagA.rotation.z = Math.PI * 0.25;
  const flashDiagB = sgAddNamedMesh(flashCross, flashRayDiagGeo, ctx.secondaryMat, 'sg_flash_ray_diag_b');
  flashDiagB.rotation.z = -Math.PI * 0.25;
  sgAddNamedMesh(flashCross, flashCoreGeo, ctx.primaryMat, 'sg_flash_star_core');

  // 6. 10 Tumbling Ember Shards
  const emberShadedGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.10, rx: 0.008, rz: 0.008 },
        { y: -0.02, rx: 0.068, rz: 0.048, twist: 0.15 },
        { y: 0.04, rx: 0.054, rz: 0.040, twist: 0.30 },
        { y: 0.105, rx: 0.006, rz: 0.006 },
      ],
      5,
      0x3b1f10,
      0xe68424,
      { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.54 },
    ),
  );
  const emberGlowGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.095, rx: 0.006, rz: 0.006 },
        { y: 0.0, rx: 0.058, rz: 0.046 },
        { y: 0.095, rx: 0.006, rz: 0.006 },
      ],
      5,
      0xd98a1e,
      0xffbe48,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const emberShards: THREE.Object3D[] = [];
  for (let i = 0; i < SG_EMBER_SEEDS.length; i++) {
    const isShaded = i % 5 < 3;
    const mat = isShaded ? ctx.shadedMat : (i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    const geo = isShaded ? emberShadedGeo : emberGlowGeo;
    const shard = sgAddNamedMesh(ctx.debrisLayer, geo, mat, `sg_ember_shard_${i}`);
    emberShards.push(shard);
  }
  ctx.partLists.sg_ember_shards = emberShards;
}

function animateSolarVerdictCleave(
  slot: ExecutionBurstSlot,
  ph: ExecutionBurstPhaseState,
  t: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);
  const overshoot = Math.max(0, ph.strikeDrive - 1.0);

  // Material opacity & clamped HDR color pulse (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.12 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.82 + 0.12 * ph.surge), 0, 0.95);

  const pGain = 0.86 + 0.16 * ph.surge + 0.10 * ph.flashIntensity;
  const sGain = 0.84 + 0.16 * ph.surge + 0.08 * ph.flashIntensity;
  setExecHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.68,
  );
  setExecHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.68,
  );

  // Floor Sun-Crest Reticle: scale.y MUST remain 1.0 ALWAYS!
  const retS = ph.reticleScale;
  slot.reticleLayer.scale.set(retS, 1.0, retS);
  slot.reticleLayer.rotation.y = t * 0.36 + slot.phaseOffset * 0.25;

  // Towering Solar Verdict Greatsword
  const sword = slot.parts.sg_verdict_sword;
  if (sword) {
    if (ph.stage === 'lock') {
      const a = easeOutCubic(ph.lock);
      const tremor = 0.022 * ph.lock * Math.sin(t * 42.0 + slot.phaseOffset);
      sword.position.set(tremor, lerp(2.38, 2.15, a), tremor * 0.6);
      sword.rotation.set(0, t * 0.45, 0);
      const ls = lerp(0.82, 0.96, a);
      sword.scale.set(ls, ls, ls);
    } else if (ph.stage === 'verdict') {
      const plunge = clamp(ph.strikeDrive, 0, 1.0);
      const swordY = Math.max(0.12, lerp(2.15, 0.12, easeOutCubic(plunge)));
      const impactScale = 1.0 + overshoot * 1.24;
      sword.position.set(0, swordY, 0);
      sword.rotation.set(0, 0.12 * (1 - plunge), 0);
      sword.scale.set(impactScale, impactScale, impactScale);
    } else if (ph.stage === 'hold') {
      const pulse = 1.0 + 0.025 * Math.sin(t * 6.0 + slot.phaseOffset);
      sword.position.set(0, 0.12, 0);
      sword.rotation.set(0, 0.06 * Math.sin(t * 1.8 + slot.phaseOffset), 0);
      sword.scale.set(pulse, 1.0 + 0.015 * (pulse - 1.0), pulse);
    } else {
      const easeF = easeOutCubic(ph.fade);
      const liftY = lerp(0.12, 0.82, easeF);
      const xz = lerp(1.0, 0.56, easeF);
      const sy = lerp(1.0, 1.08, easeF);
      sword.position.set(0, liftY, 0);
      sword.rotation.set(0, easeF * 0.42, 0);
      sword.scale.set(xz, sy, xz);
    }
  }

  // Rising Laurel-Gold Shock-Ring
  const laurel = slot.parts.sg_laurel_shock_group;
  if (laurel) {
    const showShock = ph.shockOpacity > 0.01 && ph.stage !== 'lock';
    laurel.visible = showShock;
    if (showShock) {
      const shockXZ = ph.shockScale * (1.0 + overshoot * 0.48);
      const riseY =
        ph.stage === 'verdict'
          ? lerp(0.0, 0.06, ph.verdict)
          : ph.stage === 'hold'
            ? lerp(0.06, 0.16, ph.hold)
            : lerp(0.16, 0.42, easeOutCubic(ph.fade));
      laurel.position.set(0, riseY, 0);
      laurel.rotation.y = -t * 0.55 + slot.phaseOffset;
      laurel.scale.set(shockXZ, 1.0, shockXZ);
    }
  }

  // Twin Intersecting Golden Judgment Cross-Arcs
  const crossArcs = slot.parts.sg_cross_arcs;
  if (crossArcs) {
    const showCross = ph.stage !== 'lock' && ph.strikeDrive > 0.06;
    crossArcs.visible = showCross;
    if (showCross) {
      let cScale: number;
      if (ph.stage === 'verdict') {
        cScale = lerp(0.28, 1.0, clamp(ph.strikeDrive, 0, 1)) * (1.0 + overshoot * 1.32);
      } else if (ph.stage === 'hold') {
        cScale = lerp(1.04, 0.92, smoothstep(0, 0.25, ph.hold)) + 0.025 * Math.sin(t * 4.6 + slot.phaseOffset);
      } else {
        cScale = lerp(0.92, 1.18, easeOutCubic(ph.fade));
      }
      const thinScale = ph.stage === 'fade' ? lerp(1.0, 0.42, ph.fade) : 1.0;
      crossArcs.position.set(0, 1.60, 0);
      crossArcs.rotation.set(0, 0.18 * Math.sin(t * 2.2 + slot.phaseOffset), slot.roll);
      crossArcs.scale.set(cScale, cScale * thinScale, cScale);
    }
  }

  // Razor Hit-Stop Flash Cross
  const flashOn = ph.flashIntensity >= 0.01;
  slot.flashLayer.visible = flashOn;
  const flashCross = slot.parts.sg_flash_cross;
  if (flashCross && flashOn) {
    const fs = 0.42 + 0.82 * ph.flashIntensity;
    flashCross.position.set(0, 1.56, 0);
    flashCross.rotation.set(0, 0, slot.roll + 0.16 * (1 - ph.flashIntensity));
    flashCross.scale.set(fs, fs, fs);
  }

  // 10 Tumbling Ember Shards (min center Y = 0.38 -> world minY >= 0.18m)
  const showDebris = ph.debrisFrac > 0.005 && vis > 0.01;
  slot.debrisLayer.visible = showDebris;
  if (showDebris) {
    sgUpdateDebrisList(
      slot.partLists.sg_ember_shards,
      SG_EMBER_SEEDS,
      ph.debrisFrac,
      vis,
      t,
      slot.phaseOffset,
      0.38,
    );
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: Glacial Shatter Judgment
// ----------------------------------------------------------------------------

function buildGlacialShatterJudgmentSlot(ctx: ExecutionBurstBuildCtx): void {
  // 1. Floor Frost-Hex Reticle (yBase >= 0.024, scale.y === 1.0 ALWAYS)
  const hexDarkOuterGeo = ctx.trackGeo(
    buildExecRingGeo(1.40, 1.68, 0.005, 6, { yBase: 0.024 }),
  );
  sgAddNamedMesh(ctx.reticleLayer, hexDarkOuterGeo, ctx.darkCoreMat, 'gl_reticle_dark_hex');

  const hexBezelGeo = ctx.trackGeo(
    buildExecRingGeo(1.46, 1.60, 0.014, 6, {
      yBase: 0.030,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x1b467a,
        rimHex: 0x52a8e8,
        aoStrength: 0.26,
        metallicSpec: 0.58,
      },
    }),
  );
  sgAddNamedMesh(ctx.reticleLayer, hexBezelGeo, ctx.shadedMat, 'gl_reticle_sapphire_hex');

  const hexInnerDarkGeo = ctx.trackGeo(
    buildExecRingGeo(0.81, 0.97, 0.004, 6, { yBase: 0.025 }),
  );
  sgAddNamedMesh(ctx.reticleLayer, hexInnerDarkGeo, ctx.darkCoreMat, 'gl_reticle_inner_dark_hex');

  const hexInnerRuneGeo = ctx.trackGeo(
    buildExecRingGeo(0.84, 0.94, 0.010, 6, { yBase: 0.031 }),
  );
  sgAddNamedMesh(ctx.reticleLayer, hexInnerRuneGeo, ctx.primaryMat, 'gl_reticle_inner_rune_hex');

  const hexStarMidGeo = ctx.trackGeo(
    buildExecRingGeo(1.14, 1.21, 0.006, 6, { yBase: 0.028 }),
  );
  const hexStarMid = sgAddNamedMesh(ctx.reticleLayer, hexStarMidGeo, ctx.secondaryMat, 'gl_reticle_mid_star_hex');
  hexStarMid.rotation.y = Math.PI / 6;

  const spearTickGeo = ctx.trackGeo(
    buildExecFinGeo(0.48, 0.080, 0.014, 6, {
      taperStart: 0.22,
      shade: {
        baseHex: 0x1c4b85,
        rimHex: 0x6ec8f7,
        aoStrength: 0.22,
        metallicSpec: 0.62,
      },
    }),
  );
  const spearTickVeinGeo = ctx.trackGeo(
    buildExecFinGeo(0.30, 0.024, 0.008, 4, { taperStart: 0.18 }),
  );
  const spearTicks: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i * TAU) / 6;
    const tickGroup = new THREE.Group();
    tickGroup.name = `gl_hex_spear_tick_group_${i}`;
    tickGroup.rotation.order = 'YXZ';
    tickGroup.rotation.y = -ang;
    tickGroup.position.set(Math.cos(ang) * 1.56, 0.044, Math.sin(ang) * 1.56);

    const blade = sgAddNamedMesh(tickGroup, spearTickGeo, ctx.shadedMat, `gl_hex_spear_tick_blade_${i}`);
    blade.rotation.x = Math.PI * 0.5;

    const vein = sgAddNamedMesh(tickGroup, spearTickVeinGeo, ctx.primaryMat, `gl_hex_spear_tick_vein_${i}`);
    vein.rotation.x = Math.PI * 0.5;
    vein.position.set(0.06, 0.012, 0);

    ctx.reticleLayer.add(tickGroup);
    spearTicks.push(tickGroup);
  }
  ctx.partLists.gl_hex_spear_ticks = spearTicks;

  // 2. Razor Frost-Hex Shockwave (concentric dark-core + bright cyan-sapphire hex shock-rings)
  const hexShock = new THREE.Group();
  hexShock.name = 'gl_hex_shock';
  ctx.strikeLayer.add(hexShock);
  ctx.parts.gl_hex_shock = hexShock;

  const hexShockDarkGeo = ctx.trackGeo(
    buildExecRingGeo(1.10, 1.38, 0.007, 6, { yBase: 0.044 }),
  );
  sgAddNamedMesh(hexShock, hexShockDarkGeo, ctx.darkCoreMat, 'gl_hex_shock_dark');

  const hexShockPrimaryGeo = ctx.trackGeo(
    buildExecRingGeo(1.16, 1.30, 0.016, 6, { yBase: 0.050 }),
  );
  sgAddNamedMesh(hexShock, hexShockPrimaryGeo, ctx.primaryMat, 'gl_hex_shock_primary');

  const hexShockSecondaryGeo = ctx.trackGeo(
    buildExecRingGeo(1.06, 1.14, 0.012, 6, { yBase: 0.054 }),
  );
  const hexShockSec = sgAddNamedMesh(hexShock, hexShockSecondaryGeo, ctx.secondaryMat, 'gl_hex_shock_secondary');
  hexShockSec.rotation.y = Math.PI / 6;

  // 3. 6 Tall Faceted Royal-Sapphire Crystal Monolith Shards (local y = 0 tapered root -> 2.35m apex)
  const monolithBodyGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.00, rx: 0.068, rz: 0.062 },
        { y: 0.34, rx: 0.205, rz: 0.175, twist: 0.08 },
        { y: 0.96, rx: 0.255, rz: 0.215, xOffset: 0.020, twist: 0.14 },
        { y: 1.58, rx: 0.210, rz: 0.180, xOffset: -0.020, twist: 0.18 },
        { y: 2.02, rx: 0.120, rz: 0.105, xOffset: 0.015, twist: 0.22 },
        { y: 2.35, rx: 0.010, rz: 0.010 },
      ],
      5,
      0x1a4b8c,
      0x68c4f5,
      { flatFacet: true, aoStrength: 0.26, metallicSpec: 0.64 },
    ),
  );

  const monolithCoreGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.28, rx: 0.055, rz: 0.052, xOffset: -0.085 },
        { y: 1.02, rx: 0.095, rz: 0.082, xOffset: -0.105 },
        { y: 1.72, rx: 0.070, rz: 0.062, xOffset: -0.085 },
        { y: 2.05, rx: 0.012, rz: 0.012, xOffset: -0.040 },
      ],
      5,
      0x0d2148,
      0x1a4b8c,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const monolithVeinGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.24, rx: 0.014, rz: 0.014, xOffset: -0.13 },
        { y: 0.95, rx: 0.036, rz: 0.028, xOffset: -0.185 },
        { y: 1.66, rx: 0.028, rz: 0.022, xOffset: -0.155 },
        { y: 2.24, rx: 0.008, rz: 0.008, xOffset: -0.025 },
      ],
      4,
      0x34c6ff,
      0x88e6ff,
      { bakeColor: false },
    ),
  );

  const monolithSpurGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.00, rx: 0.032, rz: 0.028 },
        { y: 0.36, rx: 0.092, rz: 0.076 },
        { y: 0.88, rx: 0.008, rz: 0.008 },
      ],
      5,
      0x18417c,
      0x5ec0f2,
      { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.62 },
    ),
  );

  const monoliths: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const mGroup = new THREE.Group();
    mGroup.name = `gl_monolith_${i}`;
    mGroup.rotation.order = 'YXZ';

    sgAddNamedMesh(mGroup, monolithBodyGeo, ctx.shadedMat, `gl_monolith_body_${i}`);
    sgAddNamedMesh(mGroup, monolithCoreGeo, ctx.darkCoreMat, `gl_monolith_core_${i}`);
    sgAddNamedMesh(mGroup, monolithVeinGeo, ctx.primaryMat, `gl_monolith_vein_${i}`);

    if (i % 2 === 0) {
      const spur = sgAddNamedMesh(mGroup, monolithSpurGeo, ctx.shadedMat, `gl_monolith_spur_${i}`);
      spur.position.set(0.14, 0.42, 0.05);
      spur.rotation.z = -0.34;
    }

    ctx.strikeLayer.add(mGroup);
    monoliths.push(mGroup);
  }
  ctx.partLists.gl_monoliths = monoliths;

  // 4. Translucent Crystalline Prism Cage Sheath (open-ended Fresnel-rim sapphire veil)
  const prismCage = new THREE.Group();
  prismCage.name = 'gl_prism_cage';
  ctx.strikeLayer.add(prismCage);
  ctx.parts.gl_prism_cage = prismCage;

  const prismShellGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.08, rx: 0.92, rz: 0.92 },
        { y: 0.85, rx: 1.04, rz: 1.04 },
        { y: 1.75, rx: 0.96, rz: 0.96 },
        { y: 2.28, rx: 0.72, rz: 0.72 },
      ],
      6,
      0x1a4b8c,
      0x68c4f5,
      { capTop: false, capBottom: false, bakeColor: false, flatFacet: true },
    ),
  );
  sgAddNamedMesh(prismCage, prismShellGeo, ctx.auraMat, 'gl_prism_cage_shell');

  const prismCrownGeo = ctx.trackGeo(
    buildExecRingGeo(0.68, 0.78, 0.022, 6, { yBase: 2.22 }),
  );
  sgAddNamedMesh(prismCage, prismCrownGeo, ctx.secondaryMat, 'gl_prism_cage_crown');

  // 5. Hit-Stop Glacial Shatter Flash Star (centered at y = 1.38)
  const flashStar = new THREE.Group();
  flashStar.name = 'gl_flash_star';
  flashStar.position.set(0, 1.38, 0);
  ctx.flashLayer.add(flashStar);
  ctx.parts.gl_flash_star = flashStar;

  const frostSpikeMainGeo = ctx.trackGeo(
    buildExecFinGeo(1.96, 0.090, 0.018, 8, { symmetric: true }),
  );
  const frostSpikeSubGeo = ctx.trackGeo(
    buildExecFinGeo(1.36, 0.052, 0.014, 6, { symmetric: true }),
  );
  const frostFlashCoreGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.18, rx: 0.008, rz: 0.008 },
        { y: 0.0, rx: 0.16, rz: 0.16 },
        { y: 0.18, rx: 0.008, rz: 0.008 },
      ],
      6,
      0x34c6ff,
      0x88e6ff,
      { bakeColor: false, flatFacet: true },
    ),
  );

  for (let i = 0; i < 3; i++) {
    const spikeMain = sgAddNamedMesh(flashStar, frostSpikeMainGeo, ctx.primaryMat, `gl_flash_spike_main_${i}`);
    spikeMain.rotation.z = (i * Math.PI) / 3;
    const spikeSub = sgAddNamedMesh(flashStar, frostSpikeSubGeo, ctx.secondaryMat, `gl_flash_spike_sub_${i}`);
    spikeSub.rotation.z = (i * Math.PI) / 3 + Math.PI / 6;
  }
  sgAddNamedMesh(flashStar, frostFlashCoreGeo, ctx.primaryMat, 'gl_flash_star_core');

  // 6. 12 Tumbling Octahedral Diamond Splinters
  const diamondShadedGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.105, rx: 0.006, rz: 0.006 },
        { y: 0.0, rx: 0.072, rz: 0.072 },
        { y: 0.105, rx: 0.006, rz: 0.006 },
      ],
      4,
      0x1e5399,
      0x7ad4ff,
      { flatFacet: true, aoStrength: 0.20, metallicSpec: 0.70 },
    ),
  );
  const diamondGlowGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.098, rx: 0.006, rz: 0.006 },
        { y: 0.0, rx: 0.066, rz: 0.066 },
        { y: 0.098, rx: 0.006, rz: 0.006 },
      ],
      4,
      0x34c6ff,
      0x88e6ff,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SPLINTER_SEEDS.length; i++) {
    const mod = i % 6;
    const isShaded = mod < 3;
    const mat = isShaded ? ctx.shadedMat : (mod === 5 ? ctx.secondaryMat : ctx.primaryMat);
    const geo = isShaded ? diamondShadedGeo : diamondGlowGeo;
    const diamond = sgAddNamedMesh(ctx.debrisLayer, geo, mat, `gl_diamond_splinter_${i}`);
    splinters.push(diamond);
  }
  ctx.partLists.gl_diamond_splinters = splinters;
}

function animateGlacialShatterJudgment(
  slot: ExecutionBurstSlot,
  ph: ExecutionBurstPhaseState,
  t: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);
  const overshoot = Math.max(0, ph.strikeDrive - 1.0);

  // Material opacity & clamped HDR color pulse (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.12 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.82 + 0.12 * ph.surge), 0, 0.95);

  const pGain = 0.86 + 0.16 * ph.surge + 0.10 * ph.flashIntensity;
  const sGain = 0.84 + 0.16 * ph.surge + 0.08 * ph.flashIntensity;
  setExecHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.68,
  );
  setExecHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.68,
  );

  // Floor Frost-Hex Reticle: scale.y MUST remain 1.0 ALWAYS!
  const retS = ph.reticleScale;
  slot.reticleLayer.scale.set(retS, 1.0, retS);
  slot.reticleLayer.rotation.y = -t * 0.28 + slot.phaseOffset * 0.22;

  // 6 Faceted Royal-Sapphire Crystal Monolith Shards (Implosion Lock -> Explosive Shattering Bloom!)
  const monoliths = slot.partLists.gl_monoliths;
  let cageScaleXZ = 1.0;
  let cageScaleY = 1.0;
  let cagePosY = 0.0;
  let cageSpinY = slot.roll * 0.25 + t * 0.24;

  if (monoliths && monoliths.length > 0) {
    let radius: number;
    let outTilt: number; // positive tilts top radially OUTWARD (rz = -outTilt), negative tilts INWARD
    let baseY: number;
    let mScale: number;

    if (ph.stage === 'lock') {
      const a = easeOutCubic(ph.lock);
      radius = lerp(1.75, 0.82, a);
      outTilt = lerp(0.14, -0.16, a);
      baseY = 0.06;
      mScale = lerp(0.84, 1.0, a);
      cageScaleXZ = lerp(1.62, 0.96, a);
      cageScaleY = lerp(0.72, 1.0, a);
      cagePosY = 0.0;
    } else if (ph.stage === 'verdict') {
      if (ph.verdict <= 0.25) {
        // High-tension implosion compression right before shatter
        const c = ph.verdict / 0.25;
        const vib = 0.018 * Math.sin(t * 58.0 + slot.phaseOffset);
        radius = lerp(0.82, 0.72, c) + vib;
        outTilt = lerp(-0.16, -0.20, c);
        baseY = 0.055;
        mScale = lerp(1.0, 1.04, c);
        cageScaleXZ = lerp(0.96, 0.82, c);
        cageScaleY = lerp(1.0, 1.06, c);
        cagePosY = 0.0;
      } else {
        // Explosive shattering bloom outward with 1.18..1.20x overshoot!
        const bFrac = clamp((ph.verdict - 0.25) / 0.75, 0, 1);
        const bSnap = easeOutBack(bFrac, 2.45);
        const bOver = Math.max(0, bSnap - 1.0);
        radius = lerp(0.72, 1.72, bSnap);
        outTilt = lerp(-0.20, 0.30, bSnap);
        baseY = Math.max(0.06, lerp(0.055, 0.24, clamp(bSnap, 0, 1.20)));
        mScale = 1.0 + bOver * 1.08;
        cageScaleXZ = lerp(0.82, 1.72, bSnap);
        cageScaleY = lerp(1.06, 0.74, easeOutCubic(bFrac));
        cagePosY = lerp(0.0, 0.16, bFrac);
        cageSpinY += bFrac * 0.45;
      }
    } else if (ph.stage === 'hold') {
      const settle = smoothstep(0, 0.20, ph.hold);
      radius = lerp(1.80, 1.72, settle);
      outTilt = lerp(0.34, 0.30, settle);
      baseY = 0.16;
      mScale = lerp(1.04, 1.0, settle);
      cageScaleXZ = lerp(1.76, 1.66, settle) + 0.03 * Math.sin(t * 3.6 + slot.phaseOffset);
      cageScaleY = 0.76;
      cagePosY = 0.14 + 0.025 * Math.sin(t * 2.8 + slot.phaseOffset);
    } else {
      const easeF = easeOutCubic(ph.fade);
      radius = lerp(1.72, 2.18, easeF);
      outTilt = lerp(0.30, 0.44, easeF);
      baseY = lerp(0.16, 0.34, easeF);
      mScale = lerp(1.0, 0.74, easeF);
      cageScaleXZ = lerp(1.66, 2.12, easeF);
      cageScaleY = lerp(0.76, 0.56, easeF);
      cagePosY = lerp(0.14, 0.36, easeF);
    }

    const baseAzimuth = slot.roll * 0.25;
    for (let i = 0; i < monoliths.length; i++) {
      const m = monoliths[i];
      const ang = (i * TAU) / 6 + baseAzimuth;
      const bob = ph.stage === 'hold' ? 0.028 * Math.sin(t * 3.4 + i * 1.05 + slot.phaseOffset) : 0;
      const hScale = SG_MONOLITH_HEIGHT_SCALES[i % SG_MONOLITH_HEIGHT_SCALES.length];
      m.position.set(Math.cos(ang) * radius, Math.max(0.055, baseY + bob), Math.sin(ang) * radius);
      m.rotation.set(0, -ang, -outTilt);
      m.scale.set(mScale, mScale * hScale, mScale);
    }
  }

  // Translucent Crystalline Prism Cage Sheath
  const prismCage = slot.parts.gl_prism_cage;
  if (prismCage) {
    prismCage.position.set(0, cagePosY, 0);
    prismCage.rotation.y = cageSpinY;
    prismCage.scale.set(cageScaleXZ, cageScaleY, cageScaleXZ);
  }

  // Razor Frost-Hex Shockwave
  const hexShock = slot.parts.gl_hex_shock;
  if (hexShock) {
    const showShock = ph.shockOpacity > 0.01 && ph.stage !== 'lock';
    hexShock.visible = showShock;
    if (showShock) {
      const shockXZ = ph.shockScale * (1.0 + overshoot * 0.48);
      hexShock.position.set(0, 0, 0);
      hexShock.rotation.y = t * 0.42 + slot.phaseOffset;
      hexShock.scale.set(shockXZ, 1.0, shockXZ);
    }
  }

  // Hit-Stop Glacial Shatter Flash Star
  const flashOn = ph.flashIntensity >= 0.01;
  slot.flashLayer.visible = flashOn;
  const flashStar = slot.parts.gl_flash_star;
  if (flashStar && flashOn) {
    const fs = 0.44 + 0.80 * ph.flashIntensity;
    flashStar.position.set(0, 1.38, 0);
    flashStar.rotation.set(0, 0, slot.roll + (1 - ph.flashIntensity) * 0.35);
    flashStar.scale.set(fs, fs, fs);
  }

  // 12 Tumbling Octahedral Diamond Splinters (min center Y = 0.36 -> world minY >= 0.165m)
  const showDebris = ph.debrisFrac > 0.005 && vis > 0.01;
  slot.debrisLayer.visible = showDebris;
  if (showDebris) {
    sgUpdateDebrisList(
      slot.partLists.gl_diamond_splinters,
      SG_SPLINTER_SEEDS,
      ph.debrisFrac,
      vis,
      t,
      slot.phaseOffset,
      0.36,
    );
  }
}

// ============================================================================
// Archetype 3 (tempest_thunder_verdict) & Archetype 4 (nightlord_destined_end)
// ============================================================================

const TN_SPEAR_TILT_RAD = -0.45; // ~25.8 deg inward convergence toward center execution point
const TN_SPEAR_IMPACT_R = 0.44;
const TN_SPEAR_IMPACT_Y = 0.28;
const TN_FLASH_CENTER_Y = 1.35;
const TN_NL_CENTER_Y = 1.66;

interface TnSparkParam {
  readonly angle: number;
  readonly r0: number;
  readonly r1: number;
  readonly y0: number;
  readonly yPeak: number;
  readonly y1: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly scale: number;
  readonly matKind: 0 | 1 | 2; // 0 = bronze shaded, 1 = cobalt primary, 2 = gold secondary
}

const TN_SPARK_PARAMS: readonly TnSparkParam[] = [
  { angle: 0.18, r0: 0.40, r1: 1.92, y0: 0.56, yPeak: 1.62, y1: 0.52, spinX: 5.4, spinY: 3.8, spinZ: 4.1, scale: 1.05, matKind: 0 },
  { angle: 0.84, r0: 0.44, r1: 2.18, y0: 0.78, yPeak: 1.95, y1: 0.74, spinX: -4.2, spinY: 6.1, spinZ: 3.3, scale: 0.92, matKind: 1 },
  { angle: 1.46, r0: 0.36, r1: 1.76, y0: 0.64, yPeak: 1.74, y1: 0.60, spinX: 6.2, spinY: -3.5, spinZ: 5.0, scale: 0.86, matKind: 2 },
  { angle: 2.09, r0: 0.46, r1: 2.26, y0: 0.52, yPeak: 1.54, y1: 0.48, spinX: -5.1, spinY: -4.7, spinZ: 3.9, scale: 1.12, matKind: 0 },
  { angle: 2.74, r0: 0.42, r1: 2.04, y0: 0.86, yPeak: 2.08, y1: 0.84, spinX: 4.7, spinY: 5.2, spinZ: -4.6, scale: 0.95, matKind: 1 },
  { angle: 3.36, r0: 0.38, r1: 1.84, y0: 0.70, yPeak: 1.80, y1: 0.66, spinX: -6.0, spinY: 3.4, spinZ: -3.8, scale: 0.90, matKind: 2 },
  { angle: 4.02, r0: 0.48, r1: 2.30, y0: 0.58, yPeak: 1.66, y1: 0.54, spinX: 5.0, spinY: -5.5, spinZ: 4.4, scale: 1.08, matKind: 0 },
  { angle: 4.65, r0: 0.40, r1: 1.98, y0: 0.82, yPeak: 2.02, y1: 0.78, spinX: -4.6, spinY: 4.9, spinZ: 5.2, scale: 0.88, matKind: 1 },
  { angle: 5.28, r0: 0.44, r1: 2.12, y0: 0.66, yPeak: 1.76, y1: 0.62, spinX: 6.4, spinY: 3.1, spinZ: -5.1, scale: 0.96, matKind: 2 },
  { angle: 5.90, r0: 0.38, r1: 1.88, y0: 0.60, yPeak: 1.68, y1: 0.56, spinX: -5.6, spinY: -4.2, spinZ: 4.7, scale: 1.02, matKind: 0 },
];

interface TnCrownShardParam {
  readonly angle: number;
  readonly r0: number;
  readonly r1: number;
  readonly y0: number;
  readonly y1: number;
  readonly rotX: number;
  readonly rotY: number;
  readonly rotZ: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly scale: number;
}

const TN_NL_CROWN_SHARDS: readonly TnCrownShardParam[] = [
  { angle: 0.22, r0: 0.72, r1: 2.16, y0: 1.48, y1: 2.04, rotX: 0.42, rotY: 0.30, rotZ: -0.55, spinX: 2.6, spinY: 3.4, spinZ: -2.1, scale: 1.08 },
  { angle: 1.04, r0: 0.78, r1: 2.28, y0: 1.78, y1: 2.16, rotX: -0.35, rotY: 1.10, rotZ: 0.48, spinX: -3.1, spinY: 2.4, spinZ: 2.8, scale: 0.96 },
  { angle: 1.82, r0: 0.70, r1: 1.98, y0: 1.32, y1: 1.08, rotX: 0.58, rotY: 1.92, rotZ: -0.38, spinX: 2.9, spinY: -3.2, spinZ: 2.2, scale: 1.04 },
  { angle: 2.60, r0: 0.80, r1: 2.34, y0: 1.66, y1: 1.92, rotX: -0.46, rotY: 2.55, rotZ: 0.62, spinX: -2.4, spinY: -2.9, spinZ: -3.1, scale: 0.92 },
  { angle: 3.38, r0: 0.74, r1: 2.10, y0: 1.18, y1: 0.82, rotX: 0.34, rotY: 3.40, rotZ: -0.50, spinX: 3.3, spinY: 2.7, spinZ: -2.5, scale: 1.10 },
  { angle: 4.18, r0: 0.76, r1: 2.22, y0: 1.74, y1: 2.08, rotX: -0.52, rotY: 4.12, rotZ: 0.44, spinX: -2.8, spinY: 3.5, spinZ: 2.4, scale: 0.94 },
  { angle: 4.96, r0: 0.68, r1: 1.94, y0: 1.24, y1: 0.92, rotX: 0.48, rotY: 4.98, rotZ: -0.60, spinX: 2.5, spinY: -3.0, spinZ: 3.2, scale: 1.02 },
  { angle: 5.74, r0: 0.82, r1: 2.30, y0: 1.56, y1: 1.68, rotX: -0.38, rotY: 5.70, rotZ: 0.52, spinX: -3.2, spinY: -2.5, spinZ: -2.7, scale: 1.00 },
];

function tnBuildOrganicLightningArcPoints(
  idx: number,
  seedOffset: number,
  yOffset: number,
  ampScale: number,
): [readonly (readonly [number, number, number])[], readonly number[]] {
  const a0 = EXEC_ANGLES_120[idx % 3];
  const a1 = EXEC_ANGLES_120[(idx + 1) % 3];
  const rA = 0.92;
  const rB = 1.00;
  const yA = 1.24 + (idx % 2) * 0.14 + yOffset;
  const yB = 1.44 + ((idx + 1) % 2) * 0.16 + yOffset;

  const ax = Math.cos(a0) * rA;
  const az = Math.sin(a0) * rA;
  const bx = Math.cos(a1) * rB;
  const bz = Math.sin(a1) * rB;

  const seed = 1.37 + idx * 2.41 + seedOffset;
  const count = 14;
  const pts: [number, number, number][] = [];
  const radii: number[] = [];

  for (let k = 0; k < count; k++) {
    const f = k / (count - 1);
    const env = Math.sin(f * Math.PI);

    // Base chord with slight outward bow
    const lx = lerp(ax, bx, f);
    const lz = lerp(az, bz, f);
    const len = Math.max(1e-4, Math.hypot(lx, lz));
    const radX = lx / len;
    const radZ = lz / len;
    const tanX = -radZ;
    const tanZ = radX;

    // Multi-octave non-uniform harmonic displacement (ZERO alternating sawtooth zigzags!)
    const dispRad =
      env *
      ampScale *
      (0.14 * Math.sin(f * 11.3 + seed) +
        0.08 * Math.cos(f * 23.7 + seed * 2.1) +
        0.05 * Math.sin(f * 37.1 + seed * 0.7));
    const dispTan =
      env *
      ampScale *
      (0.085 * Math.sin(f * 14.9 + seed * 3.1) +
        0.050 * Math.cos(f * 29.1 + seed * 1.4));
    const dispY =
      env *
      (0.22 +
        ampScale *
          (0.13 * Math.cos(f * 9.7 + seed * 1.6) +
            0.07 * Math.sin(f * 19.3 + seed * 2.9) +
            0.04 * Math.cos(f * 31.4 + seed * 0.9)));

    const bowOut = env * 0.14;
    const px = lx + radX * (bowOut + dispRad) + tanX * dispTan;
    const py = Math.max(0.85, lerp(yA, yB, f) + dispY);
    const pz = lz + radZ * (bowOut + dispRad) + tanZ * dispTan;
    pts.push([px, py, pz]);

    const pulse = 0.72 + 0.28 * Math.sin(f * 17.3 + seed * 1.3);
    radii.push(lerp(0.011, 0.030, env) * pulse);
  }

  return [pts, radii];
}

function tnBuildCleaveEdgeFilament(
  halfLen: number,
  ySign: number,
  archAmp: number,
  baseR: number,
): THREE.BufferGeometry {
  const count = 13;
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const s = Math.sin(f * Math.PI);
    const x = lerp(-halfLen, halfLen, f);
    const y = 0.045 * s + ySign * archAmp * Math.pow(s, 0.85);
    const z = ySign * 0.014 * Math.sin(f * Math.PI * 2);
    pts.push([x, y, z]);
    radii.push(Math.max(0.004, baseR * Math.pow(s, 0.78)));
  }
  return buildExecTubeGeo(pts, radii, 5, { aspect: 1.15, capEnds: true });
}

function buildTempestThunderVerdictSlot(ctx: ExecutionBurstBuildCtx): void {
  // --------------------------------------------------------------------------
  // 1. Spinning Dragon-Bronze Storm-Compass Ground Seal (reticleLayer, scale.y === 1.0)
  // --------------------------------------------------------------------------
  const compassGroup = new THREE.Group();
  compassGroup.name = 'tn_compass_group';
  ctx.reticleLayer.add(compassGroup);
  ctx.parts['tn_compass_group'] = compassGroup;

  const darkFrameGeo = ctx.trackGeo(
    buildExecRingGeo(1.46, 1.72, 0.005, 48, { yBase: 0.025, bevelRatio: 0.16 }),
  );
  const darkFrameMesh = new THREE.Mesh(darkFrameGeo, ctx.darkCoreMat);
  darkFrameMesh.name = 'tn_compass_dark_frame';
  compassGroup.add(darkFrameMesh);

  const bronzeCompassGeo = ctx.trackGeo(
    buildExecRingGeo(1.48, 1.66, 0.010, 48, {
      yBase: 0.032,
      scallopFreq: 6,
      scallopAmp: 0.05,
      innerScallopAmp: 0.018,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x389ee0,
        metallicSpec: 0.64,
        aoStrength: 0.26,
      },
    }),
  );
  const bronzeCompassMesh = new THREE.Mesh(bronzeCompassGeo, ctx.shadedMat);
  bronzeCompassMesh.name = 'tn_compass_bronze_ring';
  compassGroup.add(bronzeCompassMesh);

  const innerDarkGeo = ctx.trackGeo(
    buildExecRingGeo(0.82, 1.00, 0.005, 42, { yBase: 0.025, bevelRatio: 0.14 }),
  );
  const innerDarkMesh = new THREE.Mesh(innerDarkGeo, ctx.darkCoreMat);
  innerDarkMesh.name = 'tn_compass_inner_dark';
  compassGroup.add(innerDarkMesh);

  const cobaltCircleGeo = ctx.trackGeo(
    buildExecRingGeo(0.86, 0.96, 0.008, 42, { yBase: 0.032, bevelRatio: 0.20 }),
  );
  const cobaltCircleMesh = new THREE.Mesh(cobaltCircleGeo, ctx.primaryMat);
  cobaltCircleMesh.name = 'tn_compass_cobalt_circle';
  compassGroup.add(cobaltCircleMesh);

  const centerDarkGeo = ctx.trackGeo(
    buildExecRingGeo(0.24, 0.38, 0.005, 28, { yBase: 0.025, bevelRatio: 0.15 }),
  );
  const centerDarkMesh = new THREE.Mesh(centerDarkGeo, ctx.darkCoreMat);
  centerDarkMesh.name = 'tn_compass_center_dark';
  compassGroup.add(centerDarkMesh);

  const centerGoldGeo = ctx.trackGeo(
    buildExecRingGeo(0.28, 0.34, 0.007, 28, { yBase: 0.032, bevelRatio: 0.20 }),
  );
  const centerGoldMesh = new THREE.Mesh(centerGoldGeo, ctx.secondaryMat);
  centerGoldMesh.name = 'tn_compass_center_gold';
  compassGroup.add(centerGoldMesh);

  // 3 segmented storm-gold dial arcs at 120 deg
  const dialArcGeo = ctx.trackGeo(
    buildExecRingGeo(1.16, 1.25, 0.006, 18, {
      yBase: 0.033,
      startAngle: -Math.PI * 0.21,
      arcAngle: Math.PI * 0.42,
      bevelRatio: 0.22,
    }),
  );
  for (let i = 0; i < 3; i++) {
    const arcMesh = new THREE.Mesh(dialArcGeo, ctx.secondaryMat);
    arcMesh.name = `tn_compass_gold_arc_${i}`;
    arcMesh.rotation.y = -EXEC_ANGLES_120[i];
    compassGroup.add(arcMesh);
  }

  // 6 sculpted compass-rose cardinal arrow blades around the bronze rim (y >= 0.043)
  const majorArrowGeo = ctx.trackGeo(
    buildExecFinGeo(0.46, 0.072, 0.009, 6, {
      symmetric: true,
      shade: {
        baseHex: 0x866128,
        rimHex: 0x46b2f0,
        metallicSpec: 0.68,
        aoStrength: 0.24,
      },
    }),
  );
  const minorArrowGeo = ctx.trackGeo(
    buildExecFinGeo(0.32, 0.052, 0.008, 6, {
      symmetric: true,
      shade: {
        baseHex: 0x765322,
        rimHex: 0x389ee0,
        metallicSpec: 0.62,
        aoStrength: 0.26,
      },
    }),
  );
  for (let i = 0; i < 6; i++) {
    const ang = EXEC_ANGLES_120[0] + (i * TAU) / 6;
    const isMajor = i % 2 === 0;
    const arrowPivot = new THREE.Group();
    arrowPivot.name = `tn_compass_arrow_pivot_${i}`;
    arrowPivot.rotation.y = -ang;
    compassGroup.add(arrowPivot);

    const arrowMesh = new THREE.Mesh(isMajor ? majorArrowGeo : minorArrowGeo, ctx.shadedMat);
    arrowMesh.name = `tn_compass_arrow_${i}`;
    arrowMesh.rotation.x = Math.PI * 0.5;
    arrowMesh.position.set(isMajor ? 1.58 : 1.56, 0.052, 0);
    arrowPivot.add(arrowMesh);
  }

  // --------------------------------------------------------------------------
  // 2. Sweeping Double Gale Shock-Ring + Grazing-Fresnel Storm-Vortex Collar
  // --------------------------------------------------------------------------
  const galeShock = new THREE.Group();
  galeShock.name = 'tn_gale_shock';
  galeShock.visible = false;
  ctx.reticleLayer.add(galeShock);
  ctx.parts['tn_gale_shock'] = galeShock;

  const galeInnerGroup = new THREE.Group();
  galeInnerGroup.name = 'tn_gale_inner_group';
  galeShock.add(galeInnerGroup);
  ctx.parts['tn_gale_inner_group'] = galeInnerGroup;

  const galeInnerDarkGeo = ctx.trackGeo(
    buildExecRingGeo(1.04, 1.28, 0.005, 44, { yBase: 0.026, bevelRatio: 0.14 }),
  );
  const galeInnerDarkMesh = new THREE.Mesh(galeInnerDarkGeo, ctx.darkCoreMat);
  galeInnerDarkMesh.name = 'tn_gale_inner_dark';
  galeInnerGroup.add(galeInnerDarkMesh);

  const galeInnerCobaltGeo = ctx.trackGeo(
    buildExecRingGeo(1.10, 1.22, 0.010, 44, {
      yBase: 0.044,
      scallopFreq: 6,
      scallopAmp: 0.026,
      bevelRatio: 0.24,
    }),
  );
  const galeInnerCobaltMesh = new THREE.Mesh(galeInnerCobaltGeo, ctx.primaryMat);
  galeInnerCobaltMesh.name = 'tn_gale_inner_cobalt';
  galeInnerGroup.add(galeInnerCobaltMesh);

  const galeOuterGroup = new THREE.Group();
  galeOuterGroup.name = 'tn_gale_outer_group';
  galeShock.add(galeOuterGroup);
  ctx.parts['tn_gale_outer_group'] = galeOuterGroup;

  const galeOuterDarkGeo = ctx.trackGeo(
    buildExecRingGeo(1.66, 1.92, 0.005, 48, { yBase: 0.027, bevelRatio: 0.14 }),
  );
  const galeOuterDarkMesh = new THREE.Mesh(galeOuterDarkGeo, ctx.darkCoreMat);
  galeOuterDarkMesh.name = 'tn_gale_outer_dark';
  galeOuterGroup.add(galeOuterDarkMesh);

  const galeOuterGoldGeo = ctx.trackGeo(
    buildExecRingGeo(1.73, 1.85, 0.010, 48, {
      yBase: 0.046,
      scallopFreq: 9,
      scallopAmp: 0.032,
      bevelRatio: 0.24,
    }),
  );
  const galeOuterGoldMesh = new THREE.Mesh(galeOuterGoldGeo, ctx.secondaryMat);
  galeOuterGoldMesh.name = 'tn_gale_outer_gold';
  galeOuterGroup.add(galeOuterGoldMesh);

  const vortexCollarGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.052, rx: 0.94, rz: 0.94 },
        { y: 0.26, rx: 1.18, rz: 1.18, twist: 0.22, ridgeAmp: 0.05, ridgeFreq: 6 },
        { y: 0.62, rx: 1.48, rz: 1.48, twist: 0.56, ridgeAmp: 0.06, ridgeFreq: 6 },
        { y: 1.06, rx: 1.78, rz: 1.78, twist: 0.94, ridgeAmp: 0.04, ridgeFreq: 6 },
      ],
      24,
      0x18264a,
      0x46b2f0,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );
  const vortexCollarMesh = new THREE.Mesh(vortexCollarGeo, ctx.auraMat);
  vortexCollarMesh.name = 'tn_gale_vortex_collar';
  galeShock.add(vortexCollarMesh);
  ctx.parts['tn_gale_vortex_collar'] = vortexCollarMesh;

  // --------------------------------------------------------------------------
  // 3. 3 Sculpted Fluted Dragon-Bronze Thunder-Spears at 120 deg (strikeLayer)
  // --------------------------------------------------------------------------
  const spearsRoot = new THREE.Group();
  spearsRoot.name = 'tn_storm_spears';
  ctx.strikeLayer.add(spearsRoot);
  ctx.parts['tn_storm_spears'] = spearsRoot;

  // Shared sculpted spear geometries (tip at local y = 0 -> finial at y = 3.18)
  const spearHeadGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.00, rx: 0.005, rz: 0.005 },
        { y: 0.16, rx: 0.095, rz: 0.068, ridgeAmp: 0.14, ridgeFreq: 4 },
        { y: 0.42, rx: 0.165, rz: 0.112, ridgeAmp: 0.15, ridgeFreq: 4 },
        { y: 0.64, rx: 0.130, rz: 0.090, ridgeAmp: 0.13, ridgeFreq: 4 },
        { y: 0.76, rx: 0.072, rz: 0.064, ridgeAmp: 0.08, ridgeFreq: 4 },
        { y: 0.84, rx: 0.116, rz: 0.104, ridgeAmp: 0.10, ridgeFreq: 4 },
      ],
      4,
      0x866128,
      0x46b2f0,
      { metallicSpec: 0.74, aoStrength: 0.24, flatFacet: true },
    ),
  );

  const spearCoreEdgeGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.08, rx: 0.008, rz: 0.014 },
        { y: 0.40, rx: 0.036, rz: 0.126 },
        { y: 0.74, rx: 0.022, rz: 0.078 },
      ],
      4,
      0x2088cc,
      0x46b2f0,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const spearFinGeo = ctx.trackGeo(
    buildExecFinGeo(0.42, 0.074, 0.024, 7, {
      archY: 0.11,
      taperStart: 0.28,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x46b2f0,
        metallicSpec: 0.70,
        aoStrength: 0.24,
      },
    }),
  );

  const spearSocketGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.78, rx: 0.108, rz: 0.108, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 0.88, rx: 0.134, rz: 0.134, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 0.98, rx: 0.094, rz: 0.094, ridgeAmp: 0.06, ridgeFreq: 6 },
      ],
      6,
      0x2692d8,
      0x56c2ff,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const spearSocketDarkGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 0.96, rx: 0.108, rz: 0.108 },
        { y: 1.03, rx: 0.116, rz: 0.116 },
        { y: 1.09, rx: 0.082, rz: 0.082 },
      ],
      6,
      0x141a2e,
      0x3068a0,
      { bakeColor: false },
    ),
  );

  const spearShaftGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 1.04, rx: 0.070, rz: 0.070, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 1.54, rx: 0.062, rz: 0.062, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 1.66, rx: 0.088, rz: 0.088, ridgeAmp: 0.11, ridgeFreq: 6 },
        { y: 1.78, rx: 0.058, rz: 0.058, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 2.28, rx: 0.054, rz: 0.054, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 2.38, rx: 0.080, rz: 0.080, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 2.50, rx: 0.050, rz: 0.050, ridgeAmp: 0.07, ridgeFreq: 6 },
        { y: 2.86, rx: 0.066, rz: 0.066, ridgeAmp: 0.09, ridgeFreq: 6 },
      ],
      6,
      0x6e4e20,
      0x3a9ae0,
      { metallicSpec: 0.62, aoStrength: 0.28 },
    ),
  );

  const spearFinialGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: 2.84, rx: 0.068, rz: 0.068, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 2.94, rx: 0.128, rz: 0.128, ridgeAmp: 0.14, ridgeFreq: 6 },
        { y: 3.04, rx: 0.076, rz: 0.076, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 3.18, rx: 0.008, rz: 0.008 },
      ],
      6,
      0xc88a1e,
      0xf4c44e,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const spearArms: THREE.Object3D[] = [];
  const spearSlides: THREE.Object3D[] = [];

  for (let i = 0; i < 3; i++) {
    const ang = EXEC_ANGLES_120[i];

    const armGroup = new THREE.Group();
    armGroup.name = `tn_spear_arm_${i}`;
    armGroup.rotation.y = -ang;
    spearsRoot.add(armGroup);
    spearArms.push(armGroup);

    const tiltGroup = new THREE.Group();
    tiltGroup.name = `tn_spear_tilt_${i}`;
    tiltGroup.position.set(TN_SPEAR_IMPACT_R, TN_SPEAR_IMPACT_Y, 0);
    tiltGroup.rotation.z = TN_SPEAR_TILT_RAD;
    armGroup.add(tiltGroup);

    const slideGroup = new THREE.Group();
    slideGroup.name = `tn_spear_slide_${i}`;
    tiltGroup.add(slideGroup);
    spearSlides.push(slideGroup);

    const headMesh = new THREE.Mesh(spearHeadGeo, ctx.shadedMat);
    headMesh.name = `tn_spear_head_${i}`;
    slideGroup.add(headMesh);

    const coreEdgeMesh = new THREE.Mesh(spearCoreEdgeGeo, ctx.primaryMat);
    coreEdgeMesh.name = `tn_spear_core_edge_${i}`;
    slideGroup.add(coreEdgeMesh);

    const finA = new THREE.Mesh(spearFinGeo, ctx.shadedMat);
    finA.name = `tn_spear_fin_a_${i}`;
    finA.position.set(0.055, 0.80, 0);
    finA.rotation.z = 0.62;
    slideGroup.add(finA);

    const finB = new THREE.Mesh(spearFinGeo, ctx.shadedMat);
    finB.name = `tn_spear_fin_b_${i}`;
    finB.position.set(-0.055, 0.80, 0);
    finB.rotation.y = Math.PI;
    finB.rotation.z = 0.62;
    slideGroup.add(finB);

    const socketMesh = new THREE.Mesh(spearSocketGeo, ctx.primaryMat);
    socketMesh.name = `tn_spear_socket_${i}`;
    slideGroup.add(socketMesh);

    const socketDarkMesh = new THREE.Mesh(spearSocketDarkGeo, ctx.darkCoreMat);
    socketDarkMesh.name = `tn_spear_socket_dark_${i}`;
    slideGroup.add(socketDarkMesh);

    const shaftMesh = new THREE.Mesh(spearShaftGeo, ctx.shadedMat);
    shaftMesh.name = `tn_spear_shaft_${i}`;
    slideGroup.add(shaftMesh);

    const finialMesh = new THREE.Mesh(spearFinialGeo, ctx.secondaryMat);
    finialMesh.name = `tn_spear_finial_${i}`;
    slideGroup.add(finialMesh);
  }

  ctx.partLists['tn_spear_arms'] = spearArms;
  ctx.partLists['tn_spear_slides'] = spearSlides;

  // --------------------------------------------------------------------------
  // 4. 3 Organic Non-Uniform Crackling Cobalt-Gold Lightning Arcs (strikeLayer)
  // --------------------------------------------------------------------------
  const arcsRoot = new THREE.Group();
  arcsRoot.name = 'tn_lightning_arcs';
  ctx.strikeLayer.add(arcsRoot);
  ctx.parts['tn_lightning_arcs'] = arcsRoot;

  const arcGroups: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const arcGroup = new THREE.Group();
    arcGroup.name = `tn_lightning_arc_${i}`;
    arcsRoot.add(arcGroup);
    arcGroups.push(arcGroup);

    const [mainPts, mainRadii] = tnBuildOrganicLightningArcPoints(i, 0.0, 0.0, 1.0);
    const darkRadii = mainRadii.map((r) => r * 1.38);
    const [darkPts] = tnBuildOrganicLightningArcPoints(i, 0.0, -0.020, 1.0);

    const darkArcGeo = ctx.trackGeo(
      buildExecTubeGeo(darkPts, darkRadii, 5, { aspect: 1.15, capEnds: true }),
    );
    const darkArcMesh = new THREE.Mesh(darkArcGeo, ctx.darkCoreMat);
    darkArcMesh.name = `tn_arc_dark_${i}`;
    arcGroup.add(darkArcMesh);

    const cobaltArcGeo = ctx.trackGeo(
      buildExecTubeGeo(mainPts, mainRadii, 5, { aspect: 1.05, capEnds: true }),
    );
    const cobaltArcMesh = new THREE.Mesh(cobaltArcGeo, ctx.primaryMat);
    cobaltArcMesh.name = `tn_arc_cobalt_${i}`;
    arcGroup.add(cobaltArcMesh);

    const [goldPts, goldBaseRadii] = tnBuildOrganicLightningArcPoints(i, 1.85, 0.055, 1.24);
    const goldRadii = goldBaseRadii.map((r) => r * 0.62);
    const goldArcGeo = ctx.trackGeo(
      buildExecTubeGeo(goldPts, goldRadii, 4, { aspect: 1.0, capEnds: true }),
    );
    const goldArcMesh = new THREE.Mesh(goldArcGeo, ctx.secondaryMat);
    goldArcMesh.name = `tn_arc_gold_${i}`;
    arcGroup.add(goldArcMesh);
  }
  ctx.partLists['tn_lightning_arc_groups'] = arcGroups;

  // --------------------------------------------------------------------------
  // 5. Razor Cobalt-Gold Flash Star (flashLayer at (0, 1.35, 0))
  // --------------------------------------------------------------------------
  const flashStar = new THREE.Group();
  flashStar.name = 'tn_flash_star';
  flashStar.position.set(0, TN_FLASH_CENTER_Y, 0);
  ctx.flashLayer.add(flashStar);
  ctx.flashLayer.visible = false;
  ctx.parts['tn_flash_star'] = flashStar;

  const flashCoreGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.24, rx: 0.008, rz: 0.008 },
        { y: 0.00, rx: 0.24, rz: 0.24 },
        { y: 0.24, rx: 0.008, rz: 0.008 },
      ],
      4,
      0x38b4ff,
      0x90e0ff,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const flashCoreMesh = new THREE.Mesh(flashCoreGeo, ctx.primaryMat);
  flashCoreMesh.name = 'tn_flash_core';
  flashStar.add(flashCoreMesh);

  const flashRayGeo = ctx.trackGeo(
    buildExecFinGeo(1.68, 0.082, 0.030, 8, { symmetric: true }),
  );
  for (let i = 0; i < 3; i++) {
    const rayMesh = new THREE.Mesh(flashRayGeo, i === 0 ? ctx.secondaryMat : ctx.primaryMat);
    rayMesh.name = `tn_flash_ray_${i}`;
    rayMesh.rotation.y = EXEC_ANGLES_120[i];
    rayMesh.rotation.z = (i - 1) * 0.56;
    flashStar.add(rayMesh);
  }

  // --------------------------------------------------------------------------
  // 6. 10 Discharge Spark & Bronze Shrapnel Shards (debrisLayer)
  // --------------------------------------------------------------------------
  const sparksGroup = new THREE.Group();
  sparksGroup.name = 'tn_sparks_group';
  ctx.debrisLayer.add(sparksGroup);
  ctx.debrisLayer.visible = false;
  ctx.parts['tn_sparks_group'] = sparksGroup;

  const bronzeSparkGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.15, rx: 0.006, rz: 0.006 },
        { y: -0.02, rx: 0.056, rz: 0.036, ridgeAmp: 0.14, ridgeFreq: 4 },
        { y: 0.05, rx: 0.044, rz: 0.030 },
        { y: 0.16, rx: 0.005, rz: 0.005 },
      ],
      4,
      0x866128,
      0x46b2f0,
      { metallicSpec: 0.72, aoStrength: 0.22, flatFacet: true },
    ),
  );

  const hdrSparkGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.14, rx: 0.005, rz: 0.005 },
        { y: 0.00, rx: 0.046, rz: 0.032 },
        { y: 0.15, rx: 0.005, rz: 0.005 },
      ],
      4,
      0x34a8f0,
      0x88dcff,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const sparkMeshes: THREE.Object3D[] = [];
  for (let i = 0; i < TN_SPARK_PARAMS.length; i++) {
    const sp = TN_SPARK_PARAMS[i];
    const geo = sp.matKind === 0 ? bronzeSparkGeo : hdrSparkGeo;
    const mat =
      sp.matKind === 0
        ? ctx.shadedMat
        : sp.matKind === 1
          ? ctx.primaryMat
          : ctx.secondaryMat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `tn_spark_${i}`;
    mesh.position.set(Math.cos(sp.angle) * sp.r0, sp.y0, Math.sin(sp.angle) * sp.r0);
    sparksGroup.add(mesh);
    sparkMeshes.push(mesh);
  }
  ctx.partLists['tn_sparks'] = sparkMeshes;
}

function animateTempestThunderVerdict(
  slot: ExecutionBurstSlot,
  ph: ExecutionBurstPhaseState,
  t: number,
): void {
  const po = slot.phaseOffset;

  // Material visibility & clamped HDR pulse (<= 1.68)
  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.76 + 0.22 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.72 + 0.24 * ph.surge), 0, 0.96);

  const hdrBoost = 0.84 + 0.22 * ph.surge + 0.12 * ph.flashIntensity;
  setExecHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrBoost,
    slot.primaryRgb[1] * hdrBoost,
    slot.primaryRgb[2] * hdrBoost,
    1.68,
  );
  setExecHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrBoost,
    slot.secondaryRgb[1] * hdrBoost,
    slot.secondaryRgb[2] * hdrBoost,
    1.68,
  );

  // Ground compass seal: reticleLayer.scale.y === 1.0 ALWAYS!
  const retS = ph.reticleScale;
  slot.reticleLayer.scale.set(retS, 1.0, retS);
  const compassGroup = slot.parts['tn_compass_group'];
  if (compassGroup) {
    compassGroup.rotation.y = t * 0.95 + po + ph.strikeDrive * 0.52;
  }

  // Sweeping double gale shock-ring (compensates reticleLayer XZ so net shock scale === ph.shockScale, scale.y === 1.0)
  const galeShock = slot.parts['tn_gale_shock'];
  if (galeShock) {
    const showShock = ph.shockOpacity > 0.01 && ph.visibility > 0.01;
    galeShock.visible = showShock;
    if (showShock) {
      const invRet = 1.0 / Math.max(0.20, retS);
      const netS = ph.shockScale * invRet;
      galeShock.scale.set(netS, 1.0, netS);

      const innerG = slot.parts['tn_gale_inner_group'];
      const outerG = slot.parts['tn_gale_outer_group'];
      const collar = slot.parts['tn_gale_vortex_collar'];
      if (innerG) innerG.rotation.y = t * 2.6 + po;
      if (outerG) outerG.rotation.y = -t * 2.1 - po * 0.7;
      if (collar) collar.rotation.y = t * 3.1 + po;
    }
  }

  // 3 Converging Dragon-Bronze Thunder-Spears along their 26 deg inward plunge vectors
  const spearSlides = slot.partLists['tn_spear_slides'];
  if (spearSlides) {
    let baseSlide: number;
    let punchScale: number;
    if (ph.stage === 'lock') {
      baseSlide = lerp(1.68, 1.40, easeOutCubic(ph.lock));
      punchScale = lerp(0.84, 0.98, ph.lock);
    } else if (ph.stage === 'verdict') {
      // Explosive plunge with controlled overshoot dip keeping spear tip >= 0.21m local (>= 0.158m world at 0.45x)
      baseSlide =
        ph.strikeDrive <= 1.0
          ? lerp(1.40, 0.0, ph.strikeDrive)
          : -(ph.strikeDrive - 1.0) * 0.30;
      const overshoot = Math.max(0, ph.strikeDrive - 1.0);
      punchScale = 1.0 + overshoot * 0.55;
    } else if (ph.stage === 'hold') {
      const hum = Math.sin(t * 11.5 + po) * 0.018;
      baseSlide = lerp(-0.025, 0.0, smoothstep(0, 0.20, ph.hold)) + hum;
      punchScale = 1.0 + 0.02 * Math.sin(t * 7.2 + po);
    } else {
      const fEase = smoothstep(0, 1, ph.fade);
      baseSlide = lerp(0.0, 0.58, fEase);
      punchScale = lerp(1.0, 0.72, fEase);
    }

    for (let i = 0; i < spearSlides.length; i++) {
      const slide = spearSlides[i];
      const stagger =
        ph.stage === 'lock' ? Math.sin(t * 4.4 + i * 2.1 + po) * 0.045 : 0;
      slide.position.y = Math.max(-0.068, baseSlide + stagger);
      slide.scale.set(punchScale, lerp(1.0, punchScale, 0.55), punchScale);
    }
  }

  // 3 Organic Crackling Cobalt-Gold Lightning Arcs linking the converging spear collars
  const arcsRoot = slot.parts['tn_lightning_arcs'];
  const arcGroups = slot.partLists['tn_lightning_arc_groups'];
  if (arcsRoot && arcGroups) {
    const arcVis = ph.visibility > 0.01;
    arcsRoot.visible = arcVis;
    if (arcVis) {
      let arcY: number;
      let arcScaleXZ: number;
      let arcScaleY: number;
      if (ph.stage === 'lock') {
        arcY = lerp(1.42, 1.18, ph.lock);
        arcScaleXZ = lerp(0.55, 0.84, ph.lock);
        arcScaleY = lerp(0.32, 0.58, ph.lock);
      } else if (ph.stage === 'verdict') {
        const d = clamp(ph.strikeDrive, 0, 1.22);
        arcY = lerp(1.18, 0.0, Math.min(1, d));
        arcScaleXZ = lerp(0.84, 1.0, d);
        arcScaleY = lerp(0.58, 1.0, d);
      } else if (ph.stage === 'hold') {
        arcY = 0.0;
        arcScaleXZ = 1.0 + 0.04 * Math.sin(t * 14.0 + po);
        arcScaleY = 1.0 + 0.06 * Math.cos(t * 16.5 + po);
      } else {
        const fe = smoothstep(0, 1, ph.fade);
        arcY = lerp(0.0, 0.42, fe);
        arcScaleXZ = lerp(1.0, 0.72, fe);
        arcScaleY = lerp(1.0, 0.26, fe);
      }
      arcsRoot.position.y = arcY;
      arcsRoot.scale.set(arcScaleXZ, arcScaleY, arcScaleXZ);
      arcsRoot.rotation.y = Math.sin(t * 9.5 + po) * 0.04;

      for (let i = 0; i < arcGroups.length; i++) {
        const g = arcGroups[i];
        const crackle = 0.88 + 0.24 * Math.sin(t * 23.0 + i * 2.37 + po);
        g.scale.set(1.0, crackle, 1.0);
        g.rotation.y = Math.sin(t * 18.0 + i * 1.9) * 0.035;
      }
    }
  }

  // Razor Cobalt-Gold Flash Star (verdict hit-stop apex only)
  const flashShow = ph.flashIntensity > 0.02 && ph.visibility > 0.01;
  slot.flashLayer.visible = flashShow;
  if (flashShow) {
    const flashStar = slot.parts['tn_flash_star'];
    if (flashStar) {
      const fs = lerp(0.32, 1.18, ph.flashIntensity);
      flashStar.scale.set(fs, fs, fs);
      flashStar.rotation.y = t * 4.8 + po;
      flashStar.rotation.z = Math.sin(t * 9.0 + po) * 0.18;
    }
  }

  // 10 Discharge Sparks & Bronze Shrapnel Shards (strictly y >= 0.44m local -> >= 0.20m world)
  const showDebris = ph.debrisFrac > 0.005 && ph.visibility > 0.01;
  slot.debrisLayer.visible = showDebris;
  const sparks = slot.partLists['tn_sparks'];
  if (showDebris && sparks) {
    const df = clamp(ph.debrisFrac, 0, 1);
    const fadeShrink = ph.stage === 'fade' ? lerp(1.0, 0.25, smoothstep(0, 1, ph.fade)) : 1.0;
    const sparkPop = smoothstep(0.0, 0.16, df) * fadeShrink;

    for (let i = 0; i < sparks.length && i < TN_SPARK_PARAMS.length; i++) {
      const m = sparks[i];
      const sp = TN_SPARK_PARAMS[i];
      const r = lerp(sp.r0, sp.r1, df);
      const arcLift = Math.sin(df * Math.PI) * (sp.yPeak - lerp(sp.y0, sp.y1, df));
      const py = Math.max(0.44, lerp(sp.y0, sp.y1, df) + arcLift);
      m.position.set(Math.cos(sp.angle) * r, py, Math.sin(sp.angle) * r);
      m.rotation.set(
        df * sp.spinX + po,
        sp.angle + df * sp.spinY,
        df * sp.spinZ,
      );
      const sc = sp.scale * sparkPop;
      m.scale.set(sc, sc * (1.0 + 0.35 * (1 - df)), sc);
    }
  }
}

function buildNightlordDestinedEndSlot(ctx: ExecutionBurstBuildCtx): void {
  // --------------------------------------------------------------------------
  // 1. Dark-Core Crimson-Amethyst Mortality Ground Seal (reticleLayer, scale.y === 1.0)
  // --------------------------------------------------------------------------
  const sealGroup = new THREE.Group();
  sealGroup.name = 'nl_seal_group';
  ctx.reticleLayer.add(sealGroup);
  ctx.parts['nl_seal_group'] = sealGroup;

  const sealDarkGeo = ctx.trackGeo(
    buildExecRingGeo(1.46, 1.74, 0.005, 52, { yBase: 0.025, bevelRatio: 0.16 }),
  );
  const sealDarkMesh = new THREE.Mesh(sealDarkGeo, ctx.darkCoreMat);
  sealDarkMesh.name = 'nl_seal_dark_frame';
  sealGroup.add(sealDarkMesh);

  const sealObsidianGeo = ctx.trackGeo(
    buildExecRingGeo(1.50, 1.66, 0.010, 52, {
      yBase: 0.032,
      scallopFreq: 8,
      scallopAmp: 0.055,
      innerScallopAmp: 0.020,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x16121d,
        rimHex: 0xd49428,
        metallicSpec: 0.68,
        aoStrength: 0.30,
      },
    }),
  );
  const sealObsidianMesh = new THREE.Mesh(sealObsidianGeo, ctx.shadedMat);
  sealObsidianMesh.name = 'nl_seal_obsidian_bezel';
  sealGroup.add(sealObsidianMesh);

  const sealInnerDarkGeo = ctx.trackGeo(
    buildExecRingGeo(0.99, 1.21, 0.005, 44, { yBase: 0.025, bevelRatio: 0.15 }),
  );
  const sealInnerDarkMesh = new THREE.Mesh(sealInnerDarkGeo, ctx.darkCoreMat);
  sealInnerDarkMesh.name = 'nl_seal_inner_dark';
  sealGroup.add(sealInnerDarkMesh);

  const sealCrimsonGeo = ctx.trackGeo(
    buildExecRingGeo(1.04, 1.16, 0.009, 44, { yBase: 0.032, bevelRatio: 0.22 }),
  );
  const sealCrimsonMesh = new THREE.Mesh(sealCrimsonGeo, ctx.primaryMat);
  sealCrimsonMesh.name = 'nl_seal_crimson_ring';
  sealGroup.add(sealCrimsonMesh);

  // Two opposing antique eclipse-gold inner crescent arcs
  const goldCrescentGeo = ctx.trackGeo(
    buildExecRingGeo(0.62, 0.72, 0.007, 26, {
      yBase: 0.033,
      startAngle: 0.22,
      arcAngle: Math.PI * 0.74,
      bevelRatio: 0.22,
    }),
  );
  for (let i = 0; i < 2; i++) {
    const crescent = new THREE.Mesh(goldCrescentGeo, ctx.secondaryMat);
    crescent.name = `nl_seal_gold_crescent_${i}`;
    crescent.rotation.y = i * Math.PI;
    sealGroup.add(crescent);
  }

  // 4 sculpted pitch-obsidian crown spikes around the ground bezel (y: 0.043..0.061)
  const sealSpikeGeo = ctx.trackGeo(
    buildExecFinGeo(0.42, 0.072, 0.009, 6, {
      symmetric: true,
      shade: {
        baseHex: 0x181322,
        rimHex: 0xdca030,
        metallicSpec: 0.70,
        aoStrength: 0.28,
      },
    }),
  );
  for (let i = 0; i < 4; i++) {
    const ang = (i * TAU) / 4 + Math.PI * 0.25;
    const spikePivot = new THREE.Group();
    spikePivot.name = `nl_seal_spike_pivot_${i}`;
    spikePivot.rotation.y = -ang;
    sealGroup.add(spikePivot);

    const spikeMesh = new THREE.Mesh(sealSpikeGeo, ctx.shadedMat);
    spikeMesh.name = `nl_seal_spike_${i}`;
    spikeMesh.rotation.x = Math.PI * 0.5;
    spikeMesh.position.set(1.58, 0.052, 0);
    spikePivot.add(spikeMesh);
  }

  // --------------------------------------------------------------------------
  // 2. Outer Expanding Mortality Shock-Ring (dark-core lip + crimson outer rim)
  // --------------------------------------------------------------------------
  const shockGroup = new THREE.Group();
  shockGroup.name = 'nl_shock_group';
  shockGroup.visible = false;
  ctx.reticleLayer.add(shockGroup);
  ctx.parts['nl_shock_group'] = shockGroup;

  const shockDarkLipGeo = ctx.trackGeo(
    buildExecRingGeo(1.56, 1.88, 0.005, 52, { yBase: 0.027, bevelRatio: 0.14 }),
  );
  const shockDarkLipMesh = new THREE.Mesh(shockDarkLipGeo, ctx.darkCoreMat);
  shockDarkLipMesh.name = 'nl_shock_dark_lip';
  shockGroup.add(shockDarkLipMesh);

  const shockCrimsonRimGeo = ctx.trackGeo(
    buildExecRingGeo(1.70, 1.84, 0.010, 52, {
      yBase: 0.045,
      scallopFreq: 8,
      scallopAmp: 0.036,
      bevelRatio: 0.24,
    }),
  );
  const shockCrimsonRimMesh = new THREE.Mesh(shockCrimsonRimGeo, ctx.primaryMat);
  shockCrimsonRimMesh.name = 'nl_shock_crimson_rim';
  shockGroup.add(shockCrimsonRimMesh);

  const shockGoldWireGeo = ctx.trackGeo(
    buildExecRingGeo(1.61, 1.67, 0.008, 48, { yBase: 0.048, bevelRatio: 0.20 }),
  );
  const shockGoldWireMesh = new THREE.Mesh(shockGoldWireGeo, ctx.secondaryMat);
  shockGoldWireMesh.name = 'nl_shock_gold_wire';
  shockGroup.add(shockGoldWireMesh);

  // --------------------------------------------------------------------------
  // 3. Hovering Fractured Dark-Sun Eclipse Emblem (centered at (0, 1.66, 0))
  // --------------------------------------------------------------------------
  const darkSunRoot = new THREE.Group();
  darkSunRoot.name = 'nl_dark_sun';
  darkSunRoot.position.set(0, TN_NL_CENTER_Y, 0);
  ctx.strikeLayer.add(darkSunRoot);
  ctx.parts['nl_dark_sun'] = darkSunRoot;

  // Aligned to slot.roll so local +X is the cleave axis and +/-Y is the split axis!
  const darkSunOrient = new THREE.Group();
  darkSunOrient.name = 'nl_dark_sun_orient';
  darkSunRoot.add(darkSunOrient);
  ctx.parts['nl_dark_sun_orient'] = darkSunOrient;

  // Central sculpted pitch-obsidian biconvex dark-sun core & faceted shell
  const darkSunCoreGroup = new THREE.Group();
  darkSunCoreGroup.name = 'nl_dark_sun_core_group';
  darkSunOrient.add(darkSunCoreGroup);
  ctx.parts['nl_dark_sun_core_group'] = darkSunCoreGroup;

  const biconvexDarkGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.18, rx: 0.02, rz: 0.02 },
        { y: -0.13, rx: 0.34, rz: 0.34 },
        { y: 0.00, rx: 0.50, rz: 0.50 },
        { y: 0.13, rx: 0.34, rz: 0.34 },
        { y: 0.18, rx: 0.02, rz: 0.02 },
      ],
      16,
      0x0d0914,
      0x2c1638,
      { bakeColor: false },
    ),
  );
  const biconvexDarkMesh = new THREE.Mesh(biconvexDarkGeo, ctx.darkCoreMat);
  biconvexDarkMesh.name = 'nl_dark_sun_void_core';
  biconvexDarkMesh.rotation.x = Math.PI * 0.5;
  darkSunCoreGroup.add(biconvexDarkMesh);

  const facetedShellGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.14, rx: 0.22, rz: 0.22, ridgeAmp: 0.08, ridgeFreq: 8 },
        { y: 0.00, rx: 0.54, rz: 0.54, ridgeAmp: 0.09, ridgeFreq: 8 },
        { y: 0.14, rx: 0.22, rz: 0.22, ridgeAmp: 0.08, ridgeFreq: 8 },
      ],
      8,
      0x14101c,
      0xd49628,
      { metallicSpec: 0.70, aoStrength: 0.30, flatFacet: true },
    ),
  );
  const facetedShellMesh = new THREE.Mesh(facetedShellGeo, ctx.shadedMat);
  facetedShellMesh.name = 'nl_dark_sun_obsidian_shell';
  facetedShellMesh.rotation.x = Math.PI * 0.5;
  darkSunCoreGroup.add(facetedShellMesh);

  // Two split semicircular fractured eclipse bezel halves (literally split apart on verdict!)
  const halfConfigs: readonly [string, number][] = [
    ['nl_eclipse_half_a', 0.06 * Math.PI],
    ['nl_eclipse_half_b', 1.06 * Math.PI],
  ];
  for (let i = 0; i < halfConfigs.length; i++) {
    const [halfName, startAng] = halfConfigs[i];
    const halfGroup = new THREE.Group();
    halfGroup.name = halfName;
    darkSunOrient.add(halfGroup);
    ctx.parts[halfName] = halfGroup;

    const halfObsidianGeo = ctx.trackGeo(
      buildExecRingGeo(0.56, 0.80, 0.14, 24, {
        xyPlane: true,
        startAngle: startAng,
        arcAngle: Math.PI * 0.88,
        scallopFreq: 6,
        scallopAmp: 0.045,
        bevelRatio: 0.24,
        shade: {
          baseHex: 0x14101c,
          rimHex: 0xd49628,
          metallicSpec: 0.72,
          aoStrength: 0.30,
        },
      }),
    );
    const halfObsidianMesh = new THREE.Mesh(halfObsidianGeo, ctx.shadedMat);
    halfObsidianMesh.name = `${halfName}_obsidian`;
    halfGroup.add(halfObsidianMesh);

    const halfGoldGeo = ctx.trackGeo(
      buildExecRingGeo(0.50, 0.58, 0.08, 22, {
        xyPlane: true,
        startAngle: startAng + 0.02,
        arcAngle: Math.PI * 0.85,
        bevelRatio: 0.20,
      }),
    );
    const halfGoldMesh = new THREE.Mesh(halfGoldGeo, ctx.secondaryMat);
    halfGoldMesh.name = `${halfName}_gold`;
    halfGroup.add(halfGoldMesh);

    const halfCrimsonGeo = ctx.trackGeo(
      buildExecRingGeo(0.76, 0.83, 0.06, 20, {
        xyPlane: true,
        startAngle: startAng + 0.08,
        arcAngle: Math.PI * 0.72,
        bevelRatio: 0.22,
      }),
    );
    const halfCrimsonMesh = new THREE.Mesh(halfCrimsonGeo, ctx.primaryMat);
    halfCrimsonMesh.name = `${halfName}_crimson`;
    halfGroup.add(halfCrimsonMesh);

    const halfVoidWedgeGeo = ctx.trackGeo(
      buildExecRingGeo(0.18, 0.49, 0.12, 18, {
        xyPlane: true,
        startAngle: startAng + 0.03,
        arcAngle: Math.PI * 0.84,
        bevelRatio: 0.18,
      }),
    );
    const halfVoidWedgeMesh = new THREE.Mesh(halfVoidWedgeGeo, ctx.darkCoreMat);
    halfVoidWedgeMesh.name = `${halfName}_void`;
    halfGroup.add(halfVoidWedgeMesh);
  }

  // Grazing-Fresnel hollow eclipse corona ring (capTop: false, capBottom: false)
  const coronaGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.24, rx: 0.74, rz: 0.74, ridgeAmp: 0.04, ridgeFreq: 8 },
        { y: 0.00, rx: 0.98, rz: 0.98, twist: 0.24, ridgeAmp: 0.05, ridgeFreq: 8 },
        { y: 0.24, rx: 0.74, rz: 0.74, twist: 0.48, ridgeAmp: 0.04, ridgeFreq: 8 },
      ],
      28,
      0x200a2a,
      0xd49428,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );
  const coronaMesh = new THREE.Mesh(coronaGeo, ctx.auraMat);
  coronaMesh.name = 'nl_eclipse_corona';
  coronaMesh.rotation.x = Math.PI * 0.5;
  darkSunRoot.add(coronaMesh);
  ctx.parts['nl_eclipse_corona'] = coronaMesh;

  // --------------------------------------------------------------------------
  // 4. Colossal Diagonal Crimson-Gold Razor Spatial Cleave (centered at (0, 1.66, 0))
  // --------------------------------------------------------------------------
  const spatialCleave = new THREE.Group();
  spatialCleave.name = 'nl_spatial_cleave';
  spatialCleave.position.set(0, TN_NL_CENTER_Y, 0);
  ctx.strikeLayer.add(spatialCleave);
  ctx.parts['nl_spatial_cleave'] = spatialCleave;

  // Pitch-obsidian razor void-cleft spine (built symmetrically around (0,0,0)!)
  const cleaveVoidGeo = ctx.trackGeo(
    buildExecFinGeo(2.38, 0.145, 0.105, 14, { symmetric: true, archY: 0.045 }),
  );
  const cleaveVoidMesh = new THREE.Mesh(cleaveVoidGeo, ctx.darkCoreMat);
  cleaveVoidMesh.name = 'nl_cleave_void_spine';
  spatialCleave.add(cleaveVoidMesh);

  // Blazing crimson-amethyst mortality slash edge (length 2.46 -> halfLen 1.23, safe at ANY roll & scale!)
  const cleaveCrimsonGeo = ctx.trackGeo(
    buildExecFinGeo(2.46, 0.235, 0.072, 14, { symmetric: true, archY: 0.055 }),
  );
  const cleaveCrimsonMesh = new THREE.Mesh(cleaveCrimsonGeo, ctx.primaryMat);
  cleaveCrimsonMesh.name = 'nl_cleave_crimson_blade';
  spatialCleave.add(cleaveCrimsonMesh);

  // Razor eclipse-gold double edge filaments framing upper & lower cleave lips
  const goldEdgeTopGeo = ctx.trackGeo(tnBuildCleaveEdgeFilament(1.18, 1, 0.185, 0.022));
  const goldEdgeTopMesh = new THREE.Mesh(goldEdgeTopGeo, ctx.secondaryMat);
  goldEdgeTopMesh.name = 'nl_cleave_gold_edge_top';
  spatialCleave.add(goldEdgeTopMesh);

  const goldEdgeBotGeo = ctx.trackGeo(tnBuildCleaveEdgeFilament(1.18, -1, 0.185, 0.022));
  const goldEdgeBotMesh = new THREE.Mesh(goldEdgeBotGeo, ctx.secondaryMat);
  goldEdgeBotMesh.name = 'nl_cleave_gold_edge_bot';
  spatialCleave.add(goldEdgeBotMesh);

  // Grazing-Fresnel spatial tear wake sheath
  const cleaveAuraGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -1.16, rx: 0.05, rz: 0.04 },
        { y: -0.58, rx: 0.25, rz: 0.15, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 0.00, rx: 0.32, rz: 0.19, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 0.58, rx: 0.25, rz: 0.15, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 1.16, rx: 0.05, rz: 0.04 },
      ],
      16,
      0x220826,
      0xe03278,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );
  const cleaveAuraMesh = new THREE.Mesh(cleaveAuraGeo, ctx.auraMat);
  cleaveAuraMesh.name = 'nl_cleave_aura_wake';
  cleaveAuraMesh.rotation.z = -Math.PI * 0.5;
  spatialCleave.add(cleaveAuraMesh);
  ctx.parts['nl_cleave_aura_wake'] = cleaveAuraMesh;

  // --------------------------------------------------------------------------
  // 5. Hit-Stop Mortality Cruciform Slash Flash (flashLayer at (0, 1.66, 0))
  // --------------------------------------------------------------------------
  const nlFlashGroup = new THREE.Group();
  nlFlashGroup.name = 'nl_flash_group';
  nlFlashGroup.position.set(0, TN_NL_CENTER_Y, 0);
  ctx.flashLayer.add(nlFlashGroup);
  ctx.flashLayer.visible = false;
  ctx.parts['nl_flash_group'] = nlFlashGroup;

  const nlFlashMainGeo = ctx.trackGeo(
    buildExecFinGeo(2.14, 0.135, 0.036, 10, { symmetric: true }),
  );
  const nlFlashMainMesh = new THREE.Mesh(nlFlashMainGeo, ctx.secondaryMat);
  nlFlashMainMesh.name = 'nl_flash_slash_main';
  nlFlashGroup.add(nlFlashMainMesh);

  const nlFlashCrossGeo = ctx.trackGeo(
    buildExecFinGeo(1.12, 0.105, 0.032, 8, { symmetric: true }),
  );
  const nlFlashCrossMesh = new THREE.Mesh(nlFlashCrossGeo, ctx.primaryMat);
  nlFlashCrossMesh.name = 'nl_flash_slash_cross';
  nlFlashCrossMesh.rotation.z = Math.PI * 0.5;
  nlFlashGroup.add(nlFlashCrossMesh);

  const nlFlashCoreGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.20, rx: 0.008, rz: 0.008 },
        { y: 0.00, rx: 0.21, rz: 0.21 },
        { y: 0.20, rx: 0.008, rz: 0.008 },
      ],
      4,
      0xf09624,
      0xffd066,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const nlFlashCoreMesh = new THREE.Mesh(nlFlashCoreGeo, ctx.secondaryMat);
  nlFlashCoreMesh.name = 'nl_flash_core';
  nlFlashGroup.add(nlFlashCoreMesh);

  // --------------------------------------------------------------------------
  // 6. 8 Sculpted Jagged Obsidian-Gold Crown Shards (debrisLayer)
  // --------------------------------------------------------------------------
  const shardsGroup = new THREE.Group();
  shardsGroup.name = 'nl_crown_shards_group';
  ctx.debrisLayer.add(shardsGroup);
  ctx.debrisLayer.visible = false;
  ctx.parts['nl_crown_shards_group'] = shardsGroup;

  const crownShardBodyGeo = ctx.trackGeo(
    buildExecLoftGeo(
      [
        { y: -0.19, rx: 0.008, rz: 0.008 },
        { y: -0.07, rx: 0.092, rz: 0.062, ridgeAmp: 0.18, ridgeFreq: 5 },
        { y: 0.06, rx: 0.106, rz: 0.072, twist: 0.28, ridgeAmp: 0.20, ridgeFreq: 5 },
        { y: 0.15, rx: 0.058, rz: 0.044, twist: 0.42, ridgeAmp: 0.14, ridgeFreq: 5 },
        { y: 0.23, rx: 0.006, rz: 0.006 },
      ],
      5,
      0x181322,
      0xdca030,
      { metallicSpec: 0.74, aoStrength: 0.28, flatFacet: true },
    ),
  );

  const crownShardGoldRidgeGeo = ctx.trackGeo(
    buildExecFinGeo(0.28, 0.044, 0.016, 5, { symmetric: true }),
  );

  const crownShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NL_CROWN_SHARDS.length; i++) {
    const cs = TN_NL_CROWN_SHARDS[i];
    const shardPivot = new THREE.Group();
    shardPivot.name = `nl_crown_shard_${i}`;
    shardPivot.position.set(Math.cos(cs.angle) * cs.r0, cs.y0, Math.sin(cs.angle) * cs.r0);
    shardsGroup.add(shardPivot);
    crownShards.push(shardPivot);

    const bodyMesh = new THREE.Mesh(crownShardBodyGeo, ctx.shadedMat);
    bodyMesh.name = `nl_crown_shard_body_${i}`;
    shardPivot.add(bodyMesh);

    const ridgeMesh = new THREE.Mesh(crownShardGoldRidgeGeo, ctx.secondaryMat);
    ridgeMesh.name = `nl_crown_shard_gold_${i}`;
    ridgeMesh.rotation.z = Math.PI * 0.5;
    ridgeMesh.position.set(0.068, 0.02, 0);
    shardPivot.add(ridgeMesh);
  }
  ctx.partLists['nl_crown_shards'] = crownShards;
}

function animateNightlordDestinedEnd(
  slot: ExecutionBurstSlot,
  ph: ExecutionBurstPhaseState,
  t: number,
): void {
  const po = slot.phaseOffset;
  const roll = clamp(safeNum(slot.roll, 0.48), -Math.PI, Math.PI);

  // Material visibility & clamped HDR pulse (<= 1.68)
  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.97, 0, 0.97);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.78 + 0.20 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.74 + 0.22 * ph.surge), 0, 0.96);

  const hdrBoost = 0.86 + 0.20 * ph.surge + 0.12 * ph.flashIntensity;
  setExecHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrBoost,
    slot.primaryRgb[1] * hdrBoost,
    slot.primaryRgb[2] * hdrBoost,
    1.68,
  );
  setExecHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrBoost,
    slot.secondaryRgb[1] * hdrBoost,
    slot.secondaryRgb[2] * hdrBoost,
    1.68,
  );

  // Ground mortality seal: reticleLayer.scale.y === 1.0 ALWAYS!
  const retS = ph.reticleScale;
  slot.reticleLayer.scale.set(retS, 1.0, retS);
  const sealGroup = slot.parts['nl_seal_group'];
  if (sealGroup) {
    sealGroup.rotation.y = -t * 0.55 - po;
  }

  // Outer expanding mortality shock-ring (net shock scale === ph.shockScale, scale.y === 1.0)
  const shockGroup = slot.parts['nl_shock_group'];
  if (shockGroup) {
    const showShock = ph.shockOpacity > 0.01 && ph.visibility > 0.01;
    shockGroup.visible = showShock;
    if (showShock) {
      const invRet = 1.0 / Math.max(0.20, retS);
      const netS = ph.shockScale * invRet;
      shockGroup.scale.set(netS, 1.0, netS);
      shockGroup.rotation.y = t * 1.15 + po;
    }
  }

  // Hovering Fractured Dark-Sun Eclipse Emblem & Splitting Halves
  const darkSun = slot.parts['nl_dark_sun'];
  const darkSunOrient = slot.parts['nl_dark_sun_orient'];
  const coreGroup = slot.parts['nl_dark_sun_core_group'];
  const halfA = slot.parts['nl_eclipse_half_a'];
  const halfB = slot.parts['nl_eclipse_half_b'];
  const corona = slot.parts['nl_eclipse_corona'];

  if (darkSun && darkSunOrient) {
    let sunScale: number;
    let splitOffset: number;
    let splitTilt: number;
    let coreScaleY: number;

    if (ph.stage === 'lock') {
      const a = easeOutCubic(ph.lock);
      sunScale = lerp(0.42, 1.0, a);
      splitOffset = 0.0;
      splitTilt = 0.0;
      coreScaleY = 1.0;
      // Menacing spin while coalescing before the cleave locks the fracture plane
      darkSunOrient.rotation.z = roll + (1 - a) * 0.85;
    } else if (ph.stage === 'verdict') {
      const sever = clamp(ph.strikeDrive, 0, 1.22);
      sunScale = 1.0 + 0.06 * Math.sin(ph.verdict * Math.PI);
      splitOffset = lerp(0.0, 0.25, sever); // peaks at ~0.305m overshoot then settles to 0.26m!
      splitTilt = lerp(0.0, 0.085, sever);
      coreScaleY = lerp(1.0, 0.22, smoothstep(0.12, 0.72, ph.verdict));
      darkSunOrient.rotation.z = roll;
    } else if (ph.stage === 'hold') {
      const breathe = Math.sin(t * 4.2 + po) * 0.016;
      sunScale = 1.0 + breathe;
      splitOffset = 0.26 + Math.sin(t * 3.6 + po) * 0.020;
      splitTilt = 0.085 + Math.sin(t * 3.0 + po) * 0.015;
      coreScaleY = 0.22;
      darkSunOrient.rotation.z = roll;
    } else {
      const fe = smoothstep(0, 1, ph.fade);
      sunScale = lerp(1.0, 0.68, fe);
      splitOffset = lerp(0.26, 0.40, fe);
      splitTilt = lerp(0.085, 0.16, fe);
      coreScaleY = lerp(0.22, 0.06, fe);
      darkSunOrient.rotation.z = roll;
    }

    darkSun.position.set(0, TN_NL_CENTER_Y + Math.sin(t * 2.8 + po) * 0.025, 0);
    darkSun.scale.set(sunScale, sunScale, sunScale);

    if (coreGroup) {
      coreGroup.scale.set(1.0, coreScaleY, 1.0);
    }
    if (halfA) {
      halfA.position.set(0, splitOffset, 0);
      halfA.rotation.z = splitTilt;
    }
    if (halfB) {
      halfB.position.set(0, -splitOffset, 0);
      halfB.rotation.z = -splitTilt;
    }
    if (corona) {
      corona.rotation.y = t * 1.4 + po;
      const cS = 1.0 + 0.08 * ph.surge + (ph.stage === 'verdict' ? 0.10 * ph.verdict : 0);
      corona.scale.set(cS, 1.0, cS);
    }
  }

  // Colossal Diagonal Crimson-Gold Razor Spatial Cleave (centered at (0, 1.66, 0), rotated by slot.roll)
  const spatialCleave = slot.parts['nl_spatial_cleave'];
  if (spatialCleave) {
    spatialCleave.rotation.z = roll;

    let cleaveSX: number;
    let cleaveSY: number;
    let cleaveSZ: number;

    if (ph.stage === 'lock') {
      const a = easeOutCubic(ph.lock);
      cleaveSX = lerp(0.18, 0.56, a);
      cleaveSY = lerp(0.12, 0.22, a);
      cleaveSZ = lerp(0.35, 0.52, a);
    } else if (ph.stage === 'verdict') {
      // Explosive diagonal slash with 1.20x overshoot (clamped <= 1.14 in X so minY >= 0.193m world even at vertical roll!)
      const d = clamp(ph.strikeDrive, 0, 1.22);
      cleaveSX = clamp(lerp(0.56, 1.04, d), 0.50, 1.14);
      cleaveSY = clamp(lerp(0.22, 1.02, d), 0.20, 1.22);
      cleaveSZ = clamp(lerp(0.52, 1.08, d), 0.50, 1.18);
    } else if (ph.stage === 'hold') {
      const pulse = Math.sin(t * 6.8 + po);
      cleaveSX = 1.02 + 0.025 * pulse;
      cleaveSY = 0.96 + 0.06 * pulse;
      cleaveSZ = 1.0 + 0.04 * pulse;
    } else {
      const fe = smoothstep(0, 1, ph.fade);
      cleaveSX = lerp(1.02, 0.66, fe);
      cleaveSY = lerp(0.96, 0.08, fe);
      cleaveSZ = lerp(1.0, 0.24, fe);
    }

    spatialCleave.scale.set(cleaveSX, cleaveSY, cleaveSZ);
  }

  // Hit-Stop Mortality Cruciform Slash Flash (strictly during verdict flashIntensity spike)
  const showFlash = ph.flashIntensity > 0.02 && ph.visibility > 0.01;
  slot.flashLayer.visible = showFlash;
  if (showFlash) {
    const nlFlash = slot.parts['nl_flash_group'];
    if (nlFlash) {
      nlFlash.rotation.z = roll;
      const fs = lerp(0.36, 1.18, ph.flashIntensity);
      nlFlash.scale.set(fs, fs, fs);
    }
  }

  // 8 Obsidian-Gold Crown Shards blasting radially outward (strictly y >= 0.62m local -> >= 0.27m world)
  const showDebris = ph.debrisFrac > 0.005 && ph.visibility > 0.01;
  slot.debrisLayer.visible = showDebris;
  const crownShards = slot.partLists['nl_crown_shards'];
  if (showDebris && crownShards) {
    const df = clamp(ph.debrisFrac, 0, 1);
    const fadeShrink = ph.stage === 'fade' ? lerp(1.0, 0.28, smoothstep(0, 1, ph.fade)) : 1.0;
    const shardPop = smoothstep(0.0, 0.14, df) * fadeShrink;

    for (let i = 0; i < crownShards.length && i < TN_NL_CROWN_SHARDS.length; i++) {
      const sh = crownShards[i];
      const cs = TN_NL_CROWN_SHARDS[i];
      const r = lerp(cs.r0, cs.r1, df);
      const lift = Math.sin(df * Math.PI) * 0.22;
      const py = Math.max(0.62, lerp(cs.y0, cs.y1, df) + lift);
      sh.position.set(Math.cos(cs.angle) * r, py, Math.sin(cs.angle) * r);
      sh.rotation.set(
        cs.rotX + df * cs.spinX,
        cs.rotY + df * cs.spinY,
        cs.rotZ + df * cs.spinZ,
      );
      const sc = cs.scale * shardPop;
      sh.scale.set(sc, sc, sc);
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildExecSlotInternal(kind: ExecutionBurstKind, slotIndex: number): ExecutionBurstSlot {
  const spec = SPEC_BY_KIND.get(kind) ?? EXECUTION_BURST_SPECS[0];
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

  const auraMat = createExecAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `execution_burst_${kind}_${slotIndex}`;
  root.visible = false;

  const execPivot = new THREE.Group();
  execPivot.name = `execution_burst_pivot_${kind}_${slotIndex}`;
  execPivot.rotation.order = 'YXZ';
  root.add(execPivot);

  const reticleLayer = new THREE.Group();
  reticleLayer.name = `execution_burst_reticle_${kind}_${slotIndex}`;
  execPivot.add(reticleLayer);

  const strikeLayer = new THREE.Group();
  strikeLayer.name = `execution_burst_strike_${kind}_${slotIndex}`;
  execPivot.add(strikeLayer);

  const debrisLayer = new THREE.Group();
  debrisLayer.name = `execution_burst_debris_${kind}_${slotIndex}`;
  execPivot.add(debrisLayer);

  const flashLayer = new THREE.Group();
  flashLayer.name = `execution_burst_flash_${kind}_${slotIndex}`;
  execPivot.add(flashLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: ExecutionBurstBuildCtx = {
    kind,
    spec,
    reticleLayer,
    strikeLayer,
    debrisLayer,
    flashLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_verdict_cleave') {
    buildSolarVerdictCleaveSlot(ctx);
  } else if (kind === 'glacial_shatter_judgment') {
    buildGlacialShatterJudgmentSlot(ctx);
  } else if (kind === 'tempest_thunder_verdict') {
    buildTempestThunderVerdictSlot(ctx);
  } else {
    buildNightlordDestinedEndSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    execPivot,
    reticleLayer,
    strikeLayer,
    debrisLayer,
    flashLayer,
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
    scaleFactor: spec.defaultScale,
    yaw: 0,
    roll: spec.defaultRoll,
    stage: 'lock',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.61,
  };
}

function animateExecSlot(slot: ExecutionBurstSlot, ph: ExecutionBurstPhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.88, 0, 0.92);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  // Keep vertical scale >= 0.72 so grounded floor reticles (y >= 0.018) NEVER dip below minY = 0.01m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.execPivot.scale.set(s, Math.max(0.75, s), s);
  slot.execPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_verdict_cleave') {
    animateSolarVerdictCleave(slot, ph, t);
  } else if (slot.kind === 'glacial_shatter_judgment') {
    animateGlacialShatterJudgment(slot, ph, t);
  } else if (slot.kind === 'tempest_thunder_verdict') {
    animateTempestThunderVerdict(slot, ph, t);
  } else {
    animateNightlordDestinedEnd(slot, ph, t);
  }
}

/**
 * Builds a standalone sculpted 3D execution finisher burst model posed at verdict impact apex (`u = 0.30`)
 * for codex previews, studio inspection, or direct scene mounting.
 */
export function createExecutionBurstModel(kind: ExecutionBurstKind): ExecutionBurstModel {
  const safeKind: ExecutionBurstKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_verdict_cleave';
  const slot = buildExecSlotInternal(safeKind, 0);
  slot.root.visible = true;
  slot.active = true;
  const ph = evalExecutionBurstPhase(0.30, 1.25, 0);
  animateExecSlot(slot, ph, 1.25);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    execPivot: slot.execPivot,
    reticleLayer: slot.reticleLayer,
    strikeLayer: slot.strikeLayer,
    debrisLayer: slot.debrisLayer,
    flashLayer: slot.flashLayer,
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

function extractVec3(v: ExecutionBurstVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (0.00 deg drift!). */
function extractAimYaw(forwardOrYaw: ExecutionBurstAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Soul-Shatter Execution Finisher Bursts.
 */
export class ExecutionBurstVfxView {
  public readonly group: THREE.Group;
  private readonly slots: ExecutionBurstSlot[] = [];
  private readonly poolsByKind: Record<ExecutionBurstKind, ExecutionBurstSlot[]>;
  private readonly instanceCache: ExecutionBurstInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'execution_burst_vfx_root';

    this.poolsByKind = {
      solar_verdict_cleave: [],
      glacial_shatter_judgment: [],
      tempest_thunder_verdict: [],
      nightlord_destined_end: [],
    };

    for (let k = 0; k < EXECUTION_BURST_KINDS.length; k++) {
      const kind = EXECUTION_BURST_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < EXECUTION_BURST_POOL_PER_KIND; i++) {
        const slot = buildExecSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) an execution finisher burst at `targetGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: ExecutionBurstKind,
    targetGroundPos: ExecutionBurstVec3Like,
    forwardOrYaw?: ExecutionBurstAimInput,
    opts?: ExecutionBurstSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: ExecutionBurstKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_verdict_cleave';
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

    const [ox, oy, oz] = extractVec3(targetGroundPos);
    const yaw = extractAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const roll = safeNum(opts?.roll, chosen.spec.defaultRoll);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    if (opts && typeof opts.colorHex === 'number' && Number.isFinite(opts.colorHex)) {
      const [lr, lg, lb] = srgbHexToLinear(opts.colorHex);
      const maxC = Math.max(lr, lg, lb, 1e-4);
      const normScale = 1.56 / maxC;
      chosen.primaryRgb[0] = clamp(lr * normScale, 0.08, 1.66);
      chosen.primaryRgb[1] = clamp(lg * normScale, 0.08, 1.66);
      chosen.primaryRgb[2] = clamp(lb * normScale, 0.08, 1.66);
      chosen.auraMat.uniforms.uPrimaryColor.value.setRGB(
        chosen.primaryRgb[0],
        chosen.primaryRgb[1],
        chosen.primaryRgb[2],
      );
    } else {
      chosen.primaryRgb[0] = chosen.spec.primaryHdr[0];
      chosen.primaryRgb[1] = chosen.spec.primaryHdr[1];
      chosen.primaryRgb[2] = chosen.spec.primaryHdr[2];
      chosen.auraMat.uniforms.uPrimaryColor.value.setRGB(
        chosen.primaryRgb[0],
        chosen.primaryRgb[1],
        chosen.primaryRgb[2],
      );
    }

    chosen.secondaryRgb[0] = chosen.spec.secondaryHdr[0];
    chosen.secondaryRgb[1] = chosen.spec.secondaryHdr[1];
    chosen.secondaryRgb[2] = chosen.spec.secondaryHdr[2];

    chosen.active = true;
    chosen.id = this.nextId++;
    chosen.spawnSeq = ++this.spawnCounter;
    chosen.duration = duration;
    chosen.age = initProg * duration;
    chosen.scaleFactor = scaleFactor;
    chosen.yaw = yaw;
    chosen.roll = roll;
    chosen.root.position.set(ox, Math.max(0, oy), oz);
    chosen.root.visible = true;

    const ph = evalExecutionBurstPhase(initProg, this.simTime, chosen.phaseOffset);
    animateExecSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active execution finisher bursts with zero per-frame heap allocations. */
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
        slot.stage = 'fade';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalExecutionBurstPhase(u, t, slot.phaseOffset);
      animateExecSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly ExecutionBurstInstance[] {
    this.instanceCache.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      this.instanceCache.push({
        id: s.id,
        kind: s.kind,
        stage: s.stage,
        progress: s.progress,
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
      s.stage = 'lock';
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
