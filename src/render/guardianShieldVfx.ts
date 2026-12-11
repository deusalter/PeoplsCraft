// Pooled, Zero-Allocation Sculpted 3D Active Aegis Ward Domes, Parry-Barrier Hex Shields & Boss Invulnerability Shells.
// Covers 4 elemental defensive ward & boss barrier archetypes with true 3-phase choreography + live impact ripples:
//   deploy snap & overshoot (0..0.18) -> active ward orbit & Fresnel hit-ripple pulse -> fracture shatter & clean dissolve (0..1)
// and strictly enforced concentric shell separation (membrane r=0.86..0.94, cage r=1.00..1.09, orbit r=1.16..1.34):
//   1. `solar_aegis_dome`       — Golden cathedral-arch geodesic dome, beveled burnished-gold meridian ribs,
//                                 warm amber-gold Fresnel hex-weave membrane, & orbiting sunburst crest plates
//   2. `frost_bastion_shell`    — Faceted crystalline sapphire-ice hexagonal prism shell, cryo-spire crown ribs,
//                                 frosted crystal Fresnel membrane, & orbiting snowflake ward medallions
//   3. `storm_deflect_lattice`  — High-voltage cobalt-silver twin-gimbal lightning lattice, beveled bronze insulator
//                                 nodes, crackling ionized Fresnel dome membrane, & counter-rotating plasma arc rings
//   4. `nightlord_eclipse_ward` — Dark-core obsidian-and-amethyst runic containment sphere, curved eclipse-crescent
//                                 shield plates, violet-gold Fresnel veil membrane, & orbiting void-sigil chevrons
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (custom arched meridian tubes, curved beveled plates, faceted crystal domes,
//     hexagonal snowflake prisms, jagged plasma arc rings, sculpted insulator coils)
//   - Strictly THREE.NormalBlending on every single MeshBasicMaterial and ShaderMaterial (zero bloom blowout)
//   - Strictly clamped HDR <= 1.80 (`GUARDIAN_SHIELD_MAX_HDR = 1.8`) with anti-whiteout chromatic palettes
//   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)), upward-facing rim attenuation
//     (1 - ny * ny * 0.85), and <= 0.90 vertex channel clamp (zero chalky whiteout!)
//   - Zero per-frame allocations (pre-allocated 16-slot pool, 4 slots per ward kind).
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

export type GuardianShieldKind =
  | 'solar_aegis_dome'
  | 'frost_bastion_shell'
  | 'storm_deflect_lattice'
  | 'nightlord_eclipse_ward';

export const GUARDIAN_SHIELD_KINDS: readonly GuardianShieldKind[] = [
  'solar_aegis_dome',
  'frost_bastion_shell',
  'storm_deflect_lattice',
  'nightlord_eclipse_ward',
];

export const GUARDIAN_SHIELD_MAX_HDR = 1.8;

export type GuardianShieldPhase = 'deploying' | 'active' | 'shattering';

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const DEPLOY_DURATION = 0.36;
const SHATTER_DURATION = 0.54;
const RIPPLE_DURATION = 0.50;

export interface GuardianShieldSpec {
  readonly key: GuardianShieldKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultRadius: number;
  readonly defaultHeight: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly membraneCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.80 so ACES never clips pixels to white)
export const GUARDIAN_SHIELD_SPECS: readonly GuardianShieldSpec[] = [
  {
    key: 'solar_aegis_dome',
    label: 'Solar Aegis Dome',
    subtitle: 'Cathedral-Arch Geodesic Ribs, Hex-Weave Fresnel & Sunburst Plates',
    defaultRadius: 1.55,
    defaultHeight: 2.35,
    patternKind: 0.0,
    primaryHdr: [1.58, 1.04, 0.22],
    secondaryHdr: [1.54, 0.56, 0.14],
    membraneCoreRgb: [0.22, 0.11, 0.02],
    darkCoreRgb: [0.06, 0.035, 0.015],
  },
  {
    key: 'frost_bastion_shell',
    label: 'Frost Bastion Shell',
    subtitle: 'Crystalline Hex Prism, Cryo-Spire Crown & Snowflake Medallions',
    defaultRadius: 1.55,
    defaultHeight: 2.35,
    patternKind: 1.0,
    primaryHdr: [0.24, 1.22, 1.64],
    secondaryHdr: [0.46, 1.46, 1.58],
    membraneCoreRgb: [0.025, 0.11, 0.22],
    darkCoreRgb: [0.025, 0.055, 0.11],
  },
  {
    key: 'storm_deflect_lattice',
    label: 'Storm Deflect Lattice',
    subtitle: 'Twin-Gimbal Lightning Cage, Bronze Insulators & Plasma Arc Rings',
    defaultRadius: 1.60,
    defaultHeight: 2.35,
    patternKind: 2.0,
    primaryHdr: [0.24, 1.02, 1.66],
    secondaryHdr: [1.46, 1.12, 0.26],
    membraneCoreRgb: [0.02, 0.08, 0.20],
    darkCoreRgb: [0.035, 0.045, 0.09],
  },
  {
    key: 'nightlord_eclipse_ward',
    label: 'Nightlord Eclipse Ward',
    subtitle: 'Obsidian Containment Arches, Eclipse Plates & Violet-Gold Veil',
    defaultRadius: 1.60,
    defaultHeight: 2.40,
    patternKind: 3.0,
    primaryHdr: [1.26, 0.34, 1.64],
    secondaryHdr: [1.50, 1.00, 0.24],
    membraneCoreRgb: [0.08, 0.02, 0.16],
    darkCoreRgb: [0.025, 0.012, 0.055],
  },
];

const SPEC_BY_KIND = new Map<GuardianShieldKind, GuardianShieldSpec>(
  GUARDIAN_SHIELD_SPECS.map((s) => [s.key, s]),
);

export interface GuardianShieldSetOpts {
  readonly radius?: number;
  readonly height?: number;
  readonly yaw?: number;
  readonly intensity?: number;
  readonly colorHex?: number;
  readonly phase?: GuardianShieldPhase;
  readonly phaseProgress?: number;
}

export interface GuardianShieldEntry {
  readonly id: string | number;
  readonly kind: GuardianShieldKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius?: number;
  readonly height?: number;
  readonly yaw?: number;
  readonly intensity?: number;
  readonly colorHex?: number;
  readonly phase?: GuardianShieldPhase;
  readonly phaseProgress?: number;
  readonly rippleProgress?: number;
  readonly rippleStrength?: number;
  readonly hitDir?: readonly [number, number, number];
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Attenuated Rim + <= 0.90 Clamp) & Shared Helpers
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

/** Strictly clamps every HDR channel to <= GUARDIAN_SHIELD_MAX_HDR (1.80). */
function setShieldHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = GUARDIAN_SHIELD_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, GUARDIAN_SHIELD_MAX_HDR));
}

function resolveShieldColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, GUARDIAN_SHIELD_MAX_HDR),
      clamp(fallback[1], 0, GUARDIAN_SHIELD_MAX_HDR),
      clamp(fallback[2], 0, GUARDIAN_SHIELD_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const targetPeak = Math.min(1.62, GUARDIAN_SHIELD_MAX_HDR);
  const gain = targetPeak / peak;
  return [
    clamp(lin[0] * gain, 0, GUARDIAN_SHIELD_MAX_HDR),
    clamp(lin[1] * gain, 0, GUARDIAN_SHIELD_MAX_HDR),
    clamp(lin[2] * gain, 0, GUARDIAN_SHIELD_MAX_HDR),
  ];
}

/**
 * Bakes directional + hemisphere + vertical AO + upward-attenuated grazing rim lighting
 * onto any BufferGeometry using sRGB-to-linear decoded colors.
 * Upward faces attenuate rim via (1 - ny * ny * 0.85) and every vertex channel clamps <= 0.90
 * so metallic ribs and crystalline plates stay richly shaded with zero whiteout.
 */
function bakeShieldSculptedGeo(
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
function buildShieldLoftGeo(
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
  return bakeShieldSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.32,
  });
}

/**
 * Sweeps a faceted beveled polygon cross-section along an arbitrary 3D polyline.
 * Used for Gothic meridian ribs, cryo-spire arches, gimbal rings, obsidian arches, and lightning loops.
 */
function buildShieldArchTubeGeo(
  points: readonly [number, number, number][],
  radii: readonly number[] | number,
  sides = 6,
  opts: {
    closed?: boolean;
    capEnds?: boolean;
    bevelAspect?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const n = points.length;
  const closed = opts.closed ?? false;
  const capEnds = !closed && (opts.capEnds ?? true);
  const aspect = opts.bevelAspect ?? 1.0;
  const pos: number[] = [];
  const idx: number[] = [];

  const tangents: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    let tz = next[2] - prev[2];
    const len = Math.hypot(tx, ty, tz) || 1;
    tangents.push([tx / len, ty / len, tz / len]);
  }

  for (let i = 0; i < n; i++) {
    const [px, py, pz] = points[i];
    const [tx, ty, tz] = tangents[i];
    // Outward radial bias keeps beveled arches oriented crisply away from shield center
    let ux = px;
    let uy = py - 1.0;
    let uz = pz;
    const uDotT = ux * tx + uy * ty + uz * tz;
    ux -= tx * uDotT;
    uy -= ty * uDotT;
    uz -= tz * uDotT;
    let uLen = Math.hypot(ux, uy, uz);
    if (uLen < 1e-4) {
      const refX = Math.abs(ty) < 0.9 ? 0 : 1;
      const refY = Math.abs(ty) < 0.9 ? 1 : 0;
      const refZ = 0;
      ux = ty * refZ - tz * refY;
      uy = tz * refX - tx * refZ;
      uz = tx * refY - ty * refX;
      uLen = Math.hypot(ux, uy, uz) || 1;
    }
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    // Binormal = T x U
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
    return bakeShieldSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.26,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Builds a beveled horizontal ground/collar ring in XZ sitting at y >= yBase.
 */
function buildShieldRingXZGeo(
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
    return bakeShieldSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.34,
    });
  }
  return geo;
}

/**
 * Builds a grounded bell-shaped geodesic dome / faceted crystal shell / oblate ward membrane
 * anchored cleanly into the ground emitter ring at `yBottom` (`r ≈ 0.98 * radius`) and rising
 * smoothly to a closed apex at `yTop`, with clean UVs & outward normals for Fresnel shading.
 */
function buildShieldDomeGeo(
  radius: number,
  yBottom: number,
  yTop: number,
  radialSegs = 24,
  heightSegs = 14,
  opts: {
    facetPinch?: number;
    equatorPinch?: number;
    flatFaceted?: boolean;
  } = {},
): THREE.BufferGeometry {
  const facetPinch = opts.facetPinch ?? 0;
  const eqPinch = opts.equatorPinch ?? 1.0;
  // Bell-dome polar span from grounded emitter lip (phiBottom = 0.56*PI -> sin≈0.982) to closed apex (0)
  const phiBottom = Math.PI * 0.56;
  const cosBottom = Math.cos(phiBottom);
  const invCosSpan = 1.0 / (1.0 - cosBottom);

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let h = 0; h <= heightSegs; h++) {
    const v = h / heightSegs;
    const phi = lerp(phiBottom, 0.0, v);
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const yNorm = clamp((cosP - cosBottom) * invCosSpan, 0, 1);
    const rRing = radius * Math.pow(Math.max(0, sinP), eqPinch);
    const y = lerp(yBottom, yTop, yNorm);

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = u * TAU;
      const mod = facetPinch !== 0 ? 1 + facetPinch * Math.cos(a * 6) * sinP : 1;
      pos.push(Math.cos(a) * rRing * mod, y, Math.sin(a) * rRing * mod);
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
 * Builds a double-sided beveled star / snowflake / chevron medallion prism lying in the XY plane
 * (facing +Z outward), with sculpted raised center boss and crisp beveled points.
 */
function buildShieldMedallionGeo(
  outerR: number,
  innerR: number,
  points: number,
  thickness: number,
  opts: {
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const n = Math.max(3, points) * 2;
  const pos: number[] = [];
  const idx: number[] = [];

  // 0: front center boss, 1: back center boss
  pos.push(0, 0, thickness);
  pos.push(0, 0, -thickness);

  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = i % 2 === 0 ? outerR : innerR;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
  }

  for (let i = 0; i < n; i++) {
    const curr = 2 + i;
    const next = 2 + ((i + 1) % n);
    idx.push(0, curr, next);
    idx.push(1, next, curr);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeShieldSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.42,
    });
  }
  return geo;
}

// ============================================================================
// 2. Custom Translucent Fresnel + Impact-Ripple + Shatter ShaderMaterial
// ============================================================================

const SHIELD_FRESNEL_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vLocalDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vLocalDir = normalize(position - vec3(0.0, 0.90, 0.0));
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SHIELD_FRESNEL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPatternKind;
  uniform float uRippleProgress;
  uniform float uRippleStrength;
  uniform float uShatter;
  uniform vec3 uHitDir;
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform vec3 uRippleColor;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vLocalDir;
  varying vec2 vUv;

  float hexEdge(vec2 p) {
    p *= vec2(1.0, 1.1547);
    vec2 r = vec2(1.0, 1.73205);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float edge = max(abs(gv.x), dot(abs(gv), normalize(r)));
    return smoothstep(0.41, 0.495, edge);
  }

  // Skewed equilateral triangular/hex crystalline shard cell hash & fracture seam distance
  vec2 shardCell(vec2 uv) {
    vec2 p = uv * vec2(15.0, 9.5);
    const float K1 = 0.366025404; // (sqrt(3) - 1) / 2
    vec2 s = p + (p.x + p.y) * K1;
    vec2 i = floor(s);
    vec2 f = fract(s);
    float triHalf = step(f.y, f.x);
    vec2 cellId = i * 2.0 + vec2(triHalf, 1.0 - triHalf);
    float dDiag = abs(f.x - f.y);
    float dEdge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float seam = min(dEdge, dDiag * 0.7071);
    float h = fract(sin(dot(cellId, vec2(127.1, 311.7))) * 43758.5453);
    return vec2(h, seam);
  }

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDirW);
    vec3 L = normalize(vLocalDir);

    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float topAtten = clamp(1.0 - N.y * N.y * 0.42, 0.55, 1.0);
    float fresnel = pow(1.0 - ndv, 2.05) * topAtten;

    // Distinct elemental lattice/veil surface pattern per ward kind
    float pat = 0.0;
    if (uPatternKind < 0.5) {
      // 0: Solar hex-weave cathedral lattice
      vec2 hp = vec2(vUv.x * 16.0 + uTime * 0.08, vUv.y * 9.0);
      pat = hexEdge(hp) * 0.72 + 0.14 * sin(vUv.y * 28.0 - uTime * 2.2);
    } else if (uPatternKind < 1.5) {
      // 1: Frost crystalline triangular facet seams
      vec2 fp = vec2(vUv.x * 12.0, vUv.y * 8.0);
      float g1 = abs(fract(fp.x + fp.y * 0.5) - 0.5);
      float g2 = abs(fract(fp.x - fp.y * 0.5) - 0.5);
      float g3 = abs(fract(fp.y) - 0.5);
      float seam = smoothstep(0.42, 0.495, max(max(g1, g2), g3));
      pat = seam * 0.78 + 0.12 * (0.5 + 0.5 * sin((L.x + L.z) * 14.0 + uTime * 1.4));
    } else if (uPatternKind < 2.5) {
      // 2: Storm ionized harmonic lattice & crackling voltage bands
      float lat = smoothstep(0.86, 0.98, abs(sin(vUv.y * 24.0 + sin(vUv.x * 24.0 + uTime * 4.2) * 0.55)));
      float lon = smoothstep(0.90, 0.99, abs(sin(vUv.x * 30.0 - uTime * 2.6)));
      pat = clamp(lat * 0.65 + lon * 0.55, 0.0, 1.0);
    } else {
      // 3: Nightlord eclipse runic rings & obsidian veil waves
      float ringA = smoothstep(0.84, 0.97, abs(sin(vUv.y * 20.0 - uTime * 1.6)));
      float chevron = smoothstep(0.82, 0.96, abs(sin(vUv.x * 18.0 + abs(vUv.y - 0.5) * 14.0 + uTime * 1.2)));
      pat = clamp(ringA * 0.58 + chevron * 0.52, 0.0, 1.0);
    }
    pat = clamp(pat, 0.0, 1.0);

    // Crisp traveling Fresnel Impact Ripple wave expanding outward from uHitDir
    // Tightened shockwave crest preserves rich dark-core interior without milky washout
    float hitCos = clamp(dot(L, normalize(uHitDir)), -1.0, 1.0);
    float arcAngle = acos(hitCos);
    float rippleRadius = uRippleProgress * 3.10;
    float bandWidth = 0.10 + 0.05 * uRippleProgress;
    float mainDist = abs(arcAngle - rippleRadius) / bandWidth;
    float mainWave = exp(-pow(mainDist, 2.4));
    float echoDist = abs(arcAngle - max(0.0, rippleRadius - 0.28)) / (bandWidth * 0.58);
    float echoWave = exp(-pow(echoDist, 2.4)) * 0.42 * smoothstep(0.08, 0.24, uRippleProgress);
    float ripple = clamp((mainWave + echoWave) * uRippleStrength, 0.0, 1.0);
    float rippleCrest = pow(ripple, 1.55);

    // Crystalline triangular/hex shard fracture cutouts & luminous crack seams
    vec2 cell = shardCell(vUv);
    float shatterMask = 1.0;
    float crackGlow = 0.0;
    if (uShatter > 0.001) {
      float edgeDist = cell.x - uShatter * 1.12;
      shatterMask = smoothstep(-0.06, 0.08, edgeDist);
      float seamLine = (1.0 - smoothstep(0.0, 0.09 + uShatter * 0.08, cell.y)) * smoothstep(0.0, 0.25, uShatter);
      float frontierGlow = 1.0 - smoothstep(0.0, 0.20, abs(edgeDist));
      crackGlow = clamp(max(frontierGlow, seamLine * 0.85) * (1.0 - uShatter * 0.42), 0.0, 1.0);
    }

    // Compose dark-core + chromatic Fresnel rim + crisp ripple crest + crack glow (strictly <= 1.68)
    vec3 shellCol = mix(uCoreColor, uRimColor * 1.12, clamp(fresnel * 0.94 + pat * 0.36, 0.0, 1.0));
    float ripMix = clamp(rippleCrest * 0.78 + crackGlow * 0.68, 0.0, 1.0);
    vec3 finalRgb = min(
      mix(shellCol, max(shellCol, uRippleColor * 1.06), ripMix) + uRippleColor * (rippleCrest * 0.16),
      vec3(1.68)
    );

    // Softly fade bottom lip (v < 0.06) seamlessly into the ground emitter conduit ring
    float skirtFade = smoothstep(0.0, 0.06, vUv.y);
    float alpha = (0.12 + fresnel * 0.54 + pat * 0.20 + rippleCrest * 0.42 + crackGlow * 0.28)
      * uOpacity * shatterMask * skirtFade;
    alpha = clamp(alpha, 0.0, 0.82);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

function createShieldFresnelMaterial(spec: GuardianShieldSpec): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const rim = new THREE.Color();
  const rip = new THREE.Color();
  setShieldHDR(core, spec.membraneCoreRgb[0], spec.membraneCoreRgb[1], spec.membraneCoreRgb[2], 0.45);
  setShieldHDR(rim, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.72);
  setShieldHDR(rip, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.75);

  return new THREE.ShaderMaterial({
    vertexShader: SHIELD_FRESNEL_VERT,
    fragmentShader: SHIELD_FRESNEL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPatternKind: { value: spec.patternKind },
      uRippleProgress: { value: 0 },
      uRippleStrength: { value: 0 },
      uShatter: { value: 0 },
      uHitDir: { value: new THREE.Vector3(0.45, 0.28, 0.85).normalize() },
      uCoreColor: { value: core },
      uRimColor: { value: rim },
      uRippleColor: { value: rip },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 3. Shared 3-Phase Combat Curve & Slot Context
// ============================================================================

interface ShieldPhaseState {
  phase: GuardianShieldPhase;
  deploy: number;     // 0..1 eased deploy snap with easeOutBack overshoot
  shatter: number;    // 0..1 fracture burst & dissolve
  visibility: number; // 0..1 master alpha envelope
  shellScale: number; // radial deploy overshoot scale
  rippleU: number;    // 0..1 traveling wave progress
  rippleAmp: number;  // 0..1 wave amplitude envelope
}

interface GuardianShieldBuildCtx {
  readonly kind: GuardianShieldKind;
  readonly spec: GuardianShieldSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly membraneLayer: THREE.Group;
  readonly cageLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly membraneMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

interface GuardianShieldSlot {
  readonly id: number;
  readonly kind: GuardianShieldKind;
  readonly spec: GuardianShieldSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly membraneLayer: THREE.Group;
  readonly cageLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly membraneMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  key: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  phase: GuardianShieldPhase;
  phaseAge: number;
  radius: number;
  height: number;
  yaw: number;
  intensity: number;
  phaseOffset: number;
  rippleAge: number;
  rippleStrength: number;
  rippleActive: boolean;
  readonly hitDir: THREE.Vector3;
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  readonly phaseScratch: ShieldPhaseState;
}

function evaluateShieldPhase(slot: GuardianShieldSlot): ShieldPhaseState {
  const out = slot.phaseScratch;
  out.phase = slot.phase;

  if (slot.phase === 'deploying') {
    const d = clamp(slot.phaseAge / DEPLOY_DURATION, 0, 1);
    out.deploy = easeOutBack(d, 1.9);
    out.shatter = 0;
    out.visibility = clamp(smoothstep(0, 0.28, d) * slot.intensity, 0, 1);
    out.shellScale = clamp(lerp(0.28, 1.0, out.deploy), 0.25, 1.14);
  } else if (slot.phase === 'active') {
    out.deploy = 1;
    out.shatter = 0;
    out.visibility = clamp(slot.intensity, 0, 1);
    out.shellScale = 1.0;
  } else {
    const s = clamp(slot.phaseAge / SHATTER_DURATION, 0, 1);
    out.deploy = 1;
    out.shatter = s;
    out.visibility = clamp((1 - smoothstep(0.32, 1.0, s)) * slot.intensity, 0, 1);
    out.shellScale = lerp(1.0, 1.18, easeOutExpo(s));
  }

  if (slot.rippleActive) {
    const ru = clamp(slot.rippleAge / RIPPLE_DURATION, 0, 1);
    out.rippleU = ru;
    out.rippleAmp = slot.rippleStrength * Math.sin(clamp(ru, 0, 1) * Math.PI) * (1 - 0.35 * ru);
  } else {
    out.rippleU = 0;
    out.rippleAmp = 0;
  }
  return out;
}

// ============================================================================
// 4. Sculpted Ward Barrier Builders & Animators (4 Archetypes)
// ============================================================================

// ----------------------------------------------------------------------------
// 4A. Solar Aegis Dome & Frost Bastion Shell (Splice Fragment — Subagent 1)
// ----------------------------------------------------------------------------

const SF_RIB_COUNT = 6;
const SF_SOLAR_RIB_PIVOT_R = 0.96;
const SF_SOLAR_RIB_PIVOT_Y = 1.00;
const SF_SOLAR_PLATE_R = 1.23;
const SF_FROST_RIB_PIVOT_R = 0.96;
const SF_FROST_RIB_PIVOT_Y = 1.00;
const SF_FROST_MEDALLION_R = 1.24;

// Pre-allocated azimuth & deterministic shatter-spin tables (zero per-frame allocations)
const SF_SIX_AZ: readonly number[] = [
  0,
  TAU / 6,
  (2 * TAU) / 6,
  (3 * TAU) / 6,
  (4 * TAU) / 6,
  (5 * TAU) / 6,
];
const SF_SIX_COS: readonly number[] = SF_SIX_AZ.map((a) => Math.cos(a));
const SF_SIX_SIN: readonly number[] = SF_SIX_AZ.map((a) => Math.sin(a));

const SF_SOLAR_PLATE_AZ: readonly number[] = [
  TAU / 12,
  (3 * TAU) / 12,
  (5 * TAU) / 12,
  (7 * TAU) / 12,
  (9 * TAU) / 12,
  (11 * TAU) / 12,
];
const SF_SOLAR_PLATE_COS: readonly number[] = SF_SOLAR_PLATE_AZ.map((a) => Math.cos(a));
const SF_SOLAR_PLATE_SIN: readonly number[] = SF_SOLAR_PLATE_AZ.map((a) => Math.sin(a));
const SF_SOLAR_PLATE_BASE_Y: readonly number[] = [0.97, 1.13, 0.97, 1.13, 0.97, 1.13];

const SF_FROST_MED_AZ: readonly number[] = [
  0,
  TAU / 3,
  (2 * TAU) / 3,
  TAU / 6,
  TAU / 2,
  (5 * TAU) / 6,
];
const SF_FROST_MED_SIN: readonly number[] = SF_FROST_MED_AZ.map((a) => Math.sin(a));
const SF_FROST_MED_COS: readonly number[] = SF_FROST_MED_AZ.map((a) => Math.cos(a));

const SF_SHATTER_SPIN_X: readonly number[] = [1.45, -1.72, 1.32, -1.58, 1.66, -1.40];
const SF_SHATTER_SPIN_Y: readonly number[] = [1.18, -1.35, 1.50, -1.12, 1.38, -1.44];
const SF_SHATTER_SPIN_Z: readonly number[] = [-1.62, -1.28, -1.54, -1.38, -1.70, -1.34];

// Solar cathedral-arch meridian rib points (r, y, 0): mid-height y=0.25..1.65 strictly r=1.00..1.08
const SF_SOLAR_ARCH_PTS: readonly [number, number, number][] = [
  [1.032, 0.10, 0],
  [1.038, 0.25, 0],
  [1.045, 0.46, 0],
  [1.050, 0.70, 0],
  [1.051, 0.95, 0],
  [1.049, 1.20, 0],
  [1.044, 1.42, 0],
  [1.034, 1.58, 0],
  [1.024, 1.66, 0],
  [0.880, 1.77, 0],
  [0.640, 1.86, 0],
  [0.390, 1.91, 0],
  [0.270, 1.93, 0],
];
const SF_SOLAR_ARCH_RADII: readonly number[] = [
  0.024, 0.023, 0.022, 0.022, 0.022, 0.021, 0.021, 0.020, 0.019, 0.018, 0.017, 0.016, 0.014,
];

// Recessed inner glowing gold seam strip along each cathedral arch (inner surface >= 1.005 at mid-height)
const SF_SOLAR_SEAM_PTS: readonly [number, number, number][] = [
  [1.015, 0.16, 0],
  [1.018, 0.30, 0],
  [1.023, 0.56, 0],
  [1.026, 0.94, 0],
  [1.024, 1.28, 0],
  [1.018, 1.56, 0],
  [1.012, 1.65, 0],
  [0.862, 1.76, 0],
  [0.625, 1.85, 0],
  [0.375, 1.90, 0],
  [0.275, 1.92, 0],
];
const SF_SOLAR_SEAM_RADII: readonly number[] = [
  0.008, 0.0085, 0.0085, 0.0085, 0.0085, 0.008, 0.0075, 0.0075, 0.007, 0.0065, 0.0055,
];

// Grounded cathedral plinth foot loft rings (y = 0.015..0.18 at r = 1.03, seated flush on ground ring)
const SF_SOLAR_PLINTH_RINGS: readonly LoftRing[] = [
  { y: 0.015, rx: 0.058, rz: 0.038, frontCrest: 0.010, sideFlare: 0.12 },
  { y: 0.050, rx: 0.052, rz: 0.035, frontCrest: 0.009, sideFlare: 0.10 },
  { y: 0.095, rx: 0.044, rz: 0.031, frontCrest: 0.007, sideFlare: 0.06 },
  { y: 0.140, rx: 0.038, rz: 0.028, frontCrest: 0.007 },
  { y: 0.180, rx: 0.028, rz: 0.022 },
];

// Apex cathedral keystone cap loft rings (y = 1.88..1.98)
const SF_SOLAR_KEYSTONE_RINGS: readonly LoftRing[] = [
  { y: 1.880, rx: 0.092, rz: 0.092 },
  { y: 1.925, rx: 0.072, rz: 0.072, sideFlare: 0.08 },
  { y: 1.960, rx: 0.036, rz: 0.036 },
  { y: 1.980, rx: 0.008, rz: 0.008 },
];

// Frost cryo-spire crown rib points (r, y, 0): mid-height y=0.25..1.66 strictly r=1.028..1.051, smooth arch crown above y=1.66
const SF_FROST_RIB_PTS: readonly [number, number, number][] = [
  [1.030, 0.12, 0],
  [1.036, 0.28, 0],
  [1.044, 0.52, 0],
  [1.051, 0.82, 0],
  [1.051, 1.08, 0],
  [1.045, 1.36, 0],
  [1.037, 1.54, 0],
  [1.028, 1.66, 0],
  [0.996, 1.72, 0],
  [0.922, 1.78, 0],
  [0.785, 1.84, 0],
  [0.590, 1.90, 0],
  [0.390, 1.95, 0],
  [0.240, 1.98, 0],
];
const SF_FROST_RIB_RADII: readonly number[] = [
  0.022, 0.021, 0.021, 0.021, 0.021, 0.020, 0.019, 0.0185, 0.0175, 0.0165, 0.015, 0.013, 0.0095, 0.004,
];

// Outer jagged cryo-crown glacier barb sprouting above y = 1.65 on each frost rib
const SF_FROST_BARB_PTS: readonly [number, number, number][] = [
  [1.028, 1.64, 0],
  [1.044, 1.74, 0],
  [1.058, 1.85, 0],
  [1.064, 1.92, 0],
];
const SF_FROST_BARB_RADII: readonly number[] = [0.016, 0.013, 0.008, 0.003];

// Glowing cyan inner frost ridge along each cryo-spire rib (inner surface >= 1.005 at mid-height)
const SF_FROST_RIDGE_PTS: readonly [number, number, number][] = [
  [1.014, 0.18, 0],
  [1.019, 0.48, 0],
  [1.025, 0.94, 0],
  [1.021, 1.38, 0],
  [1.015, 1.66, 0],
  [0.980, 1.72, 0],
  [0.905, 1.78, 0],
  [0.768, 1.84, 0],
  [0.574, 1.89, 0],
  [0.376, 1.94, 0],
  [0.245, 1.97, 0],
];
const SF_FROST_RIDGE_RADII: readonly number[] = [
  0.0075, 0.008, 0.008, 0.008, 0.0075, 0.0072, 0.0068, 0.0062, 0.0055, 0.0045, 0.003,
];

// Jagged glacial ice anchor claw loft rings (y = 0.015..0.22 at r = 1.03, seated flush on ground ring)
const SF_FROST_CLAW_RINGS: readonly LoftRing[] = [
  { y: 0.015, rx: 0.052, rz: 0.032, frontCrest: 0.010, sideFlare: 0.16 },
  { y: 0.065, rx: 0.046, rz: 0.030, zOff: 0.005, frontCrest: 0.010, sideFlare: 0.12 },
  { y: 0.128, rx: 0.036, rz: 0.026, zOff: 0.003, frontCrest: 0.008 },
  { y: 0.184, rx: 0.028, rz: 0.020, frontCrest: 0.006 },
  { y: 0.220, rx: 0.016, rz: 0.014 },
];

// Apex glacier crystal tip loft rings (y = 1.90..1.978)
const SF_FROST_APEX_TIP_RINGS: readonly LoftRing[] = [
  { y: 1.900, rx: 0.068, rz: 0.068 },
  { y: 1.940, rx: 0.044, rz: 0.044, sideFlare: 0.14 },
  { y: 1.976, rx: 0.006, rz: 0.006 },
];

/**
 * Builds a single merged BufferGeometry containing `count` beveled radial ground rune ticks
 * arranged evenly around the XZ floor plane within [yBase, yBase + crestH].
 */
function sfBuildRadialGroundRunesGeo(
  count: number,
  rInner: number,
  rOuter: number,
  halfWidth: number,
  yBase: number,
  crestH: number,
  angleOffset = 0,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const rMid = lerp(rInner, rOuter, 0.46);

  for (let k = 0; k < count; k++) {
    const a = angleOffset + (k / count) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;
    const base = k * 6;

    // 0: inner tip, 1: outer tip, 2: left bevel, 3: right bevel, 4: top crest, 5: bottom base
    pos.push(
      ca * rInner, yBase + crestH * 0.16, sa * rInner,
      ca * rOuter, yBase + crestH * 0.16, sa * rOuter,
      ca * rMid + tx * halfWidth, yBase + crestH * 0.22, sa * rMid + tz * halfWidth,
      ca * rMid - tx * halfWidth, yBase + crestH * 0.22, sa * rMid - tz * halfWidth,
      ca * rMid, yBase + crestH, sa * rMid,
      ca * rMid, yBase, sa * rMid,
    );

    idx.push(
      base + 4, base + 0, base + 2,
      base + 4, base + 2, base + 1,
      base + 4, base + 1, base + 3,
      base + 4, base + 3, base + 0,
      base + 5, base + 2, base + 0,
      base + 5, base + 1, base + 2,
      base + 5, base + 3, base + 1,
      base + 5, base + 0, base + 3,
    );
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
 * Builds a curved beveled polygon buckler / ward shield from a 2D (azimuth, y) perimeter contour
 * with concentric sculpted front bevel ridges, a recessed inner face basin, and armored back shell.
 * Pre-shifted by `-centerShiftX` so it rotates cleanly around its plate pivot.
 */
function buildCurvedBeveledBucklerGeo(
  perimeter: readonly [number, number][],
  arcRadius: number,
  centerShiftX: number,
  rings: readonly { readonly scale: number; readonly rOff: number; readonly spineBoost?: number }[],
  frontCenterROff: number,
  backCenterROff: number,
  centerY: number,
  shade: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number },
): THREE.BufferGeometry {
  const n = perimeter.length;
  const pos: number[] = [];
  const idx: number[] = [];

  // Push each concentric contour ring mapped onto cylinder `arcRadius + rOff`
  for (let ri = 0; ri < rings.length; ri++) {
    const ring = rings[ri];
    const spineBoost = ring.spineBoost ?? 0;
    for (let i = 0; i < n; i++) {
      const a = perimeter[i][0] * ring.scale;
      const y = centerY + (perimeter[i][1] - centerY) * ring.scale;
      const spine = spineBoost * Math.max(0, 1 - Math.abs(perimeter[i][0]) * 5.0);
      const r = arcRadius + ring.rOff + spine;
      pos.push(Math.cos(a) * r - centerShiftX, y, Math.sin(a) * r);
    }
  }

  const frontCenterIdx = pos.length / 3;
  pos.push(arcRadius + frontCenterROff - centerShiftX, centerY, 0);
  const backCenterIdx = pos.length / 3;
  pos.push(arcRadius + backCenterROff - centerShiftX, centerY, 0);

  // Front center fan -> ring 0
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    idx.push(frontCenterIdx, i, next);
  }
  // Connect concentric rings 0 -> rings.length - 1
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const rowA = ri * n;
    const rowB = (ri + 1) * n;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      idx.push(rowA + i, rowB + i, rowA + next, rowA + next, rowB + i, rowB + next);
    }
  }
  // Last ring -> back center fan
  const lastRow = (rings.length - 1) * n;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    idx.push(backCenterIdx, lastRow + next, lastRow + i);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeShieldSculptedGeo(geo, shade.baseHex, shade.rimHex, {
    aoStrength: shade.aoStrength ?? 0.26,
    metallicSpec: shade.metallicSpec ?? 0.46,
  });
}

// Heraldic octagonal kite-buckler silhouette (azimuth, y) for Solar Aegis orbiting ward plates
const SF_SOLAR_KITE_PERIM: readonly [number, number][] = [
  [-0.072, 0.242],
  [0.072, 0.242],
  [0.172, 0.142],
  [0.144, -0.075],
  [0.044, -0.232],
  [0.000, -0.272],
  [-0.044, -0.232],
  [-0.144, -0.075],
  [-0.172, 0.142],
];

/**
 * Builds a matched left+right pair of sculpted beveled bronze-gold shoulder wing-flanges
 * flanking a Solar octagonal kite buckler, shaded with `bakeShieldSculptedGeo` (zero flat unshaded triangles).
 */
function sfBuildSunRayFinsGeo(
  arcRadius: number,
  flankStartAngle: number,
  finArcLen: number,
  halfHeight: number,
  radialThick: number,
  centerShiftX: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const segs = 4;

  for (let side = -1; side <= 1; side += 2) {
    const vertBase = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = side * (flankStartAngle + u * finArcLen);
      const env = Math.pow(1 - u, 0.72);
      const yLift = 0.045 + u * 0.055;
      const hh = Math.max(0.010, halfHeight * env);
      const th = Math.max(0.006, radialThick * (0.40 + 0.60 * Math.sin(u * Math.PI * 0.85)));
      const rMid = arcRadius + 0.016 * (1 - u * 0.40);
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      // 4-point beveled diamond cross-section swept along each flanking bronze-gold wing flange
      pos.push(
        ca * rMid - centerShiftX, yLift + hh, sa * rMid,
        ca * (rMid + th) - centerShiftX, yLift, sa * (rMid + th),
        ca * rMid - centerShiftX, yLift - hh * 0.85, sa * rMid,
        ca * (rMid - th * 0.55) - centerShiftX, yLift, sa * (rMid - th * 0.55),
      );
    }

    for (let i = 0; i < segs; i++) {
      const rowA = vertBase + i * 4;
      const rowB = vertBase + (i + 1) * 4;
      for (let p = 0; p < 4; p++) {
        const pn = (p + 1) % 4;
        if (side > 0) {
          idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
        } else {
          idx.push(rowA + p, rowA + pn, rowB + p, rowA + pn, rowB + pn, rowB + p);
        }
      }
    }

    // Root & tip caps
    const tip = vertBase + segs * 4;
    if (side > 0) {
      idx.push(vertBase + 0, vertBase + 2, vertBase + 1, vertBase + 0, vertBase + 3, vertBase + 2);
      idx.push(tip + 0, tip + 1, tip + 2, tip + 0, tip + 2, tip + 3);
    } else {
      idx.push(vertBase + 0, vertBase + 1, vertBase + 2, vertBase + 0, vertBase + 2, vertBase + 3);
      idx.push(tip + 0, tip + 2, tip + 1, tip + 0, tip + 3, tip + 2);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeShieldSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.24,
      metallicSpec: shade.metallicSpec ?? 0.48,
    });
  }
  return geo;
}

// ============================================================================
// Archetype 1: Solar Aegis Dome (`solar_aegis_dome`)
// ============================================================================

function buildSolarAegisSlot(ctx: GuardianShieldBuildCtx): void {
  // 1. Ground Layer (y = 0.008..0.024, r = 0.78..1.04)
  const anchorRingGeo = ctx.trackGeo(
    buildShieldRingXZGeo(0.88, 1.04, 0.008, 0.012, 8, {
      shade: { baseHex: 0x5c390e, rimHex: 0xd99e32, metallicSpec: 0.42, aoStrength: 0.24 },
    }),
  );
  const anchorRingMesh = new THREE.Mesh(anchorRingGeo, ctx.shadedMat);
  anchorRingMesh.name = 'sf_solar_ground_anchor';
  ctx.groundLayer.add(anchorRingMesh);

  const groundSigilPivot = new THREE.Group();
  groundSigilPivot.name = 'sf_solar_ground_sigil_pivot';
  const sigilRingGeo = ctx.trackGeo(buildShieldRingXZGeo(0.78, 0.85, 0.016, 0.006, 24));
  const sigilRingMesh = new THREE.Mesh(sigilRingGeo, ctx.primaryMat);
  sigilRingMesh.name = 'sf_solar_ground_sigil';
  const ticksGeo = ctx.trackGeo(sfBuildRadialGroundRunesGeo(8, 0.855, 0.965, 0.025, 0.018, 0.006));
  const ticksMesh = new THREE.Mesh(ticksGeo, ctx.secondaryMat);
  ticksMesh.name = 'sf_solar_ground_ticks';
  groundSigilPivot.add(sigilRingMesh, ticksMesh);
  ctx.groundLayer.add(groundSigilPivot);
  ctx.parts.sfSolarGroundRing = groundSigilPivot;

  // 2. Membrane Layer (grounded bell-dome seated into emitter ring, r <= 0.87, y = 0.024..1.82)
  const domeGeo = ctx.trackGeo(
    buildShieldDomeGeo(0.87, 0.024, 1.82, 24, 14, { equatorPinch: 0.92 }),
  );
  const domeMesh = new THREE.Mesh(domeGeo, ctx.membraneMat);
  domeMesh.name = 'sf_solar_membrane_dome';
  ctx.membraneLayer.add(domeMesh);

  // 3. Cage Layer (mid-height r = 1.00..1.08, air-gap >= 0.12 outside membrane)
  // Build meridian arch & seam in shield-local coordinates first so outward normals bake accurately,
  // then shift into the rib's center-of-mass pivot for clean shatter tumbling.
  const archGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(SF_SOLAR_ARCH_PTS, SF_SOLAR_ARCH_RADII, 6, {
      bevelAspect: 1.10,
      shade: { baseHex: 0x8c5a18, rimHex: 0xd99e32, metallicSpec: 0.44, aoStrength: 0.24 },
    }),
  );
  archGeo.translate(-SF_SOLAR_RIB_PIVOT_R, -SF_SOLAR_RIB_PIVOT_Y, 0);

  const seamGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(SF_SOLAR_SEAM_PTS, SF_SOLAR_SEAM_RADII, 4, {
      bevelAspect: 0.85,
    }),
  );
  seamGeo.translate(-SF_SOLAR_RIB_PIVOT_R, -SF_SOLAR_RIB_PIVOT_Y, 0);

  const plinthGeo = ctx.trackGeo(
    buildShieldLoftGeo(SF_SOLAR_PLINTH_RINGS, 6, 0x6e4410, 0xd49a30, {
      aoStrength: 0.28,
      metallicSpec: 0.40,
    }),
  );
  plinthGeo.rotateY(Math.PI * 0.5);

  const ribPivots: THREE.Object3D[] = [];
  for (let i = 0; i < SF_RIB_COUNT; i++) {
    const az = SF_SIX_AZ[i];
    const ca = SF_SIX_COS[i];
    const sa = SF_SIX_SIN[i];

    // Grounded sculpted cathedral plinth foot (y = 0.02..0.18 at r = 1.03)
    const plinth = new THREE.Mesh(plinthGeo, ctx.shadedMat);
    plinth.name = `sf_solar_plinth_${i}`;
    plinth.position.set(ca * 1.03, 0, sa * 1.03);
    plinth.rotation.y = -az;
    ctx.cageLayer.add(plinth);

    // Individual shatterable Gothic meridian arch rib pivot
    const ribPivot = new THREE.Group();
    ribPivot.name = `sf_solar_rib_pivot_${i}`;
    ribPivot.rotation.order = 'YZX';
    ribPivot.position.set(ca * SF_SOLAR_RIB_PIVOT_R, SF_SOLAR_RIB_PIVOT_Y, sa * SF_SOLAR_RIB_PIVOT_R);
    ribPivot.rotation.y = -az;

    const archMesh = new THREE.Mesh(archGeo, ctx.shadedMat);
    archMesh.name = `sf_solar_arch_${i}`;
    const seamMesh = new THREE.Mesh(seamGeo, ctx.primaryMat);
    seamMesh.name = `sf_solar_seam_${i}`;
    ribPivot.add(archMesh, seamMesh);
    ctx.cageLayer.add(ribPivot);
    ribPivots.push(ribPivot);
  }
  ctx.partLists.sfSolarRibs = ribPivots;

  // Mid-equator beveled filigree tension collar (12-sided scalloped, r = 1.01..1.075, y = 0.92..1.015)
  const collarPivot = new THREE.Group();
  collarPivot.name = 'sf_solar_collar_pivot';
  collarPivot.position.y = 0.9675;
  const collarGeo = ctx.trackGeo(
    buildShieldRingXZGeo(1.018, 1.062, -0.0475, 0.095, 12, {
      scallopFreq: 6,
      scallopAmp: 0.014,
      shade: { baseHex: 0x865416, rimHex: 0xdca438, metallicSpec: 0.44, aoStrength: 0.22 },
    }),
  );
  const collarMesh = new THREE.Mesh(collarGeo, ctx.shadedMat);
  collarMesh.name = 'sf_solar_collar';
  const collarGlowGeo = ctx.trackGeo(buildShieldRingXZGeo(1.008, 1.028, -0.0125, 0.026, 12));
  const collarGlowMesh = new THREE.Mesh(collarGlowGeo, ctx.primaryMat);
  collarGlowMesh.name = 'sf_solar_collar_glow';
  collarPivot.add(collarMesh, collarGlowMesh);
  ctx.cageLayer.add(collarPivot);
  ctx.parts.sfSolarCollar = collarPivot;

  // Apex sunburst crown finial ring + inner sun-jewel ring + cathedral keystone cap (y = 1.86..1.98)
  const apexPivot = new THREE.Group();
  apexPivot.name = 'sf_solar_apex_pivot';
  const apexRingGeo = ctx.trackGeo(
    buildShieldRingXZGeo(0.20, 0.34, 1.86, 0.105, 12, {
      scallopFreq: 6,
      scallopAmp: 0.055,
      shade: { baseHex: 0x98641a, rimHex: 0xe6b244, metallicSpec: 0.48, aoStrength: 0.20 },
    }),
  );
  const apexRingMesh = new THREE.Mesh(apexRingGeo, ctx.shadedMat);
  apexRingMesh.name = 'sf_solar_apex_crown';

  const apexJewelGeo = ctx.trackGeo(buildShieldRingXZGeo(0.11, 0.205, 1.895, 0.070, 12));
  const apexJewelMesh = new THREE.Mesh(apexJewelGeo, ctx.secondaryMat);
  apexJewelMesh.name = 'sf_solar_apex_jewel';

  const keystoneGeo = ctx.trackGeo(
    buildShieldLoftGeo(SF_SOLAR_KEYSTONE_RINGS, 6, 0x9c681c, 0xe4b042, {
      aoStrength: 0.20,
      metallicSpec: 0.48,
    }),
  );
  const keystoneMesh = new THREE.Mesh(keystoneGeo, ctx.shadedMat);
  keystoneMesh.name = 'sf_solar_apex_keystone';
  apexPivot.add(apexRingMesh, apexJewelMesh, keystoneMesh);
  ctx.cageLayer.add(apexPivot);
  ctx.parts.sfSolarApex = apexPivot;

  // 4. Orbit Layer (r = 1.204..1.280, y = 0.70..1.38; air-gap >= 0.12 outside cage)
  //    Beveled octagonal bronze-and-gold kite bucklers with recessed dark-bronze center medallions
  const orbitGroup = new THREE.Group();
  orbitGroup.name = 'sf_solar_orbit_group';
  ctx.orbitLayer.add(orbitGroup);
  ctx.parts.sfSolarOrbitGroup = orbitGroup;

  const plateGeo = ctx.trackGeo(
    buildCurvedBeveledBucklerGeo(
      SF_SOLAR_KITE_PERIM,
      SF_SOLAR_PLATE_R,
      SF_SOLAR_PLATE_R,
      [
        { scale: 0.56, rOff: 0.016 },
        { scale: 0.80, rOff: 0.044, spineBoost: 0.008 },
        { scale: 1.00, rOff: 0.008 },
        { scale: 0.84, rOff: -0.020 },
      ],
      0.014,
      -0.024,
      0.0,
      { baseHex: 0x865416, rimHex: 0xe6b244, metallicSpec: 0.48, aoStrength: 0.28 },
    ),
  );

  // Recessed dark-bronze center medallion seated cleanly inside the buckler basin
  const backingGeo = ctx.trackGeo(
    buildCurvedBeveledBucklerGeo(
      SF_SOLAR_KITE_PERIM,
      SF_SOLAR_PLATE_R,
      SF_SOLAR_PLATE_R,
      [
        { scale: 0.28, rOff: 0.032 },
        { scale: 0.54, rOff: 0.020 },
        { scale: 0.52, rOff: 0.014 },
      ],
      0.036,
      0.012,
      0.01,
      { baseHex: 0x2e1a08, rimHex: 0x8c581c, metallicSpec: 0.36, aoStrength: 0.34 },
    ),
  );

  // Shaded beveled bronze-gold shoulder wing-flanges (zero unshaded flat yellow triangles!)
  const finsGeo = ctx.trackGeo(
    sfBuildSunRayFinsGeo(1.236, 0.165, 0.095, 0.112, 0.024, SF_SOLAR_PLATE_R, {
      baseHex: 0x9c681c,
      rimHex: 0xe8b648,
      metallicSpec: 0.50,
      aoStrength: 0.24,
    }),
  );

  // Subtle glowing amber-gold solar crest boss nestled in the dark-bronze center medallion
  const emblemGeo = ctx.trackGeo(buildShieldMedallionGeo(0.062, 0.026, 8, 0.008));
  emblemGeo.rotateY(Math.PI * 0.5);
  emblemGeo.translate(0.039, 0.012, 0);

  const platePivots: THREE.Object3D[] = [];
  for (let i = 0; i < SF_RIB_COUNT; i++) {
    const az = SF_SOLAR_PLATE_AZ[i];
    const ca = SF_SOLAR_PLATE_COS[i];
    const sa = SF_SOLAR_PLATE_SIN[i];
    const baseY = SF_SOLAR_PLATE_BASE_Y[i];

    const platePivot = new THREE.Group();
    platePivot.name = `sf_solar_plate_pivot_${i}`;
    platePivot.rotation.order = 'YZX';
    platePivot.position.set(ca * SF_SOLAR_PLATE_R, baseY, sa * SF_SOLAR_PLATE_R);
    platePivot.rotation.y = -az;

    const plateMesh = new THREE.Mesh(plateGeo, ctx.shadedMat);
    plateMesh.name = `sf_solar_plate_${i}`;
    const backingMesh = new THREE.Mesh(backingGeo, ctx.shadedMat);
    backingMesh.name = `sf_solar_plate_medallion_${i}`;
    const finsMesh = new THREE.Mesh(finsGeo, ctx.shadedMat);
    finsMesh.name = `sf_solar_plate_fins_${i}`;
    const emblemMesh = new THREE.Mesh(emblemGeo, ctx.secondaryMat);
    emblemMesh.name = `sf_solar_plate_emblem_${i}`;

    platePivot.add(plateMesh, backingMesh, finsMesh, emblemMesh);
    orbitGroup.add(platePivot);
    platePivots.push(platePivot);
  }
  ctx.partLists.sfSolarPlates = platePivots;
}

function animateSolarAegis(slot: GuardianShieldSlot, ph: ShieldPhaseState, t: number): void {
  const time = t + slot.phaseOffset;
  const isDeploy = ph.phase === 'deploying';
  const isShatter = ph.phase === 'shattering';
  const dep = ph.deploy;
  const sh = ph.shatter;
  const shExp = isShatter ? easeOutExpo(sh) : 0;
  const rip = ph.rippleAmp;
  const vis = ph.visibility;

  // Material visibility & strictly clamped golden HDR (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.94, 0, 1);
  slot.primaryMat.opacity = clamp(vis * (0.86 + rip * 0.12), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.82 + rip * 0.14), 0, 0.96);

  const pulse = 0.92 + 0.06 * Math.sin(time * 2.6) + rip * 0.22 + (isShatter ? Math.sin(sh * Math.PI) * 0.18 : 0);
  const secPulse = 0.90 + 0.08 * Math.cos(time * 3.1) + rip * 0.25 + (isShatter ? Math.sin(sh * Math.PI) * 0.18 : 0);
  setShieldHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pulse,
    slot.primaryRgb[1] * pulse,
    slot.primaryRgb[2] * pulse,
    1.68,
  );
  setShieldHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secPulse,
    slot.secondaryRgb[1] * secPulse,
    slot.secondaryRgb[2] * secPulse,
    1.68,
  );

  // Ground sigil rotation
  const groundSigil = slot.parts.sfSolarGroundRing;
  if (groundSigil) {
    groundSigil.rotation.y = time * 0.28 + rip * 0.22;
  }

  // Meridian cathedral-arch ribs
  const ribs = slot.partLists.sfSolarRibs;
  if (ribs) {
    for (let i = 0; i < ribs.length; i++) {
      const rib = ribs[i];
      const az = SF_SIX_AZ[i];
      const ca = SF_SIX_COS[i];
      const sa = SF_SIX_SIN[i];

      if (isDeploy) {
        const lift = clamp(dep, 0.15, 1.08);
        const rCur = lerp(0.86, SF_SOLAR_RIB_PIVOT_R, clamp(dep, 0, 1.06));
        // Keep rib bottom seated above plinth during easeOutBack overshoot (minY strictly >= 0.05)
        const yCur = lift > 1.0
          ? SF_SOLAR_RIB_PIVOT_Y + (lift - 1.0) * 0.94
          : SF_SOLAR_RIB_PIVOT_Y - (1 - clamp(dep, 0, 1.0)) * 0.22;
        rib.position.set(ca * rCur, yCur, sa * rCur);
        rib.rotation.set(0, -az, 0);
        rib.scale.set(1, lift, 1);
      } else if (isShatter) {
        const burstR = SF_SOLAR_RIB_PIVOT_R + shExp * (0.48 + (i % 2) * 0.14);
        const yCur = Math.max(0.38, SF_SOLAR_RIB_PIVOT_Y + 0.08 * Math.sin(sh * Math.PI) - sh * sh * 0.24);
        const sCur = lerp(1.0, 0.38, shExp);
        rib.position.set(ca * burstR, yCur, sa * burstR);
        rib.rotation.set(
          sh * SF_SHATTER_SPIN_X[i] * 0.22,
          -az + sh * SF_SHATTER_SPIN_Y[i] * 0.36,
          -shExp * (0.56 + (i % 3) * 0.14),
        );
        rib.scale.setScalar(sCur);
      } else {
        const rCur = SF_SOLAR_RIB_PIVOT_R + rip * 0.020;
        rib.position.set(ca * rCur, SF_SOLAR_RIB_PIVOT_Y, sa * rCur);
        rib.rotation.set(0, -az, 0);
        rib.scale.setScalar(1);
      }
    }
  }

  // Mid-equator filigree tension collar
  const collar = slot.parts.sfSolarCollar;
  if (collar) {
    if (isDeploy) {
      const sCol = clamp(lerp(0.62, 1.0, dep), 0.55, 1.08);
      collar.rotation.set(0, (1 - dep) * 0.58, 0);
      collar.scale.set(sCol, 1, sCol);
    } else if (isShatter) {
      const sRad = 1.0 + shExp * 0.36;
      collar.rotation.set(sh * 0.24, -time * 0.18 + sh * 0.85, 0);
      collar.scale.set(sRad, lerp(1.0, 0.38, sh), sRad);
    } else {
      const sRad = 1.0 + rip * 0.022;
      collar.rotation.set(0, -time * 0.18, 0);
      collar.scale.set(sRad, 1, sRad);
    }
  }

  // Apex sunburst crown finial
  const apex = slot.parts.sfSolarApex;
  if (apex) {
    if (isDeploy) {
      const sAp = clamp(dep, 0.24, 1.10);
      apex.position.set(0, (1 - clamp(dep, 0, 1.06)) * 0.22, 0);
      apex.rotation.set(0, time * 0.42 + (1 - dep) * 1.1, 0);
      apex.scale.setScalar(sAp);
    } else if (isShatter) {
      apex.position.set(0, shExp * 0.42, 0);
      apex.rotation.set(sh * 0.28, time * 0.42 + sh * 2.5, sh * 0.22);
      apex.scale.setScalar(lerp(1.0, 0.26, shExp));
    } else {
      apex.position.set(0, Math.sin(time * 2.2) * 0.012 + rip * 0.024, 0);
      apex.rotation.set(0, time * 0.42, 0);
      apex.scale.setScalar(1.0 + rip * 0.07);
    }
  }

  // Orbiting sunburst crest plates
  const orbitGroup = slot.parts.sfSolarOrbitGroup;
  if (orbitGroup) {
    const shimmer = rip > 0.01 ? rip * 0.16 * Math.sin(time * 18.0) : 0;
    orbitGroup.rotation.y = time * 0.40 + shimmer;
  }

  const plates = slot.partLists.sfSolarPlates;
  if (plates) {
    for (let i = 0; i < plates.length; i++) {
      const plate = plates[i];
      const az = SF_SOLAR_PLATE_AZ[i];
      const ca = SF_SOLAR_PLATE_COS[i];
      const sa = SF_SOLAR_PLATE_SIN[i];
      const baseY = SF_SOLAR_PLATE_BASE_Y[i];

      if (isDeploy) {
        const rCur = lerp(0.68, SF_SOLAR_PLATE_R, dep);
        const yCur = baseY - (1 - clamp(dep, 0, 1.08)) * 0.20;
        const sCur = clamp(lerp(0.30, 1.0, dep), 0.25, 1.08);
        plate.position.set(ca * rCur, yCur, sa * rCur);
        plate.rotation.set(0, -az, (1 - dep) * 0.35);
        plate.scale.setScalar(sCur);
      } else if (isShatter) {
        const burstR = SF_SOLAR_PLATE_R + shExp * (0.64 + (i % 2) * 0.18);
        const sCur = lerp(1.0, 0.30, shExp);
        const yCur = Math.max(0.28, baseY + 0.10 * Math.sin(sh * Math.PI) - sh * sh * 0.34);
        plate.position.set(ca * burstR, yCur, sa * burstR);
        plate.rotation.set(
          sh * SF_SHATTER_SPIN_X[i],
          -az + sh * SF_SHATTER_SPIN_Y[i],
          sh * SF_SHATTER_SPIN_Z[i],
        );
        plate.scale.setScalar(sCur);
      } else {
        const wave = Math.sin(time * 2.3 + i * 1.0472);
        const rCur = SF_SOLAR_PLATE_R + rip * 0.018;
        plate.position.set(ca * rCur, baseY + wave * 0.036, sa * rCur);
        plate.rotation.set(0, -az, wave * 0.045 + rip * 0.085);
        plate.scale.setScalar(1.0 + rip * 0.042);
      }
    }
  }
}

// ============================================================================
// Archetype 2: Frost Bastion Shell (`frost_bastion_shell`)
// ============================================================================

function buildFrostBastionSlot(ctx: GuardianShieldBuildCtx): void {
  // 1. Ground Layer (y = 0.008..0.024, r = 0.76..1.04)
  const baseRingGeo = ctx.trackGeo(
    buildShieldRingXZGeo(0.88, 1.04, 0.008, 0.012, 6, {
      shade: { baseHex: 0x1c3858, rimHex: 0x5eb8e8, metallicSpec: 0.44, aoStrength: 0.24 },
    }),
  );
  const baseRingMesh = new THREE.Mesh(baseRingGeo, ctx.shadedMat);
  baseRingMesh.name = 'sf_frost_ground_base';
  ctx.groundLayer.add(baseRingMesh);

  const groundRunePivot = new THREE.Group();
  groundRunePivot.name = 'sf_frost_ground_rune_pivot';
  const innerRuneGeo = ctx.trackGeo(buildShieldRingXZGeo(0.76, 0.84, 0.016, 0.006, 6));
  const innerRuneMesh = new THREE.Mesh(innerRuneGeo, ctx.primaryMat);
  innerRuneMesh.name = 'sf_frost_ground_inner_rune';
  const frostChevronsGeo = ctx.trackGeo(sfBuildRadialGroundRunesGeo(6, 0.850, 0.960, 0.026, 0.018, 0.006));
  const frostChevronsMesh = new THREE.Mesh(frostChevronsGeo, ctx.secondaryMat);
  frostChevronsMesh.name = 'sf_frost_ground_chevrons';
  groundRunePivot.add(innerRuneMesh, frostChevronsMesh);
  ctx.groundLayer.add(groundRunePivot);
  ctx.parts.sfFrostGroundRune = groundRunePivot;

  // 2. Membrane Layer (grounded faceted hexagonal crystal bell-prism dome, r <= 0.885, y = 0.024..1.82)
  const prismDomeGeo = ctx.trackGeo(
    buildShieldDomeGeo(0.855, 0.024, 1.82, 12, 10, {
      facetPinch: 0.035,
      equatorPinch: 0.88,
      flatFaceted: true,
    }),
  );
  const prismDomeMesh = new THREE.Mesh(prismDomeGeo, ctx.membraneMat);
  prismDomeMesh.name = 'sf_frost_membrane_prism';
  ctx.membraneLayer.add(prismDomeMesh);

  // 3. Cage Layer (mid-height r = 1.00..1.08, air-gap >= 0.11 outside Frost membrane)
  const cryoRibGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(SF_FROST_RIB_PTS, SF_FROST_RIB_RADII, 5, {
      bevelAspect: 1.10,
      shade: { baseHex: 0x225884, rimHex: 0x7ed4f6, metallicSpec: 0.48, aoStrength: 0.22 },
    }),
  );
  cryoRibGeo.translate(-SF_FROST_RIB_PIVOT_R, -SF_FROST_RIB_PIVOT_Y, 0);

  const cryoBarbGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(SF_FROST_BARB_PTS, SF_FROST_BARB_RADII, 4, {
      bevelAspect: 1.05,
      shade: { baseHex: 0x266290, rimHex: 0x8ce2ff, metallicSpec: 0.50, aoStrength: 0.20 },
    }),
  );
  cryoBarbGeo.translate(-SF_FROST_RIB_PIVOT_R, -SF_FROST_RIB_PIVOT_Y, 0);

  const cryoRidgeGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(SF_FROST_RIDGE_PTS, SF_FROST_RIDGE_RADII, 4, {
      bevelAspect: 0.85,
    }),
  );
  cryoRidgeGeo.translate(-SF_FROST_RIB_PIVOT_R, -SF_FROST_RIB_PIVOT_Y, 0);

  // Grounded glacial anchor claw seated directly on cageLayer (flush with ground ring at y = 0.015)
  const clawGeo = ctx.trackGeo(
    buildShieldLoftGeo(SF_FROST_CLAW_RINGS, 5, 0x1a466e, 0x76d0f4, {
      aoStrength: 0.26,
      metallicSpec: 0.44,
    }),
  );
  clawGeo.rotateY(Math.PI * 0.5);

  const frostRibPivots: THREE.Object3D[] = [];
  for (let i = 0; i < SF_RIB_COUNT; i++) {
    const az = SF_SIX_AZ[i];
    const ca = SF_SIX_COS[i];
    const sa = SF_SIX_SIN[i];

    // Anchored directly on cageLayer like sf_solar_plinth_0..5 so easeOutBack overshoot never dips below ground!
    const clawMesh = new THREE.Mesh(clawGeo, ctx.shadedMat);
    clawMesh.name = `sf_frost_claw_${i}`;
    clawMesh.position.set(ca * 1.03, 0, sa * 1.03);
    clawMesh.rotation.y = -az;
    ctx.cageLayer.add(clawMesh);

    const ribPivot = new THREE.Group();
    ribPivot.name = `sf_frost_rib_pivot_${i}`;
    ribPivot.rotation.order = 'YZX';
    ribPivot.position.set(ca * SF_FROST_RIB_PIVOT_R, SF_FROST_RIB_PIVOT_Y, sa * SF_FROST_RIB_PIVOT_R);
    ribPivot.rotation.y = -az;

    const ribMesh = new THREE.Mesh(cryoRibGeo, ctx.shadedMat);
    ribMesh.name = `sf_frost_spire_${i}`;
    const barbMesh = new THREE.Mesh(cryoBarbGeo, ctx.shadedMat);
    barbMesh.name = `sf_frost_crown_barb_${i}`;
    const ridgeMesh = new THREE.Mesh(cryoRidgeGeo, ctx.primaryMat);
    ridgeMesh.name = `sf_frost_inner_ridge_${i}`;

    ribPivot.add(ribMesh, barbMesh, ridgeMesh);
    ctx.cageLayer.add(ribPivot);
    frostRibPivots.push(ribPivot);
  }
  ctx.partLists.sfFrostRibs = frostRibPivots;

  // 2 hexagonal beveled ice-truss collars centered at y = 0.554 and y = 1.414 (sides = 6, r = 1.01..1.06)
  const collarLowGeo = ctx.trackGeo(
    buildShieldRingXZGeo(1.014, 1.060, -0.034, 0.068, 6, {
      shade: { baseHex: 0x1e507c, rimHex: 0x7cd4f6, metallicSpec: 0.46, aoStrength: 0.22 },
    }),
  );
  const collarLowMesh = new THREE.Mesh(collarLowGeo, ctx.shadedMat);
  collarLowMesh.name = 'sf_frost_collar_low';
  collarLowMesh.position.y = 0.554;
  ctx.cageLayer.add(collarLowMesh);
  ctx.parts.sfFrostCollarLow = collarLowMesh;

  const collarHighGeo = ctx.trackGeo(
    buildShieldRingXZGeo(1.014, 1.060, -0.034, 0.068, 6, {
      shade: { baseHex: 0x225a88, rimHex: 0x86dcf8, metallicSpec: 0.48, aoStrength: 0.20 },
    }),
  );
  const collarHighMesh = new THREE.Mesh(collarHighGeo, ctx.shadedMat);
  collarHighMesh.name = 'sf_frost_collar_high';
  collarHighMesh.position.y = 1.414;
  ctx.cageLayer.add(collarHighMesh);
  ctx.parts.sfFrostCollarHigh = collarHighMesh;

  // Crystalline apex snowflake finial (y = 1.88..1.98, secondaryMat)
  const frostApexPivot = new THREE.Group();
  frostApexPivot.name = 'sf_frost_apex_pivot';
  const apexStarGeo = ctx.trackGeo(buildShieldMedallionGeo(0.24, 0.095, 6, 0.036));
  apexStarGeo.rotateX(-Math.PI * 0.5);
  apexStarGeo.translate(0, 1.926, 0);
  const apexStarMesh = new THREE.Mesh(apexStarGeo, ctx.secondaryMat);
  apexStarMesh.name = 'sf_frost_apex_snowflake';

  const apexTipGeo = ctx.trackGeo(
    buildShieldLoftGeo(SF_FROST_APEX_TIP_RINGS, 6, 0x266292, 0x90e4ff, {
      aoStrength: 0.18,
      metallicSpec: 0.50,
    }),
  );
  const apexTipMesh = new THREE.Mesh(apexTipGeo, ctx.shadedMat);
  apexTipMesh.name = 'sf_frost_apex_tip';
  frostApexPivot.add(apexStarMesh, apexTipMesh);
  ctx.cageLayer.add(frostApexPivot);
  ctx.parts.sfFrostApex = frostApexPivot;

  // 4. Orbit Layer: 6 sculpted 6-pointed snowflake ward medallions in 2 counter-tilted rings
  //    at r = 1.24, y = 0.68 and y = 1.28 (all vertices strictly r = 1.21..1.27, y = 0.46..1.50)
  const orbitRingLow = new THREE.Group();
  orbitRingLow.name = 'sf_frost_orbit_ring_low';
  orbitRingLow.position.y = 0.68;
  orbitRingLow.rotation.set(0.048, 0, -0.032);
  ctx.orbitLayer.add(orbitRingLow);
  ctx.parts.sfFrostOrbitLow = orbitRingLow;

  const orbitRingHigh = new THREE.Group();
  orbitRingHigh.name = 'sf_frost_orbit_ring_high';
  orbitRingHigh.position.y = 1.28;
  orbitRingHigh.rotation.set(-0.048, 0, 0.032);
  ctx.orbitLayer.add(orbitRingHigh);
  ctx.parts.sfFrostOrbitHigh = orbitRingHigh;

  const medallionGeo = ctx.trackGeo(
    buildShieldMedallionGeo(0.16, 0.068, 6, 0.028, {
      shade: { baseHex: 0x245e8e, rimHex: 0x8ee2ff, metallicSpec: 0.50, aoStrength: 0.20 },
    }),
  );
  const corePrismGeo = ctx.trackGeo(buildShieldMedallionGeo(0.088, 0.044, 6, 0.034));
  corePrismGeo.rotateZ(Math.PI / 6);

  const bezelGeo = ctx.trackGeo(buildShieldMedallionGeo(0.112, 0.054, 6, 0.016));
  bezelGeo.translate(0, 0, -0.006);

  const medallionPivots: THREE.Object3D[] = [];
  for (let i = 0; i < SF_RIB_COUNT; i++) {
    const az = SF_FROST_MED_AZ[i];
    const sa = SF_FROST_MED_SIN[i];
    const ca = SF_FROST_MED_COS[i];
    const parentRing = i < 3 ? orbitRingLow : orbitRingHigh;

    const medPivot = new THREE.Group();
    medPivot.name = `sf_frost_medallion_pivot_${i}`;
    medPivot.rotation.order = 'YXZ';
    medPivot.position.set(sa * SF_FROST_MEDALLION_R, 0, ca * SF_FROST_MEDALLION_R);
    medPivot.rotation.y = az;

    const starMesh = new THREE.Mesh(medallionGeo, ctx.shadedMat);
    starMesh.name = `sf_frost_medallion_star_${i}`;
    const coreMesh = new THREE.Mesh(corePrismGeo, ctx.primaryMat);
    coreMesh.name = `sf_frost_medallion_core_${i}`;
    const bezelMesh = new THREE.Mesh(bezelGeo, ctx.darkCoreMat);
    bezelMesh.name = `sf_frost_medallion_bezel_${i}`;

    medPivot.add(starMesh, coreMesh, bezelMesh);
    parentRing.add(medPivot);
    medallionPivots.push(medPivot);
  }
  ctx.partLists.sfFrostMedallions = medallionPivots;
}

function animateFrostBastion(slot: GuardianShieldSlot, ph: ShieldPhaseState, t: number): void {
  const time = t + slot.phaseOffset;
  const isDeploy = ph.phase === 'deploying';
  const isShatter = ph.phase === 'shattering';
  const dep = ph.deploy;
  const sh = ph.shatter;
  const shExp = isShatter ? easeOutExpo(sh) : 0;
  const rip = ph.rippleAmp;
  const vis = ph.visibility;

  // Material visibility & strictly clamped frost-sapphire HDR (<= 1.68)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.94, 0, 1);
  slot.primaryMat.opacity = clamp(vis * (0.86 + rip * 0.12), 0, 0.98);
  slot.secondaryMat.opacity = clamp(vis * (0.84 + rip * 0.14), 0, 0.98);

  const pGain = 0.90 + 0.07 * Math.sin(time * 2.9) + rip * 0.26 + (isShatter ? Math.sin(sh * Math.PI) * 0.20 : 0);
  const sGain = 0.88 + 0.08 * Math.cos(time * 3.4) + rip * 0.28 + (isShatter ? Math.sin(sh * Math.PI) * 0.20 : 0);
  setShieldHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.68,
  );
  setShieldHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.68,
  );

  // Ground inner sapphire hex rune
  const groundRune = slot.parts.sfFrostGroundRune;
  if (groundRune) {
    groundRune.rotation.y = -time * 0.22 - rip * 0.20;
  }

  // Cryo-spire crown ribs
  const frostRibs = slot.partLists.sfFrostRibs;
  if (frostRibs) {
    for (let i = 0; i < frostRibs.length; i++) {
      const rib = frostRibs[i];
      const az = SF_SIX_AZ[i];
      const ca = SF_SIX_COS[i];
      const sa = SF_SIX_SIN[i];

      if (isDeploy) {
        const lockTwist = (1 - dep) * 0.42;
        const azCur = az + lockTwist;
        const rCur = lerp(0.84, SF_FROST_RIB_PIVOT_R, clamp(dep, 0, 1.08));
        const sCur = clamp(lerp(0.44, 1.0, dep), 0.40, 1.08);
        // Lift pivot cleanly on overshoot so cryo-spire ribs stay seated above grounded claws (minY >= 0.06)
        const yCur = sCur > 1.0
          ? SF_FROST_RIB_PIVOT_Y + (sCur - 1.0) * 0.94
          : SF_FROST_RIB_PIVOT_Y - (1 - clamp(dep, 0, 1.0)) * 0.24;
        rib.position.set(Math.cos(azCur) * rCur, yCur, Math.sin(azCur) * rCur);
        rib.rotation.set(0, -azCur, 0);
        rib.scale.setScalar(sCur);
      } else if (isShatter) {
        const burstR = SF_FROST_RIB_PIVOT_R + shExp * (0.54 + (i % 2) * 0.16);
        const yCur = Math.max(0.40, SF_FROST_RIB_PIVOT_Y + 0.12 * Math.sin(sh * Math.PI) - sh * sh * 0.22);
        const sCur = lerp(1.0, 0.34, shExp);
        rib.position.set(ca * burstR, yCur, sa * burstR);
        rib.rotation.set(
          sh * SF_SHATTER_SPIN_X[i] * 0.35,
          -az + sh * SF_SHATTER_SPIN_Y[i] * 0.40,
          -shExp * (0.64 + (i % 3) * 0.15),
        );
        rib.scale.setScalar(sCur);
      } else {
        const rCur = SF_FROST_RIB_PIVOT_R + rip * 0.022;
        rib.position.set(ca * rCur, SF_FROST_RIB_PIVOT_Y, sa * rCur);
        rib.rotation.set(0, -az, 0);
        rib.scale.setScalar(1);
      }
    }
  }

  // Lower & upper hexagonal ice-truss collars
  const collarLow = slot.parts.sfFrostCollarLow;
  const collarHigh = slot.parts.sfFrostCollarHigh;
  if (collarLow && collarHigh) {
    if (isDeploy) {
      const tw = (1 - dep) * 0.46;
      const sc = clamp(lerp(0.60, 1.0, dep), 0.55, 1.08);
      collarLow.rotation.set(0, tw, 0);
      collarHigh.rotation.set(0, -tw, 0);
      collarLow.scale.set(sc, 1, sc);
      collarHigh.scale.set(sc, 1, sc);
    } else if (isShatter) {
      const sOut = 1.0 + shExp * 0.40;
      const sThin = lerp(1.0, 0.42, sh);
      collarLow.rotation.set(sh * 0.16, sh * 1.05, 0);
      collarHigh.rotation.set(-sh * 0.22, -sh * 1.05, 0);
      collarLow.scale.set(sOut, sThin, sOut);
      collarHigh.scale.set(sOut, sThin, sOut);
    } else {
      const sRip = 1.0 + rip * 0.022;
      collarLow.rotation.set(0, 0, 0);
      collarHigh.rotation.set(0, 0, 0);
      collarLow.scale.set(sRip, 1, sRip);
      collarHigh.scale.set(sRip, 1, sRip);
    }
  }

  // Crystalline apex snowflake finial
  const frostApex = slot.parts.sfFrostApex;
  if (frostApex) {
    if (isDeploy) {
      frostApex.position.set(0, (1 - clamp(dep, 0, 1.08)) * 0.24, 0);
      frostApex.rotation.set(0, time * 0.68 + (1 - dep) * 1.25, 0);
      frostApex.scale.setScalar(clamp(dep, 0.22, 1.12));
    } else if (isShatter) {
      frostApex.position.set(0, shExp * 0.48, 0);
      frostApex.rotation.set(sh * 0.34, time * 0.68 + sh * 3.1, -sh * 0.26);
      frostApex.scale.setScalar(lerp(1.0, 0.24, shExp));
    } else {
      frostApex.position.set(0, Math.sin(time * 2.6) * 0.012 + rip * 0.028, 0);
      frostApex.rotation.set(0, time * 0.68, 0);
      frostApex.scale.setScalar(1.0 + rip * 0.12);
    }
  }

  // Counter-tilted crystalline orbit rings & spinning 6-pointed snowflake medallions
  const orbitLow = slot.parts.sfFrostOrbitLow;
  const orbitHigh = slot.parts.sfFrostOrbitHigh;
  if (orbitLow && orbitHigh) {
    const twistLock = isDeploy ? (1 - dep) * 0.55 : 0;
    orbitLow.rotation.y = time * 0.50 + twistLock;
    orbitHigh.rotation.y = -time * 0.46 - twistLock;
  }

  const medallions = slot.partLists.sfFrostMedallions;
  if (medallions) {
    for (let i = 0; i < medallions.length; i++) {
      const med = medallions[i];
      const az = SF_FROST_MED_AZ[i];
      const sa = SF_FROST_MED_SIN[i];
      const ca = SF_FROST_MED_COS[i];
      const spinDir = i < 3 ? 1 : -1;

      if (isDeploy) {
        const rCur = lerp(0.72, SF_FROST_MEDALLION_R, dep);
        const sCur = clamp(lerp(0.28, 1.0, dep), 0.24, 1.10);
        med.position.set(sa * rCur, 0, ca * rCur);
        med.rotation.set(0, az, spinDir * (time * 1.35 + (1 - dep) * 2.2));
        med.scale.setScalar(sCur);
      } else if (isShatter) {
        const burstR = SF_FROST_MEDALLION_R + shExp * (0.68 + (i % 2) * 0.18);
        const yOff = Math.max(-0.34, 0.10 * Math.sin(sh * Math.PI) - sh * sh * 0.30);
        const sCur = lerp(1.0, 0.28, shExp);
        med.position.set(sa * burstR, yOff, ca * burstR);
        med.rotation.set(
          sh * SF_SHATTER_SPIN_X[i] * 1.15,
          az + sh * SF_SHATTER_SPIN_Y[i] * 1.10,
          spinDir * time * 1.35 + sh * SF_SHATTER_SPIN_Z[i] * 1.35,
        );
        med.scale.setScalar(sCur);
      } else {
        const rCur = SF_FROST_MEDALLION_R + rip * 0.024;
        const bob = Math.sin(time * 2.8 + i * 1.08) * 0.020;
        med.position.set(sa * rCur, bob, ca * rCur);
        med.rotation.set(0, az, spinDir * (time * 1.35 + i * 1.0472) + rip * 0.55);
        med.scale.setScalar(1.0 + rip * 0.10);
      }
    }
  }
}

// ----------------------------------------------------------------------------
// 4B. Storm Deflect Lattice & Nightlord Eclipse Ward Builders & Animators
// ----------------------------------------------------------------------------

interface SnNodePlacement {
  readonly angle: number;
  readonly cos: number;
  readonly sin: number;
  readonly r: number;
  readonly y: number;
}

interface SnOrbitItemCfg {
  readonly angle: number;
  readonly r: number;
  readonly y: number;
  readonly dir: number;
  readonly speed: number;
  readonly phase: number;
}

const SN_CARDINAL_ANGLES: readonly number[] = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
const SN_DIAGONAL_ANGLES: readonly number[] = [
  Math.PI * 0.25,
  Math.PI * 0.75,
  Math.PI * 1.25,
  Math.PI * 1.75,
];

const SN_STORM_NODE_CFGS: readonly SnNodePlacement[] = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * TAU;
  return {
    angle,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
    r: 1.056,
    y: 1.0,
  };
});

const SN_STORM_PRONG_CFGS: readonly SnOrbitItemCfg[] = Array.from({ length: 6 }, (_, i) => ({
  angle: (i / 6) * TAU + Math.PI / 6,
  r: 1.28,
  y: i % 2 === 0 ? 0.82 : 1.18,
  dir: i % 2 === 0 ? 1 : -1,
  speed: i % 2 === 0 ? 1.45 : 1.65,
  phase: i * 1.0472,
}));

const SN_VOID_PLATE_CFGS: readonly SnOrbitItemCfg[] = Array.from({ length: 4 }, (_, i) => ({
  angle: (i / 4) * TAU,
  r: 1.24,
  y: 0.98,
  dir: 1,
  speed: 0.56,
  phase: i * (Math.PI * 0.5),
}));

const SN_VOID_CHEVRON_CFGS: readonly SnOrbitItemCfg[] = Array.from({ length: 8 }, (_, i) => {
  const isUpper = i >= 4;
  const idx = i % 4;
  return {
    angle: (idx / 4) * TAU + (isUpper ? Math.PI * 0.25 : 0),
    r: 1.28,
    y: isUpper ? 1.38 : 0.62,
    dir: isUpper ? 1 : -1,
    speed: isUpper ? 1.52 : 1.34,
    phase: i * 0.7854,
  };
});

/**
 * Generates a concentric sculpted meridian arch polyline rising from grounded footing (`yBase`)
 * along a clean outer barrel (`r ∈ [1.02..1.06]` across `y ∈ [yBase, 1.66]`, keeping `>= +0.12`
 * radial air-gap outside the Fresnel membrane) and curving smoothly into the apex crown (`yApex`).
 */
function snBuildMeridianArchPoints(
  rBase: number,
  rEquator: number,
  yBase: number,
  yApex: number,
  rApex: number,
  segs: number,
  twistSpan = 0,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const yShoulder = 1.66;
  const rShoulder = lerp(rBase, rEquator, 0.25);
  const splitU = 0.68;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    let r: number;
    let y: number;
    if (u <= splitU) {
      const t = u / splitU;
      const baseLine = lerp(rBase, rShoulder, t);
      const barrelBulge = Math.sin(t * Math.PI);
      r = baseLine + (rEquator - baseLine) * barrelBulge;
      y = lerp(yBase, yShoulder, t);
    } else {
      const s = (u - splitU) / (1 - splitU);
      // Smooth vertical-tangent shoulder arch into horizontal-tangent apex crown (zero kink!)
      const radEase = s * s * (2.2 - 1.2 * s);
      r = lerp(rShoulder, rApex, radEase);
      y = lerp(yShoulder, yApex, Math.sin(s * Math.PI * 0.5));
    }
    const twist = twistSpan * Math.sin(u * Math.PI);
    pts.push([Math.cos(twist) * r, y, Math.sin(twist) * r]);
  }
  return pts;
}

/** Generates a closed zig-zag plasma lightning ring strictly bounded in horizontal r = 1.21..1.29. */
function snBuildPlasmaArcPoints(
  baseR: number,
  jitterR: number,
  tiltRad: number,
  yJitter: number,
  segs: number,
  seed: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const yAmp = baseR * Math.sin(tiltRad);
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    const alt = i % 2 === 0 ? 1 : -1;
    const wave = Math.sin(a * 5 + seed);
    const r = clamp(baseR + (alt * 0.68 + wave * 0.32) * jitterR, 1.21, 1.29);
    const tri = i % 3 === 1 ? 1 : i % 3 === 2 ? -1 : 0.25;
    const y = clamp(1.0 + Math.sin(a + seed) * yAmp + tri * yJitter, 0.48, 1.52);
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

/**
 * Generates a full-height structural diagonal capacitor brace rib anchored at the ground ring
 * (`y = 0.04`), passing cleanly through the equatorial gimbal ring (`y = 1.00`) and curving over
 * the upper shoulder (`y = 1.66`) directly into the apex conductor crown (`y = 1.90, r = 0.11`).
 * Zero strut ends terminate in empty mid-air and mid-body radius stays strictly concentric.
 */
function snBuildDiagonalBracePoints(
  rBase: number,
  rEquator: number,
  yBase: number,
  yApex: number,
  rApex: number,
  arcHalf: number,
  segs: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const yShoulder = 1.66;
  const rShoulder = lerp(rBase, rEquator, 0.22);
  const splitU = 0.72;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    let r: number;
    let y: number;
    let a: number;
    if (u <= splitU) {
      const t = u / splitU;
      const baseLine = lerp(rBase, rShoulder, t);
      r = baseLine + (rEquator - baseLine) * Math.sin(t * Math.PI);
      y = lerp(yBase, yShoulder, t);
      // Passes through azimuth 0 right at the equatorial gimbal ring (y = 1.00, t ≈ 0.59)
      a = lerp(-arcHalf, arcHalf * 0.68, t);
    } else {
      const s = (u - splitU) / (1 - splitU);
      const radEase = s * s * (2.2 - 1.2 * s);
      r = lerp(rShoulder, rApex, radEase);
      y = lerp(yShoulder, yApex, Math.sin(s * Math.PI * 0.5));
      a = lerp(arcHalf * 0.68, arcHalf * 0.35, s);
    }
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

// Razor-faceted gothic obsidian-and-amethyst crescent-crest ward shield perimeter (azimuth, y)
const SN_GOTHIC_SHIELD_PERIM: readonly [number, number][] = [
  [0.000, 0.172],
  [0.095, 0.224],
  [0.186, 0.302],
  [0.236, 0.162],
  [0.174, -0.048],
  [0.118, -0.188],
  [0.000, -0.320],
  [-0.118, -0.188],
  [-0.174, -0.048],
  [-0.236, 0.162],
  [-0.186, 0.302],
  [-0.095, 0.224],
];

/** Generates a curved gilt trim rail hugging the horned gothic crown or lower lancet V-keel of an eclipse plate. */
function snBuildGothicTrimPoints(
  profile: readonly [number, number][],
  arcRadius: number,
  rOff: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < profile.length; i++) {
    const a = profile[i][0];
    const y = 1.0 + profile[i][1];
    const r = arcRadius + rOff;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

/** Generates a tapered vertical amethyst crescent sigil seated on the outer face of an eclipse plate. */
function snBuildPlateCrescentPoints(
  rOuter: number,
  halfH: number,
  arcOffset: number,
  segs: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = u * 2 - 1;
    const env = 1 - s * s;
    const a = arcOffset * (0.35 - env * 0.95);
    const r = rOuter + 0.010 * env;
    const y = 1.0 + s * halfH;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

function buildStormDeflectSlot(ctx: GuardianShieldBuildCtx): void {
  // 1. Ground Layer: Octagonal storm-bronze grounding ring + ionized inner conduit ring
  const groundRingGeo = ctx.trackGeo(
    buildShieldRingXZGeo(0.88, 1.04, 0.008, 0.012, 8, {
      shade: { baseHex: 0x324056, rimHex: 0x76b8ec, metallicSpec: 0.42, aoStrength: 0.24 },
    }),
  );
  const groundRing = new THREE.Mesh(groundRingGeo, ctx.shadedMat);
  groundRing.name = 'sn_storm_ground_ring';
  ctx.groundLayer.add(groundRing);

  const conduitRingGeo = ctx.trackGeo(buildShieldRingXZGeo(0.78, 0.85, 0.016, 0.006, 24));
  const conduitRing = new THREE.Mesh(conduitRingGeo, ctx.primaryMat);
  conduitRing.name = 'sn_storm_conduit_ring';
  ctx.groundLayer.add(conduitRing);

  // 2. Membrane Layer: Grounded ionized bell-dome seated into ground conduit ring (r <= 0.87, y = 0.024..1.82)
  const domeGeo = ctx.trackGeo(
    buildShieldDomeGeo(0.87, 0.024, 1.82, 24, 14, { equatorPinch: 0.94 }),
  );
  const domeMesh = new THREE.Mesh(domeGeo, ctx.membraneMat);
  domeMesh.name = 'sn_storm_membrane';
  ctx.membraneLayer.add(domeMesh);
  ctx.parts.snStormMembrane = domeMesh;

  // 3. Cage Layer: Twin-gimbal lightning lattice (4 meridian quadrants = 2 orthogonal full arches)
  //    Strictly concentric r ∈ [1.01, 1.09] across y ∈ [0.25, 1.65] (air-gap >= +0.13 outside membrane)
  const archPts = snBuildMeridianArchPoints(1.036, 1.052, 0.04, 1.94, 0.06, 18, 0);
  const archRadii = archPts.map((_, idx) => lerp(0.024, 0.018, idx / (archPts.length - 1)));
  const archGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(archPts, archRadii, 6, {
      bevelAspect: 1.12,
      shade: { baseHex: 0x3a4860, rimHex: 0x8cc8f2, metallicSpec: 0.44, aoStrength: 0.26 },
    }),
  );

  const wirePts = snBuildMeridianArchPoints(1.020, 1.028, 0.14, 1.88, 0.06, 16, 0);
  const wireGeo = ctx.trackGeo(buildShieldArchTubeGeo(wirePts, 0.0068, 4, { bevelAspect: 1.0 }));

  const footingRings: readonly LoftRing[] = [
    { y: 0.015, rx: 0.052, rz: 0.068, sideFlare: 0.12 },
    { y: 0.052, rx: 0.044, rz: 0.056 },
    { y: 0.095, rx: 0.032, rz: 0.040 },
    { y: 0.115, rx: 0.024, rz: 0.030 },
  ];
  const footingGeo = ctx.trackGeo(
    buildShieldLoftGeo(footingRings, 6, 0x324056, 0x76b8ec, { metallicSpec: 0.42 }),
  );
  footingGeo.translate(1.036, 0, 0);

  const stormArches: THREE.Object3D[] = [];
  for (let i = 0; i < SN_CARDINAL_ANGLES.length; i++) {
    const a = SN_CARDINAL_ANGLES[i];

    // Anchor footing directly on cageLayer flush with ground ring so shatter rotation never dips below y = 0.015
    const footingMesh = new THREE.Mesh(footingGeo, ctx.shadedMat);
    footingMesh.name = `sn_storm_arch_footing_${i}`;
    footingMesh.rotation.y = -a;
    ctx.cageLayer.add(footingMesh);

    const pivot = new THREE.Group();
    pivot.name = `sn_storm_arch_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = -a;
    const archMesh = new THREE.Mesh(archGeo, ctx.shadedMat);
    archMesh.name = `sn_storm_arch_rib_${i}`;
    const wireMesh = new THREE.Mesh(wireGeo, ctx.primaryMat);
    wireMesh.name = `sn_storm_arch_wire_${i}`;
    pivot.add(archMesh, wireMesh);
    ctx.cageLayer.add(pivot);
    stormArches.push(pivot);
  }
  ctx.partLists.snStormArches = stormArches;

  // Equatorial beveled bronze collector ring (r = 1.01..1.072, y = 0.96..1.04)
  const eqPivot = new THREE.Group();
  eqPivot.name = 'sn_storm_eq_ring';
  eqPivot.position.set(0, 1.0, 0);
  const eqRingGeo = ctx.trackGeo(
    buildShieldRingXZGeo(1.018, 1.072, -0.04, 0.08, 24, {
      shade: { baseHex: 0x7c5c28, rimHex: 0xd8a846, metallicSpec: 0.46, aoStrength: 0.24 },
    }),
  );
  const eqSeamGeo = ctx.trackGeo(buildShieldRingXZGeo(1.008, 1.024, -0.012, 0.024, 24));
  const eqRingMesh = new THREE.Mesh(eqRingGeo, ctx.shadedMat);
  eqRingMesh.name = 'sn_storm_eq_ring_body';
  const eqSeamMesh = new THREE.Mesh(eqSeamGeo, ctx.secondaryMat);
  eqSeamMesh.name = 'sn_storm_eq_ring_seam';
  eqPivot.add(eqRingMesh, eqSeamMesh);
  ctx.cageLayer.add(eqPivot);
  ctx.parts.snStormEqRing = eqPivot;

  // 4 Full-Height Diagonal Capacitor Brace Ribs anchored from ground ring (y=0.04) -> equatorial ring -> apex crown
  const braceArcHalf = 0.34;
  const bracePts = snBuildDiagonalBracePoints(1.036, 1.050, 0.04, 1.90, 0.11, braceArcHalf, 16);
  const braceGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(bracePts, 0.015, 6, {
      bevelAspect: 1.08,
      shade: { baseHex: 0x3a4860, rimHex: 0x8cc8f2, metallicSpec: 0.40 },
    }),
  );
  const braceFootRings: readonly LoftRing[] = [
    { y: 0.015, rx: 0.036, rz: 0.046 },
    { y: 0.050, rx: 0.028, rz: 0.036 },
    { y: 0.085, rx: 0.018, rz: 0.022 },
  ];
  const braceFootGeo = ctx.trackGeo(
    buildShieldLoftGeo(braceFootRings, 6, 0x324056, 0x76b8ec, { metallicSpec: 0.40 }),
  );
  braceFootGeo.translate(Math.cos(-braceArcHalf) * 1.036, 0, Math.sin(-braceArcHalf) * 1.036);

  const stormBraces: THREE.Object3D[] = [];
  for (let i = 0; i < SN_DIAGONAL_ANGLES.length; i++) {
    const a = SN_DIAGONAL_ANGLES[i];

    const braceFootMesh = new THREE.Mesh(braceFootGeo, ctx.shadedMat);
    braceFootMesh.name = `sn_storm_brace_footing_${i}`;
    braceFootMesh.rotation.y = -a;
    ctx.cageLayer.add(braceFootMesh);

    const pivot = new THREE.Group();
    pivot.name = `sn_storm_brace_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = -a;
    const braceMesh = new THREE.Mesh(braceGeo, ctx.shadedMat);
    braceMesh.name = `sn_storm_brace_rib_${i}`;
    pivot.add(braceMesh);
    ctx.cageLayer.add(pivot);
    stormBraces.push(pivot);
  }
  ctx.partLists.snStormBraces = stormBraces;

  // 8 Beveled Antique-Bronze Insulator Nodes (ribbed coils + glowing cobalt spark cap at r = 1.056)
  const coilRings: readonly LoftRing[] = [
    { y: -0.044, rx: 0.022, rz: 0.022 },
    { y: -0.032, rx: 0.042, rz: 0.042 },
    { y: -0.020, rx: 0.024, rz: 0.024 },
    { y: -0.008, rx: 0.044, rz: 0.044 },
    { y: 0.004, rx: 0.024, rz: 0.024 },
    { y: 0.014, rx: 0.038, rz: 0.038 },
    { y: 0.022, rx: 0.022, rz: 0.022 },
  ];
  const coilGeo = ctx.trackGeo(
    buildShieldLoftGeo(coilRings, 6, 0x7c5c28, 0xd8a846, { metallicSpec: 0.48, aoStrength: 0.24 }),
  );
  // Orient local +Y radially outward along +X so node sits cleanly at r = 1.012..1.088
  coilGeo.rotateZ(-Math.PI * 0.5);

  const capRings: readonly LoftRing[] = [
    { y: 0.018, rx: 0.020, rz: 0.020 },
    { y: 0.026, rx: 0.016, rz: 0.016 },
    { y: 0.032, rx: 0.005, rz: 0.005 },
  ];
  const capGeo = ctx.trackGeo(
    buildShieldLoftGeo(capRings, 6, 0x3888ff, 0x8cc8f2, { bakeColor: false }),
  );
  capGeo.rotateZ(-Math.PI * 0.5);

  const stormNodes: THREE.Object3D[] = [];
  for (let i = 0; i < SN_STORM_NODE_CFGS.length; i++) {
    const cfg = SN_STORM_NODE_CFGS[i];
    const pivot = new THREE.Group();
    pivot.name = `sn_storm_node_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(cfg.cos * cfg.r, cfg.y, cfg.sin * cfg.r);
    pivot.rotation.y = -cfg.angle;
    const coilMesh = new THREE.Mesh(coilGeo, ctx.shadedMat);
    coilMesh.name = `sn_storm_node_coil_${i}`;
    const capMesh = new THREE.Mesh(capGeo, ctx.primaryMat);
    capMesh.name = `sn_storm_node_cap_${i}`;
    pivot.add(coilMesh, capMesh);
    ctx.cageLayer.add(pivot);
    stormNodes.push(pivot);
  }
  ctx.partLists.snStormNodes = stormNodes;

  // Apex twin-coil lightning conductor crown (y = 1.88..1.98)
  const apexPivot = new THREE.Group();
  apexPivot.name = 'sn_storm_apex';
  apexPivot.position.set(0, 1.93, 0);

  const crownRings: readonly LoftRing[] = [
    { y: -0.050, rx: 0.125, rz: 0.125 },
    { y: -0.026, rx: 0.095, rz: 0.095 },
    { y: 0.002, rx: 0.056, rz: 0.056 },
    { y: 0.026, rx: 0.034, rz: 0.034 },
    { y: 0.044, rx: 0.012, rz: 0.012 },
  ];
  const crownGeo = ctx.trackGeo(
    buildShieldLoftGeo(crownRings, 6, 0x7c5c28, 0xd8a846, { metallicSpec: 0.48 }),
  );
  const apexTipRings: readonly LoftRing[] = [
    { y: 0.018, rx: 0.022, rz: 0.022 },
    { y: 0.038, rx: 0.032, rz: 0.032 },
    { y: 0.058, rx: 0.006, rz: 0.006 },
  ];
  const apexTipGeo = ctx.trackGeo(
    buildShieldLoftGeo(apexTipRings, 6, 0x3888ff, 0x8cc8f2, { bakeColor: false }),
  );
  const hornPts: [number, number, number][] = [
    [0.055, 1.90, 0],
    [0.125, 1.915, 0],
    [0.172, 1.948, 0],
    [0.145, 1.980, 0],
  ];
  const hornGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(hornPts, [0.014, 0.012, 0.010, 0.005], 5, { bevelAspect: 1.0 }),
  );
  hornGeo.translate(0, -1.93, 0);

  const crownMesh = new THREE.Mesh(crownGeo, ctx.shadedMat);
  crownMesh.name = 'sn_storm_apex_crown';
  const apexTipMesh = new THREE.Mesh(apexTipGeo, ctx.primaryMat);
  apexTipMesh.name = 'sn_storm_apex_tip';
  const hornRight = new THREE.Mesh(hornGeo, ctx.secondaryMat);
  hornRight.name = 'sn_storm_apex_horn_right';
  const hornLeft = new THREE.Mesh(hornGeo, ctx.secondaryMat);
  hornLeft.name = 'sn_storm_apex_horn_left';
  hornLeft.rotation.y = Math.PI;
  apexPivot.add(crownMesh, apexTipMesh, hornRight, hornLeft);
  ctx.cageLayer.add(apexPivot);
  ctx.parts.snStormApex = apexPivot;

  // 4. Orbit Layer: 2 Counter-Rotating Sculpted Jagged Plasma Arc Rings (r = 1.21..1.29)
  const ring0Pts = snBuildPlasmaArcPoints(1.250, 0.036, 18 * (Math.PI / 180), 0.030, 36, 0.4);
  const ring0Geo = ctx.trackGeo(
    buildShieldArchTubeGeo(ring0Pts, 0.0135, 5, { closed: true, bevelAspect: 1.05 }),
  );
  ring0Geo.translate(0, -1.0, 0);
  const ring0Pivot = new THREE.Group();
  ring0Pivot.name = 'sn_storm_plasma_ring_0';
  ring0Pivot.position.set(0, 1.06, 0);
  const ring0Mesh = new THREE.Mesh(ring0Geo, ctx.primaryMat);
  ring0Mesh.name = 'sn_storm_plasma_ring_mesh_0';
  ring0Pivot.add(ring0Mesh);

  const ring1Pts = snBuildPlasmaArcPoints(1.254, 0.034, -20 * (Math.PI / 180), 0.032, 36, 2.3);
  const ring1Geo = ctx.trackGeo(
    buildShieldArchTubeGeo(ring1Pts, 0.0115, 5, { closed: true, bevelAspect: 1.05 }),
  );
  ring1Geo.translate(0, -1.0, 0);
  const ring1Pivot = new THREE.Group();
  ring1Pivot.name = 'sn_storm_plasma_ring_1';
  ring1Pivot.position.set(0, 1.05, 0);
  const ring1Mesh = new THREE.Mesh(ring1Geo, ctx.secondaryMat);
  ring1Mesh.name = 'sn_storm_plasma_ring_mesh_1';
  ring1Pivot.add(ring1Mesh);

  ctx.orbitLayer.add(ring0Pivot, ring1Pivot);
  ctx.partLists.snPlasmaRings = [ring0Pivot, ring1Pivot];

  // 6 Orbiting Capacitor Spark Prongs at r = 1.28
  const prongBodyRings: readonly LoftRing[] = [
    { y: -0.125, rx: 0.004, rz: 0.004 },
    { y: -0.055, rx: 0.022, rz: 0.026, frontCrest: 0.006 },
    { y: 0.0, rx: 0.026, rz: 0.028, frontCrest: 0.008 },
    { y: 0.055, rx: 0.020, rz: 0.024, frontCrest: 0.006 },
    { y: 0.125, rx: 0.004, rz: 0.004 },
  ];
  const prongBodyGeo = ctx.trackGeo(
    buildShieldLoftGeo(prongBodyRings, 5, 0x324056, 0x8cc8f2, { metallicSpec: 0.44 }),
  );
  const prongCollarRings: readonly LoftRing[] = [
    { y: -0.024, rx: 0.026, rz: 0.026 },
    { y: 0.0, rx: 0.034, rz: 0.034 },
    { y: 0.024, rx: 0.026, rz: 0.026 },
  ];
  const prongCollarGeo = ctx.trackGeo(
    buildShieldLoftGeo(prongCollarRings, 6, 0x7c5c28, 0xd8a846, { metallicSpec: 0.48 }),
  );
  const prongCoreRings: readonly LoftRing[] = [
    { y: -0.155, rx: 0.003, rz: 0.003 },
    { y: -0.090, rx: 0.012, rz: 0.012 },
    { y: 0.090, rx: 0.012, rz: 0.012 },
    { y: 0.155, rx: 0.003, rz: 0.003 },
  ];
  const prongCoreGeo = ctx.trackGeo(
    buildShieldLoftGeo(prongCoreRings, 4, 0x3888ff, 0x8cc8f2, { bakeColor: false }),
  );

  const stormProngs: THREE.Object3D[] = [];
  for (let i = 0; i < SN_STORM_PRONG_CFGS.length; i++) {
    const cfg = SN_STORM_PRONG_CFGS[i];
    const pivot = new THREE.Group();
    pivot.name = `sn_storm_prong_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(Math.cos(cfg.angle) * cfg.r, cfg.y, Math.sin(cfg.angle) * cfg.r);
    pivot.rotation.y = -cfg.angle;
    const bodyMesh = new THREE.Mesh(prongBodyGeo, ctx.shadedMat);
    bodyMesh.name = `sn_storm_prong_body_${i}`;
    const collarMesh = new THREE.Mesh(prongCollarGeo, ctx.shadedMat);
    collarMesh.name = `sn_storm_prong_collar_${i}`;
    const coreMesh = new THREE.Mesh(prongCoreGeo, ctx.primaryMat);
    coreMesh.name = `sn_storm_prong_core_${i}`;
    pivot.add(bodyMesh, collarMesh, coreMesh);
    ctx.orbitLayer.add(pivot);
    stormProngs.push(pivot);
  }
  ctx.partLists.snStormProngs = stormProngs;
}

function animateStormDeflect(slot: GuardianShieldSlot, ph: ShieldPhaseState, t: number): void {
  const vis = ph.visibility;
  const ripple = ph.rippleAmp;
  const s = ph.shatter;
  const burst = s > 0 ? easeOutExpo(s) : 0;
  const deployInv = ph.phase === 'deploying' ? clamp(1 - ph.deploy, -0.25, 1) : 0;
  const phaseT = t + slot.phaseOffset;

  // Clamped HDR chromatic surge (strictly <= 1.68)
  const crackle = 0.94 + 0.06 * Math.sin(phaseT * 21.0) + 0.04 * Math.cos(phaseT * 9.3);
  const gainP = clamp((crackle + ripple * 0.18) * (1 - s * 0.35), 0.25, 1.06);
  const gainS = clamp(
    (0.93 + 0.07 * Math.cos(phaseT * 14.5) + ripple * 0.20) * (1 - s * 0.35),
    0.25,
    1.06,
  );
  setShieldHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * gainP,
    slot.primaryRgb[1] * gainP,
    slot.primaryRgb[2] * gainP,
    1.68,
  );
  setShieldHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * gainS,
    slot.secondaryRgb[1] * gainS,
    slot.secondaryRgb[2] * gainS,
    1.68,
  );
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = 0.94 * vis;
  slot.primaryMat.opacity = clamp((0.88 + ripple * 0.10) * vis, 0, 0.96);
  slot.secondaryMat.opacity = clamp((0.84 + ripple * 0.12) * vis, 0, 0.94);

  // Gimbal spin-up on deploy & crisp high-frequency tremor wobble on elevated parts (feet stay grounded >= 0.02!)
  const rippleWobble = ripple > 0.01 ? ripple * Math.sin(phaseT * 34.0) * 0.055 : 0;
  const rippleWobbleZ = ripple > 0.01 ? ripple * Math.cos(phaseT * 29.0) * 0.048 : 0;
  slot.cageLayer.rotation.set(
    0,
    deployInv * 1.35 + phaseT * 0.18 + rippleWobble * 1.2,
    0,
  );

  // 4 Gimbal Arch Halves (strictly lifted above footings during shatter, minY >= 0.04!)
  const arches = slot.partLists.snStormArches;
  if (arches) {
    for (let i = 0; i < arches.length; i++) {
      const a = SN_CARDINAL_ANGLES[i];
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const arch = arches[i];
      const radOut = burst * 0.56 + ripple * 0.014;
      const dir = i % 2 === 0 ? 1 : -1;
      arch.position.set(ca * radOut, burst * 0.72, sa * radOut);
      arch.rotation.set(
        burst * 0.16 * dir,
        -a + burst * 0.40 * dir,
        -burst * 0.34,
      );
      arch.scale.setScalar(lerp(1.0, 0.56, burst));
    }
  }

  // Equatorial collector ring
  const eqRing = slot.parts.snStormEqRing;
  if (eqRing) {
    const eqPulse = 1.0 + ripple * 0.022 * Math.sin(phaseT * 28.0) + burst * 0.44;
    eqRing.position.set(0, 1.0 + burst * 0.22, 0);
    eqRing.rotation.set(
      rippleWobble * 1.4 + burst * 0.24,
      -phaseT * 0.45,
      rippleWobbleZ * 1.4 - burst * 0.18,
    );
    eqRing.scale.set(eqPulse, lerp(1.0, 0.72, burst), eqPulse);
  }

  // 4 Full-Height Diagonal Capacitor Braces (clean lift during shatter, zero ground penetration!)
  const braces = slot.partLists.snStormBraces;
  if (braces) {
    for (let i = 0; i < braces.length; i++) {
      const a = SN_DIAGONAL_ANGLES[i];
      const brace = braces[i];
      const radOut = burst * 0.60 + ripple * 0.012;
      const dir = i % 2 === 0 ? 1 : -1;
      brace.position.set(Math.cos(a) * radOut, burst * 0.72, Math.sin(a) * radOut);
      brace.rotation.set(burst * 0.14 * dir, -a + burst * 0.52 * dir, -burst * 0.28);
      brace.scale.setScalar(lerp(1.0, 0.48, burst));
    }
  }

  // 8 Antique-Bronze Insulator Nodes
  const nodes = slot.partLists.snStormNodes;
  if (nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const cfg = SN_STORM_NODE_CFGS[i];
      const node = nodes[i];
      const dir = i % 2 === 0 ? 1 : -1;
      const r = cfg.r + ripple * 0.014 + burst * 0.72;
      const y = cfg.y + Math.sin(phaseT * 5.2 + i * 0.785) * 0.008 + burst * 0.24 * dir;
      node.position.set(cfg.cos * r, y, cfg.sin * r);
      node.rotation.set(
        burst * 2.2 * dir,
        -cfg.angle + burst * 1.6 * dir,
        burst * 1.8,
      );
      node.scale.setScalar(lerp(1.0, 0.28, burst));
    }
  }

  // Apex lightning conductor crown
  const apex = slot.parts.snStormApex;
  if (apex) {
    apex.position.set(0, 1.93 + burst * 0.54, 0);
    apex.rotation.set(burst * 0.45, phaseT * 2.4 + deployInv * 3.0, burst * 0.35);
    apex.scale.setScalar(lerp(1.0, 0.42, burst));
  }

  // 2 Counter-Rotating Jagged Plasma Arc Rings (rise cleanly & cap shatter tilt so minY >= 0.40m across 0..1!)
  const plasmaRings = slot.partLists.snPlasmaRings;
  if (plasmaRings && plasmaRings.length >= 2) {
    const deployR = ph.phase === 'deploying' ? clamp(lerp(0.68, 1.0, ph.deploy), 0.65, 1.05) : 1.0;
    const jitterAmp = 0.022 + ripple * 0.045;
    const r0 = plasmaRings[0];
    r0.position.set(0, 1.06 + burst * 0.26, 0);
    r0.rotation.set(
      Math.sin(phaseT * 19.0) * jitterAmp + burst * 0.20,
      phaseT * 2.45 + deployInv * 2.6,
      Math.cos(phaseT * 23.0) * jitterAmp - burst * 0.16,
    );
    const s0 = deployR * (1.0 + ripple * 0.025 + burst * 0.42);
    r0.scale.set(s0, deployR * lerp(1.0, 0.58, burst), s0);

    const r1 = plasmaRings[1];
    r1.position.set(0, 1.05 + burst * 0.20, 0);
    r1.rotation.set(
      Math.cos(phaseT * 21.0) * jitterAmp - burst * 0.20,
      -phaseT * 2.85 - deployInv * 3.0,
      Math.sin(phaseT * 17.0) * jitterAmp + burst * 0.16,
    );
    const s1 = deployR * (1.0 + ripple * 0.028 + burst * 0.44);
    r1.scale.set(s1, deployR * lerp(1.0, 0.56, burst), s1);
  }

  // 6 Orbiting Capacitor Spark Prongs
  const prongs = slot.partLists.snStormProngs;
  if (prongs) {
    const deployRad = ph.phase === 'deploying' ? clamp(lerp(0.92, 1.0, ph.deploy), 0.90, 1.03) : 1.0;
    for (let i = 0; i < prongs.length; i++) {
      const cfg = SN_STORM_PRONG_CFGS[i];
      const prong = prongs[i];
      const ang = cfg.angle + phaseT * cfg.speed * cfg.dir + deployInv * 1.4 * cfg.dir;
      const r = cfg.r * deployRad + ripple * 0.022 + burst * 0.70;
      const bob = Math.sin(phaseT * 4.4 + cfg.phase) * 0.045;
      const y = clamp(cfg.y + bob, 0.66, 1.34) + burst * 0.32 * cfg.dir;
      prong.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      prong.rotation.set(
        0.14 * cfg.dir + burst * 2.4 * cfg.dir,
        -ang + burst * 1.8 * cfg.dir,
        Math.sin(phaseT * 14.0 + cfg.phase) * (0.06 + ripple * 0.14) - burst * 1.5,
      );
      prong.scale.setScalar(lerp(1.0, 0.25, burst));
    }
  }
}

function buildNightlordEclipseSlot(ctx: GuardianShieldBuildCtx): void {
  // 1. Ground Layer: Sundered dark-obsidian anchor ring + scalloped rim + etched gold-amethyst rune ring
  const anchorBaseGeo = ctx.trackGeo(buildShieldRingXZGeo(0.88, 1.03, 0.008, 0.010, 24));
  const anchorBase = new THREE.Mesh(anchorBaseGeo, ctx.darkCoreMat);
  anchorBase.name = 'sn_void_ground_core';
  ctx.groundLayer.add(anchorBase);

  const scallopedRimGeo = ctx.trackGeo(
    buildShieldRingXZGeo(0.90, 1.01, 0.010, 0.012, 32, {
      scallopFreq: 8,
      scallopAmp: 0.028,
      shade: { baseHex: 0x1c1428, rimHex: 0x7a4cc4, metallicSpec: 0.40, aoStrength: 0.26 },
    }),
  );
  const scallopedRim = new THREE.Mesh(scallopedRimGeo, ctx.shadedMat);
  scallopedRim.name = 'sn_void_ground_rim';
  ctx.groundLayer.add(scallopedRim);

  const runeRingGeo = ctx.trackGeo(buildShieldRingXZGeo(0.78, 0.85, 0.016, 0.006, 24));
  const runeRing = new THREE.Mesh(runeRingGeo, ctx.secondaryMat);
  runeRing.name = 'sn_void_rune_ring';
  ctx.groundLayer.add(runeRing);

  const innerSealGeo = ctx.trackGeo(buildShieldRingXZGeo(0.855, 0.878, 0.017, 0.005, 24));
  const innerSeal = new THREE.Mesh(innerSealGeo, ctx.primaryMat);
  innerSeal.name = 'sn_void_inner_seal';
  ctx.groundLayer.add(innerSeal);

  // 2. Membrane Layer: Grounded dark-core bell containment veil (r <= 0.87, y = 0.024..1.82)
  const domeGeo = ctx.trackGeo(
    buildShieldDomeGeo(0.87, 0.024, 1.82, 24, 14, { equatorPinch: 0.94 }),
  );
  const domeMesh = new THREE.Mesh(domeGeo, ctx.membraneMat);
  domeMesh.name = 'sn_void_membrane';
  ctx.membraneLayer.add(domeMesh);
  ctx.parts.snVoidMembrane = domeMesh;

  // 3. Cage Layer: 4 Sweeping Dark-Obsidian Runic Containment Arches + Gold Seams + Anchor Talons
  //    Strictly concentric r ∈ [1.01, 1.09] across y ∈ [0.25, 1.65] (air-gap >= +0.13 outside membrane)
  const archPts = snBuildMeridianArchPoints(1.038, 1.052, 0.04, 1.92, 0.12, 18, 0.12);
  const archRadii = archPts.map((_, idx) => lerp(0.025, 0.018, idx / (archPts.length - 1)));
  const archGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(archPts, archRadii, 6, {
      bevelAspect: 1.16,
      shade: { baseHex: 0x1a1226, rimHex: 0x8c56d8, metallicSpec: 0.44, aoStrength: 0.28 },
    }),
  );

  const goldSeamPts = snBuildMeridianArchPoints(1.020, 1.026, 0.16, 1.87, 0.13, 16, 0.12);
  const goldSeamGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(goldSeamPts, 0.0072, 4, { bevelAspect: 1.0 }),
  );

  const talonRings: readonly LoftRing[] = [
    { y: 0.015, rx: 0.044, rz: 0.058, frontCrest: 0.012 },
    { y: 0.075, rx: 0.038, rz: 0.052, xOff: 0.008 },
    { y: 0.155, rx: 0.028, rz: 0.038, xOff: 0.004 },
    { y: 0.235, rx: 0.010, rz: 0.016, xOff: -0.004 },
  ];
  const talonGeo = ctx.trackGeo(
    buildShieldLoftGeo(talonRings, 5, 0x1a1226, 0x8c56d8, { metallicSpec: 0.44, aoStrength: 0.26 }),
  );
  talonGeo.translate(1.038, 0, 0);

  const voidArches: THREE.Object3D[] = [];
  for (let i = 0; i < SN_DIAGONAL_ANGLES.length; i++) {
    const a = SN_DIAGONAL_ANGLES[i];

    // Anchor talons directly on cageLayer flush with ground rim so shatter rotation never dips below y = 0.015
    const talonMesh = new THREE.Mesh(talonGeo, ctx.shadedMat);
    talonMesh.name = `sn_void_arch_talon_${i}`;
    talonMesh.rotation.y = -a;
    ctx.cageLayer.add(talonMesh);

    const pivot = new THREE.Group();
    pivot.name = `sn_void_arch_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = -a;
    const archMesh = new THREE.Mesh(archGeo, ctx.shadedMat);
    archMesh.name = `sn_void_arch_rib_${i}`;
    const seamMesh = new THREE.Mesh(goldSeamGeo, ctx.secondaryMat);
    seamMesh.name = `sn_void_arch_seam_${i}`;
    pivot.add(archMesh, seamMesh);
    ctx.cageLayer.add(pivot);
    voidArches.push(pivot);
  }
  ctx.partLists.snVoidArches = voidArches;

  // Sundered-Moon Apex Sigil (y = 1.86..1.98)
  const apexPivot = new THREE.Group();
  apexPivot.name = 'sn_void_apex';
  apexPivot.position.set(0, 1.915, 0);

  const pedestalRings: readonly LoftRing[] = [
    { y: -0.055, rx: 0.145, rz: 0.145 },
    { y: -0.032, rx: 0.115, rz: 0.115 },
    { y: -0.008, rx: 0.068, rz: 0.068 },
  ];
  const pedestalGeo = ctx.trackGeo(
    buildShieldLoftGeo(pedestalRings, 8, 0x1a1226, 0x8c56d8, { metallicSpec: 0.42 }),
  );

  const hornObsidianPts: [number, number, number][] = [
    [0.065, 1.882, 0],
    [0.165, 1.904, 0],
    [0.212, 1.942, 0],
    [0.158, 1.974, 0],
  ];
  const hornObsidianGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(hornObsidianPts, [0.020, 0.018, 0.014, 0.006], 5, {
      bevelAspect: 1.15,
      shade: { baseHex: 0x1a1226, rimHex: 0x965ae6, metallicSpec: 0.46 },
    }),
  );
  hornObsidianGeo.translate(0, -1.915, 0);

  const hornGoldPts: [number, number, number][] = [
    [0.062, 1.890, 0],
    [0.148, 1.912, 0],
    [0.190, 1.944, 0],
    [0.146, 1.968, 0],
  ];
  const hornGoldGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(hornGoldPts, [0.008, 0.007, 0.006, 0.004], 4),
  );
  hornGoldGeo.translate(0, -1.915, 0);

  const apexCoreGeo = ctx.trackGeo(buildShieldMedallionGeo(0.048, 0.024, 4, 0.020));
  apexCoreGeo.translate(0, 0.018, 0);

  const pedestalMesh = new THREE.Mesh(pedestalGeo, ctx.shadedMat);
  pedestalMesh.name = 'sn_void_apex_pedestal';
  const obsHornR = new THREE.Mesh(hornObsidianGeo, ctx.shadedMat);
  obsHornR.name = 'sn_void_apex_horn_obsidian_right';
  const obsHornL = new THREE.Mesh(hornObsidianGeo, ctx.shadedMat);
  obsHornL.name = 'sn_void_apex_horn_obsidian_left';
  obsHornL.rotation.y = Math.PI;
  const goldHornR = new THREE.Mesh(hornGoldGeo, ctx.secondaryMat);
  goldHornR.name = 'sn_void_apex_horn_gold_right';
  const goldHornL = new THREE.Mesh(hornGoldGeo, ctx.secondaryMat);
  goldHornL.name = 'sn_void_apex_horn_gold_left';
  goldHornL.rotation.y = Math.PI;
  const apexCoreMesh = new THREE.Mesh(apexCoreGeo, ctx.primaryMat);
  apexCoreMesh.name = 'sn_void_apex_core';

  apexPivot.add(pedestalMesh, obsHornR, obsHornL, goldHornR, goldHornL, apexCoreMesh);
  ctx.cageLayer.add(apexPivot);
  ctx.parts.snVoidApex = apexPivot;

  // 4. Orbit Layer: 4 Razor-Faceted Gothic Obsidian-and-Amethyst Crescent-Crest Ward Shields (r = 1.21..1.30)
  const plateGeo = ctx.trackGeo(
    buildCurvedBeveledBucklerGeo(
      SN_GOTHIC_SHIELD_PERIM,
      1.24,
      1.24,
      [
        { scale: 0.48, rOff: 0.022 },
        { scale: 0.78, rOff: 0.044, spineBoost: 0.012 },
        { scale: 1.00, rOff: 0.004 },
        { scale: 0.82, rOff: -0.024 },
      ],
      0.018,
      -0.028,
      -0.015,
      { baseHex: 0x160e24, rimHex: 0x9458e4, metallicSpec: 0.48, aoStrength: 0.30 },
    ),
  );

  // Gothic gilt horn-crest upper rail & lower lancet V-keel trim
  const upperTrimPts = snBuildGothicTrimPoints(
    [[-0.186, 0.302], [-0.095, 0.224], [0.0, 0.172], [0.095, 0.224], [0.186, 0.302]],
    1.24,
    0.036,
  );
  const upperTrimGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(upperTrimPts, [0.004, 0.008, 0.009, 0.008, 0.004], 4, { bevelAspect: 1.0 }),
  );
  upperTrimGeo.translate(-1.24, -1.0, 0);

  const lowerTrimPts = snBuildGothicTrimPoints(
    [[-0.174, -0.048], [-0.118, -0.188], [0.0, -0.320], [0.118, -0.188], [0.174, -0.048]],
    1.24,
    0.034,
  );
  const lowerTrimGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(lowerTrimPts, [0.005, 0.008, 0.010, 0.008, 0.005], 4, { bevelAspect: 1.0 }),
  );
  lowerTrimGeo.translate(-1.24, -1.0, 0);

  const crescentPts = snBuildPlateCrescentPoints(1.278, 0.155, 0.115, 10);
  const crescentRadii = crescentPts.map((_, idx) => {
    const u = idx / (crescentPts.length - 1);
    return lerp(0.004, 0.012, Math.sin(u * Math.PI));
  });
  const crescentGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(crescentPts, crescentRadii, 4, { bevelAspect: 1.0 }),
  );
  crescentGeo.translate(-1.24, -1.0, 0);

  // Faceted obsidian diamond-shard boss recessed in the gothic ward heart (replaces cartoon 4-point star)
  const plateBossRings: readonly LoftRing[] = [
    { y: -0.075, rx: 0.004, rz: 0.004 },
    { y: 0.000, rx: 0.018, rz: 0.038 },
    { y: 0.075, rx: 0.004, rz: 0.004 },
  ];
  const plateBossGeo = ctx.trackGeo(
    buildShieldLoftGeo(plateBossRings, 4, 0x201432, 0xa86cf2, { metallicSpec: 0.50 }),
  );
  plateBossGeo.translate(0.036, -0.01, 0);

  const eclipsePlates: THREE.Object3D[] = [];
  for (let i = 0; i < SN_VOID_PLATE_CFGS.length; i++) {
    const cfg = SN_VOID_PLATE_CFGS[i];
    const pivot = new THREE.Group();
    pivot.name = `sn_void_plate_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(Math.cos(cfg.angle) * cfg.r, cfg.y, Math.sin(cfg.angle) * cfg.r);
    pivot.rotation.y = -cfg.angle;
    const bodyMesh = new THREE.Mesh(plateGeo, ctx.shadedMat);
    bodyMesh.name = `sn_void_plate_body_${i}`;
    const upperTrimMesh = new THREE.Mesh(upperTrimGeo, ctx.secondaryMat);
    upperTrimMesh.name = `sn_void_plate_trim_upper_${i}`;
    const lowerTrimMesh = new THREE.Mesh(lowerTrimGeo, ctx.secondaryMat);
    lowerTrimMesh.name = `sn_void_plate_trim_lower_${i}`;
    const crescentMesh = new THREE.Mesh(crescentGeo, ctx.primaryMat);
    crescentMesh.name = `sn_void_plate_crescent_${i}`;
    const bossMesh = new THREE.Mesh(plateBossGeo, ctx.shadedMat);
    bossMesh.name = `sn_void_plate_boss_${i}`;
    pivot.add(bodyMesh, upperTrimMesh, lowerTrimMesh, crescentMesh, bossMesh);
    ctx.orbitLayer.add(pivot);
    eclipsePlates.push(pivot);
  }
  ctx.partLists.snEclipsePlates = eclipsePlates;

  // 8 Orbiting Slender Tapered Obsidian-Gold Rune Daggers on twin tilted rings (r = 1.28, y = 0.62 & 1.38)
  const daggerBladeRings: readonly LoftRing[] = [
    { y: -0.165, rx: 0.002, rz: 0.002 },
    { y: -0.095, rx: 0.011, rz: 0.018 },
    { y: -0.020, rx: 0.014, rz: 0.026 },
    { y: 0.048, rx: 0.016, rz: 0.030 },
    { y: 0.072, rx: 0.010, rz: 0.014 },
    { y: 0.132, rx: 0.003, rz: 0.004 },
  ];
  const daggerBladeGeo = ctx.trackGeo(
    buildShieldLoftGeo(daggerBladeRings, 4, 0x181026, 0x9c62ea, {
      metallicSpec: 0.50,
      aoStrength: 0.28,
    }),
  );

  // Swept antique-gold gothic dagger crossguard wings
  const daggerGuardPts: [number, number, number][] = [
    [0.004, 0.024, -0.072],
    [0.012, 0.046, -0.034],
    [0.016, 0.060, 0.000],
    [0.012, 0.046, 0.034],
    [0.004, 0.024, 0.072],
  ];
  const daggerGuardGeo = ctx.trackGeo(
    buildShieldArchTubeGeo(daggerGuardPts, [0.004, 0.010, 0.013, 0.010, 0.004], 4, {
      bevelAspect: 1.05,
      shade: { baseHex: 0x8e6018, rimHex: 0xe8b64a, metallicSpec: 0.48, aoStrength: 0.22 },
    }),
  );

  // Slender glowing central rune fuller seam inlaid along each obsidian dagger blade
  const daggerRuneRings: readonly LoftRing[] = [
    { y: -0.140, rx: 0.002, rz: 0.002 },
    { y: -0.045, rx: 0.015, rz: 0.006 },
    { y: 0.042, rx: 0.017, rz: 0.007 },
    { y: 0.064, rx: 0.003, rz: 0.003 },
  ];
  const daggerRuneGeo = ctx.trackGeo(
    buildShieldLoftGeo(daggerRuneRings, 4, 0xa860ff, 0xe8b64a, { bakeColor: false }),
  );

  const voidChevrons: THREE.Object3D[] = [];
  for (let i = 0; i < SN_VOID_CHEVRON_CFGS.length; i++) {
    const cfg = SN_VOID_CHEVRON_CFGS[i];
    const pivot = new THREE.Group();
    pivot.name = `sn_void_chevron_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(Math.cos(cfg.angle) * cfg.r, cfg.y, Math.sin(cfg.angle) * cfg.r);
    pivot.rotation.y = -cfg.angle;
    const isAlt = i % 2 === 1;
    const daggerMesh = new THREE.Mesh(daggerBladeGeo, ctx.shadedMat);
    daggerMesh.name = `sn_void_chevron_dagger_${i}`;
    const guardMesh = new THREE.Mesh(daggerGuardGeo, ctx.shadedMat);
    guardMesh.name = `sn_void_chevron_guard_${i}`;
    const runeMesh = new THREE.Mesh(daggerRuneGeo, isAlt ? ctx.secondaryMat : ctx.primaryMat);
    runeMesh.name = `sn_void_chevron_rune_${i}`;
    pivot.add(daggerMesh, guardMesh, runeMesh);
    ctx.orbitLayer.add(pivot);
    voidChevrons.push(pivot);
  }
  ctx.partLists.snVoidChevrons = voidChevrons;
}

function animateNightlordEclipse(slot: GuardianShieldSlot, ph: ShieldPhaseState, t: number): void {
  const vis = ph.visibility;
  const ripple = ph.rippleAmp;
  const s = ph.shatter;
  const burst = s > 0 ? easeOutExpo(s) : 0;
  const deployInv = ph.phase === 'deploying' ? clamp(1 - ph.deploy, -0.25, 1) : 0;
  const phaseT = t + slot.phaseOffset;

  // Ominous dark-core breathing pulse & amethyst-gold hit-ripple flare (strictly <= 1.68 HDR)
  const breath = 0.90 + 0.10 * Math.sin(phaseT * 2.6);
  const gainP = clamp((breath + ripple * 0.22) * (1 - s * 0.35), 0.25, 1.06);
  const gainS = clamp(
    (0.92 + 0.08 * Math.cos(phaseT * 2.2) + ripple * 0.24) * (1 - s * 0.35),
    0.25,
    1.06,
  );
  setShieldHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * gainP,
    slot.primaryRgb[1] * gainP,
    slot.primaryRgb[2] * gainP,
    1.68,
  );
  setShieldHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * gainS,
    slot.secondaryRgb[1] * gainS,
    slot.secondaryRgb[2] * gainS,
    1.68,
  );
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = clamp((0.92 + 0.06 * Math.sin(phaseT * 2.6)) * vis, 0, 0.98);
  slot.primaryMat.opacity = clamp((0.88 + ripple * 0.10) * vis, 0, 0.96);
  slot.secondaryMat.opacity = clamp((0.86 + ripple * 0.12) * vis, 0, 0.96);

  // Subtle ominous cage yaw rotation & ripple recoil (grounded anchor talons stay >= 0.02!)
  slot.cageLayer.rotation.set(
    0,
    -phaseT * 0.12 - deployInv * 0.85 + ripple * Math.sin(phaseT * 18.0) * 0.04,
    0,
  );

  // 4 Sweeping Dark-Obsidian Runic Containment Arches (clean upward lift on shatter, minY >= 0.04!)
  const arches = slot.partLists.snVoidArches;
  if (arches) {
    for (let i = 0; i < arches.length; i++) {
      const a = SN_DIAGONAL_ANGLES[i];
      const arch = arches[i];
      const dir = i % 2 === 0 ? 1 : -1;
      const radOut = burst * 0.60 + ripple * 0.016;
      arch.position.set(Math.cos(a) * radOut, burst * 0.72, Math.sin(a) * radOut);
      arch.rotation.set(
        burst * 0.16 * dir,
        -a + burst * 0.36 * dir,
        -burst * 0.36,
      );
      arch.scale.setScalar(lerp(1.0, 0.54, burst));
    }
  }

  // Sundered-Moon Apex Sigil
  const apex = slot.parts.snVoidApex;
  if (apex) {
    const apexBreath = Math.sin(phaseT * 2.6) * 0.008;
    apex.position.set(0, 1.915 + apexBreath + burst * 0.48, 0);
    apex.rotation.set(burst * 0.38, -phaseT * 0.72 + burst * 2.4, burst * 0.42);
    const apexScale = (1.0 + ripple * 0.08) * lerp(1.0, 0.40, burst);
    apex.scale.setScalar(apexScale);
  }

  // 4 Floating Curved Eclipse-Crescent Shield Plates
  const plates = slot.partLists.snEclipsePlates;
  if (plates) {
    const deployFactor = ph.phase === 'deploying'
      ? clamp(lerp(0.95, 1.0, ph.deploy), 0.95, 1.02)
      : 1.0;
    for (let i = 0; i < plates.length; i++) {
      const cfg = SN_VOID_PLATE_CFGS[i];
      const plate = plates[i];
      const dir = i % 2 === 0 ? 1 : -1;
      const ang = cfg.angle + phaseT * cfg.speed + deployInv * 0.75;
      const breathR = Math.sin(phaseT * 2.6 + cfg.phase) * 0.012;
      const r = cfg.r * deployFactor + breathR + ripple * 0.022 + burst * 0.76;
      const y = cfg.y + Math.sin(phaseT * 2.2 + cfg.phase) * 0.032 + burst * 0.20 * dir;
      plate.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      plate.rotation.set(
        ripple * 0.06 * dir + burst * 0.52 * dir,
        -ang + burst * 0.85 * dir,
        -ripple * 0.08 - burst * 0.94,
      );
      const pScale = (ph.phase === 'deploying' ? clamp(lerp(0.42, 1.0, ph.deploy), 0.38, 1.06) : 1.0)
        * lerp(1.0, 0.44, burst);
      plate.scale.setScalar(pScale);
    }
  }

  // 8 Orbiting Angular Void-Sigil Chevrons on twin tilted rings
  const chevrons = slot.partLists.snVoidChevrons;
  if (chevrons) {
    const deployRad = ph.phase === 'deploying' ? clamp(lerp(0.92, 1.0, ph.deploy), 0.92, 1.02) : 1.0;
    for (let i = 0; i < chevrons.length; i++) {
      const cfg = SN_VOID_CHEVRON_CFGS[i];
      const chev = chevrons[i];
      const ang = cfg.angle + phaseT * cfg.speed * cfg.dir - deployInv * 1.15 * cfg.dir;
      const r = cfg.r * deployRad + ripple * 0.020 + burst * 0.84;
      const tiltY = Math.sin(ang) * 0.055 * cfg.dir;
      const y = clamp(cfg.y + tiltY, 0.54, 1.46) + burst * (cfg.dir > 0 ? 0.36 : -0.18);
      chev.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      chev.rotation.set(
        (phaseT * 1.1 * cfg.dir + ripple * 0.95) * 0.35 + burst * 2.6 * cfg.dir,
        -ang + burst * 1.9 * cfg.dir,
        0.16 * cfg.dir + burst * 2.1,
      );
      const cScale = (ph.phase === 'deploying' ? clamp(lerp(0.35, 1.0, ph.deploy), 0.32, 1.08) : 1.0)
        * lerp(1.0, 0.22, burst);
      chev.scale.setScalar(cScale);
    }
  }
}

// ============================================================================
// 5. Pooled Zero-Allocation GuardianShieldVfxView (16 Slots: 4 x 4 Kinds)
// ============================================================================

export class GuardianShieldVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: GuardianShieldSlot[] = [];
  private readonly slotsByKind: Record<GuardianShieldKind, GuardianShieldSlot[]> = {
    solar_aegis_dome: [],
    frost_bastion_shell: [],
    storm_deflect_lattice: [],
    nightlord_eclipse_ward: [],
  };
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private elapsed = 0;
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'guardian_shield_vfx_root';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };

    let nextId = 0;
    for (let k = 0; k < GUARDIAN_SHIELD_KINDS.length; k++) {
      const kind = GUARDIAN_SHIELD_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind)!;

      for (let p = 0; p < POOL_PER_KIND; p++) {
        const root = new THREE.Group();
        root.name = `guardian_shield_${kind}_${p}`;
        root.visible = false;

        const groundLayer = new THREE.Group();
        groundLayer.name = `${kind}_ground_layer`;
        const membraneLayer = new THREE.Group();
        membraneLayer.name = `${kind}_membrane_layer`;
        const cageLayer = new THREE.Group();
        cageLayer.name = `${kind}_cage_layer`;
        const orbitLayer = new THREE.Group();
        orbitLayer.name = `${kind}_orbit_layer`;
        root.add(groundLayer, membraneLayer, cageLayer, orbitLayer);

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
        setShieldHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]);

        const secondaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setShieldHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]);

        const darkCoreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });

        const membraneMat = createShieldFresnelMaterial(spec);

        this.ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, membraneMat);

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: GuardianShieldBuildCtx = {
          kind,
          spec,
          root,
          groundLayer,
          membraneLayer,
          cageLayer,
          orbitLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          membraneMat,
          trackGeo,
          parts,
          partLists,
        };

        switch (kind) {
          case 'solar_aegis_dome': buildSolarAegisSlot(ctx); break;
          case 'frost_bastion_shell': buildFrostBastionSlot(ctx); break;
          case 'storm_deflect_lattice': buildStormDeflectSlot(ctx); break;
          case 'nightlord_eclipse_ward': buildNightlordEclipseSlot(ctx); break;
        }

        // Deterministic painter's order across concentric shells:
        // ground (6..16) -> translucent Fresnel membrane (20) -> sculpted cage (40) -> outer orbit (55)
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
            o.renderOrder = Math.max(4, Math.min(18, Math.round(effY * 1000)));
          }
        });
        membraneLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) o.renderOrder = 22;
        });
        cageLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = (o.material === primaryMat || o.material === secondaryMat) ? 44 : 38;
          }
        });
        orbitLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = (o.material === primaryMat || o.material === secondaryMat) ? 58 : 52;
          }
        });

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: GuardianShieldSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          groundLayer,
          membraneLayer,
          cageLayer,
          orbitLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          membraneMat,
          parts,
          partLists,
          active: false,
          key: null,
          syncStamp: 0,
          spawnOrder: 0,
          phase: 'deploying',
          phaseAge: 0,
          radius: spec.defaultRadius,
          height: spec.defaultHeight,
          yaw: 0,
          intensity: 1,
          phaseOffset: (nextId * 1.618) % TAU,
          rippleAge: 0,
          rippleStrength: 0,
          rippleActive: false,
          hitDir: new THREE.Vector3(0.45, 0.28, 0.85).normalize(),
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
          phaseScratch: {
            phase: 'deploying',
            deploy: 0,
            shatter: 0,
            visibility: 0,
            shellScale: 1,
            rippleU: 0,
            rippleAmp: 0,
          },
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private findSlotByKey(id: string | number): GuardianShieldSlot | null {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && (s.key === id || s.id === id)) return s;
    }
    return null;
  }

  private acquireSlot(kind: GuardianShieldKind): GuardianShieldSlot | null {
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

  private applySlotTint(slot: GuardianShieldSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveShieldColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.84 + 0.10, 0, GUARDIAN_SHIELD_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.84 + 0.10, 0, GUARDIAN_SHIELD_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.84 + 0.10, 0, GUARDIAN_SHIELD_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  /**
   * Creates or updates an active ward shield keyed by `id` at world position `(x, y, z)`.
   * Returns the internal pooled slot id (or -1 if disposed). Zero per-frame allocations.
   */
  setShield(
    id: string | number,
    kind: GuardianShieldKind,
    x: number,
    y: number,
    z: number,
    opts?: GuardianShieldSetOpts,
  ): number {
    if (this.disposed) return -1;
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
      if (!slot) return -1;
      slot.active = true;
      slot.key = id;
      slot.phase = 'deploying';
      slot.phaseAge = 0;
      slot.rippleActive = false;
      slot.rippleAge = 0;
      slot.rippleStrength = 0;
      slot.spawnOrder = ++this.spawnCounter;
      slot.root.visible = true;
    }

    const spec = slot.spec;
    slot.radius = clamp(opts?.radius ?? spec.defaultRadius, 0.55, 6.5);
    slot.height = clamp(opts?.height ?? spec.defaultHeight, 1.0, 9.0);
    slot.yaw = opts?.yaw ?? 0;
    slot.intensity = clamp(opts?.intensity ?? 1.0, 0.05, 1.0);
    this.applySlotTint(slot, opts?.colorHex);

    if (opts?.phase !== undefined) {
      slot.phase = opts.phase;
      if (opts.phaseProgress !== undefined) {
        const p = clamp(opts.phaseProgress, 0, 1);
        slot.phaseAge = opts.phase === 'deploying'
          ? p * DEPLOY_DURATION
          : opts.phase === 'shattering'
            ? p * SHATTER_DURATION
            : p;
      } else if (isNew) {
        slot.phaseAge = 0;
      }
    } else if (slot.phase === 'shattering') {
      slot.phase = 'deploying';
      slot.phaseAge = 0;
    }

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, this.elapsed);
    return slot.id;
  }

  /**
   * Transitions an active ward shield into its dramatic fracture-shatter & dissolve phase.
   */
  shatterShield(id: string | number): boolean {
    if (this.disposed) return false;
    const slot = this.findSlotByKey(id);
    if (!slot) return false;
    if (slot.phase !== 'shattering') {
      slot.phase = 'shattering';
      slot.phaseAge = 0;
      this.animateSlot(slot, this.elapsed);
    }
    return true;
  }

  /**
   * Fires a crisp Fresnel hit-ripple wave & structural recoil across an active ward shield.
   * Accepts a slot id or string/number shield key, optional local/world hit direction, and strength.
   */
  triggerRipple(
    idOrSlot: string | number,
    hitDirOrX?: THREE.Vector3 | readonly [number, number, number] | number,
    hitY?: number,
    hitZ?: number,
    strength = 1.0,
  ): boolean {
    if (this.disposed) return false;
    const slot = this.findSlotByKey(idOrSlot);
    if (!slot || !slot.active) return false;

    if (hitDirOrX instanceof THREE.Vector3) {
      slot.hitDir.copy(hitDirOrX);
    } else if (Array.isArray(hitDirOrX) && hitDirOrX.length >= 3) {
      slot.hitDir.set(hitDirOrX[0], hitDirOrX[1], hitDirOrX[2]);
    } else if (typeof hitDirOrX === 'number' && typeof hitY === 'number' && typeof hitZ === 'number') {
      slot.hitDir.set(hitDirOrX, hitY, hitZ);
    } else {
      const a = this.elapsed * 1.7 + slot.phaseOffset;
      slot.hitDir.set(Math.cos(a) * 0.82, 0.28, Math.sin(a) * 0.82);
    }
    if (slot.hitDir.lengthSq() < 1e-5) {
      slot.hitDir.set(0.45, 0.28, 0.85);
    }
    slot.hitDir.normalize();

    slot.rippleActive = true;
    slot.rippleAge = 0;
    slot.rippleStrength = clamp(strength, 0.15, 1.0);
    this.animateSlot(slot, this.elapsed);
    return true;
  }

  /**
   * Zero-allocation continuous synchronization of active ward shields.
   * Unseen shields automatically transition into fracture shatter before returning to the 16-slot pool.
   */
  syncShields(
    entries: readonly GuardianShieldEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      this.setShield(entry.id, entry.kind, entry.x, entry.y, entry.z, {
        radius: entry.radius,
        height: entry.height,
        yaw: entry.yaw,
        intensity: entry.intensity,
        colorHex: entry.colorHex,
        phase: entry.phase,
        phaseProgress: entry.phaseProgress,
      });
      const slot = this.findSlotByKey(entry.id);
      if (!slot) continue;
      slot.syncStamp = stamp;
      if (entry.hitDir && entry.hitDir.length >= 3) {
        slot.hitDir.set(entry.hitDir[0], entry.hitDir[1], entry.hitDir[2]);
        if (slot.hitDir.lengthSq() > 1e-5) slot.hitDir.normalize();
      }
      if (entry.rippleProgress !== undefined || entry.rippleStrength !== undefined) {
        const str = clamp(entry.rippleStrength ?? (entry.rippleProgress !== undefined ? 1.0 : 0), 0, 1);
        slot.rippleActive = str > 0.01;
        slot.rippleStrength = str;
        slot.rippleAge = clamp(entry.rippleProgress ?? 0, 0, 1) * RIPPLE_DURATION;
      }
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.syncStamp !== stamp && slot.phase !== 'shattering') {
        slot.phase = 'shattering';
        slot.phaseAge = 0;
      }
    }

    this.advanceSlots(step);
  }

  /** Advances all active ward shields by `dt` seconds with zero heap allocations. */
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
      if (slot.phase === 'deploying' && slot.phaseAge >= DEPLOY_DURATION) {
        slot.phase = 'active';
        slot.phaseAge = 0;
      } else if (slot.phase === 'shattering' && slot.phaseAge >= SHATTER_DURATION) {
        slot.active = false;
        slot.key = null;
        slot.rippleActive = false;
        slot.root.visible = false;
        continue;
      }

      if (slot.rippleActive) {
        slot.rippleAge += step;
        if (slot.rippleAge >= RIPPLE_DURATION) {
          slot.rippleActive = false;
          slot.rippleAge = 0;
          slot.rippleStrength = 0;
        }
      }

      this.animateSlot(slot, this.elapsed);
    }
  }

  private animateSlot(slot: GuardianShieldSlot, t: number): void {
    const ph = evaluateShieldPhase(slot);
    const r = slot.radius;
    const hScale = slot.height / 2.0;

    // Update shared translucent Fresnel membrane uniforms (strictly <= 1.76 HDR)
    const u = slot.membraneMat.uniforms;
    u.uTime.value = t + slot.phaseOffset;
    u.uOpacity.value = ph.visibility;
    u.uRippleProgress.value = ph.rippleU;
    u.uRippleStrength.value = ph.rippleAmp;
    u.uShatter.value = ph.shatter;
    (u.uHitDir.value as THREE.Vector3).copy(slot.hitDir);
    setShieldHDR(
      u.uRimColor.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      1.72,
    );
    setShieldHDR(
      u.uRippleColor.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      1.75,
    );

    // Master radial/vertical scaling per concentric layer while preserving clean floor grounding
    const shellR = r * ph.shellScale;
    const shellH = hScale * (ph.phase === 'deploying'
      ? clamp(lerp(0.35, 1.0, ph.deploy), 0.30, 1.10)
      : ph.phase === 'shattering'
        ? lerp(1.0, 1.08, easeOutExpo(ph.shatter))
        : 1.0);
    slot.membraneLayer.scale.set(shellR, shellH, shellR);
    slot.cageLayer.scale.set(shellR, shellH, shellR);
    slot.orbitLayer.scale.set(r, hScale, r);
    const groundR = r * (ph.phase === 'deploying'
      ? lerp(0.45, 1.02, ph.deploy)
      : ph.phase === 'shattering'
        ? lerp(1.0, 0.84, ph.shatter)
        : 1.0);
    slot.groundLayer.scale.set(groundR, 1.0, groundR);

    switch (slot.kind) {
      case 'solar_aegis_dome': animateSolarAegis(slot, ph, t); break;
      case 'frost_bastion_shell': animateFrostBastion(slot, ph, t); break;
      case 'storm_deflect_lattice': animateStormDeflect(slot, ph, t); break;
      case 'nightlord_eclipse_ward': animateNightlordEclipse(slot, ph, t); break;
    }
  }

  /** Returns the count of currently active ward shield slots (0..16). */
  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) n++;
    }
    return n;
  }

  /** Immediately hides and returns all 16 pooled ward slots to inactive state. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.key = null;
      s.syncStamp = 0;
      s.phase = 'deploying';
      s.phaseAge = 0;
      s.rippleActive = false;
      s.rippleAge = 0;
      s.rippleStrength = 0;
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
