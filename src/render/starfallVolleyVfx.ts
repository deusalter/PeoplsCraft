/**
 * Sculpted 3D Elemental Starfall Volley & Sky-Lance Barrage Arts VFX (Milestone B40).
 *
 * Pairs 1:1 with the C40 Beacon Codex (`STARFALL_VOLLEY_IDS` & `radiusM`):
 *   1. `solar_lance_rain`        (radiusM: 7.5) — 7 sculpted gilded-bronze & dark-steel solar spears raining down at staggered dramatic angles through an overhead golden targeting halo, trailing blazing amber-gold slipstream wakes & planting into glowing sun-crater impact rings
 *   2. `glacial_icicle_hail`     (radiusM: 7.0) — 7 flat-faceted royal-sapphire glacial lances plunging from a hexagonal frosted sky-sigil crown, shattering into outward tumbling ice-crystal splinters & frost-star ground cracks
 *   3. `tempest_bolt_barrage`    (radiusM: 8.5) — 7 dragon-bronze storm-javelins descending from a swirling cobalt-gold cloud-ring compass, bridged by organic high-tessellation (segs >= 24, ZERO sawtooth zigzags!) curved lightning arcs & wind-shock impact halos
 *   4. `nightlord_comet_verdict` (radiusM: 9.0) — 7 sculpted dark-obsidian & gold dusk-comets plummeting from a fractured Dark-Sun zenith ring with sleek tapered velvet-violet & gold comet-tail wakes (low face-on alpha, ZERO shower-curtain shells!) & obsidian shock-craters
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (100% THREE.NormalBlending on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= STARFALL_VOLLEY_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.630 (<= 0.642 rotating, <= 0.65 world-space top-cap)
 *   - Smooth grazing-Fresnel organic slipstream shaders ONLY (low center alpha ~0.08-0.16, unidirectional longitudinal flow; ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots, ZERO sawtooth zigzags, ZERO shower-curtain shells)
 *   - Exact YXZ aim Euler order (0.00 deg drift), strict ground clearance (minY >= 0.01 across u in [0, 1] & extreme scales/radii)
 *   - Zero-allocation 12-slot pool (3 x 4), 4-stage choreography (sky_telegraph -> volley_plunge -> crater_shockwave -> shatter_dissolve), full NaN/Infinity sanitization & 0 unnamed nodes
 */

import * as THREE from 'three';

export const STARFALL_VOLLEY_KINDS = [
  'solar_lance_rain',
  'glacial_icicle_hail',
  'tempest_bolt_barrage',
  'nightlord_comet_verdict',
] as const;

export type StarfallVolleyKind = (typeof STARFALL_VOLLEY_KINDS)[number];
export type StarfallVolleyStage = 'sky_telegraph' | 'volley_plunge' | 'crater_shockwave' | 'shatter_dissolve';

export const STARFALL_VOLLEY_MAX_HDR = 1.80;
export const STARFALL_VOLLEY_POOL_PER_KIND = 3;
export const STARFALL_VOLLEY_POOL_SIZE = STARFALL_VOLLEY_KINDS.length * STARFALL_VOLLEY_POOL_PER_KIND; // 12 slots
export const STARFALL_PROJECTILE_COUNT = 7;

type RGB = readonly [number, number, number];

export interface StarfallVolleySpec {
  readonly key: StarfallVolleyKind;
  readonly id: StarfallVolleyKind;
  readonly label: string;
  readonly elementLabel: string;
  readonly subtitle: string;
  readonly radiusM: number;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly patternKind: number;
  readonly maxWakeAlpha: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.66 so HalfFloat + 5-mip Bloom + ACES preserves deep chroma with 0.000% whiteout)
export const STARFALL_VOLLEY_SPECS: readonly StarfallVolleySpec[] = [
  {
    key: 'solar_lance_rain',
    id: 'solar_lance_rain',
    label: 'Solar Lance Rain',
    elementLabel: 'Solar Salvo',
    subtitle: 'Sun-Spear Salvo · 7 Gilded Solar Spears & Sun-Crater Rings',
    radiusM: 7.5,
    defaultDuration: 3.10,
    defaultScale: 1.0,
    patternKind: 0.0,
    maxWakeAlpha: 0.72,
    primaryHdr: [1.58, 1.00, 0.16],
    secondaryHdr: [1.50, 0.48, 0.10],
    auraCoreRgb: [0.10, 0.036, 0.008],
    darkCoreRgb: [0.042, 0.020, 0.009],
  },
  {
    key: 'glacial_icicle_hail',
    id: 'glacial_icicle_hail',
    label: 'Glacial Icicle Hail',
    elementLabel: 'Frost Salvo',
    subtitle: 'Cryo-Lance Volley · 7 Faceted Sapphire Lances & Frost-Star Cracks',
    radiusM: 7.0,
    defaultDuration: 3.15,
    defaultScale: 1.0,
    patternKind: 1.0,
    maxWakeAlpha: 0.70,
    primaryHdr: [0.22, 1.18, 1.62],
    secondaryHdr: [0.42, 1.38, 1.54],
    auraCoreRgb: [0.016, 0.056, 0.150],
    darkCoreRgb: [0.015, 0.034, 0.088],
  },
  {
    key: 'tempest_bolt_barrage',
    id: 'tempest_bolt_barrage',
    label: 'Tempest Bolt Barrage',
    elementLabel: 'Storm Salvo',
    subtitle: 'Fulmination Salvo · 7 Bronze Storm-Javelins & Curved Lightning Arcs',
    radiusM: 8.5,
    defaultDuration: 2.95,
    defaultScale: 1.0,
    patternKind: 2.0,
    maxWakeAlpha: 0.70,
    primaryHdr: [0.18, 1.18, 1.64],
    secondaryHdr: [1.46, 1.02, 0.18],
    auraCoreRgb: [0.018, 0.040, 0.140],
    darkCoreRgb: [0.016, 0.028, 0.078],
  },
  {
    key: 'nightlord_comet_verdict',
    id: 'nightlord_comet_verdict',
    label: 'Nightlord Comet Verdict',
    elementLabel: 'Void Salvo',
    subtitle: 'Dusk-Star Fall · 7 Obsidian Dusk-Comets & Fractured Dark-Sun Zenith',
    radiusM: 9.0,
    defaultDuration: 3.30,
    defaultScale: 1.0,
    patternKind: 3.0,
    maxWakeAlpha: 0.64,
    primaryHdr: [0.98, 0.30, 1.56],
    secondaryHdr: [1.48, 0.96, 0.20],
    auraCoreRgb: [0.026, 0.008, 0.050],
    darkCoreRgb: [0.012, 0.007, 0.024],
  },
];

const VOLLEY_SPEC_BY_KIND = new Map<StarfallVolleyKind, StarfallVolleySpec>(
  STARFALL_VOLLEY_SPECS.map((s) => [s.key, s]),
);

export type StarfallVolleyVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type StarfallVolleyAimInput = number | StarfallVolleyVec3Like;

export interface StarfallVolleySpawnOpts {
  readonly scale?: number;
  readonly radiusM?: number;
  readonly duration?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface StarfallVolleyModelOpts {
  readonly progress?: number;
  readonly uNorm?: number;
  readonly scale?: number;
  readonly radiusM?: number;
  readonly time?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

export interface StarfallVolleyInstance {
  readonly id: number;
  readonly kind: StarfallVolleyKind;
  readonly stage: StarfallVolleyStage;
  readonly progress: number;
  readonly radiusM: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface StarfallVolleyModel {
  readonly kind: StarfallVolleyKind;
  readonly spec: StarfallVolleySpec;
  readonly root: THREE.Group;
  readonly volleyPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly skyLayer: THREE.Group;
  readonly projectileLayer: THREE.Group;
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
// 1. Math Helpers, 7-Impact Constellation, sRGB-to-Linear Shading & Geometry
// ============================================================================

const TAU = Math.PI * 2;

export interface StarfallSlotSite {
  readonly x: number;      // Impact ground X (nominal, scaled by rScale)
  readonly z: number;      // Impact ground Z (nominal, scaled by rScale)
  readonly tiltX: number;  // Dramatic plunge pitch tilt (rad)
  readonly tiltZ: number;  // Dramatic plunge roll tilt (rad)
  readonly stagger: number;// Normalized plunge delay offset (0.00..0.34)
  readonly lengthScale: number;
  readonly azimuth: number;
}

/**
 * Deterministic 7-impact staggered salvo constellation:
 * Site 0 strikes near-front-right (leaving (0, 0, 0) clear for a hero silhouette!),
 * while Sites 1..6 ring the impact zone at balanced asymmetric radii (<= 2.32m,
 * every pairwise separation >= 1.70m -> strictly 0 crater-pair or perimeter overlaps!)
 * with converging-origin plunge tilts (sign(tiltZ) === sign(x), sign(tiltX) === -sign(z))
 * so all 7 projectiles launch cleanly from INSIDE the overhead sky-sigil aperture and
 * radiate downward into the 7 grounded craters!
 */
const STARFALL_SITES: readonly StarfallSlotSite[] = [
  { x: 0.52, z: 0.48, tiltX: -0.12, tiltZ: 0.14, stagger: 0.00, lengthScale: 1.12, azimuth: 0.75 },
  { x: -1.68, z: 1.38, tiltX: -0.14, tiltZ: -0.17, stagger: 0.12, lengthScale: 1.00, azimuth: 2.45 },
  { x: 1.78, z: -1.26, tiltX: 0.13, tiltZ: 0.18, stagger: 0.24, lengthScale: 1.04, azimuth: -0.62 },
  { x: -0.48, z: -2.14, tiltX: 0.20, tiltZ: -0.05, stagger: 0.36, lengthScale: 0.96, azimuth: -1.79 },
  { x: 2.20, z: 0.74, tiltX: -0.08, tiltZ: 0.21, stagger: 0.48, lengthScale: 0.94, azimuth: 0.32 },
  { x: -2.14, z: -0.82, tiltX: 0.09, tiltZ: -0.21, stagger: 0.60, lengthScale: 1.02, azimuth: -2.78 },
  { x: 0.24, z: 2.30, tiltX: -0.21, tiltZ: 0.04, stagger: 0.72, lengthScale: 0.98, azimuth: 1.47 },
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

/** Sets an HDR color while strictly clamping every channel to <= STARFALL_VOLLEY_MAX_HDR (1.80). */
function setVolleyHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.66,
): void {
  const cap = Math.min(safeNum(maxCap, 1.66), STARFALL_VOLLEY_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface VolleyBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const VOLLEY_KEY_DIR = new THREE.Vector3(0.44, 0.78, 0.44).normalize();
const VOLLEY_FILL_DIR = new THREE.Vector3(-0.56, 0.30, -0.77).normalize();
const VOLLEY_VIEW_DIR = new THREE.Vector3(0.30, 0.48, 0.82).normalize();
const VOLLEY_HALF_VEC = new THREE.Vector3().addVectors(VOLLEY_KEY_DIR, VOLLEY_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.630 on EVERY vertex (strictly <= 0.642
 * on rotating parts and <= 0.65 world-space top-cap luminance under any rotation or tilt).
 */
function bakeVolleySculptedGeo(
  geo: THREE.BufferGeometry,
  opts: VolleyBakeOpts,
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

    const keyDot = Math.max(0, nx * VOLLEY_KEY_DIR.x + ny * VOLLEY_KEY_DIR.y + nz * VOLLEY_KEY_DIR.z);
    const fillDot = Math.max(0, nx * VOLLEY_FILL_DIR.x + ny * VOLLEY_FILL_DIR.y + nz * VOLLEY_FILL_DIR.z);
    const hemi = 0.28 + 0.28 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * VOLLEY_VIEW_DIR.x + ny * VOLLEY_VIEW_DIR.y + nz * VOLLEY_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.86;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * VOLLEY_HALF_VEC.x + ny * VOLLEY_HALF_VEC.y + nz * VOLLEY_HALF_VEC.z);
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

export interface VolleyLoftRing {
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
 * Builds a sculpted multi-ring faceted lofted mesh (solar spears, royal-sapphire glacial lances,
 * fluted dragon-bronze storm-javelins, craggy dark-obsidian dusk-comets, tapered slipstream
 * wake cones, tumbling octahedral ice/obsidian splinters).
 */
function buildVolleyLoftGeo(
  rings: readonly VolleyLoftRing[],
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
    bakeVolleySculptedGeo(geo, {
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
 * Builds a sleek beveled impact crater ring, overhead targeting halo, fractured Dark-Sun
 * zenith ring, or wind-shock halo (`y >= yBase`).
 */
function buildVolleyRingGeo(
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
    readonly shade?: VolleyBakeOpts;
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
    bakeVolleySculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered spear wing / javelin vane / frost-star ground crack
 * blade / targeting pointer along +X (or centered `-len/2..+len/2`).
 */
function buildVolleyFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 8,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: VolleyBakeOpts;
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
    bakeVolleySculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a high-tessellation sculpted 3D tube/filament along arbitrary control points.
 * Supports `segs >= 24` smooth organic curved multi-octave lightning arcs bridging the 7
 * storm-javelins (ZERO uniform sawtooth zigzags!) and sweeping comet/spear ribbons.
 */
function buildVolleyTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: VolleyBakeOpts;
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
    bakeVolleySculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Smooth Grazing Fresnel-Rim & Unidirectional FBM Slipstream Wake Shader
// ============================================================================

const VOLLEY_AURA_VERT = /* glsl */ `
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
 * Smooth grazing Fresnel-rim & unidirectional longitudinal FBM slipstream wake shader.
 * - Low face-on center alpha (~0.09..0.15) so solid gilded spears, faceted sapphire lances,
 *   bronze javelins, and craggy obsidian dusk-comets remain crisp inside their wakes!
 * - Unidirectional downward streak flow along vUv.y (ZERO fishnets, ZERO crossing-sine polka-dots,
 *   ZERO opaque shower-curtain shells!).
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.68)) <= 1.80 HDR.
 */
const VOLLEY_AURA_FRAG = /* glsl */ `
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

    float uAng = vUv.x * 6.2831853;
    vec2 seamUv = vec2(cos(uAng), sin(uAng));
    float v = clamp(vUv.y, 0.0, 1.0);
    float speed = uPatternKind < 1.5 ? 2.8 : 3.4;
    float flowV = v * 4.2 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.75 + seamUv.y * 0.80, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.05 - seamUv.x * 0.78, flowV * 1.38 + nA * 0.82));
    float stream = smoothstep(0.35, 0.85, nB);

    // Taper smoothly at nose (v=0) and dissolve tail cleanly toward top (v=1)
    float endFade = smoothstep(0.0, 0.10, v) * (1.0 - smoothstep(0.55, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.64 + v * 0.38, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.05 + stream * 0.38 * (0.30 + 0.70 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.68));

    float centerAlpha = 0.09 + 0.06 * stream;
    float edgeAlpha = 0.72 + 0.14 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, uMaxAlpha);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createVolleyAuraMaterial(spec: StarfallVolleySpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VOLLEY_AURA_VERT,
    fragmentShader: VOLLEY_AURA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.88 },
      uSurge: { value: 0.5 },
      uMaxAlpha: { value: spec.maxWakeAlpha },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Starfall Volley Choreography & Pool Slot Contract
// ============================================================================

export interface StarfallVolleyPhaseState {
  readonly u: number;
  readonly stage: StarfallVolleyStage;
  readonly skyTelegraph: number;    // 0..1 during overhead sky-sigil telegraph (0.00..0.18)
  readonly volleyPlunge: number;    // 0..1 during staggered 7-projectile plunge (0.18..0.46)
  readonly craterShockwave: number; // 0..1 during impaled crater shockwave hold (0.46..0.74)
  readonly shatterDissolve: number; // 0..1 during shattering dissolve (0.74..1.00)
  readonly skySigilScale: number;   // Overhead halo/crown unfold & breathe
  readonly plungeMaster: number;    // 0..1.35 master drive feeding per-projectile stagger curves
  readonly perimeterShock: number;  // Outer crater shock-ring expansion (1.18x overshoot!)
  readonly debrisBurst: number;     // Shattering splinters & crater debris progression (0..1)
  readonly surge: number;           // 0..1 energetic glow boost
  readonly visibility: number;      // Overall opacity envelope
}

const VOLLEY_PHASE_SCRATCH: {
  u: number;
  stage: StarfallVolleyStage;
  skyTelegraph: number;
  volleyPlunge: number;
  craterShockwave: number;
  shatterDissolve: number;
  skySigilScale: number;
  plungeMaster: number;
  perimeterShock: number;
  debrisBurst: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'sky_telegraph',
  skyTelegraph: 0,
  volleyPlunge: 0,
  craterShockwave: 0,
  shatterDissolve: 0,
  skySigilScale: 0.25,
  plungeMaster: 0,
  perimeterShock: 0.25,
  debrisBurst: 0,
  surge: 0.5,
  visibility: 1,
};

function evalStarfallVolleyPhase(uRaw: number, t: number, phaseOffset: number): StarfallVolleyPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const hum = 0.5 + 0.5 * Math.sin(t * 5.2 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    const snap = easeOutBack(a, 1.55);
    VOLLEY_PHASE_SCRATCH.u = u;
    VOLLEY_PHASE_SCRATCH.stage = 'sky_telegraph';
    VOLLEY_PHASE_SCRATCH.skyTelegraph = a;
    VOLLEY_PHASE_SCRATCH.volleyPlunge = 0;
    VOLLEY_PHASE_SCRATCH.craterShockwave = 0;
    VOLLEY_PHASE_SCRATCH.shatterDissolve = 0;
    VOLLEY_PHASE_SCRATCH.skySigilScale = clamp(lerp(0.24, 1.02, snap), 0.22, 1.12);
    VOLLEY_PHASE_SCRATCH.plungeMaster = 0;
    VOLLEY_PHASE_SCRATCH.perimeterShock = lerp(0.26, 0.52, easeOutCubic(a));
    VOLLEY_PHASE_SCRATCH.debrisBurst = 0;
    VOLLEY_PHASE_SCRATCH.surge = 0.48 + 0.38 * a;
    VOLLEY_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.24, a);
  } else if (u < 0.46) {
    const p = (u - 0.18) / 0.28;
    VOLLEY_PHASE_SCRATCH.u = u;
    VOLLEY_PHASE_SCRATCH.stage = 'volley_plunge';
    VOLLEY_PHASE_SCRATCH.skyTelegraph = 1;
    VOLLEY_PHASE_SCRATCH.volleyPlunge = p;
    VOLLEY_PHASE_SCRATCH.craterShockwave = 0;
    VOLLEY_PHASE_SCRATCH.shatterDissolve = 0;
    VOLLEY_PHASE_SCRATCH.skySigilScale = 1.0 + 0.08 * Math.sin(p * Math.PI);
    // Drives staggered impacts: at p=0.64 (u=0.36), sites 0..2 are impaled while sites 3..6 streak mid-air down from the sky-sigil!
    VOLLEY_PHASE_SCRATCH.plungeMaster = lerp(0.0, 1.10, p);
    VOLLEY_PHASE_SCRATCH.perimeterShock = lerp(0.52, 1.06, easeOutCubic(p));
    VOLLEY_PHASE_SCRATCH.debrisBurst = lerp(0.0, 0.48, easeOutCubic(clamp((p - 0.15) / 0.85, 0, 1)));
    VOLLEY_PHASE_SCRATCH.surge = 0.90 + 0.10 * Math.sin(p * Math.PI * 3.0);
    VOLLEY_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.74) {
    const c = (u - 0.46) / 0.28;
    const shockSnap = easeOutBack(clamp(c / 0.45, 0, 1), 2.10);
    VOLLEY_PHASE_SCRATCH.u = u;
    VOLLEY_PHASE_SCRATCH.stage = 'crater_shockwave';
    VOLLEY_PHASE_SCRATCH.skyTelegraph = 1;
    VOLLEY_PHASE_SCRATCH.volleyPlunge = 1;
    VOLLEY_PHASE_SCRATCH.craterShockwave = c;
    VOLLEY_PHASE_SCRATCH.shatterDissolve = 0;
    VOLLEY_PHASE_SCRATCH.skySigilScale = lerp(1.0, 0.92, c) + 0.025 * Math.sin(t * 4.2 + phaseOffset);
    VOLLEY_PHASE_SCRATCH.plungeMaster = 1.10;
    VOLLEY_PHASE_SCRATCH.perimeterShock = clamp(lerp(0.92, 1.08, shockSnap), 0.90, 1.18);
    VOLLEY_PHASE_SCRATCH.debrisBurst = lerp(0.48, 0.84, easeOutCubic(c));
    VOLLEY_PHASE_SCRATCH.surge = 0.74 + 0.22 * hum;
    VOLLEY_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const d = (u - 0.74) / 0.26;
    const ease = smoothstep(0, 1, d);
    const vis = 1 - easeOutCubic(d);
    VOLLEY_PHASE_SCRATCH.u = u;
    VOLLEY_PHASE_SCRATCH.stage = 'shatter_dissolve';
    VOLLEY_PHASE_SCRATCH.skyTelegraph = 1;
    VOLLEY_PHASE_SCRATCH.volleyPlunge = 1;
    VOLLEY_PHASE_SCRATCH.craterShockwave = 1;
    VOLLEY_PHASE_SCRATCH.shatterDissolve = d;
    VOLLEY_PHASE_SCRATCH.skySigilScale = lerp(0.92, 0.42, ease);
    VOLLEY_PHASE_SCRATCH.plungeMaster = 1.10;
    VOLLEY_PHASE_SCRATCH.perimeterShock = lerp(1.08, 1.22, easeOutCubic(d));
    VOLLEY_PHASE_SCRATCH.debrisBurst = lerp(0.84, 1.0, easeOutCubic(d));
    VOLLEY_PHASE_SCRATCH.surge = lerp(0.72, 0.08, ease);
    VOLLEY_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return VOLLEY_PHASE_SCRATCH;
}

/**
 * Evaluates a single projectile's plunge progress (0 = poised in sky-sigil, 1 = impaled in crater)
 * from `ph.plungeMaster` and `site.stagger`.
 */
function evalProjectilePlunge(plungeMaster: number, stagger: number): number {
  const local = clamp((plungeMaster - stagger) / 0.36, 0, 1);
  return easeInCubic(local);
}

interface StarfallVolleyBuildCtx {
  readonly kind: StarfallVolleyKind;
  readonly spec: StarfallVolleySpec;
  readonly groundLayer: THREE.Group;
  readonly skyLayer: THREE.Group;
  readonly projectileLayer: THREE.Group;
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

interface StarfallVolleySlot {
  readonly kind: StarfallVolleyKind;
  readonly spec: StarfallVolleySpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly volleyPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly skyLayer: THREE.Group;
  readonly projectileLayer: THREE.Group;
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
  radiusM: number;
  scaleFactor: number;
  yaw: number;
  stage: StarfallVolleyStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Archetype 1 (solar_lance_rain) & Archetype 2 (glacial_icicle_hail)
// Splice fragment for src/render/starfallVolleyVfx.ts (Milestone B40)
// ============================================================================

const SG_SKY_HALO_Y = 4.95;
const SG_GLACIAL_CROWN_Y = 4.90;
const SG_TIP_CLEARANCE_Y = 0.105;
const SG_PLUNGE_SLIDE_DIST = 3.60;
const SG_CRATER_SCORCH_Y = 0.022;
const SG_CRATER_BEZEL_Y = 0.027;
const SG_CRATER_GLOW_Y = 0.032;
const SG_CRATER_ACCENT_Y = 0.037;

interface SgDebrisSeed {
  readonly siteIdx: number;
  readonly azOffset: number;
  readonly radialDist: number;
  readonly peakHeight: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly scale: number;
}

const SG_DEBRIS_SEEDS: readonly SgDebrisSeed[] = [
  { siteIdx: 0, azOffset: 0.42, radialDist: 1.15, peakHeight: 1.38, spinX: 5.2, spinY: 3.6, spinZ: -4.4, scale: 1.06 },
  { siteIdx: 0, azOffset: 3.48, radialDist: 0.96, peakHeight: 1.12, spinX: -4.6, spinY: 5.1, spinZ: 3.2, scale: 0.88 },
  { siteIdx: 1, azOffset: 1.05, radialDist: 1.24, peakHeight: 1.46, spinX: 4.8, spinY: -4.2, spinZ: 5.0, scale: 1.00 },
  { siteIdx: 1, azOffset: 4.12, radialDist: 1.02, peakHeight: 1.18, spinX: -5.4, spinY: 3.4, spinZ: -3.8, scale: 0.92 },
  { siteIdx: 2, azOffset: 0.68, radialDist: 1.18, peakHeight: 1.34, spinX: 3.9, spinY: 5.5, spinZ: -4.7, scale: 1.04 },
  { siteIdx: 2, azOffset: 3.85, radialDist: 0.92, peakHeight: 1.08, spinX: -4.2, spinY: -4.8, spinZ: 4.1, scale: 0.86 },
  { siteIdx: 3, azOffset: 1.38, radialDist: 1.28, peakHeight: 1.52, spinX: 5.6, spinY: 3.9, spinZ: 4.5, scale: 0.98 },
  { siteIdx: 3, azOffset: 4.55, radialDist: 1.04, peakHeight: 1.22, spinX: -3.8, spinY: 5.2, spinZ: -5.1, scale: 0.90 },
  { siteIdx: 4, azOffset: 0.28, radialDist: 1.14, peakHeight: 1.30, spinX: 4.5, spinY: -5.0, spinZ: 3.7, scale: 1.02 },
  { siteIdx: 4, azOffset: 3.22, radialDist: 0.98, peakHeight: 1.15, spinX: -5.1, spinY: 4.1, spinZ: -4.3, scale: 0.84 },
  { siteIdx: 5, azOffset: 1.72, radialDist: 1.22, peakHeight: 1.42, spinX: 4.3, spinY: 4.7, spinZ: 5.4, scale: 1.08 },
  { siteIdx: 5, azOffset: 4.88, radialDist: 1.06, peakHeight: 1.16, spinX: -4.9, spinY: -3.6, spinZ: 3.9, scale: 0.89 },
  { siteIdx: 6, azOffset: 0.92, radialDist: 1.20, peakHeight: 1.36, spinX: 5.0, spinY: 4.4, spinZ: -4.9, scale: 0.96 },
  { siteIdx: 6, azOffset: 4.02, radialDist: 0.94, peakHeight: 1.10, spinX: -4.4, spinY: 5.3, spinZ: 4.2, scale: 0.91 },
];

function sgEvalImpactElapsed(plungeMaster: number, stagger: number): number {
  return clamp((plungeMaster - (stagger + 0.44)) / 0.36, 0, 1);
}

function sgEvalCraterPop(plungeMaster: number, stagger: number): number {
  const imp = sgEvalImpactElapsed(plungeMaster, stagger);
  if (imp <= 0) return 0;
  const pop = easeOutBack(clamp(imp / 0.52, 0, 1), 2.25);
  return clamp(lerp(0.32, 1.0, pop), 0.28, 1.20);
}

// ----------------------------------------------------------------------------
// Archetype 1: Solar Lance Rain (Solar Salvo — Sun-Spear Salvo)
// ----------------------------------------------------------------------------

function buildSolarLanceRainSlot(ctx: StarfallVolleyBuildCtx): void {
  const { groundLayer, skyLayer, projectileLayer, debrisLayer } = ctx;
  const { shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat, trackGeo } = ctx;

  // --- 1. Overhead Golden Targeting Halo (skyLayer at y = 4.95m) ---
  const skyHalo = new THREE.Group();
  skyHalo.name = 'sg_sky_halo';
  skyHalo.position.set(0, SG_SKY_HALO_Y, 0);
  skyLayer.add(skyHalo);
  ctx.parts.sg_sky_halo = skyHalo;

  const skyOuterRing = new THREE.Group();
  skyOuterRing.name = 'sg_sky_outer_ring';
  skyHalo.add(skyOuterRing);
  ctx.parts.sg_sky_outer_ring = skyOuterRing;

  const skyFrameGeo = trackGeo(
    buildVolleyRingGeo(2.45, 2.74, 0.09, 48, {
      yBase: 0.0,
      crestLift: 0.03,
      bevelRatio: 0.22,
    }),
  );
  const skyFrameMesh = new THREE.Mesh(skyFrameGeo, darkCoreMat);
  skyFrameMesh.name = 'sg_sky_bronze_frame';
  skyOuterRing.add(skyFrameMesh);

  const skySunburstGeo = trackGeo(
    buildVolleyRingGeo(2.50, 2.68, 0.115, 48, {
      yBase: 0.015,
      crestLift: 0.045,
      scallopFreq: 12,
      scallopAmp: 0.07,
      innerScallopAmp: 0.025,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x8c5e18,
        rimHex: 0xe0a232,
        aoStrength: 0.30,
        metallicSpec: 0.55,
      },
    }),
  );
  const skySunburstMesh = new THREE.Mesh(skySunburstGeo, shadedMat);
  skySunburstMesh.name = 'sg_sky_sunburst_bezel';
  skyOuterRing.add(skySunburstMesh);

  const skyCrestGeo = trackGeo(
    buildVolleyRingGeo(2.56, 2.63, 0.06, 48, {
      yBase: 0.068,
      crestLift: 0.02,
      scallopFreq: 12,
      scallopAmp: 0.045,
    }),
  );
  const skyCrestMesh = new THREE.Mesh(skyCrestGeo, primaryMat);
  skyCrestMesh.name = 'sg_sky_outer_crest';
  skyOuterRing.add(skyCrestMesh);

  const pointerGeo = trackGeo(
    buildVolleyFinGeo(0.70, 0.092, 0.04, 8, {
      archY: 0.0,
      taperStart: 0.26,
    }),
  );
  const outerRayGeo = trackGeo(
    buildVolleyFinGeo(0.54, 0.078, 0.034, 7, {
      archY: 0.0,
      taperStart: 0.25,
      shade: {
        baseHex: 0x8c5e18,
        rimHex: 0xe0a232,
        aoStrength: 0.26,
        metallicSpec: 0.56,
      },
    }),
  );
  const skyPointers: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const pointerPivot = new THREE.Group();
    pointerPivot.name = `sg_sky_pointer_pivot_${i}`;
    pointerPivot.rotation.y = a;
    skyOuterRing.add(pointerPivot);

    const pointerMesh = new THREE.Mesh(pointerGeo, secondaryMat);
    pointerMesh.name = `sg_sky_pointer_${i}`;
    pointerMesh.position.set(2.44, 0.055, 0);
    pointerMesh.rotation.set(Math.PI * 0.5, 0, Math.PI);
    pointerPivot.add(pointerMesh);
    skyPointers.push(pointerPivot);

    const rayPivot = new THREE.Group();
    rayPivot.name = `sg_sky_ray_pivot_${i}`;
    rayPivot.rotation.y = a + TAU / 12;
    skyOuterRing.add(rayPivot);

    const rayMesh = new THREE.Mesh(outerRayGeo, shadedMat);
    rayMesh.name = `sg_sky_ray_${i}`;
    rayMesh.position.set(2.65, 0.048, 0);
    rayMesh.rotation.x = Math.PI * 0.5;
    rayPivot.add(rayMesh);
  }
  ctx.partLists.sg_sky_pointers = skyPointers;

  const skyInnerRing = new THREE.Group();
  skyInnerRing.name = 'sg_sky_inner_ring';
  skyHalo.add(skyInnerRing);
  ctx.parts.sg_sky_inner_ring = skyInnerRing;

  const innerFrameGeo = trackGeo(
    buildVolleyRingGeo(1.32, 1.54, 0.075, 36, {
      yBase: -0.015,
      crestLift: 0.02,
    }),
  );
  const innerFrameMesh = new THREE.Mesh(innerFrameGeo, darkCoreMat);
  innerFrameMesh.name = 'sg_sky_inner_frame';
  skyInnerRing.add(innerFrameMesh);

  const innerTargetGeo = trackGeo(
    buildVolleyRingGeo(1.38, 1.48, 0.085, 36, {
      yBase: 0.012,
      crestLift: 0.025,
      scallopFreq: 6,
      scallopAmp: 0.028,
    }),
  );
  const innerTargetMesh = new THREE.Mesh(innerTargetGeo, primaryMat);
  innerTargetMesh.name = 'sg_sky_inner_target';
  skyInnerRing.add(innerTargetMesh);

  const astrolabeArcGeo = trackGeo(
    buildVolleyRingGeo(1.88, 2.02, 0.075, 16, {
      yBase: 0.008,
      crestLift: 0.022,
      arcAngle: TAU / 3 - 0.36,
      shade: {
        baseHex: 0x8c5e18,
        rimHex: 0xe0a232,
        aoStrength: 0.28,
        metallicSpec: 0.54,
      },
    }),
  );
  for (let i = 0; i < 3; i++) {
    const arcMesh = new THREE.Mesh(astrolabeArcGeo, shadedMat);
    arcMesh.name = `sg_sky_astrolabe_arc_${i}`;
    arcMesh.rotation.y = (i / 3) * TAU + 0.18;
    skyInnerRing.add(arcMesh);
  }

  // --- 2. Shared Sculpted Gilded-Bronze & Dark-Steel Solar Spear Geometries ---
  const spearHeadGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.0, rx: 0.004, rz: 0.004 },
        { y: 0.14, rx: 0.056, rz: 0.028 },
        { y: 0.36, rx: 0.106, rz: 0.044 },
        { y: 0.56, rx: 0.092, rz: 0.040 },
        { y: 0.72, rx: 0.068, rz: 0.036 },
        { y: 0.78, rx: 0.052, rz: 0.034 },
      ],
      4,
      0x241d18,
      0xdda030,
      { flatFacet: true, aoStrength: 0.26, metallicSpec: 0.64 },
    ),
  );

  const spearFullerGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.12, rx: 0.005, rz: 0.006 },
        { y: 0.34, rx: 0.038, rz: 0.049 },
        { y: 0.54, rx: 0.032, rz: 0.044 },
        { y: 0.70, rx: 0.010, rz: 0.014 },
      ],
      4,
      0xffb830,
      0xffd060,
      { bakeColor: false },
    ),
  );

  const spearCollarGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.72, rx: 0.056 },
        { y: 0.80, rx: 0.104 },
        { y: 0.89, rx: 0.092 },
        { y: 0.96, rx: 0.060 },
      ],
      6,
      0x1c1208,
      0x8c5e18,
      { bakeColor: false },
    ),
  );

  const spearWingGeo = trackGeo(
    buildVolleyFinGeo(0.36, 0.072, 0.026, 8, {
      archY: 0.085,
      taperStart: 0.25,
      shade: {
        baseHex: 0x8e601a,
        rimHex: 0xe2a434,
        aoStrength: 0.28,
        metallicSpec: 0.62,
      },
    }),
  );

  const spearShaftGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.86, rx: 0.052, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 1.18, rx: 0.036, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 1.56, rx: 0.045, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 1.96, rx: 0.034, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 2.26, rx: 0.050, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 2.38, rx: 0.038, ridgeAmp: 0.06, ridgeFreq: 6 },
      ],
      6,
      0x5c3c12,
      0xc88a28,
      { aoStrength: 0.30, metallicSpec: 0.54 },
    ),
  );

  const spearPommelGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 2.36, rx: 0.018 },
        { y: 2.48, rx: 0.092 },
        { y: 2.64, rx: 0.006 },
      ],
      4,
      0xffb830,
      0xffd060,
      { bakeColor: false },
    ),
  );

  const spearFletchGeo = trackGeo(
    buildVolleyFinGeo(0.24, 0.044, 0.016, 6, {
      archY: 0.035,
      taperStart: 0.28,
    }),
  );

  const spearWakeGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.12, rx: 0.075 },
        { y: 0.55, rx: 0.135 },
        { y: 1.18, rx: 0.185 },
        { y: 1.80, rx: 0.220 },
        { y: 2.28, rx: 0.240 },
      ],
      14,
      0xffb830,
      0xffd060,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );

  // --- 3. Instantiate 7 Solar Spears ---
  const spearPivots: THREE.Object3D[] = [];
  const spearSlides: THREE.Object3D[] = [];
  const spearWakes: THREE.Object3D[] = [];

  for (let i = 0; i < STARFALL_SITES.length; i++) {
    const site = STARFALL_SITES[i];
    const pivot = new THREE.Group();
    pivot.name = `sg_spear_pivot_${i}`;
    pivot.position.set(site.x, SG_TIP_CLEARANCE_Y, site.z);
    pivot.rotation.set(site.tiltX, 0, site.tiltZ);
    projectileLayer.add(pivot);
    spearPivots.push(pivot);

    const slide = new THREE.Group();
    slide.name = `sg_spear_slide_${i}`;
    slide.position.set(0, SG_PLUNGE_SLIDE_DIST, 0);
    slide.rotation.y = site.azimuth;
    pivot.add(slide);
    spearSlides.push(slide);

    const headMesh = new THREE.Mesh(spearHeadGeo, shadedMat);
    headMesh.name = `sg_spear_head_${i}`;
    slide.add(headMesh);

    const fullerMesh = new THREE.Mesh(spearFullerGeo, primaryMat);
    fullerMesh.name = `sg_spear_fuller_${i}`;
    slide.add(fullerMesh);

    const collarMesh = new THREE.Mesh(spearCollarGeo, darkCoreMat);
    collarMesh.name = `sg_spear_collar_${i}`;
    slide.add(collarMesh);

    const wingL = new THREE.Mesh(spearWingGeo, shadedMat);
    wingL.name = `sg_spear_wing_l_${i}`;
    wingL.position.set(0.042, 0.80, 0);
    wingL.rotation.z = 0.42;
    slide.add(wingL);

    const wingR = new THREE.Mesh(spearWingGeo, shadedMat);
    wingR.name = `sg_spear_wing_r_${i}`;
    wingR.position.set(-0.042, 0.80, 0);
    wingR.rotation.set(0, Math.PI, 0.42);
    slide.add(wingR);

    const shaftMesh = new THREE.Mesh(spearShaftGeo, shadedMat);
    shaftMesh.name = `sg_spear_shaft_${i}`;
    slide.add(shaftMesh);

    const pommelMesh = new THREE.Mesh(spearPommelGeo, primaryMat);
    pommelMesh.name = `sg_spear_pommel_${i}`;
    slide.add(pommelMesh);

    const fletchA = new THREE.Mesh(spearFletchGeo, secondaryMat);
    fletchA.name = `sg_spear_fletch_a_${i}`;
    fletchA.position.set(0.03, 2.18, 0);
    fletchA.rotation.z = 0.65;
    slide.add(fletchA);

    const fletchB = new THREE.Mesh(spearFletchGeo, secondaryMat);
    fletchB.name = `sg_spear_fletch_b_${i}`;
    fletchB.position.set(-0.03, 2.18, 0);
    fletchB.rotation.set(0, Math.PI, 0.65);
    slide.add(fletchB);

    const wakeMesh = new THREE.Mesh(spearWakeGeo, auraMat);
    wakeMesh.name = `sg_spear_wake_${i}`;
    slide.add(wakeMesh);
    spearWakes.push(wakeMesh);
  }
  ctx.partLists.sg_spear_pivots = spearPivots;
  ctx.partLists.sg_spear_slides = spearSlides;
  ctx.partLists.sg_spear_wakes = spearWakes;

  // --- 4. 7 Glowing Sun-Crater Impact Rings + Outer Salvo Perimeter Ring ---
  const craterScorchGeo = trackGeo(
    buildVolleyRingGeo(0.22, 0.56, 0.014, 24, {
      yBase: SG_CRATER_SCORCH_Y,
      crestLift: 0.008,
      scallopFreq: 8,
      scallopAmp: 0.030,
    }),
  );
  const craterBronzeGeo = trackGeo(
    buildVolleyRingGeo(0.28, 0.51, 0.024, 24, {
      yBase: SG_CRATER_BEZEL_Y,
      crestLift: 0.022,
      scallopFreq: 8,
      scallopAmp: 0.022,
      shade: {
        baseHex: 0x7c4f14,
        rimHex: 0xdca030,
        aoStrength: 0.30,
        metallicSpec: 0.52,
      },
    }),
  );
  const craterShockGeo = trackGeo(
    buildVolleyRingGeo(0.32, 0.44, 0.016, 24, {
      yBase: SG_CRATER_GLOW_Y,
      crestLift: 0.014,
      scallopFreq: 8,
      scallopAmp: 0.016,
    }),
  );
  const craterPulseGeo = trackGeo(
    buildVolleyRingGeo(0.48, 0.55, 0.010, 24, {
      yBase: SG_CRATER_ACCENT_Y,
      crestLift: 0.006,
    }),
  );

  const craters: THREE.Object3D[] = [];
  for (let i = 0; i < STARFALL_SITES.length; i++) {
    const site = STARFALL_SITES[i];
    const craterGroup = new THREE.Group();
    craterGroup.name = `sg_crater_${i}`;
    craterGroup.position.set(site.x, 0, site.z);
    craterGroup.rotation.y = site.azimuth;
    craterGroup.visible = false;
    groundLayer.add(craterGroup);
    craters.push(craterGroup);

    const scorchMesh = new THREE.Mesh(craterScorchGeo, darkCoreMat);
    scorchMesh.name = `sg_crater_scorch_${i}`;
    craterGroup.add(scorchMesh);

    const bronzeMesh = new THREE.Mesh(craterBronzeGeo, shadedMat);
    bronzeMesh.name = `sg_crater_bronze_${i}`;
    craterGroup.add(bronzeMesh);

    const shockMesh = new THREE.Mesh(craterShockGeo, primaryMat);
    shockMesh.name = `sg_crater_shock_${i}`;
    craterGroup.add(shockMesh);

    const pulseMesh = new THREE.Mesh(craterPulseGeo, secondaryMat);
    pulseMesh.name = `sg_crater_pulse_${i}`;
    craterGroup.add(pulseMesh);
  }
  ctx.partLists.sg_craters = craters;

  const perimGroup = new THREE.Group();
  perimGroup.name = 'sg_perimeter_ring';
  groundLayer.add(perimGroup);
  ctx.parts.sg_perimeter_ring = perimGroup;

  const perimDarkGeo = trackGeo(
    buildVolleyRingGeo(3.34, 3.66, 0.014, 48, {
      yBase: SG_CRATER_SCORCH_Y,
      crestLift: 0.008,
    }),
  );
  const perimDarkMesh = new THREE.Mesh(perimDarkGeo, darkCoreMat);
  perimDarkMesh.name = 'sg_perimeter_dark';
  perimGroup.add(perimDarkMesh);

  const perimBronzeGeo = trackGeo(
    buildVolleyRingGeo(3.38, 3.60, 0.022, 48, {
      yBase: SG_CRATER_BEZEL_Y,
      crestLift: 0.018,
      scallopFreq: 16,
      scallopAmp: 0.034,
      shade: {
        baseHex: 0x825416,
        rimHex: 0xdca030,
        aoStrength: 0.28,
        metallicSpec: 0.54,
      },
    }),
  );
  const perimBronzeMesh = new THREE.Mesh(perimBronzeGeo, shadedMat);
  perimBronzeMesh.name = 'sg_perimeter_bronze';
  perimGroup.add(perimBronzeMesh);

  const perimGoldGeo = trackGeo(
    buildVolleyRingGeo(3.44, 3.54, 0.016, 48, {
      yBase: SG_CRATER_GLOW_Y,
      crestLift: 0.012,
    }),
  );
  const perimGoldMesh = new THREE.Mesh(perimGoldGeo, primaryMat);
  perimGoldMesh.name = 'sg_perimeter_gold';
  perimGroup.add(perimGoldMesh);

  const perimEmberGeo = trackGeo(
    buildVolleyRingGeo(3.24, 3.31, 0.012, 48, {
      yBase: SG_CRATER_ACCENT_Y,
      crestLift: 0.008,
      scallopFreq: 12,
      scallopAmp: 0.02,
    }),
  );
  const perimEmberMesh = new THREE.Mesh(perimEmberGeo, secondaryMat);
  perimEmberMesh.name = 'sg_perimeter_ember';
  perimGroup.add(perimEmberMesh);

  // --- 5. 14 Tumbling Ember & Basalt Impact Shards (debrisLayer, y >= 0.24m) ---
  const basaltShardGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.092, rx: 0.006, rz: 0.005 },
        { y: -0.022, rx: 0.068, rz: 0.052, twist: 0.18 },
        { y: 0.044, rx: 0.054, rz: 0.044, twist: 0.35 },
        { y: 0.095, rx: 0.008, rz: 0.006 },
      ],
      5,
      0x35251a,
      0xd67c22,
      { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.42 },
    ),
  );
  const emberShardGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.088, rx: 0.004 },
        { y: 0.0, rx: 0.056, rz: 0.042 },
        { y: 0.092, rx: 0.004 },
      ],
      4,
      0xff8a1e,
      0xffd050,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const embers: THREE.Object3D[] = [];
  for (let i = 0; i < SG_DEBRIS_SEEDS.length; i++) {
    const seed = SG_DEBRIS_SEEDS[i];
    const site = STARFALL_SITES[seed.siteIdx];
    const isBasalt = i % 2 === 0;
    const mat = isBasalt ? shadedMat : i % 4 === 1 ? primaryMat : secondaryMat;
    const shard = new THREE.Mesh(isBasalt ? basaltShardGeo : emberShardGeo, mat);
    shard.name = `sg_ember_shard_${i}`;
    shard.position.set(site.x, 0.26, site.z);
    shard.visible = false;
    debrisLayer.add(shard);
    embers.push(shard);
  }
  ctx.partLists.sg_embers = embers;
}

function animateSolarLanceRain(slot: StarfallVolleySlot, ph: StarfallVolleyPhaseState, t: number): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.45, 2.2);
  const vis = ph.visibility;
  const hum = 0.5 + 0.5 * Math.sin(t * 6.4 + slot.phaseOffset);

  // Material opacity & clamped HDR drive (<= 1.66)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.14 * ph.surge), 0, 0.94);

  const pBoost = 0.86 + 0.20 * ph.surge + 0.04 * hum;
  const sBoost = 0.84 + 0.22 * ph.surge;
  setVolleyHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setVolleyHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );

  // Guarantee groundLayer vertical scale === 1.0 ALWAYS
  slot.groundLayer.scale.set(1.0, 1.0, 1.0);

  // --- 1. Overhead Golden Targeting Halo ---
  const skyHalo = slot.parts.sg_sky_halo;
  if (skyHalo) {
    const haloXZ = rScale * ph.skySigilScale;
    const haloYScale = clamp(lerp(0.65, 1.06, ph.skySigilScale), 0.55, 1.15);
    const bob = 0.09 * Math.sin(t * 2.8 + slot.phaseOffset) + 0.34 * ph.shatterDissolve;
    skyHalo.position.set(0, SG_SKY_HALO_Y + bob, 0);
    skyHalo.scale.set(haloXZ, haloYScale, haloXZ);
    skyHalo.visible = vis > 0;
  }
  const skyOuterRing = slot.parts.sg_sky_outer_ring;
  if (skyOuterRing) {
    skyOuterRing.rotation.y = t * 0.62 + slot.phaseOffset;
  }
  const skyInnerRing = slot.parts.sg_sky_inner_ring;
  if (skyInnerRing) {
    skyInnerRing.rotation.y = -t * 1.18 - slot.phaseOffset * 0.7;
  }

  // --- 2. 7 Staggered Plunging Solar Spears & Individual Sun-Craters ---
  const spearPivots = slot.partLists.sg_spear_pivots;
  const spearSlides = slot.partLists.sg_spear_slides;
  const spearWakes = slot.partLists.sg_spear_wakes;
  const craters = slot.partLists.sg_craters;

  const poiseUnfold = smoothstep(0.08, 0.82, ph.skyTelegraph);
  const poiseLift = ph.stage === 'sky_telegraph' ? 0.22 * Math.sin(ph.skyTelegraph * Math.PI) : 0;
  const dissolveThin = lerp(1.0, 0.18, easeInCubic(ph.shatterDissolve));
  const dissolveLen = lerp(1.0, 0.52, easeInCubic(ph.shatterDissolve));
  const craterSiteScale = clamp(lerp(1.0, rScale, 0.35), 0.72, 1.45);

  if (spearPivots && spearSlides && spearWakes && craters) {
    for (let i = 0; i < STARFALL_SITES.length; i++) {
      const site = STARFALL_SITES[i];
      const plunge = evalProjectilePlunge(ph.plungeMaster, site.stagger);
      const impElapsed = sgEvalImpactElapsed(ph.plungeMaster, site.stagger);
      const impPop = sgEvalCraterPop(ph.plungeMaster, site.stagger);

      const pivot = spearPivots[i];
      pivot.position.set(site.x * rScale, SG_TIP_CLEARANCE_Y, site.z * rScale);
      const recoilJolt = plunge >= 0.96 && impElapsed < 0.55
        ? Math.sin(impElapsed * Math.PI * 6.0) * (1 - impElapsed / 0.55) * 0.035
        : 0;
      pivot.rotation.set(site.tiltX + recoilJolt, 0, site.tiltZ - recoilJolt * 0.8);

      const slide = spearSlides[i];
      const slideY = Math.max(0.0, lerp(SG_PLUNGE_SLIDE_DIST + poiseLift, 0.0, plunge));
      slide.position.set(0, slideY, 0);
      slide.rotation.y = site.azimuth + (1 - plunge) * 1.35;

      const bodyXZ = lerp(0.38, 1.0, poiseUnfold) * dissolveThin;
      const bodyY = lerp(0.55, 1.0, poiseUnfold) * site.lengthScale * dissolveLen;
      slide.scale.set(bodyXZ, bodyY, bodyXZ);
      slide.visible = vis > 0.004 && poiseUnfold > 0.02;

      const wake = spearWakes[i];
      const inFlight = Math.sin(plunge * Math.PI);
      const wakeFade = 1 - smoothstep(0.0, 0.85, ph.shatterDissolve);
      const postShimmer = plunge >= 0.94 ? clamp(1 - impElapsed * 0.76, 0.24, 1.0) : 0;
      const wakeActive = ph.stage === 'sky_telegraph'
        ? 0.42 * poiseUnfold
        : Math.max(inFlight, postShimmer * 0.48) * wakeFade;
      wake.visible = vis > 0.004 && wakeActive > 0.03;
      const wakeXZ = lerp(0.46, 1.08, inFlight);
      const wakeY = lerp(0.54, 1.32, inFlight);
      wake.scale.set(wakeXZ, wakeY, wakeXZ);

      const crater = craters[i];
      crater.position.set(site.x * rScale, 0, site.z * rScale);
      if (plunge >= 0.90 && vis > 0.004) {
        crater.visible = true;
        const shatterSpread = 1.0 + 0.16 * ph.shatterDissolve;
        const craterPulse = 1.0 + 0.03 * Math.sin(t * 5.6 + i * 1.1) * (1 - ph.shatterDissolve);
        const cXZ = craterSiteScale * impPop * shatterSpread * craterPulse;
        crater.scale.set(cXZ, 1.0, cXZ);
      } else {
        crater.visible = false;
        crater.scale.set(0.35, 1.0, 0.35);
      }
    }
  }

  // --- 3. Outer Salvo Perimeter Ring (scale.y === 1.0 ALWAYS) ---
  const perim = slot.parts.sg_perimeter_ring;
  if (perim) {
    const pXZ = rScale * ph.perimeterShock;
    perim.scale.set(pXZ, 1.0, pXZ);
    perim.rotation.y = t * 0.24 + slot.phaseOffset * 0.5;
    perim.visible = vis > 0;
  }

  // --- 4. 14 Tumbling Ember & Basalt Impact Shards (y >= 0.24m ALWAYS) ---
  const embers = slot.partLists.sg_embers;
  const debrisReach = clamp(lerp(1.0, rScale, 0.5), 0.65, 1.65);
  if (embers) {
    for (let i = 0; i < SG_DEBRIS_SEEDS.length; i++) {
      const seed = SG_DEBRIS_SEEDS[i];
      const site = STARFALL_SITES[seed.siteIdx];
      const shard = embers[i];
      const impElapsed = sgEvalImpactElapsed(ph.plungeMaster, site.stagger);
      const arcU = clamp(impElapsed * 0.55 + ph.debrisBurst * 0.62, 0, 1);

      if (impElapsed > 0.02 && ph.debrisBurst > 0.002 && vis > 0.004) {
        const ang = site.azimuth + seed.azOffset;
        const dist = seed.radialDist * debrisReach * easeOutCubic(arcU);
        const sx = site.x * rScale + Math.cos(ang) * dist;
        const sz = site.z * rScale + Math.sin(ang) * dist;
        const parabola = 4.0 * arcU * (1.0 - arcU * 0.88);
        const sy = Math.max(0.24, 0.26 + seed.peakHeight * parabola);

        shard.position.set(sx, sy, sz);
        shard.rotation.set(
          seed.spinX * arcU + t * 1.4,
          seed.spinY * arcU + t * 1.1,
          seed.spinZ * arcU,
        );
        const sPop = smoothstep(0.0, 0.14, arcU) * (1 - smoothstep(0.72, 1.0, arcU) * 0.82);
        const sc = Math.max(0.10, seed.scale * sPop * (1 - 0.65 * ph.shatterDissolve));
        shard.scale.set(sc, sc, sc);
        shard.visible = true;
      } else {
        shard.position.set(site.x * rScale, 0.26, site.z * rScale);
        shard.scale.set(0.2, 0.2, 0.2);
        shard.visible = false;
      }
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: Glacial Icicle Hail (Frost Salvo — Cryo-Lance Volley)
// ----------------------------------------------------------------------------

function buildGlacialIcicleHailSlot(ctx: StarfallVolleyBuildCtx): void {
  const { groundLayer, skyLayer, projectileLayer, debrisLayer } = ctx;
  const { shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat, trackGeo } = ctx;

  // --- 1. Overhead Hexagonal Frosted Sky-Sigil Crown (skyLayer at y = 4.90m) ---
  const skyCrown = new THREE.Group();
  skyCrown.name = 'gl_sky_crown';
  skyCrown.position.set(0, SG_GLACIAL_CROWN_Y, 0);
  skyLayer.add(skyCrown);
  ctx.parts.gl_sky_crown = skyCrown;

  const skyOuterHex = new THREE.Group();
  skyOuterHex.name = 'gl_sky_outer_hex';
  skyCrown.add(skyOuterHex);
  ctx.parts.gl_sky_outer_hex = skyOuterHex;

  const hexFrameGeo = trackGeo(
    buildVolleyRingGeo(2.32, 2.62, 0.095, 6, {
      yBase: 0.0,
      crestLift: 0.035,
      bevelRatio: 0.22,
    }),
  );
  const hexFrameMesh = new THREE.Mesh(hexFrameGeo, darkCoreMat);
  hexFrameMesh.name = 'gl_sky_indigo_frame';
  skyOuterHex.add(hexFrameMesh);

  const hexSapphireGeo = trackGeo(
    buildVolleyRingGeo(2.38, 2.56, 0.125, 6, {
      yBase: 0.015,
      crestLift: 0.055,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x19457e,
        rimHex: 0x58b8f2,
        aoStrength: 0.26,
        metallicSpec: 0.62,
      },
    }),
  );
  const hexSapphireMesh = new THREE.Mesh(hexSapphireGeo, shadedMat);
  hexSapphireMesh.name = 'gl_sky_sapphire_bezel';
  skyOuterHex.add(hexSapphireMesh);

  const hexFrostRimGeo = trackGeo(
    buildVolleyRingGeo(2.44, 2.50, 0.065, 6, {
      yBase: 0.075,
      crestLift: 0.025,
    }),
  );
  const hexFrostRimMesh = new THREE.Mesh(hexFrostRimGeo, secondaryMat);
  hexFrostRimMesh.name = 'gl_sky_frost_rim';
  skyOuterHex.add(hexFrostRimMesh);

  const barbGeo = trackGeo(
    buildVolleyFinGeo(0.76, 0.115, 0.048, 8, {
      archY: 0.09,
      taperStart: 0.22,
      shade: {
        baseHex: 0x1c4f92,
        rimHex: 0x66caf8,
        aoStrength: 0.24,
        metallicSpec: 0.64,
      },
    }),
  );
  const innerNeedleGeo = trackGeo(
    buildVolleyFinGeo(0.54, 0.066, 0.028, 6, {
      archY: 0.0,
      taperStart: 0.28,
    }),
  );
  const skyBarbs: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const barbPivot = new THREE.Group();
    barbPivot.name = `gl_sky_barb_pivot_${i}`;
    barbPivot.rotation.y = a;
    skyOuterHex.add(barbPivot);

    const barbMesh = new THREE.Mesh(barbGeo, shadedMat);
    barbMesh.name = `gl_sky_barb_${i}`;
    barbMesh.position.set(2.46, 0.06, 0);
    barbMesh.rotation.set(0, 0, 0.22);
    barbPivot.add(barbMesh);
    skyBarbs.push(barbPivot);

    const needleMesh = new THREE.Mesh(innerNeedleGeo, primaryMat);
    needleMesh.name = `gl_sky_needle_${i}`;
    needleMesh.position.set(2.34, 0.055, 0);
    needleMesh.rotation.set(Math.PI * 0.5, 0, Math.PI);
    barbPivot.add(needleMesh);
  }
  ctx.partLists.gl_sky_barbs = skyBarbs;

  const skyInnerStar = new THREE.Group();
  skyInnerStar.name = 'gl_sky_inner_star';
  skyCrown.add(skyInnerStar);
  ctx.parts.gl_sky_inner_star = skyInnerStar;

  const innerIndigoGeo = trackGeo(
    buildVolleyRingGeo(1.22, 1.44, 0.075, 6, {
      yBase: -0.02,
      crestLift: 0.025,
    }),
  );
  const innerIndigoMesh = new THREE.Mesh(innerIndigoGeo, darkCoreMat);
  innerIndigoMesh.name = 'gl_sky_inner_indigo';
  skyInnerStar.add(innerIndigoMesh);

  const innerHexAGeo = trackGeo(
    buildVolleyRingGeo(1.28, 1.38, 0.09, 6, {
      yBase: 0.01,
      crestLift: 0.03,
    }),
  );
  const innerHexAMesh = new THREE.Mesh(innerHexAGeo, primaryMat);
  innerHexAMesh.name = 'gl_sky_inner_hex_a';
  skyInnerStar.add(innerHexAMesh);

  const innerHexBGeo = trackGeo(
    buildVolleyRingGeo(1.28, 1.38, 0.085, 6, {
      yBase: 0.02,
      crestLift: 0.025,
    }),
  );
  const innerHexBMesh = new THREE.Mesh(innerHexBGeo, secondaryMat);
  innerHexBMesh.name = 'gl_sky_inner_hex_b';
  innerHexBMesh.rotation.y = Math.PI / 6;
  skyInnerStar.add(innerHexBMesh);

  // --- 2. Shared Flat-Faceted Royal-Sapphire Glacial Lance Geometries ---
  const lancePrismGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.0, rx: 0.004 },
        { y: 0.28, rx: 0.068, twist: 0.04 },
        { y: 0.72, rx: 0.132, twist: 0.08, ridgeAmp: 0.10, ridgeFreq: 5 },
        { y: 1.24, rx: 0.118, twist: 0.12, ridgeAmp: 0.12, ridgeFreq: 5 },
        { y: 1.85, rx: 0.146, twist: 0.16, ridgeAmp: 0.14, ridgeFreq: 5 },
        { y: 2.28, rx: 0.105, twist: 0.20 },
        { y: 2.55, rx: 0.016, twist: 0.24 },
      ],
      5,
      0x1b4c8c,
      0x64c8f6,
      { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.66 },
    ),
  );

  const lanceCoreGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.26, rx: 0.012 },
        { y: 0.78, rx: 0.108, ridgeAmp: 0.22, ridgeFreq: 5 },
        { y: 1.48, rx: 0.116, ridgeAmp: 0.22, ridgeFreq: 5 },
        { y: 2.22, rx: 0.020 },
      ],
      5,
      0x0b1a3d,
      0x204d94,
      { bakeColor: false },
    ),
  );

  const lanceVeinGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.16, rx: 0.008, twist: 0.0 },
        { y: 0.76, rx: 0.098, twist: 0.28 },
        { y: 1.52, rx: 0.122, twist: 0.56 },
        { y: 2.38, rx: 0.024, twist: 0.85 },
      ],
      3,
      0x36c8ff,
      0x8ce8ff,
      { bakeColor: false },
    ),
  );

  const lanceSpurGeo = trackGeo(
    buildVolleyFinGeo(0.42, 0.082, 0.036, 6, {
      archY: 0.048,
      taperStart: 0.24,
      shade: {
        baseHex: 0x1e569e,
        rimHex: 0x70d2ff,
        aoStrength: 0.22,
        metallicSpec: 0.68,
      },
    }),
  );

  const lanceWakeGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.12, rx: 0.070 },
        { y: 0.56, rx: 0.125 },
        { y: 1.18, rx: 0.172 },
        { y: 1.76, rx: 0.205 },
        { y: 2.22, rx: 0.220 },
      ],
      14,
      0x36c8ff,
      0x8ce8ff,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );

  // --- 3. Instantiate 7 Glacial Lances ---
  const lancePivots: THREE.Object3D[] = [];
  const lanceSlides: THREE.Object3D[] = [];
  const lanceWakes: THREE.Object3D[] = [];

  for (let i = 0; i < STARFALL_SITES.length; i++) {
    const site = STARFALL_SITES[i];
    const pivot = new THREE.Group();
    pivot.name = `gl_lance_pivot_${i}`;
    pivot.position.set(site.x, SG_TIP_CLEARANCE_Y, site.z);
    pivot.rotation.set(site.tiltX, 0, site.tiltZ);
    projectileLayer.add(pivot);
    lancePivots.push(pivot);

    const slide = new THREE.Group();
    slide.name = `gl_lance_slide_${i}`;
    slide.position.set(0, SG_PLUNGE_SLIDE_DIST, 0);
    slide.rotation.y = site.azimuth;
    pivot.add(slide);
    lanceSlides.push(slide);

    const prismMesh = new THREE.Mesh(lancePrismGeo, shadedMat);
    prismMesh.name = `gl_lance_prism_${i}`;
    slide.add(prismMesh);

    const coreMesh = new THREE.Mesh(lanceCoreGeo, darkCoreMat);
    coreMesh.name = `gl_lance_core_${i}`;
    coreMesh.rotation.y = Math.PI / 5;
    slide.add(coreMesh);

    const veinMesh = new THREE.Mesh(lanceVeinGeo, primaryMat);
    veinMesh.name = `gl_lance_vein_${i}`;
    slide.add(veinMesh);

    for (let k = 0; k < 3; k++) {
      const spurPivot = new THREE.Group();
      spurPivot.name = `gl_lance_spur_pivot_${i}_${k}`;
      spurPivot.position.set(0, 0.84 + k * 0.12, 0);
      spurPivot.rotation.y = (k / 3) * TAU + 0.35;
      slide.add(spurPivot);

      const spurMesh = new THREE.Mesh(lanceSpurGeo, shadedMat);
      spurMesh.name = `gl_lance_spur_${i}_${k}`;
      spurMesh.position.set(0.055, 0, 0);
      spurMesh.rotation.z = 0.78;
      spurPivot.add(spurMesh);
    }

    const wakeMesh = new THREE.Mesh(lanceWakeGeo, auraMat);
    wakeMesh.name = `gl_lance_wake_${i}`;
    slide.add(wakeMesh);
    lanceWakes.push(wakeMesh);
  }
  ctx.partLists.gl_lance_pivots = lancePivots;
  ctx.partLists.gl_lance_slides = lanceSlides;
  ctx.partLists.gl_lance_wakes = lanceWakes;

  // --- 4. 7 Frost-Star Ground Cracks + Hexagonal Salvo Perimeter Ring ---
  const frostIndigoGeo = trackGeo(
    buildVolleyRingGeo(0.21, 0.57, 0.014, 6, {
      yBase: SG_CRATER_SCORCH_Y,
      crestLift: 0.008,
    }),
  );
  const frostSapphireGeo = trackGeo(
    buildVolleyRingGeo(0.27, 0.51, 0.024, 6, {
      yBase: SG_CRATER_BEZEL_Y,
      crestLift: 0.020,
      shade: {
        baseHex: 0x19457e,
        rimHex: 0x58b8f2,
        aoStrength: 0.28,
        metallicSpec: 0.58,
      },
    }),
  );
  const frostCyanGeo = trackGeo(
    buildVolleyRingGeo(0.31, 0.43, 0.016, 6, {
      yBase: SG_CRATER_GLOW_Y,
      crestLift: 0.012,
    }),
  );
  // Symmetric blade laid flat horizontally (rotation.x = PI/2): vertical half-extent = 0.005m
  // Placed at y = 0.042, 0.046, 0.050 -> lowest vertex = 0.037m (>= 0.028m, zero z-fighting!)
  const frostCrackGeo = trackGeo(
    buildVolleyFinGeo(1.18, 0.044, 0.005, 8, {
      symmetric: true,
    }),
  );

  const frostCraters: THREE.Object3D[] = [];
  for (let i = 0; i < STARFALL_SITES.length; i++) {
    const site = STARFALL_SITES[i];
    const craterGroup = new THREE.Group();
    craterGroup.name = `gl_frost_crater_${i}`;
    craterGroup.position.set(site.x, 0, site.z);
    craterGroup.rotation.y = site.azimuth;
    craterGroup.visible = false;
    groundLayer.add(craterGroup);
    frostCraters.push(craterGroup);

    const indigoMesh = new THREE.Mesh(frostIndigoGeo, darkCoreMat);
    indigoMesh.name = `gl_crater_indigo_${i}`;
    craterGroup.add(indigoMesh);

    const sapphireMesh = new THREE.Mesh(frostSapphireGeo, shadedMat);
    sapphireMesh.name = `gl_crater_sapphire_${i}`;
    craterGroup.add(sapphireMesh);

    const cyanMesh = new THREE.Mesh(frostCyanGeo, primaryMat);
    cyanMesh.name = `gl_crater_cyan_${i}`;
    craterGroup.add(cyanMesh);

    for (let k = 0; k < 3; k++) {
      const crackMesh = new THREE.Mesh(frostCrackGeo, secondaryMat);
      crackMesh.name = `gl_crater_crack_${i}_${k}`;
      crackMesh.position.set(0, 0.042 + k * 0.004, 0);
      crackMesh.rotation.set(Math.PI * 0.5, 0, (k * Math.PI) / 3);
      craterGroup.add(crackMesh);
    }
  }
  ctx.partLists.gl_frost_craters = frostCraters;

  const perimHex = new THREE.Group();
  perimHex.name = 'gl_perimeter_hex';
  groundLayer.add(perimHex);
  ctx.parts.gl_perimeter_hex = perimHex;

  const perimIndigoGeo = trackGeo(
    buildVolleyRingGeo(3.76, 4.08, 0.014, 6, {
      yBase: SG_CRATER_SCORCH_Y,
      crestLift: 0.008,
    }),
  );
  const perimIndigoMesh = new THREE.Mesh(perimIndigoGeo, darkCoreMat);
  perimIndigoMesh.name = 'gl_perimeter_indigo';
  perimHex.add(perimIndigoMesh);

  const perimSapphireGeo = trackGeo(
    buildVolleyRingGeo(3.80, 4.02, 0.022, 6, {
      yBase: SG_CRATER_BEZEL_Y,
      crestLift: 0.018,
      shade: {
        baseHex: 0x19457e,
        rimHex: 0x58b8f2,
        aoStrength: 0.28,
        metallicSpec: 0.60,
      },
    }),
  );
  const perimSapphireMesh = new THREE.Mesh(perimSapphireGeo, shadedMat);
  perimSapphireMesh.name = 'gl_perimeter_sapphire';
  perimHex.add(perimSapphireMesh);

  const perimCyanGeo = trackGeo(
    buildVolleyRingGeo(3.86, 3.96, 0.016, 6, {
      yBase: SG_CRATER_GLOW_Y,
      crestLift: 0.012,
    }),
  );
  const perimCyanMesh = new THREE.Mesh(perimCyanGeo, primaryMat);
  perimCyanMesh.name = 'gl_perimeter_cyan';
  perimHex.add(perimCyanMesh);

  const perimInnerFrostGeo = trackGeo(
    buildVolleyRingGeo(3.65, 3.73, 0.012, 6, {
      yBase: SG_CRATER_ACCENT_Y,
      crestLift: 0.006,
    }),
  );
  const perimInnerFrostMesh = new THREE.Mesh(perimInnerFrostGeo, secondaryMat);
  perimInnerFrostMesh.name = 'gl_perimeter_frost_inner';
  perimInnerFrostMesh.rotation.y = Math.PI / 6;
  perimHex.add(perimInnerFrostMesh);

  // --- 5. 14 Outward Tumbling Octahedral Ice-Crystal Splinters (debrisLayer, y >= 0.24m) ---
  const sapphireDiamondGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.105, rx: 0.004 },
        { y: 0.0, rx: 0.068 },
        { y: 0.105, rx: 0.004 },
      ],
      4,
      0x1b4c8c,
      0x64c8f6,
      { flatFacet: true, aoStrength: 0.22, metallicSpec: 0.68 },
    ),
  );
  const cyanDiamondGeo = trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.095, rx: 0.004 },
        { y: 0.0, rx: 0.058 },
        { y: 0.095, rx: 0.004 },
      ],
      4,
      0x36c8ff,
      0x90e8ff,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < SG_DEBRIS_SEEDS.length; i++) {
    const seed = SG_DEBRIS_SEEDS[i];
    const site = STARFALL_SITES[seed.siteIdx];
    const isSapphire = i % 2 === 0;
    const mat = isSapphire ? shadedMat : i % 4 === 1 ? primaryMat : secondaryMat;
    const splinter = new THREE.Mesh(isSapphire ? sapphireDiamondGeo : cyanDiamondGeo, mat);
    splinter.name = `gl_ice_splinter_${i}`;
    splinter.position.set(site.x, 0.26, site.z);
    splinter.visible = false;
    debrisLayer.add(splinter);
    splinters.push(splinter);
  }
  ctx.partLists.gl_splinters = splinters;
}

function animateGlacialIcicleHail(slot: StarfallVolleySlot, ph: StarfallVolleyPhaseState, t: number): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.45, 2.2);
  const vis = ph.visibility;
  const shimmer = 0.5 + 0.5 * Math.sin(t * 7.2 + slot.phaseOffset);

  // Material opacity & clamped HDR drive (<= 1.66)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.82 + 0.12 * ph.surge), 0, 0.94);

  const pBoost = 0.85 + 0.20 * ph.surge + 0.04 * shimmer;
  const sBoost = 0.84 + 0.18 * ph.surge;
  setVolleyHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setVolleyHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );

  // Guarantee groundLayer vertical scale === 1.0 ALWAYS
  slot.groundLayer.scale.set(1.0, 1.0, 1.0);

  // --- 1. Overhead Hexagonal Frosted Sky-Sigil Crown ---
  const skyCrown = slot.parts.gl_sky_crown;
  if (skyCrown) {
    const crownXZ = rScale * ph.skySigilScale;
    const crownYScale = clamp(lerp(0.65, 1.08, ph.skySigilScale), 0.55, 1.16);
    const bob = 0.08 * Math.sin(t * 2.5 + slot.phaseOffset) + 0.36 * ph.shatterDissolve;
    skyCrown.position.set(0, SG_GLACIAL_CROWN_Y + bob, 0);
    skyCrown.scale.set(crownXZ, crownYScale, crownXZ);
    skyCrown.visible = vis > 0;
  }
  const skyOuterHex = slot.parts.gl_sky_outer_hex;
  if (skyOuterHex) {
    skyOuterHex.rotation.y = t * 0.54 + slot.phaseOffset;
  }
  const skyInnerStar = slot.parts.gl_sky_inner_star;
  if (skyInnerStar) {
    skyInnerStar.rotation.y = -t * 1.08 - slot.phaseOffset * 0.65;
  }

  // --- 2. 7 Staggered Plunging Royal-Sapphire Glacial Lances & Frost-Star Cracks ---
  const lancePivots = slot.partLists.gl_lance_pivots;
  const lanceSlides = slot.partLists.gl_lance_slides;
  const lanceWakes = slot.partLists.gl_lance_wakes;
  const frostCraters = slot.partLists.gl_frost_craters;

  const poiseUnfold = smoothstep(0.08, 0.82, ph.skyTelegraph);
  const poiseLift = ph.stage === 'sky_telegraph' ? 0.20 * Math.sin(ph.skyTelegraph * Math.PI) : 0;
  const dissolveThin = lerp(1.0, 0.16, easeInCubic(ph.shatterDissolve));
  const dissolveLen = lerp(1.0, 0.48, easeInCubic(ph.shatterDissolve));
  const craterSiteScale = clamp(lerp(1.0, rScale, 0.35), 0.72, 1.45);

  if (lancePivots && lanceSlides && lanceWakes && frostCraters) {
    for (let i = 0; i < STARFALL_SITES.length; i++) {
      const site = STARFALL_SITES[i];
      const plunge = evalProjectilePlunge(ph.plungeMaster, site.stagger);
      const impElapsed = sgEvalImpactElapsed(ph.plungeMaster, site.stagger);
      const impPop = sgEvalCraterPop(ph.plungeMaster, site.stagger);

      const pivot = lancePivots[i];
      pivot.position.set(site.x * rScale, SG_TIP_CLEARANCE_Y, site.z * rScale);
      const impactQuiver = plunge >= 0.96 && impElapsed < 0.50
        ? Math.sin(impElapsed * Math.PI * 7.0) * (1 - impElapsed / 0.50) * 0.032
        : 0;
      pivot.rotation.set(site.tiltX + impactQuiver, 0, site.tiltZ + impactQuiver * 0.75);

      const slide = lanceSlides[i];
      const slideY = Math.max(0.0, lerp(SG_PLUNGE_SLIDE_DIST + poiseLift, 0.0, plunge));
      slide.position.set(0, slideY, 0);
      slide.rotation.y = site.azimuth + (1 - plunge) * 1.55;

      const bodyXZ = lerp(0.36, 1.0, poiseUnfold) * dissolveThin;
      const bodyY = lerp(0.54, 1.0, poiseUnfold) * site.lengthScale * dissolveLen;
      slide.scale.set(bodyXZ, bodyY, bodyXZ);
      slide.visible = vis > 0.004 && poiseUnfold > 0.02;

      const wake = lanceWakes[i];
      const inFlight = Math.sin(plunge * Math.PI);
      const wakeFade = 1 - smoothstep(0.0, 0.84, ph.shatterDissolve);
      const postMist = plunge >= 0.94 ? clamp(1 - impElapsed * 0.78, 0.20, 1.0) : 0;
      const wakeActive = ph.stage === 'sky_telegraph'
        ? 0.38 * poiseUnfold
        : Math.max(inFlight, postMist * 0.44) * wakeFade;
      wake.visible = vis > 0.004 && wakeActive > 0.03;
      const wakeXZ = lerp(0.44, 1.05, inFlight);
      const wakeY = lerp(0.52, 1.28, inFlight);
      wake.scale.set(wakeXZ, wakeY, wakeXZ);

      const crater = frostCraters[i];
      crater.position.set(site.x * rScale, 0, site.z * rScale);
      if (plunge >= 0.90 && vis > 0.004) {
        crater.visible = true;
        const shatterSpread = 1.0 + 0.14 * ph.shatterDissolve;
        const frostPulse = 1.0 + 0.025 * Math.sin(t * 6.0 + i * 1.3) * (1 - ph.shatterDissolve);
        const cXZ = craterSiteScale * impPop * shatterSpread * frostPulse;
        crater.scale.set(cXZ, 1.0, cXZ);
      } else {
        crater.visible = false;
        crater.scale.set(0.32, 1.0, 0.32);
      }
    }
  }

  // --- 3. Outer Hexagonal Salvo Perimeter Ring (scale.y === 1.0 ALWAYS) ---
  const perimHex = slot.parts.gl_perimeter_hex;
  if (perimHex) {
    const pXZ = rScale * ph.perimeterShock;
    perimHex.scale.set(pXZ, 1.0, pXZ);
    perimHex.rotation.y = -t * 0.20 + slot.phaseOffset * 0.4;
    perimHex.visible = vis > 0;
  }

  // --- 4. 14 Outward Tumbling Octahedral Ice-Crystal Splinters (y >= 0.24m ALWAYS) ---
  const splinters = slot.partLists.gl_splinters;
  const debrisReach = clamp(lerp(1.0, rScale, 0.5), 0.65, 1.65);
  if (splinters) {
    for (let i = 0; i < SG_DEBRIS_SEEDS.length; i++) {
      const seed = SG_DEBRIS_SEEDS[i];
      const site = STARFALL_SITES[seed.siteIdx];
      const splinter = splinters[i];
      const impElapsed = sgEvalImpactElapsed(ph.plungeMaster, site.stagger);
      const arcU = clamp(impElapsed * 0.52 + ph.debrisBurst * 0.65, 0, 1);

      if (impElapsed > 0.02 && ph.debrisBurst > 0.002 && vis > 0.004) {
        const ang = site.azimuth + seed.azOffset + 0.35;
        const dist = seed.radialDist * 1.08 * debrisReach * easeOutCubic(arcU);
        const sx = site.x * rScale + Math.cos(ang) * dist;
        const sz = site.z * rScale + Math.sin(ang) * dist;
        const parabola = 4.0 * arcU * (1.0 - arcU * 0.86);
        const sy = Math.max(0.24, 0.26 + seed.peakHeight * 1.04 * parabola);

        splinter.position.set(sx, sy, sz);
        splinter.rotation.set(
          seed.spinX * 1.15 * arcU + t * 1.6,
          seed.spinY * 1.15 * arcU - t * 1.2,
          seed.spinZ * 1.15 * arcU,
        );
        const sPop = smoothstep(0.0, 0.12, arcU) * (1 - smoothstep(0.74, 1.0, arcU) * 0.84);
        const sc = Math.max(0.10, seed.scale * sPop * (1 - 0.68 * ph.shatterDissolve));
        splinter.scale.set(sc, sc, sc);
        splinter.visible = true;
      } else {
        splinter.position.set(site.x * rScale, 0.26, site.z * rScale);
        splinter.scale.set(0.2, 0.2, 0.2);
        splinter.visible = false;
      }
    }
  }
}

// ============================================================================
// Archetype 3 (`tempest_bolt_barrage`) & Archetype 4 (`nightlord_comet_verdict`)
// Sculpted Builders & Zero-Allocation Animators (Milestone B40)
// ============================================================================

interface TnArcPair {
  readonly a: number;
  readonly b: number;
  readonly seed: number;
  readonly archLift: number;
}

interface TnDebrisMeta {
  readonly siteIdx: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly speed: number;
  readonly peakH: number;
  readonly startY: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly scale: number;
}

const TN_JAVELIN_STOP_Y = 0.08;
const TN_COMET_STOP_Y = 0.08;
const TN_PLUNGE_START_Y = 3.80;
const TN_LIGHTNING_POINTS = 30; // 29 segments (>= 24), smooth multi-octave organic arcs
const TN_COMET_RIBBON_POINTS = 18;

const TN_JAVELIN_COLLAR_HEIGHTS: readonly number[] = [1.56, 1.44, 1.66, 1.40, 1.72, 1.50, 1.60];

const TN_LIGHTNING_PAIRS: readonly TnArcPair[] = [
  { a: 0, b: 1, seed: 0.73, archLift: 0.20 },
  { a: 0, b: 2, seed: 1.94, archLift: 0.24 },
  { a: 1, b: 5, seed: 3.18, archLift: 0.22 },
  { a: 2, b: 4, seed: 4.42, archLift: 0.26 },
  { a: 3, b: 5, seed: 5.65, archLift: 0.19 },
  { a: 4, b: 6, seed: 6.88, archLift: 0.23 },
];

const TN_LIGHTNING_MIDS: readonly (readonly [number, number, number])[] = TN_LIGHTNING_PAIRS.map((pair) => {
  const pa = tnEvalJavelinCollarPos(pair.a);
  const pb = tnEvalJavelinCollarPos(pair.b);
  return [(pa[0] + pb[0]) * 0.5, (pa[1] + pb[1]) * 0.5, (pa[2] + pb[2]) * 0.5] as const;
});

const TN_SPARK_META: readonly TnDebrisMeta[] = Array.from({ length: 14 }, (_, idx) => {
  const siteIdx = idx % STARFALL_PROJECTILE_COUNT;
  const pairBit = idx >= STARFALL_PROJECTILE_COUNT ? 1 : 0;
  const site = STARFALL_SITES[siteIdx];
  const angle = site.azimuth + (pairBit === 0 ? 0.58 : -0.74) + idx * 0.19;
  return {
    siteIdx,
    dirX: Math.cos(angle),
    dirZ: Math.sin(angle),
    speed: 1.05 + (idx % 4) * 0.26,
    peakH: 1.05 + (idx % 3) * 0.34,
    startY: 0.26 + (idx % 2) * 0.06,
    spinX: (pairBit === 0 ? 1 : -1) * (5.2 + (idx % 3) * 1.4),
    spinY: 4.4 + (idx % 4) * 1.1,
    spinZ: (idx % 2 === 0 ? 1 : -1) * (3.8 + (idx % 3) * 1.2),
    scale: 0.86 + (idx % 4) * 0.11,
  };
});

const TN_SPLINTER_META: readonly TnDebrisMeta[] = Array.from({ length: 14 }, (_, idx) => {
  const siteIdx = idx % STARFALL_PROJECTILE_COUNT;
  const pairBit = idx >= STARFALL_PROJECTILE_COUNT ? 1 : 0;
  const site = STARFALL_SITES[siteIdx];
  const angle = site.azimuth + (pairBit === 0 ? 0.66 : -0.82) + idx * 0.23;
  return {
    siteIdx,
    dirX: Math.cos(angle),
    dirZ: Math.sin(angle),
    speed: 1.12 + (idx % 4) * 0.28,
    peakH: 1.14 + (idx % 3) * 0.36,
    startY: 0.28 + (idx % 2) * 0.06,
    spinX: (pairBit === 0 ? -1 : 1) * (4.1 + (idx % 3) * 1.2),
    spinY: 3.6 + (idx % 4) * 0.95,
    spinZ: (idx % 2 === 0 ? -1 : 1) * (4.6 + (idx % 3) * 1.1),
    scale: 0.88 + (idx % 4) * 0.12,
  };
});

function tnEvalJavelinCollarPos(siteIdx: number): readonly [number, number, number] {
  const site = STARFALL_SITES[siteIdx];
  const h = TN_JAVELIN_COLLAR_HEIGHTS[siteIdx] * site.lengthScale;
  const cosX = Math.cos(site.tiltX);
  const sinX = Math.sin(site.tiltX);
  const cosZ = Math.cos(site.tiltZ);
  const sinZ = Math.sin(site.tiltZ);
  const cx = site.x - h * sinZ;
  const cy = TN_JAVELIN_STOP_Y + h * cosZ * cosX;
  const cz = site.z + h * cosZ * sinX;
  return [cx, cy, cz];
}

function tnBuildOrganicArcStrand(
  pa: readonly [number, number, number],
  pb: readonly [number, number, number],
  mid: readonly [number, number, number],
  seed: number,
  archLift: number,
  strandMode: 'dark' | 'primary' | 'gold',
): { readonly points: [number, number, number][]; readonly radii: number[] } {
  const dx = pb[0] - pa[0];
  const dy = pb[1] - pa[1];
  const dz = pb[2] - pa[2];
  const horizLen = Math.max(1e-4, Math.hypot(dx, dz));
  // Lateral unit perpendicular in XZ plane
  const lx = -dz / horizLen;
  const lz = dx / horizLen;

  const points: [number, number, number][] = [];
  const radii: number[] = [];
  const count = TN_LIGHTNING_POINTS;

  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const env = Math.sin(f * Math.PI);
    const envSq = env * env;

    // Smooth multi-octave organic harmonic curvature (strictly ZERO alternating (-1)^i sawtooth zigzags)
    const latBase =
      env *
      (0.125 * Math.sin(f * 7.9 + seed) +
        0.072 * Math.cos(f * 15.7 + seed * 1.73) +
        0.030 * Math.sin(f * 26.3 + seed * 0.61));
    const verBase =
      env *
      (0.088 * Math.cos(f * 6.7 + seed * 1.31) +
        0.048 * Math.sin(f * 13.9 + seed * 2.17) +
        0.020 * Math.cos(f * 22.9 + seed * 0.89));

    let extraLat = 0;
    let extraVer = 0;
    let r = 0.022;

    if (strandMode === 'dark') {
      extraLat = -0.024 * env;
      extraVer = -0.022 * env;
      r = 0.009 + 0.021 * env * (0.86 + 0.14 * Math.cos(f * 11.1 + seed));
    } else if (strandMode === 'primary') {
      r = 0.010 + 0.028 * env * (0.84 + 0.16 * Math.sin(f * 12.4 + seed));
    } else {
      const braidAngle = f * 9.8 + seed * 1.45;
      extraLat = 0.062 * env * Math.cos(braidAngle) + 0.024 * envSq * Math.sin(f * 19.3 + seed);
      extraVer = 0.056 * env * Math.sin(braidAngle) + 0.022 * envSq * Math.cos(f * 17.7 + seed);
      r = 0.0055 + 0.0135 * env * (0.82 + 0.18 * Math.sin(f * 15.2 + seed * 1.2));
    }

    const bx = pa[0] + dx * f - mid[0];
    const by = pa[1] + dy * f - mid[1];
    const bz = pa[2] + dz * f - mid[2];

    const px = bx + lx * (latBase + extraLat);
    const py = by + archLift * env + verBase + extraVer;
    const pz = bz + lz * (latBase + extraLat);

    points.push([px, py, pz]);
    radii.push(r);
  }

  return { points, radii };
}

function tnBuildCometTailRibbonGeo(
  phaseOffset: number,
  yStart: number,
  yEnd: number,
  startRadius: number,
  endRadius: number,
  tubeBaseR: number,
): THREE.BufferGeometry {
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  const count = TN_COMET_RIBBON_POINTS;
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const y = lerp(yStart, yEnd, f);
    const orbitR = lerp(startRadius, endRadius, Math.pow(f, 0.78));
    const swirl = phaseOffset + f * TAU * 1.35 + 0.24 * Math.sin(f * Math.PI * 2.0);
    points.push([Math.cos(swirl) * orbitR, y, Math.sin(swirl) * orbitR]);
    const taper = Math.sin(Math.min(1, f * 4.5) * Math.PI * 0.5) * Math.pow(1 - f * 0.76, 1.25);
    radii.push(Math.max(0.004, tubeBaseR * taper));
  }
  return buildVolleyTubeGeo(points, radii, 4, { aspect: 1.15, capEnds: true });
}

// ----------------------------------------------------------------------------
// Archetype 3: `tempest_bolt_barrage` (Storm Salvo: Fulmination Salvo)
// ----------------------------------------------------------------------------

function buildTempestBoltBarrageSlot(ctx: StarfallVolleyBuildCtx): void {
  // 1. Overhead Swirling Cobalt-Gold Cloud-Ring Compass (y = 5.15m)
  const skyCompass = new THREE.Group();
  skyCompass.name = 'tn_sky_compass';
  skyCompass.position.set(0, 5.15, 0);
  ctx.skyLayer.add(skyCompass);
  ctx.parts.tn_sky_compass = skyCompass;

  const darkHaloGeo = ctx.trackGeo(
    buildVolleyRingGeo(2.55, 2.90, 0.044, 48, {
      yBase: -0.056,
      crestLift: 0.022,
      scallopFreq: 8,
      scallopAmp: 0.045,
    }),
  );
  const darkHaloMesh = new THREE.Mesh(darkHaloGeo, ctx.darkCoreMat);
  darkHaloMesh.name = 'tn_sky_dark_halo';
  skyCompass.add(darkHaloMesh);

  const bronzeBezelGeo = ctx.trackGeo(
    buildVolleyRingGeo(2.62, 2.84, 0.072, 48, {
      yBase: -0.018,
      crestLift: 0.044,
      scallopFreq: 8,
      scallopAmp: 0.07,
      innerScallopAmp: 0.024,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x42aaf0,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );
  const bronzeBezelMesh = new THREE.Mesh(bronzeBezelGeo, ctx.shadedMat);
  bronzeBezelMesh.name = 'tn_sky_bronze_bezel';
  skyCompass.add(bronzeBezelMesh);

  const cobaltBandGroup = new THREE.Group();
  cobaltBandGroup.name = 'tn_sky_wind_band_cobalt';
  skyCompass.add(cobaltBandGroup);
  ctx.parts.tn_sky_wind_band_cobalt = cobaltBandGroup;

  const cobaltArcGeo = ctx.trackGeo(
    buildVolleyRingGeo(2.08, 2.34, 0.036, 30, {
      yBase: 0.014,
      crestLift: 0.020,
      startAngle: 0,
      arcAngle: Math.PI * 0.78,
    }),
  );
  for (let k = 0; k < 2; k++) {
    const arcMesh = new THREE.Mesh(cobaltArcGeo, ctx.primaryMat);
    arcMesh.name = `tn_sky_cobalt_arc_${k}`;
    arcMesh.rotation.y = k * Math.PI + 0.16;
    cobaltBandGroup.add(arcMesh);
  }

  const cobaltInnerRingGeo = ctx.trackGeo(
    buildVolleyRingGeo(1.48, 1.62, 0.026, 36, {
      yBase: -0.012,
      crestLift: 0.012,
      scallopFreq: 8,
      scallopAmp: 0.022,
    }),
  );
  const cobaltInnerRingMesh = new THREE.Mesh(cobaltInnerRingGeo, ctx.primaryMat);
  cobaltInnerRingMesh.name = 'tn_sky_cobalt_inner_ring';
  cobaltBandGroup.add(cobaltInnerRingMesh);

  const goldBandGroup = new THREE.Group();
  goldBandGroup.name = 'tn_sky_wind_band_gold';
  skyCompass.add(goldBandGroup);
  ctx.parts.tn_sky_wind_band_gold = goldBandGroup;

  const goldArcGeo = ctx.trackGeo(
    buildVolleyRingGeo(2.38, 2.54, 0.030, 28, {
      yBase: 0.032,
      crestLift: 0.018,
      startAngle: 0,
      arcAngle: Math.PI * 0.72,
    }),
  );
  for (let k = 0; k < 2; k++) {
    const arcMesh = new THREE.Mesh(goldArcGeo, ctx.secondaryMat);
    arcMesh.name = `tn_sky_gold_arc_${k}`;
    arcMesh.rotation.y = k * Math.PI + Math.PI * 0.44;
    goldBandGroup.add(arcMesh);
  }

  const compassNeedleGeo = ctx.trackGeo(
    buildVolleyFinGeo(1.06, 0.128, 0.052, 8, {
      archY: 0.038,
      taperStart: 0.26,
      shade: {
        baseHex: 0x845e24,
        rimHex: 0x48b6f5,
        aoStrength: 0.26,
        metallicSpec: 0.58,
      },
    }),
  );
  const compassSubNeedleGeo = ctx.trackGeo(
    buildVolleyFinGeo(0.56, 0.068, 0.028, 6, {
      archY: 0.024,
      taperStart: 0.28,
    }),
  );
  for (let k = 0; k < 4; k++) {
    const ang = k * (Math.PI * 0.5);
    const needle = new THREE.Mesh(compassNeedleGeo, ctx.shadedMat);
    needle.name = `tn_sky_compass_needle_${k}`;
    needle.position.set(Math.cos(ang) * 2.66, 0.036, Math.sin(ang) * 2.66);
    needle.rotation.y = -ang + Math.PI;
    skyCompass.add(needle);

    const subAng = ang + Math.PI * 0.25;
    const subNeedle = new THREE.Mesh(compassSubNeedleGeo, ctx.secondaryMat);
    subNeedle.name = `tn_sky_compass_accent_${k}`;
    subNeedle.position.set(Math.cos(subAng) * 2.62, 0.046, Math.sin(subAng) * 2.62);
    subNeedle.rotation.y = -subAng + Math.PI;
    skyCompass.add(subNeedle);
  }

  // 2. 7 Dragon-Bronze Storm-Javelins (two-node tilted plunge rig)
  const javelinHeadGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.00, rx: 0.008, rz: 0.008, ridgeAmp: 0.04 },
        { y: 0.16, rx: 0.066, rz: 0.066, ridgeAmp: 0.14 },
        { y: 0.42, rx: 0.120, rz: 0.120, ridgeAmp: 0.14 },
        { y: 0.62, rx: 0.094, rz: 0.094, ridgeAmp: 0.10 },
        { y: 0.76, rx: 0.056, rz: 0.056, ridgeAmp: 0.06 },
      ],
      4,
      0x845e24,
      0x48b6f5,
      { flatFacet: true, aoStrength: 0.24, metallicSpec: 0.58 },
    ),
  );

  const javelinVaneGeo = ctx.trackGeo(
    buildVolleyFinGeo(0.38, 0.094, 0.034, 8, {
      archY: 0.095,
      sweepZ: 0.038,
      taperStart: 0.28,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x48b6f5,
        aoStrength: 0.26,
        metallicSpec: 0.56,
      },
    }),
  );

  const javelinCollarGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.72, rx: 0.064 },
        { y: 0.80, rx: 0.118, ridgeAmp: 0.12, ridgeFreq: 6 },
        { y: 0.89, rx: 0.104, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 0.96, rx: 0.060 },
      ],
      6,
      0x2068c8,
      0x48b6f5,
      { bakeColor: false },
    ),
  );

  const javelinArcNodeGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 1.44, rx: 0.054 },
        { y: 1.54, rx: 0.104, ridgeAmp: 0.14, ridgeFreq: 6 },
        { y: 1.64, rx: 0.054 },
      ],
      6,
      0x2068c8,
      0x48b6f5,
      { bakeColor: false },
    ),
  );

  const javelinShaftGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.76, rx: 0.052, ridgeAmp: 0.08 },
        { y: 1.18, rx: 0.044, ridgeAmp: 0.08 },
        { y: 1.54, rx: 0.058, ridgeAmp: 0.10 },
        { y: 1.98, rx: 0.040, ridgeAmp: 0.08 },
        { y: 2.44, rx: 0.036, ridgeAmp: 0.06 },
      ],
      6,
      0x6e4e1e,
      0x42aaf0,
      { aoStrength: 0.28, metallicSpec: 0.54 },
    ),
  );

  const javelinTailGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 2.44, rx: 0.040 },
        { y: 2.54, rx: 0.092, ridgeAmp: 0.12, ridgeFreq: 6 },
        { y: 2.64, rx: 0.064, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 2.72, rx: 0.012 },
      ],
      6,
      0x9a7222,
      0xf0c250,
      { bakeColor: false },
    ),
  );

  const javelinWakeGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.00, rx: 0.082 },
        { y: 0.62, rx: 0.168 },
        { y: 1.36, rx: 0.220 },
        { y: 2.00, rx: 0.148 },
        { y: 2.46, rx: 0.068 },
      ],
      14,
      0x1a56b0,
      0x48b6f5,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );

  const javelinPivots: THREE.Object3D[] = [];
  const javelinSlides: THREE.Object3D[] = [];
  const javelinWakes: THREE.Object3D[] = [];

  for (let i = 0; i < STARFALL_PROJECTILE_COUNT; i++) {
    const site = STARFALL_SITES[i];
    const sitePivot = new THREE.Group();
    sitePivot.name = `tn_javelin_pivot_${i}`;
    sitePivot.position.set(site.x, TN_JAVELIN_STOP_Y, site.z);
    sitePivot.rotation.set(site.tiltX, 0, site.tiltZ);
    ctx.projectileLayer.add(sitePivot);
    javelinPivots.push(sitePivot);

    const projSlide = new THREE.Group();
    projSlide.name = `tn_javelin_slide_${i}`;
    projSlide.position.set(0, TN_PLUNGE_START_Y, 0);
    projSlide.scale.set(1, site.lengthScale, 1);
    sitePivot.add(projSlide);
    javelinSlides.push(projSlide);

    const headMesh = new THREE.Mesh(javelinHeadGeo, ctx.shadedMat);
    headMesh.name = `tn_javelin_head_${i}`;
    projSlide.add(headMesh);

    const vaneL = new THREE.Mesh(javelinVaneGeo, ctx.shadedMat);
    vaneL.name = `tn_javelin_vane_l_${i}`;
    vaneL.position.set(0.056, 0.72, 0);
    vaneL.rotation.set(0, 0, 0.72);
    projSlide.add(vaneL);

    const vaneR = new THREE.Mesh(javelinVaneGeo, ctx.shadedMat);
    vaneR.name = `tn_javelin_vane_r_${i}`;
    vaneR.position.set(-0.056, 0.72, 0);
    vaneR.rotation.set(0, Math.PI, 0.72);
    projSlide.add(vaneR);

    const collarMesh = new THREE.Mesh(javelinCollarGeo, ctx.primaryMat);
    collarMesh.name = `tn_javelin_collar_${i}`;
    projSlide.add(collarMesh);

    const arcNodeMesh = new THREE.Mesh(javelinArcNodeGeo, ctx.primaryMat);
    arcNodeMesh.name = `tn_javelin_arc_node_${i}`;
    projSlide.add(arcNodeMesh);

    const shaftMesh = new THREE.Mesh(javelinShaftGeo, ctx.shadedMat);
    shaftMesh.name = `tn_javelin_shaft_${i}`;
    projSlide.add(shaftMesh);

    const tailMesh = new THREE.Mesh(javelinTailGeo, ctx.secondaryMat);
    tailMesh.name = `tn_javelin_tail_${i}`;
    projSlide.add(tailMesh);

    const wakeMesh = new THREE.Mesh(javelinWakeGeo, ctx.auraMat);
    wakeMesh.name = `tn_javelin_wake_${i}`;
    wakeMesh.position.set(0, 0.24, 0);
    projSlide.add(wakeMesh);
    javelinWakes.push(wakeMesh);
  }

  ctx.partLists.tn_javelin_pivots = javelinPivots;
  ctx.partLists.tn_javelin_slides = javelinSlides;
  ctx.partLists.tn_javelin_wakes = javelinWakes;

  // 3. 6 Organic High-Tessellation Curved Lightning Arcs (30 control points / 29 segs >= 24)
  const lightningArcs: THREE.Object3D[] = [];
  for (let a = 0; a < TN_LIGHTNING_PAIRS.length; a++) {
    const pair = TN_LIGHTNING_PAIRS[a];
    const pa = tnEvalJavelinCollarPos(pair.a);
    const pb = tnEvalJavelinCollarPos(pair.b);
    const mid = TN_LIGHTNING_MIDS[a];

    const arcGroup = new THREE.Group();
    arcGroup.name = `tn_lightning_arc_${a}`;
    arcGroup.position.set(mid[0], mid[1], mid[2]);
    ctx.projectileLayer.add(arcGroup);
    lightningArcs.push(arcGroup);

    const darkSpec = tnBuildOrganicArcStrand(pa, pb, mid, pair.seed, pair.archLift, 'dark');
    const darkGeo = ctx.trackGeo(buildVolleyTubeGeo(darkSpec.points, darkSpec.radii, 5, { capEnds: true }));
    const darkMesh = new THREE.Mesh(darkGeo, ctx.darkCoreMat);
    darkMesh.name = `tn_lightning_dark_${a}`;
    arcGroup.add(darkMesh);

    const primSpec = tnBuildOrganicArcStrand(pa, pb, mid, pair.seed, pair.archLift, 'primary');
    const primGeo = ctx.trackGeo(buildVolleyTubeGeo(primSpec.points, primSpec.radii, 6, { capEnds: true }));
    const primMesh = new THREE.Mesh(primGeo, ctx.primaryMat);
    primMesh.name = `tn_lightning_primary_${a}`;
    arcGroup.add(primMesh);

    const goldSpec = tnBuildOrganicArcStrand(pa, pb, mid, pair.seed, pair.archLift, 'gold');
    const goldGeo = ctx.trackGeo(buildVolleyTubeGeo(goldSpec.points, goldSpec.radii, 4, { capEnds: true }));
    const goldMesh = new THREE.Mesh(goldGeo, ctx.secondaryMat);
    goldMesh.name = `tn_lightning_gold_${a}`;
    arcGroup.add(goldMesh);
  }
  ctx.partLists.tn_lightning_arcs = lightningArcs;

  // 4. 7 Wind-Shock Impact Halos + Outer Gale Perimeter Ring (yBase >= 0.022, scale.y === 1.0)
  const craterTroughGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.08, 0.34, 0.014, 24, {
      yBase: 0.022,
      crestLift: 0.008,
      scallopFreq: 6,
      scallopAmp: 0.020,
    }),
  );
  const craterLipGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.28, 0.48, 0.024, 24, {
      yBase: 0.027,
      crestLift: 0.020,
      scallopFreq: 6,
      scallopAmp: 0.030,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x42aaf0,
        aoStrength: 0.28,
        metallicSpec: 0.54,
      },
    }),
  );
  const craterCobaltGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.44, 0.56, 0.016, 28, {
      yBase: 0.032,
      crestLift: 0.014,
      scallopFreq: 8,
      scallopAmp: 0.018,
    }),
  );
  const craterGoldGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.14, 0.25, 0.012, 20, {
      yBase: 0.048,
      crestLift: 0.008,
    }),
  );

  const craters: THREE.Object3D[] = [];
  for (let i = 0; i < STARFALL_PROJECTILE_COUNT; i++) {
    const site = STARFALL_SITES[i];
    const craterGroup = new THREE.Group();
    craterGroup.name = `tn_crater_${i}`;
    craterGroup.position.set(site.x, 0, site.z);
    ctx.groundLayer.add(craterGroup);
    craters.push(craterGroup);

    const troughMesh = new THREE.Mesh(craterTroughGeo, ctx.darkCoreMat);
    troughMesh.name = `tn_crater_trough_${i}`;
    craterGroup.add(troughMesh);

    const lipMesh = new THREE.Mesh(craterLipGeo, ctx.shadedMat);
    lipMesh.name = `tn_crater_lip_${i}`;
    craterGroup.add(lipMesh);

    const cobaltMesh = new THREE.Mesh(craterCobaltGeo, ctx.primaryMat);
    cobaltMesh.name = `tn_crater_cobalt_${i}`;
    craterGroup.add(cobaltMesh);

    const goldMesh = new THREE.Mesh(craterGoldGeo, ctx.secondaryMat);
    goldMesh.name = `tn_crater_gold_${i}`;
    craterGroup.add(goldMesh);
  }
  ctx.partLists.tn_craters = craters;

  const perimGroup = new THREE.Group();
  perimGroup.name = 'tn_perimeter_ring';
  ctx.groundLayer.add(perimGroup);
  ctx.parts.tn_perimeter_ring = perimGroup;

  const perimDarkGeo = ctx.trackGeo(
    buildVolleyRingGeo(3.26, 3.60, 0.016, 48, {
      yBase: 0.022,
      crestLift: 0.006,
    }),
  );
  const perimDarkMesh = new THREE.Mesh(perimDarkGeo, ctx.darkCoreMat);
  perimDarkMesh.name = 'tn_perim_dark';
  perimGroup.add(perimDarkMesh);

  const perimBronzeGeo = ctx.trackGeo(
    buildVolleyRingGeo(3.32, 3.54, 0.024, 48, {
      yBase: 0.027,
      crestLift: 0.018,
      scallopFreq: 12,
      scallopAmp: 0.044,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x42aaf0,
        aoStrength: 0.28,
        metallicSpec: 0.54,
      },
    }),
  );
  const perimBronzeMesh = new THREE.Mesh(perimBronzeGeo, ctx.shadedMat);
  perimBronzeMesh.name = 'tn_perim_bronze';
  perimGroup.add(perimBronzeMesh);

  const perimCobaltGeo = ctx.trackGeo(
    buildVolleyRingGeo(3.52, 3.64, 0.014, 48, {
      yBase: 0.032,
      crestLift: 0.010,
    }),
  );
  const perimCobaltMesh = new THREE.Mesh(perimCobaltGeo, ctx.primaryMat);
  perimCobaltMesh.name = 'tn_perim_cobalt';
  perimGroup.add(perimCobaltMesh);

  // 5. 14 Fulmination Spark Shards (y >= 0.24m)
  const sparkShadedGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.105, rx: 0.006 },
        { y: -0.020, rx: 0.050, ridgeAmp: 0.14 },
        { y: 0.035, rx: 0.042, ridgeAmp: 0.12 },
        { y: 0.105, rx: 0.006 },
      ],
      4,
      0x845e24,
      0x48b6f5,
      { flatFacet: true, aoStrength: 0.22, metallicSpec: 0.58 },
    ),
  );
  const sparkHdrGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.100, rx: 0.005 },
        { y: 0.000, rx: 0.046, ridgeAmp: 0.12 },
        { y: 0.100, rx: 0.005 },
      ],
      4,
      0x2078e0,
      0x48b6f5,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const sparks: THREE.Object3D[] = [];
  for (let i = 0; i < TN_SPARK_META.length; i++) {
    const meta = TN_SPARK_META[i];
    const site = STARFALL_SITES[meta.siteIdx];
    const mod = i % 3;
    const mat = mod === 0 ? ctx.primaryMat : mod === 1 ? ctx.secondaryMat : ctx.shadedMat;
    const geo = mod === 2 ? sparkShadedGeo : sparkHdrGeo;
    const sparkMesh = new THREE.Mesh(geo, mat);
    sparkMesh.name = `tn_spark_${i}`;
    sparkMesh.position.set(site.x, meta.startY, site.z);
    ctx.debrisLayer.add(sparkMesh);
    sparks.push(sparkMesh);
  }
  ctx.partLists.tn_sparks = sparks;
}

function animateTempestBoltBarrage(slot: StarfallVolleySlot, ph: StarfallVolleyPhaseState, t: number): void {
  const rScale = clamp(slot.radiusM / Math.max(1e-4, slot.spec.radiusM), 0.45, 1.85);
  const vis = ph.visibility;
  const surge = ph.surge;
  const flicker = 0.5 + 0.5 * Math.sin(t * 23.0 + slot.phaseOffset);

  // Strict HDR clamping (<= 1.66 <= 1.80) and synchronized opacity
  const pBoost = 0.84 + 0.18 * surge + 0.05 * flicker;
  const sBoost = 0.82 + 0.18 * surge + 0.04 * (1 - flicker);
  setVolleyHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setVolleyHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.18 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.20 * surge), 0, 0.94);

  // Keep groundLayer.scale.y === 1.0 ALWAYS
  slot.groundLayer.scale.set(1.0, 1.0, 1.0);

  // 1. Animate Overhead Cobalt-Gold Cloud-Ring Compass
  const skyCompass = slot.parts.tn_sky_compass;
  if (skyCompass) {
    const sc = ph.skySigilScale;
    skyCompass.scale.set(rScale * sc, sc, rScale * sc);
    skyCompass.position.y = 5.15 + 0.08 * Math.sin(t * 2.8 + slot.phaseOffset);
    skyCompass.rotation.y = t * 0.52 + slot.phaseOffset * 0.3;
    skyCompass.rotation.x = 0.045 * Math.sin(t * 1.9 + slot.phaseOffset);
    skyCompass.rotation.z = 0.045 * Math.cos(t * 1.7 + slot.phaseOffset);
  }
  const cobaltBand = slot.parts.tn_sky_wind_band_cobalt;
  if (cobaltBand) {
    cobaltBand.rotation.y = t * 1.65;
  }
  const goldBand = slot.parts.tn_sky_wind_band_gold;
  if (goldBand) {
    goldBand.rotation.y = -t * 1.28;
  }

  // 2. Animate 7 Dragon-Bronze Storm-Javelins & Wind-Shock Impact Halos
  const pivots = slot.partLists.tn_javelin_pivots;
  const slides = slot.partLists.tn_javelin_slides;
  const wakes = slot.partLists.tn_javelin_wakes;
  const craters = slot.partLists.tn_craters;
  const dissolve = ph.shatterDissolve;
  const dissolveEase = easeInCubic(dissolve);
  const telegraphGrow = smoothstep(0.0, 0.85, ph.skyTelegraph);

  if (pivots && slides && wakes && craters) {
    for (let i = 0; i < STARFALL_PROJECTILE_COUNT; i++) {
      const site = STARFALL_SITES[i];
      const pivot = pivots[i];
      const slide = slides[i];
      const wake = wakes[i];
      const crater = craters[i];

      const plunge = evalProjectilePlunge(ph.plungeMaster, site.stagger);
      const impactRaw = clamp((ph.plungeMaster - (site.stagger + 0.40)) / 0.20, 0, 1);
      const impactSnap = impactRaw > 0 ? clamp(easeOutBack(impactRaw, 2.05), 0.1, 1.20) : 0;

      // Subtle post-impact harmonic ring-hum in tilt without ever dipping below clearance
      const ringDecay = impactRaw > 0 && dissolve < 0.01 ? Math.exp(-impactRaw * 3.8) : 0;
      const vib = ringDecay * 0.032 * Math.sin(t * 36.0 + i * 2.1);

      pivot.position.set(site.x * rScale, TN_JAVELIN_STOP_Y, site.z * rScale);
      pivot.rotation.set(site.tiltX + vib, 0, site.tiltZ - vib * 0.8);

      const poiseHover = (1 - plunge) * 0.08 * Math.sin(t * 9.5 + i * 1.3);
      const dissolveLift = dissolveEase * 0.42;
      const slideY = Math.max(0, lerp(TN_PLUNGE_START_Y, 0.0, plunge) + poiseHover + dissolveLift);
      slide.position.set(0, slideY, 0);

      const projRadScale = lerp(0.18, 1.0, telegraphGrow) * lerp(1.0, 0.18, dissolveEase);
      const projLenScale = site.lengthScale * lerp(0.55, 1.0, telegraphGrow) * lerp(1.0, 0.62, dissolveEase);
      slide.scale.set(projRadScale, projLenScale, projRadScale);
      slide.visible = vis > 0.01 && telegraphGrow > 0.02;

      const midPlungeFlare = Math.sin(plunge * Math.PI);
      const wakeLen = lerp(0.42, 1.22, midPlungeFlare) * (1 - 0.56 * ph.craterShockwave) * (1 - dissolveEase);
      const wakeRad = lerp(0.76, 1.12, midPlungeFlare) * lerp(1.0, 0.55, ph.craterShockwave);
      wake.scale.set(wakeRad, Math.max(0.05, wakeLen), wakeRad);
      wake.visible = slide.visible && wakeLen > 0.08;

      // Ground wind-shock halo (scale.y === 1.0 ALWAYS)
      crater.position.set(site.x * rScale, 0, site.z * rScale);
      crater.rotation.y = t * 0.72 + i * 0.9;
      if (impactRaw > 0.01) {
        const cPulse = 1.0 + 0.06 * Math.sin(t * 8.4 + i * 1.7) * (1 - dissolve);
        const cScale = clamp(impactSnap * cPulse * lerp(1.0, 1.16, dissolveEase), 0.12, 1.32);
        crater.scale.set(cScale, 1.0, cScale);
        crater.visible = vis > 0.01;
      } else {
        const preTele = lerp(0.16, 0.34, ph.skyTelegraph);
        crater.scale.set(preTele, 1.0, preTele);
        crater.visible = vis > 0.01 && ph.skyTelegraph > 0.12;
      }
    }
  }

  // 3. Animate 6 Organic Curved Lightning Arcs bridging impacted javelin collars
  const arcs = slot.partLists.tn_lightning_arcs;
  if (arcs) {
    for (let a = 0; a < TN_LIGHTNING_PAIRS.length; a++) {
      const pair = TN_LIGHTNING_PAIRS[a];
      const mid = TN_LIGHTNING_MIDS[a];
      const arc = arcs[a];
      if (!arc) continue;

      const plungeA = evalProjectilePlunge(ph.plungeMaster, STARFALL_SITES[pair.a].stagger);
      const plungeB = evalProjectilePlunge(ph.plungeMaster, STARFALL_SITES[pair.b].stagger);
      const linkReady = smoothstep(0.72, 1.0, Math.min(plungeA, plungeB));
      const arcFade = linkReady * (1 - easeInCubic(dissolve));

      arc.position.set(mid[0] * rScale, mid[1], mid[2] * rScale);
      if (arcFade > 0.02 && vis > 0.01) {
        const snap = easeOutCubic(linkReady);
        const crackle = 0.94 + 0.12 * Math.sin(t * 31.0 + pair.seed * 3.1);
        arc.scale.set(rScale * lerp(0.84, 1.0, snap), crackle * lerp(0.55, 1.02, snap), rScale * lerp(0.84, 1.0, snap));
        arc.visible = true;
      } else {
        arc.scale.set(rScale * 0.5, 0.5, rScale * 0.5);
        arc.visible = false;
      }
    }
  }

  // 4. Outer Gale Perimeter Ring (scale.y === 1.0 ALWAYS)
  const perim = slot.parts.tn_perimeter_ring;
  if (perim) {
    const ps = rScale * ph.perimeterShock;
    perim.scale.set(ps, 1.0, ps);
    perim.rotation.y = -t * 0.36;
    perim.visible = vis > 0;
  }

  // 5. 14 Fulmination Spark Shards erupting outward (y >= 0.24m ALWAYS)
  const sparks = slot.partLists.tn_sparks;
  if (sparks) {
    for (let i = 0; i < TN_SPARK_META.length; i++) {
      const meta = TN_SPARK_META[i];
      const site = STARFALL_SITES[meta.siteIdx];
      const spark = sparks[i];
      if (!spark) continue;

      const impactRaw = clamp((ph.plungeMaster - (site.stagger + 0.42)) / 0.36, 0, 1);
      const burst = clamp(impactRaw * 0.52 + ph.debrisBurst * 0.62, 0, 1);
      const travel = easeOutCubic(burst);
      const arcY = Math.sin(burst * Math.PI) * meta.peakH;
      const sx = site.x * rScale + meta.dirX * travel * meta.speed * (0.72 + 0.28 * rScale);
      const sy = Math.max(0.24, meta.startY + arcY);
      const sz = site.z * rScale + meta.dirZ * travel * meta.speed * (0.72 + 0.28 * rScale);

      spark.position.set(sx, sy, sz);
      spark.rotation.set(t * meta.spinX + i, t * meta.spinY + i * 0.7, t * meta.spinZ);
      const sc = meta.scale * smoothstep(0.0, 0.14, impactRaw) * (1 - 0.72 * dissolveEase);
      spark.scale.set(sc, sc * 1.18, sc);
      spark.visible = impactRaw > 0.02 && vis > 0.01 && sc > 0.04;
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 4: `nightlord_comet_verdict` (Void Salvo: Dusk-Star Fall)
// ----------------------------------------------------------------------------

function buildNightlordCometVerdictSlot(ctx: StarfallVolleyBuildCtx): void {
  // 1. Overhead Fractured Dark-Sun Zenith Ring (y = 5.25m)
  const zenithRing = new THREE.Group();
  zenithRing.name = 'nl_zenith_ring';
  zenithRing.position.set(0, 5.25, 0);
  ctx.skyLayer.add(zenithRing);
  ctx.parts.nl_zenith_ring = zenithRing;

  const halfDarkGeo = ctx.trackGeo(
    buildVolleyRingGeo(2.52, 2.94, 0.054, 28, {
      yBase: -0.056,
      crestLift: 0.024,
      startAngle: -Math.PI * 0.43,
      arcAngle: Math.PI * 0.86,
    }),
  );
  const halfObsidianGeo = ctx.trackGeo(
    buildVolleyRingGeo(2.58, 2.88, 0.084, 28, {
      yBase: -0.020,
      crestLift: 0.048,
      scallopFreq: 6,
      scallopAmp: 0.054,
      startAngle: -Math.PI * 0.43,
      arcAngle: Math.PI * 0.86,
      shade: {
        baseHex: 0x161222,
        rimHex: 0xd89828,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );
  const halfGoldRimGeo = ctx.trackGeo(
    buildVolleyRingGeo(2.46, 2.58, 0.030, 26, {
      yBase: 0.026,
      crestLift: 0.016,
      startAngle: -Math.PI * 0.43,
      arcAngle: Math.PI * 0.86,
    }),
  );

  const zenithHalves: THREE.Object3D[] = [];
  for (let h = 0; h < 2; h++) {
    const halfGroup = new THREE.Group();
    halfGroup.name = `nl_zenith_half_${h}`;
    halfGroup.rotation.y = h * Math.PI;
    zenithRing.add(halfGroup);
    zenithHalves.push(halfGroup);

    const hDark = new THREE.Mesh(halfDarkGeo, ctx.darkCoreMat);
    hDark.name = `nl_zenith_half_dark_${h}`;
    halfGroup.add(hDark);

    const hObs = new THREE.Mesh(halfObsidianGeo, ctx.shadedMat);
    hObs.name = `nl_zenith_half_obsidian_${h}`;
    halfGroup.add(hObs);

    const hGold = new THREE.Mesh(halfGoldRimGeo, ctx.secondaryMat);
    hGold.name = `nl_zenith_half_gold_${h}`;
    halfGroup.add(hGold);
  }
  ctx.partLists.nl_zenith_halves = zenithHalves;

  const voidRingGeo = ctx.trackGeo(
    buildVolleyRingGeo(1.74, 1.96, 0.036, 40, {
      yBase: 0.010,
      crestLift: 0.020,
      scallopFreq: 6,
      scallopAmp: 0.040,
    }),
  );
  const voidRingMesh = new THREE.Mesh(voidRingGeo, ctx.primaryMat);
  voidRingMesh.name = 'nl_zenith_void_ring';
  zenithRing.add(voidRingMesh);
  ctx.parts.nl_zenith_void_ring = voidRingMesh;

  const voidCoreGeo = ctx.trackGeo(
    buildVolleyRingGeo(1.48, 1.74, 0.028, 36, {
      yBase: -0.020,
      crestLift: 0.010,
    }),
  );
  const voidCoreMesh = new THREE.Mesh(voidCoreGeo, ctx.darkCoreMat);
  voidCoreMesh.name = 'nl_zenith_void_core';
  zenithRing.add(voidCoreMesh);

  const crownSpikeGeo = ctx.trackGeo(
    buildVolleyFinGeo(0.96, 0.145, 0.062, 8, {
      archY: 0.062,
      taperStart: 0.24,
      shade: {
        baseHex: 0x161222,
        rimHex: 0xd89828,
        aoStrength: 0.28,
        metallicSpec: 0.58,
      },
    }),
  );
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * TAU + 0.24;
    const spike = new THREE.Mesh(crownSpikeGeo, ctx.shadedMat);
    spike.name = `nl_zenith_crown_spike_${k}`;
    spike.position.set(Math.cos(ang) * 2.74, 0.028, Math.sin(ang) * 2.74);
    spike.rotation.y = -ang;
    zenithRing.add(spike);
  }

  // 2. 7 Sculpted Dark-Obsidian & Gold Dusk-Comets (bottom clears local y = 0.04m, core at y = 0.34m)
  const cometCoreGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.04, rx: 0.032, rz: 0.032, ridgeAmp: 0.06 },
        { y: 0.11, rx: 0.155, rz: 0.146, twist: 0.18, ridgeAmp: 0.14 },
        { y: 0.22, rx: 0.244, rz: 0.236, twist: 0.36, ridgeAmp: 0.16 },
        { y: 0.34, rx: 0.260, rz: 0.252, twist: 0.52, ridgeAmp: 0.16 },
        { y: 0.46, rx: 0.222, rz: 0.214, twist: 0.72, ridgeAmp: 0.14 },
        { y: 0.56, rx: 0.132, rz: 0.126, twist: 0.90, ridgeAmp: 0.10 },
        { y: 0.64, rx: 0.038, rz: 0.038, ridgeAmp: 0.05 },
      ],
      6,
      0x161124,
      0xdca030,
      { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.54 },
    ),
  );

  const cometFissureGoldGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.242, 0.278, 0.030, 18, {
      yBase: -0.015,
      crestLift: 0.010,
      scallopFreq: 6,
      scallopAmp: 0.020,
    }),
  );

  const cometFissureVioletGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.230, 0.266, 0.026, 18, {
      yBase: -0.013,
      crestLift: 0.008,
      scallopFreq: 6,
      scallopAmp: 0.018,
    }),
  );

  const cometHaloGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.306, 0.378, 0.024, 24, {
      yBase: -0.012,
      crestLift: 0.010,
      scallopFreq: 6,
      scallopAmp: 0.018,
    }),
  );

  // Sleek tapered velvet-violet & gold comet-tail wake (ZERO shower-curtain shells!)
  // Local y = 0 anchored cleanly at wakeGroup.position.y = 0.45m behind the comet boulder
  const cometWakeConeGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: 0.00, rx: 0.244 },
        { y: 0.51, rx: 0.194 },
        { y: 1.11, rx: 0.134 },
        { y: 1.69, rx: 0.082 },
        { y: 2.20, rx: 0.044 },
      ],
      14,
      0x2c1050,
      0xdca030,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
  );

  const cometRibbonVioletGeo = ctx.trackGeo(
    tnBuildCometTailRibbonGeo(0.0, 0.01, 2.37, 0.215, 0.046, 0.021),
  );
  const cometRibbonGoldGeo = ctx.trackGeo(
    tnBuildCometTailRibbonGeo(Math.PI, 0.03, 2.27, 0.195, 0.040, 0.015),
  );

  const cometPivots: THREE.Object3D[] = [];
  const cometSlides: THREE.Object3D[] = [];
  const cometCores: THREE.Object3D[] = [];
  const cometHalos: THREE.Object3D[] = [];
  const cometWakes: THREE.Object3D[] = [];

  for (let i = 0; i < STARFALL_PROJECTILE_COUNT; i++) {
    const site = STARFALL_SITES[i];
    const sitePivot = new THREE.Group();
    sitePivot.name = `nl_comet_pivot_${i}`;
    sitePivot.position.set(site.x, TN_COMET_STOP_Y, site.z);
    sitePivot.rotation.set(site.tiltX, 0, site.tiltZ);
    ctx.projectileLayer.add(sitePivot);
    cometPivots.push(sitePivot);

    const projSlide = new THREE.Group();
    projSlide.name = `nl_comet_slide_${i}`;
    projSlide.position.set(0, TN_PLUNGE_START_Y, 0);
    sitePivot.add(projSlide);
    cometSlides.push(projSlide);

    const coreGroup = new THREE.Group();
    coreGroup.name = `nl_comet_core_group_${i}`;
    projSlide.add(coreGroup);
    cometCores.push(coreGroup);

    const coreMesh = new THREE.Mesh(cometCoreGeo, ctx.shadedMat);
    coreMesh.name = `nl_comet_core_${i}`;
    coreGroup.add(coreMesh);

    const fissureGold = new THREE.Mesh(cometFissureGoldGeo, ctx.secondaryMat);
    fissureGold.name = `nl_comet_fissure_gold_${i}`;
    fissureGold.position.set(0, 0.34, 0);
    fissureGold.rotation.set(0.28, i * 0.7, 0.22);
    coreGroup.add(fissureGold);

    const fissureViolet = new THREE.Mesh(cometFissureVioletGeo, ctx.primaryMat);
    fissureViolet.name = `nl_comet_fissure_violet_${i}`;
    fissureViolet.position.set(0, 0.34, 0);
    fissureViolet.rotation.set(-0.30, i * 1.1 + 0.8, -0.20);
    coreGroup.add(fissureViolet);

    const haloMesh = new THREE.Mesh(cometHaloGeo, ctx.secondaryMat);
    haloMesh.name = `nl_comet_halo_${i}`;
    haloMesh.position.set(0, 0.34, 0);
    haloMesh.rotation.order = 'XZY';
    haloMesh.rotation.set(0.22, i * 0.85, -0.16);
    projSlide.add(haloMesh);
    cometHalos.push(haloMesh);

    const wakeGroup = new THREE.Group();
    wakeGroup.name = `nl_comet_wake_${i}`;
    wakeGroup.position.set(0, 0.45, 0);
    projSlide.add(wakeGroup);
    cometWakes.push(wakeGroup);

    const wakeCone = new THREE.Mesh(cometWakeConeGeo, ctx.auraMat);
    wakeCone.name = `nl_comet_wake_cone_${i}`;
    wakeGroup.add(wakeCone);

    const ribbonViolet = new THREE.Mesh(cometRibbonVioletGeo, ctx.primaryMat);
    ribbonViolet.name = `nl_comet_ribbon_violet_${i}`;
    wakeGroup.add(ribbonViolet);

    const ribbonGold = new THREE.Mesh(cometRibbonGoldGeo, ctx.secondaryMat);
    ribbonGold.name = `nl_comet_ribbon_gold_${i}`;
    wakeGroup.add(ribbonGold);
  }

  ctx.partLists.nl_comet_pivots = cometPivots;
  ctx.partLists.nl_comet_slides = cometSlides;
  ctx.partLists.nl_comet_cores = cometCores;
  ctx.partLists.nl_comet_halos = cometHalos;
  ctx.partLists.nl_comet_wakes = cometWakes;

  // 3. 7 Obsidian Shock-Craters + Outer Eclipse Perimeter Ring (yBase >= 0.022, scale.y === 1.0)
  const craterBedGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.08, 0.34, 0.014, 24, {
      yBase: 0.022,
      crestLift: 0.008,
      scallopFreq: 6,
      scallopAmp: 0.020,
    }),
  );
  const craterRimGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.28, 0.49, 0.026, 24, {
      yBase: 0.027,
      crestLift: 0.022,
      scallopFreq: 6,
      scallopAmp: 0.034,
      shade: {
        baseHex: 0x161222,
        rimHex: 0xd89828,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const craterVioletGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.45, 0.56, 0.016, 28, {
      yBase: 0.032,
      crestLift: 0.014,
      scallopFreq: 8,
      scallopAmp: 0.018,
    }),
  );
  const craterGoldGeo = ctx.trackGeo(
    buildVolleyRingGeo(0.15, 0.25, 0.012, 20, {
      yBase: 0.048,
      crestLift: 0.008,
    }),
  );

  const craters: THREE.Object3D[] = [];
  for (let i = 0; i < STARFALL_PROJECTILE_COUNT; i++) {
    const site = STARFALL_SITES[i];
    const craterGroup = new THREE.Group();
    craterGroup.name = `nl_crater_${i}`;
    craterGroup.position.set(site.x, 0, site.z);
    ctx.groundLayer.add(craterGroup);
    craters.push(craterGroup);

    const bedMesh = new THREE.Mesh(craterBedGeo, ctx.darkCoreMat);
    bedMesh.name = `nl_crater_bed_${i}`;
    craterGroup.add(bedMesh);

    const rimMesh = new THREE.Mesh(craterRimGeo, ctx.shadedMat);
    rimMesh.name = `nl_crater_rim_${i}`;
    craterGroup.add(rimMesh);

    const violetMesh = new THREE.Mesh(craterVioletGeo, ctx.primaryMat);
    violetMesh.name = `nl_crater_violet_${i}`;
    craterGroup.add(violetMesh);

    const goldMesh = new THREE.Mesh(craterGoldGeo, ctx.secondaryMat);
    goldMesh.name = `nl_crater_gold_${i}`;
    craterGroup.add(goldMesh);
  }
  ctx.partLists.nl_craters = craters;

  const perimGroup = new THREE.Group();
  perimGroup.name = 'nl_perimeter_ring';
  ctx.groundLayer.add(perimGroup);
  ctx.parts.nl_perimeter_ring = perimGroup;

  const perimDarkGeo = ctx.trackGeo(
    buildVolleyRingGeo(3.30, 3.68, 0.016, 48, {
      yBase: 0.022,
      crestLift: 0.006,
    }),
  );
  const perimDarkMesh = new THREE.Mesh(perimDarkGeo, ctx.darkCoreMat);
  perimDarkMesh.name = 'nl_perim_dark';
  perimGroup.add(perimDarkMesh);

  const perimObsGeo = ctx.trackGeo(
    buildVolleyRingGeo(3.36, 3.62, 0.026, 48, {
      yBase: 0.027,
      crestLift: 0.020,
      scallopFreq: 12,
      scallopAmp: 0.048,
      shade: {
        baseHex: 0x161222,
        rimHex: 0xd89828,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const perimObsMesh = new THREE.Mesh(perimObsGeo, ctx.shadedMat);
  perimObsMesh.name = 'nl_perim_obsidian';
  perimGroup.add(perimObsMesh);

  const perimVioletGeo = ctx.trackGeo(
    buildVolleyRingGeo(3.60, 3.72, 0.014, 48, {
      yBase: 0.032,
      crestLift: 0.010,
    }),
  );
  const perimVioletMesh = new THREE.Mesh(perimVioletGeo, ctx.primaryMat);
  perimVioletMesh.name = 'nl_perim_violet';
  perimGroup.add(perimVioletMesh);

  const perimGoldGeo = ctx.trackGeo(
    buildVolleyRingGeo(3.24, 3.34, 0.014, 48, {
      yBase: 0.036,
      crestLift: 0.008,
    }),
  );
  const perimGoldMesh = new THREE.Mesh(perimGoldGeo, ctx.secondaryMat);
  perimGoldMesh.name = 'nl_perim_gold';
  perimGroup.add(perimGoldMesh);

  // 4. 14 Obsidian Dusk-Crater Splinters (y >= 0.28m)
  const splinterObsGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.125, rx: 0.010 },
        { y: -0.040, rx: 0.064, ridgeAmp: 0.16 },
        { y: 0.032, rx: 0.056, twist: 0.30, ridgeAmp: 0.14 },
        { y: 0.125, rx: 0.008 },
      ],
      5,
      0x161124,
      0xdca030,
      { flatFacet: true, aoStrength: 0.28, metallicSpec: 0.56 },
    ),
  );
  const splinterHdrGeo = ctx.trackGeo(
    buildVolleyLoftGeo(
      [
        { y: -0.115, rx: 0.008 },
        { y: -0.015, rx: 0.054, ridgeAmp: 0.14 },
        { y: 0.115, rx: 0.008 },
      ],
      5,
      0x8a28d8,
      0xdca030,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < TN_SPLINTER_META.length; i++) {
    const meta = TN_SPLINTER_META[i];
    const site = STARFALL_SITES[meta.siteIdx];
    const isObs = i % 5 < 3;
    const isGold = !isObs && i % 2 === 0;
    const mat = isObs ? ctx.shadedMat : isGold ? ctx.secondaryMat : ctx.primaryMat;
    const geo = isObs ? splinterObsGeo : splinterHdrGeo;
    const splinterMesh = new THREE.Mesh(geo, mat);
    splinterMesh.name = `nl_splinter_${i}`;
    splinterMesh.position.set(site.x, meta.startY, site.z);
    ctx.debrisLayer.add(splinterMesh);
    splinters.push(splinterMesh);
  }
  ctx.partLists.nl_splinters = splinters;
}

function animateNightlordCometVerdict(slot: StarfallVolleySlot, ph: StarfallVolleyPhaseState, t: number): void {
  const rScale = clamp(slot.radiusM / Math.max(1e-4, slot.spec.radiusM), 0.45, 1.85);
  const vis = ph.visibility;
  const surge = ph.surge;
  const eclipsePulse = 0.5 + 0.5 * Math.sin(t * 6.4 + slot.phaseOffset);

  // Strict HDR clamping (<= 1.66 <= 1.80) and synchronized opacity
  const pBoost = 0.85 + 0.17 * surge + 0.04 * eclipsePulse;
  const sBoost = 0.84 + 0.18 * surge + 0.04 * (1 - eclipsePulse);
  setVolleyHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setVolleyHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.18 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.76 + 0.18 * surge), 0, 0.94);

  // Keep groundLayer.scale.y === 1.0 ALWAYS
  slot.groundLayer.scale.set(1.0, 1.0, 1.0);

  const dissolve = ph.shatterDissolve;
  const dissolveEase = easeInCubic(dissolve);
  const telegraphGrow = smoothstep(0.0, 0.86, ph.skyTelegraph);

  // 1. Animate Overhead Fractured Dark-Sun Zenith Ring
  const zenithRing = slot.parts.nl_zenith_ring;
  if (zenithRing) {
    const sc = ph.skySigilScale;
    zenithRing.scale.set(rScale * sc, sc, rScale * sc);
    zenithRing.position.y = 5.25 + 0.07 * Math.sin(t * 2.2 + slot.phaseOffset);
    zenithRing.rotation.y = -t * 0.34 + slot.phaseOffset * 0.25;
    zenithRing.rotation.x = 0.05 * Math.cos(t * 1.5 + slot.phaseOffset);
    zenithRing.rotation.z = 0.04 * Math.sin(t * 1.3 + slot.phaseOffset);
  }
  const zenithHalves = slot.partLists.nl_zenith_halves;
  if (zenithHalves && zenithHalves.length >= 2) {
    const split = 0.08 + 0.06 * Math.sin(t * 3.1 + slot.phaseOffset) + 0.34 * easeOutCubic(dissolve);
    zenithHalves[0].position.set(split, 0.03 * Math.sin(t * 2.6), 0);
    zenithHalves[1].position.set(-split, -0.03 * Math.sin(t * 2.6), 0);
  }
  const voidRing = slot.parts.nl_zenith_void_ring;
  if (voidRing) {
    voidRing.rotation.y = t * 1.12;
  }

  // 2. Animate 7 Dark-Obsidian & Gold Dusk-Comets + Sleek Comet-Tail Wakes + Obsidian Shock-Craters
  const pivots = slot.partLists.nl_comet_pivots;
  const slides = slot.partLists.nl_comet_slides;
  const cores = slot.partLists.nl_comet_cores;
  const halos = slot.partLists.nl_comet_halos;
  const wakes = slot.partLists.nl_comet_wakes;
  const craters = slot.partLists.nl_craters;

  if (pivots && slides && cores && halos && wakes && craters) {
    for (let i = 0; i < STARFALL_PROJECTILE_COUNT; i++) {
      const site = STARFALL_SITES[i];
      const pivot = pivots[i];
      const slide = slides[i];
      const core = cores[i];
      const halo = halos[i];
      const wake = wakes[i];
      const crater = craters[i];

      const plunge = evalProjectilePlunge(ph.plungeMaster, site.stagger);
      const impactRaw = clamp((ph.plungeMaster - (site.stagger + 0.40)) / 0.20, 0, 1);
      const impactSnap = impactRaw > 0 ? clamp(easeOutBack(impactRaw, 2.05), 0.1, 1.20) : 0;

      pivot.position.set(site.x * rScale, TN_COMET_STOP_Y, site.z * rScale);
      pivot.rotation.set(site.tiltX, 0, site.tiltZ);

      const poiseHover = (1 - plunge) * 0.07 * Math.sin(t * 7.8 + i * 1.4);
      const dissolveLift = dissolveEase * 0.46;
      const slideY = Math.max(0, lerp(TN_PLUNGE_START_Y, 0.0, plunge) + poiseHover + dissolveLift);
      slide.position.set(0, slideY, 0);

      const cScale = lerp(0.20, 1.0, telegraphGrow) * lerp(1.0, 0.22, dissolveEase);
      slide.scale.set(cScale, cScale, cScale);
      slide.visible = vis > 0.01 && telegraphGrow > 0.02;

      // Spin craggy obsidian meteoroid strictly around local plunge Y axis (preserves clearance)
      core.rotation.y = t * (1.85 + i * 0.22) + i * 1.1;

      // Orbit tilted antique-gold equatorial halo smoothly around comet center (y = 0.34m)
      halo.rotation.y = -t * (2.4 + i * 0.18) + i * 0.85;

      // Sleek tapered comet-tail wake flares during descent and softens gracefully on hold
      const midFlare = Math.sin(plunge * Math.PI);
      const wakeLen =
        lerp(0.48, 1.24, midFlare) * site.lengthScale * (1 - 0.54 * ph.craterShockwave) * (1 - dissolveEase);
      const wakeRad = lerp(0.84, 1.10, midFlare) * lerp(1.0, 0.62, ph.craterShockwave);
      wake.scale.set(wakeRad, Math.max(0.06, wakeLen), wakeRad);
      wake.rotation.y = t * 2.2 + i * 0.9;
      wake.visible = slide.visible && wakeLen > 0.08;

      // Obsidian shock-crater snapping open with 1.20x impact pop (scale.y === 1.0 ALWAYS)
      crater.position.set(site.x * rScale, 0, site.z * rScale);
      crater.rotation.y = -t * 0.52 + i * 1.05;
      if (impactRaw > 0.01) {
        const pulse = 1.0 + 0.055 * Math.sin(t * 7.2 + i * 1.5) * (1 - dissolve);
        const crScale = clamp(impactSnap * pulse * lerp(1.0, 1.16, dissolveEase), 0.12, 1.32);
        crater.scale.set(crScale, 1.0, crScale);
        crater.visible = vis > 0.01;
      } else {
        const preTele = lerp(0.16, 0.34, ph.skyTelegraph);
        crater.scale.set(preTele, 1.0, preTele);
        crater.visible = vis > 0.01 && ph.skyTelegraph > 0.12;
      }
    }
  }

  // 3. Outer Eclipse Perimeter Ring (scale.y === 1.0 ALWAYS)
  const perim = slot.parts.nl_perimeter_ring;
  if (perim) {
    const ps = rScale * ph.perimeterShock;
    perim.scale.set(ps, 1.0, ps);
    perim.rotation.y = t * 0.28;
    perim.visible = vis > 0;
  }

  // 4. 14 Obsidian Dusk-Crater Splinters blasting radially upward & outward (y >= 0.28m ALWAYS)
  const splinters = slot.partLists.nl_splinters;
  if (splinters) {
    for (let i = 0; i < TN_SPLINTER_META.length; i++) {
      const meta = TN_SPLINTER_META[i];
      const site = STARFALL_SITES[meta.siteIdx];
      const splinter = splinters[i];
      if (!splinter) continue;

      const impactRaw = clamp((ph.plungeMaster - (site.stagger + 0.42)) / 0.36, 0, 1);
      const burst = clamp(impactRaw * 0.50 + ph.debrisBurst * 0.64, 0, 1);
      const travel = easeOutCubic(burst);
      const arcY = Math.sin(burst * Math.PI) * meta.peakH;
      const sx = site.x * rScale + meta.dirX * travel * meta.speed * (0.74 + 0.26 * rScale);
      const sy = Math.max(0.28, meta.startY + arcY);
      const sz = site.z * rScale + meta.dirZ * travel * meta.speed * (0.74 + 0.26 * rScale);

      splinter.position.set(sx, sy, sz);
      splinter.rotation.set(t * meta.spinX + i * 0.6, t * meta.spinY + i, t * meta.spinZ);
      const sc = meta.scale * smoothstep(0.0, 0.14, impactRaw) * (1 - 0.72 * dissolveEase);
      splinter.scale.set(sc, sc * 1.12, sc);
      splinter.visible = impactRaw > 0.02 && vis > 0.01 && sc > 0.04;
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildVolleySlotInternal(kind: StarfallVolleyKind, slotIndex: number): StarfallVolleySlot {
  const spec = VOLLEY_SPEC_BY_KIND.get(kind) ?? STARFALL_VOLLEY_SPECS[0];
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

  const auraMat = createVolleyAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `starfall_volley_${kind}_${slotIndex}`;
  root.visible = false;

  const volleyPivot = new THREE.Group();
  volleyPivot.name = `starfall_volley_pivot_${kind}_${slotIndex}`;
  volleyPivot.rotation.order = 'YXZ';
  root.add(volleyPivot);

  const groundLayer = new THREE.Group();
  groundLayer.name = `starfall_volley_ground_${kind}_${slotIndex}`;
  volleyPivot.add(groundLayer);

  const skyLayer = new THREE.Group();
  skyLayer.name = `starfall_volley_sky_${kind}_${slotIndex}`;
  volleyPivot.add(skyLayer);

  const projectileLayer = new THREE.Group();
  projectileLayer.name = `starfall_volley_projectiles_${kind}_${slotIndex}`;
  volleyPivot.add(projectileLayer);

  const debrisLayer = new THREE.Group();
  debrisLayer.name = `starfall_volley_debris_${kind}_${slotIndex}`;
  volleyPivot.add(debrisLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: StarfallVolleyBuildCtx = {
    kind,
    spec,
    groundLayer,
    skyLayer,
    projectileLayer,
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

  if (kind === 'solar_lance_rain') {
    buildSolarLanceRainSlot(ctx);
  } else if (kind === 'glacial_icicle_hail') {
    buildGlacialIcicleHailSlot(ctx);
  } else if (kind === 'tempest_bolt_barrage') {
    buildTempestBoltBarrageSlot(ctx);
  } else {
    buildNightlordCometVerdictSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    volleyPivot,
    groundLayer,
    skyLayer,
    projectileLayer,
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
    radiusM: spec.radiusM,
    scaleFactor: spec.defaultScale,
    yaw: 0,
    stage: 'sky_telegraph',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.83,
  };
}

function animateVolleySlot(slot: StarfallVolleySlot, ph: StarfallVolleyPhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.90, 0, 0.92);
  slot.auraMat.uniforms.uSurge.value = ph.surge;
  slot.auraMat.uniforms.uMaxAlpha.value = slot.spec.maxWakeAlpha;

  // Keep vertical scale >= 0.78 so grounded crater rings/cracks (y >= 0.022) NEVER dip below minY = 0.015m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.volleyPivot.scale.set(s, Math.max(0.78, s), s);
  slot.volleyPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_lance_rain') {
    animateSolarLanceRain(slot, ph, t);
  } else if (slot.kind === 'glacial_icicle_hail') {
    animateGlacialIcicleHail(slot, ph, t);
  } else if (slot.kind === 'tempest_bolt_barrage') {
    animateTempestBoltBarrage(slot, ph, t);
  } else {
    animateNightlordCometVerdict(slot, ph, t);
  }
}

function applyVolleyColorTint(slot: StarfallVolleySlot, colorHex?: number): void {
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
 * Builds a standalone sculpted 3D starfall volley model posed mid-barrage (`progress = 0.36` by default,
 * showing both impaled crater impacts AND streaking mid-air spears/comets!) for codex previews or mounting.
 */
export function createStarfallVolleyModel(
  kind: StarfallVolleyKind,
  options?: StarfallVolleyModelOpts,
): StarfallVolleyModel {
  const safeKind: StarfallVolleyKind = VOLLEY_SPEC_BY_KIND.has(kind) ? kind : 'solar_lance_rain';
  const slot = buildVolleySlotInternal(safeKind, 0);
  const rawU = options?.progress !== undefined ? options.progress : options?.uNorm;
  const u = clamp(safeNum(rawU, 0.36), 0, 0.999);
  const t = safeNum(options?.time, 1.25);

  slot.scaleFactor = clamp(safeNum(options?.scale, slot.spec.defaultScale), 0.45, 3.0);
  slot.radiusM = clamp(safeNum(options?.radiusM, slot.spec.radiusM), 2.0, 20.0);
  slot.yaw = safeNum(options?.yaw, 0);
  applyVolleyColorTint(slot, options?.colorHex);

  slot.root.visible = true;
  slot.active = true;
  const ph = evalStarfallVolleyPhase(u, t, 0);
  animateVolleySlot(slot, ph, t);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    volleyPivot: slot.volleyPivot,
    groundLayer: slot.groundLayer,
    skyLayer: slot.skyLayer,
    projectileLayer: slot.projectileLayer,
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

function extractVolleyVec3(v: StarfallVolleyVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (0.00 deg drift!). */
function extractVolleyAimYaw(forwardOrYaw: StarfallVolleyAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractVolleyVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Starfall Volley & Sky-Lance Barrage Arts VFX.
 */
export class StarfallVolleyVfxView {
  public readonly group: THREE.Group;
  private readonly slots: StarfallVolleySlot[] = [];
  private readonly poolsByKind: Record<StarfallVolleyKind, StarfallVolleySlot[]>;
  private readonly instanceCache: StarfallVolleyInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'starfall_volley_vfx_root';

    this.poolsByKind = {
      solar_lance_rain: [],
      glacial_icicle_hail: [],
      tempest_bolt_barrage: [],
      nightlord_comet_verdict: [],
    };

    for (let k = 0; k < STARFALL_VOLLEY_KINDS.length; k++) {
      const kind = STARFALL_VOLLEY_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < STARFALL_VOLLEY_POOL_PER_KIND; i++) {
        const slot = buildVolleySlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a starfall volley centered at `originGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: StarfallVolleyKind,
    originGroundPos: StarfallVolleyVec3Like,
    forwardOrYaw?: StarfallVolleyAimInput,
    opts?: StarfallVolleySpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: StarfallVolleyKind = VOLLEY_SPEC_BY_KIND.has(kind) ? kind : 'solar_lance_rain';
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

    const [ox, oy, oz] = extractVolleyVec3(originGroundPos);
    const yaw = extractVolleyAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const radiusM = clamp(safeNum(opts?.radiusM, chosen.spec.radiusM), 2.0, 20.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    applyVolleyColorTint(chosen, opts?.colorHex);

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

    const ph = evalStarfallVolleyPhase(initProg, this.simTime, chosen.phaseOffset);
    animateVolleySlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active starfall volleys with zero per-frame heap allocations. */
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
      const ph = evalStarfallVolleyPhase(u, t, slot.phaseOffset);
      animateVolleySlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly StarfallVolleyInstance[] {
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
      s.stage = 'sky_telegraph';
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
