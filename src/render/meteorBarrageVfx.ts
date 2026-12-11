/**
 * Sculpted 3D Elemental Meteor & Astral Bombardment Sky-Fall Combat VFX (Milestone B32).
 *
 * Four iconic sky-fall barrage archetypes:
 *   1. `solar_crucible_meteor`     — Craggy volcanic-obsidian & molten-gold comet, spinning sun-halo collar, swept flame-cone wake & ember shock-ring
 *   2. `glacial_comet_hail`        — Hexagonal royal-sapphire star-prism comet + 3 tumbling ice-lance escort shards, unidirectional cryo slipstream & crystal burst
 *   3. `tempest_thunderbolt_lance` — Fluted dragon-bronze orbital storm-spear, twin swept fins, organic braided lightning filaments & thunderclap shock-ring
 *   4. `nightlord_eclipse_star`    — Split obsidian-gold Dark-Sun Star (centered cleanly at origin), 2 orbiting gilded ring-fragments, violet-gold wake & eclipse corona
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (THREE.NormalBlending exclusively on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= METEOR_BARRAGE_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.635
 *   - True grazing Fresnel-rim aura shaders ONLY (low center alpha ~0.12 + unidirectional longitudinal flow;
 *     ZERO diamond fishnet grids, ZERO crossing-sine waffle/polka-dots, ZERO uniform alternating sawtooth zigzags)
 *   - Exact YXZ diagonal descent alignment (0.00 deg drift) and strict ground clearance (minY >= 0.01 across u in [0, 1])
 *   - Zero-allocation 12-slot pool (3 x 4) with full NaN/Infinity input sanitization and 0 unnamed nodes
 */

import * as THREE from 'three';

export const METEOR_BARRAGE_KINDS = [
  'solar_crucible_meteor',
  'glacial_comet_hail',
  'tempest_thunderbolt_lance',
  'nightlord_eclipse_star',
] as const;

export type MeteorBarrageKind = (typeof METEOR_BARRAGE_KINDS)[number];
export type MeteorBarrageStage = 'telegraph' | 'descent' | 'impact' | 'dissipate';

export const METEOR_BARRAGE_MAX_HDR = 1.80;
export const METEOR_BARRAGE_POOL_PER_KIND = 3;
export const METEOR_BARRAGE_POOL_SIZE = METEOR_BARRAGE_KINDS.length * METEOR_BARRAGE_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface MeteorBarrageSpec {
  readonly key: MeteorBarrageKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly defaultAngle: number;       // Descent tilt from vertical (radians)
  readonly defaultStartDist: number;   // Plunge distance along diagonal axis (m)
  readonly impactCenterY: number;      // Center height of meteor at impact contact (keeps minY >= 0.08m)
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.72 so ACES Filmic preserves color saturation with 0% clipped white)
export const METEOR_BARRAGE_SPECS: readonly MeteorBarrageSpec[] = [
  {
    key: 'solar_crucible_meteor',
    label: 'Solar Crucible Meteor',
    subtitle: 'Craggy Obsidian-Molten Core, Sun-Halo Collar, Flame Wake & Ember Shock-Ring',
    defaultDuration: 2.35,
    defaultScale: 1.0,
    defaultAngle: 0.44,
    defaultStartDist: 10.5,
    impactCenterY: 0.86,
    patternKind: 0.0,
    primaryHdr: [1.62, 0.98, 0.16],
    secondaryHdr: [1.56, 0.42, 0.08],
    auraCoreRgb: [0.12, 0.040, 0.008],
    darkCoreRgb: [0.052, 0.020, 0.008],
  },
  {
    key: 'glacial_comet_hail',
    label: 'Glacial Comet Hail',
    subtitle: 'Hexagonal Sapphire Star-Prism Comet, 3 Ice-Lance Escorts & Cryo Crystal Burst',
    defaultDuration: 2.25,
    defaultScale: 1.0,
    defaultAngle: 0.40,
    defaultStartDist: 10.8,
    impactCenterY: 0.88,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.24, 1.66],
    secondaryHdr: [0.46, 1.44, 1.56],
    auraCoreRgb: [0.018, 0.062, 0.165],
    darkCoreRgb: [0.016, 0.040, 0.105],
  },
  {
    key: 'tempest_thunderbolt_lance',
    label: 'Tempest Thunderbolt Lance',
    subtitle: 'Fluted Dragon-Bronze Storm-Spear, Braided Arc Filaments & Thunderclap Ring',
    defaultDuration: 2.10,
    defaultScale: 1.0,
    defaultAngle: 0.36,
    defaultStartDist: 11.4,
    impactCenterY: 1.18,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.26, 1.66],
    secondaryHdr: [1.50, 1.06, 0.18],
    auraCoreRgb: [0.022, 0.038, 0.145],
    darkCoreRgb: [0.018, 0.028, 0.086],
  },
  {
    key: 'nightlord_eclipse_star',
    label: 'Nightlord Eclipse Star',
    subtitle: 'Split Obsidian-Gold Dark-Sun Core, Orbiting Ring Fragments & Eclipse Corona',
    defaultDuration: 2.50,
    defaultScale: 1.0,
    defaultAngle: 0.42,
    defaultStartDist: 10.6,
    impactCenterY: 0.92,
    patternKind: 3.0,
    primaryHdr: [0.72, 0.18, 1.52],
    secondaryHdr: [1.50, 0.94, 0.18],
    auraCoreRgb: [0.026, 0.008, 0.058],
    darkCoreRgb: [0.014, 0.006, 0.032],
  },
];

const SPEC_BY_KIND = new Map<MeteorBarrageKind, MeteorBarrageSpec>(
  METEOR_BARRAGE_SPECS.map((s) => [s.key, s]),
);

export type MeteorBarrageVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export interface MeteorBarrageSpawnOpts {
  readonly scale?: number;
  readonly duration?: number;
  readonly angle?: number;           // Descent tilt from vertical in radians [0.12..0.78]
  readonly yaw?: number;             // Horizontal compass azimuth (radians, YXZ order)
  readonly startDist?: number;       // Initial distance along descent axis [4.0..20.0]
  readonly colorHex?: number;
  readonly initialProgress?: number; // uNorm in [0..0.999]
  readonly uNorm?: number;           // Alias for initialProgress
}

export interface MeteorBarrageInstance {
  readonly id: number;
  readonly kind: MeteorBarrageKind;
  readonly stage: MeteorBarrageStage;
  readonly progress: number;
  readonly yaw: number;
  readonly angle: number;
  readonly active: boolean;
}

export interface MeteorBarrageModel {
  readonly kind: MeteorBarrageKind;
  readonly spec: MeteorBarrageSpec;
  readonly root: THREE.Group;
  readonly barragePivot: THREE.Group;
  readonly telegraphLayer: THREE.Group;
  readonly meteorPivot: THREE.Group;
  readonly debrisLayer: THREE.Group;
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

/** Sets an HDR color while strictly clamping every channel to <= METEOR_BARRAGE_MAX_HDR (1.80). */
function setMeteorHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.72,
): void {
  const cap = Math.min(safeNum(maxCap, 1.72), METEOR_BARRAGE_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface MeteorBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const METEOR_KEY_DIR = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const METEOR_FILL_DIR = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
const METEOR_VIEW_DIR = new THREE.Vector3(0.32, 0.48, 0.82).normalize();
const METEOR_HALF_VEC = new THREE.Vector3().addVectors(METEOR_KEY_DIR, METEOR_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.635 on EVERY vertex so world-space
 * upward-facing facets never exceed 0.65 linear luminance under any rotation or tilt.
 */
function bakeMeteorSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: MeteorBakeOpts,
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
  const metallicSpec = opts.metallicSpec ?? 0.36;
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

    const keyDot = Math.max(0, nx * METEOR_KEY_DIR.x + ny * METEOR_KEY_DIR.y + nz * METEOR_KEY_DIR.z);
    const fillDot = Math.max(0, nx * METEOR_FILL_DIR.x + ny * METEOR_FILL_DIR.y + nz * METEOR_FILL_DIR.z);
    const hemi = 0.28 + 0.30 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * METEOR_VIEW_DIR.x + ny * METEOR_VIEW_DIR.y + nz * METEOR_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.54;

    const ndh = Math.max(0, nx * METEOR_HALF_VEC.x + ny * METEOR_HALF_VEC.y + nz * METEOR_HALF_VEC.z);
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

export interface MeteorLoftRing {
  readonly y: number;
  readonly rx: number;
  readonly rz?: number;
  readonly xOffset?: number;
  readonly zOffset?: number;
  readonly twist?: number;
  readonly ridgeAmp?: number;
  readonly ridgeFreq?: number;
  readonly cragAmp?: number;
  readonly cragSeed?: number;
}

/**
 * Builds a sculpted multi-ring faceted lofted mesh (craggy basalt meteor cores, hexagonal
 * glacial comets, fluted dragon-bronze spearheads, conical slipstream wakes, impact debris)
 * with clean longitudinal UVs (`v` along local Y!) and optional baked vertex shading.
 */
function buildMeteorLoftGeo(
  rings: readonly MeteorLoftRing[],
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
    const cragAmp = ring.cragAmp ?? 0;
    const cragSeed = ring.cragSeed ?? 0;
    const vCoord = rCount > 1 ? ri / (rCount - 1) : 0;

    for (let si = 0; si <= segs; si++) {
      const frac = si / segs;
      const wrapIdx = si === segs ? 0 : si;
      const a = frac * TAU + twist;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ridge = ridgeAmp !== 0 ? 1 + ridgeAmp * Math.cos(a * ridgeFreq) : 1;
      const crag = cragAmp !== 0
        ? 1 + cragAmp * (
          0.55 * Math.sin(wrapIdx * 2.17 + ri * 1.63 + cragSeed)
          + 0.45 * Math.cos(wrapIdx * 3.41 - ri * 2.29 + cragSeed * 1.7)
        )
        : 1;
      const px = ca * rx * ridge * crag + xOff;
      const pz = sa * rz * ridge * crag + zOff;
      pushPt(px, ring.y, pz, frac, vCoord);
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
    bakeMeteorSculptedGeo(geo, {
      baseHex,
      rimHex,
      aoStrength: opts?.aoStrength ?? 0.28,
      metallicSpec: opts?.metallicSpec ?? 0.36,
    });
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted beveled horizontal ring or segmented arc band (strictly y >= yBase).
 * Used for ground telegraph reticles, shock-coronas, spinning sun-halos, and fractured eclipse rings.
 */
function buildMeteorRingGeo(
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
    readonly shade?: MeteorBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const y0 = opts?.yBase ?? 0.016;
  const h = Math.max(0.002, height);
  const y1 = y0 + h;
  const yMid = y0 + h * 0.60;
  const sFreq = opts?.scallopFreq ?? 0;
  const sAmp = opts?.scallopAmp ?? 0;
  const isAmp = opts?.innerScallopAmp ?? 0;
  const startA = opts?.startAngle ?? 0;
  const arcA = opts?.arcAngle ?? TAU;
  const fullLoop = Math.abs(arcA - TAU) < 1e-3;
  const bevel = clamp(opts?.bevelRatio ?? 0.14, 0.04, 0.35);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringStride = 5;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = startA + f * arcA;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sWave = sFreq > 0 ? Math.cos(a * sFreq) : 0;
    const rIn = Math.max(0.02, innerR + isAmp * sWave);
    const rOut = Math.max(rIn + 0.015, outerR + sAmp * sWave);
    const span = rOut - rIn;
    const rInTop = rIn + span * bevel;
    const rOutTop = rOut - span * bevel;

    positions.push(ca * rIn, y0, sa * rIn);
    uvs.push(f, 0.0);
    positions.push(ca * rInTop, y1, sa * rInTop);
    uvs.push(f, 0.25);
    positions.push(ca * rOutTop, y1, sa * rOutTop);
    uvs.push(f, 0.72);
    positions.push(ca * rOut, yMid, sa * rOut);
    uvs.push(f, 0.90);
    positions.push(ca * rOut, y0, sa * rOut);
    uvs.push(f, 1.0);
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
    bakeMeteorSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a grounded horizontal polygonal telegraph disc (`y >= yBase`) with clean radial UVs
 * (`u` = angle frac, `v` = radial distance `[0..1]`) so the unidirectional flow shader sweeps
 * crisply outward/inward along `v` with zero grid artifacts.
 */
function buildMeteorDiscGeo(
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
 * Builds a sculpted diamond-section tapered blade / fin / telegraph spear-ray along +X.
 */
function buildMeteorFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 6,
  opts?: {
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: MeteorBakeOpts;
  },
): THREE.BufferGeometry {
  const n = Math.max(2, Math.floor(steps));
  const archY = opts?.archY ?? 0;
  const sweepZ = opts?.sweepZ ?? 0;
  const taperStart = opts?.taperStart ?? 0.34;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x = f * length;
    const y = archY * Math.sin(f * Math.PI);
    const z = sweepZ * f * f;

    let wEnv: number;
    if (f < 0.14) {
      wEnv = lerp(0.28, 1.0, f / 0.14);
    } else if (f < taperStart) {
      wEnv = 1.0;
    } else {
      const tf = (f - taperStart) / Math.max(1e-4, 1 - taperStart);
      wEnv = Math.max(0.02, Math.pow(1 - tf, 1.35));
    }

    const hw = halfWidth * wEnv;
    const ht = thickness * (0.24 + 0.76 * wEnv);

    positions.push(x, y + ht, z);
    uvs.push(0.0, f);
    positions.push(x, y, z + hw);
    uvs.push(0.33, f);
    positions.push(x, y - ht, z);
    uvs.push(0.66, f);
    positions.push(x, y, z - hw);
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
  positions.push(0, 0, 0);
  uvs.push(0.5, 0);
  for (let k = 0; k < 4; k++) {
    indices.push(rootC, (k + 1) % 4, k);
  }
  const tipC = positions.length / 3;
  positions.push(length, 0, sweepZ);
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
    bakeMeteorSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted tube/ribbon along arbitrary 3D points with per-point radii.
 * Ideal for swept solar tail-flames, organic non-uniform braided lightning filaments, and eclipse streaks.
 */
function buildMeteorTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: MeteorBakeOpts;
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

    const r = Math.max(0.002, radii[Math.min(i, radii.length - 1)] ?? 0.03);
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
    bakeMeteorSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. True Grazing Fresnel-Rim & Unidirectional Longitudinal Slipstream Shader
// ============================================================================

const METEOR_AURA_VERT = /* glsl */ `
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
 * True grazing Fresnel-rim & unidirectional longitudinal slipstream shader.
 * - Low center alpha (~0.12..0.18 facing camera) so solid sculpted cores read sharply inside wakes!
 * - Unidirectional longitudinal FBM streaks flowing along vUv.y (NO crossing-sine grids,
 *   NO diamond fishnets, NO polka-dots, NO waffle patterns!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.70)) <= 1.80 HDR.
 */
const METEOR_AURA_FRAG = /* glsl */ `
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

    // Periodic angular coordinate around cone/tube circumference (seamless wrap at u=0/1)
    float uAng = vUv.x * 6.2831853;
    vec2 seamUv = vec2(cos(uAng), sin(uAng));

    // Unidirectional longitudinal flow along vUv.y (nose=0 -> wake tail=1)
    float v = clamp(vUv.y, 0.0, 1.0);
    float flowSpeed = uPatternKind < 0.5 ? 2.4 : (uPatternKind < 1.5 ? 2.0 : (uPatternKind < 2.5 ? 3.2 : 2.1));
    float flowV = v * 3.8 - uTime * flowSpeed;

    // Smooth single-direction FBM slipstream streaks (ZERO crossing-sine fishnets/polka-dots!)
    vec2 streakCoord = vec2(seamUv.x * 1.85 + seamUv.y * 0.95, flowV);
    float nA = fbm3(streakCoord);
    float nB = fbm3(vec2(seamUv.y * 2.2 - seamUv.x * 0.85, flowV * 1.45 + nA * 0.90));
    float stream = smoothstep(0.38, 0.84, nB);

    // Crisp longitudinal edge-fade at very tip & tail so cones never show hard flat seams
    float noseFade = smoothstep(0.0, 0.10, v);
    float tailFade = 1.0 - smoothstep(0.76, 1.0, v);
    float lenEnv = noseFade * tailFade;

    float accentMix = clamp(stream * 0.72 + (1.0 - v) * 0.35, 0.0, 1.0);
    float rimIntensity = clamp(fresnel * 1.05 + stream * 0.42 * (0.35 + 0.65 * fresnel), 0.0, 1.0);

    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, accentMix);
    float boost = 0.84 + 0.16 * uSurge;
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.70));

    // Low center alpha (~0.12..0.16 facing camera) ramping smoothly to crisp Fresnel edge
    float centerAlpha = 0.12 + 0.10 * stream;
    float edgeAlpha = 0.76 + 0.16 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * lenEnv * uOpacity;
    alpha = clamp(alpha, 0.0, 0.92);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

function createMeteorAuraMaterial(spec: MeteorBarrageSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: METEOR_AURA_VERT,
    fragmentShader: METEOR_AURA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.90 },
      uSurge: { value: 0.5 },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Choreography Evaluator & Pool Slot Contract
// ============================================================================

export interface MeteorBarragePhaseState {
  readonly u: number;
  readonly stage: MeteorBarrageStage;
  readonly telegraph: number;    // 0..1 during telegraph lock-in (0.00..0.18)
  readonly descent: number;      // 0..1 during accelerating descent (0.18..0.64)
  readonly impact: number;       // 0..1 during explosive detonation (0.64..0.76)
  readonly dissipate: number;    // 0..1 during debris fadeout (0.76..1.00)
  readonly descentFrac: number;  // 0 (high start) -> 1 (at impact contact), pow(t, 1.85)
  readonly meteorScale: number;  // Materialize -> full flight -> impact shatter/shrink
  readonly wakeStretch: number;  // Longitudinal wake stretch along plunge speed
  readonly reticleScale: number; // Ground telegraph lock-in & fade
  readonly shockScale: number;   // 0 before impact -> 1.15x overshoot on detonation -> expand/fade
  readonly shockOpacity: number; // Shock-corona opacity
  readonly debrisFrac: number;   // 0 before impact -> 1 outward dispersion
  readonly surge: number;        // 0..1 energetic glow intensity
  readonly visibility: number;   // Overall envelope
}

const METEOR_PHASE_SCRATCH: {
  u: number;
  stage: MeteorBarrageStage;
  telegraph: number;
  descent: number;
  impact: number;
  dissipate: number;
  descentFrac: number;
  meteorScale: number;
  wakeStretch: number;
  reticleScale: number;
  shockScale: number;
  shockOpacity: number;
  debrisFrac: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'telegraph',
  telegraph: 0,
  descent: 0,
  impact: 0,
  dissipate: 0,
  descentFrac: 0,
  meteorScale: 1,
  wakeStretch: 1,
  reticleScale: 1,
  shockScale: 0,
  shockOpacity: 0,
  debrisFrac: 0,
  surge: 0.5,
  visibility: 1,
};

function evalMeteorBarragePhase(uRaw: number, t: number, phaseOffset: number): MeteorBarragePhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(t * 7.2 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    const snap = easeOutBack(a, 1.45);
    METEOR_PHASE_SCRATCH.u = u;
    METEOR_PHASE_SCRATCH.stage = 'telegraph';
    METEOR_PHASE_SCRATCH.telegraph = a;
    METEOR_PHASE_SCRATCH.descent = 0;
    METEOR_PHASE_SCRATCH.impact = 0;
    METEOR_PHASE_SCRATCH.dissipate = 0;
    METEOR_PHASE_SCRATCH.descentFrac = 0;
    METEOR_PHASE_SCRATCH.meteorScale = clamp(smoothstep(0.18, 1.0, a), 0.15, 1.0);
    METEOR_PHASE_SCRATCH.wakeStretch = lerp(0.45, 0.85, a);
    METEOR_PHASE_SCRATCH.reticleScale = clamp(lerp(0.22, 1.0, snap), 0.20, 1.12);
    METEOR_PHASE_SCRATCH.shockScale = 0.01;
    METEOR_PHASE_SCRATCH.shockOpacity = 0;
    METEOR_PHASE_SCRATCH.debrisFrac = 0;
    METEOR_PHASE_SCRATCH.surge = 0.35 + 0.30 * a + 0.10 * pulse;
    METEOR_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.25, a);
  } else if (u < 0.64) {
    const d = (u - 0.18) / 0.46;
    const accel = Math.pow(d, 1.85);
    METEOR_PHASE_SCRATCH.u = u;
    METEOR_PHASE_SCRATCH.stage = 'descent';
    METEOR_PHASE_SCRATCH.telegraph = 1;
    METEOR_PHASE_SCRATCH.descent = d;
    METEOR_PHASE_SCRATCH.impact = 0;
    METEOR_PHASE_SCRATCH.dissipate = 0;
    METEOR_PHASE_SCRATCH.descentFrac = accel;
    METEOR_PHASE_SCRATCH.meteorScale = 1.0 + 0.06 * accel;
    METEOR_PHASE_SCRATCH.wakeStretch = lerp(0.85, 1.48, accel);
    METEOR_PHASE_SCRATCH.reticleScale = 1.0 + 0.04 * Math.sin(d * TAU * 2.0);
    METEOR_PHASE_SCRATCH.shockScale = 0.01;
    METEOR_PHASE_SCRATCH.shockOpacity = 0;
    METEOR_PHASE_SCRATCH.debrisFrac = 0;
    METEOR_PHASE_SCRATCH.surge = 0.58 + 0.36 * accel;
    METEOR_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.76) {
    const imp = (u - 0.64) / 0.12;
    const corona = easeOutBack(imp, 1.95); // Snaps to ~1.15x overshoot!
    METEOR_PHASE_SCRATCH.u = u;
    METEOR_PHASE_SCRATCH.stage = 'impact';
    METEOR_PHASE_SCRATCH.telegraph = 1;
    METEOR_PHASE_SCRATCH.descent = 1;
    METEOR_PHASE_SCRATCH.impact = imp;
    METEOR_PHASE_SCRATCH.dissipate = 0;
    METEOR_PHASE_SCRATCH.descentFrac = 1.0;
    // Compress & break apart cleanly on impact contact
    METEOR_PHASE_SCRATCH.meteorScale = clamp(lerp(1.06, 0.22, smoothstep(0.08, 1.0, imp)), 0.14, 1.10);
    METEOR_PHASE_SCRATCH.wakeStretch = lerp(1.48, 0.30, easeOutCubic(imp));
    METEOR_PHASE_SCRATCH.reticleScale = lerp(1.0, 1.14, Math.sin(imp * Math.PI));
    METEOR_PHASE_SCRATCH.shockScale = clamp(lerp(0.24, 1.05, corona), 0.20, 1.18);
    METEOR_PHASE_SCRATCH.shockOpacity = clamp(1.0 - 0.12 * imp, 0, 1);
    METEOR_PHASE_SCRATCH.debrisFrac = easeOutCubic(imp) * 0.45;
    METEOR_PHASE_SCRATCH.surge = 1.0 - 0.15 * imp;
    METEOR_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const f = (u - 0.76) / 0.24;
    const ease = smoothstep(0, 1, f);
    const vis = 1 - easeOutCubic(f);
    METEOR_PHASE_SCRATCH.u = u;
    METEOR_PHASE_SCRATCH.stage = 'dissipate';
    METEOR_PHASE_SCRATCH.telegraph = 1;
    METEOR_PHASE_SCRATCH.descent = 1;
    METEOR_PHASE_SCRATCH.impact = 1;
    METEOR_PHASE_SCRATCH.dissipate = f;
    METEOR_PHASE_SCRATCH.descentFrac = 1.0;
    METEOR_PHASE_SCRATCH.meteorScale = clamp(lerp(0.22, 0.02, ease), 0.01, 0.24);
    METEOR_PHASE_SCRATCH.wakeStretch = 0.20;
    METEOR_PHASE_SCRATCH.reticleScale = lerp(1.0, 0.48, ease);
    METEOR_PHASE_SCRATCH.shockScale = lerp(1.12, 1.38, ease);
    METEOR_PHASE_SCRATCH.shockOpacity = clamp(vis * 0.92, 0, 1);
    METEOR_PHASE_SCRATCH.debrisFrac = lerp(0.45, 1.0, easeOutCubic(f));
    METEOR_PHASE_SCRATCH.surge = lerp(0.85, 0.10, ease);
    METEOR_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return METEOR_PHASE_SCRATCH;
}

interface MeteorBarrageBuildCtx {
  readonly kind: MeteorBarrageKind;
  readonly spec: MeteorBarrageSpec;
  readonly telegraphLayer: THREE.Group;
  readonly meteorPivot: THREE.Group;
  readonly debrisLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface MeteorBarrageSlot {
  readonly kind: MeteorBarrageKind;
  readonly spec: MeteorBarrageSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly barragePivot: THREE.Group;
  readonly telegraphLayer: THREE.Group;
  readonly meteorPivot: THREE.Group;
  readonly debrisLayer: THREE.Group;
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
  angle: number;
  startDist: number;
  yaw: number;
  stage: MeteorBarrageStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Solar Crucible Meteor & Glacial Comet Hail (Subagent 1 Splice Fragment)
// ============================================================================

const SG_SOLAR_DEBRIS_COUNT = 10;
const SG_GLACIAL_ESCORT_COUNT = 3;
const SG_GLACIAL_SHARD_COUNT = 12;

interface SgDebrisTrajectory {
  readonly angle: number;
  readonly rStart: number;
  readonly rDist: number;
  readonly peakY: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly baseScale: number;
}

const SG_SOLAR_DEBRIS_TRAJS: readonly SgDebrisTrajectory[] = [
  { angle: 0.14, rStart: 0.56, rDist: 3.15, peakY: 2.05, spinX: 6.4, spinY: 4.8, spinZ: -5.2, baseScale: 1.06 },
  { angle: 0.78, rStart: 0.48, rDist: 2.55, peakY: 1.52, spinX: -5.8, spinY: 6.1, spinZ: 4.3, baseScale: 0.88 },
  { angle: 1.42, rStart: 0.62, rDist: 3.55, peakY: 2.38, spinX: 7.2, spinY: -5.4, spinZ: 6.0, baseScale: 1.14 },
  { angle: 2.04, rStart: 0.50, rDist: 2.75, peakY: 1.72, spinX: -6.1, spinY: -4.9, spinZ: -5.8, baseScale: 0.92 },
  { angle: 2.68, rStart: 0.58, rDist: 3.30, peakY: 2.18, spinX: 5.5, spinY: 7.0, spinZ: 4.6, baseScale: 1.02 },
  { angle: 3.32, rStart: 0.52, rDist: 2.45, peakY: 1.44, spinX: -7.0, spinY: 5.2, spinZ: -4.4, baseScale: 0.84 },
  { angle: 3.94, rStart: 0.64, rDist: 3.65, peakY: 2.44, spinX: 6.8, spinY: -6.2, spinZ: 5.4, baseScale: 1.12 },
  { angle: 4.58, rStart: 0.46, rDist: 2.85, peakY: 1.82, spinX: -5.2, spinY: -6.6, spinZ: 6.1, baseScale: 0.94 },
  { angle: 5.22, rStart: 0.60, rDist: 3.40, peakY: 2.12, spinX: 6.2, spinY: 5.6, spinZ: -6.5, baseScale: 1.04 },
  { angle: 5.84, rStart: 0.54, rDist: 2.65, peakY: 1.60, spinX: -6.5, spinY: 4.4, spinZ: 5.0, baseScale: 0.90 },
];

const SG_GLACIAL_SHARD_TRAJS: readonly SgDebrisTrajectory[] = [
  { angle: 0.08, rStart: 0.48, rDist: 3.50, peakY: 2.25, spinX: 7.6, spinY: 5.4, spinZ: -6.2, baseScale: 1.08 },
  { angle: 0.60, rStart: 0.44, rDist: 2.70, peakY: 1.56, spinX: -6.4, spinY: 7.2, spinZ: 5.1, baseScale: 0.86 },
  { angle: 1.12, rStart: 0.54, rDist: 3.85, peakY: 2.48, spinX: 8.1, spinY: -6.0, spinZ: 6.8, baseScale: 1.12 },
  { angle: 1.66, rStart: 0.46, rDist: 2.95, peakY: 1.78, spinX: -7.2, spinY: -5.6, spinZ: -6.4, baseScale: 0.92 },
  { angle: 2.18, rStart: 0.52, rDist: 3.60, peakY: 2.30, spinX: 6.8, spinY: 8.0, spinZ: 5.4, baseScale: 1.04 },
  { angle: 2.70, rStart: 0.45, rDist: 2.55, peakY: 1.46, spinX: -8.0, spinY: 6.1, spinZ: -5.2, baseScale: 0.84 },
  { angle: 3.22, rStart: 0.56, rDist: 3.95, peakY: 2.52, spinX: 7.4, spinY: -7.1, spinZ: 6.0, baseScale: 1.14 },
  { angle: 3.74, rStart: 0.47, rDist: 2.85, peakY: 1.68, spinX: -6.2, spinY: -7.4, spinZ: 7.0, baseScale: 0.90 },
  { angle: 4.26, rStart: 0.53, rDist: 3.70, peakY: 2.36, spinX: 7.8, spinY: 6.4, spinZ: -7.2, baseScale: 1.06 },
  { angle: 4.80, rStart: 0.46, rDist: 2.65, peakY: 1.54, spinX: -7.4, spinY: 5.2, spinZ: 5.8, baseScale: 0.88 },
  { angle: 5.32, rStart: 0.55, rDist: 3.80, peakY: 2.42, spinX: 6.6, spinY: -6.8, spinZ: -5.6, baseScale: 1.10 },
  { angle: 5.84, rStart: 0.49, rDist: 3.05, peakY: 1.88, spinX: -6.9, spinY: 6.6, spinZ: 6.3, baseScale: 0.94 },
];

interface SgEscortOrbitSpec {
  readonly baseAngle: number;
  readonly radius: number;
  readonly localY: number;
  readonly orbitSpeed: number;
  readonly tumbleX: number;
  readonly tumbleY: number;
  readonly tumbleZ: number;
  readonly scale: number;
}

const SG_GLACIAL_ESCORT_SPECS: readonly SgEscortOrbitSpec[] = [
  { baseAngle: 0.20, radius: 0.90, localY: 0.64, orbitSpeed: 2.35, tumbleX: 4.4, tumbleY: 5.8, tumbleZ: -3.6, scale: 0.96 },
  { baseAngle: 2.30, radius: 1.04, localY: 1.14, orbitSpeed: -2.05, tumbleX: -5.1, tumbleY: 4.2, tumbleZ: 4.8, scale: 1.04 },
  { baseAngle: 4.40, radius: 1.14, localY: 1.64, orbitSpeed: 1.85, tumbleX: 3.8, tumbleY: -5.4, tumbleZ: 4.2, scale: 0.90 },
];

function sgMakeMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

function sgBuildSolarBoulderGeo(
  ctx: MeteorBarrageBuildCtx,
  radius: number,
  halfH: number,
  seed: number,
): THREE.BufferGeometry {
  const rings: MeteorLoftRing[] = [
    { y: -halfH, rx: radius * 0.14, rz: radius * 0.12, cragAmp: 0.10, cragSeed: seed },
    { y: -halfH * 0.72, rx: radius * 0.68, rz: radius * 0.64, cragAmp: 0.22, cragSeed: seed + 0.7, twist: 0.12 },
    { y: -halfH * 0.34, rx: radius * 0.96, rz: radius * 0.92, cragAmp: 0.22, cragSeed: seed + 1.4, twist: 0.24 },
    { y: 0.0, rx: radius * 1.02, rz: radius * 0.98, cragAmp: 0.22, cragSeed: seed + 2.1, twist: 0.36 },
    { y: halfH * 0.36, rx: radius * 0.92, rz: radius * 0.88, cragAmp: 0.22, cragSeed: seed + 2.9, twist: 0.50 },
    { y: halfH * 0.72, rx: radius * 0.64, rz: radius * 0.60, cragAmp: 0.20, cragSeed: seed + 3.6, twist: 0.64 },
    { y: halfH, rx: radius * 0.16, rz: radius * 0.14, cragAmp: 0.10, cragSeed: seed + 4.3, twist: 0.78 },
  ];
  return ctx.trackGeo(
    buildMeteorLoftGeo(rings, 8, 0x261a14, 0xd87c2c, {
      capTop: true,
      capBottom: true,
      flatFacet: true,
      aoStrength: 0.32,
      metallicSpec: 0.42,
    }),
  );
}

function sgBuildGlacialPrismGeo(
  ctx: MeteorBarrageBuildCtx,
  radius: number,
  noseY: number,
  tailY: number,
  ridgeAmp: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const rings: MeteorLoftRing[] = [
    { y: noseY, rx: radius * 0.05, ridgeAmp: ridgeAmp * 0.35, ridgeFreq: 6 },
    { y: lerp(noseY, 0, 0.36), rx: radius * 0.52, ridgeAmp: ridgeAmp * 0.85, ridgeFreq: 6, twist: 0.04 },
    { y: lerp(noseY, 0, 0.72), rx: radius * 0.88, ridgeAmp, ridgeFreq: 6, twist: 0.08 },
    { y: 0.0, rx: radius, ridgeAmp, ridgeFreq: 6, twist: 0.10 },
    { y: lerp(0, tailY, 0.34), rx: radius * 0.84, ridgeAmp, ridgeFreq: 6, twist: 0.14 },
    { y: lerp(0, tailY, 0.68), rx: radius * 0.48, ridgeAmp: ridgeAmp * 0.85, ridgeFreq: 6, twist: 0.18 },
    { y: tailY, rx: radius * 0.06, ridgeAmp: ridgeAmp * 0.35, ridgeFreq: 6, twist: 0.22 },
  ];
  return ctx.trackGeo(
    buildMeteorLoftGeo(rings, 6, baseHex, rimHex, {
      capTop: true,
      capBottom: true,
      flatFacet: true,
      aoStrength: 0.26,
      metallicSpec: 0.50,
    }),
  );
}

function buildSolarCrucibleMeteorSlot(ctx: MeteorBarrageBuildCtx): void {
  // --------------------------------------------------------------------------
  // 1. Meteor Body (meteorPivot: local -Y points down descent axis, +Y up wake)
  // --------------------------------------------------------------------------
  const sgSolarCore = new THREE.Group();
  sgSolarCore.name = 'sg_solar_core';
  ctx.meteorPivot.add(sgSolarCore);
  ctx.parts.sgSolarCore = sgSolarCore;

  // Craggy faceted volcanic-obsidian basalt boulder (y = -0.60..+0.62, rx ~ 0.60)
  const boulderGeo = sgBuildSolarBoulderGeo(ctx, 0.58, 0.61, 1.35);
  sgSolarCore.add(sgMakeMesh(boulderGeo, ctx.shadedMat, 'sg_solar_boulder'));

  // Inner dark-ochre magma heart
  const heartRings: MeteorLoftRing[] = [
    { y: -0.44, rx: 0.12 },
    { y: -0.22, rx: 0.40 },
    { y: 0.02, rx: 0.44 },
    { y: 0.26, rx: 0.38 },
    { y: 0.46, rx: 0.14 },
  ];
  const heartGeo = ctx.trackGeo(
    buildMeteorLoftGeo(heartRings, 8, 0x1a0c06, 0x5c2c10, {
      flatFacet: true,
      bakeColor: false,
    }),
  );
  sgSolarCore.add(sgMakeMesh(heartGeo, ctx.darkCoreMat, 'sg_solar_magma_heart'));

  // Superheated leading-bow molten impact cap (y = -0.63..-0.40)
  const bowRings: MeteorLoftRing[] = [
    { y: -0.63, rx: 0.04 },
    { y: -0.54, rx: 0.24, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: -0.42, rx: 0.36, ridgeAmp: 0.12, ridgeFreq: 6 },
  ];
  const bowGeo = ctx.trackGeo(
    buildMeteorLoftGeo(bowRings, 8, 0xffaa22, 0xffdd66, {
      capTop: false,
      capBottom: true,
      bakeColor: false,
    }),
  );
  sgSolarCore.add(sgMakeMesh(bowGeo, ctx.primaryMat, 'sg_solar_bow_flare'));

  // 4 sculpted glowing molten-gold & ember-orange fissure vein bands hugging crevices
  for (let vi = 0; vi < 4; vi++) {
    const baseAz = (vi / 4) * TAU + 0.32;
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    const steps = 8;
    for (let si = 0; si <= steps; si++) {
      const f = si / steps;
      const ly = lerp(-0.50, 0.48, f);
      const env = Math.sin(f * Math.PI);
      const rad = 0.24 + 0.40 * Math.pow(Math.max(0.01, env), 0.58) + 0.04 * Math.sin(f * 5.2 + vi * 1.9);
      const az = baseAz + 0.72 * (f - 0.5) + 0.22 * Math.sin(f * TAU + vi * 1.4);
      pts.push([Math.cos(az) * rad, ly, Math.sin(az) * rad]);
      rads.push(0.014 + 0.028 * env);
    }
    const veinGeo = ctx.trackGeo(
      buildMeteorTubeGeo(pts, rads, 4, { aspect: 1.45, capEnds: true }),
    );
    const veinMat = vi % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    sgSolarCore.add(sgMakeMesh(veinGeo, veinMat, `sg_solar_fissure_${vi}`));
  }

  // 4 jagged protruding volcanic crust spikes swept backward along +Y
  const spikeRings: MeteorLoftRing[] = [
    { y: 0.0, rx: 0.14, rz: 0.11, cragAmp: 0.14, cragSeed: 2.4 },
    { y: 0.16, rx: 0.11, rz: 0.09, cragAmp: 0.16, cragSeed: 3.1 },
    { y: 0.34, rx: 0.06, rz: 0.05, cragAmp: 0.12, cragSeed: 3.8 },
    { y: 0.46, rx: 0.018, rz: 0.015 },
  ];
  const spikeGeo = ctx.trackGeo(
    buildMeteorLoftGeo(spikeRings, 5, 0x2c1b13, 0xe48630, {
      flatFacet: true,
      aoStrength: 0.30,
      metallicSpec: 0.46,
    }),
  );
  for (let si = 0; si < 4; si++) {
    const az = (si / 4) * TAU + 0.78;
    const spike = sgMakeMesh(spikeGeo, ctx.shadedMat, `sg_solar_crust_spike_${si}`);
    spike.position.set(Math.cos(az) * 0.40, 0.12 + (si % 2) * 0.08, Math.sin(az) * 0.40);
    spike.rotation.order = 'YXZ';
    spike.rotation.set(0, -az, -0.62);
    sgSolarCore.add(spike);
  }

  // Beveled gilded sun-halo collar spinning around the impact vector
  const sgSolarCollar = new THREE.Group();
  sgSolarCollar.name = 'sg_solar_collar';
  sgSolarCollar.position.set(0, 0.14, 0);
  ctx.meteorPivot.add(sgSolarCollar);
  ctx.parts.sgSolarCollar = sgSolarCollar;

  const collarOuterGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.76, 1.00, 0.055, 24, {
      yBase: -0.025,
      scallopFreq: 6,
      scallopAmp: 0.048,
      bevelRatio: 0.16,
      shade: { baseHex: 0x7c5018, rimHex: 0xefb840, metallicSpec: 0.50 },
    }),
  );
  sgSolarCollar.add(sgMakeMesh(collarOuterGeo, ctx.shadedMat, 'sg_solar_collar_ring'));

  const collarInnerGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.68, 0.76, 0.030, 24, {
      yBase: -0.012,
      scallopFreq: 6,
      scallopAmp: 0.018,
    }),
  );
  sgSolarCollar.add(sgMakeMesh(collarInnerGeo, ctx.primaryMat, 'sg_solar_collar_glow'));

  // 6 gilded sun-ray fins swept gently upward (+Y) along the slipstream
  const rayFinGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.32, 0.082, 0.030, 6, {
      archY: 0.05,
      taperStart: 0.30,
      shade: { baseHex: 0x84541a, rimHex: 0xf4c44e, metallicSpec: 0.54 },
    }),
  );
  const rayAccentGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.24, 0.034, 0.016, 4, {
      archY: 0.04,
      taperStart: 0.26,
    }),
  );
  for (let fi = 0; fi < 6; fi++) {
    const az = (fi / 6) * TAU;
    const fin = sgMakeMesh(rayFinGeo, ctx.shadedMat, `sg_solar_halo_fin_${fi}`);
    fin.position.set(Math.cos(az) * 0.92, 0.02, Math.sin(az) * 0.92);
    fin.rotation.order = 'YXZ';
    fin.rotation.set(0, -az, 0.52);
    sgSolarCollar.add(fin);

    const accent = sgMakeMesh(
      rayAccentGeo,
      fi % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
      `sg_solar_halo_fin_glow_${fi}`,
    );
    accent.position.set(Math.cos(az) * 0.94, 0.045, Math.sin(az) * 0.94);
    accent.rotation.order = 'YXZ';
    accent.rotation.set(0, -az, 0.54);
    sgSolarCollar.add(accent);
  }

  // Open-ended grazing-Fresnel solar flame-cone wake + 4 curled tail-flame ribbons
  // Anchored at y = -0.18 with geometry starting at local y = 0 so scale.y stretches ONLY upward (+Y)!
  const sgSolarWake = new THREE.Group();
  sgSolarWake.name = 'sg_solar_wake';
  sgSolarWake.position.set(0, -0.18, 0);
  ctx.meteorPivot.add(sgSolarWake);
  ctx.parts.sgSolarWake = sgSolarWake;

  const wakeRings: MeteorLoftRing[] = [
    { y: 0.0, rx: 0.54 },
    { y: 0.36, rx: 0.84, twist: 0.08 },
    { y: 0.88, rx: 1.02, twist: 0.20 },
    { y: 1.56, rx: 0.92, twist: 0.36 },
    { y: 2.34, rx: 0.68, twist: 0.54 },
    { y: 3.18, rx: 0.42, twist: 0.72 },
    { y: 4.02, rx: 0.20, twist: 0.90 },
  ];
  const wakeConeGeo = ctx.trackGeo(
    buildMeteorLoftGeo(wakeRings, 16, 0xffaa22, 0xff5511, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  sgSolarWake.add(sgMakeMesh(wakeConeGeo, ctx.auraMat, 'sg_solar_wake_cone'));

  for (let ti = 0; ti < 4; ti++) {
    const startAz = (ti / 4) * TAU + 0.42;
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    const segs = 11;
    for (let si = 0; si <= segs; si++) {
      const f = si / segs;
      const ly = lerp(0.08, 3.62, f);
      const rEnv = f < 0.26
        ? lerp(0.56, 0.94, f / 0.26)
        : lerp(0.94, 0.22, Math.pow((f - 0.26) / 0.74, 1.15));
      const az = startAz + f * 1.95 + 0.18 * Math.sin(f * TAU);
      pts.push([Math.cos(az) * rEnv, ly, Math.sin(az) * rEnv]);
      rads.push(lerp(0.052, 0.010, Math.pow(f, 0.85)));
    }
    const ribbonGeo = ctx.trackGeo(
      buildMeteorTubeGeo(pts, rads, 4, { aspect: 2.15, capEnds: true }),
    );
    const ribbonMat = ti % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    sgSolarWake.add(sgMakeMesh(ribbonGeo, ribbonMat, `sg_solar_tail_ribbon_${ti}`));
  }

  // --------------------------------------------------------------------------
  // 2. Ground Telegraph Reticle (telegraphLayer: strictly y >= 0.021, scale.y = 1)
  // --------------------------------------------------------------------------
  const teleDiscGeo = ctx.trackGeo(buildMeteorDiscGeo(1.66, 24, 0.021, 0.004, 4));
  ctx.telegraphLayer.add(sgMakeMesh(teleDiscGeo, ctx.darkCoreMat, 'sg_solar_tele_disc'));

  const teleAuraGeo = ctx.trackGeo(buildMeteorDiscGeo(2.08, 24, 0.023, 0.005, 4));
  ctx.telegraphLayer.add(sgMakeMesh(teleAuraGeo, ctx.auraMat, 'sg_solar_tele_aura'));

  const teleBronzeRingGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.64, 2.18, 0.026, 24, {
      yBase: 0.024,
      scallopFreq: 8,
      scallopAmp: 0.06,
      bevelRatio: 0.16,
      shade: { baseHex: 0x6b4316, rimHex: 0xe8b23c, metallicSpec: 0.48 },
    }),
  );
  ctx.telegraphLayer.add(sgMakeMesh(teleBronzeRingGeo, ctx.shadedMat, 'sg_solar_tele_bronze_ring'));

  const sgSolarReticleSpin = new THREE.Group();
  sgSolarReticleSpin.name = 'sg_solar_reticle_spin';
  ctx.telegraphLayer.add(sgSolarReticleSpin);
  ctx.parts.sgSolarReticleSpin = sgSolarReticleSpin;

  const lockRingGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.52, 1.62, 0.018, 24, { yBase: 0.028 }),
  );
  sgSolarReticleSpin.add(sgMakeMesh(lockRingGeo, ctx.primaryMat, 'sg_solar_lock_ring'));

  const innerLockGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.76, 0.86, 0.015, 24, {
      yBase: 0.027,
      scallopFreq: 8,
      scallopAmp: 0.025,
    }),
  );
  sgSolarReticleSpin.add(sgMakeMesh(innerLockGeo, ctx.secondaryMat, 'sg_solar_inner_lock_ring'));

  const cardinalPtrGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.56, 0.074, 0.014, 5, { taperStart: 0.25 }),
  );
  const diagPtrGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.42, 0.056, 0.014, 4, {
      taperStart: 0.28,
      shade: { baseHex: 0x7a4e18, rimHex: 0xf0ba44, metallicSpec: 0.50 },
    }),
  );
  for (let pi = 0; pi < 8; pi++) {
    const az = (pi / 8) * TAU;
    const isCardinal = pi % 2 === 0;
    const ptr = sgMakeMesh(
      isCardinal ? cardinalPtrGeo : diagPtrGeo,
      isCardinal ? ctx.primaryMat : ctx.shadedMat,
      `sg_solar_ray_pointer_${pi}`,
    );
    const rMount = isCardinal ? 1.56 : 1.72;
    ptr.position.set(Math.cos(az) * rMount, 0.044, Math.sin(az) * rMount);
    ptr.rotation.y = isCardinal ? -az + Math.PI : -az;
    sgSolarReticleSpin.add(ptr);
  }

  // --------------------------------------------------------------------------
  // 3. Impact Shock-Corona, Rising Crown & 10 Exploding Basalt-Ember Fragments
  // --------------------------------------------------------------------------
  const sgSolarShock = new THREE.Group();
  sgSolarShock.name = 'sg_solar_shock';
  ctx.debrisLayer.add(sgSolarShock);
  ctx.parts.sgSolarShock = sgSolarShock;

  const shockOuterGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.94, 2.24, 0.056, 24, {
      yBase: 0.028,
      scallopFreq: 8,
      scallopAmp: 0.14,
      innerScallopAmp: 0.05,
    }),
  );
  sgSolarShock.add(sgMakeMesh(shockOuterGeo, ctx.primaryMat, 'sg_solar_shock_outer'));

  const shockInnerGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.06, 1.26, 0.048, 24, {
      yBase: 0.032,
      scallopFreq: 8,
      scallopAmp: 0.07,
    }),
  );
  sgSolarShock.add(sgMakeMesh(shockInnerGeo, ctx.secondaryMat, 'sg_solar_shock_inner'));

  const shockDarkGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.26, 1.92, 0.030, 20, {
      yBase: 0.025,
      scallopFreq: 8,
      scallopAmp: 0.06,
    }),
  );
  sgSolarShock.add(sgMakeMesh(shockDarkGeo, ctx.darkCoreMat, 'sg_solar_shock_dark'));

  const sgSolarCrown = new THREE.Group();
  sgSolarCrown.name = 'sg_solar_crown';
  ctx.debrisLayer.add(sgSolarCrown);
  ctx.parts.sgSolarCrown = sgSolarCrown;

  const crownRings: MeteorLoftRing[] = [
    { y: 0.048, rx: 0.90, ridgeAmp: 0.06, ridgeFreq: 8 },
    { y: 0.24, rx: 1.38, ridgeAmp: 0.09, ridgeFreq: 8, twist: 0.12 },
    { y: 0.50, rx: 1.76, ridgeAmp: 0.10, ridgeFreq: 8, twist: 0.24 },
    { y: 0.68, rx: 1.94, ridgeAmp: 0.08, ridgeFreq: 8, twist: 0.34 },
  ];
  const crownGeo = ctx.trackGeo(
    buildMeteorLoftGeo(crownRings, 18, 0xffaa22, 0xff4410, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  sgSolarCrown.add(sgMakeMesh(crownGeo, ctx.auraMat, 'sg_solar_crown_flare'));

  const crownRimGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.84, 1.18, 0.044, 16, {
      yBase: 0.052,
      scallopFreq: 8,
      scallopAmp: 0.08,
    }),
  );
  sgSolarCrown.add(sgMakeMesh(crownRimGeo, ctx.secondaryMat, 'sg_solar_crown_ring'));

  // 10 craggy faceted basalt + ember core boulder fragments
  const debrisRockGeos: THREE.BufferGeometry[] = [];
  for (let v = 0; v < 4; v++) {
    const rRings: MeteorLoftRing[] = [
      { y: -0.10, rx: 0.03, cragAmp: 0.14, cragSeed: v * 2.1 },
      { y: -0.04, rx: 0.105, rz: 0.092, cragAmp: 0.24, cragSeed: v * 2.1 + 0.9 },
      { y: 0.04, rx: 0.098, rz: 0.088, cragAmp: 0.24, cragSeed: v * 2.1 + 1.8 },
      { y: 0.10, rx: 0.025, cragAmp: 0.12, cragSeed: v * 2.1 + 2.7 },
    ];
    debrisRockGeos.push(
      ctx.trackGeo(
        buildMeteorLoftGeo(rRings, 6, 0x261a14, 0xd87c2c, {
          flatFacet: true,
          aoStrength: 0.30,
          metallicSpec: 0.42,
        }),
      ),
    );
  }
  const emberCoreRings: MeteorLoftRing[] = [
    { y: -0.08, rx: 0.015 },
    { y: 0.0, rx: 0.072, ridgeAmp: 0.14, ridgeFreq: 5 },
    { y: 0.08, rx: 0.015 },
  ];
  const emberCoreGeo = ctx.trackGeo(
    buildMeteorLoftGeo(emberCoreRings, 5, 0xffaa22, 0xff6611, {
      flatFacet: true,
      bakeColor: false,
    }),
  );

  const sgSolarDebris: THREE.Object3D[] = [];
  for (let di = 0; di < SG_SOLAR_DEBRIS_COUNT; di++) {
    const chunk = new THREE.Group();
    chunk.name = `sg_solar_debris_${di}`;
    const tr = SG_SOLAR_DEBRIS_TRAJS[di];
    chunk.position.set(Math.cos(tr.angle) * tr.rStart, 0.26, Math.sin(tr.angle) * tr.rStart);

    const rock = sgMakeMesh(debrisRockGeos[di % debrisRockGeos.length], ctx.shadedMat, `sg_solar_debris_rock_${di}`);
    chunk.add(rock);

    const ember = sgMakeMesh(
      emberCoreGeo,
      di % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
      `sg_solar_debris_ember_${di}`,
    );
    ember.position.set(0.032, 0.018, -0.022);
    ember.rotation.set(0.4, di * 0.7, 0.3);
    chunk.add(ember);

    ctx.debrisLayer.add(chunk);
    sgSolarDebris.push(chunk);
  }
  ctx.partLists.sgSolarDebris = sgSolarDebris;
}

function animateSolarCrucibleMeteor(
  slot: MeteorBarrageSlot,
  ph: MeteorBarragePhaseState,
  t: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * 9.5 + slot.phaseOffset);
  const hdrGain = 0.86 + 0.14 * ph.surge + 0.04 * pulse;

  setMeteorHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.68,
  );
  setMeteorHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.68,
  );

  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.82 + 0.10 * ph.surge), 0, 0.94);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.95, 0, 0.96);

  // Meteor core scale & brisk aerodynamic spin
  const ms = clamp(ph.meteorScale, 0.01, 1.08);
  slot.meteorPivot.scale.set(ms, ms, ms);

  const sgSolarCore = slot.parts.sgSolarCore;
  if (sgSolarCore) {
    sgSolarCore.rotation.y = t * 5.2 + ph.descentFrac * 8.4 + slot.phaseOffset;
    sgSolarCore.rotation.x = Math.sin(t * 4.6 + slot.phaseOffset) * 0.08;
    sgSolarCore.rotation.z = Math.cos(t * 4.1 + slot.phaseOffset) * 0.08;
  }

  const sgSolarCollar = slot.parts.sgSolarCollar;
  if (sgSolarCollar) {
    sgSolarCollar.rotation.y = -t * 6.8 - ph.descentFrac * 10.5 + slot.phaseOffset;
    const collarS = 0.94 + 0.10 * ph.surge;
    sgSolarCollar.scale.set(collarS, 1.0, collarS);
  }

  const sgSolarWake = slot.parts.sgSolarWake;
  if (sgSolarWake) {
    const wakeW = 0.90 + 0.14 * ph.descentFrac;
    sgSolarWake.scale.set(wakeW, clamp(ph.wakeStretch, 0.18, 1.55), wakeW);
    sgSolarWake.rotation.y = t * 3.4 + slot.phaseOffset;
  }

  // Ground telegraph lock-in (NEVER scale telegraphLayer.scale.y < 1.0!)
  const rs = clamp(ph.reticleScale, 0.20, 1.18);
  slot.telegraphLayer.scale.set(rs, 1.0, rs);
  slot.telegraphLayer.visible = ph.visibility > 0.01;

  const sgSolarReticleSpin = slot.parts.sgSolarReticleSpin;
  if (sgSolarReticleSpin) {
    sgSolarReticleSpin.rotation.y = t * (1.8 + 2.4 * ph.descentFrac) + slot.phaseOffset;
  }

  // Impact shock-corona, rising ember crown & 10 parabolic basalt-ember fragments
  const sgSolarShock = slot.parts.sgSolarShock;
  if (sgSolarShock) {
    const ss = clamp(ph.shockScale, 0.02, 1.42);
    sgSolarShock.scale.set(ss, 1.0, ss);
    sgSolarShock.rotation.y = ph.debrisFrac * 1.45 + slot.phaseOffset * 0.5;
    sgSolarShock.visible = ph.shockOpacity > 0.01;
  }

  const sgSolarCrown = slot.parts.sgSolarCrown;
  if (sgSolarCrown) {
    const cXZ = clamp(lerp(0.32, 1.46, easeOutCubic(ph.debrisFrac)), 0.25, 1.55);
    const cY = clamp(0.65 + 0.85 * Math.sin(clamp(ph.debrisFrac, 0, 1) * Math.PI), 0.30, 1.55);
    sgSolarCrown.scale.set(cXZ, cY, cXZ);
    sgSolarCrown.rotation.y = -ph.debrisFrac * 1.8;
    sgSolarCrown.visible = ph.shockOpacity > 0.01;
  }

  const debris = slot.partLists.sgSolarDebris;
  if (debris) {
    const frac = clamp(ph.debrisFrac, 0, 1);
    const arcYEnv = Math.sin(frac * Math.PI);
    const fadeScale = clamp(1.0 - smoothstep(0.58, 1.0, frac) * 0.84, 0.14, 1.0);
    for (let i = 0; i < debris.length; i++) {
      const chunk = debris[i];
      const tr = SG_SOLAR_DEBRIS_TRAJS[i];
      const r = tr.rStart + frac * tr.rDist;
      const y = Math.max(0.24, 0.24 + arcYEnv * tr.peakY + (1 - frac) * 0.22);
      chunk.position.set(Math.cos(tr.angle) * r, y, Math.sin(tr.angle) * r);
      chunk.rotation.set(
        frac * tr.spinX + slot.phaseOffset,
        frac * tr.spinY + tr.angle,
        frac * tr.spinZ,
      );
      const cs = tr.baseScale * fadeScale;
      chunk.scale.set(cs, cs, cs);
    }
  }
}

function buildGlacialCometHailSlot(ctx: MeteorBarrageBuildCtx): void {
  // --------------------------------------------------------------------------
  // 1. Meteor Body (meteorPivot: hexagonal star-prism comet + 3 ice-lance escorts)
  // --------------------------------------------------------------------------
  const sgGlacialCore = new THREE.Group();
  sgGlacialCore.name = 'sg_glacial_core';
  ctx.meteorPivot.add(sgGlacialCore);
  ctx.parts.sgGlacialCore = sgGlacialCore;

  // Sculpted hexagonal royal-sapphire star-prism comet (y = -0.66..+0.76)
  const prismGeo = sgBuildGlacialPrismGeo(ctx, 0.52, -0.66, 0.76, 0.18, 0x224872, 0x8ad8ff);
  sgGlacialCore.add(sgMakeMesh(prismGeo, ctx.shadedMat, 'sg_glacial_star_prism'));

  // Inner deep-navy abyss prism
  const abyssRings: MeteorLoftRing[] = [
    { y: -0.50, rx: 0.03 },
    { y: -0.18, rx: 0.30, ridgeAmp: 0.12, ridgeFreq: 6 },
    { y: 0.02, rx: 0.34, ridgeAmp: 0.14, ridgeFreq: 6 },
    { y: 0.30, rx: 0.26, ridgeAmp: 0.12, ridgeFreq: 6 },
    { y: 0.56, rx: 0.04 },
  ];
  const abyssGeo = ctx.trackGeo(
    buildMeteorLoftGeo(abyssRings, 6, 0x0a1c38, 0x1e4a7c, {
      flatFacet: true,
      bakeColor: false,
    }),
  );
  sgGlacialCore.add(sgMakeMesh(abyssGeo, ctx.darkCoreMat, 'sg_glacial_abyss_core'));

  // 6 razor-thin glowing cyan edge-veins hugging the 6 hexagonal crystal ridges
  for (let ei = 0; ei < 6; ei++) {
    const az = (ei / 6) * TAU;
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    const steps = 6;
    for (let si = 0; si <= steps; si++) {
      const f = si / steps;
      const ly = lerp(-0.63, 0.72, f);
      const env = Math.sin(f * Math.PI);
      const rad = 0.035 + 0.58 * Math.pow(Math.max(0.01, env), 0.78);
      const twist = 0.22 * f;
      pts.push([Math.cos(az + twist) * rad, ly, Math.sin(az + twist) * rad]);
      rads.push(0.009 + 0.018 * env);
    }
    const edgeGeo = ctx.trackGeo(
      buildMeteorTubeGeo(pts, rads, 4, { aspect: 0.68, capEnds: true }),
    );
    sgGlacialCore.add(sgMakeMesh(edgeGeo, ctx.primaryMat, `sg_glacial_edge_vein_${ei}`));
  }

  // 6 angular hexagonal frost crown barbs swept cleanly back along +Y
  const barbGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.46, 0.072, 0.034, 5, {
      archY: 0.04,
      taperStart: 0.28,
      shade: { baseHex: 0x265280, rimHex: 0x9ce2ff, metallicSpec: 0.54 },
    }),
  );
  const barbSpineGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.34, 0.026, 0.014, 4, {
      archY: 0.03,
      taperStart: 0.24,
    }),
  );
  for (let bi = 0; bi < 6; bi++) {
    const az = (bi / 6) * TAU + Math.PI / 6;
    const barb = sgMakeMesh(barbGeo, ctx.shadedMat, `sg_glacial_crown_barb_${bi}`);
    barb.position.set(Math.cos(az) * 0.36, 0.18, Math.sin(az) * 0.36);
    barb.rotation.order = 'YXZ';
    barb.rotation.set(0, -az, 0.96);
    sgGlacialCore.add(barb);

    const spine = sgMakeMesh(barbSpineGeo, ctx.secondaryMat, `sg_glacial_crown_spine_${bi}`);
    spine.position.set(Math.cos(az) * 0.39, 0.22, Math.sin(az) * 0.39);
    spine.rotation.order = 'YXZ';
    spine.rotation.set(0, -az, 0.98);
    sgGlacialCore.add(spine);
  }

  // 3 tumbling crystalline ice-lance escort shards orbiting/flanking the main comet
  const escortCrystalGeo = sgBuildGlacialPrismGeo(ctx, 0.145, -0.32, 0.34, 0.16, 0x244e7a, 0x92dcff);
  const escortEdgePts: [number, number, number][] = [
    [0.0, -0.31, 0.0],
    [0.16, -0.06, 0.0],
    [0.17, 0.04, 0.0],
    [0.0, 0.33, 0.0],
  ];
  const escortEdgeGeo = ctx.trackGeo(
    buildMeteorTubeGeo(escortEdgePts, [0.008, 0.018, 0.018, 0.008], 4, { aspect: 0.72, capEnds: true }),
  );
  const escortSheathRings: MeteorLoftRing[] = [
    { y: 0.0, rx: 0.11 },
    { y: 0.26, rx: 0.18 },
    { y: 0.58, rx: 0.13 },
    { y: 0.92, rx: 0.04 },
  ];
  const escortSheathGeo = ctx.trackGeo(
    buildMeteorLoftGeo(escortSheathRings, 8, 0x33ccff, 0x88eeff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );

  const sgGlacialEscorts: THREE.Object3D[] = [];
  const sgGlacialEscortCrystals: THREE.Object3D[] = [];
  for (let ei = 0; ei < SG_GLACIAL_ESCORT_COUNT; ei++) {
    const spec = SG_GLACIAL_ESCORT_SPECS[ei];
    const carrier = new THREE.Group();
    carrier.name = `sg_glacial_escort_${ei}`;
    carrier.position.set(
      Math.cos(spec.baseAngle) * spec.radius,
      spec.localY,
      Math.sin(spec.baseAngle) * spec.radius,
    );

    const crystalGrp = new THREE.Group();
    crystalGrp.name = `sg_glacial_escort_crystal_${ei}`;
    crystalGrp.add(sgMakeMesh(escortCrystalGeo, ctx.shadedMat, `sg_glacial_escort_body_${ei}`));

    const edgeA = sgMakeMesh(escortEdgeGeo, ctx.primaryMat, `sg_glacial_escort_edge_a_${ei}`);
    crystalGrp.add(edgeA);
    const edgeB = sgMakeMesh(escortEdgeGeo, ctx.secondaryMat, `sg_glacial_escort_edge_b_${ei}`);
    edgeB.rotation.y = Math.PI;
    crystalGrp.add(edgeB);

    carrier.add(crystalGrp);
    carrier.add(sgMakeMesh(escortSheathGeo, ctx.auraMat, `sg_glacial_escort_sheath_${ei}`));

    ctx.meteorPivot.add(carrier);
    sgGlacialEscorts.push(carrier);
    sgGlacialEscortCrystals.push(crystalGrp);
  }
  ctx.partLists.sgGlacialEscorts = sgGlacialEscorts;
  ctx.partLists.sgGlacialEscortCrystals = sgGlacialEscortCrystals;

  // Unidirectional translucent cryo-vapor slipstream cone + 3 frost-cyan vapor ribbons
  const sgGlacialWake = new THREE.Group();
  sgGlacialWake.name = 'sg_glacial_wake';
  sgGlacialWake.position.set(0, -0.18, 0);
  ctx.meteorPivot.add(sgGlacialWake);
  ctx.parts.sgGlacialWake = sgGlacialWake;

  const cryoWakeRings: MeteorLoftRing[] = [
    { y: 0.0, rx: 0.46 },
    { y: 0.40, rx: 0.78, ridgeAmp: 0.06, ridgeFreq: 6 },
    { y: 0.96, rx: 0.94, ridgeAmp: 0.08, ridgeFreq: 6, twist: 0.14 },
    { y: 1.72, rx: 0.78, ridgeAmp: 0.07, ridgeFreq: 6, twist: 0.28 },
    { y: 2.58, rx: 0.54, ridgeAmp: 0.06, ridgeFreq: 6, twist: 0.42 },
    { y: 3.44, rx: 0.32, ridgeAmp: 0.05, ridgeFreq: 6, twist: 0.56 },
    { y: 4.24, rx: 0.14, twist: 0.70 },
  ];
  const cryoWakeGeo = ctx.trackGeo(
    buildMeteorLoftGeo(cryoWakeRings, 12, 0x22aaff, 0x88eeff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  sgGlacialWake.add(sgMakeMesh(cryoWakeGeo, ctx.auraMat, 'sg_glacial_wake_cone'));

  for (let ri = 0; ri < 3; ri++) {
    const startAz = (ri / 3) * TAU + 0.25;
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    const segs = 11;
    for (let si = 0; si <= segs; si++) {
      const f = si / segs;
      const ly = lerp(0.12, 3.84, f);
      const rEnv = f < 0.24
        ? lerp(0.48, 0.84, f / 0.24)
        : lerp(0.84, 0.16, Math.pow((f - 0.24) / 0.76, 1.10));
      const az = startAz + f * 1.65;
      pts.push([Math.cos(az) * rEnv, ly, Math.sin(az) * rEnv]);
      rads.push(lerp(0.044, 0.008, Math.pow(f, 0.85)));
    }
    const vaporGeo = ctx.trackGeo(
      buildMeteorTubeGeo(pts, rads, 4, { aspect: 2.05, capEnds: true }),
    );
    sgGlacialWake.add(sgMakeMesh(vaporGeo, ctx.secondaryMat, `sg_glacial_vapor_ribbon_${ri}`));
  }

  // --------------------------------------------------------------------------
  // 2. Hexagonal Frost-Rune Ground Telegraph (strictly y >= 0.021, scale.y = 1)
  // --------------------------------------------------------------------------
  const hexDiscGeo = ctx.trackGeo(buildMeteorDiscGeo(1.66, 6, 0.021, 0.004, 4));
  ctx.telegraphLayer.add(sgMakeMesh(hexDiscGeo, ctx.darkCoreMat, 'sg_glacial_tele_disc'));

  const hexAuraGeo = ctx.trackGeo(buildMeteorDiscGeo(2.12, 6, 0.023, 0.004, 4));
  ctx.telegraphLayer.add(sgMakeMesh(hexAuraGeo, ctx.auraMat, 'sg_glacial_tele_aura'));

  const hexRingGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.68, 2.24, 0.026, 6, {
      yBase: 0.024,
      bevelRatio: 0.18,
      shade: { baseHex: 0x22466e, rimHex: 0x86d4ff, metallicSpec: 0.44 },
    }),
  );
  ctx.telegraphLayer.add(sgMakeMesh(hexRingGeo, ctx.shadedMat, 'sg_glacial_tele_hex_ring'));

  const hexRuneGrooveGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.56, 1.66, 0.018, 6, { yBase: 0.028 }),
  );
  ctx.telegraphLayer.add(sgMakeMesh(hexRuneGrooveGeo, ctx.primaryMat, 'sg_glacial_tele_rune_groove'));

  const sgGlacialReticleSpin = new THREE.Group();
  sgGlacialReticleSpin.name = 'sg_glacial_reticle_spin';
  ctx.telegraphLayer.add(sgGlacialReticleSpin);
  ctx.parts.sgGlacialReticleSpin = sgGlacialReticleSpin;

  const innerHexGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.74, 0.84, 0.016, 6, { yBase: 0.028 }),
  );
  sgGlacialReticleSpin.add(sgMakeMesh(innerHexGeo, ctx.secondaryMat, 'sg_glacial_inner_hex'));

  const starPtrGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.62, 0.072, 0.014, 5, { taperStart: 0.24 }),
  );
  const frostDartGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.42, 0.056, 0.014, 4, {
      taperStart: 0.26,
      shade: { baseHex: 0x244e7a, rimHex: 0x90dcff, metallicSpec: 0.48 },
    }),
  );
  for (let pi = 0; pi < 6; pi++) {
    const az = (pi / 6) * TAU;
    const starPtr = sgMakeMesh(starPtrGeo, ctx.primaryMat, `sg_glacial_star_ptr_${pi}`);
    starPtr.position.set(Math.cos(az) * 1.54, 0.044, Math.sin(az) * 1.54);
    starPtr.rotation.y = -az + Math.PI;
    sgGlacialReticleSpin.add(starPtr);

    const azMid = az + Math.PI / 6;
    const dart = sgMakeMesh(frostDartGeo, ctx.shadedMat, `sg_glacial_frost_dart_${pi}`);
    dart.position.set(Math.cos(azMid) * 1.62, 0.044, Math.sin(azMid) * 1.62);
    dart.rotation.y = -azMid;
    sgGlacialReticleSpin.add(dart);
  }

  // --------------------------------------------------------------------------
  // 3. Impact Cryo Shock-Corona, Expanding Frost-Mist Crown & 12 Diamond Shards
  // --------------------------------------------------------------------------
  const sgGlacialShock = new THREE.Group();
  sgGlacialShock.name = 'sg_glacial_shock';
  ctx.debrisLayer.add(sgGlacialShock);
  ctx.parts.sgGlacialShock = sgGlacialShock;

  const gShockOuterGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.92, 2.22, 0.054, 18, {
      yBase: 0.028,
      scallopFreq: 6,
      scallopAmp: 0.16,
      innerScallopAmp: 0.06,
    }),
  );
  sgGlacialShock.add(sgMakeMesh(gShockOuterGeo, ctx.primaryMat, 'sg_glacial_shock_outer'));

  const gShockInnerGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.04, 1.24, 0.046, 18, {
      yBase: 0.032,
      scallopFreq: 6,
      scallopAmp: 0.08,
    }),
  );
  sgGlacialShock.add(sgMakeMesh(gShockInnerGeo, ctx.secondaryMat, 'sg_glacial_shock_inner'));

  const gShockCollarGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.24, 1.90, 0.034, 12, {
      yBase: 0.025,
      scallopFreq: 6,
      scallopAmp: 0.08,
      shade: { baseHex: 0x1e3c62, rimHex: 0x74c6f4, metallicSpec: 0.44 },
    }),
  );
  sgGlacialShock.add(sgMakeMesh(gShockCollarGeo, ctx.shadedMat, 'sg_glacial_shock_sapphire'));

  const sgGlacialCrown = new THREE.Group();
  sgGlacialCrown.name = 'sg_glacial_crown';
  ctx.debrisLayer.add(sgGlacialCrown);
  ctx.parts.sgGlacialCrown = sgGlacialCrown;

  const mistRings: MeteorLoftRing[] = [
    { y: 0.048, rx: 0.88, ridgeAmp: 0.08, ridgeFreq: 6 },
    { y: 0.22, rx: 1.34, ridgeAmp: 0.10, ridgeFreq: 6, twist: 0.10 },
    { y: 0.46, rx: 1.72, ridgeAmp: 0.10, ridgeFreq: 6, twist: 0.20 },
    { y: 0.64, rx: 1.88, ridgeAmp: 0.08, ridgeFreq: 6, twist: 0.28 },
  ];
  const mistGeo = ctx.trackGeo(
    buildMeteorLoftGeo(mistRings, 12, 0x33ccff, 0x99eeff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  sgGlacialCrown.add(sgMakeMesh(mistGeo, ctx.auraMat, 'sg_glacial_crown_mist'));

  const mistRimGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.86, 1.16, 0.036, 12, {
      yBase: 0.052,
      scallopFreq: 6,
      scallopAmp: 0.08,
    }),
  );
  sgGlacialCrown.add(sgMakeMesh(mistRimGeo, ctx.primaryMat, 'sg_glacial_crown_rim'));

  // 12 crisp faceted royal-sapphire & cyan diamond-crystal burst shards
  const shardBodyGeos: THREE.BufferGeometry[] = [
    sgBuildGlacialPrismGeo(ctx, 0.076, -0.13, 0.13, 0.16, 0x224a78, 0x90deff),
    sgBuildGlacialPrismGeo(ctx, 0.068, -0.14, 0.12, 0.18, 0x20446e, 0x84d4ff),
    sgBuildGlacialPrismGeo(ctx, 0.080, -0.12, 0.14, 0.15, 0x265282, 0x9ae4ff),
  ];
  const shardCoreRings: MeteorLoftRing[] = [
    { y: -0.135, rx: 0.008 },
    { y: 0.0, rx: 0.038, ridgeAmp: 0.14, ridgeFreq: 6 },
    { y: 0.135, rx: 0.008 },
  ];
  const shardCoreGeo = ctx.trackGeo(
    buildMeteorLoftGeo(shardCoreRings, 6, 0x33ccff, 0x99eeff, {
      flatFacet: true,
      bakeColor: false,
    }),
  );

  const sgGlacialShards: THREE.Object3D[] = [];
  for (let si = 0; si < SG_GLACIAL_SHARD_COUNT; si++) {
    const shard = new THREE.Group();
    shard.name = `sg_glacial_shard_${si}`;
    const tr = SG_GLACIAL_SHARD_TRAJS[si];
    shard.position.set(Math.cos(tr.angle) * tr.rStart, 0.25, Math.sin(tr.angle) * tr.rStart);

    shard.add(
      sgMakeMesh(shardBodyGeos[si % shardBodyGeos.length], ctx.shadedMat, `sg_glacial_shard_body_${si}`),
    );
    const spline = sgMakeMesh(
      shardCoreGeo,
      si % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
      `sg_glacial_shard_glow_${si}`,
    );
    spline.position.set(0.022, 0.0, 0.016);
    spline.rotation.y = Math.PI / 6;
    shard.add(spline);

    ctx.debrisLayer.add(shard);
    sgGlacialShards.push(shard);
  }
  ctx.partLists.sgGlacialShards = sgGlacialShards;
}

function animateGlacialCometHail(
  slot: MeteorBarrageSlot,
  ph: MeteorBarragePhaseState,
  t: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * 8.4 + slot.phaseOffset);
  const hdrGain = 0.86 + 0.14 * ph.surge + 0.04 * pulse;

  setMeteorHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.68,
  );
  setMeteorHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.68,
  );

  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.82 + 0.10 * ph.surge), 0, 0.94);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.95, 0, 0.96);

  const ms = clamp(ph.meteorScale, 0.01, 1.08);
  slot.meteorPivot.scale.set(ms, ms, ms);

  const sgGlacialCore = slot.parts.sgGlacialCore;
  if (sgGlacialCore) {
    sgGlacialCore.rotation.y = t * 4.2 + ph.descentFrac * 7.5 + slot.phaseOffset;
  }

  // Orbit & briskly tumble the 3 crystalline ice-lance escort shards
  const escorts = slot.partLists.sgGlacialEscorts;
  const escortCrystals = slot.partLists.sgGlacialEscortCrystals;
  if (escorts) {
    const tighten = 1.0 - 0.18 * ph.descentFrac;
    for (let i = 0; i < escorts.length; i++) {
      const carrier = escorts[i];
      const spec = SG_GLACIAL_ESCORT_SPECS[i];
      const az = spec.baseAngle + t * spec.orbitSpeed + ph.descentFrac * spec.orbitSpeed * 1.4 + slot.phaseOffset;
      const rad = spec.radius * tighten;
      const yLift = spec.localY + 0.10 * Math.sin(t * 5.0 + i * 2.1);
      carrier.position.set(Math.cos(az) * rad, yLift, Math.sin(az) * rad);
      carrier.scale.set(spec.scale, spec.scale, spec.scale);

      if (escortCrystals && escortCrystals[i]) {
        const crystal = escortCrystals[i];
        crystal.rotation.set(
          t * spec.tumbleX + slot.phaseOffset,
          t * spec.tumbleY + i * 1.2,
          t * spec.tumbleZ,
        );
      }
    }
  }

  const sgGlacialWake = slot.parts.sgGlacialWake;
  if (sgGlacialWake) {
    const wakeW = 0.88 + 0.16 * ph.descentFrac;
    sgGlacialWake.scale.set(wakeW, clamp(ph.wakeStretch, 0.18, 1.55), wakeW);
    sgGlacialWake.rotation.y = -t * 2.8 + slot.phaseOffset;
  }

  // Hexagonal frost-rune reticle (NEVER scale telegraphLayer.scale.y < 1.0!)
  const rs = clamp(ph.reticleScale, 0.20, 1.18);
  slot.telegraphLayer.scale.set(rs, 1.0, rs);
  slot.telegraphLayer.visible = ph.visibility > 0.01;

  const sgGlacialReticleSpin = slot.parts.sgGlacialReticleSpin;
  if (sgGlacialReticleSpin) {
    sgGlacialReticleSpin.rotation.y = -t * (1.6 + 2.2 * ph.descentFrac) + slot.phaseOffset;
  }

  // Shattering hexagonal shock-corona, frost-mist crown & 12 diamond-crystal burst shards
  const sgGlacialShock = slot.parts.sgGlacialShock;
  if (sgGlacialShock) {
    const ss = clamp(ph.shockScale, 0.02, 1.42);
    sgGlacialShock.scale.set(ss, 1.0, ss);
    sgGlacialShock.rotation.y = -ph.debrisFrac * 1.25 + slot.phaseOffset * 0.5;
    sgGlacialShock.visible = ph.shockOpacity > 0.01;
  }

  const sgGlacialCrown = slot.parts.sgGlacialCrown;
  if (sgGlacialCrown) {
    const cXZ = clamp(lerp(0.30, 1.44, easeOutCubic(ph.debrisFrac)), 0.24, 1.54);
    const cY = clamp(0.62 + 0.82 * Math.sin(clamp(ph.debrisFrac, 0, 1) * Math.PI), 0.28, 1.52);
    sgGlacialCrown.scale.set(cXZ, cY, cXZ);
    sgGlacialCrown.rotation.y = ph.debrisFrac * 1.6;
    sgGlacialCrown.visible = ph.shockOpacity > 0.01;
  }

  const shards = slot.partLists.sgGlacialShards;
  if (shards) {
    const frac = clamp(ph.debrisFrac, 0, 1);
    const arcYEnv = Math.sin(frac * Math.PI);
    const fadeScale = clamp(1.0 - smoothstep(0.56, 1.0, frac) * 0.86, 0.14, 1.0);
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const tr = SG_GLACIAL_SHARD_TRAJS[i];
      const r = tr.rStart + frac * tr.rDist;
      const y = Math.max(0.24, 0.24 + arcYEnv * tr.peakY + (1 - frac) * 0.20);
      shard.position.set(Math.cos(tr.angle) * r, y, Math.sin(tr.angle) * r);
      shard.rotation.set(
        frac * tr.spinX + slot.phaseOffset,
        frac * tr.spinY + tr.angle,
        frac * tr.spinZ,
      );
      const cs = tr.baseScale * fadeScale;
      shard.scale.set(cs, cs, cs);
    }
  }
}

// ============================================================================
// Subagent 2 Splice: Tempest Thunderbolt Lance & Nightlord Eclipse Star
// ============================================================================

const TN_ARC_FRACS: readonly number[] = [
  0.00, 0.04, 0.09, 0.13, 0.21, 0.26, 0.30, 0.39,
  0.45, 0.50, 0.60, 0.67, 0.72, 0.82, 0.91, 1.00,
];

const TN_SPARK_WISP_FRACS: readonly number[] = [
  0.00, 0.11, 0.24, 0.34, 0.52, 0.64, 0.81, 1.00,
];

interface TnDebrisParam {
  readonly angle: number;
  readonly startR: number;
  readonly reachR: number;
  readonly baseY: number;
  readonly peakH: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly scaleMul: number;
}

const TN_TEMPEST_SPARK_PARAMS: readonly TnDebrisParam[] = [
  { angle: 0.12, startR: 0.32, reachR: 2.35, baseY: 0.35, peakH: 1.55, spinX: 4.8, spinY: 6.2, spinZ: 3.1, scaleMul: 1.04 },
  { angle: 0.74, startR: 0.36, reachR: 2.65, baseY: 0.38, peakH: 1.85, spinX: -3.6, spinY: 7.4, spinZ: -4.2, scaleMul: 0.96 },
  { angle: 1.38, startR: 0.28, reachR: 2.15, baseY: 0.36, peakH: 1.40, spinX: 5.5, spinY: -5.1, spinZ: 2.8, scaleMul: 1.08 },
  { angle: 2.02, startR: 0.40, reachR: 2.80, baseY: 0.40, peakH: 2.05, spinX: -4.4, spinY: 6.8, spinZ: 4.6, scaleMul: 0.92 },
  { angle: 2.66, startR: 0.30, reachR: 2.45, baseY: 0.35, peakH: 1.62, spinX: 6.1, spinY: 4.9, spinZ: -3.5, scaleMul: 1.00 },
  { angle: 3.28, startR: 0.38, reachR: 2.55, baseY: 0.38, peakH: 1.78, spinX: -5.2, spinY: -6.4, spinZ: 3.9, scaleMul: 0.95 },
  { angle: 3.92, startR: 0.34, reachR: 2.28, baseY: 0.36, peakH: 1.48, spinX: 4.3, spinY: 5.8, spinZ: -4.7, scaleMul: 1.06 },
  { angle: 4.54, startR: 0.42, reachR: 2.72, baseY: 0.40, peakH: 1.94, spinX: -3.9, spinY: 7.1, spinZ: 2.9, scaleMul: 0.90 },
  { angle: 5.18, startR: 0.31, reachR: 2.40, baseY: 0.36, peakH: 1.66, spinX: 5.7, spinY: -5.5, spinZ: -3.8, scaleMul: 1.02 },
  { angle: 5.78, startR: 0.37, reachR: 2.60, baseY: 0.39, peakH: 1.82, spinX: -4.9, spinY: 6.0, spinZ: 4.1, scaleMul: 0.94 },
];

const TN_NIGHTLORD_SHARD_PARAMS: readonly TnDebrisParam[] = [
  { angle: 0.08, startR: 0.34, reachR: 2.55, baseY: 0.28, peakH: 1.72, spinX: 3.8, spinY: 5.1, spinZ: 2.9, scaleMul: 1.08 },
  { angle: 0.62, startR: 0.38, reachR: 2.85, baseY: 0.30, peakH: 2.04, spinX: -4.4, spinY: 4.6, spinZ: -3.5, scaleMul: 0.94 },
  { angle: 1.15, startR: 0.30, reachR: 2.25, baseY: 0.28, peakH: 1.48, spinX: 5.2, spinY: -3.9, spinZ: 4.1, scaleMul: 1.02 },
  { angle: 1.68, startR: 0.42, reachR: 2.70, baseY: 0.32, peakH: 1.92, spinX: -3.5, spinY: 5.8, spinZ: -2.7, scaleMul: 0.96 },
  { angle: 2.20, startR: 0.32, reachR: 2.42, baseY: 0.28, peakH: 1.64, spinX: 4.7, spinY: 4.2, spinZ: 3.6, scaleMul: 1.10 },
  { angle: 2.74, startR: 0.36, reachR: 2.92, baseY: 0.30, peakH: 2.12, spinX: -5.0, spinY: -4.8, spinZ: -3.2, scaleMul: 0.90 },
  { angle: 3.26, startR: 0.33, reachR: 2.38, baseY: 0.29, peakH: 1.56, spinX: 3.9, spinY: 5.5, spinZ: 2.5, scaleMul: 1.04 },
  { angle: 3.78, startR: 0.40, reachR: 2.78, baseY: 0.32, peakH: 1.96, spinX: -4.2, spinY: -5.2, spinZ: 4.3, scaleMul: 0.92 },
  { angle: 4.30, startR: 0.31, reachR: 2.48, baseY: 0.28, peakH: 1.68, spinX: 5.4, spinY: 3.7, spinZ: -3.9, scaleMul: 1.06 },
  { angle: 4.84, startR: 0.37, reachR: 2.66, baseY: 0.30, peakH: 1.84, spinX: -3.7, spinY: 6.0, spinZ: 3.1, scaleMul: 0.95 },
  { angle: 5.36, startR: 0.35, reachR: 2.32, baseY: 0.29, peakH: 1.54, spinX: 4.6, spinY: -4.5, spinZ: -4.0, scaleMul: 1.00 },
  { angle: 5.88, startR: 0.39, reachR: 2.82, baseY: 0.31, peakH: 2.00, spinX: -4.8, spinY: 5.3, spinZ: 2.8, scaleMul: 0.93 },
];

function tnBuildBraidedArcGeo(
  yStart: number,
  yEnd: number,
  baseRadius: number,
  turns: number,
  phase: number,
  dir: number,
  seed: number,
  thickness: number,
  radialSegs: number,
  aspect = 1.0,
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const rads: number[] = [];

  for (let i = 0; i < TN_ARC_FRACS.length; i++) {
    const f = TN_ARC_FRACS[i];
    const y = lerp(yStart, yEnd, f);
    const env = Math.sin(Math.pow(f, 0.78) * Math.PI);
    const drift =
      0.38 * Math.sin(f * 5.1 + seed)
      + 0.19 * Math.cos(f * 11.4 - seed * 1.45)
      + 0.08 * Math.sin(f * 19.7 + seed * 2.2);
    const theta = phase + dir * (f * turns * TAU + drift);
    const kink =
      0.068 * Math.sin(f * 13.3 + seed * 2.1) * Math.cos(f * 4.7 - seed)
      + 0.030 * Math.cos(f * 22.9 + seed * 3.4);
    const r = Math.max(0.055, baseRadius * (0.34 + 0.80 * env) + kink * (0.35 + 0.65 * env));
    pts.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
    const thickPulse = 0.82 + 0.26 * Math.sin(f * 16.5 + seed * 1.3);
    rads.push(thickness * (0.28 + 0.76 * Math.pow(1 - f, 0.62)) * thickPulse);
  }

  return buildMeteorTubeGeo(pts, rads, radialSegs, { aspect, capEnds: true });
}

function tnBuildSparkWispGeo(seed: number, length: number, thickness: number): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const rads: number[] = [];

  for (let i = 0; i < TN_SPARK_WISP_FRACS.length; i++) {
    const f = TN_SPARK_WISP_FRACS[i];
    const y = (f - 0.5) * length;
    const bend = Math.sin(f * Math.PI);
    const lx = (0.052 * Math.sin(f * 6.9 + seed) + 0.024 * Math.cos(f * 14.3 - seed * 1.7)) * bend;
    const lz = (0.048 * Math.cos(f * 5.7 - seed * 1.2) + 0.020 * Math.sin(f * 13.1 + seed * 2.3)) * bend;
    pts.push([lx, y, lz]);
    rads.push(thickness * (0.22 + 0.84 * Math.sin(Math.pow(f, 0.72) * Math.PI)));
  }

  return buildMeteorTubeGeo(pts, rads, 4, { capEnds: true });
}

function tnBuildNightlordRibbonGeo(
  phase: number,
  dir: number,
  baseRadius: number,
  turns: number,
  seed: number,
  thickness: number,
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const rads: number[] = [];
  const steps = 14;

  for (let i = 0; i < steps; i++) {
    const f = i / (steps - 1);
    const y = lerp(-0.18, 4.10, f);
    const env = Math.sin(Math.pow(f, 0.74) * Math.PI);
    const wave = 0.30 * Math.sin(f * 4.4 + seed) + 0.14 * Math.cos(f * 9.8 - seed * 1.6);
    const a = phase + dir * (f * turns * TAU + wave);
    const r = Math.max(0.08, baseRadius * (0.42 + 0.74 * env));
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    rads.push(thickness * (0.25 + 0.85 * Math.pow(1 - f, 0.52)));
  }

  return buildMeteorTubeGeo(pts, rads, 4, { aspect: 2.35, capEnds: true });
}

function tnBuildNightlordHalfRings(sideSign: number, seed: number): MeteorLoftRing[] {
  return [
    { y: -0.66, rx: 0.020, rz: 0.024, xOffset: sideSign * 0.04, cragAmp: 0.10, cragSeed: seed },
    { y: -0.52, rx: 0.115, rz: 0.215, xOffset: sideSign * 0.09, cragAmp: 0.15, cragSeed: seed + 0.7 },
    { y: -0.32, rx: 0.185, rz: 0.385, xOffset: sideSign * 0.13, cragAmp: 0.16, cragSeed: seed + 1.4 },
    { y: -0.10, rx: 0.215, rz: 0.455, xOffset: sideSign * 0.15, cragAmp: 0.16, cragSeed: seed + 2.1 },
    { y: +0.12, rx: 0.212, rz: 0.450, xOffset: sideSign * 0.15, cragAmp: 0.16, cragSeed: seed + 2.8 },
    { y: +0.34, rx: 0.178, rz: 0.372, xOffset: sideSign * 0.12, cragAmp: 0.16, cragSeed: seed + 3.5 },
    { y: +0.54, rx: 0.108, rz: 0.205, xOffset: sideSign * 0.08, cragAmp: 0.14, cragSeed: seed + 4.2 },
    { y: +0.66, rx: 0.020, rz: 0.024, xOffset: sideSign * 0.04, cragAmp: 0.10, cragSeed: seed + 4.9 },
  ];
}

function tnBuildNightlordRuneRibGeo(sideSign: number, seed: number): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const rads: number[] = [];
  const count = 9;

  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const lat = lerp(-0.98, 0.98, f);
    const cosL = Math.cos(lat);
    const y = Math.sin(lat) * 0.56;
    const az = sideSign > 0 ? lerp(-0.62, 0.68, f) : lerp(Math.PI - 0.68, Math.PI + 0.62, f);
    const r = 0.51 + 0.04 * Math.sin(f * 9.5 + seed);
    pts.push([Math.cos(az) * cosL * r, y, Math.sin(az) * cosL * r]);
    rads.push(0.016 + 0.018 * Math.sin(f * Math.PI));
  }

  return buildMeteorTubeGeo(pts, rads, 4, { aspect: 1.5, capEnds: true });
}

function tnApplyHdrPalette(slot: MeteorBarrageSlot, ph: MeteorBarragePhaseState): void {
  const hdrGain = 0.78 + 0.28 * ph.surge;
  setMeteorHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.68,
  );
  setMeteorHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.68,
  );
  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(ph.visibility * 0.94, 0, 0.95);
  slot.secondaryMat.opacity = clamp(ph.visibility * 0.90, 0, 0.92);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.96, 0, 0.96);
}

// ============================================================================
// Archetype 3: Tempest Thunderbolt Lance
// ============================================================================

function buildTempestThunderboltLanceSlot(ctx: MeteorBarrageBuildCtx): void {
  // 1. Meteor Body: High-velocity spinning dragon-bronze orbital storm-spear
  const spearGroup = new THREE.Group();
  spearGroup.name = 'tn_tempest_spear';
  ctx.meteorPivot.add(spearGroup);
  ctx.parts.tnTempestSpear = spearGroup;

  // Sculpted fluted 6-sided dragon-bronze spearhead & armored shaft (tip at y = -0.94)
  const spearBodyRings: MeteorLoftRing[] = [
    { y: -0.94, rx: 0.014, ridgeAmp: 0.08, ridgeFreq: 6 },
    { y: -0.78, rx: 0.095, ridgeAmp: 0.14, ridgeFreq: 6 },
    { y: -0.56, rx: 0.205, ridgeAmp: 0.18, ridgeFreq: 6 },
    { y: -0.35, rx: 0.245, ridgeAmp: 0.20, ridgeFreq: 6 },
    { y: -0.22, rx: 0.142, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 0.00, rx: 0.172, ridgeAmp: 0.12, ridgeFreq: 6 },
    { y: 0.34, rx: 0.148, ridgeAmp: 0.10, ridgeFreq: 6, twist: 0.18 },
    { y: 0.78, rx: 0.128, ridgeAmp: 0.12, ridgeFreq: 6, twist: 0.42 },
    { y: 1.15, rx: 0.152, ridgeAmp: 0.14, ridgeFreq: 6, twist: 0.56 },
    { y: 1.35, rx: 0.038, ridgeAmp: 0.08, ridgeFreq: 6, twist: 0.62 },
  ];
  const spearBodyGeo = ctx.trackGeo(
    buildMeteorLoftGeo(spearBodyRings, 6, 0x5c4622, 0xdca840, {
      metallicSpec: 0.48,
      aoStrength: 0.26,
      flatFacet: true,
    }),
  );
  const spearBodyMesh = new THREE.Mesh(spearBodyGeo, ctx.shadedMat);
  spearBodyMesh.name = 'tn_tempest_spear_body';
  spearGroup.add(spearBodyMesh);

  // Storm-slate armored collar guard & upper pommel sleeve
  const collarRings: MeteorLoftRing[] = [
    { y: -0.25, rx: 0.165, ridgeAmp: 0.12, ridgeFreq: 4 },
    { y: -0.10, rx: 0.295, ridgeAmp: 0.16, ridgeFreq: 4 },
    { y: +0.06, rx: 0.265, ridgeAmp: 0.14, ridgeFreq: 4 },
    { y: +0.24, rx: 0.158, ridgeAmp: 0.10, ridgeFreq: 4 },
  ];
  const collarGeo = ctx.trackGeo(
    buildMeteorLoftGeo(collarRings, 8, 0x30425c, 0x86c8f6, {
      metallicSpec: 0.44,
      aoStrength: 0.28,
      flatFacet: true,
    }),
  );
  const collarMesh = new THREE.Mesh(collarGeo, ctx.shadedMat);
  collarMesh.name = 'tn_tempest_collar_guard';
  spearGroup.add(collarMesh);

  const pommelRings: MeteorLoftRing[] = [
    { y: 0.96, rx: 0.138, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 1.12, rx: 0.205, ridgeAmp: 0.14, ridgeFreq: 6 },
    { y: 1.28, rx: 0.112, ridgeAmp: 0.08, ridgeFreq: 6 },
  ];
  const pommelGeo = ctx.trackGeo(
    buildMeteorLoftGeo(pommelRings, 6, 0x30425c, 0x86c8f6, {
      metallicSpec: 0.44,
      aoStrength: 0.26,
      flatFacet: true,
    }),
  );
  const pommelMesh = new THREE.Mesh(pommelGeo, ctx.shadedMat);
  pommelMesh.name = 'tn_tempest_pommel_sleeve';
  spearGroup.add(pommelMesh);

  // Dark-indigo inner spear spine for crisp dark-core contrast
  const spineRings: MeteorLoftRing[] = [
    { y: -0.70, rx: 0.036 },
    { y: -0.34, rx: 0.118 },
    { y: +0.20, rx: 0.095 },
    { y: +1.18, rx: 0.085 },
  ];
  const spineGeo = ctx.trackGeo(
    buildMeteorLoftGeo(spineRings, 6, 0x10182e, 0x203860, { bakeColor: false }),
  );
  const spineMesh = new THREE.Mesh(spineGeo, ctx.darkCoreMat);
  spineMesh.name = 'tn_tempest_dark_spine';
  spearGroup.add(spineMesh);

  // Glowing cyan plasma capacitor core slits along the fluted fuller & shaft
  const slitGeo = ctx.trackGeo(buildMeteorFinGeo(1.14, 0.034, 0.030, 5, { taperStart: 0.46 }));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + Math.PI * 0.25;
    const slitMount = new THREE.Group();
    slitMount.name = `tn_tempest_slit_mount_${i}`;
    slitMount.rotation.y = a;
    const slitMesh = new THREE.Mesh(slitGeo, ctx.primaryMat);
    slitMesh.name = `tn_tempest_plasma_slit_${i}`;
    slitMesh.position.set(0.155, -0.58, 0);
    slitMesh.rotation.z = Math.PI * 0.5;
    slitMount.add(slitMesh);
    spearGroup.add(slitMount);
  }

  const fullerRingGeo = ctx.trackGeo(buildMeteorRingGeo(0.155, 0.232, 0.030, 8, { yBase: -0.29 }));
  const fullerRingMesh = new THREE.Mesh(fullerRingGeo, ctx.primaryMat);
  fullerRingMesh.name = 'tn_tempest_fuller_capacitor_ring';
  spearGroup.add(fullerRingMesh);

  // Twin swept dragon-bronze storm-fins + ionized gold leading edges (flaring cleanly toward +Y)
  const mainFinGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.86, 0.112, 0.042, 6, {
      archY: 0.055,
      taperStart: 0.34,
      shade: { baseHex: 0x624a24, rimHex: 0xe2ae42, metallicSpec: 0.50, aoStrength: 0.24 },
    }),
  );
  const mainFinEdgeGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.82, 0.044, 0.018, 6, { archY: 0.048, taperStart: 0.36 }),
  );
  for (let i = 0; i < 2; i++) {
    const finMount = new THREE.Group();
    finMount.name = `tn_tempest_main_fin_mount_${i}`;
    finMount.rotation.y = i * Math.PI;
    const finMesh = new THREE.Mesh(mainFinGeo, ctx.shadedMat);
    finMesh.name = `tn_tempest_main_fin_${i}`;
    finMesh.position.set(0.15, -0.05, 0);
    finMesh.rotation.z = 0.84;
    finMount.add(finMesh);

    const edgeMesh = new THREE.Mesh(mainFinEdgeGeo, ctx.secondaryMat);
    edgeMesh.name = `tn_tempest_main_fin_edge_${i}`;
    edgeMesh.position.set(0.14, -0.095, 0);
    edgeMesh.rotation.z = 0.81;
    finMount.add(edgeMesh);

    spearGroup.add(finMount);
  }

  // Orthogonal smaller dorsal stabilizer vanes + cyan trim edges
  const dorsalFinGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.56, 0.072, 0.028, 5, {
      archY: 0.036,
      taperStart: 0.32,
      shade: { baseHex: 0x344662, rimHex: 0x8cccf8, metallicSpec: 0.44, aoStrength: 0.26 },
    }),
  );
  const dorsalEdgeGeo = ctx.trackGeo(
    buildMeteorFinGeo(0.52, 0.030, 0.014, 5, { archY: 0.032, taperStart: 0.34 }),
  );
  for (let i = 0; i < 2; i++) {
    const dorsalMount = new THREE.Group();
    dorsalMount.name = `tn_tempest_dorsal_mount_${i}`;
    dorsalMount.rotation.y = Math.PI * 0.5 + i * Math.PI;
    const dorsalMesh = new THREE.Mesh(dorsalFinGeo, ctx.shadedMat);
    dorsalMesh.name = `tn_tempest_dorsal_vane_${i}`;
    dorsalMesh.position.set(0.125, 0.42, 0);
    dorsalMesh.rotation.z = 0.92;
    dorsalMount.add(dorsalMesh);

    const trimMesh = new THREE.Mesh(dorsalEdgeGeo, ctx.primaryMat);
    trimMesh.name = `tn_tempest_dorsal_edge_${i}`;
    trimMesh.position.set(0.12, 0.385, 0);
    trimMesh.rotation.z = 0.89;
    dorsalMount.add(trimMesh);

    spearGroup.add(dorsalMount);
  }

  // Copper-bronze induction coil rings encircling the upper shaft
  const coilGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.165, 0.252, 0.040, 10, {
      yBase: -0.020,
      shade: { baseHex: 0x764822, rimHex: 0xe6a850, metallicSpec: 0.52, aoStrength: 0.22 },
    }),
  );
  const coilAccentGeo = ctx.trackGeo(buildMeteorRingGeo(0.156, 0.205, 0.016, 10, { yBase: -0.008 }));
  const coilHeights = [0.28, 0.58, 0.88];
  for (let i = 0; i < coilHeights.length; i++) {
    const coilMesh = new THREE.Mesh(coilGeo, ctx.shadedMat);
    coilMesh.name = `tn_tempest_induction_coil_${i}`;
    coilMesh.position.y = coilHeights[i];
    coilMesh.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.075;
    spearGroup.add(coilMesh);

    const accentMesh = new THREE.Mesh(coilAccentGeo, ctx.secondaryMat);
    accentMesh.name = `tn_tempest_coil_fillet_${i}`;
    accentMesh.position.y = coilHeights[i] + 0.032;
    spearGroup.add(accentMesh);
  }

  // 2. Wake Group (stretches along +Y by ph.wakeStretch)
  const wakeGroup = new THREE.Group();
  wakeGroup.name = 'tn_tempest_wake';
  ctx.meteorPivot.add(wakeGroup);
  ctx.parts.tnTempestWake = wakeGroup;

  // Grazing-Fresnel helical plasma slipstream cone (open top/bottom, bakeColor: false)
  const wakeConeRings: MeteorLoftRing[] = [
    { y: -0.26, rx: 0.14 },
    { y: +0.10, rx: 0.36, twist: 0.25 },
    { y: +0.75, rx: 0.54, twist: 0.72 },
    { y: +1.68, rx: 0.64, twist: 1.38 },
    { y: +2.90, rx: 0.54, twist: 2.08 },
    { y: +4.25, rx: 0.20, twist: 2.85 },
  ];
  const wakeConeGeo = ctx.trackGeo(
    buildMeteorLoftGeo(wakeConeRings, 12, 0x16264a, 0x4cc4ff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const wakeConeMesh = new THREE.Mesh(wakeConeGeo, ctx.auraMat);
  wakeConeMesh.name = 'tn_tempest_wake_cone';
  wakeGroup.add(wakeConeMesh);

  // 3 organic non-uniform braided lightning filaments + 1 thin dark-core plasma filament
  const arc0Geo = ctx.trackGeo(tnBuildBraidedArcGeo(-0.24, 4.15, 0.44, 1.85, 0.0, 1, 1.1, 0.034, 5));
  const arc0Mesh = new THREE.Mesh(arc0Geo, ctx.primaryMat);
  arc0Mesh.name = 'tn_tempest_braid_cyan_0';
  wakeGroup.add(arc0Mesh);

  const arc1Geo = ctx.trackGeo(tnBuildBraidedArcGeo(-0.22, 4.05, 0.40, 1.65, 2.15, -1, 2.7, 0.028, 5));
  const arc1Mesh = new THREE.Mesh(arc1Geo, ctx.secondaryMat);
  arc1Mesh.name = 'tn_tempest_braid_gold_1';
  wakeGroup.add(arc1Mesh);

  const arc2Geo = ctx.trackGeo(tnBuildBraidedArcGeo(-0.18, 3.92, 0.54, 1.42, 4.25, 1, 4.3, 0.024, 5));
  const arc2Mesh = new THREE.Mesh(arc2Geo, ctx.primaryMat);
  arc2Mesh.name = 'tn_tempest_braid_cyan_2';
  wakeGroup.add(arc2Mesh);

  const arcDarkGeo = ctx.trackGeo(tnBuildBraidedArcGeo(-0.20, 3.85, 0.24, 1.25, 1.05, -1, 5.9, 0.022, 4));
  const arcDarkMesh = new THREE.Mesh(arcDarkGeo, ctx.darkCoreMat);
  arcDarkMesh.name = 'tn_tempest_braid_dark_core';
  wakeGroup.add(arcDarkMesh);

  // 3. Telegraph Layer (y >= 0.021 so even scaled to y=0.75 minY >= 0.0157, scale.y === 1.0)
  const sealOuterGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.66, 2.24, 0.022, 8, {
      yBase: 0.022,
      shade: { baseHex: 0x38465e, rimHex: 0x8cc8f4, metallicSpec: 0.42, aoStrength: 0.24 },
    }),
  );
  const sealOuterMesh = new THREE.Mesh(sealOuterGeo, ctx.shadedMat);
  sealOuterMesh.name = 'tn_tempest_telegraph_outer_seal';
  ctx.telegraphLayer.add(sealOuterMesh);

  const sealBezelGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.18, 1.44, 0.020, 8, {
      yBase: 0.023,
      shade: { baseHex: 0x604620, rimHex: 0xe0aa42, metallicSpec: 0.48, aoStrength: 0.22 },
    }),
  );
  const sealBezelMesh = new THREE.Mesh(sealBezelGeo, ctx.shadedMat);
  sealBezelMesh.name = 'tn_tempest_telegraph_bronze_bezel';
  ctx.telegraphLayer.add(sealBezelMesh);

  const sealDiscGeo = ctx.trackGeo(buildMeteorDiscGeo(1.16, 8, 0.021, 0.004));
  const sealDiscMesh = new THREE.Mesh(sealDiscGeo, ctx.darkCoreMat);
  sealDiscMesh.name = 'tn_tempest_telegraph_storm_disc';
  ctx.telegraphLayer.add(sealDiscMesh);

  const reticleSpin = new THREE.Group();
  reticleSpin.name = 'tn_tempest_reticle_spin';
  ctx.telegraphLayer.add(reticleSpin);
  ctx.parts.tnTempestReticleSpin = reticleSpin;

  const needleGeo = ctx.trackGeo(buildMeteorFinGeo(0.74, 0.088, 0.012, 5, { taperStart: 0.28 }));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5);
    const needleMount = new THREE.Group();
    needleMount.name = `tn_tempest_compass_mount_${i}`;
    needleMount.rotation.y = a;
    const needleMesh = new THREE.Mesh(needleGeo, i % 2 === 0 ? ctx.secondaryMat : ctx.primaryMat);
    needleMesh.name = `tn_tempest_compass_needle_${i}`;
    needleMesh.position.set(1.00, 0.040, 0);
    needleMount.add(needleMesh);
    reticleSpin.add(needleMount);

    const cyanArcGeo = ctx.trackGeo(
      buildMeteorRingGeo(1.48, 1.62, 0.016, 10, {
        yBase: 0.025,
        startAngle: a + 0.16,
        arcAngle: Math.PI * 0.34,
      }),
    );
    const cyanArcMesh = new THREE.Mesh(cyanArcGeo, ctx.primaryMat);
    cyanArcMesh.name = `tn_tempest_target_arc_cyan_${i}`;
    reticleSpin.add(cyanArcMesh);

    const goldArcGeo = ctx.trackGeo(
      buildMeteorRingGeo(0.96, 1.08, 0.016, 8, {
        yBase: 0.026,
        startAngle: a + 0.32,
        arcAngle: Math.PI * 0.26,
      }),
    );
    const goldArcMesh = new THREE.Mesh(goldArcGeo, ctx.secondaryMat);
    goldArcMesh.name = `tn_tempest_target_arc_gold_${i}`;
    reticleSpin.add(goldArcMesh);
  }

  // 4. Debris Layer (visible at u >= 0.63, minY >= 0.020 ALWAYS)
  const shockGroup = new THREE.Group();
  shockGroup.name = 'tn_tempest_shock';
  ctx.debrisLayer.add(shockGroup);
  ctx.parts.tnTempestShock = shockGroup;

  const shockCyanGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.78, 2.08, 0.038, 24, {
      yBase: 0.028,
      scallopFreq: 8,
      scallopAmp: 0.18,
      innerScallopAmp: 0.06,
    }),
  );
  const shockCyanMesh = new THREE.Mesh(shockCyanGeo, ctx.primaryMat);
  shockCyanMesh.name = 'tn_tempest_shock_cyan';
  shockGroup.add(shockCyanMesh);

  const shockGoldGeo = ctx.trackGeo(
    buildMeteorRingGeo(0.96, 1.16, 0.040, 20, {
      yBase: 0.030,
      scallopFreq: 8,
      scallopAmp: 0.07,
    }),
  );
  const shockGoldMesh = new THREE.Mesh(shockGoldGeo, ctx.secondaryMat);
  shockGoldMesh.name = 'tn_tempest_shock_gold';
  shockGroup.add(shockGoldMesh);

  const shockCoreGeo = ctx.trackGeo(buildMeteorRingGeo(1.16, 1.76, 0.028, 16, { yBase: 0.024 }));
  const shockCoreMesh = new THREE.Mesh(shockCoreGeo, ctx.darkCoreMat);
  shockCoreMesh.name = 'tn_tempest_shock_core';
  shockGroup.add(shockCoreMesh);

  // Rising vertical plasma shock-collar (auraMat open-ended expanding cone, y >= 0.045)
  const crownRings: MeteorLoftRing[] = [
    { y: 0.048, rx: 0.56 },
    { y: 0.42, rx: 0.88, twist: 0.28 },
    { y: 1.08, rx: 1.28, twist: 0.65 },
    { y: 1.92, rx: 1.62, twist: 1.12 },
  ];
  const crownGeo = ctx.trackGeo(
    buildMeteorLoftGeo(crownRings, 14, 0x16284c, 0x4cc4ff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const crownMesh = new THREE.Mesh(crownGeo, ctx.auraMat);
  crownMesh.name = 'tn_tempest_crown';
  ctx.debrisLayer.add(crownMesh);
  ctx.parts.tnTempestCrown = crownMesh;

  // 10 arcing bronze-shard & organic jagged lightning discharge wisps (y >= 0.10 ALWAYS)
  const sparkList: THREE.Object3D[] = [];
  const bronzeShardRings: MeteorLoftRing[] = [
    { y: -0.11, rx: 0.016 },
    { y: -0.02, rx: 0.072, cragAmp: 0.16, cragSeed: 1.3 },
    { y: +0.06, rx: 0.056, cragAmp: 0.14, cragSeed: 2.1 },
    { y: +0.13, rx: 0.014 },
  ];
  const bronzeShardGeo = ctx.trackGeo(
    buildMeteorLoftGeo(bronzeShardRings, 5, 0x624a22, 0xe6b248, {
      metallicSpec: 0.50,
      flatFacet: true,
    }),
  );
  const wispGeoA = ctx.trackGeo(tnBuildSparkWispGeo(1.7, 0.44, 0.024));
  const wispGeoB = ctx.trackGeo(tnBuildSparkWispGeo(4.3, 0.40, 0.022));

  for (let i = 0; i < TN_TEMPEST_SPARK_PARAMS.length; i++) {
    const p = TN_TEMPEST_SPARK_PARAMS[i];
    let mesh: THREE.Mesh;
    if (i % 2 === 0) {
      mesh = new THREE.Mesh(bronzeShardGeo, ctx.shadedMat);
      mesh.name = `tn_tempest_spark_shard_${i}`;
    } else {
      const mat = i % 4 === 1 ? ctx.primaryMat : ctx.secondaryMat;
      mesh = new THREE.Mesh(i % 4 === 1 ? wispGeoA : wispGeoB, mat);
      mesh.name = `tn_tempest_spark_wisp_${i}`;
    }
    mesh.position.set(Math.cos(p.angle) * p.startR, p.baseY, Math.sin(p.angle) * p.startR);
    ctx.debrisLayer.add(mesh);
    sparkList.push(mesh);
  }
  ctx.partLists.tnTempestSparks = sparkList;
}

function animateTempestThunderboltLance(slot: MeteorBarrageSlot, ph: MeteorBarragePhaseState, t: number): void {
  tnApplyHdrPalette(slot, ph);

  // Ground telegraph seal: NEVER scale y < 1.0
  slot.telegraphLayer.scale.set(ph.reticleScale, 1.0, ph.reticleScale);
  const reticleSpin = slot.parts.tnTempestReticleSpin;
  if (reticleSpin) {
    reticleSpin.rotation.y = t * (2.6 + 2.2 * ph.descent) + slot.phaseOffset;
  }

  // High-velocity spinning dragon-bronze storm-spear
  const spear = slot.parts.tnTempestSpear;
  if (spear) {
    const ms = ph.meteorScale;
    spear.scale.set(ms, ms, ms);
    const spinSpeed = 7.8 + 6.4 * ph.descentFrac;
    spear.rotation.y = t * spinSpeed + slot.phaseOffset;
    spear.rotation.z = 0.025 * Math.sin(t * 14.0 + slot.phaseOffset) * (1 - ph.impact);
  }

  // Plasma slipstream wake stretching along +Y
  const wake = slot.parts.tnTempestWake;
  if (wake) {
    const wakeRad = lerp(0.76, 1.08, ph.descentFrac) * clamp(ph.meteorScale, 0.25, 1.08);
    wake.scale.set(wakeRad, ph.wakeStretch, wakeRad);
    wake.rotation.y = -t * 5.2 + slot.phaseOffset * 0.7;
  }

  // Impact thunderclap shock-ring (scale.y === 1.0 ALWAYS)
  const shock = slot.parts.tnTempestShock;
  if (shock) {
    shock.scale.set(ph.shockScale, 1.0, ph.shockScale);
    shock.rotation.y = t * 1.9 + slot.phaseOffset;
  }

  // Rising vertical plasma shock-collar (keep scale.y >= 0.55 so minY >= 0.026)
  const crown = slot.parts.tnTempestCrown;
  if (crown) {
    const crownRad = clamp(0.45 + 0.92 * ph.shockScale, 0.45, 1.65);
    const crownH = clamp(0.55 + 0.85 * Math.sin(clamp(ph.debrisFrac * 1.15, 0, 1) * Math.PI), 0.55, 1.42);
    crown.scale.set(crownRad, crownH, crownRad);
    crown.rotation.y = -t * 2.8 + slot.phaseOffset;
  }

  // 10 arcing bronze-shard & lightning discharge wisps (strictly y >= 0.26m center => minY >= 0.11m)
  const sparks = slot.partLists.tnTempestSparks;
  if (sparks) {
    const df = ph.debrisFrac;
    const shrink = clamp(1.0 - 0.62 * ph.dissipate, 0.24, 1.06);
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const p = TN_TEMPEST_SPARK_PARAMS[i];
      const r = lerp(p.startR, p.reachR, df);
      const arcParam = df * 1.85 - 0.72;
      const arcLift = Math.max(0, 1 - arcParam * arcParam);
      const py = p.baseY + p.peakH * arcLift * (1 - 0.25 * ph.dissipate);
      sp.position.set(Math.cos(p.angle) * r, py, Math.sin(p.angle) * r);
      sp.rotation.set(
        t * p.spinX + i * 0.8,
        p.angle + t * p.spinY,
        t * p.spinZ + 0.45 * df,
      );
      const sc = p.scaleMul * shrink;
      sp.scale.set(sc, sc, sc);
    }
  }
}

// ============================================================================
// Archetype 4: Nightlord Eclipse Star
// ============================================================================

function buildNightlordEclipseStarSlot(ctx: MeteorBarrageBuildCtx): void {
  // 1. Meteor Body: Split obsidian-gold Dark-Sun Star centered cleanly at local origin (0, 0, 0)
  const coreGroup = new THREE.Group();
  coreGroup.name = 'tn_nightlord_core';
  ctx.meteorPivot.add(coreGroup);
  ctx.parts.tnNightlordCore = coreGroup;

  // Left & right fractured volcanic-obsidian star-halves framing a razor-sharp central cleft
  const leftHalfGeo = ctx.trackGeo(
    buildMeteorLoftGeo(tnBuildNightlordHalfRings(-1, 1.3), 8, 0x1a1226, 0x8248d4, {
      metallicSpec: 0.46,
      aoStrength: 0.30,
      flatFacet: true,
    }),
  );
  const leftHalfMesh = new THREE.Mesh(leftHalfGeo, ctx.shadedMat);
  leftHalfMesh.name = 'tn_nightlord_obsidian_half_left';
  leftHalfMesh.position.x = -0.14;
  coreGroup.add(leftHalfMesh);

  const rightHalfGeo = ctx.trackGeo(
    buildMeteorLoftGeo(tnBuildNightlordHalfRings(1, 5.7), 8, 0x1a1226, 0x8248d4, {
      metallicSpec: 0.46,
      aoStrength: 0.30,
      flatFacet: true,
    }),
  );
  const rightHalfMesh = new THREE.Mesh(rightHalfGeo, ctx.shadedMat);
  rightHalfMesh.name = 'tn_nightlord_obsidian_half_right';
  rightHalfMesh.position.x = 0.14;
  coreGroup.add(rightHalfMesh);

  // Glowing golden eclipse cleft blade seated right along x = 0, y = -0.62..+0.62
  const cleftRings: MeteorLoftRing[] = [
    { y: -0.62, rx: 0.012, rz: 0.022 },
    { y: -0.44, rx: 0.056, rz: 0.340 },
    { y: -0.16, rx: 0.088, rz: 0.545 },
    { y: +0.16, rx: 0.088, rz: 0.545 },
    { y: +0.44, rx: 0.056, rz: 0.340 },
    { y: +0.62, rx: 0.012, rz: 0.022 },
  ];
  const cleftGeo = ctx.trackGeo(
    buildMeteorLoftGeo(cleftRings, 8, 0xe8a428, 0xffd068, { bakeColor: false }),
  );
  const cleftMesh = new THREE.Mesh(cleftGeo, ctx.secondaryMat);
  cleftMesh.name = 'tn_nightlord_eclipse_cleft';
  coreGroup.add(cleftMesh);

  // Inner pitch-black singularity sphere-loft anchored inside the chasm
  const singRings: MeteorLoftRing[] = [
    { y: -0.34, rx: 0.02, rz: 0.03 },
    { y: -0.20, rx: 0.15, rz: 0.26 },
    { y: 0.00, rx: 0.20, rz: 0.34 },
    { y: +0.20, rx: 0.15, rz: 0.26 },
    { y: +0.34, rx: 0.02, rz: 0.03 },
  ];
  const singGeo = ctx.trackGeo(
    buildMeteorLoftGeo(singRings, 10, 0x0a0614, 0x1c1030, { bakeColor: false }),
  );
  const singMesh = new THREE.Mesh(singGeo, ctx.darkCoreMat);
  singMesh.name = 'tn_nightlord_singularity_core';
  coreGroup.add(singMesh);

  // 2 royal-violet rune fracture ribs hugging the fractured dark-sun hemispheres
  const ribLeftGeo = ctx.trackGeo(tnBuildNightlordRuneRibGeo(-1, 1.4));
  const ribLeftMesh = new THREE.Mesh(ribLeftGeo, ctx.primaryMat);
  ribLeftMesh.name = 'tn_nightlord_rune_rib_left';
  coreGroup.add(ribLeftMesh);

  const ribRightGeo = ctx.trackGeo(tnBuildNightlordRuneRibGeo(1, 3.8));
  const ribRightMesh = new THREE.Mesh(ribRightGeo, ctx.primaryMat);
  ribRightMesh.name = 'tn_nightlord_rune_rib_right';
  coreGroup.add(ribRightMesh);

  // 2 orbiting gilded ring-fragments (counter-tilted segmented antique-gold & obsidian astrolabe arcs)
  const ringList: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    const orbitGroup = new THREE.Group();
    orbitGroup.name = `tn_nightlord_ring_orbit_${i}`;
    orbitGroup.rotation.order = 'YXZ';
    ctx.meteorPivot.add(orbitGroup);

    const spinGroup = new THREE.Group();
    spinGroup.name = `tn_nightlord_ring_spin_${i}`;
    orbitGroup.add(spinGroup);

    const startA = i * 2.35;
    const goldArcGeo = ctx.trackGeo(
      buildMeteorRingGeo(0.92, 1.12, 0.048, 18, {
        yBase: -0.024,
        startAngle: startA,
        arcAngle: Math.PI * 1.15,
        shade: { baseHex: 0x6c4c1c, rimHex: 0xebb844, metallicSpec: 0.50, aoStrength: 0.24 },
      }),
    );
    const goldArcMesh = new THREE.Mesh(goldArcGeo, ctx.shadedMat);
    goldArcMesh.name = `tn_nightlord_astrolabe_arc_${i}`;
    spinGroup.add(goldArcMesh);

    const obsidianCounterGeo = ctx.trackGeo(
      buildMeteorRingGeo(0.94, 1.09, 0.042, 10, {
        yBase: -0.021,
        startAngle: startA + Math.PI * 1.32,
        arcAngle: Math.PI * 0.44,
        shade: { baseHex: 0x221632, rimHex: 0x8e56e0, metallicSpec: 0.46, aoStrength: 0.28 },
      }),
    );
    const obsidianCounterMesh = new THREE.Mesh(obsidianCounterGeo, ctx.shadedMat);
    obsidianCounterMesh.name = `tn_nightlord_obsidian_counter_arc_${i}`;
    spinGroup.add(obsidianCounterMesh);

    const goldRimGeo = ctx.trackGeo(
      buildMeteorRingGeo(0.88, 0.932, 0.026, 16, {
        yBase: -0.013,
        startAngle: startA + 0.04,
        arcAngle: Math.PI * 1.08,
      }),
    );
    const goldRimMesh = new THREE.Mesh(goldRimGeo, ctx.secondaryMat);
    goldRimMesh.name = `tn_nightlord_ring_gold_rim_${i}`;
    spinGroup.add(goldRimMesh);

    const violetTrailGeo = ctx.trackGeo(
      buildMeteorRingGeo(1.03, 1.095, 0.020, 12, {
        yBase: -0.010,
        startAngle: startA + Math.PI * 1.16,
        arcAngle: Math.PI * 0.62,
      }),
    );
    const violetTrailMesh = new THREE.Mesh(violetTrailGeo, ctx.primaryMat);
    violetTrailMesh.name = `tn_nightlord_ring_violet_trail_${i}`;
    spinGroup.add(violetTrailMesh);

    ringList.push(orbitGroup);
  }
  ctx.partLists.tnNightlordRings = ringList;

  // 2. Wake Group: Dark-core violet-gold entry wake cone + 4 sweeping eclipse ribbons
  const wakeGroup = new THREE.Group();
  wakeGroup.name = 'tn_nightlord_wake';
  ctx.meteorPivot.add(wakeGroup);
  ctx.parts.tnNightlordWake = wakeGroup;

  const wakeConeRings: MeteorLoftRing[] = [
    { y: -0.24, rx: 0.24 },
    { y: +0.18, rx: 0.62, twist: 0.22 },
    { y: +0.96, rx: 0.76, twist: 0.64 },
    { y: +2.05, rx: 0.68, twist: 1.24 },
    { y: +3.25, rx: 0.46, twist: 1.88 },
    { y: +4.20, rx: 0.18, twist: 2.48 },
  ];
  const wakeConeGeo = ctx.trackGeo(
    buildMeteorLoftGeo(wakeConeRings, 12, 0x160a26, 0x9044e6, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const wakeConeMesh = new THREE.Mesh(wakeConeGeo, ctx.auraMat);
  wakeConeMesh.name = 'tn_nightlord_wake_cone';
  wakeGroup.add(wakeConeMesh);

  const ribbon0Geo = ctx.trackGeo(tnBuildNightlordRibbonGeo(0.2, 1, 0.56, 1.15, 1.0, 0.036));
  const ribbon0Mesh = new THREE.Mesh(ribbon0Geo, ctx.darkCoreMat);
  ribbon0Mesh.name = 'tn_nightlord_ash_ribbon_0';
  wakeGroup.add(ribbon0Mesh);

  const ribbon1Geo = ctx.trackGeo(tnBuildNightlordRibbonGeo(3.35, -1, 0.52, 1.05, 2.6, 0.032));
  const ribbon1Mesh = new THREE.Mesh(ribbon1Geo, ctx.darkCoreMat);
  ribbon1Mesh.name = 'tn_nightlord_ash_ribbon_1';
  wakeGroup.add(ribbon1Mesh);

  const ribbon2Geo = ctx.trackGeo(tnBuildNightlordRibbonGeo(1.75, 1, 0.46, 1.35, 4.1, 0.028));
  const ribbon2Mesh = new THREE.Mesh(ribbon2Geo, ctx.primaryMat);
  ribbon2Mesh.name = 'tn_nightlord_gravity_ribbon_violet';
  wakeGroup.add(ribbon2Mesh);

  const ribbon3Geo = ctx.trackGeo(tnBuildNightlordRibbonGeo(4.85, -1, 0.40, 1.25, 5.8, 0.024));
  const ribbon3Mesh = new THREE.Mesh(ribbon3Geo, ctx.secondaryMat);
  ribbon3Mesh.name = 'tn_nightlord_gravity_ribbon_gold';
  wakeGroup.add(ribbon3Mesh);

  // 3. Telegraph Layer: Obsidian chasm sigil (y >= 0.021, scale.y === 1.0 ALWAYS)
  const voidDiscGeo = ctx.trackGeo(buildMeteorDiscGeo(1.62, 24, 0.021, 0.004));
  const voidDiscMesh = new THREE.Mesh(voidDiscGeo, ctx.darkCoreMat);
  voidDiscMesh.name = 'tn_nightlord_telegraph_void_disc';
  ctx.telegraphLayer.add(voidDiscMesh);

  for (let i = 0; i < 6; i++) {
    const basaltArcGeo = ctx.trackGeo(
      buildMeteorRingGeo(1.68, 2.24, 0.026, 8, {
        yBase: 0.022,
        startAngle: i * (TAU / 6) + 0.08,
        arcAngle: TAU / 6 - 0.16,
        shade: { baseHex: 0x1c1428, rimHex: 0x7e48cc, metallicSpec: 0.42, aoStrength: 0.28 },
      }),
    );
    const basaltArcMesh = new THREE.Mesh(basaltArcGeo, ctx.shadedMat);
    basaltArcMesh.name = `tn_nightlord_telegraph_basalt_${i}`;
    ctx.telegraphLayer.add(basaltArcMesh);
  }

  const horizonGeo = ctx.trackGeo(buildMeteorRingGeo(1.56, 1.66, 0.018, 28, { yBase: 0.024 }));
  const horizonMesh = new THREE.Mesh(horizonGeo, ctx.secondaryMat);
  horizonMesh.name = 'tn_nightlord_telegraph_eclipse_horizon';
  ctx.telegraphLayer.add(horizonMesh);

  const reticleSpin = new THREE.Group();
  reticleSpin.name = 'tn_nightlord_reticle_spin';
  ctx.telegraphLayer.add(reticleSpin);
  ctx.parts.tnNightlordReticleSpin = reticleSpin;

  for (let i = 0; i < 3; i++) {
    const violetArcGeo = ctx.trackGeo(
      buildMeteorRingGeo(1.06, 1.24, 0.018, 12, {
        yBase: 0.026,
        startAngle: i * (TAU / 3) + 0.14,
        arcAngle: TAU / 3 - 0.34,
      }),
    );
    const violetArcMesh = new THREE.Mesh(violetArcGeo, ctx.primaryMat);
    violetArcMesh.name = `tn_nightlord_reticle_arc_${i}`;
    reticleSpin.add(violetArcMesh);
  }

  const fracNeedleGeo = ctx.trackGeo(buildMeteorFinGeo(0.56, 0.068, 0.012, 4, { taperStart: 0.30 }));
  for (let i = 0; i < 6; i++) {
    const needleMount = new THREE.Group();
    needleMount.name = `tn_nightlord_fracture_mount_${i}`;
    needleMount.rotation.y = i * (TAU / 6);
    const needleMesh = new THREE.Mesh(fracNeedleGeo, ctx.primaryMat);
    needleMesh.name = `tn_nightlord_fracture_needle_${i}`;
    needleMesh.position.set(0.92, 0.040, 0);
    needleMount.add(needleMesh);
    reticleSpin.add(needleMount);
  }

  // 4. Debris Layer: Dark-sun shock-corona, eclipse shock-mantle & 12 obsidian-gold shards
  const shockGroup = new THREE.Group();
  shockGroup.name = 'tn_nightlord_shock';
  ctx.debrisLayer.add(shockGroup);
  ctx.parts.tnNightlordShock = shockGroup;

  const shockVoidGeo = ctx.trackGeo(buildMeteorRingGeo(1.22, 1.84, 0.028, 20, { yBase: 0.024 }));
  const shockVoidMesh = new THREE.Mesh(shockVoidGeo, ctx.darkCoreMat);
  shockVoidMesh.name = 'tn_nightlord_shock_void';
  shockGroup.add(shockVoidMesh);

  const shockGoldGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.02, 1.22, 0.042, 24, {
      yBase: 0.030,
      scallopFreq: 12,
      scallopAmp: 0.07,
    }),
  );
  const shockGoldMesh = new THREE.Mesh(shockGoldGeo, ctx.secondaryMat);
  shockGoldMesh.name = 'tn_nightlord_shock_corona_gold';
  shockGroup.add(shockGoldMesh);

  const shockVioletGeo = ctx.trackGeo(
    buildMeteorRingGeo(1.86, 2.16, 0.038, 24, {
      yBase: 0.028,
      scallopFreq: 6,
      scallopAmp: 0.20,
      innerScallopAmp: 0.07,
    }),
  );
  const shockVioletMesh = new THREE.Mesh(shockVioletGeo, ctx.primaryMat);
  shockVioletMesh.name = 'tn_nightlord_shock_violet';
  shockGroup.add(shockVioletMesh);

  // Rising abyssal eclipse shock-mantle (auraMat open-ended expanding cone, y >= 0.048)
  const crownRings: MeteorLoftRing[] = [
    { y: 0.048, rx: 0.62 },
    { y: 0.46, rx: 0.96, twist: -0.24 },
    { y: 1.18, rx: 1.38, twist: -0.58 },
    { y: 2.08, rx: 1.72, twist: -1.02 },
  ];
  const crownGeo = ctx.trackGeo(
    buildMeteorLoftGeo(crownRings, 14, 0x160a26, 0x9044e6, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const crownMesh = new THREE.Mesh(crownGeo, ctx.auraMat);
  crownMesh.name = 'tn_nightlord_crown';
  ctx.debrisLayer.add(crownMesh);
  ctx.parts.tnNightlordCrown = crownMesh;

  // 12 tumbling faceted obsidian-gold fracture shards & ash slivers (y >= 0.10 ALWAYS)
  const shardList: THREE.Object3D[] = [];
  const obsidianShardRings: MeteorLoftRing[] = [
    { y: -0.14, rx: 0.018 },
    { y: -0.04, rx: 0.088, cragAmp: 0.18, cragSeed: 2.2 },
    { y: +0.06, rx: 0.074, cragAmp: 0.16, cragSeed: 3.5 },
    { y: +0.15, rx: 0.016 },
  ];
  const obsidianShardGeo = ctx.trackGeo(
    buildMeteorLoftGeo(obsidianShardRings, 5, 0x1a1226, 0x864cd8, {
      metallicSpec: 0.46,
      flatFacet: true,
    }),
  );
  const goldSliverRings: MeteorLoftRing[] = [
    { y: -0.14, rx: 0.012, rz: 0.016 },
    { y: 0.00, rx: 0.036, rz: 0.072 },
    { y: +0.14, rx: 0.012, rz: 0.016 },
  ];
  const goldSliverGeo = ctx.trackGeo(
    buildMeteorLoftGeo(goldSliverRings, 4, 0xe8a428, 0xffd068, { bakeColor: false }),
  );
  const ashSliverRings: MeteorLoftRing[] = [
    { y: -0.13, rx: 0.012, rz: 0.014 },
    { y: +0.01, rx: 0.044, rz: 0.068 },
    { y: +0.14, rx: 0.010, rz: 0.012 },
  ];
  const ashSliverGeo = ctx.trackGeo(
    buildMeteorLoftGeo(ashSliverRings, 4, 0x140a24, 0x7a34d8, { bakeColor: false }),
  );

  for (let i = 0; i < TN_NIGHTLORD_SHARD_PARAMS.length; i++) {
    const p = TN_NIGHTLORD_SHARD_PARAMS[i];
    let mesh: THREE.Mesh;
    const mod = i % 4;
    if (mod === 0 || mod === 2) {
      mesh = new THREE.Mesh(obsidianShardGeo, ctx.shadedMat);
      mesh.name = `tn_nightlord_shard_obsidian_${i}`;
    } else if (mod === 1) {
      mesh = new THREE.Mesh(goldSliverGeo, ctx.secondaryMat);
      mesh.name = `tn_nightlord_shard_gold_${i}`;
    } else {
      const mat = i % 8 === 3 ? ctx.primaryMat : ctx.darkCoreMat;
      mesh = new THREE.Mesh(ashSliverGeo, mat);
      mesh.name = `tn_nightlord_shard_ash_${i}`;
    }
    mesh.position.set(Math.cos(p.angle) * p.startR, p.baseY, Math.sin(p.angle) * p.startR);
    ctx.debrisLayer.add(mesh);
    shardList.push(mesh);
  }
  ctx.partLists.tnNightlordShards = shardList;
}

function animateNightlordEclipseStar(slot: MeteorBarrageSlot, ph: MeteorBarragePhaseState, t: number): void {
  tnApplyHdrPalette(slot, ph);

  // Ground telegraph chasm: NEVER scale y < 1.0
  slot.telegraphLayer.scale.set(ph.reticleScale, 1.0, ph.reticleScale);
  const reticleSpin = slot.parts.tnNightlordReticleSpin;
  if (reticleSpin) {
    reticleSpin.rotation.y = -t * (1.8 + 1.4 * ph.descent) + slot.phaseOffset;
  }

  // Split obsidian-gold Dark-Sun core rotating with ominous slow majesty
  const core = slot.parts.tnNightlordCore;
  if (core) {
    const ms = ph.meteorScale;
    core.scale.set(ms, ms, ms);
    core.rotation.y = t * (1.15 + 0.85 * ph.descentFrac) + slot.phaseOffset;
    core.rotation.z = 0.08 * Math.sin(t * 1.9 + slot.phaseOffset);
  }

  // 2 counter-orbiting gilded astrolabe ring-fragments (world-tilt bounded so minY >= 0.30m even at impact)
  const rings = slot.partLists.tnNightlordRings;
  if (rings && rings.length >= 2) {
    const ringScale = ph.meteorScale * (1.0 - 0.05 * ph.impact);
    const counterX = -slot.meteorPivot.rotation.x;
    const orbit0 = rings[0];
    orbit0.scale.set(ringScale, ringScale, ringScale);
    orbit0.rotation.set(
      counterX * 0.85 + 0.17 + 0.04 * Math.sin(t * 2.1 + slot.phaseOffset),
      0,
      0.34,
    );
    if (orbit0.children.length > 0) {
      orbit0.children[0].rotation.y = t * (2.1 + 1.2 * ph.descentFrac) + slot.phaseOffset;
    }

    const orbit1 = rings[1];
    orbit1.scale.set(ringScale, ringScale, ringScale);
    orbit1.rotation.set(
      counterX * 0.85 - 0.17 - 0.04 * Math.cos(t * 1.8 + slot.phaseOffset),
      0,
      -0.34,
    );
    if (orbit1.children.length > 0) {
      orbit1.children[0].rotation.y = -t * (1.7 + 1.1 * ph.descentFrac) + slot.phaseOffset * 1.4;
    }
  }

  // Dark-core violet-gold entry wake stretching along +Y
  const wake = slot.parts.tnNightlordWake;
  if (wake) {
    const wakeRad = lerp(0.80, 1.10, ph.descentFrac) * clamp(ph.meteorScale, 0.25, 1.08);
    wake.scale.set(wakeRad, ph.wakeStretch, wakeRad);
    wake.rotation.y = t * 2.4 + slot.phaseOffset;
  }

  // Dark-sun shock-corona eruption (scale.y === 1.0 ALWAYS)
  const shock = slot.parts.tnNightlordShock;
  if (shock) {
    shock.scale.set(ph.shockScale, 1.0, ph.shockScale);
    shock.rotation.y = -t * 1.4 + slot.phaseOffset;
  }

  // Rising abyssal eclipse shock-mantle (keep scale.y >= 0.55 so minY >= 0.026)
  const crown = slot.parts.tnNightlordCrown;
  if (crown) {
    const crownRad = clamp(0.48 + 0.94 * ph.shockScale, 0.48, 1.70);
    const crownH = clamp(0.55 + 0.90 * Math.sin(clamp(ph.debrisFrac * 1.12, 0, 1) * Math.PI), 0.55, 1.46);
    crown.scale.set(crownRad, crownH, crownRad);
    crown.rotation.y = t * 2.0 + slot.phaseOffset;
  }

  // 12 tumbling obsidian-gold fracture shards along parabolic gravity arcs (center y >= 0.28 => minY >= 0.12)
  const shards = slot.partLists.tnNightlordShards;
  if (shards) {
    const df = ph.debrisFrac;
    const shrink = clamp(1.0 - 0.58 * ph.dissipate, 0.26, 1.08);
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const p = TN_NIGHTLORD_SHARD_PARAMS[i];
      const r = lerp(p.startR, p.reachR, df);
      const arcParam = df * 1.82 - 0.70;
      const arcLift = Math.max(0, 1 - arcParam * arcParam);
      const py = p.baseY + p.peakH * arcLift * (1 - 0.24 * ph.dissipate);
      sh.position.set(Math.cos(p.angle) * r, py, Math.sin(p.angle) * r);
      sh.rotation.set(
        t * p.spinX + i * 0.65,
        p.angle + t * p.spinY,
        t * p.spinZ + 0.50 * df,
      );
      const sc = p.scaleMul * shrink;
      sh.scale.set(sc, sc, sc);
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildMeteorSlotInternal(kind: MeteorBarrageKind, slotIndex: number): MeteorBarrageSlot {
  const spec = SPEC_BY_KIND.get(kind) ?? METEOR_BARRAGE_SPECS[0];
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

  const auraMat = createMeteorAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `meteor_barrage_${kind}_${slotIndex}`;
  root.visible = false;

  const barragePivot = new THREE.Group();
  barragePivot.name = `meteor_barrage_pivot_${kind}_${slotIndex}`;
  barragePivot.rotation.order = 'YXZ';
  root.add(barragePivot);

  const telegraphLayer = new THREE.Group();
  telegraphLayer.name = `meteor_barrage_telegraph_${kind}_${slotIndex}`;
  barragePivot.add(telegraphLayer);

  const meteorPivot = new THREE.Group();
  meteorPivot.name = `meteor_barrage_body_${kind}_${slotIndex}`;
  meteorPivot.rotation.order = 'YXZ';
  barragePivot.add(meteorPivot);

  const debrisLayer = new THREE.Group();
  debrisLayer.name = `meteor_barrage_debris_${kind}_${slotIndex}`;
  barragePivot.add(debrisLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: MeteorBarrageBuildCtx = {
    kind,
    spec,
    telegraphLayer,
    meteorPivot,
    debrisLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_crucible_meteor') {
    buildSolarCrucibleMeteorSlot(ctx);
  } else if (kind === 'glacial_comet_hail') {
    buildGlacialCometHailSlot(ctx);
  } else if (kind === 'tempest_thunderbolt_lance') {
    buildTempestThunderboltLanceSlot(ctx);
  } else {
    buildNightlordEclipseStarSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    barragePivot,
    telegraphLayer,
    meteorPivot,
    debrisLayer,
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
    angle: spec.defaultAngle,
    startDist: spec.defaultStartDist,
    yaw: 0,
    stage: 'telegraph',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.43,
  };
}

function animateMeteorSlot(slot: MeteorBarrageSlot, ph: MeteorBarragePhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.90, 0, 0.92);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  // Keep barragePivot vertical scale >= 0.72 so grounded floor reticles NEVER dip below minY = 0.01m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.barragePivot.scale.set(s, Math.max(0.75, s), s);
  slot.barragePivot.rotation.set(0, slot.yaw, 0);

  // Exact diagonal plunge trajectory along descent axis:
  // Right-handed R_x(-angle) maps local -Y (0, -1, 0) -> (0, -cos(angle), +sin(angle)) straight at ground target (0, 0, 0)!
  const dist = slot.startDist * (1 - ph.descentFrac);
  const cosA = Math.cos(slot.angle);
  const sinA = Math.sin(slot.angle);
  const py = slot.spec.impactCenterY + dist * cosA;
  const pz = -dist * sinA;
  slot.meteorPivot.position.set(0, py, pz);
  slot.meteorPivot.rotation.set(-slot.angle, 0, 0);

  // Hide shattered meteor core cleanly once fully dissolved into ground debris
  slot.meteorPivot.visible = ph.u < 0.78;
  slot.debrisLayer.visible = ph.u >= 0.63;

  if (slot.kind === 'solar_crucible_meteor') {
    animateSolarCrucibleMeteor(slot, ph, t);
  } else if (slot.kind === 'glacial_comet_hail') {
    animateGlacialCometHail(slot, ph, t);
  } else if (slot.kind === 'tempest_thunderbolt_lance') {
    animateTempestThunderboltLance(slot, ph, t);
  } else {
    animateNightlordEclipseStar(slot, ph, t);
  }
}

/**
 * Builds a standalone sculpted 3D meteor barrage model posed mid-descent (`u = 0.48`)
 * for codex previews, studio inspection, or direct scene mounting.
 */
export function createMeteorBarrageModel(kind: MeteorBarrageKind): MeteorBarrageModel {
  const safeKind: MeteorBarrageKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_crucible_meteor';
  const slot = buildMeteorSlotInternal(safeKind, 0);
  slot.root.visible = true;
  slot.active = true;
  const ph = evalMeteorBarragePhase(0.48, 1.15, 0);
  animateMeteorSlot(slot, ph, 1.15);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    barragePivot: slot.barragePivot,
    telegraphLayer: slot.telegraphLayer,
    meteorPivot: slot.meteorPivot,
    debrisLayer: slot.debrisLayer,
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

function extractGroundPos(origin: MeteorBarrageVec3Like | null | undefined): [number, number, number] {
  if (!origin) return [0, 0, 0];
  if (Array.isArray(origin)) {
    return [
      safeNum(origin[0], 0),
      safeNum(origin[1], 0),
      safeNum(origin[2], 0),
    ];
  }
  const obj = origin as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [
    safeNum(obj.x, 0),
    safeNum(obj.y, 0),
    safeNum(obj.z, 0),
  ];
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Meteor & Astral Bombardment
 * Sky-Fall Combat VFX.
 */
export class MeteorBarrageVfxView {
  public readonly group: THREE.Group;
  private readonly slots: MeteorBarrageSlot[] = [];
  private readonly poolsByKind: Record<MeteorBarrageKind, MeteorBarrageSlot[]>;
  private readonly instanceCache: MeteorBarrageInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'meteor_barrage_vfx_root';

    this.poolsByKind = {
      solar_crucible_meteor: [],
      glacial_comet_hail: [],
      tempest_thunderbolt_lance: [],
      nightlord_eclipse_star: [],
    };

    for (let k = 0; k < METEOR_BARRAGE_KINDS.length; k++) {
      const kind = METEOR_BARRAGE_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < METEOR_BARRAGE_POOL_PER_KIND; i++) {
        const slot = buildMeteorSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a sky-fall meteor targeting `targetGroundPos`.
   * Sanitizes every numeric parameter so NaN/Infinity inputs never corrupt transforms.
   */
  public spawn(
    kind: MeteorBarrageKind,
    targetGroundPos: MeteorBarrageVec3Like,
    opts?: MeteorBarrageSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: MeteorBarrageKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_crucible_meteor';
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

    const [ox, oy, oz] = extractGroundPos(targetGroundPos);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const angle = clamp(safeNum(opts?.angle, chosen.spec.defaultAngle), 0.12, 0.78);
    const startDist = clamp(safeNum(opts?.startDist, chosen.spec.defaultStartDist), 4.0, 22.0);
    const yaw = safeNum(opts?.yaw, 0);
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
    chosen.angle = angle;
    chosen.startDist = startDist;
    chosen.yaw = yaw;
    chosen.root.position.set(ox, oy, oz);
    chosen.root.visible = true;

    const ph = evalMeteorBarragePhase(initProg, this.simTime, chosen.phaseOffset);
    animateMeteorSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active meteor barrages with zero per-frame heap allocations. */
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
        slot.stage = 'dissipate';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalMeteorBarragePhase(u, t, slot.phaseOffset);
      animateMeteorSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly MeteorBarrageInstance[] {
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
        angle: s.angle,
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
      s.stage = 'telegraph';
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
