// Sculpted 3D Endgame Domain-Boss Trophy Reliquaries & Awakening Relic Pedestals.
// 9 museum-grade floating centerpieces seated above carved stepped obsidian-and-gold sanctuary plinths (minY = 0.0):
//   5 Endgame Domain Boss Trophy Reliquaries:
//     1. `trophy_eclipse`      — Sundered Cleft-Moon Twin-Hemisphere Crescent Reliquary
//     2. `trophy_tempest`      — Storm-Gale Twin-Winged Lightning Spire
//     3. `trophy_ignis`        — Blazing Solar Crucible Sunburst Chalice
//     4. `trophy_glacies`      — Cryo-Crystal Sovereign Diadem & Frost Prism
//     5. `trophy_void`         — Kala-Nasa's Sundered 3-Winged Nightlord Crown & Obsidian Rift Core
//   4 Signature Awakening Relic Reliquaries:
//     6. `relic_parry_aegis`   — Gilded Mirror-Buckler Crest
//     7. `relic_sky_pinion`    — Celestial Feathered Wind-Pinion Emblem
//     8. `relic_blood_chalice` — Crimson-Gold Ritual Chalice & Floating Ember Drop
//     9. `relic_astral_compass`— Nested Counter-Rotating Golden Star-Compass
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (stepped octagonal sanctuary plinths, beveled rings, lofted chalices,
//     curved crescent horns, feathered pinions, obsidian rift crowns, faceted cryo prisms)
//   - Strictly THREE.NormalBlending on every single material (zero additive blowout)
//   - Strictly clamped HDR <= 1.80 across idle & full proximity resonance
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations in `updateReliquaryAnim` and `ReliquaryGalleryView.update`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type ReliquaryCategory = 'trophy' | 'relic';

export type ReliquaryKey =
  | 'trophy_eclipse'
  | 'trophy_tempest'
  | 'trophy_ignis'
  | 'trophy_glacies'
  | 'trophy_void'
  | 'relic_parry_aegis'
  | 'relic_sky_pinion'
  | 'relic_blood_chalice'
  | 'relic_astral_compass';

export const RELIQUARY_KEYS: readonly ReliquaryKey[] = [
  'trophy_eclipse',
  'trophy_tempest',
  'trophy_ignis',
  'trophy_glacies',
  'trophy_void',
  'relic_parry_aegis',
  'relic_sky_pinion',
  'relic_blood_chalice',
  'relic_astral_compass',
];

export const RELIQUARY_MAX_HDR = 1.8;
const TAU = Math.PI * 2;
const FLOATER_BASE_Y = 1.38;

export interface ReliquarySpec {
  readonly key: ReliquaryKey;
  readonly label: string;
  readonly subtitle: string;
  readonly category: ReliquaryCategory;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly plinthRimHex: number;
}

export const RELIQUARY_SPECS: readonly ReliquarySpec[] = [
  {
    key: 'trophy_eclipse',
    label: 'Cleft-Moon Reliquary',
    subtitle: 'Domain Trophy • Eclipse',
    category: 'trophy',
    primaryHdr: [1.72, 0.34, 1.06],
    secondaryHdr: [1.62, 1.34, 1.76],
    plinthRimHex: 0xc06a9f,
  },
  {
    key: 'trophy_tempest',
    label: 'Storm-Gale Spire',
    subtitle: 'Domain Trophy • Tempest',
    category: 'trophy',
    primaryHdr: [0.38, 1.50, 1.78],
    secondaryHdr: [1.68, 1.34, 0.44],
    plinthRimHex: 0x72bddf,
  },
  {
    key: 'trophy_ignis',
    label: 'Solar Crucible Chalice',
    subtitle: 'Domain Trophy • Ignis',
    category: 'trophy',
    primaryHdr: [1.76, 1.04, 0.24],
    secondaryHdr: [1.74, 0.36, 0.20],
    plinthRimHex: 0xdca458,
  },
  {
    key: 'trophy_glacies',
    label: 'Cryo Sovereign Diadem',
    subtitle: 'Domain Trophy • Glacies',
    category: 'trophy',
    primaryHdr: [0.50, 1.56, 1.78],
    secondaryHdr: [1.22, 1.62, 1.78],
    plinthRimHex: 0x8ac9dc,
  },
  {
    key: 'trophy_void',
    label: 'Nightlord Rift Crown',
    subtitle: 'Domain Trophy • Kala-Nasa',
    category: 'trophy',
    primaryHdr: [1.54, 0.36, 1.76],
    secondaryHdr: [1.74, 0.28, 0.88],
    plinthRimHex: 0xb36edc,
  },
  {
    key: 'relic_parry_aegis',
    label: 'Mirror-Buckler Aegis',
    subtitle: 'Awakening Relic • Parry',
    category: 'relic',
    primaryHdr: [1.74, 1.32, 0.38],
    secondaryHdr: [1.46, 1.62, 1.78],
    plinthRimHex: 0xdac076,
  },
  {
    key: 'relic_sky_pinion',
    label: 'Celestial Wind-Pinion',
    subtitle: 'Awakening Relic • Sky',
    category: 'relic',
    primaryHdr: [0.46, 1.54, 1.78],
    secondaryHdr: [1.72, 1.46, 0.58],
    plinthRimHex: 0x82c9de,
  },
  {
    key: 'relic_blood_chalice',
    label: 'Crimson Ritual Chalice',
    subtitle: 'Awakening Relic • Blood',
    category: 'relic',
    primaryHdr: [1.76, 0.11, 0.21],
    secondaryHdr: [1.74, 1.16, 0.32],
    plinthRimHex: 0x8c1028,
  },
  {
    key: 'relic_astral_compass',
    label: 'Golden Star-Compass',
    subtitle: 'Awakening Relic • Astral',
    category: 'relic',
    primaryHdr: [1.74, 1.28, 0.34],
    secondaryHdr: [0.58, 1.38, 1.78],
    plinthRimHex: 0xdec274,
  },
];

const SPEC_BY_KEY = new Map<ReliquaryKey, ReliquarySpec>(
  RELIQUARY_SPECS.map((s) => [s.key, s]),
);

export interface ReliquaryEntry {
  readonly key: ReliquaryKey;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number;
  readonly scale?: number;
}

// ============================================================================
// 1. sRGB-to-Linear Vertex Decoding & Shared Sculpting Helpers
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

/** Clamps HDR color channels strictly to <= RELIQUARY_MAX_HDR (1.80). */
function setReliquaryHDR(target: THREE.Color, r: number, g: number, b: number, maxVal = RELIQUARY_MAX_HDR): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, RELIQUARY_MAX_HDR));
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeReliquaryGeo(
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
  const lz = 0.50;
  const hx = 0.26;
  const hy = 0.70;
  const hz = 0.66;
  const aoStrength = opts.aoStrength ?? 0.26;
  const rimPower = opts.rimPower ?? 1.80;
  const rimStrength = opts.rimStrength ?? 0.44;
  const metallicSpec = opts.metallicSpec ?? 0.36;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.34 + 0.74 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.09 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength + Math.max(0, ny) * 0.08;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.34 + base[0]), 0, 1.32);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.34 + base[1]), 0, 1.32);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.34 + base[2]), 0, 1.32);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading. */
function buildReliquaryLoftGeo(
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
  return bakeReliquaryGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.36,
  });
}

/**
 * Builds a beveled faceted halo ring lying in the XY plane (front facing +Z) with optional
 * radial crest modulation and optional baked metallic shading.
 */
function buildReliquaryHaloGeo(
  innerR: number,
  outerR: number,
  halfDepth: number,
  sides = 24,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.5);
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = innerR * lerp(1, mod, 0.45);
    const rm = midR * lerp(1, mod, 0.65);
    const ro = outerR * mod;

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
    return bakeReliquaryGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.46,
    });
  }
  return geo;
}

/**
 * Builds a faceted star/emblem diamond crest in the XY plane with raised front & back apices.
 */
function buildReliquaryStarGeo(
  points: number,
  outerR: number,
  innerR: number,
  zPeak: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const verts = points * 2;
  const positions: number[] = [0, 0, zPeak, 0, 0, -zPeak * 0.55];
  const indices: number[] = [];

  for (let i = 0; i < verts; i++) {
    const a = (i / verts) * TAU + Math.PI * 0.5;
    const r = i % 2 === 0 ? outerR : innerR;
    positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
  }
  for (let i = 0; i < verts; i++) {
    const ni = (i + 1) % verts;
    indices.push(0, 2 + i, 2 + ni);
    indices.push(1, 2 + ni, 2 + i);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeReliquaryGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.48,
    });
  }
  return geo;
}

/**
 * Builds a swept cambered feather / wing-pinion blade extending along +X from origin
 * with diamond airfoil cross-section and gentle upward/backward sweep.
 */
function buildReliquaryPinionGeo(
  length: number,
  width: number,
  thickness: number,
  sweepY: number,
  sweepZ: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const segs = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = u * length;
    const yOff = sweepY * Math.pow(u, 1.45);
    const zOff = sweepZ * Math.sin(u * Math.PI * 0.85);
    const prof = Math.sin(Math.pow(u, 0.68) * Math.PI);
    const hw = Math.max(0.003, width * 0.5 * (0.20 + 0.80 * prof) * (1 - u * 0.82));
    const ht = Math.max(0.002, thickness * 0.5 * (0.28 + 0.72 * prof) * (1 - u * 0.72));

    positions.push(
      x, yOff + hw, zOff,
      x, yOff, zOff + ht,
      x, yOff - hw, zOff,
      x, yOff, zOff - ht,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  const tipIdx = positions.length / 3;
  positions.push(length * 1.07, sweepY * 1.06, sweepZ * 0.45);
  const lastRow = segs * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    indices.push(lastRow + s, tipIdx, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeReliquaryGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.44,
    });
  }
  return geo;
}

// ============================================================================
// 2. Rig Context & Shared Stepped Obsidian-Gold Sanctuary Plinth Builder
// ============================================================================

export interface ReliquaryRigData {
  readonly key: ReliquaryKey;
  readonly spec: ReliquarySpec;
  readonly plinth: THREE.Group;
  readonly floater: THREE.Group;
  readonly haloOuter: THREE.Group;
  readonly haloInner: THREE.Group;
  readonly core: THREE.Group;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly plinthGlowMat: THREE.MeshBasicMaterial;
  readonly extras: Record<string, THREE.Object3D>;
  readonly geometries: THREE.BufferGeometry[];
  readonly materials: THREE.Material[];
}

export interface ReliquaryBuildCtx {
  readonly spec: ReliquarySpec;
  readonly root: THREE.Group;
  readonly plinth: THREE.Group;
  readonly floater: THREE.Group;
  readonly haloOuter: THREE.Group;
  readonly haloInner: THREE.Group;
  readonly core: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly plinthGlowMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly trackMat: <T extends THREE.Material>(m: T) => T;
  readonly extras: Record<string, THREE.Object3D>;
}

/**
 * Builds the shared carved stepped octagonal obsidian-and-gold sanctuary plinth seated strictly
 * at y = 0.000..0.820 (guarantees grounded minY === 0.000 across all 9 reliquaries).
 */
function buildSanctuaryPlinth(ctx: ReliquaryBuildCtx): void {
  const { plinth, shadedMat, plinthGlowMat, darkCoreMat, trackGeo, spec } = ctx;

  // Main stepped octagonal obsidian body (strictly y = 0.000..0.800)
  const plinthRings: LoftRing[] = [
    { y: 0.000, rx: 0.62, rz: 0.62, sideFlare: 0.06 },
    { y: 0.085, rx: 0.60, rz: 0.60, sideFlare: 0.06 },
    { y: 0.135, rx: 0.51, rz: 0.51, sideFlare: 0.05 },
    { y: 0.215, rx: 0.44, rz: 0.44, sideFlare: 0.04 },
    { y: 0.265, rx: 0.34, rz: 0.34, sideFlare: 0.08 },
    { y: 0.460, rx: 0.30, rz: 0.30, sideFlare: 0.08 },
    { y: 0.630, rx: 0.34, rz: 0.34, sideFlare: 0.08 },
    { y: 0.700, rx: 0.46, rz: 0.46, sideFlare: 0.06 },
    { y: 0.785, rx: 0.52, rz: 0.52, sideFlare: 0.06 },
    { y: 0.800, rx: 0.48, rz: 0.48, sideFlare: 0.04 },
  ];
  plinth.add(new THREE.Mesh(
    trackGeo(buildReliquaryLoftGeo(plinthRings, 8, 0x16131f, spec.plinthRimHex, {
      aoStrength: 0.30,
      metallicSpec: 0.42,
    })),
    shadedMat,
  ));

  // Burnished antique-gold stepped trim collars (calmer plinth chamfer saturation so floating emblem leads)
  const lowerGoldTrim = trackGeo(buildReliquaryLoftGeo([
    { y: 0.125, rx: 0.545, rz: 0.545 },
    { y: 0.155, rx: 0.525, rz: 0.525 },
    { y: 0.175, rx: 0.480, rz: 0.480 },
  ], 8, 0xb89248, 0xe8d7a8, { metallicSpec: 0.48 }));
  plinth.add(new THREE.Mesh(lowerGoldTrim, shadedMat));

  const upperGoldTrim = trackGeo(buildReliquaryLoftGeo([
    { y: 0.735, rx: 0.495, rz: 0.495 },
    { y: 0.778, rx: 0.542, rz: 0.542 },
    { y: 0.816, rx: 0.505, rz: 0.505 },
  ], 8, 0xb28d48, 0xe4d3a4, { metallicSpec: 0.46 }));
  plinth.add(new THREE.Mesh(upperGoldTrim, shadedMat));

  // 4 sculpted gothic obsidian-gold corner buttress ribs bracing the plinth column (y = 0.08..0.74)
  const ribGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.085, rx: 0.068, rz: 0.112, zOff: 0.47, frontCrest: 0.032 },
    { y: 0.240, rx: 0.056, rz: 0.094, zOff: 0.38, frontCrest: 0.028 },
    { y: 0.480, rx: 0.046, rz: 0.080, zOff: 0.34, frontCrest: 0.024 },
    { y: 0.730, rx: 0.058, rz: 0.096, zOff: 0.44, frontCrest: 0.026 },
  ], 6, 0x221b2d, 0xf2c65e, { metallicSpec: 0.50 }));
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(ribGeo, shadedMat);
    rib.rotation.y = i * (Math.PI * 0.5) + Math.PI * 0.25;
    plinth.add(rib);
  }

  // Recessed dark-core top levitation well + glowing horizontal inlay rune collar
  const wellGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.816, rx: 0.41, rz: 0.41 },
    { y: 0.823, rx: 0.37, rz: 0.37 },
  ], 8, 0x0b0812, 0x201830, { bakeColor: false }));
  plinth.add(new THREE.Mesh(wellGeo, darkCoreMat));

  const inlayRingGeo = trackGeo(buildReliquaryHaloGeo(0.37, 0.46, 0.014, 16, {
    crestFreq: 8,
    crestAmp: 0.04,
  }));
  const inlayRing = new THREE.Mesh(inlayRingGeo, plinthGlowMat);
  inlayRing.rotation.x = Math.PI * 0.5;
  inlayRing.position.y = 0.826;
  plinth.add(inlayRing);

  const lowerGlowGeo = trackGeo(buildReliquaryHaloGeo(0.54, 0.585, 0.010, 16));
  const lowerGlow = new THREE.Mesh(lowerGlowGeo, plinthGlowMat);
  lowerGlow.rotation.x = Math.PI * 0.5;
  lowerGlow.position.y = 0.096;
  plinth.add(lowerGlow);
}

// ============================================================================
// 3. Sculpted Reliquary Centerpiece Builders & Animator (Spliced from B14 Artisans)
// ============================================================================

// ============================================================================
// 3A. Five Endgame Domain-Boss Trophy Reliquary Builders (Spliced into Section 3)
// ============================================================================

/** Mirrors a non-indexed geometry across the YZ plane while preserving outward winding. */
function dtMirrorGeoX(
  geo: THREE.BufferGeometry,
  shade?: { baseHex: number; rimHex: number; aoStrength?: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const work = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = work.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 3) {
    const x0 = -pos.getX(i);
    const y0 = pos.getY(i);
    const z0 = pos.getZ(i);
    const x1 = -pos.getX(i + 1);
    const y1 = pos.getY(i + 1);
    const z1 = pos.getZ(i + 1);
    const x2 = -pos.getX(i + 2);
    const y2 = pos.getY(i + 2);
    const z2 = pos.getZ(i + 2);
    pos.setXYZ(i, x0, y0, z0);
    pos.setXYZ(i + 1, x2, y2, z2);
    pos.setXYZ(i + 2, x1, y1, z1);
  }
  pos.needsUpdate = true;
  work.computeVertexNormals();
  if (shade) {
    return bakeReliquaryGeo(work, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.22,
      metallicSpec: shade.metallicSpec ?? 0.46,
    });
  }
  if (work.attributes.color) work.deleteAttribute('color');
  return work;
}

/** Converts a primitive geometry to crisp flat-faceted shading and tracks it on ctx. */
function dtFlatShadedGeo(
  ctx: ReliquaryBuildCtx,
  src: THREE.BufferGeometry,
  baseHex: number,
  rimHex: number,
  opts: { aoStrength?: number; rimPower?: number; rimStrength?: number; metallicSpec?: number } = {},
): THREE.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src;
  if (geo !== src) src.dispose();
  geo.computeVertexNormals();
  return ctx.trackGeo(bakeReliquaryGeo(geo, baseHex, rimHex, opts));
}

/** Builds a sRGB-decoded curved horn geometry and tracks it on ctx. */
function dtHornGeo(
  ctx: ReliquaryBuildCtx,
  length: number,
  baseR: number,
  curveX: number,
  curveY: number,
  curveZ: number,
  segs: number,
  sides: number,
  baseHex: number,
  rimHex: number,
  metallicSpec = 0.48,
): THREE.BufferGeometry {
  const geo = buildCurvedHornGeo(
    length,
    baseR,
    curveX,
    curveY,
    curveZ,
    segs,
    sides,
    srgbHexToLinear(baseHex),
    srgbHexToLinear(rimHex),
  );
  return ctx.trackGeo(bakeReliquaryGeo(geo, baseHex, rimHex, {
    aoStrength: 0.22,
    metallicSpec,
  }));
}

/** Builds an uncolored curved horn geometry for HDR primary/secondary or dark-core materials. */
function dtRawHornGeo(
  ctx: ReliquaryBuildCtx,
  length: number,
  baseR: number,
  curveX: number,
  curveY: number,
  curveZ: number,
  segs: number,
  sides: number,
): THREE.BufferGeometry {
  const geo = buildCurvedHornGeo(
    length,
    baseR,
    curveX,
    curveY,
    curveZ,
    segs,
    sides,
    [1, 1, 1],
    [1, 1, 1],
  );
  if (geo.attributes.color) geo.deleteAttribute('color');
  return ctx.trackGeo(geo);
}

/** Builds a sRGB-decoded curved armor plate geometry (optionally mirrored for left side) and tracks it. */
function dtSidePlateGeo(
  ctx: ReliquaryBuildCtx,
  side: -1 | 1,
  width: number,
  height: number,
  depthCurve: number,
  thickness: number,
  baseHex: number,
  rimHex: number,
  opts: { taperBot?: number; flareOut?: number; notchBot?: number; metallicSpec?: number } = {},
): THREE.BufferGeometry {
  const base = buildCurvedPlateGeo(
    width,
    height,
    depthCurve,
    thickness,
    srgbHexToLinear(baseHex),
    srgbHexToLinear(rimHex),
    opts,
  );
  if (side > 0) {
    return ctx.trackGeo(bakeReliquaryGeo(base, baseHex, rimHex, {
      aoStrength: 0.24,
      metallicSpec: opts.metallicSpec ?? 0.56,
    }));
  }
  const mirrored = dtMirrorGeoX(base, {
    baseHex,
    rimHex,
    aoStrength: 0.24,
    metallicSpec: opts.metallicSpec ?? 0.56,
  });
  base.dispose();
  return ctx.trackGeo(mirrored);
}

/** Creates a tracked NormalBlending translucent crystal material clamped strictly below HDR cap. */
function dtTranslucentMat(
  ctx: ReliquaryBuildCtx,
  r: number,
  g: number,
  b: number,
  opacity: number,
): THREE.MeshBasicMaterial {
  const mat = ctx.trackMat(new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  setReliquaryHDR(mat.color, r, g, b, 1.72);
  return mat;
}

/**
 * Builds a closed sculpted right-side (+X) lunar hemisphere with faceted dome and chiseled
 * recessed inner cleft face so split hemispheres read solid and architectural from every angle.
 */
function dtBuildSplitMoonGeo(radius: number, segTheta = 10, segPhi = 10): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  // Outer faceted dome for x >= 0 (phi in [-PI/2, +PI/2], theta in [0, PI])
  const stride = segPhi + 1;
  for (let it = 0; it <= segTheta; it++) {
    const theta = (it / segTheta) * Math.PI;
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    for (let ip = 0; ip <= segPhi; ip++) {
      const phi = -Math.PI * 0.5 + (ip / segPhi) * Math.PI;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      // Subtle lunar bevel ridge near the cleft meridian
      const bevel = 1 + 0.025 * Math.pow(1 - cp, 2);
      positions.push(
        radius * st * cp,
        radius * ct * bevel,
        radius * st * sp * bevel,
      );
    }
  }
  for (let it = 0; it < segTheta; it++) {
    for (let ip = 0; ip < segPhi; ip++) {
      const a = it * stride + ip;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Closed recessed chiseled inner cleft face in the YZ plane (facing -X)
  const rimSegs = segTheta * 2;
  const ringStart = positions.length / 3;
  const innerRingStart = ringStart + rimSegs;
  const centerIdx = innerRingStart + rimSegs;

  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU;
    const y = Math.cos(a) * radius * 1.015;
    const z = Math.sin(a) * radius * 1.015;
    positions.push(0, y, z);
  }
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * TAU;
    const crag = 0.56 + 0.06 * Math.sin(a * 3);
    positions.push(radius * 0.11, Math.cos(a) * radius * crag, Math.sin(a) * radius * crag);
  }
  positions.push(radius * 0.16, 0, 0);

  for (let i = 0; i < rimSegs; i++) {
    const ni = (i + 1) % rimSegs;
    const o0 = ringStart + i;
    const o1 = ringStart + ni;
    const m0 = innerRingStart + i;
    const m1 = innerRingStart + ni;
    // Outward normal faces -X into the rift seam
    indices.push(o0, o1, m0, o1, m1, m0);
    indices.push(m0, m1, centerIdx);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1. Sundered Cleft-Moon Twin-Hemisphere Crescent Reliquary (`trophy_eclipse`)
 */
function buildTrophyEclipse(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, extras } = ctx;

  // Central dark-core crimson-magenta rift prism crystal nestled inside the cleft
  const darkPrismGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.205, rx: 0.004, rz: 0.004 },
    { y: -0.105, rx: 0.044, rz: 0.056, frontCrest: 0.014, backCrest: 0.014 },
    { y: 0.000, rx: 0.064, rz: 0.076, frontCrest: 0.022, backCrest: 0.022 },
    { y: 0.105, rx: 0.044, rz: 0.056, frontCrest: 0.014, backCrest: 0.014 },
    { y: 0.205, rx: 0.004, rz: 0.004 },
  ], 6, 0x090512, 0x221030, { bakeColor: false }));
  core.add(new THREE.Mesh(darkPrismGeo, darkCoreMat));

  // Razor crimson-magenta rift seam blade framing the dark core without swallowing it
  const riftSeamGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.255, rx: 0.003, rz: 0.005 },
    { y: -0.130, rx: 0.014, rz: 0.078 },
    { y: 0.000, rx: 0.020, rz: 0.098 },
    { y: 0.130, rx: 0.014, rz: 0.078 },
    { y: 0.255, rx: 0.003, rz: 0.005 },
  ], 4, 0xff40aa, 0xff99dd, { bakeColor: false }));
  core.add(new THREE.Mesh(riftSeamGeo, primaryMat));

  // Equatorial tilted crimson-magenta eclipse rift band
  const riftBeltGeo = trackGeo(buildReliquaryHaloGeo(0.068, 0.090, 0.011, 14, {
    crestFreq: 6,
    crestAmp: 0.08,
  }));
  const riftBelt = new THREE.Mesh(riftBeltGeo, primaryMat);
  riftBelt.rotation.set(Math.PI * 0.42, 0.18, 0.24);
  core.add(riftBelt);

  // Twin vertical gilded-obsidian rift anchor caps at north & south poles of the seam
  const poleCapGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.205, rx: 0.032, rz: 0.032 },
    { y: 0.248, rx: 0.018, rz: 0.018 },
    { y: 0.285, rx: 0.004, rz: 0.004 },
  ], 6, 0xc99a44, 0xffe8aa, { metallicSpec: 0.58 }));
  const topCap = new THREE.Mesh(poleCapGeo, shadedMat);
  const botCap = new THREE.Mesh(poleCapGeo, shadedMat);
  botCap.rotation.z = Math.PI;
  core.add(topCap, botCap);

  // Shared right-hemisphere base geometry, then mirrored cleanly for left
  const moonShade = { baseHex: 0x2b253d, rimHex: 0xd8c6f6, aoStrength: 0.26, metallicSpec: 0.54 };
  const moonRightBase = dtBuildSplitMoonGeo(0.168, 10, 10);
  const moonRightGeo = trackGeo(bakeReliquaryGeo(moonRightBase.clone(), moonShade.baseHex, moonShade.rimHex, moonShade));
  const moonLeftGeo = trackGeo(dtMirrorGeoX(moonRightBase, moonShade));
  moonRightBase.dispose();

  const craterRingGeo = dtFlatShadedGeo(
    ctx,
    new THREE.TorusGeometry(0.040, 0.009, 6, 12),
    0x1d182d,
    0xc4b0ea,
    { metallicSpec: 0.44 },
  );
  const smallCraterGeo = dtFlatShadedGeo(
    ctx,
    new THREE.TorusGeometry(0.025, 0.0065, 6, 10),
    0x1d182d,
    0xc4b0ea,
    { metallicSpec: 0.44 },
  );
  const craterBowlGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.024, 0.008, 10));
  const cleftArcGeo = trackGeo(new THREE.TorusGeometry(0.164, 0.009, 6, 18, Math.PI * 0.92));
  const goldClampGeo = dtFlatShadedGeo(
    ctx,
    new THREE.TorusGeometry(0.174, 0.010, 6, 16, Math.PI * 0.86),
    0xc89940,
    0xffe8a6,
    { metallicSpec: 0.60 },
  );

  const buildMoonHalf = (side: -1 | 1): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = side < 0 ? 'moonL' : 'moonR';
    grp.position.set(side * 0.06, 0, 0);

    grp.add(new THREE.Mesh(side > 0 ? moonRightGeo : moonLeftGeo, shadedMat));

    // Crimson-magenta glowing cleft rim tracing the fractured inner meridian
    const cleftRim = new THREE.Mesh(cleftArcGeo, primaryMat);
    cleftRim.rotation.y = Math.PI * 0.5;
    cleftRim.rotation.z = -Math.PI * 0.46;
    cleftRim.position.x = side * 0.004;
    grp.add(cleftRim);

    // Gilded equatorial astrolabe meridian rib hugging the outer lunar dome
    const clampRib = new THREE.Mesh(goldClampGeo, shadedMat);
    clampRib.rotation.x = Math.PI * 0.5;
    clampRib.rotation.z = side > 0 ? -Math.PI * 0.43 : Math.PI * 0.57;
    grp.add(clampRib);

    // Curved polar crescent horns (upper & lower, curving gracefully back toward the central cleft)
    const upperHornGeo = dtHornGeo(ctx, 0.195, 0.028, -side * 0.088, -0.024, -0.018, 7, 6, 0x8e86ad, 0xf2e4ff, 0.58);
    const upperHorn = new THREE.Mesh(upperHornGeo, shadedMat);
    upperHorn.position.set(side * 0.056, 0.132, 0);
    grp.add(upperHorn);

    const upperGoldSpur = new THREE.Mesh(
      dtHornGeo(ctx, 0.135, 0.015, -side * 0.042, -0.010, 0.014, 6, 5, 0xc8983c, 0xffe8a8, 0.62),
      shadedMat,
    );
    upperGoldSpur.position.set(side * 0.088, 0.118, 0.018);
    grp.add(upperGoldSpur);

    const lowerHornGeo = dtHornGeo(ctx, 0.195, 0.028, -side * 0.088, -0.024, 0.018, 7, 6, 0x8e86ad, 0xf2e4ff, 0.58);
    const lowerHorn = new THREE.Mesh(lowerHornGeo, shadedMat);
    lowerHorn.position.set(side * 0.056, -0.132, 0);
    lowerHorn.rotation.x = Math.PI;
    grp.add(lowerHorn);

    // Sculpted crater torus rings seated flush on the curved outer lunar shell
    const craters: readonly [number, number, number, boolean][] = [
      [0.36, 0.42, 0.165, true],
      [-0.22, -0.34, 0.165, false],
      [0.08, 0.92, 0.165, false],
    ];
    for (let i = 0; i < craters.length; i++) {
      const [lat, lon, r, big] = craters[i];
      const nx = side * Math.cos(lat) * Math.cos(lon);
      const ny = Math.sin(lat);
      const nz = Math.cos(lat) * Math.sin(lon);
      const craterWrap = new THREE.Group();
      craterWrap.position.set(nx * r, ny * r, nz * r);
      craterWrap.lookAt(nx * (r + 1), ny * (r + 1), nz * (r + 1));
      craterWrap.add(new THREE.Mesh(big ? craterRingGeo : smallCraterGeo, shadedMat));
      if (big) {
        const bowl = new THREE.Mesh(craterBowlGeo, darkCoreMat);
        bowl.rotation.x = Math.PI * 0.5;
        bowl.position.z = -0.004;
        craterWrap.add(bowl);
      }
      grp.add(craterWrap);
    }

    return grp;
  };

  const moonL = buildMoonHalf(-1);
  const moonR = buildMoonHalf(1);
  core.add(moonL, moonR);
  extras.moonL = moonL;
  extras.moonR = moonR;

  // Outer Halo: gilded & obsidian beveled astrolabe halo ring (r = 0.34..0.41) + 6 crimson-gold star pips
  const outerObsidianGeo = trackGeo(buildReliquaryHaloGeo(0.344, 0.408, 0.022, 30, {
    crestFreq: 6,
    crestAmp: 0.032,
    shade: { baseHex: 0x161124, rimHex: 0xd65ca8, metallicSpec: 0.48 },
  }));
  haloOuter.add(new THREE.Mesh(outerObsidianGeo, shadedMat));

  const outerGoldInnerGeo = trackGeo(buildReliquaryHaloGeo(0.336, 0.354, 0.015, 30, {
    shade: { baseHex: 0xc9983e, rimHex: 0xffe8a8, metallicSpec: 0.60 },
  }));
  const outerGoldRimGeo = trackGeo(buildReliquaryHaloGeo(0.398, 0.416, 0.015, 30, {
    crestFreq: 6,
    crestAmp: 0.032,
    shade: { baseHex: 0xc9983e, rimHex: 0xffe8a8, metallicSpec: 0.60 },
  }));
  haloOuter.add(new THREE.Mesh(outerGoldInnerGeo, shadedMat), new THREE.Mesh(outerGoldRimGeo, shadedMat));

  const outerRiftVeinGeo = trackGeo(buildReliquaryHaloGeo(0.368, 0.382, 0.018, 30, {
    crestFreq: 6,
    crestAmp: 0.025,
  }));
  haloOuter.add(new THREE.Mesh(outerRiftVeinGeo, primaryMat));

  const pipBezelGeo = trackGeo(buildReliquaryStarGeo(4, 0.044, 0.018, 0.022, {
    baseHex: 0xc9983e,
    rimHex: 0xffeaa8,
    metallicSpec: 0.62,
  }));
  const pipGemGeo = trackGeo(buildReliquaryStarGeo(4, 0.024, 0.010, 0.028));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const pip = new THREE.Group();
    pip.position.set(Math.cos(a) * 0.376, Math.sin(a) * 0.376, 0);
    pip.rotation.z = a;
    pip.add(new THREE.Mesh(pipBezelGeo, shadedMat), new THREE.Mesh(pipGemGeo, primaryMat));
    haloOuter.add(pip);
  }

  // Inner Halo: counter-rotating silver-violet crescent rune ring (r = 0.24..0.28) + 2 miniature crescent blades
  const innerRingGeo = trackGeo(buildReliquaryHaloGeo(0.242, 0.280, 0.015, 24, {
    shade: { baseHex: 0x262038, rimHex: 0xe2d0ff, metallicSpec: 0.54 },
  }));
  const innerGlowGeo = trackGeo(buildReliquaryHaloGeo(0.236, 0.247, 0.011, 24));
  haloInner.add(new THREE.Mesh(innerRingGeo, shadedMat), new THREE.Mesh(innerGlowGeo, secondaryMat));

  const miniBladeGeo = dtHornGeo(ctx, 0.145, 0.018, -0.056, -0.022, 0.010, 6, 5, 0x9c92bc, 0xf6ecff, 0.60);
  const miniEdgeGeo = dtRawHornGeo(ctx, 0.130, 0.008, -0.052, -0.018, 0.014, 5, 4);
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI;
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = a;
    const blade = new THREE.Mesh(miniBladeGeo, shadedMat);
    blade.position.set(0.264, -0.024, 0);
    blade.rotation.z = 0.16;
    const edge = new THREE.Mesh(miniEdgeGeo, primaryMat);
    edge.position.set(0.256, -0.020, 0.006);
    edge.rotation.z = 0.16;
    bladeHolder.add(blade, edge);
    haloInner.add(bladeHolder);
  }

  const runeTickGeo = trackGeo(buildReliquaryStarGeo(4, 0.022, 0.009, 0.014));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + Math.PI * 0.25;
    const tick = new THREE.Mesh(runeTickGeo, secondaryMat);
    tick.position.set(Math.cos(a) * 0.260, Math.sin(a) * 0.260, 0);
    tick.rotation.z = a;
    haloInner.add(tick);
  }
}

/**
 * Helper: builds one swept 2-layer feathered storm-wing (4 fanned cambered pinions + coverts +
 * razor cyan glowing leading-edge pinions) with clean identity transform on the returned Group.
 */
function dtBuildTempestWing(ctx: ReliquaryBuildCtx, side: -1 | 1): THREE.Group {
  const { shadedMat, primaryMat, trackGeo } = ctx;
  const wing = new THREE.Group();
  wing.name = side < 0 ? 'wingL' : 'wingR';
  wing.position.set(side * 0.072, 0.025, -0.014);

  const orient = new THREE.Group();
  orient.rotation.y = -side * 0.16;
  wing.add(orient);

  // Armored golden-sapphire shoulder wing-covert guard
  const covertGeo = dtSidePlateGeo(ctx, side, 0.092, 0.118, 0.026, 0.014, 0x1b2c4c, 0xf2c85c, {
    taperBot: 0.58,
    flareOut: 0.12,
    notchBot: 0.022,
    metallicSpec: 0.56,
  });
  const covert = new THREE.Mesh(covertGeo, shadedMat);
  covert.position.set(side * 0.022, 0.072, 0.018);
  covert.rotation.z = -side * 0.42;
  orient.add(covert);

  // Layer 1: 4 fanned cambered primary storm-pinions (+13.5% wing breakout past outer astrolabe halo)
  const primaries: readonly {
    len: number;
    w: number;
    t: number;
    sy: number;
    sz: number;
    ang: number;
    yOff: number;
    baseHex: number;
    rimHex: number;
  }[] = [
    { len: 0.380, w: 0.074, t: 0.015, sy: 0.074, sz: -0.038, ang: 0.52, yOff: 0.048, baseHex: 0x9ebcd8, rimHex: 0xeefbff },
    { len: 0.335, w: 0.069, t: 0.014, sy: 0.055, sz: -0.044, ang: 0.24, yOff: 0.022, baseHex: 0x1a2d4e, rimHex: 0x6cd8ff },
    { len: 0.282, w: 0.062, t: 0.013, sy: 0.036, sz: -0.042, ang: -0.04, yOff: -0.008, baseHex: 0x8eaec8, rimHex: 0xe6f8ff },
    { len: 0.222, w: 0.054, t: 0.012, sy: 0.021, sz: -0.034, ang: -0.34, yOff: -0.036, baseHex: 0x182846, rimHex: 0x5ccdff },
  ];

  for (let i = 0; i < primaries.length; i++) {
    const p = primaries[i];
    const baseGeo = buildReliquaryPinionGeo(p.len, p.w, p.t, p.sy, p.sz, {
      baseHex: p.baseHex,
      rimHex: p.rimHex,
      metallicSpec: 0.52,
    });
    const finalGeo = side > 0
      ? trackGeo(baseGeo)
      : trackGeo(dtMirrorGeoX(baseGeo, { baseHex: p.baseHex, rimHex: p.rimHex, metallicSpec: 0.52 }));
    if (side < 0) baseGeo.dispose();
    const feather = new THREE.Mesh(finalGeo, shadedMat);
    feather.position.set(0, p.yOff, -0.004 * i);
    feather.rotation.z = side * p.ang;
    orient.add(feather);
  }

  // Layer 2: 3 overlapping gilded-sapphire front covert pinions + 2 razor cyan glowing leading-edge pinions
  const coverts: readonly [number, number, number, number][] = [
    [0.238, 0.052, 0.36, 0.032],
    [0.195, 0.047, 0.08, 0.006],
    [0.150, 0.041, -0.20, -0.020],
  ];
  for (let i = 0; i < coverts.length; i++) {
    const [len, w, ang, yOff] = coverts[i];
    const baseGeo = buildReliquaryPinionGeo(len, w, 0.011, 0.028, -0.016, {
      baseHex: 0xc69436,
      rimHex: 0xffe69c,
      metallicSpec: 0.60,
    });
    const finalGeo = side > 0
      ? trackGeo(baseGeo)
      : trackGeo(dtMirrorGeoX(baseGeo, { baseHex: 0xc69436, rimHex: 0xffe69c, metallicSpec: 0.60 }));
    if (side < 0) baseGeo.dispose();
    const mesh = new THREE.Mesh(finalGeo, shadedMat);
    mesh.position.set(side * 0.008, yOff, 0.015 - i * 0.002);
    mesh.rotation.z = side * ang;
    orient.add(mesh);
  }

  const glowEdges: readonly [number, number, number, number, number][] = [
    [0.392, 0.025, 0.082, 0.56, 0.056],
    [0.305, 0.020, 0.050, 0.27, 0.024],
  ];
  for (let i = 0; i < glowEdges.length; i++) {
    const [len, w, sy, ang, yOff] = glowEdges[i];
    const baseGeo = buildReliquaryPinionGeo(len, w, 0.008, sy, -0.024);
    const finalGeo = side > 0 ? trackGeo(baseGeo) : trackGeo(dtMirrorGeoX(baseGeo));
    if (side < 0) baseGeo.dispose();
    const edge = new THREE.Mesh(finalGeo, primaryMat);
    edge.position.set(side * 0.004, yOff, 0.012);
    edge.rotation.z = side * ang;
    orient.add(edge);
  }

  return wing;
}

/**
 * 2. Storm-Gale Twin-Winged Lightning Spire (`trophy_tempest`)
 */
function buildTrophyTempest(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, extras } = ctx;

  // Lower fluted dark-sapphire storm-spire obelisk tail (y = -0.34..-0.08)
  const lowerSpireGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.340, rx: 0.006, rz: 0.006 },
    { y: -0.245, rx: 0.036, rz: 0.036, sideFlare: 0.14, frontCrest: 0.014, backCrest: 0.014 },
    { y: -0.145, rx: 0.066, rz: 0.066, sideFlare: 0.14, frontCrest: 0.020, backCrest: 0.020 },
    { y: -0.082, rx: 0.082, rz: 0.082, sideFlare: 0.12 },
  ], 8, 0x13203a, 0x62d2ff, { metallicSpec: 0.50 }));
  core.add(new THREE.Mesh(lowerSpireGeo, shadedMat));

  // Upper fluted storm-spire obelisk needle (y = +0.10..+0.38)
  const upperSpireGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.102, rx: 0.082, rz: 0.082, sideFlare: 0.12 },
    { y: 0.165, rx: 0.064, rz: 0.064, sideFlare: 0.14, frontCrest: 0.020, backCrest: 0.020 },
    { y: 0.275, rx: 0.036, rz: 0.036, sideFlare: 0.16, frontCrest: 0.014, backCrest: 0.014 },
    { y: 0.380, rx: 0.005, rz: 0.005 },
  ], 8, 0x13203a, 0x62d2ff, { metallicSpec: 0.52 }));
  core.add(new THREE.Mesh(upperSpireGeo, shadedMat));

  // Burnished storm-gold stepped obelisk collars
  const collarRings: readonly [number, number][] = [
    [-0.090, 0.092],
    [0.104, 0.092],
    [0.185, 0.068],
    [-0.175, 0.066],
  ];
  for (let i = 0; i < collarRings.length; i++) {
    const [cy, cr] = collarRings[i];
    const collarGeo = trackGeo(buildReliquaryLoftGeo([
      { y: cy - 0.014, rx: cr * 0.90, rz: cr * 0.90 },
      { y: cy, rx: cr, rz: cr, sideFlare: 0.08 },
      { y: cy + 0.014, rx: cr * 0.88, rz: cr * 0.88 },
    ], 8, 0xc89638, 0xffe69c, { metallicSpec: 0.62 }));
    core.add(new THREE.Mesh(collarGeo, shadedMat));
  }

  // Recessed central lightning-core housing: dark-core obsidian seed framed by electric cyan
  // lightning facets and 4 sculpted sapphire-gold cage ribs (strict dark-core contrast)
  const darkHeartGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.092, rx: 0.008, rz: 0.008 },
    { y: 0.008, rx: 0.044, rz: 0.044 },
    { y: 0.104, rx: 0.008, rz: 0.008 },
  ], 6, 0x060b18, 0x142646, { bakeColor: false }));
  core.add(new THREE.Mesh(darkHeartGeo, darkCoreMat));

  const boltVeinGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.088, rx: 0.010, rz: 0.010 },
    { y: -0.025, rx: 0.016, rz: 0.016, xOff: 0.010 },
    { y: 0.032, rx: 0.018, rz: 0.018, xOff: -0.010 },
    { y: 0.096, rx: 0.008, rz: 0.008 },
  ], 4, 0x52e0ff, 0xc4f8ff, { bakeColor: false }));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + Math.PI * 0.25;
    const vein = new THREE.Mesh(boltVeinGeo, primaryMat);
    vein.position.set(Math.cos(a) * 0.048, 0, Math.sin(a) * 0.048);
    vein.rotation.y = -a;
    core.add(vein);
  }

  const cageStrutGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.092, rx: 0.016, rz: 0.024, zOff: 0.072 },
    { y: 0.008, rx: 0.014, rz: 0.026, zOff: 0.084, frontCrest: 0.010 },
    { y: 0.106, rx: 0.016, rz: 0.024, zOff: 0.072 },
  ], 5, 0x1b2e52, 0xf2c85c, { metallicSpec: 0.56 }));
  for (let i = 0; i < 4; i++) {
    const strut = new THREE.Mesh(cageStrutGeo, shadedMat);
    strut.rotation.y = i * (Math.PI * 0.5);
    core.add(strut);
  }

  // Crown lightning finial diamond at spire apex
  const apexSpark = new THREE.Mesh(trackGeo(buildReliquaryStarGeo(4, 0.036, 0.014, 0.018)), primaryMat);
  apexSpark.position.y = 0.392;
  core.add(apexSpark);

  // Twin swept 2-layer feathered storm-wings
  const wingL = dtBuildTempestWing(ctx, -1);
  const wingR = dtBuildTempestWing(ctx, 1);
  core.add(wingL, wingR);
  extras.wingL = wingL;
  extras.wingR = wingR;

  // Outer Halo: jagged lightning rune-crown halo ring (r = 0.34..0.42, crestFreq = 8) + 4 curved gilded lightning horns
  const stormHaloGeo = trackGeo(buildReliquaryHaloGeo(0.342, 0.408, 0.022, 32, {
    crestFreq: 8,
    crestAmp: 0.062,
    shade: { baseHex: 0x14223d, rimHex: 0x5ccdff, metallicSpec: 0.50 },
  }));
  const stormGoldRimGeo = trackGeo(buildReliquaryHaloGeo(0.392, 0.418, 0.015, 32, {
    crestFreq: 8,
    crestAmp: 0.068,
    shade: { baseHex: 0xc89638, rimHex: 0xffe69c, metallicSpec: 0.62 },
  }));
  const stormCyanArcGeo = trackGeo(buildReliquaryHaloGeo(0.354, 0.370, 0.018, 32, {
    crestFreq: 8,
    crestAmp: 0.052,
  }));
  haloOuter.add(
    new THREE.Mesh(stormHaloGeo, shadedMat),
    new THREE.Mesh(stormGoldRimGeo, shadedMat),
    new THREE.Mesh(stormCyanArcGeo, primaryMat),
  );

  // 4 curved gilded lightning horns curving tangentially from the crown points (stays within r <= 0.445)
  const goldLightningHornGeo = dtHornGeo(ctx, 0.125, 0.022, -0.058, -0.018, 0.014, 6, 5, 0xca983a, 0xffea9e, 0.62);
  const cyanSparkHornGeo = dtRawHornGeo(ctx, 0.105, 0.009, -0.052, -0.014, 0.020, 5, 4);
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + Math.PI * 0.25;
    const holder = new THREE.Group();
    holder.rotation.z = a;
    const horn = new THREE.Mesh(goldLightningHornGeo, shadedMat);
    horn.position.set(0.386, -0.010, 0);
    horn.rotation.z = 0.28;
    const spark = new THREE.Mesh(cyanSparkHornGeo, primaryMat);
    spark.position.set(0.374, -0.006, 0.006);
    spark.rotation.z = 0.28;
    holder.add(horn, spark);
    haloOuter.add(holder);
  }

  // Inner Halo: counter-rotating inner cyan wind-vane ring (r = 0.22..0.27)
  const windRingGeo = trackGeo(buildReliquaryHaloGeo(0.228, 0.268, 0.014, 24, {
    crestFreq: 4,
    crestAmp: 0.04,
    shade: { baseHex: 0x18294a, rimHex: 0x80e6ff, metallicSpec: 0.52 },
  }));
  const windGlowGeo = trackGeo(buildReliquaryHaloGeo(0.218, 0.232, 0.011, 24));
  haloInner.add(new THREE.Mesh(windRingGeo, shadedMat), new THREE.Mesh(windGlowGeo, primaryMat));

  const vaneFinGeo = trackGeo(buildReliquaryPinionGeo(0.100, 0.030, 0.009, 0.026, 0.008, {
    baseHex: 0xc89638,
    rimHex: 0xffe8a0,
    metallicSpec: 0.60,
  }));
  const vanePipGeo = trackGeo(buildReliquaryStarGeo(4, 0.020, 0.008, 0.014));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5);
    const holder = new THREE.Group();
    holder.rotation.z = a;
    const fin = new THREE.Mesh(vaneFinGeo, shadedMat);
    fin.position.set(0.252, -0.012, 0.004);
    fin.rotation.z = 1.24;
    const pip = new THREE.Mesh(vanePipGeo, secondaryMat);
    pip.position.set(0.248, 0, 0.014);
    holder.add(fin, pip);
    haloInner.add(holder);
  }
}

/**
 * 3. Blazing Solar Crucible Sunburst Chalice (`trophy_ignis`)
 */
function buildTrophyIgnis(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, extras } = ctx;

  // Sculpted gothic obsidian-and-burnished-gold solar chalice (y = -0.34..+0.12)
  const chaliceGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.340, rx: 0.144, rz: 0.144, sideFlare: 0.06 },
    { y: -0.305, rx: 0.132, rz: 0.132, sideFlare: 0.06 },
    { y: -0.265, rx: 0.072, rz: 0.072 },
    { y: -0.220, rx: 0.044, rz: 0.044 },
    { y: -0.180, rx: 0.078, rz: 0.078, sideFlare: 0.08 },
    { y: -0.140, rx: 0.042, rz: 0.042 },
    { y: -0.090, rx: 0.056, rz: 0.056 },
    { y: -0.025, rx: 0.122, rz: 0.122, sideFlare: 0.08, frontCrest: 0.016, backCrest: 0.016 },
    { y: 0.055, rx: 0.168, rz: 0.168, sideFlare: 0.08, frontCrest: 0.018, backCrest: 0.018 },
    { y: 0.118, rx: 0.184, rz: 0.184, sideFlare: 0.06 },
  ], 8, 0x1b1318, 0xf4a638, { aoStrength: 0.30, metallicSpec: 0.48 }));
  core.add(new THREE.Mesh(chaliceGeo, shadedMat));

  // Burnished solar gold foot lip, stem knop band, and flared crucible rim crown
  const footGoldGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.336, rx: 0.152, rz: 0.152 },
    { y: -0.312, rx: 0.146, rz: 0.146 },
    { y: -0.296, rx: 0.126, rz: 0.126 },
  ], 8, 0xd49630, 0xffeaa4, { metallicSpec: 0.62 }));
  const knopGoldGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.200, rx: 0.072, rz: 0.072 },
    { y: -0.180, rx: 0.088, rz: 0.088, sideFlare: 0.10 },
    { y: -0.160, rx: 0.070, rz: 0.070 },
  ], 8, 0xd49630, 0xffeaa4, { metallicSpec: 0.62 }));
  const rimGoldGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.094, rx: 0.182, rz: 0.182 },
    { y: 0.114, rx: 0.198, rz: 0.198, sideFlare: 0.08 },
    { y: 0.128, rx: 0.184, rz: 0.184 },
  ], 8, 0xd49630, 0xffeaa4, { metallicSpec: 0.64 }));
  core.add(
    new THREE.Mesh(footGoldGeo, shadedMat),
    new THREE.Mesh(knopGoldGeo, shadedMat),
    new THREE.Mesh(rimGoldGeo, shadedMat),
  );

  // 4 sculpted golden gothic buttress ribs clasping the exterior of the chalice bowl
  const bowlRibGeo = dtHornGeo(ctx, 0.215, 0.018, 0, -0.010, 0.088, 6, 5, 0xc88c2c, 0xffe69c, 0.60);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(bowlRibGeo, shadedMat);
    rib.rotation.y = i * (Math.PI * 0.5) + Math.PI * 0.25;
    rib.position.y = -0.088;
    core.add(rib);
  }

  // Recessed dark obsidian crucible basin + crimson-ember molten lip glow
  const basinWell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.156, 0.130, 0.016, 12)), darkCoreMat);
  basinWell.position.y = 0.115;
  core.add(basinWell);

  const basinGlowGeo = trackGeo(buildReliquaryHaloGeo(0.146, 0.172, 0.011, 16, {
    crestFreq: 8,
    crestAmp: 0.04,
  }));
  const basinGlow = new THREE.Mesh(basinGlowGeo, secondaryMat);
  basinGlow.rotation.x = Math.PI * 0.5;
  basinGlow.position.y = 0.124;
  core.add(basinGlow);

  // Twin sweeping curved sunburst handles (buildCurvedHornGeo) on left & right of chalice
  for (let s = -1; s <= 1; s += 2) {
    const lowerArch = new THREE.Mesh(
      dtHornGeo(ctx, 0.235, 0.022, s * 0.122, -0.028, 0.010, 8, 6, 0xd0922e, 0xffe89e, 0.62),
      shadedMat,
    );
    lowerArch.position.set(s * 0.068, -0.142, 0);
    core.add(lowerArch);

    const upperScroll = new THREE.Mesh(
      dtHornGeo(ctx, 0.155, 0.018, -s * 0.076, -0.016, -0.008, 7, 5, 0xd49632, 0xffecaa, 0.64),
      shadedMat,
    );
    upperScroll.position.set(s * 0.220, 0.048, 0);
    core.add(upperScroll);

    const handleFlare = new THREE.Mesh(
      dtRawHornGeo(ctx, 0.120, 0.008, s * 0.048, -0.010, 0.008, 5, 4),
      primaryMat,
    );
    handleFlare.position.set(s * 0.214, 0.042, 0.008);
    core.add(handleFlare);
  }

  // Levitating dark-core molten flame-orb at y = +0.18 (ctx.extras.flameOrb)
  const flameOrb = new THREE.Group();
  flameOrb.name = 'flameOrb';
  flameOrb.position.set(0, 0.18, 0);

  // Crisp dark obsidian volcanic heart (anti-blob dark core)
  const orbCoreGeo = trackGeo(new THREE.IcosahedronGeometry(0.068, 0));
  flameOrb.add(new THREE.Mesh(orbCoreGeo, darkCoreMat));

  // Tilted burnished-gold solar containment ring framing the dark core
  const orbCageGeo = trackGeo(buildReliquaryHaloGeo(0.080, 0.098, 0.011, 14, {
    shade: { baseHex: 0xd49630, rimHex: 0xffeca4, metallicSpec: 0.64 },
  }));
  const orbCage = new THREE.Mesh(orbCageGeo, shadedMat);
  orbCage.rotation.set(0.55, 0.28, -0.22);
  flameOrb.add(orbCage);

  // 6 blazing golden-crimson curved flame crest petals rising around the dark core with clear gaps
  const goldPetalGeo = dtRawHornGeo(ctx, 0.205, 0.022, -0.036, -0.018, 0.016, 7, 5);
  const crimsonPetalGeo = dtRawHornGeo(ctx, 0.168, 0.018, -0.028, -0.014, -0.014, 6, 5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const isGold = i % 2 === 0;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    const petal = new THREE.Mesh(isGold ? goldPetalGeo : crimsonPetalGeo, isGold ? primaryMat : secondaryMat);
    petal.position.set(0.062, -0.042, 0);
    petal.rotation.z = isGold ? -0.14 : -0.26;
    holder.add(petal);
    flameOrb.add(holder);
  }

  // 3 short blazing solar crown tongues at the very apex of the flame orb (peak y = 0.18 + 0.20 = 0.38)
  const apexFlameGeo = dtRawHornGeo(ctx, 0.105, 0.014, 0.014, 0, 0.010, 5, 4);
  for (let i = 0; i < 3; i++) {
    const tongue = new THREE.Mesh(apexFlameGeo, i === 0 ? primaryMat : secondaryMat);
    tongue.position.set(0, 0.086, 0);
    tongue.rotation.y = (i / 3) * TAU;
    tongue.rotation.z = 0.18;
    flameOrb.add(tongue);
  }

  core.add(flameOrb);
  extras.flameOrb = flameOrb;

  // Outer Halo: radiant 12-ray beveled sunburst halo ring (obsidian-gold frame + blazing molten gold rays)
  const sunFrameGeo = trackGeo(buildReliquaryHaloGeo(0.312, 0.366, 0.022, 24, {
    crestFreq: 12,
    crestAmp: 0.042,
    shade: { baseHex: 0x1b1217, rimHex: 0xf4a638, metallicSpec: 0.50 },
  }));
  const sunGoldInnerGeo = trackGeo(buildReliquaryHaloGeo(0.304, 0.322, 0.014, 24, {
    shade: { baseHex: 0xd49630, rimHex: 0xffeaa2, metallicSpec: 0.62 },
  }));
  const sunGoldOuterGeo = trackGeo(buildReliquaryHaloGeo(0.354, 0.374, 0.014, 24, {
    crestFreq: 12,
    crestAmp: 0.045,
    shade: { baseHex: 0xd49630, rimHex: 0xffeaa2, metallicSpec: 0.62 },
  }));
  haloOuter.add(
    new THREE.Mesh(sunFrameGeo, shadedMat),
    new THREE.Mesh(sunGoldInnerGeo, shadedMat),
    new THREE.Mesh(sunGoldOuterGeo, shadedMat),
  );

  // Sculpted 12-point obsidian-gold recessed solar seal crest behind the crucible focal center
  const solarCrestStar = new THREE.Mesh(
    trackGeo(buildReliquaryStarGeo(12, 0.175, 0.112, 0.016, {
      baseHex: 0x1d1318,
      rimHex: 0xf4ae40,
      metallicSpec: 0.58,
    })),
    shadedMat,
  );
  solarCrestStar.position.z = -0.068;
  haloOuter.add(solarCrestStar);

  // 12 radiant blazing solar rays projecting from the sunburst halo rim (r = 0.35..0.435)
  const majorRayGeo = trackGeo(buildReliquaryPinionGeo(0.088, 0.036, 0.012, 0, 0));
  const minorRayGeo = trackGeo(buildReliquaryPinionGeo(0.064, 0.026, 0.010, 0, 0));
  const rayBackGeo = trackGeo(buildReliquaryPinionGeo(0.076, 0.042, 0.014, 0, 0, {
    baseHex: 0xc88a2a,
    rimHex: 0xffe89e,
    metallicSpec: 0.60,
  }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const isMajor = i % 2 === 0;
    const holder = new THREE.Group();
    holder.rotation.z = a;
    if (isMajor) {
      const backing = new THREE.Mesh(rayBackGeo, shadedMat);
      backing.position.set(0.352, 0, -0.008);
      holder.add(backing);
    }
    const ray = new THREE.Mesh(isMajor ? majorRayGeo : minorRayGeo, isMajor ? primaryMat : secondaryMat);
    ray.position.set(0.344, 0, 0.004);
    holder.add(ray);
    haloOuter.add(holder);
  }

  // Inner Halo: counter-rotating inner crimson-ember rune ring (r = 0.22..0.27)
  const emberRingGeo = trackGeo(buildReliquaryHaloGeo(0.226, 0.268, 0.014, 24, {
    crestFreq: 8,
    crestAmp: 0.035,
    shade: { baseHex: 0x241418, rimHex: 0xf29436, metallicSpec: 0.54 },
  }));
  const emberGlowGeo = trackGeo(buildReliquaryHaloGeo(0.216, 0.230, 0.011, 24));
  haloInner.add(new THREE.Mesh(emberRingGeo, shadedMat), new THREE.Mesh(emberGlowGeo, secondaryMat));

  const emberPipGeo = trackGeo(buildReliquaryStarGeo(4, 0.024, 0.010, 0.016));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const pip = new THREE.Mesh(emberPipGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    pip.position.set(Math.cos(a) * 0.248, Math.sin(a) * 0.248, 0);
    pip.rotation.z = a;
    haloInner.add(pip);
  }
}

/**
 * 4. Cryo-Crystal Sovereign Diadem & Frost Prism (`trophy_glacies`)
 */
function buildTrophyGlacies(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, extras } = ctx;

  const frostCore = new THREE.Group();
  frostCore.name = 'frostCore';
  core.add(frostCore);
  extras.frostCore = frostCore;

  // Inner dark-core abyssal sapphire bipyramid shard (crisp dark mineral heart)
  const innerSapphireGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.265, rx: 0.004, rz: 0.004 },
    { y: -0.115, rx: 0.062, rz: 0.062 },
    { y: 0.015, rx: 0.088, rz: 0.088, sideFlare: 0.08 },
    { y: 0.145, rx: 0.060, rz: 0.060 },
    { y: 0.285, rx: 0.004, rz: 0.004 },
  ], 6, 0x070d1e, 0x1e3c68, { bakeColor: false }));
  frostCore.add(new THREE.Mesh(innerSapphireGeo, darkCoreMat));

  // Translucent faceted ice-cyan outer bipyramid crystal shell (y = -0.34..+0.36)
  const iceShellMat = dtTranslucentMat(ctx, 0.42, 1.34, 1.64, 0.36);
  const outerIceGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.340, rx: 0.005, rz: 0.005 },
    { y: -0.175, rx: 0.086, rz: 0.086, sideFlare: 0.06 },
    { y: 0.015, rx: 0.128, rz: 0.128, sideFlare: 0.10 },
    { y: 0.190, rx: 0.084, rz: 0.084, sideFlare: 0.06 },
    { y: 0.360, rx: 0.005, rz: 0.005 },
  ], 6, 0x7ce8ff, 0xe8fbff, { bakeColor: false }));
  frostCore.add(new THREE.Mesh(outerIceGeo, iceShellMat));

  // 6 beveled twilight sapphire-slate vertical prism ribs framing the translucent crystal edges
  const prismRibGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.325, rx: 0.008, rz: 0.012, zOff: 0.010 },
    { y: -0.165, rx: 0.014, rz: 0.022, zOff: 0.084 },
    { y: 0.015, rx: 0.018, rz: 0.028, zOff: 0.126, frontCrest: 0.012 },
    { y: 0.185, rx: 0.014, rz: 0.022, zOff: 0.082 },
    { y: 0.345, rx: 0.008, rz: 0.012, zOff: 0.010 },
  ], 4, 0x284b7a, 0x7ab4e2, { metallicSpec: 0.54 }));
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(prismRibGeo, shadedMat);
    rib.rotation.y = (i / 6) * TAU;
    frostCore.add(rib);
  }

  // Ornate beveled deep twilight sapphire-slate equatorial collar bezel + 6 ice-cyan pips
  const eqCollarGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.018, rx: 0.132, rz: 0.132 },
    { y: 0.015, rx: 0.152, rz: 0.152, sideFlare: 0.08 },
    { y: 0.048, rx: 0.130, rz: 0.130 },
  ], 6, 0x1b3358, 0x6ba6d8, { metallicSpec: 0.52 }));
  frostCore.add(new THREE.Mesh(eqCollarGeo, shadedMat));

  const eqPipGeo = trackGeo(buildReliquaryStarGeo(4, 0.026, 0.011, 0.018));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const pip = new THREE.Mesh(eqPipGeo, primaryMat);
    pip.position.set(Math.sin(a) * 0.152, 0.015, Math.cos(a) * 0.152);
    pip.rotation.y = a;
    frostCore.add(pip);
  }

  // 4 asymmetric subordinate cryo-crystal offshoot shards sprouting from the prism flanks
  const shardDarkGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.000, rx: 0.024, rz: 0.024 },
    { y: 0.075, rx: 0.028, rz: 0.028 },
    { y: 0.165, rx: 0.003, rz: 0.003 },
  ], 5, 0x1b3358, 0x76b4e4, { metallicSpec: 0.54 }));
  const shardGlowGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.000, rx: 0.014, rz: 0.014 },
    { y: 0.065, rx: 0.018, rz: 0.018 },
    { y: 0.145, rx: 0.002, rz: 0.002 },
  ], 4, 0x9ef0ff, 0xffffff, { bakeColor: false }));
  const offshoots: readonly [number, number, number, boolean][] = [
    [-0.105, -0.055, 0.44, true],
    [0.105, -0.035, -0.46, true],
    [-0.088, 0.035, 0.34, false],
    [0.088, 0.045, -0.36, false],
  ];
  for (let i = 0; i < offshoots.length; i++) {
    const [ox, oy, rz, isDark] = offshoots[i];
    const shard = new THREE.Mesh(isDark ? shardDarkGeo : shardGlowGeo, isDark ? shadedMat : secondaryMat);
    shard.position.set(ox, oy, isDark ? 0.020 : -0.024);
    shard.rotation.z = rz;
    frostCore.add(shard);
  }

  // Outer Halo: deep twilight sapphire-slate sovereign diadem arch (r = 0.30..0.38)
  // crowned with 5 bright jewel-separated glacial crystal spires
  const diademSapphireGeo = trackGeo(buildReliquaryHaloGeo(0.306, 0.362, 0.022, 28, {
    crestFreq: 6,
    crestAmp: 0.034,
    shade: { baseHex: 0x1b3358, rimHex: 0x629cd0, metallicSpec: 0.48 },
  }));
  const diademSilverGeo = trackGeo(buildReliquaryHaloGeo(0.348, 0.378, 0.015, 28, {
    crestFreq: 6,
    crestAmp: 0.036,
    shade: { baseHex: 0x284b7a, rimHex: 0x86bee8, metallicSpec: 0.56 },
  }));
  const diademIceTrimGeo = trackGeo(buildReliquaryHaloGeo(0.296, 0.312, 0.014, 28));
  haloOuter.add(
    new THREE.Mesh(diademSapphireGeo, shadedMat),
    new THREE.Mesh(diademSilverGeo, shadedMat),
    new THREE.Mesh(diademIceTrimGeo, primaryMat),
  );

  // 5 tall tapered glacial crystal spires crowning the sovereign diadem arch (max reach y = +0.495)
  const spireSpecs: readonly { ang: number; len: number; rBase: number; hornLen: number }[] = [
    { ang: Math.PI * 0.50, len: 0.138, rBase: 0.026, hornLen: 0.095 },
    { ang: Math.PI * 0.35, len: 0.112, rBase: 0.021, hornLen: 0.078 },
    { ang: Math.PI * 0.65, len: 0.112, rBase: 0.021, hornLen: 0.078 },
    { ang: Math.PI * 0.21, len: 0.088, rBase: 0.018, hornLen: 0.062 },
    { ang: Math.PI * 0.79, len: 0.088, rBase: 0.018, hornLen: 0.062 },
  ];
  for (let i = 0; i < spireSpecs.length; i++) {
    const sp = spireSpecs[i];
    const holder = new THREE.Group();
    holder.rotation.z = sp.ang - Math.PI * 0.5;

    // Tapered faceted twilight sapphire-slate spire cradle collar
    const spireGeo = trackGeo(buildReliquaryLoftGeo([
      { y: 0.342, rx: sp.rBase, rz: sp.rBase * 0.85 },
      { y: 0.342 + sp.len * 0.38, rx: sp.rBase * 0.76, rz: sp.rBase * 0.68 },
      { y: 0.342 + sp.len, rx: 0.003, rz: 0.003 },
    ], 6, 0x1b3358, 0x74b0e0, { metallicSpec: 0.54 }));
    holder.add(new THREE.Mesh(spireGeo, shadedMat));

    // Glowing ice-cyan inner crystal tip core
    const tipGeo = trackGeo(buildReliquaryLoftGeo([
      { y: 0.342 + sp.len * 0.25, rx: sp.rBase * 0.52, rz: sp.rBase * 0.45 },
      { y: 0.342 + sp.len * 1.08, rx: 0.002, rz: 0.002 },
    ], 4, 0x80ecff, 0xffffff, { bakeColor: false }));
    holder.add(new THREE.Mesh(tipGeo, i === 0 ? primaryMat : secondaryMat));

    // Twin flanking curved twilight sapphire-slate diadem cradle horns
    for (let s = -1; s <= 1; s += 2) {
      const horn = new THREE.Mesh(
        dtHornGeo(ctx, sp.hornLen, sp.rBase * 0.42, s * 0.024, -0.006, 0.008, 5, 4, 0x284b7a, 0x84bce8, 0.56),
        shadedMat,
      );
      horn.position.set(s * sp.rBase * 0.65, 0.340, 0);
      holder.add(horn);
    }
    haloOuter.add(holder);
  }

  // 2 subtle lower twilight sapphire-slate counter-spurs balancing the bottom of the diadem arch (y >= -0.405)
  const lowerSpurGeo = dtHornGeo(ctx, 0.058, 0.014, 0.022, -0.006, 0.006, 5, 4, 0x284b7a, 0x7eb6e4, 0.54);
  for (let s = -1; s <= 1; s += 2) {
    const spurHolder = new THREE.Group();
    spurHolder.rotation.z = Math.PI + s * 0.45;
    const spur = new THREE.Mesh(lowerSpurGeo, shadedMat);
    spur.position.set(0, 0.352, 0);
    if (s < 0) spur.rotation.y = Math.PI;
    spurHolder.add(spur);
    haloOuter.add(spurHolder);
  }

  // Inner Halo: counter-rotating 6-point snowflake starlight crystal ring (r = 0.20..0.25)
  const cryoInnerGeo = trackGeo(buildReliquaryHaloGeo(0.206, 0.246, 0.014, 18, {
    shade: { baseHex: 0x1b3358, rimHex: 0x6ea8dc, metallicSpec: 0.52 },
  }));
  const cryoGlowGeo = trackGeo(buildReliquaryHaloGeo(0.196, 0.210, 0.010, 18));
  haloInner.add(new THREE.Mesh(cryoInnerGeo, shadedMat), new THREE.Mesh(cryoGlowGeo, secondaryMat));

  const flakeFrameGeo = trackGeo(buildReliquaryStarGeo(6, 0.052, 0.021, 0.016, {
    baseHex: 0x284b7a,
    rimHex: 0x84bce8,
    metallicSpec: 0.56,
  }));
  const flakeGlowGeo = trackGeo(buildReliquaryStarGeo(6, 0.030, 0.012, 0.022));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const flake = new THREE.Group();
    flake.position.set(Math.cos(a) * 0.228, Math.sin(a) * 0.228, 0);
    flake.rotation.z = a;
    flake.add(new THREE.Mesh(flakeFrameGeo, shadedMat), new THREE.Mesh(flakeGlowGeo, secondaryMat));
    haloInner.add(flake);
  }
}

/**
 * Helper: builds one side seraphic wing-crest of Kala-Nasa's 3-Winged Nightlord Crown
 * (`voidWingL` or `voidWingR`) with identity transform on the returned Group.
 */
function dtBuildVoidWingSide(ctx: ReliquaryBuildCtx, side: -1 | 1): THREE.Group {
  const { shadedMat, primaryMat, secondaryMat, trackGeo } = ctx;
  const wing = new THREE.Group();
  wing.name = side < 0 ? 'voidWingL' : 'voidWingR';
  wing.position.set(side * 0.082, 0.072, -0.018);

  const orient = new THREE.Group();
  orient.rotation.y = -side * 0.14;
  wing.add(orient);

  // Obsidian-and-gold curved crown-shoulder wing plate
  const plateGeo = dtSidePlateGeo(ctx, side, 0.095, 0.112, 0.028, 0.014, 0x130b20, 0xf0c258, {
    taperBot: 0.54,
    flareOut: 0.14,
    notchBot: 0.024,
    metallicSpec: 0.56,
  });
  const plate = new THREE.Mesh(plateGeo, shadedMat);
  plate.position.set(side * 0.022, 0.068, 0.018);
  plate.rotation.z = -side * 0.44;
  orient.add(plate);

  // 4 dramatic multi-bladed dark-obsidian & gilded seraphic pinions (+13.5% wing breakout past outer halo)
  const blades: readonly {
    len: number;
    w: number;
    t: number;
    sy: number;
    sz: number;
    ang: number;
    yOff: number;
    baseHex: number;
    rimHex: number;
  }[] = [
    { len: 0.378, w: 0.070, t: 0.014, sy: 0.082, sz: -0.038, ang: 0.58, yOff: 0.044, baseHex: 0x120a1e, rimHex: 0xc85eff },
    { len: 0.320, w: 0.061, t: 0.013, sy: 0.055, sz: -0.044, ang: 0.28, yOff: 0.018, baseHex: 0xb8862e, rimHex: 0xffe498 },
    { len: 0.256, w: 0.054, t: 0.012, sy: 0.032, sz: -0.040, ang: -0.02, yOff: -0.012, baseHex: 0x160d24, rimHex: 0xd664ff },
    { len: 0.190, w: 0.046, t: 0.011, sy: 0.016, sz: -0.030, ang: -0.32, yOff: -0.040, baseHex: 0xaa7c2a, rimHex: 0xffdc88 },
  ];

  for (let i = 0; i < blades.length; i++) {
    const b = blades[i];
    const baseGeo = buildReliquaryPinionGeo(b.len, b.w, b.t, b.sy, b.sz, {
      baseHex: b.baseHex,
      rimHex: b.rimHex,
      metallicSpec: 0.58,
    });
    const finalGeo = side > 0
      ? trackGeo(baseGeo)
      : trackGeo(dtMirrorGeoX(baseGeo, { baseHex: b.baseHex, rimHex: b.rimHex, metallicSpec: 0.58 }));
    if (side < 0) baseGeo.dispose();
    const blade = new THREE.Mesh(finalGeo, shadedMat);
    blade.position.set(0, b.yOff, -0.004 * i);
    blade.rotation.z = side * b.ang;
    orient.add(blade);
  }

  // Razor violet-magenta & crimson-violet HDR rim-edge blades tracing the seraphic sweep
  const rimBlades: readonly [number, number, number, number, number, boolean][] = [
    [0.392, 0.023, 0.089, 0.62, 0.052, true],
    [0.302, 0.018, 0.052, 0.30, 0.020, false],
  ];
  for (let i = 0; i < rimBlades.length; i++) {
    const [len, w, sy, ang, yOff, isPrimary] = rimBlades[i];
    const baseGeo = buildReliquaryPinionGeo(len, w, 0.008, sy, -0.022);
    const finalGeo = side > 0 ? trackGeo(baseGeo) : trackGeo(dtMirrorGeoX(baseGeo));
    if (side < 0) baseGeo.dispose();
    const rimMesh = new THREE.Mesh(finalGeo, isPrimary ? primaryMat : secondaryMat);
    rimMesh.position.set(side * 0.004, yOff, 0.012);
    rimMesh.rotation.z = side * ang;
    orient.add(rimMesh);
  }

  return wing;
}

/**
 * Helper: builds Kala-Nasa's ascendant central top seraphic crown wing-crest (`voidWingTop`).
 */
function dtBuildVoidWingTop(ctx: ReliquaryBuildCtx): THREE.Group {
  const { shadedMat, primaryMat, secondaryMat, trackGeo } = ctx;
  const topWing = new THREE.Group();
  topWing.name = 'voidWingTop';
  topWing.position.set(0, 0.165, -0.014);

  // Gilded obsidian crown-brow clasp anchoring the third seraphic crest
  const clasp = new THREE.Mesh(
    trackGeo(buildReliquaryStarGeo(4, 0.068, 0.028, 0.024, {
      baseHex: 0xc49034,
      rimHex: 0xffe49c,
      metallicSpec: 0.64,
    })),
    shadedMat,
  );
  clasp.position.set(0, 0.014, 0.014);
  topWing.add(clasp);

  // Central ascendant sovereign obsidian blade (+13.6% crown crest breakout past outer halo)
  const centerBladeGeo = trackGeo(buildReliquaryPinionGeo(0.335, 0.072, 0.016, 0, -0.026, {
    baseHex: 0x130b20,
    rimHex: 0xd062ff,
    metallicSpec: 0.56,
  }));
  const centerBlade = new THREE.Mesh(centerBladeGeo, shadedMat);
  centerBlade.rotation.z = Math.PI * 0.5;
  topWing.add(centerBlade);

  const centerEdgeGeo = trackGeo(buildReliquaryPinionGeo(0.350, 0.023, 0.009, 0, -0.015));
  const centerEdge = new THREE.Mesh(centerEdgeGeo, primaryMat);
  centerEdge.rotation.z = Math.PI * 0.5;
  centerEdge.position.z = 0.012;
  topWing.add(centerEdge);

  // Twin pairs of flanking gilded & obsidian ascendant crown-feathers
  const flankSpecs: readonly [number, number, number, number, number, number][] = [
    [0.273, 0.052, 0.28, 0xbf8c32, 0xffe498, 0.008],
    [0.202, 0.044, 0.54, 0x180e28, 0xc85eff, -0.004],
  ];
  for (let i = 0; i < flankSpecs.length; i++) {
    const [len, w, ang, baseHex, rimHex, zOff] = flankSpecs[i];
    const rawFlank = buildReliquaryPinionGeo(len, w, 0.012, 0.024, -0.018, {
      baseHex,
      rimHex,
      metallicSpec: 0.58,
    });
    const rightGeo = trackGeo(rawFlank);
    const leftGeo = trackGeo(dtMirrorGeoX(rawFlank, { baseHex, rimHex, metallicSpec: 0.58 }));

    const rightMesh = new THREE.Mesh(rightGeo, shadedMat);
    rightMesh.rotation.z = Math.PI * 0.5 - ang;
    rightMesh.position.set(0.014, 0.004, zOff);

    const leftMesh = new THREE.Mesh(leftGeo, shadedMat);
    leftMesh.rotation.z = Math.PI * 0.5 + ang;
    leftMesh.position.set(-0.014, 0.004, zOff);

    topWing.add(rightMesh, leftMesh);
  }

  // Twin crimson-violet HDR inner crown filaments
  const filamentBase = buildReliquaryPinionGeo(0.256, 0.016, 0.007, 0.020, -0.011);
  const filRGeo = trackGeo(filamentBase);
  const filLGeo = trackGeo(dtMirrorGeoX(filamentBase));
  const filR = new THREE.Mesh(filRGeo, secondaryMat);
  filR.rotation.z = Math.PI * 0.5 - 0.30;
  filR.position.set(0.016, 0.008, 0.014);
  const filL = new THREE.Mesh(filLGeo, secondaryMat);
  filL.rotation.z = Math.PI * 0.5 + 0.30;
  filL.position.set(-0.016, 0.008, 0.014);
  topWing.add(filR, filL);

  return topWing;
}

/**
 * 5. Kala-Nasa's Sundered 3-Winged Nightlord Crown & Obsidian Rift Core (`trophy_void`)
 */
function buildTrophyVoid(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, extras } = ctx;

  // Suspended dark-core void singularity orb
  const orbGeo = trackGeo(new THREE.IcosahedronGeometry(0.102, 2));
  core.add(new THREE.Mesh(orbGeo, darkCoreMat));

  // Serrated violet-crimson rift corona rings orbiting the dark singularity
  const coronaPrimaryGeo = trackGeo(buildReliquaryHaloGeo(0.116, 0.168, 0.013, 24, {
    crestFreq: 12,
    crestAmp: 0.135,
  }));
  const coronaPrimary = new THREE.Mesh(coronaPrimaryGeo, primaryMat);
  coronaPrimary.rotation.set(0.42, 0.16, -0.26);
  core.add(coronaPrimary);

  const coronaSecondaryGeo = trackGeo(buildReliquaryHaloGeo(0.112, 0.144, 0.010, 20, {
    crestFreq: 8,
    crestAmp: 0.105,
  }));
  const coronaSecondary = new THREE.Mesh(coronaSecondaryGeo, secondaryMat);
  coronaSecondary.rotation.set(-0.56, -0.24, 0.38);
  core.add(coronaSecondary);

  // Obsidian-gold singularity containment band framing the dark heart
  const eqBandGeo = trackGeo(buildReliquaryHaloGeo(0.124, 0.148, 0.015, 18, {
    shade: { baseHex: 0x160d24, rimHex: 0xf0c258, metallicSpec: 0.58 },
  }));
  const eqBand = new THREE.Mesh(eqBandGeo, shadedMat);
  eqBand.rotation.set(0.92, 0.14, 0.10);
  core.add(eqBand);

  // Twin jagged obsidian crescent rift-jaws sweeping around & hooking inward over the singularity orb
  for (let s = -1; s <= 1; s += 2) {
    const mainJaw = new THREE.Mesh(
      dtHornGeo(ctx, 0.350, 0.040, -s * 0.340, -0.120, 0.018, 9, 6, 0x130b20, 0xc85eff, 0.56),
      shadedMat,
    );
    mainJaw.position.set(s * 0.064, -0.228, 0);
    mainJaw.rotation.z = -s * 1.18;
    core.add(mainJaw);

    const goldFang = new THREE.Mesh(
      dtHornGeo(ctx, 0.255, 0.020, -s * 0.245, -0.082, -0.014, 7, 5, 0xc49034, 0xffe49c, 0.62),
      shadedMat,
    );
    goldFang.position.set(s * 0.078, -0.214, -0.014);
    goldFang.rotation.z = -s * 1.12;
    core.add(goldFang);

    const jawGlowEdge = new THREE.Mesh(
      dtRawHornGeo(ctx, 0.310, 0.011, -s * 0.305, -0.108, 0.024, 7, 4),
      secondaryMat,
    );
    jawGlowEdge.position.set(s * 0.056, -0.218, 0.010);
    jawGlowEdge.rotation.z = -s * 1.16;
    core.add(jawGlowEdge);
  }

  // Lower obsidian pendulum keystone spike anchoring the rift-jaws (y = -0.37..-0.22)
  const keystoneGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.368, rx: 0.004, rz: 0.004 },
    { y: -0.285, rx: 0.034, rz: 0.030, frontCrest: 0.012, backCrest: 0.012 },
    { y: -0.232, rx: 0.062, rz: 0.052 },
    { y: -0.212, rx: 0.046, rz: 0.042 },
  ], 6, 0x150d24, 0xf0c258, { metallicSpec: 0.54 }));
  core.add(new THREE.Mesh(keystoneGeo, shadedMat));

  const keystoneGem = new THREE.Mesh(trackGeo(buildReliquaryStarGeo(4, 0.028, 0.012, 0.018)), primaryMat);
  keystoneGem.position.set(0, -0.248, 0.036);
  core.add(keystoneGem);

  // Kala-Nasa's iconic 3-Winged Nightlord Crown
  const voidWingL = dtBuildVoidWingSide(ctx, -1);
  const voidWingR = dtBuildVoidWingSide(ctx, 1);
  const voidWingTop = dtBuildVoidWingTop(ctx);
  core.add(voidWingL, voidWingR, voidWingTop);
  extras.voidWingL = voidWingL;
  extras.voidWingR = voidWingR;
  extras.voidWingTop = voidWingTop;

  // Outer Halo: sweeping obsidian-gold eclipsed nightlord halo ring (r = 0.38..0.46)
  // studded with curved obsidian spikes & glowing crimson-violet sigils
  const nightHaloGeo = trackGeo(buildReliquaryHaloGeo(0.384, 0.448, 0.024, 32, {
    crestFreq: 8,
    crestAmp: 0.028,
    shade: { baseHex: 0x110a1c, rimHex: 0xc458ff, metallicSpec: 0.52 },
  }));
  const nightGoldInnerGeo = trackGeo(buildReliquaryHaloGeo(0.376, 0.394, 0.015, 32, {
    shade: { baseHex: 0xc49034, rimHex: 0xffe296, metallicSpec: 0.62 },
  }));
  const nightGoldOuterGeo = trackGeo(buildReliquaryHaloGeo(0.438, 0.456, 0.015, 32, {
    crestFreq: 8,
    crestAmp: 0.026,
    shade: { baseHex: 0xc49034, rimHex: 0xffe296, metallicSpec: 0.62 },
  }));
  haloOuter.add(
    new THREE.Mesh(nightHaloGeo, shadedMat),
    new THREE.Mesh(nightGoldInnerGeo, shadedMat),
    new THREE.Mesh(nightGoldOuterGeo, shadedMat),
  );

  // 8 tangential curved obsidian spikes + 8 glowing crimson-violet sigils around the nightlord halo
  const haloSpikeGeo = dtHornGeo(ctx, 0.096, 0.017, -0.044, -0.016, 0.010, 5, 5, 0x160d26, 0xd46aff, 0.56);
  const sigilFrameGeo = trackGeo(buildReliquaryStarGeo(4, 0.036, 0.015, 0.018, {
    baseHex: 0xc49034,
    rimHex: 0xffe296,
    metallicSpec: 0.60,
  }));
  const sigilGemGeo = trackGeo(buildReliquaryStarGeo(4, 0.022, 0.009, 0.024));
  for (let i = 0; i < 8; i++) {
    const spikeAng = (i / 8) * TAU;
    const spikeHolder = new THREE.Group();
    spikeHolder.rotation.z = spikeAng;
    const spike = new THREE.Mesh(haloSpikeGeo, shadedMat);
    spike.position.set(0.432, -0.012, 0);
    spike.rotation.z = 0.22;
    spikeHolder.add(spike);
    haloOuter.add(spikeHolder);

    const sigilAng = spikeAng + Math.PI / 8;
    const sigil = new THREE.Group();
    sigil.position.set(Math.cos(sigilAng) * 0.415, Math.sin(sigilAng) * 0.415, 0);
    sigil.rotation.z = sigilAng;
    sigil.add(
      new THREE.Mesh(sigilFrameGeo, shadedMat),
      new THREE.Mesh(sigilGemGeo, i % 2 === 0 ? primaryMat : secondaryMat),
    );
    haloOuter.add(sigil);
  }

  // Inner Halo: counter-rotating inner void-fracture ring (r = 0.24..0.30) with 6 orbiting rift shards
  const fractureRingGeo = trackGeo(buildReliquaryHaloGeo(0.246, 0.296, 0.015, 24, {
    crestFreq: 6,
    crestAmp: 0.042,
    shade: { baseHex: 0x1a0e2b, rimHex: 0xd264ff, metallicSpec: 0.54 },
  }));
  const fractureGlowGeo = trackGeo(buildReliquaryHaloGeo(0.238, 0.250, 0.011, 24));
  haloInner.add(new THREE.Mesh(fractureRingGeo, shadedMat), new THREE.Mesh(fractureGlowGeo, primaryMat));

  const riftShardDarkGeo = dtFlatShadedGeo(
    ctx,
    new THREE.OctahedronGeometry(0.036, 0),
    0x160c26,
    0xc85eff,
    { metallicSpec: 0.58 },
  );
  const riftShardGlowGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const shard = new THREE.Group();
    shard.position.set(Math.cos(a) * 0.272, Math.sin(a) * 0.272, 0);
    shard.rotation.z = a + 0.34;
    const outerCrystal = new THREE.Mesh(riftShardDarkGeo, shadedMat);
    outerCrystal.scale.set(0.62, 1.45, 0.56);
    const innerEdge = new THREE.Mesh(riftShardGlowGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    innerEdge.scale.set(0.45, 1.65, 0.42);
    innerEdge.position.set(0.010, 0, 0.012);
    shard.add(outerCrystal, innerEdge);
    haloInner.add(shard);
  }
}

// ============================================================================
// B14 Sculpted Awakening Relic Reliquaries (4), Shared Animator & Gallery View
// Splice-ready fragment for src/render/relicPedestalView.ts (zero imports, rc* locals)
// ============================================================================

/** Builds a faceted beveled V-chevron deflect node pointing radially along +Y. */
function rcBuildChevronGeo(
  armLen: number,
  armWidth: number,
  halfDepth: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const spreadX = armLen * 0.84;
  const backY = -armLen * 0.52;
  const innerY = armWidth * 0.58;
  const tipY = armLen * 0.56;
  const hw = armWidth * 0.5;

  // 8 perimeter vertices in XY + 2 raised apices (+Z / -Z) at the chevron spine
  const positions: number[] = [
    0, tipY * 0.35, halfDepth,          // 0: front apex
    0, tipY * 0.35, -halfDepth,         // 1: back apex
    0, tipY, 0,                         // 2: outer peak
    spreadX, backY + hw, 0,             // 3: right outer wingtip
    spreadX * 0.82, backY - hw, 0,      // 4: right inner heel
    0, innerY - hw, 0,                  // 5: inner crotch notch
    -spreadX * 0.82, backY - hw, 0,     // 6: left inner heel
    -spreadX, backY + hw, 0,            // 7: left outer wingtip
  ];

  const indices: number[] = [];
  const ring = [2, 3, 4, 5, 6, 7];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    indices.push(0, a, b);
    indices.push(1, b, a);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeReliquaryGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.58,
    });
  }
  return geo;
}

/**
 * Builds a sweeping tapered crescent arc blade centered along +X (angle 0) in the XY plane,
 * tapering to razor tips at +-arcSpan/2.
 */
function rcBuildArcCrescentGeo(
  innerR: number,
  outerR: number,
  arcSpan: number,
  halfDepth: number,
  segs: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.52);
  const halfWidth = (outerR - innerR) * 0.5;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcSpan;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const profile = Math.sin(u * Math.PI);
    const w = Math.max(0.0025, halfWidth * (0.14 + 0.86 * Math.pow(profile, 0.72)));
    const d = Math.max(0.002, halfDepth * (0.18 + 0.82 * Math.pow(profile, 0.78)));

    const ri = midR - w * 0.85;
    const ro = midR + w * 1.15;
    const rm = lerp(ri, ro, 0.48);

    positions.push(
      ca * ri, sa * ri, 0,
      ca * rm, sa * rm, d,
      ca * ro, sa * ro, 0,
      ca * rm, sa * rm, -d,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  const tipStartIdx = positions.length / 3;
  const aStart = -arcSpan * 0.54;
  positions.push(Math.cos(aStart) * midR, Math.sin(aStart) * midR, 0);
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    indices.push(tipStartIdx, sn, s);
  }

  const tipEndIdx = positions.length / 3;
  const aEnd = arcSpan * 0.54;
  positions.push(Math.cos(aEnd) * midR, Math.sin(aEnd) * midR, 0);
  const lastRow = segs * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    indices.push(lastRow + s, tipEndIdx, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeReliquaryGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.62,
    });
  }
  return geo;
}

/** Builds an 8-facet beveled bipyramid diamond jewel / pointer finial centered at origin. */
function rcBuildFacetedDiamondGeo(
  rx: number,
  ry: number,
  rz: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const positions: number[] = [
    0, ry, 0,      // 0: top apex
    0, -ry, 0,     // 1: bottom apex
    rx, 0, 0,      // 2: +X
    0, 0, rz,      // 3: +Z
    -rx, 0, 0,     // 4: -X
    0, 0, -rz,     // 5: -Z
  ];
  const indices: number[] = [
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
    return bakeReliquaryGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.16,
      metallicSpec: shade.metallicSpec ?? 0.64,
    });
  }
  return geo;
}

// ----------------------------------------------------------------------------
// 6. Awakening Relic — `relic_parry_aegis` (Gilded Mirror-Buckler Crest)
// ----------------------------------------------------------------------------
function buildRelicParryAegis(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, trackGeo } = ctx;

  // Rear domed obsidian-and-gold buckler shell (rotated so local +Y faces +Z)
  const rearShellGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.095, rx: 0.042, rz: 0.042 },
    { y: -0.072, rx: 0.125, rz: 0.125 },
    { y: -0.036, rx: 0.215, rz: 0.215 },
    { y: 0.005, rx: 0.258, rz: 0.258 },
    { y: 0.022, rx: 0.235, rz: 0.235 },
  ], 12, 0x1a1826, 0xf2c860, { aoStrength: 0.26, metallicSpec: 0.54 }));
  const rearShell = new THREE.Mesh(rearShellGeo, shadedMat);
  rearShell.rotation.x = Math.PI * 0.5;
  core.add(rearShell);

  // Polished silver-azure concave mirror dish with raised central boss facing +Z
  const mirrorDishGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.018, rx: 0.228, rz: 0.228 },
    { y: 0.036, rx: 0.214, rz: 0.214 },
    { y: 0.016, rx: 0.150, rz: 0.150 },
    { y: 0.012, rx: 0.088, rz: 0.088 },
    { y: 0.038, rx: 0.056, rz: 0.056 },
    { y: 0.056, rx: 0.018, rz: 0.018 },
  ], 16, 0x82acd6, 0xf2fbff, { aoStrength: 0.14, metallicSpec: 0.74 }));
  const mirrorDish = new THREE.Mesh(mirrorDishGeo, shadedMat);
  mirrorDish.rotation.x = Math.PI * 0.5;
  core.add(mirrorDish);

  // Dark obsidian recessed inner fillet ring framing the silver mirror dish
  const innerFilletGeo = trackGeo(buildReliquaryHaloGeo(0.204, 0.236, 0.022, 24, {
    shade: { baseHex: 0x161726, rimHex: 0xa4d4ff, metallicSpec: 0.46 },
  }));
  const innerFillet = new THREE.Mesh(innerFilletGeo, shadedMat);
  innerFillet.position.z = 0.024;
  core.add(innerFillet);

  // 12-scalloped burnished gold rim bezel around the mirror-buckler face
  const scallopedRimGeo = trackGeo(buildReliquaryHaloGeo(0.224, 0.316, 0.034, 36, {
    crestFreq: 12,
    crestAmp: 0.078,
    shade: { baseHex: 0xc99232, rimHex: 0xffea9e, metallicSpec: 0.66 },
  }));
  const scallopedRim = new THREE.Mesh(scallopedRimGeo, shadedMat);
  scallopedRim.position.z = 0.016;
  core.add(scallopedRim);

  // Embossed 8-point golden parry star crest on front (plus smaller gilded back crest)
  const frontStarGeo = trackGeo(buildReliquaryStarGeo(8, 0.194, 0.078, 0.042, {
    baseHex: 0xdca43c,
    rimHex: 0xfff2b4,
    metallicSpec: 0.68,
  }));
  const frontStar = new THREE.Mesh(frontStarGeo, shadedMat);
  frontStar.position.z = 0.038;
  core.add(frontStar);

  const backStarGeo = trackGeo(buildReliquaryStarGeo(8, 0.142, 0.062, 0.026, {
    baseHex: 0xc28c2c,
    rimHex: 0xffe492,
    metallicSpec: 0.60,
  }));
  const backStar = new THREE.Mesh(backStarGeo, shadedMat);
  backStar.position.z = -0.064;
  backStar.rotation.y = Math.PI;
  core.add(backStar);

  // Luminous golden 4-point parry apex & mirror-sheen glint collar
  const apexStarGeo = trackGeo(buildReliquaryStarGeo(4, 0.088, 0.032, 0.028));
  const apexStar = new THREE.Mesh(apexStarGeo, primaryMat);
  apexStar.position.z = 0.066;
  core.add(apexStar);

  const mirrorGlintGeo = trackGeo(buildReliquaryHaloGeo(0.132, 0.160, 0.011, 16, {
    crestFreq: 8,
    crestAmp: 0.05,
  }));
  const mirrorGlint = new THREE.Mesh(mirrorGlintGeo, secondaryMat);
  mirrorGlint.position.z = 0.044;
  core.add(mirrorGlint);

  // 4 cardinal sculpted gold shield-rim rivets
  const rivetGeo = trackGeo(rcBuildFacetedDiamondGeo(0.022, 0.038, 0.020, {
    baseHex: 0xdca63e,
    rimHex: 0xfff2b6,
    metallicSpec: 0.66,
  }));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5);
    const rivet = new THREE.Mesh(rivetGeo, shadedMat);
    rivet.position.set(Math.cos(a) * 0.308, Math.sin(a) * 0.308, 0.020);
    rivet.rotation.z = a - Math.PI * 0.5;
    core.add(rivet);
  }

  // haloOuter: gilded hexagonal parry-ward outer halo ring (r = 0.34..0.41) + 4 deflect chevron nodes
  const outerWardGeo = trackGeo(buildReliquaryHaloGeo(0.340, 0.406, 0.016, 24, {
    crestFreq: 6,
    crestAmp: 0.048,
  }));
  haloOuter.add(new THREE.Mesh(outerWardGeo, primaryMat));

  const hexFrameGeo = trackGeo(buildReliquaryHaloGeo(0.352, 0.386, 0.022, 6, {
    shade: { baseHex: 0xc28c2e, rimHex: 0xffe89c, metallicSpec: 0.62 },
  }));
  haloOuter.add(new THREE.Mesh(hexFrameGeo, shadedMat));

  const chevronGoldGeo = trackGeo(rcBuildChevronGeo(0.068, 0.028, 0.018, {
    baseHex: 0xdca63e,
    rimHex: 0xfff2b6,
    metallicSpec: 0.68,
  }));
  const chevronGlowGeo = trackGeo(rcBuildChevronGeo(0.050, 0.020, 0.012));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5);
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    const nodeGold = new THREE.Mesh(chevronGoldGeo, shadedMat);
    nodeGold.position.set(ca * 0.376, sa * 0.376, 0);
    nodeGold.rotation.z = a - Math.PI * 0.5;
    haloOuter.add(nodeGold);

    const nodeGlow = new THREE.Mesh(chevronGlowGeo, secondaryMat);
    nodeGlow.position.set(ca * 0.356, sa * 0.356, 0.008);
    nodeGlow.rotation.z = a - Math.PI * 0.5;
    haloOuter.add(nodeGlow);
  }

  // haloInner: counter-rotating inner silver-gold mirror glint ring (r = 0.24..0.28)
  const innerGlintRingGeo = trackGeo(buildReliquaryHaloGeo(0.240, 0.280, 0.012, 24, {
    crestFreq: 8,
    crestAmp: 0.055,
  }));
  haloInner.add(new THREE.Mesh(innerGlintRingGeo, secondaryMat));

  const glintPipGeo = trackGeo(rcBuildFacetedDiamondGeo(0.016, 0.030, 0.012));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + Math.PI * 0.25;
    const pip = new THREE.Mesh(glintPipGeo, primaryMat);
    pip.position.set(Math.cos(a) * 0.264, Math.sin(a) * 0.264, 0.010);
    pip.rotation.z = a - Math.PI * 0.5;
    haloInner.add(pip);
  }
}

// ----------------------------------------------------------------------------
// 7. Awakening Relic — `relic_sky_pinion` (Celestial Feathered Wind-Pinion)
// ----------------------------------------------------------------------------
function buildRelicSkyPinion(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, trackGeo, extras } = ctx;

  // Sculpted gilded wind-crest medallion spine (aerodynamic dorsal/ventral keel)
  const spineGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.34, rx: 0.010, rz: 0.012 },
    { y: -0.22, rx: 0.034, rz: 0.030, frontCrest: 0.014, backCrest: 0.010 },
    { y: -0.10, rx: 0.068, rz: 0.048, frontCrest: 0.018, backCrest: 0.014, sideFlare: 0.12 },
    { y: 0.01, rx: 0.094, rz: 0.056, frontCrest: 0.022, backCrest: 0.018, sideFlare: 0.14 },
    { y: 0.13, rx: 0.072, rz: 0.046, frontCrest: 0.018, backCrest: 0.014, sideFlare: 0.10 },
    { y: 0.27, rx: 0.038, rz: 0.030, frontCrest: 0.014, backCrest: 0.010 },
    { y: 0.42, rx: 0.008, rz: 0.010 },
  ], 8, 0xd2a240, 0xfff2b8, { aoStrength: 0.22, metallicSpec: 0.64 }));
  core.add(new THREE.Mesh(spineGeo, shadedMat));

  // Central dark-sapphire wind medallion cabochon + scalloped gold bezel + cyan wind-star
  const cabochonGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.054, rx: 0.028, rz: 0.028 },
    { y: -0.028, rx: 0.088, rz: 0.088 },
    { y: 0.028, rx: 0.088, rz: 0.088 },
    { y: 0.058, rx: 0.032, rz: 0.032 },
  ], 12, 0x14264a, 0x72e8ff, { aoStrength: 0.18, metallicSpec: 0.62 }));
  const cabochon = new THREE.Mesh(cabochonGeo, shadedMat);
  cabochon.rotation.x = Math.PI * 0.5;
  cabochon.position.y = 0.01;
  core.add(cabochon);

  const medallionBezelGeo = trackGeo(buildReliquaryHaloGeo(0.082, 0.130, 0.024, 16, {
    crestFreq: 4,
    crestAmp: 0.09,
    shade: { baseHex: 0xd6a642, rimHex: 0xfff4be, metallicSpec: 0.66 },
  }));
  const medallionBezel = new THREE.Mesh(medallionBezelGeo, shadedMat);
  medallionBezel.position.y = 0.01;
  core.add(medallionBezel);

  const windStarGeo = trackGeo(buildReliquaryStarGeo(4, 0.096, 0.032, 0.030));
  const windStarFront = new THREE.Mesh(windStarGeo, primaryMat);
  windStarFront.position.set(0, 0.01, 0.044);
  core.add(windStarFront);

  const windStarBack = new THREE.Mesh(windStarGeo, primaryMat);
  windStarBack.position.set(0, 0.01, -0.044);
  windStarBack.rotation.y = Math.PI;
  core.add(windStarBack);

  // Shared feather geometries for symmetric sweeping arched pinions (pinionL / pinionR)
  const featherSpecs = [
    { len: 0.345, w: 0.076, t: 0.022, sy: 0.135, sz: -0.055, rotZ: 0.44, yOff: 0.058, tip: true },
    { len: 0.325, w: 0.068, t: 0.020, sy: 0.082, sz: -0.046, rotZ: 0.15, yOff: 0.020, tip: true },
    { len: 0.268, w: 0.058, t: 0.018, sy: 0.032, sz: -0.034, rotZ: -0.14, yOff: -0.020, tip: true },
    { len: 0.198, w: 0.048, t: 0.016, sy: -0.018, sz: -0.024, rotZ: -0.42, yOff: -0.058, tip: false },
  ];

  const primaryFeatherGeos = featherSpecs.map((f) =>
    trackGeo(buildReliquaryPinionGeo(f.len, f.w, f.t, f.sy, f.sz, {
      baseHex: 0xe2cc94,
      rimHex: 0x8ef2ff,
      metallicSpec: 0.58,
    })),
  );
  const quillRibGeos = featherSpecs.map((f) =>
    trackGeo(buildReliquaryPinionGeo(f.len * 0.90, f.w * 0.42, f.t * 1.15, f.sy * 0.90, f.sz * 0.88, {
      baseHex: 0x14264c,
      rimHex: 0x62e2ff,
      metallicSpec: 0.54,
    })),
  );
  const tipGlowGeo = trackGeo(buildReliquaryPinionGeo(0.112, 0.036, 0.012, 0.024, -0.012));

  const covertBase = srgbHexToLinear(0xd6a640);
  const covertRim = srgbHexToLinear(0xfff2b4);
  const covertArchGeo = trackGeo(bakeReliquaryGeo(
    buildCurvedHornGeo(0.165, 0.026, 0.075, 0.030, -0.028, 7, 6, covertBase, covertRim),
    0xd6a640,
    0xfff2b4,
    { aoStrength: 0.20, metallicSpec: 0.64 },
  ));

  const buildWingAssembly = (sideSign: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();
    wing.name = sideSign < 0 ? 'pinionL' : 'pinionR';
    wing.position.set(sideSign * 0.062, 0.012, -0.010);

    const holder = new THREE.Group();
    if (sideSign < 0) holder.scale.x = -1;
    wing.add(holder);

    // Sculpted gilded shoulder covert arch locking wing cleanly into spine
    const covert = new THREE.Mesh(covertArchGeo, shadedMat);
    covert.position.set(-0.008, 0.042, 0.014);
    covert.rotation.z = -1.02;
    holder.add(covert);

    for (let i = 0; i < featherSpecs.length; i++) {
      const f = featherSpecs[i];
      const feather = new THREE.Mesh(primaryFeatherGeos[i], shadedMat);
      feather.position.set(0, f.yOff, -i * 0.006);
      feather.rotation.z = f.rotZ;
      holder.add(feather);

      // Dark-sapphire quill rib along the leading ridge
      const quill = new THREE.Mesh(quillRibGeos[i], shadedMat);
      quill.position.set(0.006, f.yOff + 0.004, 0.010 - i * 0.005);
      quill.rotation.z = f.rotZ + 0.02;
      holder.add(quill);

      // Radiant electric-cyan luminous feather tips on outer 3 blades
      if (f.tip) {
        const tip = new THREE.Mesh(tipGlowGeo, primaryMat);
        const ca = Math.cos(f.rotZ);
        const sa = Math.sin(f.rotZ);
        const dist = f.len * 0.68;
        tip.position.set(
          ca * dist - sa * (f.sy * 0.56),
          f.yOff + sa * dist + ca * (f.sy * 0.56),
          f.sz * 0.72 + 0.004,
        );
        tip.rotation.z = f.rotZ + 0.24;
        holder.add(tip);
      }
    }

    return wing;
  };

  const pinionL = buildWingAssembly(-1);
  const pinionR = buildWingAssembly(1);
  core.add(pinionL, pinionR);
  extras.pinionL = pinionL;
  extras.pinionR = pinionR;

  // haloOuter: aerodynamic swept wind-slipstream ring (r = 0.34..0.41) + twin curved gold wind-crescents
  const slipstreamGeo = trackGeo(buildReliquaryHaloGeo(0.340, 0.408, 0.014, 32, {
    crestFreq: 2,
    crestAmp: 0.042,
  }));
  haloOuter.add(new THREE.Mesh(slipstreamGeo, primaryMat));

  const windCrescentGeo = trackGeo(rcBuildArcCrescentGeo(0.354, 0.422, 1.18, 0.020, 14, {
    baseHex: 0xd4a43c,
    rimHex: 0xfff2b4,
    metallicSpec: 0.64,
  }));
  const crescentR = new THREE.Mesh(windCrescentGeo, shadedMat);
  haloOuter.add(crescentR);

  const crescentL = new THREE.Mesh(windCrescentGeo, shadedMat);
  crescentL.rotation.z = Math.PI;
  haloOuter.add(crescentL);

  // haloInner: counter-rotating gilded feather-vane inner ring (r = 0.22..0.26)
  const vaneRingGeo = trackGeo(buildReliquaryHaloGeo(0.220, 0.260, 0.012, 24, {
    crestFreq: 6,
    crestAmp: 0.06,
  }));
  haloInner.add(new THREE.Mesh(vaneRingGeo, secondaryMat));

  const miniVaneGeo = trackGeo(buildReliquaryPinionGeo(0.072, 0.024, 0.010, 0.018, 0.004, {
    baseHex: 0xd6a640,
    rimHex: 0xfff2b6,
    metallicSpec: 0.62,
  }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const vane = new THREE.Mesh(miniVaneGeo, shadedMat);
    vane.position.set(Math.cos(a) * 0.244, Math.sin(a) * 0.244, 0.006);
    vane.rotation.z = a + Math.PI * 0.42;
    haloInner.add(vane);
  }
}

// ----------------------------------------------------------------------------
// 8. Awakening Relic — `relic_blood_chalice` (Crimson-Gold Ritual Chalice)
// ----------------------------------------------------------------------------
function buildRelicBloodChalice(ctx: ReliquaryBuildCtx): void {
  const { core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, extras } = ctx;

  // Ornate fluted dark-garnet & blood-ruby ritual chalice (y = -0.34..+0.12)
  const chaliceBodyGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.340, rx: 0.164, rz: 0.164, sideFlare: 0.06 },
    { y: -0.305, rx: 0.146, rz: 0.146, sideFlare: 0.05 },
    { y: -0.265, rx: 0.078, rz: 0.078, sideFlare: 0.04 },
    { y: -0.225, rx: 0.044, rz: 0.044 },
    { y: -0.180, rx: 0.088, rz: 0.088, sideFlare: 0.10 },
    { y: -0.135, rx: 0.042, rz: 0.042 },
    { y: -0.075, rx: 0.118, rz: 0.118, sideFlare: 0.07 },
    { y: -0.010, rx: 0.184, rz: 0.184, sideFlare: 0.07 },
    { y: 0.058, rx: 0.214, rz: 0.214, sideFlare: 0.06 },
    { y: 0.108, rx: 0.232, rz: 0.232, sideFlare: 0.05 },
    { y: 0.120, rx: 0.208, rz: 0.208, sideFlare: 0.04 },
  ], 12, 0x5c0a18, 0xb81834, { aoStrength: 0.34, metallicSpec: 0.46 }));
  core.add(new THREE.Mesh(chaliceBodyGeo, shadedMat));

  // Burnished gold collars: foot bezel, stem knop crown, calyx girdle, rolled cup rim
  const footTrimGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.338, rx: 0.172, rz: 0.172 },
    { y: -0.312, rx: 0.164, rz: 0.164 },
    { y: -0.296, rx: 0.142, rz: 0.142 },
  ], 12, 0xc88e2e, 0xffe492, { metallicSpec: 0.64 }));
  core.add(new THREE.Mesh(footTrimGeo, shadedMat));

  const knopTrimGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.198, rx: 0.078, rz: 0.078 },
    { y: -0.180, rx: 0.098, rz: 0.098, sideFlare: 0.10 },
    { y: -0.162, rx: 0.076, rz: 0.076 },
  ], 12, 0xcf9634, 0xffe898, { metallicSpec: 0.66 }));
  core.add(new THREE.Mesh(knopTrimGeo, shadedMat));

  const calyxTrimGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.082, rx: 0.114, rz: 0.114 },
    { y: -0.058, rx: 0.146, rz: 0.146, sideFlare: 0.08 },
    { y: -0.036, rx: 0.156, rz: 0.156 },
  ], 12, 0xc88e2e, 0xffe492, { metallicSpec: 0.64 }));
  core.add(new THREE.Mesh(calyxTrimGeo, shadedMat));

  const rimTrimGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.084, rx: 0.226, rz: 0.226 },
    { y: 0.108, rx: 0.244, rz: 0.244, sideFlare: 0.05 },
    { y: 0.124, rx: 0.222, rz: 0.222 },
  ], 12, 0xd49a36, 0xffea9c, { metallicSpec: 0.66 }));
  core.add(new THREE.Mesh(rimTrimGeo, shadedMat));

  // 6 gothic gilded flutes embracing the chalice bowl
  const bowlRibGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.072, rx: 0.016, rz: 0.022, zOff: 0.124, frontCrest: 0.008 },
    { y: 0.012, rx: 0.018, rz: 0.024, zOff: 0.194, frontCrest: 0.010 },
    { y: 0.098, rx: 0.016, rz: 0.022, zOff: 0.226, frontCrest: 0.009 },
  ], 6, 0xd29834, 0xffea9a, { metallicSpec: 0.64 }));
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(bowlRibGeo, shadedMat);
    rib.rotation.y = (i / 6) * TAU;
    core.add(rib);
  }

  // Twin curved blood-ruby & burnished-gold dragon-horn handles (+X / -X) with dark-garnet counter-scroll spurs
  const hornBase = srgbHexToLinear(0xc88a2e);
  const hornRim = srgbHexToLinear(0xb81834);
  const upperHandleGeo = trackGeo(bakeReliquaryGeo(
    buildCurvedHornGeo(0.255, 0.032, 0.148, 0.025, 0.012, 9, 6, hornBase, hornRim),
    0xc88a2e,
    0xb81834,
    { aoStrength: 0.22, metallicSpec: 0.60 },
  ));
  const lowerScrollGeo = trackGeo(bakeReliquaryGeo(
    buildCurvedHornGeo(0.145, 0.022, 0.088, -0.020, 0.008, 7, 6, srgbHexToLinear(0x5c0a18), srgbHexToLinear(0xb81834)),
    0x5c0a18,
    0xb81834,
    { aoStrength: 0.26, metallicSpec: 0.54 },
  ));
  for (let side = -1; side <= 1; side += 2) {
    const handle = new THREE.Mesh(upperHandleGeo, shadedMat);
    handle.position.set(side * 0.155, -0.048, 0);
    if (side < 0) handle.scale.x = -1;
    handle.rotation.z = side * -0.18;
    core.add(handle);

    const spur = new THREE.Mesh(lowerScrollGeo, shadedMat);
    spur.position.set(side * 0.125, -0.082, 0);
    if (side < 0) spur.scale.x = -1;
    spur.rotation.z = side * -2.28;
    core.add(spur);
  }

  // Dark-core crimson ritual pool seated cleanly inside the chalice cup
  const poolWellGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.082, rx: 0.194, rz: 0.194 },
    { y: 0.094, rx: 0.186, rz: 0.186 },
  ], 12, 0x0a040a, 0x260c14, { bakeColor: false }));
  core.add(new THREE.Mesh(poolWellGeo, darkCoreMat));

  const poolGlowGeo = trackGeo(buildReliquaryLoftGeo([
    { y: 0.095, rx: 0.172, rz: 0.172 },
    { y: 0.104, rx: 0.142, rz: 0.142 },
  ], 12, 0xb81834, 0x8c1028, { bakeColor: false }));
  core.add(new THREE.Mesh(poolGlowGeo, primaryMat));

  const rippleRingGeo = trackGeo(buildReliquaryHaloGeo(0.075, 0.138, 0.007, 16));
  const rippleRing = new THREE.Mesh(rippleRingGeo, secondaryMat);
  rippleRing.rotation.x = Math.PI * 0.5;
  rippleRing.position.y = 0.108;
  core.add(rippleRing);

  // Levitating sculpted dark-core blood-ruby ember teardrop (extras.emberDrop at y = +0.26)
  const emberDrop = new THREE.Group();
  emberDrop.name = 'emberDrop';
  emberDrop.position.set(0, 0.26, 0);
  core.add(emberDrop);
  extras.emberDrop = emberDrop;

  const dropDarkCoreGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.084, rx: 0.010, rz: 0.010 },
    { y: -0.056, rx: 0.054, rz: 0.054 },
    { y: -0.022, rx: 0.068, rz: 0.068 },
    { y: 0.026, rx: 0.050, rz: 0.050 },
    { y: 0.078, rx: 0.022, rz: 0.022 },
    { y: 0.124, rx: 0.004, rz: 0.004 },
  ], 8, 0x0b0308, 0x2a0a12, { bakeColor: false }));
  emberDrop.add(new THREE.Mesh(dropDarkCoreGeo, darkCoreMat));

  const dropShellGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.098, rx: 0.012, rz: 0.012 },
    { y: -0.064, rx: 0.068, rz: 0.068 },
    { y: -0.024, rx: 0.084, rz: 0.084 },
    { y: 0.030, rx: 0.062, rz: 0.062 },
    { y: 0.090, rx: 0.028, rz: 0.028 },
    { y: 0.146, rx: 0.004, rz: 0.004 },
  ], 8, 0xb81834, 0x8c1028, { bakeColor: false }));
  emberDrop.add(new THREE.Mesh(dropShellGeo, primaryMat));

  const dropHaloGeo = trackGeo(buildReliquaryHaloGeo(0.102, 0.138, 0.011, 16, {
    crestFreq: 6,
    crestAmp: 0.075,
  }));
  const dropHalo = new THREE.Mesh(dropHaloGeo, secondaryMat);
  dropHalo.rotation.x = 0.28;
  emberDrop.add(dropHalo);

  const dropCrownStarGeo = trackGeo(buildReliquaryStarGeo(4, 0.044, 0.016, 0.016));
  const dropCrownStar = new THREE.Mesh(dropCrownStarGeo, secondaryMat);
  dropCrownStar.position.y = 0.148;
  emberDrop.add(dropCrownStar);

  // haloOuter: crimson-gold ritual rune halo (r = 0.34..0.40, crestFreq = 6) framing the chalice
  const runeHaloGeo = trackGeo(buildReliquaryHaloGeo(0.340, 0.396, 0.015, 24, {
    crestFreq: 6,
    crestAmp: 0.055,
  }));
  haloOuter.add(new THREE.Mesh(runeHaloGeo, primaryMat));

  const runeGoldBezelGeo = trackGeo(buildReliquaryHaloGeo(0.324, 0.348, 0.020, 12, {
    crestFreq: 6,
    crestAmp: 0.042,
    shade: { baseHex: 0xc88e2e, rimHex: 0xffe492, metallicSpec: 0.64 },
  }));
  haloOuter.add(new THREE.Mesh(runeGoldBezelGeo, shadedMat));

  const runeToothGeo = trackGeo(rcBuildFacetedDiamondGeo(0.018, 0.036, 0.016, {
    baseHex: 0x8c1028,
    rimHex: 0xb81834,
    metallicSpec: 0.62,
  }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const tooth = new THREE.Mesh(runeToothGeo, shadedMat);
    tooth.position.set(Math.cos(a) * 0.388, Math.sin(a) * 0.388, 0);
    tooth.rotation.z = a - Math.PI * 0.5;
    haloOuter.add(tooth);
  }

  // haloInner: counter-rotating lower gilded drip-filigree ring (r = 0.22..0.26)
  haloInner.position.y = -0.06;
  const filigreeRingGeo = trackGeo(buildReliquaryHaloGeo(0.220, 0.260, 0.012, 24, {
    crestFreq: 8,
    crestAmp: 0.070,
  }));
  haloInner.add(new THREE.Mesh(filigreeRingGeo, secondaryMat));

  const dripStudGeo = trackGeo(rcBuildFacetedDiamondGeo(0.013, 0.028, 0.012, {
    baseHex: 0x5c0a18,
    rimHex: 0xb81834,
    metallicSpec: 0.60,
  }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const stud = new THREE.Mesh(dripStudGeo, shadedMat);
    stud.position.set(Math.cos(a) * 0.258, Math.sin(a) * 0.258, 0.004);
    stud.rotation.z = a - Math.PI * 0.5;
    haloInner.add(stud);
  }
}

// ----------------------------------------------------------------------------
// 9. Awakening Relic — `relic_astral_compass` (Nested Golden Star-Compass)
// ----------------------------------------------------------------------------
function buildRelicAstralCompass(ctx: ReliquaryBuildCtx): void {
  const { floater, core, haloOuter, haloInner, shadedMat, primaryMat, secondaryMat, trackGeo, extras } = ctx;

  // Faceted midnight-indigo celestial lodestone sphere
  const lodestoneGeo = trackGeo(buildReliquaryLoftGeo([
    { y: -0.102, rx: 0.008, rz: 0.008 },
    { y: -0.078, rx: 0.064, rz: 0.064 },
    { y: -0.036, rx: 0.096, rz: 0.096 },
    { y: 0.000, rx: 0.104, rz: 0.104 },
    { y: 0.036, rx: 0.096, rz: 0.096 },
    { y: 0.078, rx: 0.064, rz: 0.064 },
    { y: 0.102, rx: 0.008, rz: 0.008 },
  ], 10, 0x141e44, 0x72dcff, { aoStrength: 0.20, metallicSpec: 0.66 }));
  core.add(new THREE.Mesh(lodestoneGeo, shadedMat));

  // Intersecting gilded equatorial & polar meridian bands hugging the lodestone sphere
  const meridianBandGeo = trackGeo(buildReliquaryHaloGeo(0.098, 0.118, 0.012, 16, {
    shade: { baseHex: 0xd4a038, rimHex: 0xfff0aa, metallicSpec: 0.66 },
  }));
  const meridianEq = new THREE.Mesh(meridianBandGeo, shadedMat);
  meridianEq.rotation.x = Math.PI * 0.5;
  core.add(meridianEq);

  const meridianPol = new THREE.Mesh(meridianBandGeo, shadedMat);
  meridianPol.rotation.y = Math.PI * 0.5;
  core.add(meridianPol);

  // 8-point sculpted golden compass star needle + major cardinal astral highlight needle
  const compassStarGeo = trackGeo(buildReliquaryStarGeo(8, 0.228, 0.068, 0.042, {
    baseHex: 0xd8a238,
    rimHex: 0xfff2b6,
    metallicSpec: 0.68,
  }));
  core.add(new THREE.Mesh(compassStarGeo, shadedMat));

  const cardinalNeedleGeo = trackGeo(buildReliquaryStarGeo(4, 0.262, 0.034, 0.050));
  core.add(new THREE.Mesh(cardinalNeedleGeo, primaryMat));

  const astralCoreStarGeo = trackGeo(buildReliquaryStarGeo(4, 0.076, 0.026, 0.058));
  core.add(new THREE.Mesh(astralCoreStarGeo, secondaryMat));

  // haloOuter: outer gilded zodiac-bezel compass ring (r = 0.37..0.44) + 4 cardinal sapphire-gold pointers
  const zodiacBezelGeo = trackGeo(buildReliquaryHaloGeo(0.370, 0.432, 0.022, 32, {
    crestFreq: 12,
    crestAmp: 0.026,
    shade: { baseHex: 0xc89230, rimHex: 0xffe99a, metallicSpec: 0.66 },
  }));
  haloOuter.add(new THREE.Mesh(zodiacBezelGeo, shadedMat));

  const zodiacAuraGeo = trackGeo(buildReliquaryHaloGeo(0.374, 0.438, 0.012, 32, {
    crestFreq: 12,
    crestAmp: 0.028,
  }));
  haloOuter.add(new THREE.Mesh(zodiacAuraGeo, primaryMat));

  const pointerGoldGeo = trackGeo(rcBuildFacetedDiamondGeo(0.032, 0.054, 0.022, {
    baseHex: 0xd8a43a,
    rimHex: 0xfff2b4,
    metallicSpec: 0.68,
  }));
  const pointerGemGeo = trackGeo(rcBuildFacetedDiamondGeo(0.018, 0.036, 0.026));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5);
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    const pGold = new THREE.Mesh(pointerGoldGeo, shadedMat);
    pGold.position.set(ca * 0.402, sa * 0.402, 0);
    pGold.rotation.z = a - Math.PI * 0.5;
    haloOuter.add(pGold);

    const pGem = new THREE.Mesh(pointerGemGeo, secondaryMat);
    pGem.position.set(ca * 0.402, sa * 0.402, 0.004);
    pGem.rotation.z = a - Math.PI * 0.5;
    haloOuter.add(pGem);
  }

  // 8 minor zodiac degree-tick pips between cardinal pointers
  const degreeTickGeo = trackGeo(rcBuildFacetedDiamondGeo(0.010, 0.022, 0.012, {
    baseHex: 0xdca63e,
    rimHex: 0xfff0b0,
    metallicSpec: 0.64,
  }));
  for (let i = 0; i < 12; i++) {
    if (i % 3 === 0) continue;
    const a = (i / 12) * TAU;
    const tick = new THREE.Mesh(degreeTickGeo, shadedMat);
    tick.position.set(Math.cos(a) * 0.402, Math.sin(a) * 0.402, 0.014);
    tick.rotation.z = a - Math.PI * 0.5;
    haloOuter.add(tick);
  }

  // haloInner: tilted counter-rotating middle golden astrolabe ring (r = 0.28..0.33)
  const astrolabeCarrier = new THREE.Group();
  astrolabeCarrier.rotation.set(0.38, 0.22, 0);
  haloInner.add(astrolabeCarrier);

  const midAstrolabeGeo = trackGeo(buildReliquaryHaloGeo(0.280, 0.328, 0.017, 28, {
    crestFreq: 8,
    crestAmp: 0.032,
    shade: { baseHex: 0xd49c34, rimHex: 0xffea9a, metallicSpec: 0.64 },
  }));
  astrolabeCarrier.add(new THREE.Mesh(midAstrolabeGeo, shadedMat));

  const midAstrolabeGlowGeo = trackGeo(buildReliquaryHaloGeo(0.284, 0.312, 0.010, 28));
  astrolabeCarrier.add(new THREE.Mesh(midAstrolabeGlowGeo, primaryMat));

  // extras.compassMid: nested third orthogonal inner gimbal ring (r = 0.19..0.23, blazing azure-gold)
  const compassMid = new THREE.Group();
  compassMid.name = 'compassMid';
  floater.add(compassMid);
  extras.compassMid = compassMid;

  const gimbalAzureGeo = trackGeo(buildReliquaryHaloGeo(0.190, 0.230, 0.014, 24, {
    crestFreq: 4,
    crestAmp: 0.048,
  }));
  compassMid.add(new THREE.Mesh(gimbalAzureGeo, secondaryMat));

  const gimbalGoldGeo = trackGeo(buildReliquaryHaloGeo(0.196, 0.222, 0.017, 24, {
    shade: { baseHex: 0xdca83c, rimHex: 0x9ef0ff, metallicSpec: 0.66 },
  }));
  compassMid.add(new THREE.Mesh(gimbalGoldGeo, shadedMat));

  const gimbalBeadGeo = trackGeo(rcBuildFacetedDiamondGeo(0.013, 0.022, 0.013));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5);
    const bead = new THREE.Mesh(gimbalBeadGeo, primaryMat);
    bead.position.set(Math.cos(a) * 0.224, Math.sin(a) * 0.224, 0);
    bead.rotation.z = a - Math.PI * 0.5;
    compassMid.add(bead);
  }
}

// ============================================================================
// Shared Zero-Allocation Reliquary Animator
// ============================================================================

function rcPreserveBaseY(obj: THREE.Object3D): number {
  const cached = obj.userData.rcBaseY;
  if (typeof cached === 'number') return cached;
  const val = obj.position.y;
  obj.userData.rcBaseY = val;
  return val;
}

function rcPreserveBaseRotX(obj: THREE.Object3D): number {
  const cached = obj.userData.rcBaseRotX;
  if (typeof cached === 'number') return cached;
  const val = obj.rotation.x;
  obj.userData.rcBaseRotX = val;
  return val;
}

function rcPreserveBaseRotY(obj: THREE.Object3D): number {
  const cached = obj.userData.rcBaseRotY;
  if (typeof cached === 'number') return cached;
  const val = obj.rotation.y;
  obj.userData.rcBaseRotY = val;
  return val;
}

function rcPreserveBaseRotZ(obj: THREE.Object3D): number {
  const cached = obj.userData.rcBaseRotZ;
  if (typeof cached === 'number') return cached;
  const val = obj.rotation.z;
  obj.userData.rcBaseRotZ = val;
  return val;
}

/**
 * Animates a sculpted reliquary rig with smooth levitation, showcase rotation,
 * counter-rotating runic halos, bespoke centerpiece articulation, and proximity
 * resonance brightening strictly clamped <= RELIQUARY_MAX_HDR (1.80).
 * Guaranteed zero per-frame allocations.
 */
function animateReliquaryRig(rig: ReliquaryRigData, time: number, proximityK: number): void {
  const t = Number.isFinite(time) ? time : 0;
  const prox = clamp(Number.isFinite(proximityK) ? proximityK : 0, 0, 1);

  // Smooth levitation bob + proximity lift
  rig.floater.position.y = FLOATER_BASE_Y + Math.sin(t * 2.15) * 0.052 + prox * 0.095;

  // Showcase rotation: frontal/winged centerpieces sweep regally in 3/4 so wings & crests stay legible;
  // radially symmetric chalices/spheres/compasses rotate continuously.
  const isFrontalCrest =
    rig.key === 'trophy_tempest'
    || rig.key === 'trophy_void'
    || rig.key === 'relic_parry_aegis'
    || rig.key === 'relic_sky_pinion';
  rig.core.rotation.y = isFrontalCrest
    ? Math.sin(t * 0.78) * (0.34 + prox * 0.14)
    : Math.sin(t * 0.85) * (0.26 + prox * 0.12) + t * 0.36 + prox * 0.35;
  rig.core.rotation.x = Math.sin(t * 1.32) * (0.042 + prox * 0.028);
  rig.core.rotation.z = Math.cos(t * 1.04) * (0.032 + prox * 0.024);
  const coreScale = 1 + prox * 0.08 + Math.sin(t * 3.2) * 0.018;
  rig.core.scale.setScalar(coreScale);

  // Counter-rotating outer (+Z/+Y) and inner (-Z/-Y) runic halos accelerating cleanly with proximity
  rig.haloOuter.rotation.z = t * 0.44 + prox * 0.58 + Math.sin(t * 1.45) * (0.06 + prox * 0.08);
  rig.haloOuter.rotation.y = t * 0.24 + Math.sin(t * 0.92) * (0.14 + prox * 0.12);
  rig.haloOuter.scale.setScalar(1 + prox * 0.10 + Math.sin(t * 2.45) * 0.014);

  rig.haloInner.rotation.z = -(t * 0.70 + prox * 0.74) - Math.cos(t * 1.75) * (0.06 + prox * 0.08);
  rig.haloInner.rotation.y = -(t * 0.38) + Math.cos(t * 1.15) * (0.16 + prox * 0.12);
  rig.haloInner.scale.setScalar(1 + prox * 0.07 + Math.cos(t * 2.85) * 0.012);

  // Bespoke centerpiece extra articulation (checked safely without allocating)
  const extras = rig.extras;

  // trophy_eclipse: cleft-moon hemispheres breathe cleanly across the rift gap
  const moonL = extras.moonL;
  const moonR = extras.moonR;
  if (moonL || moonR) {
    const moonGap = 0.062 + Math.sin(t * 2.8) * 0.012 + prox * 0.022;
    const moonTilt = 0.035 + Math.sin(t * 2.2) * 0.026 + prox * 0.045;
    if (moonL) {
      moonL.position.x = -moonGap;
      moonL.rotation.z = moonTilt;
    }
    if (moonR) {
      moonR.position.x = moonGap;
      moonR.rotation.z = -moonTilt;
    }
  }

  // trophy_tempest: storm-gale wings flex symmetrically
  const wingL = extras.wingL;
  const wingR = extras.wingR;
  if (wingL || wingR) {
    const stormFlex = Math.sin(t * 3.4) * (0.10 + prox * 0.07) + prox * 0.14;
    const stormSweep = Math.cos(t * 2.15) * 0.055 + prox * 0.085;
    if (wingL) {
      wingL.rotation.z = rcPreserveBaseRotZ(wingL) - stormFlex;
      wingL.rotation.y = rcPreserveBaseRotY(wingL) + stormSweep;
    }
    if (wingR) {
      wingR.rotation.z = rcPreserveBaseRotZ(wingR) + stormFlex;
      wingR.rotation.y = rcPreserveBaseRotY(wingR) - stormSweep;
    }
  }

  // trophy_ignis: solar flame orb levitates & pulses smoothly above the crucible bowl
  const flameOrb = extras.flameOrb;
  if (flameOrb) {
    flameOrb.position.y = rcPreserveBaseY(flameOrb) + Math.sin(t * 3.5) * 0.028 + prox * 0.038;
    flameOrb.rotation.y = t * 1.15 + prox * 0.45;
    flameOrb.scale.setScalar(1 + Math.sin(t * 4.6) * 0.06 + prox * 0.13);
  }

  // trophy_void: Kala-Nasa's 3 Nightlord wings flex & flare regally with proximity
  const voidWingL = extras.voidWingL;
  const voidWingR = extras.voidWingR;
  const voidWingTop = extras.voidWingTop;
  if (voidWingL || voidWingR || voidWingTop) {
    const voidFlex = Math.sin(t * 2.6) * (0.09 + prox * 0.07) + prox * 0.16;
    const voidYaw = Math.sin(t * 1.85) * 0.05 + prox * 0.10;
    if (voidWingL) {
      voidWingL.rotation.z = rcPreserveBaseRotZ(voidWingL) - voidFlex;
      voidWingL.rotation.y = rcPreserveBaseRotY(voidWingL) + voidYaw;
    }
    if (voidWingR) {
      voidWingR.rotation.z = rcPreserveBaseRotZ(voidWingR) + voidFlex;
      voidWingR.rotation.y = rcPreserveBaseRotY(voidWingR) - voidYaw;
    }
    if (voidWingTop) {
      voidWingTop.rotation.x = rcPreserveBaseRotX(voidWingTop)
        - (Math.sin(t * 2.6 + 0.65) * (0.075 + prox * 0.055) + prox * 0.14);
      voidWingTop.scale.setScalar(1 + prox * 0.08 + Math.sin(t * 3.1) * 0.02);
    }
  }

  // relic_sky_pinion: celestial pinions bank & flare with aerodynamic wind cadence
  const pinionL = extras.pinionL;
  const pinionR = extras.pinionR;
  if (pinionL || pinionR) {
    const windBeat = Math.sin(t * 3.1) * (0.11 + prox * 0.08) + prox * 0.15;
    const windBank = Math.cos(t * 2.2) * (0.065 + prox * 0.05) + prox * 0.095;
    if (pinionL) {
      pinionL.rotation.z = rcPreserveBaseRotZ(pinionL) - windBeat;
      pinionL.rotation.y = rcPreserveBaseRotY(pinionL) + windBank;
    }
    if (pinionR) {
      pinionR.rotation.z = rcPreserveBaseRotZ(pinionR) + windBeat;
      pinionR.rotation.y = rcPreserveBaseRotY(pinionR) - windBank;
    }
  }

  // relic_blood_chalice: crimson ember drop bobs & spins smoothly above the chalice rim
  const emberDrop = extras.emberDrop;
  if (emberDrop) {
    emberDrop.position.y = rcPreserveBaseY(emberDrop) + Math.sin(t * 3.25) * 0.026 + prox * 0.036;
    emberDrop.rotation.y = -t * 1.05 - prox * 0.42;
    emberDrop.rotation.z = Math.sin(t * 2.1) * 0.065;
    emberDrop.scale.setScalar(1 + Math.sin(t * 4.2) * 0.055 + prox * 0.12);
  }

  // relic_astral_compass: 3rd nested gimbal ring counter-rotates briskly on X/Y/Z
  const compassMid = extras.compassMid;
  if (compassMid) {
    compassMid.rotation.x = t * 1.18 + prox * 0.68;
    compassMid.rotation.y = -(t * 0.92 + prox * 0.52);
    compassMid.rotation.z = t * 0.74 + Math.sin(t * 1.9) * 0.12;
    compassMid.scale.setScalar(1 + prox * 0.09);
  }

  // Proximity resonance brightening (HDR strictly clamped <= RELIQUARY_MAX_HDR = 1.80)
  const gain = lerp(0.74, 1.06, prox) + Math.sin(t * 4.4) * (0.04 + prox * 0.04);
  const p = rig.spec.primaryHdr;
  const s = rig.spec.secondaryHdr;
  setReliquaryHDR(
    rig.primaryMat.color,
    p[0] * gain,
    p[1] * gain,
    p[2] * gain,
    RELIQUARY_MAX_HDR,
  );
  setReliquaryHDR(
    rig.secondaryMat.color,
    s[0] * gain,
    s[1] * gain,
    s[2] * gain,
    RELIQUARY_MAX_HDR,
  );
  const plinthGain = lerp(0.56, 0.90, prox) + Math.sin(t * 4.4 + 0.8) * (0.035 + prox * 0.025);
  const plinthLuma = (p[0] + p[1] + p[2]) / 3;
  setReliquaryHDR(
    rig.plinthGlowMat.color,
    lerp(p[0], plinthLuma, 0.14) * plinthGain,
    lerp(p[1], plinthLuma, 0.14) * plinthGain,
    lerp(p[2], plinthLuma, 0.14) * plinthGain,
    RELIQUARY_MAX_HDR,
  );

  rig.primaryMat.opacity = clamp(0.76 + prox * 0.20, 0.72, 0.96);
  rig.secondaryMat.opacity = clamp(0.72 + prox * 0.20, 0.68, 0.94);
  rig.plinthGlowMat.opacity = clamp(0.52 + prox * 0.30, 0.48, 0.84);
}

// ============================================================================
// Pooled Reliquary Gallery Showcase Controller
// ============================================================================

interface RcReliquaryPoolSlot {
  readonly key: ReliquaryKey;
  readonly display: THREE.Group;
  active: boolean;
  x: number;
  y: number;
  z: number;
  smoothProx: number;
  initialized: boolean;
}

/**
 * Pooled world-space reliquary gallery controller pre-allocating 2 reusable displays per
 * ReliquaryKey (18 slots total) with zero per-frame allocations in `update(...)`.
 */

// ============================================================================
// 4. Public Factory, Animator, Disposer & Pooled Gallery Controller
// ============================================================================

export function buildReliquaryDisplay(key: ReliquaryKey): THREE.Group {
  const spec = SPEC_BY_KEY.get(key) ?? RELIQUARY_SPECS[0];
  const root = new THREE.Group();
  root.name = spec.key;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const shadedMat = trackMat(new THREE.MeshBasicMaterial({
    vertexColors: true,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  }));

  const primaryMat = trackMat(new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity: 0.92,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  setReliquaryHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

  const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity: 0.84,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  setReliquaryHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

  const plinthGlowMat = trackMat(new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity: 0.72,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const initPlinthLuma = (spec.primaryHdr[0] + spec.primaryHdr[1] + spec.primaryHdr[2]) / 3;
  setReliquaryHDR(
    plinthGlowMat.color,
    lerp(spec.primaryHdr[0], initPlinthLuma, 0.14) * 0.74,
    lerp(spec.primaryHdr[1], initPlinthLuma, 0.14) * 0.74,
    lerp(spec.primaryHdr[2], initPlinthLuma, 0.14) * 0.74,
    1.76,
  );

  const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.05, 0.03, 0.08),
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  }));

  const plinth = new THREE.Group();
  plinth.name = 'plinth';
  const floater = new THREE.Group();
  floater.name = 'floater';
  floater.position.y = FLOATER_BASE_Y;
  const haloOuter = new THREE.Group();
  haloOuter.name = 'haloOuter';
  const haloInner = new THREE.Group();
  haloInner.name = 'haloInner';
  const core = new THREE.Group();
  core.name = 'core';

  floater.add(core, haloOuter, haloInner);
  root.add(plinth, floater);

  const extras: Record<string, THREE.Object3D> = {};
  const ctx: ReliquaryBuildCtx = {
    spec,
    root,
    plinth,
    floater,
    haloOuter,
    haloInner,
    core,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    plinthGlowMat,
    trackGeo,
    trackMat,
    extras,
  };

  buildSanctuaryPlinth(ctx);

  switch (spec.key) {
    case 'trophy_eclipse':
      buildTrophyEclipse(ctx);
      break;
    case 'trophy_tempest':
      buildTrophyTempest(ctx);
      break;
    case 'trophy_ignis':
      buildTrophyIgnis(ctx);
      break;
    case 'trophy_glacies':
      buildTrophyGlacies(ctx);
      break;
    case 'trophy_void':
      buildTrophyVoid(ctx);
      break;
    case 'relic_parry_aegis':
      buildRelicParryAegis(ctx);
      break;
    case 'relic_sky_pinion':
      buildRelicSkyPinion(ctx);
      break;
    case 'relic_blood_chalice':
      buildRelicBloodChalice(ctx);
      break;
    case 'relic_astral_compass':
      buildRelicAstralCompass(ctx);
      break;
  }

  root.traverse((o) => { o.frustumCulled = false; });

  const rigData: ReliquaryRigData = {
    key: spec.key,
    spec,
    plinth,
    floater,
    haloOuter,
    haloInner,
    core,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    plinthGlowMat,
    extras,
    geometries,
    materials,
  };
  root.userData.reliquaryRig = rigData;
  root.userData.reliquaryDisposed = false;
  return root;
}

/**
 * Animates a sculpted reliquary display with smooth levitation, counter-rotating runic halos,
 * bespoke centerpiece motion, and proximity resonance brightening (HDR strictly <= 1.80).
 */
export function updateReliquaryAnim(
  group: THREE.Group,
  time: number,
  proximityK = 0,
): void {
  const rig = group.userData.reliquaryRig as ReliquaryRigData | undefined;
  if (!rig || group.userData.reliquaryDisposed) return;
  animateReliquaryRig(rig, time, proximityK);
}

/** Idempotently disposes all GPU geometries and materials owned by a reliquary display group. */
export function disposeReliquaryDisplay(group: THREE.Group): void {
  if (!group || group.userData.reliquaryDisposed) return;
  group.userData.reliquaryDisposed = true;
  if (group.parent) group.parent.remove(group);

  const rig = group.userData.reliquaryRig as ReliquaryRigData | undefined;
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  if (rig) {
    for (let i = 0; i < rig.geometries.length; i++) {
      const g = rig.geometries[i];
      if (!disposedGeos.has(g)) {
        disposedGeos.add(g);
        g.dispose();
      }
    }
    for (let i = 0; i < rig.materials.length; i++) {
      const m = rig.materials[i];
      if (!disposedMats.has(m)) {
        disposedMats.add(m);
        m.dispose();
      }
    }
    rig.geometries.length = 0;
    rig.materials.length = 0;
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          m.dispose();
        }
      }
    }
  });
}

export class ReliquaryGalleryView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: RcReliquaryPoolSlot[] = [];
  private activeSlots = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'reliquaryGalleryView';
    this.group.frustumCulled = false;

    for (let k = 0; k < RELIQUARY_KEYS.length; k++) {
      const key = RELIQUARY_KEYS[k];
      for (let copy = 0; copy < 2; copy++) {
        const display = buildReliquaryDisplay(key);
        display.visible = false;
        this.group.add(display);
        this.slots.push({
          key,
          display,
          active: false,
          x: 0,
          y: 0,
          z: 0,
          smoothProx: 0,
          initialized: false,
        });
      }
    }

    this.scene.add(this.group);
  }

  /** Assigns active showcase placements from the pre-allocated reliquary pool. */
  setEntries(entries: readonly ReliquaryEntry[]): void {
    if (this.disposed) return;

    const slots = this.slots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      slot.active = false;
      slot.smoothProx = 0;
      slot.initialized = false;
      slot.display.visible = false;
    }
    this.activeSlots = 0;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      let chosen: RcReliquaryPoolSlot | null = null;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (!s.active && s.key === entry.key) {
          chosen = s;
          break;
        }
      }
      if (!chosen) continue;

      const scale = clamp(entry.scale ?? 1, 0.35, 4);
      const yaw = entry.yaw ?? 0;
      chosen.active = true;
      chosen.x = entry.x;
      chosen.y = entry.y;
      chosen.z = entry.z;
      chosen.smoothProx = 0;
      chosen.initialized = false;
      chosen.display.position.set(entry.x, entry.y, entry.z);
      chosen.display.rotation.set(0, yaw, 0);
      chosen.display.scale.setScalar(scale);
      chosen.display.visible = true;
      updateReliquaryAnim(chosen.display, this.lastTime, 0);
      this.activeSlots++;
    }
  }

  /**
   * Updates all active reliquary displays with smooth proximity resonance damping.
   * Guaranteed zero per-frame allocations.
   */
  update(dt: number, time: number, px: number, py: number, pz: number): void {
    if (this.disposed) return;

    const safeTime = Number.isFinite(time) ? time : this.lastTime;
    this.lastTime = safeTime;
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const damp = safeDt > 0 ? 1 - Math.exp(-safeDt * 6.5) : 1;

    const slots = this.slots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.active) continue;

      const dx = px - slot.x;
      const dy = py - slot.y;
      const dz = pz - slot.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const targetProx = smoothstep(7.5, 1.8, dist);

      if (!slot.initialized || safeDt <= 0) {
        slot.smoothProx = targetProx;
        slot.initialized = true;
      } else {
        slot.smoothProx = lerp(slot.smoothProx, targetProx, damp);
      }

      updateReliquaryAnim(slot.display, safeTime, slot.smoothProx);
    }
  }

  /** Returns the current number of active visible reliquary displays. */
  activeCount(): number {
    return this.disposed ? 0 : this.activeSlots;
  }

  /** Hides all active reliquary displays without disposing pooled GPU resources. */
  clear(): void {
    if (this.disposed) return;
    const slots = this.slots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      slot.active = false;
      slot.smoothProx = 0;
      slot.initialized = false;
      slot.display.visible = false;
    }
    this.activeSlots = 0;
  }

  /** Idempotently disposes all pooled reliquary displays and detaches the gallery group. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.activeSlots = 0;

    const slots = this.slots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      slot.active = false;
      slot.display.visible = false;
      disposeReliquaryDisplay(slot.display);
    }
    slots.length = 0;

    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
    this.scene.remove(this.group);
  }
}
