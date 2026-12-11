// Pooled, Zero-Allocation Sculpted 3D Parry-Riposte Finisher, Critical Slash-Rune & Combo-Breaker Impact VFX.
// Covers 4 high-impact combat climax archetypes with real anticipation -> explosive snap (overshoot) -> weighted dissipation:
//   1. `parry_clash`   — Crisp 8-point sculpted golden star-spark cross + twin counter-rotating metallic deflect
//                        shock-rings + 10 radial faceted steel-gold shards flying outward along the impact plane
//   2. `crit_cleave`   — Bold 3D swept crescent slash-arc ribbon (dark obsidian ink core + blazing amber-crimson
//                        HDR <= 1.80 leading blade rim) flanked by 6 etched floating rune chevrons & impact spikes
//   3. `riposte_break` — Shattering posture-seal: 8 fractured crystal-gold concentric mandala segments exploding
//                        radially outward from a vertical lance-flash spire & grounded golden shockwave ring
//   4. `void_execute`  — Nightlord / Abyssal finisher: dark-violet spatial tear crescent (deep ink core +
//                        lavender-cyan HDR <= 1.80 rift edge) with 6 reality splinters that implode then rupture
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (faceted star crosses, swept crescent slash ribbons, fractured mandala wedges,
//     jagged spatial tears, beveled shards, lofted lance spires)
//   - Strictly THREE.NormalBlending on every single material (zero additive blowout)
//   - Strictly clamped HDR <= 1.80 (`COMBAT_FINISHER_MAX_HDR = 1.8`) across all phases & custom colorHex overrides
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations (pre-allocated slot pool).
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

export type CombatFinisherKind =
  | 'parry_clash'
  | 'crit_cleave'
  | 'riposte_break'
  | 'void_execute';

export const COMBAT_FINISHER_KINDS: readonly CombatFinisherKind[] = [
  'parry_clash',
  'crit_cleave',
  'riposte_break',
  'void_execute',
];

export const COMBAT_FINISHER_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;

export interface CombatFinisherSpec {
  readonly key: CombatFinisherKind;
  readonly label: string;
  readonly subtitle: string;
  readonly duration: number;
  readonly defaultRadius: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
}

export const COMBAT_FINISHER_SPECS: readonly CombatFinisherSpec[] = [
  {
    key: 'parry_clash',
    label: 'Parry Clash',
    subtitle: '8-Point Spark Cross & Deflect Shards',
    duration: 0.72,
    defaultRadius: 1.35,
    primaryHdr: [1.76, 1.34, 0.34],
    secondaryHdr: [1.74, 1.60, 0.96],
  },
  {
    key: 'crit_cleave',
    label: 'Critical Cleave',
    subtitle: 'Dark-Core Crescent Slash & Rune Chevrons',
    duration: 0.78,
    defaultRadius: 1.65,
    primaryHdr: [1.76, 0.56, 0.18],
    secondaryHdr: [1.74, 1.24, 0.32],
  },
  {
    key: 'riposte_break',
    label: 'Riposte Break',
    subtitle: 'Shattering Mandala Seal & Lance Spire',
    duration: 0.96,
    defaultRadius: 1.75,
    primaryHdr: [1.76, 1.26, 0.32],
    secondaryHdr: [1.74, 0.76, 0.24],
  },
  {
    key: 'void_execute',
    label: 'Void Execute',
    subtitle: 'Nightlord Spatial Tear & Reality Splinters',
    duration: 0.92,
    defaultRadius: 1.60,
    primaryHdr: [1.34, 0.54, 1.78],
    secondaryHdr: [0.46, 1.54, 1.78],
  },
];

const SPEC_BY_KIND = new Map<CombatFinisherKind, CombatFinisherSpec>(
  COMBAT_FINISHER_SPECS.map((s) => [s.key, s]),
);

// ============================================================================
// 1. sRGB-to-Linear Vertex Decoding & Shared Sculpted Finisher Geometry Helpers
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

/** Strictly clamps every HDR channel to <= COMBAT_FINISHER_MAX_HDR (1.80). */
function setFinisherHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = COMBAT_FINISHER_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, COMBAT_FINISHER_MAX_HDR));
}

function resolveFinisherColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, COMBAT_FINISHER_MAX_HDR),
      clamp(fallback[1], 0, COMBAT_FINISHER_MAX_HDR),
      clamp(fallback[2], 0, COMBAT_FINISHER_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.74 / peak, 2.4);
  return [
    clamp(lin[0] * boost, 0, COMBAT_FINISHER_MAX_HDR),
    clamp(lin[1] * boost, 0, COMBAT_FINISHER_MAX_HDR),
    clamp(lin[2] * boost, 0, COMBAT_FINISHER_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeFinisherSculptedGeo(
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
  const aoStrength = opts.aoStrength ?? 0.24;
  const rimPower = opts.rimPower ?? 1.80;
  const rimStrength = opts.rimStrength ?? 0.48;
  const metallicSpec = opts.metallicSpec ?? 0.40;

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
function buildFinisherLoftGeo(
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
    metallicSpec: opts.metallicSpec ?? 0.40,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeFinisherSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.40,
  });
}

/**
 * Builds a faceted beveled ring lying in the XY plane (front facing +Z) with optional radial crest.
 */
function buildFinisherRingXYGeo(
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
    return bakeFinisherSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.48,
    });
  }
  return geo;
}

/**
 * Builds a beveled 3D swept crescent slash-arc blade lying in the XY plane from startAngle to endAngle,
 * tapering sharply at both tips with a diamond blade cross-section (`innerR..outerR`).
 */
function buildSweptCrescentArcGeo(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  halfThick: number,
  segs = 24,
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
    // Smooth crescent blade width profile: razor tips at u=0 & u=1, broad belly near u=0.55
    const belly = Math.pow(Math.sin(u * Math.PI), 0.72);
    const width = (outerR - innerR) * belly;
    const rOut = outerR - (1 - belly) * (outerR - innerR) * 0.16;
    const rIn = Math.max(0.02, rOut - Math.max(0.008, width));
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
  if (opts.shade) {
    return bakeFinisherSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.44,
    });
  }
  return geo;
}

/**
 * Builds a sculpted beveled rune chevron / directional spark shard pointing along +X in XY.
 */
function buildFinisherChevronGeo(
  length: number,
  width: number,
  depth: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const positions = [
    hl, 0, 0,            // 0: front razor tip (+X)
    -hl * 0.14, hw, 0,   // 1: upper wing
    -hl, hw * 0.45, 0,   // 2: upper tail
    -hl * 0.42, 0, 0,    // 3: inner chevron notch
    -hl, -hw * 0.45, 0,  // 4: lower tail
    -hl * 0.14, -hw, 0,  // 5: lower wing
    hl * 0.12, 0, hd,    // 6: front ridge peak
    hl * 0.12, 0, -hd,   // 7: back ridge peak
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
  if (shade) {
    return bakeFinisherSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.48,
    });
  }
  return geo;
}

/**
 * Evaluates the 3 canonical combat finisher lifecycle weights for normalized lifetime u in [0..1]:
 * - Anticipation / Hitstop Compression: 0.00 <= u < 0.16
 * - Explosive Snap + Overshoot:         0.16 <= u < 0.56
 * - Weighted Dissipation:               0.56 <= u <= 1.00
 */
function evalFinisherPhase(u: number): {
  anticipation: number;
  snap: number;
  snapOvershoot: number;
  dissipate: number;
  visibility: number;
  phaseIndex: 0 | 1 | 2;
} {
  const c = clamp(u, 0, 1);
  if (c < 0.16) {
    const a = c / 0.16;
    return {
      anticipation: smoothstep(0, 1, a),
      snap: 0,
      snapOvershoot: 0,
      dissipate: 0,
      visibility: lerp(0.36, 1.0, smoothstep(0, 0.35, a)),
      phaseIndex: 0,
    };
  }
  if (c < 0.56) {
    const s = (c - 0.16) / 0.40;
    return {
      anticipation: 1 - smoothstep(0, 0.22, s),
      snap: easeOutExpo(s),
      snapOvershoot: easeOutBack(s, 1.95),
      dissipate: 0,
      visibility: 1.0,
      phaseIndex: 1,
    };
  }
  const d = (c - 0.56) / 0.44;
  return {
    anticipation: 0,
    snap: 1 - smoothstep(0, 1, d),
    snapOvershoot: lerp(1.0, 0.28, smoothstep(0, 1, d)),
    dissipate: d,
    visibility: Math.pow(Math.max(0, 1 - d), 1.45),
    phaseIndex: 2,
  };
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface CombatFinisherSlot {
  readonly id: number;
  readonly kind: CombatFinisherKind;
  readonly spec: CombatFinisherSpec;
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

interface CombatFinisherBuildCtx {
  readonly kind: CombatFinisherKind;
  readonly spec: CombatFinisherSpec;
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
// 3. Sculpted Finisher Builders & Animators (Spliced from B16 Artisans)
// ============================================================================

// ----------------------------------------------------------------------------
// B16 Part 1: Parry Clash (`parry_clash`) & Critical Cleave (`crit_cleave`)
// Spliced directly into Section 3 of src/render/combatFinisherVfx.ts.
// ----------------------------------------------------------------------------

interface PcShardMeta {
  readonly angle: number;
  readonly speed: number;
  readonly zFan: number;
  readonly spinSpeed: number;
  readonly scaleBase: number;
  readonly wobblePhase: number;
}

interface PcChevronMeta {
  readonly baseAngle: number;
  readonly baseRadius: number;
  readonly flareRadius: number;
  readonly tangentSweep: number;
  readonly zOffset: number;
  readonly scaleBase: number;
  readonly isOuter: boolean;
}

interface PcSpikeMeta {
  readonly angle: number;
  readonly baseRadius: number;
  readonly speed: number;
  readonly zFan: number;
  readonly scaleBase: number;
  readonly rollBase: number;
}

/**
 * Builds a razor-tapered faceted lance-ray pointing along +X with diamond cross-section.
 */
function pcBuildLanceRayGeo(
  length: number,
  halfWidth: number,
  halfDepth: number,
  rootOffset = 0,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const x0 = rootOffset;
  const xMid = rootOffset + length * 0.22;
  const xTip = rootOffset + length;
  const xRidge = rootOffset + length * 0.19;

  const positions = [
    x0, 0, 0,             // 0: root point
    xMid, halfWidth, 0,   // 1: upper faceted shoulder
    xTip, 0, 0,           // 2: razor needle tip
    xMid, -halfWidth, 0,  // 3: lower faceted shoulder
    xRidge, 0, halfDepth, // 4: front spine ridge (+Z)
    xRidge, 0, -halfDepth,// 5: back spine ridge (-Z)
  ];
  const indices = [
    4, 0, 3, 4, 3, 2, 4, 2, 1, 4, 1, 0,
    5, 3, 0, 5, 2, 3, 5, 1, 2, 5, 0, 1,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeFinisherSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: shade.metallicSpec ?? 0.58,
    });
  }
  return geo;
}

/**
 * Builds a central faceted 8-point obsidian-gold clash medallion lying in the XY plane.
 */
function pcBuildClashMedallionGeo(
  outerR: number,
  innerR: number,
  halfDepth: number,
  points = 8,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const ringCount = points * 2;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * TAU;
    const r = i % 2 === 0 ? outerR : innerR;
    positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
  }
  const frontCenter = ringCount;
  const backCenter = ringCount + 1;
  positions.push(0, 0, halfDepth);
  positions.push(0, 0, -halfDepth);

  for (let i = 0; i < ringCount; i++) {
    const next = (i + 1) % ringCount;
    indices.push(frontCenter, i, next);
    indices.push(backCenter, next, i);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeFinisherSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.64,
    });
  }
  return geo;
}

/**
 * Builds a faceted steel-and-gold diamond/wedge spark shard pointing along +X.
 */
function pcBuildSparkShardGeo(
  length: number,
  halfWidth: number,
  halfDepth: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const positions = [
    length * 0.56, 0, 0,                  // 0: razor front tip (+X)
    length * 0.04, halfWidth, 0,          // 1: upper bevel shoulder
    -length * 0.44, halfWidth * 0.36, 0,  // 2: upper tail barb
    -length * 0.22, 0, 0,                 // 3: rear tail notch
    -length * 0.44, -halfWidth * 0.36, 0, // 4: lower tail barb
    length * 0.04, -halfWidth, 0,         // 5: lower bevel shoulder
    length * 0.12, 0, halfDepth,          // 6: front faceted spine (+Z)
    length * 0.12, 0, -halfDepth,         // 7: back faceted spine (-Z)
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
  if (shade) {
    return bakeFinisherSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.66,
    });
  }
  return geo;
}

/**
 * Builds a razor-swept directional impact spike fin pointing along +X.
 */
function pcBuildSpikeFinGeo(
  length: number,
  halfWidth: number,
  halfDepth: number,
): THREE.BufferGeometry {
  return pcBuildLanceRayGeo(length, halfWidth, halfDepth, 0);
}

// ----------------------------------------------------------------------------
// 3A. Parry Clash (`parry_clash`)
// ----------------------------------------------------------------------------

function buildParryClashSlot(ctx: CombatFinisherBuildCtx): void {
  // 1. 8-Point Sculpted Golden Star-Spark Cross (`ctx.parts.sparkCross`)
  const sparkCross = new THREE.Group();
  sparkCross.name = 'parrySparkCross';

  // Cardinal lance-ray geometries (dark obsidian core spine proud in Z, framed by blazing gold-white blades)
  const cardCoreGeo = ctx.trackGeo(pcBuildLanceRayGeo(0.84, 0.036, 0.036, 0.04));
  const cardInnerGeo = ctx.trackGeo(pcBuildLanceRayGeo(1.06, 0.072, 0.022, 0.03));
  const cardOuterGeo = ctx.trackGeo(pcBuildLanceRayGeo(1.22, 0.104, 0.012, 0.02));
  const cardCollarGeo = ctx.trackGeo(
    pcBuildLanceRayGeo(0.30, 0.064, 0.032, 0.06, {
      baseHex: 0x262936,
      rimHex: 0xf4cf72,
      metallicSpec: 0.64,
    }),
  );

  for (let i = 0; i < 4; i++) {
    const ray = new THREE.Group();
    ray.name = `parryCardinalRay_${i}`;
    ray.rotation.z = i * (Math.PI * 0.5);
    // Subtle heroic elongation on the vertical axis vs horizontal
    const axisScale = i % 2 === 1 ? 1.05 : 0.96;
    ray.scale.set(axisScale, 1, 1);

    const outerBlade = new THREE.Mesh(cardOuterGeo, ctx.primaryMat);
    outerBlade.renderOrder = 2;
    const innerBlade = new THREE.Mesh(cardInnerGeo, ctx.secondaryMat);
    innerBlade.renderOrder = 3;
    const coreSpine = new THREE.Mesh(cardCoreGeo, ctx.darkCoreMat);
    coreSpine.renderOrder = 1;
    const hiltCollar = new THREE.Mesh(cardCollarGeo, ctx.shadedMat);
    hiltCollar.renderOrder = 1;

    ray.add(outerBlade, innerBlade, coreSpine, hiltCollar);
    sparkCross.add(ray);
  }

  // 4 bold diagonal cross-sparks (±45°, ±135°) lengthened so all 8 rays pierce proudly past the outer deflect ring
  const diagCoreGeo = ctx.trackGeo(pcBuildLanceRayGeo(0.69, 0.027, 0.029, 0.05));
  const diagInnerGeo = ctx.trackGeo(pcBuildLanceRayGeo(0.91, 0.052, 0.018, 0.04));
  const diagOuterGeo = ctx.trackGeo(pcBuildLanceRayGeo(1.05, 0.074, 0.011, 0.03));

  for (let i = 0; i < 4; i++) {
    const diag = new THREE.Group();
    diag.name = `parryDiagonalRay_${i}`;
    diag.rotation.z = Math.PI * 0.25 + i * (Math.PI * 0.5);

    const dOuter = new THREE.Mesh(diagOuterGeo, ctx.primaryMat);
    dOuter.renderOrder = 2;
    const dInner = new THREE.Mesh(diagInnerGeo, ctx.secondaryMat);
    dInner.renderOrder = 3;
    const dCore = new THREE.Mesh(diagCoreGeo, ctx.darkCoreMat);
    dCore.renderOrder = 1;

    diag.add(dOuter, dInner, dCore);
    sparkCross.add(diag);
  }

  // Central faceted obsidian-gold clash medallion (`ctx.shadedMat`) + dark obsidian jewel core + gold halo bezel
  const medallionGeo = ctx.trackGeo(
    pcBuildClashMedallionGeo(0.18, 0.115, 0.046, 8, {
      baseHex: 0x262432,
      rimHex: 0xf6d378,
      metallicSpec: 0.68,
    }),
  );
  const medallionMesh = new THREE.Mesh(medallionGeo, ctx.shadedMat);
  medallionMesh.renderOrder = 1;

  const medallionCoreGeo = ctx.trackGeo(pcBuildClashMedallionGeo(0.088, 0.056, 0.054, 4));
  const medallionCoreMesh = new THREE.Mesh(medallionCoreGeo, ctx.darkCoreMat);
  medallionCoreMesh.rotation.z = Math.PI * 0.25;
  medallionCoreMesh.renderOrder = 1;

  const medallionRimGeo = ctx.trackGeo(buildFinisherRingXYGeo(0.145, 0.195, 0.020, 16, {
    crestFreq: 8,
    crestAmp: 0.06,
  }));
  const medallionRimMesh = new THREE.Mesh(medallionRimGeo, ctx.secondaryMat);
  medallionRimMesh.renderOrder = 3;

  sparkCross.add(medallionMesh, medallionCoreMesh, medallionRimMesh);
  ctx.root.add(sparkCross);
  ctx.parts.sparkCross = sparkCross;

  // 2. Twin Counter-Rotating Metallic Deflect Shock-Rings
  const shockRingOuter = new THREE.Group();
  shockRingOuter.name = 'parryShockRingOuter';

  const outerSteelGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.72, 0.90, 0.044, 32, {
      crestFreq: 8,
      crestAmp: 0.05,
      shade: { baseHex: 0x2c303e, rimHex: 0xf5cc6d, metallicSpec: 0.66 },
    }),
  );
  const outerBevelGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.86, 0.96, 0.022, 32, {
      crestFreq: 8,
      crestAmp: 0.055,
    }),
  );
  const outerDarkGrooveGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.68, 0.75, 0.036, 32, {
      crestFreq: 8,
      crestAmp: 0.045,
    }),
  );

  const outerSteelMesh = new THREE.Mesh(outerSteelGeo, ctx.shadedMat);
  outerSteelMesh.renderOrder = 1;
  const outerDarkMesh = new THREE.Mesh(outerDarkGrooveGeo, ctx.darkCoreMat);
  outerDarkMesh.renderOrder = 1;
  const outerBevelMesh = new THREE.Mesh(outerBevelGeo, ctx.primaryMat);
  outerBevelMesh.renderOrder = 2;

  shockRingOuter.add(outerSteelMesh, outerDarkMesh, outerBevelMesh);
  ctx.root.add(shockRingOuter);
  ctx.parts.shockRingOuter = shockRingOuter;

  const shockRingInner = new THREE.Group();
  shockRingInner.name = 'parryShockRingInner';

  const innerRippleGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.42, 0.54, 0.026, 28, {
      crestFreq: 12,
      crestAmp: 0.065,
    }),
  );
  const innerCollarGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.36, 0.43, 0.034, 28, {
      crestFreq: 6,
      crestAmp: 0.04,
      shade: { baseHex: 0x1d1c28, rimHex: 0xebbd5e, metallicSpec: 0.60 },
    }),
  );

  const innerCollarMesh = new THREE.Mesh(innerCollarGeo, ctx.shadedMat);
  innerCollarMesh.renderOrder = 1;
  const innerRippleMesh = new THREE.Mesh(innerRippleGeo, ctx.secondaryMat);
  innerRippleMesh.renderOrder = 3;

  shockRingInner.add(innerCollarMesh, innerRippleMesh);
  ctx.root.add(shockRingInner);
  ctx.parts.shockRingInner = shockRingInner;

  // 3. 10 Radial Faceted Steel-Gold Shards (`ctx.partLists.shards` — EXACTLY 10)
  const shardBodyGeoA = ctx.trackGeo(
    pcBuildSparkShardGeo(0.24, 0.056, 0.034, {
      baseHex: 0x343a49,
      rimHex: 0xf7d67b,
      metallicSpec: 0.68,
    }),
  );
  const shardBodyGeoB = ctx.trackGeo(
    pcBuildSparkShardGeo(0.19, 0.046, 0.028, {
      baseHex: 0x2a2d3a,
      rimHex: 0xf2bf58,
      metallicSpec: 0.64,
    }),
  );
  const shardNeedleGeo = ctx.trackGeo(pcBuildLanceRayGeo(0.32, 0.024, 0.014, 0));
  const shardDarkSpineGeo = ctx.trackGeo(pcBuildLanceRayGeo(0.18, 0.018, 0.024, 0));

  const shards: THREE.Object3D[] = [];
  for (let i = 0; i < 10; i++) {
    const shard = new THREE.Group();
    shard.name = `parryShard_${i}`;

    const bodyMesh = new THREE.Mesh(i % 2 === 0 ? shardBodyGeoA : shardBodyGeoB, ctx.shadedMat);
    bodyMesh.renderOrder = 1;

    // Glowing trailing ember needle pointing backward along -X behind the flying shard
    const trailNeedle = new THREE.Mesh(shardNeedleGeo, ctx.primaryMat);
    trailNeedle.rotation.z = Math.PI;
    trailNeedle.position.x = -0.02;
    trailNeedle.renderOrder = 2;

    const darkSliver = new THREE.Mesh(shardDarkSpineGeo, ctx.darkCoreMat);
    darkSliver.rotation.z = Math.PI;
    darkSliver.position.x = 0.02;
    darkSliver.renderOrder = 1;

    shard.add(bodyMesh, trailNeedle, darkSliver);

    // Deterministic asymmetric burst angles around full 360° XY plane
    const angle = (i / 10) * TAU + (i % 2 === 0 ? 0.14 : -0.11);
    const speed = 0.86 + ((i * 7) % 5) * 0.075;
    const zFan = (((i % 5) - 2) * 0.085) + (i % 2 === 0 ? 0.04 : -0.03);
    const spinSpeed = (i % 2 === 0 ? 1 : -1) * (4.2 + (i % 4) * 1.15);
    const scaleBase = 0.86 + (i % 3) * 0.16;

    const meta: PcShardMeta = {
      angle,
      speed,
      zFan,
      spinSpeed,
      scaleBase,
      wobblePhase: i * 1.17,
    };
    shard.userData.pcShard = meta;
    ctx.root.add(shard);
    shards.push(shard);
  }
  ctx.partLists.shards = shards;
}

function animateParryClash(slot: CombatFinisherSlot, u: number, t: number): void {
  const phase = evalFinisherPhase(u);
  const rad = slot.radius;
  const sparkCross = slot.parts.sparkCross;
  const shockRingOuter = slot.parts.shockRingOuter;
  const shockRingInner = slot.parts.shockRingInner;
  const shards = slot.partLists.shards;

  const pR = slot.primaryRgb[0];
  const pG = slot.primaryRgb[1];
  const pB = slot.primaryRgb[2];
  const sR = slot.secondaryRgb[0];
  const sG = slot.secondaryRgb[1];
  const sB = slot.secondaryRgb[2];

  if (phase.phaseIndex === 0) {
    // Anticipation (0..0.16): crisp hitstop compression
    const a = phase.anticipation;
    const vis = phase.visibility;

    const crossScale = lerp(0.50, 0.32, a) * rad;
    if (sparkCross) {
      sparkCross.scale.set(crossScale, crossScale, crossScale);
      sparkCross.rotation.set(0, 0, -0.18 * a);
      sparkCross.position.set(0, 0, 0.02 * rad);
    }
    if (shockRingOuter) {
      const sOut = lerp(0.42, 0.30, a) * rad;
      shockRingOuter.scale.set(sOut, sOut, sOut);
      shockRingOuter.rotation.set(0, 0, -0.22 * a);
      shockRingOuter.position.set(0, 0, 0);
    }
    if (shockRingInner) {
      const sIn = lerp(0.48, 0.32, a) * rad;
      shockRingInner.scale.set(sIn, sIn, sIn);
      shockRingInner.rotation.set(0, 0, 0.28 * a);
      shockRingInner.position.set(0, 0, 0.02 * rad);
    }

    if (shards) {
      const rPoise = lerp(0.22, 0.16, a) * rad;
      for (let i = 0; i < shards.length; i++) {
        const shard = shards[i];
        const m = shard.userData.pcShard as PcShardMeta;
        const ca = Math.cos(m.angle);
        const sa = Math.sin(m.angle);
        shard.position.set(ca * rPoise, sa * rPoise, m.zFan * 0.12 * rad);
        const sc = lerp(0.45, 0.62, a) * m.scaleBase * rad;
        shard.scale.set(sc * 0.85, sc, sc);
        shard.rotation.set(0, 0, m.angle);
      }
    }

    const hdrGain = lerp(0.64, 0.84, a);
    setFinisherHDR(slot.primaryMat.color, pR * hdrGain, pG * hdrGain, pB * hdrGain, 1.50);
    setFinisherHDR(slot.secondaryMat.color, sR * hdrGain, sG * hdrGain, sB * hdrGain, 1.50);
    slot.primaryMat.opacity = 0.84 * vis;
    slot.secondaryMat.opacity = 0.88 * vis;
    slot.darkCoreMat.opacity = 0.94 * vis;
    slot.shadedMat.opacity = 0.94 * vis;
    return;
  }

  if (phase.phaseIndex === 1) {
    // Explosive Snap + Overshoot (0.16..0.56)
    const snap = phase.snap;
    const over = phase.snapOvershoot;
    const tremor = Math.sin(t * 52) * 0.024 * (1 - snap);

    if (sparkCross) {
      // Peaks around ~1.18 * rad via easeOutBack overshoot
      const crossScale = lerp(0.32, 1.07, over) * rad;
      sparkCross.scale.set(crossScale, crossScale, lerp(0.65, 1.05, snap) * rad);
      sparkCross.rotation.set(0, 0, lerp(-0.18, 0.12, snap) + tremor);
      sparkCross.position.set(0, 0, lerp(0.02, 0.07, snap) * rad);
    }
    if (shockRingOuter) {
      const sOut = lerp(0.30, 1.08, over) * rad;
      shockRingOuter.scale.set(sOut, sOut, lerp(0.70, 1.0, snap) * rad);
      shockRingOuter.rotation.set(0, 0, -0.22 + snap * 1.72);
      shockRingOuter.position.set(0, 0, 0.05 * snap * rad);
    }
    if (shockRingInner) {
      const sIn = lerp(0.32, 1.02, over) * rad;
      shockRingInner.scale.set(sIn, sIn, lerp(0.70, 1.0, snap) * rad);
      shockRingInner.rotation.set(0, 0, 0.28 - snap * 2.42);
      shockRingInner.position.set(0, 0, 0.10 * snap * rad);
    }

    if (shards) {
      for (let i = 0; i < shards.length; i++) {
        const shard = shards[i];
        const m = shard.userData.pcShard as PcShardMeta;
        const rDist = lerp(0.25, 1.28 * m.speed, snap) * rad;
        const ca = Math.cos(m.angle);
        const sa = Math.sin(m.angle);
        shard.position.set(ca * rDist, sa * rDist, m.zFan * snap * rad);

        const stretch = 1 + (1 - snap) * 0.52;
        const sc = lerp(0.68, 1.02, over) * m.scaleBase * rad;
        shard.scale.set(sc * stretch, sc, sc);
        shard.rotation.set(m.spinSpeed * snap, 0, m.angle);
      }
    }

    const flashGain = lerp(1.06, 0.94, snap);
    setFinisherHDR(
      slot.primaryMat.color,
      pR * flashGain,
      pG * flashGain,
      pB * flashGain,
      COMBAT_FINISHER_MAX_HDR,
    );
    setFinisherHDR(
      slot.secondaryMat.color,
      sR * flashGain,
      sG * flashGain,
      sB * flashGain,
      COMBAT_FINISHER_MAX_HDR,
    );
    slot.primaryMat.opacity = 0.96;
    slot.secondaryMat.opacity = 0.94;
    slot.darkCoreMat.opacity = 0.96;
    slot.shadedMat.opacity = 0.98;
    return;
  }

  // Weighted Dissipation (0.56..1.00)
  const d = phase.dissipate;
  const easeD = smoothstep(0, 1, d);
  const driftD = easeOutExpo(d);
  const vis = phase.visibility;

  if (sparkCross) {
    // Narrows into razor-fine golden glint needles
    const sx = lerp(1.08, 0.44, easeD) * rad;
    const sy = lerp(1.08, 0.22, easeD) * rad;
    const sz = lerp(1.0, 0.28, easeD) * rad;
    sparkCross.scale.set(sx, sy, sz);
    sparkCross.rotation.set(0, 0, 0.12 + easeD * 0.26);
    sparkCross.position.set(0, 0, lerp(0.07, 0.11, easeD) * rad);
  }
  if (shockRingOuter) {
    const sOut = lerp(1.08, 1.42, easeD) * rad;
    shockRingOuter.scale.set(sOut, sOut, lerp(1.0, 0.36, easeD) * rad);
    shockRingOuter.rotation.set(0, 0, 1.50 + easeD * 0.85);
    shockRingOuter.position.set(0, 0, lerp(0.05, 0.12, easeD) * rad);
  }
  if (shockRingInner) {
    const sIn = lerp(1.02, 1.36, easeD) * rad;
    shockRingInner.scale.set(sIn, sIn, lerp(1.0, 0.32, easeD) * rad);
    shockRingInner.rotation.set(0, 0, -2.14 - easeD * 1.15);
    shockRingInner.position.set(0, 0, lerp(0.10, 0.18, easeD) * rad);
  }

  if (shards) {
    const gravY = -0.18 * d * d * rad;
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const m = shard.userData.pcShard as PcShardMeta;
      const rDist = lerp(1.28, 1.56, driftD) * m.speed * rad;
      const ca = Math.cos(m.angle);
      const sa = Math.sin(m.angle);
      shard.position.set(
        ca * rDist,
        sa * rDist + gravY,
        m.zFan * lerp(1.0, 1.32, driftD) * rad,
      );
      const sc = lerp(1.0, 0.20, easeD) * m.scaleBase * rad;
      shard.scale.set(sc * lerp(1.0, 0.72, easeD), sc, sc);
      shard.rotation.set(m.spinSpeed * (1 + easeD * 0.65), 0, m.angle);
    }
  }

  const coolGain = lerp(0.94, 0.34, easeD);
  setFinisherHDR(
    slot.primaryMat.color,
    pR * coolGain,
    pG * coolGain,
    pB * coolGain,
    COMBAT_FINISHER_MAX_HDR,
  );
  setFinisherHDR(
    slot.secondaryMat.color,
    sR * coolGain,
    sG * coolGain,
    sB * coolGain,
    COMBAT_FINISHER_MAX_HDR,
  );
  slot.primaryMat.opacity = 0.94 * vis;
  slot.secondaryMat.opacity = 0.90 * vis;
  slot.darkCoreMat.opacity = 0.94 * vis;
  slot.shadedMat.opacity = 0.96 * vis;
}

// ----------------------------------------------------------------------------
// 3B. Critical Cleave (`crit_cleave`)
// ----------------------------------------------------------------------------

function buildCritCleaveSlot(ctx: CombatFinisherBuildCtx): void {
  // Iconic diagonal slash plane carrier centered at (0, 0, 0)
  const slashPlane = new THREE.Group();
  slashPlane.name = 'critCleavePlane';
  slashPlane.rotation.set(0.18, 0.0, -0.46);
  ctx.root.add(slashPlane);
  ctx.parts.slashPlane = slashPlane;

  // 1. Bold 3D Swept Crescent Slash-Arc Ribbon (`ctx.parts.slashArc`)
  const slashArc = new THREE.Group();
  slashArc.name = 'critCleaveSlashArc';

  // Broad sweeping dark-obsidian ink core crescent (`ridgeBias = 0.66` pushes shinogi ridge outward so inner fuller gleams!)
  const darkCoreCrescentGeo = ctx.trackGeo(
    buildSweptCrescentArcGeo(0.46, 0.96, -2.05, 1.35, 0.048, 28, { ridgeBias: 0.66 }),
  );
  const darkCoreMesh = new THREE.Mesh(darkCoreCrescentGeo, ctx.darkCoreMat);
  darkCoreMesh.renderOrder = 1;

  // Outer blazing amber-crimson leading blade rim hugging the outer curve cleanly
  const outerRimCrescentGeo = ctx.trackGeo(
    buildSweptCrescentArcGeo(0.84, 1.08, -2.08, 1.38, 0.032, 28, { ridgeBias: 0.58 }),
  );
  const outerRimMesh = new THREE.Mesh(outerRimCrescentGeo, ctx.primaryMat);
  outerRimMesh.renderOrder = 2;

  // Inner golden fuller streak inlay gleaming cleanly on both blade faces
  const innerFullerGeo = ctx.trackGeo(
    buildSweptCrescentArcGeo(0.50, 0.62, -1.85, 1.18, 0.022, 24, { ridgeBias: 0.50 }),
  );
  const innerFullerMesh = new THREE.Mesh(innerFullerGeo, ctx.secondaryMat);
  innerFullerMesh.renderOrder = 3;

  slashArc.add(darkCoreMesh, outerRimMesh, innerFullerMesh);
  slashPlane.add(slashArc);
  ctx.parts.slashArc = slashArc;

  // 2. 6 Etched Floating Rune Chevrons (`ctx.partLists.chevrons` — EXACTLY 6)
  const chevBezelGeo = ctx.trackGeo(
    buildFinisherChevronGeo(0.28, 0.175, 0.046, {
      baseHex: 0x251b28,
      rimHex: 0xf4bc52,
      metallicSpec: 0.64,
    }),
  );
  const chevGlyphGeo = ctx.trackGeo(buildFinisherChevronGeo(0.18, 0.098, 0.056));
  const chevNotchGeo = ctx.trackGeo(buildFinisherChevronGeo(0.085, 0.042, 0.062));

  const chevronDefs: readonly PcChevronMeta[] = [
    { baseAngle: -1.48, baseRadius: 1.08, flareRadius: 0.28, tangentSweep: 0.42, zOffset: 0.06, scaleBase: 0.96, isOuter: true },
    { baseAngle: -0.72, baseRadius: 1.14, flareRadius: 0.34, tangentSweep: 0.50, zOffset: -0.05, scaleBase: 1.10, isOuter: true },
    { baseAngle: 0.08, baseRadius: 1.16, flareRadius: 0.36, tangentSweep: 0.56, zOffset: 0.07, scaleBase: 1.14, isOuter: true },
    { baseAngle: 0.86, baseRadius: 1.08, flareRadius: 0.30, tangentSweep: 0.48, zOffset: -0.06, scaleBase: 0.94, isOuter: true },
    { baseAngle: -0.96, baseRadius: 0.40, flareRadius: 0.16, tangentSweep: 0.38, zOffset: 0.05, scaleBase: 0.82, isOuter: false },
    { baseAngle: 0.32, baseRadius: 0.42, flareRadius: 0.18, tangentSweep: 0.44, zOffset: -0.05, scaleBase: 0.86, isOuter: false },
  ];

  const chevrons: THREE.Object3D[] = [];
  for (let i = 0; i < chevronDefs.length; i++) {
    const def = chevronDefs[i];
    const chev = new THREE.Group();
    chev.name = `critChevron_${i}`;

    const bezel = new THREE.Mesh(chevBezelGeo, ctx.shadedMat);
    bezel.renderOrder = 1;
    const glyph = new THREE.Mesh(chevGlyphGeo, ctx.secondaryMat);
    glyph.renderOrder = 3;
    const notch = new THREE.Mesh(chevNotchGeo, ctx.darkCoreMat);
    notch.renderOrder = 1;

    chev.add(bezel, glyph, notch);
    chev.userData.pcChevron = def;
    slashPlane.add(chev);
    chevrons.push(chev);
  }
  ctx.partLists.chevrons = chevrons;

  // 3. 6 Directional Impact Spikes (`ctx.partLists.impactSpikes` — EXACTLY 6)
  // 3 sculpted curved-horn silhouette variants rotated so they spear forward along +X
  const hornBaseLin = srgbHexToLinear(0x23131d);
  const hornRimLin = srgbHexToLinear(0xf2642c);
  const spikeHornGeos = [
    buildCurvedHornGeo(0.46, 0.044, 0.036, 0.02, 0.032, 8, 6, hornBaseLin, hornRimLin),
    buildCurvedHornGeo(0.54, 0.048, -0.028, 0.02, -0.024, 8, 6, hornBaseLin, hornRimLin),
    buildCurvedHornGeo(0.42, 0.040, 0.024, 0.015, -0.030, 8, 6, hornBaseLin, hornRimLin),
  ].map((g) => {
    g.rotateZ(-Math.PI * 0.5);
    return ctx.trackGeo(
      bakeFinisherSculptedGeo(g, 0x23131d, 0xf2642c, {
        aoStrength: 0.22,
        metallicSpec: 0.58,
      }),
    );
  });

  const spikeCoreFinGeo = ctx.trackGeo(pcBuildSpikeFinGeo(0.38, 0.042, 0.032));
  const spikeGlowFinGeo = ctx.trackGeo(pcBuildSpikeFinGeo(0.56, 0.068, 0.016));

  const spikeDefs: readonly PcSpikeMeta[] = [
    { angle: 0.42, baseRadius: 0.42, speed: 1.04, zFan: 0.14, scaleBase: 0.94, rollBase: 0.24 },
    { angle: 0.68, baseRadius: 0.46, speed: 1.18, zFan: -0.10, scaleBase: 1.08, rollBase: -0.32 },
    { angle: 0.94, baseRadius: 0.48, speed: 1.26, zFan: 0.18, scaleBase: 1.16, rollBase: 0.18 },
    { angle: 1.18, baseRadius: 0.46, speed: 1.14, zFan: -0.16, scaleBase: 1.04, rollBase: -0.26 },
    { angle: 1.44, baseRadius: 0.42, speed: 0.98, zFan: 0.10, scaleBase: 0.92, rollBase: 0.34 },
    { angle: 0.16, baseRadius: 0.40, speed: 0.92, zFan: -0.12, scaleBase: 0.88, rollBase: -0.20 },
  ];

  const impactSpikes: THREE.Object3D[] = [];
  for (let i = 0; i < spikeDefs.length; i++) {
    const def = spikeDefs[i];
    const spike = new THREE.Group();
    spike.name = `critImpactSpike_${i}`;

    const hornMesh = new THREE.Mesh(spikeHornGeos[i % spikeHornGeos.length], ctx.shadedMat);
    hornMesh.renderOrder = 1;
    const coreFin = new THREE.Mesh(spikeCoreFinGeo, ctx.darkCoreMat);
    coreFin.renderOrder = 1;
    const glowFin = new THREE.Mesh(spikeGlowFinGeo, ctx.primaryMat);
    glowFin.renderOrder = 2;

    spike.add(hornMesh, coreFin, glowFin);
    spike.userData.pcSpike = def;
    slashPlane.add(spike);
    impactSpikes.push(spike);
  }
  ctx.partLists.impactSpikes = impactSpikes;
}

function animateCritCleave(slot: CombatFinisherSlot, u: number, t: number): void {
  const phase = evalFinisherPhase(u);
  const rad = slot.radius;
  const slashArc = slot.parts.slashArc;
  const chevrons = slot.partLists.chevrons;
  const impactSpikes = slot.partLists.impactSpikes;

  const pR = slot.primaryRgb[0];
  const pG = slot.primaryRgb[1];
  const pB = slot.primaryRgb[2];
  const sR = slot.secondaryRgb[0];
  const sG = slot.secondaryRgb[1];
  const sB = slot.secondaryRgb[2];

  if (phase.phaseIndex === 0) {
    // Anticipation (0..0.16): slash arc coils backward (`rotation.z = -1.25`, tight scale `0.38`)
    const a = phase.anticipation;
    const vis = phase.visibility;

    if (slashArc) {
      const arcScale = lerp(0.34, 0.26, a) * rad;
      slashArc.scale.set(arcScale, arcScale, arcScale);
      slashArc.rotation.set(0, 0, lerp(-0.98, -1.25, a));
      slashArc.position.set(0, 0, 0);
    }

    if (chevrons) {
      for (let i = 0; i < chevrons.length; i++) {
        const chev = chevrons[i];
        const m = chev.userData.pcChevron as PcChevronMeta;
        const r = m.baseRadius * lerp(0.42, 0.32, a) * rad;
        const ang = m.baseAngle - 0.65 * a;
        chev.position.set(Math.cos(ang) * r, Math.sin(ang) * r, m.zOffset * 0.45 * rad);
        chev.rotation.set(0, 0, ang + Math.PI * 0.5);
        const sc = lerp(0.48, 0.62, a) * m.scaleBase * rad;
        chev.scale.set(sc, sc, sc);
      }
    }

    if (impactSpikes) {
      for (let i = 0; i < impactSpikes.length; i++) {
        const spike = impactSpikes[i];
        const m = spike.userData.pcSpike as PcSpikeMeta;
        const r = m.baseRadius * lerp(0.40, 0.28, a) * rad;
        spike.position.set(Math.cos(m.angle) * r, Math.sin(m.angle) * r, m.zFan * 0.18 * rad);
        spike.rotation.set(m.rollBase, 0, m.angle);
        const sc = lerp(0.16, 0.24, a) * m.scaleBase * rad;
        spike.scale.set(sc, sc, sc);
      }
    }

    const hdrGain = lerp(0.60, 0.82, a);
    setFinisherHDR(slot.primaryMat.color, pR * hdrGain, pG * hdrGain, pB * hdrGain, 1.48);
    setFinisherHDR(slot.secondaryMat.color, sR * hdrGain, sG * hdrGain, sB * hdrGain, 1.48);
    slot.primaryMat.opacity = 0.82 * vis;
    slot.secondaryMat.opacity = 0.84 * vis;
    slot.darkCoreMat.opacity = 0.94 * vis;
    slot.shadedMat.opacity = 0.94 * vis;
    return;
  }

  if (phase.phaseIndex === 1) {
    // Explosive Snap + Overshoot (0.16..0.56): slash arc WHIPS `-1.25 -> +0.28` with `snapOvershoot`
    const snap = phase.snap;
    const over = phase.snapOvershoot;

    if (slashArc) {
      const arcScale = lerp(0.26, 0.72, over) * rad;
      slashArc.scale.set(arcScale, arcScale, lerp(0.50, 0.80, snap) * rad);
      slashArc.rotation.set(0, 0, lerp(-1.25, 0.28, over));
      slashArc.position.set(0, 0, 0.03 * snap * rad);
    }

    if (chevrons) {
      for (let i = 0; i < chevrons.length; i++) {
        const chev = chevrons[i];
        const m = chev.userData.pcChevron as PcChevronMeta;
        const radialScale = m.isOuter
          ? lerp(0.32, 0.74, over) * m.baseRadius + m.flareRadius * 0.72 * snap
          : lerp(0.32, 0.66, over) * m.baseRadius + m.flareRadius * 0.72 * snap;
        const r = radialScale * rad;
        const ang = m.baseAngle + lerp(-0.65, m.tangentSweep, snap);
        const flutter = Math.sin(t * 22 + i * 1.4) * 0.14 * (1 - snap * 0.5);
        chev.position.set(Math.cos(ang) * r, Math.sin(ang) * r, m.zOffset * lerp(0.5, 1.15, snap) * rad);
        chev.rotation.set(flutter, 0, ang + Math.PI * 0.5);
        const sc = lerp(0.62, 1.46, over) * m.scaleBase * rad;
        chev.scale.set(sc * lerp(1.22, 1.0, snap), sc, sc);
      }
    }

    if (impactSpikes) {
      for (let i = 0; i < impactSpikes.length; i++) {
        const spike = impactSpikes[i];
        const m = spike.userData.pcSpike as PcSpikeMeta;
        const r = lerp(m.baseRadius * 0.34, 0.78 * m.speed, over) * rad;
        spike.position.set(Math.cos(m.angle) * r, Math.sin(m.angle) * r, m.zFan * 0.82 * snap * rad);
        spike.rotation.set(m.rollBase + snap * 0.42, 0, m.angle);
        const scBase = lerp(0.24, 0.78, over) * m.scaleBase * rad;
        const sx = scBase * lerp(1.36, 1.04, snap);
        spike.scale.set(sx, scBase * 0.90, scBase * 0.90);
      }
    }

    const flashGain = lerp(1.06, 0.95, snap);
    setFinisherHDR(
      slot.primaryMat.color,
      pR * flashGain,
      pG * flashGain,
      pB * flashGain,
      COMBAT_FINISHER_MAX_HDR,
    );
    setFinisherHDR(
      slot.secondaryMat.color,
      sR * flashGain,
      sG * flashGain,
      sB * flashGain,
      COMBAT_FINISHER_MAX_HDR,
    );
    slot.primaryMat.opacity = 0.96;
    slot.secondaryMat.opacity = 0.92;
    slot.darkCoreMat.opacity = 0.97;
    slot.shadedMat.opacity = 0.98;
    return;
  }

  // Weighted Dissipation (0.56..1.00): slash arc stretches thin along its wake and dissolves cleanly
  const d = phase.dissipate;
  const easeD = smoothstep(0, 1, d);
  const driftD = easeOutExpo(d);
  const vis = phase.visibility;

  if (slashArc) {
    const sx = lerp(0.72, 0.86, easeD) * rad;
    const sy = lerp(0.72, 0.30, easeD) * rad;
    const sz = lerp(0.80, 0.22, easeD) * rad;
    slashArc.scale.set(sx, sy, sz);
    slashArc.rotation.set(0, 0, lerp(0.28, 0.46, easeD));
    slashArc.position.set(0, 0, lerp(0.03, 0.08, easeD) * rad);
  }

  if (chevrons) {
    for (let i = 0; i < chevrons.length; i++) {
      const chev = chevrons[i];
      const m = chev.userData.pcChevron as PcChevronMeta;
      const rStart = (m.isOuter ? 0.74 : 0.66) * m.baseRadius + m.flareRadius * 0.72;
      const r = lerp(rStart, rStart + 0.22, driftD) * rad;
      const ang = m.baseAngle + m.tangentSweep + easeD * 0.24;
      chev.position.set(
        Math.cos(ang) * r,
        Math.sin(ang) * r,
        m.zOffset * lerp(1.15, 1.50, driftD) * rad,
      );
      chev.rotation.set(easeD * 0.32, 0, ang + Math.PI * 0.5);
      const sc = lerp(1.46, 0.36, easeD) * m.scaleBase * rad;
      chev.scale.set(sc * 1.18, sc * 0.72, sc * 0.72);
    }
  }

  if (impactSpikes) {
    for (let i = 0; i < impactSpikes.length; i++) {
      const spike = impactSpikes[i];
      const m = spike.userData.pcSpike as PcSpikeMeta;
      const r = lerp(0.78, 1.12, driftD) * m.speed * rad;
      spike.position.set(
        Math.cos(m.angle) * r,
        Math.sin(m.angle) * r,
        m.zFan * lerp(0.82, 1.15, driftD) * rad,
      );
      spike.rotation.set(m.rollBase + 0.42 + easeD * 0.35, 0, m.angle);
      const scBase = lerp(0.78, 0.20, easeD) * m.scaleBase * rad;
      spike.scale.set(scBase * 1.32, scBase * 0.42, scBase * 0.42);
    }
  }

  const coolGain = lerp(0.95, 0.34, easeD);
  setFinisherHDR(
    slot.primaryMat.color,
    pR * coolGain,
    pG * coolGain,
    pB * coolGain,
    COMBAT_FINISHER_MAX_HDR,
  );
  setFinisherHDR(
    slot.secondaryMat.color,
    sR * coolGain,
    sG * coolGain,
    sB * coolGain,
    COMBAT_FINISHER_MAX_HDR,
  );
  slot.primaryMat.opacity = 0.94 * vis;
  slot.secondaryMat.opacity = 0.90 * vis;
  slot.darkCoreMat.opacity = 0.96 * vis;
  slot.shadedMat.opacity = 0.96 * vis;
}

// --- B16 Artisan Part: Riposte Break & Void Execute Sculpted Finishers ---
// Splices directly into Section 3 of src/render/combatFinisherVfx.ts (no imports).

interface RvMandalaSegData {
  baseAngle: number;
  shatterSpeed: number;
  tumbleX: number;
  tumbleY: number;
  tumbleZ: number;
  stagger: number;
  zDrift: number;
  scaleBias: number;
}

interface RvSplinterData {
  angle: number;
  zDir: number;
  implodeSpeed: number;
  ruptureSpeed: number;
  tumbleX: number;
  tumbleY: number;
  tumbleZ: number;
  scaleBias: number;
}

/**
 * Sculpted beveled curved arc-wedge for the 8-segment Riposte Break posture-seal mandala.
 * Centered at `centerOffsetR` along +X so each shattered segment tumbles naturally around its centroid.
 */
function rvBuildMandalaWedgeGeo(
  innerR: number,
  outerR: number,
  halfAngle: number,
  halfDepth: number,
  centerOffsetR: number,
  opts: {
    segs?: number;
    crestLift?: number;
    innerNotch?: number;
    ridgeBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const segs = opts.segs ?? 4;
  const crestLift = opts.crestLift ?? 0.065;
  const innerNotch = opts.innerNotch ?? 0.028;
  const ridgeBias = opts.ridgeBias ?? 0.54;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const angFrac = (u - 0.5) * 2; // -1 .. +1
    const a = angFrac * halfAngle;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const centerBell = Math.pow(Math.max(0, 1 - Math.abs(angFrac)), 1.55);
    const edgeBevel = 0.72 + 0.28 * Math.cos(angFrac * Math.PI * 0.5);

    const rIn = Math.max(0.02, innerR - innerNotch * centerBell);
    const rOut = outerR + crestLift * centerBell;
    const rMid = lerp(rIn, rOut, ridgeBias);
    const hz = halfDepth * edgeBevel;

    pos.push(
      ca * rIn - centerOffsetR, sa * rIn, 0,
      ca * rMid - centerOffsetR, sa * rMid, hz,
      ca * rOut - centerOffsetR, sa * rOut, 0,
      ca * rMid - centerOffsetR, sa * rMid, -hz,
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

  // Watertight fracture end-caps
  idx.push(0, 2, 1, 0, 3, 2);
  const e = segs * 4;
  idx.push(e, e + 1, e + 2, e, e + 2, e + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeFinisherSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.58,
    });
  }
  return geo;
}

/**
 * Sculpted vertical faceted fin-blade extending along +X whose inner trough tucks cleanly
 * inside the dark obsidian lance core so golden edges stay razor-crisp with zero yellow washout.
 */
function rvBuildLanceFinGeo(
  yBot: number,
  yPeak: number,
  yTop: number,
  rIn: number,
  rPeak: number,
  halfThick: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const yLowShoulder = lerp(yBot, yPeak, 0.56);
  const yHighTaper = lerp(yPeak, yTop, 0.54);
  const rRidge = lerp(rIn, rPeak, 0.40);

  const positions = [
    rIn, yBot, 0,              // 0: lower inner root
    rPeak * 0.72, yLowShoulder, 0, // 1: lower swept shoulder
    rPeak, yPeak, 0,           // 2: main lance wing peak
    rPeak * 0.44, yHighTaper, 0,   // 3: upper swept taper
    rIn, yTop, 0,              // 4: upper needle tip root
    rRidge, yPeak, halfThick,  // 5: front faceted ridge
    rRidge, yPeak, -halfThick, // 6: back faceted ridge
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
    return bakeFinisherSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.52,
    });
  }
  return geo;
}

/**
 * Builds serrated spatial-rift fangs arrayed along the outer arc of the Void Execute crescent tear.
 */
function rvBuildVoidRiftTeethGeo(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  halfThick: number,
  toothCount = 11,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const span = endAngle - startAngle;
  const halfStep = (span / (toothCount + 1)) * 0.44;

  for (let i = 0; i < toothCount; i++) {
    const u = (i + 0.75) / (toothCount + 0.5);
    const belly = Math.pow(Math.sin(u * Math.PI), 0.78);
    const a = lerp(startAngle, endAngle, u);
    const a0 = a - halfStep;
    const a1 = a + halfStep;
    const skew = ((i % 2 === 0 ? 1 : -1) * 0.24) * halfStep;
    const aTip = a + skew;

    const rBase = lerp(innerR, outerR, 0.14);
    const toothLen = (outerR - innerR) * (0.42 + 0.58 * belly) * (i % 2 === 0 ? 1.08 : 0.76);
    const rTip = rBase + toothLen;
    const rRidge = lerp(rBase, rTip, 0.36);
    const hz = halfThick * (0.55 + 0.45 * belly);

    const baseV = i * 5;
    pos.push(
      Math.cos(a0) * rBase, Math.sin(a0) * rBase, 0,
      Math.cos(a1) * rBase, Math.sin(a1) * rBase, 0,
      Math.cos(aTip) * rTip, Math.sin(aTip) * rTip, 0,
      Math.cos(a) * rRidge, Math.sin(a) * rRidge, hz,
      Math.cos(a) * rRidge, Math.sin(a) * rRidge, -hz,
    );

    idx.push(
      baseV + 3, baseV, baseV + 1,
      baseV + 3, baseV + 1, baseV + 2,
      baseV + 3, baseV + 2, baseV,
      baseV + 4, baseV + 1, baseV,
      baseV + 4, baseV + 2, baseV + 1,
      baseV + 4, baseV, baseV + 2,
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
 * Builds an asymmetric jagged obsidian reality splinter shard pointing along +X
 * with faceted dorsal fracture spur and cleft tail.
 */
function rvBuildRealitySplinterGeo(
  length: number,
  width: number,
  depth: number,
  skew: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const s = clamp(skew, -0.35, 0.35);

  const positions = [
    hl * 1.12, s * hw * 0.4, 0,          // 0: razor front tip (+X)
    hl * 0.16, hw * (0.94 + s * 0.4), 0, // 1: jagged upper fracture shoulder
    -hl * 0.62, hw * 0.62, 0,            // 2: upper cleft tail prong
    -hl * 0.94, -s * hw * 0.3, 0,        // 3: deep inner tail notch
    -hl * 0.52, -hw * 0.72, 0,           // 4: lower cleft tail prong
    hl * 0.04, -hw * (0.86 - s * 0.3), 0,// 5: lower beveled shoulder
    hl * 0.08, s * hw * 0.2, hd,         // 6: front crystal bevel peak
    hl * 0.08, s * hw * 0.2, -hd,        // 7: back crystal bevel peak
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
  if (shade) {
    return bakeFinisherSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.26,
      metallicSpec: shade.metallicSpec ?? 0.60,
    });
  }
  return geo;
}

// ============================================================================
// 3A. RIPOSTE BREAK — Shattering Posture-Seal Mandala, Lance Spire & Floor Ring
// ============================================================================

function buildRiposteBreakSlot(ctx: CombatFinisherBuildCtx): void {
  ctx.darkCoreMat.color.setRGB(0.05, 0.035, 0.06);

  // --- 1. 8 Fractured Crystal-Gold Concentric Mandala Segments ---
  const mandalaRoot = new THREE.Group();
  mandalaRoot.name = 'riposte_mandalaRoot';
  mandalaRoot.position.set(0, 0.95, 0);
  mandalaRoot.rotation.x = -0.14;
  ctx.root.add(mandalaRoot);
  ctx.parts.mandalaRoot = mandalaRoot;

  const segFrameGeo = ctx.trackGeo(
    rvBuildMandalaWedgeGeo(0.24, 0.66, 0.355, 0.048, 0.44, {
      segs: 4,
      crestLift: 0.085,
      innerNotch: 0.032,
      ridgeBias: 0.56,
      shade: { baseHex: 0x221b26, rimHex: 0xeeb84e, metallicSpec: 0.64 },
    }),
  );
  const segCrackGeo = ctx.trackGeo(
    rvBuildMandalaWedgeGeo(0.20, 0.34, 0.365, 0.036, 0.44, {
      segs: 3,
      crestLift: 0.022,
      innerNotch: 0.035,
      ridgeBias: 0.48,
    }),
  );
  const segInlayGeo = ctx.trackGeo(
    rvBuildMandalaWedgeGeo(0.37, 0.56, 0.245, 0.018, 0.44, {
      segs: 3,
      crestLift: 0.048,
      innerNotch: 0.018,
      ridgeBias: 0.52,
    }),
  );
  const segRuneCrownGeo = ctx.trackGeo(
    buildFinisherChevronGeo(0.26, 0.14, 0.026),
  );

  const mandalaSegments: THREE.Object3D[] = [];
  const shatterSpeeds = [1.04, 0.92, 1.14, 0.96, 1.08, 0.90, 1.16, 0.98];
  const zDrifts = [0.22, -0.18, 0.14, -0.24, 0.20, -0.15, 0.18, -0.21];
  const tumbleSigns = [1, -1, 1, -1, -1, 1, -1, 1];

  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Group();
    seg.name = `riposte_mandalaSeg_${i}`;

    const frameMesh = new THREE.Mesh(segFrameGeo, ctx.shadedMat);
    seg.add(frameMesh);

    const crackMesh = new THREE.Mesh(segCrackGeo, ctx.darkCoreMat);
    crackMesh.position.z = 0.004;
    seg.add(crackMesh);

    // Front & back recessed crystal rune inlays (strictly smaller than obsidian frame — zero blob!)
    const inlayFront = new THREE.Mesh(segInlayGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    inlayFront.position.z = 0.040;
    seg.add(inlayFront);

    const inlayBack = new THREE.Mesh(segInlayGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    inlayBack.position.z = -0.040;
    seg.add(inlayBack);

    // Outer razor crystal rune crown perched cleanly on the crest tip
    const crownMesh = new THREE.Mesh(segRuneCrownGeo, i % 2 === 0 ? ctx.secondaryMat : ctx.primaryMat);
    crownMesh.position.set(0.32, 0, 0);
    seg.add(crownMesh);

    const baseAngle = (i / 8) * TAU + Math.PI / 8;
    const data: RvMandalaSegData = {
      baseAngle,
      shatterSpeed: shatterSpeeds[i],
      tumbleX: tumbleSigns[i] * (2.6 + (i % 3) * 0.9),
      tumbleY: -tumbleSigns[i] * (3.1 + ((i + 1) % 3) * 0.8),
      tumbleZ: tumbleSigns[i] * (1.8 + (i % 2) * 1.1),
      stagger: (i % 4) * 0.022,
      zDrift: zDrifts[i],
      scaleBias: 0.94 + (i % 3) * 0.06,
    };
    seg.userData = data;

    mandalaRoot.add(seg);
    mandalaSegments.push(seg);
  }
  ctx.partLists.mandalaSegments = mandalaSegments;

  // --- 2. Vertical Lance-Flash Spire (y = 0.0..2.8) ---
  const lanceSpire = new THREE.Group();
  lanceSpire.name = 'riposte_lanceSpire';
  ctx.root.add(lanceSpire);
  ctx.parts.lanceSpire = lanceSpire;

  const lanceShaftRings: LoftRing[] = [
    { y: 0.00, rx: 0.014, rz: 0.014 },
    { y: 0.24, rx: 0.072, rz: 0.072, frontCrest: 0.018, backCrest: 0.018 },
    { y: 0.68, rx: 0.092, rz: 0.092, frontCrest: 0.024, backCrest: 0.024, sideFlare: 0.14 },
    { y: 0.96, rx: 0.118, rz: 0.118, frontCrest: 0.032, backCrest: 0.032, sideFlare: 0.20 },
    { y: 1.32, rx: 0.088, rz: 0.088, frontCrest: 0.022, backCrest: 0.022, sideFlare: 0.12 },
    { y: 1.92, rx: 0.056, rz: 0.056, frontCrest: 0.014, backCrest: 0.014 },
    { y: 2.48, rx: 0.028, rz: 0.028 },
    { y: 2.80, rx: 0.006, rz: 0.006 },
  ];
  const lanceCoreGeo = ctx.trackGeo(
    buildFinisherLoftGeo(lanceShaftRings, 8, 0x16101c, 0x3b2d48, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
    }),
  );
  const lanceCoreMesh = new THREE.Mesh(lanceCoreGeo, ctx.darkCoreMat);
  lanceSpire.add(lanceCoreMesh);

  // Armored obsidian-gold collar where the lance pierces the mandala seal
  const collarRings: LoftRing[] = [
    { y: 0.72, rx: 0.102, rz: 0.102 },
    { y: 0.88, rx: 0.158, rz: 0.158, frontCrest: 0.034, backCrest: 0.034, sideFlare: 0.22 },
    { y: 1.02, rx: 0.144, rz: 0.144, frontCrest: 0.028, backCrest: 0.028, sideFlare: 0.18 },
    { y: 1.18, rx: 0.096, rz: 0.096 },
  ];
  const collarGeo = ctx.trackGeo(
    buildFinisherLoftGeo(collarRings, 8, 0x261d2b, 0xf2c256, {
      capTop: true,
      capBottom: true,
      aoStrength: 0.26,
      metallicSpec: 0.66,
    }),
  );
  const collarMesh = new THREE.Mesh(collarGeo, ctx.shadedMat);
  lanceSpire.add(collarMesh);

  // 4 interleaved razor golden lance fin-blades (troughs tucked INSIDE dark core => zero yellow blob!)
  const finPrimaryGeo = ctx.trackGeo(rvBuildLanceFinGeo(0.08, 0.96, 2.76, 0.028, 0.25, 0.014));
  const finSecondaryGeo = ctx.trackGeo(rvBuildLanceFinGeo(0.22, 1.04, 2.60, 0.028, 0.21, 0.012));
  for (let f = 0; f < 4; f++) {
    const finMesh = new THREE.Mesh(
      f % 2 === 0 ? finPrimaryGeo : finSecondaryGeo,
      f % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    finMesh.rotation.y = (f / 4) * TAU + Math.PI / 4;
    lanceSpire.add(finMesh);
  }

  // Sharp pierce-point glint ring tucked cleanly around the collar
  const pierceHaloGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.18, 0.24, 0.012, 16, { crestFreq: 4, crestAmp: 0.14 }),
  );
  const pierceHaloMesh = new THREE.Mesh(pierceHaloGeo, ctx.secondaryMat);
  pierceHaloMesh.position.y = 0.95;
  pierceHaloMesh.rotation.x = Math.PI / 2;
  lanceSpire.add(pierceHaloMesh);

  // --- 3. Grounded Golden Shockwave Ring (y >= 0.015) ---
  const groundShockRing = new THREE.Group();
  groundShockRing.name = 'riposte_groundShockRing';
  // Bottom vertex is at 0.045 - 0.026 = 0.019 >= 0.015 across all scales
  groundShockRing.position.set(0, 0.045, 0);
  ctx.root.add(groundShockRing);
  ctx.parts.groundShockRing = groundShockRing;

  const floorObsidianRingGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.72, 1.05, 0.026, 32, {
      crestFreq: 8,
      crestAmp: 0.06,
      shade: { baseHex: 0x261e2a, rimHex: 0xf4c452, metallicSpec: 0.64 },
    }),
  );
  const floorObsidianMesh = new THREE.Mesh(floorObsidianRingGeo, ctx.shadedMat);
  floorObsidianMesh.rotation.x = -Math.PI / 2;
  groundShockRing.add(floorObsidianMesh);

  const floorOuterRimGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.97, 1.09, 0.012, 32, {
      crestFreq: 8,
      crestAmp: 0.06,
    }),
  );
  const floorOuterRimMesh = new THREE.Mesh(floorOuterRimGeo, ctx.primaryMat);
  floorOuterRimMesh.rotation.x = -Math.PI / 2;
  floorOuterRimMesh.position.y = 0.008;
  groundShockRing.add(floorOuterRimMesh);

  const floorInnerRimGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.67, 0.74, 0.010, 24, {
      crestFreq: 8,
      crestAmp: 0.04,
    }),
  );
  const floorInnerRimMesh = new THREE.Mesh(floorInnerRimGeo, ctx.secondaryMat);
  floorInnerRimMesh.rotation.x = -Math.PI / 2;
  floorInnerRimMesh.position.y = 0.006;
  groundShockRing.add(floorInnerRimMesh);

  const floorSpikeGeo = ctx.trackGeo(
    buildFinisherChevronGeo(0.24, 0.12, 0.020, {
      baseHex: 0x241c28,
      rimHex: 0xf0be4c,
      metallicSpec: 0.60,
    }),
  );
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    const spike = new THREE.Mesh(floorSpikeGeo, ctx.shadedMat);
    spike.position.set(Math.cos(a) * 1.12, 0.004, Math.sin(a) * 1.12);
    spike.rotation.set(-Math.PI / 2, 0, -a);
    groundShockRing.add(spike);
  }
}

function animateRiposteBreak(slot: CombatFinisherSlot, u: number, t: number): void {
  const phase = evalFinisherPhase(u);
  const vis = phase.visibility;
  const radius = slot.radius;
  const rUnit = radius / 1.75;

  const p0 = slot.primaryRgb[0];
  const p1 = slot.primaryRgb[1];
  const p2 = slot.primaryRgb[2];
  const s0 = slot.secondaryRgb[0];
  const s1 = slot.secondaryRgb[1];
  const s2 = slot.secondaryRgb[2];

  // HDR intensity strictly clamped: <= 1.50 during anticipation, <= 1.80 during explosive shatter
  let hdrGain: number;
  let hdrCap: number;
  if (phase.phaseIndex === 0) {
    hdrGain = lerp(0.56, 0.85, phase.anticipation);
    hdrCap = 1.50;
  } else if (phase.phaseIndex === 1) {
    const burst = Math.sin(clamp((u - 0.16) / 0.40, 0, 1) * Math.PI);
    hdrGain = lerp(0.92, 1.04, burst);
    hdrCap = COMBAT_FINISHER_MAX_HDR;
  } else {
    hdrGain = lerp(0.90, 0.14, smoothstep(0, 1, phase.dissipate));
    hdrCap = COMBAT_FINISHER_MAX_HDR;
  }

  setFinisherHDR(slot.primaryMat.color, p0 * hdrGain, p1 * hdrGain, p2 * hdrGain, hdrCap);
  setFinisherHDR(slot.secondaryMat.color, s0 * hdrGain, s1 * hdrGain, s2 * hdrGain, hdrCap);
  slot.darkCoreMat.color.setRGB(0.05, 0.035, 0.06);

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.94, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.88, 0, 1);

  // Subtle counter-rotation of the mandala plane for kinetic weight (elevated cleanly above arena floor)
  const mandalaY = Math.max(1.12, 0.72 * radius);
  const mandalaRoot = slot.parts.mandalaRoot;
  let mandalaRotZ = 0;
  if (mandalaRoot) {
    mandalaRoot.position.set(0, mandalaY, 0);
    if (phase.phaseIndex === 0) {
      mandalaRotZ = Math.sin(t * 54) * 0.025 * phase.anticipation;
    } else if (phase.phaseIndex === 1) {
      mandalaRotZ = phase.snap * 0.26;
    } else {
      mandalaRotZ = 0.26 + phase.dissipate * 0.14;
    }
    mandalaRoot.rotation.set(-0.12, 0, mandalaRotZ);
  }

  // --- 1. Animate 8 Fractured Mandala Segments ---
  const segs = slot.partLists.mandalaSegments;
  if (segs) {
    const cosZ = Math.cos(mandalaRotZ);
    const sinZ = Math.sin(mandalaRotZ);
    const mandalaScaleBoost = 1.18;
    const invLiftDenom = 1 / Math.max(0.5, cosZ * 0.9928);
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const data = seg.userData as RvMandalaSegData;
      const baseAngle = data.baseAngle;
      const ca = Math.cos(baseAngle);
      const sa = Math.sin(baseAngle);

      if (phase.phaseIndex === 0) {
        // Locked tight posture-seal trembling with hairline stress fractures
        const tremor = Math.sin(t * 78 + i * 2.15) * 0.016 * phase.anticipation;
        const r = (0.295 + tremor) * radius;
        const segScale = rUnit * mandalaScaleBoost * data.scaleBias * lerp(0.92, 1.02, phase.anticipation);
        let lx = ca * r;
        let ly = sa * r;
        let lz = Math.cos(t * 64 + i * 1.7) * 0.012 * phase.anticipation;
        const minWorldSegY = Math.max(0.08, segScale * 0.48);
        const estWorldY = mandalaY + (lx * sinZ + ly * cosZ) * 0.9928 + lz * 0.1197;
        if (estWorldY < minWorldSegY) {
          ly += (minWorldSegY - estWorldY) * invLiftDenom + 0.01;
        }
        seg.position.set(lx, ly, lz);
        seg.rotation.set(
          Math.sin(t * 70 + i) * 0.04 * phase.anticipation,
          Math.cos(t * 66 + i * 1.3) * 0.04 * phase.anticipation,
          baseAngle,
        );
        seg.scale.setScalar(segScale);
      } else if (phase.phaseIndex === 1) {
        // SHATTER!! Explosive radial blast from r = 0.295 -> 0.94 * shatterSpeed * radius with dramatic 3D tumble
        // Downward-flying crystal wedges rebound cleanly above the arena floor instead of clipping into stone.
        const rawS = clamp((u - 0.16 - data.stagger) / Math.max(0.08, 0.40 - data.stagger), 0, 1);
        const blast = easeOutExpo(rawS);
        const overshootPulse = Math.sin(rawS * Math.PI) * 0.10;
        const r = lerp(0.295, 0.94 * data.shatterSpeed, blast) * radius;
        const segScale = rUnit * 1.24 * mandalaScaleBoost * data.scaleBias * (1.02 + overshootPulse);
        const minWorldSegY = Math.max(0.08, segScale * 0.48);
        let lx = ca * r;
        let ly = sa * r + Math.sin(rawS * Math.PI) * 0.14 * rUnit;
        let lz = data.zDrift * radius * blast;
        const estWorldY = mandalaY + (lx * sinZ + ly * cosZ) * 0.9928 + lz * 0.1197;
        if (estWorldY < minWorldSegY) {
          const deficit = minWorldSegY - estWorldY;
          const dLz = (data.zDrift >= 0 ? 1 : -1) * deficit * 0.36;
          ly += (deficit - dLz * 0.1197) * invLiftDenom + 0.01;
          lz += dLz;
        }

        seg.position.set(lx, ly, lz);
        seg.rotation.set(
          data.tumbleX * blast * 0.85,
          data.tumbleY * blast * 0.85,
          baseAngle + data.tumbleZ * blast * 0.52,
        );
        seg.scale.setScalar(segScale);
      } else {
        // Weighted deceleration, subtle gravity settle & crystal dissolve (rebounding cleanly above ground)
        const d = phase.dissipate;
        const drift = smoothstep(0, 1, d);
        const r = lerp(0.94, 1.16, drift) * data.shatterSpeed * radius;
        const segScale = rUnit * 1.24 * mandalaScaleBoost * data.scaleBias * lerp(1.0, 0.44, drift);
        const minWorldSegY = Math.max(0.08, segScale * 0.48);
        let lx = ca * r;
        let ly = sa * r - 0.24 * d * d * rUnit;
        let lz = data.zDrift * radius * (1 + drift * 0.28);
        const estWorldY = mandalaY + (lx * sinZ + ly * cosZ) * 0.9928 + lz * 0.1197;
        if (estWorldY < minWorldSegY) {
          const deficit = minWorldSegY - estWorldY;
          const dLz = (data.zDrift >= 0 ? 1 : -1) * deficit * 0.36;
          ly += (deficit - dLz * 0.1197) * invLiftDenom + 0.01;
          lz += dLz;
        }

        seg.position.set(lx, ly, lz);
        seg.rotation.set(
          data.tumbleX * (0.85 + drift * 0.42),
          data.tumbleY * (0.85 + drift * 0.42),
          baseAngle + data.tumbleZ * (0.52 + drift * 0.26),
        );
        seg.scale.setScalar(segScale);
      }
    }
  }

  // --- 2. Animate Vertical Lance-Flash Spire ---
  const lanceSpire = slot.parts.lanceSpire;
  if (lanceSpire) {
    if (phase.phaseIndex === 0) {
      const a = phase.anticipation;
      const xz = lerp(0.28, 0.48, a) * rUnit;
      const sy = lerp(0.56, 0.90, a);
      lanceSpire.scale.set(xz, sy, xz);
      lanceSpire.rotation.set(0, a * 0.45, 0);
    } else if (phase.phaseIndex === 1) {
      const s = clamp((u - 0.16) / 0.40, 0, 1);
      const snapY = lerp(0.90, 1.18, clamp(phase.snapOvershoot, 0, 1.25));
      const peakY = Math.min(1.26, snapY + Math.sin(s * Math.PI) * 0.08);
      const punchXZ = lerp(1.22, 0.72, smoothstep(0.08, 1, s)) * rUnit;
      lanceSpire.scale.set(punchXZ, peakY, punchXZ);
      lanceSpire.rotation.set(0, 0.45 + phase.snap * 1.65, 0);
    } else {
      const d = smoothstep(0, 1, phase.dissipate);
      const needleXZ = lerp(0.72, 0.08, d) * rUnit;
      const needleY = lerp(1.18, 1.32, d);
      lanceSpire.scale.set(needleXZ, needleY, needleXZ);
      lanceSpire.rotation.set(0, 2.10 + d * 0.65, 0);
    }
  }

  // --- 3. Animate Grounded Golden Shockwave Ring ---
  const groundRing = slot.parts.groundShockRing;
  if (groundRing) {
    groundRing.position.set(0, 0.045, 0);
    if (phase.phaseIndex === 0) {
      const a = phase.anticipation;
      const rScale = lerp(0.24, 0.36, a) * radius;
      groundRing.scale.set(rScale, 0.72 + 0.28 * a, rScale);
      groundRing.rotation.set(0, a * 0.35, 0);
    } else if (phase.phaseIndex === 1) {
      const expand = easeOutExpo(clamp((u - 0.16) / 0.40, 0, 1));
      const rScale = lerp(0.36, 1.38, expand) * radius;
      groundRing.scale.set(rScale, lerp(1.15, 0.85, expand), rScale);
      groundRing.rotation.set(0, 0.35 + expand * 0.55, 0);
    } else {
      const d = smoothstep(0, 1, phase.dissipate);
      const rScale = lerp(1.38, 1.54, d) * radius;
      groundRing.scale.set(rScale, lerp(0.85, 0.35, d), rScale);
      groundRing.rotation.set(0, 0.90 + d * 0.22, 0);
    }
  }
}

// ============================================================================
// 3B. VOID EXECUTE — Nightlord Spatial Tear Crescent & 6 Reality Splinters
// ============================================================================

function buildVoidExecuteSlot(ctx: CombatFinisherBuildCtx): void {
  ctx.darkCoreMat.color.setRGB(0.03, 0.01, 0.06);

  // --- 1. Dark-Violet Spatial Tear Crescent (Centered at (0, 0, 0)) ---
  const voidTear = new THREE.Group();
  voidTear.name = 'void_spatialTear';
  voidTear.position.set(0, 0, 0);
  ctx.root.add(voidTear);
  ctx.parts.voidTear = voidTear;

  // Deep pitch-ink curved spatial tear body (thickest cross-section so dark core stays stark & unobstructed!)
  const tearDarkCoreGeo = ctx.trackGeo(
    buildSweptCrescentArcGeo(0.28, 0.88, -1.75, 1.65, 0.064, 28, {
      ridgeBias: 0.52,
    }),
  );
  const tearDarkCoreMesh = new THREE.Mesh(tearDarkCoreGeo, ctx.darkCoreMat);
  voidTear.add(tearDarkCoreMesh);

  // Sculpted obsidian spine frame behind the pitch-ink tear for crisp 3/4 metallic silhouette
  const tearSpineGeo = ctx.trackGeo(
    buildSweptCrescentArcGeo(0.46, 0.91, -1.70, 1.60, 0.044, 24, {
      ridgeBias: 0.62,
      shade: { baseHex: 0x160d24, rimHex: 0xa266f8, metallicSpec: 0.62 },
    }),
  );
  const tearSpineMesh = new THREE.Mesh(tearSpineGeo, ctx.shadedMat);
  tearSpineMesh.position.z = -0.022;
  voidTear.add(tearSpineMesh);

  // Serrated blazing lavender-violet outer rift edge (thinner than dark core -> clean outer halo!)
  const outerRiftGeo = ctx.trackGeo(
    buildSweptCrescentArcGeo(0.76, 1.02, -1.78, 1.68, 0.036, 28, {
      ridgeBias: 0.68,
    }),
  );
  const outerRiftMesh = new THREE.Mesh(outerRiftGeo, ctx.primaryMat);
  voidTear.add(outerRiftMesh);

  // Jagged outer spatial-rift teeth bursting past the outer crescent edge
  const riftTeethGeo = ctx.trackGeo(
    rvBuildVoidRiftTeethGeo(0.88, 1.16, -1.58, 1.48, 0.018, 11),
  );
  const riftTeethMesh = new THREE.Mesh(riftTeethGeo, ctx.primaryMat);
  voidTear.add(riftTeethMesh);

  // Razor electric-cyan inner singularity filament hugging the concave boundary
  const innerFilamentGeo = ctx.trackGeo(
    buildSweptCrescentArcGeo(0.22, 0.36, -1.62, 1.52, 0.026, 24, {
      ridgeBias: 0.36,
    }),
  );
  const innerFilamentMesh = new THREE.Mesh(innerFilamentGeo, ctx.secondaryMat);
  voidTear.add(innerFilamentMesh);

  // Twin curved obsidian eclipse horns bracketing the upper & lower tear tips
  const hornBaseLin = srgbHexToLinear(0x181028);
  const hornRimLin = srgbHexToLinear(0xa86cf6);
  const upperHornGeo = ctx.trackGeo(
    bakeFinisherSculptedGeo(
      buildCurvedHornGeo(0.56, 0.088, -0.32, 0.08, 0.09, 8, 6, hornBaseLin, hornRimLin),
      0x181028,
      0xa86cf6,
      { aoStrength: 0.24, metallicSpec: 0.64 },
    ),
  );
  const upperHornMesh = new THREE.Mesh(upperHornGeo, ctx.shadedMat);
  upperHornMesh.position.set(-0.07, 0.76, 0);
  upperHornMesh.rotation.set(0.08, 0, 0.42);
  voidTear.add(upperHornMesh);

  const lowerHornGeo = ctx.trackGeo(
    bakeFinisherSculptedGeo(
      buildCurvedHornGeo(0.56, 0.088, -0.32, 0.08, -0.09, 8, 6, hornBaseLin, hornRimLin),
      0x181028,
      0xa86cf6,
      { aoStrength: 0.24, metallicSpec: 0.64 },
    ),
  );
  const lowerHornMesh = new THREE.Mesh(lowerHornGeo, ctx.shadedMat);
  lowerHornMesh.position.set(-0.14, -0.76, 0);
  lowerHornMesh.rotation.set(-0.08, 0, Math.PI - 0.48);
  voidTear.add(lowerHornMesh);

  // Compact pitch-ink singularity core & razor cyan eclipse ring at the tear focal center
  const singularityCore = new THREE.Group();
  singularityCore.name = 'void_singularityCore';
  ctx.root.add(singularityCore);
  ctx.parts.singularityCore = singularityCore;

  const coreOctGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.14, 0));
  const coreOctMesh = new THREE.Mesh(coreOctGeo, ctx.darkCoreMat);
  singularityCore.add(coreOctMesh);

  const coreHaloGeo = ctx.trackGeo(
    buildFinisherRingXYGeo(0.17, 0.22, 0.012, 20, { crestFreq: 6, crestAmp: 0.12 }),
  );
  const coreHaloMesh = new THREE.Mesh(coreHaloGeo, ctx.secondaryMat);
  singularityCore.add(coreHaloMesh);

  // --- 2. 6 Reality Splinters (Implosion -> Rupture) ---
  const splinterCoreGeoA = ctx.trackGeo(
    rvBuildRealitySplinterGeo(0.46, 0.17, 0.072, 0.18, {
      baseHex: 0x140e22,
      rimHex: 0x8e72f8,
      metallicSpec: 0.64,
    }),
  );
  const splinterCoreGeoB = ctx.trackGeo(
    rvBuildRealitySplinterGeo(0.40, 0.15, 0.064, -0.22, {
      baseHex: 0x161026,
      rimHex: 0x58d4f4,
      metallicSpec: 0.64,
    }),
  );
  const splinterInkGeo = ctx.trackGeo(
    rvBuildRealitySplinterGeo(0.34, 0.11, 0.044, 0.10),
  );
  const splinterEdgeGeo = ctx.trackGeo(
    buildFinisherChevronGeo(0.32, 0.095, 0.022),
  );

  const splinters: THREE.Object3D[] = [];
  const angles = [0.22, 1.28, 2.34, 3.36, 4.44, 5.48];
  const zDirs = [0.26, -0.32, 0.22, -0.24, 0.34, -0.20];
  const implodeSpeeds = [1.04, 0.94, 1.08, 0.96, 1.02, 0.92];
  const ruptureSpeeds = [1.06, 0.94, 1.14, 0.98, 1.10, 0.92];
  const tumbleSigns = [1, -1, 1, -1, 1, -1];

  for (let i = 0; i < 6; i++) {
    const splinter = new THREE.Group();
    splinter.name = `void_splinter_${i}`;

    const coreMesh = new THREE.Mesh(
      i % 2 === 0 ? splinterCoreGeoA : splinterCoreGeoB,
      ctx.shadedMat,
    );
    splinter.add(coreMesh);

    const inkFace = new THREE.Mesh(splinterInkGeo, ctx.darkCoreMat);
    inkFace.position.set(-0.02, 0, 0.024);
    splinter.add(inkFace);

    // Razor glowing crystal edge hugging the fracture tip & upper bevel (never wraps the dark core!)
    const edgeMesh = new THREE.Mesh(
      splinterEdgeGeo,
      i % 2 === 0 ? ctx.secondaryMat : ctx.primaryMat,
    );
    edgeMesh.position.set(0.11, i % 2 === 0 ? 0.036 : -0.036, 0);
    edgeMesh.rotation.z = i % 2 === 0 ? 0.14 : -0.14;
    splinter.add(edgeMesh);

    const data: RvSplinterData = {
      angle: angles[i],
      zDir: zDirs[i],
      implodeSpeed: implodeSpeeds[i],
      ruptureSpeed: ruptureSpeeds[i],
      tumbleX: tumbleSigns[i] * (3.2 + (i % 3) * 0.95),
      tumbleY: -tumbleSigns[i] * (2.8 + ((i + 1) % 3) * 0.85),
      tumbleZ: tumbleSigns[i] * (2.2 + (i % 2) * 1.15),
      scaleBias: 0.88 + (i % 3) * 0.13,
    };
    splinter.userData = data;

    ctx.root.add(splinter);
    splinters.push(splinter);
  }
  ctx.partLists.splinters = splinters;
}

function animateVoidExecute(slot: CombatFinisherSlot, u: number, t: number): void {
  const phase = evalFinisherPhase(u);
  const vis = phase.visibility;
  const radius = slot.radius;
  const rUnit = radius / 1.60;

  const p0 = slot.primaryRgb[0];
  const p1 = slot.primaryRgb[1];
  const p2 = slot.primaryRgb[2];
  const s0 = slot.secondaryRgb[0];
  const s1 = slot.secondaryRgb[1];
  const s2 = slot.secondaryRgb[2];

  // HDR strictly clamped: <= 1.48 during implosion anticipation, <= 1.80 during rupture
  let hdrGain: number;
  let hdrCap: number;
  if (phase.phaseIndex === 0) {
    hdrGain = lerp(0.58, 0.83, phase.anticipation);
    hdrCap = 1.48;
  } else if (phase.phaseIndex === 1) {
    const surge = Math.sin(clamp((u - 0.16) / 0.40, 0, 1) * Math.PI);
    hdrGain = lerp(0.92, 1.04, surge);
    hdrCap = COMBAT_FINISHER_MAX_HDR;
  } else {
    hdrGain = lerp(0.90, 0.12, smoothstep(0, 1, phase.dissipate));
    hdrCap = COMBAT_FINISHER_MAX_HDR;
  }

  setFinisherHDR(slot.primaryMat.color, p0 * hdrGain, p1 * hdrGain, p2 * hdrGain, hdrCap);
  setFinisherHDR(slot.secondaryMat.color, s0 * hdrGain, s1 * hdrGain, s2 * hdrGain, hdrCap);
  // Deep abyssal void black-violet ink core
  slot.darkCoreMat.color.setRGB(0.03, 0.01, 0.06);

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.97, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.94, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.90, 0, 1);

  // --- 1. Animate Dark-Violet Spatial Tear Crescent ---
  const voidTear = slot.parts.voidTear;
  if (voidTear) {
    if (phase.phaseIndex === 0) {
      // Pinch tight under gravitational implosion tension (scale -> ~0.30)
      const a = phase.anticipation;
      const pinch = lerp(0.42, 0.30, a) * radius;
      const tremble = Math.sin(t * 86) * 0.025 * a;
      voidTear.scale.set(pinch * (1 - 0.10 * a), pinch * (1 + 0.08 * a), pinch);
      voidTear.rotation.set(0.14 * a, -0.18 + tremble, -0.28 - a * 0.24);
    } else if (phase.phaseIndex === 1) {
      // RUPTURE OUTWARD!! Snap wide with overshoot -> ~0.72 * slot.radius (clears arena floor cleanly)
      const overshoot = clamp(phase.snapOvershoot, 0, 1.25);
      const tearScale = lerp(0.30, 0.68, overshoot) * radius;
      voidTear.scale.set(tearScale, tearScale, tearScale * 0.95);
      voidTear.rotation.set(
        lerp(0.14, -0.06, phase.snap),
        lerp(-0.18, 0.16, phase.snap),
        lerp(-0.52, 0.24, phase.snap),
      );
    } else {
      // Collapse along its spatial seam (pinch X narrow while stretching Y vertically)
      const d = smoothstep(0, 1, phase.dissipate);
      const sx = lerp(0.68, 0.08, d) * radius;
      const sy = lerp(0.68, 0.80, d) * radius;
      const sz = lerp(0.65, 0.16, d) * radius;
      voidTear.scale.set(sx, sy, sz);
      voidTear.rotation.set(-0.06, 0.16 + d * 0.18, 0.24 + d * 0.20);
    }
  }

  // --- 2. Animate Singularity Focal Core ---
  const core = slot.parts.singularityCore;
  if (core) {
    if (phase.phaseIndex === 0) {
      const a = phase.anticipation;
      const cs = lerp(1.05, 0.56, a) * rUnit;
      core.scale.setScalar(cs);
      core.rotation.set(a * 1.4, t * 4.5, -a * 2.2);
    } else if (phase.phaseIndex === 1) {
      const cs = lerp(0.56, 1.28, clamp(phase.snapOvershoot, 0, 1.25)) * rUnit;
      core.scale.setScalar(cs);
      core.rotation.set(1.4 + phase.snap * 2.6, t * 6.0, -2.2 + phase.snap * 3.8);
    } else {
      const d = smoothstep(0, 1, phase.dissipate);
      core.scale.setScalar(lerp(1.28, 0.08, d) * rUnit);
      core.rotation.set(4.0 + d * 1.2, t * 3.0, 1.6 + d * 1.6);
    }
  }

  // --- 3. Animate 6 Reality Splinters (SIGNATURE IMPLODE INWARD -> RUPTURE OUTWARD) ---
  const splinters = slot.partLists.splinters;
  if (splinters) {
    for (let i = 0; i < splinters.length; i++) {
      const splinter = splinters[i];
      const data = splinter.userData as RvSplinterData;
      const ca = Math.cos(data.angle);
      const sa = Math.sin(data.angle);

      if (phase.phaseIndex === 0) {
        // IMPLODE INWARD: pull sharply from r = 0.74 * radius down to r = 0.22 * radius!
        const pull = Math.pow(phase.anticipation, 1.32);
        const r = lerp(0.74, 0.22, pull) * radius * lerp(1, data.implodeSpeed, 0.15);
        const z = data.zDir * r * 0.85;
        const sc = rUnit * 1.52 * data.scaleBias * lerp(0.86, 1.04, pull);

        splinter.position.set(ca * r, sa * r, z);
        // Aim tips sharply inward toward the collapsing singularity
        splinter.rotation.set(
          data.zDir * 0.85 * pull,
          Math.sin(t * 42 + i) * 0.16 * pull,
          data.angle + Math.PI,
        );
        splinter.scale.setScalar(sc);
      } else if (phase.phaseIndex === 1) {
        // RUPTURE OUTWARD: blast explosively from r = 0.22 -> 0.94 * radius!
        const blast = phase.snap;
        const r = lerp(0.22, 0.94 * data.ruptureSpeed, blast) * radius;
        const z = data.zDir * r * 0.85;
        const overshootScale = 1.0 + Math.sin(clamp((u - 0.16) / 0.40, 0, 1) * Math.PI) * 0.16;
        const sc = rUnit * 1.58 * data.scaleBias * overshootScale;

        splinter.position.set(ca * r, sa * r, z);
        splinter.rotation.set(
          data.tumbleX * blast * 0.78,
          data.tumbleY * blast * 0.78,
          data.angle + data.tumbleZ * blast * 0.48,
        );
        splinter.scale.setScalar(sc);
      } else {
        // Weighted radial drift & smooth void dissipation
        const d = smoothstep(0, 1, phase.dissipate);
        const r = lerp(0.94, 1.12, d) * data.ruptureSpeed * radius;
        const z = data.zDir * r * 0.88;
        const scX = rUnit * 1.58 * data.scaleBias * lerp(1.0, 0.62, d);
        const scYZ = rUnit * 1.58 * data.scaleBias * lerp(1.0, 0.24, d);

        splinter.position.set(ca * r, sa * r, z);
        splinter.rotation.set(
          data.tumbleX * (0.78 + d * 0.36),
          data.tumbleY * (0.78 + d * 0.36),
          data.angle + data.tumbleZ * (0.48 + d * 0.22),
        );
        splinter.scale.set(scX, scYZ, scYZ);
      }
    }
  }
}

// ============================================================================
// 4. Pooled Zero-Allocation CombatFinisherVfxView Controller
// ============================================================================

export class CombatFinisherVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: CombatFinisherSlot[] = [];
  private readonly slotsByKind: Record<CombatFinisherKind, CombatFinisherSlot[]> = {
    parry_clash: [],
    crit_cleave: [],
    riposte_break: [],
    void_execute: [],
  };
  private spawnCounter = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'combatFinisherVfxView';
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
    for (let k = 0; k < COMBAT_FINISHER_KINDS.length; k++) {
      const kind = COMBAT_FINISHER_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? COMBAT_FINISHER_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `finisher_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setFinisherHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.86,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setFinisherHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.05, 0.03, 0.08),
          transparent: true,
          opacity: 0.96,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: CombatFinisherBuildCtx = {
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'parry_clash': buildParryClashSlot(ctx); break;
          case 'crit_cleave': buildCritCleaveSlot(ctx); break;
          case 'riposte_break': buildRiposteBreakSlot(ctx); break;
          case 'void_execute': buildVoidExecuteSlot(ctx); break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: CombatFinisherSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          parts,
          partLists,
          active: false,
          age: 0,
          duration: spec.duration,
          radius: spec.defaultRadius,
          yaw: 0,
          spawnOrder: 0,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  /**
   * Triggers (or recycles) a pooled sculpted combat climax impact VFX at (x, y, z) oriented to `yaw`.
   * Returns the slot id (or -1 if disposed). Zero runtime allocations.
   */
  trigger(
    kind: CombatFinisherKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    radius?: number,
    colorHex?: number,
  ): number {
    if (this.disposed) return -1;
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return -1;

    let slot: CombatFinisherSlot | null = null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        slot = pool[i];
        break;
      }
    }
    if (!slot) {
      slot = pool[0];
      for (let i = 1; i < pool.length; i++) {
        if (pool[i].spawnOrder < slot.spawnOrder) slot = pool[i];
      }
    }

    const spec = slot.spec;
    slot.active = true;
    slot.age = 0;
    slot.duration = spec.duration;
    slot.radius = clamp(radius ?? spec.defaultRadius, 0.4, 6.0);
    slot.yaw = yaw;
    slot.spawnOrder = ++this.spawnCounter;

    const pRgb = resolveFinisherColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.86 + 0.14, 0, COMBAT_FINISHER_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.86 + 0.14, 0, COMBAT_FINISHER_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.86 + 0.14, 0, COMBAT_FINISHER_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, 0, this.elapsed);
    return slot.id;
  }

  private animateSlot(slot: CombatFinisherSlot, u: number, t: number): void {
    switch (slot.kind) {
      case 'parry_clash': animateParryClash(slot, u, t); break;
      case 'crit_cleave': animateCritCleave(slot, u, t); break;
      case 'riposte_break': animateRiposteBreak(slot, u, t); break;
      case 'void_execute': animateVoidExecute(slot, u, t); break;
    }
  }

  /** Advances all active pooled combat finishers with zero per-frame allocations. */
  update(dt: number, t?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = t !== undefined ? t : this.elapsed + step;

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
      this.animateSlot(slot, u, this.elapsed);
    }
  }

  /** Returns the current count of active combat finisher effects. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active finishers to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the finisher group from the scene and frees all GPU resources. */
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
