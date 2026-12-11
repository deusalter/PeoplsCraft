// Sculpted 3D Underground Cavern & Dungeon Architectural Props (`DungeonPropsView`):
// Renders four pooled, zero-allocation, proximity-reactive sculpted subterranean landmarks
// automatically detected around dungeon, mineshaft, crypt, trap, and crystal cavern anchors:
//   1. Abandoned Ore Cart & Braced Timber Mine Arch (`mine_cart_arch`, height ~2.68m):
//      - 4 beveled weathered-oak railway sleepers seated flush at y = 0.0 carrying parallel
//        beveled forged-steel rails and tie spikes.
//      - Faceted iron-bound wooden ore cart with 4 sculpted flanged wheels on the rails, an
//        OPEN-TOP 4-wall flared hopper with proud exterior riveted iron straps, heaped dark-ore
//        rubble, burnished gold/iron nuggets, and glowing cyan crystal shards.
//      - Heavy chamfered timber mine-shaft support arch with stone/iron foot collars, diagonal
//        mortise knee-braces, overhead crossbeam, and a pendulum-swaying brass miner's oil lantern
//        with a warm flickering amber flame.
//   2. Catacomb Sarcophagus & Pale Crypt Braziers (`crypt_sarcophagus`, height ~1.76m):
//      - Stepped octagonal-chamfered aged-limestone base supporting a carved Gothic casket with
//        recessed pointed-arch colonnade reliefs, dark mortar shadows, and a pitched beveled lid
//        crowned by a raised cross-hilted stone longsword and heraldic kite shield relief.
//      - Twin flanking fluted limestone & curved dark-iron tripod braziers with open ribbed bowls,
//        spectral ember beds, and animated 3-petal pale-cyan ghostfire flames.
//   3. Dungeon Rune Trap Pylon (`trap_ward_pylon`, height ~2.58m):
//      - Stepped dark-slate & iron plinth anchoring a tapered 6-sided fractured slate obelisk with
//        chipped notches, iron ward collars, recessed crimson-amber warning runes, and a hovering
//        fractured obsidian-crimson ward crystal.
//      - Two tilted counter-rotating dark-iron & crimson-inlaid octagonal rune rings plus a custom
//        GLSL ward pulse aura (`WARD_RING_FRAG`) that accelerate and brighten dramatically when
//        the player steps within `DUNGEON_PROP_PROXIMITY_RADIUS` (7.0 blocks).
//   4. Subterranean Crystal Mana Font (`mana_wellspring`, height ~2.38m):
//      - Tiered dark-slate & amethyst-veined octagonal pedestal supporting an OPEN-RIM hollow
//        crystalline sanctuary bowl flanked by 6 clustered multi-spire cyan & violet crystal
//        outcrops and a central carved crystal spire fountainhead.
//      - Custom GLSL swirling bioluminescent cyan-violet spring water (`WELLSPRING_WATER_FRAG`)
//        visible cleanly inside the open basin rim, plus 8 rising glowing faceted mana droplets
//        climbing helical paths that accelerate and brighten smoothly on player approach.
//
// Craft & performance invariants:
//   - 100% lofted, curved, faceted & vertex-shaded geometry (zero raw cubic primitives).
//   - NormalBlending strictly on every material; strictly clamped HDR <= 1.8 (`DUNGEON_PROP_MAX_HDR`).
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) keeping colors finite in [0, 1].
//   - Every mesh has >= 12 vertices with valid finite positions & normals; local minY === 0.0.
//   - Zero per-frame heap allocations inside `update()` via pre-allocated typed scan buffers & slots.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { B, T_BOX, T_SOLID } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types, Constants & Anchor Classification
// ============================================================================

export type DungeonPropKind =
  | 'mine_cart_arch'
  | 'crypt_sarcophagus'
  | 'trap_ward_pylon'
  | 'mana_wellspring';

export const DUNGEON_PROP_MAX_HDR = 1.8;
export const DUNGEON_PROP_PROXIMITY_RADIUS = 7.0;

export const DUNGEON_PROP_KINDS: readonly DungeonPropKind[] = [
  'mine_cart_arch',
  'crypt_sarcophagus',
  'trap_ward_pylon',
  'mana_wellspring',
] as const;

export const DUNGEON_ANCHOR_BLOCK_IDS: Readonly<Record<DungeonPropKind, readonly number[]>> = {
  mine_cart_arch: [B.coal_ore, B.iron_ore, B.gold_ore, B.charred_planks],
  crypt_sarcophagus: [B.bone_block, B.moss_stone, B.mossy_bricks, B.stone_bricks],
  trap_ward_pylon: [B.deepstone, B.wardstone, B.ash_mine, B.ward_turret],
  mana_wellspring: [B.mana_ore, B.lumenite_ore, B.crystal_cyan, B.crystal_violet, B.glowshroom],
};

export interface DungeonPropWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface DetectedDungeonProp {
  key: string; // `${kind}:${x},${y},${z}`
  kind: DungeonPropKind;
  x: number;
  y: number;
  z: number;
  cx: number;
  cy: number;
  cz: number;
  yaw: number;
  seed: number;
}

export interface DungeonPropsViewOptions {
  maxProps?: number; // default 12
  scanRadius?: number; // default 20
  scanYRadius?: number; // default 6
  scanInterval?: number; // default 0.45
}

const TAU = Math.PI * 2;
const KIND_COUNT = DUNGEON_PROP_KINDS.length; // 4
const MANA_DROPLET_COUNT = 8;

const BLOCK_ID_TO_KIND_IDX = new Int8Array(256);
BLOCK_ID_TO_KIND_IDX.fill(-1);
const BLOCK_ID_TO_KIND: (DungeonPropKind | null)[] = new Array<DungeonPropKind | null>(256).fill(null);

for (let ki = 0; ki < KIND_COUNT; ki++) {
  const kind = DUNGEON_PROP_KINDS[ki];
  const ids = DUNGEON_ANCHOR_BLOCK_IDS[kind];
  for (let j = 0; j < ids.length; j++) {
    const bid = ids[j];
    if (bid > 0 && bid < 256) {
      BLOCK_ID_TO_KIND_IDX[bid] = ki;
      BLOCK_ID_TO_KIND[bid] = kind;
    }
  }
}

export function classifyDungeonAnchor(blockId: number): DungeonPropKind | null {
  if (!Number.isInteger(blockId) || blockId <= 0 || blockId >= 256) return null;
  return BLOCK_ID_TO_KIND[blockId];
}

export function isDungeonAnchorBlock(blockId: number): boolean {
  return classifyDungeonAnchor(blockId) !== null;
}

function kindIndex(kind: DungeonPropKind): number {
  switch (kind) {
    case 'mine_cart_arch':
      return 0;
    case 'crypt_sarcophagus':
      return 1;
    case 'trap_ward_pylon':
      return 2;
    case 'mana_wellspring':
      return 3;
  }
}

/**
 * Smoothly ramps proximity reactivity from `0.0` (at `dist >= radius`) up to `1.0` (at `dist <= 0`).
 * C1 smoothstep curve across `[0, radius]`; returns `0` for `NaN`/`Infinity`.
 */
export function computeProximityFactor(
  dist: number,
  radius = DUNGEON_PROP_PROXIMITY_RADIUS,
): number {
  if (!Number.isFinite(dist)) return 0;
  const safeDist = Math.max(0, dist);
  const safeRadius = Number.isFinite(radius) ? radius : DUNGEON_PROP_PROXIMITY_RADIUS;
  if (safeRadius <= 0) return safeDist <= 0 ? 1 : 0;
  if (safeDist >= safeRadius) return 0;
  const u = clamp(1 - safeDist / safeRadius, 0, 1);
  return u * u * (3 - 2 * u);
}

function anchorTopOffset(blockId: number): number {
  if (blockId <= 0 || blockId >= 256) return 1.0;
  if (T_SOLID[blockId] !== 1) return 0.0;
  const top16 = T_BOX[blockId * 6 + 4];
  return top16 > 0 && top16 <= 16 ? top16 / 16 : 1.0;
}

export function scanNearbyDungeonProps(
  world: DungeonPropWorldReader,
  px: number,
  py: number,
  pz: number,
  maxProps = 12,
  scanR = 20,
  scanY = 6,
): DetectedDungeonProp[] {
  const cap = Number.isFinite(maxProps) ? Math.floor(maxProps) : 12;
  const r = Number.isFinite(scanR) ? Math.floor(scanR) : 20;
  const ry = Number.isFinite(scanY) ? Math.floor(scanY) : 6;
  if (cap <= 0 || r < 0 || ry < 0) return [];

  const safePx = Number.isFinite(px) ? px : 0;
  const safePy = Number.isFinite(py) ? py : 0;
  const safePz = Number.isFinite(pz) ? pz : 0;

  const x0 = Math.floor(safePx);
  const y0 = Math.floor(safePy);
  const z0 = Math.floor(safePz);

  interface Cand {
    kindIdx: number;
    distSq: number;
    x: number;
    y: number;
    z: number;
    cx: number;
    cy: number;
    cz: number;
    yaw: number;
    seed: number;
  }

  const cands: Cand[] = [];
  const usedCell = new Set<string>();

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

        // Require clear subterranean headroom above anchor (y+1 and y+2 are air)
        if (world.getBlock(bx, by + 1, bz) !== 0) continue;
        if (world.getBlock(bx, by + 2, bz) !== 0) continue;

        const cellKey = `${bx},${by},${bz}`;
        if (usedCell.has(cellKey)) continue;
        usedCell.add(cellKey);

        const seed = hash01(bx, by, bz, id * 59 + 4127);
        const cx = bx + 0.5;
        const cy = by + anchorTopOffset(id);
        const cz = bz + 0.5;
        const ddx = cx - safePx;
        const ddy = cy - safePy;
        const ddz = cz - safePz;
        const distSq = ddx * ddx + ddy * ddy + ddz * ddz;
        const yaw = (Math.floor(seed * 8) * Math.PI) / 4;

        cands.push({
          kindIdx: kIdx,
          distSq,
          x: bx,
          y: by,
          z: bz,
          cx,
          cy,
          cz,
          yaw,
          seed,
        });
      }
    }
  }

  cands.sort((a, b) => {
    if (a.distSq !== b.distSq) return a.distSq - b.distSq;
    if (a.y !== b.y) return a.y - b.y;
    if (a.x !== b.x) return a.x - b.x;
    return a.z - b.z;
  });

  const out: DetectedDungeonProp[] = [];
  for (let i = 0; i < cands.length && out.length < cap; i++) {
    const c = cands[i];
    const kind = DUNGEON_PROP_KINDS[c.kindIdx];
    out.push({
      key: `${kind}:${c.x},${c.y},${c.z}`,
      kind,
      x: c.x,
      y: c.y,
      z: c.z,
      cx: c.cx,
      cy: c.cy,
      cz: c.cz,
      yaw: c.yaw,
      seed: c.seed,
    });
  }

  return out;
}

// ============================================================================
// 2. Sculpted Geometry & Explicit sRGB->Linear Vertex Color Helpers
// ============================================================================

const SCRATCH_M4 = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_COLOR = new THREE.Color();

/**
 * Decodes sRGB vertex colors to linear light space via `Math.pow(c, 2.2)` and clamps strictly
 * to `[0, 1]` so dark wrought iron, weathered mineshaft oak, aged Gothic limestone, dark slate,
 * and deep crystal bases stay moody and legible under ACES Filmic.
 */
function decodeSrgbVertexColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    const raw = arr[i];
    const s = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
    arr[i] = clamp(Math.pow(s, 2.2), 0, 1);
  }
  cAttr.needsUpdate = true;
  return geo;
}

function clampLinearVertexColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    const raw = arr[i];
    arr[i] = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
  }
  cAttr.needsUpdate = true;
  return geo;
}

function ensureNonIndexedValid(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  if (!geo.attributes.normal) geo.computeVertexNormals();

  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  const pArr = pAttr.array as Float32Array;
  const nArr = nAttr.array as Float32Array;

  for (let i = 0; i < pArr.length; i++) {
    if (!Number.isFinite(pArr[i])) pArr[i] = 0;
  }
  for (let i = 0; i < nArr.length; i += 3) {
    const nx = nArr[i];
    const ny = nArr[i + 1];
    const nz = nArr[i + 2];
    if (
      !Number.isFinite(nx) ||
      !Number.isFinite(ny) ||
      !Number.isFinite(nz) ||
      (nx === 0 && ny === 0 && nz === 0)
    ) {
      nArr[i] = 0;
      nArr[i + 1] = 1;
      nArr[i + 2] = 0;
    }
  }
  pAttr.needsUpdate = true;
  nAttr.needsUpdate = true;
  return geo;
}

function clampGeoMinY(geo: THREE.BufferGeometry, floorY = 0): THREE.BufferGeometry {
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  let touched = false;
  for (let i = 1; i < arr.length; i += 3) {
    if (arr[i] < floorY) {
      arr[i] = floorY;
      touched = true;
    }
  }
  if (touched) {
    pAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }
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
  SCRATCH_POS.set(tx, ty, tz);
  SCRATCH_EULER.set(rx, ry, rz, 'YXZ');
  SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
  SCRATCH_SCALE.set(sx, sy, sz);
  SCRATCH_M4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
  geo.applyMatrix4(SCRATCH_M4);
  return geo;
}

function mergeSculptedGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let hasUv = false;
  for (let i = 0; i < parts.length; i++) {
    parts[i] = ensureNonIndexedValid(parts[i]);
    totalVerts += parts[i].attributes.position.count;
    if (parts[i].attributes.uv) hasUv = true;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const uv = hasUv ? new Float32Array(totalVerts * 2) : null;
  let off = 0;

  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute | undefined;
    const uAttr = g.attributes.uv as THREE.BufferAttribute | undefined;
    const count = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (cAttr) {
      col.set(cAttr.array as Float32Array, off * 3);
    } else {
      col.fill(1, off * 3, (off + count) * 3);
    }
    if (uv && uAttr) {
      uv.set(uAttr.array as Float32Array, off * 2);
    }
    off += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

function buildSculptedLoft(
  rings: readonly LoftRing[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const geo = ensureNonIndexedValid(buildLoftedArmorGeo(rings, sides, base, rim, opts));
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

interface FlutedRing {
  y: number;
  rx: number;
  rz: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

function buildFlutedLoftGeo(
  rings: readonly FlutedRing[],
  sides: number,
  fluteLobes: number,
  base: RGB,
  rim: RGB,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fAmp = ring.fluteAmp ?? 0;
    const twist = ring.twist ?? 0;
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist;
      const flute = fAmp !== 0 ? 1 + fAmp * Math.cos(u * TAU * fluteLobes) : 1;
      positions.push(
        xOff + Math.sin(a) * ring.rx * flute,
        ring.y,
        zOff + Math.cos(a) * ring.rz * flute,
      );
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowA + sn, rowB + s);
      indices.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const first = rings[0];
    const cIdx = positions.length / 3;
    positions.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(cIdx, sn, s);
    }
  }

  if (capTop && nRings > 0) {
    const last = rings[nRings - 1];
    const lastRow = (nRings - 1) * sides;
    const cIdx = positions.length / 3;
    positions.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(cIdx, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.22,
    rimStrength: opts.rimStrength ?? 0.42,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Lofts an architectural chamfered beam/slab with 8 beveled corner edges and tapered
 * top & bottom bevel rings (zero raw rectangular cubes, >= 192 verts).
 */
function buildChamferedBeamGeo(
  width: number,
  height: number,
  depth: number,
  bevel: number,
  base: RGB,
  rim: RGB,
  opts: {
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const b = Math.min(bevel, hw * 0.42, hd * 0.42, height * 0.28);
  const bY = Math.min(b, height * 0.16);

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.65, 0, 0, b * 0.65];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let r = 0; r < 4; r++) {
    const y = profileY[r];
    const ins = insetXZ[r];
    const xOut = Math.max(0.002, hw - ins);
    const zOut = Math.max(0.002, hd - ins);
    const xIn = Math.max(0.001, xOut - b);
    const zIn = Math.max(0.001, zOut - b);

    const ringPts: readonly [number, number][] = [
      [-xIn, zOut],
      [xIn, zOut],
      [xOut, zIn],
      [xOut, -zIn],
      [xIn, -zOut],
      [-xIn, -zOut],
      [-xOut, -zIn],
      [-xOut, zIn],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(ringPts[s][0], y, ringPts[s][1]);
    }
  }

  for (let r = 0; r < 3; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, sn, s);
  }

  const topC = pos.length / 3;
  const lastRow = 3 * sides;
  pos.push(0, height, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.18,
    rimStrength: opts.rimStrength ?? 0.40,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Sweeps a faceted cross-section along an arbitrary 3D polyline using a parallel-transport frame
 * for iron hooks, tripod legs, arched ribs, and clawed ward prongs.
 */
function buildCurvedTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capEnds?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
  const pos: number[] = [];
  const idx: number[] = [];

  let prevTx = 0;
  let prevTy = 1;
  let prevTz = 0;
  let nx = 1;
  let ny = 0;
  let nz = 0;

  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(nPts - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    if (i === 0) {
      const refX = Math.abs(ty) < 0.85 ? 0 : 1;
      const refY = Math.abs(ty) < 0.85 ? 1 : 0;
      const refZ = 0;
      nx = ty * refZ - tz * refY;
      ny = tz * refX - tx * refZ;
      nz = tx * refY - ty * refX;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    } else {
      const dot = nx * tx + ny * ty + nz * tz;
      nx -= dot * tx;
      ny -= dot * ty;
      nz -= dot * tz;
      let nLen = Math.hypot(nx, ny, nz);
      if (nLen < 1e-4) {
        nx = prevTy * tz - prevTz * ty;
        ny = prevTz * tx - prevTx * tz;
        nz = prevTx * ty - prevTy * tx;
        nLen = Math.hypot(nx, ny, nz) || 1;
      }
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }

    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;
    const rad = radii[Math.min(i, radii.length - 1)];

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad;
      pos.push(p[0] + nx * ca + bx * sa, p[1] + ny * ca + by * sa, p[2] + nz * ca + bz * sa);
    }

    prevTx = tx;
    prevTy = ty;
    prevTz = tz;
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && nPts > 0) {
    const startC = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startC, s, sn);
    }
    const endC = pos.length / 3;
    const lastRow = (nPts - 1) * sides;
    pos.push(points[nPts - 1][0], points[nPts - 1][1], points[nPts - 1][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endC, lastRow + sn, lastRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.34,
    rimStrength: 0.44,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/** Sculpted faceted torus ring in XZ plane for forged wheels, iron collars & ward rune rings. */
function buildFacetedRingGeo(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  base: RGB,
  rim: RGB,
  srgbDecode = true,
  yScale = 1.1,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < tubularSegs; i++) {
    const phi = (i / tubularSegs) * TAU;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * TAU;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const r = majorR + minorR * cT;
      pos.push(r * cPhi, minorR * sT * yScale, r * sPhi);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    const iNext = (i + 1) % tubularSegs;
    const rowA = i * radialSegs;
    const rowB = iNext * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      idx.push(rowA + j, rowB + j, rowA + jNext);
      idx.push(rowA + jNext, rowB + j, rowB + jNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.20, metallicSpec: 0.36, rimStrength: 0.46 });
  return srgbDecode ? decodeSrgbVertexColors(geo) : clampLinearVertexColors(geo);
}

/**
 * Builds a TRUE HOLLOW OPEN-RIM polygonal basin/bowl cavity:
 * - Closed bottom underside at `yBot`
 * - Sloped outer wall (`outerRBot -> outerRTop`)
 * - Beveled top rim (`outerRTop -> innerRTop` at `yTop`) — NEVER caps the cavity!
 * - Sloped inner cavity wall (`innerRTop -> innerRBot` down to `yFloor`)
 * - Solid recessed inner cavity floor at `yFloor`
 */
function buildOpenBasinWallGeo(
  outerRBot: number,
  outerRTop: number,
  innerRBot: number,
  innerRTop: number,
  yBot: number,
  yTop: number,
  yFloor: number,
  sides: number,
  base: RGB,
  rim: RGB,
  opts: { aoStrength?: number; metallicSpec?: number; rimStrength?: number } = {},
): THREE.BufferGeometry {
  // Profile loops around the hollow wall cross-section:
  // 0: bottom outer bevel, 1: lower outer, 2: upper outer lip, 3: outer rim crown,
  // 4: inner rim crown, 5: upper inner wall, 6: lower inner cavity floor edge
  const yLip = yTop - (yTop - yBot) * 0.08;
  const yBevelBot = yBot + (yTop - yBot) * 0.08;
  const rimMid = (outerRTop - innerRTop) * 0.16;

  const profileR = [
    outerRBot * 0.94,
    outerRBot,
    outerRTop,
    outerRTop - rimMid,
    innerRTop + rimMid,
    innerRTop,
    innerRBot,
  ];
  const profileY = [yBot, yBevelBot, yLip, yTop, yTop, yLip, yFloor];
  const nRings = profileR.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const rad = profileR[r];
    const py = profileY[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + Math.PI / sides;
      pos.push(Math.sin(a) * rad, py, Math.cos(a) * rad);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  // Bottom underside cap at yBot (facing -Y)
  const botCenter = pos.length / 3;
  pos.push(0, yBot, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botCenter, sn, s);
  }

  // Recessed inner basin floor cap at yFloor (facing +Y)
  const innerRow = (nRings - 1) * sides;
  const floorCenter = pos.length / 3;
  pos.push(0, yFloor, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(floorCenter, innerRow + s, innerRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.30,
    metallicSpec: opts.metallicSpec ?? 0.22,
    rimStrength: opts.rimStrength ?? 0.44,
  });
  return decodeSrgbVertexColors(geo);
}

/**
 * Builds a sloped flared beveled wall panel along X (widthBot -> widthTop) rising along Y
 * and tilting outward along +Z by `tiltOut`, for constructing open-top ore cart hoppers.
 */
function buildFlaredWallPanelGeo(
  widthBot: number,
  widthTop: number,
  height: number,
  thick: number,
  tiltOut: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const ht = thick * 0.5;
  const hwb = widthBot * 0.5;
  const hwt = widthTop * 0.5;
  const bevelY = Math.min(0.018, height * 0.12);
  const pos: number[] = [];
  const idx: number[] = [];

  const rows: readonly [number, number, number, number][] = [
    [0, hwb - 0.012, 0, ht * 0.72],
    [bevelY, hwb, tiltOut * (bevelY / height), ht],
    [height - bevelY, hwt, tiltOut * ((height - bevelY) / height), ht],
    [height, hwt - 0.010, tiltOut, ht * 0.72],
  ];

  // 4-corner ring per height level
  for (let r = 0; r < rows.length; r++) {
    const [y, hw, zc, dz] = rows[r];
    pos.push(-hw, y, zc + dz);
    pos.push(hw, y, zc + dz);
    pos.push(hw, y, zc - dz);
    pos.push(-hw, y, zc - dz);
  }

  for (let r = 0; r < rows.length - 1; r++) {
    const a = r * 4;
    const b = (r + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(a + s, a + sn, b + s);
      idx.push(a + sn, b + sn, b + s);
    }
  }

  // Bottom cap
  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    idx.push(botC, sn, s);
  }
  // Top cap
  const topC = pos.length / 3;
  const lastRow = (rows.length - 1) * 4;
  pos.push(0, height, tiltOut);
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.28, metallicSpec: 0.16, rimStrength: 0.38 });
  return decodeSrgbVertexColors(geo);
}

/** Faceted asymmetric crystal spire with beveled base collar and sharp pyramidal apex. */
function buildCrystalSpireGeo(
  radius: number,
  height: number,
  sides: number,
  skewX: number,
  skewZ: number,
  base: RGB,
  rim: RGB,
  decodeSrgb = false,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: radius * 0.88, rz: radius * 0.88 },
    { y: height * 0.14, rx: radius * 1.04, rz: radius * 1.0, xOff: skewX * 0.14, zOff: skewZ * 0.14 },
    { y: height * 0.68, rx: radius * 0.82, rz: radius * 0.86, xOff: skewX * 0.68, zOff: skewZ * 0.68 },
    { y: height * 0.86, rx: radius * 0.44, rz: radius * 0.46, xOff: skewX * 0.88, zOff: skewZ * 0.88 },
    { y: height, rx: radius * 0.04, rz: radius * 0.04, xOff: skewX, zOff: skewZ },
  ];
  return buildSculptedLoft(rings, sides, base, rim, {
    aoStrength: decodeSrgb ? 0.22 : 0.10,
    metallicSpec: 0.36,
    decodeSrgb,
  });
}

/** Faceted displaced ore chunk / nugget (>= 72 vertices). */
function buildOreChunkGeo(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  base: RGB,
  rim: RGB,
  metallicSpec = 0.28,
): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(1, 0);
  const geo = ensureNonIndexedValid(raw);
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const vx = arr[i];
    const vy = arr[i + 1];
    const vz = arr[i + 2];
    const jitter =
      0.84 +
      0.24 * Math.sin(vx * 4.3 + seed * 11.7) * Math.cos(vy * 3.9 - seed * 7.3) +
      0.10 * Math.sin(vz * 5.1 + seed * 5.2);
    arr[i] = vx * rx * jitter;
    arr[i + 1] = vy * ry * jitter;
    arr[i + 2] = vz * rz * jitter;
  }
  pAttr.needsUpdate = true;
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.30, metallicSpec, rimStrength: 0.46 });
  return decodeSrgbVertexColors(geo);
}

/** Sculpted glowing organic flame teardrop petal (linear vertex colors in [0, 1] for HDR color mult). */
function buildFlamePetalGeo(
  radius: number,
  height: number,
  curveX = 0,
  curveZ = 0,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: radius * 0.30, rz: radius * 0.30 },
    { y: height * 0.22, rx: radius, rz: radius * 0.92, xOff: curveX * 0.16, zOff: curveZ * 0.16 },
    { y: height * 0.54, rx: radius * 0.78, rz: radius * 0.72, xOff: curveX * 0.48, zOff: curveZ * 0.48 },
    { y: height * 0.80, rx: radius * 0.38, rz: radius * 0.35, xOff: curveX * 0.80, zOff: curveZ * 0.80 },
    { y: height, rx: radius * 0.05, rz: radius * 0.05, xOff: curveX, zOff: curveZ },
  ];
  return buildSculptedLoft(rings, 6, [0.88, 0.90, 0.94], [1.0, 1.0, 1.0], {
    aoStrength: 0.08,
    metallicSpec: 0.12,
    decodeSrgb: false,
  });
}

/** Multi-ring octagonal water disc with centered UVs (0.5, 0.5) for radial wellspring ripples. */
function buildWaterSurfaceDiscGeo(
  rx: number,
  rz: number,
  yPos: number,
  radialRings: number,
  sides: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  pos.push(0, yPos, 0);
  uv.push(0.5, 0.5);

  for (let r = 1; r <= radialRings; r++) {
    const f = r / radialRings;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + Math.PI / sides;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      pos.push(sx * rx * f, yPos, cz * rz * f);
      uv.push(0.5 + sx * 0.5 * f, 0.5 + cz * 0.5 * f);
    }
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 1 + s, 1 + sn);
  }
  for (let r = 1; r < radialRings; r++) {
    const rowA = 1 + (r - 1) * sides;
    const rowB = 1 + r * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  return geo;
}

/** Horizontal annular rune-aura disc (`u` = angle 0..1, `v` = radial 0..1) for `WARD_RING_FRAG`. */
function buildWardAuraAnnulusGeo(
  innerR: number,
  outerR: number,
  yPos: number,
  segs = 32,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * innerR, yPos, sa * innerR);
    uv.push(u, 0);
    pos.push(ca * outerR, yPos, sa * outerR);
    uv.push(u, 1);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    idx.push(a, c, b);
    idx.push(b, c, d);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 3. Custom GLSL Shaders (NormalBlending Strictly, Clamped <= 1.8 HDR)
// ============================================================================

const WARD_RING_VERT = /* glsl */ `
uniform float uTime;
uniform float uProximity;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 pos = position;
  float wave = sin(uv.x * 25.1327 - uTime * (2.2 + 4.8 * uProximity)) * 0.012 * (0.35 + 0.65 * uProximity);
  pos.y += wave * sin(uv.y * 3.14159);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const WARD_RING_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uProximity;
uniform vec3 uDormantColor;
uniform vec3 uAlertColor;
varying vec2 vUv;
void main() {
  float radial = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
  float speed = 0.55 + 2.45 * uProximity;
  float ang = vUv.x * 6.2831853 + uPhase;

  // Segmented arcane warning rune ticks + expanding shockwave ring
  float ticks = smoothstep(0.22, 0.78, 0.5 + 0.5 * sin(ang * 12.0 - uTime * speed * 2.2));
  float counterTicks = smoothstep(0.35, 0.85, 0.5 + 0.5 * cos(ang * 6.0 + uTime * speed * 1.5));
  float pulseWave = 0.5 + 0.5 * sin(vUv.y * 10.0 - uTime * (2.6 + 5.2 * uProximity) + uPhase);
  float innerRim = smoothstep(0.02, 0.16, vUv.y) * (1.0 - smoothstep(0.24, 0.42, vUv.y));
  float outerRim = smoothstep(0.66, 0.84, vUv.y) * (1.0 - smoothstep(0.90, 1.0, vUv.y));

  float pattern = clamp(innerRim * 0.85 + outerRim * (0.55 + 0.45 * ticks) + radial * pulseWave * (0.28 + 0.42 * counterTicks), 0.0, 1.0);
  float intensity = mix(0.46, 1.0, uProximity) * (0.78 + 0.22 * sin(uTime * (3.2 + 5.0 * uProximity) + uPhase));

  vec3 col = mix(uDormantColor, uAlertColor, uProximity) * (0.58 + 0.82 * pattern) * intensity;
  col += uAlertColor * outerRim * ticks * (0.18 + 0.44 * uProximity);
  col = min(col, vec3(1.8));

  float alpha = radial * pattern * mix(0.30, 0.84, uProximity);
  if (alpha < 0.025) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
}
`;

const WELLSPRING_WATER_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uProximity;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 pos = position;
  vec2 p = (uv - 0.5) * 2.0;
  float r = length(p);
  float speed = 2.8 + 2.2 * uProximity;
  float swell = sin(r * 15.0 - uTime * speed + uPhase) * 0.011 * (1.0 - smoothstep(0.76, 1.0, r));
  pos.y += swell;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const WELLSPRING_WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uProximity;
uniform vec3 uDeepColor;
uniform vec3 uCyanColor;
uniform vec3 uVioletColor;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ang = atan(p.y, p.x);

  float speed = 2.6 + 2.4 * uProximity;
  float swirlAng = ang + r * 3.4 - uTime * (0.65 + 0.75 * uProximity) + uPhase;
  float swirl = 0.5 + 0.5 * sin(swirlAng * 3.0);

  // Expanding concentric mana ripples radiating from central fountainhead
  float ring1 = 0.5 + 0.5 * sin(r * 20.0 - uTime * speed + uPhase);
  float ring2 = 0.5 + 0.5 * sin(r * 32.0 - uTime * (speed * 1.38) + uPhase * 1.6);
  float ringCrisp = pow(clamp(ring1 * 0.62 + ring2 * 0.38, 0.0, 1.0), 2.35);
  float causticA = sin(p.x * 10.5 + uTime * 1.45 + uPhase) * cos(p.y * 10.5 - uTime * 1.15);
  float causticB = sin((p.x + p.y) * 8.5 - uTime * 1.75) * cos((p.x - p.y) * 8.5 + uTime * 1.25);
  float caustic = smoothstep(0.28, 0.92, 0.5 + 0.34 * causticA + 0.24 * causticB);

  // Arcane starlight glints
  float starA = pow(clamp(0.5 + 0.5 * sin(p.x * 28.0 + uTime * 2.2) * cos(p.y * 28.0 - uTime * 1.9 + uPhase), 0.0, 1.0), 8.0);
  float starB = pow(clamp(0.5 + 0.5 * sin((p.x - p.y) * 22.0 - uTime * 2.7 + uPhase), 0.0, 1.0), 9.0);
  float glints = (starA + starB) * (0.50 + 0.50 * uProximity);

  // Luminous deep cerulean-aqua core transitioning into violet-tinted outer basin swirl
  vec3 coreCerulean = vec3(0.05, 0.76, 1.44);
  float outerBlend = smoothstep(0.22, 0.94, r);
  vec3 manaHue = mix(coreCerulean, mix(uCyanColor, uVioletColor, swirl * 0.64 + outerBlend * 0.30), 0.35 + 0.65 * outerBlend);
  vec3 col = mix(uDeepColor, manaHue, 0.28 + 0.38 * pow(ring1, 1.25) + 0.20 * caustic);
  col += uCyanColor * ringCrisp * (0.34 + 0.24 * uProximity);
  col += mix(uCyanColor, uVioletColor, 0.35) * glints * 0.58;

  // Center fountainhead glow & outer basin lip foam (kept crisp so spiral rings resist bloom washout)
  float centerGlow = smoothstep(0.44, 0.08, r) * (0.42 + 0.58 * ring2);
  float rimGlow = smoothstep(0.82, 0.99, r) * (0.50 + 0.50 * ring1);
  col += uCyanColor * centerGlow * (0.20 + 0.18 * uProximity);
  col += uVioletColor * rimGlow * (0.26 + 0.22 * uProximity);

  col = min(col, vec3(1.68));
  col = min(col, vec3(1.8));
  float alpha = clamp(0.86 + 0.10 * rimGlow + 0.04 * centerGlow, 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 4. Shared Sculpted Subterranean Geometry Catalog (Built Once Per View)
// ============================================================================

interface SharedDungeonPropGeos {
  // 1. Mine Cart & Timber Arch
  mineStatic: THREE.BufferGeometry;
  mineOreCrystals: THREE.BufferGeometry;
  mineLanternCage: THREE.BufferGeometry;
  mineLanternFlame: THREE.BufferGeometry;

  // 2. Crypt Sarcophagus & Pale Braziers
  cryptStatic: THREE.BufferGeometry;
  cryptEmberBeds: THREE.BufferGeometry;
  cryptFlameCrown: THREE.BufferGeometry;

  // 3. Trap Ward Pylon
  wardStatic: THREE.BufferGeometry;
  wardObeliskRunes: THREE.BufferGeometry;
  wardOuterRingStatic: THREE.BufferGeometry;
  wardOuterRingGlow: THREE.BufferGeometry;
  wardInnerRingStatic: THREE.BufferGeometry;
  wardInnerRingGlow: THREE.BufferGeometry;
  wardCrystalJacket: THREE.BufferGeometry;
  wardCrystalCore: THREE.BufferGeometry;
  wardAuraGround: THREE.BufferGeometry;
  wardAuraMid: THREE.BufferGeometry;

  // 4. Mana Wellspring
  wellspringStatic: THREE.BufferGeometry;
  wellspringCyanCrystals: THREE.BufferGeometry;
  wellspringVioletCrystals: THREE.BufferGeometry;
  wellspringWater: THREE.BufferGeometry;
  wellspringDroplet: THREE.BufferGeometry;
}

// Rich subterranean dark-fantasy sRGB palette (explicitly decoded via Math.pow(c, 2.2))
const COL_OAK_MINE: RGB = [0.36, 0.24, 0.15];
const COL_OAK_MINE_RIM: RGB = [0.62, 0.44, 0.28];
const COL_OAK_DARK: RGB = [0.24, 0.16, 0.10];
const COL_OAK_DARK_RIM: RGB = [0.46, 0.32, 0.20];
const COL_IRON_DARK: RGB = [0.20, 0.22, 0.26];
const COL_IRON_RIM: RGB = [0.54, 0.58, 0.66];
const COL_STEEL_RAIL: RGB = [0.34, 0.38, 0.44];
const COL_STEEL_RIM: RGB = [0.74, 0.80, 0.88];
const COL_BRASS_BASE: RGB = [0.70, 0.54, 0.24];
const COL_BRASS_RIM: RGB = [0.96, 0.84, 0.46];
const COL_ORE_COAL: RGB = [0.16, 0.17, 0.21];
const COL_ORE_COAL_RIM: RGB = [0.38, 0.42, 0.50];
const COL_ORE_IRON: RGB = [0.44, 0.48, 0.54];
const COL_ORE_IRON_RIM: RGB = [0.78, 0.84, 0.90];
const COL_ORE_GOLD: RGB = [0.80, 0.62, 0.20];
const COL_ORE_GOLD_RIM: RGB = [1.0, 0.88, 0.44];

// Rich weathered travertine-ash stone (~0x8c8476 base / 0xc2b9a8 rim) & deep catacomb recess mortar
const COL_LIMESTONE: RGB = [0.45, 0.42, 0.37];
const COL_LIMESTONE_RIM: RGB = [0.69, 0.65, 0.59];
const COL_LIMESTONE_CARVED: RGB = [0.54, 0.51, 0.46];
const COL_LIMESTONE_CARVED_RIM: RGB = [0.76, 0.73, 0.66];
const COL_CRYPT_MORTAR: RGB = [0.16, 0.17, 0.20];
const COL_CRYPT_MORTAR_RIM: RGB = [0.28, 0.30, 0.34];
const COL_CRYPT_MOSS: RGB = [0.20, 0.36, 0.25];
const COL_CRYPT_MOSS_RIM: RGB = [0.42, 0.62, 0.42];

const COL_SLATE_BASE: RGB = [0.18, 0.20, 0.26];
const COL_SLATE_RIM: RGB = [0.46, 0.52, 0.64];
const COL_OBSIDIAN_BASE: RGB = [0.14, 0.13, 0.18];
const COL_OBSIDIAN_RIM: RGB = [0.52, 0.26, 0.28];
const COL_AMETHYST_STONE: RGB = [0.24, 0.22, 0.34];
const COL_AMETHYST_RIM: RGB = [0.54, 0.50, 0.76];

// ----------------------------------------------------------------------------
// 4A. Abandoned Ore Cart & Braced Timber Mine Arch (`mine_cart_arch`)
// ----------------------------------------------------------------------------

function buildMineWheelGeo(flangeSideSign: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Main tread rim (radius 0.145 -> bottom sits cleanly on rail top y = 0.15)
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.125, 0.025, 6, 12, COL_IRON_DARK, COL_IRON_RIM, true, 1.1),
      0,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
  );
  // Inner rail-guide flange ring (slightly wider radius on inner side)
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.146, 0.016, 6, 12, COL_STEEL_RAIL, COL_STEEL_RIM, true, 0.85),
      flangeSideSign * 0.028,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
  );
  // Sculpted hub boss
  parts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: -0.042, rx: 0.046, rz: 0.046 },
          { y: -0.02, rx: 0.056, rz: 0.056 },
          { y: 0.02, rx: 0.056, rz: 0.056 },
          { y: 0.042, rx: 0.042, rz: 0.042 },
        ],
        8,
        COL_IRON_DARK,
        COL_IRON_RIM,
        { metallicSpec: 0.42 },
      ),
      0,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
  );
  // 4 forged wheel spokes
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI;
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.024, 0.23, 0.022, 0.005, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.34,
        }),
        0,
        0,
        0,
        ang,
        0,
        0,
      ),
    );
    // Center the spoke vertically around 0
    transformGeo(parts[parts.length - 1], 0, -Math.cos(ang) * 0.115, -Math.sin(ang) * 0.115);
  }
  return mergeSculptedGeos(parts);
}

function buildMineCartArchGeos(): {
  staticGeo: THREE.BufferGeometry;
  oreCrystalsGeo: THREE.BufferGeometry;
  lanternCageGeo: THREE.BufferGeometry;
  lanternFlameGeo: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];

  // 1. 4 Beveled Timber Railway Sleepers seated flush at y = 0.0..0.08
  const sleeperZs = [-0.66, -0.22, 0.22, 0.66];
  for (let i = 0; i < sleeperZs.length; i++) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(1.28, 0.08, 0.16, 0.022, COL_OAK_DARK, COL_OAK_DARK_RIM),
        0,
        0,
        sleeperZs[i],
      ),
    );
    // Iron tie-plates at rail crossings (cleanly resting on sleeper top y = 0.08)
    for (const sx of [-0.42, 0.42]) {
      parts.push(
        transformGeo(
          buildChamferedBeamGeo(0.13, 0.018, 0.12, 0.005, COL_IRON_DARK, COL_IRON_RIM, {
            metallicSpec: 0.36,
          }),
          sx,
          0.078,
          sleeperZs[i],
        ),
      );
    }
  }

  // 2. Parallel Beveled Forged-Steel Rails (y = 0.08 .. 0.152)
  for (const rx of [-0.42, 0.42]) {
    // Rail base flange
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.086, 0.028, 1.68, 0.008, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.40,
        }),
        rx,
        0.08,
        0,
      ),
    );
    // Rail polished steel running crown
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.056, 0.046, 1.68, 0.010, COL_STEEL_RAIL, COL_STEEL_RIM, {
          metallicSpec: 0.56,
        }),
        rx,
        0.106,
        0,
      ),
    );
  }

  // 3. Faceted Iron-Bound Ore Cart (centered at z = 0.04, wheels on rail top y = 0.15)
  const wheelY = 0.30;
  const wheelZs = [-0.34, 0.42];
  for (const wz of wheelZs) {
    parts.push(transformGeo(buildMineWheelGeo(1), -0.42, wheelY, wz));
    parts.push(transformGeo(buildMineWheelGeo(-1), 0.42, wheelY, wz));
    // Forged steel axle connecting left and right wheels
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: -0.46, rx: 0.032, rz: 0.032 },
            { y: 0.46, rx: 0.032, rz: 0.032 },
          ],
          8,
          COL_IRON_DARK,
          COL_IRON_RIM,
          { metallicSpec: 0.40 },
        ),
        0,
        wheelY,
        wz,
        0,
        0,
        Math.PI / 2,
      ),
    );
  }

  // Chassis runners & front/back bumpers (y = 0.33 .. 0.44)
  for (const rx of [-0.31, 0.31]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.09, 0.10, 1.08, 0.014, COL_OAK_DARK, COL_OAK_DARK_RIM),
        rx,
        0.33,
        0.04,
      ),
    );
  }
  for (const bz of [-0.47, 0.55]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.76, 0.085, 0.09, 0.014, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.38,
        }),
        0,
        0.345,
        bz,
      ),
    );
  }
  // Front towing shackle ring
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.055, 0.014, 6, 10, COL_IRON_DARK, COL_IRON_RIM),
      0,
      0.38,
      0.62,
      Math.PI / 2,
      0,
      0,
    ),
  );

  // OPEN-TOP Flared Ore Cart Hopper (y = 0.43 .. 0.96, 4 distinct sloped walls + solid floor)
  // Solid floor bed
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.74, 0.065, 0.94, 0.014, COL_OAK_DARK, COL_OAK_DARK_RIM),
      0,
      0.43,
      0.04,
    ),
  );
  // Left flared wooden wall (tilts outward along -X)
  parts.push(
    transformGeo(
      buildFlaredWallPanelGeo(0.92, 1.12, 0.49, 0.055, 0.12, COL_OAK_MINE, COL_OAK_MINE_RIM),
      -0.34,
      0.47,
      0.04,
      0,
      -Math.PI / 2,
      0,
    ),
  );
  // Right flared wooden wall (tilts outward along +X)
  parts.push(
    transformGeo(
      buildFlaredWallPanelGeo(0.92, 1.12, 0.49, 0.055, 0.12, COL_OAK_MINE, COL_OAK_MINE_RIM),
      0.34,
      0.47,
      0.04,
      0,
      Math.PI / 2,
      0,
    ),
  );
  // Front flared wooden wall (tilts outward along +Z)
  parts.push(
    transformGeo(
      buildFlaredWallPanelGeo(0.72, 0.94, 0.49, 0.055, 0.10, COL_OAK_MINE, COL_OAK_MINE_RIM),
      0,
      0.47,
      0.49,
      0,
      0,
      0,
    ),
  );
  // Back flared wooden wall (tilts outward along -Z)
  parts.push(
    transformGeo(
      buildFlaredWallPanelGeo(0.72, 0.94, 0.49, 0.055, 0.10, COL_OAK_MINE, COL_OAK_MINE_RIM),
      0,
      0.47,
      -0.41,
      0,
      Math.PI,
      0,
    ),
  );

  // Cleanly-outside forged iron corner ribs & top/mid perimeter rim straps (never cap cavity!)
  const cornerSigns: readonly [number, number][] = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ];
  for (const [sx, sz] of cornerSigns) {
    const xBot = sx * 0.375;
    const zBot = 0.04 + sz * 0.475;
    const xTop = sx * 0.495;
    const zTop = 0.04 + sz * 0.575;
    parts.push(
      buildCurvedTubeGeo(
        [
          [xBot, 0.45, zBot],
          [(xBot + xTop) * 0.5, 0.71, (zBot + zTop) * 0.5],
          [xTop, 0.97, zTop],
        ],
        [0.030, 0.028, 0.032],
        6,
        COL_IRON_DARK,
        COL_IRON_RIM,
        { metallicSpec: 0.44 },
      ),
    );
  }
  // Upper open-rim iron lip rails wrapping cleanly outside the 4 walls (y = 0.935 .. 0.985)
  for (const sx of [-1, 1]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.068, 0.052, 1.18, 0.010, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.44,
        }),
        sx * 0.478,
        0.935,
        0.04,
      ),
    );
  }
  for (const sz of [-1, 1]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(1.01, 0.052, 0.068, 0.010, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.44,
        }),
        0,
        0.935,
        0.04 + sz * 0.562,
      ),
    );
  }
  // Mid-height exterior iron binding straps (cleanly outside sloped wooden walls)
  for (const sx of [-1, 1]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.036, 0.042, 1.06, 0.008, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.40,
        }),
        sx * 0.432,
        0.69,
        0.04,
      ),
    );
  }
  for (const sz of [-1, 1]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.88, 0.042, 0.036, 0.008, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.40,
        }),
        0,
        0.69,
        0.04 + sz * 0.525,
      ),
    );
  }

  // 4. Heaped Faceted Ore Rubble & Gleaming Mineral Nuggets inside open hopper (y = 0.62 .. 1.14)
  const rubbleSpecs: readonly [number, number, number, number, number, number, number][] = [
    [0.0, 0.80, 0.04, 0.30, 0.22, 0.36, 1.1],
    [-0.18, 0.82, -0.14, 0.22, 0.18, 0.22, 2.3],
    [0.20, 0.83, -0.10, 0.20, 0.17, 0.24, 3.7],
    [-0.16, 0.84, 0.24, 0.21, 0.16, 0.22, 4.9],
    [0.18, 0.85, 0.22, 0.22, 0.18, 0.20, 6.1],
    [0.02, 0.94, 0.08, 0.23, 0.16, 0.24, 7.4],
    [-0.08, 0.92, -0.18, 0.18, 0.14, 0.18, 8.8],
  ];
  for (const [ox, oy, oz, rx, ry, rz, sd] of rubbleSpecs) {
    parts.push(
      transformGeo(buildOreChunkGeo(rx, ry, rz, sd, COL_ORE_COAL, COL_ORE_COAL_RIM, 0.22), ox, oy, oz),
    );
  }
  // Burnished gold ore nuggets & raw iron chunks gleaming on top
  const goldSpecs: readonly [number, number, number, number, number][] = [
    [-0.15, 1.01, 0.14, 0.105, 11.2],
    [0.14, 1.03, -0.02, 0.098, 12.7],
    [0.02, 1.07, 0.22, 0.088, 14.1],
    [-0.22, 0.98, -0.06, 0.082, 15.5],
  ];
  for (const [gx, gy, gz, rad, sd] of goldSpecs) {
    parts.push(
      transformGeo(
        buildOreChunkGeo(rad, rad * 0.82, rad * 0.92, sd, COL_ORE_GOLD, COL_ORE_GOLD_RIM, 0.56),
        gx,
        gy,
        gz,
      ),
    );
  }
  const ironSpecs: readonly [number, number, number, number, number][] = [
    [0.20, 0.99, 0.18, 0.095, 17.3],
    [-0.04, 1.04, -0.16, 0.092, 19.1],
  ];
  for (const [ix, iy, iz, rad, sd] of ironSpecs) {
    parts.push(
      transformGeo(
        buildOreChunkGeo(rad, rad * 0.85, rad * 0.9, sd, COL_ORE_IRON, COL_ORE_IRON_RIM, 0.46),
        ix,
        iy,
        iz,
      ),
    );
  }

  // Luminous mana-cyan crystal shards jutting out of the ore pile (separate HDR emissive mesh)
  const crystalParts: THREE.BufferGeometry[] = [];
  const shardSpecs: readonly [number, number, number, number, number, number, number, number][] = [
    [-0.04, 0.98, 0.04, 0.055, 0.24, 0.14, 0.22, 0.18],
    [0.10, 0.96, 0.12, 0.046, 0.21, -0.22, 1.4, -0.28],
    [-0.14, 0.94, -0.08, 0.042, 0.19, 0.28, 2.5, 0.30],
    [0.05, 0.95, -0.14, 0.038, 0.18, -0.18, 3.8, -0.24],
    [-0.10, 0.95, 0.20, 0.040, 0.17, 0.24, 5.1, 0.20],
  ];
  for (const [cx, cy, cz, r, h, rx, ry, rz] of shardSpecs) {
    crystalParts.push(
      transformGeo(
        buildCrystalSpireGeo(r, h, 5, 0.015, 0.01, [0.85, 0.94, 1.0], [1.0, 1.0, 1.0], false),
        cx,
        cy,
        cz,
        rx,
        ry,
        rz,
      ),
    );
  }

  // 5. Braced Heavy Timber Mine-Shaft Support Arch (y = 0.0 .. 2.68, posts at x = +-0.94, z = -0.04)
  const archZ = -0.04;
  for (const sx of [-1, 1]) {
    const px = sx * 0.94;
    // Grounded chamfered stone plinth foot (flush at y = 0.0)
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.42, 0.22, 0.42, 0.048, COL_SLATE_BASE, COL_SLATE_RIM),
        px,
        0,
        archZ,
      ),
    );
    // Forged iron ankle collar (cleanly wider than timber post)
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.32, 0.14, 0.32, 0.026, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.42,
        }),
        px,
        0.20,
        archZ,
      ),
    );
    // Heavy tapered chamfered timber post with subtle inward batter
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0.22, rx: 0.145, rz: 0.145, xOff: 0 },
            { y: 0.95, rx: 0.138, rz: 0.138, xOff: -sx * 0.018 },
            { y: 1.72, rx: 0.134, rz: 0.134, xOff: -sx * 0.042 },
            { y: 2.38, rx: 0.132, rz: 0.132, xOff: -sx * 0.062 },
          ],
          8,
          COL_OAK_MINE,
          COL_OAK_MINE_RIM,
          { aoStrength: 0.30, metallicSpec: 0.12 },
        ),
        px,
        0,
        archZ,
      ),
    );
    // Riveted iron post reinforcement collars (cleanly proud of timber post)
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.285, 0.09, 0.285, 0.022, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.44,
        }),
        px - sx * 0.026,
        1.16,
        archZ,
      ),
    );
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.280, 0.09, 0.280, 0.022, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.44,
        }),
        px - sx * 0.056,
        2.16,
        archZ,
      ),
    );
    // Diagonal mortise knee-brace connecting post up to overhead crossbeam
    const bStartX = px - sx * 0.11;
    const bEndX = sx * 0.34;
    parts.push(
      buildCurvedTubeGeo(
        [
          [bStartX, 1.74, archZ],
          [(bStartX + bEndX) * 0.5, 2.06, archZ],
          [bEndX, 2.38, archZ],
        ],
        [0.088, 0.084, 0.088],
        8,
        COL_OAK_DARK,
        COL_OAK_DARK_RIM,
        { metallicSpec: 0.12 },
      ),
    );
    // Iron mortise strap collars hugging the knee-brace shaft cleanly
    parts.push(
      buildCurvedTubeGeo(
        [
          [bStartX - sx * 0.08, 1.85, archZ],
          [bStartX - sx * 0.16, 1.94, archZ],
        ],
        [0.092, 0.092],
        8,
        COL_IRON_DARK,
        COL_IRON_RIM,
        { metallicSpec: 0.44 },
      ),
    );
  }

  // Heavy Overhead Crossbeam (y = 2.34 .. 2.68, spanning x = -1.16 .. +1.16)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(2.32, 0.32, 0.32, 0.044, COL_OAK_MINE, COL_OAK_MINE_RIM),
      0,
      2.34,
      archZ,
    ),
  );
  // Subtle roof timber cap rail along the top of the crossbeam
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(2.44, 0.065, 0.36, 0.018, COL_OAK_DARK, COL_OAK_DARK_RIM),
      0,
      2.615,
      archZ,
    ),
  );
  // Iron crossbeam end straps & central lantern bracket collar (cleanly proud of beam)
  for (const sx of [-1.04, 0, 1.04]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.11, 0.35, 0.35, 0.018, COL_IRON_DARK, COL_IRON_RIM, {
          metallicSpec: 0.46,
        }),
        sx,
        2.325,
        archZ,
      ),
    );
  }
  // Hanging hook eye beneath central crossbeam collar
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.042, 0.014, 6, 10, COL_IRON_DARK, COL_IRON_RIM),
      0,
      2.31,
      archZ,
      Math.PI / 2,
      0,
      0,
    ),
  );

  // 6. Pendulum-Swaying Brass Miner's Oil Lantern (local to lanternPivot at (0, 2.31, -0.04))
  const cageParts: THREE.BufferGeometry[] = [];
  // Suspension rod & hanging ring (y = 0 .. -0.20)
  cageParts.push(
    buildCurvedTubeGeo(
      [
        [0, 0, 0],
        [0, -0.10, 0],
        [0, -0.20, 0],
      ],
      [0.014, 0.012, 0.016],
      6,
      COL_IRON_DARK,
      COL_IRON_RIM,
      { metallicSpec: 0.44 },
    ),
  );
  // Sculpted brass lantern chimney cap dome (y = -0.20 .. -0.34)
  cageParts.push(
    buildSculptedLoft(
      [
        { y: -0.34, rx: 0.145, rz: 0.145 },
        { y: -0.29, rx: 0.125, rz: 0.125 },
        { y: -0.24, rx: 0.072, rz: 0.072 },
        { y: -0.20, rx: 0.042, rz: 0.042 },
      ],
      8,
      COL_BRASS_BASE,
      COL_BRASS_RIM,
      { metallicSpec: 0.56 },
    ),
  );
  // Sculpted brass bottom oil reservoir bowl (y = -0.54 .. -0.66)
  cageParts.push(
    buildSculptedLoft(
      [
        { y: -0.66, rx: 0.044, rz: 0.044 },
        { y: -0.61, rx: 0.118, rz: 0.118 },
        { y: -0.55, rx: 0.142, rz: 0.142 },
        { y: -0.52, rx: 0.112, rz: 0.112 },
      ],
      8,
      COL_BRASS_BASE,
      COL_BRASS_RIM,
      { metallicSpec: 0.56 },
    ),
  );
  // 4 curved protective brass guard ribs framing the open lantern chamber
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    cageParts.push(
      buildCurvedTubeGeo(
        [
          [ca * 0.125, -0.33, sa * 0.125],
          [ca * 0.155, -0.43, sa * 0.155],
          [ca * 0.128, -0.54, sa * 0.128],
        ],
        [0.013, 0.013, 0.013],
        6,
        COL_BRASS_BASE,
        COL_BRASS_RIM,
        { metallicSpec: 0.52 },
      ),
    );
  }
  // Mid brass guard ring around lantern chamber
  cageParts.push(
    transformGeo(
      buildFacetedRingGeo(0.148, 0.012, 6, 12, COL_BRASS_BASE, COL_BRASS_RIM),
      0,
      -0.43,
      0,
    ),
  );

  // Flickering warm amber oil flame nested cleanly inside brass lantern chamber (y = -0.51 .. -0.35)
  const lanternFlameGeo = transformGeo(buildFlamePetalGeo(0.068, 0.165, 0, 0), 0, -0.51, 0);

  const staticGeo = clampGeoMinY(mergeSculptedGeos(parts), 0);
  return {
    staticGeo,
    oreCrystalsGeo: mergeSculptedGeos(crystalParts),
    lanternCageGeo: mergeSculptedGeos(cageParts),
    lanternFlameGeo,
  };
}

// ----------------------------------------------------------------------------
// 4B. Catacomb Sarcophagus & Pale Crypt Braziers (`crypt_sarcophagus`)
// ----------------------------------------------------------------------------

function buildCryptSarcophagusGeos(): {
  staticGeo: THREE.BufferGeometry;
  emberBedsGeo: THREE.BufferGeometry;
  flameCrownGeo: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Stepped Gothic Carved Travertine-Ash Sarcophagus Base (flush on y = 0.0)
  // Base Tier 1 (y = 0.0 .. 0.15)
  parts.push(
    buildChamferedBeamGeo(1.36, 0.15, 1.88, 0.09, COL_LIMESTONE, COL_LIMESTONE_RIM, {
      aoStrength: 0.36,
      metallicSpec: 0.08,
      rimStrength: 0.28,
    }),
  );
  // Subtle weathered crypt moss cushions tucked at base corners
  const mossCorners: readonly [number, number, number][] = [
    [-0.58, 0.02, 0.80],
    [0.58, 0.02, -0.78],
    [-0.56, 0.02, -0.76],
  ];
  for (let i = 0; i < mossCorners.length; i++) {
    const [mx, my, mz] = mossCorners[i];
    parts.push(
      transformGeo(
        buildOreChunkGeo(0.14, 0.06, 0.13, 22.4 + i * 3.1, COL_CRYPT_MOSS, COL_CRYPT_MOSS_RIM, 0.08),
        mx,
        my + 0.04,
        mz,
      ),
    );
  }
  // Base Tier 2 (y = 0.15 .. 0.28)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(1.14, 0.13, 1.66, 0.075, COL_LIMESTONE_CARVED, COL_LIMESTONE_CARVED_RIM, {
        aoStrength: 0.34,
        metallicSpec: 0.10,
        rimStrength: 0.28,
      }),
      0,
      0.15,
      0,
    ),
  );

  // 2. Sculpted Gothic Casket Body (y = 0.28 .. 0.96)
  // Dark-mortar recessed core slightly inset so carved stone colonnade stands in crisp relief
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.92, 0.66, 1.44, 0.055, COL_CRYPT_MORTAR, COL_CRYPT_MORTAR_RIM, {
        aoStrength: 0.48,
        metallicSpec: 0.06,
        rimStrength: 0.24,
      }),
      0,
      0.29,
      0,
    ),
  );
  // Bottom & top carved cornice moldings wrapping casket perimeter
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(1.04, 0.085, 1.56, 0.065, COL_LIMESTONE, COL_LIMESTONE_RIM, {
        aoStrength: 0.32,
        metallicSpec: 0.08,
        rimStrength: 0.28,
      }),
      0,
      0.28,
      0,
    ),
  );
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(1.06, 0.095, 1.58, 0.065, COL_LIMESTONE_CARVED, COL_LIMESTONE_CARVED_RIM, {
        aoStrength: 0.32,
        metallicSpec: 0.10,
        rimStrength: 0.28,
      }),
      0,
      0.88,
      0,
    ),
  );
  // 4 Engaged Gothic Corner Pilasters
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.71, 0.71]) {
      parts.push(
        transformGeo(
          buildFlutedLoftGeo(
            [
              { y: 0.34, rx: 0.085, rz: 0.085, fluteAmp: 0.08 },
              { y: 0.62, rx: 0.078, rz: 0.078, fluteAmp: 0.10 },
              { y: 0.90, rx: 0.088, rz: 0.088, fluteAmp: 0.08 },
            ],
            8,
            4,
            COL_LIMESTONE_CARVED,
            COL_LIMESTONE_CARVED_RIM,
            { aoStrength: 0.32, metallicSpec: 0.10, rimStrength: 0.30 },
          ),
          sx,
          0,
          sz,
        ),
      );
    }
  }
  // Gothic Pointed-Arch Side Colonnade Reliefs along left & right flanks (3 lancet bays per side)
  for (const sx of [-1, 1]) {
    const faceX = sx * 0.465;
    // 4 slender colonnettes dividing 3 pointed-arch niches
    const colZs = [-0.52, -0.175, 0.175, 0.52];
    for (const cz of colZs) {
      parts.push(
        transformGeo(
          buildSculptedLoft(
            [
              { y: 0.35, rx: 0.042, rz: 0.042 },
              { y: 0.60, rx: 0.032, rz: 0.032 },
              { y: 0.86, rx: 0.044, rz: 0.044 },
            ],
            6,
            COL_LIMESTONE_CARVED,
            COL_LIMESTONE_CARVED_RIM,
            { capTop: false, capBottom: false, aoStrength: 0.30, metallicSpec: 0.10 },
          ),
          faceX,
          0,
          cz,
        ),
      );
    }
    // 3 pointed Gothic arch ribs spanning between colonnettes
    const bayCenters = [-0.3475, 0.0, 0.3475];
    for (const bz of bayCenters) {
      parts.push(
        buildCurvedTubeGeo(
          [
            [faceX, 0.72, bz - 0.16],
            [faceX + sx * 0.015, 0.81, bz - 0.09],
            [faceX + sx * 0.02, 0.875, bz],
            [faceX + sx * 0.015, 0.81, bz + 0.09],
            [faceX, 0.72, bz + 0.16],
          ],
          [0.022, 0.024, 0.026, 0.024, 0.022],
          6,
          COL_LIMESTONE_CARVED,
          COL_LIMESTONE_CARVED_RIM,
          { aoStrength: 0.28, metallicSpec: 0.12 },
        ),
      );
    }
  }
  // Pointed Gothic arch relief on front & back ends (z = +-0.725)
  for (const sz of [-1, 1]) {
    const faceZ = sz * 0.725;
    for (const cx of [-0.24, 0.24]) {
      parts.push(
        transformGeo(
          buildSculptedLoft(
            [
              { y: 0.35, rx: 0.042, rz: 0.042 },
              { y: 0.60, rx: 0.034, rz: 0.034 },
              { y: 0.86, rx: 0.044, rz: 0.044 },
            ],
            6,
            COL_LIMESTONE_CARVED,
            COL_LIMESTONE_CARVED_RIM,
            { capTop: false, capBottom: false, aoStrength: 0.30, metallicSpec: 0.10 },
          ),
          cx,
          0,
          faceZ,
        ),
      );
    }
    parts.push(
      buildCurvedTubeGeo(
        [
          [-0.24, 0.71, faceZ + sz * 0.022],
          [-0.12, 0.82, faceZ + sz * 0.028],
          [0, 0.885, faceZ + sz * 0.032],
          [0.12, 0.82, faceZ + sz * 0.028],
          [0.24, 0.71, faceZ + sz * 0.022],
        ],
        [0.024, 0.026, 0.029, 0.026, 0.024],
        6,
        COL_LIMESTONE_CARVED,
        COL_LIMESTONE_CARVED_RIM,
        { aoStrength: 0.28, metallicSpec: 0.12 },
      ),
    );
  }

  // 3. Pitched Beveled Travertine-Ash Lid (y = 0.96 .. 1.24)
  // Overhanging chamfered lid slab
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(1.12, 0.11, 1.64, 0.06, COL_LIMESTONE, COL_LIMESTONE_RIM, {
        aoStrength: 0.34,
        metallicSpec: 0.08,
        rimStrength: 0.26,
      }),
      0,
      0.96,
      0,
    ),
  );
  // Sculpted pitched hipped lid cap rising to beveled crest (deeper travertine tier makes sword & shield relief pop)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.92, 0.095, 1.48, 0.055, COL_LIMESTONE, COL_LIMESTONE_RIM, {
        aoStrength: 0.36,
        metallicSpec: 0.08,
        rimStrength: 0.26,
      }),
      0,
      1.06,
      0,
    ),
  );
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.68, 0.085, 1.32, 0.048, COL_LIMESTONE, COL_LIMESTONE_RIM, {
        aoStrength: 0.34,
        metallicSpec: 0.08,
        rimStrength: 0.26,
      }),
      0,
      1.145,
      0,
    ),
  );
  // 4 dark-iron coffin lid clasp bosses at lid corners
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.66, 0.66]) {
      parts.push(
        transformGeo(
          buildChamferedBeamGeo(0.085, 0.07, 0.095, 0.016, COL_IRON_DARK, COL_IRON_RIM, {
            metallicSpec: 0.42,
          }),
          sx,
          0.97,
          sz,
        ),
      );
    }
  }

  // 4. Raised Sculpted Cross-Hilted Stone Longsword & Heraldic Shield Relief (y = 1.23 .. 1.38)
  // Re-baked in world orientation after horizontal rotation so upper bevels catch overhead light cleanly!
  // Heraldic kite shield resting proudly on the upper crest (z = -0.02)
  const shieldGeo = transformGeo(
    ensureNonIndexedValid(
      buildLoftedArmorGeo(
        [
          { y: -0.28, rx: 0.02, rz: 0.028 },
          { y: -0.10, rx: 0.145, rz: 0.042 },
          { y: 0.12, rx: 0.215, rz: 0.048 },
          { y: 0.24, rx: 0.195, rz: 0.040 },
        ],
        6,
        COL_LIMESTONE,
        COL_LIMESTONE_RIM,
      ),
    ),
    0,
    1.255,
    -0.02,
    Math.PI / 2,
    0,
    0,
  );
  parts.push(
    decodeSrgbVertexColors(
      bakeSculptedGeo(shieldGeo, COL_LIMESTONE, COL_LIMESTONE_RIM, {
        aoStrength: 0.24,
        metallicSpec: 0.12,
        rimStrength: 0.30,
      }),
    ),
  );
  // Sculpted stone longsword carved proudly atop the shield & lid ridge
  // Pommel (z = +0.56)
  const pommelGeo = transformGeo(
    ensureNonIndexedValid(
      buildLoftedArmorGeo(
        [
          { y: -0.05, rx: 0.038, rz: 0.038 },
          { y: 0, rx: 0.062, rz: 0.052 },
          { y: 0.05, rx: 0.036, rz: 0.036 },
        ],
        6,
        COL_LIMESTONE_CARVED,
        COL_LIMESTONE_CARVED_RIM,
      ),
    ),
    0,
    1.29,
    0.56,
    Math.PI / 2,
    0,
    0,
  );
  parts.push(
    decodeSrgbVertexColors(
      bakeSculptedGeo(pommelGeo, COL_LIMESTONE_CARVED, COL_LIMESTONE_CARVED_RIM, {
        aoStrength: 0.22,
        metallicSpec: 0.14,
        rimStrength: 0.30,
      }),
    ),
  );
  // Wrapped stone sword grip (z = 0.36 .. 0.54)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.055, 0.048, 0.20, 0.014, COL_LIMESTONE, COL_LIMESTONE_RIM, {
        aoStrength: 0.26,
        metallicSpec: 0.10,
        rimStrength: 0.28,
      }),
      0,
      1.265,
      0.45,
    ),
  );
  // Wide beveled Gothic crossguard (x = -0.26 .. +0.26, z = 0.34)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.52, 0.058, 0.072, 0.018, COL_LIMESTONE_CARVED, COL_LIMESTONE_CARVED_RIM, {
        aoStrength: 0.22,
        metallicSpec: 0.14,
        rimStrength: 0.30,
      }),
      0,
      1.27,
      0.34,
    ),
  );
  // Tapered diamond-section stone longsword blade extending across shield to tip (z = 0.31 .. -0.58)
  const bladeGeo = transformGeo(
    ensureNonIndexedValid(
      buildLoftedArmorGeo(
        [
          { y: -0.58, rx: 0.010, rz: 0.014 },
          { y: -0.44, rx: 0.058, rz: 0.032 },
          { y: -0.06, rx: 0.082, rz: 0.040 },
          { y: 0.31, rx: 0.090, rz: 0.044 },
        ],
        6,
        COL_LIMESTONE_CARVED,
        COL_LIMESTONE_CARVED_RIM,
      ),
    ),
    0,
    1.318,
    0,
    Math.PI / 2,
    0,
    0,
  );
  parts.push(
    decodeSrgbVertexColors(
      bakeSculptedGeo(bladeGeo, COL_LIMESTONE_CARVED, COL_LIMESTONE_CARVED_RIM, {
        aoStrength: 0.20,
        metallicSpec: 0.14,
        rimStrength: 0.30,
      }),
    ),
  );

  // 5. Twin Flanking Pale-Cyan Crypt Braziers (x = +-0.94, z = 0.0, y = 0.0 .. 1.34 static)
  const emberParts: THREE.BufferGeometry[] = [];
  for (const sx of [-0.94, 0.94]) {
    // Grounded octagonal limestone foot pad (flush on y = 0.0)
    parts.push(
      transformGeo(
        buildFlutedLoftGeo(
          [
            { y: 0.0, rx: 0.31, rz: 0.31 },
            { y: 0.08, rx: 0.29, rz: 0.29 },
            { y: 0.14, rx: 0.21, rz: 0.21 },
          ],
          8,
          8,
          COL_LIMESTONE,
          COL_LIMESTONE_RIM,
          { aoStrength: 0.34, metallicSpec: 0.08, rimStrength: 0.28 },
        ),
        sx,
        0,
        0,
      ),
    );
    // Fluted central travertine pedestal column (y = 0.12 .. 1.08)
    parts.push(
      transformGeo(
        buildFlutedLoftGeo(
          [
            { y: 0.12, rx: 0.125, rz: 0.125, fluteAmp: 0.08 },
            { y: 0.34, rx: 0.095, rz: 0.095, fluteAmp: 0.10 },
            { y: 0.64, rx: 0.112, rz: 0.112, fluteAmp: 0.08 },
            { y: 0.88, rx: 0.088, rz: 0.088, fluteAmp: 0.10 },
            { y: 1.08, rx: 0.142, rz: 0.142, fluteAmp: 0.06 },
          ],
          10,
          5,
          COL_LIMESTONE_CARVED,
          COL_LIMESTONE_CARVED_RIM,
          { aoStrength: 0.32, metallicSpec: 0.10, rimStrength: 0.30 },
        ),
        sx,
        0,
        0,
      ),
    );
    // Dark-iron mid binding ring around column (cleanly proud of column)
    parts.push(
      transformGeo(
        buildFacetedRingGeo(0.116, 0.022, 6, 12, COL_IRON_DARK, COL_IRON_RIM),
        sx,
        0.86,
        0,
      ),
    );
    // 3 Curved forged dark-iron tripod scroll legs sweeping from foot up to cradle bowl
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg / 3) * TAU + (sx > 0 ? 0.35 : -0.35);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      parts.push(
        buildCurvedTubeGeo(
          [
            [sx + ca * 0.25, 0.05, sa * 0.25],
            [sx + ca * 0.27, 0.28, sa * 0.27],
            [sx + ca * 0.16, 0.62, sa * 0.16],
            [sx + ca * 0.14, 0.88, sa * 0.14],
            [sx + ca * 0.29, 1.15, sa * 0.29],
            [sx + ca * 0.32, 1.31, sa * 0.32],
          ],
          [0.030, 0.026, 0.024, 0.024, 0.026, 0.022],
          6,
          COL_IRON_DARK,
          COL_IRON_RIM,
          { metallicSpec: 0.44 },
        ),
      );
    }
    // OPEN-RIM hollow forged iron brazier bowl (y = 1.06 .. 1.33, true open cavity!)
    parts.push(
      transformGeo(
        buildOpenBasinWallGeo(
          0.14,
          0.30,
          0.10,
          0.24,
          1.06,
          1.33,
          1.15,
          8,
          COL_IRON_DARK,
          COL_IRON_RIM,
          { aoStrength: 0.28, metallicSpec: 0.46 },
        ),
        sx,
        0,
        0,
      ),
    );
    // Exterior iron bowl ribs & lip collar (cleanly outside bowl!)
    parts.push(
      transformGeo(
        buildFacetedRingGeo(0.308, 0.018, 6, 12, COL_IRON_DARK, COL_IRON_RIM),
        sx,
        1.305,
        0,
      ),
    );

    // Glowing spectral ember bed seated cleanly inside open brazier cavity (y = 1.18 .. 1.31)
    emberParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 1.16, rx: 0.18, rz: 0.18 },
            { y: 1.24, rx: 0.21, rz: 0.21 },
            { y: 1.30, rx: 0.14, rz: 0.14 },
            { y: 1.33, rx: 0.05, rz: 0.05 },
          ],
          8,
          [0.72, 0.94, 0.98],
          [1.0, 1.0, 1.0],
          { aoStrength: 0.08, decodeSrgb: false },
        ),
        sx,
        0,
        0,
      ),
    );
  }

  // 3-Petal organic pale-cyan ghostfire flame crown (mounted at brazierFlamePivot y = 1.29)
  const flameParts: THREE.BufferGeometry[] = [];
  // Central tall spectral flame petal (h = 0.46 -> world y = 1.75m!)
  flameParts.push(buildFlamePetalGeo(0.115, 0.46, 0.025, -0.018));
  // Left licking flame petal
  flameParts.push(
    transformGeo(buildFlamePetalGeo(0.082, 0.34, -0.065, 0.032), -0.07, 0.01, 0.04, 0.12, 0.4, 0.18),
  );
  // Right licking flame petal
  flameParts.push(
    transformGeo(buildFlamePetalGeo(0.078, 0.32, 0.062, -0.038), 0.07, 0.01, -0.04, -0.14, -0.5, -0.16),
  );

  const staticGeo = clampGeoMinY(mergeSculptedGeos(parts), 0);
  return {
    staticGeo,
    emberBedsGeo: mergeSculptedGeos(emberParts),
    flameCrownGeo: mergeSculptedGeos(flameParts),
  };
}

// ----------------------------------------------------------------------------
// 4C. Dungeon Rune Trap Pylon (`trap_ward_pylon`)
// ----------------------------------------------------------------------------

function buildWardRingAssembly(
  majorR: number,
  minorR: number,
  spikeCount: number,
  spikeLen: number,
): { staticGeo: THREE.BufferGeometry; glowGeo: THREE.BufferGeometry } {
  const staticParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];

  // Main beveled octagonal dark-iron rune ring
  staticParts.push(
    buildFacetedRingGeo(majorR, minorR, 6, 8, COL_IRON_DARK, COL_IRON_RIM, true, 1.35),
  );
  // Inner crimson-amber glowing rune inlay ribbon nested cleanly around inner/outer bevel
  glowParts.push(
    buildFacetedRingGeo(majorR + minorR * 0.78, minorR * 0.34, 6, 8, [0.92, 0.85, 0.78], [1.0, 1.0, 1.0], false, 1.0),
  );
  glowParts.push(
    buildFacetedRingGeo(majorR - minorR * 0.78, minorR * 0.32, 6, 8, [0.92, 0.85, 0.78], [1.0, 1.0, 1.0], false, 1.0),
  );

  // Sharp forged ward spikes projecting inward & outward around the ring
  for (let i = 0; i < spikeCount; i++) {
    const a = (i / spikeCount) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Outward blade fin
    const outSpike = buildSculptedLoft(
      [
        { y: 0, rx: minorR * 0.62, rz: minorR * 0.45 },
        { y: spikeLen * 0.55, rx: minorR * 0.38, rz: minorR * 0.28 },
        { y: spikeLen, rx: 0.006, rz: 0.006 },
      ],
      4,
      COL_IRON_DARK,
      COL_IRON_RIM,
      { metallicSpec: 0.48 },
    );
    staticParts.push(
      transformGeo(outSpike, ca * (majorR + minorR * 0.65), 0, sa * (majorR + minorR * 0.65), 0, -a, -Math.PI / 2),
    );
    // Inward glowing ward tooth
    const inTooth = buildSculptedLoft(
      [
        { y: 0, rx: minorR * 0.42, rz: minorR * 0.32 },
        { y: spikeLen * 0.62, rx: 0.006, rz: 0.006 },
      ],
      4,
      [0.95, 0.86, 0.78],
      [1.0, 1.0, 1.0],
      { aoStrength: 0.06, decodeSrgb: false },
    );
    glowParts.push(
      transformGeo(inTooth, ca * (majorR - minorR * 0.65), 0, sa * (majorR - minorR * 0.65), 0, -a, Math.PI / 2),
    );
  }

  return {
    staticGeo: mergeSculptedGeos(staticParts),
    glowGeo: mergeSculptedGeos(glowParts),
  };
}

function buildTrapWardPylonGeos(): {
  staticGeo: THREE.BufferGeometry;
  obeliskRunesGeo: THREE.BufferGeometry;
  outerRingStatic: THREE.BufferGeometry;
  outerRingGlow: THREE.BufferGeometry;
  innerRingStatic: THREE.BufferGeometry;
  innerRingGlow: THREE.BufferGeometry;
  crystalJacket: THREE.BufferGeometry;
  crystalCore: THREE.BufferGeometry;
  auraGround: THREE.BufferGeometry;
  auraMid: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // 1. Stepped Dark-Slate & Iron Plinth (flush on y = 0.0)
  parts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 0.76, rz: 0.76 },
        { y: 0.14, rx: 0.72, rz: 0.72 },
        { y: 0.20, rx: 0.58, rz: 0.58 },
        { y: 0.36, rx: 0.50, rz: 0.50 },
        { y: 0.42, rx: 0.41, rz: 0.41 },
      ],
      8,
      8,
      COL_SLATE_BASE,
      COL_SLATE_RIM,
      { aoStrength: 0.34, metallicSpec: 0.24 },
    ),
  );
  // 4 Forged-iron diagonal corner anchor clamps seated flush at y = 0.0
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    parts.push(
      buildCurvedTubeGeo(
        [
          [ca * 0.78, 0.03, sa * 0.78],
          [ca * 0.66, 0.22, sa * 0.66],
          [ca * 0.44, 0.42, sa * 0.44],
        ],
        [0.058, 0.048, 0.042],
        6,
        COL_IRON_DARK,
        COL_IRON_RIM,
        { metallicSpec: 0.44 },
      ),
    );
  }
  // Base iron collar around obelisk foot (cleanly wider than obelisk base r = 0.37)
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.41, 0.044, 6, 6, COL_IRON_DARK, COL_IRON_RIM, true, 1.3),
      0,
      0.43,
      0,
    ),
  );

  // 2. Tapered 6-Sided Fractured Dark-Slate Obelisk (y = 0.40 .. 2.08)
  parts.push(
    buildSculptedLoft(
      [
        { y: 0.40, rx: 0.37, rz: 0.37 },
        { y: 0.88, rx: 0.33, rz: 0.33 },
        // Chipped fracture shoulder notch 1
        { y: 1.06, rx: 0.285, rz: 0.31, xOff: 0.014 },
        { y: 1.18, rx: 0.315, rz: 0.30, xOff: -0.010 },
        { y: 1.62, rx: 0.26, rz: 0.26 },
        // Chipped fracture shoulder notch 2
        { y: 1.76, rx: 0.215, rz: 0.235, zOff: 0.012 },
        { y: 1.92, rx: 0.235, rz: 0.22, zOff: -0.008 },
        { y: 2.08, rx: 0.145, rz: 0.145 },
      ],
      6,
      COL_SLATE_BASE,
      COL_SLATE_RIM,
      { aoStrength: 0.32, metallicSpec: 0.24 },
    ),
  );
  // Riveted dark-iron ward collars at mid & crown (cleanly outside obelisk surface!)
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.365, 0.036, 6, 6, COL_IRON_DARK, COL_IRON_RIM, true, 1.25),
      0,
      0.92,
      0,
    ),
  );
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.275, 0.034, 6, 6, COL_IRON_DARK, COL_IRON_RIM, true, 1.25),
      0,
      1.86,
      0,
    ),
  );
  // 3 Curved dark-iron crown ward prongs sweeping up to cradle the hovering crystal
  for (let p = 0; p < 3; p++) {
    const a = (p / 3) * TAU + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    parts.push(
      buildCurvedTubeGeo(
        [
          [ca * 0.26, 1.84, sa * 0.26],
          [ca * 0.34, 2.08, sa * 0.34],
          [ca * 0.24, 2.34, sa * 0.24],
        ],
        [0.032, 0.026, 0.012],
        6,
        COL_IRON_DARK,
        COL_IRON_RIM,
        { metallicSpec: 0.48 },
      ),
    );
  }

  // 3. Recessed Glowing Crimson-Amber Warning Rune Glyphs along all 6 obelisk faces
  for (let f = 0; f < 6; f++) {
    const a = ((f + 0.5) / 6) * TAU;
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    // Vertical rune channel bar + diamond glyph + chevron on each face (cleanly flush on face)
    const faceRBot = 0.312;
    const faceRMid = 0.276;
    const faceRTop = 0.232;
    // Lower diamond glyph (y = 0.66)
    runeParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: -0.10, rx: 0.01, rz: 0.012 },
            { y: 0, rx: 0.056, rz: 0.018 },
            { y: 0.10, rx: 0.01, rz: 0.012 },
          ],
          4,
          [0.95, 0.85, 0.78],
          [1.0, 1.0, 1.0],
          { aoStrength: 0.06, decodeSrgb: false },
        ),
        nx * faceRBot,
        0.68,
        nz * faceRBot,
        0,
        a,
        0,
      ),
    );
    // Mid vertical ward rune stroke (y = 1.24 .. 1.62)
    runeParts.push(
      transformGeo(
        buildChamferedBeamGeo(0.034, 0.36, 0.022, 0.006, [0.95, 0.85, 0.78], [1.0, 1.0, 1.0], {
          aoStrength: 0.05,
          decodeSrgb: false,
        }),
        nx * faceRMid,
        1.24,
        nz * faceRMid,
        0,
        a,
        0,
      ),
    );
    // Upper eye/chevron rune glyph (y = 1.69)
    runeParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: -0.06, rx: 0.01, rz: 0.012 },
            { y: 0, rx: 0.062, rz: 0.018 },
            { y: 0.06, rx: 0.01, rz: 0.012 },
          ],
          4,
          [0.95, 0.85, 0.78],
          [1.0, 1.0, 1.0],
          { aoStrength: 0.06, decodeSrgb: false },
        ),
        nx * faceRTop,
        1.70,
        nz * faceRTop,
        0,
        a,
        0,
      ),
    );
  }

  // 4. Hovering Fractured Obsidian-Crimson Ward Crystal (local to wardCrystalPivot at y = 2.28)
  // Glowing crimson core crystal (y = -0.24 .. +0.29 -> world top ~ 2.57m)
  const crystalCore = buildSculptedLoft(
    [
      { y: -0.24, rx: 0.012, rz: 0.012 },
      { y: -0.08, rx: 0.115, rz: 0.115 },
      { y: 0.08, rx: 0.125, rz: 0.125 },
      { y: 0.29, rx: 0.012, rz: 0.012 },
    ],
    6,
    [0.95, 0.86, 0.80],
    [1.0, 1.0, 1.0],
    { aoStrength: 0.06, decodeSrgb: false },
  );
  // 3 Fractured obsidian armor shards floating tightly around the crimson crystal core
  const jacketParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    jacketParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: -0.16, rx: 0.022, rz: 0.014 },
            { y: 0.0, rx: 0.058, rz: 0.024 },
            { y: 0.18, rx: 0.018, rz: 0.012 },
          ],
          4,
          COL_OBSIDIAN_BASE,
          COL_OBSIDIAN_RIM,
          { metallicSpec: 0.42 },
        ),
        ca * 0.135,
        0.01,
        sa * 0.135,
        0,
        -a,
        0,
      ),
    );
  }

  // 5. Two Counter-Rotating Octagonal Warning Rune Rings (outer r=0.76, inner r=0.56)
  const outer = buildWardRingAssembly(0.76, 0.044, 8, 0.13);
  const inner = buildWardRingAssembly(0.55, 0.036, 6, 0.10);

  // 6. Custom GLSL Ward Aura Annulus Rings (ground warning sigil + mid-air pulse halo)
  const auraGround = buildWardAuraAnnulusGeo(0.68, 1.18, 0.10, 32);
  const auraMid = buildWardAuraAnnulusGeo(0.42, 0.92, 1.48, 32);

  const staticGeo = clampGeoMinY(mergeSculptedGeos(parts), 0);
  return {
    staticGeo,
    obeliskRunesGeo: mergeSculptedGeos(runeParts),
    outerRingStatic: outer.staticGeo,
    outerRingGlow: outer.glowGeo,
    innerRingStatic: inner.staticGeo,
    innerRingGlow: inner.glowGeo,
    crystalJacket: mergeSculptedGeos(jacketParts),
    crystalCore,
    auraGround,
    auraMid,
  };
}

// ----------------------------------------------------------------------------
// 4D. Subterranean Crystal Mana Font (`mana_wellspring`)
// ----------------------------------------------------------------------------

function buildManaWellspringGeos(): {
  staticGeo: THREE.BufferGeometry;
  cyanCrystalsGeo: THREE.BufferGeometry;
  violetCrystalsGeo: THREE.BufferGeometry;
  waterGeo: THREE.BufferGeometry;
  dropletGeo: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];
  const cyanParts: THREE.BufferGeometry[] = [];
  const violetParts: THREE.BufferGeometry[] = [];

  // 1. Tiered Carved Dark-Slate & Amethyst-Veined Octagonal Sanctuary Base (flush on y = 0.0)
  // Lower octagonal stone step (y = 0.0 .. 0.16)
  parts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.08, rz: 1.08 },
        { y: 0.12, rx: 1.04, rz: 1.04 },
        { y: 0.16, rx: 0.96, rz: 0.96 },
      ],
      8,
      8,
      COL_SLATE_BASE,
      COL_SLATE_RIM,
      { aoStrength: 0.34 },
    ),
  );
  // Mid amethyst-veined fluted pedestal collar (y = 0.16 .. 0.34)
  parts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.16, rx: 0.88, rz: 0.88, fluteAmp: 0.04 },
        { y: 0.28, rx: 0.78, rz: 0.78, fluteAmp: 0.06 },
        { y: 0.34, rx: 0.74, rz: 0.74, fluteAmp: 0.04 },
      ],
      8,
      8,
      COL_AMETHYST_STONE,
      COL_AMETHYST_RIM,
      { aoStrength: 0.30, metallicSpec: 0.24 },
    ),
  );

  // 2. TRUE OPEN-RIM Hollow Sculpted Sanctuary Basin Bowl (y = 0.32 .. 0.86)
  // Inner cavity floor at y = 0.44, completely OPEN top rim (innerRTop = 0.76, outerRTop = 0.94)
  parts.push(
    buildOpenBasinWallGeo(
      0.72,
      0.94,
      0.56,
      0.76,
      0.32,
      0.86,
      0.44,
      8,
      COL_AMETHYST_STONE,
      COL_AMETHYST_RIM,
      { aoStrength: 0.30, metallicSpec: 0.26, rimStrength: 0.48 },
    ),
  );
  // 8 Sculpted exterior stone buttress ribs hugging the outer basin wall (cleanly outside!)
  for (let b = 0; b < 8; b++) {
    const a = (b / 8) * TAU + Math.PI / 8;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    parts.push(
      buildCurvedTubeGeo(
        [
          [ca * 0.80, 0.24, sa * 0.80],
          [ca * 0.87, 0.56, sa * 0.87],
          [ca * 0.96, 0.84, sa * 0.96],
        ],
        [0.055, 0.048, 0.042],
        6,
        COL_SLATE_BASE,
        COL_SLATE_RIM,
      ),
    );
  }
  // Glowing crystal inlay crown segments around the open basin rim (r = 0.85, y = 0.86)
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const target = s % 2 === 0 ? cyanParts : violetParts;
    target.push(
      transformGeo(
        buildChamferedBeamGeo(0.24, 0.046, 0.062, 0.012, [0.90, 0.95, 1.0], [1.0, 1.0, 1.0], {
          aoStrength: 0.06,
          decodeSrgb: false,
        }),
        ca * 0.855,
        0.855,
        sa * 0.855,
        0,
        -a + Math.PI / 2,
        0,
      ),
    );
  }

  // 3. Central Carved Crystal Spire Fountainhead (rises from inner basin floor y = 0.44 .. 1.98)
  parts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.42, rx: 0.28, rz: 0.28, fluteAmp: 0.08 },
        { y: 0.72, rx: 0.22, rz: 0.22, fluteAmp: 0.10 },
        { y: 1.02, rx: 0.17, rz: 0.17, fluteAmp: 0.10 },
        { y: 1.18, rx: 0.21, rz: 0.21, fluteAmp: 0.06 },
      ],
      8,
      8,
      COL_SLATE_BASE,
      COL_SLATE_RIM,
      { aoStrength: 0.26, metallicSpec: 0.26 },
    ),
  );
  // Central towering faceted cyan crystal spire (y = 1.12 .. 2.02)
  cyanParts.push(
    transformGeo(
      buildCrystalSpireGeo(0.145, 0.90, 6, 0.02, -0.015, [0.84, 0.96, 1.0], [1.0, 1.0, 1.0], false),
      0,
      1.12,
      0,
    ),
  );
  // 3 Flanking violet crystal bloom petals crowning the fountainhead
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    violetParts.push(
      transformGeo(
        buildCrystalSpireGeo(0.082, 0.56, 5, 0.03, 0.02, [0.92, 0.84, 1.0], [1.0, 1.0, 1.0], false),
        ca * 0.12,
        1.06,
        sa * 0.12,
        sa * 0.34,
        -a,
        -ca * 0.34,
      ),
    );
  }

  // 4. 6 Clustered Multi-Spire Faceted Cyan & Violet Crystal Outcrops flanking the basin
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * TAU + 0.22;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const baseR = 0.96;
    const bx = ca * baseR;
    const bz = sa * baseR;
    const isCyanPrimary = c % 2 === 0;
    const primaryArr = isCyanPrimary ? cyanParts : violetParts;
    const accentArr = isCyanPrimary ? violetParts : cyanParts;

    // Stone crystal bed rock seated on lower step (y = 0.08 .. 0.24)
    parts.push(
      transformGeo(
        buildOreChunkGeo(0.19, 0.11, 0.19, 31.5 + c * 4.7, COL_SLATE_BASE, COL_SLATE_RIM, 0.22),
        bx,
        0.16,
        bz,
      ),
    );
    // Main tall tilted crystal spire (y = 0.16 .. ~1.34)
    const mainH = 0.84 + (c % 3) * 0.14;
    primaryArr.push(
      transformGeo(
        buildCrystalSpireGeo(0.105, mainH, 6, 0.02, 0.015, [0.88, 0.94, 1.0], [1.0, 1.0, 1.0], false),
        bx,
        0.16,
        bz,
        sa * 0.24,
        a,
        -ca * 0.24,
      ),
    );
    // Flanking medium secondary spire
    const tanX = -sa;
    const tanZ = ca;
    accentArr.push(
      transformGeo(
        buildCrystalSpireGeo(0.078, mainH * 0.64, 5, 0.015, 0.01, [0.90, 0.88, 1.0], [1.0, 1.0, 1.0], false),
        bx + tanX * 0.11,
        0.14,
        bz + tanZ * 0.11,
        sa * 0.38 + tanZ * 0.18,
        a + 0.6,
        -ca * 0.38 - tanX * 0.18,
      ),
    );
    // Flanking short crystal bud
    primaryArr.push(
      transformGeo(
        buildCrystalSpireGeo(0.064, mainH * 0.44, 5, -0.01, 0.015, [0.88, 0.94, 1.0], [1.0, 1.0, 1.0], false),
        bx - tanX * 0.10 + ca * 0.05,
        0.12,
        bz - tanZ * 0.10 + sa * 0.05,
        sa * 0.48 - tanZ * 0.20,
        a - 0.5,
        -ca * 0.48 + tanX * 0.20,
      ),
    );
  }

  // 5. Bioluminescent Spring Water Disc seated cleanly inside open basin rim (y = 0.75, r = 0.74)
  const waterGeo = buildWaterSurfaceDiscGeo(0.74, 0.74, 0.75, 4, 8);

  // 6. Sculpted Faceted Diamond/Teardrop Mana Droplet (36+ vertices)
  const dropletGeo = buildSculptedLoft(
    [
      { y: -0.065, rx: 0.008, rz: 0.008 },
      { y: -0.015, rx: 0.044, rz: 0.044 },
      { y: 0.025, rx: 0.036, rz: 0.036 },
      { y: 0.082, rx: 0.006, rz: 0.006 },
    ],
    6,
    [0.86, 0.95, 1.0],
    [1.0, 1.0, 1.0],
    { aoStrength: 0.05, decodeSrgb: false },
  );

  const staticGeo = clampGeoMinY(mergeSculptedGeos(parts), 0);
  return {
    staticGeo,
    cyanCrystalsGeo: mergeSculptedGeos(cyanParts),
    violetCrystalsGeo: mergeSculptedGeos(violetParts),
    waterGeo,
    dropletGeo,
  };
}

function buildSharedDungeonPropGeos(): SharedDungeonPropGeos {
  const mine = buildMineCartArchGeos();
  const crypt = buildCryptSarcophagusGeos();
  const ward = buildTrapWardPylonGeos();
  const well = buildManaWellspringGeos();

  return {
    mineStatic: mine.staticGeo,
    mineOreCrystals: mine.oreCrystalsGeo,
    mineLanternCage: mine.lanternCageGeo,
    mineLanternFlame: mine.lanternFlameGeo,

    cryptStatic: crypt.staticGeo,
    cryptEmberBeds: crypt.emberBedsGeo,
    cryptFlameCrown: crypt.flameCrownGeo,

    wardStatic: ward.staticGeo,
    wardObeliskRunes: ward.obeliskRunesGeo,
    wardOuterRingStatic: ward.outerRingStatic,
    wardOuterRingGlow: ward.outerRingGlow,
    wardInnerRingStatic: ward.innerRingStatic,
    wardInnerRingGlow: ward.innerRingGlow,
    wardCrystalJacket: ward.crystalJacket,
    wardCrystalCore: ward.crystalCore,
    wardAuraGround: ward.auraGround,
    wardAuraMid: ward.auraMid,

    wellspringStatic: well.staticGeo,
    wellspringCyanCrystals: well.cyanCrystalsGeo,
    wellspringVioletCrystals: well.violetCrystalsGeo,
    wellspringWater: well.waterGeo,
    wellspringDroplet: well.dropletGeo,
  };
}

// ============================================================================
// 5. Pooled Slot Architecture & Zero-Allocation DungeonPropsView
// ============================================================================

interface DungeonPropSlot {
  root: THREE.Group;
  active: boolean;
  kindIdx: number;
  proximity: number;
  prop: DetectedDungeonProp;

  // 1. Mine Cart & Timber Arch
  mineGroup: THREE.Group;
  lanternPivot: THREE.Group;
  mineLanternMat: THREE.MeshBasicMaterial;
  mineOreCrystalMat: THREE.MeshBasicMaterial;

  // 2. Crypt Sarcophagus & Pale Braziers
  cryptGroup: THREE.Group;
  brazierFlamePivotL: THREE.Group;
  brazierFlamePivotR: THREE.Group;
  cryptFlameMat: THREE.MeshBasicMaterial;
  cryptEmberMat: THREE.MeshBasicMaterial;

  // 3. Trap Ward Pylon
  wardGroup: THREE.Group;
  ringOuterTilt: THREE.Group;
  ringOuterPivot: THREE.Group;
  ringInnerTilt: THREE.Group;
  ringInnerPivot: THREE.Group;
  wardCrystalPivot: THREE.Group;
  wardGlowMat: THREE.MeshBasicMaterial;
  wardAuraMat: THREE.ShaderMaterial;
  ringAngleA: number;
  ringAngleB: number;
  crystalAngle: number;

  // 4. Mana Wellspring
  wellspringGroup: THREE.Group;
  wellspringWaterMat: THREE.ShaderMaterial;
  wellspringCyanMat: THREE.MeshBasicMaterial;
  wellspringVioletMat: THREE.MeshBasicMaterial;
  droplets: THREE.Mesh[];
  dropletMats: THREE.MeshBasicMaterial[];
  dropletPhase: number;
}

export class DungeonPropsView {
  readonly group: THREE.Group;

  private readonly maxProps: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly opaqueMat: THREE.MeshBasicMaterial;
  private readonly sharedGeos: SharedDungeonPropGeos;
  private readonly slots: DungeonPropSlot[] = [];
  private readonly activePropsList: DetectedDungeonProp[] = [];

  // Pre-allocated zero-allocation scan candidate buffers
  private readonly candCap: number;
  private readonly candKind: Int8Array;
  private readonly candX: Int32Array;
  private readonly candY: Int32Array;
  private readonly candZ: Int32Array;
  private readonly candCx: Float32Array;
  private readonly candCy: Float32Array;
  private readonly candCz: Float32Array;
  private readonly candYaw: Float32Array;
  private readonly candSeed: Float32Array;
  private readonly candDistSq: Float32Array;
  private readonly candOrder: Int32Array;

  private _activeCount = 0;
  private _visibleCount = 0;

  private hasScanned = false;
  private scanAccum = 0;
  private lastScanTime = -Infinity;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;
  private lastDim = -1;
  private disposed = false;

  constructor(scene?: THREE.Scene | DungeonPropsViewOptions, opts?: DungeonPropsViewOptions) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: DungeonPropsViewOptions | undefined = opts;
    if (
      scene &&
      typeof (scene as THREE.Scene).add === 'function' &&
      (scene as THREE.Object3D).isObject3D
    ) {
      parentScene = scene as THREE.Scene;
    } else if (scene && !opts) {
      resolvedOpts = scene as DungeonPropsViewOptions;
    }

    const rawMax = resolvedOpts?.maxProps;
    const rawScanR = resolvedOpts?.scanRadius;
    const rawScanY = resolvedOpts?.scanYRadius;
    const rawInterval = resolvedOpts?.scanInterval;

    this.maxProps = clamp(Number.isFinite(rawMax) ? Math.floor(rawMax!) : 12, 1, 64);
    this.scanRadius = clamp(Number.isFinite(rawScanR) ? Math.floor(rawScanR!) : 20, 2, 48);
    this.scanYRadius = clamp(Number.isFinite(rawScanY) ? Math.floor(rawScanY!) : 6, 1, 24);
    this.scanInterval = clamp(Number.isFinite(rawInterval) ? rawInterval! : 0.45, 0.05, 5.0);

    this.candCap = Math.max(this.maxProps * 4, 48);
    this.candKind = new Int8Array(this.candCap);
    this.candX = new Int32Array(this.candCap);
    this.candY = new Int32Array(this.candCap);
    this.candZ = new Int32Array(this.candCap);
    this.candCx = new Float32Array(this.candCap);
    this.candCy = new Float32Array(this.candCap);
    this.candCz = new Float32Array(this.candCap);
    this.candYaw = new Float32Array(this.candCap);
    this.candSeed = new Float32Array(this.candCap);
    this.candDistSq = new Float32Array(this.candCap);
    this.candOrder = new Int32Array(this.candCap);

    this.group = new THREE.Group();
    this.group.name = 'DungeonPropsView';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.sharedGeos = buildSharedDungeonPropGeos();
    this.geometries.push(
      this.sharedGeos.mineStatic,
      this.sharedGeos.mineOreCrystals,
      this.sharedGeos.mineLanternCage,
      this.sharedGeos.mineLanternFlame,
      this.sharedGeos.cryptStatic,
      this.sharedGeos.cryptEmberBeds,
      this.sharedGeos.cryptFlameCrown,
      this.sharedGeos.wardStatic,
      this.sharedGeos.wardObeliskRunes,
      this.sharedGeos.wardOuterRingStatic,
      this.sharedGeos.wardOuterRingGlow,
      this.sharedGeos.wardInnerRingStatic,
      this.sharedGeos.wardInnerRingGlow,
      this.sharedGeos.wardCrystalJacket,
      this.sharedGeos.wardCrystalCore,
      this.sharedGeos.wardAuraGround,
      this.sharedGeos.wardAuraMid,
      this.sharedGeos.wellspringStatic,
      this.sharedGeos.wellspringCyanCrystals,
      this.sharedGeos.wellspringVioletCrystals,
      this.sharedGeos.wellspringWater,
      this.sharedGeos.wellspringDroplet,
    );

    this.opaqueMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
      }),
    );

    for (let i = 0; i < this.maxProps; i++) {
      const slot = this.createSlot(i);
      this.slots.push(slot);
      this.group.add(slot.root);
    }
  }

  get root(): THREE.Group {
    return this.group;
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveProps(): readonly DetectedDungeonProp[] {
    return this.activePropsList;
  }

  getProximityFactor(keyOrIndex: string | number): number {
    if (typeof keyOrIndex === 'number') {
      if (!Number.isInteger(keyOrIndex) || keyOrIndex < 0 || keyOrIndex >= this._activeCount) {
        return 0;
      }
      return this.slots[keyOrIndex].proximity;
    }
    if (typeof keyOrIndex === 'string') {
      for (let i = 0; i < this._activeCount; i++) {
        if (this.slots[i].prop.key === keyOrIndex) {
          return this.slots[i].proximity;
        }
      }
    }
    return 0;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private createSlot(index: number): DungeonPropSlot {
    const root = new THREE.Group();
    root.name = `DungeonPropSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // 1. Abandoned Ore Cart & Braced Timber Mine Arch (`mine_cart_arch`)
    // ------------------------------------------------------------------------
    const mineGroup = new THREE.Group();
    mineGroup.name = 'mine_cart_arch';
    mineGroup.visible = false;

    const mineStaticMesh = new THREE.Mesh(this.sharedGeos.mineStatic, this.opaqueMat);
    mineStaticMesh.frustumCulled = false;
    mineGroup.add(mineStaticMesh);

    const mineOreCrystalMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.32, 1.48, 1.66),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const mineOreCrystalMesh = new THREE.Mesh(this.sharedGeos.mineOreCrystals, mineOreCrystalMat);
    mineOreCrystalMesh.frustumCulled = false;
    mineGroup.add(mineOreCrystalMesh);

    const lanternPivot = new THREE.Group();
    lanternPivot.name = 'lanternPivot';
    lanternPivot.position.set(0, 2.31, -0.04);

    const lanternCageMesh = new THREE.Mesh(this.sharedGeos.mineLanternCage, this.opaqueMat);
    lanternCageMesh.frustumCulled = false;
    lanternPivot.add(lanternCageMesh);

    const mineLanternMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.68, 1.06, 0.34),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const lanternFlameMesh = new THREE.Mesh(this.sharedGeos.mineLanternFlame, mineLanternMat);
    lanternFlameMesh.frustumCulled = false;
    lanternPivot.add(lanternFlameMesh);

    mineGroup.add(lanternPivot);
    root.add(mineGroup);

    // ------------------------------------------------------------------------
    // 2. Catacomb Sarcophagus & Pale Crypt Braziers (`crypt_sarcophagus`)
    // ------------------------------------------------------------------------
    const cryptGroup = new THREE.Group();
    cryptGroup.name = 'crypt_sarcophagus';
    cryptGroup.visible = false;

    const cryptStaticMesh = new THREE.Mesh(this.sharedGeos.cryptStatic, this.opaqueMat);
    cryptStaticMesh.frustumCulled = false;
    cryptGroup.add(cryptStaticMesh);

    const cryptEmberMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.34, 1.24, 1.38),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const cryptEmberMesh = new THREE.Mesh(this.sharedGeos.cryptEmberBeds, cryptEmberMat);
    cryptEmberMesh.frustumCulled = false;
    cryptGroup.add(cryptEmberMesh);

    const cryptFlameMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.56, 1.62, 1.72),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const brazierFlamePivotL = new THREE.Group();
    brazierFlamePivotL.name = 'brazierFlamePivotL';
    brazierFlamePivotL.position.set(-0.94, 1.29, 0);
    const flameMeshL = new THREE.Mesh(this.sharedGeos.cryptFlameCrown, cryptFlameMat);
    flameMeshL.frustumCulled = false;
    brazierFlamePivotL.add(flameMeshL);
    cryptGroup.add(brazierFlamePivotL);

    const brazierFlamePivotR = new THREE.Group();
    brazierFlamePivotR.name = 'brazierFlamePivotR';
    brazierFlamePivotR.position.set(0.94, 1.29, 0);
    const flameMeshR = new THREE.Mesh(this.sharedGeos.cryptFlameCrown, cryptFlameMat);
    flameMeshR.frustumCulled = false;
    brazierFlamePivotR.add(flameMeshR);
    cryptGroup.add(brazierFlamePivotR);

    root.add(cryptGroup);

    // ------------------------------------------------------------------------
    // 3. Dungeon Rune Trap Pylon (`trap_ward_pylon`)
    // ------------------------------------------------------------------------
    const wardGroup = new THREE.Group();
    wardGroup.name = 'trap_ward_pylon';
    wardGroup.visible = false;

    const wardStaticMesh = new THREE.Mesh(this.sharedGeos.wardStatic, this.opaqueMat);
    wardStaticMesh.frustumCulled = false;
    wardGroup.add(wardStaticMesh);

    const wardGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.92, 0.34, 0.12),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const wardObeliskRunesMesh = new THREE.Mesh(this.sharedGeos.wardObeliskRunes, wardGlowMat);
    wardObeliskRunesMesh.frustumCulled = false;
    wardGroup.add(wardObeliskRunesMesh);

    // Tilted outer counter-rotating rune ring
    const ringOuterTilt = new THREE.Group();
    ringOuterTilt.name = 'ringOuterTilt';
    ringOuterTilt.position.set(0, 1.48, 0);
    ringOuterTilt.rotation.set(0.34, 0, -0.24);
    const ringOuterPivot = new THREE.Group();
    ringOuterPivot.name = 'ringOuterPivot';
    const outerStaticMesh = new THREE.Mesh(this.sharedGeos.wardOuterRingStatic, this.opaqueMat);
    outerStaticMesh.frustumCulled = false;
    const outerGlowMesh = new THREE.Mesh(this.sharedGeos.wardOuterRingGlow, wardGlowMat);
    outerGlowMesh.frustumCulled = false;
    ringOuterPivot.add(outerStaticMesh, outerGlowMesh);
    ringOuterTilt.add(ringOuterPivot);
    wardGroup.add(ringOuterTilt);

    // Tilted inner counter-rotating rune ring
    const ringInnerTilt = new THREE.Group();
    ringInnerTilt.name = 'ringInnerTilt';
    ringInnerTilt.position.set(0, 1.48, 0);
    ringInnerTilt.rotation.set(-0.38, 0.42, 0.28);
    const ringInnerPivot = new THREE.Group();
    ringInnerPivot.name = 'ringInnerPivot';
    const innerStaticMesh = new THREE.Mesh(this.sharedGeos.wardInnerRingStatic, this.opaqueMat);
    innerStaticMesh.frustumCulled = false;
    const innerGlowMesh = new THREE.Mesh(this.sharedGeos.wardInnerRingGlow, wardGlowMat);
    innerGlowMesh.frustumCulled = false;
    ringInnerPivot.add(innerStaticMesh, innerGlowMesh);
    ringInnerTilt.add(ringInnerPivot);
    wardGroup.add(ringInnerTilt);

    // Hovering fractured obsidian-crimson ward crystal
    const wardCrystalPivot = new THREE.Group();
    wardCrystalPivot.name = 'wardCrystalPivot';
    wardCrystalPivot.position.set(0, 2.28, 0);
    const crystalJacketMesh = new THREE.Mesh(this.sharedGeos.wardCrystalJacket, this.opaqueMat);
    crystalJacketMesh.frustumCulled = false;
    const crystalCoreMesh = new THREE.Mesh(this.sharedGeos.wardCrystalCore, wardGlowMat);
    crystalCoreMesh.frustumCulled = false;
    wardCrystalPivot.add(crystalJacketMesh, crystalCoreMesh);
    wardGroup.add(wardCrystalPivot);

    // Custom GLSL ward aura rings (NormalBlending, clamped <= 1.8 HDR)
    const wardAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WARD_RING_VERT,
        fragmentShader: WARD_RING_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uProximity: { value: 0 },
          uDormantColor: { value: new THREE.Color(1.05, 0.36, 0.14) },
          uAlertColor: { value: new THREE.Color(1.76, 0.48, 0.16) },
        },
      }),
    );
    const wardAuraGroundMesh = new THREE.Mesh(this.sharedGeos.wardAuraGround, wardAuraMat);
    wardAuraGroundMesh.renderOrder = 2;
    wardAuraGroundMesh.frustumCulled = false;
    wardGroup.add(wardAuraGroundMesh);

    const wardAuraMidMesh = new THREE.Mesh(this.sharedGeos.wardAuraMid, wardAuraMat);
    wardAuraMidMesh.renderOrder = 2;
    wardAuraMidMesh.frustumCulled = false;
    wardGroup.add(wardAuraMidMesh);

    root.add(wardGroup);

    // ------------------------------------------------------------------------
    // 4. Subterranean Crystal Mana Font (`mana_wellspring`)
    // ------------------------------------------------------------------------
    const wellspringGroup = new THREE.Group();
    wellspringGroup.name = 'mana_wellspring';
    wellspringGroup.visible = false;

    const wellspringStaticMesh = new THREE.Mesh(this.sharedGeos.wellspringStatic, this.opaqueMat);
    wellspringStaticMesh.frustumCulled = false;
    wellspringGroup.add(wellspringStaticMesh);

    const wellspringCyanMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.28, 1.48, 1.68),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const cyanCrystalMesh = new THREE.Mesh(
      this.sharedGeos.wellspringCyanCrystals,
      wellspringCyanMat,
    );
    cyanCrystalMesh.frustumCulled = false;
    wellspringGroup.add(cyanCrystalMesh);

    const wellspringVioletMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.16, 0.48, 1.68),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const violetCrystalMesh = new THREE.Mesh(
      this.sharedGeos.wellspringVioletCrystals,
      wellspringVioletMat,
    );
    violetCrystalMesh.frustumCulled = false;
    wellspringGroup.add(violetCrystalMesh);

    const wellspringWaterMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WELLSPRING_WATER_VERT,
        fragmentShader: WELLSPRING_WATER_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uProximity: { value: 0 },
          uDeepColor: { value: new THREE.Color(0.03, 0.11, 0.30) },
          uCyanColor: { value: new THREE.Color(0.09, 1.12, 1.62) },
          uVioletColor: { value: new THREE.Color(1.06, 0.36, 1.62) },
        },
      }),
    );
    const wellspringWaterMesh = new THREE.Mesh(this.sharedGeos.wellspringWater, wellspringWaterMat);
    wellspringWaterMesh.renderOrder = 1;
    wellspringWaterMesh.frustumCulled = false;
    wellspringGroup.add(wellspringWaterMesh);

    const droplets: THREE.Mesh[] = [];
    const dropletMats: THREE.MeshBasicMaterial[] = [];
    for (let d = 0; d < MANA_DROPLET_COUNT; d++) {
      const isCyan = d % 2 === 0;
      const dMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          color: isCyan ? new THREE.Color(0.36, 1.54, 1.72) : new THREE.Color(1.24, 0.52, 1.72),
          toneMapped: false,
          blending: THREE.NormalBlending,
        }),
      );
      const dMesh = new THREE.Mesh(this.sharedGeos.wellspringDroplet, dMat);
      dMesh.name = `manaDroplet_${d}`;
      dMesh.position.set(0, 1.0 + d * 0.16, 0);
      dMesh.frustumCulled = false;
      wellspringGroup.add(dMesh);
      droplets.push(dMesh);
      dropletMats.push(dMat);
    }

    root.add(wellspringGroup);

    return {
      root,
      active: false,
      kindIdx: -1,
      proximity: 0,
      prop: {
        key: '',
        kind: 'mine_cart_arch',
        x: 0,
        y: 0,
        z: 0,
        cx: 0,
        cy: 0,
        cz: 0,
        yaw: 0,
        seed: 0,
      },
      mineGroup,
      lanternPivot,
      mineLanternMat,
      mineOreCrystalMat,
      cryptGroup,
      brazierFlamePivotL,
      brazierFlamePivotR,
      cryptFlameMat,
      cryptEmberMat,
      wardGroup,
      ringOuterTilt,
      ringOuterPivot,
      ringInnerTilt,
      ringInnerPivot,
      wardCrystalPivot,
      wardGlowMat,
      wardAuraMat,
      ringAngleA: 0,
      ringAngleB: 0,
      crystalAngle: 0,
      wellspringGroup,
      wellspringWaterMat,
      wellspringCyanMat,
      wellspringVioletMat,
      droplets,
      dropletMats,
      dropletPhase: 0,
    };
  }

  private configureSlotKind(slot: DungeonPropSlot, kIdx: number, seed: number): void {
    slot.kindIdx = kIdx;
    slot.mineGroup.visible = kIdx === 0;
    slot.cryptGroup.visible = kIdx === 1;
    slot.wardGroup.visible = kIdx === 2;
    slot.wellspringGroup.visible = kIdx === 3;

    const phase = seed * TAU;
    slot.wardAuraMat.uniforms.uPhase.value = phase;
    slot.wellspringWaterMat.uniforms.uPhase.value = phase;
    slot.ringAngleA = phase * 0.5;
    slot.ringAngleB = -phase * 0.5;
    slot.crystalAngle = phase;
    slot.dropletPhase = seed;
  }

  private mountIntoSlot(
    slot: DungeonPropSlot,
    kIdx: number,
    x: number,
    y: number,
    z: number,
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    seed: number,
    explicitKey?: string,
  ): void {
    const safeX = Number.isFinite(x) ? Math.floor(x) : 0;
    const safeY = Number.isFinite(y) ? Math.floor(y) : 0;
    const safeZ = Number.isFinite(z) ? Math.floor(z) : 0;
    const safeCx = Number.isFinite(cx) ? cx : safeX + 0.5;
    const safeCy = Number.isFinite(cy) ? cy : safeY + 1.0;
    const safeCz = Number.isFinite(cz) ? cz : safeZ + 0.5;
    const safeYaw = Number.isFinite(yaw) ? yaw : 0;
    const safeSeed = Number.isFinite(seed) ? seed : hash01(safeX, safeY, safeZ, kIdx * 59 + 4127);

    const sameIdentity =
      slot.active &&
      slot.kindIdx === kIdx &&
      slot.prop.x === safeX &&
      slot.prop.y === safeY &&
      slot.prop.z === safeZ;

    const p = slot.prop;
    if (!sameIdentity) {
      const kind = DUNGEON_PROP_KINDS[kIdx];
      p.key = explicitKey ?? `${kind}:${safeX},${safeY},${safeZ}`;
      p.kind = kind;
      p.x = safeX;
      p.y = safeY;
      p.z = safeZ;
      p.seed = safeSeed;
      slot.proximity = 0;
    }

    p.cx = safeCx;
    p.cy = safeCy;
    p.cz = safeCz;
    p.yaw = safeYaw;

    if (!slot.active || slot.kindIdx !== kIdx || !sameIdentity) {
      this.configureSlotKind(slot, kIdx, safeSeed);
    }

    slot.active = true;
    slot.root.visible = true;
    slot.root.position.set(safeCx, safeCy, safeCz);
    slot.root.rotation.set(0, safeYaw, 0);
  }

  setProps(props: readonly DetectedDungeonProp[], dim = 0): void {
    if (this.disposed) return;

    const safeDim = Number.isFinite(dim) ? Math.trunc(dim) : 0;
    this.lastDim = safeDim;
    this.group.visible = true;

    const count = Math.min(this.maxProps, props.length);
    this.activePropsList.length = 0;

    for (let i = 0; i < count; i++) {
      const src = props[i];
      const kIdx = kindIndex(src.kind);
      const slot = this.slots[i];
      const seed = Number.isFinite(src.seed)
        ? src.seed
        : hash01(src.x | 0, src.y | 0, src.z | 0, kIdx * 59 + 4127);
      this.mountIntoSlot(
        slot,
        kIdx,
        src.x,
        src.y,
        src.z,
        src.cx,
        src.cy,
        src.cz,
        src.yaw,
        seed,
        src.key,
      );
      this.activePropsList.push(slot.prop);
    }

    for (let i = count; i < this.maxProps; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.proximity = 0;
      slot.root.visible = false;
    }

    this._activeCount = count;
    this._visibleCount = count;
    this.hasScanned = true;
    this.scanAccum = 0;
    this.lastScanTime = -Infinity;
  }

  /** Zero-allocation nearby dungeon anchor scanner populating pooled prop slots. */
  private scanWorldIntoSlots(
    world: DungeonPropWorldReader,
    px: number,
    py: number,
    pz: number,
  ): void {
    const r = this.scanRadius;
    const ry = this.scanYRadius;
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const z0 = Math.floor(pz);

    let nCand = 0;
    const cap = this.candCap;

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

          if (world.getBlock(bx, by + 1, bz) !== 0) continue;
          if (world.getBlock(bx, by + 2, bz) !== 0) continue;

          // Guard against duplicate exact tile
          let dup = false;
          for (let k = 0; k < nCand; k++) {
            if (this.candX[k] === bx && this.candY[k] === by && this.candZ[k] === bz) {
              dup = true;
              break;
            }
          }
          if (dup) continue;

          const seed = hash01(bx, by, bz, id * 59 + 4127);
          const cx = bx + 0.5;
          const cy = by + anchorTopOffset(id);
          const cz = bz + 0.5;
          const ddx = cx - px;
          const ddy = cy - py;
          const ddz = cz - pz;
          const distSq = ddx * ddx + ddy * ddy + ddz * ddz;
          const yaw = (Math.floor(seed * 8) * Math.PI) / 4;

          let writeIdx = nCand;
          if (nCand < cap) {
            nCand++;
          } else {
            let worstIdx = 0;
            let worstDist = this.candDistSq[0];
            for (let k = 1; k < cap; k++) {
              if (this.candDistSq[k] > worstDist) {
                worstDist = this.candDistSq[k];
                worstIdx = k;
              }
            }
            if (distSq >= worstDist) continue;
            writeIdx = worstIdx;
          }

          this.candKind[writeIdx] = kIdx;
          this.candX[writeIdx] = bx;
          this.candY[writeIdx] = by;
          this.candZ[writeIdx] = bz;
          this.candCx[writeIdx] = cx;
          this.candCy[writeIdx] = cy;
          this.candCz[writeIdx] = cz;
          this.candYaw[writeIdx] = yaw;
          this.candSeed[writeIdx] = seed;
          this.candDistSq[writeIdx] = distSq;
        }
      }
    }

    // Insertion-sort deterministically by (distSq, y, x, z) — zero allocations
    for (let i = 0; i < nCand; i++) {
      let pos = i;
      const idist = this.candDistSq[i];
      const iy = this.candY[i];
      const ix = this.candX[i];
      const iz = this.candZ[i];
      while (pos > 0) {
        const prev = this.candOrder[pos - 1];
        let less = false;
        if (idist !== this.candDistSq[prev]) {
          less = idist < this.candDistSq[prev];
        } else if (iy !== this.candY[prev]) {
          less = iy < this.candY[prev];
        } else if (ix !== this.candX[prev]) {
          less = ix < this.candX[prev];
        } else {
          less = iz < this.candZ[prev];
        }
        if (!less) break;
        this.candOrder[pos] = prev;
        pos--;
      }
      this.candOrder[pos] = i;
    }

    const nPick = Math.min(nCand, this.maxProps);
    this.activePropsList.length = 0;

    for (let i = 0; i < nPick; i++) {
      const ci = this.candOrder[i];
      const slot = this.slots[i];
      this.mountIntoSlot(
        slot,
        this.candKind[ci],
        this.candX[ci],
        this.candY[ci],
        this.candZ[ci],
        this.candCx[ci],
        this.candCy[ci],
        this.candCz[ci],
        this.candYaw[ci],
        this.candSeed[ci],
      );
      this.activePropsList.push(slot.prop);
    }

    for (let i = nPick; i < this.maxProps; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.proximity = 0;
      slot.root.visible = false;
    }

    this._activeCount = nPick;
    this._visibleCount = nPick;
  }

  update(
    dt: number,
    time: number,
    px: number,
    py: number,
    pz: number,
    dim: number,
    world: DungeonPropWorldReader | null,
  ): void {
    if (this.disposed) return;

    const rawDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const scanDt = clamp(rawDt, 0, 5.0);
    const animDt = clamp(rawDt, 0, 0.25);
    const safeTime = Number.isFinite(time) ? time : 0;
    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;
    const safeDim = Number.isFinite(dim) ? Math.trunc(dim) : 0;

    // Check dimension switches FIRST (before world !== null) so stale props clear immediately
    if (safeDim !== this.lastDim) {
      this.clearSlotsOnly();
      this.hasScanned = false;
      this.scanAccum = 0;
      this.lastScanTime = -Infinity;
      this.lastDim = safeDim;
    }

    this.group.visible = true;

    if (world !== null) {
      this.scanAccum += scanDt;
      const moveSq =
        (safePx - this.lastScanX) * (safePx - this.lastScanX) +
        (safePy - this.lastScanY) * (safePy - this.lastScanY) +
        (safePz - this.lastScanZ) * (safePz - this.lastScanZ);
      const elapsedByTime =
        this.hasScanned &&
        (safeTime - this.lastScanTime >= this.scanInterval || safeTime < this.lastScanTime);

      if (
        !this.hasScanned ||
        this.scanAccum >= this.scanInterval ||
        elapsedByTime ||
        moveSq > 12.25
      ) {
        this.scanAccum = 0;
        this.hasScanned = true;
        this.lastScanTime = safeTime;
        this.lastScanX = safePx;
        this.lastScanY = safePy;
        this.lastScanZ = safePz;
        this.scanWorldIntoSlots(world, safePx, safePy, safePz);
      }
    }

    // Animate all active subterranean props & compute live proximity reactivity (zero heap allocs)
    let vis = 0;
    for (let i = 0; i < this._activeCount; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }

      const ddx = slot.prop.cx - safePx;
      const ddy = slot.prop.cy - safePy;
      const ddz = slot.prop.cz - safePz;
      const dist = Math.hypot(ddx, ddy, ddz);
      const prox = computeProximityFactor(dist, DUNGEON_PROP_PROXIMITY_RADIUS);
      slot.proximity = prox;

      const phase = slot.prop.seed * TAU;
      slot.root.visible = true;
      vis++;

      if (slot.kindIdx === 0) {
        this.animateMineCartArch(slot, safeTime, phase, prox);
      } else if (slot.kindIdx === 1) {
        this.animateCryptSarcophagus(slot, safeTime, phase, prox);
      } else if (slot.kindIdx === 2) {
        this.animateTrapWardPylon(slot, safeTime, animDt, phase, prox);
      } else if (slot.kindIdx === 3) {
        this.animateManaWellspring(slot, safeTime, animDt, phase, prox);
      }
    }

    this._visibleCount = vis;
  }

  private animateMineCartArch(
    slot: DungeonPropSlot,
    time: number,
    phase: number,
    prox: number,
  ): void {
    // Pendulum-swaying brass miner's oil lantern under top crossbeam
    const swingZ = Math.sin(time * 1.48 + phase) * 0.14 + Math.sin(time * 2.9 + phase * 1.4) * 0.032;
    const swingX = Math.cos(time * 1.18 + phase * 0.8) * 0.068;
    slot.lanternPivot.rotation.set(swingX, Math.sin(time * 0.65 + phase) * 0.08, swingZ);

    // Warm flickering amber oil flame (<= 1.76 HDR)
    const flicker =
      0.88 +
      0.09 * Math.sin(time * 11.4 + phase) +
      0.05 * Math.cos(time * 18.2 + phase * 1.3);
    const level = lerp(0.84, 1.0, prox) * flicker;
    setClampedRGB(SCRATCH_COLOR, 1.76 * level, 1.08 * level, 0.34 * level, 1.76);
    slot.mineLanternMat.color.copy(SCRATCH_COLOR);

    // Glowing luminous mana-cyan crystal shards nestled in the ore cart (<= 1.72 HDR)
    const cPulse = (0.82 + 0.18 * Math.sin(time * 2.4 + phase)) * lerp(0.84, 1.0, prox);
    setClampedRGB(SCRATCH_COLOR, 0.30 * cPulse, 1.54 * cPulse, 1.72 * cPulse, 1.72);
    slot.mineOreCrystalMat.color.copy(SCRATCH_COLOR);
  }

  private animateCryptSarcophagus(
    slot: DungeonPropSlot,
    time: number,
    phase: number,
    prox: number,
  ): void {
    // Organic asynchronous flickering & sway on both 3-petal pale-cyan crypt braziers
    const pulseL = 0.88 + 0.12 * Math.sin(time * 7.6 + phase) + 0.05 * Math.cos(time * 13.4 + phase);
    const pulseR =
      0.88 + 0.12 * Math.sin(time * 8.1 + phase + 2.1) + 0.05 * Math.cos(time * 14.2 + phase);

    slot.brazierFlamePivotL.rotation.set(
      Math.sin(time * 2.8 + phase) * 0.10,
      time * 0.45 + phase,
      Math.cos(time * 3.1 + phase) * 0.11,
    );
    slot.brazierFlamePivotL.scale.set(
      0.92 + 0.10 * pulseL,
      (0.90 + 0.16 * pulseL) * lerp(0.94, 1.08, prox),
      0.92 + 0.10 * pulseL,
    );

    slot.brazierFlamePivotR.rotation.set(
      Math.cos(time * 2.6 + phase + 1.5) * 0.10,
      -time * 0.42 + phase + 1.1,
      Math.sin(time * 3.3 + phase + 1.9) * 0.11,
    );
    slot.brazierFlamePivotR.scale.set(
      0.92 + 0.10 * pulseR,
      (0.90 + 0.16 * pulseR) * lerp(0.94, 1.08, prox),
      0.92 + 0.10 * pulseR,
    );

    // Ethereal pale-cyan ghostfire flames (<= 1.76 HDR)
    const flameBoost = lerp(0.84, 1.0, prox) * (0.90 + 0.10 * Math.sin(time * 6.4 + phase));
    setClampedRGB(SCRATCH_COLOR, 0.54 * flameBoost, 1.66 * flameBoost, 1.76 * flameBoost, 1.76);
    slot.cryptFlameMat.color.copy(SCRATCH_COLOR);

    // Spectral ember beds inside open ribbed bowls (<= 1.48 HDR)
    const emberBoost = lerp(0.78, 1.0, prox) * (0.92 + 0.08 * Math.cos(time * 4.2 + phase));
    setClampedRGB(SCRATCH_COLOR, 0.34 * emberBoost, 1.32 * emberBoost, 1.48 * emberBoost, 1.48);
    slot.cryptEmberMat.color.copy(SCRATCH_COLOR);
  }

  private animateTrapWardPylon(
    slot: DungeonPropSlot,
    time: number,
    animDt: number,
    phase: number,
    prox: number,
  ): void {
    // 7-block proximity acceleration: calm dormant -> urgent high-speed counter-rotation
    const outerSpeed = lerp(0.55, 3.4, prox);
    const innerSpeed = lerp(0.72, 4.1, prox);
    slot.ringAngleA += animDt * outerSpeed;
    slot.ringAngleB -= animDt * innerSpeed;
    if (slot.ringAngleA > 1e6) slot.ringAngleA -= 1e6;
    if (slot.ringAngleB < -1e6) slot.ringAngleB += 1e6;

    slot.ringOuterPivot.rotation.set(0, slot.ringAngleA, 0);
    slot.ringInnerPivot.rotation.set(0, slot.ringAngleB, 0);

    // Subtle gyroscopic nutation on tilt frames
    const wobble = lerp(0.04, 0.10, prox);
    slot.ringOuterTilt.rotation.set(
      0.34 + Math.sin(time * 1.6 + phase) * wobble,
      0,
      -0.24 + Math.cos(time * 1.4 + phase) * wobble,
    );
    slot.ringInnerTilt.rotation.set(
      -0.38 + Math.cos(time * 1.9 + phase) * wobble,
      0.42,
      0.28 + Math.sin(time * 1.7 + phase) * wobble,
    );

    // Hovering fractured obsidian-crimson ward crystal bobs & accelerates spin with proximity
    slot.crystalAngle += animDt * lerp(0.65, 2.8, prox);
    if (slot.crystalAngle > 1e6) slot.crystalAngle -= 1e6;
    const bob = Math.sin(time * lerp(2.0, 5.2, prox) + phase) * lerp(0.035, 0.062, prox);
    slot.wardCrystalPivot.position.set(0, 2.28 + bob, 0);
    slot.wardCrystalPivot.rotation.set(
      Math.sin(time * 1.8 + phase) * 0.08,
      slot.crystalAngle,
      Math.cos(time * 1.5 + phase) * 0.08,
    );

    // Crimson-amber warning runes, ring inlays & crystal core brighten dramatically (dormant ~0.52 -> vivid <= 1.78 HDR)
    const pulse = 0.86 + 0.14 * Math.sin(time * lerp(2.4, 9.2, prox) + phase);
    const alertLevel = lerp(0.52, 1.0, prox) * pulse;
    const r = lerp(1.06, 1.78, prox) * alertLevel;
    const g = lerp(0.40, 0.56, prox) * alertLevel;
    const b = lerp(0.14, 0.18, prox) * alertLevel;
    setClampedRGB(SCRATCH_COLOR, r, g, b, 1.78);
    slot.wardGlowMat.color.copy(SCRATCH_COLOR);

    // Custom GLSL ward aura pulse rings
    slot.wardAuraMat.uniforms.uTime.value = time;
    slot.wardAuraMat.uniforms.uProximity.value = prox;
  }

  private animateManaWellspring(
    slot: DungeonPropSlot,
    time: number,
    animDt: number,
    phase: number,
    prox: number,
  ): void {
    // Swirling bioluminescent cyan-violet spring water
    slot.wellspringWaterMat.uniforms.uTime.value = time;
    slot.wellspringWaterMat.uniforms.uProximity.value = prox;

    // Clustered translucent cyan & violet crystal outcrops breathe softly and brighten on approach
    const breatheCyan = (0.86 + 0.14 * Math.sin(time * 2.2 + phase)) * lerp(0.84, 1.0, prox);
    setClampedRGB(SCRATCH_COLOR, 0.28 * breatheCyan, 1.56 * breatheCyan, 1.76 * breatheCyan, 1.76);
    slot.wellspringCyanMat.color.copy(SCRATCH_COLOR);

    const breatheViolet =
      (0.86 + 0.14 * Math.cos(time * 2.0 + phase + 1.2)) * lerp(0.84, 1.0, prox);
    setClampedRGB(
      SCRATCH_COLOR,
      1.24 * breatheViolet,
      0.50 * breatheViolet,
      1.76 * breatheViolet,
      1.76,
    );
    slot.wellspringVioletMat.color.copy(SCRATCH_COLOR);

    // 8 Rising glowing faceted mana droplets along graceful helical paths (y = 0.74 -> 2.34)
    slot.dropletPhase += animDt * lerp(0.24, 0.56, prox);
    if (slot.dropletPhase > 1e6) slot.dropletPhase -= 1e6;

    for (let d = 0; d < MANA_DROPLET_COUNT; d++) {
      const dm = slot.droplets[d];
      const raw = slot.dropletPhase + d / MANA_DROPLET_COUNT;
      const u = raw - Math.floor(raw); // 0..1 vertical travel progress

      const env = smoothstep(0.0, 0.16, u) * (1.0 - smoothstep(0.78, 1.0, u));
      const helixR = lerp(0.56, 0.20, u) + Math.sin(u * Math.PI * 2.0 + d) * 0.05;
      const helixAng = phase + d * (TAU / MANA_DROPLET_COUNT) + u * TAU * 1.15;

      dm.position.set(
        Math.cos(helixAng) * helixR,
        lerp(0.74, 2.32, u),
        Math.sin(helixAng) * helixR,
      );
      dm.rotation.set(
        Math.sin(time * 2.0 + d) * 0.22,
        helixAng * 1.5,
        Math.cos(time * 1.8 + d) * 0.22,
      );
      const sc = 0.35 + env * lerp(0.75, 0.98, prox);
      dm.scale.set(sc, sc * 1.15, sc);
      dm.visible = env > 0.02;

      const dPulse = (0.86 + 0.14 * Math.sin(time * 4.4 + d * 1.3 + phase)) * lerp(0.82, 1.0, prox);
      if (d % 2 === 0) {
        setClampedRGB(SCRATCH_COLOR, 0.34 * dPulse, 1.60 * dPulse, 1.78 * dPulse, 1.78);
      } else {
        setClampedRGB(SCRATCH_COLOR, 1.32 * dPulse, 0.56 * dPulse, 1.78 * dPulse, 1.78);
      }
      slot.dropletMats[d].color.copy(SCRATCH_COLOR);
    }
  }

  private clearSlotsOnly(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.proximity = 0;
      s.root.visible = false;
    }
    this._activeCount = 0;
    this._visibleCount = 0;
    this.activePropsList.length = 0;
  }

  clear(): void {
    if (this.disposed) return;
    this.clearSlotsOnly();
    this.hasScanned = false;
    this.scanAccum = 0;
    this.lastScanTime = -Infinity;
    this.lastDim = -1;
  }

  dispose(): void {
    if (this.disposed) return;
    this.clearSlotsOnly();
    this.disposed = true;
    this.hasScanned = false;
    this.scanAccum = 0;
    this.lastScanTime = -Infinity;
    this.lastDim = -1;

    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }

    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    this.geometries.length = 0;

    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
    this.materials.length = 0;
  }
}
