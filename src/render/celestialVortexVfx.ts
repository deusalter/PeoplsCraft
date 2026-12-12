/**
 * Sculpted 3D Elemental Celestial-Vortex & Singularity Gravity-Well Arts VFX (Milestone B42).
 *
 * Pairs 1:1 with the C42 Halcyon Codex (`CELESTIAL_VORTEX_IDS` & `CELESTIAL_VORTEX_SPECS`):
 *   1. `solar_corona_maelstrom` (element: 'solar', radiusM: 7.0, 2.10s) — Tiered gilded-bronze solar turbine ground ring with inward-sweeping sun-vane blades & molten amber floor vortex, 4 spiraling cathedral-gold plasma-ribbon arms curving inward toward a pulsing golden corona accretion core, orbiting embers/solar petals at non-intersecting radii & translucent grazing-Fresnel heat-shimmer funnel (alpha <= 0.46)
 *   2. `glacial_blizzard_gyre`  (element: 'frost', radiusM: 6.5, 2.15s) — Hexagonal frost-granite vortex rim with 6 inward-hooked sapphire ice-talons, twin counter-rotating faceted cryo-crystal rings at staggered radii/altitudes (ZERO ring-vs-ring or ring-vs-talon intersections!), 4 swirling sapphire-cyan snow-squall ribbons & orbiting diamond ice-shards drawn toward a central multifaceted cryo-core prism
 *   3. `tempest_cyclone_eye`    (element: 'storm', radiusM: 8.0, 2.05s) — Storm-bronze anemometer stator base with cobalt directional gale arcs, 3 tilted wind-shear aero-foil rings at cleanly separated radii/elevations, 4 sweeping translucent cerulean updraft ribbons ascending around a central eye-of-the-storm cobalt orb & 6 high-tessellation (>= 26 smooth Catmull-Rom segments, ZERO sawtooth zigzags!) curved braided storm-lightning arcs
 *   4. `nightlord_event_horizon`(element: 'void',  radiusM: 8.5, 2.30s) — Gothic obsidian-and-gilt accretion ritual ring with 6 upturned basalt monolith teeth curving inward, hovering dark-obsidian singularity sphere surrounded by a tilted golden-rimmed Dark-Sun accretion disk & silky low-alpha (maxShellAlpha <= 0.34) velvet-violet gravitational lensing shroud, plus 12 orbiting faceted obsidian shards spiraling inward with smooth violet-gold tidal ribbons
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (100% THREE.NormalBlending on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= CELESTIAL_VORTEX_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.630 (<= 0.642 rotating, <= 0.65 world-space top-cap)
 *   - Smooth grazing-Fresnel organic vortex shrouds ONLY (low center alpha ~0.07-0.12, unidirectional spiral/inward FBM flow; ZERO opaque funnel shells, ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots, ZERO sawtooth zigzags)
 *   - Exact YXZ aim Euler order (< 0.01 deg drift), strict ground clearance (minY >= 0.01 across u in [0, 1] & extreme scales/radii with groundLayer.scale.y === 1.0)
 *   - Zero-allocation 12-slot pool (3 x 4), 4-stage choreography (coalesce -> gravity_pull -> singularity_collapse -> aftermath), full NaN/Infinity sanitization & 0 unnamed nodes
 */

import * as THREE from 'three';

export const CELESTIAL_VORTEX_KINDS = [
  'solar_corona_maelstrom',
  'glacial_blizzard_gyre',
  'tempest_cyclone_eye',
  'nightlord_event_horizon',
] as const;

export type CelestialVortexKind = (typeof CELESTIAL_VORTEX_KINDS)[number];
export type CelestialVortexElement = 'solar' | 'frost' | 'storm' | 'void';
export type CelestialVortexPhase = 'coalesce' | 'gravity_pull' | 'singularity_collapse' | 'aftermath';

export const CELESTIAL_VORTEX_MAX_HDR = 1.80;
export const CELESTIAL_VORTEX_POOL_PER_KIND = 3;
export const CELESTIAL_VORTEX_POOL_SIZE = CELESTIAL_VORTEX_KINDS.length * CELESTIAL_VORTEX_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface CelestialVortexSpec {
  readonly key: CelestialVortexKind;
  readonly id: CelestialVortexKind;
  readonly element: CelestialVortexElement;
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
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.66 so HalfFloat + 5-mip Bloom + ACES preserves deep chroma with 0.000% whiteout)
export const CELESTIAL_VORTEX_SPECS: readonly CelestialVortexSpec[] = [
  {
    key: 'solar_corona_maelstrom',
    id: 'solar_corona_maelstrom',
    element: 'solar',
    label: 'Corona Maelstrom',
    elementLabel: 'Solar Pull',
    subtitle: 'Sun-Flare Well · Solar Pull Burn + Collapse',
    radiusM: 7.0,
    defaultDuration: 2.10,
    defaultScale: 1.0,
    patternKind: 0.0,
    maxShellAlpha: 0.46, // Strictly <= 0.46 translucent grazing-Fresnel heat-shimmer funnel!
    primaryHdr: [1.58, 1.00, 0.16],
    secondaryHdr: [1.50, 0.48, 0.10],
    auraCoreRgb: [0.10, 0.036, 0.008],
    darkCoreRgb: [0.044, 0.020, 0.009],
  },
  {
    key: 'glacial_blizzard_gyre',
    id: 'glacial_blizzard_gyre',
    element: 'frost',
    label: 'Blizzard Gyre',
    elementLabel: 'Frost Pull',
    subtitle: 'Frost-Vortex Pull · Cryo Gyre Snare + Frost Slow',
    radiusM: 6.5,
    defaultDuration: 2.15,
    defaultScale: 1.0,
    patternKind: 1.0,
    maxShellAlpha: 0.46,
    primaryHdr: [0.22, 1.18, 1.62],
    secondaryHdr: [0.42, 1.38, 1.54],
    auraCoreRgb: [0.016, 0.054, 0.148],
    darkCoreRgb: [0.015, 0.034, 0.088],
  },
  {
    key: 'tempest_cyclone_eye',
    id: 'tempest_cyclone_eye',
    element: 'storm',
    label: 'Cyclone Eye',
    elementLabel: 'Storm Pull',
    subtitle: 'Storm-Tempest Eye · Updraft Vortex + Shock Spin',
    radiusM: 8.0,
    defaultDuration: 2.05,
    defaultScale: 1.0,
    patternKind: 2.0,
    maxShellAlpha: 0.48,
    primaryHdr: [0.18, 1.18, 1.64],
    secondaryHdr: [1.46, 1.02, 0.18],
    auraCoreRgb: [0.018, 0.040, 0.140],
    darkCoreRgb: [0.016, 0.028, 0.078],
  },
  {
    key: 'nightlord_event_horizon',
    id: 'nightlord_event_horizon',
    element: 'void',
    label: 'Event Horizon',
    elementLabel: 'Void Pull',
    subtitle: 'Abyss Singularity · Gravity Crush + Poise Drain',
    radiusM: 8.5,
    defaultDuration: 2.30,
    defaultScale: 1.0,
    patternKind: 3.0,
    maxShellAlpha: 0.34, // Strictly <= 0.34 silky velvet-violet gravitational lensing shroud!
    primaryHdr: [0.96, 0.30, 1.54],
    secondaryHdr: [1.48, 0.96, 0.20],
    auraCoreRgb: [0.024, 0.008, 0.048],
    darkCoreRgb: [0.012, 0.007, 0.024],
  },
];

const VORTEX_SPEC_BY_KIND = new Map<CelestialVortexKind, CelestialVortexSpec>(
  CELESTIAL_VORTEX_SPECS.map((s) => [s.key, s]),
);

export type CelestialVortexVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type CelestialVortexAimInput = number | CelestialVortexVec3Like;

export interface CelestialVortexSpawnOpts {
  readonly scale?: number;
  readonly radiusM?: number;
  readonly duration?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface CelestialVortexModelOpts {
  readonly progress?: number;
  readonly uNorm?: number;
  readonly scale?: number;
  readonly radiusM?: number;
  readonly time?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

export interface CelestialVortexSlotInfo {
  readonly id: number;
  readonly kind: CelestialVortexKind;
  readonly element: CelestialVortexElement;
  readonly phase: CelestialVortexPhase;
  readonly stage: CelestialVortexPhase;
  readonly progress: number;
  readonly radiusM: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface CelestialVortexModel {
  readonly kind: CelestialVortexKind;
  readonly spec: CelestialVortexSpec;
  readonly root: THREE.Group;
  readonly vortexPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly coreLayer: THREE.Group;
  readonly funnelLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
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

/** Sets an HDR color while strictly clamping every channel to <= CELESTIAL_VORTEX_MAX_HDR (1.80). */
function setVortexHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.66,
): void {
  const cap = Math.min(safeNum(maxCap, 1.66), CELESTIAL_VORTEX_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface VortexBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const VORTEX_KEY_DIR = new THREE.Vector3(0.44, 0.78, 0.44).normalize();
const VORTEX_FILL_DIR = new THREE.Vector3(-0.56, 0.30, -0.77).normalize();
const VORTEX_VIEW_DIR = new THREE.Vector3(0.30, 0.48, 0.82).normalize();
const VORTEX_HALF_VEC = new THREE.Vector3().addVectors(VORTEX_KEY_DIR, VORTEX_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.630 on EVERY vertex (strictly <= 0.642
 * on rotating parts and <= 0.65 world-space top-cap luminance under any rotation or tilt).
 */
function bakeVortexSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: VortexBakeOpts,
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

    const keyDot = Math.max(0, nx * VORTEX_KEY_DIR.x + ny * VORTEX_KEY_DIR.y + nz * VORTEX_KEY_DIR.z);
    const fillDot = Math.max(0, nx * VORTEX_FILL_DIR.x + ny * VORTEX_FILL_DIR.y + nz * VORTEX_FILL_DIR.z);
    const hemi = 0.28 + 0.28 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * VORTEX_VIEW_DIR.x + ny * VORTEX_VIEW_DIR.y + nz * VORTEX_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.86;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * VORTEX_HALF_VEC.x + ny * VORTEX_HALF_VEC.y + nz * VORTEX_HALF_VEC.z);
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

export interface VortexLoftRing {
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
 * Builds a sculpted multi-ring faceted lofted mesh (corona accretion cores, multifaceted
 * cryo-core prisms, eye-of-the-storm orbs, dark-obsidian singularity spheres, gravitational
 * lensing shrouds, heat-shimmer funnels, hooked ice-talons, basalt monolith teeth, orbiting shards).
 */
function buildVortexLoftGeo(
  rings: readonly VortexLoftRing[],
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
    bakeVortexSculptedGeo(geo, {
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
 * Builds a sleek beveled solar turbine ring, hexagonal frost-granite rim, counter-rotating
 * cryo-crystal ring, tilted aero-foil ring, or tilted golden-rimmed Dark-Sun accretion disk (`y >= yBase`).
 */
function buildVortexRingGeo(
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
    readonly shade?: VortexBakeOpts;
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
    bakeVortexSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered sun-vane blade / aero-foil vane / solar petal /
 * directional gale fin along +X (or symmetrically centered `-len/2..+len/2`).
 */
function buildVortexFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 8,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: VortexBakeOpts;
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
    bakeVortexSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a high-tessellation C1-smooth Catmull-Rom 3D spiral ribbon / curved braided lightning
 * arc / inward-hooked talon / tidal ribbon (`segments >= 26` by default, ZERO sawtooth zigzags!).
 */
function buildVortexCatmullTubeGeo(
  controlPts: readonly (readonly [number, number, number])[],
  segments = 32,
  rStart = 0.025,
  rMid = 0.042,
  rEnd = 0.012,
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly tension?: number;
    readonly shade?: VortexBakeOpts;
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
    const baseR = f < 0.5 ? lerp(rStart, rMid, smoothstep(0, 0.5, f)) : lerp(rMid, rEnd, smoothstep(0.5, 1, f));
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
    bakeVortexSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Smooth Grazing Fresnel-Rim & Unidirectional FBM Vortex Shroud Shader
// ============================================================================

const VORTEX_AURA_VERT = /* glsl */ `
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
 * Smooth grazing Fresnel-rim & unidirectional FBM vortex shroud / lensing shader.
 * - Low face-on center alpha (~0.07..0.12) so central accretion cores, Dark-Sun disks,
 *   and inward-spiraling ribbons stay razor crisp (ZERO opaque funnel shells!).
 * - Unidirectional swirling FBM flow along vUv.y (ZERO fishnets, ZERO crossing-sine polka-dots!).
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.68)) <= 1.80 HDR,
 *   and strictly enforces per-archetype uMaxAlpha (<= 0.46 Solar, <= 0.34 Nightlord!).
 */
const VORTEX_AURA_FRAG = /* glsl */ `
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
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.80);

    float uAng = vUv.x * 6.2831853 + uTime * (uPatternKind < 1.5 ? 1.15 : 1.55);
    vec2 seamUv = vec2(cos(uAng), sin(uAng));
    float v = clamp(vUv.y, 0.0, 1.0);
    float speed = uPatternKind < 1.5 ? 2.0 : 2.7;
    float flowV = v * 3.6 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.70 + seamUv.y * 0.78, flowV));
    float nB = fbm3(vec2(seamUv.y * 1.98 - seamUv.x * 0.74, flowV * 1.35 + nA * 0.78));
    float stream = smoothstep(0.36, 0.86, nB);

    float endFade = smoothstep(0.0, 0.10, v) * (1.0 - smoothstep(0.84, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.62 + (1.0 - v) * 0.34, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.04 + stream * 0.34 * (0.28 + 0.72 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.68));

    float centerAlpha = 0.075 + 0.045 * stream;
    float edgeAlpha = 0.66 + 0.14 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, uMaxAlpha);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createVortexAuraMaterial(spec: CelestialVortexSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VORTEX_AURA_VERT,
    fragmentShader: VORTEX_AURA_FRAG,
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
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Celestial-Vortex Gravity-Well Choreography & Pool Slot Contract
// ============================================================================

export interface CelestialVortexPhaseState {
  readonly u: number;
  readonly phase: CelestialVortexPhase;
  readonly coalesce: number;            // 0..1 ring/core coalescence (0.00..0.18)
  readonly gravityPull: number;         // 0..1 sustained inward spiral pull (0.18..0.56)
  readonly singularityCollapse: number; // 0..1 implosive pinch & overpressure collapse (0.56..0.80)
  readonly aftermath: number;           // 0..1 outward decompression & dissolve (0.80..1.00)
  readonly groundScale: number;         // Ground stator/rim XZ scale (groundLayer.scale.y === 1.0 ALWAYS!)
  readonly coreScale: number;           // Accretion core / cryo prism / storm orb / singularity sphere scale
  readonly pullPinch: number;           // Radial funnel/ribbon pinch (1.0 pull -> 0.58 collapse -> 1.18 aftermath)
  readonly spinVelocity: number;        // Angular acceleration multiplier (peaks during collapse!)
  readonly collapseBurst: number;       // 0..1 crisp bell-curve surge peaking at singularity_collapse (u ~ 0.68)
  readonly surge: number;               // 0..1 energetic glow boost
  readonly visibility: number;          // Overall opacity envelope
}

const VORTEX_PHASE_SCRATCH: {
  u: number;
  phase: CelestialVortexPhase;
  coalesce: number;
  gravityPull: number;
  singularityCollapse: number;
  aftermath: number;
  groundScale: number;
  coreScale: number;
  pullPinch: number;
  spinVelocity: number;
  collapseBurst: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  phase: 'coalesce',
  coalesce: 0,
  gravityPull: 0,
  singularityCollapse: 0,
  aftermath: 0,
  groundScale: 0.3,
  coreScale: 0.25,
  pullPinch: 1.0,
  spinVelocity: 1.0,
  collapseBurst: 0,
  surge: 0.5,
  visibility: 1,
};

function evalCelestialVortexPhase(uRaw: number, t: number, phaseOffset: number): CelestialVortexPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.6 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    const snap = easeOutBack(a, 1.50);
    VORTEX_PHASE_SCRATCH.u = u;
    VORTEX_PHASE_SCRATCH.phase = 'coalesce';
    VORTEX_PHASE_SCRATCH.coalesce = a;
    VORTEX_PHASE_SCRATCH.gravityPull = 0;
    VORTEX_PHASE_SCRATCH.singularityCollapse = 0;
    VORTEX_PHASE_SCRATCH.aftermath = 0;
    VORTEX_PHASE_SCRATCH.groundScale = clamp(lerp(0.28, 1.0, snap), 0.26, 1.08);
    VORTEX_PHASE_SCRATCH.coreScale = lerp(0.22, 0.92, easeOutCubic(a));
    VORTEX_PHASE_SCRATCH.pullPinch = lerp(1.16, 1.0, smoothstep(0, 1, a));
    VORTEX_PHASE_SCRATCH.spinVelocity = lerp(0.6, 1.15, a);
    VORTEX_PHASE_SCRATCH.collapseBurst = 0;
    VORTEX_PHASE_SCRATCH.surge = 0.48 + 0.36 * a;
    VORTEX_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.22, a);
  } else if (u < 0.56) {
    const p = (u - 0.18) / 0.38;
    VORTEX_PHASE_SCRATCH.u = u;
    VORTEX_PHASE_SCRATCH.phase = 'gravity_pull';
    VORTEX_PHASE_SCRATCH.coalesce = 1;
    VORTEX_PHASE_SCRATCH.gravityPull = p;
    VORTEX_PHASE_SCRATCH.singularityCollapse = 0;
    VORTEX_PHASE_SCRATCH.aftermath = 0;
    VORTEX_PHASE_SCRATCH.groundScale = 1.0 + 0.025 * Math.sin(t * 4.2 + phaseOffset);
    VORTEX_PHASE_SCRATCH.coreScale = lerp(0.92, 1.08, p) + 0.05 * pulse;
    VORTEX_PHASE_SCRATCH.pullPinch = lerp(1.0, 0.84, smoothstep(0, 1, p));
    VORTEX_PHASE_SCRATCH.spinVelocity = lerp(1.15, 1.85, p);
    VORTEX_PHASE_SCRATCH.collapseBurst = 0;
    VORTEX_PHASE_SCRATCH.surge = 0.72 + 0.22 * pulse;
    VORTEX_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.80) {
    const c = (u - 0.56) / 0.24;
    const bell = Math.sin(c * Math.PI);
    const pinchIn = smoothstep(0.0, 0.48, c) * (1 - smoothstep(0.55, 1.0, c));
    const snapOut = easeOutBack(clamp((c - 0.42) / 0.58, 0, 1), 2.15);
    VORTEX_PHASE_SCRATCH.u = u;
    VORTEX_PHASE_SCRATCH.phase = 'singularity_collapse';
    VORTEX_PHASE_SCRATCH.coalesce = 1;
    VORTEX_PHASE_SCRATCH.gravityPull = 1;
    VORTEX_PHASE_SCRATCH.singularityCollapse = c;
    VORTEX_PHASE_SCRATCH.aftermath = 0;
    VORTEX_PHASE_SCRATCH.groundScale = 1.0 + 0.09 * bell;
    // Implosive compression then 1.22x overpressure singularity snap!
    VORTEX_PHASE_SCRATCH.coreScale = clamp(lerp(1.08, 0.72, pinchIn) + 0.46 * snapOut * bell, 0.68, 1.24);
    VORTEX_PHASE_SCRATCH.pullPinch = lerp(0.84, 0.58, pinchIn) + 0.28 * clamp(snapOut, 0, 1.15) * smoothstep(0.45, 0.95, c);
    VORTEX_PHASE_SCRATCH.spinVelocity = 1.85 + 0.95 * bell;
    VORTEX_PHASE_SCRATCH.collapseBurst = bell;
    VORTEX_PHASE_SCRATCH.surge = 0.86 + 0.14 * bell;
    VORTEX_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const af = (u - 0.80) / 0.20;
    const ease = smoothstep(0, 1, af);
    const vis = 1 - easeOutCubic(af);
    VORTEX_PHASE_SCRATCH.u = u;
    VORTEX_PHASE_SCRATCH.phase = 'aftermath';
    VORTEX_PHASE_SCRATCH.coalesce = 1;
    VORTEX_PHASE_SCRATCH.gravityPull = 1;
    VORTEX_PHASE_SCRATCH.singularityCollapse = 1;
    VORTEX_PHASE_SCRATCH.aftermath = af;
    VORTEX_PHASE_SCRATCH.groundScale = lerp(1.0, 1.12, easeOutCubic(af));
    VORTEX_PHASE_SCRATCH.coreScale = lerp(0.98, 0.34, ease);
    VORTEX_PHASE_SCRATCH.pullPinch = lerp(0.96, 1.22, easeOutCubic(af));
    VORTEX_PHASE_SCRATCH.spinVelocity = lerp(1.60, 0.55, ease);
    VORTEX_PHASE_SCRATCH.collapseBurst = 0;
    VORTEX_PHASE_SCRATCH.surge = lerp(0.72, 0.08, ease);
    VORTEX_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return VORTEX_PHASE_SCRATCH;
}

interface CelestialVortexBuildCtx {
  readonly kind: CelestialVortexKind;
  readonly spec: CelestialVortexSpec;
  readonly groundLayer: THREE.Group;
  readonly coreLayer: THREE.Group;
  readonly funnelLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface CelestialVortexSlot {
  readonly kind: CelestialVortexKind;
  readonly spec: CelestialVortexSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly vortexPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly coreLayer: THREE.Group;
  readonly funnelLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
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
  phase: CelestialVortexPhase;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// <<<SOLAR_GLACIAL_VORTEX_SPLICE_START>>>
// ============================================================================
// Solar Corona Maelstrom & Glacial Blizzard Gyre — Sculpted Builders & Animators
// ============================================================================

const SG_SOLAR_VANE_COUNT = 8;
const SG_SOLAR_FLOOR_VEIN_COUNT = 4;
const SG_SOLAR_ARM_COUNT = 4;
const SG_SOLAR_ORBIT_COUNT = 12;

const SG_SOLAR_ORBIT_R: readonly number[] = [
  1.38, 1.72, 2.14, 2.46, 1.52, 1.94,
  2.32, 1.44, 1.84, 2.24, 2.50, 1.62,
];
const SG_SOLAR_ORBIT_Y: readonly number[] = [
  0.54, 0.88, 1.24, 1.58, 1.88, 2.18,
  2.46, 2.74, 2.98, 3.22, 3.42, 1.08,
];
const SG_SOLAR_ORBIT_A: readonly number[] = [
  0.00, 0.56, 1.18, 1.74, 2.28, 2.84,
  3.40, 3.96, 4.52, 5.06, 5.62, 6.08,
];
const SG_SOLAR_ORBIT_SPD: readonly number[] = [
  1.32, 1.12, 0.96, 0.84, 1.24, 1.04,
  0.90, 1.28, 1.08, 0.92, 0.82, 1.18,
];
const SG_SOLAR_ORBIT_SCL: readonly number[] = [
  0.96, 1.08, 0.92, 1.12, 0.88, 1.04,
  0.94, 1.10, 0.90, 1.06, 0.86, 1.00,
];

const SG_GLACIAL_TALON_COUNT = 6;
const SG_GLACIAL_ARM_COUNT = 4;
const SG_GLACIAL_ORBIT_COUNT = 12;

// Staggered cleanly across altitude bands: lower base (y <= 1.00), outer lower-ring lane (y=1.26..2.30),
// and outer upper-ring lane (y=2.62..3.48) so ZERO ice-shards intersect either cryo ring at any phase!
const SG_GLACIAL_ORBIT_R: readonly number[] = [
  1.10, 1.48, 2.12, 2.26, 2.18, 2.08,
  1.96, 1.78, 1.88, 2.04, 2.18, 1.72,
];
const SG_GLACIAL_ORBIT_Y: readonly number[] = [
  0.52, 0.80, 1.26, 1.56, 1.92, 2.30,
  2.62, 2.86, 3.08, 3.28, 3.48, 0.96,
];
const SG_GLACIAL_ORBIT_A: readonly number[] = [
  0.14, 0.72, 1.30, 1.88, 2.46, 3.04,
  3.62, 4.20, 4.78, 5.36, 5.88, 6.18,
];
const SG_GLACIAL_ORBIT_SPD: readonly number[] = [
  1.38, 1.14, 0.98, 0.86, 1.30, 1.08,
  0.94, 1.34, 1.16, 1.00, 0.88, 1.22,
];
const SG_GLACIAL_ORBIT_SCL: readonly number[] = [
  1.02, 0.92, 1.08, 0.96, 0.90, 1.06,
  0.94, 1.00, 1.10, 0.88, 0.98, 1.04,
];

function sgMakeNamedMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  return mesh;
}

function sgMakeNamedGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

function sgBuildHelixControlPts(
  baseAngle: number,
  radii: readonly number[],
  heights: readonly number[],
  totalSweep: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const count = Math.min(radii.length, heights.length);
  const denom = Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const f = i / denom;
    const a = baseAngle + f * totalSweep;
    pts.push([Math.cos(a) * radii[i], heights[i], Math.sin(a) * radii[i]]);
  }
  return pts;
}

// ----------------------------------------------------------------------------
// Archetype 1: solar_corona_maelstrom (Corona Maelstrom — Solar Pull)
// ----------------------------------------------------------------------------

function buildSolarCoronaMaelstromSlot(ctx: CelestialVortexBuildCtx): void {
  const { groundLayer, coreLayer, funnelLayer, orbitLayer, parts, partLists, trackGeo } = ctx;

  // --- Ground Layer (17 sculpted meshes, minY >= 0.022m, staggered >= 0.006m) ---
  const outerTurbineGeo = trackGeo(
    buildVortexRingGeo(2.32, 2.72, 0.14, 48, {
      yBase: 0.022,
      crestLift: 0.06,
      scallopFreq: 8,
      scallopAmp: 0.075,
      innerScallopAmp: 0.018,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x4e351c,
        rimHex: 0xc28a38,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );
  const outerTurbineRing = sgMakeNamedMesh('solar_outer_turbine_ring', outerTurbineGeo, ctx.shadedMat);
  groundLayer.add(outerTurbineRing);
  parts.outerTurbineRing = outerTurbineRing;

  const innerStatorGeo = trackGeo(
    buildVortexRingGeo(1.54, 1.84, 0.09, 36, {
      yBase: 0.028,
      crestLift: 0.026,
      scallopFreq: 8,
      scallopAmp: 0.022,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x3b2613,
        rimHex: 0xb0782c,
        aoStrength: 0.32,
        metallicSpec: 0.52,
      },
    }),
  );
  const innerStatorRing = sgMakeNamedMesh('solar_inner_stator_ring', innerStatorGeo, ctx.shadedMat);
  groundLayer.add(innerStatorRing);
  parts.innerStatorRing = innerStatorRing;

  const moltenChannelGeo = trackGeo(
    buildVortexRingGeo(1.88, 2.26, 0.030, 40, {
      yBase: 0.035,
      crestLift: 0.006,
      bevelRatio: 0.22,
    }),
  );
  const moltenChannelRing = sgMakeNamedMesh('solar_molten_channel_ring', moltenChannelGeo, ctx.primaryMat);
  groundLayer.add(moltenChannelRing);
  parts.moltenChannelRing = moltenChannelRing;

  const sunwellInnerGeo = trackGeo(
    buildVortexRingGeo(0.85, 1.42, 0.026, 32, {
      yBase: 0.042,
      crestLift: 0.008,
      bevelRatio: 0.24,
    }),
  );
  const sunwellInnerRing = sgMakeNamedMesh('solar_sunwell_inner_ring', sunwellInnerGeo, ctx.secondaryMat);
  groundLayer.add(sunwellInnerRing);
  parts.sunwellInnerRing = sunwellInnerRing;

  const hearthPlateGeo = trackGeo(
    buildVortexRingGeo(0.24, 0.76, 0.055, 24, {
      yBase: 0.048,
      crestLift: 0.018,
      scallopFreq: 8,
      scallopAmp: 0.032,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x382210,
        rimHex: 0xb87e2e,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const hearthPlate = sgMakeNamedMesh('solar_hearth_medallion', hearthPlateGeo, ctx.shadedMat);
  groundLayer.add(hearthPlate);
  parts.hearthPlate = hearthPlate;

  // 8 inward-sweeping sculpted sun-vane turbine blades mounted atop outer turbine ring
  const vaneGeo = trackGeo(
    buildVortexFinGeo(0.86, 0.102, 0.034, 10, {
      archY: 0.12,
      sweepZ: 0.14,
      taperStart: 0.30,
      shade: {
        baseHex: 0x5c3e1e,
        rimHex: 0xc8923a,
        aoStrength: 0.26,
        metallicSpec: 0.62,
      },
    }),
  );
  const vaneRingGroup = sgMakeNamedGroup('solar_turbine_vane_ring');
  groundLayer.add(vaneRingGroup);
  parts.vaneRingGroup = vaneRingGroup;

  const vaneMeshes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_VANE_COUNT; i++) {
    const a = (i / SG_SOLAR_VANE_COUNT) * TAU;
    const pivot = sgMakeNamedGroup(`solar_turbine_vane_pivot_${i}`);
    pivot.position.set(Math.cos(a) * 2.48, 0.21, Math.sin(a) * 2.48);
    pivot.rotation.y = -a + Math.PI * 0.68;

    const vane = sgMakeNamedMesh(`solar_turbine_vane_${i}`, vaneGeo, ctx.shadedMat);
    vane.rotation.set(0.26, 0, 0.34);
    pivot.add(vane);
    vaneRingGroup.add(pivot);
    vaneMeshes.push(vane);
  }
  partLists.solarVanes = vaneMeshes;

  // 4 glowing molten floor vortex spiral veins skimming cleanly above floor rings (y = 0.098..0.130)
  const floorVeinGroup = sgMakeNamedGroup('solar_floor_vein_group');
  groundLayer.add(floorVeinGroup);
  parts.floorVeinGroup = floorVeinGroup;

  const floorRadii = [2.36, 2.04, 1.62, 1.18, 0.78];
  const floorHeights = [0.104, 0.124, 0.116, 0.104, 0.098];
  const floorVeins: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_FLOOR_VEIN_COUNT; i++) {
    const pts = sgBuildHelixControlPts((i / SG_SOLAR_FLOOR_VEIN_COUNT) * TAU, floorRadii, floorHeights, Math.PI * 0.78);
    const veinGeo = trackGeo(
      buildVortexCatmullTubeGeo(pts, 28, 0.015, 0.019, 0.008, 5, {
        aspect: 2.8,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const vein = sgMakeNamedMesh(`solar_floor_vein_${i}`, veinGeo, ctx.secondaryMat);
    floorVeinGroup.add(vein);
    floorVeins.push(vein);
  }
  partLists.solarFloorVeins = floorVeins;

  // --- Core Layer (6 sculpted meshes centered at y = 1.95m, concentric non-intersecting gaps) ---
  const corePivot = sgMakeNamedGroup('solar_core_pivot');
  corePivot.position.set(0, 1.95, 0);
  coreLayer.add(corePivot);
  parts.corePivot = corePivot;

  const nucleusRings: VortexLoftRing[] = [
    { y: -0.34, rx: 0.012 },
    { y: -0.28, rx: 0.19, ridgeAmp: 0.03, ridgeFreq: 8 },
    { y: -0.16, rx: 0.31, ridgeAmp: 0.04, ridgeFreq: 8 },
    { y: 0.0, rx: 0.355, ridgeAmp: 0.04, ridgeFreq: 8 },
    { y: 0.16, rx: 0.31, ridgeAmp: 0.04, ridgeFreq: 8 },
    { y: 0.28, rx: 0.19, ridgeAmp: 0.03, ridgeFreq: 8 },
    { y: 0.34, rx: 0.012 },
  ];
  const nucleusGeo = trackGeo(
    buildVortexLoftGeo(nucleusRings, 16, 0x261408, 0x805020, {
      bakeColor: false,
    }),
  );
  const nucleusMesh = sgMakeNamedMesh('solar_core_sunspot_nucleus', nucleusGeo, ctx.darkCoreMat);
  corePivot.add(nucleusMesh);
  parts.nucleusMesh = nucleusMesh;

  // Equatorial gilt-bronze astrolabe collar (r: 0.42..0.54, strictly clears 0.369 nucleus & 0.60 halo)
  const collarGeo = trackGeo(
    buildVortexRingGeo(0.42, 0.54, 0.10, 24, {
      yBase: -0.05,
      crestLift: 0.022,
      scallopFreq: 8,
      scallopAmp: 0.016,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x5c3c18,
        rimHex: 0xc8963c,
        aoStrength: 0.26,
        metallicSpec: 0.64,
      },
    }),
  );
  const collarMesh = sgMakeNamedMesh('solar_core_astrolabe_collar', collarGeo, ctx.shadedMat);
  corePivot.add(collarMesh);
  parts.collarMesh = collarMesh;

  // Primary blazing golden corona accretion halo (r: 0.60..0.72, near-horizontal orbital ring tilted +22 deg)
  const haloPrimaryPivot = sgMakeNamedGroup('solar_core_halo_primary_pivot');
  haloPrimaryPivot.rotation.order = 'YXZ';
  haloPrimaryPivot.rotation.set(0.384, 0, 0.08);
  corePivot.add(haloPrimaryPivot);
  parts.haloPrimaryPivot = haloPrimaryPivot;

  const haloPrimaryGeo = trackGeo(
    buildVortexRingGeo(0.60, 0.72, 0.042, 36, {
      xyPlane: false,
      yBase: -0.021,
      crestLift: 0.010,
      bevelRatio: 0.26,
    }),
  );
  const haloPrimaryMesh = sgMakeNamedMesh('solar_core_corona_halo_primary', haloPrimaryGeo, ctx.primaryMat);
  haloPrimaryPivot.add(haloPrimaryMesh);

  // Secondary counter-tilted solar flare accretion ring (r: 0.78..0.86, near-horizontal orbital ring tilted -26 deg)
  const haloSecondaryPivot = sgMakeNamedGroup('solar_core_halo_secondary_pivot');
  haloSecondaryPivot.rotation.order = 'YXZ';
  haloSecondaryPivot.rotation.set(-0.454, 0, -0.08);
  corePivot.add(haloSecondaryPivot);
  parts.haloSecondaryPivot = haloSecondaryPivot;

  const haloSecondaryGeo = trackGeo(
    buildVortexRingGeo(0.78, 0.86, 0.030, 36, {
      xyPlane: false,
      yBase: -0.015,
      crestLift: 0.008,
      bevelRatio: 0.28,
    }),
  );
  const haloSecondaryMesh = sgMakeNamedMesh('solar_core_corona_halo_secondary', haloSecondaryGeo, ctx.secondaryMat);
  haloSecondaryPivot.add(haloSecondaryMesh);

  // Twin axial corona polar spires (clears collar & rings cleanly along Y axis)
  const spireGeo = trackGeo(
    buildVortexLoftGeo(
      [
        { y: 0.0, rx: 0.008 },
        { y: 0.09, rx: 0.052 },
        { y: 0.22, rx: 0.032 },
        { y: 0.34, rx: 0.006 },
      ],
      6,
      0x885818,
      0xe0a838,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const polarSpireTop = sgMakeNamedMesh('solar_core_polar_spire_top', spireGeo, ctx.primaryMat);
  polarSpireTop.position.set(0, 0.39, 0);
  corePivot.add(polarSpireTop);

  const polarSpireBot = sgMakeNamedMesh('solar_core_polar_spire_bot', spireGeo, ctx.primaryMat);
  polarSpireBot.position.set(0, -0.39, 0);
  polarSpireBot.rotation.x = Math.PI;
  corePivot.add(polarSpireBot);

  // --- Funnel Layer (5 sculpted meshes: grazing heat-shimmer shroud + 4 plasma-ribbon arms) ---
  const shimmerRings: VortexLoftRing[] = [
    { y: 0.14, rx: 2.15 },
    { y: 0.52, rx: 1.72 },
    { y: 0.95, rx: 1.38 },
    { y: 1.45, rx: 1.18 },
    { y: 1.95, rx: 1.12 },
    { y: 2.48, rx: 1.28 },
    { y: 3.05, rx: 1.64 },
    { y: 3.55, rx: 2.02 },
    { y: 4.05, rx: 2.38 },
  ];
  const shimmerFunnelGeo = trackGeo(
    buildVortexLoftGeo(shimmerRings, 28, 0x3c1c06, 0xc88424, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const shimmerFunnel = sgMakeNamedMesh('solar_heat_shimmer_funnel', shimmerFunnelGeo, ctx.auraMat);
  funnelLayer.add(shimmerFunnel);
  parts.shimmerFunnel = shimmerFunnel;

  const armGroup = sgMakeNamedGroup('solar_plasma_arms_group');
  funnelLayer.add(armGroup);
  parts.armGroup = armGroup;

  const armRadii = [2.58, 2.18, 1.76, 1.36, 1.14, 1.50, 1.92];
  const armHeights = [0.54, 0.92, 1.36, 1.92, 2.52, 3.04, 3.56];
  const plasmaArms: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_ARM_COUNT; i++) {
    const pts = sgBuildHelixControlPts((i / SG_SOLAR_ARM_COUNT) * TAU, armRadii, armHeights, Math.PI * 1.5);
    const armGeo = trackGeo(
      buildVortexCatmullTubeGeo(pts, 34, 0.022, 0.044, 0.014, 5, {
        aspect: 2.8,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const armMat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const arm = sgMakeNamedMesh(`solar_plasma_arm_${i}`, armGeo, armMat);
    armGroup.add(arm);
    plasmaArms.push(arm);
  }
  partLists.solarPlasmaArms = plasmaArms;

  // --- Orbit Layer (12 sculpted meshes: 6 gilded sun-petals + 6 glowing ember diamonds) ---
  const petalGeo = trackGeo(
    buildVortexFinGeo(0.42, 0.094, 0.026, 8, {
      symmetric: true,
      archY: 0.045,
      shade: {
        baseHex: 0x6b471e,
        rimHex: 0xd49d3e,
        aoStrength: 0.24,
        metallicSpec: 0.65,
      },
    }),
  );
  const emberGeo = trackGeo(
    buildVortexLoftGeo(
      [
        { y: -0.14, rx: 0.006 },
        { y: -0.04, rx: 0.086 },
        { y: 0.04, rx: 0.078 },
        { y: 0.14, rx: 0.006 },
      ],
      6,
      0xa06010,
      0xf0b030,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const orbitNodes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_ORBIT_COUNT; i++) {
    const isPetal = i % 2 === 0;
    const mat = isPetal ? ctx.shadedMat : (i % 4 === 1 ? ctx.primaryMat : ctx.secondaryMat);
    const mesh = sgMakeNamedMesh(
      isPetal ? `solar_orbit_petal_${i >> 1}` : `solar_orbit_ember_${i >> 1}`,
      isPetal ? petalGeo : emberGeo,
      mat,
    );
    const a = SG_SOLAR_ORBIT_A[i];
    const r = SG_SOLAR_ORBIT_R[i];
    mesh.position.set(Math.cos(a) * r, SG_SOLAR_ORBIT_Y[i], Math.sin(a) * r);
    orbitLayer.add(mesh);
    orbitNodes.push(mesh);
  }
  partLists.solarOrbitNodes = orbitNodes;
}

function animateSolarCoronaMaelstrom(
  slot: CelestialVortexSlot,
  ph: CelestialVortexPhaseState,
  t: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const phaseOff = slot.phaseOffset;

  // Ground clearance invariant: groundLayer.scale.y === 1.0 ALWAYS!
  const gXZ = ph.groundScale * rScale;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.rotation.y = t * (0.42 + ph.spinVelocity * 0.22) + phaseOff * 0.25;

  // Keep primary ground perimeter rings visible whenever ph.visibility > 0 (and at u = 0 for Box3 safety)
  const showGround = ph.visibility > 0 || ph.u <= 0.001;
  const outerRing = slot.parts.outerTurbineRing;
  if (outerRing) outerRing.visible = showGround;
  const innerStator = slot.parts.innerStatorRing;
  if (innerStator) innerStator.visible = showGround;

  // Inner molten channel counter-swirls gently; floor veins accelerate inward
  const floorVeinGroup = slot.parts.floorVeinGroup;
  if (floorVeinGroup) {
    floorVeinGroup.rotation.y = t * (0.95 + ph.spinVelocity * 0.55);
  }

  // Sun-vane blades flex slightly upward/inward during singularity_collapse without dipping toward floor
  const vanes = slot.partLists.solarVanes;
  if (vanes) {
    const vanePitch = 0.34 + 0.08 * ph.collapseBurst + 0.03 * Math.sin(t * 4.8 + phaseOff);
    const vaneRoll = 0.26 + 0.06 * ph.collapseBurst;
    for (let i = 0; i < vanes.length; i++) {
      const v = vanes[i];
      v.rotation.z = vanePitch + 0.02 * Math.sin(t * 6.0 + i * 0.785);
      v.rotation.x = vaneRoll;
    }
  }

  // Core Layer: rises cleanly during coalesce, pulses to 1.22x on singularity_collapse & scales safely with radiusM
  const corePivot = slot.parts.corePivot;
  const coreRScale = clamp(rScale, 0.55, 1.35);
  const coreCScale = clamp(ph.coreScale, 0.22, 1.22);
  const coreWorldScale = coreCScale * coreRScale;
  if (corePivot) {
    const riseY = lerp(1.42, 1.95, easeOutCubic(ph.coalesce));
    const bob = 0.055 * Math.sin(t * 3.4 + phaseOff);
    corePivot.position.set(0, riseY + bob, 0);
    corePivot.scale.setScalar(coreWorldScale);
    corePivot.rotation.y = t * (0.85 + ph.spinVelocity * 0.45);
  }

  const collarMesh = slot.parts.collarMesh;
  if (collarMesh) {
    collarMesh.rotation.y = -t * (1.20 + ph.spinVelocity * 0.65);
  }
  const haloPrimaryPivot = slot.parts.haloPrimaryPivot;
  if (haloPrimaryPivot) {
    haloPrimaryPivot.rotation.set(
      0.384 + 0.045 * Math.sin(t * 2.6 + phaseOff),
      t * (1.75 + ph.spinVelocity * 1.10),
      0.08 * Math.cos(t * 2.1 + phaseOff),
    );
  }
  const haloSecondaryPivot = slot.parts.haloSecondaryPivot;
  if (haloSecondaryPivot) {
    haloSecondaryPivot.rotation.set(
      -0.454 + 0.045 * Math.cos(t * 2.9 + phaseOff),
      -t * (2.15 + ph.spinVelocity * 1.25),
      -0.08 * Math.sin(t * 2.3 + phaseOff),
    );
  }

  // Funnel Layer: unfolds vertically on coalesce, pinches inward on collapse while clearing core rings even at small radiusM
  const funnelUnfoldY = lerp(0.42, 1.0, easeOutCubic(ph.coalesce)) * lerp(1.0, 1.06, ph.collapseBurst);
  // Keep funnel waist (1.12m) strictly outside core outer ring (0.86 * coreWorldScale) at all times
  const minSafeFunnelXZ = (0.86 * coreWorldScale + 0.14 * coreRScale) / 1.12;
  const rawFunnelXZ = lerp(0.86, 1.18, clamp((ph.pullPinch - 0.58) / 0.64, 0, 1));
  const funnelXZ = Math.max(minSafeFunnelXZ, rawFunnelXZ * rScale);
  slot.funnelLayer.scale.set(funnelXZ, funnelUnfoldY, funnelXZ);
  slot.funnelLayer.rotation.y = t * (1.15 + ph.spinVelocity * 0.58) + phaseOff * 0.5;

  const armGroup = slot.parts.armGroup;
  if (armGroup) {
    armGroup.rotation.y = t * (0.55 + ph.spinVelocity * 0.48);
  }

  // Orbit Layer: 12 petals & ember diamonds spiral inward along ph.pullPinch, strictly outside core
  const orbitNodes = slot.partLists.solarOrbitNodes;
  const spinBase = t * (1.40 + ph.spinVelocity * 0.60);
  const minOrbitR = Math.max(1.02 * coreRScale, 0.86 * coreWorldScale + 0.18 * coreRScale);
  const orbitAppear = easeOutCubic(ph.coalesce);
  if (orbitNodes) {
    for (let i = 0; i < orbitNodes.length; i++) {
      const node = orbitNodes[i];
      const baseR = SG_SOLAR_ORBIT_R[i];
      const rPulled = Math.max(minOrbitR, baseR * ph.pullPinch * rScale);
      const ang = SG_SOLAR_ORBIT_A[i] + spinBase * SG_SOLAR_ORBIT_SPD[i];
      const yVal =
        lerp(0.62, SG_SOLAR_ORBIT_Y[i], orbitAppear) +
        0.14 * Math.sin(t * 2.8 + i * 0.92 + phaseOff) -
        0.12 * ph.collapseBurst * (SG_SOLAR_ORBIT_Y[i] - 1.95) * 0.25;
      node.position.set(Math.cos(ang) * rPulled, Math.max(0.36, yVal), Math.sin(ang) * rPulled);
      node.rotation.set(
        t * 1.4 + i * 0.7,
        -ang + Math.PI * 0.5,
        0.38 * Math.sin(t * 2.2 + i),
      );
      const ns = SG_SOLAR_ORBIT_SCL[i] * lerp(0.35, 1.0, orbitAppear) * (1 + 0.14 * ph.collapseBurst);
      node.scale.setScalar(ns);
    }
  }

  // Clamped chromatic HDR surge (strictly <= 1.66 primary, <= 1.64 secondary -> 0.000% whiteout!)
  const pulse = 0.94 + 0.06 * Math.sin(t * 7.2 + phaseOff);
  const pBoost = (0.84 + 0.16 * ph.surge + 0.08 * ph.collapseBurst) * pulse;
  const sBoost = 0.84 + 0.18 * ph.surge + 0.08 * ph.collapseBurst;
  setVortexHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setVortexHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.64,
  );

  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.primaryMat.opacity = clamp((0.88 + 0.08 * ph.collapseBurst) * vis, 0, 0.96);
  slot.secondaryMat.opacity = clamp((0.84 + 0.10 * ph.collapseBurst) * vis, 0, 0.94);
  slot.darkCoreMat.opacity = clamp(0.96 * vis, 0, 0.96);
}

// ----------------------------------------------------------------------------
// Archetype 2: glacial_blizzard_gyre (Blizzard Gyre — Frost Pull)
// ----------------------------------------------------------------------------

function buildGlacialBlizzardGyreSlot(ctx: CelestialVortexBuildCtx): void {
  const { groundLayer, coreLayer, funnelLayer, orbitLayer, parts, partLists, trackGeo } = ctx;

  // --- Ground Layer (17 sculpted meshes, minY >= 0.022m, staggered >= 0.006m) ---
  const hexRimGeo = trackGeo(
    buildVortexRingGeo(2.24, 2.70, 0.16, 6, {
      yBase: 0.022,
      crestLift: 0.07,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x2c405c,
        rimHex: 0x6ea8d8,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const hexGraniteRim = sgMakeNamedMesh('glacial_hex_granite_rim', hexRimGeo, ctx.shadedMat);
  groundLayer.add(hexGraniteRim);
  parts.hexGraniteRim = hexGraniteRim;

  const hexTrackGeo = trackGeo(
    buildVortexRingGeo(1.44, 1.72, 0.08, 6, {
      yBase: 0.028,
      crestLift: 0.025,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x24364e,
        rimHex: 0x5c94c8,
        aoStrength: 0.32,
        metallicSpec: 0.50,
      },
    }),
  );
  const hexInnerTrack = sgMakeNamedMesh('glacial_hex_inner_track', hexTrackGeo, ctx.shadedMat);
  groundLayer.add(hexInnerTrack);
  parts.hexInnerTrack = hexInnerTrack;

  // 18-segment sapphire frost-channel contoured with 6-fold hex scallop so it clears both hex rims at vertices & edge midpoints!
  const sapphireChannelGeo = trackGeo(
    buildVortexRingGeo(1.78, 2.02, 0.026, 18, {
      yBase: 0.036,
      crestLift: 0.006,
      scallopFreq: 6,
      scallopAmp: 0.15,
      innerScallopAmp: 0.12,
      bevelRatio: 0.24,
    }),
  );
  const sapphireChannelRing = sgMakeNamedMesh('glacial_sapphire_channel_ring', sapphireChannelGeo, ctx.primaryMat);
  groundLayer.add(sapphireChannelRing);
  parts.sapphireChannelRing = sapphireChannelRing;

  const cryoSealGeo = trackGeo(
    buildVortexRingGeo(0.72, 1.34, 0.024, 6, {
      yBase: 0.044,
      crestLift: 0.008,
      bevelRatio: 0.24,
    }),
  );
  const innerCryoSeal = sgMakeNamedMesh('glacial_inner_cryo_seal', cryoSealGeo, ctx.secondaryMat);
  groundLayer.add(innerCryoSeal);
  parts.innerCryoSeal = innerCryoSeal;

  const centerPlinthGeo = trackGeo(
    buildVortexRingGeo(0.18, 0.62, 0.048, 6, {
      yBase: 0.050,
      crestLift: 0.020,
      bevelRatio: 0.26,
      shade: {
        baseHex: 0x20324a,
        rimHex: 0x62a4dc,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const centerPlinth = sgMakeNamedMesh('glacial_hex_center_plinth', centerPlinthGeo, ctx.shadedMat);
  groundLayer.add(centerPlinth);
  parts.centerPlinth = centerPlinth;

  // 6 inward-hooked flat-faceted sapphire ice-talons at the 6 hexagon vertices (r = 2.48m -> tip at r = 1.92m, y = 1.72m)
  const talonRings: VortexLoftRing[] = [
    { y: 0.048, rx: 0.21, rz: 0.18, xOffset: 0.00 },
    { y: 0.28, rx: 0.19, rz: 0.16, xOffset: -0.05 },
    { y: 0.62, rx: 0.155, rz: 0.135, xOffset: -0.14 },
    { y: 1.00, rx: 0.122, rz: 0.102, xOffset: -0.26 },
    { y: 1.38, rx: 0.078, rz: 0.064, xOffset: -0.41 },
    { y: 1.72, rx: 0.012, rz: 0.010, xOffset: -0.56 },
  ];
  const talonGeo = trackGeo(
    buildVortexLoftGeo(talonRings, 5, 0x2e5b88, 0x72c6f0, {
      flatFacet: true,
      aoStrength: 0.28,
      metallicSpec: 0.60,
    }),
  );

  // Outer crystal buttress accent shards mounted on the rear spine of each talon
  const buttressGeo = trackGeo(
    buildVortexLoftGeo(
      [
        { y: 0.20, rx: 0.068, rz: 0.052, xOffset: 0.14 },
        { y: 0.44, rx: 0.052, rz: 0.040, xOffset: 0.18 },
        { y: 0.72, rx: 0.008, rz: 0.008, xOffset: 0.22 },
      ],
      4,
      0x3478b8,
      0x88dcff,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const talonPivots: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_TALON_COUNT; i++) {
    const a = (i / SG_GLACIAL_TALON_COUNT) * TAU;
    const pivot = sgMakeNamedGroup(`glacial_ice_talon_pivot_${i}`);
    pivot.position.set(Math.cos(a) * 2.48, 0, Math.sin(a) * 2.48);
    // rotation.y = -a aligns local -X directly radially inward toward the vortex center
    pivot.rotation.y = -a;

    const talon = sgMakeNamedMesh(`glacial_ice_talon_${i}`, talonGeo, ctx.shadedMat);
    pivot.add(talon);

    const buttress = sgMakeNamedMesh(`glacial_talon_buttress_${i}`, buttressGeo, ctx.secondaryMat);
    pivot.add(buttress);

    groundLayer.add(pivot);
    talonPivots.push(pivot);
  }
  partLists.glacialTalons = talonPivots;

  // --- Core Layer (8 sculpted meshes: multifaceted cryo-prism + indigo heart + 2 crowns + twin staggered cryo-rings) ---
  const prismPivot = sgMakeNamedGroup('glacial_core_prism_pivot');
  prismPivot.position.set(0, 1.95, 0);
  coreLayer.add(prismPivot);
  parts.prismPivot = prismPivot;

  // Multifaceted royal-sapphire cryo-core prism with crisp waist groove revealing the deep-indigo heart
  const prismRings: VortexLoftRing[] = [
    { y: -0.58, rx: 0.012 },
    { y: -0.34, rx: 0.28 },
    { y: -0.12, rx: 0.34 },
    { y: 0.0, rx: 0.21 },
    { y: 0.12, rx: 0.34 },
    { y: 0.34, rx: 0.28 },
    { y: 0.58, rx: 0.012 },
  ];
  const prismGeo = trackGeo(
    buildVortexLoftGeo(prismRings, 6, 0x285a8c, 0x78d2f8, {
      flatFacet: true,
      aoStrength: 0.24,
      metallicSpec: 0.66,
    }),
  );
  const cryoPrism = sgMakeNamedMesh('glacial_core_cryo_prism', prismGeo, ctx.shadedMat);
  prismPivot.add(cryoPrism);

  // Deep-indigo faceted inner heart nestled visibly in the prism's equatorial recess (r = 0.245)
  const heartGeo = trackGeo(
    buildVortexLoftGeo(
      [
        { y: -0.14, rx: 0.12 },
        { y: 0.0, rx: 0.245 },
        { y: 0.14, rx: 0.12 },
      ],
      6,
      0x142254,
      0x4068b8,
      { flatFacet: true, bakeColor: false },
    ),
  );
  const indigoHeart = sgMakeNamedMesh('glacial_core_indigo_heart', heartGeo, ctx.darkCoreMat);
  indigoHeart.rotation.y = Math.PI / 6;
  prismPivot.add(indigoHeart);

  // Twin slim vertical diamond crown points above & below prism tips
  const crownGeo = trackGeo(
    buildVortexLoftGeo(
      [
        { y: -0.12, rx: 0.006 },
        { y: 0.0, rx: 0.072 },
        { y: 0.15, rx: 0.006 },
      ],
      4,
      0x3478c8,
      0x88e0ff,
      { flatFacet: true, bakeColor: false },
    ),
  );
  const crownTop = sgMakeNamedMesh('glacial_core_crown_top', crownGeo, ctx.primaryMat);
  crownTop.position.set(0, 0.72, 0);
  prismPivot.add(crownTop);

  const crownBot = sgMakeNamedMesh('glacial_core_crown_bot', crownGeo, ctx.primaryMat);
  crownBot.position.set(0, -0.72, 0);
  crownBot.rotation.x = Math.PI;
  prismPivot.add(crownBot);

  // Lower cryo-crystal ring (y = 1.92m, r = 1.30..1.54, tilt 11 deg -> vertical span 1.60..2.24m)
  // Strictly clears talons (inner tip 1.92m), core prism (0.34m), AND upper ring (minY 2.66m)!
  const lowerRingPivot = sgMakeNamedGroup('glacial_lower_cryo_ring_pivot');
  lowerRingPivot.position.set(0, 1.92, 0);
  lowerRingPivot.rotation.set(0.192, 0, 0.04);
  coreLayer.add(lowerRingPivot);
  parts.lowerRingPivot = lowerRingPivot;

  const lowerRingGeo = trackGeo(
    buildVortexRingGeo(1.38, 1.54, 0.095, 12, {
      yBase: -0.0475,
      crestLift: 0.022,
      scallopFreq: 6,
      scallopAmp: 0.018,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x2c4e74,
        rimHex: 0x76ccf6,
        aoStrength: 0.24,
        metallicSpec: 0.62,
      },
    }),
  );
  const lowerCryoRing = sgMakeNamedMesh('glacial_lower_cryo_ring', lowerRingGeo, ctx.shadedMat);
  lowerRingPivot.add(lowerCryoRing);

  const lowerInnerRimGeo = trackGeo(
    buildVortexRingGeo(1.30, 1.36, 0.036, 12, {
      yBase: -0.018,
      crestLift: 0.008,
      bevelRatio: 0.24,
    }),
  );
  const lowerInnerRim = sgMakeNamedMesh('glacial_lower_cryo_inner_rim', lowerInnerRimGeo, ctx.primaryMat);
  lowerRingPivot.add(lowerInnerRim);

  // Upper cryo-crystal ring (y = 2.95m, r = 0.96..1.20, tilt -12 deg -> vertical span 2.66..3.24m)
  // Guaranteed >= 0.42m vertical air gap above lower ring at ANY rotation!
  const upperRingPivot = sgMakeNamedGroup('glacial_upper_cryo_ring_pivot');
  upperRingPivot.position.set(0, 2.95, 0);
  upperRingPivot.rotation.set(-0.209, 0, -0.05);
  coreLayer.add(upperRingPivot);
  parts.upperRingPivot = upperRingPivot;

  const upperRingGeo = trackGeo(
    buildVortexRingGeo(1.04, 1.20, 0.085, 12, {
      yBase: -0.0425,
      crestLift: 0.020,
      scallopFreq: 6,
      scallopAmp: 0.016,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x28486c,
        rimHex: 0x6ec2f0,
        aoStrength: 0.24,
        metallicSpec: 0.62,
      },
    }),
  );
  const upperCryoRing = sgMakeNamedMesh('glacial_upper_cryo_ring', upperRingGeo, ctx.shadedMat);
  upperRingPivot.add(upperCryoRing);

  const upperInnerRimGeo = trackGeo(
    buildVortexRingGeo(0.96, 1.02, 0.032, 12, {
      yBase: -0.016,
      crestLift: 0.007,
      bevelRatio: 0.24,
    }),
  );
  const upperInnerRim = sgMakeNamedMesh('glacial_upper_cryo_inner_rim', upperInnerRimGeo, ctx.secondaryMat);
  upperRingPivot.add(upperInnerRim);

  // --- Funnel Layer (5 sculpted meshes: grazing cryo-mist shroud + 4 snow-squall ribbons) ---
  // Profile slips cleanly inside lower ring (r = 0.90 < 1.30 at y = 1.95), flares through the
  // vertical gap between rings, and wraps cleanly outside upper ring (r = 1.62 > 1.20 at y = 2.95)!
  const shroudRings: VortexLoftRing[] = [
    { y: 0.16, rx: 1.86 },
    { y: 0.72, rx: 1.44 },
    { y: 1.35, rx: 1.06 },
    { y: 1.95, rx: 0.90 },
    { y: 2.32, rx: 1.08 },
    { y: 2.64, rx: 1.38 },
    { y: 2.95, rx: 1.62 },
    { y: 3.45, rx: 1.92 },
    { y: 3.95, rx: 2.15 },
  ];
  const shroudGeo = trackGeo(
    buildVortexLoftGeo(shroudRings, 24, 0x102848, 0x4caee8, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const mistShroud = sgMakeNamedMesh('glacial_cryo_mist_shroud', shroudGeo, ctx.auraMat);
  funnelLayer.add(mistShroud);
  parts.mistShroud = mistShroud;

  const squallGroup = sgMakeNamedGroup('glacial_snow_squall_group');
  funnelLayer.add(squallGroup);
  parts.squallGroup = squallGroup;

  const squallRadii = [2.12, 1.96, 1.86, 1.88, 1.76, 1.62, 1.86];
  const squallHeights = [0.36, 0.84, 1.36, 1.94, 2.52, 3.04, 3.55];
  const squallRibbons: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_ARM_COUNT; i++) {
    const pts = sgBuildHelixControlPts((i / SG_GLACIAL_ARM_COUNT) * TAU, squallRadii, squallHeights, Math.PI * 1.45);
    const ribbonGeo = trackGeo(
      buildVortexCatmullTubeGeo(pts, 32, 0.020, 0.038, 0.012, 5, {
        aspect: 2.6,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const ribbon = sgMakeNamedMesh(`glacial_snow_squall_ribbon_${i}`, ribbonGeo, mat);
    squallGroup.add(ribbon);
    squallRibbons.push(ribbon);
  }
  partLists.glacialSquallRibbons = squallRibbons;

  // --- Orbit Layer (12 sculpted octahedral diamond ice-shards) ---
  const shadedShardGeo = trackGeo(
    buildVortexLoftGeo(
      [
        { y: -0.22, rx: 0.008 },
        { y: -0.05, rx: 0.094 },
        { y: 0.05, rx: 0.086 },
        { y: 0.22, rx: 0.008 },
      ],
      4,
      0x2c5e92,
      0x80d8ff,
      { flatFacet: true, aoStrength: 0.22, metallicSpec: 0.68 },
    ),
  );
  const glowShardGeo = trackGeo(
    buildVortexLoftGeo(
      [
        { y: -0.17, rx: 0.006 },
        { y: 0.0, rx: 0.078 },
        { y: 0.17, rx: 0.006 },
      ],
      4,
      0x40a8e8,
      0xa0f0ff,
      { flatFacet: true, bakeColor: false },
    ),
  );

  const orbitShards: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_ORBIT_COUNT; i++) {
    const isShaded = i % 2 === 0;
    const mesh = sgMakeNamedMesh(
      `glacial_orbit_shard_${i}`,
      isShaded ? shadedShardGeo : glowShardGeo,
      isShaded ? ctx.shadedMat : ctx.secondaryMat,
    );
    const a = SG_GLACIAL_ORBIT_A[i];
    const r = SG_GLACIAL_ORBIT_R[i];
    mesh.position.set(Math.cos(a) * r, SG_GLACIAL_ORBIT_Y[i], Math.sin(a) * r);
    orbitLayer.add(mesh);
    orbitShards.push(mesh);
  }
  partLists.glacialOrbitShards = orbitShards;
}

function animateGlacialBlizzardGyre(
  slot: CelestialVortexSlot,
  ph: CelestialVortexPhaseState,
  t: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const phaseOff = slot.phaseOffset;

  // Ground clearance invariant: groundLayer.scale.y === 1.0 ALWAYS!
  const gXZ = ph.groundScale * rScale;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.rotation.y = t * (0.28 + ph.spinVelocity * 0.16) + phaseOff * 0.2;

  const showGround = ph.visibility > 0 || ph.u <= 0.001;
  const hexRim = slot.parts.hexGraniteRim;
  if (hexRim) hexRim.visible = showGround;
  const hexTrack = slot.parts.hexInnerTrack;
  if (hexTrack) hexTrack.visible = showGround;

  const innerCryoSeal = slot.parts.innerCryoSeal;
  if (innerCryoSeal) {
    innerCryoSeal.rotation.y = -t * (0.72 + ph.spinVelocity * 0.45);
  }

  // 6 ice-talons flex gently inward during collapse while keeping base minY >= 0.038m (> 0.015m)
  // and keeping inner tip r >= 1.83m (strictly outside lower cryo ring <= 1.60m!)
  const talons = slot.partLists.glacialTalons;
  if (talons) {
    const flexAngle = 0.042 * ph.collapseBurst + 0.012 * Math.sin(t * 3.8 + phaseOff);
    for (let i = 0; i < talons.length; i++) {
      talons[i].rotation.z = flexAngle;
    }
  }

  // Central Cryo-Core Prism: rises on coalesce, pulses cleanly up to 1.22x on singularity_collapse
  const prismPivot = slot.parts.prismPivot;
  const coreCScale = clamp(ph.coreScale, 0.22, 1.22);
  const coalesceEase = easeOutCubic(ph.coalesce);
  if (prismPivot) {
    const riseY = lerp(1.38, 1.95, coalesceEase);
    const bob = 0.05 * Math.sin(t * 3.1 + phaseOff);
    prismPivot.position.set(0, riseY + bob, 0);
    prismPivot.scale.setScalar(coreCScale);
    prismPivot.rotation.y = t * (0.95 + ph.spinVelocity * 0.52);
  }

  // Funnel Layer vertical unfold factor (shared with rings during coalesce so shroud & rings rise in harmony!)
  const funnelY = lerp(0.45, 1.0, coalesceEase) * lerp(1.0, 1.05, ph.collapseBurst);

  // Twin counter-rotating cryo-crystal rings at strictly staggered altitudes & radii
  // Scale tracks ph.groundScale * 0.96 so rings NEVER touch talons during coalesce OR collapse!
  const ringXZ = clamp(ph.groundScale * (0.94 + 0.05 * ph.collapseBurst), 0.24, 1.03) * rScale;
  const lowerRingPivot = slot.parts.lowerRingPivot;
  if (lowerRingPivot) {
    lowerRingPivot.position.set(0, 1.92 * funnelY + 0.025 * Math.sin(t * 2.5 + phaseOff), 0);
    lowerRingPivot.scale.set(ringXZ, 1.0, ringXZ);
    lowerRingPivot.rotation.set(
      0.192 + 0.022 * Math.sin(t * 2.2 + phaseOff),
      t * (1.35 + ph.spinVelocity * 0.78),
      0,
    );
  }

  const upperRingPivot = slot.parts.upperRingPivot;
  if (upperRingPivot) {
    upperRingPivot.position.set(0, 2.95 * funnelY - 0.025 * Math.sin(t * 2.5 + phaseOff), 0);
    upperRingPivot.scale.set(ringXZ, 1.0, ringXZ);
    upperRingPivot.rotation.set(
      -0.209 - 0.022 * Math.cos(t * 2.4 + phaseOff),
      -t * (1.65 + ph.spinVelocity * 0.94),
      0,
    );
  }

  // Funnel Layer: cryo-mist shroud & 4 swirling snow-squall ribbons
  // Keep funnelXZ >= ringXZ * 1.00 during collapse so squall ribbons ALWAYS clear lower cryo ring by >= 0.12m!
  const rawFunnelXZ = clamp(ph.groundScale * lerp(0.92, 1.04, clamp((ph.pullPinch - 0.58) / 0.64, 0, 1)), 0.26, 1.04) * rScale;
  const funnelXZ = Math.max(ringXZ, rawFunnelXZ);
  slot.funnelLayer.scale.set(funnelXZ, funnelY, funnelXZ);
  slot.funnelLayer.rotation.y = t * (1.05 + ph.spinVelocity * 0.54) + phaseOff * 0.4;

  const squallGroup = slot.parts.squallGroup;
  if (squallGroup) {
    squallGroup.rotation.y = t * (0.62 + ph.spinVelocity * 0.50);
  }

  // Orbit Layer: 12 octahedral diamond ice-shards spiraling inward with altitude-aware ring clearance
  // (ZERO ring-vs-shard overlaps across ALL phases!)
  const orbitShards = slot.partLists.glacialOrbitShards;
  const spinBase = t * (1.42 + ph.spinVelocity * 0.64);
  const minShardR = Math.max(0.68, 0.34 * coreCScale + 0.24) * rScale;
  const lowRingY = 1.92 * funnelY;
  const upRingY = 2.95 * funnelY;
  const lowRingHalfY = 0.39 * ringXZ + 0.08;
  const upRingHalfY = 0.33 * ringXZ + 0.08;
  if (orbitShards) {
    for (let i = 0; i < orbitShards.length; i++) {
      const shard = orbitShards[i];
      const baseR = SG_GLACIAL_ORBIT_R[i];
      const ang = SG_GLACIAL_ORBIT_A[i] + spinBase * SG_GLACIAL_ORBIT_SPD[i];
      const yVal = Math.max(
        0.38,
        lerp(0.64, SG_GLACIAL_ORBIT_Y[i], coalesceEase) +
          0.13 * Math.sin(t * 2.6 + i * 0.85 + phaseOff) -
          0.10 * ph.collapseBurst * (SG_GLACIAL_ORBIT_Y[i] - 1.95) * 0.22,
      );
      const ss = SG_GLACIAL_ORBIT_SCL[i] * lerp(0.35, 1.0, coalesceEase) * (1 + 0.14 * ph.collapseBurst);
      const shardRad = 0.225 * ss;
      let rPulled = Math.max(minShardR, baseR * ph.pullPinch * rScale);
      if (Math.abs(yVal - lowRingY) <= lowRingHalfY + shardRad + 0.06) {
        rPulled = Math.max(rPulled, 1.56 * ringXZ + shardRad + 0.14);
      }
      if (Math.abs(yVal - upRingY) <= upRingHalfY + shardRad + 0.06) {
        rPulled = Math.max(rPulled, 1.22 * ringXZ + shardRad + 0.14);
      }
      shard.position.set(Math.cos(ang) * rPulled, yVal, Math.sin(ang) * rPulled);
      shard.rotation.set(
        t * 1.8 + i * 0.6,
        ang * 1.2,
        0.42 * Math.cos(t * 2.4 + i),
      );
      shard.scale.setScalar(ss);
    }
  }

  // Clamped sapphire/frost-cyan HDR surge (strictly <= 1.66 primary, <= 1.64 secondary -> 0.000% whiteout!)
  const shimmer = 0.94 + 0.06 * Math.sin(t * 6.8 + phaseOff);
  const pBoost = (0.84 + 0.16 * ph.surge + 0.08 * ph.collapseBurst) * shimmer;
  const sBoost = 0.84 + 0.18 * ph.surge + 0.08 * ph.collapseBurst;
  setVortexHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.66,
  );
  setVortexHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.64,
  );

  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.primaryMat.opacity = clamp((0.88 + 0.08 * ph.collapseBurst) * vis, 0, 0.96);
  slot.secondaryMat.opacity = clamp((0.84 + 0.10 * ph.collapseBurst) * vis, 0, 0.94);
  slot.darkCoreMat.opacity = clamp(0.96 * vis, 0, 0.96);
}
// <<<SOLAR_GLACIAL_VORTEX_SPLICE_END>>>

// <<<TEMPEST_NIGHTLORD_VORTEX_SPLICE_START>>>
// ============================================================================
// Archetypes 3 & 4: Tempest Cyclone Eye & Nightlord Event Horizon (Subagent 2)
// ============================================================================

const TN_DEG = Math.PI / 180;
const TN_TEMPEST_VANE_COUNT = 8;
const TN_TEMPEST_LIGHTNING_COUNT = 6;
const TN_TEMPEST_SPLINTER_COUNT = 8;
const TN_NIGHTLORD_MONOLITH_COUNT = 6;
const TN_NIGHTLORD_SHARD_COUNT = 12;

// [baseAngle, baseR, baseY, orbitSpeed, bobAmp, bobPhase, bankRad]
// Radii cleanly staggered OUTSIDE the 3 aero-foil rings AND outside the outer updraft ribbons!
const TN_TEMPEST_SPLINTER_SPECS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [0.18, 2.90, 0.72, 2.45, 0.08, 0.00, 0.24],
  [0.96, 2.86, 1.18, 2.65, 0.09, 0.85, -0.22],
  [1.74, 2.74, 1.78, 2.90, 0.10, 1.70, 0.28],
  [2.52, 2.52, 2.28, 3.15, 0.09, 2.55, -0.26],
  [3.30, 2.42, 2.72, 3.35, 0.10, 3.40, 0.25],
  [4.08, 2.24, 3.08, 3.55, 0.09, 4.25, -0.24],
  [4.86, 2.10, 3.38, 3.75, 0.08, 5.10, 0.22],
  [5.64, 2.08, 3.55, 3.40, 0.08, 5.95, -0.20],
];

// [baseAngle, baseR, baseY, orbitSpeed, tumbleSpeed, bobPhase, hasGilt (0|1)]
// Sweeping inverted accretion debris halo: lower shards orbit cleanly outside the curving monolith tips,
// mid shards clear the tidal ribbon envelope (r >= 2.34m), and crown shards curl inward above y=3.18m!
const TN_NIGHTLORD_SHARD_SPECS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [0.12, 2.96, 1.66, 1.24, 1.90, 0.00, 1],
  [0.64, 2.82, 1.96, 1.28, -1.65, 0.55, 0],
  [1.16, 2.56, 2.28, 1.32, 1.75, 1.10, 0],
  [1.68, 2.42, 2.44, 1.36, -2.10, 1.65, 1],
  [2.20, 2.62, 2.58, 1.22, 1.60, 2.20, 0],
  [2.72, 2.46, 2.72, 1.30, -1.85, 2.75, 0],
  [3.24, 2.68, 2.86, 1.18, 2.05, 3.30, 1],
  [3.76, 2.52, 3.00, 1.16, -1.70, 3.85, 0],
  [4.28, 2.38, 3.18, 1.12, 1.80, 4.40, 0],
  [4.80, 2.18, 3.32, 1.18, -2.00, 4.95, 1],
  [5.32, 2.32, 3.46, 1.08, 1.55, 5.50, 0],
  [5.84, 1.96, 3.60, 1.24, -1.95, 6.05, 0],
];

function tnBuildSphereRings(
  radius: number,
  latSteps: number,
  yScale = 1.0,
  polarTrim = 0.0,
): VortexLoftRing[] {
  const rings: VortexLoftRing[] = [];
  const steps = Math.max(4, latSteps);
  const startTheta = polarTrim;
  const endTheta = Math.PI - polarTrim;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const theta = lerp(startTheta, endTheta, f);
    const y = -Math.cos(theta) * radius * yScale;
    const r = Math.max(polarTrim > 0 ? 0.14 : 0.008, Math.sin(theta) * radius);
    rings.push({ y, rx: r, rz: r });
  }
  return rings;
}

function tnBuildTempestUpdraftRibbonPts(armIndex: number): [number, number, number][] {
  const baseA = armIndex * (Math.PI * 0.5);
  // 7 smooth helical control points routed cleanly OUTSIDE all 3 tilted bronze aero-foil rings
  // (low <= 2.22 @ y=0.80..1.70, mid <= 1.80 @ y=2.05..2.85, high <= 1.42 @ y=3.35..3.95) with >= 0.16m clearance!
  const radii: readonly number[] = [2.66, 2.60, 2.56, 2.22, 2.14, 1.80, 1.76];
  const heights: readonly number[] = [0.32, 0.92, 1.62, 2.16, 2.78, 3.36, 3.98];
  const pts: [number, number, number][] = [];
  for (let i = 0; i < radii.length; i++) {
    const f = i / (radii.length - 1);
    const a = baseA + f * Math.PI * 1.42;
    const r = radii[i];
    pts.push([Math.cos(a) * r, heights[i], Math.sin(a) * r]);
  }
  return pts;
}

function tnBuildTempestBraidedLightningPts(arcIndex: number): [number, number, number][] {
  const baseA = arcIndex * (TAU / TN_TEMPEST_LIGHTNING_COUNT);
  const phase = arcIndex * 1.15;
  const braidDir = arcIndex % 2 === 0 ? 1 : -1;
  // 7 smooth organic sinusoidal-helical control points (ZERO alternating sharp zigzags!)
  // Stays strictly inside r=0.94..1.02m so foil2_vs_lightning maintains >= 0.08m clearance even at u=0.68
  // while keeping generous clearance outside the core eye cerulean ring (<= 0.80m)!
  const pts: [number, number, number][] = [];
  const count = 7;
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const y = lerp(0.45, 3.75, f);
    const waistProfile = lerp(1.02, 0.95, f);
    const smoothBraidR = 0.036 * Math.sin(f * Math.PI * 2.0 + phase);
    const r = clamp(waistProfile + smoothBraidR, 0.94, 1.02);
    const smoothBraidA = braidDir * 0.14 * Math.sin(f * Math.PI * 1.5 + phase * 0.5);
    const a = baseA + f * Math.PI * 1.18 + smoothBraidA;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

function tnBuildNightlordTidalRibbonPts(armIndex: number): [number, number, number][] {
  const baseA = armIndex * (Math.PI * 0.5) + 0.24;
  // 7 smooth inward-sweeping control points staying cleanly outside the 1.60m lensing shroud
  // AND inside the basalt monolith cage with >= 0.20m radial clearance!
  const radii: readonly number[] = [2.22, 2.04, 1.90, 1.80, 1.77, 1.74, 1.72];
  const heights: readonly number[] = [0.42, 0.80, 1.22, 1.65, 2.06, 2.46, 2.85];
  const pts: [number, number, number][] = [];
  for (let i = 0; i < radii.length; i++) {
    const f = i / (radii.length - 1);
    const a = baseA + f * Math.PI * 1.18;
    const r = radii[i];
    pts.push([Math.cos(a) * r, heights[i], Math.sin(a) * r]);
  }
  return pts;
}

function tnApplySlotOpacityAndHdr(
  slot: CelestialVortexSlot,
  ph: CelestialVortexPhaseState,
  primaryMaxCap: number,
  secondaryMaxCap: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.18 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.18 * ph.surge), 0, 0.94);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);

  const pBoost = 0.84 + 0.14 * ph.surge + 0.08 * ph.collapseBurst;
  const sBoost = 0.82 + 0.14 * ph.surge + 0.08 * ph.collapseBurst;
  setVortexHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    primaryMaxCap,
  );
  setVortexHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    secondaryMaxCap,
  );
}

// ============================================================================
// Archetype 3: `tempest_cyclone_eye` (Cyclone Eye — Storm Pull)
// ============================================================================

function buildTempestCycloneEyeSlot(ctx: CelestialVortexBuildCtx): void {
  // --- 1. Ground Layer (staggered yBase >= 0.022m, >= 0.006m vertical steps, ZERO z-fighting) ---
  const statorOuterGeo = ctx.trackGeo(
    buildVortexRingGeo(2.38, 2.78, 0.14, 24, {
      yBase: 0.022,
      crestLift: 0.06,
      scallopFreq: 8,
      scallopAmp: 0.048,
      innerScallopAmp: 0.018,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x3c3428,
        rimHex: 0xa6894c,
        aoStrength: 0.30,
        metallicSpec: 0.52,
      },
    }),
  );
  const statorOuterMesh = new THREE.Mesh(statorOuterGeo, ctx.shadedMat);
  statorOuterMesh.name = 'tempest_stator_outer_ring';
  ctx.groundLayer.add(statorOuterMesh);
  ctx.parts.statorOuterRing = statorOuterMesh;

  const statorInnerGeo = ctx.trackGeo(
    buildVortexRingGeo(1.50, 1.76, 0.08, 24, {
      yBase: 0.028,
      crestLift: 0.028,
      scallopFreq: 8,
      scallopAmp: 0.020,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x2c2824,
        rimHex: 0x8e7442,
        aoStrength: 0.32,
        metallicSpec: 0.48,
      },
    }),
  );
  const statorInnerMesh = new THREE.Mesh(statorInnerGeo, ctx.shadedMat);
  statorInnerMesh.name = 'tempest_stator_inner_hub';
  ctx.groundLayer.add(statorInnerMesh);
  ctx.parts.statorInnerHub = statorInnerMesh;

  const galeArcGroup = new THREE.Group();
  galeArcGroup.name = 'tempest_gale_arc_group';
  ctx.groundLayer.add(galeArcGroup);
  ctx.parts.galeArcGroup = galeArcGroup;

  const galeArcGeo = ctx.trackGeo(
    buildVortexRingGeo(1.84, 2.30, 0.028, 14, {
      yBase: 0.036,
      crestLift: 0.012,
      startAngle: 0,
      arcAngle: Math.PI * 0.38,
      bevelRatio: 0.20,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const arcMesh = new THREE.Mesh(galeArcGeo, ctx.primaryMat);
    arcMesh.name = `tempest_gale_arc_${i}`;
    arcMesh.rotation.y = i * (Math.PI * 0.5);
    galeArcGroup.add(arcMesh);
  }

  const goldPulseGeo = ctx.trackGeo(
    buildVortexRingGeo(0.88, 1.38, 0.022, 24, {
      yBase: 0.044,
      crestLift: 0.010,
      bevelRatio: 0.22,
    }),
  );
  const goldPulseMesh = new THREE.Mesh(goldPulseGeo, ctx.secondaryMat);
  goldPulseMesh.name = 'tempest_storm_gold_pulse_ring';
  ctx.groundLayer.add(goldPulseMesh);
  ctx.parts.goldPulseRing = goldPulseMesh;

  const compassPlateGeo = ctx.trackGeo(
    buildVortexRingGeo(0.36, 0.74, 0.046, 16, {
      yBase: 0.050,
      crestLift: 0.018,
      scallopFreq: 4,
      scallopAmp: 0.028,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x302921,
        rimHex: 0x9c8048,
        aoStrength: 0.28,
        metallicSpec: 0.50,
      },
    }),
  );
  const compassPlateMesh = new THREE.Mesh(compassPlateGeo, ctx.shadedMat);
  compassPlateMesh.name = 'tempest_compass_center_plate';
  ctx.groundLayer.add(compassPlateMesh);
  ctx.parts.compassCenterPlate = compassPlateMesh;

  const vaneRingGroup = new THREE.Group();
  vaneRingGroup.name = 'tempest_vane_ring_group';
  ctx.groundLayer.add(vaneRingGroup);
  ctx.parts.vaneRingGroup = vaneRingGroup;

  const windCupVaneGeo = ctx.trackGeo(
    buildVortexFinGeo(0.56, 0.068, 0.040, 8, {
      archY: 0.042,
      sweepZ: 0.135,
      taperStart: 0.36,
      shade: {
        baseHex: 0x483b28,
        rimHex: 0xb69452,
        aoStrength: 0.26,
        metallicSpec: 0.56,
      },
    }),
  );
  const vanes: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_VANE_COUNT; i++) {
    const a = i * (TAU / TN_TEMPEST_VANE_COUNT);
    const vaneMesh = new THREE.Mesh(windCupVaneGeo, ctx.shadedMat);
    vaneMesh.name = `tempest_wind_cup_vane_${i}`;
    // Mounted at r=2.54m, y=0.185m (minY >= 0.11m -> >= 0.085m even at scale=0.45), sweeping tangentially inward
    vaneMesh.position.set(Math.cos(a) * 2.54, 0.185, Math.sin(a) * 2.54);
    vaneMesh.rotation.order = 'YXZ';
    vaneMesh.rotation.set(0.06, -a + Math.PI * 0.5 + 0.26, 0.10);
    vaneRingGroup.add(vaneMesh);
    vanes.push(vaneMesh);
  }
  ctx.partLists.windVanes = vanes;

  // --- 2. Core Layer (eye-of-the-storm cobalt orb centered at y = 2.35m) ---
  ctx.coreLayer.position.set(0, 2.35, 0);

  const eyeOrbGeo = ctx.trackGeo(
    buildVortexLoftGeo(tnBuildSphereRings(0.38, 8, 1.0), 16, 0x102042, 0x3088d8, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
    }),
  );
  const eyeOrbMesh = new THREE.Mesh(eyeOrbGeo, ctx.darkCoreMat);
  eyeOrbMesh.name = 'tempest_eye_orb_core';
  ctx.coreLayer.add(eyeOrbMesh);
  ctx.parts.eyeOrbCore = eyeOrbMesh;

  const gimbalCollarGeo = ctx.trackGeo(
    buildVortexRingGeo(0.46, 0.58, 0.084, 24, {
      yBase: -0.042,
      crestLift: 0.018,
      scallopFreq: 6,
      scallopAmp: 0.016,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x3f3526,
        rimHex: 0xb29250,
        aoStrength: 0.25,
        metallicSpec: 0.58,
      },
    }),
  );
  const gimbalCollarMesh = new THREE.Mesh(gimbalCollarGeo, ctx.shadedMat);
  gimbalCollarMesh.name = 'tempest_eye_gimbal_collar';
  ctx.coreLayer.add(gimbalCollarMesh);
  ctx.parts.gimbalCollar = gimbalCollarMesh;

  const eyeRingPivot = new THREE.Group();
  eyeRingPivot.name = 'tempest_eye_ring_pivot';
  eyeRingPivot.rotation.set(18 * TN_DEG, 0, 0);
  ctx.coreLayer.add(eyeRingPivot);
  ctx.parts.eyeRingPivot = eyeRingPivot;

  const eyeRingGeo = ctx.trackGeo(
    buildVortexRingGeo(0.64, 0.74, 0.034, 28, {
      xyPlane: true,
      bevelRatio: 0.22,
    }),
  );
  const eyeRingMesh = new THREE.Mesh(eyeRingGeo, ctx.primaryMat);
  eyeRingMesh.name = 'tempest_eye_cerulean_ring';
  eyeRingPivot.add(eyeRingMesh);
  ctx.parts.eyeCeruleanRing = eyeRingMesh;

  // --- 3. Funnel Layer (3 non-intersecting tilted aero-foil rings + updraft shroud + 4 updraft ribbons) ---
  const aeroFoilSpecs: readonly {
    readonly key: string;
    readonly y: number;
    readonly foilIn: number;
    readonly foilOut: number;
    readonly foilH: number;
    readonly rimIn: number;
    readonly rimOut: number;
    readonly rimH: number;
    readonly tiltRad: number;
    readonly segs: number;
    readonly useSecondary: boolean;
  }[] = [
    {
      key: 'low',
      y: 1.25,
      foilIn: 2.02,
      foilOut: 2.22,
      foilH: 0.084,
      rimIn: 1.94,
      rimOut: 2.00,
      rimH: 0.032,
      tiltRad: 9 * TN_DEG,
      segs: 32,
      useSecondary: false,
    },
    {
      key: 'mid',
      y: 2.45,
      foilIn: 1.62,
      foilOut: 1.80,
      foilH: 0.078,
      rimIn: 1.54,
      rimOut: 1.60,
      rimH: 0.030,
      tiltRad: -10 * TN_DEG,
      segs: 30,
      useSecondary: true,
    },
    {
      key: 'high',
      y: 3.65,
      foilIn: 1.24,
      foilOut: 1.42,
      foilH: 0.072,
      rimIn: 1.16,
      rimOut: 1.22,
      rimH: 0.028,
      tiltRad: 9 * TN_DEG,
      segs: 28,
      useSecondary: false,
    },
  ];

  const aeroTiltGroups: THREE.Object3D[] = [];
  const aeroSpinGroups: THREE.Object3D[] = [];
  for (let i = 0; i < aeroFoilSpecs.length; i++) {
    const rs = aeroFoilSpecs[i];
    const tiltGroup = new THREE.Group();
    tiltGroup.name = `tempest_aero_tilt_${rs.key}`;
    tiltGroup.position.set(0, rs.y, 0);
    tiltGroup.rotation.set(rs.tiltRad, 0, rs.tiltRad * 0.35);
    ctx.funnelLayer.add(tiltGroup);
    aeroTiltGroups.push(tiltGroup);

    const spinGroup = new THREE.Group();
    spinGroup.name = `tempest_aero_spin_${rs.key}`;
    tiltGroup.add(spinGroup);
    aeroSpinGroups.push(spinGroup);

    const foilGeo = ctx.trackGeo(
      buildVortexRingGeo(rs.foilIn, rs.foilOut, rs.foilH, rs.segs, {
        yBase: -rs.foilH * 0.5,
        crestLift: 0.022,
        bevelRatio: 0.24,
        shade: {
          baseHex: 0x3b352c,
          rimHex: 0x9e8452,
          aoStrength: 0.24,
          metallicSpec: 0.56,
        },
      }),
    );
    const foilMesh = new THREE.Mesh(foilGeo, ctx.shadedMat);
    foilMesh.name = `tempest_aero_foil_${rs.key}`;
    spinGroup.add(foilMesh);

    const rimGeo = ctx.trackGeo(
      buildVortexRingGeo(rs.rimIn, rs.rimOut, rs.rimH, rs.segs, {
        yBase: -rs.rimH * 0.5,
        crestLift: 0.010,
        bevelRatio: 0.20,
      }),
    );
    const rimMesh = new THREE.Mesh(rimGeo, rs.useSecondary ? ctx.secondaryMat : ctx.primaryMat);
    rimMesh.name = `tempest_aero_rim_${rs.key}`;
    spinGroup.add(rimMesh);
  }
  ctx.partLists.aeroTiltGroups = aeroTiltGroups;
  ctx.partLists.aeroSpinGroups = aeroSpinGroups;

  // Translucent grazing-Fresnel cerulean updraft shroud (waist threads cleanly inside all 3 rings, flaring above Ring 3)
  const updraftShroudRings: readonly VortexLoftRing[] = [
    { y: 0.16, rx: 1.90, rz: 1.90 },
    { y: 0.55, rx: 1.50, rz: 1.50 },
    { y: 1.05, rx: 1.24, rz: 1.24 },
    { y: 1.65, rx: 1.02, rz: 1.02 },
    { y: 2.35, rx: 0.94, rz: 0.94 },
    { y: 3.05, rx: 1.00, rz: 1.00 },
    { y: 3.55, rx: 1.08, rz: 1.08 },
    { y: 3.92, rx: 1.56, rz: 1.56 },
    { y: 4.15, rx: 2.15, rz: 2.15 },
  ];
  const updraftShroudGeo = ctx.trackGeo(
    buildVortexLoftGeo(updraftShroudRings, 28, 0x102850, 0x30a0ff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const updraftShroudMesh = new THREE.Mesh(updraftShroudGeo, ctx.auraMat);
  updraftShroudMesh.name = 'tempest_updraft_shroud';
  ctx.funnelLayer.add(updraftShroudMesh);
  ctx.parts.updraftShroud = updraftShroudMesh;

  const ribbonGroup = new THREE.Group();
  ribbonGroup.name = 'tempest_updraft_ribbon_group';
  ctx.funnelLayer.add(ribbonGroup);
  ctx.parts.updraftRibbonGroup = ribbonGroup;

  const baseRibbonGeo = ctx.trackGeo(
    buildVortexCatmullTubeGeo(tnBuildTempestUpdraftRibbonPts(0), 32, 0.022, 0.044, 0.014, 5, {
      aspect: 2.7,
      capEnds: true,
      tension: 0.5,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const ribMesh = new THREE.Mesh(baseRibbonGeo, ctx.primaryMat);
    ribMesh.name = `tempest_updraft_ribbon_${i}`;
    ribMesh.rotation.y = i * (Math.PI * 0.5);
    ribbonGroup.add(ribMesh);
  }

  // --- 4. Orbit Layer (6 smooth braided Catmull-Rom lightning arcs + 8 orbiting storm-bronze splinters) ---
  const lightningGroup = new THREE.Group();
  lightningGroup.name = 'tempest_lightning_group';
  ctx.orbitLayer.add(lightningGroup);
  ctx.parts.lightningGroup = lightningGroup;

  const lightningArcs: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_LIGHTNING_COUNT; i++) {
    const arcGeo = ctx.trackGeo(
      buildVortexCatmullTubeGeo(tnBuildTempestBraidedLightningPts(i), 32, 0.016, 0.036, 0.012, 5, {
        aspect: 1.15,
        capEnds: true,
        tension: 0.5,
      }),
    );
    const arcMesh = new THREE.Mesh(arcGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    arcMesh.name = `tempest_lightning_arc_${i}`;
    lightningGroup.add(arcMesh);
    lightningArcs.push(arcMesh);
  }
  ctx.partLists.lightningArcs = lightningArcs;

  const splinterGroup = new THREE.Group();
  splinterGroup.name = 'tempest_splinter_group';
  ctx.orbitLayer.add(splinterGroup);
  ctx.parts.splinterGroup = splinterGroup;

  const splinterGeoA = ctx.trackGeo(
    buildVortexFinGeo(0.42, 0.056, 0.028, 6, {
      symmetric: true,
      archY: 0.032,
      sweepZ: 0.055,
      shade: {
        baseHex: 0x453928,
        rimHex: 0xb69656,
        aoStrength: 0.24,
        metallicSpec: 0.54,
      },
    }),
  );
  const splinterGeoB = ctx.trackGeo(
    buildVortexFinGeo(0.34, 0.048, 0.024, 6, {
      symmetric: true,
      archY: 0.026,
      sweepZ: -0.048,
      shade: {
        baseHex: 0x3a3022,
        rimHex: 0xa6884a,
        aoStrength: 0.26,
        metallicSpec: 0.50,
      },
    }),
  );
  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_SPLINTER_COUNT; i++) {
    const sp = TN_TEMPEST_SPLINTER_SPECS[i];
    const spMesh = new THREE.Mesh(i % 2 === 0 ? splinterGeoA : splinterGeoB, ctx.shadedMat);
    spMesh.name = `tempest_wind_splinter_${i}`;
    spMesh.position.set(Math.cos(sp[0]) * sp[1], sp[2], Math.sin(sp[0]) * sp[1]);
    spMesh.rotation.order = 'YXZ';
    splinterGroup.add(spMesh);
    splinters.push(spMesh);
  }
  ctx.partLists.windSplinters = splinters;
}

function animateTempestCycloneEye(
  slot: CelestialVortexSlot,
  ph: CelestialVortexPhaseState,
  t: number,
): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const phaseOff = slot.phaseOffset;
  const spinT = t * ph.spinVelocity + phaseOff;
  const showPrimary = ph.visibility > 0 || ph.u === 0;
  const showDetail = ph.visibility > 0;

  tnApplySlotOpacityAndHdr(slot, ph, 1.66, 1.64);

  // Ground layer: scale.y MUST remain 1.0 ALWAYS for strict minY >= 0.015m clearance!
  slot.groundLayer.scale.set(ph.groundScale * rScale, 1.0, ph.groundScale * rScale);
  slot.groundLayer.rotation.y = spinT * 0.28;

  const statorOuter = slot.parts.statorOuterRing;
  if (statorOuter) statorOuter.visible = showPrimary;
  const statorInner = slot.parts.statorInnerHub;
  if (statorInner) {
    statorInner.visible = showPrimary;
    statorInner.rotation.y = -spinT * 0.72;
  }
  const galeArcGroup = slot.parts.galeArcGroup;
  if (galeArcGroup) {
    galeArcGroup.visible = showDetail;
    galeArcGroup.rotation.y = spinT * 1.35;
  }
  const goldPulse = slot.parts.goldPulseRing;
  if (goldPulse) {
    goldPulse.visible = showDetail;
    const gPulse = 0.94 + 0.08 * Math.sin(t * 6.4 + phaseOff) + 0.06 * ph.collapseBurst;
    goldPulse.scale.set(gPulse, 1.0, gPulse);
  }
  const compassPlate = slot.parts.compassCenterPlate;
  if (compassPlate) {
    compassPlate.visible = showPrimary;
    compassPlate.rotation.y = -spinT * 0.55;
  }
  const vaneRingGroup = slot.parts.vaneRingGroup;
  if (vaneRingGroup) {
    vaneRingGroup.visible = showPrimary;
    vaneRingGroup.rotation.y = spinT * 0.45;
  }

  // Core layer: storm eye orb hovers at y=2.35m, keeping cerulean ring safely inside shroud waist
  const coreXZ = clamp(rScale, 0.78, 1.35);
  const coreSafeScale = clamp(ph.coreScale, 0.22, 1.08);
  slot.coreLayer.visible = showDetail;
  slot.coreLayer.position.set(0, 2.35 + 0.08 * Math.sin(t * 3.8 + phaseOff) + 0.14 * ph.collapseBurst, 0);
  slot.coreLayer.scale.set(coreSafeScale * coreXZ, coreSafeScale, coreSafeScale * coreXZ);

  const eyeOrb = slot.parts.eyeOrbCore;
  if (eyeOrb) {
    eyeOrb.rotation.y = spinT * 1.4;
  }
  const gimbal = slot.parts.gimbalCollar;
  if (gimbal) {
    gimbal.rotation.set(0.18 * Math.sin(t * 2.4 + phaseOff), -spinT * 1.85, 0.14 * Math.cos(t * 2.1 + phaseOff));
  }
  const eyeRingPivot = slot.parts.eyeRingPivot;
  if (eyeRingPivot) {
    eyeRingPivot.rotation.set(18 * TN_DEG + 0.06 * Math.sin(t * 3.1 + phaseOff), spinT * 2.15, 0.08 * Math.cos(t * 2.6 + phaseOff));
  }

  // Funnel layer: counter-rotating tilted aero-foil rings (tilt strictly bounded <= 10.6 deg!)
  const funnelXZ = clamp(rScale, 0.78, 1.42) * clamp(lerp(0.92, 1.08, (ph.pullPinch - 0.58) / 0.64), 0.90, 1.10);
  const funnelY = clamp(0.88 + 0.14 * ph.coalesce + 0.06 * ph.collapseBurst - 0.10 * ph.aftermath, 0.78, 1.12);
  slot.funnelLayer.visible = showDetail;
  slot.funnelLayer.scale.set(funnelXZ, funnelY, funnelXZ);

  const aeroTilts = slot.partLists.aeroTiltGroups;
  const aeroSpins = slot.partLists.aeroSpinGroups;
  if (aeroTilts && aeroSpins) {
    // Ring 0 (low): +9 deg +/- 0.6 deg, Ring 1 (mid): -10 deg +/- 0.6 deg, Ring 2 (high): +9 deg +/- 0.6 deg
    for (let i = 0; i < aeroTilts.length; i++) {
      const baseTilt = i === 1 ? -10 * TN_DEG : 9 * TN_DEG;
      const flutter = 0.55 * TN_DEG * Math.sin(t * (2.6 + i * 0.7) + phaseOff + i * 1.9);
      const tiltVal = clamp(baseTilt + flutter, -10.8 * TN_DEG, 10.8 * TN_DEG);
      aeroTilts[i].rotation.set(tiltVal, 0, tiltVal * 0.32);

      const dir = i % 2 === 0 ? 1 : -1;
      const speed = 2.1 + i * 0.65;
      aeroSpins[i].rotation.y = dir * spinT * speed;
    }
  }

  const shroud = slot.parts.updraftShroud;
  if (shroud) {
    shroud.rotation.y = spinT * 1.25;
  }
  const ribGroup = slot.parts.updraftRibbonGroup;
  if (ribGroup) {
    ribGroup.rotation.y = spinT * 1.95;
  }

  // Orbit layer: braided lightning arcs + wind-vane splinters riding outer updraft
  const orbitXZ = clamp(rScale, 0.78, 1.42);
  slot.orbitLayer.visible = showDetail;
  slot.orbitLayer.scale.set(orbitXZ, funnelY, orbitXZ);

  const lightningGroup = slot.parts.lightningGroup;
  if (lightningGroup) {
    lightningGroup.rotation.y = -spinT * 2.45;
    const lPinch = clamp(lerp(0.92, 1.04, (ph.pullPinch - 0.58) / 0.64), 0.90, 1.05);
    lightningGroup.scale.set(lPinch, 1.0, lPinch);
  }

  const lightningArcs = slot.partLists.lightningArcs;
  if (lightningArcs) {
    for (let i = 0; i < lightningArcs.length; i++) {
      const pulseY = 0.96 + 0.06 * Math.sin(t * 7.5 + phaseOff + i * 1.25);
      lightningArcs[i].scale.set(1.0, pulseY, 1.0);
    }
  }

  const splinters = slot.partLists.windSplinters;
  if (splinters) {
    const spPinch = clamp(lerp(0.94, 1.12, (ph.pullPinch - 0.58) / 0.64), 0.92, 1.14);
    for (let i = 0; i < splinters.length; i++) {
      const sp = TN_TEMPEST_SPLINTER_SPECS[i];
      const ang = sp[0] + spinT * sp[3] * 0.62;
      const r = sp[1] * spPinch;
      const y = sp[2] + sp[4] * Math.sin(t * 3.4 + sp[5] + phaseOff);
      const mesh = splinters[i];
      mesh.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      mesh.rotation.set(sp[6] + 0.14 * Math.sin(t * 4.2 + sp[5]), -ang + Math.PI * 0.5, 0.22);
    }
  }
}

// ============================================================================
// Archetype 4: `nightlord_event_horizon` (Event Horizon — Void Pull)
// ============================================================================

function buildNightlordEventHorizonSlot(ctx: CelestialVortexBuildCtx): void {
  // --- 1. Ground Layer (gothic obsidian-and-gilt accretion ritual ring + 6 upturned monolith teeth) ---
  const ritualOuterGeo = ctx.trackGeo(
    buildVortexRingGeo(2.40, 2.84, 0.15, 24, {
      yBase: 0.022,
      crestLift: 0.07,
      scallopFreq: 6,
      scallopAmp: 0.055,
      innerScallopAmp: 0.022,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x1d1728,
        rimHex: 0x9e7d3c,
        aoStrength: 0.32,
        metallicSpec: 0.50,
      },
    }),
  );
  const ritualOuterMesh = new THREE.Mesh(ritualOuterGeo, ctx.shadedMat);
  ritualOuterMesh.name = 'nightlord_ritual_outer_ring';
  ctx.groundLayer.add(ritualOuterMesh);
  ctx.parts.ritualOuterRing = ritualOuterMesh;

  const occultInnerGeo = ctx.trackGeo(
    buildVortexRingGeo(1.56, 1.84, 0.08, 24, {
      yBase: 0.028,
      crestLift: 0.030,
      scallopFreq: 6,
      scallopAmp: 0.020,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x261d34,
        rimHex: 0xa68238,
        aoStrength: 0.30,
        metallicSpec: 0.48,
      },
    }),
  );
  const occultInnerMesh = new THREE.Mesh(occultInnerGeo, ctx.shadedMat);
  occultInnerMesh.name = 'nightlord_occult_inner_track';
  ctx.groundLayer.add(occultInnerMesh);
  ctx.parts.occultInnerTrack = occultInnerMesh;

  const abyssFloorGeo = ctx.trackGeo(
    buildVortexRingGeo(1.90, 2.32, 0.026, 28, {
      yBase: 0.036,
      crestLift: 0.010,
      bevelRatio: 0.20,
    }),
  );
  const abyssFloorMesh = new THREE.Mesh(abyssFloorGeo, ctx.primaryMat);
  abyssFloorMesh.name = 'nightlord_abyss_floor_ring';
  ctx.groundLayer.add(abyssFloorMesh);
  ctx.parts.abyssFloorRing = abyssFloorMesh;

  const eclipseFloorGeo = ctx.trackGeo(
    buildVortexRingGeo(0.88, 1.46, 0.024, 28, {
      yBase: 0.044,
      crestLift: 0.010,
      bevelRatio: 0.20,
    }),
  );
  const eclipseFloorMesh = new THREE.Mesh(eclipseFloorGeo, ctx.secondaryMat);
  eclipseFloorMesh.name = 'nightlord_eclipse_floor_ring';
  ctx.groundLayer.add(eclipseFloorMesh);
  ctx.parts.eclipseFloorRing = eclipseFloorMesh;

  const sigilHubGeo = ctx.trackGeo(
    buildVortexRingGeo(0.38, 0.76, 0.045, 18, {
      yBase: 0.050,
      crestLift: 0.018,
      scallopFreq: 6,
      scallopAmp: 0.022,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x1b1526,
        rimHex: 0x9a7938,
        aoStrength: 0.30,
        metallicSpec: 0.48,
      },
    }),
  );
  const sigilHubMesh = new THREE.Mesh(sigilHubGeo, ctx.shadedMat);
  sigilHubMesh.name = 'nightlord_sigil_hub_ring';
  ctx.groundLayer.add(sigilHubMesh);
  ctx.parts.sigilHubRing = sigilHubMesh;

  // 6 upturned dark-basalt monolith teeth anchored at r=2.72m curving inward to tips at r=2.14m (0.54m gap from 1.60m shroud!)
  const monolithRings: readonly VortexLoftRing[] = [
    { y: 0.04, rx: 0.18, rz: 0.16, xOffset: 0.00 },
    { y: 0.38, rx: 0.16, rz: 0.14, xOffset: -0.04 },
    { y: 0.80, rx: 0.135, rz: 0.12, xOffset: -0.14 },
    { y: 1.24, rx: 0.105, rz: 0.095, xOffset: -0.28 },
    { y: 1.62, rx: 0.072, rz: 0.064, xOffset: -0.44 },
    { y: 1.88, rx: 0.022, rz: 0.020, xOffset: -0.58 },
  ];
  const monolithGeo = ctx.trackGeo(
    buildVortexLoftGeo(monolithRings, 5, 0x201a2c, 0x8e7242, {
      capTop: true,
      capBottom: true,
      flatFacet: true,
      aoStrength: 0.34,
      metallicSpec: 0.44,
    }),
  );
  const monoliths: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_MONOLITH_COUNT; i++) {
    const a = i * (TAU / TN_NIGHTLORD_MONOLITH_COUNT);
    const toothMesh = new THREE.Mesh(monolithGeo, ctx.shadedMat);
    toothMesh.name = `nightlord_monolith_tooth_${i}`;
    toothMesh.position.set(Math.cos(a) * 2.72, 0, Math.sin(a) * 2.72);
    toothMesh.rotation.y = -a;
    ctx.groundLayer.add(toothMesh);
    monoliths.push(toothMesh);
  }
  ctx.partLists.monolithTeeth = monoliths;

  // --- 2. Core Layer (hovering singularity at y=2.25m + tilted Dark-Sun disk + low-alpha lensing shroud) ---
  ctx.coreLayer.position.set(0, 2.25, 0);

  const innerCoreGroup = new THREE.Group();
  innerCoreGroup.name = 'nightlord_inner_core_group';
  ctx.coreLayer.add(innerCoreGroup);
  ctx.parts.innerCoreGroup = innerCoreGroup;

  const singularityGeo = ctx.trackGeo(
    buildVortexLoftGeo(tnBuildSphereRings(0.52, 10, 1.0), 20, 0x0b0816, 0x4a2880, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
    }),
  );
  const singularityMesh = new THREE.Mesh(singularityGeo, ctx.darkCoreMat);
  singularityMesh.name = 'nightlord_singularity_sphere';
  innerCoreGroup.add(singularityMesh);
  ctx.parts.singularitySphere = singularityMesh;

  const horizonBevelGeo = ctx.trackGeo(
    buildVortexRingGeo(0.54, 0.60, 0.06, 28, {
      yBase: -0.03,
      crestLift: 0.012,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x20182e,
        rimHex: 0xa4823e,
        aoStrength: 0.24,
        metallicSpec: 0.60,
      },
    }),
  );
  const horizonBevelMesh = new THREE.Mesh(horizonBevelGeo, ctx.shadedMat);
  horizonBevelMesh.name = 'nightlord_horizon_bevel';
  innerCoreGroup.add(horizonBevelMesh);
  ctx.parts.horizonBevel = horizonBevelMesh;

  // Tilted 22 deg golden-rimmed Dark-Sun accretion disk (guaranteed radial gaps: 0.52 < 0.60 < 0.68..1.04 < 1.06..1.28 < 1.32..1.44)
  const coreDiskGroup = new THREE.Group();
  coreDiskGroup.name = 'nightlord_core_disk_tilt_group';
  coreDiskGroup.rotation.order = 'YXZ';
  coreDiskGroup.rotation.set(22 * TN_DEG, 0, 6 * TN_DEG);
  innerCoreGroup.add(coreDiskGroup);
  ctx.parts.coreDiskGroup = coreDiskGroup;

  const coreDiskSpinGroup = new THREE.Group();
  coreDiskSpinGroup.name = 'nightlord_core_disk_spin_group';
  coreDiskGroup.add(coreDiskSpinGroup);
  ctx.parts.coreDiskSpinGroup = coreDiskSpinGroup;

  const accretionBandGeo = ctx.trackGeo(
    buildVortexRingGeo(0.68, 1.04, 0.056, 28, {
      yBase: -0.028,
      crestLift: 0.014,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x1a1324,
        rimHex: 0x9a7836,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );
  const accretionBandMesh = new THREE.Mesh(accretionBandGeo, ctx.shadedMat);
  accretionBandMesh.name = 'nightlord_accretion_inner_band';
  coreDiskSpinGroup.add(accretionBandMesh);

  const goldRimGeo = ctx.trackGeo(
    buildVortexRingGeo(1.06, 1.28, 0.040, 28, {
      yBase: -0.020,
      crestLift: 0.010,
      bevelRatio: 0.22,
    }),
  );
  const goldRimMesh = new THREE.Mesh(goldRimGeo, ctx.secondaryMat);
  goldRimMesh.name = 'nightlord_dark_sun_gold_rim';
  coreDiskSpinGroup.add(goldRimMesh);

  const photonHaloGeo = ctx.trackGeo(
    buildVortexRingGeo(1.32, 1.44, 0.028, 28, {
      yBase: -0.014,
      crestLift: 0.008,
      bevelRatio: 0.20,
    }),
  );
  const photonHaloMesh = new THREE.Mesh(photonHaloGeo, ctx.primaryMat);
  photonHaloMesh.name = 'nightlord_photon_violet_halo';
  coreDiskSpinGroup.add(photonHaloMesh);

  // Silky low-alpha (maxShellAlpha <= 0.34) velvet-violet gravitational lensing shroud (r=1.60m, y=-1.25..+1.25)
  const lensingShroudGeo = ctx.trackGeo(
    buildVortexLoftGeo(tnBuildSphereRings(1.60, 10, 1.25 / 1.60, 0.16), 24, 0x180a30, 0x8a30e0, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const lensingShroudMesh = new THREE.Mesh(lensingShroudGeo, ctx.auraMat);
  lensingShroudMesh.name = 'nightlord_lensing_shroud';
  ctx.coreLayer.add(lensingShroudMesh);
  ctx.parts.lensingShroud = lensingShroudMesh;

  // --- 3. Funnel Layer (4 smooth violet-gold tidal ribbons strictly outside 1.60m lensing shroud) ---
  const tidalRibbonGroup = new THREE.Group();
  tidalRibbonGroup.name = 'nightlord_tidal_ribbon_group';
  ctx.funnelLayer.add(tidalRibbonGroup);
  ctx.parts.tidalRibbonGroup = tidalRibbonGroup;

  const tidalRibbonGeo = ctx.trackGeo(
    buildVortexCatmullTubeGeo(tnBuildNightlordTidalRibbonPts(0), 34, 0.020, 0.040, 0.013, 5, {
      aspect: 2.6,
      capEnds: true,
      tension: 0.5,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const ribMesh = new THREE.Mesh(tidalRibbonGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    ribMesh.name = `nightlord_tidal_ribbon_${i}`;
    ribMesh.rotation.y = i * (Math.PI * 0.5);
    tidalRibbonGroup.add(ribMesh);
  }

  // --- 4. Orbit Layer (12 faceted obsidian shards + 4 slim gilt-gold accents) ---
  const shardRingsA: readonly VortexLoftRing[] = [
    { y: -0.22, rx: 0.016, rz: 0.014 },
    { y: -0.08, rx: 0.088, rz: 0.068, twist: 0.18 },
    { y: 0.06, rx: 0.096, rz: 0.072, twist: 0.34 },
    { y: 0.24, rx: 0.014, rz: 0.012, twist: 0.48 },
  ];
  const shardRingsB: readonly VortexLoftRing[] = [
    { y: -0.18, rx: 0.014, rz: 0.012 },
    { y: -0.04, rx: 0.076, rz: 0.058, twist: -0.20 },
    { y: 0.10, rx: 0.068, rz: 0.054, twist: -0.38 },
    { y: 0.22, rx: 0.012, rz: 0.010, twist: -0.52 },
  ];
  const shardRingsC: readonly VortexLoftRing[] = [
    { y: -0.20, rx: 0.015, rz: 0.012 },
    { y: -0.02, rx: 0.084, rz: 0.062, twist: 0.24 },
    { y: 0.12, rx: 0.056, rz: 0.046, twist: 0.42 },
    { y: 0.26, rx: 0.012, rz: 0.010, twist: 0.56 },
  ];
  const shardGeos: readonly THREE.BufferGeometry[] = [
    ctx.trackGeo(
      buildVortexLoftGeo(shardRingsA, 5, 0x261f38, 0xb29250, {
        capTop: true,
        capBottom: true,
        flatFacet: true,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      }),
    ),
    ctx.trackGeo(
      buildVortexLoftGeo(shardRingsB, 5, 0x261f38, 0xae8e4c, {
        capTop: true,
        capBottom: true,
        flatFacet: true,
        aoStrength: 0.28,
        metallicSpec: 0.54,
      }),
    ),
    ctx.trackGeo(
      buildVortexLoftGeo(shardRingsC, 5, 0x221b34, 0xa88848, {
        capTop: true,
        capBottom: true,
        flatFacet: true,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      }),
    ),
  ];

  // Flush inlaid antique-gold spine seam centered on the faceted basalt shard waist (zero protruding tips!)
  const giltAccentGeo = ctx.trackGeo(
    buildVortexFinGeo(0.15, 0.032, 0.066, 5, {
      symmetric: true,
      archY: 0.0,
    }),
  );

  const shardPivots: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_SHARD_COUNT; i++) {
    const sp = TN_NIGHTLORD_SHARD_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `nightlord_shard_pivot_${i}`;
    pivot.position.set(Math.cos(sp[0]) * sp[1], sp[2], Math.sin(sp[0]) * sp[1]);
    ctx.orbitLayer.add(pivot);

    const shardMesh = new THREE.Mesh(shardGeos[i % shardGeos.length], ctx.shadedMat);
    shardMesh.name = `nightlord_obsidian_shard_${i}`;
    pivot.add(shardMesh);

    if (sp[6] === 1) {
      const giltMesh = new THREE.Mesh(giltAccentGeo, ctx.secondaryMat);
      giltMesh.name = `nightlord_shard_gilt_accent_${i}`;
      giltMesh.position.set(0, 0, 0);
      giltMesh.rotation.z = Math.PI * 0.5;
      pivot.add(giltMesh);
    }

    shardPivots.push(pivot);
  }
  ctx.partLists.obsidianShards = shardPivots;
}

function animateNightlordEventHorizon(
  slot: CelestialVortexSlot,
  ph: CelestialVortexPhaseState,
  t: number,
): void {
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 2.2);
  const phaseOff = slot.phaseOffset;
  const spinT = t * ph.spinVelocity + phaseOff;
  const showPrimary = ph.visibility > 0 || ph.u === 0;
  const showDetail = ph.visibility > 0;

  tnApplySlotOpacityAndHdr(slot, ph, 1.66, 1.64);

  // Ground layer: scale.y === 1.0 ALWAYS so gothic ritual ring & monolith bases stay >= 0.017m!
  slot.groundLayer.scale.set(ph.groundScale * rScale, 1.0, ph.groundScale * rScale);
  slot.groundLayer.rotation.y = spinT * 0.14;

  const ritualOuter = slot.parts.ritualOuterRing;
  if (ritualOuter) ritualOuter.visible = showPrimary;
  const occultInner = slot.parts.occultInnerTrack;
  if (occultInner) {
    occultInner.visible = showPrimary;
    occultInner.rotation.y = -spinT * 0.48;
  }
  const abyssFloor = slot.parts.abyssFloorRing;
  if (abyssFloor) {
    abyssFloor.visible = showDetail;
    abyssFloor.rotation.y = spinT * 0.65;
  }
  const eclipseFloor = slot.parts.eclipseFloorRing;
  if (eclipseFloor) {
    eclipseFloor.visible = showDetail;
    const ePulse = 0.94 + 0.07 * Math.sin(t * 4.8 + phaseOff) + 0.06 * ph.collapseBurst;
    eclipseFloor.scale.set(ePulse, 1.0, ePulse);
  }
  const sigilHub = slot.parts.sigilHubRing;
  if (sigilHub) {
    sigilHub.visible = showPrimary;
    sigilHub.rotation.y = -spinT * 0.85;
  }

  // Core layer: hovering singularity at y=2.25m, scaled cleanly with rScale when shrinking so shroud stays inside monoliths
  const coreRScale = clamp(rScale, 0.65, 1.35);
  slot.coreLayer.visible = showDetail;
  slot.coreLayer.position.set(0, 2.25 + 0.06 * Math.sin(t * 2.6 + phaseOff) + 0.10 * ph.collapseBurst, 0);
  slot.coreLayer.scale.set(coreRScale, 1.0, coreRScale);

  // Inner singularity sphere + Dark-Sun disk pulse strongly via ph.coreScale while staying strictly inside 1.60m lensing shroud
  const innerCoreGroup = slot.parts.innerCoreGroup;
  if (innerCoreGroup) {
    const innerScale = clamp(ph.coreScale, 0.22, 1.06);
    innerCoreGroup.scale.setScalar(innerScale);
  }
  const singularitySphere = slot.parts.singularitySphere;
  if (singularitySphere) {
    singularitySphere.rotation.y = spinT * 0.65;
  }
  const horizonBevel = slot.parts.horizonBevel;
  if (horizonBevel) {
    horizonBevel.rotation.y = -spinT * 1.15;
  }

  // Dark-Sun accretion disk precesses smoothly and spins rapidly during singularity_collapse
  const coreDiskGroup = slot.parts.coreDiskGroup;
  if (coreDiskGroup) {
    const precessYaw = t * 0.65 + phaseOff;
    const tiltPitch = 22 * TN_DEG + 1.8 * TN_DEG * Math.sin(t * 1.7 + phaseOff);
    coreDiskGroup.rotation.set(tiltPitch, precessYaw, 5 * TN_DEG * Math.cos(t * 1.4 + phaseOff));
  }
  const coreDiskSpinGroup = slot.parts.coreDiskSpinGroup;
  if (coreDiskSpinGroup) {
    const collapseSpinBoost = 1.0 + 1.85 * ph.collapseBurst;
    coreDiskSpinGroup.rotation.y = spinT * 2.45 * collapseSpinBoost;
  }

  // Silky low-alpha (<= 0.34) gravitational lensing shroud stays strictly <= 1.60m radius
  const lensingShroud = slot.parts.lensingShroud;
  if (lensingShroud) {
    const shroudScale = clamp(lerp(0.24, 1.0, ph.coalesce) * (1.0 - 0.14 * ph.aftermath), 0.22, 1.0);
    lensingShroud.scale.setScalar(shroudScale);
    lensingShroud.rotation.y = -spinT * 0.82;
  }

  // Funnel layer: 4 violet-gold tidal ribbons strictly outside 1.60m shroud
  const tidalRibbonGroup = slot.parts.tidalRibbonGroup;
  slot.funnelLayer.visible = showDetail;
  slot.funnelLayer.scale.set(coreRScale, 1.0, coreRScale);
  if (tidalRibbonGroup) {
    const ribPinch = clamp(lerp(0.99, 1.015, (ph.pullPinch - 0.58) / 0.64), 0.99, 1.015);
    tidalRibbonGroup.scale.set(ribPinch, 1.0, ribPinch);
    tidalRibbonGroup.rotation.y = spinT * (1.15 + 0.95 * ph.collapseBurst);
  }

  // Orbit layer: 12 faceted obsidian shards spiraling inward via ph.pullPinch while staying strictly >= 1.66m!
  slot.orbitLayer.visible = showDetail;
  slot.orbitLayer.scale.set(coreRScale, 1.0, coreRScale);

  const shards = slot.partLists.obsidianShards;
  if (shards) {
    const pinchFactor = clamp(lerp(0.86, 1.06, (ph.pullPinch - 0.58) / 0.64), 0.86, 1.06);
    const collapseOrbitBoost = 1.0 + 1.15 * ph.collapseBurst;
    const monoScaleRatio = (ph.groundScale * rScale) / coreRScale;
    for (let i = 0; i < shards.length; i++) {
      const sp = TN_NIGHTLORD_SHARD_SPECS[i];
      const ang = sp[0] + spinT * sp[3] * collapseOrbitBoost;
      const y = sp[2] + 0.07 * Math.sin(t * 2.4 + sp[5] + phaseOff) - 0.10 * ph.collapseBurst * (sp[2] - 2.35);
      const safeY = Math.max(0.50, y);
      // Enforce strict radial separation outside lensing shroud, tidal ribbon envelope & monolith teeth across ALL phases!
      const tidalFloor = safeY <= 3.16 ? 2.28 : 1.76;
      let minR = Math.max(1.76, tidalFloor);
      if (safeY <= 2.18) {
        const yCheck = Math.max(0.80, safeY - 0.27);
        const monoOuter = 2.78 - 0.52 * clamp((yCheck - 0.80) / 1.08, 0, 1);
        minR = Math.max(minR, monoOuter * monoScaleRatio + 0.38);
      }
      const r = Math.max(minR, sp[1] * pinchFactor);
      const pivot = shards[i];
      pivot.position.set(Math.cos(ang) * r, safeY, Math.sin(ang) * r);
      pivot.rotation.set(
        t * sp[4] * 0.72 + sp[5],
        -ang + Math.PI * 0.5,
        t * sp[4] * 0.45,
      );
    }
  }
}
// <<<TEMPEST_NIGHTLORD_VORTEX_SPLICE_END>>>

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildVortexSlotInternal(kind: CelestialVortexKind, slotIndex: number): CelestialVortexSlot {
  const spec = VORTEX_SPEC_BY_KIND.get(kind) ?? CELESTIAL_VORTEX_SPECS[0];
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

  const auraMat = createVortexAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `celestial_vortex_${kind}_${slotIndex}`;
  root.visible = false;

  const vortexPivot = new THREE.Group();
  vortexPivot.name = `celestial_vortex_pivot_${kind}_${slotIndex}`;
  vortexPivot.rotation.order = 'YXZ';
  root.add(vortexPivot);

  const groundLayer = new THREE.Group();
  groundLayer.name = `celestial_vortex_ground_${kind}_${slotIndex}`;
  vortexPivot.add(groundLayer);

  const coreLayer = new THREE.Group();
  coreLayer.name = `celestial_vortex_core_${kind}_${slotIndex}`;
  vortexPivot.add(coreLayer);

  const funnelLayer = new THREE.Group();
  funnelLayer.name = `celestial_vortex_funnel_${kind}_${slotIndex}`;
  vortexPivot.add(funnelLayer);

  const orbitLayer = new THREE.Group();
  orbitLayer.name = `celestial_vortex_orbit_${kind}_${slotIndex}`;
  vortexPivot.add(orbitLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: CelestialVortexBuildCtx = {
    kind,
    spec,
    groundLayer,
    coreLayer,
    funnelLayer,
    orbitLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_corona_maelstrom') {
    buildSolarCoronaMaelstromSlot(ctx);
  } else if (kind === 'glacial_blizzard_gyre') {
    buildGlacialBlizzardGyreSlot(ctx);
  } else if (kind === 'tempest_cyclone_eye') {
    buildTempestCycloneEyeSlot(ctx);
  } else {
    buildNightlordEventHorizonSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    vortexPivot,
    groundLayer,
    coreLayer,
    funnelLayer,
    orbitLayer,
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
    phase: 'coalesce',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.97,
  };
}

function animateVortexSlot(slot: CelestialVortexSlot, ph: CelestialVortexPhaseState, t: number): void {
  slot.phase = ph.phase;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.92, 0, 0.94);
  slot.auraMat.uniforms.uSurge.value = ph.surge;
  slot.auraMat.uniforms.uMaxAlpha.value = slot.spec.maxShellAlpha;

  // Keep vertical scale >= 0.78 so grounded vortex rims/stators (y >= 0.022) NEVER dip below minY = 0.015m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.vortexPivot.scale.set(s, Math.max(0.78, s), s);
  slot.vortexPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_corona_maelstrom') {
    animateSolarCoronaMaelstrom(slot, ph, t);
  } else if (slot.kind === 'glacial_blizzard_gyre') {
    animateGlacialBlizzardGyre(slot, ph, t);
  } else if (slot.kind === 'tempest_cyclone_eye') {
    animateTempestCycloneEye(slot, ph, t);
  } else {
    animateNightlordEventHorizon(slot, ph, t);
  }
}

function applyVortexColorTint(slot: CelestialVortexSlot, colorHex?: number): void {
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
 * Builds a standalone sculpted 3D celestial-vortex model posed at peak gravity pull
 * (`progress = 0.42` by default) for codex previews, studio inspection, or direct scene mounting.
 */
export function createCelestialVortexModel(
  kind: CelestialVortexKind,
  options?: CelestialVortexModelOpts,
): CelestialVortexModel {
  const safeKind: CelestialVortexKind = VORTEX_SPEC_BY_KIND.has(kind) ? kind : 'solar_corona_maelstrom';
  const slot = buildVortexSlotInternal(safeKind, 0);
  const rawU = options?.progress !== undefined ? options.progress : options?.uNorm;
  const u = clamp(safeNum(rawU, 0.42), 0, 0.999);
  const t = safeNum(options?.time, 1.25);

  slot.scaleFactor = clamp(safeNum(options?.scale, slot.spec.defaultScale), 0.45, 3.0);
  slot.radiusM = clamp(safeNum(options?.radiusM, slot.spec.radiusM), 2.0, 20.0);
  slot.yaw = safeNum(options?.yaw, 0);
  applyVortexColorTint(slot, options?.colorHex);

  slot.root.visible = true;
  slot.active = true;
  const ph = evalCelestialVortexPhase(u, t, 0);
  animateVortexSlot(slot, ph, t);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    vortexPivot: slot.vortexPivot,
    groundLayer: slot.groundLayer,
    coreLayer: slot.coreLayer,
    funnelLayer: slot.funnelLayer,
    orbitLayer: slot.orbitLayer,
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

function extractVortexVec3(v: CelestialVortexVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (< 0.01 deg drift!). */
function extractVortexAimYaw(forwardOrYaw: CelestialVortexAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractVortexVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Celestial-Vortex & Singularity Gravity-Well Arts VFX.
 */
export class CelestialVortexVfxView {
  public readonly group: THREE.Group;
  private readonly slots: CelestialVortexSlot[] = [];
  private readonly poolsByKind: Record<CelestialVortexKind, CelestialVortexSlot[]>;
  private readonly infoCache: CelestialVortexSlotInfo[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'celestial_vortex_vfx_root';

    this.poolsByKind = {
      solar_corona_maelstrom: [],
      glacial_blizzard_gyre: [],
      tempest_cyclone_eye: [],
      nightlord_event_horizon: [],
    };

    for (let k = 0; k < CELESTIAL_VORTEX_KINDS.length; k++) {
      const kind = CELESTIAL_VORTEX_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < CELESTIAL_VORTEX_POOL_PER_KIND; i++) {
        const slot = buildVortexSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a celestial vortex centered at `originGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: CelestialVortexKind,
    originGroundPos: CelestialVortexVec3Like,
    forwardOrYaw?: CelestialVortexAimInput,
    opts?: CelestialVortexSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: CelestialVortexKind = VORTEX_SPEC_BY_KIND.has(kind) ? kind : 'solar_corona_maelstrom';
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

    const [ox, oy, oz] = extractVortexVec3(originGroundPos);
    const yaw = extractVortexAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const radiusM = clamp(safeNum(opts?.radiusM, chosen.spec.radiusM), 2.0, 20.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    applyVortexColorTint(chosen, opts?.colorHex);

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

    const ph = evalCelestialVortexPhase(initProg, this.simTime, chosen.phaseOffset);
    animateVortexSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active celestial vortexes with zero per-frame heap allocations. */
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
        slot.phase = 'aftermath';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalCelestialVortexPhase(u, t, slot.phaseOffset);
      animateVortexSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveSlots(): readonly CelestialVortexSlotInfo[] {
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

  public getActiveInstances(): readonly CelestialVortexSlotInfo[] {
    return this.getActiveSlots();
  }

  public clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.age = 0;
      s.progress = 0;
      s.phase = 'coalesce';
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
