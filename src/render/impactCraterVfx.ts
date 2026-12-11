// Pooled, Zero-Allocation Sculpted 3D Elemental Impact Craters & Ground-Shatter Combat VFX.
// Covers 4 heavy boss/hero slam & shatter ground-impact archetypes with true 3-phase choreography:
//   explosive eruption snap + overshoot (0..0.14) -> lingering smolder / floating debris settle (0.14..0.72)
//   -> graceful sink & fade-out (0.72..1.00)
// and strictly staggered ground layering (`y >= 0.006`, spaced >= 0.003) + flush rim contact (`minY >= 0.002`):
//   1. `molten_caldera_slam`    — Upheaved volcanic basalt rim wedges around a branching ember-magma fracture
//                                 chasm, glowing radial shockwave ring (<= 1.75 HDR), and rising ember sparks
//   2. `glacial_shatter_burst`  — Sculpted crystalline frost-ice spire petals erupting around a faceted
//                                 sapphire-cyan star-fracture seal with orbiting ice splinters
//   3. `tempest_thunder_crater` — Scorched storm-slate crater rim with jagged cobalt-gold lightning fissure
//                                 veins, vertical arcing thunderbolts, and expanding plasma shock-ring
//   4. `nightlord_void_fissure` — Fractured obsidian-amethyst abyssal scar with dark-core eclipse chasm,
//                                 levitating beveled obsidian debris shards (zero clipping), & violet-gold rift flames
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (faceted basalt wedges, jagged ice spire petals, irregular boulders,
//     branching chasm cracks, arcing thunderbolt ribbons, flame tongues, staggered shock rings)
//   - Strictly THREE.NormalBlending on every single material (zero bloom blowout)
//   - Strictly clamped HDR <= 1.80 (`IMPACT_CRATER_MAX_HDR = 1.8`) with chromatic anti-whiteout palettes
//   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)), attenuated horizontal rim
//     (1 - ny * ny * 0.85), and <= 0.90 vertex channel clamp (zero chalky stone blowout!)
//   - Zero per-frame allocations (pre-allocated 16-slot pool, 4 slots per crater kind).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type ImpactCraterKind =
  | 'molten_caldera_slam'
  | 'glacial_shatter_burst'
  | 'tempest_thunder_crater'
  | 'nightlord_void_fissure';

export const IMPACT_CRATER_KINDS: readonly ImpactCraterKind[] = [
  'molten_caldera_slam',
  'glacial_shatter_burst',
  'tempest_thunder_crater',
  'nightlord_void_fissure',
];

export const IMPACT_CRATER_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const SYNC_ERUPT_DURATION = 0.42;
const SYNC_SINK_DURATION = 0.48;

export interface ImpactCraterSpec {
  readonly key: ImpactCraterKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultRadius: number;
  readonly defaultDuration: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.80 so ACES never clips pixels to white)
export const IMPACT_CRATER_SPECS: readonly ImpactCraterSpec[] = [
  {
    key: 'molten_caldera_slam',
    label: 'Molten Caldera Slam',
    subtitle: 'Basalt Rim Wedges, Branching Magma Chasm & Rising Embers',
    defaultRadius: 2.15,
    defaultDuration: 3.2,
    primaryHdr: [1.58, 0.56, 0.12],
    secondaryHdr: [1.56, 1.02, 0.18],
    darkCoreRgb: [0.06, 0.025, 0.02],
  },
  {
    key: 'glacial_shatter_burst',
    label: 'Glacial Shatter Burst',
    subtitle: 'Crystalline Frost Spire Petals, Star-Fracture & Ice Splinters',
    defaultRadius: 2.15,
    defaultDuration: 3.2,
    primaryHdr: [0.10, 0.52, 1.55],
    secondaryHdr: [0.36, 1.48, 1.66],
    darkCoreRgb: [0.025, 0.045, 0.11],
  },
  {
    key: 'tempest_thunder_crater',
    label: 'Tempest Thunder Crater',
    subtitle: 'Storm-Slate Rim, Cobalt-Gold Fissures & Vertical Thunderbolts',
    defaultRadius: 2.20,
    defaultDuration: 3.0,
    primaryHdr: [0.20, 0.90, 1.62],
    secondaryHdr: [1.48, 1.04, 0.20],
    darkCoreRgb: [0.035, 0.045, 0.095],
  },
  {
    key: 'nightlord_void_fissure',
    label: 'Nightlord Void Fissure',
    subtitle: 'Obsidian Eclipse Chasm, Levitating Shards & Violet-Gold Rift Flames',
    defaultRadius: 2.25,
    defaultDuration: 3.4,
    primaryHdr: [0.92, 0.22, 1.64],
    secondaryHdr: [1.48, 0.94, 0.20],
    darkCoreRgb: [0.025, 0.012, 0.055],
  },
];

const SPEC_BY_KIND = new Map<ImpactCraterKind, ImpactCraterSpec>(
  IMPACT_CRATER_SPECS.map((s) => [s.key, s]),
);

export interface ImpactCraterSpawnOpts {
  readonly radius?: number;
  readonly yaw?: number;
  readonly duration?: number;
  readonly colorHex?: number;
}

export interface ImpactCraterEntry {
  readonly id: string | number;
  readonly kind: ImpactCraterKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Attenuated Rim + <= 0.90 Clamp) & Crater Helpers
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

/** Strictly clamps every HDR channel to <= IMPACT_CRATER_MAX_HDR (1.80). */
function setCraterHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = IMPACT_CRATER_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, IMPACT_CRATER_MAX_HDR));
}

function resolveCraterColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, IMPACT_CRATER_MAX_HDR),
      clamp(fallback[1], 0, IMPACT_CRATER_MAX_HDR),
      clamp(fallback[2], 0, IMPACT_CRATER_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.64 / peak, 2.2);
  return [
    clamp(lin[0] * boost, 0, IMPACT_CRATER_MAX_HDR),
    clamp(lin[1] * boost, 0, IMPACT_CRATER_MAX_HDR),
    clamp(lin[2] * boost, 0, IMPACT_CRATER_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * with explicit horizontal top-cap attenuation (`1 - ny * ny * 0.85`), sRGB-to-linear decoding
 * (`Math.pow(c, 2.2)`), and strict `<= 0.90` vertex channel clamping so stone/ice shards NEVER
 * blow out chalky white under ACES Filmic Tone Mapping.
 */
function bakeCraterSculptedGeo(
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
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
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

  const lx = 0.38;
  const ly = 0.78;
  const lz = 0.48;
  const hx = 0.24;
  const hy = 0.70;
  const hz = 0.66;
  const aoStrength = opts.aoStrength ?? 0.26;
  const rimPower = opts.rimPower ?? 1.95;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.34;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.55;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.28 + 0.66 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.48);
    // Explicit horizontal top-cap rim attenuation (1 - ny * ny * 0.85)
    const rimAtten = 1 - ny * ny * 0.85;
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 12) * metallicSpec * rimAtten;
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * rimAtten;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.26 + base[0]), 0, 0.90);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.26 + base[1]), 0, 0.90);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.26 + base[2]), 0, 0.90);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with <= 0.90 clamped linear vertex shading. */
function buildCraterLoftGeo(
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
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.36,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeCraterSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.36,
  });
}

/**
 * Builds a grounded polygonal chasm / scorch floor disc in XZ strictly at `yBase >= 0.006`
 * with optional jagged perimeter modulation for caldera & abyssal scar craters.
 */
function buildCraterDiscXZGeo(
  radius: number,
  yBase: number,
  sides = 18,
  opts: {
    jagFreq?: number;
    jagAmp?: number;
    centerDip?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.006, yBase);
  const jagFreq = opts.jagFreq ?? 0;
  const jagAmp = opts.jagAmp ?? 0;
  const yCenter = Math.max(0.006, y0 + (opts.centerDip ?? 0.003));
  const pos: number[] = [0, yCenter, 0];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const mod = jagFreq > 0 ? 1 + jagAmp * Math.cos(a * jagFreq + (s % 2) * 0.45) : 1;
    const r = radius * mod;
    pos.push(Math.cos(a) * r, y0, Math.sin(a) * r);
  }
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 1 + sn, 1 + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeCraterSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.32,
    });
  }
  return geo;
}

/**
 * Builds a grounded beveled shockwave / crater rim ring in XZ strictly at `yBase >= 0.006`
 * (stagger overlapping rings by >= 0.004 vertically to eliminate any floor/ring z-fighting!).
 */
function buildCraterRingXZGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  height: number,
  sides = 32,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    ridgeBias?: number;
    angleStart?: number;
    angleEnd?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.006, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const ridgeBias = opts.ridgeBias ?? 0.50;
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const closed = opts.angleStart === undefined && opts.angleEnd === undefined;
  const a0 = opts.angleStart ?? 0;
  const a1 = opts.angleEnd ?? TAU;
  const ringVerts = closed ? sides : sides + 1;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < ringVerts; s++) {
    const u = s / sides;
    const a = lerp(a0, a1, u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = Math.max(0.01, innerR * lerp(1, mod, 0.45));
    const ro = Math.max(ri + 0.008, outerR * mod);
    const rm = lerp(ri, ro, ridgeBias);

    pos.push(
      ca * ri, y0, sa * ri,
      ca * rm, yTop, sa * rm,
      ca * ro, y0, sa * ro,
      ca * rm, y0 + height * 0.14, sa * rm,
    );
    uvs.push(
      0.0, u,
      ridgeBias, u,
      1.0, u,
      ridgeBias, u,
    );
  }

  for (let s = 0; s < sides; s++) {
    const sn = closed ? (s + 1) % sides : s + 1;
    const a = s * 4;
    const b = sn * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }
  if (!closed) {
    idx.push(0, 2, 1, 0, 3, 2);
    const e = sides * 4;
    idx.push(e, e + 1, e + 2, e, e + 2, e + 3);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeCraterSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.40,
    });
  }
  return geo;
}

/**
 * Builds organic tapering radial fissure fracture veins in XZ (`y >= yBase >= 0.008`)
 * with 5-point beveled chasm cross-sections (dark outer char/obsidian margins cradling
 * a blazing inner core ridge), graceful needle-tip termination, staggered forked spurs,
 * and smooth `(across, along)` UV coordinates for dark-core + HDR-spine fissure shading.
 */
function buildCraterFissureBranchesGeo(
  branchCount: number,
  innerR: number,
  outerR: number,
  halfWidth: number,
  yBase: number,
  height: number,
  opts: {
    zigAmp?: number;
    angleOffset?: number;
    withForks?: boolean;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const hMax = Math.max(0.004, height);
  const zigAmp = opts.zigAmp ?? 0.12;
  const aOff = opts.angleOffset ?? 0;
  const withForks = opts.withForks ?? true;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  /** Emits a multi-segment tapered crack polyline ending in a razor needle apex. */
  const pushTaperedCrack = (
    pts: readonly [number, number][],
    rootHalfWidth: number,
    heightScale: number,
    alongStart: number,
  ): void => {
    const nPts = pts.length;
    if (nPts < 2) return;
    const baseVertex = pos.length / 3;
    const sliceCount = nPts - 1; // last point is needle apex

    for (let k = 0; k < sliceCount; k++) {
      const tLocal = k / (nPts - 1);
      const tAlong = lerp(alongStart, 1.0, tLocal);
      const [px, pz] = pts[k];
      const [nxPt, nzPt] = pts[Math.min(nPts - 1, k + 1)];
      const [prx, prz] = pts[Math.max(0, k - 1)];
      const tx = nxPt - prx;
      const tz = nzPt - prz;
      const tLen = Math.hypot(tx, tz) || 1;
      const perpX = -tz / tLen;
      const perpZ = tx / tLen;

      const taper = Math.pow(Math.max(0.02, 1.0 - tLocal), 1.32);
      const hwOuter = Math.max(0.003, rootHalfWidth * taper);
      const hwInner = hwOuter * 0.44;
      const yCrest = y0 + hMax * heightScale * (0.28 + 0.72 * Math.pow(1.0 - tLocal, 0.65));
      const yBevel = y0 + (yCrest - y0) * 0.56;

      // 5-vertex beveled profile: dark outer left -> bevel left -> hot crest -> bevel right -> dark outer right
      pos.push(
        px + perpX * hwOuter, y0, pz + perpZ * hwOuter,
        px + perpX * hwInner, yBevel, pz + perpZ * hwInner,
        px, yCrest, pz,
        px - perpX * hwInner, yBevel, pz - perpZ * hwInner,
        px - perpX * hwOuter, y0, pz - perpZ * hwOuter,
      );
      uvs.push(
        0.0, tAlong,
        0.48, tAlong,
        1.0, tAlong,
        0.48, tAlong,
        0.0, tAlong,
      );
    }

    // Needle apex point
    const [endX, endZ] = pts[nPts - 1];
    const apexIdx = pos.length / 3;
    pos.push(endX, y0 + 0.002, endZ);
    uvs.push(0.55, 1.0);

    // Connect consecutive 5-vertex slices (4 bevel strips = 8 tris per segment)
    for (let k = 0; k < sliceCount - 1; k++) {
      const a = baseVertex + k * 5;
      const b = baseVertex + (k + 1) * 5;
      for (let s = 0; s < 4; s++) {
        idx.push(a + s, a + s + 1, b + s, a + s + 1, b + s + 1, b + s);
      }
    }

    // Taper final slice smoothly to sharp needle apex (4 tris)
    const lastSlice = baseVertex + (sliceCount - 1) * 5;
    for (let s = 0; s < 4; s++) {
      idx.push(lastSlice + s, lastSlice + s + 1, apexIdx);
    }

    // Root cap (3 tris)
    idx.push(
      baseVertex + 0, baseVertex + 4, baseVertex + 1,
      baseVertex + 1, baseVertex + 4, baseVertex + 3,
      baseVertex + 1, baseVertex + 3, baseVertex + 2,
    );
  };

  const mainSegs = 6;
  const spanR = outerR - innerR;
  for (let i = 0; i < branchCount; i++) {
    const baseA = aOff + (i / branchCount) * TAU;
    const ca = Math.cos(baseA);
    const sa = Math.sin(baseA);
    const px = -sa;
    const pz = ca;
    const sign = i % 2 === 0 ? 1 : -1;

    const mainPts: [number, number][] = [];
    for (let k = 0; k <= mainSegs; k++) {
      const u = k / mainSegs;
      const rad = lerp(innerR, outerR, u);
      const env = Math.sin(u * Math.PI);
      const meander = (
        Math.sin(u * Math.PI * 2.15 + i * 1.3) * 0.72
        + Math.cos(u * Math.PI * 3.6 + i * 2.1) * 0.28
      ) * zigAmp * env * sign;
      mainPts.push([ca * rad + px * meander, sa * rad + pz * meander]);
    }
    pushTaperedCrack(mainPts, halfWidth * 1.18, 1.0, 0.0);

    if (withForks) {
      // Primary fork launching from segment 2 (~33% radius)
      const f1Root = mainPts[2];
      const f1Angle = baseA + sign * 0.40;
      const f1Ca = Math.cos(f1Angle);
      const f1Sa = Math.sin(f1Angle);
      const f1Len = spanR * 0.44;
      const f1Pts: [number, number][] = [f1Root];
      for (let k = 1; k <= 3; k++) {
        const u = k / 3;
        const jitter = Math.sin(u * Math.PI * 1.8 + i) * zigAmp * 0.28 * Math.sin(u * Math.PI) * -sign;
        f1Pts.push([
          f1Root[0] + f1Ca * f1Len * u - f1Sa * jitter,
          f1Root[1] + f1Sa * f1Len * u + f1Ca * jitter,
        ]);
      }
      pushTaperedCrack(f1Pts, halfWidth * 0.62, 0.78, 0.34);

      // Secondary opposite spur launching from segment 3 (~50% radius)
      const f2Root = mainPts[3];
      const f2Angle = baseA - sign * 0.36;
      const f2Ca = Math.cos(f2Angle);
      const f2Sa = Math.sin(f2Angle);
      const f2Len = spanR * 0.30;
      const f2Pts: [number, number][] = [
        f2Root,
        [
          f2Root[0] + f2Ca * f2Len * 0.52 + f2Sa * zigAmp * 0.14 * sign,
          f2Root[1] + f2Sa * f2Len * 0.52 - f2Ca * zigAmp * 0.14 * sign,
        ],
        [
          f2Root[0] + f2Ca * f2Len,
          f2Root[1] + f2Sa * f2Len,
        ],
      ];
      pushTaperedCrack(f2Pts, halfWidth * 0.44, 0.64, 0.52);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeCraterSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: opts.shade.metallicSpec ?? 0.40,
    });
  }
  return geo;
}

/**
 * Builds a ground-hinged multi-tiered chiseled upheaved basalt/ice/obsidian rim cluster
 * (`>= 62` tris core, `96` tris with integrated asymmetric flank shoulder crag) rooted flush
 * at `y = 0.004` with all base vertices strictly `z <= 0`, leaning outward along `+Z` so
 * positive X-hinge tilt never pushes any vertex below floor `y = 0`!
 */
function buildCraterRimWedgeGeo(
  width: number,
  height: number,
  depth: number,
  leanOutZ: number,
  opts: {
    skewX?: number;
    crestSharpness?: number;
    includeShoulder?: boolean;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const sk = opts.skewX ?? 0;
  const sharp = opts.crestSharpness ?? 0.32;
  const includeShoulder = opts.includeShoulder ?? true;
  const yBase = 0.004;

  const pos: number[] = [];
  const idx: number[] = [];

  // 8-point faceted octagonal cross-section (clockwise from +Y so side quads face outward)
  // uX in [-1..1] scales by hw, uZ in [-1..0] scales by depth (base ring strictly z <= 0!)
  const profX = [0.96, 0.52, -0.52, -0.96, -0.88, -0.34, 0.34, 0.88];
  const profZ = [-0.16, 0.00, 0.00, -0.16, -0.78, -1.00, -1.00, -0.78];

  const ringSpecs = [
    // Ring 0: ground-rooted flared basalt/crystal skirt (strictly y = 0.004, z <= 0)
    { yFrac: 0.00, wMul: 1.00, dMul: 1.00, leanFrac: 0.00, skFrac: 0.00, stepJit: 0.00 },
    // Ring 1: lower stepped fracture ledge / bevel plinth
    { yFrac: 0.25, wMul: 0.90, dMul: 0.86, leanFrac: 0.21, skFrac: 0.20, stepJit: 0.035 },
    // Ring 2: proud mid-body faceted shoulder & cleavage waist
    { yFrac: 0.54, wMul: 0.78, dMul: 0.66, leanFrac: 0.49, skFrac: 0.50, stepJit: 0.045 },
    // Ring 3: upper tapered chiseled crown collar with tooth steps
    { yFrac: 0.80, wMul: 0.46 + sharp * 0.48, dMul: 0.36, leanFrac: 0.78, skFrac: 0.82, stepJit: 0.055 },
  ];

  const sides = 8;
  const asymSign = sk >= 0 ? 1 : -1;
  for (let r = 0; r < ringSpecs.length; r++) {
    const rs = ringSpecs[r];
    for (let s = 0; s < sides; s++) {
      const asym = r === 0 ? 1.0 : (1.0 + ((s % 2 === 0 ? 1 : -1) * 0.05 + (profX[s] * asymSign > 0 ? 0.05 : -0.04)));
      const vx = profX[s] * hw * rs.wMul * asym + sk * rs.skFrac;
      const vz = profZ[s] * depth * rs.dMul + leanOutZ * rs.leanFrac;
      const yStep = r === 0
        ? 0
        : (s === 0 || s === 3 ? 0.85 : s === 5 || s === 6 ? -0.65 : 0.25) * rs.stepJit * height * (s < 4 ? 1 : 0.7);
      const vy = r === 0 ? yBase : Math.max(yBase + 0.02, yBase + height * rs.yFrac + yStep);
      pos.push(vx, vy, vz);
    }
  }

  // Main jagged crown apex (lifted slightly asymmetrically along skewX)
  const apexIdx = pos.length / 3;
  pos.push(
    sk + hw * sharp * 0.24 * asymSign,
    yBase + height,
    leanOutZ - depth * 0.12,
  );
  // Base center for grounded bottom cap
  const baseCenterIdx = pos.length / 3;
  pos.push(0, yBase, -depth * 0.50);

  // Main body side quads (3 * 8 * 2 = 48 tris)
  for (let r = 0; r < ringSpecs.length - 1; r++) {
    const a = r * sides;
    const b = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }
  // Crown cap fan (8 tris)
  const topRing = (ringSpecs.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(apexIdx, topRing + sn, topRing + s);
  }
  // Base cap fan (8 tris)
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(baseCenterIdx, s, sn);
  }

  // Integrated asymmetric flank shoulder crag (3 rings x 6 sides = 36 extra tris -> 100 tris total!)
  if (includeShoulder) {
    const shSide = -asymSign; // balance main wedge skew on opposite flank
    const shW = hw * 0.50;
    const shH = height * 0.48;
    const shD = depth * 0.72;
    const shX0 = shSide * hw * 0.62;
    const shZ0 = -depth * 0.10; // keeps entire sub-spur base strictly z <= -0.10*depth <= 0!
    const shLeanZ = leanOutZ * 0.36;
    const shLeanX = shSide * hw * 0.24;

    const shProfX = [1.00, 0.46, -0.46, -1.00, -0.52, 0.52];
    const shProfZ = [-0.22, 0.00, 0.00, -0.22, -1.00, -1.00];
    const shSides = 6;
    const shBaseV = pos.length / 3;
    const shRings = [
      { yF: 0.00, wM: 1.00, dM: 1.00, lF: 0.00 },
      { yF: 0.46, wM: 0.80, dM: 0.76, lF: 0.44 },
      { yF: 0.82, wM: 0.46, dM: 0.42, lF: 0.80 },
    ];
    for (let r = 0; r < shRings.length; r++) {
      const sr = shRings[r];
      for (let s = 0; s < shSides; s++) {
        const vx = shX0 + shProfX[s] * shW * sr.wM + shLeanX * sr.lF;
        const vz = shZ0 + shProfZ[s] * shD * sr.dM + shLeanZ * sr.lF;
        const vy = r === 0 ? yBase : yBase + shH * sr.yF + (s % 2 === 0 ? 0.015 : -0.01) * shH;
        pos.push(vx, vy, vz);
      }
    }
    const shApex = pos.length / 3;
    pos.push(shX0 + shLeanX * 1.08, yBase + shH, shZ0 - shD * 0.20 + shLeanZ);
    const shBotC = pos.length / 3;
    pos.push(shX0, yBase, shZ0 - shD * 0.48);

    for (let r = 0; r < shRings.length - 1; r++) {
      const a = shBaseV + r * shSides;
      const b = shBaseV + (r + 1) * shSides;
      for (let s = 0; s < shSides; s++) {
        const sn = (s + 1) % shSides;
        idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
      }
    }
    const shTopRing = shBaseV + (shRings.length - 1) * shSides;
    for (let s = 0; s < shSides; s++) {
      const sn = (s + 1) % shSides;
      idx.push(shApex, shTopRing + sn, shTopRing + s);
      idx.push(shBotC, shBaseV + s, shBaseV + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeCraterSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.28,
      metallicSpec: opts.shade.metallicSpec ?? 0.38,
    });
  }
  return geo;
}

/**
 * Builds an irregular multi-faceted chiseled obsidian/basalt/ice debris boulder (36 tris,
 * 3 beveled latitude rings x 6 sides) normalized to bounding radius `~radius`.
 */
function buildCraterShardBoulderGeo(
  radius: number,
  seed: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const sides = 6;
  const r = radius;
  const pos: number[] = [];
  const idx: number[] = [];

  const s1 = Math.sin(seed * 12.7) * 0.16;
  const s2 = Math.cos(seed * 19.3) * 0.14;
  const s3 = Math.sin(seed * 7.1 + 1.4) * 0.14;

  // 0: chiseled top apex
  pos.push(s1 * r * 0.6, r * (0.94 + s2 * 0.12), s3 * r * 0.6);

  // 3 sculpted latitude tiers (upper bevel shoulder, equatorial cleavage band, lower keel shoulder)
  const tiers = [
    { yBase: 0.54, radMul: 0.66, twist: 0.18 },
    { yBase: 0.04, radMul: 0.94, twist: 0.00 },
    { yBase: -0.48, radMul: 0.64, twist: -0.22 },
  ];
  for (let ti = 0; ti < tiers.length; ti++) {
    const tr = tiers[ti];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + tr.twist;
      const hash = Math.sin(seed * 9.1 + s * 2.7 + ti * 4.3);
      const hashY = Math.cos(seed * 5.7 + s * 3.1 + ti * 2.9);
      const rad = r * tr.radMul * (0.90 + 0.16 * hash);
      const vy = r * (tr.yBase + 0.09 * hashY);
      pos.push(Math.cos(a) * rad, vy, Math.sin(a) * rad);
    }
  }

  // Bottom keel apex
  const botIdx = pos.length / 3;
  pos.push(-s2 * r * 0.5, -r * (0.86 + s1 * 0.12), -s1 * r * 0.5);

  // Top cap (6 tris, outward normal)
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 1 + sn, 1 + s);
  }
  // 2 side bands between the 3 tiers (2 * 6 * 2 = 24 tris)
  for (let ti = 0; ti < tiers.length - 1; ti++) {
    const a = 1 + ti * sides;
    const b = 1 + (ti + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(a + s, a + sn, b + s, a + sn, b + sn, b + s);
    }
  }
  // Bottom cap (6 tris, outward normal)
  const lastTier = 1 + (tiers.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botIdx, lastTier + s, lastTier + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeCraterSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.26,
      metallicSpec: shade.metallicSpec ?? 0.44,
    });
  }
  return geo;
}

/**
 * Builds a vertical jagged diamond-section thunderbolt / rift-flame spire rising from `yStart >= 0.015` to `yEnd`.
 */
function buildCraterArcBoltGeo(
  yStart: number,
  yEnd: number,
  jagAmp: number,
  halfThick: number,
  segs = 10,
  seed = 1,
): THREE.BufferGeometry {
  const y0 = Math.max(0.015, yStart);
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = lerp(y0, yEnd, u);
    const belly = Math.pow(Math.sin(u * Math.PI), 0.55);
    const kx = i === 0 || i === segs ? 0 : Math.sin(i * 2.7 + seed * 3.1) * jagAmp * belly;
    const kz = i === 0 || i === segs ? 0 : Math.cos(i * 3.3 + seed * 1.9) * jagAmp * 0.85 * belly;
    const ht = Math.max(0.004, halfThick * (0.24 + 0.76 * (1 - u * 0.55)));
    pos.push(
      kx + ht, y, kz,
      kx, y, kz + ht,
      kx - ht, y, kz,
      kx, y, kz - ht,
    );
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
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
 * Evaluates the canonical 3-phase impact crater combat curve for normalized lifetime u in [0..1]:
 * - Explosive Eruption Snap + Overshoot:      0.00 <= u < 0.14 (`easeOutBack`)
 * - Lingering Smolder / Floating Settle:      0.14 <= u < 0.72
 * - Graceful Sink & Fade-Out:                 0.72 <= u <= 1.00
 */
function evalCraterPhase(u: number): {
  erupt: number;
  eruptOvershoot: number;
  smolder: number;
  sink: number;
  visibility: number;
  phaseIndex: 0 | 1 | 2;
} {
  const c = clamp(u, 0, 1);
  if (c < 0.14) {
    const e = c / 0.14;
    return {
      erupt: easeOutExpo(e),
      eruptOvershoot: easeOutBack(e, 2.05),
      smolder: smoothstep(0.35, 1.0, e),
      sink: 0,
      visibility: lerp(0.50, 1.0, smoothstep(0, 0.28, e)),
      phaseIndex: 0,
    };
  }
  if (c < 0.72) {
    const m = (c - 0.14) / 0.58;
    return {
      erupt: 1.0,
      eruptOvershoot: lerp(1.06, 0.96, smoothstep(0, 0.35, m)),
      smolder: m,
      sink: 0,
      visibility: 1.0,
      phaseIndex: 1,
    };
  }
  const s = (c - 0.72) / 0.28;
  return {
    erupt: 1.0,
    eruptOvershoot: lerp(0.96, 0.22, smoothstep(0, 1, s)),
    smolder: 1.0 - smoothstep(0, 1, s),
    sink: s,
    visibility: Math.pow(Math.max(0, 1 - s), 1.45),
    phaseIndex: 2,
  };
}

/**
 * Evaluates a consistent smooth shockwave expansion & fade-out curve across `u = 0.00..0.38`
 * for all 4 crater archetypes — eliminates hard 1-frame pop-off and giant lingering rings.
 */
function evalCraterShockwave(u: number): {
  readonly shockU: number;
  readonly expand: number;
  readonly opacity: number;
  readonly visible: boolean;
} {
  const shockU = clamp(u / 0.38, 0, 1);
  const expand = easeOutExpo(shockU);
  const attack = lerp(0.74, 1.0, smoothstep(0.0, 0.09, shockU));
  const fadeOut = Math.pow(clamp(1.0 - smoothstep(0.20, 1.0, shockU), 0, 1), 1.15);
  const opacity = 0.88 * attack * fadeOut;
  return {
    shockU,
    expand,
    opacity,
    visible: opacity > 0.002,
  };
}

// ============================================================================
// 1.5. Dark-Core + HDR-Rimmed NormalBlending Shader Materials (Clamped <= 1.80)
// ============================================================================

const CRATER_UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CRATER_SHOCK_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uColor;
uniform vec3 uRimColor;
uniform float uOpacity;
uniform float uTime;
uniform float uArcFreq;
uniform float uArcSpeed;
uniform float uMaxHdr;
varying vec2 vUv;
void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float innerFade = smoothstep(0.0, 0.26, r);
  float outerFade = 1.0 - smoothstep(0.68, 1.0, r);
  float radialMask = innerFade * outerFade;
  float crest = pow(clamp(1.0 - abs(r - 0.54) * 2.45, 0.0, 1.0), 1.9);
  float ang = vUv.y * 6.2831853 * uArcFreq;
  float arcWave = 0.76 + 0.24 * sin(ang + uTime * uArcSpeed) * cos(ang * 0.5 - uTime * uArcSpeed * 0.65);
  vec3 col = mix(uCoreColor, uColor, smoothstep(0.08, 0.68, crest * arcWave));
  col = mix(col, uRimColor, smoothstep(0.54, 0.96, crest) * arcWave * 0.68);
  col = min(col, vec3(uMaxHdr));
  float alpha = radialMask * (0.24 + 0.76 * crest * arcWave) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.006) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
}
`;

const CRATER_FISSURE_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uColor;
uniform vec3 uRimColor;
uniform float uOpacity;
uniform float uTime;
uniform float uPulseSpeed;
uniform float uMaxHdr;
varying vec2 vUv;
void main() {
  float across = clamp(vUv.x, 0.0, 1.0);
  float along = clamp(vUv.y, 0.0, 1.0);
  float tipFade = 1.0 - smoothstep(0.72, 1.0, along);
  float edgeSoft = smoothstep(0.0, 0.14, across);
  float spine = smoothstep(0.30, 0.88, across);
  float hotRidge = pow(across, 2.8) * (0.35 + 0.65 * tipFade);
  float flow = 0.86 + 0.14 * sin(uTime * uPulseSpeed - along * 7.5 + across * 2.0);
  vec3 col = mix(uCoreColor, uColor * flow, spine * (0.38 + 0.62 * tipFade));
  col = mix(col, uRimColor, hotRidge * 0.52);
  col = min(col, vec3(uMaxHdr));
  float alpha = edgeSoft * (0.38 + 0.62 * tipFade) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
}
`;

const CRATER_RIFT_FLAME_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const CRATER_RIFT_FLAME_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uColor;
uniform vec3 uRimColor;
uniform float uOpacity;
uniform float uTime;
uniform float uMaxHdr;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vec3 N = normalize(vNormalV);
  vec3 V = normalize(vViewPos);
  float ndv = abs(dot(N, V));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.55);
  float h = clamp(vUv.y, 0.0, 1.0);
  float flute = clamp(vUv.x, 0.0, 1.0);
  float flicker = 0.86 + 0.14 * sin(uTime * 8.5 - h * 9.0 + flute * 4.0);
  float glowLift = smoothstep(0.14, 0.72, h);
  float rimMask = clamp(fresnel * 0.88 + flute * 0.34, 0.0, 1.0);
  float mainMix = clamp(glowLift * (0.28 + 0.72 * rimMask) + fresnel * 0.24, 0.0, 1.0);
  vec3 col = mix(uCoreColor, uColor * flicker, mainMix);
  float tipRimMask = smoothstep(0.46, 0.94, h) * smoothstep(0.28, 0.92, rimMask);
  col = mix(col, uRimColor * flicker, tipRimMask * 0.78);
  col = min(col, vec3(uMaxHdr));
  float baseFade = smoothstep(0.0, 0.14, h);
  float tipFade = 1.0 - smoothstep(0.66, 1.0, h);
  float alpha = baseFade * tipFade * (0.36 + 0.64 * max(rimMask, 1.0 - h * 0.45)) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

function createCraterShockMat(
  core: RGB,
  mainHdr: RGB,
  rimHdr: RGB,
  arcFreq: number,
  arcSpeed: number,
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: CRATER_UV_VERT,
    fragmentShader: CRATER_SHOCK_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(clamp(core[0], 0, 1), clamp(core[1], 0, 1), clamp(core[2], 0, 1)) },
      uColor: { value: new THREE.Color() },
      uRimColor: { value: new THREE.Color() },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
      uArcFreq: { value: arcFreq },
      uArcSpeed: { value: arcSpeed },
      uMaxHdr: { value: 1.72 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  setCraterHDR(mat.uniforms.uColor.value as THREE.Color, mainHdr[0], mainHdr[1], mainHdr[2], 1.70);
  setCraterHDR(mat.uniforms.uRimColor.value as THREE.Color, rimHdr[0], rimHdr[1], rimHdr[2], 1.72);
  return mat;
}

function createCraterFissureMat(
  core: RGB,
  mainHdr: RGB,
  rimHdr: RGB,
  pulseSpeed: number,
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: CRATER_UV_VERT,
    fragmentShader: CRATER_FISSURE_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(clamp(core[0], 0, 1), clamp(core[1], 0, 1), clamp(core[2], 0, 1)) },
      uColor: { value: new THREE.Color() },
      uRimColor: { value: new THREE.Color() },
      uOpacity: { value: 0.92 },
      uTime: { value: 0.0 },
      uPulseSpeed: { value: pulseSpeed },
      uMaxHdr: { value: 1.72 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  setCraterHDR(mat.uniforms.uColor.value as THREE.Color, mainHdr[0], mainHdr[1], mainHdr[2], 1.70);
  setCraterHDR(mat.uniforms.uRimColor.value as THREE.Color, rimHdr[0], rimHdr[1], rimHdr[2], 1.72);
  return mat;
}

function createCraterRiftFlameMat(
  core: RGB,
  mainHdr: RGB,
  rimHdr: RGB,
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: CRATER_RIFT_FLAME_VERT,
    fragmentShader: CRATER_RIFT_FLAME_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(clamp(core[0], 0, 1), clamp(core[1], 0, 1), clamp(core[2], 0, 1)) },
      uColor: { value: new THREE.Color() },
      uRimColor: { value: new THREE.Color() },
      uOpacity: { value: 0.90 },
      uTime: { value: 0.0 },
      uMaxHdr: { value: 1.70 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  setCraterHDR(mat.uniforms.uColor.value as THREE.Color, mainHdr[0], mainHdr[1], mainHdr[2], 1.66);
  setCraterHDR(mat.uniforms.uRimColor.value as THREE.Color, rimHdr[0], rimHdr[1], rimHdr[2], 1.68);
  return mat;
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface ImpactCraterSlot {
  readonly id: number;
  readonly kind: ImpactCraterKind;
  readonly spec: ImpactCraterSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly rimLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly shockMat: THREE.ShaderMaterial;
  readonly shockSecondaryMat: THREE.ShaderMaterial | null;
  readonly fissurePrimaryMat: THREE.ShaderMaterial;
  readonly fissureSecondaryMat: THREE.ShaderMaterial;
  readonly riftFlameMat: THREE.ShaderMaterial | null;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  mode: 'timed' | 'synced';
  syncKey: string | number | null;
  syncStamp: number;
  syncState: 'erupting' | 'smoldering' | 'sinking';
  age: number;
  duration: number;
  radius: number;
  yaw: number;
  spawnOrder: number;
  phaseOffset: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface ImpactCraterBuildCtx {
  readonly kind: ImpactCraterKind;
  readonly spec: ImpactCraterSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly rimLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly shockMat: THREE.ShaderMaterial;
  readonly shockSecondaryMat: THREE.ShaderMaterial | null;
  readonly fissurePrimaryMat: THREE.ShaderMaterial;
  readonly fissureSecondaryMat: THREE.ShaderMaterial;
  readonly riftFlameMat: THREE.ShaderMaterial | null;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted Impact Crater Builders & Animators (Spliced from B23 Artisans)
// ============================================================================

// ============================================================================
// B23 Artisan Part A: Molten Caldera Slam & Glacial Shatter Burst
// Zero-import TypeScript fragment spliced into Section 3 of impactCraterVfx.ts
// ============================================================================

interface MgWedgeCfg {
  readonly angle: number;
  readonly radiusMul: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly leanOutZ: number;
  readonly skewX: number;
  readonly crestSharpness: number;
  readonly eruptDelay: number;
  readonly maxTiltX: number;
  readonly yawJitter: number;
}

interface MgDebrisCfg {
  readonly angle: number;
  readonly radiusMul: number;
  readonly size: number;
  readonly seed: number;
  readonly yaw: number;
  readonly hopHeight: number;
  readonly eruptDelay: number;
}

interface MgEmberCfg {
  readonly angle: number;
  readonly radiusMul: number;
  readonly phase: number;
  readonly riseSpeed: number;
  readonly swirlRate: number;
  readonly baseScale: number;
  readonly useSecondary: boolean;
}

interface MgSplinterCfg {
  readonly angle: number;
  readonly orbitRadiusMul: number;
  readonly orbitHeight: number;
  readonly bobAmp: number;
  readonly orbitSpeed: number;
  readonly spinSpeedX: number;
  readonly spinSpeedY: number;
  readonly phase: number;
  readonly baseScale: number;
  readonly seed: number;
  readonly boulderFirst: boolean;
}

// 9 upheaved volcanic basalt rim wedges: alternating tall jagged spires & broad basalt slabs
const MG_MOLTEN_WEDGES: readonly MgWedgeCfg[] = [
  { angle: 0.04, radiusMul: 0.84, width: 0.52, height: 0.96, depth: 0.34, leanOutZ: 0.42, skewX: 0.06, crestSharpness: 0.24, eruptDelay: 0.00, maxTiltX: 0.18, yawJitter: 0.05 },
  { angle: 0.72, radiusMul: 0.86, width: 0.72, height: 0.64, depth: 0.40, leanOutZ: 0.30, skewX: -0.05, crestSharpness: 0.36, eruptDelay: 0.06, maxTiltX: 0.14, yawJitter: -0.06 },
  { angle: 1.42, radiusMul: 0.82, width: 0.48, height: 0.88, depth: 0.32, leanOutZ: 0.40, skewX: -0.07, crestSharpness: 0.22, eruptDelay: 0.03, maxTiltX: 0.17, yawJitter: 0.04 },
  { angle: 2.12, radiusMul: 0.87, width: 0.76, height: 0.60, depth: 0.42, leanOutZ: 0.28, skewX: 0.08, crestSharpness: 0.38, eruptDelay: 0.09, maxTiltX: 0.13, yawJitter: -0.04 },
  { angle: 2.82, radiusMul: 0.83, width: 0.54, height: 0.94, depth: 0.35, leanOutZ: 0.44, skewX: 0.05, crestSharpness: 0.25, eruptDelay: 0.02, maxTiltX: 0.18, yawJitter: 0.06 },
  { angle: 3.51, radiusMul: 0.86, width: 0.70, height: 0.66, depth: 0.38, leanOutZ: 0.31, skewX: -0.06, crestSharpness: 0.34, eruptDelay: 0.07, maxTiltX: 0.14, yawJitter: -0.05 },
  { angle: 4.21, radiusMul: 0.81, width: 0.50, height: 0.90, depth: 0.33, leanOutZ: 0.39, skewX: -0.04, crestSharpness: 0.23, eruptDelay: 0.04, maxTiltX: 0.17, yawJitter: 0.03 },
  { angle: 4.91, radiusMul: 0.87, width: 0.74, height: 0.58, depth: 0.40, leanOutZ: 0.29, skewX: 0.07, crestSharpness: 0.37, eruptDelay: 0.10, maxTiltX: 0.13, yawJitter: -0.07 },
  { angle: 5.60, radiusMul: 0.84, width: 0.56, height: 0.84, depth: 0.34, leanOutZ: 0.38, skewX: -0.05, crestSharpness: 0.26, eruptDelay: 0.05, maxTiltX: 0.16, yawJitter: 0.05 },
];

// 6 grounded outer basalt debris chunks around r ≈ 1.05..1.20
const MG_MOLTEN_DEBRIS: readonly MgDebrisCfg[] = [
  { angle: 0.36, radiusMul: 1.08, size: 0.16, seed: 1.3, yaw: 0.4, hopHeight: 0.14, eruptDelay: 0.04 },
  { angle: 1.38, radiusMul: 1.16, size: 0.13, seed: 2.7, yaw: 1.7, hopHeight: 0.18, eruptDelay: 0.08 },
  { angle: 2.46, radiusMul: 1.06, size: 0.18, seed: 4.1, yaw: 2.9, hopHeight: 0.12, eruptDelay: 0.02 },
  { angle: 3.55, radiusMul: 1.19, size: 0.14, seed: 5.5, yaw: 4.1, hopHeight: 0.16, eruptDelay: 0.07 },
  { angle: 4.62, radiusMul: 1.10, size: 0.17, seed: 6.9, yaw: 5.2, hopHeight: 0.15, eruptDelay: 0.05 },
  { angle: 5.72, radiusMul: 1.15, size: 0.13, seed: 8.3, yaw: 0.9, hopHeight: 0.17, eruptDelay: 0.09 },
];

// 10 rising ember sparks spiraling upward from the magma chasm (y = 0.10..1.28)
const MG_MOLTEN_EMBERS: readonly MgEmberCfg[] = [
  { angle: 0.20, radiusMul: 0.16, phase: 0.02, riseSpeed: 0.56, swirlRate: 1.45, baseScale: 1.08, useSecondary: true },
  { angle: 0.88, radiusMul: 0.34, phase: 0.14, riseSpeed: 0.48, swirlRate: -1.25, baseScale: 0.92, useSecondary: false },
  { angle: 1.54, radiusMul: 0.52, phase: 0.27, riseSpeed: 0.62, swirlRate: 1.65, baseScale: 1.14, useSecondary: true },
  { angle: 2.18, radiusMul: 0.24, phase: 0.39, riseSpeed: 0.52, swirlRate: -1.40, baseScale: 0.88, useSecondary: false },
  { angle: 2.86, radiusMul: 0.46, phase: 0.51, riseSpeed: 0.58, swirlRate: 1.30, baseScale: 1.04, useSecondary: true },
  { angle: 3.48, radiusMul: 0.62, phase: 0.63, riseSpeed: 0.46, swirlRate: -1.55, baseScale: 0.95, useSecondary: false },
  { angle: 4.12, radiusMul: 0.28, phase: 0.74, riseSpeed: 0.64, swirlRate: 1.50, baseScale: 1.12, useSecondary: true },
  { angle: 4.78, radiusMul: 0.54, phase: 0.85, riseSpeed: 0.50, swirlRate: -1.35, baseScale: 0.90, useSecondary: false },
  { angle: 5.42, radiusMul: 0.38, phase: 0.93, riseSpeed: 0.54, swirlRate: 1.60, baseScale: 1.02, useSecondary: true },
  { angle: 5.96, radiusMul: 0.18, phase: 0.46, riseSpeed: 0.60, swirlRate: -1.20, baseScale: 0.96, useSecondary: false },
];

// 8 sculpted crystalline frost-ice spire petals leaning dramatically outward around r ≈ 0.82
const MG_GLACIAL_SPIRES: readonly MgWedgeCfg[] = [
  { angle: 0.00, radiusMul: 0.82, width: 0.44, height: 1.14, depth: 0.28, leanOutZ: 0.54, skewX: 0.05, crestSharpness: 0.15, eruptDelay: 0.00, maxTiltX: 0.19, yawJitter: 0.03 },
  { angle: 0.785, radiusMul: 0.84, width: 0.54, height: 0.82, depth: 0.32, leanOutZ: 0.44, skewX: -0.06, crestSharpness: 0.22, eruptDelay: 0.05, maxTiltX: 0.15, yawJitter: -0.04 },
  { angle: 1.571, radiusMul: 0.81, width: 0.42, height: 1.08, depth: 0.27, leanOutZ: 0.52, skewX: -0.04, crestSharpness: 0.14, eruptDelay: 0.02, maxTiltX: 0.18, yawJitter: 0.04 },
  { angle: 2.356, radiusMul: 0.85, width: 0.56, height: 0.78, depth: 0.33, leanOutZ: 0.42, skewX: 0.07, crestSharpness: 0.23, eruptDelay: 0.07, maxTiltX: 0.14, yawJitter: -0.05 },
  { angle: 3.142, radiusMul: 0.82, width: 0.45, height: 1.12, depth: 0.28, leanOutZ: 0.55, skewX: 0.04, crestSharpness: 0.15, eruptDelay: 0.01, maxTiltX: 0.19, yawJitter: 0.02 },
  { angle: 3.927, radiusMul: 0.84, width: 0.52, height: 0.84, depth: 0.31, leanOutZ: 0.45, skewX: -0.05, crestSharpness: 0.21, eruptDelay: 0.06, maxTiltX: 0.15, yawJitter: -0.03 },
  { angle: 4.712, radiusMul: 0.80, width: 0.43, height: 1.06, depth: 0.27, leanOutZ: 0.51, skewX: -0.05, crestSharpness: 0.16, eruptDelay: 0.03, maxTiltX: 0.18, yawJitter: 0.05 },
  { angle: 5.498, radiusMul: 0.85, width: 0.55, height: 0.80, depth: 0.32, leanOutZ: 0.43, skewX: 0.06, crestSharpness: 0.22, eruptDelay: 0.08, maxTiltX: 0.14, yawJitter: -0.04 },
];

// 8 orbiting ice splinters launching on eruption, orbiting y = 0.28..1.05, settling cleanly >= 0.04
const MG_GLACIAL_SPLINTERS: readonly MgSplinterCfg[] = [
  { angle: 0.22, orbitRadiusMul: 0.56, orbitHeight: 0.42, bobAmp: 0.08, orbitSpeed: 0.92, spinSpeedX: 1.8, spinSpeedY: 2.3, phase: 0.2, baseScale: 1.04, seed: 3.1, boulderFirst: true },
  { angle: 1.02, orbitRadiusMul: 0.72, orbitHeight: 0.68, bobAmp: 0.10, orbitSpeed: -0.78, spinSpeedX: 1.5, spinSpeedY: -2.1, phase: 1.1, baseScale: 0.96, seed: 4.4, boulderFirst: false },
  { angle: 1.80, orbitRadiusMul: 0.48, orbitHeight: 0.92, bobAmp: 0.09, orbitSpeed: 1.08, spinSpeedX: 2.1, spinSpeedY: 1.9, phase: 2.0, baseScale: 0.88, seed: 5.7, boulderFirst: true },
  { angle: 2.60, orbitRadiusMul: 0.84, orbitHeight: 0.52, bobAmp: 0.07, orbitSpeed: -0.86, spinSpeedX: 1.4, spinSpeedY: -2.5, phase: 2.9, baseScale: 1.08, seed: 6.8, boulderFirst: false },
  { angle: 3.38, orbitRadiusMul: 0.62, orbitHeight: 0.80, bobAmp: 0.11, orbitSpeed: 0.96, spinSpeedX: 1.9, spinSpeedY: 2.2, phase: 3.8, baseScale: 0.94, seed: 7.9, boulderFirst: true },
  { angle: 4.16, orbitRadiusMul: 0.76, orbitHeight: 0.38, bobAmp: 0.06, orbitSpeed: -0.82, spinSpeedX: 1.6, spinSpeedY: -1.8, phase: 4.7, baseScale: 1.02, seed: 9.2, boulderFirst: false },
  { angle: 4.95, orbitRadiusMul: 0.52, orbitHeight: 0.96, bobAmp: 0.08, orbitSpeed: 1.04, spinSpeedX: 2.2, spinSpeedY: 2.0, phase: 5.5, baseScale: 0.90, seed: 10.5, boulderFirst: true },
  { angle: 5.74, orbitRadiusMul: 0.88, orbitHeight: 0.60, bobAmp: 0.09, orbitSpeed: -0.74, spinSpeedX: 1.3, spinSpeedY: -2.4, phase: 0.7, baseScale: 1.00, seed: 11.8, boulderFirst: false },
];

/** Builds a grounded irregular basalt boulder whose lowest vertex is lifted strictly to local y = 0.002. */
function mgBuildGroundedBoulderGeo(
  radius: number,
  seed: number,
  shade: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const geo = buildCraterShardBoulderGeo(radius, seed, shade);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
  }
  const liftY = 0.002 - minY;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, pos.getY(i) + liftY);
  }
  pos.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a glowing molten underside ember fin hugging the inner cleavage face (`-Z` side)
 * of a volcanic basalt rim wedge. Strictly rooted at `y >= 0.010` with base `z <= 0`.
 */
function mgBuildEmberFinGeo(
  width: number,
  height: number,
  depth: number,
  leanOutZ: number,
  skewX: number,
): THREE.BufferGeometry {
  const hw = width * 0.22;
  const y0 = 0.010;
  const yMid = y0 + height * 0.36;
  const yTip = y0 + height * 0.68;
  const zBackBase = -depth * 0.94;
  const zMidBack = leanOutZ * 0.35 - depth * 0.72;
  const zMidFront = leanOutZ * 0.35 - depth * 0.46;
  const zTip = leanOutZ * 0.68 - depth * 0.34;

  const positions = [
    -hw, y0, zBackBase * 0.85,                       // 0: base left
    hw, y0, zBackBase * 0.85,                        // 1: base right
    0, y0, zBackBase - 0.025,                        // 2: base inner magma keel
    -hw * 0.78 + skewX * 0.35, yMid, zMidFront,      // 3: mid left
    hw * 0.78 + skewX * 0.35, yMid, zMidFront,       // 4: mid right
    skewX * 0.35, yMid * 1.04, zMidBack - 0.032,     // 5: mid inner ember ridge
    skewX * 0.72, yTip, zTip,                        // 6: jagged ember apex
  ];
  const indices = [
    0, 2, 5, 0, 5, 3,
    2, 1, 4, 2, 4, 5,
    1, 0, 3, 1, 3, 4,
    3, 5, 6, 5, 4, 6, 4, 3, 6,
    0, 1, 2,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a razor crystalline sapphire-cyan HDR crest fin running along the centerline
 * of a frost-ice spire petal, strictly rooted at `y >= 0.014` with base `z <= 0`.
 */
function mgBuildIceCrestFinGeo(
  width: number,
  height: number,
  depth: number,
  leanOutZ: number,
  skewX: number,
): THREE.BufferGeometry {
  const finHalfThick = Math.max(0.016, width * 0.065);
  const y0 = 0.014;
  const yMid = y0 + height * 0.52;
  const yApex = y0 + height * 1.07;

  const positions = [
    -finHalfThick, y0, -depth * 0.38,                                   // 0: base left
    finHalfThick, y0, -depth * 0.38,                                    // 1: base right
    0, y0, -depth * 0.04,                                               // 2: base outer spine
    0, y0, -depth * 0.84,                                               // 3: base inner spine
    -finHalfThick * 0.85 + skewX * 0.45, yMid, leanOutZ * 0.44 - depth * 0.24, // 4: mid left
    finHalfThick * 0.85 + skewX * 0.45, yMid, leanOutZ * 0.44 - depth * 0.24,  // 5: mid right
    skewX * 0.45, yMid * 1.02, leanOutZ * 0.54 + 0.022,                 // 6: mid outer razor ridge
    skewX * 0.45, yMid * 0.94, leanOutZ * 0.34 - depth * 0.68,          // 7: mid inner razor ridge
    skewX * 1.02, yApex, leanOutZ * 1.03 - depth * 0.06,                // 8: razor ice crown tip
  ];
  const indices = [
    2, 0, 4, 2, 4, 6,
    1, 2, 6, 1, 6, 5,
    0, 3, 7, 0, 7, 4,
    3, 1, 5, 3, 5, 7,
    6, 4, 8, 5, 6, 8, 4, 7, 8, 7, 5, 8,
    0, 2, 1, 0, 1, 3,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a tiny faceted 5-sided bipyramid ember spark geometry for rising volcanic embers. */
function mgBuildEmberShardGeo(radius: number, halfHeight: number): THREE.BufferGeometry {
  const sides = 5;
  const pos: number[] = [0, halfHeight, 0, 0, -halfHeight * 0.82, 0];
  const idx: number[] = [];
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const r = radius * (s % 2 === 0 ? 1.08 : 0.84);
    pos.push(Math.cos(a) * r, halfHeight * 0.06, Math.sin(a) * r);
  }
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 2 + sn, 2 + s);
    idx.push(1, 2 + s, 2 + sn);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a razor 6-sided crystalline diamond splinter geometry (with optional baked cryo shading). */
function mgBuildIceDiamondGeo(
  radius: number,
  halfHeight: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const sides = 6;
  const pos: number[] = [0, halfHeight, 0, 0, -halfHeight * 0.84, 0];
  const idx: number[] = [];
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const r = radius * (s % 2 === 0 ? 1.12 : 0.74);
    const yOff = (s % 2 === 0 ? 0.10 : -0.06) * halfHeight;
    pos.push(Math.cos(a) * r, yOff, Math.sin(a) * r);
  }
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 2 + sn, 2 + s);
    idx.push(1, 2 + s, 2 + sn);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeCraterSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: shade.metallicSpec ?? 0.62,
    });
  }
  return geo;
}

/**
 * Clamps outward X-hinge tilt of a `buildCraterRimWedgeGeo` wedge so that even when
 * `scaleY` is low relative to `scaleZ`, leaning crest vertices (`+Z`) never dip below `y = 0.004`.
 */
function mgSafeWedgeTiltX(
  desiredTiltX: number,
  height: number,
  leanOutZ: number,
  scaleY: number,
  scaleZ: number,
): number {
  if (desiredTiltX <= 0 || leanOutZ <= 1e-4) return 0;
  // Mid/crest worst-case slope check: ensure y_scaled * cos(rx) > z_scaled * sin(rx) with margin
  const maxTan = (0.42 * height * scaleY) / Math.max(0.01, leanOutZ * scaleZ);
  const safeMax = Math.atan(maxTan);
  return clamp(desiredTiltX, 0, Math.min(0.24, safeMax));
}

// ============================================================================
// 1. MOLTEN CALDERA SLAM — Builder & 3-Phase Animator
// ============================================================================

function buildMoltenCalderaSlot(ctx: ImpactCraterBuildCtx): void {
  const {
    groundLayer,
    rimLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    shockMat,
    fissurePrimaryMat,
    fissureSecondaryMat,
    trackGeo,
    parts,
    partLists,
  } = ctx;

  // --- groundLayer: strictly staggered vertical tiers (0.006, 0.010, 0.015, 0.020, 0.026) ---
  // Tier 1 (y = 0.006): Charred dark volcanic caldera chasm disc
  const chasmDisc = new THREE.Mesh(
    trackGeo(buildCraterDiscXZGeo(0.88, 0.006, 20, { jagFreq: 7, jagAmp: 0.08, centerDip: 0.001 })),
    darkCoreMat,
  );
  chasmDisc.name = 'mg_molten_chasm_disc';
  groundLayer.add(chasmDisc);
  parts.mgChasmDisc = chasmDisc;

  // Tier 2 (y = 0.010): Fractured scorched-basalt perimeter ring (dark charcoal-basalt + warm copper-ember rim)
  const perimeterRing = new THREE.Mesh(
    trackGeo(buildCraterRingXZGeo(0.68, 1.04, 0.010, 0.0045, 28, {
      crestFreq: 7,
      crestAmp: 0.06,
      ridgeBias: 0.56,
      shade: { baseHex: 0x221916, rimHex: 0xd0561e, metallicSpec: 0.36 },
    })),
    shadedMat,
  );
  perimeterRing.name = 'mg_molten_perimeter_ring';
  groundLayer.add(perimeterRing);
  parts.mgPerimeterRing = perimeterRing;

  // Tier 3 (y = 0.015): 7-branch tapering ember-magma fracture chasm (dark char margin + glowing molten spine)
  const outerFissures = new THREE.Mesh(
    trackGeo(buildCraterFissureBranchesGeo(7, 0.08, 0.96, 0.048, 0.015, 0.010, {
      zigAmp: 0.13,
      angleOffset: 0.16,
      withForks: true,
    })),
    fissurePrimaryMat,
  );
  outerFissures.name = 'mg_molten_outer_fissures';
  groundLayer.add(outerFissures);
  parts.mgOuterFissures = outerFissures;

  // Tier 4 (y = 0.020): Tighter inner glowing magma core fissures + central caldera vent ring (non-overlapping radii)
  const innerFissures = new THREE.Mesh(
    trackGeo(buildCraterFissureBranchesGeo(7, 0.16, 0.60, 0.028, 0.020, 0.008, {
      zigAmp: 0.08,
      angleOffset: 0.16,
      withForks: false,
    })),
    fissureSecondaryMat,
  );
  innerFissures.name = 'mg_molten_inner_fissures';
  groundLayer.add(innerFissures);
  parts.mgInnerFissures = innerFissures;

  const coreVentRing = new THREE.Mesh(
    trackGeo(buildCraterRingXZGeo(0.05, 0.16, 0.020, 0.006, 14, {
      crestFreq: 7,
      crestAmp: 0.10,
      ridgeBias: 0.48,
    })),
    secondaryMat,
  );
  coreVentRing.name = 'mg_molten_core_vent_ring';
  groundLayer.add(coreVentRing);
  parts.mgCoreVentRing = coreVentRing;

  // Tier 5 (y = 0.026): Sleek expanding radial molten shockwave ring with soft radial fade & dedicated shockMat
  const shockRing = new THREE.Mesh(
    trackGeo(buildCraterRingXZGeo(0.88, 1.02, 0.026, 0.012, 32, {
      crestFreq: 8,
      crestAmp: 0.04,
      ridgeBias: 0.56,
    })),
    shockMat,
  );
  shockRing.name = 'mg_molten_shockwave_ring';
  groundLayer.add(shockRing);
  parts.mgShockRing = shockRing;

  // --- rimLayer: 9 upheaved volcanic basalt rim wedges, 6 grounded outer basalt chunks, 10 rising embers ---
  const wedgePivots: THREE.Object3D[] = [];
  for (let i = 0; i < MG_MOLTEN_WEDGES.length; i++) {
    const cfg = MG_MOLTEN_WEDGES[i];
    const pivot = new THREE.Group();
    pivot.name = `mg_molten_wedge_pivot_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.y = 0.004;

    const basaltBody = new THREE.Mesh(
      trackGeo(buildCraterRimWedgeGeo(cfg.width, cfg.height, cfg.depth, cfg.leanOutZ, {
        skewX: cfg.skewX,
        crestSharpness: cfg.crestSharpness,
        shade: {
          baseHex: i % 2 === 0 ? 0x2c201b : 0x241a16,
          rimHex: i % 2 === 0 ? 0xe86a24 : 0xd0521c,
          metallicSpec: 0.38,
        },
      })),
      shadedMat,
    );
    basaltBody.name = `mg_molten_wedge_body_${i}`;
    pivot.add(basaltBody);

    // Flush-seated dark-obsidian fracture inlay matching basalt slope (zero detached triangle!)
    const obsidianFace = new THREE.Mesh(
      trackGeo(buildCraterRimWedgeGeo(
        cfg.width * 0.56,
        cfg.height * 0.72,
        cfg.depth * 0.88,
        cfg.leanOutZ * 0.72,
        { skewX: cfg.skewX * 0.72, crestSharpness: cfg.crestSharpness * 0.85, includeShoulder: false },
      )),
      darkCoreMat,
    );
    obsidianFace.position.z = -cfg.depth * 0.06;
    obsidianFace.name = `mg_molten_wedge_obsidian_${i}`;
    pivot.add(obsidianFace);

    // Glowing molten underside ember fin along the inner ruptured seam
    const emberFin = new THREE.Mesh(
      trackGeo(mgBuildEmberFinGeo(cfg.width, cfg.height, cfg.depth, cfg.leanOutZ, cfg.skewX)),
      primaryMat,
    );
    emberFin.name = `mg_molten_wedge_ember_${i}`;
    pivot.add(emberFin);

    rimLayer.add(pivot);
    wedgePivots.push(pivot);
  }
  partLists.mgWedgePivots = wedgePivots;

  // 6 grounded outer basalt debris chunks (local minY = 0.002, placed at y >= 0.008)
  const debrisList: THREE.Object3D[] = [];
  for (let i = 0; i < MG_MOLTEN_DEBRIS.length; i++) {
    const cfg = MG_MOLTEN_DEBRIS[i];
    const chunk = new THREE.Mesh(
      trackGeo(mgBuildGroundedBoulderGeo(cfg.size, cfg.seed, {
        baseHex: i % 2 === 0 ? 0x251b17 : 0x1e1613,
        rimHex: 0xc8501c,
        metallicSpec: 0.34,
      })),
      shadedMat,
    );
    chunk.name = `mg_molten_debris_${i}`;
    chunk.position.y = 0.008;
    rimLayer.add(chunk);
    debrisList.push(chunk);
  }
  partLists.mgDebris = debrisList;

  // 10 rising ember sparks (tiny faceted bipyramid shards, shared geometries per tier)
  const emberGeoA = trackGeo(mgBuildEmberShardGeo(0.030, 0.062));
  const emberGeoB = trackGeo(mgBuildEmberShardGeo(0.025, 0.052));
  const emberList: THREE.Object3D[] = [];
  for (let i = 0; i < MG_MOLTEN_EMBERS.length; i++) {
    const cfg = MG_MOLTEN_EMBERS[i];
    const ember = new THREE.Mesh(
      i % 2 === 0 ? emberGeoA : emberGeoB,
      cfg.useSecondary ? secondaryMat : primaryMat,
    );
    ember.name = `mg_molten_ember_${i}`;
    ember.position.y = 0.12;
    rimLayer.add(ember);
    emberList.push(ember);
  }
  partLists.mgEmbers = emberList;
}

function animateMoltenCaldera(slot: ImpactCraterSlot, u: number, t: number): void {
  const ph = evalCraterPhase(u);
  const r = slot.radius;
  const sizeScale = clamp(r / 2.15, 0.34, 2.15);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + slot.phaseOffset);

  // --- Ground layer: NEVER scale groundLayer.scale.y below 1.0! ---
  const groundExpand = ph.phaseIndex === 0
    ? lerp(0.42, 1.04, ph.erupt)
    : ph.phaseIndex === 1
      ? lerp(1.04, 1.00, smoothstep(0, 0.25, ph.smolder))
      : lerp(1.00, 0.88, smoothstep(0, 1, ph.sink));
  const groundXZ = r * groundExpand;
  slot.groundLayer.scale.set(groundXZ, 1.0, groundXZ);

  const innerFissures = slot.parts.mgInnerFissures;
  if (innerFissures) {
    const corePulse = 0.94 + 0.08 * pulse;
    innerFissures.scale.set(corePulse, 1.0, corePulse);
  }
  const coreVentRing = slot.parts.mgCoreVentRing;
  if (coreVentRing) {
    const ventScale = 0.92 + 0.12 * pulse;
    coreVentRing.scale.set(ventScale, 1.0, ventScale);
  }

  // Smoothly expanding & fading radial molten shockwave ring (u = 0.0..0.38, zero 1-frame pop-off)
  const shock = evalCraterShockwave(u);
  const shockRing = slot.parts.mgShockRing;
  if (shockRing) {
    const shockRadiusRatio = lerp(0.34, 1.30, shock.expand);
    const localShockXZ = shockRadiusRatio / Math.max(0.2, groundExpand);
    shockRing.visible = shock.visible;
    shockRing.scale.set(localShockXZ, 1.0, localShockXZ);
  }

  // --- Chromatic HDR & Material Opacity Choreography (strictly <= 1.66 default / <= 1.75 max) ---
  const eruptBoost = ph.phaseIndex === 0
    ? lerp(1.04, 0.99, smoothstep(0.45, 1.0, u / 0.14))
    : ph.phaseIndex === 1
      ? lerp(0.96, 0.84, ph.smolder) + 0.06 * pulse
      : lerp(0.84, 0.18, ph.sink);
  const pScale = clamp(eruptBoost, 0.15, 1.04);
  const sScale = clamp(eruptBoost * (0.94 + 0.07 * pulse), 0.15, 1.04);

  setCraterHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pScale,
    slot.primaryRgb[1] * pScale,
    slot.primaryRgb[2] * pScale,
    1.66,
  );
  setCraterHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    1.66,
  );

  slot.shadedMat.opacity = clamp(ph.visibility, 0, 1);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.08 * pulse), 0, 0.94);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.80 + 0.10 * pulse), 0, 0.90);

  // Sync dedicated pooled shockwave & fissure ShaderMaterials (zero allocations)
  setCraterHDR(
    slot.shockMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * pScale,
    slot.primaryRgb[1] * pScale,
    slot.primaryRgb[2] * pScale,
    1.66,
  );
  setCraterHDR(
    slot.shockMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    1.68,
  );
  slot.shockMat.uniforms.uOpacity.value = clamp(shock.opacity * ph.visibility, 0, 0.90);
  slot.shockMat.uniforms.uTime.value = t;

  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * pScale,
    slot.primaryRgb[1] * pScale,
    slot.primaryRgb[2] * pScale,
    1.66,
  );
  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    1.66,
  );
  slot.fissurePrimaryMat.uniforms.uOpacity.value = clamp(ph.visibility * (0.90 + 0.06 * pulse), 0, 0.96);
  slot.fissurePrimaryMat.uniforms.uTime.value = t;

  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uColor.value as THREE.Color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    1.66,
  );
  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * sScale * 1.03,
    slot.secondaryRgb[1] * sScale * 1.03,
    slot.secondaryRgb[2] * sScale * 1.03,
    1.68,
  );
  slot.fissureSecondaryMat.uniforms.uOpacity.value = clamp(ph.visibility * (0.86 + 0.08 * pulse), 0, 0.94);
  slot.fissureSecondaryMat.uniforms.uTime.value = t;

  // --- Rim Layer: 9 upheaved basalt rim wedges (anchored at y = 0.004, retract Y to 0.08 on sink) ---
  slot.rimLayer.scale.set(1, 1, 1);
  const wedgePivots = slot.partLists.mgWedgePivots;
  if (wedgePivots) {
    for (let i = 0; i < wedgePivots.length && i < MG_MOLTEN_WEDGES.length; i++) {
      const cfg = MG_MOLTEN_WEDGES[i];
      const pivot = wedgePivots[i];

      let hFactor: number;
      let radialMul: number;
      let rawTiltX: number;
      if (ph.phaseIndex === 0) {
        const localE = clamp((u / 0.14 - cfg.eruptDelay) / Math.max(0.25, 1 - cfg.eruptDelay), 0, 1);
        const snap = easeOutBack(localE, 2.25);
        hFactor = clamp(lerp(0.18, 1.04, snap), 0.18, 1.18);
        radialMul = lerp(cfg.radiusMul * 0.86, cfg.radiusMul, easeOutExpo(localE));
        rawTiltX = cfg.maxTiltX * clamp(snap, 0, 1.12);
      } else if (ph.phaseIndex === 1) {
        const settle = smoothstep(0, 0.30, ph.smolder);
        const rumble = Math.sin(t * 3.4 + i * 1.1 + slot.phaseOffset) * 0.025;
        hFactor = lerp(1.06, 0.96, settle) + rumble;
        radialMul = cfg.radiusMul;
        rawTiltX = cfg.maxTiltX * lerp(1.04, 0.90, settle);
      } else {
        const sinkEase = smoothstep(0, 1, ph.sink);
        hFactor = lerp(0.96, 0.08, sinkEase);
        radialMul = lerp(cfg.radiusMul, cfg.radiusMul * 0.96, sinkEase);
        rawTiltX = cfg.maxTiltX * (1 - smoothstep(0, 0.65, ph.sink));
      }

      const sx = sizeScale * (ph.phaseIndex === 2 ? lerp(1.0, 0.78, ph.sink) : 1.0);
      const sy = sizeScale * Math.max(0.08, hFactor);
      const sz = sizeScale * (ph.phaseIndex === 2 ? lerp(1.0, 0.80, ph.sink) : 1.0);

      const wx = Math.cos(cfg.angle) * r * radialMul;
      const wz = Math.sin(cfg.angle) * r * radialMul;
      pivot.position.set(wx, 0.004, wz);
      pivot.rotation.set(
        mgSafeWedgeTiltX(rawTiltX, cfg.height, cfg.leanOutZ, sy, sz),
        Math.PI * 0.5 - cfg.angle + cfg.yawJitter,
        0,
      );
      pivot.scale.set(sx, sy, sz);
    }
  }

  // --- 6 grounded outer basalt debris chunks (minY >= 0.008 across all frames!) ---
  const debrisList = slot.partLists.mgDebris;
  if (debrisList) {
    const debrisSizeBase = clamp(r / 2.15, 0.42, 1.85);
    for (let i = 0; i < debrisList.length && i < MG_MOLTEN_DEBRIS.length; i++) {
      const cfg = MG_MOLTEN_DEBRIS[i];
      const chunk = debrisList[i];

      let hopY = 0;
      let distMul = cfg.radiusMul;
      let dScale = debrisSizeBase;
      if (ph.phaseIndex === 0) {
        const localE = clamp((u / 0.14 - cfg.eruptDelay) / Math.max(0.3, 1 - cfg.eruptDelay), 0, 1);
        hopY = Math.sin(localE * Math.PI) * cfg.hopHeight * debrisSizeBase;
        distMul = lerp(cfg.radiusMul * 0.82, cfg.radiusMul, easeOutExpo(localE));
        dScale = debrisSizeBase * lerp(0.45, 1.05, easeOutBack(localE, 1.6));
      } else if (ph.phaseIndex === 2) {
        dScale = debrisSizeBase * lerp(1.0, 0.16, smoothstep(0, 1, ph.sink));
      }

      const cx = Math.cos(cfg.angle) * r * distMul;
      const cz = Math.sin(cfg.angle) * r * distMul;
      chunk.position.set(cx, 0.008 + hopY, cz);
      chunk.rotation.set(0, cfg.yaw + (ph.phaseIndex === 0 ? hopY * 1.4 : 0), 0);
      chunk.scale.set(dScale, Math.max(0.08, dScale * (ph.phaseIndex === 2 ? lerp(1.0, 0.5, ph.sink) : 1.0)), dScale);
    }
  }

  // --- 10 rising ember sparks spiraling cleanly from magma chasm (y = 0.10..1.28) ---
  const emberList = slot.partLists.mgEmbers;
  if (emberList) {
    const emberSizeBase = clamp(r / 2.15, 0.48, 1.55) * 1.48;
    const heightSpan = clamp(r / 2.15, 0.72, 1.45);
    for (let i = 0; i < emberList.length && i < MG_MOLTEN_EMBERS.length; i++) {
      const cfg = MG_MOLTEN_EMBERS[i];
      const ember = emberList[i];

      const cyc = (t * cfg.riseSpeed + cfg.phase + slot.phaseOffset * 0.15) % 1;
      const env = Math.sin(cyc * Math.PI);
      const eruptBoostY = ph.phaseIndex === 0 ? lerp(0.18, 0.0, u / 0.14) : 0;
      const sinkMul = ph.phaseIndex === 2 ? lerp(1.0, 0.35, smoothstep(0, 1, ph.sink)) : 1.0;

      const ey = Math.max(0.10, lerp(0.10, 1.28 * heightSpan, cyc) * sinkMul + eruptBoostY);
      const swirlAngle = cfg.angle + t * cfg.swirlRate + cyc * 1.8;
      const er = r * cfg.radiusMul * (0.85 + 0.30 * cyc);

      const eScale = Math.max(
        0.04,
        cfg.baseScale * emberSizeBase * (0.28 + 0.88 * env) * (ph.phaseIndex === 2 ? lerp(1.0, 0.12, ph.sink) : 1.0),
      );
      ember.position.set(Math.cos(swirlAngle) * er, ey, Math.sin(swirlAngle) * er);
      ember.rotation.set(t * 2.4 + i, swirlAngle, t * 1.9 + i * 0.7);
      ember.scale.setScalar(eScale);
    }
  }
}

// ============================================================================
// 2. GLACIAL SHATTER BURST — Builder & 3-Phase Animator
// ============================================================================

function buildGlacialShatterSlot(ctx: ImpactCraterBuildCtx): void {
  const {
    groundLayer,
    rimLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    shockMat,
    fissurePrimaryMat,
    fissureSecondaryMat,
    trackGeo,
    parts,
    partLists,
  } = ctx;

  // --- groundLayer: strictly staggered vertical tiers (0.006, 0.010, 0.016, 0.022, 0.028) ---
  // Tier 1 (y = 0.006): Deep dark cryo-abyss chasm disc
  const chasmDisc = new THREE.Mesh(
    trackGeo(buildCraterDiscXZGeo(0.86, 0.006, 12, { jagFreq: 6, jagAmp: 0.08, centerDip: 0.001 })),
    darkCoreMat,
  );
  chasmDisc.name = 'mg_glacial_chasm_disc';
  groundLayer.add(chasmDisc);
  parts.mgGlacialChasm = chasmDisc;

  // Tier 2 (y = 0.010): Frosted hexagonal shatter base ring (sides = 6, deep glacial slate + sapphire rim)
  const hexBaseRing = new THREE.Mesh(
    trackGeo(buildCraterRingXZGeo(0.66, 1.04, 0.010, 0.0045, 6, {
      crestFreq: 6,
      crestAmp: 0.04,
      ridgeBias: 0.56,
      shade: { baseHex: 0x1a2d48, rimHex: 0x36b2f5, metallicSpec: 0.56 },
    })),
    shadedMat,
  );
  hexBaseRing.name = 'mg_glacial_hex_base_ring';
  groundLayer.add(hexBaseRing);
  parts.mgGlacialHexRing = hexBaseRing;

  // Tier 3 (y = 0.016): Faceted 6-point royal-sapphire star-fracture seal (dark cryo margins + sapphire spine)
  const starSeal = new THREE.Mesh(
    trackGeo(buildCraterFissureBranchesGeo(6, 0.06, 0.96, 0.044, 0.016, 0.010, {
      zigAmp: 0.08,
      angleOffset: 0,
      withForks: true,
    })),
    fissurePrimaryMat,
  );
  starSeal.name = 'mg_glacial_star_seal';
  groundLayer.add(starSeal);
  parts.mgGlacialStarSeal = starSeal;

  // Tier 4 (y = 0.022): Rotated inner 6-point icy-cyan crystal fractures + central hex core ring
  const innerStar = new THREE.Mesh(
    trackGeo(buildCraterFissureBranchesGeo(6, 0.15, 0.64, 0.026, 0.022, 0.008, {
      zigAmp: 0.05,
      angleOffset: Math.PI / 6,
      withForks: true,
    })),
    fissureSecondaryMat,
  );
  innerStar.name = 'mg_glacial_inner_star';
  groundLayer.add(innerStar);
  parts.mgGlacialInnerStar = innerStar;

  const cryoCoreRing = new THREE.Mesh(
    trackGeo(buildCraterRingXZGeo(0.04, 0.14, 0.022, 0.006, 6, {
      crestFreq: 6,
      crestAmp: 0.06,
      ridgeBias: 0.50,
    })),
    secondaryMat,
  );
  cryoCoreRing.name = 'mg_glacial_core_ring';
  groundLayer.add(cryoCoreRing);
  parts.mgGlacialCoreRing = cryoCoreRing;

  // Tier 5 (y = 0.028): Sleek expanding frost-shatter shock ring (dedicated shockMat with radial fade)
  const frostShockRing = new THREE.Mesh(
    trackGeo(buildCraterRingXZGeo(0.88, 1.02, 0.028, 0.012, 24, {
      crestFreq: 6,
      crestAmp: 0.06,
      ridgeBias: 0.58,
    })),
    shockMat,
  );
  frostShockRing.name = 'mg_glacial_shock_ring';
  groundLayer.add(frostShockRing);
  parts.mgGlacialShockRing = frostShockRing;

  // --- rimLayer: 8 sculpted crystalline frost-ice spire petals + 8 orbiting ice splinters ---
  const spirePivots: THREE.Object3D[] = [];
  for (let i = 0; i < MG_GLACIAL_SPIRES.length; i++) {
    const cfg = MG_GLACIAL_SPIRES[i];
    const pivot = new THREE.Group();
    pivot.name = `mg_glacial_spire_pivot_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.y = 0.004;

    // Deep frosted-slate crystal body
    const iceBody = new THREE.Mesh(
      trackGeo(buildCraterRimWedgeGeo(cfg.width, cfg.height, cfg.depth, cfg.leanOutZ, {
        skewX: cfg.skewX,
        crestSharpness: cfg.crestSharpness,
        shade: {
          baseHex: i % 2 === 0 ? 0x1c3658 : 0x182e4c,
          rimHex: i % 2 === 0 ? 0x42ccff : 0x30a8f2,
          metallicSpec: 0.60,
        },
      })),
      shadedMat,
    );
    iceBody.name = `mg_glacial_spire_body_${i}`;
    pivot.add(iceBody);

    // Flush-seated dark cryo core inlay matching crystal petal slope (zero detached core triangle)
    const cryoCore = new THREE.Mesh(
      trackGeo(buildCraterRimWedgeGeo(
        cfg.width * 0.52,
        cfg.height * 0.74,
        cfg.depth * 0.86,
        cfg.leanOutZ * 0.74,
        { skewX: cfg.skewX * 0.74, crestSharpness: 0.14, includeShoulder: false },
      )),
      darkCoreMat,
    );
    cryoCore.position.z = -cfg.depth * 0.06;
    cryoCore.name = `mg_glacial_spire_core_${i}`;
    pivot.add(cryoCore);

    // Razor sapphire-cyan HDR crest fin crowning the ice petal spine
    const crestFin = new THREE.Mesh(
      trackGeo(mgBuildIceCrestFinGeo(cfg.width, cfg.height, cfg.depth, cfg.leanOutZ, cfg.skewX)),
      i % 2 === 0 ? primaryMat : secondaryMat,
    );
    crestFin.name = `mg_glacial_spire_fin_${i}`;
    pivot.add(crestFin);

    rimLayer.add(pivot);
    spirePivots.push(pivot);
  }
  partLists.mgSpirePivots = spirePivots;

  // 8 orbiting ice splinters (pairing chiseled boulder shards & thin crystal diamond shards)
  const diamondCoreGeo = trackGeo(mgBuildIceDiamondGeo(0.042, 0.145));
  const diamondBodyGeo = trackGeo(mgBuildIceDiamondGeo(0.068, 0.155, {
    baseHex: 0x203c62,
    rimHex: 0x4ad6ff,
    metallicSpec: 0.64,
  }));
  const splinterPivots: THREE.Object3D[] = [];
  for (let i = 0; i < MG_GLACIAL_SPLINTERS.length; i++) {
    const cfg = MG_GLACIAL_SPLINTERS[i];
    const sPivot = new THREE.Group();
    sPivot.name = `mg_glacial_splinter_pivot_${i}`;
    sPivot.position.y = 0.40;

    if (cfg.boulderFirst) {
      const shardBoulder = new THREE.Mesh(
        trackGeo(buildCraterShardBoulderGeo(0.105, cfg.seed, {
          baseHex: 0x1e385c,
          rimHex: 0x44ceff,
          metallicSpec: 0.62,
        })),
        shadedMat,
      );
      shardBoulder.name = `mg_glacial_splinter_boulder_${i}`;
      sPivot.add(shardBoulder);

      const crystalNeedle = new THREE.Mesh(diamondCoreGeo, secondaryMat);
      crystalNeedle.rotation.z = 0.36;
      crystalNeedle.name = `mg_glacial_splinter_needle_${i}`;
      sPivot.add(crystalNeedle);
    } else {
      const diamondBody = new THREE.Mesh(diamondBodyGeo, shadedMat);
      diamondBody.name = `mg_glacial_splinter_diamond_${i}`;
      sPivot.add(diamondBody);

      const glintCore = new THREE.Mesh(diamondCoreGeo, primaryMat);
      glintCore.scale.set(0.62, 1.06, 0.62);
      glintCore.rotation.y = Math.PI / 6;
      glintCore.name = `mg_glacial_splinter_glint_${i}`;
      sPivot.add(glintCore);
    }

    rimLayer.add(sPivot);
    splinterPivots.push(sPivot);
  }
  partLists.mgSplinterPivots = splinterPivots;
}

function animateGlacialShatter(slot: ImpactCraterSlot, u: number, t: number): void {
  const ph = evalCraterPhase(u);
  const r = slot.radius;
  const sizeScale = clamp(r / 2.15, 0.34, 2.15);
  const shimmer = 0.5 + 0.5 * Math.sin(t * 4.4 + slot.phaseOffset);

  // --- Ground layer: NEVER scale groundLayer.scale.y below 1.0! ---
  const groundExpand = ph.phaseIndex === 0
    ? lerp(0.36, 1.05, ph.erupt)
    : ph.phaseIndex === 1
      ? lerp(1.05, 1.00, smoothstep(0, 0.28, ph.smolder))
      : lerp(1.00, 0.86, smoothstep(0, 1, ph.sink));
  const groundXZ = r * groundExpand;
  slot.groundLayer.scale.set(groundXZ, 1.0, groundXZ);

  const innerStar = slot.parts.mgGlacialInnerStar;
  if (innerStar) {
    innerStar.rotation.y = Math.sin(t * 0.8 + slot.phaseOffset) * 0.04;
  }
  const coreRing = slot.parts.mgGlacialCoreRing;
  if (coreRing) {
    const cScale = 0.94 + 0.10 * shimmer;
    coreRing.scale.set(cScale, 1.0, cScale);
    coreRing.rotation.y = t * 0.35;
  }

  // Smoothly expanding & fading frost-shatter shock ring (u = 0.0..0.38, zero 1-frame pop-off)
  const shock = evalCraterShockwave(u);
  const frostShock = slot.parts.mgGlacialShockRing;
  if (frostShock) {
    const shockRadiusRatio = lerp(0.32, 1.28, shock.expand);
    const localShockXZ = shockRadiusRatio / Math.max(0.2, groundExpand);
    frostShock.visible = shock.visible;
    frostShock.scale.set(localShockXZ, 1.0, localShockXZ);
    frostShock.rotation.y = shock.shockU * 0.36;
  }

  // --- Chromatic Royal-Sapphire vs Icy-Cyan HDR & Opacity (strictly <= 1.70, zero whiteout) ---
  const cryoPulse = ph.phaseIndex === 0
    ? lerp(1.02, 0.97, smoothstep(0.45, 1.0, u / 0.14))
    : ph.phaseIndex === 1
      ? lerp(0.95, 0.84, ph.smolder) + 0.05 * shimmer
      : lerp(0.84, 0.18, ph.sink);
  const pScale = clamp(cryoPulse, 0.15, 1.02);
  const sScale = clamp(cryoPulse * (0.95 + 0.06 * shimmer), 0.15, 1.02);

  setCraterHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pScale,
    slot.primaryRgb[1] * pScale,
    slot.primaryRgb[2] * pScale,
    1.68,
  );
  setCraterHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    1.70,
  );

  slot.shadedMat.opacity = clamp(ph.visibility, 0, 1);
  slot.darkCoreMat.opacity = clamp(ph.visibility * 0.95, 0, 0.95);
  slot.primaryMat.opacity = clamp(ph.visibility * (0.86 + 0.08 * shimmer), 0, 0.94);
  slot.secondaryMat.opacity = clamp(ph.visibility * (0.80 + 0.10 * shimmer), 0, 0.90);

  // Sync dedicated pooled shockwave & royal-sapphire / icy-cyan fissure ShaderMaterials
  setCraterHDR(
    slot.shockMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * pScale,
    slot.primaryRgb[1] * pScale,
    slot.primaryRgb[2] * pScale,
    1.68,
  );
  setCraterHDR(
    slot.shockMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    1.70,
  );
  slot.shockMat.uniforms.uOpacity.value = clamp(shock.opacity * ph.visibility, 0, 0.90);
  slot.shockMat.uniforms.uTime.value = t;

  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * pScale,
    slot.primaryRgb[1] * pScale,
    slot.primaryRgb[2] * pScale,
    1.68,
  );
  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uRimColor.value as THREE.Color,
    lerp(slot.primaryRgb[0], slot.secondaryRgb[0], 0.35) * pScale,
    lerp(slot.primaryRgb[1], slot.secondaryRgb[1], 0.35) * pScale,
    lerp(slot.primaryRgb[2], slot.secondaryRgb[2], 0.35) * pScale,
    1.68,
  );
  slot.fissurePrimaryMat.uniforms.uOpacity.value = clamp(ph.visibility * (0.92 + 0.05 * shimmer), 0, 0.96);
  slot.fissurePrimaryMat.uniforms.uTime.value = t;

  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uColor.value as THREE.Color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    1.70,
  );
  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * sScale * 1.02,
    slot.secondaryRgb[1] * sScale * 1.02,
    slot.secondaryRgb[2] * sScale * 1.02,
    1.70,
  );
  slot.fissureSecondaryMat.uniforms.uOpacity.value = clamp(ph.visibility * (0.86 + 0.08 * shimmer), 0, 0.94);
  slot.fissureSecondaryMat.uniforms.uTime.value = t;

  // --- Rim Layer: 8 sculpted crystalline frost-ice spire petals (anchored at y = 0.004) ---
  slot.rimLayer.scale.set(1, 1, 1);
  const spirePivots = slot.partLists.mgSpirePivots;
  if (spirePivots) {
    for (let i = 0; i < spirePivots.length && i < MG_GLACIAL_SPIRES.length; i++) {
      const cfg = MG_GLACIAL_SPIRES[i];
      const pivot = spirePivots[i];

      let hFactor: number;
      let radialMul: number;
      let rawTiltX: number;
      if (ph.phaseIndex === 0) {
        const localE = clamp((u / 0.14 - cfg.eruptDelay) / Math.max(0.25, 1 - cfg.eruptDelay), 0, 1);
        const snap = easeOutBack(localE, 2.35);
        hFactor = clamp(lerp(0.16, 1.06, snap), 0.16, 1.20);
        radialMul = lerp(cfg.radiusMul * 0.80, cfg.radiusMul, easeOutExpo(localE));
        rawTiltX = cfg.maxTiltX * clamp(snap, 0, 1.12);
      } else if (ph.phaseIndex === 1) {
        const settle = smoothstep(0, 0.32, ph.smolder);
        const crystalHum = Math.sin(t * 2.9 + i * 0.95 + slot.phaseOffset) * 0.018;
        hFactor = lerp(1.06, 0.96, settle) + crystalHum;
        radialMul = cfg.radiusMul;
        rawTiltX = cfg.maxTiltX * lerp(1.04, 0.92, settle);
      } else {
        const sinkEase = smoothstep(0, 1, ph.sink);
        hFactor = lerp(0.96, 0.08, sinkEase);
        radialMul = lerp(cfg.radiusMul, cfg.radiusMul * 0.95, sinkEase);
        rawTiltX = cfg.maxTiltX * (1 - smoothstep(0, 0.62, ph.sink));
      }

      const sx = sizeScale * (ph.phaseIndex === 2 ? lerp(1.0, 0.72, ph.sink) : 1.0);
      const sy = sizeScale * Math.max(0.08, hFactor);
      const sz = sizeScale * (ph.phaseIndex === 2 ? lerp(1.0, 0.76, ph.sink) : 1.0);

      const wx = Math.cos(cfg.angle) * r * radialMul;
      const wz = Math.sin(cfg.angle) * r * radialMul;
      pivot.position.set(wx, 0.004, wz);
      pivot.rotation.set(
        mgSafeWedgeTiltX(rawTiltX, cfg.height, cfg.leanOutZ, sy, sz),
        Math.PI * 0.5 - cfg.angle + cfg.yawJitter,
        0,
      );
      pivot.scale.set(sx, sy, sz);
    }
  }

  // --- 8 orbiting ice splinters: erupt -> orbit y = 0.28..1.05 -> settle cleanly (minY >= 0.04) ---
  const splinterPivots = slot.partLists.mgSplinterPivots;
  if (splinterPivots) {
    const splinterSizeBase = clamp(r / 2.15, 0.46, 1.50);
    const heightMul = clamp(r / 2.15, 0.78, 1.32);
    for (let i = 0; i < splinterPivots.length && i < MG_GLACIAL_SPLINTERS.length; i++) {
      const cfg = MG_GLACIAL_SPLINTERS[i];
      const sPivot = splinterPivots[i];

      let curScale: number;
      let targetY: number;
      let orbitR: number;
      let orbitAng: number;

      const baseOrbitY = clamp(cfg.orbitHeight * heightMul, 0.30, 1.04);
      const bob = Math.sin(t * 2.6 + cfg.phase + slot.phaseOffset) * cfg.bobAmp;

      if (ph.phaseIndex === 0) {
        const e = u / 0.14;
        const launch = easeOutBack(e, 1.85);
        curScale = cfg.baseScale * splinterSizeBase * clamp(lerp(0.32, 1.04, launch), 0.30, 1.14);
        const minClear = 0.175 * curScale + 0.06;
        targetY = Math.max(minClear, lerp(minClear, baseOrbitY + bob, clamp(launch, 0, 1.08)));
        orbitR = r * lerp(0.34, cfg.orbitRadiusMul, easeOutExpo(e));
        orbitAng = cfg.angle + e * cfg.orbitSpeed * 0.85;
      } else if (ph.phaseIndex === 1) {
        curScale = cfg.baseScale * splinterSizeBase * (0.96 + 0.06 * Math.sin(t * 3.1 + cfg.phase));
        const minClear = 0.175 * curScale + 0.06;
        targetY = Math.max(minClear, baseOrbitY + bob);
        orbitR = r * cfg.orbitRadiusMul * (0.96 + 0.06 * Math.cos(t * 1.4 + cfg.phase));
        orbitAng = cfg.angle + t * cfg.orbitSpeed + slot.phaseOffset;
      } else {
        const sinkEase = smoothstep(0, 1, ph.sink);
        curScale = cfg.baseScale * splinterSizeBase * lerp(0.96, 0.20, sinkEase);
        const minClear = 0.175 * curScale + 0.055;
        targetY = Math.max(minClear, lerp(baseOrbitY + bob * (1 - sinkEase), minClear + 0.04, sinkEase));
        orbitR = r * lerp(cfg.orbitRadiusMul, cfg.orbitRadiusMul * 0.88, sinkEase);
        orbitAng = cfg.angle + t * cfg.orbitSpeed * lerp(1.0, 0.35, sinkEase) + slot.phaseOffset;
      }

      sPivot.position.set(Math.cos(orbitAng) * orbitR, targetY, Math.sin(orbitAng) * orbitR);
      sPivot.rotation.set(
        t * cfg.spinSpeedX + cfg.phase,
        t * cfg.spinSpeedY + orbitAng,
        Math.sin(t * 1.7 + cfg.phase) * 0.45,
      );
      sPivot.scale.setScalar(curScale);
    }
  }
}

// ============================================================================
// B23 Impact Crater Fragment: Tempest Thunder Crater & Nightlord Void Fissure
// Zero-import fragment spliced directly into Section 3 of impactCraterVfx.ts.
// ============================================================================

interface TvRimSlabSpec {
  readonly angle: number;
  readonly radialFrac: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly leanOutZ: number;
  readonly skewX: number;
  readonly tiltBase: number;
  readonly useGoldArc: boolean;
}

interface TvArcBoltSpec {
  readonly angle: number;
  readonly radialFrac: number;
  readonly height: number;
  readonly jagAmp: number;
  readonly halfThick: number;
  readonly seed: number;
  readonly freq: number;
  readonly isGold: boolean;
  readonly hasSpur: boolean;
}

interface TvVoidMonolithSpec {
  readonly angle: number;
  readonly radialFrac: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly leanOutZ: number;
  readonly skewX: number;
  readonly tiltBase: number;
}

interface TvVoidShardSpec {
  readonly angle: number;
  readonly radialFrac: number;
  readonly hoverY: number;
  readonly boulderRadius: number;
  readonly geoIdx: 0 | 1 | 2;
  readonly orbitDir: 1 | -1;
  readonly orbitSpeed: number;
  readonly bobFreq: number;
  readonly bobAmp: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly isGoldSeam: boolean;
}

interface TvRiftFlameSpec {
  readonly angle: number;
  readonly radialFrac: number;
  readonly height: number;
  readonly baseR: number;
  readonly curlAmp: number;
  readonly seed: number;
  readonly pulseFreq: number;
  readonly twistSpeed: number;
}

const TV_MAX_DEFAULT_HDR = 1.65;

const TV_SLAB_SPECS: readonly TvRimSlabSpec[] = [
  { angle: 0.08, radialFrac: 0.84, width: 0.44, height: 0.58, depth: 0.26, leanOutZ: 0.18, skewX: 0.04, tiltBase: 0.10, useGoldArc: false },
  { angle: 0.86, radialFrac: 0.86, width: 0.38, height: 0.46, depth: 0.22, leanOutZ: 0.14, skewX: -0.05, tiltBase: 0.12, useGoldArc: true },
  { angle: 1.64, radialFrac: 0.83, width: 0.46, height: 0.62, depth: 0.27, leanOutZ: 0.19, skewX: 0.05, tiltBase: 0.09, useGoldArc: false },
  { angle: 2.43, radialFrac: 0.85, width: 0.40, height: 0.48, depth: 0.23, leanOutZ: 0.15, skewX: -0.04, tiltBase: 0.13, useGoldArc: true },
  { angle: 3.22, radialFrac: 0.84, width: 0.45, height: 0.60, depth: 0.26, leanOutZ: 0.18, skewX: 0.03, tiltBase: 0.10, useGoldArc: false },
  { angle: 4.01, radialFrac: 0.86, width: 0.37, height: 0.44, depth: 0.22, leanOutZ: 0.14, skewX: -0.05, tiltBase: 0.12, useGoldArc: true },
  { angle: 4.79, radialFrac: 0.83, width: 0.47, height: 0.64, depth: 0.28, leanOutZ: 0.20, skewX: 0.06, tiltBase: 0.09, useGoldArc: false },
  { angle: 5.58, radialFrac: 0.85, width: 0.39, height: 0.50, depth: 0.23, leanOutZ: 0.15, skewX: -0.03, tiltBase: 0.11, useGoldArc: true },
];

const TV_BOLT_SPECS: readonly TvArcBoltSpec[] = [
  { angle: 0.32, radialFrac: 0.34, height: 1.62, jagAmp: 0.14, halfThick: 0.034, seed: 1.3, freq: 17.5, isGold: false, hasSpur: true },
  { angle: 1.38, radialFrac: 0.56, height: 1.24, jagAmp: 0.12, halfThick: 0.028, seed: 2.7, freq: 21.0, isGold: true, hasSpur: false },
  { angle: 2.44, radialFrac: 0.42, height: 1.54, jagAmp: 0.15, halfThick: 0.032, seed: 4.1, freq: 18.8, isGold: false, hasSpur: true },
  { angle: 3.49, radialFrac: 0.60, height: 1.18, jagAmp: 0.11, halfThick: 0.027, seed: 5.6, freq: 22.4, isGold: true, hasSpur: false },
  { angle: 4.55, radialFrac: 0.38, height: 1.65, jagAmp: 0.15, halfThick: 0.034, seed: 7.2, freq: 16.4, isGold: false, hasSpur: true },
  { angle: 5.62, radialFrac: 0.54, height: 1.30, jagAmp: 0.12, halfThick: 0.029, seed: 8.9, freq: 19.7, isGold: true, hasSpur: false },
];

const TV_VOID_MONOLITH_SPECS: readonly TvVoidMonolithSpec[] = [
  { angle: 0.06, radialFrac: 0.88, width: 0.40, height: 0.72, depth: 0.24, leanOutZ: 0.17, skewX: 0.04, tiltBase: 0.09 },
  { angle: 0.85, radialFrac: 0.89, width: 0.34, height: 0.52, depth: 0.21, leanOutZ: 0.13, skewX: -0.05, tiltBase: 0.11 },
  { angle: 1.63, radialFrac: 0.87, width: 0.43, height: 0.76, depth: 0.25, leanOutZ: 0.18, skewX: 0.05, tiltBase: 0.08 },
  { angle: 2.42, radialFrac: 0.89, width: 0.35, height: 0.56, depth: 0.22, leanOutZ: 0.14, skewX: -0.04, tiltBase: 0.12 },
  { angle: 3.20, radialFrac: 0.88, width: 0.42, height: 0.70, depth: 0.24, leanOutZ: 0.17, skewX: 0.03, tiltBase: 0.09 },
  { angle: 3.99, radialFrac: 0.89, width: 0.33, height: 0.48, depth: 0.20, leanOutZ: 0.12, skewX: -0.05, tiltBase: 0.11 },
  { angle: 4.78, radialFrac: 0.87, width: 0.44, height: 0.74, depth: 0.26, leanOutZ: 0.19, skewX: 0.05, tiltBase: 0.08 },
  { angle: 5.56, radialFrac: 0.89, width: 0.36, height: 0.58, depth: 0.22, leanOutZ: 0.14, skewX: -0.03, tiltBase: 0.10 },
];

// 8 levitating obsidian debris shards carefully spaced inside r = 0.36..0.58 (generous air gap from r = 0.88 monoliths)
const TV_VOID_SHARD_SPECS: readonly TvVoidShardSpec[] = [
  { angle: 0.26, radialFrac: 0.38, hoverY: 0.42, boulderRadius: 0.13, geoIdx: 0, orbitDir: 1, orbitSpeed: 0.54, bobFreq: 2.3, bobAmp: 0.06, spinX: 0.55, spinY: 0.82, spinZ: 0.34, isGoldSeam: false },
  { angle: 1.04, radialFrac: 0.56, hoverY: 0.84, boulderRadius: 0.15, geoIdx: 1, orbitDir: 1, orbitSpeed: 0.40, bobFreq: 1.9, bobAmp: 0.08, spinX: -0.46, spinY: 0.68, spinZ: 0.42, isGoldSeam: true },
  { angle: 1.84, radialFrac: 0.40, hoverY: 0.60, boulderRadius: 0.12, geoIdx: 2, orbitDir: -1, orbitSpeed: 0.58, bobFreq: 2.6, bobAmp: 0.06, spinX: 0.62, spinY: -0.74, spinZ: -0.38, isGoldSeam: false },
  { angle: 2.62, radialFrac: 0.58, hoverY: 1.04, boulderRadius: 0.15, geoIdx: 0, orbitDir: 1, orbitSpeed: 0.36, bobFreq: 1.7, bobAmp: 0.09, spinX: -0.38, spinY: 0.56, spinZ: -0.44, isGoldSeam: true },
  { angle: 3.41, radialFrac: 0.37, hoverY: 0.36, boulderRadius: 0.12, geoIdx: 1, orbitDir: -1, orbitSpeed: 0.60, bobFreq: 2.5, bobAmp: 0.05, spinX: 0.48, spinY: -0.84, spinZ: 0.36, isGoldSeam: false },
  { angle: 4.19, radialFrac: 0.55, hoverY: 0.92, boulderRadius: 0.14, geoIdx: 2, orbitDir: 1, orbitSpeed: 0.44, bobFreq: 2.1, bobAmp: 0.08, spinX: -0.52, spinY: 0.64, spinZ: 0.48, isGoldSeam: true },
  { angle: 4.98, radialFrac: 0.42, hoverY: 0.68, boulderRadius: 0.13, geoIdx: 0, orbitDir: -1, orbitSpeed: 0.52, bobFreq: 2.4, bobAmp: 0.07, spinX: 0.58, spinY: -0.70, spinZ: -0.32, isGoldSeam: false },
  { angle: 5.76, radialFrac: 0.57, hoverY: 0.50, boulderRadius: 0.14, geoIdx: 1, orbitDir: 1, orbitSpeed: 0.46, bobFreq: 2.0, bobAmp: 0.07, spinX: -0.44, spinY: 0.78, spinZ: 0.40, isGoldSeam: true },
];

const TV_VOID_FLAME_SPECS: readonly TvRiftFlameSpec[] = [
  { angle: 0.12, radialFrac: 0.22, height: 1.32, baseR: 0.105, curlAmp: 0.11, seed: 1.1, pulseFreq: 6.4, twistSpeed: 1.35 },
  { angle: 1.18, radialFrac: 0.28, height: 0.96, baseR: 0.088, curlAmp: 0.09, seed: 2.5, pulseFreq: 7.2, twistSpeed: -1.55 },
  { angle: 2.24, radialFrac: 0.20, height: 1.24, baseR: 0.100, curlAmp: 0.10, seed: 3.9, pulseFreq: 6.0, twistSpeed: 1.45 },
  { angle: 3.30, radialFrac: 0.29, height: 0.88, baseR: 0.084, curlAmp: 0.09, seed: 5.2, pulseFreq: 7.6, twistSpeed: -1.40 },
  { angle: 4.36, radialFrac: 0.24, height: 1.35, baseR: 0.108, curlAmp: 0.11, seed: 6.7, pulseFreq: 6.2, twistSpeed: 1.50 },
  { angle: 5.42, radialFrac: 0.27, height: 1.04, baseR: 0.092, curlAmp: 0.10, seed: 8.1, pulseFreq: 6.9, twistSpeed: -1.30 },
];

/**
 * Builds a razor-thin faceted lightning arc crest riding proud along the inner jagged rim of a stone slab.
 * All vertices strictly satisfy y >= 0.14 * height (never approaching the floor plane).
 */
function tvBuildSlabEdgeArcGeo(
  width: number,
  height: number,
  leanOutZ: number,
  skewX: number,
  sharp: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const y0 = 0.004 + height * 0.16;
  const yMid = 0.004 + height * 0.52;
  const yTop = 0.004 + height * 1.03;
  const zProud = 0.016;
  const thick = 0.016;

  const positions = [
    // Lower inner edge anchors
    -hw * 0.84, y0, zProud,
    hw * 0.84, y0, zProud,
    // Mid jagged flanks
    -hw * 0.74 + skewX * 0.4, yMid, leanOutZ * 0.48 + zProud,
    hw * 0.74 + skewX * 0.4, yMid, leanOutZ * 0.48 + zProud,
    // Upper glowing lightning crest teeth
    skewX - hw * sharp * 1.05, yTop * 0.94, leanOutZ * 0.94 + zProud,
    skewX + hw * sharp * 0.35, yTop, leanOutZ + zProud + 0.010,
    skewX + hw * sharp * 1.05, yTop * 0.90, leanOutZ * 0.90 + zProud,
    // Recessed inner spine (gives bevel volume without flat plane clipping)
    -hw * 0.62 + skewX * 0.35, yMid, leanOutZ * 0.42 + zProud - thick,
    skewX + hw * sharp * 0.30, yTop * 0.92, leanOutZ * 0.90 + zProud - thick,
    hw * 0.62 + skewX * 0.35, yMid, leanOutZ * 0.42 + zProud - thick,
  ];

  const indices = [
    0, 2, 7, 1, 9, 3,
    2, 4, 7, 4, 8, 7,
    4, 5, 8, 5, 6, 8,
    3, 9, 6, 6, 9, 8,
    2, 4, 5, 2, 5, 8,
    5, 6, 3, 5, 3, 8,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a vertical chiseled amethyst fracture fin protruding from an obsidian monolith's inner cleavage.
 * Strictly rooted above y >= 0.06 * height so it never touches or dips toward the floor.
 */
function tvBuildObsidianFinGeo(
  height: number,
  depth: number,
  leanOutZ: number,
  skewX: number,
): THREE.BufferGeometry {
  const y0 = 0.004 + height * 0.08;
  const y1 = 0.004 + height * 0.46;
  const y2 = 0.004 + height * 0.84;
  const yTip = 0.004 + height * 1.08;
  const finW = 0.026;
  const zIn = 0.022;

  const positions = [
    // Base diamond root
    skewX * 0.15, y0, zIn + 0.010,
    skewX * 0.15 + finW, y0, zIn - depth * 0.14,
    skewX * 0.15, y0, zIn - depth * 0.30,
    skewX * 0.15 - finW, y0, zIn - depth * 0.14,
    // Lower flare
    skewX * 0.42, y1, leanOutZ * 0.46 + zIn + 0.028,
    skewX * 0.42 + finW * 1.25, y1, leanOutZ * 0.42 - depth * 0.10,
    skewX * 0.42, y1, leanOutZ * 0.36 - depth * 0.34,
    skewX * 0.42 - finW * 1.25, y1, leanOutZ * 0.42 - depth * 0.10,
    // Upper razor shoulder
    skewX * 0.82, y2, leanOutZ * 0.82 + zIn + 0.018,
    skewX * 0.82 + finW * 0.72, y2, leanOutZ * 0.78 - depth * 0.08,
    skewX * 0.82, y2, leanOutZ * 0.72 - depth * 0.24,
    skewX * 0.82 - finW * 0.72, y2, leanOutZ * 0.78 - depth * 0.08,
    // Crystalline apex
    skewX, yTip, leanOutZ + zIn * 0.65,
  ];

  const indices = [
    0, 1, 5, 0, 5, 4,
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 0, 4, 3, 4, 7,
    4, 5, 9, 4, 9, 8,
    5, 6, 10, 5, 10, 9,
    6, 7, 11, 6, 11, 10,
    7, 4, 8, 7, 8, 11,
    8, 9, 12, 9, 10, 12, 10, 11, 12, 11, 8, 12,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ray-intersects a closed non-indexed BufferGeometry from the local origin `(0, 0, 0)` along
 * unit direction `(dx, dy, dz)` using Möller–Trumbore intersection, returning the exact
 * surface distance `tHit` along the ray.
 */
function tvRaycastBoulderSurface(
  pos: THREE.BufferAttribute,
  dx: number,
  dy: number,
  dz: number,
): number {
  let bestT = Infinity;
  const count = pos.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const v0x = pos.getX(i);
    const v0y = pos.getY(i);
    const v0z = pos.getZ(i);
    const e1x = pos.getX(i + 1) - v0x;
    const e1y = pos.getY(i + 1) - v0y;
    const e1z = pos.getZ(i + 1) - v0z;
    const e2x = pos.getX(i + 2) - v0x;
    const e2y = pos.getY(i + 2) - v0y;
    const e2z = pos.getZ(i + 2) - v0z;

    // h = D x e2
    const hx = dy * e2z - dz * e2y;
    const hy = dz * e2x - dx * e2z;
    const hz = dx * e2y - dy * e2x;
    const a = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(a) < 1e-7) continue;

    const f = 1 / a;
    // s = O - v0 = -v0
    const sx = -v0x;
    const sy = -v0y;
    const sz = -v0z;
    const u = f * (sx * hx + sy * hy + sz * hz);
    if (u < -1e-4 || u > 1.0001) continue;

    // q = s x e1
    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = f * (dx * qx + dy * qy + dz * qz);
    if (v < -1e-4 || u + v > 1.0001) continue;

    const t = f * (e2x * qx + e2y * qy + e2z * qz);
    if (t > 1e-4 && t < bestT) bestT = t;
  }
  return bestT;
}

/**
 * Builds a tightly conformed diagonal mineral cleavage-seam strip ray-projected directly onto
 * the exact sculpted facets of `boulderGeo` (24 circumferential segments). Every vertex sits
 * flush against the rock surface and strictly inside `boulderGeo`'s bounding radius so ZERO
 * disconnected wireframe loops hover in mid-air around the floating shards.
 */
function tvBuildCleavageSeamGeo(
  boulderGeo: THREE.BufferGeometry,
  seed: number,
): THREE.BufferGeometry {
  const bPos = boulderGeo.attributes.position as THREE.BufferAttribute;
  let boulderMaxR = 0;
  for (let i = 0; i < bPos.count; i++) {
    const r = Math.hypot(bPos.getX(i), bPos.getY(i), bPos.getZ(i));
    if (r > boulderMaxR) boulderMaxR = r;
  }
  const maxAllowedR = Math.max(0.1, boulderMaxR * 0.985);
  const segs = 24;
  const tiltAmp = 0.34;
  const bandHalfAng = 0.088;
  const pos: number[] = [];
  const idx: number[] = [];

  const sampleDir = (a: number, yShift: number): [number, number, number] => {
    const jag = 0.05 * Math.cos(a * 3 + seed * 1.7);
    const vy = Math.sin(a + seed) * tiltAmp + jag + yShift;
    const horiz = Math.sqrt(Math.max(0.04, 1 - vy * vy));
    const dx = Math.cos(a) * horiz;
    const dz = Math.sin(a) * horiz;
    const len = Math.hypot(dx, vy, dz) || 1;
    return [dx / len, vy / len, dz / len];
  };

  for (let s = 0; s < segs; s++) {
    const a = (s / segs) * TAU;
    const [tx, ty, tz] = sampleDir(a, bandHalfAng);
    const [mx, my, mz] = sampleDir(a, 0);
    const [bx, by, bz] = sampleDir(a, -bandHalfAng);

    const hitT = tvRaycastBoulderSurface(bPos, tx, ty, tz);
    const hitM = tvRaycastBoulderSurface(bPos, mx, my, mz);
    const hitB = tvRaycastBoulderSurface(bPos, bx, by, bz);

    const rT = Math.min((Number.isFinite(hitT) ? hitT : boulderMaxR * 0.72) * 0.992, maxAllowedR * 0.985);
    const rM = Math.min((Number.isFinite(hitM) ? hitM : boulderMaxR * 0.74) * 1.008, maxAllowedR);
    const rB = Math.min((Number.isFinite(hitB) ? hitB : boulderMaxR * 0.72) * 0.992, maxAllowedR * 0.985);

    pos.push(
      tx * rT, ty * rT, tz * rT,
      mx * rM, my * rM, mz * rM,
      bx * rB, by * rB, bz * rB,
    );
  }

  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    const a = s * 3;
    const b = sn * 3;
    idx.push(
      a + 0, a + 1, b + 0, a + 1, b + 1, b + 0,
      a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
    );
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a sleek tapered crescent-horned eclipse rune arc in XZ (`y >= yBase >= 0.022`)
 * that narrows smoothly from a chiseled beveled belly to razor horned tips with subtle
 * engraved rune serrations and `(across, along)` UV coordinates for dark-core + gold-HDR shading.
 */
function tvBuildTaperedEclipseCrescentGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  height: number,
  angleStart: number,
  angleEnd: number,
  segs = 22,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const hMax = Math.max(0.004, height);
  const baseHalfW = Math.max(0.01, (outerR - innerR) * 0.5);
  const midRBase = (innerR + outerR) * 0.5;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  // Start horn needle apex (u = 0)
  const rStart = midRBase - baseHalfW * 0.12;
  pos.push(Math.cos(angleStart) * rStart, y0 + 0.0015, Math.sin(angleStart) * rStart);
  uvs.push(0.55, 1.0);

  // Intermediate 3-vertex beveled slices (u = 1/segs .. (segs-1)/segs)
  const innerSlices = segs - 1;
  for (let s = 1; s < segs; s++) {
    const u = s / segs;
    const a = lerp(angleStart, angleEnd, u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const env = Math.pow(Math.sin(u * Math.PI), 0.72);
    const runeTooth = 1.0 + 0.16 * Math.pow(Math.max(0, Math.cos(u * Math.PI * 5)), 3);
    const hw = Math.max(0.003, baseHalfW * env);
    const rMid = midRBase + Math.sin(u * Math.PI) * 0.018;
    const ri = Math.max(0.05, rMid - hw * 0.92);
    const ro = rMid + hw * 1.08 * runeTooth;
    const yCrest = y0 + hMax * (0.28 + 0.72 * env);
    const alongTip = Math.abs(u - 0.5) * 2.0; // 0 at crescent belly, 1 at horned tips

    pos.push(
      ca * ri, y0, sa * ri,
      ca * rMid, yCrest, sa * rMid,
      ca * ro, y0, sa * ro,
    );
    uvs.push(
      0.0, alongTip,
      1.0, alongTip,
      0.0, alongTip,
    );
  }

  // End horn needle apex (u = 1)
  const endApexIdx = pos.length / 3;
  const rEnd = midRBase - baseHalfW * 0.12;
  pos.push(Math.cos(angleEnd) * rEnd, y0 + 0.0015, Math.sin(angleEnd) * rEnd);
  uvs.push(0.55, 1.0);

  // Connect start horn apex to first slice (vertex 1,2,3)
  idx.push(0, 2, 1, 0, 3, 2);

  // Connect consecutive 3-vertex slices
  for (let s = 0; s < innerSlices - 1; s++) {
    const a = 1 + s * 3;
    const b = 1 + (s + 1) * 3;
    idx.push(
      a + 0, a + 1, b + 0, a + 1, b + 1, b + 0,
      a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
    );
  }

  // Connect last slice to end horn apex
  const lastSlice = 1 + (innerSlices - 1) * 3;
  idx.push(lastSlice + 0, lastSlice + 1, endApexIdx, lastSlice + 1, lastSlice + 2, endApexIdx);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted curled jagged 5-flute rift flame tongue rising strictly from yStart >= 0.022 to yEnd
 * with `(fluteRidge, heightFrac)` UV coordinates for dark-core obsidian-violet -> HDR amethyst/gold tip shading.
 */
function tvBuildRiftFlameGeo(
  yStart: number,
  yEnd: number,
  baseR: number,
  curlAmp: number,
  segs: number,
  seed: number,
): THREE.BufferGeometry {
  const y0 = Math.max(0.022, yStart);
  const sides = 5;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = lerp(y0, yEnd, u);
    const envelope = Math.pow(Math.sin(u * Math.PI * 0.92 + 0.08), 0.75) * (1 - u * 0.78);
    const curl = Math.pow(u, 1.15) * curlAmp;
    const cx = i === 0 ? 0 : Math.sin(u * Math.PI * 1.65 + seed) * curl;
    const cz = i === 0 ? 0 : Math.cos(u * Math.PI * 1.35 + seed * 1.4) * curl * 0.85;
    const twist = u * 1.4 + seed;
    const ringR = Math.max(0.005, baseR * (0.28 + 0.92 * envelope));

    for (let s = 0; s < sides; s++) {
      const a = twist + (s / sides) * TAU;
      const isOuterFlute = s % 2 === 0;
      const flute = isOuterFlute ? 1.18 : 0.72;
      const r = ringR * flute;
      pos.push(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
      uvs.push(isOuterFlute ? 1.0 : 0.18, u);
    }
  }

  const apexIdx = pos.length / 3;
  const tipCx = Math.sin(Math.PI * 1.65 + seed) * curlAmp * 1.06;
  const tipCz = Math.cos(Math.PI * 1.35 + seed * 1.4) * curlAmp * 0.90;
  pos.push(tipCx, yEnd + 0.02, tipCz);
  uvs.push(0.88, 1.0);

  for (let i = 0; i < segs; i++) {
    const a = i * sides;
    const b = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(a + s, a + sn, b + s, a + sn, b + sn, b + s);
    }
  }
  const topRow = segs * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topRow + s, topRow + sn, apexIdx);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the `tempest_thunder_crater` archetype:
 * - Ground layer (strictly staggered y = 0.006, 0.010, 0.015, 0.020, 0.026, 0.030):
 *   scorched dark-indigo blast floor disc, fractured storm-slate rim ring, electric-cobalt
 *   branching lightning fissures, rotated storm-gold secondary surge veins, expanding plasma
 *   shock-ring + inner storm-gold trace ring.
 * - Rim layer (strictly minY >= 0.002 across all frames):
 *   8 jagged scorched storm-slate rim slabs (with charred outer bevel buttresses & razor
 *   cobalt/gold edge arcs) + 6 vertical arcing thunderbolts (with 3 high-voltage forked spurs).
 */
function buildTempestThunderSlot(ctx: ImpactCraterBuildCtx): void {
  const {
    groundLayer,
    rimLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    shockMat,
    shockSecondaryMat,
    fissurePrimaryMat,
    fissureSecondaryMat,
    trackGeo,
  } = ctx;

  // --- Ground Layer (tiers strictly spaced >= 0.004 apart, never coplanar) ---
  const floorDisc = new THREE.Mesh(
    trackGeo(buildCraterDiscXZGeo(0.88, 0.006, 20, { jagFreq: 8, jagAmp: 0.06, centerDip: 0 })),
    darkCoreMat,
  );
  floorDisc.name = 'tv_floor_disc';
  groundLayer.add(floorDisc);
  ctx.parts.tvFloorDisc = floorDisc;

  const rimRing = new THREE.Mesh(
    trackGeo(
      buildCraterRingXZGeo(0.68, 1.04, 0.010, 0.004, 32, {
        crestFreq: 8,
        crestAmp: 0.055,
        ridgeBias: 0.44,
        shade: { baseHex: 0x2e3952, rimHex: 0x8ea6cc, metallicSpec: 0.44 },
      }),
    ),
    shadedMat,
  );
  rimRing.name = 'tv_rim_ring';
  groundLayer.add(rimRing);
  ctx.parts.tvRimRing = rimRing;

  const cobaltVeins = new THREE.Mesh(
    trackGeo(
      buildCraterFissureBranchesGeo(8, 0.08, 0.96, 0.042, 0.015, 0.010, {
        zigAmp: 0.14,
        angleOffset: 0.12,
        withForks: true,
      }),
    ),
    fissurePrimaryMat,
  );
  cobaltVeins.name = 'tv_cobalt_veins';
  groundLayer.add(cobaltVeins);
  ctx.parts.tvCobaltVeins = cobaltVeins;

  const goldVeins = new THREE.Mesh(
    trackGeo(
      buildCraterFissureBranchesGeo(8, 0.10, 0.88, 0.028, 0.020, 0.007, {
        zigAmp: 0.13,
        angleOffset: 0.12 + Math.PI / 8,
        withForks: true,
      }),
    ),
    fissureSecondaryMat,
  );
  goldVeins.name = 'tv_gold_veins';
  groundLayer.add(goldVeins);
  ctx.parts.tvGoldVeins = goldVeins;

  // Sleek razor-crisp outer radial shockwave arc framing the sculpted storm-slate slabs
  const shockOuter = new THREE.Mesh(
    trackGeo(
      buildCraterRingXZGeo(0.93, 1.04, 0.026, 0.007, 36, {
        crestFreq: 12,
        crestAmp: 0.03,
        ridgeBias: 0.54,
      }),
    ),
    shockMat,
  );
  shockOuter.name = 'tv_shock_outer';
  groundLayer.add(shockOuter);
  ctx.parts.tvShockOuter = shockOuter;

  // Sleek inner storm-gold radial shockwave arc with soft radial fade
  const shockInner = new THREE.Mesh(
    trackGeo(
      buildCraterRingXZGeo(0.68, 0.74, 0.030, 0.005, 28, {
        crestFreq: 8,
        crestAmp: 0.035,
        ridgeBias: 0.52,
      }),
    ),
    shockSecondaryMat ?? shockMat,
  );
  shockInner.name = 'tv_shock_inner';
  groundLayer.add(shockInner);
  ctx.parts.tvShockInner = shockInner;

  // --- Rim Layer: 8 Jagged Scorched Storm-Slate Rim Slabs ---
  const slabs: THREE.Object3D[] = [];
  for (let i = 0; i < TV_SLAB_SPECS.length; i++) {
    const sp = TV_SLAB_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `tv_slab_${i}`;
    pivot.rotation.order = 'YXZ';

    const mainSlab = new THREE.Mesh(
      trackGeo(
        buildCraterRimWedgeGeo(sp.width, sp.height, sp.depth, sp.leanOutZ, {
          skewX: sp.skewX,
          crestSharpness: 0.34,
          shade: { baseHex: 0x2c3650, rimHex: 0x76a0dc, metallicSpec: 0.46 },
        }),
      ),
      shadedMat,
    );
    mainSlab.name = `tv_slab_body_${i}`;
    pivot.add(mainSlab);

    const charredBevel = new THREE.Mesh(
      trackGeo(
        buildCraterRimWedgeGeo(sp.width * 0.80, sp.height * 0.62, sp.depth * 0.76, sp.leanOutZ * 0.60, {
          skewX: -sp.skewX * 0.75,
          crestSharpness: 0.40,
          includeShoulder: false,
          shade: { baseHex: 0x1b2030, rimHex: 0xb09652, metallicSpec: 0.42 },
        }),
      ),
      shadedMat,
    );
    charredBevel.position.set(0, 0, -0.025);
    charredBevel.name = `tv_slab_bevel_${i}`;
    pivot.add(charredBevel);

    const edgeArc = new THREE.Mesh(
      trackGeo(tvBuildSlabEdgeArcGeo(sp.width, sp.height, sp.leanOutZ, sp.skewX, 0.34)),
      sp.useGoldArc ? secondaryMat : primaryMat,
    );
    edgeArc.name = `tv_slab_arc_${i}`;
    pivot.add(edgeArc);

    rimLayer.add(pivot);
    slabs.push(pivot);
  }
  ctx.partLists.tvSlabs = slabs;

  // --- Rim Layer: 6 Vertical Arcing Thunderbolts ---
  const bolts: THREE.Object3D[] = [];
  for (let i = 0; i < TV_BOLT_SPECS.length; i++) {
    const bs = TV_BOLT_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `tv_bolt_${i}`;

    const boltMesh = new THREE.Mesh(
      trackGeo(buildCraterArcBoltGeo(0.02, bs.height, bs.jagAmp, bs.halfThick, 10, bs.seed)),
      bs.isGold ? secondaryMat : primaryMat,
    );
    boltMesh.name = `tv_bolt_core_${i}`;
    pivot.add(boltMesh);

    if (bs.hasSpur) {
      const spurMesh = new THREE.Mesh(
        trackGeo(
          buildCraterArcBoltGeo(
            bs.height * 0.28,
            bs.height * 0.86,
            bs.jagAmp * 1.15,
            bs.halfThick * 0.62,
            6,
            bs.seed + 4.3,
          ),
        ),
        secondaryMat,
      );
      spurMesh.rotation.y = 1.15;
      spurMesh.name = `tv_bolt_spur_${i}`;
      pivot.add(spurMesh);
    }

    rimLayer.add(pivot);
    bolts.push(pivot);
  }
  ctx.partLists.tvBolts = bolts;
}

/**
 * Animates `tempest_thunder_crater` across eruption overshoot (0..0.14), crackling smolder (0.14..0.72),
 * and graceful sink & fade (0.72..1.00) with zero per-frame allocations and strict minY >= 0.002.
 */
function animateTempestThunder(slot: ImpactCraterSlot, u: number, t: number): void {
  const phase = evalCraterPhase(u);
  const R = slot.radius;
  const rScale = R * 0.46;
  const hScale = clamp(Math.pow(R / 2.2, 0.72), 0.45, 1.85);
  const ph = slot.phaseOffset;

  // Ground layer stays anchored at y = 0, scale.y = 1.0 (strictly minY >= 0.006 always)
  slot.groundLayer.position.set(0, 0, 0);
  slot.groundLayer.rotation.set(0, 0, 0);
  slot.groundLayer.scale.set(1, 1, 1);

  const groundExpand = lerp(0.32, 1.0, phase.erupt) * lerp(1.0, 0.92, phase.sink);
  const floorDisc = slot.parts.tvFloorDisc;
  if (floorDisc) {
    const s = R * groundExpand;
    floorDisc.scale.set(s, 1.0, s);
  }

  const rimRing = slot.parts.tvRimRing;
  if (rimRing) {
    const s = R * lerp(0.36, 1.0, phase.erupt) * lerp(1.0, 0.96, phase.sink);
    rimRing.scale.set(s, 1.0, s);
  }

  const cobaltVeins = slot.parts.tvCobaltVeins;
  if (cobaltVeins) {
    const crackle = 1.0 + 0.035 * Math.sin(t * 24.0 + ph);
    const s = R * lerp(0.24, 1.02, phase.eruptOvershoot) * crackle * lerp(1.0, 0.88, phase.sink);
    cobaltVeins.scale.set(s, 1.0, s);
  }

  const goldVeins = slot.parts.tvGoldVeins;
  if (goldVeins) {
    const crackle = 1.0 + 0.045 * Math.cos(t * 28.0 + ph * 1.4);
    const s = R * lerp(0.20, 1.00, phase.erupt) * crackle * lerp(1.0, 0.84, phase.sink);
    goldVeins.scale.set(s, 1.0, s);
  }

  // Smoothly expanding & fading outer/inner plasma shockwave arcs (u = 0.0..0.38, zero pop-off)
  const shock = evalCraterShockwave(u);
  const shockOuter = slot.parts.tvShockOuter;
  if (shockOuter) {
    const s = R * lerp(0.32, 1.24, shock.expand);
    shockOuter.visible = shock.visible;
    shockOuter.scale.set(s, 1.0, s);
    shockOuter.rotation.y = t * 0.55 + ph;
  }

  const shockInner = slot.parts.tvShockInner;
  if (shockInner) {
    const s = R * lerp(0.24, 1.04, shock.expand);
    shockInner.visible = shock.visible;
    shockInner.scale.set(s, 1.0, s);
    shockInner.rotation.y = -t * 0.85 + ph;
  }

  // Rim layer: 8 storm-slate slabs
  slot.rimLayer.position.set(0, 0, 0);
  slot.rimLayer.rotation.set(0, 0, 0);
  slot.rimLayer.scale.set(1, 1, 1);

  const slabs = slot.partLists.tvSlabs;
  const slabGrowY = phase.phaseIndex === 2
    ? lerp(0.96, 0.10, smoothstep(0, 1, phase.sink))
    : lerp(0.24, 1.0, phase.eruptOvershoot);
  const slabGrowXZ = phase.phaseIndex === 2
    ? lerp(0.98, 0.72, smoothstep(0, 1, phase.sink))
    : lerp(0.50, 1.0, phase.erupt);
  const tiltFade = 1.0 - smoothstep(0, 0.65, phase.sink);

  if (slabs) {
    for (let i = 0; i < slabs.length; i++) {
      const sp = TV_SLAB_SPECS[i];
      const pivot = slabs[i];
      const rad = sp.radialFrac * R * lerp(0.84, 1.0, phase.erupt);
      const sx = Math.sin(sp.angle);
      const cz = Math.cos(sp.angle);
      const tremor = phase.phaseIndex === 1
        ? 0.018 * Math.sin(t * 14.0 + i * 1.7 + ph)
        : 0;
      const sy = Math.max(0.08, hScale * (slabGrowY + tremor));
      const sxz = Math.max(0.18, rScale * slabGrowXZ);
      // Keep local radial tilt strictly >= 0 (with YXZ order so X tilts radially outward), flattening to 0 on sink
      const heave = phase.phaseIndex === 0 ? lerp(0.25, 1.0, phase.erupt) : 1.0;
      const kick = phase.phaseIndex === 0 ? 0.06 * Math.sin(phase.erupt * Math.PI) : 0;
      const tiltX = Math.max(0, (sp.tiltBase * heave + kick) * tiltFade);

      pivot.position.set(sx * rad, 0.006, cz * rad);
      pivot.rotation.set(tiltX, sp.angle, 0);
      pivot.scale.set(sxz, sy, sxz);
    }
  }

  // Rim layer: 6 vertical arcing thunderbolts with asynchronous crackle & yaw jitter
  const bolts = slot.partLists.tvBolts;
  if (bolts) {
    for (let i = 0; i < bolts.length; i++) {
      const bs = TV_BOLT_SPECS[i];
      const pivot = bolts[i];
      const rad = bs.radialFrac * R;
      const sx = Math.sin(bs.angle);
      const cz = Math.cos(bs.angle);

      const waveA = Math.sin(t * bs.freq + bs.seed * 2.1 + ph);
      const waveB = Math.cos(t * (bs.freq * 0.57) + bs.seed * 3.7 + ph);
      const crackleDuty = 0.52 + 0.48 * smoothstep(-0.35, 0.65, waveA * 0.65 + waveB * 0.35);

      let boltY: number;
      let boltXZ: number;
      if (phase.phaseIndex === 0) {
        boltY = hScale * lerp(0.32, 1.16, phase.eruptOvershoot) * (0.86 + 0.22 * crackleDuty);
        boltXZ = rScale * lerp(0.55, 1.15, phase.erupt) * (0.78 + 0.38 * crackleDuty);
      } else if (phase.phaseIndex === 1) {
        const smolderDecay = lerp(1.04, 0.72, phase.smolder);
        boltY = hScale * smolderDecay * (0.58 + 0.54 * crackleDuty);
        boltXZ = rScale * (0.62 + 0.52 * crackleDuty);
      } else {
        const collapse = 1.0 - smoothstep(0, 1, phase.sink);
        boltY = Math.max(0.05, hScale * 0.76 * collapse);
        boltXZ = Math.max(0.08, rScale * 0.68 * collapse);
      }

      // Snappy deterministic yaw jitter during eruption & smolder
      const jitterStep = Math.floor(t * (10.0 + i * 2.3) + bs.seed);
      const yawJitter = bs.angle + Math.sin(jitterStep * 4.71 + bs.seed) * 1.45;

      pivot.position.set(sx * rad, 0.008, cz * rad);
      pivot.rotation.set(0, yawJitter, 0);
      pivot.scale.set(boltXZ, boltY, boltXZ);
    }
  }

  // Chromatic HDR modulation (strictly <= 1.65 on default palettes, <= IMPACT_CRATER_MAX_HDR everywhere)
  const flash = phase.phaseIndex === 0
    ? lerp(1.02, 0.98, phase.erupt)
    : phase.phaseIndex === 1
      ? 0.90 + 0.10 * Math.sin(t * 20.0 + ph)
      : lerp(0.90, 0.35, phase.sink);
  const goldFlicker = phase.phaseIndex === 1
    ? 0.88 + 0.12 * Math.cos(t * 25.0 + ph * 1.3)
    : flash;

  setCraterHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * flash,
    slot.primaryRgb[1] * flash,
    slot.primaryRgb[2] * flash,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * goldFlicker,
    slot.secondaryRgb[1] * goldFlicker,
    slot.secondaryRgb[2] * goldFlicker,
    TV_MAX_DEFAULT_HDR,
  );

  const vis = phase.visibility;
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = 0.96 * vis;
  slot.primaryMat.opacity = (phase.phaseIndex === 0 ? 0.96 : 0.90) * vis;
  slot.secondaryMat.opacity = (phase.phaseIndex === 0 ? 0.92 : 0.86) * vis;

  // Sync dedicated pooled shockwave & fissure ShaderMaterials
  setCraterHDR(
    slot.shockMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * flash,
    slot.primaryRgb[1] * flash,
    slot.primaryRgb[2] * flash,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.shockMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldFlicker,
    slot.secondaryRgb[1] * goldFlicker,
    slot.secondaryRgb[2] * goldFlicker,
    TV_MAX_DEFAULT_HDR,
  );
  slot.shockMat.uniforms.uOpacity.value = clamp(shock.opacity * vis, 0, 0.88);
  slot.shockMat.uniforms.uTime.value = t;

  if (slot.shockSecondaryMat) {
    setCraterHDR(
      slot.shockSecondaryMat.uniforms.uColor.value as THREE.Color,
      slot.secondaryRgb[0] * goldFlicker,
      slot.secondaryRgb[1] * goldFlicker,
      slot.secondaryRgb[2] * goldFlicker,
      TV_MAX_DEFAULT_HDR,
    );
    setCraterHDR(
      slot.shockSecondaryMat.uniforms.uRimColor.value as THREE.Color,
      slot.primaryRgb[0] * flash,
      slot.primaryRgb[1] * flash,
      slot.primaryRgb[2] * flash,
      TV_MAX_DEFAULT_HDR,
    );
    slot.shockSecondaryMat.uniforms.uOpacity.value = clamp(shock.opacity * 0.86 * vis, 0, 0.84);
    slot.shockSecondaryMat.uniforms.uTime.value = t;
  }

  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * flash,
    slot.primaryRgb[1] * flash,
    slot.primaryRgb[2] * flash,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldFlicker * 0.92,
    slot.secondaryRgb[1] * goldFlicker * 0.92,
    slot.secondaryRgb[2] * goldFlicker * 0.92,
    TV_MAX_DEFAULT_HDR,
  );
  slot.fissurePrimaryMat.uniforms.uOpacity.value = clamp((phase.phaseIndex === 0 ? 0.95 : 0.90) * vis, 0, 0.96);
  slot.fissurePrimaryMat.uniforms.uTime.value = t;

  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldFlicker,
    slot.secondaryRgb[1] * goldFlicker,
    slot.secondaryRgb[2] * goldFlicker,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldFlicker * 1.04,
    slot.secondaryRgb[1] * goldFlicker * 1.04,
    slot.secondaryRgb[2] * goldFlicker * 1.04,
    TV_MAX_DEFAULT_HDR,
  );
  slot.fissureSecondaryMat.uniforms.uOpacity.value = clamp((phase.phaseIndex === 0 ? 0.92 : 0.86) * vis, 0, 0.94);
  slot.fissureSecondaryMat.uniforms.uTime.value = t;
}

/**
 * Builds the `nightlord_void_fissure` archetype:
 * - Ground layer (strictly staggered y = 0.006, 0.010, 0.016, 0.022, 0.027):
 *   pitch-ink dark-core eclipse chasm disc, 3 broken concentric fractured obsidian-amethyst
 *   abyssal scar arcs, branching royal-violet fissures, sundered tarnished-gold eclipse sigil
 *   crescents, and expanding violet void-shock rim.
 * - Rim layer (strictly minY >= 0.002 across all frames):
 *   8 fractured obsidian monolith teeth with amethyst fracture fins, 8 levitating beveled
 *   obsidian debris shards (3 distinct boulder shapes with amethyst/gold cleavage seam facets,
 *   radially clear of the monoliths), and 6 sculpted violet-gold rift flames with pitch-ink bases.
 */
function buildNightlordVoidSlot(ctx: ImpactCraterBuildCtx): void {
  const {
    groundLayer,
    rimLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    shockMat,
    fissurePrimaryMat,
    fissureSecondaryMat,
    riftFlameMat,
    trackGeo,
  } = ctx;

  // --- Ground Layer (tiers strictly spaced >= 0.004 apart, never coplanar) ---
  const chasmDisc = new THREE.Mesh(
    trackGeo(buildCraterDiscXZGeo(0.86, 0.006, 22, { jagFreq: 6, jagAmp: 0.075, centerDip: 0 })),
    darkCoreMat,
  );
  chasmDisc.name = 'tv_nv_chasm_disc';
  groundLayer.add(chasmDisc);
  ctx.parts.tvNvChasmDisc = chasmDisc;

  // 3 broken concentric fractured obsidian-amethyst abyssal scar arcs (cleft gaps at y = 0.010)
  const scarArcGroup = new THREE.Group();
  scarArcGroup.name = 'tv_nv_scar_arcs';
  const arcRanges: readonly [number, number][] = [
    [0.14, TAU / 3 - 0.18],
    [TAU / 3 + 0.16, (2 * TAU) / 3 - 0.15],
    [(2 * TAU) / 3 + 0.18, TAU - 0.16],
  ];
  for (let i = 0; i < arcRanges.length; i++) {
    const [aStart, aEnd] = arcRanges[i];
    const arcMesh = new THREE.Mesh(
      trackGeo(
        buildCraterRingXZGeo(0.64, 1.04, 0.010, 0.004, 14, {
          crestFreq: 6,
          crestAmp: 0.05,
          ridgeBias: 0.46,
          angleStart: aStart,
          angleEnd: aEnd,
          shade: { baseHex: 0x241a36, rimHex: 0x8b60c4, metallicSpec: 0.44 },
        }),
      ),
      shadedMat,
    );
    arcMesh.name = `tv_nv_scar_arc_${i}`;
    scarArcGroup.add(arcMesh);
  }
  groundLayer.add(scarArcGroup);
  ctx.parts.tvNvScarArcs = scarArcGroup;

  // Branching amethyst abyssal fissure veins (y = 0.016, pitch-obsidian margins + royal-amethyst spine)
  const amethystVeins = new THREE.Mesh(
    trackGeo(
      buildCraterFissureBranchesGeo(6, 0.12, 0.94, 0.042, 0.016, 0.010, {
        zigAmp: 0.15,
        angleOffset: 0.24,
        withForks: true,
      }),
    ),
    fissurePrimaryMat,
  );
  amethystVeins.name = 'tv_nv_amethyst_veins';
  groundLayer.add(amethystVeins);
  ctx.parts.tvNvAmethystVeins = amethystVeins;

  // Sculpted tapered crescent-horned eclipse sigil runes (dark-obsidian bevel + tarnished-gold HDR spine)
  const eclipseSigil = new THREE.Group();
  eclipseSigil.name = 'tv_nv_eclipse_sigil';
  const sigilCrescentA = new THREE.Mesh(
    trackGeo(
      tvBuildTaperedEclipseCrescentGeo(0.47, 0.545, 0.022, 0.0055, 0.16, Math.PI - 0.18, 22),
    ),
    fissureSecondaryMat,
  );
  sigilCrescentA.name = 'tv_nv_eclipse_sigil_a';
  const sigilCrescentB = new THREE.Mesh(
    trackGeo(
      tvBuildTaperedEclipseCrescentGeo(0.47, 0.545, 0.022, 0.0055, Math.PI + 0.16, TAU - 0.18, 22),
    ),
    fissureSecondaryMat,
  );
  sigilCrescentB.name = 'tv_nv_eclipse_sigil_b';
  eclipseSigil.add(sigilCrescentA);
  eclipseSigil.add(sigilCrescentB);
  groundLayer.add(eclipseSigil);
  ctx.parts.tvNvEclipseSigil = eclipseSigil;

  // Sleek dark-core obsidian + royal-amethyst HDR-rimmed shockwave ring (y = 0.027, smooth fade u=0..0.38)
  const voidShock = new THREE.Mesh(
    trackGeo(
      buildCraterRingXZGeo(0.93, 1.04, 0.027, 0.007, 36, {
        crestFreq: 9,
        crestAmp: 0.032,
        ridgeBias: 0.52,
      }),
    ),
    shockMat,
  );
  voidShock.name = 'tv_nv_void_shock';
  groundLayer.add(voidShock);
  ctx.parts.tvNvVoidShock = voidShock;

  // --- Rim Layer: 8 Fractured Obsidian Crater Rim Monolith Teeth ---
  const monoliths: THREE.Object3D[] = [];
  for (let i = 0; i < TV_VOID_MONOLITH_SPECS.length; i++) {
    const ms = TV_VOID_MONOLITH_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `tv_nv_monolith_${i}`;
    pivot.rotation.order = 'YXZ';

    const tooth = new THREE.Mesh(
      trackGeo(
        buildCraterRimWedgeGeo(ms.width, ms.height, ms.depth, ms.leanOutZ, {
          skewX: ms.skewX,
          crestSharpness: 0.26,
          shade: { baseHex: 0x221833, rimHex: 0x986ad6, metallicSpec: 0.48 },
        }),
      ),
      shadedMat,
    );
    tooth.name = `tv_nv_monolith_tooth_${i}`;
    pivot.add(tooth);

    const fractureFin = new THREE.Mesh(
      trackGeo(tvBuildObsidianFinGeo(ms.height, ms.depth, ms.leanOutZ, ms.skewX)),
      primaryMat,
    );
    fractureFin.name = `tv_nv_monolith_fin_${i}`;
    pivot.add(fractureFin);

    rimLayer.add(pivot);
    monoliths.push(pivot);
  }
  ctx.partLists.tvNvMonoliths = monoliths;

  // --- Rim Layer: 8 Levitating Beveled Obsidian Debris Shards (3 distinct boulder shapes + conformed mineral seams) ---
  const boulderGeos: readonly THREE.BufferGeometry[] = [
    trackGeo(
      buildCraterShardBoulderGeo(1.0, 1.7, {
        baseHex: 0x221834,
        rimHex: 0x956bd4,
        metallicSpec: 0.48,
      }),
    ),
    trackGeo(
      buildCraterShardBoulderGeo(1.0, 4.3, {
        baseHex: 0x261c38,
        rimHex: 0xb48e48,
        metallicSpec: 0.46,
      }),
    ),
    trackGeo(
      buildCraterShardBoulderGeo(1.0, 8.9, {
        baseHex: 0x1e152d,
        rimHex: 0x865ec4,
        metallicSpec: 0.50,
      }),
    ),
  ];
  const seamGeos: readonly THREE.BufferGeometry[] = [
    trackGeo(tvBuildCleavageSeamGeo(boulderGeos[0], 1.7)),
    trackGeo(tvBuildCleavageSeamGeo(boulderGeos[1], 4.3)),
    trackGeo(tvBuildCleavageSeamGeo(boulderGeos[2], 8.9)),
  ];

  const shards: THREE.Object3D[] = [];
  for (let i = 0; i < TV_VOID_SHARD_SPECS.length; i++) {
    const ss = TV_VOID_SHARD_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `tv_nv_shard_${i}`;

    const rock = new THREE.Mesh(boulderGeos[ss.geoIdx], shadedMat);
    rock.name = `tv_nv_shard_rock_${i}`;
    pivot.add(rock);

    const seam = new THREE.Mesh(
      seamGeos[ss.geoIdx],
      ss.isGoldSeam ? secondaryMat : primaryMat,
    );
    seam.name = `tv_nv_shard_seam_${i}`;
    pivot.add(seam);

    rimLayer.add(pivot);
    shards.push(pivot);
  }
  ctx.partLists.tvNvShards = shards;

  // --- Rim Layer: 6 Dark-Core Obsidian-Violet -> Glowing Amethyst/Gold HDR-Rimmed Rift Flames ---
  const flameMat = riftFlameMat ?? primaryMat;
  const flames: THREE.Object3D[] = [];
  for (let i = 0; i < TV_VOID_FLAME_SPECS.length; i++) {
    const fs = TV_VOID_FLAME_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `tv_nv_flame_${i}`;

    const darkRoot = new THREE.Mesh(
      trackGeo(
        tvBuildRiftFlameGeo(0.024, fs.height * 0.34, fs.baseR * 1.10, fs.curlAmp * 0.40, 6, fs.seed + 0.5),
      ),
      darkCoreMat,
    );
    darkRoot.name = `tv_nv_flame_root_${i}`;
    pivot.add(darkRoot);

    const violetTongue = new THREE.Mesh(
      trackGeo(
        tvBuildRiftFlameGeo(0.030, fs.height, fs.baseR, fs.curlAmp, 10, fs.seed),
      ),
      flameMat,
    );
    violetTongue.name = `tv_nv_flame_tongue_${i}`;
    pivot.add(violetTongue);

    const goldTongue = new THREE.Mesh(
      trackGeo(
        tvBuildRiftFlameGeo(0.042, fs.height * 0.78, fs.baseR * 0.54, fs.curlAmp * 1.18, 8, fs.seed + 2.4),
      ),
      flameMat,
    );
    goldTongue.name = `tv_nv_flame_wisp_${i}`;
    pivot.add(goldTongue);

    rimLayer.add(pivot);
    flames.push(pivot);
  }
  ctx.partLists.tvNvFlames = flames;
}

/**
 * Animates `nightlord_void_fissure` across eruption overshoot (0..0.14), orbiting levitation & rift
 * flame smolder (0.14..0.72), and graceful settle/sink (0.72..1.00) with zero per-frame allocations.
 */
function animateNightlordVoid(slot: ImpactCraterSlot, u: number, t: number): void {
  const phase = evalCraterPhase(u);
  const R = slot.radius;
  const rScale = R * 0.46;
  const hScale = clamp(Math.pow(R / 2.25, 0.72), 0.45, 1.85);
  const ph = slot.phaseOffset;

  // Ground layer stays strictly at y = 0, scale.y = 1.0 (minY >= 0.006 always)
  slot.groundLayer.position.set(0, 0, 0);
  slot.groundLayer.rotation.set(0, 0, 0);
  slot.groundLayer.scale.set(1, 1, 1);

  const groundExpand = lerp(0.30, 1.0, phase.erupt) * lerp(1.0, 0.90, phase.sink);
  const chasmDisc = slot.parts.tvNvChasmDisc;
  if (chasmDisc) {
    const s = R * groundExpand;
    chasmDisc.scale.set(s, 1.0, s);
  }

  const scarArcs = slot.parts.tvNvScarArcs;
  if (scarArcs) {
    const s = R * lerp(0.36, 1.0, phase.erupt) * lerp(1.0, 0.95, phase.sink);
    scarArcs.scale.set(s, 1.0, s);
  }

  const amethystVeins = slot.parts.tvNvAmethystVeins;
  if (amethystVeins) {
    const breathe = 1.0 + 0.03 * Math.sin(t * 5.2 + ph);
    const s = R * lerp(0.24, 1.02, phase.eruptOvershoot) * breathe * lerp(1.0, 0.86, phase.sink);
    amethystVeins.scale.set(s, 1.0, s);
  }

  const eclipseSigil = slot.parts.tvNvEclipseSigil;
  if (eclipseSigil) {
    const sigilPulse = 1.0 + 0.04 * Math.sin(t * 3.8 + ph);
    const s = R * lerp(0.26, 1.0, phase.eruptOvershoot) * sigilPulse * lerp(1.0, 0.82, phase.sink);
    eclipseSigil.scale.set(s, 1.0, s);
    eclipseSigil.rotation.y = -t * 0.42 + ph;
  }

  // Smoothly expanding & fading obsidian-amethyst void shockwave ring (u = 0.0..0.38, zero pop-off)
  const shock = evalCraterShockwave(u);
  const voidShock = slot.parts.tvNvVoidShock;
  if (voidShock) {
    const s = R * lerp(0.30, 1.24, shock.expand);
    voidShock.visible = shock.visible;
    voidShock.scale.set(s, 1.0, s);
    voidShock.rotation.y = t * 0.28 + ph;
  }

  // Rim layer
  slot.rimLayer.position.set(0, 0, 0);
  slot.rimLayer.rotation.set(0, 0, 0);
  slot.rimLayer.scale.set(1, 1, 1);

  // 8 Fractured Obsidian Monoliths
  const monoliths = slot.partLists.tvNvMonoliths;
  const monoGrowY = phase.phaseIndex === 2
    ? lerp(0.96, 0.10, smoothstep(0, 1, phase.sink))
    : lerp(0.24, 1.0, phase.eruptOvershoot);
  const monoGrowXZ = phase.phaseIndex === 2
    ? lerp(0.98, 0.74, smoothstep(0, 1, phase.sink))
    : lerp(0.52, 1.0, phase.erupt);
  const tiltFade = 1.0 - smoothstep(0, 0.65, phase.sink);

  if (monoliths) {
    for (let i = 0; i < monoliths.length; i++) {
      const ms = TV_VOID_MONOLITH_SPECS[i];
      const pivot = monoliths[i];
      const rad = ms.radialFrac * R * lerp(0.85, 1.0, phase.erupt);
      const sx = Math.sin(ms.angle);
      const cz = Math.cos(ms.angle);
      const sy = Math.max(0.08, hScale * monoGrowY);
      const sxz = Math.max(0.18, rScale * monoGrowXZ);
      const heave = phase.phaseIndex === 0 ? lerp(0.25, 1.0, phase.erupt) : 1.0;
      const kick = phase.phaseIndex === 0 ? 0.055 * Math.sin(phase.erupt * Math.PI) : 0;
      const tiltX = Math.max(0, (ms.tiltBase * heave + kick) * tiltFade);

      pivot.position.set(sx * rad, 0.006, cz * rad);
      pivot.rotation.set(tiltX, ms.angle, 0);
      pivot.scale.set(sxz, sy, sxz);
    }
  }

  // 8 Levitating Beveled Obsidian Debris Shards (hover + orbit on smolder, settle smoothly >= 0.06 on sink)
  const shards = slot.partLists.tvNvShards;
  if (shards) {
    const orbitProgress = phase.phaseIndex === 0
      ? phase.erupt * 0.25
      : phase.phaseIndex === 1
        ? 0.25 + phase.smolder * 1.45
        : 1.70 + smoothstep(0, 1, phase.sink) * 0.22;
    const sinkCurve = smoothstep(0, 1, phase.sink);

    for (let i = 0; i < shards.length; i++) {
      const ss = TV_VOID_SHARD_SPECS[i];
      const pivot = shards[i];

      const sizeFactor = phase.phaseIndex === 0
        ? lerp(0.45, 1.04, phase.eruptOvershoot)
        : phase.phaseIndex === 1
          ? 1.0
          : lerp(1.0, 0.36, sinkCurve);
      const worldRad = Math.max(0.025, ss.boulderRadius * rScale * sizeFactor);

      // Guaranteed safe floor clearance: center strictly >= 0.08 and lowest rotated vertex >= 0.04
      const settleY = Math.max(0.08, worldRad * 1.35 + 0.04);
      const targetHoverY = Math.max(settleY + 0.14, ss.hoverY * hScale);

      let posY: number;
      if (phase.phaseIndex === 0) {
        posY = lerp(settleY, targetHoverY, phase.eruptOvershoot);
      } else if (phase.phaseIndex === 1) {
        const bob = Math.sin(t * ss.bobFreq + i * 1.37 + ph) * ss.bobAmp * hScale;
        posY = Math.max(settleY + 0.06, targetHoverY + bob);
      } else {
        posY = lerp(targetHoverY, settleY, sinkCurve);
      }

      const orbitA = ss.angle + ss.orbitDir * ss.orbitSpeed * (orbitProgress + t * 0.18);
      const radialBreath = 1.0 + 0.03 * Math.cos(t * ss.bobFreq * 0.7 + i + ph) * (1.0 - phase.sink);
      const orbitR = ss.radialFrac * R * radialBreath;

      pivot.position.set(Math.sin(orbitA) * orbitR, posY, Math.cos(orbitA) * orbitR);
      const spinTime = t * (1.0 - sinkCurve * 0.65) + i * 0.9 + ph;
      pivot.rotation.set(
        spinTime * ss.spinX,
        spinTime * ss.spinY,
        spinTime * ss.spinZ,
      );
      pivot.scale.setScalar(worldRad);
    }
  }

  // 6 Sculpted Violet-Gold Rift Flames licking upward out of the dark eclipse chasm
  const flames = slot.partLists.tvNvFlames;
  if (flames) {
    for (let i = 0; i < flames.length; i++) {
      const fs = TV_VOID_FLAME_SPECS[i];
      const pivot = flames[i];
      const rad = fs.radialFrac * R;
      const sx = Math.sin(fs.angle);
      const cz = Math.cos(fs.angle);

      const lick = 0.88 + 0.18 * Math.sin(t * fs.pulseFreq + fs.seed * 1.9 + ph)
        + 0.08 * Math.cos(t * (fs.pulseFreq * 1.6) + fs.seed);
      let flameY: number;
      let flameXZ: number;
      if (phase.phaseIndex === 0) {
        flameY = hScale * lerp(0.28, 1.18, phase.eruptOvershoot) * (0.90 + 0.14 * lick);
        flameXZ = rScale * lerp(0.45, 1.08, phase.erupt);
      } else if (phase.phaseIndex === 1) {
        const smolderHold = lerp(1.04, 0.82, phase.smolder);
        flameY = hScale * smolderHold * lick;
        flameXZ = rScale * (0.86 + 0.16 * (2.0 - lick));
      } else {
        const collapse = 1.0 - smoothstep(0, 1, phase.sink);
        flameY = Math.max(0.05, hScale * 0.84 * collapse);
        flameXZ = Math.max(0.10, rScale * 0.78 * collapse);
      }

      pivot.position.set(sx * rad, 0.008, cz * rad);
      pivot.rotation.set(0, fs.angle + t * fs.twistSpeed + ph, 0);
      pivot.scale.set(flameXZ, flameY, flameXZ);
    }
  }

  // Chromatic HDR modulation (strictly <= 1.65 on default palettes, <= IMPACT_CRATER_MAX_HDR everywhere)
  const voidPulse = phase.phaseIndex === 0
    ? lerp(1.02, 0.98, phase.erupt)
    : phase.phaseIndex === 1
      ? 0.92 + 0.08 * Math.sin(t * 5.8 + ph)
      : lerp(0.92, 0.34, phase.sink);
  const goldPulse = phase.phaseIndex === 1
    ? 0.90 + 0.10 * Math.cos(t * 7.4 + ph * 1.2)
    : voidPulse;

  setCraterHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * voidPulse,
    slot.primaryRgb[1] * voidPulse,
    slot.primaryRgb[2] * voidPulse,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * goldPulse,
    slot.secondaryRgb[1] * goldPulse,
    slot.secondaryRgb[2] * goldPulse,
    TV_MAX_DEFAULT_HDR,
  );

  const vis = phase.visibility;
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = 0.97 * vis;
  slot.primaryMat.opacity = (phase.phaseIndex === 0 ? 0.95 : 0.90) * vis;
  slot.secondaryMat.opacity = (phase.phaseIndex === 0 ? 0.92 : 0.86) * vis;

  // Sync dedicated pooled shockwave, fissure/eclipse-sigil, & rift-flame ShaderMaterials
  setCraterHDR(
    slot.shockMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * voidPulse,
    slot.primaryRgb[1] * voidPulse,
    slot.primaryRgb[2] * voidPulse,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.shockMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldPulse * 0.85,
    slot.secondaryRgb[1] * goldPulse * 0.85,
    slot.secondaryRgb[2] * goldPulse * 0.85,
    TV_MAX_DEFAULT_HDR,
  );
  slot.shockMat.uniforms.uOpacity.value = clamp(shock.opacity * vis, 0, 0.88);
  slot.shockMat.uniforms.uTime.value = t;

  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uColor.value as THREE.Color,
    slot.primaryRgb[0] * voidPulse,
    slot.primaryRgb[1] * voidPulse,
    slot.primaryRgb[2] * voidPulse,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.fissurePrimaryMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldPulse * 0.72,
    slot.secondaryRgb[1] * goldPulse * 0.72,
    slot.secondaryRgb[2] * goldPulse * 0.72,
    TV_MAX_DEFAULT_HDR,
  );
  slot.fissurePrimaryMat.uniforms.uOpacity.value = clamp((phase.phaseIndex === 0 ? 0.95 : 0.90) * vis, 0, 0.96);
  slot.fissurePrimaryMat.uniforms.uTime.value = t;

  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldPulse,
    slot.secondaryRgb[1] * goldPulse,
    slot.secondaryRgb[2] * goldPulse,
    TV_MAX_DEFAULT_HDR,
  );
  setCraterHDR(
    slot.fissureSecondaryMat.uniforms.uRimColor.value as THREE.Color,
    slot.secondaryRgb[0] * goldPulse * 1.04,
    slot.secondaryRgb[1] * goldPulse * 1.04,
    slot.secondaryRgb[2] * goldPulse * 1.04,
    TV_MAX_DEFAULT_HDR,
  );
  slot.fissureSecondaryMat.uniforms.uOpacity.value = clamp((phase.phaseIndex === 0 ? 0.92 : 0.86) * vis, 0, 0.94);
  slot.fissureSecondaryMat.uniforms.uTime.value = t;

  if (slot.riftFlameMat) {
    setCraterHDR(
      slot.riftFlameMat.uniforms.uColor.value as THREE.Color,
      slot.primaryRgb[0] * voidPulse,
      slot.primaryRgb[1] * voidPulse,
      slot.primaryRgb[2] * voidPulse,
      TV_MAX_DEFAULT_HDR,
    );
    setCraterHDR(
      slot.riftFlameMat.uniforms.uRimColor.value as THREE.Color,
      slot.secondaryRgb[0] * goldPulse,
      slot.secondaryRgb[1] * goldPulse,
      slot.secondaryRgb[2] * goldPulse,
      TV_MAX_DEFAULT_HDR,
    );
    slot.riftFlameMat.uniforms.uOpacity.value = clamp((phase.phaseIndex === 0 ? 0.94 : 0.88) * vis, 0, 0.94);
    slot.riftFlameMat.uniforms.uTime.value = t;
  }
}

// ============================================================================
// 4. Pooled Zero-Allocation ImpactCraterVfxView Controller
// ============================================================================

export class ImpactCraterVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: ImpactCraterSlot[] = [];
  private readonly slotsByKind: Record<ImpactCraterKind, ImpactCraterSlot[]> = {
    molten_caldera_slam: [],
    glacial_shatter_burst: [],
    tempest_thunder_crater: [],
    nightlord_void_fissure: [],
  };
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'impactCraterVfxView';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const baseShadedMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));

    let nextId = 0;
    for (let k = 0; k < IMPACT_CRATER_KINDS.length; k++) {
      const kind = IMPACT_CRATER_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? IMPACT_CRATER_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `impact_crater_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const groundLayer = new THREE.Group();
        groundLayer.name = `crater_groundLayer_${kind}_${s}`;
        root.add(groundLayer);

        const rimLayer = new THREE.Group();
        rimLayer.name = `crater_rimLayer_${kind}_${s}`;
        root.add(rimLayer);

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.92,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setCraterHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.70);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.88,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setCraterHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.70);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.96,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const shockArcFreq = kind === 'tempest_thunder_crater' ? 12
          : kind === 'nightlord_void_fissure' ? 9
            : kind === 'glacial_shatter_burst' ? 6 : 8;
        const shockArcSpeed = kind === 'tempest_thunder_crater' ? 9.5
          : kind === 'nightlord_void_fissure' ? 5.0 : 6.2;
        const shockMat = trackMat(createCraterShockMat(
          spec.darkCoreRgb,
          spec.primaryHdr,
          spec.secondaryHdr,
          shockArcFreq,
          shockArcSpeed,
        ));
        const shockSecondaryMat = kind === 'tempest_thunder_crater'
          ? trackMat(createCraterShockMat(
            spec.darkCoreRgb,
            spec.secondaryHdr,
            spec.primaryHdr,
            8,
            -8.2,
          ))
          : null;
        const fissurePrimaryMat = trackMat(createCraterFissureMat(
          spec.darkCoreRgb,
          spec.primaryHdr,
          spec.secondaryHdr,
          kind === 'tempest_thunder_crater' ? 11.0 : 5.4,
        ));
        const fissureSecondaryMat = trackMat(createCraterFissureMat(
          spec.darkCoreRgb,
          spec.secondaryHdr,
          spec.secondaryHdr,
          kind === 'tempest_thunder_crater' ? 13.0 : 6.0,
        ));
        const riftFlameMat = kind === 'nightlord_void_fissure'
          ? trackMat(createCraterRiftFlameMat(
            spec.darkCoreRgb,
            spec.primaryHdr,
            spec.secondaryHdr,
          ))
          : null;

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: ImpactCraterBuildCtx = {
          kind,
          spec,
          root,
          groundLayer,
          rimLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          shockMat,
          shockSecondaryMat,
          fissurePrimaryMat,
          fissureSecondaryMat,
          riftFlameMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'molten_caldera_slam': buildMoltenCalderaSlot(ctx); break;
          case 'glacial_shatter_burst': buildGlacialShatterSlot(ctx); break;
          case 'tempest_thunder_crater': buildTempestThunderSlot(ctx); break;
          case 'nightlord_void_fissure': buildNightlordVoidSlot(ctx); break;
        }

        // Deterministic elevation-based renderOrder prevents WebGL transparent
        // bounding-sphere tie-breaking from drawing lower dark chasm discs on top
        // of higher glowing fissure veins or shockwave rings.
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
            o.renderOrder = Math.max(1, Math.round(effY * 1000));
          }
        });
        rimLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const isEmissiveAccent =
              o.material === primaryMat
              || o.material === secondaryMat
              || o.material === riftFlameMat;
            o.renderOrder = isEmissiveAccent ? 55 : 45;
          }
        });

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: ImpactCraterSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          groundLayer,
          rimLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          shockMat,
          shockSecondaryMat,
          fissurePrimaryMat,
          fissureSecondaryMat,
          riftFlameMat,
          parts,
          partLists,
          active: false,
          mode: 'timed',
          syncKey: null,
          syncStamp: 0,
          syncState: 'erupting',
          age: 0,
          duration: spec.defaultDuration,
          radius: spec.defaultRadius,
          yaw: 0,
          spawnOrder: 0,
          phaseOffset: (nextId * 1.618) % TAU,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private acquireSlot(kind: ImpactCraterKind): ImpactCraterSlot | null {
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

  private applySlotTint(slot: ImpactCraterSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveCraterColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.82 + 0.10, 0, IMPACT_CRATER_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.82 + 0.10, 0, IMPACT_CRATER_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.82 + 0.10, 0, IMPACT_CRATER_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  /**
   * Spawns (or recycles) a timed 3-phase sculpted elemental impact crater at `(x, y, z)`.
   * Returns the slot id (or -1 if disposed). Zero per-frame allocations.
   */
  spawnCrater(
    kind: ImpactCraterKind,
    x: number,
    y: number,
    z: number,
    opts?: ImpactCraterSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const slot = this.acquireSlot(kind);
    if (!slot) return -1;

    const spec = slot.spec;
    slot.active = true;
    slot.mode = 'timed';
    slot.syncKey = null;
    slot.syncStamp = 0;
    slot.syncState = 'erupting';
    slot.age = 0;
    slot.duration = clamp(opts?.duration ?? spec.defaultDuration, 0.4, 25.0);
    slot.radius = clamp(opts?.radius ?? spec.defaultRadius, 0.5, 8.0);
    slot.yaw = opts?.yaw ?? 0;
    slot.spawnOrder = ++this.spawnCounter;

    this.applySlotTint(slot, opts?.colorHex);

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, 0, this.elapsed);
    return slot.id;
  }

  /**
   * Zero-allocation continuous synchronization of active ground-shatter impact craters.
   * Unseen entries smoothly sink & fade out before returning to the 16-slot pool.
   */
  syncCraters(
    entries: readonly ImpactCraterEntry[],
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

      let slot: ImpactCraterSlot | null = null;
      for (let i = 0; i < pool.length; i++) {
        const candidate = pool[i];
        if (candidate.active && candidate.mode === 'synced' && candidate.syncKey === entry.id) {
          slot = candidate;
          break;
        }
      }
      if (!slot) {
        slot = this.acquireSlot(entry.kind);
        if (!slot) continue;
        slot.active = true;
        slot.mode = 'synced';
        slot.syncKey = entry.id;
        slot.syncState = 'erupting';
        slot.age = 0;
        slot.duration = SYNC_ERUPT_DURATION;
        slot.spawnOrder = ++this.spawnCounter;
        slot.root.scale.setScalar(1);
        slot.root.visible = true;
      } else if (slot.syncState === 'sinking') {
        slot.syncState = 'erupting';
        slot.age = SYNC_ERUPT_DURATION * 0.45;
      }

      slot.syncStamp = stamp;
      slot.radius = clamp(entry.radius ?? slot.spec.defaultRadius, 0.5, 8.0);
      slot.yaw = entry.yaw ?? slot.yaw;
      this.applySlotTint(slot, entry.colorHex);

      slot.root.position.set(entry.x, entry.y, entry.z);
      slot.root.rotation.set(0, slot.yaw, 0);
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (
        slot.active &&
        slot.mode === 'synced' &&
        slot.syncStamp !== stamp &&
        slot.syncState !== 'sinking'
      ) {
        slot.syncState = 'sinking';
        slot.age = 0;
        slot.duration = SYNC_SINK_DURATION;
      }
    }

    this.stepSlots(step, this.elapsed);
  }

  private animateSlot(slot: ImpactCraterSlot, u: number, t: number): void {
    switch (slot.kind) {
      case 'molten_caldera_slam': animateMoltenCaldera(slot, u, t); break;
      case 'glacial_shatter_burst': animateGlacialShatter(slot, u, t); break;
      case 'tempest_thunder_crater': animateTempestThunder(slot, u, t); break;
      case 'nightlord_void_fissure': animateNightlordVoid(slot, u, t); break;
    }
  }

  private stepSlots(step: number, t: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      if (slot.mode === 'timed') {
        slot.age += step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.age = 0;
          slot.root.visible = false;
          continue;
        }
        const u = clamp(slot.age / slot.duration, 0, 1);
        this.animateSlot(slot, u, t);
      } else {
        if (slot.syncState === 'erupting') {
          slot.age += step;
          const p = clamp(slot.age / SYNC_ERUPT_DURATION, 0, 1);
          const u = p * 0.22;
          if (p >= 1) {
            slot.syncState = 'smoldering';
            slot.age = 0;
            this.animateSlot(slot, 0.36, t);
          } else {
            this.animateSlot(slot, u, t);
          }
        } else if (slot.syncState === 'smoldering') {
          this.animateSlot(slot, 0.36, t);
        } else {
          slot.age += step;
          const d = clamp(slot.age / SYNC_SINK_DURATION, 0, 1);
          if (d >= 1) {
            slot.active = false;
            slot.syncKey = null;
            slot.age = 0;
            slot.root.visible = false;
            continue;
          }
          const u = 0.72 + d * 0.28;
          this.animateSlot(slot, u, t);
        }
      }
    }
  }

  /** Advances all active timed & synced impact craters with zero per-frame allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    this.stepSlots(step, this.elapsed);
  }

  /** Returns the current count of active impact craters. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active impact craters to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.syncKey = null;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the impact crater group from the scene and frees all GPU resources. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
