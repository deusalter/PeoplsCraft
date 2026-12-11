/**
 * Sculpted 3D Dimensional Rift-Tear Spatial Slash Combat VFX (Milestone B33).
 *
 * Four iconic mid-air spatial reality-tear archetypes:
 *   1. `solar_corona_rent`        — Jagged obsidian-rimmed golden spatial fissure, starry ember interior, peeling molten-gold shards, corona wisps & flash cut-line
 *   2. `glacial_mirror_fracture`  — Shattered crystalline mirror-dimension pane, 8 outward-peeling sapphire prism shards, frosted bevel rims & midnight-frost starry core
 *   3. `tempest_void_slipstream`  — Twisted slate-and-bronze dimensional vortex lips, swirling storm-eye core, organic non-uniform braided arc filaments & wind streamers
 *   4. `nightlord_destined_fissure` — Colossal pitch-obsidian & eclipse-gold reality-cleave fissure, cosmic starfield-void interior, jagged obsidian teeth & fractured eclipse ring-halves
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (THREE.NormalBlending exclusively on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= RIFT_TEAR_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.635
 *   - Crisp organic shaders ONLY (parallax cosmic starfield-void interior + grazing-Fresnel low center alpha ~0.12 unidirectional streams;
 *     ZERO diamond fishnet grids, ZERO crossing-sine waffle/polka-dots, ZERO uniform alternating sawtooth zigzags)
 *   - Exact YXZ aim alignment (0.00 deg drift across yaw/pitch/roll) & strict ground clearance (minY >= 0.01 across u in [0, 1])
 *   - Zero-allocation 12-slot pool (3 x 4) with full NaN/Infinity input sanitization and 0 unnamed nodes
 */

import * as THREE from 'three';

export const RIFT_TEAR_KINDS = [
  'solar_corona_rent',
  'glacial_mirror_fracture',
  'tempest_void_slipstream',
  'nightlord_destined_fissure',
] as const;

export type RiftTearKind = (typeof RIFT_TEAR_KINDS)[number];
export type RiftTearStage = 'cut' | 'snap' | 'open' | 'seal';

export const RIFT_TEAR_MAX_HDR = 1.80;
export const RIFT_TEAR_POOL_PER_KIND = 3;
export const RIFT_TEAR_POOL_SIZE = RIFT_TEAR_KINDS.length * RIFT_TEAR_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface RiftTearSpec {
  readonly key: RiftTearKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly defaultRoll: number;        // Diagonal slash cant around local +Z (radians)
  readonly hoverHeight: number;        // Minimum mid-air center elevation above y=0 (keeps minY >= 0.01m)
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly voidDeepRgb: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.70 so ACES Filmic preserves deep color saturation with 0% clipped white)
export const RIFT_TEAR_SPECS: readonly RiftTearSpec[] = [
  {
    key: 'solar_corona_rent',
    label: 'Solar Corona Rent',
    subtitle: 'Jagged Obsidian-Gold Fissure, Starry Ember Void, Peeling Shards & Flash Cut',
    defaultDuration: 2.65,
    defaultScale: 1.0,
    defaultRoll: 0.36,
    hoverHeight: 1.82,
    patternKind: 0.0,
    primaryHdr: [1.62, 0.98, 0.16],
    secondaryHdr: [1.54, 0.44, 0.10],
    voidDeepRgb: [0.068, 0.022, 0.008],
    auraCoreRgb: [0.11, 0.038, 0.008],
    darkCoreRgb: [0.044, 0.018, 0.008],
  },
  {
    key: 'glacial_mirror_fracture',
    label: 'Glacial Mirror Fracture',
    subtitle: 'Shattered Sapphire Mirror Pane, 8 Peeling Prism Shards & Midnight-Frost Core',
    defaultDuration: 2.80,
    defaultScale: 1.0,
    defaultRoll: -0.24,
    hoverHeight: 1.85,
    patternKind: 1.0,
    primaryHdr: [0.24, 1.24, 1.66],
    secondaryHdr: [0.46, 1.42, 1.56],
    voidDeepRgb: [0.014, 0.036, 0.092],
    auraCoreRgb: [0.018, 0.056, 0.148],
    darkCoreRgb: [0.014, 0.032, 0.082],
  },
  {
    key: 'tempest_void_slipstream',
    label: 'Tempest Void Slipstream',
    subtitle: 'Twisted Slate-Bronze Vortex Lips, Storm-Eye Core, Braided Arcs & Wind Ribbons',
    defaultDuration: 2.55,
    defaultScale: 1.0,
    defaultRoll: 0.28,
    hoverHeight: 1.84,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.26, 1.66],
    secondaryHdr: [1.48, 1.04, 0.18],
    voidDeepRgb: [0.016, 0.028, 0.082],
    auraCoreRgb: [0.020, 0.036, 0.135],
    darkCoreRgb: [0.016, 0.024, 0.072],
  },
  {
    key: 'nightlord_destined_fissure',
    label: 'Nightlord Destined Fissure',
    subtitle: 'Colossal Obsidian-Gold Cleave, Cosmic Starfield Void, Teeth & Eclipse Rings',
    defaultDuration: 2.95,
    defaultScale: 1.0,
    defaultRoll: 1.18, // Dramatic steep vertical-diagonal Nightreign cleave!
    hoverHeight: 1.92,
    patternKind: 3.0,
    primaryHdr: [0.82, 0.18, 1.48],
    secondaryHdr: [1.52, 0.96, 0.18],
    voidDeepRgb: [0.016, 0.006, 0.038],
    auraCoreRgb: [0.024, 0.008, 0.056],
    darkCoreRgb: [0.012, 0.005, 0.026],
  },
];

const SPEC_BY_KIND = new Map<RiftTearKind, RiftTearSpec>(
  RIFT_TEAR_SPECS.map((s) => [s.key, s]),
);

export type RiftTearVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type RiftTearAimInput = number | RiftTearVec3Like;

export interface RiftTearSpawnOpts {
  readonly scale?: number;
  readonly duration?: number;
  readonly roll?: number;            // Slash cant angle around local +Z (radians)
  readonly pitch?: number;           // Optional explicit pitch override when forwardOrYaw is a number
  readonly colorHex?: number;
  readonly initialProgress?: number; // uNorm in [0..0.999]
  readonly uNorm?: number;           // Alias for initialProgress
}

export interface RiftTearInstance {
  readonly id: number;
  readonly kind: RiftTearKind;
  readonly stage: RiftTearStage;
  readonly progress: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly active: boolean;
}

export interface RiftTearModel {
  readonly kind: RiftTearKind;
  readonly spec: RiftTearSpec;
  readonly root: THREE.Group;
  readonly tearPivot: THREE.Group;
  readonly interiorLayer: THREE.Group;
  readonly lipLayer: THREE.Group;
  readonly shardLayer: THREE.Group;
  readonly flashLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly voidMat: THREE.ShaderMaterial;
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

/** Sets an HDR color while strictly clamping every channel to <= RIFT_TEAR_MAX_HDR (1.80). */
function setRiftHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.72,
): void {
  const cap = Math.min(safeNum(maxCap, 1.72), RIFT_TEAR_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface RiftBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const RIFT_KEY_DIR = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const RIFT_FILL_DIR = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
const RIFT_VIEW_DIR = new THREE.Vector3(0.32, 0.48, 0.82).normalize();
const RIFT_HALF_VEC = new THREE.Vector3().addVectors(RIFT_KEY_DIR, RIFT_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.635 on EVERY vertex so world-space
 * upward-facing facets never exceed 0.65 linear luminance under any yaw/pitch/roll orientation.
 */
function bakeRiftSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: RiftBakeOpts,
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
  const metallicSpec = opts.metallicSpec ?? 0.38;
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

    const keyDot = Math.max(0, nx * RIFT_KEY_DIR.x + ny * RIFT_KEY_DIR.y + nz * RIFT_KEY_DIR.z);
    const fillDot = Math.max(0, nx * RIFT_FILL_DIR.x + ny * RIFT_FILL_DIR.y + nz * RIFT_FILL_DIR.z);
    const hemi = 0.28 + 0.30 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * RIFT_VIEW_DIR.x + ny * RIFT_VIEW_DIR.y + nz * RIFT_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.54;

    const ndh = Math.max(0, nx * RIFT_HALF_VEC.x + ny * RIFT_HALF_VEC.y + nz * RIFT_HALF_VEC.z);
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

/** Deterministic jagged organic profile helper for realistic asymmetric reality-tear edges. */
function riftJaggedEdgeOffset(f: number, jagAmp: number, seed: number): number {
  if (jagAmp <= 0) return 0;
  const env = Math.sin(clamp(f, 0, 1) * Math.PI);
  const w1 = Math.sin(f * 13.7 + seed) * 0.52;
  const w2 = Math.cos(f * 27.3 - seed * 1.4) * 0.31;
  const w3 = Math.sin(f * 43.1 + seed * 2.1) * 0.17;
  return (w1 + w2 + w3) * jagAmp * env;
}

/**
 * Builds a jagged lenticular / diamond-slit 3D spatial tear aperture in the local XY plane
 * (`X` along the slash length `-halfLen..+halfLen`, `Y` across the tear opening `-halfWidth..+halfWidth`,
 * `Z` subtle cupped depth) with clean UVs (`u = 0..1` along slash, `v = 0..1` across opening) for `voidMat`.
 */
function buildRiftApertureGeo(
  halfLen: number,
  halfWidth: number,
  steps = 24,
  opts?: {
    readonly jagAmp?: number;
    readonly seed?: number;
    readonly curveY?: number;
    readonly cupDepth?: number;
    readonly diamondSharpness?: number;
  },
): THREE.BufferGeometry {
  const n = Math.max(8, Math.floor(steps));
  const jag = opts?.jagAmp ?? 0.045;
  const seed = opts?.seed ?? 1.2;
  const curveY = opts?.curveY ?? 0.0;
  const cup = opts?.cupDepth ?? 0.06;
  const sharp = opts?.diamondSharpness ?? 1.15;

  const vRows = 4; // 0: bottom lip, 1: lower mid, 2: center spine, 3: upper mid, 4: top lip
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = lerp(-halfLen, halfLen, u);
    const env = Math.pow(Math.sin(u * Math.PI), sharp);
    const spineY = curveY * Math.sin(u * Math.PI);
    const topY = spineY + halfWidth * env + riftJaggedEdgeOffset(u, jag, seed);
    const botY = spineY - halfWidth * env + riftJaggedEdgeOffset(u, jag, seed + 4.7);

    for (let r = 0; r <= vRows; r++) {
      const v = r / vRows;
      const y = lerp(botY, topY, v);
      const centerFactor = 1 - Math.abs(v - 0.5) * 2;
      const z = -cup * centerFactor * env;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = vRows + 1;
  for (let i = 0; i < n; i++) {
    const colA = i * stride;
    const colB = (i + 1) * stride;
    for (let r = 0; r < vRows; r++) {
      const a = colA + r;
      const b = colA + r + 1;
      const c = colB + r;
      const d = colB + r + 1;
      indices.push(a, c, b, b, c, d);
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
 * Builds a sculpted beveled jagged lip band hugging either the upper (`side = +1`) or lower (`side = -1`)
 * edge of a spatial tear aperture, with volumetric bevel depth along Z for crisp 3/4 silhouette read.
 */
function buildRiftLipGeo(
  halfLen: number,
  halfWidth: number,
  rimWidth: number,
  depth: number,
  side: 1 | -1,
  steps = 24,
  opts?: {
    readonly jagAmp?: number;
    readonly seed?: number;
    readonly curveY?: number;
    readonly diamondSharpness?: number;
    readonly zOffset?: number;
    readonly shade?: RiftBakeOpts;
  },
): THREE.BufferGeometry {
  const n = Math.max(8, Math.floor(steps));
  const jag = opts?.jagAmp ?? 0.045;
  const seed = opts?.seed ?? (side > 0 ? 1.2 : 5.9);
  const curveY = opts?.curveY ?? 0.0;
  const sharp = opts?.diamondSharpness ?? 1.15;
  const zOff = opts?.zOffset ?? 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 4-point beveled diamond ribbon cross-section per step along the tear edge:
  // 0: inner aperture lip, 1: front raised ridge, 2: outer jagged flare, 3: back raised ridge
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = lerp(-halfLen, halfLen, u);
    const env = Math.pow(Math.sin(u * Math.PI), sharp);
    const rimEnv = 0.22 + 0.78 * Math.sin(u * Math.PI);
    const spineY = curveY * Math.sin(u * Math.PI);
    const edgeY = spineY + side * halfWidth * env + riftJaggedEdgeOffset(u, jag, seed);
    const outerJ = riftJaggedEdgeOffset(u, jag * 1.45, seed + 2.3);
    const rw = rimWidth * rimEnv;
    const hd = depth * 0.5 * rimEnv;

    const yIn = edgeY;
    const yMid = edgeY + side * rw * 0.42;
    const yOut = edgeY + side * rw + outerJ;

    positions.push(x, yIn, zOff);
    uvs.push(u, 0.0);
    positions.push(x, yMid, zOff + hd);
    uvs.push(u, 0.33);
    positions.push(x, yOut, zOff);
    uvs.push(u, 0.66);
    positions.push(x, yMid, zOff - hd);
    uvs.push(u, 1.0);
  }

  for (let i = 0; i < n; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kN = (k + 1) % 4;
      indices.push(a0 + k, b0 + k, a0 + kN, a0 + kN, b0 + k, b0 + kN);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakeRiftSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

export interface RiftLoftRing {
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
 * Builds a sculpted multi-ring faceted lofted mesh (peeling mirror shards, obsidian fracture teeth,
 * dimensional vortex sleeves, diamond motes) with clean UVs and optional isotropic vertex shading.
 */
function buildRiftLoftGeo(
  rings: readonly RiftLoftRing[],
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
      pushPt(ca * rx * ridge * crag + xOff, ring.y, sa * rz * ridge * crag + zOff, frac, vCoord);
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
    bakeRiftSculptedGeo(geo, {
      baseHex,
      rimHex,
      aoStrength: opts?.aoStrength ?? 0.28,
      metallicSpec: opts?.metallicSpec ?? 0.38,
    });
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted beveled ring or segmented arc band in the XY plane (facing +Z!)
 * for orbiting fractured eclipse ring-halves, mirror frames, and storm vortex hoops.
 */
function buildRiftRingGeo(
  innerR: number,
  outerR: number,
  depth: number,
  segments: number,
  opts?: {
    readonly scallopFreq?: number;
    readonly scallopAmp?: number;
    readonly startAngle?: number;
    readonly arcAngle?: number;
    readonly bevelRatio?: number;
    readonly shade?: RiftBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const hd = Math.max(0.002, depth * 0.5);
  const sFreq = opts?.scallopFreq ?? 0;
  const sAmp = opts?.scallopAmp ?? 0;
  const startA = opts?.startAngle ?? 0;
  const arcA = opts?.arcAngle ?? TAU;
  const fullLoop = Math.abs(arcA - TAU) < 1e-3;
  const bevel = clamp(opts?.bevelRatio ?? 0.16, 0.04, 0.35);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 4-point diamond beveled cross-section in XY plane with Z thickness
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = startA + f * arcA;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sw = sFreq > 0 ? Math.cos(a * sFreq) : 0;
    const rIn = Math.max(0.02, innerR);
    const rOut = Math.max(rIn + 0.015, outerR + sAmp * sw);
    const rMid = lerp(rIn, rOut, 0.5 - bevel * 0.25);

    positions.push(ca * rIn, sa * rIn, 0);
    uvs.push(f, 0.0);
    positions.push(ca * rMid, sa * rMid, hd);
    uvs.push(f, 0.33);
    positions.push(ca * rOut, sa * rOut, 0);
    uvs.push(f, 0.66);
    positions.push(ca * rMid, sa * rMid, -hd);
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
    bakeRiftSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted double-pointed diamond flash-line / fracture tooth / beveled mirror shard
 * centered symmetrically along X (`-halfLen..+halfLen` if `symmetric`, else `0..length`).
 */
function buildRiftFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 6,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: RiftBakeOpts;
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
      wEnv = Math.max(0.015, Math.pow(Math.sin(f * Math.PI), 0.92));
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
    bakeRiftSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted tube/ribbon along arbitrary 3D points with per-point radii.
 * Ideal for corona wisps, organic non-uniform braided lightning filaments across the tear gap,
 * and aerodynamic wind-streamer ribbons.
 */
function buildRiftTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: RiftBakeOpts;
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
    bakeRiftSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Two Crisp Organic Shaders (NormalBlending ONLY, HDR Clamped <= 1.70)
// ============================================================================

const RIFT_COMMON_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vNormalV = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

/**
 * Cosmic Dimensional Starfield-Void Interior Shader (`voidMat`):
 * - View-angle parallax depth into an otherworldly ember / frost / storm / cosmos rift interior
 * - Sparse crisp Voronoi-cell starfield pinpoints (hash-jittered points, ZERO crossing-sine polka-dots!)
 * - Smooth 3-octave FBM nebula swirls + blazing HDR chromatic lip glow along aperture edge (`vUv.y` near 0/1)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.70)) <= 1.80 HDR.
 */
const RIFT_VOID_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSurge;
  uniform float uPatternKind;
  uniform vec3 uVoidDeepColor;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;

  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  vec2 hash22(vec2 p) {
    float n = hash21(p);
    return vec2(n, hash21(p + vec2(19.13, 47.29)));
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
      p = rot * p * 2.06 + vec2(2.3, 1.7);
      amp *= 0.48;
    }
    return v;
  }

  // Sparse non-periodic starfield pinpoints (jittered cell point, ZERO sine-grid polka dots)
  float starLayer(vec2 uv, float scale, float density) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 f = fract(g);
    vec2 rnd = hash22(id);
    if (rnd.x < density) return 0.0;
    vec2 starPos = 0.18 + 0.64 * hash22(id + vec2(7.3, 13.1));
    float d = length(f - starPos);
    float twinkle = 0.65 + 0.35 * sin(uTime * (2.6 + rnd.y * 3.8) + rnd.x * 24.0);
    return smoothstep(0.11, 0.012, d) * twinkle;
  }

  void main() {
    vec3 V = normalize(vViewPos);
    // Subtle view parallax into the dimensional void interior
    vec2 parallax = V.xy * 0.22;
    vec2 p = vec2((vUv.x - 0.5) * 2.4, (vUv.y - 0.5) * 1.6) + parallax;

    float warpA = fbm3(p * 2.1 + vec2(uTime * 0.22, -uTime * 0.16));
    float warpB = fbm3(p * 3.2 - vec2(uTime * 0.18, uTime * 0.24) + warpA * 1.15);

    // Distance from center spine toward the jagged tear lip (0 at center, 1 at edge)
    float edgeDist = abs(vUv.y - 0.5) * 2.0;
    float tipDist = abs(vUv.x - 0.5) * 2.0;
    float lipRim = smoothstep(0.60, 0.98, edgeDist) + smoothstep(0.84, 1.0, tipDist) * 0.65;
    lipRim = clamp(lipRim, 0.0, 1.0);

    float nebula = 0.0;
    float stars = 0.0;
    float accentMix = warpB;

    if (uPatternKind < 0.5) {
      // 0: Solar Corona Rent — dark-ochre starry ember interior with sweeping molten veins
      nebula = smoothstep(0.36, 0.86, warpB) * 0.62;
      stars = starLayer(p + vec2(uTime * 0.04, 0.0), 6.2, 0.58) * 0.95;
      accentMix = clamp(warpA * 0.70 + lipRim * 0.35, 0.0, 1.0);
    } else if (uPatternKind < 1.5) {
      // 1: Glacial Mirror Fracture — deep midnight-frost cosmos with crystalline aurora wisps
      float ridge = 1.0 - abs(warpB * 2.0 - 1.0);
      nebula = pow(clamp(ridge, 0.0, 1.0), 2.4) * 0.68;
      stars = (starLayer(p, 7.0, 0.55) + starLayer(p * 1.35 + vec2(3.1, 1.9), 9.5, 0.68) * 0.65);
      accentMix = clamp(ridge * 0.78 + lipRim * 0.30, 0.0, 1.0);
    } else if (uPatternKind < 2.5) {
      // 2: Tempest Void Slipstream — swirling dark storm-eye vortex core
      float rad = length(p * vec2(0.8, 1.25));
      float ang = atan(p.y * 1.25, p.x * 0.8);
      float spiral = ang * 2.0 + rad * 4.8 - uTime * 3.1 + warpA * 2.4;
      float vortexFil = pow(clamp(0.5 + 0.5 * sin(spiral), 0.0, 1.0), 3.2);
      nebula = clamp(vortexFil * 0.62 + warpB * 0.30, 0.0, 0.82);
      stars = starLayer(p + vec2(uTime * 0.08, 0.0), 7.5, 0.72) * 0.65;
      accentMix = clamp(vortexFil * 0.65 + warpB * 0.45, 0.0, 1.0);
    } else {
      // 3: Nightlord Destined Fissure — deep cosmic starfield-void with eclipse-gold & amethyst nebula
      nebula = smoothstep(0.40, 0.88, warpB) * 0.58;
      stars = starLayer(p, 6.8, 0.50) + starLayer(p * 1.5 + vec2(4.7, -2.3), 10.5, 0.64) * 0.75;
      accentMix = clamp(lipRim * 0.78 + warpA * 0.36, 0.0, 1.0);
    }

    vec3 rimTone = mix(uPrimaryColor, uSecondaryColor, accentMix);
    float boost = 0.84 + 0.16 * uSurge;

    vec3 col = mix(uVoidDeepColor, rimTone * 0.72 * boost, nebula);
    col = mix(col, rimTone * boost, clamp(lipRim * 0.90, 0.0, 1.0));
    col = mix(col, mix(uSecondaryColor, uPrimaryColor, 0.35) * boost, clamp(stars * 0.92, 0.0, 1.0));
    col = min(col, vec3(1.70));

    float alpha = clamp(0.96 * uOpacity, 0.0, 0.98);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * True Grazing Fresnel-Rim & Unidirectional Flow Corona Shader (`auraMat`):
 * - Low center alpha (~0.12..0.16 facing camera) so solid fracture rims/shards read crisply!
 * - Unidirectional longitudinal FBM flow along vUv.y (ZERO fishnets, ZERO crossing-sine polka dots!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.70)) <= 1.80 HDR.
 */
const RIFT_AURA_FRAG = /* glsl */ `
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
    float speed = uPatternKind < 1.5 ? 2.1 : 2.9;
    float flowV = v * 3.6 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.9 + seamUv.y * 0.9, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.1 - seamUv.x * 0.8, flowV * 1.4 + nA * 0.85));
    float stream = smoothstep(0.38, 0.84, nB);

    float endFade = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.82, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.75 + (1.0 - v) * 0.30, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.02 + stream * 0.40 * (0.35 + 0.65 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.70));

    float centerAlpha = 0.12 + 0.08 * stream;
    float edgeAlpha = 0.76 + 0.16 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, 0.92);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createRiftVoidMaterial(spec: RiftTearSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: RIFT_COMMON_VERT,
    fragmentShader: RIFT_VOID_FRAG,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.96 },
      uSurge: { value: 0.5 },
      uPatternKind: { value: spec.patternKind },
      uVoidDeepColor: { value: new THREE.Color(spec.voidDeepRgb[0], spec.voidDeepRgb[1], spec.voidDeepRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

function createRiftAuraMaterial(spec: RiftTearSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: RIFT_COMMON_VERT,
    fragmentShader: RIFT_AURA_FRAG,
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
// 3. 4-Stage Spatial-Slash Choreography & Pool Slot Contract
// ============================================================================

export interface RiftTearPhaseState {
  readonly u: number;
  readonly stage: RiftTearStage;
  readonly cut: number;          // 0..1 during razor flash cut-line (0.00..0.14)
  readonly snap: number;         // 0..1 during reality snap-open (0.14..0.32)
  readonly open: number;         // 0..1 during sustained pulsing tear (0.32..0.76)
  readonly seal: number;         // 0..1 during weighted elastic seal-shut (0.76..1.00)
  readonly flashIntensity: number; // Razor cut-line peak during 0.00..0.20
  readonly flashLenScale: number;  // Longitudinal slash streak extension
  readonly openFrac: number;     // Tear aperture Y-opening (snaps to 1.18x overshoot!)
  readonly lengthFrac: number;   // Tear aperture X-extension
  readonly shardBurst: number;   // Outward peel/burst radial offset (0..1.18..1.0..1.35)
  readonly surge: number;        // 0..1 energetic intensity
  readonly visibility: number;   // Overall opacity envelope
}

const RIFT_PHASE_SCRATCH: {
  u: number;
  stage: RiftTearStage;
  cut: number;
  snap: number;
  open: number;
  seal: number;
  flashIntensity: number;
  flashLenScale: number;
  openFrac: number;
  lengthFrac: number;
  shardBurst: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'cut',
  cut: 0,
  snap: 0,
  open: 0,
  seal: 0,
  flashIntensity: 0,
  flashLenScale: 1,
  openFrac: 1,
  lengthFrac: 1,
  shardBurst: 0,
  surge: 0.5,
  visibility: 1,
};

function evalRiftTearPhase(uRaw: number, t: number, phaseOffset: number): RiftTearPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const breathe = 0.5 + 0.5 * Math.sin(t * 4.2 + phaseOffset);

  if (u < 0.14) {
    const c = u / 0.14;
    const slashExt = easeOutCubic(c);
    RIFT_PHASE_SCRATCH.u = u;
    RIFT_PHASE_SCRATCH.stage = 'cut';
    RIFT_PHASE_SCRATCH.cut = c;
    RIFT_PHASE_SCRATCH.snap = 0;
    RIFT_PHASE_SCRATCH.open = 0;
    RIFT_PHASE_SCRATCH.seal = 0;
    RIFT_PHASE_SCRATCH.flashIntensity = Math.sin(clamp(c, 0, 1) * Math.PI * 0.85);
    RIFT_PHASE_SCRATCH.flashLenScale = lerp(0.18, 1.18, slashExt);
    RIFT_PHASE_SCRATCH.openFrac = lerp(0.05, 0.16, c * c);
    RIFT_PHASE_SCRATCH.lengthFrac = lerp(0.24, 0.96, slashExt);
    RIFT_PHASE_SCRATCH.shardBurst = lerp(0.05, 0.22, c);
    RIFT_PHASE_SCRATCH.surge = 0.65 + 0.35 * c;
    RIFT_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.20, c);
  } else if (u < 0.32) {
    const s = (u - 0.14) / 0.18;
    // Elastic snap wide open reaching 1.18x overshoot!
    const snapCurve = easeOutBack(s, 2.15);
    RIFT_PHASE_SCRATCH.u = u;
    RIFT_PHASE_SCRATCH.stage = 'snap';
    RIFT_PHASE_SCRATCH.cut = 1;
    RIFT_PHASE_SCRATCH.snap = s;
    RIFT_PHASE_SCRATCH.open = 0;
    RIFT_PHASE_SCRATCH.seal = 0;
    RIFT_PHASE_SCRATCH.flashIntensity = Math.max(0, 1 - smoothstep(0.0, 0.55, s));
    RIFT_PHASE_SCRATCH.flashLenScale = lerp(1.18, 1.32, s);
    RIFT_PHASE_SCRATCH.openFrac = clamp(lerp(0.16, 1.0, snapCurve), 0.14, 1.19);
    RIFT_PHASE_SCRATCH.lengthFrac = clamp(lerp(0.96, 1.0, snapCurve), 0.90, 1.14);
    RIFT_PHASE_SCRATCH.shardBurst = clamp(lerp(0.22, 1.0, snapCurve), 0.20, 1.18);
    RIFT_PHASE_SCRATCH.surge = 1.0 - 0.18 * s;
    RIFT_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.76) {
    const o = (u - 0.32) / 0.44;
    const settle = smoothstep(0, 0.18, o);
    RIFT_PHASE_SCRATCH.u = u;
    RIFT_PHASE_SCRATCH.stage = 'open';
    RIFT_PHASE_SCRATCH.cut = 1;
    RIFT_PHASE_SCRATCH.snap = 1;
    RIFT_PHASE_SCRATCH.open = o;
    RIFT_PHASE_SCRATCH.seal = 0;
    RIFT_PHASE_SCRATCH.flashIntensity = 0;
    RIFT_PHASE_SCRATCH.flashLenScale = 1.0;
    RIFT_PHASE_SCRATCH.openFrac = lerp(1.06, 1.0, settle) + 0.045 * Math.sin(t * 3.8 + phaseOffset);
    RIFT_PHASE_SCRATCH.lengthFrac = lerp(1.03, 1.0, settle) + 0.018 * Math.cos(t * 2.9 + phaseOffset);
    RIFT_PHASE_SCRATCH.shardBurst = lerp(1.06, 1.0, settle) + 0.05 * Math.sin(t * 3.2 + phaseOffset);
    RIFT_PHASE_SCRATCH.surge = 0.64 + 0.30 * breathe;
    RIFT_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const f = (u - 0.76) / 0.24;
    const ease = smoothstep(0, 1, f);
    // Elastic pinch shut with slight recoil bulge at start of seal
    const pinch = Math.sin(clamp(f * 2.5, 0, 1) * Math.PI) * 0.08;
    const vis = 1 - easeOutCubic(f);
    RIFT_PHASE_SCRATCH.u = u;
    RIFT_PHASE_SCRATCH.stage = 'seal';
    RIFT_PHASE_SCRATCH.cut = 1;
    RIFT_PHASE_SCRATCH.snap = 1;
    RIFT_PHASE_SCRATCH.open = 1;
    RIFT_PHASE_SCRATCH.seal = f;
    RIFT_PHASE_SCRATCH.flashIntensity = Math.sin(f * Math.PI) * 0.42;
    RIFT_PHASE_SCRATCH.flashLenScale = lerp(1.0, 0.45, ease);
    RIFT_PHASE_SCRATCH.openFrac = clamp(lerp(1.0, 0.04, ease) + pinch, 0.03, 1.08);
    RIFT_PHASE_SCRATCH.lengthFrac = lerp(1.0, 0.34, ease);
    RIFT_PHASE_SCRATCH.shardBurst = lerp(1.0, 1.38, easeOutCubic(f));
    RIFT_PHASE_SCRATCH.surge = lerp(0.70, 0.10, ease);
    RIFT_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return RIFT_PHASE_SCRATCH;
}

interface RiftTearBuildCtx {
  readonly kind: RiftTearKind;
  readonly spec: RiftTearSpec;
  readonly interiorLayer: THREE.Group;
  readonly lipLayer: THREE.Group;
  readonly shardLayer: THREE.Group;
  readonly flashLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly voidMat: THREE.ShaderMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface RiftTearSlot {
  readonly kind: RiftTearKind;
  readonly spec: RiftTearSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly tearPivot: THREE.Group;
  readonly interiorLayer: THREE.Group;
  readonly lipLayer: THREE.Group;
  readonly shardLayer: THREE.Group;
  readonly flashLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly voidMat: THREE.ShaderMaterial;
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
  stage: RiftTearStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

interface SG_ShardSpec {
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly burstAmp: number;
  readonly length: number;
  readonly width: number;
  readonly thickness: number;
  readonly rotX: number;
  readonly rotY: number;
  readonly rotZ: number;
  readonly tiltX: number;
  readonly tiltY: number;
  readonly tiltZ: number;
  readonly seed: number;
  readonly useSecondaryGlow: boolean;
}

interface SG_ToothSpec {
  readonly u: number;
  readonly side: 1 | -1;
  readonly length: number;
  readonly halfWidth: number;
  readonly thickness: number;
  readonly cantZ: number;
  readonly tiltY: number;
  readonly zOff: number;
}

interface SG_WispSpec {
  readonly signX: 1 | -1;
  readonly signY: 1 | -1;
  readonly startX: number;
  readonly startY: number;
  readonly startZ: number;
  readonly spanX: number;
  readonly liftY: number;
  readonly arcZ: number;
  readonly veilRadius: number;
  readonly spineRadius: number;
  readonly phase: number;
  readonly useSecondary: boolean;
}

interface SG_CrackSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly angleZ: number;
  readonly tiltY: number;
  readonly length: number;
  readonly halfWidth: number;
  readonly useSecondary: boolean;
}

interface SG_NeedleSpec {
  readonly baseAngle: number;
  readonly orbitSpeed: number;
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
  readonly zBias: number;
  readonly length: number;
  readonly halfWidth: number;
  readonly phase: number;
  readonly useSecondary: boolean;
}

const SG_SOLAR_LIP_SHADE = {
  baseHex: 0x261a14,
  rimHex: 0xe29832,
  metallicSpec: 0.48,
  aoStrength: 0.30,
} as const;

const SG_SOLAR_TOOTH_SHADE = {
  baseHex: 0x342115,
  rimHex: 0xefa638,
  metallicSpec: 0.54,
  aoStrength: 0.28,
} as const;

const SG_GLACIAL_LIP_SHADE = {
  baseHex: 0x20446e,
  rimHex: 0x90dcff,
  metallicSpec: 0.50,
  aoStrength: 0.26,
} as const;

const SG_SOLAR_TEETH_SPECS: readonly SG_ToothSpec[] = [
  { u: 0.24, side: 1, length: 0.21, halfWidth: 0.044, thickness: 0.028, cantZ: -2.18, tiltY: 0.22, zOff: 0.024 },
  { u: 0.43, side: 1, length: 0.24, halfWidth: 0.048, thickness: 0.030, cantZ: -1.68, tiltY: -0.16, zOff: 0.030 },
  { u: 0.70, side: 1, length: 0.20, halfWidth: 0.042, thickness: 0.026, cantZ: -1.12, tiltY: 0.18, zOff: 0.022 },
  { u: 0.30, side: -1, length: 0.20, halfWidth: 0.042, thickness: 0.026, cantZ: 2.04, tiltY: -0.20, zOff: 0.022 },
  { u: 0.55, side: -1, length: 0.24, halfWidth: 0.048, thickness: 0.030, cantZ: 1.48, tiltY: 0.15, zOff: 0.028 },
  { u: 0.77, side: -1, length: 0.19, halfWidth: 0.040, thickness: 0.025, cantZ: 1.02, tiltY: -0.22, zOff: 0.020 },
];

const SG_SOLAR_SHARD_SPECS: readonly SG_ShardSpec[] = [
  { bx: -0.82, by: 0.28, bz: 0.06, nx: -0.78, ny: 0.52, nz: 0.35, burstAmp: 0.30, length: 0.28, width: 0.095, thickness: 0.042, rotX: 0.24, rotY: -0.36, rotZ: 0.72, tiltX: 0.38, tiltY: -0.44, tiltZ: 0.28, seed: 1.1, useSecondaryGlow: false },
  { bx: -0.32, by: 0.46, bz: 0.08, nx: -0.32, ny: 0.88, nz: 0.35, burstAmp: 0.32, length: 0.30, width: 0.105, thickness: 0.046, rotX: -0.18, rotY: 0.28, rotZ: 0.28, tiltX: 0.42, tiltY: 0.32, tiltZ: -0.22, seed: 2.4, useSecondaryGlow: true },
  { bx: 0.26, by: 0.47, bz: 0.07, nx: 0.28, ny: 0.89, nz: 0.36, burstAmp: 0.31, length: 0.29, width: 0.100, thickness: 0.044, rotX: 0.20, rotY: -0.24, rotZ: -0.32, tiltX: 0.40, tiltY: -0.35, tiltZ: 0.26, seed: 3.7, useSecondaryGlow: false },
  { bx: 0.80, by: 0.26, bz: 0.05, nx: 0.80, ny: 0.48, nz: 0.36, burstAmp: 0.29, length: 0.27, width: 0.092, thickness: 0.040, rotX: -0.22, rotY: 0.38, rotZ: -0.76, tiltX: -0.36, tiltY: 0.46, tiltZ: -0.30, seed: 5.0, useSecondaryGlow: true },
  { bx: 0.78, by: -0.25, bz: 0.06, nx: 0.81, ny: -0.47, nz: 0.35, burstAmp: 0.29, length: 0.26, width: 0.090, thickness: 0.040, rotX: 0.22, rotY: 0.34, rotZ: -2.35, tiltX: -0.38, tiltY: 0.42, tiltZ: 0.24, seed: 6.3, useSecondaryGlow: false },
  { bx: 0.24, by: -0.45, bz: 0.08, nx: 0.26, ny: -0.90, nz: 0.35, burstAmp: 0.32, length: 0.30, width: 0.102, thickness: 0.045, rotX: -0.24, rotY: -0.26, rotZ: -2.84, tiltX: -0.44, tiltY: -0.34, tiltZ: -0.25, seed: 7.6, useSecondaryGlow: true },
  { bx: -0.30, by: -0.44, bz: 0.07, nx: -0.31, ny: -0.89, nz: 0.33, burstAmp: 0.31, length: 0.28, width: 0.096, thickness: 0.043, rotX: 0.18, rotY: 0.26, rotZ: 2.80, tiltX: -0.40, tiltY: 0.36, tiltZ: 0.26, seed: 8.9, useSecondaryGlow: false },
  { bx: -0.80, by: -0.26, bz: 0.05, nx: -0.79, ny: -0.50, nz: 0.35, burstAmp: 0.29, length: 0.26, width: 0.092, thickness: 0.041, rotX: -0.20, rotY: -0.36, rotZ: 2.38, tiltX: 0.36, tiltY: -0.42, tiltZ: -0.28, seed: 10.2, useSecondaryGlow: true },
];

const SG_SOLAR_WISP_SPECS: readonly SG_WispSpec[] = [
  { signX: 1, signY: 1, startX: 0.42, startY: 0.26, startZ: 0.04, spanX: 0.86, liftY: 0.34, arcZ: 0.22, veilRadius: 0.068, spineRadius: 0.015, phase: 0.3, useSecondary: false },
  { signX: -1, signY: 1, startX: -0.40, startY: 0.28, startZ: 0.05, spanX: 0.88, liftY: 0.32, arcZ: 0.20, veilRadius: 0.065, spineRadius: 0.014, phase: 1.9, useSecondary: true },
  { signX: 1, signY: -1, startX: 0.38, startY: -0.24, startZ: 0.03, spanX: 0.84, liftY: 0.30, arcZ: 0.18, veilRadius: 0.062, spineRadius: 0.014, phase: 3.4, useSecondary: true },
  { signX: -1, signY: -1, startX: -0.44, startY: -0.22, startZ: 0.04, spanX: 0.85, liftY: 0.31, arcZ: 0.21, veilRadius: 0.064, spineRadius: 0.015, phase: 4.8, useSecondary: false },
];

const SG_GLACIAL_CRACK_SPECS: readonly SG_CrackSpec[] = [
  { x: 0.56, y: 0.38, z: 0.025, angleZ: 0.62, tiltY: 0.14, length: 0.40, halfWidth: 0.018, useSecondary: false },
  { x: -0.58, y: 0.36, z: 0.024, angleZ: 2.48, tiltY: -0.14, length: 0.38, halfWidth: 0.017, useSecondary: true },
  { x: 0.54, y: -0.37, z: 0.024, angleZ: -0.66, tiltY: 0.12, length: 0.39, halfWidth: 0.017, useSecondary: true },
  { x: -0.55, y: -0.38, z: 0.025, angleZ: -2.44, tiltY: -0.15, length: 0.41, halfWidth: 0.018, useSecondary: false },
];

const SG_GLACIAL_SHARD_SPECS: readonly SG_ShardSpec[] = [
  { bx: 0.02, by: 0.54, bz: 0.07, nx: 0.04, ny: 0.92, nz: 0.39, burstAmp: 0.30, length: 0.30, width: 0.105, thickness: 0.040, rotX: 0.18, rotY: 0.14, rotZ: -0.05, tiltX: 0.48, tiltY: 0.24, tiltZ: 0.18, seed: 1.7, useSecondaryGlow: false },
  { bx: 0.58, by: 0.38, bz: 0.08, nx: 0.66, ny: 0.64, nz: 0.39, burstAmp: 0.29, length: 0.28, width: 0.098, thickness: 0.038, rotX: -0.16, rotY: 0.32, rotZ: -0.78, tiltX: 0.38, tiltY: 0.46, tiltZ: -0.26, seed: 3.2, useSecondaryGlow: true },
  { bx: 0.86, by: -0.02, bz: 0.06, nx: 0.92, ny: -0.04, nz: 0.39, burstAmp: 0.26, length: 0.27, width: 0.094, thickness: 0.036, rotX: 0.22, rotY: 0.40, rotZ: -1.55, tiltX: -0.34, tiltY: 0.52, tiltZ: 0.22, seed: 4.8, useSecondaryGlow: false },
  { bx: 0.56, by: -0.40, bz: 0.07, nx: 0.65, ny: -0.66, nz: 0.38, burstAmp: 0.29, length: 0.28, width: 0.096, thickness: 0.038, rotX: -0.20, rotY: 0.30, rotZ: -2.32, tiltX: -0.42, tiltY: 0.44, tiltZ: -0.24, seed: 6.1, useSecondaryGlow: true },
  { bx: -0.03, by: -0.54, bz: 0.07, nx: -0.05, ny: -0.92, nz: 0.39, burstAmp: 0.30, length: 0.30, width: 0.104, thickness: 0.040, rotX: -0.18, rotY: -0.16, rotZ: 3.10, tiltX: -0.48, tiltY: -0.26, tiltZ: 0.20, seed: 7.5, useSecondaryGlow: false },
  { bx: -0.58, by: -0.38, bz: 0.08, nx: -0.67, ny: -0.64, nz: 0.38, burstAmp: 0.29, length: 0.28, width: 0.096, thickness: 0.038, rotX: 0.16, rotY: -0.32, rotZ: 2.34, tiltX: -0.40, tiltY: -0.46, tiltZ: -0.22, seed: 8.9, useSecondaryGlow: true },
  { bx: -0.86, by: 0.03, bz: 0.06, nx: -0.92, ny: 0.05, nz: 0.39, burstAmp: 0.26, length: 0.27, width: 0.094, thickness: 0.036, rotX: -0.22, rotY: -0.40, rotZ: 1.56, tiltX: 0.34, tiltY: -0.52, tiltZ: 0.24, seed: 10.3, useSecondaryGlow: false },
  { bx: -0.56, by: 0.40, bz: 0.07, nx: -0.65, ny: 0.66, nz: 0.38, burstAmp: 0.29, length: 0.29, width: 0.098, thickness: 0.039, rotX: 0.20, rotY: -0.30, rotZ: 0.78, tiltX: 0.42, tiltY: -0.44, tiltZ: -0.26, seed: 11.7, useSecondaryGlow: true },
];

const SG_GLACIAL_NEEDLE_SPECS: readonly SG_NeedleSpec[] = [
  { baseAngle: 0.18, orbitSpeed: 0.58, rx: 1.08, ry: 0.62, rz: 0.24, zBias: 0.08, length: 0.18, halfWidth: 0.017, phase: 0.4, useSecondary: false },
  { baseAngle: 0.82, orbitSpeed: -0.52, rx: 0.94, ry: 0.72, rz: 0.26, zBias: 0.10, length: 0.15, halfWidth: 0.015, phase: 1.1, useSecondary: true },
  { baseAngle: 1.46, orbitSpeed: 0.64, rx: 0.78, ry: 0.76, rz: 0.22, zBias: 0.06, length: 0.19, halfWidth: 0.018, phase: 1.8, useSecondary: false },
  { baseAngle: 2.12, orbitSpeed: -0.48, rx: 1.02, ry: 0.66, rz: 0.28, zBias: 0.12, length: 0.16, halfWidth: 0.015, phase: 2.5, useSecondary: true },
  { baseAngle: 2.78, orbitSpeed: 0.56, rx: 1.12, ry: 0.56, rz: 0.24, zBias: 0.07, length: 0.17, halfWidth: 0.016, phase: 3.2, useSecondary: false },
  { baseAngle: 3.42, orbitSpeed: -0.60, rx: 1.06, ry: 0.60, rz: 0.25, zBias: 0.09, length: 0.15, halfWidth: 0.014, phase: 3.9, useSecondary: true },
  { baseAngle: 4.08, orbitSpeed: 0.50, rx: 0.90, ry: 0.72, rz: 0.26, zBias: 0.11, length: 0.18, halfWidth: 0.017, phase: 4.6, useSecondary: false },
  { baseAngle: 4.72, orbitSpeed: -0.62, rx: 0.82, ry: 0.74, rz: 0.22, zBias: 0.06, length: 0.16, halfWidth: 0.015, phase: 5.3, useSecondary: true },
  { baseAngle: 5.36, orbitSpeed: 0.54, rx: 1.00, ry: 0.66, rz: 0.27, zBias: 0.10, length: 0.19, halfWidth: 0.018, phase: 6.0, useSecondary: false },
  { baseAngle: 5.98, orbitSpeed: -0.46, rx: 1.10, ry: 0.58, rz: 0.23, zBias: 0.08, length: 0.14, halfWidth: 0.014, phase: 6.7, useSecondary: true },
];

function sgBuildCoronaHaloGeo(
  rxMax: number,
  rzMax: number,
  halfDepth: number,
  sides: number,
): THREE.BufferGeometry {
  const rings: RiftLoftRing[] = [
    { y: -halfDepth, rx: rxMax * 0.88, rz: rzMax * 0.84 },
    { y: -halfDepth * 0.45, rx: rxMax * 0.98, rz: rzMax * 0.96 },
    { y: 0, rx: rxMax, rz: rzMax },
    { y: halfDepth * 0.45, rx: rxMax * 0.96, rz: rzMax * 0.94 },
    { y: halfDepth, rx: rxMax * 0.84, rz: rzMax * 0.80 },
  ];
  return buildRiftLoftGeo(rings, sides, 0xffffff, 0xffffff, {
    capTop: false,
    capBottom: false,
    bakeColor: false,
  });
}

function sgBuildFacetShardGeo(
  spec: SG_ShardSpec,
  baseHex: number,
  rimHex: number,
  metallicSpec: number,
  aoStrength: number,
): THREE.BufferGeometry {
  const hl = spec.length * 0.5;
  const hw = spec.width * 0.5;
  const ht = spec.thickness * 0.5;
  const rings: RiftLoftRing[] = [
    { y: -hl, rx: hw * 0.16, rz: ht * 0.22, cragAmp: 0.08, cragSeed: spec.seed },
    { y: -hl * 0.28, rx: hw * 0.98, rz: ht * 1.02, twist: 0.12, cragAmp: 0.14, cragSeed: spec.seed + 0.9 },
    { y: hl * 0.34, rx: hw * 0.76, rz: ht * 0.84, twist: 0.24, cragAmp: 0.12, cragSeed: spec.seed + 1.8 },
    { y: hl, rx: hw * 0.10, rz: ht * 0.16, twist: 0.32, cragAmp: 0.06, cragSeed: spec.seed + 2.7 },
  ];
  return buildRiftLoftGeo(rings, 5, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    flatFacet: true,
    metallicSpec,
    aoStrength,
  });
}

function sgBuildWispPoints(spec: SG_WispSpec): {
  readonly points: [number, number, number][];
  readonly veilRadii: number[];
  readonly spineRadii: number[];
} {
  const segs = 8;
  const points: [number, number, number][] = [];
  const veilRadii: number[] = [];
  const spineRadii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const bend = Math.sin(f * Math.PI);
    const sweep = Math.pow(f, 0.88);
    const px = spec.startX + spec.signX * spec.spanX * sweep;
    const py = spec.startY + spec.signY * (spec.liftY * Math.sin(f * Math.PI * 0.78) + 0.06 * bend);
    const pz = spec.startZ + spec.arcZ * Math.sin(f * Math.PI * 0.85);
    points.push([px, py, pz]);
    const env = Math.sin(f * Math.PI);
    veilRadii.push(Math.max(0.006, spec.veilRadius * (0.16 + 0.84 * env)));
    spineRadii.push(Math.max(0.003, spec.spineRadius * (0.14 + 0.86 * env)));
  }
  return { points, veilRadii, spineRadii };
}

function buildSolarCoronaRentSlot(ctx: RiftTearBuildCtx): void {
  // 1. Interior Layer: jagged lenticular ember-starfield void + obsidian backing + corona Fresnel veil
  const voidGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.22, 0.44, 26, {
      jagAmp: 0.048,
      seed: 1.4,
      curveY: 0.06,
      cupDepth: 0.07,
    }),
  );
  const voidMesh = new THREE.Mesh(voidGeo, ctx.voidMat);
  voidMesh.name = 'sg_solar_void_aperture';
  ctx.interiorLayer.add(voidMesh);
  ctx.parts.sgSolarVoid = voidMesh;

  const backingGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.25, 0.46, 20, {
      jagAmp: 0.044,
      seed: 1.4,
      curveY: 0.06,
      cupDepth: 0.03,
    }),
  );
  const backingMesh = new THREE.Mesh(backingGeo, ctx.darkCoreMat);
  backingMesh.name = 'sg_solar_void_backing';
  backingMesh.position.z = -0.042;
  ctx.interiorLayer.add(backingMesh);

  const haloGeo = ctx.trackGeo(sgBuildCoronaHaloGeo(1.24, 0.48, 0.22, 20));
  const haloMesh = new THREE.Mesh(haloGeo, ctx.auraMat);
  haloMesh.name = 'sg_solar_corona_veil';
  haloMesh.rotation.x = Math.PI * 0.5;
  ctx.interiorLayer.add(haloMesh);
  ctx.parts.sgSolarHalo = haloMesh;

  // 2. Lip Layer: sculpted obsidian-bronze beveled lips + molten-gold inner trims + 6 fracture teeth
  const upperLipGeo = ctx.trackGeo(
    buildRiftLipGeo(1.26, 0.44, 0.16, 0.10, 1, 26, {
      jagAmp: 0.048,
      seed: 1.4,
      curveY: 0.06,
      shade: SG_SOLAR_LIP_SHADE,
    }),
  );
  const upperLip = new THREE.Mesh(upperLipGeo, ctx.shadedMat);
  upperLip.name = 'sg_solar_lip_upper';
  ctx.lipLayer.add(upperLip);

  const lowerLipGeo = ctx.trackGeo(
    buildRiftLipGeo(1.26, 0.44, 0.16, 0.10, -1, 26, {
      jagAmp: 0.048,
      seed: 6.1,
      curveY: 0.06,
      shade: SG_SOLAR_LIP_SHADE,
    }),
  );
  const lowerLip = new THREE.Mesh(lowerLipGeo, ctx.shadedMat);
  lowerLip.name = 'sg_solar_lip_lower';
  ctx.lipLayer.add(lowerLip);

  const upperTrimGeo = ctx.trackGeo(
    buildRiftLipGeo(1.24, 0.41, 0.045, 0.04, 1, 24, {
      jagAmp: 0.046,
      seed: 1.4,
      curveY: 0.06,
      zOffset: 0.018,
    }),
  );
  const upperTrim = new THREE.Mesh(upperTrimGeo, ctx.primaryMat);
  upperTrim.name = 'sg_solar_trim_upper';
  ctx.lipLayer.add(upperTrim);

  const lowerTrimGeo = ctx.trackGeo(
    buildRiftLipGeo(1.24, 0.41, 0.045, 0.04, -1, 24, {
      jagAmp: 0.046,
      seed: 6.1,
      curveY: 0.06,
      zOffset: 0.018,
    }),
  );
  const lowerTrim = new THREE.Mesh(lowerTrimGeo, ctx.primaryMat);
  lowerTrim.name = 'sg_solar_trim_lower';
  ctx.lipLayer.add(lowerTrim);

  const upperSeamGeo = ctx.trackGeo(
    buildRiftLipGeo(1.20, 0.42, 0.030, 0.028, 1, 20, {
      jagAmp: 0.044,
      seed: 1.4,
      curveY: 0.06,
      zOffset: -0.016,
    }),
  );
  const upperSeam = new THREE.Mesh(upperSeamGeo, ctx.secondaryMat);
  upperSeam.name = 'sg_solar_seam_upper';
  ctx.lipLayer.add(upperSeam);

  const lowerSeamGeo = ctx.trackGeo(
    buildRiftLipGeo(1.20, 0.42, 0.030, 0.028, -1, 20, {
      jagAmp: 0.044,
      seed: 6.1,
      curveY: 0.06,
      zOffset: -0.016,
    }),
  );
  const lowerSeam = new THREE.Mesh(lowerSeamGeo, ctx.secondaryMat);
  lowerSeam.name = 'sg_solar_seam_lower';
  ctx.lipLayer.add(lowerSeam);

  // Tapered obsidian-bronze tip cusps at both slash ends
  const tipCuspGeo = ctx.trackGeo(
    buildRiftFinGeo(0.22, 0.056, 0.036, 5, {
      taperStart: 0.25,
      shade: SG_SOLAR_TOOTH_SHADE,
    }),
  );
  const rightCusp = new THREE.Mesh(tipCuspGeo, ctx.shadedMat);
  rightCusp.name = 'sg_solar_tip_cusp_right';
  rightCusp.position.set(1.14, 0.0, 0.0);
  ctx.lipLayer.add(rightCusp);

  const leftCusp = new THREE.Mesh(tipCuspGeo, ctx.shadedMat);
  leftCusp.name = 'sg_solar_tip_cusp_left';
  leftCusp.position.set(-1.14, 0.0, 0.0);
  leftCusp.rotation.z = Math.PI;
  ctx.lipLayer.add(leftCusp);

  // 6 sculpted jagged bronze-gold fracture teeth clinging along the upper & lower lips
  const solarTeeth: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_TEETH_SPECS.length; i++) {
    const ts = SG_SOLAR_TEETH_SPECS[i];
    const x = lerp(-1.24, 1.24, ts.u);
    const env = Math.pow(Math.sin(ts.u * Math.PI), 1.15);
    const spineY = 0.06 * Math.sin(ts.u * Math.PI);
    const y = spineY + ts.side * (0.44 * env + 0.04);

    const toothGeo = ctx.trackGeo(
      buildRiftFinGeo(ts.length, ts.halfWidth, ts.thickness, 5, {
        archY: ts.side * 0.018,
        sweepZ: 0.024,
        taperStart: 0.30,
        shade: SG_SOLAR_TOOTH_SHADE,
      }),
    );
    const toothMesh = new THREE.Mesh(toothGeo, ctx.shadedMat);
    toothMesh.name = `sg_solar_tooth_${i}`;
    toothMesh.position.set(x, y, ts.zOff);
    toothMesh.rotation.set(0, ts.tiltY, ts.cantZ);
    ctx.lipLayer.add(toothMesh);
    solarTeeth.push(toothMesh);
  }
  ctx.partLists.sgSolarTeeth = solarTeeth;

  // 3. Shard Layer: 8 beveled molten-gold & obsidian fracture shards + 4 sweeping corona wisps
  const solarShards: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_SHARD_SPECS.length; i++) {
    const ss = SG_SOLAR_SHARD_SPECS[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `sg_solar_shard_${i}`;
    shardGroup.position.set(ss.bx, ss.by, ss.bz);
    shardGroup.rotation.set(ss.rotX, ss.rotY, ss.rotZ);

    const bodyGeo = ctx.trackGeo(sgBuildFacetShardGeo(ss, 0x362014, 0xf0ae3a, 0.50, 0.30));
    const bodyMesh = new THREE.Mesh(bodyGeo, ctx.shadedMat);
    bodyMesh.name = `sg_solar_shard_body_${i}`;
    shardGroup.add(bodyMesh);

    const glowGeo = ctx.trackGeo(
      buildRiftFinGeo(ss.length * 0.86, ss.width * 0.22, ss.thickness * 0.42, 4, {
        symmetric: true,
      }),
    );
    const glowMesh = new THREE.Mesh(glowGeo, ss.useSecondaryGlow ? ctx.secondaryMat : ctx.primaryMat);
    glowMesh.name = `sg_solar_shard_glow_${i}`;
    glowMesh.rotation.z = Math.PI * 0.5;
    glowMesh.position.set(-ss.width * 0.34, 0, ss.thickness * 0.28);
    shardGroup.add(glowMesh);

    ctx.shardLayer.add(shardGroup);
    solarShards.push(shardGroup);
  }
  ctx.partLists.sgSolarShards = solarShards;

  const solarWisps: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_WISP_SPECS.length; i++) {
    const ws = SG_SOLAR_WISP_SPECS[i];
    const wispGroup = new THREE.Group();
    wispGroup.name = `sg_solar_wisp_${i}`;

    const curve = sgBuildWispPoints(ws);
    const veilGeo = ctx.trackGeo(
      buildRiftTubeGeo(curve.points, curve.veilRadii, 5, {
        aspect: 1.55,
        capEnds: false,
      }),
    );
    const veilMesh = new THREE.Mesh(veilGeo, ctx.auraMat);
    veilMesh.name = `sg_solar_wisp_veil_${i}`;
    wispGroup.add(veilMesh);

    const spineGeo = ctx.trackGeo(
      buildRiftTubeGeo(curve.points, curve.spineRadii, 4, {
        aspect: 1.0,
        capEnds: true,
      }),
    );
    const spineMesh = new THREE.Mesh(spineGeo, ws.useSecondary ? ctx.secondaryMat : ctx.primaryMat);
    spineMesh.name = `sg_solar_wisp_spine_${i}`;
    wispGroup.add(spineMesh);

    ctx.shardLayer.add(wispGroup);
    solarWisps.push(wispGroup);
  }
  ctx.partLists.sgSolarWisps = solarWisps;

  // 4. Flash Layer: crisp horizontal ember cut-line + molten core streak + central diamond flare
  const flashGroup = new THREE.Group();
  flashGroup.name = 'sg_solar_flash_group';

  const flashBladeGeo = ctx.trackGeo(
    buildRiftFinGeo(2.40, 0.065, 0.024, 8, { symmetric: true }),
  );
  const flashBlade = new THREE.Mesh(flashBladeGeo, ctx.primaryMat);
  flashBlade.name = 'sg_solar_flash_blade';
  flashGroup.add(flashBlade);

  const flashCoreGeo = ctx.trackGeo(
    buildRiftFinGeo(2.12, 0.028, 0.015, 8, { symmetric: true }),
  );
  const flashCore = new THREE.Mesh(flashCoreGeo, ctx.secondaryMat);
  flashCore.name = 'sg_solar_flash_core';
  flashCore.position.z = 0.018;
  flashGroup.add(flashCore);

  const starGeo = ctx.trackGeo(
    buildRiftFinGeo(0.56, 0.052, 0.016, 6, { symmetric: true }),
  );
  const starV = new THREE.Mesh(starGeo, ctx.primaryMat);
  starV.name = 'sg_solar_flash_star_v';
  starV.rotation.z = Math.PI * 0.5;
  starV.position.z = 0.024;
  flashGroup.add(starV);

  const starDiag = new THREE.Mesh(starGeo, ctx.secondaryMat);
  starDiag.name = 'sg_solar_flash_star_diag';
  starDiag.rotation.z = Math.PI * 0.25;
  starDiag.scale.setScalar(0.74);
  starDiag.position.z = 0.026;
  flashGroup.add(starDiag);

  ctx.flashLayer.add(flashGroup);
  ctx.parts.sgSolarFlash = flashGroup;
}

function animateSolarCoronaRent(slot: RiftTearSlot, ph: RiftTearPhaseState, t: number): void {
  const vis = clamp(ph.visibility, 0, 1);
  const hdrMul = 0.80 + 0.22 * ph.surge + 0.14 * ph.flashIntensity;
  setRiftHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMul,
    slot.primaryRgb[1] * hdrMul,
    slot.primaryRgb[2] * hdrMul,
    1.68,
  );
  setRiftHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMul,
    slot.secondaryRgb[1] * hdrMul,
    slot.secondaryRgb[2] * hdrMul,
    1.68,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.76 + 0.20 * Math.max(ph.surge, ph.flashIntensity)), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.72 + 0.22 * ph.surge), 0, 0.94);

  // Aperture & obsidian-gold lip fissure snap-open (1.18x overshoot) and elastic seal
  slot.interiorLayer.scale.set(ph.lengthFrac, Math.max(0.05, ph.openFrac), 1.0);
  slot.lipLayer.scale.set(ph.lengthFrac, Math.max(0.08, ph.openFrac), 1.0);

  const halo = slot.parts.sgSolarHalo;
  if (halo) {
    const haloPulse = 0.96 + 0.06 * Math.sin(t * 4.4 + slot.phaseOffset);
    halo.scale.set(haloPulse, 1.0, haloPulse);
  }

  // Subtle vibration on the 6 bronze-gold fracture teeth
  const teeth = slot.partLists.sgSolarTeeth;
  if (teeth) {
    for (let i = 0; i < teeth.length; i++) {
      const tooth = teeth[i];
      const ts = SG_SOLAR_TEETH_SPECS[i];
      const shudder = (0.04 + 0.08 * ph.surge) * Math.sin(t * 7.2 + i * 1.3 + slot.phaseOffset);
      tooth.rotation.z = ts.cantZ + shudder;
    }
  }

  // 8 beveled molten-gold & obsidian shards peeling outward along radial normals
  const shards = slot.partLists.sgSolarShards;
  const sealFade = 1 - smoothstep(0.35, 1.0, ph.seal);
  const shardAppear = smoothstep(0.15, 0.95, ph.cut) * (0.18 + 0.82 * sealFade);
  if (shards) {
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const ss = SG_SOLAR_SHARD_SPECS[i];
      const travel = ph.shardBurst * ss.burstAmp;
      const hover = 0.022 * Math.sin(t * 3.6 + ss.seed + slot.phaseOffset);
      shard.position.set(
        ss.bx + ss.nx * (travel + hover),
        ss.by + ss.ny * (travel + hover),
        ss.bz + ss.nz * travel + 0.016 * Math.cos(t * 2.8 + ss.seed),
      );
      const peelTilt = ph.shardBurst * 0.85;
      shard.rotation.set(
        ss.rotX + ss.tiltX * peelTilt + 0.06 * Math.sin(t * 3.1 + ss.seed),
        ss.rotY + ss.tiltY * peelTilt,
        ss.rotZ + ss.tiltZ * peelTilt,
      );
      const sScale = clamp(shardAppear * (0.55 + 0.45 * Math.min(1.08, ph.openFrac + 0.35)), 0.05, 1.06);
      shard.scale.setScalar(sScale);
    }
  }

  // 4 unidirectional sweeping solar corona wisps
  const wisps = slot.partLists.sgSolarWisps;
  if (wisps) {
    const wispEnv = clamp(smoothstep(0.35, 1.0, ph.cut) * (1 - smoothstep(0.20, 1.0, ph.seal)), 0, 1);
    for (let i = 0; i < wisps.length; i++) {
      const wisp = wisps[i];
      const ws = SG_SOLAR_WISP_SPECS[i];
      const wave = Math.sin(t * 3.4 + ws.phase + slot.phaseOffset);
      const sx = clamp((0.68 + 0.34 * ph.lengthFrac) * (0.94 + 0.06 * wave), 0.12, 1.06);
      const sy = clamp((0.55 + 0.48 * ph.openFrac) * (0.94 - 0.05 * wave), 0.12, 1.06);
      wisp.scale.set(sx * wispEnv + 0.001, sy * wispEnv + 0.001, 0.88 + 0.12 * ph.surge);
      wisp.rotation.z = ws.signX * ws.signY * (0.04 * wave + 0.05 * ph.seal);
      wisp.visible = wispEnv > 0.02;
    }
  }

  // Razor horizontal ember flash cut-line
  const flashVisible = ph.flashIntensity > 0.02;
  slot.flashLayer.visible = flashVisible;
  const flashGroup = slot.parts.sgSolarFlash;
  if (flashGroup && flashVisible) {
    const sx = clamp(ph.flashLenScale, 0.15, 1.32);
    const sy = lerp(0.24, 1.15, clamp(ph.flashIntensity, 0, 1));
    flashGroup.scale.set(sx, sy, 1.0);
  }
}

function buildGlacialMirrorFractureSlot(ctx: RiftTearBuildCtx): void {
  // 1. Interior Layer: diamond-angled midnight-frost starry void + sapphire depth frame + frost Fresnel halo
  const voidGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.16, 0.54, 24, {
      jagAmp: 0.035,
      seed: 3.1,
      diamondSharpness: 0.85,
      cupDepth: 0.08,
    }),
  );
  const voidMesh = new THREE.Mesh(voidGeo, ctx.voidMat);
  voidMesh.name = 'sg_glacial_void_aperture';
  ctx.interiorLayer.add(voidMesh);
  ctx.parts.sgGlacialVoid = voidMesh;

  const backingGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.19, 0.56, 20, {
      jagAmp: 0.032,
      seed: 3.1,
      diamondSharpness: 0.85,
      cupDepth: 0.035,
    }),
  );
  const backingMesh = new THREE.Mesh(backingGeo, ctx.darkCoreMat);
  backingMesh.name = 'sg_glacial_void_backing';
  backingMesh.position.z = -0.046;
  ctx.interiorLayer.add(backingMesh);

  const depthRingGeo = ctx.trackGeo(
    buildRiftRingGeo(0.46, 0.54, 0.048, 8, {
      bevelRatio: 0.22,
    }),
  );
  const depthRing = new THREE.Mesh(depthRingGeo, ctx.darkCoreMat);
  depthRing.name = 'sg_glacial_depth_ring';
  depthRing.position.z = -0.032;
  depthRing.scale.set(1.90, 0.92, 1.0);
  ctx.interiorLayer.add(depthRing);

  const haloGeo = ctx.trackGeo(sgBuildCoronaHaloGeo(1.18, 0.56, 0.22, 8));
  const haloMesh = new THREE.Mesh(haloGeo, ctx.auraMat);
  haloMesh.name = 'sg_glacial_frost_halo';
  haloMesh.rotation.x = Math.PI * 0.5;
  ctx.interiorLayer.add(haloMesh);
  ctx.parts.sgGlacialHalo = haloMesh;

  // 2. Lip Layer: beveled sapphire mirror pane lips + frosted silver-cyan bevel rims + 4 radial crack spurs
  const upperLipGeo = ctx.trackGeo(
    buildRiftLipGeo(1.20, 0.54, 0.15, 0.09, 1, 22, {
      jagAmp: 0.035,
      seed: 3.1,
      diamondSharpness: 0.85,
      shade: SG_GLACIAL_LIP_SHADE,
    }),
  );
  const upperLip = new THREE.Mesh(upperLipGeo, ctx.shadedMat);
  upperLip.name = 'sg_glacial_lip_upper';
  ctx.lipLayer.add(upperLip);

  const lowerLipGeo = ctx.trackGeo(
    buildRiftLipGeo(1.20, 0.54, 0.15, 0.09, -1, 22, {
      jagAmp: 0.035,
      seed: 7.8,
      diamondSharpness: 0.85,
      shade: SG_GLACIAL_LIP_SHADE,
    }),
  );
  const lowerLip = new THREE.Mesh(lowerLipGeo, ctx.shadedMat);
  lowerLip.name = 'sg_glacial_lip_lower';
  ctx.lipLayer.add(lowerLip);

  const upperBevelGeo = ctx.trackGeo(
    buildRiftLipGeo(1.18, 0.51, 0.042, 0.042, 1, 22, {
      jagAmp: 0.034,
      seed: 3.1,
      diamondSharpness: 0.85,
      zOffset: 0.020,
    }),
  );
  const upperBevel = new THREE.Mesh(upperBevelGeo, ctx.primaryMat);
  upperBevel.name = 'sg_glacial_bevel_upper';
  ctx.lipLayer.add(upperBevel);

  const lowerBevelGeo = ctx.trackGeo(
    buildRiftLipGeo(1.18, 0.51, 0.042, 0.042, -1, 22, {
      jagAmp: 0.034,
      seed: 7.8,
      diamondSharpness: 0.85,
      zOffset: 0.020,
    }),
  );
  const lowerBevel = new THREE.Mesh(lowerBevelGeo, ctx.primaryMat);
  lowerBevel.name = 'sg_glacial_bevel_lower';
  ctx.lipLayer.add(lowerBevel);

  const upperRimGeo = ctx.trackGeo(
    buildRiftLipGeo(1.14, 0.53, 0.028, 0.028, 1, 20, {
      jagAmp: 0.032,
      seed: 3.1,
      diamondSharpness: 0.85,
      zOffset: -0.018,
    }),
  );
  const upperRim = new THREE.Mesh(upperRimGeo, ctx.secondaryMat);
  upperRim.name = 'sg_glacial_frost_rim_upper';
  ctx.lipLayer.add(upperRim);

  const lowerRimGeo = ctx.trackGeo(
    buildRiftLipGeo(1.14, 0.53, 0.028, 0.028, -1, 20, {
      jagAmp: 0.032,
      seed: 7.8,
      diamondSharpness: 0.85,
      zOffset: -0.018,
    }),
  );
  const lowerRim = new THREE.Mesh(lowerRimGeo, ctx.secondaryMat);
  lowerRim.name = 'sg_glacial_frost_rim_lower';
  ctx.lipLayer.add(lowerRim);

  // 4 angled crystalline radial crack hairline spurs
  const cracks: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_CRACK_SPECS.length; i++) {
    const cs = SG_GLACIAL_CRACK_SPECS[i];
    const crackGeo = ctx.trackGeo(
      buildRiftFinGeo(cs.length, cs.halfWidth, 0.012, 5, {
        taperStart: 0.18,
      }),
    );
    const crackMesh = new THREE.Mesh(crackGeo, cs.useSecondary ? ctx.secondaryMat : ctx.primaryMat);
    crackMesh.name = `sg_glacial_crack_${i}`;
    crackMesh.position.set(cs.x, cs.y, cs.z);
    crackMesh.rotation.set(0, cs.tiltY, cs.angleZ);
    ctx.lipLayer.add(crackMesh);
    cracks.push(crackMesh);
  }
  ctx.partLists.sgGlacialCracks = cracks;

  // 3. Shard Layer: 8 hovering beveled royal-sapphire glass-prism shards + 10 frost-needle motes
  const glacialShards: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SHARD_SPECS.length; i++) {
    const ss = SG_GLACIAL_SHARD_SPECS[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `sg_glacial_shard_${i}`;
    shardGroup.position.set(ss.bx, ss.by, ss.bz);
    shardGroup.rotation.set(ss.rotX, ss.rotY, ss.rotZ);

    const prismGeo = ctx.trackGeo(sgBuildFacetShardGeo(ss, 0x224a78, 0x96e0ff, 0.52, 0.24));
    const prismMesh = new THREE.Mesh(prismGeo, ctx.shadedMat);
    prismMesh.name = `sg_glacial_prism_body_${i}`;
    shardGroup.add(prismMesh);

    const bevelGeo = ctx.trackGeo(
      buildRiftFinGeo(ss.length * 0.90, ss.width * 0.20, ss.thickness * 0.40, 4, {
        symmetric: true,
      }),
    );
    const bevelMesh = new THREE.Mesh(bevelGeo, ss.useSecondaryGlow ? ctx.secondaryMat : ctx.primaryMat);
    bevelMesh.name = `sg_glacial_prism_bevel_${i}`;
    bevelMesh.rotation.z = Math.PI * 0.5;
    bevelMesh.position.set(-ss.width * 0.36, 0, ss.thickness * 0.26);
    shardGroup.add(bevelMesh);

    const glintGeo = ctx.trackGeo(
      buildRiftFinGeo(ss.length * 0.94, ss.width * 0.48, ss.thickness * 0.55, 4, {
        symmetric: true,
      }),
    );
    const glintMesh = new THREE.Mesh(glintGeo, ctx.auraMat);
    glintMesh.name = `sg_glacial_prism_glint_${i}`;
    glintMesh.rotation.z = Math.PI * 0.5;
    glintMesh.position.set(ss.width * 0.14, 0, ss.thickness * 0.34);
    shardGroup.add(glintMesh);

    ctx.shardLayer.add(shardGroup);
    glacialShards.push(shardGroup);
  }
  ctx.partLists.sgGlacialShards = glacialShards;

  // 10 drifting frost-needle motes orbiting delicately around the fractured mirror
  const needles: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_NEEDLE_SPECS.length; i++) {
    const ns = SG_GLACIAL_NEEDLE_SPECS[i];
    const needleGeo = ctx.trackGeo(
      buildRiftFinGeo(ns.length, ns.halfWidth, ns.halfWidth * 0.72, 4, {
        symmetric: true,
      }),
    );
    const needleMesh = new THREE.Mesh(needleGeo, ns.useSecondary ? ctx.secondaryMat : ctx.primaryMat);
    needleMesh.name = `sg_glacial_needle_${i}`;
    ctx.shardLayer.add(needleMesh);
    needles.push(needleMesh);
  }
  ctx.partLists.sgGlacialNeedles = needles;

  // 4. Flash Layer: razor-thin crystalline silver-cyan mirror cut-line + cross-glint
  const flashGroup = new THREE.Group();
  flashGroup.name = 'sg_glacial_flash_group';

  const bladeGeo = ctx.trackGeo(
    buildRiftFinGeo(2.38, 0.060, 0.022, 8, { symmetric: true }),
  );
  const bladeMesh = new THREE.Mesh(bladeGeo, ctx.primaryMat);
  bladeMesh.name = 'sg_glacial_flash_blade';
  flashGroup.add(bladeMesh);

  const coreGeo = ctx.trackGeo(
    buildRiftFinGeo(2.08, 0.026, 0.014, 8, { symmetric: true }),
  );
  const coreMesh = new THREE.Mesh(coreGeo, ctx.secondaryMat);
  coreMesh.name = 'sg_glacial_flash_core';
  coreMesh.position.z = 0.016;
  flashGroup.add(coreMesh);

  const crossVGeo = ctx.trackGeo(
    buildRiftFinGeo(0.68, 0.044, 0.015, 6, { symmetric: true }),
  );
  const crossV = new THREE.Mesh(crossVGeo, ctx.secondaryMat);
  crossV.name = 'sg_glacial_flash_cross_v';
  crossV.rotation.z = Math.PI * 0.5;
  crossV.position.z = 0.022;
  flashGroup.add(crossV);

  const crossDGeo = ctx.trackGeo(
    buildRiftFinGeo(0.46, 0.036, 0.014, 6, { symmetric: true }),
  );
  const crossD = new THREE.Mesh(crossDGeo, ctx.primaryMat);
  crossD.name = 'sg_glacial_flash_cross_d';
  crossD.rotation.z = -Math.PI * 0.25;
  crossD.position.z = 0.024;
  flashGroup.add(crossD);

  ctx.flashLayer.add(flashGroup);
  ctx.parts.sgGlacialFlash = flashGroup;
}

function animateGlacialMirrorFracture(slot: RiftTearSlot, ph: RiftTearPhaseState, t: number): void {
  const vis = clamp(ph.visibility, 0, 1);
  const hdrMul = 0.82 + 0.20 * ph.surge + 0.14 * ph.flashIntensity;
  setRiftHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMul,
    slot.primaryRgb[1] * hdrMul,
    slot.primaryRgb[2] * hdrMul,
    1.68,
  );
  setRiftHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMul,
    slot.secondaryRgb[1] * hdrMul,
    slot.secondaryRgb[2] * hdrMul,
    1.68,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.76 + 0.20 * Math.max(ph.surge, ph.flashIntensity)), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.20 * ph.surge), 0, 0.94);

  // Crisp 1.18x shatter snap-open & elastic seal
  slot.interiorLayer.scale.set(ph.lengthFrac, Math.max(0.05, ph.openFrac), 1.0);
  slot.lipLayer.scale.set(ph.lengthFrac, Math.max(0.08, ph.openFrac), 1.0);

  const halo = slot.parts.sgGlacialHalo;
  if (halo) {
    const shimmer = 0.96 + 0.05 * Math.sin(t * 3.8 + slot.phaseOffset);
    halo.scale.set(shimmer, 1.0, shimmer);
  }

  // 4 radial fracture hairlines extend sharply on snap and retract on seal
  const cracks = slot.partLists.sgGlacialCracks;
  if (cracks) {
    const crackGrow = clamp(smoothstep(0.25, 1.0, ph.cut) * (1 - smoothstep(0.30, 1.0, ph.seal)), 0.05, 1.0);
    for (let i = 0; i < cracks.length; i++) {
      cracks[i].scale.set(crackGrow, 0.72 + 0.28 * ph.surge, 1.0);
    }
  }

  // 8 beveled royal-sapphire glass-prism shards peeling outward & tilting cleanly in 3D on snap
  const shards = slot.partLists.sgGlacialShards;
  const sealFade = 1 - smoothstep(0.32, 1.0, ph.seal);
  const shardAppear = smoothstep(0.14, 0.92, ph.cut) * (0.16 + 0.84 * sealFade);
  if (shards) {
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const ss = SG_GLACIAL_SHARD_SPECS[i];
      const travel = ph.shardBurst * ss.burstAmp;
      const hover = 0.020 * Math.sin(t * 3.2 + ss.seed + slot.phaseOffset);
      shard.position.set(
        ss.bx + ss.nx * (travel + hover),
        ss.by + ss.ny * (travel + hover),
        ss.bz + ss.nz * travel + 0.018 * Math.cos(t * 2.5 + ss.seed),
      );
      const shatterTilt = ph.shardBurst * 0.92;
      shard.rotation.set(
        ss.rotX + ss.tiltX * shatterTilt + 0.05 * Math.sin(t * 2.9 + ss.seed),
        ss.rotY + ss.tiltY * shatterTilt + 0.06 * Math.cos(t * 2.4 + ss.seed),
        ss.rotZ + ss.tiltZ * shatterTilt,
      );
      const sScale = clamp(shardAppear * (0.56 + 0.44 * Math.min(1.08, ph.openFrac + 0.34)), 0.05, 1.05);
      shard.scale.setScalar(sScale);
    }
  }

  // 10 drifting frost-needle motes orbiting delicately around the fractured mirror (radius <= 1.50m)
  const needles = slot.partLists.sgGlacialNeedles;
  if (needles) {
    const needleVis = clamp(smoothstep(0.30, 1.0, ph.cut) * (1 - smoothstep(0.35, 1.0, ph.seal)), 0, 1);
    const orbitExpand = 0.80 + 0.24 * Math.min(1.22, ph.shardBurst);
    for (let i = 0; i < needles.length; i++) {
      const needle = needles[i];
      const ns = SG_GLACIAL_NEEDLE_SPECS[i];
      const a = ns.baseAngle + t * ns.orbitSpeed + slot.phaseOffset * 0.6;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = ca * ns.rx * orbitExpand;
      const py = sa * ns.ry * orbitExpand;
      const pz = ns.zBias + Math.sin(a * 1.5 + ns.phase) * ns.rz;
      needle.position.set(px, py, pz);
      // Tangent orientation along the orbital drift path
      const tangAngle = Math.atan2(ca * ns.ry, -sa * ns.rx);
      needle.rotation.set(0.28 * Math.sin(t * 2.6 + ns.phase), 0.35 * Math.cos(t * 2.2 + ns.phase), tangAngle);
      const nScale = clamp(needleVis * (0.72 + 0.28 * Math.sin(t * 4.6 + ns.phase)), 0.02, 1.02);
      needle.scale.setScalar(nScale);
      needle.visible = needleVis > 0.02;
    }
  }

  // Razor-thin crystalline silver-cyan mirror flash cut-line
  const flashVisible = ph.flashIntensity > 0.02;
  slot.flashLayer.visible = flashVisible;
  const flashGroup = slot.parts.sgGlacialFlash;
  if (flashGroup && flashVisible) {
    const sx = clamp(ph.flashLenScale, 0.15, 1.32);
    const sy = lerp(0.22, 1.12, clamp(ph.flashIntensity, 0, 1));
    flashGroup.scale.set(sx, sy, 1.0);
  }
}

interface TnShardAnimMeta {
  readonly baseX: number;
  readonly baseY: number;
  readonly baseZ: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly dirZ: number;
  readonly burstDist: number;
  readonly baseRotX: number;
  readonly baseRotY: number;
  readonly baseRotZ: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly phase: number;
}

interface TnArcAnimMeta {
  readonly baseX: number;
  readonly baseY: number;
  readonly baseZ: number;
  readonly phase: number;
  readonly freq: number;
  readonly tiltAmp: number;
}

interface TnRibbonAnimMeta {
  readonly baseX: number;
  readonly baseY: number;
  readonly baseZ: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly dirZ: number;
  readonly burstDist: number;
  readonly baseRotX: number;
  readonly baseRotY: number;
  readonly baseRotZ: number;
  readonly sweepDir: number;
  readonly phase: number;
}

interface TnToothAnimMeta {
  readonly side: 1 | -1;
  readonly baseRotX: number;
  readonly baseRotY: number;
  readonly baseRotZ: number;
  readonly phase: number;
}

interface TnRingAnimMeta {
  readonly orbitDir: number;
  readonly orbitSpeed: number;
  readonly tiltX: number;
  readonly tiltY: number;
  readonly phase: number;
}

interface TnVeinAnimMeta {
  readonly baseX: number;
  readonly baseY: number;
  readonly baseZ: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly dirZ: number;
  readonly burstDist: number;
  readonly baseRotZ: number;
  readonly phase: number;
}

// Non-uniformly spaced curve parameters so braided arcs & energy veins never look like uniform zigzags
const TN_ARC_T_SAMPLES: readonly number[] = [
  0.0, 0.045, 0.115, 0.185, 0.275, 0.355, 0.465,
  0.545, 0.635, 0.735, 0.805, 0.885, 0.945, 1.0,
];

const TN_VEIN_T_SAMPLES: readonly number[] = [
  0.0, 0.06, 0.15, 0.23, 0.34, 0.44, 0.57, 0.67, 0.78, 0.87, 0.94, 1.0,
];

function tnBuildOrganicArcPoints(
  gapHalfY: number,
  seed: number,
  kinkU: number,
  kinkAmp: number,
  zBow: number,
  braidPhase: number,
  braidAmp: number,
): { points: [number, number, number][]; radii: number[] } {
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i < TN_ARC_T_SAMPLES.length; i++) {
    const f = TN_ARC_T_SAMPLES[i];
    const env = Math.sin(f * Math.PI);
    const y = lerp(-gapHalfY, gapHalfY, f);
    // Multi-octave incommensurate harmonic drift + single localized micro-kink (zero uniform sawtooth)
    const driftX = (
      Math.sin(f * 3.17 + seed) * 0.54
      + Math.sin(f * 7.41 - seed * 1.37) * 0.29
      + Math.cos(f * 13.19 + seed * 2.11) * 0.17
    ) * 0.095 * env;
    const dk = (f - kinkU) / 0.085;
    const kinkX = Math.exp(-dk * dk) * kinkAmp;
    const braidX = Math.sin(f * Math.PI * 2.5 + braidPhase) * braidAmp * env;
    const braidZ = Math.cos(f * Math.PI * 2.5 + braidPhase) * braidAmp * 0.75 * env;
    const z = zBow * env + Math.sin(f * 5.23 + seed * 1.9) * 0.024 * env + braidZ;
    points.push([driftX + kinkX + braidX, y, z]);
    radii.push(lerp(0.006, 0.019, Math.pow(env, 0.72)));
  }
  return { points, radii };
}

function tnBuildWindRibbonPoints(
  spanHalfX: number,
  arcOffsetY: number,
  side: 1 | -1,
  zDepth: number,
  seed: number,
): { points: [number, number, number][]; radii: number[] } {
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  const count = 14;
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const env = Math.sin(f * Math.PI);
    const x = lerp(-spanHalfX, spanHalfX, f);
    const swirl = Math.sin(f * Math.PI * 1.35 + seed) * 0.075 * env;
    const y = side * (arcOffsetY * (0.28 + 0.72 * Math.pow(env, 0.82))) + swirl;
    const z = zDepth * Math.sin(f * Math.PI * 1.25 - 0.35 + seed * 0.4) * (0.35 + 0.65 * env);
    points.push([x, y, z]);
    radii.push(lerp(0.005, 0.026, Math.pow(env, 0.78)));
  }
  return { points, radii };
}

function tnBuildVeinPoints(
  length: number,
  seed: number,
  curveBiasY: number,
  zLift: number,
  kinkU: number,
  kinkAmp: number,
  offsetPhase: number,
  offsetAmp: number,
): { points: [number, number, number][]; radii: number[] } {
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i < TN_VEIN_T_SAMPLES.length; i++) {
    const f = TN_VEIN_T_SAMPLES[i];
    const x = f * length;
    const env = Math.sin(f * Math.PI);
    const organicY = (
      Math.sin(f * 3.43 + seed) * 0.56
      + Math.cos(f * 8.17 - seed * 1.61) * 0.28
      + Math.sin(f * 14.31 + seed * 2.27) * 0.16
    ) * 0.072 * env;
    const dk = (f - kinkU) / 0.09;
    const kinkY = Math.exp(-dk * dk) * kinkAmp;
    const y = curveBiasY * Math.pow(f, 1.35) + organicY + kinkY + Math.sin(f * 6.28 + offsetPhase) * offsetAmp * env;
    const z = zLift * Math.sin(f * Math.PI * 0.92) + Math.cos(f * 5.71 + seed) * 0.022 * env + Math.cos(f * 6.28 + offsetPhase) * offsetAmp * 0.65 * env;
    points.push([x, y, z]);
    radii.push(lerp(0.022, 0.004, Math.pow(f, 0.86)));
  }
  return { points, radii };
}

function tnBuildFacetedShardGeo(
  length: number,
  width: number,
  thickness: number,
  baseHex: number,
  rimHex: number,
  metallicSpec: number,
  seed: number,
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const rings: RiftLoftRing[] = [
    { y: -hl, rx: width * 0.14, rz: thickness * 0.18, xOffset: -width * 0.08, cragAmp: 0.06, cragSeed: seed },
    { y: -hl * 0.42, rx: width * 0.56, rz: thickness * 0.52, xOffset: width * 0.04, twist: 0.16, cragAmp: 0.11, cragSeed: seed + 1.1 },
    { y: hl * 0.06, rx: width * 0.62, rz: thickness * 0.58, xOffset: -width * 0.02, twist: 0.28, ridgeAmp: 0.08, ridgeFreq: 3, cragAmp: 0.10, cragSeed: seed + 2.3 },
    { y: hl * 0.58, rx: width * 0.36, rz: thickness * 0.34, xOffset: width * 0.06, twist: 0.40, cragAmp: 0.09, cragSeed: seed + 3.4 },
    { y: hl, rx: width * 0.07, rz: thickness * 0.09, xOffset: width * 0.09, twist: 0.48 },
  ];
  return buildRiftLoftGeo(rings, 5, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.30,
    metallicSpec,
    flatFacet: true,
  });
}

function tnBuildObsidianToothGeo(
  length: number,
  baseRadiusX: number,
  baseRadiusZ: number,
  curveX: number,
  seed: number,
): THREE.BufferGeometry {
  const rings: RiftLoftRing[] = [
    { y: 0.0, rx: baseRadiusX, rz: baseRadiusZ, cragAmp: 0.08, cragSeed: seed },
    { y: length * 0.28, rx: baseRadiusX * 0.82, rz: baseRadiusZ * 0.78, xOffset: curveX * 0.20, zOffset: 0.008, twist: 0.14, ridgeAmp: 0.10, ridgeFreq: 5, cragAmp: 0.10, cragSeed: seed + 1.4 },
    { y: length * 0.60, rx: baseRadiusX * 0.50, rz: baseRadiusZ * 0.46, xOffset: curveX * 0.55, zOffset: 0.015, twist: 0.26, cragAmp: 0.08, cragSeed: seed + 2.7 },
    { y: length * 0.84, rx: baseRadiusX * 0.22, rz: baseRadiusZ * 0.20, xOffset: curveX * 0.84, zOffset: 0.012, twist: 0.34 },
    { y: length, rx: 0.006, rz: 0.005, xOffset: curveX, zOffset: 0.006, twist: 0.42 },
  ];
  return buildRiftLoftGeo(rings, 5, 0x1a1226, 0x8a4ee0, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.34,
    metallicSpec: 0.48,
    flatFacet: true,
  });
}

function tnBuildVortexCollarGeo(): THREE.BufferGeometry {
  const rings: RiftLoftRing[] = [
    { y: -0.32, rx: 0.54, rz: 0.22, twist: 0.0, ridgeAmp: 0.03, ridgeFreq: 6 },
    { y: -0.18, rx: 0.80, rz: 0.34, twist: 0.14, ridgeAmp: 0.04, ridgeFreq: 6 },
    { y: -0.02, rx: 1.04, rz: 0.44, twist: 0.28, ridgeAmp: 0.045, ridgeFreq: 6 },
    { y: 0.12, rx: 1.15, rz: 0.49, twist: 0.40, ridgeAmp: 0.04, ridgeFreq: 6 },
    { y: 0.24, rx: 1.08, rz: 0.45, twist: 0.52, ridgeAmp: 0.03, ridgeFreq: 6 },
  ];
  return buildRiftLoftGeo(rings, 24, 0x30425c, 0x86c8f6, {
    capTop: false,
    capBottom: false,
    bakeColor: false,
  });
}

function tnBuildAbyssalCoronaGeo(): THREE.BufferGeometry {
  const rings: RiftLoftRing[] = [
    { y: -0.22, rx: 0.82, rz: 0.30, twist: 0.0, ridgeAmp: 0.035, ridgeFreq: 8 },
    { y: -0.08, rx: 1.08, rz: 0.42, twist: 0.08, ridgeAmp: 0.045, ridgeFreq: 8 },
    { y: 0.04, rx: 1.24, rz: 0.49, twist: 0.16, ridgeAmp: 0.05, ridgeFreq: 8 },
    { y: 0.14, rx: 1.18, rz: 0.46, twist: 0.22, ridgeAmp: 0.04, ridgeFreq: 8 },
    { y: 0.22, rx: 1.02, rz: 0.39, twist: 0.28, ridgeAmp: 0.025, ridgeFreq: 8 },
  ];
  return buildRiftLoftGeo(rings, 24, 0x1a1226, 0x8248d4, {
    capTop: false,
    capBottom: false,
    bakeColor: false,
  });
}

// ============================================================================
// Archetype 3: Tempest Void Slipstream
// ============================================================================

function buildTempestVoidSlipstreamSlot(ctx: RiftTearBuildCtx): void {
  // --- 1. interiorLayer: Swirling gale-tunnel aperture + grazing-Fresnel vortex collar cone ---
  const voidGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.22, 0.48, 26, {
      jagAmp: 0.044,
      seed: 2.2,
      curveY: -0.05,
      cupDepth: 0.12,
    }),
  );
  const voidMesh = new THREE.Mesh(voidGeo, ctx.voidMat);
  voidMesh.name = 'tn_tempest_void_aperture';
  ctx.interiorLayer.add(voidMesh);
  ctx.parts.tnTempestVoid = voidMesh;

  const throatBackGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.08, 0.39, 20, {
      jagAmp: 0.032,
      seed: 2.2,
      curveY: -0.05,
      cupDepth: 0.08,
    }),
  );
  const throatBackMesh = new THREE.Mesh(throatBackGeo, ctx.darkCoreMat);
  throatBackMesh.name = 'tn_tempest_throat_backing';
  throatBackMesh.position.set(0, 0, -0.085);
  ctx.interiorLayer.add(throatBackMesh);

  const vortexConeGeo = ctx.trackGeo(tnBuildVortexCollarGeo());
  const vortexCone = new THREE.Mesh(vortexConeGeo, ctx.auraMat);
  vortexCone.name = 'tn_tempest_vortex_collar';
  vortexCone.rotation.x = Math.PI * 0.5;
  vortexCone.position.set(0, -0.025, 0.02);
  ctx.interiorLayer.add(vortexCone);
  ctx.parts.tnTempestVortexCone = vortexCone;

  // --- 2. lipLayer: Twisted slate-bronze dimensional lips, bronze collar ribs & cyan/gold edges ---
  const lipSides: readonly (1 | -1)[] = [1, -1];
  for (let sIdx = 0; sIdx < lipSides.length; sIdx++) {
    const side = lipSides[sIdx];
    const sideTag = side > 0 ? 'upper' : 'lower';
    const matchSeed = side > 0 ? 2.2 : 6.9;

    const mainLipGeo = ctx.trackGeo(
      buildRiftLipGeo(1.26, 0.48, 0.16, 0.11, side, 26, {
        jagAmp: 0.044,
        seed: matchSeed,
        curveY: -0.05,
        shade: { baseHex: 0x30425c, rimHex: 0x86c8f6, metallicSpec: 0.44 },
      }),
    );
    const mainLip = new THREE.Mesh(mainLipGeo, ctx.shadedMat);
    mainLip.name = `tn_tempest_lip_${sideTag}`;
    ctx.lipLayer.add(mainLip);

    const bronzeRibGeo = ctx.trackGeo(
      buildRiftLipGeo(1.14, 0.545, 0.082, 0.084, side, 22, {
        jagAmp: 0.028,
        seed: side > 0 ? 3.4 : 8.1,
        curveY: -0.05,
        zOffset: side * 0.024,
        shade: { baseHex: 0x5c4622, rimHex: 0xdca840, metallicSpec: 0.48 },
      }),
    );
    const bronzeRib = new THREE.Mesh(bronzeRibGeo, ctx.shadedMat);
    bronzeRib.name = `tn_tempest_bronze_rib_${sideTag}`;
    ctx.lipLayer.add(bronzeRib);

    const cyanEdgeGeo = ctx.trackGeo(
      buildRiftLipGeo(1.24, 0.466, 0.034, 0.042, side, 26, {
        jagAmp: 0.044,
        seed: matchSeed,
        curveY: -0.05,
        zOffset: 0.020,
      }),
    );
    const cyanEdge = new THREE.Mesh(cyanEdgeGeo, ctx.primaryMat);
    cyanEdge.name = `tn_tempest_cyan_edge_${sideTag}`;
    ctx.lipLayer.add(cyanEdge);

    const goldEdgeGeo = ctx.trackGeo(
      buildRiftLipGeo(1.18, 0.496, 0.022, 0.032, side, 24, {
        jagAmp: 0.036,
        seed: matchSeed,
        curveY: -0.05,
        zOffset: -0.018,
      }),
    );
    const goldEdge = new THREE.Mesh(goldEdgeGeo, ctx.secondaryMat);
    goldEdge.name = `tn_tempest_gold_edge_${sideTag}`;
    ctx.lipLayer.add(goldEdge);
  }

  // Sculpted forged-bronze slipstream corner clasps flanking the slash tips
  const claspConfigs: readonly [number, number, number][] = [
    [-0.90, 0.16, 0.28],
    [0.90, -0.19, Math.PI + 0.28],
  ];
  for (let i = 0; i < claspConfigs.length; i++) {
    const [cx, cy, rotZ] = claspConfigs[i];
    const claspGeo = ctx.trackGeo(
      buildRiftFinGeo(0.32, 0.052, 0.034, 6, {
        symmetric: true,
        archY: 0.024,
        sweepZ: 0.025,
        shade: { baseHex: 0x5c4622, rimHex: 0xdca840, metallicSpec: 0.50 },
      }),
    );
    const clasp = new THREE.Mesh(claspGeo, ctx.shadedMat);
    clasp.name = `tn_tempest_bronze_clasp_${i}`;
    clasp.position.set(cx, cy, 0.03);
    clasp.rotation.z = rotZ;
    ctx.lipLayer.add(clasp);
  }

  // --- 3. shardLayer: 4 organic braided arcs, 4 swept wind ribbons, 6 beveled slate-bronze shards ---
  const tempestArcs: THREE.Object3D[] = [];
  const arcSpecs: readonly [number, number, number, number, number, boolean][] = [
    [-0.64, 0.34, 1.35, 0.34, 0.042, true],
    [-0.20, 0.46, 3.12, 0.62, -0.048, false],
    [0.24, 0.45, 5.08, 0.41, 0.050, true],
    [0.66, 0.33, 7.24, 0.68, -0.040, false],
  ];
  for (let i = 0; i < arcSpecs.length; i++) {
    const [ax, gapH, seed, kinkU, kinkAmp, isPrimary] = arcSpecs[i];
    const arcGroup = new THREE.Group();
    arcGroup.name = `tn_tempest_arc_${i}`;
    const curveY = -0.05 * Math.sin(clamp((ax + 1.22) / 2.44, 0, 1) * Math.PI);
    arcGroup.position.set(ax, curveY, 0.035);

    const mainArc = tnBuildOrganicArcPoints(gapH, seed, kinkU, kinkAmp, 0.065, i * 1.1, 0.014);
    const mainArcGeo = ctx.trackGeo(
      buildRiftTubeGeo(mainArc.points, mainArc.radii, 5, { aspect: 1.15, capEnds: true }),
    );
    const mainArcMesh = new THREE.Mesh(mainArcGeo, isPrimary ? ctx.primaryMat : ctx.secondaryMat);
    mainArcMesh.name = `tn_tempest_arc_main_${i}`;
    arcGroup.add(mainArcMesh);

    // Braided dark-indigo core filament intertwined cleanly with the bright arc
    const coreArc = tnBuildOrganicArcPoints(gapH * 0.98, seed, kinkU, kinkAmp * 0.85, 0.052, i * 1.1 + Math.PI, 0.018);
    for (let rIdx = 0; rIdx < coreArc.radii.length; rIdx++) {
      coreArc.radii[rIdx] *= 0.62;
    }
    const coreArcGeo = ctx.trackGeo(
      buildRiftTubeGeo(coreArc.points, coreArc.radii, 4, { aspect: 1.0, capEnds: true }),
    );
    const coreArcMesh = new THREE.Mesh(coreArcGeo, ctx.darkCoreMat);
    coreArcMesh.name = `tn_tempest_arc_core_${i}`;
    arcGroup.add(coreArcMesh);

    // Contrasting fine companion braid thread
    const braidArc = tnBuildOrganicArcPoints(gapH * 0.96, seed + 0.45, 1 - kinkU, -kinkAmp * 0.65, 0.078, i * 1.1 + 1.65, 0.022);
    for (let rIdx = 0; rIdx < braidArc.radii.length; rIdx++) {
      braidArc.radii[rIdx] *= 0.54;
    }
    const braidArcGeo = ctx.trackGeo(
      buildRiftTubeGeo(braidArc.points, braidArc.radii, 4, { aspect: 1.0, capEnds: true }),
    );
    const braidArcMesh = new THREE.Mesh(braidArcGeo, isPrimary ? ctx.secondaryMat : ctx.primaryMat);
    braidArcMesh.name = `tn_tempest_arc_braid_${i}`;
    arcGroup.add(braidArcMesh);

    const meta: TnArcAnimMeta = {
      baseX: ax,
      baseY: curveY,
      baseZ: 0.035,
      phase: i * 1.67 + 0.3,
      freq: 5.2 + i * 0.85,
      tiltAmp: 0.065 + (i % 2) * 0.02,
    };
    arcGroup.userData = meta;
    ctx.shardLayer.add(arcGroup);
    tempestArcs.push(arcGroup);
  }
  ctx.partLists.tnTempestArcs = tempestArcs;

  // 4 swept aerodynamic wind-streamer ribbons
  const tempestRibbons: THREE.Object3D[] = [];
  const ribbonSpecs: readonly [number, number, 1 | -1, number, number, number][] = [
    [1.12, 0.56, 1, 0.14, 0.4, 0],
    [1.06, 0.60, -1, -0.14, 2.1, 1],
    [1.20, 0.46, 1, -0.16, 3.8, 2],
    [1.14, 0.50, -1, 0.16, 5.2, 0],
  ];
  for (let i = 0; i < ribbonSpecs.length; i++) {
    const [spanX, offY, side, zD, seed, matKind] = ribbonSpecs[i];
    const ribGroup = new THREE.Group();
    ribGroup.name = `tn_tempest_ribbon_${i}`;

    const ribData = tnBuildWindRibbonPoints(spanX, offY, side, zD, seed);
    const ribGeo = ctx.trackGeo(
      buildRiftTubeGeo(ribData.points, ribData.radii, 5, { aspect: 2.6, capEnds: true }),
    );
    const ribMat = matKind === 0 ? ctx.auraMat : matKind === 1 ? ctx.primaryMat : ctx.secondaryMat;
    const ribMesh = new THREE.Mesh(ribGeo, ribMat);
    ribMesh.name = `tn_tempest_ribbon_stream_${i}`;
    ribGroup.add(ribMesh);

    // Aerodynamic leading wind-vane fin hugging the outer curve
    const finGeo = ctx.trackGeo(
      buildRiftFinGeo(0.74, 0.034, 0.014, 7, {
        symmetric: true,
        archY: side * 0.065,
        sweepZ: zD * 0.45,
      }),
    );
    const finMat = matKind === 2 ? ctx.primaryMat : ctx.secondaryMat;
    const finMesh = new THREE.Mesh(finGeo, finMat);
    finMesh.name = `tn_tempest_ribbon_vane_${i}`;
    finMesh.position.set(side * 0.18, side * (offY * 0.94), zD * 0.55);
    finMesh.rotation.z = side * -0.12;
    ribGroup.add(finMesh);

    const meta: TnRibbonAnimMeta = {
      baseX: 0,
      baseY: side * 0.03,
      baseZ: 0,
      dirX: 0,
      dirY: side * 0.085,
      dirZ: zD * 0.35,
      burstDist: 1.0,
      baseRotX: side * 0.08,
      baseRotY: (i % 2 === 0 ? 1 : -1) * 0.10,
      baseRotZ: side * 0.05,
      sweepDir: i % 2 === 0 ? 1 : -1,
      phase: i * 1.45 + 0.6,
    };
    ribGroup.userData = meta;
    ctx.shardLayer.add(ribGroup);
    tempestRibbons.push(ribGroup);
  }
  ctx.partLists.tnTempestRibbons = tempestRibbons;

  // 6 beveled slate-and-bronze dimensional shards peeling outward along the gale
  const tempestShards: THREE.Object3D[] = [];
  const shardSpecs: readonly [number, number, number, number, number, number, number][] = [
    [-0.96, 0.44, 0.10, 0.25, 0.12, 0.048, 0.45],
    [-0.36, 0.68, -0.08, 0.23, 0.11, 0.044, 0.15],
    [0.44, 0.64, 0.11, 0.26, 0.12, 0.046, -0.22],
    [0.98, -0.38, -0.09, 0.24, 0.11, 0.046, -0.52],
    [0.32, -0.68, 0.09, 0.25, 0.12, 0.044, 0.24],
    [-0.50, -0.62, -0.10, 0.23, 0.11, 0.045, -0.36],
  ];
  for (let i = 0; i < shardSpecs.length; i++) {
    const [bx, by, bz, len, wid, thick, rotZ] = shardSpecs[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `tn_tempest_shard_${i}`;

    const isBronzePrimary = i % 2 === 1;
    const bodyGeo = ctx.trackGeo(
      tnBuildFacetedShardGeo(
        len,
        wid,
        thick,
        isBronzePrimary ? 0x5c4622 : 0x30425c,
        isBronzePrimary ? 0xdca840 : 0x86c8f6,
        isBronzePrimary ? 0.48 : 0.45,
        1.7 + i * 2.3,
      ),
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, ctx.shadedMat);
    bodyMesh.name = `tn_tempest_shard_body_${i}`;
    shardGroup.add(bodyMesh);

    const trimGeo = ctx.trackGeo(
      buildRiftFinGeo(len * 0.88, wid * 0.26, thick * 0.42, 5, {
        symmetric: true,
        shade: {
          baseHex: isBronzePrimary ? 0x30425c : 0x5c4622,
          rimHex: isBronzePrimary ? 0x86c8f6 : 0xdca840,
          metallicSpec: 0.48,
        },
      }),
    );
    const trimMesh = new THREE.Mesh(trimGeo, ctx.shadedMat);
    trimMesh.name = `tn_tempest_shard_trim_${i}`;
    trimMesh.rotation.z = Math.PI * 0.5;
    trimMesh.position.set(wid * 0.22, 0, thick * 0.22);
    shardGroup.add(trimMesh);

    const edgeGeo = ctx.trackGeo(
      buildRiftFinGeo(len * 0.92, 0.015, 0.012, 5, { symmetric: true }),
    );
    const edgeMesh = new THREE.Mesh(edgeGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    edgeMesh.name = `tn_tempest_shard_edge_${i}`;
    edgeMesh.rotation.z = Math.PI * 0.5;
    edgeMesh.position.set(-wid * 0.28, 0, 0.008);
    shardGroup.add(edgeMesh);

    const radialLen = Math.max(1e-4, Math.hypot(bx, by, bz));
    const meta: TnShardAnimMeta = {
      baseX: bx,
      baseY: by,
      baseZ: bz,
      dirX: bx / radialLen,
      dirY: by / radialLen,
      dirZ: (bz / radialLen) * 0.85,
      burstDist: 0.19,
      baseRotX: (i % 2 === 0 ? 1 : -1) * 0.24,
      baseRotY: (i % 3 - 1) * 0.32,
      baseRotZ: rotZ,
      spinX: (i % 2 === 0 ? 1 : -1) * 0.42,
      spinY: (i % 2 === 0 ? -1 : 1) * 0.55,
      spinZ: (i % 3 - 1) * 0.36,
      phase: i * 1.18 + 0.4,
    };
    shardGroup.userData = meta;
    shardGroup.position.set(bx, by, bz);
    ctx.shardLayer.add(shardGroup);
    tempestShards.push(shardGroup);
  }
  ctx.partLists.tnTempestShards = tempestShards;

  // --- 4. flashLayer: Electric cyan-gold razor cut-line ---
  const flashGroup = new THREE.Group();
  flashGroup.name = 'tn_tempest_flash_group';

  const flashCyanGeo = ctx.trackGeo(
    buildRiftFinGeo(2.8, 0.065, 0.024, 8, { symmetric: true }),
  );
  const flashCyan = new THREE.Mesh(flashCyanGeo, ctx.primaryMat);
  flashCyan.name = 'tn_tempest_flash_cyan';
  flashGroup.add(flashCyan);

  const flashGoldGeo = ctx.trackGeo(
    buildRiftFinGeo(2.44, 0.036, 0.030, 8, { symmetric: true }),
  );
  const flashGold = new THREE.Mesh(flashGoldGeo, ctx.secondaryMat);
  flashGold.name = 'tn_tempest_flash_gold';
  flashGold.position.set(0, 0, 0.006);
  flashGroup.add(flashGold);

  const flashCoreGeo = ctx.trackGeo(
    buildRiftFinGeo(2.58, 0.044, 0.016, 6, { symmetric: true }),
  );
  const flashCore = new THREE.Mesh(flashCoreGeo, ctx.darkCoreMat);
  flashCore.name = 'tn_tempest_flash_core';
  flashCore.position.set(0, 0, -0.016);
  flashGroup.add(flashCore);

  ctx.flashLayer.add(flashGroup);
  ctx.parts.tnTempestFlash = flashGroup;
}

function animateTempestVoidSlipstream(slot: RiftTearSlot, ph: RiftTearPhaseState, t: number): void {
  const po = slot.phaseOffset;
  const vis = ph.visibility;

  // Clamp HDR strictly <= 1.68 with crisp storm-surge modulation
  const pBoost = 0.84 + 0.18 * ph.surge + 0.14 * ph.flashIntensity;
  const sBoost = 0.82 + 0.20 * ph.surge + 0.16 * Math.sin(t * 7.4 + po) * 0.5 + 0.08;
  setRiftHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.68,
  );
  setRiftHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.68,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.12 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.82 + 0.14 * ph.surge), 0, 0.96);
  slot.darkCoreMat.opacity = clamp(vis * 0.94, 0, 0.96);

  // Aperture & lips articulate cleanly with (lengthFrac, openFrac, 1.0)
  slot.interiorLayer.scale.set(ph.lengthFrac, ph.openFrac, 1.0);
  slot.lipLayer.scale.set(ph.lengthFrac, ph.openFrac, 1.0);

  const vortexCone = slot.parts.tnTempestVortexCone;
  if (vortexCone) {
    vortexCone.rotation.x = Math.PI * 0.5 + Math.sin(t * 3.1 + po) * 0.04;
    vortexCone.rotation.z = Math.sin(t * 4.4 + po) * 0.055;
    vortexCone.scale.set(1.0, 0.86 + 0.20 * ph.surge, 1.0);
  }

  // Braided cobalt-gold arc filaments span dynamically across the opening gap
  const arcs = slot.partLists.tnTempestArcs;
  if (arcs) {
    const arcVisible = ph.openFrac > 0.10 && vis > 0.02;
    const sx = clamp(ph.lengthFrac, 0.24, 1.14);
    const sy = clamp(ph.openFrac, 0.08, 1.19);
    for (let i = 0; i < arcs.length; i++) {
      const arc = arcs[i];
      const m = arc.userData as TnArcAnimMeta;
      arc.visible = arcVisible;
      const pulse = 0.5 + 0.5 * Math.sin(t * m.freq + m.phase + po);
      arc.position.set(
        m.baseX * sx,
        m.baseY * sy,
        m.baseZ + Math.sin(t * 6.2 + m.phase) * 0.022,
      );
      arc.rotation.set(
        Math.sin(t * 4.8 + m.phase) * 0.08,
        Math.cos(t * 5.4 + m.phase) * 0.10,
        Math.sin(t * 7.1 + m.phase + po) * m.tiltAmp,
      );
      arc.scale.set(0.86 + 0.26 * pulse, sy, 0.82 + 0.28 * pulse);
    }
  }

  // Swept aerodynamic wind-streamer ribbons
  const ribbons = slot.partLists.tnTempestRibbons;
  if (ribbons) {
    const burst = clamp(ph.shardBurst, 0.0, 1.38);
    const ribScale = clamp(lerp(0.32, 1.02, clamp(ph.openFrac, 0, 1.05)) * (1 - 0.16 * ph.seal), 0.12, 1.06);
    for (let i = 0; i < ribbons.length; i++) {
      const rib = ribbons[i];
      const m = rib.userData as TnRibbonAnimMeta;
      const wave = Math.sin(t * 4.6 + m.phase + po);
      const lift = Math.cos(t * 3.8 + m.phase + po);
      rib.position.set(
        m.baseX + m.dirX * burst,
        m.baseY + m.dirY * burst + wave * 0.025,
        m.baseZ + m.dirZ * burst,
      );
      rib.rotation.set(
        m.baseRotX + lift * 0.09,
        m.baseRotY + wave * 0.12 * m.sweepDir,
        m.baseRotZ + wave * 0.08 * m.sweepDir,
      );
      rib.scale.set(
        clamp(ph.lengthFrac * 0.96, 0.28, 1.06),
        ribScale,
        clamp(0.75 + 0.25 * ph.surge, 0.5, 1.04),
      );
    }
  }

  // 6 beveled slate-bronze shards peeling outward along the gale (max radius <= 1.54m)
  const shards = slot.partLists.tnTempestShards;
  if (shards) {
    const burst = clamp(ph.shardBurst, 0.0, 1.38);
    const shardScale = clamp(smoothstep(0.02, 0.22, ph.u) * (1 - 0.34 * ph.seal), 0.05, 1.0);
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const m = sh.userData as TnShardAnimMeta;
      const drift = Math.sin(t * 3.4 + m.phase + po) * 0.028;
      const dist = m.burstDist * burst;
      sh.position.set(
        m.baseX + m.dirX * dist,
        m.baseY + m.dirY * dist + drift,
        m.baseZ + m.dirZ * dist,
      );
      const spinT = burst * 0.65 + t * 0.45;
      sh.rotation.set(
        m.baseRotX + m.spinX * spinT,
        m.baseRotY + m.spinY * spinT,
        m.baseRotZ + m.spinZ * spinT,
      );
      sh.scale.setScalar(shardScale);
    }
  }

  // Razor cyan-gold slash flash cut-line (clamped X scale <= 1.14 so max radius <= 1.60m)
  const flash = slot.parts.tnTempestFlash;
  if (flash) {
    const fi = ph.flashIntensity;
    const showFlash = fi > 0.008 && vis > 0.008;
    flash.visible = showFlash;
    if (showFlash) {
      const fx = clamp(ph.flashLenScale, 0.16, 1.14);
      const fy = lerp(0.32, 1.38, fi);
      flash.scale.set(fx, fy, lerp(0.55, 1.25, fi));
      flash.rotation.z = Math.sin(t * 14.0 + po) * 0.012;
    }
  }
}

// ============================================================================
// Archetype 4: Nightlord Destined Fissure
// ============================================================================

function buildNightlordDestinedFissureSlot(ctx: RiftTearBuildCtx): void {
  // --- 1. interiorLayer: Cosmic starfield-void aperture + pitch-obsidian backing + abyssal corona ---
  const voidGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.30, 0.46, 28, {
      jagAmp: 0.058,
      seed: 4.5,
      curveY: 0.05,
      cupDepth: 0.09,
    }),
  );
  const voidMesh = new THREE.Mesh(voidGeo, ctx.voidMat);
  voidMesh.name = 'tn_nightlord_void_aperture';
  ctx.interiorLayer.add(voidMesh);
  ctx.parts.tnNightlordVoid = voidMesh;

  const backingGeo = ctx.trackGeo(
    buildRiftApertureGeo(1.24, 0.42, 24, {
      jagAmp: 0.048,
      seed: 4.5,
      curveY: 0.05,
      cupDepth: 0.13,
    }),
  );
  const backingMesh = new THREE.Mesh(backingGeo, ctx.darkCoreMat);
  backingMesh.name = 'tn_nightlord_obsidian_backing';
  backingMesh.position.set(0, 0, -0.055);
  ctx.interiorLayer.add(backingMesh);
  ctx.parts.tnNightlordBacking = backingMesh;

  const coronaGeo = ctx.trackGeo(tnBuildAbyssalCoronaGeo());
  const coronaMesh = new THREE.Mesh(coronaGeo, ctx.auraMat);
  coronaMesh.name = 'tn_nightlord_abyssal_corona';
  coronaMesh.rotation.x = Math.PI * 0.5;
  coronaMesh.position.set(0, 0.025, 0.01);
  ctx.interiorLayer.add(coronaMesh);
  ctx.parts.tnNightlordCorona = coronaMesh;

  // --- 2. lipLayer: Heavy jagged obsidian lips, eclipse-gold seam, amethyst outer rim & 10 teeth ---
  const lipSides: readonly (1 | -1)[] = [1, -1];
  for (let sIdx = 0; sIdx < lipSides.length; sIdx++) {
    const side = lipSides[sIdx];
    const sideTag = side > 0 ? 'upper' : 'lower';
    const matchSeed = side > 0 ? 4.5 : 9.2;

    const mainLipGeo = ctx.trackGeo(
      buildRiftLipGeo(1.34, 0.46, 0.17, 0.11, side, 28, {
        jagAmp: 0.058,
        seed: matchSeed,
        curveY: 0.05,
        shade: { baseHex: 0x1a1226, rimHex: 0x8248d4, metallicSpec: 0.46 },
      }),
    );
    const mainLip = new THREE.Mesh(mainLipGeo, ctx.shadedMat);
    mainLip.name = `tn_nightlord_lip_${sideTag}`;
    ctx.lipLayer.add(mainLip);

    const goldSeamGeo = ctx.trackGeo(
      buildRiftLipGeo(1.31, 0.446, 0.036, 0.044, side, 28, {
        jagAmp: 0.058,
        seed: matchSeed,
        curveY: 0.05,
        zOffset: 0.022,
      }),
    );
    const goldSeam = new THREE.Mesh(goldSeamGeo, ctx.secondaryMat);
    goldSeam.name = `tn_nightlord_gold_seam_${sideTag}`;
    ctx.lipLayer.add(goldSeam);

    const amethystRimGeo = ctx.trackGeo(
      buildRiftLipGeo(1.32, 0.542, 0.042, 0.038, side, 26, {
        jagAmp: 0.062,
        seed: side > 0 ? 5.7 : 10.4,
        curveY: 0.05,
        zOffset: -0.018,
      }),
    );
    const amethystRim = new THREE.Mesh(amethystRimGeo, ctx.primaryMat);
    amethystRim.name = `tn_nightlord_amethyst_rim_${sideTag}`;
    ctx.lipLayer.add(amethystRim);
  }

  // 10 jagged gilded-obsidian fracture teeth (5 upper, 5 lower) lining the cosmic maw
  const nightlordTeeth: THREE.Object3D[] = [];
  const toothSpecs: readonly [number, 1 | -1, number, number, number][] = [
    [-0.78, 1, 0.17, 0.046, 0.024],
    [-0.38, 1, 0.24, 0.056, 0.030],
    [0.02, 1, 0.27, 0.060, -0.014],
    [0.42, 1, 0.23, 0.054, -0.028],
    [0.80, 1, 0.17, 0.044, -0.022],
    [-0.72, -1, 0.18, 0.046, 0.020],
    [-0.30, -1, 0.24, 0.056, 0.026],
    [0.12, -1, 0.26, 0.058, -0.018],
    [0.50, -1, 0.22, 0.052, -0.026],
    [0.84, -1, 0.16, 0.042, -0.020],
  ];
  for (let i = 0; i < toothSpecs.length; i++) {
    const [tx, side, tLen, tRad, curveX] = toothSpecs[i];
    const uFrac = clamp((tx + 1.30) / 2.60, 0.05, 0.95);
    const env = Math.pow(Math.sin(uFrac * Math.PI), 1.15);
    const spineY = 0.05 * Math.sin(uFrac * Math.PI);
    const anchorY = spineY + side * (0.46 * env + 0.018);

    const toothGroup = new THREE.Group();
    toothGroup.name = `tn_nightlord_tooth_${i}`;
    toothGroup.position.set(tx, anchorY, 0.018);

    const fangGeo = ctx.trackGeo(
      tnBuildObsidianToothGeo(tLen, tRad, tRad * 0.76, curveX, 2.1 + i * 1.9),
    );
    const fangMesh = new THREE.Mesh(fangGeo, ctx.shadedMat);
    fangMesh.name = `tn_nightlord_tooth_fang_${i}`;
    toothGroup.add(fangMesh);

    // Inlaid antique-gold rune ridge along the fang's front bevel
    const runeGeo = ctx.trackGeo(
      buildRiftFinGeo(tLen * 0.84, tRad * 0.24, 0.014, 5, {
        symmetric: false,
        archY: curveX * 0.52,
        taperStart: 0.26,
      }),
    );
    const runeMesh = new THREE.Mesh(runeGeo, ctx.secondaryMat);
    runeMesh.name = `tn_nightlord_tooth_rune_${i}`;
    runeMesh.rotation.z = Math.PI * 0.5;
    runeMesh.position.set(0, tLen * 0.06, tRad * 0.62);
    toothGroup.add(runeMesh);

    // Upper teeth point downward (-Y) into the rift; lower teeth point upward (+Y)
    const baseRotZ = side > 0 ? Math.PI - tx * 0.14 : -tx * 0.14;
    const baseRotX = side > 0 ? 0.14 : -0.14;
    const baseRotY = tx * 0.12;
    toothGroup.rotation.set(baseRotX, baseRotY, baseRotZ);

    const meta: TnToothAnimMeta = {
      side,
      baseRotX,
      baseRotY,
      baseRotZ,
      phase: i * 0.92 + 0.25,
    };
    toothGroup.userData = meta;
    ctx.lipLayer.add(toothGroup);
    nightlordTeeth.push(toothGroup);
  }
  ctx.partLists.tnNightlordTeeth = nightlordTeeth;

  // --- 3. shardLayer: 2 orbiting eclipse ring-halves, 4 searing veins, 8 obsidian-gold splinters ---
  const nightlordRings: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    const startA = i === 0 ? 0.14 : Math.PI + 0.14;
    const arcA = Math.PI * 0.86;
    const ringGroup = new THREE.Group();
    ringGroup.name = `tn_nightlord_ring_${i}`;

    const ringMainGeo = ctx.trackGeo(
      buildRiftRingGeo(0.96, 1.14, 0.048, 20, {
        startAngle: startA,
        arcAngle: arcA,
        scallopFreq: 8,
        scallopAmp: 0.016,
        shade: { baseHex: 0x6c4c1c, rimHex: 0xebb844, metallicSpec: 0.50 },
      }),
    );
    const ringMain = new THREE.Mesh(ringMainGeo, ctx.shadedMat);
    ringMain.name = `tn_nightlord_ring_body_${i}`;
    ringGroup.add(ringMain);

    const ringGoldGeo = ctx.trackGeo(
      buildRiftRingGeo(0.928, 0.964, 0.032, 20, {
        startAngle: startA + 0.03,
        arcAngle: arcA - 0.06,
      }),
    );
    const ringGold = new THREE.Mesh(ringGoldGeo, ctx.secondaryMat);
    ringGold.name = `tn_nightlord_ring_gold_edge_${i}`;
    ringGroup.add(ringGold);

    const ringAmethystGeo = ctx.trackGeo(
      buildRiftRingGeo(1.136, 1.174, 0.026, 20, {
        startAngle: startA + 0.05,
        arcAngle: arcA - 0.10,
      }),
    );
    const ringAmethyst = new THREE.Mesh(ringAmethystGeo, ctx.primaryMat);
    ringAmethyst.name = `tn_nightlord_ring_amethyst_edge_${i}`;
    ringGroup.add(ringAmethyst);

    // Fractured obsidian break-clasps at both broken tips of each eclipse ring-half
    const endAngles: readonly number[] = [startA, startA + arcA];
    for (let eIdx = 0; eIdx < endAngles.length; eIdx++) {
      const ang = endAngles[eIdx];
      const capGeo = ctx.trackGeo(
        buildRiftFinGeo(0.18, 0.046, 0.034, 4, {
          symmetric: true,
          shade: { baseHex: 0x1a1226, rimHex: 0x8248d4, metallicSpec: 0.46 },
        }),
      );
      const capMesh = new THREE.Mesh(capGeo, ctx.shadedMat);
      capMesh.name = `tn_nightlord_ring_clasp_${i}_${eIdx}`;
      capMesh.position.set(Math.cos(ang) * 1.05, Math.sin(ang) * 1.05, 0);
      capMesh.rotation.z = ang + Math.PI * 0.5;
      ringGroup.add(capMesh);
    }

    const meta: TnRingAnimMeta = {
      orbitDir: i === 0 ? 1 : -1,
      orbitSpeed: i === 0 ? 0.52 : 0.44,
      tiltX: i === 0 ? 0.28 : -0.32,
      tiltY: i === 0 ? -0.22 : 0.26,
      phase: i * 2.15,
    };
    ringGroup.userData = meta;
    ctx.shardLayer.add(ringGroup);
    nightlordRings.push(ringGroup);
  }
  ctx.partLists.tnNightlordRings = nightlordRings;

  // 4 crimson-amethyst & eclipse-gold searing energy veins flaring from fissure tips & flanks
  const nightlordVeins: THREE.Object3D[] = [];
  const veinSpecs: readonly [number, number, number, number, number, number, boolean][] = [
    [0.86, 0.14, 0.04, 0.48, 0.16, 1.4, true],
    [-0.86, -0.10, -0.04, 0.48, Math.PI + 0.14, 3.2, false],
    [0.18, 0.46, 0.06, 0.46, Math.PI * 0.44, 5.1, false],
    [-0.22, -0.44, -0.05, 0.46, -Math.PI * 0.56, 6.8, true],
  ];
  for (let i = 0; i < veinSpecs.length; i++) {
    const [bx, by, bz, vLen, rotZ, seed, isAmethyst] = veinSpecs[i];
    const veinGroup = new THREE.Group();
    veinGroup.name = `tn_nightlord_vein_${i}`;

    const mainVein = tnBuildVeinPoints(vLen, seed, (i % 2 === 0 ? 1 : -1) * 0.06, 0.05, 0.48, 0.036, i * 1.3, 0.008);
    const mainVeinGeo = ctx.trackGeo(
      buildRiftTubeGeo(mainVein.points, mainVein.radii, 5, { aspect: 1.25, capEnds: true }),
    );
    const mainVeinMesh = new THREE.Mesh(mainVeinGeo, isAmethyst ? ctx.primaryMat : ctx.secondaryMat);
    mainVeinMesh.name = `tn_nightlord_vein_glow_${i}`;
    veinGroup.add(mainVeinMesh);

    const coreVein = tnBuildVeinPoints(vLen * 0.92, seed + 0.4, (i % 2 === 0 ? 1 : -1) * 0.04, 0.03, 0.52, -0.024, i * 1.3 + Math.PI, 0.014);
    for (let rIdx = 0; rIdx < coreVein.radii.length; rIdx++) {
      coreVein.radii[rIdx] *= 0.58;
    }
    const coreVeinGeo = ctx.trackGeo(
      buildRiftTubeGeo(coreVein.points, coreVein.radii, 4, { aspect: 1.0, capEnds: true }),
    );
    const coreVeinMesh = new THREE.Mesh(coreVeinGeo, ctx.darkCoreMat);
    coreVeinMesh.name = `tn_nightlord_vein_core_${i}`;
    veinGroup.add(coreVeinMesh);

    const rLen = Math.max(1e-4, Math.hypot(bx, by, bz));
    const meta: TnVeinAnimMeta = {
      baseX: bx,
      baseY: by,
      baseZ: bz,
      dirX: bx / rLen,
      dirY: by / rLen,
      dirZ: bz / rLen,
      burstDist: 0.14,
      baseRotZ: rotZ,
      phase: i * 1.54 + 0.2,
    };
    veinGroup.userData = meta;
    veinGroup.position.set(bx, by, bz);
    veinGroup.rotation.z = rotZ;
    ctx.shardLayer.add(veinGroup);
    nightlordVeins.push(veinGroup);
  }
  ctx.partLists.tnNightlordVeins = nightlordVeins;

  // 8 tumbling faceted obsidian-gold fracture splinters bursting along radial normals
  const nightlordShards: THREE.Object3D[] = [];
  const nlShardSpecs: readonly [number, number, number, number, number, number, number][] = [
    [-0.98, 0.42, 0.11, 0.23, 0.10, 0.044, 0.52],
    [-0.52, 0.72, -0.10, 0.24, 0.11, 0.046, 0.18],
    [0.14, 0.78, 0.12, 0.22, 0.10, 0.042, -0.14],
    [0.78, 0.58, -0.09, 0.25, 0.11, 0.046, -0.44],
    [1.00, -0.36, 0.10, 0.23, 0.10, 0.044, -0.62],
    [0.54, -0.70, -0.11, 0.24, 0.11, 0.045, 0.26],
    [-0.18, -0.76, 0.09, 0.22, 0.10, 0.042, -0.20],
    [-0.78, -0.54, -0.10, 0.24, 0.10, 0.045, 0.48],
  ];
  for (let i = 0; i < nlShardSpecs.length; i++) {
    const [bx, by, bz, len, wid, thick, rotZ] = nlShardSpecs[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `tn_nightlord_shard_${i}`;

    const isGilded = i % 3 === 0;
    const bodyGeo = ctx.trackGeo(
      tnBuildFacetedShardGeo(
        len,
        wid,
        thick,
        isGilded ? 0x6c4c1c : 0x1a1226,
        isGilded ? 0xebb844 : 0x8a4ee0,
        isGilded ? 0.50 : 0.47,
        4.1 + i * 2.1,
      ),
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, ctx.shadedMat);
    bodyMesh.name = `tn_nightlord_shard_body_${i}`;
    shardGroup.add(bodyMesh);

    const inlayGeo = ctx.trackGeo(
      buildRiftFinGeo(len * 0.90, 0.017, 0.014, 5, { symmetric: true }),
    );
    const inlayMesh = new THREE.Mesh(inlayGeo, i % 2 === 0 ? ctx.secondaryMat : ctx.primaryMat);
    inlayMesh.name = `tn_nightlord_shard_seam_${i}`;
    inlayMesh.rotation.z = Math.PI * 0.5;
    inlayMesh.position.set(wid * 0.18, 0, thick * 0.28);
    shardGroup.add(inlayMesh);

    const rLen = Math.max(1e-4, Math.hypot(bx, by, bz));
    const meta: TnShardAnimMeta = {
      baseX: bx,
      baseY: by,
      baseZ: bz,
      dirX: bx / rLen,
      dirY: by / rLen,
      dirZ: (bz / rLen) * 0.85,
      burstDist: 0.20,
      baseRotX: (i % 2 === 0 ? 1 : -1) * 0.28,
      baseRotY: ((i % 3) - 1) * 0.35,
      baseRotZ: rotZ,
      spinX: (i % 2 === 0 ? 1 : -1) * 0.62,
      spinY: (i % 2 === 0 ? -1 : 1) * 0.74,
      spinZ: (i % 2 === 0 ? 1 : -1) * 0.48,
      phase: i * 1.07 + 0.5,
    };
    shardGroup.userData = meta;
    shardGroup.position.set(bx, by, bz);
    ctx.shardLayer.add(shardGroup);
    nightlordShards.push(shardGroup);
  }
  ctx.partLists.tnNightlordShards = nightlordShards;

  // --- 4. flashLayer: Blazing Nightreign destined-gold & royal-amethyst spatial cleave flash-line ---
  const flashGroup = new THREE.Group();
  flashGroup.name = 'tn_nightlord_flash_group';

  const flashGoldGeo = ctx.trackGeo(
    buildRiftFinGeo(2.9, 0.072, 0.026, 8, { symmetric: true }),
  );
  const flashGold = new THREE.Mesh(flashGoldGeo, ctx.secondaryMat);
  flashGold.name = 'tn_nightlord_flash_gold';
  flashGroup.add(flashGold);

  const flashAmethystGeo = ctx.trackGeo(
    buildRiftFinGeo(2.74, 0.104, 0.018, 8, { symmetric: true }),
  );
  const flashAmethyst = new THREE.Mesh(flashAmethystGeo, ctx.primaryMat);
  flashAmethyst.name = 'tn_nightlord_flash_amethyst';
  flashAmethyst.position.set(0, 0, -0.014);
  flashGroup.add(flashAmethyst);

  const flashSpineGeo = ctx.trackGeo(
    buildRiftFinGeo(2.48, 0.032, 0.032, 6, { symmetric: true }),
  );
  const flashSpine = new THREE.Mesh(flashSpineGeo, ctx.darkCoreMat);
  flashSpine.name = 'tn_nightlord_flash_spine';
  flashSpine.position.set(0, 0, 0.016);
  flashGroup.add(flashSpine);

  ctx.flashLayer.add(flashGroup);
  ctx.parts.tnNightlordFlash = flashGroup;
}

function animateNightlordDestinedFissure(slot: RiftTearSlot, ph: RiftTearPhaseState, t: number): void {
  const po = slot.phaseOffset;
  const vis = ph.visibility;

  // Clamp HDR strictly <= 1.68 with destined-gold & royal-amethyst surge
  const pBoost = 0.84 + 0.20 * ph.surge + 0.14 * ph.flashIntensity;
  const sBoost = 0.86 + 0.18 * ph.surge + 0.16 * ph.flashIntensity;
  setRiftHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.68,
  );
  setRiftHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.68,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(vis * (0.86 + 0.12 * ph.surge), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.88 + 0.10 * ph.surge), 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);

  // Aperture & obsidian maw lips scale cleanly with (lengthFrac, openFrac, 1.0)
  slot.interiorLayer.scale.set(ph.lengthFrac, ph.openFrac, 1.0);
  slot.lipLayer.scale.set(ph.lengthFrac, ph.openFrac, 1.0);

  const corona = slot.parts.tnNightlordCorona;
  if (corona) {
    corona.rotation.x = Math.PI * 0.5 + Math.sin(t * 2.4 + po) * 0.04;
    corona.rotation.z = Math.cos(t * 2.9 + po) * 0.045;
    corona.scale.set(1.0, 0.88 + 0.18 * ph.surge, 1.0);
  }

  // Articulated jagged obsidian teeth subtly clench/flare as the cosmic maw breathes & seals
  const teeth = slot.partLists.tnNightlordTeeth;
  if (teeth) {
    const mawTension = (1 - clamp(ph.openFrac, 0, 1)) * 0.24 + ph.seal * 0.22;
    for (let i = 0; i < teeth.length; i++) {
      const tooth = teeth[i];
      const m = tooth.userData as TnToothAnimMeta;
      const chatter = Math.sin(t * 4.5 + m.phase + po) * 0.055;
      tooth.rotation.set(
        m.baseRotX + m.side * (mawTension + chatter),
        m.baseRotY + Math.cos(t * 3.1 + m.phase) * 0.04,
        m.baseRotZ + chatter * 0.5,
      );
    }
  }

  // 2 counter-orbiting fractured eclipse ring-halves (strictly inside radius <= 1.48m)
  const rings = slot.partLists.tnNightlordRings;
  if (rings) {
    const ringPop = lerp(0.56, 1.06, clamp(ph.shardBurst, 0, 1.18));
    const ringScale = clamp(ringPop + ph.seal * 0.08, 0.42, 1.15);
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const m = ring.userData as TnRingAnimMeta;
      ring.rotation.set(
        m.tiltX + Math.sin(t * 1.4 + m.phase + po) * 0.12,
        m.tiltY + Math.cos(t * 1.2 + m.phase + po) * 0.12,
        m.orbitDir * (t * m.orbitSpeed + ph.u * 1.45) + m.phase,
      );
      ring.scale.setScalar(ringScale);
    }
  }

  // 4 crimson-amethyst & eclipse-gold searing energy veins flaring from tips & flanks
  const veins = slot.partLists.tnNightlordVeins;
  if (veins) {
    const burst = clamp(ph.shardBurst, 0.0, 1.38);
    const veinScale = clamp(lerp(0.28, 1.04, clamp(ph.openFrac, 0, 1.1)) * (1 - 0.22 * ph.seal), 0.10, 1.06);
    for (let i = 0; i < veins.length; i++) {
      const vein = veins[i];
      const m = vein.userData as TnVeinAnimMeta;
      const pulse = Math.sin(t * 6.4 + m.phase + po);
      const dist = m.burstDist * burst;
      vein.position.set(
        m.baseX * clamp(ph.lengthFrac, 0.35, 1.08) + m.dirX * dist,
        m.baseY * clamp(ph.openFrac, 0.20, 1.10) + m.dirY * dist,
        m.baseZ + m.dirZ * dist,
      );
      vein.rotation.set(
        pulse * 0.08,
        Math.cos(t * 5.1 + m.phase) * 0.10,
        m.baseRotZ + pulse * 0.055,
      );
      vein.scale.set(veinScale, 0.85 + 0.25 * ph.surge, 0.85 + 0.25 * ph.surge);
    }
  }

  // 8 tumbling faceted obsidian-gold fracture splinters (max radius <= 1.54m)
  const shards = slot.partLists.tnNightlordShards;
  if (shards) {
    const burst = clamp(ph.shardBurst, 0.0, 1.38);
    const shardScale = clamp(smoothstep(0.02, 0.20, ph.u) * (1 - 0.34 * ph.seal), 0.05, 1.0);
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const m = sh.userData as TnShardAnimMeta;
      const hover = Math.sin(t * 3.0 + m.phase + po) * 0.026;
      const dist = m.burstDist * burst;
      sh.position.set(
        m.baseX + m.dirX * dist,
        m.baseY + m.dirY * dist + hover,
        m.baseZ + m.dirZ * dist,
      );
      const spinT = burst * 0.82 + t * 0.55;
      sh.rotation.set(
        m.baseRotX + m.spinX * spinT,
        m.baseRotY + m.spinY * spinT,
        m.baseRotZ + m.spinZ * spinT,
      );
      sh.scale.setScalar(shardScale);
    }
  }

  // Blazing Nightreign destined-gold & royal-amethyst cleave flash-line (X scale <= 1.11 -> max R <= 1.61m)
  const flash = slot.parts.tnNightlordFlash;
  if (flash) {
    const fi = ph.flashIntensity;
    const showFlash = fi > 0.008 && vis > 0.008;
    flash.visible = showFlash;
    if (showFlash) {
      const fx = clamp(ph.flashLenScale, 0.16, 1.11);
      const fy = lerp(0.36, 1.42, fi);
      flash.scale.set(fx, fy, lerp(0.55, 1.28, fi));
      flash.rotation.z = Math.sin(t * 15.0 + po) * 0.010;
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildRiftSlotInternal(kind: RiftTearKind, slotIndex: number): RiftTearSlot {
  const spec = SPEC_BY_KIND.get(kind) ?? RIFT_TEAR_SPECS[0];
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

  const voidMat = createRiftVoidMaterial(spec);
  const auraMat = createRiftAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, voidMat, auraMat);

  const root = new THREE.Group();
  root.name = `rift_tear_${kind}_${slotIndex}`;
  root.visible = false;

  const tearPivot = new THREE.Group();
  tearPivot.name = `rift_tear_pivot_${kind}_${slotIndex}`;
  tearPivot.rotation.order = 'YXZ';
  root.add(tearPivot);

  const interiorLayer = new THREE.Group();
  interiorLayer.name = `rift_tear_interior_${kind}_${slotIndex}`;
  tearPivot.add(interiorLayer);

  const lipLayer = new THREE.Group();
  lipLayer.name = `rift_tear_lips_${kind}_${slotIndex}`;
  tearPivot.add(lipLayer);

  const shardLayer = new THREE.Group();
  shardLayer.name = `rift_tear_shards_${kind}_${slotIndex}`;
  tearPivot.add(shardLayer);

  const flashLayer = new THREE.Group();
  flashLayer.name = `rift_tear_flash_${kind}_${slotIndex}`;
  tearPivot.add(flashLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: RiftTearBuildCtx = {
    kind,
    spec,
    interiorLayer,
    lipLayer,
    shardLayer,
    flashLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    voidMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_corona_rent') {
    buildSolarCoronaRentSlot(ctx);
  } else if (kind === 'glacial_mirror_fracture') {
    buildGlacialMirrorFractureSlot(ctx);
  } else if (kind === 'tempest_void_slipstream') {
    buildTempestVoidSlipstreamSlot(ctx);
  } else {
    buildNightlordDestinedFissureSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    tearPivot,
    interiorLayer,
    lipLayer,
    shardLayer,
    flashLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    voidMat,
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
    stage: 'cut',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.49,
  };
}

function animateRiftSlot(slot: RiftTearSlot, ph: RiftTearPhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.voidMat.uniforms.uTime.value = t;
  slot.voidMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.96, 0, 0.98);
  slot.voidMat.uniforms.uSurge.value = ph.surge;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.88, 0, 0.92);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  // Guarantee mid-air clearance minY >= 0.01m for ANY yaw/pitch/roll & scale even when spawned at y = 0!
  const minCenterY = slot.spec.hoverHeight * s;
  const localHoverY = Math.max(0, minCenterY - slot.originY);
  slot.tearPivot.position.set(0, localHoverY, 0);
  slot.tearPivot.scale.setScalar(s);
  slot.tearPivot.rotation.set(slot.pitch, slot.yaw, slot.roll);

  if (slot.kind === 'solar_corona_rent') {
    animateSolarCoronaRent(slot, ph, t);
  } else if (slot.kind === 'glacial_mirror_fracture') {
    animateGlacialMirrorFracture(slot, ph, t);
  } else if (slot.kind === 'tempest_void_slipstream') {
    animateTempestVoidSlipstream(slot, ph, t);
  } else {
    animateNightlordDestinedFissure(slot, ph, t);
  }
}

/**
 * Builds a standalone sculpted 3D dimensional rift-tear model posed wide open (`u = 0.48`)
 * for codex previews, studio inspection, or direct scene mounting.
 */
export function createRiftTearModel(kind: RiftTearKind): RiftTearModel {
  const safeKind: RiftTearKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_corona_rent';
  const slot = buildRiftSlotInternal(safeKind, 0);
  slot.root.visible = true;
  slot.active = true;
  slot.originY = 0;
  const ph = evalRiftTearPhase(0.48, 1.35, 0);
  animateRiftSlot(slot, ph, 1.35);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    tearPivot: slot.tearPivot,
    interiorLayer: slot.interiorLayer,
    lipLayer: slot.lipLayer,
    shardLayer: slot.shardLayer,
    flashLayer: slot.flashLayer,
    shadedMat: slot.shadedMat,
    primaryMat: slot.primaryMat,
    secondaryMat: slot.secondaryMat,
    darkCoreMat: slot.darkCoreMat,
    voidMat: slot.voidMat,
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

function extractVec3(v: RiftTearVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/**
 * Extracts exact YXZ `(yaw, pitch)` from either a scalar yaw or a 3D forward vector
 * so local +Z aligns strictly along `forward` with 0.00 deg drift.
 */
function extractAimAngles(
  forwardOrYaw: RiftTearAimInput | null | undefined,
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
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Dimensional Rift-Tear Spatial Slash Combat VFX.
 */
export class RiftTearVfxView {
  public readonly group: THREE.Group;
  private readonly slots: RiftTearSlot[] = [];
  private readonly poolsByKind: Record<RiftTearKind, RiftTearSlot[]>;
  private readonly instanceCache: RiftTearInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'rift_tear_vfx_root';

    this.poolsByKind = {
      solar_corona_rent: [],
      glacial_mirror_fracture: [],
      tempest_void_slipstream: [],
      nightlord_destined_fissure: [],
    };

    for (let k = 0; k < RIFT_TEAR_KINDS.length; k++) {
      const kind = RIFT_TEAR_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < RIFT_TEAR_POOL_PER_KIND; i++) {
        const slot = buildRiftSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a dimensional rift-tear at `origin` aimed along `forwardOrYaw`.
   * Sanitizes every numeric parameter so NaN/Infinity inputs never produce non-finite transforms.
   */
  public spawn(
    kind: RiftTearKind,
    origin: RiftTearVec3Like,
    forwardOrYaw?: RiftTearAimInput,
    opts?: RiftTearSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: RiftTearKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_corona_rent';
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
      chosen.voidMat.uniforms.uPrimaryColor.value.setRGB(
        chosen.primaryRgb[0],
        chosen.primaryRgb[1],
        chosen.primaryRgb[2],
      );
      chosen.auraMat.uniforms.uPrimaryColor.value.setRGB(
        chosen.primaryRgb[0],
        chosen.primaryRgb[1],
        chosen.primaryRgb[2],
      );
    } else {
      chosen.primaryRgb[0] = chosen.spec.primaryHdr[0];
      chosen.primaryRgb[1] = chosen.spec.primaryHdr[1];
      chosen.primaryRgb[2] = chosen.spec.primaryHdr[2];
      chosen.voidMat.uniforms.uPrimaryColor.value.setRGB(
        chosen.primaryRgb[0],
        chosen.primaryRgb[1],
        chosen.primaryRgb[2],
      );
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

    const ph = evalRiftTearPhase(initProg, this.simTime, chosen.phaseOffset);
    animateRiftSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active dimensional rift-tears with zero per-frame heap allocations. */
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
        slot.stage = 'seal';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalRiftTearPhase(u, t, slot.phaseOffset);
      animateRiftSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly RiftTearInstance[] {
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
      s.stage = 'cut';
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
