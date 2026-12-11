/**
 * Sculpted 3D Perfect-Parry Counter-Clash Shockwave Bursts (Milestone B34).
 *
 * Four iconic high-impact perfect-deflect & guard-counter clash bursts:
 *   1. `solar_aegis_clash`       — Hexagonal brass parry buckler-crest, 8 radial golden shock-lances (1.18x overshoot), twin counter-tilted rings & warm embers
 *   2. `glacial_mirror_riposte`  — Faceted hexagonal sapphire mirror crest fracturing into 8 beveled prism petals, silver-cyan shock-ring & diamond-dust motes
 *   3. `tempest_gale_deflect`    — Twin counter-spinning beveled storm-compass rings around dark-steel vortex hub, 6 organic non-uniform lightning arcs & gale slivers
 *   4. `nightlord_eclipse_parry` — Centered dark-sun eclipse disc with searing golden clash-bar, 6 inward-curving gilded obsidian talon-shards & crimson-amethyst shock-star corona
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (THREE.NormalBlending exclusively on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= PARRY_BURST_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.635
 *   - True grazing Fresnel-rim aura shaders ONLY (low center alpha ~0.12 + unidirectional radial/longitudinal flow;
 *     ZERO diamond fishnet grids, ZERO crossing-sine waffle/polka-dots, ZERO uniform alternating sawtooth zigzags)
 *   - Exact YXZ clash-plane aim alignment (0.00 deg drift across yaw/pitch/roll) & strict ground clearance (minY >= 0.01 across u in [0, 1])
 *   - Zero-allocation 12-slot pool (3 x 4) with full NaN/Infinity input sanitization and 0 unnamed nodes
 */

import * as THREE from 'three';

export const PARRY_BURST_KINDS = [
  'solar_aegis_clash',
  'glacial_mirror_riposte',
  'tempest_gale_deflect',
  'nightlord_eclipse_parry',
] as const;

export type ParryBurstKind = (typeof PARRY_BURST_KINDS)[number];
export type ParryBurstStage = 'flash' | 'burst' | 'hold' | 'fade';

export const PARRY_BURST_MAX_HDR = 1.80;
export const PARRY_BURST_POOL_PER_KIND = 3;
export const PARRY_BURST_POOL_SIZE = PARRY_BURST_KINDS.length * PARRY_BURST_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface ParryBurstSpec {
  readonly key: ParryBurstKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly defaultRoll: number;
  readonly hoverHeight: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.70 so ACES Filmic preserves color saturation with 0% clipped white)
export const PARRY_BURST_SPECS: readonly ParryBurstSpec[] = [
  {
    key: 'solar_aegis_clash',
    label: 'Solar Aegis Clash',
    subtitle: 'Hexagonal Brass Buckler-Crest, 8 Golden Shock-Lances, Twin Rings & Spark Embers',
    defaultDuration: 1.55,
    defaultScale: 1.0,
    defaultRoll: 0.14,
    hoverHeight: 1.66,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.16],
    secondaryHdr: [1.54, 0.48, 0.10],
    auraCoreRgb: [0.11, 0.040, 0.008],
    darkCoreRgb: [0.048, 0.020, 0.008],
  },
  {
    key: 'glacial_mirror_riposte',
    label: 'Glacial Mirror Riposte',
    subtitle: 'Hexagonal Sapphire Mirror Crest, 8 Fracturing Prism Petals & Frost Shock-Ring',
    defaultDuration: 1.65,
    defaultScale: 1.0,
    defaultRoll: 0.0,
    hoverHeight: 1.66,
    patternKind: 1.0,
    primaryHdr: [0.24, 1.24, 1.66],
    secondaryHdr: [0.46, 1.44, 1.56],
    auraCoreRgb: [0.018, 0.058, 0.155],
    darkCoreRgb: [0.016, 0.036, 0.092],
  },
  {
    key: 'tempest_gale_deflect',
    label: 'Tempest Gale Deflect',
    subtitle: 'Twin Storm-Compass Rings, Vortex Hub, 6 Organic Lightning Arcs & Gale Slivers',
    defaultDuration: 1.50,
    defaultScale: 1.0,
    defaultRoll: -0.18,
    hoverHeight: 1.66,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.26, 1.66],
    secondaryHdr: [1.50, 1.04, 0.18],
    auraCoreRgb: [0.022, 0.038, 0.140],
    darkCoreRgb: [0.018, 0.028, 0.082],
  },
  {
    key: 'nightlord_eclipse_parry',
    label: 'Nightlord Eclipse Parry',
    subtitle: 'Dark-Sun Eclipse Disc, Searing Golden Clash-Bar, 6 Obsidian Talons & Shock-Star',
    defaultDuration: 1.75,
    defaultScale: 1.0,
    defaultRoll: 0.28,
    hoverHeight: 1.68,
    patternKind: 3.0,
    primaryHdr: [0.80, 0.18, 1.48],
    secondaryHdr: [1.52, 0.96, 0.18],
    auraCoreRgb: [0.026, 0.008, 0.056],
    darkCoreRgb: [0.014, 0.006, 0.028],
  },
];

const SPEC_BY_KIND = new Map<ParryBurstKind, ParryBurstSpec>(
  PARRY_BURST_SPECS.map((s) => [s.key, s]),
);

export type ParryBurstVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type ParryBurstAimInput = number | ParryBurstVec3Like;

export interface ParryBurstSpawnOpts {
  readonly scale?: number;
  readonly duration?: number;
  readonly roll?: number;
  readonly pitch?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface ParryBurstInstance {
  readonly id: number;
  readonly kind: ParryBurstKind;
  readonly stage: ParryBurstStage;
  readonly progress: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly active: boolean;
}

export interface ParryBurstModel {
  readonly kind: ParryBurstKind;
  readonly spec: ParryBurstSpec;
  readonly root: THREE.Group;
  readonly burstPivot: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly shockLayer: THREE.Group;
  readonly sparkLayer: THREE.Group;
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

/** Sets an HDR color while strictly clamping every channel to <= PARRY_BURST_MAX_HDR (1.80). */
function setParryHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.72,
): void {
  const cap = Math.min(safeNum(maxCap, 1.72), PARRY_BURST_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface ParryBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const PARRY_KEY_DIR = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const PARRY_FILL_DIR = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
const PARRY_VIEW_DIR = new THREE.Vector3(0.32, 0.48, 0.82).normalize();
const PARRY_HALF_VEC = new THREE.Vector3().addVectors(PARRY_KEY_DIR, PARRY_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.635 on EVERY vertex so world-space
 * upward-facing facets never exceed 0.65 linear luminance under any yaw/pitch/roll orientation.
 */
function bakeParrySculptedGeo(
  geo: THREE.BufferGeometry,
  opts: ParryBakeOpts,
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
  const metallicSpec = opts.metallicSpec ?? 0.40;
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

    const keyDot = Math.max(0, nx * PARRY_KEY_DIR.x + ny * PARRY_KEY_DIR.y + nz * PARRY_KEY_DIR.z);
    const fillDot = Math.max(0, nx * PARRY_FILL_DIR.x + ny * PARRY_FILL_DIR.y + nz * PARRY_FILL_DIR.z);
    const hemi = 0.28 + 0.30 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * PARRY_VIEW_DIR.x + ny * PARRY_VIEW_DIR.y + nz * PARRY_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.54;

    const ndh = Math.max(0, nx * PARRY_HALF_VEC.x + ny * PARRY_HALF_VEC.y + nz * PARRY_HALF_VEC.z);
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

export interface ParryLoftRing {
  readonly z: number;
  readonly rx: number;
  readonly ry?: number;
  readonly xOffset?: number;
  readonly yOffset?: number;
  readonly twist?: number;
  readonly ridgeAmp?: number;
  readonly ridgeFreq?: number;
}

/**
 * Builds a sculpted multi-ring faceted crest / buckler / mirror-hub / vortex-cone oriented
 * along local Z (front face facing +Z clash normal!) with clean UVs and isotropic vertex shading.
 */
function buildParryLoftGeo(
  rings: readonly ParryLoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts?: {
    readonly capFront?: boolean;
    readonly capBack?: boolean;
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
    const ry = Math.max(1e-4, ring.ry ?? ring.rx);
    const twist = ring.twist ?? 0;
    const xOff = ring.xOffset ?? 0;
    const yOff = ring.yOffset ?? 0;
    const ridgeAmp = ring.ridgeAmp ?? 0;
    const ridgeFreq = ring.ridgeFreq ?? segs;
    const vCoord = rCount > 1 ? ri / (rCount - 1) : 0;

    for (let si = 0; si <= segs; si++) {
      const frac = si / segs;
      const a = frac * TAU + twist;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ridge = ridgeAmp !== 0 ? 1 + ridgeAmp * Math.cos(a * ridgeFreq) : 1;
      pushPt(ca * rx * ridge + xOff, sa * ry * ridge + yOff, ring.z, frac, vCoord);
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
      indices.push(a, b, c, b, d, c);
    }
  }

  if (opts?.capBack !== false && rCount > 0) {
    const back = rings[0];
    const cIdx = pushPt(back.xOffset ?? 0, back.yOffset ?? 0, back.z, 0.5, 0);
    for (let si = 0; si < segs; si++) {
      indices.push(cIdx, si + 1, si);
    }
  }

  if (opts?.capFront !== false && rCount > 0) {
    const front = rings[rCount - 1];
    const topRow = (rCount - 1) * stride;
    const cIdx = pushPt(front.xOffset ?? 0, front.yOffset ?? 0, front.z, 0.5, 1);
    for (let si = 0; si < segs; si++) {
      indices.push(cIdx, topRow + si, topRow + si + 1);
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
    bakeParrySculptedGeo(geo, {
      baseHex,
      rimHex,
      aoStrength: opts?.aoStrength ?? 0.28,
      metallicSpec: opts?.metallicSpec ?? 0.40,
    });
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sleek beveled shock-ring or segmented compass band in the XY clash plane (facing +Z!).
 * Keep radial band widths crisp (e.g. 0.08..0.18m) with dark-core contrast framing!
 */
function buildParryRingGeo(
  innerR: number,
  outerR: number,
  depth: number,
  segments: number,
  opts?: {
    readonly scallopFreq?: number;
    readonly scallopAmp?: number;
    readonly innerScallopAmp?: number;
    readonly startAngle?: number;
    readonly arcAngle?: number;
    readonly bevelRatio?: number;
    readonly zOffset?: number;
    readonly shade?: ParryBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const hd = Math.max(0.002, depth * 0.5);
  const zOff = opts?.zOffset ?? 0;
  const sFreq = opts?.scallopFreq ?? 0;
  const sAmp = opts?.scallopAmp ?? 0;
  const isAmp = opts?.innerScallopAmp ?? 0;
  const startA = opts?.startAngle ?? 0;
  const arcA = opts?.arcAngle ?? TAU;
  const fullLoop = Math.abs(arcA - TAU) < 1e-3;
  const bevel = clamp(opts?.bevelRatio ?? 0.16, 0.04, 0.35);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = startA + f * arcA;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sw = sFreq > 0 ? Math.cos(a * sFreq) : 0;
    const rIn = Math.max(0.02, innerR + isAmp * sw);
    const rOut = Math.max(rIn + 0.015, outerR + sAmp * sw);
    const rMid = lerp(rIn, rOut, 0.5 - bevel * 0.22);

    positions.push(ca * rIn, sa * rIn, zOff);
    uvs.push(f, 0.0);
    positions.push(ca * rMid, sa * rMid, zOff + hd);
    uvs.push(f, 0.33);
    positions.push(ca * rOut, sa * rOut, zOff);
    uvs.push(f, 0.66);
    positions.push(ca * rMid, sa * rMid, zOff - hd);
    uvs.push(f, 1.0);
  }

  for (let i = 0; i < segs; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kN = (k + 1) % 4;
      indices.push(a0 + k, b0 + k, a0 + kN, a0 + kN, b0 + k, b0 + kN);
    }
  }

  if (!fullLoop) {
    const cap = (base: number, flip: boolean): void => {
      if (flip) {
        indices.push(base + 0, base + 2, base + 1);
        indices.push(base + 0, base + 3, base + 2);
      } else {
        indices.push(base + 0, base + 1, base + 2);
        indices.push(base + 0, base + 2, base + 3);
      }
    };
    cap(0, false);
    cap(segs * 4, true);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakeParrySculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered radial lance / prism petal / curved obsidian talon /
 * razor clash-bar along +X (or symmetrically centered `-len/2..+len/2`).
 */
function buildParryFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 6,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: ParryBakeOpts;
  },
): THREE.BufferGeometry {
  const n = Math.max(2, Math.floor(steps));
  const sym = opts?.symmetric ?? false;
  const archY = opts?.archY ?? 0;
  const sweepZ = opts?.sweepZ ?? 0;
  const taperStart = opts?.taperStart ?? 0.32;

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
      wEnv = lerp(0.32, 1.0, f / 0.14);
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
    bakeParrySculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted tube/ribbon along arbitrary 3D points with per-point radii.
 * Ideal for organic non-uniform radial lightning arcs, curved obsidian talon ribs, and gale slivers.
 */
function buildParryTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: ParryBakeOpts;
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
      tang.set(1, 0, 0);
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
    bakeParrySculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. True Grazing Fresnel-Rim & Unidirectional Shock Flow Shader (NormalBlending!)
// ============================================================================

const PARRY_AURA_VERT = /* glsl */ `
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
 * True grazing Fresnel-rim & unidirectional radial/longitudinal shock-veil shader.
 * - Low center alpha (~0.12..0.16 facing camera) so solid sculpted crests, petals, and talons pop!
 * - Unidirectional FBM flow streams along vUv.y (ZERO diamond fishnet grids, ZERO crossing-sine polka-dots!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.70)) <= 1.80 HDR.
 */
const PARRY_AURA_FRAG = /* glsl */ `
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
    float speed = uPatternKind < 1.5 ? 2.4 : 3.1;
    float flowV = v * 3.8 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.9 + seamUv.y * 0.85, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.15 - seamUv.x * 0.8, flowV * 1.4 + nA * 0.85));
    float stream = smoothstep(0.36, 0.82, nB);

    float endFade = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.80, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.72 + (1.0 - v) * 0.34, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.04 + stream * 0.42 * (0.35 + 0.65 * fresnel), 0.0, 1.0);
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

function createParryAuraMaterial(spec: ParryBurstSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PARRY_AURA_VERT,
    fragmentShader: PARRY_AURA_FRAG,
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
// 3. 4-Stage High-Impact Choreography Evaluator & Pool Slot Contract
// ============================================================================

export interface ParryBurstPhaseState {
  readonly u: number;
  readonly stage: ParryBurstStage;
  readonly flash: number;        // 0..1 during hit-stop impact snap (0.00..0.10)
  readonly burst: number;        // 0..1 during explosive radial burst (0.10..0.32)
  readonly hold: number;         // 0..1 during resonant counter-window (0.32..0.68)
  readonly fade: number;         // 0..1 during elastic dissipation (0.68..1.00)
  readonly flashIntensity: number; // Impact clash-bar peak during 0.00..0.18
  readonly crestScale: number;   // Compressed core (0.45) -> snaps to 1.15 -> holds 1.0 -> contracts
  readonly burstScale: number;   // Explosive radial burst reaching 1.20x overshoot!
  readonly sparkSpread: number;  // Radial outward travel for embers/petals/shards
  readonly surge: number;        // 0..1 energetic glow boost
  readonly visibility: number;   // Overall opacity envelope
}

const PARRY_PHASE_SCRATCH: {
  u: number;
  stage: ParryBurstStage;
  flash: number;
  burst: number;
  hold: number;
  fade: number;
  flashIntensity: number;
  crestScale: number;
  burstScale: number;
  sparkSpread: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'flash',
  flash: 0,
  burst: 0,
  hold: 0,
  fade: 0,
  flashIntensity: 0,
  crestScale: 1,
  burstScale: 1,
  sparkSpread: 0,
  surge: 0.5,
  visibility: 1,
};

function evalParryBurstPhase(uRaw: number, t: number, phaseOffset: number): ParryBurstPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const hum = 0.5 + 0.5 * Math.sin(t * 6.4 + phaseOffset);

  if (u < 0.10) {
    const f = u / 0.10;
    const snap = easeOutCubic(f);
    PARRY_PHASE_SCRATCH.u = u;
    PARRY_PHASE_SCRATCH.stage = 'flash';
    PARRY_PHASE_SCRATCH.flash = f;
    PARRY_PHASE_SCRATCH.burst = 0;
    PARRY_PHASE_SCRATCH.hold = 0;
    PARRY_PHASE_SCRATCH.fade = 0;
    PARRY_PHASE_SCRATCH.flashIntensity = Math.sin(clamp(f, 0, 1) * Math.PI * 0.85);
    PARRY_PHASE_SCRATCH.crestScale = lerp(0.38, 0.62, snap);
    PARRY_PHASE_SCRATCH.burstScale = lerp(0.18, 0.42, snap);
    PARRY_PHASE_SCRATCH.sparkSpread = lerp(0.06, 0.24, f);
    PARRY_PHASE_SCRATCH.surge = 0.85 + 0.15 * f;
    PARRY_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.18, f);
  } else if (u < 0.32) {
    const b = (u - 0.10) / 0.22;
    // Explosive 1.20x elastic overshoot!
    const boom = easeOutBack(b, 2.35);
    PARRY_PHASE_SCRATCH.u = u;
    PARRY_PHASE_SCRATCH.stage = 'burst';
    PARRY_PHASE_SCRATCH.flash = 1;
    PARRY_PHASE_SCRATCH.burst = b;
    PARRY_PHASE_SCRATCH.hold = 0;
    PARRY_PHASE_SCRATCH.fade = 0;
    PARRY_PHASE_SCRATCH.flashIntensity = Math.max(0, 1 - smoothstep(0.0, 0.45, b));
    PARRY_PHASE_SCRATCH.crestScale = clamp(lerp(0.62, 1.0, boom), 0.55, 1.16);
    PARRY_PHASE_SCRATCH.burstScale = clamp(lerp(0.42, 1.0, boom), 0.38, 1.22);
    PARRY_PHASE_SCRATCH.sparkSpread = clamp(lerp(0.24, 1.0, boom), 0.20, 1.20);
    PARRY_PHASE_SCRATCH.surge = 1.0 - 0.14 * b;
    PARRY_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.68) {
    const h = (u - 0.32) / 0.36;
    const settle = smoothstep(0, 0.20, h);
    PARRY_PHASE_SCRATCH.u = u;
    PARRY_PHASE_SCRATCH.stage = 'hold';
    PARRY_PHASE_SCRATCH.flash = 1;
    PARRY_PHASE_SCRATCH.burst = 1;
    PARRY_PHASE_SCRATCH.hold = h;
    PARRY_PHASE_SCRATCH.fade = 0;
    PARRY_PHASE_SCRATCH.flashIntensity = 0;
    PARRY_PHASE_SCRATCH.crestScale = lerp(1.06, 1.0, settle) + 0.03 * Math.sin(t * 5.2 + phaseOffset);
    PARRY_PHASE_SCRATCH.burstScale = lerp(1.08, 1.0, settle) + 0.035 * Math.sin(t * 4.6 + phaseOffset);
    PARRY_PHASE_SCRATCH.sparkSpread = lerp(1.05, 1.12, h);
    PARRY_PHASE_SCRATCH.surge = 0.66 + 0.28 * hum;
    PARRY_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const d = (u - 0.68) / 0.32;
    const ease = smoothstep(0, 1, d);
    const vis = 1 - easeOutCubic(d);
    PARRY_PHASE_SCRATCH.u = u;
    PARRY_PHASE_SCRATCH.stage = 'fade';
    PARRY_PHASE_SCRATCH.flash = 1;
    PARRY_PHASE_SCRATCH.burst = 1;
    PARRY_PHASE_SCRATCH.hold = 1;
    PARRY_PHASE_SCRATCH.fade = d;
    PARRY_PHASE_SCRATCH.flashIntensity = 0;
    PARRY_PHASE_SCRATCH.crestScale = lerp(1.0, 0.36, ease);
    PARRY_PHASE_SCRATCH.burstScale = lerp(1.0, 1.16, easeOutCubic(d));
    PARRY_PHASE_SCRATCH.sparkSpread = lerp(1.12, 1.38, easeOutCubic(d));
    PARRY_PHASE_SCRATCH.surge = lerp(0.68, 0.08, ease);
    PARRY_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return PARRY_PHASE_SCRATCH;
}

interface ParryBurstBuildCtx {
  readonly kind: ParryBurstKind;
  readonly spec: ParryBurstSpec;
  readonly crestLayer: THREE.Group;
  readonly shockLayer: THREE.Group;
  readonly sparkLayer: THREE.Group;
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

interface ParryBurstSlot {
  readonly kind: ParryBurstKind;
  readonly spec: ParryBurstSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly burstPivot: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly shockLayer: THREE.Group;
  readonly sparkLayer: THREE.Group;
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
  pitch: number;
  roll: number;
  originY: number;
  stage: ParryBurstStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Subagent 1 Splice: `solar_aegis_clash` & `glacial_mirror_riposte`
// ============================================================================

interface SgParticleSeed {
  readonly baseAngle: number;
  readonly radMult: number;
  readonly zDrift: number;
  readonly swirl: number;
  readonly sizeScale: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
}

const SG_HDR_CAP = 1.68;

const SG_SOLAR_EMBER_SEEDS: readonly SgParticleSeed[] = [
  { baseAngle: 0.14, radMult: 0.96, zDrift: 0.18, swirl: 0.42, sizeScale: 1.12, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 0.62, radMult: 0.84, zDrift: -0.14, swirl: -0.34, sizeScale: 0.92, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 1.18, radMult: 1.00, zDrift: 0.22, swirl: 0.48, sizeScale: 1.05, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 1.72, radMult: 0.88, zDrift: -0.18, swirl: -0.38, sizeScale: 0.86, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 2.24, radMult: 0.98, zDrift: 0.16, swirl: 0.36, sizeScale: 1.16, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 2.79, radMult: 0.82, zDrift: -0.20, swirl: -0.44, sizeScale: 0.90, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 3.31, radMult: 0.95, zDrift: 0.20, swirl: 0.40, sizeScale: 1.08, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 3.85, radMult: 0.86, zDrift: -0.15, swirl: -0.32, sizeScale: 0.84, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 4.38, radMult: 1.00, zDrift: 0.19, swirl: 0.46, sizeScale: 1.14, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 4.92, radMult: 0.85, zDrift: -0.22, swirl: -0.40, sizeScale: 0.94, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 5.44, radMult: 0.94, zDrift: 0.15, swirl: 0.38, sizeScale: 1.02, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
  { baseAngle: 5.96, radMult: 0.89, zDrift: -0.17, swirl: -0.36, sizeScale: 0.88, spinX: 0.0, spinY: 0.0, spinZ: 0.0 },
];

const SG_GLACIAL_DUST_SEEDS: readonly SgParticleSeed[] = [
  { baseAngle: 0.22, radMult: 0.98, zDrift: 0.22, swirl: 0.24, sizeScale: 1.14, spinX: 2.6, spinY: 3.4, spinZ: 1.9 },
  { baseAngle: 0.74, radMult: 0.85, zDrift: -0.18, swirl: -0.20, sizeScale: 0.88, spinX: -3.1, spinY: 2.2, spinZ: -2.4 },
  { baseAngle: 1.28, radMult: 0.96, zDrift: 0.16, swirl: 0.26, sizeScale: 1.04, spinX: 2.2, spinY: -3.6, spinZ: 2.8 },
  { baseAngle: 1.81, radMult: 0.82, zDrift: -0.24, swirl: -0.22, sizeScale: 0.92, spinX: -2.8, spinY: -2.5, spinZ: 3.1 },
  { baseAngle: 2.34, radMult: 1.00, zDrift: 0.20, swirl: 0.18, sizeScale: 1.10, spinX: 3.4, spinY: 2.1, spinZ: -2.2 },
  { baseAngle: 2.86, radMult: 0.88, zDrift: -0.15, swirl: -0.26, sizeScale: 0.86, spinX: -2.4, spinY: 3.5, spinZ: 2.6 },
  { baseAngle: 3.40, radMult: 0.95, zDrift: 0.24, swirl: 0.22, sizeScale: 1.06, spinX: 2.9, spinY: -2.8, spinZ: -3.0 },
  { baseAngle: 3.92, radMult: 0.84, zDrift: -0.19, swirl: -0.18, sizeScale: 0.90, spinX: -3.5, spinY: -2.1, spinZ: 2.3 },
  { baseAngle: 4.46, radMult: 0.99, zDrift: 0.17, swirl: 0.25, sizeScale: 1.12, spinX: 2.5, spinY: 3.1, spinZ: -2.7 },
  { baseAngle: 4.98, radMult: 0.86, zDrift: -0.21, swirl: -0.24, sizeScale: 0.84, spinX: -2.7, spinY: 2.9, spinZ: 3.2 },
  { baseAngle: 5.51, radMult: 0.94, zDrift: 0.19, swirl: 0.20, sizeScale: 1.02, spinX: 3.2, spinY: -3.2, spinZ: -1.8 },
  { baseAngle: 6.04, radMult: 0.90, zDrift: -0.16, swirl: -0.22, sizeScale: 0.94, spinX: -2.1, spinY: -3.4, spinZ: 2.5 },
];

const SG_SOLAR_BUCKLER_RINGS: readonly ParryLoftRing[] = [
  { z: -0.052, rx: 0.22 },
  { z: -0.028, rx: 0.34, ridgeAmp: 0.035, ridgeFreq: 6 },
  { z: 0.002, rx: 0.362, ridgeAmp: 0.045, ridgeFreq: 6 },
  { z: 0.030, rx: 0.315, ridgeAmp: 0.028, ridgeFreq: 6 },
  { z: 0.058, rx: 0.215 },
  { z: 0.094, rx: 0.138, ridgeAmp: 0.045, ridgeFreq: 6 },
  { z: 0.122, rx: 0.048 },
];

const SG_SOLAR_VEIL_RINGS: readonly ParryLoftRing[] = [
  { z: -0.13, rx: 0.26 },
  { z: -0.04, rx: 0.46 },
  { z: 0.06, rx: 0.68 },
  { z: 0.16, rx: 0.84 },
  { z: 0.24, rx: 0.93 },
];

const SG_GLACIAL_MIRROR_RINGS: readonly ParryLoftRing[] = [
  { z: -0.050, rx: 0.20, twist: Math.PI / 6 },
  { z: -0.020, rx: 0.34, twist: Math.PI / 6 },
  { z: 0.006, rx: 0.38, twist: Math.PI / 6, ridgeAmp: 0.03, ridgeFreq: 6 },
  { z: 0.038, rx: 0.305, twist: Math.PI / 6 },
  { z: 0.072, rx: 0.205, twist: Math.PI / 6 },
  { z: 0.106, rx: 0.112, twist: Math.PI / 6 },
  { z: 0.130, rx: 0.018, twist: Math.PI / 6 },
];

const SG_GLACIAL_PETAL_PRISM_RINGS: readonly ParryLoftRing[] = [
  { z: 0.00, rx: 0.018, ry: 0.036 },
  { z: 0.09, rx: 0.034, ry: 0.088 },
  { z: 0.24, rx: 0.032, ry: 0.082 },
  { z: 0.40, rx: 0.022, ry: 0.048 },
  { z: 0.54, rx: 0.005, ry: 0.008 },
];

const SG_GLACIAL_OCTA_RINGS: readonly ParryLoftRing[] = [
  { z: -0.085, rx: 0.004, ry: 0.004 },
  { z: -0.020, rx: 0.038, ry: 0.044 },
  { z: 0.020, rx: 0.042, ry: 0.038 },
  { z: 0.085, rx: 0.004, ry: 0.004 },
];

const SG_GLACIAL_VEIL_RINGS: readonly ParryLoftRing[] = [
  { z: -0.12, rx: 0.25 },
  { z: -0.03, rx: 0.46, ridgeAmp: 0.03, ridgeFreq: 6 },
  { z: 0.06, rx: 0.67, ridgeAmp: 0.04, ridgeFreq: 6 },
  { z: 0.15, rx: 0.82, ridgeAmp: 0.045, ridgeFreq: 6 },
  { z: 0.23, rx: 0.91, ridgeAmp: 0.05, ridgeFreq: 6 },
];

function sgMakeMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  return mesh;
}

function sgMakeGroup(name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  return grp;
}

function buildSolarAegisClashSlot(ctx: ParryBurstBuildCtx): void {
  // --------------------------------------------------------------------------
  // 1. CREST LAYER: Sculpted hexagonal brass parry buckler-crest
  // --------------------------------------------------------------------------
  const crestGroup = sgMakeGroup('sg_solar_crest');
  ctx.crestLayer.add(crestGroup);
  ctx.parts.sgSolarCrest = crestGroup;

  const bucklerGeo = ctx.trackGeo(
    buildParryLoftGeo(SG_SOLAR_BUCKLER_RINGS, 6, 0x7c5018, 0xf0be44, {
      metallicSpec: 0.50,
      aoStrength: 0.30,
      flatFacet: true,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_solar_buckler_body', bucklerGeo, ctx.shadedMat));

  // Recessed dark-ochre inner medallion & boss collar for stark dark-fantasy contrast
  const innerMedallionGeo = ctx.trackGeo(
    buildParryRingGeo(0.145, 0.278, 0.024, 6, {
      zOffset: 0.036,
      bevelRatio: 0.22,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_solar_inner_medallion', innerMedallionGeo, ctx.darkCoreMat));

  const bossCollarGeo = ctx.trackGeo(
    buildParryRingGeo(0.085, 0.132, 0.020, 6, {
      zOffset: 0.088,
      bevelRatio: 0.24,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_solar_boss_collar', bossCollarGeo, ctx.darkCoreMat));

  // Blazing hexagonal golden bezel ring + inner boss halo
  const bezelGeo = ctx.trackGeo(
    buildParryRingGeo(0.28, 0.36, 0.04, 6, {
      zOffset: 0.022,
      bevelRatio: 0.22,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_solar_bezel_ring', bezelGeo, ctx.primaryMat));

  const bossHaloGeo = ctx.trackGeo(
    buildParryRingGeo(0.125, 0.155, 0.020, 6, {
      zOffset: 0.072,
      bevelRatio: 0.20,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_solar_boss_halo', bossHaloGeo, ctx.secondaryMat));

  // 6 raised brass spoke ribs + hex-corner crest teeth
  const spokeGeo = ctx.trackGeo(
    buildParryFinGeo(0.23, 0.024, 0.020, 4, {
      taperStart: 0.42,
      sweepZ: -0.028,
      shade: {
        baseHex: 0x86561b,
        rimHex: 0xf4c652,
        metallicSpec: 0.54,
        aoStrength: 0.26,
      },
    }),
  );
  const prongGeo = ctx.trackGeo(
    buildParryFinGeo(0.10, 0.028, 0.018, 3, {
      taperStart: 0.24,
      shade: {
        baseHex: 0x7c5018,
        rimHex: 0xf0be44,
        metallicSpec: 0.52,
        aoStrength: 0.24,
      },
    }),
  );

  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    const spoke = sgMakeMesh(`sg_solar_spoke_${i}`, spokeGeo, ctx.shadedMat);
    spoke.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.078);
    spoke.rotation.z = a;
    crestGroup.add(spoke);

    const prong = sgMakeMesh(`sg_solar_prong_${i}`, prongGeo, ctx.shadedMat);
    prong.position.set(Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.014);
    prong.rotation.z = a;
    crestGroup.add(prong);
  }

  // --------------------------------------------------------------------------
  // 2. SHOCK LAYER: 8 tapered radial golden shock-lances, twin counter-tilted
  //    beveled shock-rings & grazing-Fresnel blast veil
  // --------------------------------------------------------------------------
  const cardinalBaseGeo = ctx.trackGeo(
    buildParryFinGeo(0.28, 0.054, 0.028, 5, {
      taperStart: 0.36,
      shade: {
        baseHex: 0x7a4d16,
        rimHex: 0xebb944,
        metallicSpec: 0.52,
        aoStrength: 0.28,
      },
    }),
  );
  const cardinalCoreGeo = ctx.trackGeo(
    buildParryFinGeo(0.38, 0.020, 0.030, 5, { taperStart: 0.30 }),
  );
  const cardinalBladeGeo = ctx.trackGeo(
    buildParryFinGeo(0.58, 0.042, 0.018, 6, { taperStart: 0.28, sweepZ: 0.018 }),
  );
  const cardinalTipGeo = ctx.trackGeo(
    buildParryFinGeo(0.30, 0.022, 0.014, 5, { taperStart: 0.20, sweepZ: 0.014 }),
  );

  const interBaseGeo = ctx.trackGeo(
    buildParryFinGeo(0.22, 0.042, 0.024, 5, {
      taperStart: 0.36,
      shade: {
        baseHex: 0x744915,
        rimHex: 0xe6b23c,
        metallicSpec: 0.50,
        aoStrength: 0.28,
      },
    }),
  );
  const interCoreGeo = ctx.trackGeo(
    buildParryFinGeo(0.29, 0.016, 0.026, 4, { taperStart: 0.30 }),
  );
  const interBladeGeo = ctx.trackGeo(
    buildParryFinGeo(0.44, 0.033, 0.015, 6, { taperStart: 0.28, sweepZ: 0.014 }),
  );
  const interTipGeo = ctx.trackGeo(
    buildParryFinGeo(0.24, 0.018, 0.012, 4, { taperStart: 0.20, sweepZ: 0.010 }),
  );

  const lances: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const isCardinal = i % 2 === 0;
    const lanceGroup = sgMakeGroup(`sg_solar_lance_${i}`);

    const baseMesh = sgMakeMesh(
      `sg_solar_lance_base_${i}`,
      isCardinal ? cardinalBaseGeo : interBaseGeo,
      ctx.shadedMat,
    );
    lanceGroup.add(baseMesh);

    const coreMesh = sgMakeMesh(
      `sg_solar_lance_core_${i}`,
      isCardinal ? cardinalCoreGeo : interCoreGeo,
      ctx.darkCoreMat,
    );
    coreMesh.position.x = isCardinal ? 0.05 : 0.04;
    lanceGroup.add(coreMesh);

    const bladeMesh = sgMakeMesh(
      `sg_solar_lance_blade_${i}`,
      isCardinal ? cardinalBladeGeo : interBladeGeo,
      ctx.primaryMat,
    );
    bladeMesh.position.x = isCardinal ? 0.07 : 0.06;
    lanceGroup.add(bladeMesh);

    const tipMesh = sgMakeMesh(
      `sg_solar_lance_tip_${i}`,
      isCardinal ? cardinalTipGeo : interTipGeo,
      ctx.secondaryMat,
    );
    tipMesh.position.x = isCardinal ? 0.46 : 0.33;
    lanceGroup.add(tipMesh);

    lanceGroup.rotation.z = (i * TAU) / 8;
    ctx.shockLayer.add(lanceGroup);
    lances.push(lanceGroup);
  }
  ctx.partLists.sgSolarLances = lances;

  // Twin counter-tilted beveled shock-rings (bronze/gold + dark-ochre inner contrast + HDR edge)
  const shockRingBronzeGeo = ctx.trackGeo(
    buildParryRingGeo(0.76, 0.87, 0.042, 24, {
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x845419,
        rimHex: 0xf4c44e,
        metallicSpec: 0.52,
        aoStrength: 0.26,
      },
    }),
  );
  const shockRingDarkGeo = ctx.trackGeo(
    buildParryRingGeo(0.66, 0.75, 0.032, 24, {
      zOffset: -0.004,
      bevelRatio: 0.18,
    }),
  );
  const shockRingRimGeo = ctx.trackGeo(
    buildParryRingGeo(0.84, 0.90, 0.022, 24, {
      zOffset: 0.012,
      scallopFreq: 8,
      scallopAmp: 0.012,
    }),
  );

  const ringA = sgMakeGroup('sg_solar_ring_a');
  ringA.add(sgMakeMesh('sg_solar_ring_a_bronze', shockRingBronzeGeo, ctx.shadedMat));
  ringA.add(sgMakeMesh('sg_solar_ring_a_dark', shockRingDarkGeo, ctx.darkCoreMat));
  ringA.add(sgMakeMesh('sg_solar_ring_a_rim', shockRingRimGeo, ctx.primaryMat));
  ctx.shockLayer.add(ringA);
  ctx.parts.sgSolarRingA = ringA;

  const ringB = sgMakeGroup('sg_solar_ring_b');
  ringB.add(sgMakeMesh('sg_solar_ring_b_bronze', shockRingBronzeGeo, ctx.shadedMat));
  ringB.add(sgMakeMesh('sg_solar_ring_b_dark', shockRingDarkGeo, ctx.darkCoreMat));
  ringB.add(sgMakeMesh('sg_solar_ring_b_rim', shockRingRimGeo, ctx.secondaryMat));
  ctx.shockLayer.add(ringB);
  ctx.parts.sgSolarRingB = ringB;

  // Subtle grazing-Fresnel radial blast cone (open-ended, low center alpha)
  const veilGeo = ctx.trackGeo(
    buildParryLoftGeo(SG_SOLAR_VEIL_RINGS, 16, 0x805018, 0xf2c248, {
      capFront: false,
      capBack: false,
      bakeColor: false,
    }),
  );
  const veilMesh = sgMakeMesh('sg_solar_veil', veilGeo, ctx.auraMat);
  ctx.shockLayer.add(veilMesh);
  ctx.parts.sgSolarVeil = veilMesh;

  // --------------------------------------------------------------------------
  // 3. SPARK LAYER: 12 crisp warm-gold diamond spark embers
  // --------------------------------------------------------------------------
  const emberGeo = ctx.trackGeo(
    buildParryFinGeo(0.22, 0.020, 0.011, 4, { symmetric: true }),
  );
  const embers: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_EMBER_SEEDS.length; i++) {
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const ember = sgMakeMesh(`sg_solar_ember_${i}`, emberGeo, mat);
    ctx.sparkLayer.add(ember);
    embers.push(ember);
  }
  ctx.partLists.sgSolarEmbers = embers;

  // --------------------------------------------------------------------------
  // 4. FLASH LAYER: Blazing razor-sharp horizontal + subtle cross clash-bar
  // --------------------------------------------------------------------------
  const flashGroup = sgMakeGroup('sg_solar_flash');
  flashGroup.position.z = 0.06;
  ctx.flashLayer.add(flashGroup);
  ctx.parts.sgSolarFlash = flashGroup;

  const mainFlashGeo = ctx.trackGeo(
    buildParryFinGeo(2.35, 0.065, 0.024, 8, { symmetric: true }),
  );
  flashGroup.add(sgMakeMesh('sg_solar_flash_main_bar', mainFlashGeo, ctx.primaryMat));

  const innerFlashGeo = ctx.trackGeo(
    buildParryFinGeo(1.72, 0.036, 0.028, 6, { symmetric: true }),
  );
  flashGroup.add(sgMakeMesh('sg_solar_flash_inner_core', innerFlashGeo, ctx.secondaryMat));

  const crossFlashGeo = ctx.trackGeo(
    buildParryFinGeo(1.16, 0.042, 0.018, 6, { symmetric: true }),
  );
  const crossMesh = sgMakeMesh('sg_solar_flash_cross_bar', crossFlashGeo, ctx.primaryMat);
  crossMesh.rotation.z = Math.PI * 0.5;
  flashGroup.add(crossMesh);

  const glintGeo = ctx.trackGeo(
    buildParryRingGeo(0.10, 0.17, 0.022, 6, { zOffset: 0.02 }),
  );
  flashGroup.add(sgMakeMesh('sg_solar_flash_core_glint', glintGeo, ctx.secondaryMat));
}

function animateSolarAegisClash(
  slot: ParryBurstSlot,
  ph: ParryBurstPhaseState,
  t: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);

  // Material opacity & strictly clamped HDR (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.76 + 0.22 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(
    vis * (0.70 + 0.26 * Math.max(ph.surge, ph.flashIntensity)),
    0,
    0.98,
  );

  const pBoost = 0.84 + 0.18 * ph.surge + 0.08 * ph.flashIntensity;
  setParryHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    SG_HDR_CAP,
  );
  const sBoost = 0.82 + 0.20 * ph.surge + 0.10 * ph.flashIntensity;
  setParryHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    SG_HDR_CAP,
  );

  // 1. Crest Layer: crisp buckler scale + axial snap punch + slow resonant spin during hold
  const cScale = clamp(ph.crestScale, 0.24, 1.16);
  const zPunch = lerp(1.22, 1.0, ph.burst);
  slot.crestLayer.scale.set(cScale, cScale, cScale * zPunch);
  slot.crestLayer.rotation.set(
    0.04 * Math.sin(t * 3.0 + slot.phaseOffset) * ph.hold,
    0.04 * Math.cos(t * 2.6 + slot.phaseOffset) * ph.hold,
    ph.burst * 0.20 + ph.hold * 0.56 + ph.fade * 0.34,
  );

  // 2. Shock Layer: 8 radial shock-lances erupting outward with 1.20x overshoot (max R <= 1.44m)
  const burstNorm = clamp(ph.burstScale / 1.22, 0, 1);
  const lances = slot.partLists.sgSolarLances;
  if (lances) {
    const lanceScaleX = clamp(ph.burstScale, 0.22, 1.20) * (1 - 0.16 * ph.fade);
    const lanceScaleW = lerp(0.55, 1.06, burstNorm) * (1 - 0.32 * ph.fade);
    const rotDrift = 0.08 * ph.hold + 0.12 * ph.fade;
    for (let i = 0; i < lances.length; i++) {
      const lance = lances[i];
      const isCardinal = i % 2 === 0;
      const ang = (i * TAU) / 8 + rotDrift;
      const rOff = (isCardinal ? lerp(0.16, 0.44, burstNorm) : lerp(0.15, 0.39, burstNorm))
        + 0.04 * ph.fade;
      const pulse = 1 + 0.03 * Math.sin(t * 6.2 + i * 0.9 + slot.phaseOffset) * ph.hold;
      lance.position.set(
        Math.cos(ang) * rOff,
        Math.sin(ang) * rOff,
        (isCardinal ? 0.025 : -0.018) * burstNorm,
      );
      lance.rotation.set(0, 0, ang);
      lance.scale.set(lanceScaleX * pulse, lanceScaleW, lanceScaleW);
    }
  }

  // Twin counter-tilted beveled shock-rings (counter-tilted +/-0.34 rad, counter-spinning around Z)
  const ringA = slot.parts.sgSolarRingA;
  const ringB = slot.parts.sgSolarRingB;
  const ringScaleA = clamp(ph.burstScale * (1.06 + 0.13 * ph.fade), 0.24, 1.44);
  const ringScaleB = clamp(ph.burstScale * (1.10 + 0.14 * ph.fade), 0.24, 1.48);
  const tiltAmp = 0.34 * (0.85 + 0.15 * ph.burst);

  if (ringA) {
    ringA.scale.set(ringScaleA, ringScaleA, lerp(0.8, 1.1, burstNorm));
    ringA.rotation.set(
      tiltAmp,
      0.22,
      0.42 * ph.burst + 1.32 * ph.hold + 0.88 * ph.fade + t * 0.24,
    );
  }
  if (ringB) {
    ringB.scale.set(ringScaleB, ringScaleB, lerp(0.8, 1.1, burstNorm));
    ringB.rotation.set(
      -tiltAmp,
      -0.22,
      -(0.48 * ph.burst + 1.46 * ph.hold + 0.98 * ph.fade + t * 0.30),
    );
  }

  // Grazing-Fresnel blast veil
  const veil = slot.parts.sgSolarVeil;
  if (veil) {
    const veilScale = clamp(ph.burstScale * 1.12, 0.20, 1.36);
    veil.scale.set(veilScale, veilScale, clamp(0.45 + 0.65 * ph.burst + 0.20 * ph.fade, 0.3, 1.25));
    veil.rotation.z = 0.35 * ph.hold + 0.40 * ph.fade;
  }

  // 3. Spark Layer: 12 warm-gold embers blasting radially outward along curved trails (max R <= 1.45m)
  const embers = slot.partLists.sgSolarEmbers;
  if (embers) {
    const spreadNorm = clamp(ph.sparkSpread / 1.38, 0, 1);
    const emberVis = smoothstep(0.0, 0.14, ph.sparkSpread) * (1 - 0.88 * ph.fade);
    for (let i = 0; i < embers.length; i++) {
      const ember = embers[i];
      const seed = SG_SOLAR_EMBER_SEEDS[i];
      const r = lerp(0.24, 1.22, spreadNorm) * seed.radMult;
      const ang = seed.baseAngle + seed.swirl * spreadNorm;
      const z = seed.zDrift * spreadNorm;
      ember.position.set(Math.cos(ang) * r, Math.sin(ang) * r, z);
      // Orient diamond streak along curved outward tangent
      const tangentAng = ang + seed.swirl * 0.34;
      ember.rotation.set(0, 0, tangentAng);
      const s = Math.max(0.001, seed.sizeScale * emberVis);
      const streak = 1 + 0.42 * (1 - spreadNorm) * ph.burst;
      ember.scale.set(s * streak, s, s);
      ember.visible = emberVis > 0.01;
    }
  }

  // 4. Flash Layer: blazing horizontal + cross clash-bar peaking during hit-stop (0..0.10)
  const flash = slot.parts.sgSolarFlash;
  const fi = clamp(ph.flashIntensity, 0, 1);
  slot.flashLayer.visible = fi > 0.005;
  if (flash && fi > 0.005) {
    const xStretch = lerp(0.55, 1.20, fi);
    const yStretch = lerp(0.10, 1.14, fi);
    flash.scale.set(xStretch, yStretch, 1.0);
    flash.rotation.z = 0.06 * (1 - fi);
  }
}

function buildGlacialMirrorRiposteSlot(ctx: ParryBurstBuildCtx): void {
  // --------------------------------------------------------------------------
  // 1. CREST LAYER: Faceted hexagonal royal-sapphire ice-mirror crest
  // --------------------------------------------------------------------------
  const crestGroup = sgMakeGroup('sg_glacial_crest');
  ctx.crestLayer.add(crestGroup);
  ctx.parts.sgGlacialCrest = crestGroup;

  const mirrorBodyGeo = ctx.trackGeo(
    buildParryLoftGeo(SG_GLACIAL_MIRROR_RINGS, 6, 0x204672, 0x90dcff, {
      metallicSpec: 0.52,
      aoStrength: 0.26,
      flatFacet: true,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_glacial_mirror_body', mirrorBodyGeo, ctx.shadedMat));

  // Deep midnight-sapphire core hex frame + central crystal core inset
  const coreHexGeo = ctx.trackGeo(
    buildParryRingGeo(0.105, 0.238, 0.022, 6, {
      startAngle: Math.PI / 6,
      zOffset: 0.056,
      bevelRatio: 0.24,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_glacial_core_hex', coreHexGeo, ctx.darkCoreMat));

  const coreInsetGeo = ctx.trackGeo(
    buildParryLoftGeo(
      [
        { z: 0.072, rx: 0.088, twist: Math.PI / 6 },
        { z: 0.112, rx: 0.044, twist: Math.PI / 6 },
        { z: 0.126, rx: 0.010, twist: Math.PI / 6 },
      ],
      6,
      0x10223e,
      0x5098d8,
      { bakeColor: false, flatFacet: true },
    ),
  );
  crestGroup.add(sgMakeMesh('sg_glacial_core_inset', coreInsetGeo, ctx.darkCoreMat));

  // Crisp silver-cyan inner mirror bezel + outer crystalline rim
  const mirrorBezelGeo = ctx.trackGeo(
    buildParryRingGeo(0.24, 0.322, 0.030, 6, {
      startAngle: Math.PI / 6,
      zOffset: 0.042,
      bevelRatio: 0.26,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_glacial_mirror_bezel', mirrorBezelGeo, ctx.primaryMat));

  const outerTrimGeo = ctx.trackGeo(
    buildParryRingGeo(0.352, 0.390, 0.018, 6, {
      startAngle: Math.PI / 6,
      zOffset: 0.014,
      bevelRatio: 0.20,
    }),
  );
  crestGroup.add(sgMakeMesh('sg_glacial_outer_trim', outerTrimGeo, ctx.secondaryMat));

  // 6 crystalline mirror-vein facets radiating from center to hex corners
  const veinGeo = ctx.trackGeo(
    buildParryFinGeo(0.20, 0.012, 0.010, 3, { taperStart: 0.30, sweepZ: -0.022 }),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + Math.PI / 6;
    const vein = sgMakeMesh(`sg_glacial_vein_${i}`, veinGeo, ctx.secondaryMat);
    vein.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.074);
    vein.rotation.z = a;
    crestGroup.add(vein);
  }

  // --------------------------------------------------------------------------
  // 2. SHOCK LAYER: 8 beveled royal-sapphire crystal prism petals, razor
  //    silver-cyan frost shock-ring & grazing-Fresnel cryo shock veil
  // --------------------------------------------------------------------------
  const petalPrismGeo = ctx.trackGeo(
    buildParryLoftGeo(SG_GLACIAL_PETAL_PRISM_RINGS, 4, 0x224a78, 0x98e2ff, {
      metallicSpec: 0.56,
      aoStrength: 0.24,
      flatFacet: true,
    }),
  );
  const petalCoreGeo = ctx.trackGeo(
    buildParryFinGeo(0.36, 0.028, 0.036, 4, { taperStart: 0.34 }),
  );
  const petalTrimGeo = ctx.trackGeo(
    buildParryFinGeo(0.56, 0.046, 0.014, 5, { taperStart: 0.34, sweepZ: 0.022 }),
  );
  const petalTipGeo = ctx.trackGeo(
    buildParryFinGeo(0.26, 0.026, 0.015, 4, { taperStart: 0.22, sweepZ: 0.016 }),
  );

  const petals: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const petalGroup = sgMakeGroup(`sg_glacial_petal_${i}`);

    // Orient flat-faceted crystal prism loft (+Z -> +X) along radial axis
    const prismMesh = sgMakeMesh(`sg_glacial_petal_body_${i}`, petalPrismGeo, ctx.shadedMat);
    prismMesh.rotation.y = Math.PI * 0.5;
    petalGroup.add(prismMesh);

    const coreMesh = sgMakeMesh(`sg_glacial_petal_core_${i}`, petalCoreGeo, ctx.darkCoreMat);
    coreMesh.position.x = 0.06;
    petalGroup.add(coreMesh);

    const trimMesh = sgMakeMesh(`sg_glacial_petal_trim_${i}`, petalTrimGeo, ctx.primaryMat);
    trimMesh.position.x = 0.02;
    petalGroup.add(trimMesh);

    const tipMesh = sgMakeMesh(`sg_glacial_petal_tip_${i}`, petalTipGeo, ctx.secondaryMat);
    tipMesh.position.x = 0.34;
    petalGroup.add(tipMesh);

    petalGroup.rotation.z = (i * TAU) / 8 + Math.PI / 8;
    ctx.shockLayer.add(petalGroup);
    petals.push(petalGroup);
  }
  ctx.partLists.sgGlacialPetals = petals;

  // Razor silver-cyan frost shock-ring + beveled sapphire collar + dark core + hairline
  const shockRingGroup = sgMakeGroup('sg_glacial_shock_ring');
  ctx.shockLayer.add(shockRingGroup);
  ctx.parts.sgGlacialShockRing = shockRingGroup;

  const frostRingGeo = ctx.trackGeo(
    buildParryRingGeo(0.84, 0.94, 0.036, 18, {
      scallopFreq: 6,
      scallopAmp: 0.05,
      bevelRatio: 0.22,
    }),
  );
  shockRingGroup.add(sgMakeMesh('sg_glacial_frost_ring', frostRingGeo, ctx.primaryMat));

  const sapphireCollarGeo = ctx.trackGeo(
    buildParryRingGeo(0.72, 0.83, 0.040, 18, {
      scallopFreq: 6,
      scallopAmp: 0.024,
      zOffset: -0.004,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x204876,
        rimHex: 0x94e0ff,
        metallicSpec: 0.56,
        aoStrength: 0.24,
      },
    }),
  );
  shockRingGroup.add(sgMakeMesh('sg_glacial_sapphire_collar', sapphireCollarGeo, ctx.shadedMat));

  const darkRimGeo = ctx.trackGeo(
    buildParryRingGeo(0.68, 0.725, 0.026, 18, {
      zOffset: -0.006,
      bevelRatio: 0.18,
    }),
  );
  shockRingGroup.add(sgMakeMesh('sg_glacial_dark_collar', darkRimGeo, ctx.darkCoreMat));

  const innerHairlineGeo = ctx.trackGeo(
    buildParryRingGeo(0.66, 0.71, 0.018, 18, {
      zOffset: 0.014,
      scallopFreq: 6,
      scallopAmp: 0.016,
    }),
  );
  shockRingGroup.add(sgMakeMesh('sg_glacial_inner_hairline', innerHairlineGeo, ctx.secondaryMat));

  // Subtle grazing-Fresnel cryo shock veil (open-ended, ZERO fishnet grids)
  const cryoVeilGeo = ctx.trackGeo(
    buildParryLoftGeo(SG_GLACIAL_VEIL_RINGS, 12, 0x204672, 0x90dcff, {
      capFront: false,
      capBack: false,
      bakeColor: false,
    }),
  );
  const cryoVeil = sgMakeMesh('sg_glacial_veil', cryoVeilGeo, ctx.auraMat);
  ctx.shockLayer.add(cryoVeil);
  ctx.parts.sgGlacialVeil = cryoVeil;

  // --------------------------------------------------------------------------
  // 3. SPARK LAYER: 12 crystalline diamond-dust motes (faceted octahedra)
  // --------------------------------------------------------------------------
  const octaShadedGeo = ctx.trackGeo(
    buildParryLoftGeo(SG_GLACIAL_OCTA_RINGS, 4, 0x265488, 0xa2e8ff, {
      metallicSpec: 0.58,
      aoStrength: 0.22,
      flatFacet: true,
    }),
  );
  const octaGlowGeo = ctx.trackGeo(
    buildParryLoftGeo(SG_GLACIAL_OCTA_RINGS, 4, 0x265488, 0xa2e8ff, {
      bakeColor: false,
      flatFacet: true,
    }),
  );

  const dustMotes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_DUST_SEEDS.length; i++) {
    const mode = i % 3;
    const mote =
      mode === 0
        ? sgMakeMesh(`sg_glacial_dust_${i}`, octaShadedGeo, ctx.shadedMat)
        : sgMakeMesh(
            `sg_glacial_dust_${i}`,
            octaGlowGeo,
            mode === 1 ? ctx.primaryMat : ctx.secondaryMat,
          );
    ctx.sparkLayer.add(mote);
    dustMotes.push(mote);
  }
  ctx.partLists.sgGlacialDust = dustMotes;

  // --------------------------------------------------------------------------
  // 4. FLASH LAYER: Razor-sharp silver-cyan mirror-parry flash cross
  // --------------------------------------------------------------------------
  const flashGroup = sgMakeGroup('sg_glacial_flash');
  flashGroup.position.z = 0.06;
  ctx.flashLayer.add(flashGroup);
  ctx.parts.sgGlacialFlash = flashGroup;

  const horizFlashGeo = ctx.trackGeo(
    buildParryFinGeo(2.30, 0.058, 0.022, 8, { symmetric: true }),
  );
  flashGroup.add(sgMakeMesh('sg_glacial_flash_horiz', horizFlashGeo, ctx.primaryMat));

  const vertFlashGeo = ctx.trackGeo(
    buildParryFinGeo(1.68, 0.046, 0.020, 8, { symmetric: true }),
  );
  const vertMesh = sgMakeMesh('sg_glacial_flash_vert', vertFlashGeo, ctx.primaryMat);
  vertMesh.rotation.z = Math.PI * 0.5;
  flashGroup.add(vertMesh);

  const coreBarGeo = ctx.trackGeo(
    buildParryFinGeo(1.62, 0.030, 0.026, 6, { symmetric: true }),
  );
  flashGroup.add(sgMakeMesh('sg_glacial_flash_core', coreBarGeo, ctx.secondaryMat));

  const diagGlintGeo = ctx.trackGeo(
    buildParryFinGeo(1.02, 0.024, 0.016, 4, { symmetric: true }),
  );
  const diagA = sgMakeMesh('sg_glacial_flash_diag_a', diagGlintGeo, ctx.secondaryMat);
  diagA.rotation.z = Math.PI / 3;
  flashGroup.add(diagA);

  const diagB = sgMakeMesh('sg_glacial_flash_diag_b', diagGlintGeo, ctx.secondaryMat);
  diagB.rotation.z = -Math.PI / 3;
  flashGroup.add(diagB);
}

function animateGlacialMirrorRiposte(
  slot: ParryBurstSlot,
  ph: ParryBurstPhaseState,
  t: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);

  // Material opacity & strictly clamped HDR (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.20 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(
    vis * (0.72 + 0.24 * Math.max(ph.surge, ph.flashIntensity)),
    0,
    0.98,
  );

  const pBoost = 0.84 + 0.17 * ph.surge + 0.08 * ph.flashIntensity;
  setParryHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    SG_HDR_CAP,
  );
  const sBoost = 0.82 + 0.19 * ph.surge + 0.10 * ph.flashIntensity;
  setParryHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    SG_HDR_CAP,
  );

  // 1. Crest Layer: crisp sapphire mirror crest with poised crystalline rotation
  const cScale = clamp(ph.crestScale, 0.24, 1.16);
  const zCrisp = lerp(1.18, 1.0, ph.burst);
  slot.crestLayer.scale.set(cScale, cScale, cScale * zCrisp);
  slot.crestLayer.rotation.set(
    0.05 * Math.sin(t * 2.8 + slot.phaseOffset) * ph.hold,
    0.05 * Math.cos(t * 2.4 + slot.phaseOffset) * ph.hold,
    ph.burst * 0.16 + ph.hold * 0.42 + ph.fade * 0.24,
  );

  // 2. Shock Layer: 8 fracturing crystal prism petals tilting crisply in 3D (max R <= 1.44m)
  const burstNorm = clamp(ph.burstScale / 1.22, 0, 1);
  const petals = slot.partLists.sgGlacialPetals;
  if (petals) {
    const petalScale = clamp(ph.burstScale, 0.28, 1.20) * (1 - 0.16 * ph.fade);
    const rotDrift = 0.10 * ph.hold + 0.14 * ph.fade;
    for (let i = 0; i < petals.length; i++) {
      const petal = petals[i];
      const alt = i % 2 === 0 ? 1 : -1;
      const ang = (i * TAU) / 8 + Math.PI / 8 + rotDrift;
      const rOff = lerp(0.24, 0.62, burstNorm) + 0.08 * ph.fade;
      const zOff = alt * (0.055 * ph.burst + 0.025 * ph.hold);
      petal.position.set(Math.cos(ang) * rOff, Math.sin(ang) * rOff, zOff);

      // Crisp 3D crystal fracture tilt around radial/tangential axes
      const pitchTilt = alt * (0.26 * ph.burst + 0.08 * ph.hold + 0.16 * ph.fade);
      const yawTilt = -0.22 * ph.burst - 0.08 * ph.hold + 0.05 * Math.sin(t * 3.6 + i) * ph.hold;
      petal.rotation.order = 'ZYX';
      petal.rotation.set(pitchTilt, yawTilt, ang);
      petal.scale.set(petalScale, petalScale, petalScale);
    }
  }

  // Razor silver-cyan frost shock-ring expanding cleanly perpendicular to clash axis +Z (max R <= 1.44m)
  const shockRing = slot.parts.sgGlacialShockRing;
  if (shockRing) {
    const ringScale = clamp(lerp(0.24, 1.38, burstNorm) * (1 + 0.04 * ph.fade), 0.22, 1.40);
    shockRing.scale.set(ringScale, ringScale, lerp(0.75, 1.08, burstNorm));
    shockRing.rotation.set(
      0,
      0,
      -(0.28 * ph.burst + 0.72 * ph.hold + 0.52 * ph.fade),
    );
  }

  // Grazing-Fresnel cryo shock veil
  const cryoVeil = slot.parts.sgGlacialVeil;
  if (cryoVeil) {
    const veilScale = clamp(ph.burstScale * 1.10, 0.20, 1.36);
    cryoVeil.scale.set(veilScale, veilScale, clamp(0.42 + 0.64 * ph.burst + 0.18 * ph.fade, 0.3, 1.24));
    cryoVeil.rotation.z = -(0.28 * ph.hold + 0.34 * ph.fade);
  }

  // 3. Spark Layer: 12 crystalline diamond-dust motes drifting & tumbling outward (max R <= 1.45m)
  const motes = slot.partLists.sgGlacialDust;
  if (motes) {
    const spreadNorm = clamp(ph.sparkSpread / 1.38, 0, 1);
    const dustVis = smoothstep(0.0, 0.14, ph.sparkSpread) * (1 - 0.86 * ph.fade);
    for (let i = 0; i < motes.length; i++) {
      const mote = motes[i];
      const seed = SG_GLACIAL_DUST_SEEDS[i];
      const r = lerp(0.26, 1.24, spreadNorm) * seed.radMult;
      const ang = seed.baseAngle + seed.swirl * spreadNorm;
      const z = seed.zDrift * spreadNorm;
      mote.position.set(Math.cos(ang) * r, Math.sin(ang) * r, z);
      mote.rotation.set(
        seed.spinX * (t + ph.sparkSpread),
        seed.spinY * (t + ph.sparkSpread),
        seed.spinZ * (t + ph.sparkSpread),
      );
      const s = Math.max(0.001, seed.sizeScale * dustVis);
      mote.scale.set(s, s, s);
      mote.visible = dustVis > 0.01;
    }
  }

  // 4. Flash Layer: razor-sharp silver-cyan mirror-parry flash cross
  const flash = slot.parts.sgGlacialFlash;
  const fi = clamp(ph.flashIntensity, 0, 1);
  slot.flashLayer.visible = fi > 0.005;
  if (flash && fi > 0.005) {
    const stretch = lerp(0.54, 1.20, fi);
    const widthScale = lerp(0.12, 1.12, fi);
    flash.scale.set(stretch, widthScale, 1.0);
    flash.rotation.z = -0.05 * (1 - fi);
  }
}

// ============================================================================
// Archetypes 3 & 4: Tempest Gale Deflect & Nightlord Eclipse Parry (Subagent 2)
// ============================================================================

const TN_TEMPEST_ARC_COUNT = 6;
const TN_TEMPEST_GALE_COUNT = 8;
const TN_NIGHTLORD_TALON_COUNT = 6;
const TN_NIGHTLORD_SPARK_COUNT = 12;

// Deterministic per-arc angular & phase seeds (non-uniform spacing, zero sawtooth!)
const TN_TEMPEST_ARC_ANGLES: readonly number[] = [
  0.08, 1.14, 2.06, 3.19, 4.24, 5.29,
];
const TN_TEMPEST_ARC_REACH: readonly number[] = [
  1.12, 1.05, 1.14, 1.07, 1.13, 1.06,
];
const TN_TEMPEST_ARC_SEEDS: readonly number[] = [
  1.37, 2.91, 4.43, 5.87, 7.19, 8.63,
];
const TN_TEMPEST_ARC_TWIST: readonly number[] = [
  1, -1, 1, -1, 1, -1,
];

// Deterministic gale sliver orbital kinematics (zero per-frame allocations)
const TN_TEMPEST_GALE_ANGLES: readonly number[] = [
  0.18, 0.96, 1.72, 2.54, 3.31, 4.09, 4.88, 5.66,
];
const TN_TEMPEST_GALE_BASE_R: readonly number[] = [
  0.58, 0.72, 0.62, 0.74, 0.60, 0.70, 0.64, 0.73,
];
const TN_TEMPEST_GALE_SPREAD: readonly number[] = [
  0.30, 0.26, 0.32, 0.25, 0.31, 0.27, 0.29, 0.26,
];
const TN_TEMPEST_GALE_Z: readonly number[] = [
  0.07, -0.05, 0.09, -0.07, 0.06, -0.06, 0.08, -0.04,
];
const TN_TEMPEST_GALE_SPEED: readonly number[] = [
  3.6, 2.9, 3.9, 3.1, 3.7, 2.8, 3.5, 3.2,
];

// Deterministic Nightlord fracture splinter kinematics
const TN_NIGHTLORD_SPARK_ANGLES: readonly number[] = [
  0.14, 0.68, 1.21, 1.74, 2.29, 2.81, 3.34, 3.88, 4.39, 4.94, 5.47, 6.01,
];
const TN_NIGHTLORD_SPARK_BASE_R: readonly number[] = [
  0.46, 0.56, 0.44, 0.58, 0.48, 0.54, 0.45, 0.57, 0.47, 0.55, 0.43, 0.56,
];
const TN_NIGHTLORD_SPARK_SPREAD: readonly number[] = [
  0.48, 0.42, 0.51, 0.40, 0.46, 0.44, 0.50, 0.41, 0.47, 0.43, 0.49, 0.42,
];
const TN_NIGHTLORD_SPARK_Z: readonly number[] = [
  0.08, -0.06, 0.10, -0.08, 0.07, -0.05, 0.09, -0.07, 0.06, -0.09, 0.08, -0.04,
];
const TN_NIGHTLORD_SPARK_SPIN: readonly number[] = [
  4.2, -5.1, 3.8, -4.6, 5.4, -3.9, 4.8, -5.3, 3.6, -4.4, 5.0, -4.1,
];

/** Maps XY-plane curve points into the XZ build plane so tube `|tang.y|` stays < 0.25 everywhere. */
function tnToBuildXZ(
  pts: readonly (readonly [number, number, number])[],
): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    out.push([p[0], p[2], -p[1]]);
  }
  return out;
}

/**
 * Builds an organic, non-uniform crackling lightning arc from `rStart` to `rEnd` along local +X.
 * Uses non-uniform station spacing + multi-octave irrational harmonics + asymmetric gale drift
 * so there are ZERO uniform alternating sawtooth zigzags.
 */
function tnBuildOrganicArcCurve(
  rStart: number,
  rEnd: number,
  seed: number,
  swirlDir: number,
): {
  readonly mainPts: [number, number, number][];
  readonly mainRadii: number[];
  readonly corePts: [number, number, number][];
  readonly coreRadii: number[];
  readonly forkPts: [number, number, number][];
  readonly forkRadii: number[];
} {
  const count = 12;
  const mainPts: [number, number, number][] = [];
  const mainRadii: number[] = [];
  const corePts: [number, number, number][] = [];
  const coreRadii: number[] = [];

  for (let i = 0; i < count; i++) {
    const rawF = i / (count - 1);
    // Non-uniform longitudinal spacing (clamped strictly monotonic)
    const warp = i === 0 || i === count - 1
      ? 0
      : 0.026 * Math.sin(rawF * 8.7 + seed * 1.3) + 0.014 * Math.cos(rawF * 15.1 - seed * 0.7);
    const f = clamp(rawF + warp, 0, 1);
    const env = Math.sin(f * Math.PI);

    // Sweeping wind-bent primary bow + organic multi-octave harmonic micro-bends
    const bow = swirlDir * 0.095 * Math.pow(f, 1.25) * (1 - 0.35 * f);
    const h1 = 0.052 * Math.sin(f * 5.31 + seed * 1.73);
    const h2 = 0.027 * Math.sin(f * 11.47 + seed * 3.19 + 0.8);
    const h3 = 0.013 * Math.cos(f * 17.83 - seed * 2.11);
    const y = bow + env * (h1 + h2 + h3);

    const z = env * (0.048 + 0.026 * Math.sin(f * 6.91 + seed * 2.41));
    const rNominal = lerp(rStart, rEnd, f);
    // Guarantee total 3D radius never exceeds rEnd + 0.02m
    const radialScale = Math.hypot(rNominal, y, z) > rEnd + 0.015
      ? (rEnd + 0.015) / Math.hypot(rNominal, y, z)
      : 1.0;

    const px = rNominal * radialScale;
    const py = y * radialScale;
    const pz = z * radialScale;

    const radius = lerp(0.024, 0.0055, Math.pow(f, 0.85)) * (0.86 + 0.24 * Math.sin(f * 9.2 + seed));
    mainPts.push([px, py, pz]);
    mainRadii.push(radius);
    corePts.push([px, py, pz - 0.011]);
    coreRadii.push(Math.max(0.003, radius * 0.48));
  }

  // Secondary organic storm fork branching off mid-arc
  const branchIdx = 5 + (Math.floor(seed * 3) % 2);
  const root = mainPts[branchIdx];
  const forkPts: [number, number, number][] = [];
  const forkRadii: number[] = [];
  const forkDir = -swirlDir;
  const forkSteps = 5;
  for (let j = 0; j < forkSteps; j++) {
    const ff = j / (forkSteps - 1);
    const fx = root[0] + ff * 0.24;
    const fy = root[1] + forkDir * (0.055 * ff + 0.095 * ff * ff) + 0.014 * Math.sin(ff * 7.4 + seed);
    const fz = root[2] + 0.022 * Math.sin(ff * Math.PI) * forkDir;
    const len3 = Math.hypot(fx, fy, fz);
    const clampS = len3 > rEnd ? rEnd / len3 : 1.0;
    forkPts.push([fx * clampS, fy * clampS, fz * clampS]);
    forkRadii.push(lerp(0.013, 0.0035, ff));
  }

  return { mainPts, mainRadii, corePts, coreRadii, forkPts, forkRadii };
}

/** Builds a smooth tangential aerodynamic gale ribbon curve centered on local +X. */
function tnBuildGaleRibbonGeo(
  span: number,
  arch: number,
  radius: number,
  trackGeo: ParryBurstBuildCtx['trackGeo'],
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const f = i / (steps - 1);
    const x = lerp(-span * 0.5, span * 0.5, f);
    const archEnv = Math.sin(f * Math.PI);
    const y = arch * (archEnv - 0.5);
    const z = 0.014 * Math.sin(f * TAU);
    pts.push([x, y, z]);
    radii.push(Math.max(0.003, radius * Math.pow(archEnv, 0.72)));
  }
  return trackGeo(buildParryTubeGeo(pts, radii, 4, { aspect: 2.35 }));
}

// ============================================================================
// Archetype 3: `tempest_gale_deflect`
// ============================================================================

function buildTempestGaleDeflectSlot(ctx: ParryBurstBuildCtx): void {
  const {
    crestLayer,
    shockLayer,
    sparkLayer,
    flashLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  } = ctx;

  // --- 1. Crest Layer: Dark-Steel & Bronze Vortex Hub ---
  const hubGroup = new THREE.Group();
  hubGroup.name = 'tn_tempest_hub';
  crestLayer.add(hubGroup);
  parts.tnTempestHub = hubGroup;

  const hubBodyRings: ParryLoftRing[] = [
    { z: -0.125, rx: 0.16, twist: -0.18 },
    { z: -0.078, rx: 0.30, twist: -0.09, ridgeAmp: 0.055, ridgeFreq: 8 },
    { z: -0.015, rx: 0.355, twist: 0.0, ridgeAmp: 0.065, ridgeFreq: 8 },
    { z: 0.038, rx: 0.325, twist: 0.08, ridgeAmp: 0.055, ridgeFreq: 8 },
    { z: 0.082, rx: 0.255, twist: 0.15 },
    { z: 0.105, rx: 0.215, twist: 0.18 },
  ];
  const hubBodyMesh = new THREE.Mesh(
    trackGeo(
      buildParryLoftGeo(hubBodyRings, 8, 0x2c3c56, 0x86c8f6, {
        flatFacet: true,
        aoStrength: 0.30,
        metallicSpec: 0.48,
      }),
    ),
    shadedMat,
  );
  hubBodyMesh.name = 'tn_tempest_hub_body';
  hubGroup.add(hubBodyMesh);

  // Recessed dark-indigo storm-eye core
  const coreRings: ParryLoftRing[] = [
    { z: -0.06, rx: 0.20 },
    { z: 0.02, rx: 0.22 },
    { z: 0.092, rx: 0.185 },
    { z: 0.116, rx: 0.09 },
  ];
  const hubCoreMesh = new THREE.Mesh(
    trackGeo(buildParryLoftGeo(coreRings, 12, 0x0b1224, 0x1d3560, { bakeColor: false })),
    darkCoreMat,
  );
  hubCoreMesh.name = 'tn_tempest_hub_core';
  hubGroup.add(hubCoreMesh);

  // Blazing electric-cyan turbine iris ring
  const hubIrisMesh = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.185, 0.245, 0.030, 16, {
        scallopFreq: 8,
        scallopAmp: 0.014,
        zOffset: 0.088,
      }),
    ),
    primaryMat,
  );
  hubIrisMesh.name = 'tn_tempest_hub_iris';
  hubGroup.add(hubIrisMesh);

  // Central gold storm-dynamo eye pin
  const eyePinRings: ParryLoftRing[] = [
    { z: 0.06, rx: 0.045 },
    { z: 0.105, rx: 0.072 },
    { z: 0.138, rx: 0.024 },
  ];
  const eyePinMesh = new THREE.Mesh(
    trackGeo(buildParryLoftGeo(eyePinRings, 8, 0xd8a842, 0xffe488, { bakeColor: false })),
    secondaryMat,
  );
  eyePinMesh.name = 'tn_tempest_hub_dynamo_eye';
  hubGroup.add(eyePinMesh);

  // Inner spinning turbine impeller vanes
  const vanesGroup = new THREE.Group();
  vanesGroup.name = 'tn_tempest_hub_vanes';
  vanesGroup.position.z = 0.072;
  hubGroup.add(vanesGroup);
  parts.tnTempestVanes = vanesGroup;

  const vaneGeo = trackGeo(
    buildParryFinGeo(0.18, 0.024, 0.014, 4, {
      archY: 0.026,
      sweepZ: 0.018,
      taperStart: 0.35,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const vane = new THREE.Mesh(vaneGeo, primaryMat);
    vane.name = `tn_tempest_hub_vane_${i}`;
    vane.rotation.z = (i * TAU) / 4 + 0.35;
    vane.position.set(Math.cos(vane.rotation.z) * 0.06, Math.sin(vane.rotation.z) * 0.06, 0);
    vanesGroup.add(vane);
  }

  // 4 sculpted bronze stator lugs arrayed diagonally around the vortex hub
  const statorLugGeo = trackGeo(
    buildParryFinGeo(0.21, 0.056, 0.042, 5, {
      archY: 0.012,
      sweepZ: 0.022,
      taperStart: 0.42,
      shade: { baseHex: 0x644c24, rimHex: 0xd8a842, metallicSpec: 0.48, aoStrength: 0.26 },
    }),
  );
  const statorPinGeo = trackGeo(
    buildParryFinGeo(0.10, 0.016, 0.016, 4, { symmetric: true }),
  );
  for (let i = 0; i < 4; i++) {
    const lugAngle = (i * TAU) / 4 + Math.PI * 0.25;
    const lugPivot = new THREE.Group();
    lugPivot.name = `tn_tempest_stator_lug_${i}`;
    lugPivot.rotation.z = lugAngle;

    const lugMesh = new THREE.Mesh(statorLugGeo, shadedMat);
    lugMesh.name = `tn_tempest_stator_lug_body_${i}`;
    lugMesh.position.set(0.27, 0, -0.005);
    lugPivot.add(lugMesh);

    const lugCrest = new THREE.Mesh(statorPinGeo, secondaryMat);
    lugCrest.name = `tn_tempest_stator_lug_crest_${i}`;
    lugCrest.position.set(0.36, 0, 0.028);
    lugPivot.add(lugCrest);

    hubGroup.add(lugPivot);
  }

  // --- 2. Shock Layer: Twin Counter-Spinning Storm-Compass Rings + 6 Organic Arcs + Gale Veil ---
  const outerRingGroup = new THREE.Group();
  outerRingGroup.name = 'tn_tempest_ring_outer';
  shockLayer.add(outerRingGroup);
  parts.tnTempestRingOuter = outerRingGroup;

  const outerSteelMesh = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.84, 0.96, 0.044, 24, {
        scallopFreq: 8,
        scallopAmp: 0.035,
        shade: { baseHex: 0x344662, rimHex: 0x8cc8f4, metallicSpec: 0.44, aoStrength: 0.26 },
      }),
    ),
    shadedMat,
  );
  outerSteelMesh.name = 'tn_tempest_ring_outer_steel';
  outerRingGroup.add(outerSteelMesh);

  const outerCyanRimMesh = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.945, 0.985, 0.022, 24, {
        scallopFreq: 8,
        scallopAmp: 0.035,
        zOffset: 0.014,
      }),
    ),
    primaryMat,
  );
  outerCyanRimMesh.name = 'tn_tempest_ring_outer_cyan_rim';
  outerRingGroup.add(outerCyanRimMesh);

  const outerDarkInnerMesh = new THREE.Mesh(
    trackGeo(buildParryRingGeo(0.81, 0.848, 0.028, 24, { zOffset: -0.008 })),
    darkCoreMat,
  );
  outerDarkInnerMesh.name = 'tn_tempest_ring_outer_dark_bezel';
  outerRingGroup.add(outerDarkInnerMesh);

  // 8 directional storm-compass ticks around outer ring (max radius <= 1.08m)
  const outerTickGeo = trackGeo(
    buildParryFinGeo(0.11, 0.022, 0.016, 4, {
      taperStart: 0.3,
      shade: { baseHex: 0x344662, rimHex: 0x8cc8f4, metallicSpec: 0.46 },
    }),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    const tick = new THREE.Mesh(outerTickGeo, i % 2 === 0 ? primaryMat : shadedMat);
    tick.name = `tn_tempest_outer_tick_${i}`;
    tick.rotation.z = a;
    tick.position.set(Math.cos(a) * 0.955, Math.sin(a) * 0.955, 0.008);
    outerRingGroup.add(tick);
  }

  // Inner counter-spinning bronze storm-compass ring
  const innerRingGroup = new THREE.Group();
  innerRingGroup.name = 'tn_tempest_ring_inner';
  shockLayer.add(innerRingGroup);
  parts.tnTempestRingInner = innerRingGroup;

  const innerBronzeMesh = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.56, 0.68, 0.040, 24, {
        scallopFreq: 4,
        scallopAmp: 0.022,
        shade: { baseHex: 0x624a22, rimHex: 0xdca840, metallicSpec: 0.46, aoStrength: 0.25 },
      }),
    ),
    shadedMat,
  );
  innerBronzeMesh.name = 'tn_tempest_ring_inner_bronze';
  innerRingGroup.add(innerBronzeMesh);

  const innerGoldRimMesh = new THREE.Mesh(
    trackGeo(buildParryRingGeo(0.542, 0.576, 0.024, 24, { zOffset: 0.015 })),
    secondaryMat,
  );
  innerGoldRimMesh.name = 'tn_tempest_ring_inner_gold_rim';
  innerRingGroup.add(innerGoldRimMesh);

  const innerDarkBezelMesh = new THREE.Mesh(
    trackGeo(buildParryRingGeo(0.672, 0.706, 0.022, 24, { zOffset: -0.009 })),
    darkCoreMat,
  );
  innerDarkBezelMesh.name = 'tn_tempest_ring_inner_dark_bezel';
  innerRingGroup.add(innerDarkBezelMesh);

  // 4 Cardinal compass notches bridging between inner & outer rings
  const notchBodyGeo = trackGeo(
    buildParryFinGeo(0.165, 0.036, 0.024, 5, {
      taperStart: 0.38,
      shade: { baseHex: 0x644c24, rimHex: 0xd8a842, metallicSpec: 0.48 },
    }),
  );
  const notchTipGeo = trackGeo(
    buildParryFinGeo(0.085, 0.016, 0.014, 3, { taperStart: 0.25 }),
  );
  for (let i = 0; i < 4; i++) {
    const ca = (i * TAU) / 4;
    const notchPivot = new THREE.Group();
    notchPivot.name = `tn_tempest_compass_notch_${i}`;
    notchPivot.rotation.z = ca;

    const nBody = new THREE.Mesh(notchBodyGeo, shadedMat);
    nBody.name = `tn_tempest_compass_notch_body_${i}`;
    nBody.position.set(0.625, 0, 0.008);
    notchPivot.add(nBody);

    const nTip = new THREE.Mesh(notchTipGeo, secondaryMat);
    nTip.name = `tn_tempest_compass_notch_tip_${i}`;
    nTip.position.set(0.715, 0, 0.022);
    notchPivot.add(nTip);

    innerRingGroup.add(notchPivot);
  }

  // 6 Organic non-uniform cobalt-gold crackling lightning arcs
  const arcList: THREE.Object3D[] = [];
  partLists.tnTempestArcs = arcList;

  for (let i = 0; i < TN_TEMPEST_ARC_COUNT; i++) {
    const arcGroup = new THREE.Group();
    arcGroup.name = `tn_tempest_arc_${i}`;
    arcGroup.rotation.z = TN_TEMPEST_ARC_ANGLES[i];

    const curve = tnBuildOrganicArcCurve(
      0.34,
      TN_TEMPEST_ARC_REACH[i],
      TN_TEMPEST_ARC_SEEDS[i],
      TN_TEMPEST_ARC_TWIST[i],
    );
    const isCyan = i % 2 === 0;

    const mainMesh = new THREE.Mesh(
      trackGeo(buildParryTubeGeo(curve.mainPts, curve.mainRadii, 5)),
      isCyan ? primaryMat : secondaryMat,
    );
    mainMesh.name = `tn_tempest_arc_bolt_${i}`;
    arcGroup.add(mainMesh);

    const coreMesh = new THREE.Mesh(
      trackGeo(buildParryTubeGeo(curve.corePts, curve.coreRadii, 4)),
      darkCoreMat,
    );
    coreMesh.name = `tn_tempest_arc_core_${i}`;
    arcGroup.add(coreMesh);

    const forkMesh = new THREE.Mesh(
      trackGeo(buildParryTubeGeo(curve.forkPts, curve.forkRadii, 4)),
      isCyan ? secondaryMat : primaryMat,
    );
    forkMesh.name = `tn_tempest_arc_fork_${i}`;
    arcGroup.add(forkMesh);

    shockLayer.add(arcGroup);
    arcList.push(arcGroup);
  }

  // Subtle grazing-Fresnel gale funnel collar (open-ended, auraMat)
  const veilRings: ParryLoftRing[] = [
    { z: -0.20, rx: 0.44, twist: 0.0 },
    { z: -0.10, rx: 0.64, twist: 0.22 },
    { z: 0.0, rx: 0.84, twist: 0.44 },
    { z: 0.10, rx: 0.96, twist: 0.66 },
    { z: 0.19, rx: 1.04, twist: 0.86 },
  ];
  const veilMesh = new THREE.Mesh(
    trackGeo(
      buildParryLoftGeo(veilRings, 24, 0x162646, 0x4ca8f0, {
        capFront: false,
        capBack: false,
        bakeColor: false,
      }),
    ),
    auraMat,
  );
  veilMesh.name = 'tn_tempest_veil';
  shockLayer.add(veilMesh);
  parts.tnTempestVeil = veilMesh;

  // --- 3. Spark Layer: 8 Swept Aerodynamic Cyan-Gold Gale Slivers ---
  const galeList: THREE.Object3D[] = [];
  partLists.tnTempestGales = galeList;

  const ribbonLongGeo = tnBuildGaleRibbonGeo(0.32, 0.044, 0.015, trackGeo);
  const ribbonShortGeo = tnBuildGaleRibbonGeo(0.24, 0.036, 0.013, trackGeo);
  const bladeGeo = trackGeo(
    buildParryFinGeo(0.26, 0.028, 0.012, 5, {
      symmetric: true,
      archY: 0.028,
      sweepZ: 0.016,
    }),
  );
  const bladeSpineGeo = trackGeo(
    buildParryFinGeo(0.20, 0.011, 0.016, 4, { symmetric: true, archY: 0.024 }),
  );

  for (let i = 0; i < TN_TEMPEST_GALE_COUNT; i++) {
    const galeGroup = new THREE.Group();
    galeGroup.name = `tn_tempest_gale_${i}`;

    const useGold = i % 3 === 1;
    const mat = useGold ? secondaryMat : primaryMat;

    if (i % 2 === 0) {
      const rib = new THREE.Mesh(i % 4 === 0 ? ribbonLongGeo : ribbonShortGeo, mat);
      rib.name = `tn_tempest_gale_ribbon_${i}`;
      galeGroup.add(rib);
    } else {
      const blade = new THREE.Mesh(bladeGeo, mat);
      blade.name = `tn_tempest_gale_blade_${i}`;
      galeGroup.add(blade);

      const spine = new THREE.Mesh(bladeSpineGeo, darkCoreMat);
      spine.name = `tn_tempest_gale_spine_${i}`;
      spine.position.z = -0.008;
      galeGroup.add(spine);
    }

    sparkLayer.add(galeGroup);
    galeList.push(galeGroup);
  }

  // --- 4. Flash Layer: High-Velocity Thunderclap Clash-Bar ---
  const flashGroup = new THREE.Group();
  flashGroup.name = 'tn_tempest_flash';
  flashLayer.add(flashGroup);
  parts.tnTempestFlash = flashGroup;

  const mainFlashMesh = new THREE.Mesh(
    trackGeo(buildParryFinGeo(2.35, 0.062, 0.024, 8, { symmetric: true })),
    primaryMat,
  );
  mainFlashMesh.name = 'tn_tempest_flash_cyan_bar';
  flashGroup.add(mainFlashMesh);

  const goldFlashMesh = new THREE.Mesh(
    trackGeo(buildParryFinGeo(1.94, 0.030, 0.028, 8, { symmetric: true })),
    secondaryMat,
  );
  goldFlashMesh.name = 'tn_tempest_flash_gold_core';
  goldFlashMesh.position.z = 0.014;
  flashGroup.add(goldFlashMesh);

  const crossFlashMesh = new THREE.Mesh(
    trackGeo(buildParryFinGeo(1.08, 0.032, 0.018, 6, { symmetric: true })),
    primaryMat,
  );
  crossFlashMesh.name = 'tn_tempest_flash_cross_glint';
  crossFlashMesh.rotation.z = 0.76;
  crossFlashMesh.position.z = 0.018;
  flashGroup.add(crossFlashMesh);
}

function animateTempestGaleDeflect(slot: ParryBurstSlot, ph: ParryBurstPhaseState, t: number): void {
  const vis = ph.visibility;
  const surge = ph.surge;
  const phaseOff = slot.phaseOffset;

  // Modulate HDR channels strictly clamped <= 1.68
  const pGain = 0.78 + 0.24 * surge + 0.16 * ph.flashIntensity;
  const sGain = 0.76 + 0.26 * surge + 0.18 * ph.flashIntensity;
  setParryHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.68,
  );
  setParryHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.68,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.12 * surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.84 + 0.14 * surge), 0, 0.98);

  // Crest Layer: Vortex hub snaps forward with rotational recoil + fast inner impeller
  const hs = ph.crestScale;
  slot.crestLayer.scale.set(hs, hs, hs * (0.88 + 0.24 * ph.burst));
  const hub = slot.parts.tnTempestHub;
  if (hub) {
    hub.scale.setScalar(1.0);
    hub.rotation.z = t * 1.45 + phaseOff * 0.5 + ph.burst * 0.65;
    hub.position.z = 0.04 * ph.flashIntensity - 0.03 * ph.fade;
  }
  const vanes = slot.parts.tnTempestVanes;
  if (vanes) {
    vanes.rotation.z = -t * 7.8 - phaseOff;
  }

  // Shock Layer: Counter-spinning beveled storm-compass rings with 1.20x burst overshoot
  const bs = clamp(ph.burstScale, 0.18, 1.22);
  const outerRing = slot.parts.tnTempestRingOuter;
  if (outerRing) {
    outerRing.scale.set(bs, bs, 0.85 + 0.25 * bs);
    outerRing.rotation.z = t * 2.65 + phaseOff + ph.burst * 1.1;
    outerRing.rotation.x = 0.08 * Math.sin(t * 3.4 + phaseOff);
    outerRing.rotation.y = 0.06 * Math.cos(t * 2.8 + phaseOff);
  }

  const innerRing = slot.parts.tnTempestRingInner;
  if (innerRing) {
    const innerS = clamp(lerp(ph.crestScale, bs, 0.65), 0.22, 1.20);
    innerRing.scale.set(innerS, innerS, 0.88 + 0.22 * innerS);
    innerRing.rotation.z = -t * 4.15 - phaseOff - ph.burst * 1.6;
    innerRing.rotation.x = -0.09 * Math.cos(t * 3.9 + phaseOff);
    innerRing.rotation.y = 0.07 * Math.sin(t * 3.1 + phaseOff);
  }

  // 6 Organic crackling cobalt-gold lightning arcs snapping radially outward
  const arcs = slot.partLists.tnTempestArcs;
  if (arcs) {
    const arcActive = ph.u > 0.03;
    const baseArcScale = clamp(bs * (0.94 + 0.06 * surge), 0.22, 1.21);
    for (let i = 0; i < arcs.length; i++) {
      const arc = arcs[i];
      arc.visible = arcActive && vis > 0.02;
      const seed = TN_TEMPEST_ARC_SEEDS[i] ?? 1.0;
      const crackle = 0.5 + 0.5 * Math.sin(t * 22.0 + seed * 3.7 + phaseOff);
      const radialS = clamp(baseArcScale * (0.92 + 0.08 * crackle), 0.20, 1.21);
      const thickS = 0.72 + 0.42 * crackle * (0.6 + 0.4 * surge);
      arc.scale.set(radialS, thickS, thickS);
      arc.rotation.z =
        (TN_TEMPEST_ARC_ANGLES[i] ?? 0) +
        t * 0.75 * (TN_TEMPEST_ARC_TWIST[i] ?? 1) +
        0.045 * Math.sin(t * 14.0 + seed);
    }
  }

  // Grazing-Fresnel gale funnel veil
  const veil = slot.parts.tnTempestVeil;
  if (veil) {
    const vs = clamp(bs * 0.98, 0.22, 1.20);
    veil.scale.set(vs, vs, 0.78 + 0.35 * ph.burst);
    veil.rotation.z = t * 1.9 + phaseOff;
  }

  // Spark Layer: 8 aerodynamic gale slivers whipping tangentially around parry ring
  const gales = slot.partLists.tnTempestGales;
  if (gales) {
    const spread = ph.sparkSpread;
    const sliverVis = vis > 0.02;
    for (let i = 0; i < gales.length; i++) {
      const g = gales[i];
      g.visible = sliverVis;
      const baseA = TN_TEMPEST_GALE_ANGLES[i] ?? 0;
      const spd = TN_TEMPEST_GALE_SPEED[i] ?? 3.2;
      const orbA = baseA + t * spd + ph.burst * 1.45 + ph.fade * 1.2;
      const r = clamp(
        (TN_TEMPEST_GALE_BASE_R[i] ?? 0.64) + (TN_TEMPEST_GALE_SPREAD[i] ?? 0.28) * spread,
        0.30,
        1.19,
      );
      const z = (TN_TEMPEST_GALE_Z[i] ?? 0) * (0.6 + 0.5 * ph.burst) + 0.03 * Math.sin(t * 5.4 + i);
      g.position.set(Math.cos(orbA) * r, Math.sin(orbA) * r, z);
      g.rotation.set(
        0.22 * Math.sin(t * 4.2 + i * 1.3),
        0.18 * Math.cos(t * 3.7 + i * 0.9),
        orbA + Math.PI * 0.5,
      );
      const sEnv = clamp((0.52 + 0.54 * smoothstep(0.0, 0.26, ph.u)) * (1 - 0.52 * ph.fade), 0.16, 1.05);
      g.scale.set(sEnv * (0.95 + 0.15 * surge), sEnv, sEnv);
    }
  }

  // Flash Layer: Thunderclap clash-bar snap during 0.00..0.20
  const flash = slot.parts.tnTempestFlash;
  if (flash) {
    const fi = ph.flashIntensity;
    slot.flashLayer.visible = fi > 0.006;
    if (fi > 0.006) {
      const sx = clamp(lerp(0.42, 1.20, easeOutCubic(fi)), 0.35, 1.21);
      const sy = clamp(lerp(0.18, 1.24, fi), 0.15, 1.26);
      flash.scale.set(sx, sy, 1.0);
      flash.rotation.z = -0.14 + 0.18 * (1 - fi);
      flash.position.z = 0.085;
    }
  }
}

// ============================================================================
// Archetype 4: `nightlord_eclipse_parry`
// ============================================================================

function buildNightlordEclipseParrySlot(ctx: ParryBurstBuildCtx): void {
  const {
    crestLayer,
    shockLayer,
    sparkLayer,
    flashLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  } = ctx;

  // --- 1. Crest Layer: Dark-Sun Eclipse Disc + Searing Golden Clash-Bar ---
  const discGroup = new THREE.Group();
  discGroup.name = 'tn_nightlord_disc';
  crestLayer.add(discGroup);
  parts.tnNightlordDisc = discGroup;

  // Centered pitch-obsidian dark-sun core disc (24 sides, rx = 0.42)
  const eclipseCoreRings: ParryLoftRing[] = [
    { z: -0.048, rx: 0.31 },
    { z: -0.022, rx: 0.405 },
    { z: 0.0, rx: 0.422 },
    { z: 0.022, rx: 0.405 },
    { z: 0.048, rx: 0.31 },
  ];
  const coreDiscMesh = new THREE.Mesh(
    trackGeo(buildParryLoftGeo(eclipseCoreRings, 24, 0x090512, 0x1a0e2e, { bakeColor: false })),
    darkCoreMat,
  );
  coreDiscMesh.name = 'tn_nightlord_disc_core';
  discGroup.add(coreDiscMesh);

  // Sculpted beveled volcanic-obsidian outer frame around the dark sun
  const outerFrameMesh = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.42, 0.525, 0.050, 24, {
        scallopFreq: 6,
        scallopAmp: 0.022,
        shade: { baseHex: 0x1a1226, rimHex: 0x8448d8, metallicSpec: 0.48, aoStrength: 0.30 },
      }),
    ),
    shadedMat,
  );
  outerFrameMesh.name = 'tn_nightlord_disc_frame';
  discGroup.add(outerFrameMesh);

  // 6 beveled volcanic-obsidian eclipse crown barbs anchored to the disc frame
  const barbGeo = trackGeo(
    buildParryFinGeo(0.115, 0.028, 0.020, 4, {
      taperStart: 0.30,
      shade: { baseHex: 0x1a1226, rimHex: 0x8448d8, metallicSpec: 0.50 },
    }),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + Math.PI / 6;
    const barb = new THREE.Mesh(barbGeo, shadedMat);
    barb.name = `tn_nightlord_frame_barb_${i}`;
    barb.rotation.z = a;
    barb.position.set(Math.cos(a) * 0.495, Math.sin(a) * 0.495, 0.006);
    discGroup.add(barb);
  }

  // Razor-sharp antique-gold solar eclipse hairline corona ring (0.41..0.46)
  const coronaRingMesh = new THREE.Mesh(
    trackGeo(buildParryRingGeo(0.41, 0.46, 0.032, 24, { zOffset: 0.026 })),
    secondaryMat,
  );
  coronaRingMesh.name = 'tn_nightlord_disc_corona';
  discGroup.add(coronaRingMesh);

  // Subtle asymmetric royal-amethyst eclipse prominence crescent
  const crescentMesh = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.452, 0.486, 0.020, 20, {
        startAngle: -0.55,
        arcAngle: Math.PI * 1.18,
        zOffset: 0.018,
      }),
    ),
    primaryMat,
  );
  crescentMesh.name = 'tn_nightlord_disc_crescent';
  discGroup.add(crescentMesh);

  // Searing golden horizontal/diagonal clash-bar slicing boldly across the dark sun
  const clashBarGroup = new THREE.Group();
  clashBarGroup.name = 'tn_nightlord_clash_bar';
  clashBarGroup.rotation.z = -0.16;
  crestLayer.add(clashBarGroup);
  parts.tnNightlordClashBar = clashBarGroup;

  const clashGoldBar = new THREE.Mesh(
    trackGeo(buildParryFinGeo(1.75, 0.056, 0.028, 10, { symmetric: true })),
    secondaryMat,
  );
  clashGoldBar.name = 'tn_nightlord_clash_bar_gold';
  clashGoldBar.position.z = 0.062;
  clashBarGroup.add(clashGoldBar);

  const clashAmethystSpine = new THREE.Mesh(
    trackGeo(buildParryFinGeo(1.86, 0.028, 0.020, 10, { symmetric: true })),
    primaryMat,
  );
  clashAmethystSpine.name = 'tn_nightlord_clash_bar_amethyst';
  clashAmethystSpine.position.z = 0.044;
  clashBarGroup.add(clashAmethystSpine);

  const clashDarkSlit = new THREE.Mesh(
    trackGeo(buildParryFinGeo(1.18, 0.010, 0.018, 6, { symmetric: true })),
    darkCoreMat,
  );
  clashDarkSlit.name = 'tn_nightlord_clash_bar_slit';
  clashDarkSlit.position.z = 0.082;
  clashBarGroup.add(clashDarkSlit);

  // --- 2. Shock Layer: 6 Inward-Curving Gilded Obsidian Talons + Shock-Star Corona + Aura ---
  const talonList: THREE.Object3D[] = [];
  partLists.tnNightlordTalons = talonList;

  // Build talon curves in the XZ plane (rotated +90 deg X via clawHolder) so |tang.y| < 0.25 everywhere!
  const talonBodyRaw: readonly (readonly [number, number, number])[] = [
    [0.46, -0.06, -0.022],
    [0.62, -0.04, 0.008],
    [0.78, 0.01, 0.032],
    [0.91, 0.11, 0.042],
    [0.95, 0.24, 0.036],
    [0.90, 0.37, 0.022],
    [0.80, 0.47, 0.006],
    [0.68, 0.52, -0.008],
  ];
  const talonBodyRadii: readonly number[] = [
    0.036, 0.048, 0.052, 0.046, 0.038, 0.028, 0.017, 0.005,
  ];
  const talonGoldRaw: readonly (readonly [number, number, number])[] = [
    [0.48, -0.02, 0.002],
    [0.61, 0.01, 0.026],
    [0.75, 0.06, 0.044],
    [0.86, 0.15, 0.050],
    [0.89, 0.26, 0.044],
    [0.84, 0.37, 0.030],
    [0.75, 0.45, 0.014],
    [0.66, 0.49, 0.002],
  ];
  const talonGoldRadii: readonly number[] = [
    0.014, 0.017, 0.018, 0.016, 0.014, 0.011, 0.008, 0.0035,
  ];
  const talonAmethystRaw: readonly (readonly [number, number, number])[] = [
    [0.82, 0.01, 0.022],
    [0.95, 0.12, 0.032],
    [0.985, 0.25, 0.026],
    [0.93, 0.38, 0.014],
    [0.82, 0.48, 0.002],
    [0.69, 0.535, -0.006],
  ];
  const talonAmethystRadii: readonly number[] = [
    0.011, 0.015, 0.015, 0.012, 0.009, 0.0035,
  ];

  const talonBodyGeo = trackGeo(
    buildParryTubeGeo(tnToBuildXZ(talonBodyRaw), talonBodyRadii, 5, {
      aspect: 1.28,
      shade: { baseHex: 0x1a1226, rimHex: 0x884ce0, metallicSpec: 0.48, aoStrength: 0.28 },
    }),
  );
  const talonGoldGeo = trackGeo(
    buildParryTubeGeo(tnToBuildXZ(talonGoldRaw), talonGoldRadii, 4, {
      aspect: 1.18,
    }),
  );
  const talonAmethystGeo = trackGeo(
    buildParryTubeGeo(tnToBuildXZ(talonAmethystRaw), talonAmethystRadii, 4, {
      aspect: 1.15,
    }),
  );

  for (let i = 0; i < TN_NIGHTLORD_TALON_COUNT; i++) {
    const talonPivot = new THREE.Group();
    talonPivot.name = `tn_nightlord_talon_${i}`;
    talonPivot.rotation.z = (i * TAU) / TN_NIGHTLORD_TALON_COUNT;

    const clawHolder = new THREE.Group();
    clawHolder.name = `tn_nightlord_talon_holder_${i}`;
    clawHolder.rotation.x = Math.PI * 0.5;
    talonPivot.add(clawHolder);

    const bodyMesh = new THREE.Mesh(talonBodyGeo, shadedMat);
    bodyMesh.name = `tn_nightlord_talon_obsidian_${i}`;
    clawHolder.add(bodyMesh);

    const goldRidge = new THREE.Mesh(talonGoldGeo, secondaryMat);
    goldRidge.name = `tn_nightlord_talon_gold_ridge_${i}`;
    clawHolder.add(goldRidge);

    const tipEdge = new THREE.Mesh(talonAmethystGeo, primaryMat);
    tipEdge.name = `tn_nightlord_talon_amethyst_tip_${i}`;
    clawHolder.add(tipEdge);

    shockLayer.add(talonPivot);
    talonList.push(talonPivot);
  }

  // Crisp crimson-amethyst + antique-gold shock-star corona
  const shockStarGroup = new THREE.Group();
  shockStarGroup.name = 'tn_nightlord_shock_star';
  shockLayer.add(shockStarGroup);
  parts.tnNightlordShockStar = shockStarGroup;

  const starOuterAmethyst = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.84, 0.96, 0.038, 24, {
        scallopFreq: 6,
        scallopAmp: 0.11,
        innerScallopAmp: 0.03,
      }),
    ),
    primaryMat,
  );
  starOuterAmethyst.name = 'tn_nightlord_shock_star_amethyst';
  shockStarGroup.add(starOuterAmethyst);

  const starDarkContrast = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.66, 0.82, 0.032, 24, {
        scallopFreq: 6,
        scallopAmp: 0.035,
        zOffset: -0.012,
      }),
    ),
    darkCoreMat,
  );
  starDarkContrast.name = 'tn_nightlord_shock_star_obsidian';
  shockStarGroup.add(starDarkContrast);

  const starInnerGold = new THREE.Mesh(
    trackGeo(
      buildParryRingGeo(0.58, 0.66, 0.030, 24, {
        scallopFreq: 6,
        scallopAmp: 0.044,
        zOffset: 0.014,
      }),
    ),
    secondaryMat,
  );
  starInnerGold.name = 'tn_nightlord_shock_star_gold';
  shockStarGroup.add(starInnerGold);

  // Subtle grazing-Fresnel eclipse aura halo (open-ended, auraMat)
  const auraRings: ParryLoftRing[] = [
    { z: -0.18, rx: 0.52, twist: 0.0 },
    { z: -0.08, rx: 0.78, twist: 0.18 },
    { z: 0.01, rx: 0.98, twist: 0.36 },
    { z: 0.09, rx: 0.94, twist: 0.52 },
    { z: 0.16, rx: 0.84, twist: 0.68 },
  ];
  const eclipseAuraMesh = new THREE.Mesh(
    trackGeo(
      buildParryLoftGeo(auraRings, 24, 0x160826, 0x9040e6, {
        capFront: false,
        capBack: false,
        bakeColor: false,
      }),
    ),
    auraMat,
  );
  eclipseAuraMesh.name = 'tn_nightlord_aura';
  shockLayer.add(eclipseAuraMesh);
  parts.tnNightlordAura = eclipseAuraMesh;

  // --- 3. Spark Layer: 12 Tumbling Obsidian-Gold Fracture Splinters & Ash Embers ---
  const sparkList: THREE.Object3D[] = [];
  partLists.tnNightlordSparks = sparkList;

  const obsidianShardRings: ParryLoftRing[] = [
    { z: -0.085, rx: 0.008 },
    { z: -0.025, rx: 0.036, ry: 0.022 },
    { z: 0.030, rx: 0.028, ry: 0.018 },
    { z: 0.085, rx: 0.006 },
  ];
  const obsidianShardGeo = trackGeo(
    buildParryLoftGeo(obsidianShardRings, 5, 0x1a1226, 0x8448d8, {
      flatFacet: true,
      metallicSpec: 0.48,
      aoStrength: 0.25,
    }),
  );
  const goldEmberGeo = trackGeo(
    buildParryFinGeo(0.175, 0.024, 0.014, 4, { symmetric: true }),
  );
  const amethystCinderGeo = trackGeo(
    buildParryFinGeo(0.145, 0.022, 0.012, 4, { symmetric: true }),
  );

  for (let i = 0; i < TN_NIGHTLORD_SPARK_COUNT; i++) {
    const mod = i % 3;
    const geo = mod === 0 ? obsidianShardGeo : mod === 1 ? goldEmberGeo : amethystCinderGeo;
    const mat = mod === 0 ? shadedMat : mod === 1 ? secondaryMat : primaryMat;
    const spark = new THREE.Mesh(geo, mat);
    spark.name = `tn_nightlord_spark_${i}`;
    sparkLayer.add(spark);
    sparkList.push(spark);
  }

  // --- 4. Flash Layer: Blazing Nightreign Destined-Gold & Amethyst Posture-Shatter Bar ---
  const flashGroup = new THREE.Group();
  flashGroup.name = 'tn_nightlord_flash';
  flashLayer.add(flashGroup);
  parts.tnNightlordFlash = flashGroup;

  const goldShatterBar = new THREE.Mesh(
    trackGeo(buildParryFinGeo(2.40, 0.068, 0.026, 8, { symmetric: true })),
    secondaryMat,
  );
  goldShatterBar.name = 'tn_nightlord_flash_gold_bar';
  goldShatterBar.position.z = 0.014;
  flashGroup.add(goldShatterBar);

  const amethystHaloBar = new THREE.Mesh(
    trackGeo(buildParryFinGeo(2.24, 0.094, 0.018, 8, { symmetric: true })),
    primaryMat,
  );
  amethystHaloBar.name = 'tn_nightlord_flash_amethyst_rim';
  amethystHaloBar.position.z = -0.008;
  flashGroup.add(amethystHaloBar);

  const crossShatterBar = new THREE.Mesh(
    trackGeo(buildParryFinGeo(1.14, 0.036, 0.018, 6, { symmetric: true })),
    secondaryMat,
  );
  crossShatterBar.name = 'tn_nightlord_flash_cross_shatter';
  crossShatterBar.rotation.z = 1.06;
  crossShatterBar.position.z = 0.020;
  flashGroup.add(crossShatterBar);
}

function animateNightlordEclipseParry(
  slot: ParryBurstSlot,
  ph: ParryBurstPhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const surge = ph.surge;
  const phaseOff = slot.phaseOffset;

  // Modulate HDR channels strictly clamped <= 1.68
  const pGain = 0.80 + 0.24 * surge + 0.14 * ph.flashIntensity;
  const sGain = 0.82 + 0.22 * surge + 0.16 * ph.flashIntensity;
  setParryHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.68,
  );
  setParryHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.68,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.12 * surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.88 + 0.10 * surge), 0, 0.98);

  // Crest Layer: Dark-sun eclipse disc breathes menacingly while clash-bar cleaves across it
  const ds = ph.crestScale;
  slot.crestLayer.scale.set(ds, ds, ds * (0.90 + 0.20 * ph.burst));
  const disc = slot.parts.tnNightlordDisc;
  if (disc) {
    disc.scale.setScalar(1.0);
    disc.rotation.z = -t * 0.55 + phaseOff * 0.3;
    disc.position.z = 0.03 * ph.flashIntensity;
  }

  const clashBar = slot.parts.tnNightlordClashBar;
  if (clashBar) {
    const barReach = clamp(
      lerp(0.82, 1.12, easeOutCubic(Math.min(1, ph.u / 0.24))) * (1 - 0.30 * ph.fade),
      0.45,
      1.12,
    );
    const barThick = clamp(
      (0.85 + 0.50 * ph.flashIntensity + 0.16 * surge) * (1 - 0.35 * ph.fade),
      0.24,
      1.35,
    );
    clashBar.scale.set(barReach, barThick, 1.0);
    clashBar.rotation.z = -0.16 + 0.05 * Math.sin(t * 4.2 + phaseOff);
  }

  // Shock Layer: 6 gilded obsidian talons blast radially outward on burst with 1.20x overshoot recoil
  const bs = clamp(ph.burstScale, 0.18, 1.22);
  const talons = slot.partLists.tnNightlordTalons;
  if (talons) {
    const radialKick = clamp(lerp(-0.06, 0.26, bs / 1.22) + 0.04 * ph.fade, -0.08, 0.28);
    const talonS = clamp((0.36 + 0.62 * bs) * (1 - 0.34 * ph.fade), 0.32, 1.14);
    const spinBase = t * 0.88 + ph.burst * 0.52 + phaseOff * 0.4;
    for (let i = 0; i < talons.length; i++) {
      const talon = talons[i];
      const baseA = (i * TAU) / TN_NIGHTLORD_TALON_COUNT + spinBase;
      const sway = 0.04 * Math.sin(t * 4.6 + i * 1.15);
      const a = baseA + sway;
      talon.position.set(Math.cos(a) * radialKick, Math.sin(a) * radialKick, 0.025 * ph.burst);
      talon.rotation.set(
        0.10 * Math.sin(t * 3.2 + i),
        -0.08 * Math.cos(t * 2.9 + i),
        a + 0.12 * (1 - ph.burst),
      );
      talon.scale.setScalar(talonS);
    }
  }

  // Crisp crimson-amethyst & gold shock-star corona expanding cleanly with 1.20x overshoot
  const shockStar = slot.parts.tnNightlordShockStar;
  if (shockStar) {
    shockStar.scale.set(bs, bs, 0.86 + 0.24 * bs);
    shockStar.rotation.z = -t * 1.35 - ph.burst * 0.72 + phaseOff;
    shockStar.rotation.x = 0.07 * Math.sin(t * 2.9 + phaseOff);
    shockStar.rotation.y = 0.07 * Math.cos(t * 2.5 + phaseOff);
  }

  // Grazing-Fresnel eclipse aura halo
  const aura = slot.parts.tnNightlordAura;
  if (aura) {
    const as = clamp(bs * 1.02, 0.22, 1.21);
    aura.scale.set(as, as, 0.80 + 0.32 * ph.burst);
    aura.rotation.z = t * 1.15 + phaseOff;
  }

  // Spark Layer: 12 tumbling obsidian-gold fracture splinters & ash embers
  const sparks = slot.partLists.tnNightlordSparks;
  if (sparks) {
    const spread = ph.sparkSpread;
    const sparkVis = vis > 0.02;
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      sp.visible = sparkVis;
      const baseA = TN_NIGHTLORD_SPARK_ANGLES[i] ?? 0;
      const driftA = baseA + 0.34 * ph.burst + 0.26 * ph.fade + 0.14 * Math.sin(t * 2.4 + i);
      const r = clamp(
        (TN_NIGHTLORD_SPARK_BASE_R[i] ?? 0.50) + (TN_NIGHTLORD_SPARK_SPREAD[i] ?? 0.44) * spread,
        0.24,
        1.28,
      );
      const z = (TN_NIGHTLORD_SPARK_Z[i] ?? 0) * (0.5 + 0.7 * spread) + 0.03 * Math.cos(t * 4.5 + i);
      sp.position.set(Math.cos(driftA) * r, Math.sin(driftA) * r, z);
      const spin = TN_NIGHTLORD_SPARK_SPIN[i] ?? 4.0;
      sp.rotation.set(t * spin * 0.7 + i, t * spin * 0.55 + i * 0.7, driftA + t * spin * 0.35);
      const ss = clamp((0.55 + 0.50 * smoothstep(0.0, 0.22, ph.u)) * (1 - 0.54 * ph.fade), 0.14, 1.05);
      sp.scale.setScalar(ss);
    }
  }

  // Flash Layer: Blazing destined-gold & amethyst posture-shatter impact bar
  const flash = slot.parts.tnNightlordFlash;
  if (flash) {
    const fi = ph.flashIntensity;
    slot.flashLayer.visible = fi > 0.006;
    if (fi > 0.006) {
      const sx = clamp(lerp(0.46, 1.18, easeOutCubic(fi)), 0.38, 1.19);
      const sy = clamp(lerp(0.20, 1.28, fi), 0.16, 1.30);
      flash.scale.set(sx, sy, 1.0);
      flash.rotation.z = -0.16 + 0.10 * (1 - fi);
      flash.position.z = 0.095;
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildParrySlotInternal(kind: ParryBurstKind, slotIndex: number): ParryBurstSlot {
  const spec = SPEC_BY_KIND.get(kind) ?? PARRY_BURST_SPECS[0];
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

  const auraMat = createParryAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `parry_burst_${kind}_${slotIndex}`;
  root.visible = false;

  const burstPivot = new THREE.Group();
  burstPivot.name = `parry_burst_pivot_${kind}_${slotIndex}`;
  burstPivot.rotation.order = 'YXZ';
  root.add(burstPivot);

  const crestLayer = new THREE.Group();
  crestLayer.name = `parry_burst_crest_${kind}_${slotIndex}`;
  burstPivot.add(crestLayer);

  const shockLayer = new THREE.Group();
  shockLayer.name = `parry_burst_shock_${kind}_${slotIndex}`;
  burstPivot.add(shockLayer);

  const sparkLayer = new THREE.Group();
  sparkLayer.name = `parry_burst_sparks_${kind}_${slotIndex}`;
  burstPivot.add(sparkLayer);

  const flashLayer = new THREE.Group();
  flashLayer.name = `parry_burst_flash_${kind}_${slotIndex}`;
  burstPivot.add(flashLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: ParryBurstBuildCtx = {
    kind,
    spec,
    crestLayer,
    shockLayer,
    sparkLayer,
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

  if (kind === 'solar_aegis_clash') {
    buildSolarAegisClashSlot(ctx);
  } else if (kind === 'glacial_mirror_riposte') {
    buildGlacialMirrorRiposteSlot(ctx);
  } else if (kind === 'tempest_gale_deflect') {
    buildTempestGaleDeflectSlot(ctx);
  } else {
    buildNightlordEclipseParrySlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    burstPivot,
    crestLayer,
    shockLayer,
    sparkLayer,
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
    pitch: 0,
    roll: spec.defaultRoll,
    originY: 0,
    stage: 'flash',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.51,
  };
}

function animateParrySlot(slot: ParryBurstSlot, ph: ParryBurstPhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.88, 0, 0.92);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  // Guarantee minY >= 0.01m for ANY yaw/pitch/roll & scale even when spawned at y = 0!
  const minCenterY = slot.spec.hoverHeight * s;
  const localHoverY = Math.max(0, minCenterY - slot.originY);
  slot.burstPivot.position.set(0, localHoverY, 0);
  slot.burstPivot.scale.setScalar(s);
  slot.burstPivot.rotation.set(slot.pitch, slot.yaw, slot.roll);

  if (slot.kind === 'solar_aegis_clash') {
    animateSolarAegisClash(slot, ph, t);
  } else if (slot.kind === 'glacial_mirror_riposte') {
    animateGlacialMirrorRiposte(slot, ph, t);
  } else if (slot.kind === 'tempest_gale_deflect') {
    animateTempestGaleDeflect(slot, ph, t);
  } else {
    animateNightlordEclipseParry(slot, ph, t);
  }
}

/**
 * Builds a standalone sculpted 3D perfect-parry burst model posed at peak burst apex (`u = 0.24`)
 * for codex previews, studio inspection, or direct scene mounting.
 */
export function createParryBurstModel(kind: ParryBurstKind): ParryBurstModel {
  const safeKind: ParryBurstKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_aegis_clash';
  const slot = buildParrySlotInternal(safeKind, 0);
  slot.root.visible = true;
  slot.active = true;
  slot.originY = 0;
  const ph = evalParryBurstPhase(0.24, 1.15, 0);
  animateParrySlot(slot, ph, 1.15);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    burstPivot: slot.burstPivot,
    crestLayer: slot.crestLayer,
    shockLayer: slot.shockLayer,
    sparkLayer: slot.sparkLayer,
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

function extractVec3(v: ParryBurstVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/**
 * Extracts exact YXZ `(yaw, pitch)` from scalar yaw or 3D forward vector so local +Z aligns
 * strictly along `forward` with 0.00 deg drift across arbitrary yaw/pitch/roll.
 */
function extractAimAngles(
  forwardOrYaw: ParryBurstAimInput | null | undefined,
  pitchOverride?: number,
): [number, number] {
  if (typeof forwardOrYaw === 'number') {
    const yaw = safeNum(forwardOrYaw, 0);
    const pitch = clamp(safeNum(pitchOverride, 0), -1.45, 1.45);
    return [yaw, pitch];
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, fy, fz] = extractVec3(forwardOrYaw);
    const lenSq = fx * fx + fy * fy + fz * fz;
    if (lenSq > 1e-8) {
      const horiz = Math.hypot(fx, fz);
      const yaw = horiz > 1e-6 ? Math.atan2(fx, fz) : 0;
      const pitch = clamp(-Math.atan2(fy, horiz), -1.45, 1.45);
      return [yaw, pitch];
    }
  }
  return [0, clamp(safeNum(pitchOverride, 0), -1.45, 1.45)];
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Perfect-Parry Counter-Clash Shockwave Bursts.
 */
export class ParryBurstVfxView {
  public readonly group: THREE.Group;
  private readonly slots: ParryBurstSlot[] = [];
  private readonly poolsByKind: Record<ParryBurstKind, ParryBurstSlot[]>;
  private readonly instanceCache: ParryBurstInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'parry_burst_vfx_root';

    this.poolsByKind = {
      solar_aegis_clash: [],
      glacial_mirror_riposte: [],
      tempest_gale_deflect: [],
      nightlord_eclipse_parry: [],
    };

    for (let k = 0; k < PARRY_BURST_KINDS.length; k++) {
      const kind = PARRY_BURST_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < PARRY_BURST_POOL_PER_KIND; i++) {
        const slot = buildParrySlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a perfect-parry clash burst at `origin` aimed along `forwardOrYaw`.
   * Sanitizes every numeric parameter so NaN/Infinity inputs never produce non-finite transforms.
   */
  public spawn(
    kind: ParryBurstKind,
    origin: ParryBurstVec3Like,
    forwardOrYaw?: ParryBurstAimInput,
    opts?: ParryBurstSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: ParryBurstKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_aegis_clash';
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

    const [ox, oy, oz] = extractVec3(origin);
    const [yaw, pitch] = extractAimAngles(forwardOrYaw, opts?.pitch);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.25, 20.0);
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
    chosen.pitch = pitch;
    chosen.roll = roll;
    chosen.originY = Math.max(0, oy);
    chosen.root.position.set(ox, Math.max(0, oy), oz);
    chosen.root.visible = true;

    const ph = evalParryBurstPhase(initProg, this.simTime, chosen.phaseOffset);
    animateParrySlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active parry counter-clash bursts with zero per-frame heap allocations. */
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
      const ph = evalParryBurstPhase(u, t, slot.phaseOffset);
      animateParrySlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly ParryBurstInstance[] {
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
        pitch: s.pitch,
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
      s.stage = 'flash';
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
