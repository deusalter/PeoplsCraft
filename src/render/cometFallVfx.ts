/**
 * Sculpted 3D Elemental Comet-Fall & Cataclysmic Meteor-Impact Arts VFX (Milestone B43).
 *
 * Pairs 1:1 with the C43 Solarium Codex (`COMET_FALL_IDS` & `COMET_FALL_SPECS`):
 *   1. `solar_zenith_comet`       (element: 'solar', radiusM: 8.0, 2.10s) — Zenith Comet (Solar Drop · Sun-Core Impact · Molten Core Shock + Sear): Tiered gilded-bronze & volcanic-slag solar impact crater ring with molten amber fissures, descending monumental faceted gilded-magma sun-comet framed by counter-rotating bronze corona rings & streaming grazing-Fresnel golden plasma coma-tail ribbons (ZERO opaque cone/cylinder tail!), exploding into an expanding sunlit shock-halo & lofted ember/obsidian ejecta chunks at impact
 *   2. `glacial_glacier_meteor`   (element: 'frost', radiusM: 7.5, 2.15s) — Glacier Meteor (Frost Drop · Cryo-Crater Crash · Glacial Crater + Frost Stun): Hexagonal frost-granite shatter crater with 6 outward-angled sapphire crystal rim spikes, descending jagged crystalline glacier-boulder comet wrapped in twin orbiting cryo-frost shards & silky translucent ice-mist slipstream ribbons (alpha <= 0.48), erupting into an expanding hexagonal frost-ring shockwave & floating diamond crystal splinters
 *   3. `tempest_fulmination_star` (element: 'storm', radiusM: 8.5, 2.05s) — Storm Star (Storm Drop · Storm-Star Drop · Sky Star Arc + Poise Rend): Storm-bronze turbine blast crater with cobalt insulator fins & arc-channel perimeter ring, descending sculpted multi-pointed dragon-bronze & plasma storm-star core surrounded by 2 tilted magnetic induction rings (staggered radii — ZERO ring intersections!) & high-tessellation (>= 26 smooth Catmull-Rom curve segments — ZERO sawtooth zigzags!) braided cyan-gold lightning trail arcs feeding into radial crater ground bolts
 *   4. `nightlord_eclipse_meteor` (element: 'void',  radiusM: 9.5, 2.35s) — Eclipse Meteor (Void Drop · Dark-Sun Impact · Dark Eclipse Crater + Break): Gothic obsidian-and-gilt impact crater ringed by upturned basalt monolith fangs & dusk-violet fracture sigils, descending colossal dark-obsidian eclipsed planetoid hugged by a razor-crisp 3-layer sculpted antique-gold/obsidian corona ring & silky low-alpha (maxShellAlpha <= 0.34) velvet-violet gravity-wake ribbons + orbiting void debris shards, detonating into a dramatic violet-gold eclipse shockwave
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (100% THREE.NormalBlending on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= COMET_FALL_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.630 (<= 0.642 rotating, <= 0.65 world-space top-cap)
 *   - Smooth grazing-Fresnel organic coma-tail & wake ribbons ONLY (low center alpha ~0.07-0.11, unidirectional wake FBM flow; ZERO opaque cone/cylinder tails, ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots, ZERO sawtooth zigzags)
 *   - Exact YXZ aim Euler order (< 0.01 deg drift), strict ground clearance (minY >= 0.01 across u in [0, 1] & extreme scales/radii with groundLayer.scale.y === 1.0)
 *   - Zero-allocation 12-slot pool (3 x 4), 4-stage choreography (sky_lock -> meteor_descent -> crater_cataclysm -> afterglow), full NaN/Infinity sanitization & 0 unnamed nodes
 */

import * as THREE from 'three';

export const COMET_FALL_KINDS = [
  'solar_zenith_comet',
  'glacial_glacier_meteor',
  'tempest_fulmination_star',
  'nightlord_eclipse_meteor',
] as const;

export type CometFallKind = (typeof COMET_FALL_KINDS)[number];
export type CometFallElement = 'solar' | 'frost' | 'storm' | 'void';
export type CometFallPhase = 'sky_lock' | 'meteor_descent' | 'crater_cataclysm' | 'afterglow';

export const COMET_FALL_MAX_HDR = 1.80;
export const COMET_FALL_POOL_PER_KIND = 3;
export const COMET_FALL_POOL_SIZE = COMET_FALL_KINDS.length * COMET_FALL_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface CometFallSpec {
  readonly key: CometFallKind;
  readonly id: CometFallKind;
  readonly element: CometFallElement;
  readonly label: string;
  readonly elementLabel: string;
  readonly subtitle: string;
  readonly radiusM: number;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly patternKind: number;
  readonly maxShellAlpha: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly comaCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.66 so HalfFloat + 5-mip Bloom + ACES preserves deep chroma with 0.000% whiteout)
export const COMET_FALL_SPECS: readonly CometFallSpec[] = [
  {
    key: 'solar_zenith_comet',
    id: 'solar_zenith_comet',
    element: 'solar',
    label: 'Zenith Comet',
    elementLabel: 'Solar Drop',
    subtitle: 'Sun-Core Impact · Molten Core Shock + Sear',
    radiusM: 8.0,
    defaultDuration: 2.10,
    defaultScale: 1.0,
    patternKind: 0.0,
    maxShellAlpha: 0.46,
    primaryHdr: [1.58, 1.00, 0.16],
    secondaryHdr: [1.50, 0.46, 0.10],
    comaCoreRgb: [0.10, 0.036, 0.008],
    darkCoreRgb: [0.044, 0.020, 0.009],
  },
  {
    key: 'glacial_glacier_meteor',
    id: 'glacial_glacier_meteor',
    element: 'frost',
    label: 'Glacier Meteor',
    elementLabel: 'Frost Drop',
    subtitle: 'Cryo-Crater Crash · Glacial Crater + Frost Stun',
    radiusM: 7.5,
    defaultDuration: 2.15,
    defaultScale: 1.0,
    patternKind: 1.0,
    maxShellAlpha: 0.48, // Strictly <= 0.48 silky translucent ice-mist slipstream ribbons!
    primaryHdr: [0.22, 1.18, 1.62],
    secondaryHdr: [0.42, 1.38, 1.54],
    comaCoreRgb: [0.016, 0.054, 0.148],
    darkCoreRgb: [0.015, 0.034, 0.088],
  },
  {
    key: 'tempest_fulmination_star',
    id: 'tempest_fulmination_star',
    element: 'storm',
    label: 'Storm Star',
    elementLabel: 'Storm Drop',
    subtitle: 'Storm-Star Drop · Sky Star Arc + Poise Rend',
    radiusM: 8.5,
    defaultDuration: 2.05,
    defaultScale: 1.0,
    patternKind: 2.0,
    maxShellAlpha: 0.48,
    primaryHdr: [0.18, 1.18, 1.64],
    secondaryHdr: [1.46, 1.02, 0.18],
    comaCoreRgb: [0.018, 0.040, 0.140],
    darkCoreRgb: [0.016, 0.028, 0.078],
  },
  {
    key: 'nightlord_eclipse_meteor',
    id: 'nightlord_eclipse_meteor',
    element: 'void',
    label: 'Eclipse Meteor',
    elementLabel: 'Void Drop',
    subtitle: 'Dark-Sun Impact · Dark Eclipse Crater + Break',
    radiusM: 9.5,
    defaultDuration: 2.35,
    defaultScale: 1.0,
    patternKind: 3.0,
    maxShellAlpha: 0.34, // Strictly <= 0.34 silky velvet-violet gravity-wake ribbons!
    primaryHdr: [0.96, 0.30, 1.54],
    secondaryHdr: [1.48, 0.96, 0.20],
    comaCoreRgb: [0.024, 0.008, 0.048],
    darkCoreRgb: [0.012, 0.007, 0.024],
  },
];

const COMET_SPEC_BY_KIND = new Map<CometFallKind, CometFallSpec>(
  COMET_FALL_SPECS.map((s) => [s.key, s]),
);

export type CometFallVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type CometFallAimInput = number | CometFallVec3Like;

export interface CometFallSpawnOpts {
  readonly scale?: number;
  readonly radiusM?: number;
  readonly duration?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface CometFallModelOpts {
  readonly progress?: number;
  readonly uNorm?: number;
  readonly scale?: number;
  readonly radiusM?: number;
  readonly time?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

export interface CometFallSlotInfo {
  readonly id: number;
  readonly kind: CometFallKind;
  readonly element: CometFallElement;
  readonly phase: CometFallPhase;
  readonly stage: CometFallPhase;
  readonly progress: number;
  readonly radiusM: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface CometFallModel {
  readonly kind: CometFallKind;
  readonly spec: CometFallSpec;
  readonly root: THREE.Group;
  readonly cometPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly cometLayer: THREE.Group;
  readonly comaLayer: THREE.Group;
  readonly ejectaLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly comaMat: THREE.ShaderMaterial;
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

function easeInCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * c;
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

/** Sets an HDR color while strictly clamping every channel to <= COMET_FALL_MAX_HDR (1.80). */
function setCometHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.66,
): void {
  const cap = Math.min(safeNum(maxCap, 1.66), COMET_FALL_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface CometBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const COMET_KEY_DIR = new THREE.Vector3(0.44, 0.78, 0.44).normalize();
const COMET_FILL_DIR = new THREE.Vector3(-0.56, 0.30, -0.77).normalize();
const COMET_VIEW_DIR = new THREE.Vector3(0.30, 0.48, 0.82).normalize();
const COMET_HALF_VEC = new THREE.Vector3().addVectors(COMET_KEY_DIR, COMET_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.630 on EVERY vertex (strictly <= 0.642
 * on rotating meteors/shards and <= 0.65 world-space top-cap luminance under any rotation).
 */
function bakeCometSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: CometBakeOpts,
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

    const keyDot = Math.max(0, nx * COMET_KEY_DIR.x + ny * COMET_KEY_DIR.y + nz * COMET_KEY_DIR.z);
    const fillDot = Math.max(0, nx * COMET_FILL_DIR.x + ny * COMET_FILL_DIR.y + nz * COMET_FILL_DIR.z);
    const hemi = 0.28 + 0.28 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * COMET_VIEW_DIR.x + ny * COMET_VIEW_DIR.y + nz * COMET_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.86;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * COMET_HALF_VEC.x + ny * COMET_HALF_VEC.y + nz * COMET_HALF_VEC.z);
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

export interface CometLoftRing {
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
 * Builds a sculpted multi-ring faceted lofted mesh (monumental gilded-magma sun-comet boulders,
 * jagged glacier-boulder cores, dragon-bronze storm-star bodies, dark-obsidian eclipsed planetoids,
 * outward-angled crystal rim spikes, upturned basalt monolith fangs, ejecta chunks, diamond splinters).
 */
function buildCometLoftGeo(
  rings: readonly CometLoftRing[],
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
    bakeCometSculptedGeo(geo, {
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
 * Builds a sleek beveled crater rim ring, hexagonal shatter crater, turbine blast crater,
 * counter-rotating bronze corona ring, magnetic induction ring, or 3-layer Dark-Sun corona ring.
 */
function buildCometRingGeo(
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
    readonly shade?: CometBakeOpts;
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
    bakeCometSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered blade / storm-star point / cobalt insulator fin /
 * crater fissure wedge along +X (or symmetrically centered `-len/2..+len/2`).
 */
function buildCometFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 8,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: CometBakeOpts;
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
      wEnv = Math.max(0.015, Math.pow(Math.sin(f * Math.PI), 0.86));
    } else if (f < 0.14) {
      wEnv = lerp(0.28, 1.0, f / 0.14);
    } else if (f < taperStart) {
      wEnv = 1.0;
    } else {
      const tf = (f - taperStart) / Math.max(1e-4, 1 - taperStart);
      wEnv = Math.max(0.015, Math.pow(1 - tf, 1.32));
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
    bakeCometSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a high-tessellation C1-smooth Catmull-Rom 3D streaming coma-tail ribbon, ice-mist
 * slipstream ribbon, braided cyan-gold lightning trail arc, radial crater bolt, or gravity-wake
 * ribbon (`segments >= 26` by default — ZERO sawtooth zigzags!).
 */
function buildCometCatmullTubeGeo(
  controlPts: readonly (readonly [number, number, number])[],
  segments = 32,
  rStart = 0.030,
  rMid = 0.048,
  rEnd = 0.010,
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly tension?: number;
    readonly shade?: CometBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(8, Math.floor(segments));
  const rSegs = Math.max(3, Math.floor(radialSegs));
  const aspect = opts?.aspect ?? 1.0;

  const vecs: THREE.Vector3[] = [];
  for (let i = 0; i < controlPts.length; i++) {
    const p = controlPts[i];
    vecs.push(new THREE.Vector3(p[0], p[1], p[2]));
  }
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', opts?.tension ?? 0.5);
  const sampled = curve.getPoints(segs);
  const n = sampled.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tang = new THREE.Vector3();
  const normalV = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 1, 0);
  const refAlt = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < n; i++) {
    const p = sampled[i];
    const pPrev = sampled[Math.max(0, i - 1)];
    const pNext = sampled[Math.min(n - 1, i + 1)];
    tang.subVectors(pNext, pPrev);
    if (tang.lengthSq() < 1e-8) {
      tang.set(0, 1, 0);
    } else {
      tang.normalize();
    }

    const ref = Math.abs(tang.y) > 0.92 ? refAlt : refUp;
    normalV.crossVectors(ref, tang).normalize();
    binorm.crossVectors(tang, normalV).normalize();

    const f = n > 1 ? i / (n - 1) : 0;
    const baseR = f < 0.45
      ? lerp(rStart, rMid, smoothstep(0, 0.45, f))
      : lerp(rMid, rEnd, smoothstep(0.45, 1, f));
    const r = Math.max(0.002, baseR);

    for (let s = 0; s <= rSegs; s++) {
      const u = s / rSegs;
      const a = u * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      positions.push(
        p.x + normalV.x * ca + binorm.x * sa,
        p.y + normalV.y * ca + binorm.y * sa,
        p.z + normalV.z * ca + binorm.z * sa,
      );
      uvs.push(u, f);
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
    positions.push(sampled[0].x, sampled[0].y, sampled[0].z);
    uvs.push(0.5, 0);
    for (let s = 0; s < rSegs; s++) {
      indices.push(startC, s + 1, s);
    }
    const endC = positions.length / 3;
    const lastP = sampled[n - 1];
    positions.push(lastP.x, lastP.y, lastP.z);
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
    bakeCometSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Smooth Grazing Fresnel-Rim & Unidirectional FBM Coma-Tail Ribbon Shader
// ============================================================================

const COMET_COMA_VERT = /* glsl */ `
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
 * Smooth grazing Fresnel-rim & unidirectional FBM coma-tail / slipstream / gravity-wake shader.
 * - Low face-on center alpha (~0.075..0.115) so the sculpted comet boulder, corona rings,
 *   and braided lightning trails stay razor crisp (ZERO opaque cone/cylinder tail!).
 * - Unidirectional trailing FBM flow along vUv.y (ZERO fishnets, ZERO crossing-sine polka-dots!).
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.68)) <= 1.80 HDR,
 *   and strictly enforces per-archetype uMaxAlpha (<= 0.46 Solar, <= 0.48 Frost/Storm, <= 0.34 Void!).
 */
const COMET_COMA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSurge;
  uniform float uMaxAlpha;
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

    float uAng = vUv.x * 6.2831853 + uTime * (uPatternKind < 1.5 ? 0.95 : 1.35);
    vec2 seamUv = vec2(cos(uAng), sin(uAng));
    float v = clamp(vUv.y, 0.0, 1.0);
    float speed = uPatternKind < 1.5 ? 2.4 : 3.1;
    float flowV = v * 3.8 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.65 + seamUv.y * 0.72, flowV));
    float nB = fbm3(vec2(seamUv.y * 1.92 - seamUv.x * 0.70, flowV * 1.35 + nA * 0.76));
    float stream = smoothstep(0.35, 0.86, nB);

    // Taper smoothly at nose (v=0) and feathered upper wake tip (v=1)
    float endFade = smoothstep(0.0, 0.10, v) * (1.0 - smoothstep(0.76, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.58 + v * 0.36, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.04 + stream * 0.36 * (0.26 + 0.74 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.68));

    float centerAlpha = 0.072 + 0.042 * stream;
    float edgeAlpha = 0.64 + 0.14 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, uMaxAlpha);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createCometComaMaterial(spec: CometFallSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: COMET_COMA_VERT,
    fragmentShader: COMET_COMA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.90 },
      uSurge: { value: 0.5 },
      uMaxAlpha: { value: spec.maxShellAlpha },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.comaCoreRgb[0], spec.comaCoreRgb[1], spec.comaCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Comet-Fall Choreography & 12-Slot Pool Contract
// ============================================================================

export interface CometFallPhaseState {
  readonly u: number;
  readonly phase: CometFallPhase;
  readonly skyLock: number;         // 0..1 sky target lock-on & crater ring snap (0.00..0.18)
  readonly meteorDescent: number;   // 0..1 accelerating diagonal comet plunge (0.18..0.48)
  readonly craterCataclysm: number; // 0..1 explosive impact detonation & ejecta loft (0.48..0.76)
  readonly afterglow: number;       // 0..1 cooling fissures & graceful fadeout (0.76..1.00)
  readonly groundScale: number;     // Ground crater XZ scale (groundLayer.scale.y === 1.0 ALWAYS!)
  readonly cometAltitude: number;   // World-local comet center Y (5.6 -> 2.65 @ u=0.34 -> 0.88 impact)
  readonly cometDriftX: number;     // Diagonal approach offset X (-1.65 -> -0.76 @ u=0.34 -> 0 impact)
  readonly cometDriftZ: number;     // Diagonal approach offset Z (-1.22 -> -0.56 @ u=0.34 -> 0 impact)
  readonly cometScale: number;      // Sculpted comet boulder/planetoid scale (shrinks smoothly post-impact)
  readonly comaStrength: number;    // 0..1 trailing coma-tail ribbon visibility (peaks during descent!)
  readonly shockRadius: number;     // 0..1.30 expanding impact shock-halo / frost-ring / eclipse wave
  readonly ejectaArc: number;       // 0..1 parabolic ejecta/splinter loft envelope (peaks at u=0.58!)
  readonly impactBurst: number;     // 0..1 crisp bell-curve surge peaking at crater_cataclysm (u~0.58)
  readonly surge: number;           // 0..1 energetic HDR glow boost
  readonly visibility: number;      // Overall opacity envelope
}

const COMET_PHASE_SCRATCH: {
  u: number;
  phase: CometFallPhase;
  skyLock: number;
  meteorDescent: number;
  craterCataclysm: number;
  afterglow: number;
  groundScale: number;
  cometAltitude: number;
  cometDriftX: number;
  cometDriftZ: number;
  cometScale: number;
  comaStrength: number;
  shockRadius: number;
  ejectaArc: number;
  impactBurst: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  phase: 'sky_lock',
  skyLock: 0,
  meteorDescent: 0,
  craterCataclysm: 0,
  afterglow: 0,
  groundScale: 0.3,
  cometAltitude: 5.5,
  cometDriftX: -1.6,
  cometDriftZ: -1.18,
  cometScale: 0.4,
  comaStrength: 0.4,
  shockRadius: 0,
  ejectaArc: 0,
  impactBurst: 0,
  surge: 0.5,
  visibility: 1,
};

function evalCometFallPhase(uRaw: number, t: number, phaseOffset: number): CometFallPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(t * 6.0 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    const snap = easeOutBack(a, 1.48);
    COMET_PHASE_SCRATCH.u = u;
    COMET_PHASE_SCRATCH.phase = 'sky_lock';
    COMET_PHASE_SCRATCH.skyLock = a;
    COMET_PHASE_SCRATCH.meteorDescent = 0;
    COMET_PHASE_SCRATCH.craterCataclysm = 0;
    COMET_PHASE_SCRATCH.afterglow = 0;
    COMET_PHASE_SCRATCH.groundScale = clamp(lerp(0.28, 0.94, snap), 0.26, 1.04);
    COMET_PHASE_SCRATCH.cometAltitude = lerp(5.45, 4.65, smoothstep(0, 1, a));
    COMET_PHASE_SCRATCH.cometDriftX = lerp(-1.58, -1.32, smoothstep(0, 1, a));
    COMET_PHASE_SCRATCH.cometDriftZ = lerp(-1.16, -0.98, smoothstep(0, 1, a));
    COMET_PHASE_SCRATCH.cometScale = lerp(0.32, 0.96, easeOutCubic(a));
    COMET_PHASE_SCRATCH.comaStrength = lerp(0.18, 0.82, easeOutCubic(a));
    COMET_PHASE_SCRATCH.shockRadius = 0;
    COMET_PHASE_SCRATCH.ejectaArc = 0;
    COMET_PHASE_SCRATCH.impactBurst = 0;
    COMET_PHASE_SCRATCH.surge = 0.44 + 0.34 * a;
    COMET_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.22, a);
  } else if (u < 0.48) {
    const d = (u - 0.18) / 0.30;
    // Accelerating gravitational dive: at u = 0.34 (d = 0.533), dive ~ 0.44 -> cometAltitude ~ 2.75m!
    const dive = lerp(d, easeInCubic(d), 0.35);
    COMET_PHASE_SCRATCH.u = u;
    COMET_PHASE_SCRATCH.phase = 'meteor_descent';
    COMET_PHASE_SCRATCH.skyLock = 1;
    COMET_PHASE_SCRATCH.meteorDescent = d;
    COMET_PHASE_SCRATCH.craterCataclysm = 0;
    COMET_PHASE_SCRATCH.afterglow = 0;
    COMET_PHASE_SCRATCH.groundScale = lerp(0.94, 1.0, d) + 0.02 * Math.sin(t * 5.0 + phaseOffset);
    COMET_PHASE_SCRATCH.cometAltitude = lerp(4.65, 0.96, dive);
    COMET_PHASE_SCRATCH.cometDriftX = lerp(-1.32, 0.0, dive);
    COMET_PHASE_SCRATCH.cometDriftZ = lerp(-0.98, 0.0, dive);
    COMET_PHASE_SCRATCH.cometScale = lerp(0.96, 1.08, d) + 0.03 * pulse;
    COMET_PHASE_SCRATCH.comaStrength = lerp(0.82, 1.0, Math.sin(d * Math.PI * 0.72 + 0.2));
    COMET_PHASE_SCRATCH.shockRadius = smoothstep(0.84, 1.0, d) * 0.26;
    COMET_PHASE_SCRATCH.ejectaArc = smoothstep(0.88, 1.0, d) * 0.18;
    COMET_PHASE_SCRATCH.impactBurst = smoothstep(0.82, 1.0, d) * 0.35;
    COMET_PHASE_SCRATCH.surge = 0.72 + 0.24 * d;
    COMET_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.76) {
    const c = (u - 0.48) / 0.28;
    // At u = 0.58 (c = 0.357): peak cataclysm! shockRadius ~ 0.98, ejectaArc ~ 0.94, impactBurst ~ 0.97!
    const snap = easeOutBack(clamp(c * 1.45, 0, 1), 1.95);
    const bell = Math.sin(clamp(c * 1.12, 0, 1) * Math.PI);
    const ejectaCurve = Math.sin(clamp(c * 0.95 + 0.10, 0, 1) * Math.PI);
    COMET_PHASE_SCRATCH.u = u;
    COMET_PHASE_SCRATCH.phase = 'crater_cataclysm';
    COMET_PHASE_SCRATCH.skyLock = 1;
    COMET_PHASE_SCRATCH.meteorDescent = 1;
    COMET_PHASE_SCRATCH.craterCataclysm = c;
    COMET_PHASE_SCRATCH.afterglow = 0;
    COMET_PHASE_SCRATCH.groundScale = clamp(1.0 + 0.13 * snap * (1 - 0.25 * c), 0.98, 1.15);
    // Impacted core embeds cleanly above crater hearth (y >= 0.88m) & swells briefly before shattering
    COMET_PHASE_SCRATCH.cometAltitude = lerp(0.96, 0.88, smoothstep(0, 0.35, c)) + 0.12 * bell;
    COMET_PHASE_SCRATCH.cometDriftX = 0;
    COMET_PHASE_SCRATCH.cometDriftZ = 0;
    COMET_PHASE_SCRATCH.cometScale = clamp(lerp(1.16, 0.58, smoothstep(0.22, 0.96, c)), 0.52, 1.20);
    COMET_PHASE_SCRATCH.comaStrength = clamp(lerp(0.88, 0.18, smoothstep(0.05, 0.75, c)), 0.12, 0.92);
    COMET_PHASE_SCRATCH.shockRadius = clamp(lerp(0.28, 1.24, easeOutCubic(clamp(c * 1.35, 0, 1))), 0.24, 1.28);
    COMET_PHASE_SCRATCH.ejectaArc = clamp(ejectaCurve, 0.12, 1.0);
    COMET_PHASE_SCRATCH.impactBurst = clamp(bell, 0.08, 1.0);
    COMET_PHASE_SCRATCH.surge = 0.84 + 0.16 * bell;
    COMET_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const af = (u - 0.76) / 0.24;
    const ease = smoothstep(0, 1, af);
    const vis = 1 - easeOutCubic(af);
    COMET_PHASE_SCRATCH.u = u;
    COMET_PHASE_SCRATCH.phase = 'afterglow';
    COMET_PHASE_SCRATCH.skyLock = 1;
    COMET_PHASE_SCRATCH.meteorDescent = 1;
    COMET_PHASE_SCRATCH.craterCataclysm = 1;
    COMET_PHASE_SCRATCH.afterglow = af;
    COMET_PHASE_SCRATCH.groundScale = lerp(1.09, 1.15, easeOutCubic(af));
    COMET_PHASE_SCRATCH.cometAltitude = lerp(0.88, 0.72, ease);
    COMET_PHASE_SCRATCH.cometDriftX = 0;
    COMET_PHASE_SCRATCH.cometDriftZ = 0;
    COMET_PHASE_SCRATCH.cometScale = lerp(0.56, 0.24, ease);
    COMET_PHASE_SCRATCH.comaStrength = lerp(0.16, 0.0, ease);
    COMET_PHASE_SCRATCH.shockRadius = lerp(1.24, 1.38, easeOutCubic(af));
    COMET_PHASE_SCRATCH.ejectaArc = lerp(0.32, 0.04, ease);
    COMET_PHASE_SCRATCH.impactBurst = 0;
    COMET_PHASE_SCRATCH.surge = lerp(0.68, 0.08, ease);
    COMET_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return COMET_PHASE_SCRATCH;
}

interface CometFallBuildCtx {
  readonly kind: CometFallKind;
  readonly spec: CometFallSpec;
  readonly groundLayer: THREE.Group;
  readonly cometLayer: THREE.Group;
  readonly comaLayer: THREE.Group;
  readonly ejectaLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly comaMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface CometFallSlot {
  readonly kind: CometFallKind;
  readonly spec: CometFallSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly cometPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly cometLayer: THREE.Group;
  readonly comaLayer: THREE.Group;
  readonly ejectaLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly comaMat: THREE.ShaderMaterial;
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
  phase: CometFallPhase;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// <<<SOLAR_GLACIAL_COMET_SPLICE_START>>>
// ============================================================================
// Solar Zenith Comet & Glacial Glacier Meteor Builders + Zero-Alloc Animators
// ============================================================================

const SG_WAKE_PITCH = 0.4375; // Aligns local +Y with diagonal ascent (-0.34, +0.90, -0.25) under YXZ order
const SG_WAKE_YAW = -2.2044;

const SG_SOLAR_RAMPART_COUNT = 8;
const SG_SOLAR_FISSURE_COUNT = 6;
const SG_SOLAR_EJECTA_COUNT = 12;

const SG_SOLAR_EJECTA_ANGLES: readonly number[] = [
  0.14, 0.68, 1.24, 1.72, 2.28, 2.86,
  3.34, 3.92, 4.46, 5.02, 5.56, 6.08,
];
const SG_SOLAR_EJECTA_RAD_START: readonly number[] = [
  0.84, 0.92, 0.78, 0.88, 0.96, 0.82,
  0.90, 0.80, 0.94, 0.86, 0.79, 0.91,
];
const SG_SOLAR_EJECTA_RAD_END: readonly number[] = [
  2.72, 2.48, 2.88, 2.58, 2.82, 2.42,
  2.78, 2.52, 2.86, 2.62, 2.46, 2.80,
];
const SG_SOLAR_EJECTA_HEIGHT: readonly number[] = [
  2.35, 1.98, 2.52, 2.12, 2.44, 1.92,
  2.38, 2.08, 2.48, 2.18, 1.96, 2.40,
];
const SG_SOLAR_EJECTA_SPIN: readonly number[] = [
  3.2, -4.1, 4.8, -3.5, 3.9, -4.4,
  4.2, -3.7, 5.0, -3.3, 4.5, -3.8,
];

const SG_GLACIAL_SPIKE_COUNT = 6;
const SG_GLACIAL_SPLINTER_COUNT = 12;

const SG_GLACIAL_SPLINTER_ANGLES: readonly number[] = [
  0.00, 0.52, 1.05, 1.57, 2.09, 2.62,
  3.14, 3.67, 4.19, 4.71, 5.24, 5.76,
];
const SG_GLACIAL_SPLINTER_RAD_START: readonly number[] = [
  0.82, 0.94, 0.80, 0.92, 0.84, 0.96,
  0.81, 0.93, 0.83, 0.95, 0.80, 0.92,
];
const SG_GLACIAL_SPLINTER_RAD_END: readonly number[] = [
  2.66, 2.38, 2.74, 2.44, 2.68, 2.36,
  2.72, 2.42, 2.66, 2.40, 2.74, 2.46,
];
const SG_GLACIAL_SPLINTER_HEIGHT: readonly number[] = [
  2.28, 1.88, 2.42, 1.96, 2.34, 1.84,
  2.38, 1.92, 2.30, 1.98, 2.44, 1.90,
];
const SG_GLACIAL_SPLINTER_SPIN: readonly number[] = [
  2.8, -3.6, 3.2, -2.9, 3.5, -3.1,
  2.7, -3.4, 3.3, -2.8, 3.6, -3.0,
];

function sgMakeMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  parent: THREE.Object3D,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

function sgMakeWakeCurvePts(
  startAngle: number,
  twistSpan: number,
  rBase: number,
  rPeak: number,
  rTip: number,
  yStart: number,
  lengthY: number,
  flareAmp: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const ang = startAngle + twistSpan * Math.pow(f, 0.88);
    const radial = f < 0.28
      ? lerp(rBase, rPeak, smoothstep(0, 0.28, f))
      : lerp(rPeak, rTip, smoothstep(0.28, 1, f));
    const sway = flareAmp * Math.sin(f * Math.PI * 1.45);
    const r = Math.max(0.06, radial + sway);
    pts.push([Math.cos(ang) * r, yStart + f * lengthY, Math.sin(ang) * r]);
  }
  return pts;
}

// ============================================================================
// Archetype 1: solar_zenith_comet (Zenith Comet — Solar Drop · Sun-Core Impact)
// ============================================================================

function buildSolarZenithCometSlot(ctx: CometFallBuildCtx): void {
  const {
    groundLayer,
    cometLayer,
    comaLayer,
    ejectaLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    comaMat,
    parts,
    partLists,
    trackGeo,
  } = ctx;

  // --------------------------------------------------------------------------
  // A. Ground Layer: Tiered gilded-bronze & volcanic-slag solar impact crater
  // --------------------------------------------------------------------------
  const outerCraterGeo = trackGeo(
    buildCometRingGeo(2.34, 2.84, 0.16, 40, {
      yBase: 0.022,
      crestLift: 0.08,
      scallopFreq: 8,
      scallopAmp: 0.095,
      innerScallopAmp: 0.045,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x3b2615,
        rimHex: 0xc28634,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  parts.sgSolarOuterCrater = sgMakeMesh(
    'sg_solar_outer_crater_rim',
    outerCraterGeo,
    shadedMat,
    groundLayer,
  );

  const innerBowlGeo = trackGeo(
    buildCometRingGeo(1.48, 1.84, 0.09, 36, {
      yBase: 0.028,
      crestLift: 0.042,
      scallopFreq: 8,
      scallopAmp: 0.036,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x2c1b10,
        rimHex: 0xa46d28,
        aoStrength: 0.32,
        metallicSpec: 0.48,
      },
    }),
  );
  parts.sgSolarInnerBowl = sgMakeMesh(
    'sg_solar_inner_crater_bowl',
    innerBowlGeo,
    shadedMat,
    groundLayer,
  );

  const moltenChannelGeo = trackGeo(
    buildCometRingGeo(1.90, 2.28, 0.026, 36, {
      yBase: 0.036,
      crestLift: 0.008,
      scallopFreq: 8,
      scallopAmp: 0.032,
      bevelRatio: 0.24,
    }),
  );
  parts.sgSolarMoltenChannel = sgMakeMesh(
    'sg_solar_molten_fissure_ring',
    moltenChannelGeo,
    primaryMat,
    groundLayer,
  );

  const targetRingGeo = trackGeo(
    buildCometRingGeo(0.72, 1.38, 0.024, 32, {
      yBase: 0.044,
      crestLift: 0.006,
      scallopFreq: 6,
      scallopAmp: 0.024,
      bevelRatio: 0.24,
    }),
  );
  parts.sgSolarTargetRing = sgMakeMesh(
    'sg_solar_sun_core_target_ring',
    targetRingGeo,
    secondaryMat,
    groundLayer,
  );

  const hearthPlateGeo = trackGeo(
    buildCometRingGeo(0.18, 0.64, 0.040, 24, {
      yBase: 0.050,
      crestLift: 0.015,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x331e11,
        rimHex: 0xb8782c,
        aoStrength: 0.28,
        metallicSpec: 0.50,
      },
    }),
  );
  parts.sgSolarHearthPlate = sgMakeMesh(
    'sg_solar_volcanic_hearth_plate',
    hearthPlateGeo,
    shadedMat,
    groundLayer,
  );

  // 8 outward-canting jagged volcanic-slag & bronze rim ramparts (local y starts at 0, placed at y = 0.04)
  const rampartTallRings: CometLoftRing[] = [
    { y: 0.00, rx: 0.25, rz: 0.22, xOffset: 0.00, ridgeAmp: 0.14, ridgeFreq: 5 },
    { y: 0.12, rx: 0.28, rz: 0.23, xOffset: 0.06, twist: 0.16, ridgeAmp: 0.16, ridgeFreq: 5 },
    { y: 0.26, rx: 0.22, rz: 0.18, xOffset: 0.14, twist: 0.30, ridgeAmp: 0.16, ridgeFreq: 5 },
    { y: 0.40, rx: 0.14, rz: 0.11, xOffset: 0.22, twist: 0.42, ridgeAmp: 0.14, ridgeFreq: 3 },
    { y: 0.50, rx: 0.03, rz: 0.026, xOffset: 0.28, twist: 0.52 },
  ];
  const rampartStoutRings: CometLoftRing[] = [
    { y: 0.00, rx: 0.24, rz: 0.21, xOffset: 0.00, ridgeAmp: 0.12, ridgeFreq: 5 },
    { y: 0.11, rx: 0.26, rz: 0.22, xOffset: 0.05, twist: -0.15, ridgeAmp: 0.15, ridgeFreq: 5 },
    { y: 0.23, rx: 0.20, rz: 0.17, xOffset: 0.12, twist: -0.28, ridgeAmp: 0.15, ridgeFreq: 5 },
    { y: 0.34, rx: 0.12, rz: 0.10, xOffset: 0.19, twist: -0.38, ridgeAmp: 0.12, ridgeFreq: 3 },
    { y: 0.42, rx: 0.032, rz: 0.028, xOffset: 0.24, twist: -0.46 },
  ];
  const rampartTallGeo = trackGeo(
    buildCometLoftGeo(rampartTallRings, 5, 0x382314, 0xb87e32, {
      flatFacet: true,
      aoStrength: 0.30,
      metallicSpec: 0.54,
    }),
  );
  const rampartStoutGeo = trackGeo(
    buildCometLoftGeo(rampartStoutRings, 5, 0x382314, 0xb87e32, {
      flatFacet: true,
      aoStrength: 0.30,
      metallicSpec: 0.54,
    }),
  );

  const ramparts: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_RAMPART_COUNT; i++) {
    const a = (i / SG_SOLAR_RAMPART_COUNT) * TAU + 0.18;
    const geo = i % 2 === 0 ? rampartTallGeo : rampartStoutGeo;
    const mesh = sgMakeMesh(`sg_solar_rim_rampart_${i}`, geo, shadedMat, groundLayer);
    mesh.position.set(Math.cos(a) * 2.62, 0.04, Math.sin(a) * 2.62);
    mesh.rotation.y = -a;
    ramparts.push(mesh);
  }
  partLists.sgSolarRamparts = ramparts;

  // 6 radial molten amber ground fissures (r = 0.65 -> 2.32, y = 0.068)
  const fissureGeo = trackGeo(
    buildCometFinGeo(1.67, 0.012, 0.076, 8, {
      archY: 0.016,
      sweepZ: 0.055,
      taperStart: 0.28,
    }),
  );
  const fissures: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_FISSURE_COUNT; i++) {
    const a = (i / SG_SOLAR_FISSURE_COUNT) * TAU + 0.26;
    const mesh = sgMakeMesh(`sg_solar_ground_fissure_${i}`, fissureGeo, secondaryMat, groundLayer);
    mesh.position.set(Math.cos(a) * 0.65, 0.068, Math.sin(a) * 0.65);
    mesh.rotation.y = -a;
    fissures.push(mesh);
  }
  partLists.sgSolarFissures = fissures;

  // --------------------------------------------------------------------------
  // B. Comet Layer: Faceted gilded-magma sun-comet + counter-rotating bronze corona rings
  // --------------------------------------------------------------------------
  const boulderPivot = new THREE.Group();
  boulderPivot.name = 'sg_solar_boulder_pivot';
  cometLayer.add(boulderPivot);
  parts.sgSolarBoulderPivot = boulderPivot;

  // Keep boulder max radius <= 0.60m so concentric gap to inner corona ring (0.74) is strictly >= 0.13m!
  const boulderRings: CometLoftRing[] = [
    { y: -0.52, rx: 0.13, rz: 0.12, ridgeAmp: 0.10, ridgeFreq: 3 },
    { y: -0.36, rx: 0.38, rz: 0.35, xOffset: 0.02, twist: 0.22, ridgeAmp: 0.13, ridgeFreq: 4 },
    { y: -0.14, rx: 0.51, rz: 0.48, zOffset: -0.02, twist: 0.46, ridgeAmp: 0.12, ridgeFreq: 7 },
    { y: 0.06, rx: 0.52, rz: 0.50, xOffset: -0.02, twist: 0.72, ridgeAmp: 0.12, ridgeFreq: 5 },
    { y: 0.26, rx: 0.44, rz: 0.41, zOffset: 0.02, twist: 0.96, ridgeAmp: 0.13, ridgeFreq: 4 },
    { y: 0.44, rx: 0.27, rz: 0.25, xOffset: 0.015, twist: 1.18, ridgeAmp: 0.11, ridgeFreq: 3 },
    { y: 0.56, rx: 0.09, rz: 0.08, twist: 1.35 },
  ];
  const boulderGeo = trackGeo(
    buildCometLoftGeo(boulderRings, 7, 0x452814, 0xd09236, {
      flatFacet: true,
      aoStrength: 0.28,
      metallicSpec: 0.56,
    }),
  );
  parts.sgSolarBoulder = sgMakeMesh('sg_solar_comet_boulder', boulderGeo, shadedMat, boulderPivot);

  const darkCoreRings: CometLoftRing[] = [
    { y: -0.40, rx: 0.14, rz: 0.13 },
    { y: -0.18, rx: 0.40, rz: 0.38, twist: 0.30, ridgeAmp: 0.08, ridgeFreq: 7 },
    { y: 0.04, rx: 0.44, rz: 0.42, twist: 0.62, ridgeAmp: 0.08, ridgeFreq: 5 },
    { y: 0.26, rx: 0.34, rz: 0.32, twist: 0.90 },
    { y: 0.42, rx: 0.12, rz: 0.11 },
  ];
  const darkCoreGeo = trackGeo(
    buildCometLoftGeo(darkCoreRings, 7, 0x1a0c05, 0x42200c, {
      flatFacet: true,
      bakeColor: false,
    }),
  );
  parts.sgSolarDarkCore = sgMakeMesh('sg_solar_comet_obsidian_core', darkCoreGeo, darkCoreMat, boulderPivot);

  // 3 thin crossed sculpted equatorial/meridian glowing magma ridge ribs (r <= 0.61m)
  const magmaRibGeo = trackGeo(
    buildCometRingGeo(0.548, 0.606, 0.032, 28, {
      xyPlane: true,
      scallopFreq: 5,
      scallopAmp: 0.010,
      bevelRatio: 0.26,
    }),
  );
  const rib0 = sgMakeMesh('sg_solar_magma_rib_0', magmaRibGeo, primaryMat, boulderPivot);
  rib0.rotation.set(Math.PI * 0.5 + 0.14, 0.0, 0.12);
  const rib1 = sgMakeMesh('sg_solar_magma_rib_1', magmaRibGeo, primaryMat, boulderPivot);
  rib1.rotation.set(0.38, 0.54, 0.44);
  const rib2 = sgMakeMesh('sg_solar_magma_rib_2', magmaRibGeo, primaryMat, boulderPivot);
  rib2.rotation.set(-0.36, -0.58, 0.94);
  partLists.sgSolarMagmaRibs = [rib0, rib1, rib2];

  // Inner gilded-bronze corona ring (r: 0.74..0.88 + gold rim 0.89..0.94, tilted +22 deg from horizontal)
  const innerCoronaPivot = new THREE.Group();
  innerCoronaPivot.name = 'sg_solar_inner_corona_pivot';
  innerCoronaPivot.rotation.set(Math.PI * 0.5 + 0.384, 0.24, 0.0);
  cometLayer.add(innerCoronaPivot);
  parts.sgSolarInnerCoronaPivot = innerCoronaPivot;

  const innerCoronaSpin = new THREE.Group();
  innerCoronaSpin.name = 'sg_solar_inner_corona_spin';
  innerCoronaPivot.add(innerCoronaSpin);
  parts.sgSolarInnerCoronaSpin = innerCoronaSpin;

  const innerCoronaBandGeo = trackGeo(
    buildCometRingGeo(0.74, 0.88, 0.056, 36, {
      xyPlane: true,
      scallopFreq: 6,
      scallopAmp: 0.012,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x422a14,
        rimHex: 0xd4963a,
        aoStrength: 0.26,
        metallicSpec: 0.62,
      },
    }),
  );
  sgMakeMesh('sg_solar_inner_corona_band', innerCoronaBandGeo, shadedMat, innerCoronaSpin);

  const innerCoronaRimGeo = trackGeo(
    buildCometRingGeo(0.89, 0.94, 0.026, 36, {
      xyPlane: true,
      scallopFreq: 6,
      scallopAmp: 0.008,
      bevelRatio: 0.24,
    }),
  );
  sgMakeMesh('sg_solar_inner_corona_gold_rim', innerCoronaRimGeo, primaryMat, innerCoronaSpin);

  // Outer counter-rotating bronze corona ring (r: 1.04..1.18 + amber rim 1.19..1.25, tilted -26 deg)
  const outerCoronaPivot = new THREE.Group();
  outerCoronaPivot.name = 'sg_solar_outer_corona_pivot';
  outerCoronaPivot.rotation.set(Math.PI * 0.5 - 0.454, -0.34, 0.0);
  cometLayer.add(outerCoronaPivot);
  parts.sgSolarOuterCoronaPivot = outerCoronaPivot;

  const outerCoronaSpin = new THREE.Group();
  outerCoronaSpin.name = 'sg_solar_outer_corona_spin';
  outerCoronaPivot.add(outerCoronaSpin);
  parts.sgSolarOuterCoronaSpin = outerCoronaSpin;

  const outerCoronaBandGeo = trackGeo(
    buildCometRingGeo(1.04, 1.18, 0.062, 42, {
      xyPlane: true,
      scallopFreq: 8,
      scallopAmp: 0.016,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x3b2412,
        rimHex: 0xc88a32,
        aoStrength: 0.26,
        metallicSpec: 0.60,
      },
    }),
  );
  sgMakeMesh('sg_solar_outer_corona_band', outerCoronaBandGeo, shadedMat, outerCoronaSpin);

  const outerCoronaRimGeo = trackGeo(
    buildCometRingGeo(1.19, 1.25, 0.028, 42, {
      xyPlane: true,
      scallopFreq: 8,
      scallopAmp: 0.010,
      bevelRatio: 0.24,
    }),
  );
  sgMakeMesh('sg_solar_outer_corona_amber_rim', outerCoronaRimGeo, secondaryMat, outerCoronaSpin);

  // --------------------------------------------------------------------------
  // C. Coma Layer: 4 grazing-Fresnel golden plasma coma ribbons + 4 core plasma filaments
  // --------------------------------------------------------------------------
  comaLayer.rotation.order = 'YXZ';
  comaLayer.rotation.set(SG_WAKE_PITCH, SG_WAKE_YAW, 0);

  const comaSpin = new THREE.Group();
  comaSpin.name = 'sg_solar_coma_spin';
  comaLayer.add(comaSpin);
  parts.sgSolarComaSpin = comaSpin;

  const comaRibbons: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * TAU;
    const pts = sgMakeWakeCurvePts(a0, 0.56, 0.66, 0.78, 0.16, 0.24, 3.40, 0.09);
    const geo = trackGeo(
      buildCometCatmullTubeGeo(pts, 34, 0.044, 0.072, 0.012, 5, {
        aspect: 3.4,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const mesh = sgMakeMesh(`sg_solar_coma_ribbon_${i}`, geo, comaMat, comaSpin);
    comaRibbons.push(mesh);
  }
  partLists.sgSolarComaRibbons = comaRibbons;

  const comaFilaments: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * TAU + Math.PI * 0.25;
    const pts = sgMakeWakeCurvePts(a0, -0.64, 0.46, 0.60, 0.10, 0.22, 3.25, 0.075);
    const geo = trackGeo(
      buildCometCatmullTubeGeo(pts, 32, 0.022, 0.034, 0.008, 4, {
        aspect: 2.2,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const mat = i % 2 === 0 ? primaryMat : secondaryMat;
    const mesh = sgMakeMesh(`sg_solar_coma_filament_${i}`, geo, mat, comaSpin);
    comaFilaments.push(mesh);
  }
  partLists.sgSolarComaFilaments = comaFilaments;

  // --------------------------------------------------------------------------
  // D. Ejecta Layer: Double sunlit shock-halo + 12 lofted ember & obsidian ejecta chunks
  // --------------------------------------------------------------------------
  const shockPrimaryGeo = trackGeo(
    buildCometRingGeo(1.95, 2.38, 0.036, 40, {
      yBase: 0.09,
      crestLift: 0.018,
      scallopFreq: 8,
      scallopAmp: 0.05,
      bevelRatio: 0.24,
    }),
  );
  parts.sgSolarShockPrimary = sgMakeMesh(
    'sg_solar_shock_primary_ring',
    shockPrimaryGeo,
    primaryMat,
    ejectaLayer,
  );

  const shockCrownGeo = trackGeo(
    buildCometRingGeo(1.65, 1.98, 0.032, 36, {
      yBase: 0.16,
      crestLift: 0.022,
      scallopFreq: 8,
      scallopAmp: 0.04,
      bevelRatio: 0.24,
    }),
  );
  parts.sgSolarShockCrown = sgMakeMesh(
    'sg_solar_shock_crown_ring',
    shockCrownGeo,
    secondaryMat,
    ejectaLayer,
  );

  const obsidianChunkRings: CometLoftRing[] = [
    { y: -0.13, rx: 0.04, rz: 0.035 },
    { y: -0.04, rx: 0.13, rz: 0.11, twist: 0.28, ridgeAmp: 0.16, ridgeFreq: 5 },
    { y: 0.06, rx: 0.11, rz: 0.10, twist: 0.58, ridgeAmp: 0.14, ridgeFreq: 3 },
    { y: 0.14, rx: 0.032, rz: 0.028 },
  ];
  const obsidianChunkGeo = trackGeo(
    buildCometLoftGeo(obsidianChunkRings, 5, 0x352014, 0xbe8232, {
      flatFacet: true,
      aoStrength: 0.28,
      metallicSpec: 0.54,
    }),
  );

  const emberShardRings: CometLoftRing[] = [
    { y: -0.14, rx: 0.018, rz: 0.016 },
    { y: -0.03, rx: 0.105, rz: 0.088, twist: 0.22 },
    { y: 0.07, rx: 0.082, rz: 0.070, twist: 0.48 },
    { y: 0.15, rx: 0.014, rz: 0.014 },
  ];
  const emberShardGeo = trackGeo(
    buildCometLoftGeo(emberShardRings, 4, 0xc86416, 0xffaa28, {
      flatFacet: true,
      bakeColor: false,
    }),
  );

  const ejectaChunks: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_EJECTA_COUNT; i++) {
    const isEmber = i % 3 === 2;
    const geo = isEmber ? emberShardGeo : obsidianChunkGeo;
    const mat = isEmber ? (i % 2 === 0 ? primaryMat : secondaryMat) : shadedMat;
    const mesh = sgMakeMesh(`sg_solar_ejecta_chunk_${i}`, geo, mat, ejectaLayer);
    ejectaChunks.push(mesh);
  }
  partLists.sgSolarEjecta = ejectaChunks;
}

function animateSolarZenithComet(slot: CometFallSlot, ph: CometFallPhaseState, t: number): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const vis = ph.visibility;

  // Material opacities & strictly clamped HDR chroma (<= 1.66 / 1.64 -> 0.000% whiteout)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.76 + 0.20 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.72 + 0.22 * ph.surge), 0, 0.94);

  const pBoost = 0.78 + 0.22 * ph.surge + 0.08 * ph.impactBurst;
  const sBoost = 0.76 + 0.24 * ph.surge + 0.10 * ph.impactBurst;
  setCometHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setCometHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.64,
  );

  // Ground layer: groundLayer.scale.y === 1.0 ALWAYS! Keep visible for Box3 at u = 0.99
  slot.groundLayer.visible = ph.visibility > 0 || ph.u < 1.0;
  slot.groundLayer.scale.set(ph.groundScale * rScale, 1.0, ph.groundScale * rScale);

  const targetRing = slot.parts.sgSolarTargetRing;
  if (targetRing) {
    targetRing.rotation.y = t * 0.85 + slot.phaseOffset;
  }

  // Volcanic rim ramparts flare upward on crater impact (base anchored at y = 0.04)
  const ramparts = slot.partLists.sgSolarRamparts;
  const rampartLift = clamp(0.42 + 0.40 * ph.skyLock + 0.34 * ph.impactBurst, 0.38, 1.18);
  if (ramparts) {
    for (let i = 0; i < ramparts.length; i++) {
      const m = ramparts[i];
      const pulse = 1.0 + 0.06 * Math.sin(t * 4.5 + i * 0.9 + slot.phaseOffset);
      m.scale.set(1.0 + 0.12 * ph.impactBurst, rampartLift * pulse, 1.0);
    }
  }

  const fissures = slot.partLists.sgSolarFissures;
  const fissureStretch = clamp(0.45 + 0.55 * ph.skyLock + 0.10 * ph.impactBurst, 0.40, 1.12);
  if (fissures) {
    for (let i = 0; i < fissures.length; i++) {
      fissures[i].scale.set(fissureStretch, 1.0, 1.0 + 0.18 * ph.impactBurst);
    }
  }

  // Comet layer: descending sun-comet boulder + counter-rotating bronze corona rings
  const cometScale = ph.cometScale;
  const safeCometY = Math.max(ph.cometAltitude, 0.72 * cometScale + 0.12);
  slot.cometLayer.visible = vis > 0 || ph.u < 1.0;
  slot.cometLayer.position.set(ph.cometDriftX, safeCometY, ph.cometDriftZ);
  slot.cometLayer.scale.setScalar(cometScale);

  const boulderPivot = slot.parts.sgSolarBoulderPivot;
  if (boulderPivot) {
    const wobble = (1.0 - ph.craterCataclysm * 0.65) * 0.18;
    boulderPivot.rotation.set(
      Math.sin(t * 2.4 + slot.phaseOffset) * wobble,
      t * 1.95 + slot.phaseOffset,
      Math.cos(t * 2.1 + slot.phaseOffset) * wobble,
    );
  }

  const innerSpin = slot.parts.sgSolarInnerCoronaSpin;
  if (innerSpin) {
    innerSpin.rotation.z = t * 2.85 + slot.phaseOffset;
  }
  const outerSpin = slot.parts.sgSolarOuterCoronaSpin;
  if (outerSpin) {
    outerSpin.rotation.z = -t * 2.15 - slot.phaseOffset * 0.7;
  }

  // Coma layer: streaming Fresnel plasma coma-tail ribbons along diagonal ascent vector
  const comaVis = ph.comaStrength > 0.01 && vis > 0;
  slot.comaLayer.visible = comaVis;
  slot.comaLayer.position.set(ph.cometDriftX, safeCometY, ph.cometDriftZ);
  const comaXZ = clamp(cometScale * (0.78 + 0.28 * ph.comaStrength), 0.25, 1.25);
  const comaLen = clamp(0.42 + 0.68 * ph.comaStrength, 0.30, 1.15);
  slot.comaLayer.scale.set(comaXZ, comaLen, comaXZ);

  const comaSpin = slot.parts.sgSolarComaSpin;
  if (comaSpin) {
    comaSpin.rotation.y = t * 1.45 + slot.phaseOffset;
  }

  // Ejecta layer: expanding sunlit shock-halo + 12 parabolic ember/obsidian ejecta chunks
  const showShock = ph.shockRadius > 0.005 && vis > 0;
  const shockPrimary = slot.parts.sgSolarShockPrimary;
  if (shockPrimary) {
    shockPrimary.visible = showShock;
    if (showShock) {
      const sRad = Math.max(0.18, ph.shockRadius * rScale);
      shockPrimary.scale.set(sRad, 1.0, sRad);
      shockPrimary.rotation.y = t * 1.35;
    }
  }

  const shockCrown = slot.parts.sgSolarShockCrown;
  if (shockCrown) {
    shockCrown.visible = showShock;
    if (showShock) {
      const cRad = Math.max(0.16, ph.shockRadius * rScale * 0.94);
      shockCrown.scale.set(cRad, 1.0, cRad);
      shockCrown.rotation.y = -t * 1.80;
    }
  }

  const ejecta = slot.partLists.sgSolarEjecta;
  const showEjecta = ph.ejectaArc > 0.005 && vis > 0;
  if (ejecta) {
    const radialProgress = clamp(
      ph.craterCataclysm * 0.85 + ph.afterglow * 0.15 + (1.0 - ph.craterCataclysm) * ph.ejectaArc * 0.35,
      0,
      1,
    );
    const chunkScale = clamp((0.52 + 0.56 * ph.ejectaArc) * (0.55 + 0.45 * vis), 0.28, 1.08);
    for (let i = 0; i < ejecta.length; i++) {
      const chunk = ejecta[i];
      chunk.visible = showEjecta;
      if (!showEjecta) continue;

      const ang = SG_SOLAR_EJECTA_ANGLES[i] + 0.16 * radialProgress;
      const rad = lerp(SG_SOLAR_EJECTA_RAD_START[i], SG_SOLAR_EJECTA_RAD_END[i], easeOutCubic(radialProgress)) * rScale;
      const yPos = 0.26 + SG_SOLAR_EJECTA_HEIGHT[i] * ph.ejectaArc;
      chunk.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      const sp = SG_SOLAR_EJECTA_SPIN[i];
      chunk.rotation.set(t * sp + i * 0.7, t * sp * 0.75 + i, t * 1.6 + i * 0.4);
      chunk.scale.setScalar(chunkScale);
    }
  }
}

// ============================================================================
// Archetype 2: glacial_glacier_meteor (Glacier Meteor — Frost Drop · Cryo-Crater Crash)
// ============================================================================

function buildGlacialGlacierMeteorSlot(ctx: CometFallBuildCtx): void {
  const {
    groundLayer,
    cometLayer,
    comaLayer,
    ejectaLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    comaMat,
    parts,
    partLists,
    trackGeo,
  } = ctx;

  // --------------------------------------------------------------------------
  // A. Ground Layer: Hexagonal frost-granite shatter crater + 6 crystal spikes
  // --------------------------------------------------------------------------
  const hexOuterGeo = trackGeo(
    buildCometRingGeo(2.26, 2.76, 0.16, 6, {
      yBase: 0.022,
      crestLift: 0.08,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x263a56,
        rimHex: 0x6ea8dc,
        aoStrength: 0.28,
        metallicSpec: 0.58,
      },
    }),
  );
  parts.sgGlacialHexOuter = sgMakeMesh(
    'sg_glacial_hex_outer_crater',
    hexOuterGeo,
    shadedMat,
    groundLayer,
  );

  const hexInnerBasinGeo = trackGeo(
    buildCometRingGeo(1.42, 1.74, 0.08, 6, {
      yBase: 0.028,
      crestLift: 0.036,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x1e3048,
        rimHex: 0x5c96cc,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  parts.sgGlacialHexBasin = sgMakeMesh(
    'sg_glacial_hex_inner_basin',
    hexInnerBasinGeo,
    shadedMat,
    groundLayer,
  );

  const hexCryoTrackGeo = trackGeo(
    buildCometRingGeo(1.80, 2.20, 0.024, 6, {
      yBase: 0.036,
      crestLift: 0.006,
      bevelRatio: 0.24,
    }),
  );
  parts.sgGlacialCryoTrack = sgMakeMesh(
    'sg_glacial_hex_cryo_track',
    hexCryoTrackGeo,
    primaryMat,
    groundLayer,
  );

  const hexFrostSigilGeo = trackGeo(
    buildCometRingGeo(0.68, 1.34, 0.022, 6, {
      yBase: 0.044,
      crestLift: 0.006,
      bevelRatio: 0.24,
    }),
  );
  parts.sgGlacialFrostSigil = sgMakeMesh(
    'sg_glacial_hex_frost_sigil',
    hexFrostSigilGeo,
    secondaryMat,
    groundLayer,
  );

  const hexPlinthGeo = trackGeo(
    buildCometRingGeo(0.18, 0.58, 0.038, 6, {
      yBase: 0.050,
      crestLift: 0.014,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x223854,
        rimHex: 0x68ace2,
        aoStrength: 0.26,
        metallicSpec: 0.58,
      },
    }),
  );
  parts.sgGlacialHexPlinth = sgMakeMesh(
    'sg_glacial_hex_center_plinth',
    hexPlinthGeo,
    shadedMat,
    groundLayer,
  );

  // 6 outward-angled sculpted sapphire crystal rim spikes (base anchored at y = 0.04, rises to y = 1.55)
  const spikeRings: CometLoftRing[] = [
    { y: 0.00, rx: 0.23, rz: 0.19, xOffset: 0.00 },
    { y: 0.24, rx: 0.27, rz: 0.21, xOffset: 0.07, twist: 0.14, ridgeAmp: 0.12, ridgeFreq: 5 },
    { y: 0.58, rx: 0.23, rz: 0.18, xOffset: 0.17, twist: 0.26, ridgeAmp: 0.14, ridgeFreq: 5 },
    { y: 0.98, rx: 0.16, rz: 0.13, xOffset: 0.29, twist: 0.36, ridgeAmp: 0.12, ridgeFreq: 5 },
    { y: 1.30, rx: 0.085, rz: 0.075, xOffset: 0.38, twist: 0.44 },
    { y: 1.51, rx: 0.015, rz: 0.014, xOffset: 0.44, twist: 0.50 },
  ];
  const spikeGeo = trackGeo(
    buildCometLoftGeo(spikeRings, 5, 0x285686, 0x72caf2, {
      flatFacet: true,
      aoStrength: 0.24,
      metallicSpec: 0.66,
    }),
  );

  const spikes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SPIKE_COUNT; i++) {
    const a = (i / SG_GLACIAL_SPIKE_COUNT) * TAU;
    const mesh = sgMakeMesh(`sg_glacial_crystal_spike_${i}`, spikeGeo, shadedMat, groundLayer);
    mesh.position.set(Math.cos(a) * 2.52, 0.04, Math.sin(a) * 2.52);
    mesh.rotation.y = -a;
    spikes.push(mesh);
  }
  partLists.sgGlacialSpikes = spikes;

  // 6 radial crystalline frost fracture veins (r = 0.58 -> 2.24, y = 0.068)
  const veinGeo = trackGeo(
    buildCometFinGeo(1.66, 0.012, 0.068, 8, {
      archY: 0.014,
      sweepZ: 0.0,
      taperStart: 0.30,
    }),
  );
  const veins: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SPIKE_COUNT; i++) {
    const a = (i / SG_GLACIAL_SPIKE_COUNT) * TAU;
    const mesh = sgMakeMesh(`sg_glacial_frost_vein_${i}`, veinGeo, primaryMat, groundLayer);
    mesh.position.set(Math.cos(a) * 0.58, 0.068, Math.sin(a) * 0.58);
    mesh.rotation.y = -a;
    veins.push(mesh);
  }
  partLists.sgGlacialVeins = veins;

  // --------------------------------------------------------------------------
  // B. Comet Layer: Jagged glacier-boulder + 4 crystal tusks + twin orbiting cryo shards
  // --------------------------------------------------------------------------
  const glacierPivot = new THREE.Group();
  glacierPivot.name = 'sg_glacial_boulder_pivot';
  cometLayer.add(glacierPivot);
  parts.sgGlacialBoulderPivot = glacierPivot;

  const glacierRings: CometLoftRing[] = [
    { y: -0.60, rx: 0.08, rz: 0.075 },
    { y: -0.42, rx: 0.33, rz: 0.29, xOffset: -0.025, twist: 0.20, ridgeAmp: 0.14, ridgeFreq: 3 },
    { y: -0.18, rx: 0.49, rz: 0.45, zOffset: 0.025, twist: 0.48, ridgeAmp: 0.15, ridgeFreq: 6 },
    { y: 0.06, rx: 0.51, rz: 0.48, xOffset: 0.02, twist: 0.74, ridgeAmp: 0.14, ridgeFreq: 3 },
    { y: 0.30, rx: 0.41, rz: 0.37, zOffset: -0.02, twist: 1.02, ridgeAmp: 0.14, ridgeFreq: 6 },
    { y: 0.50, rx: 0.23, rz: 0.21, xOffset: -0.015, twist: 1.24, ridgeAmp: 0.12, ridgeFreq: 3 },
    { y: 0.64, rx: 0.055, rz: 0.05, twist: 1.40 },
  ];
  const glacierGeo = trackGeo(
    buildCometLoftGeo(glacierRings, 6, 0x265484, 0x78d2f8, {
      flatFacet: true,
      aoStrength: 0.26,
      metallicSpec: 0.66,
    }),
  );
  parts.sgGlacialBoulder = sgMakeMesh(
    'sg_glacial_glacier_boulder',
    glacierGeo,
    shadedMat,
    glacierPivot,
  );

  const heartRings: CometLoftRing[] = [
    { y: -0.38, rx: 0.06, rz: 0.06 },
    { y: -0.14, rx: 0.32, rz: 0.30, twist: 0.25 },
    { y: 0.08, rx: 0.36, rz: 0.34, twist: 0.52 },
    { y: 0.26, rx: 0.24, rz: 0.22, twist: 0.78 },
    { y: 0.40, rx: 0.05, rz: 0.05 },
  ];
  const heartGeo = trackGeo(
    buildCometLoftGeo(heartRings, 6, 0x10224a, 0x2a5496, {
      flatFacet: true,
      bakeColor: false,
    }),
  );
  parts.sgGlacialHeart = sgMakeMesh(
    'sg_glacial_indigo_heart',
    heartGeo,
    darkCoreMat,
    glacierPivot,
  );

  // 4 protruding faceted sapphire-cyan crystal tusks (clean non-overlapping angles, max r <= 0.64m)
  const tuskRings: CometLoftRing[] = [
    { y: 0.00, rx: 0.082, rz: 0.072 },
    { y: 0.12, rx: 0.098, rz: 0.084, twist: 0.18 },
    { y: 0.26, rx: 0.056, rz: 0.048, twist: 0.34 },
    { y: 0.37, rx: 0.012, rz: 0.012 },
  ];
  const tuskGeo = trackGeo(
    buildCometLoftGeo(tuskRings, 4, 0x34a8e8, 0x8ce8ff, {
      flatFacet: true,
      bakeColor: false,
    }),
  );

  const tuskConfigs: readonly (readonly [number, number, number, number, number, number])[] = [
    [0.24, 0.16, 0.16, 0.52, 0.42, -0.78],
    [-0.25, 0.12, -0.15, -0.48, -0.36, 0.84],
    [0.16, -0.18, -0.24, -0.96, 0.22, -0.56],
    [-0.18, -0.14, 0.23, 0.92, -0.28, 0.62],
  ];
  const tusks: THREE.Object3D[] = [];
  for (let i = 0; i < tuskConfigs.length; i++) {
    const cfg = tuskConfigs[i];
    const mesh = sgMakeMesh(`sg_glacial_crystal_tusk_${i}`, tuskGeo, secondaryMat, glacierPivot);
    mesh.position.set(cfg[0], cfg[1], cfg[2]);
    mesh.rotation.set(cfg[3], cfg[4], cfg[5]);
    tusks.push(mesh);
  }
  partLists.sgGlacialTusks = tusks;

  // Twin orbiting cryo-frost crystal shards & slim sapphire framing arcs at r = 0.96m & r = 1.18m
  const innerLanceRings: CometLoftRing[] = [
    { y: -0.28, rx: 0.014, rz: 0.014 },
    { y: -0.06, rx: 0.115, rz: 0.092, twist: 0.15 },
    { y: 0.08, rx: 0.105, rz: 0.086, twist: 0.30 },
    { y: 0.32, rx: 0.012, rz: 0.012 },
  ];
  const innerLanceGeo = trackGeo(
    buildCometLoftGeo(innerLanceRings, 4, 0x245282, 0x78d4fa, {
      flatFacet: true,
      aoStrength: 0.24,
      metallicSpec: 0.68,
    }),
  );
  const outerLanceRings: CometLoftRing[] = [
    { y: -0.26, rx: 0.014, rz: 0.014 },
    { y: -0.04, rx: 0.105, rz: 0.084, twist: -0.15 },
    { y: 0.08, rx: 0.095, rz: 0.078, twist: -0.30 },
    { y: 0.30, rx: 0.012, rz: 0.012 },
  ];
  const outerLanceGeo = trackGeo(
    buildCometLoftGeo(outerLanceRings, 4, 0x224c7a, 0x6ecaf4, {
      flatFacet: true,
      aoStrength: 0.24,
      metallicSpec: 0.66,
    }),
  );

  // Inner orbit plane (r = 0.96m, tilted +20 deg from horizontal)
  const innerOrbitPivot = new THREE.Group();
  innerOrbitPivot.name = 'sg_glacial_inner_orbit_pivot';
  innerOrbitPivot.rotation.set(Math.PI * 0.5 + 0.349, 0.22, 0.0);
  cometLayer.add(innerOrbitPivot);
  parts.sgGlacialInnerOrbitPivot = innerOrbitPivot;

  const innerOrbitSpin = new THREE.Group();
  innerOrbitSpin.name = 'sg_glacial_inner_orbit_spin';
  innerOrbitPivot.add(innerOrbitSpin);
  parts.sgGlacialInnerOrbitSpin = innerOrbitSpin;

  const innerLance = sgMakeMesh('sg_glacial_orbit_lance_0', innerLanceGeo, shadedMat, innerOrbitSpin);
  innerLance.position.set(0.96, 0.0, 0.0);
  innerLance.rotation.set(0.24, 0.0, -0.32);

  const innerArcGeo = trackGeo(
    buildCometRingGeo(0.91, 0.98, 0.026, 20, {
      xyPlane: true,
      startAngle: Math.PI * 0.58,
      arcAngle: Math.PI * 0.84,
      bevelRatio: 0.24,
    }),
  );
  sgMakeMesh('sg_glacial_orbit_arc_0', innerArcGeo, primaryMat, innerOrbitSpin);

  // Outer orbit plane (r = 1.18m, tilted -24 deg from horizontal)
  const outerOrbitPivot = new THREE.Group();
  outerOrbitPivot.name = 'sg_glacial_outer_orbit_pivot';
  outerOrbitPivot.rotation.set(Math.PI * 0.5 - 0.419, -0.32, 0.0);
  cometLayer.add(outerOrbitPivot);
  parts.sgGlacialOuterOrbitPivot = outerOrbitPivot;

  const outerOrbitSpin = new THREE.Group();
  outerOrbitSpin.name = 'sg_glacial_outer_orbit_spin';
  outerOrbitPivot.add(outerOrbitSpin);
  parts.sgGlacialOuterOrbitSpin = outerOrbitSpin;

  const outerLance = sgMakeMesh('sg_glacial_orbit_lance_1', outerLanceGeo, shadedMat, outerOrbitSpin);
  outerLance.position.set(-1.18, 0.0, 0.0);
  outerLance.rotation.set(-0.22, 0.0, 0.34);

  const outerArcGeo = trackGeo(
    buildCometRingGeo(1.14, 1.21, 0.026, 22, {
      xyPlane: true,
      startAngle: -Math.PI * 0.42,
      arcAngle: Math.PI * 0.84,
      bevelRatio: 0.24,
    }),
  );
  sgMakeMesh('sg_glacial_orbit_arc_1', outerArcGeo, secondaryMat, outerOrbitSpin);

  // --------------------------------------------------------------------------
  // C. Coma Layer: 4 silky translucent ice-mist slipstream ribbons + 4 frost-cyan wake ribbons
  // --------------------------------------------------------------------------
  comaLayer.rotation.order = 'YXZ';
  comaLayer.rotation.set(SG_WAKE_PITCH, SG_WAKE_YAW, 0);

  const comaSpin = new THREE.Group();
  comaSpin.name = 'sg_glacial_coma_spin';
  comaLayer.add(comaSpin);
  parts.sgGlacialComaSpin = comaSpin;

  const mistRibbons: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * TAU + 0.12;
    const pts = sgMakeWakeCurvePts(a0, 0.48, 0.64, 0.74, 0.14, 0.24, 3.40, 0.08);
    const geo = trackGeo(
      buildCometCatmullTubeGeo(pts, 32, 0.042, 0.068, 0.012, 5, {
        aspect: 3.2,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const mesh = sgMakeMesh(`sg_glacial_mist_ribbon_${i}`, geo, comaMat, comaSpin);
    mistRibbons.push(mesh);
  }
  partLists.sgGlacialMistRibbons = mistRibbons;

  const wakeRibbons: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * TAU + Math.PI * 0.25 + 0.12;
    const pts = sgMakeWakeCurvePts(a0, -0.54, 0.44, 0.56, 0.10, 0.22, 3.22, 0.065);
    const geo = trackGeo(
      buildCometCatmullTubeGeo(pts, 30, 0.020, 0.032, 0.008, 4, {
        aspect: 2.0,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const mat = i % 2 === 0 ? primaryMat : secondaryMat;
    const mesh = sgMakeMesh(`sg_glacial_wake_ribbon_${i}`, geo, mat, comaSpin);
    wakeRibbons.push(mesh);
  }
  partLists.sgGlacialWakeRibbons = wakeRibbons;

  // --------------------------------------------------------------------------
  // D. Ejecta Layer: Hexagonal frost-ring shockwave + 12 floating octahedral diamond splinters
  // --------------------------------------------------------------------------
  const hexShockOuterGeo = trackGeo(
    buildCometRingGeo(1.88, 2.32, 0.034, 6, {
      yBase: 0.088,
      crestLift: 0.016,
      bevelRatio: 0.22,
    }),
  );
  parts.sgGlacialShockOuter = sgMakeMesh(
    'sg_glacial_shock_hex_outer',
    hexShockOuterGeo,
    primaryMat,
    ejectaLayer,
  );

  const hexShockCrestGeo = trackGeo(
    buildCometRingGeo(1.56, 1.84, 0.030, 6, {
      yBase: 0.145,
      crestLift: 0.020,
      bevelRatio: 0.22,
    }),
  );
  parts.sgGlacialShockCrest = sgMakeMesh(
    'sg_glacial_shock_hex_crest',
    hexShockCrestGeo,
    secondaryMat,
    ejectaLayer,
  );

  const diamondShadedRings: CometLoftRing[] = [
    { y: -0.15, rx: 0.012, rz: 0.012 },
    { y: 0.00, rx: 0.105, rz: 0.105 },
    { y: 0.17, rx: 0.012, rz: 0.012 },
  ];
  const diamondShadedGeo = trackGeo(
    buildCometLoftGeo(diamondShadedRings, 4, 0x24568a, 0x76d2fa, {
      flatFacet: true,
      aoStrength: 0.22,
      metallicSpec: 0.70,
    }),
  );
  const diamondGlowGeo = trackGeo(
    buildCometLoftGeo(diamondShadedRings, 4, 0x42c2ff, 0x92eeff, {
      flatFacet: true,
      bakeColor: false,
    }),
  );

  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SPLINTER_COUNT; i++) {
    const isShaded = i % 2 === 0;
    const geo = isShaded ? diamondShadedGeo : diamondGlowGeo;
    const mat = isShaded ? shadedMat : secondaryMat;
    const mesh = sgMakeMesh(`sg_glacial_diamond_splinter_${i}`, geo, mat, ejectaLayer);
    splinters.push(mesh);
  }
  partLists.sgGlacialSplinters = splinters;
}

function animateGlacialGlacierMeteor(slot: CometFallSlot, ph: CometFallPhaseState, t: number): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const vis = ph.visibility;

  // Material opacities & strictly clamped HDR chroma (<= 1.66 / 1.64 -> 0.000% whiteout)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.76 + 0.20 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.20 * ph.surge), 0, 0.94);

  const pBoost = 0.78 + 0.22 * ph.surge + 0.08 * ph.impactBurst;
  const sBoost = 0.76 + 0.24 * ph.surge + 0.09 * ph.impactBurst;
  setCometHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setCometHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.64,
  );

  // Ground layer: groundLayer.scale.y === 1.0 ALWAYS! Keep visible for Box3 at u = 0.99
  slot.groundLayer.visible = ph.visibility > 0 || ph.u < 1.0;
  slot.groundLayer.scale.set(ph.groundScale * rScale, 1.0, ph.groundScale * rScale);

  const frostSigil = slot.parts.sgGlacialFrostSigil;
  if (frostSigil) {
    frostSigil.rotation.y = -t * 0.55 + slot.phaseOffset;
  }

  // 6 outward-angled sapphire crystal rim spikes erupt dramatically at impact (base locked at y = 0.04)
  const spikes = slot.partLists.sgGlacialSpikes;
  const spikeGrowth = clamp(0.38 + 0.44 * ph.skyLock + 0.30 * ph.impactBurst, 0.34, 1.14);
  if (spikes) {
    for (let i = 0; i < spikes.length; i++) {
      const sp = spikes[i];
      const shimmer = 1.0 + 0.045 * Math.sin(t * 4.2 + i * 1.05 + slot.phaseOffset);
      sp.scale.set(1.0 + 0.08 * ph.impactBurst, spikeGrowth * shimmer, 1.0);
    }
  }

  const veins = slot.partLists.sgGlacialVeins;
  const veinStretch = clamp(0.42 + 0.58 * ph.skyLock + 0.08 * ph.impactBurst, 0.38, 1.10);
  if (veins) {
    for (let i = 0; i < veins.length; i++) {
      veins[i].scale.set(veinStretch, 1.0, 1.0 + 0.16 * ph.impactBurst);
    }
  }

  // Comet layer: jagged glacier boulder + twin orbiting cryo-frost shards
  const cometScale = ph.cometScale;
  const safeCometY = Math.max(ph.cometAltitude, 0.72 * cometScale + 0.12);
  slot.cometLayer.visible = vis > 0 || ph.u < 1.0;
  slot.cometLayer.position.set(ph.cometDriftX, safeCometY, ph.cometDriftZ);
  slot.cometLayer.scale.setScalar(cometScale);

  const glacierPivot = slot.parts.sgGlacialBoulderPivot;
  if (glacierPivot) {
    const tilt = (1.0 - ph.craterCataclysm * 0.65) * 0.16;
    glacierPivot.rotation.set(
      Math.cos(t * 2.1 + slot.phaseOffset) * tilt,
      -t * 1.75 + slot.phaseOffset,
      Math.sin(t * 2.3 + slot.phaseOffset) * tilt,
    );
  }

  const innerOrbitSpin = slot.parts.sgGlacialInnerOrbitSpin;
  if (innerOrbitSpin) {
    innerOrbitSpin.rotation.z = t * 2.65 + slot.phaseOffset;
  }
  const outerOrbitSpin = slot.parts.sgGlacialOuterOrbitSpin;
  if (outerOrbitSpin) {
    outerOrbitSpin.rotation.z = -t * 2.05 - slot.phaseOffset * 0.65;
  }

  // Coma layer: silky translucent ice-mist slipstream ribbons (maxShellAlpha <= 0.48)
  const comaVis = ph.comaStrength > 0.01 && vis > 0;
  slot.comaLayer.visible = comaVis;
  slot.comaLayer.position.set(ph.cometDriftX, safeCometY, ph.cometDriftZ);
  const comaXZ = clamp(cometScale * (0.76 + 0.28 * ph.comaStrength), 0.25, 1.24);
  const comaLen = clamp(0.42 + 0.68 * ph.comaStrength, 0.30, 1.15);
  slot.comaLayer.scale.set(comaXZ, comaLen, comaXZ);

  const comaSpin = slot.parts.sgGlacialComaSpin;
  if (comaSpin) {
    comaSpin.rotation.y = -t * 1.25 + slot.phaseOffset;
  }

  // Ejecta layer: expanding hexagonal frost-ring shockwave + 12 floating octahedral diamond splinters
  const showShock = ph.shockRadius > 0.005 && vis > 0;
  const hexOuter = slot.parts.sgGlacialShockOuter;
  if (hexOuter) {
    hexOuter.visible = showShock;
    if (showShock) {
      const sRad = Math.max(0.18, ph.shockRadius * rScale);
      hexOuter.scale.set(sRad, 1.0, sRad);
      hexOuter.rotation.y = t * 0.72;
    }
  }

  const hexCrest = slot.parts.sgGlacialShockCrest;
  if (hexCrest) {
    hexCrest.visible = showShock;
    if (showShock) {
      const cRad = Math.max(0.16, ph.shockRadius * rScale * 0.94);
      hexCrest.scale.set(cRad, 1.0, cRad);
      hexCrest.rotation.y = -t * 1.05 + Math.PI / 6;
    }
  }

  const splinters = slot.partLists.sgGlacialSplinters;
  const showSplinters = ph.ejectaArc > 0.005 && vis > 0;
  if (splinters) {
    const burstProgress = clamp(
      ph.craterCataclysm * 0.84 + ph.afterglow * 0.16 + (1.0 - ph.craterCataclysm) * ph.ejectaArc * 0.32,
      0,
      1,
    );
    const splinterScale = clamp((0.54 + 0.54 * ph.ejectaArc) * (0.58 + 0.42 * vis), 0.28, 1.08);
    for (let i = 0; i < splinters.length; i++) {
      const d = splinters[i];
      d.visible = showSplinters;
      if (!showSplinters) continue;

      const ang = SG_GLACIAL_SPLINTER_ANGLES[i] + 0.12 * burstProgress;
      const rad = lerp(
        SG_GLACIAL_SPLINTER_RAD_START[i],
        SG_GLACIAL_SPLINTER_RAD_END[i],
        easeOutCubic(burstProgress),
      ) * rScale;
      const hoverBob = 0.07 * Math.sin(t * 5.2 + i * 0.85 + slot.phaseOffset) * ph.ejectaArc;
      const yPos = 0.28 + SG_GLACIAL_SPLINTER_HEIGHT[i] * ph.ejectaArc + hoverBob;
      d.position.set(Math.cos(ang) * rad, Math.max(0.28, yPos), Math.sin(ang) * rad);
      const sp = SG_GLACIAL_SPLINTER_SPIN[i];
      d.rotation.set(
        0.22 * Math.sin(t * 2.6 + i),
        t * sp + i * 0.55,
        0.20 * Math.cos(t * 2.4 + i),
      );
      d.scale.setScalar(splinterScale);
    }
  }
}
// <<<SOLAR_GLACIAL_COMET_SPLICE_END>>>

// <<<TEMPEST_NIGHTLORD_COMET_SPLICE_START>>>
// ============================================================================
// Tempest Fulmination Star & Nightlord Eclipse Meteor Builders + Animators
// Spliced verbatim into src/render/cometFallVfx.ts (ZERO imports/exports!)
// ============================================================================

// Orthonormal wake coordinate frame aligned with the diagonal descent path
// Start (0, 0.96, 0) -> Sky (-1.32, 4.65, -0.98), pointing strictly UP-BACK
const TN_WAKE_WX = -0.3268;
const TN_WAKE_WY = 0.9134;
const TN_WAKE_WZ = -0.2426;

const TN_WAKE_UX = -0.5961;
const TN_WAKE_UY = 0.0;
const TN_WAKE_UZ = 0.8029;

const TN_WAKE_VX = 0.7334;
const TN_WAKE_VY = 0.4070;
const TN_WAKE_VZ = 0.5445;

// Precomputed deterministic ejecta/orbit tables (zero per-frame allocations)
const TN_STORM_SPLINTER_COUNT = 8;
const TN_STORM_SPLINTER_ANGLES: readonly number[] = [
  0.18, 0.96, 1.75, 2.52, 3.31, 4.10, 4.88, 5.66,
];
const TN_STORM_SPLINTER_R_START: readonly number[] = [
  0.52, 0.60, 0.48, 0.58, 0.54, 0.62, 0.50, 0.56,
];
const TN_STORM_SPLINTER_R_END: readonly number[] = [
  2.28, 2.52, 2.16, 2.46, 2.34, 2.58, 2.22, 2.40,
];
const TN_STORM_SPLINTER_PEAK_Y: readonly number[] = [
  1.95, 2.38, 1.78, 2.24, 2.08, 2.48, 1.88, 2.18,
];
const TN_STORM_SPLINTER_SPIN: readonly number[] = [
  4.8, -5.4, 6.1, -4.5, 5.6, -5.0, 4.4, -6.0,
];

const TN_ECLIPSE_ORBIT_COUNT = 6;
const TN_ECLIPSE_ORBIT_RADII: readonly number[] = [1.48, 1.56, 1.64, 1.52, 1.68, 1.72];
const TN_ECLIPSE_ORBIT_Y_OFF: readonly number[] = [0.08, -0.05, 0.11, -0.07, 0.06, -0.04];
const TN_ECLIPSE_ORBIT_SPEEDS: readonly number[] = [1.55, 1.38, 1.24, 1.48, 1.30, 1.18];

const TN_ECLIPSE_SHARD_COUNT = 10;
const TN_ECLIPSE_SHARD_ANGLES: readonly number[] = [
  0.10, 0.74, 1.36, 1.98, 2.62, 3.24, 3.86, 4.50, 5.12, 5.74,
];
const TN_ECLIPSE_SHARD_R_START: readonly number[] = [
  0.58, 0.68, 0.54, 0.64, 0.60, 0.70, 0.56, 0.66, 0.62, 0.58,
];
const TN_ECLIPSE_SHARD_R_END: readonly number[] = [
  2.14, 2.44, 1.98, 2.34, 2.22, 2.48, 2.06, 2.38, 2.18, 2.30,
];
const TN_ECLIPSE_SHARD_PEAK_Y: readonly number[] = [
  2.05, 2.68, 1.88, 2.46, 2.24, 2.82, 1.96, 2.54, 2.18, 2.38,
];
const TN_ECLIPSE_SHARD_SPIN: readonly number[] = [
  2.2, -2.6, 1.9, -2.4, 2.8, -2.0, 2.5, -2.7, 2.1, -2.3,
];

function tnMakeMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  return mesh;
}

function tnMakeGroup(name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  return grp;
}

/**
 * Generates smooth C1 Catmull-Rom control points streaming UP and BACK along the
 * diagonal comet descent wake (`TN_WAKE_W`), with gentle helical-sinusoidal braiding.
 * Strictly guarantees every point stays above `y >= 0.08m` in comet-local space.
 */
function tnBuildWakeCurvePts(
  startDist: number,
  endDist: number,
  radStart: number,
  radEnd: number,
  spiralTurns: number,
  startAngle: number,
  waveAmp: number,
  waveFreq: number,
  ptCount: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const n = Math.max(5, ptCount);
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const dist = lerp(startDist, endDist, f);
    const radialBase = lerp(radStart, radEnd, Math.pow(f, 0.82));
    const wave = waveAmp * Math.sin(f * Math.PI * waveFreq) * Math.sin(f * Math.PI);
    const r = Math.max(0.06, radialBase + wave);
    const ang = startAngle + f * spiralTurns * TAU;
    const cu = Math.cos(ang) * r;
    const cv = Math.sin(ang) * r;

    const px = TN_WAKE_WX * dist + TN_WAKE_UX * cu + TN_WAKE_VX * cv;
    const pyRaw = TN_WAKE_WY * dist + TN_WAKE_UY * cu + TN_WAKE_VY * cv;
    const pz = TN_WAKE_WZ * dist + TN_WAKE_UZ * cu + TN_WAKE_VZ * cv;
    pts.push([px, Math.max(0.08, pyRaw), pz]);
  }
  return pts;
}

/**
 * Generates smooth 9-point Catmull-Rom radial crater ground lightning bolt trajectories
 * arching cleanly between `yMin` (>= 0.14m) and `yPeak` (<= 0.52m) with organic curvature
 * (ZERO sawtooth zigzags when tessellated with >= 26 Catmull-Rom segments!).
 */
function tnBuildGroundBoltPts(
  angle: number,
  rStart: number,
  rEnd: number,
  yMin: number,
  yPeak: number,
  lateralSway: number,
  phase: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const tx = -sa;
  const tz = ca;
  const n = 9;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const r = lerp(rStart, rEnd, f);
    const envelope = Math.sin(f * Math.PI);
    const sway = lateralSway * Math.sin(f * Math.PI * 2.0 + phase) * envelope;
    const archY = yMin + (yPeak - yMin) * Math.pow(envelope, 0.78) * (0.82 + 0.18 * Math.cos(f * Math.PI * 2.0 + phase));
    pts.push([
      ca * r + tx * sway,
      Math.max(yMin, archY),
      sa * r + tz * sway,
    ]);
  }
  return pts;
}

// ============================================================================
// Archetype 3: `tempest_fulmination_star` (Storm Star — Storm Drop)
// ============================================================================

function buildTempestFulminationStarSlot(ctx: CometFallBuildCtx): void {
  // --- 1. GROUND LAYER (13 sculpted meshes, yBase staggered >= 0.022m) ---
  const craterOuterGeo = ctx.trackGeo(
    buildCometRingGeo(2.38, 2.86, 0.15, 24, {
      yBase: 0.022,
      crestLift: 0.07,
      scallopFreq: 8,
      scallopAmp: 0.09,
      bevelRatio: 0.22,
      shade: { baseHex: 0x383126, rimHex: 0xa6894c, aoStrength: 0.30, metallicSpec: 0.54 },
    }),
  );
  const craterOuter = tnMakeMesh('tn_storm_crater_outer', craterOuterGeo, ctx.shadedMat);
  ctx.groundLayer.add(craterOuter);
  ctx.parts.tnStormCraterOuter = craterOuter;

  const statorCollarGeo = ctx.trackGeo(
    buildCometRingGeo(1.48, 1.78, 0.08, 24, {
      yBase: 0.028,
      crestLift: 0.024,
      scallopFreq: 8,
      scallopAmp: 0.032,
      bevelRatio: 0.20,
      shade: { baseHex: 0x2a2520, rimHex: 0x8e7442, aoStrength: 0.28, metallicSpec: 0.52 },
    }),
  );
  const statorCollar = tnMakeMesh('tn_storm_stator_collar', statorCollarGeo, ctx.shadedMat);
  ctx.groundLayer.add(statorCollar);
  ctx.parts.tnStormStatorCollar = statorCollar;

  const arcChannelGeo = ctx.trackGeo(
    buildCometRingGeo(1.86, 2.30, 0.026, 32, {
      yBase: 0.036,
      bevelRatio: 0.22,
    }),
  );
  const arcChannel = tnMakeMesh('tn_storm_arc_channel', arcChannelGeo, ctx.primaryMat);
  ctx.groundLayer.add(arcChannel);
  ctx.parts.tnStormArcChannel = arcChannel;

  const goldTargetGeo = ctx.trackGeo(
    buildCometRingGeo(0.76, 1.38, 0.024, 24, {
      yBase: 0.044,
      bevelRatio: 0.22,
    }),
  );
  const goldTarget = tnMakeMesh('tn_storm_gold_target', goldTargetGeo, ctx.secondaryMat);
  ctx.groundLayer.add(goldTarget);
  ctx.parts.tnStormGoldTarget = goldTarget;

  const anvilPlateGeo = ctx.trackGeo(
    buildCometRingGeo(0.20, 0.66, 0.038, 16, {
      yBase: 0.050,
      crestLift: 0.016,
      bevelRatio: 0.24,
      shade: { baseHex: 0x2f2922, rimHex: 0x9b8048, aoStrength: 0.26, metallicSpec: 0.54 },
    }),
  );
  const anvilPlate = tnMakeMesh('tn_storm_anvil_plate', anvilPlateGeo, ctx.shadedMat);
  ctx.groundLayer.add(anvilPlate);
  ctx.parts.tnStormAnvilPlate = anvilPlate;

  // 8 sculpted cobalt & storm-bronze insulator fins around r = 2.60, y = 0.24
  const finGeo = ctx.trackGeo(
    buildCometFinGeo(0.76, 0.13, 0.078, 8, {
      archY: 0.055,
      taperStart: 0.28,
      shade: { baseHex: 0x263b5a, rimHex: 0x62b4e8, aoStrength: 0.26, metallicSpec: 0.58 },
    }),
  );
  const insulatorFins: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * TAU;
    const fin = tnMakeMesh(`tn_storm_insulator_fin_${i}`, finGeo, ctx.shadedMat);
    fin.rotation.order = 'YXZ';
    fin.position.set(Math.cos(angle) * 2.60, 0.24, Math.sin(angle) * 2.60);
    fin.rotation.set(0, -angle, 0.72);
    ctx.groundLayer.add(fin);
    insulatorFins.push(fin);
  }
  ctx.partLists.tnStormInsulatorFins = insulatorFins;

  // --- 2. COMET LAYER (15 sculpted meshes, strictly staggered radial shells) ---
  // Shell A (r <= 0.62m): Star-heart + 6 dragon-bronze points + 4 plasma-spine blades
  const starCoreGroup = tnMakeGroup('tn_storm_star_core_group');
  ctx.cometLayer.add(starCoreGroup);
  ctx.parts.tnStormStarCoreGroup = starCoreGroup;

  const starHeartGeo = ctx.trackGeo(
    buildCometLoftGeo(
      [
        { y: -0.34, rx: 0.03 },
        { y: -0.22, rx: 0.25, ridgeAmp: 0.14, ridgeFreq: 8 },
        { y: 0.0, rx: 0.36, ridgeAmp: 0.16, ridgeFreq: 8, twist: 0.196 },
        { y: 0.22, rx: 0.25, ridgeAmp: 0.14, ridgeFreq: 8 },
        { y: 0.34, rx: 0.03 },
      ],
      8,
      0x142244,
      0x4e96d8,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const starHeart = tnMakeMesh('tn_storm_star_heart', starHeartGeo, ctx.darkCoreMat);
  starCoreGroup.add(starHeart);

  // 6 sculpted dragon-bronze star-points along +X, -X, +Y, -Y, +Z, -Z (reach r = 0.60m)
  const bronzePointGeo = ctx.trackGeo(
    buildCometFinGeo(0.56, 0.115, 0.095, 8, {
      taperStart: 0.26,
      shade: { baseHex: 0x443624, rimHex: 0xb8964e, aoStrength: 0.24, metallicSpec: 0.60 },
    }),
  );
  const axisDirs: readonly (readonly [number, number, number, number, number, number])[] = [
    [0.04, 0, 0, 0, 0, 0],
    [-0.04, 0, 0, 0, Math.PI, 0],
    [0, 0.04, 0, 0, 0, Math.PI * 0.5],
    [0, -0.04, 0, 0, 0, -Math.PI * 0.5],
    [0, 0, 0.04, 0, -Math.PI * 0.5, 0],
    [0, 0, -0.04, 0, Math.PI * 0.5, 0],
  ];
  for (let i = 0; i < 6; i++) {
    const d = axisDirs[i];
    const pt = tnMakeMesh(`tn_storm_star_point_${i}`, bronzePointGeo, ctx.shadedMat);
    pt.position.set(d[0], d[1], d[2]);
    pt.rotation.set(d[3], d[4], d[5]);
    starCoreGroup.add(pt);
  }

  // 4 slim electric-cyan plasma-spine blades extending to r = 0.62m along diagonal planes
  const plasmaSpineGeo = ctx.trackGeo(
    buildCometFinGeo(0.56, 0.046, 0.032, 6, {
      taperStart: 0.24,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const yaw = (i / 4) * TAU + Math.PI * 0.25;
    const tiltZ = i % 2 === 0 ? 0.52 : -0.52;
    const spine = tnMakeMesh(`tn_storm_plasma_spine_${i}`, plasmaSpineGeo, ctx.primaryMat);
    spine.rotation.order = 'YXZ';
    spine.position.set(Math.cos(yaw) * 0.06, 0, Math.sin(yaw) * 0.06);
    spine.rotation.set(0, -yaw, tiltZ);
    starCoreGroup.add(spine);
  }

  // Shell B (r = 0.78..0.96m): Inner magnetic induction ring tilted +20 deg (ZERO intersection!)
  const innerRingTilt = tnMakeGroup('tn_storm_inner_ring_tilt');
  innerRingTilt.rotation.order = 'YXZ';
  innerRingTilt.rotation.set(Math.PI * 0.5 + 0.349, 0.38, 0);
  ctx.cometLayer.add(innerRingTilt);
  ctx.parts.tnStormInnerRingTilt = innerRingTilt;

  const innerRingSpin = tnMakeGroup('tn_storm_inner_ring_spin');
  innerRingTilt.add(innerRingSpin);
  ctx.parts.tnStormInnerRingSpin = innerRingSpin;

  const innerBronzeGeo = ctx.trackGeo(
    buildCometRingGeo(0.78, 0.90, 0.046, 32, {
      xyPlane: true,
      bevelRatio: 0.22,
      shade: { baseHex: 0x443624, rimHex: 0xb8964e, aoStrength: 0.22, metallicSpec: 0.60 },
    }),
  );
  const innerBronze = tnMakeMesh('tn_storm_inner_ring_bronze', innerBronzeGeo, ctx.shadedMat);
  innerRingSpin.add(innerBronze);

  const innerCeruleanGeo = ctx.trackGeo(
    buildCometRingGeo(0.91, 0.96, 0.026, 32, {
      xyPlane: true,
      bevelRatio: 0.20,
    }),
  );
  const innerCerulean = tnMakeMesh('tn_storm_inner_ring_cerulean', innerCeruleanGeo, ctx.primaryMat);
  innerRingSpin.add(innerCerulean);

  // Shell C (r = 1.08..1.28m): Outer magnetic induction ring tilted -24 deg (ZERO intersection!)
  const outerRingTilt = tnMakeGroup('tn_storm_outer_ring_tilt');
  outerRingTilt.rotation.order = 'YXZ';
  outerRingTilt.rotation.set(Math.PI * 0.5 - 0.419, -0.58, 0);
  ctx.cometLayer.add(outerRingTilt);
  ctx.parts.tnStormOuterRingTilt = outerRingTilt;

  const outerRingSpin = tnMakeGroup('tn_storm_outer_ring_spin');
  outerRingTilt.add(outerRingSpin);
  ctx.parts.tnStormOuterRingSpin = outerRingSpin;

  const outerBronzeGeo = ctx.trackGeo(
    buildCometRingGeo(1.08, 1.22, 0.052, 36, {
      xyPlane: true,
      bevelRatio: 0.22,
      shade: { baseHex: 0x3b2f20, rimHex: 0xb4924a, aoStrength: 0.22, metallicSpec: 0.58 },
    }),
  );
  const outerBronze = tnMakeMesh('tn_storm_outer_ring_bronze', outerBronzeGeo, ctx.shadedMat);
  outerRingSpin.add(outerBronze);

  const outerGoldGeo = ctx.trackGeo(
    buildCometRingGeo(1.23, 1.28, 0.028, 36, {
      xyPlane: true,
      bevelRatio: 0.20,
    }),
  );
  const outerGold = tnMakeMesh('tn_storm_outer_ring_gold', outerGoldGeo, ctx.secondaryMat);
  outerRingSpin.add(outerGold);

  // --- 3. COMA LAYER (8 sculpted meshes: 2 slipstream ribbons + 6 braided lightning arcs) ---
  const slipstreamRibbons: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    const startAng = i * Math.PI + 0.35;
    const pts = tnBuildWakeCurvePts(0.36, 3.95, 0.34, 0.58, 0.48 * (i === 0 ? 1 : -1), startAng, 0.08, 2.0, 9);
    const ribbonGeo = ctx.trackGeo(
      buildCometCatmullTubeGeo(pts, 32, 0.058, 0.135, 0.020, 6, {
        aspect: 3.0,
        capEnds: false,
      }),
    );
    const ribbon = tnMakeMesh(`tn_storm_slipstream_${i}`, ribbonGeo, ctx.comaMat);
    ctx.comaLayer.add(ribbon);
    slipstreamRibbons.push(ribbon);
  }
  ctx.partLists.tnStormSlipstreams = slipstreamRibbons;

  // 6 high-tessellation (32 >= 26 smooth Catmull-Rom segments) braided cyan-gold lightning trail arcs
  const braidArcs: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const startAng = (i / 6) * TAU;
    const dir = i % 2 === 0 ? 1 : -1;
    const turns = dir * (1.28 + 0.14 * (i % 3));
    const pts = tnBuildWakeCurvePts(
      0.34,
      3.84 + 0.08 * (i % 2),
      0.28 + 0.05 * (i % 2),
      0.62 + 0.08 * (i % 3),
      turns,
      startAng,
      0.11,
      3.0 + (i % 2),
      10,
    );
    const arcGeo = ctx.trackGeo(
      buildCometCatmullTubeGeo(pts, 32, 0.018, 0.036, 0.010, 5, {
        aspect: 1.15,
      }),
    );
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const arc = tnMakeMesh(`tn_storm_braid_arc_${i}`, arcGeo, mat);
    ctx.comaLayer.add(arc);
    braidArcs.push(arc);
  }
  ctx.partLists.tnStormBraidArcs = braidArcs;

  // --- 4. EJECTA LAYER (16 sculpted meshes: 6 ground bolts + 2 shock rings + 8 splinters) ---
  const groundBoltsGroup = tnMakeGroup('tn_storm_ground_bolts_group');
  ctx.ejectaLayer.add(groundBoltsGroup);
  ctx.parts.tnStormGroundBoltsGroup = groundBoltsGroup;

  const groundBolts: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU + 0.22;
    const pts = tnBuildGroundBoltPts(
      angle,
      0.55,
      2.65,
      0.14,
      0.42 + 0.09 * (i % 2),
      0.24 * (i % 2 === 0 ? 1 : -1),
      i * 1.15,
    );
    const boltGeo = ctx.trackGeo(
      buildCometCatmullTubeGeo(pts, 30, 0.022, 0.038, 0.012, 5, {
        aspect: 1.1,
      }),
    );
    const bolt = tnMakeMesh(
      `tn_storm_ground_bolt_${i}`,
      boltGeo,
      i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    groundBoltsGroup.add(bolt);
    groundBolts.push(bolt);
  }
  ctx.partLists.tnStormGroundBolts = groundBolts;

  const shockLowerGeo = ctx.trackGeo(
    buildCometRingGeo(1.92, 2.34, 0.044, 32, {
      yBase: 0.090,
      bevelRatio: 0.24,
    }),
  );
  const shockLower = tnMakeMesh('tn_storm_shock_lower', shockLowerGeo, ctx.primaryMat);
  ctx.ejectaLayer.add(shockLower);
  ctx.parts.tnStormShockLower = shockLower;

  const shockUpperGeo = ctx.trackGeo(
    buildCometRingGeo(1.62, 1.88, 0.036, 32, {
      yBase: 0.155,
      bevelRatio: 0.24,
    }),
  );
  const shockUpper = tnMakeMesh('tn_storm_shock_upper', shockUpperGeo, ctx.secondaryMat);
  ctx.ejectaLayer.add(shockUpper);
  ctx.parts.tnStormShockUpper = shockUpper;

  // 8 lofted bronze & plasma storm-splinters erupting cleanly above y >= 0.28m
  const bronzeSplinterGeo = ctx.trackGeo(
    buildCometFinGeo(0.44, 0.072, 0.052, 6, {
      symmetric: true,
      archY: 0.026,
      shade: { baseHex: 0x3c3428, rimHex: 0xb2924e, aoStrength: 0.24, metallicSpec: 0.56 },
    }),
  );
  const plasmaSplinterGeo = ctx.trackGeo(
    buildCometFinGeo(0.42, 0.056, 0.040, 6, {
      symmetric: true,
      archY: 0.022,
    }),
  );
  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < TN_STORM_SPLINTER_COUNT; i++) {
    const isShaded = i % 2 === 0;
    const sp = tnMakeMesh(
      `tn_storm_splinter_${i}`,
      isShaded ? bronzeSplinterGeo : plasmaSplinterGeo,
      isShaded ? ctx.shadedMat : ctx.primaryMat,
    );
    sp.position.set(0, 0.40, 0);
    ctx.ejectaLayer.add(sp);
    splinters.push(sp);
  }
  ctx.partLists.tnStormSplinters = splinters;
}

function animateTempestFulminationStar(
  slot: CometFallSlot,
  ph: CometFallPhaseState,
  t: number,
): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const vis = ph.visibility;
  const phaseOff = slot.phaseOffset;

  // HDR palette drive strictly clamped <= 1.66 (primary) and <= 1.64 (secondary)
  const boost = 0.85 + 0.13 * ph.surge + 0.06 * ph.impactBurst;
  setCometHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * boost,
    slot.primaryRgb[1] * boost,
    slot.primaryRgb[2] * boost,
    1.66,
  );
  setCometHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * boost,
    slot.secondaryRgb[1] * boost,
    slot.secondaryRgb[2] * boost,
    1.64,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.82 + 0.10 * ph.surge), 0, 0.92);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);

  // Ground layer: groundLayer.scale.y === 1.0 ALWAYS, primary rings stay visible while vis > 0
  slot.groundLayer.visible = vis > 0;
  slot.groundLayer.scale.set(ph.groundScale * rScale, 1.0, ph.groundScale * rScale);

  const craterOuter = slot.parts.tnStormCraterOuter;
  const arcChannel = slot.parts.tnStormArcChannel;
  const goldTarget = slot.parts.tnStormGoldTarget;
  const statorCollar = slot.parts.tnStormStatorCollar;
  if (craterOuter) craterOuter.visible = vis > 0;
  if (arcChannel) {
    arcChannel.visible = vis > 0;
    arcChannel.rotation.y = t * 0.65 + phaseOff;
  }
  if (goldTarget) {
    goldTarget.visible = vis > 0;
    goldTarget.rotation.y = -t * 1.10 + phaseOff;
  }
  if (statorCollar) {
    statorCollar.rotation.y = t * 0.22;
  }

  const fins = slot.partLists.tnStormInsulatorFins;
  if (fins) {
    const finLift = 0.72 + 0.14 * ph.impactBurst + 0.04 * Math.sin(t * 7.5 + phaseOff);
    for (let i = 0; i < fins.length; i++) {
      const fin = fins[i];
      const ang = (i / 8) * TAU;
      fin.rotation.set(0, -ang, finLift);
    }
  }

  // Comet layer: descending Storm Star + counter-spinning staggered induction rings
  const cometVisible = vis > 0.004 && ph.cometScale > 0.04;
  slot.cometLayer.visible = cometVisible;
  slot.cometLayer.position.set(ph.cometDriftX, ph.cometAltitude, ph.cometDriftZ);
  slot.cometLayer.scale.setScalar(ph.cometScale);

  const starCore = slot.parts.tnStormStarCoreGroup;
  if (starCore) {
    const corePulse = 1.0 + 0.05 * Math.sin(t * 11.0 + phaseOff) + 0.08 * ph.impactBurst;
    starCore.scale.setScalar(corePulse);
    starCore.rotation.set(t * 1.45 + phaseOff, t * 2.65, t * 0.92);
  }

  const innerSpin = slot.parts.tnStormInnerRingSpin;
  if (innerSpin) {
    innerSpin.rotation.set(0, 0, t * 3.4 + phaseOff);
  }
  const outerSpin = slot.parts.tnStormOuterRingSpin;
  if (outerSpin) {
    outerSpin.rotation.set(0, 0, -t * 2.5 - phaseOff);
  }

  // Coma layer: slipstream wake ribbons + 6 braided cyan-gold lightning arcs
  const comaActive = vis > 0.004 && ph.comaStrength > 0.015;
  slot.comaLayer.visible = comaActive;
  if (comaActive) {
    slot.comaLayer.position.set(ph.cometDriftX, ph.cometAltitude, ph.cometDriftZ);
    const wakeScale = clamp(0.42 + 0.68 * ph.comaStrength, 0.35, 1.12);
    slot.comaLayer.scale.set(wakeScale, wakeScale, wakeScale);

    const braids = slot.partLists.tnStormBraidArcs;
    if (braids) {
      for (let i = 0; i < braids.length; i++) {
        const arc = braids[i];
        const flicker = 0.86 + 0.14 * Math.sin(t * 16.0 + i * 1.37 + phaseOff);
        arc.scale.set(flicker, 1.0, flicker);
      }
    }
  }

  // Ejecta layer: radial crater bolts, expanding cobalt-gold shock rings, 8 lofted splinters
  const ejectaActive =
    vis > 0.004 && (ph.shockRadius > 0.004 || ph.ejectaArc > 0.004 || ph.impactBurst > 0.004);
  slot.ejectaLayer.visible = ejectaActive;
  if (ejectaActive) {
    const boltsGroup = slot.parts.tnStormGroundBoltsGroup;
    if (boltsGroup) {
      const boltReach = clamp(0.32 + 0.78 * ph.shockRadius, 0.25, 1.18) * rScale;
      const boltHeight = clamp(0.76 + 0.42 * ph.impactBurst, 0.76, 1.24);
      boltsGroup.visible = ph.impactBurst > 0.02 || ph.craterCataclysm > 0.02;
      boltsGroup.scale.set(boltReach, boltHeight, boltReach);
      boltsGroup.rotation.y = Math.sin(t * 12.0 + phaseOff) * 0.06;
    }

    const shockLower = slot.parts.tnStormShockLower;
    if (shockLower) {
      const sLo = clamp(0.24 + 0.98 * ph.shockRadius, 0.20, 1.42) * rScale;
      shockLower.scale.set(sLo, 1.0, sLo);
      shockLower.rotation.y = t * 1.8;
    }

    const shockUpper = slot.parts.tnStormShockUpper;
    if (shockUpper) {
      const sHi = clamp(0.20 + 0.92 * ph.shockRadius, 0.18, 1.34) * rScale;
      shockUpper.scale.set(sHi, 1.0, sHi);
      shockUpper.rotation.y = -t * 2.2;
    }

    const splinters = slot.partLists.tnStormSplinters;
    if (splinters) {
      const arc = ph.ejectaArc;
      const travel = clamp(ph.craterCataclysm * 0.86 + ph.afterglow * 0.35 + ph.meteorDescent * 0.08, 0, 1.12);
      const spScale = clamp(0.55 + 0.55 * arc, 0.40, 1.15);
      for (let i = 0; i < splinters.length; i++) {
        const sp = splinters[i];
        const ang = TN_STORM_SPLINTER_ANGLES[i] + ph.craterCataclysm * 0.18;
        const rad = lerp(TN_STORM_SPLINTER_R_START[i], TN_STORM_SPLINTER_R_END[i], clamp(travel, 0, 1)) * rScale;
        const yPos = 0.38 + TN_STORM_SPLINTER_PEAK_Y[i] * arc;
        sp.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
        sp.rotation.set(
          t * TN_STORM_SPLINTER_SPIN[i] + i,
          -ang,
          0.65 + arc * 0.55,
        );
        sp.scale.setScalar(spScale);
      }
    }
  }
}

// ============================================================================
// Archetype 4: `nightlord_eclipse_meteor` (Eclipse Meteor — Void Drop)
// ============================================================================

function buildNightlordEclipseMeteorSlot(ctx: CometFallBuildCtx): void {
  // --- 1. GROUND LAYER (17 sculpted meshes, yBase staggered >= 0.022m) ---
  const craterOuterGeo = ctx.trackGeo(
    buildCometRingGeo(2.42, 2.92, 0.16, 24, {
      yBase: 0.022,
      crestLift: 0.08,
      scallopFreq: 6,
      scallopAmp: 0.11,
      bevelRatio: 0.22,
      shade: { baseHex: 0x1d1728, rimHex: 0x9e7d3c, aoStrength: 0.32, metallicSpec: 0.52 },
    }),
  );
  const craterOuter = tnMakeMesh('tn_eclipse_crater_outer', craterOuterGeo, ctx.shadedMat);
  ctx.groundLayer.add(craterOuter);
  ctx.parts.tnEclipseCraterOuter = craterOuter;

  const occultBasinGeo = ctx.trackGeo(
    buildCometRingGeo(1.54, 1.86, 0.08, 24, {
      yBase: 0.028,
      crestLift: 0.026,
      scallopFreq: 6,
      scallopAmp: 0.036,
      bevelRatio: 0.20,
      shade: { baseHex: 0x251c34, rimHex: 0xa68238, aoStrength: 0.30, metallicSpec: 0.54 },
    }),
  );
  const occultBasin = tnMakeMesh('tn_eclipse_occult_basin', occultBasinGeo, ctx.shadedMat);
  ctx.groundLayer.add(occultBasin);
  ctx.parts.tnEclipseOccultBasin = occultBasin;

  const sigilRingGeo = ctx.trackGeo(
    buildCometRingGeo(1.92, 2.34, 0.026, 32, {
      yBase: 0.036,
      bevelRatio: 0.22,
    }),
  );
  const sigilRing = tnMakeMesh('tn_eclipse_sigil_ring', sigilRingGeo, ctx.primaryMat);
  ctx.groundLayer.add(sigilRing);
  ctx.parts.tnEclipseSigilRing = sigilRing;

  const goldTargetGeo = ctx.trackGeo(
    buildCometRingGeo(0.78, 1.44, 0.024, 24, {
      yBase: 0.044,
      bevelRatio: 0.22,
    }),
  );
  const goldTarget = tnMakeMesh('tn_eclipse_gold_target', goldTargetGeo, ctx.secondaryMat);
  ctx.groundLayer.add(goldTarget);
  ctx.parts.tnEclipseGoldTarget = goldTarget;

  const altarCenterGeo = ctx.trackGeo(
    buildCometRingGeo(0.22, 0.68, 0.040, 18, {
      yBase: 0.050,
      crestLift: 0.020,
      bevelRatio: 0.24,
      shade: { baseHex: 0x1e172a, rimHex: 0x9c7b3a, aoStrength: 0.28, metallicSpec: 0.52 },
    }),
  );
  const altarCenter = tnMakeMesh('tn_eclipse_altar_center', altarCenterGeo, ctx.shadedMat);
  ctx.groundLayer.add(altarCenter);
  ctx.parts.tnEclipseAltarCenter = altarCenter;

  // 6 upturned dark-basalt monolith fangs anchored at the 6 crater vertices (r = 2.72m, y = 0.04 -> 1.72m)
  const fangGeo = ctx.trackGeo(
    buildCometLoftGeo(
      [
        { y: 0.04, rx: 0.24, rz: 0.20, xOffset: 0.00 },
        { y: 0.30, rx: 0.21, rz: 0.17, xOffset: 0.07, twist: 0.08 },
        { y: 0.64, rx: 0.17, rz: 0.14, xOffset: 0.16, twist: 0.16 },
        { y: 1.00, rx: 0.135, rz: 0.11, xOffset: 0.24, twist: 0.22 },
        { y: 1.34, rx: 0.095, rz: 0.08, xOffset: 0.26, twist: 0.26 },
        { y: 1.56, rx: 0.052, rz: 0.045, xOffset: 0.21, twist: 0.28 },
        { y: 1.72, rx: 0.012, rz: 0.012, xOffset: 0.14, twist: 0.30 },
      ],
      5,
      0x201a2c,
      0x927440,
      { flatFacet: true, aoStrength: 0.32, metallicSpec: 0.50 },
    ),
  );
  const monolithFangs: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU;
    const fang = tnMakeMesh(`tn_eclipse_monolith_fang_${i}`, fangGeo, ctx.shadedMat);
    fang.position.set(Math.cos(angle) * 2.72, 0, Math.sin(angle) * 2.72);
    fang.rotation.y = -angle;
    ctx.groundLayer.add(fang);
    monolithFangs.push(fang);
  }
  ctx.partLists.tnEclipseMonolithFangs = monolithFangs;

  // 6 radial dusk-violet fracture sigil veins at y = 0.068 (flat horizontal, strictly above y = 0.054m)
  const veinGeo = ctx.trackGeo(
    buildCometFinGeo(1.62, 0.036, 0.014, 6, {
      taperStart: 0.28,
    }),
  );
  const sigilVeins: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) / 6) * TAU;
    const vein = tnMakeMesh(`tn_eclipse_sigil_vein_${i}`, veinGeo, ctx.primaryMat);
    vein.rotation.order = 'YXZ';
    vein.position.set(Math.cos(angle) * 0.72, 0.068, Math.sin(angle) * 0.72);
    vein.rotation.set(Math.PI * 0.5, -angle, 0);
    ctx.groundLayer.add(vein);
    sigilVeins.push(vein);
  }
  ctx.partLists.tnEclipseSigilVeins = sigilVeins;

  // --- 2. COMET LAYER (11 sculpted meshes: planetoid + 3-layer corona + 6 orbiting shards) ---
  const planetoidGroup = tnMakeGroup('tn_eclipse_planetoid_group');
  ctx.cometLayer.add(planetoidGroup);
  ctx.parts.tnEclipsePlanetoidGroup = planetoidGroup;

  const planetoidGeo = ctx.trackGeo(
    buildCometLoftGeo(
      [
        { y: -0.55, rx: 0.03 },
        { y: -0.47, rx: 0.29, ridgeAmp: 0.025, ridgeFreq: 10 },
        { y: -0.32, rx: 0.46, ridgeAmp: 0.025, ridgeFreq: 10 },
        { y: -0.14, rx: 0.54, ridgeAmp: 0.022, ridgeFreq: 10 },
        { y: 0.0, rx: 0.56, ridgeAmp: 0.020, ridgeFreq: 10 },
        { y: 0.14, rx: 0.54, ridgeAmp: 0.022, ridgeFreq: 10 },
        { y: 0.32, rx: 0.46, ridgeAmp: 0.025, ridgeFreq: 10 },
        { y: 0.47, rx: 0.29, ridgeAmp: 0.025, ridgeFreq: 10 },
        { y: 0.55, rx: 0.03 },
      ],
      20,
      0x140d22,
      0x886832,
      { bakeColor: false },
    ),
  );
  const planetoidCore = tnMakeMesh('tn_eclipse_planetoid_core', planetoidGeo, ctx.darkCoreMat);
  planetoidGroup.add(planetoidCore);

  const equatorBandGeo = ctx.trackGeo(
    buildCometRingGeo(0.58, 0.64, 0.092, 28, {
      yBase: -0.046,
      bevelRatio: 0.24,
      shade: { baseHex: 0x20182d, rimHex: 0xaa863c, aoStrength: 0.24, metallicSpec: 0.60 },
    }),
  );
  const equatorBand = tnMakeMesh('tn_eclipse_equator_band', equatorBandGeo, ctx.shadedMat);
  planetoidGroup.add(equatorBand);

  // Dedicated 22-deg tilted group for the razor-crisp 3-layer sculpted corona ring
  // Strictly non-overlapping radial bands: 0.64 < 0.72..0.98 < 1.01..1.20 < 1.24..1.35
  const tnEclipseDiskGroup = tnMakeGroup('tn_eclipse_disk_group');
  tnEclipseDiskGroup.rotation.order = 'YXZ';
  tnEclipseDiskGroup.rotation.set(0.384, 0.28, 0);
  ctx.cometLayer.add(tnEclipseDiskGroup);
  ctx.parts.tnEclipseDiskGroup = tnEclipseDiskGroup;

  const coronaInnerGeo = ctx.trackGeo(
    buildCometRingGeo(0.72, 0.98, 0.052, 36, {
      yBase: -0.026,
      bevelRatio: 0.22,
      shade: { baseHex: 0x1a1324, rimHex: 0x9c7a38, aoStrength: 0.26, metallicSpec: 0.54 },
    }),
  );
  const coronaInner = tnMakeMesh('tn_eclipse_corona_inner', coronaInnerGeo, ctx.shadedMat);
  tnEclipseDiskGroup.add(coronaInner);
  ctx.parts.tnEclipseCoronaInner = coronaInner;

  const coronaGoldGeo = ctx.trackGeo(
    buildCometRingGeo(1.01, 1.20, 0.040, 40, {
      yBase: -0.020,
      bevelRatio: 0.22,
    }),
  );
  const coronaGold = tnMakeMesh('tn_eclipse_corona_gold', coronaGoldGeo, ctx.secondaryMat);
  tnEclipseDiskGroup.add(coronaGold);
  ctx.parts.tnEclipseCoronaGold = coronaGold;

  const coronaVioletGeo = ctx.trackGeo(
    buildCometRingGeo(1.24, 1.35, 0.028, 40, {
      yBase: -0.014,
      bevelRatio: 0.20,
    }),
  );
  const coronaViolet = tnMakeMesh('tn_eclipse_corona_violet', coronaVioletGeo, ctx.primaryMat);
  tnEclipseDiskGroup.add(coronaViolet);
  ctx.parts.tnEclipseCoronaViolet = coronaViolet;

  // 6 orbiting faceted void debris shards strictly outside the 1.35m corona halo (r = 1.48..1.72m)
  const orbitGroup = tnMakeGroup('tn_eclipse_orbit_group');
  orbitGroup.rotation.order = 'YXZ';
  orbitGroup.rotation.set(0.279, -0.32, 0);
  ctx.cometLayer.add(orbitGroup);
  ctx.parts.tnEclipseOrbitGroup = orbitGroup;

  const orbitShardGeo = ctx.trackGeo(
    buildCometLoftGeo(
      [
        { y: -0.12, rx: 0.014 },
        { y: -0.05, rx: 0.11, rz: 0.08, twist: 0.18 },
        { y: 0.02, rx: 0.125, rz: 0.095, xOffset: 0.02, twist: 0.34 },
        { y: 0.08, rx: 0.075, rz: 0.06, xOffset: 0.01, twist: 0.50 },
        { y: 0.13, rx: 0.012 },
      ],
      5,
      0x221b30,
      0x9c7e44,
      { flatFacet: true, aoStrength: 0.28, metallicSpec: 0.52 },
    ),
  );
  const orbitShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_ECLIPSE_ORBIT_COUNT; i++) {
    const ang = (i / TN_ECLIPSE_ORBIT_COUNT) * TAU;
    const shard = tnMakeMesh(`tn_eclipse_orbit_shard_${i}`, orbitShardGeo, ctx.shadedMat);
    shard.position.set(
      Math.cos(ang) * TN_ECLIPSE_ORBIT_RADII[i],
      TN_ECLIPSE_ORBIT_Y_OFF[i],
      Math.sin(ang) * TN_ECLIPSE_ORBIT_RADII[i],
    );
    orbitGroup.add(shard);
    orbitShards.push(shard);
  }
  ctx.partLists.tnEclipseOrbitShards = orbitShards;

  // --- 3. COMA LAYER (7 sculpted meshes: 4 velvet-violet gravity wakes + 3 eclipse filaments) ---
  const gravityWakes: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const startAng = (i / 4) * TAU + 0.25;
    const dir = i % 2 === 0 ? 1 : -1;
    const pts = tnBuildWakeCurvePts(0.42, 4.18, 0.44, 0.72, 0.52 * dir, startAng, 0.09, 2.0, 10);
    const wakeGeo = ctx.trackGeo(
      buildCometCatmullTubeGeo(pts, 34, 0.068, 0.155, 0.024, 6, {
        aspect: 3.3,
        capEnds: false,
      }),
    );
    const wake = tnMakeMesh(`tn_eclipse_gravity_wake_${i}`, wakeGeo, ctx.comaMat);
    ctx.comaLayer.add(wake);
    gravityWakes.push(wake);
  }
  ctx.partLists.tnEclipseGravityWakes = gravityWakes;

  const wakeFilaments: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const startAng = (i / 3) * TAU + 0.55;
    const pts = tnBuildWakeCurvePts(0.38, 3.88, 0.36, 0.64, 0.85 * (i % 2 === 0 ? 1 : -1), startAng, 0.08, 2.5, 9);
    const filGeo = ctx.trackGeo(
      buildCometCatmullTubeGeo(pts, 32, 0.016, 0.032, 0.008, 5, {
        aspect: 2.0,
      }),
    );
    const fil = tnMakeMesh(
      `tn_eclipse_wake_filament_${i}`,
      filGeo,
      i % 2 === 0 ? ctx.secondaryMat : ctx.primaryMat,
    );
    ctx.comaLayer.add(fil);
    wakeFilaments.push(fil);
  }
  ctx.partLists.tnEclipseWakeFilaments = wakeFilaments;

  // --- 4. EJECTA LAYER (12 sculpted meshes: 2 eclipse shockwave rings + 10 lofted shards) ---
  const shockVioletGeo = ctx.trackGeo(
    buildCometRingGeo(1.98, 2.44, 0.048, 36, {
      yBase: 0.090,
      bevelRatio: 0.24,
    }),
  );
  const shockViolet = tnMakeMesh('tn_eclipse_shock_violet', shockVioletGeo, ctx.primaryMat);
  ctx.ejectaLayer.add(shockViolet);
  ctx.parts.tnEclipseShockViolet = shockViolet;

  const shockGoldGeo = ctx.trackGeo(
    buildCometRingGeo(1.66, 1.94, 0.038, 36, {
      yBase: 0.155,
      bevelRatio: 0.24,
    }),
  );
  const shockGold = tnMakeMesh('tn_eclipse_shock_gold', shockGoldGeo, ctx.secondaryMat);
  ctx.ejectaLayer.add(shockGold);
  ctx.parts.tnEclipseShockGold = shockGold;

  // 10 lofted obsidian & gilt impact shards rising along gravity-defying dark arcs (y >= 0.30m)
  const obsidianImpactShardGeo = ctx.trackGeo(
    buildCometLoftGeo(
      [
        { y: -0.14, rx: 0.016 },
        { y: -0.05, rx: 0.125, rz: 0.095, twist: 0.15 },
        { y: 0.04, rx: 0.11, rz: 0.085, xOffset: 0.02, twist: 0.32 },
        { y: 0.12, rx: 0.06, rz: 0.05, xOffset: 0.015, twist: 0.48 },
        { y: 0.18, rx: 0.012 },
      ],
      5,
      0x20182c,
      0xa6833c,
      { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.54 },
    ),
  );
  const giltImpactShardGeo = ctx.trackGeo(
    buildCometLoftGeo(
      [
        { y: -0.13, rx: 0.014 },
        { y: -0.04, rx: 0.095, rz: 0.072, twist: 0.20 },
        { y: 0.04, rx: 0.088, rz: 0.065, twist: 0.38 },
        { y: 0.11, rx: 0.048, rz: 0.038, twist: 0.52 },
        { y: 0.16, rx: 0.010 },
      ],
      5,
      0x886a28,
      0xd8b048,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const impactShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_ECLIPSE_SHARD_COUNT; i++) {
    const isShaded = i % 2 === 0;
    const shard = tnMakeMesh(
      `tn_eclipse_impact_shard_${i}`,
      isShaded ? obsidianImpactShardGeo : giltImpactShardGeo,
      isShaded ? ctx.shadedMat : ctx.secondaryMat,
    );
    shard.position.set(0, 0.44, 0);
    ctx.ejectaLayer.add(shard);
    impactShards.push(shard);
  }
  ctx.partLists.tnEclipseImpactShards = impactShards;
}

function animateNightlordEclipseMeteor(
  slot: CometFallSlot,
  ph: CometFallPhaseState,
  t: number,
): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const vis = ph.visibility;
  const phaseOff = slot.phaseOffset;

  // HDR palette drive strictly clamped <= 1.66 (primary) and <= 1.64 (secondary)
  const boost = 0.85 + 0.13 * ph.surge + 0.06 * ph.impactBurst;
  setCometHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * boost,
    slot.primaryRgb[1] * boost,
    slot.primaryRgb[2] * boost,
    1.66,
  );
  setCometHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * boost,
    slot.secondaryRgb[1] * boost,
    slot.secondaryRgb[2] * boost,
    1.64,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.84 + 0.10 * ph.surge), 0, 0.94);
  slot.darkCoreMat.opacity = clamp(vis * 0.98, 0, 0.98);

  // Ground layer: groundLayer.scale.y === 1.0 ALWAYS, primary rings stay visible while vis > 0
  slot.groundLayer.visible = vis > 0;
  slot.groundLayer.scale.set(ph.groundScale * rScale, 1.0, ph.groundScale * rScale);

  const craterOuter = slot.parts.tnEclipseCraterOuter;
  const sigilRing = slot.parts.tnEclipseSigilRing;
  const goldTarget = slot.parts.tnEclipseGoldTarget;
  if (craterOuter) craterOuter.visible = vis > 0;
  if (sigilRing) {
    sigilRing.visible = vis > 0;
    sigilRing.rotation.y = -t * 0.42 + phaseOff;
  }
  if (goldTarget) {
    goldTarget.visible = vis > 0;
    goldTarget.rotation.y = t * 0.68 - phaseOff;
  }

  // Subtle gothic basalt fang emergence pulse during sky_lock & impact surge (yBase stays >= 0.04m!)
  const fangs = slot.partLists.tnEclipseMonolithFangs;
  if (fangs) {
    const fangHeightScale = clamp(0.62 + 0.38 * easeOutCubic(ph.skyLock) + 0.10 * ph.impactBurst, 0.58, 1.14);
    for (let i = 0; i < fangs.length; i++) {
      fangs[i].scale.set(1.0, fangHeightScale, 1.0);
    }
  }

  // Comet layer: eclipsed obsidian planetoid + 3-layer corona + 6 orbiting debris shards
  const cometVisible = vis > 0.004 && ph.cometScale > 0.04;
  slot.cometLayer.visible = cometVisible;
  slot.cometLayer.position.set(ph.cometDriftX, ph.cometAltitude, ph.cometDriftZ);
  slot.cometLayer.scale.setScalar(ph.cometScale);

  const planetoidGroup = slot.parts.tnEclipsePlanetoidGroup;
  if (planetoidGroup) {
    const breathe = 1.0 + 0.03 * Math.sin(t * 5.2 + phaseOff) + 0.06 * ph.impactBurst;
    planetoidGroup.scale.setScalar(breathe);
    planetoidGroup.rotation.set(0.24, t * 0.95 + phaseOff, -0.14);
  }

  const coronaInner = slot.parts.tnEclipseCoronaInner;
  const coronaGold = slot.parts.tnEclipseCoronaGold;
  const coronaViolet = slot.parts.tnEclipseCoronaViolet;
  if (coronaInner) coronaInner.rotation.y = t * 0.82 + phaseOff;
  if (coronaGold) coronaGold.rotation.y = -t * 1.45 - phaseOff;
  if (coronaViolet) coronaViolet.rotation.y = t * 1.92 + phaseOff;

  const orbitShards = slot.partLists.tnEclipseOrbitShards;
  if (orbitShards) {
    for (let i = 0; i < orbitShards.length; i++) {
      const shard = orbitShards[i];
      const ang = (i / TN_ECLIPSE_ORBIT_COUNT) * TAU + t * TN_ECLIPSE_ORBIT_SPEEDS[i] + phaseOff;
      const rad = TN_ECLIPSE_ORBIT_RADII[i];
      const bobY = TN_ECLIPSE_ORBIT_Y_OFF[i] + 0.04 * Math.sin(t * 3.6 + i * 1.2);
      shard.position.set(Math.cos(ang) * rad, bobY, Math.sin(ang) * rad);
      shard.rotation.set(t * 1.6 + i, -ang, t * 1.2 - i * 0.7);
    }
  }

  // Coma layer: 4 velvet-violet gravity-wake ribbons (uMaxAlpha <= 0.34) + 3 eclipse filaments
  const comaActive = vis > 0.004 && ph.comaStrength > 0.015;
  slot.comaLayer.visible = comaActive;
  if (comaActive) {
    slot.comaLayer.position.set(ph.cometDriftX, ph.cometAltitude, ph.cometDriftZ);
    const wakeScale = clamp(0.45 + 0.65 * ph.comaStrength, 0.38, 1.12);
    slot.comaLayer.scale.set(wakeScale, wakeScale, wakeScale);
  }

  // Ejecta layer: violet-gold eclipse shockwave + 10 gravity-defying dark impact shards
  const ejectaActive =
    vis > 0.004 && (ph.shockRadius > 0.004 || ph.ejectaArc > 0.004 || ph.impactBurst > 0.004);
  slot.ejectaLayer.visible = ejectaActive;
  if (ejectaActive) {
    const shockViolet = slot.parts.tnEclipseShockViolet;
    if (shockViolet) {
      const sV = clamp(0.24 + 0.96 * ph.shockRadius, 0.20, 1.40) * rScale;
      shockViolet.scale.set(sV, 1.0, sV);
      shockViolet.rotation.y = -t * 1.25;
    }

    const shockGold = slot.parts.tnEclipseShockGold;
    if (shockGold) {
      const sG = clamp(0.20 + 0.90 * ph.shockRadius, 0.18, 1.32) * rScale;
      shockGold.scale.set(sG, 1.0, sG);
      shockGold.rotation.y = t * 1.65;
    }

    const impactShards = slot.partLists.tnEclipseImpactShards;
    if (impactShards) {
      const arc = ph.ejectaArc;
      const travel = clamp(ph.craterCataclysm * 0.84 + ph.afterglow * 0.32 + ph.meteorDescent * 0.08, 0, 1.10);
      const shardScale = clamp(0.58 + 0.54 * arc, 0.42, 1.16);
      for (let i = 0; i < impactShards.length; i++) {
        const shard = impactShards[i];
        const ang = TN_ECLIPSE_SHARD_ANGLES[i] + ph.craterCataclysm * 0.24;
        const rad = lerp(TN_ECLIPSE_SHARD_R_START[i], TN_ECLIPSE_SHARD_R_END[i], clamp(travel, 0, 1)) * rScale;
        const hover = 0.06 * Math.sin(t * 4.2 + i * 0.9 + phaseOff) * arc;
        const yPos = 0.44 + TN_ECLIPSE_SHARD_PEAK_Y[i] * arc + hover;
        shard.position.set(Math.cos(ang) * rad, Math.max(0.44, yPos), Math.sin(ang) * rad);
        shard.rotation.set(
          t * TN_ECLIPSE_SHARD_SPIN[i] + i * 0.8,
          -ang,
          t * 1.35 + i,
        );
        shard.scale.setScalar(shardScale);
      }
    }
  }
}
// <<<TEMPEST_NIGHTLORD_COMET_SPLICE_END>>>

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildCometSlotInternal(kind: CometFallKind, slotIndex: number): CometFallSlot {
  const spec = COMET_SPEC_BY_KIND.get(kind) ?? COMET_FALL_SPECS[0];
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

  const comaMat = createCometComaMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, comaMat);

  const root = new THREE.Group();
  root.name = `comet_fall_${kind}_${slotIndex}`;
  root.visible = false;

  const cometPivot = new THREE.Group();
  cometPivot.name = `comet_fall_pivot_${kind}_${slotIndex}`;
  cometPivot.rotation.order = 'YXZ';
  root.add(cometPivot);

  const groundLayer = new THREE.Group();
  groundLayer.name = `comet_fall_ground_${kind}_${slotIndex}`;
  cometPivot.add(groundLayer);

  const cometLayer = new THREE.Group();
  cometLayer.name = `comet_fall_comet_${kind}_${slotIndex}`;
  cometPivot.add(cometLayer);

  const comaLayer = new THREE.Group();
  comaLayer.name = `comet_fall_coma_${kind}_${slotIndex}`;
  cometPivot.add(comaLayer);

  const ejectaLayer = new THREE.Group();
  ejectaLayer.name = `comet_fall_ejecta_${kind}_${slotIndex}`;
  cometPivot.add(ejectaLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: CometFallBuildCtx = {
    kind,
    spec,
    groundLayer,
    cometLayer,
    comaLayer,
    ejectaLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    comaMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_zenith_comet') {
    buildSolarZenithCometSlot(ctx);
  } else if (kind === 'glacial_glacier_meteor') {
    buildGlacialGlacierMeteorSlot(ctx);
  } else if (kind === 'tempest_fulmination_star') {
    buildTempestFulminationStarSlot(ctx);
  } else {
    buildNightlordEclipseMeteorSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    cometPivot,
    groundLayer,
    cometLayer,
    comaLayer,
    ejectaLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    comaMat,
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
    phase: 'sky_lock',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.97,
  };
}

function animateCometSlot(slot: CometFallSlot, ph: CometFallPhaseState, t: number): void {
  slot.phase = ph.phase;
  slot.progress = ph.u;

  slot.comaMat.uniforms.uTime.value = t;
  slot.comaMat.uniforms.uOpacity.value = clamp(ph.visibility * ph.comaStrength * 0.94, 0, 0.94);
  slot.comaMat.uniforms.uSurge.value = ph.surge;
  slot.comaMat.uniforms.uMaxAlpha.value = slot.spec.maxShellAlpha;

  // Keep vertical scale >= 0.78 so grounded crater rims/fissures (y >= 0.022) NEVER dip below minY = 0.015m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.cometPivot.scale.set(s, Math.max(0.78, s), s);
  slot.cometPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_zenith_comet') {
    animateSolarZenithComet(slot, ph, t);
  } else if (slot.kind === 'glacial_glacier_meteor') {
    animateGlacialGlacierMeteor(slot, ph, t);
  } else if (slot.kind === 'tempest_fulmination_star') {
    animateTempestFulminationStar(slot, ph, t);
  } else {
    animateNightlordEclipseMeteor(slot, ph, t);
  }
}

function applyCometColorTint(slot: CometFallSlot, colorHex?: number): void {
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
  slot.comaMat.uniforms.uPrimaryColor.value.setRGB(
    slot.primaryRgb[0],
    slot.primaryRgb[1],
    slot.primaryRgb[2],
  );
  slot.secondaryRgb[0] = slot.spec.secondaryHdr[0];
  slot.secondaryRgb[1] = slot.spec.secondaryHdr[1];
  slot.secondaryRgb[2] = slot.spec.secondaryHdr[2];
}

/**
 * Builds a standalone sculpted 3D comet-fall model posed at mid-descent
 * (`progress = 0.34` by default) for codex previews, studio inspection, or direct scene mounting.
 */
export function createCometFallModel(
  kind: CometFallKind,
  options?: CometFallModelOpts,
): CometFallModel {
  const safeKind: CometFallKind = COMET_SPEC_BY_KIND.has(kind) ? kind : 'solar_zenith_comet';
  const slot = buildCometSlotInternal(safeKind, 0);
  const rawU = options?.progress !== undefined ? options.progress : options?.uNorm;
  const u = clamp(safeNum(rawU, 0.34), 0, 0.999);
  const t = safeNum(options?.time, 1.25);

  slot.scaleFactor = clamp(safeNum(options?.scale, slot.spec.defaultScale), 0.45, 3.0);
  slot.radiusM = clamp(safeNum(options?.radiusM, slot.spec.radiusM), 2.0, 22.0);
  slot.yaw = safeNum(options?.yaw, 0);
  applyCometColorTint(slot, options?.colorHex);

  slot.root.visible = true;
  slot.active = true;
  const ph = evalCometFallPhase(u, t, 0);
  animateCometSlot(slot, ph, t);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    cometPivot: slot.cometPivot,
    groundLayer: slot.groundLayer,
    cometLayer: slot.cometLayer,
    comaLayer: slot.comaLayer,
    ejectaLayer: slot.ejectaLayer,
    shadedMat: slot.shadedMat,
    primaryMat: slot.primaryMat,
    secondaryMat: slot.secondaryMat,
    darkCoreMat: slot.darkCoreMat,
    comaMat: slot.comaMat,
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

function extractCometVec3(v: CometFallVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (< 0.01 deg drift!). */
function extractCometAimYaw(forwardOrYaw: CometFallAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractCometVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Comet-Fall & Cataclysmic Meteor-Impact Arts VFX.
 */
export class CometFallVfxView {
  public readonly group: THREE.Group;
  private readonly slots: CometFallSlot[] = [];
  private readonly poolsByKind: Record<CometFallKind, CometFallSlot[]>;
  private readonly infoCache: CometFallSlotInfo[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'comet_fall_vfx_root';

    this.poolsByKind = {
      solar_zenith_comet: [],
      glacial_glacier_meteor: [],
      tempest_fulmination_star: [],
      nightlord_eclipse_meteor: [],
    };

    for (let k = 0; k < COMET_FALL_KINDS.length; k++) {
      const kind = COMET_FALL_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < COMET_FALL_POOL_PER_KIND; i++) {
        const slot = buildCometSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a comet fall targeted at `originGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: CometFallKind,
    originGroundPos: CometFallVec3Like,
    forwardOrYaw?: CometFallAimInput,
    opts?: CometFallSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: CometFallKind = COMET_SPEC_BY_KIND.has(kind) ? kind : 'solar_zenith_comet';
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

    const [ox, oy, oz] = extractCometVec3(originGroundPos);
    const yaw = extractCometAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const radiusM = clamp(safeNum(opts?.radiusM, chosen.spec.radiusM), 2.0, 22.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    applyCometColorTint(chosen, opts?.colorHex);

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

    const ph = evalCometFallPhase(initProg, this.simTime, chosen.phaseOffset);
    animateCometSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active comet falls with zero per-frame heap allocations. */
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
        slot.phase = 'afterglow';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalCometFallPhase(u, t, slot.phaseOffset);
      animateCometSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveSlots(): readonly CometFallSlotInfo[] {
    this.infoCache.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      this.infoCache.push({
        id: s.id,
        kind: s.kind,
        element: s.spec.element,
        phase: s.phase,
        stage: s.phase,
        progress: s.progress,
        radiusM: s.radiusM,
        yaw: s.yaw,
        active: true,
      });
    }
    return this.infoCache;
  }

  public getActiveInstances(): readonly CometFallSlotInfo[] {
    return this.getActiveSlots();
  }

  public clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.age = 0;
      s.progress = 0;
      s.phase = 'sky_lock';
      s.root.visible = false;
    }
    this.infoCache.length = 0;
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
