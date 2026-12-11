// Sculpted 3D Exposed Ore Vein Outcrops (`OreVeinView`):
// Renders high-craft, face-aligned 3D mineral outcrops across 3 bespoke families (11 ore kinds):
//   1. Metallic Seams (`coal_ore`, `iron_ore`, `gold_ore`):
//      - Fractured dark host-rock seam bed seated flush against the exposed block face,
//        studded with 5 asymmetric faceted metallic ore nuggets & angular seam ridges
//        (glossy jet-obsidian anthracite, hammered raw steel-iron with warm rust glint,
//        and rich hammered bullion gold with drifting golden glint motes).
//   2. Crystalline Veins (`mana_ore`, `lumenite_ore`, `aetherium_ore`, `prismite_ore`):
//      - Carved dark recessed mineral collar base bursting with 5 angled 6-sided faceted
//        crystal spires, translucent NormalBlending Fresnel shimmer mantle (<= 1.8 HDR),
//        and 2 drifting cavern sparkle motes rising along the outward face normal.
//   3. Abyssal / Volcanic Geodes (`cindrite_ore`, `umbrite_ore`, `noctrium_ore`, `eclipsium_ore`):
//      - Jagged cracked charcoal-obsidian fissure crust plates framing a pulsing recessed
//        NormalBlending GLSL fissure seam core (<= 1.8 HDR), cradling 4 sharp curved
//        mineral claw-shards with obsidian roots and glowing tips, plus 2 drifting ember motes.
//
// Craft & performance invariants:
//   - Zero raw cube primitives (100% lofted, curved, faceted & vertex-shaded geometry).
//   - NormalBlending only on every material; strictly clamped HDR <= 1.8 (`ORE_VEIN_MAX_HDR`).
//   - Every mesh has >= 12 vertices with valid finite positions & normals.
//   - Zero per-frame heap allocations inside `update()` via typed scan buffers & pooled slots.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types, Constants & Themes
// ============================================================================

export type OreFamily = 'metallic' | 'crystalline' | 'geode';
export type OreFace = '+Y' | '+X' | '-X' | '+Z' | '-Z';

export type OreKind =
  | 'coal_ore'
  | 'iron_ore'
  | 'gold_ore'
  | 'mana_ore'
  | 'lumenite_ore'
  | 'aetherium_ore'
  | 'prismite_ore'
  | 'cindrite_ore'
  | 'umbrite_ore'
  | 'noctrium_ore'
  | 'eclipsium_ore';

export const ORE_VEIN_MAX_HDR = 1.8;

export const ORE_KEYS: readonly OreKind[] = [
  'coal_ore',
  'iron_ore',
  'gold_ore',
  'mana_ore',
  'lumenite_ore',
  'aetherium_ore',
  'prismite_ore',
  'cindrite_ore',
  'umbrite_ore',
  'noctrium_ore',
  'eclipsium_ore',
] as const;

export const ORE_BLOCK_IDS: Readonly<Record<OreKind, number>> = {
  coal_ore: B.coal_ore,
  iron_ore: B.iron_ore,
  gold_ore: B.gold_ore,
  mana_ore: B.mana_ore,
  lumenite_ore: B.lumenite_ore,
  aetherium_ore: B.aetherium_ore,
  prismite_ore: B.prismite_ore,
  cindrite_ore: B.cindrite_ore,
  umbrite_ore: B.umbrite_ore,
  noctrium_ore: B.noctrium_ore,
  eclipsium_ore: B.eclipsium_ore,
};

export interface OreWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface DetectedOreVein {
  key: string;         // `${kind}:${x},${y},${z}:${face}`
  kind: OreKind;
  family: OreFamily;
  face: OreFace;
  x: number;
  y: number;
  z: number;
  fx: number;          // exact face-center world X
  fy: number;          // exact face-center world Y
  fz: number;          // exact face-center world Z
  nx: number;          // outward face normal X (-1, 0, or 1)
  ny: number;          // outward face normal Y (0 or 1)
  nz: number;          // outward face normal Z (-1, 0, or 1)
}

export interface OreTheme {
  readonly kind: OreKind;
  readonly family: OreFamily;
  readonly label: string;
  readonly rockBase: readonly [number, number, number];
  readonly rockRim: readonly [number, number, number];
  readonly mineralBase: readonly [number, number, number];
  readonly mineralRim: readonly [number, number, number];
  readonly glowHdr: readonly [number, number, number]; // strictly <= 1.8
  readonly hasSparkle: boolean;
}

export const ORE_THEMES: Readonly<Record<OreKind, OreTheme>> = {
  // Family 1: Metallic Seams
  coal_ore: {
    kind: 'coal_ore',
    family: 'metallic',
    label: 'Anthracite Coal Seam',
    rockBase: [0.052, 0.055, 0.064],
    rockRim: [0.13, 0.14, 0.16],
    mineralBase: [0.012, 0.014, 0.019],
    mineralRim: [0.19, 0.22, 0.28],
    glowHdr: [0.24, 0.27, 0.34],
    hasSparkle: false,
  },
  iron_ore: {
    kind: 'iron_ore',
    family: 'metallic',
    label: 'Raw Steel-Iron Seam',
    rockBase: [0.055, 0.054, 0.062],
    rockRim: [0.14, 0.14, 0.15],
    mineralBase: [0.30, 0.33, 0.37],
    mineralRim: [0.70, 0.76, 0.84],
    glowHdr: [0.74, 0.80, 0.88],
    hasSparkle: false,
  },
  gold_ore: {
    kind: 'gold_ore',
    family: 'metallic',
    label: 'Bullion Gold Seam',
    rockBase: [0.052, 0.050, 0.058],
    rockRim: [0.14, 0.13, 0.13],
    mineralBase: [0.64, 0.44, 0.09],
    mineralRim: [1.0, 0.88, 0.34],
    glowHdr: [1.66, 1.32, 0.38],
    hasSparkle: true,
  },

  // Family 2: Crystalline Veins
  mana_ore: {
    kind: 'mana_ore',
    family: 'crystalline',
    label: 'Sapphire Mana Geode',
    rockBase: [0.038, 0.044, 0.068],
    rockRim: [0.11, 0.14, 0.22],
    mineralBase: [0.06, 0.16, 0.46],
    mineralRim: [0.34, 0.68, 1.0],
    glowHdr: [0.38, 0.92, 1.76],
    hasSparkle: true,
  },
  lumenite_ore: {
    kind: 'lumenite_ore',
    family: 'crystalline',
    label: 'Viridian Hīrak Vein',
    rockBase: [0.036, 0.050, 0.056],
    rockRim: [0.10, 0.16, 0.18],
    mineralBase: [0.04, 0.30, 0.28],
    mineralRim: [0.30, 0.98, 0.88],
    glowHdr: [0.30, 1.68, 1.56],
    hasSparkle: true,
  },
  aetherium_ore: {
    kind: 'aetherium_ore',
    family: 'crystalline',
    label: 'Celestial Ākās Vein',
    rockBase: [0.044, 0.052, 0.072],
    rockRim: [0.15, 0.18, 0.26],
    mineralBase: [0.16, 0.34, 0.62],
    mineralRim: [0.76, 0.94, 1.0],
    glowHdr: [0.80, 1.48, 1.76],
    hasSparkle: true,
  },
  prismite_ore: {
    kind: 'prismite_ore',
    family: 'crystalline',
    label: 'Iridescent Patik Vein',
    rockBase: [0.048, 0.042, 0.066],
    rockRim: [0.16, 0.14, 0.22],
    mineralBase: [0.38, 0.20, 0.46],
    mineralRim: [0.98, 0.72, 0.94],
    glowHdr: [1.58, 0.94, 1.74],
    hasSparkle: true,
  },

  // Family 3: Abyssal / Volcanic Geodes
  cindrite_ore: {
    kind: 'cindrite_ore',
    family: 'geode',
    label: 'Volcanic Jalit Fissure',
    rockBase: [0.058, 0.042, 0.040],
    rockRim: [0.22, 0.13, 0.09],
    mineralBase: [0.46, 0.10, 0.03],
    mineralRim: [1.0, 0.56, 0.16],
    glowHdr: [1.78, 0.72, 0.16],
    hasSparkle: true,
  },
  umbrite_ore: {
    kind: 'umbrite_ore',
    family: 'geode',
    label: 'Abyssal Antar Geode',
    rockBase: [0.048, 0.038, 0.068],
    rockRim: [0.19, 0.12, 0.28],
    mineralBase: [0.26, 0.07, 0.42],
    mineralRim: [0.86, 0.40, 1.0],
    glowHdr: [1.48, 0.44, 1.78],
    hasSparkle: true,
  },
  noctrium_ore: {
    kind: 'noctrium_ore',
    family: 'geode',
    label: 'Bioluminescent Tala Geode',
    rockBase: [0.036, 0.052, 0.062],
    rockRim: [0.12, 0.22, 0.25],
    mineralBase: [0.04, 0.26, 0.26],
    mineralRim: [0.24, 0.94, 0.86],
    glowHdr: [0.24, 1.66, 1.54],
    hasSparkle: true,
  },
  eclipsium_ore: {
    kind: 'eclipsium_ore',
    family: 'geode',
    label: 'Eclipse Gahan Fissure',
    rockBase: [0.020, 0.015, 0.024],
    rockRim: [0.13, 0.055, 0.085],
    mineralBase: [0.42, 0.04, 0.11],
    mineralRim: [1.0, 0.19, 0.34],
    glowHdr: [1.76, 0.22, 0.44],
    hasSparkle: true,
  },
};

const TAU = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const FAM_COUNT = 3;
const KIND_COUNT = ORE_KEYS.length; // 11

const KIND_TO_INDEX: Readonly<Record<OreKind, number>> = {
  coal_ore: 0,
  iron_ore: 1,
  gold_ore: 2,
  mana_ore: 3,
  lumenite_ore: 4,
  aetherium_ore: 5,
  prismite_ore: 6,
  cindrite_ore: 7,
  umbrite_ore: 8,
  noctrium_ore: 9,
  eclipsium_ore: 10,
};

const FAMILY_TO_INDEX: Readonly<Record<OreFamily, number>> = {
  metallic: 0,
  crystalline: 1,
  geode: 2,
};

// Deterministic face priority order: +Y, +Z, -Z, +X, -X
const FACE_NAMES: readonly OreFace[] = ['+Y', '+Z', '-Z', '+X', '-X'] as const;
const FACE_NX = new Int8Array([0, 0, 0, 1, -1]);
const FACE_NY = new Int8Array([1, 0, 0, 0, 0]);
const FACE_NZ = new Int8Array([0, 1, -1, 0, 0]);
const FACE_ROT_X = new Float32Array([0, HALF_PI, -HALF_PI, 0, 0]);
const FACE_ROT_Z = new Float32Array([0, 0, 0, -HALF_PI, HALF_PI]);

const FACE_TO_INDEX: Readonly<Record<OreFace, number>> = {
  '+Y': 0,
  '+Z': 1,
  '-Z': 2,
  '+X': 3,
  '-X': 4,
};

const KIND_FAM_IDX = new Uint8Array(KIND_COUNT);
const BLOCK_ID_TO_KIND_IDX = new Int8Array(256);
BLOCK_ID_TO_KIND_IDX.fill(-1);
const BLOCK_ID_TO_KIND: (OreKind | null)[] = new Array<OreKind | null>(256).fill(null);

for (let i = 0; i < KIND_COUNT; i++) {
  const k = ORE_KEYS[i];
  const bid = ORE_BLOCK_IDS[k];
  KIND_FAM_IDX[i] = FAMILY_TO_INDEX[ORE_THEMES[k].family];
  if (bid > 0 && bid < 256) {
    BLOCK_ID_TO_KIND_IDX[bid] = i;
    BLOCK_ID_TO_KIND[bid] = k;
  }
}

// ============================================================================
// 2. Deterministic Ore Classification, Exposed-Face Selection & Scanner
// ============================================================================

export function oreKindFromBlockId(blockId: number): OreKind | null {
  if (!Number.isInteger(blockId) || blockId <= 0 || blockId >= 256) return null;
  return BLOCK_ID_TO_KIND[blockId];
}

export function oreFamilyOf(kind: OreKind): OreFamily {
  return ORE_THEMES[kind].family;
}

/**
 * Checks all 5 faces (+Y, +Z, -Z, +X, -X) for an adjacent air block (0).
 * Returns the exposed face index best aligned toward (px, py, pz) using exact
 * dot-product comparison, breaking ties deterministically in order +Y, +Z, -Z, +X, -X.
 * Returns -1 if no face borders air (buried ore block).
 */
function selectBestExposedFace(
  world: OreWorldReader,
  bx: number,
  by: number,
  bz: number,
  px: number,
  py: number,
  pz: number,
): number {
  const vx = px - (bx + 0.5);
  const vy = py - (by + 0.5);
  const vz = pz - (bz + 0.5);

  let bestFace = -1;
  let bestDot = -Infinity;

  // 0: +Y (0, 1, 0)
  if (world.getBlock(bx, by + 1, bz) === 0) {
    bestFace = 0;
    bestDot = vy;
  }
  // 1: +Z (0, 0, 1)
  if (world.getBlock(bx, by, bz + 1) === 0) {
    if (vz > bestDot) {
      bestFace = 1;
      bestDot = vz;
    }
  }
  // 2: -Z (0, 0, -1)
  if (world.getBlock(bx, by, bz - 1) === 0) {
    const d = -vz;
    if (d > bestDot) {
      bestFace = 2;
      bestDot = d;
    }
  }
  // 3: +X (1, 0, 0)
  if (world.getBlock(bx + 1, by, bz) === 0) {
    if (vx > bestDot) {
      bestFace = 3;
      bestDot = vx;
    }
  }
  // 4: -X (-1, 0, 0)
  if (world.getBlock(bx - 1, by, bz) === 0) {
    const d = -vx;
    if (d > bestDot) {
      bestFace = 4;
    }
  }

  return bestFace;
}

function phaseFromCoord(x: number, y: number, z: number, salt: number): number {
  return hash01(x, y, z, salt) * TAU;
}

export function scanNearbyOreVeins(
  world: OreWorldReader,
  px: number,
  py: number,
  pz: number,
  maxItems = 64,
  scanR = 18,
  scanY = 10,
): DetectedOreVein[] {
  const limit = Math.max(0, Math.floor(maxItems));
  if (limit === 0) return [];
  const r = Math.max(0, Math.floor(scanR));
  const ry = Math.max(0, Math.floor(scanY));
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const z0 = Math.floor(pz);

  const found: { vein: DetectedOreVein; distSq: number }[] = [];

  for (let dy = -ry; dy <= ry; dy++) {
    const by = y0 + dy;
    for (let dz = -r; dz <= r; dz++) {
      const bz = z0 + dz;
      for (let dx = -r; dx <= r; dx++) {
        const bx = x0 + dx;
        const id = world.getBlock(bx, by, bz);
        if (id <= 0 || id >= 256) continue;
        const kIdx = BLOCK_ID_TO_KIND_IDX[id];
        if (kIdx < 0) continue;

        const faceIdx = selectBestExposedFace(world, bx, by, bz, px, py, pz);
        if (faceIdx < 0) continue;

        const kind = ORE_KEYS[kIdx];
        const face = FACE_NAMES[faceIdx];
        const nx = FACE_NX[faceIdx];
        const ny = FACE_NY[faceIdx];
        const nz = FACE_NZ[faceIdx];
        const fx = bx + 0.5 + nx * 0.5;
        const fy = by + 0.5 + ny * 0.5;
        const fz = bz + 0.5 + nz * 0.5;
        const ddx = fx - px;
        const ddy = fy - py;
        const ddz = fz - pz;
        const distSq = ddx * ddx + ddy * ddy + ddz * ddz;

        found.push({
          distSq,
          vein: {
            key: `${kind}:${bx},${by},${bz}:${face}`,
            kind,
            family: ORE_THEMES[kind].family,
            face,
            x: bx,
            y: by,
            z: bz,
            fx,
            fy,
            fz,
            nx,
            ny,
            nz,
          },
        });
      }
    }
  }

  found.sort((a, b) => {
    if (a.distSq !== b.distSq) return a.distSq - b.distSq;
    if (a.vein.y !== b.vein.y) return a.vein.y - b.vein.y;
    if (a.vein.z !== b.vein.z) return a.vein.z - b.vein.z;
    return a.vein.x - b.vein.x;
  });

  const outLen = Math.min(limit, found.length);
  const out = new Array<DetectedOreVein>(outLen);
  for (let i = 0; i < outLen; i++) {
    out[i] = found[i].vein;
  }
  return out;
}

// ============================================================================
// 3. Sculpted Geometry & Vertex-Shading Helpers (Zero Raw Cubes, Clamped HDR)
// ============================================================================

const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();

function transformGeo(
  geo: THREE.BufferGeometry,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.BufferGeometry {
  _tmpPos.set(tx, ty, tz);
  _tmpEuler.set(rx, ry, rz, 'XYZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpScale.set(sx, sy, sz);
  _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
  geo.applyMatrix4(_tmpMat4);
  return geo;
}

function clampGeoColors(geo: THREE.BufferGeometry, maxVal: number): THREE.BufferGeometry {
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  const arr = col.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    arr[i] = clamp(arr[i], 0, maxVal);
  }
  col.needsUpdate = true;
  return geo;
}

function bakeVerticalGradientGeo(
  geo: THREE.BufferGeometry,
  botRgb: RGB,
  midRgb: RGB,
  topRgb: RGB,
  opts: {
    rimRgb?: RGB;
    rimStrength?: number;
    specStrength?: number;
    aoStrength?: number;
    maxVal?: number;
  } = {},
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 0;

  const rimRgb = opts.rimRgb ?? topRgb;
  const rimStrength = opts.rimStrength ?? 0.34;
  const specStrength = opts.specStrength ?? 0.24;
  const aoStrength = opts.aoStrength ?? 0.22;
  const maxVal = Math.min(ORE_VEIN_MAX_HDR, opts.maxVal ?? 1.42);

  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.51;
  const hx = lx * 0.65;
  const hy = (ly + 0.35) * 0.65;
  const hz = (lz + 0.85) * 0.65;
  const hLen = Math.hypot(hx, hy, hz) || 1;
  const hnx = hx / hLen;
  const hny = hy / hLen;
  const hnz = hz / hLen;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    let br: number;
    let bg: number;
    let bb: number;
    if (yNorm < 0.52) {
      const t = smoothstep(0, 0.52, yNorm);
      br = lerp(botRgb[0], midRgb[0], t);
      bg = lerp(botRgb[1], midRgb[1], t);
      bb = lerp(botRgb[2], midRgb[2], t);
    } else {
      const t = smoothstep(0.52, 1.0, yNorm);
      br = lerp(midRgb[0], topRgb[0], t);
      bg = lerp(midRgb[1], topRgb[1], t);
      bb = lerp(midRgb[2], topRgb[2], t);
    }

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.46 + 0.60 * smoothstep(-0.55, 0.88, ndl);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 11) * specStrength;
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.8) * rimStrength * (0.35 + 0.65 * yNorm);

    const lit = diffuse * ao;
    col[i * 3] = clamp(br * lit + rimRgb[0] * rimAmt + spec * (0.4 + br), 0, maxVal);
    col[i * 3 + 1] = clamp(bg * lit + rimRgb[1] * rimAmt + spec * (0.4 + bg), 0, maxVal);
    col[i * 3 + 2] = clamp(bb * lit + rimRgb[2] * rimAmt + spec * (0.4 + bb), 0, maxVal);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function mergeSculptedGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p.attributes.normal) p.computeVertexNormals();
    totalVerts += p.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);

  let off = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const pAttr = p.attributes.position as THREE.BufferAttribute;
    const nAttr = p.attributes.normal as THREE.BufferAttribute;
    const cAttr = p.attributes.color as THREE.BufferAttribute | undefined;
    const cnt = pAttr.count;

    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (cAttr) {
      col.set(cAttr.array as Float32Array, off * 3);
    } else {
      for (let v = 0; v < cnt; v++) {
        col[(off + v) * 3] = 1;
        col[(off + v) * 3 + 1] = 1;
        col[(off + v) * 3 + 2] = 1;
      }
    }
    off += cnt;
    p.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

/** Faceted diamond-octahedron sparkle/ember mote (24 verts >= 12, vertex colors <= 1.0). */
function buildMoteOctaGeo(radius: number): THREE.BufferGeometry {
  const raw = new THREE.OctahedronGeometry(radius, 0);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, pos.getY(i) * 1.45);
  }
  geo.computeVertexNormals();
  bakeVerticalGradientGeo(geo, [0.58, 0.58, 0.62], [0.88, 0.88, 0.92], [1.0, 1.0, 1.0], {
    rimStrength: 0.22,
    specStrength: 0.14,
    aoStrength: 0.08,
    maxVal: 1.0,
  });
  return clampGeoColors(geo, 1.0);
}

/** Sculpted asymmetric faceted metallic ore nugget built from displaced IcosahedronGeometry. */
function buildSculptedNuggetGeo(
  radius: number,
  sx: number,
  sy: number,
  sz: number,
  seed: number,
  base: RGB,
  rim: RGB,
  metallicSpec: number,
): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(radius, 0);
  const pos = raw.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Deterministic crisp angular facet sculpt (no smooth balls)
    const ang = Math.atan2(z, x);
    const facet = 0.84 + 0.30 * Math.abs(Math.sin(ang * 2.5 + seed * 1.7 + y * 9.0));
    const ridge = 0.90 + 0.22 * Math.cos(ang * 3.0 - seed * 2.3);
    x *= sx * facet;
    y *= sy * (y > 0 ? 1.12 : 0.72);
    z *= sz * ridge;
    // Keep underside grounded neatly above local y = 0
    if (y < -radius * 0.45 * sy) y = -radius * 0.45 * sy;
    pos.setXYZ(i, x, y, z);
  }
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength: 0.30,
    rimPower: 1.55,
    rimStrength: 0.56,
    metallicSpec,
  });
}

/** 6-sided faceted crystal spire with pinched dark mineral root, tapered shaft, shoulder bevel, and pyramidal apex. */
function buildHexCrystalSpireGeo(
  height: number,
  baseR: number,
  twist: number,
  botRgb: RGB,
  midRgb: RGB,
  topRgb: RGB,
  rimRgb: RGB,
  maxVal = 1.66,
  radialScale = 1.0,
  yStartFrac = 0.0,
): THREE.BufferGeometry {
  const sides = 6;
  const levels: readonly [number, number, number][] = [
    [0.0, 0.76, 0.0],
    [0.24, 1.04, twist * 0.3],
    [0.72, 0.86, twist * 0.8],
    [0.84, 0.62, twist * 0.95],
  ];

  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < levels.length; r++) {
    const [yf, rf, tw] = levels[r];
    const y = lerp(height * yStartFrac, height, yf);
    const rad = baseR * rf * radialScale;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + tw;
      const asym = s % 2 === 0 ? 1.06 : 0.94;
      pos.push(Math.sin(a) * rad * asym, y, Math.cos(a) * rad * asym);
    }
  }

  // Sharp pyramidal apex vertex
  const apexIdx = pos.length / 3;
  pos.push(0, height * (radialScale > 1.0 ? 1.025 : 1.0), 0);

  // Side faces between rings
  for (let r = 0; r < levels.length - 1; r++) {
    const aRow = r * sides;
    const bRow = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(aRow + s, aRow + sn, bRow + s);
      idx.push(aRow + sn, bRow + sn, bRow + s);
    }
  }

  // Pyramidal apex facets
  const topRow = (levels.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topRow + s, topRow + sn, apexIdx);
  }

  // Bottom cap
  const botCenter = pos.length / 3;
  pos.push(0, height * yStartFrac, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botCenter, sn, s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeVerticalGradientGeo(geo, botRgb, midRgb, topRgb, {
    rimRgb,
    rimStrength: 0.44,
    specStrength: 0.32,
    aoStrength: 0.28,
    maxVal,
  });
}

// ============================================================================
// 4. NormalBlending Clamped HDR Shaders (Strictly <= ORE_VEIN_MAX_HDR = 1.8)
// ============================================================================

function createCrystalMantleShaderMat(
  rgb: RGB,
  isPrismite: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: {
        value: new THREE.Color(
          clamp(rgb[0], 0, ORE_VEIN_MAX_HDR),
          clamp(rgb[1], 0, ORE_VEIN_MAX_HDR),
          clamp(rgb[2], 0, ORE_VEIN_MAX_HDR),
        ),
      },
      uAltColor: {
        value: new THREE.Color(
          isPrismite ? 0.56 : clamp(rgb[0] * 0.85, 0, ORE_VEIN_MAX_HDR),
          isPrismite ? 1.56 : clamp(rgb[1] * 0.92, 0, ORE_VEIN_MAX_HDR),
          isPrismite ? 1.72 : clamp(rgb[2] * 0.95, 0, ORE_VEIN_MAX_HDR),
        ),
      },
      uPrismMix: { value: isPrismite ? 0.55 : 0.0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNrm;
      varying vec3 vView;
      varying float vY;
      varying vec3 vPos;
      void main() {
        vec4 wp = modelViewMatrix * vec4(position, 1.0);
        vNrm = normalize(normalMatrix * normal);
        vView = normalize(-wp.xyz);
        vY = position.y;
        vPos = position;
        gl_Position = projectionMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uAltColor;
      uniform float uPrismMix;
      uniform float uTime;
      varying vec3 vNrm;
      varying vec3 vView;
      varying float vY;
      varying vec3 vPos;
      void main() {
        float ndv = abs(dot(normalize(vNrm), normalize(vView)));
        float fres = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.85);
        float tipMask = smoothstep(0.06, 0.34, vY);
        float wave = 0.84 + 0.16 * sin(uTime * 2.4 + vY * 9.5 + vPos.x * 6.0);
        float prismT = 0.5 + 0.5 * sin(uTime * 1.8 + vY * 11.0 + vPos.z * 8.0);
        vec3 baseCol = mix(uColor, uAltColor, uPrismMix * prismT);
        vec3 col = min(baseCol * (0.44 + 0.56 * fres) * wave, vec3(1.8));
        float alpha = clamp((0.18 + 0.52 * fres) * tipMask, 0.0, 0.72);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createGeodeFissureShaderMat(
  coreDark: RGB,
  glowHdr: RGB,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDark: {
        value: new THREE.Color(
          clamp(coreDark[0], 0, 0.5),
          clamp(coreDark[1], 0, 0.5),
          clamp(coreDark[2], 0, 0.5),
        ),
      },
      uGlow: {
        value: new THREE.Color(
          clamp(glowHdr[0], 0, ORE_VEIN_MAX_HDR),
          clamp(glowHdr[1], 0, ORE_VEIN_MAX_HDR),
          clamp(glowHdr[2], 0, ORE_VEIN_MAX_HDR),
        ),
      },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocal;
      varying vec3 vNrm;
      varying vec3 vView;
      void main() {
        vec4 wp = modelViewMatrix * vec4(position, 1.0);
        vLocal = position;
        vNrm = normalize(normalMatrix * normal);
        vView = normalize(-wp.xyz);
        gl_Position = projectionMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDark;
      uniform vec3 uGlow;
      uniform float uTime;
      varying vec3 vLocal;
      varying vec3 vNrm;
      varying vec3 vView;
      void main() {
        float rad = length(vLocal.xz);
        float ang = atan(vLocal.z, vLocal.x);
        float crack = pow(abs(cos(ang * 2.0 + sin(rad * 14.0) * 0.45)), 3.2);
        float centerGlow = smoothstep(0.28, 0.03, rad);
        float pulse = 0.80 + 0.20 * sin(uTime * 2.6 - rad * 9.0);
        float ndv = abs(dot(normalize(vNrm), normalize(vView)));
        float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.6) * 0.24;
        float heat = clamp((centerGlow * 0.72 + crack * 0.52 + rim) * pulse, 0.0, 1.0);
        vec3 col = min(mix(uDark, uGlow, heat), vec3(1.8));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: false,
    depthWrite: true,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 5. Bespoke 3D Sculpted Models for All 3 Families (11 Ores)
// ============================================================================

interface MetallicGeoSet {
  bedGeo: THREE.BufferGeometry;
  nuggetGeo: THREE.BufferGeometry;
}

interface CrystallineGeoSet {
  collarGeo: THREE.BufferGeometry;
  spiresGeo: THREE.BufferGeometry;
  mantleGeo: THREE.BufferGeometry;
}

interface GeodeGeoSet {
  crustGeo: THREE.BufferGeometry;
  fissureGeo: THREE.BufferGeometry;
  clawsGeo: THREE.BufferGeometry;
}

/** Family 1: Carved fractured dark host-rock seam bed + 5 protruding faceted ore nuggets & angular seam ridges. */
function buildMetallicOreGeos(theme: OreTheme, variantSeed: number): MetallicGeoSet {
  // 1. Fractured dark host-rock seam bed flush at y = 0.0 (max radius <= 0.355)
  const bedParts: THREE.BufferGeometry[] = [];
  const mainBedRings: LoftRing[] = [
    { y: 0.0, rx: 0.315, rz: 0.305, frontCrest: 0.028, backCrest: 0.025, sideFlare: 0.10 },
    { y: 0.032, rx: 0.295, rz: 0.282, frontCrest: 0.024, backCrest: 0.022, sideFlare: 0.08 },
    { y: 0.064, rx: 0.235, rz: 0.222, frontCrest: 0.015, backCrest: 0.014 },
    { y: 0.082, rx: 0.145, rz: 0.135 },
  ];
  bedParts.push(
    buildLoftedArmorGeo(mainBedRings, 8, theme.rockBase, theme.rockRim, {
      aoStrength: 0.36,
      metallicSpec: 0.18,
    }),
  );

  // Two carved host-rock fracture shoulders flanking the seam
  for (let s = 0; s < 2; s++) {
    const sign = s === 0 ? 1 : -1;
    const chipRings: LoftRing[] = [
      { y: 0.0, rx: 0.125, rz: 0.095, sideFlare: 0.12 },
      { y: 0.048, rx: 0.102, rz: 0.075 },
      { y: 0.092, rx: 0.052, rz: 0.040 },
    ];
    const chip = buildLoftedArmorGeo(chipRings, 6, theme.rockBase, theme.rockRim, {
      aoStrength: 0.34,
      metallicSpec: 0.20,
    });
    bedParts.push(
      transformGeo(
        chip,
        sign * 0.165,
        0.022,
        sign * -0.105,
        sign * 0.10,
        variantSeed * 0.8 + s * 2.1,
        -sign * 0.16,
      ),
    );
  }
  const bedGeo = mergeSculptedGeos(bedParts);

  // 2. Five protruding faceted metallic ore nuggets & angular vein ridges
  const isCoal = theme.kind === 'coal_ore';
  const isGold = theme.kind === 'gold_ore';
  const spec = isGold ? 0.62 : isCoal ? 0.58 : 0.50;
  const heroHeightScale = isGold ? 1.56 : isCoal ? 1.38 : 1.46;

  const nuggetParts: THREE.BufferGeometry[] = [];

  // Nugget 0: Hero central faceted ore outcrop protruding cleanly to y ~ 0.27..0.31
  const heroNug = buildSculptedNuggetGeo(
    0.115,
    1.12,
    heroHeightScale,
    0.96,
    1.1 + variantSeed,
    theme.mineralBase,
    theme.mineralRim,
    spec,
  );
  nuggetParts.push(transformGeo(heroNug, 0.01, 0.118, -0.01, 0.08, variantSeed * 0.7, -0.06));

  // Nuggets 1..4: Four asymmetric satellite faceted ore chunks & seam tongues (staying <= 0.32 radius)
  const satLayout: readonly {
    r: number;
    sx: number;
    sy: number;
    sz: number;
    tx: number;
    ty: number;
    tz: number;
    rx: number;
    ry: number;
    rz: number;
  }[] = [
    { r: 0.086, sx: 1.18, sy: 1.18, sz: 0.88, tx: 0.155, ty: 0.108, tz: 0.085, rx: 0.22, ry: 0.6, rz: -0.28 },
    { r: 0.082, sx: 0.94, sy: 1.24, sz: 1.16, tx: -0.152, ty: 0.106, tz: 0.098, rx: 0.24, ry: 2.1, rz: 0.26 },
    { r: 0.076, sx: 1.14, sy: 1.12, sz: 0.92, tx: -0.132, ty: 0.096, tz: -0.145, rx: -0.26, ry: 3.8, rz: 0.22 },
    { r: 0.072, sx: 1.06, sy: 1.18, sz: 1.04, tx: 0.138, ty: 0.098, tz: -0.128, rx: -0.22, ry: 5.1, rz: -0.24 },
  ];

  for (let i = 0; i < satLayout.length; i++) {
    const s = satLayout[i];
    const nug = buildSculptedNuggetGeo(
      s.r,
      s.sx,
      s.sy,
      s.sz,
      2.4 + i * 1.9 + variantSeed,
      theme.mineralBase,
      theme.mineralRim,
      spec,
    );
    nuggetParts.push(transformGeo(nug, s.tx, s.ty, s.tz, s.rx, s.ry + variantSeed * 0.4, s.rz));
  }

  // Two sculpted angular metallic vein ridges wedged through the host-rock seam
  for (let r = 0; r < 2; r++) {
    const ang = r * 2.7 + 0.55 + variantSeed * 0.5;
    const ridgeRings: LoftRing[] = [
      { y: 0.0, rx: 0.056, rz: 0.036, frontCrest: 0.012 },
      { y: 0.08, rx: 0.048, rz: 0.032, frontCrest: 0.010 },
      { y: 0.155, rx: 0.022, rz: 0.016 },
    ];
    const ridge = buildLoftedArmorGeo(ridgeRings, 6, theme.mineralBase, theme.mineralRim, {
      aoStrength: 0.22,
      metallicSpec: spec,
    });
    nuggetParts.push(
      transformGeo(
        ridge,
        Math.sin(ang) * 0.16,
        0.025,
        Math.cos(ang) * 0.16,
        Math.cos(ang) * 0.42,
        ang,
        -Math.sin(ang) * 0.42,
      ),
    );
  }

  const nuggetGeo = mergeSculptedGeos(nuggetParts);
  return { bedGeo, nuggetGeo };
}

interface SpireSpec {
  h: number;
  r: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  yaw: number;
  twist: number;
}

const CRYSTALLINE_LAYOUTS: Readonly<Record<'mana_ore' | 'lumenite_ore' | 'aetherium_ore' | 'prismite_ore', readonly SpireSpec[]>> = {
  mana_ore: [
    { h: 0.375, r: 0.068, tx: 0.0, tz: 0.0, rx: 0.06, rz: -0.05, yaw: 0.2, twist: 0.16 },
    { h: 0.275, r: 0.048, tx: 0.115, tz: 0.075, rx: 0.26, rz: -0.34, yaw: 1.1, twist: -0.14 },
    { h: 0.255, r: 0.046, tx: -0.118, tz: 0.082, rx: 0.28, rz: 0.32, yaw: 2.3, twist: 0.15 },
    { h: 0.245, r: 0.044, tx: -0.085, tz: -0.115, rx: -0.34, rz: 0.24, yaw: 3.7, twist: -0.12 },
    { h: 0.225, r: 0.042, tx: 0.105, tz: -0.102, rx: -0.30, rz: -0.30, yaw: 5.0, twist: 0.18 },
  ],
  lumenite_ore: [
    { h: 0.378, r: 0.058, tx: -0.01, tz: 0.01, rx: -0.05, rz: 0.06, yaw: 0.7, twist: 0.22 },
    { h: 0.290, r: 0.042, tx: 0.122, tz: 0.045, rx: 0.18, rz: -0.40, yaw: 1.5, twist: -0.20 },
    { h: 0.262, r: 0.040, tx: -0.105, tz: 0.105, rx: 0.36, rz: 0.34, yaw: 2.8, twist: 0.18 },
    { h: 0.238, r: 0.038, tx: -0.115, tz: -0.088, rx: -0.30, rz: 0.36, yaw: 4.1, twist: -0.16 },
    { h: 0.218, r: 0.036, tx: 0.082, tz: -0.122, rx: -0.38, rz: -0.24, yaw: 5.4, twist: 0.20 },
  ],
  aetherium_ore: [
    { h: 0.382, r: 0.064, tx: 0.0, tz: 0.0, rx: 0.04, rz: 0.04, yaw: 0.4, twist: 0.28 },
    { h: 0.295, r: 0.044, tx: 0.108, tz: 0.095, rx: 0.28, rz: -0.30, yaw: 1.3, twist: -0.22 },
    { h: 0.278, r: 0.043, tx: -0.120, tz: 0.062, rx: 0.22, rz: 0.34, yaw: 2.6, twist: 0.24 },
    { h: 0.258, r: 0.041, tx: -0.072, tz: -0.120, rx: -0.34, rz: 0.22, yaw: 3.9, twist: -0.20 },
    { h: 0.240, r: 0.039, tx: 0.115, tz: -0.082, rx: -0.26, rz: -0.34, yaw: 5.2, twist: 0.24 },
  ],
  prismite_ore: [
    { h: 0.385, r: 0.066, tx: 0.008, tz: -0.006, rx: -0.06, rz: -0.05, yaw: 0.9, twist: 0.32 },
    { h: 0.290, r: 0.048, tx: 0.118, tz: 0.070, rx: 0.24, rz: -0.36, yaw: 1.9, twist: -0.26 },
    { h: 0.275, r: 0.046, tx: -0.098, tz: 0.112, rx: 0.36, rz: 0.30, yaw: 3.1, twist: 0.28 },
    { h: 0.250, r: 0.044, tx: -0.118, tz: -0.085, rx: -0.28, rz: 0.36, yaw: 4.4, twist: -0.24 },
    { h: 0.235, r: 0.042, tx: 0.092, tz: -0.115, rx: -0.36, rz: -0.28, yaw: 5.7, twist: 0.26 },
  ],
};

/** Family 2: Dark recessed mineral geode-collar base (zero bright dome!) + 5 angled 6-sided faceted spires + Fresnel mantle. */
function buildCrystallineOreGeos(
  theme: OreTheme,
  kind: 'mana_ore' | 'lumenite_ore' | 'aetherium_ore' | 'prismite_ore',
): CrystallineGeoSet {
  // 1. Dark recessed mineral geode-collar base (y = 0.0..0.090, radius <= 0.35, zero bright dome)
  const collarParts: THREE.BufferGeometry[] = [];
  const outerRings: LoftRing[] = [
    { y: 0.0, rx: 0.328, rz: 0.318, frontCrest: 0.025, backCrest: 0.022, sideFlare: 0.09 },
    { y: 0.042, rx: 0.305, rz: 0.296, frontCrest: 0.020, backCrest: 0.018, sideFlare: 0.08 },
    { y: 0.088, rx: 0.245, rz: 0.238, sideFlare: 0.05 },
    { y: 0.052, rx: 0.155, rz: 0.150 },
  ];
  collarParts.push(
    buildLoftedArmorGeo(outerRings, 8, theme.rockBase, theme.rockRim, {
      aoStrength: 0.38,
      metallicSpec: 0.22,
    }),
  );

  // Dark carved rock collar teeth around the geode rim
  for (let t = 0; t < 4; t++) {
    const a = (t / 4) * TAU + 0.42;
    const toothRings: LoftRing[] = [
      { y: 0.0, rx: 0.072, rz: 0.054 },
      { y: 0.055, rx: 0.058, rz: 0.042 },
      { y: 0.105, rx: 0.022, rz: 0.018 },
    ];
    const tooth = buildLoftedArmorGeo(toothRings, 6, theme.rockBase, theme.rockRim, {
      aoStrength: 0.34,
      metallicSpec: 0.24,
    });
    collarParts.push(
      transformGeo(tooth, Math.sin(a) * 0.225, 0.018, Math.cos(a) * 0.225, Math.cos(a) * 0.22, a, -Math.sin(a) * 0.22),
    );
  }
  const collarGeo = mergeSculptedGeos(collarParts);

  // 2. Five angled 6-sided faceted crystal spires + matching Fresnel shimmer mantle
  const layout = CRYSTALLINE_LAYOUTS[kind];
  const spireParts: THREE.BufferGeometry[] = [];
  const mantleParts: THREE.BufferGeometry[] = [];

  const rootRgb: RGB = [
    lerp(theme.rockBase[0], theme.mineralBase[0], 0.48),
    lerp(theme.rockBase[1], theme.mineralBase[1], 0.48),
    lerp(theme.rockBase[2], theme.mineralBase[2], 0.48),
  ];
  const tipHdrRgb: RGB = [
    clamp(lerp(theme.mineralRim[0], theme.glowHdr[0], 0.62), 0, 1.66),
    clamp(lerp(theme.mineralRim[1], theme.glowHdr[1], 0.62), 0, 1.66),
    clamp(lerp(theme.mineralRim[2], theme.glowHdr[2], 0.62), 0, 1.66),
  ];

  const prismiteSatellites: readonly {
    readonly mid: RGB;
    readonly rim: RGB;
    readonly tip: RGB;
  }[] = [
    // Satellite 1: aqua-cyan prism facet
    { mid: [0.14, 0.38, 0.48], rim: [0.54, 0.96, 1.0], tip: [0.64, 1.54, 1.66] },
    // Satellite 2: rose-lilac prism facet
    { mid: [0.48, 0.16, 0.38], rim: [1.0, 0.56, 0.84], tip: [1.64, 0.74, 1.38] },
    // Satellite 3: iridescent lavender prism facet
    { mid: [0.30, 0.20, 0.54], rim: [0.80, 0.64, 1.0], tip: [1.36, 0.88, 1.66] },
    // Satellite 4: opal seafoam-cyan prism facet
    { mid: [0.18, 0.42, 0.40], rim: [0.64, 1.0, 0.92], tip: [0.82, 1.58, 1.48] },
  ];

  for (let i = 0; i < layout.length; i++) {
    const sp = layout[i];
    let spireRoot: RGB = rootRgb;
    let spireMid: RGB = theme.mineralBase;
    let spireTip: RGB = tipHdrRgb;
    let spireRim: RGB = theme.mineralRim;
    if (kind === 'prismite_ore' && i > 0) {
      const sat = prismiteSatellites[(i - 1) % prismiteSatellites.length];
      spireMid = sat.mid;
      spireRim = sat.rim;
      spireTip = sat.tip;
      spireRoot = [
        lerp(theme.rockBase[0], spireMid[0], 0.48),
        lerp(theme.rockBase[1], spireMid[1], 0.48),
        lerp(theme.rockBase[2], spireMid[2], 0.48),
      ];
    }

    const spire = buildHexCrystalSpireGeo(
      sp.h,
      sp.r,
      sp.twist,
      spireRoot,
      spireMid,
      spireTip,
      spireRim,
      1.68,
      1.0,
      0.0,
    );
    spireParts.push(transformGeo(spire, sp.tx, 0.032, sp.tz, sp.rx, sp.yaw, sp.rz));

    const mantle = buildHexCrystalSpireGeo(
      sp.h,
      sp.r,
      sp.twist,
      [0.4, 0.4, 0.4],
      [0.8, 0.8, 0.8],
      [1.0, 1.0, 1.0],
      [1.0, 1.0, 1.0],
      1.0,
      1.055,
      0.22,
    );
    mantleParts.push(transformGeo(mantle, sp.tx, 0.032, sp.tz, sp.rx, sp.yaw, sp.rz));
  }

  return {
    collarGeo,
    spiresGeo: mergeSculptedGeos(spireParts),
    mantleGeo: mergeSculptedGeos(mantleParts),
  };
}

interface ClawSpec {
  len: number;
  baseR: number;
  curveX: number;
  curveY: number;
  curveZ: number;
  tx: number;
  tz: number;
  yaw: number;
  tilt: number;
}

const GEODE_CLAW_LAYOUTS: Readonly<Record<'cindrite_ore' | 'umbrite_ore' | 'noctrium_ore' | 'eclipsium_ore', readonly ClawSpec[]>> = {
  cindrite_ore: [
    { len: 0.365, baseR: 0.062, curveX: 0.02, curveY: 0.015, curveZ: -0.075, tx: 0.085, tz: 0.075, yaw: 0.6, tilt: 0.14 },
    { len: 0.315, baseR: 0.054, curveX: -0.018, curveY: 0.012, curveZ: -0.068, tx: -0.108, tz: 0.065, yaw: 2.35, tilt: 0.18 },
    { len: 0.295, baseR: 0.050, curveX: 0.015, curveY: 0.010, curveZ: -0.064, tx: -0.035, tz: -0.118, yaw: 4.15, tilt: 0.20 },
    { len: 0.265, baseR: 0.044, curveX: -0.012, curveY: 0.010, curveZ: -0.052, tx: 0.112, tz: -0.072, yaw: 5.55, tilt: 0.22 },
  ],
  umbrite_ore: [
    { len: 0.365, baseR: 0.058, curveX: 0.018, curveY: 0.016, curveZ: -0.080, tx: 0.078, tz: 0.088, yaw: 0.4, tilt: 0.12 },
    { len: 0.325, baseR: 0.052, curveX: -0.020, curveY: 0.014, curveZ: -0.074, tx: -0.112, tz: 0.052, yaw: 2.1, tilt: 0.16 },
    { len: 0.298, baseR: 0.048, curveX: 0.016, curveY: 0.012, curveZ: -0.066, tx: -0.048, tz: -0.115, yaw: 3.85, tilt: 0.18 },
    { len: 0.268, baseR: 0.042, curveX: -0.014, curveY: 0.010, curveZ: -0.058, tx: 0.105, tz: -0.082, yaw: 5.3, tilt: 0.20 },
  ],
  noctrium_ore: [
    { len: 0.368, baseR: 0.056, curveX: 0.022, curveY: 0.015, curveZ: -0.076, tx: 0.092, tz: 0.068, yaw: 0.85, tilt: 0.14 },
    { len: 0.322, baseR: 0.050, curveX: -0.022, curveY: 0.014, curveZ: -0.072, tx: -0.098, tz: 0.088, yaw: 2.5, tilt: 0.17 },
    { len: 0.295, baseR: 0.046, curveX: 0.018, curveY: 0.012, curveZ: -0.064, tx: -0.078, tz: -0.102, yaw: 4.2, tilt: 0.19 },
    { len: 0.265, baseR: 0.042, curveX: -0.016, curveY: 0.010, curveZ: -0.056, tx: 0.102, tz: -0.088, yaw: 5.65, tilt: 0.21 },
  ],
  eclipsium_ore: [
    { len: 0.368, baseR: 0.060, curveX: 0.016, curveY: 0.016, curveZ: -0.082, tx: 0.082, tz: 0.082, yaw: 0.5, tilt: 0.12 },
    { len: 0.332, baseR: 0.054, curveX: -0.018, curveY: 0.014, curveZ: -0.076, tx: -0.106, tz: 0.072, yaw: 2.15, tilt: 0.16 },
    { len: 0.305, baseR: 0.050, curveX: 0.016, curveY: 0.012, curveZ: -0.068, tx: -0.065, tz: -0.108, yaw: 3.8, tilt: 0.18 },
    { len: 0.278, baseR: 0.046, curveX: -0.014, curveY: 0.010, curveZ: -0.060, tx: 0.108, tz: -0.076, yaw: 5.35, tilt: 0.20 },
  ],
};

/** Family 3: Jagged cracked dark obsidian crust + recessed glowing fissure seam core + 4 curved mineral claw-shards. */
function buildGeodeOreGeos(
  theme: OreTheme,
  kind: 'cindrite_ore' | 'umbrite_ore' | 'noctrium_ore' | 'eclipsium_ore',
): GeodeGeoSet {
  // 1. Flush dark obsidian base ring + four split jagged cracked crust slabs (radius <= 0.36)
  const crustParts: THREE.BufferGeometry[] = [];
  const baseSkirtRings: LoftRing[] = [
    { y: 0.0, rx: 0.318, rz: 0.312, frontCrest: 0.022, backCrest: 0.020, sideFlare: 0.08 },
    { y: 0.028, rx: 0.295, rz: 0.290, frontCrest: 0.018, backCrest: 0.016, sideFlare: 0.06 },
  ];
  crustParts.push(
    buildLoftedArmorGeo(baseSkirtRings, 8, theme.rockBase, theme.rockRim, {
      aoStrength: 0.42,
      metallicSpec: 0.24,
    }),
  );
  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * TAU + 0.38;
    const plateRings: LoftRing[] = [
      { y: 0.0, rx: 0.148, rz: 0.115, frontCrest: 0.024, sideFlare: 0.14 },
      { y: 0.045, rx: 0.132, rz: 0.098, frontCrest: 0.020, sideFlare: 0.12 },
      { y: 0.088, rx: 0.095, rz: 0.068, frontCrest: 0.014 },
      { y: 0.112, rx: 0.048, rz: 0.036 },
    ];
    const plate = buildLoftedArmorGeo(plateRings, 6, theme.rockBase, theme.rockRim, {
      aoStrength: 0.40,
      metallicSpec: 0.28,
    });
    const dist = 0.178;
    crustParts.push(
      transformGeo(
        plate,
        Math.sin(a) * dist,
        0.026,
        Math.cos(a) * dist,
        Math.cos(a) * 0.16,
        a,
        -Math.sin(a) * 0.16,
      ),
    );
  }
  const crustGeo = mergeSculptedGeos(crustParts);

  // 2. Recessed glowing fissure seam bed tucked snugly between the cracked crust plates (y = 0.014..0.076)
  const fissureRings: LoftRing[] = [
    { y: 0.014, rx: 0.255, rz: 0.255, frontCrest: 0.018, backCrest: 0.018, sideFlare: 0.08 },
    { y: 0.048, rx: 0.215, rz: 0.215, frontCrest: 0.015, backCrest: 0.015, sideFlare: 0.06 },
    { y: 0.072, rx: 0.132, rz: 0.132 },
  ];
  const fissureGeo = buildLoftedArmorGeo(fissureRings, 8, [0.4, 0.4, 0.4], [0.8, 0.8, 0.8], {
    aoStrength: 0.10,
    metallicSpec: 0.08,
  });
  clampGeoColors(fissureGeo, 1.0);

  // 3. Four sharp curved mineral claw-shards rooted in dark obsidian with clamped glowing tips (<= 1.74 HDR)
  const claws = GEODE_CLAW_LAYOUTS[kind];
  const clawParts: THREE.BufferGeometry[] = [];
  const tipHdrRgb: RGB = [
    clamp(lerp(theme.mineralRim[0], theme.glowHdr[0], 0.72), 0, 1.74),
    clamp(lerp(theme.mineralRim[1], theme.glowHdr[1], 0.72), 0, 1.74),
    clamp(lerp(theme.mineralRim[2], theme.glowHdr[2], 0.72), 0, 1.74),
  ];

  for (let i = 0; i < claws.length; i++) {
    const c = claws[i];
    const horn = buildCurvedHornGeo(
      c.len,
      c.baseR,
      c.curveX,
      c.curveY,
      c.curveZ,
      5,
      5,
      theme.rockBase,
      theme.mineralRim,
    );
    bakeVerticalGradientGeo(horn, theme.rockBase, theme.mineralBase, tipHdrRgb, {
      rimRgb: theme.mineralRim,
      rimStrength: 0.46,
      specStrength: 0.34,
      aoStrength: 0.30,
      maxVal: 1.74,
    });
    clawParts.push(transformGeo(horn, c.tx, 0.026, c.tz, c.tilt, c.yaw, 0));
  }
  const clawsGeo = mergeSculptedGeos(clawParts);

  return { crustGeo, fissureGeo, clawsGeo };
}

// ============================================================================
// 6. Pooled Slot Types & Shared Assets
// ============================================================================

interface SharedOreAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  sculptedMat: THREE.MeshBasicMaterial;
  hdrSculptedMat: THREE.MeshBasicMaterial;
  moteGeo: THREE.BufferGeometry;
  metallic: Record<'coal_ore' | 'iron_ore' | 'gold_ore', MetallicGeoSet>;
  crystalline: Record<'mana_ore' | 'lumenite_ore' | 'aetherium_ore' | 'prismite_ore', CrystallineGeoSet>;
  geode: Record<'cindrite_ore' | 'umbrite_ore' | 'noctrium_ore' | 'eclipsium_ore', GeodeGeoSet>;
}

interface BaseOreSlot {
  active: boolean;
  kindIdx: number;
  faceIdx: number;
  x: number;
  y: number;
  z: number;
  fx: number;
  fy: number;
  fz: number;
  twistYaw: number;
  phase: number;
  scale: number;
  record: DetectedOreVein;
  root: THREE.Group;
  twistGroup: THREE.Group;
}

interface MetallicSlot extends BaseOreSlot {
  bedMesh: THREE.Mesh;
  nuggetMesh: THREE.Mesh;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
  hasSparkle: boolean;
}

interface CrystallineSlot extends BaseOreSlot {
  collarMesh: THREE.Mesh;
  spiresMesh: THREE.Mesh;
  mantleMesh: THREE.Mesh;
  mantleMat: THREE.ShaderMaterial;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
}

interface GeodeSlot extends BaseOreSlot {
  crustMesh: THREE.Mesh;
  fissureMesh: THREE.Mesh;
  fissureMat: THREE.ShaderMaterial;
  clawsMesh: THREE.Mesh;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// 7. OreVeinView Class (Pooled, Allocation-Free Update & Distance Culling)
// ============================================================================

export interface OreVeinViewOptions {
  maxPerFamily?: number; // default 24
  maxTotal?: number;     // default 64
  scanRadius?: number;   // default 18
  scanYRadius?: number;  // default 10
  scanInterval?: number; // default 0.45
  maxDistance?: number;  // default 26
}

export class OreVeinView {
  readonly root = new THREE.Group();

  private readonly maxPerFamily: number;
  private readonly maxTotal: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;
  private readonly maxDistance: number;
  private readonly maxDistSq: number;

  private readonly assets: SharedOreAssets;
  private readonly metallicSlots: MetallicSlot[];
  private readonly crystallineSlots: CrystallineSlot[];
  private readonly geodeSlots: GeodeSlot[];
  private readonly allSlots: BaseOreSlot[];

  // Pre-allocated typed scan buffers (zero per-frame heap allocations)
  private readonly candX: Int32Array[];
  private readonly candY: Int32Array[];
  private readonly candZ: Int32Array[];
  private readonly candKind: Uint8Array[];
  private readonly candFace: Uint8Array[];
  private readonly candDistSq: Float32Array[];
  private readonly candCount = new Int32Array(FAM_COUNT);
  private readonly mergeCursor = new Int32Array(FAM_COUNT);
  private readonly famUsed = new Int32Array(FAM_COUNT);

  // Reusable scratch color & active list
  private readonly scratchColor = new THREE.Color();
  private readonly activeList: DetectedOreVein[] = [];
  private _activeCount = 0;
  private _visibleCount = 0;

  private scanTimer = 0;
  private hasScanned = false;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;
  private lastDim = -999;
  private disposed = false;

  constructor(scene?: THREE.Scene, opts: OreVeinViewOptions = {}) {
    this.root.name = 'ore_vein_view_root';
    this.maxPerFamily = Math.max(1, Math.floor(opts.maxPerFamily ?? 24));
    this.maxTotal = Math.max(1, Math.floor(opts.maxTotal ?? 64));
    this.scanRadius = Math.max(1, Math.floor(opts.scanRadius ?? 18));
    this.scanYRadius = Math.max(1, Math.floor(opts.scanYRadius ?? 10));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? 0.45);
    this.maxDistance = Math.max(2, opts.maxDistance ?? 26);
    this.maxDistSq = this.maxDistance * this.maxDistance;
    this.scanTimer = this.scanInterval;

    this.assets = this.buildSharedAssets();

    this.metallicSlots = new Array<MetallicSlot>(this.maxPerFamily);
    this.crystallineSlots = new Array<CrystallineSlot>(this.maxPerFamily);
    this.geodeSlots = new Array<GeodeSlot>(this.maxPerFamily);
    this.allSlots = [];

    for (let i = 0; i < this.maxPerFamily; i++) {
      const ms = this.createMetallicSlot(i);
      const cs = this.createCrystallineSlot(i);
      const gs = this.createGeodeSlot(i);
      this.metallicSlots[i] = ms;
      this.crystallineSlots[i] = cs;
      this.geodeSlots[i] = gs;
      this.allSlots.push(ms, cs, gs);
    }

    this.candX = new Array<Int32Array>(FAM_COUNT);
    this.candY = new Array<Int32Array>(FAM_COUNT);
    this.candZ = new Array<Int32Array>(FAM_COUNT);
    this.candKind = new Array<Uint8Array>(FAM_COUNT);
    this.candFace = new Array<Uint8Array>(FAM_COUNT);
    this.candDistSq = new Array<Float32Array>(FAM_COUNT);
    for (let f = 0; f < FAM_COUNT; f++) {
      this.candX[f] = new Int32Array(this.maxPerFamily);
      this.candY[f] = new Int32Array(this.maxPerFamily);
      this.candZ[f] = new Int32Array(this.maxPerFamily);
      this.candKind[f] = new Uint8Array(this.maxPerFamily);
      this.candFace[f] = new Uint8Array(this.maxPerFamily);
      this.candDistSq[f] = new Float32Array(this.maxPerFamily);
    }

    if (scene) scene.add(this.root);
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveVeins(): readonly DetectedOreVein[] {
    return this.activeList;
  }

  setVeins(items: readonly DetectedOreVein[], dim?: number): void {
    if (this.disposed) return;
    if (dim !== undefined) this.lastDim = dim;
    this.scanTimer = 0;
    this.hasScanned = true;
    this.famUsed.fill(0);

    let total = 0;
    for (let i = 0; i < items.length && total < this.maxTotal; i++) {
      const item = items[i];
      const kIdx = KIND_TO_INDEX[item.kind];
      if (kIdx === undefined) continue;
      const famIdx = KIND_FAM_IDX[kIdx];
      const slotIdx = this.famUsed[famIdx];
      if (slotIdx >= this.maxPerFamily) continue;
      const faceIdx = FACE_TO_INDEX[item.face] ?? 0;

      this.famUsed[famIdx] = slotIdx + 1;
      const slot = this.assignSlot(
        famIdx,
        slotIdx,
        kIdx,
        faceIdx,
        item.x,
        item.y,
        item.z,
        item.key,
        item.fx,
        item.fy,
        item.fz,
        item.nx,
        item.ny,
        item.nz,
      );
      slot.root.visible = true;
      this.activeList[total++] = slot.record;
    }

    this.deactivateUnusedSlots();
    this.activeList.length = total;
    this._activeCount = total;
    this._visibleCount = total;
  }

  update(
    dt: number,
    time: number,
    world: OreWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim = 0,
  ): void {
    if (this.disposed) return;
    const safeDt = dt > 0 && Number.isFinite(dt) ? Math.min(dt, 5.0) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;

    const dimChanged = dim !== this.lastDim;
    if (dimChanged) {
      this.clear();
      this.lastDim = dim;
    }

    if (world !== null) {
      this.scanTimer += safeDt;
      const dx = px - this.lastScanX;
      const dy = py - this.lastScanY;
      const dz = pz - this.lastScanZ;
      const movedFar = dx * dx + dy * dy + dz * dz > 12.25; // > 3.5 blocks

      if (!this.hasScanned || dimChanged || movedFar || this.scanTimer >= this.scanInterval) {
        this.scanTimer = 0;
        this.hasScanned = true;
        this.lastScanX = px;
        this.lastScanY = py;
        this.lastScanZ = pz;
        this.lastDim = dim;
        this.scanWorldToSlots(world, px, py, pz);
      }
    }

    let visible = 0;
    visible += this.updateMetallicSlots(safeTime, px, py, pz);
    visible += this.updateCrystallineSlots(safeTime, px, py, pz);
    visible += this.updateGeodeSlots(safeTime, px, py, pz);
    this._visibleCount = visible;
  }

  clear(): void {
    for (let i = 0; i < this.allSlots.length; i++) {
      const s = this.allSlots[i];
      s.active = false;
      s.root.visible = false;
    }
    this.activeList.length = 0;
    this._activeCount = 0;
    this._visibleCount = 0;
    this.hasScanned = false;
    this.scanTimer = this.scanInterval;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    for (let i = 0; i < this.assets.geos.length; i++) {
      this.assets.geos[i].dispose();
    }
    for (let i = 0; i < this.assets.mats.length; i++) {
      this.assets.mats[i].dispose();
    }
    this.assets.geos.length = 0;
    this.assets.mats.length = 0;
  }

  // ==========================================================================
  // Zero-Allocation Throttled World Scanner & 3-Way Family Merge
  // ==========================================================================

  private scanWorldToSlots(world: OreWorldReader, px: number, py: number, pz: number): void {
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const z0 = Math.floor(pz);
    const r = this.scanRadius;
    const ry = this.scanYRadius;
    const cap = this.maxPerFamily;

    this.candCount.fill(0);

    for (let dy = -ry; dy <= ry; dy++) {
      const by = y0 + dy;
      for (let dz = -r; dz <= r; dz++) {
        const bz = z0 + dz;
        for (let dx = -r; dx <= r; dx++) {
          const bx = x0 + dx;
          const id = world.getBlock(bx, by, bz);
          if (id <= 0 || id >= 256) continue;
          const kIdx = BLOCK_ID_TO_KIND_IDX[id];
          if (kIdx < 0) continue;

          const faceIdx = selectBestExposedFace(world, bx, by, bz, px, py, pz);
          if (faceIdx < 0) continue;

          const fx = bx + 0.5 + FACE_NX[faceIdx] * 0.5;
          const fy = by + 0.5 + FACE_NY[faceIdx] * 0.5;
          const fz = bz + 0.5 + FACE_NZ[faceIdx] * 0.5;
          const ddx = fx - px;
          const ddy = fy - py;
          const ddz = fz - pz;
          const distSq = ddx * ddx + ddy * ddy + ddz * ddz;

          const famIdx = KIND_FAM_IDX[kIdx];
          const count = this.candCount[famIdx];
          const dists = this.candDistSq[famIdx];
          if (count === cap && distSq >= dists[cap - 1]) continue;

          const xs = this.candX[famIdx];
          const ys = this.candY[famIdx];
          const zs = this.candZ[famIdx];
          const ks = this.candKind[famIdx];
          const fs = this.candFace[famIdx];

          let ins = count < cap ? count : cap - 1;
          while (ins > 0 && distSq < dists[ins - 1]) {
            dists[ins] = dists[ins - 1];
            xs[ins] = xs[ins - 1];
            ys[ins] = ys[ins - 1];
            zs[ins] = zs[ins - 1];
            ks[ins] = ks[ins - 1];
            fs[ins] = fs[ins - 1];
            ins--;
          }
          dists[ins] = distSq;
          xs[ins] = bx;
          ys[ins] = by;
          zs[ins] = bz;
          ks[ins] = kIdx;
          fs[ins] = faceIdx;
          if (count < cap) this.candCount[famIdx] = count + 1;
        }
      }
    }

    // 3-way merge across sorted per-family buffers up to maxTotal
    this.mergeCursor.fill(0);
    this.famUsed.fill(0);
    let total = 0;

    while (total < this.maxTotal) {
      let bestFam = -1;
      let bestDist = Infinity;
      for (let f = 0; f < FAM_COUNT; f++) {
        const cur = this.mergeCursor[f];
        if (cur < this.candCount[f]) {
          const d = this.candDistSq[f][cur];
          if (d < bestDist) {
            bestDist = d;
            bestFam = f;
          }
        }
      }
      if (bestFam < 0) break;

      const cur = this.mergeCursor[bestFam];
      this.mergeCursor[bestFam] = cur + 1;
      const slotIdx = this.famUsed[bestFam];
      this.famUsed[bestFam] = slotIdx + 1;

      const slot = this.assignSlot(
        bestFam,
        slotIdx,
        this.candKind[bestFam][cur],
        this.candFace[bestFam][cur],
        this.candX[bestFam][cur],
        this.candY[bestFam][cur],
        this.candZ[bestFam][cur],
      );
      this.activeList[total++] = slot.record;
    }

    this.deactivateUnusedSlots();
    this.activeList.length = total;
    this._activeCount = total;
  }

  private deactivateUnusedSlots(): void {
    for (let i = this.famUsed[0]; i < this.maxPerFamily; i++) {
      this.metallicSlots[i].active = false;
      this.metallicSlots[i].root.visible = false;
    }
    for (let i = this.famUsed[1]; i < this.maxPerFamily; i++) {
      this.crystallineSlots[i].active = false;
      this.crystallineSlots[i].root.visible = false;
    }
    for (let i = this.famUsed[2]; i < this.maxPerFamily; i++) {
      this.geodeSlots[i].active = false;
      this.geodeSlots[i].root.visible = false;
    }
  }

  private assignSlot(
    famIdx: number,
    slotIdx: number,
    kIdx: number,
    faceIdx: number,
    x: number,
    y: number,
    z: number,
    existingKey?: string,
    overrideFx?: number,
    overrideFy?: number,
    overrideFz?: number,
    overrideNx?: number,
    overrideNy?: number,
    overrideNz?: number,
  ): BaseOreSlot {
    const kind = ORE_KEYS[kIdx];
    const theme = ORE_THEMES[kind];
    const face = FACE_NAMES[faceIdx];
    const nx = overrideNx !== undefined ? overrideNx : FACE_NX[faceIdx];
    const ny = overrideNy !== undefined ? overrideNy : FACE_NY[faceIdx];
    const nz = overrideNz !== undefined ? overrideNz : FACE_NZ[faceIdx];
    const fx = overrideFx !== undefined ? overrideFx : x + 0.5 + nx * 0.5;
    const fy = overrideFy !== undefined ? overrideFy : y + 0.5 + ny * 0.5;
    const fz = overrideFz !== undefined ? overrideFz : z + 0.5 + nz * 0.5;

    let slot: BaseOreSlot;
    if (famIdx === 0) slot = this.metallicSlots[slotIdx];
    else if (famIdx === 1) slot = this.crystallineSlots[slotIdx];
    else slot = this.geodeSlots[slotIdx];

    const sameIdentity =
      slot.active &&
      slot.kindIdx === kIdx &&
      slot.faceIdx === faceIdx &&
      slot.x === x &&
      slot.y === y &&
      slot.z === z;
    const kindChanged = !slot.active || slot.kindIdx !== kIdx;

    slot.active = true;
    slot.kindIdx = kIdx;
    slot.faceIdx = faceIdx;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.fx = fx;
    slot.fy = fy;
    slot.fz = fz;

    slot.phase = phaseFromCoord(x, y, z, 311 + kIdx * 19 + faceIdx * 7);
    slot.twistYaw = phaseFromCoord(x, y, z, 787 + kIdx * 23 + faceIdx * 13);
    slot.scale = 0.94 + hash01(x, y, z, 521 + kIdx * 11) * 0.12;

    // Exact outward face normal orientation on root, deterministic local-Y twist inside
    slot.root.position.set(fx, fy, fz);
    slot.root.rotation.set(FACE_ROT_X[faceIdx], 0, FACE_ROT_Z[faceIdx]);
    slot.twistGroup.rotation.set(0, slot.twistYaw, 0);
    slot.twistGroup.scale.setScalar(slot.scale);

    if (existingKey !== undefined) {
      slot.record.key = existingKey;
    } else if (!sameIdentity) {
      slot.record.key = `${kind}:${x},${y},${z}:${face}`;
    }
    slot.record.kind = kind;
    slot.record.family = theme.family;
    slot.record.face = face;
    slot.record.x = x;
    slot.record.y = y;
    slot.record.z = z;
    slot.record.fx = fx;
    slot.record.fy = fy;
    slot.record.fz = fz;
    slot.record.nx = nx;
    slot.record.ny = ny;
    slot.record.nz = nz;

    if (kindChanged) {
      if (famIdx === 0) this.configureMetallicSlot(slot as MetallicSlot, kind, theme);
      else if (famIdx === 1) this.configureCrystallineSlot(slot as CrystallineSlot, kind, theme);
      else this.configureGeodeSlot(slot as GeodeSlot, kind, theme);
    }

    return slot;
  }

  private configureMetallicSlot(slot: MetallicSlot, kind: OreKind, theme: OreTheme): void {
    const mKey = (kind === 'coal_ore' || kind === 'iron_ore' || kind === 'gold_ore') ? kind : 'iron_ore';
    const set = this.assets.metallic[mKey];
    slot.bedMesh.geometry = set.bedGeo;
    slot.nuggetMesh.geometry = set.nuggetGeo;
    slot.hasSparkle = theme.hasSparkle;
    for (let m = 0; m < slot.motes.length; m++) {
      slot.motes[m].visible = theme.hasSparkle;
    }
    if (theme.hasSparkle) {
      setClampedRGB(
        slot.moteMat.color,
        theme.glowHdr[0],
        theme.glowHdr[1],
        theme.glowHdr[2],
        ORE_VEIN_MAX_HDR,
      );
    }
  }

  private configureCrystallineSlot(slot: CrystallineSlot, kind: OreKind, theme: OreTheme): void {
    const cKey =
      kind === 'mana_ore' ||
      kind === 'lumenite_ore' ||
      kind === 'aetherium_ore' ||
      kind === 'prismite_ore'
        ? kind
        : 'mana_ore';
    const set = this.assets.crystalline[cKey];
    slot.collarMesh.geometry = set.collarGeo;
    slot.spiresMesh.geometry = set.spiresGeo;
    slot.mantleMesh.geometry = set.mantleGeo;

    const uCol = slot.mantleMat.uniforms.uColor.value as THREE.Color;
    setClampedRGB(uCol, theme.glowHdr[0], theme.glowHdr[1], theme.glowHdr[2], ORE_VEIN_MAX_HDR);

    const isPrism = cKey === 'prismite_ore';
    const uAlt = slot.mantleMat.uniforms.uAltColor.value as THREE.Color;
    if (isPrism) {
      setClampedRGB(uAlt, 0.56, 1.56, 1.72, ORE_VEIN_MAX_HDR);
      slot.mantleMat.uniforms.uPrismMix.value = 0.55;
    } else {
      setClampedRGB(
        uAlt,
        theme.glowHdr[0] * 0.85,
        theme.glowHdr[1] * 0.92,
        theme.glowHdr[2] * 0.95,
        ORE_VEIN_MAX_HDR,
      );
      slot.mantleMat.uniforms.uPrismMix.value = 0.0;
    }

    setClampedRGB(
      slot.moteMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      ORE_VEIN_MAX_HDR,
    );
  }

  private configureGeodeSlot(slot: GeodeSlot, kind: OreKind, theme: OreTheme): void {
    const gKey =
      kind === 'cindrite_ore' ||
      kind === 'umbrite_ore' ||
      kind === 'noctrium_ore' ||
      kind === 'eclipsium_ore'
        ? kind
        : 'cindrite_ore';
    const set = this.assets.geode[gKey];
    slot.crustMesh.geometry = set.crustGeo;
    slot.fissureMesh.geometry = set.fissureGeo;
    slot.clawsMesh.geometry = set.clawsGeo;

    const uDark = slot.fissureMat.uniforms.uDark.value as THREE.Color;
    setClampedRGB(uDark, theme.rockBase[0] * 1.4, theme.rockBase[1] * 1.4, theme.rockBase[2] * 1.4, 0.4);
    const uGlow = slot.fissureMat.uniforms.uGlow.value as THREE.Color;
    setClampedRGB(uGlow, theme.glowHdr[0], theme.glowHdr[1], theme.glowHdr[2], ORE_VEIN_MAX_HDR);

    setClampedRGB(
      slot.moteMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      ORE_VEIN_MAX_HDR,
    );
  }

  // ==========================================================================
  // Per-Family Zero-Allocation Animation & Distance Culling
  // ==========================================================================

  private updateMetallicSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    for (let i = 0; i < this.maxPerFamily; i++) {
      const s = this.metallicSlots[i];
      if (!s.active) continue;
      const ddx = s.fx - px;
      const ddy = s.fy - py;
      const ddz = s.fz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      if (!s.hasSparkle) continue;
      const ph = s.phase;
      const theme = ORE_THEMES[ORE_KEYS[s.kindIdx]];
      const glintPulse = 0.80 + 0.20 * Math.sin(time * 3.1 + ph);
      setClampedRGB(
        this.scratchColor,
        theme.glowHdr[0] * glintPulse,
        theme.glowHdr[1] * glintPulse,
        theme.glowHdr[2] * glintPulse,
        ORE_VEIN_MAX_HDR,
      );
      s.moteMat.color.copy(this.scratchColor);

      for (let m = 0; m < s.motes.length; m++) {
        const mote = s.motes[m];
        const life = (time * (0.24 + m * 0.08) + ph * 0.18 + m * 0.5) % 1;
        const ang = time * (0.75 + m * 0.25) + ph + m * Math.PI;
        const rad = 0.08 + 0.09 * Math.sin(life * Math.PI);
        mote.position.set(
          Math.sin(ang) * rad,
          0.22 + life * 0.28,
          Math.cos(ang) * rad,
        );
        const sc = 0.42 + 0.58 * Math.sin(life * Math.PI);
        mote.scale.setScalar(Math.max(0.05, sc * 0.82));
        mote.rotation.set(time * 1.4 + m, time * 2.3 + ph, 0);
      }
    }
    return vis;
  }

  private updateCrystallineSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    for (let i = 0; i < this.maxPerFamily; i++) {
      const s = this.crystallineSlots[i];
      if (!s.active) continue;
      const ddx = s.fx - px;
      const ddy = s.fy - py;
      const ddz = s.fz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const ph = s.phase;
      s.mantleMat.uniforms.uTime.value = time + ph;

      const theme = ORE_THEMES[ORE_KEYS[s.kindIdx]];
      const pulse = 0.84 + 0.16 * Math.sin(time * 2.4 + ph);
      setClampedRGB(
        this.scratchColor,
        theme.glowHdr[0] * pulse,
        theme.glowHdr[1] * pulse,
        theme.glowHdr[2] * pulse,
        ORE_VEIN_MAX_HDR,
      );
      s.moteMat.color.copy(this.scratchColor);

      for (let m = 0; m < s.motes.length; m++) {
        const mote = s.motes[m];
        const life = (time * (0.28 + m * 0.09) + ph * 0.22 + m * 0.5) % 1;
        const ang = time * (0.95 + m * 0.3) + ph + m * Math.PI;
        const rad = 0.10 + 0.11 * Math.sin(life * Math.PI);
        mote.position.set(
          Math.sin(ang) * rad,
          0.26 + life * 0.34,
          Math.cos(ang) * rad,
        );
        const sc = Math.sin(life * Math.PI);
        mote.scale.setScalar(Math.max(0.06, sc * 0.96));
        mote.rotation.set(time * 1.2 + m, time * 2.1 + ph, time * 0.8);
      }
    }
    return vis;
  }

  private updateGeodeSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    for (let i = 0; i < this.maxPerFamily; i++) {
      const s = this.geodeSlots[i];
      if (!s.active) continue;
      const ddx = s.fx - px;
      const ddy = s.fy - py;
      const ddz = s.fz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const ph = s.phase;
      s.fissureMat.uniforms.uTime.value = time + ph;

      const theme = ORE_THEMES[ORE_KEYS[s.kindIdx]];
      const pulse = 0.82 + 0.18 * Math.sin(time * 2.8 + ph);
      setClampedRGB(
        this.scratchColor,
        theme.glowHdr[0] * pulse,
        theme.glowHdr[1] * pulse,
        theme.glowHdr[2] * pulse,
        ORE_VEIN_MAX_HDR,
      );
      s.moteMat.color.copy(this.scratchColor);

      for (let m = 0; m < s.motes.length; m++) {
        const mote = s.motes[m];
        const life = (time * (0.32 + m * 0.10) + ph * 0.25 + m * 0.5) % 1;
        const ang = time * (1.15 + m * 0.35) + ph + m * Math.PI;
        const rad = 0.09 + 0.12 * Math.sin(life * Math.PI);
        mote.position.set(
          Math.sin(ang) * rad,
          0.20 + life * 0.36,
          Math.cos(ang) * rad,
        );
        const sc = Math.sin(life * Math.PI);
        mote.scale.setScalar(Math.max(0.06, sc * 0.98));
        mote.rotation.set(time * 1.6 + m, time * 2.5 + ph, time * 1.1);
      }
    }
    return vis;
  }

  // ==========================================================================
  // Shared Asset Construction & Pooled Slot Factories
  // ==========================================================================

  private buildSharedAssets(): SharedOreAssets {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const tg = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const tm = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const sculptedMat = tm(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    const hdrSculptedMat = tm(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const moteGeo = tg(buildMoteOctaGeo(0.024));

    const metallic: SharedOreAssets['metallic'] = {
      coal_ore: buildMetallicOreGeos(ORE_THEMES.coal_ore, 0.3),
      iron_ore: buildMetallicOreGeos(ORE_THEMES.iron_ore, 1.7),
      gold_ore: buildMetallicOreGeos(ORE_THEMES.gold_ore, 3.1),
    };
    tg(metallic.coal_ore.bedGeo);
    tg(metallic.coal_ore.nuggetGeo);
    tg(metallic.iron_ore.bedGeo);
    tg(metallic.iron_ore.nuggetGeo);
    tg(metallic.gold_ore.bedGeo);
    tg(metallic.gold_ore.nuggetGeo);

    const crystalline: SharedOreAssets['crystalline'] = {
      mana_ore: buildCrystallineOreGeos(ORE_THEMES.mana_ore, 'mana_ore'),
      lumenite_ore: buildCrystallineOreGeos(ORE_THEMES.lumenite_ore, 'lumenite_ore'),
      aetherium_ore: buildCrystallineOreGeos(ORE_THEMES.aetherium_ore, 'aetherium_ore'),
      prismite_ore: buildCrystallineOreGeos(ORE_THEMES.prismite_ore, 'prismite_ore'),
    };
    tg(crystalline.mana_ore.collarGeo);
    tg(crystalline.mana_ore.spiresGeo);
    tg(crystalline.mana_ore.mantleGeo);
    tg(crystalline.lumenite_ore.collarGeo);
    tg(crystalline.lumenite_ore.spiresGeo);
    tg(crystalline.lumenite_ore.mantleGeo);
    tg(crystalline.aetherium_ore.collarGeo);
    tg(crystalline.aetherium_ore.spiresGeo);
    tg(crystalline.aetherium_ore.mantleGeo);
    tg(crystalline.prismite_ore.collarGeo);
    tg(crystalline.prismite_ore.spiresGeo);
    tg(crystalline.prismite_ore.mantleGeo);

    const geode: SharedOreAssets['geode'] = {
      cindrite_ore: buildGeodeOreGeos(ORE_THEMES.cindrite_ore, 'cindrite_ore'),
      umbrite_ore: buildGeodeOreGeos(ORE_THEMES.umbrite_ore, 'umbrite_ore'),
      noctrium_ore: buildGeodeOreGeos(ORE_THEMES.noctrium_ore, 'noctrium_ore'),
      eclipsium_ore: buildGeodeOreGeos(ORE_THEMES.eclipsium_ore, 'eclipsium_ore'),
    };
    tg(geode.cindrite_ore.crustGeo);
    tg(geode.cindrite_ore.fissureGeo);
    tg(geode.cindrite_ore.clawsGeo);
    tg(geode.umbrite_ore.crustGeo);
    tg(geode.umbrite_ore.fissureGeo);
    tg(geode.umbrite_ore.clawsGeo);
    tg(geode.noctrium_ore.crustGeo);
    tg(geode.noctrium_ore.fissureGeo);
    tg(geode.noctrium_ore.clawsGeo);
    tg(geode.eclipsium_ore.crustGeo);
    tg(geode.eclipsium_ore.fissureGeo);
    tg(geode.eclipsium_ore.clawsGeo);

    return {
      geos,
      mats,
      sculptedMat,
      hdrSculptedMat,
      moteGeo,
      metallic,
      crystalline,
      geode,
    };
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.assets.mats.push(m);
    return m;
  }

  private createMetallicSlot(index: number): MetallicSlot {
    const a = this.assets;
    const set = a.metallic.iron_ore;
    const th = ORE_THEMES.gold_ore;

    const root = new THREE.Group();
    root.name = `ore_metallic_${index}`;
    root.visible = false;
    this.root.add(root);

    const twistGroup = new THREE.Group();
    twistGroup.name = 'ore_twist';
    root.add(twistGroup);

    const bedMesh = new THREE.Mesh(set.bedGeo, a.sculptedMat);
    bedMesh.name = 'metallic_bed';
    twistGroup.add(bedMesh);

    const nuggetMesh = new THREE.Mesh(set.nuggetGeo, a.sculptedMat);
    nuggetMesh.name = 'metallic_nuggets';
    twistGroup.add(nuggetMesh);

    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(moteMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], ORE_VEIN_MAX_HDR);

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 2; m++) {
      const mt = new THREE.Mesh(a.moteGeo, moteMat);
      mt.name = `metallic_glint_${m}`;
      mt.visible = false;
      twistGroup.add(mt);
      motes.push(mt);
    }

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.iron_ore,
      faceIdx: 0,
      x: 0,
      y: 0,
      z: 0,
      fx: 0.5,
      fy: 1.0,
      fz: 0.5,
      twistYaw: 0,
      phase: 0,
      scale: 1,
      record: {
        key: 'iron_ore:0,0,0:+Y',
        kind: 'iron_ore',
        family: 'metallic',
        face: '+Y',
        x: 0,
        y: 0,
        z: 0,
        fx: 0.5,
        fy: 1.0,
        fz: 0.5,
        nx: 0,
        ny: 1,
        nz: 0,
      },
      root,
      twistGroup,
      bedMesh,
      nuggetMesh,
      motes,
      moteMat,
      hasSparkle: false,
    };
  }

  private createCrystallineSlot(index: number): CrystallineSlot {
    const a = this.assets;
    const set = a.crystalline.mana_ore;
    const th = ORE_THEMES.mana_ore;

    const root = new THREE.Group();
    root.name = `ore_crystalline_${index}`;
    root.visible = false;
    this.root.add(root);

    const twistGroup = new THREE.Group();
    twistGroup.name = 'ore_twist';
    root.add(twistGroup);

    const collarMesh = new THREE.Mesh(set.collarGeo, a.sculptedMat);
    collarMesh.name = 'crystal_collar';
    twistGroup.add(collarMesh);

    const spiresMesh = new THREE.Mesh(set.spiresGeo, a.hdrSculptedMat);
    spiresMesh.name = 'crystal_spires';
    twistGroup.add(spiresMesh);

    const mantleMat = this.trackMat(createCrystalMantleShaderMat(th.glowHdr, false));
    const mantleMesh = new THREE.Mesh(set.mantleGeo, mantleMat);
    mantleMesh.name = 'crystal_mantle';
    twistGroup.add(mantleMesh);

    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(moteMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], ORE_VEIN_MAX_HDR);

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 2; m++) {
      const mt = new THREE.Mesh(a.moteGeo, moteMat);
      mt.name = `crystal_mote_${m}`;
      twistGroup.add(mt);
      motes.push(mt);
    }

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.mana_ore,
      faceIdx: 0,
      x: 0,
      y: 0,
      z: 0,
      fx: 0.5,
      fy: 1.0,
      fz: 0.5,
      twistYaw: 0,
      phase: 0,
      scale: 1,
      record: {
        key: 'mana_ore:0,0,0:+Y',
        kind: 'mana_ore',
        family: 'crystalline',
        face: '+Y',
        x: 0,
        y: 0,
        z: 0,
        fx: 0.5,
        fy: 1.0,
        fz: 0.5,
        nx: 0,
        ny: 1,
        nz: 0,
      },
      root,
      twistGroup,
      collarMesh,
      spiresMesh,
      mantleMesh,
      mantleMat,
      motes,
      moteMat,
    };
  }

  private createGeodeSlot(index: number): GeodeSlot {
    const a = this.assets;
    const set = a.geode.cindrite_ore;
    const th = ORE_THEMES.cindrite_ore;

    const root = new THREE.Group();
    root.name = `ore_geode_${index}`;
    root.visible = false;
    this.root.add(root);

    const twistGroup = new THREE.Group();
    twistGroup.name = 'ore_twist';
    root.add(twistGroup);

    const crustMesh = new THREE.Mesh(set.crustGeo, a.sculptedMat);
    crustMesh.name = 'geode_crust';
    twistGroup.add(crustMesh);

    const fissureMat = this.trackMat(createGeodeFissureShaderMat(th.rockBase, th.glowHdr));
    const fissureMesh = new THREE.Mesh(set.fissureGeo, fissureMat);
    fissureMesh.name = 'geode_fissure';
    twistGroup.add(fissureMesh);

    const clawsMesh = new THREE.Mesh(set.clawsGeo, a.hdrSculptedMat);
    clawsMesh.name = 'geode_claws';
    twistGroup.add(clawsMesh);

    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(moteMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], ORE_VEIN_MAX_HDR);

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 2; m++) {
      const mt = new THREE.Mesh(a.moteGeo, moteMat);
      mt.name = `geode_mote_${m}`;
      twistGroup.add(mt);
      motes.push(mt);
    }

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.cindrite_ore,
      faceIdx: 0,
      x: 0,
      y: 0,
      z: 0,
      fx: 0.5,
      fy: 1.0,
      fz: 0.5,
      twistYaw: 0,
      phase: 0,
      scale: 1,
      record: {
        key: 'cindrite_ore:0,0,0:+Y',
        kind: 'cindrite_ore',
        family: 'geode',
        face: '+Y',
        x: 0,
        y: 0,
        z: 0,
        fx: 0.5,
        fy: 1.0,
        fz: 0.5,
        nx: 0,
        ny: 1,
        nz: 0,
      },
      root,
      twistGroup,
      crustMesh,
      fissureMesh,
      fissureMat,
      clawsMesh,
      motes,
      moteMat,
    };
  }
}
