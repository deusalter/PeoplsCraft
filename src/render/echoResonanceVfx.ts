// Pooled, Zero-Allocation Sculpted 3D Elemental Resonance & Spirit-Echo Summon VFX.
// Covers 4 heroic boss/player spirit-echo summon archetypes with true 3-phase combat choreography:
//   anticipation (0..0.18) -> explosive arrival overshoot (0.18..0.42) -> resonant hover/strike & fade (0.42..1.0)
// plus dynamic secondary ribbon whip and grounded summoning seals (`minY >= 0.006`):
//   1. `solar_flare_echo`     — Golden-crimson Dawn Seraph Crest: twin feathered solar wings + floating
//                               greatsword silhouette + concentric astrolabe rings + ascending ember helix
//                               over a grounded starburst summoning seal
//   2. `frost_valkyrie_echo`  — Glacial-sapphire Valkyrie Echo: crystalline lance-halberd + twin ice-shard
//                               halo crescents + spiral frost ribbons over a hexagonal frost-compass ground seal
//   3. `tempest_drake_echo`   — Storm-cobalt Sky-Drake Echo: horned drake head/neck crest + jagged twin
//                               thunder-wings + crackling plasma-arc ribbons over a turbine-rune ground seal
//   4. `nightlord_reaper_echo`— Obsidian-amethyst Nightlord Echo: crescent-crowned eclipse reaper scythe +
//                               floating dark-core eclipse ring + obsidian void-veil ribbons over a shattered
//                               eclipse-gate ground seal
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (feathered wings, beveled greatswords/lances/scythes, horned drake crests,
//     astrolabe & eclipse rings, helical ribbons, grounded starburst/hexagonal/turbine/shattered seals)
//   - Strictly THREE.NormalBlending on every single material (zero bloom washout)
//   - Strictly clamped HDR <= 1.80 (`ECHO_RESONANCE_MAX_HDR = 1.8`) with chromatic anti-whiteout palettes
//   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) + attenuated top-cap rim (1 - ny * ny * 0.85)
//   - Zero per-frame allocations (pre-allocated 16-slot pool, 4 slots per echo kind).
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

export type EchoResonanceKind =
  | 'solar_flare_echo'
  | 'frost_valkyrie_echo'
  | 'tempest_drake_echo'
  | 'nightlord_reaper_echo';

export const ECHO_RESONANCE_KINDS: readonly EchoResonanceKind[] = [
  'solar_flare_echo',
  'frost_valkyrie_echo',
  'tempest_drake_echo',
  'nightlord_reaper_echo',
];

export const ECHO_RESONANCE_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const SYNC_ARRIVE_DURATION = 0.55;
const SYNC_FADE_DURATION = 0.42;

export interface EchoResonanceSpec {
  readonly key: EchoResonanceKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly chromatic HDR palettes (strictly <= 1.80 with deep saturation so ACES never clips to white)
export const ECHO_RESONANCE_SPECS: readonly EchoResonanceSpec[] = [
  {
    key: 'solar_flare_echo',
    label: 'Solar Flare Echo',
    subtitle: 'Dawn Seraph Wings, Floating Greatsword & Astrolabe Rings',
    defaultDuration: 2.6,
    defaultScale: 1.0,
    primaryHdr: [1.56, 0.92, 0.16],
    secondaryHdr: [1.54, 0.30, 0.14],
    darkCoreRgb: [0.09, 0.04, 0.02],
  },
  {
    key: 'frost_valkyrie_echo',
    label: 'Frost Valkyrie Echo',
    subtitle: 'Crystalline Lance-Halberd, Twin Ice Crescents & Frost Ribbons',
    defaultDuration: 2.6,
    defaultScale: 1.0,
    primaryHdr: [0.24, 1.18, 1.62],
    secondaryHdr: [0.44, 1.46, 1.58],
    darkCoreRgb: [0.03, 0.06, 0.12],
  },
  {
    key: 'tempest_drake_echo',
    label: 'Tempest Drake Echo',
    subtitle: 'Horned Sky-Drake Crest, Thunder-Wings & Plasma-Arc Ribbons',
    defaultDuration: 2.5,
    defaultScale: 1.0,
    primaryHdr: [0.22, 0.98, 1.64],
    secondaryHdr: [1.48, 1.08, 0.22],
    darkCoreRgb: [0.04, 0.05, 0.11],
  },
  {
    key: 'nightlord_reaper_echo',
    label: 'Nightlord Reaper Echo',
    subtitle: 'Eclipse Reaper Scythe, Dark-Core Ring & Void-Veil Ribbons',
    defaultDuration: 2.8,
    defaultScale: 1.0,
    primaryHdr: [1.22, 0.32, 1.64],
    secondaryHdr: [1.52, 0.98, 0.22],
    darkCoreRgb: [0.03, 0.015, 0.06],
  },
];

const SPEC_BY_KIND = new Map<EchoResonanceKind, EchoResonanceSpec>(
  ECHO_RESONANCE_SPECS.map((s) => [s.key, s]),
);

export interface EchoResonanceSpawnOpts {
  readonly yaw?: number;
  readonly scale?: number;
  readonly duration?: number;
  readonly colorHex?: number;
}

export interface EchoResonanceEntry {
  readonly id: string | number;
  readonly kind: EchoResonanceKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number;
  readonly scale?: number;
  readonly colorHex?: number;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Attenuated Top-Cap Rim) & Sculpted Echo Helpers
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

/** Strictly clamps every HDR channel to <= ECHO_RESONANCE_MAX_HDR (1.80). */
function setEchoHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = ECHO_RESONANCE_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, ECHO_RESONANCE_MAX_HDR));
}

function resolveEchoColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, ECHO_RESONANCE_MAX_HDR),
      clamp(fallback[1], 0, ECHO_RESONANCE_MAX_HDR),
      clamp(fallback[2], 0, ECHO_RESONANCE_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  // Keep custom overrides strictly <= 1.72 so even 0xffffff never exceeds 1.80
  const boost = Math.min(1.66 / peak, 2.2);
  return [
    clamp(lin[0] * boost, 0, ECHO_RESONANCE_MAX_HDR),
    clamp(lin[1] * boost, 0, ECHO_RESONANCE_MAX_HDR),
    clamp(lin[2] * boost, 0, ECHO_RESONANCE_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * with explicit top-cap rim attenuation (`1 - ny * ny * 0.85`) and sRGB-to-linear decoding
 * (`Math.pow(c, 2.2)`) so top surfaces remain deeply saturated with zero clipped-white blowout.
 */
function bakeEchoSculptedGeo(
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

  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.50;
  const hx = 0.24;
  const hy = 0.70;
  const hz = 0.66;
  const aoStrength = opts.aoStrength ?? 0.24;
  const rimPower = opts.rimPower ?? 1.90;
  const rimStrength = opts.rimStrength ?? 0.44;
  const metallicSpec = opts.metallicSpec ?? 0.36;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.55;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.30 + 0.68 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.50);
    // Explicit top-cap rim attenuation (1 - ny * ny * 0.85) prevents top-face whiteout
    const topCapAtten = 1 - ny * ny * 0.85;
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 12) * metallicSpec * topCapAtten;
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * topCapAtten;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.28 + base[0]), 0, 1.08);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.28 + base[1]), 0, 1.08);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.28 + base[2]), 0, 1.08);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with attenuated top-cap linear vertex shading. */
function buildEchoLoftGeo(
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
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.38,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeEchoSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.38,
  });
}

/**
 * Builds a grounded beveled summoning-seal ring (or open shattered arc) in the XZ plane
 * with bottom vertices strictly at `yBase >= 0.008` and raised crest at `yBase + height`.
 */
function buildEchoGroundSealRingGeo(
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
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const ridgeBias = opts.ridgeBias ?? 0.50;
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const closed = opts.angleStart === undefined && opts.angleEnd === undefined;
  const a0 = opts.angleStart ?? 0;
  const a1 = opts.angleEnd ?? TAU;
  const ringVerts = closed ? sides : sides + 1;

  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < ringVerts; s++) {
    const u = closed ? s / sides : s / sides;
    const a = lerp(a0, a1, u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = Math.max(0.01, innerR * lerp(1, mod, 0.45));
    const ro = Math.max(ri + 0.006, outerR * mod);
    const rm = lerp(ri, ro, ridgeBias);

    pos.push(
      ca * ri, y0, sa * ri,
      ca * rm, yTop, sa * rm,
      ca * ro, y0, sa * ro,
      ca * rm, y0 + height * 0.14, sa * rm,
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
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeEchoSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.44,
    });
  }
  return geo;
}

/**
 * Builds a grounded star-polygon / starburst / turbine-rune seal geometry in XZ (`y >= 0.008`).
 */
function buildEchoStarSealGeo(
  points: number,
  step: number,
  radius: number,
  halfWidth: number,
  yBase: number,
  height: number,
  opts: {
    angleOffset?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const aOff = opts.angleOffset ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < points; i++) {
    const a0 = aOff + (i / points) * TAU;
    const a1 = aOff + (((i + step) % points) / points) * TAU;
    const x0 = Math.cos(a0) * radius;
    const z0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius;
    const z1 = Math.sin(a1) * radius;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const tx = dx / len;
    const tz = dz / len;
    const miter = halfWidth * 0.80;
    const sx0 = x0 - tx * miter;
    const sz0 = z0 - tz * miter;
    const sx1 = x1 + tx * miter;
    const sz1 = z1 + tz * miter;

    const b = pos.length / 3;
    pos.push(
      sx0 + nx * halfWidth, y0, sz0 + nz * halfWidth,
      sx0, yTop, sz0,
      sx0 - nx * halfWidth, y0, sz0 - nz * halfWidth,
      sx1 + nx * halfWidth, y0, sz1 + nz * halfWidth,
      sx1, yTop, sz1,
      sx1 - nx * halfWidth, y0, sz1 - nz * halfWidth,
    );
    idx.push(
      b + 0, b + 1, b + 3, b + 1, b + 4, b + 3,
      b + 1, b + 2, b + 4, b + 2, b + 5, b + 4,
      b + 2, b + 0, b + 5, b + 0, b + 3, b + 5,
      b + 0, b + 2, b + 1,
      b + 3, b + 4, b + 5,
    );
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeEchoSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.44,
    });
  }
  return geo;
}

/**
 * Builds a beveled astrolabe or floating dark-core eclipse ring lying in XY.
 */
function buildEchoRingXYGeo(
  innerR: number,
  outerR: number,
  halfDepth: number,
  sides = 28,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    ridgeBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const ridgeBias = opts.ridgeBias ?? 0.52;
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = Math.max(0.01, innerR * lerp(1, mod, 0.45));
    const ro = Math.max(ri + 0.008, outerR * mod);
    const rm = lerp(ri, ro, ridgeBias);

    pos.push(
      ca * ri, sa * ri, 0,
      ca * rm, sa * rm, halfDepth,
      ca * ro, sa * ro, 0,
      ca * rm, sa * rm, -halfDepth,
    );
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const a = s * 4;
    const b = sn * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeEchoSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.48,
    });
  }
  return geo;
}

/**
 * Builds a sculpted cambered wing feather / jagged thunder-wing pinion extending along +X (`0..length`)
 * with sharp razor tip and diamond spine bevel.
 */
function buildEchoFeatherWingBladeGeo(
  length: number,
  halfW: number,
  halfD: number,
  opts: {
    sweepY?: number;
    camberZ?: number;
    notchU?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const sweepY = opts.sweepY ?? 0.08;
  const camberZ = opts.camberZ ?? 0.04;
  const notchU = opts.notchU ?? 0.34;
  const positions = [
    0, 0, 0,                                                     // 0: wing root
    length * notchU, halfW, camberZ * 0.45,                      // 1: upper leading edge
    length * 0.72, halfW * 0.68 + sweepY * 0.55, camberZ * 0.9,  // 2: upper distal sweep
    length, sweepY, camberZ * 0.65,                              // 3: razor wingtip
    length * 0.68, -halfW * 0.56 + sweepY * 0.35, camberZ * 0.4, // 4: lower trailing barb
    length * 0.28, -halfW * 0.78, camberZ * 0.15,                // 5: lower root shoulder
    length * 0.38, sweepY * 0.22, camberZ * 0.5 + halfD,         // 6: front ridge
    length * 0.38, sweepY * 0.22, camberZ * 0.5 - halfD,         // 7: back ridge
  ];
  const indices = [
    6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0,
    7, 1, 0, 7, 2, 1, 7, 3, 2, 7, 4, 3, 7, 5, 4, 7, 0, 5,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeEchoSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.48,
    });
  }
  return geo;
}

/**
 * Builds a swept 3D beveled crescent blade in XY (`innerR..outerR`, `startAngle..endAngle`) for
 * Valkyrie ice-shard halo crescents and Nightlord reaper scythe blades.
 */
function buildEchoCrescentBladeGeo(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  halfThick: number,
  segs = 20,
  opts: {
    ridgeBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const ridgeBias = opts.ridgeBias ?? 0.56;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = lerp(startAngle, endAngle, u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const belly = Math.pow(Math.sin(u * Math.PI), 0.70);
    const width = (outerR - innerR) * belly;
    const rOut = outerR - (1 - belly) * (outerR - innerR) * 0.16;
    const rIn = Math.max(0.02, rOut - Math.max(0.006, width));
    const rMid = lerp(rIn, rOut, ridgeBias);
    const hz = Math.max(0.004, halfThick * (0.18 + 0.82 * belly));

    pos.push(
      ca * rIn, sa * rIn, 0,
      ca * rMid, sa * rMid, hz,
      ca * rOut, sa * rOut, 0,
      ca * rMid, sa * rMid, -hz,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeEchoSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.50,
    });
  }
  return geo;
}

/**
 * Builds a swept 3D beveled helical resonance ribbon spiraling upward (`y >= yStart >= 0.02`)
 * with tapered razor tips for ember helices, frost spirals, plasma arcs, and void-veil ribbons.
 */
function buildEchoHelixRibbonGeo(
  rStart: number,
  rEnd: number,
  yStart: number,
  yEnd: number,
  turns: number,
  bandWidth: number,
  thickness: number,
  segs = 32,
  angleOffset = 0,
  opts: {
    jagAmp?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.02, yStart);
  const jag = opts.jagAmp ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = angleOffset + u * turns * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const belly = Math.pow(Math.sin(u * Math.PI), 0.65);
    const kink = jag > 0 && i > 0 && i < segs ? (i % 2 === 0 ? 1 : -1) * jag * belly : 0;
    const rad = Math.max(0.04, lerp(rStart, rEnd, u) + kink);
    const y = lerp(y0, yEnd, u);
    const hw = Math.max(0.005, bandWidth * 0.5 * (0.14 + 0.86 * belly));
    const ht = Math.max(0.004, thickness * 0.5 * (0.20 + 0.80 * belly));

    const yLo = Math.max(y0, y - hw);
    const yHi = y + hw;
    pos.push(
      ca * (rad - ht), y, sa * (rad - ht),
      ca * rad, yHi, sa * rad,
      ca * (rad + ht), y, sa * (rad + ht),
      ca * rad, yLo, sa * rad,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeEchoSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.46,
    });
  }
  return geo;
}

/**
 * Evaluates the canonical 3-phase spirit-echo combat curve for normalized lifetime u in [0..1]:
 * - Anticipation / Summon Compression:  0.00 <= u < 0.18
 * - Explosive Arrival Overshoot:        0.18 <= u < 0.42 (`easeOutBack`)
 * - Resonant Hover/Strike & Fade:       0.42 <= u <= 1.00 (steady resonance `0.42..0.76`, fade `0.76..1.00`)
 */
function evalEchoPhase(u: number): {
  anticipation: number;
  arrival: number;
  arrivalOvershoot: number;
  resonant: number;
  fade: number;
  visibility: number;
  ribbonWhip: number;
  phaseIndex: 0 | 1 | 2;
} {
  const c = clamp(u, 0, 1);
  if (c < 0.18) {
    const a = c / 0.18;
    return {
      anticipation: smoothstep(0, 1, a),
      arrival: 0,
      arrivalOvershoot: 0,
      resonant: 0,
      fade: 0,
      visibility: lerp(0.32, 0.92, smoothstep(0, 0.45, a)),
      ribbonWhip: lerp(-0.35, -0.78, a),
      phaseIndex: 0,
    };
  }
  if (c < 0.42) {
    const s = (c - 0.18) / 0.24;
    const ov = easeOutBack(s, 2.05);
    // Secondary ribbon whip lags then snaps forward across the arrival overshoot peak
    const whip = Math.sin(s * Math.PI) * 1.15 - (1 - s) * 0.45;
    return {
      anticipation: 1 - smoothstep(0, 0.25, s),
      arrival: easeOutExpo(s),
      arrivalOvershoot: ov,
      resonant: smoothstep(0.55, 1.0, s),
      fade: 0,
      visibility: 1.0,
      ribbonWhip: whip,
      phaseIndex: 1,
    };
  }
  const r = (c - 0.42) / 0.58;
  const fade = smoothstep(0.58, 1.0, r); // steady resonant hover/strike from u=0.42..0.76, then weighted fade
  const whip = Math.sin(r * Math.PI * 3.0) * 0.42 * (1 - fade * 0.7);
  return {
    anticipation: 0,
    arrival: 1.0,
    arrivalOvershoot: lerp(1.0, 0.72, fade),
    resonant: 1 - fade,
    fade,
    visibility: Math.pow(Math.max(0, 1 - fade), 1.45),
    ribbonWhip: whip,
    phaseIndex: 2,
  };
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface EchoResonanceSlot {
  readonly id: number;
  readonly kind: EchoResonanceKind;
  readonly spec: EchoResonanceSpec;
  readonly root: THREE.Group;
  readonly groundSeal: THREE.Group;
  readonly spiritRig: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  mode: 'timed' | 'synced';
  syncKey: string | number | null;
  syncStamp: number;
  syncState: 'arriving' | 'resonant' | 'fading';
  age: number;
  duration: number;
  scale: number;
  yaw: number;
  spawnOrder: number;
  phaseOffset: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface EchoResonanceBuildCtx {
  readonly kind: EchoResonanceKind;
  readonly spec: EchoResonanceSpec;
  readonly root: THREE.Group;
  readonly groundSeal: THREE.Group;
  readonly spiritRig: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted Spirit-Echo Builders & Animators (Spliced from B22 Artisans)
// ============================================================================

// ============================================================================
// B22 Artisan Fragment: Solar Flare Echo & Frost Valkyrie Echo
// Prefix: sf* / SF_* / Sf* (zero-import fragment spliced into echoResonanceVfx.ts)
// ============================================================================

const SF_SOLAR_IRON_BASE = 0x2c1b13;
const SF_SOLAR_IRON_RIM = 0x925422;
const SF_SOLAR_BRONZE_BASE = 0x5c3616;
const SF_SOLAR_BRONZE_RIM = 0xb87224;
const SF_SOLAR_GOLD_BASE = 0x764a1a;
const SF_SOLAR_GOLD_RIM = 0xc9842a;
const SF_SOLAR_HILT_BASE = 0x3b1812;
const SF_SOLAR_HILT_RIM = 0x8e3c22;
const SF_SOLAR_SEAL_BASE = 0x382014;
const SF_SOLAR_SEAL_RIM = 0xa86424;
const SF_SOLAR_CRIMSON_RIM = 0xb45222;

const SF_FROST_SLATE_BASE = 0x1a293c;
const SF_FROST_SLATE_RIM = 0x4b8bb8;
const SF_FROST_STEEL_BASE = 0x587d9c;
const SF_FROST_STEEL_RIM = 0xa8d8f6;
const SF_FROST_OBSIDIAN_BASE = 0x142134;
const SF_FROST_OBSIDIAN_RIM = 0x4388c4;
const SF_FROST_CRYSTAL_BASE = 0x2a6696;
const SF_FROST_CRYSTAL_RIM = 0x82c4ee;

interface SfBladeStation {
  readonly y: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly fullerW: number;
  readonly fullerD: number;
}

const SF_GREATSWORD_STATIONS: readonly SfBladeStation[] = [
  { y: -0.22, halfW: 0.088, halfD: 0.032, fullerW: 0.030, fullerD: 0.014 },
  { y: -0.10, halfW: 0.098, halfD: 0.034, fullerW: 0.034, fullerD: 0.015 },
  { y: 0.14, halfW: 0.084, halfD: 0.030, fullerW: 0.028, fullerD: 0.014 },
  { y: 0.46, halfW: 0.076, halfD: 0.028, fullerW: 0.024, fullerD: 0.013 },
  { y: 0.78, halfW: 0.064, halfD: 0.024, fullerW: 0.018, fullerD: 0.012 },
  { y: 1.02, halfW: 0.038, halfD: 0.016, fullerW: 0.008, fullerD: 0.009 },
  { y: 1.24, halfW: 0.004, halfD: 0.004, fullerW: 0.002, fullerD: 0.003 },
];

interface SfWingPinionSpec {
  readonly length: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly sweepY: number;
  readonly camberZ: number;
  readonly angleZ: number;
  readonly offsetY: number;
  readonly offsetZ: number;
  readonly useGold: boolean;
}

const SF_SOLAR_WING_PINIONS: readonly SfWingPinionSpec[] = [
  { length: 1.54, halfW: 0.132, halfD: 0.028, sweepY: 0.36, camberZ: -0.06, angleZ: 0.56, offsetY: 0.12, offsetZ: -0.02, useGold: true },
  { length: 1.40, halfW: 0.122, halfD: 0.026, sweepY: 0.26, camberZ: -0.05, angleZ: 0.28, offsetY: 0.06, offsetZ: -0.03, useGold: false },
  { length: 1.22, halfW: 0.114, halfD: 0.024, sweepY: 0.16, camberZ: -0.04, angleZ: 0.00, offsetY: 0.00, offsetZ: -0.04, useGold: true },
  { length: 0.98, halfW: 0.102, halfD: 0.022, sweepY: 0.08, camberZ: -0.03, angleZ: -0.28, offsetY: -0.06, offsetZ: -0.05, useGold: false },
  { length: 0.72, halfW: 0.088, halfD: 0.019, sweepY: 0.03, camberZ: -0.02, angleZ: -0.54, offsetY: -0.12, offsetZ: -0.06, useGold: true },
];

interface SfWingPlumeSpec {
  readonly length: number;
  readonly halfW: number;
  readonly sweepY: number;
  readonly angleZ: number;
  readonly offsetY: number;
  readonly offsetZ: number;
  readonly secondary: boolean;
}

const SF_SOLAR_WING_PLUMES: readonly SfWingPlumeSpec[] = [
  { length: 1.46, halfW: 0.072, sweepY: 0.30, angleZ: 0.43, offsetY: 0.09, offsetZ: -0.05, secondary: false },
  { length: 1.30, halfW: 0.068, sweepY: 0.21, angleZ: 0.14, offsetY: 0.03, offsetZ: -0.06, secondary: true },
  { length: 1.10, halfW: 0.062, sweepY: 0.12, angleZ: -0.14, offsetY: -0.03, offsetZ: -0.07, secondary: false },
  { length: 0.84, halfW: 0.056, sweepY: 0.05, angleZ: -0.41, offsetY: -0.09, offsetZ: -0.08, secondary: true },
];

const SF_FROST_HALO_SPIKE_ANGLES: readonly number[] = [
  -2.06, -1.32, -0.54, 0.54, 1.32, 2.06,
];

const SF_FROST_HALO_SPIKE_LENGTHS: readonly number[] = [
  0.42, 0.54, 0.66, 0.66, 0.54, 0.42,
];

/**
 * Builds a double-edged greatsword blade with a recessed central fuller channel (8-vertex faceted profile)
 * tapering cleanly from ricasso to razor point, baked with attenuated top-cap linear vertex shading.
 */
function sfBuildGreatswordBladeGeo(
  stations: readonly SfBladeStation[],
  baseHex: number,
  rimHex: number,
  widthScale = 1.0,
  depthScale = 1.0,
  metallicSpec = 0.54,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = 8;

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const hw = st.halfW * widthScale;
    const hd = st.halfD * depthScale;
    const fw = st.fullerW * widthScale;
    const fd = st.fullerD * depthScale;
    const y = st.y;
    // Counter-clockwise around +Y: +X edge, +X/+Z bevel shoulder, +Z fuller trough, -X/+Z shoulder,
    // -X edge, -X/-Z shoulder, -Z fuller trough, +X/-Z shoulder
    pos.push(
      hw, y, 0,
      fw, y, hd,
      0, y, fd,
      -fw, y, hd,
      -hw, y, 0,
      -fw, y, -hd,
      0, y, -fd,
      fw, y, -hd,
    );
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * stride;
    const b = (i + 1) * stride;
    for (let s = 0; s < stride; s++) {
      const sn = (s + 1) % stride;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  // Cap bottom ricasso
  const botCenter = pos.length / 3;
  pos.push(0, stations[0].y, 0);
  for (let s = 0; s < stride; s++) {
    const sn = (s + 1) % stride;
    idx.push(botCenter, s, sn);
  }

  // Cap razor blade apex
  const last = stations.length - 1;
  const topRow = last * stride;
  const topCenter = pos.length / 3;
  pos.push(0, stations[last].y + 0.045, 0);
  for (let s = 0; s < stride; s++) {
    const sn = (s + 1) % stride;
    idx.push(topCenter, topRow + sn, topRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeEchoSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.22,
    metallicSpec,
  });
}

/**
 * Builds a razor-thin beveled HDR edge seam ribbon hugging one side (`sideSign = +1 | -1`)
 * of the greatsword blade from ricasso to tip.
 */
function sfBuildBladeEdgeSeamGeo(
  stations: readonly SfBladeStation[],
  sideSign: 1 | -1,
  inset = 0.010,
  outset = 0.016,
  halfThick = 0.008,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const rIn = Math.max(0.001, st.halfW - inset);
    const rOut = Math.max(rIn + 0.003, st.halfW + outset);
    const xIn = sideSign * rIn;
    const xOut = sideSign * rOut;
    const xMid = (xIn + xOut) * 0.5;
    const ht = Math.max(0.002, halfThick * (1 - (i / (stations.length - 1)) * 0.65));
    const y = st.y;
    pos.push(
      xIn, y, 0,
      xMid, y, ht,
      xOut, y, 0,
      xMid, y, -ht,
    );
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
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
 * Builds a molten-crimson beveled fuller inlay seam hugging the inner fuller ridge of the blade.
 */
function sfBuildBladeFullerInlayGeo(
  stations: readonly SfBladeStation[],
  sideSign: 1 | -1,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const rIn = Math.max(0.001, st.fullerW * 0.58);
    const rOut = Math.max(rIn + 0.003, st.fullerW * 1.18);
    const xIn = sideSign * rIn;
    const xOut = sideSign * rOut;
    const xMid = (xIn + xOut) * 0.5;
    const hz = Math.max(0.004, st.fullerD + 0.007);
    const y = st.y;
    pos.push(
      xIn, y, 0,
      xMid, y, hz,
      xOut, y, 0,
      xMid, y, -hz,
    );
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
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
 * Builds a tapered faceted 6-sided crystal shard / glacial spear inlay extending along +Y (`0..length`).
 */
function sfBuildCrystalShardGeo(
  length: number,
  maxR: number,
  baseR: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const rings: readonly LoftRing[] = [
    { y: 0.0, rx: baseR, rz: baseR * 0.82 },
    { y: length * 0.18, rx: maxR * 0.92, rz: maxR * 0.72, frontCrest: maxR * 0.24, backCrest: maxR * 0.20, sideFlare: 0.22 },
    { y: length * 0.48, rx: maxR, rz: maxR * 0.68, frontCrest: maxR * 0.28, backCrest: maxR * 0.22, sideFlare: 0.28 },
    { y: length * 0.78, rx: maxR * 0.52, rz: maxR * 0.42, frontCrest: maxR * 0.14, backCrest: maxR * 0.12, sideFlare: 0.18 },
    { y: length, rx: 0.004, rz: 0.004 },
  ];
  return buildEchoLoftGeo(
    rings,
    6,
    shade ? shade.baseHex : SF_FROST_CRYSTAL_BASE,
    shade ? shade.rimHex : SF_FROST_CRYSTAL_RIM,
    {
      capTop: true,
      capBottom: true,
      aoStrength: 0.18,
      metallicSpec: shade?.metallicSpec ?? 0.56,
      bakeColor: Boolean(shade),
    },
  );
}

// ============================================================================
// 3A. Solar Flare Echo (Golden-Crimson Dawn Seraph Crest)
// ============================================================================

function buildSolarFlareEchoSlot(ctx: EchoResonanceBuildCtx): void {
  const { groundSeal, spiritRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // --- 1. Grounded Starburst Summoning Seal (strictly y = 0.008..0.036) ---
  const sealOuter = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.92, 1.18, 0.008, 0.022, 48, {
        crestFreq: 8,
        crestAmp: 0.075,
        ridgeBias: 0.48,
        shade: { baseHex: SF_SOLAR_SEAL_BASE, rimHex: SF_SOLAR_SEAL_RIM, metallicSpec: 0.50 },
      }),
    ),
    shadedMat,
  );
  sealOuter.name = 'sf_solar_seal_outer';
  groundSeal.add(sealOuter);

  const sealDarkLip = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.83, 0.93, 0.010, 0.014, 32, {
        crestFreq: 8,
        crestAmp: 0.04,
      }),
    ),
    darkCoreMat,
  );
  sealDarkLip.name = 'sf_solar_seal_lip';
  groundSeal.add(sealDarkLip);

  const sealStar = new THREE.Mesh(
    trackGeo(
      buildEchoStarSealGeo(8, 3, 0.94, 0.028, 0.016, 0.014, {
        shade: { baseHex: SF_SOLAR_GOLD_BASE, rimHex: SF_SOLAR_GOLD_RIM, metallicSpec: 0.54 },
      }),
    ),
    shadedMat,
  );
  sealStar.name = 'sf_solar_seal_star';
  groundSeal.add(sealStar);
  parts.sealStar = sealStar;

  const sealStarGlow = new THREE.Mesh(
    trackGeo(
      buildEchoStarSealGeo(8, 3, 0.90, 0.012, 0.020, 0.010, {
        angleOffset: Math.PI / 8,
      }),
    ),
    secondaryMat,
  );
  sealStarGlow.name = 'sf_solar_seal_star_glow';
  groundSeal.add(sealStarGlow);
  parts.sealStarGlow = sealStarGlow;

  const sealInnerCorona = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.46, 0.57, 0.022, 0.012, 36, {
        crestFreq: 8,
        crestAmp: 0.055,
      }),
    ),
    primaryMat,
  );
  sealInnerCorona.name = 'sf_solar_seal_corona';
  groundSeal.add(sealInnerCorona);

  const sealCenterDais = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.14, 0.34, 0.014, 0.018, 24, {
        crestFreq: 8,
        crestAmp: 0.06,
        shade: { baseHex: SF_SOLAR_BRONZE_BASE, rimHex: SF_SOLAR_BRONZE_RIM, metallicSpec: 0.52 },
      }),
    ),
    shadedMat,
  );
  sealCenterDais.name = 'sf_solar_seal_dais';
  groundSeal.add(sealCenterDais);

  // --- 2. Sculpted Floating Dawn Greatsword Silhouette (y ≈ 0.72..2.68) ---
  const swordPivot = new THREE.Group();
  swordPivot.name = 'sf_solar_sword_pivot';
  swordPivot.position.set(0, 1.44, 0.06);
  spiritRig.add(swordPivot);
  parts.swordPivot = swordPivot;

  // Double-edged dark-iron fuller blade (center core)
  const swordFuller = new THREE.Mesh(
    trackGeo(sfBuildGreatswordBladeGeo(SF_GREATSWORD_STATIONS, SF_SOLAR_IRON_BASE, SF_SOLAR_IRON_RIM, 0.88, 1.12, 0.50)),
    shadedMat,
  );
  swordFuller.name = 'sf_solar_sword_fuller';
  swordPivot.add(swordFuller);

  // Burnished-gold beveled outer blade shoulders
  const swordGoldBevel = new THREE.Mesh(
    trackGeo(sfBuildGreatswordBladeGeo(SF_GREATSWORD_STATIONS, SF_SOLAR_GOLD_BASE, SF_SOLAR_GOLD_RIM, 1.04, 0.84, 0.58)),
    shadedMat,
  );
  swordGoldBevel.name = 'sf_solar_sword_gold_bevel';
  swordPivot.add(swordGoldBevel);

  // Dark-core fuller recess channel for crisp contrast against HDR edge seams
  const swordDarkCore = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: -0.18, rx: 0.022, rz: 0.022 },
          { y: 0.20, rx: 0.020, rz: 0.020 },
          { y: 0.68, rx: 0.015, rz: 0.016 },
          { y: 0.96, rx: 0.005, rz: 0.008 },
        ],
        6,
        SF_SOLAR_IRON_BASE,
        SF_SOLAR_IRON_RIM,
        { bakeColor: false },
      ),
    ),
    darkCoreMat,
  );
  swordDarkCore.name = 'sf_solar_sword_dark_core';
  swordPivot.add(swordDarkCore);

  // Razor amber & molten-crimson HDR edge seams along both cutting edges
  const swordEdgeL = new THREE.Mesh(
    trackGeo(sfBuildBladeEdgeSeamGeo(SF_GREATSWORD_STATIONS, -1, 0.008, 0.016, 0.007)),
    primaryMat,
  );
  swordEdgeL.name = 'sf_solar_sword_edge_l';
  swordPivot.add(swordEdgeL);

  const swordEdgeR = new THREE.Mesh(
    trackGeo(sfBuildBladeEdgeSeamGeo(SF_GREATSWORD_STATIONS, 1, 0.008, 0.016, 0.007)),
    primaryMat,
  );
  swordEdgeR.name = 'sf_solar_sword_edge_r';
  swordPivot.add(swordEdgeR);

  const swordInnerRunes = new THREE.Mesh(
    trackGeo(sfBuildBladeFullerInlayGeo(SF_GREATSWORD_STATIONS, 1)),
    secondaryMat,
  );
  swordInnerRunes.name = 'sf_solar_sword_rune_r';
  swordPivot.add(swordInnerRunes);

  const swordInnerRunesL = new THREE.Mesh(
    trackGeo(sfBuildBladeFullerInlayGeo(SF_GREATSWORD_STATIONS, -1)),
    secondaryMat,
  );
  swordInnerRunesL.name = 'sf_solar_sword_rune_l';
  swordPivot.add(swordInnerRunesL);

  // Swept solar wing-guard crossguard (mirrored sculpted bronze wing quillons + central sun hub)
  const quillonGeo = trackGeo(
    buildEchoFeatherWingBladeGeo(0.40, 0.072, 0.032, {
      sweepY: 0.14,
      camberZ: 0.02,
      notchU: 0.30,
      shade: { baseHex: SF_SOLAR_GOLD_BASE, rimHex: SF_SOLAR_GOLD_RIM, metallicSpec: 0.58 },
    }),
  );
  const quillonR = new THREE.Mesh(quillonGeo, shadedMat);
  quillonR.name = 'sf_solar_quillon_r';
  quillonR.position.set(0.03, -0.24, 0);
  quillonR.rotation.z = -0.10;
  swordPivot.add(quillonR);

  const quillonLWrap = new THREE.Group();
  quillonLWrap.position.set(-0.03, -0.24, 0);
  quillonLWrap.rotation.y = Math.PI;
  const quillonL = new THREE.Mesh(quillonGeo, shadedMat);
  quillonL.name = 'sf_solar_quillon_l';
  quillonL.rotation.z = -0.10;
  quillonLWrap.add(quillonL);
  swordPivot.add(quillonLWrap);

  const guardHub = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: -0.32, rx: 0.068, rz: 0.048, frontCrest: 0.024, backCrest: 0.024 },
          { y: -0.24, rx: 0.115, rz: 0.064, frontCrest: 0.036, backCrest: 0.032, sideFlare: 0.24 },
          { y: -0.17, rx: 0.078, rz: 0.048, frontCrest: 0.020, backCrest: 0.020 },
        ],
        8,
        SF_SOLAR_BRONZE_BASE,
        SF_SOLAR_GOLD_RIM,
        { metallicSpec: 0.56 },
      ),
    ),
    shadedMat,
  );
  guardHub.name = 'sf_solar_guard_hub';
  swordPivot.add(guardHub);

  const guardSunCore = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.026, 0.056, 0.042, 16, { crestFreq: 8, crestAmp: 0.12 })),
    secondaryMat,
  );
  guardSunCore.name = 'sf_solar_guard_sun';
  guardSunCore.position.set(0, -0.24, 0);
  swordPivot.add(guardSunCore);

  // Leather-gold faceted hilt grip & sunburst pommel (lowest point y = 1.44 - 0.72 = 0.72)
  const swordHilt = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: -0.60, rx: 0.034, rz: 0.030 },
          { y: -0.52, rx: 0.029, rz: 0.026 },
          { y: -0.44, rx: 0.034, rz: 0.030, frontCrest: 0.008 },
          { y: -0.36, rx: 0.030, rz: 0.027 },
          { y: -0.30, rx: 0.042, rz: 0.036 },
        ],
        8,
        SF_SOLAR_HILT_BASE,
        SF_SOLAR_HILT_RIM,
        { metallicSpec: 0.34 },
      ),
    ),
    shadedMat,
  );
  swordHilt.name = 'sf_solar_sword_hilt';
  swordPivot.add(swordHilt);

  const swordPommel = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: -0.72, rx: 0.008, rz: 0.008 },
          { y: -0.66, rx: 0.056, rz: 0.042, frontCrest: 0.018, backCrest: 0.018, sideFlare: 0.25 },
          { y: -0.59, rx: 0.038, rz: 0.032 },
        ],
        8,
        SF_SOLAR_GOLD_BASE,
        SF_SOLAR_GOLD_RIM,
        { metallicSpec: 0.58 },
      ),
    ),
    shadedMat,
  );
  swordPommel.name = 'sf_solar_sword_pommel';
  swordPivot.add(swordPommel);

  const pommelBurst = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.048, 0.074, 0.016, 16, { crestFreq: 8, crestAmp: 0.16 })),
    primaryMat,
  );
  pommelBurst.name = 'sf_solar_pommel_burst';
  pommelBurst.position.set(0, -0.65, 0);
  swordPivot.add(pommelBurst);

  // --- 3. Sculpted Twin Feathered Solar Wings (5 layered pinions + 4 HDR plumes per side) ---
  const wingLPivot = new THREE.Group();
  wingLPivot.name = 'sf_solar_wing_l';
  wingLPivot.position.set(-0.18, 1.50, -0.05);
  spiritRig.add(wingLPivot);
  parts.wingL = wingLPivot;

  const wingRPivot = new THREE.Group();
  wingRPivot.name = 'sf_solar_wing_r';
  wingRPivot.position.set(0.18, 1.50, -0.05);
  spiritRig.add(wingRPivot);
  parts.wingR = wingRPivot;

  const wingLFlip = new THREE.Group();
  wingLFlip.rotation.y = Math.PI;
  wingLPivot.add(wingLFlip);

  const wingArchGeo = trackGeo(
    buildCurvedHornGeo(
      0.72,
      0.052,
      0.66,
      0.34,
      -0.06,
      10,
      6,
      srgbHexToLinear(SF_SOLAR_GOLD_BASE),
      srgbHexToLinear(SF_SOLAR_GOLD_RIM),
    ),
  );
  bakeEchoSculptedGeo(wingArchGeo, SF_SOLAR_GOLD_BASE, SF_SOLAR_GOLD_RIM, { metallicSpec: 0.56 });

  const wingArchL = new THREE.Mesh(wingArchGeo, shadedMat);
  wingArchL.name = 'sf_solar_wing_arch_l';
  wingArchL.position.set(0, 0.08, 0.01);
  wingLFlip.add(wingArchL);

  const wingArchR = new THREE.Mesh(wingArchGeo, shadedMat);
  wingArchR.name = 'sf_solar_wing_arch_r';
  wingArchR.position.set(0, 0.08, 0.01);
  wingRPivot.add(wingArchR);

  const wingFeathersL: THREE.Object3D[] = [];
  const wingFeathersR: THREE.Object3D[] = [];

  for (let i = 0; i < SF_SOLAR_WING_PINIONS.length; i++) {
    const spec = SF_SOLAR_WING_PINIONS[i];
    const geoR = trackGeo(
      buildEchoFeatherWingBladeGeo(spec.length, spec.halfW, spec.halfD, {
        sweepY: spec.sweepY,
        camberZ: spec.camberZ,
        notchU: 0.32,
        shade: {
          baseHex: spec.useGold ? SF_SOLAR_GOLD_BASE : SF_SOLAR_IRON_BASE,
          rimHex: spec.useGold ? SF_SOLAR_GOLD_RIM : SF_SOLAR_BRONZE_RIM,
          metallicSpec: spec.useGold ? 0.56 : 0.48,
        },
      }),
    );
    const geoL = trackGeo(
      buildEchoFeatherWingBladeGeo(spec.length, spec.halfW, spec.halfD, {
        sweepY: spec.sweepY,
        camberZ: -spec.camberZ,
        notchU: 0.32,
        shade: {
          baseHex: spec.useGold ? SF_SOLAR_GOLD_BASE : SF_SOLAR_IRON_BASE,
          rimHex: spec.useGold ? SF_SOLAR_GOLD_RIM : SF_SOLAR_BRONZE_RIM,
          metallicSpec: spec.useGold ? 0.56 : 0.48,
        },
      }),
    );

    const meshR = new THREE.Mesh(geoR, shadedMat);
    meshR.name = `sf_solar_pinion_r_${i}`;
    meshR.position.set(0.02, spec.offsetY, spec.offsetZ);
    meshR.rotation.z = spec.angleZ;
    wingRPivot.add(meshR);
    wingFeathersR.push(meshR);

    const meshL = new THREE.Mesh(geoL, shadedMat);
    meshL.name = `sf_solar_pinion_l_${i}`;
    meshL.position.set(0.02, spec.offsetY, -spec.offsetZ);
    meshL.rotation.z = spec.angleZ;
    wingLFlip.add(meshL);
    wingFeathersL.push(meshL);
  }

  for (let i = 0; i < SF_SOLAR_WING_PLUMES.length; i++) {
    const pl = SF_SOLAR_WING_PLUMES[i];
    const mat = pl.secondary ? secondaryMat : primaryMat;
    const geoR = trackGeo(
      buildEchoFeatherWingBladeGeo(pl.length, pl.halfW, 0.012, {
        sweepY: pl.sweepY,
        camberZ: -0.045,
        notchU: 0.36,
      }),
    );
    const geoL = trackGeo(
      buildEchoFeatherWingBladeGeo(pl.length, pl.halfW, 0.012, {
        sweepY: pl.sweepY,
        camberZ: 0.045,
        notchU: 0.36,
      }),
    );

    const meshR = new THREE.Mesh(geoR, mat);
    meshR.name = `sf_solar_plume_r_${i}`;
    meshR.position.set(0.04, pl.offsetY, pl.offsetZ);
    meshR.rotation.z = pl.angleZ;
    wingRPivot.add(meshR);

    const meshL = new THREE.Mesh(geoL, mat);
    meshL.name = `sf_solar_plume_l_${i}`;
    meshL.position.set(0.04, pl.offsetY, -pl.offsetZ);
    meshL.rotation.z = pl.angleZ;
    wingLFlip.add(meshL);
  }

  partLists.wingFeathersL = wingFeathersL;
  partLists.wingFeathersR = wingFeathersR;

  // --- 4. Concentric Counter-Tilted Bronze-Gold Astrolabe Rings ---
  const astroHub = new THREE.Group();
  astroHub.name = 'sf_solar_astro_hub';
  astroHub.position.set(0, 1.62, -0.18);
  spiritRig.add(astroHub);
  parts.astroHub = astroHub;

  const astroOuterPivot = new THREE.Group();
  astroOuterPivot.name = 'sf_solar_astro_outer';
  astroHub.add(astroOuterPivot);
  parts.astroOuter = astroOuterPivot;

  const astroOuterRing = new THREE.Mesh(
    trackGeo(
      buildEchoRingXYGeo(0.56, 0.64, 0.030, 36, {
        crestFreq: 12,
        crestAmp: 0.045,
        shade: { baseHex: SF_SOLAR_GOLD_BASE, rimHex: SF_SOLAR_GOLD_RIM, metallicSpec: 0.56 },
      }),
    ),
    shadedMat,
  );
  astroOuterRing.name = 'sf_solar_astro_outer_ring';
  astroOuterPivot.add(astroOuterRing);

  const astroOuterGlow = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.532, 0.564, 0.014, 36)),
    primaryMat,
  );
  astroOuterGlow.name = 'sf_solar_astro_outer_glow';
  astroOuterPivot.add(astroOuterGlow);

  const astroSpokeGeo = trackGeo(
    buildEchoFeatherWingBladeGeo(0.18, 0.032, 0.014, {
      sweepY: 0,
      camberZ: 0,
      shade: { baseHex: SF_SOLAR_BRONZE_BASE, rimHex: SF_SOLAR_GOLD_RIM, metallicSpec: 0.52 },
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const fin = new THREE.Mesh(astroSpokeGeo, shadedMat);
    fin.name = `sf_solar_astro_fin_${i}`;
    fin.position.set(Math.cos(a) * 0.61, Math.sin(a) * 0.61, 0);
    fin.rotation.z = a;
    astroOuterPivot.add(fin);
  }

  const astroInnerPivot = new THREE.Group();
  astroInnerPivot.name = 'sf_solar_astro_inner';
  astroHub.add(astroInnerPivot);
  parts.astroInner = astroInnerPivot;

  const astroInnerRing = new THREE.Mesh(
    trackGeo(
      buildEchoRingXYGeo(0.36, 0.42, 0.024, 32, {
        crestFreq: 8,
        crestAmp: 0.05,
        shade: { baseHex: SF_SOLAR_BRONZE_BASE, rimHex: SF_SOLAR_CRIMSON_RIM, metallicSpec: 0.54 },
      }),
    ),
    shadedMat,
  );
  astroInnerRing.name = 'sf_solar_astro_inner_ring';
  astroInnerPivot.add(astroInnerRing);

  const astroInnerGlow = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.336, 0.362, 0.012, 32)),
    secondaryMat,
  );
  astroInnerGlow.name = 'sf_solar_astro_inner_glow';
  astroInnerPivot.add(astroInnerGlow);

  // --- 5. Ascending Ember Helix (Twin Counter-Phased Dark-Core + Amber/Crimson Ribbons) ---
  const helixPivot = new THREE.Group();
  helixPivot.name = 'sf_solar_helix_pivot';
  spiritRig.add(helixPivot);
  parts.helixPivot = helixPivot;

  const helixCoreA = new THREE.Mesh(
    trackGeo(buildEchoHelixRibbonGeo(0.76, 0.24, 0.14, 2.26, 1.45, 0.084, 0.028, 36, 0)),
    darkCoreMat,
  );
  helixCoreA.name = 'sf_solar_helix_core_a';
  helixPivot.add(helixCoreA);

  const helixAmberA = new THREE.Mesh(
    trackGeo(buildEchoHelixRibbonGeo(0.79, 0.27, 0.16, 2.30, 1.45, 0.050, 0.016, 36, 0.08)),
    primaryMat,
  );
  helixAmberA.name = 'sf_solar_helix_amber_a';
  helixPivot.add(helixAmberA);

  const helixCoreB = new THREE.Mesh(
    trackGeo(buildEchoHelixRibbonGeo(0.72, 0.22, 0.14, 2.22, 1.35, 0.078, 0.025, 36, Math.PI)),
    darkCoreMat,
  );
  helixCoreB.name = 'sf_solar_helix_core_b';
  helixPivot.add(helixCoreB);

  const helixCrimsonB = new THREE.Mesh(
    trackGeo(buildEchoHelixRibbonGeo(0.75, 0.25, 0.16, 2.28, 1.35, 0.046, 0.015, 36, Math.PI + 0.08)),
    secondaryMat,
  );
  helixCrimsonB.name = 'sf_solar_helix_crimson_b';
  helixPivot.add(helixCrimsonB);
}

function animateSolarFlareEcho(slot: EchoResonanceSlot, u: number, t: number): void {
  const phase = evalEchoPhase(u);
  const phi = slot.phaseOffset;
  const vis = phase.visibility;

  // --- Ground Seal (scale Y strictly 1.0 so minY >= 0.008 always) ---
  const sealScale = phase.phaseIndex === 0
    ? lerp(0.46, 0.96, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.96, 1.0, phase.arrival) + (phase.arrivalOvershoot - 1.0) * 0.12
      : lerp(1.0, 0.84, phase.fade);
  slot.groundSeal.scale.set(sealScale, 1.0, sealScale);
  slot.groundSeal.rotation.y = t * 0.36 + phase.anticipation * 0.65 + phase.arrival * 0.90;

  const sealStar = slot.parts.sealStar;
  if (sealStar) sealStar.rotation.y = -t * 0.52;
  const sealStarGlow = slot.parts.sealStarGlow;
  if (sealStarGlow) sealStarGlow.rotation.y = t * 0.68;

  // --- Spirit Rig Heroic Elevation & Breathing ---
  const hoverBob = Math.sin(t * 2.4 + phi) * 0.042 * phase.resonant;
  const rigY = phase.phaseIndex === 0
    ? lerp(0.02, 0.05, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.05, 0.14, clamp(phase.arrivalOvershoot, 0, 1.25))
      : lerp(0.12 + hoverBob, 0.20, phase.fade);
  const rigScale = phase.phaseIndex === 0
    ? lerp(0.78, 0.88, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.88, 1.0, phase.arrival) + Math.max(0, phase.arrivalOvershoot - 1.0) * 0.14
      : lerp(1.0, 0.90, phase.fade);
  slot.spiritRig.position.set(0, rigY, 0);
  slot.spiritRig.scale.setScalar(rigScale);

  // --- Floating Greatsword Poise (rises from anticipation coil into poised strike hover) ---
  const swordPivot = slot.parts.swordPivot;
  if (swordPivot) {
    const swordRise = phase.phaseIndex === 0
      ? lerp(-0.16, -0.06, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(-0.06, 0.06, phase.arrivalOvershoot)
        : Math.sin(t * 2.1 + phi + 0.5) * 0.045 * phase.resonant + phase.fade * 0.08;
    const swordPitch = phase.phaseIndex === 0
      ? lerp(0.24, 0.16, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(0.16, -0.04, phase.arrivalOvershoot)
        : Math.sin(t * 1.7 + phi) * 0.045 * phase.resonant;
    const swordYaw = Math.sin(t * 1.3 + phi) * 0.12 * phase.resonant + phase.anticipation * 0.28;
    swordPivot.position.set(0, 1.44 + swordRise, 0.06 + phase.arrival * 0.04);
    swordPivot.rotation.set(swordPitch, swordYaw, Math.sin(t * 1.5 + phi) * 0.03 * phase.resonant);
  }

  // --- Twin Feathered Solar Wings (coiled tight -> explosive wide snap overshoot -> graceful beat) ---
  const wingL = slot.parts.wingL;
  const wingR = slot.parts.wingR;
  const wingBeat = Math.sin(t * 2.9 + phi) * 0.13 * phase.resonant;
  const wingSweepY = phase.phaseIndex === 0
    ? lerp(-1.02, -0.78, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(-0.78, 0.08, phase.arrivalOvershoot)
      : lerp(0.06 + wingBeat * 0.85, -0.52, phase.fade);
  const wingLiftZ = phase.phaseIndex === 0
    ? lerp(-0.34, -0.22, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(-0.22, 0.14, phase.arrivalOvershoot)
      : lerp(0.06 + wingBeat * 1.15, 0.24, phase.fade);

  if (wingL) {
    wingL.rotation.set(0.06 * phase.anticipation, -wingSweepY, -wingLiftZ);
  }
  if (wingR) {
    wingR.rotation.set(0.06 * phase.anticipation, wingSweepY, wingLiftZ);
  }

  // Secondary feather fan articulation
  const feathersL = slot.partLists.wingFeathersL;
  const feathersR = slot.partLists.wingFeathersR;
  if (feathersL && feathersR) {
    const fanLag = phase.phaseIndex === 1
      ? (phase.arrivalOvershoot - 0.85) * 0.14
      : Math.sin(t * 2.9 + phi - 0.55) * 0.055 * phase.resonant;
    const count = Math.min(feathersL.length, feathersR.length, SF_SOLAR_WING_PINIONS.length);
    for (let i = 0; i < count; i++) {
      const baseAngle = SF_SOLAR_WING_PINIONS[i].angleZ;
      const spread = baseAngle + (2 - i) * 0.035 * fanLag;
      feathersL[i].rotation.z = spread;
      feathersR[i].rotation.z = spread;
    }
  }

  // --- Counter-Rotating Concentric Astrolabe Rings ---
  const astroOuter = slot.parts.astroOuter;
  const astroInner = slot.parts.astroInner;
  const astroScale = phase.phaseIndex === 0
    ? lerp(0.55, 0.82, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.82, 1.0, phase.arrival) + Math.max(0, phase.arrivalOvershoot - 1.0) * 0.16
      : lerp(1.0, 0.76, phase.fade);
  const astroHub = slot.parts.astroHub;
  if (astroHub) astroHub.scale.setScalar(astroScale);
  if (astroOuter) {
    astroOuter.rotation.set(
      0.24 + Math.sin(t * 1.1 + phi) * 0.10,
      0.18 * Math.cos(t * 0.8 + phi),
      t * 0.92 + phase.arrival * 1.1,
    );
  }
  if (astroInner) {
    astroInner.rotation.set(
      -0.30 + Math.cos(t * 1.3 + phi) * 0.12,
      -0.22 * Math.sin(t * 0.9 + phi),
      -t * 1.48 - phase.arrival * 1.4,
    );
  }

  // --- Ascending Ember Helix with Dynamic Ribbon Whip (bounded tilt so minY >= 0.08) ---
  const helixPivot = slot.parts.helixPivot;
  if (helixPivot) {
    const whip = phase.ribbonWhip;
    const radialScale = phase.phaseIndex === 0
      ? lerp(0.76, 0.92, phase.anticipation)
      : phase.phaseIndex === 1
        ? 1.0 + Math.max(0, whip) * 0.12
        : lerp(1.0 + Math.sin(t * 3.1 + phi) * 0.04, 1.18, phase.fade);
    helixPivot.scale.set(radialScale, lerp(0.88, 1.04, phase.arrival), radialScale);
    helixPivot.rotation.set(
      clamp(Math.cos(t * 2.6 + phi) * whip * 0.042, -0.055, 0.055),
      t * 1.75 + whip * 0.88,
      clamp(whip * 0.048, -0.06, 0.06),
    );
  }

  // --- Strictly Clamped Anti-Whiteout HDR & Material Opacity ---
  const pulse = 0.92 + 0.07 * Math.sin(t * 5.2 + phi);
  const hdrGain = phase.phaseIndex === 0
    ? lerp(0.56, 0.82, phase.anticipation)
    : phase.phaseIndex === 1
      ? clamp(lerp(0.82, 0.98, phase.arrival) * (0.96 + 0.04 * clamp(phase.arrivalOvershoot, 0, 1.2)), 0, 0.99)
      : lerp(0.90 * pulse, 0.14, phase.fade);

  setEchoHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    ECHO_RESONANCE_MAX_HDR,
  );
  setEchoHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    ECHO_RESONANCE_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(vis, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.92, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.88, 0, 1);
}

// ============================================================================
// 3B. Frost Valkyrie Echo (Glacial-Sapphire Valkyrie Echo)
// ============================================================================

function buildFrostValkyrieEchoSlot(ctx: EchoResonanceBuildCtx): void {
  const { groundSeal, spiritRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // --- 1. Hexagonal Frost-Compass Ground Seal (strictly y = 0.008..0.036) ---
  const sealHexOuter = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.90, 1.16, 0.008, 0.022, 6, {
        ridgeBias: 0.50,
        shade: { baseHex: SF_FROST_SLATE_BASE, rimHex: SF_FROST_SLATE_RIM, metallicSpec: 0.54 },
      }),
    ),
    shadedMat,
  );
  sealHexOuter.name = 'sf_frost_seal_hex_outer';
  groundSeal.add(sealHexOuter);

  const sealHexDarkLip = new THREE.Mesh(
    trackGeo(buildEchoGroundSealRingGeo(0.81, 0.91, 0.010, 0.014, 6)),
    darkCoreMat,
  );
  sealHexDarkLip.name = 'sf_frost_seal_hex_lip';
  groundSeal.add(sealHexDarkLip);

  const sealFrostStar = new THREE.Mesh(
    trackGeo(
      buildEchoStarSealGeo(6, 2, 0.92, 0.028, 0.016, 0.014, {
        shade: { baseHex: SF_FROST_STEEL_BASE, rimHex: SF_FROST_STEEL_RIM, metallicSpec: 0.56 },
      }),
    ),
    shadedMat,
  );
  sealFrostStar.name = 'sf_frost_seal_star';
  groundSeal.add(sealFrostStar);
  parts.frostStar = sealFrostStar;

  const sealFrostStarGlow = new THREE.Mesh(
    trackGeo(
      buildEchoStarSealGeo(6, 2, 0.88, 0.012, 0.020, 0.010, {
        angleOffset: Math.PI / 6,
      }),
    ),
    secondaryMat,
  );
  sealFrostStarGlow.name = 'sf_frost_seal_star_glow';
  groundSeal.add(sealFrostStarGlow);
  parts.frostStarGlow = sealFrostStarGlow;

  const sealCompassInner = new THREE.Mesh(
    trackGeo(buildEchoGroundSealRingGeo(0.42, 0.53, 0.022, 0.012, 6, { ridgeBias: 0.48 })),
    primaryMat,
  );
  sealCompassInner.name = 'sf_frost_seal_compass_inner';
  groundSeal.add(sealCompassInner);

  const sealAzimuthRing = new THREE.Mesh(
    trackGeo(buildEchoGroundSealRingGeo(0.58, 0.63, 0.018, 0.009, 36)),
    primaryMat,
  );
  sealAzimuthRing.name = 'sf_frost_seal_azimuth';
  groundSeal.add(sealAzimuthRing);

  const sealCenterHex = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.14, 0.30, 0.014, 0.018, 6, {
        shade: { baseHex: SF_FROST_CRYSTAL_BASE, rimHex: SF_FROST_CRYSTAL_RIM, metallicSpec: 0.56 },
      }),
    ),
    shadedMat,
  );
  sealCenterHex.name = 'sf_frost_seal_center';
  groundSeal.add(sealCenterHex);

  // --- 2. Sculpted Crystalline Lance-Halberd (y ≈ 0.45..2.76) ---
  const lancePivot = new THREE.Group();
  lancePivot.name = 'sf_frost_lance_pivot';
  lancePivot.position.set(0, 1.48, 0.06);
  spiritRig.add(lancePivot);
  parts.lancePivot = lancePivot;

  // Tapered cold-iron polearm shaft (local y = -0.90..+0.60 => world 0.58..2.08)
  const lanceShaft = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: -0.90, rx: 0.024, rz: 0.024 },
          { y: -0.58, rx: 0.032, rz: 0.032 },
          { y: -0.24, rx: 0.028, rz: 0.028 },
          { y: 0.08, rx: 0.031, rz: 0.031 },
          { y: 0.38, rx: 0.036, rz: 0.034, frontCrest: 0.010, backCrest: 0.010 },
          { y: 0.60, rx: 0.048, rz: 0.040, frontCrest: 0.016, backCrest: 0.014, sideFlare: 0.20 },
        ],
        8,
        SF_FROST_SLATE_BASE,
        SF_FROST_SLATE_RIM,
        { metallicSpec: 0.52 },
      ),
    ),
    shadedMat,
  );
  lanceShaft.name = 'sf_frost_lance_shaft';
  lancePivot.add(lanceShaft);

  // Faceted counterweight butt-spike (local y = -1.03..-0.88 => world 0.45..0.60)
  const lanceButtSpike = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: -1.03, rx: 0.004, rz: 0.004 },
          { y: -0.94, rx: 0.042, rz: 0.034, sideFlare: 0.24 },
          { y: -0.87, rx: 0.028, rz: 0.026 },
        ],
        6,
        SF_FROST_STEEL_BASE,
        SF_FROST_STEEL_RIM,
        { metallicSpec: 0.58 },
      ),
    ),
    shadedMat,
  );
  lanceButtSpike.name = 'sf_frost_lance_butt';
  lancePivot.add(lanceButtSpike);

  // Sculpted ice-collar bands along shaft
  const collarYs = [-0.72, -0.10, 0.48];
  const collarGeo = trackGeo(
    buildEchoLoftGeo(
      [
        { y: -0.045, rx: 0.036, rz: 0.034 },
        { y: 0.0, rx: 0.054, rz: 0.048, frontCrest: 0.014, backCrest: 0.014, sideFlare: 0.24 },
        { y: 0.045, rx: 0.038, rz: 0.035 },
      ],
      6,
      SF_FROST_STEEL_BASE,
      SF_FROST_CRYSTAL_RIM,
      { metallicSpec: 0.58 },
    ),
  );
  const collarGlowGeo = trackGeo(
    buildEchoLoftGeo(
      [
        { y: -0.014, rx: 0.050, rz: 0.046 },
        { y: 0.0, rx: 0.060, rz: 0.054 },
        { y: 0.014, rx: 0.050, rz: 0.046 },
      ],
      6,
      SF_FROST_CRYSTAL_BASE,
      SF_FROST_CRYSTAL_RIM,
      { bakeColor: false },
    ),
  );
  for (let i = 0; i < collarYs.length; i++) {
    const col = new THREE.Mesh(collarGeo, shadedMat);
    col.name = `sf_frost_lance_collar_${i}`;
    col.position.set(0, collarYs[i], 0);
    lancePivot.add(col);
    if (i > 0) {
      const glow = new THREE.Mesh(collarGlowGeo, primaryMat);
      glow.name = `sf_frost_lance_collar_glow_${i}`;
      glow.position.set(0, collarYs[i], 0);
      lancePivot.add(glow);
    }
  }

  // Long faceted glacial spearhead tip (local y = +0.58..+1.28 => world 2.06..2.76)
  const spearhead = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: 0.58, rx: 0.054, rz: 0.042, frontCrest: 0.018, backCrest: 0.018, sideFlare: 0.26 },
          { y: 0.72, rx: 0.088, rz: 0.044, frontCrest: 0.026, backCrest: 0.024, sideFlare: 0.36 },
          { y: 0.92, rx: 0.062, rz: 0.032, frontCrest: 0.020, backCrest: 0.018, sideFlare: 0.30 },
          { y: 1.12, rx: 0.032, rz: 0.018, frontCrest: 0.010, backCrest: 0.010, sideFlare: 0.22 },
          { y: 1.28, rx: 0.004, rz: 0.004 },
        ],
        6,
        SF_FROST_STEEL_BASE,
        SF_FROST_STEEL_RIM,
        { metallicSpec: 0.68 },
      ),
    ),
    shadedMat,
  );
  spearhead.name = 'sf_frost_spearhead';
  lancePivot.add(spearhead);

  const spearDarkRidge = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: 0.60, rx: 0.020, rz: 0.052 },
          { y: 0.78, rx: 0.022, rz: 0.056 },
          { y: 1.06, rx: 0.010, rz: 0.028 },
          { y: 1.22, rx: 0.003, rz: 0.008 },
        ],
        4,
        SF_FROST_OBSIDIAN_BASE,
        SF_FROST_OBSIDIAN_RIM,
        { bakeColor: false },
      ),
    ),
    darkCoreMat,
  );
  spearDarkRidge.name = 'sf_frost_spear_dark_ridge';
  lancePivot.add(spearDarkRidge);

  const spearGlowInlay = new THREE.Mesh(
    trackGeo(
      buildEchoLoftGeo(
        [
          { y: 0.64, rx: 0.072, rz: 0.014 },
          { y: 0.75, rx: 0.114, rz: 0.016, sideFlare: 0.26 },
          { y: 0.96, rx: 0.078, rz: 0.012, sideFlare: 0.22 },
          { y: 1.24, rx: 0.006, rz: 0.004 },
        ],
        6,
        SF_FROST_CRYSTAL_BASE,
        SF_FROST_CRYSTAL_RIM,
        { bakeColor: false },
      ),
    ),
    primaryMat,
  );
  spearGlowInlay.name = 'sf_frost_spear_glow';
  lancePivot.add(spearGlowInlay);

  // Swept crystalline halberd axe-wing on +X
  const axeWing = new THREE.Mesh(
    trackGeo(
      buildEchoCrescentBladeGeo(0.14, 0.48, -0.94, 0.98, 0.028, 22, {
        ridgeBias: 0.58,
        shade: { baseHex: SF_FROST_STEEL_BASE, rimHex: SF_FROST_STEEL_RIM, metallicSpec: 0.66 },
      }),
    ),
    shadedMat,
  );
  axeWing.name = 'sf_frost_halberd_axe';
  axeWing.position.set(0.02, 0.56, 0);
  lancePivot.add(axeWing);

  const axeDarkRecess = new THREE.Mesh(
    trackGeo(buildEchoCrescentBladeGeo(0.11, 0.24, -0.82, 0.86, 0.020, 18)),
    darkCoreMat,
  );
  axeDarkRecess.name = 'sf_frost_halberd_axe_dark';
  axeDarkRecess.position.set(0.02, 0.56, 0);
  lancePivot.add(axeDarkRecess);

  const axeEdgeGlow = new THREE.Mesh(
    trackGeo(buildEchoCrescentBladeGeo(0.42, 0.51, -0.90, 0.94, 0.013, 20)),
    secondaryMat,
  );
  axeEdgeGlow.name = 'sf_frost_halberd_axe_edge';
  axeEdgeGlow.position.set(0.02, 0.56, 0);
  lancePivot.add(axeEdgeGlow);

  // Frosted counter-beak on -X
  const counterBeakWrap = new THREE.Group();
  counterBeakWrap.position.set(-0.02, 0.58, 0);
  counterBeakWrap.rotation.y = Math.PI;
  lancePivot.add(counterBeakWrap);

  const counterBeak = new THREE.Mesh(
    trackGeo(
      buildEchoFeatherWingBladeGeo(0.42, 0.088, 0.026, {
        sweepY: -0.10,
        camberZ: 0.0,
        notchU: 0.34,
        shade: { baseHex: SF_FROST_STEEL_BASE, rimHex: SF_FROST_STEEL_RIM, metallicSpec: 0.66 },
      }),
    ),
    shadedMat,
  );
  counterBeak.name = 'sf_frost_counter_beak';
  counterBeak.rotation.z = 0.08;
  counterBeakWrap.add(counterBeak);

  const counterBeakGlow = new THREE.Mesh(
    trackGeo(
      buildEchoFeatherWingBladeGeo(0.44, 0.040, 0.011, {
        sweepY: -0.10,
        camberZ: 0.0,
        notchU: 0.34,
      }),
    ),
    primaryMat,
  );
  counterBeakGlow.name = 'sf_frost_counter_beak_glow';
  counterBeakGlow.rotation.z = 0.08;
  counterBeakWrap.add(counterBeakGlow);

  // --- 3. Twin Ice-Shard Halo Crescents (mirrored Valkyrie wing-halo crescents) ---
  const crescentLPivot = new THREE.Group();
  crescentLPivot.name = 'sf_frost_crescent_l';
  crescentLPivot.position.set(-0.12, 1.52, -0.10);
  spiritRig.add(crescentLPivot);
  parts.crescentL = crescentLPivot;

  const crescentRPivot = new THREE.Group();
  crescentRPivot.name = 'sf_frost_crescent_r';
  crescentRPivot.position.set(0.12, 1.52, -0.10);
  spiritRig.add(crescentRPivot);
  parts.crescentR = crescentRPivot;

  const crescentLFlip = new THREE.Group();
  crescentLFlip.rotation.y = Math.PI;
  crescentLPivot.add(crescentLFlip);

  const outerCrescentGeo = trackGeo(
    buildEchoCrescentBladeGeo(0.68, 1.04, -1.06, 1.24, 0.036, 24, {
      ridgeBias: 0.54,
      shade: { baseHex: SF_FROST_OBSIDIAN_BASE, rimHex: SF_FROST_OBSIDIAN_RIM, metallicSpec: 0.58 },
    }),
  );
  const darkCrescentGeo = trackGeo(buildEchoCrescentBladeGeo(0.64, 0.78, -0.94, 1.10, 0.022, 20));
  const rimCrescentGeo = trackGeo(buildEchoCrescentBladeGeo(0.98, 1.07, -1.02, 1.18, 0.015, 22));
  const innerFinGeo = trackGeo(
    buildEchoCrescentBladeGeo(0.46, 0.64, -0.72, 0.90, 0.024, 18, {
      ridgeBias: 0.52,
      shade: { baseHex: SF_FROST_STEEL_BASE, rimHex: SF_FROST_CRYSTAL_RIM, metallicSpec: 0.56 },
    }),
  );
  const innerEdgeGeo = trackGeo(buildEchoCrescentBladeGeo(0.60, 0.66, -0.68, 0.86, 0.012, 18));

  const sides: readonly [THREE.Group, string][] = [
    [crescentLFlip, 'l'],
    [crescentRPivot, 'r'],
  ];
  for (let s = 0; s < sides.length; s++) {
    const parent = sides[s][0];
    const tag = sides[s][1];

    const outerMesh = new THREE.Mesh(outerCrescentGeo, shadedMat);
    outerMesh.name = `sf_frost_crescent_outer_${tag}`;
    parent.add(outerMesh);

    const darkMesh = new THREE.Mesh(darkCrescentGeo, darkCoreMat);
    darkMesh.name = `sf_frost_crescent_dark_${tag}`;
    parent.add(darkMesh);

    const rimMesh = new THREE.Mesh(rimCrescentGeo, primaryMat);
    rimMesh.name = `sf_frost_crescent_rim_${tag}`;
    parent.add(rimMesh);

    const innerMesh = new THREE.Mesh(innerFinGeo, shadedMat);
    innerMesh.name = `sf_frost_crescent_inner_${tag}`;
    innerMesh.position.set(-0.04, 0.02, 0.03);
    parent.add(innerMesh);

    const innerGlow = new THREE.Mesh(innerEdgeGeo, secondaryMat);
    innerGlow.name = `sf_frost_crescent_inner_glow_${tag}`;
    innerGlow.position.set(-0.04, 0.02, 0.03);
    parent.add(innerGlow);
  }

  // --- 4. 6 Radial Faceted Crystal Halo Spikes + Hexagonal Crown Ring ---
  const haloSpikesPivot = new THREE.Group();
  haloSpikesPivot.name = 'sf_frost_halo_spikes';
  haloSpikesPivot.position.set(0, 1.56, -0.18);
  spiritRig.add(haloSpikesPivot);
  parts.haloSpikes = haloSpikesPivot;

  const haloHexRing = new THREE.Mesh(
    trackGeo(
      buildEchoRingXYGeo(0.42, 0.48, 0.022, 6, {
        shade: { baseHex: SF_FROST_STEEL_BASE, rimHex: SF_FROST_CRYSTAL_RIM, metallicSpec: 0.56 },
      }),
    ),
    shadedMat,
  );
  haloHexRing.name = 'sf_frost_halo_hex_ring';
  haloSpikesPivot.add(haloHexRing);

  const spikeList: THREE.Object3D[] = [];
  for (let i = 0; i < SF_FROST_HALO_SPIKE_ANGLES.length; i++) {
    const a = SF_FROST_HALO_SPIKE_ANGLES[i];
    const len = SF_FROST_HALO_SPIKE_LENGTHS[i];
    const holder = new THREE.Group();
    holder.name = `sf_frost_spike_holder_${i}`;
    // Point radially outward from the halo ring (angle 0 = +Y apex)
    holder.rotation.z = a;
    haloSpikesPivot.add(holder);

    const shard = new THREE.Mesh(
      trackGeo(
        sfBuildCrystalShardGeo(len, 0.064, 0.036, {
          baseHex: SF_FROST_CRYSTAL_BASE,
          rimHex: SF_FROST_CRYSTAL_RIM,
          metallicSpec: 0.60,
        }),
      ),
      shadedMat,
    );
    shard.name = `sf_frost_spike_shard_${i}`;
    shard.position.set(0, 0.44, 0);
    holder.add(shard);

    const shardCore = new THREE.Mesh(
      trackGeo(sfBuildCrystalShardGeo(len * 0.88, 0.028, 0.016)),
      i % 2 === 0 ? primaryMat : secondaryMat,
    );
    shardCore.name = `sf_frost_spike_core_${i}`;
    shardCore.position.set(0, 0.46, 0.012);
    holder.add(shardCore);

    spikeList.push(holder);
  }
  partLists.haloSpikes = spikeList;

  // --- 5. Spiral Frost Ribbons (Twin Counter-Phased Glacial-Slate + Sapphire-Cyan Ribbons) ---
  const frostHelixPivot = new THREE.Group();
  frostHelixPivot.name = 'sf_frost_helix_pivot';
  spiritRig.add(frostHelixPivot);
  parts.frostHelix = frostHelixPivot;

  const frostRibbonSlateA = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.76, 0.44, 0.14, 2.34, 1.55, 0.082, 0.028, 36, 0.20, {
        shade: { baseHex: SF_FROST_SLATE_BASE, rimHex: SF_FROST_SLATE_RIM, metallicSpec: 0.52 },
      }),
    ),
    shadedMat,
  );
  frostRibbonSlateA.name = 'sf_frost_ribbon_slate_a';
  frostHelixPivot.add(frostRibbonSlateA);

  const frostRibbonSapphireA = new THREE.Mesh(
    trackGeo(buildEchoHelixRibbonGeo(0.79, 0.47, 0.16, 2.38, 1.55, 0.048, 0.016, 36, 0.27)),
    primaryMat,
  );
  frostRibbonSapphireA.name = 'sf_frost_ribbon_sapphire_a';
  frostHelixPivot.add(frostRibbonSapphireA);

  const frostRibbonCoreB = new THREE.Mesh(
    trackGeo(buildEchoHelixRibbonGeo(0.72, 0.40, 0.14, 2.30, 1.45, 0.076, 0.025, 36, Math.PI + 0.20)),
    darkCoreMat,
  );
  frostRibbonCoreB.name = 'sf_frost_ribbon_core_b';
  frostHelixPivot.add(frostRibbonCoreB);

  const frostRibbonCyanB = new THREE.Mesh(
    trackGeo(buildEchoHelixRibbonGeo(0.75, 0.43, 0.16, 2.35, 1.45, 0.044, 0.015, 36, Math.PI + 0.27)),
    secondaryMat,
  );
  frostRibbonCyanB.name = 'sf_frost_ribbon_cyan_b';
  frostHelixPivot.add(frostRibbonCyanB);
}

function animateFrostValkyrieEcho(slot: EchoResonanceSlot, u: number, t: number): void {
  const phase = evalEchoPhase(u);
  const phi = slot.phaseOffset;
  const vis = phase.visibility;

  // --- Hexagonal Frost-Compass Ground Seal (scale Y strictly 1.0 so minY >= 0.008) ---
  const sealScale = phase.phaseIndex === 0
    ? lerp(0.48, 0.96, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.96, 1.0, phase.arrival) + (phase.arrivalOvershoot - 1.0) * 0.12
      : lerp(1.0, 0.85, phase.fade);
  slot.groundSeal.scale.set(sealScale, 1.0, sealScale);
  slot.groundSeal.rotation.y = -t * 0.30 - phase.anticipation * 0.55 - phase.arrival * 0.78;

  const frostStar = slot.parts.frostStar;
  if (frostStar) frostStar.rotation.y = t * 0.44;
  const frostStarGlow = slot.parts.frostStarGlow;
  if (frostStarGlow) frostStarGlow.rotation.y = -t * 0.62;

  // --- Spirit Rig Heroic Stature Elevation ---
  const hoverBob = Math.sin(t * 2.2 + phi) * 0.038 * phase.resonant;
  const rigY = phase.phaseIndex === 0
    ? lerp(0.02, 0.05, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.05, 0.14, clamp(phase.arrivalOvershoot, 0, 1.25))
      : lerp(0.11 + hoverBob, 0.19, phase.fade);
  const rigScale = phase.phaseIndex === 0
    ? lerp(0.78, 0.88, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.88, 1.0, phase.arrival) + Math.max(0, phase.arrivalOvershoot - 1.0) * 0.13
      : lerp(1.0, 0.90, phase.fade);
  slot.spiritRig.position.set(0, rigY, 0);
  slot.spiritRig.scale.setScalar(rigScale);

  // --- Crystalline Lance-Halberd Valkyrie Guard Poise ---
  const lancePivot = slot.parts.lancePivot;
  if (lancePivot) {
    const lanceRise = phase.phaseIndex === 0
      ? lerp(-0.14, -0.05, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(-0.05, 0.06, phase.arrivalOvershoot)
        : Math.sin(t * 2.0 + phi + 0.6) * 0.042 * phase.resonant + phase.fade * 0.08;
    const lanceTiltZ = phase.phaseIndex === 0
      ? lerp(-0.18, -0.11, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(-0.11, 0.05, phase.arrivalOvershoot)
        : lerp(0.04 + Math.sin(t * 1.4 + phi) * 0.035 * phase.resonant, 0.0, phase.fade);
    const lancePitchX = phase.phaseIndex === 0
      ? lerp(0.20, 0.12, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(0.12, -0.05, phase.arrivalOvershoot)
        : Math.sin(t * 1.6 + phi) * 0.035 * phase.resonant;
    const lanceYaw = phase.phaseIndex === 0
      ? lerp(-0.42, -0.24, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(-0.24, 0.16, phase.arrivalOvershoot)
        : 0.14 + Math.sin(t * 1.2 + phi) * 0.14 * phase.resonant;
    lancePivot.position.set(0, 1.48 + lanceRise, 0.06 + phase.arrival * 0.03);
    lancePivot.rotation.set(lancePitchX, lanceYaw, lanceTiltZ);
  }

  // --- Twin Ice-Shard Halo Crescents (snapping wide open with overshoot on arrival) ---
  const crescentL = slot.parts.crescentL;
  const crescentR = slot.parts.crescentR;
  const crescentBreath = Math.sin(t * 2.5 + phi) * 0.09 * phase.resonant;
  const crescentSpreadY = phase.phaseIndex === 0
    ? lerp(-0.98, -0.72, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(-0.72, 0.10, phase.arrivalOvershoot)
      : lerp(0.06 + crescentBreath, -0.46, phase.fade);
  const crescentFlareZ = phase.phaseIndex === 0
    ? lerp(-0.28, -0.18, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(-0.18, 0.10, phase.arrivalOvershoot)
      : lerp(0.04 + crescentBreath * 0.65, 0.22, phase.fade);
  const crescentOffsetX = phase.phaseIndex === 0
    ? lerp(0.04, 0.08, phase.anticipation)
    : phase.phaseIndex === 1
      ? lerp(0.08, 0.16, clamp(phase.arrivalOvershoot, 0, 1.25))
      : lerp(0.14, 0.09, phase.fade);

  if (crescentL) {
    crescentL.position.set(-crescentOffsetX, 1.52, -0.10);
    crescentL.rotation.set(0.04 * phase.anticipation, -crescentSpreadY, -crescentFlareZ);
  }
  if (crescentR) {
    crescentR.position.set(crescentOffsetX, 1.52, -0.10);
    crescentR.rotation.set(0.04 * phase.anticipation, crescentSpreadY, crescentFlareZ);
  }

  // --- 6 Radial Faceted Crystal Halo Spikes ---
  const haloSpikesPivot = slot.parts.haloSpikes;
  if (haloSpikesPivot) {
    const spikeBloom = phase.phaseIndex === 0
      ? lerp(0.56, 0.80, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(0.80, 1.0, phase.arrival) + Math.max(0, phase.arrivalOvershoot - 1.0) * 0.20
        : lerp(1.0 + Math.sin(t * 2.8 + phi) * 0.03, 0.78, phase.fade);
    haloSpikesPivot.scale.setScalar(spikeBloom);
    haloSpikesPivot.rotation.set(
      0.08 * Math.sin(t * 1.1 + phi),
      0.10 * Math.cos(t * 0.9 + phi),
      Math.sin(t * 0.85 + phi) * 0.08 * phase.resonant,
    );
  }

  const spikeList = slot.partLists.haloSpikes;
  if (spikeList) {
    const count = Math.min(spikeList.length, SF_FROST_HALO_SPIKE_ANGLES.length);
    for (let i = 0; i < count; i++) {
      const shimmer = Math.sin(t * 3.4 + phi + i * 0.95) * 0.045 * phase.resonant;
      spikeList[i].rotation.z = SF_FROST_HALO_SPIKE_ANGLES[i] + shimmer;
    }
  }

  // --- Spiral Frost Ribbons with Dynamic Ribbon Whip (bounded tilt so minY >= 0.08) ---
  const frostHelix = slot.parts.frostHelix;
  if (frostHelix) {
    const whip = phase.ribbonWhip;
    const radialScale = phase.phaseIndex === 0
      ? lerp(0.76, 0.92, phase.anticipation)
      : phase.phaseIndex === 1
        ? 1.0 + Math.max(0, whip) * 0.11
        : lerp(1.0 + Math.sin(t * 2.9 + phi) * 0.04, 1.16, phase.fade);
    frostHelix.scale.set(radialScale, lerp(0.88, 1.04, phase.arrival), radialScale);
    frostHelix.rotation.set(
      clamp(Math.sin(t * 2.4 + phi) * whip * 0.040, -0.055, 0.055),
      -t * 1.65 - whip * 0.86,
      clamp(-whip * 0.046, -0.058, 0.058),
    );
  }

  // --- Strictly Clamped Anti-Whiteout HDR & Material Opacity ---
  const pulse = 0.92 + 0.07 * Math.sin(t * 4.8 + phi);
  const hdrGain = phase.phaseIndex === 0
    ? lerp(0.56, 0.82, phase.anticipation)
    : phase.phaseIndex === 1
      ? clamp(lerp(0.82, 0.98, phase.arrival) * (0.96 + 0.04 * clamp(phase.arrivalOvershoot, 0, 1.2)), 0, 0.99)
      : lerp(0.90 * pulse, 0.14, phase.fade);

  setEchoHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    ECHO_RESONANCE_MAX_HDR,
  );
  setEchoHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    ECHO_RESONANCE_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(vis, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.92, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.88, 0, 1);
}

// ============================================================================
// B22 Spirit-Echo Artisan Fragment: Tempest Drake & Nightlord Reaper Echoes
// Private symbols strictly prefixed with tn / TN_ / Tn.
// ============================================================================

const TN_PALETTE = {
  // Tempest Drake sculpted mid-dark gunmetal, storm-cobalt & burnished brass (linear-safe anti-whiteout)
  drakeArmorBase: 0x304568,
  drakeArmorRim: 0x4ca0e0,
  drakeDeepBase: 0x22324e,
  drakeDeepRim: 0x4088cc,
  drakeBrassBase: 0x765e30,
  drakeBrassRim: 0xd8a642,
  drakeHornBase: 0x384258,
  drakeHornRim: 0xb89652,
  // Nightlord Reaper sculpted obsidian iron, royal void-amethyst, silver-amethyst steel & tarnished gold
  reaperObsidianBase: 0x262038,
  reaperObsidianRim: 0x9e52de,
  reaperVoidPlateBase: 0x382858,
  reaperVoidPlateRim: 0xb262ee,
  reaperBladeSilverBase: 0x7c7498,
  reaperBladeSilverRim: 0xc8b4ee,
  reaperGoldBase: 0x74582a,
  reaperGoldRim: 0xd8a23c,
} as const;

interface TnShadeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
}

/**
 * Builds a grounded beveled polygonal medallion disc in XZ (`y >= yBase >= 0.008`)
 * for central turbine eyes and pitch-ink eclipse void cores.
 */
function tnBuildDiscGeo(
  radius: number,
  yBase: number,
  height: number,
  sides = 24,
  shade?: TnShadeOpts,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const innerR = Math.max(0.02, radius * 0.84);
  const pos: number[] = [];
  const idx: number[] = [];

  // Center top (0) and center bottom (1)
  pos.push(0, yTop, 0, 0, y0, 0);

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(
      ca * innerR, yTop, sa * innerR,
      ca * radius, y0 + height * 0.32, sa * radius,
      ca * radius, y0, sa * radius,
    );
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const a = 2 + s * 3;
    const b = 2 + sn * 3;
    // Top cap
    idx.push(0, b + 0, a + 0);
    // Upper bevel
    idx.push(a + 0, b + 0, a + 1, b + 0, b + 1, a + 1);
    // Rim wall
    idx.push(a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
    // Bottom cap
    idx.push(1, a + 2, b + 2);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeEchoSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.22,
      metallicSpec: shade.metallicSpec ?? 0.42,
    });
  }
  return geo;
}

/**
 * Wraps `buildCurvedHornGeo` with attenuated top-cap sRGB-to-linear shading (or uncolored
 * for HDR/darkCore materials) so curved horns and spars never blow out on upper bevels.
 */
function tnBuildSculptedHornGeo(
  length: number,
  baseR: number,
  curveX: number,
  curveY: number,
  curveZ: number,
  segs: number,
  sides: number,
  shade?: TnShadeOpts,
): THREE.BufferGeometry {
  const geo = buildCurvedHornGeo(
    length,
    baseR,
    curveX,
    curveY,
    curveZ,
    segs,
    sides,
    [0, 0, 0],
    [0, 0, 0],
  );
  if (!shade) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeEchoSculptedGeo(geo, shade.baseHex, shade.rimHex, {
    aoStrength: shade.aoStrength ?? 0.22,
    metallicSpec: shade.metallicSpec ?? 0.44,
  });
}

/**
 * Builds a swept, diamond-beveled razor dorsal fin / rune spike extending along +Y (`0..height`)
 * and sweeping toward `sweepZ` (zero cubic primitives).
 */
function tnBuildSweptFinGeo(
  baseLenZ: number,
  heightY: number,
  sweepZ: number,
  halfThickX: number,
  shade?: TnShadeOpts,
): THREE.BufferGeometry {
  const positions = [
    0, 0, baseLenZ * 0.50,                         // 0: front base
    0, heightY * 0.56, baseLenZ * 0.16 + sweepZ * 0.35, // 1: front-mid ridge
    0, heightY, sweepZ,                            // 2: razor tip
    0, heightY * 0.42, -baseLenZ * 0.38 + sweepZ * 0.65, // 3: trailing barb
    0, 0, -baseLenZ * 0.50,                        // 4: rear base
    halfThickX, heightY * 0.36, sweepZ * 0.28,     // 5: right bevel spine
    -halfThickX, heightY * 0.36, sweepZ * 0.28,    // 6: left bevel spine
  ];
  const indices = [
    5, 0, 1, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 0,
    6, 1, 0, 6, 2, 1, 6, 3, 2, 6, 4, 3, 6, 0, 4,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeEchoSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.20,
      metallicSpec: shade.metallicSpec ?? 0.50,
    });
  }
  return geo;
}

/**
 * Builds a sharp faceted crystal / drake eye / eclipse crown gem (elongated octahedron).
 */
function tnBuildFacetedGemGeo(
  rx: number,
  ry: number,
  rz: number,
  shade?: TnShadeOpts,
): THREE.BufferGeometry {
  const positions = [
    0, ry, 0,
    0, -ry, 0,
    rx, 0, 0,
    0, 0, rz,
    -rx, 0, 0,
    0, 0, -rz,
  ];
  const indices = [
    0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 2, 5,
    1, 2, 3, 1, 3, 4, 1, 4, 5, 1, 5, 2,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeEchoSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.18,
      metallicSpec: shade.metallicSpec ?? 0.55,
    });
  }
  return geo;
}

/**
 * Builds a grounded angular radial fracture wedge in XZ (`y >= yBase >= 0.008`),
 * pointing outward along +X from `rInner` to `rOuter`.
 */
function tnBuildGroundWedgeGeo(
  rInner: number,
  rOuter: number,
  halfWidth: number,
  yBase: number,
  height: number,
  shade?: TnShadeOpts,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.005, height);
  const rMid = lerp(rInner, rOuter, 0.42);
  const positions = [
    rInner, y0, 0,
    rMid, y0, halfWidth,
    rOuter, y0, 0,
    rMid, y0, -halfWidth,
    rMid, yTop, 0,
  ];
  const indices = [
    4, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0,
    0, 2, 1, 0, 3, 2,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeEchoSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.22,
      metallicSpec: shade.metallicSpec ?? 0.46,
    });
  }
  return geo;
}

/**
 * Builds a multi-ring beveled angular Sky-Drake upper skull & elongated tapered snout extending along +Z
 * (`z = -0.16..0.68`, `y = 0.02..0.36`), sculpted from an 8-ring loft rotated into snout orientation.
 */
function tnBuildDrakeSkullGeo(baseHex: number, rimHex: number): THREE.BufferGeometry {
  const rings: readonly LoftRing[] = [
    { y: -0.16, rx: 0.125, rz: 0.115, zOff: -0.02, frontCrest: 0.02, backCrest: 0.03 },
    { y: -0.04, rx: 0.195, rz: 0.165, zOff: -0.045, frontCrest: 0.025, backCrest: 0.065, sideFlare: 0.18 },
    { y: 0.09, rx: 0.205, rz: 0.17, zOff: -0.055, frontCrest: 0.025, backCrest: 0.08, sideFlare: 0.24 },
    { y: 0.23, rx: 0.145, rz: 0.125, zOff: -0.035, frontCrest: 0.02, backCrest: 0.06, sideFlare: 0.14 },
    { y: 0.39, rx: 0.102, rz: 0.090, zOff: -0.02, frontCrest: 0.015, backCrest: 0.055, sideFlare: 0.08 },
    { y: 0.54, rx: 0.066, rz: 0.064, zOff: -0.01, frontCrest: 0.012, backCrest: 0.05 },
    { y: 0.63, rx: 0.038, rz: 0.044, zOff: -0.025, backCrest: 0.036 },
    { y: 0.68, rx: 0.018, rz: 0.024, zOff: -0.03, backCrest: 0.018 },
  ];
  const geo = buildEchoLoftGeo(rings, 8, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
  // Rotate loft axis (+Y) onto forward snout axis (+Z), placing backCrest on top (+Y)
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0.15, 0);
  geo.computeVertexNormals();
  return bakeEchoSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.24,
    metallicSpec: 0.48,
  });
}

/**
 * Builds a separate articulated V-tapered armored Sky-Drake lower mandible extending along +Z
 * (`z = -0.02..0.58`) with a razor-chiseled chin prow.
 */
function tnBuildDrakeJawGeo(baseHex: number, rimHex: number): THREE.BufferGeometry {
  const rings: readonly LoftRing[] = [
    { y: -0.02, rx: 0.135, rz: 0.056, zOff: 0.02, frontCrest: 0.022 },
    { y: 0.12, rx: 0.118, rz: 0.052, zOff: 0.026, frontCrest: 0.040, sideFlare: 0.12 },
    { y: 0.28, rx: 0.086, rz: 0.044, zOff: 0.024, frontCrest: 0.038 },
    { y: 0.44, rx: 0.050, rz: 0.034, zOff: 0.016, frontCrest: 0.034 },
    { y: 0.54, rx: 0.026, rz: 0.024, zOff: 0.008, frontCrest: 0.026 },
    { y: 0.58, rx: 0.012, rz: 0.016, zOff: -0.004, frontCrest: 0.014 },
  ];
  const geo = buildEchoLoftGeo(rings, 6, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, -0.02, 0);
  geo.computeVertexNormals();
  return bakeEchoSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.26,
    metallicSpec: 0.44,
  });
}

/**
 * Evaluates a point along a 2D cubic Bezier curve for the sweeping Grim-Reaper scythe profile.
 */
function tnEvalCubic2D(
  p0x: number, p0y: number,
  p1x: number, p1y: number,
  p2x: number, p2y: number,
  p3x: number, p3y: number,
  u: number,
): [number, number] {
  const inv = 1 - u;
  const b0 = inv * inv * inv;
  const b1 = 3 * inv * inv * u;
  const b2 = 3 * inv * u * u;
  const b3 = u * u * u;
  return [
    b0 * p0x + b1 * p1x + b2 * p2x + b3 * p3x,
    b0 * p0y + b1 * p1y + b2 * p2y + b3 * p3y,
  ];
}

/**
 * Builds a dramatic, asymmetric, wide-sweeping Grim-Reaper curved crescent scythe blade layer
 * extending from the gilded staff collar (`x ≈ -0.05..+0.03, y ≈ 0.40..0.72` in `scythePivot` space)
 * boldly outward to `x ≈ +1.19m` and curving downward into a hooked razor reaper tip (`y ≈ +0.04`).
 */
function tnBuildReaperScytheBladeGeo(opts: {
  readonly tIn: number;
  readonly tOut: number;
  readonly uStart?: number;
  readonly uEnd?: number;
  readonly halfZ: number;
  readonly ridgeT?: number;
  readonly segs?: number;
  readonly shade?: TnShadeOpts;
}): THREE.BufferGeometry {
  const uStart = opts.uStart ?? 0;
  const uEnd = opts.uEnd ?? 1;
  const segs = opts.segs ?? 26;
  const ridgeT = opts.ridgeT ?? 0.54;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const u = lerp(uStart, uEnd, frac);
    // Outer dorsal spine sweeps high & far out (+X) then hooks sharply down into the reaper tip
    const [dx, dy] = tnEvalCubic2D(-0.05, 0.72, 0.42, 1.12, 1.14, 0.88, 1.19, 0.04, u);
    // Concave inner cutting edge starts broad at the forged heel collar and converges into the hooked point
    const [ex, ey] = tnEvalCubic2D(0.03, 0.40, 0.36, 0.74, 0.94, 0.58, 1.19, 0.04, u);

    const ix = lerp(ex, dx, opts.tIn);
    const iy = lerp(ey, dy, opts.tIn);
    const ox = lerp(ex, dx, opts.tOut);
    const oy = lerp(ey, dy, opts.tOut);
    const mx = lerp(ix, ox, ridgeT);
    const my = lerp(iy, oy, ridgeT);
    const taper = Math.pow(Math.max(0.02, 1 - u * 0.92), 0.72);
    const hz = Math.max(0.0025, opts.halfZ * taper);

    pos.push(
      ix, iy, 0,
      mx, my, hz,
      ox, oy, 0,
      mx, my, -hz,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
    }
  }
  // Cap heel and distal end cleanly
  idx.push(0, 1, 2, 0, 2, 3);
  const e = segs * 4;
  idx.push(e, e + 2, e + 1, e, e + 3, e + 2);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeEchoSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.56,
    });
  }
  return geo;
}

// ============================================================================
// 1. TEMPEST DRAKE ECHO — Storm-Cobalt Sky-Drake Echo
// ============================================================================

function buildTempestDrakeEchoSlot(ctx: EchoResonanceBuildCtx): void {
  const { groundSeal, spiritRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // --- A. Grounded Turbine-Rune Seal (y = 0.008..0.032) ---
  const sealTurbineGroup = new THREE.Group();
  sealTurbineGroup.name = 'tn_drake_seal_turbine';
  groundSeal.add(sealTurbineGroup);
  parts.sealTurbine = sealTurbineGroup;

  // Outer gunmetal-brass turbine-rune ring (r = 0.92..1.18, yBase = 0.008)
  const outerRingMesh = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.92, 1.18, 0.008, 0.022, 32, {
        crestFreq: 8,
        crestAmp: 0.045,
        ridgeBias: 0.56,
        shade: { baseHex: TN_PALETTE.drakeArmorBase, rimHex: TN_PALETTE.drakeBrassRim, metallicSpec: 0.50 },
      }),
    ),
    shadedMat,
  );
  sealTurbineGroup.add(outerRingMesh);

  // Outer notched storm-brass rim bezel
  const brassBezelMesh = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(1.13, 1.21, 0.010, 0.016, 32, {
        crestFreq: 16,
        crestAmp: 0.028,
        ridgeBias: 0.52,
        shade: { baseHex: TN_PALETTE.drakeBrassBase, rimHex: TN_PALETTE.drakeBrassRim, metallicSpec: 0.54 },
      }),
    ),
    shadedMat,
  );
  sealTurbineGroup.add(brassBezelMesh);

  // 8-blade swept turbine star (buildEchoStarSealGeo(8, 3, ...), yBase = 0.016)
  const turbineStarMesh = new THREE.Mesh(
    trackGeo(
      buildEchoStarSealGeo(8, 3, 0.96, 0.044, 0.016, 0.014, {
        shade: { baseHex: TN_PALETTE.drakeArmorBase, rimHex: TN_PALETTE.drakeArmorRim, metallicSpec: 0.48 },
      }),
    ),
    shadedMat,
  );
  sealTurbineGroup.add(turbineStarMesh);

  // Counter-spinning inner surge group
  const sealSurgeGroup = new THREE.Group();
  sealSurgeGroup.name = 'tn_drake_seal_surge';
  groundSeal.add(sealSurgeGroup);
  parts.sealSurge = sealSurgeGroup;

  // Luminous electric-cobalt turbine filament star
  const cobaltStarMesh = new THREE.Mesh(
    trackGeo(buildEchoStarSealGeo(8, 3, 0.85, 0.017, 0.020, 0.009, { angleOffset: Math.PI / 8 })),
    primaryMat,
  );
  sealSurgeGroup.add(cobaltStarMesh);

  // Electric-cobalt inner surge ring (yBase = 0.022)
  const innerSurgeMesh = new THREE.Mesh(
    trackGeo(buildEchoGroundSealRingGeo(0.46, 0.61, 0.022, 0.010, 28, { crestFreq: 8, crestAmp: 0.05 })),
    primaryMat,
  );
  sealSurgeGroup.add(innerSurgeMesh);

  // Grounded storm-indigo core disc + amber-gold spark collar
  const coreDiscMesh = new THREE.Mesh(
    trackGeo(tnBuildDiscGeo(0.37, 0.009, 0.012, 16)),
    darkCoreMat,
  );
  groundSeal.add(coreDiscMesh);

  const amberSparkRing = new THREE.Mesh(
    trackGeo(buildEchoGroundSealRingGeo(0.32, 0.40, 0.021, 0.009, 24, { crestFreq: 8, crestAmp: 0.035 })),
    secondaryMat,
  );
  sealSurgeGroup.add(amberSparkRing);

  // --- B. Spirit Rig: Armored Drake Sternum, S-Curved Neck, Horned Skull & Thunder-Wings ---
  const chestPivot = new THREE.Group();
  chestPivot.name = 'tn_drake_chest';
  chestPivot.position.set(0, 0.85, 0);
  spiritRig.add(chestPivot);
  parts.chestPivot = chestPivot;

  // Armored V-tapered muscular cobalt-obsidian drake sternum keel & broad shoulder yoke (world y ≈ 0.69..1.43)
  const sternumRings: readonly LoftRing[] = [
    { y: -0.16, rx: 0.14, rz: 0.12, zOff: -0.02, frontCrest: 0.04, backCrest: 0.03 },
    { y: -0.02, rx: 0.26, rz: 0.21, zOff: 0.04, frontCrest: 0.09, backCrest: 0.06, sideFlare: 0.16 },
    { y: 0.14, rx: 0.34, rz: 0.25, zOff: 0.09, frontCrest: 0.12, backCrest: 0.08, sideFlare: 0.22 },
    { y: 0.30, rx: 0.36, rz: 0.25, zOff: 0.06, frontCrest: 0.10, backCrest: 0.09, sideFlare: 0.24 },
    { y: 0.44, rx: 0.32, rz: 0.22, zOff: -0.01, frontCrest: 0.07, backCrest: 0.08, sideFlare: 0.18 },
    { y: 0.56, rx: 0.22, rz: 0.18, zOff: -0.06, frontCrest: 0.05, backCrest: 0.06 },
  ];
  const sternumMesh = new THREE.Mesh(
    trackGeo(buildEchoLoftGeo(sternumRings, 8, TN_PALETTE.drakeDeepBase, TN_PALETTE.drakeArmorRim, { metallicSpec: 0.48 })),
    shadedMat,
  );
  sternumMesh.name = 'tn_drake_sternum';
  chestPivot.add(sternumMesh);

  // Layered armored chest-collar / gorget plates seamlessly bridging sternum -> neck base -> wing roots
  const collarPlateRings: readonly LoftRing[] = [
    { y: 0.20, rx: 0.37, rz: 0.24, zOff: 0.07, frontCrest: 0.09, backCrest: 0.06, sideFlare: 0.24 },
    { y: 0.34, rx: 0.39, rz: 0.25, zOff: 0.02, frontCrest: 0.10, backCrest: 0.08, sideFlare: 0.26 },
    { y: 0.48, rx: 0.34, rz: 0.22, zOff: -0.05, frontCrest: 0.06, backCrest: 0.07, sideFlare: 0.20 },
  ];
  const chestCollarMesh = new THREE.Mesh(
    trackGeo(buildEchoLoftGeo(collarPlateRings, 8, TN_PALETTE.drakeBrassBase, TN_PALETTE.drakeBrassRim, { metallicSpec: 0.56 })),
    shadedMat,
  );
  chestCollarMesh.name = 'tn_drake_chest_collar';
  chestPivot.add(chestCollarMesh);

  // Muscular drake shoulder pauldrons anchoring sternum/collar directly into left & right wing roots
  const pauldronGeo = trackGeo(
    buildEchoLoftGeo(
      [
        { y: -0.14, rx: 0.11, rz: 0.13, frontCrest: 0.03, backCrest: 0.04, sideFlare: 0.14 },
        { y: 0.00, rx: 0.17, rz: 0.19, frontCrest: 0.05, backCrest: 0.06, sideFlare: 0.24 },
        { y: 0.12, rx: 0.15, rz: 0.16, frontCrest: 0.04, backCrest: 0.05, sideFlare: 0.20 },
        { y: 0.22, rx: 0.08, rz: 0.09, frontCrest: 0.02, backCrest: 0.03 },
      ],
      8,
      TN_PALETTE.drakeArmorBase,
      TN_PALETTE.drakeBrassRim,
      { metallicSpec: 0.54 },
    ),
  );
  const pauldronCrestGeo = trackGeo(
    tnBuildSweptFinGeo(0.24, 0.22, -0.14, 0.028, {
      baseHex: TN_PALETTE.drakeBrassBase,
      rimHex: TN_PALETTE.drakeBrassRim,
      metallicSpec: 0.56,
    }),
  );
  for (let side = -1; side <= 1; side += 2) {
    const pauldron = new THREE.Mesh(pauldronGeo, shadedMat);
    pauldron.name = side < 0 ? 'tn_drake_pauldron_l' : 'tn_drake_pauldron_r';
    pauldron.position.set(side * 0.28, 0.39, -0.06);
    pauldron.rotation.set(0.18, side * -0.24, side * -0.52);
    chestPivot.add(pauldron);

    const pCrest = new THREE.Mesh(pauldronCrestGeo, shadedMat);
    pCrest.name = side < 0 ? 'tn_drake_pauldron_crest_l' : 'tn_drake_pauldron_crest_r';
    pCrest.position.set(side * 0.31, 0.46, -0.10);
    pCrest.rotation.set(-0.26, side * 0.22, side * -0.46);
    chestPivot.add(pCrest);
  }

  // Recessed dark-core vortex chest plate + twin cobalt storm-vent arcs
  const chestCorePlate = new THREE.Mesh(
    trackGeo(tnBuildFacetedGemGeo(0.12, 0.15, 0.055)),
    darkCoreMat,
  );
  chestCorePlate.position.set(0, 0.15, 0.34);
  chestPivot.add(chestCorePlate);

  const chestVentGeo = trackGeo(buildEchoCrescentBladeGeo(0.17, 0.23, -0.75, 0.75, 0.015, 10));
  for (let side = -1; side <= 1; side += 2) {
    const vent = new THREE.Mesh(chestVentGeo, primaryMat);
    vent.position.set(side * 0.08, 0.16, 0.29);
    vent.rotation.y = side * -0.45;
    vent.scale.x = side;
    chestPivot.add(vent);
  }

  // Bolder S-Curved Armored Cobalt-Obsidian Drake Neck (local y = 0.14..1.10 -> world y = 0.99..1.95)
  const neckPivot = new THREE.Group();
  neckPivot.name = 'tn_drake_neck';
  neckPivot.position.set(0, 0.0, 0);
  chestPivot.add(neckPivot);
  parts.neckPivot = neckPivot;

  const neckRings: readonly LoftRing[] = [
    { y: 0.14, rx: 0.22, rz: 0.20, zOff: 0.06, frontCrest: 0.06, backCrest: 0.05, sideFlare: 0.12 },
    { y: 0.32, rx: 0.195, rz: 0.18, zOff: -0.04, frontCrest: 0.055, backCrest: 0.065, sideFlare: 0.12 },
    { y: 0.50, rx: 0.165, rz: 0.16, zOff: -0.18, frontCrest: 0.055, backCrest: 0.075, sideFlare: 0.14 },
    { y: 0.66, rx: 0.150, rz: 0.15, zOff: -0.24, frontCrest: 0.05, backCrest: 0.08, sideFlare: 0.12 },
    { y: 0.80, rx: 0.138, rz: 0.142, zOff: -0.16, frontCrest: 0.045, backCrest: 0.075, sideFlare: 0.10 },
    { y: 0.94, rx: 0.128, rz: 0.135, zOff: 0.02, frontCrest: 0.04, backCrest: 0.06 },
    { y: 1.04, rx: 0.122, rz: 0.128, zOff: 0.15, frontCrest: 0.035, backCrest: 0.05 },
    { y: 1.10, rx: 0.115, rz: 0.122, zOff: 0.23, frontCrest: 0.03, backCrest: 0.04 },
  ];
  const neckMesh = new THREE.Mesh(
    trackGeo(buildEchoLoftGeo(neckRings, 8, TN_PALETTE.drakeArmorBase, TN_PALETTE.drakeArmorRim, { metallicSpec: 0.50 })),
    shadedMat,
  );
  neckMesh.name = 'tn_drake_neck_mesh';
  neckPivot.add(neckMesh);

  // Overlapping sculpted brass-rimmed armored neck scute collars breaking up the S-curve silhouette
  const neckScuteGeo = trackGeo(
    buildEchoLoftGeo(
      [
        { y: -0.05, rx: 0.165, rz: 0.16, frontCrest: 0.065, backCrest: 0.04, sideFlare: 0.16 },
        { y: 0.00, rx: 0.182, rz: 0.175, frontCrest: 0.08, backCrest: 0.05, sideFlare: 0.20 },
        { y: 0.05, rx: 0.155, rz: 0.15, frontCrest: 0.05, backCrest: 0.04, sideFlare: 0.12 },
      ],
      8,
      TN_PALETTE.drakeBrassBase,
      TN_PALETTE.drakeBrassRim,
      { metallicSpec: 0.55 },
    ),
  );
  const neckScuteConfigs: readonly [number, number, number, number][] = [
    [0.44, -0.14, 0.34, 1.08],
    [0.64, -0.23, 0.12, 0.96],
    [0.84, -0.12, -0.34, 0.88],
  ];
  for (let i = 0; i < neckScuteConfigs.length; i++) {
    const [sy, sz, srx, sc] = neckScuteConfigs[i];
    const scute = new THREE.Mesh(neckScuteGeo, shadedMat);
    scute.name = `tn_drake_neck_scute_${i}`;
    scute.position.set(0, sy, sz);
    scute.rotation.x = srx;
    scute.scale.setScalar(sc);
    neckPivot.add(scute);
  }

  // Glowing electric-cobalt throat lightning vein running up the front crest of the S-curved neck
  const throatVeinRings: readonly LoftRing[] = [
    { y: 0.18, rx: 0.046, rz: 0.028, zOff: 0.24 },
    { y: 0.42, rx: 0.038, rz: 0.024, zOff: 0.06 },
    { y: 0.66, rx: 0.034, rz: 0.022, zOff: -0.06 },
    { y: 0.86, rx: 0.030, rz: 0.020, zOff: 0.08 },
    { y: 1.04, rx: 0.024, rz: 0.018, zOff: 0.27 },
  ];
  const throatVeinMesh = new THREE.Mesh(
    trackGeo(buildEchoLoftGeo(throatVeinRings, 6, TN_PALETTE.drakeArmorBase, TN_PALETTE.drakeArmorRim, { bakeColor: false })),
    primaryMat,
  );
  neckPivot.add(throatVeinMesh);

  // 5 Sculpted Dorsal Storm-Fin Plates along the back spine of the S-curved neck + amber lightning spines
  const dorsalConfigs: readonly [number, number, number, number, number][] = [
    [0.34, -0.20, 0.17, 0.25, -0.42],
    [0.52, -0.33, 0.19, 0.31, -0.52],
    [0.68, -0.38, 0.19, 0.32, -0.58],
    [0.84, -0.29, 0.16, 0.27, -0.54],
    [0.98, -0.10, 0.14, 0.22, -0.46],
  ];
  const dorsalFinGeo = trackGeo(
    tnBuildSweptFinGeo(0.16, 0.24, -0.14, 0.024, {
      baseHex: TN_PALETTE.drakeBrassBase,
      rimHex: TN_PALETTE.drakeBrassRim,
      metallicSpec: 0.54,
    }),
  );
  const dorsalBoltGeo = trackGeo(tnBuildSweptFinGeo(0.08, 0.27, -0.18, 0.012));
  for (let i = 0; i < dorsalConfigs.length; i++) {
    const [fy, fz, sx, sy, rx] = dorsalConfigs[i];
    const fin = new THREE.Mesh(dorsalFinGeo, shadedMat);
    fin.position.set(0, fy, fz);
    fin.rotation.x = rx;
    fin.scale.set(1, sy / 0.24, sx / 0.16);
    neckPivot.add(fin);

    if (i === 1 || i === 2 || i === 3) {
      const bolt = new THREE.Mesh(dorsalBoltGeo, secondaryMat);
      bolt.position.set(0, fy + 0.01, fz - 0.02);
      bolt.rotation.x = rx - 0.08;
      bolt.scale.set(1, sy / 0.24, 1);
      neckPivot.add(bolt);
    }
  }

  // --- Articulated Horned Sky-Drake Head (world y ≈ 1.94..2.32, horns to ~2.92) ---
  const headPivot = new THREE.Group();
  headPivot.name = 'tn_drake_head';
  headPivot.position.set(0, 1.09, 0.23);
  neckPivot.add(headPivot);
  parts.headPivot = headPivot;

  // Elongated beveled angular drake skull & sharp predatory snout
  const skullMesh = new THREE.Mesh(
    trackGeo(tnBuildDrakeSkullGeo(TN_PALETTE.drakeArmorBase, TN_PALETTE.drakeArmorRim)),
    shadedMat,
  );
  headPivot.add(skullMesh);

  // Elongated brass nasal ridge crest & rostral horn tip
  const nasalCrest = new THREE.Mesh(
    trackGeo(
      tnBuildSweptFinGeo(0.38, 0.13, -0.14, 0.024, {
        baseHex: TN_PALETTE.drakeBrassBase,
        rimHex: TN_PALETTE.drakeBrassRim,
        metallicSpec: 0.56,
      }),
    ),
    shadedMat,
  );
  nasalCrest.position.set(0, 0.245, 0.34);
  nasalCrest.rotation.x = -0.18;
  headPivot.add(nasalCrest);

  // Sculpted predatory brow ridges framing the storm-gold eyes at 3/4 view
  const browRidgeGeo = trackGeo(
    buildEchoFeatherWingBladeGeo(0.24, 0.044, 0.020, {
      sweepY: 0.05,
      camberZ: 0.02,
      notchU: 0.36,
      shade: { baseHex: TN_PALETTE.drakeBrassBase, rimHex: TN_PALETTE.drakeBrassRim, metallicSpec: 0.56 },
    }),
  );
  const eyeSocketGeo = trackGeo(tnBuildFacetedGemGeo(0.036, 0.040, 0.105));
  // Enlarged, fiercely angled glowing storm-gold eyes (`secondaryMat`)
  const eyeGeo = trackGeo(tnBuildFacetedGemGeo(0.038, 0.036, 0.095));
  for (let side = -1; side <= 1; side += 2) {
    const brow = new THREE.Mesh(browRidgeGeo, shadedMat);
    brow.name = side < 0 ? 'tn_drake_brow_l' : 'tn_drake_brow_r';
    brow.position.set(side * 0.115, 0.245, 0.25);
    brow.rotation.set(0.18, side * -1.18, side * 0.26);
    if (side < 0) brow.scale.z = -1;
    headPivot.add(brow);

    const socket = new THREE.Mesh(eyeSocketGeo, darkCoreMat);
    socket.position.set(side * 0.128, 0.195, 0.21);
    socket.rotation.set(0.14, side * 0.42, side * -0.28);
    headPivot.add(socket);

    const eye = new THREE.Mesh(eyeGeo, secondaryMat);
    eye.name = side < 0 ? 'tn_drake_eye_l' : 'tn_drake_eye_r';
    eye.position.set(side * 0.144, 0.196, 0.22);
    eye.rotation.set(0.14, side * 0.42, side * -0.28);
    headPivot.add(eye);
  }

  // Sculpted upper fangs framing the roaring maw
  const fangGeo = trackGeo(
    tnBuildFacetedGemGeo(0.015, 0.052, 0.016, {
      baseHex: TN_PALETTE.drakeBrassRim,
      rimHex: TN_PALETTE.drakeArmorRim,
      metallicSpec: 0.50,
    }),
  );
  for (let side = -1; side <= 1; side += 2) {
    const upperFang = new THREE.Mesh(fangGeo, shadedMat);
    upperFang.position.set(side * 0.062, 0.085, 0.48);
    upperFang.rotation.x = 0.18;
    headPivot.add(upperFang);
  }

  // Hinged elongated lower jaw + sculpted chin-crest spur + inner plasma maw glow
  const jawPivot = new THREE.Group();
  jawPivot.name = 'tn_drake_jaw';
  jawPivot.position.set(0, 0.05, 0.02);
  headPivot.add(jawPivot);
  parts.jawPivot = jawPivot;

  const jawMesh = new THREE.Mesh(
    trackGeo(tnBuildDrakeJawGeo(TN_PALETTE.drakeDeepBase, TN_PALETTE.drakeArmorRim)),
    shadedMat,
  );
  jawPivot.add(jawMesh);

  const jawChinCrest = new THREE.Mesh(
    trackGeo(
      tnBuildSweptFinGeo(0.24, 0.12, -0.10, 0.020, {
        baseHex: TN_PALETTE.drakeBrassBase,
        rimHex: TN_PALETTE.drakeBrassRim,
        metallicSpec: 0.56,
      }),
    ),
    shadedMat,
  );
  jawChinCrest.name = 'tn_drake_jaw_crest';
  jawChinCrest.position.set(0, -0.05, 0.36);
  jawChinCrest.rotation.x = Math.PI + 0.18;
  jawPivot.add(jawChinCrest);

  for (let side = -1; side <= 1; side += 2) {
    const lowerFang = new THREE.Mesh(fangGeo, shadedMat);
    lowerFang.position.set(side * 0.048, 0.025, 0.42);
    lowerFang.scale.setScalar(0.82);
    lowerFang.rotation.x = -0.15;
    jawPivot.add(lowerFang);
  }

  const mawGlow = new THREE.Mesh(
    trackGeo(tnBuildFacetedGemGeo(0.062, 0.028, 0.19)),
    primaryMat,
  );
  mawGlow.position.set(0, 0.015, 0.25);
  jawPivot.add(mawGlow);

  // Twin dramatic backward-sweeping curved drake horns (`buildCurvedHornGeo`, rising to world y ≈ 2.82)
  const mainHornGeoL = trackGeo(
    tnBuildSculptedHornGeo(0.62, 0.064, -0.28, 0.08, -0.46, 12, 7, {
      baseHex: TN_PALETTE.drakeHornBase,
      rimHex: TN_PALETTE.drakeBrassRim,
      metallicSpec: 0.50,
    }),
  );
  const mainHornGeoR = trackGeo(
    tnBuildSculptedHornGeo(0.62, 0.064, 0.28, 0.08, -0.46, 12, 7, {
      baseHex: TN_PALETTE.drakeHornBase,
      rimHex: TN_PALETTE.drakeBrassRim,
      metallicSpec: 0.50,
    }),
  );
  const hornL = new THREE.Mesh(mainHornGeoL, shadedMat);
  hornL.position.set(-0.11, 0.24, -0.02);
  headPivot.add(hornL);

  const hornR = new THREE.Mesh(mainHornGeoR, shadedMat);
  hornR.position.set(0.11, 0.24, -0.02);
  headPivot.add(hornR);

  // Secondary swept cheek horns + central electric-cobalt crown lightning crest
  const cheekHornGeoL = trackGeo(
    tnBuildSculptedHornGeo(0.32, 0.036, -0.22, -0.02, -0.24, 8, 6, {
      baseHex: TN_PALETTE.drakeBrassBase,
      rimHex: TN_PALETTE.drakeBrassRim,
      metallicSpec: 0.52,
    }),
  );
  const cheekHornGeoR = trackGeo(
    tnBuildSculptedHornGeo(0.32, 0.036, 0.22, -0.02, -0.24, 8, 6, {
      baseHex: TN_PALETTE.drakeBrassBase,
      rimHex: TN_PALETTE.drakeBrassRim,
      metallicSpec: 0.52,
    }),
  );
  const cheekL = new THREE.Mesh(cheekHornGeoL, shadedMat);
  cheekL.position.set(-0.16, 0.12, -0.04);
  headPivot.add(cheekL);

  const cheekR = new THREE.Mesh(cheekHornGeoR, shadedMat);
  cheekR.position.set(0.16, 0.12, -0.04);
  headPivot.add(cheekR);

  const crownCrest = new THREE.Mesh(
    trackGeo(tnBuildSweptFinGeo(0.20, 0.34, -0.24, 0.016)),
    primaryMat,
  );
  crownCrest.position.set(0, 0.28, -0.04);
  headPivot.add(crownCrest);

  // --- Jagged Twin Thunder-Wings (`wingL`, `wingR` at world y ≈ 1.45) ---
  const wingSparGeo = trackGeo(
    tnBuildSculptedHornGeo(0.92, 0.056, 0.42, 0.08, -0.18, 10, 7, {
      baseHex: TN_PALETTE.drakeBrassBase,
      rimHex: TN_PALETTE.drakeBrassRim,
      metallicSpec: 0.54,
    }),
  );
  const pinionConfigs: readonly {
    len: number;
    hw: number;
    hd: number;
    sweepY: number;
    camberZ: number;
    x: number;
    y: number;
    z: number;
    rz: number;
    ry: number;
    brass: boolean;
  }[] = [
    { len: 1.24, hw: 0.150, hd: 0.028, sweepY: 0.20, camberZ: -0.08, x: 0.18, y: 0.22, z: -0.02, rz: 0.44, ry: -0.14, brass: false },
    { len: 1.14, hw: 0.136, hd: 0.025, sweepY: 0.14, camberZ: -0.06, x: 0.14, y: 0.11, z: -0.04, rz: 0.20, ry: -0.20, brass: true },
    { len: 0.98, hw: 0.122, hd: 0.022, sweepY: 0.09, camberZ: -0.05, x: 0.10, y: 0.00, z: -0.06, rz: -0.06, ry: -0.24, brass: false },
    { len: 0.78, hw: 0.102, hd: 0.020, sweepY: 0.04, camberZ: -0.04, x: 0.06, y: -0.10, z: -0.07, rz: -0.32, ry: -0.28, brass: true },
  ];

  const pinionGeos = pinionConfigs.map((cfg) =>
    trackGeo(
      buildEchoFeatherWingBladeGeo(cfg.len, cfg.hw, cfg.hd, {
        sweepY: cfg.sweepY,
        camberZ: cfg.camberZ,
        notchU: 0.30,
        shade: {
          baseHex: cfg.brass ? TN_PALETTE.drakeBrassBase : TN_PALETTE.drakeArmorBase,
          rimHex: cfg.brass ? TN_PALETTE.drakeBrassRim : TN_PALETTE.drakeArmorRim,
          metallicSpec: cfg.brass ? 0.54 : 0.48,
        },
      }),
    ),
  );

  const boltConfigs: readonly {
    len: number;
    hw: number;
    sweepY: number;
    x: number;
    y: number;
    z: number;
    rz: number;
    ry: number;
    isAmber: boolean;
  }[] = [
    { len: 1.30, hw: 0.062, sweepY: 0.22, x: 0.20, y: 0.24, z: 0.01, rz: 0.50, ry: -0.10, isAmber: false },
    { len: 1.18, hw: 0.054, sweepY: 0.16, x: 0.16, y: 0.15, z: 0.01, rz: 0.30, ry: -0.16, isAmber: true },
    { len: 1.02, hw: 0.048, sweepY: 0.10, x: 0.12, y: 0.04, z: 0.00, rz: 0.06, ry: -0.20, isAmber: false },
    { len: 0.82, hw: 0.044, sweepY: 0.05, x: 0.08, y: -0.06, z: -0.01, rz: -0.20, ry: -0.24, isAmber: true },
  ];

  const boltGeos = boltConfigs.map((cfg) =>
    trackGeo(
      buildEchoFeatherWingBladeGeo(cfg.len, cfg.hw, 0.014, {
        sweepY: cfg.sweepY,
        camberZ: -0.05,
        notchU: 0.24,
      }),
    ),
  );

  // Sculpted armored wing-root shoulder socket seamlessly bridging pauldron -> wing spar
  const wingSocketGeo = trackGeo(
    buildEchoLoftGeo(
      [
        { y: -0.10, rx: 0.10, rz: 0.11, frontCrest: 0.02, backCrest: 0.03 },
        { y: 0.00, rx: 0.135, rz: 0.14, frontCrest: 0.04, backCrest: 0.04, sideFlare: 0.18 },
        { y: 0.11, rx: 0.09, rz: 0.10, frontCrest: 0.02, backCrest: 0.02 },
      ],
      8,
      TN_PALETTE.drakeBrassBase,
      TN_PALETTE.drakeBrassRim,
      { metallicSpec: 0.56 },
    ),
  );

  const buildWingSide = (isLeft: boolean): THREE.Group => {
    const wingPivot = new THREE.Group();
    wingPivot.name = isLeft ? 'tn_drake_wingL' : 'tn_drake_wingR';
    // Rooted directly inside the muscular drake shoulder pauldron (zero exposed floating wing spar)
    wingPivot.position.set(isLeft ? -0.25 : 0.25, 0.44, -0.09);
    chestPivot.add(wingPivot);

    const mirrorGroup = new THREE.Group();
    if (isLeft) mirrorGroup.scale.x = -1;
    wingPivot.add(mirrorGroup);

    const wingSocket = new THREE.Mesh(wingSocketGeo, shadedMat);
    wingSocket.name = isLeft ? 'tn_drake_wing_socket_l' : 'tn_drake_wing_socket_r';
    wingSocket.position.set(0.02, 0.02, 0.0);
    wingSocket.rotation.z = -0.65;
    mirrorGroup.add(wingSocket);

    // Armored shoulder spar emerging from inside the muscular shoulder socket diagonally up & out
    const spar = new THREE.Mesh(wingSparGeo, shadedMat);
    spar.position.set(-0.04, -0.02, 0.0);
    spar.rotation.z = -0.92;
    spar.rotation.y = -0.14;
    mirrorGroup.add(spar);

    for (let i = 0; i < pinionConfigs.length; i++) {
      const cfg = pinionConfigs[i];
      const pinion = new THREE.Mesh(pinionGeos[i], shadedMat);
      pinion.position.set(cfg.x, cfg.y, cfg.z);
      pinion.rotation.set(0, cfg.ry, cfg.rz);
      mirrorGroup.add(pinion);
    }

    for (let i = 0; i < boltConfigs.length; i++) {
      const cfg = boltConfigs[i];
      const bolt = new THREE.Mesh(boltGeos[i], cfg.isAmber ? secondaryMat : primaryMat);
      bolt.position.set(cfg.x, cfg.y, cfg.z);
      bolt.rotation.set(0, cfg.ry, cfg.rz);
      mirrorGroup.add(bolt);
    }

    return wingPivot;
  };

  parts.wingL = buildWingSide(true);
  parts.wingR = buildWingSide(false);

  // Subtle notched storm-cobalt halo ring framing the drake silhouette behind the neck
  const stormHalo = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.48, 0.54, 0.018, 28, { crestFreq: 8, crestAmp: 0.065 })),
    primaryMat,
  );
  stormHalo.position.set(0, 0.78, -0.34);
  chestPivot.add(stormHalo);
  parts.stormHalo = stormHalo;

  // --- C. Crackling Plasma-Arc Ribbons (y = 0.09..2.35, wide upper clearance rEnd = 0.58 framing head cleanly) ---
  const ribbonPivot = new THREE.Group();
  ribbonPivot.name = 'tn_drake_ribbons';
  spiritRig.add(ribbonPivot);
  parts.ribbonPivot = ribbonPivot;

  const plasmaCobalt = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.86, 0.58, 0.09, 2.35, 1.45, 0.088, 0.025, 36, 0, {
        jagAmp: 0.065,
      }),
    ),
    primaryMat,
  );
  plasmaCobalt.name = 'tn_drake_plasma_cobalt';
  ribbonPivot.add(plasmaCobalt);

  const plasmaAmber = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.90, 0.62, 0.11, 2.28, 1.35, 0.072, 0.021, 36, Math.PI, {
        jagAmp: 0.065,
      }),
    ),
    secondaryMat,
  );
  plasmaAmber.name = 'tn_drake_plasma_amber';
  ribbonPivot.add(plasmaAmber);

  const plasmaDarkCore = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.80, 0.54, 0.10, 2.12, 1.25, 0.058, 0.018, 28, Math.PI * 0.5, {
        jagAmp: 0.048,
      }),
    ),
    darkCoreMat,
  );
  plasmaDarkCore.name = 'tn_drake_plasma_dark_core';
  ribbonPivot.add(plasmaDarkCore);

  partLists.plasmaRibbons = [plasmaCobalt, plasmaAmber, plasmaDarkCore];
}

function animateTempestDrakeEcho(slot: EchoResonanceSlot, u: number, t: number): void {
  const phase = evalEchoPhase(u);
  const ph = slot.phaseOffset;
  const vis = phase.visibility;

  const sealTurbine = slot.parts.sealTurbine;
  const sealSurge = slot.parts.sealSurge;
  const chestPivot = slot.parts.chestPivot;
  const neckPivot = slot.parts.neckPivot;
  const headPivot = slot.parts.headPivot;
  const jawPivot = slot.parts.jawPivot;
  const wingL = slot.parts.wingL;
  const wingR = slot.parts.wingR;
  const stormHalo = slot.parts.stormHalo;
  const ribbonPivot = slot.parts.ribbonPivot;
  const plasmaRibbons = slot.partLists.plasmaRibbons;

  // Ground seal scale & opposing turbine spin (stays strictly grounded at y = 0)
  const sealScale =
    phase.phaseIndex === 0
      ? lerp(0.56, 0.96, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(0.96, 1.0, phase.arrival) + Math.max(0, phase.arrivalOvershoot - 1) * 0.14
        : lerp(1.0, 0.74, phase.fade);
  slot.groundSeal.position.set(0, 0, 0);
  slot.groundSeal.scale.set(sealScale, 1, sealScale);

  const spinRate = t * 1.45 + ph + phase.arrival * 1.2;
  if (sealTurbine) sealTurbine.rotation.y = spinRate;
  if (sealSurge) sealSurge.rotation.y = -spinRate * 1.65;

  // Keep spiritRig anchored at y = 0 so lowest ribbon vertex stays >= 0.07 across all frames
  slot.spiritRig.position.set(0, 0, 0);
  slot.spiritRig.rotation.set(0, 0, 0);
  slot.spiritRig.scale.set(1, 1, 1);

  const hoverBeat = Math.sin(t * 3.8 + ph);
  const hoverSway = Math.cos(t * 2.1 + ph);
  const crackleA = Math.sin(t * 24.0 + ph * 2.7);
  const crackleB = Math.sin(t * 31.0 + ph * 4.1);
  const oversh = Math.max(0, phase.arrivalOvershoot - 1.0);

  // Chest & neck 3-phase coil -> rearing arrival overshoot -> hover wingbeat
  if (chestPivot) {
    let cy = 0.85;
    let crx = 0;
    let cry = 0;
    let cScale = 1.0;

    if (phase.phaseIndex === 0) {
      cy = lerp(0.68, 0.62, phase.anticipation);
      crx = lerp(0.14, 0.28, phase.anticipation);
      cry = lerp(-0.18, -0.28, phase.anticipation);
      cScale = lerp(0.76, 0.88, phase.anticipation);
    } else if (phase.phaseIndex === 1) {
      cy = lerp(0.62, 0.88, phase.arrival) + oversh * 0.14;
      crx = lerp(0.28, -0.14, phase.arrival) - oversh * 0.24;
      cry = lerp(-0.28, 0.04, phase.arrival) + oversh * 0.12;
      cScale = lerp(0.88, 1.0, phase.arrival) + oversh * 0.11;
    } else {
      cy = 0.86 + hoverBeat * 0.055 + phase.fade * 0.16;
      crx = -0.05 + hoverBeat * 0.06 - phase.fade * 0.12;
      cry = hoverSway * 0.09;
      cScale = lerp(1.0, 0.82, phase.fade);
    }

    chestPivot.position.set(0, cy, 0);
    chestPivot.rotation.set(crx, cry, hoverSway * 0.04 * phase.resonant);
    chestPivot.scale.setScalar(cScale);
  }

  if (neckPivot) {
    const neckPitch =
      phase.phaseIndex === 0
        ? lerp(0.16, 0.30, phase.anticipation)
        : phase.phaseIndex === 1
          ? lerp(0.30, -0.12, phase.arrival) - oversh * 0.20
          : -0.04 - hoverBeat * 0.05;
    neckPivot.rotation.set(neckPitch, hoverSway * 0.07 * phase.resonant, 0);
  }

  // Head rears proudly on arrival overshoot with crackling drake roar jaw snap
  if (headPivot) {
    const headPitch =
      phase.phaseIndex === 0
        ? lerp(0.10, 0.22, phase.anticipation)
        : phase.phaseIndex === 1
          ? lerp(0.22, -0.16, phase.arrival) - oversh * 0.22
          : -0.06 + Math.sin(t * 2.8 + ph) * 0.06;
    const headYaw = phase.phaseIndex === 2 ? Math.sin(t * 1.9 + ph) * 0.14 : 0;
    headPivot.rotation.set(headPitch, headYaw, 0);
  }

  if (jawPivot) {
    const roarOpen =
      phase.phaseIndex === 0
        ? 0.04
        : phase.phaseIndex === 1
          ? 0.08 + Math.sin(clamp((u - 0.18) / 0.24, 0, 1) * Math.PI) * 0.42
          : 0.14 + Math.max(0, hoverBeat) * 0.10;
    jawPivot.rotation.x = roarOpen;
  }

  // Articulated twin thunder-wings: tightly coiled in anticipation -> SNAP wide open on arrival -> rhythmic beat
  if (wingL && wingR) {
    let sweepBackY = 0;
    let flareZ = 0;
    let wingPitchX = 0;

    if (phase.phaseIndex === 0) {
      sweepBackY = lerp(0.72, 0.96, phase.anticipation);
      flareZ = lerp(-0.46, -0.62, phase.anticipation);
      wingPitchX = 0.12;
    } else if (phase.phaseIndex === 1) {
      sweepBackY = lerp(0.96, 0.10, phase.arrival) - oversh * 0.44;
      flareZ = lerp(-0.62, 0.12, phase.arrival) + oversh * 0.34;
      wingPitchX = lerp(0.12, -0.08, phase.arrival);
    } else {
      sweepBackY = 0.14 + hoverBeat * 0.20 - phase.fade * 0.18;
      flareZ = 0.06 + hoverBeat * 0.16 + phase.fade * 0.24;
      wingPitchX = -0.04 + Math.cos(t * 3.8 + ph) * 0.08;
    }

    wingL.rotation.set(wingPitchX, -sweepBackY, -flareZ);
    wingR.rotation.set(wingPitchX, sweepBackY, flareZ);
  }

  if (stormHalo) {
    stormHalo.rotation.z = -t * 2.1 - ph;
    const haloScale =
      phase.phaseIndex === 0
        ? lerp(0.60, 0.86, phase.anticipation)
        : 0.96 + oversh * 0.22 + crackleA * 0.025 * phase.resonant;
    stormHalo.scale.setScalar(haloScale);
  }

  // Crackling plasma-arc ribbons whipping dynamically with phase.ribbonWhip + async crackle pulses
  if (ribbonPivot) {
    const whip = phase.ribbonWhip;
    const ribRadScale =
      phase.phaseIndex === 0
        ? lerp(0.78, 0.68, phase.anticipation)
        : phase.phaseIndex === 1
          ? lerp(0.68, 1.04, phase.arrival) + Math.max(0, whip) * 0.12
          : 1.0 + whip * 0.09 - phase.fade * 0.18;
    const ribHeightScale =
      phase.phaseIndex === 0
        ? lerp(0.78, 0.88, phase.anticipation)
        : phase.phaseIndex === 1
          ? lerp(0.88, 1.05, phase.arrival) + oversh * 0.08
          : 1.0 + Math.sin(t * 4.4 + ph) * 0.035;

    ribbonPivot.rotation.y = t * 2.6 + ph + whip * 0.95;
    ribbonPivot.scale.set(ribRadScale, ribHeightScale, ribRadScale);
  }

  if (plasmaRibbons && plasmaRibbons.length >= 3) {
    const rA = plasmaRibbons[0];
    const rB = plasmaRibbons[1];
    const rC = plasmaRibbons[2];
    const whip = phase.ribbonWhip;
    rA.rotation.y = whip * 0.55 + crackleA * 0.06;
    rA.scale.setScalar(1.0 + crackleA * 0.035);
    rB.rotation.y = -whip * 0.72 + crackleB * 0.08;
    rB.scale.setScalar(1.0 + crackleB * 0.042);
    rC.rotation.y = -t * 0.9 + whip * 0.35;
  }

  // Chromatic anti-whiteout HDR control (active gain <= 1.0 -> default peaks <= 1.64, strictly <= 1.80)
  const primaryGain =
    phase.phaseIndex === 0
      ? lerp(0.62, 0.84, phase.anticipation)
      : phase.phaseIndex === 1
        ? clamp(0.88 + oversh * 0.24, 0, 1.0)
        : clamp((0.86 + 0.07 * crackleA) * vis, 0, 0.96);
  const secondaryGain =
    phase.phaseIndex === 0
      ? lerp(0.58, 0.82, phase.anticipation)
      : phase.phaseIndex === 1
        ? clamp(0.86 + oversh * 0.26, 0, 1.0)
        : clamp((0.82 + 0.11 * Math.max(0, crackleB)) * vis, 0, 0.96);

  setEchoHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primaryGain,
    slot.primaryRgb[1] * primaryGain,
    slot.primaryRgb[2] * primaryGain,
  );
  setEchoHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secondaryGain,
    slot.secondaryRgb[1] * secondaryGain,
    slot.secondaryRgb[2] * secondaryGain,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.92, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.88, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);
}

// ============================================================================
// 2. NIGHTLORD REAPER ECHO — Obsidian-Amethyst Nightlord Echo
// ============================================================================

function buildNightlordReaperEchoSlot(ctx: EchoResonanceBuildCtx): void {
  const { groundSeal, spiritRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // --- A. Grounded Shattered Eclipse-Gate Seal (y = 0.008..0.032) ---
  const sealGateGroup = new THREE.Group();
  sealGateGroup.name = 'tn_reaper_seal_gate';
  groundSeal.add(sealGateGroup);
  parts.sealGate = sealGateGroup;

  // 3 broken concentric obsidian-gold arc segments with explicit fracture gaps (yBase = 0.008)
  const arcRanges: readonly [number, number][] = [
    [0.14, 1.94],
    [2.24, 4.04],
    [4.34, 6.12],
  ];
  for (let i = 0; i < arcRanges.length; i++) {
    const [a0, a1] = arcRanges[i];
    // Bold shattered obsidian-gold main gate arc
    const mainArc = new THREE.Mesh(
      trackGeo(
        buildEchoGroundSealRingGeo(0.90, 1.18, 0.008, 0.022, 14, {
          crestFreq: 9,
          crestAmp: 0.04,
          ridgeBias: 0.56,
          angleStart: a0,
          angleEnd: a1,
          shade: {
            baseHex: TN_PALETTE.reaperObsidianBase,
            rimHex: TN_PALETTE.reaperGoldRim,
            metallicSpec: 0.50,
          },
        }),
      ),
      shadedMat,
    );
    sealGateGroup.add(mainArc);

    // Luminous amethyst inner fracture rim (yBase = 0.020)
    const amethystRim = new THREE.Mesh(
      trackGeo(
        buildEchoGroundSealRingGeo(0.84, 0.91, 0.020, 0.011, 14, {
          angleStart: a0 + 0.03,
          angleEnd: a1 - 0.03,
        }),
      ),
      primaryMat,
    );
    sealGateGroup.add(amethystRim);

    // Tarnished eclipse-gold outer fracture rim (yBase = 0.021)
    const goldRim = new THREE.Mesh(
      trackGeo(
        buildEchoGroundSealRingGeo(1.16, 1.22, 0.021, 0.009, 14, {
          angleStart: a0 + 0.06,
          angleEnd: a1 - 0.06,
        }),
      ),
      secondaryMat,
    );
    sealGateGroup.add(goldRim);

    // Grounded angular obsidian monolith shard sitting in each fracture gap
    const gapAngle = a1 + 0.15;
    const shard = new THREE.Mesh(
      trackGeo(
        tnBuildGroundWedgeGeo(0.76, 1.24, 0.062, 0.008, 0.022, {
          baseHex: TN_PALETTE.reaperVoidPlateBase,
          rimHex: TN_PALETTE.reaperObsidianRim,
          metallicSpec: 0.48,
        }),
      ),
      shadedMat,
    );
    shard.rotation.y = -gapAngle;
    sealGateGroup.add(shard);
  }

  // Pitch-ink central void disc (`darkCoreMat`, yBase = 0.012)
  const voidDisc = new THREE.Mesh(
    trackGeo(tnBuildDiscGeo(0.68, 0.012, 0.010, 28)),
    darkCoreMat,
  );
  groundSeal.add(voidDisc);

  // Counter-drifting inner eclipse fracture sigil group
  const sealVoidSigil = new THREE.Group();
  sealVoidSigil.name = 'tn_reaper_seal_sigil';
  groundSeal.add(sealVoidSigil);
  parts.sealVoidSigil = sealVoidSigil;

  const innerAmethystHalo = new THREE.Mesh(
    trackGeo(buildEchoGroundSealRingGeo(0.64, 0.72, 0.020, 0.010, 30, { crestFreq: 6, crestAmp: 0.03 })),
    primaryMat,
  );
  sealVoidSigil.add(innerAmethystHalo);

  const innerGoldCrescent = new THREE.Mesh(
    trackGeo(
      buildEchoGroundSealRingGeo(0.36, 0.45, 0.022, 0.009, 20, {
        angleStart: -0.95,
        angleEnd: 2.35,
      }),
    ),
    secondaryMat,
  );
  sealVoidSigil.add(innerGoldCrescent);

  // --- B. Recessed Compact Dark-Core Eclipse Ring (r = 0.40..0.60, centered at y = 1.48, z = -0.34) ---
  const eclipseRingPivot = new THREE.Group();
  eclipseRingPivot.name = 'tn_reaper_eclipse_ring';
  eclipseRingPivot.position.set(0, 1.48, -0.34);
  spiritRig.add(eclipseRingPivot);
  parts.eclipseRingPivot = eclipseRingPivot;

  // Bold pitch-ink beveled eclipse ring (`darkCoreMat`, r = 0.415..0.525)
  const eclipseDarkCore = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.415, 0.525, 0.046, 36)),
    darkCoreMat,
  );
  eclipseRingPivot.add(eclipseDarkCore);

  // Dark-obsidian sculpted bevel trim (`shadedMat`, r = 0.515..0.568)
  const eclipseObsidianTrim = new THREE.Mesh(
    trackGeo(
      buildEchoRingXYGeo(0.515, 0.568, 0.032, 36, {
        crestFreq: 12,
        crestAmp: 0.032,
        shade: {
          baseHex: TN_PALETTE.reaperObsidianBase,
          rimHex: TN_PALETTE.reaperObsidianRim,
          metallicSpec: 0.52,
        },
      }),
    ),
    shadedMat,
  );
  eclipseRingPivot.add(eclipseObsidianTrim);
  parts.eclipseObsidianTrim = eclipseObsidianTrim;

  // 4 compact sculpted obsidian-gold cardinal eclipse spikes mounted on the recessed bevel trim
  const cardinalSpikeGeo = trackGeo(
    tnBuildSweptFinGeo(0.08, 0.11, 0.0, 0.018, {
      baseHex: TN_PALETTE.reaperGoldBase,
      rimHex: TN_PALETTE.reaperGoldRim,
      metallicSpec: 0.55,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) * 0.5;
    const spike = new THREE.Mesh(cardinalSpikeGeo, shadedMat);
    spike.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0);
    spike.rotation.z = a - Math.PI * 0.5;
    eclipseObsidianTrim.add(spike);
  }

  // Razor amethyst-violet outer rim (`primaryMat`, r = 0.565..0.602) counter-rotating independently
  const eclipseOuterRim = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.565, 0.602, 0.016, 36, { crestFreq: 6, crestAmp: 0.035 })),
    primaryMat,
  );
  eclipseRingPivot.add(eclipseOuterRim);
  parts.eclipseOuterRim = eclipseOuterRim;

  // Tarnished eclipse-gold inner rim (`secondaryMat`, r = 0.382..0.422) counter-rotating opposite
  const eclipseInnerRim = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.382, 0.422, 0.018, 32, { crestFreq: 8, crestAmp: 0.03 })),
    secondaryMat,
  );
  eclipseRingPivot.add(eclipseInnerRim);
  parts.eclipseInnerRim = eclipseInnerRim;

  // --- C. Sculpted Crescent-Crowned Eclipse Reaper Scythe (world y ≈ 0.35..2.72, wide blade span X ≈ +0.05..+1.19m) ---
  const scythePivot = new THREE.Group();
  scythePivot.name = 'tn_reaper_scythe';
  scythePivot.position.set(0, 1.38, 0.08);
  spiritRig.add(scythePivot);
  parts.scythePivot = scythePivot;

  // Tall curved dark-obsidian war-scythe haft (local y = -1.03..0.94 -> world y = 0.35..2.32)
  const haftRings: readonly LoftRing[] = [
    { y: -1.03, rx: 0.022, rz: 0.022, xOff: -0.08 },
    { y: -0.86, rx: 0.056, rz: 0.048, xOff: -0.07, frontCrest: 0.016, backCrest: 0.016 },
    { y: -0.60, rx: 0.036, rz: 0.034, xOff: -0.02 },
    { y: -0.26, rx: 0.040, rz: 0.038, xOff: 0.04, sideFlare: 0.08 },
    { y: 0.08, rx: 0.044, rz: 0.042, xOff: 0.06, frontCrest: 0.014, sideFlare: 0.10 },
    { y: 0.38, rx: 0.056, rz: 0.052, xOff: 0.02, frontCrest: 0.020, backCrest: 0.020, sideFlare: 0.14 },
    { y: 0.56, rx: 0.074, rz: 0.066, xOff: -0.02, frontCrest: 0.028, backCrest: 0.026, sideFlare: 0.18 },
    { y: 0.78, rx: 0.082, rz: 0.072, xOff: -0.05, frontCrest: 0.032, backCrest: 0.030, sideFlare: 0.18 },
    { y: 0.94, rx: 0.054, rz: 0.050, xOff: -0.06, frontCrest: 0.020, backCrest: 0.020 },
  ];
  const haftMesh = new THREE.Mesh(
    trackGeo(buildEchoLoftGeo(haftRings, 8, TN_PALETTE.reaperObsidianBase, TN_PALETTE.reaperObsidianRim, { metallicSpec: 0.50 })),
    shadedMat,
  );
  scythePivot.add(haftMesh);

  // Forged tarnished-gold grip, lower blade socket & crown bolster collars
  const collarRings: readonly LoftRing[] = [
    { y: -0.05, rx: 0.062, rz: 0.058, sideFlare: 0.12 },
    { y: 0.00, rx: 0.082, rz: 0.074, frontCrest: 0.024, backCrest: 0.024, sideFlare: 0.20 },
    { y: 0.06, rx: 0.062, rz: 0.058, sideFlare: 0.12 },
  ];
  const collarGeo = trackGeo(
    buildEchoLoftGeo(collarRings, 8, TN_PALETTE.reaperGoldBase, TN_PALETTE.reaperGoldRim, { metallicSpec: 0.58 }),
  );
  // Sculpted gilded crescent bolster collar high on the staff (world y ≈ 1.72..1.88)
  const bladeSocketCollar = new THREE.Mesh(collarGeo, shadedMat);
  bladeSocketCollar.name = 'tn_reaper_blade_collar';
  bladeSocketCollar.position.set(0.01, 0.42, 0);
  bladeSocketCollar.scale.set(1.24, 1.48, 1.24);
  scythePivot.add(bladeSocketCollar);

  // Sculpted gilded crescent socket cradle clasping the blade heel onto the staff
  const bladeCrescentBracket = new THREE.Mesh(
    trackGeo(
      buildEchoCrescentBladeGeo(0.16, 0.27, -1.15, 1.28, 0.034, 16, {
        ridgeBias: 0.55,
        shade: {
          baseHex: TN_PALETTE.reaperGoldBase,
          rimHex: TN_PALETTE.reaperGoldRim,
          metallicSpec: 0.60,
        },
      }),
    ),
    shadedMat,
  );
  bladeCrescentBracket.name = 'tn_reaper_crescent_collar';
  bladeCrescentBracket.position.set(-0.08, 0.56, 0);
  scythePivot.add(bladeCrescentBracket);

  // Gothic forged obsidian-gold dorsal counterweight back-spur on -X opposite the reaper blade
  const scytheBackSpur = new THREE.Mesh(
    trackGeo(
      tnBuildSculptedHornGeo(0.34, 0.048, -0.26, 0.06, -0.02, 9, 6, {
        baseHex: TN_PALETTE.reaperGoldBase,
        rimHex: TN_PALETTE.reaperGoldRim,
        metallicSpec: 0.58,
      }),
    ),
    shadedMat,
  );
  scytheBackSpur.name = 'tn_reaper_back_spur';
  scytheBackSpur.position.set(-0.06, 0.56, 0);
  scytheBackSpur.rotation.z = 1.22;
  scythePivot.add(scytheBackSpur);

  const crownCollar = new THREE.Mesh(collarGeo, shadedMat);
  crownCollar.position.set(-0.05, 0.80, 0);
  crownCollar.scale.set(1.18, 1.28, 1.18);
  scythePivot.add(crownCollar);

  const gripCollar = new THREE.Mesh(collarGeo, shadedMat);
  gripCollar.position.set(0.06, 0.06, 0);
  gripCollar.scale.set(0.84, 0.95, 0.84);
  scythePivot.add(gripCollar);

  // Sculpted lower pommel counterweight blade + eclipse-gold pommel gem
  const pommelFin = new THREE.Mesh(
    trackGeo(
      tnBuildSweptFinGeo(0.14, 0.24, -0.06, 0.022, {
        baseHex: TN_PALETTE.reaperVoidPlateBase,
        rimHex: TN_PALETTE.reaperGoldRim,
        metallicSpec: 0.52,
      }),
    ),
    shadedMat,
  );
  pommelFin.position.set(-0.08, -0.88, 0);
  pommelFin.rotation.z = Math.PI;
  scythePivot.add(pommelFin);

  const pommelGem = new THREE.Mesh(
    trackGeo(tnBuildFacetedGemGeo(0.036, 0.064, 0.036)),
    secondaryMat,
  );
  pommelGem.position.set(-0.08, -0.96, 0);
  scythePivot.add(pommelGem);

  // Dramatic Wide-Sweeping Grim-Reaper Crescent Blade extending boldly outside the eclipse ring
  // (span X ≈ -0.05..+1.19m, arcing from world y ≈ 1.78..2.32 and hooking down to a razor tip at y ≈ 1.42)
  const bladeMount = new THREE.Group();
  bladeMount.name = 'tn_reaper_blade';
  bladeMount.position.set(0, 0, 0);
  scythePivot.add(bladeMount);

  // Layer 1: Crisp bright silver-amethyst beveled main scythe blade (`shadedMat`, vividly separates from dark backdrop)
  const bladeSpine = new THREE.Mesh(
    trackGeo(
      tnBuildReaperScytheBladeGeo({
        tIn: 0.08,
        tOut: 0.94,
        uStart: 0.0,
        uEnd: 1.0,
        halfZ: 0.036,
        ridgeT: 0.56,
        segs: 28,
        shade: {
          baseHex: TN_PALETTE.reaperBladeSilverBase,
          rimHex: TN_PALETTE.reaperBladeSilverRim,
          aoStrength: 0.18,
          metallicSpec: 0.56,
        },
      }),
    ),
    shadedMat,
  );
  bladeSpine.name = 'tn_reaper_blade_spine';
  bladeMount.add(bladeSpine);

  // Layer 2: Pitch-ink recessed void fuller channel along the heart of the sweeping blade
  const bladeDarkCore = new THREE.Mesh(
    trackGeo(
      tnBuildReaperScytheBladeGeo({
        tIn: 0.28,
        tOut: 0.58,
        uStart: 0.04,
        uEnd: 0.84,
        halfZ: 0.040,
        ridgeT: 0.50,
        segs: 22,
      }),
    ),
    darkCoreMat,
  );
  bladeDarkCore.name = 'tn_reaper_blade_fuller';
  bladeMount.add(bladeDarkCore);

  // Layer 3: Glowing violet-amethyst razor inner cutting edge (`primaryMat`, strictly <= 1.64 HDR <= 1.72)
  const bladeAmethystEdge = new THREE.Mesh(
    trackGeo(
      tnBuildReaperScytheBladeGeo({
        tIn: -0.03,
        tOut: 0.16,
        uStart: 0.0,
        uEnd: 1.0,
        halfZ: 0.015,
        ridgeT: 0.42,
        segs: 28,
      }),
    ),
    primaryMat,
  );
  bladeAmethystEdge.name = 'tn_reaper_blade_edge';
  bladeMount.add(bladeAmethystEdge);

  // Layer 4: Sleek forged gilded dorsal ridge along the outer back spine of the reaper blade
  const bladeGoldCrest = new THREE.Mesh(
    trackGeo(
      tnBuildReaperScytheBladeGeo({
        tIn: 0.86,
        tOut: 1.05,
        uStart: 0.0,
        uEnd: 0.94,
        halfZ: 0.026,
        ridgeT: 0.56,
        segs: 24,
        shade: {
          baseHex: TN_PALETTE.reaperGoldBase,
          rimHex: TN_PALETTE.reaperGoldRim,
          metallicSpec: 0.60,
        },
      }),
    ),
    shadedMat,
  );
  bladeGoldCrest.name = 'tn_reaper_blade_gold_ridge';
  bladeMount.add(bladeGoldCrest);

  // Layer 5: Luminous tarnished-gold dorsal glint filigree accent (`secondaryMat`)
  const bladeGoldFiligree = new THREE.Mesh(
    trackGeo(
      tnBuildReaperScytheBladeGeo({
        tIn: 0.96,
        tOut: 1.04,
        uStart: 0.04,
        uEnd: 0.86,
        halfZ: 0.011,
        ridgeT: 0.52,
        segs: 22,
      }),
    ),
    secondaryMat,
  );
  bladeGoldFiligree.name = 'tn_reaper_blade_gold_glint';
  bladeMount.add(bladeGoldFiligree);

  // Forged Twin Curved Crescent-Moon Iron Crest Horns atop the Scythe Finial (world y ≈ 2.26..2.66)
  const crownHornL = new THREE.Mesh(
    trackGeo(
      tnBuildSculptedHornGeo(0.36, 0.040, -0.17, 0.05, -0.05, 10, 7, {
        baseHex: TN_PALETTE.reaperVoidPlateBase,
        rimHex: TN_PALETTE.reaperGoldRim,
        metallicSpec: 0.54,
      }),
    ),
    shadedMat,
  );
  crownHornL.position.set(-0.09, 0.90, 0);
  crownHornL.rotation.z = 0.24;
  scythePivot.add(crownHornL);

  const crownHornR = new THREE.Mesh(
    trackGeo(
      tnBuildSculptedHornGeo(0.36, 0.040, 0.17, 0.05, -0.05, 10, 7, {
        baseHex: TN_PALETTE.reaperVoidPlateBase,
        rimHex: TN_PALETTE.reaperGoldRim,
        metallicSpec: 0.54,
      }),
    ),
    shadedMat,
  );
  crownHornR.position.set(-0.03, 0.90, 0);
  crownHornR.rotation.z = -0.24;
  scythePivot.add(crownHornR);

  // Floating eclipse-gold crown diamond & amethyst crown ring cradled between the twin lunar horns
  const crownGem = new THREE.Mesh(
    trackGeo(tnBuildFacetedGemGeo(0.050, 0.090, 0.044)),
    secondaryMat,
  );
  crownGem.position.set(-0.06, 1.12, 0);
  scythePivot.add(crownGem);
  parts.crownGem = crownGem;

  const crownHalo = new THREE.Mesh(
    trackGeo(buildEchoRingXYGeo(0.105, 0.140, 0.012, 18)),
    primaryMat,
  );
  crownHalo.position.set(-0.06, 1.12, 0);
  scythePivot.add(crownHalo);
  parts.crownHalo = crownHalo;

  // --- D. Obsidian Void-Veil Ribbons (y = 0.09..2.38) ---
  const veilPivot = new THREE.Group();
  veilPivot.name = 'tn_reaper_veils';
  spiritRig.add(veilPivot);
  parts.veilPivot = veilPivot;

  const veilDarkA = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.82, 0.36, 0.09, 2.38, 1.35, 0.135, 0.024, 38, 0, {
        jagAmp: 0.016,
      }),
    ),
    darkCoreMat,
  );
  veilPivot.add(veilDarkA);

  const veilEdgeA = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.84, 0.38, 0.10, 2.38, 1.35, 0.042, 0.015, 38, 0.07, {
        jagAmp: 0.020,
      }),
    ),
    primaryMat,
  );
  veilPivot.add(veilEdgeA);

  const veilDarkB = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.76, 0.32, 0.11, 2.32, 1.45, 0.120, 0.022, 38, Math.PI, {
        jagAmp: 0.016,
      }),
    ),
    darkCoreMat,
  );
  veilPivot.add(veilDarkB);

  const veilEdgeB = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.78, 0.34, 0.12, 2.32, 1.45, 0.036, 0.014, 38, Math.PI + 0.07, {
        jagAmp: 0.018,
      }),
    ),
    secondaryMat,
  );
  veilPivot.add(veilEdgeB);

  const veilSculptWeave = new THREE.Mesh(
    trackGeo(
      buildEchoHelixRibbonGeo(0.68, 0.28, 0.14, 2.14, 1.15, 0.062, 0.018, 30, Math.PI * 0.5, {
        shade: {
          baseHex: TN_PALETTE.reaperVoidPlateBase,
          rimHex: TN_PALETTE.reaperVoidPlateRim,
          metallicSpec: 0.48,
        },
      }),
    ),
    shadedMat,
  );
  veilPivot.add(veilSculptWeave);

  partLists.voidVeils = [veilDarkA, veilEdgeA, veilDarkB, veilEdgeB, veilSculptWeave];
}

function animateNightlordReaperEcho(slot: EchoResonanceSlot, u: number, t: number): void {
  const phase = evalEchoPhase(u);
  const ph = slot.phaseOffset;
  const vis = phase.visibility;

  const sealGate = slot.parts.sealGate;
  const sealVoidSigil = slot.parts.sealVoidSigil;
  const eclipseRingPivot = slot.parts.eclipseRingPivot;
  const eclipseObsidianTrim = slot.parts.eclipseObsidianTrim;
  const eclipseOuterRim = slot.parts.eclipseOuterRim;
  const eclipseInnerRim = slot.parts.eclipseInnerRim;
  const scythePivot = slot.parts.scythePivot;
  const crownGem = slot.parts.crownGem;
  const crownHalo = slot.parts.crownHalo;
  const veilPivot = slot.parts.veilPivot;
  const voidVeils = slot.partLists.voidVeils;

  // Grounded shattered eclipse-gate seal (strictly y = 0)
  const sealScale =
    phase.phaseIndex === 0
      ? lerp(0.58, 0.96, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(0.96, 1.0, phase.arrival) + Math.max(0, phase.arrivalOvershoot - 1) * 0.12
        : lerp(1.0, 0.72, phase.fade);
  slot.groundSeal.position.set(0, 0, 0);
  slot.groundSeal.scale.set(sealScale, 1, sealScale);

  if (sealGate) sealGate.rotation.y = t * 0.42 + ph;
  if (sealVoidSigil) sealVoidSigil.rotation.y = -t * 1.15 - ph;

  // Keep spiritRig anchored at y = 0 so lowest ribbon vertex stays >= 0.07 across all frames
  slot.spiritRig.position.set(0, 0, 0);
  slot.spiritRig.rotation.set(0, 0, 0);
  slot.spiritRig.scale.set(1, 1, 1);

  const hoverWave = Math.sin(t * 2.4 + ph);
  const driftWave = Math.cos(t * 1.65 + ph);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + ph);
  const oversh = Math.max(0, phase.arrivalOvershoot - 1.0);

  // Floating dark-core eclipse ring counter-rotating cleanly recessed behind the scythe (z = -0.34)
  if (eclipseRingPivot) {
    let ringScale = 1.0;
    let ringY = 1.48;
    let ringTiltX = 0;

    if (phase.phaseIndex === 0) {
      ringScale = lerp(0.68, 0.90, phase.anticipation);
      ringY = lerp(1.38, 1.44, phase.anticipation);
      ringTiltX = lerp(0.24, 0.12, phase.anticipation);
    } else if (phase.phaseIndex === 1) {
      ringScale = lerp(0.90, 1.0, phase.arrival) + oversh * 0.16;
      ringY = lerp(1.44, 1.50, phase.arrival) + oversh * 0.06;
      ringTiltX = lerp(0.12, -0.05, phase.arrival);
    } else {
      ringScale = lerp(1.0, 0.76, phase.fade) + hoverWave * 0.025;
      ringY = 1.48 + hoverWave * 0.055 + phase.fade * 0.14;
      ringTiltX = driftWave * 0.08;
    }

    eclipseRingPivot.position.set(0, ringY, -0.34);
    eclipseRingPivot.rotation.set(ringTiltX, driftWave * 0.12 * phase.resonant, 0);
    eclipseRingPivot.scale.setScalar(ringScale);
  }

  if (eclipseObsidianTrim) eclipseObsidianTrim.rotation.z = t * 0.52 + ph;
  if (eclipseOuterRim) eclipseOuterRim.rotation.z = -t * 1.48 - ph;
  if (eclipseInnerRim) eclipseInnerRim.rotation.z = t * 1.92 + ph * 0.5;

  // Crescent-crowned eclipse reaper scythe: coils back -> commanding slash-poise overshoot -> ominous hover
  if (scythePivot) {
    let sy = 1.38;
    let srx = 0;
    let sry = 0;
    let srz = 0;
    let sScale = 1.0;

    if (phase.phaseIndex === 0) {
      // Coiled back & poised low for execution sweep
      sy = lerp(1.26, 1.22, phase.anticipation);
      srx = lerp(-0.08, -0.16, phase.anticipation);
      sry = lerp(-0.46, -0.78, phase.anticipation);
      srz = lerp(0.24, 0.38, phase.anticipation);
      sScale = lerp(0.76, 0.90, phase.anticipation);
    } else if (phase.phaseIndex === 1) {
      // Explosive snap across into commanding reaper slash-poise with overshoot
      sy = lerp(1.22, 1.42, phase.arrival) + oversh * 0.09;
      srx = lerp(-0.16, 0.06, phase.arrival) + oversh * 0.08;
      sry = lerp(-0.78, 0.14, phase.arrival) + oversh * 0.30;
      srz = lerp(0.38, -0.14, phase.arrival) - oversh * 0.18;
      sScale = lerp(0.90, 1.0, phase.arrival) + oversh * 0.09;
    } else {
      // Ominous hovering scythe poise with weighted blade sway
      sy = 1.40 + hoverWave * 0.065 + phase.fade * 0.18;
      srx = 0.04 + driftWave * 0.05;
      sry = 0.12 + Math.sin(t * 1.45 + ph) * 0.18;
      srz = -0.12 + hoverWave * 0.065 - phase.fade * 0.10;
      sScale = lerp(1.0, 0.84, phase.fade);
    }

    scythePivot.position.set(0, sy, 0.08);
    scythePivot.rotation.set(srx, sry, srz);
    scythePivot.scale.setScalar(sScale);
  }

  if (crownGem) {
    crownGem.rotation.y = t * 2.2 + ph;
    crownGem.position.y = 1.12 + Math.sin(t * 3.6 + ph) * 0.02;
  }
  if (crownHalo) {
    crownHalo.rotation.z = -t * 1.8 - ph;
    crownHalo.rotation.y = t * 1.1;
  }

  // Obsidian void-veil ribbons streaming & whipping dynamically with phase.ribbonWhip
  if (veilPivot) {
    const whip = phase.ribbonWhip;
    const radScale =
      phase.phaseIndex === 0
        ? lerp(0.80, 0.68, phase.anticipation)
        : phase.phaseIndex === 1
          ? lerp(0.68, 1.04, phase.arrival) + Math.max(0, whip) * 0.12
          : 1.0 + whip * 0.10 - phase.fade * 0.16;
    const heightScale =
      phase.phaseIndex === 0
        ? lerp(0.78, 0.88, phase.anticipation)
        : phase.phaseIndex === 1
          ? lerp(0.88, 1.04, phase.arrival) + oversh * 0.07
          : 1.0 + hoverWave * 0.035;

    veilPivot.rotation.y = -t * 2.15 + ph - whip * 0.95;
    veilPivot.scale.set(radScale, heightScale, radScale);
  }

  if (voidVeils && voidVeils.length >= 5) {
    const whip = phase.ribbonWhip;
    // Counter-phased secondary ribbon lag & whip
    voidVeils[0].rotation.y = whip * 0.42;
    voidVeils[1].rotation.y = whip * 0.50;
    voidVeils[2].rotation.y = -whip * 0.56;
    voidVeils[3].rotation.y = -whip * 0.64;
    voidVeils[4].rotation.y = t * 0.75 + whip * 0.30;
  }

  // Chromatic anti-whiteout HDR control (active gain <= 1.0 -> default peaks <= 1.64, strictly <= 1.80)
  const primaryGain =
    phase.phaseIndex === 0
      ? lerp(0.60, 0.82, phase.anticipation)
      : phase.phaseIndex === 1
        ? clamp(0.88 + oversh * 0.24, 0, 1.0)
        : clamp((0.84 + 0.10 * pulse) * vis, 0, 0.96);
  const secondaryGain =
    phase.phaseIndex === 0
      ? lerp(0.56, 0.80, phase.anticipation)
      : phase.phaseIndex === 1
        ? clamp(0.86 + oversh * 0.26, 0, 1.0)
        : clamp((0.82 + 0.10 * (1 - pulse)) * vis, 0, 0.96);

  setEchoHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primaryGain,
    slot.primaryRgb[1] * primaryGain,
    slot.primaryRgb[2] * primaryGain,
  );
  setEchoHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secondaryGain,
    slot.secondaryRgb[1] * secondaryGain,
    slot.secondaryRgb[2] * secondaryGain,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.92, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.88, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);
}

// ============================================================================
// 4. Pooled Zero-Allocation EchoResonanceVfxView Controller
// ============================================================================

export class EchoResonanceVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: EchoResonanceSlot[] = [];
  private readonly slotsByKind: Record<EchoResonanceKind, EchoResonanceSlot[]> = {
    solar_flare_echo: [],
    frost_valkyrie_echo: [],
    tempest_drake_echo: [],
    nightlord_reaper_echo: [],
  };
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'echoResonanceVfxView';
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
    for (let k = 0; k < ECHO_RESONANCE_KINDS.length; k++) {
      const kind = ECHO_RESONANCE_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? ECHO_RESONANCE_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `echo_resonance_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const groundSeal = new THREE.Group();
        groundSeal.name = `echo_groundSeal_${kind}_${s}`;
        root.add(groundSeal);

        const spiritRig = new THREE.Group();
        spiritRig.name = `echo_spiritRig_${kind}_${s}`;
        root.add(spiritRig);

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.92,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setEchoHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.70);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.88,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setEchoHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.70);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.96,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: EchoResonanceBuildCtx = {
          kind,
          spec,
          root,
          groundSeal,
          spiritRig,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'solar_flare_echo': buildSolarFlareEchoSlot(ctx); break;
          case 'frost_valkyrie_echo': buildFrostValkyrieEchoSlot(ctx); break;
          case 'tempest_drake_echo': buildTempestDrakeEchoSlot(ctx); break;
          case 'nightlord_reaper_echo': buildNightlordReaperEchoSlot(ctx); break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: EchoResonanceSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          groundSeal,
          spiritRig,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          parts,
          partLists,
          active: false,
          mode: 'timed',
          syncKey: null,
          syncStamp: 0,
          syncState: 'arriving',
          age: 0,
          duration: spec.defaultDuration,
          scale: spec.defaultScale,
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

  private acquireSlot(kind: EchoResonanceKind): EchoResonanceSlot | null {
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

  private applySlotTint(slot: EchoResonanceSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveEchoColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.82 + 0.10, 0, ECHO_RESONANCE_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.82 + 0.10, 0, ECHO_RESONANCE_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.82 + 0.10, 0, ECHO_RESONANCE_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  /**
   * Spawns (or recycles) a timed 3-phase sculpted spirit-echo summon at `(x, y, z)`.
   * Returns the slot id (or -1 if disposed). Zero per-frame allocations.
   */
  spawnEcho(
    kind: EchoResonanceKind,
    x: number,
    y: number,
    z: number,
    opts?: EchoResonanceSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const slot = this.acquireSlot(kind);
    if (!slot) return -1;

    const spec = slot.spec;
    slot.active = true;
    slot.mode = 'timed';
    slot.syncKey = null;
    slot.syncStamp = 0;
    slot.syncState = 'arriving';
    slot.age = 0;
    slot.duration = clamp(opts?.duration ?? spec.defaultDuration, 0.4, 20.0);
    slot.scale = clamp(opts?.scale ?? spec.defaultScale, 0.4, 3.0);
    slot.yaw = opts?.yaw ?? 0;
    slot.spawnOrder = ++this.spawnCounter;

    this.applySlotTint(slot, opts?.colorHex);

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(slot.scale);
    slot.root.visible = true;

    this.animateSlot(slot, 0, this.elapsed);
    return slot.id;
  }

  /**
   * Zero-allocation continuous synchronization of active spirit-echo resonance summons.
   * Unseen entries smoothly fade out before returning to the 16-slot pool.
   */
  syncEchoes(
    entries: readonly EchoResonanceEntry[],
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

      let slot: EchoResonanceSlot | null = null;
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
        slot.syncState = 'arriving';
        slot.age = 0;
        slot.duration = SYNC_ARRIVE_DURATION;
        slot.spawnOrder = ++this.spawnCounter;
        slot.root.visible = true;
      } else if (slot.syncState === 'fading') {
        slot.syncState = 'arriving';
        slot.age = SYNC_ARRIVE_DURATION * 0.45;
      }

      slot.syncStamp = stamp;
      slot.scale = clamp(entry.scale ?? slot.spec.defaultScale, 0.4, 3.0);
      slot.yaw = entry.yaw ?? slot.yaw;
      this.applySlotTint(slot, entry.colorHex);

      slot.root.position.set(entry.x, entry.y, entry.z);
      slot.root.rotation.set(0, slot.yaw, 0);
      slot.root.scale.setScalar(slot.scale);
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (
        slot.active &&
        slot.mode === 'synced' &&
        slot.syncStamp !== stamp &&
        slot.syncState !== 'fading'
      ) {
        slot.syncState = 'fading';
        slot.age = 0;
        slot.duration = SYNC_FADE_DURATION;
      }
    }

    this.stepSlots(step, this.elapsed);
  }

  private animateSlot(slot: EchoResonanceSlot, u: number, t: number): void {
    switch (slot.kind) {
      case 'solar_flare_echo': animateSolarFlareEcho(slot, u, t); break;
      case 'frost_valkyrie_echo': animateFrostValkyrieEcho(slot, u, t); break;
      case 'tempest_drake_echo': animateTempestDrakeEcho(slot, u, t); break;
      case 'nightlord_reaper_echo': animateNightlordReaperEcho(slot, u, t); break;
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
        if (slot.syncState === 'arriving') {
          slot.age += step;
          const p = clamp(slot.age / SYNC_ARRIVE_DURATION, 0, 1);
          const u = p * 0.48;
          if (p >= 1) {
            slot.syncState = 'resonant';
            slot.age = 0;
            this.animateSlot(slot, 0.56, t);
          } else {
            this.animateSlot(slot, u, t);
          }
        } else if (slot.syncState === 'resonant') {
          this.animateSlot(slot, 0.56, t);
        } else {
          slot.age += step;
          const d = clamp(slot.age / SYNC_FADE_DURATION, 0, 1);
          if (d >= 1) {
            slot.active = false;
            slot.syncKey = null;
            slot.age = 0;
            slot.root.visible = false;
            continue;
          }
          const u = 0.76 + d * 0.24;
          this.animateSlot(slot, u, t);
        }
      }
    }
  }

  /** Advances all active timed & synced spirit echoes with zero per-frame allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    this.stepSlots(step, this.elapsed);
  }

  /** Returns the current count of active spirit-echo summons. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active spirit echoes to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.syncKey = null;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the echo resonance group from the scene and frees all GPU resources. */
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
