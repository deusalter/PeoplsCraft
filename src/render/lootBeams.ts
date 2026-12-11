// Sculpted 3D Legendary Loot Beacons & Relic Drop Pedestals for PeoplsCraft (Milestone A8).
// Renders tiered dark-fantasy loot pillars (rare / epic / legendary / mythic) with:
//   1. Grounded recessed obsidian/stone hexagonal drop pedestals + curved metallic cradle prongs
//      (plus elevated crown prongs & faceted trim rings for gear/relic/wings/trophy & high-tier drops)
//   2. Twisted 6-sided multi-ring tapered crystal prism shafts (NormalBlending dark-core + HDR-rim Fresnel)
//   3. Spinning ground astrolabe sigil rings + counter-rotating sculpted dark-core halos for legendary/mythic
//   4. Helically rising sculpted 4-sided crystal-shard orbital motes (up to 8 per slot)
// Strict craft invariants: zero Box primitives, zero additive blending, HDR strictly clamped <= 1.8,
// >= 12 vertices per mesh with finite normals, and zero per-frame allocations in update().
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import { ITEMS } from '../data/items';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

export type LootBeamTier = 'rare' | 'epic' | 'legendary' | 'mythic';
export type LootCategory = 'weapon' | 'armor' | 'wings' | 'relic' | 'trophy' | 'material';

export const LOOT_BEAM_MAX_HDR = 1.8;
export const LOOT_BEAM_TIERS: readonly LootBeamTier[] = ['rare', 'epic', 'legendary', 'mythic'] as const;

export interface LootBeamSpec {
  readonly tier: LootBeamTier;
  readonly minRarity: number; // 3, 4, 5, 6
  readonly height: number;    // 3.2, 4.4, 5.6, 6.8
  readonly radius: number;    // 0.16, 0.20, 0.25, 0.30
  readonly ringRadius: number;
  readonly moteCount: number; // 4, 5, 6, 8
  readonly hasOuterHalo: boolean;
  readonly primaryHdr: readonly [number, number, number];   // strictly <= 1.8
  readonly secondaryHdr: readonly [number, number, number]; // strictly <= 1.8
  readonly coreDark: readonly [number, number, number];     // strictly <= 0.25
  readonly pedestalBase: readonly [number, number, number];
  readonly pedestalRim: readonly [number, number, number];
}

export const LOOT_BEAM_SPECS: Readonly<Record<LootBeamTier, LootBeamSpec>> = {
  rare: {
    tier: 'rare',
    minRarity: 3,
    height: 3.2,
    radius: 0.16,
    ringRadius: 0.68,
    moteCount: 4,
    hasOuterHalo: false,
    primaryHdr: [1.24, 0.56, 1.76],
    secondaryHdr: [0.54, 1.56, 1.72],
    coreDark: [0.09, 0.05, 0.18],
    pedestalBase: [0.14, 0.11, 0.20],
    pedestalRim: [0.52, 0.36, 0.78],
  },
  epic: {
    tier: 'epic',
    minRarity: 4,
    height: 4.4,
    radius: 0.20,
    ringRadius: 0.84,
    moteCount: 5,
    hasOuterHalo: false,
    primaryHdr: [1.76, 1.04, 0.28],
    secondaryHdr: [1.72, 1.48, 0.72],
    coreDark: [0.18, 0.10, 0.04],
    pedestalBase: [0.18, 0.13, 0.10],
    pedestalRim: [0.76, 0.50, 0.22],
  },
  legendary: {
    tier: 'legendary',
    minRarity: 5,
    height: 5.6,
    radius: 0.25,
    ringRadius: 1.02,
    moteCount: 6,
    hasOuterHalo: true,
    primaryHdr: [1.76, 0.36, 0.74],
    secondaryHdr: [1.76, 1.24, 0.68],
    coreDark: [0.20, 0.05, 0.11],
    pedestalBase: [0.17, 0.09, 0.14],
    pedestalRim: [0.82, 0.32, 0.48],
  },
  mythic: {
    tier: 'mythic',
    minRarity: 6,
    height: 6.8,
    radius: 0.30,
    ringRadius: 1.20,
    moteCount: 8,
    hasOuterHalo: true,
    primaryHdr: [1.78, 1.46, 0.48],
    secondaryHdr: [1.76, 0.26, 0.42],
    coreDark: [0.20, 0.13, 0.05],
    pedestalBase: [0.16, 0.12, 0.10],
    pedestalRim: [0.88, 0.68, 0.28],
  },
};

export interface LootDropInput {
  readonly active: boolean;
  readonly id: number;
  readonly k: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly px?: number;
  readonly py?: number;
  readonly pz?: number;
  readonly fly?: number;
  readonly age?: number;
  readonly rarity?: number;
}

export interface LootBeamViewOptions {
  maxBeams?: number;    // default 24
  maxDistance?: number; // default 42
}

const TIER_INDEX: Readonly<Record<LootBeamTier, number>> = {
  rare: 0,
  epic: 1,
  legendary: 2,
  mythic: 3,
};

const MAX_MOTES_PER_SLOT = 8;
const TWO_PI = Math.PI * 2;

export function lootBeamTierForRarity(rarity: number): LootBeamTier | null {
  if (!Number.isFinite(rarity)) return null;
  const r = Math.floor(rarity);
  if (r < 3) return null;
  if (r >= 6) return 'mythic';
  if (r === 5) return 'legendary';
  if (r === 4) return 'epic';
  return 'rare';
}

export function lootBeamTierForItemKey(key: string): LootBeamTier | null {
  const def = ITEMS.get(key);
  if (!def) return null;
  return lootBeamTierForRarity(def.rarity);
}

export function classifyLootCategory(key: string): LootCategory {
  const def = ITEMS.get(key);
  if (key.startsWith('trophy_') || def?.tags?.includes('trophy')) return 'trophy';
  if (def?.icon?.t === 'wings' || key.endsWith('_wings') || key === 'leaf_glider') return 'wings';
  if (def?.armor) return 'armor';
  if (def?.weapon) return 'weapon';
  if (def?.acc || def?.tags?.includes('relic') || def?.use || key.startsWith('scroll_')) return 'relic';
  return 'material';
}

function tierRank(tier: LootBeamTier): number {
  return TIER_INDEX[tier];
}

function tierForRank(rank: number): LootBeamTier {
  if (rank >= 3) return 'mythic';
  if (rank === 2) return 'legendary';
  if (rank === 1) return 'epic';
  return 'rare';
}

function hasElevatedCrown(category: LootCategory, tier: LootBeamTier): boolean {
  return category !== 'material' || tier === 'legendary' || tier === 'mythic';
}

// ============================================================================
// Geometry Helpers (Zero Raw Box Primitives, Every Mesh >= 12 Vertices)
// ============================================================================

function ensureFiniteNormals(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < nrm.count; i++) {
    const x = nrm.getX(i);
    const y = nrm.getY(i);
    const z = nrm.getZ(i);
    const len = Math.hypot(x, y, z);
    if (!Number.isFinite(len) || len < 1e-5) {
      nrm.setXYZ(i, 0, 1, 0);
    } else if (Math.abs(len - 1) > 1e-3) {
      nrm.setXYZ(i, x / len, y / len, z / len);
    }
  }
  nrm.needsUpdate = true;
  return geo;
}

/** Clamps baked vertex colors strictly into [minVal, maxVal] so vertexColor * materialColor never exceeds 1.8. */
function clampVertexColors(geo: THREE.BufferGeometry, minVal: number, maxVal: number): THREE.BufferGeometry {
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  for (let i = 0; i < col.count; i++) {
    col.setXYZ(
      i,
      clamp(col.getX(i), minVal, maxVal),
      clamp(col.getY(i), minVal, maxVal),
      clamp(col.getZ(i), minVal, maxVal),
    );
  }
  col.needsUpdate = true;
  return geo;
}

interface PlacedGeo {
  geo: THREE.BufferGeometry;
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  scale?: number;
}

/** Merges multiple non-indexed sculpted BufferGeometries (position + normal + color) into one draw call. */
function mergeSculptedGeos(parts: readonly PlacedGeo[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexedParts: THREE.BufferGeometry[] = [];
  for (let p = 0; p < parts.length; p++) {
    const src = parts[p].geo;
    const g = src.index ? src.toNonIndexed() : src;
    if (g !== src) src.dispose();
    if (!g.attributes.normal) g.computeVertexNormals();
    totalVerts += g.attributes.position.count;
    nonIndexedParts.push(g);
  }

  const posOut = new Float32Array(totalVerts * 3);
  const nrmOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);

  const mat = new THREE.Matrix4();
  const nrmMat = new THREE.Matrix3();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const posV = new THREE.Vector3();
  const sclV = new THREE.Vector3();
  const v = new THREE.Vector3();

  let writeIdx = 0;
  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const g = nonIndexedParts[p];
    posV.set(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    euler.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0, 'YXZ');
    quat.setFromEuler(euler);
    const s = part.scale ?? 1;
    sclV.set(s, s, s);
    mat.compose(posV, quat, sclV);
    nrmMat.getNormalMatrix(mat);

    const posA = g.attributes.position as THREE.BufferAttribute;
    const nrmA = g.attributes.normal as THREE.BufferAttribute;
    const colA = g.attributes.color as THREE.BufferAttribute | undefined;

    for (let i = 0; i < posA.count; i++) {
      v.set(posA.getX(i), posA.getY(i), posA.getZ(i)).applyMatrix4(mat);
      posOut[writeIdx * 3] = v.x;
      posOut[writeIdx * 3 + 1] = v.y;
      posOut[writeIdx * 3 + 2] = v.z;

      v.set(nrmA.getX(i), nrmA.getY(i), nrmA.getZ(i)).applyMatrix3(nrmMat).normalize();
      nrmOut[writeIdx * 3] = v.x;
      nrmOut[writeIdx * 3 + 1] = v.y;
      nrmOut[writeIdx * 3 + 2] = v.z;

      if (colA) {
        colOut[writeIdx * 3] = colA.getX(i);
        colOut[writeIdx * 3 + 1] = colA.getY(i);
        colOut[writeIdx * 3 + 2] = colA.getZ(i);
      } else {
        colOut[writeIdx * 3] = 0.85;
        colOut[writeIdx * 3 + 1] = 0.85;
        colOut[writeIdx * 3 + 2] = 0.85;
      }
      writeIdx++;
    }
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrmOut, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  ensureFiniteNormals(merged);
  merged.computeBoundingSphere();
  return merged;
}

/**
 * 1a. Grounded Recessed Hexagonal Carved Obsidian/Stone Pedestal Collar (y = 0..0.16).
 * Inward-sloping recessed socket basin (rings 4->5->6) eliminates any rounded dome look.
 */
function buildPedestalCollarGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.000, rx: 0.35, rz: 0.35, sideFlare: 0.08 },
    { y: 0.032, rx: 0.385, rz: 0.385, sideFlare: 0.11 },
    { y: 0.088, rx: 0.335, rz: 0.335, sideFlare: 0.08 },
    { y: 0.136, rx: 0.305, rz: 0.305, sideFlare: 0.06 },
    { y: 0.158, rx: 0.268, rz: 0.268, sideFlare: 0.04 },
    { y: 0.112, rx: 0.188, rz: 0.188 },
    { y: 0.052, rx: 0.108, rz: 0.108 },
  ];
  const geo = buildLoftedArmorGeo(rings, 6, base, rim, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.34,
    metallicSpec: 0.28,
  });
  ensureFiniteNormals(geo);
  clampVertexColors(geo, 0, 1.35);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 1b. Curved Metallic Cradle Prongs (3 sculpted talons hugging the hovering drop).
 */
function buildCradleProngsGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const metalBase: RGB = [
    clamp(base[0] * 1.15 + 0.06, 0, 0.55),
    clamp(base[1] * 1.15 + 0.06, 0, 0.55),
    clamp(base[2] * 1.15 + 0.07, 0, 0.55),
  ];
  const parts: PlacedGeo[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TWO_PI + Math.PI / 6;
    const horn = buildCurvedHornGeo(0.21, 0.034, 0, 0.025, -0.085, 6, 5, metalBase, rim);
    parts.push({
      geo: horn,
      x: Math.sin(a) * 0.285,
      y: 0.072,
      z: Math.cos(a) * 0.285,
      ry: a,
      rx: 0.24,
    });
  }
  return clampVertexColors(mergeSculptedGeos(parts), 0, 1.35);
}

/**
 * 1c. Elevated Relic Crown Prongs (4 swept metallic talons for weapons/armor/wings/relics/trophies & high tiers).
 */
function buildCrownProngsGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const metalBase: RGB = [
    clamp(base[0] * 1.25 + 0.08, 0, 0.62),
    clamp(base[1] * 1.25 + 0.08, 0, 0.62),
    clamp(base[2] * 1.25 + 0.09, 0, 0.62),
  ];
  const parts: PlacedGeo[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TWO_PI + Math.PI / 4;
    const horn = buildCurvedHornGeo(0.32, 0.038, 0, 0.04, -0.115, 6, 5, metalBase, rim);
    parts.push({
      geo: horn,
      x: Math.sin(a) * 0.345,
      y: 0.058,
      z: Math.cos(a) * 0.345,
      ry: a,
      rx: 0.30,
    });
  }
  return clampVertexColors(mergeSculptedGeos(parts), 0, 1.35);
}

/**
 * Builds a faceted chamfered ring in the XZ plane with crisp beveled cross-section (zero Box primitives).
 * Used for both the pedestal outer trim ring and the legendary/mythic floating outer halo.
 */
function buildChamferedRingGeo(
  majorRadius: number,
  tubeRx: number,
  tubeRy: number,
  radialSegs: number,
  tubeSides: number,
  base: RGB,
  rim: RGB,
  maxColor: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const theta = u * TWO_PI;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);

    for (let j = 0; j < tubeSides; j++) {
      const phi = (j / tubeSides) * TWO_PI + Math.PI / tubeSides;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const r = majorRadius + cp * tubeRx;
      positions.push(ct * r, sp * tubeRy, st * r);
    }
  }

  for (let i = 0; i < radialSegs; i++) {
    const rowA = i * tubeSides;
    const rowB = (i + 1) * tubeSides;
    for (let j = 0; j < tubeSides; j++) {
      const jn = (j + 1) % tubeSides;
      indices.push(rowA + j, rowA + jn, rowB + j);
      indices.push(rowA + jn, rowB + jn, rowB + j);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.22, metallicSpec: 0.32 });
  ensureFiniteNormals(geo);
  clampVertexColors(geo, 0, maxColor);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 2. Sculpted 3D Tapered Prism Loot Shaft (8 longitudinal rings, 6 twisted faceted sides, y = 0..1).
 */
function buildTaperedPrismShaftGeo(): THREE.BufferGeometry {
  const rings = [
    { y: 0.00, r: 0.68 },
    { y: 0.06, r: 1.12 },
    { y: 0.15, r: 0.98 },
    { y: 0.30, r: 0.80 },
    { y: 0.50, r: 0.60 },
    { y: 0.70, r: 0.40 },
    { y: 0.87, r: 0.21 },
    { y: 1.00, r: 0.06 },
  ];
  const sides = 6;
  const stride = sides + 1;
  const ringPos: number[] = [];
  const ringUv: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const twist = ring.y * (Math.PI / sides) * 0.85;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TWO_PI + twist;
      // Alternating crystal ridge bevel modulation for crisp Fresnel catches
      const facet = (s % 2) === 0 ? 1.14 : 0.86;
      const rad = ring.r * facet;
      ringPos.push(Math.cos(a) * rad, ring.y, Math.sin(a) * rad);
      ringUv.push(u, ring.y);
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < sides; s++) {
      indices.push(rowA + s, rowB + s, rowA + s + 1);
      indices.push(rowA + s + 1, rowB + s, rowB + s + 1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(ringUv, 2));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();

  // Blend 72% crisp crystal facet normal with 28% smooth outward radial normal for rich grazing Fresnel
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const rLen = Math.hypot(px, pz) || 1;
    const rx = px / rLen;
    const rz = pz / rLen;
    const bx = nrm.getX(i) * 0.72 + rx * 0.28;
    const by = nrm.getY(i) * 0.72;
    const bz = nrm.getZ(i) * 0.72 + rz * 0.28;
    const bLen = Math.hypot(bx, by, bz) || 1;
    nrm.setXYZ(i, bx / bLen, by / bLen, bz / bLen);
  }
  ensureFiniteNormals(geo);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 3a. Subdivided Circular Ground Sigil Disc in XZ plane (32 segments -> 33 vertices >= 12).
 */
function buildSigilDiscGeo(segments = 32): THREE.BufferGeometry {
  const positions: number[] = [0, 0, 0];
  const normals: number[] = [0, 1, 0];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * TWO_PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(ca, 0, sa);
    normals.push(0, 1, 0);
    uvs.push(0.5 + ca * 0.5, 0.5 + sa * 0.5);
  }
  for (let i = 0; i < segments; i++) {
    const next = i + 1 < segments ? i + 2 : 1;
    indices.push(0, next, i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 3b. Four Sculpted Faceted Diamond Cardinal Pips mounted around the outer halo (merged >= 12 verts).
 */
function buildHaloCardinalPipsGeo(): THREE.BufferGeometry {
  const pipRings: LoftRing[] = [
    { y: -0.095, rx: 0.008, rz: 0.008 },
    { y: -0.015, rx: 0.048, rz: 0.036 },
    { y: 0.025, rx: 0.044, rz: 0.032 },
    { y: 0.105, rx: 0.008, rz: 0.008 },
  ];
  const parts: PlacedGeo[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TWO_PI;
    const pip = buildLoftedArmorGeo(pipRings, 4, [0.78, 0.78, 0.78], [0.95, 0.95, 0.95], {
      capTop: true,
      capBottom: true,
      aoStrength: 0.14,
      metallicSpec: 0.25,
    });
    clampVertexColors(pip, 0.45, 1.0);
    parts.push({
      geo: pip,
      x: Math.cos(a) * 1.09,
      y: 0.0,
      z: Math.sin(a) * 1.09,
      ry: -a,
    });
  }
  return clampVertexColors(mergeSculptedGeos(parts), 0.45, 1.0);
}

/**
 * 4. Sculpted 4-Sided Faceted Crystal Shard Mote (buildLoftedArmorGeo, 96 vertices >= 12).
 * Vertex colors normalized strictly to [0.45, 1.0] so multiplying by clamped HDR color stays <= 1.8.
 */
function buildCrystalMoteGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.072, rx: 0.007, rz: 0.007 },
    { y: -0.018, rx: 0.030, rz: 0.024 },
    { y: 0.024, rx: 0.027, rz: 0.022 },
    { y: 0.088, rx: 0.007, rz: 0.007 },
  ];
  const geo = buildLoftedArmorGeo(rings, 4, [0.78, 0.78, 0.78], [0.98, 0.98, 0.98], {
    capTop: true,
    capBottom: true,
    aoStrength: 0.12,
    metallicSpec: 0.24,
  });
  ensureFiniteNormals(geo);
  clampVertexColors(geo, 0.45, 1.0);
  geo.computeBoundingSphere();
  return geo;
}

// ============================================================================
// Dark-Core + Clamped HDR-Rim Custom Shaders (NormalBlending, strictly <= 1.8)
// ============================================================================

const BEAM_SHAFT_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalV = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const BEAM_SHAFT_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
uniform float uTime;
uniform float uPhase;
uniform float uOpacity;
uniform float uTierRank;

varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;

void main() {
  float y = clamp(vUv.y, 0.0, 1.0);
  float baseFade = smoothstep(0.0, 0.075, y);
  float topFade = 1.0 - smoothstep(0.68, 1.0, y);
  float env = baseFade * topFade;
  if (env < 0.004) discard;

  float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.95);

  // Crisp 6-sided crystal bevel seam highlights
  float facetPos = fract(vUv.x * 6.0);
  float seam = pow(1.0 - abs(facetPos * 2.0 - 1.0), 5.5);

  // Dual rising helical energy filaments climbing the tapered prism
  float spiralA = 0.5 + 0.5 * sin(vUv.x * 12.56637 + y * 9.5 - uTime * 3.2 + uPhase);
  float spiralB = 0.5 + 0.5 * sin(-vUv.x * 18.84956 + y * 14.0 - uTime * 4.7 - uPhase * 1.3);
  float filament = pow(spiralA, 4.0) * 0.65 + pow(spiralB, 5.0) * (0.35 + 0.14 * uTierRank);

  // Rising pulse wave near the lower pedestal throat
  float baseGlow = pow(1.0 - y, 3.2) * (0.45 + 0.12 * uTierRank);
  float pulse = 0.90 + 0.10 * sin(uTime * 3.8 + uPhase - y * 4.5);

  // Dual-hue chromatic interplay across height and rising helical ribbons
  float dualMix = clamp(
    smoothstep(0.18, 0.88, y) * (0.28 + 0.18 * uTierRank) + pow(spiralB, 4.0) * 0.45,
    0.0,
    1.0
  );
  vec3 hdrRim = mix(uPrimaryHdr, uSecondaryHdr, dualMix);

  float energy = clamp(fresnel * 0.95 + seam * 0.52 + filament * 0.56 + baseGlow * 0.50, 0.0, 1.25);
  vec3 col = mix(uCoreColor, hdrRim * pulse, clamp(energy * 0.88, 0.0, 1.0));
  col += hdrRim * (seam * fresnel * 0.32 + filament * 0.22);
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = clamp((0.24 + fresnel * 0.58 + seam * 0.24 + filament * 0.22 + baseGlow * 0.18) * env * uOpacity, 0.0, 0.92);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SIGIL_VERT = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SIGIL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
uniform float uTime;
uniform float uPhase;
uniform float uOpacity;
uniform float uTierRank;

varying vec2 vUv;

float ringLine(float r, float radius, float width) {
  return 1.0 - smoothstep(width * 0.45, width, abs(r - radius));
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);

  // Dark smoked-obsidian disc bed for crisp contrast over both dark stone and bright terrain
  float bed = smoothstep(0.98, 0.72, r) * smoothstep(0.14, 0.34, r) * 0.56;

  // Concentric astrolabe bezel rings
  float outerRing = ringLine(r, 0.91, 0.036);
  float midRing = ringLine(r, 0.67, 0.026);
  float innerRing = ringLine(r, 0.36, 0.022);

  // Compass tick marks around outer bezel
  float tickFreq = 12.0 + floor(uTierRank) * 6.0;
  float tickWave = pow(max(0.0, cos(ang * tickFreq)), 14.0);
  float ticks = tickWave * smoothstep(0.76, 0.80, r) * smoothstep(0.95, 0.90, r);

  // Sacred geometry hexagram / starburst filigree scaled by tier
  float polyA = abs(cos(ang * 3.0 + uTime * 0.35));
  float hexStar = ringLine(r * (0.74 + 0.26 * polyA), 0.58, 0.032) * smoothstep(0.26, 0.34, r) * smoothstep(0.88, 0.80, r);

  float polyB = abs(cos(ang * (4.0 + floor(uTierRank) * 2.0) - uTime * 0.55));
  float ornateStar = ringLine(r * (0.78 + 0.22 * polyB), 0.74, 0.026) * smoothstep(0.45, 0.54, r) * smoothstep(0.92, 0.85, r);
  float ornateWeight = smoothstep(0.5, 2.5, uTierRank);

  // Expanding radial pulse wave
  float wavePos = fract(uTime * 0.55 + uPhase * 0.17);
  float pulseWave = ringLine(r, 0.22 + wavePos * 0.72, 0.045) * (1.0 - wavePos) * (0.55 + 0.15 * uTierRank);

  float lineMask = clamp(outerRing + midRing * 0.85 + innerRing * 0.75 + ticks * 0.9 + hexStar * 0.92 + ornateStar * ornateWeight * 0.85 + pulseWave, 0.0, 1.0);

  float accentMix = clamp(ticks * 0.65 + pulseWave * 0.75 + ornateStar * ornateWeight * 0.55, 0.0, 1.0);
  vec3 lineColor = mix(uPrimaryHdr, uSecondaryHdr, accentMix);

  vec3 col = mix(uCoreColor, lineColor, lineMask);
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float edgeFade = 1.0 - smoothstep(0.94, 1.0, r);
  float alpha = clamp((bed + lineMask * 0.88) * edgeFade * uOpacity, 0.0, 0.92);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// Shared Geometry Assets & Pooled Beam Slot Structures
// ============================================================================

interface TierSharedGeos {
  readonly pedestalCollar: THREE.BufferGeometry;
  readonly cradleProngs: THREE.BufferGeometry;
  readonly crownProngs: THREE.BufferGeometry;
  readonly haloRing: THREE.BufferGeometry | null;
}

interface BeamSlot {
  readonly group: THREE.Group;
  readonly pedestalCollar: THREE.Mesh;
  readonly cradleProngs: THREE.Mesh;
  readonly crownGroup: THREE.Group;
  readonly crownProngs: THREE.Mesh;
  readonly crownTrimRing: THREE.Mesh;
  readonly crownTrimMat: THREE.MeshBasicMaterial;
  readonly beamShaft: THREE.Mesh;
  readonly beamMat: THREE.ShaderMaterial;
  readonly sigilDisc: THREE.Mesh;
  readonly sigilMat: THREE.ShaderMaterial;
  readonly haloGroup: THREE.Group;
  readonly haloRing: THREE.Mesh;
  readonly haloInnerTrim: THREE.Mesh;
  readonly haloInnerTrimMat: THREE.MeshBasicMaterial;
  readonly haloPips: THREE.Mesh;
  readonly haloPipsMat: THREE.MeshBasicMaterial;
  readonly motes: readonly THREE.Mesh[];
  readonly motePrimaryMat: THREE.MeshBasicMaterial;
  readonly moteSecondaryMat: THREE.MeshBasicMaterial;
  dropId: number;
  tier: LootBeamTier;
  category: LootCategory;
}

function createBeamShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: BEAM_SHAFT_VERT,
    fragmentShader: BEAM_SHAFT_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.09, 0.05, 0.18) },
      uPrimaryHdr: { value: new THREE.Color(1.24, 0.56, 1.76) },
      uSecondaryHdr: { value: new THREE.Color(0.54, 1.56, 1.72) },
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uOpacity: { value: 0.84 },
      uTierRank: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createSigilShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SIGIL_VERT,
    fragmentShader: SIGIL_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.09, 0.05, 0.18) },
      uPrimaryHdr: { value: new THREE.Color(1.24, 0.56, 1.76) },
      uSecondaryHdr: { value: new THREE.Color(0.54, 1.56, 1.72) },
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uOpacity: { value: 0.82 },
      uTierRank: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createHdrBasicMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// LootBeamView (Zero-Allocation Pooled 3D Loot Beacon Renderer)
// ============================================================================

export class LootBeamView {
  readonly root: THREE.Group;

  private readonly maxBeams: number;
  private readonly maxDistance: number;
  private readonly maxDistanceSq: number;

  // Shared geometries & base material
  private readonly sculptedOpaqueMat: THREE.MeshBasicMaterial;
  private readonly tierGeos: Record<LootBeamTier, TierSharedGeos>;
  private readonly crownTrimGeo: THREE.BufferGeometry;
  private readonly beamShaftGeo: THREE.BufferGeometry;
  private readonly sigilDiscGeo: THREE.BufferGeometry;
  private readonly haloInnerTrimGeo: THREE.BufferGeometry;
  private readonly haloPipsGeo: THREE.BufferGeometry;
  private readonly crystalMoteGeo: THREE.BufferGeometry;

  // Pre-allocated pooled slots
  private readonly slots: BeamSlot[];

  // Pre-allocated zero-GC scratch arrays for update()
  private readonly candDropIdx: Int32Array;
  private readonly candDropId: Int32Array;
  private readonly candTierRank: Uint8Array;
  private readonly candScore: Float64Array;
  private readonly candX: Float64Array;
  private readonly candY: Float64Array;
  private readonly candZ: Float64Array;
  private readonly candDist: Float64Array;
  private readonly candAge: Float64Array;
  private readonly candAssigned: Uint8Array;
  private readonly slotUsed: Uint8Array;

  private _activeCount = 0;
  private _visibleCount = 0;
  private elapsedTime = 0;
  private disposed = false;

  constructor(scene?: THREE.Scene, opts?: LootBeamViewOptions) {
    this.root = new THREE.Group();
    this.root.name = 'LootBeamView';
    this.maxBeams = Math.max(1, Math.floor(opts?.maxBeams ?? 24));
    this.maxDistance = Math.max(1, opts?.maxDistance ?? 42);
    this.maxDistanceSq = this.maxDistance * this.maxDistance;

    // Shared opaque vertex-colored material for carved dark-stone pedestals, prongs, and dark-core halos
    this.sculptedOpaqueMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      blending: THREE.NormalBlending,
    });

    // Pre-build sculpted per-tier geometries (zero runtime geometry creation)
    const buildTierSet = (tier: LootBeamTier): TierSharedGeos => {
      const spec = LOOT_BEAM_SPECS[tier];
      return {
        pedestalCollar: buildPedestalCollarGeo(spec.pedestalBase, spec.pedestalRim),
        cradleProngs: buildCradleProngsGeo(spec.pedestalBase, spec.pedestalRim),
        crownProngs: buildCrownProngsGeo(spec.pedestalBase, spec.pedestalRim),
        haloRing: spec.hasOuterHalo
          ? buildChamferedRingGeo(1.0, 0.052, 0.036, 32, 6, spec.pedestalBase, spec.pedestalRim, 1.35)
          : null,
      };
    };

    this.tierGeos = {
      rare: buildTierSet('rare'),
      epic: buildTierSet('epic'),
      legendary: buildTierSet('legendary'),
      mythic: buildTierSet('mythic'),
    };

    // Shared geometries across all slots
    this.crownTrimGeo = buildChamferedRingGeo(0.415, 0.022, 0.018, 12, 6, [0.76, 0.76, 0.76], [0.96, 0.96, 0.96], 1.0);
    this.beamShaftGeo = buildTaperedPrismShaftGeo();
    this.sigilDiscGeo = buildSigilDiscGeo(32);
    this.haloInnerTrimGeo = buildChamferedRingGeo(0.89, 0.018, 0.018, 32, 5, [0.78, 0.78, 0.78], [0.98, 0.98, 0.98], 1.0);
    this.haloPipsGeo = buildHaloCardinalPipsGeo();
    this.crystalMoteGeo = buildCrystalMoteGeo();

    // Pre-allocate pooled beam slots
    this.slots = [];
    for (let i = 0; i < this.maxBeams; i++) {
      const slot = this.createSlot(i);
      this.slots.push(slot);
      this.root.add(slot.group);
    }

    // Pre-allocate zero-GC scratch tables
    this.candDropIdx = new Int32Array(this.maxBeams);
    this.candDropId = new Int32Array(this.maxBeams);
    this.candTierRank = new Uint8Array(this.maxBeams);
    this.candScore = new Float64Array(this.maxBeams);
    this.candX = new Float64Array(this.maxBeams);
    this.candY = new Float64Array(this.maxBeams);
    this.candZ = new Float64Array(this.maxBeams);
    this.candDist = new Float64Array(this.maxBeams);
    this.candAge = new Float64Array(this.maxBeams);
    this.candAssigned = new Uint8Array(this.maxBeams);
    this.slotUsed = new Uint8Array(this.maxBeams);

    if (scene) scene.add(this.root);
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  private createSlot(index: number): BeamSlot {
    const group = new THREE.Group();
    group.name = `lootBeamSlot_${index}`;
    group.visible = false;

    const initialGeo = this.tierGeos.rare;

    // 1. Grounded sculpted pedestal collar + cradle prongs
    const pedestalCollar = new THREE.Mesh(initialGeo.pedestalCollar, this.sculptedOpaqueMat);
    pedestalCollar.name = `lootPedestalCollar_${index}`;
    pedestalCollar.frustumCulled = false;
    group.add(pedestalCollar);

    const cradleProngs = new THREE.Mesh(initialGeo.cradleProngs, this.sculptedOpaqueMat);
    cradleProngs.name = `lootCradleProngs_${index}`;
    cradleProngs.frustumCulled = false;
    group.add(cradleProngs);

    // Elevated crown prongs & faceted outer trim ring (gear / relic / wings / trophy / legendary / mythic)
    const crownGroup = new THREE.Group();
    crownGroup.name = `lootCrownGroup_${index}`;
    const crownProngs = new THREE.Mesh(initialGeo.crownProngs, this.sculptedOpaqueMat);
    crownProngs.name = `lootCrownProngs_${index}`;
    crownProngs.frustumCulled = false;
    crownGroup.add(crownProngs);

    const crownTrimMat = createHdrBasicMaterial();
    const crownTrimRing = new THREE.Mesh(this.crownTrimGeo, crownTrimMat);
    crownTrimRing.name = `lootCrownTrim_${index}`;
    crownTrimRing.position.y = 0.044;
    crownTrimRing.frustumCulled = false;
    crownGroup.add(crownTrimRing);
    group.add(crownGroup);

    // 2. Sculpted 3D tapered prism loot shaft
    const beamMat = createBeamShaderMaterial();
    const beamShaft = new THREE.Mesh(this.beamShaftGeo, beamMat);
    beamShaft.name = `lootBeamShaft_${index}`;
    beamShaft.position.y = 0.045;
    beamShaft.frustumCulled = false;
    beamShaft.renderOrder = 6;
    group.add(beamShaft);

    // 3a. Spinning ground astrolabe sigil ring
    const sigilMat = createSigilShaderMaterial();
    const sigilDisc = new THREE.Mesh(this.sigilDiscGeo, sigilMat);
    sigilDisc.name = `lootSigilRing_${index}`;
    sigilDisc.position.y = 0.022;
    sigilDisc.frustumCulled = false;
    sigilDisc.renderOrder = 4;
    group.add(sigilDisc);

    // 3b. Counter-rotating sculpted outer halo (legendary & mythic)
    const haloGroup = new THREE.Group();
    haloGroup.name = `lootOuterHalo_${index}`;
    haloGroup.visible = false;

    const haloRing = new THREE.Mesh(this.tierGeos.legendary.haloRing!, this.sculptedOpaqueMat);
    haloRing.name = `lootHaloRing_${index}`;
    haloRing.frustumCulled = false;
    haloGroup.add(haloRing);

    const haloInnerTrimMat = createHdrBasicMaterial();
    const haloInnerTrim = new THREE.Mesh(this.haloInnerTrimGeo, haloInnerTrimMat);
    haloInnerTrim.name = `lootHaloInnerTrim_${index}`;
    haloInnerTrim.frustumCulled = false;
    haloGroup.add(haloInnerTrim);

    const haloPipsMat = createHdrBasicMaterial();
    const haloPips = new THREE.Mesh(this.haloPipsGeo, haloPipsMat);
    haloPips.name = `lootHaloPips_${index}`;
    haloPips.frustumCulled = false;
    haloGroup.add(haloPips);
    group.add(haloGroup);

    // 4. Pre-allocated 8 rising sculpted 4-sided crystal-shard orbital motes
    const motePrimaryMat = createHdrBasicMaterial();
    const moteSecondaryMat = createHdrBasicMaterial();
    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < MAX_MOTES_PER_SLOT; m++) {
      const mote = new THREE.Mesh(this.crystalMoteGeo, (m & 1) === 0 ? motePrimaryMat : moteSecondaryMat);
      mote.name = `lootMote_${index}_${m}`;
      mote.visible = false;
      mote.frustumCulled = false;
      motes.push(mote);
      group.add(mote);
    }

    const slot: BeamSlot = {
      group,
      pedestalCollar,
      cradleProngs,
      crownGroup,
      crownProngs,
      crownTrimRing,
      crownTrimMat,
      beamShaft,
      beamMat,
      sigilDisc,
      sigilMat,
      haloGroup,
      haloRing,
      haloInnerTrim,
      haloInnerTrimMat,
      haloPips,
      haloPipsMat,
      motes,
      motePrimaryMat,
      moteSecondaryMat,
      dropId: -1,
      tier: 'rare',
      category: 'material',
    };

    this.applySlotStyle(slot, 'rare', 'material');
    return slot;
  }

  private applySlotStyle(slot: BeamSlot, tier: LootBeamTier, category: LootCategory): void {
    const spec = LOOT_BEAM_SPECS[tier];
    const tGeo = this.tierGeos[tier];
    const rank = tierRank(tier);

    slot.tier = tier;
    slot.category = category;

    // Swap shared sculpted geometries (zero allocations)
    slot.pedestalCollar.geometry = tGeo.pedestalCollar;
    slot.cradleProngs.geometry = tGeo.cradleProngs;
    slot.crownProngs.geometry = tGeo.crownProngs;

    const showCrown = hasElevatedCrown(category, tier);
    slot.crownGroup.visible = showCrown;

    // Strictly clamp all HDR colors <= LOOT_BEAM_MAX_HDR (1.8)
    const [pr, pg, pb] = spec.primaryHdr;
    const [sr, sg, sb] = spec.secondaryHdr;
    const [cr, cg, cb] = spec.coreDark;

    setClampedRGB(slot.crownTrimMat.color, pr * 0.88, pg * 0.88, pb * 0.88, LOOT_BEAM_MAX_HDR);
    setClampedRGB(slot.motePrimaryMat.color, pr, pg, pb, LOOT_BEAM_MAX_HDR);
    setClampedRGB(slot.moteSecondaryMat.color, sr, sg, sb, LOOT_BEAM_MAX_HDR);

    setClampedRGB(slot.beamMat.uniforms.uCoreColor.value as THREE.Color, cr, cg, cb, 0.25);
    setClampedRGB(slot.beamMat.uniforms.uPrimaryHdr.value as THREE.Color, pr, pg, pb, LOOT_BEAM_MAX_HDR);
    setClampedRGB(slot.beamMat.uniforms.uSecondaryHdr.value as THREE.Color, sr, sg, sb, LOOT_BEAM_MAX_HDR);
    slot.beamMat.uniforms.uTierRank.value = rank;

    setClampedRGB(slot.sigilMat.uniforms.uCoreColor.value as THREE.Color, cr, cg, cb, 0.25);
    setClampedRGB(slot.sigilMat.uniforms.uPrimaryHdr.value as THREE.Color, pr, pg, pb, LOOT_BEAM_MAX_HDR);
    setClampedRGB(slot.sigilMat.uniforms.uSecondaryHdr.value as THREE.Color, sr, sg, sb, LOOT_BEAM_MAX_HDR);
    slot.sigilMat.uniforms.uTierRank.value = rank;

    slot.haloGroup.visible = spec.hasOuterHalo;
    if (spec.hasOuterHalo && tGeo.haloRing) {
      slot.haloRing.geometry = tGeo.haloRing;
      setClampedRGB(slot.haloInnerTrimMat.color, pr, pg, pb, LOOT_BEAM_MAX_HDR);
      setClampedRGB(slot.haloPipsMat.color, sr, sg, sb, LOOT_BEAM_MAX_HDR);
    }

    // Show exact moteCount shards for this tier
    for (let m = 0; m < MAX_MOTES_PER_SLOT; m++) {
      slot.motes[m].visible = m < spec.moteCount;
    }
  }

  private animateSlot(
    slot: BeamSlot,
    drop: LootDropInput,
    tier: LootBeamTier,
    wx: number,
    wy: number,
    wz: number,
    dist: number,
    age: number,
  ): void {
    const category = classifyLootCategory(drop.k);
    if (slot.tier !== tier || slot.category !== category || slot.dropId !== drop.id) {
      this.applySlotStyle(slot, tier, category);
      slot.dropId = drop.id;
    }

    const spec = LOOT_BEAM_SPECS[tier];
    const rank = tierRank(tier);
    const phase = (drop.id * 1.6180339) % TWO_PI;
    const distFade = 1 - smoothstep(this.maxDistance * 0.82, this.maxDistance, dist);

    slot.group.visible = true;
    slot.group.position.set(wx, wy, wz);

    // Subtle breathing pulse on pedestal crown trim
    const pedestalScale = 0.94 + rank * 0.08 + (category === 'trophy' || category === 'wings' ? 0.06 : 0);
    slot.pedestalCollar.scale.setScalar(pedestalScale);
    slot.cradleProngs.scale.setScalar(pedestalScale);
    if (slot.crownGroup.visible) {
      slot.crownGroup.scale.setScalar(pedestalScale);
      slot.crownGroup.rotation.y = age * 0.22 + phase;
    }

    // 2. Sculpted tapered prism beam shaft animation
    const pulseAmp = 0.06 + rank * 0.02;
    const pulseFreq = 3.1 + rank * 0.45;
    const radialPulse = 1 + pulseAmp * Math.sin(age * pulseFreq + phase);
    const shaftSpin = 0.85 + rank * 0.22;

    slot.beamShaft.scale.set(spec.radius * radialPulse, spec.height, spec.radius * radialPulse);
    slot.beamShaft.rotation.y = -age * shaftSpin + phase;
    slot.beamMat.uniforms.uTime.value = age;
    slot.beamMat.uniforms.uPhase.value = phase;
    slot.beamMat.uniforms.uOpacity.value = (0.76 + rank * 0.05) * distFade;

    // 3a. Spinning ground astrolabe sigil ring
    const ringPulse = 1 + (0.03 + rank * 0.012) * Math.sin(age * 3.4 + phase);
    const sigilSpeed = 0.46 + rank * 0.16;
    slot.sigilDisc.scale.setScalar(spec.ringRadius * ringPulse);
    slot.sigilDisc.rotation.y = age * sigilSpeed + phase * 0.7;
    slot.sigilMat.uniforms.uTime.value = age;
    slot.sigilMat.uniforms.uPhase.value = phase;
    slot.sigilMat.uniforms.uOpacity.value = (0.74 + rank * 0.06) * distFade;

    // 3b. Counter-rotating sculpted outer halo for legendary & mythic drops
    if (spec.hasOuterHalo) {
      const haloScale = spec.ringRadius * (rank >= 3 ? 0.72 : 0.66);
      const haloBob = 0.44 + Math.sin(age * 2.4 + phase) * 0.055;
      slot.haloGroup.position.set(0, haloBob, 0);
      slot.haloGroup.scale.setScalar(haloScale);
      slot.haloGroup.rotation.set(
        0.14 * Math.sin(age * 1.15 + phase),
        -age * (0.68 + rank * 0.10) + phase,
        0.14 * Math.cos(age * 1.15 + phase),
      );
    }

    // 4. Rising helical orbital crystal-shard motes
    const mCount = spec.moteCount;
    const riseSpeed = 0.28 + rank * 0.045;
    const baseOrbit = spec.radius * 1.45;
    const topHeight = spec.height * 0.90;

    for (let m = 0; m < mCount; m++) {
      const mote = slot.motes[m];
      const mPhase = m / mCount;
      const rawU = age * riseSpeed + mPhase + phase * 0.15915494;
      const u = rawU - Math.floor(rawU);

      const env = Math.sin(u * Math.PI);
      const orbitR = baseOrbit * (1.25 - 0.52 * u) + 0.07 * Math.sin(u * Math.PI * 2 + m);
      const theta = u * TWO_PI * 1.65 + mPhase * TWO_PI + phase;
      const my = 0.16 + u * topHeight;

      mote.position.set(Math.cos(theta) * orbitR, my, Math.sin(theta) * orbitR);
      const s = (0.55 + rank * 0.12) * env;
      mote.scale.set(s, s * (1.1 + 0.25 * env), s);
      mote.rotation.set(
        age * 2.1 + m * 1.3,
        theta + age * 1.5,
        age * 1.7 + m * 0.9,
      );
    }
  }

  update(
    dt: number,
    time: number,
    drops: readonly LootDropInput[],
    px: number,
    py: number,
    pz: number,
    alpha?: number,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
    this.elapsedTime = Number.isFinite(time) ? time : this.elapsedTime + safeDt;
    const interp = alpha !== undefined && Number.isFinite(alpha) ? clamp(alpha, 0, 1) : 1;

    // Pass 0: Select up to maxBeams highest-priority eligible drops within maxDistance (zero allocations)
    let candCount = 0;
    let worstIdx = 0;
    let worstScore = -1;

    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      if (!d.active) continue;
      if (d.fly !== undefined && d.fly > 0) continue;

      const tier = d.rarity !== undefined
        ? lootBeamTierForRarity(d.rarity)
        : lootBeamTierForItemKey(d.k);
      if (tier === null) continue;

      const dpx = d.px !== undefined ? d.px : d.x;
      const dpy = d.py !== undefined ? d.py : d.y;
      const dpz = d.pz !== undefined ? d.pz : d.z;
      const wx = dpx + (d.x - dpx) * interp;
      const wy = dpy + (d.y - dpy) * interp;
      const wz = dpz + (d.z - dpz) * interp;

      const dx = wx - px;
      const dy = wy - py;
      const dz = wz - pz;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > this.maxDistanceSq) continue;

      const rank = tierRank(tier);
      // Lower score wins: higher rarity tier always takes priority over lower tier, then nearest distance
      const score = (3 - rank) * 1e6 + distSq;
      const age = d.age !== undefined && Number.isFinite(d.age) ? d.age : this.elapsedTime;

      if (candCount < this.maxBeams) {
        const idx = candCount++;
        this.candDropIdx[idx] = i;
        this.candDropId[idx] = d.id;
        this.candTierRank[idx] = rank;
        this.candScore[idx] = score;
        this.candX[idx] = wx;
        this.candY[idx] = wy;
        this.candZ[idx] = wz;
        this.candDist[idx] = Math.sqrt(distSq);
        this.candAge[idx] = age;
        if (score > worstScore) {
          worstScore = score;
          worstIdx = idx;
        }
      } else if (score < worstScore) {
        this.candDropIdx[worstIdx] = i;
        this.candDropId[worstIdx] = d.id;
        this.candTierRank[worstIdx] = rank;
        this.candScore[worstIdx] = score;
        this.candX[worstIdx] = wx;
        this.candY[worstIdx] = wy;
        this.candZ[worstIdx] = wz;
        this.candDist[worstIdx] = Math.sqrt(distSq);
        this.candAge[worstIdx] = age;

        // Recompute new worst slot across fixed small pool
        worstScore = this.candScore[0];
        worstIdx = 0;
        for (let k = 1; k < this.maxBeams; k++) {
          if (this.candScore[k] > worstScore) {
            worstScore = this.candScore[k];
            worstIdx = k;
          }
        }
      }
    }

    // Pass 1: Keep existing slot bindings stable by drop.id
    this.slotUsed.fill(0);
    this.candAssigned.fill(0);

    for (let c = 0; c < candCount; c++) {
      const id = this.candDropId[c];
      for (let s = 0; s < this.maxBeams; s++) {
        if (this.slotUsed[s] !== 0) continue;
        if (this.slots[s].dropId === id) {
          this.slotUsed[s] = 1;
          this.candAssigned[c] = 1;
          this.animateSlot(
            this.slots[s],
            drops[this.candDropIdx[c]],
            tierForRank(this.candTierRank[c]),
            this.candX[c],
            this.candY[c],
            this.candZ[c],
            this.candDist[c],
            this.candAge[c],
          );
          break;
        }
      }
    }

    // Pass 2: Assign remaining candidates to free slots
    let nextFree = 0;
    for (let c = 0; c < candCount; c++) {
      if (this.candAssigned[c] !== 0) continue;
      while (nextFree < this.maxBeams && this.slotUsed[nextFree] !== 0) nextFree++;
      if (nextFree >= this.maxBeams) break;
      this.slotUsed[nextFree] = 1;
      this.candAssigned[c] = 1;
      this.animateSlot(
        this.slots[nextFree],
        drops[this.candDropIdx[c]],
        tierForRank(this.candTierRank[c]),
        this.candX[c],
        this.candY[c],
        this.candZ[c],
        this.candDist[c],
        this.candAge[c],
      );
      nextFree++;
    }

    // Pass 3: Hide all unused slots
    for (let s = 0; s < this.maxBeams; s++) {
      if (this.slotUsed[s] === 0) {
        const slot = this.slots[s];
        slot.group.visible = false;
        slot.dropId = -1;
      }
    }

    this._activeCount = candCount;
    this._visibleCount = candCount;
  }

  clear(): void {
    for (let s = 0; s < this.slots.length; s++) {
      const slot = this.slots[s];
      slot.group.visible = false;
      slot.dropId = -1;
    }
    this._activeCount = 0;
    this._visibleCount = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();

    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }

    for (let s = 0; s < this.slots.length; s++) {
      const slot = this.slots[s];
      slot.crownTrimMat.dispose();
      slot.beamMat.dispose();
      slot.sigilMat.dispose();
      slot.haloInnerTrimMat.dispose();
      slot.haloPipsMat.dispose();
      slot.motePrimaryMat.dispose();
      slot.moteSecondaryMat.dispose();
    }

    for (let t = 0; t < LOOT_BEAM_TIERS.length; t++) {
      const tg = this.tierGeos[LOOT_BEAM_TIERS[t]];
      tg.pedestalCollar.dispose();
      tg.cradleProngs.dispose();
      tg.crownProngs.dispose();
      if (tg.haloRing) tg.haloRing.dispose();
    }

    this.crownTrimGeo.dispose();
    this.beamShaftGeo.dispose();
    this.sigilDiscGeo.dispose();
    this.haloInnerTrimGeo.dispose();
    this.haloPipsGeo.dispose();
    this.crystalMoteGeo.dispose();
    this.sculptedOpaqueMat.dispose();

    this.root.clear();
  }
}
