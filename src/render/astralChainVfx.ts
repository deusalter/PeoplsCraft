/**
 * Sculpted 3D Astral Binding-Chain & Posture-Lock Seals Combat VFX (Milestone B35).
 *
 * Four iconic battlefield snare & posture-lock binding-chain archetypes:
 *   1. `solar_oath_shackles`      — 3 gilded-brass anchor stakes (120 deg), 3 forged golden link-chains locking onto an orbiting twin-band collar, sun-seal floor glyph & embers
 *   2. `glacial_rime_fetters`     — 3 faceted sapphire ice anchor spires, 3 crystalline link-chains converging onto a hexagonal sapphire collar, frost-rune floor seal & ice shards
 *   3. `tempest_arc_tethers`      — 3 copper-banded storm bollards emitting organic non-uniform cobalt-gold lightning arc chains onto a twin storm-compass lock band & gale slivers
 *   4. `nightlord_destined_chains` — 3 canted obsidian monolith anchor-fangs inlaid with violet-gold runes, 3 obsidian-gold chain spans locking onto a Dark-Sun bind ring & rupture corona
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (THREE.NormalBlending exclusively on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= ASTRAL_CHAIN_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.635
 *   - True grazing Fresnel-rim aura shaders ONLY (low center alpha ~0.12 + unidirectional flow;
 *     ZERO diamond fishnet grids, ZERO crossing-sine waffle/polka-dots, ZERO uniform alternating sawtooth zigzags)
 *   - Exact YXZ root yaw alignment (0.00 deg drift), exact ZYX chain-span alignment (0.000m endpoint lock!),
 *     and strict ground clearance (minY >= 0.01 across u in [0, 1])
 *   - Zero-allocation 12-slot pool (3 x 4) with full NaN/Infinity input sanitization and 0 unnamed nodes
 */

import * as THREE from 'three';

export const ASTRAL_CHAIN_KINDS = [
  'solar_oath_shackles',
  'glacial_rime_fetters',
  'tempest_arc_tethers',
  'nightlord_destined_chains',
] as const;

export type AstralChainKind = (typeof ASTRAL_CHAIN_KINDS)[number];
export type AstralChainStage = 'erupt' | 'snare' | 'shatter' | 'fade';

export const ASTRAL_CHAIN_MAX_HDR = 1.80;
export const ASTRAL_CHAIN_POOL_PER_KIND = 3;
export const ASTRAL_CHAIN_POOL_SIZE = ASTRAL_CHAIN_KINDS.length * ASTRAL_CHAIN_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface AstralChainSpec {
  readonly key: AstralChainKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultRadius: number;
  readonly defaultScale: number;
  readonly collarHeight: number;
  readonly collarRadius: number;
  readonly anchorRadius: number;
  readonly anchorEyeY: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.70 so ACES Filmic preserves color saturation with 0% clipped white)
export const ASTRAL_CHAIN_SPECS: readonly AstralChainSpec[] = [
  {
    key: 'solar_oath_shackles',
    label: 'Solar Oath Shackles',
    subtitle: '3 Brass Anchor Stakes, 3 Forged Golden Chains, Twin-Band Collar & Sun-Seal',
    defaultDuration: 4.8,
    defaultRadius: 2.35,
    defaultScale: 1.0,
    collarHeight: 1.12,
    collarRadius: 0.72,
    anchorRadius: 2.24,
    anchorEyeY: 0.56,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.16],
    secondaryHdr: [1.54, 0.46, 0.10],
    auraCoreRgb: [0.11, 0.040, 0.008],
    darkCoreRgb: [0.048, 0.020, 0.008],
  },
  {
    key: 'glacial_rime_fetters',
    label: 'Glacial Rime Fetters',
    subtitle: '3 Sapphire Ice Anchor Spires, 3 Crystal Link-Chains, Hex Collar & Frost Seal',
    defaultDuration: 5.0,
    defaultRadius: 2.35,
    defaultScale: 1.0,
    collarHeight: 1.14,
    collarRadius: 0.74,
    anchorRadius: 2.26,
    anchorEyeY: 0.58,
    patternKind: 1.0,
    primaryHdr: [0.24, 1.24, 1.66],
    secondaryHdr: [0.46, 1.44, 1.56],
    auraCoreRgb: [0.018, 0.058, 0.155],
    darkCoreRgb: [0.016, 0.036, 0.094],
  },
  {
    key: 'tempest_arc_tethers',
    label: 'Tempest Arc Tethers',
    subtitle: '3 Copper Storm Bollards, Organic Cobalt-Gold Arc Chains & Storm-Compass Lock',
    defaultDuration: 4.6,
    defaultRadius: 2.40,
    defaultScale: 1.0,
    collarHeight: 1.14,
    collarRadius: 0.74,
    anchorRadius: 2.30,
    anchorEyeY: 0.62,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.26, 1.66],
    secondaryHdr: [1.50, 1.04, 0.18],
    auraCoreRgb: [0.022, 0.038, 0.142],
    darkCoreRgb: [0.018, 0.028, 0.082],
  },
  {
    key: 'nightlord_destined_chains',
    label: 'Nightlord Destined Chains',
    subtitle: '3 Obsidian Anchor-Fangs, 3 Obsidian-Gold Chains, Dark-Sun Collar & Rupture Corona',
    defaultDuration: 5.2,
    defaultRadius: 2.42,
    defaultScale: 1.0,
    collarHeight: 1.16,
    collarRadius: 0.76,
    anchorRadius: 2.32,
    anchorEyeY: 0.60,
    patternKind: 3.0,
    primaryHdr: [0.80, 0.18, 1.48],
    secondaryHdr: [1.52, 0.96, 0.18],
    auraCoreRgb: [0.026, 0.008, 0.056],
    darkCoreRgb: [0.014, 0.006, 0.028],
  },
];

const SPEC_BY_KIND = new Map<AstralChainKind, AstralChainSpec>(
  ASTRAL_CHAIN_SPECS.map((s) => [s.key, s]),
);

export type AstralChainVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export interface AstralChainSpawnOpts {
  readonly scale?: number;
  readonly radius?: number;
  readonly duration?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface AstralChainInstance {
  readonly id: number;
  readonly kind: AstralChainKind;
  readonly stage: AstralChainStage;
  readonly progress: number;
  readonly radius: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface AstralChainModel {
  readonly kind: AstralChainKind;
  readonly spec: AstralChainSpec;
  readonly root: THREE.Group;
  readonly chainPivot: THREE.Group;
  readonly sealLayer: THREE.Group;
  readonly anchorLayer: THREE.Group;
  readonly chainLayer: THREE.Group;
  readonly collarLayer: THREE.Group;
  readonly ambientLayer: THREE.Group;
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
// 1. Math Helpers, Exact ZYX Chain Alignment & Sculpted Geometry Builders
// ============================================================================

const TAU = Math.PI * 2;
const CHAIN_ANGLES_120: readonly [number, number, number] = [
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

/**
 * Aligns a unit-length `+X` (`x in [0, 1]`) chain group from start `A(ax, ay, az)` to
 * end `C(cx, cy, cz)` using EXPLICIT `'ZYX'` Euler order so:
 *   R_z(rz) * R_y(ry) * R_x(twist) * (len, 0, 0) === (cx - ax, cy - ay, cz - az)
 * to machine precision (`0.000m` endpoint lock error!).
 */
function alignChainSpanZYX(
  chainObj: THREE.Object3D,
  ax: number,
  ay: number,
  az: number,
  cx: number,
  cy: number,
  cz: number,
  lengthFrac = 1.0,
  crossScale = 1.0,
  axialTwist = 0.0,
): void {
  const dx = cx - ax;
  const dy = cy - ay;
  const dz = cz - az;
  const len = Math.hypot(dx, dy, dz);
  const safeLen = len > 1e-5 ? len : 1e-5;
  const ry = Math.asin(clamp(-dz / safeLen, -1, 1));
  const xyLen = Math.hypot(dx, dy);
  const rz = xyLen > 1e-6 ? Math.atan2(dy, dx) : 0;

  chainObj.position.set(ax, ay, az);
  chainObj.rotation.order = 'ZYX';
  chainObj.rotation.set(axialTwist, ry, rz);
  chainObj.scale.set(
    Math.max(0.02, safeLen * clamp(lengthFrac, 0.02, 1.35)),
    Math.max(0.05, crossScale),
    Math.max(0.05, crossScale),
  );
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

/** Sets an HDR color while strictly clamping every channel to <= ASTRAL_CHAIN_MAX_HDR (1.80). */
function setChainHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.72,
): void {
  const cap = Math.min(safeNum(maxCap, 1.72), ASTRAL_CHAIN_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface ChainBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const CHAIN_KEY_DIR = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const CHAIN_FILL_DIR = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
const CHAIN_VIEW_DIR = new THREE.Vector3(0.32, 0.48, 0.82).normalize();
const CHAIN_HALF_VEC = new THREE.Vector3().addVectors(CHAIN_KEY_DIR, CHAIN_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.635 on EVERY vertex so world-space
 * upward-facing facets never exceed 0.65 linear luminance under any rotation.
 */
function bakeChainSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: ChainBakeOpts,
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

    const keyDot = Math.max(0, nx * CHAIN_KEY_DIR.x + ny * CHAIN_KEY_DIR.y + nz * CHAIN_KEY_DIR.z);
    const fillDot = Math.max(0, nx * CHAIN_FILL_DIR.x + ny * CHAIN_FILL_DIR.y + nz * CHAIN_FILL_DIR.z);
    const hemi = 0.28 + 0.30 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * CHAIN_VIEW_DIR.x + ny * CHAIN_VIEW_DIR.y + nz * CHAIN_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.54;

    const ndh = Math.max(0, nx * CHAIN_HALF_VEC.x + ny * CHAIN_HALF_VEC.y + nz * CHAIN_HALF_VEC.z);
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

export interface ChainLoftRing {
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
 * Builds a sculpted multi-ring faceted lofted mesh (angled anchor stakes, sapphire ice spires,
 * copper-banded storm bollards, canted obsidian monolith anchor-fangs, shard fragments).
 */
function buildChainLoftGeo(
  rings: readonly ChainLoftRing[],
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
    bakeChainSculptedGeo(geo, {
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
 * Builds a horizontal beveled ring or segmented arc band (`y >= yBase`) for ground floor seals,
 * target binding collars, compass lock bands, and shatter shock-coronas.
 */
function buildChainRingGeo(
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
    readonly shade?: ChainBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const y0 = opts?.yBase ?? 0.016;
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
    bakeChainSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a grounded horizontal polygonal floor disc (`y >= yBase`) with radial UVs for ground glyphs.
 */
function buildChainDiscGeo(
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
 * Builds an interlocking forged chain of `linkCount` alternating horizontal/vertical beveled
 * oval/angular links spanning STRICTLY `x in [0.0, 1.0]` along local `+X`!
 * Paired with `alignChainSpanZYX(...)`, the chain starts at exact `A` and ends at exact `C` (`0.000m` error!).
 */
function buildChainLinksGeo(
  linkCount: number,
  linkHalfWidth: number,
  tubeRadius: number,
  opts?: {
    readonly loopSegs?: number;
    readonly tubeSides?: number;
    readonly angularCrystal?: boolean;
    readonly shade?: ChainBakeOpts;
  },
): THREE.BufferGeometry {
  const count = Math.max(3, Math.floor(linkCount));
  const loopSegs = Math.max(6, Math.floor(opts?.loopSegs ?? (opts?.angularCrystal ? 6 : 10)));
  const tubeSides = Math.max(4, Math.floor(opts?.tubeSides ?? 4));
  const crystal = opts?.angularCrystal ?? false;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Interlocking step pitch so adjacent links clasp cleanly while spanning exact [0, 1]
  const halfLen = 0.5 / (count * 0.72 + 0.28);
  const pitch = count > 1 ? (1.0 - 2 * halfLen) / (count - 1) : 0;

  for (let li = 0; li < count; li++) {
    const cx = halfLen + li * pitch;
    const rotated = (li & 1) === 1;
    const baseVertex = positions.length / 3;

    // Sample closed oval/hexagonal link centerline in local (lx, ly)
    const cPtsX: number[] = [];
    const cPtsY: number[] = [];
    for (let si = 0; si <= loopSegs; si++) {
      const f = si / loopSegs;
      const a = f * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Superellipse / stadium shape for authentic forged link silhouette
      const sx = crystal
        ? ca * halfLen
        : Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * halfLen;
      const sy = crystal
        ? sa * linkHalfWidth
        : Math.sign(sa) * Math.pow(Math.abs(sa), 0.78) * linkHalfWidth;
      cPtsX.push(sx);
      cPtsY.push(sy);
    }

    for (let si = 0; si <= loopSegs; si++) {
      const f = si / loopSegs;
      const prev = (si - 1 + loopSegs) % loopSegs;
      const next = (si + 1) % loopSegs;
      let tx = cPtsX[next] - cPtsX[prev];
      let ty = cPtsY[next] - cPtsY[prev];
      const tLen = Math.hypot(tx, ty) || 1e-5;
      tx /= tLen;
      ty /= tLen;
      // In-plane outward normal (-ty, tx) and out-of-plane binormal (0, 0, 1)
      const nx = -ty;
      const ny = tx;

      const px = cx + cPtsX[si];
      const py = cPtsY[si];

      for (let ti = 0; ti <= tubeSides; ti++) {
        const tf = ti / tubeSides;
        const ta = tf * TAU + Math.PI * 0.25;
        const ct = Math.cos(ta) * tubeRadius;
        const st = Math.sin(ta) * tubeRadius;
        // Local link coordinates before alternating 90-deg axial twist
        const ox = px + nx * ct;
        const oy = py + ny * ct;
        const oz = st;

        if (rotated) {
          positions.push(ox, -oz, oy);
        } else {
          positions.push(ox, oy, oz);
        }
        uvs.push(tf, (li + f) / count);
      }
    }

    const rowStride = tubeSides + 1;
    for (let si = 0; si < loopSegs; si++) {
      const rA = baseVertex + si * rowStride;
      const rB = baseVertex + (si + 1) * rowStride;
      for (let ti = 0; ti < tubeSides; ti++) {
        const a = rA + ti;
        const b = rA + ti + 1;
        const c = rB + ti;
        const d = rB + ti + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakeChainSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered fin / rune blade / spark shard / collar fang along +X.
 */
function buildChainFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 6,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: ChainBakeOpts;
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
    bakeChainSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted tube/ribbon along arbitrary 3D points with per-point radii.
 * Ideal for organic non-uniform crackling lightning arc chains (strictly x in [0, 1]!),
 * energy chain cores, and sweeping gale slivers.
 */
function buildChainTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: ChainBakeOpts;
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
    bakeChainSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. True Grazing Fresnel-Rim & Unidirectional Binding Flow Shader
// ============================================================================

const CHAIN_AURA_VERT = /* glsl */ `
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
 * True grazing Fresnel-rim & unidirectional FBM binding flow shader.
 * - Low center alpha (~0.11..0.16 facing camera) so solid chains, stakes, and collars pop!
 * - Unidirectional longitudinal FBM streams along vUv.y (ZERO diamond fishnet grids, ZERO polka-dots!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.70)) <= 1.80 HDR.
 */
const CHAIN_AURA_FRAG = /* glsl */ `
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
    float flowV = v * 3.8 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.85 + seamUv.y * 0.90, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.10 - seamUv.x * 0.85, flowV * 1.42 + nA * 0.85));
    float stream = smoothstep(0.36, 0.84, nB);

    float endFade = smoothstep(0.0, 0.10, v) * (1.0 - smoothstep(0.86, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.72 + (1.0 - v) * 0.32, 0.0, 1.0));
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

function createChainAuraMaterial(spec: AstralChainSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: CHAIN_AURA_VERT,
    fragmentShader: CHAIN_AURA_FRAG,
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
// 3. 4-Stage Snare Choreography Evaluator & Pool Slot Contract
// ============================================================================

export interface AstralChainPhaseState {
  readonly u: number;
  readonly stage: AstralChainStage;
  readonly erupt: number;        // 0..1 during anchor eruption & chain snap-in (0.00..0.14)
  readonly snare: number;        // 0..1 during pulsing snare hold (0.14..0.76)
  readonly shatter: number;      // 0..1 during explosive rupture pulse (0.76..0.88)
  readonly fade: number;         // 0..1 during clean dissolution (0.88..1.00)
  readonly anchorRise: number;   // 0..1.14 anchor stake emergence with elastic overshoot
  readonly chainReach: number;   // 0.08..1.00 chain shoot-in during erupt -> strictly 1.00 locked during snare!
  readonly collarScale: number;  // Snap-lock to 1.16x overshoot -> 1.00 snare hold -> 1.26x shatter burst
  readonly sealScale: number;    // Ground seal XZ expansion (Y ALWAYS === 1.0!)
  readonly shatterFrac: number;  // 0 before 0.76 -> 1 outward burst dispersion
  readonly tensionTremor: number;// Subtle high-frequency snare tension pulse during hold
  readonly surge: number;        // 0..1 energetic glow boost
  readonly visibility: number;   // Overall opacity envelope
}

const CHAIN_PHASE_SCRATCH: {
  u: number;
  stage: AstralChainStage;
  erupt: number;
  snare: number;
  shatter: number;
  fade: number;
  anchorRise: number;
  chainReach: number;
  collarScale: number;
  sealScale: number;
  shatterFrac: number;
  tensionTremor: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'erupt',
  erupt: 0,
  snare: 0,
  shatter: 0,
  fade: 0,
  anchorRise: 1,
  chainReach: 1,
  collarScale: 1,
  sealScale: 1,
  shatterFrac: 0,
  tensionTremor: 0,
  surge: 0.5,
  visibility: 1,
};

function evalAstralChainPhase(uRaw: number, t: number, phaseOffset: number): AstralChainPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const hum = 0.5 + 0.5 * Math.sin(t * 4.6 + phaseOffset);

  if (u < 0.14) {
    const e = u / 0.14;
    const anchorSnap = easeOutBack(clamp(e * 1.15, 0, 1), 1.65);
    const chainSnap = easeOutCubic(clamp((e - 0.12) / 0.78, 0, 1));
    const collarOvershoot = easeOutBack(clamp((e - 0.35) / 0.65, 0, 1), 2.10);
    CHAIN_PHASE_SCRATCH.u = u;
    CHAIN_PHASE_SCRATCH.stage = 'erupt';
    CHAIN_PHASE_SCRATCH.erupt = e;
    CHAIN_PHASE_SCRATCH.snare = 0;
    CHAIN_PHASE_SCRATCH.shatter = 0;
    CHAIN_PHASE_SCRATCH.fade = 0;
    CHAIN_PHASE_SCRATCH.anchorRise = clamp(lerp(0.14, 1.0, anchorSnap), 0.14, 1.14);
    CHAIN_PHASE_SCRATCH.chainReach = clamp(lerp(0.08, 1.0, chainSnap), 0.08, 1.0);
    CHAIN_PHASE_SCRATCH.collarScale = clamp(lerp(0.32, 1.0, collarOvershoot), 0.30, 1.18);
    CHAIN_PHASE_SCRATCH.sealScale = clamp(lerp(0.24, 1.0, anchorSnap), 0.22, 1.12);
    CHAIN_PHASE_SCRATCH.shatterFrac = 0;
    CHAIN_PHASE_SCRATCH.tensionTremor = 0;
    CHAIN_PHASE_SCRATCH.surge = 0.65 + 0.35 * Math.sin(e * Math.PI);
    CHAIN_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.20, e);
  } else if (u < 0.76) {
    const s = (u - 0.14) / 0.62;
    const settle = smoothstep(0, 0.10, s);
    CHAIN_PHASE_SCRATCH.u = u;
    CHAIN_PHASE_SCRATCH.stage = 'snare';
    CHAIN_PHASE_SCRATCH.erupt = 1;
    CHAIN_PHASE_SCRATCH.snare = s;
    CHAIN_PHASE_SCRATCH.shatter = 0;
    CHAIN_PHASE_SCRATCH.fade = 0;
    CHAIN_PHASE_SCRATCH.anchorRise = lerp(1.06, 1.0, settle);
    CHAIN_PHASE_SCRATCH.chainReach = 1.0; // Strictly taut 0.000m locked throughout snare hold!
    CHAIN_PHASE_SCRATCH.collarScale = lerp(1.08, 1.0, settle) + 0.025 * Math.sin(t * 4.2 + phaseOffset);
    CHAIN_PHASE_SCRATCH.sealScale = lerp(1.04, 1.0, settle) + 0.018 * Math.sin(t * 3.0 + phaseOffset);
    CHAIN_PHASE_SCRATCH.shatterFrac = 0;
    CHAIN_PHASE_SCRATCH.tensionTremor = Math.sin(t * 19.5 + phaseOffset) * 0.014;
    CHAIN_PHASE_SCRATCH.surge = 0.60 + 0.32 * hum;
    CHAIN_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.88) {
    const sh = (u - 0.76) / 0.12;
    const burst = easeOutBack(sh, 1.85);
    CHAIN_PHASE_SCRATCH.u = u;
    CHAIN_PHASE_SCRATCH.stage = 'shatter';
    CHAIN_PHASE_SCRATCH.erupt = 1;
    CHAIN_PHASE_SCRATCH.snare = 1;
    CHAIN_PHASE_SCRATCH.shatter = sh;
    CHAIN_PHASE_SCRATCH.fade = 0;
    CHAIN_PHASE_SCRATCH.anchorRise = lerp(1.0, 0.84, sh);
    CHAIN_PHASE_SCRATCH.chainReach = lerp(1.0, 0.52, easeOutCubic(sh));
    CHAIN_PHASE_SCRATCH.collarScale = clamp(lerp(1.0, 1.24, burst), 1.0, 1.32);
    CHAIN_PHASE_SCRATCH.sealScale = lerp(1.0, 1.12, Math.sin(sh * Math.PI));
    CHAIN_PHASE_SCRATCH.shatterFrac = easeOutCubic(sh) * 0.65;
    CHAIN_PHASE_SCRATCH.tensionTremor = Math.sin(t * 28.0 + phaseOffset) * 0.022 * (1 - sh);
    CHAIN_PHASE_SCRATCH.surge = 1.0 - 0.18 * sh;
    CHAIN_PHASE_SCRATCH.visibility = 1.0 - 0.12 * sh;
  } else {
    const f = (u - 0.88) / 0.12;
    const ease = smoothstep(0, 1, f);
    const vis = 1 - easeOutCubic(f);
    CHAIN_PHASE_SCRATCH.u = u;
    CHAIN_PHASE_SCRATCH.stage = 'fade';
    CHAIN_PHASE_SCRATCH.erupt = 1;
    CHAIN_PHASE_SCRATCH.snare = 1;
    CHAIN_PHASE_SCRATCH.shatter = 1;
    CHAIN_PHASE_SCRATCH.fade = f;
    CHAIN_PHASE_SCRATCH.anchorRise = lerp(0.84, 0.24, ease);
    CHAIN_PHASE_SCRATCH.chainReach = lerp(0.52, 0.16, ease);
    CHAIN_PHASE_SCRATCH.collarScale = lerp(1.24, 1.36, ease);
    CHAIN_PHASE_SCRATCH.sealScale = lerp(1.0, 0.48, ease);
    CHAIN_PHASE_SCRATCH.shatterFrac = lerp(0.65, 1.0, easeOutCubic(f));
    CHAIN_PHASE_SCRATCH.tensionTremor = 0;
    CHAIN_PHASE_SCRATCH.surge = lerp(0.75, 0.08, ease);
    CHAIN_PHASE_SCRATCH.visibility = clamp(vis * 0.88, 0, 1);
  }
  return CHAIN_PHASE_SCRATCH;
}

interface AstralChainBuildCtx {
  readonly kind: AstralChainKind;
  readonly spec: AstralChainSpec;
  readonly sealLayer: THREE.Group;
  readonly anchorLayer: THREE.Group;
  readonly chainLayer: THREE.Group;
  readonly collarLayer: THREE.Group;
  readonly ambientLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface AstralChainSlot {
  readonly kind: AstralChainKind;
  readonly spec: AstralChainSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly chainPivot: THREE.Group;
  readonly sealLayer: THREE.Group;
  readonly anchorLayer: THREE.Group;
  readonly chainLayer: THREE.Group;
  readonly collarLayer: THREE.Group;
  readonly ambientLayer: THREE.Group;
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
  readonly baseRadius: number;
  active: boolean;
  id: number;
  age: number;
  duration: number;
  radius: number;
  scaleFactor: number;
  yaw: number;
  stage: AstralChainStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Solar Oath Shackles & Glacial Rime Fetters (Subagent 1 Splice Fragment)
// ============================================================================

const SG_COS_120: readonly [number, number, number] = [
  Math.cos(CHAIN_ANGLES_120[0]),
  Math.cos(CHAIN_ANGLES_120[1]),
  Math.cos(CHAIN_ANGLES_120[2]),
];

const SG_SIN_120: readonly [number, number, number] = [
  Math.sin(CHAIN_ANGLES_120[0]),
  Math.sin(CHAIN_ANGLES_120[1]),
  Math.sin(CHAIN_ANGLES_120[2]),
];

const SG_ANCHOR_BASE_Y = 0.02;

interface SgAmbientSeed {
  readonly angle: number;
  readonly radius: number;
  readonly yBase: number;
  readonly speed: number;
  readonly phase: number;
  readonly scale: number;
}

const SG_SOLAR_EMBER_SEEDS: readonly SgAmbientSeed[] = [
  { angle: 0.18, radius: 1.05, yBase: 0.24, speed: 0.38, phase: 0.00, scale: 1.00 },
  { angle: 0.84, radius: 1.48, yBase: 0.30, speed: 0.31, phase: 0.14, scale: 0.82 },
  { angle: 1.46, radius: 1.88, yBase: 0.26, speed: 0.35, phase: 0.28, scale: 1.12 },
  { angle: 2.12, radius: 1.18, yBase: 0.34, speed: 0.42, phase: 0.41, scale: 0.90 },
  { angle: 2.78, radius: 1.64, yBase: 0.22, speed: 0.33, phase: 0.55, scale: 1.06 },
  { angle: 3.42, radius: 1.96, yBase: 0.28, speed: 0.37, phase: 0.67, scale: 0.78 },
  { angle: 4.08, radius: 1.26, yBase: 0.32, speed: 0.40, phase: 0.78, scale: 1.08 },
  { angle: 4.74, radius: 1.72, yBase: 0.25, speed: 0.34, phase: 0.86, scale: 0.88 },
  { angle: 5.38, radius: 1.38, yBase: 0.36, speed: 0.39, phase: 0.93, scale: 0.96 },
  { angle: 5.96, radius: 1.82, yBase: 0.24, speed: 0.32, phase: 0.49, scale: 0.84 },
];

const SG_GLACIAL_SHARD_SEEDS: readonly SgAmbientSeed[] = [
  { angle: 0.00, radius: 1.16, yBase: 0.46, speed: 0.48, phase: 0.00, scale: 1.04 },
  { angle: 0.63, radius: 1.62, yBase: 0.94, speed: 0.36, phase: 0.65, scale: 0.86 },
  { angle: 1.26, radius: 1.94, yBase: 0.58, speed: 0.42, phase: 1.30, scale: 1.10 },
  { angle: 1.88, radius: 1.24, yBase: 1.38, speed: 0.52, phase: 1.95, scale: 0.92 },
  { angle: 2.51, radius: 1.74, yBase: 0.72, speed: 0.39, phase: 2.60, scale: 1.00 },
  { angle: 3.14, radius: 1.12, yBase: 1.62, speed: 0.46, phase: 3.25, scale: 0.82 },
  { angle: 3.77, radius: 1.86, yBase: 0.52, speed: 0.41, phase: 3.90, scale: 1.08 },
  { angle: 4.40, radius: 1.44, yBase: 1.24, speed: 0.50, phase: 4.55, scale: 0.94 },
  { angle: 5.03, radius: 1.98, yBase: 0.84, speed: 0.37, phase: 5.20, scale: 0.88 },
  { angle: 5.65, radius: 1.32, yBase: 1.50, speed: 0.44, phase: 5.85, scale: 0.98 },
];

const SG_SHATTER_ANGLES: readonly [number, number, number, number, number, number] = [
  0.0,
  TAU / 6,
  (2 * TAU) / 6,
  (3 * TAU) / 6,
  (4 * TAU) / 6,
  (5 * TAU) / 6,
];

const SG_SOLAR_STAKE_RINGS: readonly ChainLoftRing[] = [
  { y: 0.00, rx: 0.22, rz: 0.21, xOffset: 0.00, ridgeAmp: 0.05, ridgeFreq: 6 },
  { y: 0.16, rx: 0.20, rz: 0.19, xOffset: 0.04, ridgeAmp: 0.07, ridgeFreq: 6 },
  { y: 0.38, rx: 0.175, rz: 0.165, xOffset: 0.10, ridgeAmp: 0.09, ridgeFreq: 6 },
  { y: 0.54, rx: 0.198, rz: 0.188, xOffset: 0.15, ridgeAmp: 0.06, ridgeFreq: 6 },
  { y: 0.72, rx: 0.155, rz: 0.146, xOffset: 0.21, ridgeAmp: 0.09, ridgeFreq: 6 },
  { y: 0.94, rx: 0.178, rz: 0.164, xOffset: 0.29, ridgeAmp: 0.10, ridgeFreq: 6 },
  { y: 1.10, rx: 0.094, rz: 0.088, xOffset: 0.37, ridgeAmp: 0.06, ridgeFreq: 6 },
  { y: 1.20, rx: 0.012, rz: 0.012, xOffset: 0.42 },
];

const SG_SOLAR_PLINTH_RINGS: readonly ChainLoftRing[] = [
  { y: 0.00, rx: 0.34, rz: 0.33, xOffset: 0.00, ridgeAmp: 0.04, ridgeFreq: 6 },
  { y: 0.07, rx: 0.30, rz: 0.29, xOffset: 0.01, ridgeAmp: 0.05, ridgeFreq: 6 },
  { y: 0.16, rx: 0.23, rz: 0.22, xOffset: 0.03, ridgeAmp: 0.04, ridgeFreq: 6 },
];

const SG_SOLAR_BAND_RINGS: readonly ChainLoftRing[] = [
  { y: 0.66, rx: 0.184, rz: 0.174, xOffset: 0.19 },
  { y: 0.73, rx: 0.192, rz: 0.182, xOffset: 0.215 },
  { y: 0.80, rx: 0.176, rz: 0.166, xOffset: 0.24 },
];

const SG_SOLAR_CROWN_GEM_RINGS: readonly ChainLoftRing[] = [
  { y: 0.96, rx: 0.072, rz: 0.068, xOffset: 0.30 },
  { y: 1.08, rx: 0.106, rz: 0.098, xOffset: 0.36 },
  { y: 1.24, rx: 0.014, rz: 0.014, xOffset: 0.44 },
];

const SG_GLACIAL_SPIRE_RINGS: readonly ChainLoftRing[] = [
  { y: 0.00, rx: 0.25, rz: 0.24, xOffset: 0.00, twist: 0.00 },
  { y: 0.20, rx: 0.22, rz: 0.21, xOffset: 0.05, twist: 0.08 },
  { y: 0.42, rx: 0.188, rz: 0.178, xOffset: 0.12, twist: 0.12 },
  { y: 0.56, rx: 0.208, rz: 0.196, xOffset: 0.16, twist: 0.12 },
  { y: 0.76, rx: 0.158, rz: 0.148, xOffset: 0.24, twist: 0.18 },
  { y: 1.00, rx: 0.116, rz: 0.106, xOffset: 0.34, twist: 0.22 },
  { y: 1.18, rx: 0.052, rz: 0.048, xOffset: 0.42, twist: 0.26 },
  { y: 1.28, rx: 0.008, rz: 0.008, xOffset: 0.46, twist: 0.26 },
];

const SG_GLACIAL_FANG_L_RINGS: readonly ChainLoftRing[] = [
  { y: 0.00, rx: 0.125, rz: 0.115, xOffset: 0.02, zOffset: -0.15 },
  { y: 0.20, rx: 0.105, rz: 0.096, xOffset: 0.06, zOffset: -0.19 },
  { y: 0.44, rx: 0.068, rz: 0.062, xOffset: 0.11, zOffset: -0.24 },
  { y: 0.64, rx: 0.008, rz: 0.008, xOffset: 0.16, zOffset: -0.29 },
];

const SG_GLACIAL_FANG_R_RINGS: readonly ChainLoftRing[] = [
  { y: 0.00, rx: 0.118, rz: 0.110, xOffset: 0.02, zOffset: 0.15 },
  { y: 0.18, rx: 0.098, rz: 0.090, xOffset: 0.05, zOffset: 0.185 },
  { y: 0.40, rx: 0.062, rz: 0.058, xOffset: 0.10, zOffset: 0.23 },
  { y: 0.58, rx: 0.008, rz: 0.008, xOffset: 0.14, zOffset: 0.275 },
];

const SG_CHAIN_SPINE_PTS: readonly (readonly [number, number, number])[] = [
  [0.00, 0.0, 0.0],
  [0.16, 0.0, 0.0],
  [0.34, 0.0, 0.0],
  [0.50, 0.0, 0.0],
  [0.66, 0.0, 0.0],
  [0.84, 0.0, 0.0],
  [1.00, 0.0, 0.0],
];

const SG_CHAIN_SPINE_RADII: readonly number[] = [0.012, 0.017, 0.020, 0.021, 0.020, 0.017, 0.012];

const SG_CHAIN_AURA_PTS: readonly (readonly [number, number, number])[] = [
  [0.01, 0.0, 0.0],
  [0.20, 0.0, 0.0],
  [0.50, 0.0, 0.0],
  [0.80, 0.0, 0.0],
  [0.99, 0.0, 0.0],
];

const SG_CHAIN_AURA_RADII: readonly number[] = [0.040, 0.066, 0.072, 0.066, 0.040];

const SG_GLACIAL_VEIN_PTS: readonly (readonly [number, number, number])[] = [
  [-0.14, 0.08, 0.0],
  [-0.08, 0.34, 0.0],
  [-0.01, 0.56, 0.0],
  [0.10, 0.84, 0.0],
  [0.26, 1.14, 0.0],
];

const SG_GLACIAL_VEIN_RADII: readonly number[] = [0.015, 0.019, 0.022, 0.018, 0.009];

const SG_CLASP_HOUSING_RINGS: readonly ChainLoftRing[] = [
  { y: -0.058, rx: 0.058, rz: 0.054, xOffset: -0.05 },
  { y: 0.00, rx: 0.072, rz: 0.066, xOffset: -0.04 },
  { y: 0.058, rx: 0.058, rz: 0.054, xOffset: -0.05 },
];

const SG_GLACIAL_SHARD_RINGS: readonly ChainLoftRing[] = [
  { y: -0.14, rx: 0.006, rz: 0.006 },
  { y: -0.04, rx: 0.046, rz: 0.036 },
  { y: 0.04, rx: 0.052, rz: 0.040 },
  { y: 0.16, rx: 0.006, rz: 0.006 },
];

const SG_GLACIAL_SHATTER_RINGS: readonly ChainLoftRing[] = [
  { y: -0.14, rx: 0.010, rz: 0.008 },
  { y: -0.03, rx: 0.082, rz: 0.048 },
  { y: 0.05, rx: 0.074, rz: 0.044 },
  { y: 0.16, rx: 0.010, rz: 0.008 },
];

const SG_SOLAR_AURA_SLEEVE_RINGS: readonly ChainLoftRing[] = [
  { y: -0.15, rx: 0.80, rz: 0.80 },
  { y: 0.00, rx: 0.82, rz: 0.82 },
  { y: 0.15, rx: 0.80, rz: 0.80 },
];

const SG_GLACIAL_AURA_SLEEVE_RINGS: readonly ChainLoftRing[] = [
  { y: -0.16, rx: 0.83, rz: 0.83 },
  { y: 0.00, rx: 0.85, rz: 0.85 },
  { y: 0.16, rx: 0.83, rz: 0.83 },
];

function sgMakeMesh(geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

function sgMakeGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

// ----------------------------------------------------------------------------
// 1. Solar Oath Shackles
// ----------------------------------------------------------------------------

function buildSolarOathShacklesSlot(ctx: AstralChainBuildCtx): void {
  const { spec, sealLayer, anchorLayer, chainLayer, collarLayer, ambientLayer, trackGeo } = ctx;
  const eyeLocalY = Math.max(0.24, spec.anchorEyeY - SG_ANCHOR_BASE_Y);

  // ---- Seal Layer (y >= 0.016, scale.y === 1.0 ALWAYS) ----
  const darkDiscGeo = trackGeo(buildChainDiscGeo(1.72, 24, 0.016, 0.004, 4));
  sealLayer.add(sgMakeMesh(darkDiscGeo, ctx.darkCoreMat, 'sg_solar_seal_dark_disc'));

  const auraDiscGeo = trackGeo(buildChainDiscGeo(1.66, 24, 0.021, 0.004, 4));
  sealLayer.add(sgMakeMesh(auraDiscGeo, ctx.auraMat, 'sg_solar_seal_aura_disc'));

  const outerRingGeo = trackGeo(
    buildChainRingGeo(1.76, 2.16, 0.022, 24, {
      yBase: 0.017,
      scallopFreq: 6,
      scallopAmp: 0.05,
      innerScallopAmp: -0.018,
      bevelRatio: 0.18,
      shade: { baseHex: 0x7c5018, rimHex: 0xefb844, metallicSpec: 0.48 },
    }),
  );
  sealLayer.add(sgMakeMesh(outerRingGeo, ctx.shadedMat, 'sg_solar_seal_outer_ring'));

  const outerRimGeo = trackGeo(
    buildChainRingGeo(1.70, 1.77, 0.018, 24, { yBase: 0.022, bevelRatio: 0.24 }),
  );
  sealLayer.add(sgMakeMesh(outerRimGeo, ctx.primaryMat, 'sg_solar_seal_outer_rim'));

  const spokeGeo = trackGeo(
    buildChainFinGeo(0.76, 0.058, 0.011, 4, {
      taperStart: 0.36,
      shade: { baseHex: 0x764c16, rimHex: 0xf0be44, metallicSpec: 0.46 },
    }),
  );
  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const spoke = sgMakeMesh(spokeGeo, ctx.shadedMat, `sg_solar_seal_spoke_${i}`);
    spoke.rotation.order = 'YXZ';
    spoke.rotation.set(Math.PI * 0.5, -a, 0);
    spoke.position.set(SG_COS_120[i] * 1.18, 0.032, SG_SIN_120[i] * 1.18);
    sealLayer.add(spoke);
  }

  const sealSpin = sgMakeGroup('sg_solar_seal_spin');
  const innerTrackGeo = trackGeo(
    buildChainRingGeo(0.86, 1.18, 0.018, 24, {
      yBase: 0.024,
      scallopFreq: 6,
      scallopAmp: 0.03,
      bevelRatio: 0.20,
      shade: { baseHex: 0x6c4414, rimHex: 0xe8b23c, metallicSpec: 0.44 },
    }),
  );
  sealSpin.add(sgMakeMesh(innerTrackGeo, ctx.shadedMat, 'sg_solar_seal_inner_track'));

  const innerRuneGeo = trackGeo(
    buildChainRingGeo(1.18, 1.26, 0.016, 24, { yBase: 0.026, bevelRatio: 0.24 }),
  );
  sealSpin.add(sgMakeMesh(innerRuneGeo, ctx.primaryMat, 'sg_solar_seal_inner_rune'));

  const sunSpikeGeo = trackGeo(
    buildChainFinGeo(0.46, 0.074, 0.013, 5, {
      taperStart: 0.28,
      shade: { baseHex: 0x845618, rimHex: 0xf4c648, metallicSpec: 0.50 },
    }),
  );
  const sunAccentGeo = trackGeo(
    buildChainFinGeo(0.26, 0.042, 0.010, 4, { taperStart: 0.30 }),
  );
  for (let i = 0; i < 6; i++) {
    const ang = (i * TAU) / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const spike = sgMakeMesh(sunSpikeGeo, ctx.shadedMat, `sg_solar_seal_spike_${i}`);
    spike.rotation.order = 'YXZ';
    spike.rotation.set(Math.PI * 0.5, -ang, 0);
    spike.position.set(ca * 1.20, 0.036, sa * 1.20);
    sealSpin.add(spike);

    const midAng = ang + TAU / 12;
    const accent = sgMakeMesh(sunAccentGeo, ctx.secondaryMat, `sg_solar_seal_accent_${i}`);
    accent.rotation.order = 'YXZ';
    accent.rotation.set(Math.PI * 0.5, -midAng, 0);
    accent.position.set(Math.cos(midAng) * 0.92, 0.034, Math.sin(midAng) * 0.92);
    sealSpin.add(accent);
  }
  sealLayer.add(sealSpin);
  ctx.parts.sgSolarSealSpin = sealSpin;

  // ---- Anchor Layer (3 sculpted beveled brass ground anchor-stakes at 120 deg) ----
  const plinthGeo = trackGeo(
    buildChainLoftGeo(SG_SOLAR_PLINTH_RINGS, 6, 0x2c1e14, 0xaa7c38, { metallicSpec: 0.36 }),
  );
  const plinthDarkRimGeo = trackGeo(
    buildChainRingGeo(0.26, 0.38, 0.044, 6, { yBase: 0.0, bevelRatio: 0.16 }),
  );
  const stakeGeo = trackGeo(
    buildChainLoftGeo(SG_SOLAR_STAKE_RINGS, 6, 0x764c16, 0xf0be44, { metallicSpec: 0.50 }),
  );
  const oathBandGeo = trackGeo(
    buildChainLoftGeo(SG_SOLAR_BAND_RINGS, 6, 0xffffff, 0xffffff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const crownGemGeo = trackGeo(
    buildChainLoftGeo(SG_SOLAR_CROWN_GEM_RINGS, 6, 0xffffff, 0xffffff, {
      bakeColor: false,
    }),
  );
  const shackleRingGeo = trackGeo(
    buildChainRingGeo(0.054, 0.102, 0.036, 12, {
      yBase: -0.018,
      bevelRatio: 0.22,
      shade: { baseHex: 0x86581a, rimHex: 0xf4c84c, metallicSpec: 0.54 },
    }),
  );
  const shackleGlowGeo = trackGeo(
    buildChainRingGeo(0.046, 0.062, 0.022, 12, { yBase: -0.011, bevelRatio: 0.25 }),
  );
  const clevisGeo = trackGeo(
    buildChainFinGeo(0.16, 0.046, 0.032, 4, {
      taperStart: 0.55,
      shade: { baseHex: 0x7a4e16, rimHex: 0xefb844, metallicSpec: 0.48 },
    }),
  );

  const solarAnchors: THREE.Object3D[] = [];
  const anchorEyes: THREE.Object3D[] = [];

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const anchor = sgMakeGroup(`sg_solar_anchor_${i}`);
    anchor.position.set(SG_COS_120[i] * spec.anchorRadius, SG_ANCHOR_BASE_Y, SG_SIN_120[i] * spec.anchorRadius);
    anchor.rotation.y = -a;

    anchor.add(sgMakeMesh(plinthDarkRimGeo, ctx.darkCoreMat, `sg_solar_anchor_base_rim_${i}`));
    anchor.add(sgMakeMesh(plinthGeo, ctx.shadedMat, `sg_solar_anchor_plinth_${i}`));
    anchor.add(sgMakeMesh(stakeGeo, ctx.shadedMat, `sg_solar_anchor_stake_${i}`));
    anchor.add(sgMakeMesh(oathBandGeo, ctx.primaryMat, `sg_solar_anchor_band_${i}`));
    anchor.add(sgMakeMesh(crownGemGeo, ctx.secondaryMat, `sg_solar_anchor_crown_${i}`));

    const anchorEye = sgMakeGroup(`sg_solar_anchor_eye_${i}`);
    anchorEye.position.set(0, eyeLocalY, 0);

    const ringMesh = sgMakeMesh(shackleRingGeo, ctx.shadedMat, `sg_solar_anchor_shackle_${i}`);
    ringMesh.rotation.x = Math.PI * 0.5;
    anchorEye.add(ringMesh);

    const glowMesh = sgMakeMesh(shackleGlowGeo, ctx.primaryMat, `sg_solar_anchor_shackle_glow_${i}`);
    glowMesh.rotation.x = Math.PI * 0.5;
    anchorEye.add(glowMesh);

    const clevis = sgMakeMesh(clevisGeo, ctx.shadedMat, `sg_solar_anchor_clevis_${i}`);
    clevis.position.set(0.02, 0, 0);
    anchorEye.add(clevis);

    anchor.add(anchorEye);
    anchorLayer.add(anchor);
    solarAnchors.push(anchor);
    anchorEyes.push(anchorEye);
  }
  ctx.partLists.sgSolarAnchors = solarAnchors;
  ctx.partLists.anchorEyes = anchorEyes;

  // ---- Chain Layer (3 taut multi-link forged gilded chains) ----
  const linksGeo = trackGeo(
    buildChainLinksGeo(11, 0.068, 0.022, {
      loopSegs: 10,
      tubeSides: 4,
      shade: { baseHex: 0x865618, rimHex: 0xf4c648, metallicSpec: 0.52 },
    }),
  );
  const spineGeo = trackGeo(
    buildChainTubeGeo(SG_CHAIN_SPINE_PTS, SG_CHAIN_SPINE_RADII, 5, { capEnds: true }),
  );
  const auraSheathGeo = trackGeo(
    buildChainTubeGeo(SG_CHAIN_AURA_PTS, SG_CHAIN_AURA_RADII, 8, { capEnds: false }),
  );

  const chainSpans: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const span = sgMakeGroup(`sg_solar_chain_span_${i}`);
    span.rotation.order = 'ZYX';
    span.add(sgMakeMesh(linksGeo, ctx.shadedMat, `sg_solar_chain_links_${i}`));
    span.add(sgMakeMesh(spineGeo, ctx.primaryMat, `sg_solar_chain_spine_${i}`));
    span.add(sgMakeMesh(auraSheathGeo, ctx.auraMat, `sg_solar_chain_aura_${i}`));
    chainLayer.add(span);
    chainSpans.push(span);
  }
  ctx.partLists.chainSpans = chainSpans;

  // ---- Collar Layer (orbiting twin-band golden collar ring + 3 lugs + 6 shatter fragments) ----
  const collarTop = sgMakeGroup('sg_solar_collar_top');
  collarTop.position.set(0, 0.082, 0);
  const topBandGeo = trackGeo(
    buildChainRingGeo(0.65, 0.76, 0.070, 24, {
      yBase: -0.035,
      scallopFreq: 6,
      scallopAmp: 0.024,
      bevelRatio: 0.20,
      shade: { baseHex: 0x845418, rimHex: 0xf4c648, metallicSpec: 0.54 },
    }),
  );
  collarTop.add(sgMakeMesh(topBandGeo, ctx.shadedMat, 'sg_solar_collar_top_band'));
  const topRimGeo = trackGeo(
    buildChainRingGeo(0.745, 0.782, 0.024, 24, { yBase: -0.012, bevelRatio: 0.25 }),
  );
  collarTop.add(sgMakeMesh(topRimGeo, ctx.primaryMat, 'sg_solar_collar_top_rim'));
  collarLayer.add(collarTop);
  ctx.parts.sgSolarCollarTop = collarTop;

  const collarBot = sgMakeGroup('sg_solar_collar_bot');
  collarBot.position.set(0, -0.082, 0);
  const botBandGeo = trackGeo(
    buildChainRingGeo(0.66, 0.77, 0.068, 24, {
      yBase: -0.034,
      scallopFreq: 12,
      scallopAmp: 0.018,
      bevelRatio: 0.20,
      shade: { baseHex: 0x764a14, rimHex: 0xebb640, metallicSpec: 0.50 },
    }),
  );
  collarBot.add(sgMakeMesh(botBandGeo, ctx.shadedMat, 'sg_solar_collar_bot_band'));
  const botRimGeo = trackGeo(
    buildChainRingGeo(0.635, 0.668, 0.022, 24, { yBase: -0.011, bevelRatio: 0.25 }),
  );
  collarBot.add(sgMakeMesh(botRimGeo, ctx.secondaryMat, 'sg_solar_collar_bot_rim'));
  collarLayer.add(collarBot);
  ctx.parts.sgSolarCollarBot = collarBot;

  const collarCore = sgMakeGroup('sg_solar_collar_core');
  const darkBezelGeo = trackGeo(
    buildChainRingGeo(0.62, 0.71, 0.140, 24, { yBase: -0.070, bevelRatio: 0.16 }),
  );
  collarCore.add(sgMakeMesh(darkBezelGeo, ctx.darkCoreMat, 'sg_solar_collar_dark_bezel'));
  const sleeveGeo = trackGeo(
    buildChainLoftGeo(SG_SOLAR_AURA_SLEEVE_RINGS, 18, 0xffffff, 0xffffff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  collarCore.add(sgMakeMesh(sleeveGeo, ctx.auraMat, 'sg_solar_collar_aura_sleeve'));
  collarLayer.add(collarCore);
  ctx.parts.sgSolarCollarCore = collarCore;

  // 3 sculpted shackle lug clasps directly under collarLayer
  const claspGeo = trackGeo(
    buildChainLoftGeo(SG_CLASP_HOUSING_RINGS, 6, 0x7c5018, 0xf2c248, { metallicSpec: 0.52 }),
  );
  const lugRingGeo = trackGeo(
    buildChainRingGeo(0.040, 0.076, 0.028, 10, {
      yBase: -0.014,
      bevelRatio: 0.22,
      shade: { baseHex: 0x865618, rimHex: 0xf4c648, metallicSpec: 0.54 },
    }),
  );
  const lugPinGeo = trackGeo(
    buildChainRingGeo(0.022, 0.040, 0.036, 8, { yBase: -0.018, bevelRatio: 0.25 }),
  );

  const collarLugs: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const lug = sgMakeGroup(`sg_solar_collar_lug_${i}`);
    lug.position.set(SG_COS_120[i] * spec.collarRadius, 0, SG_SIN_120[i] * spec.collarRadius);
    lug.rotation.y = -a;
    lug.add(sgMakeMesh(claspGeo, ctx.shadedMat, `sg_solar_collar_clasp_${i}`));
    const lugRing = sgMakeMesh(lugRingGeo, ctx.shadedMat, `sg_solar_collar_lug_ring_${i}`);
    lugRing.rotation.x = Math.PI * 0.5;
    lug.add(lugRing);
    const lugPin = sgMakeMesh(lugPinGeo, ctx.primaryMat, `sg_solar_collar_lug_pin_${i}`);
    lugPin.rotation.x = Math.PI * 0.5;
    lug.add(lugPin);
    collarLayer.add(lug);
    collarLugs.push(lug);
  }
  ctx.partLists.collarLugs = collarLugs;

  // 6 shatter-burst collar fragments (visible at u >= 0.75)
  const shatterPlateGeo = trackGeo(
    buildChainFinGeo(0.36, 0.072, 0.044, 5, {
      symmetric: true,
      sweepZ: 0.055,
      shade: { baseHex: 0x865618, rimHex: 0xf4c648, metallicSpec: 0.52 },
    }),
  );
  const shatterEdgeGeo = trackGeo(
    buildChainFinGeo(0.30, 0.024, 0.018, 4, { symmetric: true, sweepZ: 0.042 }),
  );
  const solarShatter: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const frag = sgMakeGroup(`sg_solar_shatter_${i}`);
    frag.add(sgMakeMesh(shatterPlateGeo, ctx.shadedMat, `sg_solar_shatter_plate_${i}`));
    const edge = sgMakeMesh(shatterEdgeGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat, `sg_solar_shatter_edge_${i}`);
    edge.position.set(0, 0.038, 0);
    frag.add(edge);
    frag.visible = false;
    collarLayer.add(frag);
    solarShatter.push(frag);
  }
  ctx.partLists.sgSolarShatter = solarShatter;

  // ---- Ambient Layer (10 golden embers + dark-core framed shatter shock-ring) ----
  const emberGeo = trackGeo(
    buildChainFinGeo(0.14, 0.032, 0.020, 4, { symmetric: true }),
  );
  const solarEmbers: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_EMBER_SEEDS.length; i++) {
    const ember = sgMakeMesh(
      emberGeo,
      i % 3 === 0 ? ctx.secondaryMat : ctx.primaryMat,
      `sg_solar_ember_${i}`,
    );
    ember.rotation.z = Math.PI * 0.5;
    ember.position.set(0, 0.40, 0);
    ambientLayer.add(ember);
    solarEmbers.push(ember);
  }
  ctx.partLists.sgSolarEmbers = solarEmbers;

  const shockGroup = sgMakeGroup('sg_solar_shock');
  shockGroup.position.set(0, 0.14, 0);
  const shockDarkGeo = trackGeo(
    buildChainRingGeo(0.74, 1.04, 0.022, 28, { yBase: -0.011, bevelRatio: 0.18 }),
  );
  const shockOuterGeo = trackGeo(
    buildChainRingGeo(0.98, 1.12, 0.028, 28, { yBase: -0.014, bevelRatio: 0.24 }),
  );
  const shockInnerGeo = trackGeo(
    buildChainRingGeo(0.68, 0.76, 0.018, 28, { yBase: -0.009, bevelRatio: 0.24 }),
  );
  shockGroup.add(sgMakeMesh(shockDarkGeo, ctx.darkCoreMat, 'sg_solar_shock_dark_frame'));
  shockGroup.add(sgMakeMesh(shockOuterGeo, ctx.primaryMat, 'sg_solar_shock_outer_rim'));
  shockGroup.add(sgMakeMesh(shockInnerGeo, ctx.secondaryMat, 'sg_solar_shock_inner_rim'));
  shockGroup.visible = false;
  ambientLayer.add(shockGroup);
  ctx.parts.sgSolarShock = shockGroup;
}

function animateSolarOathShackles(
  slot: AstralChainSlot,
  ph: AstralChainPhaseState,
  t: number,
): void {
  const spec = slot.spec;
  const anchorR = spec.anchorRadius;
  const collarR = spec.collarRadius;
  const eyeLocalY = Math.max(0.24, spec.anchorEyeY - SG_ANCHOR_BASE_Y);

  // Clamped HDR pulses (<= 1.68) & smooth opacity envelope
  const priBoost = 0.88 + 0.16 * ph.surge;
  const secBoost = 0.84 + 0.18 * ph.surge;
  setChainHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priBoost,
    slot.primaryRgb[1] * priBoost,
    slot.primaryRgb[2] * priBoost,
    1.68,
  );
  setChainHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secBoost,
    slot.secondaryRgb[1] * secBoost,
    slot.secondaryRgb[2] * secBoost,
    1.68,
  );
  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.82 + 0.10 * ph.surge), 0, 0.92);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.96, 0, 0.96);

  // Seal Layer: scale.y === 1.0 ALWAYS
  const sealS = Math.max(0.18, ph.sealScale);
  slot.sealLayer.scale.set(sealS, 1.0, sealS);
  const sealSpin = slot.parts.sgSolarSealSpin;
  if (sealSpin) {
    sealSpin.rotation.y = t * 0.62 + slot.phaseOffset + ph.shatterFrac * 1.45;
  }

  // Collar Layer position & twin-band counter-rotation
  const collarY = spec.collarHeight + 0.03 * Math.sin(t * 3.4 + slot.phaseOffset) + ph.tensionTremor;
  const collarS = clamp(ph.collarScale, 0.25, 1.40);
  slot.collarLayer.position.set(0, collarY, 0);

  const ringIntact = ph.shatterFrac < 0.72;
  const ringScale = collarS * (1.0 - smoothstep(0.15, 0.72, ph.shatterFrac) * 0.35);
  const collarTop = slot.parts.sgSolarCollarTop;
  const collarBot = slot.parts.sgSolarCollarBot;
  const collarCore = slot.parts.sgSolarCollarCore;
  if (collarTop) {
    collarTop.visible = ringIntact;
    collarTop.scale.set(ringScale, 1.0, ringScale);
    collarTop.rotation.y = t * 1.05 + slot.phaseOffset;
  }
  if (collarBot) {
    collarBot.visible = ringIntact;
    collarBot.scale.set(ringScale, 1.0, ringScale);
    collarBot.rotation.y = -t * 0.88 - slot.phaseOffset * 0.7;
  }
  if (collarCore) {
    collarCore.visible = ringIntact;
    collarCore.scale.set(ringScale, 1.0, ringScale);
    collarCore.rotation.y = t * 0.32;
  }

  // Anchors, Collar Lugs, and Exact 0.000m Locked Chain Spans
  const anchors = slot.partLists.sgSolarAnchors;
  const collarLugs = slot.partLists.collarLugs;
  const chainSpans = slot.partLists.chainSpans;
  const lugScale = clamp(lerp(0.55, 1.0, ph.erupt) * (1.0 - 0.35 * ph.fade), 0.35, 1.12);
  const crossS = clamp(
    Math.min(1.0, ph.anchorRise * 0.96) * (1.0 + 0.04 * ph.surge) * (1.0 - 0.38 * ph.fade),
    0.30,
    1.08,
  );

  for (let i = 0; i < 3; i++) {
    const ca = SG_COS_120[i];
    const sa = SG_SIN_120[i];

    const anchor = anchors ? anchors[i] : undefined;
    if (anchor) {
      anchor.scale.set(1.0, ph.anchorRise, 1.0);
    }

    const ax = ca * anchorR;
    const ay = SG_ANCHOR_BASE_Y + eyeLocalY * ph.anchorRise;
    const az = sa * anchorR;

    const cx = ca * collarR * collarS;
    const cy = collarY;
    const cz = sa * collarR * collarS;

    const lug = collarLugs ? collarLugs[i] : undefined;
    if (lug) {
      lug.position.set(cx, 0, cz);
      lug.scale.setScalar(lugScale);
      lug.visible = ph.fade < 0.88;
    }

    const span = chainSpans ? chainSpans[i] : undefined;
    if (span) {
      const twist = 0.18 * Math.sin(t * 5.2 + i * 2.0943951 + slot.phaseOffset);
      alignChainSpanZYX(span, ax, ay, az, cx, cy, cz, ph.chainReach, crossS, twist);
    }
  }

  // Shatter Collar Fragments (u >= 0.75, minY strictly >= 0.08m)
  const frags = slot.partLists.sgSolarShatter;
  const shatterActive = ph.u >= 0.75;
  const sf = shatterActive ? clamp((ph.u - 0.75) / 0.25, 0, 1) : 0;
  const sfOut = easeOutCubic(sf);
  if (frags) {
    for (let i = 0; i < frags.length; i++) {
      const frag = frags[i];
      if (!shatterActive) {
        frag.visible = false;
        frag.position.set(0, 0, 0);
        frag.scale.setScalar(1.0);
        continue;
      }
      frag.visible = true;
      const ang = SG_SHATTER_ANGLES[i] + 0.16 * sf;
      const rad = collarR * collarS + sfOut * 1.62;
      const altY = (i & 1) === 0 ? 0.08 : -0.06;
      const dy = 0.34 * Math.sin(sf * Math.PI * 0.85) - 0.34 * sf * sf + altY;
      frag.position.set(Math.cos(ang) * rad, dy, Math.sin(ang) * rad);
      frag.rotation.set(sf * 3.8 * (i % 2 === 0 ? 1 : -1), -ang + sf * 2.4, sf * 2.9);
      const fs = clamp(lerp(1.05, 0.22, sf * sf), 0.18, 1.10);
      frag.scale.setScalar(fs);
    }
  }

  // Ambient Golden Spark Embers (strictly y >= 0.18m)
  const embers = slot.partLists.sgSolarEmbers;
  if (embers) {
    const spread = 1.0 + ph.shatterFrac * 0.42;
    for (let i = 0; i < embers.length; i++) {
      const seed = SG_SOLAR_EMBER_SEEDS[i];
      const ember = embers[i];
      const rawCycle = t * seed.speed + seed.phase + slot.phaseOffset * 0.17;
      const frac = rawCycle - Math.floor(rawCycle);
      const ang = seed.angle + t * 0.55 + frac * 0.90;
      const rad = seed.radius * spread * (0.85 + 0.25 * Math.sin(frac * Math.PI));
      const y = Math.max(0.22, seed.yBase + frac * 1.92);
      const env = Math.sin(frac * Math.PI);
      const sc = clamp(seed.scale * (0.40 + 0.65 * env) * ph.visibility, 0.08, 1.25);
      ember.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      ember.rotation.set(0.18 * Math.sin(t * 4.0 + i), -ang, Math.PI * 0.5);
      ember.scale.setScalar(sc);
    }
  }

  // Shatter Shock-Ring (scale.y === 1.0 ALWAYS, y = 0.14m >= 0.08m)
  const shock = slot.parts.sgSolarShock;
  if (shock) {
    if (shatterActive) {
      shock.visible = true;
      const shockR = lerp(0.68, 2.58, sfOut);
      shock.scale.set(shockR, 1.0, shockR);
      shock.rotation.y = t * 1.25 + slot.phaseOffset;
    } else {
      shock.visible = false;
      shock.scale.set(1.0, 1.0, 1.0);
    }
  }
}

// ----------------------------------------------------------------------------
// 2. Glacial Rime Fetters
// ----------------------------------------------------------------------------

function buildGlacialRimeFettersSlot(ctx: AstralChainBuildCtx): void {
  const { spec, sealLayer, anchorLayer, chainLayer, collarLayer, ambientLayer, trackGeo } = ctx;
  const eyeLocalY = Math.max(0.24, spec.anchorEyeY - SG_ANCHOR_BASE_Y);

  // ---- Seal Layer (hexagonal frost-rune floor seal, y >= 0.016, scale.y === 1.0 ALWAYS) ----
  const darkHexGeo = trackGeo(buildChainDiscGeo(1.76, 6, 0.016, 0.004, 4));
  sealLayer.add(sgMakeMesh(darkHexGeo, ctx.darkCoreMat, 'sg_glacial_seal_dark_disc'));

  const auraHexGeo = trackGeo(buildChainDiscGeo(1.70, 6, 0.021, 0.004, 4));
  sealLayer.add(sgMakeMesh(auraHexGeo, ctx.auraMat, 'sg_glacial_seal_aura_disc'));

  const outerHexGeo = trackGeo(
    buildChainRingGeo(1.78, 2.20, 0.024, 6, {
      yBase: 0.017,
      bevelRatio: 0.18,
      shade: { baseHex: 0x204672, rimHex: 0x90dcff, metallicSpec: 0.48 },
    }),
  );
  sealLayer.add(sgMakeMesh(outerHexGeo, ctx.shadedMat, 'sg_glacial_seal_outer_ring'));

  const outerFrostRimGeo = trackGeo(
    buildChainRingGeo(1.72, 1.79, 0.018, 6, { yBase: 0.022, bevelRatio: 0.24 }),
  );
  sealLayer.add(sgMakeMesh(outerFrostRimGeo, ctx.primaryMat, 'sg_glacial_seal_outer_rim'));

  const frostRibGeo = trackGeo(
    buildChainFinGeo(0.78, 0.056, 0.011, 4, {
      taperStart: 0.34,
      shade: { baseHex: 0x204876, rimHex: 0x94e0ff, metallicSpec: 0.50 },
    }),
  );
  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const rib = sgMakeMesh(frostRibGeo, ctx.shadedMat, `sg_glacial_seal_rib_${i}`);
    rib.rotation.order = 'YXZ';
    rib.rotation.set(Math.PI * 0.5, -a, 0);
    rib.position.set(SG_COS_120[i] * 1.16, 0.032, SG_SIN_120[i] * 1.16);
    sealLayer.add(rib);
  }

  const sealSpin = sgMakeGroup('sg_glacial_seal_spin');
  const innerHexGeo = trackGeo(
    buildChainRingGeo(0.84, 1.14, 0.018, 6, {
      yBase: 0.024,
      bevelRatio: 0.20,
      shade: { baseHex: 0x1c3e66, rimHex: 0x88d4ff, metallicSpec: 0.46 },
    }),
  );
  sealSpin.add(sgMakeMesh(innerHexGeo, ctx.shadedMat, 'sg_glacial_seal_inner_hex'));

  const innerRuneGeo = trackGeo(
    buildChainRingGeo(1.14, 1.22, 0.016, 6, { yBase: 0.026, bevelRatio: 0.24 }),
  );
  sealSpin.add(sgMakeMesh(innerRuneGeo, ctx.primaryMat, 'sg_glacial_seal_inner_rune'));

  const starPointGeo = trackGeo(
    buildChainFinGeo(0.52, 0.072, 0.013, 4, {
      taperStart: 0.24,
      shade: { baseHex: 0x245082, rimHex: 0x9ae4ff, metallicSpec: 0.54 },
    }),
  );
  const starNeedleGeo = trackGeo(
    buildChainFinGeo(0.32, 0.036, 0.010, 4, { taperStart: 0.26 }),
  );
  for (let i = 0; i < 6; i++) {
    const ang = (i * TAU) / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const pt = sgMakeMesh(starPointGeo, ctx.shadedMat, `sg_glacial_seal_star_${i}`);
    pt.rotation.order = 'YXZ';
    pt.rotation.set(Math.PI * 0.5, -ang, 0);
    pt.position.set(ca * 1.14, 0.036, sa * 1.14);
    sealSpin.add(pt);

    const midAng = ang + TAU / 12;
    const needle = sgMakeMesh(starNeedleGeo, ctx.secondaryMat, `sg_glacial_seal_needle_${i}`);
    needle.rotation.order = 'YXZ';
    needle.rotation.set(Math.PI * 0.5, -midAng, 0);
    needle.position.set(Math.cos(midAng) * 0.88, 0.034, Math.sin(midAng) * 0.88);
    sealSpin.add(needle);
  }
  sealLayer.add(sealSpin);
  ctx.parts.sgGlacialSealSpin = sealSpin;

  // ---- Anchor Layer (3 faceted hexagonal blue-ice anchor spires at 120 deg) ----
  const baseDarkHexGeo = trackGeo(
    buildChainRingGeo(0.24, 0.39, 0.044, 6, { yBase: 0.0, bevelRatio: 0.16 }),
  );
  const spireGeo = trackGeo(
    buildChainLoftGeo(SG_GLACIAL_SPIRE_RINGS, 6, 0x204876, 0x94e0ff, {
      flatFacet: true,
      metallicSpec: 0.52,
    }),
  );
  const fangLGeo = trackGeo(
    buildChainLoftGeo(SG_GLACIAL_FANG_L_RINGS, 5, 0x1c3e68, 0x86d6ff, {
      flatFacet: true,
      metallicSpec: 0.50,
    }),
  );
  const fangRGeo = trackGeo(
    buildChainLoftGeo(SG_GLACIAL_FANG_R_RINGS, 5, 0x1c3e68, 0x86d6ff, {
      flatFacet: true,
      metallicSpec: 0.50,
    }),
  );
  const veinGeo = trackGeo(
    buildChainTubeGeo(SG_GLACIAL_VEIN_PTS, SG_GLACIAL_VEIN_RADII, 4, { capEnds: true }),
  );
  const iceShackleGeo = trackGeo(
    buildChainRingGeo(0.056, 0.106, 0.036, 6, {
      yBase: -0.018,
      bevelRatio: 0.22,
      shade: { baseHex: 0x245082, rimHex: 0x9ae4ff, metallicSpec: 0.54 },
    }),
  );
  const iceShackleGlowGeo = trackGeo(
    buildChainRingGeo(0.046, 0.064, 0.022, 6, { yBase: -0.011, bevelRatio: 0.25 }),
  );
  const iceClevisGeo = trackGeo(
    buildChainFinGeo(0.16, 0.048, 0.032, 4, {
      taperStart: 0.52,
      shade: { baseHex: 0x204876, rimHex: 0x94e0ff, metallicSpec: 0.50 },
    }),
  );

  const glacialAnchors: THREE.Object3D[] = [];
  const anchorEyes: THREE.Object3D[] = [];

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const anchor = sgMakeGroup(`sg_glacial_anchor_${i}`);
    anchor.position.set(SG_COS_120[i] * spec.anchorRadius, SG_ANCHOR_BASE_Y, SG_SIN_120[i] * spec.anchorRadius);
    anchor.rotation.y = -a;

    anchor.add(sgMakeMesh(baseDarkHexGeo, ctx.darkCoreMat, `sg_glacial_anchor_base_rim_${i}`));
    anchor.add(sgMakeMesh(spireGeo, ctx.shadedMat, `sg_glacial_anchor_spire_${i}`));
    anchor.add(sgMakeMesh(fangLGeo, ctx.shadedMat, `sg_glacial_anchor_fang_l_${i}`));
    anchor.add(sgMakeMesh(fangRGeo, ctx.shadedMat, `sg_glacial_anchor_fang_r_${i}`));
    anchor.add(sgMakeMesh(veinGeo, ctx.primaryMat, `sg_glacial_anchor_vein_${i}`));

    const anchorEye = sgMakeGroup(`sg_glacial_anchor_eye_${i}`);
    anchorEye.position.set(0, eyeLocalY, 0);

    const ringMesh = sgMakeMesh(iceShackleGeo, ctx.shadedMat, `sg_glacial_anchor_shackle_${i}`);
    ringMesh.rotation.x = Math.PI * 0.5;
    anchorEye.add(ringMesh);

    const glowMesh = sgMakeMesh(iceShackleGlowGeo, ctx.primaryMat, `sg_glacial_anchor_shackle_glow_${i}`);
    glowMesh.rotation.x = Math.PI * 0.5;
    anchorEye.add(glowMesh);

    const clevis = sgMakeMesh(iceClevisGeo, ctx.shadedMat, `sg_glacial_anchor_clevis_${i}`);
    clevis.position.set(0.02, 0, 0);
    anchorEye.add(clevis);

    anchor.add(anchorEye);
    anchorLayer.add(anchor);
    glacialAnchors.push(anchor);
    anchorEyes.push(anchorEye);
  }
  ctx.partLists.sgGlacialAnchors = glacialAnchors;
  ctx.partLists.anchorEyes = anchorEyes;

  // ---- Chain Layer (3 taut crystal-link chains + cyan frost-beam + cryo Fresnel sheath) ----
  const crystalLinksGeo = trackGeo(
    buildChainLinksGeo(10, 0.072, 0.022, {
      angularCrystal: true,
      loopSegs: 6,
      tubeSides: 4,
      shade: { baseHex: 0x245082, rimHex: 0x9ae4ff, metallicSpec: 0.52 },
    }),
  );
  const frostBeamGeo = trackGeo(
    buildChainTubeGeo(SG_CHAIN_SPINE_PTS, SG_CHAIN_SPINE_RADII, 6, { capEnds: true }),
  );
  const cryoAuraGeo = trackGeo(
    buildChainTubeGeo(SG_CHAIN_AURA_PTS, SG_CHAIN_AURA_RADII, 6, { capEnds: false }),
  );

  const chainSpans: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const span = sgMakeGroup(`sg_glacial_chain_span_${i}`);
    span.rotation.order = 'ZYX';
    span.add(sgMakeMesh(crystalLinksGeo, ctx.shadedMat, `sg_glacial_chain_links_${i}`));
    span.add(sgMakeMesh(frostBeamGeo, ctx.primaryMat, `sg_glacial_chain_beam_${i}`));
    span.add(sgMakeMesh(cryoAuraGeo, ctx.auraMat, `sg_glacial_chain_aura_${i}`));
    chainLayer.add(span);
    chainSpans.push(span);
  }
  ctx.partLists.chainSpans = chainSpans;

  // ---- Collar Layer (faceted hexagonal sapphire collar + 3 ice-clasp lugs + 6 crystal shards) ----
  const collarTop = sgMakeGroup('sg_glacial_collar_top');
  collarTop.position.set(0, 0.088, 0);
  const topHexGeo = trackGeo(
    buildChainRingGeo(0.66, 0.79, 0.074, 6, {
      yBase: -0.037,
      bevelRatio: 0.22,
      shade: { baseHex: 0x245082, rimHex: 0x9ae4ff, metallicSpec: 0.54 },
    }),
  );
  collarTop.add(sgMakeMesh(topHexGeo, ctx.shadedMat, 'sg_glacial_collar_top_hex'));
  const topFrostRimGeo = trackGeo(
    buildChainRingGeo(0.77, 0.81, 0.024, 6, { yBase: -0.012, bevelRatio: 0.25 }),
  );
  collarTop.add(sgMakeMesh(topFrostRimGeo, ctx.primaryMat, 'sg_glacial_collar_top_rim'));
  collarLayer.add(collarTop);
  ctx.parts.sgGlacialCollarTop = collarTop;

  const collarBot = sgMakeGroup('sg_glacial_collar_bot');
  collarBot.position.set(0, -0.088, 0);
  const botHexGeo = trackGeo(
    buildChainRingGeo(0.67, 0.80, 0.070, 6, {
      yBase: -0.035,
      startAngle: Math.PI / 6,
      bevelRatio: 0.22,
      shade: { baseHex: 0x1c426e, rimHex: 0x8ad8ff, metallicSpec: 0.50 },
    }),
  );
  collarBot.add(sgMakeMesh(botHexGeo, ctx.shadedMat, 'sg_glacial_collar_bot_hex'));
  const botFrostRimGeo = trackGeo(
    buildChainRingGeo(0.645, 0.680, 0.022, 6, {
      yBase: -0.011,
      startAngle: Math.PI / 6,
      bevelRatio: 0.25,
    }),
  );
  collarBot.add(sgMakeMesh(botFrostRimGeo, ctx.secondaryMat, 'sg_glacial_collar_bot_rim'));
  collarLayer.add(collarBot);
  ctx.parts.sgGlacialCollarBot = collarBot;

  const collarCore = sgMakeGroup('sg_glacial_collar_core');
  const darkHexBezelGeo = trackGeo(
    buildChainRingGeo(0.63, 0.72, 0.145, 6, { yBase: -0.0725, bevelRatio: 0.16 }),
  );
  collarCore.add(sgMakeMesh(darkHexBezelGeo, ctx.darkCoreMat, 'sg_glacial_collar_dark_bezel'));
  const cryoSleeveGeo = trackGeo(
    buildChainLoftGeo(SG_GLACIAL_AURA_SLEEVE_RINGS, 6, 0xffffff, 0xffffff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  collarCore.add(sgMakeMesh(cryoSleeveGeo, ctx.auraMat, 'sg_glacial_collar_aura_sleeve'));
  collarLayer.add(collarCore);
  ctx.parts.sgGlacialCollarCore = collarCore;

  // 3 ice-clasp lugs directly under collarLayer
  const iceClaspGeo = trackGeo(
    buildChainLoftGeo(SG_CLASP_HOUSING_RINGS, 6, 0x204876, 0x94e0ff, {
      flatFacet: true,
      metallicSpec: 0.52,
    }),
  );
  const iceLugRingGeo = trackGeo(
    buildChainRingGeo(0.042, 0.078, 0.028, 6, {
      yBase: -0.014,
      bevelRatio: 0.22,
      shade: { baseHex: 0x245082, rimHex: 0x9ae4ff, metallicSpec: 0.54 },
    }),
  );
  const iceLugPinGeo = trackGeo(
    buildChainRingGeo(0.022, 0.042, 0.036, 6, { yBase: -0.018, bevelRatio: 0.25 }),
  );

  const collarLugs: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const lug = sgMakeGroup(`sg_glacial_collar_lug_${i}`);
    lug.position.set(SG_COS_120[i] * spec.collarRadius, 0, SG_SIN_120[i] * spec.collarRadius);
    lug.rotation.y = -a;
    lug.add(sgMakeMesh(iceClaspGeo, ctx.shadedMat, `sg_glacial_collar_clasp_${i}`));
    const lugRing = sgMakeMesh(iceLugRingGeo, ctx.shadedMat, `sg_glacial_collar_lug_ring_${i}`);
    lugRing.rotation.x = Math.PI * 0.5;
    lug.add(lugRing);
    const lugPin = sgMakeMesh(iceLugPinGeo, ctx.primaryMat, `sg_glacial_collar_lug_pin_${i}`);
    lugPin.rotation.x = Math.PI * 0.5;
    lug.add(lugPin);
    collarLayer.add(lug);
    collarLugs.push(lug);
  }
  ctx.partLists.collarLugs = collarLugs;

  // 6 shattering crystal collar shards (visible at u >= 0.75)
  const shatterCrystalGeo = trackGeo(
    buildChainLoftGeo(SG_GLACIAL_SHATTER_RINGS, 6, 0x245082, 0x9ae4ff, {
      flatFacet: true,
      metallicSpec: 0.54,
    }),
  );
  const shatterCoreFinGeo = trackGeo(
    buildChainFinGeo(0.26, 0.022, 0.016, 4, { symmetric: true }),
  );
  const glacialShatter: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const frag = sgMakeGroup(`sg_glacial_shatter_${i}`);
    frag.add(sgMakeMesh(shatterCrystalGeo, ctx.shadedMat, `sg_glacial_shatter_crystal_${i}`));
    const vein = sgMakeMesh(
      shatterCoreFinGeo,
      i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
      `sg_glacial_shatter_vein_${i}`,
    );
    vein.rotation.z = Math.PI * 0.5;
    frag.add(vein);
    frag.visible = false;
    collarLayer.add(frag);
    glacialShatter.push(frag);
  }
  ctx.partLists.sgGlacialShatter = glacialShatter;

  // ---- Ambient Layer (10 hovering faceted frost-shards + hexagonal shatter shock-ring) ----
  const shardCrystalGeo = trackGeo(
    buildChainLoftGeo(SG_GLACIAL_SHARD_RINGS, 5, 0x245082, 0x9ae4ff, {
      flatFacet: true,
      metallicSpec: 0.52,
    }),
  );
  const shardGlintGeo = trackGeo(
    buildChainFinGeo(0.22, 0.018, 0.012, 4, { symmetric: true }),
  );
  const glacialShards: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SHARD_SEEDS.length; i++) {
    const shard = sgMakeGroup(`sg_glacial_shard_${i}`);
    shard.add(sgMakeMesh(shardCrystalGeo, ctx.shadedMat, `sg_glacial_shard_body_${i}`));
    if (i % 2 === 0) {
      const glint = sgMakeMesh(shardGlintGeo, ctx.secondaryMat, `sg_glacial_shard_glint_${i}`);
      glint.rotation.z = Math.PI * 0.5;
      shard.add(glint);
    }
    shard.position.set(0, 0.60, 0);
    ambientLayer.add(shard);
    glacialShards.push(shard);
  }
  ctx.partLists.sgGlacialShards = glacialShards;

  const shockGroup = sgMakeGroup('sg_glacial_shock');
  shockGroup.position.set(0, 0.14, 0);
  const shockDarkHexGeo = trackGeo(
    buildChainRingGeo(0.74, 1.05, 0.022, 6, { yBase: -0.011, bevelRatio: 0.18 }),
  );
  const shockOuterHexGeo = trackGeo(
    buildChainRingGeo(0.98, 1.14, 0.028, 6, { yBase: -0.014, bevelRatio: 0.24 }),
  );
  const shockInnerHexGeo = trackGeo(
    buildChainRingGeo(0.68, 0.76, 0.018, 6, { yBase: -0.009, bevelRatio: 0.24 }),
  );
  shockGroup.add(sgMakeMesh(shockDarkHexGeo, ctx.darkCoreMat, 'sg_glacial_shock_dark_frame'));
  shockGroup.add(sgMakeMesh(shockOuterHexGeo, ctx.primaryMat, 'sg_glacial_shock_outer_rim'));
  shockGroup.add(sgMakeMesh(shockInnerHexGeo, ctx.secondaryMat, 'sg_glacial_shock_inner_rim'));
  shockGroup.visible = false;
  ambientLayer.add(shockGroup);
  ctx.parts.sgGlacialShock = shockGroup;
}

function animateGlacialRimeFetters(
  slot: AstralChainSlot,
  ph: AstralChainPhaseState,
  t: number,
): void {
  const spec = slot.spec;
  const anchorR = spec.anchorRadius;
  const collarR = spec.collarRadius;
  const eyeLocalY = Math.max(0.24, spec.anchorEyeY - SG_ANCHOR_BASE_Y);

  // Clamped HDR pulses (<= 1.68) & smooth opacity envelope
  const priBoost = 0.88 + 0.15 * ph.surge;
  const secBoost = 0.86 + 0.16 * ph.surge;
  setChainHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priBoost,
    slot.primaryRgb[1] * priBoost,
    slot.primaryRgb[2] * priBoost,
    1.68,
  );
  setChainHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secBoost,
    slot.secondaryRgb[1] * secBoost,
    slot.secondaryRgb[2] * secBoost,
    1.68,
  );
  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.10 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.82 + 0.10 * ph.surge), 0, 0.92);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.96, 0, 0.96);

  // Seal Layer: scale.y === 1.0 ALWAYS
  const sealS = Math.max(0.18, ph.sealScale);
  slot.sealLayer.scale.set(sealS, 1.0, sealS);
  const sealSpin = slot.parts.sgGlacialSealSpin;
  if (sealSpin) {
    sealSpin.rotation.y = -t * 0.50 - slot.phaseOffset - ph.shatterFrac * 1.25;
  }

  // Collar Layer position & counter-rotating faceted hex collars
  const collarY = spec.collarHeight + 0.028 * Math.sin(t * 2.7 + slot.phaseOffset) + ph.tensionTremor;
  const collarS = clamp(ph.collarScale, 0.25, 1.40);
  slot.collarLayer.position.set(0, collarY, 0);

  const ringIntact = ph.shatterFrac < 0.72;
  const ringScale = collarS * (1.0 - smoothstep(0.15, 0.72, ph.shatterFrac) * 0.35);
  const collarTop = slot.parts.sgGlacialCollarTop;
  const collarBot = slot.parts.sgGlacialCollarBot;
  const collarCore = slot.parts.sgGlacialCollarCore;
  if (collarTop) {
    collarTop.visible = ringIntact;
    collarTop.scale.set(ringScale, 1.0, ringScale);
    collarTop.rotation.y = t * 0.82 + slot.phaseOffset;
  }
  if (collarBot) {
    collarBot.visible = ringIntact;
    collarBot.scale.set(ringScale, 1.0, ringScale);
    collarBot.rotation.y = -t * 0.72 - slot.phaseOffset * 0.6;
  }
  if (collarCore) {
    collarCore.visible = ringIntact;
    collarCore.scale.set(ringScale, 1.0, ringScale);
    collarCore.rotation.y = -t * 0.26;
  }

  // Anchors, Collar Lugs, and Exact 0.000m Locked Crystal Chain Spans
  const anchors = slot.partLists.sgGlacialAnchors;
  const collarLugs = slot.partLists.collarLugs;
  const chainSpans = slot.partLists.chainSpans;
  const lugScale = clamp(lerp(0.55, 1.0, ph.erupt) * (1.0 - 0.35 * ph.fade), 0.35, 1.12);
  const crossS = clamp(
    Math.min(1.0, ph.anchorRise * 0.96) * (1.0 + 0.04 * ph.surge) * (1.0 - 0.38 * ph.fade),
    0.30,
    1.08,
  );

  for (let i = 0; i < 3; i++) {
    const ca = SG_COS_120[i];
    const sa = SG_SIN_120[i];

    const anchor = anchors ? anchors[i] : undefined;
    if (anchor) {
      anchor.scale.set(1.0, ph.anchorRise, 1.0);
    }

    const ax = ca * anchorR;
    const ay = SG_ANCHOR_BASE_Y + eyeLocalY * ph.anchorRise;
    const az = sa * anchorR;

    const cx = ca * collarR * collarS;
    const cy = collarY;
    const cz = sa * collarR * collarS;

    const lug = collarLugs ? collarLugs[i] : undefined;
    if (lug) {
      lug.position.set(cx, 0, cz);
      lug.scale.setScalar(lugScale);
      lug.visible = ph.fade < 0.88;
    }

    const span = chainSpans ? chainSpans[i] : undefined;
    if (span) {
      const twist = 0.14 * Math.cos(t * 3.8 + i * 2.0943951 + slot.phaseOffset);
      alignChainSpanZYX(span, ax, ay, az, cx, cy, cz, ph.chainReach, crossS, twist);
    }
  }

  // Shattering Crystal Collar Shards (u >= 0.75, minY strictly >= 0.08m)
  const frags = slot.partLists.sgGlacialShatter;
  const shatterActive = ph.u >= 0.75;
  const sf = shatterActive ? clamp((ph.u - 0.75) / 0.25, 0, 1) : 0;
  const sfOut = easeOutCubic(sf);
  if (frags) {
    for (let i = 0; i < frags.length; i++) {
      const frag = frags[i];
      if (!shatterActive) {
        frag.visible = false;
        frag.position.set(0, 0, 0);
        frag.scale.setScalar(1.0);
        continue;
      }
      frag.visible = true;
      const ang = SG_SHATTER_ANGLES[i] - 0.14 * sf;
      const rad = collarR * collarS + sfOut * 1.70;
      const altY = (i & 1) === 0 ? 0.10 : -0.06;
      const dy = 0.36 * Math.sin(sf * Math.PI * 0.85) - 0.32 * sf * sf + altY;
      frag.position.set(Math.cos(ang) * rad, dy, Math.sin(ang) * rad);
      frag.rotation.set(sf * 4.2 * (i % 2 === 0 ? 1 : -1), -ang - sf * 2.8, sf * 3.2);
      const fs = clamp(lerp(1.08, 0.22, sf * sf), 0.18, 1.12);
      frag.scale.setScalar(fs);
    }
  }

  // Ambient Hovering Faceted Frost-Shards (strictly y >= 0.22m)
  const shards = slot.partLists.sgGlacialShards;
  if (shards) {
    const spread = 1.0 + ph.shatterFrac * 0.48;
    for (let i = 0; i < shards.length; i++) {
      const seed = SG_GLACIAL_SHARD_SEEDS[i];
      const shard = shards[i];
      const ang = seed.angle - t * seed.speed * 0.75;
      const rad = seed.radius * spread + 0.08 * Math.sin(t * 1.6 + seed.phase);
      const y = Math.max(0.34, seed.yBase + 0.14 * Math.sin(t * 2.1 + seed.phase) + ph.shatterFrac * 0.28);
      const sc = clamp(seed.scale * (0.45 + 0.55 * ph.erupt) * ph.visibility, 0.08, 1.22);
      shard.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      shard.rotation.set(0.22 * Math.sin(t * 1.8 + seed.phase), t * 1.65 + seed.phase, 0.16 * Math.cos(t * 1.4 + seed.phase));
      shard.scale.setScalar(sc);
    }
  }

  // Hexagonal Shatter Shock-Ring (scale.y === 1.0 ALWAYS, y = 0.14m >= 0.08m)
  const shock = slot.parts.sgGlacialShock;
  if (shock) {
    if (shatterActive) {
      shock.visible = true;
      const shockR = lerp(0.68, 2.66, sfOut);
      shock.scale.set(shockR, 1.0, shockR);
      shock.rotation.y = -t * 1.10 - slot.phaseOffset;
    } else {
      shock.visible = false;
      shock.scale.set(1.0, 1.0, 1.0);
    }
  }
}

// ============================================================================
// Subagent 2 Splice: tempest_arc_tethers & nightlord_destined_chains
// ============================================================================

const TN_TEMPEST_SHADE_SLATE = {
  baseHex: 0x2e3e56,
  rimHex: 0x84c4f4,
  aoStrength: 0.30,
  metallicSpec: 0.44,
} as const;

const TN_TEMPEST_SHADE_RING = {
  baseHex: 0x344662,
  rimHex: 0x8cc8f4,
  aoStrength: 0.26,
  metallicSpec: 0.42,
} as const;

const TN_TEMPEST_SHADE_COPPER = {
  baseHex: 0x7c4a1e,
  rimHex: 0xe29840,
  aoStrength: 0.28,
  metallicSpec: 0.54,
} as const;

const TN_NIGHTLORD_SHADE_BASALT = {
  baseHex: 0x1a1226,
  rimHex: 0x8448d8,
  aoStrength: 0.30,
  metallicSpec: 0.44,
} as const;

const TN_NIGHTLORD_SHADE_FANG = {
  baseHex: 0x1a1226,
  rimHex: 0x864cd8,
  aoStrength: 0.32,
  metallicSpec: 0.46,
} as const;

const TN_NIGHTLORD_SHADE_CHAIN = {
  baseHex: 0x1c1428,
  rimHex: 0x9054e4,
  aoStrength: 0.28,
  metallicSpec: 0.48,
} as const;

const TN_TEMPEST_SEAL_ANGLES: readonly number[] = [
  0,
  Math.PI * 0.5,
  Math.PI,
  Math.PI * 1.5,
];

function tnMakeGroup(name: string, parent?: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  if (parent) {
    parent.add(g);
  }
  return g;
}

function tnAddMesh(
  ctx: AstralChainBuildCtx,
  parent: THREE.Object3D,
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): THREE.Mesh {
  const m = new THREE.Mesh(ctx.trackGeo(geo), mat);
  m.name = name;
  parent.add(m);
  return m;
}

/**
 * Generates non-uniformly spaced organic lightning arc polyline strictly from [0,0,0] to [1,0,0].
 * Uses multi-octave incommensurate harmonics + localized asymmetric plasma kinks (ZERO uniform sawtooth).
 */
function tnBuildOrganicArcPath(
  seed: number,
  pointCount: number,
  ampY: number,
  ampZ: number,
  phaseShift: number,
): {
  readonly points: [number, number, number][];
  readonly radii: number[];
} {
  const n = Math.max(7, Math.floor(pointCount));
  const points: [number, number, number][] = [];
  const radii: number[] = [];

  const kinkA = 0.29 + 0.06 * Math.sin(seed * 2.3);
  const kinkB = 0.67 + 0.05 * Math.cos(seed * 1.9);

  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    if (i === 0) {
      points.push([0, 0, 0]);
      radii.push(0.015);
      continue;
    }
    if (i === n - 1) {
      points.push([1, 0, 0]);
      radii.push(0.015);
      continue;
    }

    // Smooth monotonic non-uniform spacing clustered slightly near mid-span discharge kinks
    const warp = 0.022 * Math.sin(f * TAU * 1.5 + seed * 1.7) * Math.sin(f * Math.PI);
    const x = clamp(f + warp, 0.02, 0.98);
    const env = Math.pow(Math.sin(f * Math.PI), 0.85);

    const gA = Math.exp(-Math.pow((f - kinkA) / 0.11, 2));
    const gB = Math.exp(-Math.pow((f - kinkB) / 0.10, 2));

    const harmY =
      0.52 * Math.sin(f * 3.15 * Math.PI + seed * 1.4 + phaseShift) +
      0.31 * Math.cos(f * 6.85 * Math.PI - seed * 2.1 + phaseShift * 1.3) +
      0.17 * Math.sin(f * 11.4 * Math.PI + seed * 3.3);
    const harmZ =
      0.48 * Math.cos(f * 2.75 * Math.PI + seed * 2.6 + phaseShift * 0.9) +
      0.34 * Math.sin(f * 6.10 * Math.PI + seed * 1.2 - phaseShift) +
      0.18 * Math.cos(f * 12.2 * Math.PI - seed * 2.9);

    const dy = (harmY * ampY + gA * ampY * 0.62 - gB * ampY * 0.48) * env;
    const dz = (harmZ * ampZ - gA * ampZ * 0.44 + gB * ampZ * 0.58) * env;

    points.push([x, dy, dz]);
    const bulge = 0.78 + 0.34 * env + 0.18 * (gA + gB);
    radii.push(0.016 * bulge);
  }

  return { points, radii };
}

/**
 * Generates a helical-organic gilded destiny filament strictly from [0,0,0] to [1,0,0]
 * that weaves cleanly around the forged obsidian chain links.
 */
function tnBuildHelixFilamentPath(
  seed: number,
  pointCount: number,
  helixR: number,
  turns: number,
): {
  readonly points: [number, number, number][];
  readonly radii: number[];
} {
  const n = Math.max(9, Math.floor(pointCount));
  const points: [number, number, number][] = [];
  const radii: number[] = [];

  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    if (i === 0) {
      points.push([0, 0, 0]);
      radii.push(0.010);
      continue;
    }
    if (i === n - 1) {
      points.push([1, 0, 0]);
      radii.push(0.010);
      continue;
    }
    const env = Math.sin(f * Math.PI);
    const ang = f * TAU * turns + seed;
    const wobble = 1.0 + 0.16 * Math.sin(f * TAU * 3.7 + seed * 1.8);
    const r = helixR * env * wobble;
    points.push([f, Math.cos(ang) * r, Math.sin(ang) * r]);
    radii.push(0.011 + 0.005 * env);
  }

  return { points, radii };
}

// ============================================================================
// Archetype 3: tempest_arc_tethers
// ============================================================================

function buildTempestArcTethersSlot(ctx: AstralChainBuildCtx): void {
  const anchorR = ctx.spec.anchorRadius;
  const eyeLocalY = ctx.spec.anchorEyeY;
  const collarR = ctx.spec.collarRadius;

  // --------------------------------------------------------------------------
  // 1. Seal Layer (y >= 0.016, scale.y === 1.0 ALWAYS)
  // --------------------------------------------------------------------------
  tnAddMesh(
    ctx,
    ctx.sealLayer,
    'tn_tempest_seal_core_disc',
    buildChainDiscGeo(1.76, 8, 0.016, 0.004, 4),
    ctx.darkCoreMat,
  );
  tnAddMesh(
    ctx,
    ctx.sealLayer,
    'tn_tempest_seal_aura_disc',
    buildChainDiscGeo(1.88, 8, 0.021, 0.004, 4),
    ctx.auraMat,
  );
  tnAddMesh(
    ctx,
    ctx.sealLayer,
    'tn_tempest_seal_outer_ring',
    buildChainRingGeo(1.78, 2.22, 0.022, 8, {
      yBase: 0.017,
      bevelRatio: 0.18,
      shade: TN_TEMPEST_SHADE_RING,
    }),
    ctx.shadedMat,
  );
  tnAddMesh(
    ctx,
    ctx.sealLayer,
    'tn_tempest_seal_outer_arc',
    buildChainRingGeo(2.20, 2.26, 0.012, 24, {
      yBase: 0.022,
      bevelRatio: 0.22,
    }),
    ctx.primaryMat,
  );

  // Rotating inner bronze storm-compass glyph
  const sealSpin = tnMakeGroup('tn_tempest_seal_spin', ctx.sealLayer);
  ctx.parts.tnTempestSealSpin = sealSpin;

  tnAddMesh(
    ctx,
    sealSpin,
    'tn_tempest_seal_compass_ring',
    buildChainRingGeo(1.10, 1.36, 0.018, 8, {
      yBase: 0.022,
      scallopFreq: 8,
      scallopAmp: 0.052,
      bevelRatio: 0.18,
      shade: TN_TEMPEST_SHADE_COPPER,
    }),
    ctx.shadedMat,
  );
  tnAddMesh(
    ctx,
    sealSpin,
    'tn_tempest_seal_compass_glow',
    buildChainRingGeo(0.94, 1.02, 0.012, 16, {
      yBase: 0.024,
      bevelRatio: 0.22,
    }),
    ctx.secondaryMat,
  );
  tnAddMesh(
    ctx,
    sealSpin,
    'tn_tempest_seal_inner_cyan',
    buildChainRingGeo(0.62, 0.68, 0.010, 16, {
      yBase: 0.025,
      bevelRatio: 0.22,
    }),
    ctx.primaryMat,
  );

  for (let ni = 0; ni < TN_TEMPEST_SEAL_ANGLES.length; ni++) {
    const a = TN_TEMPEST_SEAL_ANGLES[ni];
    const needle = tnAddMesh(
      ctx,
      sealSpin,
      `tn_tempest_seal_needle_${ni}`,
      buildChainFinGeo(0.46, 0.044, 0.010, 5, {
        taperStart: 0.26,
        shade: TN_TEMPEST_SHADE_COPPER,
      }),
      ctx.shadedMat,
    );
    needle.position.set(Math.cos(a) * 1.24, 0.036, Math.sin(a) * 1.24);
    needle.rotation.order = 'YXZ';
    needle.rotation.set(Math.PI * 0.5, -a, 0);
  }

  // 3 Grounded copper conduit lines radiating from the compass to the 3 bollards
  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const conduitPts: [number, number, number][] = [
      [ca * 1.26, 0.034, sa * 1.26],
      [ca * 1.60, 0.036, sa * 1.60],
      [ca * 1.94, 0.036, sa * 1.94],
      [ca * (anchorR - 0.06), 0.034, sa * (anchorR - 0.06)],
    ];
    tnAddMesh(
      ctx,
      ctx.sealLayer,
      `tn_tempest_conduit_copper_${i}`,
      buildChainTubeGeo(conduitPts, [0.015, 0.016, 0.016, 0.015], 5, {
        aspect: 1.65,
        shade: TN_TEMPEST_SHADE_COPPER,
      }),
      ctx.shadedMat,
    );
    const tracePts: [number, number, number][] = [
      [ca * 1.28, 0.048, sa * 1.28],
      [ca * 1.62, 0.050, sa * 1.62],
      [ca * 1.96, 0.050, sa * 1.96],
      [ca * (anchorR - 0.12), 0.048, sa * (anchorR - 0.12)],
    ];
    tnAddMesh(
      ctx,
      ctx.sealLayer,
      `tn_tempest_conduit_arc_${i}`,
      buildChainTubeGeo(tracePts, [0.007, 0.008, 0.008, 0.007], 4, {
        aspect: 1.2,
      }),
      ctx.primaryMat,
    );
  }

  // --------------------------------------------------------------------------
  // 2. Anchor Layer — 3 Copper-Banded Storm-Anchor Bollards at 120 deg
  // --------------------------------------------------------------------------
  const anchors: THREE.Object3D[] = [];
  const anchorEyes: THREE.Object3D[] = [];
  ctx.partLists.tnTempestAnchors = anchors;
  ctx.partLists.anchorEyes = anchorEyes;

  const plinthRings: readonly ChainLoftRing[] = [
    { y: 0.00, rx: 0.34, rz: 0.34, ridgeAmp: 0.08, ridgeFreq: 8 },
    { y: 0.08, rx: 0.31, rz: 0.31, xOffset: 0.01, ridgeAmp: 0.07, ridgeFreq: 8 },
    { y: 0.18, rx: 0.24, rz: 0.24, xOffset: 0.02, ridgeAmp: 0.05, ridgeFreq: 8 },
    { y: 0.25, rx: 0.20, rz: 0.20, xOffset: 0.03 },
  ];

  const shaftRings: readonly ChainLoftRing[] = [
    { y: 0.18, rx: 0.19, rz: 0.19, xOffset: 0.02, ridgeAmp: 0.04, ridgeFreq: 8 },
    { y: 0.38, rx: 0.165, rz: 0.165, xOffset: 0.04, ridgeAmp: 0.04, ridgeFreq: 8 },
    { y: 0.56, rx: 0.145, rz: 0.145, xOffset: 0.055 },
    { y: 0.68, rx: 0.155, rz: 0.155, xOffset: 0.068 },
    { y: 0.86, rx: 0.138, rz: 0.138, xOffset: 0.095, ridgeAmp: 0.04, ridgeFreq: 8 },
    { y: 0.98, rx: 0.165, rz: 0.165, xOffset: 0.112 },
    { y: 1.06, rx: 0.120, rz: 0.120, xOffset: 0.124 },
  ];

  const coilLoRings: readonly ChainLoftRing[] = [
    { y: 0.33, rx: 0.175, rz: 0.175, xOffset: 0.034 },
    { y: 0.37, rx: 0.215, rz: 0.215, xOffset: 0.040, ridgeAmp: 0.06, ridgeFreq: 10 },
    { y: 0.42, rx: 0.218, rz: 0.218, xOffset: 0.045, ridgeAmp: 0.06, ridgeFreq: 10 },
    { y: 0.46, rx: 0.170, rz: 0.170, xOffset: 0.049 },
  ];

  const coilHiRings: readonly ChainLoftRing[] = [
    { y: 0.75, rx: 0.158, rz: 0.158, xOffset: 0.078 },
    { y: 0.79, rx: 0.198, rz: 0.198, xOffset: 0.084, ridgeAmp: 0.06, ridgeFreq: 10 },
    { y: 0.84, rx: 0.200, rz: 0.200, xOffset: 0.090, ridgeAmp: 0.06, ridgeFreq: 10 },
    { y: 0.88, rx: 0.152, rz: 0.152, xOffset: 0.096 },
  ];

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const anchor = tnMakeGroup(`tn_tempest_bollard_${i}`, ctx.anchorLayer);
    anchor.position.set(Math.cos(a) * anchorR, 0.02, Math.sin(a) * anchorR);
    anchor.rotation.set(0, -a, 0);
    anchors.push(anchor);

    // Fluted storm-slate plinth
    tnAddMesh(
      ctx,
      anchor,
      `tn_tempest_bollard_plinth_${i}`,
      buildChainLoftGeo(plinthRings, 8, TN_TEMPEST_SHADE_SLATE.baseHex, TN_TEMPEST_SHADE_SLATE.rimHex, {
        aoStrength: TN_TEMPEST_SHADE_SLATE.aoStrength,
        metallicSpec: TN_TEMPEST_SHADE_SLATE.metallicSpec,
      }),
      ctx.shadedMat,
    );

    // Tapered bronze-slate pillar shaft
    tnAddMesh(
      ctx,
      anchor,
      `tn_tempest_bollard_shaft_${i}`,
      buildChainLoftGeo(shaftRings, 8, TN_TEMPEST_SHADE_RING.baseHex, TN_TEMPEST_SHADE_RING.rimHex, {
        aoStrength: 0.28,
        metallicSpec: 0.48,
      }),
      ctx.shadedMat,
    );

    // 2 sculpted forged copper coil collars
    tnAddMesh(
      ctx,
      anchor,
      `tn_tempest_bollard_coil_lo_${i}`,
      buildChainLoftGeo(coilLoRings, 10, TN_TEMPEST_SHADE_COPPER.baseHex, TN_TEMPEST_SHADE_COPPER.rimHex, {
        aoStrength: TN_TEMPEST_SHADE_COPPER.aoStrength,
        metallicSpec: TN_TEMPEST_SHADE_COPPER.metallicSpec,
      }),
      ctx.shadedMat,
    );
    tnAddMesh(
      ctx,
      anchor,
      `tn_tempest_bollard_coil_hi_${i}`,
      buildChainLoftGeo(coilHiRings, 10, TN_TEMPEST_SHADE_COPPER.baseHex, TN_TEMPEST_SHADE_COPPER.rimHex, {
        aoStrength: TN_TEMPEST_SHADE_COPPER.aoStrength,
        metallicSpec: TN_TEMPEST_SHADE_COPPER.metallicSpec,
      }),
      ctx.shadedMat,
    );

    // Storm-gold coil seam glints
    const seamLo = tnAddMesh(
      ctx,
      anchor,
      `tn_tempest_bollard_seam_lo_${i}`,
      buildChainRingGeo(0.205, 0.228, 0.016, 12, { yBase: 0.388 }),
      ctx.secondaryMat,
    );
    seamLo.position.set(0.042, 0, 0);

    const seamHi = tnAddMesh(
      ctx,
      anchor,
      `tn_tempest_bollard_seam_hi_${i}`,
      buildChainRingGeo(0.188, 0.210, 0.016, 12, { yBase: 0.808 }),
      ctx.secondaryMat,
    );
    seamHi.position.set(0.087, 0, 0);

    // Twin mini forked collector tines on top (height ~1.24m)
    for (let s = 0; s < 2; s++) {
      const sideSign = s === 0 ? 1 : -1;
      const tineRings: readonly ChainLoftRing[] = [
        { y: 1.00, rx: 0.048, rz: 0.044, xOffset: 0.118, zOffset: sideSign * 0.052 },
        { y: 1.10, rx: 0.036, rz: 0.032, xOffset: 0.142, zOffset: sideSign * 0.110 },
        { y: 1.19, rx: 0.022, rz: 0.020, xOffset: 0.158, zOffset: sideSign * 0.148 },
        { y: 1.24, rx: 0.008, rz: 0.008, xOffset: 0.162, zOffset: sideSign * 0.156 },
      ];
      tnAddMesh(
        ctx,
        anchor,
        `tn_tempest_bollard_tine_${i}_${s}`,
        buildChainLoftGeo(tineRings, 6, TN_TEMPEST_SHADE_COPPER.baseHex, TN_TEMPEST_SHADE_COPPER.rimHex, {
          aoStrength: 0.24,
          metallicSpec: 0.56,
        }),
        ctx.shadedMat,
      );
    }

    // Mini spark bridge arcing between the twin collector tines
    const sparkPts: [number, number, number][] = [
      [0.158, 1.21, -0.148],
      [0.148, 1.245, -0.052],
      [0.168, 1.225, 0.048],
      [0.158, 1.21, 0.148],
    ];
    tnAddMesh(
      ctx,
      anchor,
      `tn_tempest_bollard_spark_${i}`,
      buildChainTubeGeo(sparkPts, [0.007, 0.011, 0.010, 0.007], 4),
      ctx.primaryMat,
    );

    // Anchor eye marker at exact (0, eyeLocalY, 0) with sculpted discharge insulator head
    const anchorEye = tnMakeGroup(`tn_tempest_anchor_eye_${i}`, anchor);
    anchorEye.position.set(0, eyeLocalY, 0);
    anchorEyes.push(anchorEye);

    const insMount = tnAddMesh(
      ctx,
      anchorEye,
      `tn_tempest_insulator_mount_${i}`,
      buildChainRingGeo(0.068, 0.122, 0.054, 10, {
        yBase: -0.027,
        bevelRatio: 0.22,
        shade: TN_TEMPEST_SHADE_COPPER,
      }),
      ctx.shadedMat,
    );
    insMount.rotation.z = Math.PI * 0.5;

    const insGlow = tnAddMesh(
      ctx,
      anchorEye,
      `tn_tempest_insulator_glow_${i}`,
      buildChainRingGeo(0.046, 0.078, 0.036, 12, {
        yBase: -0.018,
        bevelRatio: 0.24,
      }),
      ctx.primaryMat,
    );
    insGlow.rotation.z = Math.PI * 0.5;

    const insCore = tnAddMesh(
      ctx,
      anchorEye,
      `tn_tempest_insulator_core_${i}`,
      buildChainLoftGeo(
        [
          { y: -0.032, rx: 0.012, rz: 0.012 },
          { y: 0.000, rx: 0.040, rz: 0.040 },
          { y: 0.032, rx: 0.012, rz: 0.012 },
        ],
        6,
        0xffffff,
        0xffffff,
        { bakeColor: false },
      ),
      ctx.secondaryMat,
    );
    insCore.rotation.z = Math.PI * 0.5;
  }

  // --------------------------------------------------------------------------
  // 3. Chain Layer — 3 Organic Non-Uniform Crackling Cobalt-Gold Arc Chains
  // --------------------------------------------------------------------------
  const chainSpans: THREE.Object3D[] = [];
  ctx.partLists.chainSpans = chainSpans;

  for (let i = 0; i < 3; i++) {
    const span = tnMakeGroup(`tn_tempest_chain_span_${i}`, ctx.chainLayer);
    span.rotation.order = 'ZYX';
    chainSpans.push(span);

    const seed = 1.15 + i * 2.37;
    const primaryArc = tnBuildOrganicArcPath(seed, 15, 0.048, 0.044, 0.0);
    const goldArc = tnBuildOrganicArcPath(seed + 1.42, 15, 0.040, 0.046, 2.05);
    const coreArc = tnBuildOrganicArcPath(seed + 0.35, 13, 0.022, 0.020, 0.45);

    // Primary braided electric-cyan plasma vein
    tnAddMesh(
      ctx,
      span,
      `tn_tempest_arc_primary_${i}`,
      buildChainTubeGeo(primaryArc.points, primaryArc.radii, 5, { aspect: 1.05 }),
      ctx.primaryMat,
    );

    // Intertwined secondary storm-gold arc filament
    const goldRadii: number[] = [];
    for (let r = 0; r < goldArc.radii.length; r++) {
      goldRadii.push(goldArc.radii[r] * 0.68);
    }
    tnAddMesh(
      ctx,
      span,
      `tn_tempest_arc_gold_${i}`,
      buildChainTubeGeo(goldArc.points, goldRadii, 4),
      ctx.secondaryMat,
    );

    // Thin dark-indigo ionized plasma spine
    const coreRadii: number[] = [];
    for (let r = 0; r < coreArc.radii.length; r++) {
      coreRadii.push(coreArc.radii[r] * 0.72);
    }
    tnAddMesh(
      ctx,
      span,
      `tn_tempest_arc_core_${i}`,
      buildChainTubeGeo(coreArc.points, coreRadii, 4),
      ctx.darkCoreMat,
    );

    // Grazing-Fresnel ionized sheath
    const sheathRadii: number[] = [];
    for (let r = 0; r < coreArc.points.length; r++) {
      const frac = r / (coreArc.points.length - 1);
      sheathRadii.push(0.018 + 0.036 * Math.sin(frac * Math.PI));
    }
    tnAddMesh(
      ctx,
      span,
      `tn_tempest_arc_sheath_${i}`,
      buildChainTubeGeo(coreArc.points, sheathRadii, 6, { capEnds: false }),
      ctx.auraMat,
    );

    // Subtle interlocking bronze insulator beads anchored along the spine
    const beadIndices: readonly number[] = [3, 6, 9];
    for (let bi = 0; bi < beadIndices.length; bi++) {
      const pt = coreArc.points[beadIndices[bi]];
      const bead = tnAddMesh(
        ctx,
        span,
        `tn_tempest_arc_bead_${i}_${bi}`,
        buildChainRingGeo(0.022, 0.044, 0.020, 8, {
          yBase: -0.010,
          bevelRatio: 0.22,
          shade: TN_TEMPEST_SHADE_COPPER,
        }),
        ctx.shadedMat,
      );
      bead.position.set(pt[0], pt[1], pt[2]);
      bead.rotation.z = Math.PI * 0.5;
    }
  }

  // --------------------------------------------------------------------------
  // 4. Collar Layer — Twin-Ringed Storm-Compass Lock Band
  // --------------------------------------------------------------------------
  const collarTop = tnMakeGroup('tn_tempest_collar_top', ctx.collarLayer);
  collarTop.position.set(0, 0.09, 0);
  ctx.parts.tnTempestCollarTop = collarTop;

  tnAddMesh(
    ctx,
    collarTop,
    'tn_tempest_collar_top_band',
    buildChainRingGeo(collarR - 0.055, collarR + 0.075, 0.062, 16, {
      yBase: -0.031,
      scallopFreq: 8,
      scallopAmp: 0.026,
      bevelRatio: 0.20,
      shade: TN_TEMPEST_SHADE_RING,
    }),
    ctx.shadedMat,
  );
  tnAddMesh(
    ctx,
    collarTop,
    'tn_tempest_collar_top_charge',
    buildChainRingGeo(collarR - 0.070, collarR - 0.042, 0.020, 24, {
      yBase: 0.018,
      bevelRatio: 0.22,
    }),
    ctx.primaryMat,
  );
  for (let ti = 0; ti < 4; ti++) {
    const a = TN_TEMPEST_SEAL_ANGLES[ti];
    const tooth = tnAddMesh(
      ctx,
      collarTop,
      `tn_tempest_collar_tooth_${ti}`,
      buildChainFinGeo(0.14, 0.032, 0.014, 4, {
        taperStart: 0.25,
        shade: TN_TEMPEST_SHADE_COPPER,
      }),
      ctx.shadedMat,
    );
    tooth.position.set(Math.cos(a) * (collarR + 0.05), 0.0, Math.sin(a) * (collarR + 0.05));
    tooth.rotation.set(0, -a, 0.16);
  }

  const collarBot = tnMakeGroup('tn_tempest_collar_bot', ctx.collarLayer);
  collarBot.position.set(0, -0.09, 0);
  ctx.parts.tnTempestCollarBot = collarBot;

  tnAddMesh(
    ctx,
    collarBot,
    'tn_tempest_collar_bot_band',
    buildChainRingGeo(collarR - 0.048, collarR + 0.068, 0.058, 16, {
      yBase: -0.029,
      scallopFreq: 8,
      scallopAmp: 0.022,
      bevelRatio: 0.20,
      shade: TN_TEMPEST_SHADE_COPPER,
    }),
    ctx.shadedMat,
  );
  tnAddMesh(
    ctx,
    collarBot,
    'tn_tempest_collar_bot_charge',
    buildChainRingGeo(collarR + 0.048, collarR + 0.074, 0.018, 24, {
      yBase: -0.022,
      bevelRatio: 0.22,
    }),
    ctx.secondaryMat,
  );
  tnAddMesh(
    ctx,
    collarBot,
    'tn_tempest_collar_aura_sleeve',
    buildChainLoftGeo(
      [
        { y: -0.04, rx: collarR + 0.02, rz: collarR + 0.02 },
        { y: 0.09, rx: collarR + 0.05, rz: collarR + 0.05 },
        { y: 0.22, rx: collarR + 0.02, rz: collarR + 0.02 },
      ],
      20,
      0xffffff,
      0xffffff,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
    ctx.auraMat,
  );

  // 3 Bronze terminal lugs (exact collar attachment contract)
  const collarLugs: THREE.Object3D[] = [];
  ctx.partLists.collarLugs = collarLugs;

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const lug = tnMakeGroup(`tn_tempest_collar_lug_${i}`, ctx.collarLayer);
    lug.position.set(Math.cos(a) * collarR, 0, Math.sin(a) * collarR);
    lug.rotation.set(0, -a, 0);
    collarLugs.push(lug);

    const housing = tnAddMesh(
      ctx,
      lug,
      `tn_tempest_lug_housing_${i}`,
      buildChainLoftGeo(
        [
          { y: -0.11, rx: 0.068, rz: 0.076 },
          { y: -0.05, rx: 0.088, rz: 0.092 },
          { y: 0.05, rx: 0.088, rz: 0.092 },
          { y: 0.11, rx: 0.068, rz: 0.076 },
        ],
        6,
        TN_TEMPEST_SHADE_COPPER.baseHex,
        TN_TEMPEST_SHADE_COPPER.rimHex,
        { aoStrength: 0.26, metallicSpec: 0.56 },
      ),
      ctx.shadedMat,
    );
    housing.position.set(-0.02, 0, 0);

    const terminalRing = tnAddMesh(
      ctx,
      lug,
      `tn_tempest_lug_eye_${i}`,
      buildChainRingGeo(0.032, 0.062, 0.032, 10, {
        yBase: -0.016,
        bevelRatio: 0.24,
      }),
      ctx.primaryMat,
    );
    terminalRing.rotation.z = Math.PI * 0.5;
  }

  // 6 Shatter fragments bursting outward at u >= 0.75
  const shatterList: THREE.Object3D[] = [];
  ctx.partLists.tnTempestShatter = shatterList;

  const shardRings: readonly ChainLoftRing[] = [
    { y: -0.09, rx: 0.014, rz: 0.010 },
    { y: -0.02, rx: 0.075, rz: 0.034, xOffset: 0.015 },
    { y: 0.04, rx: 0.064, rz: 0.030, xOffset: -0.010 },
    { y: 0.11, rx: 0.012, rz: 0.010 },
  ];

  for (let i = 0; i < 6; i++) {
    const frag = tnMakeGroup(`tn_tempest_shatter_${i}`, ctx.collarLayer);
    frag.visible = false;
    shatterList.push(frag);

    const shade = (i & 1) === 0 ? TN_TEMPEST_SHADE_COPPER : TN_TEMPEST_SHADE_RING;
    tnAddMesh(
      ctx,
      frag,
      `tn_tempest_shatter_body_${i}`,
      buildChainLoftGeo(shardRings, 5, shade.baseHex, shade.rimHex, {
        flatFacet: true,
        aoStrength: 0.26,
        metallicSpec: 0.50,
      }),
      ctx.shadedMat,
    );
    tnAddMesh(
      ctx,
      frag,
      `tn_tempest_shatter_edge_${i}`,
      buildChainFinGeo(0.14, 0.022, 0.010, 4, { symmetric: true }),
      (i & 1) === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
  }

  // --------------------------------------------------------------------------
  // 5. Ambient Layer — 8 Gale Slivers & Thunderclap Shatter Shock-Ring
  // --------------------------------------------------------------------------
  const gales: THREE.Object3D[] = [];
  ctx.partLists.tnTempestGales = gales;

  for (let i = 0; i < 8; i++) {
    const gale = tnMakeGroup(`tn_tempest_gale_${i}`, ctx.ambientLayer);
    gales.push(gale);

    const isCyan = (i & 1) === 0;
    tnAddMesh(
      ctx,
      gale,
      `tn_tempest_gale_blade_${i}`,
      buildChainFinGeo(0.40 + (i % 3) * 0.08, 0.036, 0.012, 6, {
        symmetric: true,
        archY: 0.042,
        sweepZ: 0.058,
      }),
      isCyan ? ctx.primaryMat : ctx.secondaryMat,
    );
    tnAddMesh(
      ctx,
      gale,
      `tn_tempest_gale_core_${i}`,
      buildChainFinGeo(0.28 + (i % 3) * 0.05, 0.016, 0.015, 4, {
        symmetric: true,
        archY: 0.034,
        sweepZ: 0.044,
      }),
      ctx.darkCoreMat,
    );
  }

  // Sleek thunderclap shatter shock-ring (scale.y === 1.0 ALWAYS, dark-core framed!)
  const shock = tnMakeGroup('tn_tempest_shock_ring', ctx.ambientLayer);
  shock.visible = false;
  ctx.parts.tnTempestShock = shock;

  tnAddMesh(
    ctx,
    shock,
    'tn_tempest_shock_dark_frame',
    buildChainRingGeo(0.86, 1.06, 0.020, 28, { yBase: 0.030, bevelRatio: 0.16 }),
    ctx.darkCoreMat,
  );
  tnAddMesh(
    ctx,
    shock,
    'tn_tempest_shock_cyan_rim',
    buildChainRingGeo(0.98, 1.09, 0.016, 28, { yBase: 0.038, bevelRatio: 0.22 }),
    ctx.primaryMat,
  );
  tnAddMesh(
    ctx,
    shock,
    'tn_tempest_shock_gold_inner',
    buildChainRingGeo(0.82, 0.90, 0.014, 24, { yBase: 0.042, bevelRatio: 0.22 }),
    ctx.secondaryMat,
  );
  tnAddMesh(
    ctx,
    shock,
    'tn_tempest_shock_aura_lip',
    buildChainRingGeo(0.90, 1.14, 0.012, 24, { yBase: 0.046, bevelRatio: 0.20 }),
    ctx.auraMat,
  );
}

function animateTempestArcTethers(
  slot: AstralChainSlot,
  ph: AstralChainPhaseState,
  t: number,
): void {
  const spec = slot.spec;
  const phase = slot.phaseOffset;
  const anchorR = spec.anchorRadius;
  const eyeLocalY = spec.anchorEyeY;
  const collarR = spec.collarRadius;
  const collarS = ph.collarScale;

  // Clamped HDR chromatic pulse (<= 1.68) & smooth visibility envelope
  const crackle = 0.90 + 0.10 * Math.sin(t * 24.0 + phase * 1.7);
  const hdrMul = (0.76 + 0.26 * ph.surge) * crackle;
  setChainHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMul,
    slot.primaryRgb[1] * hdrMul,
    slot.primaryRgb[2] * hdrMul,
    1.68,
  );
  const goldMul = 0.78 + 0.24 * ph.surge;
  setChainHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * goldMul,
    slot.secondaryRgb[1] * goldMul,
    slot.secondaryRgb[2] * goldMul,
    1.68,
  );

  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.12 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.82 + 0.14 * ph.surge), 0, 0.94);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.95, 0, 0.96);

  // 1. Floor seal (scale.y === 1.0 ALWAYS!)
  slot.sealLayer.scale.set(ph.sealScale, 1.0, ph.sealScale);
  const sealSpin = slot.parts.tnTempestSealSpin;
  if (sealSpin) {
    sealSpin.rotation.y = t * 0.65 + phase;
  }

  // 2. Collar height & counter-spinning storm-compass rings
  const collarY = spec.collarHeight + 0.03 * Math.sin(t * 3.6 + phase) + ph.tensionTremor;
  slot.collarLayer.position.set(0, collarY, 0);
  slot.collarLayer.scale.set(1, 1, 1);

  const collarTop = slot.parts.tnTempestCollarTop;
  if (collarTop) {
    collarTop.rotation.y = t * 1.35 + phase;
    collarTop.scale.set(collarS, 1.0 + 0.08 * ph.surge, collarS);
    collarTop.position.y = 0.09 + 0.08 * ph.shatterFrac;
  }
  const collarBot = slot.parts.tnTempestCollarBot;
  if (collarBot) {
    collarBot.rotation.y = -t * 1.12 - phase * 0.7;
    collarBot.scale.set(collarS, 1.0 + 0.06 * ph.surge, collarS);
    collarBot.position.y = -0.09 - 0.07 * ph.shatterFrac;
  }

  // 3. Exact 0.000m endpoint-locked anchors, lugs & crackling arc chain spans
  const anchors = slot.partLists.tnTempestAnchors;
  const collarLugs = slot.partLists.collarLugs;
  const chainSpans = slot.partLists.chainSpans;
  const crossS = clamp(0.46 + 0.54 * ph.chainReach, 0.46, 1.04) * (1.0 + 0.05 * Math.sin(t * 22.0 + phase));

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    if (anchors && anchors[i]) {
      anchors[i].position.set(ca * anchorR, 0.02, sa * anchorR);
      anchors[i].scale.set(1, ph.anchorRise, 1);
    }

    const ax = ca * anchorR;
    const ay = 0.02 + eyeLocalY * ph.anchorRise;
    const az = sa * anchorR;

    const cx = ca * collarR * collarS;
    const cz = sa * collarR * collarS;
    if (collarLugs && collarLugs[i]) {
      collarLugs[i].position.set(cx, 0, cz);
      const lugS = clamp(0.65 + 0.35 * ph.anchorRise, 0.65, 1.06);
      collarLugs[i].scale.set(lugS, lugS, lugS);
    }

    if (chainSpans && chainSpans[i]) {
      const twist = t * (2.6 + i * 0.45) + i * 2.094 + Math.sin(t * 18.0 + i * 3.1) * 0.22;
      alignChainSpanZYX(chainSpans[i], ax, ay, az, cx, collarY, cz, ph.chainReach, crossS, twist);
    }
  }

  // 4. Shatter fragments (u >= 0.75, strictly minY >= 0.08m)
  const shatters = slot.partLists.tnTempestShatter;
  if (shatters) {
    const showShatter = ph.u >= 0.75 && ph.visibility > 0.02;
    const sf = ph.shatterFrac;
    for (let i = 0; i < shatters.length; i++) {
      const frag = shatters[i];
      frag.visible = showShatter;
      if (!showShatter) continue;
      const a = (i / shatters.length) * TAU + 0.28 + sf * 0.35;
      const dist = collarR * collarS + 0.14 + sf * (1.18 + (i % 3) * 0.24);
      const localY = clamp(0.08 * Math.sin(i * 2.1) + sf * (0.36 - 0.56 * sf), -collarY + 0.26, 0.95);
      frag.position.set(Math.cos(a) * dist, localY, Math.sin(a) * dist);
      frag.rotation.set(sf * (3.2 + i * 0.7), a + sf * 2.4, sf * (2.6 - i * 0.5));
      const fScale = clamp(1.0 - sf * 0.52, 0.28, 1.0);
      frag.scale.set(fScale, fScale, fScale);
    }
  }

  // 5. 8 Swirling cyan-gold gale slivers (strictly y >= 0.24m)
  const gales = slot.partLists.tnTempestGales;
  if (gales) {
    const galeVis = ph.visibility > 0.02;
    for (let i = 0; i < gales.length; i++) {
      const g = gales[i];
      g.visible = galeVis;
      if (!galeVis) continue;
      const dir = (i & 1) === 0 ? 1 : -1;
      const orbitA = t * (1.85 + (i % 3) * 0.38) * dir + (i / gales.length) * TAU + phase;
      const baseR = 0.96 + (i % 4) * 0.28 + ph.shatterFrac * 0.85;
      const yPos = clamp(
        0.34 + (i % 4) * 0.27 + 0.08 * Math.sin(t * 3.8 + i * 1.4),
        0.26,
        2.10,
      );
      g.position.set(Math.cos(orbitA) * baseR, yPos, Math.sin(orbitA) * baseR);
      g.rotation.set(0.18 * Math.sin(t * 4.2 + i), -orbitA + (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5), 0.14 * dir);
      const gs = clamp((0.68 + 0.32 * ph.surge) * (0.55 + 0.45 * ph.visibility), 0.22, 1.15);
      g.scale.set(gs, gs, gs);
    }
  }

  // 6. Thunderclap shatter shock-ring (scale.y === 1.0 ALWAYS)
  const shock = slot.parts.tnTempestShock;
  if (shock) {
    const eruptSnap = ph.stage === 'erupt' && ph.erupt > 0.35;
    const shatterActive = ph.stage === 'shatter' || ph.stage === 'fade';
    const showShock = (eruptSnap || shatterActive) && ph.visibility > 0.02;
    shock.visible = showShock;
    if (showShock) {
      let shockR = 1.0;
      if (eruptSnap) {
        const ef = clamp((ph.erupt - 0.35) / 0.65, 0, 1);
        shockR = lerp(0.55, 1.55, easeOutCubic(ef));
      } else {
        shockR = lerp(0.95, 2.75, ph.shatterFrac);
      }
      shock.position.set(0, 0, 0);
      shock.scale.set(shockR, 1.0, shockR);
      shock.rotation.y = t * 1.2 + phase;
    }
  }
}

// ============================================================================
// Archetype 4: nightlord_destined_chains
// ============================================================================

function buildNightlordDestinedChainsSlot(ctx: AstralChainBuildCtx): void {
  const anchorR = ctx.spec.anchorRadius;
  const eyeLocalY = ctx.spec.anchorEyeY;
  const collarR = ctx.spec.collarRadius;

  // --------------------------------------------------------------------------
  // 1. Seal Layer (y >= 0.016, scale.y === 1.0 ALWAYS)
  // --------------------------------------------------------------------------
  tnAddMesh(
    ctx,
    ctx.sealLayer,
    'tn_nightlord_seal_core_disc',
    buildChainDiscGeo(1.78, 24, 0.016, 0.004, 4),
    ctx.darkCoreMat,
  );
  tnAddMesh(
    ctx,
    ctx.sealLayer,
    'tn_nightlord_seal_aura_disc',
    buildChainDiscGeo(1.90, 24, 0.021, 0.004, 4),
    ctx.auraMat,
  );

  // Split 6-segment beveled dark-basalt rune ring + luminous gold & amethyst fracture seams
  const segArc = (TAU / 6) * 0.84;
  for (let i = 0; i < 6; i++) {
    const startA = (i / 6) * TAU + (TAU / 6) * 0.08;
    tnAddMesh(
      ctx,
      ctx.sealLayer,
      `tn_nightlord_seal_seg_${i}`,
      buildChainRingGeo(1.78, 2.24, 0.026, 8, {
        yBase: 0.017,
        startAngle: startA,
        arcAngle: segArc,
        bevelRatio: 0.18,
        shade: TN_NIGHTLORD_SHADE_BASALT,
      }),
      ctx.shadedMat,
    );

    // Fracture seam wedge nestled between basalt segments
    const seamA = (i / 6) * TAU;
    const seam = tnAddMesh(
      ctx,
      ctx.sealLayer,
      `tn_nightlord_seal_seam_${i}`,
      buildChainFinGeo(0.54, 0.036, 0.010, 4, { taperStart: 0.30 }),
      (i & 1) === 0 ? ctx.secondaryMat : ctx.primaryMat,
    );
    seam.position.set(Math.cos(seamA) * 1.72, 0.034, Math.sin(seamA) * 1.72);
    seam.rotation.order = 'YXZ';
    seam.rotation.set(Math.PI * 0.5, -seamA, 0);
  }

  // Counter-rotating eclipsed gold horizon ring
  const sealSpin = tnMakeGroup('tn_nightlord_seal_spin', ctx.sealLayer);
  ctx.parts.tnNightlordSealSpin = sealSpin;

  tnAddMesh(
    ctx,
    sealSpin,
    'tn_nightlord_seal_eclipse_gold',
    buildChainRingGeo(1.16, 1.24, 0.014, 32, {
      yBase: 0.024,
      bevelRatio: 0.22,
    }),
    ctx.secondaryMat,
  );
  tnAddMesh(
    ctx,
    sealSpin,
    'tn_nightlord_seal_eclipse_violet',
    buildChainRingGeo(1.30, 1.38, 0.014, 24, {
      yBase: 0.022,
      scallopFreq: 6,
      scallopAmp: 0.036,
      bevelRatio: 0.22,
    }),
    ctx.primaryMat,
  );
  for (let ci = 0; ci < 3; ci++) {
    const startA = CHAIN_ANGLES_120[ci] - 0.42;
    tnAddMesh(
      ctx,
      sealSpin,
      `tn_nightlord_seal_crescent_${ci}`,
      buildChainRingGeo(1.46, 1.66, 0.020, 8, {
        yBase: 0.019,
        startAngle: startA,
        arcAngle: 0.84,
        bevelRatio: 0.18,
        shade: TN_NIGHTLORD_SHADE_BASALT,
      }),
      ctx.shadedMat,
    );
  }

  // --------------------------------------------------------------------------
  // 2. Anchor Layer — 3 Canted Obsidian Monolith Anchor-Fangs at 120 deg
  // --------------------------------------------------------------------------
  const anchors: THREE.Object3D[] = [];
  const anchorEyes: THREE.Object3D[] = [];
  ctx.partLists.tnNightlordAnchors = anchors;
  ctx.partLists.anchorEyes = anchorEyes;

  const monolithRings: readonly ChainLoftRing[] = [
    { y: 0.00, rx: 0.30, rz: 0.28, xOffset: 0.00, twist: 0.12 },
    { y: 0.18, rx: 0.27, rz: 0.25, xOffset: 0.04, twist: 0.14 },
    { y: 0.40, rx: 0.23, rz: 0.21, xOffset: 0.09, twist: 0.16 },
    { y: 0.62, rx: 0.21, rz: 0.19, xOffset: 0.14, twist: 0.18 },
    { y: 0.88, rx: 0.16, rz: 0.14, xOffset: 0.24, twist: 0.20 },
    { y: 1.14, rx: 0.09, rz: 0.08, xOffset: 0.34, twist: 0.22 },
    { y: 1.34, rx: 0.018, rz: 0.016, xOffset: 0.42, twist: 0.24 },
  ];

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const anchor = tnMakeGroup(`tn_nightlord_fang_${i}`, ctx.anchorLayer);
    anchor.position.set(Math.cos(a) * anchorR, 0.02, Math.sin(a) * anchorR);
    anchor.rotation.set(0, -a, 0);
    anchors.push(anchor);

    // Angular 5-sided pre-canted volcanic-obsidian monolith fang (flat bottom at y = 0.0)
    tnAddMesh(
      ctx,
      anchor,
      `tn_nightlord_monolith_${i}`,
      buildChainLoftGeo(
        monolithRings,
        5,
        TN_NIGHTLORD_SHADE_FANG.baseHex,
        TN_NIGHTLORD_SHADE_FANG.rimHex,
        {
          flatFacet: true,
          aoStrength: TN_NIGHTLORD_SHADE_FANG.aoStrength,
          metallicSpec: TN_NIGHTLORD_SHADE_FANG.metallicSpec,
        },
      ),
      ctx.shadedMat,
    );

    // Flanking basalt root spurs
    for (let s = 0; s < 2; s++) {
      const sideSign = s === 0 ? 1 : -1;
      const spurRings: readonly ChainLoftRing[] = [
        { y: 0.00, rx: 0.13, rz: 0.11, xOffset: 0.06, zOffset: sideSign * 0.22 },
        { y: 0.18, rx: 0.10, rz: 0.09, xOffset: 0.11, zOffset: sideSign * 0.27 },
        { y: 0.36, rx: 0.055, rz: 0.048, xOffset: 0.17, zOffset: sideSign * 0.31 },
        { y: 0.48, rx: 0.012, rz: 0.010, xOffset: 0.21, zOffset: sideSign * 0.33 },
      ];
      tnAddMesh(
        ctx,
        anchor,
        `tn_nightlord_spur_${i}_${s}`,
        buildChainLoftGeo(
          spurRings,
          4,
          TN_NIGHTLORD_SHADE_BASALT.baseHex,
          TN_NIGHTLORD_SHADE_BASALT.rimHex,
          {
            flatFacet: true,
            aoStrength: 0.34,
            metallicSpec: 0.42,
          },
        ),
        ctx.shadedMat,
      );
    }

    // Inlaid antique-gold vertical destiny rune slit along inner face
    const goldRunePts: [number, number, number][] = [
      [-0.22, 0.16, 0.0],
      [-0.14, 0.44, 0.0],
      [-0.04, 0.72, 0.0],
      [0.10, 0.98, 0.0],
      [0.28, 1.20, 0.0],
    ];
    tnAddMesh(
      ctx,
      anchor,
      `tn_nightlord_rune_gold_${i}`,
      buildChainTubeGeo(goldRunePts, [0.010, 0.015, 0.016, 0.013, 0.007], 4),
      ctx.secondaryMat,
    );

    // Flanking royal-amethyst rune slits on monolith side facets
    for (let s = 0; s < 2; s++) {
      const sideSign = s === 0 ? 1 : -1;
      const violetPts: [number, number, number][] = [
        [0.02, 0.20, sideSign * 0.23],
        [0.09, 0.48, sideSign * 0.20],
        [0.18, 0.78, sideSign * 0.15],
        [0.29, 1.04, sideSign * 0.08],
      ];
      tnAddMesh(
        ctx,
        anchor,
        `tn_nightlord_rune_violet_${i}_${s}`,
        buildChainTubeGeo(violetPts, [0.009, 0.013, 0.012, 0.007], 4),
        ctx.primaryMat,
      );
    }

    // Anchor eye marker at exact (0, eyeLocalY, 0) with heavy gilded obsidian shackle ring
    const anchorEye = tnMakeGroup(`tn_nightlord_anchor_eye_${i}`, anchor);
    anchorEye.position.set(0, eyeLocalY, 0);
    anchorEyes.push(anchorEye);

    const shackleBody = tnAddMesh(
      ctx,
      anchorEye,
      `tn_nightlord_shackle_body_${i}`,
      buildChainRingGeo(0.064, 0.128, 0.056, 8, {
        yBase: -0.028,
        bevelRatio: 0.22,
        shade: TN_NIGHTLORD_SHADE_CHAIN,
      }),
      ctx.shadedMat,
    );
    shackleBody.rotation.z = Math.PI * 0.5;

    const shackleGold = tnAddMesh(
      ctx,
      anchorEye,
      `tn_nightlord_shackle_gold_${i}`,
      buildChainRingGeo(0.048, 0.072, 0.038, 12, {
        yBase: -0.019,
        bevelRatio: 0.22,
      }),
      ctx.secondaryMat,
    );
    shackleGold.rotation.z = Math.PI * 0.5;

    const shackleGem = tnAddMesh(
      ctx,
      anchorEye,
      `tn_nightlord_shackle_gem_${i}`,
      buildChainLoftGeo(
        [
          { y: -0.036, rx: 0.012, rz: 0.012 },
          { y: 0.000, rx: 0.042, rz: 0.042 },
          { y: 0.036, rx: 0.012, rz: 0.012 },
        ],
        6,
        0xffffff,
        0xffffff,
        { bakeColor: false },
      ),
      ctx.primaryMat,
    );
    shackleGem.rotation.z = Math.PI * 0.5;
  }

  // --------------------------------------------------------------------------
  // 3. Chain Layer — 3 Heavy Forged Obsidian-Gold Chain Spans (strictly x in [0, 1])
  // --------------------------------------------------------------------------
  const chainSpans: THREE.Object3D[] = [];
  ctx.partLists.chainSpans = chainSpans;

  for (let i = 0; i < 3; i++) {
    const span = tnMakeGroup(`tn_nightlord_chain_span_${i}`, ctx.chainLayer);
    span.rotation.order = 'ZYX';
    chainSpans.push(span);

    // Heavy faceted obsidian chain links
    tnAddMesh(
      ctx,
      span,
      `tn_nightlord_links_${i}`,
      buildChainLinksGeo(11, 0.072, 0.024, {
        loopSegs: 8,
        tubeSides: 4,
        shade: TN_NIGHTLORD_SHADE_CHAIN,
      }),
      ctx.shadedMat,
    );

    // Blazing antique-gold destiny rune filament interlaced along links
    const helix = tnBuildHelixFilamentPath(i * 2.094, 17, 0.048, 2.5);
    tnAddMesh(
      ctx,
      span,
      `tn_nightlord_gold_filament_${i}`,
      buildChainTubeGeo(helix.points, helix.radii, 4),
      ctx.secondaryMat,
    );

    // Subtle royal-amethyst abyssal veil
    const veilPts: [number, number, number][] = [];
    const veilRadii: number[] = [];
    for (let vi = 0; vi <= 10; vi++) {
      const f = vi / 10;
      veilPts.push([f, 0, 0]);
      veilRadii.push(0.020 + 0.046 * Math.sin(f * Math.PI));
    }
    tnAddMesh(
      ctx,
      span,
      `tn_nightlord_abyss_veil_${i}`,
      buildChainTubeGeo(veilPts, veilRadii, 6, { capEnds: false }),
      ctx.auraMat,
    );
  }

  // --------------------------------------------------------------------------
  // 4. Collar Layer — Fractured Dark-Sun Bind Ring
  // --------------------------------------------------------------------------
  const collarTop = tnMakeGroup('tn_nightlord_collar_top', ctx.collarLayer);
  collarTop.position.set(0, 0.095, 0);
  ctx.parts.tnNightlordCollarTop = collarTop;

  const arcSpan = (TAU / 3) * 0.80;
  for (let si = 0; si < 3; si++) {
    const startA = (si / 3) * TAU + (TAU / 3) * 0.10;
    tnAddMesh(
      ctx,
      collarTop,
      `tn_nightlord_collar_top_arc_${si}`,
      buildChainRingGeo(collarR - 0.062, collarR + 0.082, 0.068, 8, {
        yBase: -0.034,
        startAngle: startA,
        arcAngle: arcSpan,
        bevelRatio: 0.20,
        shade: TN_NIGHTLORD_SHADE_FANG,
      }),
      ctx.shadedMat,
    );
  }
  tnAddMesh(
    ctx,
    collarTop,
    'tn_nightlord_collar_top_gold',
    buildChainRingGeo(collarR - 0.076, collarR - 0.048, 0.020, 24, {
      yBase: 0.022,
      bevelRatio: 0.22,
    }),
    ctx.secondaryMat,
  );

  // 6 Inward-canted rune teeth around top Dark-Sun bind ring
  for (let ti = 0; ti < 6; ti++) {
    const a = (ti / 6) * TAU + 0.26;
    const isViolet = (ti & 1) === 1;
    const tooth = tnAddMesh(
      ctx,
      collarTop,
      `tn_nightlord_collar_tooth_${ti}`,
      buildChainFinGeo(0.15, 0.032, 0.015, 4, {
        taperStart: 0.24,
        shade: isViolet ? undefined : TN_NIGHTLORD_SHADE_CHAIN,
      }),
      isViolet ? ctx.primaryMat : ctx.shadedMat,
    );
    tooth.position.set(Math.cos(a) * (collarR + 0.03), 0.01, Math.sin(a) * (collarR + 0.03));
    // Point inward toward center & slightly downward
    tooth.rotation.set(0, -a + Math.PI, -0.34);
  }

  const collarBot = tnMakeGroup('tn_nightlord_collar_bot', ctx.collarLayer);
  collarBot.position.set(0, -0.095, 0);
  ctx.parts.tnNightlordCollarBot = collarBot;

  for (let si = 0; si < 3; si++) {
    const startA = (si / 3) * TAU + (TAU / 3) * 0.10 + Math.PI / 3;
    tnAddMesh(
      ctx,
      collarBot,
      `tn_nightlord_collar_bot_arc_${si}`,
      buildChainRingGeo(collarR - 0.056, collarR + 0.074, 0.062, 8, {
        yBase: -0.031,
        startAngle: startA,
        arcAngle: arcSpan,
        bevelRatio: 0.20,
        shade: TN_NIGHTLORD_SHADE_BASALT,
      }),
      ctx.shadedMat,
    );
  }
  tnAddMesh(
    ctx,
    collarBot,
    'tn_nightlord_collar_bot_violet',
    buildChainRingGeo(collarR + 0.052, collarR + 0.078, 0.020, 24, {
      yBase: -0.024,
      bevelRatio: 0.22,
    }),
    ctx.primaryMat,
  );
  tnAddMesh(
    ctx,
    collarBot,
    'tn_nightlord_collar_aura_sleeve',
    buildChainLoftGeo(
      [
        { y: -0.04, rx: collarR + 0.02, rz: collarR + 0.02 },
        { y: 0.095, rx: collarR + 0.055, rz: collarR + 0.055 },
        { y: 0.23, rx: collarR + 0.02, rz: collarR + 0.02 },
      ],
      20,
      0xffffff,
      0xffffff,
      { capTop: false, capBottom: false, bakeColor: false },
    ),
    ctx.auraMat,
  );

  // 3 Gilded obsidian lock lugs (exact collar attachment contract)
  const collarLugs: THREE.Object3D[] = [];
  ctx.partLists.collarLugs = collarLugs;

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const lug = tnMakeGroup(`tn_nightlord_collar_lug_${i}`, ctx.collarLayer);
    lug.position.set(Math.cos(a) * collarR, 0, Math.sin(a) * collarR);
    lug.rotation.set(0, -a, 0);
    collarLugs.push(lug);

    const clasp = tnAddMesh(
      ctx,
      lug,
      `tn_nightlord_lug_clasp_${i}`,
      buildChainLoftGeo(
        [
          { y: -0.12, rx: 0.068, rz: 0.074 },
          { y: -0.05, rx: 0.092, rz: 0.096 },
          { y: 0.05, rx: 0.092, rz: 0.096 },
          { y: 0.12, rx: 0.068, rz: 0.074 },
        ],
        5,
        TN_NIGHTLORD_SHADE_CHAIN.baseHex,
        TN_NIGHTLORD_SHADE_CHAIN.rimHex,
        { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.50 },
      ),
      ctx.shadedMat,
    );
    clasp.position.set(-0.02, 0, 0);

    const goldRing = tnAddMesh(
      ctx,
      lug,
      `tn_nightlord_lug_gold_${i}`,
      buildChainRingGeo(0.036, 0.066, 0.034, 10, {
        yBase: -0.017,
        bevelRatio: 0.22,
      }),
      ctx.secondaryMat,
    );
    goldRing.rotation.z = Math.PI * 0.5;

    const runeCore = tnAddMesh(
      ctx,
      lug,
      `tn_nightlord_lug_rune_${i}`,
      buildChainLoftGeo(
        [
          { y: -0.024, rx: 0.010, rz: 0.010 },
          { y: 0.000, rx: 0.030, rz: 0.030 },
          { y: 0.024, rx: 0.010, rz: 0.010 },
        ],
        4,
        0xffffff,
        0xffffff,
        { bakeColor: false },
      ),
      ctx.primaryMat,
    );
    runeCore.rotation.z = Math.PI * 0.5;
  }

  // 6 Shatter fragments exploding outward at u >= 0.75
  const shatterList: THREE.Object3D[] = [];
  ctx.partLists.tnNightlordShatter = shatterList;

  const obsShardRings: readonly ChainLoftRing[] = [
    { y: -0.10, rx: 0.012, rz: 0.010 },
    { y: -0.02, rx: 0.082, rz: 0.038, xOffset: 0.018 },
    { y: 0.05, rx: 0.062, rz: 0.030, xOffset: -0.012 },
    { y: 0.12, rx: 0.010, rz: 0.008 },
  ];

  for (let i = 0; i < 6; i++) {
    const frag = tnMakeGroup(`tn_nightlord_shatter_${i}`, ctx.collarLayer);
    frag.visible = false;
    shatterList.push(frag);

    tnAddMesh(
      ctx,
      frag,
      `tn_nightlord_shatter_obsidian_${i}`,
      buildChainLoftGeo(
        obsShardRings,
        5,
        TN_NIGHTLORD_SHADE_FANG.baseHex,
        TN_NIGHTLORD_SHADE_FANG.rimHex,
        { flatFacet: true, aoStrength: 0.30, metallicSpec: 0.48 },
      ),
      ctx.shadedMat,
    );
    tnAddMesh(
      ctx,
      frag,
      `tn_nightlord_shatter_seam_${i}`,
      buildChainFinGeo(0.15, 0.020, 0.010, 4, { symmetric: true }),
      (i & 1) === 0 ? ctx.secondaryMat : ctx.primaryMat,
    );
  }

  // --------------------------------------------------------------------------
  // 5. Ambient Layer — 10 Orbiting Obsidian-Gold Ash Shards & Rupture Corona
  // --------------------------------------------------------------------------
  const ashList: THREE.Object3D[] = [];
  ctx.partLists.tnNightlordAsh = ashList;

  for (let i = 0; i < 10; i++) {
    const ash = tnMakeGroup(`tn_nightlord_ash_${i}`, ctx.ambientLayer);
    ashList.push(ash);

    const mod = i % 3;
    const mat = mod === 0 ? ctx.shadedMat : mod === 1 ? ctx.secondaryMat : ctx.primaryMat;
    tnAddMesh(
      ctx,
      ash,
      `tn_nightlord_ash_shard_${i}`,
      buildChainFinGeo(0.20 + (i % 4) * 0.05, 0.032, 0.014, 4, {
        symmetric: true,
        archY: 0.018,
        shade: mod === 0 ? TN_NIGHTLORD_SHADE_FANG : undefined,
      }),
      mat,
    );
  }

  // Crisp crimson-amethyst + antique-gold rupture corona (scale.y === 1.0 ALWAYS, dark-core framed!)
  const shock = tnMakeGroup('tn_nightlord_shock_corona', ctx.ambientLayer);
  shock.visible = false;
  ctx.parts.tnNightlordShock = shock;

  tnAddMesh(
    ctx,
    shock,
    'tn_nightlord_shock_dark_frame',
    buildChainRingGeo(0.84, 1.08, 0.022, 32, { yBase: 0.030, bevelRatio: 0.16 }),
    ctx.darkCoreMat,
  );
  tnAddMesh(
    ctx,
    shock,
    'tn_nightlord_shock_amethyst_blade',
    buildChainRingGeo(0.96, 1.11, 0.018, 28, {
      yBase: 0.036,
      scallopFreq: 12,
      scallopAmp: 0.038,
      bevelRatio: 0.22,
    }),
    ctx.primaryMat,
  );
  tnAddMesh(
    ctx,
    shock,
    'tn_nightlord_shock_gold_eclipse',
    buildChainRingGeo(0.80, 0.90, 0.016, 28, { yBase: 0.042, bevelRatio: 0.22 }),
    ctx.secondaryMat,
  );
  tnAddMesh(
    ctx,
    shock,
    'tn_nightlord_shock_aura_veil',
    buildChainRingGeo(0.88, 1.16, 0.012, 24, { yBase: 0.046, bevelRatio: 0.20 }),
    ctx.auraMat,
  );
}

function animateNightlordDestinedChains(
  slot: AstralChainSlot,
  ph: AstralChainPhaseState,
  t: number,
): void {
  const spec = slot.spec;
  const phase = slot.phaseOffset;
  const anchorR = spec.anchorRadius;
  const eyeLocalY = spec.anchorEyeY;
  const collarR = spec.collarRadius;
  const collarS = ph.collarScale;

  // Clamped HDR chromatic pulse (<= 1.68) with crimson-amethyst surge during rupture
  const ruptureShift = ph.stage === 'shatter' || ph.stage === 'fade' ? 0.28 * (1.0 - ph.fade * 0.5) : 0.0;
  const priMul = 0.78 + 0.26 * ph.surge;
  setChainHDR(
    slot.primaryMat.color,
    (slot.primaryRgb[0] + ruptureShift) * priMul,
    slot.primaryRgb[1] * priMul,
    slot.primaryRgb[2] * priMul,
    1.68,
  );
  const secMul = 0.76 + 0.28 * ph.surge;
  setChainHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secMul,
    slot.secondaryRgb[1] * secMul,
    slot.secondaryRgb[2] * secMul,
    1.68,
  );

  slot.shadedMat.opacity = clamp(ph.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.12 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.84 + 0.12 * ph.surge), 0, 0.95);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.96, 0, 0.96);

  // 1. Floor seal (scale.y === 1.0 ALWAYS!)
  slot.sealLayer.scale.set(ph.sealScale, 1.0, ph.sealScale);
  const sealSpin = slot.parts.tnNightlordSealSpin;
  if (sealSpin) {
    sealSpin.rotation.y = -t * 0.42 - phase;
  }

  // 2. Collar height & counter-rotating Dark-Sun bind rings
  const collarY = spec.collarHeight + 0.032 * Math.sin(t * 3.1 + phase) + ph.tensionTremor;
  slot.collarLayer.position.set(0, collarY, 0);
  slot.collarLayer.scale.set(1, 1, 1);

  const collarTop = slot.parts.tnNightlordCollarTop;
  if (collarTop) {
    collarTop.rotation.y = t * 0.88 + phase;
    collarTop.scale.set(collarS, 1.0 + 0.07 * ph.surge, collarS);
    collarTop.position.y = 0.095 + 0.09 * ph.shatterFrac;
  }
  const collarBot = slot.parts.tnNightlordCollarBot;
  if (collarBot) {
    collarBot.rotation.y = -t * 0.74 - phase * 0.8;
    collarBot.scale.set(collarS, 1.0 + 0.06 * ph.surge, collarS);
    collarBot.position.y = -0.095 - 0.08 * ph.shatterFrac;
  }

  // 3. Exact 0.000m endpoint-locked obsidian anchor-fangs, lugs & heavy obsidian-gold chain spans
  const anchors = slot.partLists.tnNightlordAnchors;
  const collarLugs = slot.partLists.collarLugs;
  const chainSpans = slot.partLists.chainSpans;
  const crossS = clamp(0.45 + 0.55 * ph.chainReach, 0.45, 1.04);

  for (let i = 0; i < 3; i++) {
    const a = CHAIN_ANGLES_120[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    if (anchors && anchors[i]) {
      anchors[i].position.set(ca * anchorR, 0.02, sa * anchorR);
      anchors[i].scale.set(1, ph.anchorRise, 1);
    }

    const ax = ca * anchorR;
    const ay = 0.02 + eyeLocalY * ph.anchorRise;
    const az = sa * anchorR;

    const cx = ca * collarR * collarS;
    const cz = sa * collarR * collarS;
    if (collarLugs && collarLugs[i]) {
      collarLugs[i].position.set(cx, 0, cz);
      const lugS = clamp(0.65 + 0.35 * ph.anchorRise, 0.65, 1.06);
      collarLugs[i].scale.set(lugS, lugS, lugS);
    }

    if (chainSpans && chainSpans[i]) {
      const twist = i * 0.52 + 0.14 * Math.sin(t * 2.4 + i * 2.1 + phase);
      alignChainSpanZYX(chainSpans[i], ax, ay, az, cx, collarY, cz, ph.chainReach, crossS, twist);
    }
  }

  // 4. Shatter fragments (u >= 0.75, strictly minY >= 0.08m)
  const shatters = slot.partLists.tnNightlordShatter;
  if (shatters) {
    const showShatter = ph.u >= 0.75 && ph.visibility > 0.02;
    const sf = ph.shatterFrac;
    for (let i = 0; i < shatters.length; i++) {
      const frag = shatters[i];
      frag.visible = showShatter;
      if (!showShatter) continue;
      const a = (i / shatters.length) * TAU + 0.18 - sf * 0.28;
      const dist = collarR * collarS + 0.16 + sf * (1.24 + (i % 3) * 0.22);
      const localY = clamp(0.08 * Math.cos(i * 1.8) + sf * (0.34 - 0.54 * sf), -collarY + 0.26, 0.95);
      frag.position.set(Math.cos(a) * dist, localY, Math.sin(a) * dist);
      frag.rotation.set(sf * (2.8 + i * 0.6), a - sf * 2.2, sf * (2.4 - i * 0.45));
      const fScale = clamp(1.0 - sf * 0.50, 0.30, 1.0);
      frag.scale.set(fScale, fScale, fScale);
    }
  }

  // 5. 10 Orbiting obsidian-gold ash shards (strictly y >= 0.22m)
  const ashList = slot.partLists.tnNightlordAsh;
  if (ashList) {
    const ashVis = ph.visibility > 0.02;
    for (let i = 0; i < ashList.length; i++) {
      const ash = ashList[i];
      ash.visible = ashVis;
      if (!ashVis) continue;
      const orbitA = t * (0.95 + (i % 4) * 0.24) + (i / ashList.length) * TAU + phase;
      const r = 0.88 + (i % 5) * 0.28 + ph.shatterFrac * 0.92;
      const yPos = clamp(
        0.30 + (i % 5) * 0.24 + 0.09 * Math.sin(t * 2.6 + i * 1.7),
        0.24,
        2.15,
      );
      ash.position.set(Math.cos(orbitA) * r, yPos, Math.sin(orbitA) * r);
      ash.rotation.set(t * 1.4 + i, -orbitA + Math.PI * 0.5, t * 0.9 - i * 0.5);
      const as = clamp((0.72 + 0.28 * ph.surge) * (0.52 + 0.48 * ph.visibility), 0.24, 1.12);
      ash.scale.set(as, as, as);
    }
  }

  // 6. Crimson-amethyst + antique-gold rupture corona (scale.y === 1.0 ALWAYS)
  const shock = slot.parts.tnNightlordShock;
  if (shock) {
    const shatterActive = ph.stage === 'shatter' || ph.stage === 'fade';
    const showShock = shatterActive && ph.visibility > 0.02;
    shock.visible = showShock;
    if (showShock) {
      const shockR = lerp(0.92, 2.85, ph.shatterFrac);
      shock.position.set(0, 0, 0);
      shock.scale.set(shockR, 1.0, shockR);
      shock.rotation.y = -t * 0.95 - phase;
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildChainSlotInternal(kind: AstralChainKind, slotIndex: number): AstralChainSlot {
  const spec = SPEC_BY_KIND.get(kind) ?? ASTRAL_CHAIN_SPECS[0];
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

  const auraMat = createChainAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `astral_chain_${kind}_${slotIndex}`;
  root.visible = false;

  const chainPivot = new THREE.Group();
  chainPivot.name = `astral_chain_pivot_${kind}_${slotIndex}`;
  chainPivot.rotation.order = 'YXZ';
  root.add(chainPivot);

  const sealLayer = new THREE.Group();
  sealLayer.name = `astral_chain_seal_${kind}_${slotIndex}`;
  chainPivot.add(sealLayer);

  const anchorLayer = new THREE.Group();
  anchorLayer.name = `astral_chain_anchors_${kind}_${slotIndex}`;
  chainPivot.add(anchorLayer);

  const chainLayer = new THREE.Group();
  chainLayer.name = `astral_chain_links_${kind}_${slotIndex}`;
  chainPivot.add(chainLayer);

  const collarLayer = new THREE.Group();
  collarLayer.name = `astral_chain_collar_${kind}_${slotIndex}`;
  chainPivot.add(collarLayer);

  const ambientLayer = new THREE.Group();
  ambientLayer.name = `astral_chain_ambient_${kind}_${slotIndex}`;
  chainPivot.add(ambientLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: AstralChainBuildCtx = {
    kind,
    spec,
    sealLayer,
    anchorLayer,
    chainLayer,
    collarLayer,
    ambientLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_oath_shackles') {
    buildSolarOathShacklesSlot(ctx);
  } else if (kind === 'glacial_rime_fetters') {
    buildGlacialRimeFettersSlot(ctx);
  } else if (kind === 'tempest_arc_tethers') {
    buildTempestArcTethersSlot(ctx);
  } else {
    buildNightlordDestinedChainsSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    chainPivot,
    sealLayer,
    anchorLayer,
    chainLayer,
    collarLayer,
    ambientLayer,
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
    baseRadius: spec.defaultRadius,
    active: false,
    id: 0,
    age: 0,
    duration: spec.defaultDuration,
    radius: spec.defaultRadius,
    scaleFactor: spec.defaultScale,
    yaw: 0,
    stage: 'erupt',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.57,
  };
}

function animateChainSlot(slot: AstralChainSlot, ph: AstralChainPhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.88, 0, 0.92);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  // Keep vertical scale >= 0.72 so grounded floor seals (y >= 0.016) NEVER dip below minY = 0.01m
  const xzScale = clamp((slot.radius / Math.max(0.4, slot.baseRadius)) * slot.scaleFactor, 0.40, 3.5);
  const yScale = clamp(slot.scaleFactor, 0.72, 2.5);
  slot.chainPivot.scale.set(xzScale, yScale, xzScale);
  slot.chainPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_oath_shackles') {
    animateSolarOathShackles(slot, ph, t);
  } else if (slot.kind === 'glacial_rime_fetters') {
    animateGlacialRimeFetters(slot, ph, t);
  } else if (slot.kind === 'tempest_arc_tethers') {
    animateTempestArcTethers(slot, ph, t);
  } else {
    animateNightlordDestinedChains(slot, ph, t);
  }
}

/**
 * Builds a standalone sculpted 3D astral binding-chain model posed taut in snare hold (`u = 0.42`)
 * for codex previews, studio inspection, or direct scene mounting.
 */
export function createAstralChainModel(kind: AstralChainKind): AstralChainModel {
  const safeKind: AstralChainKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_oath_shackles';
  const slot = buildChainSlotInternal(safeKind, 0);
  slot.root.visible = true;
  slot.active = true;
  const ph = evalAstralChainPhase(0.42, 1.25, 0);
  animateChainSlot(slot, ph, 1.25);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    chainPivot: slot.chainPivot,
    sealLayer: slot.sealLayer,
    anchorLayer: slot.anchorLayer,
    chainLayer: slot.chainLayer,
    collarLayer: slot.collarLayer,
    ambientLayer: slot.ambientLayer,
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

function extractGroundPos(origin: AstralChainVec3Like | null | undefined): [number, number, number] {
  if (!origin) return [0, 0, 0];
  if (Array.isArray(origin)) {
    return [safeNum(origin[0], 0), safeNum(origin[1], 0), safeNum(origin[2], 0)];
  }
  const obj = origin as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Astral Binding-Chain & Posture-Lock Seals VFX.
 */
export class AstralChainVfxView {
  public readonly group: THREE.Group;
  private readonly slots: AstralChainSlot[] = [];
  private readonly poolsByKind: Record<AstralChainKind, AstralChainSlot[]>;
  private readonly instanceCache: AstralChainInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'astral_chain_vfx_root';

    this.poolsByKind = {
      solar_oath_shackles: [],
      glacial_rime_fetters: [],
      tempest_arc_tethers: [],
      nightlord_destined_chains: [],
    };

    for (let k = 0; k < ASTRAL_CHAIN_KINDS.length; k++) {
      const kind = ASTRAL_CHAIN_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < ASTRAL_CHAIN_POOL_PER_KIND; i++) {
        const slot = buildChainSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a binding-chain snare at `targetGroundPos`.
   * Sanitizes every numeric parameter so NaN/Infinity inputs never produce non-finite transforms.
   */
  public spawn(
    kind: AstralChainKind,
    targetGroundPos: AstralChainVec3Like,
    opts?: AstralChainSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: AstralChainKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_oath_shackles';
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
    const radius = clamp(safeNum(opts?.radius, chosen.spec.defaultRadius), 0.90, 10.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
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
    chosen.radius = radius;
    chosen.scaleFactor = scaleFactor;
    chosen.yaw = yaw;
    chosen.root.position.set(ox, Math.max(0, oy), oz);
    chosen.root.visible = true;

    const ph = evalAstralChainPhase(initProg, this.simTime, chosen.phaseOffset);
    animateChainSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active binding-chain snares with zero per-frame heap allocations. */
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
      const ph = evalAstralChainPhase(u, t, slot.phaseOffset);
      animateChainSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly AstralChainInstance[] {
    this.instanceCache.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      this.instanceCache.push({
        id: s.id,
        kind: s.kind,
        stage: s.stage,
        progress: s.progress,
        radius: s.radius,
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
      s.stage = 'erupt';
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
