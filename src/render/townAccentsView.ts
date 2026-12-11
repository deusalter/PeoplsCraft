// Sculpted 3D Living-Town Craft Accents & Courtyard Landmarks (`TownAccentsView`):
// Renders four pooled, zero-allocation, dusk/night-reactive sculpted Overworld (dim === 0)
// settlement landmarks placed automatically beside town craft stations & hearth anchors:
//   1. Blacksmith Guild Signpost & Quench Trough (`forge_signpost`, height ~2.75m):
//      - Grounded cobblestone & dressed-stone plinth seating an octagonal carved stone quench
//        trough filled with custom GLSL cooling water (`WATER_SURFACE_FRAG`) & rising steam wisps.
//      - Chamfered dark-oak signpost collared with riveted wrought-iron straps, curved scrollwork
//        bracket arm, warm dusk-reactive blacksmith lantern, and pendulum-swaying beveled oak
//        heraldic sign featuring a raised 3D miniature anvil & crossed-tongs relief on both faces.
//   2. Alchemist Botanical Lantern & Vial Chimes (`alchemist_terrarium`, height ~2.60m):
//      - Stepped octagonal carved-stone & antique-brass pedestal rising to an herb-planter chalice.
//      - 8 curved antique-brass ribs framing a translucent Fresnel botanical glass dome
//        (`TERRARIUM_GLASS_FRAG`) enclosing glowing sculpted bioluminescent ferns, mushrooms, and
//        alchemical crystals, plus 4 articulated swaying potion-vial wind chimes hung beneath the spire.
//   3. Guild Bounty Noticeboard & Cartographer's Sundial (`bounty_board`, height ~2.55m):
//      - Twin stone-collared dark-oak posts carrying a beveled timber noticeboard beneath a pitched
//        overlapping slate-shingle gable canopy and warm dusk-reactive brass eaves lantern.
//      - 5 layered, gently curled sculpted parchment scrolls pinned with brass tacks around a royal
//        notice stamped with a pulsing glowing amber wax bounty seal, flanked by a fluted travertine
//        cartographer's sundial with engraved bronze compass ring and angled triangular gnomon fin.
//   4. Town Sanctuary Basin Fountain & Twin Lantern Arch (`sanctuary_fountain`, height ~3.05m):
//      - Wide stepped octagonal carved stone basin (`r ~ 1.05m`) holding a shimmering turquoise-indigo
//        animated courtyard pool (`WATER_SURFACE_FRAG`), fluted central column, scalloped mid-tier
//        catch-basin, sculpted 4-spout finial, and 8 curved falling water cascade ribbons
//        (`FOUNTAIN_WATER_FRAG`).
//      - Sweeping double-ribbed wrought-iron welcoming arch crowning the basin with two gentle
//        pendulum-swaying night-reactive sanctuary lanterns.
//
// Craft & performance invariants:
//   - 100% lofted, curved, faceted & vertex-shaded geometry (zero primitive rectangular cubes).
//   - NormalBlending strictly on every material; strictly clamped HDR <= 1.8 (`TOWN_ACCENT_MAX_HDR`).
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) keeping colors finite in [0, 1].
//   - Every mesh has >= 12 vertices with valid finite positions & normals; local minY === 0.0.
//   - Overworld (`dim === 0`) only; zero per-frame heap allocations inside `update()`.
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

export type TownAccentKind =
  | 'forge_signpost'
  | 'alchemist_terrarium'
  | 'bounty_board'
  | 'sanctuary_fountain';

export const TOWN_ACCENT_MAX_HDR = 1.8;

export const TOWN_ACCENT_KINDS: readonly TownAccentKind[] = [
  'forge_signpost',
  'alchemist_terrarium',
  'bounty_board',
  'sanctuary_fountain',
] as const;

export const TOWN_ACCENT_ANCHOR_BLOCK_IDS: Readonly<Record<TownAccentKind, readonly number[]>> = {
  forge_signpost: [B.anvil, B.furnace, B.furnace_lit, B.emberforge],
  alchemist_terrarium: [B.runeloom, B.prism_crucible, B.tinker_bench],
  bounty_board: [B.workbench, B.bench2, B.bench3, B.bench4, B.bench5],
  sanctuary_fountain: [B.town_pylon, B.great_fire, B.hearth_brazier],
};

export interface TownAccentWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface DetectedTownAccent {
  key: string; // `${kind}:${x},${y},${z}`
  kind: TownAccentKind;
  x: number;
  y: number;
  z: number;
  cx: number;
  cy: number;
  cz: number;
  yaw: number;
  seed: number;
}

export interface TownAccentsViewOptions {
  maxAccents?: number; // default 12
  scanRadius?: number; // default 22
  scanYRadius?: number; // default 6
  scanInterval?: number; // default 0.45
}

const TAU = Math.PI * 2;
const KIND_COUNT = TOWN_ACCENT_KINDS.length; // 4

const BLOCK_ID_TO_KIND_IDX = new Int8Array(256);
BLOCK_ID_TO_KIND_IDX.fill(-1);
const BLOCK_ID_TO_KIND: (TownAccentKind | null)[] = new Array<TownAccentKind | null>(256).fill(null);

for (let ki = 0; ki < KIND_COUNT; ki++) {
  const kind = TOWN_ACCENT_KINDS[ki];
  const ids = TOWN_ACCENT_ANCHOR_BLOCK_IDS[kind];
  for (let j = 0; j < ids.length; j++) {
    const bid = ids[j];
    if (bid > 0 && bid < 256) {
      BLOCK_ID_TO_KIND_IDX[bid] = ki;
      BLOCK_ID_TO_KIND[bid] = kind;
    }
  }
}

export function classifyTownAnchor(blockId: number): TownAccentKind | null {
  if (!Number.isInteger(blockId) || blockId <= 0 || blockId >= 256) return null;
  return BLOCK_ID_TO_KIND[blockId];
}

export function isTownAnchorBlock(blockId: number): boolean {
  return classifyTownAnchor(blockId) !== null;
}

function kindIndex(kind: TownAccentKind): number {
  switch (kind) {
    case 'forge_signpost':
      return 0;
    case 'alchemist_terrarium':
      return 1;
    case 'bounty_board':
      return 2;
    case 'sanctuary_fountain':
      return 3;
  }
}

/**
 * Computes the twilight/night lantern & bioluminescence glow factor in `[0.08, 1.0]`:
 * - ~0.08 soft ember baseline during midday (`dayClock = 0.06..0.44`, noon = `0.25`)
 * - Smooth C1 dusk ramp across `0.44..0.56` -> `1.0`
 * - Full `1.0` throughout night (`0.56..0.94`)
 * - Smooth C1 dawn fade across `0.94..1.0` wrapping into `0.0..0.06`
 */
export function computeNightGlowFactor(dayClock: number): number {
  const safe = Number.isFinite(dayClock) ? dayClock : 0.25;
  const t = ((safe % 1) + 1) % 1;
  const baseDay = 0.08;
  if (t >= 0.56 && t <= 0.94) return 1.0;
  if (t > 0.44 && t < 0.56) {
    return lerp(baseDay, 1.0, smoothstep(0.44, 0.56, t));
  }
  if (t > 0.94) {
    const u = (t - 0.94) / 0.12;
    return lerp(1.0, baseDay, smoothstep(0, 1, u));
  }
  if (t < 0.06) {
    const u = (t + 0.06) / 0.12;
    return lerp(1.0, baseDay, smoothstep(0, 1, u));
  }
  return baseDay;
}

function blockTopOffset(blockId: number): number {
  if (blockId <= 0 || blockId >= 256) return 1.0;
  const top16 = T_BOX[blockId * 6 + 4];
  return top16 > 0 && top16 <= 16 ? top16 / 16 : 1.0;
}

// Deterministic courtyard search rings: radius 2 first (keeps clear walkway around craft station),
// then radius 1, with dy order [0, -1, 1] favoring flush courtyard floors.
const RING2_OFF_X = new Int8Array([2, -2, 0, 0, 2, -2, 2, -2, 2, -2, 2, -2, 1, -1, 1, -1]);
const RING2_OFF_Z = new Int8Array([0, 0, 2, -2, 2, 2, -2, -2, 1, 1, -1, -1, 2, 2, -2, -2]);
const RING1_OFF_X = new Int8Array([1, -1, 0, 0, 1, -1, 1, -1]);
const RING1_OFF_Z = new Int8Array([0, 0, 1, -1, 1, 1, -1, -1]);
const PLACE_DY = new Int8Array([0, -1, 1]);

/**
 * Finds a clean adjacent courtyard floor tile for a town anchor block (radius 2 then radius 1),
 * falling back to mounting directly atop the anchor if `y+1` and `y+2` are air.
 * Returns the supporting block id (>0) on success, or -1 if blocked.
 */
function resolveCourtyardPlacement(
  world: TownAccentWorldReader,
  bx: number,
  by: number,
  bz: number,
  anchorId: number,
  seed: number,
  outCoords: Int32Array,
): number {
  // Pass 1: radius 2 ring (16 tiles)
  const start2 = Math.floor(seed * 16) & 15;
  for (let k = 0; k < 16; k++) {
    const idx = (start2 + k) & 15;
    const fx = bx + RING2_OFF_X[idx];
    const fz = bz + RING2_OFF_Z[idx];
    for (let di = 0; di < 3; di++) {
      const fy = by + PLACE_DY[di];
      const gid = world.getBlock(fx, fy, fz);
      if (gid <= 0 || gid >= 256 || T_SOLID[gid] !== 1 || BLOCK_ID_TO_KIND_IDX[gid] >= 0) continue;
      if (world.getBlock(fx, fy + 1, fz) !== 0) continue;
      if (world.getBlock(fx, fy + 2, fz) !== 0) continue;
      outCoords[0] = fx;
      outCoords[1] = fy;
      outCoords[2] = fz;
      return gid;
    }
  }

  // Pass 2: radius 1 ring (8 tiles)
  const start1 = Math.floor(seed * 8) & 7;
  for (let k = 0; k < 8; k++) {
    const idx = (start1 + k) & 7;
    const fx = bx + RING1_OFF_X[idx];
    const fz = bz + RING1_OFF_Z[idx];
    for (let di = 0; di < 3; di++) {
      const fy = by + PLACE_DY[di];
      const gid = world.getBlock(fx, fy, fz);
      if (gid <= 0 || gid >= 256 || T_SOLID[gid] !== 1 || BLOCK_ID_TO_KIND_IDX[gid] >= 0) continue;
      if (world.getBlock(fx, fy + 1, fz) !== 0) continue;
      if (world.getBlock(fx, fy + 2, fz) !== 0) continue;
      outCoords[0] = fx;
      outCoords[1] = fy;
      outCoords[2] = fz;
      return gid;
    }
  }

  // Fallback: directly atop anchor when two air blocks exist above
  if (world.getBlock(bx, by + 1, bz) === 0 && world.getBlock(bx, by + 2, bz) === 0) {
    outCoords[0] = bx;
    outCoords[1] = by;
    outCoords[2] = bz;
    return anchorId;
  }

  return -1;
}

const STANDALONE_PLACE_OUT = new Int32Array(3);

export function scanNearbyTownAccents(
  world: TownAccentWorldReader,
  px: number,
  py: number,
  pz: number,
  maxAccents = 12,
  scanR = 22,
  scanY = 6,
): DetectedTownAccent[] {
  const cap = Number.isFinite(maxAccents) ? Math.floor(maxAccents) : 12;
  const r = Number.isFinite(scanR) ? Math.floor(scanR) : 22;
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

        const seed = hash01(bx, by, bz, id * 53 + 2719);
        const supportId = resolveCourtyardPlacement(
          world,
          bx,
          by,
          bz,
          id,
          seed,
          STANDALONE_PLACE_OUT,
        );
        if (supportId < 0) continue;

        const mx = STANDALONE_PLACE_OUT[0];
        const my = STANDALONE_PLACE_OUT[1];
        const mz = STANDALONE_PLACE_OUT[2];
        const cellKey = `${mx},${my},${mz}`;
        if (usedCell.has(cellKey)) continue;
        usedCell.add(cellKey);

        const cx = mx + 0.5;
        const cy = my + blockTopOffset(supportId);
        const cz = mz + 0.5;
        const ddx = cx - safePx;
        const ddy = cy - safePy;
        const ddz = cz - safePz;
        const distSq = ddx * ddx + ddy * ddy + ddz * ddz;
        const yaw =
          mx !== bx || mz !== bz
            ? Math.atan2(bx - mx, bz - mz)
            : (Math.floor(seed * 8) * Math.PI) / 4;

        cands.push({
          kindIdx: kIdx,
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
    if (a.distSq !== b.distSq) return a.distSq - b.distSq;
    if (a.y !== b.y) return a.y - b.y;
    if (a.x !== b.x) return a.x - b.x;
    return a.z - b.z;
  });

  const out: DetectedTownAccent[] = [];
  for (let i = 0; i < cands.length && out.length < cap; i++) {
    const c = cands[i];
    const kind = TOWN_ACCENT_KINDS[c.kindIdx];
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
 * to `[0, 1]` so dark wrought iron, aged oak, carved limestone, bronze, and parchment stay rich
 * and grounded under ACES Filmic.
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
 * Lofts an architectural chamfered slab/plank/shingle with 8 beveled corner edges and
 * tapered top & bottom bevel rings (zero raw rectangular cubes, >= 144 verts).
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

    // 8 chamfered vertices counter-clockwise around +Y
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
 * Sweeps a faceted cross-section along an arbitrary 3D polyline for wrought-iron scrollwork,
 * arched brackets, brass terrarium ribs, hanging hooks, and filigree arches.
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
      // Pick initial perpendicular axis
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
      // Parallel-transport frame to avoid twist flips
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

/** Sculpted faceted torus ring in XZ plane for forged rings, brass collars & sundial rims. */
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
      pos.push(r * cPhi, minorR * sT * 1.1, r * sPhi);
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
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.22, metallicSpec: 0.36, rimStrength: 0.46 });
  return srgbDecode ? decodeSrgbVertexColors(geo) : clampLinearVertexColors(geo);
}

/** Sculpted glowing lantern flame/ember teardrop (vertex colors in [0, 1] for HDR modulation). */
function buildLanternFlameGeo(radius: number, height: number): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: radius * 0.26, rz: radius * 0.26 },
    { y: height * 0.24, rx: radius, rz: radius },
    { y: height * 0.56, rx: radius * 0.84, rz: radius * 0.84 },
    { y: height * 0.82, rx: radius * 0.42, rz: radius * 0.42 },
    { y: height, rx: radius * 0.08, rz: radius * 0.08 },
  ];
  return buildSculptedLoft(rings, 6, [0.92, 0.84, 0.68], [1.0, 0.96, 0.86], {
    aoStrength: 0.06,
    metallicSpec: 0.10,
    decodeSrgb: false,
  });
}

/**
 * Multi-ring octagonal/circular water surface mesh with centered UVs `(0.5, 0.5)` for radial
 * ripple & caustic GLSL shaders.
 */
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

  // Center vertex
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

/** Gently curled parchment notice sheet with subtle edge curl & front+back thickness (>= 120 verts). */
function buildCurledParchmentGeo(
  w: number,
  h: number,
  curlAmp: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const segX = 4;
  const segY = 7;
  const pos: number[] = [];
  const idx: number[] = [];
  const thick = 0.012;

  const sampleZ = (u: number, v: number): number => {
    const botCurl = Math.pow(Math.max(0, 0.38 - v) / 0.38, 2.0) * curlAmp;
    const edgeWave = Math.sin(u * Math.PI) * 0.008 + Math.sin(v * Math.PI * 1.5 + u * 2.1) * 0.004;
    return botCurl + edgeWave;
  };

  // Front grid
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = (v - 0.5) * h;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * w;
      pos.push(x, y, sampleZ(u, v) + thick * 0.5);
    }
  }
  const backStart = pos.length / 3;
  // Back grid
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = (v - 0.5) * h;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * w;
      pos.push(x, y, sampleZ(u, v) - thick * 0.5);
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

      const ba = backStart + a;
      const bb = backStart + b;
      const bc = backStart + c;
      const bd = backStart + d;
      idx.push(ba, bc, bb, bb, bc, bd);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.16, metallicSpec: 0.06, rimStrength: 0.28 });
  return decodeSrgbVertexColors(geo);
}

/**
 * Arched parabolic falling water cascade ribbon from `(rStart, yStart)` out to `(rEnd, yEnd)`
 * at angle `angleRad`, with UV `v = 0` at spout and `v = 1` at basin splash.
 */
function buildFountainCascadeRibbonGeo(
  angleRad: number,
  rStart: number,
  yStart: number,
  rEnd: number,
  yEnd: number,
  widthTop: number,
  widthBot: number,
  archLift: number,
  segs = 10,
): THREE.BufferGeometry {
  const cols = 3;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const dirX = Math.sin(angleRad);
  const dirZ = Math.cos(angleRad);
  const tanX = Math.cos(angleRad);
  const tanZ = -Math.sin(angleRad);

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const r = lerp(rStart, rEnd, Math.pow(v, 0.82));
    // Parabolic gravity fall with gentle initial spout arch
    const y = lerp(yStart, yEnd, v * v) + Math.sin(v * Math.PI) * archLift * (1 - v * 0.4);
    const halfW = lerp(widthTop, widthBot, v) * 0.5;
    for (let j = 0; j < cols; j++) {
      const u = j / (cols - 1);
      const side = (u - 0.5) * 2;
      const curveOut = (1 - side * side) * 0.022;
      const px = dirX * (r + curveOut) + tanX * side * halfW;
      const pz = dirZ * (r + curveOut) + tanZ * side * halfW;
      pos.push(px, y, pz);
      uv.push(u, v);
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * cols;
    const rowB = (i + 1) * cols;
    for (let j = 0; j < cols - 1; j++) {
      idx.push(rowA + j, rowB + j, rowA + j + 1);
      idx.push(rowA + j + 1, rowB + j, rowB + j + 1);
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

// ============================================================================
// 3. Custom GLSL Shaders (NormalBlending Strictly, Clamped <= 1.8 HDR)
// ============================================================================

const WATER_SURFACE_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 pos = position;
  vec2 p = (uv - 0.5) * 2.0;
  float r = length(p);
  float swell = sin(r * 14.0 - uTime * 3.1 + uPhase) * 0.008 * (1.0 - smoothstep(0.75, 1.0, r));
  pos.y += swell;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const WATER_SURFACE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform vec3 uFoamColor;
uniform float uNightGlow;
uniform float uRippleSpeed;
uniform float uSteamStrength;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);

  float ring1 = 0.5 + 0.5 * sin(r * 19.0 - uTime * uRippleSpeed + uPhase);
  float ring2 = 0.5 + 0.5 * sin(r * 31.0 - uTime * (uRippleSpeed * 1.45) + uPhase * 1.7);
  float causticA = sin(p.x * 11.5 + uTime * 1.55 + uPhase) * cos(p.y * 11.5 - uTime * 1.25);
  float causticB = sin((p.x + p.y) * 9.0 - uTime * 1.85) * cos((p.x - p.y) * 9.0 + uTime * 1.35);
  float caustic = smoothstep(0.28, 0.92, 0.5 + 0.32 * causticA + 0.24 * causticB);

  float radialMix = smoothstep(0.05, 0.96, r);
  vec3 col = mix(uDeepColor, uShallowColor, 0.32 + 0.48 * radialMix + 0.20 * ring1);

  float rippleGlint = pow(ring1 * 0.65 + ring2 * 0.35, 2.4) * (0.36 + 0.28 * caustic);
  col += uFoamColor * rippleGlint * 0.58;
  col += uShallowColor * caustic * 0.28;

  // Splash foam rings at center and outer basin lip
  float centerSplash = smoothstep(0.32, 0.06, r) * (0.55 + 0.45 * ring2);
  float rimFoam = smoothstep(0.84, 0.99, r) * (0.52 + 0.48 * ring1);
  col = mix(col, uFoamColor, clamp(centerSplash * 0.42 + rimFoam * 0.36, 0.0, 0.72));

  // Warm lantern reflection at twilight/night
  vec3 lanternRefl = vec3(1.42, 0.92, 0.38) * uNightGlow * (0.12 + 0.24 * caustic + 0.16 * ring1);
  col += lanternRefl;

  // Optional subtle steam-mist shimmer for blacksmith quench trough
  if (uSteamStrength > 0.01) {
    float mist = 0.5 + 0.5 * sin(p.x * 5.2 + uTime * 1.1 + uPhase) * cos(p.y * 4.8 - uTime * 0.9);
    col += vec3(0.46, 0.54, 0.60) * mist * uSteamStrength * (1.0 - radialMix * 0.5);
  }

  col = min(col, vec3(1.8));
  float alpha = clamp(0.82 + 0.14 * rimFoam + 0.04 * centerSplash, 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

const FOUNTAIN_WATER_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 pos = position;
  float shimmer = sin(uv.y * 14.0 - uTime * 6.5 + uPhase) * 0.008 * sin(uv.y * 3.14159);
  pos.x += normal.x * shimmer;
  pos.z += normal.z * shimmer;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const FOUNTAIN_WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform vec3 uStreamColor;
uniform vec3 uFoamColor;
uniform float uNightGlow;
varying vec2 vUv;
void main() {
  float across = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159);
  float streak1 = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * 6.8 + vUv.x * 9.0 + uPhase);
  float streak2 = 0.5 + 0.5 * cos(vUv.y * 34.0 - uTime * 9.4 - vUv.x * 13.0 + uPhase * 1.3);
  float froth = smoothstep(0.32, 0.92, streak1 * 0.62 + streak2 * 0.38);

  float spoutFade = smoothstep(0.0, 0.09, vUv.y);
  float splashZone = smoothstep(0.76, 0.96, vUv.y);
  float bottomDissolve = 1.0 - smoothstep(0.91, 1.0, vUv.y);

  vec3 col = mix(uStreamColor, uFoamColor, clamp(froth * 0.58 + splashZone * 0.45, 0.0, 1.0));
  col += vec3(1.38, 0.94, 0.42) * uNightGlow * (0.16 + 0.22 * froth);
  col = min(col, vec3(1.8));

  float alpha = across * spoutFade * bottomDissolve * (0.50 + 0.34 * froth + 0.16 * splashZone);
  if (alpha < 0.04) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
}
`;

const TERRARIUM_GLASS_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mvPos.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

const TERRARIUM_GLASS_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform vec3 uGlassTint;
uniform vec3 uRimColor;
uniform float uNightGlow;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vec3 N = normalize(vNormalV);
  vec3 V = normalize(-vViewPos);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.05);

  float facetGlint = pow(clamp(dot(N, normalize(vec3(0.38, 0.72, 0.58))), 0.0, 1.0), 10.0) * 0.48;
  float shimmer = 0.88 + 0.12 * sin(uTime * 1.9 + uPhase + vUv.y * 6.0);
  float botanicalBounce = (0.18 + 0.34 * uNightGlow) * (1.0 - smoothstep(0.15, 0.92, vUv.y));

  vec3 col = uGlassTint * (0.48 + 0.40 * fres)
           + uRimColor * (fres * 0.78 + facetGlint) * shimmer
           + vec3(0.34, 1.38, 0.96) * botanicalBounce * 0.45;
  col = min(col, vec3(1.8));

  float alpha = clamp(0.13 + fres * 0.44 + facetGlint * 0.24, 0.10, 0.64);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 4. Shared Sculpted Landmark Geometry Catalog (Built Once Per View)
// ============================================================================

interface SharedTownAccentGeos {
  // 1. Forge Signpost & Quench Trough
  forgeStatic: THREE.BufferGeometry;
  forgeSignBoard: THREE.BufferGeometry;
  forgeQuenchWater: THREE.BufferGeometry;
  forgeLanternFlame: THREE.BufferGeometry;
  forgeSteamWisp: THREE.BufferGeometry;

  // 2. Alchemist Terrarium & Vial Chimes
  terrariumStatic: THREE.BufferGeometry;
  terrariumGlassDome: THREE.BufferGeometry;
  terrariumBotanicalGlow: THREE.BufferGeometry;
  terrariumVialHookTop: THREE.BufferGeometry;
  terrariumVialGlass: THREE.BufferGeometry;

  // 3. Bounty Board & Cartographer's Sundial
  bountyStatic: THREE.BufferGeometry;
  bountyWaxSeal: THREE.BufferGeometry;
  bountyLanternFlame: THREE.BufferGeometry;

  // 4. Sanctuary Fountain & Twin Lantern Arch
  fountainStatic: THREE.BufferGeometry;
  fountainLowerPool: THREE.BufferGeometry;
  fountainUpperPool: THREE.BufferGeometry;
  fountainCascades: THREE.BufferGeometry;
  fountainLanternCage: THREE.BufferGeometry;
  fountainLanternFlame: THREE.BufferGeometry;
}

// Cozy, grounded medieval-craft palette (sRGB values decoded to linear via Math.pow(c, 2.2))
const COL_STONE_BASE: RGB = [0.48, 0.47, 0.44];
const COL_STONE_RIM: RGB = [0.76, 0.74, 0.68];
const COL_STONE_DARK: RGB = [0.32, 0.32, 0.34];
const COL_TRAVERTINE_BASE: RGB = [0.64, 0.60, 0.52];
const COL_TRAVERTINE_RIM: RGB = [0.88, 0.84, 0.74];
const COL_OAK_BASE: RGB = [0.40, 0.27, 0.17];
const COL_OAK_RIM: RGB = [0.66, 0.48, 0.30];
const COL_OAK_DARK: RGB = [0.28, 0.18, 0.11];
const COL_IRON_BASE: RGB = [0.22, 0.23, 0.26];
const COL_IRON_RIM: RGB = [0.54, 0.58, 0.66];
const COL_BRASS_BASE: RGB = [0.68, 0.53, 0.25];
const COL_BRASS_RIM: RGB = [0.95, 0.82, 0.46];
const COL_BRONZE_BASE: RGB = [0.52, 0.44, 0.26];
const COL_BRONZE_RIM: RGB = [0.80, 0.72, 0.44];
const COL_SLATE_BASE: RGB = [0.28, 0.33, 0.40];
const COL_SLATE_RIM: RGB = [0.54, 0.62, 0.72];
const COL_PARCHMENT_A: RGB = [0.84, 0.77, 0.62];
const COL_PARCHMENT_B: RGB = [0.78, 0.70, 0.54];
const COL_PARCHMENT_RIM: RGB = [0.96, 0.92, 0.80];
const COL_MOSS_BASE: RGB = [0.24, 0.42, 0.24];
const COL_MOSS_RIM: RGB = [0.46, 0.68, 0.40];

function buildMiniAnvilReliefGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Sculpted miniature blacksmith anvil (horizontal along X, proud along +Z)
  // Anvil foot base
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.24, 0.055, 0.042, 0.012, COL_BRONZE_BASE, COL_BRONZE_RIM, {
        metallicSpec: 0.42,
      }),
      0,
      -0.11,
      0,
    ),
  );
  // Tapered anvil waist
  parts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: -0.06, rx: 0.09, rz: 0.024 },
          { y: -0.01, rx: 0.062, rz: 0.020 },
          { y: 0.035, rx: 0.115, rz: 0.028 },
        ],
        8,
        COL_IRON_BASE,
        COL_IRON_RIM,
        { metallicSpec: 0.44 },
      ),
      -0.01,
      0,
      0,
    ),
  );
  // Flat anvil face & heel
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.24, 0.062, 0.048, 0.012, COL_BRONZE_BASE, COL_BRONZE_RIM, {
        metallicSpec: 0.46,
      }),
      -0.02,
      0.03,
      0,
    ),
  );
  // Tapered curved bick horn pointing +X
  parts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 0, rx: 0.034, rz: 0.026 },
          { y: 0.06, rx: 0.026, rz: 0.020 },
          { y: 0.125, rx: 0.010, rz: 0.010 },
        ],
        6,
        COL_BRONZE_BASE,
        COL_BRONZE_RIM,
        { metallicSpec: 0.48 },
      ),
      0.095,
      0.064,
      0,
      0,
      0,
      -Math.PI * 0.5,
    ),
  );
  // Crossed miniature forge tongs behind anvil
  for (const sgn of [-1, 1] as const) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.026, 0.30, 0.018, 0.006, COL_IRON_BASE, COL_IRON_RIM, {
          metallicSpec: 0.38,
        }),
        0,
        -0.14,
        -0.010,
        0,
        0,
        sgn * 0.52,
      ),
    );
  }
  return mergeSculptedGeos(parts);
}

function buildForgeSignpostGeos(): {
  forgeStatic: THREE.BufferGeometry;
  forgeSignBoard: THREE.BufferGeometry;
  forgeQuenchWater: THREE.BufferGeometry;
  forgeLanternFlame: THREE.BufferGeometry;
  forgeSteamWisp: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];

  // 1. Grounded dressed-stone & cobblestone curb plinth (strictly minY = 0.0)
  staticParts.push(
    clampGeoMinY(
      transformGeo(
        buildChamferedBeamGeo(1.48, 0.12, 0.92, 0.06, COL_STONE_BASE, COL_STONE_RIM, {
          aoStrength: 0.34,
        }),
        -0.05,
        0,
        0,
      ),
      0,
    ),
  );
  // Cobblestone corner trim curb blocks
  for (const cx of [-0.64, -0.18, 0.32, 0.62]) {
    for (const cz of [-0.36, 0.36]) {
      staticParts.push(
        clampGeoMinY(
          transformGeo(
            buildChamferedBeamGeo(0.24, 0.06, 0.14, 0.025, COL_STONE_DARK, COL_STONE_RIM),
            cx,
            0.09,
            cz,
          ),
          0,
        ),
      );
    }
  }

  // 2. Octagonal carved stone quench trough (x = -0.36, open rim at y = 0.72..0.81m showing cooling water)
  const troughX = -0.36;
  staticParts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 0.10, rx: 0.38, rz: 0.32 },
          { y: 0.22, rx: 0.37, rz: 0.31 },
          { y: 0.58, rx: 0.41, rz: 0.34 },
          { y: 0.70, rx: 0.43, rz: 0.36 },
        ],
        8,
        COL_STONE_BASE,
        COL_STONE_RIM,
        { aoStrength: 0.34, metallicSpec: 0.14 },
      ),
      troughX,
      0,
      0,
    ),
  );
  // Open carved stone basin wall rim framing the shimmering cooling water surface
  staticParts.push(
    transformGeo(
      buildFacetedRingGeo(0.40, 0.064, 6, 8, COL_STONE_BASE, COL_STONE_RIM),
      troughX,
      0.755,
      0,
      0,
      Math.PI / 8,
      0,
      1.06,
      1.05,
      0.90,
    ),
  );
  // Twin forged iron binding hoops wrapping cleanly outside the flared stone trough walls
  for (const [hy, rHoop] of [
    [0.34, 0.425],
    [0.56, 0.448],
  ] as const) {
    staticParts.push(
      transformGeo(
        buildFacetedRingGeo(rHoop, 0.021, 6, 8, COL_IRON_BASE, COL_IRON_RIM),
        troughX,
        hy,
        0,
        0,
        Math.PI / 8,
        0,
        1.02,
        1.0,
        0.86,
      ),
    );
  }
  // Resting forged-iron quenching tongs leaning across the open stone trough rim into the water
  staticParts.push(
    transformGeo(
      buildCurvedTubeGeo(
        [
          [-0.06, 0.82, 0.24],
          [-0.22, 0.84, 0.10],
          [-0.36, 0.79, -0.05],
          [-0.46, 0.72, -0.14],
        ],
        [0.014, 0.016, 0.014, 0.012],
        6,
        COL_IRON_BASE,
        COL_IRON_RIM,
      ),
      0,
      0,
      0,
    ),
  );

  // 3. Chamfered dark-oak signpost (x = +0.26, y = 0.0..2.75m)
  const postX = 0.26;
  // Stone socket foot collar
  staticParts.push(
    clampGeoMinY(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0.0, rx: 0.24, rz: 0.24 },
            { y: 0.14, rx: 0.22, rz: 0.22 },
            { y: 0.30, rx: 0.17, rz: 0.17 },
            { y: 0.36, rx: 0.14, rz: 0.14 },
          ],
          8,
          COL_STONE_BASE,
          COL_STONE_RIM,
          { aoStrength: 0.34 },
        ),
        postX,
        0,
        0,
      ),
      0,
    ),
  );
  // Chamfered dark-oak main post
  staticParts.push(
    transformGeo(
      buildChamferedBeamGeo(0.20, 2.28, 0.20, 0.036, COL_OAK_BASE, COL_OAK_RIM, {
        aoStrength: 0.28,
        metallicSpec: 0.10,
      }),
      postX,
      0.28,
      0,
    ),
  );
  // Diagonal timber knee-brace strut supporting the sign side (anchors inside post -> up-left to bracket arm)
  staticParts.push(
    transformGeo(
      buildChamferedBeamGeo(0.08, 0.48, 0.08, 0.016, COL_OAK_DARK, COL_OAK_RIM),
      postX - 0.04,
      1.92,
      0,
      0,
      0,
      0.62,
    ),
  );
  // 3 riveted forged-iron post straps
  for (const sy of [0.68, 1.38, 2.16]) {
    staticParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: sy - 0.04, rx: 0.125, rz: 0.125 },
            { y: sy, rx: 0.132, rz: 0.132 },
            { y: sy + 0.04, rx: 0.125, rz: 0.125 },
          ],
          8,
          COL_IRON_BASE,
          COL_IRON_RIM,
          { metallicSpec: 0.38 },
        ),
        postX,
        0,
        0,
      ),
    );
  }
  // Ornate wrought-iron finial cap crowning the signpost (maxY = 2.75m)
  staticParts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 2.52, rx: 0.15, rz: 0.15 },
          { y: 2.58, rx: 0.12, rz: 0.12 },
          { y: 2.65, rx: 0.06, rz: 0.06 },
          { y: 2.75, rx: 0.012, rz: 0.012 },
        ],
        8,
        COL_IRON_BASE,
        COL_IRON_RIM,
        { metallicSpec: 0.42 },
      ),
      postX,
      0,
      0,
    ),
  );

  // 4. Sweeping curved wrought-iron scroll bracket arm (from postX out to -0.64)
  staticParts.push(
    buildCurvedTubeGeo(
      [
        [postX + 0.02, 2.40, 0],
        [postX - 0.14, 2.44, 0],
        [postX - 0.38, 2.42, 0],
        [postX - 0.66, 2.40, 0],
        [postX - 0.84, 2.43, 0],
        [postX - 0.90, 2.50, 0],
        [postX - 0.85, 2.56, 0],
      ],
      [0.028, 0.026, 0.024, 0.022, 0.018, 0.014, 0.010],
      6,
      COL_IRON_BASE,
      COL_IRON_RIM,
    ),
  );
  // Lower scrolled volute brace under bracket arm
  staticParts.push(
    buildCurvedTubeGeo(
      [
        [postX - 0.04, 2.04, 0],
        [postX - 0.16, 2.18, 0],
        [postX - 0.34, 2.34, 0],
        [postX - 0.50, 2.40, 0],
      ],
      [0.022, 0.020, 0.018, 0.016],
      6,
      COL_IRON_BASE,
      COL_IRON_RIM,
    ),
  );
  // Decorative inner wrought-iron S-scroll flourish
  staticParts.push(
    buildCurvedTubeGeo(
      [
        [postX - 0.10, 2.16, 0],
        [postX - 0.24, 2.16, 0],
        [postX - 0.30, 2.24, 0],
        [postX - 0.22, 2.30, 0],
        [postX - 0.14, 2.26, 0],
      ],
      [0.014, 0.014, 0.013, 0.012, 0.010],
      6,
      COL_IRON_BASE,
      COL_IRON_RIM,
    ),
  );

  // 5. Opposite-side blacksmith corner lantern bracket & iron cage (x = +0.58, y = 2.00..2.38m)
  const lanX = 0.58;
  staticParts.push(
    buildCurvedTubeGeo(
      [
        [postX + 0.06, 2.30, 0],
        [postX + 0.20, 2.40, 0],
        [lanX, 2.40, 0],
        [lanX, 2.32, 0],
      ],
      [0.020, 0.018, 0.016, 0.013],
      6,
      COL_IRON_BASE,
      COL_IRON_RIM,
    ),
  );
  // Lantern roof hood & bottom cup
  staticParts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 2.22, rx: 0.135, rz: 0.135 },
          { y: 2.28, rx: 0.085, rz: 0.085 },
          { y: 2.34, rx: 0.024, rz: 0.024 },
        ],
        6,
        COL_IRON_BASE,
        COL_IRON_RIM,
        { metallicSpec: 0.40 },
      ),
      lanX,
      0,
      0,
    ),
  );
  staticParts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 1.98, rx: 0.022, rz: 0.022 },
          { y: 2.04, rx: 0.095, rz: 0.095 },
          { y: 2.08, rx: 0.105, rz: 0.105 },
        ],
        6,
        COL_IRON_BASE,
        COL_IRON_RIM,
        { metallicSpec: 0.40 },
      ),
      lanX,
      0,
      0,
    ),
  );
  // 4 slender forged-iron lantern cage struts
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    staticParts.push(
      buildCurvedTubeGeo(
        [
          [lanX + Math.cos(a) * 0.088, 2.07, Math.sin(a) * 0.088],
          [lanX + Math.cos(a) * 0.105, 2.23, Math.sin(a) * 0.105],
        ],
        [0.011, 0.011],
        5,
        COL_IRON_BASE,
        COL_IRON_RIM,
      ),
    );
  }

  // 6. Pendulum-swaying sculpted oak & forged-iron anvil crest sign (local origin at pivot y = 2.38m)
  const signParts: THREE.BufferGeometry[] = [];
  // Twin forged iron hanging rings
  for (const rx of [-0.21, 0.21]) {
    signParts.push(
      transformGeo(
        buildFacetedRingGeo(0.042, 0.012, 6, 8, COL_IRON_BASE, COL_IRON_RIM),
        rx,
        -0.02,
        0,
        Math.PI * 0.5,
        0,
        0,
      ),
    );
  }
  // Top forged-iron hanger rail
  signParts.push(
    transformGeo(
      buildChamferedBeamGeo(0.74, 0.044, 0.064, 0.012, COL_IRON_BASE, COL_IRON_RIM, {
        metallicSpec: 0.40,
      }),
      0,
      -0.09,
      0,
    ),
  );
  // Beveled dark-oak heraldic shield sign board (tapered bottom crest)
  signParts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: -0.66, rx: 0.04, rz: 0.026 },
          { y: -0.58, rx: 0.26, rz: 0.032 },
          { y: -0.44, rx: 0.34, rz: 0.034 },
          { y: -0.10, rx: 0.35, rz: 0.034 },
          { y: -0.08, rx: 0.32, rz: 0.028 },
        ],
        8,
        COL_OAK_BASE,
        COL_OAK_RIM,
        { aoStrength: 0.24, metallicSpec: 0.12 },
      ),
      0,
      0,
      0,
    ),
  );
  // Forged iron edge frame rails left/right & bottom brass crest boss
  for (const sx of [-0.34, 0.34]) {
    signParts.push(
      transformGeo(
        buildChamferedBeamGeo(0.036, 0.44, 0.072, 0.010, COL_IRON_BASE, COL_IRON_RIM, {
          metallicSpec: 0.40,
        }),
        sx,
        -0.52,
        0,
      ),
    );
  }
  // Raised 3D miniature blacksmith anvil & crossed-tongs relief emblem on BOTH faces (+Z and -Z)
  signParts.push(transformGeo(buildMiniAnvilReliefGeo(), 0, -0.35, 0.034));
  signParts.push(transformGeo(buildMiniAnvilReliefGeo(), 0, -0.35, -0.034, 0, Math.PI, 0));

  const forgeQuenchWater = transformGeo(
    buildWaterSurfaceDiscGeo(0.37, 0.31, 0.745, 3, 12),
    troughX,
    0,
    0,
  );
  const forgeLanternFlame = transformGeo(buildLanternFlameGeo(0.056, 0.135), lanX, 2.08, 0);
  const forgeSteamWisp = buildSculptedLoft(
    [
      { y: 0.0, rx: 0.016, rz: 0.016 },
      { y: 0.10, rx: 0.042, rz: 0.034, xOff: 0.018 },
      { y: 0.22, rx: 0.052, rz: 0.040, xOff: -0.014 },
      { y: 0.34, rx: 0.022, rz: 0.018, xOff: 0.016 },
      { y: 0.42, rx: 0.006, rz: 0.006, xOff: 0.004 },
    ],
    6,
    [0.82, 0.88, 0.94],
    [0.95, 0.98, 1.0],
    { aoStrength: 0.06, decodeSrgb: false },
  );

  return {
    forgeStatic: mergeSculptedGeos(staticParts),
    forgeSignBoard: mergeSculptedGeos(signParts),
    forgeQuenchWater,
    forgeLanternFlame,
    forgeSteamWisp,
  };
}

function buildAlchemistTerrariumGeos(): {
  terrariumStatic: THREE.BufferGeometry;
  terrariumGlassDome: THREE.BufferGeometry;
  terrariumBotanicalGlow: THREE.BufferGeometry;
  terrariumVialHookTop: THREE.BufferGeometry;
  terrariumVialGlass: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];

  // 1. Grounded stepped octagonal carved-stone & brass pedestal (strictly minY = 0.0)
  staticParts.push(
    clampGeoMinY(
      buildSculptedLoft(
        [
          { y: 0.0, rx: 0.56, rz: 0.56 },
          { y: 0.10, rx: 0.54, rz: 0.54 },
          { y: 0.16, rx: 0.46, rz: 0.46 },
          { y: 0.28, rx: 0.42, rz: 0.42 },
          { y: 0.40, rx: 0.30, rz: 0.30 },
          { y: 0.72, rx: 0.26, rz: 0.26 },
          { y: 0.84, rx: 0.34, rz: 0.34 },
          { y: 0.94, rx: 0.44, rz: 0.44 },
          { y: 1.04, rx: 0.48, rz: 0.48 },
          { y: 1.08, rx: 0.44, rz: 0.44 },
        ],
        8,
        COL_STONE_BASE,
        COL_STONE_RIM,
        { aoStrength: 0.34, metallicSpec: 0.16 },
      ),
      0,
    ),
  );
  // Antique-brass pedestal moldings & herb-chalice rim
  for (const [ry, rMaj, rMin] of [
    [0.32, 0.425, 0.028],
    [0.78, 0.315, 0.026],
    [1.06, 0.475, 0.032],
  ] as const) {
    staticParts.push(
      transformGeo(
        buildFacetedRingGeo(rMaj, rMin, 6, 8, COL_BRASS_BASE, COL_BRASS_RIM),
        0,
        ry,
        0,
        0,
        Math.PI / 8,
        0,
      ),
    );
  }
  // Mossy soil mound inside herb chalice
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 1.04, rx: 0.40, rz: 0.40 },
        { y: 1.12, rx: 0.34, rz: 0.34 },
        { y: 1.18, rx: 0.18, rz: 0.18 },
      ],
      8,
      COL_MOSS_BASE,
      COL_MOSS_RIM,
      { aoStrength: 0.30, metallicSpec: 0.06 },
    ),
  );

  // 2. 8 curved antique-brass ribs framing the faceted botanical terrarium dome (y = 1.06..2.08m)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    staticParts.push(
      buildCurvedTubeGeo(
        [
          [ca * 0.44, 1.06, sa * 0.44],
          [ca * 0.50, 1.32, sa * 0.50],
          [ca * 0.48, 1.62, sa * 0.48],
          [ca * 0.38, 1.88, sa * 0.38],
          [ca * 0.24, 2.06, sa * 0.24],
        ],
        [0.018, 0.017, 0.016, 0.015, 0.016],
        5,
        COL_BRASS_BASE,
        COL_BRASS_RIM,
      ),
    );
  }
  // Mid-height filigree brass waist ring & upper crown collar
  staticParts.push(
    transformGeo(
      buildFacetedRingGeo(0.49, 0.015, 6, 8, COL_BRASS_BASE, COL_BRASS_RIM),
      0,
      1.48,
      0,
      0,
      Math.PI / 8,
      0,
    ),
  );
  // Tiered fluted brass cupola & pointed finial spire (maxY = 2.60m)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 2.04, rx: 0.27, rz: 0.27, fluteAmp: 0.05 },
        { y: 2.12, rx: 0.24, rz: 0.24, fluteAmp: 0.06 },
        { y: 2.24, rx: 0.16, rz: 0.16, fluteAmp: 0.06 },
        { y: 2.34, rx: 0.075, rz: 0.075 },
        { y: 2.40, rx: 0.095, rz: 0.095 },
        { y: 2.48, rx: 0.038, rz: 0.038 },
        { y: 2.60, rx: 0.008, rz: 0.008 },
      ],
      8,
      8,
      COL_BRASS_BASE,
      COL_BRASS_RIM,
      { metallicSpec: 0.42 },
    ),
  );

  // 4 graceful curved brass branch-hooks for suspended potion-vial wind chimes (at 90 deg intervals)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    staticParts.push(
      buildCurvedTubeGeo(
        [
          [ca * 0.24, 2.08, sa * 0.24],
          [ca * 0.44, 2.16, sa * 0.44],
          [ca * 0.60, 2.12, sa * 0.60],
          [ca * 0.64, 2.04, sa * 0.64],
        ],
        [0.016, 0.014, 0.012, 0.010],
        5,
        COL_BRASS_BASE,
        COL_BRASS_RIM,
      ),
    );
  }

  // 3. Sculpted botanical fern stems & mushroom stalks (opaque verdant-moss stems)
  for (let f = 0; f < 5; f++) {
    const a = (f / 5) * TAU + 0.35;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    staticParts.push(
      buildCurvedTubeGeo(
        [
          [ca * 0.06, 1.14, sa * 0.06],
          [ca * 0.18, 1.38, sa * 0.18],
          [ca * 0.31, 1.58, sa * 0.31],
          [ca * 0.36, 1.50, sa * 0.36],
        ],
        [0.018, 0.015, 0.011, 0.005],
        5,
        COL_MOSS_BASE,
        COL_MOSS_RIM,
      ),
    );
  }

  // 4. Luminous bioluminescent interior (glowing fern fronds, mushroom caps & alchemical crystals)
  // Built with linear vertex colors strictly in [0, 1] so the HDR slot material cleanly drives dusk glow!
  const glowParts: THREE.BufferGeometry[] = [];
  // 3 central faceted alchemical crystals
  const crystalSpecs: readonly [number, number, number, number, number, number, number][] = [
    [0.0, 1.14, 0.0, 0.072, 0.62, 0.05, 0.04],
    [0.11, 1.12, -0.06, 0.054, 0.44, 0.24, -0.18],
    [-0.09, 1.12, 0.09, 0.048, 0.38, -0.22, 0.20],
  ];
  for (const [cx, cy, cz, rad, h, rx, rz] of crystalSpecs) {
    glowParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0, rx: rad * 0.85, rz: rad * 0.85 },
            { y: h * 0.72, rx: rad, rz: rad },
            { y: h, rx: 0.006, rz: 0.006 },
          ],
          6,
          [0.36, 0.92, 0.86],
          [0.78, 1.0, 0.98],
          { aoStrength: 0.10, metallicSpec: 0.28, decodeSrgb: false },
        ),
        cx,
        cy,
        cz,
        rx,
        0,
        rz,
      ),
    );
  }
  // 5 luminous bioluminescent fern fronds
  for (let f = 0; f < 5; f++) {
    const a = (f / 5) * TAU + 0.35;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    glowParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0, rx: 0.016, rz: 0.012 },
            { y: 0.14, rx: 0.078, rz: 0.016 },
            { y: 0.28, rx: 0.062, rz: 0.014, zOff: 0.04 },
            { y: 0.38, rx: 0.012, rz: 0.008, zOff: 0.09 },
          ],
          6,
          [0.30, 0.88, 0.56],
          [0.64, 1.0, 0.84],
          { aoStrength: 0.08, decodeSrgb: false },
        ),
        ca * 0.14,
        1.26,
        sa * 0.14,
        0.55,
        Math.atan2(ca, sa),
        0,
      ),
    );
  }
  // 4 tiny glowing mushroom caps nestled around the moss bed
  for (let m = 0; m < 4; m++) {
    const a = (m / 4) * TAU + 0.82;
    const mx = Math.cos(a) * 0.24;
    const mz = Math.sin(a) * 0.24;
    const mh = 0.16 + (m & 1) * 0.06;
    glowParts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0, rx: 0.014, rz: 0.014 },
            { y: mh * 0.72, rx: 0.012, rz: 0.012 },
            { y: mh * 0.78, rx: 0.058, rz: 0.058 },
            { y: mh * 0.94, rx: 0.042, rz: 0.042 },
            { y: mh, rx: 0.010, rz: 0.010 },
          ],
          6,
          [0.88, 0.74, 0.34],
          [1.0, 0.92, 0.62],
          { aoStrength: 0.10, decodeSrgb: false },
        ),
        mx,
        1.12,
        mz,
      ),
    );
  }

  // 5. Translucent faceted botanical glass dome (8-sided curved envelope with UV for Fresnel shader)
  const glassDome = buildTerrariumGlassDomeGeo();

  // 6. Articulated potion-vial wind chime geometry (pivot at hook tip y = 0, hangs down to -0.34m)
  const hookParts: THREE.BufferGeometry[] = [];
  // Fine brass suspension chain wire
  hookParts.push(
    buildCurvedTubeGeo(
      [
        [0, 0, 0],
        [0, -0.14, 0],
      ],
      [0.007, 0.007],
      5,
      COL_BRASS_BASE,
      COL_BRASS_RIM,
    ),
  );
  // Cork stopper & brass collar cap
  hookParts.push(
    buildSculptedLoft(
      [
        { y: -0.18, rx: 0.026, rz: 0.026 },
        { y: -0.15, rx: 0.030, rz: 0.030 },
        { y: -0.125, rx: 0.022, rz: 0.022 },
      ],
      6,
      COL_OAK_BASE,
      COL_BRASS_RIM,
    ),
  );
  // Glowing faceted glass potion ampoule bulb (y = -0.33..-0.17)
  const vialGlass = buildSculptedLoft(
    [
      { y: -0.34, rx: 0.012, rz: 0.012 },
      { y: -0.30, rx: 0.054, rz: 0.054 },
      { y: -0.24, rx: 0.062, rz: 0.062 },
      { y: -0.19, rx: 0.034, rz: 0.034 },
      { y: -0.165, rx: 0.024, rz: 0.024 },
    ],
    6,
    [0.86, 0.88, 0.90],
    [1.0, 1.0, 1.0],
    { aoStrength: 0.08, metallicSpec: 0.24, decodeSrgb: false },
  );

  return {
    terrariumStatic: mergeSculptedGeos(staticParts),
    terrariumGlassDome: glassDome,
    terrariumBotanicalGlow: mergeSculptedGeos(glowParts),
    terrariumVialHookTop: mergeSculptedGeos(hookParts),
    terrariumVialGlass: vialGlass,
  };
}

function buildTerrariumGlassDomeGeo(): THREE.BufferGeometry {
  const rings: readonly [number, number][] = [
    [1.07, 0.425],
    [1.32, 0.482],
    [1.62, 0.464],
    [1.88, 0.366],
    [2.05, 0.228],
  ];
  const sides = 8;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const [y, rad] = rings[r];
    const v = r / (rings.length - 1);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + Math.PI / sides;
      pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
      uv.push(s / sides, v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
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

function buildBountyBoardGeos(): {
  bountyStatic: THREE.BufferGeometry;
  bountyWaxSeal: THREE.BufferGeometry;
  bountyLanternFlame: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];
  const boardX = -0.22;

  // 1. Twin stone foot-collars (strictly minY = 0.0) & chamfered dark-oak posts
  for (const px of [boardX - 0.58, boardX + 0.58]) {
    parts.push(
      clampGeoMinY(
        transformGeo(
          buildSculptedLoft(
            [
              { y: 0.0, rx: 0.20, rz: 0.20 },
              { y: 0.14, rx: 0.18, rz: 0.18 },
              { y: 0.30, rx: 0.14, rz: 0.14 },
              { y: 0.34, rx: 0.12, rz: 0.12 },
            ],
            8,
            COL_STONE_BASE,
            COL_STONE_RIM,
            { aoStrength: 0.34 },
          ),
          px,
          0,
          0,
        ),
        0,
      ),
    );
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.16, 1.88, 0.16, 0.030, COL_OAK_BASE, COL_OAK_RIM, {
          aoStrength: 0.28,
        }),
        px,
        0.28,
        0,
      ),
    );
    // Forged iron strap cuff on each post
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0.72, rx: 0.10, rz: 0.10 },
            { y: 0.78, rx: 0.105, rz: 0.105 },
          ],
          8,
          COL_IRON_BASE,
          COL_IRON_RIM,
        ),
        px,
        0,
        0,
      ),
    );
  }

  // Lower horizontal sill beam & twin diagonal knee braces
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(1.18, 0.10, 0.12, 0.022, COL_OAK_DARK, COL_OAK_RIM),
      boardX,
      0.66,
      0,
    ),
  );
  for (const sgn of [-1, 1] as const) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.075, 0.42, 0.075, 0.014, COL_OAK_DARK, COL_OAK_RIM),
        boardX + sgn * 0.44,
        0.34,
        0,
        0,
        0,
        sgn * 0.65,
      ),
    );
  }

  // 2. Beveled dark-timber backing board & heavy timber frame rails (y = 0.84..1.98m)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(1.16, 1.08, 0.10, 0.022, COL_OAK_DARK, COL_OAK_RIM, {
        aoStrength: 0.24,
      }),
      boardX,
      0.86,
      0,
    ),
  );
  // Top & bottom timber frame beams
  for (const fy of [0.82, 1.90]) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(1.30, 0.11, 0.16, 0.024, COL_OAK_BASE, COL_OAK_RIM),
        boardX,
        fy,
        0,
      ),
    );
  }

  // 3. Pitched sculpted overlapping slate-shingle gable canopy (y = 1.98..2.55m)
  for (const side of [-1, 1] as const) {
    const slopeTilt = side * 0.56;
    // 3 overlapping stepped slate-shingle courses per roof slope
    for (let course = 0; course < 3; course++) {
      const f = course / 2;
      const cz = side * lerp(0.42, 0.15, f);
      const cy = lerp(2.06, 2.38, f);
      parts.push(
        transformGeo(
          buildChamferedBeamGeo(1.52, 0.056, 0.26, 0.016, COL_SLATE_BASE, COL_SLATE_RIM, {
            aoStrength: 0.24,
            metallicSpec: 0.20,
          }),
          boardX,
          cy,
          cz,
          slopeTilt,
          0,
          0,
        ),
      );
    }
    // Exposed oak eaves fascia trim
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(1.54, 0.068, 0.072, 0.016, COL_OAK_BASE, COL_OAK_RIM),
        boardX,
        1.99,
        side * 0.50,
      ),
    );
  }
  // Carved oak & slate ridge cap beam + twin gable finials (maxY = 2.55m)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(1.56, 0.10, 0.14, 0.032, COL_SLATE_BASE, COL_SLATE_RIM),
      boardX,
      2.41,
      0,
    ),
  );
  for (const gx of [boardX - 0.72, boardX + 0.72]) {
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 2.46, rx: 0.052, rz: 0.052 },
            { y: 2.51, rx: 0.034, rz: 0.034 },
            { y: 2.55, rx: 0.010, rz: 0.010 },
          ],
          6,
          COL_BRASS_BASE,
          COL_BRASS_RIM,
          { metallicSpec: 0.42 },
        ),
        gx,
        0,
        0,
      ),
    );
  }

  // 4. Tiny warm dusk-reactive brass eaves lantern off left gable (x = -0.96, y = 1.72..2.04m)
  const eavesLanX = boardX - 0.74;
  parts.push(
    buildCurvedTubeGeo(
      [
        [boardX - 0.58, 2.02, 0.18],
        [eavesLanX, 2.04, 0.18],
        [eavesLanX, 1.98, 0.18],
      ],
      [0.016, 0.014, 0.011],
      5,
      COL_IRON_BASE,
      COL_IRON_RIM,
    ),
  );
  parts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 1.90, rx: 0.105, rz: 0.105 },
          { y: 1.96, rx: 0.062, rz: 0.062 },
          { y: 2.00, rx: 0.018, rz: 0.018 },
        ],
        6,
        COL_BRASS_BASE,
        COL_BRASS_RIM,
        { metallicSpec: 0.42 },
      ),
      eavesLanX,
      0,
      0.18,
    ),
  );
  parts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 1.70, rx: 0.018, rz: 0.018 },
          { y: 1.75, rx: 0.082, rz: 0.082 },
          { y: 1.78, rx: 0.086, rz: 0.086 },
        ],
        6,
        COL_BRASS_BASE,
        COL_BRASS_RIM,
        { metallicSpec: 0.42 },
      ),
      eavesLanX,
      0,
      0.18,
    ),
  );

  // 5. 5 sculpted gently curled parchment notices pinned with brass tacks (+Z front face)
  // Plus 2 travel notices on the rear face so 360 views feel rich and handmade.
  const scrollSpecs: readonly [number, number, number, number, number, number, number, boolean][] = [
    // [xOff, yCenter, zPos, w, h, rotZ, curlAmp, isAltTone]
    [boardX - 0.34, 1.62, 0.064, 0.28, 0.34, 0.07, 0.038, false],
    [boardX + 0.02, 1.48, 0.072, 0.34, 0.44, -0.03, 0.048, false], // Royal central bounty notice
    [boardX + 0.36, 1.60, 0.064, 0.26, 0.32, -0.09, 0.035, true],
    [boardX - 0.30, 1.16, 0.066, 0.30, 0.28, -0.06, 0.032, true],
    [boardX + 0.34, 1.18, 0.066, 0.28, 0.30, 0.08, 0.040, false],
  ];
  for (const [sx, sy, sz, sw, sh, rz, curl, alt] of scrollSpecs) {
    parts.push(
      transformGeo(
        buildCurledParchmentGeo(sw, sh, curl, alt ? COL_PARCHMENT_B : COL_PARCHMENT_A, COL_PARCHMENT_RIM),
        sx,
        sy,
        sz,
        0,
        0,
        rz,
      ),
    );
    // Brass tack pin head near top of each scroll
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0, rx: 0.020, rz: 0.020 },
            { y: 0.016, rx: 0.014, rz: 0.014 },
          ],
          6,
          COL_BRASS_BASE,
          COL_BRASS_RIM,
          { metallicSpec: 0.48 },
        ),
        sx,
        sy + sh * 0.40,
        sz + 0.008,
        Math.PI * 0.5,
        0,
        0,
      ),
    );
  }
  // Back-side parchment notices
  for (const [sx, sy, rz] of [
    [boardX - 0.20, 1.48, 0.06],
    [boardX + 0.24, 1.38, -0.08],
  ] as const) {
    parts.push(
      transformGeo(
        buildCurledParchmentGeo(0.28, 0.34, 0.034, COL_PARCHMENT_B, COL_PARCHMENT_RIM),
        sx,
        sy,
        -0.064,
        0,
        Math.PI,
        rz,
      ),
    );
  }

  // 6. Flanking carved stone cartographer's sundial (x = +0.76, strictly minY = 0.0)
  const sunX = 0.76;
  const sunZ = 0.08;
  // Grounded octagonal travertine stepped base + fluted column + capital
  parts.push(
    clampGeoMinY(
      transformGeo(
        buildFlutedLoftGeo(
          [
            { y: 0.0, rx: 0.34, rz: 0.34 },
            { y: 0.12, rx: 0.32, rz: 0.32 },
            { y: 0.20, rx: 0.24, rz: 0.24 },
            { y: 0.32, rx: 0.16, rz: 0.16, fluteAmp: 0.08 },
            { y: 0.78, rx: 0.15, rz: 0.15, fluteAmp: 0.08 },
            { y: 0.88, rx: 0.24, rz: 0.24 },
            { y: 0.98, rx: 0.30, rz: 0.30 },
          ],
          16,
          8,
          COL_TRAVERTINE_BASE,
          COL_TRAVERTINE_RIM,
          { aoStrength: 0.30, metallicSpec: 0.14 },
        ),
        sunX,
        0,
        sunZ,
      ),
      0,
    ),
  );
  // Chamfered engraved antique-bronze sundial plate & cardinal ring
  parts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 0.98, rx: 0.27, rz: 0.27 },
          { y: 1.02, rx: 0.26, rz: 0.26 },
        ],
        12,
        COL_BRONZE_BASE,
        COL_BRONZE_RIM,
        { metallicSpec: 0.42 },
      ),
      sunX,
      0,
      sunZ,
    ),
  );
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.24, 0.018, 6, 12, COL_BRASS_BASE, COL_BRASS_RIM),
      sunX,
      1.025,
      sunZ,
    ),
  );
  // 4 sculpted cardinal point nib markers
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0, rx: 0.022, rz: 0.022 },
            { y: 0.042, rx: 0.006, rz: 0.006 },
          ],
          6,
          COL_BRASS_BASE,
          COL_BRASS_RIM,
        ),
        sunX + Math.sin(a) * 0.25,
        1.03,
        sunZ + Math.cos(a) * 0.25,
        Math.cos(a) * 1.4,
        0,
        -Math.sin(a) * 1.4,
      ),
    );
  }
  // Sculpted angled triangular bronze gnomon fin
  parts.push(
    transformGeo(
      buildSculptedLoft(
        [
          { y: 1.02, rx: 0.016, rz: 0.16, zOff: 0.0 },
          { y: 1.12, rx: 0.014, rz: 0.10, zOff: -0.05 },
          { y: 1.24, rx: 0.010, rz: 0.032, zOff: -0.11 },
          { y: 1.28, rx: 0.006, rz: 0.008, zOff: -0.13 },
        ],
        6,
        COL_BRASS_BASE,
        COL_BRASS_RIM,
        { metallicSpec: 0.48 },
      ),
      sunX,
      0,
      sunZ,
    ),
  );

  // Raised glowing amber-gold wax bounty seal on the central royal notice (y = 1.35, z = +0.094)
  const sealGeo = transformGeo(
    buildSculptedLoft(
      [
        { y: 0.0, rx: 0.068, rz: 0.068 },
        { y: 0.018, rx: 0.064, rz: 0.064 },
        { y: 0.028, rx: 0.048, rz: 0.048 },
      ],
      8,
      [0.94, 0.72, 0.28],
      [1.0, 0.90, 0.56],
      { aoStrength: 0.08, metallicSpec: 0.26, decodeSrgb: false },
    ),
    boardX + 0.02,
    1.34,
    0.082,
    Math.PI * 0.5,
    0,
    0,
  );

  const eavesFlame = transformGeo(buildLanternFlameGeo(0.046, 0.11), eavesLanX, 1.78, 0.18);

  return {
    bountyStatic: mergeSculptedGeos(parts),
    bountyWaxSeal: sealGeo,
    bountyLanternFlame: eavesFlame,
  };
}

function buildSanctuaryFountainGeos(): {
  fountainStatic: THREE.BufferGeometry;
  fountainLowerPool: THREE.BufferGeometry;
  fountainUpperPool: THREE.BufferGeometry;
  fountainCascades: THREE.BufferGeometry;
  fountainLanternCage: THREE.BufferGeometry;
  fountainLanternFlame: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Wide grounded stepped octagonal stone fountain base & outer curb (r ~ 1.05m, minY = 0.0)
  // Solid octagonal masonry plinth floor
  parts.push(
    clampGeoMinY(
      buildSculptedLoft(
        [
          { y: 0.0, rx: 1.12, rz: 1.12 },
          { y: 0.12, rx: 1.10, rz: 1.10 },
          { y: 0.18, rx: 0.98, rz: 0.98 },
        ],
        8,
        COL_STONE_BASE,
        COL_STONE_RIM,
        { aoStrength: 0.34 },
      ),
      0,
    ),
  );
  // 8 beveled octagonal curb wall segments enclosing the deep lower pool
  const wallR = 0.96;
  const segLen = 0.80;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const wx = Math.sin(a) * wallR;
    const wz = Math.cos(a) * wallR;
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(segLen, 0.38, 0.18, 0.028, COL_STONE_BASE, COL_STONE_RIM, {
          aoStrength: 0.28,
        }),
        wx,
        0.12,
        wz,
        0,
        a,
        0,
      ),
    );
    // Overhanging beveled coping cap on each curb wall
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(segLen + 0.06, 0.085, 0.24, 0.022, COL_TRAVERTINE_BASE, COL_TRAVERTINE_RIM),
        Math.sin(a) * (wallR + 0.01),
        0.48,
        Math.cos(a) * (wallR + 0.01),
        0,
        a,
        0,
      ),
    );
  }
  // 8 corner bronze boss studs around outer curb
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0.28, rx: 0.056, rz: 0.056 },
            { y: 0.36, rx: 0.036, rz: 0.036 },
          ],
          6,
          COL_BRONZE_BASE,
          COL_BRONZE_RIM,
          { metallicSpec: 0.42 },
        ),
        Math.sin(a) * 1.04,
        0,
        Math.cos(a) * 1.04,
      ),
    );
  }

  // 2. Fluted central stone column, scalloped mid-tier catch-basin, & upper finial spout
  parts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.16, rx: 0.36, rz: 0.36 },
        { y: 0.36, rx: 0.28, rz: 0.28 },
        { y: 0.52, rx: 0.22, rz: 0.22, fluteAmp: 0.09 },
        { y: 1.06, rx: 0.20, rz: 0.20, fluteAmp: 0.09 },
        { y: 1.18, rx: 0.32, rz: 0.32, fluteAmp: 0.08 },
        { y: 1.32, rx: 0.54, rz: 0.54, fluteAmp: 0.08 },
        { y: 1.44, rx: 0.58, rz: 0.58, fluteAmp: 0.07 },
        { y: 1.48, rx: 0.50, rz: 0.50, fluteAmp: 0.06 },
      ],
      16,
      8,
      COL_TRAVERTINE_BASE,
      COL_TRAVERTINE_RIM,
      { aoStrength: 0.30, metallicSpec: 0.16 },
    ),
  );
  // Upper sculpted baluster & bronze lotus-bud finial crown (y = 1.42..2.22m)
  parts.push(
    buildFlutedLoftGeo(
      [
        { y: 1.40, rx: 0.20, rz: 0.20 },
        { y: 1.56, rx: 0.14, rz: 0.14, fluteAmp: 0.08 },
        { y: 1.84, rx: 0.12, rz: 0.12, fluteAmp: 0.08 },
        { y: 1.96, rx: 0.18, rz: 0.18, fluteAmp: 0.06 },
        { y: 2.08, rx: 0.12, rz: 0.12 },
        { y: 2.22, rx: 0.018, rz: 0.018 },
      ],
      12,
      6,
      COL_TRAVERTINE_BASE,
      COL_TRAVERTINE_RIM,
      { aoStrength: 0.26, metallicSpec: 0.20 },
    ),
  );
  // Bronze spout collar & 4 sculpted bronze water spouts at 90 deg intervals
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.16, 0.024, 6, 8, COL_BRONZE_BASE, COL_BRONZE_RIM),
      0,
      1.94,
      0,
    ),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    parts.push(
      buildCurvedTubeGeo(
        [
          [sa * 0.14, 1.95, ca * 0.14],
          [sa * 0.22, 1.94, ca * 0.22],
          [sa * 0.25, 1.89, ca * 0.25],
        ],
        [0.026, 0.022, 0.016],
        6,
        COL_BRONZE_BASE,
        COL_BRONZE_RIM,
      ),
    );
  }

  // 3. Sweeping double-ribbed wrought-iron welcoming arch spanning the basin (maxY = 3.05m)
  const archOuterPts: [number, number, number][] = [];
  const archInnerPts: [number, number, number][] = [];
  const archRadsOuter: number[] = [];
  const archRadsInner: number[] = [];
  const archSegs = 22;
  for (let i = 0; i <= archSegs; i++) {
    const u = i / archSegs;
    const theta = u * Math.PI;
    // Slight gothic-pointed lift at crown (y peaks around 2.94m, finial reaches 3.05m)
    const cx = -Math.cos(theta) * 0.99;
    const crownLift = Math.pow(Math.sin(theta), 1.4) * 0.22;
    const cy = 0.50 + Math.sin(theta) * 2.22 + crownLift;
    archOuterPts.push([cx, cy, 0]);
    archRadsOuter.push(0.032 - Math.sin(theta) * 0.006);

    const cxIn = -Math.cos(theta) * 0.88;
    const cyIn = 0.52 + Math.sin(theta) * 2.10 + crownLift * 0.85;
    archInnerPts.push([cxIn, cyIn, 0]);
    archRadsInner.push(0.018);
  }
  parts.push(buildCurvedTubeGeo(archOuterPts, archRadsOuter, 6, COL_IRON_BASE, COL_IRON_RIM));
  parts.push(buildCurvedTubeGeo(archInnerPts, archRadsInner, 6, COL_IRON_BASE, COL_IRON_RIM));

  // Decorative iron filigree cross-rings between double arch ribs
  for (let i = 2; i <= archSegs - 2; i += 2) {
    const pA = archOuterPts[i];
    const pB = archInnerPts[i];
    parts.push(
      transformGeo(
        buildFacetedRingGeo(0.044, 0.010, 5, 8, COL_IRON_BASE, COL_IRON_RIM),
        (pA[0] + pB[0]) * 0.5,
        (pA[1] + pB[1]) * 0.5,
        0,
        Math.PI * 0.5,
        0,
        0,
      ),
    );
  }
  // Ornate forged-iron arch bases seated firmly on left/right curb piers
  for (const sgn of [-1, 1] as const) {
    parts.push(
      transformGeo(
        buildSculptedLoft(
          [
            { y: 0.48, rx: 0.14, rz: 0.14 },
            { y: 0.62, rx: 0.10, rz: 0.10 },
            { y: 0.72, rx: 0.06, rz: 0.06 },
          ],
          6,
          COL_IRON_BASE,
          COL_IRON_RIM,
          { metallicSpec: 0.42 },
        ),
        sgn * 0.96,
        0,
        0,
      ),
    );
    // Scrollwork hook supporting each hanging lantern at x = +-0.64, y = 2.46m
    parts.push(
      buildCurvedTubeGeo(
        [
          [sgn * 0.74, 2.52, 0],
          [sgn * 0.66, 2.49, 0],
          [sgn * 0.64, 2.44, 0],
        ],
        [0.016, 0.014, 0.012],
        5,
        COL_IRON_BASE,
        COL_IRON_RIM,
      ),
    );
  }
  // Pointed bronze-and-iron keystone finial crowning the arch (maxY = 3.05m)
  parts.push(
    buildSculptedLoft(
      [
        { y: 2.84, rx: 0.075, rz: 0.062 },
        { y: 2.94, rx: 0.048, rz: 0.044 },
        { y: 3.05, rx: 0.010, rz: 0.010 },
      ],
      6,
      COL_BRASS_BASE,
      COL_BRASS_RIM,
      { metallicSpec: 0.46 },
    ),
  );

  // 4. Lower & mid-tier animated water surface pools
  const lowerPool = buildWaterSurfaceDiscGeo(0.90, 0.90, 0.44, 4, 16);
  const upperPool = buildWaterSurfaceDiscGeo(0.47, 0.47, 1.40, 3, 16);

  // 5. 8 arched curved water cascade ribbons (4 upper spout -> mid-tier, 4 mid-tier -> lower pool)
  const cascadeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const aUpper = (i / 4) * TAU + Math.PI / 4;
    cascadeParts.push(
      buildFountainCascadeRibbonGeo(aUpper, 0.22, 1.90, 0.36, 1.38, 0.055, 0.095, 0.06, 8),
    );
    const aLower = (i / 4) * TAU;
    cascadeParts.push(
      buildFountainCascadeRibbonGeo(aLower, 0.52, 1.38, 0.74, 0.42, 0.095, 0.165, 0.08, 10),
    );
  }
  const fountainCascades = mergeSculptedGeos(cascadeParts);

  // 6. Suspended beveled forged-iron sanctuary lantern cage & warm flame core (pivot at y = 0)
  const cageParts: THREE.BufferGeometry[] = [];
  cageParts.push(
    transformGeo(
      buildFacetedRingGeo(0.028, 0.008, 5, 8, COL_IRON_BASE, COL_IRON_RIM),
      0,
      -0.02,
      0,
      Math.PI * 0.5,
      0,
      0,
    ),
  );
  cageParts.push(
    buildSculptedLoft(
      [
        { y: -0.14, rx: 0.135, rz: 0.135 },
        { y: -0.09, rx: 0.088, rz: 0.088 },
        { y: -0.04, rx: 0.022, rz: 0.022 },
      ],
      6,
      COL_IRON_BASE,
      COL_IRON_RIM,
      { metallicSpec: 0.42 },
    ),
  );
  cageParts.push(
    buildSculptedLoft(
      [
        { y: -0.37, rx: 0.016, rz: 0.016 },
        { y: -0.32, rx: 0.088, rz: 0.088 },
        { y: -0.29, rx: 0.102, rz: 0.102 },
      ],
      6,
      COL_IRON_BASE,
      COL_IRON_RIM,
      { metallicSpec: 0.42 },
    ),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    cageParts.push(
      buildCurvedTubeGeo(
        [
          [Math.cos(a) * 0.084, -0.30, Math.sin(a) * 0.084],
          [Math.cos(a) * 0.108, -0.14, Math.sin(a) * 0.108],
        ],
        [0.010, 0.010],
        5,
        COL_IRON_BASE,
        COL_IRON_RIM,
      ),
    );
  }
  const lanternFlame = transformGeo(buildLanternFlameGeo(0.056, 0.135), 0, -0.29, 0);

  return {
    fountainStatic: mergeSculptedGeos(parts),
    fountainLowerPool: lowerPool,
    fountainUpperPool: upperPool,
    fountainCascades,
    fountainLanternCage: mergeSculptedGeos(cageParts),
    fountainLanternFlame: lanternFlame,
  };
}

function buildSharedTownAccentGeos(): SharedTownAccentGeos {
  const forge = buildForgeSignpostGeos();
  const terrarium = buildAlchemistTerrariumGeos();
  const bounty = buildBountyBoardGeos();
  const fountain = buildSanctuaryFountainGeos();
  return {
    ...forge,
    ...terrarium,
    ...bounty,
    ...fountain,
  };
}

// ============================================================================
// 5. Pooled Slot Structure & TownAccentsView Class
// ============================================================================

const CHIMES_PER_TERRARIUM = 4;
const STEAM_WISPS_PER_FORGE = 2;

// 4 vivid potion-vial alchemical colors (emerald, ruby, sapphire, golden nectar) <= 1.72 HDR
const VIAL_COLORS: readonly RGB[] = [
  [0.28, 1.66, 0.88], // emerald
  [1.70, 0.32, 0.44], // ruby
  [0.34, 0.82, 1.72], // sapphire
  [1.72, 1.32, 0.30], // golden nectar
];

interface TownAccentSlot {
  root: THREE.Group;
  active: boolean;
  kindIdx: number;
  accent: DetectedTownAccent;

  // 1. Forge Signpost
  forgeGroup: THREE.Group;
  signPivot: THREE.Group;
  quenchWaterMat: THREE.ShaderMaterial;
  forgeLanternMat: THREE.MeshBasicMaterial;
  steamWisps: THREE.Mesh[];
  steamMat: THREE.MeshBasicMaterial;

  // 2. Alchemist Terrarium
  terrariumGroup: THREE.Group;
  terrariumGlassMat: THREE.ShaderMaterial;
  terrariumGlowMat: THREE.MeshBasicMaterial;
  chimePivots: THREE.Group[];
  vialMats: THREE.MeshBasicMaterial[];

  // 3. Bounty Board
  bountyGroup: THREE.Group;
  waxSealMat: THREE.MeshBasicMaterial;
  bountyLanternMat: THREE.MeshBasicMaterial;

  // 4. Sanctuary Fountain
  fountainGroup: THREE.Group;
  fountainPoolMat: THREE.ShaderMaterial;
  fountainCascadeMat: THREE.ShaderMaterial;
  lanternPivotL: THREE.Group;
  lanternPivotR: THREE.Group;
  fountainLanternMat: THREE.MeshBasicMaterial;
}

export class TownAccentsView {
  readonly group: THREE.Group;

  private readonly maxAccents: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly opaqueMat: THREE.MeshBasicMaterial;
  private readonly sharedGeos: SharedTownAccentGeos;
  private readonly slots: TownAccentSlot[] = [];
  private readonly activeAccentsList: DetectedTownAccent[] = [];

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
  private readonly placeTmp = new Int32Array(3);

  private _activeCount = 0;
  private _visibleCount = 0;
  private _nightGlowFactor = computeNightGlowFactor(0.25);

  private hasScanned = false;
  private scanAccum = 0;
  private lastScanTime = -Infinity;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;
  private lastDim = -1;
  private disposed = false;

  constructor(scene?: THREE.Scene | TownAccentsViewOptions, opts?: TownAccentsViewOptions) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: TownAccentsViewOptions | undefined = opts;
    if (
      scene &&
      typeof (scene as THREE.Scene).add === 'function' &&
      (scene as THREE.Object3D).isObject3D
    ) {
      parentScene = scene as THREE.Scene;
    } else if (scene && !opts) {
      resolvedOpts = scene as TownAccentsViewOptions;
    }

    this.maxAccents = clamp(Math.floor(resolvedOpts?.maxAccents ?? 12), 1, 64);
    this.scanRadius = clamp(Math.floor(resolvedOpts?.scanRadius ?? 22), 2, 48);
    this.scanYRadius = clamp(Math.floor(resolvedOpts?.scanYRadius ?? 6), 1, 24);
    this.scanInterval = clamp(resolvedOpts?.scanInterval ?? 0.45, 0.05, 5.0);

    this.candCap = Math.max(this.maxAccents * 4, 48);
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
    this.group.name = 'TownAccentsView';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.sharedGeos = buildSharedTownAccentGeos();
    this.geometries.push(
      this.sharedGeos.forgeStatic,
      this.sharedGeos.forgeSignBoard,
      this.sharedGeos.forgeQuenchWater,
      this.sharedGeos.forgeLanternFlame,
      this.sharedGeos.forgeSteamWisp,
      this.sharedGeos.terrariumStatic,
      this.sharedGeos.terrariumGlassDome,
      this.sharedGeos.terrariumBotanicalGlow,
      this.sharedGeos.terrariumVialHookTop,
      this.sharedGeos.terrariumVialGlass,
      this.sharedGeos.bountyStatic,
      this.sharedGeos.bountyWaxSeal,
      this.sharedGeos.bountyLanternFlame,
      this.sharedGeos.fountainStatic,
      this.sharedGeos.fountainLowerPool,
      this.sharedGeos.fountainUpperPool,
      this.sharedGeos.fountainCascades,
      this.sharedGeos.fountainLanternCage,
      this.sharedGeos.fountainLanternFlame,
    );

    this.opaqueMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
      }),
    );

    for (let i = 0; i < this.maxAccents; i++) {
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

  get nightGlowFactor(): number {
    return this._nightGlowFactor;
  }

  getActiveAccents(): readonly DetectedTownAccent[] {
    return this.activeAccentsList;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private createSlot(index: number): TownAccentSlot {
    const root = new THREE.Group();
    root.name = `TownAccentSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // 1. Forge Signpost & Quench Trough
    // ------------------------------------------------------------------------
    const forgeGroup = new THREE.Group();
    forgeGroup.name = 'forge_signpost';
    forgeGroup.visible = false;

    const forgeStaticMesh = new THREE.Mesh(this.sharedGeos.forgeStatic, this.opaqueMat);
    forgeStaticMesh.frustumCulled = false;
    forgeGroup.add(forgeStaticMesh);

    const signPivot = new THREE.Group();
    signPivot.name = 'signPivot';
    signPivot.position.set(-0.22, 2.38, 0);
    const signBoardMesh = new THREE.Mesh(this.sharedGeos.forgeSignBoard, this.opaqueMat);
    signBoardMesh.frustumCulled = false;
    signPivot.add(signBoardMesh);
    forgeGroup.add(signPivot);

    const quenchWaterMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WATER_SURFACE_VERT,
        fragmentShader: WATER_SURFACE_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uDeepColor: { value: new THREE.Color(0.08, 0.22, 0.30) },
          uShallowColor: { value: new THREE.Color(0.20, 0.56, 0.68) },
          uFoamColor: { value: new THREE.Color(0.82, 1.14, 1.24) },
          uNightGlow: { value: 0.08 },
          uRippleSpeed: { value: 2.2 },
          uSteamStrength: { value: 0.42 },
        },
      }),
    );
    const quenchWaterMesh = new THREE.Mesh(this.sharedGeos.forgeQuenchWater, quenchWaterMat);
    quenchWaterMesh.frustumCulled = false;
    forgeGroup.add(quenchWaterMesh);

    const forgeLanternMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.0, 0.68, 0.24),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const forgeLanternMesh = new THREE.Mesh(this.sharedGeos.forgeLanternFlame, forgeLanternMat);
    forgeLanternMesh.frustumCulled = false;
    forgeGroup.add(forgeLanternMesh);

    const steamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.88, 0.94, 1.0),
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const steamWisps: THREE.Mesh[] = [];
    for (let w = 0; w < STEAM_WISPS_PER_FORGE; w++) {
      const wm = new THREE.Mesh(this.sharedGeos.forgeSteamWisp, steamMat);
      wm.position.set(-0.36 + (w === 0 ? -0.09 : 0.09), 0.70, w === 0 ? 0.05 : -0.06);
      wm.frustumCulled = false;
      forgeGroup.add(wm);
      steamWisps.push(wm);
    }

    root.add(forgeGroup);

    // ------------------------------------------------------------------------
    // 2. Alchemist Terrarium & Vial Chimes
    // ------------------------------------------------------------------------
    const terrariumGroup = new THREE.Group();
    terrariumGroup.name = 'alchemist_terrarium';
    terrariumGroup.visible = false;

    const terrariumStaticMesh = new THREE.Mesh(this.sharedGeos.terrariumStatic, this.opaqueMat);
    terrariumStaticMesh.frustumCulled = false;
    terrariumGroup.add(terrariumStaticMesh);

    const terrariumGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.95, 1.12, 1.04),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const terrariumBotanicalMesh = new THREE.Mesh(
      this.sharedGeos.terrariumBotanicalGlow,
      terrariumGlowMat,
    );
    terrariumBotanicalMesh.frustumCulled = false;
    terrariumGroup.add(terrariumBotanicalMesh);

    const terrariumGlassMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TERRARIUM_GLASS_VERT,
        fragmentShader: TERRARIUM_GLASS_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uGlassTint: { value: new THREE.Color(0.32, 0.72, 0.78) },
          uRimColor: { value: new THREE.Color(0.96, 1.38, 1.44) },
          uNightGlow: { value: 0.08 },
        },
      }),
    );
    const terrariumGlassMesh = new THREE.Mesh(
      this.sharedGeos.terrariumGlassDome,
      terrariumGlassMat,
    );
    terrariumGlassMesh.renderOrder = 2;
    terrariumGlassMesh.frustumCulled = false;
    terrariumGroup.add(terrariumGlassMesh);

    const chimePivots: THREE.Group[] = [];
    const vialMats: THREE.MeshBasicMaterial[] = [];
    for (let c = 0; c < CHIMES_PER_TERRARIUM; c++) {
      const a = (c / CHIMES_PER_TERRARIUM) * TAU + Math.PI / 4;
      const pivot = new THREE.Group();
      pivot.name = `chimePivot_${c}`;
      pivot.position.set(Math.cos(a) * 0.64, 2.04, Math.sin(a) * 0.64);

      const hookMesh = new THREE.Mesh(this.sharedGeos.terrariumVialHookTop, this.opaqueMat);
      hookMesh.frustumCulled = false;
      pivot.add(hookMesh);

      const vc = VIAL_COLORS[c % VIAL_COLORS.length];
      const vMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          color: new THREE.Color(vc[0] * 0.6, vc[1] * 0.6, vc[2] * 0.6),
          toneMapped: false,
          blending: THREE.NormalBlending,
        }),
      );
      const vialMesh = new THREE.Mesh(this.sharedGeos.terrariumVialGlass, vMat);
      vialMesh.frustumCulled = false;
      pivot.add(vialMesh);

      terrariumGroup.add(pivot);
      chimePivots.push(pivot);
      vialMats.push(vMat);
    }

    root.add(terrariumGroup);

    // ------------------------------------------------------------------------
    // 3. Guild Bounty Noticeboard & Cartographer's Sundial
    // ------------------------------------------------------------------------
    const bountyGroup = new THREE.Group();
    bountyGroup.name = 'bounty_board';
    bountyGroup.visible = false;

    const bountyStaticMesh = new THREE.Mesh(this.sharedGeos.bountyStatic, this.opaqueMat);
    bountyStaticMesh.frustumCulled = false;
    bountyGroup.add(bountyStaticMesh);

    const waxSealMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.48, 0.94, 0.28),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const waxSealMesh = new THREE.Mesh(this.sharedGeos.bountyWaxSeal, waxSealMat);
    waxSealMesh.frustumCulled = false;
    bountyGroup.add(waxSealMesh);

    const bountyLanternMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.0, 0.68, 0.24),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const bountyLanternMesh = new THREE.Mesh(
      this.sharedGeos.bountyLanternFlame,
      bountyLanternMat,
    );
    bountyLanternMesh.frustumCulled = false;
    bountyGroup.add(bountyLanternMesh);

    root.add(bountyGroup);

    // ------------------------------------------------------------------------
    // 4. Town Sanctuary Basin Fountain & Twin Lantern Arch
    // ------------------------------------------------------------------------
    const fountainGroup = new THREE.Group();
    fountainGroup.name = 'sanctuary_fountain';
    fountainGroup.visible = false;

    const fountainStaticMesh = new THREE.Mesh(this.sharedGeos.fountainStatic, this.opaqueMat);
    fountainStaticMesh.frustumCulled = false;
    fountainGroup.add(fountainStaticMesh);

    const fountainPoolMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WATER_SURFACE_VERT,
        fragmentShader: WATER_SURFACE_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uDeepColor: { value: new THREE.Color(0.06, 0.24, 0.44) },
          uShallowColor: { value: new THREE.Color(0.16, 0.72, 0.92) },
          uFoamColor: { value: new THREE.Color(0.92, 1.44, 1.62) },
          uNightGlow: { value: 0.08 },
          uRippleSpeed: { value: 3.4 },
          uSteamStrength: { value: 0.0 },
        },
      }),
    );
    const lowerPoolMesh = new THREE.Mesh(this.sharedGeos.fountainLowerPool, fountainPoolMat);
    lowerPoolMesh.renderOrder = 1;
    lowerPoolMesh.frustumCulled = false;
    fountainGroup.add(lowerPoolMesh);

    const upperPoolMesh = new THREE.Mesh(this.sharedGeos.fountainUpperPool, fountainPoolMat);
    upperPoolMesh.renderOrder = 1;
    upperPoolMesh.frustumCulled = false;
    fountainGroup.add(upperPoolMesh);

    const fountainCascadeMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: FOUNTAIN_WATER_VERT,
        fragmentShader: FOUNTAIN_WATER_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uStreamColor: { value: new THREE.Color(0.28, 0.88, 1.18) },
          uFoamColor: { value: new THREE.Color(1.18, 1.56, 1.72) },
          uNightGlow: { value: 0.08 },
        },
      }),
    );
    const cascadesMesh = new THREE.Mesh(this.sharedGeos.fountainCascades, fountainCascadeMat);
    cascadesMesh.renderOrder = 2;
    cascadesMesh.frustumCulled = false;
    fountainGroup.add(cascadesMesh);

    const fountainLanternMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.0, 0.70, 0.26),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const lanternPivotL = new THREE.Group();
    lanternPivotL.name = 'lanternL';
    lanternPivotL.position.set(-0.64, 2.45, 0);
    const cageL = new THREE.Mesh(this.sharedGeos.fountainLanternCage, this.opaqueMat);
    cageL.frustumCulled = false;
    const flameL = new THREE.Mesh(this.sharedGeos.fountainLanternFlame, fountainLanternMat);
    flameL.frustumCulled = false;
    lanternPivotL.add(cageL, flameL);
    fountainGroup.add(lanternPivotL);

    const lanternPivotR = new THREE.Group();
    lanternPivotR.name = 'lanternR';
    lanternPivotR.position.set(0.64, 2.45, 0);
    const cageR = new THREE.Mesh(this.sharedGeos.fountainLanternCage, this.opaqueMat);
    cageR.frustumCulled = false;
    const flameR = new THREE.Mesh(this.sharedGeos.fountainLanternFlame, fountainLanternMat);
    flameR.frustumCulled = false;
    lanternPivotR.add(cageR, flameR);
    fountainGroup.add(lanternPivotR);

    root.add(fountainGroup);

    return {
      root,
      active: false,
      kindIdx: -1,
      accent: {
        key: '',
        kind: 'forge_signpost',
        x: 0,
        y: 0,
        z: 0,
        cx: 0,
        cy: 0,
        cz: 0,
        yaw: 0,
        seed: 0,
      },
      forgeGroup,
      signPivot,
      quenchWaterMat,
      forgeLanternMat,
      steamWisps,
      steamMat,
      terrariumGroup,
      terrariumGlassMat,
      terrariumGlowMat,
      chimePivots,
      vialMats,
      bountyGroup,
      waxSealMat,
      bountyLanternMat,
      fountainGroup,
      fountainPoolMat,
      fountainCascadeMat,
      lanternPivotL,
      lanternPivotR,
      fountainLanternMat,
    };
  }

  private configureSlotKind(slot: TownAccentSlot, kIdx: number, seed: number): void {
    slot.kindIdx = kIdx;
    slot.forgeGroup.visible = kIdx === 0;
    slot.terrariumGroup.visible = kIdx === 1;
    slot.bountyGroup.visible = kIdx === 2;
    slot.fountainGroup.visible = kIdx === 3;

    const phase = seed * TAU;
    slot.quenchWaterMat.uniforms.uPhase.value = phase;
    slot.terrariumGlassMat.uniforms.uPhase.value = phase;
    slot.fountainPoolMat.uniforms.uPhase.value = phase;
    slot.fountainCascadeMat.uniforms.uPhase.value = phase;
  }

  private mountIntoSlot(
    slot: TownAccentSlot,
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
    const safeSeed = Number.isFinite(seed) ? seed : hash01(safeX, safeY, safeZ, kIdx * 53 + 2719);

    const sameIdentity =
      slot.active &&
      slot.kindIdx === kIdx &&
      slot.accent.x === safeX &&
      slot.accent.y === safeY &&
      slot.accent.z === safeZ;

    const a = slot.accent;
    if (!sameIdentity) {
      const kind = TOWN_ACCENT_KINDS[kIdx];
      a.key = explicitKey ?? `${kind}:${safeX},${safeY},${safeZ}`;
      a.kind = kind;
      a.x = safeX;
      a.y = safeY;
      a.z = safeZ;
      a.seed = safeSeed;
    }

    a.cx = safeCx;
    a.cy = safeCy;
    a.cz = safeCz;
    a.yaw = safeYaw;

    if (!slot.active || slot.kindIdx !== kIdx) {
      this.configureSlotKind(slot, kIdx, safeSeed);
    }

    slot.active = true;
    slot.root.visible = true;
    slot.root.position.set(safeCx, safeCy, safeCz);
    slot.root.rotation.set(0, safeYaw, 0);
  }

  setAccents(accents: readonly DetectedTownAccent[], dim = 0): void {
    if (this.disposed) return;

    const safeDim = Number.isFinite(dim) ? Math.trunc(dim) : 0;
    this.lastDim = safeDim;

    if (safeDim !== 0) {
      this.clearSlotsOnly();
      this.group.visible = false;
      this.hasScanned = true;
      this.scanAccum = 0;
      this.lastScanTime = -Infinity;
      return;
    }

    this.group.visible = true;
    const count = Math.min(this.maxAccents, accents.length);
    this.activeAccentsList.length = 0;

    for (let i = 0; i < count; i++) {
      const src = accents[i];
      const kIdx = kindIndex(src.kind);
      const slot = this.slots[i];
      const seed = Number.isFinite(src.seed)
        ? src.seed
        : hash01(src.x | 0, src.y | 0, src.z | 0, kIdx * 53 + 2719);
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
      this.activeAccentsList.push(slot.accent);
    }

    for (let i = count; i < this.maxAccents; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.root.visible = false;
    }

    this._activeCount = count;
    this._visibleCount = count;
    this.hasScanned = true;
    this.scanAccum = 0;
    this.lastScanTime = -Infinity;
  }

  /** Zero-allocation nearby Overworld town scanner populating pooled landmark slots. */
  private scanWorldIntoSlots(
    world: TownAccentWorldReader,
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

          const seed = hash01(bx, by, bz, id * 53 + 2719);
          const supportId = resolveCourtyardPlacement(
            world,
            bx,
            by,
            bz,
            id,
            seed,
            this.placeTmp,
          );
          if (supportId < 0) continue;

          const mx = this.placeTmp[0];
          const my = this.placeTmp[1];
          const mz = this.placeTmp[2];

          // Deduplicate exact mounted tile (mx, my, mz)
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
          const yaw =
            mx !== bx || mz !== bz
              ? Math.atan2(bx - mx, bz - mz)
              : (Math.floor(seed * 8) * Math.PI) / 4;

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

    const nPick = Math.min(nCand, this.maxAccents);
    this.activeAccentsList.length = 0;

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
      this.activeAccentsList.push(slot.accent);
    }

    for (let i = nPick; i < this.maxAccents; i++) {
      const slot = this.slots[i];
      slot.active = false;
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
    world: TownAccentWorldReader | null,
    dayClock = 0.25,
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
    const safeDayClock = Number.isFinite(dayClock) ? dayClock : 0.25;

    this._nightGlowFactor = computeNightGlowFactor(safeDayClock);

    // Handle dimension switches FIRST (before world !== null) so Overworld accents never leak
    if (safeDim !== this.lastDim) {
      this.clearSlotsOnly();
      this.hasScanned = false;
      this.scanAccum = 0;
      this.lastScanTime = -Infinity;
      this.lastDim = safeDim;
    }

    if (safeDim !== 0) {
      if (this._activeCount > 0 || this._visibleCount > 0) {
        this.clearSlotsOnly();
      }
      this.group.visible = false;
      return;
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

    // Animate all active town landmarks (zero heap allocations)
    const nightGlow = this._nightGlowFactor;
    let vis = 0;

    for (let i = 0; i < this._activeCount; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }

      const phase = slot.accent.seed * TAU;
      slot.root.visible = true;
      vis++;

      if (slot.kindIdx === 0) {
        this.animateForgeSignpost(slot, safeTime, phase, nightGlow);
      } else if (slot.kindIdx === 1) {
        this.animateAlchemistTerrarium(slot, safeTime, phase, nightGlow);
      } else if (slot.kindIdx === 2) {
        this.animateBountyBoard(slot, safeTime, phase, nightGlow);
      } else if (slot.kindIdx === 3) {
        this.animateSanctuaryFountain(slot, safeTime, phase, nightGlow, animDt);
      }
    }

    this._visibleCount = vis;
  }

  private animateForgeSignpost(
    slot: TownAccentSlot,
    time: number,
    phase: number,
    nightGlow: number,
  ): void {
    // Live gentle pendulum sway on sculpted oak anvil crest sign
    const swingX = Math.sin(time * 1.45 + phase) * 0.13 + Math.sin(time * 2.8 + phase * 1.6) * 0.035;
    const swingZ = Math.cos(time * 1.12 + phase * 0.7) * 0.045;
    slot.signPivot.rotation.set(swingX, 0, swingZ);

    // Cooling quench water surface & dusk lantern reflection
    slot.quenchWaterMat.uniforms.uTime.value = time;
    slot.quenchWaterMat.uniforms.uNightGlow.value = nightGlow;

    // Warm dusk-reactive blacksmith corner lantern (soft ember at noon -> rich 1.74 HDR at night)
    const flicker = 0.90 + 0.10 * Math.sin(time * 9.6 + phase) + 0.05 * Math.cos(time * 16.2 + phase);
    const level = lerp(0.32, 1.0, nightGlow) * flicker;
    setClampedRGB(SCRATCH_COLOR, 1.74 * level, 1.04 * level, 0.34 * level, 1.74);
    slot.forgeLanternMat.color.copy(SCRATCH_COLOR);

    // Subtle rising quench steam wisps
    for (let w = 0; w < STEAM_WISPS_PER_FORGE; w++) {
      const wm = slot.steamWisps[w];
      const raw = time * 0.32 + phase * 0.159 + w * 0.5;
      const u = raw - Math.floor(raw);
      const sc = smoothstep(0, 0.22, u) * (1 - smoothstep(0.62, 1.0, u));
      wm.position.set(
        -0.36 + Math.sin(u * 4.5 + phase + w * 2.1) * 0.07,
        0.69 + u * 0.38,
        Math.cos(u * 3.8 + phase + w * 1.7) * 0.05,
      );
      wm.rotation.set(0, time * 0.8 + w * 2.0, Math.sin(time * 1.4 + w) * 0.15);
      wm.scale.set(0.65 + sc * 0.55, 0.55 + sc * 0.75, 0.65 + sc * 0.55);
      wm.visible = sc > 0.03;
    }
    slot.steamMat.opacity = lerp(0.10, 0.17, nightGlow);
  }

  private animateAlchemistTerrarium(
    slot: TownAccentSlot,
    time: number,
    phase: number,
    nightGlow: number,
  ): void {
    // Translucent botanical glass dome Fresnel & inner bounce
    slot.terrariumGlassMat.uniforms.uTime.value = time;
    slot.terrariumGlassMat.uniforms.uNightGlow.value = nightGlow;

    // Bioluminescent fern fronds, mushrooms & alchemical crystals brighten warmly at dusk/night (<= 1.76 HDR)
    const breathe = 0.88 + 0.12 * Math.sin(time * 2.1 + phase);
    const botLevel = lerp(0.58, 1.0, nightGlow) * breathe;
    setClampedRGB(SCRATCH_COLOR, 0.96 * botLevel, 1.76 * botLevel, 1.52 * botLevel, 1.76);
    slot.terrariumGlowMat.color.copy(SCRATCH_COLOR);

    // 4 suspended potion-vial wind chimes swaying asynchronously in the courtyard breeze
    for (let c = 0; c < CHIMES_PER_TERRARIUM; c++) {
      const pivot = slot.chimePivots[c];
      const cp = phase + c * 1.57;
      const swayX = Math.sin(time * (1.75 + c * 0.24) + cp) * 0.16 + Math.cos(time * 3.1 + cp) * 0.04;
      const swayZ = Math.cos(time * (1.52 + c * 0.21) + cp * 1.2) * 0.15;
      pivot.rotation.set(swayX, Math.sin(time * 0.9 + cp) * 0.35, swayZ);

      const vc = VIAL_COLORS[c % VIAL_COLORS.length];
      const vPulse = 0.90 + 0.10 * Math.sin(time * (2.6 + c * 0.5) + cp);
      const vScale = lerp(0.56, 1.0, nightGlow) * vPulse;
      setClampedRGB(SCRATCH_COLOR, vc[0] * vScale, vc[1] * vScale, vc[2] * vScale, 1.72);
      slot.vialMats[c].color.copy(SCRATCH_COLOR);
    }
  }

  private animateBountyBoard(
    slot: TownAccentSlot,
    time: number,
    phase: number,
    nightGlow: number,
  ): void {
    // Softly pulsing glowing amber-gold royal wax bounty seal (<= 1.76 HDR)
    const sealPulse = 0.80 + 0.20 * Math.sin(time * 2.6 + phase);
    const sealLevel = lerp(0.76, 1.0, nightGlow) * sealPulse;
    setClampedRGB(SCRATCH_COLOR, 1.76 * sealLevel, 1.12 * sealLevel, 0.30 * sealLevel, 1.76);
    slot.waxSealMat.color.copy(SCRATCH_COLOR);

    // Warm dusk-reactive brass eaves lantern (<= 1.74 HDR)
    const flicker = 0.91 + 0.09 * Math.sin(time * 10.8 + phase * 1.3);
    const lanLevel = lerp(0.30, 1.0, nightGlow) * flicker;
    setClampedRGB(SCRATCH_COLOR, 1.74 * lanLevel, 1.06 * lanLevel, 0.36 * lanLevel, 1.74);
    slot.bountyLanternMat.color.copy(SCRATCH_COLOR);
  }

  private animateSanctuaryFountain(
    slot: TownAccentSlot,
    time: number,
    phase: number,
    nightGlow: number,
    _animDt: number,
  ): void {
    // Animated courtyard pools & arched falling water cascade sheets (strictly <= 1.8 HDR)
    slot.fountainPoolMat.uniforms.uTime.value = time;
    slot.fountainPoolMat.uniforms.uNightGlow.value = nightGlow;
    slot.fountainCascadeMat.uniforms.uTime.value = time;
    slot.fountainCascadeMat.uniforms.uNightGlow.value = nightGlow;

    // Gentle pendulum sway on twin wrought-iron arch sanctuary lanterns
    slot.lanternPivotL.rotation.set(
      Math.sin(time * 1.38 + phase) * 0.09,
      Math.sin(time * 0.72 + phase) * 0.12,
      Math.cos(time * 1.18 + phase) * 0.07,
    );
    slot.lanternPivotR.rotation.set(
      Math.sin(time * 1.44 + phase + 1.8) * 0.09,
      Math.cos(time * 0.68 + phase) * 0.12,
      Math.cos(time * 1.24 + phase + 1.4) * 0.07,
    );

    // Warm golden-amber sanctuary lantern cores (soft embers at midday -> radiant 1.78 HDR at dusk/night)
    const flicker = 0.92 + 0.08 * Math.sin(time * 8.4 + phase) + 0.04 * Math.cos(time * 15.1 + phase);
    const lanLevel = lerp(0.26, 1.0, nightGlow) * flicker;
    setClampedRGB(SCRATCH_COLOR, 1.78 * lanLevel, 1.14 * lanLevel, 0.38 * lanLevel, 1.78);
    slot.fountainLanternMat.color.copy(SCRATCH_COLOR);
  }

  private clearSlotsOnly(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.root.visible = false;
    }
    this._activeCount = 0;
    this._visibleCount = 0;
    this.activeAccentsList.length = 0;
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
