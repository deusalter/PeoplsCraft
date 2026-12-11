// Pooled, Zero-Allocation Sculpted 3D Boss-Arena Awakening Orbs, Soul-Shard Pickups & Resonance Nodes.
// Covers 4 collectible & resonance relic archetypes hovering cleanly above a grounded floor shadow/sigil ring
// (`floorSigil minY >= 0.008`, `orbBody minY >= 0.35m`) with proximity-reactive magnetic pull, rapid spin-up,
// and harmonic shimmer when the hero approaches pickup/resonance range:
//   1. `vitality_ember_orb`   — Faceted crimson-ruby heart crystal caged in 3 sculpted gilt-bronze filigree
//                               meridians with rising warm ember motes and a low warm floor ring (<= 1.80 HDR)
//   2. `stamina_gale_orb`     — Sleek emerald-teal aerodynamic diamond prism flanked by 4 curved silver-wind
//                               vane crescents spinning smoothly around its equator
//   3. `posture_gold_orb`     — Interlocking antique-gold & obsidian octahedron relic encased in two
//                               counter-tilted beveled compass rings that snap-pulse with golden riposte energy
//   4. `nightlord_soul_shard` — Sundered jagged amethyst-obsidian crystal fragment oozing royal-violet &
//                               cyan starlight veins, orbited by 3 tiny fractured eclipse splinters (<= 1.80 HDR)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (faceted gems, gilt filigree meridians, aerodynamic vane crescents,
//     beveled compass rings, irregular fractured crystal shards, grounded floor sigil rings)
//   - Strictly THREE.NormalBlending on every single material (zero bloom blowout)
//   - Strictly clamped HDR <= 1.80 (`AWAKENING_ORB_MAX_HDR = 1.8`) across idle, resonance & custom tints
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations (pre-allocated 24-slot pool, 6 slots per kind).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
} from './bossRig';

export type AwakeningOrbKind =
  | 'vitality_ember_orb'
  | 'stamina_gale_orb'
  | 'posture_gold_orb'
  | 'nightlord_soul_shard';

export const AWAKENING_ORB_KINDS: readonly AwakeningOrbKind[] = [
  'vitality_ember_orb',
  'stamina_gale_orb',
  'posture_gold_orb',
  'nightlord_soul_shard',
];

export const AWAKENING_ORB_MAX_HDR = 1.8;

const POOL_PER_KIND = 6;
const TAU = Math.PI * 2;
const DEFAULT_PICKUP_RANGE = 3.2;

export interface AwakeningOrbSpec {
  readonly key: AwakeningOrbKind;
  readonly label: string;
  readonly subtitle: string;
  readonly hoverHeight: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly darkCoreRgb: RGB;
}

export const AWAKENING_ORB_SPECS: readonly AwakeningOrbSpec[] = [
  {
    key: 'vitality_ember_orb',
    label: 'Vitality Ember Orb',
    subtitle: 'Crimson-Ruby Heart Crystal, Gilt Meridians & Ember Motes',
    hoverHeight: 0.72,
    primaryHdr: [1.76, 0.34, 0.24],
    secondaryHdr: [1.74, 1.24, 0.34],
    darkCoreRgb: [0.10, 0.02, 0.03],
  },
  {
    key: 'stamina_gale_orb',
    label: 'Stamina Gale Orb',
    subtitle: 'Emerald-Teal Diamond Prism & 4 Silver-Wind Vane Crescents',
    hoverHeight: 0.74,
    primaryHdr: [0.28, 1.72, 1.22],
    secondaryHdr: [0.78, 1.54, 1.72],
    darkCoreRgb: [0.02, 0.07, 0.06],
  },
  {
    key: 'posture_gold_orb',
    label: 'Posture Gold Orb',
    subtitle: 'Obsidian-Gold Octahedron Relic & Twin Compass Rings',
    hoverHeight: 0.72,
    primaryHdr: [1.76, 1.32, 0.34],
    secondaryHdr: [1.74, 0.84, 0.22],
    darkCoreRgb: [0.014, 0.012, 0.022],
  },
  {
    key: 'nightlord_soul_shard',
    label: 'Nightlord Soul Shard',
    subtitle: 'Sundered Amethyst-Obsidian Shard & 3 Eclipse Splinters',
    hoverHeight: 0.76,
    primaryHdr: [1.42, 0.44, 1.78],
    secondaryHdr: [0.46, 1.56, 1.78],
    darkCoreRgb: [0.012, 0.008, 0.022],
  },
];

const SPEC_BY_KIND = new Map<AwakeningOrbKind, AwakeningOrbSpec>(
  AWAKENING_ORB_SPECS.map((s) => [s.key, s]),
);

export interface AwakeningOrbOpts {
  readonly scale?: number;
  /** Optional explicit normalized hero proximity in [0..1] (0 = idle, 1 = immediate pickup range). */
  readonly proximity?: number;
  /** Optional magnetic pull target world coordinates (falls back to setHeroPosition when set). */
  readonly pullTargetX?: number;
  readonly pullTargetY?: number;
  readonly pullTargetZ?: number;
  readonly colorHex?: number;
}

export interface AwakeningOrbEntry {
  readonly id: string | number;
  readonly kind: AwakeningOrbKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale?: number;
  readonly proximity?: number;
  readonly pullTargetX?: number;
  readonly pullTargetY?: number;
  readonly pullTargetZ?: number;
  readonly colorHex?: number;
}

// ============================================================================
// 1. sRGB-to-Linear Shading & Sculpted Relic / Crystal Geometry Helpers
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

/** Strictly clamps every HDR channel to <= AWAKENING_ORB_MAX_HDR (1.80). */
function setOrbHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = AWAKENING_ORB_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, AWAKENING_ORB_MAX_HDR));
}

function resolveOrbColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, AWAKENING_ORB_MAX_HDR),
      clamp(fallback[1], 0, AWAKENING_ORB_MAX_HDR),
      clamp(fallback[2], 0, AWAKENING_ORB_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.74 / peak, 2.4);
  return [
    clamp(lin[0] * boost, 0, AWAKENING_ORB_MAX_HDR),
    clamp(lin[1] * boost, 0, AWAKENING_ORB_MAX_HDR),
    clamp(lin[2] * boost, 0, AWAKENING_ORB_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeOrbSculptedGeo(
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
  const ly = 0.80;
  const lz = 0.46;
  const hx = 0.25;
  const hy = 0.72;
  const hz = 0.64;
  const aoStrength = opts.aoStrength ?? 0.22;
  const rimPower = opts.rimPower ?? 1.75;
  const rimStrength = opts.rimStrength ?? 0.52;
  const metallicSpec = opts.metallicSpec ?? 0.52;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.55;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.34 + 0.70 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.09 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.52);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    const upwardDamp = 1 - ny * ny * 0.85;
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * upwardDamp +
      Math.max(0, ny) * 0.04;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.28 + base[0] * 0.72), 0, 0.90);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.28 + base[1] * 0.72), 0, 0.90);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.28 + base[2] * 0.72), 0, 0.90);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading. */
function buildOrbLoftGeo(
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
    aoStrength: opts.aoStrength ?? 0.22,
    metallicSpec: opts.metallicSpec ?? 0.50,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeOrbSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.22,
    metallicSpec: opts.metallicSpec ?? 0.50,
  });
}

/**
 * Builds a grounded floor shadow / resonance sigil ring in XZ with bottom vertices strictly at
 * `yBase >= 0.008` and raised top ridge at `yBase + height` to eliminate floor z-fighting.
 */
function buildOrbFloorRingXZGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  height: number,
  sides = 24,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    ridgeBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const ridgeBias = opts.ridgeBias ?? 0.50;
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = Math.max(0.008, innerR * lerp(1, mod, 0.45));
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
    const sn = (s + 1) % sides;
    const a = s * 4;
    const b = sn * 4;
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
  if (opts.shade) {
    return bakeOrbSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.52,
    });
  }
  return geo;
}

/**
 * Builds a beveled 3D meridian cage or gimbal compass ring lying in the XY plane.
 */
function buildOrbBevelRingGeo(
  innerR: number,
  outerR: number,
  halfDepth: number,
  sides = 24,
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
    return bakeOrbSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.60,
    });
  }
  return geo;
}

/**
 * Builds a multi-faceted crystal gemstone / heart crystal / diamond prism centered at `(0, 0, 0)`
 * with beveled upper & lower girdle facets and sharp polar apices.
 */
function buildOrbCrystalGeo(
  radius: number,
  heightTop: number,
  heightBot: number,
  sides = 8,
  opts: {
    girdleHalfH?: number;
    twistRad?: number;
    asymAmp?: number;
    asymFreq?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const gh = opts.girdleHalfH ?? Math.min(heightTop, heightBot) * 0.24;
  const twist = opts.twistRad ?? 0;
  const asymAmp = opts.asymAmp ?? 0;
  const asymFreq = opts.asymFreq ?? 2;

  const pos: number[] = [];
  const idx: number[] = [];

  // 0: top apex, 1: bottom apex
  pos.push(0, heightTop, 0);
  pos.push(0, -heightBot, 0);

  // Upper crown ring: indices 2 .. 2 + sides - 1
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU + twist * 0.5;
    const mod = asymAmp !== 0 ? 1 + asymAmp * Math.cos(a * asymFreq) : 1;
    const r = radius * 0.86 * mod;
    pos.push(Math.cos(a) * r, gh, Math.sin(a) * r);
  }
  // Equatorial bevel waist: indices 2 + sides .. 2 + 2*sides - 1
  for (let s = 0; s < sides; s++) {
    const a = ((s + 0.5) / sides) * TAU;
    const mod = asymAmp !== 0 ? 1 + asymAmp * Math.cos(a * asymFreq) : 1;
    const r = radius * mod;
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  // Lower pavilion ring: indices 2 + 2*sides .. 2 + 3*sides - 1
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU - twist * 0.5;
    const mod = asymAmp !== 0 ? 1 + asymAmp * Math.cos(a * asymFreq) : 1;
    const r = radius * 0.82 * mod;
    pos.push(Math.cos(a) * r, -gh, Math.sin(a) * r);
  }

  const rTop = 2;
  const rMid = 2 + sides;
  const rBot = 2 + sides * 2;

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    // Top cap
    idx.push(0, rTop + sn, rTop + s);
    // Upper staggered bevel facets
    idx.push(rTop + s, rTop + sn, rMid + s);
    idx.push(rTop + sn, rMid + sn, rMid + s);
    // Lower staggered bevel facets
    idx.push(rMid + s, rMid + sn, rBot + sn);
    idx.push(rMid + s, rBot + sn, rBot + s);
    // Bottom cap
    idx.push(1, rBot + s, rBot + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeOrbSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: opts.shade.metallicSpec ?? 0.64,
    });
  }
  return geo;
}

/**
 * Builds a swept 3D aerodynamic wind-vane crescent or eclipse arc lying in XZ with razor tips
 * and beveled vertical ridge (`innerR..outerR`, `startAngle..endAngle`).
 */
function buildOrbCrescentVaneGeo(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  halfHeight: number,
  segs = 18,
  opts: {
    ySweep?: number;
    ridgeBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const ySweep = opts.ySweep ?? 0.04;
  const ridgeBias = opts.ridgeBias ?? 0.56;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = lerp(startAngle, endAngle, u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const belly = Math.pow(Math.sin(u * Math.PI), 0.72);
    const width = (outerR - innerR) * belly;
    const rOut = outerR - (1 - belly) * (outerR - innerR) * 0.18;
    const rIn = Math.max(0.02, rOut - Math.max(0.006, width));
    const rMid = lerp(rIn, rOut, ridgeBias);
    const yOff = (u - 0.5) * ySweep;
    const hy = Math.max(0.004, halfHeight * (0.18 + 0.82 * belly));

    pos.push(
      ca * rIn, yOff, sa * rIn,
      ca * rMid, yOff + hy, sa * rMid,
      ca * rOut, yOff, sa * rOut,
      ca * rMid, yOff - hy, sa * rMid,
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
  if (opts.shade) {
    return bakeOrbSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: opts.shade.metallicSpec ?? 0.62,
    });
  }
  return geo;
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface AwakeningOrbSlot {
  readonly id: number;
  readonly kind: AwakeningOrbKind;
  readonly spec: AwakeningOrbSpec;
  readonly root: THREE.Group;
  readonly floorSigil: THREE.Group;
  readonly orbBody: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  entryKey: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  scale: number;
  /** Explicit proximity override in [0..1] or -1 to auto-compute from hero position. */
  explicitProximity: number;
  /** Current smoothed proximity resonance in [0..1]. */
  proximity: number;
  /** Cumulative spin angle (accelerates cleanly under proximity resonance!). */
  spinPhase: number;
  phaseOffset: number;
  hasPullTarget: boolean;
  pullTargetX: number;
  pullTargetY: number;
  pullTargetZ: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface AwakeningOrbBuildCtx {
  readonly kind: AwakeningOrbKind;
  readonly spec: AwakeningOrbSpec;
  readonly root: THREE.Group;
  readonly floorSigil: THREE.Group;
  readonly orbBody: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted Awakening Orb Builders & Animators (Spliced from B20 Artisans)
// ============================================================================

// ============================================================================
// Section 3A: Vitality Ember Orb & Stamina Gale Orb Builders & Animators
// ============================================================================

interface VsEmberMoteDef {
  readonly angle0: number;
  readonly phase: number;
  readonly speed: number;
  readonly swirlRate: number;
  readonly radiusBase: number;
  readonly radiusWave: number;
  readonly isGold: boolean;
}

const VS_EMBER_MOTES: readonly VsEmberMoteDef[] = [
  { angle0: 0.00, phase: 0.00, speed: 0.44, swirlRate: 1.55, radiusBase: 0.305, radiusWave: 0.028, isGold: false },
  { angle0: 1.05, phase: 0.17, speed: 0.51, swirlRate: 1.85, radiusBase: 0.328, radiusWave: 0.032, isGold: true },
  { angle0: 2.09, phase: 0.34, speed: 0.47, swirlRate: 1.65, radiusBase: 0.312, radiusWave: 0.025, isGold: false },
  { angle0: 3.14, phase: 0.52, speed: 0.54, swirlRate: 1.95, radiusBase: 0.335, radiusWave: 0.030, isGold: false },
  { angle0: 4.19, phase: 0.69, speed: 0.46, swirlRate: 1.72, radiusBase: 0.318, radiusWave: 0.026, isGold: true },
  { angle0: 5.24, phase: 0.85, speed: 0.50, swirlRate: 1.80, radiusBase: 0.308, radiusWave: 0.028, isGold: false },
];

const VS_VITALITY_RUBY_BASE = 0x8f1126;
const VS_VITALITY_RUBY_RIM = 0xff5a6e;
const VS_VITALITY_GILT_BASE = 0xa87c2a;
const VS_VITALITY_GILT_RIM = 0xffe08a;
const VS_VITALITY_FLOOR_GILT_BASE = 0x9c7228;
const VS_VITALITY_FLOOR_GILT_RIM = 0xf0c96e;

const VS_STAMINA_EMERALD_BASE = 0x0d7a64;
const VS_STAMINA_EMERALD_RIM = 0x6efce0;
const VS_STAMINA_SILVER_BASE = 0x3a525e;
const VS_STAMINA_SILVER_RIM = 0x9edce8;
const VS_STAMINA_NEEDLE_BASE = 0x44606e;
const VS_STAMINA_NEEDLE_RIM = 0xa8e2ee;
const VS_STAMINA_FLOOR_SILVER_BASE = 0x38505c;
const VS_STAMINA_FLOOR_SILVER_RIM = 0x8ad0de;

/**
 * Builds a razor-slim faceted HDR vein rib contouring a gemstone seam along +X in XY,
 * tapering smoothly from equatorial waist to upper/lower apices without washing out the gem.
 */
function vsBuildCrystalVeinRibGeo(
  waistR: number,
  heightTop: number,
  heightBot: number,
  girdleHalfH: number,
  halfWidth: number,
  radialDepth: number,
): THREE.BufferGeometry {
  const stations: readonly [number, number, number, number][] = [
    [0.012, -heightBot, halfWidth * 0.28, radialDepth * 0.35],
    [waistR * 0.84, -girdleHalfH, halfWidth * 0.82, radialDepth * 0.86],
    [waistR, 0, halfWidth, radialDepth],
    [waistR * 0.88, girdleHalfH, halfWidth * 0.84, radialDepth * 0.88],
    [0.012, heightTop, halfWidth * 0.28, radialDepth * 0.35],
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < stations.length; i++) {
    const [r, y, hw, rd] = stations[i];
    const rIn = Math.max(0.004, r - rd * 0.45);
    const rOut = r + rd;
    pos.push(
      rIn, y, 0,
      r, y, hw,
      rOut, y, 0,
      r, y, -hw,
    );
  }

  for (let i = 0; i < stations.length - 1; i++) {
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
 * Builds an ornate north or south gilt crown boss anchoring the 3 converging meridian rings.
 * South boss stays strictly >= -0.284 local Y so world orbBody clears >= 0.35m at all times.
 */
function vsBuildVitalityCrownBossGeo(isNorth: boolean): THREE.BufferGeometry {
  const rings: LoftRing[] = isNorth
    ? [
        { y: 0.226, rx: 0.042, rz: 0.042, sideFlare: 0.06 },
        { y: 0.244, rx: 0.068, rz: 0.068, sideFlare: 0.10 },
        { y: 0.258, rx: 0.080, rz: 0.080, sideFlare: 0.12 },
        { y: 0.272, rx: 0.060, rz: 0.060, sideFlare: 0.10 },
        { y: 0.286, rx: 0.048, rz: 0.048, sideFlare: 0.12 },
        { y: 0.308, rx: 0.012, rz: 0.012 },
      ]
    : [
        { y: -0.284, rx: 0.014, rz: 0.014 },
        { y: -0.273, rx: 0.060, rz: 0.060, sideFlare: 0.10 },
        { y: -0.258, rx: 0.080, rz: 0.080, sideFlare: 0.12 },
        { y: -0.242, rx: 0.064, rz: 0.064, sideFlare: 0.10 },
        { y: -0.226, rx: 0.038, rz: 0.038, sideFlare: 0.06 },
      ];
  return buildOrbLoftGeo(rings, 12, VS_VITALITY_GILT_BASE, VS_VITALITY_GILT_RIM, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.20,
    metallicSpec: 0.72,
  });
}

/**
 * Builds sleek aerodynamic silver polar needle caps sheathing the emerald diamond prism tips.
 * South needle strictly terminates at y = -0.272 local so animated orbBody stays >= -0.29 local.
 */
function vsBuildStaminaPolarNeedleGeo(isNorth: boolean): THREE.BufferGeometry {
  const rings: LoftRing[] = isNorth
    ? [
        { y: 0.205, rx: 0.066, rz: 0.066, sideFlare: 0.10 },
        { y: 0.222, rx: 0.074, rz: 0.074, sideFlare: 0.14 },
        { y: 0.242, rx: 0.050, rz: 0.050, sideFlare: 0.08 },
        { y: 0.278, rx: 0.022, rz: 0.022 },
        { y: 0.322, rx: 0.004, rz: 0.004 },
      ]
    : [
        { y: -0.272, rx: 0.004, rz: 0.004 },
        { y: -0.246, rx: 0.022, rz: 0.022 },
        { y: -0.220, rx: 0.048, rz: 0.048, sideFlare: 0.08 },
        { y: -0.202, rx: 0.068, rz: 0.068, sideFlare: 0.14 },
        { y: -0.188, rx: 0.058, rz: 0.058, sideFlare: 0.10 },
      ];
  return buildOrbLoftGeo(rings, 6, VS_STAMINA_NEEDLE_BASE, VS_STAMINA_NEEDLE_RIM, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.18,
    metallicSpec: 0.82,
  });
}

/**
 * Builds the pitch-teal recessed waist core that interlocks between the 6 facets of the
 * emerald diamond prism to create high-contrast dark-fantasy depth without z-fighting.
 */
function vsBuildStaminaWaistCoreGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.078, rx: 0.118, rz: 0.118 },
    { y: -0.042, rx: 0.158, rz: 0.158, sideFlare: 0.08 },
    { y: 0.000, rx: 0.166, rz: 0.166, sideFlare: 0.10 },
    { y: 0.042, rx: 0.158, rz: 0.158, sideFlare: 0.08 },
    { y: 0.078, rx: 0.118, rz: 0.118 },
  ];
  return buildOrbLoftGeo(rings, 6, 0x051a18, 0x164640, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

function buildVitalityEmberOrbSlot(ctx: AwakeningOrbBuildCtx): void {
  const { floorSigil, orbBody, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // --- 1. Grounded Floor Sigil (strictly y >= 0.008, disjoint concentric bands) ---
  const shadowGeo = trackGeo(buildOrbFloorRingXZGeo(0.12, 0.365, 0.008, 0.004, 24, {
    ridgeBias: 0.45,
  }));
  const shadowRing = new THREE.Mesh(shadowGeo, darkCoreMat);
  shadowRing.name = 'vs_vitality_floor_shadow';
  floorSigil.add(shadowRing);

  const outerBezelGeo = trackGeo(buildOrbFloorRingXZGeo(0.378, 0.428, 0.015, 0.010, 24, {
    crestFreq: 6,
    crestAmp: 0.038,
    ridgeBias: 0.52,
    shade: {
      baseHex: VS_VITALITY_FLOOR_GILT_BASE,
      rimHex: VS_VITALITY_FLOOR_GILT_RIM,
      metallicSpec: 0.68,
    },
  }));
  const outerBezel = new THREE.Mesh(outerBezelGeo, shadedMat);
  outerBezel.name = 'vs_vitality_floor_bezel';
  floorSigil.add(outerBezel);
  parts.vsFloorBezel = outerBezel;

  const crimsonRingGeo = trackGeo(buildOrbFloorRingXZGeo(0.175, 0.212, 0.016, 0.007, 24, {
    crestFreq: 4,
    crestAmp: 0.032,
    ridgeBias: 0.50,
  }));
  const crimsonRing = new THREE.Mesh(crimsonRingGeo, primaryMat);
  crimsonRing.name = 'vs_vitality_floor_crimson';
  floorSigil.add(crimsonRing);
  parts.vsFloorCrimson = crimsonRing;

  const goldRingGeo = trackGeo(buildOrbFloorRingXZGeo(0.285, 0.308, 0.017, 0.006, 24, {
    crestFreq: 6,
    crestAmp: 0.030,
    ridgeBias: 0.50,
  }));
  const goldRing = new THREE.Mesh(goldRingGeo, secondaryMat);
  goldRing.name = 'vs_vitality_floor_gold';
  floorSigil.add(goldRing);
  parts.vsFloorGold = goldRing;

  // --- 2. Faceted Crimson-Ruby Heart Crystal Core ---
  const coreGroup = new THREE.Group();
  coreGroup.name = 'vs_vitality_core_group';
  orbBody.add(coreGroup);
  parts.vsCoreGroup = coreGroup;

  const rubyGeo = trackGeo(buildOrbCrystalGeo(0.18, 0.25, 0.24, 8, {
    girdleHalfH: 0.064,
    twistRad: 0.06,
    asymAmp: 0.06,
    asymFreq: 4,
    shade: {
      baseHex: VS_VITALITY_RUBY_BASE,
      rimHex: VS_VITALITY_RUBY_RIM,
      metallicSpec: 0.76,
    },
  }));
  const rubyMesh = new THREE.Mesh(rubyGeo, shadedMat);
  rubyMesh.name = 'vs_vitality_ruby_crystal';
  coreGroup.add(rubyMesh);

  // Interlocking dark-crimson faceted inner core protruding through alternating bevel valleys
  const darkHeartGeo = trackGeo(buildOrbCrystalGeo(0.177, 0.214, 0.204, 8, {
    girdleHalfH: 0.056,
    twistRad: -0.04,
    asymAmp: -0.065,
    asymFreq: 4,
  }));
  const darkHeartMesh = new THREE.Mesh(darkHeartGeo, darkCoreMat);
  darkHeartMesh.name = 'vs_vitality_dark_core';
  coreGroup.add(darkHeartMesh);

  // 4 razor crimson HDR vein ribs hugging the primary ruby facet seams
  const veinRibGeo = trackGeo(vsBuildCrystalVeinRibGeo(0.193, 0.238, 0.228, 0.062, 0.009, 0.011));
  for (let i = 0; i < 4; i++) {
    const vein = new THREE.Mesh(veinRibGeo, primaryMat);
    vein.name = `vs_vitality_vein_${i}`;
    vein.rotation.y = (i * Math.PI) * 0.5;
    coreGroup.add(vein);
  }

  // Sculpted gilt equatorial heart-clasp collar
  const claspGeo = trackGeo(buildOrbBevelRingGeo(0.186, 0.204, 0.011, 24, {
    crestFreq: 4,
    crestAmp: 0.045,
    ridgeBias: 0.54,
    shade: {
      baseHex: VS_VITALITY_GILT_BASE,
      rimHex: VS_VITALITY_GILT_RIM,
      metallicSpec: 0.72,
    },
  }));
  const claspMesh = new THREE.Mesh(claspGeo, shadedMat);
  claspMesh.name = 'vs_vitality_waist_clasp';
  claspMesh.rotation.x = Math.PI * 0.5;
  coreGroup.add(claspMesh);

  // --- 3. 3 Sculpted Gilt-Bronze Filigree Meridians ---
  const cageGroup = new THREE.Group();
  cageGroup.name = 'vs_vitality_cage_group';
  orbBody.add(cageGroup);
  parts.vsCageGroup = cageGroup;

  const meridianGeo = trackGeo(buildOrbBevelRingGeo(0.240, 0.268, 0.015, 24, {
    crestFreq: 6,
    crestAmp: 0.018,
    ridgeBias: 0.54,
    shade: {
      baseHex: VS_VITALITY_GILT_BASE,
      rimHex: VS_VITALITY_GILT_RIM,
      metallicSpec: 0.74,
    },
  }));
  const filigreeGeo = trackGeo(buildOrbBevelRingGeo(0.250, 0.260, 0.017, 24, {
    crestFreq: 6,
    crestAmp: 0.018,
    ridgeBias: 0.50,
  }));

  const meridianNodes: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const mGroup = new THREE.Group();
    mGroup.name = `vs_vitality_meridian_${i}`;
    mGroup.rotation.y = (i * Math.PI) / 3;

    const ringMesh = new THREE.Mesh(meridianGeo, shadedMat);
    ringMesh.name = `vs_vitality_meridian_ring_${i}`;
    mGroup.add(ringMesh);

    const filigreeMesh = new THREE.Mesh(filigreeGeo, secondaryMat);
    filigreeMesh.name = `vs_vitality_meridian_filigree_${i}`;
    mGroup.add(filigreeMesh);

    cageGroup.add(mGroup);
    meridianNodes.push(mGroup);
  }
  partLists.vsMeridians = meridianNodes;

  // North & south gilt crown bosses + subtle north finial gem
  const northBossGeo = trackGeo(vsBuildVitalityCrownBossGeo(true));
  const northBoss = new THREE.Mesh(northBossGeo, shadedMat);
  northBoss.name = 'vs_vitality_north_boss';
  cageGroup.add(northBoss);

  const southBossGeo = trackGeo(vsBuildVitalityCrownBossGeo(false));
  const southBoss = new THREE.Mesh(southBossGeo, shadedMat);
  southBoss.name = 'vs_vitality_south_boss';
  cageGroup.add(southBoss);

  const finialGemGeo = trackGeo(buildOrbCrystalGeo(0.019, 0.026, 0.018, 6));
  const finialGem = new THREE.Mesh(finialGemGeo, secondaryMat);
  finialGem.name = 'vs_vitality_finial_gem';
  finialGem.position.y = 0.290;
  cageGroup.add(finialGem);

  // --- 4. 6 Rising Warm Ember Motes (zero per-frame allocation) ---
  const emberGeo = trackGeo(buildOrbCrystalGeo(0.017, 0.034, 0.022, 6));
  const emberNodes: THREE.Object3D[] = [];
  for (let i = 0; i < VS_EMBER_MOTES.length; i++) {
    const def = VS_EMBER_MOTES[i];
    const mote = new THREE.Mesh(emberGeo, def.isGold ? secondaryMat : primaryMat);
    mote.name = `vs_vitality_ember_${i}`;
    orbBody.add(mote);
    emberNodes.push(mote);
  }
  partLists.vsEmbers = emberNodes;
}

function animateVitalityEmberOrb(slot: AwakeningOrbSlot, t: number): void {
  const prox = clamp(slot.proximity, 0, 1);
  const phase = slot.phaseOffset;

  // Organic vitality double-heartbeat pulse accelerating gently with proximity
  const beatPeriod = (t * lerp(1.10, 2.25, prox) + phase * 0.16) % 1;
  const b1 = beatPeriod - 0.14;
  const b2 = beatPeriod - 0.32;
  const heartbeat = Math.exp(-b1 * b1 * 76) + 0.55 * Math.exp(-b2 * b2 * 110);
  const shimmer = 0.5 + 0.5 * Math.sin(t * lerp(4.0, 16.0, prox) + phase * 2.1);

  // HDR resonance strictly clamped <= AWAKENING_ORB_MAX_HDR (1.80)
  const pGain = lerp(0.75, 1.02, prox) + heartbeat * lerp(0.08, 0.14, prox) + shimmer * 0.05 * prox;
  const sGain = lerp(0.72, 1.00, prox) + shimmer * lerp(0.06, 0.14, prox);
  setOrbHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    AWAKENING_ORB_MAX_HDR,
  );
  setOrbHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    AWAKENING_ORB_MAX_HDR,
  );

  // Heart crystal steady spin + heartbeat breathing
  const coreGroup = slot.parts.vsCoreGroup;
  if (coreGroup) {
    coreGroup.rotation.y = slot.spinPhase * 0.74;
    const coreBreath = 1 + heartbeat * lerp(0.032, 0.075, prox) + prox * 0.045;
    coreGroup.scale.set(coreBreath, 1 + heartbeat * lerp(0.025, 0.055, prox), coreBreath);
  }

  // 3 gilt filigree meridians counter-spinning smoothly & tightening gyroscope under proximity
  const cageGroup = slot.parts.vsCageGroup;
  if (cageGroup) {
    cageGroup.rotation.y = -slot.spinPhase * 1.28;
    const nutation = lerp(0.052, 0.022, prox);
    cageGroup.rotation.x = Math.sin(t * 1.9 + phase) * nutation;
    cageGroup.rotation.z = Math.cos(t * 1.55 + phase * 1.3) * nutation;
  }

  const meridians = slot.partLists.vsMeridians;
  if (meridians) {
    for (let i = 0; i < meridians.length; i++) {
      const m = meridians[i];
      const baseAngle = (i * Math.PI) / 3;
      const flutter = Math.sin(t * lerp(2.2, 8.5, prox) + phase + i * 2.094) * lerp(0.012, 0.032, prox);
      m.rotation.y = baseAngle + flutter;
    }
  }

  // 6 rising warm ember motes spiraling cleanly in local y = [-0.24..+0.34] (strictly minY >= -0.26)
  const embers = slot.partLists.vsEmbers;
  if (embers) {
    const speedBoost = lerp(1.0, 2.05, prox);
    const radiusTighten = lerp(1.0, 0.86, prox);
    for (let i = 0; i < embers.length && i < VS_EMBER_MOTES.length; i++) {
      const def = VS_EMBER_MOTES[i];
      const mote = embers[i];
      const rawU = (t * def.speed * speedBoost + def.phase + phase * 0.13) % 1;
      const u = rawU < 0 ? rawU + 1 : rawU;
      const env = Math.sin(u * Math.PI);
      const yPos = lerp(-0.232, 0.34, u);
      const swirl = def.angle0 + t * def.swirlRate * lerp(1.0, 1.85, prox) + u * 2.8;
      const rad = (def.radiusBase + Math.sin(u * TAU + phase) * def.radiusWave) * radiusTighten * lerp(0.92, 1.06, env);

      mote.position.set(Math.cos(swirl) * rad, yPos, Math.sin(swirl) * rad);
      mote.rotation.set(u * TAU * 0.8, -swirl, u * 2.4);
      const s = lerp(0.32, 1.05, env) * (1 + prox * 0.22);
      mote.scale.set(s, s * 1.18, s);
    }
  }

  // Floor sigil resonance rings (scale Y = 1 strictly preserves y >= 0.008)
  const floorBezel = slot.parts.vsFloorBezel;
  if (floorBezel) {
    floorBezel.rotation.y = slot.spinPhase * 0.30;
  }
  const floorCrimson = slot.parts.vsFloorCrimson;
  if (floorCrimson) {
    floorCrimson.rotation.y = -slot.spinPhase * 0.56;
    const fScale = 1 + prox * 0.08 + heartbeat * lerp(0.018, 0.035, prox);
    floorCrimson.scale.set(fScale, 1, fScale);
  }
  const floorGold = slot.parts.vsFloorGold;
  if (floorGold) {
    floorGold.rotation.y = slot.spinPhase * 0.44;
    const gScale = 1 + prox * 0.05 + shimmer * 0.020 * prox;
    floorGold.scale.set(gScale, 1, gScale);
  }
}

function buildStaminaGaleOrbSlot(ctx: AwakeningOrbBuildCtx): void {
  const { floorSigil, orbBody, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // --- 1. Grounded Floor Sigil (strictly y >= 0.008, disjoint concentric bands) ---
  const shadowGeo = trackGeo(buildOrbFloorRingXZGeo(0.12, 0.360, 0.008, 0.004, 24, {
    ridgeBias: 0.45,
  }));
  const shadowRing = new THREE.Mesh(shadowGeo, darkCoreMat);
  shadowRing.name = 'vs_stamina_floor_shadow';
  floorSigil.add(shadowRing);

  const compassGeo = trackGeo(buildOrbFloorRingXZGeo(0.380, 0.428, 0.015, 0.010, 24, {
    crestFreq: 4,
    crestAmp: 0.042,
    ridgeBias: 0.54,
    shade: {
      baseHex: VS_STAMINA_FLOOR_SILVER_BASE,
      rimHex: VS_STAMINA_FLOOR_SILVER_RIM,
      metallicSpec: 0.72,
    },
  }));
  const compassRing = new THREE.Mesh(compassGeo, shadedMat);
  compassRing.name = 'vs_stamina_floor_compass';
  floorSigil.add(compassRing);
  parts.vsFloorCompass = compassRing;

  const windSigilGeo = trackGeo(buildOrbFloorRingXZGeo(0.175, 0.214, 0.016, 0.007, 24, {
    crestFreq: 4,
    crestAmp: 0.045,
    ridgeBias: 0.50,
  }));
  const windSigil = new THREE.Mesh(windSigilGeo, primaryMat);
  windSigil.name = 'vs_stamina_floor_wind';
  floorSigil.add(windSigil);
  parts.vsFloorWind = windSigil;

  const silverSigilGeo = trackGeo(buildOrbFloorRingXZGeo(0.286, 0.308, 0.017, 0.005, 24, {
    crestFreq: 4,
    crestAmp: 0.040,
    ridgeBias: 0.50,
  }));
  const silverSigil = new THREE.Mesh(silverSigilGeo, secondaryMat);
  silverSigil.name = 'vs_stamina_floor_silver';
  floorSigil.add(silverSigil);
  parts.vsFloorSilver = silverSigil;

  // --- 2. Sleek Emerald-Teal Aerodynamic Diamond Prism ---
  const prismGroup = new THREE.Group();
  prismGroup.name = 'vs_stamina_prism_group';
  orbBody.add(prismGroup);
  parts.vsPrismGroup = prismGroup;

  const prismGeo = trackGeo(buildOrbCrystalGeo(0.165, 0.28, 0.26, 6, {
    girdleHalfH: 0.072,
    twistRad: 0.14,
    shade: {
      baseHex: VS_STAMINA_EMERALD_BASE,
      rimHex: VS_STAMINA_EMERALD_RIM,
      metallicSpec: 0.78,
    },
  }));
  const prismMesh = new THREE.Mesh(prismGeo, shadedMat);
  prismMesh.name = 'vs_stamina_emerald_prism';
  prismGroup.add(prismMesh);

  // Pitch-teal recessed waist core rotated 30 deg to interlock cleanly with the 6 emerald facets
  const waistCoreGeo = trackGeo(vsBuildStaminaWaistCoreGeo());
  const waistCore = new THREE.Mesh(waistCoreGeo, darkCoreMat);
  waistCore.name = 'vs_stamina_waist_core';
  waistCore.rotation.y = Math.PI / 6;
  prismGroup.add(waistCore);

  // 3 vertical emerald HDR ridge seams hugging alternating prism corners
  const seamGeo = trackGeo(vsBuildCrystalVeinRibGeo(0.168, 0.258, 0.242, 0.070, 0.009, 0.011));
  for (let i = 0; i < 3; i++) {
    const seam = new THREE.Mesh(seamGeo, primaryMat);
    seam.name = `vs_stamina_ridge_seam_${i}`;
    seam.rotation.y = (i * TAU) / 3;
    prismGroup.add(seam);
  }

  // Sharp brushed-silver polar needle caps
  const northNeedleGeo = trackGeo(vsBuildStaminaPolarNeedleGeo(true));
  const northNeedle = new THREE.Mesh(northNeedleGeo, shadedMat);
  northNeedle.name = 'vs_stamina_north_needle';
  prismGroup.add(northNeedle);

  const southNeedleGeo = trackGeo(vsBuildStaminaPolarNeedleGeo(false));
  const southNeedle = new THREE.Mesh(southNeedleGeo, shadedMat);
  southNeedle.name = 'vs_stamina_south_needle';
  prismGroup.add(southNeedle);

  // --- 3. Equatorial Silver Stabilizer Halo ---
  const haloGroup = new THREE.Group();
  haloGroup.name = 'vs_stamina_halo_group';
  orbBody.add(haloGroup);
  parts.vsHaloGroup = haloGroup;

  const haloRingGeo = trackGeo(buildOrbBevelRingGeo(0.198, 0.224, 0.012, 24, {
    crestFreq: 4,
    crestAmp: 0.025,
    ridgeBias: 0.56,
    shade: {
      baseHex: VS_STAMINA_SILVER_BASE,
      rimHex: VS_STAMINA_SILVER_RIM,
      metallicSpec: 0.76,
    },
  }));
  const haloRing = new THREE.Mesh(haloRingGeo, shadedMat);
  haloRing.name = 'vs_stamina_stabilizer_ring';
  haloRing.rotation.x = Math.PI * 0.5;
  haloGroup.add(haloRing);

  const haloHairlineGeo = trackGeo(buildOrbBevelRingGeo(0.191, 0.199, 0.007, 24, {
    ridgeBias: 0.50,
  }));
  const haloHairline = new THREE.Mesh(haloHairlineGeo, secondaryMat);
  haloHairline.name = 'vs_stamina_stabilizer_glow';
  haloHairline.rotation.x = Math.PI * 0.5;
  haloGroup.add(haloHairline);

  // --- 4. 4 Curved Silver-Wind Vane Crescents (strictly r >= 0.272 clearing stabilizer halo) ---
  const vaneCarousel = new THREE.Group();
  vaneCarousel.name = 'vs_stamina_vane_carousel';
  orbBody.add(vaneCarousel);
  parts.vsVaneCarousel = vaneCarousel;

  const vaneBodyGeo = trackGeo(buildOrbCrescentVaneGeo(0.276, 0.382, -0.54, 0.54, 0.030, 18, {
    ySweep: 0.072,
    ridgeBias: 0.56,
    shade: {
      baseHex: VS_STAMINA_SILVER_BASE,
      rimHex: VS_STAMINA_SILVER_RIM,
      metallicSpec: 0.78,
    },
  }));
  const vaneLeadEdgeGeo = trackGeo(buildOrbCrescentVaneGeo(0.362, 0.392, -0.40, 0.54, 0.012, 14, {
    ySweep: 0.068,
    ridgeBias: 0.66,
  }));
  const vaneWakeEdgeGeo = trackGeo(buildOrbCrescentVaneGeo(0.272, 0.292, -0.48, 0.28, 0.010, 12, {
    ySweep: 0.060,
    ridgeBias: 0.44,
  }));

  const vanePivots: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const slotPivot = new THREE.Group();
    slotPivot.name = `vs_stamina_vane_slot_${i}`;
    slotPivot.rotation.y = (i * Math.PI) * 0.5;

    const pitchPivot = new THREE.Group();
    pitchPivot.name = `vs_stamina_vane_pitch_${i}`;

    const bodyMesh = new THREE.Mesh(vaneBodyGeo, shadedMat);
    bodyMesh.name = `vs_stamina_vane_body_${i}`;
    pitchPivot.add(bodyMesh);

    const leadMesh = new THREE.Mesh(vaneLeadEdgeGeo, secondaryMat);
    leadMesh.name = `vs_stamina_vane_lead_${i}`;
    pitchPivot.add(leadMesh);

    const wakeMesh = new THREE.Mesh(vaneWakeEdgeGeo, primaryMat);
    wakeMesh.name = `vs_stamina_vane_wake_${i}`;
    pitchPivot.add(wakeMesh);

    slotPivot.add(pitchPivot);
    vaneCarousel.add(slotPivot);
    vanePivots.push(pitchPivot);
  }
  partLists.vsVanes = vanePivots;
}

function animateStaminaGaleOrb(slot: AwakeningOrbSlot, t: number): void {
  const prox = clamp(slot.proximity, 0, 1);
  const phase = slot.phaseOffset;

  // Brisk aerodynamic gale harmonic shimmer
  const galeWave = 0.5 + 0.5 * Math.sin(t * lerp(3.6, 15.2, prox) + phase * 1.8);
  const crossWave = 0.5 + 0.5 * Math.cos(t * lerp(2.8, 11.4, prox) + phase * 1.2);

  // HDR resonance strictly clamped <= AWAKENING_ORB_MAX_HDR (1.80)
  const pGain = lerp(0.75, 1.03, prox) + galeWave * lerp(0.06, 0.14, prox);
  const sGain = lerp(0.73, 1.01, prox) + crossWave * lerp(0.05, 0.13, prox);
  setOrbHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    AWAKENING_ORB_MAX_HDR,
  );
  setOrbHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    AWAKENING_ORB_MAX_HDR,
  );

  // Aerodynamic emerald diamond prism spin + subtle poise
  const prismGroup = slot.parts.vsPrismGroup;
  if (prismGroup) {
    prismGroup.rotation.y = slot.spinPhase * 0.88;
    const tiltAmp = lerp(0.045, 0.018, prox);
    prismGroup.rotation.x = Math.sin(t * 2.2 + phase) * tiltAmp;
    prismGroup.rotation.z = Math.cos(t * 1.85 + phase) * tiltAmp;
    const stretchY = 1 + prox * 0.03 + galeWave * 0.015 * prox;
    const pinchXZ = 1 - prox * 0.02 + crossWave * 0.016;
    prismGroup.scale.set(pinchXZ, stretchY, pinchXZ);
  }

  // Counter-rotating equatorial silver stabilizer halo
  const haloGroup = slot.parts.vsHaloGroup;
  if (haloGroup) {
    haloGroup.rotation.y = -slot.spinPhase * 1.18;
    const wobble = lerp(0.065, 0.14, prox);
    haloGroup.rotation.x = Math.sin(t * lerp(2.4, 6.2, prox) + phase) * wobble;
    haloGroup.rotation.z = Math.cos(t * lerp(2.1, 5.6, prox) + phase * 1.4) * wobble;
    const haloScale = 1 + prox * 0.055;
    haloGroup.scale.setScalar(haloScale);
  }

  // 4 silver-wind vane crescents spinning briskly & pitching/flaring into a vortex under proximity
  const vaneCarousel = slot.parts.vsVaneCarousel;
  if (vaneCarousel) {
    vaneCarousel.rotation.y = slot.spinPhase * 1.65;
  }

  const vanes = slot.partLists.vsVanes;
  if (vanes) {
    const pitchBase = lerp(0.14, 0.44, prox);
    const flareBase = lerp(0.03, 0.19, prox);
    const radialOut = lerp(0.0, 0.042, prox);
    const vScale = lerp(1.0, 1.08, prox);
    const oscRate = lerp(3.2, 9.8, prox);
    for (let i = 0; i < vanes.length; i++) {
      const vp = vanes[i];
      const w = Math.sin(t * oscRate + phase + i * (Math.PI * 0.5));
      vp.rotation.x = pitchBase + w * lerp(0.035, 0.068, prox);
      vp.rotation.z = flareBase + w * 0.024;
      vp.position.x = radialOut;
      vp.scale.setScalar(vScale);
    }
  }

  // Floor compass & wind sigil rotation (scale Y = 1 strictly preserves y >= 0.008)
  const floorCompass = slot.parts.vsFloorCompass;
  if (floorCompass) {
    floorCompass.rotation.y = -slot.spinPhase * 0.34;
  }
  const floorWind = slot.parts.vsFloorWind;
  if (floorWind) {
    floorWind.rotation.y = slot.spinPhase * 0.78;
    const wScale = 1 + prox * 0.09 + galeWave * lerp(0.018, 0.040, prox);
    floorWind.scale.set(wScale, 1, wScale);
  }
  const floorSilver = slot.parts.vsFloorSilver;
  if (floorSilver) {
    floorSilver.rotation.y = -slot.spinPhase * 0.52;
    const sScale = 1 + prox * 0.055 + crossWave * 0.020 * prox;
    floorSilver.scale.set(sScale, 1, sScale);
  }
}

// ============================================================================
// 3B. Posture Gold Orb & Nightlord Soul-Shard Sculpted Builders & Animators
// ============================================================================

const PN_DEG = Math.PI / 180;
const PN_COMPASS_TILT = 34 * PN_DEG;

interface PnShadeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly rimPower?: number;
  readonly rimStrength?: number;
  readonly metallicSpec?: number;
}

interface PnShardRing {
  readonly y: number;
  readonly cx: number;
  readonly cz: number;
  readonly radii: readonly [number, number, number, number, number, number, number];
}

const PN_SHARD_ANGLES: readonly [number, number, number, number, number, number, number] = [
  0.00,
  0.76,
  1.42,
  2.28,
  3.32,
  4.46,
  5.45,
];

const PN_SHARD_RINGS: readonly PnShardRing[] = [
  { y: -0.200, cx: -0.014, cz: 0.010, radii: [0.068, 0.062, 0.048, 0.066, 0.076, 0.070, 0.064] },
  { y: -0.095, cx: -0.008, cz: 0.006, radii: [0.122, 0.105, 0.060, 0.118, 0.138, 0.128, 0.116] },
  { y: 0.025, cx: 0.002, cz: -0.002, radii: [0.134, 0.102, 0.045, 0.124, 0.146, 0.132, 0.122] },
  { y: 0.145, cx: 0.012, cz: -0.009, radii: [0.112, 0.076, 0.044, 0.106, 0.124, 0.108, 0.096] },
  { y: 0.245, cx: 0.020, cz: -0.014, radii: [0.062, 0.046, 0.036, 0.058, 0.068, 0.056, 0.052] },
];

const PN_SHARD_BOT_APEX: readonly [number, number, number] = [-0.020, -0.280, 0.014];
const PN_SHARD_TOP_APEX: readonly [number, number, number] = [0.026, 0.320, -0.018];

const PN_SPLINTER_BASE_R: readonly [number, number, number] = [0.320, 0.352, 0.382];
const PN_SPLINTER_TIGHT_R: readonly [number, number, number] = [0.242, 0.268, 0.292];
const PN_SPLINTER_Y_BIAS: readonly [number, number, number] = [0.055, -0.025, 0.015];
const PN_SPLINTER_Y_AMP: readonly [number, number, number] = [0.088, 0.096, 0.084];
const PN_SPLINTER_OSC_RATE: readonly [number, number, number] = [1.35, 1.65, 1.95];
const PN_SPLINTER_OSC_AMP: readonly [number, number, number] = [0.18, 0.21, 0.16];
const PN_SPLINTER_INC_PHASE: readonly [number, number, number] = [0.35, 2.45, 4.55];
const PN_SPLINTER_SPIN_DIR: readonly [number, number, number] = [1.0, -1.25, 1.45];

function pnFinalizeGeo(
  pos: number[],
  idx: number[],
  shade?: PnShadeOpts,
): THREE.BufferGeometry {
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeOrbSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.20,
      rimPower: shade.rimPower ?? 1.72,
      rimStrength: shade.rimStrength ?? 0.56,
      metallicSpec: shade.metallicSpec ?? 0.72,
    });
  }
  return geo;
}

/**
 * Appends a diamond-section beveled 3D strut between points A and B with an outward-facing
 * specular bevel ridge and tapered pyramidal end caps.
 */
function pnPushBeveledStrut(
  pos: number[],
  idx: number[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  halfW: number,
  halfT: number,
): void {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  // Compute radial outward hint from midpoint so the bevel spine catches rim/key specular
  let rx = (ax + bx) * 0.5;
  let ry = (ay + by) * 0.5;
  let rz = (az + bz) * 0.5;
  const rDotU = rx * ux + ry * uy + rz * uz;
  rx -= ux * rDotU;
  ry -= uy * rDotU;
  rz -= uz * rDotU;
  let rLen = Math.hypot(rx, ry, rz);
  if (rLen < 1e-4) {
    // Fallback perpendicular vector
    const refX = Math.abs(uy) < 0.9 ? 0 : 1;
    const refY = Math.abs(uy) < 0.9 ? 1 : 0;
    const refZ = 0;
    rx = uy * refZ - uz * refY;
    ry = uz * refX - ux * refZ;
    rz = ux * refY - uy * refX;
    rLen = Math.hypot(rx, ry, rz) || 1;
  }
  const ox = rx / rLen;
  const oy = ry / rLen;
  const oz = rz / rLen;

  // Tangent side vector = cross(u, o)
  const sx = uy * oz - uz * oy;
  const sy = uz * ox - ux * oz;
  const sz = ux * oy - uy * ox;

  const base = pos.length / 3;
  const capFrac = Math.min(0.14, (halfW * 1.4) / len);
  const a1x = lerp(ax, bx, capFrac);
  const a1y = lerp(ay, by, capFrac);
  const a1z = lerp(az, bz, capFrac);
  const b1x = lerp(ax, bx, 1 - capFrac);
  const b1y = lerp(ay, by, 1 - capFrac);
  const b1z = lerp(az, bz, 1 - capFrac);

  // 0: apex A, 1: apex B
  pos.push(ax, ay, az, bx, by, bz);
  // 2..5: start diamond ring (out, +side, in, -side)
  pos.push(
    a1x + ox * halfT, a1y + oy * halfT, a1z + oz * halfT,
    a1x + sx * halfW, a1y + sy * halfW, a1z + sz * halfW,
    a1x - ox * halfT, a1y - oy * halfT, a1z - oz * halfT,
    a1x - sx * halfW, a1y - sy * halfW, a1z - sz * halfW,
  );
  // 6..9: end diamond ring
  pos.push(
    b1x + ox * halfT, b1y + oy * halfT, b1z + oz * halfT,
    b1x + sx * halfW, b1y + sy * halfW, b1z + sz * halfW,
    b1x - ox * halfT, b1y - oy * halfT, b1z - oz * halfT,
    b1x - sx * halfW, b1y - sy * halfW, b1z - sz * halfW,
  );

  for (let p = 0; p < 4; p++) {
    const pn = (p + 1) % 4;
    const s0 = base + 2 + p;
    const s1 = base + 2 + pn;
    const e0 = base + 6 + p;
    const e1 = base + 6 + pn;
    // Start cap, body quad, end cap
    idx.push(base, s1, s0);
    idx.push(s0, s1, e0, s1, e1, e0);
    idx.push(base + 1, e0, e1);
  }
}

/** Builds a solid faceted floor shadow disc with every vertex strictly >= 0.008. */
function pnBuildFacetedFloorDiscGeo(
  outerR: number,
  yBase: number,
  height: number,
  sides: number,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yMid = y0 + Math.max(0.002, height * 0.65);
  const yTop = y0 + Math.max(0.003, height);
  const midR = outerR * 0.72;
  const pos: number[] = [0, yTop, 0];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * midR, yMid, sa * midR);
    pos.push(ca * outerR, y0, sa * outerR);
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const m0 = 1 + s * 2;
    const o0 = 2 + s * 2;
    const m1 = 1 + sn * 2;
    const o1 = 2 + sn * 2;
    idx.push(0, m1, m0);
    idx.push(m0, m1, o0, m1, o1, o0);
  }
  return pnFinalizeGeo(pos, idx);
}

/** Builds grounded cardinal arrowhead compass ticks on the floor sigil (y >= 0.008). */
function pnBuildFloorCompassTicksGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  height: number,
  count: number,
  shade?: PnShadeOpts,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;
    const base = pos.length / 3;
    const midR = lerp(innerR, outerR, 0.36);
    const halfW = (outerR - innerR) * 0.28;

    // 0: inner notch, 1: left wing, 2: outer tip, 3: right wing, 4: raised ridge spine
    pos.push(
      ca * innerR, y0, sa * innerR,
      ca * midR + tx * halfW, y0, sa * midR + tz * halfW,
      ca * outerR, y0, sa * outerR,
      ca * midR - tx * halfW, y0, sa * midR - tz * halfW,
      ca * lerp(innerR, outerR, 0.48), yTop, sa * lerp(innerR, outerR, 0.48),
    );
    idx.push(
      base + 4, base + 1, base,
      base + 4, base + 2, base + 1,
      base + 4, base + 3, base + 2,
      base + 4, base, base + 3,
    );
  }
  return pnFinalizeGeo(pos, idx, shade);
}

/** Builds separated beveled crescent arc traces grounded on the XZ floor (y >= 0.008). */
function pnBuildFloorArcTracesGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  height: number,
  arcCount: number,
  arcSpanRad: number,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const segs = 12;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let k = 0; k < arcCount; k++) {
    const aStart = (k / arcCount) * TAU;
    const aEnd = aStart + arcSpanRad;
    const base = pos.length / 3;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = lerp(aStart, aEnd, u);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const belly = Math.pow(Math.sin(u * Math.PI), 0.65);
      const halfSpan = (outerR - innerR) * 0.5 * (0.14 + 0.86 * belly);
      const rMid = (innerR + outerR) * 0.5;
      const ri = rMid - halfSpan;
      const ro = rMid + halfSpan;
      const yt = lerp(y0 + 0.001, yTop, 0.25 + 0.75 * belly);
      pos.push(
        ca * ri, y0, sa * ri,
        ca * rMid, yt, sa * rMid,
        ca * ro, y0, sa * ro,
      );
    }

    for (let i = 0; i < segs; i++) {
      const a = base + i * 3;
      const b = base + (i + 1) * 3;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
      idx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
  }
  return pnFinalizeGeo(pos, idx);
}

/**
 * Builds 4 sculpted obsidian-gold armored corner chevron braces clasping the 4 equatorial
 * corners of the posture octahedron core while leaving crisp dark core windows exposed.
 */
function pnBuildOctaChevronArmorGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const eqR = 0.145;
  const wingR = 0.102;
  const wingY = 0.100;

  for (let s = 0; s < 4; s++) {
    const aMid = ((s + 0.5) / 4) * TAU;
    const aPrev = (s / 4) * TAU;
    const aNext = ((s + 1) / 4) * TAU;

    const ex = Math.cos(aMid) * eqR;
    const ez = Math.sin(aMid) * eqR;
    const px = Math.cos(aPrev) * wingR;
    const pz = Math.sin(aPrev) * wingR;
    const nx = Math.cos(aNext) * wingR;
    const nz = Math.sin(aNext) * wingR;

    // 4 beveled chevron blades embracing the corner (upper-left, upper-right, lower-left, lower-right)
    pnPushBeveledStrut(pos, idx, ex, 0.010, ez, px, wingY, pz, 0.011, 0.009);
    pnPushBeveledStrut(pos, idx, ex, 0.010, ez, nx, wingY, nz, 0.011, 0.009);
    pnPushBeveledStrut(pos, idx, ex, -0.010, ez, px, -wingY, pz, 0.011, 0.009);
    pnPushBeveledStrut(pos, idx, ex, -0.010, ez, nx, -wingY, nz, 0.011, 0.009);

    // Sculpted faceted diamond corner boss capping the chevron apex
    const base = pos.length / 3;
    const cx = Math.cos(aMid);
    const cz = Math.sin(aMid);
    const tx = -cz;
    const tz = cx;
    const bR = eqR - 0.006;
    const tipR = eqR + 0.019;
    pos.push(
      cx * tipR, 0, cz * tipR,
      cx * bR, 0.026, cz * bR,
      cx * bR + tx * 0.019, 0, cz * bR + tz * 0.019,
      cx * bR, -0.026, cz * bR,
      cx * bR - tx * 0.019, 0, cz * bR - tz * 0.019,
    );
    idx.push(
      base, base + 2, base + 1,
      base, base + 3, base + 2,
      base, base + 4, base + 3,
      base, base + 1, base + 4,
    );
  }

  return pnFinalizeGeo(pos, idx, {
    baseHex: 0x201a28,
    rimHex: 0xe8b84e,
    aoStrength: 0.22,
    rimPower: 1.65,
    rimStrength: 0.66,
    metallicSpec: 0.78,
  });
}

/**
 * Builds the interlocking antique-gold faceted cage octahedron frame (8 meridian ribs,
 * 4 equatorial crossbars, 4 faceted corner clasps, and polar spire finials).
 */
function pnBuildOctaCageFrameGeo(
  equatorR: number,
  apexY: number,
  ribHalfW: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < 4; s++) {
    const a0 = (s / 4) * TAU;
    const a1 = ((s + 1) / 4) * TAU;
    const x0 = Math.cos(a0) * equatorR;
    const z0 = Math.sin(a0) * equatorR;
    const x1 = Math.cos(a1) * equatorR;
    const z1 = Math.sin(a1) * equatorR;

    // Upper & lower oblique octahedron ribs
    pnPushBeveledStrut(pos, idx, 0, apexY, 0, x0, 0, z0, ribHalfW, ribHalfW * 0.85);
    pnPushBeveledStrut(pos, idx, 0, -apexY, 0, x0, 0, z0, ribHalfW, ribHalfW * 0.85);
    // Equatorial faceted crossbar
    pnPushBeveledStrut(pos, idx, x0, 0, z0, x1, 0, z1, ribHalfW * 0.86, ribHalfW * 0.74);

    // Sculpted equatorial corner spire clasp (tipR strictly <= 0.175 local, <= 0.185 at peak snap)
    const base = pos.length / 3;
    const ca = Math.cos(a0);
    const sa = Math.sin(a0);
    const tx = -sa;
    const tz = ca;
    const tipR = equatorR + 0.013;
    const inR = equatorR - 0.008;
    pos.push(
      ca * tipR, 0, sa * tipR,
      ca * inR, 0.024, sa * inR,
      ca * inR + tx * 0.016, 0, sa * inR + tz * 0.016,
      ca * inR, -0.024, sa * inR,
      ca * inR - tx * 0.016, 0, sa * inR - tz * 0.016,
    );
    idx.push(
      base, base + 2, base + 1,
      base, base + 3, base + 2,
      base, base + 4, base + 3,
      base, base + 1, base + 4,
    );
  }

  // Top & bottom faceted gold crown finials (bounded strictly within -0.188..+0.188 local, <= 0.199 at peak snap)
  for (let dir = -1; dir <= 1; dir += 2) {
    const base = pos.length / 3;
    const tipY = dir > 0 ? apexY + 0.008 : -(apexY + 0.006);
    const neckY = dir * (apexY - 0.018);
    const collarR = 0.026;
    pos.push(0, tipY, 0);
    for (let s = 0; s < 4; s++) {
      const a = ((s + 0.5) / 4) * TAU;
      pos.push(Math.cos(a) * collarR, neckY, Math.sin(a) * collarR);
    }
    pos.push(0, dir * (apexY - 0.034), 0);
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      if (dir > 0) {
        idx.push(base, base + 1 + sn, base + 1 + s);
        idx.push(base + 5, base + 1 + s, base + 1 + sn);
      } else {
        idx.push(base, base + 1 + s, base + 1 + sn);
        idx.push(base + 5, base + 1 + sn, base + 1 + s);
      }
    }
  }

  return pnFinalizeGeo(pos, idx, {
    baseHex: 0x9c7228,
    rimHex: 0xffe286,
    aoStrength: 0.18,
    rimPower: 1.60,
    rimStrength: 0.60,
    metallicSpec: 0.84,
  });
}

/** Builds razor golden HDR riposte meridian seam veins nested inside the interlocking cage. */
function pnBuildOctaSeamVeinsGeo(
  equatorR: number,
  apexY: number,
  veinHalfW: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU;
    const x = Math.cos(a) * equatorR;
    const z = Math.sin(a) * equatorR;
    pnPushBeveledStrut(pos, idx, 0, apexY, 0, x, 0, z, veinHalfW, veinHalfW * 0.9);
    pnPushBeveledStrut(pos, idx, 0, -apexY, 0, x, 0, z, veinHalfW, veinHalfW * 0.9);
  }
  return pnFinalizeGeo(pos, idx);
}

/**
 * Builds 4 sculpted diamond-beveled cardinal compass needle teeth in the XZ plane
 * (pointing outward when tipR > baseR, or inward when tipR < baseR).
 */
function pnBuildCompassTeethGeo(
  baseR: number,
  tipR: number,
  halfWidth: number,
  halfDepth: number,
  shade?: PnShadeOpts,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const outward = tipR > baseR;

  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;
    const base = pos.length / 3;
    const shoulderR = lerp(baseR, tipR, 0.28);

    // 0: tip, 1: upper ridge, 2: right wing, 3: lower ridge, 4: left wing, 5: inner heel
    pos.push(
      ca * tipR, 0, sa * tipR,
      ca * shoulderR, halfDepth, sa * shoulderR,
      ca * shoulderR + tx * halfWidth, 0, sa * shoulderR + tz * halfWidth,
      ca * shoulderR, -halfDepth, sa * shoulderR,
      ca * shoulderR - tx * halfWidth, 0, sa * shoulderR - tz * halfWidth,
      ca * baseR, 0, sa * baseR,
    );

    if (outward) {
      idx.push(
        base, base + 2, base + 1,
        base, base + 3, base + 2,
        base, base + 4, base + 3,
        base, base + 1, base + 4,
        base + 5, base + 1, base + 2,
        base + 5, base + 2, base + 3,
        base + 5, base + 3, base + 4,
        base + 5, base + 4, base + 1,
      );
    } else {
      idx.push(
        base, base + 1, base + 2,
        base, base + 2, base + 3,
        base, base + 3, base + 4,
        base, base + 4, base + 1,
        base + 5, base + 2, base + 1,
        base + 5, base + 3, base + 2,
        base + 5, base + 4, base + 3,
        base + 5, base + 1, base + 4,
      );
    }
  }
  return pnFinalizeGeo(pos, idx, shade);
}

/** Computes a surface point on the sundered Nightlord crystal monolith with optional radial boost. */
function pnShardSurfacePoint(
  ringIdx: number,
  angleIdx: number,
  radialBoost = 0,
): [number, number, number] {
  const ring = PN_SHARD_RINGS[ringIdx];
  const a = PN_SHARD_ANGLES[angleIdx];
  const r = ring.radii[angleIdx] + radialBoost;
  return [ring.cx + Math.cos(a) * r, ring.y, ring.cz + Math.sin(a) * r];
}

/** Appends a 5-sided faceted secondary crystal spur seated organically into the monolith. */
function pnPushCrystalSpur(
  pos: number[],
  idx: number[],
  rx: number,
  ry: number,
  rz: number,
  tx: number,
  ty: number,
  tz: number,
  girdleR: number,
): void {
  const dx = tx - rx;
  const dy = ty - ry;
  const dz = tz - rz;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  // Right-handed basis (p1, p2, u) with cross(p1, p2) = u
  const refX = Math.abs(uy) < 0.88 ? 0 : 1;
  const refY = Math.abs(uy) < 0.88 ? 1 : 0;
  const refZ = 0;
  let p1x = refY * uz - refZ * uy;
  let p1y = refZ * ux - refX * uz;
  let p1z = refX * uy - refY * ux;
  const p1Len = Math.hypot(p1x, p1y, p1z) || 1;
  p1x /= p1Len;
  p1y /= p1Len;
  p1z /= p1Len;

  const p2x = uy * p1z - uz * p1y;
  const p2y = uz * p1x - ux * p1z;
  const p2z = ux * p1y - uy * p1x;

  const sides = 5;
  const rMod = [1.10, 0.88, 1.04, 0.84, 0.96];
  const base = pos.length / 3;

  // 0: root center, 1: sharp crystal tip
  pos.push(rx, ry, rz, tx, ty, tz);

  // 2..6: lower girdle ring (t = 0.32)
  const gx = rx + dx * 0.32;
  const gy = ry + dy * 0.32;
  const gz = rz + dz * 0.32;
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const r = girdleR * rMod[s];
    const ca = Math.cos(a) * r;
    const sa = Math.sin(a) * r;
    pos.push(gx + p1x * ca + p2x * sa, gy + p1y * ca + p2y * sa, gz + p1z * ca + p2z * sa);
  }

  // 7..11: upper crown shoulder ring (t = 0.68)
  const hx = rx + dx * 0.68;
  const hy = ry + dy * 0.68;
  const hz = rz + dz * 0.68;
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU + 0.08;
    const r = girdleR * 0.68 * rMod[s];
    const ca = Math.cos(a) * r;
    const sa = Math.sin(a) * r;
    pos.push(hx + p1x * ca + p2x * sa, hy + p1y * ca + p2y * sa, hz + p1z * ca + p2z * sa);
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const g0 = base + 2 + s;
    const g1 = base + 2 + sn;
    const h0 = base + 7 + s;
    const h1 = base + 7 + sn;
    idx.push(base, g1, g0);
    idx.push(g0, g1, h1, g0, h1, h0);
    idx.push(base + 1, h0, h1);
  }
}

/**
 * Builds the custom chiseled asymmetric volcanic-obsidian crystal monolith for `nightlord_soul_shard`
 * spanning local y = -0.28..+0.32 with 7 irregular chiseled facets, a deep diagonal cleft shear,
 * and a cohesive asymmetrical cluster of 3 sculpted basal/shoulder crystal spurs.
 */
function pnBuildSunderedShardGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const sides = PN_SHARD_ANGLES.length;
  const ringCount = PN_SHARD_RINGS.length;

  // 0: bottom apex, 1: top apex
  pos.push(PN_SHARD_BOT_APEX[0], PN_SHARD_BOT_APEX[1], PN_SHARD_BOT_APEX[2]);
  pos.push(PN_SHARD_TOP_APEX[0], PN_SHARD_TOP_APEX[1], PN_SHARD_TOP_APEX[2]);

  for (let r = 0; r < ringCount; r++) {
    const ring = PN_SHARD_RINGS[r];
    for (let s = 0; s < sides; s++) {
      const a = PN_SHARD_ANGLES[s];
      const rad = ring.radii[s];
      pos.push(ring.cx + Math.cos(a) * rad, ring.y, ring.cz + Math.sin(a) * rad);
    }
  }

  // Bottom cap
  const r0Base = 2;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, r0Base + s, r0Base + sn);
  }
  // Longitudinal faceted walls
  for (let r = 0; r < ringCount - 1; r++) {
    const aBase = 2 + r * sides;
    const bBase = 2 + (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(aBase + s, bBase + s, bBase + sn);
      idx.push(aBase + s, bBase + sn, aBase + sn);
    }
  }
  // Top cap
  const rLastBase = 2 + (ringCount - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(1, rLastBase + sn, rLastBase + s);
  }

  // Cohesive asymmetrical cluster of 3 sculpted basal & shoulder crystal spurs
  pnPushCrystalSpur(pos, idx, -0.052, -0.105, -0.024, -0.148, 0.092, -0.056, 0.044);
  pnPushCrystalSpur(pos, idx, 0.046, -0.142, 0.032, 0.132, -0.008, 0.088, 0.036);
  pnPushCrystalSpur(pos, idx, 0.024, -0.015, -0.048, 0.072, 0.176, -0.122, 0.032);

  return pnFinalizeGeo(pos, idx, {
    baseHex: 0x24163c,
    rimHex: 0xc896ff,
    aoStrength: 0.28,
    rimPower: 1.50,
    rimStrength: 0.64,
    metallicSpec: 0.80,
  });
}

/** Builds the recessed pitch-ink obsidian fracture face seated inside the monolith's diagonal cleft. */
function pnBuildFractureFaceGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const boost = 0.0012;

  // Triangulate the indented cleavage channel spanning facets 1 -> 2 -> 3 across rings 0..4
  for (let r = 0; r <= 4; r++) {
    const p1 = pnShardSurfacePoint(r, 1, boost);
    const p2 = pnShardSurfacePoint(r, 2, boost + 0.0010);
    const p3 = pnShardSurfacePoint(r, 3, boost);
    pos.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
  }
  for (let r = 0; r < 4; r++) {
    const a = r * 3;
    const b = (r + 1) * 3;
    // Left wall of cleft (f1 -> f2) and right wall of cleft (f2 -> f3)
    idx.push(a, b, b + 1, a, b + 1, a + 1);
    idx.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
  }
  return pnFinalizeGeo(pos, idx);
}

/** Builds razor-thin faceted crystalline crack veins tracing paths along the monolith grooves. */
function pnBuildShardCrackVeinsGeo(
  paths: readonly (readonly [number, number, number][])[],
  halfW: number,
  halfT: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let p = 0; p < paths.length; p++) {
    const pts = paths[p];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const wScale = i === 0 || i === pts.length - 2 ? 0.78 : 1.0;
      pnPushBeveledStrut(
        pos,
        idx,
        a[0], a[1], a[2],
        b[0], b[1], b[2],
        halfW * wScale,
        halfT * wScale,
      );
    }
  }
  return pnFinalizeGeo(pos, idx);
}

/**
 * Builds a miniature jagged 5-facet eclipse crystal splinter (body in shadedMat, recessed
 * fracture face in darkCoreMat, and razor HDR crystal edge fin in primaryMat/secondaryMat).
 */
function pnBuildEclipseSplinterParts(
  topLen: number,
  botLen: number,
  radius: number,
  skewX: number,
  skewZ: number,
): {
  readonly bodyGeo: THREE.BufferGeometry;
  readonly coreFaceGeo: THREE.BufferGeometry;
  readonly edgeFinGeo: THREE.BufferGeometry;
} {
  const angs = [0.0, 1.15, 2.25, 3.65, 5.05];
  const rScale = [1.18, 0.88, 0.62, 1.04, 0.96];
  const pos: number[] = [];
  const idx: number[] = [];

  // 0: bottom point, 1: top point
  pos.push(-skewX * 0.7, -botLen, -skewZ * 0.7);
  pos.push(skewX, topLen, skewZ);

  const yLo = -botLen * 0.34;
  const yHi = topLen * 0.34;
  for (let s = 0; s < 5; s++) {
    const a = angs[s];
    const r = radius * rScale[s] * 0.92;
    pos.push(Math.cos(a) * r, yLo, Math.sin(a) * r);
  }
  for (let s = 0; s < 5; s++) {
    const a = angs[s] + 0.14;
    const r = radius * rScale[s];
    pos.push(Math.cos(a) * r + skewX * 0.25, yHi, Math.sin(a) * r + skewZ * 0.25);
  }

  for (let s = 0; s < 5; s++) {
    const sn = (s + 1) % 5;
    const lo0 = 2 + s;
    const lo1 = 2 + sn;
    const hi0 = 7 + s;
    const hi1 = 7 + sn;
    idx.push(0, lo0, lo1);
    idx.push(lo0, hi0, hi1, lo0, hi1, lo1);
    idx.push(1, hi1, hi0);
  }

  const bodyGeo = pnFinalizeGeo(pos, idx, {
    baseHex: 0x1a122e,
    rimHex: 0x9c72f4,
    aoStrength: 0.20,
    rimPower: 1.62,
    rimStrength: 0.66,
    metallicSpec: 0.80,
  });

  // Recessed inner cleavage facet on facet 2 (sculpted 8-triangle / 24-vertex faceted bevel)
  const yMid = (yLo + yHi) * 0.5;
  const cPos: number[] = [
    // 0: bottom cleft tip
    -skewX * 0.58, -botLen * 0.78, -skewZ * 0.58,
    // 1..3: lower station (f1, f2 cleft floor, f3)
    Math.cos(angs[1]) * radius * 0.84, yLo, Math.sin(angs[1]) * radius * 0.84,
    Math.cos(angs[2]) * radius * 0.64, yLo, Math.sin(angs[2]) * radius * 0.64,
    Math.cos(angs[3]) * radius * 0.88, yLo, Math.sin(angs[3]) * radius * 0.88,
    // 4..6: upper station (f1, f2 cleft floor, f3)
    Math.cos(angs[1] + 0.14) * radius * 0.86 + skewX * 0.22, yHi, Math.sin(angs[1] + 0.14) * radius * 0.86 + skewZ * 0.22,
    Math.cos(angs[2] + 0.14) * radius * 0.66 + skewX * 0.22, yMid + (yHi - yMid) * 0.6, Math.sin(angs[2] + 0.14) * radius * 0.66 + skewZ * 0.22,
    Math.cos(angs[3] + 0.14) * radius * 0.90 + skewX * 0.22, yHi, Math.sin(angs[3] + 0.14) * radius * 0.90 + skewZ * 0.22,
    // 7: top cleft tip
    skewX * 0.82, topLen * 0.82, skewZ * 0.82,
  ];
  const cIdx: number[] = [
    // Bottom cleavage fan
    0, 1, 2,
    0, 2, 3,
    // Mid channel walls (f1->f2 and f2->f3)
    1, 4, 5,
    1, 5, 2,
    2, 5, 6,
    2, 6, 3,
    // Top cleavage fan
    7, 5, 4,
    7, 6, 5,
  ];
  const coreFaceGeo = pnFinalizeGeo(cPos, cIdx);

  // Razor HDR leading crystal edge fin along facet 0
  const fPos: number[] = [];
  const fIdx: number[] = [];
  const leadX = Math.cos(angs[0]) * (radius * 1.24) + skewX * 0.16;
  const leadZ = Math.sin(angs[0]) * (radius * 1.24) + skewZ * 0.16;
  pnPushBeveledStrut(
    fPos,
    fIdx,
    -skewX * 0.62, -botLen * 0.82, -skewZ * 0.62,
    leadX, yHi * 0.35, leadZ,
    0.0048,
    0.0044,
  );
  pnPushBeveledStrut(
    fPos,
    fIdx,
    leadX, yHi * 0.35, leadZ,
    skewX * 0.92, topLen * 0.92, skewZ * 0.92,
    0.0046,
    0.0042,
  );
  const edgeFinGeo = pnFinalizeGeo(fPos, fIdx);

  return { bodyGeo, coreFaceGeo, edgeFinGeo };
}

// ============================================================================
// Archetype 3: `posture_gold_orb`
// ============================================================================

function buildPostureGoldOrbSlot(ctx: AwakeningOrbBuildCtx): void {
  const { floorSigil, orbBody, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts } = ctx;

  // --- A. Grounded Floor Sigil (y = 0.008..0.025, strictly disjoint concentric bands) ---
  const floorShadow = new THREE.Mesh(
    trackGeo(pnBuildFacetedFloorDiscGeo(0.290, 0.008, 0.004, 8)),
    darkCoreMat,
  );
  floorShadow.name = 'pn_posture_floor_shadow';
  floorSigil.add(floorShadow);

  const floorGoldGroup = new THREE.Group();
  floorGoldGroup.name = 'pn_posture_floor_gold_group';
  const floorGoldRing = new THREE.Mesh(
    trackGeo(
      buildOrbFloorRingXZGeo(0.282, 0.332, 0.015, 0.009, 8, {
        crestFreq: 4,
        crestAmp: 0.045,
        ridgeBias: 0.48,
        shade: { baseHex: 0x8a6322, rimHex: 0xffd878, metallicSpec: 0.78 },
      }),
    ),
    shadedMat,
  );
  floorGoldRing.name = 'pn_posture_floor_gold_ring';
  floorGoldGroup.add(floorGoldRing);

  const floorTicks = new THREE.Mesh(
    trackGeo(
      pnBuildFloorCompassTicksGeo(0.322, 0.376, 0.0155, 0.0085, 4, {
        baseHex: 0x9c7228,
        rimHex: 0xffe286,
        metallicSpec: 0.82,
      }),
    ),
    shadedMat,
  );
  floorTicks.name = 'pn_posture_floor_ticks';
  floorGoldGroup.add(floorTicks);
  floorSigil.add(floorGoldGroup);
  parts.pnFloorGold = floorGoldGroup;

  const floorPulseRing = new THREE.Mesh(
    trackGeo(buildOrbFloorRingXZGeo(0.186, 0.212, 0.016, 0.006, 8, { ridgeBias: 0.50 })),
    primaryMat,
  );
  floorPulseRing.name = 'pn_posture_floor_pulse';
  floorSigil.add(floorPulseRing);
  parts.pnFloorPulse = floorPulseRing;

  const floorOuterTrace = new THREE.Mesh(
    trackGeo(buildOrbFloorRingXZGeo(0.398, 0.416, 0.016, 0.005, 16, { ridgeBias: 0.50 })),
    secondaryMat,
  );
  floorOuterTrace.name = 'pn_posture_floor_outer_trace';
  floorSigil.add(floorOuterTrace);
  parts.pnFloorOuterTrace = floorOuterTrace;

  // --- B. Interlocking Antique-Gold & Obsidian Octahedron Relic (Shell 1: maxR <= 0.186 eq / <= 0.199 3D) ---
  const coreGroup = new THREE.Group();
  coreGroup.name = 'pn_posture_core_group';
  orbBody.add(coreGroup);
  parts.pnCoreGroup = coreGroup;

  const obsidianCore = new THREE.Mesh(
    trackGeo(buildOrbCrystalGeo(0.142, 0.180, 0.180, 4, { girdleHalfH: 0.036 })),
    darkCoreMat,
  );
  obsidianCore.name = 'pn_posture_obsidian_core';
  coreGroup.add(obsidianCore);

  const cornerChevrons = new THREE.Mesh(trackGeo(pnBuildOctaChevronArmorGeo()), shadedMat);
  cornerChevrons.name = 'pn_posture_corner_chevrons';
  coreGroup.add(cornerChevrons);

  // Interlocking rotated (45 deg) antique-gold faceted cage octahedron + HDR riposte seams
  const cageGroup = new THREE.Group();
  cageGroup.name = 'pn_posture_cage_group';
  cageGroup.rotation.y = Math.PI * 0.25;
  coreGroup.add(cageGroup);
  parts.pnCageGroup = cageGroup;

  const goldCage = new THREE.Mesh(
    trackGeo(pnBuildOctaCageFrameGeo(0.162, 0.180, 0.0115)),
    shadedMat,
  );
  goldCage.name = 'pn_posture_gold_cage';
  cageGroup.add(goldCage);

  const cageGirdle = new THREE.Mesh(
    trackGeo(
      buildOrbBevelRingGeo(0.148, 0.167, 0.010, 8, {
        ridgeBias: 0.50,
        shade: { baseHex: 0x845e20, rimHex: 0xffdc7c, metallicSpec: 0.80 },
      }),
    ),
    shadedMat,
  );
  cageGirdle.name = 'pn_posture_cage_girdle';
  cageGirdle.rotation.x = Math.PI * 0.5;
  cageGroup.add(cageGirdle);

  const seamGroup = new THREE.Group();
  seamGroup.name = 'pn_posture_seam_group';
  cageGroup.add(seamGroup);
  parts.pnSeamGroup = seamGroup;

  const meridianSeams = new THREE.Mesh(
    trackGeo(pnBuildOctaSeamVeinsGeo(0.153, 0.176, 0.0052)),
    primaryMat,
  );
  meridianSeams.name = 'pn_posture_meridian_seams';
  seamGroup.add(meridianSeams);

  const eqSeamBand = new THREE.Mesh(
    trackGeo(buildOrbBevelRingGeo(0.145, 0.156, 0.0052, 4, { ridgeBias: 0.50 })),
    secondaryMat,
  );
  eqSeamBand.name = 'pn_posture_eq_seam_band';
  eqSeamBand.rotation.x = Math.PI * 0.5;
  eqSeamBand.rotation.z = Math.PI * 0.25;
  seamGroup.add(eqSeamBand);

  // --- C. Twin Counter-Tilted Beveled Compass Rings (+34 deg & -34 deg) ---
  // Shell 3: Outer counter-tilted compass ring (+34 deg, inner >= 0.272, ring 0.288..0.330)
  const outerGimbal = new THREE.Group();
  outerGimbal.name = 'pn_posture_outer_gimbal';
  outerGimbal.rotation.order = 'YXZ';
  outerGimbal.rotation.z = PN_COMPASS_TILT;
  orbBody.add(outerGimbal);
  parts.pnOuterGimbal = outerGimbal;

  const outerSpin = new THREE.Group();
  outerSpin.name = 'pn_posture_outer_spin';
  outerGimbal.add(outerSpin);
  parts.pnOuterSpin = outerSpin;

  const outerBevelRing = new THREE.Mesh(
    trackGeo(
      buildOrbBevelRingGeo(0.288, 0.330, 0.018, 24, {
        crestFreq: 4,
        crestAmp: 0.024,
        ridgeBias: 0.50,
        shade: { baseHex: 0x6b4b1e, rimHex: 0xf6ca64, metallicSpec: 0.78 },
      }),
    ),
    shadedMat,
  );
  outerBevelRing.name = 'pn_posture_outer_bevel_ring';
  outerBevelRing.rotation.x = Math.PI * 0.5;
  outerSpin.add(outerBevelRing);

  const outerHdrLip = new THREE.Mesh(
    trackGeo(buildOrbBevelRingGeo(0.278, 0.289, 0.0065, 24, { ridgeBias: 0.50 })),
    primaryMat,
  );
  outerHdrLip.name = 'pn_posture_outer_hdr_lip';
  outerHdrLip.rotation.x = Math.PI * 0.5;
  outerSpin.add(outerHdrLip);

  const outerTeeth = new THREE.Mesh(
    trackGeo(
      pnBuildCompassTeethGeo(0.324, 0.356, 0.014, 0.010, {
        baseHex: 0x9c7228,
        rimHex: 0xffe48c,
        metallicSpec: 0.84,
      }),
    ),
    shadedMat,
  );
  outerTeeth.name = 'pn_posture_outer_teeth';
  outerSpin.add(outerTeeth);

  const outerInnerDarts = new THREE.Mesh(
    trackGeo(pnBuildCompassTeethGeo(0.282, 0.272, 0.008, 0.005)),
    secondaryMat,
  );
  outerInnerDarts.name = 'pn_posture_outer_inner_darts';
  outerSpin.add(outerInnerDarts);

  // Shell 2: Inner counter-tilted compass ring (-34 deg, lip 0.208..0.216, ring 0.215..0.244, teeth <= 0.256)
  const innerGimbal = new THREE.Group();
  innerGimbal.name = 'pn_posture_inner_gimbal';
  innerGimbal.rotation.order = 'YXZ';
  innerGimbal.rotation.z = -PN_COMPASS_TILT;
  orbBody.add(innerGimbal);
  parts.pnInnerGimbal = innerGimbal;

  const innerSpin = new THREE.Group();
  innerSpin.name = 'pn_posture_inner_spin';
  innerGimbal.add(innerSpin);
  parts.pnInnerSpin = innerSpin;

  const innerBevelRing = new THREE.Mesh(
    trackGeo(
      buildOrbBevelRingGeo(0.215, 0.244, 0.014, 24, {
        crestFreq: 4,
        crestAmp: 0.020,
        ridgeBias: 0.52,
        shade: { baseHex: 0x8f6626, rimHex: 0xffe48c, metallicSpec: 0.82 },
      }),
    ),
    shadedMat,
  );
  innerBevelRing.name = 'pn_posture_inner_bevel_ring';
  innerBevelRing.rotation.x = Math.PI * 0.5;
  innerSpin.add(innerBevelRing);

  const innerHdrLip = new THREE.Mesh(
    trackGeo(buildOrbBevelRingGeo(0.208, 0.216, 0.0055, 24, { ridgeBias: 0.50 })),
    secondaryMat,
  );
  innerHdrLip.name = 'pn_posture_inner_hdr_lip';
  innerHdrLip.rotation.x = Math.PI * 0.5;
  innerSpin.add(innerHdrLip);

  const innerTeeth = new THREE.Mesh(
    trackGeo(
      pnBuildCompassTeethGeo(0.240, 0.256, 0.011, 0.008, {
        baseHex: 0x7a5620,
        rimHex: 0xffda78,
        metallicSpec: 0.80,
      }),
    ),
    shadedMat,
  );
  innerTeeth.name = 'pn_posture_inner_teeth';
  innerSpin.add(innerTeeth);

  const innerHdrNotches = new THREE.Mesh(
    trackGeo(pnBuildCompassTeethGeo(0.240, 0.252, 0.006, 0.0045)),
    primaryMat,
  );
  innerHdrNotches.name = 'pn_posture_inner_hdr_notches';
  innerHdrNotches.rotation.y = Math.PI * 0.25;
  innerSpin.add(innerHdrNotches);
}

function animatePostureGoldOrb(slot: AwakeningOrbSlot, t: number): void {
  const prox = clamp(slot.proximity, 0, 1);
  const spin = slot.spinPhase;
  const ph = slot.phaseOffset;

  // Anticipation -> explosive snap -> crisp weighted decay beat (accelerates smoothly with proximity)
  const rawBeat = slot.spinPhase * 0.44 + t * 0.34 + ph * 0.31;
  const u = rawBeat - Math.floor(rawBeat);
  let anticipation = 0;
  let snap = 0;
  if (u < 0.14) {
    anticipation = Math.sin((u / 0.14) * Math.PI);
  } else if (u < 0.26) {
    snap = Math.pow(smoothstep(0.14, 0.26, u), 0.52);
  } else {
    snap = Math.pow(clamp(1 - (u - 0.26) / 0.74, 0, 1), 2.7);
  }

  // Core & interlocking 45-deg antique-gold cage articulation
  const coreGroup = slot.parts.pnCoreGroup;
  if (coreGroup) {
    coreGroup.rotation.y = spin * 0.68;
    coreGroup.rotation.x = Math.sin(t * 1.6 + ph) * 0.065;
    coreGroup.rotation.z = Math.cos(t * 1.4 + ph) * 0.065;
  }

  const cageGroup = slot.parts.pnCageGroup;
  if (cageGroup) {
    cageGroup.rotation.y =
      Math.PI * 0.25 + snap * lerp(0.11, 0.22, prox) - anticipation * 0.045;
    const cageScale = 1 + snap * lerp(0.030, 0.055, prox) - anticipation * 0.018;
    cageGroup.scale.setScalar(cageScale);
  }

  const seamGroup = slot.parts.pnSeamGroup;
  if (seamGroup) {
    seamGroup.scale.setScalar(1 + snap * lerp(0.018, 0.036, prox));
  }

  // Twin counter-tilted beveled compass rings (+34 deg / -34 deg)
  const tiltBreath = Math.sin(t * 1.85 + ph) * 0.045;
  const outerGimbal = slot.parts.pnOuterGimbal;
  const outerSpin = slot.parts.pnOuterSpin;
  if (outerGimbal && outerSpin) {
    outerGimbal.rotation.y = spin * 0.24;
    outerGimbal.rotation.z = PN_COMPASS_TILT + tiltBreath;
    outerGimbal.rotation.x = Math.cos(t * 1.35 + ph) * 0.035;
    const oScale = 1 + snap * lerp(0.026, 0.048, prox) - anticipation * 0.012;
    outerGimbal.scale.setScalar(oScale);
    outerSpin.rotation.y = spin * 1.18 + snap * lerp(0.12, 0.24, prox);
  }

  const innerGimbal = slot.parts.pnInnerGimbal;
  const innerSpin = slot.parts.pnInnerSpin;
  if (innerGimbal && innerSpin) {
    innerGimbal.rotation.y = -spin * 0.32;
    innerGimbal.rotation.z = -PN_COMPASS_TILT - tiltBreath;
    innerGimbal.rotation.x = -Math.cos(t * 1.35 + ph) * 0.035;
    const iScale = 1 + snap * lerp(0.026, 0.045, prox) - anticipation * 0.014;
    innerGimbal.scale.setScalar(iScale);
    innerSpin.rotation.y = -spin * 1.68 - snap * lerp(0.16, 0.30, prox);
  }

  // Grounded floor sigil rotation & radial riposte pulse (Y scale fixed at 1 so minY >= 0.008)
  const floorGold = slot.parts.pnFloorGold;
  if (floorGold) {
    floorGold.rotation.y = -spin * 0.28;
  }
  const floorPulse = slot.parts.pnFloorPulse;
  if (floorPulse) {
    floorPulse.rotation.y = spin * 0.44;
    const fp = 1 + snap * lerp(0.040, 0.095, prox) + prox * 0.04;
    floorPulse.scale.set(fp, 1, fp);
  }
  const floorOuter = slot.parts.pnFloorOuterTrace;
  if (floorOuter) {
    floorOuter.rotation.y = -spin * 0.56;
    const fo = 1 + snap * lerp(0.030, 0.075, prox) + prox * 0.04;
    floorOuter.scale.set(fo, 1, fo);
  }

  // Strictly clamped HDR riposte snap-pulse (<= AWAKENING_ORB_MAX_HDR = 1.80)
  const priGain = lerp(0.68, 0.88, prox) + snap * lerp(0.20, 0.15, prox);
  const secGain = lerp(0.62, 0.84, prox) + snap * lerp(0.25, 0.19, prox);
  setOrbHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priGain,
    slot.primaryRgb[1] * priGain,
    slot.primaryRgb[2] * priGain,
    AWAKENING_ORB_MAX_HDR,
  );
  setOrbHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secGain,
    slot.secondaryRgb[1] * secGain,
    slot.secondaryRgb[2] * secGain,
    AWAKENING_ORB_MAX_HDR,
  );
  slot.primaryMat.opacity = clamp(lerp(0.84, 0.95, prox) + snap * 0.04, 0.72, 0.98);
  slot.secondaryMat.opacity = clamp(lerp(0.76, 0.91, prox) + snap * 0.06, 0.68, 0.96);
}

// ============================================================================
// Archetype 4: `nightlord_soul_shard`
// ============================================================================

function buildNightlordSoulShardSlot(ctx: AwakeningOrbBuildCtx): void {
  const {
    floorSigil,
    orbBody,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    trackGeo,
    parts,
    partLists,
  } = ctx;

  // --- A. Grounded Floor Sigil (y = 0.008..0.025, strictly disjoint concentric bands) ---
  const voidDisc = new THREE.Mesh(
    trackGeo(pnBuildFacetedFloorDiscGeo(0.245, 0.008, 0.0035, 7)),
    darkCoreMat,
  );
  voidDisc.name = 'pn_nightlord_floor_disc';
  floorSigil.add(voidDisc);

  const voidOuterShadow = new THREE.Mesh(
    trackGeo(
      buildOrbFloorRingXZGeo(0.248, 0.375, 0.008, 0.0035, 14, {
        crestFreq: 7,
        crestAmp: 0.055,
        ridgeBias: 0.45,
      }),
    ),
    darkCoreMat,
  );
  voidOuterShadow.name = 'pn_nightlord_floor_outer_shadow';
  floorSigil.add(voidOuterShadow);

  const floorAmethystSigil = new THREE.Mesh(
    trackGeo(
      buildOrbFloorRingXZGeo(0.278, 0.334, 0.015, 0.010, 21, {
        crestFreq: 7,
        crestAmp: 0.075,
        ridgeBias: 0.46,
        shade: { baseHex: 0x26183f, rimHex: 0xb67ef8, metallicSpec: 0.74 },
      }),
    ),
    shadedMat,
  );
  floorAmethystSigil.name = 'pn_nightlord_floor_amethyst';
  floorSigil.add(floorAmethystSigil);
  parts.pnVoidFloorSigil = floorAmethystSigil;

  const floorVioletTrace = new THREE.Mesh(
    trackGeo(
      buildOrbFloorRingXZGeo(0.186, 0.208, 0.016, 0.006, 21, {
        crestFreq: 7,
        crestAmp: 0.060,
        ridgeBias: 0.50,
      }),
    ),
    primaryMat,
  );
  floorVioletTrace.name = 'pn_nightlord_floor_violet';
  floorSigil.add(floorVioletTrace);
  parts.pnVoidFloorViolet = floorVioletTrace;

  const floorCyanArcs = new THREE.Mesh(
    trackGeo(pnBuildFloorArcTracesGeo(0.394, 0.418, 0.016, 0.005, 3, 1.18)),
    secondaryMat,
  );
  floorCyanArcs.name = 'pn_nightlord_floor_cyan';
  floorSigil.add(floorCyanArcs);
  parts.pnVoidFloorCyan = floorCyanArcs;

  // --- B. Sundered Jagged Amethyst-Obsidian Crystal Fragment (y = -0.28..+0.32) ---
  const shardGroup = new THREE.Group();
  shardGroup.name = 'pn_nightlord_shard_group';
  orbBody.add(shardGroup);
  parts.pnShardGroup = shardGroup;

  const monolith = new THREE.Mesh(trackGeo(pnBuildSunderedShardGeo()), shadedMat);
  monolith.name = 'pn_nightlord_monolith';
  shardGroup.add(monolith);

  const fractureFace = new THREE.Mesh(trackGeo(pnBuildFractureFaceGeo()), darkCoreMat);
  fractureFace.name = 'pn_nightlord_fracture_face';
  shardGroup.add(fractureFace);

  const veinsGroup = new THREE.Group();
  veinsGroup.name = 'pn_nightlord_veins_group';
  shardGroup.add(veinsGroup);
  parts.pnShardVeins = veinsGroup;

  // Royal-violet primary cleavage veins seated strictly flush (+0.002m) along exact monolith mesh edges
  const violetPaths: [number, number, number][][] = [
    [
      pnShardSurfacePoint(0, 1, 0.002),
      pnShardSurfacePoint(1, 2, 0.0025),
      pnShardSurfacePoint(2, 2, 0.0025),
      pnShardSurfacePoint(3, 3, 0.002),
      pnShardSurfacePoint(4, 3, 0.002),
    ],
    [
      pnShardSurfacePoint(0, 4, 0.002),
      pnShardSurfacePoint(1, 4, 0.002),
      pnShardSurfacePoint(2, 5, 0.002),
      pnShardSurfacePoint(3, 5, 0.002),
      pnShardSurfacePoint(4, 5, 0.002),
    ],
  ];
  const violetVeins = new THREE.Mesh(
    trackGeo(pnBuildShardCrackVeinsGeo(violetPaths, 0.0038, 0.0024)),
    primaryMat,
  );
  violetVeins.name = 'pn_nightlord_violet_veins';
  veinsGroup.add(violetVeins);

  // Cyan starlight capillary fracture veins seated strictly flush (+0.002m) along exact monolith mesh edges
  const cyanPaths: [number, number, number][][] = [
    [
      pnShardSurfacePoint(0, 0, 0.002),
      pnShardSurfacePoint(1, 0, 0.002),
      pnShardSurfacePoint(2, 1, 0.002),
      pnShardSurfacePoint(3, 1, 0.002),
      pnShardSurfacePoint(4, 1, 0.002),
    ],
    [
      pnShardSurfacePoint(0, 5, 0.002),
      pnShardSurfacePoint(1, 6, 0.002),
      pnShardSurfacePoint(2, 6, 0.002),
      pnShardSurfacePoint(3, 0, 0.002),
      pnShardSurfacePoint(4, 0, 0.002),
    ],
  ];
  const cyanVeins = new THREE.Mesh(
    trackGeo(pnBuildShardCrackVeinsGeo(cyanPaths, 0.0034, 0.0022)),
    secondaryMat,
  );
  cyanVeins.name = 'pn_nightlord_cyan_veins';
  veinsGroup.add(cyanVeins);

  // --- C. 3 Tiny Fractured Eclipse Splinters (r = 0.24..0.38, harmonic 120-deg orbit) ---
  const splinters: THREE.Object3D[] = [];
  const splinterSpecs: readonly [number, number, number, number, number, boolean][] = [
    [0.068, 0.052, 0.028, 0.010, 0.006, true],
    [0.064, 0.048, 0.026, -0.009, 0.008, false],
    [0.060, 0.046, 0.024, 0.008, -0.009, true],
  ];

  for (let i = 0; i < 3; i++) {
    const [topLen, botLen, rad, sx, sz, usePrimaryFin] = splinterSpecs[i];
    const pivot = new THREE.Group();
    pivot.name = `pn_nightlord_splinter_${i}`;
    const built = pnBuildEclipseSplinterParts(topLen, botLen, rad, sx, sz);

    const bodyMesh = new THREE.Mesh(trackGeo(built.bodyGeo), shadedMat);
    bodyMesh.name = `pn_nightlord_splinter_body_${i}`;
    const faceMesh = new THREE.Mesh(trackGeo(built.coreFaceGeo), darkCoreMat);
    faceMesh.name = `pn_nightlord_splinter_face_${i}`;
    const finMesh = new THREE.Mesh(
      trackGeo(built.edgeFinGeo),
      usePrimaryFin ? primaryMat : secondaryMat,
    );
    finMesh.name = `pn_nightlord_splinter_fin_${i}`;
    pivot.add(bodyMesh, faceMesh, finMesh);
    orbBody.add(pivot);
    splinters.push(pivot);
  }
  partLists.pnEclipseSplinters = splinters;
}

function animateNightlordSoulShard(slot: AwakeningOrbSlot, t: number): void {
  const prox = clamp(slot.proximity, 0, 1);
  const spin = slot.spinPhase;
  const ph = slot.phaseOffset;

  // Dual-frequency void & starlight harmonic shimmer
  const voidWave = 0.5 + 0.5 * Math.sin(t * 2.55 + ph);
  const starWave =
    0.5 +
    0.5 *
      Math.sin(t * lerp(5.0, 12.8, prox) + ph * 2.1) *
      Math.cos(t * 3.6 - ph * 0.7);
  const resonance = clamp(voidWave * 0.62 + starWave * 0.38, 0, 1);

  // Main sundered obsidian-amethyst monolith (local tilt kept gentle so minY >= -0.30)
  const shardGroup = slot.parts.pnShardGroup;
  if (shardGroup) {
    shardGroup.rotation.y = spin * 0.72;
    shardGroup.rotation.x = Math.sin(t * 1.55 + ph) * lerp(0.075, 0.115, prox);
    shardGroup.rotation.z = Math.cos(t * 1.28 + ph) * lerp(0.065, 0.105, prox);
    const breath = 1 + Math.sin(t * 3.9 + ph) * 0.018 + prox * 0.022;
    shardGroup.scale.setScalar(breath);
  }

  const veinsGroup = slot.parts.pnShardVeins;
  if (veinsGroup) {
    veinsGroup.scale.setScalar(1);
  }

  // 3 fractured eclipse splinters in coherent harmonic same-direction 120-deg orbit
  const splinters = slot.partLists.pnEclipseSplinters;
  if (splinters) {
    const baseOrbit = spin * 1.48 + ph;
    for (let i = 0; i < splinters.length && i < 3; i++) {
      const sp = splinters[i];
      const harmonicOsc =
        Math.sin(t * PN_SPLINTER_OSC_RATE[i] + i * 2.094 + ph) * PN_SPLINTER_OSC_AMP[i];
      const angle = baseOrbit + i * (TAU / 3) + harmonicOsc;
      const r =
        lerp(PN_SPLINTER_BASE_R[i], PN_SPLINTER_TIGHT_R[i], prox) +
        Math.sin(t * 2.8 + i * 2.1 + ph) * 0.012;
      const yWave =
        Math.sin(angle + PN_SPLINTER_INC_PHASE[i]) *
        PN_SPLINTER_Y_AMP[i] *
        lerp(1.0, 0.68, prox);
      const yPos = clamp(PN_SPLINTER_Y_BIAS[i] + yWave, -0.16, 0.21);

      sp.position.set(Math.cos(angle) * r, yPos, Math.sin(angle) * r);
      sp.rotation.y = -angle + Math.PI * 0.5;
      sp.rotation.x = 0.32 + Math.sin(angle * 2.0 + i) * 0.34;
      sp.rotation.z = spin * PN_SPLINTER_SPIN_DIR[i] * 1.50;
      const spScale = 1.42 + prox * 0.14 + starWave * 0.05;
      sp.scale.setScalar(spScale);
    }
  }

  // Grounded void floor sigil & starlight traces (Y scale fixed at 1 so minY >= 0.008)
  const floorSigilMesh = slot.parts.pnVoidFloorSigil;
  if (floorSigilMesh) {
    floorSigilMesh.rotation.y = -spin * 0.30;
  }
  const floorViolet = slot.parts.pnVoidFloorViolet;
  if (floorViolet) {
    floorViolet.rotation.y = spin * 0.56;
    const fv = 1 + resonance * 0.045 + prox * 0.055;
    floorViolet.scale.set(fv, 1, fv);
  }
  const floorCyan = slot.parts.pnVoidFloorCyan;
  if (floorCyan) {
    floorCyan.rotation.y = spin * 0.96;
    const fc = lerp(1.02, 0.97, prox) + starWave * 0.025;
    floorCyan.scale.set(fc, 1, fc);
  }

  // Strictly clamped HDR royal-violet & cyan starlight veins (<= AWAKENING_ORB_MAX_HDR = 1.80)
  const priGain = lerp(0.68, 0.90, prox) + voidWave * 0.11;
  const secGain = lerp(0.60, 0.88, prox) + starWave * 0.14;
  setOrbHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * priGain,
    slot.primaryRgb[1] * priGain,
    slot.primaryRgb[2] * priGain,
    AWAKENING_ORB_MAX_HDR,
  );
  setOrbHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secGain,
    slot.secondaryRgb[1] * secGain,
    slot.secondaryRgb[2] * secGain,
    AWAKENING_ORB_MAX_HDR,
  );
  slot.primaryMat.opacity = clamp(lerp(0.82, 0.95, prox) + voidWave * 0.03, 0.72, 0.98);
  slot.secondaryMat.opacity = clamp(lerp(0.76, 0.93, prox) + starWave * 0.05, 0.68, 0.97);
}

// ============================================================================
// 4. Pooled Zero-Allocation AwakeningOrbsView Controller
// ============================================================================

export class AwakeningOrbsView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: AwakeningOrbSlot[] = [];
  private readonly slotsByKind: Record<AwakeningOrbKind, AwakeningOrbSlot[]> = {
    vitality_ember_orb: [],
    stamina_gale_orb: [],
    posture_gold_orb: [],
    nightlord_soul_shard: [],
  };
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private elapsed = 0;
  private hasHeroPos = false;
  private heroX = 0;
  private heroY = 1.0;
  private heroZ = 0;
  private pickupRange = DEFAULT_PICKUP_RANGE;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'awakeningOrbsView';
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
      transparent: false,
      opacity: 1.0,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));

    let nextId = 0;
    for (let k = 0; k < AWAKENING_ORB_KINDS.length; k++) {
      const kind = AWAKENING_ORB_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? AWAKENING_ORB_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `awakening_orb_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const floorSigil = new THREE.Group();
        floorSigil.name = `orb_floorSigil_${kind}_${s}`;
        root.add(floorSigil);

        const orbBody = new THREE.Group();
        orbBody.name = `orb_body_${kind}_${s}`;
        orbBody.position.set(0, spec.hoverHeight, 0);
        root.add(orbBody);

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));
        setOrbHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.90,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));
        setOrbHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.95,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: AwakeningOrbBuildCtx = {
          kind,
          spec,
          root,
          floorSigil,
          orbBody,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'vitality_ember_orb': buildVitalityEmberOrbSlot(ctx); break;
          case 'stamina_gale_orb': buildStaminaGaleOrbSlot(ctx); break;
          case 'posture_gold_orb': buildPostureGoldOrbSlot(ctx); break;
          case 'nightlord_soul_shard': buildNightlordSoulShardSlot(ctx); break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: AwakeningOrbSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          floorSigil,
          orbBody,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          parts,
          partLists,
          active: false,
          entryKey: null,
          syncStamp: 0,
          spawnOrder: 0,
          scale: 1,
          explicitProximity: -1,
          proximity: 0,
          spinPhase: (nextId * 1.17) % TAU,
          phaseOffset: (nextId * 1.618) % TAU,
          hasPullTarget: false,
          pullTargetX: 0,
          pullTargetY: 1,
          pullTargetZ: 0,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  /** Sets the hero world position used for automatic proximity spin-up and magnetic pull. */
  setHeroPosition(x: number, y: number, z: number, pickupRange = DEFAULT_PICKUP_RANGE): void {
    this.hasHeroPos = true;
    this.heroX = x;
    this.heroY = y;
    this.heroZ = z;
    this.pickupRange = clamp(pickupRange, 0.8, 12.0);
  }

  /** Disables automatic hero proximity tracking (entries with explicit `proximity` still react). */
  clearHeroPosition(): void {
    this.hasHeroPos = false;
  }

  private acquireSlot(kind: AwakeningOrbKind, entryKey: string | number): AwakeningOrbSlot | null {
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return null;
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].active && pool[i].entryKey === entryKey) return pool[i];
    }
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    let oldest = pool[0];
    for (let i = 1; i < pool.length; i++) {
      if (pool[i].spawnOrder < oldest.spawnOrder) oldest = pool[i];
    }
    return oldest;
  }

  private configureSlot(
    slot: AwakeningOrbSlot,
    entryKey: string | number,
    x: number,
    y: number,
    z: number,
    opts?: AwakeningOrbOpts,
  ): void {
    const spec = slot.spec;
    const isFresh = !slot.active || slot.entryKey !== entryKey;
    if (isFresh) {
      slot.spawnOrder = ++this.spawnCounter;
      slot.proximity = opts?.proximity !== undefined ? clamp(opts.proximity, 0, 1) : 0;
    }
    slot.active = true;
    slot.entryKey = entryKey;
    slot.scale = clamp(opts?.scale ?? 1.0, 0.4, 2.5);
    slot.explicitProximity = opts?.proximity !== undefined ? clamp(opts.proximity, 0, 1) : -1;

    if (
      opts?.pullTargetX !== undefined &&
      opts?.pullTargetY !== undefined &&
      opts?.pullTargetZ !== undefined
    ) {
      slot.hasPullTarget = true;
      slot.pullTargetX = opts.pullTargetX;
      slot.pullTargetY = opts.pullTargetY;
      slot.pullTargetZ = opts.pullTargetZ;
    } else {
      slot.hasPullTarget = false;
    }

    const pRgb = resolveOrbColor(opts?.colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (opts?.colorHex !== undefined && Number.isFinite(opts.colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.85 + 0.15, 0, AWAKENING_ORB_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.85 + 0.15, 0, AWAKENING_ORB_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.85 + 0.15, 0, AWAKENING_ORB_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }

    slot.root.position.set(x, y, z);
    slot.root.scale.setScalar(slot.scale);
    slot.root.visible = true;
  }

  /**
   * Places or updates a single pooled awakening orb keyed by `id` at floor anchor `(x, y, z)`.
   * Returns the internal slot id (or -1 if disposed). Zero per-frame allocations.
   */
  setOrb(
    id: string | number,
    kind: AwakeningOrbKind,
    x: number,
    y: number,
    z: number,
    opts?: AwakeningOrbOpts,
  ): number {
    if (this.disposed) return -1;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && s.entryKey === id && s.kind !== kind) {
        s.active = false;
        s.entryKey = null;
        s.root.visible = false;
      }
    }
    const slot = this.acquireSlot(kind, id);
    if (!slot) return -1;
    this.configureSlot(slot, id, x, y, z, opts);
    this.stepSlot(slot, 0, this.elapsed);
    return slot.id;
  }

  /**
   * Zero-allocation frame sync of all active awakening orbs & resonance shards.
   * Any previously active orb omitted from `entries` is cleanly hidden and returned to the pool.
   */
  syncOrbs(
    entries: readonly AwakeningOrbEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (s.active && s.entryKey === entry.id && s.kind !== entry.kind) {
          s.active = false;
          s.entryKey = null;
          s.root.visible = false;
        }
      }
      const slot = this.acquireSlot(entry.kind, entry.id);
      if (!slot) continue;
      this.configureSlot(slot, entry.id, entry.x, entry.y, entry.z, {
        scale: entry.scale,
        proximity: entry.proximity,
        pullTargetX: entry.pullTargetX,
        pullTargetY: entry.pullTargetY,
        pullTargetZ: entry.pullTargetZ,
        colorHex: entry.colorHex,
      });
      slot.syncStamp = stamp;
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active && slot.syncStamp !== stamp) {
        slot.active = false;
        slot.entryKey = null;
        slot.root.visible = false;
      }
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active) this.stepSlot(slot, step, this.elapsed);
    }
  }

  private stepSlot(slot: AwakeningOrbSlot, dt: number, t: number): void {
    // 1. Compute proximity resonance in [0..1] + optional magnetic pull direction
    let targetProx = 0;
    let pullDx = 0;
    let pullDy = 0;
    let pullDz = 0;

    if (slot.hasPullTarget) {
      pullDx = slot.pullTargetX - slot.root.position.x;
      pullDy = slot.pullTargetY - (slot.root.position.y + slot.spec.hoverHeight * slot.scale);
      pullDz = slot.pullTargetZ - slot.root.position.z;
    } else if (this.hasHeroPos) {
      pullDx = this.heroX - slot.root.position.x;
      pullDy = this.heroY - (slot.root.position.y + slot.spec.hoverHeight * slot.scale);
      pullDz = this.heroZ - slot.root.position.z;
    }

    if (slot.explicitProximity >= 0) {
      targetProx = slot.explicitProximity;
    } else if (slot.hasPullTarget || this.hasHeroPos) {
      const dist = Math.hypot(pullDx, pullDz);
      targetProx = 1 - smoothstep(0.45, this.pickupRange, dist);
    }

    const blend = dt > 0 ? clamp(dt * 8.5, 0, 1) : 1;
    slot.proximity = lerp(slot.proximity, targetProx, blend);

    // 2. Accumulate proximity-accelerated spin phase & compute floating hover + magnetic pull offset
    const spinRate = lerp(1.15, 4.25, slot.proximity);
    slot.spinPhase += dt * spinRate;

    const bobAmp = lerp(0.055, 0.025, slot.proximity);
    const bobY = Math.sin(t * 2.4 + slot.phaseOffset) * bobAmp;
    const proxLift = slot.proximity * 0.14;
    const shimmerVib = Math.sin(t * 26.0 + slot.phaseOffset * 3.0) * 0.014 * slot.proximity;

    let pullX = 0;
    let pullY = 0;
    let pullZ = 0;
    if ((slot.hasPullTarget || this.hasHeroPos) && slot.proximity > 0.01) {
      const len = Math.hypot(pullDx, pullDy, pullDz);
      if (len > 1e-4) {
        const pullMag = Math.min(len * 0.42, 0.46) * slot.proximity * slot.proximity;
        const inv = pullMag / (len * Math.max(0.4, slot.scale));
        pullX = pullDx * inv;
        pullY = clamp(pullDy * inv, -0.08, 0.24);
        pullZ = pullDz * inv;
      }
    }

    // Keep orbBody safely hovering >= spec.hoverHeight - 0.06 (ensuring orbBody minY >= 0.35m)
    const hoverY = Math.max(slot.spec.hoverHeight - 0.05, slot.spec.hoverHeight + bobY + proxLift + pullY);
    slot.orbBody.position.set(pullX + shimmerVib, hoverY, pullZ);
    slot.floorSigil.position.set(0, 0, 0);

    // 3. Dispatch archetype-specific sculpted animation
    switch (slot.kind) {
      case 'vitality_ember_orb': animateVitalityEmberOrb(slot, t); break;
      case 'stamina_gale_orb': animateStaminaGaleOrb(slot, t); break;
      case 'posture_gold_orb': animatePostureGoldOrb(slot, t); break;
      case 'nightlord_soul_shard': animateNightlordSoulShard(slot, t); break;
    }
  }

  /** Advances idle hover, proximity spin-up, magnetic pull, and harmonic shimmer with zero allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active) this.stepSlot(slot, step, this.elapsed);
    }
  }

  /** Returns the current count of active awakening orbs. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active awakening orbs to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.entryKey = null;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the orbs group from the scene and frees all GPU resources. */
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
