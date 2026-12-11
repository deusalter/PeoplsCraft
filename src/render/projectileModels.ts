// High-Craft Sculpted 3D Combat Projectile Models & Velocity-Aligned Animation Library.
// Crafts every combat projectile family (arrows, barbed bolts, fireballs/ember orbs, magma meteors,
// glacial frost lances, tempest storm javelins, celestial star missiles, void/eclipse orbs & crescents,
// prismatic rail-lances, briar spears, bioluminescent spore pods, moth darts, capture nets, and tiered
// arcane staff bolts) with tapered LatheGeometry shafts, faceted ConeGeometry/OctahedronGeometry crystal
// heads, lofted armored collars, swept aerodynamic fletching/wing fins, dark-core + clamped HDR (<= 1.8)
// energy rings using NormalBlending, and strictly zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';
import { PROJECTILES, type ProjDef } from '../data/mobs';
import {
  type LoftRing,
  type RGB,
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
} from './bossRig';

/** Strict HDR ceiling for all combat projectile emissives (<= 1.8 prevents bloom whiteout). */
export const MAX_PROJECTILE_HDR = 1.8;

export type ProjectileFamily =
  | 'arrow'
  | 'bolt'
  | 'fire_orb'
  | 'magma_meteor'
  | 'frost_lance'
  | 'storm_javelin'
  | 'star_missile'
  | 'void_orb'
  | 'eclipse_crescent'
  | 'prism_lance'
  | 'briar_spear'
  | 'spore_orb'
  | 'moth_dart'
  | 'capture_net'
  | 'arcane_bolt';

export type ProjectileArchetype =
  | 'arrow'
  | 'rustbolt'
  | 'ember'
  | 'sandball'
  | 'wardenorb'
  | 'lightning'
  | 'aetherbolt'
  | 'cairnstar'
  | 'hex'
  | 'moonblade'
  | 'prismray'
  | 'rootspike'
  | 'sporebomb'
  | 'mothdust'
  | 'net'
  | 'arcane_bolt';

export const PROJECTILE_ARCHETYPES: readonly ProjectileArchetype[] = [
  'arrow',
  'rustbolt',
  'ember',
  'sandball',
  'wardenorb',
  'lightning',
  'aetherbolt',
  'cairnstar',
  'hex',
  'moonblade',
  'prismray',
  'rootspike',
  'sporebomb',
  'mothdust',
  'net',
  'arcane_bolt',
];

export interface ProjectileModelOptions {
  color?: number;
  trailColor?: number;
  pierce?: boolean;
}

export interface ProjectileModel {
  readonly key: string;
  readonly archetype: ProjectileArchetype;
  readonly family: ProjectileFamily;
  readonly root: THREE.Group;
  readonly spinPivot: THREE.Group;
  readonly ringPivot: THREE.Group;
  readonly secondaryPivot: THREE.Group;
  readonly wakePivot: THREE.Group;
  readonly meshCount: number;
  readonly triangleCount: number;
  /** Aligns `root.quaternion` cleanly along 3D velocity `(vx, vy, vz)` with zero heap allocations. */
  alignVelocity(vx: number, vy: number, vz: number): void;
  /** Updates orientation, flight-axis spin, ring counter-rotation, core pulse, and world lighting (zero allocations). */
  update(
    time: number,
    vx: number,
    vy: number,
    vz: number,
    scale?: number,
    seed?: number,
    lightFactor?: number,
  ): void;
  dispose(): void;
}

// ============================================================================
// Preallocated Scratch Math (Zero Per-Frame Heap Allocations)
// ============================================================================

const AXIS_Z = new THREE.Vector3(0, 0, 1);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const _vDir = new THREE.Vector3();
const _qAlt = new THREE.Quaternion().setFromAxisAngle(AXIS_Y, Math.PI);

const TAU = Math.PI * 2;

const ALIAS_TO_ARCHETYPE: Readonly<Record<string, ProjectileArchetype>> = {
  arrow: 'arrow',
  war_arrow: 'arrow',
  rustbolt: 'rustbolt',
  bolt: 'rustbolt',
  crossbow_bolt: 'rustbolt',
  ember: 'ember',
  fireball: 'ember',
  fire_orb: 'ember',
  ember_orb: 'ember',
  sandball: 'sandball',
  magma_meteor: 'sandball',
  meteor: 'sandball',
  wardenorb: 'wardenorb',
  frost_lance: 'wardenorb',
  frost_orb: 'wardenorb',
  ice_lance: 'wardenorb',
  lightning: 'lightning',
  storm_javelin: 'lightning',
  storm_orb: 'lightning',
  aetherbolt: 'aetherbolt',
  star_missile: 'aetherbolt',
  cairnstar: 'cairnstar',
  solar_star: 'cairnstar',
  hex: 'hex',
  void_orb: 'hex',
  eclipse_orb: 'hex',
  moonblade: 'moonblade',
  eclipse_crescent: 'moonblade',
  prismray: 'prismray',
  prism_lance: 'prismray',
  lance: 'prismray',
  rootspike: 'rootspike',
  briar_spear: 'rootspike',
  sporebomb: 'sporebomb',
  spore_orb: 'sporebomb',
  mothdust: 'mothdust',
  moth_dart: 'mothdust',
  net: 'net',
  capture_net: 'net',
  arcane_bolt: 'arcane_bolt',
  arcane_missile: 'arcane_bolt',
};

const ARCHETYPE_TO_FAMILY: Readonly<Record<ProjectileArchetype, ProjectileFamily>> = {
  arrow: 'arrow',
  rustbolt: 'bolt',
  ember: 'fire_orb',
  sandball: 'magma_meteor',
  wardenorb: 'frost_lance',
  lightning: 'storm_javelin',
  aetherbolt: 'star_missile',
  cairnstar: 'star_missile',
  hex: 'void_orb',
  moonblade: 'eclipse_crescent',
  prismray: 'prism_lance',
  rootspike: 'briar_spear',
  sporebomb: 'spore_orb',
  mothdust: 'moth_dart',
  net: 'capture_net',
  arcane_bolt: 'arcane_bolt',
};

const DEF_TO_KEY = new WeakMap<ProjDef, string>();
for (const [k, def] of Object.entries(PROJECTILES)) {
  DEF_TO_KEY.set(def, k);
}

/** Resolves any `PROJECTILES` key or semantic family name to its sculpted archetype. */
export function resolveProjectileArchetype(kind: string): ProjectileArchetype {
  const direct = ALIAS_TO_ARCHETYPE[kind];
  if (direct) return direct;
  if (kind.startsWith('bolt')) return 'arcane_bolt';
  return 'arcane_bolt';
}

/** Resolves a `ProjDef` instance from `src/data/mobs.ts` to its canonical string key in O(1). */
export function keyOfProjDef(def: ProjDef): string {
  return DEF_TO_KEY.get(def) ?? 'arcane_bolt';
}

// ============================================================================
// Color & Geometry Sculpting Helpers
// ============================================================================

function hexToRGB(hex: number, scale = 1.0): RGB {
  return [
    clamp(((hex >> 16) & 255) / 255 * scale, 0, 1.35),
    clamp(((hex >> 8) & 255) / 255 * scale, 0, 1.35),
    clamp((hex & 255) / 255 * scale, 0, 1.35),
  ];
}

function mixRGB(a: RGB, b: RGB, t: number): RGB {
  const u = clamp(t, 0, 1);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

function hexToHdrRGB(hex: number, gain: number): RGB {
  const g = clamp(gain, 0, MAX_PROJECTILE_HDR);
  return [
    clamp(((hex >> 16) & 255) / 255 * g, 0, MAX_PROJECTILE_HDR),
    clamp(((hex >> 8) & 255) / 255 * g, 0, MAX_PROJECTILE_HDR),
    clamp((hex & 255) / 255 * g, 0, MAX_PROJECTILE_HDR),
  ];
}

function countGeoTriangles(geo: THREE.BufferGeometry): number {
  if (geo.index) return Math.floor(geo.index.count / 3);
  const pos = geo.attributes.position;
  return pos ? Math.floor(pos.count / 3) : 0;
}

/**
 * Builds a LatheGeometry whose rotational axis runs directly along flight `+Z`.
 * Each profile entry is `[radius, zPos]`.
 */
function buildLatheForward(
  profile: readonly (readonly [number, number])[],
  segments: number,
  base: RGB,
  rim: RGB,
  opts: { aoStrength?: number; metallicSpec?: number; rimStrength?: number } = {},
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < profile.length; i++) {
    pts.push(new THREE.Vector2(Math.max(0, profile[i][0]), profile[i][1]));
  }
  const raw = new THREE.LatheGeometry(pts, segments);
  raw.rotateX(Math.PI * 0.5);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.22,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
  });
}

/** Builds an unbaked LatheGeometry along flight `+Z` (for translucent/HDR wake cones & shells). */
function buildLatheForwardRaw(
  profile: readonly (readonly [number, number])[],
  segments: number,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < profile.length; i++) {
    pts.push(new THREE.Vector2(Math.max(0, profile[i][0]), profile[i][1]));
  }
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a faceted ConeGeometry whose apex points along flight `+Z`, centered at `zCenter`. */
function buildConeForward(
  radius: number,
  length: number,
  segments: number,
  zCenter: number,
  base: RGB,
  rim: RGB,
  opts: { metallicSpec?: number; rimStrength?: number } = {},
): THREE.BufferGeometry {
  const raw = new THREE.ConeGeometry(radius, length, segments);
  raw.rotateX(Math.PI * 0.5);
  if (zCenter !== 0) raw.translate(0, 0, zCenter);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength: 0.18,
    metallicSpec: opts.metallicSpec ?? 0.34,
    rimStrength: opts.rimStrength ?? 0.46,
  });
}

function buildConeForwardRaw(
  radius: number,
  length: number,
  segments: number,
  zCenter: number,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, length, segments);
  geo.rotateX(Math.PI * 0.5);
  if (zCenter !== 0) geo.translate(0, 0, zCenter);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a faceted OctahedronGeometry with optional anisotropic scale & sculpted vertex shading. */
function buildFacetedOcta(
  radius: number,
  sx: number,
  sy: number,
  sz: number,
  detail: number,
  base: RGB,
  rim: RGB,
  opts: { metallicSpec?: number; rimStrength?: number; jitter?: number } = {},
): THREE.BufferGeometry {
  const raw = new THREE.OctahedronGeometry(radius, detail);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const jitter = opts.jitter ?? 0;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * sx;
    let y = pos.getY(i) * sy;
    let z = pos.getZ(i) * sz;
    if (jitter > 0) {
      const h = Math.sin(x * 19.3 + y * 31.7 + z * 43.1) * 43758.5453;
      const d = 1 + ((h - Math.floor(h)) * 2 - 1) * jitter;
      x *= d; y *= d; z *= d;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength: 0.24,
    metallicSpec: opts.metallicSpec ?? 0.30,
    rimStrength: opts.rimStrength ?? 0.48,
  });
}

function buildFacetedOctaRaw(
  radius: number,
  sx: number,
  sy: number,
  sz: number,
  detail = 0,
): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(radius, detail);
  geo.scale(sx, sy, sz);
  geo.computeVertexNormals();
  return geo;
}

/** Lofts a multi-ring armored volume using `buildLoftedArmorGeo`, rotated so ring `y` aligns with flight `+Z`. */
function buildLoftedForward(
  rings: readonly LoftRing[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: { capTop?: boolean; capBottom?: boolean; aoStrength?: number; metallicSpec?: number } = {},
): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(rings, sides, base, rim, opts);
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

/** Builds a faceted TorusGeometry energy/armor ring, optionally baked with dark sculpted shading. */
function buildSculptedRing(
  radius: number,
  tube: number,
  radialSegs: number,
  tubularSegs: number,
  base?: RGB,
  rim?: RGB,
): THREE.BufferGeometry {
  const raw = new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs);
  if (!base || !rim) {
    raw.computeVertexNormals();
    return raw;
  }
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.20, metallicSpec: 0.34, rimStrength: 0.48 });
}

/**
 * Builds a swept diamond-airfoil fin extending radially along `+X` from `rInner` to `rOuter`,
 * swept aft by `sweepBack`, with beveled razor leading and trailing edges.
 */
function buildSweptFinGeo(
  zRear: number,
  zFront: number,
  rInner: number,
  rOuter: number,
  sweepBack: number,
  halfThick: number,
  base?: RGB,
  rim?: RGB,
): THREE.BufferGeometry {
  const zMidRoot = lerp(zRear, zFront, 0.56);
  const zTipFront = zFront - sweepBack;
  // Taper outer wingtip chord sharply (~28% of root chord) for a razor swept-delta silhouette
  const zTipRear = lerp(zRear - sweepBack * 0.45, zTipFront, 0.68);
  const rMid = lerp(rInner, rOuter, 0.44);
  const zMidSpine = lerp(zMidRoot, lerp(zTipRear, zTipFront, 0.5), 0.48);

  // 8 vertices: root front, root rear, tip front, tip rear, spine top/bottom at root & mid
  const verts = [
    rInner, 0, zFront,                   // 0: root leading edge
    rInner, 0, zRear,                    // 1: root trailing edge
    rOuter, 0, zTipFront,                // 2: outer leading tip
    rOuter, 0, zTipRear,                 // 3: outer trailing tip
    rInner, halfThick, zMidRoot,         // 4: root upper ridge
    rInner, -halfThick, zMidRoot,        // 5: root lower ridge
    rMid, halfThick * 0.72, zMidSpine,   // 6: mid upper ridge
    rMid, -halfThick * 0.72, zMidSpine,  // 7: mid lower ridge
  ];
  const idx = [
    // Upper faceted surface (outward +Y normal)
    0, 6, 4, 0, 2, 6,
    4, 6, 1, 1, 6, 3,
    6, 2, 3,
    // Lower faceted surface (outward -Y normal)
    0, 5, 7, 0, 7, 2,
    5, 1, 7, 1, 3, 7,
    7, 3, 2,
    // Root inner cap (outward -X normal)
    0, 4, 5, 1, 5, 4,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (base && rim) {
    return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.18, metallicSpec: 0.28, rimStrength: 0.44 });
  }
  return geo;
}

/**
 * Builds a razor 4-facet broadhead kite blade in the XZ plane with central raised bevel spine
 * and barbed rear shoulders (zero raw rectangles).
 */
function buildBroadheadBladeGeo(
  zBase: number,
  zTip: number,
  halfWidth: number,
  halfThick: number,
  barbZ: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const zShoulder = lerp(zBase, zTip, 0.28);
  const verts = [
    0, 0, zTip,                 // 0: razor tip
    halfWidth, 0, barbZ,        // 1: right barb tip
    -halfWidth, 0, barbZ,       // 2: left barb tip
    0, halfThick, zShoulder,    // 3: upper spine crest
    0, -halfThick, zShoulder,   // 4: lower spine crest
    0, 0, zBase,                // 5: rear socket
  ];
  const idx = [
    // Upper facets (outward +Y normals)
    0, 1, 3, 0, 3, 2,
    3, 1, 5, 3, 5, 2,
    // Lower facets (outward -Y normals)
    0, 4, 1, 0, 2, 4,
    4, 5, 1, 4, 2, 5,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.14, metallicSpec: 0.44, rimStrength: 0.52 });
}

/**
 * Builds a true curved sculpted crescent scythe-blade sweeping symmetrically in the XZ plane
 * around `+Z`, tapering from a broad beveled midsection to razor crescent cusps.
 */
function buildCrescentArcGeo(
  radius: number,
  arcSpan: number,
  width: number,
  thickness: number,
  segs: number,
  base?: RGB,
  rim?: RGB,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const halfSpan = arcSpan * 0.5;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = -halfSpan + u * arcSpan;
    const bell = Math.sin(u * Math.PI);
    const w = Math.max(0.015, width * Math.pow(bell, 0.72));
    const th = Math.max(0.008, thickness * Math.pow(bell, 0.85));
    const sa = Math.sin(ang);
    const ca = Math.cos(ang);
    const rOut = radius + w * 0.55;
    const rIn = radius - w * 0.45;
    const rMid = radius + w * 0.06;

    // 4-point diamond blade cross-section: outer razor, top ridge, inner spine, bottom ridge
    positions.push(
      sa * rOut, 0, ca * rOut,
      sa * rMid, th, ca * rMid,
      sa * rIn, 0, ca * rIn,
      sa * rMid, -th, ca * rMid,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, b + s, a + sn);
      indices.push(a + sn, b + s, b + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (base && rim) {
    return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.20, metallicSpec: 0.36, rimStrength: 0.50 });
  }
  return geo;
}

/**
 * Builds a multi-segment tapered polygonal tube along arbitrary 3D waypoints
 * (used for forked lightning arcs and curved capture-net dome cables).
 */
function buildTubePathGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  sides: number,
  base?: RGB,
  rim?: RGB,
): THREE.BufferGeometry {
  const n = points.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(n - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;

    const refX = Math.abs(tx) < 0.85 ? 1 : 0;
    const refY = Math.abs(tx) < 0.85 ? 0 : 1;
    let bx = ty * 0 - tz * refY;
    let by = tz * refX - tx * 0;
    let bz = tx * refY - ty * refX;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen; by /= bLen; bz /= bLen;
    const rx = by * tz - bz * ty;
    const ry = bz * tx - bx * tz;
    const rz = bx * ty - by * tx;

    const rad = Math.max(0.004, radii[Math.min(i, radii.length - 1)]);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad;
      positions.push(
        p[0] + bx * ca + rx * sa,
        p[1] + by * ca + ry * sa,
        p[2] + bz * ca + rz * sa,
      );
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * sides;
    const b = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(a + s, b + s, a + sn);
      indices.push(a + sn, b + s, b + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (base && rim) {
    return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.18, metallicSpec: 0.28, rimStrength: 0.44 });
  }
  return geo;
}

/** Builds a sculpted scalloped moth wing-scale extending laterally along `side * +X`. */
function buildScallopedWingGeo(
  side: 1 | -1,
  span: number,
  chord: number,
  halfThick: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const s = side;
  const verts = [
    0, 0, chord * 0.48,                      // 0: root leading
    0, 0, -chord * 0.44,                     // 1: root trailing
    s * span * 0.56, halfThick, chord * 0.16, // 2: upper camber mid
    s * span * 0.56, -halfThick, chord * 0.16,// 3: lower camber mid
    s * span, halfThick * 0.35, chord * 0.32, // 4: forewing apex
    s * span * 0.84, 0, -chord * 0.04,        // 5: scallop notch
    s * span * 0.68, -halfThick * 0.2, -chord * 0.52, // 6: hindwing lobe
  ];
  const idx = s > 0
    ? [
        0, 4, 2, 2, 4, 5, 2, 5, 6, 0, 2, 1, 1, 2, 6,
        0, 3, 4, 3, 5, 4, 3, 6, 5, 0, 1, 3, 1, 6, 3,
      ]
    : [
        0, 2, 4, 2, 5, 4, 2, 6, 5, 0, 1, 2, 1, 6, 2,
        0, 4, 3, 3, 4, 5, 3, 5, 6, 0, 3, 1, 1, 3, 6,
      ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.16, metallicSpec: 0.22, rimStrength: 0.52 });
}

// ============================================================================
// Resource Tracker & Material Factory (Zero AdditiveBlending, Clamped HDR <= 1.8)
// ============================================================================

interface BuildCtx {
  readonly geometries: THREE.BufferGeometry[];
  readonly materials: THREE.Material[];
  readonly litMats: { mat: THREE.MeshBasicMaterial; baseRGB: RGB }[];
  readonly hdrMats: { mat: THREE.MeshBasicMaterial; baseRGB: RGB; pulseAmp: number; pulseFreq: number }[];
  meshCount: number;
  triangleCount: number;
  makeOpaqueMat(doubleSide?: boolean): THREE.MeshBasicMaterial;
  makeHdrMat(rgb: RGB, opacity?: number, pulseAmp?: number, pulseFreq?: number): THREE.MeshBasicMaterial;
  makeTintTranslucentMat(rgb: RGB, opacity: number, hdr?: boolean): THREE.MeshBasicMaterial;
  addMesh(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: readonly [number, number, number],
    rot?: readonly [number, number, number],
  ): THREE.Mesh;
}

function createBuildCtx(): BuildCtx {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const litMats: { mat: THREE.MeshBasicMaterial; baseRGB: RGB }[] = [];
  const hdrMats: { mat: THREE.MeshBasicMaterial; baseRGB: RGB; pulseAmp: number; pulseFreq: number }[] = [];

  const ctx: BuildCtx = {
    geometries,
    materials,
    litMats,
    hdrMats,
    meshCount: 0,
    triangleCount: 0,
    makeOpaqueMat(doubleSide = false) {
      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: 0xffffff,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        blending: THREE.NormalBlending,
      });
      materials.push(mat);
      litMats.push({ mat, baseRGB: [1, 1, 1] });
      return mat;
    },
    makeHdrMat(rgb: RGB, opacity = 1, pulseAmp = 0.08, pulseFreq = 9.0) {
      const cr = clamp(rgb[0], 0, MAX_PROJECTILE_HDR);
      const cg = clamp(rgb[1], 0, MAX_PROJECTILE_HDR);
      const cb = clamp(rgb[2], 0, MAX_PROJECTILE_HDR);
      const col = new THREE.Color();
      setClampedRGB(col, cr, cg, cb, MAX_PROJECTILE_HDR);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        toneMapped: false,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity >= 1,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      });
      materials.push(mat);
      hdrMats.push({ mat, baseRGB: [cr, cg, cb], pulseAmp, pulseFreq });
      return mat;
    },
    makeTintTranslucentMat(rgb: RGB, opacity: number, hdr = false) {
      const cap = hdr ? MAX_PROJECTILE_HDR : 1.0;
      const cr = clamp(rgb[0], 0, cap);
      const cg = clamp(rgb[1], 0, cap);
      const cb = clamp(rgb[2], 0, cap);
      const col = new THREE.Color();
      setClampedRGB(col, cr, cg, cb, cap);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        toneMapped: !hdr,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      });
      materials.push(mat);
      if (hdr) hdrMats.push({ mat, baseRGB: [cr, cg, cb], pulseAmp: 0.05, pulseFreq: 7.5 });
      else litMats.push({ mat, baseRGB: [cr, cg, cb] });
      return mat;
    },
    addMesh(parent, geo, mat, pos, rot) {
      geometries.push(geo);
      ctx.meshCount++;
      ctx.triangleCount += countGeoTriangles(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
      if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
      parent.add(mesh);
      return mesh;
    },
  };
  return ctx;
}

// ============================================================================
// Archetype Builders (All Authored in Normalized Size=1 Space, Forward = +Z)
// ============================================================================

function buildArrow(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const finMat = ctx.makeOpaqueMat(true);
  const wakeMat = ctx.makeTintTranslucentMat([1.28, 1.22, 1.04], 0.42, true);

  // 1. Tapered LatheGeometry hardwood shaft with subtle waist swell and pinched nock
  const shaftGeo = buildLatheForward(
    [
      [0.02, -2.62],
      [0.09, -2.42],
      [0.125, -1.50],
      [0.135, 0.20],
      [0.145, 1.85],
      [0.11, 2.25],
    ],
    7,
    hexToRGB(0x8e6138),
    hexToRGB(0xd2a46c, 0.9),
    { metallicSpec: 0.14 },
  );
  ctx.addMesh(spinPivot, shaftGeo, opaque);

  // 2. Sculpted dark tempered-iron ferrule collar (`buildLoftedArmorGeo`)
  const ferruleGeo = buildLoftedForward(
    [
      { y: 1.92, rx: 0.14, rz: 0.14 },
      { y: 2.12, rx: 0.20, rz: 0.20, sideFlare: 0.12 },
      { y: 2.34, rx: 0.18, rz: 0.18 },
      { y: 2.50, rx: 0.12, rz: 0.12 },
    ],
    6,
    hexToRGB(0x28303c),
    hexToRGB(0x7d92ad),
    { metallicSpec: 0.42 },
  );
  ctx.addMesh(spinPivot, ferruleGeo, opaque);

  // 3. Crossed razor beveled steel broadhead blades + faceted cone piercing point
  const bladePrimary = buildBroadheadBladeGeo(
    2.25, 3.68, 0.48, 0.10, 2.38,
    hexToRGB(0xc8d8e8),
    hexToRGB(0xf2f8ff, 1.15),
  );
  ctx.addMesh(spinPivot, bladePrimary, opaque);

  const bladeCross = buildBroadheadBladeGeo(
    2.32, 3.62, 0.42, 0.085, 2.46,
    hexToRGB(0xb2c4d8),
    hexToRGB(0xe6f2ff, 1.10),
  );
  ctx.addMesh(spinPivot, bladeCross, opaque, undefined, [0, 0, Math.PI * 0.5]);

  const tipCone = buildConeForward(
    0.16, 0.72, 4, 3.36,
    hexToRGB(0xdce8f4),
    hexToRGB(0xffffff, 1.2),
    { metallicSpec: 0.48 },
  );
  ctx.addMesh(spinPivot, tipCone, opaque);

  // 4. 3 swept sculpted feather fletching fins spaced 120° around the rear shaft
  for (let i = 0; i < 3; i++) {
    const finGeo = buildSweptFinGeo(
      -2.46, -1.24, 0.09, 0.64, 0.34, 0.042,
      i === 0 ? hexToRGB(0xf4ead4) : hexToRGB(0xdac4a0),
      hexToRGB(0xfff8ea, 1.05),
    );
    ctx.addMesh(spinPivot, finGeo, finMat, undefined, [0, 0, (i / 3) * TAU]);
  }

  // 5. Tapered translucent slipstream wake cone
  const wakeGeo = buildLatheForwardRaw(
    [
      [0.01, -5.60],
      [0.08, -4.10],
      [0.16, -2.80],
      [0.02, -2.40],
    ],
    6,
  );
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildRustBolt(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const finMat = ctx.makeOpaqueMat(true);
  const cinderHdr = ctx.makeHdrMat(hexToHdrRGB(0xff7e2c, 1.56), 1, 0.12, 11);
  const wakeMat = ctx.makeTintTranslucentMat([0.96, 0.48, 0.24], 0.46, true);

  // 1. Heavy fluted oxidized-iron shaft (`buildLoftedArmorGeo`)
  const shaftGeo = buildLoftedForward(
    [
      { y: -1.90, rx: 0.14, rz: 0.14 },
      { y: -1.10, rx: 0.21, rz: 0.21, sideFlare: 0.14 },
      { y: 0.35, rx: 0.22, rz: 0.22, frontCrest: 0.04 },
      { y: 1.20, rx: 0.26, rz: 0.26 },
      { y: 1.48, rx: 0.16, rz: 0.16 },
    ],
    6,
    hexToRGB(0x3f2d27),
    hexToRGB(0x9a5838),
    { metallicSpec: 0.32 },
  );
  ctx.addMesh(spinPivot, shaftGeo, opaque);

  // 2. Dark iron + hot cinder collar ring (glow ring sits proud ahead of dark collar)
  const ironCollar = buildSculptedRing(0.30, 0.075, 5, 10, hexToRGB(0x221a18), hexToRGB(0x7c4630));
  ctx.addMesh(ringPivot, ironCollar, opaque, [0, 0, 0.72]);
  const glowRing = buildSculptedRing(0.36, 0.045, 5, 10);
  ctx.addMesh(ringPivot, glowRing, cinderHdr, [0, 0, 0.86]);

  // 3. Heavy 4-sided pyramid bodkin harpoon head + 2 swept curved iron barbs
  const headGeo = buildConeForward(
    0.34, 1.42, 4, 2.02,
    hexToRGB(0xa65834),
    hexToRGB(0xf09c64),
    { metallicSpec: 0.40 },
  );
  ctx.addMesh(spinPivot, headGeo, opaque);

  for (const side of [-1, 1] as const) {
    const barb = buildCurvedHornGeo(
      0.92, 0.12, side * 0.48, 0.04, 0, 4, 5,
      hexToRGB(0x6e3622),
      hexToRGB(0xd07a48),
    );
    ctx.addMesh(spinPivot, barb, opaque, [side * 0.14, 0, 1.32], [-Math.PI * 0.56, 0, 0]);
  }

  // 4. 2 riveted heavy iron stabilizer fins
  for (let i = 0; i < 2; i++) {
    const fin = buildSweptFinGeo(
      -1.85, -0.82, 0.14, 0.58, 0.24, 0.055,
      hexToRGB(0x4a332a),
      hexToRGB(0xb26a44),
    );
    ctx.addMesh(spinPivot, fin, finMat, undefined, [0, 0, i * Math.PI]);
  }

  // 5. Tapered smoky-ember wake cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.60], [0.14, -2.50], [0.22, -1.85], [0.02, -1.65]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildFireOrb(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const coreHdr = ctx.makeHdrMat(hexToHdrRGB(0xffca48, 1.74), 1, 0.08, 14);
  const flameRingHdr = ctx.makeHdrMat(hexToHdrRGB(0xff6a18, 1.66), 0.92, 0.08, 12);
  const wakeMat = ctx.makeTintTranslucentMat([1.52, 0.58, 0.14], 0.52, true);

  // 1. Dark-core charred-obsidian faceted volcanic shell (high contrast against molten core)
  const darkShell = buildFacetedOcta(
    0.72, 0.95, 0.92, 1.12, 1,
    hexToRGB(0x211514),
    hexToRGB(0xc44818),
    { metallicSpec: 0.22, jitter: 0.12 },
  );
  ctx.addMesh(spinPivot, darkShell, opaque);

  // 2. Blazing inner molten octahedron heart peeking cleanly through the shell & nose
  const moltenCore = buildFacetedOctaRaw(0.56, 0.86, 0.86, 1.38, 0);
  ctx.addMesh(secondaryPivot, moltenCore, coreHdr, [0, 0, 0.28]);

  // 3. Leading aerodynamic flame-spear crown cone
  const noseFlame = buildConeForwardRaw(0.42, 1.18, 6, 0.98);
  ctx.addMesh(spinPivot, noseFlame, flameRingHdr);

  // 4. Dual tilted counter-rotating dark-basalt + HDR flame-corona rings
  const darkRing = buildSculptedRing(0.86, 0.085, 5, 12, hexToRGB(0x261816), hexToRGB(0xd9561a));
  ctx.addMesh(ringPivot, darkRing, opaque, [0, 0, 0], [0.55, 0.35, 0]);
  const hotRing = buildSculptedRing(0.92, 0.055, 5, 12);
  ctx.addMesh(ringPivot, hotRing, flameRingHdr, [0, 0, 0], [-0.58, -0.32, 0.4]);

  // 5. 3 orbiting teardrop ember shards + tapered magma wake
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const emberShard = buildFacetedOctaRaw(0.18, 0.8, 0.8, 1.65, 0);
    ctx.addMesh(
      secondaryPivot,
      emberShard,
      i === 0 ? coreHdr : flameRingHdr,
      [Math.cos(a) * 0.56, Math.sin(a) * 0.56, -0.95 - i * 0.45],
      [0.2, 0.3, a],
    );
  }
  const wakeGeo = buildLatheForwardRaw(
    [[0.01, -3.20], [0.18, -2.00], [0.46, -0.82], [0.54, -0.25], [0.02, 0.15]],
    7,
  );
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildMagmaMeteor(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const lavaHdr = ctx.makeHdrMat(hexToHdrRGB(0xff781c, 1.72), 1, 0.09, 11);
  const goldHdr = ctx.makeHdrMat(hexToHdrRGB(0xffdc64, 1.76), 1, 0.07, 15);
  const wakeMat = ctx.makeTintTranslucentMat([1.48, 0.52, 0.12], 0.54, true);

  // 1. Cracked jagged dark-obsidian meteor boulder
  const rockGeo = buildFacetedOcta(
    0.88, 1.08, 0.94, 1.04, 1,
    hexToRGB(0x281f1b),
    hexToRGB(0xd96220),
    { metallicSpec: 0.20, jitter: 0.16 },
  );
  ctx.addMesh(spinPivot, rockGeo, opaque);

  // 2. Sculpted scorched sandstone armor crust cap (`buildLoftedArmorGeo`)
  const crustGeo = buildLoftedForward(
    [
      { y: -0.42, rx: 0.72, rz: 0.56, frontCrest: 0.16 },
      { y: 0.08, rx: 0.92, rz: 0.74, frontCrest: 0.22, sideFlare: 0.12 },
      { y: 0.58, rx: 0.68, rz: 0.52, frontCrest: 0.14 },
      { y: 0.88, rx: 0.26, rz: 0.22 },
    ],
    6,
    hexToRGB(0xbe9958),
    hexToRGB(0xffe094),
    { metallicSpec: 0.16 },
  );
  ctx.addMesh(spinPivot, crustGeo, opaque, [0.06, 0.12, 0.08], [0.35, -0.4, 0.2]);

  // 3. Blazing molten-magma fissure rings bursting cleanly around the rock silhouette
  const seamA = buildSculptedRing(0.95, 0.082, 5, 14);
  ctx.addMesh(spinPivot, seamA, lavaHdr, [0, 0, 0], [Math.PI * 0.42, 0.35, 0]);
  const seamB = buildSculptedRing(0.96, 0.064, 5, 14);
  ctx.addMesh(ringPivot, seamB, goldHdr, [0, 0, 0], [-Math.PI * 0.35, 0.62, 0.4]);

  // 4. 3 orbiting molten basalt ember chunks + fiery slipstream plume
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const chunk = buildFacetedOcta(
      0.24, 1.0, 0.85, 1.25, 0,
      hexToRGB(0x3a2820),
      hexToRGB(0xff8424),
    );
    ctx.addMesh(
      secondaryPivot,
      chunk,
      opaque,
      [Math.cos(a) * 0.92, Math.sin(a) * 0.74, -0.75 - i * 0.55],
      [a, a * 0.7, 0.4],
    );
  }
  const wakeGeo = buildLatheForwardRaw(
    [[0.01, -3.35], [0.22, -2.15], [0.58, -0.90], [0.68, -0.25], [0.02, 0.15]],
    7,
  );
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildFrostLance(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const iceCoreHdr = ctx.makeHdrMat(hexToHdrRGB(0xd8f6ff, 1.72), 1, 0.07, 10);
  const cyanRuneHdr = ctx.makeHdrMat(hexToHdrRGB(0x52c2ff, 1.62), 0.92, 0.09, 9);
  const wakeMat = ctx.makeTintTranslucentMat([0.62, 1.24, 1.62], 0.46, true);

  // 1. Elongated hexagonal LatheGeometry glacial ice-spear body (deep glacial sapphire for crisp bloom contrast)
  const lanceGeo = buildLatheForward(
    [
      [0.02, -2.10],
      [0.22, -1.20],
      [0.42, -0.15],
      [0.48, 0.65],
      [0.34, 1.38],
      [0.01, 2.38],
    ],
    6,
    hexToRGB(0x286fa8),
    hexToRGB(0x9ce2ff),
    { metallicSpec: 0.42, rimStrength: 0.52 },
  );
  ctx.addMesh(spinPivot, lanceGeo, opaque);

  // 2. Blazing white-ice faceted octahedral heart crystal bursting cleanly ahead of the collar
  const heartGeo = buildFacetedOctaRaw(0.46, 0.96, 0.96, 1.75, 0);
  ctx.addMesh(secondaryPivot, heartGeo, iceCoreHdr, [0, 0, 0.78]);

  // 3. Sculpted dark frost-iron fluted reliquary collar (`buildLoftedArmorGeo`)
  const collarGeo = buildLoftedForward(
    [
      { y: -0.48, rx: 0.46, rz: 0.46 },
      { y: -0.10, rx: 0.64, rz: 0.64, sideFlare: 0.18, frontCrest: 0.10, backCrest: 0.10 },
      { y: 0.32, rx: 0.56, rz: 0.56 },
      { y: 0.56, rx: 0.38, rz: 0.38 },
    ],
    6,
    hexToRGB(0x131d30),
    hexToRGB(0x52b6f6),
    { metallicSpec: 0.42 },
  );
  ctx.addMesh(spinPivot, collarGeo, opaque);

  // 4. 3 swept glacial icicle barb fins flared outward with exact 120° radial symmetry
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const barb = buildConeForward(
      0.17, 1.24, 5, 0.20,
      hexToRGB(0x3a94d8),
      hexToRGB(0xb8ecff),
      { metallicSpec: 0.42 },
    );
    barb.rotateY(0.42);
    barb.translate(0.56, 0, -0.30);
    barb.rotateZ(a);
    ctx.addMesh(spinPivot, barb, opaque);
  }

  // 5. Dual counter-rotating dark-iron & spectral-cyan gyroscopic rune rings
  const darkRuneRing = buildSculptedRing(0.96, 0.075, 5, 12, hexToRGB(0x1e2c44), hexToRGB(0x68c6ff));
  ctx.addMesh(ringPivot, darkRuneRing, opaque, [0, 0, 0.10], [0.72, 0.32, 0]);
  const glowRuneRing = buildSculptedRing(0.86, 0.052, 5, 12);
  ctx.addMesh(ringPivot, glowRuneRing, cyanRuneHdr, [0, 0, 0.10], [-0.68, -0.45, 0.5]);

  // 6. Crystalline frost-mist slipstream wake cone
  const wakeGeo = buildLatheForwardRaw(
    [[0.01, -3.40], [0.18, -2.35], [0.34, -1.45], [0.02, -0.95]],
    6,
  );
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildStormJavelin(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const boltCoreHdr = ctx.makeHdrMat(hexToHdrRGB(0xfff6c0, 1.78), 1, 0.06, 22);
  const arcCyanHdr = ctx.makeHdrMat(hexToHdrRGB(0x5ed4ff, 1.66), 0.94, 0.10, 18);
  const arcVioletHdr = ctx.makeHdrMat(hexToHdrRGB(0x9a78ff, 1.58), 0.92, 0.10, 16);
  const wakeMat = ctx.makeTintTranslucentMat([0.96, 1.38, 1.68], 0.48, true);

  // 1. Razor incandescent LatheGeometry storm-javelin needle shaft
  const shaftGeo = buildLatheForwardRaw(
    [
      [0.01, -2.55],
      [0.14, -1.40],
      [0.20, 0.30],
      [0.24, 1.45],
      [0.01, 2.75],
    ],
    6,
  );
  ctx.addMesh(spinPivot, shaftGeo, boltCoreHdr);

  // 2. Dark storm-iron sculpted grip collar (`buildLoftedArmorGeo`)
  const gripGeo = buildLoftedForward(
    [
      { y: -0.58, rx: 0.24, rz: 0.24 },
      { y: -0.05, rx: 0.36, rz: 0.36, sideFlare: 0.22 },
      { y: 0.52, rx: 0.32, rz: 0.32 },
      { y: 0.88, rx: 0.20, rz: 0.20 },
    ],
    6,
    hexToRGB(0x1b2644),
    hexToRGB(0x7cc8ff),
    { metallicSpec: 0.44 },
  );
  ctx.addMesh(spinPivot, gripGeo, opaque);

  // 3. Sculpted zig-zag forked lightning branches spiraling off the shaft (zero cubes!)
  const forkA = buildTubePathGeo(
    [
      [0, 0, 1.55],
      [0.42, 0.22, 0.65],
      [0.18, 0.52, -0.35],
      [0.68, 0.34, -1.35],
      [0.36, 0.14, -2.15],
    ],
    [0.08, 0.09, 0.075, 0.055, 0.02],
    5,
  );
  ctx.addMesh(spinPivot, forkA, arcCyanHdr);

  const forkB = buildTubePathGeo(
    [
      [0, 0, 1.25],
      [-0.38, -0.26, 0.30],
      [-0.16, -0.54, -0.65],
      [-0.64, -0.28, -1.55],
      [-0.30, -0.10, -2.25],
    ],
    [0.075, 0.085, 0.07, 0.05, 0.018],
    5,
  );
  ctx.addMesh(spinPivot, forkB, arcVioletHdr);

  // 4. Spinning incandescent octahedral spearhead spark
  const tipCrystal = buildFacetedOctaRaw(0.32, 0.86, 0.86, 1.55, 0);
  ctx.addMesh(secondaryPivot, tipCrystal, boltCoreHdr, [0, 0, 2.15]);

  // 5. 2 tilted crackling plasma cuffs (`TorusGeometry`, dark frame + HDR ring)
  const cuffFront = buildSculptedRing(0.56, 0.06, 5, 10);
  ctx.addMesh(ringPivot, cuffFront, arcCyanHdr, [0, 0, 1.02], [0.28, -0.24, 0]);
  const cuffRear = buildSculptedRing(0.64, 0.07, 5, 10, hexToRGB(0x1c2848), hexToRGB(0x9a7aff));
  ctx.addMesh(ringPivot, cuffRear, opaque, [0, 0, -0.82], [-0.30, 0.26, 0.8]);

  // 6. Ionized plasma wake cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.85], [0.16, -2.65], [0.28, -1.75], [0.02, -1.20]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildStarMissile(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
  isBossCairn: boolean,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const finMat = ctx.makeOpaqueMat(true);
  const primaryHex = isBossCairn ? 0xffd268 : 0x62dcff;
  const coreHex = isBossCairn ? 0xfff6d8 : 0xeafaff;
  const accentHex = isBossCairn ? 0xff9a2e : 0xffe072;
  const darkHex = isBossCairn ? 0x261a16 : 0x1c2a52;

  const coreHdr = ctx.makeHdrMat(hexToHdrRGB(coreHex, 1.76), 1, 0.08, 16);
  const rimHdr = ctx.makeHdrMat(hexToHdrRGB(primaryHex, 1.68), 0.94, 0.08, 12);
  const accentHdr = ctx.makeHdrMat(hexToHdrRGB(accentHex, 1.66), 1, 0.09, 14);
  const wakeMat = ctx.makeTintTranslucentMat(hexToHdrRGB(primaryHex, 1.38), 0.48, true);

  if (isBossCairn) {
    // CAIRNSTAR: Monumental 6-spike 3D astral starburst + obsidian & gold chakram ring
    const heart = buildFacetedOctaRaw(0.68, 1, 1, 1, 0);
    ctx.addMesh(secondaryPivot, heart, coreHdr);

    const darkBezel = buildFacetedOcta(
      0.56, 1.05, 1.05, 1.05, 0,
      hexToRGB(darkHex),
      hexToRGB(primaryHex),
      { metallicSpec: 0.42 },
    );
    ctx.addMesh(spinPivot, darkBezel, opaque, [0, 0, 0], [Math.PI * 0.25, Math.PI * 0.25, 0]);

    // 6 razor faceted solar star spikes (+X, -X, +Y, -Y, +Z, -Z)
    const spikeDirs: readonly [number, number, number][] = [
      [0, 0, 0],
      [Math.PI, 0, 0],
      [Math.PI * 0.5, 0, 0],
      [-Math.PI * 0.5, 0, 0],
      [0, Math.PI * 0.5, 0],
      [0, -Math.PI * 0.5, 0],
    ];
    for (let i = 0; i < spikeDirs.length; i++) {
      const spike = buildConeForward(
        0.24, 1.28, 4, 1.02,
        hexToRGB(i < 2 ? 0xffe494 : 0xffbe48),
        hexToRGB(0xfffbe0, 1.25),
        { metallicSpec: 0.46 },
      );
      ctx.addMesh(spinPivot, spike, opaque, undefined, spikeDirs[i]);
    }

    // Counter-rotating beveled obsidian outer chakram + runic-gold HDR inner energy ring
    const chakramDark = buildSculptedRing(1.26, 0.11, 5, 16, hexToRGB(darkHex), hexToRGB(0xffb844));
    ctx.addMesh(ringPivot, chakramDark, opaque, [0, 0, 0], [0.58, 0.28, 0]);
    const chakramGlow = buildSculptedRing(1.08, 0.055, 5, 16);
    ctx.addMesh(ringPivot, chakramGlow, rimHdr, [0, 0, 0], [0.58, 0.28, 0]);

    // Tapered solar wake cone
    const wakeGeo = buildLatheForwardRaw([[0.01, -3.25], [0.22, -2.15], [0.42, -1.10], [0.02, -0.55]], 6);
    ctx.addMesh(wakePivot, wakeGeo, wakeMat);
    return;
  }

  // AETHERBOLT: Sleek celestial starlight comet lance + astrolabe halo + orbiting star motes
  const fuselage = buildLatheForward(
    [
      [0.02, -1.85],
      [0.18, -1.05],
      [0.28, 0.25],
      [0.32, 0.92],
      [0.01, 2.18],
    ],
    6,
    hexToRGB(0x3a7cb8),
    hexToRGB(0x9ce4ff),
    { metallicSpec: 0.42 },
  );
  ctx.addMesh(spinPivot, fuselage, opaque);

  // Dark star-cobalt sculpted collar (`buildLoftedArmorGeo`)
  const collar = buildLoftedForward(
    [
      { y: 0.48, rx: 0.32, rz: 0.32 },
      { y: 0.78, rx: 0.45, rz: 0.45, sideFlare: 0.18 },
      { y: 1.05, rx: 0.30, rz: 0.30 },
    ],
    6,
    hexToRGB(0x142042),
    hexToRGB(0x6ad8ff),
    { metallicSpec: 0.44 },
  );
  ctx.addMesh(spinPivot, collar, opaque);

  // Spinning faceted crystal star-tip head
  const starTip = buildFacetedOctaRaw(0.32, 0.9, 0.9, 1.75, 0);
  ctx.addMesh(secondaryPivot, starTip, coreHdr, [0, 0, 1.62]);

  // 3 swept celestial delta wing-fins (deep starlight azure + gold bevel rim)
  for (let i = 0; i < 3; i++) {
    const fin = buildSweptFinGeo(
      -1.25, 0.35, 0.22, 0.90, 0.56, 0.048,
      hexToRGB(0x2466a8),
      hexToRGB(0xffde7a),
    );
    ctx.addMesh(spinPivot, fin, finMat, undefined, [0, 0, (i / 3) * TAU]);
  }

  // Counter-rotating slender starlight halo ring + 2 golden orbiting star motes
  const halo = buildSculptedRing(0.76, 0.048, 5, 14);
  ctx.addMesh(ringPivot, halo, rimHdr, [0, 0, -0.15], [0.42, 0.25, 0]);

  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1;
    const mote = buildFacetedOctaRaw(0.18, 1, 1, 1, 0);
    ctx.addMesh(ringPivot, mote, accentHdr, [0, s * 0.78, s * 0.22]);
  }

  // Tapered comet slipstream wake
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.55], [0.16, -2.40], [0.28, -1.45], [0.02, -0.95]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildVoidOrb(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const eclipseHdr = ctx.makeHdrMat(hexToHdrRGB(0xec5cff, 1.74), 0.95, 0.10, 13);
  const crimsonHdr = ctx.makeHdrMat(hexToHdrRGB(0xff42b4, 1.68), 1, 0.08, 15);
  const wakeMat = ctx.makeTintTranslucentMat([0.86, 0.28, 1.32], 0.50, true);

  // 1. Pitch-dark obsidian void singularity core (true dark-core aesthetic!)
  const darkCore = buildFacetedOcta(
    0.66, 0.92, 0.92, 1.12, 1,
    hexToRGB(0x130a1e),
    hexToRGB(0xa63cf0),
    { metallicSpec: 0.36 },
  );
  ctx.addMesh(spinPivot, darkCore, opaque);

  // 2. Inner piercing void-sigil crystal spindle
  const spindle = buildConeForwardRaw(0.28, 1.95, 5, 0.35);
  ctx.addMesh(spinPivot, spindle, eclipseHdr);

  // 3. Outer clamped-HDR magenta-violet eclipse corona ring + dark iron seal bezel
  const eclipseRing = buildSculptedRing(0.94, 0.068, 5, 16);
  ctx.addMesh(ringPivot, eclipseRing, eclipseHdr, [0, 0, 0], [0.32, 0.18, 0]);

  const darkSealRing = buildSculptedRing(1.06, 0.072, 5, 14, hexToRGB(0x201032), hexToRGB(0xd858f6));
  ctx.addMesh(ringPivot, darkSealRing, opaque, [0, 0, 0], [-0.52, 0.42, 0.3]);

  // 4. 3 orbiting cursed crimson-violet void crystal shards
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const shard = buildFacetedOctaRaw(0.20, 0.8, 0.8, 1.5, 0);
    ctx.addMesh(
      secondaryPivot,
      shard,
      i === 0 ? crimsonHdr : eclipseHdr,
      [Math.cos(a) * 0.92, Math.sin(a) * 0.92, -0.10 + (i - 1) * 0.25],
      [0.3, a, 0.5],
    );
  }

  // 5. Shadow-violet wake cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.10], [0.20, -1.95], [0.42, -0.85], [0.02, -0.25]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildEclipseCrescent(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const razorHdr = ctx.makeHdrMat(hexToHdrRGB(0xf44cc8, 1.76), 1, 0.08, 14);
  const jewelHdr = ctx.makeHdrMat(hexToHdrRGB(0xfff0d0, 1.74), 1, 0.07, 16);
  const wakeMat = ctx.makeTintTranslucentMat([1.38, 0.36, 1.24], 0.48, true);

  // 1. Sculpted curved dark-obsidian inner crescent spine (deep dark-core contrast)
  const darkSpine = buildCrescentArcGeo(
    0.94, Math.PI * 1.18, 0.42, 0.15, 14,
    hexToRGB(0x140d22),
    hexToRGB(0x8a38c8),
  );
  ctx.addMesh(spinPivot, darkSpine, opaque);

  // 2. Clamped-HDR crimson-violet razor outer crescent edge hugging the dark spine
  const razorArc = buildCrescentArcGeo(1.18, Math.PI * 1.28, 0.22, 0.062, 14);
  ctx.addMesh(spinPivot, razorArc, razorHdr);

  // 3. Nestled faceted lunar-gold core jewel inside the crescent cusp
  const jewel = buildFacetedOctaRaw(0.34, 1, 0.9, 1.1, 0);
  ctx.addMesh(secondaryPivot, jewel, jewelHdr, [0, 0, 0.36]);

  // 4. Slender tilted eclipse aura ring
  const auraRing = buildSculptedRing(0.74, 0.042, 5, 14);
  ctx.addMesh(ringPivot, auraRing, razorHdr, [0, 0, 0.25], [Math.PI * 0.5, 0.25, 0]);

  // 5. Swept crescent wake ribbon cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.25], [0.22, -2.05], [0.46, -0.95], [0.02, -0.35]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildPrismLance(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const coreHdr = ctx.makeHdrMat(hexToHdrRGB(0xffffff, 1.74), 1, 0.05, 14);
  const prismCols = [0x5ef0ff, 0xff68e8, 0xffe26a] as const;
  const prismMats = prismCols.map((c) => ctx.makeHdrMat(hexToHdrRGB(c, 1.66), 0.92, 0.08, 12));
  const wakeMat = ctx.makeTintTranslucentMat([0.62, 1.44, 1.66], 0.46, true);

  // 1. White-hot hexagonal LatheGeometry crystalline rail-lance core
  const lanceCore = buildLatheForwardRaw(
    [[0.01, -2.25], [0.16, -1.25], [0.22, 0.95], [0.30, 1.48], [0.01, 2.48]],
    6,
  );
  ctx.addMesh(spinPivot, lanceCore, coreHdr);

  // 2. Dark royal-indigo sculpted framing collar (`buildLoftedArmorGeo`)
  const collar = buildLoftedForward(
    [
      { y: 0.72, rx: 0.34, rz: 0.34 },
      { y: 1.04, rx: 0.46, rz: 0.46, sideFlare: 0.16 },
      { y: 1.32, rx: 0.30, rz: 0.30 },
    ],
    6,
    hexToRGB(0x1f1838),
    hexToRGB(0xf2a6ff),
    { metallicSpec: 0.46 },
  );
  ctx.addMesh(spinPivot, collar, opaque);

  // 3. 3 angled chromatic swept prism stabilizer fins (razor-tapered swept deltas)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const fin = buildSweptFinGeo(-1.35, 0.65, 0.22, 0.92, 0.62, 0.045);
    ctx.addMesh(spinPivot, fin, prismMats[i], undefined, [0, 0, a]);
  }

  // 4. 3 counter-orbiting chromatic prism crystal octahedra + prismatic focus ring
  const focusRing = buildSculptedRing(0.72, 0.045, 5, 12);
  ctx.addMesh(ringPivot, focusRing, prismMats[1], [0, 0, 0.15], [0.35, -0.25, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const shard = buildFacetedOctaRaw(0.20, 0.85, 0.85, 1.55, 0);
    ctx.addMesh(
      secondaryPivot,
      shard,
      prismMats[(i + 1) % 3],
      [Math.cos(a) * 0.82, Math.sin(a) * 0.82, -0.25 + (i - 1) * 0.38],
      [0.35, a, 0.4],
    );
  }

  // 5. Tapered prismatic wake tail
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.65], [0.16, -2.55], [0.24, -1.75], [0.02, -1.25]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildBriarSpear(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const emeraldHdr = ctx.makeHdrMat(hexToHdrRGB(0x5cff6e, 1.64), 1, 0.09, 10);
  const wakeMat = ctx.makeTintTranslucentMat([0.46, 1.38, 0.48], 0.44, true);

  // 1. Gnarled multi-ring dark ironwood shaft (`buildLoftedArmorGeo`)
  const shaft = buildLoftedForward(
    [
      { y: -1.85, rx: 0.12, rz: 0.12 },
      { y: -0.95, rx: 0.26, rz: 0.24, frontCrest: 0.06 },
      { y: 0.15, rx: 0.30, rz: 0.28, sideFlare: 0.14 },
      { y: 1.05, rx: 0.24, rz: 0.24 },
      { y: 1.75, rx: 0.10, rz: 0.10 },
    ],
    6,
    hexToRGB(0x362619),
    hexToRGB(0x6ad658),
    { metallicSpec: 0.18 },
  );
  ctx.addMesh(spinPivot, shaft, opaque);

  // 2. Emerald crystal spearhead cone + pulsing heart crystal
  const spearhead = buildConeForward(
    0.32, 1.48, 5, 1.98,
    hexToRGB(0x4ae05e),
    hexToRGB(0xbaffbc, 1.2),
    { metallicSpec: 0.38 },
  );
  ctx.addMesh(spinPivot, spearhead, opaque);

  const heartCrystal = buildFacetedOctaRaw(0.36, 0.94, 0.94, 1.65, 0);
  ctx.addMesh(secondaryPivot, heartCrystal, emeraldHdr, [0, 0, 1.16]);

  // 3. 3 swept-back curved rose-briar thorn barbs (exact 120° radial symmetry around +Z)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const thorn = buildCurvedHornGeo(
      1.08, 0.155, 0.62, 0.05, 0, 5, 5,
      i === 0 ? hexToRGB(0x46b83e) : hexToRGB(0x2c6e24),
      hexToRGB(0x96ff84),
    );
    thorn.rotateX(-Math.PI * 0.54);
    thorn.translate(0.24, 0, -0.06);
    thorn.rotateZ(a);
    ctx.addMesh(spinPivot, thorn, opaque);
  }

  // 4. Emerald briar-leaf wake cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.20], [0.16, -2.18], [0.28, -1.45], [0.02, -1.00]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildSporeOrb(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const mintHdr = ctx.makeHdrMat(hexToHdrRGB(0x7effdc, 1.66), 1, 0.10, 10);
  const amethystHdr = ctx.makeHdrMat(hexToHdrRGB(0xc464ff, 1.60), 0.94, 0.08, 9);
  const wakeMat = ctx.makeTintTranslucentMat([0.46, 1.38, 1.12], 0.48, true);

  // 1. Open-crowned fluted organic dark-jade spore carapace (`LatheGeometry`) framing the glowing heart
  const pod = buildLatheForward(
    [
      [0.02, -0.88],
      [0.54, -0.62],
      [0.78, -0.16],
      [0.70, 0.22],
      [0.44, 0.42],
      [0.18, 0.36],
    ],
    7,
    hexToRGB(0x1c524a),
    hexToRGB(0x7cf8d6),
    { metallicSpec: 0.24 },
  );
  ctx.addMesh(spinPivot, pod, opaque);

  // 2. Blazing inner mint bioluminescent crystal heart erupting prominently from the open calyx crown
  const core = buildFacetedOctaRaw(0.58, 0.94, 0.94, 1.24, 0);
  ctx.addMesh(secondaryPivot, core, mintHdr, [0, 0, 0.44]);

  // 2b. 3 sculpted dark-chitin calyx petal prongs cradling the glowing mint crystal core
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const petal = buildCurvedHornGeo(
      0.72, 0.14, 0.24, 0.04, 0, 4, 5,
      hexToRGB(0x28173e),
      hexToRGB(0x88f4d4),
    );
    petal.rotateX(Math.PI * 0.44);
    petal.translate(0.46, 0, 0.10);
    petal.rotateZ(a);
    ctx.addMesh(spinPivot, petal, opaque);
  }

  // 3. Sculpted dark-chitin calyx containment ring
  const calyxRing = buildSculptedRing(0.94, 0.095, 5, 12, hexToRGB(0x2c1844), hexToRGB(0xb25cf6));
  ctx.addMesh(ringPivot, calyxRing, opaque, [0, 0, 0], [0.55, 0.35, 0]);

  // 4. 3 orbiting toxic amethyst & mint spore crystal satellites
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const sat = buildFacetedOctaRaw(0.24, 0.85, 0.85, 1.45, 0);
    ctx.addMesh(
      ringPivot,
      sat,
      i === 2 ? mintHdr : amethystHdr,
      [Math.cos(a) * 1.12, Math.sin(a) * 0.72, Math.sin(a) * 0.62],
      [a, a * 0.8, 0.4],
    );
  }

  // 5. Drifting bioluminescent wake cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -2.85], [0.22, -1.78], [0.42, -0.88], [0.02, -0.35]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildMothDart(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const wingMat = ctx.makeOpaqueMat(true);
  const headHdr = ctx.makeHdrMat(hexToHdrRGB(0xf2e0ff, 1.66), 1, 0.08, 16);
  const wakeMat = ctx.makeTintTranslucentMat([1.22, 0.78, 1.54], 0.46, true);

  // 1. Tapered dark-velvet moth body (`LatheGeometry`)
  const body = buildLatheForward(
    [
      [0.02, -0.95],
      [0.14, -0.45],
      [0.20, 0.15],
      [0.18, 0.58],
      [0.02, 0.92],
    ],
    6,
    hexToRGB(0x281640),
    hexToRGB(0xc88cff),
    { metallicSpec: 0.20 },
  );
  ctx.addMesh(spinPivot, body, opaque);

  // 2. Luminous violet-white crystalline head jewel
  const head = buildFacetedOctaRaw(0.24, 0.95, 0.95, 1.45, 0);
  ctx.addMesh(spinPivot, head, headHdr, [0, 0, 0.45]);

  // 3. Left & right scalloped iridescent twilight-velvet moth wings (flapped in update!)
  const wingL = new THREE.Group();
  wingL.name = 'mothWingL';
  const wingR = new THREE.Group();
  wingR.name = 'mothWingR';
  ctx.addMesh(
    wingL,
    buildScallopedWingGeo(1, 1.32, 1.18, 0.06, hexToRGB(0x4e2686), hexToRGB(0xdca0ff)),
    wingMat,
    [0.10, 0, 0.04],
  );
  ctx.addMesh(
    wingR,
    buildScallopedWingGeo(-1, 1.32, 1.18, 0.06, hexToRGB(0x3c1c6e), hexToRGB(0xc888f8)),
    wingMat,
    [-0.10, 0, 0.04],
  );
  secondaryPivot.add(wingL, wingR);

  // 4. Drifting scale-dust wake cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -2.55], [0.16, -1.60], [0.24, -0.88], [0.02, -0.42]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

function buildCaptureNet(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const wireBase = hexToRGB(0xaec2d6);
  const wireRim = hexToRGB(0xe2eef8);
  const weightBase = hexToRGB(0x2c3440);
  const weightRim = hexToRGB(0x889cb4);

  // 1. Outer & inner domed concentric woven-iron capture net rings
  const outerRing = buildSculptedRing(1.12, 0.062, 5, 16, wireBase, wireRim);
  ctx.addMesh(spinPivot, outerRing, opaque, [0, 0, 0.06]);
  const innerRing = buildSculptedRing(0.58, 0.052, 5, 12, wireBase, wireRim);
  ctx.addMesh(spinPivot, innerRing, opaque, [0, 0, -0.18]);

  // 2. 4 domed woven wire cross-cables arcing across the net
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cable = buildTubePathGeo(
      [
        [-ca * 1.12, -sa * 1.12, 0.06],
        [-ca * 0.56, -sa * 0.56, -0.18],
        [0, 0, -0.30],
        [ca * 0.56, sa * 0.56, -0.18],
        [ca * 1.12, sa * 1.12, 0.06],
      ],
      [0.045, 0.045, 0.048, 0.045, 0.045],
      4,
      wireBase,
      wireRim,
    );
    ctx.addMesh(spinPivot, cable, opaque);
  }

  // 2b. Forged dark-iron center hub knot clamping the 4 domed cross-cables cleanly
  const centerHub = buildFacetedOcta(0.16, 1.05, 1.05, 0.72, 0, weightBase, weightRim, { metallicSpec: 0.42 });
  ctx.addMesh(spinPivot, centerHub, opaque, [0, 0, -0.30]);

  // 3. 4 forged-iron faceted conical sinker weights flying slightly ahead of the net rim
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5 + Math.PI * 0.25;
    const weight = buildConeForward(0.18, 0.44, 5, 0.24, weightBase, weightRim, { metallicSpec: 0.42 });
    ctx.addMesh(spinPivot, weight, opaque, [Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0.06]);
  }
}

function buildArcaneBolt(
  ctx: BuildCtx,
  spinPivot: THREE.Group,
  ringPivot: THREE.Group,
  secondaryPivot: THREE.Group,
  wakePivot: THREE.Group,
  opts: ProjectileModelOptions,
): void {
  const opaque = ctx.makeOpaqueMat(false);
  const finMat = ctx.makeOpaqueMat(true);
  const baseHex = opts.color ?? 0x6fc0f0;
  const trailHex = opts.trailColor ?? baseHex;
  const pierce = Boolean(opts.pierce);

  const mainRGB = mixRGB(hexToRGB(baseHex), [0.14, 0.16, 0.28], 0.34);
  const darkRGB = mixRGB(mainRGB, [0.05, 0.04, 0.10], 0.78);
  const brightRGB = mixRGB(hexToRGB(baseHex), [1, 1, 1], 0.42);

  const coreHdr = ctx.makeHdrMat(
    [
      clamp(brightRGB[0] * 1.65, 0, MAX_PROJECTILE_HDR),
      clamp(brightRGB[1] * 1.65, 0, MAX_PROJECTILE_HDR),
      clamp(brightRGB[2] * 1.65, 0, MAX_PROJECTILE_HDR),
    ],
    1,
    0.08,
    13,
  );
  const rimHdr = ctx.makeHdrMat(hexToHdrRGB(baseHex, 1.64), 0.92, 0.08, 11);
  const wakeMat = ctx.makeTintTranslucentMat(hexToHdrRGB(trailHex, 1.32), 0.46, true);

  // 1. Tapered LatheGeometry arcane missile fuselage
  const body = buildLatheForward(
    [
      [0.02, -1.55],
      [0.16, -0.85],
      [0.26, 0.20],
      [0.24, 0.85],
      [0.01, 1.85],
    ],
    6,
    mainRGB,
    brightRGB,
    { metallicSpec: 0.40 },
  );
  ctx.addMesh(spinPivot, body, opaque);

  // 2. Dark metallic arcane collar (`buildLoftedArmorGeo`)
  const collar = buildLoftedForward(
    [
      { y: 0.04, rx: 0.26, rz: 0.26 },
      { y: 0.30, rx: 0.38, rz: 0.38, sideFlare: 0.16 },
      { y: 0.56, rx: 0.25, rz: 0.25 },
    ],
    6,
    darkRGB,
    brightRGB,
    { metallicSpec: 0.44 },
  );
  ctx.addMesh(spinPivot, collar, opaque);

  // 3. Spinning faceted crystal spearhead
  const head = buildFacetedOctaRaw(0.30, 0.85, 0.85, 1.65, 0);
  ctx.addMesh(secondaryPivot, head, coreHdr, [0, 0, 1.22]);

  // 4. Swept arcane stabilizer fins (3-fin star halo for piercing bolts, 2 sleek vanes otherwise)
  const finCount = pierce ? 3 : 2;
  for (let i = 0; i < finCount; i++) {
    const fin = buildSweptFinGeo(
      -1.15, 0.25, 0.18, pierce ? 0.84 : 0.72, 0.48, 0.045,
      i === 0 ? mainRGB : darkRGB,
      brightRGB,
    );
    ctx.addMesh(spinPivot, fin, finMat, undefined, [0, 0, (i / finCount) * TAU]);
  }

  // 5. Spinning arcane energy ring (for piercing high-tier bolts or sleek ring)
  const energyRing = buildSculptedRing(pierce ? 0.64 : 0.50, 0.044, 5, 12);
  ctx.addMesh(ringPivot, energyRing, rimHdr, [0, 0, -0.10], [0.32, 0.18, 0]);

  // 6. Tapered glowing arcane slipstream wake cone
  const wakeGeo = buildLatheForwardRaw([[0.01, -3.15], [0.16, -2.05], [0.24, -1.25], [0.02, -0.75]], 6);
  ctx.addMesh(wakePivot, wakeGeo, wakeMat);
}

// ============================================================================
// Velocity Alignment & Public Factory
// ============================================================================

/**
 * Aligns `quat` so local `+Z` points cleanly along `(vx, vy, vz)` with zero allocations,
 * cleanly handling antiparallel `(0, 0, -1)` and near-zero velocity edge cases.
 */
export function alignQuaternionToVelocity(
  quat: THREE.Quaternion,
  vx: number,
  vy: number,
  vz: number,
): void {
  const lenSq = vx * vx + vy * vy + vz * vz;
  if (lenSq <= 1e-8) {
    quat.identity();
    return;
  }
  const invLen = 1 / Math.sqrt(lenSq);
  _vDir.set(vx * invLen, vy * invLen, vz * invLen);
  if (_vDir.z < -0.999999) {
    quat.copy(_qAlt);
  } else {
    quat.setFromUnitVectors(AXIS_Z, _vDir);
  }
}

/**
 * Creates a complete sculpted 3D combat projectile model (zero raw cubes, zero additive washout,
 * clamped HDR <= 1.8, velocity-aligned `+Z` forward axis, spin/ring/wake sub-pivots, clean `dispose()`).
 */
export function createProjectileModel(
  kind: string,
  opts: ProjectileModelOptions = {},
): ProjectileModel {
  const archetype = resolveProjectileArchetype(kind);
  const family = ARCHETYPE_TO_FAMILY[archetype];
  const def = PROJECTILES[kind];
  const resolvedOpts: ProjectileModelOptions = {
    color: opts.color ?? def?.color,
    trailColor: opts.trailColor ?? def?.trail,
    pierce: opts.pierce ?? def?.pierce,
  };

  const root = new THREE.Group();
  root.name = `proj_${kind}`;
  const spinPivot = new THREE.Group();
  spinPivot.name = 'spinPivot';
  const ringPivot = new THREE.Group();
  ringPivot.name = 'ringPivot';
  const secondaryPivot = new THREE.Group();
  secondaryPivot.name = 'secondaryPivot';
  const wakePivot = new THREE.Group();
  wakePivot.name = 'wakePivot';
  root.add(spinPivot, ringPivot, secondaryPivot, wakePivot);

  const ctx = createBuildCtx();

  switch (archetype) {
    case 'arrow':
      buildArrow(ctx, spinPivot, wakePivot);
      break;
    case 'rustbolt':
      buildRustBolt(ctx, spinPivot, ringPivot, wakePivot);
      break;
    case 'ember':
      buildFireOrb(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'sandball':
      buildMagmaMeteor(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'wardenorb':
      buildFrostLance(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'lightning':
      buildStormJavelin(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'aetherbolt':
      buildStarMissile(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot, false);
      break;
    case 'cairnstar':
      buildStarMissile(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot, true);
      break;
    case 'hex':
      buildVoidOrb(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'moonblade':
      buildEclipseCrescent(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'prismray':
      buildPrismLance(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'rootspike':
      buildBriarSpear(ctx, spinPivot, secondaryPivot, wakePivot);
      break;
    case 'sporebomb':
      buildSporeOrb(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot);
      break;
    case 'mothdust':
      buildMothDart(ctx, spinPivot, secondaryPivot, wakePivot);
      break;
    case 'net':
      buildCaptureNet(ctx, spinPivot);
      break;
    case 'arcane_bolt':
    default:
      buildArcaneBolt(ctx, spinPivot, ringPivot, secondaryPivot, wakePivot, resolvedOpts);
      break;
  }

  // Optional direct refs for moth wing flapping (zero search/alloc in update)
  const mothWingL = archetype === 'mothdust' ? secondaryPivot.children[0] ?? null : null;
  const mothWingR = archetype === 'mothdust' ? secondaryPivot.children[1] ?? null : null;

  let disposed = false;

  const alignVelocity = (vx: number, vy: number, vz: number): void => {
    if (disposed) return;
    alignQuaternionToVelocity(root.quaternion, vx, vy, vz);
  };

  const update = (
    time: number,
    vx: number,
    vy: number,
    vz: number,
    scale = 1,
    seed = 0,
    lightFactor = 1,
  ): void => {
    if (disposed) return;
    alignQuaternionToVelocity(root.quaternion, vx, vy, vz);
    root.scale.setScalar(scale);

    const phase = seed * 1.37;

    // Archetype-tuned flight-axis spin & secondary kinematics (strictly zero allocations)
    switch (archetype) {
      case 'arrow':
        spinPivot.rotation.set(0, 0, time * 5.8 + phase);
        wakePivot.scale.set(1, 1, 0.92 + 0.14 * Math.sin(time * 22 + phase));
        break;
      case 'rustbolt':
        spinPivot.rotation.set(0, 0, time * 6.4 + phase);
        ringPivot.rotation.set(0, 0, -(time * 4.2 + phase));
        wakePivot.scale.set(1, 1, 0.92 + 0.12 * Math.sin(time * 16 + phase));
        break;
      case 'ember': {
        const a = time * 8.2 + phase;
        // Roll along flight axis with subtle organic flame-wobble so the leading flame spear stays forward
        spinPivot.rotation.set(0.14 * Math.sin(a * 0.7), 0.14 * Math.cos(a * 0.55), a);
        ringPivot.rotation.set(a * 0.65, -a * 0.92, a * 0.55);
        secondaryPivot.rotation.set(0, 0, -a * 1.15);
        const p = 1 + 0.12 * Math.sin(time * 16 + phase);
        secondaryPivot.scale.setScalar(p);
        wakePivot.scale.set(1, 1, 0.90 + 0.18 * Math.sin(time * 24 + phase));
        break;
      }
      case 'sandball': {
        const a = time * 6.5 + phase;
        spinPivot.rotation.set(a * 0.68, a * 0.52, a);
        ringPivot.rotation.set(-a * 0.55, a * 0.85, -a * 0.72);
        secondaryPivot.rotation.set(0, 0, a * 1.35);
        wakePivot.scale.set(1, 1, 0.90 + 0.16 * Math.sin(time * 19 + phase));
        break;
      }
      case 'wardenorb': {
        const a = time * 6.8 + phase;
        spinPivot.rotation.set(0, 0, a);
        ringPivot.rotation.set(0.32 * Math.sin(a * 0.7), -a * 1.25, a * 0.85);
        const p = 1 + 0.10 * Math.sin(time * 12 + phase);
        secondaryPivot.rotation.set(0, 0, -a * 1.5);
        secondaryPivot.scale.setScalar(p);
        wakePivot.scale.set(1, 1, 0.92 + 0.14 * Math.sin(time * 18 + phase));
        break;
      }
      case 'lightning': {
        const a = time * 14.5 + phase;
        spinPivot.rotation.set(0, 0, a);
        ringPivot.rotation.set(0.18 * Math.sin(a * 1.3), 0.18 * Math.cos(a), -a * 1.4);
        secondaryPivot.rotation.set(0, 0, -a * 1.8);
        wakePivot.scale.set(1, 1, 0.86 + 0.24 * Math.sin(time * 34 + phase));
        break;
      }
      case 'cairnstar': {
        const a = time * 8.6 + phase;
        spinPivot.rotation.set(a * 0.42, a * 0.58, a);
        ringPivot.rotation.set(0.45, -a * 1.35, a * 0.35);
        const p = 1 + 0.14 * Math.sin(time * 18 + phase);
        secondaryPivot.rotation.set(-a * 0.8, a * 1.1, 0);
        secondaryPivot.scale.setScalar(p);
        wakePivot.scale.set(1, 1, 0.92 + 0.14 * Math.sin(time * 20 + phase));
        break;
      }
      case 'aetherbolt': {
        const a = time * 10.5 + phase;
        spinPivot.rotation.set(0, 0, a);
        ringPivot.rotation.set(0.28 * Math.sin(a * 0.6), -a * 1.15, -a * 0.85);
        secondaryPivot.rotation.set(0, 0, -a * 1.7);
        wakePivot.scale.set(1, 1, 0.90 + 0.16 * Math.sin(time * 22 + phase));
        break;
      }
      case 'hex': {
        const a = time * 9.2 + phase;
        spinPivot.rotation.set(0, 0, a);
        ringPivot.rotation.set(0.35 * Math.sin(a * 0.8), a * 0.95, -a * 1.25);
        secondaryPivot.rotation.set(0, 0, -a * 1.35);
        wakePivot.scale.set(1, 1, 0.92 + 0.14 * Math.sin(time * 18 + phase));
        break;
      }
      case 'moonblade': {
        const a = time * 13.5 + phase;
        // Banked horizontal chakram spin around local Y + subtle roll
        spinPivot.rotation.set(0.12 * Math.sin(time * 7 + phase), a, 0.28 + 0.10 * Math.sin(time * 6 + phase));
        ringPivot.rotation.set(0, -a * 0.8, 0.28);
        secondaryPivot.rotation.set(a * 0.6, -a * 1.2, 0.4);
        wakePivot.scale.set(1, 1, 0.92 + 0.15 * Math.sin(time * 20 + phase));
        break;
      }
      case 'prismray': {
        const a = time * 11.0 + phase;
        spinPivot.rotation.set(0, 0, a);
        ringPivot.rotation.set(0.24 * Math.sin(a * 0.5), -a * 1.1, -a * 0.9);
        secondaryPivot.rotation.set(0, 0, -a * 0.95);
        wakePivot.scale.set(1, 1, 0.92 + 0.14 * Math.sin(time * 22 + phase));
        break;
      }
      case 'rootspike': {
        const a = time * 5.2 + phase;
        spinPivot.rotation.set(0, 0, a);
        secondaryPivot.rotation.set(0, 0, -a * 1.4);
        wakePivot.scale.set(1, 1, 0.92 + 0.12 * Math.sin(time * 15 + phase));
        break;
      }
      case 'sporebomb': {
        const a = time * 4.8 + phase;
        const p = 1 + 0.12 * Math.sin(time * 10 + phase);
        spinPivot.rotation.set(0.12 * Math.sin(a * 0.7), 0.12 * Math.cos(a * 0.6), a * 0.85);
        ringPivot.rotation.set(-a * 0.45, a * 1.15, a * 0.5);
        secondaryPivot.rotation.set(0, 0, -a * 1.1);
        secondaryPivot.scale.setScalar(p);
        wakePivot.scale.set(1, 1, 0.92 + 0.14 * Math.sin(time * 14 + phase));
        break;
      }
      case 'mothdust': {
        const flap = Math.sin(time * 24 + phase) * 0.62;
        spinPivot.rotation.set(0, 0, Math.sin(time * 6 + phase) * 0.12);
        if (mothWingL) mothWingL.rotation.z = flap;
        if (mothWingR) mothWingR.rotation.z = -flap;
        wakePivot.scale.set(1, 1, 0.90 + 0.15 * Math.sin(time * 20 + phase));
        break;
      }
      case 'net': {
        const a = time * 8.2 + phase;
        const spread = 1 + 0.10 * Math.sin(time * 9 + phase);
        spinPivot.rotation.set(0, 0, a);
        spinPivot.scale.set(spread, spread, 1);
        break;
      }
      case 'arcane_bolt':
      default: {
        const a = time * 10.2 + phase;
        spinPivot.rotation.set(0, 0, a);
        ringPivot.rotation.set(0.22 * Math.sin(a * 0.6), -a * 1.1, -a * 0.8);
        secondaryPivot.rotation.set(0, 0, -a * 1.6);
        wakePivot.scale.set(1, 1, 0.90 + 0.16 * Math.sin(time * 20 + phase));
        break;
      }
    }

    // Apply world lighting smoothly to opaque/lit materials (preserving any tint, clamped <= 1.2)
    const lit = clamp(lightFactor, 0.25, 1.2);
    for (let i = 0; i < ctx.litMats.length; i++) {
      const l = ctx.litMats[i];
      l.mat.color.setRGB(l.baseRGB[0] * lit, l.baseRGB[1] * lit, l.baseRGB[2] * lit);
    }

    // Subtle clamped HDR shimmer (strictly <= MAX_PROJECTILE_HDR = 1.8)
    for (let i = 0; i < ctx.hdrMats.length; i++) {
      const h = ctx.hdrMats[i];
      const pulse = 1 + h.pulseAmp * Math.sin(time * h.pulseFreq + phase + i * 0.9);
      setClampedRGB(
        h.mat.color,
        h.baseRGB[0] * pulse,
        h.baseRGB[1] * pulse,
        h.baseRGB[2] * pulse,
        MAX_PROJECTILE_HDR,
      );
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < ctx.geometries.length; i++) ctx.geometries[i].dispose();
    for (let i = 0; i < ctx.materials.length; i++) ctx.materials[i].dispose();
    ctx.geometries.length = 0;
    ctx.materials.length = 0;
    ctx.litMats.length = 0;
    ctx.hdrMats.length = 0;
    spinPivot.clear();
    ringPivot.clear();
    secondaryPivot.clear();
    wakePivot.clear();
    root.clear();
  };

  // Initialize neutral forward pose
  update(0, 0, 0, 1, 1, 0, 1);

  return {
    key: kind,
    archetype,
    family,
    root,
    spinPivot,
    ringPivot,
    secondaryPivot,
    wakePivot,
    meshCount: ctx.meshCount,
    triangleCount: ctx.triangleCount,
    alignVelocity,
    update,
    dispose,
  };
}
