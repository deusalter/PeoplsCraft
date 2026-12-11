// Pooled, Zero-Allocation Sculpted 3D Elemental Chain-Lightning, Radiant Beams & Void-Siphon Tether VFX.
// Connects any two arbitrary 3D world points (`start -> end`, length 1.0..28.0m, guarding zero-length/NaN)
// with a true 3-phase combat animation lifecycle:
//   Snap-Link Lock-On with overshoot -> Active Energy Surge/Pulse -> Sever & Dissolve Fade
// 4 Iconic Sculpted Point-to-Point Archetypes (`ARC_TETHER_KINDS`):
//   1. `solar_radiant_tether`    — Twin gilt anchor halos linked by an octagonal sun-spear core beam wrapped in
//                                  twin helical solar ribbons (dark-ochre spine + <= 1.78 HDR solar-gold rim)
//                                  + 3 traveling diamond light-beads gliding smoothly start -> end
//   2. `glacial_frost_chain`     — Faceted sapphire-ice anchor crystals joined by an articulated interlocking
//                                  cryo-shard link chain + frosted cyan-silver inner frost-beam shader (<= 1.76 HDR)
//                                  with orbiting frost motes along the span
//   3. `tempest_chain_lightning` — Forged bronze-and-cobalt discharge coils bridged by 3 jagged multi-segment
//                                  faceted lightning-bolt strands (dark-indigo core + <= 1.78 HDR cyan/gold rim)
//                                  + midpoint discharge spark rings
//   4. `nightlord_void_siphon`   — Twin fractured dark-sun eclipse rings joined by an obsidian-core void conduit
//                                  coiled with crimson-amethyst & eclipse-gold spiral ribbons (<= 1.78 HDR)
//                                  + sculpted obsidian soul-shards pulled along end -> start
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (custom beveled rings, faceted crystals, octagonal tubes, helical ribbons,
//     jagged diamond-section lightning strands, interlocking hex cryo links, fractured eclipse rings)
//   - Strictly THREE.NormalBlending on every MeshBasicMaterial and ShaderMaterial
//   - Strictly clamped HDR <= 1.80 (`ARC_TETHER_MAX_HDR = 1.8`) with chromatic anti-whiteout palettes
//   - Explicit sRGB-to-linear vertex colors (Math.pow(c, 2.2)), upward rim attenuation (1 - ny * ny * 0.85),
//     and top-cap linear luminance <= 0.65
//   - Zero unnamed meshes across all 16 slots; zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type ArcTetherKind =
  | 'solar_radiant_tether'
  | 'glacial_frost_chain'
  | 'tempest_chain_lightning'
  | 'nightlord_void_siphon';

export const ARC_TETHER_KINDS: readonly ArcTetherKind[] = [
  'solar_radiant_tether',
  'glacial_frost_chain',
  'tempest_chain_lightning',
  'nightlord_void_siphon',
];

export const ARC_TETHER_MAX_HDR = 1.8;

export type ArcTetherPhase = 'linking' | 'active' | 'severing';

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const LINK_DURATION = 0.32;
const SEVER_DURATION = 0.44;
const MIN_SPAN_LEN = 0.25;
const MAX_SPAN_LEN = 28.0;

const _Z_AXIS = new THREE.Vector3(0, 0, 1);
const _Y_AXIS = new THREE.Vector3(0, 1, 0);
const _DIR_SCRATCH = new THREE.Vector3();

export type ArcTetherVec3 =
  | THREE.Vector3
  | readonly [number, number, number]
  | { readonly x: number; readonly y: number; readonly z: number };

export interface ArcTetherSpec {
  readonly key: ArcTetherKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultThickness: number;
  readonly patternKind: number;
  readonly flowDir: number; // +1 = start -> end, -1 = end -> start
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly conduitCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.78 so ACES never clips pixels to white)
export const ARC_TETHER_SPECS: readonly ArcTetherSpec[] = [
  {
    key: 'solar_radiant_tether',
    label: 'Solar Radiant Tether',
    subtitle: 'Twin Gilt Halos, Octagonal Sun-Spear Conduit & Traveling Light-Beads',
    defaultThickness: 1.0,
    patternKind: 0.0,
    flowDir: 1.0,
    primaryHdr: [1.62, 1.02, 0.18],
    secondaryHdr: [1.56, 0.56, 0.12],
    conduitCoreRgb: [0.15, 0.07, 0.014],
    darkCoreRgb: [0.065, 0.032, 0.012],
  },
  {
    key: 'glacial_frost_chain',
    label: 'Glacial Frost Chain',
    subtitle: 'Sapphire Anchor Crystals, Interlocking Cryo-Shard Links & Frost Motes',
    defaultThickness: 1.0,
    patternKind: 1.0,
    flowDir: 1.0,
    primaryHdr: [0.22, 1.18, 1.64],
    secondaryHdr: [0.46, 1.44, 1.58],
    conduitCoreRgb: [0.025, 0.085, 0.18],
    darkCoreRgb: [0.024, 0.055, 0.11],
  },
  {
    key: 'tempest_chain_lightning',
    label: 'Tempest Chain Lightning',
    subtitle: 'Bronze-Cobalt Discharge Coils, 3-Strand Jagged Bolts & Midpoint Sparks',
    defaultThickness: 1.0,
    patternKind: 2.0,
    flowDir: 1.0,
    primaryHdr: [0.20, 1.20, 1.66],
    secondaryHdr: [1.48, 1.10, 0.22],
    conduitCoreRgb: [0.03, 0.04, 0.15],
    darkCoreRgb: [0.028, 0.035, 0.095],
  },
  {
    key: 'nightlord_void_siphon',
    label: 'Nightlord Void Siphon',
    subtitle: 'Fractured Dark-Sun Eclipse Rings, Obsidian Conduit & Siphoned Soul-Shards',
    defaultThickness: 1.0,
    patternKind: 3.0,
    flowDir: -1.0,
    primaryHdr: [1.34, 0.26, 1.56],
    secondaryHdr: [1.52, 0.96, 0.20],
    conduitCoreRgb: [0.038, 0.012, 0.07],
    darkCoreRgb: [0.02, 0.01, 0.042],
  },
];

const SPEC_BY_KIND = new Map<ArcTetherKind, ArcTetherSpec>(
  ARC_TETHER_SPECS.map((s) => [s.key, s]),
);

export interface ArcTetherSetOpts {
  readonly thickness?: number;
  readonly intensity?: number;
  readonly colorHex?: number;
  readonly phase?: ArcTetherPhase;
  readonly phaseProgress?: number;
}

export interface ArcTetherEntry {
  readonly id: string | number;
  readonly kind: ArcTetherKind;
  readonly start: ArcTetherVec3;
  readonly end: ArcTetherVec3;
  readonly thickness?: number;
  readonly intensity?: number;
  readonly colorHex?: number;
  readonly phase?: ArcTetherPhase;
  readonly phaseProgress?: number;
}

export interface ArcTetherInstance {
  readonly id: number;
  readonly key: string | number | null;
  readonly kind: ArcTetherKind;
  readonly phase: ArcTetherPhase;
  readonly length: number;
  readonly active: boolean;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Top-Cap Lum <= 0.65) & Point-to-Point Helpers
// ============================================================================

/** Decodes a packed sRGB hex color (0xRRGGBB) into linear RGB via Math.pow(c, 2.2). */
export function srgbHexToLinear(hex: number): RGB {
  const sr = ((hex >> 16) & 255) / 255;
  const sg = ((hex >> 8) & 255) / 255;
  const sb = (hex & 255) / 255;
  return [
    Math.pow(clamp(sr, 0, 1), 2.2),
    Math.pow(clamp(sg, 0, 1), 2.2),
    Math.pow(clamp(sb, 0, 1), 2.2),
  ];
}

/** Strictly clamps every HDR channel to <= ARC_TETHER_MAX_HDR (1.80). */
function setTetherHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = ARC_TETHER_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, ARC_TETHER_MAX_HDR));
}

function resolveTetherColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, ARC_TETHER_MAX_HDR),
      clamp(fallback[1], 0, ARC_TETHER_MAX_HDR),
      clamp(fallback[2], 0, ARC_TETHER_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const targetPeak = Math.min(1.64, ARC_TETHER_MAX_HDR);
  const gain = targetPeak / peak;
  return [
    clamp(lin[0] * gain, 0, ARC_TETHER_MAX_HDR),
    clamp(lin[1] * gain, 0, ARC_TETHER_MAX_HDR),
    clamp(lin[2] * gain, 0, ARC_TETHER_MAX_HDR),
  ];
}

function unpackVec3(v: ArcTetherVec3, out: THREE.Vector3, fallbackX: number, fallbackY: number, fallbackZ: number): void {
  let x: number;
  let y: number;
  let z: number;
  if (Array.isArray(v)) {
    x = v[0];
    y = v[1];
    z = v[2];
  } else {
    const o = v as { x: number; y: number; z: number };
    x = o.x;
    y = o.y;
    z = o.z;
  }
  out.set(
    Number.isFinite(x) ? x : fallbackX,
    Number.isFinite(y) ? y : fallbackY,
    Number.isFinite(z) ? z : fallbackZ,
  );
}

/**
 * Bakes directional + hemisphere + vertical AO + upward-attenuated grazing rim lighting
 * onto any BufferGeometry using sRGB-to-linear decoded colors.
 * Enforces (1 - ny * ny * 0.85) rim attenuation, <= 0.88 channel clamp, and top-cap linear
 * luminance <= 0.65 (for upward-facing vertices ny > 0.5) so zero sculpted metal/crystal blows out.
 */
function bakeTetherSculptedGeo(
  geo: THREE.BufferGeometry,
  baseHex: number,
  rimHex: number,
  opts: {
    aoStrength?: number;
    rimPower?: number;
    rimStrength?: number;
    metallicSpec?: number;
  } = {},
): THREE.BufferGeometry {
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const count = pos.count;
  const base = srgbHexToLinear(baseHex);
  const rim = srgbHexToLinear(rimHex);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 0;

  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.50;
  const hx = 0.24;
  const hy = 0.68;
  const hz = 0.68;
  const aoStrength = opts.aoStrength ?? 0.28;
  const rimPower = opts.rimPower ?? 2.05;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.30;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.32 + 0.64 * smoothstep(-0.55, 0.90, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.50);
    const topCapAtten = clamp(1 - ny * ny * 0.85, 0.15, 1.0);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 12) * metallicSpec * topCapAtten;
    const rimAmt = Math.pow(clamp(1 - Math.abs(ny * 0.52 + nz * 0.48), 0, 1), rimPower)
      * rimStrength * topCapAtten;

    const lit = (diffuse + hemi) * ao;
    let r = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.28 + base[0]), 0, 0.88);
    let g = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.28 + base[1]), 0, 0.88);
    let b = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.28 + base[2]), 0, 0.88);

    // Strictly cap linear luminance <= 0.64 on upward-facing top caps (ny > 0.45)
    if (ny > 0.45) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum > 0.62) {
        const s = 0.62 / lum;
        r *= s;
        g *= s;
        b *= s;
      }
    }

    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a sculpted loft oriented along +Y (or rotated to +Z when opts.alignZ is true). */
function buildTetherLoftGeo(
  rings: readonly LoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    alignZ?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    bakeColor?: boolean;
  } = {},
): THREE.BufferGeometry {
  const base = srgbHexToLinear(baseHex);
  const rim = srgbHexToLinear(rimHex);
  const geo = buildLoftedArmorGeo(rings, sides, base, rim, {
    capTop: opts.capTop ?? true,
    capBottom: opts.capBottom ?? true,
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
  if (opts.alignZ) {
    geo.rotateX(Math.PI * 0.5);
    geo.computeVertexNormals();
  }
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeTetherSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
}

/**
 * Builds a faceted open conduit cylinder stretching along local +Z from z = 0 to z = 1
 * with clean outward normals and UVs (u = circumferential 0..1, v = axial 0..1) for the Fresnel beam shader.
 */
function buildTetherConduitGeo(
  rStart: number,
  rEnd: number,
  radialSegs = 8,
  lengthSegs = 12,
  opts: {
    waistPinch?: number;
    fluteFreq?: number;
    fluteAmp?: number;
    flatFaceted?: boolean;
  } = {},
): THREE.BufferGeometry {
  const waist = opts.waistPinch ?? 0;
  const fluteFreq = opts.fluteFreq ?? 0;
  const fluteAmp = opts.fluteAmp ?? 0;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let l = 0; l <= lengthSegs; l++) {
    const v = l / lengthSegs;
    const pinch = 1 - waist * Math.sin(v * Math.PI);
    const rBase = lerp(rStart, rEnd, v) * pinch;
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = u * TAU;
      const flute = fluteFreq > 0 ? 1 + fluteAmp * Math.cos(a * fluteFreq) : 1;
      const r = rBase * flute;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, v);
      uv.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let l = 0; l < lengthSegs; l++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = l * stride + s;
      const b = a + 1;
      const c = (l + 1) * stride + s;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  if (opts.flatFaceted) {
    const flat = indexed.toNonIndexed();
    indexed.dispose();
    flat.computeVertexNormals();
    return flat;
  }
  indexed.computeVertexNormals();
  return indexed;
}

/**
 * Builds a beveled ring lying in the XY plane (axis along local +Z) for anchor halos,
 * discharge coils, midpoint spark rings, and fractured dark-sun eclipse rings.
 */
function buildTetherRingXYGeo(
  innerR: number,
  outerR: number,
  halfThickZ: number,
  sides = 24,
  opts: {
    scallopFreq?: number;
    scallopAmp?: number;
    arcStart?: number;
    arcSpan?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.48);
  const freq = opts.scallopFreq ?? 0;
  const amp = opts.scallopAmp ?? 0;
  const arcStart = opts.arcStart ?? 0;
  const arcSpan = opts.arcSpan ?? TAU;
  const closed = Math.abs(arcSpan - TAU) < 1e-3;
  const steps = closed ? sides : sides + 1;

  const profile: readonly [number, number][] = [
    [innerR, 0],
    [midR, halfThickZ],
    [outerR, 0],
    [midR, -halfThickZ],
  ];
  const profLen = profile.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < steps; s++) {
    const t = closed ? s / sides : s / sides;
    const a = arcStart + t * arcSpan;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    for (let p = 0; p < profLen; p++) {
      const r = profile[p][0] * (p === 2 ? mod : lerp(1, mod, 0.5));
      pos.push(ca * r, sa * r, profile[p][1]);
    }
  }

  const segs = closed ? sides : sides;
  for (let s = 0; s < segs; s++) {
    const sn = closed ? (s + 1) % sides : s + 1;
    const rowA = s * profLen;
    const rowB = sn * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  if (!closed) {
    idx.push(0, 2, 1, 0, 3, 2);
    const last = sides * profLen;
    idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeTetherSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Sweeps a faceted beveled polygon cross-section along an arbitrary 3D polyline.
 * Used for helical solar ribbons, jagged lightning-bolt strands, and spiral void ribbons.
 */
function buildTetherTubeGeo(
  points: readonly [number, number, number][],
  radii: readonly number[] | number,
  sides = 4,
  opts: {
    closed?: boolean;
    capEnds?: boolean;
    aspect?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const n = points.length;
  const closed = opts.closed ?? false;
  const capEnds = !closed && (opts.capEnds ?? true);
  const aspect = opts.aspect ?? 1.0;
  const pos: number[] = [];
  const idx: number[] = [];

  const tangents: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const tz = next[2] - prev[2];
    const len = Math.hypot(tx, ty, tz) || 1;
    tangents.push([tx / len, ty / len, tz / len]);
  }

  for (let i = 0; i < n; i++) {
    const [px, py, pz] = points[i];
    const [tx, ty, tz] = tangents[i];
    // Radial outward from Z-axis (px, py, 0) keeps helical ribbons aligned cleanly!
    let ux = px;
    let uy = py;
    let uz = 0;
    const uDotT = ux * tx + uy * ty + uz * tz;
    ux -= tx * uDotT;
    uy -= ty * uDotT;
    uz -= tz * uDotT;
    let uLen = Math.hypot(ux, uy, uz);
    if (uLen < 1e-4) {
      const refX = Math.abs(ty) < 0.9 ? 0 : 1;
      const refY = Math.abs(ty) < 0.9 ? 1 : 0;
      ux = -tz * refY;
      uy = tz * refX;
      uz = tx * refY - ty * refX;
      uLen = Math.hypot(ux, uy, uz) || 1;
    }
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    const bx = ty * uz - tz * uy;
    const by = tz * ux - tx * uz;
    const bz = tx * uy - ty * ux;

    const r = typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      pos.push(px + ux * ca + bx * sa, py + uy * ca + by * sa, pz + uz * ca + bz * sa);
    }
  }

  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const j = (i + 1) % n;
    const rowA = i * sides;
    const rowB = j * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && n >= 2) {
    const startCenter = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startCenter, sn, s);
    }
    const endCenter = pos.length / 3;
    const lastRow = (n - 1) * sides;
    pos.push(points[n - 1][0], points[n - 1][1], points[n - 1][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endCenter, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeTetherSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.34,
    });
  }
  return geo;
}

/**
 * Builds a faceted bipyramid diamond/crystal prism centered at origin aligned along local +Z.
 * Perfect for traveling diamond light-beads, sapphire anchor crystals, and obsidian soul-shards.
 */
function buildTetherCrystalGeo(
  radius: number,
  halfLenZ: number,
  sides = 6,
  opts: {
    asymmetry?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const asym = opts.asymmetry ?? 0;
  const rings: LoftRing[] = [
    { y: -halfLenZ, rx: 0.006, rz: 0.006 },
    { y: -halfLenZ * 0.32 + asym * halfLenZ, rx: radius * 0.88, rz: radius * 0.88 },
    { y: halfLenZ * 0.22 + asym * halfLenZ, rx: radius, rz: radius },
    { y: halfLenZ, rx: 0.006, rz: 0.006 },
  ];
  if (opts.shade) {
    return buildTetherLoftGeo(rings, sides, opts.shade.baseHex, opts.shade.rimHex, {
      capTop: true,
      capBottom: true,
      alignZ: true,
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return buildTetherLoftGeo(rings, sides, 0x808080, 0xb0b0b0, {
    capTop: true,
    capBottom: true,
    alignZ: true,
    bakeColor: false,
  });
}

// ============================================================================
// 2. Custom Dark-Core + Fresnel Rim Conduit ShaderMaterial (NormalBlending)
// ============================================================================

const ARC_TETHER_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ARC_TETHER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPatternKind;
  uniform float uFlowDir;
  uniform float uSpanLen;
  uniform float uSurge;
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform vec3 uVeinColor;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDirW);

    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 1.72);
    float coreDark = smoothstep(0.16, 0.78, ndv);

    // World-length-proportional axial coordinate keeps pulse wavelength crisp at 1m..28m!
    float axial = vUv.y * max(1.0, uSpanLen);
    float flow = axial * 2.4 - uTime * 6.5 * uFlowDir;

    float vein = 0.0;
    if (uPatternKind < 0.5) {
      // 0: Solar radiant fluted streaks + traveling golden surges
      float s1 = 0.5 + 0.5 * sin(vUv.x * 25.13 + sin(flow) * 0.5);
      float pulse = pow(0.5 + 0.5 * sin(flow * 0.9), 3.0);
      vein = pow(s1, 2.6) * 0.62 + pulse * 0.42;
    } else if (uPatternKind < 1.5) {
      // 1: Glacial frost-beam crystalline chevrons
      float c1 = abs(fract(vUv.x * 6.0 + axial * 0.55 - uTime * 1.1) - 0.5);
      float c2 = abs(fract(axial * 1.25 - uTime * 2.1) - 0.5);
      vein = smoothstep(0.36, 0.495, max(c1, c2)) * 0.85;
    } else if (uPatternKind < 2.5) {
      // 2: Tempest crackling electric plasma filaments
      float z1 = sin(axial * 5.2 - uTime * 16.0 + sin(vUv.x * 18.85) * 2.0);
      float z2 = cos(vUv.x * 25.13 + axial * 3.8 - uTime * 12.0);
      vein = smoothstep(0.70, 0.98, abs(z1 * 0.55 + z2 * 0.45));
    } else {
      // 3: Nightlord void-siphon reverse-flowing abyssal veins (end -> start)
      float w1 = sin(vUv.x * 18.85 + axial * 2.8 + uTime * 5.6);
      float w2 = cos(vUv.x * 12.56 - axial * 3.6 + uTime * 7.0);
      vein = smoothstep(0.66, 0.96, abs(w1 * 0.6 + w2 * 0.4));
    }

    // Crisp chromatic endpoint flare where beam locks into anchor halos/coils
    float endFlare = (1.0 - smoothstep(0.0, 0.12, vUv.y)) + smoothstep(0.88, 1.0, vUv.y);
    endFlare = clamp(endFlare, 0.0, 1.0);

    // Chromatic mix (zero complementary addition!) guarantees strictly <= 1.72 HDR and 0.000% whiteout
    vec3 rimCol = mix(uCoreColor, uRimColor * (1.02 + 0.12 * uSurge), clamp(fresnel * 1.05 + endFlare * 0.35, 0.0, 1.0));
    float veinMix = clamp(vein * (0.58 + 0.22 * uSurge) * (1.0 - coreDark * 0.42), 0.0, 0.86);
    vec3 finalRgb = min(mix(rimCol, uVeinColor * 1.02, veinMix), vec3(1.70));

    float alpha = clamp((0.72 * coreDark + 0.88 * fresnel + vein * 0.24 + endFlare * 0.20) * uOpacity, 0.0, 0.94);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

function createTetherBeamMaterial(spec: ArcTetherSpec): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const rim = new THREE.Color();
  const vein = new THREE.Color();
  setTetherHDR(core, spec.conduitCoreRgb[0], spec.conduitCoreRgb[1], spec.conduitCoreRgb[2], 0.36);
  setTetherHDR(rim, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.72);
  setTetherHDR(vein, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.68);

  return new THREE.ShaderMaterial({
    vertexShader: ARC_TETHER_VERT,
    fragmentShader: ARC_TETHER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPatternKind: { value: spec.patternKind },
      uFlowDir: { value: spec.flowDir },
      uSpanLen: { value: 4.0 },
      uSurge: { value: 0 },
      uCoreColor: { value: core },
      uRimColor: { value: rim },
      uVeinColor: { value: vein },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 3. Shared 3-Phase Tether Lifecycle Evaluator & Slot Context
// ============================================================================

interface ArcTetherPhaseState {
  phase: ArcTetherPhase;
  linkProgress: number;   // 0..1 snap-link stretch along start -> end
  startScale: number;     // startAnchor isotropic multiplier
  endScale: number;       // endAnchor isotropic multiplier (with easeOutBack overshoot!)
  beamRadialMul: number;  // beam thickness multiplier (overshoot on link, taper on sever)
  severProgress: number;  // 0..1 sever & dissolve progress
  visibility: number;     // 0..1 master opacity envelope
  surge: number;          // 0..1 active energy pulse intensity
}

interface ArcTetherBuildCtx {
  readonly kind: ArcTetherKind;
  readonly spec: ArcTetherSpec;
  readonly root: THREE.Group;
  readonly startAnchor: THREE.Group;
  readonly endAnchor: THREE.Group;
  readonly spanLayer: THREE.Group;
  readonly travelerLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly beamMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

interface ArcTetherSlot {
  readonly id: number;
  readonly kind: ArcTetherKind;
  readonly spec: ArcTetherSpec;
  readonly root: THREE.Group;
  readonly startAnchor: THREE.Group;
  readonly endAnchor: THREE.Group;
  readonly spanLayer: THREE.Group;
  readonly travelerLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly beamMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  key: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  phase: ArcTetherPhase;
  phaseAge: number;
  thickness: number;
  intensity: number;
  spanLen: number;
  phaseOffset: number;
  readonly startPos: THREE.Vector3;
  readonly endPos: THREE.Vector3;
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  readonly phaseScratch: ArcTetherPhaseState;
  readonly handle: {
    id: number;
    key: string | number | null;
    kind: ArcTetherKind;
    phase: ArcTetherPhase;
    length: number;
    active: boolean;
  };
}

function evaluateTetherPhase(slot: ArcTetherSlot, t: number): ArcTetherPhaseState {
  const out = slot.phaseScratch;
  out.phase = slot.phase;

  if (slot.phase === 'linking') {
    const u = clamp(slot.phaseAge / LINK_DURATION, 0, 1);
    const snap = easeOutExpo(clamp(u / 0.58, 0, 1));
    const bell = Math.sin(u * Math.PI);
    out.linkProgress = snap;
    out.startScale = clamp(easeOutBack(clamp(u * 1.45, 0, 1), 1.6), 0.15, 1.16);
    const endU = clamp((u - 0.34) / 0.66, 0, 1);
    out.endScale = endU > 0.001 ? clamp(easeOutBack(endU, 2.0), 0.08, 1.18) : 0.001;
    out.beamRadialMul = clamp(lerp(0.45, 1.0, snap) + 0.22 * bell, 0.25, 1.24);
    out.severProgress = 0;
    out.visibility = clamp(smoothstep(0, 0.20, u) * slot.intensity, 0, 1);
    out.surge = 0.45 + 0.55 * bell;
  } else if (slot.phase === 'active') {
    const pulse = 0.5 + 0.5 * Math.sin((t + slot.phaseOffset) * 4.4);
    out.linkProgress = 1.0;
    out.startScale = 1.0 + 0.04 * pulse;
    out.endScale = 1.0 + 0.04 * (1 - pulse);
    out.beamRadialMul = 0.96 + 0.08 * pulse;
    out.severProgress = 0;
    out.visibility = clamp(slot.intensity, 0, 1);
    out.surge = 0.35 + 0.45 * pulse;
  } else {
    const s = clamp(slot.phaseAge / SEVER_DURATION, 0, 1);
    const collapse = smoothstep(0, 1, s);
    out.linkProgress = 1.0;
    out.startScale = lerp(1.0, 0.12, collapse);
    out.endScale = lerp(1.0, 0.12, collapse);
    out.beamRadialMul = lerp(0.96, 0.08, easeOutExpo(s));
    out.severProgress = s;
    out.visibility = clamp((1 - smoothstep(0.18, 1.0, s)) * slot.intensity, 0, 1);
    out.surge = lerp(0.40, 0.0, collapse);
  }
  return out;
}

// ============================================================================
// 4. Sculpted Point-to-Point Tether Builders & Animators (4 Archetypes)
// ============================================================================

// ============================================================================
// Subagent 1 Splice Fragment: Solar Radiant Tether & Glacial Frost Chain
// (Spliced between SOLAR_GLACIAL_TETHER_SPLICE_START / END in arcTetherVfx.ts)
// ============================================================================

const SG_SOLAR_BEAD_COUNT = 3;
const SG_SOLAR_FIN_COUNT = 6;
const SG_FROST_PRONG_COUNT = 6;
const SG_FROST_LINK_COUNT = 10;
const SG_FROST_MOTE_COUNT = 8;
const SG_MAX_ANIM_HDR = 1.66;

/** Builds a smooth 3D helical polyline along z in [zStart, zEnd] with gentle end taper. */
function sgBuildHelixPoints(
  turns: number,
  steps: number,
  rEdge: number,
  rMid: number,
  phase: number,
  zStart: number,
  zEnd: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = phase + u * turns * TAU;
    const bell = Math.sin(u * Math.PI);
    const r = lerp(rEdge, rMid, bell);
    const z = lerp(zStart, zEnd, u);
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r, z]);
  }
  return pts;
}

/** Builds a tapered radius array for helical ribbons so endpoints meld into anchor hubs. */
function sgBuildTaperedRadii(steps: number, rTip: number, rMid: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const env = Math.pow(Math.sin(u * Math.PI), 0.55);
    out.push(lerp(rTip, rMid, env));
  }
  return out;
}

/**
 * Builds one sculpted gilt solar anchor halo (radius <= 0.40) mounted at z = 0 of `parent`.
 * Includes scalloped burnished-gold outer halo, 6 tapered sun-fin blades + amber veins,
 * counter-rotating inner solar-gold ring, gilt collar, and dark-ochre faceted socket hub.
 */
function sgBuildSolarAnchor(
  ctx: ArcTetherBuildCtx,
  parent: THREE.Group,
  prefix: 'start' | 'end',
  dirSign: number,
  sharedGeos: {
    outerHalo: THREE.BufferGeometry;
    innerHalo: THREE.BufferGeometry;
    socketHub: THREE.BufferGeometry;
    socketCollar: THREE.BufferGeometry;
    finBlade: THREE.BufferGeometry;
    finAccent: THREE.BufferGeometry;
  },
): { outerRotor: THREE.Group; innerRotor: THREE.Group } {
  const outerRotor = new THREE.Group();
  outerRotor.name = `sg_solar_${prefix}_outer_rotor`;
  parent.add(outerRotor);

  const outerHaloMesh = new THREE.Mesh(sharedGeos.outerHalo, ctx.shadedMat);
  outerHaloMesh.name = `sg_solar_${prefix}_halo_outer`;
  outerRotor.add(outerHaloMesh);

  for (let i = 0; i < SG_SOLAR_FIN_COUNT; i++) {
    const finGroup = new THREE.Group();
    finGroup.name = `sg_solar_${prefix}_fin_group_${i}`;
    finGroup.rotation.z = (i / SG_SOLAR_FIN_COUNT) * TAU;

    const bladeMesh = new THREE.Mesh(sharedGeos.finBlade, ctx.shadedMat);
    bladeMesh.name = `sg_solar_${prefix}_fin_blade_${i}`;
    finGroup.add(bladeMesh);

    const accentMesh = new THREE.Mesh(sharedGeos.finAccent, ctx.secondaryMat);
    accentMesh.name = `sg_solar_${prefix}_fin_accent_${i}`;
    finGroup.add(accentMesh);

    outerRotor.add(finGroup);
  }

  const innerRotor = new THREE.Group();
  innerRotor.name = `sg_solar_${prefix}_inner_rotor`;
  parent.add(innerRotor);

  const innerHaloMesh = new THREE.Mesh(sharedGeos.innerHalo, ctx.primaryMat);
  innerHaloMesh.name = `sg_solar_${prefix}_halo_inner`;
  innerHaloMesh.position.z = dirSign * 0.012;
  innerRotor.add(innerHaloMesh);

  const hubMesh = new THREE.Mesh(sharedGeos.socketHub, ctx.darkCoreMat);
  hubMesh.name = `sg_solar_${prefix}_socket_hub`;
  if (dirSign < 0) hubMesh.rotation.x = Math.PI;
  parent.add(hubMesh);

  const collarMesh = new THREE.Mesh(sharedGeos.socketCollar, ctx.shadedMat);
  collarMesh.name = `sg_solar_${prefix}_socket_collar`;
  collarMesh.position.z = dirSign * 0.052;
  parent.add(collarMesh);

  return { outerRotor, innerRotor };
}

function buildSolarTetherSlot(ctx: ArcTetherBuildCtx): void {
  // 1. Shared anchor geometries (strictly maxR <= 0.40)
  const outerHaloGeo = ctx.trackGeo(
    buildTetherRingXYGeo(0.28, 0.378, 0.04, 16, {
      scallopFreq: 8,
      scallopAmp: 0.055,
      shade: { baseHex: 0x8c5616, rimHex: 0xdca434, metallicSpec: 0.42, aoStrength: 0.25 },
    }),
  );
  const innerHaloGeo = ctx.trackGeo(
    buildTetherRingXYGeo(0.19, 0.25, 0.026, 16, {
      scallopFreq: 8,
      scallopAmp: 0.04,
    }),
  );
  const socketHubRings: LoftRing[] = [
    { y: -0.065, rx: 0.032, rz: 0.032 },
    { y: -0.025, rx: 0.138, rz: 0.138 },
    { y: 0.045, rx: 0.132, rz: 0.132 },
    { y: 0.110, rx: 0.088, rz: 0.088 },
  ];
  const socketHubGeo = ctx.trackGeo(
    buildTetherLoftGeo(socketHubRings, 8, 0x302010, 0x583818, {
      capTop: true,
      capBottom: true,
      alignZ: true,
      bakeColor: false,
    }),
  );
  const socketCollarGeo = ctx.trackGeo(
    buildTetherRingXYGeo(0.114, 0.158, 0.022, 8, {
      shade: { baseHex: 0x764512, rimHex: 0xd49c2e, metallicSpec: 0.40, aoStrength: 0.26 },
    }),
  );
  const finBladeRings: LoftRing[] = [
    { y: 0.236, rx: 0.024, rz: 0.018 },
    { y: 0.286, rx: 0.035, rz: 0.022 },
    { y: 0.348, rx: 0.019, rz: 0.014 },
    { y: 0.396, rx: 0.004, rz: 0.004 },
  ];
  const finBladeGeo = ctx.trackGeo(
    buildTetherLoftGeo(finBladeRings, 4, 0x945b18, 0xe2ae3c, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.24,
      metallicSpec: 0.44,
    }),
  );
  const finAccentRings: LoftRing[] = [
    { y: 0.250, rx: 0.012, rz: 0.025 },
    { y: 0.296, rx: 0.015, rz: 0.026 },
    { y: 0.364, rx: 0.003, rz: 0.006 },
  ];
  const finAccentGeo = ctx.trackGeo(
    buildTetherLoftGeo(finAccentRings, 4, 0xc87020, 0xf2b040, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
    }),
  );

  const anchorGeos = {
    outerHalo: outerHaloGeo,
    innerHalo: innerHaloGeo,
    socketHub: socketHubGeo,
    socketCollar: socketCollarGeo,
    finBlade: finBladeGeo,
    finAccent: finAccentGeo,
  };
  const startRotors = sgBuildSolarAnchor(ctx, ctx.startAnchor, 'start', 1, anchorGeos);
  const endRotors = sgBuildSolarAnchor(ctx, ctx.endAnchor, 'end', -1, anchorGeos);
  ctx.parts.sgSolarStartOuter = startRotors.outerRotor;
  ctx.parts.sgSolarStartInner = startRotors.innerRotor;
  ctx.parts.sgSolarEndOuter = endRotors.outerRotor;
  ctx.parts.sgSolarEndInner = endRotors.innerRotor;

  // 2. Span layer (z = 0..1 stretched by activeLen; XY <= 0.24)
  const conduitGeo = ctx.trackGeo(
    buildTetherConduitGeo(0.115, 0.115, 8, 12, { fluteFreq: 4, fluteAmp: 0.06 }),
  );
  const conduitMesh = new THREE.Mesh(conduitGeo, ctx.beamMat);
  conduitMesh.name = 'sg_solar_span_conduit';
  ctx.spanLayer.add(conduitMesh);

  const spineGeo = ctx.trackGeo(buildTetherConduitGeo(0.052, 0.052, 8, 6));
  const spineMesh = new THREE.Mesh(spineGeo, ctx.darkCoreMat);
  spineMesh.name = 'sg_solar_span_spine';
  ctx.spanLayer.add(spineMesh);

  const helixGroup = new THREE.Group();
  helixGroup.name = 'sg_solar_ribbon_helix';
  ctx.spanLayer.add(helixGroup);
  ctx.parts.sgSolarHelix = helixGroup;

  const helixSteps = 56;
  const ribbonRadii = sgBuildTaperedRadii(helixSteps, 0.007, 0.023);
  const ptsA = sgBuildHelixPoints(2.5, helixSteps, 0.18, 0.215, 0, 0.02, 0.98);
  const ptsB = sgBuildHelixPoints(2.5, helixSteps, 0.18, 0.215, Math.PI, 0.02, 0.98);

  const ribbonAGeo = ctx.trackGeo(
    buildTetherTubeGeo(ptsA, ribbonRadii, 4, { aspect: 0.42, capEnds: true }),
  );
  const ribbonAMesh = new THREE.Mesh(ribbonAGeo, ctx.primaryMat);
  ribbonAMesh.name = 'sg_solar_ribbon_primary';
  helixGroup.add(ribbonAMesh);

  const ribbonBGeo = ctx.trackGeo(
    buildTetherTubeGeo(ptsB, ribbonRadii, 4, { aspect: 0.42, capEnds: true }),
  );
  const ribbonBMesh = new THREE.Mesh(ribbonBGeo, ctx.secondaryMat);
  ribbonBMesh.name = 'sg_solar_ribbon_secondary';
  helixGroup.add(ribbonBMesh);

  // 3. Traveler layer: 3 sculpted diamond light-beads (isotropic, unstretched)
  const beadCrystalGeo = ctx.trackGeo(buildTetherCrystalGeo(0.11, 0.22, 8));
  const beadCollarGeo = ctx.trackGeo(
    buildTetherRingXYGeo(0.12, 0.17, 0.022, 8, {
      shade: { baseHex: 0x8c5616, rimHex: 0xe2ae3c, metallicSpec: 0.44, aoStrength: 0.24 },
    }),
  );
  const beadCoreGeo = ctx.trackGeo(buildTetherCrystalGeo(0.056, 0.12, 8));
  const beadWakeGeo = ctx.trackGeo(buildTetherRingXYGeo(0.064, 0.094, 0.012, 8));

  const beads: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_BEAD_COUNT; i++) {
    const beadGroup = new THREE.Group();
    beadGroup.name = `sg_solar_bead_${i}`;

    const crystalMesh = new THREE.Mesh(beadCrystalGeo, ctx.primaryMat);
    crystalMesh.name = `sg_solar_bead_crystal_${i}`;
    beadGroup.add(crystalMesh);

    const collarMesh = new THREE.Mesh(beadCollarGeo, ctx.shadedMat);
    collarMesh.name = `sg_solar_bead_collar_${i}`;
    beadGroup.add(collarMesh);

    const coreMesh = new THREE.Mesh(beadCoreGeo, ctx.darkCoreMat);
    coreMesh.name = `sg_solar_bead_core_${i}`;
    beadGroup.add(coreMesh);

    const wakeMesh = new THREE.Mesh(beadWakeGeo, ctx.secondaryMat);
    wakeMesh.name = `sg_solar_bead_wake_${i}`;
    wakeMesh.position.z = -0.105;
    beadGroup.add(wakeMesh);

    ctx.travelerLayer.add(beadGroup);
    beads.push(beadGroup);
  }
  ctx.partLists.sgSolarBeads = beads;
}

function animateSolarTether(slot: ArcTetherSlot, ph: ArcTetherPhaseState, t: number): void {
  const th = slot.thickness;
  const activeLen = Math.max(0.05, slot.spanLen * ph.linkProgress);
  const time = t + slot.phaseOffset;

  // Strictly clamped HDR <= 1.66 (anti-whiteout) and clean opacity envelope
  const priGain = 0.94 + 0.08 * ph.surge;
  const secGain = 0.92 + 0.10 * ph.surge;
  setTetherHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priGain,
    slot.primaryRgb[1] * priGain,
    slot.primaryRgb[2] * priGain,
    SG_MAX_ANIM_HDR,
  );
  setTetherHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secGain,
    slot.secondaryRgb[1] * secGain,
    slot.secondaryRgb[2] * secGain,
    SG_MAX_ANIM_HDR - 0.02,
  );
  slot.shadedMat.opacity = clamp(ph.visibility, 0, 1);
  slot.primaryMat.opacity = clamp(0.90 * ph.visibility, 0, 0.94);
  slot.secondaryMat.opacity = clamp(0.84 * ph.visibility, 0, 0.90);
  slot.darkCoreMat.opacity = clamp(0.95 * ph.visibility, 0, 0.96);

  // Counter-rotating anchor halos & sun-fin rings
  const spinBase = time * (1.35 + 0.45 * ph.surge);
  const startOuter = slot.parts.sgSolarStartOuter;
  const startInner = slot.parts.sgSolarStartInner;
  const endOuter = slot.parts.sgSolarEndOuter;
  const endInner = slot.parts.sgSolarEndInner;
  if (startOuter) startOuter.rotation.z = spinBase;
  if (startInner) startInner.rotation.z = -spinBase * 1.45;
  if (endOuter) endOuter.rotation.z = -spinBase;
  if (endInner) endInner.rotation.z = spinBase * 1.45;

  // Spinning twin helical solar ribbons
  const helix = slot.parts.sgSolarHelix;
  if (helix) {
    helix.rotation.z = time * (2.6 + 0.8 * ph.surge);
  }

  // Traveling sculpted diamond light-beads (start -> end, frac 0.06 -> 0.94)
  const beads = slot.partLists.sgSolarBeads;
  if (beads) {
    const travelRate = clamp(2.8 / Math.max(1.2, slot.spanLen), 0.24, 0.92);
    const linkAppear = smoothstep(0.20, 0.88, ph.linkProgress);
    const severCollapse = 1 - smoothstep(0.05, 0.95, ph.severProgress);

    for (let i = 0; i < beads.length; i++) {
      const bead = beads[i];
      const rawU = (time * travelRate + i / SG_SOLAR_BEAD_COUNT) % 1;
      const u = rawU < 0 ? rawU + 1 : rawU;
      const frac = lerp(0.06, 0.94, u);
      const edgeEnv = smoothstep(0.06, 0.16, frac) * (1 - smoothstep(0.84, 0.94, frac));
      const pulse = 1 + 0.12 * ph.surge * (0.5 + 0.5 * Math.sin(time * 7.2 + i * 2.1));
      const s = th * edgeEnv * linkAppear * pulse * lerp(1.0, 0.18, ph.severProgress);

      const show = s > 0.025 && ph.visibility > 0.01 && severCollapse > 0.01;
      bead.visible = show;
      if (!show) continue;

      // Clean bounded sever dispersion (radial <= 0.16 + 0.17 * s <= 0.34)
      const dispR = ph.severProgress * 0.16 * th;
      const dispAngle = (i / SG_SOLAR_BEAD_COUNT) * TAU + time * 2.4;
      bead.position.set(
        Math.cos(dispAngle) * dispR,
        Math.sin(dispAngle) * dispR,
        frac * activeLen,
      );
      bead.rotation.set(
        ph.severProgress * 0.65 * Math.sin(dispAngle),
        ph.severProgress * 0.65 * Math.cos(dispAngle),
        time * 3.1 + i * 2.094,
      );
      bead.scale.setScalar(s);
    }
  }
}

// ============================================================================
// Glacial Frost Chain (`glacial_frost_chain`)
// ============================================================================

/**
 * Builds one beveled elongated hexagonal cryo-shard chain ring lying in the XZ plane
 * (elongated along local +Z, max radial extent <= 0.17 at unit scale).
 */
function sgBuildCryoLinkGeo(
  innerR: number,
  outerR: number,
  halfThickY: number,
  stretchZ: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number },
): THREE.BufferGeometry {
  const geo = buildTetherRingXYGeo(innerR, outerR, halfThickY, 6);
  // Align hex vertices along +/-Y, elongate into shackle, then tilt into XZ plane
  geo.rotateZ(Math.PI * 0.5);
  geo.scale(1.0, stretchZ, 1.0);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  if (shade) {
    return bakeTetherSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.24,
      metallicSpec: shade.metallicSpec ?? 0.42,
    });
  }
  return geo;
}

/**
 * Builds one faceted sapphire-ice anchor crystal cluster (radius <= 0.38).
 * Includes central pointed hexagonal sapphire crystal + dark cryo heart,
 * 6 angled outer crystal prongs with inner frost facets, and beveled hex frost-compass ring.
 */
function sgBuildGlacialAnchor(
  ctx: ArcTetherBuildCtx,
  parent: THREE.Group,
  prefix: 'start' | 'end',
  dirSign: number,
  sharedGeos: {
    coreCrystalPos: THREE.BufferGeometry;
    coreCrystalNeg: THREE.BufferGeometry;
    darkHeart: THREE.BufferGeometry;
    prongCrystal: THREE.BufferGeometry;
    prongFacet: THREE.BufferGeometry;
    compassRing: THREE.BufferGeometry;
    compassBezel: THREE.BufferGeometry;
  },
): { crown: THREE.Group; compassRotor: THREE.Group } {
  const coreMesh = new THREE.Mesh(
    dirSign > 0 ? sharedGeos.coreCrystalPos : sharedGeos.coreCrystalNeg,
    ctx.shadedMat,
  );
  coreMesh.name = `sg_glacial_${prefix}_core_crystal`;
  parent.add(coreMesh);

  const heartMesh = new THREE.Mesh(sharedGeos.darkHeart, ctx.darkCoreMat);
  heartMesh.name = `sg_glacial_${prefix}_dark_heart`;
  parent.add(heartMesh);

  const crown = new THREE.Group();
  crown.name = `sg_glacial_${prefix}_prong_crown`;
  parent.add(crown);

  for (let i = 0; i < SG_FROST_PRONG_COUNT; i++) {
    const a = (i / SG_FROST_PRONG_COUNT) * TAU;
    const armPivot = new THREE.Group();
    armPivot.name = `sg_glacial_${prefix}_prong_pivot_${i}`;
    armPivot.rotation.z = a;

    const prongHolder = new THREE.Group();
    prongHolder.name = `sg_glacial_${prefix}_prong_holder_${i}`;
    prongHolder.position.set(0, 0.195, -dirSign * 0.035);
    // Tilt slightly toward the tether span so tip stays at r <= 0.378
    prongHolder.rotation.x = dirSign * 0.56;

    const prongMesh = new THREE.Mesh(sharedGeos.prongCrystal, ctx.shadedMat);
    prongMesh.name = `sg_glacial_${prefix}_prong_crystal_${i}`;
    prongHolder.add(prongMesh);

    const facetMesh = new THREE.Mesh(sharedGeos.prongFacet, ctx.primaryMat);
    facetMesh.name = `sg_glacial_${prefix}_prong_facet_${i}`;
    facetMesh.position.set(0, 0.015, dirSign * 0.012);
    prongHolder.add(facetMesh);

    armPivot.add(prongHolder);
    crown.add(armPivot);
  }

  const compassRotor = new THREE.Group();
  compassRotor.name = `sg_glacial_${prefix}_compass_rotor`;
  parent.add(compassRotor);

  const compassRingMesh = new THREE.Mesh(sharedGeos.compassRing, ctx.secondaryMat);
  compassRingMesh.name = `sg_glacial_${prefix}_compass_ring`;
  compassRingMesh.position.z = dirSign * 0.02;
  compassRotor.add(compassRingMesh);

  const bezelMesh = new THREE.Mesh(sharedGeos.compassBezel, ctx.shadedMat);
  bezelMesh.name = `sg_glacial_${prefix}_compass_bezel`;
  bezelMesh.rotation.z = Math.PI / 6;
  bezelMesh.position.z = -dirSign * 0.01;
  compassRotor.add(bezelMesh);

  return { crown, compassRotor };
}

function buildGlacialChainSlot(ctx: ArcTetherBuildCtx): void {
  // 1. Shared anchor crystal cluster geometries (strictly maxR <= 0.38)
  const coreCrystalPosGeo = ctx.trackGeo(
    buildTetherCrystalGeo(0.15, 0.24, 6, {
      asymmetry: 0.10,
      shade: { baseHex: 0x1e4c78, rimHex: 0x7ad0f4, metallicSpec: 0.40, aoStrength: 0.24 },
    }),
  );
  const coreCrystalNegGeo = ctx.trackGeo(
    buildTetherCrystalGeo(0.15, 0.24, 6, {
      asymmetry: -0.10,
      shade: { baseHex: 0x1e4c78, rimHex: 0x7ad0f4, metallicSpec: 0.40, aoStrength: 0.24 },
    }),
  );
  const darkHeartGeo = ctx.trackGeo(buildTetherCrystalGeo(0.082, 0.145, 6));

  const prongRings: LoftRing[] = [
    { y: 0.0, rx: 0.022, rz: 0.022 },
    { y: 0.055, rx: 0.042, rz: 0.034 },
    { y: 0.135, rx: 0.028, rz: 0.022 },
    { y: 0.212, rx: 0.004, rz: 0.004 },
  ];
  const prongCrystalGeo = ctx.trackGeo(
    buildTetherLoftGeo(prongRings, 6, 0x1a4874, 0x7cd4f6, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.24,
      metallicSpec: 0.42,
    }),
  );
  const facetRings: LoftRing[] = [
    { y: 0.018, rx: 0.015, rz: 0.014 },
    { y: 0.078, rx: 0.022, rz: 0.018 },
    { y: 0.168, rx: 0.003, rz: 0.003 },
  ];
  const prongFacetGeo = ctx.trackGeo(
    buildTetherLoftGeo(facetRings, 6, 0x40b8f0, 0x90e8ff, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
    }),
  );
  const compassRingGeo = ctx.trackGeo(buildTetherRingXYGeo(0.26, 0.355, 0.025, 6));
  const compassBezelGeo = ctx.trackGeo(
    buildTetherRingXYGeo(0.322, 0.375, 0.020, 6, {
      shade: { baseHex: 0x163c62, rimHex: 0x62bce8, metallicSpec: 0.38, aoStrength: 0.25 },
    }),
  );

  const anchorGeos = {
    coreCrystalPos: coreCrystalPosGeo,
    coreCrystalNeg: coreCrystalNegGeo,
    darkHeart: darkHeartGeo,
    prongCrystal: prongCrystalGeo,
    prongFacet: prongFacetGeo,
    compassRing: compassRingGeo,
    compassBezel: compassBezelGeo,
  };
  const startParts = sgBuildGlacialAnchor(ctx, ctx.startAnchor, 'start', 1, anchorGeos);
  const endParts = sgBuildGlacialAnchor(ctx, ctx.endAnchor, 'end', -1, anchorGeos);
  ctx.parts.sgGlacialStartCrown = startParts.crown;
  ctx.parts.sgGlacialStartCompass = startParts.compassRotor;
  ctx.parts.sgGlacialEndCrown = endParts.crown;
  ctx.parts.sgGlacialEndCompass = endParts.compassRotor;

  // 2. Span layer: frosted cyan-silver inner frost-beam conduit + cryo-core + twin ice-sheath rails
  const frostConduitGeo = ctx.trackGeo(
    buildTetherConduitGeo(0.088, 0.088, 6, 12, { flatFaceted: true }),
  );
  const frostConduitMesh = new THREE.Mesh(frostConduitGeo, ctx.beamMat);
  frostConduitMesh.name = 'sg_glacial_span_conduit';
  ctx.spanLayer.add(frostConduitMesh);

  const cryoCoreGeo = ctx.trackGeo(
    buildTetherConduitGeo(0.040, 0.040, 6, 6, { flatFaceted: true }),
  );
  const cryoCoreMesh = new THREE.Mesh(cryoCoreGeo, ctx.darkCoreMat);
  cryoCoreMesh.name = 'sg_glacial_span_core';
  ctx.spanLayer.add(cryoCoreMesh);

  const sheathGroup = new THREE.Group();
  sheathGroup.name = 'sg_glacial_sheath_helix';
  ctx.spanLayer.add(sheathGroup);
  ctx.parts.sgGlacialHelix = sheathGroup;

  const sheathSteps = 44;
  const sheathRadii = sgBuildTaperedRadii(sheathSteps, 0.005, 0.015);
  const sheathPtsA = sgBuildHelixPoints(1.5, sheathSteps, 0.142, 0.155, 0, 0.02, 0.98);
  const sheathPtsB = sgBuildHelixPoints(1.5, sheathSteps, 0.142, 0.155, Math.PI, 0.02, 0.98);

  const sheathAGeo = ctx.trackGeo(
    buildTetherTubeGeo(sheathPtsA, sheathRadii, 4, { aspect: 0.55, capEnds: true }),
  );
  const sheathAMesh = new THREE.Mesh(sheathAGeo, ctx.secondaryMat);
  sheathAMesh.name = 'sg_glacial_sheath_rail_a';
  sheathGroup.add(sheathAMesh);

  const sheathBGeo = ctx.trackGeo(
    buildTetherTubeGeo(sheathPtsB, sheathRadii, 4, { aspect: 0.55, capEnds: true }),
  );
  const sheathBMesh = new THREE.Mesh(sheathBGeo, ctx.secondaryMat);
  sheathBMesh.name = 'sg_glacial_sheath_rail_b';
  sheathGroup.add(sheathBMesh);

  // 3. Traveler layer: 10 interlocking cryo-shard links + 8 orbiting frost motes (isotropic)
  const linkShackleGeo = ctx.trackGeo(
    sgBuildCryoLinkGeo(0.106, 0.168, 0.030, 1.52, {
      baseHex: 0x225a88,
      rimHex: 0x8ad8f8,
      metallicSpec: 0.42,
      aoStrength: 0.24,
    }),
  );
  const linkCoreGeo = ctx.trackGeo(sgBuildCryoLinkGeo(0.088, 0.112, 0.018, 1.48));

  const links: THREE.Object3D[] = [];
  for (let i = 0; i < SG_FROST_LINK_COUNT; i++) {
    const linkGroup = new THREE.Group();
    linkGroup.name = `sg_glacial_chain_link_${i}`;

    const shackleMesh = new THREE.Mesh(linkShackleGeo, ctx.shadedMat);
    shackleMesh.name = `sg_glacial_chain_shackle_${i}`;
    linkGroup.add(shackleMesh);

    const coreLinkMesh = new THREE.Mesh(linkCoreGeo, ctx.primaryMat);
    coreLinkMesh.name = `sg_glacial_chain_core_${i}`;
    linkGroup.add(coreLinkMesh);

    ctx.travelerLayer.add(linkGroup);
    links.push(linkGroup);
  }
  ctx.partLists.sgFrostLinks = links;

  const moteGlowGeo = ctx.trackGeo(buildTetherCrystalGeo(0.042, 0.085, 6));
  const moteShadedGeo = ctx.trackGeo(
    buildTetherCrystalGeo(0.042, 0.085, 6, {
      shade: { baseHex: 0x2a6696, rimHex: 0x94e0ff, metallicSpec: 0.40, aoStrength: 0.22 },
    }),
  );

  const motes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_FROST_MOTE_COUNT; i++) {
    const useShaded = (i & 1) === 1;
    const moteMesh = new THREE.Mesh(
      useShaded ? moteShadedGeo : moteGlowGeo,
      useShaded ? ctx.shadedMat : ctx.secondaryMat,
    );
    moteMesh.name = `sg_glacial_frost_mote_${i}`;
    ctx.travelerLayer.add(moteMesh);
    motes.push(moteMesh);
  }
  ctx.partLists.sgFrostMotes = motes;
}

function animateGlacialChain(slot: ArcTetherSlot, ph: ArcTetherPhaseState, t: number): void {
  const th = slot.thickness;
  const activeLen = Math.max(0.05, slot.spanLen * ph.linkProgress);
  const time = t + slot.phaseOffset;

  // Strictly clamped HDR <= 1.66 and clean opacity dissolve
  const priGain = 0.93 + 0.08 * ph.surge;
  const secGain = 0.92 + 0.08 * ph.surge;
  setTetherHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priGain,
    slot.primaryRgb[1] * priGain,
    slot.primaryRgb[2] * priGain,
    SG_MAX_ANIM_HDR,
  );
  setTetherHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secGain,
    slot.secondaryRgb[1] * secGain,
    slot.secondaryRgb[2] * secGain,
    SG_MAX_ANIM_HDR - 0.02,
  );
  slot.shadedMat.opacity = clamp(ph.visibility, 0, 1);
  slot.primaryMat.opacity = clamp(0.90 * ph.visibility, 0, 0.94);
  slot.secondaryMat.opacity = clamp(0.84 * ph.visibility, 0, 0.90);
  slot.darkCoreMat.opacity = clamp(0.95 * ph.visibility, 0, 0.96);

  // Crystalline anchor rotation (slow, crisp counter-twist)
  const slowSpin = time * (0.68 + 0.25 * ph.surge);
  const startCrown = slot.parts.sgGlacialStartCrown;
  const startCompass = slot.parts.sgGlacialStartCompass;
  const endCrown = slot.parts.sgGlacialEndCrown;
  const endCompass = slot.parts.sgGlacialEndCompass;
  if (startCrown) startCrown.rotation.z = slowSpin * 0.55;
  if (startCompass) startCompass.rotation.z = -slowSpin * 1.15;
  if (endCrown) endCrown.rotation.z = -slowSpin * 0.55;
  if (endCompass) endCompass.rotation.z = slowSpin * 1.15;

  // Slow rotation on twin crystalline ice-sheath rails
  const sheathHelix = slot.parts.sgGlacialHelix;
  if (sheathHelix) {
    sheathHelix.rotation.z = time * (1.15 + 0.35 * ph.surge);
  }

  // Articulated interlocking cryo-shard link chain (hides excess links on short spans < 2.5m)
  const links = slot.partLists.sgFrostLinks;
  if (links) {
    const baseLinkScale = th * clamp(0.78 + (slot.spanLen - 4.0) * 0.022, 0.72, 1.24);
    const usableLen = activeLen * 0.84;
    const minSpacing = 0.42 * Math.max(0.45, baseLinkScale);
    const visibleCount = clamp(Math.floor(usableLen / minSpacing), 0, SG_FROST_LINK_COUNT);
    const linkAppear = smoothstep(0.10, 0.65, ph.linkProgress);
    const severScale = lerp(1.0, 0.16, ph.severProgress);

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      if (i >= visibleCount || ph.visibility <= 0.01 || linkAppear <= 0.01) {
        link.visible = false;
        continue;
      }

      const frac = visibleCount === 1
        ? 0.50
        : lerp(0.08, 0.92, i / (visibleCount - 1));
      const snapGate = smoothstep(Math.max(0, frac - 0.14), frac + 0.04, ph.linkProgress);
      const pulse = 1 + 0.05 * ph.surge * Math.sin(time * 5.2 - i * 0.65);
      const s = baseLinkScale * snapGate * pulse * severScale;

      if (s <= 0.025) {
        link.visible = false;
        continue;
      }
      link.visible = true;

      // Bounded radial sever shatter (<= 0.14 + 0.168 * 1.24 * 0.85 <= 0.32)
      const dispR = ph.severProgress * 0.14 * th;
      const dispA = i * 2.39996 + time * 1.8;
      link.position.set(
        Math.cos(dispA) * dispR,
        Math.sin(dispA) * dispR,
        frac * activeLen,
      );
      // Alternating 0 deg and 90 deg around local Z for true interlocking shackle silhouette
      const baseRotZ = (i & 1) * (Math.PI * 0.5)
        + time * 0.32
        + Math.sin(time * 1.7 + i * 0.5) * 0.12;
      link.rotation.set(
        ph.severProgress * 0.75 * Math.sin(dispA),
        ph.severProgress * 0.75 * Math.cos(dispA),
        baseRotZ,
      );
      link.scale.setScalar(s);
    }
  }

  // 8 Orbiting faceted hexagonal frost motes drifting start -> end at r = 0.24..0.31
  const motes = slot.partLists.sgFrostMotes;
  if (motes) {
    const driftRate = clamp(2.1 / Math.max(1.2, slot.spanLen), 0.18, 0.72);
    const linkAppear = smoothstep(0.22, 0.90, ph.linkProgress);
    const severScale = lerp(1.0, 0.15, ph.severProgress);

    for (let i = 0; i < motes.length; i++) {
      const mote = motes[i];
      const rawU = (time * driftRate + i / SG_FROST_MOTE_COUNT) % 1;
      const u = rawU < 0 ? rawU + 1 : rawU;
      const frac = lerp(0.06, 0.94, u);
      const edgeEnv = smoothstep(0.06, 0.16, frac) * (1 - smoothstep(0.84, 0.94, frac));
      const s = th * edgeEnv * linkAppear * (0.88 + 0.16 * (i % 3) * 0.5) * severScale;

      if (s <= 0.025 || ph.visibility <= 0.01) {
        mote.visible = false;
        continue;
      }
      mote.visible = true;

      const orbitBase = lerp(0.24, 0.31, (i % 4) / 3);
      const orbitR = (orbitBase + ph.severProgress * 0.065) * th;
      const orbitA = time * (1.85 + (i % 3) * 0.35) * ((i & 1) === 0 ? 1 : -1) + i * 0.7854;
      mote.position.set(
        Math.cos(orbitA) * orbitR,
        Math.sin(orbitA) * orbitR,
        frac * activeLen,
      );
      mote.rotation.set(
        0.35 * Math.sin(time * 2.4 + i),
        0.35 * Math.cos(time * 2.1 + i),
        orbitA + time * 1.9,
      );
      mote.scale.setScalar(s);
    }
  }
}

// ============================================================================
// Tempest Chain Lightning & Nightlord Void Siphon (Sculpted Tether Archetypes)
// ============================================================================

const TN_SPARK_FRACS: readonly number[] = [0.26, 0.50, 0.74];
const TN_BOLT_RADIAL_PHASES: readonly number[] = [0.0, 2.094, 4.189];
const TN_SOUL_SHARD_COUNT = 6;
const TN_ECLIPSE_SEGMENTS = 4;

// Deterministic jagged radial-angular profile for the bold primary tempest bolt (19 verts = 18 segs)
const TN_PRIMARY_BOLT_R: readonly number[] = [
  0.042, 0.105, 0.056, 0.168, 0.072, 0.194, 0.064, 0.182, 0.088, 0.196,
  0.062, 0.178, 0.082, 0.192, 0.068, 0.158, 0.054, 0.102, 0.042,
];
const TN_PRIMARY_BOLT_DA: readonly number[] = [
  0.00, 0.42, -0.36, 0.58, -0.44, 0.62, -0.52, 0.48, -0.40, 0.64,
  -0.46, 0.54, -0.50, 0.44, -0.38, 0.52, -0.34, 0.30, 0.00,
];

// Deterministic jagged crackling profiles for the 2 secondary arc-filaments (21 verts = 20 segs)
const TN_SEC_ARC_A_R: readonly number[] = [
  0.065, 0.148, 0.228, 0.156, 0.248, 0.162, 0.252, 0.146, 0.242, 0.168,
  0.254, 0.152, 0.246, 0.164, 0.250, 0.148, 0.238, 0.160, 0.218, 0.142, 0.065,
];
const TN_SEC_ARC_B_R: readonly number[] = [
  0.065, 0.142, 0.216, 0.164, 0.244, 0.148, 0.250, 0.170, 0.246, 0.144,
  0.252, 0.166, 0.240, 0.150, 0.248, 0.162, 0.236, 0.146, 0.212, 0.138, 0.065,
];

function tnBuildTempestCoil(
  ctx: ArcTetherBuildCtx,
  parent: THREE.Group,
  side: 'start' | 'end',
): void {
  const zDir = side === 'end' ? -1 : 1;
  const tag = side === 'start' ? 'Start' : 'End';

  // 1. Stepped outer forged antique-bronze insulator ring (r = 0.28..0.38, maxR <= 0.394)
  const outerCoil = new THREE.Mesh(
    ctx.trackGeo(
      buildTetherRingXYGeo(0.28, 0.38, 0.042, 16, {
        scallopFreq: 8,
        scallopAmp: 0.032,
        shade: {
          baseHex: 0x5a4626,
          rimHex: 0xc69840,
          metallicSpec: 0.42,
          aoStrength: 0.26,
        },
      }),
    ),
    ctx.shadedMat,
  );
  outerCoil.name = `tn_tempest_${side}_outer_bronze_ring`;
  outerCoil.position.z = -0.026 * zDir;
  parent.add(outerCoil);
  ctx.parts[`tn${tag}OuterCoil`] = outerCoil;

  // 2. Stepped inner antique-bronze & storm-steel insulator ring (r = 0.22..0.315)
  const innerCoil = new THREE.Mesh(
    ctx.trackGeo(
      buildTetherRingXYGeo(0.22, 0.315, 0.052, 12, {
        scallopFreq: 4,
        scallopAmp: 0.025,
        shade: {
          baseHex: 0x4c3b20,
          rimHex: 0xc09038,
          metallicSpec: 0.40,
          aoStrength: 0.28,
        },
      }),
    ),
    ctx.shadedMat,
  );
  innerCoil.name = `tn_tempest_${side}_inner_bronze_ring`;
  innerCoil.position.z = 0.036 * zDir;
  parent.add(innerCoil);
  ctx.parts[`tn${tag}InnerCoil`] = innerCoil;

  // 3. Storm-steel collar bezel seating the conductive hub (r = 0.135..0.185)
  const steelBezel = new THREE.Mesh(
    ctx.trackGeo(
      buildTetherRingXYGeo(0.135, 0.185, 0.038, 8, {
        shade: {
          baseHex: 0x303c52,
          rimHex: 0x6ea0dc,
          metallicSpec: 0.44,
          aoStrength: 0.26,
        },
      }),
    ),
    ctx.shadedMat,
  );
  steelBezel.name = `tn_tempest_${side}_steel_bezel`;
  steelBezel.position.z = 0.014 * zDir;
  parent.add(steelBezel);

  // 4. Dark-indigo conductive core hub (r = 0.14, darkCoreMat)
  const hubRings: LoftRing[] = [
    { y: -0.095, rx: 0.042, rz: 0.042 },
    { y: -0.048, rx: 0.128, rz: 0.128 },
    { y: 0.012, rx: 0.140, rz: 0.140 },
    { y: 0.072, rx: 0.106, rz: 0.106 },
    { y: 0.126, rx: 0.032, rz: 0.032 },
  ];
  const coreHub = new THREE.Mesh(
    ctx.trackGeo(
      buildTetherLoftGeo(hubRings, 8, 0x202840, 0x405890, {
        capTop: true,
        capBottom: true,
        alignZ: true,
        bakeColor: false,
      }),
    ),
    ctx.darkCoreMat,
  );
  coreHub.name = `tn_tempest_${side}_conductive_hub`;
  coreHub.scale.z = zDir;
  parent.add(coreHub);

  // 5. Glowing electric-cobalt inner arc ring (r = 0.18..0.24, primaryMat)
  const arcRingGrp = new THREE.Group();
  arcRingGrp.name = `tn_tempest_${side}_arc_ring_grp`;
  arcRingGrp.position.z = 0.056 * zDir;
  const arcRing = new THREE.Mesh(
    ctx.trackGeo(
      buildTetherRingXYGeo(0.18, 0.24, 0.022, 20, {
        scallopFreq: 6,
        scallopAmp: 0.042,
      }),
    ),
    ctx.primaryMat,
  );
  arcRing.name = `tn_tempest_${side}_cobalt_arc_ring`;
  arcRingGrp.add(arcRing);
  parent.add(arcRingGrp);
  ctx.parts[`tn${tag}ArcRing`] = arcRingGrp;

  // 6. 4 angled forged bronze-cobalt spark horns flaring cleanly to r <= 0.39
  const hornsGrp = new THREE.Group();
  hornsGrp.name = `tn_tempest_${side}_spark_horns_grp`;
  const hornPoints: [number, number, number][] = [
    [0.165, 0, -0.020 * zDir],
    [0.242, 0, 0.024 * zDir],
    [0.308, 0, 0.078 * zDir],
    [0.352, 0, 0.132 * zDir],
    [0.372, 0, 0.168 * zDir],
  ];
  const hornRadii: number[] = [0.030, 0.026, 0.020, 0.013, 0.006];
  const hornGeo = ctx.trackGeo(
    buildTetherTubeGeo(hornPoints, hornRadii, 4, {
      capEnds: true,
      aspect: 1.15,
      shade: {
        baseHex: 0x484438,
        rimHex: 0x82b4ec,
        metallicSpec: 0.44,
        aoStrength: 0.26,
      },
    }),
  );
  const hornTipGeo = ctx.trackGeo(buildTetherCrystalGeo(0.016, 0.044, 4, { asymmetry: 0.12 }));

  for (let h = 0; h < 4; h++) {
    const angle = h * (TAU / 4) + Math.PI * 0.25;
    const pivot = new THREE.Group();
    pivot.name = `tn_tempest_${side}_horn_pivot_${h}`;
    pivot.rotation.z = angle;

    const hornMesh = new THREE.Mesh(hornGeo, ctx.shadedMat);
    hornMesh.name = `tn_tempest_${side}_spark_horn_${h}`;
    pivot.add(hornMesh);

    const tipMesh = new THREE.Mesh(hornTipGeo, ctx.secondaryMat);
    tipMesh.name = `tn_tempest_${side}_horn_tip_${h}`;
    tipMesh.position.set(0.366, 0, 0.174 * zDir);
    tipMesh.rotation.y = 0.42 * zDir;
    pivot.add(tipMesh);

    hornsGrp.add(pivot);
  }
  parent.add(hornsGrp);
  ctx.parts[`tn${tag}Horns`] = hornsGrp;
}

function tnBuildJaggedBoltGeo(
  ctx: ArcTetherBuildCtx,
  radiiProfile: readonly number[],
  angleDeltas: readonly number[] | null,
  baseAngle: number,
  twistTurns: number,
  tubeMinR: number,
  tubeMaxR: number,
  zStart: number,
  zEnd: number,
): THREE.BufferGeometry {
  const n = radiiProfile.length;
  const pts: [number, number, number][] = [];
  const rads: number[] = [];
  let angle = baseAngle;

  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const z = lerp(zStart, zEnd, u);
    const stepA = angleDeltas
      ? angleDeltas[i]
      : (twistTurns * TAU) / (n - 1) + (i % 2 === 0 ? 0.28 : -0.24);
    angle += i === 0 ? 0 : stepA;
    const r = radiiProfile[i];
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r, z]);

    const midEnv = Math.sin(u * Math.PI);
    const jitter = i % 2 === 0 ? 1.0 : 0.78;
    rads.push(lerp(tubeMinR, tubeMaxR, midEnv) * jitter);
  }

  return ctx.trackGeo(
    buildTetherTubeGeo(pts, rads, 4, {
      capEnds: true,
      aspect: 1.22,
    }),
  );
}

function buildTempestLightningSlot(ctx: ArcTetherBuildCtx): void {
  // 1. Twin forged antique-bronze & storm-steel discharge coils
  tnBuildTempestCoil(ctx, ctx.startAnchor, 'start');
  tnBuildTempestCoil(ctx, ctx.endAnchor, 'end');

  // 2. Span layer: dark-indigo core plasma conduit + inner filament + 3 jagged lightning strands
  const plasmaConduit = new THREE.Mesh(
    ctx.trackGeo(buildTetherConduitGeo(0.088, 0.088, 8, 12, { waistPinch: 0.06 })),
    ctx.beamMat,
  );
  plasmaConduit.name = 'tn_tempest_plasma_conduit';
  ctx.spanLayer.add(plasmaConduit);
  ctx.parts.tnTempestConduit = plasmaConduit;

  const innerFilament = new THREE.Mesh(
    ctx.trackGeo(buildTetherConduitGeo(0.044, 0.044, 6, 8)),
    ctx.darkCoreMat,
  );
  innerFilament.name = 'tn_tempest_inner_filament';
  ctx.spanLayer.add(innerFilament);
  ctx.parts.tnTempestFilament = innerFilament;

  // 3 jagged multi-segment faceted lightning-bolt strands
  const primaryBolt = new THREE.Mesh(
    tnBuildJaggedBoltGeo(ctx, TN_PRIMARY_BOLT_R, TN_PRIMARY_BOLT_DA, 0.25, 0.45, 0.015, 0.028, 0.01, 0.99),
    ctx.primaryMat,
  );
  primaryBolt.name = 'tn_tempest_primary_bolt';

  const secondaryArcCyan = new THREE.Mesh(
    tnBuildJaggedBoltGeo(ctx, TN_SEC_ARC_A_R, null, 1.35, 1.45, 0.010, 0.018, 0.015, 0.985),
    ctx.primaryMat,
  );
  secondaryArcCyan.name = 'tn_tempest_secondary_arc_cyan';

  const secondaryArcGold = new THREE.Mesh(
    tnBuildJaggedBoltGeo(ctx, TN_SEC_ARC_B_R, null, 4.45, -1.35, 0.009, 0.017, 0.015, 0.985),
    ctx.secondaryMat,
  );
  secondaryArcGold.name = 'tn_tempest_secondary_arc_gold';

  ctx.spanLayer.add(primaryBolt, secondaryArcCyan, secondaryArcGold);
  ctx.partLists.tnLightningStrands = [primaryBolt, secondaryArcCyan, secondaryArcGold];

  // 3. Traveler layer: 3 unstretched midpoint discharge spark rings at frac = 0.26, 0.50, 0.74
  const sparkLoopGeo = ctx.trackGeo(
    buildTetherRingXYGeo(0.20, 0.30, 0.017, 18, {
      scallopFreq: 9,
      scallopAmp: 0.062,
    }),
  );
  const goldArcGeo = ctx.trackGeo(
    buildTetherRingXYGeo(0.255, 0.330, 0.012, 20, {
      scallopFreq: 6,
      scallopAmp: 0.028,
    }),
  );
  const sparkDartGeo = ctx.trackGeo(buildTetherCrystalGeo(0.017, 0.052, 4, { asymmetry: 0.16 }));

  const sparkRings: THREE.Object3D[] = [];
  const sparkGoldArcs: THREE.Object3D[] = [];
  const sparkDartHubs: THREE.Object3D[] = [];

  for (let i = 0; i < TN_SPARK_FRACS.length; i++) {
    const ringGrp = new THREE.Group();
    ringGrp.name = `tn_tempest_spark_ring_${i}`;

    const cobaltLoop = new THREE.Mesh(sparkLoopGeo, ctx.primaryMat);
    cobaltLoop.name = `tn_tempest_spark_loop_${i}`;
    ringGrp.add(cobaltLoop);

    const goldArc = new THREE.Mesh(goldArcGeo, ctx.secondaryMat);
    goldArc.name = `tn_tempest_gold_arc_${i}`;
    goldArc.rotation.set(0.24 * (i % 2 === 0 ? 1 : -1), -0.20, i * 0.95);
    ringGrp.add(goldArc);
    sparkGoldArcs.push(goldArc);

    const dartHub = new THREE.Group();
    dartHub.name = `tn_tempest_spark_dart_hub_${i}`;
    for (let d = 0; d < 3; d++) {
      const a = d * (TAU / 3) + i * 0.55;
      const dart = new THREE.Mesh(sparkDartGeo, d === 1 ? ctx.secondaryMat : ctx.primaryMat);
      dart.name = `tn_tempest_spark_dart_${i}_${d}`;
      dart.position.set(Math.cos(a) * 0.305, Math.sin(a) * 0.305, (d - 1) * 0.028);
      dart.rotation.set(0.32, -0.26, a + Math.PI * 0.5);
      dartHub.add(dart);
    }
    ringGrp.add(dartHub);
    sparkDartHubs.push(dartHub);

    ctx.travelerLayer.add(ringGrp);
    sparkRings.push(ringGrp);
  }

  ctx.partLists.tnSparkRings = sparkRings;
  ctx.partLists.tnSparkGoldArcs = sparkGoldArcs;
  ctx.partLists.tnSparkDartHubs = sparkDartHubs;
}

function animateTempestLightning(slot: ArcTetherSlot, ph: ArcTetherPhaseState, t: number): void {
  const et = t + slot.phaseOffset;
  const vis = clamp(ph.visibility, 0, 1);
  const th = slot.thickness;
  const activeLen = Math.max(0.05, slot.spanLen * ph.linkProgress);

  // High-frequency crisp electric discharge flicker (zero heap allocations)
  const crackleTick = Math.floor(et * 22.0);
  const crackleWave = 0.5 + 0.5 * Math.sin(et * 31.4 + Math.cos(et * 13.7) * 1.4);
  const surgePulse = ph.surge * (0.75 + 0.25 * crackleWave);

  // Update materials with strictly clamped HDR <= 1.68 (anti-whiteout)
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.84 + 0.12 * surgePulse), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.14 * crackleWave), 0, 0.94);

  const pGain = 0.94 + 0.12 * surgePulse;
  const sGain = 0.92 + 0.14 * crackleWave;
  setTetherHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.68,
  );
  setTetherHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.68,
  );

  // Animate discharge coils (spinning cobalt arc rings, subtle bronze counter-tremor)
  const startArc = slot.parts.tnStartArcRing;
  const endArc = slot.parts.tnEndArcRing;
  if (startArc) {
    startArc.rotation.z = et * 4.8 + Math.sin(et * 19.0) * 0.08;
    const s = 0.95 + 0.07 * crackleWave;
    startArc.scale.set(s, s, 1);
  }
  if (endArc) {
    endArc.rotation.z = -et * 5.2 + Math.cos(et * 17.0) * 0.08;
    const s = 0.95 + 0.07 * (1 - crackleWave);
    endArc.scale.set(s, s, 1);
  }

  const startOuter = slot.parts.tnStartOuterCoil;
  const endOuter = slot.parts.tnEndOuterCoil;
  if (startOuter) startOuter.rotation.z = et * 0.65;
  if (endOuter) endOuter.rotation.z = -et * 0.65;

  const startHorns = slot.parts.tnStartHorns;
  const endHorns = slot.parts.tnEndHorns;
  const hornTremor = Math.sin(et * 27.0) * 0.035;
  if (startHorns) startHorns.rotation.z = hornTremor;
  if (endHorns) endHorns.rotation.z = -hornTremor;

  // Briskly flip & jitter the 3 jagged lightning-bolt strands along the span
  const strands = slot.partLists.tnLightningStrands;
  if (strands) {
    for (let i = 0; i < strands.length; i++) {
      const strand = strands[i];
      const seed = crackleTick + i * 7;
      const flipX = (seed & 1) === 0 ? 1 : -1;
      const flipY = ((seed >> 1) & 1) === 0 ? 1 : -1;
      const phaseSpin = TN_BOLT_RADIAL_PHASES[i] + ((seed * 1.17) % TAU) + et * (i === 0 ? 1.8 : -2.6);
      const radialPulse = i === 0
        ? 0.94 + 0.14 * crackleWave
        : 0.90 + 0.14 * (0.5 + 0.5 * Math.sin(et * (23.0 + i * 5.0)));
      const severSpread = 1.0 - 0.35 * ph.severProgress;

      strand.rotation.z = phaseSpin;
      strand.scale.set(flipX * radialPulse * severSpread, flipY * radialPulse * severSpread, 1.0);
    }
  }

  // Animate the 3 unstretched midpoint discharge spark rings along 0..activeLen
  const sparkRings = slot.partLists.tnSparkRings;
  const sparkGoldArcs = slot.partLists.tnSparkGoldArcs;
  const sparkDartHubs = slot.partLists.tnSparkDartHubs;
  if (sparkRings) {
    for (let i = 0; i < sparkRings.length; i++) {
      const ring = sparkRings[i];
      const baseFrac = TN_SPARK_FRACS[i];
      const reach = smoothstep(baseFrac * 0.72, Math.min(1.0, baseFrac * 1.08), ph.linkProgress);
      const severShrink = 1.0 - smoothstep(0.15, 0.95, ph.severProgress);
      const ringEnv = reach * severShrink;

      if (ringEnv <= 0.02 || vis <= 0.01) {
        ring.visible = false;
        continue;
      }
      ring.visible = true;

      const zJitter = Math.sin(et * (14.0 + i * 4.3) + i * 2.1) * 0.032;
      const frac = clamp(baseFrac + zJitter, 0.14, 0.86);
      const pulse = 0.88 + 0.17 * (0.5 + 0.5 * Math.sin(et * (11.5 + i * 3.1) + i * 1.7));
      const isoScale = th * ringEnv * pulse;

      ring.position.set(0, 0, activeLen * frac);
      ring.scale.setScalar(isoScale);
      ring.rotation.set(
        Math.sin(et * (8.2 + i * 2.4)) * 0.16,
        Math.cos(et * (7.6 + i * 2.1)) * 0.16,
        et * (i % 2 === 0 ? 4.4 : -5.1) + i * 1.05,
      );

      if (sparkGoldArcs && sparkGoldArcs[i]) {
        sparkGoldArcs[i].rotation.z = -et * (6.2 + i * 1.4);
      }
      if (sparkDartHubs && sparkDartHubs[i]) {
        sparkDartHubs[i].rotation.z = et * (7.5 - i * 1.2) + ((crackleTick + i) & 1) * 0.45;
      }
    }
  }
}

// ============================================================================
// Nightlord Void Siphon Builder & Animator (End -> Start Reverse Siphon Pull)
// ============================================================================

function tnBuildEclipseAnchor(
  ctx: ArcTetherBuildCtx,
  parent: THREE.Group,
  side: 'start' | 'end',
): void {
  const zDir = side === 'end' ? -1 : 1;
  const tag = side === 'start' ? 'Start' : 'End';

  // 1. Pitch-obsidian inner dark-sun ring (r = 0.12..0.22, darkCoreMat) + dark-sun heart
  const darkSunGrp = new THREE.Group();
  darkSunGrp.name = `tn_nightlord_${side}_dark_sun_grp`;

  const darkSunRing = new THREE.Mesh(
    ctx.trackGeo(buildTetherRingXYGeo(0.12, 0.22, 0.040, 20)),
    ctx.darkCoreMat,
  );
  darkSunRing.name = `tn_nightlord_${side}_dark_sun_ring`;
  darkSunGrp.add(darkSunRing);

  const darkSunHeart = new THREE.Mesh(
    ctx.trackGeo(buildTetherCrystalGeo(0.095, 0.078, 8)),
    ctx.darkCoreMat,
  );
  darkSunHeart.name = `tn_nightlord_${side}_dark_sun_heart`;
  darkSunGrp.add(darkSunHeart);

  parent.add(darkSunGrp);
  ctx.parts[`tn${tag}DarkSun`] = darkSunGrp;

  // 2. 4 fractured crimson-amethyst inner corona arc segments (r = 0.23..0.32, primaryMat)
  const innerCoronaGrp = new THREE.Group();
  innerCoronaGrp.name = `tn_nightlord_${side}_inner_corona_grp`;
  innerCoronaGrp.position.z = 0.022 * zDir;
  const innerArcSpan = TAU / TN_ECLIPSE_SEGMENTS - 0.34;
  for (let s = 0; s < TN_ECLIPSE_SEGMENTS; s++) {
    const arcStart = s * (TAU / TN_ECLIPSE_SEGMENTS) + 0.17;
    const seg = new THREE.Mesh(
      ctx.trackGeo(
        buildTetherRingXYGeo(0.23, 0.31, 0.022, 8, {
          arcStart,
          arcSpan: innerArcSpan,
          scallopFreq: 8,
          scallopAmp: 0.028,
        }),
      ),
      ctx.primaryMat,
    );
    seg.name = `tn_nightlord_${side}_inner_corona_${s}`;
    innerCoronaGrp.add(seg);
  }
  parent.add(innerCoronaGrp);
  ctx.parts[`tn${tag}InnerCorona`] = innerCoronaGrp;

  // 3. 4 offset eclipse-gold outer corona arc segments (r = 0.32..0.39, secondaryMat)
  const outerCoronaGrp = new THREE.Group();
  outerCoronaGrp.name = `tn_nightlord_${side}_outer_corona_grp`;
  outerCoronaGrp.position.z = -0.020 * zDir;
  const outerArcSpan = TAU / TN_ECLIPSE_SEGMENTS - 0.44;
  for (let s = 0; s < TN_ECLIPSE_SEGMENTS; s++) {
    const arcStart = s * (TAU / TN_ECLIPSE_SEGMENTS) + Math.PI * 0.25 + 0.22;
    const seg = new THREE.Mesh(
      ctx.trackGeo(
        buildTetherRingXYGeo(0.324, 0.382, 0.015, 8, {
          arcStart,
          arcSpan: outerArcSpan,
          scallopFreq: 12,
          scallopAmp: 0.018,
        }),
      ),
      ctx.secondaryMat,
    );
    seg.name = `tn_nightlord_${side}_outer_corona_${s}`;
    outerCoronaGrp.add(seg);
  }
  parent.add(outerCoronaGrp);
  ctx.parts[`tn${tag}OuterCorona`] = outerCoronaGrp;

  // 4. 4 sculpted angular obsidian monolith tabs (r = 0.28..0.40, shadedMat 0x1c1228 / rim 0x8c4cd8)
  const monolithGrp = new THREE.Group();
  monolithGrp.name = `tn_nightlord_${side}_monolith_grp`;
  const tabRings: LoftRing[] = [
    { y: 0.278, rx: 0.036, rz: 0.020 },
    { y: 0.312, rx: 0.048, rz: 0.028 },
    { y: 0.358, rx: 0.032, rz: 0.020 },
    { y: 0.392, rx: 0.008, rz: 0.006 },
  ];
  const monolithGeo = ctx.trackGeo(
    buildTetherLoftGeo(tabRings, 6, 0x1c1228, 0x8c4cd8, {
      capTop: true,
      capBottom: true,
      alignZ: false,
      aoStrength: 0.30,
      metallicSpec: 0.44,
    }),
  );

  for (let m = 0; m < TN_ECLIPSE_SEGMENTS; m++) {
    const angle = m * (TAU / TN_ECLIPSE_SEGMENTS) + Math.PI * 0.25;
    const pivot = new THREE.Group();
    pivot.name = `tn_nightlord_${side}_monolith_pivot_${m}`;
    pivot.rotation.z = angle;

    const tab = new THREE.Mesh(monolithGeo, ctx.shadedMat);
    tab.name = `tn_nightlord_${side}_monolith_tab_${m}`;
    tab.position.z = 0.010 * zDir;
    tab.rotation.x = 0.14 * zDir;
    pivot.add(tab);

    monolithGrp.add(pivot);
  }
  parent.add(monolithGrp);
  ctx.parts[`tn${tag}Monoliths`] = monolithGrp;
}

function tnBuildVoidSpiralRibbonGeo(
  ctx: ArcTetherBuildCtx,
  phaseAngle: number,
  turns: number,
): THREE.BufferGeometry {
  const segs = 48;
  const pts: [number, number, number][] = [];
  const rads: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const z = lerp(0.02, 0.98, u);
    const a = phaseAngle + u * turns * TAU;
    const env = Math.sin(u * Math.PI);
    const r = lerp(0.172, 0.228, env) * (0.95 + 0.05 * Math.cos(u * TAU * 3.0));
    pts.push([Math.cos(a) * r, Math.sin(a) * r, z]);
    rads.push(lerp(0.005, 0.0155, Math.pow(env, 0.45)));
  }

  return ctx.trackGeo(
    buildTetherTubeGeo(pts, rads, 4, {
      capEnds: true,
      aspect: 1.65,
    }),
  );
}

function buildNightlordSiphonSlot(ctx: ArcTetherBuildCtx): void {
  // 1. Twin fractured dark-sun eclipse rings
  tnBuildEclipseAnchor(ctx, ctx.startAnchor, 'start');
  tnBuildEclipseAnchor(ctx, ctx.endAnchor, 'end');

  // 2. Span layer: 10-sided obsidian-core void conduit + inner void spine + 2 razor-thin spiral ribbons
  const voidConduit = new THREE.Mesh(
    ctx.trackGeo(buildTetherConduitGeo(0.115, 0.115, 10, 12, { waistPinch: 0.10 })),
    ctx.beamMat,
  );
  voidConduit.name = 'tn_nightlord_void_conduit';
  ctx.spanLayer.add(voidConduit);
  ctx.parts.tnNightlordConduit = voidConduit;

  const voidSpine = new THREE.Mesh(
    ctx.trackGeo(buildTetherConduitGeo(0.058, 0.058, 8, 10, { waistPinch: 0.08 })),
    ctx.darkCoreMat,
  );
  voidSpine.name = 'tn_nightlord_void_spine';
  ctx.spanLayer.add(voidSpine);
  ctx.parts.tnNightlordSpine = voidSpine;

  const amethystRibbon = new THREE.Mesh(
    tnBuildVoidSpiralRibbonGeo(ctx, 0.0, 2.6),
    ctx.primaryMat,
  );
  amethystRibbon.name = 'tn_nightlord_void_ribbon_amethyst';

  const goldRibbon = new THREE.Mesh(
    tnBuildVoidSpiralRibbonGeo(ctx, Math.PI, 2.6),
    ctx.secondaryMat,
  );
  goldRibbon.name = 'tn_nightlord_void_ribbon_gold';

  ctx.spanLayer.add(amethystRibbon, goldRibbon);
  ctx.partLists.tnVoidRibbons = [amethystRibbon, goldRibbon];

  // 3. Traveler layer: 6 sculpted obsidian soul-shards pulled along end -> start
  const obsidianShardGeo = ctx.trackGeo(
    buildTetherCrystalGeo(0.068, 0.16, 5, {
      asymmetry: 0.14,
      shade: {
        baseHex: 0x1e142c,
        rimHex: 0x9850e4,
        metallicSpec: 0.46,
        aoStrength: 0.28,
      },
    }),
  );
  const soulVeinGeo = ctx.trackGeo(buildTetherCrystalGeo(0.036, 0.176, 5, { asymmetry: 0.14 }));
  const soulCollarGeo = ctx.trackGeo(buildTetherRingXYGeo(0.062, 0.078, 0.012, 6));

  const soulShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_SOUL_SHARD_COUNT; i++) {
    const shardGrp = new THREE.Group();
    shardGrp.name = `tn_nightlord_soul_shard_${i}`;

    const obsidianMesh = new THREE.Mesh(obsidianShardGeo, ctx.shadedMat);
    obsidianMesh.name = `tn_nightlord_shard_obsidian_${i}`;
    shardGrp.add(obsidianMesh);

    const veinMat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const collarMat = i % 2 === 0 ? ctx.secondaryMat : ctx.primaryMat;

    const veinMesh = new THREE.Mesh(soulVeinGeo, veinMat);
    veinMesh.name = `tn_nightlord_shard_vein_${i}`;
    veinMesh.rotation.z = Math.PI / 5;
    shardGrp.add(veinMesh);

    const collarMesh = new THREE.Mesh(soulCollarGeo, collarMat);
    collarMesh.name = `tn_nightlord_shard_collar_${i}`;
    collarMesh.position.z = 0.018;
    shardGrp.add(collarMesh);

    ctx.travelerLayer.add(shardGrp);
    soulShards.push(shardGrp);
  }

  ctx.partLists.tnSoulShards = soulShards;
}

function animateNightlordSiphon(slot: ArcTetherSlot, ph: ArcTetherPhaseState, t: number): void {
  const et = t + slot.phaseOffset;
  const vis = clamp(ph.visibility, 0, 1);
  const th = slot.thickness;
  const activeLen = Math.max(0.05, slot.spanLen * ph.linkProgress);

  const breath = 0.5 + 0.5 * Math.sin(et * 3.8);
  const siphonSurge = ph.surge * (0.78 + 0.22 * breath);

  // Update materials with strictly clamped HDR <= 1.68 (anti-whiteout)
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = clamp(vis * 0.97, 0, 0.97);
  slot.primaryMat.opacity = clamp(vis * (0.84 + 0.12 * siphonSurge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.12 * (1 - breath * 0.4)), 0, 0.92);

  const pGain = 0.94 + 0.11 * siphonSurge;
  const sGain = 0.92 + 0.10 * breath;
  setTetherHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.68,
  );
  setTetherHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.68,
  );

  // Counter-rotating fractured dark-sun eclipse rings & ominous obsidian monolith tabs
  const startInner = slot.parts.tnStartInnerCorona;
  const endInner = slot.parts.tnEndInnerCorona;
  const startOuter = slot.parts.tnStartOuterCorona;
  const endOuter = slot.parts.tnEndOuterCorona;
  const startMono = slot.parts.tnStartMonoliths;
  const endMono = slot.parts.tnEndMonoliths;
  const startSun = slot.parts.tnStartDarkSun;
  const endSun = slot.parts.tnEndDarkSun;

  if (startInner) startInner.rotation.z = et * 1.45;
  if (endInner) endInner.rotation.z = -et * 1.45;
  if (startOuter) tnSetRotScaleXY(startOuter, -et * 0.96, 0.98 + 0.04 * breath);
  if (endOuter) tnSetRotScaleXY(endOuter, et * 0.96, 0.98 + 0.04 * (1 - breath));
  if (startMono) startMono.rotation.z = et * 0.56;
  if (endMono) endMono.rotation.z = -et * 0.56;
  if (startSun) {
    const ds = 0.96 + 0.06 * breath;
    startSun.scale.set(ds, ds, 1);
  }
  if (endSun) {
    const ds = 0.96 + 0.06 * (1 - breath);
    endSun.scale.set(ds, ds, 1);
  }

  // Corkscrew spiral ribbons visually pulling energy from end -> start (+rotation.z on +z helix)
  const ribbons = slot.partLists.tnVoidRibbons;
  if (ribbons) {
    const ribbonRad = 0.95 + 0.07 * siphonSurge;
    for (let i = 0; i < ribbons.length; i++) {
      const rib = ribbons[i];
      rib.rotation.z = et * (i === 0 ? 4.2 : 3.4) + i * 0.45;
      rib.scale.set(ribbonRad, ribbonRad, 1.0);
    }
  }

  // Pull 6 sculpted obsidian soul-shards along end -> start (0.94 * activeLen -> 0.06 * activeLen)
  const shards = slot.partLists.tnSoulShards;
  if (shards) {
    const linkGate = smoothstep(0.28, 0.78, ph.linkProgress);
    const severFade = 1.0 - smoothstep(0.10, 0.95, ph.severProgress);
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const raw = ((et * 0.68 + i / TN_SOUL_SHARD_COUNT) % 1 + 1) % 1;
      // raw = 0 at endAnchor (0.94), raw = 1 at startAnchor (0.06) -> pure end -> start siphon pull
      const zFrac = lerp(0.94, 0.06, raw);
      const pathEnv = smoothstep(0.0, 0.12, raw) * (1.0 - smoothstep(0.86, 1.0, raw));
      const shardScale = th * linkGate * severFade * pathEnv * (0.90 + 0.12 * Math.sin(et * 5.0 + i * 1.3));

      if (shardScale <= 0.02 || vis <= 0.01) {
        shard.visible = false;
        continue;
      }
      shard.visible = true;

      // Spiraling inward slightly as shards are devoured toward startAnchor (strictly within r <= 0.40)
      const spiralAngle = i * (TAU / TN_SOUL_SHARD_COUNT) + raw * TAU * 1.85 + et * 1.15;
      const orbitR = clamp(
        lerp(0.275, 0.185, raw) + 0.018 * Math.sin(raw * TAU * 2.0 + i),
        0.18,
        0.295,
      ) * th;

      shard.position.set(
        Math.cos(spiralAngle) * orbitR,
        Math.sin(spiralAngle) * orbitR,
        activeLen * zFrac,
      );
      shard.scale.setScalar(shardScale);
      // Point toward -Z (startAnchor) with eerie axial roll
      shard.rotation.set(
        Math.PI + Math.sin(spiralAngle) * 0.12,
        Math.cos(spiralAngle) * 0.12,
        et * (i % 2 === 0 ? 2.6 : -2.2) + i * 0.9,
      );
    }
  }
}

function tnSetRotScaleXY(obj: THREE.Object3D, rotZ: number, scaleXY: number): void {
  obj.rotation.z = rotZ;
  obj.scale.set(scaleXY, scaleXY, 1);
}

// ============================================================================
// 5. Pooled Zero-Allocation ArcTetherVfxView (16 Slots: 4 x 4 Kinds)
// ============================================================================

export class ArcTetherVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: ArcTetherSlot[] = [];
  private readonly slotsByKind: Record<ArcTetherKind, ArcTetherSlot[]> = {
    solar_radiant_tether: [],
    glacial_frost_chain: [],
    tempest_chain_lightning: [],
    nightlord_void_siphon: [],
  };
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private elapsed = 0;
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'arc_tether_vfx_root';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };

    let nextId = 0;
    for (let k = 0; k < ARC_TETHER_KINDS.length; k++) {
      const kind = ARC_TETHER_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind)!;

      for (let p = 0; p < POOL_PER_KIND; p++) {
        const root = new THREE.Group();
        root.name = `arc_tether_${kind}_${p}`;
        root.visible = false;

        const startAnchor = new THREE.Group();
        startAnchor.name = `${kind}_start_anchor_${p}`;
        const endAnchor = new THREE.Group();
        endAnchor.name = `${kind}_end_anchor_${p}`;
        const spanLayer = new THREE.Group();
        spanLayer.name = `${kind}_span_layer_${p}`;
        const travelerLayer = new THREE.Group();
        travelerLayer.name = `${kind}_traveler_layer_${p}`;
        root.add(startAnchor, endAnchor, spanLayer, travelerLayer);

        // Strictly THREE.NormalBlending on EVERY single material!
        const shadedMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          vertexColors: true,
          transparent: true,
          opacity: 1,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });
        const primaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.90,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setTetherHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]);

        const secondaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setTetherHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]);

        const darkCoreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });

        const beamMat = createTetherBeamMaterial(spec);

        this.ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, beamMat);

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: ArcTetherBuildCtx = {
          kind,
          spec,
          root,
          startAnchor,
          endAnchor,
          spanLayer,
          travelerLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          beamMat,
          trackGeo,
          parts,
          partLists,
        };

        switch (kind) {
          case 'solar_radiant_tether': buildSolarTetherSlot(ctx); break;
          case 'glacial_frost_chain': buildGlacialChainSlot(ctx); break;
          case 'tempest_chain_lightning': buildTempestLightningSlot(ctx); break;
          case 'nightlord_void_siphon': buildNightlordSiphonSlot(ctx); break;
        }

        // Deterministic painter's order: dark cores (34) -> Fresnel conduit (40) -> sculpted metal/crystal (46) -> ribbons/travelers (54)
        let unnamedIndex = 0;
        root.traverse((o) => {
          o.frustumCulled = false;
          if (!o.name) o.name = `${kind}_part_${p}_${unnamedIndex++}`;
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat
              ? 34
              : o.material === beamMat
                ? 40
                : o.material === shadedMat
                  ? 46
                  : 54;
          }
        });
        this.group.add(root);

        const slotId = nextId++;
        const slot: ArcTetherSlot = {
          id: slotId,
          kind,
          spec,
          root,
          startAnchor,
          endAnchor,
          spanLayer,
          travelerLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          beamMat,
          parts,
          partLists,
          active: false,
          key: null,
          syncStamp: 0,
          spawnOrder: 0,
          phase: 'linking',
          phaseAge: 0,
          thickness: spec.defaultThickness,
          intensity: 1,
          spanLen: 4.0,
          phaseOffset: (slotId * 1.618) % TAU,
          startPos: new THREE.Vector3(0, 1, 0),
          endPos: new THREE.Vector3(0, 1, 4),
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
          phaseScratch: {
            phase: 'linking',
            linkProgress: 0,
            startScale: 1,
            endScale: 1,
            beamRadialMul: 1,
            severProgress: 0,
            visibility: 0,
            surge: 0,
          },
          handle: {
            id: slotId,
            key: null,
            kind,
            phase: 'linking',
            length: 4.0,
            active: false,
          },
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private findSlotByKey(id: string | number): ArcTetherSlot | null {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && (s.key === id || s.id === id)) return s;
    }
    return null;
  }

  private acquireSlot(kind: ArcTetherKind): ArcTetherSlot | null {
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    let oldest = pool[0];
    for (let i = 1; i < pool.length; i++) {
      if (pool[i].spawnOrder < oldest.spawnOrder) oldest = pool[i];
    }
    return oldest;
  }

  private applySlotTint(slot: ArcTetherSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveTetherColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.84 + 0.10, 0, ARC_TETHER_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.84 + 0.10, 0, ARC_TETHER_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.84 + 0.10, 0, ARC_TETHER_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  private updateHandle(slot: ArcTetherSlot): ArcTetherInstance {
    slot.handle.key = slot.key;
    slot.handle.phase = slot.phase;
    slot.handle.length = slot.spanLen;
    slot.handle.active = slot.active;
    return slot.handle;
  }

  /**
   * Aligns `slot.root` at `startPos` with local `+Z` pointing cleanly toward `endPos`.
   * Guards zero-length, anti-parallel (`-Z`), and non-finite inputs with zero allocations.
   */
  private alignSlotEndpoints(slot: ArcTetherSlot): void {
    _DIR_SCRATCH.subVectors(slot.endPos, slot.startPos);
    const rawLen = _DIR_SCRATCH.length();
    if (!Number.isFinite(rawLen) || rawLen < 1e-4) {
      slot.spanLen = MIN_SPAN_LEN;
      slot.root.position.copy(slot.startPos);
      slot.root.quaternion.identity();
      return;
    }
    slot.spanLen = clamp(rawLen, MIN_SPAN_LEN, MAX_SPAN_LEN);
    _DIR_SCRATCH.divideScalar(rawLen);

    slot.root.position.copy(slot.startPos);
    if (_DIR_SCRATCH.z < -0.9999) {
      slot.root.quaternion.setFromAxisAngle(_Y_AXIS, Math.PI);
    } else {
      slot.root.quaternion.setFromUnitVectors(_Z_AXIS, _DIR_SCRATCH);
    }
  }

  /**
   * Creates or updates a pooled point-to-point tether between `start` and `end`.
   * Returns a zero-allocation instance handle (or `null` if disposed).
   */
  setTether(
    id: string | number,
    kind: ArcTetherKind,
    start: ArcTetherVec3,
    end: ArcTetherVec3,
    opts?: ArcTetherSetOpts,
  ): ArcTetherInstance | null {
    if (this.disposed) return null;
    let slot = this.findSlotByKey(id);
    if (slot && slot.kind !== kind) {
      slot.active = false;
      slot.key = null;
      slot.root.visible = false;
      slot = null;
    }
    const isNew = !slot;
    if (!slot) {
      slot = this.acquireSlot(kind);
      if (!slot) return null;
      slot.active = true;
      slot.key = id;
      slot.phase = 'linking';
      slot.phaseAge = 0;
      slot.spawnOrder = ++this.spawnCounter;
      slot.root.visible = true;
    }

    unpackVec3(start, slot.startPos, 0, 1.0, 0);
    unpackVec3(end, slot.endPos, 0, 1.0, 2.0);
    this.alignSlotEndpoints(slot);

    slot.thickness = clamp(opts?.thickness ?? slot.spec.defaultThickness, 0.35, 2.5);
    slot.intensity = clamp(opts?.intensity ?? 1.0, 0.05, 1.0);
    this.applySlotTint(slot, opts?.colorHex);

    if (opts?.phase !== undefined) {
      slot.phase = opts.phase;
      if (opts.phaseProgress !== undefined) {
        const p = clamp(opts.phaseProgress, 0, 1);
        slot.phaseAge = opts.phase === 'linking'
          ? p * LINK_DURATION
          : opts.phase === 'severing'
            ? p * SEVER_DURATION
            : p;
      } else if (isNew) {
        slot.phaseAge = 0;
      }
    } else if (slot.phase === 'severing') {
      slot.phase = 'linking';
      slot.phaseAge = 0;
    }

    slot.root.scale.setScalar(1);
    slot.root.visible = true;
    this.animateSlot(slot, this.elapsed);
    return this.updateHandle(slot);
  }

  /** Transitions an active tether into its Sever & Dissolve Fade phase. */
  severTether(id: string | number): boolean {
    if (this.disposed) return false;
    const slot = this.findSlotByKey(id);
    if (!slot) return false;
    if (slot.phase !== 'severing') {
      slot.phase = 'severing';
      slot.phaseAge = 0;
      this.animateSlot(slot, this.elapsed);
      this.updateHandle(slot);
    }
    return true;
  }

  /**
   * Zero-allocation continuous synchronization of active tethers.
   * Unseen tethers gracefully transition into `'severing'` before releasing back to the 16-slot pool.
   */
  syncTethers(
    entries: readonly ArcTetherEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      this.setTether(entry.id, entry.kind, entry.start, entry.end, {
        thickness: entry.thickness,
        intensity: entry.intensity,
        colorHex: entry.colorHex,
        phase: entry.phase,
        phaseProgress: entry.phaseProgress,
      });
      const slot = this.findSlotByKey(entry.id);
      if (slot) slot.syncStamp = stamp;
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.syncStamp !== stamp && slot.phase !== 'severing') {
        slot.phase = 'severing';
        slot.phaseAge = 0;
      }
    }

    this.advanceSlots(step);
  }

  /** Advances all active tethers by `dt` seconds with zero heap allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    this.advanceSlots(step);
  }

  private advanceSlots(step: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      slot.phaseAge += step;
      if (slot.phase === 'linking' && slot.phaseAge >= LINK_DURATION) {
        slot.phase = 'active';
        slot.phaseAge = 0;
      } else if (slot.phase === 'severing' && slot.phaseAge >= SEVER_DURATION) {
        slot.active = false;
        slot.key = null;
        slot.root.visible = false;
        this.updateHandle(slot);
        continue;
      }

      this.animateSlot(slot, this.elapsed);
      this.updateHandle(slot);
    }
  }

  private animateSlot(slot: ArcTetherSlot, t: number): void {
    const ph = evaluateTetherPhase(slot, t);
    const th = slot.thickness;
    const activeLen = Math.max(0.05, slot.spanLen * ph.linkProgress);

    // Update shared dark-core + Fresnel conduit shader uniforms (strictly <= 1.72 HDR)
    const u = slot.beamMat.uniforms;
    u.uTime.value = t + slot.phaseOffset;
    u.uOpacity.value = ph.visibility;
    u.uSpanLen.value = activeLen;
    u.uSurge.value = ph.surge;
    setTetherHDR(
      u.uRimColor.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      1.72,
    );
    setTetherHDR(
      u.uVeinColor.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      1.68,
    );

    // Master isotropic anchor frames + length-aligned spanLayer
    slot.startAnchor.position.set(0, 0, 0);
    slot.startAnchor.scale.setScalar(th * ph.startScale);

    slot.endAnchor.position.set(0, 0, slot.spanLen);
    slot.endAnchor.visible = ph.endScale > 0.02;
    slot.endAnchor.scale.setScalar(th * ph.endScale);

    const radScale = th * ph.beamRadialMul;
    slot.spanLayer.position.set(0, 0, 0);
    slot.spanLayer.scale.set(radScale, radScale, activeLen);
    slot.travelerLayer.position.set(0, 0, 0);
    slot.travelerLayer.scale.set(1, 1, 1);

    switch (slot.kind) {
      case 'solar_radiant_tether': animateSolarTether(slot, ph, t); break;
      case 'glacial_frost_chain': animateGlacialChain(slot, ph, t); break;
      case 'tempest_chain_lightning': animateTempestLightning(slot, ph, t); break;
      case 'nightlord_void_siphon': animateNightlordSiphon(slot, ph, t); break;
    }
  }

  /** Returns the count of currently active tether slots (0..16). */
  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) n++;
    }
    return n;
  }

  /** Immediately hides and returns all 16 pooled tether slots to inactive state. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.key = null;
      s.syncStamp = 0;
      s.phase = 'linking';
      s.phaseAge = 0;
      s.root.visible = false;
      this.updateHandle(s);
    }
  }

  /** Idempotently detaches from scene and disposes all owned geometries and materials. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.scene.remove(this.group);
    for (let i = 0; i < this.ownedGeos.length; i++) this.ownedGeos[i].dispose();
    for (let i = 0; i < this.ownedMats.length; i++) this.ownedMats[i].dispose();
    this.ownedGeos.length = 0;
    this.ownedMats.length = 0;
  }
}
