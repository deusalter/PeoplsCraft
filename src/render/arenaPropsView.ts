// Sculpted 3D Boss Arena Landmarks, Monuments & World Storytelling Props (`ArenaPropsView`):
// Renders four pooled, zero-allocation, proximity-reactive sculpted prop families across PeoplsCraft:
//   1. Fallen Titan Weapon Monuments (`titan_weapon`: `greatsword`, `halberd`):
//      - Grounded fractured basalt/granite rubble stone plinth (`minY = 0.0`) with shattered boulders.
//      - Colossal chipped obsidian-steel broadsword or iron-banded crescent titan halberd driven at
//        an imposing ~20 deg cant into the rubble, complete with beveled fullers, battle-notches,
//        glowing ancient rune seam (`<= 1.65` HDR), and sculpted crossguard/socket fittings.
//      - Wind-fluttering tattered swallowtail war pennant (18x8 grid, custom GLSL vertex wave +
//        woven heraldic cloth shader) billowing dynamically with live world wind.
//   2. Runic Lore Steles & Wayfarer Stone Cairns (`lore_stele`: `lore_stele`, `wayfarer_cairn`):
//      - Stepped octagonal granite monolith with beveled shoulder notches, twin carved stone horns,
//        recessed glowing runic inlay glyphs, OR 5 organically stacked offset river slate/sandstone
//        cairn slabs bound with riveted bronze traveler straps and etched cardinal rune ring.
//      - Crowned by a hovering faceted diamond compass-shard capstone & orbital ring that elevate,
//        brighten (`0.42 -> 1.76` HDR), and accelerate their gyroscopic spin within 8 blocks.
//   3. Dungeon Entry Archway Braziers & Swaying Chain-Censers (`gate_brazier`: `dungeon_brazier`,
//      `trial_censer`):
//      - Fluted chamfered masonry plinth collared in forged iron/brass, twin wrought-iron stanchion
//        arms with curled volute brackets, twin ribbed fire bowls, ember beds, and 3-petal sculpted
//        flickering flames leaning with live wind.
//      - Articulated pendulum chain-censer (`censerPivot -> chainSeg1 -> chainSeg2 -> censerBody`)
//        with sculpted vertical iron links, perforated spiked brass orb, glowing incense core, and
//        rising ember wisps swinging with damped harmonic motion driven by wind & player gust.
//   4. Hollow & Rift Tethered Floating Obelisk Shards (`tethered_obelisk`: `hollow_obelisk`,
//      `rift_obelisk`):
//      - Fractured volcanic basalt (Hollow) or midnight rift obsidian (Rift) grounded hex pedestal
//        cradling a pulsing dark-core dimensional crystal prism and rotating energy halo.
//      - 3 fractured orbiting 6-sided micro-pylon obelisk shards with cracked glowing rune accents.
//      - 3 live dynamic sculpted tubular energy tether threads (custom GLSL dark-core + pulsing
//        crimson-magma or indigo-gold energy veins, strictly `<= 1.8` HDR) linking anchor to shards.
//
// Craft & performance invariants:
//   - 100% lofted, curved, faceted & vertex-shaded geometry (zero primitive cube meshes).
//   - NormalBlending strictly on every material; strictly clamped HDR <= 1.8 (`ARENA_PROP_MAX_HDR`).
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) keeping colors finite in [0, 1].
//   - Every mesh has >= 12 vertices with valid finite positions & normals; local minY >= 0.0.
//   - Zero per-frame heap allocations inside `update()` / `updateFrame()`.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { B, T_BOX, T_SOLID } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types, Constants & Anchor Classification
// ============================================================================

export type ArenaPropFamily =
  | 'titan_weapon'
  | 'lore_stele'
  | 'gate_brazier'
  | 'tethered_obelisk';

export type ArenaPropVariant =
  | 'greatsword'
  | 'halberd'
  | 'lore_stele'
  | 'wayfarer_cairn'
  | 'dungeon_brazier'
  | 'trial_censer'
  | 'hollow_obelisk'
  | 'rift_obelisk';

export const ARENA_PROP_MAX_HDR = 1.8;
export const ARENA_PROP_PROXIMITY_RADIUS = 8.0;

export const ARENA_PROP_FAMILIES: readonly ArenaPropFamily[] = [
  'titan_weapon',
  'lore_stele',
  'gate_brazier',
  'tethered_obelisk',
] as const;

export const ARENA_PROP_VARIANTS: readonly ArenaPropVariant[] = [
  'greatsword',
  'halberd',
  'lore_stele',
  'wayfarer_cairn',
  'dungeon_brazier',
  'trial_censer',
  'hollow_obelisk',
  'rift_obelisk',
] as const;

export const ARENA_ANCHOR_BLOCK_IDS: Readonly<Record<ArenaPropFamily, readonly number[]>> = {
  titan_weapon: [
    B.cairn_base,
    B.ward_core,
    B.storm_block,
    B.altar1,
    B.altar2,
    B.altar3,
    B.altar4,
    B.altar5,
    B.altar6,
    B.altar7,
    B.altar8,
  ],
  lore_stele: [B.fitted_stone, B.loose_stone, B.relic_pedestal, B.rough_block, B.town_pylon],
  gate_brazier: [B.trial_altar, B.whetstone_post, B.gilded_bricks, B.mossy_bricks],
  tethered_obelisk: [
    B.hollow_frame,
    B.rift_frame,
    B.seam_beacon,
    B.nightglass,
    B.ash_glass,
    B.prism_crystal,
  ],
};

export interface ArenaWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface ArenaWindState {
  readonly wx: number;
  readonly wz: number;
  readonly windSpeed: number;
  readonly intensity: number;
}

export interface DetectedArenaProp {
  key: string; // `${family}:${variant}:${x},${y},${z}`
  family: ArenaPropFamily;
  variant: ArenaPropVariant;
  x: number;
  y: number;
  z: number;
  cx: number; // world X center
  cy: number; // world Y base (solidly grounded on top of support block: y + 1.0 or block top)
  cz: number; // world Z center
  yaw: number;
  dim?: number;
  seed?: number;
}

export interface ArenaPropsUpdateInput {
  dt: number;
  time: number;
  px: number;
  py: number;
  pz: number;
  dim: number;
  wind?: ArenaWindState | null;
  world?: ArenaWorldReader | null;
}

export interface ArenaPropsViewOptions {
  maxProps?: number;     // default 18
  scanRadius?: number;   // default 22
  scanYRadius?: number;  // default 8
  scanInterval?: number; // default 0.45
}

const TAU = Math.PI * 2;
const FAMILY_COUNT = ARENA_PROP_FAMILIES.length; // 4
const VARIANT_COUNT = ARENA_PROP_VARIANTS.length; // 8

const BLOCK_ID_TO_FAMILY_IDX = new Int8Array(256);
BLOCK_ID_TO_FAMILY_IDX.fill(-1);
const BLOCK_ID_TO_FAMILY: (ArenaPropFamily | null)[] = new Array<ArenaPropFamily | null>(256).fill(null);

// Placement mode flags per block id:
// 1 = flank offset +-2 onto clear solid ground (avoids overlapping AltarView / LandmarkPropsView)
// 2 = bulk tiling material (prefers threshold/edge bricks & applies per-family spatial spacing)
const BLOCK_IS_FLANK = new Uint8Array(256);
const BLOCK_IS_BULK = new Uint8Array(256);

for (let fi = 0; fi < FAMILY_COUNT; fi++) {
  const fam = ARENA_PROP_FAMILIES[fi];
  const ids = ARENA_ANCHOR_BLOCK_IDS[fam];
  for (let j = 0; j < ids.length; j++) {
    const bid = ids[j];
    if (bid > 0 && bid < 256) {
      BLOCK_ID_TO_FAMILY_IDX[bid] = fi;
      BLOCK_ID_TO_FAMILY[bid] = fam;
    }
  }
}

for (const bid of [
  B.altar1,
  B.altar2,
  B.altar3,
  B.altar4,
  B.altar5,
  B.altar6,
  B.altar7,
  B.altar8,
  B.town_pylon,
  B.trial_altar,
  B.hollow_frame,
  B.rift_frame,
  B.seam_beacon,
]) {
  if (bid > 0 && bid < 256) BLOCK_IS_FLANK[bid] = 1;
}

for (const bid of [
  B.gilded_bricks,
  B.mossy_bricks,
  B.nightglass,
  B.ash_glass,
  B.prism_crystal,
  B.hollow_frame,
  B.rift_frame,
  B.fitted_stone,
  B.loose_stone,
  B.rough_block,
]) {
  if (bid > 0 && bid < 256) BLOCK_IS_BULK[bid] = 1;
}

export function classifyArenaAnchor(blockId: number, _dim?: number): ArenaPropFamily | null {
  if (!Number.isInteger(blockId) || blockId <= 0 || blockId >= 256) return null;
  return BLOCK_ID_TO_FAMILY[blockId];
}

export function isArenaAnchorBlock(blockId: number, dim?: number): boolean {
  return classifyArenaAnchor(blockId, dim) !== null;
}

function familyIndex(family: ArenaPropFamily): number {
  switch (family) {
    case 'titan_weapon':
      return 0;
    case 'lore_stele':
      return 1;
    case 'gate_brazier':
      return 2;
    case 'tethered_obelisk':
      return 3;
  }
}

function variantIndex(variant: ArenaPropVariant): number {
  switch (variant) {
    case 'greatsword':
      return 0;
    case 'halberd':
      return 1;
    case 'lore_stele':
      return 2;
    case 'wayfarer_cairn':
      return 3;
    case 'dungeon_brazier':
      return 4;
    case 'trial_censer':
      return 5;
    case 'hollow_obelisk':
      return 6;
    case 'rift_obelisk':
      return 7;
  }
}

function blockTopOffset(blockId: number): number {
  if (blockId <= 0 || blockId >= 256) return 1.0;
  const top16 = T_BOX[blockId * 6 + 4];
  return top16 > 0 && top16 <= 16 ? top16 / 16 : 1.0;
}

function chooseVariantIdx(famIdx: number, blockId: number, dim: number, seed: number): number {
  if (famIdx === 0) {
    // titan_weapon: greatsword (0) vs halberd (1)
    if (
      blockId === B.altar2 ||
      blockId === B.altar4 ||
      blockId === B.altar6 ||
      blockId === B.altar8 ||
      blockId === B.storm_block
    ) {
      return 1;
    }
    if (blockId === B.altar1 || blockId === B.altar3 || blockId === B.altar5 || blockId === B.altar7) {
      return 0;
    }
    return seed < 0.5 ? 0 : 1;
  }
  if (famIdx === 1) {
    // lore_stele: lore_stele (2) vs wayfarer_cairn (3)
    if (blockId === B.relic_pedestal || blockId === B.town_pylon) return 2;
    if (blockId === B.loose_stone || blockId === B.rough_block) return 3;
    return seed < 0.52 ? 2 : 3;
  }
  if (famIdx === 2) {
    // gate_brazier: dungeon_brazier (4) vs trial_censer (5)
    if (blockId === B.trial_altar || blockId === B.gilded_bricks) return 5;
    if (blockId === B.whetstone_post || blockId === B.mossy_bricks) return 4;
    return seed < 0.5 ? 4 : 5;
  }
  // tethered_obelisk: hollow_obelisk (6) vs rift_obelisk (7)
  if (dim === 2) return 7;
  if (dim === 1) return 6;
  if (blockId === B.rift_frame || blockId === B.prism_crystal) return 7;
  if (blockId === B.hollow_frame || blockId === B.nightglass || blockId === B.ash_glass) return 6;
  return seed < 0.5 ? 6 : 7;
}

// Deterministic diagonal-first +-2 flanking offsets so monuments frame altars/portals cleanly
const FLANK_OFF_X = new Int8Array([2, -2, 2, -2, 2, -2, 0, 0]);
const FLANK_OFF_Z = new Int8Array([2, 2, -2, -2, 0, 0, 2, -2]);
const FLANK_DY = new Int8Array([-1, 0, 1]);

function resolveFlankPlacement(
  world: ArenaWorldReader,
  bx: number,
  by: number,
  bz: number,
  seed: number,
  outCoords: Int32Array,
): number {
  const start = Math.floor(seed * 4) & 3;
  // Try diagonal offsets first, then cardinal offsets
  for (let pass = 0; pass < 2; pass++) {
    const base = pass === 0 ? 0 : 4;
    for (let k = 0; k < 4; k++) {
      const idx = base + ((start + k) & 3);
      const fx = bx + FLANK_OFF_X[idx];
      const fz = bz + FLANK_OFF_Z[idx];
      for (let di = 0; di < 3; di++) {
        const fy = by + FLANK_DY[di];
        const gid = world.getBlock(fx, fy, fz);
        if (gid <= 0 || gid >= 256 || T_SOLID[gid] !== 1 || BLOCK_IS_FLANK[gid] === 1) continue;
        if (world.getBlock(fx, fy + 1, fz) !== 0) continue;
        if (world.getBlock(fx, fy + 2, fz) !== 0) continue;
        outCoords[0] = fx;
        outCoords[1] = fy;
        outCoords[2] = fz;
        return gid;
      }
    }
  }
  return -1;
}

function isThresholdEdgeBlock(
  world: ArenaWorldReader,
  bx: number,
  by: number,
  bz: number,
  blockId: number,
): boolean {
  return (
    world.getBlock(bx + 1, by, bz) !== blockId ||
    world.getBlock(bx - 1, by, bz) !== blockId ||
    world.getBlock(bx, by, bz + 1) !== blockId ||
    world.getBlock(bx, by, bz - 1) !== blockId
  );
}

const STANDALONE_FLANK_OUT = new Int32Array(3);

export function scanNearbyArenaProps(
  world: ArenaWorldReader,
  px: number,
  py: number,
  pz: number,
  dim: number,
  maxProps = 18,
  scanR = 22,
  scanY = 8,
): DetectedArenaProp[] {
  const cap = Math.floor(maxProps);
  const r = Math.floor(scanR);
  const ry = Math.floor(scanY);
  if (cap <= 0 || r < 0 || ry < 0) return [];

  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const z0 = Math.floor(pz);

  interface Cand {
    famIdx: number;
    varIdx: number;
    isBulk: boolean;
    prio: number;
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
        const famIdx = BLOCK_ID_TO_FAMILY_IDX[id];
        if (famIdx < 0) continue;

        const seed = hash01(bx, by, bz, dim * 1009 + id * 37 + 1411);
        const isFlank = BLOCK_IS_FLANK[id] === 1;
        const isBulk = BLOCK_IS_BULK[id] === 1;

        let mx = bx;
        let my = by;
        let mz = bz;
        let supportId = id;
        let prio = isFlank ? 0 : 1;

        if (isFlank) {
          const gid = resolveFlankPlacement(world, bx, by, bz, seed, STANDALONE_FLANK_OUT);
          if (gid < 0) continue;
          mx = STANDALONE_FLANK_OUT[0];
          my = STANDALONE_FLANK_OUT[1];
          mz = STANDALONE_FLANK_OUT[2];
          supportId = gid;
        } else {
          if (world.getBlock(bx, by + 1, bz) !== 0) continue;
          if (world.getBlock(bx, by + 2, bz) !== 0) continue;
          if (isBulk) {
            const onEdge = isThresholdEdgeBlock(world, bx, by, bz, id);
            prio = onEdge ? 1 : 2;
          }
        }

        const cellKey = `${mx},${my},${mz}`;
        if (usedCell.has(cellKey)) continue;
        usedCell.add(cellKey);

        const cx = mx + 0.5;
        const cy = my + blockTopOffset(supportId);
        const cz = mz + 0.5;
        const ddx = cx - px;
        const ddy = cy - py;
        const ddz = cz - pz;
        const distSq = ddx * ddx + ddy * ddy + ddz * ddz;
        const varIdx = chooseVariantIdx(famIdx, id, dim, seed);
        const yaw = isFlank
          ? Math.atan2(bx - mx, bz - mz)
          : (Math.floor(seed * 8) * Math.PI) / 4;

        cands.push({
          famIdx,
          varIdx,
          isBulk,
          prio,
          distSq,
          x: mx,
          y: my,
          z: mz,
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
    if (a.prio !== b.prio) return a.prio - b.prio;
    if (a.distSq !== b.distSq) return a.distSq - b.distSq;
    if (a.y !== b.y) return a.y - b.y;
    if (a.x !== b.x) return a.x - b.x;
    return a.z - b.z;
  });

  const out: DetectedArenaProp[] = [];
  const bulkSpacingSq = 3.2 * 3.2;

  for (let i = 0; i < cands.length && out.length < cap; i++) {
    const c = cands[i];
    if (c.isBulk) {
      let tooClose = false;
      for (let j = 0; j < out.length; j++) {
        const o = out[j];
        if (familyIndex(o.family) !== c.famIdx) continue;
        const ex = o.cx - c.cx;
        const ey = o.cy - c.cy;
        const ez = o.cz - c.cz;
        if (ex * ex + ey * ey + ez * ez < bulkSpacingSq) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
    }

    const family = ARENA_PROP_FAMILIES[c.famIdx];
    const variant = ARENA_PROP_VARIANTS[c.varIdx];
    out.push({
      key: `${family}:${variant}:${c.x},${c.y},${c.z}`,
      family,
      variant,
      x: c.x,
      y: c.y,
      z: c.z,
      cx: c.cx,
      cy: c.cy,
      cz: c.cz,
      yaw: c.yaw,
      dim,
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
const SCRATCH_VEC_A = new THREE.Vector3();
const SCRATCH_VEC_B = new THREE.Vector3();
const SCRATCH_DIR = new THREE.Vector3();
const SCRATCH_COLOR = new THREE.Color();
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Decodes sRGB vertex colors to linear light space via `Math.pow(c, 2.2)` and clamps strictly
 * to `[0, 1]` so dark basalt, obsidian, weathered iron, crimson cloth, and brass stay rich under
 * ACES Filmic while guaranteeing finite non-HDR vertex attributes.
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
  for (let i = 0; i < parts.length; i++) {
    parts[i] = ensureNonIndexedValid(parts[i]);
    totalVerts += parts[i].attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  let off = 0;

  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute | undefined;
    const count = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (cAttr) {
      col.set(cAttr.array as Float32Array, off * 3);
    } else {
      col.fill(1, off * 3, (off + count) * 3);
    }
    off += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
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
  } = {},
): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(rings, sides, base, rim, opts);
  return decodeSrgbVertexColors(ensureNonIndexedValid(geo));
}

function buildSculptedHorn(
  length: number,
  baseR: number,
  curveX: number,
  curveY: number,
  curveZ: number,
  segs: number,
  sides: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const geo = buildCurvedHornGeo(length, baseR, curveX, curveY, curveZ, segs, sides, base, rim);
  return decodeSrgbVertexColors(ensureNonIndexedValid(geo));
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
      positions.push(xOff + Math.sin(a) * ring.rx * flute, ring.y, zOff + Math.cos(a) * ring.rz * flute);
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
    aoStrength: opts.aoStrength ?? 0.30,
    metallicSpec: opts.metallicSpec ?? 0.20,
    rimStrength: opts.rimStrength ?? 0.42,
  });
  if (opts.decodeSrgb !== false) decodeSrgbVertexColors(geo);
  return geo;
}

/** Ground-flattened faceted basalt/granite impact boulder (`minY = 0.0`, >= 72 verts). */
function buildFacetedBoulderGeo(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const sides = 7;
  const rings = 4;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < rings; r++) {
    const v = r / (rings - 1);
    const y = v * ry;
    const radScale = r === 0 ? 0.94 : r === 1 ? 1.05 : r === 2 ? 0.84 : 0.36;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + seed * 3.1;
      const jitter = 0.78 + 0.38 * hash01(s * 17 + Math.round(seed * 97), r * 31, s * 13 + r * 7, 2903);
      pos.push(Math.sin(a) * rx * radScale * jitter, y, Math.cos(a) * rz * radScale * jitter);
    }
  }

  for (let r = 0; r < rings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  // Flat bottom cap strictly at y = 0
  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, sn, s);
  }

  // Faceted top peak cap
  const topC = pos.length / 3;
  const lastRow = (rings - 1) * sides;
  pos.push((seed - 0.5) * rx * 0.2, ry * 1.08, (0.5 - seed) * rz * 0.2);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.36, metallicSpec: 0.14, rimStrength: 0.42 });
  return decodeSrgbVertexColors(geo);
}

/** Sculpted faceted torus ring lying in the XZ plane for collars, chain links, and compass rings. */
function buildFacetedRingGeo(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  base: RGB,
  rim: RGB,
  srgbDecode = true,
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
      pos.push(r * cPhi, minorR * sT * 1.15, r * sPhi);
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
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.24, metallicSpec: 0.32, rimStrength: 0.46 });
  if (srgbDecode) {
    decodeSrgbVertexColors(geo);
  } else {
    const cAttr = geo.attributes.color as THREE.BufferAttribute;
    const arr = cAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i++) arr[i] = clamp(arr[i], 0, 1);
    cAttr.needsUpdate = true;
  }
  return geo;
}

/** Multi-faceted bipyramidal diamond crystal prism (`sides >= 6` -> >= 36 verts). */
function buildCrystalDiamondGeo(
  radius: number,
  halfH: number,
  sides: number,
  base: RGB,
  rim: RGB,
  srgbDecode = false,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  pos.push(0, halfH, 0);
  pos.push(0, -halfH, 0);
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const fac = 1 + 0.08 * ((s & 1) === 0 ? 1 : -1);
    pos.push(Math.sin(a) * radius * fac, halfH * 0.08, Math.cos(a) * radius * fac);
  }
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 2 + s, 2 + sn);
    idx.push(1, 2 + sn, 2 + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.14, metallicSpec: 0.26, rimStrength: 0.38 });
  if (srgbDecode) {
    decodeSrgbVertexColors(geo);
  } else {
    const cAttr = geo.attributes.color as THREE.BufferAttribute;
    const arr = cAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i++) arr[i] = clamp(arr[i], 0, 1);
    cAttr.needsUpdate = true;
  }
  return geo;
}

/** Sculpted twisted teardrop flame petal with vertex colors strictly <= 1.0 for HDR modulation. */
function buildFlamePetalGeo(
  height: number,
  radius: number,
  curlX: number,
  curlZ: number,
  botRgb: RGB,
  midRgb: RGB,
  topRgb: RGB,
): THREE.BufferGeometry {
  const segs = 6;
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const prof = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const rad = Math.max(0.004, radius * prof * (1.0 - u * 0.22));
    const cx = curlX * u * u;
    const cz = curlZ * Math.sin(u * Math.PI * 0.85);
    const twist = u * 0.96;
    const y = u * height;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + twist;
      const ripple = 1.0 + 0.14 * Math.sin(a * 3 + u * 2.5);
      pos.push(cx + Math.sin(a) * rad * ripple, y, cz + Math.cos(a) * rad * ripple);
    }
  }

  for (let i = 0; i < segs; i++) {
    const aRow = i * sides;
    const bRow = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(aRow + s, aRow + sn, bRow + s);
      idx.push(aRow + sn, bRow + sn, bRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();

  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const count = pAttr.count;
  const col = new Float32Array(count * 3);
  const invH = height > 1e-4 ? 1 / height : 1;
  for (let i = 0; i < count; i++) {
    const yn = clamp(pAttr.getY(i) * invH, 0, 1);
    let r: number;
    let g: number;
    let b: number;
    if (yn < 0.5) {
      const t = yn * 2;
      r = lerp(botRgb[0], midRgb[0], t);
      g = lerp(botRgb[1], midRgb[1], t);
      b = lerp(botRgb[2], midRgb[2], t);
    } else {
      const t = (yn - 0.5) * 2;
      r = lerp(midRgb[0], topRgb[0], t);
      g = lerp(midRgb[1], topRgb[1], t);
      b = lerp(midRgb[2], topRgb[2], t);
    }
    col[i * 3] = clamp(Math.pow(clamp(r, 0, 1), 1.6), 0, 1);
    col[i * 3 + 1] = clamp(Math.pow(clamp(g, 0, 1), 1.6), 0, 1);
    col[i * 3 + 2] = clamp(Math.pow(clamp(b, 0, 1), 1.6), 0, 1);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Sculpted glowing rune bar/chevron strip (vertex colors strictly in [0, 1]). */
function buildRuneBarGeo(rx: number, h: number, rz: number): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: rx * 0.78, rz: rz * 0.78 },
    { y: h * 0.14, rx, rz },
    { y: h * 0.86, rx, rz },
    { y: h, rx: rx * 0.78, rz: rz * 0.78 },
  ];
  const geo = ensureNonIndexedValid(
    buildLoftedArmorGeo(rings, 6, [0.84, 0.88, 0.92], [1.0, 1.0, 1.0], {
      aoStrength: 0.08,
      metallicSpec: 0.12,
    }),
  );
  const cAttr = geo.attributes.color as THREE.BufferAttribute;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) arr[i] = clamp(arr[i], 0, 1);
  cAttr.needsUpdate = true;
  return geo;
}

// ============================================================================
// 3. Custom GLSL Shaders (NormalBlending Strictly, Clamped <= 1.8 HDR)
// ============================================================================

const PENNANT_VERT = /* glsl */ `
uniform float uTime;
uniform float uWindStrength;
uniform float uPhase;
varying vec2 vUv;
varying float vWave;
varying vec3 vNormalV;
void main() {
  vUv = uv;
  // uv.y = 1.0 is pinned to the forged iron ring/crossbar; uv.y = 0.0 is tattered swallowtail tip
  float pin = clamp(1.0 - uv.y, 0.0, 1.0);
  float flex = pin * (0.28 + 0.72 * pin);
  float wStr = clamp(uWindStrength, 0.0, 1.6);
  float amp = (0.048 + 0.155 * wStr) * flex;
  float freq = 3.2 + 2.8 * wStr;
  float w1 = sin(uv.y * 8.2 + uTime * freq + uPhase + uv.x * 2.4);
  float w2 = cos(uv.x * 6.8 - uTime * (freq * 1.42) + uPhase * 1.5 + uv.y * 4.6) * 0.44;
  float wave = w1 + w2;
  vec3 pos = position;
  pos.z += amp * wave + (0.032 + 0.195 * wStr) * pin * pin;
  pos.x += amp * 0.30 * cos(uv.y * 5.4 + uTime * (freq * 0.86) + uPhase);
  vWave = wave;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const PENNANT_FRAG = /* glsl */ `
uniform vec3 uClothBase;
uniform vec3 uClothShade;
uniform vec3 uTrimHdr;
uniform float uVariantMode;
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;
varying float vWave;
varying vec3 vNormalV;
void main() {
  float cx = abs(vUv.x - 0.5) * 2.0;
  // Tattered swallowtail & battle-frayed hem cutout
  float swallow = 0.24 * (1.0 - cx * 0.88);
  float fray = 0.056 * sin(vUv.x * 28.0 + uPhase) * cos(vUv.x * 13.0 - uVariantMode * 1.7);
  if (vUv.y < max(0.025, swallow + fray)) discard;

  // Battle-scorch hole notch near lower edge
  vec2 tearP = vec2((vUv.x - 0.72) * 3.2, (vUv.y - 0.34) * 4.4);
  if (length(tearP) < 0.18 && cx > 0.28) discard;

  float fold = clamp(0.74 + 0.22 * vWave, 0.42, 1.18);
  float weave = 0.93 + 0.07 * sin(vUv.x * 74.0) * sin(vUv.y * 102.0);
  float vGrad = smoothstep(0.06, 0.96, vUv.y);
  vec3 cloth = mix(uClothShade, uClothBase, 0.30 + 0.70 * vGrad) * fold * weave;

  // Faded antique-gold heraldic border & central titan stripe
  float sideTrim = smoothstep(0.82, 0.88, cx) * (1.0 - smoothstep(0.95, 1.0, cx));
  float topTrim = smoothstep(0.91, 0.96, vUv.y);
  float stripe = smoothstep(0.11, 0.05, abs(vUv.x - 0.5)) * smoothstep(0.24, 0.36, vUv.y);

  // Titan diamond/chevron sigil in upper field
  vec2 p = vec2((vUv.x - 0.5) * 1.7, (vUv.y - 0.64) * 2.1);
  float d = abs(p.x) + abs(p.y);
  float sigil = smoothstep(0.38, 0.32, d) * smoothstep(0.20, 0.26, d);
  float core = smoothstep(0.13, 0.08, d);
  float emblem = clamp(max(max(sigil, core), stripe * 0.62), 0.0, 1.0);

  float trimMask = clamp(max(max(sideTrim, topTrim), emblem), 0.0, 1.0);
  float shimmer = 0.90 + 0.10 * sin(uTime * 2.2 + uPhase + vUv.y * 5.0);
  vec3 col = mix(cloth, uTrimHdr * shimmer, trimMask * 0.84);
  float rim = pow(clamp(1.0 - abs(vNormalV.z), 0.0, 1.0), 2.1) * 0.15;
  col += uTrimHdr * rim * 0.30;
  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, 1.0);
}
`;

const TETHER_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uProx;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  float endPin = sin(uv.y * 3.14159265);
  float humSpeed = 3.8 + uProx * 4.4;
  float humAmp = (0.012 + 0.014 * uProx) * endPin;
  vec3 pos = position;
  pos.x += sin(uv.y * 12.56637 - uTime * humSpeed + uPhase) * humAmp;
  pos.z += cos(uv.y * 10.47198 - uTime * (humSpeed * 1.18) + uPhase * 1.4) * humAmp;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const TETHER_FRAG = /* glsl */ `
uniform vec3 uCoreDark;
uniform vec3 uEdgeHdr;
uniform vec3 uVeinHdr;
uniform float uTime;
uniform float uPhase;
uniform float uProx;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vec3 n = normalize(vNormalV);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 1.65);

  float flowSpeed = 2.4 + uProx * 3.2;
  float pulseWave = 0.5 + 0.5 * sin(vUv.y * 15.7 - uTime * flowSpeed + uPhase);
  float spiralVein = 0.5 + 0.5 * sin(vUv.x * 18.85 + vUv.y * 12.56 - uTime * (flowSpeed * 1.45) + uPhase);
  float veinMask = smoothstep(0.62, 0.94, spiralVein) * (0.48 + 0.52 * pulseWave);

  float endBoost = 1.0 - 0.45 * sin(vUv.y * 3.14159265);
  float proxBoost = 0.78 + 0.28 * uProx;
  vec3 col = mix(uCoreDark, uEdgeHdr * proxBoost, clamp(rim * 0.88 + endBoost * 0.26, 0.0, 1.0));
  col = mix(col, uVeinHdr * proxBoost, veinMask * (0.55 + 0.45 * rim));
  col = min(col, vec3(1.8));
  float alpha = clamp(0.68 + 0.28 * rim + 0.14 * veinMask, 0.0, 0.94);
  gl_FragColor = vec4(col, alpha);
}
`;

function createPennantShaderMat(
  clothBase: RGB,
  clothShade: RGB,
  trimHdr: RGB,
  variantMode: number,
): THREE.ShaderMaterial {
  const baseCol = new THREE.Color();
  const shadeCol = new THREE.Color();
  const trimCol = new THREE.Color();
  setClampedRGB(baseCol, clothBase[0], clothBase[1], clothBase[2], 1.0);
  setClampedRGB(shadeCol, clothShade[0], clothShade[1], clothShade[2], 1.0);
  setClampedRGB(trimCol, trimHdr[0], trimHdr[1], trimHdr[2], ARENA_PROP_MAX_HDR);

  return new THREE.ShaderMaterial({
    vertexShader: PENNANT_VERT,
    fragmentShader: PENNANT_FRAG,
    uniforms: {
      uClothBase: { value: baseCol },
      uClothShade: { value: shadeCol },
      uTrimHdr: { value: trimCol },
      uVariantMode: { value: variantMode },
      uTime: { value: 0 },
      uWindStrength: { value: 0.35 },
      uPhase: { value: 0 },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createTetherShaderMat(
  coreDark: RGB,
  edgeHdr: RGB,
  veinHdr: RGB,
): THREE.ShaderMaterial {
  const coreCol = new THREE.Color();
  const edgeCol = new THREE.Color();
  const veinCol = new THREE.Color();
  setClampedRGB(coreCol, coreDark[0], coreDark[1], coreDark[2], 1.0);
  setClampedRGB(edgeCol, edgeHdr[0], edgeHdr[1], edgeHdr[2], ARENA_PROP_MAX_HDR);
  setClampedRGB(veinCol, veinHdr[0], veinHdr[1], veinHdr[2], ARENA_PROP_MAX_HDR);

  return new THREE.ShaderMaterial({
    vertexShader: TETHER_VERT,
    fragmentShader: TETHER_FRAG,
    uniforms: {
      uCoreDark: { value: coreCol },
      uEdgeHdr: { value: edgeCol },
      uVeinHdr: { value: veinCol },
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uProx: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 4. Family 1 Sculptors: Fallen Titan Weapon Monuments (`greatsword`, `halberd`)
// ============================================================================

const STONE_DARK_BASE: RGB = [0.22, 0.23, 0.27];
const STONE_DARK_RIM: RGB = [0.52, 0.56, 0.64];
const STONE_MOSS_BASE: RGB = [0.22, 0.27, 0.24];
const STONE_MOSS_RIM: RGB = [0.48, 0.58, 0.52];
const OBSIDIAN_STEEL_BASE: RGB = [0.20, 0.22, 0.27];
const OBSIDIAN_STEEL_RIM: RGB = [0.66, 0.72, 0.84];
const IRON_CHARRED_BASE: RGB = [0.15, 0.15, 0.18];
const IRON_CHARRED_RIM: RGB = [0.46, 0.48, 0.54];
const BRASS_ANTIQUE_BASE: RGB = [0.58, 0.43, 0.16];
const BRASS_ANTIQUE_RIM: RGB = [0.96, 0.80, 0.40];
const LEATHER_WRAP_BASE: RGB = [0.30, 0.16, 0.12];
const LEATHER_WRAP_RIM: RGB = [0.58, 0.34, 0.24];
const ASHWOOD_BASE: RGB = [0.26, 0.18, 0.12];
const ASHWOOD_RIM: RGB = [0.52, 0.38, 0.26];

/** Grounded shattered basalt/granite impact rubble plinth (`y = 0.0..0.56`, strictly `minY = 0.0`). */
function buildRubblePlinthGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Central terraced impact stone mound
  const coreRings: FlutedRing[] = [
    { y: 0.0, rx: 0.62, rz: 0.60, fluteAmp: 0.09 },
    { y: 0.14, rx: 0.56, rz: 0.54, fluteAmp: 0.11, twist: 0.18 },
    { y: 0.30, rx: 0.44, rz: 0.42, fluteAmp: 0.10, twist: 0.36 },
    { y: 0.44, rx: 0.30, rz: 0.29, fluteAmp: 0.08, twist: 0.52 },
  ];
  parts.push(
    buildFlutedLoftGeo(coreRings, 10, 5, STONE_DARK_BASE, STONE_DARK_RIM, {
      aoStrength: 0.38,
      metallicSpec: 0.12,
    }),
  );

  // 7 radially shattered impact boulders hugging the crater rim (strictly clamped minY >= 0.0)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.22;
    const dist = 0.44 + (i % 2) * 0.10;
    const rx = 0.19 + (i % 3) * 0.045;
    const ry = 0.22 + ((i + 1) % 3) * 0.085;
    const rz = 0.17 + ((i + 2) % 2) * 0.05;
    const b = buildFacetedBoulderGeo(rx, ry, rz, 0.13 * (i + 1), STONE_DARK_BASE, STONE_DARK_RIM);
    const tiltOut = 0.16 + (i % 2) * 0.10;
    transformGeo(
      b,
      Math.sin(a) * dist,
      0.0,
      Math.cos(a) * dist,
      Math.cos(a) * tiltOut,
      a,
      -Math.sin(a) * tiltOut,
    );
    clampGeoMinY(b, 0.0);
    parts.push(b);
  }

  // 3 wedged impact scree chunks tight against the weapon socket
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.72;
    const s = buildFacetedBoulderGeo(0.14, 0.24, 0.12, 0.41 * (i + 1), STONE_MOSS_BASE, STONE_MOSS_RIM);
    transformGeo(s, Math.sin(a) * 0.24, 0.28, Math.cos(a) * 0.24, 0.14, a, -0.18);
    clampGeoMinY(s, 0.0);
    parts.push(s);
  }

  return clampGeoMinY(mergeSculptedGeos(parts), 0.0);
}

/** Colossal chipped obsidian-steel titan greatsword driven at ~19 deg cant into the plinth. */
function buildGreatswordParts(): { body: THREE.BufferGeometry; rune: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // Beveled hexagonal fuller blade (embedded tip starts at yLocal = 0.0, shoulder at yLocal = 1.98)
  // Includes two asymmetric sculpted battle-notches carved into the blade profile
  const bladeRings: LoftRing[] = [
    { y: 0.0, rx: 0.14, rz: 0.042, sideFlare: 0.28 },
    { y: 0.34, rx: 0.175, rz: 0.052, sideFlare: 0.32 },
    { y: 0.62, rx: 0.185, rz: 0.054, sideFlare: 0.30 },
    { y: 0.74, rx: 0.142, rz: 0.052, xOff: -0.028, sideFlare: 0.26 }, // battle-notch 1 (right edge chip)
    { y: 0.88, rx: 0.192, rz: 0.056, sideFlare: 0.32 },
    { y: 1.24, rx: 0.202, rz: 0.058, sideFlare: 0.34 },
    { y: 1.38, rx: 0.158, rz: 0.055, xOff: 0.026, sideFlare: 0.26 }, // battle-notch 2 (left edge chip)
    { y: 1.54, rx: 0.212, rz: 0.062, sideFlare: 0.34 },
    { y: 1.98, rx: 0.228, rz: 0.068, sideFlare: 0.30 },
  ];
  parts.push(
    buildSculptedLoft(bladeRings, 6, OBSIDIAN_STEEL_BASE, OBSIDIAN_STEEL_RIM, {
      aoStrength: 0.24,
      metallicSpec: 0.46,
    }),
  );

  // Twin raised forged-iron fuller spine ribs flanking front & back rune channels
  for (const sideZ of [-1, 1]) {
    for (const sideX of [-1, 1]) {
      const ribRings: LoftRing[] = [
        { y: 0.18, rx: 0.020, rz: 0.018 },
        { y: 1.05, rx: 0.024, rz: 0.022 },
        { y: 1.92, rx: 0.028, rz: 0.024 },
      ];
      parts.push(
        transformGeo(
          buildSculptedLoft(ribRings, 6, IRON_CHARRED_BASE, IRON_CHARRED_RIM, { metallicSpec: 0.36 }),
          sideX * 0.052,
          0,
          sideZ * 0.054,
        ),
      );
    }
  }

  // Glowing ancient hairline rune seam + 4 cross-etched rune chevrons on both faces
  for (const sideZ of [-1, 1]) {
    runeParts.push(transformGeo(buildRuneBarGeo(0.016, 1.56, 0.012), 0, 0.28, sideZ * 0.060));
    for (let k = 0; k < 4; k++) {
      const cy = 0.50 + k * 0.36;
      runeParts.push(
        transformGeo(buildRuneBarGeo(0.012, 0.12, 0.012), -0.042, cy, sideZ * 0.062, 0, 0, -0.58),
      );
      runeParts.push(
        transformGeo(buildRuneBarGeo(0.012, 0.12, 0.012), 0.042, cy, sideZ * 0.062, 0, 0, 0.58),
      );
    }
  }

  // Central hexagonal ricasso collar & gilded guard boss
  const collarRings: LoftRing[] = [
    { y: 1.92, rx: 0.25, rz: 0.115, frontCrest: 0.03, backCrest: 0.03 },
    { y: 2.04, rx: 0.29, rz: 0.135, frontCrest: 0.045, backCrest: 0.045 },
    { y: 2.16, rx: 0.24, rz: 0.112, frontCrest: 0.03, backCrest: 0.03 },
  ];
  parts.push(
    buildSculptedLoft(collarRings, 8, IRON_CHARRED_BASE, IRON_CHARRED_RIM, { metallicSpec: 0.42 }),
  );

  // Antique brass guard emblem diamond on front & back
  for (const sideZ of [-1, 1]) {
    parts.push(
      transformGeo(
        buildCrystalDiamondGeo(0.075, 0.11, 6, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, true),
        0,
        2.04,
        sideZ * 0.11,
        0,
        0,
        0,
        1.0,
        1.0,
        0.48,
      ),
    );
  }

  // Twin flared winged dark-iron crossguard quillons
  for (const sx of [-1, 1]) {
    const wing = buildSculptedHorn(
      0.56,
      0.088,
      sx * 0.14,
      -0.18,
      0.0,
      6,
      6,
      IRON_CHARRED_BASE,
      IRON_CHARRED_RIM,
    );
    transformGeo(wing, sx * 0.18, 2.04, 0, 0, 0, -sx * Math.PI * 0.52);
    parts.push(wing);

    // Gilded sleeve collar partway along each wing
    parts.push(
      transformGeo(
        buildFacetedRingGeo(0.078, 0.018, 6, 8, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, true),
        sx * 0.34,
        2.02,
        0,
        0,
        0,
        Math.PI * 0.5,
      ),
    );
  }

  // Leather-wrapped octagonal grip + 3 antique-brass grip collars
  const gripRings: LoftRing[] = [
    { y: 2.16, rx: 0.082, rz: 0.068 },
    { y: 2.34, rx: 0.074, rz: 0.062 },
    { y: 2.52, rx: 0.078, rz: 0.064 },
    { y: 2.70, rx: 0.074, rz: 0.062 },
    { y: 2.84, rx: 0.086, rz: 0.072 },
  ];
  parts.push(buildSculptedLoft(gripRings, 8, LEATHER_WRAP_BASE, LEATHER_WRAP_RIM, { aoStrength: 0.30 }));

  for (let k = 0; k < 3; k++) {
    parts.push(
      transformGeo(
        buildFacetedRingGeo(0.078, 0.014, 6, 8, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, true),
        0,
        2.28 + k * 0.22,
        0,
      ),
    );
  }

  // Heavy faceted obsidian-and-brass counterweight pommel
  const pommelRings: LoftRing[] = [
    { y: 2.84, rx: 0.095, rz: 0.088 },
    { y: 2.96, rx: 0.155, rz: 0.135, sideFlare: 0.18 },
    { y: 3.08, rx: 0.125, rz: 0.112 },
    { y: 3.18, rx: 0.032, rz: 0.032 },
  ];
  parts.push(
    buildSculptedLoft(pommelRings, 8, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, { metallicSpec: 0.44 }),
  );

  // Forged pennant iron ring hanging beneath right quillon wing
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.056, 0.014, 6, 8, IRON_CHARRED_BASE, IRON_CHARRED_RIM, true),
      0.42,
      1.89,
      0,
      Math.PI * 0.5,
      0,
      0,
    ),
  );

  const body = mergeSculptedGeos(parts);
  const rune = mergeSculptedGeos(runeParts);

  // Cant ~19 degrees dramatically into the rubble plinth (embedded root at y = 0.20)
  transformGeo(body, -0.22, 0.18, 0.02, -0.09, 0.18, -0.31);
  transformGeo(rune, -0.22, 0.18, 0.02, -0.09, 0.18, -0.31);
  clampGeoMinY(body, 0.02);
  clampGeoMinY(rune, 0.06);

  return { body, rune };
}

/** Sweeping crescent axe head geometry for the titan halberd (faceted razor-beveled blade arc). */
function buildCrescentAxeHeadGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const segs = 8;
  const profilePts = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = lower horn tip, 1 = upper horn tip
    const ang = lerp(-1.12, 1.12, u);
    const bell = Math.sin(u * Math.PI);
    // Battle chip notch at u ~ 0.62
    const notch = Math.abs(u - 0.62) < 0.08 ? -0.048 : 0.0;
    const outerR = 0.46 + 0.10 * bell + notch;
    const innerR = 0.16 + 0.04 * (1 - bell);
    const thick = 0.042 * (0.45 + 0.55 * bell);

    const cA = Math.cos(ang);
    const sA = Math.sin(ang);
    const ox = 0.04 + cA * outerR;
    const oy = sA * outerR * 1.08;
    const ix = 0.02 + cA * innerR;
    const iy = sA * innerR * 0.92;
    const mx = lerp(ix, ox, 0.58);
    const my = lerp(iy, oy, 0.58);

    // 6-point hexagonal beveled cross-section from spine to razor cutting edge
    pos.push(
      ix, iy, thick * 0.72,
      mx, my, thick,
      ox, oy, 0.005,
      ox, oy, -0.005,
      mx, my, -thick,
      ix, iy, -thick * 0.72,
    );
  }

  for (let i = 0; i < segs; i++) {
    const rA = i * profilePts;
    const rB = (i + 1) * profilePts;
    for (let p = 0; p < profilePts; p++) {
      const pn = (p + 1) % profilePts;
      idx.push(rA + p, rB + p, rA + pn);
      idx.push(rA + pn, rB + p, rB + pn);
    }
  }

  // Cap lower & upper crescent horn tips
  const capBot = pos.length / 3;
  pos.push(0.18, -0.36, 0);
  for (let p = 0; p < profilePts; p++) {
    const pn = (p + 1) % profilePts;
    idx.push(capBot, pn, p);
  }
  const capTop = pos.length / 3;
  const lastRow = segs * profilePts;
  pos.push(0.18, 0.36, 0);
  for (let p = 0; p < profilePts; p++) {
    const pn = (p + 1) % profilePts;
    idx.push(capTop, lastRow + p, lastRow + pn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.24, metallicSpec: 0.48, rimStrength: 0.48 });
  return decodeSrgbVertexColors(geo);
}

/** Shattered titan halberd / poleaxe driven at ~21 deg cant into the rubble plinth. */
function buildHalberdParts(): { body: THREE.BufferGeometry; rune: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // Iron-banded weathered ashwood shaft (yLocal = 0.0..2.66)
  const shaftRings: LoftRing[] = [
    { y: 0.0, rx: 0.056, rz: 0.056 },
    { y: 0.72, rx: 0.062, rz: 0.062 },
    { y: 1.56, rx: 0.068, rz: 0.068 },
    { y: 2.24, rx: 0.074, rz: 0.074 },
    { y: 2.66, rx: 0.084, rz: 0.084 },
  ];
  parts.push(buildSculptedLoft(shaftRings, 8, ASHWOOD_BASE, ASHWOOD_RIM, { aoStrength: 0.30 }));

  // 5 forged-iron reinforcement bands & gilded collar sockets
  for (let k = 0; k < 5; k++) {
    const isGold = k === 3 || k === 4;
    const base = isGold ? BRASS_ANTIQUE_BASE : IRON_CHARRED_BASE;
    const rim = isGold ? BRASS_ANTIQUE_RIM : IRON_CHARRED_RIM;
    const by = 0.42 + k * 0.50;
    const bandRings: LoftRing[] = [
      { y: by, rx: 0.076 + k * 0.004, rz: 0.076 + k * 0.004 },
      { y: by + 0.055, rx: 0.088 + k * 0.005, rz: 0.088 + k * 0.005 },
      { y: by + 0.11, rx: 0.076 + k * 0.004, rz: 0.076 + k * 0.004 },
    ];
    parts.push(buildSculptedLoft(bandRings, 8, base, rim, { metallicSpec: 0.42 }));
  }

  // Sweeping crescent axe blade on +X side (centered at y = 2.22)
  parts.push(
    transformGeo(buildCrescentAxeHeadGeo(OBSIDIAN_STEEL_BASE, OBSIDIAN_STEEL_RIM), 0.04, 2.22, 0),
  );

  // Twin gilded socket cheek straps anchoring axe head to shaft
  for (const sideZ of [-1, 1]) {
    const strapRings: LoftRing[] = [
      { y: 1.94, rx: 0.10, rz: 0.022 },
      { y: 2.22, rx: 0.14, rz: 0.028 },
      { y: 2.50, rx: 0.10, rz: 0.022 },
    ];
    parts.push(
      transformGeo(
        buildSculptedLoft(strapRings, 6, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, { metallicSpec: 0.44 }),
        0.04,
        0,
        sideZ * 0.074,
      ),
    );
  }

  // Rear armor-piercing fluke spike on -X side
  const fluke = buildSculptedHorn(
    0.56,
    0.078,
    -0.12,
    -0.16,
    0.0,
    6,
    6,
    OBSIDIAN_STEEL_BASE,
    OBSIDIAN_STEEL_RIM,
  );
  transformGeo(fluke, -0.05, 2.28, 0, 0, 0, Math.PI * 0.56);
  parts.push(fluke);

  // Cracked diamond-section spearhead finial (yLocal = 2.66..3.32)
  const spearRings: LoftRing[] = [
    { y: 2.66, rx: 0.092, rz: 0.068, sideFlare: 0.24 },
    { y: 2.86, rx: 0.108, rz: 0.056, sideFlare: 0.34 },
    { y: 2.98, rx: 0.072, rz: 0.048, xOff: 0.018, sideFlare: 0.26 }, // battle crack notch
    { y: 3.12, rx: 0.064, rz: 0.036, sideFlare: 0.30 },
    { y: 3.34, rx: 0.008, rz: 0.008 },
  ];
  parts.push(
    buildSculptedLoft(spearRings, 6, OBSIDIAN_STEEL_BASE, OBSIDIAN_STEEL_RIM, { metallicSpec: 0.48 }),
  );

  // Glowing rune seam along crescent axe fuller & spear socket ring
  for (const sideZ of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const ang = -0.52 + k * 0.52;
      runeParts.push(
        transformGeo(
          buildRuneBarGeo(0.013, 0.16, 0.011),
          0.04 + Math.cos(ang) * 0.32,
          2.22 + Math.sin(ang) * 0.32 - 0.08,
          sideZ * 0.044,
          0,
          0,
          ang,
        ),
      );
    }
  }
  runeParts.push(
    transformGeo(
      buildFacetedRingGeo(0.095, 0.014, 6, 8, [0.92, 0.94, 1.0], [1.0, 1.0, 1.0], false),
      0,
      2.66,
      0,
    ),
  );

  // Forged iron pennant ring below the axe socket
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.056, 0.014, 6, 8, IRON_CHARRED_BASE, IRON_CHARRED_RIM, true),
      0.14,
      1.86,
      0,
      Math.PI * 0.5,
      0,
      0,
    ),
  );

  const body = mergeSculptedGeos(parts);
  const rune = mergeSculptedGeos(runeParts);

  // Cant ~21 degrees dramatically into the rubble plinth
  transformGeo(body, 0.24, 0.16, -0.02, 0.08, -0.16, 0.34);
  transformGeo(rune, 0.24, 0.16, -0.02, 0.08, -0.16, 0.34);
  clampGeoMinY(body, 0.02);
  clampGeoMinY(rune, 0.06);

  return { body, rune };
}

/** Subdivided wind-billowing tattered war pennant (`18x8 = 144` grid verts -> `714` non-indexed verts). */
function buildTatteredPennantGeo(width = 0.54, height = 1.06): THREE.BufferGeometry {
  const segX = 7; // 8 columns
  const segY = 17; // 18 rows -> 144 unique grid vertices
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = tattered bottom tip, 1 = top crossbar pin
    const y = (v - 1.0) * height;
    const taper = lerp(0.84, 1.0, Math.pow(v, 0.55));
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width * taper;
      pos.push(x, y, 0);
      uvs.push(u, v);
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 5. Family 2 Sculptors: Runic Lore Steles & Wayfarer Stone Cairns
// ============================================================================

const GRANITE_BASE: RGB = [0.24, 0.27, 0.32];
const GRANITE_RIM: RGB = [0.56, 0.64, 0.74];
const SANDSTONE_BASE: RGB = [0.48, 0.39, 0.28];
const SANDSTONE_RIM: RGB = [0.80, 0.70, 0.52];
const SLATE_RIVER_BASE: RGB = [0.25, 0.28, 0.31];
const SLATE_RIVER_RIM: RGB = [0.56, 0.60, 0.66];

/** Runic Lore Stele: octagonal base, 6-sided notched monolith, carved horns, recessed runes (`minY = 0.0`). */
function buildLoreSteleParts(): { body: THREE.BufferGeometry; rune: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // Stepped octagonal grounded base slab (`y = 0.0..0.38`)
  const baseRings: LoftRing[] = [
    { y: 0.0, rx: 0.56, rz: 0.52 },
    { y: 0.14, rx: 0.54, rz: 0.50 },
    { y: 0.18, rx: 0.44, rz: 0.40 },
    { y: 0.34, rx: 0.42, rz: 0.38 },
    { y: 0.38, rx: 0.34, rz: 0.28 },
  ];
  parts.push(buildSculptedLoft(baseRings, 8, GRANITE_BASE, GRANITE_RIM, { aoStrength: 0.34 }));

  // Tapered 6-sided faceted granite/obsidian monolith with beveled shoulder notches (`y = 0.36..2.00`)
  const shaftRings: LoftRing[] = [
    { y: 0.36, rx: 0.33, rz: 0.21, sideFlare: 0.16 },
    { y: 0.68, rx: 0.30, rz: 0.19, sideFlare: 0.18 },
    { y: 1.18, rx: 0.27, rz: 0.175, sideFlare: 0.20 },
    { y: 1.42, rx: 0.21, rz: 0.165, sideFlare: 0.14 }, // lower beveled shoulder notch
    { y: 1.54, rx: 0.26, rz: 0.175, sideFlare: 0.22 },
    { y: 1.82, rx: 0.22, rz: 0.155, sideFlare: 0.18 },
    { y: 1.92, rx: 0.17, rz: 0.135, sideFlare: 0.14 }, // upper collar notch
    { y: 2.02, rx: 0.21, rz: 0.145, sideFlare: 0.16 },
  ];
  parts.push(buildSculptedLoft(shaftRings, 6, GRANITE_BASE, GRANITE_RIM, { aoStrength: 0.30, metallicSpec: 0.18 }));

  // Twin bronze collar bindings hugging the stele waist & shoulder
  for (const by of [0.66, 1.50]) {
    const br: LoftRing[] = [
      { y: by, rx: 0.315, rz: 0.205 },
      { y: by + 0.045, rx: 0.328, rz: 0.215 },
      { y: by + 0.09, rx: 0.315, rz: 0.205 },
    ];
    parts.push(buildSculptedLoft(br, 6, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, { metallicSpec: 0.42 }));
  }

  // Twin curved carved stone cradle horns rising to frame the hovering compass-shard (`y = 1.96..2.46`)
  for (const sx of [-1, 1]) {
    const horn = buildSculptedHorn(
      0.52,
      0.082,
      -sx * 0.11,
      0.04,
      0.0,
      6,
      6,
      GRANITE_BASE,
      GRANITE_RIM,
    );
    transformGeo(horn, sx * 0.19, 1.96, 0, 0, 0, -sx * 0.24);
    parts.push(horn);
  }

  // Custom sculpted glowing runic inlay glyphs on front (+Z) & back (-Z) faces
  for (const sideZ of [-1, 1]) {
    const fz = sideZ * 0.192;
    // Central runic spine & upper eye-lozenge sigil
    runeParts.push(transformGeo(buildRuneBarGeo(0.015, 0.88, 0.012), 0, 0.72, fz));
    runeParts.push(
      transformGeo(buildCrystalDiamondGeo(0.068, 0.095, 6, [0.90, 0.96, 1.0], [1.0, 1.0, 1.0], false), 0, 1.70, fz * 0.92, 0, 0, 0, 1.0, 1.0, 0.35),
    );
    // 3 pairs of angled runic chevron glyphs
    for (let k = 0; k < 3; k++) {
      const gy = 0.84 + k * 0.26;
      runeParts.push(transformGeo(buildRuneBarGeo(0.013, 0.14, 0.012), -0.068, gy, fz, 0, 0, -0.62));
      runeParts.push(transformGeo(buildRuneBarGeo(0.013, 0.14, 0.012), 0.068, gy, fz, 0, 0, 0.62));
    }
  }

  return {
    body: clampGeoMinY(mergeSculptedGeos(parts), 0.0),
    rune: mergeSculptedGeos(runeParts),
  };
}

/** Wayfarer Stone Cairn: 5 organically stacked offset slate/sandstone slabs + bronze bands + rune ring. */
function buildWayfarerCairnParts(): { body: THREE.BufferGeometry; rune: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  const slabSpecs: readonly {
    y0: number;
    h: number;
    rx: number;
    rz: number;
    xOff: number;
    zOff: number;
    rotY: number;
    base: RGB;
    rim: RGB;
  }[] = [
    { y0: 0.0, h: 0.34, rx: 0.55, rz: 0.49, xOff: 0.0, zOff: 0.0, rotY: 0.12, base: SANDSTONE_BASE, rim: SANDSTONE_RIM },
    { y0: 0.31, h: 0.33, rx: 0.45, rz: 0.40, xOff: 0.03, zOff: -0.02, rotY: 0.56, base: SLATE_RIVER_BASE, rim: SLATE_RIVER_RIM },
    { y0: 0.61, h: 0.34, rx: 0.38, rz: 0.35, xOff: -0.025, zOff: 0.02, rotY: -0.34, base: SANDSTONE_BASE, rim: SANDSTONE_RIM },
    { y0: 0.92, h: 0.32, rx: 0.31, rz: 0.28, xOff: 0.02, zOff: 0.015, rotY: 0.42, base: SLATE_RIVER_BASE, rim: SLATE_RIVER_RIM },
    { y0: 1.21, h: 0.30, rx: 0.24, rz: 0.22, xOff: 0.0, zOff: 0.0, rotY: 0.18, base: SANDSTONE_BASE, rim: SANDSTONE_RIM },
  ];

  for (let i = 0; i < slabSpecs.length; i++) {
    const s = slabSpecs[i];
    const rings: FlutedRing[] = [
      { y: 0.0, rx: s.rx * 0.92, rz: s.rz * 0.92, fluteAmp: 0.07 },
      { y: s.h * 0.22, rx: s.rx * 1.03, rz: s.rz * 1.03, fluteAmp: 0.08, twist: 0.14 },
      { y: s.h * 0.78, rx: s.rx * 0.98, rz: s.rz * 0.98, fluteAmp: 0.08, twist: 0.24 },
      { y: s.h, rx: s.rx * 0.84, rz: s.rz * 0.84, fluteAmp: 0.06 },
    ];
    const slab = buildFlutedLoftGeo(rings, 8, 4, s.base, s.rim, {
      aoStrength: 0.34,
      metallicSpec: 0.12,
    });
    transformGeo(slab, s.xOff, s.y0, s.zOff, 0, s.rotY, 0);
    if (i === 0) clampGeoMinY(slab, 0.0);
    parts.push(slab);
  }

  // Twin riveted antique-bronze traveler bands around Slabs 2 and 4
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.425, 0.024, 6, 12, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, true),
      0.03,
      0.47,
      -0.02,
    ),
  );
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.295, 0.020, 6, 12, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, true),
      0.02,
      1.08,
      0.015,
    ),
  );

  // Etched glowing wayfarer rune ring around Slab 3 + 4 cardinal compass rune nodes
  runeParts.push(
    transformGeo(
      buildFacetedRingGeo(0.382, 0.018, 6, 12, [0.94, 0.92, 0.86], [1.0, 1.0, 1.0], false),
      -0.025,
      0.78,
      0.02,
    ),
  );
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * TAU;
    runeParts.push(
      transformGeo(
        buildCrystalDiamondGeo(0.036, 0.062, 6, [0.94, 0.94, 0.92], [1.0, 1.0, 1.0], false),
        -0.025 + Math.sin(a) * 0.39,
        0.78,
        0.02 + Math.cos(a) * 0.39,
      ),
    );
  }

  return {
    body: clampGeoMinY(mergeSculptedGeos(parts), 0.0),
    rune: mergeSculptedGeos(runeParts),
  };
}

/** Hovering faceted diamond compass-shard capstone frame (dark obsidian & gilded tips). */
function buildCompassCapstoneFrameGeo(isCairn: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = isCairn ? BRASS_ANTIQUE_BASE : OBSIDIAN_STEEL_BASE;
  const rim = isCairn ? BRASS_ANTIQUE_RIM : OBSIDIAN_STEEL_RIM;

  // Upper & lower faceted crown caps framing the inner glowing diamond core
  const topCap: LoftRing[] = [
    { y: 0.08, rx: 0.11, rz: 0.11, sideFlare: 0.16 },
    { y: 0.19, rx: 0.068, rz: 0.068 },
    { y: 0.27, rx: 0.010, rz: 0.010 },
  ];
  const botCap: LoftRing[] = [
    { y: -0.25, rx: 0.010, rz: 0.010 },
    { y: -0.17, rx: 0.064, rz: 0.064 },
    { y: -0.08, rx: 0.105, rz: 0.105, sideFlare: 0.16 },
  ];
  parts.push(buildSculptedLoft(topCap, 6, base, rim, { metallicSpec: 0.44 }));
  parts.push(buildSculptedLoft(botCap, 6, base, rim, { metallicSpec: 0.44 }));

  // 4 slender cardinal compass fin tips
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const fin = buildSculptedHorn(0.14, 0.026, 0, 0.02, 0.04, 4, 4, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM);
    transformGeo(fin, Math.sin(a) * 0.10, 0.0, Math.cos(a) * 0.10, Math.PI * 0.5, a, 0);
    parts.push(fin);
  }
  return mergeSculptedGeos(parts);
}

// ============================================================================
// 6. Family 3 Sculptors: Dungeon Entry Archway Braziers & Swaying Chain-Censers
// ============================================================================

/** Grounded masonry & wrought-iron brazier archway pedestal + twin fire basins (`minY = 0.0`). */
function buildBrazierArchwayFrameGeo(isTrialCenser: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stoneBase = isTrialCenser ? ([0.20, 0.19, 0.24] as const) : STONE_MOSS_BASE;
  const stoneRim = isTrialCenser ? ([0.52, 0.50, 0.62] as const) : STONE_MOSS_RIM;
  const trimBase = isTrialCenser ? BRASS_ANTIQUE_BASE : IRON_CHARRED_BASE;
  const trimRim = isTrialCenser ? BRASS_ANTIQUE_RIM : IRON_CHARRED_RIM;

  // Fluted chamfered masonry plinth (`y = 0.0..0.98`)
  const plinthRings: FlutedRing[] = [
    { y: 0.0, rx: 0.52, rz: 0.52, fluteAmp: 0.04 },
    { y: 0.16, rx: 0.48, rz: 0.48, fluteAmp: 0.05 },
    { y: 0.24, rx: 0.36, rz: 0.36, fluteAmp: 0.08 },
    { y: 0.78, rx: 0.31, rz: 0.31, fluteAmp: 0.09 },
    { y: 0.88, rx: 0.41, rz: 0.41, fluteAmp: 0.05 },
    { y: 0.98, rx: 0.38, rz: 0.38, fluteAmp: 0.04 },
  ];
  parts.push(buildFlutedLoftGeo(plinthRings, 8, 8, stoneBase, stoneRim, { aoStrength: 0.36 }));

  // Forged iron/brass plinth collar bands
  for (const by of [0.22, 0.86]) {
    parts.push(
      transformGeo(buildFacetedRingGeo(0.39, 0.028, 6, 12, trimBase, trimRim, true), 0, by, 0),
    );
  }

  // Central wrought-iron gallows spine column rising to arched crossbar (`y = 0.96..2.54`)
  const spineRings: LoftRing[] = [
    { y: 0.96, rx: 0.11, rz: 0.11, zOff: -0.06 },
    { y: 1.50, rx: 0.086, rz: 0.086, zOff: -0.08 },
    { y: 2.18, rx: 0.078, rz: 0.078, zOff: -0.08 },
    { y: 2.46, rx: 0.068, rz: 0.068, zOff: 0.02 },
    { y: 2.54, rx: 0.052, rz: 0.052, zOff: 0.18 },
  ];
  parts.push(buildSculptedLoft(spineRings, 8, IRON_CHARRED_BASE, IRON_CHARRED_RIM, { metallicSpec: 0.42 }));

  // Arched overhanging iron gallows hook arm reaching to (0, 2.42, 0.32) for censer pivot
  const gallowsArm = buildSculptedHorn(
    0.46,
    0.056,
    0.0,
    -0.08,
    0.16,
    6,
    6,
    IRON_CHARRED_BASE,
    IRON_CHARRED_RIM,
  );
  transformGeo(gallowsArm, 0, 2.48, -0.04, Math.PI * 0.48, 0, 0);
  parts.push(gallowsArm);

  // Ornamental finial crest atop the gallows crown
  parts.push(
    transformGeo(
      buildCrystalDiamondGeo(0.062, 0.13, 6, trimBase, trimRim, true),
      0,
      2.64,
      0.02,
    ),
  );

  // Twin wrought-iron stanchion arms + curled volute scroll brackets + ribbed fire bowls (`x = +-0.56`)
  for (const sx of [-1, 1]) {
    // Sweeping outward stanchion arm
    const arm = buildSculptedHorn(
      0.66,
      0.064,
      sx * 0.24,
      0.28,
      0.0,
      6,
      6,
      IRON_CHARRED_BASE,
      IRON_CHARRED_RIM,
    );
    transformGeo(arm, sx * 0.08, 1.16, -0.04, 0, 0, -sx * 0.72);
    parts.push(arm);

    // Curled iron volute bracket under each stanchion arm
    const volute = buildSculptedHorn(
      0.40,
      0.036,
      sx * 0.18,
      -0.12,
      0.0,
      5,
      5,
      trimBase,
      trimRim,
    );
    transformGeo(volute, sx * 0.10, 1.04, -0.04, 0, 0, -sx * 1.18);
    parts.push(volute);

    // Sculpted ribbed fire bowl at (sx * 0.56, 1.56..1.80, -0.02)
    const bx = sx * 0.56;
    const bz = -0.02;
    const bowlRings: FlutedRing[] = [
      { y: 1.52, rx: 0.078, rz: 0.078, fluteAmp: 0.05 },
      { y: 1.62, rx: 0.19, rz: 0.19, fluteAmp: 0.08 },
      { y: 1.74, rx: 0.26, rz: 0.26, fluteAmp: 0.10 },
      { y: 1.80, rx: 0.23, rz: 0.23, fluteAmp: 0.08 },
    ];
    parts.push(
      transformGeo(
        buildFlutedLoftGeo(bowlRings, 8, 8, IRON_CHARRED_BASE, IRON_CHARRED_RIM, { metallicSpec: 0.44 }),
        bx,
        0,
        bz,
      ),
    );
    parts.push(
      transformGeo(buildFacetedRingGeo(0.245, 0.022, 6, 10, trimBase, trimRim, true), bx, 1.78, bz),
    );

    // 4 curved iron fire-basket claw tines around each bowl
    for (let t = 0; t < 4; t++) {
      const ta = (t / 4) * TAU + Math.PI * 0.25;
      const tine = buildSculptedHorn(0.24, 0.022, 0, 0.02, 0.06, 4, 4, trimBase, trimRim);
      transformGeo(tine, bx + Math.sin(ta) * 0.22, 1.68, bz + Math.cos(ta) * 0.22, -0.18, ta, 0);
      parts.push(tine);
    }
  }

  return clampGeoMinY(mergeSculptedGeos(parts), 0.0);
}

/** Twin dark-coal glowing ember beds seated inside the two fire bowls. */
function buildTwinEmberBedGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const moundRings: FlutedRing[] = [
      { y: 1.74, rx: 0.19, rz: 0.19, fluteAmp: 0.08 },
      { y: 1.81, rx: 0.14, rz: 0.14, fluteAmp: 0.12 },
      { y: 1.85, rx: 0.06, rz: 0.06, fluteAmp: 0.08 },
    ];
    const bed = buildFlutedLoftGeo(moundRings, 8, 4, [0.92, 0.62, 0.36], [1.0, 0.92, 0.64], {
      aoStrength: 0.14,
      metallicSpec: 0.0,
      decodeSrgb: false,
    });
    const cAttr = bed.attributes.color as THREE.BufferAttribute;
    const arr = cAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i++) arr[i] = clamp(arr[i], 0, 1);
    cAttr.needsUpdate = true;
    transformGeo(bed, sx * 0.56, 0, -0.02);
    parts.push(bed);
  }
  return mergeSculptedGeos(parts);
}

/** Single sculpted vertical wrought-iron chain link pivoted at its top (y = 0 down to -0.26). */
function buildChainLinkGeo(): THREE.BufferGeometry {
  const ring = buildFacetedRingGeo(0.082, 0.020, 6, 10, IRON_CHARRED_BASE, IRON_CHARRED_RIM, true);
  // Orient vertically and elongate into an authentic forged chain link
  transformGeo(ring, 0, -0.13, 0, Math.PI * 0.5, 0, 0, 0.72, 1.0, 1.52);
  return ring;
}

/** Perforated dark-brass spiked censer orb pivoted at its top suspension bail (y = 0 down to -0.58). */
function buildSpikedCenserShellGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Domed top suspension cap (`y = -0.02..-0.18`)
  const capRings: LoftRing[] = [
    { y: -0.02, rx: 0.036, rz: 0.036 },
    { y: -0.08, rx: 0.11, rz: 0.11 },
    { y: -0.16, rx: 0.18, rz: 0.18 },
    { y: -0.20, rx: 0.19, rz: 0.19 },
  ];
  parts.push(
    buildSculptedLoft(capRings, 8, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, { metallicSpec: 0.46 }),
  );

  // Lower censer basin & pointed counterweight finial (`y = -0.34..-0.58`)
  const botRings: LoftRing[] = [
    { y: -0.34, rx: 0.19, rz: 0.19 },
    { y: -0.42, rx: 0.16, rz: 0.16 },
    { y: -0.50, rx: 0.075, rz: 0.075 },
    { y: -0.58, rx: 0.012, rz: 0.012 },
  ];
  parts.push(
    buildSculptedLoft(botRings, 8, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM, { metallicSpec: 0.46 }),
  );

  // Equatorial forged iron waist collar
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.205, 0.020, 6, 12, IRON_CHARRED_BASE, IRON_CHARRED_RIM, true),
      0,
      -0.27,
      0,
    ),
  );

  // 6 perforated vertical dark-brass cage ribs framing the glowing inner incense core
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const ribRings: LoftRing[] = [
      { y: -0.17, rx: 0.018, rz: 0.018 },
      { y: -0.27, rx: 0.024, rz: 0.024 },
      { y: -0.37, rx: 0.018, rz: 0.018 },
    ];
    parts.push(
      transformGeo(
        buildSculptedLoft(ribRings, 5, IRON_CHARRED_BASE, IRON_CHARRED_RIM, { metallicSpec: 0.38 }),
        Math.sin(a) * 0.19,
        0,
        Math.cos(a) * 0.19,
      ),
    );

    // 6 radial beveled brass spikes radiating from the censer waist
    const spike = buildSculptedHorn(0.14, 0.026, 0, 0, 0.01, 4, 4, BRASS_ANTIQUE_BASE, BRASS_ANTIQUE_RIM);
    transformGeo(spike, Math.sin(a) * 0.19, -0.27, Math.cos(a) * 0.19, Math.PI * 0.5, a, 0);
    parts.push(spike);
  }

  return mergeSculptedGeos(parts);
}

// ============================================================================
// 7. Family 4 Sculptors: Hollow & Rift Tethered Floating Obelisk Shards
// ============================================================================

const HOLLOW_BASALT_BASE: RGB = [0.24, 0.19, 0.24];
const HOLLOW_BASALT_RIM: RGB = [0.62, 0.30, 0.26];
const RIFT_OBSIDIAN_BASE: RGB = [0.20, 0.24, 0.38];
const RIFT_OBSIDIAN_RIM: RGB = [0.58, 0.68, 0.94];

/** Grounded dimensional anchor hex pedestal (`minY = 0.0`) for Hollow basalt or Rift obsidian. */
function buildObeliskBaseGeo(isRift: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = isRift ? RIFT_OBSIDIAN_BASE : HOLLOW_BASALT_BASE;
  const rim = isRift ? RIFT_OBSIDIAN_RIM : HOLLOW_BASALT_RIM;
  const accBase = isRift ? BRASS_ANTIQUE_BASE : IRON_CHARRED_BASE;
  const accRim = isRift ? BRASS_ANTIQUE_RIM : ([0.62, 0.28, 0.20] as const);

  // Stepped hexagonal grounded collar pedestal (`y = 0.0..0.44`)
  const daisRings: LoftRing[] = [
    { y: 0.0, rx: 0.58, rz: 0.58, sideFlare: 0.10 },
    { y: 0.14, rx: 0.54, rz: 0.54, sideFlare: 0.10 },
    { y: 0.22, rx: 0.44, rz: 0.44 },
    { y: 0.38, rx: 0.38, rz: 0.38 },
    { y: 0.44, rx: 0.30, rz: 0.30 },
  ];
  parts.push(buildSculptedLoft(daisRings, 6, base, rim, { aoStrength: 0.38, metallicSpec: 0.28 }));

  // 6 radial jagged volcanic claws (Hollow) or astral solar-gold fins (Rift)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const claw = buildSculptedHorn(
      isRift ? 0.48 : 0.44,
      0.085,
      0.0,
      0.04,
      isRift ? -0.10 : -0.14,
      5,
      5,
      i % 2 === 0 ? base : accBase,
      i % 2 === 0 ? rim : accRim,
    );
    transformGeo(claw, Math.sin(a) * 0.44, 0.04, Math.cos(a) * 0.44, 0.18, a, 0);
    clampGeoMinY(claw, 0.0);
    parts.push(claw);
  }

  // Rim collar cradling the central crystal socket
  parts.push(
    transformGeo(buildFacetedRingGeo(0.32, 0.026, 6, 12, accBase, accRim, true), 0, 0.38, 0),
  );

  return clampGeoMinY(mergeSculptedGeos(parts), 0.0);
}

/** Fractured 6-sided floating micro-pylon obelisk shard + cracked glowing rune edge accents. */
function buildOrbitingShardParts(
  height: number,
  radius: number,
  isRift: boolean,
): { body: THREE.BufferGeometry; rune: THREE.BufferGeometry } {
  const base = isRift ? RIFT_OBSIDIAN_BASE : HOLLOW_BASALT_BASE;
  const rim = isRift ? RIFT_OBSIDIAN_RIM : HOLLOW_BASALT_RIM;

  const rings: LoftRing[] = [
    { y: 0.0, rx: radius * 0.24, rz: radius * 0.22 },
    { y: height * 0.16, rx: radius * 0.88, rz: radius * 0.82, sideFlare: 0.18 },
    { y: height * 0.48, rx: radius * 1.0, rz: radius * 0.92, sideFlare: 0.22 },
    { y: height * 0.82, rx: radius * 0.72, rz: radius * 0.66, sideFlare: 0.18 },
    { y: height, rx: radius * 0.10, rz: radius * 0.10 },
  ];
  const body = buildSculptedLoft(rings, 6, base, rim, { aoStrength: 0.28, metallicSpec: 0.34 });

  // 3 cracked glowing rune edge veins hugging alternate shard facets
  const runeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.35;
    runeParts.push(
      transformGeo(
        buildRuneBarGeo(0.015, height * 0.62, 0.015),
        Math.sin(a) * radius * 0.92,
        height * 0.18,
        Math.cos(a) * radius * 0.88,
        0,
        a,
        0.08,
      ),
    );
  }
  // Base rune tether socket ring
  runeParts.push(
    transformGeo(
      buildFacetedRingGeo(radius * 0.66, 0.014, 6, 8, [0.92, 0.92, 0.98], [1.0, 1.0, 1.0], false),
      0,
      height * 0.15,
      0,
    ),
  );

  return { body, rune: mergeSculptedGeos(runeParts) };
}

/** Unit-length (`y = 0..1`) sculpted tapered 6-sided tubular energy tether filament (`216` verts). */
function buildTetherTubeGeo(): THREE.BufferGeometry {
  const segY = 6;
  const sides = 6;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    // Slightly flared at both anchor & shard socket ends, taut filament waist in the middle
    const rad = lerp(0.044, 0.022, Math.sin(v * Math.PI));
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU;
      pos.push(Math.sin(a) * rad, v, Math.cos(a) * rad);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    const rowA = iy * sides;
    const rowB = (iy + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 8. Pooled Prop Slot Structures
// ============================================================================

const SHARDS_PER_OBELISK = 3;
const WISPS_PER_CENSER = 2;

interface ArenaPropSlot {
  active: boolean;
  familyIdx: number;
  variantIdx: number;
  prop: DetectedArenaProp;
  prox: number;
  proxInit: boolean;
  pendulumAngleX: number;
  pendulumAngleZ: number;
  pendulumVelX: number;
  pendulumVelZ: number;

  root: THREE.Group;

  // Family 1: Fallen Titan Weapon Monument
  weaponGroup: THREE.Group;
  weaponBodyMesh: THREE.Mesh;
  weaponRuneMesh: THREE.Mesh;
  weaponRuneMat: THREE.MeshBasicMaterial;
  pennantAnchor: THREE.Group;
  pennantMesh: THREE.Mesh;
  pennantMat: THREE.ShaderMaterial;

  // Family 2: Runic Lore Stele / Wayfarer Stone Cairn
  steleGroup: THREE.Group;
  steleBodyMesh: THREE.Mesh;
  steleRuneMesh: THREE.Mesh;
  steleRuneMat: THREE.MeshBasicMaterial;
  capstonePivot: THREE.Group;
  capstoneFrameMesh: THREE.Mesh;
  capstoneGlowMesh: THREE.Mesh;
  capstoneGlowMat: THREE.MeshBasicMaterial;
  capstoneRingMesh: THREE.Mesh;
  capstoneRingMat: THREE.MeshBasicMaterial;

  // Family 3: Dungeon Entry Archway Brazier & Swaying Chain-Censer
  brazierGroup: THREE.Group;
  brazierFrameMesh: THREE.Mesh;
  emberBedMat: THREE.MeshBasicMaterial;
  flameL: THREE.Group;
  flameR: THREE.Group;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  censerPivot: THREE.Group;
  chainSeg1: THREE.Group;
  chainSeg2: THREE.Group;
  censerBody: THREE.Group;
  censerCoreMat: THREE.MeshBasicMaterial;
  censerWisps: THREE.Mesh[];
  censerWispMat: THREE.MeshBasicMaterial;

  // Family 4: Hollow & Rift Tethered Floating Obelisk Shards
  obeliskGroup: THREE.Group;
  obeliskBaseMesh: THREE.Mesh;
  anchorCrystalMesh: THREE.Mesh;
  anchorCrystalMat: THREE.MeshBasicMaterial;
  anchorRingMesh: THREE.Mesh;
  anchorRingMat: THREE.MeshBasicMaterial;
  shardPivots: THREE.Group[];
  shardBodyMeshes: THREE.Mesh[];
  shardRuneMeshes: THREE.Mesh[];
  shardRuneMat: THREE.MeshBasicMaterial;
  tetherMeshes: THREE.Mesh[];
  tetherMats: THREE.ShaderMaterial[];
}

// ============================================================================
// 9. Main Pooled View Class (`ArenaPropsView`)
// ============================================================================

export class ArenaPropsView {
  readonly root: THREE.Group;

  private readonly maxProps: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: ArenaPropSlot[] = [];
  private readonly activePropsList: DetectedArenaProp[] = [];

  // Shared immutable sculpted geometries
  private readonly plinthGeo: THREE.BufferGeometry;
  private readonly greatswordBodyGeo: THREE.BufferGeometry;
  private readonly greatswordRuneGeo: THREE.BufferGeometry;
  private readonly halberdBodyGeo: THREE.BufferGeometry;
  private readonly halberdRuneGeo: THREE.BufferGeometry;
  private readonly pennantGeo: THREE.BufferGeometry;

  private readonly loreSteleBodyGeo: THREE.BufferGeometry;
  private readonly loreSteleRuneGeo: THREE.BufferGeometry;
  private readonly wayfarerCairnBodyGeo: THREE.BufferGeometry;
  private readonly wayfarerCairnRuneGeo: THREE.BufferGeometry;
  private readonly steleCapstoneFrameGeo: THREE.BufferGeometry;
  private readonly cairnCapstoneFrameGeo: THREE.BufferGeometry;
  private readonly capstoneGlowGeo: THREE.BufferGeometry;
  private readonly capstoneRingGeo: THREE.BufferGeometry;

  private readonly dungeonBrazierFrameGeo: THREE.BufferGeometry;
  private readonly trialCenserFrameGeo: THREE.BufferGeometry;
  private readonly twinEmberBedGeo: THREE.BufferGeometry;
  private readonly flameCoreGeo: THREE.BufferGeometry;
  private readonly flameTongueAGeo: THREE.BufferGeometry;
  private readonly flameTongueBGeo: THREE.BufferGeometry;
  private readonly chainLinkGeo: THREE.BufferGeometry;
  private readonly censerShellGeo: THREE.BufferGeometry;
  private readonly censerCoreGeo: THREE.BufferGeometry;
  private readonly wispMoteGeo: THREE.BufferGeometry;

  private readonly hollowBaseGeo: THREE.BufferGeometry;
  private readonly riftBaseGeo: THREE.BufferGeometry;
  private readonly anchorCrystalGeo: THREE.BufferGeometry;
  private readonly anchorRingGeo: THREE.BufferGeometry;
  private readonly hollowShardBodyGeos: THREE.BufferGeometry[];
  private readonly hollowShardRuneGeos: THREE.BufferGeometry[];
  private readonly riftShardBodyGeos: THREE.BufferGeometry[];
  private readonly riftShardRuneGeos: THREE.BufferGeometry[];
  private readonly tetherTubeGeo: THREE.BufferGeometry;

  private readonly staticSculptedMat: THREE.MeshBasicMaterial;

  // Pre-allocated zero-allocation scan buffers
  private readonly candCap: number;
  private readonly candFam: Uint8Array;
  private readonly candVar: Uint8Array;
  private readonly candBulk: Uint8Array;
  private readonly candPrio: Uint8Array;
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
  private readonly pickIdx: Int32Array;
  private readonly flankTmp = new Int32Array(3);

  private _activeCount = 0;
  private _visibleCount = 0;
  private lastDim = -1;
  private hasScanned = false;
  private scanAccum = 0;
  private lastScanTime = -Infinity;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;
  private disposed = false;

  constructor(scene?: THREE.Object3D | null, opts?: ArenaPropsViewOptions);
  constructor(options?: ArenaPropsViewOptions);
  constructor(
    sceneOrOptions?: THREE.Object3D | ArenaPropsViewOptions | null,
    opts?: ArenaPropsViewOptions,
  ) {
    let parentScene: THREE.Object3D | null = null;
    let options: ArenaPropsViewOptions = {};
    if (sceneOrOptions instanceof THREE.Object3D) {
      parentScene = sceneOrOptions;
      options = opts ?? {};
    } else if (sceneOrOptions && typeof sceneOrOptions === 'object') {
      options = sceneOrOptions;
    }

    this.maxProps = Math.max(1, Math.floor(options.maxProps ?? 18));
    this.scanRadius = Math.max(0, Math.floor(options.scanRadius ?? 22));
    this.scanYRadius = Math.max(0, Math.floor(options.scanYRadius ?? 8));
    this.scanInterval = Math.max(0.05, options.scanInterval ?? 0.45);

    this.root = new THREE.Group();
    this.root.name = 'arena_props_view';
    if (parentScene) parentScene.add(this.root);

    // Shared static sculpted material (NormalBlending strictly, vertexColors enabled)
    this.staticSculptedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    // Build shared sculpted geometries once
    this.plinthGeo = this.trackGeo(buildRubblePlinthGeo());
    const gs = buildGreatswordParts();
    this.greatswordBodyGeo = this.trackGeo(gs.body);
    this.greatswordRuneGeo = this.trackGeo(gs.rune);
    const hb = buildHalberdParts();
    this.halberdBodyGeo = this.trackGeo(hb.body);
    this.halberdRuneGeo = this.trackGeo(hb.rune);
    this.pennantGeo = this.trackGeo(buildTatteredPennantGeo(0.54, 1.06));

    const ls = buildLoreSteleParts();
    this.loreSteleBodyGeo = this.trackGeo(ls.body);
    this.loreSteleRuneGeo = this.trackGeo(ls.rune);
    const wc = buildWayfarerCairnParts();
    this.wayfarerCairnBodyGeo = this.trackGeo(wc.body);
    this.wayfarerCairnRuneGeo = this.trackGeo(wc.rune);
    this.steleCapstoneFrameGeo = this.trackGeo(buildCompassCapstoneFrameGeo(false));
    this.cairnCapstoneFrameGeo = this.trackGeo(buildCompassCapstoneFrameGeo(true));
    this.capstoneGlowGeo = this.trackGeo(
      buildCrystalDiamondGeo(0.088, 0.145, 6, [0.92, 0.96, 1.0], [1.0, 1.0, 1.0], false),
    );
    this.capstoneRingGeo = this.trackGeo(
      buildFacetedRingGeo(0.21, 0.015, 6, 12, [0.96, 0.92, 0.84], [1.0, 1.0, 1.0], false),
    );

    this.dungeonBrazierFrameGeo = this.trackGeo(buildBrazierArchwayFrameGeo(false));
    this.trialCenserFrameGeo = this.trackGeo(buildBrazierArchwayFrameGeo(true));
    this.twinEmberBedGeo = this.trackGeo(buildTwinEmberBedGeo());
    this.flameCoreGeo = this.trackGeo(
      buildFlamePetalGeo(0.42, 0.105, 0.02, 0.015, [0.96, 0.42, 0.12], [1.0, 0.84, 0.34], [1.0, 0.98, 0.82]),
    );
    this.flameTongueAGeo = this.trackGeo(
      buildFlamePetalGeo(0.54, 0.082, 0.075, -0.04, [0.88, 0.24, 0.08], [1.0, 0.62, 0.18], [1.0, 0.92, 0.56]),
    );
    this.flameTongueBGeo = this.trackGeo(
      buildFlamePetalGeo(0.48, 0.076, -0.068, 0.05, [0.86, 0.22, 0.08], [1.0, 0.58, 0.16], [1.0, 0.90, 0.50]),
    );
    this.chainLinkGeo = this.trackGeo(buildChainLinkGeo());
    this.censerShellGeo = this.trackGeo(buildSpikedCenserShellGeo());
    this.censerCoreGeo = this.trackGeo(
      buildCrystalDiamondGeo(0.115, 0.115, 8, [0.96, 0.72, 0.38], [1.0, 0.96, 0.78], false),
    );
    this.wispMoteGeo = this.trackGeo(
      buildCrystalDiamondGeo(0.042, 0.068, 6, [0.94, 0.86, 0.74], [1.0, 1.0, 0.96], false),
    );

    this.hollowBaseGeo = this.trackGeo(buildObeliskBaseGeo(false));
    this.riftBaseGeo = this.trackGeo(buildObeliskBaseGeo(true));
    this.anchorCrystalGeo = this.trackGeo(
      buildCrystalDiamondGeo(0.165, 0.255, 6, [0.88, 0.90, 0.96], [1.0, 1.0, 1.0], false),
    );
    this.anchorRingGeo = this.trackGeo(
      buildFacetedRingGeo(0.42, 0.018, 6, 12, [0.92, 0.90, 0.98], [1.0, 1.0, 1.0], false),
    );

    const shardDims: readonly [number, number][] = [
      [0.64, 0.155],
      [0.54, 0.135],
      [0.48, 0.120],
    ];
    this.hollowShardBodyGeos = [];
    this.hollowShardRuneGeos = [];
    this.riftShardBodyGeos = [];
    this.riftShardRuneGeos = [];
    for (let k = 0; k < SHARDS_PER_OBELISK; k++) {
      const [h, r] = shardDims[k];
      const hs = buildOrbitingShardParts(h, r, false);
      this.hollowShardBodyGeos.push(this.trackGeo(hs.body));
      this.hollowShardRuneGeos.push(this.trackGeo(hs.rune));
      const rs = buildOrbitingShardParts(h, r, true);
      this.riftShardBodyGeos.push(this.trackGeo(rs.body));
      this.riftShardRuneGeos.push(this.trackGeo(rs.rune));
    }
    this.tetherTubeGeo = this.trackGeo(buildTetherTubeGeo());

    // Pre-allocate scan typed buffers (zero per-frame heap allocations)
    this.candCap = Math.max(96, this.maxProps * 6);
    this.candFam = new Uint8Array(this.candCap);
    this.candVar = new Uint8Array(this.candCap);
    this.candBulk = new Uint8Array(this.candCap);
    this.candPrio = new Uint8Array(this.candCap);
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
    this.pickIdx = new Int32Array(this.maxProps);

    // Pre-allocate pooled prop slots
    for (let i = 0; i < this.maxProps; i++) {
      const slot = this.createPropSlot(i);
      this.slots.push(slot);
      this.root.add(slot.root);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private createHdrMat(r: number, g: number, b: number, transparent = false, opacity = 1.0): THREE.MeshBasicMaterial {
    const col = new THREE.Color();
    setClampedRGB(col, r, g, b, ARENA_PROP_MAX_HDR);
    return this.trackMat(
      new THREE.MeshBasicMaterial({
        color: col,
        vertexColors: true,
        transparent,
        opacity,
        depthWrite: !transparent,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
  }

  private createPropSlot(index: number): ArenaPropSlot {
    const root = new THREE.Group();
    root.name = `arena_prop_slot_${index}`;
    root.visible = false;

    // --- Family 1: Fallen Titan Weapon Monument ---
    const weaponGroup = new THREE.Group();
    weaponGroup.name = 'family_titan_weapon';
    weaponGroup.visible = false;

    const plinthMesh = new THREE.Mesh(this.plinthGeo, this.staticSculptedMat);
    weaponGroup.add(plinthMesh);

    const weaponBodyMesh = new THREE.Mesh(this.greatswordBodyGeo, this.staticSculptedMat);
    weaponGroup.add(weaponBodyMesh);

    const weaponRuneMat = this.createHdrMat(0.32, 1.38, 1.62);
    const weaponRuneMesh = new THREE.Mesh(this.greatswordRuneGeo, weaponRuneMat);
    weaponGroup.add(weaponRuneMesh);

    const pennantAnchor = new THREE.Group();
    pennantAnchor.position.set(0.76, 1.98, 0.04);
    const pennantMat = this.trackMat(
      createPennantShaderMat([0.46, 0.09, 0.11], [0.16, 0.03, 0.04], [1.46, 1.06, 0.34], 0),
    );
    const pennantMesh = new THREE.Mesh(this.pennantGeo, pennantMat);
    pennantAnchor.add(pennantMesh);
    weaponGroup.add(pennantAnchor);
    root.add(weaponGroup);

    // --- Family 2: Runic Lore Stele / Wayfarer Stone Cairn ---
    const steleGroup = new THREE.Group();
    steleGroup.name = 'family_lore_stele';
    steleGroup.visible = false;

    const steleBodyMesh = new THREE.Mesh(this.loreSteleBodyGeo, this.staticSculptedMat);
    steleGroup.add(steleBodyMesh);

    const steleRuneMat = this.createHdrMat(0.24, 1.46, 1.72);
    const steleRuneMesh = new THREE.Mesh(this.loreSteleRuneGeo, steleRuneMat);
    steleGroup.add(steleRuneMesh);

    const capstonePivot = new THREE.Group();
    capstonePivot.position.set(0, 2.26, 0);
    const capstoneFrameMesh = new THREE.Mesh(this.steleCapstoneFrameGeo, this.staticSculptedMat);
    capstonePivot.add(capstoneFrameMesh);

    const capstoneGlowMat = this.createHdrMat(0.26, 1.52, 1.76);
    const capstoneGlowMesh = new THREE.Mesh(this.capstoneGlowGeo, capstoneGlowMat);
    capstonePivot.add(capstoneGlowMesh);

    const capstoneRingMat = this.createHdrMat(1.56, 1.24, 0.42);
    const capstoneRingMesh = new THREE.Mesh(this.capstoneRingGeo, capstoneRingMat);
    capstoneRingMesh.rotation.x = 0.42;
    capstonePivot.add(capstoneRingMesh);
    steleGroup.add(capstonePivot);
    root.add(steleGroup);

    // --- Family 3: Dungeon Entry Archway Brazier & Swaying Chain-Censer ---
    const brazierGroup = new THREE.Group();
    brazierGroup.name = 'family_gate_brazier';
    brazierGroup.visible = false;

    const brazierFrameMesh = new THREE.Mesh(this.dungeonBrazierFrameGeo, this.staticSculptedMat);
    brazierGroup.add(brazierFrameMesh);

    const emberBedMat = this.createHdrMat(1.68, 0.64, 0.18);
    const emberBedMesh = new THREE.Mesh(this.twinEmberBedGeo, emberBedMat);
    brazierGroup.add(emberBedMesh);

    const flameOuterMat = this.createHdrMat(1.74, 0.86, 0.22);
    const flameInnerMat = this.createHdrMat(1.76, 1.42, 0.56);

    const buildFlameCluster = (x: number): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(x, 1.78, -0.02);
      const core = new THREE.Mesh(this.flameCoreGeo, flameInnerMat);
      const tA = new THREE.Mesh(this.flameTongueAGeo, flameOuterMat);
      const tB = new THREE.Mesh(this.flameTongueBGeo, flameOuterMat);
      tA.rotation.y = 0.6;
      tB.rotation.y = -1.4;
      g.add(core, tA, tB);
      return g;
    };
    const flameL = buildFlameCluster(-0.56);
    const flameR = buildFlameCluster(0.56);
    brazierGroup.add(flameL, flameR);

    // Hierarchical articulated pendulum chain-censer (`censerPivot -> chainSeg1 -> chainSeg2 -> censerBody`)
    const censerPivot = new THREE.Group();
    censerPivot.name = 'censer_pivot';
    censerPivot.position.set(0, 2.34, 0.34);

    const chainSeg1 = new THREE.Group();
    chainSeg1.name = 'censer_chain_1';
    const link1Mesh = new THREE.Mesh(this.chainLinkGeo, this.staticSculptedMat);
    chainSeg1.add(link1Mesh);

    const chainSeg2 = new THREE.Group();
    chainSeg2.name = 'censer_chain_2';
    chainSeg2.position.set(0, -0.26, 0);
    const link2Mesh = new THREE.Mesh(this.chainLinkGeo, this.staticSculptedMat);
    link2Mesh.rotation.y = Math.PI * 0.5;
    chainSeg2.add(link2Mesh);

    const censerBody = new THREE.Group();
    censerBody.name = 'censer_body';
    censerBody.position.set(0, -0.24, 0);
    const censerShellMesh = new THREE.Mesh(this.censerShellGeo, this.staticSculptedMat);
    const censerCoreMat = this.createHdrMat(1.72, 0.96, 0.28);
    const censerCoreMesh = new THREE.Mesh(this.censerCoreGeo, censerCoreMat);
    censerCoreMesh.position.set(0, -0.27, 0);
    censerBody.add(censerShellMesh, censerCoreMesh);

    const censerWispMat = this.createHdrMat(1.68, 1.04, 0.36, true, 0.82);
    const censerWisps: THREE.Mesh[] = [];
    for (let w = 0; w < WISPS_PER_CENSER; w++) {
      const wm = new THREE.Mesh(this.wispMoteGeo, censerWispMat);
      wm.position.set(0, -0.10, 0);
      censerBody.add(wm);
      censerWisps.push(wm);
    }

    chainSeg2.add(censerBody);
    chainSeg1.add(chainSeg2);
    censerPivot.add(chainSeg1);
    brazierGroup.add(censerPivot);
    root.add(brazierGroup);

    // --- Family 4: Hollow & Rift Tethered Floating Obelisk Shards ---
    const obeliskGroup = new THREE.Group();
    obeliskGroup.name = 'family_tethered_obelisk';
    obeliskGroup.visible = false;

    const obeliskBaseMesh = new THREE.Mesh(this.hollowBaseGeo, this.staticSculptedMat);
    obeliskGroup.add(obeliskBaseMesh);

    const anchorCrystalMat = this.createHdrMat(1.76, 0.44, 0.18);
    const anchorCrystalMesh = new THREE.Mesh(this.anchorCrystalGeo, anchorCrystalMat);
    anchorCrystalMesh.position.set(0, 0.44, 0);
    obeliskGroup.add(anchorCrystalMesh);

    const anchorRingMat = this.createHdrMat(1.62, 0.56, 0.22);
    const anchorRingMesh = new THREE.Mesh(this.anchorRingGeo, anchorRingMat);
    anchorRingMesh.position.set(0, 0.48, 0);
    obeliskGroup.add(anchorRingMesh);

    const shardRuneMat = this.createHdrMat(1.76, 0.48, 0.20);
    const shardPivots: THREE.Group[] = [];
    const shardBodyMeshes: THREE.Mesh[] = [];
    const shardRuneMeshes: THREE.Mesh[] = [];
    const tetherMeshes: THREE.Mesh[] = [];
    const tetherMats: THREE.ShaderMaterial[] = [];

    for (let k = 0; k < SHARDS_PER_OBELISK; k++) {
      const sp = new THREE.Group();
      sp.name = `obelisk_shard_${k}`;
      sp.position.set(Math.cos(k * 2.094) * 0.65, 1.35 + k * 0.36, Math.sin(k * 2.094) * 0.65);

      const sBody = new THREE.Mesh(this.hollowShardBodyGeos[k], this.staticSculptedMat);
      const sRune = new THREE.Mesh(this.hollowShardRuneGeos[k], shardRuneMat);
      sp.add(sBody, sRune);
      obeliskGroup.add(sp);
      shardPivots.push(sp);
      shardBodyMeshes.push(sBody);
      shardRuneMeshes.push(sRune);

      const tMat = this.trackMat(
        createTetherShaderMat([0.08, 0.02, 0.03], [1.74, 0.44, 0.16], [1.78, 0.96, 0.26]),
      );
      const tMesh = new THREE.Mesh(this.tetherTubeGeo, tMat);
      tMesh.position.set(0, 0.44, 0);
      obeliskGroup.add(tMesh);
      tetherMeshes.push(tMesh);
      tetherMats.push(tMat);
    }

    root.add(obeliskGroup);

    return {
      active: false,
      familyIdx: -1,
      variantIdx: -1,
      prop: {
        key: '',
        family: 'titan_weapon',
        variant: 'greatsword',
        x: 0,
        y: 0,
        z: 0,
        cx: 0,
        cy: 0,
        cz: 0,
        yaw: 0,
        dim: 0,
        seed: 0,
      },
      prox: 0,
      proxInit: false,
      pendulumAngleX: 0,
      pendulumAngleZ: 0,
      pendulumVelX: 0,
      pendulumVelZ: 0,
      root,
      weaponGroup,
      weaponBodyMesh,
      weaponRuneMesh,
      weaponRuneMat,
      pennantAnchor,
      pennantMesh,
      pennantMat,
      steleGroup,
      steleBodyMesh,
      steleRuneMesh,
      steleRuneMat,
      capstonePivot,
      capstoneFrameMesh,
      capstoneGlowMesh,
      capstoneGlowMat,
      capstoneRingMesh,
      capstoneRingMat,
      brazierGroup,
      brazierFrameMesh,
      emberBedMat,
      flameL,
      flameR,
      flameOuterMat,
      flameInnerMat,
      censerPivot,
      chainSeg1,
      chainSeg2,
      censerBody,
      censerCoreMat,
      censerWisps,
      censerWispMat,
      obeliskGroup,
      obeliskBaseMesh,
      anchorCrystalMesh,
      anchorCrystalMat,
      anchorRingMesh,
      anchorRingMat,
      shardPivots,
      shardBodyMeshes,
      shardRuneMeshes,
      shardRuneMat,
      tetherMeshes,
      tetherMats,
    };
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveProps(): readonly DetectedArenaProp[] {
    return this.activePropsList;
  }

  getProximityFactor(keyOrIndex: string | number): number {
    if (typeof keyOrIndex === 'number') {
      if (!Number.isInteger(keyOrIndex) || keyOrIndex < 0 || keyOrIndex >= this._activeCount) return 0;
      return clamp(this.slots[keyOrIndex].prox, 0, 1);
    }
    for (let i = 0; i < this._activeCount; i++) {
      if (this.slots[i].prop.key === keyOrIndex) {
        return clamp(this.slots[i].prox, 0, 1);
      }
    }
    return 0;
  }

  private configureSlotVisuals(slot: ArenaPropSlot, famIdx: number, varIdx: number, seed: number): void {
    slot.familyIdx = famIdx;
    slot.variantIdx = varIdx;

    slot.weaponGroup.visible = famIdx === 0;
    slot.steleGroup.visible = famIdx === 1;
    slot.brazierGroup.visible = famIdx === 2;
    slot.obeliskGroup.visible = famIdx === 3;

    const phase = seed * TAU;

    if (famIdx === 0) {
      const isHalberd = varIdx === 1;
      slot.weaponBodyMesh.geometry = isHalberd ? this.halberdBodyGeo : this.greatswordBodyGeo;
      slot.weaponRuneMesh.geometry = isHalberd ? this.halberdRuneGeo : this.greatswordRuneGeo;

      if (isHalberd) {
        // Mount pennant cleanly at the canted halberd's upper iron ring
        slot.pennantAnchor.position.set(-0.24, 1.98, 0.08);
        setClampedRGB(slot.pennantMat.uniforms.uClothBase.value as THREE.Color, 0.10, 0.15, 0.42, 1.0);
        setClampedRGB(slot.pennantMat.uniforms.uClothShade.value as THREE.Color, 0.03, 0.05, 0.16, 1.0);
        setClampedRGB(slot.pennantMat.uniforms.uTrimHdr.value as THREE.Color, 1.48, 1.18, 0.42, ARENA_PROP_MAX_HDR);
        slot.pennantMat.uniforms.uVariantMode.value = 1.0;
      } else {
        // Mount pennant cleanly at the canted greatsword's lower crossguard ring
        slot.pennantAnchor.position.set(0.71, 1.84, -0.30);
        setClampedRGB(slot.pennantMat.uniforms.uClothBase.value as THREE.Color, 0.48, 0.09, 0.11, 1.0);
        setClampedRGB(slot.pennantMat.uniforms.uClothShade.value as THREE.Color, 0.16, 0.03, 0.04, 1.0);
        setClampedRGB(slot.pennantMat.uniforms.uTrimHdr.value as THREE.Color, 1.52, 1.08, 0.34, ARENA_PROP_MAX_HDR);
        slot.pennantMat.uniforms.uVariantMode.value = 0.0;
      }
      slot.pennantMat.uniforms.uPhase.value = phase;
    } else if (famIdx === 1) {
      const isCairn = varIdx === 3;
      slot.steleBodyMesh.geometry = isCairn ? this.wayfarerCairnBodyGeo : this.loreSteleBodyGeo;
      slot.steleRuneMesh.geometry = isCairn ? this.wayfarerCairnRuneGeo : this.loreSteleRuneGeo;
      slot.capstoneFrameMesh.geometry = isCairn ? this.cairnCapstoneFrameGeo : this.steleCapstoneFrameGeo;
      slot.capstonePivot.position.set(0, isCairn ? 1.88 : 2.26, 0);
    } else if (famIdx === 2) {
      const isTrial = varIdx === 5;
      slot.brazierFrameMesh.geometry = isTrial ? this.trialCenserFrameGeo : this.dungeonBrazierFrameGeo;
    } else if (famIdx === 3) {
      const isRift = varIdx === 7;
      slot.obeliskBaseMesh.geometry = isRift ? this.riftBaseGeo : this.hollowBaseGeo;
      for (let k = 0; k < SHARDS_PER_OBELISK; k++) {
        slot.shardBodyMeshes[k].geometry = isRift ? this.riftShardBodyGeos[k] : this.hollowShardBodyGeos[k];
        slot.shardRuneMeshes[k].geometry = isRift ? this.riftShardRuneGeos[k] : this.hollowShardRuneGeos[k];
        const tMat = slot.tetherMats[k];
        if (isRift) {
          setClampedRGB(tMat.uniforms.uCoreDark.value as THREE.Color, 0.05, 0.04, 0.12, 1.0);
          setClampedRGB(tMat.uniforms.uEdgeHdr.value as THREE.Color, 0.78, 0.56, 1.76, ARENA_PROP_MAX_HDR);
          setClampedRGB(tMat.uniforms.uVeinHdr.value as THREE.Color, 1.76, 1.44, 0.62, ARENA_PROP_MAX_HDR);
        } else {
          setClampedRGB(tMat.uniforms.uCoreDark.value as THREE.Color, 0.09, 0.02, 0.03, 1.0);
          setClampedRGB(tMat.uniforms.uEdgeHdr.value as THREE.Color, 1.74, 0.42, 0.16, ARENA_PROP_MAX_HDR);
          setClampedRGB(tMat.uniforms.uVeinHdr.value as THREE.Color, 1.78, 0.94, 0.24, ARENA_PROP_MAX_HDR);
        }
        tMat.uniforms.uPhase.value = phase + k * 2.1;
      }
    }
  }

  private mountIntoSlot(
    slot: ArenaPropSlot,
    famIdx: number,
    varIdx: number,
    x: number,
    y: number,
    z: number,
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    dim: number,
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
    const safeDim = Number.isFinite(dim) ? dim : 0;
    const safeSeed = Number.isFinite(seed) ? seed : hash01(safeX, safeY, safeZ, safeDim * 1009 + varIdx * 37 + 1411);

    const sameIdentity =
      slot.active &&
      slot.familyIdx === famIdx &&
      slot.variantIdx === varIdx &&
      slot.prop.x === safeX &&
      slot.prop.y === safeY &&
      slot.prop.z === safeZ &&
      slot.prop.dim === safeDim;

    const p = slot.prop;
    if (!sameIdentity) {
      const family = ARENA_PROP_FAMILIES[famIdx];
      const variant = ARENA_PROP_VARIANTS[varIdx];
      p.key = explicitKey ?? `${family}:${variant}:${safeX},${safeY},${safeZ}`;
      p.family = family;
      p.variant = variant;
      p.x = safeX;
      p.y = safeY;
      p.z = safeZ;
      p.dim = safeDim;
      p.seed = safeSeed;
      slot.proxInit = false;
      slot.prox = 0;
      slot.pendulumAngleX = 0;
      slot.pendulumAngleZ = 0;
      slot.pendulumVelX = 0;
      slot.pendulumVelZ = 0;
    }

    p.cx = safeCx;
    p.cy = safeCy;
    p.cz = safeCz;
    p.yaw = safeYaw;

    if (!slot.active || slot.familyIdx !== famIdx || slot.variantIdx !== varIdx) {
      this.configureSlotVisuals(slot, famIdx, varIdx, safeSeed);
    }

    slot.active = true;
    slot.root.visible = true;
    slot.root.position.set(safeCx, safeCy, safeCz);
    slot.root.rotation.set(0, safeYaw, 0);
  }

  setProps(props: readonly DetectedArenaProp[], dim?: number): void {
    if (this.disposed) return;

    const count = Math.min(this.maxProps, props.length);
    this.activePropsList.length = 0;

    for (let i = 0; i < count; i++) {
      const src = props[i];
      const fIdx = familyIndex(src.family);
      const vIdx = variantIndex(src.variant);
      const slot = this.slots[i];
      const propDim = dim !== undefined ? dim : (Number.isFinite(src.dim) ? (src.dim as number) : 0);
      const propSeed = Number.isFinite(src.seed)
        ? (src.seed as number)
        : hash01(src.x | 0, src.y | 0, src.z | 0, propDim * 1009 + vIdx * 37 + 1411);
      this.mountIntoSlot(
        slot,
        fIdx,
        vIdx,
        src.x,
        src.y,
        src.z,
        src.cx,
        src.cy,
        src.cz,
        src.yaw,
        propDim,
        propSeed,
        src.key,
      );
      this.activePropsList.push(slot.prop);
    }

    for (let i = count; i < this.maxProps; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.root.visible = false;
      slot.prox = 0;
      slot.proxInit = false;
    }

    this._activeCount = count;
    this._visibleCount = count;

    if (dim !== undefined) {
      this.lastDim = dim;
    } else if (count > 0) {
      this.lastDim = Number.isFinite(props[0].dim) ? (props[0].dim as number) : 0;
    }
    this.hasScanned = true;
    this.scanAccum = 0;
    this.lastScanTime = -Infinity;
  }

  /** Zero-allocation nearby world scanner directly populating pooled prop slots. */
  private scanWorldIntoSlots(
    world: ArenaWorldReader,
    px: number,
    py: number,
    pz: number,
    dim: number,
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
          const famIdx = BLOCK_ID_TO_FAMILY_IDX[id];
          if (famIdx < 0) continue;

          const seed = hash01(bx, by, bz, dim * 1009 + id * 37 + 1411);
          const isFlank = BLOCK_IS_FLANK[id] === 1;
          const isBulk = BLOCK_IS_BULK[id] === 1;

          let mx = bx;
          let my = by;
          let mz = bz;
          let supportId = id;
          let prio = isFlank ? 0 : 1;

          if (isFlank) {
            const gid = resolveFlankPlacement(world, bx, by, bz, seed, this.flankTmp);
            if (gid < 0) continue;
            mx = this.flankTmp[0];
            my = this.flankTmp[1];
            mz = this.flankTmp[2];
            supportId = gid;
          } else {
            if (world.getBlock(bx, by + 1, bz) !== 0) continue;
            if (world.getBlock(bx, by + 2, bz) !== 0) continue;
            if (isBulk) {
              prio = isThresholdEdgeBlock(world, bx, by, bz, id) ? 1 : 2;
            }
          }

          // Deduplicate exact mounted cell (mx, my, mz)
          let dup = false;
          for (let k = 0; k < nCand; k++) {
            if (this.candX[k] === mx && this.candY[k] === my && this.candZ[k] === mz) {
              dup = true;
              break;
            }
          }
          if (dup) continue;

          const cx = mx + 0.5;
          const cy = my + blockTopOffset(supportId);
          const cz = mz + 0.5;
          const ddx = cx - px;
          const ddy = cy - py;
          const ddz = cz - pz;
          const distSq = ddx * ddx + ddy * ddy + ddz * ddz;
          const varIdx = chooseVariantIdx(famIdx, id, dim, seed);
          const yaw = isFlank
            ? Math.atan2(bx - mx, bz - mz)
            : (Math.floor(seed * 8) * Math.PI) / 4;

          let writeIdx = nCand;
          if (nCand < cap) {
            nCand++;
          } else {
            // Replace worst candidate in buffer if strictly better
            let worstIdx = 0;
            let worstPrio = this.candPrio[0];
            let worstDist = this.candDistSq[0];
            for (let k = 1; k < cap; k++) {
              const kp = this.candPrio[k];
              const kd = this.candDistSq[k];
              if (kp > worstPrio || (kp === worstPrio && kd > worstDist)) {
                worstPrio = kp;
                worstDist = kd;
                worstIdx = k;
              }
            }
            if (prio > worstPrio || (prio === worstPrio && distSq >= worstDist)) continue;
            writeIdx = worstIdx;
          }

          this.candFam[writeIdx] = famIdx;
          this.candVar[writeIdx] = varIdx;
          this.candBulk[writeIdx] = isBulk ? 1 : 0;
          this.candPrio[writeIdx] = prio;
          this.candX[writeIdx] = mx;
          this.candY[writeIdx] = my;
          this.candZ[writeIdx] = mz;
          this.candCx[writeIdx] = cx;
          this.candCy[writeIdx] = cy;
          this.candCz[writeIdx] = cz;
          this.candYaw[writeIdx] = yaw;
          this.candSeed[writeIdx] = seed;
          this.candDistSq[writeIdx] = distSq;
        }
      }
    }

    // Insertion-sort index order deterministically by (prio, distSq, y, x, z) — zero allocations
    for (let i = 0; i < nCand; i++) {
      let pos = i;
      const ip = this.candPrio[i];
      const idist = this.candDistSq[i];
      const iy = this.candY[i];
      const ix = this.candX[i];
      const iz = this.candZ[i];
      while (pos > 0) {
        const prev = this.candOrder[pos - 1];
        const pp = this.candPrio[prev];
        let less = false;
        if (ip !== pp) {
          less = ip < pp;
        } else if (idist !== this.candDistSq[prev]) {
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

    // Greedy pick with per-family spacing for bulk materials
    const bulkSpacingSq = 3.2 * 3.2;
    let nPick = 0;
    for (let i = 0; i < nCand && nPick < this.maxProps; i++) {
      const ci = this.candOrder[i];
      if (this.candBulk[ci] === 1) {
        const fam = this.candFam[ci];
        const cx = this.candCx[ci];
        const cy = this.candCy[ci];
        const cz = this.candCz[ci];
        let tooClose = false;
        for (let j = 0; j < nPick; j++) {
          const pj = this.pickIdx[j];
          if (this.candFam[pj] !== fam) continue;
          const ex = this.candCx[pj] - cx;
          const ey = this.candCy[pj] - cy;
          const ez = this.candCz[pj] - cz;
          if (ex * ex + ey * ey + ez * ez < bulkSpacingSq) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
      }
      this.pickIdx[nPick++] = ci;
    }

    this.activePropsList.length = 0;
    for (let i = 0; i < nPick; i++) {
      const ci = this.pickIdx[i];
      const slot = this.slots[i];
      this.mountIntoSlot(
        slot,
        this.candFam[ci],
        this.candVar[ci],
        this.candX[ci],
        this.candY[ci],
        this.candZ[ci],
        this.candCx[ci],
        this.candCy[ci],
        this.candCz[ci],
        this.candYaw[ci],
        dim,
        this.candSeed[ci],
      );
      this.activePropsList.push(slot.prop);
    }

    for (let i = nPick; i < this.maxProps; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.root.visible = false;
      slot.prox = 0;
      slot.proxInit = false;
    }

    this._activeCount = nPick;
    this._visibleCount = nPick;
  }

  update(input: ArenaPropsUpdateInput): void {
    if (this.disposed) return;

    const rawDt = Number.isFinite(input.dt) ? Math.max(0, input.dt) : 0;
    const scanDt = clamp(rawDt, 0, 5.0);
    const animDt = clamp(rawDt, 0, 0.25);
    const time = Number.isFinite(input.time) ? input.time : 0;
    const px = Number.isFinite(input.px) ? input.px : 0;
    const py = Number.isFinite(input.py) ? input.py : 0;
    const pz = Number.isFinite(input.pz) ? input.pz : 0;
    const dim = input.dim;

    // Handle dimension transitions BEFORE checking world !== null so stale props clear immediately
    if (this.lastDim !== -1 && dim !== this.lastDim) {
      this.clearSlotsOnly();
      this.hasScanned = false;
      this.scanAccum = 0;
      this.lastScanTime = -Infinity;
    }
    this.lastDim = dim;

    const world = input.world ?? null;
    if (world !== null) {
      this.scanAccum += scanDt;
      const moveSq =
        (px - this.lastScanX) * (px - this.lastScanX) +
        (py - this.lastScanY) * (py - this.lastScanY) +
        (pz - this.lastScanZ) * (pz - this.lastScanZ);
      const elapsedByTime =
        this.hasScanned &&
        (time - this.lastScanTime >= this.scanInterval || time < this.lastScanTime);
      if (
        !this.hasScanned ||
        this.scanAccum >= this.scanInterval ||
        elapsedByTime ||
        moveSq >= 16.0
      ) {
        this.scanAccum = 0;
        this.hasScanned = true;
        this.lastScanTime = time;
        this.lastScanX = px;
        this.lastScanY = py;
        this.lastScanZ = pz;
        this.scanWorldIntoSlots(world, px, py, pz, dim);
      }
    }

    // Wind state
    const wind = input.wind;
    const wx = wind && Number.isFinite(wind.wx) ? wind.wx : 0.72;
    const wz = wind && Number.isFinite(wind.wz) ? wind.wz : 0.44;
    const windSpeed = wind && Number.isFinite(wind.windSpeed) ? Math.max(0, wind.windSpeed) : 2.2;
    const windIntensity = wind && Number.isFinite(wind.intensity) ? clamp(wind.intensity, 0, 2) : 0.45;
    const windStrength = clamp(0.24 + windIntensity * 0.62 + Math.min(windSpeed, 12) * 0.06, 0.12, 1.55);

    const wMag = Math.hypot(wx, wz);
    const windDirX = wMag > 1e-4 ? wx / wMag : 0.85;
    const windDirZ = wMag > 1e-4 ? wz / wMag : 0.52;

    const proxEase = animDt > 0 ? 1 - Math.exp(-animDt * 6.5) : 1;
    let vis = 0;

    for (let i = 0; i < this._activeCount; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }

      const p = slot.prop;
      const dist = Math.hypot(p.cx - px, p.cy - py, p.cz - pz);
      const targetProx =
        dist >= ARENA_PROP_PROXIMITY_RADIUS
          ? 0
          : 1 - smoothstep(1.5, ARENA_PROP_PROXIMITY_RADIUS, dist);

      if (!slot.proxInit) {
        slot.prox = targetProx;
        slot.proxInit = true;
      } else if (animDt > 0) {
        slot.prox = clamp(lerp(slot.prox, targetProx, proxEase), 0, 1);
      }

      const prox = slot.prox;
      const seedVal = Number.isFinite(p.seed) ? (p.seed as number) : 0;
      const phase = seedVal * TAU;

      // Local-space wind vector transformed by -prop.yaw so pennants, flames & censers react accurately
      const cosY = Math.cos(p.yaw);
      const sinY = Math.sin(p.yaw);
      const locWx = windDirX * cosY - windDirZ * sinY;
      const locWz = windDirX * sinY + windDirZ * cosY;

      slot.root.visible = true;
      vis++;

      if (slot.familyIdx === 0) {
        this.animateTitanWeapon(slot, time, phase, prox, windStrength, locWx, locWz);
      } else if (slot.familyIdx === 1) {
        this.animateLoreStele(slot, time, phase, prox);
      } else if (slot.familyIdx === 2) {
        this.animateGateBrazier(slot, animDt, time, phase, prox, windStrength, locWx, locWz);
      } else if (slot.familyIdx === 3) {
        this.animateTetheredObelisk(slot, time, phase, prox);
      }
    }

    this._visibleCount = vis;
  }

  private animateTitanWeapon(
    slot: ArenaPropSlot,
    time: number,
    phase: number,
    prox: number,
    windStrength: number,
    locWx: number,
    locWz: number,
  ): void {
    // Ancient fuller rune seam gently pulses and awakens within 8 blocks (<= 1.65 HDR)
    const pulse = 0.78 + 0.22 * Math.sin(time * (2.0 + prox * 2.2) + phase);
    const level = lerp(0.56, 1.0, prox) * pulse;
    if (slot.variantIdx === 1) {
      setClampedRGB(SCRATCH_COLOR, 1.64 * level, 1.18 * level, 0.36 * level, 1.65);
    } else {
      setClampedRGB(SCRATCH_COLOR, 0.34 * level, 1.44 * level, 1.65 * level, 1.65);
    }
    slot.weaponRuneMat.color.copy(SCRATCH_COLOR);

    // Wind-billowing tattered war pennant tracks local wind yaw & gusts
    const windYaw = Math.atan2(locWx, locWz);
    slot.pennantAnchor.rotation.set(
      0,
      windYaw + Math.sin(time * 1.9 + phase) * (0.12 + 0.14 * windStrength),
      Math.sin(time * 2.5 + phase) * 0.04,
    );
    slot.pennantMat.uniforms.uTime.value = time;
    slot.pennantMat.uniforms.uWindStrength.value = windStrength + prox * 0.22;
  }

  private animateLoreStele(
    slot: ArenaPropSlot,
    time: number,
    phase: number,
    prox: number,
  ): void {
    const isCairn = slot.variantIdx === 3;
    // Dormant 0.42 shimmer smoothly awakens to vivid 1.76 HDR within 8 blocks
    const breathe = 0.90 + 0.10 * Math.sin(time * (2.2 + prox * 2.8) + phase);
    const glowScale = lerp(0.42, 1.0, prox) * breathe;

    if (isCairn) {
      setClampedRGB(SCRATCH_COLOR, 1.76 * glowScale, 1.24 * glowScale, 0.38 * glowScale, 1.76);
    } else {
      setClampedRGB(SCRATCH_COLOR, 0.26 * glowScale, 1.54 * glowScale, 1.76 * glowScale, 1.76);
    }
    slot.steleRuneMat.color.copy(SCRATCH_COLOR);
    slot.capstoneGlowMat.color.copy(SCRATCH_COLOR);

    // Gilded compass orbital ring
    const ringScale = lerp(0.65, 1.0, prox);
    setClampedRGB(SCRATCH_COLOR, 1.66 * ringScale, 1.32 * ringScale, 0.48 * ringScale, 1.68);
    slot.capstoneRingMat.color.copy(SCRATCH_COLOR);

    // Hovering diamond compass-shard elevates and accelerates noble gyroscopic spin on proximity
    const baseY = isCairn ? 1.88 : 2.26;
    const bob = Math.sin(time * (1.8 + prox * 1.4) + phase) * (0.045 + 0.025 * prox);
    slot.capstonePivot.position.set(0, baseY + prox * 0.16 + bob, 0);
    slot.capstonePivot.rotation.set(
      Math.sin(time * 1.1 + phase) * 0.10,
      time * (0.75 + prox * 1.65) + phase,
      Math.cos(time * 0.9 + phase) * 0.08,
    );
    slot.capstoneRingMesh.rotation.set(
      0.46 + Math.sin(time * 1.3 + phase) * 0.22,
      -time * (1.2 + prox * 2.1),
      0.24,
    );
  }

  private animateGateBrazier(
    slot: ArenaPropSlot,
    animDt: number,
    time: number,
    phase: number,
    prox: number,
    windStrength: number,
    locWx: number,
    locWz: number,
  ): void {
    const isTrial = slot.variantIdx === 5;

    // Flickering sculpted flames leaning with live wind (<= 1.76 HDR)
    const f1 = 0.86 + 0.14 * Math.sin(time * 14.2 + phase) + 0.08 * Math.cos(time * 23.4 + phase * 1.7);
    const f2 = 0.86 + 0.14 * Math.cos(time * 15.8 + phase * 1.3) + 0.08 * Math.sin(time * 21.1 + phase);
    const leanX = clamp(locWx * (0.14 + 0.20 * windStrength), -0.36, 0.36);
    const leanZ = clamp(locWz * (0.14 + 0.20 * windStrength), -0.36, 0.36);

    slot.flameL.scale.set(0.92 + 0.12 * f1, 0.86 + 0.28 * f1 + prox * 0.14, 0.92 + 0.12 * f1);
    slot.flameL.rotation.set(leanZ, time * 1.8 + phase, -leanX);

    slot.flameR.scale.set(0.92 + 0.12 * f2, 0.86 + 0.28 * f2 + prox * 0.14, 0.92 + 0.12 * f2);
    slot.flameR.rotation.set(leanZ, -time * 1.9 + phase * 1.4, -leanX);

    const flamePulse = clamp(0.88 + 0.12 * ((f1 + f2) * 0.5) + prox * 0.06, 0.72, 1.0);
    if (isTrial) {
      setClampedRGB(SCRATCH_COLOR, 1.76 * flamePulse, 1.04 * flamePulse, 0.26 * flamePulse, 1.76);
      slot.flameOuterMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.76 * flamePulse, 1.54 * flamePulse, 0.72 * flamePulse, 1.76);
      slot.flameInnerMat.color.copy(SCRATCH_COLOR);
    } else {
      setClampedRGB(SCRATCH_COLOR, 1.74 * flamePulse, 0.76 * flamePulse, 0.20 * flamePulse, 1.74);
      slot.flameOuterMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.76 * flamePulse, 1.34 * flamePulse, 0.48 * flamePulse, 1.76);
      slot.flameInnerMat.color.copy(SCRATCH_COLOR);
    }
    setClampedRGB(SCRATCH_COLOR, 1.70 * flamePulse, 0.62 * flamePulse, 0.18 * flamePulse, 1.72);
    slot.emberBedMat.color.copy(SCRATCH_COLOR);

    // Damped harmonic pendulum physics for articulated swaying chain-censer
    const windGustX =
      locWx * (0.05 + 0.08 * windStrength) +
      Math.sin(time * 2.05 + phase) * (0.11 + 0.10 * windStrength + 0.08 * prox);
    const windGustZ =
      locWz * (0.07 + 0.11 * windStrength) +
      Math.cos(time * 1.65 + phase * 1.2) * (0.10 + 0.10 * windStrength + 0.08 * prox);

    if (animDt > 0) {
      const kSpring = 11.5;
      const damp = 2.6;
      const ax = (windGustZ - slot.pendulumAngleX) * kSpring - slot.pendulumVelX * damp;
      const az = (-windGustX - slot.pendulumAngleZ) * kSpring - slot.pendulumVelZ * damp;
      slot.pendulumVelX += ax * animDt;
      slot.pendulumVelZ += az * animDt;
      slot.pendulumAngleX = clamp(slot.pendulumAngleX + slot.pendulumVelX * animDt, -0.32, 0.32);
      slot.pendulumAngleZ = clamp(slot.pendulumAngleZ + slot.pendulumVelZ * animDt, -0.24, 0.24);
    } else {
      slot.pendulumAngleX = clamp(windGustZ, -0.32, 0.32);
      slot.pendulumAngleZ = clamp(-windGustX, -0.24, 0.24);
    }

    // Cascade articulated joint angles down `censerPivot -> chainSeg1 -> chainSeg2 -> censerBody`
    slot.censerPivot.rotation.set(slot.pendulumAngleX * 0.52, 0, slot.pendulumAngleZ * 0.52);
    slot.chainSeg1.rotation.set(slot.pendulumAngleX * 0.28, 0, slot.pendulumAngleZ * 0.28);
    slot.chainSeg2.rotation.set(slot.pendulumAngleX * 0.24, 0, slot.pendulumAngleZ * 0.24);
    slot.censerBody.rotation.set(
      slot.pendulumAngleX * 0.18,
      Math.sin(time * 0.85 + phase) * 0.35,
      slot.pendulumAngleZ * 0.18,
    );

    // Warm perforated censer glow & rising incense ember wisps (<= 1.72 HDR)
    const censerPulse = lerp(0.76, 1.0, prox) * (0.90 + 0.10 * Math.sin(time * 6.4 + phase));
    setClampedRGB(SCRATCH_COLOR, 1.72 * censerPulse, 0.94 * censerPulse, 0.26 * censerPulse, 1.72);
    slot.censerCoreMat.color.copy(SCRATCH_COLOR);

    for (let w = 0; w < WISPS_PER_CENSER; w++) {
      const wm = slot.censerWisps[w];
      const raw = time * 0.48 + phase * 0.159 + w / WISPS_PER_CENSER;
      const u = raw - Math.floor(raw);
      const ang = u * 6.2 + phase + w * Math.PI;
      const rad = 0.06 + u * 0.16;
      wm.position.set(Math.cos(ang) * rad, -0.18 + u * 0.62, Math.sin(ang) * rad);
      const sc = smoothstep(0, 0.18, u) * (1 - smoothstep(0.65, 1.0, u)) * 1.15;
      wm.scale.set(sc, sc, sc);
      wm.rotation.set(time * 2.2 + w, time * 2.8 + phase, 0);
      wm.visible = sc > 0.04;
    }
  }

  private animateTetheredObelisk(
    slot: ArenaPropSlot,
    time: number,
    phase: number,
    prox: number,
  ): void {
    const isRift = slot.variantIdx === 7;
    const pulse = 0.84 + 0.16 * Math.sin(time * (2.6 + prox * 2.8) + phase);
    const boost = lerp(0.72, 1.0, prox) * pulse;

    if (isRift) {
      setClampedRGB(SCRATCH_COLOR, 1.14 * boost, 0.82 * boost, 1.76 * boost, 1.76);
      slot.anchorCrystalMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.76 * boost, 1.46 * boost, 0.66 * boost, 1.78);
      slot.shardRuneMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.88 * boost, 0.72 * boost, 1.65 * boost, 1.65);
      slot.anchorRingMat.color.copy(SCRATCH_COLOR);
    } else {
      setClampedRGB(SCRATCH_COLOR, 1.76 * boost, 0.44 * boost, 0.18 * boost, 1.76);
      slot.anchorCrystalMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.78 * boost, 0.64 * boost, 0.22 * boost, 1.78);
      slot.shardRuneMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.65 * boost, 0.48 * boost, 0.20 * boost, 1.65);
      slot.anchorRingMat.color.copy(SCRATCH_COLOR);
    }

    // Anchor crystal gentle bob & spin
    const anchorY = 0.44 + Math.sin(time * 2.2 + phase) * 0.035;
    slot.anchorCrystalMesh.position.set(0, anchorY, 0);
    slot.anchorCrystalMesh.rotation.set(0, time * (0.8 + prox * 1.1) + phase, 0);
    slot.anchorRingMesh.position.set(0, anchorY + 0.04, 0);
    slot.anchorRingMesh.rotation.set(
      0.16 * Math.sin(time * 1.2 + phase),
      -time * (0.9 + prox * 1.4) + phase,
      0.16 * Math.cos(time * 1.1 + phase),
    );

    // 3 fractured orbiting micro-pylon shards + 3 live dynamic energy tether threads (zero allocs!)
    SCRATCH_VEC_A.set(0, anchorY + 0.08, 0);

    for (let k = 0; k < SHARDS_PER_OBELISK; k++) {
      const sp = slot.shardPivots[k];
      const orbitR = 0.58 + k * 0.11;
      const baseH = 1.18 + k * 0.38;
      const speed = (0.48 + k * 0.16) * (1 + prox * 0.75) * (k === 1 ? -1 : 1);
      const ang = time * speed + phase + k * (TAU / SHARDS_PER_OBELISK);
      const bob = Math.sin(time * (1.7 + k * 0.42) + phase + k * 1.8) * (0.09 + 0.04 * prox);

      const sx = Math.cos(ang) * orbitR;
      const sy = baseH + bob + prox * 0.10;
      const sz = Math.sin(ang) * orbitR;

      sp.position.set(sx, sy, sz);
      sp.rotation.set(
        Math.sin(time * 1.1 + k * 2.1 + phase) * 0.16,
        -ang + time * (0.55 + k * 0.15),
        Math.cos(time * 1.0 + k * 1.7 + phase) * 0.14,
      );

      // Dynamically stretch & orient energy tether from anchor crystal apex to shard base
      SCRATCH_VEC_B.set(sx, sy + 0.08, sz);
      SCRATCH_DIR.subVectors(SCRATCH_VEC_B, SCRATCH_VEC_A);
      const dist = SCRATCH_DIR.length();
      const tMesh = slot.tetherMeshes[k];
      if (dist > 1e-4) {
        SCRATCH_DIR.divideScalar(dist);
        tMesh.position.copy(SCRATCH_VEC_A);
        tMesh.quaternion.setFromUnitVectors(UP_AXIS, SCRATCH_DIR);
        tMesh.scale.set(1, dist, 1);
        tMesh.visible = true;
      } else {
        tMesh.visible = false;
      }

      const tMat = slot.tetherMats[k];
      tMat.uniforms.uTime.value = time;
      tMat.uniforms.uProx.value = prox;
    }
  }

  updateFrame(
    dt: number,
    time: number,
    world: ArenaWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim: number,
    wind?: ArenaWindState | null,
  ): void {
    this.update({ dt, time, px, py, pz, dim, wind: wind ?? null, world });
  }

  private clearSlotsOnly(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.root.visible = false;
      s.prox = 0;
      s.proxInit = false;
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

    if (this.root.parent) {
      this.root.parent.remove(this.root);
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
