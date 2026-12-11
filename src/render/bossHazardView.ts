// Pooled, Zero-Allocation Sculpted 3D Boss-Arena Hazard Telegraphs & Signature Elemental Attack VFX.
// Covers all 4 superboss / domain-boss hazard families across 3 choreographed lifecycle phases:
//   Telegraph Warning (0.00..0.65) -> Explosive Detonation (0.65..0.85) -> Lingering Dissipation (0.85..1.00)
//   1. `judgement_pillar` — Solar Orbital / Judgement Pillar (concentric counter-rotating beveled runic
//                           floor rings + rising dark-core fluted gold/crimson spire + upper crown ring)
//   2. `void_rift`        — Void Rift / Abyssal Gravity Well (jagged obsidian vertical spatial tear +
//                           swirling dark-core violet vortex rings + 8 orbiting fracture shards)
//   3. `lance_grid`       — Lance Wall / Cross-Grid Arcane Barrier (4 floating hexagonal crystal
//                           spear-stakes flanking taut dark-core + cyan/gold energy chord ribbons)
//   4. `seismic_slam`     — Seismic Slam Zone / Magma Vortex Fissure (radially cracked stone/ember
//                           crater ring + 12 erupting beveled basalt/magma spikes + swirling ember ribbon)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (lofted spires, faceted rings, jagged spatial tears, crystal spears,
//     beveled basalt spikes, swept vortex ribbons)
//   - Strictly THREE.NormalBlending on every material (zero additive blowout)
//   - Strictly clamped HDR <= 1.80 across all phases & custom color overrides
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations (pre-allocated slot pool) and grounded floor contact (minY >= -0.08).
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

export type HazardKind =
  | 'judgement_pillar'
  | 'void_rift'
  | 'lance_grid'
  | 'seismic_slam';

export const HAZARD_KINDS: readonly HazardKind[] = [
  'judgement_pillar',
  'void_rift',
  'lance_grid',
  'seismic_slam',
];

export const HAZARD_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;

export interface HazardSpawnOpts {
  /** Arena footprint radius in world units (clamped 0.5..12). */
  radius?: number;
  /** World Y-axis orientation in radians. */
  yaw?: number;
  /** Full lifecycle duration in seconds (clamped 0.25..12). */
  duration?: number;
  /** Optional accent HDR tint override (packed sRGB hex 0xRRGGBB or RGB tuple, clamped <= 1.80). */
  color?: number | RGB;
}

interface HazardDefaultSpec {
  readonly radius: number;
  readonly duration: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
}

const HAZARD_DEFAULTS: Record<HazardKind, HazardDefaultSpec> = {
  judgement_pillar: {
    radius: 2.2,
    duration: 2.2,
    primaryHdr: [1.74, 1.18, 0.28],
    secondaryHdr: [1.72, 0.34, 0.26],
  },
  void_rift: {
    radius: 2.4,
    duration: 2.4,
    primaryHdr: [1.44, 0.38, 1.76],
    secondaryHdr: [1.70, 0.28, 1.18],
  },
  lance_grid: {
    radius: 2.6,
    duration: 2.0,
    primaryHdr: [0.38, 1.56, 1.78],
    secondaryHdr: [1.74, 1.24, 0.36],
  },
  seismic_slam: {
    radius: 2.5,
    duration: 2.3,
    primaryHdr: [1.76, 0.64, 0.16],
    secondaryHdr: [1.74, 1.18, 0.28],
  },
};

// ============================================================================
// 1. sRGB-to-Linear Vertex Decoding & Shared Sculpted Hazard Geometry Builders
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

/** Strictly clamps every HDR channel to <= HAZARD_MAX_HDR (1.80). */
function setHazardHDR(target: THREE.Color, r: number, g: number, b: number, maxVal = HAZARD_MAX_HDR): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, HAZARD_MAX_HDR));
}

function resolveColorOverride(color: number | RGB | undefined, fallback: RGB): [number, number, number] {
  if (color === undefined) {
    return [
      clamp(fallback[0], 0, HAZARD_MAX_HDR),
      clamp(fallback[1], 0, HAZARD_MAX_HDR),
      clamp(fallback[2], 0, HAZARD_MAX_HDR),
    ];
  }
  if (typeof color === 'number') {
    const lin = srgbHexToLinear(color);
    // Boost linear sRGB hex nicely into crisp clamped HDR accent range (<= 1.76)
    const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
    const scale = Math.min(1.74 / peak, 2.4);
    return [
      clamp(lin[0] * scale, 0, HAZARD_MAX_HDR),
      clamp(lin[1] * scale, 0, HAZARD_MAX_HDR),
      clamp(lin[2] * scale, 0, HAZARD_MAX_HDR),
    ];
  }
  return [
    clamp(color[0], 0, HAZARD_MAX_HDR),
    clamp(color[1], 0, HAZARD_MAX_HDR),
    clamp(color[2], 0, HAZARD_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeHazardSculptedGeo(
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
  const aoStrength = opts.aoStrength ?? 0.28;
  const rimPower = opts.rimPower ?? 1.85;
  const rimStrength = opts.rimStrength ?? 0.44;
  const metallicSpec = opts.metallicSpec ?? 0.30;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.34 + 0.74 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    const rimAmt = Math.pow(clamp(1 - Math.abs(ny * 0.45 + nz * 0.55), 0, 1), rimPower) * rimStrength
      + Math.max(0, ny) * 0.08;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.32 + base[0]), 0, 1.32);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.32 + base[1]), 0, 1.32);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.32 + base[2]), 0, 1.32);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading. */
function buildHazardLoftGeo(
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
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeHazardSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
}

/**
 * Builds a beveled horizontal floor sigil / shockwave ring lying in XZ with all vertices at y >= 0.
 * Optional radial modulation (`crestFreq`, `crestAmp`) produces crisp runic gear / jagged contours.
 */
function buildBeveledFloorRingGeo(
  innerR: number,
  outerR: number,
  crestY: number,
  sides = 24,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.48);
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const profile: readonly [number, number][] = [
    [innerR, 0.004],
    [midR, Math.max(0.01, crestY)],
    [outerR, crestY * 0.25],
    [midR, 0.0],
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
      const r = profile[p][0] * (p === 2 ? mod : lerp(1, mod, 0.55));
      const y = Math.max(0, profile[p][1]);
      pos.push(ca * r, y, sa * r);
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
    return bakeHazardSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Builds a beveled faceted rune chevron / shard lying in XZ at y >= 0, pointing outward along +X.
 */
function buildFloorRuneChevronGeo(
  length: number,
  width: number,
  height: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const hw = width * 0.5;
  const positions = [
    hl, 0.004, 0,          // 0: front tip (+X)
    -hl * 0.2, 0.004, hw,  // 1: right wing
    -hl, 0.004, hw * 0.45, // 2: right tail
    -hl * 0.45, 0.004, 0,  // 3: inner notch
    -hl, 0.004, -hw * 0.45,// 4: left tail
    -hl * 0.2, 0.004, -hw, // 5: left wing
    hl * 0.1, height, 0,   // 6: dorsal crest peak
  ];
  const indices = [
    6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0,
    3, 1, 0, 3, 2, 1, 3, 0, 5, 3, 5, 4,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeHazardSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.42,
    });
  }
  return geo;
}

/**
 * Builds a tapered helical vortex ribbon rising from y = yStart (>= 0) to y = yEnd,
 * sweeping `turns` revolutions with diamond cross-section so it reads crisply from every angle.
 */
function buildHelixVortexRibbonGeo(
  rBottom: number,
  rTop: number,
  yStart: number,
  yEnd: number,
  turns: number,
  bandHeight: number,
  bandThick: number,
  segs = 28,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * turns * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r = lerp(rBottom, rTop, u);
    const cy = Math.max(0.01, lerp(yStart, yEnd, u));
    const taper = Math.sin(u * Math.PI);
    const hh = Math.max(0.004, bandHeight * 0.5 * (0.18 + 0.82 * taper));
    const ht = Math.max(0.003, bandThick * 0.5 * (0.2 + 0.8 * taper));

    pos.push(
      ca * r, Math.max(0.005, cy + hh), sa * r,
      ca * (r + ht), cy, sa * (r + ht),
      ca * r, Math.max(0.005, cy - hh), sa * r,
      ca * Math.max(0.02, r - ht), cy, sa * Math.max(0.02, r - ht),
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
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
 * Evaluates the 3 canonical boss-hazard lifecycle weights for normalized lifetime u in [0..1]:
 * - Telegraph Warning:     0.00 <= u < 0.65
 * - Explosive Detonation:  0.65 <= u < 0.85
 * - Lingering Dissipation: 0.85 <= u <= 1.00
 */
function evalHazardPhase(u: number): {
  telegraph: number;
  detonate: number;
  detonateOvershoot: number;
  dissipate: number;
  visibility: number;
  phaseIndex: 0 | 1 | 2;
} {
  const c = clamp(u, 0, 1);
  if (c < 0.65) {
    const t = c / 0.65;
    return {
      telegraph: t,
      detonate: 0,
      detonateOvershoot: 0,
      dissipate: 0,
      visibility: lerp(0.24, 1, smoothstep(0, 0.12, t)),
      phaseIndex: 0,
    };
  }
  if (c < 0.85) {
    const d = (c - 0.65) / 0.20;
    return {
      telegraph: 1,
      detonate: easeOutExpo(d),
      detonateOvershoot: easeOutBack(d, 1.85),
      dissipate: 0,
      visibility: 1,
      phaseIndex: 1,
    };
  }
  const f = (c - 0.85) / 0.15;
  return {
    telegraph: 1,
    detonate: 1 - smoothstep(0, 1, f),
    detonateOvershoot: lerp(1.0, 0.25, smoothstep(0, 1, f)),
    dissipate: f,
    visibility: Math.pow(Math.max(0, 1 - f), 1.35),
    phaseIndex: 2,
  };
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface HazardSlot {
  readonly id: number;
  readonly kind: HazardKind;
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  age: number;
  duration: number;
  radius: number;
  yaw: number;
  spawnOrder: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface HazardBuildCtx {
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted Hazard Family Builders & Animators (Spliced from B12 Artisans)
// ============================================================================

// ============================================================================
// 3A. Judgement Pillar & Void Rift Hazard Builders & Animators (B12)
// ============================================================================

/**
 * Builds a crisp non-indexed fluted spire geometry from vertical (y, r) profile rings.
 * All vertices stay at y >= rings[0].y (ground-safe when rings[0].y >= 0).
 */
function prBuildFlutedSpireGeo(
  rings: readonly { readonly y: number; readonly r: number }[],
  sides: number,
  fluteCount: number,
  fluteDepth: number,
  twistRad = 0,
): THREE.BufferGeometry {
  const nRings = rings.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const yMin = nRings > 0 ? rings[0].y : 0;
  const yMax = nRings > 0 ? rings[nRings - 1].y : 1;
  const invSpan = yMax > yMin + 1e-4 ? 1 / (yMax - yMin) : 0;

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const yNorm = clamp((ring.y - yMin) * invSpan, 0, 1);
    const twist = twistRad * yNorm;
    for (let s = 0; s < sides; s++) {
      const frac = s / sides;
      const a = frac * TAU + twist;
      const flute = 1 + fluteDepth * Math.cos(frac * TAU * fluteCount);
      const rad = Math.max(0.008, ring.r * flute);
      positions.push(Math.cos(a) * rad, Math.max(0, ring.y), Math.sin(a) * rad);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn);
      indices.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (nRings > 0) {
    const botCenter = positions.length / 3;
    positions.push(0, Math.max(0, rings[0].y), 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(botCenter, s, sn);
    }
    const lastRow = (nRings - 1) * sides;
    const topCenter = positions.length / 3;
    positions.push(0, Math.max(0, rings[nRings - 1].y), 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(topCenter, lastRow + sn, lastRow + s);
    }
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
 * Builds a hollow 3D faceted serrated teardrop/diamond rim lying in XY around the spatial tear,
 * keeping the dark-core center unobstructed while catching crisp silhouette edges from all angles.
 */
function prBuildRiftSerratedRimGeo(
  yBot: number,
  yTop: number,
  maxRx: number,
  rimWidth: number,
  depthZ: number,
  segs = 28,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * TAU;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const yNorm = 0.5 + 0.5 * ct;
    const env = Math.pow(Math.max(0, Math.sin(yNorm * Math.PI)), 0.78);
    const jag = i % 2 === 0 ? 1.26 : 0.76;

    const ix = st * maxRx * env;
    const iy = Math.max(yBot + 0.04, lerp(yBot + 0.08, yTop - 0.08, yNorm));
    const ox = st * (maxRx * env + rimWidth * jag * (0.42 + 0.58 * env));
    const oy = Math.max(yBot, lerp(yBot, yTop, yNorm));
    const mx = lerp(ix, ox, 0.44);
    const my = lerp(iy, oy, 0.44);
    const mz = depthZ * (0.45 + 0.55 * env);

    positions.push(
      ix, iy, 0,
      mx, my, mz,
      ox, oy, 0,
      mx, my, -mz,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = ((i + 1) % segs) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds sweeping gothic obsidian-gold buttress rib rings rooted flush at y = 0.0..1.60. */
function prBuildButtressRibRings(): LoftRing[] {
  return [
    { y: 0.00, rx: 0.125, rz: 0.175, zOff: 0.88, frontCrest: 0.06, backCrest: 0.05, sideFlare: 0.25 },
    { y: 0.22, rx: 0.105, rz: 0.155, zOff: 0.82, frontCrest: 0.06, backCrest: 0.04, sideFlare: 0.20 },
    { y: 0.56, rx: 0.088, rz: 0.135, zOff: 0.72, frontCrest: 0.055, backCrest: 0.04, sideFlare: 0.16 },
    { y: 0.94, rx: 0.072, rz: 0.112, zOff: 0.60, frontCrest: 0.05, backCrest: 0.035, sideFlare: 0.12 },
    { y: 1.32, rx: 0.052, rz: 0.085, zOff: 0.49, frontCrest: 0.045, backCrest: 0.03, sideFlare: 0.08 },
    { y: 1.60, rx: 0.016, rz: 0.026, zOff: 0.41, frontCrest: 0.02, backCrest: 0.015, sideFlare: 0.0 },
  ];
}

/** Builds a jagged sculpted obsidian crescent jaw-frame for Void Rift (y = 0.02..3.14). */
function prBuildRiftJawRings(sideSign: 1 | -1): LoftRing[] {
  const s = sideSign;
  const asym = s > 0 ? 1.0 : 0.96;
  return [
    { y: 0.02, rx: 0.036, rz: 0.044, xOff: s * 0.06, frontCrest: 0.025, backCrest: 0.025, sideFlare: 0.22 },
    { y: 0.34, rx: 0.078, rz: 0.088, xOff: s * 0.19 * asym, frontCrest: 0.045, backCrest: 0.04, sideFlare: 0.28 },
    { y: 0.78, rx: 0.105, rz: 0.112, xOff: s * 0.34, frontCrest: 0.065, backCrest: 0.055, sideFlare: 0.32 },
    { y: 1.18, rx: 0.092, rz: 0.104, xOff: s * 0.29 * asym, frontCrest: 0.055, backCrest: 0.05, sideFlare: 0.26 },
    { y: 1.64, rx: 0.118, rz: 0.126, xOff: s * 0.44, frontCrest: 0.075, backCrest: 0.06, sideFlare: 0.36 },
    { y: 2.12, rx: 0.094, rz: 0.105, xOff: s * 0.33 * asym, frontCrest: 0.06, backCrest: 0.05, sideFlare: 0.28 },
    { y: 2.58, rx: 0.076, rz: 0.086, xOff: s * 0.24, frontCrest: 0.05, backCrest: 0.04, sideFlare: 0.24 },
    { y: 2.94, rx: 0.046, rz: 0.056, xOff: s * 0.12 * asym, frontCrest: 0.035, backCrest: 0.025, sideFlare: 0.18 },
    { y: 3.14, rx: 0.016, rz: 0.022, xOff: s * 0.05, frontCrest: 0.015, backCrest: 0.012, sideFlare: 0.0 },
  ];
}

/** Builds a sculpted jagged obsidian fracture shard crystal with linear vertex shading. */
function prBuildFractureShardGeo(seed: number): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(0.18, 0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const sx = 0.56 + (seed % 3) * 0.08;
  const sy = 1.42 + ((seed + 1) % 3) * 0.12;
  const sz = 0.44 + ((seed + 2) % 3) * 0.07;
  const shear = ((seed % 2 === 0 ? 1 : -1) * 0.16);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const topBoost = y > 0 ? 1.15 : 0.88;
    pos.setXYZ(
      i,
      x * sx + y * shear,
      y * sy * topBoost,
      z * sz + Math.abs(x) * 0.12,
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return bakeHazardSculptedGeo(geo, 0x171026, 0xb85cff, {
    aoStrength: 0.26,
    rimPower: 1.75,
    rimStrength: 0.52,
    metallicSpec: 0.52,
  });
}

// ----------------------------------------------------------------------------
// 1. Judgement Pillar (`judgement_pillar`)
// ----------------------------------------------------------------------------

function buildJudgementPillarSlot(ctx: HazardBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts } = ctx;

  // Deep crimson-obsidian dark-core tint
  setHazardHDR(darkCoreMat.color, 0.06, 0.02, 0.05, 0.2);

  // --- Concentric Outer Runic Floor Sigil Ring (unit radius R = 1.0, y >= 0.01) ---
  const sigilOuter = new THREE.Group();
  sigilOuter.name = 'sigilOuter';

  const outerBezelGeo = trackGeo(buildBeveledFloorRingGeo(0.77, 0.92, 0.082, 32, {
    crestFreq: 8,
    crestAmp: 0.045,
    shade: { baseHex: 0x1b1521, rimHex: 0xeba938, metallicSpec: 0.46 },
  }));
  const outerBezelMesh = new THREE.Mesh(outerBezelGeo, shadedMat);
  outerBezelMesh.position.y = 0.008;
  sigilOuter.add(outerBezelMesh);

  const outerGlowGeo = trackGeo(buildBeveledFloorRingGeo(0.86, 1.00, 0.062, 32, {
    crestFreq: 8,
    crestAmp: 0.055,
  }));
  const outerGlowMesh = new THREE.Mesh(outerGlowGeo, primaryMat);
  outerGlowMesh.position.y = 0.014;
  sigilOuter.add(outerGlowMesh);

  const outerChevBaseGeo = trackGeo(buildFloorRuneChevronGeo(0.24, 0.15, 0.052, {
    baseHex: 0x1d1624,
    rimHex: 0xf4b63e,
    metallicSpec: 0.48,
  }));
  const outerChevGlowGeo = trackGeo(buildFloorRuneChevronGeo(0.20, 0.095, 0.056));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const chevBase = new THREE.Mesh(outerChevBaseGeo, shadedMat);
    chevBase.position.set(ca * 0.78, 0.010, sa * 0.78);
    chevBase.rotation.y = Math.PI - a; // Points inward toward pillar center
    sigilOuter.add(chevBase);

    const chevGlow = new THREE.Mesh(outerChevGlowGeo, primaryMat);
    chevGlow.position.set(ca * 0.76, 0.018, sa * 0.76);
    chevGlow.rotation.y = Math.PI - a;
    sigilOuter.add(chevGlow);
  }
  root.add(sigilOuter);
  parts.sigilOuter = sigilOuter;

  // --- Counter-Rotating Inner Runic Floor Ring (r = 0.42..0.56, y >= 0.015) ---
  const sigilInner = new THREE.Group();
  sigilInner.name = 'sigilInner';

  const innerDarkGeo = trackGeo(buildBeveledFloorRingGeo(0.18, 0.43, 0.026, 24));
  const innerDarkMesh = new THREE.Mesh(innerDarkGeo, darkCoreMat);
  innerDarkMesh.position.y = 0.010;
  sigilInner.add(innerDarkMesh);

  const innerRingGeo = trackGeo(buildBeveledFloorRingGeo(0.42, 0.56, 0.054, 24, {
    crestFreq: 6,
    crestAmp: 0.062,
  }));
  const innerRingMesh = new THREE.Mesh(innerRingGeo, secondaryMat);
  innerRingMesh.position.y = 0.016;
  sigilInner.add(innerRingMesh);

  const innerSpikeGeo = trackGeo(buildFloorRuneChevronGeo(0.22, 0.11, 0.048));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const spike = new THREE.Mesh(innerSpikeGeo, secondaryMat);
    spike.position.set(Math.cos(a) * 0.58, 0.018, Math.sin(a) * 0.58);
    spike.rotation.y = -a; // Points outward radially
    sigilInner.add(spike);
  }
  root.add(sigilInner);
  parts.sigilInner = sigilInner;

  // --- Rising Dark-Core 12-Fluted Spire (`pillarCore`, y = 0.0..4.2) ---
  const pillarCoreGeo = trackGeo(prBuildFlutedSpireGeo(
    [
      { y: 0.00, r: 0.44 },
      { y: 0.28, r: 0.35 },
      { y: 1.15, r: 0.38 },
      { y: 2.38, r: 0.33 },
      { y: 3.48, r: 0.22 },
      { y: 4.20, r: 0.03 },
    ],
    24,
    12,
    0.16,
    0.0,
  ));
  const pillarCore = new THREE.Mesh(pillarCoreGeo, darkCoreMat);
  pillarCore.name = 'pillarCore';
  root.add(pillarCore);
  parts.pillarCore = pillarCore;

  // --- Interleaved 6-Blade Blazing Gold/Crimson Energy Ribs (`pillarVeil`) ---
  // Troughs recess inside dark-core spire while razor HDR fins protrude cleanly around the obelisk.
  const pillarVeil = new THREE.Group();
  pillarVeil.name = 'pillarVeil';

  const veilSpireGeo = trackGeo(prBuildFlutedSpireGeo(
    [
      { y: 0.00, r: 0.38 },
      { y: 0.34, r: 0.31 },
      { y: 1.25, r: 0.34 },
      { y: 2.55, r: 0.30 },
      { y: 3.65, r: 0.21 },
      { y: 4.32, r: 0.03 },
    ],
    24,
    6,
    0.36,
    0.42,
  ));
  const veilSpireMesh = new THREE.Mesh(veilSpireGeo, primaryMat);
  pillarVeil.add(veilSpireMesh);

  const veilSkirtGeo = trackGeo(prBuildFlutedSpireGeo(
    [
      { y: 0.01, r: 0.52 },
      { y: 0.38, r: 0.40 },
      { y: 1.05, r: 0.34 },
      { y: 1.95, r: 0.24 },
    ],
    18,
    6,
    0.32,
    -0.34,
  ));
  const veilSkirtMesh = new THREE.Mesh(veilSkirtGeo, secondaryMat);
  pillarVeil.add(veilSkirtMesh);

  root.add(pillarVeil);
  parts.pillarVeil = pillarVeil;

  // --- 4 Sculpted Obsidian-Gold Buttress Ribs (`pillarRibs`, y = 0.0..1.6) ---
  const pillarRibs = new THREE.Group();
  pillarRibs.name = 'pillarRibs';

  const ribGeo = trackGeo(buildHazardLoftGeo(
    prBuildButtressRibRings(),
    6,
    0x1c1522,
    0xf6b93b,
    { capTop: true, capBottom: true, aoStrength: 0.28, metallicSpec: 0.48 },
  ));
  const ribInlayGeo = trackGeo(buildHazardLoftGeo(
    [
      { y: 0.06, rx: 0.028, rz: 0.042, zOff: 0.74 },
      { y: 0.68, rx: 0.024, rz: 0.036, zOff: 0.61 },
      { y: 1.38, rx: 0.012, rz: 0.018, zOff: 0.44 },
    ],
    4,
    0xffc84a,
    0xff6633,
    { bakeColor: false },
  ));
  for (let i = 0; i < 4; i++) {
    const ribPivot = new THREE.Group();
    ribPivot.rotation.y = i * (Math.PI * 0.5) + Math.PI * 0.25;
    ribPivot.add(new THREE.Mesh(ribGeo, shadedMat));
    ribPivot.add(new THREE.Mesh(ribInlayGeo, primaryMat));
    pillarRibs.add(ribPivot);
  }
  root.add(pillarRibs);
  parts.pillarRibs = pillarRibs;

  // --- Rising Helical Vortex Ribbon (`vortexRibbon`) ---
  const vortexRibbon = new THREE.Group();
  vortexRibbon.name = 'vortexRibbon';

  const outerHelixGeo = trackGeo(buildHelixVortexRibbonGeo(0.84, 0.48, 0.08, 3.85, 2.25, 0.24, 0.054, 34));
  vortexRibbon.add(new THREE.Mesh(outerHelixGeo, secondaryMat));

  const innerHelixGeo = trackGeo(buildHelixVortexRibbonGeo(0.64, 0.34, 0.16, 3.55, 2.50, 0.16, 0.038, 30));
  const innerHelixMesh = new THREE.Mesh(innerHelixGeo, primaryMat);
  innerHelixMesh.rotation.y = Math.PI;
  vortexRibbon.add(innerHelixMesh);

  root.add(vortexRibbon);
  parts.vortexRibbon = vortexRibbon;

  // --- Upper Crown Ring (`crownRing`, hovering at y ~ 3.4..4.4) ---
  const crownRing = new THREE.Group();
  crownRing.name = 'crownRing';
  crownRing.position.y = 3.9;

  const crownBezelGeo = trackGeo(buildBeveledFloorRingGeo(0.62, 0.80, 0.14, 24, {
    crestFreq: 6,
    crestAmp: 0.05,
    shade: { baseHex: 0x1e1624, rimHex: 0xf6c246, metallicSpec: 0.52 },
  }));
  crownRing.add(new THREE.Mesh(crownBezelGeo, shadedMat));

  const crownInnerHaloGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.040, 8, 28));
  const crownInnerHalo = new THREE.Mesh(crownInnerHaloGeo, primaryMat);
  crownInnerHalo.rotation.x = Math.PI * 0.5;
  crownInnerHalo.position.y = 0.055;
  crownRing.add(crownInnerHalo);

  const crownUpperHaloGeo = trackGeo(new THREE.TorusGeometry(0.75, 0.026, 6, 24));
  const crownUpperHalo = new THREE.Mesh(crownUpperHaloGeo, secondaryMat);
  crownUpperHalo.rotation.x = Math.PI * 0.5;
  crownUpperHalo.position.y = 0.115;
  crownRing.add(crownUpperHalo);

  const hornBase = srgbHexToLinear(0x211828);
  const hornRim = srgbHexToLinear(0xf9c64a);
  const crownHornGeo = trackGeo(buildCurvedHornGeo(0.42, 0.072, 0.36, 0.14, 0.0, 7, 6, hornBase, hornRim));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const horn = new THREE.Mesh(crownHornGeo, shadedMat);
    horn.position.set(Math.cos(a) * 0.72, 0.06, Math.sin(a) * 0.72);
    horn.rotation.y = -a;
    horn.rotation.z = -0.26;
    crownRing.add(horn);
  }

  root.add(crownRing);
  parts.crownRing = crownRing;
}

function animateJudgementPillar(slot: HazardSlot, u: number, t: number): void {
  const ph = evalHazardPhase(u);
  const r = slot.radius;
  const v = ph.visibility;

  const sigilOuter = slot.parts.sigilOuter;
  const sigilInner = slot.parts.sigilInner;
  const pillarCore = slot.parts.pillarCore;
  const pillarVeil = slot.parts.pillarVeil;
  const pillarRibs = slot.parts.pillarRibs;
  const vortexRibbon = slot.parts.vortexRibbon;
  const crownRing = slot.parts.crownRing;

  const tel = ph.telegraph;
  const telEase = smoothstep(0, 1, tel);
  const dis = smoothstep(0, 1, ph.dissipate);
  const snap = Math.max(0, ph.detonateOvershoot);
  const detWave = Math.sin(clamp(ph.detonate, 0, 1) * Math.PI);

  // Continuous accelerating counter-rotation phase
  const spinDrive = tel * tel * 3.0 + (ph.phaseIndex >= 1 ? 1.8 : 0) * ph.detonate + dis * 1.1;
  const crownYScale = clamp(0.78 + r * 0.12, 0.78, 1.55);

  let coreXz = 0.18;
  let coreY = 0.45;
  let veilXz = 0.22;
  let veilY = 0.48;
  let ribXz = 0.94;
  let ribY = 0.32;
  let vortexXz = 0.84;
  let vortexY = 0.48;
  let crownScale = 0.82;
  let crownY = 4.35;
  let outerRingScale = 1.02;
  let innerRingScale = 1.00;

  let primaryGain = 0.72;
  let secondaryGain = 0.68;
  let hdrCap = 1.48;
  let primaryOp = 0.65;
  let secondaryOp = 0.58;
  let darkOp = 0.80;
  let shadedOp = 0.88;

  if (ph.phaseIndex === 0) {
    // Telegraph: tightening rings, laser-thin rising warning spire, descending charging crown
    const tremor = Math.sin(t * 42) * 0.015 * tel * tel;
    outerRingScale = lerp(1.05, 0.96, telEase);
    innerRingScale = lerp(1.06, 0.92, telEase);

    coreXz = lerp(0.14, 0.28, telEase) + tremor;
    coreY = lerp(0.35, 0.85, telEase);
    veilXz = lerp(0.18, 0.34, telEase) - tremor;
    veilY = lerp(0.38, 0.88, telEase);

    ribXz = lerp(0.96, 0.88, telEase);
    ribY = lerp(0.26, 0.74, telEase);

    vortexXz = lerp(0.88, 0.46, telEase);
    vortexY = lerp(0.42, 0.92, telEase);

    crownScale = lerp(0.88, 0.68, telEase);
    crownY = lerp(4.40, 3.52, telEase);

    primaryGain = lerp(0.60, 0.84, telEase);
    secondaryGain = lerp(0.56, 0.80, telEase);
    hdrCap = 1.48;
    primaryOp = v * lerp(0.55, 0.85, telEase);
    secondaryOp = v * lerp(0.48, 0.82, telEase);
    darkOp = v * lerp(0.72, 0.92, telEase);
    shadedOp = v * lerp(0.78, 0.98, telEase);
  } else if (ph.phaseIndex === 1) {
    // Detonation: explosive overshoot snap — wide erupting spire, snapped-open crown, hot HDR flash
    outerRingScale = 0.96 + 0.10 * snap + 0.04 * detWave;
    innerRingScale = 0.92 + 0.16 * snap;

    coreXz = lerp(0.28, 0.56, snap);
    coreY = lerp(0.85, 1.16, snap);
    veilXz = lerp(0.32, 0.62, snap);
    veilY = lerp(0.88, 1.20, snap);

    ribXz = lerp(0.88, 1.00, snap);
    ribY = lerp(0.74, 1.12, snap);

    vortexXz = lerp(0.46, 0.86, snap);
    vortexY = lerp(0.92, 1.16, snap);

    crownScale = lerp(0.68, 1.12, snap);
    crownY = lerp(3.52, 4.05, snap);

    const flashBoost = 1.0 + 0.22 * detWave;
    primaryGain = 1.04 * flashBoost;
    secondaryGain = 1.02 * flashBoost;
    hdrCap = HAZARD_MAX_HDR;
    primaryOp = 0.96;
    secondaryOp = 0.92;
    darkOp = 0.96;
    shadedOp = 1.0;
  } else {
    // Dissipation: spire narrows & fades cleanly, crown rises & dissolves
    outerRingScale = lerp(1.06, 1.12, dis);
    innerRingScale = lerp(1.08, 0.86, dis);

    coreXz = lerp(0.56, 0.14, dis);
    coreY = lerp(1.14, 0.70, dis);
    veilXz = lerp(0.62, 0.18, dis);
    veilY = lerp(1.18, 0.76, dis);

    ribXz = lerp(1.00, 0.94, dis);
    ribY = lerp(1.10, 0.50, dis);

    vortexXz = lerp(0.86, 1.08, dis);
    vortexY = lerp(1.14, 0.86, dis);

    crownScale = lerp(1.12, 1.32, dis);
    crownY = lerp(4.05, 4.78, dis);

    primaryGain = lerp(1.0, 0.55, dis);
    secondaryGain = lerp(0.96, 0.50, dis);
    hdrCap = HAZARD_MAX_HDR;
    primaryOp = v * 0.92;
    secondaryOp = v * 0.88;
    darkOp = v * 0.92;
    shadedOp = v * 0.96;
  }

  if (sigilOuter) {
    sigilOuter.scale.set(r * outerRingScale, 1, r * outerRingScale);
    sigilOuter.rotation.y = t * 0.85 + spinDrive;
  }
  if (sigilInner) {
    sigilInner.scale.set(r * innerRingScale, 1, r * innerRingScale);
    sigilInner.rotation.y = -(t * 1.45 + spinDrive * 1.55);
  }
  if (pillarCore) {
    pillarCore.scale.set(r * Math.max(0.08, coreXz), Math.max(0.1, coreY), r * Math.max(0.08, coreXz));
    pillarCore.rotation.y = t * 0.55;
  }
  if (pillarVeil) {
    pillarVeil.scale.set(r * Math.max(0.10, veilXz), Math.max(0.1, veilY), r * Math.max(0.10, veilXz));
    pillarVeil.rotation.y = -(t * 1.15 + spinDrive * 0.8);
  }
  if (pillarRibs) {
    pillarRibs.scale.set(r * ribXz, Math.max(0.1, ribY), r * ribXz);
    pillarRibs.rotation.y = 0.15 * Math.sin(t * 1.2);
  }
  if (vortexRibbon) {
    vortexRibbon.scale.set(r * vortexXz, Math.max(0.1, vortexY), r * vortexXz);
    vortexRibbon.rotation.y = t * 2.6 + spinDrive * 2.2;
  }
  if (crownRing) {
    crownRing.position.y = crownY;
    crownRing.scale.set(r * crownScale, crownYScale, r * crownScale);
    crownRing.rotation.y = -(t * 1.3 + spinDrive * 1.4);
  }

  const pRgb = slot.primaryRgb;
  const sRgb = slot.secondaryRgb;
  setHazardHDR(slot.primaryMat.color, pRgb[0] * primaryGain, pRgb[1] * primaryGain, pRgb[2] * primaryGain, hdrCap);
  setHazardHDR(slot.secondaryMat.color, sRgb[0] * secondaryGain, sRgb[1] * secondaryGain, sRgb[2] * secondaryGain, hdrCap);

  slot.primaryMat.opacity = clamp(primaryOp, 0, 1);
  slot.secondaryMat.opacity = clamp(secondaryOp, 0, 1);
  slot.darkCoreMat.opacity = clamp(darkOp, 0, 1);
  slot.shadedMat.opacity = clamp(shadedOp, 0, 1);
}

// ----------------------------------------------------------------------------
// 2. Void Rift (`void_rift`)
// ----------------------------------------------------------------------------

function buildVoidRiftSlot(ctx: HazardBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // Pitch-violet abyssal event-horizon core
  setHazardHDR(darkCoreMat.color, 0.03, 0.01, 0.06, 0.2);

  // --- Swirling Dark-Core Violet Gravity Vortex Floor (`vortexFloor`, y >= 0.01) ---
  const vortexFloor = new THREE.Group();
  vortexFloor.name = 'vortexFloor';

  const floorObsidianGeo = trackGeo(buildBeveledFloorRingGeo(0.75, 1.00, 0.074, 32, {
    crestFreq: 8,
    crestAmp: 0.065,
    shade: { baseHex: 0x160f24, rimHex: 0x9b4dff, metallicSpec: 0.44 },
  }));
  const floorObsidianMesh = new THREE.Mesh(floorObsidianGeo, shadedMat);
  floorObsidianMesh.position.y = 0.008;
  vortexFloor.add(floorObsidianMesh);

  const floorVioletRingGeo = trackGeo(buildBeveledFloorRingGeo(0.35, 0.82, 0.050, 28, {
    crestFreq: 12,
    crestAmp: 0.05,
  }));
  const floorVioletRing = new THREE.Mesh(floorVioletRingGeo, primaryMat);
  floorVioletRing.position.y = 0.014;
  vortexFloor.add(floorVioletRing);

  const horizonDiscGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.40, 0.014, 20));
  const horizonDisc = new THREE.Mesh(horizonDiscGeo, darkCoreMat);
  horizonDisc.position.y = 0.012; // Bottom sits at y = 0.005, strictly >= 0
  vortexFloor.add(horizonDisc);

  const pullChevGeo = trackGeo(buildFloorRuneChevronGeo(0.24, 0.12, 0.044));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const chev = new THREE.Mesh(pullChevGeo, secondaryMat);
    chev.position.set(Math.cos(a) * 0.86, 0.016, Math.sin(a) * 0.86);
    chev.rotation.y = Math.PI - a; // Points inward into gravity well
    vortexFloor.add(chev);
  }

  root.add(vortexFloor);
  parts.vortexFloor = vortexFloor;

  // --- Swirling Helical Gravity Funnel (`vortexMid`, y = 0.06..2.60) ---
  const vortexMid = new THREE.Group();
  vortexMid.name = 'vortexMid';

  const outerFunnelGeo = trackGeo(buildHelixVortexRibbonGeo(0.96, 0.34, 0.06, 2.60, 2.35, 0.22, 0.048, 36));
  vortexMid.add(new THREE.Mesh(outerFunnelGeo, secondaryMat));

  const innerFunnelGeo = trackGeo(buildHelixVortexRibbonGeo(0.72, 0.24, 0.12, 2.45, 2.00, 0.15, 0.036, 30));
  const innerFunnelMesh = new THREE.Mesh(innerFunnelGeo, primaryMat);
  innerFunnelMesh.rotation.y = Math.PI;
  vortexMid.add(innerFunnelMesh);

  root.add(vortexMid);
  parts.vortexMid = vortexMid;

  // --- Twin Jagged Obsidian Spatial Tear Jaw-Frames (`riftFrameL`, `riftFrameR`, y >= 0.06) ---
  const spineBase = srgbHexToLinear(0x160f24);
  const spineRim = srgbHexToLinear(0xc26eff);
  const jawSpineRightGeo = trackGeo(buildCurvedHornGeo(0.42, 0.072, 0.38, 0.16, 0.04, 6, 5, spineBase, spineRim));
  const jawSpineLeftGeo = trackGeo(buildCurvedHornGeo(0.42, 0.072, -0.38, 0.16, -0.04, 6, 5, spineBase, spineRim));

  const buildJawFrame = (sideSign: 1 | -1, name: string): THREE.Group => {
    const frame = new THREE.Group();
    frame.name = name;
    frame.position.y = 0.06;

    const jawGeo = trackGeo(buildHazardLoftGeo(
      prBuildRiftJawRings(sideSign),
      6,
      0x120d1d,
      0xb05cff,
      { capTop: true, capBottom: true, aoStrength: 0.26, metallicSpec: 0.48 },
    ));
    frame.add(new THREE.Mesh(jawGeo, shadedMat));

    const innerVeinGeo = trackGeo(buildHazardLoftGeo(
      [
        { y: 0.18, rx: 0.014, rz: 0.022, xOff: sideSign * 0.07 },
        { y: 0.92, rx: 0.024, rz: 0.032, xOff: sideSign * 0.24 },
        { y: 1.64, rx: 0.028, rz: 0.036, xOff: sideSign * 0.33 },
        { y: 2.38, rx: 0.022, rz: 0.028, xOff: sideSign * 0.21 },
        { y: 2.96, rx: 0.012, rz: 0.018, xOff: sideSign * 0.08 },
      ],
      4,
      0xcc44ff,
      0xff55aa,
      { bakeColor: false },
    ));
    frame.add(new THREE.Mesh(innerVeinGeo, secondaryMat));

    const spineGeo = sideSign > 0 ? jawSpineRightGeo : jawSpineLeftGeo;
    const spineMounts: readonly [number, number, number][] = [
      [sideSign * 0.28, 0.66, 0.78],
      [sideSign * 0.41, 1.56, 1.05],
      [sideSign * 0.26, 2.38, 0.84],
    ];
    for (let i = 0; i < spineMounts.length; i++) {
      const [mx, my, mScale] = spineMounts[i];
      const spine = new THREE.Mesh(spineGeo, shadedMat);
      spine.position.set(mx, my, 0);
      spine.scale.setScalar(mScale);
      frame.add(spine);
    }

    return frame;
  };

  const riftFrameL = buildJawFrame(-1, 'riftFrameL');
  const riftFrameR = buildJawFrame(1, 'riftFrameR');
  root.add(riftFrameL);
  root.add(riftFrameR);
  parts.riftFrameL = riftFrameL;
  parts.riftFrameR = riftFrameR;

  // --- Dark-Core Spatial Void Teardrop Slit (`riftCore`, y = 0.18..3.05) ---
  const riftCoreGeo = trackGeo(buildHazardLoftGeo(
    [
      { y: 0.18, rx: 0.016, rz: 0.014 },
      { y: 0.64, rx: 0.17, rz: 0.048 },
      { y: 1.18, rx: 0.29, rz: 0.072 },
      { y: 1.65, rx: 0.35, rz: 0.084 },
      { y: 2.16, rx: 0.26, rz: 0.064 },
      { y: 2.66, rx: 0.13, rz: 0.036 },
      { y: 3.05, rx: 0.016, rz: 0.014 },
    ],
    8,
    0x0c0416,
    0x330c55,
    { capTop: true, capBottom: true, bakeColor: false },
  ));
  const riftCore = new THREE.Mesh(riftCoreGeo, darkCoreMat);
  riftCore.name = 'riftCore';
  root.add(riftCore);
  parts.riftCore = riftCore;

  // --- Luminous Crimson-Violet Serrated Rim (`riftRim`, y = 0.12..3.12) ---
  const riftRimGeo = trackGeo(prBuildRiftSerratedRimGeo(0.12, 3.12, 0.33, 0.16, 0.075, 28));
  const riftRim = new THREE.Mesh(riftRimGeo, primaryMat);
  riftRim.name = 'riftRim';
  root.add(riftRim);
  parts.riftRim = riftRim;

  // --- 8 Orbiting Obsidian & Amethyst Fracture Shards (`partLists.shards`, y >= 0.35) ---
  const shardTipGeo = trackGeo(new THREE.OctahedronGeometry(0.10, 0));
  shardTipGeo.scale(0.46, 1.24, 0.40);
  shardTipGeo.computeVertexNormals();

  const shards: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const shardGroup = new THREE.Group();
    shardGroup.name = `riftShard_${i}`;

    const bodyGeo = trackGeo(prBuildFractureShardGeo(i));
    shardGroup.add(new THREE.Mesh(bodyGeo, shadedMat));

    const tipMat = i % 2 === 0 ? secondaryMat : primaryMat;
    const tipMesh = new THREE.Mesh(shardTipGeo, tipMat);
    tipMesh.position.y = 0.11;
    shardGroup.add(tipMesh);

    const a0 = (i / 8) * TAU;
    shardGroup.position.set(Math.cos(a0) * 1.05, 0.82 + (i % 4) * 0.44 + (i >= 4 ? 0.22 : 0), Math.sin(a0) * 1.05);
    root.add(shardGroup);
    shards.push(shardGroup);
  }
  partLists.shards = shards;
}

function animateVoidRift(slot: HazardSlot, u: number, t: number): void {
  const ph = evalHazardPhase(u);
  const r = slot.radius;
  const v = ph.visibility;

  const riftFrameL = slot.parts.riftFrameL;
  const riftFrameR = slot.parts.riftFrameR;
  const riftCore = slot.parts.riftCore;
  const riftRim = slot.parts.riftRim;
  const vortexFloor = slot.parts.vortexFloor;
  const vortexMid = slot.parts.vortexMid;
  const shards = slot.partLists.shards;

  const tel = ph.telegraph;
  const telEase = smoothstep(0, 1, tel);
  const dis = smoothstep(0, 1, ph.dissipate);
  const snap = Math.max(0, ph.detonateOvershoot);
  const detWave = Math.sin(clamp(ph.detonate, 0, 1) * Math.PI);

  const tearW = clamp(r * 0.46, 0.55, 2.4);
  const spinDrive = tel * tel * 4.8 + (ph.phaseIndex >= 1 ? 2.4 : 0) * ph.detonate + dis * 1.2;

  let jawGap = 0.10;
  let jawTilt = 0.06;
  let coreSx = 0.28;
  let coreSy = 0.72;
  let coreSz = 0.65;
  let rimSx = 0.34;
  let rimSy = 0.75;
  let floorScale = 1.0;
  let midXz = 0.92;
  let midY = 0.85;
  let shardRadiusNorm = 1.05;
  let shardLift = 0.0;
  let shardScale = 1.0;
  let shardOrbitSpeed = 1.4;

  let primaryGain = 0.72;
  let secondaryGain = 0.68;
  let hdrCap = 1.48;
  let primaryOp = 0.68;
  let secondaryOp = 0.62;
  let darkOp = 0.84;
  let shadedOp = 0.88;

  if (ph.phaseIndex === 0) {
    // Telegraph: tense trembling fissure, accelerating inward vortex, shards spiral INWARD (1.05 -> 0.38)
    const tremor = Math.sin(t * 44) * 0.022 * tel * tel;
    jawGap = lerp(0.14, 0.05, telEase) + Math.abs(tremor);
    jawTilt = lerp(-0.06, -0.02, telEase);

    coreSx = lerp(0.24, 0.36, telEase) + tremor;
    coreSy = lerp(0.58, 0.95, telEase);
    coreSz = lerp(0.55, 0.74, telEase);
    rimSx = lerp(0.28, 0.44, telEase) - tremor;
    rimSy = lerp(0.62, 0.98, telEase);

    floorScale = lerp(1.05, 0.88, telEase);
    midXz = lerp(1.02, 0.60, telEase);
    midY = lerp(0.66, 0.96, telEase);

    shardRadiusNorm = lerp(1.05, 0.38, telEase);
    shardLift = lerp(0.0, -0.06, telEase);
    shardScale = lerp(0.76, 1.02, telEase);
    shardOrbitSpeed = lerp(1.3, 3.2, telEase);

    primaryGain = lerp(0.58, 0.84, telEase);
    secondaryGain = lerp(0.54, 0.82, telEase);
    hdrCap = 1.48;
    primaryOp = v * lerp(0.54, 0.86, telEase);
    secondaryOp = v * lerp(0.50, 0.84, telEase);
    darkOp = v * lerp(0.76, 0.95, telEase);
    shadedOp = v * lerp(0.76, 0.98, telEase);
  } else if (ph.phaseIndex === 1) {
    // Detonation: tear RUPTURES WIDE, jaws blast apart, shards blast OUTWARD (0.38 -> 1.25)
    jawGap = lerp(0.05, 0.62, snap);
    jawTilt = lerp(-0.02, 0.14, snap);

    coreSx = lerp(0.36, 1.38, snap);
    coreSy = lerp(0.95, 1.12, snap);
    coreSz = lerp(0.74, 1.08, snap);
    rimSx = lerp(0.44, 1.48, snap);
    rimSy = lerp(0.98, 1.15, snap);

    floorScale = 0.88 + 0.24 * snap + 0.04 * detWave;
    midXz = lerp(0.60, 1.16, snap);
    midY = lerp(0.96, 1.12, snap);

    shardRadiusNorm = lerp(0.38, 1.25, snap);
    shardLift = lerp(-0.06, 0.28, snap);
    shardScale = lerp(1.02, 1.15, snap);
    shardOrbitSpeed = 3.8;

    const flashBoost = 1.0 + 0.22 * detWave;
    primaryGain = 1.04 * flashBoost;
    secondaryGain = 1.02 * flashBoost;
    hdrCap = HAZARD_MAX_HDR;
    primaryOp = 0.96;
    secondaryOp = 0.94;
    darkOp = 0.98;
    shadedOp = 1.0;
  } else {
    // Dissipation: spatial tear snaps shut cleanly and fades out
    jawGap = lerp(0.60, 0.04, dis);
    jawTilt = lerp(0.12, -0.05, dis);

    coreSx = lerp(1.30, 0.06, dis);
    coreSy = lerp(1.10, 0.62, dis);
    coreSz = lerp(1.02, 0.22, dis);
    rimSx = lerp(1.40, 0.08, dis);
    rimSy = lerp(1.12, 0.66, dis);

    floorScale = lerp(1.12, 0.72, dis);
    midXz = lerp(1.14, 0.56, dis);
    midY = lerp(1.10, 0.72, dis);

    shardRadiusNorm = lerp(1.25, 1.40, dis);
    shardLift = lerp(0.26, 0.38, dis);
    shardScale = lerp(1.12, 0.42, dis);
    shardOrbitSpeed = lerp(3.4, 1.1, dis);

    primaryGain = lerp(0.96, 0.50, dis);
    secondaryGain = lerp(0.94, 0.46, dis);
    hdrCap = HAZARD_MAX_HDR;
    primaryOp = v * 0.92;
    secondaryOp = v * 0.88;
    darkOp = v * 0.94;
    shadedOp = v * 0.96;
  }

  if (riftFrameL) {
    riftFrameL.position.set(-tearW * jawGap, 0.06, 0);
    riftFrameL.rotation.set(0, 0, jawTilt);
    riftFrameL.scale.set(tearW * 0.95, 1, tearW * 0.95);
  }
  if (riftFrameR) {
    riftFrameR.position.set(tearW * jawGap, 0.06, 0);
    riftFrameR.rotation.set(0, 0, -jawTilt);
    riftFrameR.scale.set(tearW * 0.95, 1, tearW * 0.95);
  }
  if (riftCore) {
    riftCore.scale.set(tearW * Math.max(0.04, coreSx), Math.max(0.1, coreSy), tearW * Math.max(0.08, coreSz));
  }
  if (riftRim) {
    riftRim.scale.set(tearW * Math.max(0.05, rimSx), Math.max(0.1, rimSy), tearW * Math.max(0.10, coreSz * 1.06));
  }
  if (vortexFloor) {
    vortexFloor.scale.set(r * floorScale, 1, r * floorScale);
    vortexFloor.rotation.y = -(t * 1.45 + spinDrive);
  }
  if (vortexMid) {
    vortexMid.scale.set(r * midXz, Math.max(0.1, midY), r * midXz);
    vortexMid.rotation.y = -(t * 2.35 + spinDrive * 1.35);
  }

  if (shards) {
    const orbitAngleBase = -(t * shardOrbitSpeed + spinDrive * 0.9);
    const orbitR = r * shardRadiusNorm;
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const layer = i % 4;
      const tierOff = i >= 4 ? 0.22 : 0;
      const a = orbitAngleBase + (i / 8) * TAU + layer * 0.28;
      const radJitter = 0.92 + (layer * 0.06);
      const bob = Math.sin(t * 3.1 + i * 1.37) * 0.11;
      const yPos = Math.max(0.72, 0.84 + layer * 0.44 + tierOff + shardLift + bob);

      shard.position.set(Math.cos(a) * orbitR * radJitter, yPos, Math.sin(a) * orbitR * radJitter);
      shard.rotation.set(t * 1.6 + i * 0.9, -a + Math.PI * 0.5, t * 1.2 + i * 0.7);
      shard.scale.setScalar(shardScale * (0.86 + (i % 3) * 0.11));
    }
  }

  const pRgb = slot.primaryRgb;
  const sRgb = slot.secondaryRgb;
  setHazardHDR(slot.primaryMat.color, pRgb[0] * primaryGain, pRgb[1] * primaryGain, pRgb[2] * primaryGain, hdrCap);
  setHazardHDR(slot.secondaryMat.color, sRgb[0] * secondaryGain, sRgb[1] * secondaryGain, sRgb[2] * secondaryGain, hdrCap);

  slot.primaryMat.opacity = clamp(primaryOp, 0, 1);
  slot.secondaryMat.opacity = clamp(secondaryOp, 0, 1);
  slot.darkCoreMat.opacity = clamp(darkOp, 0, 1);
  slot.shadedMat.opacity = clamp(shadedOp, 0, 1);
}

// ============================================================================
// 3B. Lance-Grid (Cross-Grid Arcane Barrier) & Seismic Slam (Magma Fissure)
// ============================================================================

interface LsStakeData {
  readonly plinth: THREE.Group;
  readonly spear: THREE.Group;
  readonly idx: number;
}

interface LsChordData {
  readonly baseY: number;
  readonly tierIdx: number;
  readonly axisIdx: number;
}

interface LsNexusData {
  readonly prismCore: THREE.Group;
  readonly goldRingA: THREE.Mesh;
  readonly goldRingB: THREE.Mesh;
}

interface LsSpikeData {
  readonly baseAngle: number;
  readonly baseRadius: number;
  readonly targetHeight: number;
  readonly lean: number;
  readonly stagger: number;
  readonly isInner: boolean;
  readonly idx: number;
}

const LS_CARDINALS: readonly (readonly [number, number, number])[] = [
  [1, 0, Math.PI],
  [-1, 0, 0],
  [0, 1, Math.PI * 0.5],
  [0, -1, -Math.PI * 0.5],
];

const LS_CHORD_HEIGHTS: readonly number[] = [0.55, 1.25, 1.95];

/**
 * Builds a taut horizontal diamond-section beveled energy ribbon spanning
 * [-halfSpan .. +halfSpan] along X, centered at y = 0, with subtle socket taper.
 */
function lsBuildChordRibbonGeo(
  halfSpan: number,
  halfHeight: number,
  halfThick: number,
  segs = 12,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = lerp(-halfSpan, halfSpan, u);
    const edgeFactor = Math.sin(u * Math.PI);
    const hh = halfHeight * (0.58 + 0.42 * edgeFactor);
    const ht = halfThick * (0.62 + 0.38 * edgeFactor);

    pos.push(
      x, hh, 0,
      x, 0, ht,
      x, -hh, 0,
      x, 0, -ht,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  // Cap both ends cleanly at the spear anchor sockets
  const leftTip = pos.length / 3;
  pos.push(-halfSpan - 0.015, 0, 0);
  const rightTip = pos.length / 3;
  pos.push(halfSpan + 0.015, 0, 0);
  const endRow = segs * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    idx.push(leftTip, sn, s);
    idx.push(rightTip, endRow + s, endRow + sn);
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
 * Builds a diamond-beveled floor corridor warning strip spanning [-halfLen .. +halfLen]
 * along X with tapered spearhead tips and all vertices strictly at y >= 0.004.
 */
function lsBuildFloorRunnerGeo(
  halfLen: number,
  halfWidth: number,
  crestY: number,
): THREE.BufferGeometry {
  const innerLen = halfLen * 0.86;
  const positions = [
    -halfLen, 0.004, 0,           // 0: -X point
    -innerLen, 0.004, halfWidth,  // 1: -X +Z shoulder
    innerLen, 0.004, halfWidth,   // 2: +X +Z shoulder
    halfLen, 0.004, 0,            // 3: +X point
    innerLen, 0.004, -halfWidth,  // 4: +X -Z shoulder
    -innerLen, 0.004, -halfWidth, // 5: -X -Z shoulder
    -innerLen * 0.92, crestY, 0,  // 6: -X dorsal crest
    innerLen * 0.92, crestY, 0,   // 7: +X dorsal crest
  ];
  const indices = [
    // Top beveled facets
    0, 1, 6,
    1, 2, 7, 1, 7, 6,
    2, 3, 7,
    3, 4, 7,
    4, 5, 6, 4, 6, 7,
    5, 0, 6,
    // Bottom cap
    0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3,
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
 * Builds a jagged radial volcanic floor fissure vein along +X from rStart to rEnd
 * with sharp beveled crest ridge and every vertex strictly at y >= 0.008.
 */
function lsBuildJaggedFissureGeo(
  rStart: number,
  rEnd: number,
  baseWidth: number,
  crestY: number,
  seed: number,
  segs = 6,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = lerp(rStart, rEnd, u);
    const zig = i === 0 || i === segs
      ? 0
      : Math.sin(seed * 3.7 + i * 2.45) * 0.048 * Math.sin(u * Math.PI);
    const env = Math.sin(clamp(u * 0.92 + 0.04, 0, 1) * Math.PI);
    const hw = Math.max(0.005, baseWidth * 0.5 * (0.25 + 0.75 * env));
    const cy = Math.max(0.012, crestY * (0.35 + 0.65 * env));

    pos.push(
      x, 0.008, zig - hw,
      x, cy, zig,
      x, 0.008, zig + hw,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    // Left bevel slope, right bevel slope, underside close
    idx.push(a, b, a + 1, a + 1, b, b + 1);
    idx.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    idx.push(a + 2, b + 2, a, a, b + 2, b);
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
 * Builds the `lance_grid` cross-grid arcane barrier:
 * - 4 floating hexagonal crystal spear-stakes on grounded beveled rune plinths
 * - 6 taut dark-core + cyan/gold energy chord ribbons across 3 heights (X & Z)
 * - Grounded diamond-beveled cross-corridor floor warning strips
 * - Hovering central nexus crystal prism with counter-rotating rune rings
 */
function buildLanceGridSlot(ctx: HazardBuildCtx): void {
  // Shared sculpted geometries for the 4 cardinal spear-stakes
  const plinthBaseGeo = ctx.trackGeo(buildHazardLoftGeo(
    [
      { y: 0.006, rx: 0.148, rz: 0.148, sideFlare: 0.06 },
      { y: 0.024, rx: 0.156, rz: 0.156, sideFlare: 0.08 },
      { y: 0.056, rx: 0.122, rz: 0.122, sideFlare: 0.05 },
      { y: 0.068, rx: 0.092, rz: 0.092 },
    ],
    6,
    0x181f32,
    0x56b6eb,
    { aoStrength: 0.30, metallicSpec: 0.44 },
  ));
  const plinthRimGeo = ctx.trackGeo(buildBeveledFloorRingGeo(0.118, 0.172, 0.038, 6, {
    crestFreq: 6,
    crestAmp: 0.09,
  }));
  const plinthSocketGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.082, 0.094, 0.018, 6));
  plinthSocketGeo.translate(0, 0.045, 0);
  const plinthGoldGeo = ctx.trackGeo(buildBeveledFloorRingGeo(0.058, 0.090, 0.034, 6));

  // Sculpted hexagonal dark-obsidian spear shaft (local y = 0.0..1.58)
  const spearShaftGeo = ctx.trackGeo(buildHazardLoftGeo(
    [
      { y: 0.00, rx: 0.004, rz: 0.004 },
      { y: 0.24, rx: 0.046, rz: 0.046, sideFlare: 0.14, frontCrest: 0.008 },
      { y: 0.40, rx: 0.036, rz: 0.036, sideFlare: 0.10 },
      { y: 0.88, rx: 0.052, rz: 0.052, sideFlare: 0.16, frontCrest: 0.010, backCrest: 0.010 },
      { y: 1.24, rx: 0.038, rz: 0.038, sideFlare: 0.10 },
      { y: 1.48, rx: 0.064, rz: 0.064, sideFlare: 0.18, frontCrest: 0.014, backCrest: 0.014 },
      { y: 1.58, rx: 0.044, rz: 0.044 },
    ],
    6,
    0x13192a,
    0x72ccf8,
    { aoStrength: 0.32, metallicSpec: 0.50 },
  ));

  // Gilded hexagonal anchor collar ring (placed at 3 chord heights on each spear)
  const spearCollarGeo = ctx.trackGeo(buildHazardLoftGeo(
    [
      { y: -0.048, rx: 0.046, rz: 0.046 },
      { y: 0.000, rx: 0.076, rz: 0.076, sideFlare: 0.16 },
      { y: 0.048, rx: 0.046, rz: 0.046 },
    ],
    6,
    0xd4a438,
    0xffe696,
    { bakeColor: false },
  ));

  // Razor-faceted glowing crystal lance head (local y = 1.52..2.22) + inner dark core
  const lanceHeadOuterGeo = ctx.trackGeo(buildHazardLoftGeo(
    [
      { y: 1.52, rx: 0.032, rz: 0.032 },
      { y: 1.66, rx: 0.088, rz: 0.088, sideFlare: 0.26, frontCrest: 0.020, backCrest: 0.020 },
      { y: 1.84, rx: 0.070, rz: 0.070, sideFlare: 0.20, frontCrest: 0.014 },
      { y: 2.04, rx: 0.034, rz: 0.034, sideFlare: 0.12 },
      { y: 2.22, rx: 0.003, rz: 0.003 },
    ],
    6,
    0x48d8ff,
    0xc4f6ff,
    { bakeColor: false },
  ));
  const lanceHeadCoreGeo = ctx.trackGeo(buildHazardLoftGeo(
    [
      { y: 1.56, rx: 0.018, rz: 0.018 },
      { y: 1.72, rx: 0.048, rz: 0.048, sideFlare: 0.16 },
      { y: 1.98, rx: 0.020, rz: 0.020 },
      { y: 2.12, rx: 0.002, rz: 0.002 },
    ],
    6,
    0x0a0814,
    0x201836,
    { bakeColor: false },
  ));
  const lanceFinGeo = ctx.trackGeo(buildCurvedHornGeo(
    0.26,
    0.022,
    0.075,
    0.04,
    0.015,
    6,
    5,
    [0.85, 0.65, 0.2],
    [1.0, 0.85, 0.4],
  ));
  lanceFinGeo.deleteAttribute('color');

  const stakes: THREE.Object3D[] = [];
  for (let i = 0; i < LS_CARDINALS.length; i++) {
    const [cx, cz, faceYaw] = LS_CARDINALS[i];
    const stakeGroup = new THREE.Group();
    stakeGroup.name = `lanceStake_${i}`;
    stakeGroup.position.set(cx, 0, cz);
    stakeGroup.rotation.y = faceYaw;

    // Grounded hexagonal rune plinth (y = 0.006..0.072)
    const plinth = new THREE.Group();
    const plinthBase = new THREE.Mesh(plinthBaseGeo, ctx.shadedMat);
    const plinthRim = new THREE.Mesh(plinthRimGeo, ctx.primaryMat);
    plinthRim.position.y = 0.008;
    const plinthSocket = new THREE.Mesh(plinthSocketGeo, ctx.darkCoreMat);
    const plinthGold = new THREE.Mesh(plinthGoldGeo, ctx.secondaryMat);
    plinthGold.position.y = 0.036;
    plinth.add(plinthBase, plinthRim, plinthSocket, plinthGold);
    stakeGroup.add(plinth);

    // Floating sculpted hexagonal crystal spear (hovering at y = 0.35..2.57)
    const spear = new THREE.Group();
    spear.position.y = 0.35;
    const shaftMesh = new THREE.Mesh(spearShaftGeo, ctx.shadedMat);
    const headCore = new THREE.Mesh(lanceHeadCoreGeo, ctx.darkCoreMat);
    const headOuter = new THREE.Mesh(lanceHeadOuterGeo, ctx.primaryMat);

    const collar0 = new THREE.Mesh(spearCollarGeo, ctx.secondaryMat);
    collar0.position.y = 0.24;
    const collar1 = new THREE.Mesh(spearCollarGeo, ctx.secondaryMat);
    collar1.position.y = 0.90;
    const collar2 = new THREE.Mesh(spearCollarGeo, ctx.secondaryMat);
    collar2.position.y = 1.56;

    const finL = new THREE.Mesh(lanceFinGeo, ctx.secondaryMat);
    finL.position.set(0.052, 1.46, 0);
    finL.rotation.z = -0.32;
    const finR = new THREE.Mesh(lanceFinGeo, ctx.secondaryMat);
    finR.position.set(-0.052, 1.46, 0);
    finR.rotation.z = 0.32;
    finR.rotation.y = Math.PI;

    spear.add(shaftMesh, collar0, collar1, collar2, headCore, headOuter, finL, finR);
    stakeGroup.add(spear);

    const data: LsStakeData = { plinth, spear, idx: i };
    stakeGroup.userData = data;
    ctx.root.add(stakeGroup);
    stakes.push(stakeGroup);
  }
  ctx.partLists.stakes = stakes;

  // Taut Dark-Core + Cyan/Gold Energy Chord Ribbons at 3 heights along X & Z
  const chordCoreGeo = ctx.trackGeo(lsBuildChordRibbonGeo(0.97, 0.020, 0.011, 10));
  const chordCyanGeo = ctx.trackGeo(lsBuildChordRibbonGeo(0.98, 0.050, 0.021, 12));
  const chordGoldEdgeGeo = ctx.trackGeo(lsBuildChordRibbonGeo(0.96, 0.013, 0.026, 10));

  const chords: THREE.Object3D[] = [];
  for (let axisIdx = 0; axisIdx < 2; axisIdx++) {
    for (let tierIdx = 0; tierIdx < LS_CHORD_HEIGHTS.length; tierIdx++) {
      const baseY = LS_CHORD_HEIGHTS[tierIdx];
      const chordGroup = new THREE.Group();
      chordGroup.name = `lanceChord_${axisIdx}_${tierIdx}`;
      chordGroup.position.set(0, baseY, 0);
      chordGroup.rotation.y = axisIdx === 0 ? 0 : Math.PI * 0.5;

      const coreMesh = new THREE.Mesh(chordCoreGeo, ctx.darkCoreMat);
      const cyanMesh = new THREE.Mesh(chordCyanGeo, ctx.primaryMat);
      const goldTop = new THREE.Mesh(chordGoldEdgeGeo, ctx.secondaryMat);
      goldTop.position.y = 0.036;
      const goldBot = new THREE.Mesh(chordGoldEdgeGeo, ctx.secondaryMat);
      goldBot.position.y = -0.036;

      chordGroup.add(coreMesh, cyanMesh, goldTop, goldBot);
      const data: LsChordData = { baseY, tierIdx, axisIdx };
      chordGroup.userData = data;
      ctx.root.add(chordGroup);
      chords.push(chordGroup);
    }
  }
  ctx.partLists.chords = chords;

  // Grounded Cross-Corridor Floor Warning Strips + Perimeter Runic Octagon
  const floorCross = new THREE.Group();
  floorCross.name = 'lanceFloorCross';
  const runnerOuterGeo = ctx.trackGeo(lsBuildFloorRunnerGeo(1.02, 0.132, 0.024));
  const runnerDarkGeo = ctx.trackGeo(lsBuildFloorRunnerGeo(0.96, 0.064, 0.030));
  const chevronGeo = ctx.trackGeo(buildFloorRuneChevronGeo(0.16, 0.12, 0.026));
  const outerOctGeo = ctx.trackGeo(buildBeveledFloorRingGeo(0.95, 1.02, 0.022, 8, {
    crestFreq: 4,
    crestAmp: 0.06,
  }));

  for (let a = 0; a < 2; a++) {
    const yaw = a === 0 ? 0 : Math.PI * 0.5;
    const outerStrip = new THREE.Mesh(runnerOuterGeo, ctx.primaryMat);
    outerStrip.position.y = 0.010;
    outerStrip.rotation.y = yaw;
    const darkStrip = new THREE.Mesh(runnerDarkGeo, ctx.darkCoreMat);
    darkStrip.position.y = 0.012;
    darkStrip.rotation.y = yaw;
    floorCross.add(outerStrip, darkStrip);
  }
  for (let c = 0; c < 4; c++) {
    const ang = c * (Math.PI * 0.5);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (let step = 0; step < 2; step++) {
      const dist = step === 0 ? 0.44 : 0.74;
      const chev = new THREE.Mesh(chevronGeo, ctx.secondaryMat);
      chev.position.set(ca * dist, 0.014, sa * dist);
      chev.rotation.y = -ang + Math.PI;
      floorCross.add(chev);
    }
  }
  const outerOct = new THREE.Mesh(outerOctGeo, ctx.secondaryMat);
  outerOct.position.y = 0.008;
  floorCross.add(outerOct);

  ctx.root.add(floorCross);
  ctx.parts.floorCross = floorCross;

  // Central Nexus Prism + Counter-Rotating Gold & Obsidian Rune Rings (y = 1.25)
  const nexus = new THREE.Group();
  nexus.name = 'lanceNexus';
  nexus.position.set(0, 1.25, 0);

  const prismCore = new THREE.Group();
  const prismOuterGeo = ctx.trackGeo(buildHazardLoftGeo(
    [
      { y: -0.32, rx: 0.004, rz: 0.004 },
      { y: -0.10, rx: 0.094, rz: 0.094, sideFlare: 0.18 },
      { y: 0.00, rx: 0.118, rz: 0.118, sideFlare: 0.24 },
      { y: 0.10, rx: 0.094, rz: 0.094, sideFlare: 0.18 },
      { y: 0.32, rx: 0.004, rz: 0.004 },
    ],
    6,
    0x44d8ff,
    0xd8f8ff,
    { bakeColor: false },
  ));
  const prismInnerGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.064, 0));
  prismInnerGeo.scale(1, 2.35, 1);

  const prismOuter = new THREE.Mesh(prismOuterGeo, ctx.primaryMat);
  const prismInner = new THREE.Mesh(prismInnerGeo, ctx.darkCoreMat);
  prismCore.add(prismOuter, prismInner);

  const goldRingAGeo = ctx.trackGeo(new THREE.TorusGeometry(0.185, 0.017, 6, 18));
  const goldRingA = new THREE.Mesh(goldRingAGeo, ctx.secondaryMat);
  goldRingA.rotation.x = Math.PI * 0.34;

  const goldRingBGeo = ctx.trackGeo(bakeHazardSculptedGeo(
    new THREE.TorusGeometry(0.245, 0.015, 6, 12),
    0x1a2034,
    0xe6be56,
    { aoStrength: 0.24, metallicSpec: 0.52 },
  ));
  const goldRingB = new THREE.Mesh(goldRingBGeo, ctx.shadedMat);
  goldRingB.rotation.x = -Math.PI * 0.28;

  nexus.add(prismCore, goldRingA, goldRingB);
  const nexusData: LsNexusData = { prismCore, goldRingA, goldRingB };
  nexus.userData = nexusData;
  ctx.root.add(nexus);
  ctx.parts.nexus = nexus;
}

/**
 * Animates the `lance_grid` hazard across Telegraph (0..0.65), Detonation (0.65..0.85),
 * and Dissipation (0.85..1.00) with zero per-frame allocations and minY >= 0.
 */
function animateLanceGrid(slot: HazardSlot, u: number, t: number): void {
  const p = evalHazardPhase(u);
  const r = slot.radius;
  slot.root.scale.set(r, 1, r);

  // Preserve crisp hexagonal stake & nexus proportions across any arena radius
  const propXZ = clamp(2.5 / Math.max(0.5, r), 0.42, 1.35);

  const tele = smoothstep(0, 1, p.telegraph);
  const diss = smoothstep(0, 1, p.dissipate);
  const detOver = clamp(p.detonateOvershoot, 0, 1.18);

  // HDR intensity envelopes strictly clamped <= 1.48 in telegraph and <= HAZARD_MAX_HDR on snap
  const pulse = 0.5 + 0.5 * Math.sin(t * (p.phaseIndex === 1 ? 24 : 11));
  const pCap = p.phaseIndex === 0 ? 1.48 : HAZARD_MAX_HDR;
  let pMult = 1.0;
  let sMult = 1.0;
  if (p.phaseIndex === 0) {
    pMult = lerp(0.58, 0.82, tele) + pulse * 0.08;
    sMult = lerp(0.54, 0.78, tele) + pulse * 0.07;
  } else if (p.phaseIndex === 1) {
    pMult = lerp(0.88, 1.08, p.detonate) + pulse * 0.06;
    sMult = lerp(0.86, 1.06, p.detonate) + pulse * 0.06;
  } else {
    pMult = lerp(1.02, 0.34, diss);
    sMult = lerp(0.98, 0.30, diss);
  }
  setHazardHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pMult,
    slot.primaryRgb[1] * pMult,
    slot.primaryRgb[2] * pMult,
    pCap,
  );
  setHazardHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sMult,
    slot.secondaryRgb[1] * sMult,
    slot.secondaryRgb[2] * sMult,
    pCap,
  );

  slot.shadedMat.opacity = clamp(p.visibility * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(p.visibility * (p.phaseIndex === 1 ? 0.96 : 0.86), 0, 1);
  slot.primaryMat.opacity = clamp(p.visibility * (p.phaseIndex === 1 ? 0.96 : 0.78), 0, 1);
  slot.secondaryMat.opacity = clamp(p.visibility * (p.phaseIndex === 1 ? 0.92 : 0.74), 0, 1);

  // 1. Animate 4 Floating Hexagonal Crystal Spear-Stakes
  const stakes = slot.partLists.stakes;
  if (stakes) {
    for (let i = 0; i < stakes.length; i++) {
      const stake = stakes[i];
      const data = stake.userData as LsStakeData;
      const bob = Math.sin(t * 7.5 + data.idx * 1.57) * 0.032;

      let spearY = 0.35;
      let spearScaleY = 1.0;
      let plinthFlare = 1.0;

      if (p.phaseIndex === 0) {
        // Hover and lock downward toward plinths with building tension
        spearY = lerp(0.46, 0.24, smoothstep(0.12, 0.95, p.telegraph)) + bob * (1 - tele * 0.65);
        spearScaleY = lerp(0.84, 1.0, tele);
        plinthFlare = lerp(0.92, 1.04, tele);
      } else if (p.phaseIndex === 1) {
        // Slam crisply onto plinth sockets with detonateOvershoot impact flare
        spearY = Math.max(0.065, lerp(0.24, 0.068, Math.min(1, detOver)));
        spearScaleY = lerp(1.0, 1.08, p.detonate);
        plinthFlare = 1.04 + 0.16 * p.detonate;
      } else {
        // Rise gently off plinths and dissolve
        spearY = lerp(0.068, 0.42, diss) + bob * 0.5;
        spearScaleY = lerp(1.06, 0.76, diss);
        plinthFlare = lerp(1.12, 0.82, diss);
      }

      data.plinth.scale.set(propXZ * plinthFlare, lerp(0.85, 1.22, p.detonate), propXZ * plinthFlare);
      data.spear.position.y = Math.max(0.065, spearY);
      data.spear.scale.set(propXZ, spearScaleY, propXZ);
      data.spear.rotation.y = t * (p.phaseIndex === 1 ? 4.4 : 1.5) + data.idx * 0.78;
    }
  }

  // 2. Animate 6 Taut Dark-Core + Cyan/Gold Energy Chord Ribbons
  const chords = slot.partLists.chords;
  if (chords) {
    for (let i = 0; i < chords.length; i++) {
      const chord = chords[i];
      const data = chord.userData as LsChordData;
      const quiver = Math.sin(t * (22 + tele * 18) + data.tierIdx * 2.1 + data.axisIdx * 1.4);

      let chordScaleY = 0.25;
      let chordThickZ = 0.72;
      let yShift = 0;

      if (p.phaseIndex === 0) {
        // Start razor-thin (0.22..0.45) and quiver with mounting arcane tension
        chordScaleY = lerp(0.22, 0.45, tele) + quiver * 0.036 * tele;
        chordThickZ = lerp(0.58, 0.86, tele);
        yShift = quiver * 0.012 * tele;
      } else if (p.phaseIndex === 1) {
        // Snap thick & taut (scale.y -> 1.55) with bright cyan/gold flash
        chordScaleY = lerp(0.45, 1.55, Math.min(1.06, detOver));
        chordThickZ = lerp(0.86, 1.38, p.detonate);
        yShift = Math.sin(t * 42 + data.tierIdx * 1.7) * 0.006 * (1 - p.detonate * 0.5);
      } else {
        // Narrow and dissolve cleanly
        chordScaleY = lerp(1.55, 0.08, diss);
        chordThickZ = lerp(1.32, 0.30, diss);
        yShift = diss * 0.08;
      }

      chord.position.y = Math.max(0.42, data.baseY + yShift);
      chord.scale.set(1, Math.max(0.05, chordScaleY), propXZ * chordThickZ);
    }
  }

  // 3. Animate Grounded Floor Cross-Corridor Warning Strips
  const floorCross = slot.parts.floorCross;
  if (floorCross) {
    const fScaleY = p.phaseIndex === 0
      ? lerp(0.65, 1.12, tele) + pulse * 0.14
      : p.phaseIndex === 1
        ? lerp(1.12, 1.85, p.detonate)
        : lerp(1.65, 0.40, diss);
    floorCross.scale.set(1, Math.max(0.2, fScaleY), 1);
  }

  // 4. Animate Central Nexus Prism + Counter-Rotating Rune Rings
  const nexus = slot.parts.nexus;
  if (nexus) {
    const nData = nexus.userData as LsNexusData;
    const nScale = p.phaseIndex === 0
      ? lerp(0.62, 1.02, tele) + pulse * 0.05
      : p.phaseIndex === 1
        ? lerp(1.02, 1.56, Math.min(1.08, detOver))
        : lerp(1.52, 0.34, diss);
    const nBob = Math.sin(t * 5.2) * 0.04;
    nexus.position.y = 1.25 + nBob * (1 - p.detonate * 0.6);
    nexus.scale.set(propXZ * nScale, nScale, propXZ * nScale);

    const spinRate = p.phaseIndex === 1 ? 6.2 : lerp(1.6, 3.8, tele);
    nData.prismCore.rotation.y = t * spinRate;
    nData.goldRingA.rotation.z = t * (spinRate * 1.25);
    nData.goldRingA.rotation.y = t * 1.4;
    nData.goldRingB.rotation.z = -t * (spinRate * 0.95);
    nData.goldRingB.rotation.y = -t * 1.8;
  }
}

/**
 * Builds the `seismic_slam` magma vortex fissure hazard:
 * - Radially cracked dark-basalt crater rim + recessed glowing magma basin + volcanic char core
 * - 8 radial jagged glowing magma crack veins framed by basalt crack lips
 * - 12 erupting beveled basalt/magma rock spikes (8 outer crown + 4 inner fangs)
 * - Dual nested swirling helical ember vortex ribbons (+ dark volcanic ash spiral)
 */
function buildSeismicSlamSlot(ctx: HazardBuildCtx): void {
  // 1. Radially Cracked Stone/Ember Crater Rim (grounded y = 0.0..0.24)
  const craterRim = new THREE.Group();
  craterRim.name = 'seismicCraterRim';

  const outerRimGeo = ctx.trackGeo(buildBeveledFloorRingGeo(0.68, 1.04, 0.24, 24, {
    crestFreq: 12,
    crestAmp: 0.14,
    shade: { baseHex: 0x221d26, rimHex: 0xd05c28, metallicSpec: 0.22 },
  }));
  const innerLedgeGeo = ctx.trackGeo(buildBeveledFloorRingGeo(0.42, 0.66, 0.11, 16, {
    crestFreq: 8,
    crestAmp: 0.12,
    shade: { baseHex: 0x1a161e, rimHex: 0xa4441e, metallicSpec: 0.18 },
  }));

  const outerRimMesh = new THREE.Mesh(outerRimGeo, ctx.shadedMat);
  const innerLedgeMesh = new THREE.Mesh(innerLedgeGeo, ctx.shadedMat);
  craterRim.add(outerRimMesh, innerLedgeMesh);
  ctx.root.add(craterRim);
  ctx.parts.craterRim = craterRim;

  // 2. Recessed Glowing Magma Inner Basin + Dark Volcanic Char Center
  const craterMagma = new THREE.Group();
  craterMagma.name = 'seismicCraterMagma';

  const magmaBasinGeo = ctx.trackGeo(buildBeveledFloorRingGeo(0.14, 0.70, 0.046, 20, {
    crestFreq: 8,
    crestAmp: 0.08,
  }));
  const magmaInnerRingGeo = ctx.trackGeo(buildBeveledFloorRingGeo(0.18, 0.35, 0.050, 12, {
    crestFreq: 6,
    crestAmp: 0.10,
  }));
  const charCenterGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.020, 10));
  charCenterGeo.translate(0, 0.018, 0);

  const magmaBasin = new THREE.Mesh(magmaBasinGeo, ctx.primaryMat);
  magmaBasin.position.y = 0.014;
  const magmaInner = new THREE.Mesh(magmaInnerRingGeo, ctx.secondaryMat);
  magmaInner.position.y = 0.018;
  const charCenter = new THREE.Mesh(charCenterGeo, ctx.darkCoreMat);

  craterMagma.add(magmaBasin, magmaInner, charCenter);
  ctx.root.add(craterMagma);
  ctx.parts.craterMagma = craterMagma;

  // 3. 8 Radial Jagged Glowing Magma Crack Veins + Basalt Crack Lips
  const craterFissures = new THREE.Group();
  craterFissures.name = 'seismicCraterFissures';
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * TAU + Math.sin(i * 2.13) * 0.09;
    const seed = 1.3 + i * 1.91;

    const magmaCrackGeo = ctx.trackGeo(lsBuildJaggedFissureGeo(0.08, 1.01, 0.044, 0.044, seed, 6));
    const basaltLipGeo = ctx.trackGeo(bakeHazardSculptedGeo(
      lsBuildJaggedFissureGeo(0.10, 1.05, 0.084, 0.032, seed, 6),
      0x19151d,
      0xb64c20,
      { aoStrength: 0.30, metallicSpec: 0.16 },
    ));

    const fissureArm = new THREE.Group();
    fissureArm.rotation.y = -angle;
    const lipMesh = new THREE.Mesh(basaltLipGeo, ctx.shadedMat);
    const veinMesh = new THREE.Mesh(magmaCrackGeo, ctx.secondaryMat);
    veinMesh.position.y = 0.004;
    fissureArm.add(lipMesh, veinMesh);
    craterFissures.add(fissureArm);
  }
  ctx.root.add(craterFissures);
  ctx.parts.craterFissures = craterFissures;

  // 4. 12 Erupting Beveled Basalt/Magma Rock Spikes (8 Outer Crown + 4 Inner Fangs)
  const spikes: THREE.Object3D[] = [];
  for (let i = 0; i < 12; i++) {
    const isInner = i >= 8;
    const localIdx = isInner ? i - 8 : i;
    const countInRing = isInner ? 4 : 8;
    const baseAngle = (localIdx / countInRing) * TAU
      + (isInner ? Math.PI * 0.25 : 0)
      + Math.sin(i * 3.17) * (isInner ? 0.10 : 0.08);
    const baseRadius = isInner
      ? 0.34 + Math.sin(i * 2.4) * 0.03
      : 0.78 + Math.cos(i * 1.9) * 0.04;
    const targetHeight = isInner
      ? 1.82 + ((localIdx % 2) * 0.32) + Math.sin(i * 1.7) * 0.14
      : 1.44 + ((localIdx % 3) * 0.28) + Math.cos(i * 2.3) * 0.12;
    const lean = isInner
      ? 0.15 + (localIdx % 2) * 0.04
      : 0.22 + (localIdx % 3) * 0.03; // Strictly <= 0.28 rad so base never dips below -0.02
    const stagger = isInner
      ? 0.01 + localIdx * 0.02
      : 0.05 + ((localIdx * 3) % 8) * 0.018;

    const sides = isInner ? 5 : 6;
    const r0 = isInner ? 0.080 : 0.094;
    const basaltGeo = ctx.trackGeo(buildHazardLoftGeo(
      [
        { y: 0.00, rx: r0, rz: r0 * 0.94, sideFlare: 0.12 },
        { y: targetHeight * 0.22, rx: r0 * 0.92, rz: r0 * 0.86, xOff: 0.010, sideFlare: 0.18, frontCrest: 0.016 },
        { y: targetHeight * 0.52, rx: r0 * 0.66, rz: r0 * 0.60, xOff: 0.022, sideFlare: 0.20, backCrest: 0.014 },
        { y: targetHeight * 0.80, rx: r0 * 0.34, rz: r0 * 0.30, xOff: 0.032, sideFlare: 0.14 },
        { y: targetHeight, rx: 0.006, rz: 0.006, xOff: 0.042 },
      ],
      sides,
      isInner ? 0x201822 : 0x251e27,
      isInner ? 0xf07828 : 0xcc5824,
      { aoStrength: 0.34, metallicSpec: 0.24 },
    ));

    // Molten magma ridge vein running along the inner (-X) face of each basalt spike
    const veinGeo = ctx.trackGeo(buildHazardLoftGeo(
      [
        { y: 0.04, rx: r0 * 0.32, rz: r0 * 0.26, xOff: -r0 * 0.68 },
        { y: targetHeight * 0.28, rx: r0 * 0.38, rz: r0 * 0.30, xOff: -r0 * 0.62, sideFlare: 0.22 },
        { y: targetHeight * 0.60, rx: r0 * 0.26, rz: r0 * 0.22, xOff: -r0 * 0.38, sideFlare: 0.18 },
        { y: targetHeight * 0.88, rx: 0.005, rz: 0.005, xOff: -0.012 },
      ],
      4,
      0xff7a22,
      0xffd264,
      { bakeColor: false },
    ));

    const spikeGroup = new THREE.Group();
    spikeGroup.name = `seismicSpike_${i}`;
    spikeGroup.rotation.order = 'YXZ';
    spikeGroup.position.set(
      Math.cos(baseAngle) * baseRadius,
      0.032,
      Math.sin(baseAngle) * baseRadius,
    );
    spikeGroup.rotation.set(0, -baseAngle, -lean);

    const basaltMesh = new THREE.Mesh(basaltGeo, ctx.shadedMat);
    const veinMesh = new THREE.Mesh(veinGeo, isInner ? ctx.secondaryMat : ctx.primaryMat);
    spikeGroup.add(basaltMesh, veinMesh);

    const data: LsSpikeData = {
      baseAngle,
      baseRadius,
      targetHeight,
      lean,
      stagger,
      isInner,
      idx: i,
    };
    spikeGroup.userData = data;
    ctx.root.add(spikeGroup);
    spikes.push(spikeGroup);
  }
  ctx.partLists.spikes = spikes;

  // 5. Dual Nested Swirling Ember Vortex Ribbons + Dark Volcanic Ash Spiral (y = 0.08..2.65)
  const vortexRibbon = new THREE.Group();
  vortexRibbon.name = 'seismicVortexRibbon';

  const outerHelixGeo = ctx.trackGeo(
    buildHelixVortexRibbonGeo(0.26, 0.94, 0.08, 2.65, 2.25, 0.24, 0.046, 34),
  );
  const innerHelixGeo = ctx.trackGeo(
    buildHelixVortexRibbonGeo(0.16, 0.64, 0.14, 2.48, 2.60, 0.16, 0.032, 30),
  );
  const ashHelixGeo = ctx.trackGeo(
    buildHelixVortexRibbonGeo(0.20, 0.78, 0.10, 2.32, 2.05, 0.11, 0.022, 26),
  );

  const outerHelix = new THREE.Mesh(outerHelixGeo, ctx.primaryMat);
  const innerHelix = new THREE.Mesh(innerHelixGeo, ctx.secondaryMat);
  innerHelix.rotation.y = Math.PI;
  const ashHelix = new THREE.Mesh(ashHelixGeo, ctx.darkCoreMat);
  ashHelix.rotation.y = Math.PI * 0.5;

  vortexRibbon.add(outerHelix, innerHelix, ashHelix);
  ctx.root.add(vortexRibbon);
  ctx.parts.vortexRibbon = vortexRibbon;
}

/**
 * Animates the `seismic_slam` hazard across Telegraph (0..0.65), Detonation (0.65..0.85),
 * and Dissipation (0.85..1.00) with staggered basalt spike eruptions and zero allocations.
 */
function animateSeismicSlam(slot: HazardSlot, u: number, t: number): void {
  const p = evalHazardPhase(u);
  const r = slot.radius;
  slot.root.scale.set(r, 1, r);

  const spikeXZ = clamp(2.5 / Math.max(0.5, r), 0.55, 1.12);
  const tele = smoothstep(0, 1, p.telegraph);
  const diss = smoothstep(0, 1, p.dissipate);
  const detOver = clamp(p.detonateOvershoot, 0, 1.18);

  // Crater ember glow intensity strictly clamped <= HAZARD_MAX_HDR (1.80)
  const heatPulse = 0.5 + 0.5 * Math.sin(t * (p.phaseIndex === 1 ? 22 : 10));
  const hdrCap = p.phaseIndex === 0 ? 1.50 : HAZARD_MAX_HDR;
  let pMult = 1.0;
  let sMult = 1.0;
  if (p.phaseIndex === 0) {
    pMult = lerp(0.56, 0.84, tele) + heatPulse * 0.08;
    sMult = lerp(0.52, 0.82, tele) + heatPulse * 0.08;
  } else if (p.phaseIndex === 1) {
    pMult = lerp(0.90, 1.08, p.detonate) + heatPulse * 0.05;
    sMult = lerp(0.88, 1.10, p.detonate) + heatPulse * 0.05;
  } else {
    pMult = lerp(1.02, 0.36, diss);
    sMult = lerp(1.04, 0.30, diss);
  }
  setHazardHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pMult,
    slot.primaryRgb[1] * pMult,
    slot.primaryRgb[2] * pMult,
    hdrCap,
  );
  setHazardHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sMult,
    slot.secondaryRgb[1] * sMult,
    slot.secondaryRgb[2] * sMult,
    hdrCap,
  );

  slot.shadedMat.opacity = clamp(p.visibility * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(p.visibility * (p.phaseIndex === 1 ? 0.94 : 0.86), 0, 1);
  slot.primaryMat.opacity = clamp(p.visibility * (p.phaseIndex === 1 ? 0.95 : 0.78), 0, 1);
  slot.secondaryMat.opacity = clamp(p.visibility * (p.phaseIndex === 1 ? 0.94 : 0.74), 0, 1);

  // 1. Animate Crater Rim, Magma Basin, and Radial Fissures
  const craterRim = slot.parts.craterRim;
  if (craterRim) {
    const rimY = p.phaseIndex === 0
      ? lerp(0.52, 0.96, tele)
      : p.phaseIndex === 1
        ? lerp(0.96, 1.28, p.detonate)
        : lerp(1.22, 0.44, diss);
    craterRim.scale.set(1, Math.max(0.25, rimY), 1);
  }

  const craterMagma = slot.parts.craterMagma;
  if (craterMagma) {
    const mScaleY = p.phaseIndex === 0
      ? lerp(0.60, 1.15, tele) + heatPulse * 0.16
      : p.phaseIndex === 1
        ? lerp(1.15, 1.75, p.detonate)
        : lerp(1.60, 0.42, diss);
    craterMagma.scale.set(1, Math.max(0.25, mScaleY), 1);
  }

  const craterFissures = slot.parts.craterFissures;
  if (craterFissures) {
    const fExpand = p.phaseIndex === 0
      ? lerp(0.86, 1.02, tele)
      : p.phaseIndex === 1
        ? lerp(1.02, 1.06, p.detonate)
        : lerp(1.05, 0.90, diss);
    const fHeight = p.phaseIndex === 0
      ? lerp(0.65, 1.32, tele) + heatPulse * 0.18
      : p.phaseIndex === 1
        ? lerp(1.32, 1.82, p.detonate)
        : lerp(1.65, 0.45, diss);
    craterFissures.scale.set(fExpand, Math.max(0.25, fHeight), fExpand);
  }

  // 2. Animate All 12 Erupting Beveled Basalt/Magma Rock Spikes
  const spikes = slot.partLists.spikes;
  if (spikes) {
    const rawDet = p.phaseIndex === 1 ? clamp((u - 0.65) / 0.20, 0, 1) : 0;
    for (let i = 0; i < spikes.length; i++) {
      const spike = spikes[i];
      const data = spike.userData as LsSpikeData;
      const tremor = Math.sin(t * 32 + data.idx * 2.17);

      let sy = 0.10;
      let sxz = spikeXZ;
      let leanNow = data.lean;

      if (p.phaseIndex === 0) {
        // Tremble & peek just above the cracked floor (scale.y = 0.08..0.24)
        sy = clamp(lerp(0.08, 0.24, tele) + tremor * 0.022 * tele, 0.06, 0.28);
        sxz = spikeXZ * lerp(0.76, 0.94, tele);
        leanNow = clamp(data.lean * 0.62 + tremor * 0.028 * tele, 0.04, 0.30);
      } else if (p.phaseIndex === 1) {
        // Staggered explosive skyward eruption with easeOutBack overshoot (scale.y -> 1.18)
        const localD = clamp((rawDet - data.stagger) / Math.max(0.25, 1 - data.stagger), 0, 1);
        const eruptBack = easeOutBack(localD, 1.95);
        const eruptExpo = easeOutExpo(localD);
        sy = clamp(lerp(0.22, 1.04, eruptBack), 0.14, 1.18);
        sxz = Math.min(1.15, spikeXZ * lerp(0.94, 1.06, eruptExpo));
        leanNow = clamp(lerp(data.lean * 0.62, data.lean, eruptExpo), 0.04, 0.30);
      } else {
        // Sink & cool smoothly back into the fractured crater
        sy = clamp(lerp(1.04, 0.12, diss), 0.08, 1.18);
        sxz = spikeXZ * lerp(1.05, 0.72, diss);
        leanNow = clamp(lerp(data.lean, data.lean * 0.45, diss), 0.04, 0.30);
      }

      spike.position.y = 0.032;
      spike.rotation.z = -leanNow;
      spike.scale.set(sxz, sy, sxz);
    }
  }

  // 3. Animate Swirling Ember Vortex Ribbon
  const vortexRibbon = slot.parts.vortexRibbon;
  if (vortexRibbon) {
    if (p.phaseIndex === 0) {
      const vXZ = lerp(0.56, 0.84, tele);
      const vY = lerp(0.18, 0.36, tele);
      vortexRibbon.position.y = 0.02;
      vortexRibbon.scale.set(vXZ, vY, vXZ);
      vortexRibbon.rotation.y = t * (2.2 + tele * 2.8);
    } else if (p.phaseIndex === 1) {
      const vXZ = lerp(0.84, 1.12, p.detonate);
      const vY = lerp(0.36, 1.16, Math.min(1.06, detOver));
      vortexRibbon.position.y = 0.04;
      vortexRibbon.scale.set(vXZ, vY, vXZ);
      vortexRibbon.rotation.y = t * 6.4 + p.detonate * 2.6;
    } else {
      const vXZ = lerp(1.12, 0.60, diss);
      const vY = lerp(1.12, 0.42, diss);
      vortexRibbon.position.y = lerp(0.04, 0.44, diss);
      vortexRibbon.scale.set(vXZ, vY, vXZ);
      vortexRibbon.rotation.y = t * 4.4 + diss * 2.0;
    }
  }
}

// ============================================================================
// 4. Pooled BossHazardView Controller
// ============================================================================

export class BossHazardView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: HazardSlot[] = [];
  private readonly slotsByKind: Record<HazardKind, HazardSlot[]> = {
    judgement_pillar: [],
    void_rift: [],
    lance_grid: [],
    seismic_slam: [],
  };
  private spawnCounter = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'bossHazardView';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));

    let nextId = 0;
    for (let k = 0; k < HAZARD_KINDS.length; k++) {
      const kind = HAZARD_KINDS[k];
      const def = HAZARD_DEFAULTS[kind];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `hazard_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        // Per-slot materials so concurrent hazards fade & tint independently with zero runtime allocs
        const slotShadedMat = trackMat(shadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.92,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setHazardHDR(primaryMat.color, def.primaryHdr[0], def.primaryHdr[1], def.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.80,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setHazardHDR(secondaryMat.color, def.secondaryHdr[0], def.secondaryHdr[1], def.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.05, 0.03, 0.08),
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: HazardBuildCtx = {
          root,
          shadedMat: slotShadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          trackGeo,
          parts,
          partLists,
        };

        switch (kind) {
          case 'judgement_pillar':
            buildJudgementPillarSlot(ctx);
            break;
          case 'void_rift':
            buildVoidRiftSlot(ctx);
            break;
          case 'lance_grid':
            buildLanceGridSlot(ctx);
            break;
          case 'seismic_slam':
            buildSeismicSlamSlot(ctx);
            break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: HazardSlot = {
          id: nextId++,
          kind,
          root,
          shadedMat: slotShadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          parts,
          partLists,
          active: false,
          age: 0,
          duration: def.duration,
          radius: def.radius,
          yaw: 0,
          spawnOrder: 0,
          primaryRgb: [def.primaryHdr[0], def.primaryHdr[1], def.primaryHdr[2]],
          secondaryRgb: [def.secondaryHdr[0], def.secondaryHdr[1], def.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  /** Spawns (or recycles) a pooled sculpted arena hazard at (x, y, z) and returns its slot id. */
  spawn(
    kind: HazardKind,
    x: number,
    y: number,
    z: number,
    opts?: HazardSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return -1;

    let slot: HazardSlot | null = null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        slot = pool[i];
        break;
      }
    }
    if (!slot) {
      // Recycle oldest active slot of this kind (strictly zero allocations)
      slot = pool[0];
      for (let i = 1; i < pool.length; i++) {
        if (pool[i].spawnOrder < slot.spawnOrder) slot = pool[i];
      }
    }

    const def = HAZARD_DEFAULTS[kind];
    slot.active = true;
    slot.age = 0;
    slot.duration = clamp(opts?.duration ?? def.duration, 0.25, 12);
    slot.radius = clamp(opts?.radius ?? def.radius, 0.5, 12);
    slot.yaw = opts?.yaw ?? 0;
    slot.spawnOrder = ++this.spawnCounter;

    const pRgb = resolveColorOverride(opts?.color, def.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (opts?.color !== undefined) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.85, 0, HAZARD_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.85, 0, HAZARD_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.85, 0, HAZARD_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = def.secondaryHdr[0];
      slot.secondaryRgb[1] = def.secondaryHdr[1];
      slot.secondaryRgb[2] = def.secondaryHdr[2];
    }

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, 0, this.lastTime);
    return slot.id;
  }

  private animateSlot(slot: HazardSlot, u: number, t: number): void {
    switch (slot.kind) {
      case 'judgement_pillar':
        animateJudgementPillar(slot, u, t);
        break;
      case 'void_rift':
        animateVoidRift(slot, u, t);
        break;
      case 'lance_grid':
        animateLanceGrid(slot, u, t);
        break;
      case 'seismic_slam':
        animateSeismicSlam(slot, u, t);
        break;
    }
  }

  /** Advances all active pooled hazards with zero per-frame allocations. */
  update(dt: number, t: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.lastTime = t;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      slot.age += step;
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.age = 0;
        slot.root.visible = false;
        continue;
      }
      const u = clamp(slot.age / slot.duration, 0, 1);
      this.animateSlot(slot, u, t);
    }
  }

  /** Returns the current count of active hazards. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active hazards to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the hazard group from the scene and frees all GPU resources. */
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
