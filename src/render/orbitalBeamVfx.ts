// Pooled, Zero-Allocation Sculpted 3D Orbital Sky-Beams, Judgment Pillars & Boss Telegraph Strikes.
// Covers 4 vertical sky-strike & judgment-pillar combat VFX with a true 4-stage animation lifecycle:
//   1. Anticipation Lock-On (0.00..0.28) — expanding ground telegraph sigil + converging sky-point rings
//   2. Explosive Sky-Fall Snap + Overshoot (0.28..0.44) — rapid column slam, 1.18x impact flare overshoot & shockwave
//   3. Sustained Pillar Roar (0.44..0.78) — pulsing helix ribbons, orbiting halo/arc rings, rising shards
//   4. Scorched Afterglow Fade (0.78..1.00) — smooth tapered radius & alpha collapse with ember/void afterglow
// Archetypes (`ORBITAL_BEAM_KINDS`):
//   1. `solar_judgment_pillar`  — Concentric gold lock-on sigil, 16-sided sun-lance column with dark-ochre core &
//                                 HDR solar-gold Fresnel rim, 3 stacked gilt halo-corona rings, & upward flare fins
//   2. `glacial_lance_barrage`  — Hexagonal frost-star rune, 5 sculpted faceted falling icicle-lances (1 tall
//                                 central spire + 4 non-clipping angled outer lances), & shatter-crystal collar
//   3. `tempest_sky_smite`      — 3-strand braided jagged storm-bolt column around dark-indigo plasma core +
//                                 electric-cyan/violet rim, counter-rotating conductive arc-rings, & spark-crown
//   4. `nightlord_eclipse_beam` — Obsidian void-core column with crimson-amethyst & eclipse-gold spiral ribbons,
//                                 overhead fractured dark-sun eclipse disc (y ~ 5.8-6.8m), & rising obsidian shards
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (faceted columns, braided storm strands, curved flare fins, crystalline lances,
//     beveled corona rings, fractured dark-sun eclipse disc, rising obsidian ash shards)
//   - Strictly THREE.NormalBlending on every MeshBasicMaterial and custom ShaderMaterial
//   - Strictly clamped HDR <= 1.80 (`ORBITAL_BEAM_MAX_HDR = 1.8`) with chromatic anti-whiteout palettes
//   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)), upward rim attenuation (1 - ny * ny * 0.85),
//     and <= 0.90 vertex channel clamping
//   - Zero per-frame allocations (pre-allocated 16-slot pool, 4 slots per sky-beam kind).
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

export type OrbitalBeamKind =
  | 'solar_judgment_pillar'
  | 'glacial_lance_barrage'
  | 'tempest_sky_smite'
  | 'nightlord_eclipse_beam';

export const ORBITAL_BEAM_KINDS: readonly OrbitalBeamKind[] = [
  'solar_judgment_pillar',
  'glacial_lance_barrage',
  'tempest_sky_smite',
  'nightlord_eclipse_beam',
];

export const ORBITAL_BEAM_MAX_HDR = 1.8;

export type OrbitalBeamStage = 'anticipation' | 'snap' | 'roar' | 'afterglow';

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const ANTICIPATION_END = 0.28;
const SNAP_END = 0.44;
const ROAR_END = 0.78;

export interface OrbitalBeamSpec {
  readonly key: OrbitalBeamKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultRadius: number;
  readonly defaultHeight: number;
  readonly defaultDuration: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly columnCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.80 so ACES never clips pixels to white)
export const ORBITAL_BEAM_SPECS: readonly OrbitalBeamSpec[] = [
  {
    key: 'solar_judgment_pillar',
    label: 'Solar Judgment Pillar',
    subtitle: '16-Sided Sun-Lance Column, 3 Gilt Corona Rings & Flare Fins',
    defaultRadius: 1.45,
    defaultHeight: 7.4,
    defaultDuration: 3.2,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.18],
    secondaryHdr: [1.56, 0.54, 0.12],
    columnCoreRgb: [0.16, 0.075, 0.015],
    darkCoreRgb: [0.07, 0.035, 0.012],
  },
  {
    key: 'glacial_lance_barrage',
    label: 'Glacial Lance Barrage',
    subtitle: '5 Faceted Icicle-Lances, Frost-Star Rune & Shatter Collar',
    defaultRadius: 1.50,
    defaultHeight: 7.2,
    defaultDuration: 3.1,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.18, 1.66],
    secondaryHdr: [0.46, 1.42, 1.58],
    columnCoreRgb: [0.025, 0.085, 0.18],
    darkCoreRgb: [0.025, 0.055, 0.11],
  },
  {
    key: 'tempest_sky_smite',
    label: 'Tempest Sky Smite',
    subtitle: '3-Strand Braided Storm Bolts, Indigo Core & Conductive Arc Rings',
    defaultRadius: 1.50,
    defaultHeight: 7.4,
    defaultDuration: 2.9,
    patternKind: 2.0,
    primaryHdr: [0.18, 1.24, 1.66],
    secondaryHdr: [1.14, 0.34, 1.62],
    columnCoreRgb: [0.035, 0.04, 0.16],
    darkCoreRgb: [0.03, 0.035, 0.10],
  },
  {
    key: 'nightlord_eclipse_beam',
    label: 'Nightlord Eclipse Beam',
    subtitle: 'Obsidian Void Column, Overhead Dark-Sun Eclipse & Ash Shards',
    defaultRadius: 1.55,
    defaultHeight: 6.4,
    defaultDuration: 3.4,
    patternKind: 3.0,
    primaryHdr: [1.38, 0.24, 1.48],
    secondaryHdr: [1.54, 0.96, 0.20],
    columnCoreRgb: [0.04, 0.012, 0.07],
    darkCoreRgb: [0.02, 0.01, 0.04],
  },
];

const SPEC_BY_KIND = new Map<OrbitalBeamKind, OrbitalBeamSpec>(
  ORBITAL_BEAM_SPECS.map((s) => [s.key, s]),
);

export type OrbitalBeamPosLike =
  | THREE.Vector3
  | readonly [number, number, number]
  | { readonly x: number; readonly y: number; readonly z: number };

export interface OrbitalBeamSpawnOpts {
  readonly radius?: number;
  readonly height?: number;
  readonly duration?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
}

export interface OrbitalBeamEntry {
  readonly id: string | number;
  readonly kind: OrbitalBeamKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius?: number;
  readonly height?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
  readonly progress?: number;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Attenuated Rim + <= 0.90 Clamp) & Shared Builders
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

/** Strictly clamps every HDR channel to <= ORBITAL_BEAM_MAX_HDR (1.80). */
function setBeamHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = ORBITAL_BEAM_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, ORBITAL_BEAM_MAX_HDR));
}

function resolveBeamColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, ORBITAL_BEAM_MAX_HDR),
      clamp(fallback[1], 0, ORBITAL_BEAM_MAX_HDR),
      clamp(fallback[2], 0, ORBITAL_BEAM_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const targetPeak = Math.min(1.64, ORBITAL_BEAM_MAX_HDR);
  const gain = targetPeak / peak;
  return [
    clamp(lin[0] * gain, 0, ORBITAL_BEAM_MAX_HDR),
    clamp(lin[1] * gain, 0, ORBITAL_BEAM_MAX_HDR),
    clamp(lin[2] * gain, 0, ORBITAL_BEAM_MAX_HDR),
  ];
}

/**
 * Bakes directional + hemisphere + vertical AO + upward-attenuated grazing rim lighting
 * onto any BufferGeometry using sRGB-to-linear decoded colors.
 * Upward faces attenuate rim via (1 - ny * ny * 0.85) and every vertex channel clamps <= 0.90.
 */
function bakeBeamSculptedGeo(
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
  const rimPower = opts.rimPower ?? 2.0;
  const rimStrength = opts.rimStrength ?? 0.44;
  const metallicSpec = opts.metallicSpec ?? 0.32;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.32 + 0.68 * smoothstep(-0.55, 0.90, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.50);
    const topCapAtten = clamp(1 - ny * ny * 0.85, 0.15, 1.0);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 12) * metallicSpec * topCapAtten;
    const rimAmt = Math.pow(clamp(1 - Math.abs(ny * 0.52 + nz * 0.48), 0, 1), rimPower)
      * rimStrength * topCapAtten;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.30 + base[0]), 0, 0.90);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.30 + base[1]), 0, 0.90);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.30 + base[2]), 0, 0.90);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading. */
function buildBeamLoftGeo(
  rings: readonly LoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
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
    metallicSpec: opts.metallicSpec ?? 0.32,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeBeamSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.32,
  });
}

/**
 * Builds a sculpted beveled horizontal ring lying in XZ at y >= yBase.
 * Supports radial scalloping / star points for ground telegraph sigils and orbiting halo-corona rings.
 */
function buildBeamRingXZGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  crestH: number,
  sides = 24,
  opts: {
    scallopFreq?: number;
    scallopAmp?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.48);
  const freq = opts.scallopFreq ?? 0;
  const amp = opts.scallopAmp ?? 0;
  const profile: readonly [number, number][] = [
    [innerR, yBase + crestH * 0.14],
    [midR, yBase + crestH],
    [outerR, yBase + crestH * 0.22],
    [midR, yBase],
  ];
  const profLen = profile.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    for (let p = 0; p < profLen; p++) {
      const r = profile[p][0] * (p === 2 ? mod : lerp(1, mod, 0.5));
      pos.push(ca * r, profile[p][1], sa * r);
    }
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const rowA = s * profLen;
    const rowB = sn * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeBeamSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Builds a vertical open/tapered orbital column cylinder with smooth outward normals & UVs
 * for the dark-core + Fresnel rim beam column ShaderMaterial.
 */
function buildBeamColumnGeo(
  rBottom: number,
  rTop: number,
  yBottom: number,
  yTop: number,
  radialSegs = 16,
  heightSegs = 12,
  opts: {
    fluteFreq?: number;
    fluteAmp?: number;
    waistPinch?: number;
    flatFaceted?: boolean;
  } = {},
): THREE.BufferGeometry {
  const fluteFreq = opts.fluteFreq ?? 0;
  const fluteAmp = opts.fluteAmp ?? 0;
  const waist = opts.waistPinch ?? 0;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let h = 0; h <= heightSegs; h++) {
    const v = h / heightSegs;
    const y = lerp(yBottom, yTop, v);
    const pinch = 1 - waist * Math.sin(v * Math.PI);
    const rBase = lerp(rBottom, rTop, v) * pinch;
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = u * TAU;
      const flute = fluteFreq > 0 ? 1 + fluteAmp * Math.cos(a * fluteFreq) : 1;
      const r = rBase * flute;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let h = 0; h < heightSegs; h++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = h * stride + s;
      const b = a + 1;
      const c = (h + 1) * stride + s;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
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
 * Sweeps a faceted beveled polygon cross-section along an arbitrary 3D polyline.
 * Used for braided lightning strands, spiraling eclipse ribbons, flare fins, and arc rings.
 */
function buildBeamTubeGeo(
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
    let ux = px;
    let uy = 0;
    let uz = pz;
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
    return bakeBeamSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Builds a faceted bevel-edged crystal/obsidian shard or lance-fin anchored at y = 0 rising to y = height.
 */
function buildBeamShardGeo(
  width: number,
  depth: number,
  height: number,
  sides = 5,
  opts: {
    midHeight?: number;
    tipLeanZ?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const mh = opts.midHeight ?? 0.38;
  const lean = opts.tipLeanZ ?? 0;
  const rings: LoftRing[] = [
    { y: 0, rx: width * 0.72, rz: depth * 0.72 },
    { y: height * mh, rx: width, rz: depth, zOff: lean * mh },
    { y: height * 0.78, rx: width * 0.56, rz: depth * 0.56, zOff: lean * 0.78 },
    { y: height, rx: 0.008, rz: 0.008, zOff: lean },
  ];
  if (opts.shade) {
    return buildBeamLoftGeo(rings, sides, opts.shade.baseHex, opts.shade.rimHex, {
      capTop: true,
      capBottom: true,
      aoStrength: opts.shade.aoStrength ?? 0.28,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return buildBeamLoftGeo(rings, sides, 0x808080, 0xb0b0b0, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

// ============================================================================
// 2. Custom Dark-Core + Fresnel HDR Rim Beam Column ShaderMaterial
// ============================================================================

const ORBITAL_BEAM_VERT = /* glsl */ `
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

const ORBITAL_BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPatternKind;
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
    // Crisp dark interior core + blazing grazing Fresnel rim (never a flat neon pancake!)
    float fresnel = pow(1.0 - ndv, 1.75);
    float coreDark = smoothstep(0.18, 0.78, ndv);

    // Animated elemental vertical veins descending/ascending along the beam column
    float vein = 0.0;
    if (uPatternKind < 0.5) {
      // 0: Solar fluted sun-lance descent streaks
      float s1 = 0.5 + 0.5 * sin(vUv.x * 37.699 + sin(vUv.y * 10.0 + uTime * 7.5) * 0.6);
      float s2 = 0.5 + 0.5 * sin(vUv.y * 18.0 + uTime * 9.0);
      vein = pow(s1, 3.0) * 0.72 + pow(s2, 4.0) * 0.28;
    } else if (uPatternKind < 1.5) {
      // 1: Glacial crystalline refraction bands
      float f1 = abs(fract(vUv.x * 6.0 + vUv.y * 2.0 - uTime * 0.8) - 0.5);
      float f2 = abs(fract(vUv.y * 10.0 + uTime * 2.6) - 0.5);
      vein = smoothstep(0.38, 0.495, max(f1, f2)) * 0.85;
    } else if (uPatternKind < 2.5) {
      // 2: Tempest crackling vertical plasma filaments
      float z1 = sin(vUv.y * 26.0 + uTime * 14.0 + sin(vUv.x * 18.85) * 2.2);
      float z2 = cos(vUv.x * 25.13 - vUv.y * 16.0 - uTime * 11.0);
      vein = smoothstep(0.72, 0.98, abs(z1 * 0.55 + z2 * 0.45));
    } else {
      // 3: Nightlord razor-thin domain-warped helical abyssal filaments weighted toward grazing Fresnel edge
      float warp = sin(vUv.y * 9.0 - uTime * 3.4) * 0.9;
      float helixA = pow(max(0.0, 1.0 - abs(sin(vUv.x * 18.85 - vUv.y * 11.5 + uTime * 4.6 + warp))), 8.0);
      float helixB = pow(max(0.0, 1.0 - abs(sin(vUv.x * 12.56 + vUv.y * 15.0 - uTime * 5.2 - warp * 0.7))), 9.0);
      vein = clamp(helixA * 0.85 + helixB * 0.65, 0.0, 1.0) * smoothstep(0.18, 0.75, fresnel);
    }

    // Soft vertical fade at very top sky tip and tight crispness at ground impact
    float topSoft = 1.0 - smoothstep(0.88, 1.0, vUv.y);
    float baseFlare = (1.0 - smoothstep(0.0, 0.14, vUv.y)) * (0.35 + 0.35 * uSurge);

    // Chromatic mix (NOT complementary addition!) keeps RGB strictly <= 1.68 with 0% whiteout
    vec3 rimCol = mix(uCoreColor, uRimColor * (1.02 + 0.14 * uSurge), clamp(fresnel * 1.05 + baseFlare * 0.5, 0.0, 1.0));
    float veinMix = clamp(vein * (0.58 + 0.25 * uSurge) * (1.0 - coreDark * 0.45), 0.0, 0.88);
    vec3 finalRgb = min(mix(rimCol, uVeinColor * 1.02, veinMix), vec3(1.68));

    float alpha = clamp((0.68 * coreDark + 0.88 * fresnel + vein * 0.24 + baseFlare * 0.22) * topSoft * uOpacity, 0.0, 0.94);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

function createBeamColumnMaterial(spec: OrbitalBeamSpec): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const rim = new THREE.Color();
  const vein = new THREE.Color();
  setBeamHDR(core, spec.columnCoreRgb[0], spec.columnCoreRgb[1], spec.columnCoreRgb[2], 0.38);
  setBeamHDR(rim, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.70);
  setBeamHDR(vein, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.68);

  return new THREE.ShaderMaterial({
    vertexShader: ORBITAL_BEAM_VERT,
    fragmentShader: ORBITAL_BEAM_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPatternKind: { value: spec.patternKind },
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
// 3. Shared 4-Stage Orbital Lifecycle Evaluator & Slot Context
// ============================================================================

interface OrbitalBeamPhaseState {
  u: number;             // 0..1 total normalized lifetime
  stage: OrbitalBeamStage;
  anticipation: number;  // 0..1 within 0.00..0.28
  snap: number;          // 0..1 within 0.28..0.44
  roar: number;          // 0..1 within 0.44..0.78
  afterglow: number;     // 0..1 within 0.78..1.00
  telegraphAlpha: number;// smooth ground sigil visibility (0..1)
  columnDrop: number;    // 0 (coiled high) -> 1 (fully slammed to ground)
  columnRadiusMul: number; // radial multiplier including 1.18x impact flare overshoot -> tapered collapse
  columnAlpha: number;   // smooth column visibility (0..1)
  shockProgress: number; // 0..1 expanding ground shockwave (smooth fade, no 1-frame pop-off)
  shockAlpha: number;    // 0..1 smooth shockwave opacity
  surge: number;         // 0..1 peak impact energy intensity
}

interface OrbitalBeamBuildCtx {
  readonly kind: OrbitalBeamKind;
  readonly spec: OrbitalBeamSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly columnLayer: THREE.Group;
  readonly orbitalLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly beamMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

interface OrbitalBeamSlot {
  readonly id: number;
  readonly kind: OrbitalBeamKind;
  readonly spec: OrbitalBeamSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly columnLayer: THREE.Group;
  readonly orbitalLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly beamMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  mode: 'timed' | 'synced';
  syncKey: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  age: number;
  duration: number;
  radius: number;
  height: number;
  yaw: number;
  phaseOffset: number;
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  readonly phaseScratch: OrbitalBeamPhaseState;
}

function evaluateOrbitalPhase(uRaw: number, out: OrbitalBeamPhaseState): OrbitalBeamPhaseState {
  const u = clamp(uRaw, 0, 1);
  out.u = u;

  if (u < ANTICIPATION_END) {
    const a = u / ANTICIPATION_END;
    out.stage = 'anticipation';
    out.anticipation = a;
    out.snap = 0;
    out.roar = 0;
    out.afterglow = 0;
    out.telegraphAlpha = smoothstep(0, 0.22, a);
    out.columnDrop = 0;
    out.columnRadiusMul = 0.08;
    out.columnAlpha = 0;
    out.shockProgress = 0;
    out.shockAlpha = 0;
    out.surge = a * 0.28;
  } else if (u < SNAP_END) {
    const s = (u - ANTICIPATION_END) / (SNAP_END - ANTICIPATION_END);
    out.stage = 'snap';
    out.anticipation = 1;
    out.snap = s;
    out.roar = 0;
    out.afterglow = 0;
    out.telegraphAlpha = 1.0;
    out.columnDrop = easeOutExpo(clamp(s / 0.48, 0, 1));
    // Explosive 1.18x radial flare overshoot peaking cleanly around s = 0.55 then settling toward 1.0
    const overshootBell = Math.sin(clamp(s, 0, 1) * Math.PI);
    out.columnRadiusMul = lerp(0.45, 1.0, easeOutBack(clamp(s * 1.15, 0, 1), 1.4)) + 0.18 * overshootBell;
    out.columnAlpha = smoothstep(0.0, 0.18, s);
    out.shockProgress = easeOutExpo(clamp((s - 0.15) / 0.85, 0, 1));
    out.shockAlpha = smoothstep(0.15, 0.30, s) * (1 - smoothstep(0.75, 1.0, s) * 0.35);
    out.surge = 0.55 + 0.45 * overshootBell;
  } else if (u < ROAR_END) {
    const r = (u - SNAP_END) / (ROAR_END - SNAP_END);
    out.stage = 'roar';
    out.anticipation = 1;
    out.snap = 1;
    out.roar = r;
    out.afterglow = 0;
    out.telegraphAlpha = 1.0 - 0.12 * r;
    out.columnDrop = 1.0;
    out.columnRadiusMul = lerp(1.04, 0.98, smoothstep(0, 0.22, r));
    out.columnAlpha = 1.0;
    // Smooth continuation & fade of ground shockwave (zero 1-frame pop-off!)
    const shockTail = clamp(r / 0.32, 0, 1);
    out.shockProgress = 1.0 + 0.38 * shockTail;
    out.shockAlpha = 0.65 * (1 - smoothstep(0, 1, shockTail));
    out.surge = lerp(0.72, 0.52, r);
  } else {
    const f = (u - ROAR_END) / (1.0 - ROAR_END);
    const collapse = smoothstep(0, 1, f);
    out.stage = 'afterglow';
    out.anticipation = 1;
    out.snap = 1;
    out.roar = 1;
    out.afterglow = f;
    out.telegraphAlpha = 1 - smoothstep(0.20, 1.0, f);
    out.columnDrop = 1.0;
    out.columnRadiusMul = lerp(0.98, 0.12, collapse);
    out.columnAlpha = 1 - smoothstep(0.0, 0.88, f);
    out.shockProgress = 1.38;
    out.shockAlpha = 0;
    out.surge = lerp(0.50, 0.0, collapse);
  }
  return out;
}

// ============================================================================
// 4. Sculpted Orbital Sky-Beam Builders & Animators (4 Archetypes)
// ============================================================================

// ============================================================================
// Subagent 1 Splice: solar_judgment_pillar & glacial_lance_barrage
// ============================================================================

const SG_SOLAR_SHOCK_COUNT = 8;
const SG_SOLAR_SKY_ARC_COUNT = 8;
const SG_SOLAR_FIN_COUNT = 8;
const SG_SOLAR_RIBBON_COUNT = 4;
const SG_SOLAR_TICK_COUNT = 8;

const SG_SOLAR_HALO_SPECS: readonly {
  readonly innerR: number;
  readonly outerR: number;
  readonly y: number;
  readonly scallopFreq: number;
  readonly scallopAmp: number;
  readonly spinSpeed: number;
  readonly tiltAmp: number;
  readonly stagger: number;
}[] = [
  { innerR: 0.90, outerR: 1.04, y: 1.45, scallopFreq: 8, scallopAmp: 0.055, spinSpeed: 1.65, tiltAmp: 0.09, stagger: 0.00 },
  { innerR: 1.14, outerR: 1.28, y: 3.15, scallopFreq: 12, scallopAmp: 0.065, spinSpeed: -1.30, tiltAmp: 0.11, stagger: 0.08 },
  { innerR: 1.38, outerR: 1.52, y: 5.05, scallopFreq: 16, scallopAmp: 0.075, spinSpeed: 1.02, tiltAmp: 0.10, stagger: 0.16 },
];

const SG_SOLAR_SKY_Y: readonly number[] = [6.2, 7.0];

const SG_GLACIAL_SHOCK_COUNT = 6;
const SG_GLACIAL_SKY_EDGE_COUNT = 6;
const SG_GLACIAL_SPINE_COUNT = 6;
const SG_GLACIAL_COLLAR_COUNT = 8;
const SG_GLACIAL_SPLINTER_COUNT = 8;
const SG_GLACIAL_SKY_Y: readonly number[] = [5.8, 6.7];
const SG_GLACIAL_OUTER_TILT = (8.2 * Math.PI) / 180; // ~8.2 deg outward so shafts diverge cleanly
const SG_GLACIAL_OUTER_TIP_R = 0.89;

const SG_GLACIAL_OUTER_SPECS: readonly {
  readonly azim: number;
  readonly height: number;
  readonly maxR: number;
  readonly snapStart: number;
  readonly spinPhase: number;
}[] = [
  { azim: Math.PI * 0.25, height: 4.78, maxR: 0.19, snapStart: 0.08, spinPhase: 0.0 },
  { azim: Math.PI * 0.75, height: 5.22, maxR: 0.19, snapStart: 0.18, spinPhase: 0.9 },
  { azim: Math.PI * 1.25, height: 4.92, maxR: 0.185, snapStart: 0.28, spinPhase: 1.8 },
  { azim: Math.PI * 1.75, height: 5.12, maxR: 0.19, snapStart: 0.36, spinPhase: 2.7 },
];

const SG_GLACIAL_COLLAR_SPECS: readonly {
  readonly azim: number;
  readonly radius: number;
  readonly height: number;
  readonly width: number;
  readonly depth: number;
  readonly lean: number;
}[] = [
  { azim: (0.5 / 8) * TAU, radius: 1.14, height: 1.06, width: 0.15, depth: 0.12, lean: 0.24 },
  { azim: (1.5 / 8) * TAU, radius: 1.22, height: 0.84, width: 0.13, depth: 0.11, lean: 0.20 },
  { azim: (2.5 / 8) * TAU, radius: 1.16, height: 1.12, width: 0.16, depth: 0.13, lean: 0.26 },
  { azim: (3.5 / 8) * TAU, radius: 1.24, height: 0.88, width: 0.13, depth: 0.11, lean: 0.21 },
  { azim: (4.5 / 8) * TAU, radius: 1.14, height: 1.04, width: 0.15, depth: 0.12, lean: 0.24 },
  { azim: (5.5 / 8) * TAU, radius: 1.22, height: 0.82, width: 0.13, depth: 0.10, lean: 0.19 },
  { azim: (6.5 / 8) * TAU, radius: 1.16, height: 1.10, width: 0.15, depth: 0.12, lean: 0.25 },
  { azim: (7.5 / 8) * TAU, radius: 1.24, height: 0.90, width: 0.14, depth: 0.11, lean: 0.22 },
];

// Orbiting splinters increase radius cleanly with altitude so they stay outside the tilted outer lance cone
const SG_GLACIAL_SPLINTER_SPECS: readonly {
  readonly baseR: number;
  readonly baseY: number;
  readonly bobAmp: number;
  readonly orbitSpeed: number;
  readonly phase: number;
  readonly height: number;
  readonly width: number;
  readonly useGlow: boolean;
}[] = [
  { baseR: 1.48, baseY: 0.65, bobAmp: 0.18, orbitSpeed: 1.65, phase: 0.0, height: 0.42, width: 0.065, useGlow: false },
  { baseR: 1.54, baseY: 1.22, bobAmp: 0.22, orbitSpeed: -1.42, phase: 0.8, height: 0.34, width: 0.052, useGlow: true },
  { baseR: 1.60, baseY: 1.80, bobAmp: 0.24, orbitSpeed: 1.50, phase: 1.6, height: 0.48, width: 0.072, useGlow: false },
  { baseR: 1.66, baseY: 2.38, bobAmp: 0.20, orbitSpeed: -1.35, phase: 2.4, height: 0.36, width: 0.055, useGlow: true },
  { baseR: 1.70, baseY: 2.95, bobAmp: 0.24, orbitSpeed: 1.28, phase: 3.2, height: 0.46, width: 0.068, useGlow: false },
  { baseR: 1.75, baseY: 3.50, bobAmp: 0.22, orbitSpeed: -1.22, phase: 4.0, height: 0.38, width: 0.056, useGlow: true },
  { baseR: 1.80, baseY: 4.02, bobAmp: 0.20, orbitSpeed: 1.18, phase: 4.8, height: 0.44, width: 0.064, useGlow: false },
  { baseR: 1.84, baseY: 4.50, bobAmp: 0.18, orbitSpeed: -1.12, phase: 5.6, height: 0.35, width: 0.052, useGlow: true },
];

/**
 * Builds a beveled curved arc segment centered at local (0, 0, 0) with y in [0, crestH].
 * Local +Z points radially outward and local X runs tangentially so each arc can expand
 * and taper its radial thickness independently without per-frame allocations.
 */
function sgBuildArcSegmentGeo(
  nominalRadius: number,
  radialWidth: number,
  arcSpanRad: number,
  crestH: number,
  segs = 6,
): THREE.BufferGeometry {
  const halfW = radialWidth * 0.5;
  const pos: number[] = [];
  const idx: number[] = [];

  // 4-point beveled diamond cross-section (bottom at y = 0, crest at y = crestH)
  const profR: readonly number[] = [-halfW, 0, halfW, 0];
  const profY: readonly number[] = [crestH * 0.16, crestH, crestH * 0.20, 0];
  const profLen = 4;

  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const th = lerp(-arcSpanRad * 0.5, arcSpanRad * 0.5, f);
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    // Slight taper near arc tips for crisp reticle silhouette
    const tipTaper = 0.72 + 0.28 * Math.sin(f * Math.PI);
    const cx = sinT * nominalRadius;
    const cz = cosT * nominalRadius - nominalRadius;
    for (let p = 0; p < profLen; p++) {
      const rOff = profR[p] * tipTaper;
      pos.push(cx + sinT * rOff, profY[p] * (0.65 + 0.35 * tipTaper), cz + cosT * rOff);
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * profLen;
    const rowB = (i + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  // Cap both ends cleanly
  const startCenter = pos.length / 3;
  const th0 = -arcSpanRad * 0.5;
  pos.push(Math.sin(th0) * nominalRadius, crestH * 0.25, Math.cos(th0) * nominalRadius - nominalRadius);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(startCenter, pn, p);
  }
  const endCenter = pos.length / 3;
  const th1 = arcSpanRad * 0.5;
  const lastRow = segs * profLen;
  pos.push(Math.sin(th1) * nominalRadius, crestH * 0.25, Math.cos(th1) * nominalRadius - nominalRadius);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(endCenter, lastRow + p, lastRow + pn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single mitered beveled hexagonal edge bar centered at (0, 0, 0) along local X,
 * radial thickness along local Z, vertical height y in [0, crestH].
 */
function sgBuildHexEdgeGeo(
  edgeLen: number,
  radialWidth: number,
  crestH: number,
): THREE.BufferGeometry {
  const halfL = edgeLen * 0.5;
  const halfW = radialWidth * 0.5;
  const miterIn = halfW * 0.577; // tan(30 deg) for crisp hexagonal corner joints
  const pos: number[] = [];
  const idx: number[] = [];

  const stations: readonly number[] = [-1, -0.78, 0, 0.78, 1];
  const profLen = 4;

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const xBase = st * halfL;
    const isEnd = Math.abs(st) > 0.99;
    const hScale = isEnd ? 0.55 : 1.0;
    const sgn = st < 0 ? -1 : st > 0 ? 1 : 0;
    // Inner edge is shorter at the mitered ends, outer edge is full length
    pos.push(
      xBase - sgn * (isEnd ? miterIn : 0), crestH * 0.18 * hScale, -halfW,
      xBase, crestH * hScale, 0,
      xBase + sgn * (isEnd ? miterIn * 0.35 : 0), crestH * 0.22 * hScale, halfW,
      xBase, 0, 0,
    );
  }

  for (let s = 0; s < stations.length - 1; s++) {
    const rowA = s * profLen;
    const rowB = (s + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  const startCenter = pos.length / 3;
  pos.push(-halfL, crestH * 0.16, 0);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(startCenter, pn, p);
  }
  const endCenter = pos.length / 3;
  const lastRow = (stations.length - 1) * profLen;
  pos.push(halfL, crestH * 0.16, 0);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(endCenter, lastRow + p, lastRow + pn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a beveled spear-diamond ground rune tick oriented radially along +X at y >= yBase.
 */
function sgBuildRuneDiamondGeo(
  innerR: number,
  outerR: number,
  halfWidth: number,
  yBase: number,
  crestH: number,
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.46);
  const pos = new Float32Array([
    // 0: inner tip, 1: left wing, 2: outer tip, 3: right wing, 4: top ridge, 5: bottom keel
    innerR, yBase + crestH * 0.12, 0,
    midR, yBase + crestH * 0.18, -halfWidth,
    outerR, yBase + crestH * 0.12, 0,
    midR, yBase + crestH * 0.18, halfWidth,
    midR, yBase + crestH, 0,
    midR, yBase, 0,
  ]);
  const idx = [
    0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0,
    0, 1, 5, 1, 2, 5, 2, 3, 5, 3, 0, 5,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted sweeping upward-curling ground flare fin anchored at local y = 0.
 * Parent pivot sits at y = 0.022 so world y always remains >= 0.022.
 */
function sgBuildSolarFlareFinGeo(isGlowRidge: boolean): THREE.BufferGeometry {
  if (!isGlowRidge) {
    const pts: [number, number, number][] = [
      [0.00, 0.025, 0.0],
      [0.04, 0.18, 0.0],
      [0.16, 0.44, 0.0],
      [0.30, 0.76, 0.0],
      [0.35, 1.04, 0.0],
      [0.31, 1.24, 0.0],
      [0.23, 1.33, 0.0],
    ];
    const radii = [0.036, 0.072, 0.074, 0.060, 0.044, 0.026, 0.007];
    return buildBeamTubeGeo(pts, radii, 4, {
      aspect: 2.35,
      shade: { baseHex: 0x9c5414, rimHex: 0xf0be44, metallicSpec: 0.48, aoStrength: 0.26 },
    });
  }
  const glowPts: [number, number, number][] = [
    [0.02, 0.05, 0.0],
    [0.06, 0.24, 0.0],
    [0.16, 0.52, 0.0],
    [0.26, 0.80, 0.0],
    [0.29, 1.04, 0.0],
    [0.23, 1.20, 0.0],
  ];
  const glowRadii = [0.016, 0.030, 0.030, 0.024, 0.016, 0.006];
  return buildBeamTubeGeo(glowPts, glowRadii, 4, { aspect: 1.75 });
}

/**
 * Builds a sculpted spiraling energy ribbon hugging the solar judgment column.
 */
function sgBuildSolarRibbonGeo(angleOffset: number): THREE.BufferGeometry {
  const segs = 28;
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const y = lerp(0.10, 7.12, v);
    const a = angleOffset + v * TAU * 1.45;
    // Hugs closely outside column (0.61 at base tapering to 0.50 at top) — strictly >= 0.26 inside Ring 0 (0.90)
    const r = lerp(0.61, 0.50, v) * (1 - 0.06 * Math.sin(v * Math.PI));
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    const endFade = Math.sin(v * Math.PI);
    radii.push(0.008 + 0.017 * Math.pow(endFade, 0.55));
  }
  return buildBeamTubeGeo(pts, radii, 4, { aspect: 2.15 });
}

/**
 * Builds a faceted hexagonal falling icicle-lance with sharp inverted plunge tip at y = 0,
 * sculpted crystal cross-guard flare, crisp undercut, and fluted glacial shaft to y = height.
 */
function sgBuildIcicleLanceGeo(
  height: number,
  maxR: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.00, rx: 0.009, rz: 0.009 },
    { y: height * 0.08, rx: maxR * 0.40, rz: maxR * 0.40, frontCrest: maxR * 0.06, backCrest: maxR * 0.06 },
    { y: height * 0.21, rx: maxR * 0.72, rz: maxR * 0.72, frontCrest: maxR * 0.09, backCrest: maxR * 0.09 },
    { y: height * 0.34, rx: maxR * 0.80, rz: maxR * 0.80, frontCrest: maxR * 0.10, backCrest: maxR * 0.10 },
    { y: height * 0.40, rx: maxR * 0.84, rz: maxR * 0.84, frontCrest: maxR * 0.14, backCrest: maxR * 0.14, sideFlare: 0.16 },
    { y: height * 0.45, rx: maxR * 0.62, rz: maxR * 0.62, sideFlare: 0.06 },
    { y: height * 0.64, rx: maxR * 0.72, rz: maxR * 0.72, frontCrest: maxR * 0.08, backCrest: maxR * 0.08 },
    { y: height * 0.81, rx: maxR * 0.78, rz: maxR * 0.78, frontCrest: maxR * 0.10, backCrest: maxR * 0.10, sideFlare: 0.10 },
    { y: height * 0.91, rx: maxR * 0.48, rz: maxR * 0.48 },
    { y: height, rx: 0.011, rz: 0.011 },
  ];
  return buildBeamLoftGeo(rings, 6, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.24,
    metallicSpec: 0.50,
  });
}

/**
 * Builds a double-pointed faceted diamond ice-crystal splinter centered vertically at y = 0.
 */
function sgBuildDoubleSplinterGeo(
  width: number,
  depth: number,
  height: number,
  shade?: { baseHex: number; rimHex: number },
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -height * 0.44, rx: 0.006, rz: 0.006 },
    { y: -height * 0.16, rx: width * 0.80, rz: depth * 0.80 },
    { y: height * 0.06, rx: width * 0.90, rz: depth * 0.90, frontCrest: depth * 0.14, sideFlare: 0.12 },
    { y: height * 0.30, rx: width * 0.58, rz: depth * 0.58 },
    { y: height * 0.56, rx: 0.006, rz: 0.006 },
  ];
  if (shade) {
    return buildBeamLoftGeo(rings, 5, shade.baseHex, shade.rimHex, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.24,
      metallicSpec: 0.48,
    });
  }
  return buildBeamLoftGeo(rings, 5, 0x808080, 0xb0b0b0, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

// ----------------------------------------------------------------------------
// Archetype 1: solar_judgment_pillar
// ----------------------------------------------------------------------------

function buildSolarJudgmentSlot(ctx: OrbitalBeamBuildCtx): void {
  const { groundLayer, columnLayer, orbitalLayer, shadedMat, primaryMat, secondaryMat, darkCoreMat, beamMat, trackGeo, parts, partLists } = ctx;

  // --- Ground Layer (strictly staggered tiers y >= 0.015: 0.015, 0.018, 0.021, 0.024, 0.026, 0.028, 0.032) ---
  const outerSigilGeo = trackGeo(buildBeamRingXZGeo(0.94, 1.14, 0.015, 0.044, 24, {
    scallopFreq: 8,
    scallopAmp: 0.045,
    shade: { baseHex: 0x8c5616, rimHex: 0xe0aa38, metallicSpec: 0.46, aoStrength: 0.24 },
  }));
  const outerSigil = new THREE.Mesh(outerSigilGeo, shadedMat);
  outerSigil.name = 'sg_solar_outer_sigil_ring';
  groundLayer.add(outerSigil);
  parts.sgSolarOuterSigil = outerSigil;

  const bezelGeo = trackGeo(buildBeamRingXZGeo(0.81, 0.90, 0.018, 0.028, 16, {
    shade: { baseHex: 0x724310, rimHex: 0xd49a2a, metallicSpec: 0.42, aoStrength: 0.26 },
  }));
  const bezelMesh = new THREE.Mesh(bezelGeo, shadedMat);
  bezelMesh.name = 'sg_solar_bezel_ring';
  groundLayer.add(bezelMesh);

  const midLockGeo = trackGeo(buildBeamRingXZGeo(0.66, 0.78, 0.021, 0.026, 24, {
    scallopFreq: 8,
    scallopAmp: 0.03,
  }));
  const midLock = new THREE.Mesh(midLockGeo, primaryMat);
  midLock.name = 'sg_solar_mid_lock_ring';
  groundLayer.add(midLock);
  parts.sgSolarMidRing = midLock;

  const ticksGrp = new THREE.Group();
  ticksGrp.name = 'sg_solar_sun_ticks_grp';
  const tickGeo = trackGeo(sgBuildRuneDiamondGeo(0.76, 1.00, 0.042, 0.024, 0.022));
  for (let i = 0; i < SG_SOLAR_TICK_COUNT; i++) {
    const tick = new THREE.Mesh(tickGeo, secondaryMat);
    tick.name = `sg_solar_sun_tick_${i}`;
    tick.rotation.y = (i / SG_SOLAR_TICK_COUNT) * TAU;
    ticksGrp.add(tick);
  }
  groundLayer.add(ticksGrp);
  parts.sgSolarTicksGrp = ticksGrp;

  const innerCoreGeo = trackGeo(buildBeamRingXZGeo(0.30, 0.44, 0.026, 0.024, 16));
  const innerCore = new THREE.Mesh(innerCoreGeo, darkCoreMat);
  innerCore.name = 'sg_solar_inner_core_ring';
  groundLayer.add(innerCore);

  const scorchedHubGeo = trackGeo(buildBeamRingXZGeo(0.06, 0.24, 0.028, 0.018, 16));
  const scorchedHub = new THREE.Mesh(scorchedHubGeo, darkCoreMat);
  scorchedHub.name = 'sg_solar_scorched_hub';
  groundLayer.add(scorchedHub);

  // Expanding segmented shockwave ring at y = 0.032 (tapers smoothly with ph.shockAlpha — zero 1-frame pop-off)
  const shockGrp = new THREE.Group();
  shockGrp.name = 'sg_solar_shockwave_grp';
  const shockArcGeo = trackGeo(sgBuildArcSegmentGeo(0.92, 0.20, TAU / SG_SOLAR_SHOCK_COUNT, 0.040, 5));
  const shockArcs: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_SHOCK_COUNT; i++) {
    const a = (i / SG_SOLAR_SHOCK_COUNT) * TAU;
    const arc = new THREE.Mesh(shockArcGeo, primaryMat);
    arc.name = `sg_solar_shock_arc_${i}`;
    arc.position.set(Math.cos(a) * 0.92, 0.032, Math.sin(a) * 0.92);
    arc.rotation.y = Math.PI * 0.5 - a;
    shockGrp.add(arc);
    shockArcs.push(arc);
  }
  groundLayer.add(shockGrp);
  parts.sgSolarShockGrp = shockGrp;
  partLists.sgSolarShockArcs = shockArcs;

  // --- Column Layer (16-sided fluted sun-lance column + dark-ochre inner spine + 4 spiraling gold ribbons) ---
  const columnGeo = trackGeo(buildBeamColumnGeo(0.56, 0.44, 0.02, 7.4, 16, 14, {
    fluteFreq: 8,
    fluteAmp: 0.06,
    waistPinch: 0.10,
  }));
  const columnMesh = new THREE.Mesh(columnGeo, beamMat);
  columnMesh.name = 'sg_solar_fluted_column';
  columnLayer.add(columnMesh);
  parts.sgSolarColumn = columnMesh;

  const spineRings: LoftRing[] = [
    { y: 0.02, rx: 0.23, rz: 0.23 },
    { y: 0.75, rx: 0.21, rz: 0.21, sideFlare: 0.08 },
    { y: 2.60, rx: 0.18, rz: 0.18, frontCrest: 0.02, backCrest: 0.02 },
    { y: 4.80, rx: 0.20, rz: 0.20, sideFlare: 0.08 },
    { y: 6.40, rx: 0.16, rz: 0.16 },
    { y: 7.30, rx: 0.03, rz: 0.03 },
  ];
  const spineGeo = trackGeo(buildBeamLoftGeo(spineRings, 8, 0x301808, 0x583010, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  }));
  const spineMesh = new THREE.Mesh(spineGeo, darkCoreMat);
  spineMesh.name = 'sg_solar_inner_spine';
  columnLayer.add(spineMesh);
  parts.sgSolarSpine = spineMesh;

  const impactCrownRings: LoftRing[] = [
    { y: 0.03, rx: 0.56, rz: 0.56 },
    { y: 0.18, rx: 0.69, rz: 0.69 },
    { y: 0.42, rx: 0.60, rz: 0.60 },
    { y: 0.68, rx: 0.46, rz: 0.46 },
  ];
  const impactCrownGeo = trackGeo(buildBeamLoftGeo(impactCrownRings, 12, 0xc88020, 0xf8d060, {
    capTop: false,
    capBottom: false,
    bakeColor: false,
  }));
  const impactCrown = new THREE.Mesh(impactCrownGeo, primaryMat);
  impactCrown.name = 'sg_solar_impact_crown';
  columnLayer.add(impactCrown);
  parts.sgSolarImpactCrown = impactCrown;

  const ribbonGrp = new THREE.Group();
  ribbonGrp.name = 'sg_solar_ribbon_grp';
  for (let i = 0; i < SG_SOLAR_RIBBON_COUNT; i++) {
    const ribGeo = trackGeo(sgBuildSolarRibbonGeo((i / SG_SOLAR_RIBBON_COUNT) * TAU));
    const rib = new THREE.Mesh(ribGeo, secondaryMat);
    rib.name = `sg_solar_ribbon_${i}`;
    ribbonGrp.add(rib);
  }
  columnLayer.add(ribbonGrp);
  parts.sgSolarRibbonGrp = ribbonGrp;

  // --- Orbital Layer (3 stacked gilt halo-corona rings, 8 ground flare fins, 2 converging sky-point rings) ---
  const halos: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_HALO_SPECS.length; i++) {
    const hs = SG_SOLAR_HALO_SPECS[i];
    const haloPivot = new THREE.Group();
    haloPivot.name = `sg_solar_halo_${i}`;
    haloPivot.position.y = hs.y;

    const crownGeo = trackGeo(buildBeamRingXZGeo(hs.innerR, hs.outerR, -0.045, 0.095, 24, {
      scallopFreq: hs.scallopFreq,
      scallopAmp: hs.scallopAmp,
      shade: { baseHex: 0x9c6218, rimHex: 0xf2c24a, metallicSpec: 0.50, aoStrength: 0.24 },
    }));
    const crownMesh = new THREE.Mesh(crownGeo, shadedMat);
    crownMesh.name = `sg_solar_halo_crown_${i}`;
    haloPivot.add(crownMesh);

    const ridgeGeo = trackGeo(buildBeamRingXZGeo(hs.innerR + 0.03, hs.outerR - 0.02, 0.032, 0.038, 16, {
      shade: { baseHex: 0x7c4810, rimHex: 0xe6ad36, metallicSpec: 0.44, aoStrength: 0.22 },
    }));
    const ridgeMesh = new THREE.Mesh(ridgeGeo, shadedMat);
    ridgeMesh.name = `sg_solar_halo_ridge_${i}`;
    haloPivot.add(ridgeMesh);

    const filamentGeo = trackGeo(buildBeamRingXZGeo(hs.innerR, hs.innerR + 0.038, -0.015, 0.032, 24));
    const filamentMesh = new THREE.Mesh(filamentGeo, primaryMat);
    filamentMesh.name = `sg_solar_halo_filament_${i}`;
    haloPivot.add(filamentMesh);

    orbitalLayer.add(haloPivot);
    halos.push(haloPivot);
  }
  partLists.sgSolarHalos = halos;

  // 8 upward-curling ground flare fins anchored at y = 0.022 around r = 1.02..1.38
  const finOuterGeo = trackGeo(sgBuildSolarFlareFinGeo(false));
  const finGlowGeo = trackGeo(sgBuildSolarFlareFinGeo(true));
  const fins: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_FIN_COUNT; i++) {
    const a = (i / SG_SOLAR_FIN_COUNT) * TAU + Math.PI / SG_SOLAR_FIN_COUNT;
    const finPivot = new THREE.Group();
    finPivot.name = `sg_solar_fin_${i}`;
    finPivot.position.set(Math.cos(a) * 1.02, 0.022, Math.sin(a) * 1.02);
    finPivot.rotation.y = -a;

    const finBody = new THREE.Mesh(finOuterGeo, shadedMat);
    finBody.name = `sg_solar_fin_body_${i}`;
    finPivot.add(finBody);

    const finGlow = new THREE.Mesh(finGlowGeo, secondaryMat);
    finGlow.name = `sg_solar_fin_glow_${i}`;
    finPivot.add(finGlow);

    orbitalLayer.add(finPivot);
    fins.push(finPivot);
  }
  partLists.sgSolarFins = fins;

  // 2 high-altitude converging sky-point lock-on rings (y = 6.2 & y = 7.0)
  const skyArcGeo = trackGeo(sgBuildArcSegmentGeo(1.0, 0.085, (TAU / SG_SOLAR_SKY_ARC_COUNT) * 0.84, 0.042, 4));
  const skyRings: THREE.Object3D[] = [];
  for (let rIdx = 0; rIdx < 2; rIdx++) {
    const skyPivot = new THREE.Group();
    skyPivot.name = `sg_solar_sky_ring_${rIdx}`;
    skyPivot.position.y = SG_SOLAR_SKY_Y[rIdx];
    const arcList: THREE.Object3D[] = [];
    for (let i = 0; i < SG_SOLAR_SKY_ARC_COUNT; i++) {
      const a = (i / SG_SOLAR_SKY_ARC_COUNT) * TAU;
      const arc = new THREE.Mesh(skyArcGeo, primaryMat);
      arc.name = `sg_solar_sky_r${rIdx}_arc_${i}`;
      arc.position.set(Math.cos(a), 0, Math.sin(a));
      arc.rotation.y = Math.PI * 0.5 - a;
      skyPivot.add(arc);
      arcList.push(arc);
    }
    orbitalLayer.add(skyPivot);
    skyRings.push(skyPivot);
    partLists[rIdx === 0 ? 'sgSolarSkyArcs0' : 'sgSolarSkyArcs1'] = arcList;
  }
  partLists.sgSolarSkyRings = skyRings;
}

function animateSolarJudgment(slot: OrbitalBeamSlot, ph: OrbitalBeamPhaseState, t: number): void {
  const rScale = slot.radius / 1.45;
  const hScale = slot.height / 7.4;
  const phase = t + slot.phaseOffset;

  // Chromatic HDR modulation strictly <= 1.68
  const pulse = 0.90 + 0.14 * ph.surge + 0.04 * Math.sin(phase * 9.0);
  setBeamHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pulse,
    slot.primaryRgb[1] * pulse,
    slot.primaryRgb[2] * pulse,
    1.68,
  );
  setBeamHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * (0.92 + 0.12 * ph.surge),
    slot.secondaryRgb[1] * (0.92 + 0.12 * ph.surge),
    slot.secondaryRgb[2] * (0.92 + 0.12 * ph.surge),
    1.68,
  );

  // Smooth material opacities across anticipation -> snap/roar -> afterglow
  const visEnv = ph.stage === 'anticipation'
    ? ph.telegraphAlpha
    : ph.stage === 'afterglow'
      ? Math.max(ph.telegraphAlpha, ph.columnAlpha)
      : 1.0;
  slot.shadedMat.opacity = clamp(visEnv, 0, 1);
  slot.primaryMat.opacity = clamp(0.90 * visEnv, 0, 0.90);
  slot.secondaryMat.opacity = clamp(0.86 * visEnv, 0, 0.86);
  slot.darkCoreMat.opacity = clamp(0.94 * visEnv, 0, 0.94);

  // Ground layer lock-on rotation & shockwave
  const midRing = slot.parts.sgSolarMidRing;
  if (midRing) midRing.rotation.y = phase * (ph.stage === 'anticipation' ? 1.8 : 0.95);
  const ticksGrp = slot.parts.sgSolarTicksGrp;
  if (ticksGrp) {
    ticksGrp.rotation.y = -phase * (ph.stage === 'anticipation' ? 1.15 : 0.55);
    const tickPulse = ph.stage === 'anticipation' ? lerp(0.88, 1.04, ph.anticipation) : 1.0 + 0.04 * ph.surge;
    ticksGrp.scale.set(tickPulse, 1.0, tickPulse);
  }

  const shockGrp = slot.parts.sgSolarShockGrp;
  const shockArcs = slot.partLists.sgSolarShockArcs;
  if (shockGrp && shockArcs) {
    if (ph.shockAlpha > 0.004) {
      shockGrp.visible = true;
      const shockR = 0.74 + ph.shockProgress * 0.72;
      const lenScale = (shockR / 0.92) * lerp(0.50, 1.02, ph.shockAlpha);
      const yScale = Math.max(0.08, ph.shockAlpha);
      const thickScale = Math.max(0.005, ph.shockAlpha * ph.shockAlpha * 1.15);
      for (let i = 0; i < shockArcs.length; i++) {
        const a = (i / SG_SOLAR_SHOCK_COUNT) * TAU;
        const arc = shockArcs[i];
        arc.position.set(Math.cos(a) * shockR, 0.032, Math.sin(a) * shockR);
        arc.scale.set(lenScale, yScale, thickScale);
      }
    } else {
      shockGrp.visible = false;
    }
  }

  // Column layer: descends rapidly on snap, flares 1.18x overshoot, tapers during afterglow
  const colVis = ph.columnAlpha > 0.004;
  slot.columnLayer.visible = colVis;
  if (colVis) {
    const colRad = rScale * ph.columnRadiusMul;
    const colH = hScale * lerp(0.32, 1.0, ph.columnDrop);
    slot.columnLayer.position.set(0, (1 - ph.columnDrop) * slot.height * 0.88, 0);
    slot.columnLayer.scale.set(colRad, colH, colRad);

    const colMesh = slot.parts.sgSolarColumn;
    if (colMesh) colMesh.rotation.y = -phase * 0.85;
    const spine = slot.parts.sgSolarSpine;
    if (spine) spine.rotation.y = phase * 1.10;
    const ribGrp = slot.parts.sgSolarRibbonGrp;
    if (ribGrp) ribGrp.rotation.y = phase * 2.65;
    const crown = slot.parts.sgSolarImpactCrown;
    if (crown) {
      const cFlare = 0.92 + 0.24 * ph.surge;
      crown.scale.set(cFlare, 0.85 + 0.35 * ph.surge, cFlare);
    }
  }

  // Orbital layer stays at yScale = 1.0 so ground fins stay strictly anchored >= 0.022
  slot.orbitalLayer.scale.set(rScale, 1.0, rScale);

  // 3 stacked orbiting gilt halo-corona rings
  const halos = slot.partLists.sgSolarHalos;
  if (halos) {
    for (let i = 0; i < halos.length; i++) {
      const hs = SG_SOLAR_HALO_SPECS[i];
      const halo = halos[i];
      if (!colVis) {
        halo.visible = false;
        continue;
      }
      const snapLocal = clamp((ph.snap - hs.stagger) / Math.max(0.12, 1 - hs.stagger), 0, 1);
      const pop = ph.stage === 'snap'
        ? easeOutBack(snapLocal, 1.55)
        : ph.stage === 'afterglow'
          ? 1 - smoothstep(0.0, 0.82, ph.afterglow)
          : 1.0;
      if (pop <= 0.01) {
        halo.visible = false;
        continue;
      }
      halo.visible = true;
      const breath = 1.0 + 0.035 * Math.sin(phase * 3.8 + i * 2.1) + 0.08 * ph.surge;
      const sXZ = pop * breath;
      const sY = pop * (0.92 + 0.14 * ph.surge);
      halo.scale.set(sXZ, sY, sXZ);
      halo.position.y = hs.y * hScale + 0.10 * Math.sin(phase * 2.4 + i * 1.7);
      halo.rotation.y = phase * hs.spinSpeed + i * 1.05;
      halo.rotation.x = Math.sin(phase * 1.5 + i * 2.2) * hs.tiltAmp;
      halo.rotation.z = Math.cos(phase * 1.3 + i * 1.9) * hs.tiltAmp;
    }
  }

  // 8 upward-curling ground flare fins erupting cleanly on snap
  const fins = slot.partLists.sgSolarFins;
  if (fins) {
    const finGrow = ph.stage === 'anticipation'
      ? 0
      : ph.stage === 'snap'
        ? easeOutBack(clamp((ph.snap - 0.06) / 0.72, 0, 1), 1.45)
        : ph.stage === 'afterglow'
          ? 1 - smoothstep(0.0, 0.80, ph.afterglow)
          : 1.0;
    const finVis = finGrow > 0.01;
    for (let i = 0; i < fins.length; i++) {
      const fin = fins[i];
      fin.visible = finVis;
      if (!finVis) continue;
      const flutter = 1.0 + 0.05 * Math.sin(phase * 7.2 + i * 1.3) + 0.09 * ph.surge;
      const sH = finGrow * flutter * clamp(hScale, 0.72, 1.35);
      fin.scale.set(finGrow * (0.96 + 0.08 * ph.surge), sH, finGrow);
    }
  }

  // 2 high-altitude converging sky-point lock-on rings (contract 2.1 -> 0.55 on anticipation, disperse cleanly on snap)
  const skyRings = slot.partLists.sgSolarSkyRings;
  if (skyRings) {
    for (let rIdx = 0; rIdx < skyRings.length; rIdx++) {
      const ring = skyRings[rIdx];
      const arcList = slot.partLists[rIdx === 0 ? 'sgSolarSkyArcs0' : 'sgSolarSkyArcs1'];
      const disperse = ph.stage === 'anticipation'
        ? 1.0
        : ph.stage === 'snap'
          ? 1 - smoothstep(0.0, 0.42, ph.snap)
          : 0.0;
      const skyVis = disperse > 0.005 && ph.telegraphAlpha > 0.005;
      ring.visible = skyVis;
      if (!skyVis || !arcList) continue;

      const tAnt = smoothstep(0, 1, clamp(ph.anticipation * (rIdx === 0 ? 1.04 : 0.96), 0, 1));
      const curR = ph.stage === 'anticipation'
        ? lerp(2.10, 0.55, tAnt)
        : lerp(0.55, 1.42, easeOutExpo(clamp(ph.snap / 0.42, 0, 1)));
      ring.position.y = SG_SOLAR_SKY_Y[rIdx] * hScale;
      ring.rotation.y = phase * (rIdx === 0 ? 1.85 : -2.25);

      const alphaEnv = ph.stage === 'anticipation' ? ph.telegraphAlpha : disperse;
      const arcLen = curR * lerp(0.45, 1.0, alphaEnv);
      const arcThick = Math.max(0.006, alphaEnv);
      for (let i = 0; i < arcList.length; i++) {
        const a = (i / SG_SOLAR_SKY_ARC_COUNT) * TAU;
        const arc = arcList[i];
        arc.position.set(Math.cos(a) * curR, 0, Math.sin(a) * curR);
        arc.scale.set(arcLen, Math.max(0.08, alphaEnv), arcThick);
      }
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: glacial_lance_barrage
// ----------------------------------------------------------------------------

function buildGlacialLanceSlot(ctx: OrbitalBeamBuildCtx): void {
  const { groundLayer, columnLayer, orbitalLayer, shadedMat, primaryMat, secondaryMat, darkCoreMat, beamMat, trackGeo, parts, partLists } = ctx;

  // --- Ground Layer (staggered tiers y >= 0.015: 0.015, 0.021, 0.024, 0.026, 0.028, 0.032) ---
  const outerHexGeo = trackGeo(buildBeamRingXZGeo(0.96, 1.18, 0.015, 0.048, 6, {
    shade: { baseHex: 0x1e4068, rimHex: 0x7ed4f6, metallicSpec: 0.48, aoStrength: 0.24 },
  }));
  const outerHex = new THREE.Mesh(outerHexGeo, shadedMat);
  outerHex.name = 'sg_glacial_outer_hex_ring';
  groundLayer.add(outerHex);
  parts.sgGlacialOuterHex = outerHex;

  // 12 sides + scallopFreq 6 gives a true razor-sharp 6-pointed frost-star rune
  const starRuneGeo = trackGeo(buildBeamRingXZGeo(0.58, 0.82, 0.021, 0.028, 12, {
    scallopFreq: 6,
    scallopAmp: 0.16,
  }));
  const starRune = new THREE.Mesh(starRuneGeo, primaryMat);
  starRune.name = 'sg_glacial_frost_star_rune';
  groundLayer.add(starRune);
  parts.sgGlacialStarRune = starRune;

  const spinesGrp = new THREE.Group();
  spinesGrp.name = 'sg_glacial_frost_spines_grp';
  const spineGeo = trackGeo(sgBuildRuneDiamondGeo(0.78, 1.04, 0.044, 0.024, 0.022));
  for (let i = 0; i < SG_GLACIAL_SPINE_COUNT; i++) {
    const sp = new THREE.Mesh(spineGeo, secondaryMat);
    sp.name = `sg_glacial_frost_spine_${i}`;
    sp.rotation.y = (i / SG_GLACIAL_SPINE_COUNT) * TAU;
    spinesGrp.add(sp);
  }
  groundLayer.add(spinesGrp);
  parts.sgGlacialSpinesGrp = spinesGrp;

  const cryoSealGeo = trackGeo(buildBeamRingXZGeo(0.24, 0.38, 0.026, 0.026, 6));
  const cryoSeal = new THREE.Mesh(cryoSealGeo, darkCoreMat);
  cryoSeal.name = 'sg_glacial_cryo_center_seal';
  groundLayer.add(cryoSeal);

  const cryoCoreHexGeo = trackGeo(buildBeamRingXZGeo(0.05, 0.20, 0.028, 0.018, 6));
  const cryoCoreHex = new THREE.Mesh(cryoCoreHexGeo, darkCoreMat);
  cryoCoreHex.name = 'sg_glacial_cryo_core_hex';
  groundLayer.add(cryoCoreHex);

  // Expanding hexagonal frost shockwave at y = 0.032 (6 beveled hex edges tapering cleanly via ph.shockAlpha)
  const shockGrp = new THREE.Group();
  shockGrp.name = 'sg_glacial_shockwave_grp';
  const shockEdgeGeo = trackGeo(sgBuildHexEdgeGeo(0.96, 0.18, 0.042));
  const shockEdges: THREE.Object3D[] = [];
  const hexApothem = Math.cos(Math.PI / 6);
  for (let i = 0; i < SG_GLACIAL_SHOCK_COUNT; i++) {
    const a = ((i + 0.5) / SG_GLACIAL_SHOCK_COUNT) * TAU;
    const edge = new THREE.Mesh(shockEdgeGeo, secondaryMat);
    edge.name = `sg_glacial_shock_edge_${i}`;
    edge.position.set(Math.cos(a) * hexApothem, 0.032, Math.sin(a) * hexApothem);
    edge.rotation.y = Math.PI * 0.5 - a;
    shockGrp.add(edge);
    shockEdges.push(edge);
  }
  groundLayer.add(shockGrp);
  parts.sgGlacialShockGrp = shockGrp;
  partLists.sgGlacialShockEdges = shockEdges;

  // --- Column Layer: Central Sovereign Icicle-Lance Spire + 4 Angled Outer Icicle-Lances ---
  const centralGrp = new THREE.Group();
  centralGrp.name = 'sg_glacial_central_grp';
  centralGrp.position.y = 0.03;

  const centralSpireGeo = trackGeo(sgBuildIcicleLanceGeo(7.2, 0.33, 0x225a88, 0x9ce2ff));
  const centralSpire = new THREE.Mesh(centralSpireGeo, shadedMat);
  centralSpire.name = 'sg_glacial_central_spire';
  centralGrp.add(centralSpire);

  const sheathGeo = trackGeo(buildBeamColumnGeo(0.40, 0.26, 0.01, 7.08, 6, 10, { flatFaceted: true }));
  const sheathMesh = new THREE.Mesh(sheathGeo, beamMat);
  sheathMesh.name = 'sg_glacial_frost_sheath';
  centralGrp.add(sheathMesh);
  parts.sgGlacialSheath = sheathMesh;

  const heartRings: LoftRing[] = [
    { y: 0.22, rx: 0.04, rz: 0.04 },
    { y: 1.40, rx: 0.13, rz: 0.13 },
    { y: 3.10, rx: 0.14, rz: 0.14 },
    { y: 5.50, rx: 0.12, rz: 0.12 },
    { y: 6.85, rx: 0.02, rz: 0.02 },
  ];
  const heartGeo = trackGeo(buildBeamLoftGeo(heartRings, 6, 0x0c1a38, 0x1a3868, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  }));
  const heartMesh = new THREE.Mesh(heartGeo, darkCoreMat);
  heartMesh.name = 'sg_glacial_cryo_heart';
  centralGrp.add(heartMesh);

  // Crisp cyan crystal edge-vein ribbons on the central lance
  const veinGrp = new THREE.Group();
  veinGrp.name = 'sg_glacial_central_veins_grp';
  for (let v = 0; v < 3; v++) {
    const va = (v / 3) * TAU;
    const pts: [number, number, number][] = [
      [Math.cos(va) * 0.09, 0.35, Math.sin(va) * 0.09],
      [Math.cos(va) * 0.27, 1.85, Math.sin(va) * 0.27],
      [Math.cos(va + 0.16) * 0.33, 2.88, Math.sin(va + 0.16) * 0.33],
      [Math.cos(va + 0.06) * 0.26, 4.65, Math.sin(va + 0.06) * 0.26],
      [Math.cos(va + 0.06) * 0.27, 5.80, Math.sin(va + 0.06) * 0.27],
      [Math.cos(va) * 0.05, 6.95, Math.sin(va) * 0.05],
    ];
    const vGeo = trackGeo(buildBeamTubeGeo(pts, [0.006, 0.014, 0.017, 0.013, 0.012, 0.005], 4, { aspect: 1.5 }));
    const vMesh = new THREE.Mesh(vGeo, primaryMat);
    vMesh.name = `sg_glacial_central_vein_${v}`;
    veinGrp.add(vMesh);
  }
  centralGrp.add(veinGrp);
  columnLayer.add(centralGrp);
  parts.sgCentralLance = centralGrp;

  // 4 Angled Outer Icicle-Lances (azims 45, 135, 225, 315; tilted ~8.2 deg outward — ZERO lance-vs-lance clipping!)
  const outerLances: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_OUTER_SPECS.length; i++) {
    const os = SG_GLACIAL_OUTER_SPECS[i];
    const lancePivot = new THREE.Group();
    lancePivot.name = `sg_glacial_outer_lance_${i}`;
    lancePivot.rotation.order = 'YXZ';
    lancePivot.position.set(
      Math.cos(os.azim) * SG_GLACIAL_OUTER_TIP_R,
      0.03,
      Math.sin(os.azim) * SG_GLACIAL_OUTER_TIP_R,
    );
    // Local +X points radially outward; rotation.z = -tilt leans local +Y shaft outward cleanly!
    lancePivot.rotation.y = -os.azim;
    lancePivot.rotation.z = -SG_GLACIAL_OUTER_TILT;

    const shaftGeo = trackGeo(sgBuildIcicleLanceGeo(os.height, os.maxR, 0x1b4d7c, 0x90dcff));
    const shaftMesh = new THREE.Mesh(shaftGeo, shadedMat);
    shaftMesh.name = `sg_glacial_outer_shaft_${i}`;
    lancePivot.add(shaftMesh);

    const glintPts: [number, number, number][] = [
      [0.06, os.height * 0.06, 0],
      [os.maxR * 0.92, os.height * 0.36, 0],
      [os.maxR * 0.78, os.height * 0.76, 0],
      [0.03, os.height * 0.94, 0],
    ];
    const glintGeo = trackGeo(buildBeamTubeGeo(glintPts, [0.006, 0.016, 0.013, 0.005], 4, { aspect: 1.6 }));
    const glintMesh = new THREE.Mesh(glintGeo, primaryMat);
    glintMesh.name = `sg_glacial_outer_glint_${i}`;
    lancePivot.add(glintMesh);

    columnLayer.add(lancePivot);
    outerLances.push(lancePivot);
  }
  partLists.sgOuterLances = outerLances;

  // --- Orbital Layer: Ground Shatter-Crystal Collar, 2 Hexagonal Sky Rings, 8 Swirling Ice Splinters ---
  const collarList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_COLLAR_COUNT; i++) {
    const cs = SG_GLACIAL_COLLAR_SPECS[i];
    const colPivot = new THREE.Group();
    colPivot.name = `sg_glacial_collar_${i}`;
    colPivot.position.set(Math.cos(cs.azim) * cs.radius, 0.022, Math.sin(cs.azim) * cs.radius);
    // Local +Z points radially outward so tipLeanZ flares shards cleanly away from outer lances
    colPivot.rotation.y = Math.PI * 0.5 - cs.azim;

    const shardGeo = trackGeo(buildBeamShardGeo(cs.width, cs.depth, cs.height, 5, {
      midHeight: 0.34,
      tipLeanZ: cs.lean,
      shade: { baseHex: 0x1a4a7a, rimHex: 0x8be2ff, metallicSpec: 0.48, aoStrength: 0.26 },
    }));
    const shardMesh = new THREE.Mesh(shardGeo, shadedMat);
    shardMesh.name = `sg_glacial_collar_shard_${i}`;
    colPivot.add(shardMesh);

    const glintShardGeo = trackGeo(buildBeamShardGeo(cs.width * 0.42, cs.depth * 0.42, cs.height * 0.84, 4, {
      midHeight: 0.36,
      tipLeanZ: cs.lean * 0.72,
    }));
    const glintShard = new THREE.Mesh(glintShardGeo, primaryMat);
    glintShard.name = `sg_glacial_collar_glint_${i}`;
    glintShard.position.set(0, 0.02, -0.045);
    colPivot.add(glintShard);

    orbitalLayer.add(colPivot);
    collarList.push(colPivot);
  }
  partLists.sgFrostCollar = collarList;

  // 2 Converging Hexagonal Sky-Point Lock-On Rings (sides = 6, y = 5.8 & 6.7)
  const skyEdgeGeo = trackGeo(sgBuildHexEdgeGeo(0.92, 0.095, 0.046));
  const frostSkyRings: THREE.Object3D[] = [];
  for (let rIdx = 0; rIdx < 2; rIdx++) {
    const skyPivot = new THREE.Group();
    skyPivot.name = `sg_glacial_sky_ring_${rIdx}`;
    skyPivot.position.y = SG_GLACIAL_SKY_Y[rIdx];
    const edgeList: THREE.Object3D[] = [];
    for (let i = 0; i < SG_GLACIAL_SKY_EDGE_COUNT; i++) {
      const a = ((i + 0.5) / SG_GLACIAL_SKY_EDGE_COUNT) * TAU;
      const edge = new THREE.Mesh(skyEdgeGeo, primaryMat);
      edge.name = `sg_glacial_sky_r${rIdx}_edge_${i}`;
      edge.position.set(Math.cos(a) * hexApothem, 0, Math.sin(a) * hexApothem);
      edge.rotation.y = Math.PI * 0.5 - a;
      skyPivot.add(edge);
      edgeList.push(edge);
    }
    orbitalLayer.add(skyPivot);
    frostSkyRings.push(skyPivot);
    partLists[rIdx === 0 ? 'sgGlacialSkyEdges0' : 'sgGlacialSkyEdges1'] = edgeList;
  }
  partLists.sgFrostSkyRings = frostSkyRings;

  // 8 Swirling Beveled Ice Splinters orbiting cleanly outside the tilted lance cluster
  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SPLINTER_COUNT; i++) {
    const sp = SG_GLACIAL_SPLINTER_SPECS[i];
    const geo = trackGeo(sgBuildDoubleSplinterGeo(
      sp.width,
      sp.width * 0.78,
      sp.height,
      sp.useGlow ? undefined : { baseHex: 0x225a88, rimHex: 0x9ce2ff },
    ));
    const mesh = new THREE.Mesh(geo, sp.useGlow ? secondaryMat : shadedMat);
    mesh.name = `sg_glacial_splinter_${i}`;
    mesh.position.set(Math.cos(sp.phase) * sp.baseR, sp.baseY, Math.sin(sp.phase) * sp.baseR);
    orbitalLayer.add(mesh);
    splinters.push(mesh);
  }
  partLists.sgFrostSplinters = splinters;
}

function animateGlacialLance(slot: OrbitalBeamSlot, ph: OrbitalBeamPhaseState, t: number): void {
  const rScale = slot.radius / 1.50;
  const hScale = slot.height / 7.2;
  const phase = t + slot.phaseOffset;

  // Chromatic HDR modulation strictly <= 1.68
  const pulse = 0.90 + 0.14 * ph.surge + 0.04 * Math.sin(phase * 8.2);
  setBeamHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pulse,
    slot.primaryRgb[1] * pulse,
    slot.primaryRgb[2] * pulse,
    1.68,
  );
  setBeamHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * (0.92 + 0.12 * ph.surge),
    slot.secondaryRgb[1] * (0.92 + 0.12 * ph.surge),
    slot.secondaryRgb[2] * (0.92 + 0.12 * ph.surge),
    1.68,
  );

  const visEnv = ph.stage === 'anticipation'
    ? ph.telegraphAlpha
    : ph.stage === 'afterglow'
      ? Math.max(ph.telegraphAlpha, ph.columnAlpha)
      : 1.0;
  slot.shadedMat.opacity = clamp(visEnv, 0, 1);
  slot.primaryMat.opacity = clamp(0.90 * visEnv, 0, 0.90);
  slot.secondaryMat.opacity = clamp(0.86 * visEnv, 0, 0.86);
  slot.darkCoreMat.opacity = clamp(0.94 * visEnv, 0, 0.94);

  // Ground layer crystalline rune rotation & hexagonal frost shockwave
  const starRune = slot.parts.sgGlacialStarRune;
  if (starRune) starRune.rotation.y = phase * (ph.stage === 'anticipation' ? 1.45 : 0.45);
  const spinesGrp = slot.parts.sgGlacialSpinesGrp;
  if (spinesGrp) {
    spinesGrp.rotation.y = -phase * (ph.stage === 'anticipation' ? 0.85 : 0.25);
    const spPulse = ph.stage === 'anticipation' ? lerp(0.84, 1.02, ph.anticipation) : 1.0 + 0.04 * ph.surge;
    spinesGrp.scale.set(spPulse, 1.0, spPulse);
  }

  const shockGrp = slot.parts.sgGlacialShockGrp;
  const shockEdges = slot.partLists.sgGlacialShockEdges;
  if (shockGrp && shockEdges) {
    if (ph.shockAlpha > 0.004) {
      shockGrp.visible = true;
      const hexR = 0.72 + ph.shockProgress * 0.76;
      const apothem = hexR * 0.8660254;
      const lenScale = hexR * lerp(0.55, 1.02, ph.shockAlpha);
      const yScale = Math.max(0.08, ph.shockAlpha);
      const thickScale = Math.max(0.005, ph.shockAlpha * ph.shockAlpha * 1.15);
      for (let i = 0; i < shockEdges.length; i++) {
        const a = ((i + 0.5) / SG_GLACIAL_SHOCK_COUNT) * TAU;
        const edge = shockEdges[i];
        edge.position.set(Math.cos(a) * apothem, 0.032, Math.sin(a) * apothem);
        edge.scale.set(lenScale, yScale, thickScale);
      }
    } else {
      shockGrp.visible = false;
    }
  }

  // Column layer: 5 falling icicle-lances (1 central sovereign spire + 4 staggered outer lances)
  const colVis = ph.columnAlpha > 0.004;
  slot.columnLayer.visible = colVis;
  slot.columnLayer.position.set(0, 0, 0);
  slot.columnLayer.scale.set(rScale, 1.0, rScale);

  const centralLance = slot.parts.sgCentralLance;
  if (centralLance) {
    centralLance.visible = colVis;
    if (colVis) {
      const cDrop = ph.stage === 'snap' ? easeOutExpo(clamp(ph.snap / 0.44, 0, 1)) : 1.0;
      const cRad = ph.columnRadiusMul;
      const cH = hScale * (ph.stage === 'afterglow' ? lerp(1.0, 0.78, ph.afterglow) : 1.0);
      const cDropY = (1 - cDrop) * 5.8 * hScale;
      centralLance.position.set(0, 0.03 + cDropY, 0);
      centralLance.scale.set(cRad, cH, cRad);
      // Subtle crystalline vibration on landing impact
      const impactShiver = ph.stage === 'snap' ? Math.sin(ph.snap * 42.0) * (1 - ph.snap) * 0.025 : 0;
      centralLance.rotation.y = phase * 0.22 + impactShiver;

      const sheath = slot.parts.sgGlacialSheath;
      if (sheath) sheath.rotation.y = -phase * 0.65;
    }
  }

  const outerLances = slot.partLists.sgOuterLances;
  if (outerLances) {
    const sinTilt = Math.sin(SG_GLACIAL_OUTER_TILT);
    const cosTilt = Math.cos(SG_GLACIAL_OUTER_TILT);
    for (let i = 0; i < outerLances.length; i++) {
      const os = SG_GLACIAL_OUTER_SPECS[i];
      const lance = outerLances[i];
      if (!colVis) {
        lance.visible = false;
        continue;
      }
      const localS = ph.stage === 'snap'
        ? clamp((ph.snap - os.snapStart) / 0.40, 0, 1)
        : 1.0;
      if (localS <= 0.005) {
        lance.visible = false;
        continue;
      }
      lance.visible = true;
      const dropEase = easeOutExpo(localS);
      const slideDist = (1 - dropEase) * 5.4 * hScale;
      // Slide cleanly along its own outward-tilted trajectory so it never clips central spire or floor
      const curR = SG_GLACIAL_OUTER_TIP_R + slideDist * sinTilt;
      const curY = 0.03 + slideDist * cosTilt;
      lance.position.set(Math.cos(os.azim) * curR, curY, Math.sin(os.azim) * curR);

      const impactFlare = ph.stage === 'snap'
        ? 1.0 + 0.16 * Math.sin(localS * Math.PI)
        : ph.stage === 'afterglow'
          ? lerp(1.0, 0.08, smoothstep(0.0, 0.86, ph.afterglow))
          : 1.0;
      const sH = hScale * (ph.stage === 'afterglow' ? lerp(1.0, 0.65, ph.afterglow) : lerp(0.82, 1.0, dropEase));
      lance.scale.set(impactFlare, sH, impactFlare);

      const recoil = ph.stage === 'snap' && localS > 0.72
        ? Math.sin((localS - 0.72) * 38.0) * (1 - localS) * 0.06
        : 0;
      lance.rotation.z = -(SG_GLACIAL_OUTER_TILT + recoil);
    }
  }

  // Orbital layer: yScale = 1.0 keeps ground shatter collar strictly anchored >= 0.022
  slot.orbitalLayer.scale.set(rScale, 1.0, rScale);

  // Crisp ground shatter-crystal collar erupting outward on impact
  const collarList = slot.partLists.sgFrostCollar;
  if (collarList) {
    const colGrow = ph.stage === 'anticipation'
      ? 0
      : ph.stage === 'snap'
        ? easeOutBack(clamp((ph.snap - 0.10) / 0.66, 0, 1), 1.50)
        : ph.stage === 'afterglow'
          ? 1 - smoothstep(0.0, 0.82, ph.afterglow)
          : 1.0;
    const collarVis = colGrow > 0.01;
    for (let i = 0; i < collarList.length; i++) {
      const shard = collarList[i];
      shard.visible = collarVis;
      if (!collarVis) continue;
      const popH = colGrow * (0.94 + 0.10 * ph.surge) * clamp(hScale, 0.75, 1.30);
      shard.scale.set(colGrow, popH, colGrow);
    }
  }

  // 2 converging hexagonal sky-point lock-on rings
  const frostSkyRings = slot.partLists.sgFrostSkyRings;
  if (frostSkyRings) {
    for (let rIdx = 0; rIdx < frostSkyRings.length; rIdx++) {
      const ring = frostSkyRings[rIdx];
      const edgeList = slot.partLists[rIdx === 0 ? 'sgGlacialSkyEdges0' : 'sgGlacialSkyEdges1'];
      const disperse = ph.stage === 'anticipation'
        ? 1.0
        : ph.stage === 'snap'
          ? 1 - smoothstep(0.0, 0.40, ph.snap)
          : 0.0;
      const skyVis = disperse > 0.005 && ph.telegraphAlpha > 0.005;
      ring.visible = skyVis;
      if (!skyVis || !edgeList) continue;

      const tAnt = smoothstep(0, 1, clamp(ph.anticipation * (rIdx === 0 ? 1.05 : 0.95), 0, 1));
      const curR = ph.stage === 'anticipation'
        ? lerp(2.15, 0.56, tAnt)
        : lerp(0.56, 1.48, easeOutExpo(clamp(ph.snap / 0.40, 0, 1)));
      const apothem = curR * 0.8660254;
      ring.position.y = SG_GLACIAL_SKY_Y[rIdx] * hScale;
      ring.rotation.y = phase * (rIdx === 0 ? 1.55 : -1.95);

      const alphaEnv = ph.stage === 'anticipation' ? ph.telegraphAlpha : disperse;
      const edgeLen = curR * lerp(0.50, 1.02, alphaEnv);
      const edgeThick = Math.max(0.006, alphaEnv);
      for (let i = 0; i < edgeList.length; i++) {
        const a = ((i + 0.5) / SG_GLACIAL_SKY_EDGE_COUNT) * TAU;
        const edge = edgeList[i];
        edge.position.set(Math.cos(a) * apothem, 0, Math.sin(a) * apothem);
        edge.scale.set(edgeLen, Math.max(0.08, alphaEnv), edgeThick);
      }
    }
  }

  // 8 swirling beveled ice splinters orbiting cleanly outside the outer lance cluster
  const splinters = slot.partLists.sgFrostSplinters;
  if (splinters) {
    const spGrow = ph.stage === 'anticipation'
      ? 0
      : ph.stage === 'snap'
        ? easeOutBack(clamp((ph.snap - 0.14) / 0.68, 0, 1), 1.35)
        : ph.stage === 'afterglow'
          ? 1 - smoothstep(0.0, 0.84, ph.afterglow)
          : 1.0;
    const spVis = spGrow > 0.01;
    for (let i = 0; i < splinters.length; i++) {
      const sp = SG_GLACIAL_SPLINTER_SPECS[i];
      const mesh = splinters[i];
      mesh.visible = spVis;
      if (!spVis) continue;
      const ang = sp.phase + phase * sp.orbitSpeed;
      const curR = sp.baseR + 0.06 * Math.sin(phase * 3.0 + sp.phase) + 0.08 * ph.surge;
      const curY = sp.baseY * hScale + Math.sin(phase * 2.6 + sp.phase) * sp.bobAmp;
      mesh.position.set(Math.cos(ang) * curR, Math.max(0.28, curY), Math.sin(ang) * curR);
      mesh.rotation.set(phase * 1.4 + sp.phase, ang + Math.PI * 0.5, phase * 1.9 + i);
      mesh.scale.setScalar(spGrow);
    }
  }
}

// ============================================================================
// 4B. Tempest Sky Smite & Nightlord Eclipse Beam Builders + Animators
// ============================================================================

const TN_TEMPEST_ARC_SPECS: readonly {
  readonly innerR: number;
  readonly outerR: number;
  readonly y: number;
  readonly tiltX: number;
  readonly tiltZ: number;
  readonly spinSpeed: number;
  readonly seed: number;
}[] = [
  { innerR: 1.06, outerR: 1.18, y: 1.55, tiltX: 0.12, tiltZ: -0.07, spinSpeed: 2.35, seed: 11 },
  { innerR: 1.28, outerR: 1.40, y: 3.45, tiltX: -0.14, tiltZ: 0.09, spinSpeed: -1.95, seed: 29 },
  { innerR: 1.50, outerR: 1.62, y: 5.35, tiltX: 0.11, tiltZ: 0.11, spinSpeed: 1.65, seed: 47 },
];

const TN_TEMPEST_SPARK_COUNT = 8;
const TN_SHOCK_ARC_COUNT = 8;
const TN_NIGHTLORD_SHARD_COUNT = 10;
const TN_ECLIPSE_INNER_CORONA_SEGS = 6;
const TN_ECLIPSE_OUTER_FLARE_SEGS = 8;
const TN_ECLIPSE_MONOLITH_COUNT = 4;

const TN_ASH_SHARD_SPECS: readonly {
  readonly baseAngle: number;
  readonly radius: number;
  readonly phase: number;
  readonly speed: number;
  readonly spinRate: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}[] = [
  { baseAngle: 0.00, radius: 1.16, phase: 0.05, speed: 0.68, spinRate: 2.1, width: 0.075, depth: 0.052, height: 0.34 },
  { baseAngle: 0.64, radius: 1.38, phase: 0.22, speed: 0.74, spinRate: -2.4, width: 0.068, depth: 0.048, height: 0.29 },
  { baseAngle: 1.28, radius: 1.24, phase: 0.41, speed: 0.62, spinRate: 1.8, width: 0.084, depth: 0.058, height: 0.38 },
  { baseAngle: 1.90, radius: 1.50, phase: 0.58, speed: 0.79, spinRate: -2.0, width: 0.064, depth: 0.044, height: 0.27 },
  { baseAngle: 2.52, radius: 1.20, phase: 0.76, speed: 0.66, spinRate: 2.5, width: 0.078, depth: 0.054, height: 0.35 },
  { baseAngle: 3.16, radius: 1.44, phase: 0.14, speed: 0.72, spinRate: -1.9, width: 0.070, depth: 0.049, height: 0.31 },
  { baseAngle: 3.78, radius: 1.30, phase: 0.33, speed: 0.65, spinRate: 2.3, width: 0.082, depth: 0.056, height: 0.36 },
  { baseAngle: 4.42, radius: 1.54, phase: 0.51, speed: 0.77, spinRate: -2.2, width: 0.062, depth: 0.045, height: 0.26 },
  { baseAngle: 5.04, radius: 1.18, phase: 0.69, speed: 0.70, spinRate: 2.0, width: 0.076, depth: 0.052, height: 0.33 },
  { baseAngle: 5.66, radius: 1.42, phase: 0.87, speed: 0.75, spinRate: -2.6, width: 0.068, depth: 0.047, height: 0.30 },
];

/** Deterministic zero-allocation trig hash in [-1, 1] for jagged storm-bolt & corona sculpting. */
function tnHashSigned(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Builds a sculpted, beveled XZ arc segment (with optional jagged ridge crest and optional
 * pivot centering at `(midR, 0, 0)` so individual segments can expand/dissolve smoothly).
 */
function tnBuildRingArcSegGeo(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  yBase: number,
  crestH: number,
  segs = 8,
  opts: {
    pivotAtMid?: boolean;
    jaggedAmp?: number;
    seed?: number;
    taperEnds?: boolean;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.5);
  const pivotX = opts.pivotAtMid ? midR : 0;
  const jagged = opts.jaggedAmp ?? 0;
  const seed = opts.seed ?? 1;
  const taperEnds = opts.taperEnds ?? true;

  const pos: number[] = [];
  const idx: number[] = [];
  const profLen = 4;

  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = lerp(startAngle, endAngle, f);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const endTaper = taperEnds ? smoothstep(0, 0.16, f) * smoothstep(1, 0.84, f) : 1;
    const widthMul = lerp(0.32, 1.0, endTaper);
    const hMul = lerp(0.28, 1.0, endTaper);
    const halfW = (outerR - innerR) * 0.5 * widthMul;
    const jagR = jagged > 0 ? tnHashSigned(seed * 19 + i * 7.3) * jagged * endTaper : 0;
    const jagY = jagged > 0 ? Math.abs(tnHashSigned(seed * 31 + i * 11.7)) * crestH * 0.45 * endTaper : 0;

    const rIn = Math.max(innerR, midR - halfW);
    const rOut = outerR + jagR;
    const rCrest = lerp(rIn, rOut, 0.48);

    const p0x = ca * rIn - pivotX;
    const p0z = sa * rIn;
    const p1x = ca * rCrest - pivotX;
    const p1z = sa * rCrest;
    const p2x = ca * rOut - pivotX;
    const p2z = sa * rOut;

    pos.push(
      p0x, yBase + crestH * 0.14 * hMul, p0z,
      p1x, yBase + (crestH + jagY) * hMul, p1z,
      p2x, yBase + crestH * 0.22 * hMul, p2z,
      p1x, yBase, p1z,
    );
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * profLen;
    const rowB = (i + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  // Cap start and end cross-sections cleanly
  const startC = pos.length / 3;
  const sa0 = Math.cos(startAngle) * midR - pivotX;
  const sz0 = Math.sin(startAngle) * midR;
  pos.push(sa0, yBase + crestH * 0.25, sz0);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(startC, pn, p);
  }

  const endC = pos.length / 3;
  const lastRow = segs * profLen;
  const sa1 = Math.cos(endAngle) * midR - pivotX;
  const sz1 = Math.sin(endAngle) * midR;
  pos.push(sa1, yBase + crestH * 0.25, sz1);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(endC, lastRow + p, lastRow + pn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeBeamSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Generates a deterministic jagged lightning-helix polyline tightly bounded in [rMin, rMax].
 */
function tnBuildJaggedHelix(
  rMin: number,
  rMax: number,
  yStart: number,
  yEnd: number,
  turns: number,
  phaseRad: number,
  steps: number,
  seed: number,
): { points: [number, number, number][]; radii: number[] } {
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  const rMid = lerp(rMin, rMax, 0.5);
  const rSpan = (rMax - rMin) * 0.5;

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const bottomFade = smoothstep(0, 0.08, f);
    const topSoft = 1 - smoothstep(0.76, 1.0, f);
    const endFade = bottomFade * topSoft;
    const zigSign = i % 2 === 0 ? 1 : -1;
    const rNoise = tnHashSigned(seed * 13 + i * 5.7);
    const aNoise = tnHashSigned(seed * 29 + i * 8.3);

    const baseR = clamp(rMid + (zigSign * 0.62 + rNoise * 0.38) * rSpan * endFade, rMin, rMax);
    const r = baseR * lerp(0.72, 1.0, topSoft);
    const a = phaseRad + f * turns * TAU + (zigSign * 0.11 + aNoise * 0.08) * endFade;
    const y = lerp(yStart, yEnd, f);
    points.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    radii.push(
      lerp(0.022, 0.040, bottomFade) * lerp(0.14, 1.0, topSoft) * (0.88 + 0.20 * Math.abs(rNoise)),
    );
  }

  return { points, radii };
}

/**
 * Generates a jagged upward-and-outward lightning prong anchored cleanly at local y = 0.
 * Placed at mesh.position.y = 0.022 so world min.y stays strictly >= 0.022 >= 0.015.
 */
function tnBuildSparkProng(
  angle: number,
  rStart: number,
  rEnd: number,
  yHeight: number,
  seed: number,
): { points: [number, number, number][]; radii: number[] } {
  const steps = 7;
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const midEnv = Math.sin(f * Math.PI);
    const zig = i % 2 === 0 ? 1 : -1;
    const a = angle + zig * 0.095 * midEnv + tnHashSigned(seed + i * 4.3) * 0.04 * midEnv;
    const r = lerp(rStart, rEnd, Math.pow(f, 0.78)) + zig * 0.045 * midEnv;
    const y = yHeight * Math.pow(f, 0.88);
    points.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    radii.push(lerp(0.038, 0.009, f));
  }
  return { points, radii };
}

/** Generates a closed jagged electric plasma arc-wire loop hugging a conductive ring. */
function tnBuildArcWireLoop(
  radius: number,
  segs: number,
  seed: number,
  radJitter: number,
  yJitter: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    const zig = i % 2 === 0 ? 1 : -1;
    const r = radius + (zig * 0.65 + tnHashSigned(seed * 7 + i * 3.1) * 0.35) * radJitter;
    const y = (zig * 0.55 + tnHashSigned(seed * 17 + i * 5.9) * 0.45) * yJitter;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

/** Generates a smooth spiral ribbon centerline strictly bounded inside [rMin, rMax]. */
function tnBuildEclipseRibbonHelix(
  rMin: number,
  rMax: number,
  yStart: number,
  yEnd: number,
  turns: number,
  phaseRad: number,
  steps: number,
): { points: [number, number, number][]; radii: number[] } {
  const points: [number, number, number][] = [];
  const radii: number[] = [];
  const rMid = lerp(rMin, rMax, 0.5);
  const rAmp = (rMax - rMin) * 0.48;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const endEnv = smoothstep(0, 0.10, f) * smoothstep(1, 0.90, f);
    const r = clamp(rMid + Math.sin(f * TAU * 1.5 + phaseRad) * rAmp * endEnv, rMin, rMax);
    const a = phaseRad + f * turns * TAU;
    const y = lerp(yStart, yEnd, f);
    points.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    radii.push(lerp(0.014, 0.044, endEnv));
  }
  return { points, radii };
}

/** Builds a sculpted flat-faceted pitch-obsidian biconvex dark-sun core disc centered at y = 0. */
function tnBuildDarkSunDiscGeo(radius: number, halfThick: number, sides = 16): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfThick, rx: radius * 0.42, rz: radius * 0.42 },
    { y: -halfThick * 0.52, rx: radius * 0.88, rz: radius * 0.88 },
    { y: 0, rx: radius, rz: radius },
    { y: halfThick * 0.52, rx: radius * 0.88, rz: radius * 0.88 },
    { y: halfThick, rx: radius * 0.42, rz: radius * 0.42 },
  ];
  return buildBeamLoftGeo(rings, sides, 0x100818, 0x28143c, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

// ----------------------------------------------------------------------------
// Archetype 3: `tempest_sky_smite`
// ----------------------------------------------------------------------------

function buildTempestSmiteSlot(ctx: OrbitalBeamBuildCtx): void {
  // 1. Ground Layer (strictly y >= 0.015 on staggered tiers: 0.015, 0.021, 0.026, 0.032)
  const lockRingGeo = ctx.trackGeo(
    buildBeamRingXZGeo(0.96, 1.18, 0.0155, 0.030, 8, {
      shade: { baseHex: 0x2a364c, rimHex: 0x6cb8ec, metallicSpec: 0.44, aoStrength: 0.24 },
    }),
  );
  const lockRing = new THREE.Mesh(lockRingGeo, ctx.shadedMat);
  lockRing.name = 'tn_tempest_octagonal_lock_ring';
  ctx.groundLayer.add(lockRing);
  ctx.parts.tnTempestLockRing = lockRing;

  const targetRingGeo = ctx.trackGeo(
    buildBeamRingXZGeo(0.64, 0.78, 0.021, 0.022, 16, {
      scallopFreq: 8,
      scallopAmp: 0.055,
    }),
  );
  const targetRing = new THREE.Mesh(targetRingGeo, ctx.primaryMat);
  targetRing.name = 'tn_tempest_targeting_ring';
  ctx.groundLayer.add(targetRing);
  ctx.parts.tnTempestTargetRing = targetRing;

  const scorchRingGeo = ctx.trackGeo(buildBeamRingXZGeo(0.26, 0.42, 0.026, 0.018, 16));
  const scorchRing = new THREE.Mesh(scorchRingGeo, ctx.darkCoreMat);
  scorchRing.name = 'tn_tempest_scorch_core_ring';
  ctx.groundLayer.add(scorchRing);
  ctx.parts.tnTempestScorchRing = scorchRing;

  const shockGroup = new THREE.Group();
  shockGroup.name = 'tn_tempest_shock_group';
  shockGroup.visible = false;
  ctx.groundLayer.add(shockGroup);
  ctx.parts.tnTempestShockGroup = shockGroup;

  const shockArcHalf = (TAU / TN_SHOCK_ARC_COUNT) * 0.46;
  const shockArcGeo = ctx.trackGeo(
    tnBuildRingArcSegGeo(0.84, 1.04, -shockArcHalf, shockArcHalf, 0.0, 0.028, 5, {
      pivotAtMid: true,
      jaggedAmp: 0.035,
      seed: 19,
      taperEnds: true,
    }),
  );
  const shockArcs: THREE.Object3D[] = [];
  const shockMidR = 0.94;
  for (let i = 0; i < TN_SHOCK_ARC_COUNT; i++) {
    const a = (i / TN_SHOCK_ARC_COUNT) * TAU;
    const seg = new THREE.Mesh(shockArcGeo, ctx.secondaryMat);
    seg.name = `tn_tempest_shock_arc_${i}`;
    seg.position.set(Math.cos(a) * shockMidR, 0.032, Math.sin(a) * shockMidR);
    seg.rotation.y = -a;
    shockGroup.add(seg);
    shockArcs.push(seg);
  }
  ctx.partLists.tnTempestShockArcs = shockArcs;

  // 2. Column Layer — Dark-Indigo Plasma Core + Faceted Inner Spine + 3 Braided Storm-Bolt Strands
  const columnGeo = ctx.trackGeo(
    buildBeamColumnGeo(0.44, 0.36, 0.02, 7.4, 16, 14, { waistPinch: 0.08 }),
  );
  const columnMesh = new THREE.Mesh(columnGeo, ctx.beamMat);
  columnMesh.name = 'tn_tempest_plasma_column';
  ctx.columnLayer.add(columnMesh);
  ctx.parts.tnTempestColumn = columnMesh;

  const spineGeo = ctx.trackGeo(
    buildBeamColumnGeo(0.22, 0.16, 0.02, 7.3, 8, 8, { waistPinch: 0.10, flatFaceted: true }),
  );
  const spineMesh = new THREE.Mesh(spineGeo, ctx.darkCoreMat);
  spineMesh.name = 'tn_tempest_inner_spine';
  ctx.columnLayer.add(spineMesh);
  ctx.parts.tnTempestSpine = spineMesh;

  const stormStrands: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const phase = (i / 3) * TAU;
    const { points, radii } = tnBuildJaggedHelix(0.56, 0.70, 0.04, 7.30, 2.5, phase, 44, 17 + i * 31);
    const strandGeo = ctx.trackGeo(buildBeamTubeGeo(points, radii, 4, { capEnds: true, aspect: 1.0 }));
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const strand = new THREE.Mesh(strandGeo, mat);
    strand.name = `tn_tempest_braid_strand_${i}`;
    ctx.columnLayer.add(strand);
    stormStrands.push(strand);
  }
  ctx.partLists.tnStormStrands = stormStrands;

  // 3. Orbital Layer — 3 Conductive Arc-Rings, 8-Prong Spark-Crown, & 2 Converging Sky-Point Rings
  const arcRings: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_ARC_SPECS.length; i++) {
    const cfg = TN_TEMPEST_ARC_SPECS[i];
    const ringGroup = new THREE.Group();
    ringGroup.name = `tn_tempest_arc_ring_${i}`;
    ringGroup.position.set(0, cfg.y, 0);
    ringGroup.rotation.set(cfg.tiltX, i * 0.9, cfg.tiltZ);

    const collarGeo = ctx.trackGeo(
      buildBeamRingXZGeo(cfg.innerR, cfg.innerR + 0.075, -0.034, 0.068, 16, {
        scallopFreq: 8,
        scallopAmp: 0.03,
        shade: { baseHex: 0x465268, rimHex: 0x90d0ff, metallicSpec: 0.50, aoStrength: 0.22 },
      }),
    );
    const collarMesh = new THREE.Mesh(collarGeo, ctx.shadedMat);
    collarMesh.name = `tn_tempest_arc_collar_${i}`;
    ringGroup.add(collarMesh);

    const wirePts = tnBuildArcWireLoop(cfg.outerR - 0.022, 32, cfg.seed, 0.020, 0.036);
    const wireGeo = ctx.trackGeo(buildBeamTubeGeo(wirePts, 0.020, 4, { closed: true }));
    const wireMat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    wireMesh.name = `tn_tempest_arc_wire_${i}`;
    ringGroup.add(wireMesh);

    ctx.orbitalLayer.add(ringGroup);
    arcRings.push(ringGroup);
  }
  ctx.partLists.tnArcRings = arcRings;

  const sparkCrown: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_SPARK_COUNT; i++) {
    const a = (i / TN_TEMPEST_SPARK_COUNT) * TAU + 0.20;
    const peakH = i % 2 === 0 ? 1.18 : 0.90;
    const { points, radii } = tnBuildSparkProng(a, 1.04, 1.36, peakH, 101 + i * 23);
    const prongGeo = ctx.trackGeo(buildBeamTubeGeo(points, radii, 4, { capEnds: true }));
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const prong = new THREE.Mesh(prongGeo, mat);
    prong.name = `tn_tempest_spark_prong_${i}`;
    prong.position.y = 0.048;
    prong.visible = false;
    ctx.orbitalLayer.add(prong);
    sparkCrown.push(prong);
  }
  ctx.partLists.tnSparkCrown = sparkCrown;

  const skyRings: THREE.Object3D[] = [];
  const skyRing0Geo = ctx.trackGeo(
    buildBeamRingXZGeo(0.72, 0.86, 0.0, 0.036, 16, { scallopFreq: 8, scallopAmp: 0.05 }),
  );
  const skyRing0 = new THREE.Mesh(skyRing0Geo, ctx.primaryMat);
  skyRing0.name = 'tn_tempest_sky_ring_0';
  skyRing0.position.y = 6.30;
  ctx.orbitalLayer.add(skyRing0);
  skyRings.push(skyRing0);

  const skyRing1Geo = ctx.trackGeo(
    buildBeamRingXZGeo(0.96, 1.12, 0.0, 0.042, 16, { scallopFreq: 8, scallopAmp: 0.06 }),
  );
  const skyRing1 = new THREE.Mesh(skyRing1Geo, ctx.primaryMat);
  skyRing1.name = 'tn_tempest_sky_ring_1';
  skyRing1.position.y = 7.10;
  ctx.orbitalLayer.add(skyRing1);
  skyRings.push(skyRing1);
  ctx.partLists.tnTempestSkyRings = skyRings;
}

function animateTempestSmite(
  slot: OrbitalBeamSlot,
  ph: OrbitalBeamPhaseState,
  t: number,
): void {
  const rScale = slot.radius / slot.spec.defaultRadius;
  const hScale = slot.height / slot.spec.defaultHeight;
  const tPh = t + slot.phaseOffset;

  // Strictly clamped chromatic HDR (<= 1.68) with subtle electric surge crackle
  const crackle = 0.94 + 0.08 * Math.sin(tPh * 27.0) * (ph.stage === 'snap' || ph.stage === 'roar' ? 1 : 0.25);
  const hdrGain = clamp((0.88 + 0.14 * ph.surge) * crackle, 0.65, 1.05);
  setBeamHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.68,
  );
  setBeamHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.68,
  );

  const baseVis = Math.max(ph.telegraphAlpha, ph.columnAlpha);
  slot.shadedMat.opacity = clamp(baseVis, 0, 1);
  slot.darkCoreMat.opacity = clamp(baseVis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(baseVis * 0.92, 0, 0.92);
  slot.secondaryMat.opacity = clamp(baseVis * 0.88, 0, 0.88);

  // 1. Ground Layer rotation & shockwave smooth fade
  const lockRing = slot.parts.tnTempestLockRing;
  if (lockRing) lockRing.rotation.y = tPh * 0.32;
  const targetRing = slot.parts.tnTempestTargetRing;
  if (targetRing) targetRing.rotation.y = -tPh * (ph.stage === 'anticipation' ? 1.85 : 1.15);
  const scorchRing = slot.parts.tnTempestScorchRing;
  if (scorchRing) scorchRing.rotation.y = tPh * 0.65;

  const shockGroup = slot.parts.tnTempestShockGroup;
  const shockArcs = slot.partLists.tnTempestShockArcs;
  if (shockGroup && shockArcs) {
    const showShock = ph.shockAlpha > 0.01;
    shockGroup.visible = showShock;
    if (showShock) {
      const shockR = lerp(0.82, 1.48, clamp(ph.shockProgress / 1.38, 0, 1));
      shockGroup.scale.set(shockR, 1.0, shockR);
      shockGroup.rotation.y = tPh * 1.4;
      const segFade = clamp(ph.shockAlpha * 1.35, 0.03, 1.0);
      for (let i = 0; i < shockArcs.length; i++) {
        shockArcs[i].scale.set(segFade, segFade, segFade);
      }
    }
  }

  // 2. Column Layer — Explosive sky-fall slam + 3 braided jagged storm-bolt strands
  const showCol = ph.columnAlpha > 0.01;
  slot.columnLayer.visible = showCol;
  if (showCol) {
    const drop = ph.columnDrop;
    const colR = rScale * ph.columnRadiusMul;
    slot.columnLayer.position.set(0, (1 - drop) * slot.height, 0);
    slot.columnLayer.scale.set(colR, Math.max(0.06, drop) * hScale, colR);

    const strands = slot.partLists.tnStormStrands;
    if (strands) {
      const spinRate = ph.stage === 'snap' ? 6.8 : ph.stage === 'roar' ? 5.2 : 3.2;
      const jitterAmt = ph.stage === 'snap' || ph.stage === 'roar' ? 0.045 : 0.01;
      for (let i = 0; i < strands.length; i++) {
        const strand = strands[i];
        const j = Math.sin(tPh * (24.0 + i * 7.0) + i * 2.1);
        strand.rotation.y = tPh * spinRate * (i === 1 ? -0.82 : 1.0) + j * 0.08;
        const sPulse = 0.97 + j * jitterAmt * 0.65;
        strand.scale.set(sPulse, 1.0, sPulse);
      }
    }
  }

  // 3. Orbital Layer — 3 Counter-Rotating Conductive Arc-Rings (guaranteed >= 0.25 clearance!)
  slot.orbitalLayer.position.set(0, 0, 0);
  slot.orbitalLayer.scale.set(1, 1, 1);

  const arcRings = slot.partLists.tnArcRings;
  if (arcRings) {
    let ringScaleBase = 1.0;
    if (ph.stage === 'anticipation') {
      ringScaleBase = lerp(0.56, 0.98, easeOutExpo(ph.anticipation));
    } else if (ph.stage === 'snap') {
      ringScaleBase = Math.max(1.02 + 0.18 * Math.sin(ph.snap * Math.PI), ph.columnRadiusMul * 0.98);
    } else if (ph.stage === 'roar') {
      ringScaleBase = 1.02 + 0.03 * Math.sin(tPh * 5.2);
    } else {
      ringScaleBase = lerp(1.02, 0.70, smoothstep(0, 1, ph.afterglow));
    }

    for (let i = 0; i < arcRings.length; i++) {
      const ring = arcRings[i];
      const cfg = TN_TEMPEST_ARC_SPECS[i];
      const bob = Math.sin(tPh * 3.4 + i * 2.09) * 0.08 * hScale;
      ring.position.set(0, cfg.y * hScale + bob, 0);
      ring.rotation.set(
        cfg.tiltX + Math.sin(tPh * 2.2 + i) * 0.03,
        tPh * cfg.spinSpeed + i * 1.1,
        cfg.tiltZ + Math.cos(tPh * 2.0 + i) * 0.03,
      );
      const rs = rScale * ringScaleBase;
      ring.scale.set(rs, Math.max(0.45, hScale * 0.85 + 0.15), rs);
    }
  }

  // Ground Ionization Spark-Crown (strictly y >= 0.022 >= 0.015)
  const sparkCrown = slot.partLists.tnSparkCrown;
  if (sparkCrown) {
    let crownEnv = 0;
    if (ph.stage === 'snap') {
      crownEnv = easeOutBack(clamp((ph.snap - 0.18) / 0.55, 0, 1), 1.35);
    } else if (ph.stage === 'roar') {
      crownEnv = 1.0;
    } else if (ph.stage === 'afterglow') {
      crownEnv = 1 - smoothstep(0.0, 0.72, ph.afterglow);
    }
    const showCrown = crownEnv > 0.02;
    for (let i = 0; i < sparkCrown.length; i++) {
      const prong = sparkCrown[i];
      prong.visible = showCrown;
      if (showCrown) {
        const flicker = 0.84 + 0.22 * Math.sin(tPh * 19.0 + i * 1.9);
        const hGrow = clamp(crownEnv * flicker, 0.05, 1.18);
        const rGrow = rScale * lerp(0.85, 1.04, clamp(crownEnv, 0, 1));
        prong.position.y = 0.048;
        prong.rotation.y = Math.sin(tPh * 6.0 + i) * 0.04;
        prong.scale.set(rGrow, hGrow * Math.min(1.15, hScale), rGrow);
      }
    }
  }

  // 2 Converging Sky-Point Thunder Rings (y = 6.30 & y = 7.10; contract on anticipation, disperse cleanly on snap)
  const skyRings = slot.partLists.tnTempestSkyRings;
  if (skyRings && skyRings.length >= 2) {
    const disperse = ph.stage === 'anticipation'
      ? 1.0
      : ph.stage === 'snap'
        ? 1 - smoothstep(0.0, 0.42, ph.snap)
        : 0.0;
    const showSky = disperse > 0.005 && ph.telegraphAlpha > 0.005;

    skyRings[0].visible = showSky;
    skyRings[1].visible = showSky;
    if (showSky) {
      const skyMul = ph.stage === 'anticipation'
        ? lerp(1.85, 0.58, easeOutExpo(ph.anticipation))
        : lerp(0.58, 1.38, easeOutExpo(clamp(ph.snap / 0.42, 0, 1))) * Math.max(0.08, disperse);
      const yScale = ph.stage === 'anticipation' ? ph.telegraphAlpha : disperse;
      const s0 = rScale * skyMul;
      const s1 = rScale * skyMul * 1.06;
      skyRings[0].position.set(0, 6.30 * hScale, 0);
      skyRings[0].rotation.y = tPh * 2.6;
      skyRings[0].scale.set(s0, Math.max(0.05, yScale), s0);

      skyRings[1].position.set(0, 7.10 * hScale, 0);
      skyRings[1].rotation.y = -tPh * 3.1;
      skyRings[1].scale.set(s1, Math.max(0.05, yScale), s1);
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 4: `nightlord_eclipse_beam`
// ----------------------------------------------------------------------------

function buildNightlordEclipseSlot(ctx: OrbitalBeamBuildCtx): void {
  // 1. Ground Layer (strictly y >= 0.015 on staggered tiers: 0.015, 0.020, 0.026, 0.032)
  const impactRingGeo = ctx.trackGeo(
    buildBeamRingXZGeo(0.98, 1.24, 0.0155, 0.034, 20, {
      scallopFreq: 10,
      scallopAmp: 0.045,
      shade: { baseHex: 0x1c1228, rimHex: 0x8c4cd8, metallicSpec: 0.38, aoStrength: 0.30 },
    }),
  );
  const impactRing = new THREE.Mesh(impactRingGeo, ctx.shadedMat);
  impactRing.name = 'tn_nightlord_obsidian_impact_ring';
  ctx.groundLayer.add(impactRing);
  ctx.parts.tnNightlordImpactRing = impactRing;

  const scorchDiscGeo = ctx.trackGeo(buildBeamRingXZGeo(0.34, 0.88, 0.020, 0.018, 24));
  const scorchDisc = new THREE.Mesh(scorchDiscGeo, ctx.darkCoreMat);
  scorchDisc.name = 'tn_nightlord_scorch_disc_ring';
  ctx.groundLayer.add(scorchDisc);
  ctx.parts.tnNightlordScorchDisc = scorchDisc;

  // Etched eclipse-gold sundered-moon lock-on rune (y = 0.026, r = 0.68..0.82)
  const moonRuneGroup = new THREE.Group();
  moonRuneGroup.name = 'tn_nightlord_sundered_moon_group';
  ctx.groundLayer.add(moonRuneGroup);
  ctx.parts.tnNightlordMoonRune = moonRuneGroup;

  const moonArc0Geo = ctx.trackGeo(
    tnBuildRingArcSegGeo(0.68, 0.82, 0.22, Math.PI - 0.22, 0.026, 0.020, 12, { taperEnds: true }),
  );
  const moonArc0 = new THREE.Mesh(moonArc0Geo, ctx.secondaryMat);
  moonArc0.name = 'tn_nightlord_moon_arc_0';
  moonRuneGroup.add(moonArc0);

  const moonArc1Geo = ctx.trackGeo(
    tnBuildRingArcSegGeo(0.68, 0.82, Math.PI + 0.22, TAU - 0.22, 0.026, 0.020, 12, { taperEnds: true }),
  );
  const moonArc1 = new THREE.Mesh(moonArc1Geo, ctx.secondaryMat);
  moonArc1.name = 'tn_nightlord_moon_arc_1';
  moonRuneGroup.add(moonArc1);

  const moonNotch0Geo = ctx.trackGeo(
    tnBuildRingArcSegGeo(0.66, 0.84, -0.09, 0.09, 0.026, 0.024, 3, { taperEnds: true }),
  );
  const moonNotch0 = new THREE.Mesh(moonNotch0Geo, ctx.secondaryMat);
  moonNotch0.name = 'tn_nightlord_moon_notch_0';
  moonRuneGroup.add(moonNotch0);

  const moonNotch1Geo = ctx.trackGeo(
    tnBuildRingArcSegGeo(0.66, 0.84, Math.PI - 0.09, Math.PI + 0.09, 0.026, 0.024, 3, { taperEnds: true }),
  );
  const moonNotch1 = new THREE.Mesh(moonNotch1Geo, ctx.secondaryMat);
  moonNotch1.name = 'tn_nightlord_moon_notch_1';
  moonRuneGroup.add(moonNotch1);

  // Expanding crimson-amethyst eclipse shockwave (y = 0.032, r = 0.84..1.04)
  const shockGroup = new THREE.Group();
  shockGroup.name = 'tn_nightlord_shock_group';
  shockGroup.visible = false;
  ctx.groundLayer.add(shockGroup);
  ctx.parts.tnNightlordShockGroup = shockGroup;

  const shockHalf = (TAU / TN_SHOCK_ARC_COUNT) * 0.45;
  const shockSegGeo = ctx.trackGeo(
    tnBuildRingArcSegGeo(0.84, 1.04, -shockHalf, shockHalf, 0.0, 0.028, 5, {
      pivotAtMid: true,
      jaggedAmp: 0.028,
      seed: 41,
      taperEnds: true,
    }),
  );
  const shockArcs: THREE.Object3D[] = [];
  const shockMidR = 0.94;
  for (let i = 0; i < TN_SHOCK_ARC_COUNT; i++) {
    const a = (i / TN_SHOCK_ARC_COUNT) * TAU;
    const seg = new THREE.Mesh(shockSegGeo, ctx.primaryMat);
    seg.name = `tn_nightlord_shock_arc_${i}`;
    seg.position.set(Math.cos(a) * shockMidR, 0.032, Math.sin(a) * shockMidR);
    seg.rotation.y = -a;
    shockGroup.add(seg);
    shockArcs.push(seg);
  }
  ctx.partLists.tnNightlordShockArcs = shockArcs;

  // 2. Column Layer — Obsidian Void-Core Column + Faceted Void Spire + 3 Razor-Thin Spiral Ribbons
  const columnGeo = ctx.trackGeo(
    buildBeamColumnGeo(0.52, 0.44, 0.02, 6.22, 16, 14, { waistPinch: 0.12 }),
  );
  const columnMesh = new THREE.Mesh(columnGeo, ctx.beamMat);
  columnMesh.name = 'tn_nightlord_void_column';
  ctx.columnLayer.add(columnMesh);
  ctx.parts.tnNightlordColumn = columnMesh;

  const spireGeo = ctx.trackGeo(
    buildBeamColumnGeo(0.28, 0.22, 0.02, 6.18, 8, 8, { waistPinch: 0.12, flatFaceted: true }),
  );
  const spireMesh = new THREE.Mesh(spireGeo, ctx.darkCoreMat);
  spireMesh.name = 'tn_nightlord_void_core_spire';
  ctx.columnLayer.add(spireMesh);
  ctx.parts.tnNightlordSpire = spireMesh;

  const ribbons: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const phase = (i / 3) * TAU;
    const { points, radii } = tnBuildEclipseRibbonHelix(0.68, 0.82, 0.05, 6.10, 2.2, phase, 48);
    const ribbonGeo = ctx.trackGeo(buildBeamTubeGeo(points, radii, 4, { capEnds: true, aspect: 0.22 }));
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const ribbon = new THREE.Mesh(ribbonGeo, mat);
    ribbon.name = `tn_nightlord_eclipse_ribbon_${i}`;
    ctx.columnLayer.add(ribbon);
    ribbons.push(ribbon);
  }
  ctx.partLists.tnEclipseRibbons = ribbons;

  // 3. Orbital Layer — Overhead Fractured Dark-Sun Eclipse Disc (y = 6.25m @ slot.height = 6.4)
  const eclipseDisc = new THREE.Group();
  eclipseDisc.name = 'tn_nightlord_eclipse_disc_group';
  eclipseDisc.position.set(0, 6.25, 0);
  eclipseDisc.rotation.set(0.18, 0, 0);
  ctx.orbitalLayer.add(eclipseDisc);
  ctx.parts.tnEclipseDisc = eclipseDisc;

  const discCoreGeo = ctx.trackGeo(tnBuildDarkSunDiscGeo(1.08, 0.13, 16));
  const discCore = new THREE.Mesh(discCoreGeo, ctx.darkCoreMat);
  discCore.name = 'tn_nightlord_eclipse_disc_core';
  eclipseDisc.add(discCore);

  // Fiery crimson-violet fractured inner corona ring (r = 1.12..1.42)
  const innerCoronaGroup = new THREE.Group();
  innerCoronaGroup.name = 'tn_nightlord_inner_corona_group';
  eclipseDisc.add(innerCoronaGroup);
  ctx.parts.tnEclipseInnerCorona = innerCoronaGroup;

  const innerArcSpan = (TAU / TN_ECLIPSE_INNER_CORONA_SEGS) * 0.82;
  for (let i = 0; i < TN_ECLIPSE_INNER_CORONA_SEGS; i++) {
    const a0 = (i / TN_ECLIPSE_INNER_CORONA_SEGS) * TAU;
    const segGeo = ctx.trackGeo(
      tnBuildRingArcSegGeo(1.12, 1.42, a0, a0 + innerArcSpan, -0.06, 0.15, 7, {
        jaggedAmp: 0.065,
        seed: 71 + i * 13,
        taperEnds: true,
      }),
    );
    const segMesh = new THREE.Mesh(segGeo, ctx.primaryMat);
    segMesh.name = `tn_nightlord_inner_corona_seg_${i}`;
    innerCoronaGroup.add(segMesh);
  }

  // Outer segmented eclipse-gold flare ring (r = 1.44..1.66)
  const outerFlareGroup = new THREE.Group();
  outerFlareGroup.name = 'tn_nightlord_outer_flare_group';
  eclipseDisc.add(outerFlareGroup);
  ctx.parts.tnEclipseOuterFlare = outerFlareGroup;

  const outerArcSpan = (TAU / TN_ECLIPSE_OUTER_FLARE_SEGS) * 0.74;
  for (let i = 0; i < TN_ECLIPSE_OUTER_FLARE_SEGS; i++) {
    const a0 = (i / TN_ECLIPSE_OUTER_FLARE_SEGS) * TAU + 0.18;
    const segGeo = ctx.trackGeo(
      tnBuildRingArcSegGeo(1.44, 1.66, a0, a0 + outerArcSpan, -0.045, 0.11, 6, {
        jaggedAmp: 0.045,
        seed: 131 + i * 17,
        taperEnds: true,
      }),
    );
    const segMesh = new THREE.Mesh(segGeo, ctx.secondaryMat);
    segMesh.name = `tn_nightlord_outer_flare_seg_${i}`;
    outerFlareGroup.add(segMesh);
  }

  // 4 Fractured Dark-Obsidian Crown Monolith Shards orbiting eclipse perimeter (r = 1.72..1.98)
  const monolithGroup = new THREE.Group();
  monolithGroup.name = 'tn_nightlord_monolith_ring_group';
  eclipseDisc.add(monolithGroup);
  ctx.parts.tnEclipseMonolithGroup = monolithGroup;

  const monolithGeo = ctx.trackGeo(
    buildBeamShardGeo(0.13, 0.10, 0.38, 5, {
      midHeight: 0.42,
      tipLeanZ: 0.05,
      shade: { baseHex: 0x1e142c, rimHex: 0x9850e4, metallicSpec: 0.42, aoStrength: 0.28 },
    }),
  );
  monolithGeo.translate(0, -0.19, 0);

  const monoliths: THREE.Object3D[] = [];
  for (let i = 0; i < TN_ECLIPSE_MONOLITH_COUNT; i++) {
    const a = (i / TN_ECLIPSE_MONOLITH_COUNT) * TAU + Math.PI * 0.25;
    const orbitR = i % 2 === 0 ? 1.82 : 1.90;
    const mono = new THREE.Mesh(monolithGeo, ctx.shadedMat);
    mono.name = `tn_nightlord_crown_monolith_${i}`;
    mono.position.set(Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR);
    mono.rotation.set(0.28, -a + Math.PI * 0.5, -0.22);
    monolithGroup.add(mono);
    monoliths.push(mono);
  }
  ctx.partLists.tnEclipseMonoliths = monoliths;

  // 10 Levitating Sculpted Obsidian Ash-Shards (r = 1.14..1.56, y = 0.25..4.90)
  const ashShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_SHARD_COUNT; i++) {
    const cfg = TN_ASH_SHARD_SPECS[i];
    const rimHex = i % 3 === 0 ? 0xc46ee8 : 0x9850e4;
    const shardGeo = ctx.trackGeo(
      buildBeamShardGeo(cfg.width, cfg.depth, cfg.height, 5, {
        midHeight: 0.38,
        tipLeanZ: 0.04,
        shade: { baseHex: 0x1e142c, rimHex, metallicSpec: 0.40, aoStrength: 0.26 },
      }),
    );
    shardGeo.translate(0, -cfg.height * 0.45, 0);
    const shard = new THREE.Mesh(shardGeo, ctx.shadedMat);
    shard.name = `tn_nightlord_ash_shard_${i}`;
    shard.position.set(Math.cos(cfg.baseAngle) * cfg.radius, 0.45, Math.sin(cfg.baseAngle) * cfg.radius);
    ctx.orbitalLayer.add(shard);
    ashShards.push(shard);
  }
  ctx.partLists.tnAshShards = ashShards;

  // 2 Converging Sky-Point Eclipse Rings (y = 5.40 & y = 6.25)
  const skyRings: THREE.Object3D[] = [];
  const skyRing0Geo = ctx.trackGeo(
    buildBeamRingXZGeo(0.76, 0.90, 0.0, 0.034, 18, { scallopFreq: 6, scallopAmp: 0.05 }),
  );
  const skyRing0 = new THREE.Mesh(skyRing0Geo, ctx.secondaryMat);
  skyRing0.name = 'tn_nightlord_sky_ring_0';
  skyRing0.position.y = 5.40;
  ctx.orbitalLayer.add(skyRing0);
  skyRings.push(skyRing0);

  const skyRing1Geo = ctx.trackGeo(
    buildBeamRingXZGeo(1.02, 1.16, 0.0, 0.038, 18, { scallopFreq: 6, scallopAmp: 0.06 }),
  );
  const skyRing1 = new THREE.Mesh(skyRing1Geo, ctx.secondaryMat);
  skyRing1.name = 'tn_nightlord_sky_ring_1';
  skyRing1.position.y = 6.25;
  ctx.orbitalLayer.add(skyRing1);
  skyRings.push(skyRing1);
  ctx.partLists.tnNightlordSkyRings = skyRings;
}

function animateNightlordEclipse(
  slot: OrbitalBeamSlot,
  ph: OrbitalBeamPhaseState,
  t: number,
): void {
  const rScale = slot.radius / slot.spec.defaultRadius;
  const hScale = slot.height / slot.spec.defaultHeight;
  const tPh = t + slot.phaseOffset;

  // Strictly clamped chromatic HDR (<= 1.68) for crimson-amethyst & eclipse-gold contrast
  const pulse = 0.92 + 0.08 * Math.sin(tPh * 6.8);
  const hdrGain = clamp((0.88 + 0.14 * ph.surge) * pulse, 0.68, 1.05);
  setBeamHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.68,
  );
  setBeamHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.68,
  );

  const baseVis = Math.max(ph.telegraphAlpha, ph.columnAlpha);
  slot.shadedMat.opacity = clamp(baseVis, 0, 1);
  slot.darkCoreMat.opacity = clamp(baseVis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(baseVis * 0.90, 0, 0.90);
  slot.secondaryMat.opacity = clamp(baseVis * 0.88, 0, 0.88);

  // 1. Ground Layer rotation & shockwave smooth fade
  const impactRing = slot.parts.tnNightlordImpactRing;
  if (impactRing) impactRing.rotation.y = -tPh * 0.24;
  const moonRune = slot.parts.tnNightlordMoonRune;
  if (moonRune) moonRune.rotation.y = tPh * (ph.stage === 'anticipation' ? 1.35 : 0.72);
  const scorchDisc = slot.parts.tnNightlordScorchDisc;
  if (scorchDisc) scorchDisc.rotation.y = -tPh * 0.45;

  const shockGroup = slot.parts.tnNightlordShockGroup;
  const shockArcs = slot.partLists.tnNightlordShockArcs;
  if (shockGroup && shockArcs) {
    const showShock = ph.shockAlpha > 0.01;
    shockGroup.visible = showShock;
    if (showShock) {
      const shockR = lerp(0.84, 1.50, clamp(ph.shockProgress / 1.38, 0, 1));
      shockGroup.scale.set(shockR, 1.0, shockR);
      shockGroup.rotation.y = -tPh * 1.05;
      const segFade = clamp(ph.shockAlpha * 1.35, 0.03, 1.0);
      for (let i = 0; i < shockArcs.length; i++) {
        shockArcs[i].scale.set(segFade, segFade, segFade);
      }
    }
  }

  // 2. Column Layer — Abyssal Void-Core Drop from Overhead Eclipse Disc + 3 Spiral Ribbons
  const showCol = ph.columnAlpha > 0.01;
  slot.columnLayer.visible = showCol;
  if (showCol) {
    const drop = ph.columnDrop;
    const eclipseY = 6.25 * hScale;
    const colR = rScale * ph.columnRadiusMul;
    slot.columnLayer.position.set(0, (1 - drop) * eclipseY, 0);
    slot.columnLayer.scale.set(colR, Math.max(0.06, drop) * hScale, colR);

    const ribbons = slot.partLists.tnEclipseRibbons;
    if (ribbons) {
      const ribbonSpin = ph.stage === 'snap' ? 4.4 : 2.9;
      for (let i = 0; i < ribbons.length; i++) {
        ribbons[i].rotation.y = tPh * ribbonSpin * (i === 1 ? -0.78 : 1.0);
      }
    }
  }

  // 3. Orbital Layer — Overhead Fractured Dark-Sun Eclipse Disc (y = 6.25 * hScale)
  slot.orbitalLayer.position.set(0, 0, 0);
  slot.orbitalLayer.scale.set(1, 1, 1);

  const eclipseDisc = slot.parts.tnEclipseDisc;
  if (eclipseDisc) {
    let discScale = 1.0;
    if (ph.stage === 'anticipation') {
      discScale = lerp(0.18, 0.90, easeOutBack(clamp(ph.anticipation * 1.12, 0, 1), 1.15));
    } else if (ph.stage === 'snap') {
      discScale = 1.0 + 0.14 * Math.sin(ph.snap * Math.PI);
    } else if (ph.stage === 'roar') {
      discScale = 1.0 + 0.035 * Math.sin(tPh * 3.8);
    } else {
      discScale = lerp(1.0, 0.08, smoothstep(0, 0.92, ph.afterglow));
    }
    eclipseDisc.visible = discScale > 0.05;
    if (eclipseDisc.visible) {
      const ds = rScale * discScale;
      eclipseDisc.position.set(0, 6.25 * hScale, 0);
      eclipseDisc.rotation.set(0.56 + Math.sin(tPh * 1.6) * 0.025, 0, Math.cos(tPh * 1.3) * 0.025);
      eclipseDisc.scale.set(ds, ds, ds);

      const innerCorona = slot.parts.tnEclipseInnerCorona;
      if (innerCorona) innerCorona.rotation.y = tPh * (ph.stage === 'anticipation' ? 1.9 : 1.25);
      const outerFlare = slot.parts.tnEclipseOuterFlare;
      if (outerFlare) outerFlare.rotation.y = -tPh * (ph.stage === 'anticipation' ? 1.45 : 0.92);
      const monoGroup = slot.parts.tnEclipseMonolithGroup;
      if (monoGroup) monoGroup.rotation.y = tPh * 0.55;
    }
  }

  // 10 Levitating Sculpted Obsidian Ash-Shards spiraling upward (r = 1.14..1.56, y = 0.25..4.90)
  const ashShards = slot.partLists.tnAshShards;
  if (ashShards) {
    const snapOut = ph.stage === 'snap' ? 0.16 * Math.sin(ph.snap * Math.PI) : 0;
    const afterFade = ph.stage === 'afterglow' ? 1 - smoothstep(0.0, 0.82, ph.afterglow) : 1.0;

    for (let i = 0; i < ashShards.length; i++) {
      const shard = ashShards[i];
      const cfg = TN_ASH_SHARD_SPECS[i];

      let yNorm = 0;
      let envScale = 1.0;
      if (ph.stage === 'anticipation') {
        const hover = easeOutExpo(ph.anticipation);
        yNorm = 0.02 + 0.08 * hover + 0.02 * Math.sin(tPh * 4.2 + i);
        envScale = lerp(0.25, 0.78, hover);
      } else {
        const rawCycle = (cfg.phase + tPh * cfg.speed * 0.36) % 1.0;
        yNorm = rawCycle < 0 ? rawCycle + 1.0 : rawCycle;
        envScale = smoothstep(0.0, 0.14, yNorm) * smoothstep(1.0, 0.84, yNorm) * afterFade;
      }

      const vis = envScale > 0.03;
      shard.visible = vis;
      if (vis) {
        const yWorld = lerp(0.25, 4.90, clamp(yNorm, 0, 1)) * hScale;
        const spiralA = cfg.baseAngle + tPh * (0.85 + cfg.speed * 0.35) + yNorm * 2.4;
        const rad = (cfg.radius + snapOut + Math.sin(yNorm * Math.PI) * 0.06) * rScale;
        shard.position.set(Math.cos(spiralA) * rad, yWorld, Math.sin(spiralA) * rad);
        shard.rotation.set(
          0.35 * Math.sin(tPh * 2.1 + i),
          tPh * cfg.spinRate + i,
          0.28 * Math.cos(tPh * 1.9 + i),
        );
        const sc = envScale * clamp(rScale * 0.6 + 0.4, 0.7, 1.5);
        shard.scale.set(sc, sc, sc);
      }
    }
  }

  // 2 Converging Sky-Point Eclipse Rings (y = 5.40 & y = 6.25; contract on anticipation, disperse cleanly on snap)
  const skyRings = slot.partLists.tnNightlordSkyRings;
  if (skyRings && skyRings.length >= 2) {
    const disperse = ph.stage === 'anticipation'
      ? 1.0
      : ph.stage === 'snap'
        ? 1 - smoothstep(0.0, 0.42, ph.snap)
        : 0.0;
    const showSky = disperse > 0.005 && ph.telegraphAlpha > 0.005;

    skyRings[0].visible = showSky;
    skyRings[1].visible = showSky;
    if (showSky) {
      const skyMul = ph.stage === 'anticipation'
        ? lerp(1.88, 0.88, easeOutExpo(ph.anticipation))
        : lerp(0.88, 1.38, easeOutExpo(clamp(ph.snap / 0.42, 0, 1))) * Math.max(0.08, disperse);
      const yScale = ph.stage === 'anticipation' ? ph.telegraphAlpha : disperse;
      const s0 = rScale * skyMul;
      const s1 = rScale * skyMul * 1.04;
      skyRings[0].position.set(0, 5.40 * hScale, 0);
      skyRings[0].rotation.set(0.10, tPh * 1.95, 0);
      skyRings[0].scale.set(s0, Math.max(0.05, yScale), s0);

      skyRings[1].position.set(0, 6.25 * hScale, 0);
      skyRings[1].rotation.set(0.18, -tPh * 2.35, 0);
      skyRings[1].scale.set(s1, Math.max(0.05, yScale), s1);
    }
  }
}

// ============================================================================
// 5. Pooled Zero-Allocation OrbitalBeamVfxView (16 Slots: 4 x 4 Kinds)
// ============================================================================

export class OrbitalBeamVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: OrbitalBeamSlot[] = [];
  private readonly slotsByKind: Record<OrbitalBeamKind, OrbitalBeamSlot[]> = {
    solar_judgment_pillar: [],
    glacial_lance_barrage: [],
    tempest_sky_smite: [],
    nightlord_eclipse_beam: [],
  };
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private elapsed = 0;
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'orbital_beam_vfx_root';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };

    let nextId = 0;
    for (let k = 0; k < ORBITAL_BEAM_KINDS.length; k++) {
      const kind = ORBITAL_BEAM_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind)!;

      for (let p = 0; p < POOL_PER_KIND; p++) {
        const root = new THREE.Group();
        root.name = `orbital_beam_${kind}_${p}`;
        root.visible = false;

        const groundLayer = new THREE.Group();
        groundLayer.name = `${kind}_ground_layer`;
        const columnLayer = new THREE.Group();
        columnLayer.name = `${kind}_column_layer`;
        const orbitalLayer = new THREE.Group();
        orbitalLayer.name = `${kind}_orbital_layer`;
        root.add(groundLayer, columnLayer, orbitalLayer);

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
        setBeamHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]);

        const secondaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setBeamHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]);

        const darkCoreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });

        const beamMat = createBeamColumnMaterial(spec);

        this.ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, beamMat);

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: OrbitalBeamBuildCtx = {
          kind,
          spec,
          root,
          groundLayer,
          columnLayer,
          orbitalLayer,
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
          case 'solar_judgment_pillar': buildSolarJudgmentSlot(ctx); break;
          case 'glacial_lance_barrage': buildGlacialLanceSlot(ctx); break;
          case 'tempest_sky_smite': buildTempestSmiteSlot(ctx); break;
          case 'nightlord_eclipse_beam': buildNightlordEclipseSlot(ctx); break;
        }

        // Deterministic painter's order: staggered ground tiers (10..34) -> dark core/column (38..48) -> orbital rings/shards (52..62)
        groundLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const pos = o.geometry.getAttribute('position');
            let minY = Infinity;
            if (pos) {
              for (let vi = 0; vi < pos.count; vi++) {
                const vy = pos.getY(vi);
                if (vy < minY) minY = vy;
              }
            }
            const effY = (Number.isFinite(minY) ? minY : 0) + o.position.y;
            o.renderOrder = Math.max(8, Math.min(36, Math.round(effY * 1000)));
          }
        });
        columnLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat ? 38 : o.material === beamMat ? 42 : 46;
          }
        });
        orbitalLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat ? 50 : (o.material === primaryMat || o.material === secondaryMat) ? 58 : 54;
          }
        });

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: OrbitalBeamSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          groundLayer,
          columnLayer,
          orbitalLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          beamMat,
          parts,
          partLists,
          active: false,
          mode: 'timed',
          syncKey: null,
          syncStamp: 0,
          spawnOrder: 0,
          age: 0,
          duration: spec.defaultDuration,
          radius: spec.defaultRadius,
          height: spec.defaultHeight,
          yaw: 0,
          phaseOffset: (nextId * 1.618) % TAU,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
          phaseScratch: {
            u: 0,
            stage: 'anticipation',
            anticipation: 0,
            snap: 0,
            roar: 0,
            afterglow: 0,
            telegraphAlpha: 0,
            columnDrop: 0,
            columnRadiusMul: 1,
            columnAlpha: 0,
            shockProgress: 0,
            shockAlpha: 0,
            surge: 0,
          },
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private acquireSlot(kind: OrbitalBeamKind): OrbitalBeamSlot | null {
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

  private applySlotTint(slot: OrbitalBeamSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveBeamColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.84 + 0.10, 0, ORBITAL_BEAM_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.84 + 0.10, 0, ORBITAL_BEAM_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.84 + 0.10, 0, ORBITAL_BEAM_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  /**
   * Spawns (or recycles) a 4-stage orbital sky-beam at `pos` (Vector3, `[x,y,z]`, or `{x,y,z}`).
   * Returns the internal pooled slot id (or -1 if disposed). Zero per-frame allocations.
   */
  spawn(
    kind: OrbitalBeamKind,
    pos: OrbitalBeamPosLike,
    opts?: OrbitalBeamSpawnOpts,
  ): number {
    if (Array.isArray(pos)) {
      return this.spawnAt(kind, pos[0], pos[1], pos[2], opts);
    }
    const p = pos as { x: number; y: number; z: number };
    return this.spawnAt(kind, p.x, p.y, p.z, opts);
  }

  /** Spawns (or recycles) a 4-stage orbital sky-beam at explicit coordinates `(x, y, z)`. */
  spawnAt(
    kind: OrbitalBeamKind,
    x: number,
    y: number,
    z: number,
    opts?: OrbitalBeamSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const slot = this.acquireSlot(kind);
    if (!slot) return -1;

    const spec = slot.spec;
    slot.active = true;
    slot.mode = 'timed';
    slot.syncKey = null;
    slot.syncStamp = 0;
    slot.duration = clamp(opts?.duration ?? spec.defaultDuration, 0.5, 20.0);
    slot.age = clamp(opts?.initialProgress ?? 0, 0, 0.999) * slot.duration;
    slot.radius = clamp(opts?.radius ?? spec.defaultRadius, 0.5, 6.0);
    slot.height = clamp(opts?.height ?? spec.defaultHeight, 3.0, 16.0);
    slot.yaw = opts?.yaw ?? 0;
    slot.spawnOrder = ++this.spawnCounter;

    this.applySlotTint(slot, opts?.colorHex);

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
    return slot.id;
  }

  /**
   * Zero-allocation continuous synchronization of active orbital beams (e.g. boss telegraph state sync).
   */
  syncBeams(
    entries: readonly OrbitalBeamEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      const pool = this.slotsByKind[entry.kind];
      if (!pool || pool.length === 0) continue;

      let slot: OrbitalBeamSlot | null = null;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].active && pool[i].mode === 'synced' && pool[i].syncKey === entry.id) {
          slot = pool[i];
          break;
        }
      }
      if (!slot) {
        slot = this.acquireSlot(entry.kind);
        if (!slot) continue;
        slot.active = true;
        slot.mode = 'synced';
        slot.syncKey = entry.id;
        slot.age = 0;
        slot.duration = slot.spec.defaultDuration;
        slot.spawnOrder = ++this.spawnCounter;
        slot.root.visible = true;
      }

      slot.syncStamp = stamp;
      slot.radius = clamp(entry.radius ?? slot.spec.defaultRadius, 0.5, 6.0);
      slot.height = clamp(entry.height ?? slot.spec.defaultHeight, 3.0, 16.0);
      slot.yaw = entry.yaw ?? 0;
      this.applySlotTint(slot, entry.colorHex);
      slot.root.position.set(entry.x, entry.y, entry.z);
      slot.root.rotation.set(0, slot.yaw, 0);
      if (entry.progress !== undefined) {
        slot.age = clamp(entry.progress, 0, 0.999) * slot.duration;
      } else {
        slot.age = (slot.age + step) % slot.duration;
      }
      this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.mode === 'synced' && slot.syncStamp !== stamp) {
        slot.active = false;
        slot.syncKey = null;
        slot.root.visible = false;
      } else if (slot.mode === 'timed') {
        slot.age += step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.root.visible = false;
        } else {
          this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
        }
      }
    }
  }

  /** Advances all active timed orbital sky-beams by `dt` seconds with zero heap allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.mode === 'timed') {
        slot.age += step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.root.visible = false;
          continue;
        }
      }
      this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
    }
  }

  private animateSlot(slot: OrbitalBeamSlot, uNorm: number, t: number): void {
    const ph = evaluateOrbitalPhase(uNorm, slot.phaseScratch);
    const u = slot.beamMat.uniforms;
    u.uTime.value = t + slot.phaseOffset;
    u.uOpacity.value = ph.columnAlpha;
    u.uSurge.value = ph.surge;
    setBeamHDR(
      u.uRimColor.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      1.70,
    );
    setBeamHDR(
      u.uVeinColor.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      1.68,
    );

    // Master groundLayer XZ scaling (NEVER scale groundLayer.scale.y below 1.0 so minY >= 0.015!)
    const gScale = slot.radius * (ph.stage === 'anticipation'
      ? lerp(0.32, 1.0, easeOutExpo(ph.anticipation))
      : ph.stage === 'snap'
        ? 1.0 + 0.08 * Math.sin(ph.snap * Math.PI)
        : ph.stage === 'afterglow'
          ? lerp(1.0, 0.86, ph.afterglow)
          : 1.0);
    slot.groundLayer.scale.set(gScale, 1.0, gScale);

    switch (slot.kind) {
      case 'solar_judgment_pillar': animateSolarJudgment(slot, ph, t); break;
      case 'glacial_lance_barrage': animateGlacialLance(slot, ph, t); break;
      case 'tempest_sky_smite': animateTempestSmite(slot, ph, t); break;
      case 'nightlord_eclipse_beam': animateNightlordEclipse(slot, ph, t); break;
    }
  }

  /** Returns the count of currently active orbital sky-beam slots (0..16). */
  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) n++;
    }
    return n;
  }

  /** Immediately hides and returns all 16 pooled slots to inactive state. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.syncKey = null;
      s.syncStamp = 0;
      s.age = 0;
      s.root.visible = false;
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
