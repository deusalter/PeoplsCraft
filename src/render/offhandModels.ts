// Sculpted 3D Tiered Offhand Shields, Parry Bucklers, Arcane Focuses & Back-Gear Props.
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (lofted cross-sections, beveled shield contours, carved bosses,
//     faceted filigree cages, tapered leather quivers, fluted greatsword scabbards)
//   - Strictly THREE.NormalBlending on every single material (zero additive blowout)
//   - Strictly clamped HDR <= 1.80 (inlay accents <= 1.78 at rest, <= 1.80 on guard/deflect/channel)
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Clean reusable API: OFFHAND_ARCHETYPES, resolveOffhandArchetype, buildOffhandModel,
//     updateOffhandAnim, disposeOffhandModel.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type OffhandCategory = 'shield' | 'focus' | 'backgear';

export type OffhandKey =
  // 6 Sculpted Tiered Shields & Parry Bucklers
  | 'iron_kite_shield'
  | 'gold_aegis_buckler'
  | 'lumenite_bulwark'
  | 'aetherium_star_buckler'
  | 'hollow_obsidian_bastion'
  | 'eclipse_rift_ward'
  // 4 Sculpted Arcane Focuses & Relics
  | 'ember_grimoire'
  | 'frost_astrolabe'
  | 'storm_conduit_orb'
  | 'void_reliquary_lantern'
  // 2 Sculpted Back-Gear Props
  | 'ranger_quiver'
  | 'sovereign_scabbard';

export interface OffhandArchetypeSpec {
  readonly key: OffhandKey;
  readonly label: string;
  readonly category: OffhandCategory;
  readonly tier: number;
  /** Rest HDR accent color (strictly <= 1.78). */
  readonly hdrBase: RGB;
  /** Peak guard / deflect / channel HDR accent color (strictly <= 1.80). */
  readonly hdrPeak: RGB;
}

export const OFFHAND_MAX_HDR = 1.8;
const TAU = Math.PI * 2;

export const OFFHAND_ARCHETYPES: readonly OffhandArchetypeSpec[] = [
  {
    key: 'iron_kite_shield',
    label: 'Iron Kite Shield',
    category: 'shield',
    tier: 2,
    hdrBase: [0.96, 1.24, 1.56],
    hdrPeak: [1.34, 1.58, 1.78],
  },
  {
    key: 'gold_aegis_buckler',
    label: 'Gold Aegis Buckler',
    category: 'shield',
    tier: 4,
    hdrBase: [1.62, 1.18, 0.34],
    hdrPeak: [1.78, 1.46, 0.56],
  },
  {
    key: 'lumenite_bulwark',
    label: 'Lumenite Bulwark',
    category: 'shield',
    tier: 5,
    hdrBase: [0.34, 1.54, 1.66],
    hdrPeak: [0.64, 1.74, 1.79],
  },
  {
    key: 'aetherium_star_buckler',
    label: 'Aetherium Star Buckler',
    category: 'shield',
    tier: 7,
    hdrBase: [0.56, 1.32, 1.74],
    hdrPeak: [0.88, 1.58, 1.80],
  },
  {
    key: 'hollow_obsidian_bastion',
    label: 'Hollow Obsidian Bastion',
    category: 'shield',
    tier: 8,
    hdrBase: [1.18, 0.42, 1.68],
    hdrPeak: [1.48, 0.68, 1.79],
  },
  {
    key: 'eclipse_rift_ward',
    label: 'Eclipse Rift Ward',
    category: 'shield',
    tier: 10,
    hdrBase: [1.68, 0.34, 1.16],
    hdrPeak: [1.80, 0.62, 1.46],
  },
  {
    key: 'ember_grimoire',
    label: 'Ember Grimoire',
    category: 'focus',
    tier: 4,
    hdrBase: [1.66, 0.72, 0.18],
    hdrPeak: [1.80, 1.06, 0.36],
  },
  {
    key: 'frost_astrolabe',
    label: 'Frost Astrolabe',
    category: 'focus',
    tier: 5,
    hdrBase: [0.46, 1.44, 1.74],
    hdrPeak: [0.78, 1.68, 1.80],
  },
  {
    key: 'storm_conduit_orb',
    label: 'Storm Conduit Orb',
    category: 'focus',
    tier: 7,
    hdrBase: [0.36, 1.48, 1.76],
    hdrPeak: [0.76, 1.72, 1.80],
  },
  {
    key: 'void_reliquary_lantern',
    label: 'Void Reliquary Lantern',
    category: 'focus',
    tier: 9,
    hdrBase: [1.46, 0.38, 1.74],
    hdrPeak: [1.74, 0.68, 1.80],
  },
  {
    key: 'ranger_quiver',
    label: 'Ranger Quiver',
    category: 'backgear',
    tier: 4,
    hdrBase: [0.68, 1.54, 1.18],
    hdrPeak: [0.96, 1.76, 1.42],
  },
  {
    key: 'sovereign_scabbard',
    label: 'Sovereign Scabbard',
    category: 'backgear',
    tier: 8,
    hdrBase: [1.64, 1.08, 0.34],
    hdrPeak: [1.80, 1.38, 0.58],
  },
];

export const OFFHAND_KEYS: readonly OffhandKey[] = OFFHAND_ARCHETYPES.map((a) => a.key);

const ARCHETYPE_BY_KEY = new Map<OffhandKey, OffhandArchetypeSpec>(
  OFFHAND_ARCHETYPES.map((a) => [a.key, a]),
);

function isOffhandKey(v: string): v is OffhandKey {
  return ARCHETYPE_BY_KEY.has(v as OffhandKey);
}

// ============================================================================
// 1. sRGB-to-Linear Vertex Color Decoding & Shared Sculpting Helpers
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

/** Clamps HDR color channels strictly to <= OFFHAND_MAX_HDR (1.80). */
function setOffhandHDR(target: THREE.Color, r: number, g: number, b: number, maxVal = OFFHAND_MAX_HDR): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, OFFHAND_MAX_HDR));
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeLinearSculptedGeo(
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
  const ly = 0.76;
  const lz = 0.53;
  const hx = 0.25;
  const hy = 0.68;
  const hz = 0.69;
  const aoStrength = opts.aoStrength ?? 0.26;
  const rimPower = opts.rimPower ?? 1.85;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.28;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.36 + 0.72 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 11) * metallicSpec;
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength + Math.max(0, ny) * 0.08;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.35 + base[0]), 0, 1.32);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.35 + base[1]), 0, 1.32);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.35 + base[2]), 0, 1.32);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a lofted vertical armor/prop geometry with sRGB-decoded linear vertex shading. */
function buildLinearLoftGeo(
  rings: readonly LoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
  } = {},
): THREE.BufferGeometry {
  const base = srgbHexToLinear(baseHex);
  const rim = srgbHexToLinear(rimHex);
  const geo = buildLoftedArmorGeo(rings, sides, base, rim, {
    capTop: opts.capTop ?? true,
    capBottom: opts.capBottom ?? true,
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.28,
  });
  return bakeLinearSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.28,
  });
}

interface BeveledShieldBodyOptions {
  /**
   * Optional explicit interior center (cx, cy) for concave/crescent contours.
   * When omitted, defaults to the contour's local centroid (average of XY points).
   */
  center?: readonly [number, number];
}

/**
 * Builds a sculpted 3D faceted shield body from a 2D closed contour (XY points)
 * with curved front crown (+Z dome), chamfered outer bevel rim, and recessed armored back (-Z).
 */
function buildBeveledShieldBodyGeo(
  contour: readonly (readonly [number, number])[],
  depthFront: number,
  depthBack: number,
  bevelInset: number,
  domeCrown: number,
  baseHex: number,
  rimHex: number,
  metallicSpec = 0.34,
  opts?: BeveledShieldBodyOptions,
): THREE.BufferGeometry {
  const n = contour.length;
  const positions: number[] = [];
  const indices: number[] = [];

  let cx = 0;
  let cy = 0;
  if (opts?.center) {
    cx = opts.center[0];
    cy = opts.center[1];
  } else if (n > 0) {
    for (let i = 0; i < n; i++) {
      cx += contour[i][0];
      cy += contour[i][1];
    }
    cx /= n;
    cy /= n;
  }

  // Ring 0: front center crown apex
  positions.push(cx, cy, depthFront + domeCrown);
  // Ring 1: inner front bevel ring (1..n)
  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    positions.push(
      cx + (x - cx) * (1 - bevelInset),
      cy + (y - cy) * (1 - bevelInset),
      depthFront + domeCrown * 0.32,
    );
  }
  // Ring 2: outer front rim edge (n+1..2n)
  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    positions.push(x, y, depthFront * 0.28);
  }
  // Ring 3: outer back rim edge (2n+1..3n)
  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    positions.push(
      cx + (x - cx) * 0.96,
      cy + (y - cy) * 0.96,
      -depthBack * 0.55,
    );
  }
  // Ring 4: inner back bevel ring (3n+1..4n)
  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    positions.push(
      cx + (x - cx) * (1 - bevelInset * 1.15),
      cy + (y - cy) * (1 - bevelInset * 1.15),
      -depthBack,
    );
  }
  // Back center vertex (4n+1)
  const backCenter = 4 * n + 1;
  positions.push(cx, cy, -depthBack * 0.82);

  for (let i = 0; i < n; i++) {
    const ni = (i + 1) % n;
    const f1a = 1 + i;
    const f1b = 1 + ni;
    const f2a = n + 1 + i;
    const f2b = n + 1 + ni;
    const b1a = 2 * n + 1 + i;
    const b1b = 2 * n + 1 + ni;
    const b2a = 3 * n + 1 + i;
    const b2b = 3 * n + 1 + ni;

    // Front dome fan
    indices.push(0, f1a, f1b);
    // Front chamfer bevel
    indices.push(f1a, f2a, f1b, f1b, f2a, f2b);
    // Outer perimeter edge
    indices.push(f2a, b1a, f2b, f2b, b1a, b1b);
    // Back chamfer bevel
    indices.push(b1a, b2a, b1b, b1b, b2a, b2b);
    // Back face fan
    indices.push(backCenter, b2b, b2a);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeLinearSculptedGeo(geo, baseHex, rimHex, { aoStrength: 0.24, metallicSpec });
}

/**
 * Builds a closed beveled perimeter rim frame or glowing inlay band following a 2D XY contour.
 */
function buildContourFrameGeo(
  contour: readonly (readonly [number, number])[],
  innerScale: number,
  outerScale: number,
  zCenter: number,
  halfThick: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const n = contour.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const [x, y] = contour[i];
    const midS = (innerScale + outerScale) * 0.5;
    // 4-point diamond bezel cross-section per contour vertex
    positions.push(
      x * innerScale, y * innerScale, zCenter,
      x * midS, y * midS, zCenter + halfThick,
      x * outerScale, y * outerScale, zCenter,
      x * midS, y * midS, zCenter - halfThick,
    );
  }

  for (let i = 0; i < n; i++) {
    const ni = (i + 1) % n;
    const a = i * 4;
    const b = ni * 4;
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
  if (shade) {
    return bakeLinearSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: shade.metallicSpec ?? 0.38,
    });
  }
  return geo;
}

/**
 * Builds a curved forearm grip / leather strap arch along a quadratic Bezier path
 * with octagonal cross-section (zero raw cubic primitives).
 */
function buildStrapArchGeo(
  p0: readonly [number, number, number],
  p1: readonly [number, number, number],
  p2: readonly [number, number, number],
  radiusX: number,
  radiusY: number,
  segs: number,
  sides: number,
  baseHex: number,
  rimHex: number,
  metallicSpec = 0.26,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const evalPt = (u: number): [number, number, number] => {
    const inv = 1 - u;
    return [
      inv * inv * p0[0] + 2 * inv * u * p1[0] + u * u * p2[0],
      inv * inv * p0[1] + 2 * inv * u * p1[1] + u * u * p2[1],
      inv * inv * p0[2] + 2 * inv * u * p1[2] + u * u * p2[2],
    ];
  };

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const [cx, cy, cz] = evalPt(u);
    const [nx, ny, nz] = evalPt(Math.min(1, u + 0.02));
    const [px, py, pz] = evalPt(Math.max(0, u - 0.02));
    const tx = nx - px;
    const ty = ny - py;
    const tz = nz - pz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const uz = tz / tLen;

    const refX = Math.abs(uy) < 0.85 ? 0 : 1;
    const refY = Math.abs(uy) < 0.85 ? 1 : 0;
    let bx = -uz * refY;
    let by = uz * refX;
    let bz = ux * refY - uy * refX;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen;
    by /= bLen;
    bz /= bLen;
    const rx = by * uz - bz * uy;
    const ry = bz * ux - bx * uz;
    const rz = bx * uy - by * ux;

    const swell = 0.85 + 0.15 * Math.sin(u * Math.PI);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * radiusX * swell;
      const sa = Math.sin(a) * radiusY * swell;
      positions.push(cx + bx * ca + rx * sa, cy + by * ca + ry * sa, cz + bz * ca + rz * sa);
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeLinearSculptedGeo(geo, baseHex, rimHex, { aoStrength: 0.24, metallicSpec });
}

/**
 * Builds a faceted embossed emblem star / chevron diamond crest lying in the XY plane
 * with raised front central ridge (+Z).
 */
function buildEmblemStarGeo(
  points: number,
  outerR: number,
  innerR: number,
  zPeak: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const verts = points * 2;
  const positions: number[] = [0, 0, zPeak, 0, 0, -zPeak * 0.28];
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
    return bakeLinearSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.42,
    });
  }
  return geo;
}

// ============================================================================
// 2. Rig Context & Archetype Resolution
// ============================================================================

export interface OffhandRigData {
  readonly key: OffhandKey;
  readonly category: OffhandCategory;
  readonly spec: OffhandArchetypeSpec;
  readonly core: THREE.Group;
  readonly ringOuter: THREE.Group;
  readonly ringInner: THREE.Group;
  readonly sigil: THREE.Group;
  readonly grip: THREE.Group;
  readonly hdrMats: THREE.MeshBasicMaterial[];
  readonly secondaryHdrMats: THREE.MeshBasicMaterial[];
  readonly extras: Record<string, THREE.Object3D>;
  readonly geometries: THREE.BufferGeometry[];
  readonly materials: THREE.Material[];
}

export interface BuildRigCtx {
  readonly root: THREE.Group;
  readonly core: THREE.Group;
  readonly ringOuter: THREE.Group;
  readonly ringInner: THREE.Group;
  readonly sigil: THREE.Group;
  readonly grip: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly hdrPrimaryMat: THREE.MeshBasicMaterial;
  readonly hdrSecondaryMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly trackMat: <T extends THREE.Material>(m: T) => T;
  readonly extras: Record<string, THREE.Object3D>;
}

function parseTierNumber(armorTier?: number | string | null, weaponId?: string | null): number {
  if (typeof armorTier === 'number' && Number.isFinite(armorTier)) {
    return clamp(Math.round(armorTier), 0, 10);
  }
  const probe = `${armorTier ?? ''} ${weaponId ?? ''}`.toLowerCase();
  if (/(eclipse|void|duelist|crucible|prism|kala|sunder|sovereign)/.test(probe)) return 10;
  if (/(hollow|obsidian|umbrite|noctrium|shadow)/.test(probe)) return 8;
  if (/(aether|aetherium|skydancer|stormcaller|tempest|storm)/.test(probe)) return 7;
  if (/(lumenite|crystal|frost|glacier)/.test(probe)) return 5;
  if (/(gold|aegis|cinder|ember|solar|copper)/.test(probe)) return 4;
  if (/(iron|steel|stone|wood|hide)/.test(probe)) return 2;
  return 2;
}

/**
 * Resolves the appropriate sculpted Offhand or Back-Gear archetype from the player's
 * held weapon ID, armor tier (numeric 0..10 or material/set name), and equipped relic ID.
 */
export function resolveOffhandArchetype(
  heldWeaponId?: string | null,
  armorTier?: number | string | null,
  relicId?: string | null,
): OffhandKey {
  const relic = (relicId ?? '').trim().toLowerCase();
  const weapon = (heldWeaponId ?? '').trim().toLowerCase();

  // Direct OffhandKey override on relicId or weaponId
  if (relic && isOffhandKey(relic)) return relic;
  if (weapon && isOffhandKey(weapon)) return weapon;

  // Explicit relic/focus keywords take precedence
  if (relic) {
    if (/(ember|fire|cinder|solar|grimoire|tome|pyre)/.test(relic)) return 'ember_grimoire';
    if (/(frost|ice|cryo|glacier|astrolabe|naga|sita)/.test(relic)) return 'frost_astrolabe';
    if (/(storm|tempest|lightning|thunder|conduit|vajra|spark)/.test(relic)) return 'storm_conduit_orb';
    if (/(void|reliquary|lantern|wisp|kala|rift_lantern|eclipse_lantern)/.test(relic)) return 'void_reliquary_lantern';
    if (/(quiver|arrow|ranger)/.test(relic)) return 'ranger_quiver';
    if (/(scabbard|sheath|sovereign)/.test(relic)) return 'sovereign_scabbard';
    if (/(eclipse_ward|rift_ward|ward)/.test(relic)) return 'eclipse_rift_ward';
    if (/(obsidian|bastion|hollow)/.test(relic)) return 'hollow_obsidian_bastion';
    if (/(aether|star_buckler)/.test(relic)) return 'aetherium_star_buckler';
    if (/(lumenite|bulwark)/.test(relic)) return 'lumenite_bulwark';
    if (/(gold|aegis|buckler)/.test(relic)) return 'gold_aegis_buckler';
    if (/(iron|kite|shield)/.test(relic)) return 'iron_kite_shield';
  }

  const tier = parseTierNumber(armorTier, weapon);

  // Ranged bows & crossbows -> sculpted Ranger Quiver back-gear
  if (/(bow|crossbow|longbow|shortbow|recurve|sling|ranged|quiver)/.test(weapon)) {
    return 'ranger_quiver';
  }

  // Arcane staves, wands, tomes, foci & summon conduits -> 4 Sculpted Arcane Focuses
  if (/(staff|wand|rod|grimoire|tome|focus|scepter|orb|catalyst|magic|summon|lantern)/.test(weapon)) {
    if (/(void|eclipse|rift|hollow|shadow|umbrite|noctrium|moon|kala)/.test(weapon)) return 'void_reliquary_lantern';
    if (/(storm|tempest|lightning|thunder|aether|vajra|sky)/.test(weapon)) return 'storm_conduit_orb';
    if (/(frost|ice|cryo|glacier|lumenite|crystal|snow)/.test(weapon)) return 'frost_astrolabe';
    if (/(ember|fire|cinder|flame|solar|sun|gold)/.test(weapon)) return 'ember_grimoire';
    if (tier >= 8) return 'void_reliquary_lantern';
    if (tier >= 6) return 'storm_conduit_orb';
    if (tier >= 5) return 'frost_astrolabe';
    return 'ember_grimoire';
  }

  // Heavy two-handed greatswords, odachi & sovereign blades -> Sovereign Scabbard back-gear
  if (/(greatsword|odachi|claymore|zweihander|sovereign|cleaver|halberd|glaive|scythe)/.test(weapon)) {
    return 'sovereign_scabbard';
  }

  // Standard melee / default -> 6 Tiered Shields & Parry Bucklers
  if (tier >= 9) return 'eclipse_rift_ward';
  if (tier >= 8) return 'hollow_obsidian_bastion';
  if (tier >= 6) return 'aetherium_star_buckler';
  if (tier >= 5) return 'lumenite_bulwark';
  if (tier >= 3) return 'gold_aegis_buckler';
  return 'iron_kite_shield';
}

// ============================================================================
// B11 Sculpted Tiered Shields & Parry Bucklers (6 Archetypes)
// Splices directly into src/render/offhandModels.ts inside Section 3.
// Uses shared helpers from src/render/offhandModels.ts & src/render/bossRig.ts:
//   THREE, TAU, lerp, BuildRigCtx, LoftRing, srgbHexToLinear, setOffhandHDR,
//   bakeLinearSculptedGeo, buildLinearLoftGeo, buildBeveledShieldBodyGeo,
//   buildContourFrameGeo, buildStrapArchGeo, buildEmblemStarGeo,
//   buildCurvedHornGeo, buildCurvedPlateGeo.
// ============================================================================

type ShieldPoint2 = readonly [number, number];

/** Reverses a CCW 2D contour so buildContourFrameGeo emits outward-facing FrontSide normals. */
function shieldReverseContour(contour: readonly ShieldPoint2[]): ShieldPoint2[] {
  const out: ShieldPoint2[] = [];
  for (let i = contour.length - 1; i >= 0; i--) {
    out.push(contour[i]);
  }
  return out;
}

/** Builds a CCW regular elliptical/polygonal 2D contour in the XY plane. */
function shieldRegularContour(
  sides: number,
  rx: number,
  ry: number,
  angleOffset = Math.PI * 0.5,
): ShieldPoint2[] {
  const pts: ShieldPoint2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU + angleOffset;
    pts.push([Math.cos(a) * rx, Math.sin(a) * ry]);
  }
  return pts;
}

/** Builds a CCW alternating outer/inner scalloped or star-pointed 2D contour in the XY plane. */
function shieldScallopedContour(
  lobes: number,
  outerR: number,
  innerR: number,
  angleOffset = Math.PI * 0.5,
): ShieldPoint2[] {
  const count = lobes * 2;
  const pts: ShieldPoint2[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + angleOffset;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Converts an indexed primitive to non-indexed, applies optional transform, and bakes linear vertex shading. */
function shieldBakePrim(
  source: THREE.BufferGeometry,
  baseHex: number,
  rimHex: number,
  opts: {
    tx?: number;
    ty?: number;
    tz?: number;
    rx?: number;
    ry?: number;
    rz?: number;
    sx?: number;
    sy?: number;
    sz?: number;
    aoStrength?: number;
    metallicSpec?: number;
  } = {},
): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();
  if (opts.sx !== undefined || opts.sy !== undefined || opts.sz !== undefined) {
    geo.scale(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  }
  if (opts.rx) geo.rotateX(opts.rx);
  if (opts.ry) geo.rotateY(opts.ry);
  if (opts.rz) geo.rotateZ(opts.rz);
  if (opts.tx || opts.ty || opts.tz) {
    geo.translate(opts.tx ?? 0, opts.ty ?? 0, opts.tz ?? 0);
  }
  geo.computeVertexNormals();
  return bakeLinearSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.22,
    metallicSpec: opts.metallicSpec ?? 0.36,
  });
}

/** Transforms an unshaded (HDR) geometry into final local space and ensures non-indexed flat normals. */
function shieldPrepHdrGeo(
  source: THREE.BufferGeometry,
  opts: {
    tx?: number;
    ty?: number;
    tz?: number;
    rx?: number;
    ry?: number;
    rz?: number;
    sx?: number;
    sy?: number;
    sz?: number;
  } = {},
): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();
  if (opts.sx !== undefined || opts.sy !== undefined || opts.sz !== undefined) {
    geo.scale(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  }
  if (opts.rx) geo.rotateX(opts.rx);
  if (opts.ry) geo.rotateY(opts.ry);
  if (opts.rz) geo.rotateZ(opts.rz);
  if (opts.tx || opts.ty || opts.tz) {
    geo.translate(opts.tx ?? 0, opts.ty ?? 0, opts.tz ?? 0);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Merges multiple non-indexed geometries into one BufferGeometry and disposes the inputs. */
function shieldMergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  let totalVerts = 0;
  let allHaveColor = geos.length > 0;

  for (let i = 0; i < geos.length; i++) {
    const raw = geos[i];
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (g !== raw) raw.dispose();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.color) allHaveColor = false;
    totalVerts += g.attributes.position.count;
    normalized.push(g);
  }

  const posOut = new Float32Array(totalVerts * 3);
  const nrmOut = new Float32Array(totalVerts * 3);
  const colOut = allHaveColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (let i = 0; i < normalized.length; i++) {
    const g = normalized[i];
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    const c = colOut ? (g.attributes.color as THREE.BufferAttribute) : null;
    const count = p.count;
    for (let v = 0; v < count; v++) {
      const idx = (offset + v) * 3;
      posOut[idx] = p.getX(v);
      posOut[idx + 1] = p.getY(v);
      posOut[idx + 2] = p.getZ(v);
      nrmOut[idx] = n.getX(v);
      nrmOut[idx + 1] = n.getY(v);
      nrmOut[idx + 2] = n.getZ(v);
      if (colOut && c) {
        colOut[idx] = c.getX(v);
        colOut[idx + 1] = c.getY(v);
        colOut[idx + 2] = c.getZ(v);
      }
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrmOut, 3));
  if (colOut) {
    merged.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  }
  return merged;
}

/** Tracks geometry, creates a named Mesh, and attaches it to the target group. */
function shieldAddMesh(
  ctx: BuildRigCtx,
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
  pos?: readonly [number, number, number],
  rot?: readonly [number, number, number],
): THREE.Mesh {
  const mesh = new THREE.Mesh(ctx.trackGeo(geo), mat);
  mesh.name = name;
  if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(mesh);
  return mesh;
}

/** Builds a sculpted domed umbo + flanged collar oriented along +Z. */
function shieldBuildBossDomeGeo(
  domeR: number,
  domeDepth: number,
  collarOuterR: number,
  zBase: number,
  domeHex: number,
  domeRimHex: number,
  collarHex: number,
  collarRimHex: number,
  segs = 10,
): THREE.BufferGeometry {
  const dome = shieldBakePrim(
    new THREE.SphereGeometry(domeR, segs, 5, 0, TAU, 0, Math.PI * 0.54),
    domeHex,
    domeRimHex,
    { rx: Math.PI * 0.5, sy: domeDepth / domeR, tz: zBase, metallicSpec: 0.44 },
  );
  const collarRings: LoftRing[] = [
    { y: 0, rx: collarOuterR, rz: collarOuterR },
    { y: 0.011, rx: collarOuterR * 0.92, rz: collarOuterR * 0.92 },
    { y: 0.018, rx: domeR * 0.94, rz: domeR * 0.94 },
  ];
  const collar = buildLinearLoftGeo(collarRings, segs, collarHex, collarRimHex, {
    capTop: false,
    capBottom: true,
    metallicSpec: 0.38,
  });
  collar.rotateX(Math.PI * 0.5);
  collar.translate(0, 0, zBase - 0.004);
  bakeLinearSculptedGeo(collar, collarHex, collarRimHex, { aoStrength: 0.22, metallicSpec: 0.38 });
  return shieldMergeGeos([collar, dome]);
}

/**
 * Builds the rear (-Z) forearm grip bar + twin sculpted curved forearm straps with clasps
 * and attaches them into ctx.grip.
 */
function shieldAddRearGripAssembly(
  ctx: BuildRigCtx,
  opts: {
    backZ: number;
    handleSpanY: number;
    handleArchZ: number;
    handleRad: number;
    strapHalfX: number;
    strapYTop: number;
    strapYBot: number;
    strapArchZ: number;
    strapRadX: number;
    strapRadY: number;
    handleHex: number;
    handleRimHex: number;
    strapHex: number;
    strapRimHex: number;
    claspHex: number;
    claspRimHex: number;
    prefix: string;
  },
): void {
  const bz = opts.backZ;

  // Sculpted vertical grip bar arch on -Z + twin end pommel sockets
  const barArch = buildStrapArchGeo(
    [0, -opts.handleSpanY, bz],
    [0, 0, bz - opts.handleArchZ],
    [0, opts.handleSpanY, bz],
    opts.handleRad,
    opts.handleRad * 0.85,
    6,
    6,
    opts.handleHex,
    opts.handleRimHex,
    0.34,
  );
  const topCap = shieldBakePrim(
    new THREE.OctahedronGeometry(opts.handleRad * 1.45, 0),
    opts.claspHex,
    opts.claspRimHex,
    { ty: opts.handleSpanY, tz: bz - 0.004, sx: 1.1, sy: 0.85, sz: 0.9, metallicSpec: 0.42 },
  );
  const botCap = shieldBakePrim(
    new THREE.OctahedronGeometry(opts.handleRad * 1.45, 0),
    opts.claspHex,
    opts.claspRimHex,
    { ty: -opts.handleSpanY, tz: bz - 0.004, sx: 1.1, sy: 0.85, sz: 0.9, metallicSpec: 0.42 },
  );
  shieldAddMesh(
    ctx,
    ctx.grip,
    shieldMergeGeos([barArch, topCap, botCap]),
    ctx.shadedMat,
    `${opts.prefix}_grip_bar`,
  );

  // Twin curved forearm straps arching across -Z with sculpted clasp studs
  const strapParts: THREE.BufferGeometry[] = [];
  const strapYs = [opts.strapYTop, opts.strapYBot];
  for (let i = 0; i < strapYs.length; i++) {
    const sy = strapYs[i];
    strapParts.push(
      buildStrapArchGeo(
        [-opts.strapHalfX, sy, bz],
        [0, sy, bz - opts.strapArchZ],
        [opts.strapHalfX, sy, bz],
        opts.strapRadX,
        opts.strapRadY,
        6,
        6,
        opts.strapHex,
        opts.strapRimHex,
        0.22,
      ),
    );
    // Clasp buckle studs at anchor ends + center buckle
    for (const sx of [-opts.strapHalfX, opts.strapHalfX]) {
      strapParts.push(
        shieldBakePrim(
          new THREE.OctahedronGeometry(opts.strapRadX * 1.15, 0),
          opts.claspHex,
          opts.claspRimHex,
          { tx: sx, ty: sy, tz: bz - 0.005, sx: 0.95, sy: 1.25, sz: 0.65, metallicSpec: 0.42 },
        ),
      );
    }
    strapParts.push(
      shieldBakePrim(
        new THREE.OctahedronGeometry(opts.strapRadX * 1.2, 0),
        opts.claspHex,
        opts.claspRimHex,
        { ty: sy, tz: bz - opts.strapArchZ * 0.56, sx: 1.25, sy: 1.1, sz: 0.55, metallicSpec: 0.44 },
      ),
    );
  }
  shieldAddMesh(
    ctx,
    ctx.grip,
    shieldMergeGeos(strapParts),
    ctx.shadedMat,
    `${opts.prefix}_forearm_straps`,
  );
}

// ----------------------------------------------------------------------------
// 1. Iron Kite Shield (Tier 2) — Classic tapered medieval kite shield
//    Dimensions: ~0.76m tall x ~0.50m wide
// ----------------------------------------------------------------------------

function buildIronKiteShield(ctx: BuildRigCtx): void {
  const steelBase = 0x5c6878;
  const steelRim = 0xb4c6da;
  const darkIronBase = 0x3b4554;
  const darkIronRim = 0x8ea4be;
  const silverBase = 0x9aaac0;
  const silverRim = 0xe2eefc;
  const leatherBase = 0x4b3120;
  const leatherRim = 0x8e6446;

  // Classic 12-point CCW medieval kite silhouette (arched brow tapering to forged tip)
  const kiteContour: ShieldPoint2[] = [
    [0.0, 0.38],
    [-0.145, 0.362],
    [-0.245, 0.295],
    [-0.248, 0.165],
    [-0.205, -0.015],
    [-0.125, -0.205],
    [0.0, -0.38],
    [0.125, -0.205],
    [0.205, -0.015],
    [0.248, 0.165],
    [0.245, 0.295],
    [0.145, 0.362],
  ];
  const kiteContourCW = shieldReverseContour(kiteContour);

  // [core] 1. Sculpted beveled gunmetal kite body
  shieldAddMesh(
    ctx,
    ctx.core,
    buildBeveledShieldBodyGeo(kiteContour, 0.036, 0.028, 0.14, 0.034, steelBase, steelRim, 0.36),
    ctx.shadedMat,
    'iron_kite_body',
  );

  // [core] 2. Hemisphere forged-iron boss dome + collared umbo
  shieldAddMesh(
    ctx,
    ctx.core,
    shieldBuildBossDomeGeo(0.084, 0.044, 0.104, 0.062, darkIronBase, darkIronRim, silverBase, silverRim, 10),
    ctx.shadedMat,
    'iron_kite_boss',
  );

  // [core] 3. Vertical + horizontal riveted iron cross straps following the kite dome
  const crossParts: THREE.BufferGeometry[] = [];
  const vertStrapRings: LoftRing[] = [
    { y: -0.31, rx: 0.016, rz: 0.008, zOff: 0.048 },
    { y: -0.15, rx: 0.024, rz: 0.011, zOff: 0.060, frontCrest: 0.006 },
    { y: 0.0, rx: 0.028, rz: 0.012, zOff: 0.067, frontCrest: 0.007 },
    { y: 0.17, rx: 0.026, rz: 0.011, zOff: 0.062, frontCrest: 0.006 },
    { y: 0.32, rx: 0.020, rz: 0.009, zOff: 0.050 },
  ];
  crossParts.push(
    buildLinearLoftGeo(vertStrapRings, 6, darkIronBase, darkIronRim, { metallicSpec: 0.38 }),
  );
  const horizStrapRings: LoftRing[] = [
    { y: -0.215, rx: 0.020, rz: 0.009, zOff: 0.052 },
    { y: -0.11, rx: 0.025, rz: 0.011, zOff: 0.063, frontCrest: 0.005 },
    { y: 0.0, rx: 0.027, rz: 0.012, zOff: 0.067, frontCrest: 0.006 },
    { y: 0.11, rx: 0.025, rz: 0.011, zOff: 0.063, frontCrest: 0.005 },
    { y: 0.215, rx: 0.020, rz: 0.009, zOff: 0.052 },
  ];
  const horizStrap = buildLinearLoftGeo(horizStrapRings, 6, darkIronBase, darkIronRim, {
    metallicSpec: 0.38,
  });
  horizStrap.rotateZ(Math.PI * 0.5);
  horizStrap.translate(0, 0.10, 0);
  bakeLinearSculptedGeo(horizStrap, darkIronBase, darkIronRim, { metallicSpec: 0.38 });
  crossParts.push(horizStrap);

  // Rivet studs along the cross straps
  const crossRivets: readonly (readonly [number, number, number])[] = [
    [0, 0.27, 0.066],
    [0, 0.18, 0.074],
    [0, -0.14, 0.072],
    [0, -0.25, 0.062],
    [-0.17, 0.10, 0.066],
    [-0.10, 0.10, 0.074],
    [0.10, 0.10, 0.074],
    [0.17, 0.10, 0.066],
  ];
  for (let i = 0; i < crossRivets.length; i++) {
    const [rx, ry, rz] = crossRivets[i];
    crossParts.push(
      shieldBakePrim(
        new THREE.OctahedronGeometry(0.012, 0),
        silverBase,
        silverRim,
        { tx: rx, ty: ry, tz: rz, sz: 0.6, metallicSpec: 0.48 },
      ),
    );
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(crossParts), ctx.shadedMat, 'iron_kite_cross_straps');

  // [core] 4. Sculpted curved upper brow reinforcement plate
  const browPlate = buildCurvedPlateGeo(
    0.34,
    0.105,
    0.026,
    0.014,
    srgbHexToLinear(darkIronBase),
    srgbHexToLinear(darkIronRim),
    { taperBot: 1.14, flareOut: 0.04, notchBot: 0.015 },
  );
  browPlate.translate(0, 0.345, 0.036);
  bakeLinearSculptedGeo(browPlate, darkIronBase, darkIronRim, { metallicSpec: 0.40 });
  shieldAddMesh(ctx, ctx.core, browPlate, ctx.shadedMat, 'iron_kite_brow_plate');

  // [core] 5. Heavy beveled dark-iron perimeter rim bezel (unified with shield body during guard)
  shieldAddMesh(
    ctx,
    ctx.core,
    buildContourFrameGeo(kiteContourCW, 0.915, 1.045, 0.020, 0.018, {
      baseHex: darkIronBase,
      rimHex: darkIronRim,
      metallicSpec: 0.42,
    }),
    ctx.shadedMat,
    'iron_kite_outer_bezel',
  );

  // [core] 6. Studded perimeter rim rivets (12 faceted steel studs unified with bezel)
  const rimStuds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < kiteContour.length; i++) {
    const [cx, cy] = kiteContour[i];
    rimStuds.push(
      shieldBakePrim(
        new THREE.OctahedronGeometry(0.0115, 0),
        silverBase,
        silverRim,
        { tx: cx * 0.975, ty: cy * 0.975, tz: 0.036, sz: 0.65, metallicSpec: 0.48 },
      ),
    );
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(rimStuds), ctx.shadedMat, 'iron_kite_rim_studs');

  // [ringOuter] 7. Crisp ice-blue steel glowing ward inlay ring
  shieldAddMesh(
    ctx,
    ctx.ringOuter,
    buildContourFrameGeo(kiteContourCW, 0.805, 0.865, 0.052, 0.008),
    ctx.hdrPrimaryMat,
    'iron_kite_ward_inlay',
  );

  // [ringInner] 8. Inner forged-silver filigree ring around central boss
  const innerOctCW = shieldReverseContour(shieldRegularContour(10, 0.126, 0.132, Math.PI * 0.5));
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(innerOctCW, 0.87, 1.02, 0.068, 0.009, {
      baseHex: silverBase,
      rimHex: silverRim,
      metallicSpec: 0.46,
    }),
    ctx.shadedMat,
    'iron_kite_inner_filigree',
  );

  // [ringInner] 9. Inner secondary ice-blue glowing rune ring
  const innerRuneCW = shieldReverseContour(shieldRegularContour(8, 0.152, 0.168, Math.PI * 0.125));
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(innerRuneCW, 0.90, 1.0, 0.066, 0.006),
    ctx.hdrSecondaryMat,
    'iron_kite_inner_runes',
  );

  // [sigil] 10. Embossed silver-steel chevron crest
  const chevLeft = buildLinearLoftGeo(
    [
      { y: 0.0, rx: 0.014, rz: 0.010 },
      { y: 0.06, rx: 0.017, rz: 0.012, frontCrest: 0.008 },
      { y: 0.115, rx: 0.008, rz: 0.006 },
    ],
    5,
    silverBase,
    silverRim,
    { metallicSpec: 0.48 },
  );
  chevLeft.rotateZ(0.56);
  chevLeft.translate(-0.004, -0.052, 0.102);
  const chevRight = buildLinearLoftGeo(
    [
      { y: 0.0, rx: 0.014, rz: 0.010 },
      { y: 0.06, rx: 0.017, rz: 0.012, frontCrest: 0.008 },
      { y: 0.115, rx: 0.008, rz: 0.006 },
    ],
    5,
    silverBase,
    silverRim,
    { metallicSpec: 0.48 },
  );
  chevRight.rotateZ(-0.56);
  chevRight.translate(0.004, -0.052, 0.102);
  const crestDiamond = buildEmblemStarGeo(4, 0.058, 0.025, 0.022, {
    baseHex: silverBase,
    rimHex: silverRim,
    metallicSpec: 0.50,
  });
  crestDiamond.translate(0, 0.026, 0.102);
  const sigilMetal = shieldMergeGeos([chevLeft, chevRight, crestDiamond]);
  bakeLinearSculptedGeo(sigilMetal, silverBase, silverRim, { metallicSpec: 0.48 });
  shieldAddMesh(ctx, ctx.sigil, sigilMetal, ctx.shadedMat, 'iron_kite_sigil_crest');

  // [sigil] 11. Crisp ice-blue glowing emblem core inlay
  const sigilGlow = shieldPrepHdrGeo(buildEmblemStarGeo(4, 0.036, 0.014, 0.014), {
    ty: 0.026,
    tz: 0.118,
  });
  shieldAddMesh(ctx, ctx.sigil, sigilGlow, ctx.hdrPrimaryMat, 'iron_kite_sigil_glow');

  // [grip] 12 & 13. Rear forged handle bar + twin curved leather forearm straps
  shieldAddRearGripAssembly(ctx, {
    backZ: -0.028,
    handleSpanY: 0.115,
    handleArchZ: 0.072,
    handleRad: 0.014,
    strapHalfX: 0.145,
    strapYTop: 0.155,
    strapYBot: -0.105,
    strapArchZ: 0.088,
    strapRadX: 0.016,
    strapRadY: 0.007,
    handleHex: darkIronBase,
    handleRimHex: darkIronRim,
    strapHex: leatherBase,
    strapRimHex: leatherRim,
    claspHex: silverBase,
    claspRimHex: silverRim,
    prefix: 'iron_kite',
  });
}

// ----------------------------------------------------------------------------
// 2. Gold Aegis Buckler (Tier 4) — Regal scalloped 12-sided gilded parry buckler
//    Dimensions: ~0.54m diameter (radius 0.27m)
// ----------------------------------------------------------------------------

function buildGoldAegisBuckler(ctx: BuildRigCtx): void {
  const goldBase = 0xd4a034;
  const goldRim = 0xffeaa0;
  const bronzeBase = 0x7a511e;
  const bronzeRim = 0xd6a656;
  const deepBronzeBase = 0x4c3012;
  const deepBronzeRim = 0xa87638;
  const leatherBase = 0x3b2214;
  const leatherRim = 0x7a4e34;

  // 24-vertex CCW 12-scallop lotus/sun buckler contour (compact ~0.55m parry buckler)
  const scallopContour = shieldScallopedContour(12, 0.260, 0.232, Math.PI * 0.5);
  const scallopContourCW = shieldReverseContour(scallopContour);

  // [core] 1. Sculpted beveled 12-scallop bronze-gold buckler body
  shieldAddMesh(
    ctx,
    ctx.core,
    buildBeveledShieldBodyGeo(scallopContour, 0.032, 0.024, 0.16, 0.036, bronzeBase, bronzeRim, 0.42),
    ctx.shadedMat,
    'gold_aegis_body',
  );

  // [core] 2. Fluted radial sun-ribs radiating from boss to 6 primary scallop peaks
  const ribParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU + Math.PI * 0.5;
    const rib = buildLinearLoftGeo(
      [
        { y: 0.082, rx: 0.013, rz: 0.009, zOff: 0.058, frontCrest: 0.005 },
        { y: 0.152, rx: 0.010, rz: 0.008, zOff: 0.052, frontCrest: 0.005 },
        { y: 0.218, rx: 0.006, rz: 0.006, zOff: 0.042 },
      ],
      4,
      goldBase,
      goldRim,
      { metallicSpec: 0.48 },
    );
    rib.rotateZ(angle - Math.PI * 0.5);
    ribParts.push(rib);
  }
  const mergedRibs = shieldMergeGeos(ribParts);
  bakeLinearSculptedGeo(mergedRibs, goldBase, goldRim, { metallicSpec: 0.48 });
  shieldAddMesh(ctx, ctx.core, mergedRibs, ctx.shadedMat, 'gold_aegis_radial_ribs');

  // [core] 3. Layered solar boss dome (stepped bronze base + gleaming burnished gold umbo)
  shieldAddMesh(
    ctx,
    ctx.core,
    shieldBuildBossDomeGeo(0.080, 0.042, 0.102, 0.062, goldBase, goldRim, deepBronzeBase, deepBronzeRim, 10),
    ctx.shadedMat,
    'gold_aegis_solar_boss',
  );

  // [core] 4. Scalloped gilded perimeter bezel trim (unified with buckler body during guard)
  shieldAddMesh(
    ctx,
    ctx.core,
    buildContourFrameGeo(scallopContourCW, 0.90, 1.045, 0.018, 0.017, {
      baseHex: goldBase,
      rimHex: goldRim,
      metallicSpec: 0.50,
    }),
    ctx.shadedMat,
    'gold_aegis_outer_bezel',
  );

  // [core] 5. 12 gilded pearl studs seated on each scallop crest
  const rimPearls: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const [px, py] = scallopContour[i * 2];
    rimPearls.push(
      shieldBakePrim(
        new THREE.OctahedronGeometry(0.0105, 0),
        goldBase,
        goldRim,
        { tx: px * 0.955, ty: py * 0.955, tz: 0.034, sz: 0.7, metallicSpec: 0.52 },
      ),
    );
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(rimPearls), ctx.shadedMat, 'gold_aegis_rim_studs');

  // [ringOuter] 6. Warm amber-gold glowing inlay sun-ring
  const sunRingCW = shieldReverseContour(shieldRegularContour(12, 0.200, 0.200, Math.PI * 0.5));
  shieldAddMesh(
    ctx,
    ctx.ringOuter,
    buildContourFrameGeo(sunRingCW, 0.89, 0.985, 0.052, 0.008),
    ctx.hdrPrimaryMat,
    'gold_aegis_ward_ring',
  );

  // [ringInner] 7. Inner laurel bronze-gold filigree ring + 4 cardinal accent pins
  const innerRingCW = shieldReverseContour(shieldRegularContour(12, 0.140, 0.140, Math.PI / 12));
  const innerFrame = buildContourFrameGeo(innerRingCW, 0.86, 1.0, 0.066, 0.009, {
    baseHex: goldBase,
    rimHex: goldRim,
    metallicSpec: 0.48,
  });
  const cardinalPins: THREE.BufferGeometry[] = [innerFrame];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    cardinalPins.push(
      shieldBakePrim(
        new THREE.OctahedronGeometry(0.014, 0),
        bronzeBase,
        bronzeRim,
        { tx: Math.cos(a) * 0.132, ty: Math.sin(a) * 0.132, tz: 0.072, sz: 0.65, metallicSpec: 0.46 },
      ),
    );
  }
  shieldAddMesh(ctx, ctx.ringInner, shieldMergeGeos(cardinalPins), ctx.shadedMat, 'gold_aegis_inner_filigree');

  // [ringInner] 8. Secondary glowing amber-gold rune halo
  const innerGlowCW = shieldReverseContour(shieldRegularContour(12, 0.165, 0.165, 0));
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(innerGlowCW, 0.91, 1.0, 0.060, 0.006),
    ctx.hdrSecondaryMat,
    'gold_aegis_inner_runes',
  );

  // [sigil] 9. Embossed 8-point radiant burnished-gold sun crest
  const sunMetal = buildEmblemStarGeo(8, 0.112, 0.048, 0.024, {
    baseHex: goldBase,
    rimHex: goldRim,
    metallicSpec: 0.52,
  });
  sunMetal.translate(0, 0, 0.094);
  shieldAddMesh(ctx, ctx.sigil, sunMetal, ctx.shadedMat, 'gold_aegis_sun_crest');

  // [sigil] 10. Radiant amber-gold glowing inner solar star inlay
  const sunGlow = shieldPrepHdrGeo(buildEmblemStarGeo(8, 0.066, 0.026, 0.015), { tz: 0.112 });
  shieldAddMesh(ctx, ctx.sigil, sunGlow, ctx.hdrPrimaryMat, 'gold_aegis_sun_glow');

  // [grip] 11 & 12. Central bronze parry grip + twin curved dark-leather grip loops
  shieldAddRearGripAssembly(ctx, {
    backZ: -0.024,
    handleSpanY: 0.092,
    handleArchZ: 0.066,
    handleRad: 0.013,
    strapHalfX: 0.118,
    strapYTop: 0.095,
    strapYBot: -0.095,
    strapArchZ: 0.074,
    strapRadX: 0.014,
    strapRadY: 0.0065,
    handleHex: bronzeBase,
    handleRimHex: bronzeRim,
    strapHex: leatherBase,
    strapRimHex: leatherRim,
    claspHex: goldBase,
    claspRimHex: goldRim,
    prefix: 'gold_aegis',
  });
}

// ----------------------------------------------------------------------------
// 3. Lumenite Bulwark (Tier 5) — Heavy armored hexagonal tower bulwark
//    Dimensions: ~0.84m tall x ~0.58m wide
// ----------------------------------------------------------------------------

function buildLumeniteBulwark(ctx: BuildRigCtx): void {
  const slateBase = 0x2a4654;
  const slateRim = 0x82c6d8;
  const obsidianBase = 0x161d26;
  const obsidianRim = 0x527286;
  const crystalBase = 0x4cc4dc;
  const crystalRim = 0xd2f8ff;
  const strapBase = 0x243642;
  const strapRim = 0x6ca0b4;

  // 11-point CCW armored hexagonal tower bulwark contour (~0.85m tall x ~0.60m wide)
  const bulwarkContour: ShieldPoint2[] = [
    [0.0, 0.405],
    [-0.160, 0.376],
    [-0.280, 0.275],
    [-0.272, 0.03],
    [-0.228, -0.240],
    [-0.102, -0.402],
    [0.102, -0.402],
    [0.228, -0.240],
    [0.272, 0.03],
    [0.280, 0.275],
    [0.160, 0.376],
  ];
  const bulwarkContourCW = shieldReverseContour(bulwarkContour);

  // [core] 1. Heavy beveled slate-teal hexagonal tower body
  shieldAddMesh(
    ctx,
    ctx.core,
    buildBeveledShieldBodyGeo(bulwarkContour, 0.044, 0.034, 0.15, 0.032, slateBase, slateRim, 0.38),
    ctx.shadedMat,
    'lumenite_bulwark_body',
  );

  // [core] 2. Faceted cyan-ice crystal flank plates + angular armored shoulder fins
  const flankParts: THREE.BufferGeometry[] = [];
  const leftCrystalPlate: ShieldPoint2[] = [
    [-0.165, 0.20],
    [-0.245, 0.11],
    [-0.228, -0.14],
    [-0.145, -0.22],
    [-0.118, 0.02],
  ];
  const rightCrystalPlate: ShieldPoint2[] = [
    [0.165, 0.20],
    [0.118, 0.02],
    [0.145, -0.22],
    [0.228, -0.14],
    [0.245, 0.11],
  ];
  const lPlate = buildBeveledShieldBodyGeo(
    leftCrystalPlate,
    0.024,
    0.008,
    0.26,
    0.016,
    crystalBase,
    crystalRim,
    0.50,
  );
  lPlate.translate(0, 0, 0.044);
  const rPlate = buildBeveledShieldBodyGeo(
    rightCrystalPlate,
    0.024,
    0.008,
    0.26,
    0.016,
    crystalBase,
    crystalRim,
    0.50,
  );
  rPlate.translate(0, 0, 0.044);
  flankParts.push(lPlate, rPlate);

  // Angular upper shoulder fins (left & right positive-scale curved plates angled outward)
  for (const dir of [-1, 1] as const) {
    const fin = buildCurvedPlateGeo(
      0.135,
      0.145,
      0.024,
      0.016,
      srgbHexToLinear(slateBase),
      srgbHexToLinear(slateRim),
      { taperBot: 0.62, flareOut: 0.16, notchBot: 0.02 },
    );
    fin.rotateZ(dir * -0.44);
    fin.rotateY(dir * 0.22);
    fin.translate(dir * 0.248, 0.355, 0.030);
    bakeLinearSculptedGeo(fin, slateBase, slateRim, { metallicSpec: 0.42 });
    flankParts.push(fin);
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(flankParts), ctx.shadedMat, 'lumenite_bulwark_crystal_flanks');

  // [core] 3. Recessed dark-obsidian boss housing + faceted cyan crystal prism umbo
  const obsHousingRings: LoftRing[] = [
    { y: 0.0, rx: 0.118, rz: 0.138 },
    { y: 0.018, rx: 0.106, rz: 0.124 },
    { y: 0.028, rx: 0.082, rz: 0.098 },
  ];
  const obsHousing = buildLinearLoftGeo(obsHousingRings, 6, obsidianBase, obsidianRim, {
    capTop: true,
    capBottom: true,
    metallicSpec: 0.40,
  });
  obsHousing.rotateX(Math.PI * 0.5);
  obsHousing.translate(0, 0.01, 0.064);
  bakeLinearSculptedGeo(obsHousing, obsidianBase, obsidianRim, { metallicSpec: 0.40 });

  const crystalPrism = shieldBakePrim(
    new THREE.OctahedronGeometry(0.068, 0),
    crystalBase,
    crystalRim,
    { ty: 0.01, tz: 0.094, sx: 0.85, sy: 1.38, sz: 0.64, metallicSpec: 0.56 },
  );
  shieldAddMesh(
    ctx,
    ctx.core,
    shieldMergeGeos([obsHousing, crystalPrism]),
    ctx.shadedMat,
    'lumenite_bulwark_prism_boss',
  );

  // [core] 4. Vertical armored steel ridge spines (upper + lower crest ribs)
  const spineTop = buildLinearLoftGeo(
    [
      { y: 0.14, rx: 0.030, rz: 0.015, zOff: 0.068, frontCrest: 0.010 },
      { y: 0.28, rx: 0.024, rz: 0.013, zOff: 0.060, frontCrest: 0.009 },
      { y: 0.37, rx: 0.014, rz: 0.010, zOff: 0.048 },
    ],
    6,
    obsidianBase,
    obsidianRim,
    { metallicSpec: 0.42 },
  );
  const spineBot = buildLinearLoftGeo(
    [
      { y: -0.37, rx: 0.016, rz: 0.010, zOff: 0.048 },
      { y: -0.25, rx: 0.026, rz: 0.013, zOff: 0.060, frontCrest: 0.009 },
      { y: -0.12, rx: 0.032, rz: 0.015, zOff: 0.068, frontCrest: 0.010 },
    ],
    6,
    obsidianBase,
    obsidianRim,
    { metallicSpec: 0.42 },
  );
  shieldAddMesh(
    ctx,
    ctx.core,
    shieldMergeGeos([spineTop, spineBot]),
    ctx.shadedMat,
    'lumenite_bulwark_spines',
  );

  // [core] 5. Reinforced armored hexagonal tower perimeter bezel (unified with shield body during guard)
  shieldAddMesh(
    ctx,
    ctx.core,
    buildContourFrameGeo(bulwarkContourCW, 0.905, 1.055, 0.024, 0.022, {
      baseHex: obsidianBase,
      rimHex: obsidianRim,
      metallicSpec: 0.44,
    }),
    ctx.shadedMat,
    'lumenite_bulwark_outer_bezel',
  );

  // [ringOuter] 6. Glowing cyan hexagonal ward ring
  const hexWardCW = shieldReverseContour(shieldRegularContour(6, 0.250, 0.345, Math.PI * 0.5));
  shieldAddMesh(
    ctx,
    ctx.ringOuter,
    buildContourFrameGeo(hexWardCW, 0.87, 0.945, 0.062, 0.009),
    ctx.hdrPrimaryMat,
    'lumenite_bulwark_ward_ring',
  );

  // [ringInner] 7. Inner armored hexagonal steel frame + 4 diagonal crystal brace struts
  const innerHexCW = shieldReverseContour(shieldRegularContour(6, 0.145, 0.185, Math.PI * 0.5));
  const innerHexFrame = buildContourFrameGeo(innerHexCW, 0.86, 1.0, 0.072, 0.010, {
    baseHex: slateBase,
    rimHex: slateRim,
    metallicSpec: 0.44,
  });
  const braceParts: THREE.BufferGeometry[] = [innerHexFrame];
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      braceParts.push(
        shieldBakePrim(
          new THREE.CylinderGeometry(0.009, 0.009, 0.088, 5),
          crystalBase,
          crystalRim,
          {
            tx: sx * 0.145,
            ty: sy * 0.195,
            tz: 0.068,
            rz: sx * sy * -0.62,
            metallicSpec: 0.52,
          },
        ),
      );
    }
  }
  shieldAddMesh(ctx, ctx.ringInner, shieldMergeGeos(braceParts), ctx.shadedMat, 'lumenite_bulwark_inner_frame');

  // [ringInner] 8. Inner secondary glowing cyan prism rune ring
  const innerRuneCW = shieldReverseContour(shieldRegularContour(6, 0.172, 0.218, Math.PI * 0.5));
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(innerRuneCW, 0.90, 0.98, 0.070, 0.007),
    ctx.hdrSecondaryMat,
    'lumenite_bulwark_inner_runes',
  );

  // [sigil] 9. Embossed hexagonal steel-crystal sigil crest
  const sigilHex = buildEmblemStarGeo(6, 0.104, 0.054, 0.026, {
    baseHex: slateBase,
    rimHex: crystalRim,
    metallicSpec: 0.48,
  });
  sigilHex.translate(0, 0.01, 0.104);
  shieldAddMesh(ctx, ctx.sigil, sigilHex, ctx.shadedMat, 'lumenite_bulwark_sigil_crest');

  // [sigil] 10. Glowing cyan crystal prism sigil core
  const sigilPrismGlow = shieldPrepHdrGeo(new THREE.OctahedronGeometry(0.048, 0), {
    ty: 0.01,
    tz: 0.126,
    sx: 0.72,
    sy: 1.42,
    sz: 0.48,
  });
  shieldAddMesh(ctx, ctx.sigil, sigilPrismGlow, ctx.hdrPrimaryMat, 'lumenite_bulwark_sigil_glow');

  // [grip] 11 & 12. Heavy steel grip bar + twin reinforced armored forearm bracer straps
  shieldAddRearGripAssembly(ctx, {
    backZ: -0.034,
    handleSpanY: 0.125,
    handleArchZ: 0.078,
    handleRad: 0.016,
    strapHalfX: 0.165,
    strapYTop: 0.175,
    strapYBot: -0.145,
    strapArchZ: 0.094,
    strapRadX: 0.020,
    strapRadY: 0.009,
    handleHex: obsidianBase,
    handleRimHex: obsidianRim,
    strapHex: strapBase,
    strapRimHex: strapRim,
    claspHex: crystalBase,
    claspRimHex: crystalRim,
    prefix: 'lumenite_bulwark',
  });
}

// ----------------------------------------------------------------------------
// 4. Aetherium Star Buckler (Tier 7) — Celestial 8-point astral star parry buckler
//    Dimensions: ~0.56m diameter (radius 0.28m to star tips)
// ----------------------------------------------------------------------------

function buildAetheriumStarBuckler(ctx: BuildRigCtx): void {
  const indigoBase = 0x222c52;
  const indigoRim = 0x86b8ff;
  const titaniumBase = 0xa4bad4;
  const titaniumRim = 0xecf6ff;
  const celestialGoldBase = 0xd6b462;
  const celestialGoldRim = 0xfff0c0;
  const skyDiamondBase = 0x6cb8f4;
  const skyDiamondRim = 0xdcf4ff;

  // 16-vertex CCW 8-point astral star contour (~0.55m diameter)
  const starContour = shieldScallopedContour(8, 0.258, 0.194, Math.PI * 0.5);
  const starContourCW = shieldReverseContour(starContour);

  // [core] 1. Midnight-indigo 8-point celestial star body (subtle concave-dished profile)
  shieldAddMesh(
    ctx,
    ctx.core,
    buildBeveledShieldBodyGeo(starContour, 0.032, 0.024, 0.18, 0.022, indigoBase, indigoRim, 0.42),
    ctx.shadedMat,
    'aetherium_star_body',
  );

  // [core] 2. Sweeping curved silver-titanium crescent-blade rim fins (4 radial quadrants)
  const crescentParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const fin = buildCurvedHornGeo(
      0.132,
      0.017,
      0.072,
      -0.024,
      0.014,
      5,
      5,
      srgbHexToLinear(titaniumBase),
      srgbHexToLinear(titaniumRim),
    );
    fin.rotateZ(a);
    fin.translate(Math.cos(a + Math.PI * 0.5) * 0.184, Math.sin(a + Math.PI * 0.5) * 0.184, 0.022);
    bakeLinearSculptedGeo(fin, titaniumBase, titaniumRim, { metallicSpec: 0.52 });
    crescentParts.push(fin);
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(crescentParts), ctx.shadedMat, 'aetherium_crescent_fins');

  // [core] 3. Faceted sky-diamond central boss seated in a silver-titanium collar
  const diamondCollar = buildLinearLoftGeo(
    [
      { y: 0.0, rx: 0.094, rz: 0.094 },
      { y: 0.014, rx: 0.084, rz: 0.084 },
      { y: 0.022, rx: 0.068, rz: 0.068 },
    ],
    8,
    titaniumBase,
    titaniumRim,
    { capTop: true, capBottom: true, metallicSpec: 0.50 },
  );
  diamondCollar.rotateX(Math.PI * 0.5);
  diamondCollar.translate(0, 0, 0.048);
  bakeLinearSculptedGeo(diamondCollar, titaniumBase, titaniumRim, { metallicSpec: 0.50 });

  const skyDiamond = shieldBakePrim(
    new THREE.OctahedronGeometry(0.068, 0),
    skyDiamondBase,
    skyDiamondRim,
    { tz: 0.078, sz: 0.58, metallicSpec: 0.58 },
  );
  shieldAddMesh(
    ctx,
    ctx.core,
    shieldMergeGeos([diamondCollar, skyDiamond]),
    ctx.shadedMat,
    'aetherium_diamond_boss',
  );

  // [core] 4. Silver-titanium 8-point star perimeter bezel (unified with buckler body during guard)
  shieldAddMesh(
    ctx,
    ctx.core,
    buildContourFrameGeo(starContourCW, 0.90, 1.045, 0.018, 0.015, {
      baseHex: titaniumBase,
      rimHex: titaniumRim,
      metallicSpec: 0.50,
    }),
    ctx.shadedMat,
    'aetherium_star_outer_bezel',
  );

  // [ringOuter] 5. Radiant sky-azure star inlay ring
  shieldAddMesh(
    ctx,
    ctx.ringOuter,
    buildContourFrameGeo(starContourCW, 0.74, 0.82, 0.048, 0.008),
    ctx.hdrPrimaryMat,
    'aetherium_star_ward_ring',
  );

  // [ringInner] 6. Rotating inner astral compass ring (silver bezel + 8 gilded compass ticks)
  const compassRingCW = shieldReverseContour(shieldRegularContour(16, 0.150, 0.150, 0));
  const compassFrame = buildContourFrameGeo(compassRingCW, 0.88, 1.0, 0.060, 0.009, {
    baseHex: celestialGoldBase,
    rimHex: celestialGoldRim,
    metallicSpec: 0.52,
  });
  const compassParts: THREE.BufferGeometry[] = [compassFrame];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCardinal = i % 2 === 0;
    const tick = shieldBakePrim(
      new THREE.ConeGeometry(isCardinal ? 0.012 : 0.008, isCardinal ? 0.042 : 0.026, 4),
      isCardinal ? celestialGoldBase : titaniumBase,
      isCardinal ? celestialGoldRim : titaniumRim,
      {
        rz: a - Math.PI * 0.5,
        tx: Math.cos(a) * (isCardinal ? 0.166 : 0.158),
        ty: Math.sin(a) * (isCardinal ? 0.166 : 0.158),
        tz: 0.062,
        metallicSpec: 0.54,
      },
    );
    compassParts.push(tick);
  }
  shieldAddMesh(ctx, ctx.ringInner, shieldMergeGeos(compassParts), ctx.shadedMat, 'aetherium_astral_compass');

  // [ringInner] 7. Inner glowing astral compass rune ring
  const compassGlowCW = shieldReverseContour(shieldRegularContour(16, 0.124, 0.124, Math.PI / 16));
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(compassGlowCW, 0.90, 0.99, 0.062, 0.006),
    ctx.hdrSecondaryMat,
    'aetherium_compass_runes',
  );

  // [sigil] 8. Embossed silver-titanium 8-point astral star crest
  const astralCrest = buildEmblemStarGeo(8, 0.102, 0.036, 0.026, {
    baseHex: titaniumBase,
    rimHex: titaniumRim,
    metallicSpec: 0.54,
  });
  astralCrest.translate(0, 0, 0.088);
  shieldAddMesh(ctx, ctx.sigil, astralCrest, ctx.shadedMat, 'aetherium_sigil_crest');

  // [sigil] 9. Radiant sky-azure celestial star core inlay
  const astralGlow = shieldPrepHdrGeo(buildEmblemStarGeo(4, 0.066, 0.020, 0.016), { tz: 0.108 });
  shieldAddMesh(ctx, ctx.sigil, astralGlow, ctx.hdrPrimaryMat, 'aetherium_sigil_glow');

  // [grip] 10 & 11. Gilded gauntlet grip bar + twin indigo-and-gold forearm straps
  shieldAddRearGripAssembly(ctx, {
    backZ: -0.024,
    handleSpanY: 0.094,
    handleArchZ: 0.068,
    handleRad: 0.013,
    strapHalfX: 0.122,
    strapYTop: 0.098,
    strapYBot: -0.098,
    strapArchZ: 0.076,
    strapRadX: 0.014,
    strapRadY: 0.0065,
    handleHex: celestialGoldBase,
    handleRimHex: celestialGoldRim,
    strapHex: indigoBase,
    strapRimHex: indigoRim,
    claspHex: celestialGoldBase,
    claspRimHex: celestialGoldRim,
    prefix: 'aetherium_star',
  });
}

// ----------------------------------------------------------------------------
// 5. Hollow Obsidian Bastion (Tier 8) — Imposing gothic volcanic obsidian greatshield
//    Dimensions: ~0.88m tall x ~0.62m wide
// ----------------------------------------------------------------------------

function buildHollowObsidianBastion(ctx: BuildRigCtx): void {
  const obsidianBase = 0x1a1624;
  const obsidianRim = 0x865eb8;
  const basaltBase = 0x2c2638;
  const basaltRim = 0x9878c4;
  const bronzeBase = 0x6c4c2e;
  const bronzeRim = 0xc8965e;
  const boneBase = 0xbeb4a0;
  const boneRim = 0xf0e8d8;
  const leatherBase = 0x2a1c22;
  const leatherRim = 0x6a4a58;

  // 14-point CCW gothic cathedral-arch jagged greatshield contour (~0.86m tall x ~0.62m wide)
  const bastionContour: ShieldPoint2[] = [
    [0.0, 0.405],
    [-0.118, 0.360],
    [-0.208, 0.318],
    [-0.278, 0.232],
    [-0.244, 0.055],
    [-0.266, -0.095],
    [-0.188, -0.260],
    [0.0, -0.415],
    [0.188, -0.260],
    [0.266, -0.095],
    [0.244, 0.055],
    [0.278, 0.232],
    [0.208, 0.318],
    [0.118, 0.360],
  ];
  const bastionContourCW = shieldReverseContour(bastionContour);

  // [core] 1. Gothic volcanic obsidian greatshield body
  shieldAddMesh(
    ctx,
    ctx.core,
    buildBeveledShieldBodyGeo(bastionContour, 0.044, 0.036, 0.14, 0.038, obsidianBase, obsidianRim, 0.38),
    ctx.shadedMat,
    'obsidian_bastion_body',
  );

  // [core] 2. Layered dark basalt shoulder & lower flank armor plates (beveled gothic facets)
  const basaltParts: THREE.BufferGeometry[] = [];
  const leftUpperBasalt: ShieldPoint2[] = [
    [-0.085, 0.285],
    [-0.228, 0.225],
    [-0.215, 0.045],
    [-0.098, 0.085],
  ];
  const rightUpperBasalt: ShieldPoint2[] = [
    [0.085, 0.285],
    [0.098, 0.085],
    [0.215, 0.045],
    [0.228, 0.225],
  ];
  const leftLowerBasalt: ShieldPoint2[] = [
    [-0.105, -0.035],
    [-0.232, -0.095],
    [-0.165, -0.255],
    [-0.068, -0.285],
  ];
  const rightLowerBasalt: ShieldPoint2[] = [
    [0.105, -0.035],
    [0.068, -0.285],
    [0.165, -0.255],
    [0.232, -0.095],
  ];
  for (const plateContour of [leftUpperBasalt, rightUpperBasalt, leftLowerBasalt, rightLowerBasalt]) {
    const pGeo = buildBeveledShieldBodyGeo(
      plateContour,
      0.026,
      0.008,
      0.24,
      0.016,
      basaltBase,
      basaltRim,
      0.38,
    );
    pGeo.translate(0, 0, 0.046);
    basaltParts.push(pGeo);
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(basaltParts), ctx.shadedMat, 'obsidian_bastion_basalt_plates');

  // [core] 3. Dramatic curved obsidian brow horns + twin lower flank horn spurs
  const hornBase = 0x2a213c;
  const hornRim = 0xc6a0f6;
  const hornParts: THREE.BufferGeometry[] = [];
  for (const dir of [-1, 1] as const) {
    const browHorn = buildCurvedHornGeo(
      0.210,
      0.028,
      dir * 0.148,
      0.026,
      0.044,
      6,
      5,
      srgbHexToLinear(hornBase),
      srgbHexToLinear(hornRim),
    );
    browHorn.translate(dir * 0.168, 0.305, 0.032);
    bakeLinearSculptedGeo(browHorn, hornBase, hornRim, { aoStrength: 0.18, metallicSpec: 0.54 });
    hornParts.push(browHorn);

    const flankSpur = buildCurvedHornGeo(
      0.148,
      0.022,
      dir * 0.068,
      -0.018,
      0.030,
      5,
      5,
      srgbHexToLinear(hornBase),
      srgbHexToLinear(hornRim),
    );
    flankSpur.rotateZ(dir * -1.18);
    flankSpur.translate(dir * 0.238, -0.095, 0.026);
    bakeLinearSculptedGeo(flankSpur, hornBase, hornRim, { aoStrength: 0.18, metallicSpec: 0.54 });
    hornParts.push(flankSpur);
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(hornParts), ctx.shadedMat, 'obsidian_bastion_horns');

  // [core] 4. Riveted dark-bronze gothic ridge spine + faceted obsidian boss dome
  const ridgeSpine = buildLinearLoftGeo(
    [
      { y: -0.37, rx: 0.016, rz: 0.010, zOff: 0.052, frontCrest: 0.008 },
      { y: -0.18, rx: 0.030, rz: 0.015, zOff: 0.070, frontCrest: 0.014 },
      { y: 0.02, rx: 0.038, rz: 0.018, zOff: 0.078, frontCrest: 0.016 },
      { y: 0.20, rx: 0.030, rz: 0.015, zOff: 0.070, frontCrest: 0.014 },
      { y: 0.38, rx: 0.016, rz: 0.010, zOff: 0.052, frontCrest: 0.008 },
    ],
    6,
    bronzeBase,
    bronzeRim,
    { metallicSpec: 0.44 },
  );
  const bossDome = shieldBuildBossDomeGeo(
    0.086,
    0.048,
    0.112,
    0.068,
    obsidianBase,
    obsidianRim,
    bronzeBase,
    bronzeRim,
    8,
  );
  const spineParts: THREE.BufferGeometry[] = [ridgeSpine, bossDome];
  for (const ry of [0.31, 0.19, -0.17, -0.29]) {
    spineParts.push(
      shieldBakePrim(
        new THREE.OctahedronGeometry(0.013, 0),
        bronzeBase,
        bronzeRim,
        { ty: ry, tz: 0.082, sz: 0.65, metallicSpec: 0.48 },
      ),
    );
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(spineParts), ctx.shadedMat, 'obsidian_bastion_spine_boss');

  // [core] 5. Jagged gothic dark-bronze perimeter bezel (unified with shield body during guard)
  shieldAddMesh(
    ctx,
    ctx.core,
    buildContourFrameGeo(bastionContourCW, 0.905, 1.05, 0.024, 0.021, {
      baseHex: bronzeBase,
      rimHex: bronzeRim,
      metallicSpec: 0.44,
    }),
    ctx.shadedMat,
    'obsidian_bastion_outer_bezel',
  );

  // [ringOuter] 6. Smoldering dark-violet rift vein inlay ring
  shieldAddMesh(
    ctx,
    ctx.ringOuter,
    buildContourFrameGeo(bastionContourCW, 0.785, 0.855, 0.058, 0.009),
    ctx.hdrPrimaryMat,
    'obsidian_bastion_rift_inlay',
  );

  // [ringInner] 7. Inner gothic bronze cathedral arch frame
  const innerGothic: ShieldPoint2[] = [
    [0.0, 0.255],
    [-0.125, 0.175],
    [-0.155, -0.02],
    [-0.105, -0.185],
    [0.0, -0.255],
    [0.105, -0.185],
    [0.155, -0.02],
    [0.125, 0.175],
  ];
  const innerGothicCW = shieldReverseContour(innerGothic);
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(innerGothicCW, 0.88, 1.01, 0.072, 0.010, {
      baseHex: bronzeBase,
      rimHex: bronzeRim,
      metallicSpec: 0.46,
    }),
    ctx.shadedMat,
    'obsidian_bastion_inner_arch',
  );

  // [ringInner] 8. Inner secondary smoldering violet rift vein frame
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(innerGothicCW, 0.76, 0.84, 0.075, 0.007),
    ctx.hdrSecondaryMat,
    'obsidian_bastion_inner_veins',
  );

  // [sigil] 9. Embossed hollow-fang chevron crest (bone-trimmed curved fangs + bronze chevron)
  const fangParts: THREE.BufferGeometry[] = [];
  for (const dir of [-1, 1] as const) {
    const fang = buildCurvedHornGeo(
      0.132,
      0.018,
      dir * -0.048,
      -0.016,
      0.018,
      5,
      5,
      srgbHexToLinear(boneBase),
      srgbHexToLinear(boneRim),
    );
    fang.rotateZ(dir * 2.55);
    fang.translate(dir * 0.078, 0.068, 0.104);
    bakeLinearSculptedGeo(fang, boneBase, boneRim, { metallicSpec: 0.34 });
    fangParts.push(fang);
  }
  const crestCore = buildEmblemStarGeo(6, 0.078, 0.036, 0.024, {
    baseHex: bronzeBase,
    rimHex: bronzeRim,
    metallicSpec: 0.48,
  });
  crestCore.translate(0, 0.006, 0.104);
  fangParts.push(crestCore);
  shieldAddMesh(ctx, ctx.sigil, shieldMergeGeos(fangParts), ctx.shadedMat, 'obsidian_bastion_fang_crest');

  // [sigil] 10. Smoldering dark-violet hollow-rift diamond inlay
  const riftEyeGlow = shieldPrepHdrGeo(buildEmblemStarGeo(4, 0.056, 0.018, 0.016), {
    ty: 0.006,
    tz: 0.124,
    sx: 0.74,
    sy: 1.28,
  });
  shieldAddMesh(ctx, ctx.sigil, riftEyeGlow, ctx.hdrPrimaryMat, 'obsidian_bastion_rift_eye');

  // [grip] 11 & 12. Dark-bronze gothic bar + bone-clasped leather forearm straps
  shieldAddRearGripAssembly(ctx, {
    backZ: -0.036,
    handleSpanY: 0.132,
    handleArchZ: 0.080,
    handleRad: 0.016,
    strapHalfX: 0.175,
    strapYTop: 0.185,
    strapYBot: -0.155,
    strapArchZ: 0.096,
    strapRadX: 0.018,
    strapRadY: 0.0085,
    handleHex: bronzeBase,
    handleRimHex: bronzeRim,
    strapHex: leatherBase,
    strapRimHex: leatherRim,
    claspHex: boneBase,
    claspRimHex: boneRim,
    prefix: 'obsidian_bastion',
  });
}

// ----------------------------------------------------------------------------
// 6. Eclipse Rift Ward (Tier 10) — Mythical sundered-eclipse endgame ward
//    Dimensions: ~0.86m tall x ~0.64m wide
// ----------------------------------------------------------------------------

function buildEclipseRiftWard(ctx: BuildRigCtx): void {
  const obsidianBase = 0x14101d;
  const obsidianRim = 0xa24c8c;
  const crimsonObsBase = 0x361428;
  const crimsonObsRim = 0xdc4e8e;
  const eclipseGoldBase = 0xdca83a;
  const eclipseGoldRim = 0xffeba2;
  const singularityBase = 0x07040b;
  const singularityRim = 0x461638;

  // Extra clamped eclipse-gold HDR accent material (strictly NormalBlending & <= 1.78 at rest)
  const hdrGoldMat = ctx.trackMat(
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  setOffhandHDR(hdrGoldMat.color, 1.66, 1.12, 0.34, 1.78);

  // [core] 1. Twin sundered curved dark-obsidian lunar wing-plates flanking the central rift
  const leftWingContour: ShieldPoint2[] = [
    [-0.082, 0.355],
    [-0.218, 0.292],
    [-0.304, 0.140],
    [-0.304, -0.140],
    [-0.218, -0.292],
    [-0.082, -0.355],
    [-0.142, -0.195],
    [-0.162, 0.0],
    [-0.142, 0.195],
  ];
  const rightWingContour: ShieldPoint2[] = [
    [0.082, 0.355],
    [0.142, 0.195],
    [0.162, 0.0],
    [0.142, -0.195],
    [0.082, -0.355],
    [0.218, -0.292],
    [0.304, -0.140],
    [0.304, 0.140],
    [0.218, 0.292],
  ];
  const wingLeft = buildBeveledShieldBodyGeo(
    leftWingContour,
    0.038,
    0.030,
    0.16,
    0.028,
    obsidianBase,
    obsidianRim,
    0.42,
    { center: [-0.24, 0] },
  );
  const wingRight = buildBeveledShieldBodyGeo(
    rightWingContour,
    0.038,
    0.030,
    0.16,
    0.028,
    obsidianBase,
    obsidianRim,
    0.42,
    { center: [0.24, 0] },
  );
  // Sculpted crimson-obsidian layered lunar wing armor crests on each flank
  const leftCrestContour: ShieldPoint2[] = [
    [-0.175, 0.235],
    [-0.272, 0.125],
    [-0.272, -0.125],
    [-0.175, -0.235],
    [-0.205, 0.0],
  ];
  const rightCrestContour: ShieldPoint2[] = [
    [0.175, 0.235],
    [0.205, 0.0],
    [0.175, -0.235],
    [0.272, -0.125],
    [0.272, 0.125],
  ];
  const wingCrestL = buildBeveledShieldBodyGeo(
    leftCrestContour,
    0.024,
    0.008,
    0.26,
    0.018,
    crimsonObsBase,
    crimsonObsRim,
    0.46,
    { center: [-0.235, 0] },
  );
  wingCrestL.translate(0, 0, 0.038);
  const wingCrestR = buildBeveledShieldBodyGeo(
    rightCrestContour,
    0.024,
    0.008,
    0.26,
    0.018,
    crimsonObsBase,
    crimsonObsRim,
    0.46,
    { center: [0.235, 0] },
  );
  wingCrestR.translate(0, 0, 0.038);
  shieldAddMesh(
    ctx,
    ctx.core,
    shieldMergeGeos([wingLeft, wingRight, wingCrestL, wingCrestR]),
    ctx.shadedMat,
    'eclipse_ward_lunar_wings',
  );

  // [core] 2. Gilded curved crescent polar horns crowning the top (+Y) and bottom (-Y) poles
  const polarHorns: THREE.BufferGeometry[] = [];
  for (const dir of [-1, 1] as const) {
    // Upper gilded polar crescent horns curving gracefully inward like an eclipse crown
    const topHorn = buildCurvedHornGeo(
      0.156,
      0.028,
      dir * -0.070,
      0.014,
      0.032,
      5,
      5,
      srgbHexToLinear(eclipseGoldBase),
      srgbHexToLinear(eclipseGoldRim),
    );
    topHorn.translate(dir * 0.112, 0.278, 0.032);
    bakeLinearSculptedGeo(topHorn, eclipseGoldBase, eclipseGoldRim, { metallicSpec: 0.56 });
    polarHorns.push(topHorn);

    // Lower gilded polar crescent horns curving inward toward the nadir
    const botHorn = buildCurvedHornGeo(
      0.156,
      0.028,
      dir * 0.070,
      0.014,
      -0.032,
      5,
      5,
      srgbHexToLinear(eclipseGoldBase),
      srgbHexToLinear(eclipseGoldRim),
    );
    botHorn.rotateZ(Math.PI);
    botHorn.translate(dir * 0.112, -0.278, 0.032);
    bakeLinearSculptedGeo(botHorn, eclipseGoldBase, eclipseGoldRim, { metallicSpec: 0.56 });
    polarHorns.push(botHorn);
  }
  shieldAddMesh(ctx, ctx.core, shieldMergeGeos(polarHorns), ctx.shadedMat, 'eclipse_ward_polar_horns');

  // [core] 3. Suspended dark-core rift singularity orb (stored in ctx.extras.riftCore)
  const singularityOrb = shieldAddMesh(
    ctx,
    ctx.core,
    shieldBakePrim(
      new THREE.IcosahedronGeometry(0.086, 1),
      singularityBase,
      singularityRim,
      { tz: 0.022, sz: 0.84, aoStrength: 0.14, metallicSpec: 0.22 },
    ),
    ctx.shadedMat,
    'eclipse_ward_singularity_orb',
  );
  ctx.extras.riftCore = singularityOrb;

  // [core] 4. Crimson-magenta rift corona tightly ringing the suspended singularity
  const coronaCW = shieldReverseContour(shieldRegularContour(12, 0.110, 0.110, 0));
  shieldAddMesh(
    ctx,
    ctx.core,
    buildContourFrameGeo(coronaCW, 0.87, 1.02, 0.030, 0.009),
    ctx.hdrPrimaryMat,
    'eclipse_ward_singularity_corona',
  );

  // [core] 5. Outer forged gilded-obsidian eclipse bezel ring (unified with lunar wings during guard)
  const outerHaloCW = shieldReverseContour(shieldRegularContour(14, 0.262, 0.284, Math.PI * 0.5));
  shieldAddMesh(
    ctx,
    ctx.core,
    buildContourFrameGeo(outerHaloCW, 0.92, 1.035, 0.044, 0.015, {
      baseHex: eclipseGoldBase,
      rimHex: eclipseGoldRim,
      metallicSpec: 0.54,
    }),
    ctx.shadedMat,
    'eclipse_ward_outer_bezel',
  );

  // [ringOuter] 6. Outer crimson-magenta glowing rune-bezel ring
  shieldAddMesh(
    ctx,
    ctx.ringOuter,
    buildContourFrameGeo(outerHaloCW, 0.83, 0.90, 0.052, 0.008),
    ctx.hdrPrimaryMat,
    'eclipse_ward_outer_runes',
  );

  // [ringInner] 7. Inner orbiting eclipse rune-bezel ring + 4 gilded cardinal focus prongs
  const innerHaloCW = shieldReverseContour(shieldRegularContour(12, 0.172, 0.172, Math.PI / 12));
  const innerBezel = buildContourFrameGeo(innerHaloCW, 0.89, 1.02, 0.068, 0.011, {
    baseHex: eclipseGoldBase,
    rimHex: eclipseGoldRim,
    metallicSpec: 0.54,
  });
  const innerParts: THREE.BufferGeometry[] = [innerBezel];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    innerParts.push(
      shieldBakePrim(
        new THREE.ConeGeometry(0.013, 0.046, 4),
        eclipseGoldBase,
        eclipseGoldRim,
        {
          rz: a - Math.PI * 0.5,
          tx: Math.cos(a) * 0.186,
          ty: Math.sin(a) * 0.186,
          tz: 0.070,
          metallicSpec: 0.54,
        },
      ),
    );
  }
  shieldAddMesh(ctx, ctx.ringInner, shieldMergeGeos(innerParts), ctx.shadedMat, 'eclipse_ward_inner_bezel');

  // [ringInner] 8. Inner secondary glowing crimson-violet eclipse rune halo
  const innerRuneCW = shieldReverseContour(shieldRegularContour(12, 0.146, 0.146, 0));
  shieldAddMesh(
    ctx,
    ctx.ringInner,
    buildContourFrameGeo(innerRuneCW, 0.89, 0.99, 0.072, 0.007),
    ctx.hdrSecondaryMat,
    'eclipse_ward_inner_runes',
  );

  // [sigil] 9. Sculpted gilded 8-point eclipse star crest hovering over the singularity
  const eclipseMetalCrest = buildEmblemStarGeo(8, 0.114, 0.040, 0.022, {
    baseHex: eclipseGoldBase,
    rimHex: eclipseGoldRim,
    metallicSpec: 0.56,
  });
  eclipseMetalCrest.translate(0, 0, 0.096);
  shieldAddMesh(ctx, ctx.sigil, eclipseMetalCrest, ctx.shadedMat, 'eclipse_ward_sigil_crest');

  // [sigil] 10. Crimson-magenta glowing eclipse star flare
  const eclipseCrimsonGlow = shieldPrepHdrGeo(buildEmblemStarGeo(4, 0.082, 0.022, 0.015), { tz: 0.112 });
  shieldAddMesh(ctx, ctx.sigil, eclipseCrimsonGlow, ctx.hdrPrimaryMat, 'eclipse_ward_sigil_crimson');

  // [sigil] 11. Clamped warm eclipse-gold inner star core (<= 1.78 HDR)
  const eclipseGoldGlow = shieldPrepHdrGeo(buildEmblemStarGeo(4, 0.044, 0.016, 0.014), {
    rz: Math.PI * 0.25,
    tz: 0.120,
  });
  shieldAddMesh(ctx, ctx.sigil, eclipseGoldGlow, hdrGoldMat, 'eclipse_ward_sigil_gold');

  // [grip] 12. Rear obsidian-gold yoke bridge spanning the sundered wings + central grip bar
  const rearYoke = buildStrapArchGeo(
    [-0.195, 0.0, -0.028],
    [0.0, 0.0, -0.046],
    [0.195, 0.0, -0.028],
    0.024,
    0.012,
    6,
    6,
    obsidianBase,
    obsidianRim,
    0.40,
  );
  const rearGripBar = buildStrapArchGeo(
    [0.0, -0.125, -0.036],
    [0.0, 0.0, -0.112],
    [0.0, 0.125, -0.036],
    0.015,
    0.013,
    6,
    6,
    eclipseGoldBase,
    eclipseGoldRim,
    0.50,
  );
  shieldAddMesh(
    ctx,
    ctx.grip,
    shieldMergeGeos([rearYoke, rearGripBar]),
    ctx.shadedMat,
    'eclipse_ward_yoke_and_grip',
  );

  // [grip] 13. Twin curved obsidian-and-gold forearm straps across the lunar wings
  const wardStraps: THREE.BufferGeometry[] = [];
  for (const sy of [0.165, -0.165]) {
    wardStraps.push(
      buildStrapArchGeo(
        [-0.185, sy, -0.028],
        [0.0, sy, -0.118],
        [0.185, sy, -0.028],
        0.017,
        0.008,
        6,
        6,
        obsidianBase,
        obsidianRim,
        0.34,
      ),
    );
    for (const sx of [-0.185, 0.0, 0.185]) {
      wardStraps.push(
        shieldBakePrim(
          new THREE.OctahedronGeometry(0.018, 0),
          eclipseGoldBase,
          eclipseGoldRim,
          {
            tx: sx,
            ty: sy,
            tz: sx === 0 ? -0.078 : -0.032,
            sx: 1.15,
            sy: 1.05,
            sz: 0.60,
            metallicSpec: 0.54,
          },
        ),
      );
    }
  }
  shieldAddMesh(ctx, ctx.grip, shieldMergeGeos(wardStraps), ctx.shadedMat, 'eclipse_ward_forearm_straps');
}

// ============================================================================
// 3B. Sculpted Arcane Focuses (4) & Back-Gear Props (2) + Unified Animator
// ============================================================================

const QUIVER_ARROW_KEYS = ['arrow0', 'arrow1', 'arrow2', 'arrow3', 'arrow4'] as const;
const QUIVER_BASE_TILT = 0.18;

/** Helper: builds a regular/oval 2D contour in CCW (for beveled bodies) or CW (for outer frames). */
function makeOvalContour(
  segments: number,
  rx: number,
  ry: number,
  clockwise = false,
): [number, number][] {
  const pts: [number, number][] = [];
  const dir = clockwise ? -1 : 1;
  for (let i = 0; i < segments; i++) {
    const a = dir * (i / segments) * TAU;
    pts.push([Math.cos(a) * rx, Math.sin(a) * ry]);
  }
  return pts;
}

/** Helper: reverses a CCW 2D contour into CW winding for beveled perimeter frames. */
function reverseContourCW(
  ccw: readonly (readonly [number, number])[],
): [number, number][] {
  const out: [number, number][] = [];
  for (let i = ccw.length - 1; i >= 0; i--) {
    out.push([ccw[i][0], ccw[i][1]]);
  }
  return out;
}

/**
 * 7. Ember Grimoire — Open heavy crimson-obsidian leather & gold spellbook with
 *    3 layered curved parchment page groups (pageL, pageR, pageMid) etched with glowing
 *    ember script, gilded arcane framing halo, floating flame-rune crest, and leather hand cradle.
 */
function buildEmberGrimoire(ctx: BuildRigCtx): void {
  const coverContourCCW: [number, number][] = [
    [-0.125, -0.195],
    [-0.095, -0.225],
    [0.095, -0.225],
    [0.125, -0.195],
    [0.125, 0.195],
    [0.095, 0.225],
    [-0.095, 0.225],
    [-0.125, 0.195],
  ];
  const coverContourCW = reverseContourCW(coverContourCCW);

  // --- CORE: Curved gilded-obsidian spine & angled open beveled leather covers ---
  const spineRings: LoftRing[] = [
    { y: -0.232, rx: 0.032, rz: 0.026, backCrest: 0.014 },
    { y: -0.15, rx: 0.042, rz: 0.034, backCrest: 0.020, sideFlare: 0.14 },
    { y: 0.0, rx: 0.044, rz: 0.036, backCrest: 0.024, sideFlare: 0.18 },
    { y: 0.15, rx: 0.042, rz: 0.034, backCrest: 0.020, sideFlare: 0.14 },
    { y: 0.232, rx: 0.032, rz: 0.026, backCrest: 0.014 },
  ];
  const spineMesh = new THREE.Mesh(
    ctx.trackGeo(buildLinearLoftGeo(spineRings, 8, 0x261218, 0xd89c42, { metallicSpec: 0.44 })),
    ctx.shadedMat,
  );
  spineMesh.position.set(0, 0, -0.052);
  ctx.core.add(spineMesh);

  const coverGeoL = ctx.trackGeo(
    buildBeveledShieldBodyGeo(coverContourCCW, 0.016, 0.014, 0.13, 0.010, 0x38141c, 0xc26836, 0.26),
  );
  coverGeoL.translate(-0.122, 0, 0);
  const coverL = new THREE.Mesh(coverGeoL, ctx.shadedMat);
  coverL.position.set(-0.024, 0, -0.046);
  coverL.rotation.y = 0.44;
  ctx.core.add(coverL);

  const coverGeoR = ctx.trackGeo(
    buildBeveledShieldBodyGeo(coverContourCCW, 0.016, 0.014, 0.13, 0.010, 0x38141c, 0xc26836, 0.26),
  );
  coverGeoR.translate(0.122, 0, 0);
  const coverR = new THREE.Mesh(coverGeoR, ctx.shadedMat);
  coverR.position.set(0.024, 0, -0.046);
  coverR.rotation.y = -0.44;
  ctx.core.add(coverR);

  const trimGeoL = ctx.trackGeo(
    buildContourFrameGeo(coverContourCW, 0.88, 1.03, 0.017, 0.011, {
      baseHex: 0xc88e32,
      rimHex: 0xffe49a,
      metallicSpec: 0.58,
    }),
  );
  trimGeoL.translate(-0.122, 0, 0);
  const trimL = new THREE.Mesh(trimGeoL, ctx.shadedMat);
  trimL.position.set(-0.024, 0, -0.046);
  trimL.rotation.y = 0.44;
  ctx.core.add(trimL);

  const trimGeoR = ctx.trackGeo(
    buildContourFrameGeo(coverContourCW, 0.88, 1.03, 0.017, 0.011, {
      baseHex: 0xc88e32,
      rimHex: 0xffe49a,
      metallicSpec: 0.58,
    }),
  );
  trimGeoR.translate(0.122, 0, 0);
  const trimR = new THREE.Mesh(trimGeoR, ctx.shadedMat);
  trimR.position.set(0.024, 0, -0.046);
  trimR.rotation.y = -0.44;
  ctx.core.add(trimR);

  // --- RING INNER: 3 layered curved parchment page groups with glowing ember script ---
  const parchBaseHex = 0xd4b67e;
  const parchRimHex = 0xe8cfa0;
  const parchBase = srgbHexToLinear(parchBaseHex);
  const parchRim = srgbHexToLinear(parchRimHex);

  const pageL = new THREE.Group();
  pageL.name = 'pageL';
  pageL.position.set(-0.016, 0, -0.024);
  pageL.rotation.y = 0.30;
  const pageLGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(
      buildCurvedPlateGeo(0.205, 0.365, 0.024, 0.008, parchBase, parchRim, {
        taperBot: 0.98,
        flareOut: 0.02,
        notchBot: 0,
      }),
      parchBaseHex,
      parchRimHex,
      { aoStrength: 0.22, metallicSpec: 0.06 },
    ),
  );
  pageLGeo.translate(-0.105, 0.182, 0);
  pageL.add(new THREE.Mesh(pageLGeo, ctx.shadedMat));
  const scriptLGeo = ctx.trackGeo(
    buildStrapArchGeo(
      [-0.175, 0.08, 0.024],
      [-0.105, 0.0, 0.036],
      [-0.035, -0.09, 0.024],
      0.0082,
      0.0052,
      5,
      4,
      0xff9030,
      0xffe090,
    ),
  );
  pageL.add(new THREE.Mesh(scriptLGeo, ctx.hdrPrimaryMat));
  ctx.extras.pageL = pageL;
  ctx.ringInner.add(pageL);

  const pageR = new THREE.Group();
  pageR.name = 'pageR';
  pageR.position.set(0.016, 0, -0.024);
  pageR.rotation.y = -0.30;
  const pageRGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(
      buildCurvedPlateGeo(0.205, 0.365, 0.024, 0.008, parchBase, parchRim, {
        taperBot: 0.98,
        flareOut: 0.02,
        notchBot: 0,
      }),
      parchBaseHex,
      parchRimHex,
      { aoStrength: 0.22, metallicSpec: 0.06 },
    ),
  );
  pageRGeo.translate(0.105, 0.182, 0);
  pageR.add(new THREE.Mesh(pageRGeo, ctx.shadedMat));
  const scriptRGeo = ctx.trackGeo(
    buildStrapArchGeo(
      [0.035, 0.09, 0.024],
      [0.105, 0.0, 0.036],
      [0.175, -0.08, 0.024],
      0.0082,
      0.0052,
      5,
      4,
      0xff9030,
      0xffe090,
    ),
  );
  pageR.add(new THREE.Mesh(scriptRGeo, ctx.hdrPrimaryMat));
  ctx.extras.pageR = pageR;
  ctx.ringInner.add(pageR);

  const pageMid = new THREE.Group();
  pageMid.name = 'pageMid';
  pageMid.position.set(0, 0.004, -0.016);
  pageMid.rotation.y = 0.08;
  const pageMidGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(
      buildCurvedPlateGeo(0.185, 0.345, 0.026, 0.007, parchBase, parchRim, {
        taperBot: 0.97,
        flareOut: 0.03,
        notchBot: 0,
      }),
      0xd8bc86,
      0xecd5a6,
      { aoStrength: 0.20, metallicSpec: 0.06 },
    ),
  );
  pageMidGeo.translate(-0.092, 0.172, 0);
  pageMid.add(new THREE.Mesh(pageMidGeo, ctx.shadedMat));
  const scriptMidGeo = ctx.trackGeo(
    buildStrapArchGeo(
      [-0.148, 0.055, 0.026],
      [-0.092, -0.01, 0.038],
      [-0.036, -0.065, 0.026],
      0.0070,
      0.0046,
      5,
      4,
      0xff9030,
      0xffe090,
    ),
  );
  pageMid.add(new THREE.Mesh(scriptMidGeo, ctx.hdrSecondaryMat));
  ctx.extras.pageMid = pageMid;
  ctx.ringInner.add(pageMid);

  // --- RING OUTER: Gilded arcane framing halo behind the open tome ---
  const haloMetalGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.TorusGeometry(0.285, 0.012, 6, 24), 0xc48830, 0xffe296, {
      metallicSpec: 0.56,
    }),
  );
  const haloMetal = new THREE.Mesh(haloMetalGeo, ctx.shadedMat);
  haloMetal.position.set(0, 0.035, -0.072);
  ctx.ringOuter.add(haloMetal);

  const haloContourCW = makeOvalContour(24, 0.308, 0.308, true);
  const haloGlow = new THREE.Mesh(
    ctx.trackGeo(buildContourFrameGeo(haloContourCW, 0.96, 1.02, 0, 0.0075)),
    ctx.hdrSecondaryMat,
  );
  haloGlow.position.set(0, 0.035, -0.062);
  ctx.ringOuter.add(haloGlow);

  // --- SIGIL: Floating sculpted ember flame-rune crest hovering dead-center above open pages ---
  ctx.sigil.position.set(0, 0.145, 0.112);
  const flameStar = new THREE.Mesh(
    ctx.trackGeo(buildEmblemStarGeo(6, 0.105, 0.038, 0.024)),
    ctx.hdrPrimaryMat,
  );
  ctx.sigil.add(flameStar);

  const hornBase = srgbHexToLinear(0xff7824);
  const hornRim = srgbHexToLinear(0xffe08a);
  const flameHornL = new THREE.Mesh(
    ctx.trackGeo(buildCurvedHornGeo(0.125, 0.020, -0.052, 0.022, 0.014, 5, 5, hornBase, hornRim)),
    ctx.hdrPrimaryMat,
  );
  flameHornL.position.set(-0.020, -0.010, -0.006);
  ctx.sigil.add(flameHornL);

  const flameHornR = new THREE.Mesh(
    ctx.trackGeo(buildCurvedHornGeo(0.125, 0.020, 0.052, 0.022, 0.014, 5, 5, hornBase, hornRim)),
    ctx.hdrPrimaryMat,
  );
  flameHornR.position.set(0.020, -0.010, -0.006);
  ctx.sigil.add(flameHornR);

  // --- GRIP: Rear dark-leather hand cradle & gold buckle clasp ---
  const cradleMesh = new THREE.Mesh(
    ctx.trackGeo(
      buildStrapArchGeo(
        [-0.108, -0.035, -0.072],
        [0, -0.035, -0.182],
        [0.108, -0.035, -0.072],
        0.016,
        0.028,
        7,
        6,
        0x321a12,
        0x9c6440,
        0.16,
      ),
    ),
    ctx.shadedMat,
  );
  ctx.grip.add(cradleMesh);

  const buckleContourCCW: [number, number][] = [
    [0, -0.048],
    [0.038, 0],
    [0, 0.048],
    [-0.038, 0],
  ];
  const buckleMesh = new THREE.Mesh(
    ctx.trackGeo(
      buildBeveledShieldBodyGeo(buckleContourCCW, 0.012, 0.010, 0.22, 0.008, 0xd49636, 0xffe69c, 0.56),
    ),
    ctx.shadedMat,
  );
  buckleMesh.position.set(0, -0.035, -0.178);
  buckleMesh.rotation.y = Math.PI;
  ctx.grip.add(buckleMesh);
}

/**
 * 8. Frost Astrolabe — Dark-sapphire & frosted-silver arcane astrolabe with faceted glacial
 *    crystal core, obsidian polar mounts, rune-studded outer cryo ring, counter-rotating inner
 *    filigree ring, floating 6-point ice-crystal star sigil, and silver-gold hand cradle + pommel.
 */
function buildFrostAstrolabe(ctx: BuildRigCtx): void {
  // --- CORE: Faceted glacial crystal core inside dark-obsidian polar mounts ---
  const crystalRings: LoftRing[] = [
    { y: -0.108, rx: 0.012, rz: 0.012 },
    { y: -0.052, rx: 0.068, rz: 0.068, frontCrest: 0.014, backCrest: 0.014 },
    { y: 0.0, rx: 0.082, rz: 0.082, frontCrest: 0.018, backCrest: 0.018, sideFlare: 0.15 },
    { y: 0.052, rx: 0.068, rz: 0.068, frontCrest: 0.014, backCrest: 0.014 },
    { y: 0.108, rx: 0.012, rz: 0.012 },
  ];
  const crystalShell = new THREE.Mesh(
    ctx.trackGeo(buildLinearLoftGeo(crystalRings, 6, 0x1b4678, 0xc2f6ff, { metallicSpec: 0.62 })),
    ctx.shadedMat,
  );
  ctx.core.add(crystalShell);

  const crystalCoreGlow = new THREE.Mesh(
    ctx.trackGeo(new THREE.OctahedronGeometry(0.062, 0)),
    ctx.hdrPrimaryMat,
  );
  crystalCoreGlow.scale.set(1.18, 1.52, 1.18);
  ctx.core.add(crystalCoreGlow);

  const polarTopRings: LoftRing[] = [
    { y: 0.095, rx: 0.044, rz: 0.044 },
    { y: 0.135, rx: 0.036, rz: 0.036, sideFlare: 0.16 },
    { y: 0.215, rx: 0.020, rz: 0.020 },
    { y: 0.285, rx: 0.004, rz: 0.004 },
  ];
  ctx.core.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(polarTopRings, 6, 0x162236, 0xa8d8f6, { metallicSpec: 0.56 })),
      ctx.shadedMat,
    ),
  );

  const polarBotRings: LoftRing[] = [
    { y: -0.225, rx: 0.024, rz: 0.024 },
    { y: -0.145, rx: 0.038, rz: 0.038, sideFlare: 0.16 },
    { y: -0.095, rx: 0.044, rz: 0.044 },
  ];
  ctx.core.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(polarBotRings, 6, 0x162236, 0xa8d8f6, { metallicSpec: 0.56 })),
      ctx.shadedMat,
    ),
  );

  // --- RING OUTER: Large rune-studded beveled outer cryo ring ---
  const outerRingCW = makeOvalContour(16, 0.228, 0.228, true);
  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildContourFrameGeo(outerRingCW, 0.86, 1.04, 0, 0.022, {
          baseHex: 0x263c5a,
          rimHex: 0xcaf0ff,
          metallicSpec: 0.56,
        }),
      ),
      ctx.shadedMat,
    ),
  );

  const outerInlayCW = makeOvalContour(16, 0.216, 0.216, true);
  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(buildContourFrameGeo(outerInlayCW, 0.96, 1.01, 0, 0.025)),
      ctx.hdrSecondaryMat,
    ),
  );

  const studGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.OctahedronGeometry(0.026, 0), 0x8cb4d4, 0xf0fcff, {
      metallicSpec: 0.62,
    }),
  );
  const studL = new THREE.Mesh(studGeo, ctx.shadedMat);
  studL.position.set(-0.228, 0, 0);
  studL.scale.set(1.35, 0.85, 0.85);
  ctx.ringOuter.add(studL);

  const studR = new THREE.Mesh(studGeo, ctx.shadedMat);
  studR.position.set(0.228, 0, 0);
  studR.scale.set(1.35, 0.85, 0.85);
  ctx.ringOuter.add(studR);

  // --- RING INNER: Tilted counter-rotating inner filigree cryo ring ---
  const innerRingCW = makeOvalContour(12, 0.164, 0.164, true);
  const innerBevel = new THREE.Mesh(
    ctx.trackGeo(
      buildContourFrameGeo(innerRingCW, 0.84, 1.02, 0, 0.015, {
        baseHex: 0x7c9ebc,
        rimHex: 0xecfbff,
        metallicSpec: 0.58,
      }),
    ),
    ctx.shadedMat,
  );
  innerBevel.rotation.set(0.45, 0.35, 0);
  ctx.ringInner.add(innerBevel);

  const innerFiligree = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.146, 0.0075, 5, 16)),
    ctx.hdrPrimaryMat,
  );
  innerFiligree.rotation.set(-0.55, 0.35, 0.40);
  ctx.ringInner.add(innerFiligree);

  const needleRings: LoftRing[] = [
    { y: -0.152, rx: 0.004, rz: 0.004 },
    { y: -0.04, rx: 0.013, rz: 0.009 },
    { y: 0.04, rx: 0.013, rz: 0.009 },
    { y: 0.152, rx: 0.004, rz: 0.004 },
  ];
  const alidade = new THREE.Mesh(
    ctx.trackGeo(buildLinearLoftGeo(needleRings, 4, 0xc8b276, 0xfff6d2, { metallicSpec: 0.58 })),
    ctx.shadedMat,
  );
  alidade.rotation.set(0.45, 0.35, 0.55);
  ctx.ringInner.add(alidade);

  // --- SIGIL: Floating 6-point ice-crystal star sigil (trimmed to keep nested gimbals unobstructed) ---
  const iceStarGlow = new THREE.Mesh(
    ctx.trackGeo(buildEmblemStarGeo(6, 0.094, 0.032, 0.018)),
    ctx.hdrPrimaryMat,
  );
  iceStarGlow.position.set(0, 0, 0.036);
  ctx.sigil.add(iceStarGlow);

  const iceStarFrame = new THREE.Mesh(
    ctx.trackGeo(
      buildEmblemStarGeo(6, 0.070, 0.024, 0.022, {
        baseHex: 0x366494,
        rimHex: 0xdaf8ff,
        metallicSpec: 0.62,
      }),
    ),
    ctx.shadedMat,
  );
  iceStarFrame.position.set(0, 0, 0.042);
  iceStarFrame.rotation.z = Math.PI / 6;
  ctx.sigil.add(iceStarFrame);

  // --- GRIP: Sculpted curved silver-gold hand cradle + pommel handle ---
  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [-0.022, -0.225, -0.018],
          [-0.215, -0.185, -0.022],
          [-0.238, -0.015, -0.012],
          0.014,
          0.012,
          7,
          6,
          0x8ea6be,
          0xecf6ff,
          0.54,
        ),
      ),
      ctx.shadedMat,
    ),
  );
  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [0.022, -0.225, -0.018],
          [0.215, -0.185, -0.022],
          [0.238, -0.015, -0.012],
          0.014,
          0.012,
          7,
          6,
          0x8ea6be,
          0xecf6ff,
          0.54,
        ),
      ),
      ctx.shadedMat,
    ),
  );

  const pommelRings: LoftRing[] = [
    { y: -0.352, rx: 0.010, rz: 0.010 },
    { y: -0.322, rx: 0.032, rz: 0.032, sideFlare: 0.14 },
    { y: -0.285, rx: 0.020, rz: 0.020 },
    { y: -0.245, rx: 0.024, rz: 0.024 },
    { y: -0.212, rx: 0.040, rz: 0.036, frontCrest: 0.010 },
  ];
  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(pommelRings, 8, 0x2a384e, 0xdcc88e, { metallicSpec: 0.52 })),
      ctx.shadedMat,
    ),
  );

  const pommelGem = new THREE.Mesh(
    ctx.trackGeo(new THREE.OctahedronGeometry(0.024, 0)),
    ctx.hdrSecondaryMat,
  );
  pommelGem.position.set(0, -0.358, 0);
  ctx.grip.add(pommelGem);
}

/**
 * 9. Storm Conduit Orb — Caged dark-core lightning conduit sphere with translucent cyan outer
 *    field, twin canted beveled brass & copper capacitor rings plus orthogonal arc2 ring studded
 *    with spark nodes, crackling jagged lightning crown spires, and brass-bound insulated grip.
 */
function buildStormConduitOrb(ctx: BuildRigCtx): void {
  // --- CORE: Dark indigo-obsidian inner storm orb + translucent electric cyan outer field ---
  const innerOrbGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.IcosahedronGeometry(0.104, 1), 0x0e1228, 0x4284cc, {
      aoStrength: 0.28,
      rimStrength: 0.52,
      metallicSpec: 0.46,
    }),
  );
  ctx.core.add(new THREE.Mesh(innerOrbGeo, ctx.shadedMat));

  const fieldMat = ctx.trackMat(
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.28,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  setOffhandHDR(fieldMat.color, 0.34, 1.40, 1.74, 1.76);
  ctx.core.add(new THREE.Mesh(ctx.trackGeo(new THREE.IcosahedronGeometry(0.134, 1)), fieldMat));

  const coreArc = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.118, 0.0075, 5, 16)),
    ctx.hdrPrimaryMat,
  );
  coreArc.rotation.set(0.65, 0.42, 0.25);
  ctx.core.add(coreArc);

  // --- RING OUTER: Canted beveled brass capacitor ring + spark nodes ---
  const brassRingCW = makeOvalContour(14, 0.218, 0.218, true);
  const brassRing = new THREE.Mesh(
    ctx.trackGeo(
      buildContourFrameGeo(brassRingCW, 0.87, 1.04, 0, 0.020, {
        baseHex: 0xba8432,
        rimHex: 0xffe296,
        metallicSpec: 0.58,
      }),
    ),
    ctx.shadedMat,
  );
  brassRing.rotation.set(0.32, 0.24, 0.42);
  ctx.ringOuter.add(brassRing);

  const sparkGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.023, 0));
  const sparkA = new THREE.Mesh(sparkGeo, ctx.hdrPrimaryMat);
  sparkA.position.set(0.205, 0.082, -0.048);
  ctx.ringOuter.add(sparkA);
  const sparkB = new THREE.Mesh(sparkGeo, ctx.hdrPrimaryMat);
  sparkB.position.set(-0.205, -0.082, 0.048);
  ctx.ringOuter.add(sparkB);

  // --- RING INNER: Canted copper capacitor ring + orthogonal arc2 ring with spark nodes ---
  const copperRingCW = makeOvalContour(14, 0.184, 0.184, true);
  const copperRing = new THREE.Mesh(
    ctx.trackGeo(
      buildContourFrameGeo(copperRingCW, 0.86, 1.03, 0, 0.017, {
        baseHex: 0x8e4b2a,
        rimHex: 0xf4ae78,
        metallicSpec: 0.52,
      }),
    ),
    ctx.shadedMat,
  );
  copperRing.rotation.set(-0.38, -0.30, -0.48);
  ctx.ringInner.add(copperRing);

  const arc2 = new THREE.Group();
  arc2.name = 'arc2';
  arc2.rotation.set(Math.PI * 0.5, 0.22, 0);
  const arc2MetalGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.TorusGeometry(0.158, 0.010, 5, 16), 0x44526a, 0xa2e6ff, {
      metallicSpec: 0.52,
    }),
  );
  arc2.add(new THREE.Mesh(arc2MetalGeo, ctx.shadedMat));
  arc2.add(
    new THREE.Mesh(
      ctx.trackGeo(new THREE.TorusGeometry(0.158, 0.005, 4, 16)),
      ctx.hdrSecondaryMat,
    ),
  );
  const arcNodeA = new THREE.Mesh(sparkGeo, ctx.hdrPrimaryMat);
  arcNodeA.position.set(0, 0.158, 0);
  arc2.add(arcNodeA);
  const arcNodeB = new THREE.Mesh(sparkGeo, ctx.hdrPrimaryMat);
  arcNodeB.position.set(0, -0.158, 0);
  arc2.add(arcNodeB);
  ctx.extras.arc2 = arc2;
  ctx.ringInner.add(arc2);

  // --- SIGIL: Crackling jagged lightning crown spires ---
  const boltBase = srgbHexToLinear(0x46c8ff);
  const boltRim = srgbHexToLinear(0xffffff);
  const spireCenter = new THREE.Mesh(
    ctx.trackGeo(buildCurvedHornGeo(0.158, 0.025, 0.026, 0.014, 0.016, 5, 5, boltBase, boltRim)),
    ctx.hdrPrimaryMat,
  );
  spireCenter.position.set(0, 0.152, 0.010);
  ctx.sigil.add(spireCenter);

  const spireL = new THREE.Mesh(
    ctx.trackGeo(buildCurvedHornGeo(0.132, 0.021, -0.072, 0.018, 0.020, 5, 5, boltBase, boltRim)),
    ctx.hdrPrimaryMat,
  );
  spireL.position.set(-0.078, 0.128, 0.018);
  spireL.rotation.z = 0.26;
  ctx.sigil.add(spireL);

  const spireR = new THREE.Mesh(
    ctx.trackGeo(buildCurvedHornGeo(0.132, 0.021, 0.072, 0.018, 0.020, 5, 5, boltBase, boltRim)),
    ctx.hdrPrimaryMat,
  );
  spireR.position.set(0.078, 0.128, 0.018);
  spireR.rotation.z = -0.26;
  ctx.sigil.add(spireR);

  const sparkStar = new THREE.Mesh(
    ctx.trackGeo(buildEmblemStarGeo(4, 0.072, 0.020, 0.018)),
    ctx.hdrSecondaryMat,
  );
  sparkStar.position.set(0, 0.228, 0.048);
  ctx.sigil.add(sparkStar);

  // --- GRIP: Brass-bound insulated grip handle & rear knuckle guard ---
  const gripRings: LoftRing[] = [
    { y: -0.315, rx: 0.018, rz: 0.018 },
    { y: -0.288, rx: 0.032, rz: 0.030, sideFlare: 0.14 },
    { y: -0.235, rx: 0.022, rz: 0.022 },
    { y: -0.188, rx: 0.028, rz: 0.028 },
    { y: -0.152, rx: 0.062, rz: 0.058, frontCrest: 0.012 },
  ];
  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(gripRings, 8, 0x22202e, 0xc89648, { metallicSpec: 0.40 })),
      ctx.shadedMat,
    ),
  );

  const collarGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.TorusGeometry(0.056, 0.012, 5, 12), 0xc48e3c, 0xffe89e, {
      metallicSpec: 0.58,
    }),
  );
  const brassCollar = new THREE.Mesh(collarGeo, ctx.shadedMat);
  brassCollar.position.set(0, -0.168, 0);
  brassCollar.rotation.x = Math.PI * 0.5;
  ctx.grip.add(brassCollar);

  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [0, -0.172, -0.046],
          [0, -0.242, -0.128],
          [0, -0.302, -0.026],
          0.011,
          0.014,
          6,
          6,
          0xb48034,
          0xffdf90,
          0.54,
        ),
      ),
      ctx.shadedMat,
    ),
  );
}

/**
 * 10. Void Reliquary Lantern — Gothic obsidian-and-gold filigree spire lantern with dark-core
 *     violet-crimson eclipse sphere, 4 curved gothic cathedral arch ribs + pointed roof spire,
 *     lower counter-ring & hanging censer tassel, orbiting void-rune halo, and gilded bail arch.
 */
function buildVoidReliquaryLantern(ctx: BuildRigCtx): void {
  // --- CORE: Dark-core violet-crimson eclipse sphere suspended at center ---
  const eclipseGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.IcosahedronGeometry(0.088, 1), 0x0b0714, 0x762898, {
      aoStrength: 0.30,
      rimStrength: 0.55,
      metallicSpec: 0.44,
    }),
  );
  const eclipseCore = new THREE.Mesh(eclipseGeo, ctx.shadedMat);
  eclipseCore.position.set(0, 0.015, 0);
  ctx.core.add(eclipseCore);

  const coronaMesh = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.104, 0.011, 5, 16)),
    ctx.hdrPrimaryMat,
  );
  coronaMesh.position.set(0, 0.015, 0.008);
  ctx.core.add(coronaMesh);

  // --- RING OUTER: 4 curved obsidian-gold gothic cathedral arch ribs + pointed roof spire ---
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ribGeo = ctx.trackGeo(
      buildStrapArchGeo(
        [ca * 0.126, -0.146, sa * 0.126],
        [ca * 0.222, 0.028, sa * 0.222],
        [ca * 0.092, 0.184, sa * 0.092],
        0.014,
        0.018,
        6,
        5,
        0x1e182a,
        0xd8a64c,
        0.50,
      ),
    );
    ctx.ringOuter.add(new THREE.Mesh(ribGeo, ctx.shadedMat));
  }

  const spireRings: LoftRing[] = [
    { y: 0.165, rx: 0.142, rz: 0.142, sideFlare: 0.16 },
    { y: 0.195, rx: 0.108, rz: 0.108 },
    { y: 0.245, rx: 0.056, rz: 0.056 },
    { y: 0.295, rx: 0.026, rz: 0.026 },
    { y: 0.348, rx: 0.005, rz: 0.005 },
  ];
  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(spireRings, 6, 0x1c1528, 0xe2b254, { metallicSpec: 0.56 })),
      ctx.shadedMat,
    ),
  );

  const eaveCW = makeOvalContour(6, 0.152, 0.152, true);
  const eaveCrown = new THREE.Mesh(
    ctx.trackGeo(
      buildContourFrameGeo(eaveCW, 0.84, 1.04, 0, 0.015, {
        baseHex: 0xc89238,
        rimHex: 0xffe69c,
        metallicSpec: 0.58,
      }),
    ),
    ctx.shadedMat,
  );
  eaveCrown.position.set(0, 0.172, 0);
  eaveCrown.rotation.x = Math.PI * 0.5;
  ctx.ringOuter.add(eaveCrown);

  // --- RING INNER: Lower counter-ring & hanging obsidian-gold censer tassel ---
  const lowerGalleryCW = makeOvalContour(8, 0.146, 0.146, true);
  const lowerGallery = new THREE.Mesh(
    ctx.trackGeo(
      buildContourFrameGeo(lowerGalleryCW, 0.84, 1.04, 0, 0.015, {
        baseHex: 0x261d34,
        rimHex: 0xdca84e,
        metallicSpec: 0.52,
      }),
    ),
    ctx.shadedMat,
  );
  lowerGallery.position.set(0, -0.148, 0);
  lowerGallery.rotation.x = Math.PI * 0.5;
  ctx.ringInner.add(lowerGallery);

  const lowerGlow = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.130, 0.0065, 4, 14)),
    ctx.hdrSecondaryMat,
  );
  lowerGlow.position.set(0, -0.145, 0);
  lowerGlow.rotation.x = Math.PI * 0.5;
  ctx.ringInner.add(lowerGlow);

  const tasselRings: LoftRing[] = [
    { y: -0.324, rx: 0.006, rz: 0.006 },
    { y: -0.278, rx: 0.032, rz: 0.032, sideFlare: 0.14 },
    { y: -0.232, rx: 0.018, rz: 0.018 },
    { y: -0.192, rx: 0.038, rz: 0.038 },
    { y: -0.148, rx: 0.098, rz: 0.098 },
  ];
  ctx.ringInner.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(tasselRings, 6, 0x22182e, 0xe4b458, { metallicSpec: 0.52 })),
      ctx.shadedMat,
    ),
  );

  const tasselBead = new THREE.Mesh(
    ctx.trackGeo(new THREE.OctahedronGeometry(0.019, 0)),
    ctx.hdrPrimaryMat,
  );
  tasselBead.position.set(0, -0.332, 0);
  ctx.ringInner.add(tasselBead);

  // --- SIGIL: Orbiting violet void-rune halo & floating eclipse shards ---
  const voidHaloCW = makeOvalContour(20, 0.198, 0.198, true);
  const voidHalo = new THREE.Mesh(
    ctx.trackGeo(buildContourFrameGeo(voidHaloCW, 0.955, 1.018, 0, 0.0075)),
    ctx.hdrPrimaryMat,
  );
  voidHalo.position.set(0, 0.02, 0);
  voidHalo.rotation.set(1.18, 0.25, 0);
  ctx.sigil.add(voidHalo);

  const runeShardGeo = ctx.trackGeo(buildEmblemStarGeo(4, 0.046, 0.015, 0.012));
  const shardL = new THREE.Mesh(runeShardGeo, ctx.hdrSecondaryMat);
  shardL.position.set(-0.196, 0.02, 0.02);
  ctx.sigil.add(shardL);
  const shardR = new THREE.Mesh(runeShardGeo, ctx.hdrSecondaryMat);
  shardR.position.set(0.196, 0.02, -0.02);
  ctx.sigil.add(shardR);

  // --- GRIP: Sculpted gilded top bail arch & rear bracket ---
  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [-0.088, 0.242, 0],
          [0, 0.398, 0],
          [0.088, 0.242, 0],
          0.012,
          0.014,
          8,
          6,
          0xd49c3c,
          0xffe8a6,
          0.58,
        ),
      ),
      ctx.shadedMat,
    ),
  );

  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [0, 0.145, -0.118],
          [0, 0.008, -0.236],
          [0, -0.135, -0.118],
          0.014,
          0.018,
          7,
          6,
          0x2e2238,
          0xdca84e,
          0.46,
        ),
      ),
      ctx.shadedMat,
    ),
  );
}

/**
 * 11. Ranger Quiver — Tapered stitched-leather & gold-bound quiver (~0.82m tall, angled ~0.18 rad)
 *     with raised stitch bands, burnished gold throat collar & base cap, 5 individually sculpted
 *     feathered arrows (arrow0..4), glowing emerald-gold fletching/crest crown, and baldric strap.
 */
function buildRangerQuiver(ctx: BuildRigCtx): void {
  // Apply graceful 0.18 rad back-cant across all 5 articulated groups
  ctx.core.rotation.z = QUIVER_BASE_TILT;
  ctx.ringOuter.rotation.z = QUIVER_BASE_TILT;
  ctx.ringInner.rotation.z = QUIVER_BASE_TILT;
  ctx.sigil.rotation.z = QUIVER_BASE_TILT;
  ctx.grip.rotation.z = QUIVER_BASE_TILT;

  // --- CORE: Lofted oval stitched-leather body + diagonal raised stitch bands ---
  const bodyRings: LoftRing[] = [
    { y: -0.335, rx: 0.050, rz: 0.036, frontCrest: 0.008 },
    { y: -0.22, rx: 0.068, rz: 0.050, frontCrest: 0.012, backCrest: 0.008 },
    { y: -0.08, rx: 0.084, rz: 0.062, frontCrest: 0.014, backCrest: 0.009, sideFlare: 0.10 },
    { y: 0.06, rx: 0.096, rz: 0.072, frontCrest: 0.015, backCrest: 0.010, sideFlare: 0.12 },
    { y: 0.185, rx: 0.106, rz: 0.080, frontCrest: 0.016, backCrest: 0.010 },
  ];
  ctx.core.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(bodyRings, 10, 0x4c2c18, 0xb87c4a, { metallicSpec: 0.16 })),
      ctx.shadedMat,
    ),
  );

  const stitchGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.TorusGeometry(0.092, 0.010, 5, 14), 0x704624, 0xe0b46c, {
      metallicSpec: 0.24,
    }),
  );
  const stitchUpper = new THREE.Mesh(stitchGeo, ctx.shadedMat);
  stitchUpper.position.set(0, 0.045, 0);
  stitchUpper.rotation.set(Math.PI * 0.5 + 0.24, 0, 0.18);
  stitchUpper.scale.set(1.04, 0.78, 1.0);
  ctx.core.add(stitchUpper);

  const stitchLower = new THREE.Mesh(stitchGeo, ctx.shadedMat);
  stitchLower.position.set(0, -0.145, 0);
  stitchLower.rotation.set(Math.PI * 0.5 - 0.22, 0, -0.16);
  stitchLower.scale.set(0.84, 0.64, 1.0);
  ctx.core.add(stitchLower);

  // --- RING OUTER: Burnished gold upper throat collar & tapered metallic base cap ---
  const collarRings: LoftRing[] = [
    { y: 0.162, rx: 0.107, rz: 0.081, frontCrest: 0.014 },
    { y: 0.194, rx: 0.118, rz: 0.090, frontCrest: 0.018, sideFlare: 0.14 },
    { y: 0.226, rx: 0.114, rz: 0.086, frontCrest: 0.016 },
  ];
  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(collarRings, 10, 0xc89236, 0xffe89e, { metallicSpec: 0.58 })),
      ctx.shadedMat,
    ),
  );

  const baseCapRings: LoftRing[] = [
    { y: -0.392, rx: 0.008, rz: 0.008 },
    { y: -0.352, rx: 0.036, rz: 0.028 },
    { y: -0.305, rx: 0.056, rz: 0.042, frontCrest: 0.010 },
    { y: -0.280, rx: 0.062, rz: 0.046 },
  ];
  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(baseCapRings, 8, 0xb8822e, 0xffe08e, { metallicSpec: 0.56 })),
      ctx.shadedMat,
    ),
  );

  // --- RING INNER: 5 individually sculpted feathered arrows (arrow0..4) ---
  const shaftRings: LoftRing[] = [
    { y: -0.11, rx: 0.0072, rz: 0.0072 },
    { y: 0.12, rx: 0.0068, rz: 0.0068 },
    { y: 0.175, rx: 0.0098, rz: 0.0098 },
    { y: 0.205, rx: 0.0055, rz: 0.0055 },
  ];
  const sharedShaftGeo = ctx.trackGeo(
    buildLinearLoftGeo(shaftRings, 5, 0x7c5028, 0xe8c688, { metallicSpec: 0.22 }),
  );
  const fletchContourCCW: [number, number][] = [
    [0, -0.055],
    [0.034, -0.012],
    [0.028, 0.042],
    [0, 0.062],
    [-0.028, 0.042],
    [-0.034, -0.012],
  ];
  const sharedFletchGeo = ctx.trackGeo(
    buildBeveledShieldBodyGeo(fletchContourCCW, 0.006, 0.006, 0.22, 0.004, 0x48c884, 0xd8ffe6, 0.30),
  );

  const arrowSpecs: readonly (readonly [number, number, number, number, number])[] = [
    [-0.056, 0.205, 0.018, 0.14, 0.06],
    [-0.025, 0.232, -0.016, 0.06, -0.05],
    [0.004, 0.246, 0.022, -0.01, 0.08],
    [0.032, 0.226, -0.014, -0.08, -0.06],
    [0.060, 0.198, 0.016, -0.16, 0.05],
  ];

  for (let i = 0; i < 5; i++) {
    const [ax, ay, az, rz, rx] = arrowSpecs[i];
    const arrowGrp = new THREE.Group();
    arrowGrp.name = QUIVER_ARROW_KEYS[i];
    arrowGrp.position.set(ax, ay, az);
    arrowGrp.rotation.set(rx, i * 0.45, rz);
    arrowGrp.userData.baseY = ay;
    arrowGrp.userData.baseRotZ = rz;

    arrowGrp.add(new THREE.Mesh(sharedShaftGeo, ctx.shadedMat));
    const fletch = new THREE.Mesh(sharedFletchGeo, ctx.hdrPrimaryMat);
    fletch.position.set(0, 0.118, 0);
    arrowGrp.add(fletch);

    ctx.extras[QUIVER_ARROW_KEYS[i]] = arrowGrp;
    ctx.ringInner.add(arrowGrp);
  }

  // --- SIGIL: Embossed bronze-and-emerald ranger crest fastened snugly to quiver front ---
  const rangerCrestBacking = new THREE.Mesh(
    ctx.trackGeo(buildEmblemStarGeo(6, 0.068, 0.036, 0.014, { baseHex: 0x3e2414, rimHex: 0xdca446, metallicSpec: 0.42 })),
    ctx.shadedMat,
  );
  rangerCrestBacking.position.set(0, 0.085, 0.068);
  const rangerCrest = new THREE.Mesh(
    ctx.trackGeo(buildEmblemStarGeo(6, 0.052, 0.020, 0.018)),
    ctx.hdrPrimaryMat,
  );
  rangerCrest.position.set(0, 0.085, 0.074);
  ctx.sigil.add(rangerCrestBacking, rangerCrest);

  // --- GRIP: Curved diagonal leather baldric shoulder strap & gilded buckle ---
  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [-0.125, 0.215, -0.068],
          [-0.168, -0.025, -0.156],
          [0.095, -0.275, -0.058],
          0.016,
          0.026,
          8,
          6,
          0x3a2012,
          0x9e6a3c,
          0.18,
        ),
      ),
      ctx.shadedMat,
    ),
  );

  const buckleCCW: [number, number][] = [
    [0, -0.044],
    [0.036, 0],
    [0, 0.044],
    [-0.036, 0],
  ];
  const baldricBuckle = new THREE.Mesh(
    ctx.trackGeo(
      buildBeveledShieldBodyGeo(buckleCCW, 0.012, 0.010, 0.22, 0.008, 0xd49a38, 0xffe89e, 0.56),
    ),
    ctx.shadedMat,
  );
  baldricBuckle.position.set(-0.088, 0.042, -0.126);
  baldricBuckle.rotation.y = Math.PI * 0.85;
  ctx.grip.add(baldricBuckle);
}

/**
 * 12. Sovereign Scabbard — Fluted beveled greatsword scabbard (~1.05m tall) with tapered
 *     obsidian-steel sheath, gilded throat locket + dual glowing golden runic fuller channels,
 *     winged metallic chape & twin articulated belt rings (beltRing0, beltRing1), royal crest,
 *     and cross-back leather frog & strap harness.
 */
function buildSovereignScabbard(ctx: BuildRigCtx): void {
  // --- CORE: Tapered obsidian-steel & dark-leather fluted sheath body + steel bands ---
  const sheathRings: LoftRing[] = [
    { y: -0.435, rx: 0.034, rz: 0.018, frontCrest: 0.012, backCrest: 0.008, sideFlare: 0.22 },
    { y: -0.24, rx: 0.056, rz: 0.026, frontCrest: 0.016, backCrest: 0.010, sideFlare: 0.24 },
    { y: -0.02, rx: 0.072, rz: 0.032, frontCrest: 0.018, backCrest: 0.012, sideFlare: 0.24 },
    { y: 0.22, rx: 0.080, rz: 0.035, frontCrest: 0.018, backCrest: 0.012, sideFlare: 0.24 },
    { y: 0.445, rx: 0.086, rz: 0.038, frontCrest: 0.020, backCrest: 0.013, sideFlare: 0.24 },
  ];
  ctx.core.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(sheathRings, 8, 0x1a1c28, 0x828cb2, { metallicSpec: 0.46 })),
      ctx.shadedMat,
    ),
  );

  const midBandRings: LoftRing[] = [
    { y: -0.025, rx: 0.078, rz: 0.037, frontCrest: 0.018, sideFlare: 0.22 },
    { y: 0.022, rx: 0.088, rz: 0.043, frontCrest: 0.022, sideFlare: 0.26 },
    { y: 0.068, rx: 0.080, rz: 0.038, frontCrest: 0.018, sideFlare: 0.22 },
  ];
  ctx.core.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(midBandRings, 8, 0x6a5430, 0xf2ce76, { metallicSpec: 0.56 })),
      ctx.shadedMat,
    ),
  );

  const lowerBandRings: LoftRing[] = [
    { y: -0.255, rx: 0.060, rz: 0.030, frontCrest: 0.016, sideFlare: 0.22 },
    { y: -0.222, rx: 0.068, rz: 0.034, frontCrest: 0.018, sideFlare: 0.25 },
    { y: -0.188, rx: 0.062, rz: 0.031, frontCrest: 0.016, sideFlare: 0.22 },
  ];
  ctx.core.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(lowerBandRings, 8, 0x6a5430, 0xf2ce76, { metallicSpec: 0.56 })),
      ctx.shadedMat,
    ),
  );

  // --- RING OUTER: Ornate gilded throat locket + dual glowing golden runic fuller channels ---
  const locketRings: LoftRing[] = [
    { y: 0.405, rx: 0.090, rz: 0.041, frontCrest: 0.020, sideFlare: 0.26 },
    { y: 0.468, rx: 0.106, rz: 0.048, frontCrest: 0.024, sideFlare: 0.30 },
    { y: 0.525, rx: 0.118, rz: 0.052, frontCrest: 0.024, sideFlare: 0.32 },
  ];
  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(locketRings, 8, 0xd49a38, 0xffeca4, { metallicSpec: 0.62 })),
      ctx.shadedMat,
    ),
  );

  const throatRimCW = makeOvalContour(8, 0.122, 0.058, true);
  const throatRim = new THREE.Mesh(
    ctx.trackGeo(
      buildContourFrameGeo(throatRimCW, 0.82, 1.04, 0, 0.014, {
        baseHex: 0xe2ac44,
        rimHex: 0xfff2b6,
        metallicSpec: 0.62,
      }),
    ),
    ctx.shadedMat,
  );
  throatRim.position.set(0, 0.518, 0);
  throatRim.rotation.x = Math.PI * 0.5;
  ctx.ringOuter.add(throatRim);

  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [-0.032, 0.40, 0.046],
          [-0.028, 0.02, 0.044],
          [-0.014, -0.37, 0.030],
          0.0055,
          0.0045,
          6,
          4,
          0xffb83c,
          0xfff0aa,
        ),
      ),
      ctx.hdrPrimaryMat,
    ),
  );
  ctx.ringOuter.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [0.032, 0.40, 0.046],
          [0.028, 0.02, 0.044],
          [0.014, -0.37, 0.030],
          0.0055,
          0.0045,
          6,
          4,
          0xffb83c,
          0xfff0aa,
        ),
      ),
      ctx.hdrPrimaryMat,
    ),
  );

  // --- RING INNER: Winged metallic chape tip & twin articulated suspension belt rings ---
  const chapeRings: LoftRing[] = [
    { y: -0.528, rx: 0.005, rz: 0.005 },
    { y: -0.468, rx: 0.028, rz: 0.018, frontCrest: 0.012, sideFlare: 0.24 },
    { y: -0.408, rx: 0.044, rz: 0.024, frontCrest: 0.016, sideFlare: 0.28 },
    { y: -0.352, rx: 0.052, rz: 0.028, frontCrest: 0.016 },
  ];
  ctx.ringInner.add(
    new THREE.Mesh(
      ctx.trackGeo(buildLinearLoftGeo(chapeRings, 8, 0xc68e32, 0xffe698, { metallicSpec: 0.60 })),
      ctx.shadedMat,
    ),
  );

  const wingBase = srgbHexToLinear(0xd09838);
  const wingRim = srgbHexToLinear(0xffeaa2);
  const wingL = new THREE.Mesh(
    ctx.trackGeo(buildCurvedHornGeo(0.115, 0.020, -0.068, 0.024, 0.010, 5, 5, wingBase, wingRim)),
    ctx.shadedMat,
  );
  wingL.position.set(-0.034, -0.425, 0);
  ctx.ringInner.add(wingL);

  const wingR = new THREE.Mesh(
    ctx.trackGeo(buildCurvedHornGeo(0.115, 0.020, 0.068, 0.024, 0.010, 5, 5, wingBase, wingRim)),
    ctx.shadedMat,
  );
  wingR.position.set(0.034, -0.425, 0);
  ctx.ringInner.add(wingR);

  const beltRingGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(new THREE.TorusGeometry(0.036, 0.0085, 5, 14), 0xd8a03c, 0xffeeac, {
      metallicSpec: 0.60,
    }),
  );

  const beltRing0 = new THREE.Group();
  beltRing0.name = 'beltRing0';
  beltRing0.position.set(0.098, 0.365, 0);
  const ringMesh0 = new THREE.Mesh(beltRingGeo, ctx.shadedMat);
  ringMesh0.position.set(0.028, -0.012, 0);
  beltRing0.add(ringMesh0);
  ctx.extras.beltRing0 = beltRing0;
  ctx.ringInner.add(beltRing0);

  const beltRing1 = new THREE.Group();
  beltRing1.name = 'beltRing1';
  beltRing1.position.set(0.088, 0.022, 0);
  const ringMesh1 = new THREE.Mesh(beltRingGeo, ctx.shadedMat);
  ringMesh1.position.set(0.028, -0.012, 0);
  beltRing1.add(ringMesh1);
  ctx.extras.beltRing1 = beltRing1;
  ctx.ringInner.add(beltRing1);

  // --- SIGIL: Embossed royal sovereign crest emblem ---
  const crestContourCCW: [number, number][] = [
    [0, -0.098],
    [0.064, -0.028],
    [0.056, 0.068],
    [0, 0.096],
    [-0.056, 0.068],
    [-0.064, -0.028],
  ];
  const crestPlate = new THREE.Mesh(
    ctx.trackGeo(
      buildBeveledShieldBodyGeo(crestContourCCW, 0.014, 0.008, 0.20, 0.010, 0x261d30, 0xe8bc5e, 0.54),
    ),
    ctx.shadedMat,
  );
  crestPlate.position.set(0, 0.245, 0.044);
  ctx.sigil.add(crestPlate);

  const crestStar = new THREE.Mesh(
    ctx.trackGeo(buildEmblemStarGeo(8, 0.062, 0.024, 0.020)),
    ctx.hdrPrimaryMat,
  );
  crestStar.position.set(0, 0.245, 0.064);
  ctx.sigil.add(crestStar);

  const locketCrest = new THREE.Mesh(
    ctx.trackGeo(buildEmblemStarGeo(4, 0.040, 0.016, 0.018)),
    ctx.hdrSecondaryMat,
  );
  locketCrest.position.set(0, 0.462, 0.064);
  ctx.sigil.add(locketCrest);

  // --- GRIP: Cross-back leather frog & strap harness ---
  const frogBase = srgbHexToLinear(0x3a2016);
  const frogRim = srgbHexToLinear(0x9c6642);
  const frogGeo = ctx.trackGeo(
    bakeLinearSculptedGeo(
      buildCurvedPlateGeo(0.188, 0.255, 0.026, 0.015, frogBase, frogRim, {
        taperBot: 0.86,
        flareOut: 0.04,
        notchBot: 0.02,
      }),
      0x3a2016,
      0x9c6642,
      { aoStrength: 0.24, metallicSpec: 0.14 },
    ),
  );
  frogGeo.translate(0, 0.128, 0);
  const leatherFrog = new THREE.Mesh(frogGeo, ctx.shadedMat);
  leatherFrog.position.set(0, 0.21, -0.048);
  leatherFrog.rotation.y = Math.PI;
  ctx.grip.add(leatherFrog);

  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [-0.148, 0.345, -0.056],
          [0, 0.235, -0.148],
          [0.142, 0.115, -0.056],
          0.015,
          0.022,
          6,
          5,
          0x2e1810,
          0x8c5c3a,
          0.16,
        ),
      ),
      ctx.shadedMat,
    ),
  );
  ctx.grip.add(
    new THREE.Mesh(
      ctx.trackGeo(
        buildStrapArchGeo(
          [0.138, 0.325, -0.056],
          [0, 0.185, -0.152],
          [-0.142, 0.075, -0.056],
          0.015,
          0.022,
          6,
          5,
          0x2e1810,
          0x8c5c3a,
          0.16,
        ),
      ),
      ctx.shadedMat,
    ),
  );
}

// ============================================================================
// 4. Unified Zero-Allocation Offhand & Back-Gear Animator (All 12 Archetypes)
// ============================================================================

function animateOffhandRig(
  rig: OffhandRigData,
  t: number,
  guardK: number,
  deflectK: number,
  channelK: number,
): void {
  const g = clamp(guardK, 0, 1);
  const d = clamp(deflectK, 0, 1);
  const c = clamp(channelK, 0, 1);

  // --- HDR Modulation (strictly clamped <= OFFHAND_MAX_HDR = 1.80) ---
  const energy = Math.max(g * 0.85, d, c * 0.9);
  const pulse = Math.sin(t * 5.2) * (0.032 + energy * 0.024);
  const base = rig.spec.hdrBase;
  const peak = rig.spec.hdrPeak;
  const hr = lerp(base[0], peak[0], energy) + pulse;
  const hg = lerp(base[1], peak[1], energy) + pulse;
  const hb = lerp(base[2], peak[2], energy) + pulse;

  for (let i = 0; i < rig.hdrMats.length; i++) {
    const m = rig.hdrMats[i];
    setOffhandHDR(m.color, hr, hg, hb, OFFHAND_MAX_HDR);
    m.opacity = clamp(0.86 + energy * 0.12 + pulse * 0.35, 0.62, 0.98);
  }
  for (let i = 0; i < rig.secondaryHdrMats.length; i++) {
    const m = rig.secondaryHdrMats[i];
    setOffhandHDR(m.color, hr * 0.84, hg * 0.84, hb * 0.84, OFFHAND_MAX_HDR);
    m.opacity = clamp(0.70 + energy * 0.22 + pulse * 0.30, 0.48, 0.94);
  }

  // --- Category 1: 6 Sculpted Shields & Parry Bucklers ---
  if (rig.category === 'shield') {
    const guardCurve = smoothstep(0, 1, g);
    const deflectSnap = easeOutBack(d, 1.8);
    const deflectExpo = easeOutExpo(d);
    const chanCurve = smoothstep(0, 1, c);

    const breath = Math.sin(t * 2.15) * 0.008;
    const sway = Math.sin(t * 1.45) * 0.024;

    // Core & Grip brace forward on guard, recoil crisply on deflect
    const coreZ = guardCurve * 0.028 - deflectExpo * 0.024;
    const corePitch = -guardCurve * 0.07 + deflectExpo * 0.14;
    const coreYaw = sway * (1 - guardCurve * 0.6) - deflectExpo * 0.18;
    const coreRoll = deflectExpo * 0.08;

    rig.core.position.set(0, breath * (1 - guardCurve * 0.5), coreZ);
    rig.core.rotation.set(corePitch, coreYaw, coreRoll);
    rig.core.scale.setScalar(1 + deflectExpo * 0.032);

    rig.grip.position.set(0, breath * (1 - guardCurve * 0.5), coreZ);
    rig.grip.rotation.set(corePitch, coreYaw, coreRoll);

    // Outer ring flares +8%..14% on guard & drives explosive easeOutBack shockwave on deflect
    const outerScale = 1 + guardCurve * 0.115 + deflectSnap * 0.185 + chanCurve * 0.045;
    rig.ringOuter.scale.setScalar(outerScale);
    rig.ringOuter.position.set(
      0,
      breath * 0.65,
      guardCurve * 0.044 + deflectSnap * 0.068 + chanCurve * 0.018,
    );
    rig.ringOuter.rotation.set(
      -guardCurve * 0.10 + deflectExpo * 0.05,
      sway * 0.45 - deflectExpo * 0.10,
      deflectExpo * 0.05,
    );

    // Inner ring spins during channeling and twists crisply on deflect recoil
    rig.ringInner.position.set(0, breath * 0.75, guardCurve * 0.032 + chanCurve * 0.026);
    rig.ringInner.rotation.set(
      -guardCurve * 0.06 + deflectExpo * 0.10,
      sway * 0.35 - deflectExpo * 0.22,
      deflectSnap * 0.36 + chanCurve * (t * 2.4),
    );
    rig.ringInner.scale.setScalar(1 + guardCurve * 0.06 + deflectSnap * 0.12 + chanCurve * 0.08);

    // Sigil pulses forward (+Z) under channel and bursts outward on deflect
    const sigilWave = Math.sin(t * 4.4) * (0.008 + chanCurve * 0.014);
    rig.sigil.position.set(
      0,
      breath * 0.85,
      guardCurve * 0.038 + deflectSnap * 0.078 + chanCurve * 0.058 + sigilWave,
    );
    rig.sigil.rotation.set(
      -guardCurve * 0.06,
      sway * 0.35,
      -deflectExpo * 0.24 + Math.sin(t * 3.1) * 0.08 * chanCurve,
    );
    rig.sigil.scale.setScalar(1 + guardCurve * 0.08 + deflectSnap * 0.24 + chanCurve * 0.12);
    return;
  }

  // --- Category 2: 4 Sculpted Arcane Focuses & Relics ---
  if (rig.category === 'focus') {
    const deflectSnap = easeOutBack(d, 1.75);
    const deflectExpo = easeOutExpo(d);

    if (rig.key === 'ember_grimoire') {
      const bob = Math.sin(t * 2.2) * 0.012;
      const tiltX = -0.06 - g * 0.10 + deflectExpo * 0.12;
      rig.core.position.set(0, bob, g * 0.02 - deflectExpo * 0.018);
      rig.core.rotation.set(tiltX, Math.sin(t * 1.3) * 0.04, 0);
      rig.grip.position.set(0, bob, g * 0.02 - deflectExpo * 0.018);
      rig.grip.rotation.set(tiltX, Math.sin(t * 1.3) * 0.04, 0);

      rig.ringInner.position.set(0, bob, g * 0.02 - deflectExpo * 0.015);
      rig.ringInner.rotation.set(tiltX, Math.sin(t * 1.3) * 0.04, 0);

      const pageL = rig.extras.pageL;
      const pageR = rig.extras.pageR;
      const pageMid = rig.extras.pageMid;
      const flutterFreq = 3.2 + c * 3.4;
      if (pageL) {
        pageL.rotation.y = 0.30 + Math.sin(t * flutterFreq) * (0.065 + c * 0.15) + g * 0.08 - d * 0.16;
      }
      if (pageR) {
        pageR.rotation.y = -0.30 - Math.sin(t * flutterFreq + 0.85) * (0.065 + c * 0.15) - g * 0.08 + d * 0.16;
      }
      if (pageMid) {
        pageMid.rotation.y = Math.sin(t * (2.1 + c * 2.6)) * (0.34 + c * 0.42) + deflectExpo * 0.24;
        pageMid.rotation.z = Math.cos(t * 2.5) * (0.025 + c * 0.045);
      }

      rig.ringOuter.position.set(0, bob * 0.7, g * 0.024 + deflectSnap * 0.045);
      rig.ringOuter.rotation.set(-g * 0.06, 0, t * (0.38 + c * 1.45 + g * 0.55));
      rig.ringOuter.scale.setScalar(1 + g * 0.14 + deflectSnap * 0.22 + c * 0.08);

      rig.sigil.position.set(
        0,
        0.145 + Math.sin(t * 3.4) * 0.020 + c * 0.042 + deflectSnap * 0.030,
        0.112 + c * 0.032 + deflectSnap * 0.045,
      );
      rig.sigil.rotation.set(
        Math.sin(t * 2.1) * 0.10,
        t * (0.95 + c * 2.3),
        Math.sin(t * 2.7) * 0.12 + deflectExpo * 0.32,
      );
      rig.sigil.scale.setScalar(1 + Math.sin(t * 5.0) * 0.045 + c * 0.16 + deflectSnap * 0.24);
      return;
    }

    if (rig.key === 'frost_astrolabe') {
      const outerSpd = 0.55 + c * 1.95 + g * 0.95;
      const innerSpd = 0.85 + c * 2.65 + g * 1.25;
      const coreBreath = 1 + Math.sin(t * 3.1) * 0.045 + c * 0.08 + deflectExpo * 0.10;

      rig.core.scale.setScalar(coreBreath);
      rig.core.rotation.set(0, t * (0.42 + c * 1.15), 0);
      rig.core.position.set(0, Math.sin(t * 2.1) * 0.008, 0);

      rig.ringOuter.rotation.set(
        Math.sin(t * 1.35) * 0.08 - g * 0.10,
        t * outerSpd * 0.65,
        t * outerSpd,
      );
      rig.ringOuter.scale.setScalar(1 + g * 0.11 + deflectSnap * 0.17);

      rig.ringInner.rotation.set(
        0.45 + t * innerSpd * 0.72,
        -t * innerSpd,
        Math.cos(t * 1.7) * 0.18 + deflectExpo * 0.38,
      );
      rig.ringInner.scale.setScalar(1 + c * 0.08 + deflectExpo * 0.12);

      rig.sigil.position.set(
        0,
        Math.sin(t * 2.6) * 0.010,
        0.014 + g * 0.020 + deflectSnap * 0.048 + c * 0.016,
      );
      rig.sigil.rotation.set(0, 0, -t * (0.48 + c * 1.65) + deflectExpo * 0.62);
      rig.sigil.scale.setScalar(0.96 + g * 0.05 + deflectSnap * 0.18 + c * 0.06);

      rig.grip.position.set(0, Math.sin(t * 1.9) * 0.007, 0);
      rig.grip.rotation.set(-g * 0.08 + deflectExpo * 0.10, 0, 0);
      return;
    }

    if (rig.key === 'storm_conduit_orb') {
      const spd = 0.75 + c * 3.4 + g * 1.1 + d * 1.65;
      const jit = 0.004 + c * 0.012 + d * 0.018;
      const jx = Math.sin(t * 37.0) * jit;
      const jy = Math.cos(t * 43.0) * jit;

      rig.core.position.set(jx * 0.6, jy * 0.6, 0);
      rig.core.rotation.set(t * 0.62, -t * (1.1 + c * 2.45), 0);
      rig.core.scale.setScalar(1 + Math.sin(t * 11.0) * (0.03 + c * 0.06) + deflectExpo * 0.12);

      rig.ringOuter.rotation.set(
        0.32 + t * spd * 0.55,
        0.24 + t * spd * 0.85,
        0.42 + t * spd * 0.42,
      );
      rig.ringOuter.scale.setScalar(1 + g * 0.11 + deflectSnap * 0.18);

      rig.ringInner.rotation.set(
        -0.38 - t * spd * 0.78,
        -0.30 + t * spd * 0.62,
        -0.48 - t * spd * 0.92,
      );
      const arc2 = rig.extras.arc2;
      if (arc2) {
        arc2.rotation.set(
          Math.PI * 0.5 + t * spd * 1.15,
          0.22 - t * spd * 0.88,
          t * spd * 0.65,
        );
      }

      rig.sigil.position.set(
        jx * 1.25,
        jy * 1.15 + c * 0.025 + deflectSnap * 0.042,
        g * 0.02 + deflectSnap * 0.048,
      );
      rig.sigil.rotation.set(
        Math.sin(t * 19.0) * 0.065 * (0.4 + c + d),
        t * (0.82 + c * 2.55),
        Math.cos(t * 23.0) * 0.085 * (0.4 + c + d),
      );
      rig.sigil.scale.setScalar(
        1 + Math.sin(t * 15.0) * (0.05 + c * 0.085) + deflectSnap * 0.25 + g * 0.08,
      );

      rig.grip.position.set(0, Math.sin(t * 2.4) * 0.006, 0);
      rig.grip.rotation.set(-g * 0.08 + deflectExpo * 0.10, 0, 0);
      return;
    }

    // void_reliquary_lantern
    const swayZ = Math.sin(t * 1.85) * (0.055 + c * 0.042) + Math.sin(t * 8.5) * d * 0.12;
    const swayX = Math.cos(t * 1.45) * 0.036 - g * 0.08 + deflectExpo * 0.10;

    rig.core.scale.setScalar(1 + Math.sin(t * 4.2) * (0.05 + c * 0.06) + deflectExpo * 0.14);
    rig.core.rotation.set(swayX * 0.5, t * (0.35 + c * 1.15), swayZ * 0.5);

    rig.ringOuter.rotation.set(swayX, Math.sin(t * 0.9) * 0.06, swayZ);
    rig.ringOuter.scale.setScalar(1 + g * 0.10 + deflectSnap * 0.16);

    rig.ringInner.rotation.set(swayX * 1.25, -t * (0.35 + c * 1.25), swayZ * 1.35);
    rig.ringInner.position.set(0, Math.sin(t * 2.2) * 0.008 - deflectExpo * 0.015, 0);

    rig.sigil.rotation.set(
      0.18 * Math.sin(t * 1.6),
      -t * (0.95 + c * 2.45 + g * 0.8),
      t * (0.45 + c * 0.92),
    );
    rig.sigil.scale.setScalar(1 + g * 0.18 + deflectSnap * 0.28 + c * 0.12);

    rig.grip.position.set(0, Math.sin(t * 1.85) * 0.008, 0);
    rig.grip.rotation.set(swayX * 0.35, 0, swayZ * 0.35);
    return;
  }

  // --- Category 3: 2 Sculpted Back-Gear Props ---
  const deflectSnap = easeOutBack(d, 1.7);
  const deflectExpo = easeOutExpo(d);

  if (rig.key === 'ranger_quiver') {
    const athSway = Math.sin(t * 2.3) * 0.028 + Math.sin(t * 9.0) * d * 0.052;
    const athPitch = Math.cos(t * 1.9) * 0.018;
    const athBob = Math.sin(t * 4.6) * 0.006;

    rig.core.rotation.set(athPitch, 0, QUIVER_BASE_TILT + athSway * 0.55);
    rig.core.position.set(0, athBob, 0);

    rig.ringOuter.rotation.set(athPitch, 0, QUIVER_BASE_TILT + athSway * 0.55);
    rig.ringOuter.position.set(0, athBob, 0);
    rig.ringOuter.scale.setScalar(1 + g * 0.04 + deflectExpo * 0.06);

    rig.grip.rotation.set(athPitch * 0.8, 0, QUIVER_BASE_TILT + athSway * 0.4);
    rig.grip.position.set(0, athBob * 0.6, 0);

    rig.ringInner.rotation.set(athPitch * 1.25, 0, QUIVER_BASE_TILT + athSway * 1.15);
    rig.ringInner.position.set(0, athBob * 1.1, 0);

    for (let i = 0; i < QUIVER_ARROW_KEYS.length; i++) {
      const arr = rig.extras[QUIVER_ARROW_KEYS[i]];
      if (arr) {
        const baseY = typeof arr.userData.baseY === 'number' ? arr.userData.baseY : 0.25;
        const baseRZ = typeof arr.userData.baseRotZ === 'number' ? arr.userData.baseRotZ : 0;
        arr.position.y = baseY + Math.sin(t * 4.2 + i * 1.15) * (0.007 + c * 0.012 + d * 0.014);
        arr.rotation.z = baseRZ + Math.cos(t * 2.8 + i * 0.9) * (0.02 + c * 0.028);
      }
    }

    rig.sigil.rotation.set(athPitch, 0, QUIVER_BASE_TILT + athSway * 0.9);
    rig.sigil.position.set(0, athBob + Math.sin(t * 3.8) * 0.006, g * 0.015 + c * 0.022);
    rig.sigil.scale.setScalar(1 + g * 0.10 + c * 0.16 + deflectSnap * 0.18);
    return;
  }

  // sovereign_scabbard
  const rattle = Math.sin(t * 28.0) * (d * 0.046 + g * 0.016);
  const breathe = Math.sin(t * 1.8) * 0.006;
  const swayZ = Math.sin(t * 1.6) * 0.022 + rattle;
  const yaw = Math.sin(t * 1.2) * 0.02;
  const pitch = -g * 0.04;

  rig.core.position.set(rattle * 0.08, breathe, 0);
  rig.core.rotation.set(pitch, yaw, swayZ);

  rig.grip.position.set(rattle * 0.05, breathe * 0.7, 0);
  rig.grip.rotation.set(pitch * 0.75, yaw * 0.75, swayZ * 0.7);

  rig.ringOuter.position.set(rattle * 0.08, breathe, g * 0.008 + c * 0.012 + deflectExpo * 0.014);
  rig.ringOuter.rotation.set(pitch, yaw, swayZ);
  rig.ringOuter.scale.set(
    1 + g * 0.04 + c * 0.05 + deflectExpo * 0.07,
    1 + c * 0.02,
    1 + g * 0.08 + c * 0.12 + deflectExpo * 0.14,
  );

  rig.ringInner.position.set(rattle * 0.08, breathe, 0);
  rig.ringInner.rotation.set(pitch, yaw, swayZ);

  const beltRing0 = rig.extras.beltRing0;
  const beltRing1 = rig.extras.beltRing1;
  if (beltRing0) {
    beltRing0.rotation.set(
      Math.sin(t * 2.6) * 0.12 + rattle * 2.2,
      Math.cos(t * 2.1) * 0.14,
      Math.sin(t * 3.1) * (0.14 + c * 0.12) + rattle * 3.4,
    );
  }
  if (beltRing1) {
    beltRing1.rotation.set(
      Math.cos(t * 2.4 + 0.9) * 0.14 - rattle * 2.5,
      Math.sin(t * 2.3 + 0.6) * 0.16,
      Math.cos(t * 2.9 + 1.1) * (0.16 + c * 0.14) - rattle * 3.8,
    );
  }

  rig.sigil.position.set(rattle * 0.10, breathe, g * 0.018 + c * 0.022 + deflectSnap * 0.036);
  rig.sigil.rotation.set(pitch, yaw, swayZ + Math.sin(t * 3.2) * 0.03 * c);
  rig.sigil.scale.setScalar(
    1 + Math.sin(t * 4.5) * 0.03 * (0.4 + c) + g * 0.10 + c * 0.14 + deflectSnap * 0.22,
  );
}

// ============================================================================
// 3. Sculpted Builders (Populated by B11 Shield & Focus/Back-Gear Artisans)
// ============================================================================

export function buildOffhandModel(key: OffhandKey): THREE.Group {
  const spec = ARCHETYPE_BY_KEY.get(key) ?? OFFHAND_ARCHETYPES[0];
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
  }));

  const hdrPrimaryMat = trackMat(new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity: 0.92,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  setOffhandHDR(hdrPrimaryMat.color, spec.hdrBase[0], spec.hdrBase[1], spec.hdrBase[2], 1.78);

  const hdrSecondaryMat = trackMat(new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity: 0.78,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  setOffhandHDR(
    hdrSecondaryMat.color,
    spec.hdrBase[0] * 0.82,
    spec.hdrBase[1] * 0.82,
    spec.hdrBase[2] * 0.82,
    1.76,
  );

  const core = new THREE.Group();
  core.name = 'core';
  const ringOuter = new THREE.Group();
  ringOuter.name = 'ringOuter';
  const ringInner = new THREE.Group();
  ringInner.name = 'ringInner';
  const sigil = new THREE.Group();
  sigil.name = 'sigil';
  const grip = new THREE.Group();
  grip.name = 'grip';

  const extras: Record<string, THREE.Object3D> = {};
  const ctx: BuildRigCtx = {
    root,
    core,
    ringOuter,
    ringInner,
    sigil,
    grip,
    shadedMat,
    hdrPrimaryMat,
    hdrSecondaryMat,
    trackGeo,
    trackMat,
    extras,
  };

  switch (spec.key) {
    case 'iron_kite_shield':
      buildIronKiteShield(ctx);
      break;
    case 'gold_aegis_buckler':
      buildGoldAegisBuckler(ctx);
      break;
    case 'lumenite_bulwark':
      buildLumeniteBulwark(ctx);
      break;
    case 'aetherium_star_buckler':
      buildAetheriumStarBuckler(ctx);
      break;
    case 'hollow_obsidian_bastion':
      buildHollowObsidianBastion(ctx);
      break;
    case 'eclipse_rift_ward':
      buildEclipseRiftWard(ctx);
      break;
    case 'ember_grimoire':
      buildEmberGrimoire(ctx);
      break;
    case 'frost_astrolabe':
      buildFrostAstrolabe(ctx);
      break;
    case 'storm_conduit_orb':
      buildStormConduitOrb(ctx);
      break;
    case 'void_reliquary_lantern':
      buildVoidReliquaryLantern(ctx);
      break;
    case 'ranger_quiver':
      buildRangerQuiver(ctx);
      break;
    case 'sovereign_scabbard':
      buildSovereignScabbard(ctx);
      break;
  }

  root.add(core, ringOuter, ringInner, sigil, grip);
  root.traverse((o) => { o.frustumCulled = false; });

  const rigData: OffhandRigData = {
    key: spec.key,
    category: spec.category,
    spec,
    core,
    ringOuter,
    ringInner,
    sigil,
    grip,
    hdrMats: [hdrPrimaryMat],
    secondaryHdrMats: [hdrSecondaryMat],
    extras,
    geometries,
    materials,
  };
  root.userData.offhandRig = rigData;
  root.userData.offhandDisposed = false;
  return root;
}

/**
 * Animates articulated offhand & back-gear sub-parts across continuous time `t` and
 * combat blend weights `guardK` (0..1), `deflectK` (0..1), and `channelK` (0..1).
 */
export function updateOffhandAnim(
  group: THREE.Group,
  t: number,
  guardK = 0,
  deflectK = 0,
  channelK = 0,
): void {
  const rig = group.userData.offhandRig as OffhandRigData | undefined;
  if (!rig || group.userData.offhandDisposed) return;
  animateOffhandRig(rig, t, guardK, deflectK, channelK);
}

/** Idempotently disposes all GPU geometries/materials owned by an offhand model group. */
export function disposeOffhandModel(group: THREE.Group): void {
  if (!group || group.userData.offhandDisposed) return;
  group.userData.offhandDisposed = true;
  if (group.parent) {
    group.parent.remove(group);
  }
  const rig = group.userData.offhandRig as OffhandRigData | undefined;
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
    rig.hdrMats.length = 0;
    rig.secondaryHdrMats.length = 0;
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
