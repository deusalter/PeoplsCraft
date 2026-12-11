// Sculpted 3D Treasure Coffer Renderer (`ChestView`):
// Renders high-craft, multi-part, articulated 3D treasure chests over world `B.chest` voxels
// across 4 biome/realm variants (`overworld`, `dungeon`, `hollow`, `rift`) with:
//   - Chamfered octagonal-cornered lofted lower coffer shell wrapping the 1x1x1 voxel with
//     >= 0.015 clearance (zero Z-fighting, zero raw cube primitives).
//   - Sculpted metallic strapping bands, beveled corner brackets, domed rivets, forged twin
//     side carry-ring handles, and ornate front lock escutcheon + pulsing HDR lock crystal.
//   - True articulated hinged barrel-vaulted domed lid (`lidPivot`) with 3 arched vault ribs,
//     forged back hinges, curved front hasp clasp, and bespoke per-variant lid ornaments.
//   - Smooth proximity unlatch & open-state hinged lid lift revealing a sculpted faceted
//     treasure hoard, custom GLSL NormalBlending rising aura plume, and 6 rising sparkle motes.
//
// Craft & performance invariants:
//   - Zero raw cube primitives (100% lofted, vaulted, curved, faceted & vertex-shaded geometry).
//   - NormalBlending only on every material; strictly clamped HDR <= 1.8 (`CHEST_MAX_HDR`).
//   - Every mesh has >= 12 vertices with valid finite positions & normals.
//   - Zero per-frame heap allocations inside `update()` via typed scan buffers & pooled slots.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type ChestVariant = 'overworld' | 'dungeon' | 'hollow' | 'rift';

export const CHEST_VARIANTS: readonly ChestVariant[] = [
  'overworld',
  'dungeon',
  'hollow',
  'rift',
] as const;

export const CHEST_MAX_HDR = 1.8;

export interface ChestWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface DetectedChest {
  key: string;       // `chest:${x},${y},${z}`
  variant: ChestVariant;
  x: number;
  y: number;
  z: number;
  cx: number;        // x + 0.5
  cy: number;        // y
  cz: number;        // z + 0.5
  facingYaw: number; // 0 (+Z), PI (-Z), PI/2 (+X), -PI/2 (-X)
}

export interface ChestTheme {
  readonly variant: ChestVariant;
  readonly label: string;
  readonly bodyBase: readonly [number, number, number];
  readonly bodyRim: readonly [number, number, number];
  readonly bandBase: readonly [number, number, number];
  readonly bandRim: readonly [number, number, number];
  readonly coreDark: readonly [number, number, number];
  readonly lockHdr: readonly [number, number, number];   // <= 1.8
  readonly auraHdr: readonly [number, number, number];   // <= 1.8
}

export const CHEST_THEMES: Readonly<Record<ChestVariant, ChestTheme>> = {
  overworld: {
    variant: 'overworld',
    label: 'Overworld Timber-Iron Chest',
    bodyBase: [0.16, 0.085, 0.038],
    bodyRim: [0.42, 0.25, 0.11],
    bandBase: [0.30, 0.22, 0.10],
    bandRim: [0.84, 0.64, 0.28],
    coreDark: [0.05, 0.03, 0.02],
    lockHdr: [1.72, 1.24, 0.36],
    auraHdr: [1.66, 1.24, 0.40],
  },
  dungeon: {
    variant: 'dungeon',
    label: 'Dungeon Runic Vault Coffer',
    bodyBase: [0.065, 0.08, 0.12],
    bodyRim: [0.26, 0.38, 0.56],
    bandBase: [0.42, 0.32, 0.14],
    bandRim: [0.90, 0.76, 0.40],
    coreDark: [0.025, 0.04, 0.08],
    lockHdr: [0.40, 1.56, 1.76],
    auraHdr: [0.36, 1.48, 1.74],
  },
  hollow: {
    variant: 'hollow',
    label: 'Hollow Brimstone Reliquary',
    bodyBase: [0.065, 0.038, 0.045],
    bodyRim: [0.38, 0.16, 0.11],
    bandBase: [0.34, 0.16, 0.08],
    bandRim: [0.86, 0.44, 0.18],
    coreDark: [0.055, 0.018, 0.015],
    lockHdr: [1.76, 0.68, 0.22],
    auraHdr: [1.72, 0.82, 0.24],
  },
  rift: {
    variant: 'rift',
    label: 'Rift Astral Coffer',
    bodyBase: [0.055, 0.048, 0.125],
    bodyRim: [0.34, 0.28, 0.64],
    bandBase: [0.38, 0.40, 0.54],
    bandRim: [0.86, 0.86, 0.98],
    coreDark: [0.028, 0.022, 0.08],
    lockHdr: [1.24, 0.72, 1.78],
    auraHdr: [0.76, 1.18, 1.78],
  },
};

export interface ChestViewOptions {
  maxChests?: number;    // default 16
  scanRadius?: number;   // default 24
  scanYRadius?: number;  // default 12
  scanInterval?: number; // default 0.4
  maxDistance?: number;  // default 32
}

// ============================================================================
// 2. Block ID Lookup Tables, Variant Classification & Nearby Scanning
// ============================================================================

const CHEST_BLOCK_ID = B.chest;

const RIFT_BLOCK_FLAGS = new Uint8Array(256);
RIFT_BLOCK_FLAGS[B.skyturf] = 1;
RIFT_BLOCK_FLAGS[B.riftstone] = 1;
RIFT_BLOCK_FLAGS[B.prism_crystal] = 1;
RIFT_BLOCK_FLAGS[B.star_log] = 1;

const HOLLOW_BLOCK_FLAGS = new Uint8Array(256);
HOLLOW_BLOCK_FLAGS[B.deepstone] = 1;
HOLLOW_BLOCK_FLAGS[B.sporelamp] = 1;
HOLLOW_BLOCK_FLAGS[B.umbrite_ore] = 1;
HOLLOW_BLOCK_FLAGS[B.gloomstone] = 1;

const DUNGEON_BLOCK_FLAGS = new Uint8Array(256);
DUNGEON_BLOCK_FLAGS[B.wardstone] = 1;
DUNGEON_BLOCK_FLAGS[B.fitted_stone] = 1;
DUNGEON_BLOCK_FLAGS[B.stone_bricks] = 1;
DUNGEON_BLOCK_FLAGS[B.mossy_bricks] = 1;
DUNGEON_BLOCK_FLAGS[B.gilded_bricks] = 1;

const FACING_YAWS: readonly number[] = [0, Math.PI, Math.PI / 2, -Math.PI / 2];

const DEFAULT_MAX_CHESTS = 16;
const DEFAULT_SCAN_RADIUS = 24;
const DEFAULT_SCAN_Y_RADIUS = 12;
const DEFAULT_SCAN_INTERVAL = 0.4;
const DEFAULT_MAX_DISTANCE = 32;
const SCAN_RETRIGGER_DIST_SQ = 12.25; // 3.5 blocks
const MOTE_COUNT = 6;
const LID_OPEN_MAX_ANGLE = 1.08; // ~62 degrees

function variantIndexOf(v: ChestVariant): number {
  if (v === 'dungeon') return 1;
  if (v === 'hollow') return 2;
  if (v === 'rift') return 3;
  return 0;
}

function classifyChestVariantIdx(
  world: ChestWorldReader | null,
  x: number,
  y: number,
  z: number,
  dim = 0,
): number {
  if (dim === 1) return 2; // hollow
  if (dim === 2) return 3; // rift

  let hasRift = false;
  let hasHollow = false;
  let hasDungeon = false;

  if (world) {
    const n0 = world.getBlock(x + 1, y, z) & 255;
    const n1 = world.getBlock(x - 1, y, z) & 255;
    const n2 = world.getBlock(x, y - 1, z) & 255;
    const n3 = world.getBlock(x, y + 1, z) & 255;
    const n4 = world.getBlock(x, y, z + 1) & 255;
    const n5 = world.getBlock(x, y, z - 1) & 255;

    if (
      RIFT_BLOCK_FLAGS[n0] | RIFT_BLOCK_FLAGS[n1] | RIFT_BLOCK_FLAGS[n2] |
      RIFT_BLOCK_FLAGS[n3] | RIFT_BLOCK_FLAGS[n4] | RIFT_BLOCK_FLAGS[n5]
    ) {
      hasRift = true;
    }
    if (
      HOLLOW_BLOCK_FLAGS[n0] | HOLLOW_BLOCK_FLAGS[n1] | HOLLOW_BLOCK_FLAGS[n2] |
      HOLLOW_BLOCK_FLAGS[n3] | HOLLOW_BLOCK_FLAGS[n4] | HOLLOW_BLOCK_FLAGS[n5]
    ) {
      hasHollow = true;
    }
    if (
      DUNGEON_BLOCK_FLAGS[n0] | DUNGEON_BLOCK_FLAGS[n1] | DUNGEON_BLOCK_FLAGS[n2] |
      DUNGEON_BLOCK_FLAGS[n3] | DUNGEON_BLOCK_FLAGS[n4] | DUNGEON_BLOCK_FLAGS[n5]
    ) {
      hasDungeon = true;
    }
  }

  if (hasRift) return 3;
  if (hasHollow) return 2;
  if (hasDungeon || y < 46) return 1;
  return 0;
}

export function classifyChestVariant(
  world: ChestWorldReader | null,
  x: number,
  y: number,
  z: number,
  dim = 0,
): ChestVariant {
  return CHEST_VARIANTS[classifyChestVariantIdx(world, x, y, z, dim)];
}

function detectChestFacingIdx(world: ChestWorldReader, x: number, y: number, z: number): number {
  if (world.getBlock(x, y, z + 1) === 0) return 0; // +Z (0)
  if (world.getBlock(x, y, z - 1) === 0) return 1; // -Z (PI)
  if (world.getBlock(x + 1, y, z) === 0) return 2; // +X (PI/2)
  if (world.getBlock(x - 1, y, z) === 0) return 3; // -X (-PI/2)
  return 0;
}

export function scanNearbyChests(
  world: ChestWorldReader,
  px: number,
  py: number,
  pz: number,
  dim = 0,
  maxChests = DEFAULT_MAX_CHESTS,
  scanR = DEFAULT_SCAN_RADIUS,
  scanY = DEFAULT_SCAN_Y_RADIUS,
): DetectedChest[] {
  const cap = Math.max(0, Math.floor(maxChests));
  if (cap === 0) return [];

  const r = Math.max(1, Math.floor(scanR));
  const rY = Math.max(1, Math.floor(scanY));
  const bx = Math.floor(px);
  const by = Math.floor(py);
  const bz = Math.floor(pz);
  const yMin = Math.max(0, by - rY);
  const yMax = by + rY;

  const found: Array<{ chest: DetectedChest; d2: number }> = [];

  for (let y = yMin; y <= yMax; y++) {
    const dy = y + 0.5 - py;
    const dy2 = dy * dy;
    for (let z = bz - r; z <= bz + r; z++) {
      const dz = z + 0.5 - pz;
      const dz2 = dz * dz;
      for (let x = bx - r; x <= bx + r; x++) {
        if (world.getBlock(x, y, z) !== CHEST_BLOCK_ID) continue;
        const dx = x + 0.5 - px;
        const d2 = dx * dx + dy2 + dz2;
        const variant = classifyChestVariant(world, x, y, z, dim);
        const yaw = FACING_YAWS[detectChestFacingIdx(world, x, y, z)];
        found.push({
          d2,
          chest: {
            key: `chest:${x},${y},${z}`,
            variant,
            x,
            y,
            z,
            cx: x + 0.5,
            cy: y,
            cz: z + 0.5,
            facingYaw: yaw,
          },
        });
      }
    }
  }

  found.sort((a, b) => {
    if (a.d2 !== b.d2) return a.d2 - b.d2;
    if (a.chest.x !== b.chest.x) return a.chest.x - b.chest.x;
    if (a.chest.y !== b.chest.y) return a.chest.y - b.chest.y;
    return a.chest.z - b.chest.z;
  });

  const outLen = Math.min(cap, found.length);
  const result: DetectedChest[] = new Array(outLen);
  for (let i = 0; i < outLen; i++) result[i] = found[i].chest;
  return result;
}

function phaseFromCoord(x: number, y: number, z: number): number {
  const h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(z | 0, 83492791)) >>> 0;
  return ((h % 1024) / 1024) * Math.PI * 2;
}

// ============================================================================
// 3. Sculpted Coffer Geometry Builders (Zero Raw Cube Primitives)
// ============================================================================

interface ChamferRing {
  y: number;
  hx: number;
  hz: number;
  chamfer: number;
}

function clampGeoVertexColors(geo: THREE.BufferGeometry, maxChannel = 1.25): THREE.BufferGeometry {
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  for (let i = 0; i < col.count; i++) {
    col.setXYZ(
      i,
      clamp(col.getX(i), 0, maxChannel),
      clamp(col.getY(i), 0, maxChannel),
      clamp(col.getZ(i), 0, maxChannel),
    );
  }
  col.needsUpdate = true;
  return geo;
}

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
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new THREE.Vector3(tx, ty, tz), q, new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  return geo;
}

/**
 * Merges multiple non-indexed sculpted BufferGeometries (position + normal + color) into
 * one draw-call-efficient geometry, disposing the intermediate inputs cleanly.
 */
function mergeSculptedGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].attributes.position as THREE.BufferAttribute;
    totalVerts += p.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const gp = g.attributes.position as THREE.BufferAttribute;
    const gn = g.attributes.normal as THREE.BufferAttribute;
    const gc = g.attributes.color as THREE.BufferAttribute;
    const count = gp.count;
    for (let k = 0; k < count; k++) {
      const dst = (offset + k) * 3;
      pos[dst] = gp.getX(k);
      pos[dst + 1] = gp.getY(k);
      pos[dst + 2] = gp.getZ(k);
      nrm[dst] = gn ? gn.getX(k) : 0;
      nrm[dst + 1] = gn ? gn.getY(k) : 1;
      nrm[dst + 2] = gn ? gn.getZ(k) : 0;
      col[dst] = gc ? gc.getX(k) : 1;
      col[dst + 1] = gc ? gc.getY(k) : 1;
      col[dst + 2] = gc ? gc.getZ(k) : 1;
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

/**
 * Computes the 8 counter-clockwise (from +Y) chamfered-rectangle perimeter points for a ring.
 * Ensures clean clearance outside the 1x1x1 voxel corners while maintaining sculpted beveled edges.
 */
function chamferRingPoints(r: ChamferRing): Array<[number, number]> {
  const hx = r.hx;
  const hz = r.hz;
  const c = clamp(r.chamfer, 0.004, Math.min(hx, hz) * 0.45);
  return [
    [-hx + c, hz],
    [hx - c, hz],
    [hx, hz - c],
    [hx, -hz + c],
    [hx - c, -hz],
    [-hx + c, -hz],
    [-hx, -hz + c],
    [-hx, hz - c],
  ];
}

/**
 * Lofts a multi-ring chamfered octagonal-cornered coffer shell or collar band with optional
 * recessed dark treasure interior well on top (`recessTopY`), crisp faceted normals, and
 * baked directional + AO + grazing rim shading.
 */
function buildChamferedLoftGeo(
  rings: readonly ChamferRing[],
  base: RGB,
  rim: RGB,
  opts: {
    capBottom?: boolean;
    capTop?: boolean;
    recessWell?: { innerHx: number; innerHz: number; floorY: number; floorCol: RGB };
    aoStrength?: number;
    metallicSpec?: number;
  } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const sides = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const pts = chamferRingPoints(rings[r]);
    const y = rings[r].y;
    for (let s = 0; s < sides; s++) {
      positions.push(pts[s][0], y, pts[s][1]);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      // Points wind CCW around +Y when viewed from above: (A, A+1, B) faces outward
      indices.push(rowA + s, rowA + sNext, rowB + s);
      indices.push(rowA + sNext, rowB + sNext, rowB + s);
    }
  }

  if (opts.capBottom && nRings > 0) {
    const cIdx = positions.length / 3;
    positions.push(0, rings[0].y, 0);
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(cIdx, sNext, s);
    }
  }

  let wellStartVert = -1;
  if (opts.recessWell && nRings > 0) {
    const topRing = rings[nRings - 1];
    const outerRow = (nRings - 1) * sides;
    const w = opts.recessWell;
    const innerTopRow = positions.length / 3;
    const innerPts = chamferRingPoints({
      y: topRing.y,
      hx: w.innerHx,
      hz: w.innerHz,
      chamfer: Math.min(topRing.chamfer * 0.75, 0.028),
    });
    for (let s = 0; s < sides; s++) {
      positions.push(innerPts[s][0], topRing.y, innerPts[s][1]);
    }
    const innerFloorRow = positions.length / 3;
    for (let s = 0; s < sides; s++) {
      positions.push(innerPts[s][0] * 0.96, w.floorY, innerPts[s][1] * 0.96);
    }
    const floorCenter = positions.length / 3;
    positions.push(0, w.floorY, 0);

    // Top bevel lip connecting outerRow -> innerTopRow
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(outerRow + s, outerRow + sNext, innerTopRow + s);
      indices.push(outerRow + sNext, innerTopRow + sNext, innerTopRow + s);
    }
    wellStartVert = indices.length;
    // Inner rim wall down into well
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(innerTopRow + s, innerTopRow + sNext, innerFloorRow + s);
      indices.push(innerTopRow + sNext, innerFloorRow + sNext, innerFloorRow + s);
    }
    // Recessed floor cap facing +Y
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(floorCenter, innerFloorRow + s, innerFloorRow + sNext);
    }
  } else if (opts.capTop && nRings > 0) {
    const lastRow = (nRings - 1) * sides;
    const cIdx = positions.length / 3;
    positions.push(0, rings[nRings - 1].y, 0);
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(cIdx, lastRow + s, lastRow + sNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.22,
  });

  // Darken interior treasure well faces so glowing coins/gems pop with dramatic contrast
  if (opts.recessWell && wellStartVert >= 0) {
    const col = geo.attributes.color as THREE.BufferAttribute;
    const fc = opts.recessWell.floorCol;
    for (let i = wellStartVert; i < col.count; i++) {
      col.setXYZ(i, fc[0], fc[1], fc[2]);
    }
    col.needsUpdate = true;
  }

  return clampGeoVertexColors(geo, 1.25);
}

/**
 * Evaluates the barrel-vaulted domed lid cross-section in `lidPivot` local space.
 * `u` runs from 0 (back hinge z = 0) to 1 (front lip z = depth).
 */
function lidVaultProfile(u: number, depth: number, archH: number): [number, number] {
  const z = u * depth;
  const s = Math.sin(u * Math.PI);
  // Steep sculpted shoulder rise + broad barrel-vault crown with crisp central ridge
  const dome = Math.pow(Math.max(0, s), 0.72) * archH;
  const ridge = (1 - Math.abs(u - 0.5) * 2) * archH * 0.08;
  return [dome + ridge, z];
}

/**
 * Sculpted barrel-vaulted domed lid shell in `lidPivot` local space (`z = 0..depth`,
 * `x = -halfW..+halfW`, arching up to `+archH`), with beveled gable end-caps and
 * closed dark underside vault lining so the open lid reads solid from every angle.
 */
function buildBarrelVaultLidGeo(
  halfW: number,
  depth: number,
  archH: number,
  base: RGB,
  rim: RGB,
  innerDark: RGB,
): THREE.BufferGeometry {
  const segU = 10;
  // Longitudinal slices along X for chamfered end gables & gentle swell
  const slices = [
    { x: -halfW, scaleH: 0.86, insetZ: 0.025 },
    { x: -halfW + 0.036, scaleH: 0.99, insetZ: 0.004 },
    { x: -halfW * 0.48, scaleH: 1.0, insetZ: 0.0 },
    { x: 0, scaleH: 1.02, insetZ: 0.0 },
    { x: halfW * 0.48, scaleH: 1.0, insetZ: 0.0 },
    { x: halfW - 0.036, scaleH: 0.99, insetZ: 0.004 },
    { x: halfW, scaleH: 0.86, insetZ: 0.025 },
  ];

  const positions: number[] = [];
  const indices: number[] = [];
  const nSlices = slices.length;
  const rowLen = segU + 1;

  // Outer vaulted shell vertices
  for (let ix = 0; ix < nSlices; ix++) {
    const sl = slices[ix];
    const zSpan = depth - sl.insetZ * 2;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const [yRaw, zRaw] = lidVaultProfile(u, zSpan, archH * sl.scaleH);
      positions.push(sl.x, yRaw, sl.insetZ + zRaw);
    }
  }

  for (let ix = 0; ix < nSlices - 1; ix++) {
    const rowA = ix * rowLen;
    const rowB = (ix + 1) * rowLen;
    for (let iu = 0; iu < segU; iu++) {
      const a = rowA + iu;
      const b = rowA + iu + 1;
      const c = rowB + iu;
      const d = rowB + iu + 1;
      // Outward normal points +Y / +Z-front / -Z-back
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Left (-X) gable end cap
  const leftCenter = positions.length / 3;
  positions.push(-halfW, archH * 0.34, depth * 0.5);
  for (let iu = 0; iu < segU; iu++) {
    indices.push(leftCenter, iu + 1, iu);
  }
  indices.push(leftCenter, 0, segU);

  // Right (+X) gable end cap
  const rightRow = (nSlices - 1) * rowLen;
  const rightCenter = positions.length / 3;
  positions.push(halfW, archH * 0.34, depth * 0.5);
  for (let iu = 0; iu < segU; iu++) {
    indices.push(rightCenter, rightRow + iu, rightRow + iu + 1);
  }
  indices.push(rightCenter, rightRow + segU, rightRow);

  // Closed dark underside plate (facing -Y when closed, visible to player when lid lifts open!)
  const innerStartIdx = indices.length;
  const uBotA = positions.length / 3;
  positions.push(
    -halfW, 0, 0.025,
    halfW, 0, 0.025,
    halfW, 0, depth - 0.025,
    -halfW, 0, depth - 0.025,
    0, archH * 0.24, depth * 0.5, // slight concave hollow ceiling
  );
  // Winding facing downward (-Y) into the lid underside
  indices.push(uBotA + 0, uBotA + 1, uBotA + 4);
  indices.push(uBotA + 1, uBotA + 2, uBotA + 4);
  indices.push(uBotA + 2, uBotA + 3, uBotA + 4);
  indices.push(uBotA + 3, uBotA + 0, uBotA + 4);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.24, metallicSpec: 0.24 });

  // Shade the underside concave lining with rich dark core tones
  const col = geo.attributes.color as THREE.BufferAttribute;
  for (let i = innerStartIdx; i < col.count; i++) {
    col.setXYZ(i, innerDark[0] * 1.15, innerDark[1] * 1.15, innerDark[2] * 1.15);
  }
  col.needsUpdate = true;

  return clampGeoVertexColors(geo, 1.25);
}

/**
 * Sculpted arched metallic vault strap hugging the domed lid contour at a given X offset.
 */
function buildVaultArchBandGeo(
  xCenter: number,
  halfBandW: number,
  depth: number,
  archH: number,
  lift: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const segU = 10;
  // 4-point beveled arch ribbon profile around each U step (left-base, left-crest, right-crest, right-base)
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    const [y0, z0] = lidVaultProfile(u, depth, archH);
    const [y1, z1] = lidVaultProfile(Math.min(1, u + 0.02), depth, archH);
    const ty = y1 - y0;
    const tz = z1 - z0;
    const tLen = Math.hypot(ty, tz) || 1;
    // Outward normal in YZ plane: (ny, nz) = (tz/len, -ty/len) -> points +Y at top
    const ny = tz / tLen;
    const nz = -ty / tLen;

    const bx = halfBandW;
    const cx = halfBandW * 0.62;
    const baseLift = lift * 0.35;
    const crestLift = lift;

    positions.push(
      xCenter - bx, y0 + ny * baseLift, z0 + nz * baseLift,
      xCenter - cx, y0 + ny * crestLift, z0 + nz * crestLift,
      xCenter + cx, y0 + ny * crestLift, z0 + nz * crestLift,
      xCenter + bx, y0 + ny * baseLift, z0 + nz * baseLift,
    );
  }

  for (let iu = 0; iu < segU; iu++) {
    const rA = iu * 4;
    const rB = (iu + 1) * 4;
    for (let k = 0; k < 3; k++) {
      indices.push(rA + k, rB + k, rA + k + 1);
      indices.push(rA + k + 1, rB + k, rB + k + 1);
    }
  }
  // End caps at u = 0 and u = segU
  indices.push(0, 1, 2, 0, 2, 3);
  const last = segU * 4;
  indices.push(last, last + 2, last + 1, last, last + 3, last + 2);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.16, metallicSpec: 0.48 });
  return clampGeoVertexColors(geo, 1.25);
}

/**
 * Sculpted vertical strap rib mounted on front/back faces of the coffer body.
 */
function buildVerticalStrapGeo(
  xCenter: number,
  zFace: number,
  signZ: number,
  halfW: number,
  yBot: number,
  yTop: number,
  protrusion: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const segY = 4;
  const positions: number[] = [];
  const indices: number[] = [];
  const z0 = zFace;
  const z1 = zFace + signZ * protrusion;

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = lerp(yBot, yTop, v);
    const swell = Math.sin(v * Math.PI) * 0.008;
    const zCrest = z1 + signZ * swell;
    const wOut = halfW;
    const wIn = halfW * 0.62;
    if (signZ > 0) {
      positions.push(
        xCenter - wOut, y, z0,
        xCenter - wIn, y, zCrest,
        xCenter + wIn, y, zCrest,
        xCenter + wOut, y, z0,
      );
    } else {
      positions.push(
        xCenter + wOut, y, z0,
        xCenter + wIn, y, zCrest,
        xCenter - wIn, y, zCrest,
        xCenter - wOut, y, z0,
      );
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    const rA = iy * 4;
    const rB = (iy + 1) * 4;
    for (let k = 0; k < 3; k++) {
      indices.push(rA + k, rA + k + 1, rB + k);
      indices.push(rA + k + 1, rB + k + 1, rB + k);
    }
  }
  indices.push(0, 2, 1, 0, 3, 2);
  const last = segY * 4;
  indices.push(last, last + 1, last + 2, last, last + 2, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.18, metallicSpec: 0.44 });
  return clampGeoVertexColors(geo, 1.25);
}

function toNonIndexedClean(src: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!src.index) return src;
  const geo = src.toNonIndexed();
  src.dispose();
  return geo;
}

/**
 * Sculpted domed rivet stud (>= 12 vertices, crisp faceted icosahedron).
 */
function buildRivetGeo(radius: number, base: RGB, rim: RGB): THREE.BufferGeometry {
  const geo = toNonIndexedClean(new THREE.IcosahedronGeometry(radius, 0));
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.14, metallicSpec: 0.54 });
  return clampGeoVertexColors(geo, 1.25);
}

/**
 * Sculpted forged torus ring for twin side carry-ring handles & back hinge knuckles.
 */
function buildSculptedTorusGeo(
  radius: number,
  tube: number,
  radialSegs: number,
  tubularSegs: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const geo = toNonIndexedClean(new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs));
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.18, metallicSpec: 0.50 });
  return clampGeoVertexColors(geo, 1.25);
}

/**
 * Faceted crystal / gemstone geometry with baked neutral shading clamped <= 1.0
 * so multiplying by an HDR material color (<= 1.8) NEVER exceeds `CHEST_MAX_HDR`.
 */
function buildFacetedGemGeo(radius: number, height: number, sides = 6): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -height * 0.5, rx: radius * 0.08, rz: radius * 0.08 },
      { y: -height * 0.14, rx: radius * 0.96, rz: radius * 0.88, sideFlare: 0.12 },
      { y: height * 0.16, rx: radius, rz: radius * 0.92, sideFlare: 0.16, frontCrest: radius * 0.16 },
      { y: height * 0.5, rx: radius * 0.08, rz: radius * 0.08 },
    ],
    sides,
    [0.72, 0.75, 0.80],
    [0.28, 0.28, 0.30],
    { aoStrength: 0.16, metallicSpec: 0.24 },
  );
  return clampGeoVertexColors(geo, 1.0);
}

/**
 * Sculpted faceted sparkle mote (>= 24 non-indexed vertices, finite normals).
 */
function buildSparkleMoteGeo(radius: number): THREE.BufferGeometry {
  const geo = toNonIndexedClean(new THREE.OctahedronGeometry(radius, 0));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flared open curved veil geometry for the rising treasure-aura plume.
 */
function buildAuraPlumeGeo(
  botR: number,
  topR: number,
  height: number,
  radialSegs = 16,
  heightSegs = 6,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rowLen = radialSegs + 1;

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = v * height;
    const flare = lerp(botR, topR, Math.pow(v, 0.85));
    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const a = u * Math.PI * 2;
      const flute = 1 + 0.06 * Math.sin(a * 4.0) * (0.3 + 0.7 * v);
      positions.push(Math.cos(a) * flare * flute, y, Math.sin(a) * flare * flute);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    const rA = iy * rowLen;
    const rB = (iy + 1) * rowLen;
    for (let ir = 0; ir < radialSegs; ir++) {
      indices.push(rA + ir, rA + ir + 1, rB + ir);
      indices.push(rA + ir + 1, rB + ir + 1, rB + ir);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const nonIndexed = geo.toNonIndexed();
  geo.dispose();
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Builds the complete per-variant sculpted geometry suite (all merged cleanly per part
 * so pooled slots switch variants with zero runtime allocations).
 */
interface VariantGeometrySet {
  bodyGeo: THREE.BufferGeometry;
  bandGeo: THREE.BufferGeometry;
  lidGeo: THREE.BufferGeometry;
  lidBandGeo: THREE.BufferGeometry;
  lidCrestGeo: THREE.BufferGeometry;
  lidAccentGeo: THREE.BufferGeometry;
  lockPlateGeo: THREE.BufferGeometry;
}

function buildVariantGeometries(theme: ChestTheme): VariantGeometrySet {
  const { variant, bodyBase, bodyRim, bandBase, bandRim, coreDark } = theme;

  // 1. Lower Coffer Body Shell (wraps 1x1x1 voxel with >= 0.018 clearance + recessed dark treasure well)
  const bodyParts: THREE.BufferGeometry[] = [];
  bodyParts.push(
    buildChamferedLoftGeo(
      [
        { y: 0.0, hx: 0.548, hz: 0.548, chamfer: 0.044 },
        { y: 0.11, hx: 0.534, hz: 0.534, chamfer: 0.034 },
        { y: 0.16, hx: 0.522, hz: 0.522, chamfer: 0.020 },
        { y: 0.54, hx: 0.532, hz: 0.532, chamfer: 0.026 },
        { y: 0.89, hx: 0.524, hz: 0.524, chamfer: 0.022 },
        { y: 0.96, hx: 0.542, hz: 0.542, chamfer: 0.032 },
        { y: 1.024, hx: 0.538, hz: 0.538, chamfer: 0.030 },
      ],
      bodyBase,
      bodyRim,
      {
        capBottom: true,
        recessWell: { innerHx: 0.44, innerHz: 0.44, floorY: 1.008, floorCol: coreDark },
        aoStrength: 0.28,
        metallicSpec: variant === 'overworld' ? 0.14 : 0.28,
      },
    ),
  );

  // Sculpted side beveled panel boss ribs so the chest sides read rich & dark-fantasy from 3/4 angles
  for (const sx of [-1, 1]) {
    const boss = buildLoftedArmorGeo(
      [
        { y: -0.09, rx: 0.04, rz: 0.08 },
        { y: 0.0, rx: 0.06, rz: 0.11, sideFlare: 0.16 },
        { y: 0.09, rx: 0.04, rz: 0.08 },
      ],
      6,
      bandBase,
      bandRim,
      { aoStrength: 0.20, metallicSpec: 0.44 },
    );
    bodyParts.push(transformGeo(clampGeoVertexColors(boss, 1.25), sx * 0.525, 0.56, 0, 0, 0, sx * Math.PI * 0.5));
  }
  const bodyGeo = mergeSculptedGeos(bodyParts);

  // 2. Metallic Strapping Bands, Corner Brackets, Rivets, Forged Side Ring-Handles & Back Hinges
  const bandParts: THREE.BufferGeometry[] = [];

  // Lower & upper horizontal beveled strapping collars
  bandParts.push(
    buildChamferedLoftGeo(
      [
        { y: 0.11, hx: 0.546, hz: 0.546, chamfer: 0.038 },
        { y: 0.155, hx: 0.556, hz: 0.556, chamfer: 0.042 },
        { y: 0.205, hx: 0.544, hz: 0.544, chamfer: 0.036 },
      ],
      bandBase,
      bandRim,
      { aoStrength: 0.18, metallicSpec: 0.48 },
    ),
  );
  bandParts.push(
    buildChamferedLoftGeo(
      [
        { y: 0.875, hx: 0.542, hz: 0.542, chamfer: 0.034 },
        { y: 0.925, hx: 0.556, hz: 0.556, chamfer: 0.040 },
        { y: 0.985, hx: 0.548, hz: 0.548, chamfer: 0.036 },
      ],
      bandBase,
      bandRim,
      { aoStrength: 0.16, metallicSpec: 0.52 },
    ),
  );

  // Twin vertical front & back reinforcement straps
  for (const xPos of [-0.30, 0.30]) {
    bandParts.push(buildVerticalStrapGeo(xPos, 0.526, 1, 0.056, 0.14, 0.96, 0.024, bandBase, bandRim));
    bandParts.push(buildVerticalStrapGeo(xPos, -0.526, -1, 0.056, 0.14, 0.96, 0.024, bandBase, bandRim));
  }

  // 4 beveled corner armor pilasters + domed corner rivets
  const corners: Array<[number, number]> = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ];
  for (let i = 0; i < corners.length; i++) {
    const [cx, cz] = corners[i];
    const pilaster = clampGeoVertexColors(
      buildLoftedArmorGeo(
        [
          { y: 0.02, rx: 0.068, rz: 0.068, sideFlare: 0.20 },
          { y: 0.16, rx: 0.058, rz: 0.058, sideFlare: 0.16 },
          { y: 0.55, rx: 0.052, rz: 0.052, sideFlare: 0.14 },
          { y: 0.92, rx: 0.062, rz: 0.062, sideFlare: 0.18 },
          { y: 1.01, rx: 0.050, rz: 0.050 },
        ],
        6,
        bandBase,
        bandRim,
        { aoStrength: 0.18, metallicSpec: 0.48 },
      ),
      1.25,
    );
    bandParts.push(transformGeo(pilaster, cx * 0.520, 0, cz * 0.520, 0, Math.PI * 0.25, 0));

    // Upper & lower corner rivets
    bandParts.push(transformGeo(buildRivetGeo(0.024, bandBase, bandRim), cx * 0.548, 0.16, cz * 0.548));
    bandParts.push(transformGeo(buildRivetGeo(0.024, bandBase, bandRim), cx * 0.548, 0.92, cz * 0.548));
  }

  // Twin forged side carry-ring handles hanging naturally from the side rosettes
  for (const sx of [-1, 1]) {
    const handleRing = buildSculptedTorusGeo(0.115, 0.022, 6, 16, bandBase, bandRim);
    bandParts.push(
      transformGeo(handleRing, sx * 0.552, 0.46, 0, 0, Math.PI * 0.5, sx * 0.22),
    );
    // Clasp loop holding the ring
    const clasp = clampGeoVertexColors(
      buildLoftedArmorGeo(
        [
          { y: -0.04, rx: 0.026, rz: 0.026 },
          { y: 0.0, rx: 0.036, rz: 0.036, sideFlare: 0.16 },
          { y: 0.04, rx: 0.026, rz: 0.026 },
        ],
        6,
        bandBase,
        bandRim,
        { aoStrength: 0.16, metallicSpec: 0.52 },
      ),
      1.25,
    );
    bandParts.push(transformGeo(clasp, sx * 0.545, 0.56, 0, 0, 0, Math.PI * 0.5));
  }

  // Twin forged back hinge barrels along the rear top rim (z = -0.535, y = 1.015)
  for (const hx of [-0.30, 0.30]) {
    const barrel = clampGeoVertexColors(
      buildLoftedArmorGeo(
        [
          { y: -0.075, rx: 0.032, rz: 0.032 },
          { y: 0.0, rx: 0.038, rz: 0.038, sideFlare: 0.12 },
          { y: 0.075, rx: 0.032, rz: 0.032 },
        ],
        6,
        bandBase,
        bandRim,
        { aoStrength: 0.18, metallicSpec: 0.50 },
      ),
      1.25,
    );
    bandParts.push(transformGeo(barrel, hx, 1.015, -0.535, 0, 0, Math.PI * 0.5));
  }

  const bandGeo = mergeSculptedGeos(bandParts);

  // 3. Barrel-Vaulted Domed Lid Shell (in `lidPivot` local space: z = 0..1.03, y = 0..0.38)
  const lidDepth = 1.03;
  const lidArchH = variant === 'rift' ? 0.40 : variant === 'hollow' ? 0.38 : 0.37;
  const lidGeo = buildBarrelVaultLidGeo(0.540, lidDepth, lidArchH, bodyBase, bodyRim, coreDark);

  // 4. Arched Vault Strapping Bands + Lid Corner Rivets + Curved Front Hasp Clasp (in `lidPivot` space)
  const lidBandParts: THREE.BufferGeometry[] = [];
  lidBandParts.push(buildVaultArchBandGeo(-0.34, 0.056, lidDepth, lidArchH, 0.026, bandBase, bandRim));
  lidBandParts.push(buildVaultArchBandGeo(0.0, 0.062, lidDepth, lidArchH, 0.028, bandBase, bandRim));
  lidBandParts.push(buildVaultArchBandGeo(0.34, 0.056, lidDepth, lidArchH, 0.026, bandBase, bandRim));

  // Lid corner rivets along the vaulted rim
  for (const rx of [-0.48, 0.48]) {
    for (const rz of [0.09, lidDepth - 0.09]) {
      lidBandParts.push(transformGeo(buildRivetGeo(0.022, bandBase, bandRim), rx, 0.08, rz));
    }
  }

  // Front curved hasp clasp attached to the lid lip (drops cleanly over front lock escutcheon when closed!)
  const hasp = clampGeoVertexColors(
    buildCurvedPlateGeo(0.16, 0.24, 0.045, 0.028, bandBase, bandRim, {
      taperBot: 0.62,
      flareOut: 0.06,
      notchBot: 0.035,
    }),
    1.25,
  );
  lidBandParts.push(transformGeo(hasp, 0, 0.075, lidDepth + 0.018));

  const lidBandGeo = mergeSculptedGeos(lidBandParts);

  // 5. Front Ornate Lock Escutcheon Plate (mounted on body front face z = +0.54)
  const lockParts: THREE.BufferGeometry[] = [];
  const escutcheon = clampGeoVertexColors(
    buildCurvedPlateGeo(0.28, 0.32, 0.042, 0.032, coreDark, bandRim, {
      taperBot: 0.48,
      flareOut: 0.05,
      notchBot: 0.05,
    }),
    1.25,
  );
  lockParts.push(transformGeo(escutcheon, 0, 0.94, 0.530));
  // Beveled lock bezel ring framing the glowing lock crystal
  const bezel = buildSculptedTorusGeo(0.078, 0.018, 6, 12, bandBase, bandRim);
  lockParts.push(transformGeo(bezel, 0, 0.80, 0.568));
  const lockPlateGeo = mergeSculptedGeos(lockParts);

  // 6. Bespoke Per-Variant Lid Ornaments (`lidCrestGeo`) & Lid Glowing Accent (`lidAccentGeo`)
  const crestParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];
  const apexY = lidArchH * 1.075;
  const midZ = lidDepth * 0.5;

  if (variant === 'overworld') {
    // Classic forged brass ridge rail + heavy sculpted corner clasps + central boss stud
    const ridgeRail = clampGeoVertexColors(
      buildLoftedArmorGeo(
        [
          { y: -0.46, rx: 0.026, rz: 0.034 },
          { y: -0.26, rx: 0.038, rz: 0.046, frontCrest: 0.014, backCrest: 0.014 },
          { y: 0.0, rx: 0.046, rz: 0.054, sideFlare: 0.16 },
          { y: 0.26, rx: 0.038, rz: 0.046, frontCrest: 0.014, backCrest: 0.014 },
          { y: 0.46, rx: 0.026, rz: 0.034 },
        ],
        6,
        bandBase,
        bandRim,
        { aoStrength: 0.16, metallicSpec: 0.52 },
      ),
      1.25,
    );
    crestParts.push(transformGeo(ridgeRail, 0, apexY + 0.01, midZ, 0, 0, Math.PI * 0.5));

    // 4 heavy brass corner dome caps on the lid gable corners
    for (const sx of [-1, 1]) {
      for (const sz of [0.14, lidDepth - 0.14]) {
        const cap = clampGeoVertexColors(
          buildLoftedArmorGeo(
            [
              { y: 0.0, rx: 0.055, rz: 0.055, sideFlare: 0.18 },
              { y: 0.055, rx: 0.034, rz: 0.034 },
              { y: 0.088, rx: 0.008, rz: 0.008 },
            ],
            6,
            bandBase,
            bandRim,
            { aoStrength: 0.16, metallicSpec: 0.52 },
          ),
          1.25,
        );
        crestParts.push(transformGeo(cap, sx * 0.47, 0.19, sz, 0, 0, -sx * 0.28));
      }
    }
    // Warm amber apex emblem gem nestled into the center ridge
    accentParts.push(transformGeo(buildFacetedGemGeo(0.052, 0.095, 6), 0, apexY + 0.042, midZ, 0, 0, Math.PI * 0.5));
  } else if (variant === 'dungeon') {
    // 4 sculpted corner rune-buttress horns sweeping upward/outward + dorsal runic ridge spine
    for (const sx of [-1, 1]) {
      for (const [sz, dirZ] of [[0.14, -1], [lidDepth - 0.14, 1]] as const) {
        const buttress = clampGeoVertexColors(
          buildCurvedHornGeo(0.28, 0.052, sx * 0.09, 0.04, dirZ * 0.07, 6, 5, bandBase, bandRim),
          1.25,
        );
        crestParts.push(transformGeo(buttress, sx * 0.45, 0.21, sz));
      }
    }
    // Carved dorsal wardstone spine crest along lid apex
    for (const dx of [-0.24, 0, 0.24]) {
      const fin = clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.0, rx: 0.042, rz: 0.068, sideFlare: 0.14 },
            { y: 0.075, rx: 0.026, rz: 0.086, frontCrest: 0.02, backCrest: 0.02 },
            { y: 0.155, rx: 0.008, rz: 0.016 },
          ],
          6,
          bandBase,
          bandRim,
          { aoStrength: 0.16, metallicSpec: 0.50 },
        ),
        1.25,
      );
      crestParts.push(transformGeo(fin, dx, apexY - 0.01, midZ, 0, Math.PI * 0.5, 0));
    }
    // Glowing arcane-cyan runestone ridge inlay crystals
    for (const dx of [-0.14, 0, 0.14]) {
      const h = dx === 0 ? 0.14 : 0.095;
      accentParts.push(transformGeo(buildFacetedGemGeo(0.044, h, 6), dx, apexY + 0.055, midZ));
    }
  } else if (variant === 'hollow') {
    // 4 fierce curved brimstone corner horns sweeping boldly outward & upward (`buildCurvedHornGeo`)
    for (const sx of [-1, 1]) {
      for (const [sz, dirZ] of [[0.14, -1], [lidDepth - 0.14, 1]] as const) {
        const horn = clampGeoVertexColors(
          buildCurvedHornGeo(0.36, 0.062, sx * 0.16, 0.05, dirZ * 0.11, 7, 5, coreDark, bandRim),
          1.25,
        );
        crestParts.push(transformGeo(horn, sx * 0.44, 0.19, sz));
      }
    }
    // Jagged volcanic basalt dorsal spikes framing a molten fissure seam
    for (const dx of [-0.28, -0.10, 0.10, 0.28]) {
      const spike = clampGeoVertexColors(
        buildCurvedHornGeo(0.18, 0.038, dx * 0.18, 0.02, -0.04, 5, 5, bandBase, bandRim),
        1.25,
      );
      crestParts.push(transformGeo(spike, dx, apexY - 0.01, midZ));
    }
    // Molten crimson-amber glowing brimstone fissure ridge shards
    for (const dx of [-0.19, 0, 0.19]) {
      const r = dx === 0 ? 0.058 : 0.042;
      accentParts.push(transformGeo(buildFacetedGemGeo(r, r * 2.5, 6), dx, apexY + 0.048, midZ, 0, 0, Math.PI * 0.5));
    }
  } else {
    // `rift`: 4 faceted crystal-finial corner mounts + sculpted astral filigree crown cradle
    for (const sx of [-1, 1]) {
      for (const [sz, dirZ] of [[0.15, -1], [lidDepth - 0.15, 1]] as const) {
        const mount = clampGeoVertexColors(
          buildLoftedArmorGeo(
            [
              { y: 0.0, rx: 0.054, rz: 0.054, sideFlare: 0.22 },
              { y: 0.08, rx: 0.036, rz: 0.036, sideFlare: 0.18 },
              { y: 0.13, rx: 0.016, rz: 0.016 },
            ],
            6,
            bandBase,
            bandRim,
            { aoStrength: 0.15, metallicSpec: 0.54 },
          ),
          1.25,
        );
        crestParts.push(transformGeo(mount, sx * 0.45, 0.20, sz, dirZ * 0.24, 0, -sx * 0.24));
        // Faceted glowing astral crystal finial perched on each corner mount
        accentParts.push(
          transformGeo(
            buildFacetedGemGeo(0.044, 0.17, 6),
            sx * 0.48,
            0.34,
            sz + dirZ * 0.03,
            dirZ * 0.24,
            0,
            -sx * 0.24,
          ),
        );
      }
    }
    // Sculpted filigree cradle ring seated on the lid apex beneath the floating astral crown
    const cradle = buildSculptedTorusGeo(0.125, 0.018, 6, 16, bandBase, bandRim);
    crestParts.push(transformGeo(cradle, 0, apexY + 0.02, midZ, Math.PI * 0.5, 0, 0));
  }

  return {
    bodyGeo,
    bandGeo,
    lidGeo,
    lidBandGeo,
    lidCrestGeo: mergeSculptedGeos(crestParts),
    lidAccentGeo: mergeSculptedGeos(accentParts),
    lockPlateGeo,
  };
}

/**
 * Builds the floating miniature astral crescent crown for `rift` chests.
 */
function buildRiftFloatingCrownGeo(bandBase: RGB, bandRim: RGB): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const leftArc = clampGeoVertexColors(
    buildCurvedHornGeo(0.20, 0.028, -0.14, 0.04, 0, 7, 5, bandBase, bandRim),
    1.25,
  );
  const rightArc = clampGeoVertexColors(
    buildCurvedHornGeo(0.20, 0.028, 0.14, 0.04, 0, 7, 5, bandBase, bandRim),
    1.25,
  );
  parts.push(transformGeo(leftArc, -0.02, -0.03, 0, 0, 0, 0.52));
  parts.push(transformGeo(rightArc, 0.02, -0.03, 0, 0, 0, -0.52));
  const halo = buildSculptedTorusGeo(0.11, 0.012, 6, 16, bandBase, bandRim);
  parts.push(transformGeo(halo, 0, 0.06, 0, Math.PI * 0.5, 0, 0));
  return mergeSculptedGeos(parts);
}

/**
 * Builds the sculpted treasure hoard base mound (coins & bullion ridge tucked safely under closed lid).
 */
function buildHoardMoundGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const goldBase: RGB = [0.40, 0.24, 0.05];
  const goldRim: RGB = [0.92, 0.72, 0.24];
  const coinMound = clampGeoVertexColors(
    buildLoftedArmorGeo(
      [
        { y: 0.0, rx: 0.37, rz: 0.36, sideFlare: 0.08 },
        { y: 0.055, rx: 0.33, rz: 0.31, sideFlare: 0.12, frontCrest: 0.02 },
        { y: 0.115, rx: 0.22, rz: 0.20, sideFlare: 0.14 },
        { y: 0.155, rx: 0.06, rz: 0.05 },
      ],
      8,
      goldBase,
      goldRim,
      { aoStrength: 0.26, metallicSpec: 0.56 },
    ),
    1.25,
  );
  parts.push(coinMound);

  // Sculpted beveled gold bullion ingots stacked onto the mound
  const ingotOffsets: Array<[number, number, number, number, number]> = [
    [-0.14, 0.075, 0.08, 0.25, 0.32],
    [0.15, 0.070, -0.06, -0.42, -0.22],
    [0.02, 0.11, -0.10, 0.78, 0.18],
  ];
  for (let i = 0; i < ingotOffsets.length; i++) {
    const [ix, iy, iz, ry, rz] = ingotOffsets[i];
    const ingot = clampGeoVertexColors(
      buildLoftedArmorGeo(
        [
          { y: -0.032, rx: 0.085, rz: 0.044, sideFlare: 0.12 },
          { y: 0.0, rx: 0.072, rz: 0.038, sideFlare: 0.10 },
          { y: 0.032, rx: 0.052, rz: 0.026 },
        ],
        6,
        goldBase,
        goldRim,
        { aoStrength: 0.14, metallicSpec: 0.58 },
      ),
      1.25,
    );
    parts.push(transformGeo(ingot, ix, iy, iz, 0, ry, rz));
  }
  return mergeSculptedGeos(parts);
}

/**
 * Builds 5 clustered faceted treasure gemstones perched atop the gold hoard mound.
 */
function buildHoardGemsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const placements: Array<[number, number, number, number, number, number, number]> = [
    [0.0, 0.165, 0.02, 0.068, 0.16, 0.08, 0.05],
    [-0.14, 0.115, -0.07, 0.048, 0.12, -0.22, 0.28],
    [0.14, 0.118, 0.08, 0.050, 0.125, 0.18, -0.26],
    [-0.08, 0.105, 0.14, 0.042, 0.105, 0.32, 0.16],
    [0.12, 0.100, -0.12, 0.044, 0.11, -0.28, -0.18],
  ];
  for (let i = 0; i < placements.length; i++) {
    const [x, y, z, r, h, rx, rz] = placements[i];
    parts.push(transformGeo(buildFacetedGemGeo(r, h, 6), x, y, z, rx, i * 0.7, rz));
  }
  return mergeSculptedGeos(parts);
}

// ============================================================================
// 4. Custom GLSL Rising Treasure-Aura Plume Material (NormalBlending, <= 1.8)
// ============================================================================

const AURA_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform vec3 uAuraCol;
uniform vec3 uCoreCol;

varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float topFade = pow(clamp(1.0 - smoothstep(0.18, 0.94, vUv.y), 0.0, 1.0), 2.15);
  float vFade = smoothstep(0.0, 0.16, vUv.y) * topFade;
  float angle = vUv.x * 6.2831853;
  float ribbonA = 0.55 + 0.45 * sin(angle * 3.0 + uTime * 2.1 - vUv.y * 5.2);
  float ribbonB = 0.55 + 0.45 * sin(angle * 5.0 - uTime * 1.6 - vUv.y * 7.8 + 1.4);
  float wisp = clamp(ribbonA * 0.62 + ribbonB * 0.48, 0.0, 1.0);

  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float edgeSoft = smoothstep(0.06, 0.44, ndv);
  float edgeGlow = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.35) * edgeSoft;
  float coreMix = smoothstep(0.08, 0.85, wisp * 0.78 + edgeGlow * 0.45);

  vec3 rawCol = mix(uCoreCol, uAuraCol, coreMix) * (0.82 + 0.28 * wisp);
  vec3 col = min(rawCol, vec3(1.8));
  float alpha = clamp(vFade * edgeSoft * (0.14 + 0.52 * wisp + 0.18 * edgeGlow) * uIntensity, 0.0, 0.70);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

function createAuraPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: AURA_VERT,
    fragmentShader: AURA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uAuraCol: { value: new THREE.Color(1.4, 1.1, 0.35) },
      uCoreCol: { value: new THREE.Color(0.08, 0.06, 0.04) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 5. Shared Asset Registry & Pooled Chest Slot
// ============================================================================

interface ChestSharedAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  sculptedMat: THREE.MeshBasicMaterial;
  variants: readonly [
    VariantGeometrySet,
    VariantGeometrySet,
    VariantGeometrySet,
    VariantGeometrySet,
  ];
  lockGemGeo: THREE.BufferGeometry;
  hoardMoundGeo: THREE.BufferGeometry;
  hoardGemsGeo: THREE.BufferGeometry;
  auraPlumeGeo: THREE.BufferGeometry;
  moteGeo: THREE.BufferGeometry;
  riftCrownGeo: THREE.BufferGeometry;
  riftStarGeo: THREE.BufferGeometry;
}

interface ChestSlot {
  active: boolean;
  variantIdx: number;
  x: number;
  y: number;
  z: number;
  cx: number;
  cy: number;
  cz: number;
  facingYaw: number;
  phase: number;
  lidOpen: number;
  lidVel: number;
  record: DetectedChest;

  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  bandMesh: THREE.Mesh;
  lockPlateMesh: THREE.Mesh;
  lockGemMesh: THREE.Mesh;
  lockGemMat: THREE.MeshBasicMaterial;

  lidPivot: THREE.Group;
  lidShellMesh: THREE.Mesh;
  lidBandMesh: THREE.Mesh;
  lidCrestMesh: THREE.Mesh;
  lidAccentMesh: THREE.Mesh;
  lidAccentMat: THREE.MeshBasicMaterial;

  floatingCrownPivot: THREE.Group;
  floatingCrownMesh: THREE.Mesh;
  floatingStarMesh: THREE.Mesh;

  hoardGroup: THREE.Group;
  hoardMoundMesh: THREE.Mesh;
  hoardGemsMesh: THREE.Mesh;
  hoardGemsMat: THREE.MeshBasicMaterial;

  auraMesh: THREE.Mesh;
  auraMat: THREE.ShaderMaterial;

  motesGroup: THREE.Group;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// 6. ChestView Controller
// ============================================================================

export class ChestView {
  readonly root: THREE.Group;

  private readonly maxChests: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;
  private readonly maxDistanceSq: number;

  private readonly assets: ChestSharedAssets;
  private readonly slots: ChestSlot[];
  private readonly activeRecords: DetectedChest[] = [];

  // Pre-allocated typed scan buffers (zero per-frame allocations inside `update()`)
  private readonly scanX: Int32Array;
  private readonly scanY: Int32Array;
  private readonly scanZ: Int32Array;
  private readonly scanVar: Uint8Array;
  private readonly scanYawIdx: Uint8Array;
  private readonly scanDistSq: Float32Array;
  private readonly slotMatched: Uint8Array;
  private readonly scanAssigned: Uint8Array;

  private _activeCount = 0;
  private _visibleCount = 0;

  private scanTimer = 0;
  private hasScanned = false;
  private lastScanDim = -999;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;

  private hasManualOpen = false;
  private manualOpenX = 0;
  private manualOpenY = 0;
  private manualOpenZ = 0;

  private disposed = false;

  constructor(scene?: THREE.Scene, opts: ChestViewOptions = {}) {
    this.maxChests = Math.max(1, Math.floor(opts.maxChests ?? DEFAULT_MAX_CHESTS));
    this.scanRadius = Math.max(1, Math.floor(opts.scanRadius ?? DEFAULT_SCAN_RADIUS));
    this.scanYRadius = Math.max(1, Math.floor(opts.scanYRadius ?? DEFAULT_SCAN_Y_RADIUS));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? DEFAULT_SCAN_INTERVAL);
    const maxDist = Math.max(2, opts.maxDistance ?? DEFAULT_MAX_DISTANCE);
    this.maxDistanceSq = maxDist * maxDist;

    this.root = new THREE.Group();
    this.root.name = 'chest_view_root';
    if (scene) scene.add(this.root);

    this.scanX = new Int32Array(this.maxChests);
    this.scanY = new Int32Array(this.maxChests);
    this.scanZ = new Int32Array(this.maxChests);
    this.scanVar = new Uint8Array(this.maxChests);
    this.scanYawIdx = new Uint8Array(this.maxChests);
    this.scanDistSq = new Float32Array(this.maxChests);
    this.slotMatched = new Uint8Array(this.maxChests);
    this.scanAssigned = new Uint8Array(this.maxChests);

    this.assets = this.buildSharedAssets();
    this.slots = new Array(this.maxChests);
    for (let i = 0; i < this.maxChests; i++) {
      this.slots[i] = this.createPooledSlot(i);
    }
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveChests(): readonly DetectedChest[] {
    return this.activeRecords;
  }

  setOpenChest(coord: readonly [number, number, number] | null): void {
    if (coord) {
      this.hasManualOpen = true;
      this.manualOpenX = Math.floor(coord[0]);
      this.manualOpenY = Math.floor(coord[1]);
      this.manualOpenZ = Math.floor(coord[2]);
    } else {
      this.hasManualOpen = false;
    }
  }

  setChests(chests: readonly DetectedChest[], dim?: number): void {
    if (this.disposed) return;
    const count = Math.min(this.maxChests, chests.length);
    this.activeRecords.length = 0;

    for (let i = 0; i < this.maxChests; i++) {
      const slot = this.slots[i];
      if (i < count) {
        const c = chests[i];
        const vIdx = variantIndexOf(c.variant);
        const sameCoord = slot.active && slot.x === c.x && slot.y === c.y && slot.z === c.z;
        this.bindSlot(slot, c.x, c.y, c.z, vIdx, c.facingYaw, !sameCoord, c.key);
        slot.root.visible = true;
        this.activeRecords.push(slot.record);
      } else {
        this.deactivateSlot(slot);
      }
    }

    this._activeCount = count;
    this._visibleCount = count;
    if (dim !== undefined) this.lastScanDim = dim;
  }

  update(
    dt: number,
    time: number,
    world: ChestWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim = 0,
    openChestAt?: readonly [number, number, number] | null,
  ): void {
    if (this.disposed) return;

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
    const safeTime = Number.isFinite(time) ? time : 0;

    // 1. Throttled nearby chest scan (retriggers immediately on first run, dim change, or >3.5 block move)
    if (world !== null) {
      this.scanTimer += safeDt;
      const moveDx = px - this.lastScanX;
      const moveDy = py - this.lastScanY;
      const moveDz = pz - this.lastScanZ;
      const movedSq = moveDx * moveDx + moveDy * moveDy + moveDz * moveDz;

      if (
        !this.hasScanned ||
        dim !== this.lastScanDim ||
        this.scanTimer >= this.scanInterval ||
        movedSq >= SCAN_RETRIGGER_DIST_SQ
      ) {
        this.scanTimer = 0;
        this.hasScanned = true;
        this.lastScanDim = dim;
        this.lastScanX = px;
        this.lastScanY = py;
        this.lastScanZ = pz;
        const foundCount = this.scanIntoBuffers(world, px, py, pz, dim);
        this.reconcileScannedChests(foundCount);
      }
    }

    // 2. Resolve open chest target coordinate without allocating
    let hasOpen = false;
    let openX = 0;
    let openY = 0;
    let openZ = 0;
    if (openChestAt !== undefined) {
      if (openChestAt !== null) {
        hasOpen = true;
        openX = Math.floor(openChestAt[0]);
        openY = Math.floor(openChestAt[1]);
        openZ = Math.floor(openChestAt[2]);
      }
    } else if (this.hasManualOpen) {
      hasOpen = true;
      openX = this.manualOpenX;
      openY = this.manualOpenY;
      openZ = this.manualOpenZ;
    }

    // 3. Distance culling + articulated lid, treasure hoard, GLSL aura plume & sparkle motes update
    let visible = 0;
    const maxDistSq = this.maxDistanceSq;

    for (let i = 0; i < this.maxChests; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      const dx = slot.cx - px;
      const dy = slot.cy + 0.5 - py;
      const dz = slot.cz - pz;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq > maxDistSq) {
        slot.root.visible = false;
        continue;
      }

      slot.root.visible = true;
      visible++;

      const dist = Math.sqrt(distSq);
      const isOpen = hasOpen && slot.x === openX && slot.y === openY && slot.z === openZ;
      const theme = CHEST_THEMES[CHEST_VARIANTS[slot.variantIdx]];

      // Target lid open state: full lift when open, subtle proximity unlatch within 4.5 blocks
      let targetOpen = 0;
      if (isOpen) {
        targetOpen = 1.0;
      } else if (dist < 4.5) {
        targetOpen = smoothstep(4.5, 1.35, dist) * 0.16;
      }

      // Critically-damped spring/smooth approach with subtle weighty overshoot on open snap
      if (safeDt > 0) {
        const rate = targetOpen > slot.lidOpen ? 9.5 : 7.5;
        const step = 1 - Math.exp(-rate * safeDt);
        const prev = slot.lidOpen;
        slot.lidOpen = clamp(lerp(slot.lidOpen, targetOpen, step), 0, 1);
        slot.lidVel = (slot.lidOpen - prev) / Math.max(0.001, safeDt);
      }

      const openVal = slot.lidOpen;
      const breathe = Math.sin(safeTime * 2.4 + slot.phase);
      const openOvershoot = Math.sin(openVal * Math.PI) * 0.055 * (slot.lidVel > 0.05 ? 1 : 0);
      slot.lidPivot.rotation.x = -(openVal * LID_OPEN_MAX_ANGLE + openOvershoot);

      // Pulsing HDR front lock crystal & lid accent (strictly <= CHEST_MAX_HDR)
      const proxBoost = dist < 6.0 ? smoothstep(6.0, 1.5, dist) * 0.22 : 0;
      const lockPulse = 0.74 + 0.16 * breathe + proxBoost + openVal * 0.24;
      setClampedRGB(
        slot.lockGemMat.color,
        theme.lockHdr[0] * lockPulse,
        theme.lockHdr[1] * lockPulse,
        theme.lockHdr[2] * lockPulse,
        CHEST_MAX_HDR,
      );

      const accentPulse = 0.68 + 0.18 * Math.sin(safeTime * 2.9 + slot.phase + 0.9) + openVal * 0.26;
      setClampedRGB(
        slot.lidAccentMat.color,
        theme.lockHdr[0] * accentPulse,
        theme.lockHdr[1] * accentPulse,
        theme.lockHdr[2] * accentPulse,
        CHEST_MAX_HDR,
      );

      // Rift floating astral crescent crown gentle hover & precessing tilt
      if (slot.variantIdx === 3) {
        slot.floatingCrownPivot.visible = true;
        slot.floatingCrownPivot.position.y = 0.56 + Math.sin(safeTime * 2.2 + slot.phase) * 0.032;
        slot.floatingCrownPivot.rotation.y = safeTime * 0.85 + slot.phase;
        slot.floatingCrownPivot.rotation.z = Math.sin(safeTime * 1.6 + slot.phase) * 0.12;
      } else {
        slot.floatingCrownPivot.visible = false;
      }

      // Interior treasure hoard, GLSL rising aura plume & 6 sparkle motes
      const showInterior = openVal > 0.015;
      slot.hoardGroup.visible = showInterior;
      if (showInterior) {
        const hoardReveal = smoothstep(0.015, 0.42, openVal);
        slot.hoardGroup.scale.set(
          0.92 + 0.08 * hoardReveal,
          0.55 + 0.45 * hoardReveal,
          0.92 + 0.08 * hoardReveal,
        );
        const gemShimmer = 0.76 + 0.20 * Math.sin(safeTime * 3.8 + slot.phase) + openVal * 0.18;
        setClampedRGB(
          slot.hoardGemsMat.color,
          theme.auraHdr[0] * gemShimmer,
          theme.auraHdr[1] * gemShimmer,
          theme.auraHdr[2] * gemShimmer,
          CHEST_MAX_HDR,
        );
      }

      const auraIntensity = openVal > 0.02 ? smoothstep(0.02, 0.88, openVal) : 0;
      slot.auraMesh.visible = auraIntensity > 0.01;
      if (slot.auraMesh.visible) {
        const u = slot.auraMat.uniforms;
        u.uTime.value = safeTime + slot.phase;
        u.uIntensity.value = auraIntensity;
        setClampedRGB(
          u.uAuraCol.value as THREE.Color,
          theme.auraHdr[0],
          theme.auraHdr[1],
          theme.auraHdr[2],
          CHEST_MAX_HDR,
        );
        (u.uCoreCol.value as THREE.Color).setRGB(
          theme.coreDark[0],
          theme.coreDark[1],
          theme.coreDark[2],
        );
        slot.auraMesh.scale.set(0.84 + 0.24 * auraIntensity, 0.36 + 0.74 * auraIntensity, 0.84 + 0.24 * auraIntensity);
        slot.auraMesh.rotation.y = safeTime * 0.45 + slot.phase;
      }

      const showMotes = openVal > 0.04;
      slot.motesGroup.visible = showMotes;
      if (showMotes) {
        const moteAmp = smoothstep(0.04, 0.72, openVal);
        setClampedRGB(
          slot.moteMat.color,
          theme.auraHdr[0] * (0.85 + 0.15 * moteAmp),
          theme.auraHdr[1] * (0.85 + 0.15 * moteAmp),
          theme.auraHdr[2] * (0.85 + 0.15 * moteAmp),
          CHEST_MAX_HDR,
        );
        slot.moteMat.opacity = clamp(0.25 + 0.65 * moteAmp, 0, 0.9);
        for (let m = 0; m < MOTE_COUNT; m++) {
          const mote = slot.motes[m];
          const cycle = (safeTime * (0.42 + (m % 3) * 0.09) + m / MOTE_COUNT + slot.phase * 0.15) % 1;
          const orbA = cycle * Math.PI * 2.4 + m * 1.0472 + slot.phase;
          const orbR = (0.14 + 0.20 * Math.sin(cycle * Math.PI)) * (0.7 + 0.3 * moteAmp);
          const s = Math.sin(cycle * Math.PI) * (0.55 + 0.65 * moteAmp);
          mote.position.set(
            Math.cos(orbA) * orbR,
            1.08 + cycle * (0.55 + 0.62 * moteAmp),
            Math.sin(orbA) * orbR,
          );
          mote.rotation.set(safeTime * 2.2 + m, safeTime * 2.8 + m * 0.7, 0);
          mote.scale.setScalar(Math.max(0.001, s));
        }
      }
    }

    this._visibleCount = visible;
  }

  clear(): void {
    this.activeRecords.length = 0;
    for (let i = 0; i < this.maxChests; i++) {
      this.deactivateSlot(this.slots[i]);
    }
    this._activeCount = 0;
    this._visibleCount = 0;
    this.hasScanned = false;
    this.scanTimer = 0;
    this.hasManualOpen = false;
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
  // Internal Zero-Allocation Scanning & Pool Management
  // ==========================================================================

  private scanIntoBuffers(
    world: ChestWorldReader,
    px: number,
    py: number,
    pz: number,
    dim: number,
  ): number {
    const cap = this.maxChests;
    const r = this.scanRadius;
    const rY = this.scanYRadius;
    const bx = Math.floor(px);
    const by = Math.floor(py);
    const bz = Math.floor(pz);
    const yMin = Math.max(0, by - rY);
    const yMax = by + rY;

    let count = 0;
    let worstIdx = 0;
    let worstDistSq = -1;

    for (let y = yMin; y <= yMax; y++) {
      const dy = y + 0.5 - py;
      const dy2 = dy * dy;
      for (let z = bz - r; z <= bz + r; z++) {
        const dz = z + 0.5 - pz;
        const dz2 = dz * dz;
        for (let x = bx - r; x <= bx + r; x++) {
          if (world.getBlock(x, y, z) !== CHEST_BLOCK_ID) continue;
          const dx = x + 0.5 - px;
          const d2 = dx * dx + dy2 + dz2;

          if (count < cap) {
            const idx = count++;
            this.scanX[idx] = x;
            this.scanY[idx] = y;
            this.scanZ[idx] = z;
            this.scanVar[idx] = classifyChestVariantIdx(world, x, y, z, dim);
            this.scanYawIdx[idx] = detectChestFacingIdx(world, x, y, z);
            this.scanDistSq[idx] = d2;
            if (d2 > worstDistSq) {
              worstDistSq = d2;
              worstIdx = idx;
            }
          } else if (d2 < worstDistSq) {
            this.scanX[worstIdx] = x;
            this.scanY[worstIdx] = y;
            this.scanZ[worstIdx] = z;
            this.scanVar[worstIdx] = classifyChestVariantIdx(world, x, y, z, dim);
            this.scanYawIdx[worstIdx] = detectChestFacingIdx(world, x, y, z);
            this.scanDistSq[worstIdx] = d2;

            // Recompute worst slot in-place (cap <= 16 so trivial & zero-alloc)
            worstDistSq = this.scanDistSq[0];
            worstIdx = 0;
            for (let k = 1; k < cap; k++) {
              if (this.scanDistSq[k] > worstDistSq) {
                worstDistSq = this.scanDistSq[k];
                worstIdx = k;
              }
            }
          }
        }
      }
    }

    return count;
  }

  private reconcileScannedChests(foundCount: number): void {
    const cap = this.maxChests;
    for (let i = 0; i < cap; i++) {
      this.slotMatched[i] = 0;
      this.scanAssigned[i] = 0;
    }

    // Pass 1: preserve existing active slots at matching (x, y, z) to keep lid animation smooth
    for (let s = 0; s < cap; s++) {
      const slot = this.slots[s];
      if (!slot.active) continue;
      for (let f = 0; f < foundCount; f++) {
        if (this.scanAssigned[f]) continue;
        if (slot.x === this.scanX[f] && slot.y === this.scanY[f] && slot.z === this.scanZ[f]) {
          this.slotMatched[s] = 1;
          this.scanAssigned[f] = 1;
          // Refresh variant/facing in place without resetting lidOpen or reallocating key
          const vIdx = this.scanVar[f];
          const yaw = FACING_YAWS[this.scanYawIdx[f]];
          if (slot.variantIdx !== vIdx || slot.facingYaw !== yaw) {
            this.bindSlot(slot, slot.x, slot.y, slot.z, vIdx, yaw, false, slot.record.key);
          }
          break;
        }
      }
    }

    // Pass 2: deactivate unmatched slots
    for (let s = 0; s < cap; s++) {
      if (this.slots[s].active && !this.slotMatched[s]) {
        this.deactivateSlot(this.slots[s]);
      }
    }

    // Pass 3: assign newly discovered chests to free slots
    let nextSlot = 0;
    for (let f = 0; f < foundCount; f++) {
      if (this.scanAssigned[f]) continue;
      while (nextSlot < cap && this.slots[nextSlot].active) nextSlot++;
      if (nextSlot >= cap) break;
      const x = this.scanX[f];
      const y = this.scanY[f];
      const z = this.scanZ[f];
      this.bindSlot(
        this.slots[nextSlot],
        x,
        y,
        z,
        this.scanVar[f],
        FACING_YAWS[this.scanYawIdx[f]],
        true,
      );
      nextSlot++;
    }

    // Rebuild activeRecords view array in place (zero new record objects)
    this.activeRecords.length = 0;
    for (let s = 0; s < cap; s++) {
      if (this.slots[s].active) {
        this.activeRecords.push(this.slots[s].record);
      }
    }
    this._activeCount = this.activeRecords.length;
  }

  private bindSlot(
    slot: ChestSlot,
    x: number,
    y: number,
    z: number,
    variantIdx: number,
    facingYaw: number,
    resetAnim: boolean,
    existingKey?: string,
  ): void {
    const coordChanged = !slot.active || slot.x !== x || slot.y !== y || slot.z !== z;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.cx = x + 0.5;
    slot.cy = y;
    slot.cz = z + 0.5;
    slot.facingYaw = facingYaw;
    slot.phase = phaseFromCoord(x, y, z);

    if (resetAnim) {
      slot.lidOpen = 0;
      slot.lidVel = 0;
      slot.lidPivot.rotation.x = 0;
      slot.hoardGroup.visible = false;
      slot.auraMesh.visible = false;
      slot.motesGroup.visible = false;
    }

    if (slot.variantIdx !== variantIdx) {
      slot.variantIdx = variantIdx;
      const vGeos = this.assets.variants[variantIdx];
      slot.bodyMesh.geometry = vGeos.bodyGeo;
      slot.bandMesh.geometry = vGeos.bandGeo;
      slot.lidShellMesh.geometry = vGeos.lidGeo;
      slot.lidBandMesh.geometry = vGeos.lidBandGeo;
      slot.lidCrestMesh.geometry = vGeos.lidCrestGeo;
      slot.lidAccentMesh.geometry = vGeos.lidAccentGeo;
      slot.lockPlateMesh.geometry = vGeos.lockPlateGeo;
    }

    const theme = CHEST_THEMES[CHEST_VARIANTS[variantIdx]];
    setClampedRGB(slot.lockGemMat.color, theme.lockHdr[0] * 0.8, theme.lockHdr[1] * 0.8, theme.lockHdr[2] * 0.8, CHEST_MAX_HDR);
    setClampedRGB(slot.lidAccentMat.color, theme.lockHdr[0] * 0.76, theme.lockHdr[1] * 0.76, theme.lockHdr[2] * 0.76, CHEST_MAX_HDR);
    setClampedRGB(slot.hoardGemsMat.color, theme.auraHdr[0] * 0.84, theme.auraHdr[1] * 0.84, theme.auraHdr[2] * 0.84, CHEST_MAX_HDR);
    setClampedRGB(slot.moteMat.color, theme.auraHdr[0] * 0.88, theme.auraHdr[1] * 0.88, theme.auraHdr[2] * 0.88, CHEST_MAX_HDR);

    slot.floatingCrownPivot.visible = variantIdx === 3;

    slot.root.position.set(slot.cx, slot.cy, slot.cz);
    slot.root.rotation.set(0, facingYaw, 0);

    // Mutate pre-allocated DetectedChest record in place
    if (existingKey !== undefined) {
      slot.record.key = existingKey;
    } else if (coordChanged) {
      slot.record.key = `chest:${x},${y},${z}`;
    }
    slot.record.variant = CHEST_VARIANTS[variantIdx];
    slot.record.x = x;
    slot.record.y = y;
    slot.record.z = z;
    slot.record.cx = slot.cx;
    slot.record.cy = slot.cy;
    slot.record.cz = slot.cz;
    slot.record.facingYaw = facingYaw;
  }

  private deactivateSlot(slot: ChestSlot): void {
    slot.active = false;
    slot.lidOpen = 0;
    slot.lidVel = 0;
    slot.lidPivot.rotation.x = 0;
    slot.root.visible = false;
    slot.hoardGroup.visible = false;
    slot.auraMesh.visible = false;
    slot.motesGroup.visible = false;
    slot.floatingCrownPivot.visible = false;
  }

  // ==========================================================================
  // Asset Construction & Slot Pooling
  // ==========================================================================

  private buildSharedAssets(): ChestSharedAssets {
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

    const buildTracked = (v: ChestVariant): VariantGeometrySet => {
      const s = buildVariantGeometries(CHEST_THEMES[v]);
      tg(s.bodyGeo);
      tg(s.bandGeo);
      tg(s.lidGeo);
      tg(s.lidBandGeo);
      tg(s.lidCrestGeo);
      tg(s.lidAccentGeo);
      tg(s.lockPlateGeo);
      return s;
    };

    const variants: [
      VariantGeometrySet,
      VariantGeometrySet,
      VariantGeometrySet,
      VariantGeometrySet,
    ] = [
      buildTracked('overworld'),
      buildTracked('dungeon'),
      buildTracked('hollow'),
      buildTracked('rift'),
    ];

    const lockGemGeo = tg(buildFacetedGemGeo(0.056, 0.118, 6));
    const hoardMoundGeo = tg(buildHoardMoundGeo());
    const hoardGemsGeo = tg(buildHoardGemsGeo());
    const auraPlumeGeo = tg(buildAuraPlumeGeo(0.30, 0.48, 1.16, 16, 6));
    const moteGeo = tg(buildSparkleMoteGeo(0.032));
    const riftCrownGeo = tg(
      buildRiftFloatingCrownGeo(CHEST_THEMES.rift.bandBase, CHEST_THEMES.rift.bandRim),
    );
    const riftStarGeo = tg(buildFacetedGemGeo(0.044, 0.115, 6));

    return {
      geos,
      mats,
      sculptedMat,
      variants,
      lockGemGeo,
      hoardMoundGeo,
      hoardGemsGeo,
      auraPlumeGeo,
      moteGeo,
      riftCrownGeo,
      riftStarGeo,
    };
  }

  private createPooledSlot(index: number): ChestSlot {
    const a = this.assets;
    const v0 = a.variants[0];
    const t0 = CHEST_THEMES.overworld;

    const root = new THREE.Group();
    root.name = `chest_slot_${index}`;
    root.visible = false;
    this.root.add(root);

    const bodyMesh = new THREE.Mesh(v0.bodyGeo, a.sculptedMat);
    bodyMesh.name = 'chest_body';
    root.add(bodyMesh);

    const bandMesh = new THREE.Mesh(v0.bandGeo, a.sculptedMat);
    bandMesh.name = 'chest_bands';
    root.add(bandMesh);

    const lockPlateMesh = new THREE.Mesh(v0.lockPlateGeo, a.sculptedMat);
    lockPlateMesh.name = 'chest_lock_plate';
    root.add(lockPlateMesh);

    const lockGemMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(lockGemMat.color, t0.lockHdr[0] * 0.8, t0.lockHdr[1] * 0.8, t0.lockHdr[2] * 0.8, CHEST_MAX_HDR);

    const lockGemMesh = new THREE.Mesh(a.lockGemGeo, lockGemMat);
    lockGemMesh.name = 'chest_lock_gem';
    lockGemMesh.position.set(0, 0.80, 0.578);
    root.add(lockGemMesh);

    // True articulated hinged vault lid pivot along the rear top rim
    const lidPivot = new THREE.Group();
    lidPivot.name = 'chest_lid_pivot';
    lidPivot.position.set(0, 1.018, -0.505);
    root.add(lidPivot);

    const lidShellMesh = new THREE.Mesh(v0.lidGeo, a.sculptedMat);
    lidShellMesh.name = 'chest_lid_shell';
    lidPivot.add(lidShellMesh);

    const lidBandMesh = new THREE.Mesh(v0.lidBandGeo, a.sculptedMat);
    lidBandMesh.name = 'chest_lid_bands';
    lidPivot.add(lidBandMesh);

    const lidCrestMesh = new THREE.Mesh(v0.lidCrestGeo, a.sculptedMat);
    lidCrestMesh.name = 'chest_lid_crest';
    lidPivot.add(lidCrestMesh);

    const lidAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(lidAccentMat.color, t0.lockHdr[0] * 0.76, t0.lockHdr[1] * 0.76, t0.lockHdr[2] * 0.76, CHEST_MAX_HDR);

    const lidAccentMesh = new THREE.Mesh(v0.lidAccentGeo, lidAccentMat);
    lidAccentMesh.name = 'chest_lid_accent';
    lidPivot.add(lidAccentMesh);

    // Floating miniature astral crescent crown (active for `rift` chests)
    const floatingCrownPivot = new THREE.Group();
    floatingCrownPivot.name = 'chest_rift_crown';
    floatingCrownPivot.position.set(0, 0.56, 0.515);
    floatingCrownPivot.visible = false;
    lidPivot.add(floatingCrownPivot);

    const floatingCrownMesh = new THREE.Mesh(a.riftCrownGeo, a.sculptedMat);
    floatingCrownPivot.add(floatingCrownMesh);

    const floatingStarMesh = new THREE.Mesh(a.riftStarGeo, lidAccentMat);
    floatingStarMesh.position.set(0, 0.06, 0);
    floatingCrownPivot.add(floatingStarMesh);

    // Interior sculpted treasure hoard (tucked safely inside closed domed lid at y = 1.012)
    const hoardGroup = new THREE.Group();
    hoardGroup.name = 'chest_hoard';
    hoardGroup.position.set(0, 1.012, 0);
    hoardGroup.visible = false;
    root.add(hoardGroup);

    const hoardMoundMesh = new THREE.Mesh(a.hoardMoundGeo, a.sculptedMat);
    hoardGroup.add(hoardMoundMesh);

    const hoardGemsMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(hoardGemsMat.color, t0.auraHdr[0] * 0.84, t0.auraHdr[1] * 0.84, t0.auraHdr[2] * 0.84, CHEST_MAX_HDR);

    const hoardGemsMesh = new THREE.Mesh(a.hoardGemsGeo, hoardGemsMat);
    hoardGroup.add(hoardGemsMesh);

    // Custom GLSL NormalBlending rising treasure-aura plume
    const auraMat = this.trackMat(createAuraPlumeMaterial());
    const auraMesh = new THREE.Mesh(a.auraPlumeGeo, auraMat);
    auraMesh.name = 'chest_aura_plume';
    auraMesh.position.set(0, 1.02, 0);
    auraMesh.visible = false;
    root.add(auraMesh);

    // 6 rising faceted treasure-sparkle motes
    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(moteMat.color, t0.auraHdr[0] * 0.88, t0.auraHdr[1] * 0.88, t0.auraHdr[2] * 0.88, CHEST_MAX_HDR);

    const motesGroup = new THREE.Group();
    motesGroup.name = 'chest_motes';
    motesGroup.visible = false;
    root.add(motesGroup);

    const motes: THREE.Mesh[] = new Array(MOTE_COUNT);
    for (let m = 0; m < MOTE_COUNT; m++) {
      const mote = new THREE.Mesh(a.moteGeo, moteMat);
      mote.position.set(0, 1.1, 0);
      motesGroup.add(mote);
      motes[m] = mote;
    }

    return {
      active: false,
      variantIdx: 0,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0,
      cz: 0.5,
      facingYaw: 0,
      phase: 0,
      lidOpen: 0,
      lidVel: 0,
      record: {
        key: 'chest:0,0,0',
        variant: 'overworld',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0,
        cz: 0.5,
        facingYaw: 0,
      },
      root,
      bodyMesh,
      bandMesh,
      lockPlateMesh,
      lockGemMesh,
      lockGemMat,
      lidPivot,
      lidShellMesh,
      lidBandMesh,
      lidCrestMesh,
      lidAccentMesh,
      lidAccentMat,
      floatingCrownPivot,
      floatingCrownMesh,
      floatingStarMesh,
      hoardGroup,
      hoardMoundMesh,
      hoardGemsMesh,
      hoardGemsMat,
      auraMesh,
      auraMat,
      motesGroup,
      motes,
      moteMat,
    };
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.assets.mats.push(m);
    return m;
  }
}
