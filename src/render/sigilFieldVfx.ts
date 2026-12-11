/**
 * Sculpted 3D Elemental Ground Sigil Consecrations & Resonance Pylon Fields (Milestone B31).
 *
 * Four iconic battlefield consecration & arcane resonance field archetypes:
 *   1. `solar_sanctuary_sigil`    — Gilded sun-dial consecration ring, 8 cardinal spear-rays, 4 orbiting ember braziers & warm ember motes
 *   2. `glacial_permafrost_field` — Chamfered hexagonal cryo-rune seal, 6 emergent beveled ice-obelisk fangs, snowflake ring & diamond-dust shards
 *   3. `tempest_conduit_grid`     — Bronze-slate tri-pylon thunder circuit (120 deg triangle) with copper coil collars & organic lightning arc veins
 *   4. `nightlord_eclipse_mire`   — Split dark-basalt rune ring, 6 inward-canted obsidian monolith teeth, domain-warped eclipse chasm & ash shards
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (THREE.NormalBlending exclusively on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= SIGIL_FIELD_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.635
 *   - Crisp organic domain-warped accretion/Fresnel shaders (zero polka-dots, zero waffle/fishnet grids)
 *   - Zero-allocation 12-slot pool (3 x 4) with full NaN sanitization and strict ground clearance (minY >= 0.01 across u in [0, 1])
 *   - ZERO unnamed meshes or groups across all 12 pool slots
 */

import * as THREE from 'three';

export const SIGIL_FIELD_KINDS = [
  'solar_sanctuary_sigil',
  'glacial_permafrost_field',
  'tempest_conduit_grid',
  'nightlord_eclipse_mire',
] as const;

export type SigilFieldKind = (typeof SIGIL_FIELD_KINDS)[number];
export type SigilFieldStage = 'deploy' | 'pulse' | 'dissolve';

export const SIGIL_FIELD_MAX_HDR = 1.80;
export const SIGIL_FIELD_POOL_PER_KIND = 3;
export const SIGIL_FIELD_POOL_SIZE = SIGIL_FIELD_KINDS.length * SIGIL_FIELD_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface SigilFieldSpec {
  readonly key: SigilFieldKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultRadius: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.72 so ACES Filmic preserves color saturation with 0% clipped white)
export const SIGIL_FIELD_SPECS: readonly SigilFieldSpec[] = [
  {
    key: 'solar_sanctuary_sigil',
    label: 'Solar Sanctuary Sigil',
    subtitle: 'Sun-Dial Consecration Ring, 8 Spear-Rays, 4 Hovering Ember Braziers & Rising Motes',
    defaultDuration: 6.5,
    defaultRadius: 2.6,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.04, 0.18],
    secondaryHdr: [1.54, 0.48, 0.10],
    auraCoreRgb: [0.10, 0.042, 0.008],
    darkCoreRgb: [0.050, 0.022, 0.008],
  },
  {
    key: 'glacial_permafrost_field',
    label: 'Glacial Permafrost Field',
    subtitle: 'Hexagonal Cryo-Rune Seal, 6 Beveled Ice-Obelisk Fangs, Snowflake Ring & Diamond-Dust',
    defaultDuration: 6.8,
    defaultRadius: 2.7,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.22, 1.66],
    secondaryHdr: [0.44, 1.42, 1.54],
    auraCoreRgb: [0.018, 0.058, 0.155],
    darkCoreRgb: [0.016, 0.038, 0.095],
  },
  {
    key: 'tempest_conduit_grid',
    label: 'Tempest Conduit Grid',
    subtitle: 'Tri-Pylon Bronze Thunder Circuit, Copper Coils, Organic Arc Veins & Vortex Glyph',
    defaultDuration: 6.4,
    defaultRadius: 2.8,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.24, 1.66],
    secondaryHdr: [1.48, 1.04, 0.20],
    auraCoreRgb: [0.022, 0.036, 0.135],
    darkCoreRgb: [0.020, 0.028, 0.082],
  },
  {
    key: 'nightlord_eclipse_mire',
    label: 'Nightlord Eclipse Mire',
    subtitle: 'Split Basalt Ring, 6 Obsidian Monolith Teeth, Domain-Warped Eclipse Chasm & Ash Shards',
    defaultDuration: 7.0,
    defaultRadius: 2.85,
    patternKind: 3.0,
    primaryHdr: [0.88, 0.22, 1.54],
    secondaryHdr: [1.50, 0.94, 0.20],
    auraCoreRgb: [0.024, 0.008, 0.056],
    darkCoreRgb: [0.014, 0.006, 0.032],
  },
];

const SPEC_BY_KIND = new Map<SigilFieldKind, SigilFieldSpec>(
  SIGIL_FIELD_SPECS.map((s) => [s.key, s]),
);

export type SigilFieldVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export interface SigilFieldSpawnOpts {
  readonly radius?: number;
  readonly scale?: number;
  readonly duration?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
}

export interface SigilFieldInstance {
  readonly id: number;
  readonly kind: SigilFieldKind;
  readonly stage: SigilFieldStage;
  readonly progress: number;
  readonly radius: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface SigilFieldModel {
  readonly kind: SigilFieldKind;
  readonly spec: SigilFieldSpec;
  readonly root: THREE.Group;
  readonly fieldPivot: THREE.Group;
  readonly sealLayer: THREE.Group;
  readonly pylonLayer: THREE.Group;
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

/** Sets an HDR color while strictly clamping every channel to <= SIGIL_FIELD_MAX_HDR (1.80). */
function setSigilHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.72,
): void {
  const cap = Math.min(safeNum(maxCap, 1.72), SIGIL_FIELD_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface SigilBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const SIGIL_KEY_DIR = new THREE.Vector3(0.42, 0.78, 0.46).normalize();
const SIGIL_FILL_DIR = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
const SIGIL_VIEW_DIR = new THREE.Vector3(0.32, 0.48, 0.82).normalize();
const SIGIL_HALF_VEC = new THREE.Vector3().addVectors(SIGIL_KEY_DIR, SIGIL_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + rim + vertical AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.635 on EVERY vertex so world-space
 * upward-facing facets never exceed 0.65 linear luminance under any transform.
 */
function bakeSigilSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: SigilBakeOpts,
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
  const metallicSpec = opts.metallicSpec ?? 0.34;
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

    const keyDot = Math.max(0, nx * SIGIL_KEY_DIR.x + ny * SIGIL_KEY_DIR.y + nz * SIGIL_KEY_DIR.z);
    const fillDot = Math.max(0, nx * SIGIL_FILL_DIR.x + ny * SIGIL_FILL_DIR.y + nz * SIGIL_FILL_DIR.z);
    const hemi = 0.28 + 0.30 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * SIGIL_VIEW_DIR.x + ny * SIGIL_VIEW_DIR.y + nz * SIGIL_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * SIGIL_HALF_VEC.x + ny * SIGIL_HALF_VEC.y + nz * SIGIL_HALF_VEC.z);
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

export interface SigilLoftRing {
  readonly y: number;
  readonly rx: number;
  readonly rz?: number;
  readonly zOffset?: number;
  readonly xOffset?: number;
  readonly twist?: number;
  readonly ridgeAmp?: number;
  readonly ridgeFreq?: number;
  readonly frontCrest?: number;
  readonly backCrest?: number;
}

/**
 * Builds a sculpted multi-ring faceted lofted mesh (pylons, obelisk fangs, braziers,
 * monolith teeth, coil collars, rune crystals) with clean cylindrical UVs and optional vertex shading.
 */
function buildSigilLoftGeo(
  rings: readonly SigilLoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts?: {
    readonly capTop?: boolean;
    readonly capBottom?: boolean;
    readonly aoStrength?: number;
    readonly metallicSpec?: number;
    readonly bakeColor?: boolean;
    readonly alignZ?: boolean;
  },
): THREE.BufferGeometry {
  const segs = Math.max(3, Math.floor(sides));
  const rCount = rings.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const alignZ = opts?.alignZ ?? false;

  const pushPt = (lx: number, ly: number, lz: number, u: number, v: number): number => {
    const idx = positions.length / 3;
    if (alignZ) {
      positions.push(lx, -lz, ly);
    } else {
      positions.push(lx, ly, lz);
    }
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
    const frontCrest = ring.frontCrest ?? 0;
    const backCrest = ring.backCrest ?? 0;
    const vCoord = rCount > 1 ? ri / (rCount - 1) : 0;

    for (let si = 0; si <= segs; si++) {
      const frac = si / segs;
      const a = frac * TAU + twist;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ridge = ridgeAmp !== 0 ? 1 + ridgeAmp * Math.cos(a * ridgeFreq) : 1;
      let px = ca * rx * ridge + xOff;
      let pz = sa * rz * ridge + zOff;
      if (frontCrest !== 0 && sa > 0.25) {
        pz += frontCrest * Math.pow((sa - 0.25) / 0.75, 1.5);
      }
      if (backCrest !== 0 && sa < -0.25) {
        pz -= backCrest * Math.pow((-sa - 0.25) / 0.75, 1.5);
      }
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

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  if (opts?.bakeColor !== false) {
    bakeSigilSculptedGeo(geo, {
      baseHex,
      rimHex,
      aoStrength: opts?.aoStrength ?? 0.28,
      metallicSpec: opts?.metallicSpec ?? 0.34,
    });
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted beveled horizontal sigil ring or segmented arc band (strictly y >= yBase).
 * Supports scalloped profiles, split arc spans (for fractured obsidian rings), and vertex shading.
 */
function buildSigilRingGeo(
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
    readonly shade?: SigilBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const y0 = opts?.yBase ?? 0.016;
  const h = Math.max(0.002, height);
  const y1 = y0 + h;
  const yMid = y0 + h * 0.62;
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

  // 5-vertex chamfered cross-section per radial slice:
  // 0: inner-bottom, 1: inner-top-bevel, 2: outer-top-bevel, 3: outer-mid, 4: outer-bottom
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

    // 0: inner bottom
    positions.push(ca * rIn, y0, sa * rIn);
    uvs.push(f, 0.0);
    // 1: inner top chamfer
    positions.push(ca * rInTop, y1, sa * rInTop);
    uvs.push(f, 0.25);
    // 2: outer top chamfer
    positions.push(ca * rOutTop, y1, sa * rOutTop);
    uvs.push(f, 0.72);
    // 3: outer mid shoulder
    positions.push(ca * rOut, yMid, sa * rOut);
    uvs.push(f, 0.90);
    // 4: outer bottom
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

  // Cap ends cleanly if this is a split arc segment
  if (!fullLoop) {
    const capStart = (base: number, flip: boolean): void => {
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
    capStart(0, false);
    capStart(segs * ringStride, true);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakeSigilSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a grounded horizontal polygonal sigil disc with clean radial UVs centered at (0.5, 0.5)
 * for smooth organic domain-warped ShaderMaterial rendering (zero floor penetration: y >= yBase).
 */
function buildSigilDiscGeo(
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

  // Center vertex
  positions.push(0, yTop, 0);
  uvs.push(0.5, 0.5);

  for (let ri = 1; ri <= rSteps; ri++) {
    const rf = ri / rSteps;
    const rad = radius * rf;
    const y = ri === rSteps ? yBase : lerp(yTop, yBase + thickness * 0.4, rf * rf);
    for (let si = 0; si <= segs; si++) {
      const a = (si / segs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(ca * rad, y, sa * rad);
      uvs.push(0.5 + 0.5 * rf * ca, 0.5 + 0.5 * rf * sa);
    }
  }

  const stride = segs + 1;
  // Center fan
  for (let si = 0; si < segs; si++) {
    indices.push(0, 1 + si + 1, 1 + si);
  }
  // Concentric bands
  for (let ri = 0; ri < rSteps - 1; ri++) {
    const rowA = 1 + ri * stride;
    const rowB = 1 + (ri + 1) * stride;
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
 * Builds a sculpted diamond-section tapered spear-ray / frost petal / wind blade along +X.
 */
function buildSigilFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 6,
  opts?: {
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: SigilBakeOpts;
  },
): THREE.BufferGeometry {
  const n = Math.max(2, Math.floor(steps));
  const archY = opts?.archY ?? 0;
  const sweepZ = opts?.sweepZ ?? 0;
  const taperStart = opts?.taperStart ?? 0.36;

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
    const ht = thickness * (0.25 + 0.75 * wEnv);

    // 4-point faceted diamond cross-section: top, right, bottom, left
    positions.push(x, y + ht, z);
    uvs.push(f, 0.0);
    positions.push(x, y, z + hw);
    uvs.push(f, 0.33);
    positions.push(x, y - ht, z);
    uvs.push(f, 0.66);
    positions.push(x, y, z - hw);
    uvs.push(f, 1.0);
  }

  for (let i = 0; i < n; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kN = (k + 1) % 4;
      indices.push(a0 + k, b0 + k, a0 + kN, a0 + kN, b0 + k, b0 + kN);
    }
  }

  // Tip & root caps
  const rootC = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0, 0.5);
  for (let k = 0; k < 4; k++) {
    indices.push(rootC, (k + 1) % 4, k);
  }
  const tipC = positions.length / 3;
  positions.push(length, 0, sweepZ);
  uvs.push(1, 0.5);
  const last = n * 4;
  for (let k = 0; k < 4; k++) {
    indices.push(tipC, last + k, last + ((k + 1) % 4));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakeSigilSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted faceted tube/ribbon along arbitrary 3D points with per-point radii.
 * Ideal for organic non-uniform lightning arc veins, sweeping wind ribbons, and flame plumes.
 */
function buildSigilArcTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: SigilBakeOpts;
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
    bakeSigilSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Organic Domain-Warped Fresnel & Accretion ShaderMaterial (NormalBlending!)
// ============================================================================

const SIGIL_AURA_VERT = /* glsl */ `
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
 * Crisp organic domain-warped FBM vortex / Fresnel rim shader.
 * - Uses smooth value-noise FBM domain warp (ZERO crossing-sine polka dots, ZERO grid/waffle/fishnet!)
 * - Strictly chromatic mix() blending (never sums complementary HDR hues into whiteout)
 * - Strictly NormalBlending and clamped via min(col, vec3(1.70)) <= SIGIL_FIELD_MAX_HDR (1.80)
 */
const SIGIL_AURA_FRAG = /* glsl */ `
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
      p = rot * p * 2.06 + vec2(1.7, 3.1);
      amp *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vNormalV);
    vec3 V = normalize(vViewPos);
    float ndv = abs(dot(N, V));
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.6);

    // Centered polar coordinates for grounded chasm / sigil discs
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float ang = atan(p.y, p.x);

    // Organic domain-warped vortex coordinates (continuous swirl, zero grid/polka-dot artifacts)
    float warpA = fbm3(p * 2.6 + vec2(uTime * 0.24, -uTime * 0.19));
    float warpB = fbm3(p * 3.4 - vec2(uTime * 0.18, uTime * 0.28) + warpA * 1.15);

    float filMask = 0.0;
    float accentMix = 0.0;
    float alphaBase = 0.72;

    if (uPatternKind < 0.5) {
      // 0: Solar Sanctuary — warm concentric consecration sun-halo with organic ember convection
      float swirl = ang * 3.0 + r * 5.2 - uTime * 1.45 + warpB * 2.8;
      float stream = smoothstep(0.54, 0.90, 0.5 + 0.5 * sin(swirl) * (0.45 + 0.55 * warpA));
      float rimBand = smoothstep(0.56, 0.94, r) * (1.0 - smoothstep(0.95, 1.04, r));
      filMask = clamp(stream * 0.55 + rimBand * 0.85 + fresnel * 0.85, 0.0, 1.0);
      accentMix = clamp(warpB * 0.72 + rimBand * 0.45, 0.0, 1.0);
      alphaBase = clamp(0.28 + 0.56 * filMask + 0.18 * smoothstep(0.15, 0.85, r), 0.0, 0.94);
    } else if (uPatternKind < 1.5) {
      // 1: Glacial Permafrost — faceted frost-crystal veins & sweeping cryo-mist Fresnel
      float ridge = 1.0 - abs(warpB * 2.0 - 1.0);
      float frostVein = pow(clamp(ridge, 0.0, 1.0), 3.2);
      float radialFrost = smoothstep(0.42, 0.96, r) * (0.40 + 0.60 * warpA);
      filMask = clamp(frostVein * 0.85 + radialFrost * 0.55 + fresnel * 0.95, 0.0, 1.0);
      accentMix = clamp(frostVein * 0.80 + fresnel * 0.35, 0.0, 1.0);
      alphaBase = clamp(0.26 + 0.62 * filMask, 0.0, 0.92);
    } else if (uPatternKind < 2.5) {
      // 2: Tempest Conduit — swirling cyclonic plasma wind-streams & discharge rim
      float spiral = ang * 2.0 + log(max(r, 0.08)) * 4.4 - uTime * 2.4 + warpA * 3.1;
      float windFil = pow(clamp(0.5 + 0.5 * sin(spiral), 0.0, 1.0), 3.4);
      float outerSurge = smoothstep(0.55, 0.96, r);
      filMask = clamp(windFil * 0.88 + outerSurge * 0.52 + fresnel * 0.82, 0.0, 1.0);
      accentMix = clamp(warpB * 0.85, 0.0, 1.0);
      alphaBase = clamp(0.24 + 0.64 * filMask, 0.0, 0.92);
    } else {
      // 3: Nightlord Eclipse Mire — pitch-black singularity center ringed by domain-warped accretion filaments
      float coreVoid = smoothstep(0.18, 0.44, r);
      float accSpiral = ang * 3.0 - r * 7.8 + uTime * 1.9 + warpB * 3.6;
      float accFil = pow(clamp(0.5 + 0.5 * sin(accSpiral), 0.0, 1.0), 3.6);
      float horizonRing = exp(-pow((r - 0.52) * 5.2, 2.0)) * (0.65 + 0.35 * warpA);
      float outerHalo = smoothstep(0.62, 0.94, r) * (1.0 - smoothstep(0.95, 1.03, r));
      filMask = clamp((accFil * 0.82 + horizonRing * 0.95 + outerHalo * 0.65) * coreVoid + fresnel * 0.72, 0.0, 1.0);
      accentMix = clamp(horizonRing * 0.88 + warpA * 0.38, 0.0, 1.0);
      alphaBase = clamp(0.88 - 0.16 * smoothstep(0.85, 1.02, r), 0.0, 0.96);
    }

    float edgeFade = 1.0 - smoothstep(0.96, 1.04, r);
    // Keep vertical obelisk/pylon meshes (which use rectangular UVs) crisp while softening disc edges
    float discMask = mix(1.0, edgeFade, step(0.86, r) * 0.55);

    vec3 rimTone = mix(uPrimaryColor, uSecondaryColor, accentMix);
    float boost = 0.82 + 0.18 * uSurge;
    vec3 col = mix(uCoreColor, rimTone * boost, clamp(filMask * 0.92, 0.0, 1.0));
    col = min(col, vec3(1.70));

    float alpha = clamp(alphaBase * discMask * uOpacity, 0.0, 0.96);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSigilAuraMaterial(spec: SigilFieldSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SIGIL_AURA_VERT,
    fragmentShader: SIGIL_AURA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.92 },
      uSurge: { value: 0.5 },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. Lifecycle Curve & Pool Slot Contract
// ============================================================================

export interface SigilFieldPhaseState {
  readonly u: number;
  readonly stage: SigilFieldStage;
  readonly deploy: number;       // 0..1 during deploy (0.00..0.16)
  readonly pulse: number;        // 0..1 during sustained pulse (0.16..0.82)
  readonly dissolve: number;     // 0..1 during dissolution (0.82..1.00)
  readonly sealScale: number;    // XZ expansion with overshoot on deploy
  readonly pylonRise: number;    // 0..1.10 emergence with elastic overshoot
  readonly surge: number;        // 0..1 energetic resonance intensity
  readonly visibility: number;   // 0..1 opacity envelope
}

const SIGIL_PHASE_SCRATCH: {
  u: number;
  stage: SigilFieldStage;
  deploy: number;
  pulse: number;
  dissolve: number;
  sealScale: number;
  pylonRise: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'deploy',
  deploy: 0,
  pulse: 0,
  dissolve: 0,
  sealScale: 1,
  pylonRise: 1,
  surge: 0.5,
  visibility: 1,
};

function evalSigilFieldPhase(uRaw: number, t: number, phaseOffset: number): SigilFieldPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const breathe = 0.5 + 0.5 * Math.sin(t * 3.1 + phaseOffset);

  if (u < 0.16) {
    const d = u / 0.16;
    const snap = easeOutBack(d, 1.55);
    const sealS = clamp(lerp(0.18, 1.0, snap), 0.18, 1.14);
    const rise = clamp(easeOutBack(clamp((d - 0.12) / 0.88, 0, 1), 1.65), 0.06, 1.12);
    SIGIL_PHASE_SCRATCH.u = u;
    SIGIL_PHASE_SCRATCH.stage = 'deploy';
    SIGIL_PHASE_SCRATCH.deploy = d;
    SIGIL_PHASE_SCRATCH.pulse = 0;
    SIGIL_PHASE_SCRATCH.dissolve = 0;
    SIGIL_PHASE_SCRATCH.sealScale = sealS;
    SIGIL_PHASE_SCRATCH.pylonRise = rise;
    SIGIL_PHASE_SCRATCH.surge = 0.45 + 0.55 * Math.sin(d * Math.PI);
    SIGIL_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.28, d);
  } else if (u < 0.82) {
    const p = (u - 0.16) / 0.66;
    const settle = smoothstep(0, 0.12, p);
    const sealS = lerp(1.04, 1.0, settle) + 0.024 * Math.sin(t * 2.6 + phaseOffset);
    const rise = lerp(1.05, 1.0, settle) + 0.018 * Math.sin(t * 2.1 + phaseOffset);
    SIGIL_PHASE_SCRATCH.u = u;
    SIGIL_PHASE_SCRATCH.stage = 'pulse';
    SIGIL_PHASE_SCRATCH.deploy = 1;
    SIGIL_PHASE_SCRATCH.pulse = p;
    SIGIL_PHASE_SCRATCH.dissolve = 0;
    SIGIL_PHASE_SCRATCH.sealScale = sealS;
    SIGIL_PHASE_SCRATCH.pylonRise = rise;
    SIGIL_PHASE_SCRATCH.surge = 0.56 + 0.34 * breathe;
    SIGIL_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const f = (u - 0.82) / 0.18;
    const ease = smoothstep(0, 1, f);
    const vis = 1 - easeOutCubic(f);
    SIGIL_PHASE_SCRATCH.u = u;
    SIGIL_PHASE_SCRATCH.stage = 'dissolve';
    SIGIL_PHASE_SCRATCH.deploy = 1;
    SIGIL_PHASE_SCRATCH.pulse = 1;
    SIGIL_PHASE_SCRATCH.dissolve = f;
    SIGIL_PHASE_SCRATCH.sealScale = lerp(1.0, 0.42, ease);
    SIGIL_PHASE_SCRATCH.pylonRise = lerp(1.0, 0.22, ease);
    SIGIL_PHASE_SCRATCH.surge = lerp(0.55, 0.08, ease);
    SIGIL_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return SIGIL_PHASE_SCRATCH;
}

interface SigilFieldBuildCtx {
  readonly kind: SigilFieldKind;
  readonly spec: SigilFieldSpec;
  readonly sealLayer: THREE.Group;
  readonly pylonLayer: THREE.Group;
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

interface SigilFieldSlot {
  readonly kind: SigilFieldKind;
  readonly spec: SigilFieldSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly fieldPivot: THREE.Group;
  readonly sealLayer: THREE.Group;
  readonly pylonLayer: THREE.Group;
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
  stage: SigilFieldStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Subagent 1 Splice: Solar Sanctuary Sigil & Glacial Permafrost Field
// ============================================================================

const SG_SOLAR_BRONZE_SHADE = {
  baseHex: 0x7c5218,
  rimHex: 0xebb844,
  aoStrength: 0.28,
  metallicSpec: 0.48,
} as const;

const SG_SOLAR_DARK_BRONZE_SHADE = {
  baseHex: 0x4e310d,
  rimHex: 0xd19a2e,
  aoStrength: 0.32,
  metallicSpec: 0.44,
} as const;

const SG_SOLAR_BRASS_SHADE = {
  baseHex: 0x86591c,
  rimHex: 0xf2c24e,
  aoStrength: 0.26,
  metallicSpec: 0.50,
} as const;

const SG_GLACIAL_SAPPHIRE_SHADE = {
  baseHex: 0x26486e,
  rimHex: 0x8ad4ff,
  aoStrength: 0.28,
  metallicSpec: 0.44,
} as const;

const SG_GLACIAL_SPIRE_SHADE = {
  baseHex: 0x224468,
  rimHex: 0x86d8ff,
  aoStrength: 0.30,
  metallicSpec: 0.48,
} as const;

const SG_GLACIAL_DEEP_ICE_SHADE = {
  baseHex: 0x1b3452,
  rimHex: 0x6ec2f4,
  aoStrength: 0.32,
  metallicSpec: 0.46,
} as const;

const SG_GLACIAL_SHARD_SHADE = {
  baseHex: 0x2c5c8c,
  rimHex: 0x9ce2ff,
  aoStrength: 0.22,
  metallicSpec: 0.52,
} as const;

const SG_SOLAR_BRAZIER_COUNT = 4;
const SG_SOLAR_EMBER_COUNT = 12;
const SG_GLACIAL_FANG_COUNT = 6;
const SG_GLACIAL_SHARD_COUNT = 12;

function sgBuildBrazierChaliceGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const rings: SigilLoftRing[] = [
    // Lower hanging counterweight finial (lowest vertex strictly localY = 0.0)
    { y: 0.00, rx: 0.004, rz: 0.004 },
    { y: 0.045, rx: 0.044, rz: 0.044, ridgeAmp: 0.08, ridgeFreq: 6 },
    { y: 0.095, rx: 0.056, rz: 0.056, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 0.145, rx: 0.032, rz: 0.032 },
    // Flared chalice goblet collar & scalloped belly
    { y: 0.185, rx: 0.072, rz: 0.072, ridgeAmp: 0.06, ridgeFreq: 6 },
    { y: 0.260, rx: 0.195, rz: 0.195, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 0.340, rx: 0.245, rz: 0.245, ridgeAmp: 0.11, ridgeFreq: 6 },
    { y: 0.415, rx: 0.268, rz: 0.268, ridgeAmp: 0.09, ridgeFreq: 6 },
    // Beveled inner crown lip
    { y: 0.438, rx: 0.215, rz: 0.215, ridgeAmp: 0.04, ridgeFreq: 6 },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 6, SG_SOLAR_BRONZE_SHADE.baseHex, SG_SOLAR_BRONZE_SHADE.rimHex, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.30,
      metallicSpec: 0.50,
    }),
  );
}

function sgBuildBrazierHearthGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const rings: SigilLoftRing[] = [
    { y: 0.355, rx: 0.165, rz: 0.165 },
    { y: 0.405, rx: 0.205, rz: 0.205, ridgeAmp: 0.05, ridgeFreq: 6 },
    { y: 0.436, rx: 0.145, rz: 0.145 },
    { y: 0.452, rx: 0.035, rz: 0.035 },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 6, 0x1a0e06, 0x3b200c, {
      capTop: true,
      capBottom: false,
      bakeColor: false,
    }),
  );
}

function sgBuildBrazierRibFinGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const pts: (readonly [number, number, number])[] = [
    [0.042, 0.130, 0.0],
    [0.140, 0.165, 0.0],
    [0.242, 0.245, 0.0],
    [0.288, 0.345, 0.0],
    [0.292, 0.435, 0.0],
    [0.252, 0.500, 0.0],
  ];
  const radii: number[] = [0.016, 0.022, 0.028, 0.026, 0.020, 0.008];
  return ctx.trackGeo(
    buildSigilArcTubeGeo(pts, radii, 5, {
      aspect: 0.62,
      capEnds: true,
      shade: SG_SOLAR_DARK_BRONZE_SHADE,
    }),
  );
}

function sgBuildSolarFlamePrimaryGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const pts: (readonly [number, number, number])[] = [
    [0.000, 0.000, 0.000],
    [0.022, 0.095, 0.014],
    [-0.018, 0.205, 0.024],
    [0.026, 0.325, -0.012],
    [-0.010, 0.430, 0.008],
    [0.004, 0.510, -0.004],
  ];
  const radii: number[] = [0.102, 0.118, 0.092, 0.062, 0.030, 0.007];
  return ctx.trackGeo(
    buildSigilArcTubeGeo(pts, radii, 5, {
      aspect: 0.85,
      capEnds: true,
    }),
  );
}

function sgBuildSolarFlameSecondaryGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const pts: (readonly [number, number, number])[] = [
    [0.068, 0.000, 0.000],
    [0.105, 0.080, 0.048],
    [0.064, 0.175, 0.092],
    [-0.008, 0.275, 0.068],
    [-0.042, 0.355, 0.014],
    [-0.024, 0.415, -0.018],
  ];
  const radii: number[] = [0.056, 0.068, 0.052, 0.034, 0.018, 0.005];
  return ctx.trackGeo(
    buildSigilArcTubeGeo(pts, radii, 4, {
      aspect: 0.72,
      capEnds: true,
    }),
  );
}

function sgBuildSolarFlameMantleGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const rings: SigilLoftRing[] = [
    { y: 0.00, rx: 0.140, rz: 0.140 },
    { y: 0.12, rx: 0.195, rz: 0.195, ridgeAmp: 0.08, ridgeFreq: 3, twist: 0.2 },
    { y: 0.26, rx: 0.165, rz: 0.165, ridgeAmp: 0.10, ridgeFreq: 3, twist: 0.55 },
    { y: 0.40, rx: 0.092, rz: 0.092, ridgeAmp: 0.08, ridgeFreq: 3, twist: 0.95 },
    { y: 0.54, rx: 0.024, rz: 0.024, twist: 1.25 },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 6, 0xffaa22, 0xffdd66, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
}

function sgBuildSolarEmberMoteGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const rings: SigilLoftRing[] = [
    { y: -0.052, rx: 0.002, rz: 0.002 },
    { y: -0.018, rx: 0.026, rz: 0.020 },
    { y: 0.004, rx: 0.040, rz: 0.032 },
    { y: 0.030, rx: 0.024, rz: 0.018 },
    { y: 0.068, rx: 0.002, rz: 0.002 },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 4, 0xffaa22, 0xffee88, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
    }),
  );
}

function buildSolarSanctuarySlot(ctx: SigilFieldBuildCtx): void {
  // ---- 1. sealLayer (strictly y >= 0.016, NEVER scaled Y < 1.0) ----
  const haloDiscGeo = ctx.trackGeo(buildSigilDiscGeo(1.78, 32, 0.016, 0.004, 4));
  const haloDisc = new THREE.Mesh(haloDiscGeo, ctx.auraMat);
  haloDisc.name = 'sg_solar_halo_disc';
  ctx.sealLayer.add(haloDisc);

  const centerCoreGeo = ctx.trackGeo(buildSigilDiscGeo(0.56, 24, 0.019, 0.004, 3));
  const centerCore = new THREE.Mesh(centerCoreGeo, ctx.darkCoreMat);
  centerCore.name = 'sg_solar_center_medallion';
  ctx.sealLayer.add(centerCore);

  const centerBossGeo = ctx.trackGeo(
    buildSigilRingGeo(0.48, 0.64, 0.014, 24, {
      yBase: 0.020,
      bevelRatio: 0.20,
      shade: SG_SOLAR_BRONZE_SHADE,
    }),
  );
  const centerBoss = new THREE.Mesh(centerBossGeo, ctx.shadedMat);
  centerBoss.name = 'sg_solar_center_boss_ring';
  ctx.sealLayer.add(centerBoss);

  const centerSunRingGeo = ctx.trackGeo(
    buildSigilRingGeo(0.30, 0.38, 0.008, 24, { yBase: 0.024 }),
  );
  const centerSunRing = new THREE.Mesh(centerSunRingGeo, ctx.primaryMat);
  centerSunRing.name = 'sg_solar_center_sun_ring';
  ctx.sealLayer.add(centerSunRing);

  const hdrRimGeo = ctx.trackGeo(
    buildSigilRingGeo(1.70, 1.84, 0.008, 32, { yBase: 0.020 }),
  );
  const hdrRim = new THREE.Mesh(hdrRimGeo, ctx.primaryMat);
  hdrRim.name = 'sg_solar_hdr_rim_ring';
  ctx.sealLayer.add(hdrRim);

  const outerCompassGeo = ctx.trackGeo(
    buildSigilRingGeo(1.92, 2.52, 0.024, 32, {
      yBase: 0.017,
      scallopFreq: 8,
      scallopAmp: 0.055,
      innerScallopAmp: 0.022,
      bevelRatio: 0.16,
      shade: SG_SOLAR_BRONZE_SHADE,
    }),
  );
  const outerCompass = new THREE.Mesh(outerCompassGeo, ctx.shadedMat);
  outerCompass.name = 'sg_solar_outer_compass_ring';
  ctx.sealLayer.add(outerCompass);

  const outerBezelGeo = ctx.trackGeo(
    buildSigilRingGeo(2.44, 2.59, 0.014, 32, {
      yBase: 0.016,
      scallopFreq: 8,
      scallopAmp: 0.055,
      bevelRatio: 0.20,
      shade: SG_SOLAR_DARK_BRONZE_SHADE,
    }),
  );
  const outerBezel = new THREE.Mesh(outerBezelGeo, ctx.shadedMat);
  outerBezel.name = 'sg_solar_outer_bezel';
  ctx.sealLayer.add(outerBezel);

  const outerInlayGeo = ctx.trackGeo(
    buildSigilRingGeo(2.14, 2.23, 0.007, 32, {
      yBase: 0.036,
      scallopFreq: 8,
      scallopAmp: 0.032,
    }),
  );
  const outerInlay = new THREE.Mesh(outerInlayGeo, ctx.secondaryMat);
  outerInlay.name = 'sg_solar_outer_amber_inlay';
  ctx.sealLayer.add(outerInlay);

  const innerBrassGeo = ctx.trackGeo(
    buildSigilRingGeo(1.06, 1.24, 0.014, 24, {
      yBase: 0.019,
      bevelRatio: 0.18,
      shade: SG_SOLAR_BRONZE_SHADE,
    }),
  );
  const innerBrass = new THREE.Mesh(innerBrassGeo, ctx.shadedMat);
  innerBrass.name = 'sg_solar_inner_brass_ring';
  ctx.sealLayer.add(innerBrass);

  // Rotating counter-spin astrolabe compass ring
  const innerSpin = new THREE.Group();
  innerSpin.name = 'sg_solar_inner_spin_grp';
  ctx.sealLayer.add(innerSpin);
  ctx.parts.sgSolarInnerSpin = innerSpin;

  const spinRingGeo = ctx.trackGeo(
    buildSigilRingGeo(1.30, 1.48, 0.014, 24, {
      yBase: 0.022,
      scallopFreq: 12,
      scallopAmp: 0.038,
      bevelRatio: 0.18,
      shade: SG_SOLAR_BRASS_SHADE,
    }),
  );
  const spinRing = new THREE.Mesh(spinRingGeo, ctx.shadedMat);
  spinRing.name = 'sg_solar_spin_ring';
  innerSpin.add(spinRing);

  const spinGlowGeo = ctx.trackGeo(
    buildSigilRingGeo(1.36, 1.41, 0.006, 24, { yBase: 0.033 }),
  );
  const spinGlow = new THREE.Mesh(spinGlowGeo, ctx.primaryMat);
  spinGlow.name = 'sg_solar_spin_glow';
  innerSpin.add(spinGlow);

  const spinNeedleMajorGeo = ctx.trackGeo(
    buildSigilFinGeo(0.86, 0.068, 0.008, 5, {
      archY: 0.008,
      taperStart: 0.28,
      shade: SG_SOLAR_BRASS_SHADE,
    }),
  );
  const spinNeedleMinorGeo = ctx.trackGeo(
    buildSigilFinGeo(0.56, 0.044, 0.006, 4, {
      archY: 0.006,
      taperStart: 0.26,
    }),
  );

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU;
    const isMajor = i % 2 === 0;
    const needle = new THREE.Mesh(
      isMajor ? spinNeedleMajorGeo : spinNeedleMinorGeo,
      isMajor ? ctx.shadedMat : ctx.secondaryMat,
    );
    needle.name = `sg_solar_spin_needle_${i}`;
    const rStart = isMajor ? 0.68 : 0.88;
    needle.position.set(Math.cos(ang) * rStart, 0.036, Math.sin(ang) * rStart);
    needle.rotation.y = -ang;
    innerSpin.add(needle);
  }

  // 8 Cardinal Spear-Rays (4 long gilded cardinal + 4 shorter intercardinal)
  const spearGroup = new THREE.Group();
  spearGroup.name = 'sg_solar_spear_rays_grp';
  ctx.sealLayer.add(spearGroup);
  ctx.parts.sgSolarSpearRays = spearGroup;

  const majorBodyGeo = ctx.trackGeo(
    buildSigilFinGeo(1.24, 0.175, 0.015, 7, {
      archY: 0.018,
      taperStart: 0.30,
      shade: SG_SOLAR_BRONZE_SHADE,
    }),
  );
  const majorSpineGeo = ctx.trackGeo(
    buildSigilFinGeo(1.10, 0.056, 0.008, 6, {
      archY: 0.020,
      taperStart: 0.28,
    }),
  );
  const majorTipGeo = ctx.trackGeo(
    buildSigilFinGeo(0.46, 0.088, 0.009, 5, {
      archY: 0.006,
      taperStart: 0.22,
    }),
  );
  const majorCheekGeo = ctx.trackGeo(
    buildSigilFinGeo(0.44, 0.058, 0.009, 4, {
      archY: 0.008,
      taperStart: 0.25,
      shade: SG_SOLAR_DARK_BRONZE_SHADE,
    }),
  );

  const minorBodyGeo = ctx.trackGeo(
    buildSigilFinGeo(0.94, 0.130, 0.012, 6, {
      archY: 0.014,
      taperStart: 0.32,
      shade: SG_SOLAR_BRONZE_SHADE,
    }),
  );
  const minorSpineGeo = ctx.trackGeo(
    buildSigilFinGeo(0.82, 0.042, 0.007, 5, {
      archY: 0.016,
      taperStart: 0.30,
    }),
  );
  const minorTipGeo = ctx.trackGeo(
    buildSigilFinGeo(0.34, 0.068, 0.008, 4, {
      archY: 0.005,
      taperStart: 0.22,
    }),
  );

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU;
    const isCardinal = i % 2 === 0;
    const ray = new THREE.Group();
    ray.name = `sg_solar_spear_ray_${i}`;
    ray.rotation.y = -ang;
    spearGroup.add(ray);

    if (isCardinal) {
      const body = new THREE.Mesh(majorBodyGeo, ctx.shadedMat);
      body.name = `sg_solar_spear_body_${i}`;
      body.position.set(1.72, 0.044, 0);
      ray.add(body);

      const spine = new THREE.Mesh(majorSpineGeo, ctx.primaryMat);
      spine.name = `sg_solar_spear_spine_${i}`;
      spine.position.set(1.76, 0.055, 0);
      ray.add(spine);

      const tip = new THREE.Mesh(majorTipGeo, ctx.secondaryMat);
      tip.name = `sg_solar_spear_tip_${i}`;
      tip.position.set(2.52, 0.048, 0);
      ray.add(tip);

      const cheekL = new THREE.Mesh(majorCheekGeo, ctx.shadedMat);
      cheekL.name = `sg_solar_spear_cheekL_${i}`;
      cheekL.position.set(1.90, 0.040, 0.085);
      cheekL.rotation.y = -0.34;
      ray.add(cheekL);

      const cheekR = new THREE.Mesh(majorCheekGeo, ctx.shadedMat);
      cheekR.name = `sg_solar_spear_cheekR_${i}`;
      cheekR.position.set(1.90, 0.040, -0.085);
      cheekR.rotation.y = 0.34;
      ray.add(cheekR);
    } else {
      const body = new THREE.Mesh(minorBodyGeo, ctx.shadedMat);
      body.name = `sg_solar_spear_body_${i}`;
      body.position.set(1.82, 0.040, 0);
      ray.add(body);

      const spine = new THREE.Mesh(minorSpineGeo, ctx.primaryMat);
      spine.name = `sg_solar_spear_spine_${i}`;
      spine.position.set(1.86, 0.049, 0);
      ray.add(spine);

      const tip = new THREE.Mesh(minorTipGeo, ctx.secondaryMat);
      tip.name = `sg_solar_spear_tip_${i}`;
      tip.position.set(2.44, 0.043, 0);
      ray.add(tip);
    }
  }

  // ---- 2. pylonLayer — 4 Hovering Miniature Gilded Ember Braziers (y >= 0.24m!) ----
  const chaliceGeo = sgBuildBrazierChaliceGeo(ctx);
  const hearthGeo = sgBuildBrazierHearthGeo(ctx);
  const ribFinGeo = sgBuildBrazierRibFinGeo(ctx);
  const flamePrimaryGeo = sgBuildSolarFlamePrimaryGeo(ctx);
  const flameSecondaryGeo = sgBuildSolarFlameSecondaryGeo(ctx);
  const flameMantleGeo = sgBuildSolarFlameMantleGeo(ctx);
  const brazierHaloGeo = ctx.trackGeo(
    buildSigilRingGeo(0.285, 0.335, 0.011, 18, {
      yBase: 0.0,
      scallopFreq: 6,
      scallopAmp: 0.014,
    }),
  );

  const braziers: THREE.Object3D[] = [];
  const brazierFlames: THREE.Object3D[] = [];
  const brazierRings: THREE.Object3D[] = [];
  ctx.partLists.sgSolarBraziers = braziers;
  ctx.partLists.sgSolarBrazierFlames = brazierFlames;
  ctx.partLists.sgSolarBrazierRings = brazierRings;

  for (let i = 0; i < SG_SOLAR_BRAZIER_COUNT; i++) {
    const ang = (i / SG_SOLAR_BRAZIER_COUNT) * TAU + Math.PI * 0.25;
    const brazier = new THREE.Group();
    brazier.name = `sg_solar_brazier_${i}`;
    brazier.position.set(Math.cos(ang) * 2.22, 0.72, Math.sin(ang) * 2.22);
    ctx.pylonLayer.add(brazier);
    braziers.push(brazier);

    const chalice = new THREE.Mesh(chaliceGeo, ctx.shadedMat);
    chalice.name = `sg_solar_brazier_chalice_${i}`;
    brazier.add(chalice);

    const hearth = new THREE.Mesh(hearthGeo, ctx.darkCoreMat);
    hearth.name = `sg_solar_brazier_hearth_${i}`;
    brazier.add(hearth);

    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(ribFinGeo, ctx.shadedMat);
      rib.name = `sg_solar_brazier_rib_${i}_${r}`;
      rib.rotation.y = (r / 3) * TAU;
      brazier.add(rib);
    }

    const haloRing = new THREE.Mesh(brazierHaloGeo, ctx.primaryMat);
    haloRing.name = `sg_solar_brazier_ring_${i}`;
    haloRing.position.y = 0.34;
    brazier.add(haloRing);
    brazierRings.push(haloRing);

    const flameGrp = new THREE.Group();
    flameGrp.name = `sg_solar_brazier_flame_grp_${i}`;
    flameGrp.position.y = 0.41;
    brazier.add(flameGrp);
    brazierFlames.push(flameGrp);

    const flameCore = new THREE.Mesh(flamePrimaryGeo, ctx.primaryMat);
    flameCore.name = `sg_solar_brazier_flame_core_${i}`;
    flameGrp.add(flameCore);

    const tongueA = new THREE.Mesh(flameSecondaryGeo, ctx.secondaryMat);
    tongueA.name = `sg_solar_brazier_flame_tongueA_${i}`;
    flameGrp.add(tongueA);

    const tongueB = new THREE.Mesh(flameSecondaryGeo, ctx.secondaryMat);
    tongueB.name = `sg_solar_brazier_flame_tongueB_${i}`;
    tongueB.rotation.y = Math.PI;
    tongueB.scale.set(0.88, 0.92, 0.88);
    flameGrp.add(tongueB);

    const mantle = new THREE.Mesh(flameMantleGeo, ctx.auraMat);
    mantle.name = `sg_solar_brazier_flame_mantle_${i}`;
    flameGrp.add(mantle);
  }

  // ---- 3. ambientLayer — 12 Sculpted Faceted Diamond Ember Motes ----
  const emberGeo = sgBuildSolarEmberMoteGeo(ctx);
  const embers: THREE.Object3D[] = [];
  ctx.partLists.sgSolarEmbers = embers;

  for (let i = 0; i < SG_SOLAR_EMBER_COUNT; i++) {
    const mote = new THREE.Mesh(
      emberGeo,
      i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    mote.name = `sg_solar_ember_mote_${i}`;
    const ang = (i / SG_SOLAR_EMBER_COUNT) * TAU;
    mote.position.set(Math.cos(ang) * 1.8, 0.55, Math.sin(ang) * 1.8);
    ctx.ambientLayer.add(mote);
    embers.push(mote);
  }
}

function animateSolarSanctuary(
  slot: SigilFieldSlot,
  ph: SigilFieldPhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const surge = ph.surge;

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.80 + 0.16 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.76 + 0.16 * surge), 0, 0.94);

  const pBoost = 0.82 + 0.20 * surge;
  setSigilHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.68,
  );
  const sBoost = 0.80 + 0.22 * surge;
  setSigilHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.68,
  );

  // Seal layer: XZ-only scaling (strictly Y = 1.0, never < 1.0!)
  slot.sealLayer.scale.set(ph.sealScale, 1.0, ph.sealScale);
  slot.sealLayer.rotation.y = t * 0.14 + slot.phaseOffset * 0.15;

  const innerSpin = slot.parts.sgSolarInnerSpin;
  if (innerSpin) {
    innerSpin.rotation.y = -t * 0.52 - (1 - ph.deploy) * 0.95;
  }

  const spearRays = slot.parts.sgSolarSpearRays;
  if (spearRays) {
    const rayPulse = 1.0 + 0.028 * surge;
    spearRays.scale.set(rayPulse, 1.0, rayPulse);
  }

  // 4 Hovering Ember Braziers (strictly world y >= 0.24m across ALL u in [0, 1])
  const braziers = slot.partLists.sgSolarBraziers;
  const flames = slot.partLists.sgSolarBrazierFlames;
  const rings = slot.partLists.sgSolarBrazierRings;
  if (braziers) {
    const dissolveEase = smoothstep(0, 1, ph.dissolve);
    const deployRise = clamp(easeOutBack(ph.deploy, 1.45), 0, 1.09);
    const deployScale = clamp(lerp(0.34, 1.0, easeOutCubic(ph.deploy)), 0.34, 1.0);
    const pulseSettle = smoothstep(0, 0.14, ph.pulse);

    for (let i = 0; i < braziers.length; i++) {
      const brazier = braziers[i];
      const baseA = (i / SG_SOLAR_BRAZIER_COUNT) * TAU + Math.PI * 0.25;
      const orbitA =
        baseA + t * 0.42 + slot.phaseOffset * 0.25 - (1 - ph.deploy) * 0.85;

      let orbitR: number;
      let brazierY: number;
      let bScale: number;
      const bobWave = Math.sin(t * 2.25 + i * 1.5708 + slot.phaseOffset);

      if (ph.stage === 'deploy') {
        orbitR = lerp(1.48, 2.22, easeOutCubic(ph.deploy));
        brazierY = Math.max(0.26, lerp(0.26, 0.72, deployRise));
        bScale = deployScale * (0.94 + 0.08 * ph.pylonRise);
      } else if (ph.stage === 'pulse') {
        orbitR = 2.22 + 0.05 * Math.sin(t * 1.4 + i * 1.5708);
        const targetY = lerp(0.72, 0.75, pulseSettle) + 0.095 * bobWave;
        brazierY = clamp(targetY, 0.65, 0.85);
        bScale = 1.0 + 0.025 * Math.sin(t * 2.9 + i * 1.3);
      } else {
        orbitR = lerp(2.22, 2.46, dissolveEase);
        const startY = clamp(0.75 + 0.095 * bobWave, 0.65, 0.85);
        brazierY = lerp(startY, 1.42, dissolveEase);
        bScale = lerp(1.0, 0.14, dissolveEase);
      }

      brazier.position.set(
        Math.cos(orbitA) * orbitR,
        brazierY,
        Math.sin(orbitA) * orbitR,
      );
      brazier.scale.set(bScale, bScale, bScale);
      // Keep tilt tiny and gated by deploy so lowest finial vertex stays strictly >= 0.25m
      brazier.rotation.set(
        0.025 * ph.deploy * Math.cos(t * 1.6 + i),
        -orbitA,
        0.030 * ph.deploy * Math.sin(t * 1.8 + i),
      );

      if (flames && i < flames.length) {
        const flame = flames[i];
        const flicker =
          0.96 +
          0.16 * Math.sin(t * 8.4 + i * 2.1 + slot.phaseOffset) +
          0.09 * Math.sin(t * 13.7 + i * 3.7);
        const fXz = 0.92 + 0.10 * Math.cos(t * 7.2 + i * 1.9);
        flame.scale.set(fXz, clamp(flicker * (0.86 + 0.22 * surge), 0.72, 1.34), fXz);
        flame.rotation.y = t * 1.95 + i * 1.5;
      }

      if (rings && i < rings.length) {
        const ring = rings[i];
        ring.rotation.set(
          0.16 * Math.sin(t * 1.55 + i * 1.4),
          -t * 1.65 + i * 0.9,
          0.14 * Math.cos(t * 1.35 + i * 1.1),
        );
      }
    }
  }

  // 12 Rising Helical Diamond Ember Motes (y = 0.22..2.08m)
  const embers = slot.partLists.sgSolarEmbers;
  if (embers) {
    const rScale = clamp(ph.sealScale, 0.45, 1.15);
    for (let i = 0; i < embers.length; i++) {
      const mote = embers[i];
      const speed = 0.20 + (i % 4) * 0.045;
      const rawPhase = t * speed + i * 0.083333 + slot.phaseOffset * 0.11;
      const cycle = rawPhase - Math.floor(rawPhase);
      const h = lerp(0.22, 2.08, cycle);
      const r =
        (1.12 + (i % 5) * 0.34 + 0.16 * Math.sin(cycle * TAU + i)) * rScale;
      const ang =
        (i / SG_SOLAR_EMBER_COUNT) * TAU +
        t * (0.52 + (i % 3) * 0.13) +
        cycle * 2.1;

      mote.position.set(Math.cos(ang) * r, h, Math.sin(ang) * r);
      mote.rotation.set(
        t * 1.35 + i * 0.8,
        t * 2.10 + i * 1.2,
        t * 0.90 + i * 0.5,
      );
      const env = Math.sin(cycle * Math.PI);
      const ms = Math.max(0.001, (0.68 + 0.42 * (i % 3) * 0.5) * env * vis);
      mote.scale.set(ms, ms * 1.15, ms);
    }
  }
}

// ============================================================================
// Glacial Permafrost Field Builders & Zero-Allocation Animator
// ============================================================================

function sgBuildGlacialSpireGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  // 1.55m tall 6-sided asymmetric beveled glacial crystal spire tilted ~20 deg outward (+X)
  // via progressive xOffset while keeping its grounded base flush at localY = 0.0!
  const rings: SigilLoftRing[] = [
    { y: 0.00, rx: 0.230, rz: 0.200, xOffset: 0.000, ridgeAmp: 0.08, ridgeFreq: 3 },
    { y: 0.19, rx: 0.248, rz: 0.215, xOffset: 0.068, ridgeAmp: 0.12, ridgeFreq: 3, frontCrest: 0.036 },
    { y: 0.52, rx: 0.212, rz: 0.180, xOffset: 0.188, ridgeAmp: 0.14, ridgeFreq: 3, twist: 0.08 },
    { y: 0.92, rx: 0.158, rz: 0.130, xOffset: 0.332, ridgeAmp: 0.13, ridgeFreq: 3, twist: 0.14 },
    { y: 1.28, rx: 0.094, rz: 0.074, xOffset: 0.462, ridgeAmp: 0.10, ridgeFreq: 3, twist: 0.18 },
    { y: 1.48, rx: 0.032, rz: 0.024, xOffset: 0.535, ridgeAmp: 0.05, ridgeFreq: 3, twist: 0.20 },
    { y: 1.55, rx: 0.004, rz: 0.004, xOffset: 0.562, twist: 0.20 },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 6, SG_GLACIAL_SPIRE_SHADE.baseHex, SG_GLACIAL_SPIRE_SHADE.rimHex, {
      capTop: true,
      capBottom: true,
      aoStrength: SG_GLACIAL_SPIRE_SHADE.aoStrength,
      metallicSpec: SG_GLACIAL_SPIRE_SHADE.metallicSpec,
    }),
  );
}

function sgBuildGlacialMantleGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  const rings: SigilLoftRing[] = [
    { y: 0.03, rx: 0.268, rz: 0.238, xOffset: 0.010, ridgeAmp: 0.08, ridgeFreq: 3 },
    { y: 0.28, rx: 0.282, rz: 0.248, xOffset: 0.100, ridgeAmp: 0.11, ridgeFreq: 3 },
    { y: 0.72, rx: 0.230, rz: 0.198, xOffset: 0.260, ridgeAmp: 0.12, ridgeFreq: 3, twist: 0.10 },
    { y: 1.18, rx: 0.148, rz: 0.122, xOffset: 0.426, ridgeAmp: 0.09, ridgeFreq: 3, twist: 0.16 },
    { y: 1.50, rx: 0.048, rz: 0.038, xOffset: 0.542, twist: 0.20 },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 6, 0x2266aa, 0x86d8ff, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
}

function sgBuildGlacialVeinGeo(ctx: SigilFieldBuildCtx): THREE.BufferGeometry {
  // Razor-thin glowing cyan inner frost-vein ridge climbing the inward face of the spire
  const pts: (readonly [number, number, number])[] = [
    [-0.175, 0.040, 0.000],
    [-0.125, 0.260, 0.014],
    [0.010, 0.580, -0.012],
    [0.185, 0.940, 0.010],
    [0.365, 1.280, -0.006],
    [0.515, 1.495, 0.000],
  ];
  const radii: number[] = [0.020, 0.026, 0.024, 0.018, 0.012, 0.005];
  return ctx.trackGeo(
    buildSigilArcTubeGeo(pts, radii, 4, {
      aspect: 0.48,
      capEnds: true,
    }),
  );
}

function sgBuildGlacialCollarToothGeo(
  ctx: SigilFieldBuildCtx,
  height: number,
  xTip: number,
  zBase: number,
  zTip: number,
  baseR: number,
): THREE.BufferGeometry {
  const rings: SigilLoftRing[] = [
    { y: 0.00, rx: baseR, rz: baseR * 0.88, xOffset: 0.0, zOffset: zBase, ridgeAmp: 0.08, ridgeFreq: 5 },
    {
      y: height * 0.34,
      rx: baseR * 0.92,
      rz: baseR * 0.80,
      xOffset: xTip * 0.32,
      zOffset: lerp(zBase, zTip, 0.34),
      ridgeAmp: 0.12,
      ridgeFreq: 5,
    },
    {
      y: height * 0.72,
      rx: baseR * 0.54,
      rz: baseR * 0.46,
      xOffset: xTip * 0.72,
      zOffset: lerp(zBase, zTip, 0.72),
      ridgeAmp: 0.10,
      ridgeFreq: 5,
    },
    { y: height, rx: 0.004, rz: 0.004, xOffset: xTip, zOffset: zTip },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 5, SG_GLACIAL_DEEP_ICE_SHADE.baseHex, SG_GLACIAL_SPIRE_SHADE.rimHex, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.30,
      metallicSpec: 0.46,
    }),
  );
}

function sgBuildGlacialShardGeo(
  ctx: SigilFieldBuildCtx,
  shaded: boolean,
): THREE.BufferGeometry {
  const rings: SigilLoftRing[] = [
    { y: -0.088, rx: 0.002, rz: 0.002 },
    { y: -0.032, rx: 0.030, rz: 0.019, ridgeAmp: 0.08, ridgeFreq: 5 },
    { y: 0.012, rx: 0.040, rz: 0.025, ridgeAmp: 0.10, ridgeFreq: 5 },
    { y: 0.052, rx: 0.024, rz: 0.016, ridgeAmp: 0.08, ridgeFreq: 5 },
    { y: 0.102, rx: 0.002, rz: 0.002 },
  ];
  return ctx.trackGeo(
    buildSigilLoftGeo(rings, 5, SG_GLACIAL_SHARD_SHADE.baseHex, SG_GLACIAL_SHARD_SHADE.rimHex, {
      capTop: true,
      capBottom: true,
      bakeColor: shaded,
      aoStrength: SG_GLACIAL_SHARD_SHADE.aoStrength,
      metallicSpec: SG_GLACIAL_SHARD_SHADE.metallicSpec,
    }),
  );
}

function buildGlacialPermafrostSlot(ctx: SigilFieldBuildCtx): void {
  // ---- 1. sealLayer (strictly y >= 0.016, NEVER scaled Y < 1.0) ----
  const abyssDiscGeo = ctx.trackGeo(buildSigilDiscGeo(1.88, 6, 0.016, 0.004, 4));
  const abyssDisc = new THREE.Mesh(abyssDiscGeo, ctx.auraMat);
  abyssDisc.name = 'sg_glacial_abyss_disc';
  ctx.sealLayer.add(abyssDisc);

  const coreHexGeo = ctx.trackGeo(buildSigilDiscGeo(0.68, 6, 0.019, 0.004, 3));
  const coreHex = new THREE.Mesh(coreHexGeo, ctx.darkCoreMat);
  coreHex.name = 'sg_glacial_core_hex';
  ctx.sealLayer.add(coreHex);

  const outerFrameGeo = ctx.trackGeo(
    buildSigilRingGeo(1.94, 2.66, 0.026, 6, {
      yBase: 0.017,
      bevelRatio: 0.18,
      shade: SG_GLACIAL_SAPPHIRE_SHADE,
    }),
  );
  const outerFrame = new THREE.Mesh(outerFrameGeo, ctx.shadedMat);
  outerFrame.name = 'sg_glacial_outer_hex_frame';
  ctx.sealLayer.add(outerFrame);

  const outerFlangeGeo = ctx.trackGeo(
    buildSigilRingGeo(2.56, 2.75, 0.014, 6, {
      yBase: 0.016,
      bevelRatio: 0.22,
      shade: SG_GLACIAL_DEEP_ICE_SHADE,
    }),
  );
  const outerFlange = new THREE.Mesh(outerFlangeGeo, ctx.shadedMat);
  outerFlange.name = 'sg_glacial_outer_hex_flange';
  ctx.sealLayer.add(outerFlange);

  const runeGrooveGeo = ctx.trackGeo(
    buildSigilRingGeo(1.84, 1.94, 0.010, 6, { yBase: 0.022 }),
  );
  const runeGroove = new THREE.Mesh(runeGrooveGeo, ctx.primaryMat);
  runeGroove.name = 'sg_glacial_rune_groove_ring';
  ctx.sealLayer.add(runeGroove);

  const outerVeinGeo = ctx.trackGeo(
    buildSigilRingGeo(2.26, 2.34, 0.007, 6, { yBase: 0.038 }),
  );
  const outerVein = new THREE.Mesh(outerVeinGeo, ctx.secondaryMat);
  outerVein.name = 'sg_glacial_outer_vein_ring';
  ctx.sealLayer.add(outerVein);

  // 6 sculpted chamfered frost corner-spurs jutting from hexagon vertices
  const cornerSpurGeo = ctx.trackGeo(
    buildSigilFinGeo(0.56, 0.145, 0.012, 5, {
      archY: 0.010,
      taperStart: 0.28,
      shade: SG_GLACIAL_SAPPHIRE_SHADE,
    }),
  );
  for (let k = 0; k < SG_GLACIAL_FANG_COUNT; k++) {
    const a = (k / SG_GLACIAL_FANG_COUNT) * TAU;
    const spur = new THREE.Mesh(cornerSpurGeo, ctx.shadedMat);
    spur.name = `sg_glacial_corner_spur_${k}`;
    spur.position.set(Math.cos(a) * 2.46, 0.032, Math.sin(a) * 2.46);
    spur.rotation.y = -a;
    ctx.sealLayer.add(spur);
  }

  // Rotating inner snowflake runic ring (parts.sgGlacialSnowflake)
  const snowflake = new THREE.Group();
  snowflake.name = 'sg_glacial_snowflake_grp';
  ctx.sealLayer.add(snowflake);
  ctx.parts.sgGlacialSnowflake = snowflake;

  const snowBezelGeo = ctx.trackGeo(
    buildSigilRingGeo(0.92, 1.12, 0.014, 6, {
      yBase: 0.021,
      bevelRatio: 0.20,
      shade: SG_GLACIAL_SPIRE_SHADE,
    }),
  );
  const snowBezel = new THREE.Mesh(snowBezelGeo, ctx.shadedMat);
  snowBezel.name = 'sg_glacial_snowflake_bezel';
  snowflake.add(snowBezel);

  const snowGlowGeo = ctx.trackGeo(
    buildSigilRingGeo(0.98, 1.05, 0.006, 6, { yBase: 0.032 }),
  );
  const snowGlow = new THREE.Mesh(snowGlowGeo, ctx.primaryMat);
  snowGlow.name = 'sg_glacial_snowflake_glow_ring';
  snowflake.add(snowGlow);

  const snowHubGeo = ctx.trackGeo(
    buildSigilRingGeo(0.24, 0.42, 0.012, 6, {
      yBase: 0.024,
      bevelRatio: 0.24,
      shade: SG_GLACIAL_SHARD_SHADE,
    }),
  );
  const snowHub = new THREE.Mesh(snowHubGeo, ctx.shadedMat);
  snowHub.name = 'sg_glacial_snowflake_hub';
  snowflake.add(snowHub);

  // 6 crystalline snowflake branches with angled lateral ice-barbs (ZERO grid/fishnet)
  const branchSpineGeo = ctx.trackGeo(
    buildSigilFinGeo(1.46, 0.084, 0.010, 6, {
      archY: 0.010,
      taperStart: 0.34,
      shade: SG_GLACIAL_SHARD_SHADE,
    }),
  );
  const branchVeinGeo = ctx.trackGeo(
    buildSigilFinGeo(1.34, 0.028, 0.006, 5, {
      archY: 0.011,
      taperStart: 0.30,
    }),
  );
  const innerBarbGeo = ctx.trackGeo(
    buildSigilFinGeo(0.42, 0.044, 0.007, 4, {
      archY: 0.006,
      taperStart: 0.28,
      shade: SG_GLACIAL_SAPPHIRE_SHADE,
    }),
  );
  const outerBarbGeo = ctx.trackGeo(
    buildSigilFinGeo(0.35, 0.036, 0.006, 4, {
      archY: 0.006,
      taperStart: 0.25,
    }),
  );

  for (let k = 0; k < SG_GLACIAL_FANG_COUNT; k++) {
    const a = (k / SG_GLACIAL_FANG_COUNT) * TAU;
    const branch = new THREE.Group();
    branch.name = `sg_glacial_snow_branch_${k}`;
    branch.rotation.y = -a;
    snowflake.add(branch);

    const spine = new THREE.Mesh(branchSpineGeo, ctx.shadedMat);
    spine.name = `sg_glacial_snow_spine_${k}`;
    spine.position.set(0.32, 0.035, 0);
    branch.add(spine);

    const vein = new THREE.Mesh(branchVeinGeo, ctx.primaryMat);
    vein.name = `sg_glacial_snow_vein_${k}`;
    vein.position.set(0.36, 0.043, 0);
    branch.add(vein);

    const barbInL = new THREE.Mesh(innerBarbGeo, ctx.shadedMat);
    barbInL.name = `sg_glacial_snow_barbInL_${k}`;
    barbInL.position.set(0.82, 0.036, 0.02);
    barbInL.rotation.y = -0.84;
    branch.add(barbInL);

    const barbInR = new THREE.Mesh(innerBarbGeo, ctx.shadedMat);
    barbInR.name = `sg_glacial_snow_barbInR_${k}`;
    barbInR.position.set(0.82, 0.036, -0.02);
    barbInR.rotation.y = 0.84;
    branch.add(barbInR);

    const barbOutL = new THREE.Mesh(outerBarbGeo, ctx.secondaryMat);
    barbOutL.name = `sg_glacial_snow_barbOutL_${k}`;
    barbOutL.position.set(1.24, 0.038, 0.015);
    barbOutL.rotation.y = -0.76;
    branch.add(barbOutL);

    const barbOutR = new THREE.Mesh(outerBarbGeo, ctx.secondaryMat);
    barbOutR.name = `sg_glacial_snow_barbOutR_${k}`;
    barbOutR.position.set(1.24, 0.038, -0.015);
    barbOutR.rotation.y = 0.76;
    branch.add(barbOutR);
  }

  // ---- 2. pylonLayer — 6 Emergent Perimeter Beveled Ice-Obelisk Fangs (minY >= 0.015m) ----
  const spireGeo = sgBuildGlacialSpireGeo(ctx);
  const mantleGeo = sgBuildGlacialMantleGeo(ctx);
  const veinGeo = sgBuildGlacialVeinGeo(ctx);
  const toothLGeo = sgBuildGlacialCollarToothGeo(ctx, 0.62, 0.25, 0.14, 0.34, 0.095);
  const toothRGeo = sgBuildGlacialCollarToothGeo(ctx, 0.54, 0.21, -0.14, -0.32, 0.088);
  const toothInGeo = sgBuildGlacialCollarToothGeo(ctx, 0.38, -0.18, 0.03, 0.05, 0.074);

  const fangs: THREE.Object3D[] = [];
  const mantles: THREE.Object3D[] = [];
  ctx.partLists.sgGlacialFangs = fangs;
  ctx.partLists.sgGlacialMantles = mantles;

  for (let k = 0; k < SG_GLACIAL_FANG_COUNT; k++) {
    const a = (k / SG_GLACIAL_FANG_COUNT) * TAU;
    const fang = new THREE.Group();
    fang.name = `sg_glacial_fang_${k}`;
    fang.position.set(Math.cos(a) * 2.38, 0.022, Math.sin(a) * 2.38);
    fang.rotation.y = -a;
    ctx.pylonLayer.add(fang);
    fangs.push(fang);

    const spire = new THREE.Mesh(spireGeo, ctx.shadedMat);
    spire.name = `sg_glacial_fang_spire_${k}`;
    fang.add(spire);

    const mantle = new THREE.Mesh(mantleGeo, ctx.auraMat);
    mantle.name = `sg_glacial_fang_mantle_${k}`;
    fang.add(mantle);
    mantles.push(mantle);

    const vein = new THREE.Mesh(veinGeo, ctx.primaryMat);
    vein.name = `sg_glacial_fang_vein_${k}`;
    fang.add(vein);

    const toothL = new THREE.Mesh(toothLGeo, ctx.shadedMat);
    toothL.name = `sg_glacial_fang_toothL_${k}`;
    fang.add(toothL);

    const toothR = new THREE.Mesh(toothRGeo, ctx.shadedMat);
    toothR.name = `sg_glacial_fang_toothR_${k}`;
    fang.add(toothR);

    const toothIn = new THREE.Mesh(toothInGeo, ctx.shadedMat);
    toothIn.name = `sg_glacial_fang_toothIn_${k}`;
    fang.add(toothIn);
  }

  // ---- 3. ambientLayer — 12 Drifting Faceted Sapphire Diamond-Dust Shards ----
  const shardShadedGeo = sgBuildGlacialShardGeo(ctx, true);
  const shardGlowGeo = sgBuildGlacialShardGeo(ctx, false);
  const shards: THREE.Object3D[] = [];
  ctx.partLists.sgGlacialShards = shards;

  for (let i = 0; i < SG_GLACIAL_SHARD_COUNT; i++) {
    const mod = i % 3;
    const shard = new THREE.Mesh(
      mod === 0 ? shardShadedGeo : shardGlowGeo,
      mod === 0 ? ctx.shadedMat : mod === 1 ? ctx.primaryMat : ctx.secondaryMat,
    );
    shard.name = `sg_glacial_shard_${i}`;
    const ang = (i / SG_GLACIAL_SHARD_COUNT) * TAU;
    shard.position.set(Math.cos(ang) * 1.65, 0.85, Math.sin(ang) * 1.65);
    ctx.ambientLayer.add(shard);
    shards.push(shard);
  }
}

function animateGlacialPermafrost(
  slot: SigilFieldSlot,
  ph: SigilFieldPhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const surge = ph.surge;

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.80 + 0.16 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.76 + 0.16 * surge), 0, 0.94);

  const pBoost = 0.82 + 0.19 * surge;
  setSigilHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.68,
  );
  const sBoost = 0.80 + 0.21 * surge;
  setSigilHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.68,
  );

  // Seal layer: XZ-only scaling (strictly Y = 1.0, never < 1.0!)
  slot.sealLayer.scale.set(ph.sealScale, 1.0, ph.sealScale);
  slot.sealLayer.rotation.y = 0.04 * Math.sin(t * 0.55 + slot.phaseOffset);

  const snowflake = slot.parts.sgGlacialSnowflake;
  if (snowflake) {
    snowflake.rotation.y =
      t * 0.44 - (1 - ph.deploy) * 1.10 + slot.phaseOffset * 0.2;
  }

  // 6 Emergent Beveled Ice-Obelisk Fangs (strictly minY >= 0.015m across ALL u in [0, 1])
  const fangs = slot.partLists.sgGlacialFangs;
  const mantles = slot.partLists.sgGlacialMantles;
  if (fangs) {
    const dissolveEase = smoothstep(0, 1, ph.dissolve);
    const deployRadius = lerp(1.96, 2.38, easeOutCubic(ph.deploy));
    const anchorR =
      ph.stage === 'dissolve'
        ? lerp(2.38, 1.56, dissolveEase)
        : ph.stage === 'deploy'
          ? deployRadius
          : 2.38;

    for (let k = 0; k < fangs.length; k++) {
      const fang = fangs[k];
      const a = (k / SG_GLACIAL_FANG_COUNT) * TAU;
      let sY: number;
      let sXZ: number;

      if (ph.stage === 'deploy') {
        const stagger = k * 0.045;
        const localD = clamp((ph.deploy - stagger) / Math.max(0.2, 1 - stagger), 0, 1);
        sY = clamp(lerp(0.08, 1.0, easeOutBack(localD, 1.65)), 0.08, 1.14);
        sXZ = clamp(lerp(0.45, 1.0, easeOutCubic(localD)), 0.45, 1.04);
      } else if (ph.stage === 'pulse') {
        sY = clamp(
          ph.pylonRise + 0.026 * Math.sin(t * 2.35 + k * 1.0472 + slot.phaseOffset),
          0.90,
          1.12,
        );
        sXZ = 1.0 + 0.016 * Math.cos(t * 2.0 + k * 1.0472 + slot.phaseOffset);
      } else {
        sY = lerp(1.0, 0.10, dissolveEase);
        sXZ = lerp(1.0, 0.36, dissolveEase);
      }

      fang.position.set(Math.cos(a) * anchorR, 0.022, Math.sin(a) * anchorR);
      fang.rotation.set(0, -a, 0);
      fang.scale.set(sXZ, sY, sXZ);

      if (mantles && k < mantles.length) {
        const mantle = mantles[k];
        const mPulse = 1.0 + 0.042 * Math.sin(t * 3.1 + k * 1.1 + slot.phaseOffset);
        mantle.scale.set(mPulse, 1.0, mPulse);
      }
    }
  }

  // 12 Drifting Faceted Sapphire Diamond-Dust Shards (y = 0.25..1.85m)
  const shards = slot.partLists.sgGlacialShards;
  if (shards) {
    const rScale = clamp(ph.sealScale, 0.42, 1.12);
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const dir = i % 2 === 0 ? 1 : -0.75;
      const orbitA =
        (i / SG_GLACIAL_SHARD_COUNT) * TAU +
        t * (0.36 + (i % 3) * 0.095) * dir +
        slot.phaseOffset * 0.2;
      const baseFrac = (i * 0.273) % 1;
      const baseH = 0.36 + baseFrac * 1.32;
      const h = clamp(baseH + 0.14 * Math.sin(t * 1.65 + i * 1.25), 0.28, 1.84);
      const r =
        (1.04 + (i % 4) * 0.46 + 0.14 * Math.cos(t * 1.3 + i * 0.9)) * rScale;

      shard.position.set(Math.cos(orbitA) * r, h, Math.sin(orbitA) * r);
      shard.rotation.set(
        t * 0.92 + i * 0.72,
        t * 1.32 + i * 1.14,
        t * 0.64 + i * 0.52,
      );
      const glint = 0.76 + 0.28 * Math.sin(t * 2.8 + i * 1.7 + slot.phaseOffset);
      const ss = Math.max(0.001, glint * vis);
      shard.scale.set(ss, ss, ss);
    }
  }
}

// ============================================================================
// Subagent 2 Splice Fragment: Tempest Conduit Grid & Nightlord Eclipse Mire
// ============================================================================

const TN_TEMPEST_PYLON_RADIUS = 2.48;
const TN_TEMPEST_PYLON_BASE_Y = 0.018;
const TN_TEMPEST_LANTERN_LOCAL_Y = 1.54;
const TN_TEMPEST_PYLON_ANGLES: readonly number[] = [0, TAU / 3, (TAU * 2) / 3];

interface TnWindSpec {
  readonly baseAngle: number;
  readonly radius: number;
  readonly baseY: number;
  readonly speed: number;
  readonly bobAmp: number;
  readonly bobFreq: number;
  readonly phase: number;
  readonly tiltZ: number;
}

const TN_TEMPEST_WINDS: readonly TnWindSpec[] = [
  { baseAngle: 0.20, radius: 1.12, baseY: 0.36, speed: 1.85, bobAmp: 0.06, bobFreq: 2.6, phase: 0.0, tiltZ: 0.14 },
  { baseAngle: 1.25, radius: 1.48, baseY: 0.58, speed: 1.52, bobAmp: 0.08, bobFreq: 2.1, phase: 1.1, tiltZ: -0.12 },
  { baseAngle: 2.30, radius: 1.82, baseY: 0.84, speed: 1.28, bobAmp: 0.09, bobFreq: 1.9, phase: 2.2, tiltZ: 0.16 },
  { baseAngle: 3.35, radius: 1.24, baseY: 1.06, speed: 1.72, bobAmp: 0.07, bobFreq: 2.4, phase: 3.3, tiltZ: -0.15 },
  { baseAngle: 4.42, radius: 1.66, baseY: 0.70, speed: 1.40, bobAmp: 0.08, bobFreq: 2.2, phase: 4.4, tiltZ: 0.11 },
  { baseAngle: 5.48, radius: 2.02, baseY: 1.26, speed: 1.15, bobAmp: 0.09, bobFreq: 1.7, phase: 5.5, tiltZ: -0.13 },
];

const TN_NIGHTLORD_TOOTH_COUNT = 6;
const TN_NIGHTLORD_TOOTH_RADIUS = 2.42;
const TN_NIGHTLORD_TOOTH_BASE_Y = 0.024;
const TN_NIGHTLORD_TOOTH_HEIGHTS: readonly number[] = [1.75, 1.42, 1.75, 1.42, 1.75, 1.42];
const TN_NIGHTLORD_TOOTH_CANTS: readonly number[] = [0.295, 0.255, 0.295, 0.255, 0.295, 0.255];

interface TnAshSpec {
  readonly baseAngle: number;
  readonly radius: number;
  readonly baseY: number;
  readonly speed: number;
  readonly bobAmp: number;
  readonly bobFreq: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly phase: number;
  readonly scale: number;
}

const TN_NIGHTLORD_ASH: readonly TnAshSpec[] = [
  { baseAngle: 0.15, radius: 0.92, baseY: 0.34, speed: -0.62, bobAmp: 0.06, bobFreq: 1.5, spinX: 0.9, spinY: 1.3, phase: 0.0, scale: 0.92 },
  { baseAngle: 0.68, radius: 1.36, baseY: 0.62, speed: -0.48, bobAmp: 0.08, bobFreq: 1.3, spinX: -0.8, spinY: 1.1, phase: 0.7, scale: 1.08 },
  { baseAngle: 1.22, radius: 1.78, baseY: 0.96, speed: -0.40, bobAmp: 0.09, bobFreq: 1.1, spinX: 1.1, spinY: -0.9, phase: 1.4, scale: 1.14 },
  { baseAngle: 1.76, radius: 2.18, baseY: 1.32, speed: -0.34, bobAmp: 0.10, bobFreq: 1.4, spinX: -1.0, spinY: 1.2, phase: 2.1, scale: 0.86 },
  { baseAngle: 2.30, radius: 1.10, baseY: 1.64, speed: -0.56, bobAmp: 0.08, bobFreq: 1.6, spinX: 0.7, spinY: -1.4, phase: 2.8, scale: 1.00 },
  { baseAngle: 2.84, radius: 1.56, baseY: 0.44, speed: -0.45, bobAmp: 0.07, bobFreq: 1.2, spinX: -1.2, spinY: 0.8, phase: 3.5, scale: 0.94 },
  { baseAngle: 3.38, radius: 1.98, baseY: 1.14, speed: -0.37, bobAmp: 0.09, bobFreq: 1.5, spinX: 0.85, spinY: 1.05, phase: 4.2, scale: 1.18 },
  { baseAngle: 3.92, radius: 2.32, baseY: 1.78, speed: -0.31, bobAmp: 0.10, bobFreq: 1.1, spinX: -0.9, spinY: -1.1, phase: 4.9, scale: 0.88 },
  { baseAngle: 4.46, radius: 1.24, baseY: 0.80, speed: -0.52, bobAmp: 0.08, bobFreq: 1.4, spinX: 1.15, spinY: 0.95, phase: 5.6, scale: 1.04 },
  { baseAngle: 5.00, radius: 1.68, baseY: 1.48, speed: -0.42, bobAmp: 0.09, bobFreq: 1.3, spinX: -0.75, spinY: 1.35, phase: 6.3, scale: 0.96 },
  { baseAngle: 5.54, radius: 2.08, baseY: 0.54, speed: -0.36, bobAmp: 0.07, bobFreq: 1.6, spinX: 0.95, spinY: -0.85, phase: 7.0, scale: 1.12 },
  { baseAngle: 6.02, radius: 1.44, baseY: 1.88, speed: -0.46, bobAmp: 0.08, bobFreq: 1.2, spinX: -1.1, spinY: 1.0, phase: 7.7, scale: 0.84 },
];

/**
 * Generates an organic non-uniformly spaced 3D lightning chord between `p0` and `p1`
 * (relative to the arc rack height `y = 0`). Uses multi-octave non-harmonic Brownian-like
 * perturbations and clustered micro-kinks — strictly zero uniform alternating zigzags.
 */
function tnBuildOrganicBoltPath(
  p0: readonly [number, number, number],
  p1: readonly [number, number, number],
  seed: number,
  pointCount: number,
): {
  readonly mainPts: [number, number, number][];
  readonly mainRadii: number[];
  readonly corePts: [number, number, number][];
  readonly coreRadii: number[];
  readonly forkPts: [number, number, number][];
  readonly forkRadii: number[];
} {
  const n = Math.max(14, pointCount);
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const horizLen = Math.max(1e-4, Math.hypot(dx, dz));
  // Horizontal perpendicular to chord
  const px = -dz / horizLen;
  const pz = dx / horizLen;

  // Non-uniform parametric steps (clustered irregular lengths, strictly increasing)
  const ts: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      ts.push(0);
    } else if (i === n - 1) {
      ts.push(1);
    } else {
      const baseT = i / (n - 1);
      const jitter =
        0.024 * Math.sin(i * 2.37 + seed * 1.91) +
        0.013 * Math.cos(i * 4.13 - seed * 2.77);
      const prevT = ts[i - 1];
      const clampedT = clamp(baseT + jitter, prevT + 0.025, 1 - (n - 1 - i) * 0.025);
      ts.push(clampedT);
    }
  }

  const mainPts: [number, number, number][] = [];
  const mainRadii: number[] = [];
  const corePts: [number, number, number][] = [];
  const coreRadii: number[] = [];

  for (let i = 0; i < n; i++) {
    const f = ts[i];
    const env = Math.pow(Math.sin(f * Math.PI), 0.76);

    // Multi-octave asymmetric harmonic drift + clustered micro-kinks
    const macroSweep =
      0.24 * Math.sin(f * Math.PI * 1.28 + seed * 1.73) +
      0.13 * Math.cos(f * Math.PI * 2.11 - seed * 0.94);
    const midDrift =
      0.115 * Math.sin(f * 7.45 + seed * 3.17) * (0.55 + 0.45 * Math.cos(f * 3.12 - seed * 1.4));
    const microCluster =
      0.068 * Math.sin(f * 16.8 + seed * 5.29) * Math.pow(0.5 + 0.5 * Math.sin(f * 4.7 + seed * 2.1), 1.4);
    const lateral = (macroSweep + midDrift + microCluster) * env;

    // Asymmetric electromagnetic arch & vertical wander (strictly >= -0.16 local)
    const archY =
      (0.15 * Math.sin(f * Math.PI) +
        0.10 * Math.sin(f * 5.8 + seed * 2.63) +
        0.055 * Math.cos(f * 12.9 - seed * 4.11)) *
      env;
    const yOff = Math.max(-0.15, archY);

    const mx = p0[0] + dx * f + px * lateral;
    const my = p0[1] + dy * f + yOff;
    const mz = p0[2] + dz * f + pz * lateral;
    mainPts.push([mx, my, mz]);

    // Pulsing variable bolt thickness along the span
    const rPulse = 0.72 + 0.48 * Math.sin(f * Math.PI) + 0.22 * Math.sin(f * 9.3 + seed * 1.8);
    const mainR = clamp(0.015 + 0.019 * rPulse * (0.42 + 0.58 * env), 0.010, 0.036);
    mainRadii.push(mainR);

    // Tighter offset dark-indigo core filament for dramatic contrast
    const coreLat = lateral * 0.92 + 0.014 * Math.sin(f * 11.1 + seed) * env;
    corePts.push([
      p0[0] + dx * f + px * coreLat,
      Math.max(-0.16, my - 0.010 * env),
      p0[2] + dz * f + pz * coreLat,
    ]);
    coreRadii.push(clamp(mainR * 0.52, 0.006, 0.018));
  }

  // Secondary forked gold sub-arc peeling organically off an interior node
  const forkStartIdx = clamp(Math.floor(n * (0.28 + 0.14 * (0.5 + 0.5 * Math.sin(seed * 3.7)))), 3, n - 6);
  const forkEndIdx = clamp(forkStartIdx + Math.floor(n * 0.42), forkStartIdx + 4, n - 2);
  const forkSegs = 8;
  const fStart = mainPts[forkStartIdx];
  const fEnd = mainPts[forkEndIdx];
  const forkSide = Math.sin(seed * 4.31) >= 0 ? 1 : -1;

  const forkPts: [number, number, number][] = [];
  const forkRadii: number[] = [];
  for (let j = 0; j < forkSegs; j++) {
    const g = j / (forkSegs - 1);
    const fEnv = Math.sin(g * Math.PI);
    const peelOut =
      forkSide *
      (0.20 * fEnv + 0.075 * Math.sin(g * 8.6 + seed * 2.9) * fEnv);
    const liftY =
      (0.14 * fEnv + 0.065 * Math.cos(g * 10.4 - seed * 1.7) * fEnv);
    forkPts.push([
      lerp(fStart[0], fEnd[0], g) + px * peelOut,
      Math.max(-0.15, lerp(fStart[1], fEnd[1], g) + liftY),
      lerp(fStart[2], fEnd[2], g) + pz * peelOut,
    ]);
    forkRadii.push(clamp(0.006 + 0.012 * (0.35 + 0.65 * fEnv), 0.005, 0.018));
  }

  return { mainPts, mainRadii, corePts, coreRadii, forkPts, forkRadii };
}

/** Builds a curved aerodynamic wind ribbon path in local space around origin. */
function tnBuildWindRibbonGeo(
  arcLen: number,
  curveRad: number,
  liftY: number,
  maxRadius: number,
): THREE.BufferGeometry {
  const segs = 9;
  const pts: [number, number, number][] = [];
  const rads: number[] = [];
  for (let i = 0; i < segs; i++) {
    const f = i / (segs - 1);
    const a = (f - 0.5) * arcLen;
    const x = Math.sin(a) * curveRad;
    const z = (Math.cos(a) - 1) * curveRad;
    const y = liftY * (f - 0.5) + 0.045 * Math.sin(f * Math.PI);
    pts.push([x, y, z]);
    const env = Math.sin(f * Math.PI);
    rads.push(clamp(0.004 + maxRadius * Math.pow(env, 0.72), 0.004, maxRadius + 0.004));
  }
  return buildSigilArcTubeGeo(pts, rads, 4, { aspect: 2.5 });
}

// ============================================================================
// Archetype 3: Tempest Conduit Grid (tempest_conduit_grid)
// ============================================================================

function buildTempestConduitSlot(ctx: SigilFieldBuildCtx): void {
  const { sealLayer, pylonLayer, ambientLayer, shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat, trackGeo } = ctx;

  // --------------------------------------------------------------------------
  // 1. Seal Layer (strictly y >= 0.016, never compressed below Y = 1.0)
  // --------------------------------------------------------------------------
  const vortexDisc = new THREE.Mesh(
    trackGeo(buildSigilDiscGeo(1.75, 24, 0.016, 0.004, 4)),
    auraMat,
  );
  vortexDisc.name = 'tn_tempest_vortex_disc';
  sealLayer.add(vortexDisc);

  const outerBezel = new THREE.Mesh(
    trackGeo(
      buildSigilRingGeo(1.66, 2.04, 0.020, 12, {
        yBase: 0.017,
        bevelRatio: 0.18,
        scallopFreq: 6,
        scallopAmp: 0.032,
        shade: { baseHex: 0x38465e, rimHex: 0x8cc8f4, metallicSpec: 0.40 },
      }),
    ),
    shadedMat,
  );
  outerBezel.name = 'tn_tempest_outer_bezel';
  sealLayer.add(outerBezel);

  const bezelChargeRing = new THREE.Mesh(
    trackGeo(buildSigilRingGeo(2.04, 2.11, 0.009, 24, { yBase: 0.018 })),
    primaryMat,
  );
  bezelChargeRing.name = 'tn_tempest_bezel_charge_ring';
  sealLayer.add(bezelChargeRing);

  const innerCollar = new THREE.Mesh(
    trackGeo(buildSigilRingGeo(1.56, 1.67, 0.013, 18, { yBase: 0.018 })),
    darkCoreMat,
  );
  innerCollar.name = 'tn_tempest_inner_collar';
  sealLayer.add(innerCollar);

  const perimeterRing = new THREE.Mesh(
    trackGeo(
      buildSigilRingGeo(2.38, 2.52, 0.014, 36, {
        yBase: 0.017,
        scallopFreq: 3,
        scallopAmp: 0.055,
        innerScallopAmp: 0.035,
        shade: { baseHex: 0x2f3c54, rimHex: 0x7cb6e4, metallicSpec: 0.36 },
      }),
    ),
    shadedMat,
  );
  perimeterRing.name = 'tn_tempest_perimeter_ring';
  sealLayer.add(perimeterRing);

  // Counter-rotating inner bronze turbine ring + cyan/gold plasma arcs
  const vortexSpin = new THREE.Group();
  vortexSpin.name = 'tn_tempest_vortex_spin';
  sealLayer.add(vortexSpin);
  ctx.parts.tnTempestVortexSpin = vortexSpin;

  const turbineRing = new THREE.Mesh(
    trackGeo(
      buildSigilRingGeo(0.76, 1.02, 0.020, 12, {
        yBase: 0.020,
        scallopFreq: 6,
        scallopAmp: 0.042,
        bevelRatio: 0.20,
        shade: { baseHex: 0x624b26, rimHex: 0xdca844, metallicSpec: 0.44 },
      }),
    ),
    shadedMat,
  );
  turbineRing.name = 'tn_tempest_turbine_ring';
  vortexSpin.add(turbineRing);

  const centerEyeRing = new THREE.Mesh(
    trackGeo(buildSigilRingGeo(0.18, 0.30, 0.010, 12, { yBase: 0.022 })),
    primaryMat,
  );
  centerEyeRing.name = 'tn_tempest_center_eye';
  vortexSpin.add(centerEyeRing);

  const vaneGeo = trackGeo(
    buildSigilFinGeo(0.56, 0.058, 0.009, 5, {
      sweepZ: 0.13,
      taperStart: 0.40,
      shade: { baseHex: 0x5c4624, rimHex: 0xd8a23c, metallicSpec: 0.42 },
    }),
  );
  for (let v = 0; v < 6; v++) {
    const a = (v / 6) * TAU;
    const vane = new THREE.Mesh(vaneGeo, shadedMat);
    vane.name = `tn_tempest_turbine_vane_${v}`;
    vane.position.set(Math.cos(a) * 0.94, 0.032, Math.sin(a) * 0.94);
    vane.rotation.y = -a + 0.56;
    vortexSpin.add(vane);
  }

  for (let k = 0; k < 3; k++) {
    const baseA = TN_TEMPEST_PYLON_ANGLES[k];
    const cyanArc = new THREE.Mesh(
      trackGeo(
        buildSigilRingGeo(1.12, 1.24, 0.008, 12, {
          yBase: 0.022,
          startAngle: baseA + 0.22,
          arcAngle: TAU / 3 - 0.44,
        }),
      ),
      primaryMat,
    );
    cyanArc.name = `tn_tempest_vortex_cyan_arc_${k}`;
    vortexSpin.add(cyanArc);

    const goldArc = new THREE.Mesh(
      trackGeo(
        buildSigilRingGeo(0.48, 0.60, 0.008, 12, {
          yBase: 0.023,
          startAngle: baseA + Math.PI / 3 + 0.24,
          arcAngle: TAU / 3 - 0.48,
        }),
      ),
      secondaryMat,
    );
    goldArc.name = `tn_tempest_vortex_gold_arc_${k}`;
    vortexSpin.add(goldArc);
  }

  // 3 Grounded copper floor bus-bars + hexagonal pylon anchor pads at 0°, 120°, 240°
  const busBarGeo = trackGeo(
    buildSigilFinGeo(0.92, 0.12, 0.013, 6, {
      archY: 0.006,
      taperStart: 0.80,
      shade: { baseHex: 0x7c4a1e, rimHex: 0xe29840, metallicSpec: 0.46 },
    }),
  );
  const busCoreGeo = trackGeo(
    buildSigilFinGeo(0.84, 0.030, 0.005, 5, {
      archY: 0.007,
      taperStart: 0.78,
    }),
  );
  const pylonPadGeo = trackGeo(
    buildSigilRingGeo(0.18, 0.46, 0.022, 6, {
      yBase: 0.017,
      bevelRatio: 0.22,
      shade: { baseHex: 0x33415a, rimHex: 0x86c2ee, metallicSpec: 0.38 },
    }),
  );
  const pylonPadRimGeo = trackGeo(
    buildSigilRingGeo(0.46, 0.52, 0.008, 6, { yBase: 0.018 }),
  );

  for (let i = 0; i < 3; i++) {
    const a = TN_TEMPEST_PYLON_ANGLES[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    const busBar = new THREE.Mesh(busBarGeo, shadedMat);
    busBar.name = `tn_tempest_busbar_${i}`;
    busBar.position.set(ca * 1.56, 0.032, sa * 1.56);
    busBar.rotation.y = -a;
    sealLayer.add(busBar);

    const busCore = new THREE.Mesh(busCoreGeo, primaryMat);
    busCore.name = `tn_tempest_busbar_core_${i}`;
    busCore.position.set(ca * 1.60, 0.045, sa * 1.60);
    busCore.rotation.y = -a;
    sealLayer.add(busCore);

    const pad = new THREE.Mesh(pylonPadGeo, shadedMat);
    pad.name = `tn_tempest_pylon_pad_${i}`;
    pad.position.set(ca * TN_TEMPEST_PYLON_RADIUS, 0, sa * TN_TEMPEST_PYLON_RADIUS);
    pad.rotation.y = -a;
    sealLayer.add(pad);

    const padRim = new THREE.Mesh(pylonPadRimGeo, secondaryMat);
    padRim.name = `tn_tempest_pylon_pad_rim_${i}`;
    padRim.position.set(ca * TN_TEMPEST_PYLON_RADIUS, 0, sa * TN_TEMPEST_PYLON_RADIUS);
    padRim.rotation.y = -a;
    sealLayer.add(padRim);
  }

  // --------------------------------------------------------------------------
  // 2. Pylon Layer: 3 Sculpted Bronze-Slate Storm Conduit Pylons (120° triangle)
  // --------------------------------------------------------------------------
  const plinthRings: readonly SigilLoftRing[] = [
    { y: 0.00, rx: 0.34, ridgeAmp: 0.08, ridgeFreq: 6 },
    { y: 0.08, rx: 0.32, ridgeAmp: 0.09, ridgeFreq: 6 },
    { y: 0.14, rx: 0.27, ridgeAmp: 0.07, ridgeFreq: 6 },
    { y: 0.24, rx: 0.24, ridgeAmp: 0.08, ridgeFreq: 6 },
    { y: 0.34, rx: 0.19, ridgeAmp: 0.06, ridgeFreq: 6 },
  ];
  const plinthGeo = trackGeo(
    buildSigilLoftGeo(plinthRings, 6, 0x303e56, 0x80bce8, {
      aoStrength: 0.32,
      metallicSpec: 0.38,
    }),
  );

  const shaftRings: readonly SigilLoftRing[] = [
    { y: 0.30, rx: 0.185, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 0.52, rx: 0.155, ridgeAmp: 0.11, ridgeFreq: 6 },
    { y: 0.78, rx: 0.145, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 1.05, rx: 0.132, ridgeAmp: 0.11, ridgeFreq: 6 },
    { y: 1.30, rx: 0.125, ridgeAmp: 0.09, ridgeFreq: 6 },
    { y: 1.40, rx: 0.165, ridgeAmp: 0.08, ridgeFreq: 6 },
    { y: 1.45, rx: 0.145, ridgeAmp: 0.06, ridgeFreq: 6 },
  ];
  const shaftGeo = trackGeo(
    buildSigilLoftGeo(shaftRings, 6, 0x564424, 0xd4a442, {
      aoStrength: 0.28,
      metallicSpec: 0.44,
    }),
  );

  // 3 Copper/bronze coil collars at y = 0.72, 1.00, 1.28
  const coilHeights: readonly number[] = [0.72, 1.00, 1.28];
  const coilRadii: readonly number[] = [0.275, 0.250, 0.228];
  const coilGeos: THREE.BufferGeometry[] = [];
  const coilGlowGeos: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 3; c++) {
    const cy = coilHeights[c];
    const cr = coilRadii[c];
    const collarRings: readonly SigilLoftRing[] = [
      { y: cy - 0.055, rx: cr * 0.62 },
      { y: cy - 0.032, rx: cr * 0.94, ridgeAmp: 0.05, ridgeFreq: 8 },
      { y: cy, rx: cr, ridgeAmp: 0.06, ridgeFreq: 8 },
      { y: cy + 0.032, rx: cr * 0.92, ridgeAmp: 0.05, ridgeFreq: 8 },
      { y: cy + 0.055, rx: cr * 0.60 },
    ];
    coilGeos.push(
      trackGeo(
        buildSigilLoftGeo(collarRings, 8, 0x7c4a1e, 0xe29840, {
          aoStrength: 0.24,
          metallicSpec: 0.48,
        }),
      ),
    );
    const glowRings: readonly SigilLoftRing[] = [
      { y: cy - 0.012, rx: cr * 1.02 },
      { y: cy, rx: cr * 1.05 },
      { y: cy + 0.012, rx: cr * 1.02 },
    ];
    coilGlowGeos.push(
      trackGeo(
        buildSigilLoftGeo(glowRings, 8, 0xffffff, 0xffffff, {
          bakeColor: false,
          capTop: false,
          capBottom: false,
        }),
      ),
    );
  }

  // Plasma capacitor core lantern (y = 1.38..1.64)
  const lanternCageGeo = trackGeo(
    buildSigilLoftGeo(
      [
        { y: 1.38, rx: 0.145, ridgeAmp: 0.12, ridgeFreq: 6 },
        { y: 1.44, rx: 0.110, ridgeAmp: 0.16, ridgeFreq: 6 },
        { y: 1.56, rx: 0.115, ridgeAmp: 0.16, ridgeFreq: 6 },
        { y: 1.64, rx: 0.135, ridgeAmp: 0.10, ridgeFreq: 6 },
      ],
      6,
      0x182038,
      0x4060a0,
      { bakeColor: false },
    ),
  );
  const lanternCoreGeo = trackGeo(
    buildSigilLoftGeo(
      [
        { y: 1.40, rx: 0.035 },
        { y: 1.47, rx: 0.125, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 1.54, rx: 0.142, ridgeAmp: 0.10, ridgeFreq: 6 },
        { y: 1.60, rx: 0.105, ridgeAmp: 0.08, ridgeFreq: 6 },
        { y: 1.65, rx: 0.028 },
      ],
      6,
      0xffffff,
      0xffffff,
      { bakeColor: false },
    ),
  );
  const lanternAuraGeo = trackGeo(
    buildSigilLoftGeo(
      [
        { y: 1.36, rx: 0.09 },
        { y: 1.48, rx: 0.19 },
        { y: 1.56, rx: 0.20 },
        { y: 1.66, rx: 0.11 },
      ],
      8,
      0xffffff,
      0xffffff,
      { bakeColor: false, capTop: false, capBottom: false },
    ),
  );

  // Forked twin bronze lightning-rod collector tines (y = 1.58..1.98) + ionized tips
  const tineGeo = trackGeo(
    buildSigilFinGeo(0.41, 0.038, 0.018, 6, {
      archY: 0.042,
      sweepZ: 0.025,
      taperStart: 0.34,
      shade: { baseHex: 0x6a5026, rimHex: 0xdfb04a, metallicSpec: 0.48 },
    }),
  );
  const tipGeo = trackGeo(
    buildSigilLoftGeo(
      [
        { y: 0.00, rx: 0.022 },
        { y: 0.05, rx: 0.030 },
        { y: 0.16, rx: 0.005 },
      ],
      4,
      0xffffff,
      0xffffff,
      { bakeColor: false },
    ),
  );

  const pylons: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const a = TN_TEMPEST_PYLON_ANGLES[i];
    const pylon = new THREE.Group();
    pylon.name = `tn_tempest_pylon_${i}`;
    pylon.position.set(
      Math.cos(a) * TN_TEMPEST_PYLON_RADIUS,
      TN_TEMPEST_PYLON_BASE_Y,
      Math.sin(a) * TN_TEMPEST_PYLON_RADIUS,
    );
    // Point local +Z radially inward toward center
    pylon.rotation.y = -a - Math.PI / 2;

    const plinth = new THREE.Mesh(plinthGeo, shadedMat);
    plinth.name = `tn_tempest_pylon_${i}_plinth`;
    pylon.add(plinth);

    const shaft = new THREE.Mesh(shaftGeo, shadedMat);
    shaft.name = `tn_tempest_pylon_${i}_shaft`;
    pylon.add(shaft);

    for (let c = 0; c < 3; c++) {
      const collar = new THREE.Mesh(coilGeos[c], shadedMat);
      collar.name = `tn_tempest_pylon_${i}_coil_${c}`;
      pylon.add(collar);

      const glow = new THREE.Mesh(coilGlowGeos[c], primaryMat);
      glow.name = `tn_tempest_pylon_${i}_coil_glow_${c}`;
      pylon.add(glow);
    }

    const cage = new THREE.Mesh(lanternCageGeo, darkCoreMat);
    cage.name = `tn_tempest_pylon_${i}_lantern_cage`;
    pylon.add(cage);

    const core = new THREE.Mesh(lanternCoreGeo, primaryMat);
    core.name = `tn_tempest_pylon_${i}_lantern_core`;
    pylon.add(core);

    const aura = new THREE.Mesh(lanternAuraGeo, auraMat);
    aura.name = `tn_tempest_pylon_${i}_lantern_aura`;
    pylon.add(aura);

    // Twin forked lightning-rod collector tines crowning apex
    const tineR = new THREE.Mesh(tineGeo, shadedMat);
    tineR.name = `tn_tempest_pylon_${i}_tine_r`;
    tineR.position.set(0.055, 1.57, 0);
    tineR.rotation.z = Math.PI * 0.5 - 0.24;
    pylon.add(tineR);

    const tineL = new THREE.Mesh(tineGeo, shadedMat);
    tineL.name = `tn_tempest_pylon_${i}_tine_l`;
    tineL.position.set(-0.055, 1.57, 0);
    tineL.rotation.y = Math.PI;
    tineL.rotation.z = Math.PI * 0.5 - 0.24;
    pylon.add(tineL);

    const tipR = new THREE.Mesh(tipGeo, secondaryMat);
    tipR.name = `tn_tempest_pylon_${i}_tip_r`;
    tipR.position.set(0.145, 1.91, 0.02);
    tipR.rotation.z = -0.22;
    pylon.add(tipR);

    const tipL = new THREE.Mesh(tipGeo, secondaryMat);
    tipL.name = `tn_tempest_pylon_${i}_tip_l`;
    tipL.position.set(-0.145, 1.91, -0.02);
    tipL.rotation.z = 0.22;
    pylon.add(tipL);

    pylonLayer.add(pylon);
    pylons.push(pylon);
  }
  ctx.partLists.tnTempestPylons = pylons;

  // --------------------------------------------------------------------------
  // 3. Organic Non-Uniform Lightning Arc Veins (P0->P1, P1->P2, P2->P0, 2 phases each)
  // --------------------------------------------------------------------------
  const arcRack = new THREE.Group();
  arcRack.name = 'tn_tempest_arc_rack';
  arcRack.position.y = TN_TEMPEST_PYLON_BASE_Y + TN_TEMPEST_LANTERN_LOCAL_Y;
  pylonLayer.add(arcRack);
  ctx.parts.tnTempestArcRack = arcRack;

  const arcs: THREE.Object3D[] = [];
  for (let s = 0; s < 3; s++) {
    const a0 = TN_TEMPEST_PYLON_ANGLES[s];
    const a1 = TN_TEMPEST_PYLON_ANGLES[(s + 1) % 3];
    const p0: readonly [number, number, number] = [
      Math.cos(a0) * TN_TEMPEST_PYLON_RADIUS,
      0,
      Math.sin(a0) * TN_TEMPEST_PYLON_RADIUS,
    ];
    const p1: readonly [number, number, number] = [
      Math.cos(a1) * TN_TEMPEST_PYLON_RADIUS,
      0,
      Math.sin(a1) * TN_TEMPEST_PYLON_RADIUS,
    ];

    for (let p = 0; p < 2; p++) {
      const seed = s * 3.71 + p * 7.19 + 1.13;
      const bolt = tnBuildOrganicBoltPath(p0, p1, seed, 15);

      const arcGroup = new THREE.Group();
      arcGroup.name = `tn_tempest_arc_${s}_p${p}`;

      const mainMesh = new THREE.Mesh(
        trackGeo(buildSigilArcTubeGeo(bolt.mainPts, bolt.mainRadii, 5)),
        primaryMat,
      );
      mainMesh.name = `tn_tempest_arc_${s}_p${p}_main`;
      arcGroup.add(mainMesh);

      const coreMesh = new THREE.Mesh(
        trackGeo(buildSigilArcTubeGeo(bolt.corePts, bolt.coreRadii, 4)),
        darkCoreMat,
      );
      coreMesh.name = `tn_tempest_arc_${s}_p${p}_core`;
      arcGroup.add(coreMesh);

      const forkMesh = new THREE.Mesh(
        trackGeo(buildSigilArcTubeGeo(bolt.forkPts, bolt.forkRadii, 4)),
        secondaryMat,
      );
      forkMesh.name = `tn_tempest_arc_${s}_p${p}_fork`;
      arcGroup.add(forkMesh);

      arcRack.add(arcGroup);
      arcs.push(arcGroup);
    }
  }
  ctx.partLists.tnTempestArcs = arcs;

  // --------------------------------------------------------------------------
  // 4. Ambient Layer: 6 Sweeping Sculpted Cyan-Gold Wind Slivers
  // --------------------------------------------------------------------------
  const windRibbonGeoA = trackGeo(tnBuildWindRibbonGeo(0.76, 1.35, 0.16, 0.022));
  const windRibbonGeoB = trackGeo(tnBuildWindRibbonGeo(0.68, 1.68, 0.20, 0.019));
  const windBladeGeo = trackGeo(
    buildSigilFinGeo(0.44, 0.040, 0.008, 5, {
      archY: 0.032,
      sweepZ: 0.075,
      taperStart: 0.36,
      shade: { baseHex: 0x3b4d68, rimHex: 0x9cd6ff, metallicSpec: 0.42 },
    }),
  );

  const winds: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_WINDS.length; i++) {
    const cfg = TN_TEMPEST_WINDS[i];
    const windGroup = new THREE.Group();
    windGroup.name = `tn_tempest_wind_${i}`;
    windGroup.position.set(
      Math.cos(cfg.baseAngle) * cfg.radius,
      cfg.baseY,
      Math.sin(cfg.baseAngle) * cfg.radius,
    );

    const ribbon = new THREE.Mesh(
      i % 2 === 0 ? windRibbonGeoA : windRibbonGeoB,
      i % 2 === 0 ? primaryMat : secondaryMat,
    );
    ribbon.name = `tn_tempest_wind_${i}_ribbon`;
    windGroup.add(ribbon);

    const blade = new THREE.Mesh(windBladeGeo, shadedMat);
    blade.name = `tn_tempest_wind_${i}_blade`;
    blade.position.set(-0.18, 0.02, 0.01);
    windGroup.add(blade);

    ambientLayer.add(windGroup);
    winds.push(windGroup);
  }
  ctx.partLists.tnTempestWinds = winds;
}

function animateTempestConduit(slot: SigilFieldSlot, ph: SigilFieldPhaseState, t: number): void {
  const vis = clamp(ph.visibility, 0, 1);
  const surge = clamp(ph.surge, 0, 1);
  const phase = slot.phaseOffset;

  // Material opacities & strictly clamped HDR (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);

  const cracklePulse = 0.88 + 0.14 * Math.sin(t * 17.3 + phase) * Math.cos(t * 11.1 - phase);
  const primGain = (0.76 + 0.24 * surge) * cracklePulse;
  const secGain = 0.74 + 0.26 * (0.5 + 0.5 * Math.sin(t * 8.4 + phase * 1.3));
  setSigilHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primGain,
    slot.primaryRgb[1] * primGain,
    slot.primaryRgb[2] * primGain,
    1.68,
  );
  setSigilHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secGain,
    slot.secondaryRgb[1] * secGain,
    slot.secondaryRgb[2] * secGain,
    1.68,
  );
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.18 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.20 * surge), 0, 0.95);

  // Seal layer: XZ scale ONLY (Y strictly >= 1.0!)
  const sealXZ = clamp(ph.sealScale, 0.18, 1.16);
  slot.sealLayer.scale.set(sealXZ, 1.0, sealXZ);

  const vortexSpin = slot.parts.tnTempestVortexSpin;
  if (vortexSpin) {
    vortexSpin.rotation.y = -t * 1.45 - phase;
  }

  // Pylons: elastic emergence anchored cleanly at y = 0.018 (minY >= 0.018 always)
  const pylons = slot.partLists.tnTempestPylons;
  const riseBase = clamp(ph.pylonRise, 0.12, 1.14);
  const deployBlend = smoothstep(0, 1, ph.deploy);
  if (pylons) {
    for (let i = 0; i < pylons.length; i++) {
      const pylon = pylons[i];
      const stagger = (i - 1) * 0.045 * (1 - deployBlend);
      const pulseBob = ph.stage === 'pulse' ? 0.016 * Math.sin(t * 3.2 + i * 2.1 + phase) : 0;
      const pyScaleY = clamp(riseBase + stagger + pulseBob, 0.12, 1.14);
      const pyScaleXZ = lerp(0.58, 1.0, clamp(pyScaleY, 0, 1));
      pylon.scale.set(pyScaleXZ, pyScaleY, pyScaleXZ);
      pylon.position.y = TN_TEMPEST_PYLON_BASE_Y;
    }
  }

  // Arc rack tracks the exact lantern apex height & snaps between organic phases with zero allocs
  const arcRack = slot.parts.tnTempestArcRack;
  if (arcRack) {
    const rackY = Math.max(0.36, TN_TEMPEST_PYLON_BASE_Y + TN_TEMPEST_LANTERN_LOCAL_Y * riseBase);
    arcRack.position.y = rackY;
    arcRack.scale.set(1.0, clamp(riseBase, 0.35, 1.14), 1.0);
    const arcsActive = riseBase > 0.36 && vis > 0.04;
    arcRack.visible = arcsActive;

    const arcs = slot.partLists.tnTempestArcs;
    if (arcs) {
      for (let s = 0; s < 3; s++) {
        const switchSignal =
          Math.sin(t * 21.7 + s * 2.31 + phase) + 0.55 * Math.sin(t * 35.9 - s * 1.67 + phase * 0.7);
        const activePhase = switchSignal >= 0 ? 0 : 1;
        for (let p = 0; p < 2; p++) {
          const arcObj = arcs[s * 2 + p];
          if (!arcObj) continue;
          const isLit = arcsActive && p === activePhase;
          arcObj.visible = isLit;
          if (isLit) {
            const jScaleY = 0.88 + 0.24 * Math.abs(Math.sin(t * 29.0 + s * 1.9 + p));
            arcObj.scale.set(1.0, jScaleY, 1.0);
          }
        }
      }
    }
  }

  // Ambient sweeping cyan-gold wind slivers orbiting central vortex
  const winds = slot.partLists.tnTempestWinds;
  if (winds) {
    const windScale = clamp(vis * (0.45 + 0.55 * riseBase), 0.08, 1.10);
    for (let i = 0; i < winds.length; i++) {
      const w = winds[i];
      const cfg = TN_TEMPEST_WINDS[i];
      if (!cfg) continue;
      const ang = cfg.baseAngle + t * cfg.speed + phase * 0.5;
      const rad = cfg.radius * lerp(0.52, 1.0, clamp(sealXZ, 0.2, 1.05));
      const yPos = Math.max(0.28, cfg.baseY + cfg.bobAmp * Math.sin(t * cfg.bobFreq + cfg.phase + phase));
      w.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      w.rotation.set(0, -ang + Math.PI / 2, cfg.tiltZ + 0.06 * Math.sin(t * 2.8 + cfg.phase));
      w.scale.set(windScale, windScale, windScale);
      w.visible = vis > 0.03;
    }
  }
}

// ============================================================================
// Archetype 4: Nightlord Eclipse Mire (nightlord_eclipse_mire)
// ============================================================================

function buildNightlordEclipseSlot(ctx: SigilFieldBuildCtx): void {
  const { sealLayer, pylonLayer, ambientLayer, shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat, trackGeo } = ctx;

  // --------------------------------------------------------------------------
  // 1. Seal Layer (strictly y >= 0.016, never compressed below Y = 1.0)
  // --------------------------------------------------------------------------
  const chasmDisc = new THREE.Mesh(
    trackGeo(buildSigilDiscGeo(1.86, 32, 0.016, 0.005, 5)),
    auraMat,
  );
  chasmDisc.name = 'tn_nightlord_chasm_disc';
  sealLayer.add(chasmDisc);

  const voidCore = new THREE.Mesh(
    trackGeo(buildSigilDiscGeo(0.56, 24, 0.020, 0.003, 3)),
    darkCoreMat,
  );
  voidCore.name = 'tn_nightlord_void_core';
  sealLayer.add(voidCore);

  const horizonGold = new THREE.Mesh(
    trackGeo(buildSigilRingGeo(0.92, 1.02, 0.008, 32, { yBase: 0.022 })),
    secondaryMat,
  );
  horizonGold.name = 'tn_nightlord_horizon_gold';
  sealLayer.add(horizonGold);

  const chasmRim = new THREE.Mesh(
    trackGeo(buildSigilRingGeo(1.76, 1.86, 0.008, 32, { yBase: 0.021 })),
    primaryMat,
  );
  chasmRim.name = 'tn_nightlord_chasm_rim';
  sealLayer.add(chasmRim);

  // Counter-rotating fractured inner rune ring
  const innerSpin = new THREE.Group();
  innerSpin.name = 'tn_nightlord_inner_spin';
  sealLayer.add(innerSpin);
  ctx.parts.tnNightlordInnerSpin = innerSpin;

  const horizonTickGeo = trackGeo(
    buildSigilFinGeo(0.28, 0.026, 0.005, 4, { taperStart: 0.28 }),
  );
  for (let i = 0; i < 6; i++) {
    const segStart = i * (TAU / 6) + 0.14;
    const innerArc = new THREE.Mesh(
      trackGeo(
        buildSigilRingGeo(1.18, 1.44, 0.016, 8, {
          yBase: 0.021,
          startAngle: segStart,
          arcAngle: TAU / 6 - 0.28,
          bevelRatio: 0.20,
          shade: { baseHex: 0x221830, rimHex: 0x8650d6, metallicSpec: 0.44 },
        }),
      ),
      shadedMat,
    );
    innerArc.name = `tn_nightlord_inner_arc_${i}`;
    innerSpin.add(innerArc);

    const glyphSliver = new THREE.Mesh(
      trackGeo(
        buildSigilRingGeo(1.26, 1.36, 0.009, 6, {
          yBase: 0.023,
          startAngle: i * (TAU / 6) - 0.09,
          arcAngle: 0.18,
        }),
      ),
      i % 2 === 0 ? primaryMat : secondaryMat,
    );
    glyphSliver.name = `tn_nightlord_inner_glyph_${i}`;
    innerSpin.add(glyphSliver);

    const tickAngle = i * (TAU / 6) + TAU / 12;
    const tick = new THREE.Mesh(horizonTickGeo, secondaryMat);
    tick.name = `tn_nightlord_horizon_tick_${i}`;
    tick.position.set(Math.cos(tickAngle) * 0.90, 0.028, Math.sin(tickAngle) * 0.90);
    tick.rotation.y = -tickAngle + Math.PI;
    innerSpin.add(tick);
  }

  // Split dark-basalt rune ring: 6 beveled volcanic-obsidian arc plates + 6 luminous rift seams
  const riftGoldGeo = trackGeo(
    buildSigilFinGeo(0.84, 0.026, 0.006, 5, { taperStart: 0.46 }),
  );
  for (let i = 0; i < 6; i++) {
    const seamAngle = i * (TAU / 6);
    const plateStart = seamAngle + 0.07;
    const plateArc = TAU / 6 - 0.14;

    const plate = new THREE.Mesh(
      trackGeo(
        buildSigilRingGeo(1.92, 2.74, 0.036, 10, {
          yBase: 0.017,
          startAngle: plateStart,
          arcAngle: plateArc,
          bevelRatio: 0.18,
          shade: { baseHex: 0x1e162a, rimHex: 0x7c48c8, metallicSpec: 0.42 },
        }),
      ),
      shadedMat,
    );
    plate.name = `tn_nightlord_basalt_plate_${i}`;
    sealLayer.add(plate);

    const crownLip = new THREE.Mesh(
      trackGeo(
        buildSigilRingGeo(2.54, 2.71, 0.016, 8, {
          yBase: 0.042,
          startAngle: plateStart + 0.03,
          arcAngle: plateArc - 0.06,
          bevelRatio: 0.22,
          shade: { baseHex: 0x261c36, rimHex: 0x945ee0, metallicSpec: 0.46 },
        }),
      ),
      shadedMat,
    );
    crownLip.name = `tn_nightlord_basalt_lip_${i}`;
    sealLayer.add(crownLip);

    const riftViolet = new THREE.Mesh(
      trackGeo(
        buildSigilRingGeo(1.88, 2.76, 0.016, 4, {
          yBase: 0.020,
          startAngle: seamAngle - 0.055,
          arcAngle: 0.11,
          bevelRatio: 0.24,
        }),
      ),
      primaryMat,
    );
    riftViolet.name = `tn_nightlord_rift_violet_${i}`;
    sealLayer.add(riftViolet);

    const riftGold = new THREE.Mesh(riftGoldGeo, secondaryMat);
    riftGold.name = `tn_nightlord_rift_gold_${i}`;
    riftGold.position.set(Math.cos(seamAngle) * 1.90, 0.037, Math.sin(seamAngle) * 1.90);
    riftGold.rotation.y = -seamAngle;
    sealLayer.add(riftGold);
  }

  // --------------------------------------------------------------------------
  // 2. Pylon Layer: 6 Inward-Canted Obsidian Monolith Teeth (14°-18° inward cant)
  //    Inward cant is sculpted directly into the loft zOffset so the flat base
  //    sits cleanly above y = 0.015 across ALL u in [0, 1]!
  // --------------------------------------------------------------------------
  const buttressRings: readonly SigilLoftRing[] = [
    { y: 0.012, rx: 0.135, rz: 0.165 },
    { y: 0.16, rx: 0.105, rz: 0.130, zOffset: 0.035 },
    { y: 0.34, rx: 0.068, rz: 0.082, zOffset: 0.085 },
    { y: 0.46, rx: 0.022, rz: 0.026, zOffset: 0.125 },
  ];
  const buttressGeo = trackGeo(
    buildSigilLoftGeo(buttressRings, 4, 0x20172e, 0x7442be, {
      aoStrength: 0.32,
      metallicSpec: 0.40,
    }),
  );

  // Build 2 shared monolith tooth silhouettes: tall (1.75m, ~16.5° cant) & medium (1.42m, ~14.3° cant)
  const buildToothProfileGeos = (height: number, cantRad: number) => {
    const tanC = Math.tan(cantRad);
    const zAt = (y: number): number => Math.max(0, y - 0.012) * tanC;

    const fangRings: readonly SigilLoftRing[] = [
      { y: 0.012, rx: 0.255, rz: 0.225, zOffset: zAt(0.012), ridgeAmp: 0.08, ridgeFreq: 5 },
      { y: height * 0.14, rx: 0.240, rz: 0.205, zOffset: zAt(height * 0.14), ridgeAmp: 0.10, ridgeFreq: 5, frontCrest: 0.03 },
      { y: height * 0.34, rx: 0.210, rz: 0.180, zOffset: zAt(height * 0.34), ridgeAmp: 0.11, ridgeFreq: 5, frontCrest: 0.04, backCrest: 0.03 },
      { y: height * 0.56, rx: 0.175, rz: 0.152, zOffset: zAt(height * 0.56), ridgeAmp: 0.12, ridgeFreq: 5, frontCrest: 0.05 },
      { y: height * 0.76, rx: 0.125, rz: 0.110, zOffset: zAt(height * 0.76), ridgeAmp: 0.10, ridgeFreq: 5, frontCrest: 0.04 },
      { y: height * 0.91, rx: 0.062, rz: 0.056, zOffset: zAt(height * 0.91), frontCrest: 0.025 },
      { y: height, rx: 0.014, rz: 0.014, zOffset: zAt(height) },
    ];
    const fangGeo = trackGeo(
      buildSigilLoftGeo(fangRings, 5, 0x1a1226, 0x864cd8, {
        aoStrength: 0.34,
        metallicSpec: 0.46,
      }),
    );

    // Inner beveled face inlaid antique-gold vertical rune slit (+Z face)
    const innerGoldPts: [number, number, number][] = [];
    const innerGoldRad: number[] = [];
    for (let k = 0; k < 7; k++) {
      const f = k / 6;
      const y = lerp(height * 0.14, height * 0.86, f);
      const faceZ = zAt(y) + lerp(0.225, 0.072, f) + 0.014;
      innerGoldPts.push([0, y, faceZ]);
      innerGoldRad.push(lerp(0.020, 0.008, f) * (0.65 + 0.35 * Math.sin(f * Math.PI)));
    }
    const innerGoldGeo = trackGeo(buildSigilArcTubeGeo(innerGoldPts, innerGoldRad, 4, { aspect: 2.0 }));

    // Twin royal-violet flanking rune veins on left/right bevel cheeks
    const makeCheekGeo = (side: number): THREE.BufferGeometry => {
      const pts: [number, number, number][] = [];
      const rads: number[] = [];
      for (let k = 0; k < 6; k++) {
        const f = k / 5;
        const y = lerp(height * 0.18, height * 0.74, f);
        const cx = side * lerp(0.165, 0.078, f);
        const cz = zAt(y) + lerp(0.115, 0.055, f);
        pts.push([cx, y, cz]);
        rads.push(lerp(0.016, 0.007, f));
      }
      return trackGeo(buildSigilArcTubeGeo(pts, rads, 4, { aspect: 1.6 }));
    };
    const cheekLGeo = makeCheekGeo(-1);
    const cheekRGeo = makeCheekGeo(1);

    // Outer face royal-violet vertical fissure spine (-Z face)
    const outerPts: [number, number, number][] = [];
    const outerRad: number[] = [];
    for (let k = 0; k < 6; k++) {
      const f = k / 5;
      const y = lerp(height * 0.18, height * 0.80, f);
      const faceZ = zAt(y) - lerp(0.205, 0.078, f) - 0.012;
      outerPts.push([0, y, faceZ]);
      outerRad.push(lerp(0.018, 0.007, f));
    }
    const outerVioletGeo = trackGeo(buildSigilArcTubeGeo(outerPts, outerRad, 4, { aspect: 1.9 }));

    // Horizontal antique-gold rune collar etched around mid-upper spire
    const cy0 = height * 0.52;
    const cy1 = height * 0.56;
    const cy2 = height * 0.60;
    const collarGeo = trackGeo(
      buildSigilLoftGeo(
        [
          { y: cy0, rx: 0.186, rz: 0.162, zOffset: zAt(cy0) },
          { y: cy1, rx: 0.194, rz: 0.170, zOffset: zAt(cy1) },
          { y: cy2, rx: 0.176, rz: 0.154, zOffset: zAt(cy2) },
        ],
        5,
        0xffffff,
        0xffffff,
        { bakeColor: false, capTop: false, capBottom: false },
      ),
    );

    // Subtle grazing abyssal crown mantle sheathing upper spire tip
    const auraGeo = trackGeo(
      buildSigilLoftGeo(
        [
          { y: height * 0.58, rx: 0.215, rz: 0.195, zOffset: zAt(height * 0.58) },
          { y: height * 0.80, rx: 0.155, rz: 0.140, zOffset: zAt(height * 0.80) },
          { y: height * 1.05, rx: 0.032, rz: 0.032, zOffset: zAt(height * 1.05) },
        ],
        6,
        0xffffff,
        0xffffff,
        { bakeColor: false, capBottom: false },
      ),
    );

    return { fangGeo, innerGoldGeo, cheekLGeo, cheekRGeo, outerVioletGeo, collarGeo, auraGeo };
  };

  const tallProfile = buildToothProfileGeos(TN_NIGHTLORD_TOOTH_HEIGHTS[0], TN_NIGHTLORD_TOOTH_CANTS[0]);
  const medProfile = buildToothProfileGeos(TN_NIGHTLORD_TOOTH_HEIGHTS[1], TN_NIGHTLORD_TOOTH_CANTS[1]);

  const teeth: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_TOOTH_COUNT; i++) {
    const angle = i * (TAU / TN_NIGHTLORD_TOOTH_COUNT) + TAU / 12;
    const prof = i % 2 === 0 ? tallProfile : medProfile;

    const tooth = new THREE.Group();
    tooth.name = `tn_nightlord_tooth_${i}`;
    tooth.rotation.order = 'YXZ';
    tooth.position.set(
      Math.cos(angle) * TN_NIGHTLORD_TOOTH_RADIUS,
      TN_NIGHTLORD_TOOTH_BASE_Y,
      Math.sin(angle) * TN_NIGHTLORD_TOOTH_RADIUS,
    );
    // Point local +Z strictly inward toward eclipse chasm center
    tooth.rotation.y = -angle - Math.PI / 2;

    const fang = new THREE.Mesh(prof.fangGeo, shadedMat);
    fang.name = `tn_nightlord_tooth_${i}_fang`;
    tooth.add(fang);

    const butL = new THREE.Mesh(buttressGeo, shadedMat);
    butL.name = `tn_nightlord_tooth_${i}_buttress_l`;
    butL.position.set(-0.20, 0, -0.02);
    butL.rotation.y = 0.28;
    tooth.add(butL);

    const butR = new THREE.Mesh(buttressGeo, shadedMat);
    butR.name = `tn_nightlord_tooth_${i}_buttress_r`;
    butR.position.set(0.20, 0, -0.02);
    butR.rotation.y = -0.28;
    tooth.add(butR);

    const runeInner = new THREE.Mesh(prof.innerGoldGeo, secondaryMat);
    runeInner.name = `tn_nightlord_tooth_${i}_rune_inner_gold`;
    tooth.add(runeInner);

    const cheekL = new THREE.Mesh(prof.cheekLGeo, primaryMat);
    cheekL.name = `tn_nightlord_tooth_${i}_rune_cheek_l`;
    tooth.add(cheekL);

    const cheekR = new THREE.Mesh(prof.cheekRGeo, primaryMat);
    cheekR.name = `tn_nightlord_tooth_${i}_rune_cheek_r`;
    tooth.add(cheekR);

    const runeOuter = new THREE.Mesh(prof.outerVioletGeo, primaryMat);
    runeOuter.name = `tn_nightlord_tooth_${i}_rune_outer_violet`;
    tooth.add(runeOuter);

    const collar = new THREE.Mesh(prof.collarGeo, secondaryMat);
    collar.name = `tn_nightlord_tooth_${i}_rune_collar`;
    tooth.add(collar);

    const crownAura = new THREE.Mesh(prof.auraGeo, auraMat);
    crownAura.name = `tn_nightlord_tooth_${i}_crown_aura`;
    tooth.add(crownAura);

    pylonLayer.add(tooth);
    teeth.push(tooth);
  }
  ctx.partLists.tnNightlordTeeth = teeth;

  // --------------------------------------------------------------------------
  // 3. Ambient Layer: 12 Orbiting Beveled Obsidian Ash-Shard Motes
  // --------------------------------------------------------------------------
  const ashShardGeo = trackGeo(
    buildSigilLoftGeo(
      [
        { y: -0.08, rx: 0.010, rz: 0.010 },
        { y: -0.01, rx: 0.062, rz: 0.036, ridgeAmp: 0.14, ridgeFreq: 4 },
        { y: 0.04, rx: 0.048, rz: 0.028, xOffset: 0.012 },
        { y: 0.12, rx: 0.008, rz: 0.008, xOffset: 0.018 },
      ],
      4,
      0x1c1428,
      0x8a52dc,
      { aoStrength: 0.25, metallicSpec: 0.45 },
    ),
  );
  const ashEmberGeo = trackGeo(
    buildSigilFinGeo(0.11, 0.016, 0.005, 3, { taperStart: 0.34 }),
  );

  const ashList: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_ASH.length; i++) {
    const cfg = TN_NIGHTLORD_ASH[i];
    const ashGroup = new THREE.Group();
    ashGroup.name = `tn_nightlord_ash_${i}`;
    ashGroup.position.set(
      Math.cos(cfg.baseAngle) * cfg.radius,
      cfg.baseY,
      Math.sin(cfg.baseAngle) * cfg.radius,
    );

    const shard = new THREE.Mesh(ashShardGeo, shadedMat);
    shard.name = `tn_nightlord_ash_${i}_shard`;
    ashGroup.add(shard);

    const ember = new THREE.Mesh(ashEmberGeo, i % 3 === 0 ? secondaryMat : primaryMat);
    ember.name = `tn_nightlord_ash_${i}_ember`;
    ember.position.set(-0.04, 0.01, 0.018);
    ember.rotation.z = 0.62;
    ashGroup.add(ember);

    ambientLayer.add(ashGroup);
    ashList.push(ashGroup);
  }
  ctx.partLists.tnNightlordAsh = ashList;
}

function animateNightlordEclipse(slot: SigilFieldSlot, ph: SigilFieldPhaseState, t: number): void {
  const vis = clamp(ph.visibility, 0, 1);
  const surge = clamp(ph.surge, 0, 1);
  const phase = slot.phaseOffset;

  // Material opacities & strictly clamped HDR (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.98, 0, 0.98);

  const voidPulse = 0.80 + 0.22 * surge + 0.06 * Math.sin(t * 2.4 + phase);
  const goldPulse = 0.76 + 0.24 * (0.5 + 0.5 * Math.sin(t * 1.9 - phase * 0.8));
  setSigilHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * voidPulse,
    slot.primaryRgb[1] * voidPulse,
    slot.primaryRgb[2] * voidPulse,
    1.68,
  );
  setSigilHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * goldPulse,
    slot.secondaryRgb[1] * goldPulse,
    slot.secondaryRgb[2] * goldPulse,
    1.68,
  );
  slot.primaryMat.opacity = clamp(vis * (0.76 + 0.20 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.20 * surge), 0, 0.95);

  // Seal layer: XZ scale ONLY (Y strictly >= 1.0!)
  const sealXZ = clamp(ph.sealScale, 0.18, 1.16);
  slot.sealLayer.scale.set(sealXZ, 1.0, sealXZ);

  const innerSpin = slot.parts.tnNightlordInnerSpin;
  if (innerSpin) {
    innerSpin.rotation.y = t * 0.58 + phase;
  }

  // 6 Inward-canted obsidian monolith teeth: elastic deploy eruption, gravitational pulse, clean retract
  const teeth = slot.partLists.tnNightlordTeeth;
  if (teeth) {
    let toothRise: number;
    if (ph.stage === 'deploy') {
      const snap = easeOutBack(clamp((ph.deploy - 0.08) / 0.92, 0, 1), 1.45);
      toothRise = clamp(lerp(0.15, 1.0, snap), 0.15, 1.08);
    } else if (ph.stage === 'pulse') {
      const settle = smoothstep(0, 0.14, ph.pulse);
      toothRise = lerp(1.06, 1.0, settle);
    } else {
      toothRise = lerp(1.0, 0.15, smoothstep(0, 1, ph.dissolve));
    }

    const tiltGate = smoothstep(0.45, 0.95, toothRise);

    for (let i = 0; i < teeth.length; i++) {
      const tooth = teeth[i];
      const breathe = ph.stage === 'pulse' ? 0.030 * Math.sin(t * 2.1 + i * 1.05 + phase) : 0;
      const scaleY = clamp(toothRise + breathe, 0.15, 1.10);
      const scaleXZ = lerp(0.72, 1.0, clamp((scaleY - 0.15) / 0.85, 0, 1));
      tooth.scale.set(scaleXZ, scaleY, scaleXZ);
      tooth.position.y = TN_NIGHTLORD_TOOTH_BASE_Y;

      // Subtle inward-tilt tremor during pulse (strictly bounded so minY >= 0.020m!)
      const tiltTremor =
        tiltGate *
        (0.016 * Math.sin(t * 1.85 + i * 1.2 + phase) +
          0.005 * Math.sin(t * 5.6 + i * 2.4 - phase));
      tooth.rotation.x = tiltTremor;
    }
  }

  // 12 Orbiting beveled obsidian ash-shard motes spiraling around the chasm
  const ashList = slot.partLists.tnNightlordAsh;
  if (ashList) {
    const ashEnv = clamp(vis * (0.35 + 0.65 * ph.pylonRise), 0.08, 1.05);
    for (let i = 0; i < ashList.length; i++) {
      const ash = ashList[i];
      const cfg = TN_NIGHTLORD_ASH[i];
      if (!cfg) continue;
      const ang = cfg.baseAngle + t * cfg.speed + phase * 0.4;
      const rad = cfg.radius * lerp(0.55, 1.0, clamp(sealXZ, 0.2, 1.05));
      const yPos = Math.max(0.26, cfg.baseY + cfg.bobAmp * Math.sin(t * cfg.bobFreq + cfg.phase + phase));
      ash.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      ash.rotation.set(
        t * cfg.spinX + cfg.phase,
        t * cfg.spinY + cfg.baseAngle,
        0.35 * Math.sin(t * 1.4 + cfg.phase),
      );
      const s = cfg.scale * ashEnv;
      ash.scale.set(s, s, s);
      ash.visible = vis > 0.03;
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildSigilSlotInternal(kind: SigilFieldKind, slotIndex: number): SigilFieldSlot {
  const spec = SPEC_BY_KIND.get(kind) ?? SIGIL_FIELD_SPECS[0];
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

  const auraMat = createSigilAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `sigil_field_${kind}_${slotIndex}`;
  root.visible = false;

  const fieldPivot = new THREE.Group();
  fieldPivot.name = `sigil_field_pivot_${kind}_${slotIndex}`;
  fieldPivot.rotation.order = 'YXZ';
  root.add(fieldPivot);

  const sealLayer = new THREE.Group();
  sealLayer.name = `sigil_field_seal_${kind}_${slotIndex}`;
  fieldPivot.add(sealLayer);

  const pylonLayer = new THREE.Group();
  pylonLayer.name = `sigil_field_pylons_${kind}_${slotIndex}`;
  fieldPivot.add(pylonLayer);

  const ambientLayer = new THREE.Group();
  ambientLayer.name = `sigil_field_ambient_${kind}_${slotIndex}`;
  fieldPivot.add(ambientLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: SigilFieldBuildCtx = {
    kind,
    spec,
    sealLayer,
    pylonLayer,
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

  if (kind === 'solar_sanctuary_sigil') {
    buildSolarSanctuarySlot(ctx);
  } else if (kind === 'glacial_permafrost_field') {
    buildGlacialPermafrostSlot(ctx);
  } else if (kind === 'tempest_conduit_grid') {
    buildTempestConduitSlot(ctx);
  } else {
    buildNightlordEclipseSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    fieldPivot,
    sealLayer,
    pylonLayer,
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
    scaleFactor: 1.0,
    yaw: 0,
    stage: 'deploy',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.37,
  };
}

function animateSigilSlot(slot: SigilFieldSlot, ph: SigilFieldPhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  // Update organic aura shader uniforms (strictly NormalBlending, clamped <= 1.70 in GLSL)
  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.94, 0, 0.96);
  slot.auraMat.uniforms.uSurge.value = ph.surge;

  // Enforce XZ-only scaling on fieldPivot so Y height NEVER compresses floor layers below minY = 0.01m
  const xzScale = clamp((slot.radius / Math.max(0.25, slot.baseRadius)) * slot.scaleFactor, 0.25, 4.0);
  const yScale = clamp(slot.scaleFactor, 0.55, 2.5);
  slot.fieldPivot.scale.set(xzScale, yScale, xzScale);
  slot.fieldPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_sanctuary_sigil') {
    animateSolarSanctuary(slot, ph, t);
  } else if (slot.kind === 'glacial_permafrost_field') {
    animateGlacialPermafrost(slot, ph, t);
  } else if (slot.kind === 'tempest_conduit_grid') {
    animateTempestConduit(slot, ph, t);
  } else {
    animateNightlordEclipse(slot, ph, t);
  }
}

/**
 * Builds a standalone sculpted 3D ground sigil field model posed cleanly at sustained pulse apex
 * for codex previews, studio inspection, or direct scene mounting.
 */
export function createSigilFieldModel(kind: SigilFieldKind): SigilFieldModel {
  const safeKind: SigilFieldKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_sanctuary_sigil';
  const slot = buildSigilSlotInternal(safeKind, 0);
  slot.root.visible = true;
  slot.active = true;
  const ph = evalSigilFieldPhase(0.42, 1.25, 0);
  animateSigilSlot(slot, ph, 1.25);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    fieldPivot: slot.fieldPivot,
    sealLayer: slot.sealLayer,
    pylonLayer: slot.pylonLayer,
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

function extractOrigin(origin: SigilFieldVec3Like | null | undefined): [number, number, number] {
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
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Ground Sigil Consecrations
 * and Resonance Pylon Fields.
 */
export class SigilFieldVfxView {
  public readonly group: THREE.Group;
  private readonly slots: SigilFieldSlot[] = [];
  private readonly poolsByKind: Record<SigilFieldKind, SigilFieldSlot[]>;
  private readonly instanceCache: SigilFieldInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'sigil_field_vfx_root';

    this.poolsByKind = {
      solar_sanctuary_sigil: [],
      glacial_permafrost_field: [],
      tempest_conduit_grid: [],
      nightlord_eclipse_mire: [],
    };

    for (let k = 0; k < SIGIL_FIELD_KINDS.length; k++) {
      const kind = SIGIL_FIELD_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < SIGIL_FIELD_POOL_PER_KIND; i++) {
        const slot = buildSigilSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) a sculpted ground sigil field at `origin`.
   * Sanitizes every numeric parameter so NaN/Infinity inputs never corrupt transforms.
   */
  public spawn(
    kind: SigilFieldKind,
    origin: SigilFieldVec3Like,
    opts?: SigilFieldSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: SigilFieldKind = SPEC_BY_KIND.has(kind) ? kind : 'solar_sanctuary_sigil';
    const bucket = this.poolsByKind[safeKind];

    // Pick first inactive slot, or recycle the oldest active slot for this archetype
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

    const [ox, oy, oz] = extractOrigin(origin);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.25, 60.0);
    const radius = clamp(safeNum(opts?.radius, chosen.spec.defaultRadius), 0.50, 12.0);
    const scaleFactor = clamp(safeNum(opts?.scale, 1.0), 0.35, 3.5);
    const yaw = safeNum(opts?.yaw, 0);
    const initProg = clamp(safeNum(opts?.initialProgress, 0), 0, 0.999);

    // Optional colorHex tint (strictly clamped <= 1.72 HDR)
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
    chosen.root.position.set(ox, oy, oz);
    chosen.root.visible = true;

    const ph = evalSigilFieldPhase(initProg, this.simTime, chosen.phaseOffset);
    animateSigilSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active ground sigil fields with zero per-frame heap allocations. */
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
      const ph = evalSigilFieldPhase(u, t, slot.phaseOffset);
      animateSigilSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly SigilFieldInstance[] {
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
      s.stage = 'deploy';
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
