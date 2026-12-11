// Procedural Hollow & Rift Monolith Arenas (dim 1 & dim 2, gen >= 3).
// Two colossal, deterministically seeded endgame landmarks anchoring hovering 3D obelisks:
//  1. brimstone_sanctuary    (dim 1, Y = 104..122) — Vaulted basalt-and-obsidian cathedral
//     carved into the upper Hollows with a 2-block structural rock shell, tiered ritual plaza,
//     recessed ember/lava channels with ash-glass crossings, 6 ringed basalt beacon columns,
//     central stepped obsidian altar dais, and dual raised `hollow_obelisk` relic alcoves.
//  2. astral_monolith_arena  (dim 2, Y = 194..206) — Colossal floating dark-slate boss arena
//     suspended high in open Rift sky with a tapered faceted hull and hanging crystal keel,
//     wide flat combat floor inlaid with starlight circles, fractured luminous rim walkways,
//     8 towering peripheral obsidian-and-prism monolith pylons, central boss-summon dais,
//     and dual cardinal `rift_monolith` relic shrines.
import { BUILD_MAX, GEN } from '../../core/constants';
import { hash01 } from '../../core/noise';
import { B } from '../../data/blocks';
import { isLandmarkBlocked } from './structures';
import type { ChunkWriter } from './types';

export type MonolithKind = 'brimstone_sanctuary' | 'astral_monolith_arena';
export const MONOLITH_KINDS: readonly MonolithKind[] = [
  'brimstone_sanctuary',
  'astral_monolith_arena',
] as const;
export const MONOLITH_SINCE_GEN = 3;
export const MONOLITH_CELL_CHUNKS = 14; // 224 blocks per region cell

export interface MonolithSpec {
  kind: MonolithKind;
  dim: 1 | 2;
  cell: number;
  chance: number;
  radius: number;
  reach: number;
  minY: number;
  maxY: number;
  columnCount: number;
  columnRadius: number;
  salt: number;
  lootTable: string;
}

export interface MonolithColumnPos {
  x: number;
  y: number;
  z: number;
  height: number;
}

export interface MonolithObeliskAnchor {
  x: number;
  y: number;
  z: number;
  scale: number;
  variant: 'hollow_brimstone' | 'rift_astral';
}

export interface MonolithPlacement {
  id: string;                 // `${kind}:${rx}:${rz}`
  kind: MonolithKind;
  dim: 1 | 2;
  rx: number;
  rz: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  reach: number;
  lootTable: string;          // 'hollow_obelisk' | 'rift_monolith'
  standX: number;
  standY: number;
  standZ: number;
  columns: MonolithColumnPos[];
  chests: [number, number, number, string][];
  obelisk: MonolithObeliskAnchor;
}

export const MONOLITH_SPECS: Record<MonolithKind, MonolithSpec> = {
  brimstone_sanctuary: {
    kind: 'brimstone_sanctuary',
    dim: 1,
    cell: MONOLITH_CELL_CHUNKS,
    chance: 0.72,
    radius: 15,
    reach: 19,
    minY: 104,
    maxY: 122,
    columnCount: 6,
    columnRadius: 11,
    salt: 941,
    lootTable: 'hollow_obelisk',
  },
  astral_monolith_arena: {
    kind: 'astral_monolith_arena',
    dim: 2,
    cell: MONOLITH_CELL_CHUNKS,
    chance: 0.72,
    radius: 20,
    reach: 24,
    minY: 194,
    maxY: 206,
    columnCount: 8,
    columnRadius: 16,
    salt: 953,
    lootTable: 'rift_monolith',
  },
};

const ORIGIN_MARGIN = 32; // > max reach (24), so monoliths never cross region cell borders or overlap

export function monolithKindForDim(dim: number): MonolithKind | null {
  if (dim === 1) return 'brimstone_sanctuary';
  if (dim === 2) return 'astral_monolith_arena';
  return null;
}

// ---- Deterministic placement & metadata ---------------------------------------------

function computeColumns(kind: MonolithKind, x: number, y: number, z: number): MonolithColumnPos[] {
  const spec = MONOLITH_SPECS[kind];
  const cols: MonolithColumnPos[] = [];
  if (kind === 'brimstone_sanctuary') {
    // 6 ringed basalt columns at i * pi/3 + pi/6 measured from +z so southern (+z) entry axis is wide open
    for (let i = 0; i < spec.columnCount; i++) {
      const a = i * (Math.PI / 3) + Math.PI / 6;
      const cx = x + Math.round(Math.sin(a) * spec.columnRadius);
      const cz = z + Math.round(Math.cos(a) * spec.columnRadius);
      const height = 9 + (i % 2); // 9..10 blocks
      cols.push({ x: cx, y, z: cz, height });
    }
  } else {
    // 8 peripheral obsidian pylons at i * pi/4 + pi/8 keeping all 4 cardinal axes completely open
    for (let i = 0; i < spec.columnCount; i++) {
      const a = i * (Math.PI / 4) + Math.PI / 8;
      const cx = x + Math.round(Math.cos(a) * spec.columnRadius);
      const cz = z + Math.round(Math.sin(a) * spec.columnRadius);
      const height = 10 + (i % 2) * 2; // 10..12 blocks
      cols.push({ x: cx, y, z: cz, height });
    }
  }
  return cols;
}

function buildPlacementMeta(
  kind: MonolithKind,
  rx: number,
  rz: number,
  x: number,
  y: number,
  z: number,
): MonolithPlacement {
  const spec = MONOLITH_SPECS[kind];
  const id = `${kind}:${rx}:${rz}`;
  const columns = computeColumns(kind, x, y, z);

  if (kind === 'brimstone_sanctuary') {
    return {
      id,
      kind,
      dim: 1,
      rx,
      rz,
      x,
      y,
      z,
      radius: spec.radius,
      reach: spec.reach,
      lootTable: spec.lootTable,
      standX: x,
      standY: y + 1,
      standZ: z + 7,
      columns,
      chests: [
        [x - 13, y + 2, z, spec.lootTable],
        [x + 13, y + 2, z, spec.lootTable],
      ],
      obelisk: {
        x: x + 0.5,
        y: y + 10.5,
        z: z + 0.5,
        scale: 1.0,
        variant: 'hollow_brimstone',
      },
    };
  }

  return {
    id,
    kind: 'astral_monolith_arena',
    dim: 2,
    rx,
    rz,
    x,
    y,
    z,
    radius: spec.radius,
    reach: spec.reach,
    lootTable: spec.lootTable,
    standX: x,
    standY: y + 1,
    standZ: z + 11,
    columns,
    chests: [
      [x - 17, y + 1, z, spec.lootTable],
      [x + 17, y + 1, z, spec.lootTable],
    ],
    obelisk: {
      x: x + 0.5,
      y: y + 11.5,
      z: z + 0.5,
      scale: 1.32,
      variant: 'rift_astral',
    },
  };
}

/** Deterministic Hollow or Rift monolith arena placement for region (rx, rz), or null if empty. */
export function monolithAtRegion(
  seed: number,
  dim: number,
  rx: number,
  rz: number,
  gen: number = GEN,
): MonolithPlacement | null {
  if (gen < MONOLITH_SINCE_GEN) return null;
  const kind = monolithKindForDim(dim);
  if (!kind) return null;
  const spec = MONOLITH_SPECS[kind];
  if (hash01(rx, spec.salt, rz, seed) >= spec.chance) return null;

  const cellBlocks = spec.cell * 16;
  const innerSpan = cellBlocks - ORIGIN_MARGIN * 2;
  const x = rx * cellBlocks + ORIGIN_MARGIN + Math.floor(hash01(rx, spec.salt + 1, rz, seed) * innerSpan);
  const z = rz * cellBlocks + ORIGIN_MARGIN + Math.floor(hash01(rx, spec.salt + 2, rz, seed) * innerSpan);
  if (isLandmarkBlocked(x, z, spec.reach, dim, seed, null, gen)) return null;
  const y = spec.minY + Math.floor(hash01(rx, spec.salt + 3, rz, seed) * (spec.maxY - spec.minY + 1));

  return buildPlacementMeta(kind, rx, rz, x, y, z);
}

/** All monolith placements in `dim` whose bounding reach overlaps chunk rectangle [cx0..cx1] × [cz0..cz1]. */
export function monolithsInRegion(
  seed: number,
  dim: number,
  cx0: number,
  cz0: number,
  cx1: number,
  cz1: number,
  gen: number = GEN,
): MonolithPlacement[] {
  if (gen < MONOLITH_SINCE_GEN) return [];
  const kind = monolithKindForDim(dim);
  if (!kind) return [];
  const spec = MONOLITH_SPECS[kind];
  const cellBlocks = spec.cell * 16;
  const loX = Math.min(cx0, cx1) * 16;
  const hiX = Math.max(cx0, cx1) * 16 + 15;
  const loZ = Math.min(cz0, cz1) * 16;
  const hiZ = Math.max(cz0, cz1) * 16 + 15;
  const rx0 = Math.floor((loX - spec.reach) / cellBlocks);
  const rx1 = Math.floor((hiX + spec.reach) / cellBlocks);
  const rz0 = Math.floor((loZ - spec.reach) / cellBlocks);
  const rz1 = Math.floor((hiZ + spec.reach) / cellBlocks);

  const out: MonolithPlacement[] = [];
  for (let rz = rz0; rz <= rz1; rz++) {
    for (let rx = rx0; rx <= rx1; rx++) {
      const p = monolithAtRegion(seed, dim, rx, rz, gen);
      if (!p) continue;
      if (
        p.x + p.reach < loX ||
        p.x - p.reach > hiX ||
        p.z + p.reach < loZ ||
        p.z - p.reach > hiZ
      ) {
        continue;
      }
      out.push(p);
    }
  }
  out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return out;
}

/** Nearest monolith arena in `dim` to world (x, z), searching ring-by-ring outward. */
export function nearestMonolith(
  seed: number,
  dim: number,
  x: number,
  z: number,
  maxRings = 24,
  gen: number = GEN,
): MonolithPlacement | null {
  if (gen < MONOLITH_SINCE_GEN) return null;
  const kind = monolithKindForDim(dim);
  if (!kind) return null;
  const spec = MONOLITH_SPECS[kind];
  const cellBlocks = spec.cell * 16;
  const rx0 = Math.floor(x / cellBlocks);
  const rz0 = Math.floor(z / cellBlocks);

  let best: MonolithPlacement | null = null;
  let bestDistSq = Infinity;
  for (let ring = 0; ring <= maxRings; ring++) {
    for (let dz = -ring; dz <= ring; dz++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const p = monolithAtRegion(seed, dim, rx0 + dx, rz0 + dz, gen);
        if (!p) continue;
        const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d2 < bestDistSq || (d2 === bestDistSq && best !== null && p.id < best.id)) {
          bestDistSq = d2;
          best = p;
        }
      }
    }
    if (best && bestDistSq <= (ring * cellBlocks) ** 2) break;
  }
  return best;
}

// ---- Local writing helpers ----------------------------------------------------------

function setLocal(w: ChunkWriter, p: MonolithPlacement, dx: number, dy: number, dz: number, id: number): void {
  if (Math.abs(dx) > p.reach || Math.abs(dz) > p.reach) return;
  const wy = p.y + dy;
  if (wy < 1 || wy > BUILD_MAX) return;
  w.set(p.x + dx, wy, p.z + dz, id);
}

function setChest(w: ChunkWriter, x: number, y: number, z: number, lootTable: string): void {
  if (y < 1 || y > BUILD_MAX) return;
  w.set(x, y, z, B.chest);
  w.ent(x, y, z, 'chest', lootTable);
}

function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// ---- 1. Hollow: Brimstone Sanctuary (dim 1) -----------------------------------------

function brimstoneDomeAirH(r: number): number {
  if (r > 16) return 0;
  const t = Math.min(1, r / 16);
  return Math.round(11 + 11 * Math.sqrt(Math.max(0, 1 - t * t))); // 22 at center -> 11 at rim
}

function brimstoneOuterShellH(r: number): number {
  if (r > 18) return 0;
  const t = Math.min(1, r / 18);
  return Math.round(11 + 13 * Math.sqrt(Math.max(0, 1 - t * t))); // 24 at center -> 11 at outer shell
}

// 5 non-southern radial ember channel unit vectors (60°, 120°, 180°, 240°, 300° from +z)
const BRIMSTONE_CHANNEL_DIRS: readonly [number, number][] = [
  [Math.sin(Math.PI / 3), Math.cos(Math.PI / 3)],         // SE
  [Math.sin((2 * Math.PI) / 3), Math.cos((2 * Math.PI) / 3)], // NE
  [0, -1],                                                 // N
  [Math.sin((4 * Math.PI) / 3), Math.cos((4 * Math.PI) / 3)], // NW
  [Math.sin((5 * Math.PI) / 3), Math.cos((5 * Math.PI) / 3)], // SW
];

const BRIMSTONE_COLUMN_ANGLES: readonly number[] = [
  Math.PI / 6,
  Math.PI / 2,
  (5 * Math.PI) / 6,
  (7 * Math.PI) / 6,
  (3 * Math.PI) / 2,
  (11 * Math.PI) / 6,
];

function isOnRibAngle(dx: number, dz: number, tolRad: number): boolean {
  const ang = Math.atan2(dx, dz); // measured from +z to match column angles
  for (let i = 0; i < BRIMSTONE_COLUMN_ANGLES.length; i++) {
    if (angleDiff(ang, BRIMSTONE_COLUMN_ANGLES[i]) <= tolRad) return true;
  }
  return false;
}

function buildBrimstoneSanctuary(w: ChunkWriter, p: MonolithPlacement, seed: number): void {
  const span = 18;
  const minDx = Math.max(-span, w.ox - p.x);
  const maxDx = Math.min(span, w.ox + 15 - p.x);
  const minDz = Math.max(-span, w.oz - p.z);
  const maxDz = Math.min(span, w.oz + 15 - p.z);

  // Pass 1: Vaulted domed chamber, 2-block structural rock shell, solid 5-block foundation, and tiered floor
  for (let dz = minDz; dz <= maxDz; dz++) {
    for (let dx = minDx; dx <= maxDx; dx++) {
      const r = Math.hypot(dx, dz);
      if (r > 18) continue;

      const wx = p.x + dx;
      const wz = p.z + dz;
      const airH = brimstoneDomeAirH(r);
      const outerH = brimstoneOuterShellH(r);
      const onRib = r > 3.5 && isOnRibAngle(dx, dz, r > 12 ? 0.08 : 0.12);

      // Solid 5-block deep foundation below plaza (dy = -5 .. -1)
      for (let dy = -5; dy <= -1; dy++) {
        const mat = dy <= -3
          ? (hash01(wx, p.y + dy, wz, seed) < 0.28 ? B.deepstone : B.gloomstone)
          : (hash01(wx, p.y + dy, wz, seed) < 0.16 ? B.scoria : B.deepstone);
        setLocal(w, p, dx, dy, dz, mat);
      }

      // Carve interior vault air (dy = 1 .. airH) and seal outer structural shell (dy = airH+1 .. outerH)
      for (let dy = 1; dy <= outerH; dy++) {
        if (dy <= airH) {
          setLocal(w, p, dx, dy, dz, 0);
        } else {
          const isInnerSurface = dy === airH + 1 || r > 15.6;
          let shellBlock = B.gloomstone;
          if (isInnerSurface) {
            if (r <= 1.2 && dy === airH + 1) {
              shellBlock = B.crystal_amber; // vault apex keystone
            } else if (r >= 4.2 && r <= 5.2 && dy === airH + 1) {
              shellBlock = B.nightglass; // oculus ring
            } else if (onRib) {
              shellBlock = (dy % 3 === 0) ? B.scoria : B.nightglass;
            } else if (r > 15.6 && r <= 16.9 && dy === 5 && (Math.abs(dx) === 0 || Math.abs(dz) === 0 || hash01(wx, dy, wz, seed) < 0.08)) {
              shellBlock = B.crystal_amber; // recessed warm wall sconces
            } else {
              const h = hash01(wx, p.y + dy, wz, seed);
              shellBlock = h < 0.22 ? B.scoria : h < 0.58 ? B.deepstone : B.gloomstone;
            }
          } else {
            shellBlock = hash01(wx, p.y + dy, wz, seed) < 0.35 ? B.deepstone : B.gloomstone;
          }
          setLocal(w, p, dx, dy, dz, shellBlock);
        }
      }

      // Base floor at dy = 0
      if (r <= 16) {
        let floorBlock = B.deepstone;
        const h = hash01(wx, p.y, wz, seed);
        if (r <= 12.5) {
          // Inner combat plaza with inlaid nightglass geometric rings & southern processional runner
          const onInnerRing = Math.abs(r - 4.0) <= 0.45 || Math.abs(r - 10.2) <= 0.45;
          const onSouthRunner = Math.abs(dx) <= 1 && dz >= 3 && dz <= 12;
          if (onSouthRunner) {
            floorBlock = Math.abs(dx) === 1 && dz % 2 === 0 ? B.deepstone : B.wardstone;
          } else if (onInnerRing) {
            floorBlock = B.nightglass;
          } else if (h < 0.22) {
            floorBlock = B.scoria;
          } else {
            floorBlock = B.deepstone;
          }
        } else {
          floorBlock = B.deepstone;
        }
        setLocal(w, p, dx, 0, dz, floorBlock);
      } else {
        // Outer wall base at dy = 0
        setLocal(w, p, dx, 0, dz, B.gloomstone);
      }

      // Outer ceremonial gallery ring (12.5 < r <= 15.8) stepped up +1 (dy = 1)
      if (r > 12.5 && r <= 15.8) {
        const isSouthEntry = Math.abs(dx) <= 2 && dz > 10;
        const isChestAlcove = Math.abs(dz) <= 2 && Math.abs(dx) >= 12 && Math.abs(dx) <= 15;
        if (!isSouthEntry) {
          let galBlock = B.deepstone;
          if (isChestAlcove) {
            galBlock = Math.abs(dx) === 13 && dz === 0 ? B.gilded_bricks : B.wardstone;
          } else if (r <= 13.5) {
            galBlock = onRib ? B.nightglass : B.wardstone;
          } else if (onRib) {
            galBlock = B.nightglass;
          } else if (hash01(wx, p.y + 1, wz, seed) < 0.2) {
            galBlock = B.scoria;
          }
          setLocal(w, p, dx, 1, dz, galBlock);

          // Low sculpted parapet accents along outer rim (14.6 < r <= 15.6)
          if (r > 14.6 && r <= 15.6 && !isChestAlcove) {
            const crenel = ((Math.abs(dx) + Math.abs(dz)) & 1) === 0;
            if (crenel || onRib) {
              setLocal(w, p, dx, 2, dz, onRib ? B.nightglass : B.scoria);
            }
          }
        }
      }
    }
  }

  // Pass 2: Recessed Magma / Ember Channels (5 radial mid-spokes + twin southern walkway ember troughs)
  // Guaranteed ZERO lava inside central r <= 3.5 and southern entry strip (|dx| <= 2, dz in [3..12])
  for (let dz = minDz; dz <= maxDz; dz++) {
    for (let dx = minDx; dx <= maxDx; dx++) {
      const r = Math.hypot(dx, dz);
      if (r <= 3.5 || r > 10.6) continue;
      // Keep southern entry corridor around standX/standZ 100% solid stone
      if (Math.abs(dx) <= 2 && dz >= 3 && dz <= 12) continue;

      let inChannel = false;
      let inCurb = false;
      let isCrossing = false;

      // 5 radial channels between columns
      for (let i = 0; i < BRIMSTONE_CHANNEL_DIRS.length; i++) {
        const [ux, uz] = BRIMSTONE_CHANNEL_DIRS[i];
        const proj = dx * ux + dz * uz;
        if (proj < 4.0 || proj > 9.8) continue;
        const perp = Math.abs(dx * -uz + dz * ux);
        if (perp <= 0.55) {
          inChannel = true;
          if (proj >= 6.4 && proj <= 7.6) isCrossing = true;
        } else if (perp <= 1.45 && proj >= 4.2 && proj <= 9.6) {
          inCurb = true;
        }
      }

      // Twin ember channels flanking the southern ceremonial entry walkway (|dx| === 3, dz = 5..9)
      if (Math.abs(dx) === 3 && dz >= 5 && dz <= 9) {
        inChannel = true;
        if (dz === 7) isCrossing = true;
      } else if (Math.abs(dx) === 4 && dz >= 5 && dz <= 9) {
        inCurb = true;
      }

      if (inChannel) {
        setLocal(w, p, dx, -2, dz, B.deepstone);
        setLocal(w, p, dx, -1, dz, B.lava);
        setLocal(w, p, dx, 0, dz, isCrossing ? B.ash_glass : 0);
      } else if (inCurb) {
        setLocal(w, p, dx, 0, dz, B.nightglass);
      }
    }
  }

  // Guarantee solid southern entry curb along |dx| === 2, dz = 5..9 (no lava)
  for (let dz = 5; dz <= 9; dz++) {
    setLocal(w, p, -2, 0, dz, B.nightglass);
    setLocal(w, p, 2, 0, dz, B.nightglass);
  }

  // Pass 3: Subtle hanging sporelamp / amber-crystal rim lights at 6 mid-angles (r = 14)
  for (let i = 0; i < 6; i++) {
    const a = i * (Math.PI / 3);
    const lx = Math.round(Math.sin(a) * 14);
    const lz = Math.round(Math.cos(a) * 14);
    const ceilY = brimstoneDomeAirH(Math.hypot(lx, lz));
    if (ceilY >= 12) {
      setLocal(w, p, lx, ceilY, lz, B.nightglass);
      setLocal(w, p, lx, ceilY - 1, lz, i % 2 === 0 ? B.sporelamp : B.crystal_amber);
    }
  }

  // Pass 4: 6 Ringed Sculptural Basalt-Obsidian Columns (columnRadius = 11)
  for (const col of p.columns) {
    const cdx = col.x - p.x;
    const cdz = col.z - p.z;
    const h = col.height;
    // Direction pointing inward toward central altar for recessed amber ember seam
    const inX = Math.abs(cdx) >= Math.abs(cdz) ? -Math.sign(cdx) : 0;
    const inZ = Math.abs(cdz) > Math.abs(cdx) ? -Math.sign(cdz) : 0;

    // 3x3 stepped plinth at dy = 1 + guaranteed solid base at dy = 0
    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        setLocal(w, p, cdx + ox, 0, cdz + oz, B.deepstone);
        const corner = Math.abs(ox) === 1 && Math.abs(oz) === 1;
        setLocal(w, p, cdx + ox, 1, cdz + oz, corner ? B.deepstone : B.nightglass);
      }
    }

    // Main shaft (dy = 2 .. h - 2)
    for (let dy = 2; dy <= h - 2; dy++) {
      const band = dy % 3 === 0;
      setLocal(w, p, cdx, dy, cdz, band ? B.scoria : B.nightglass);
      // Buttress ribs on lower shaft
      if (dy <= 4) {
        setLocal(w, p, cdx + 1, dy, cdz, B.deepstone);
        setLocal(w, p, cdx - 1, dy, cdz, B.deepstone);
        setLocal(w, p, cdx, dy, cdz + 1, B.deepstone);
        setLocal(w, p, cdx, dy, cdz - 1, B.deepstone);
      }
      // Inward-facing glowing amber ember inlay
      if (dy === 3 || dy === 5 || dy === 7) {
        setLocal(w, p, cdx + inX, dy, cdz + inZ, B.crystal_amber);
      }
    }

    // Stepped flared capital at dy = h - 1 and dy = h
    setLocal(w, p, cdx, h - 1, cdz, B.nightglass);
    setLocal(w, p, cdx + 1, h - 1, cdz, B.deepstone);
    setLocal(w, p, cdx - 1, h - 1, cdz, B.deepstone);
    setLocal(w, p, cdx, h - 1, cdz + 1, B.deepstone);
    setLocal(w, p, cdx, h - 1, cdz - 1, B.deepstone);

    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        const isCenter = ox === 0 && oz === 0;
        setLocal(w, p, cdx + ox, h, cdz + oz, isCenter ? B.gilded_bricks : B.nightglass);
      }
    }

    // Crowning ember beacon + inward crystal accent
    setLocal(w, p, cdx, h + 1, cdz, B.hearth_brazier);
    setLocal(w, p, cdx + inX, h + 1, cdz + inZ, B.crystal_amber);
  }

  // Pass 5: Central Stepped Altar Dais (r <= 3)
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const r = Math.hypot(dx, dz);
      if (r <= 3.1) {
        // Ensure solid stone under central dais
        setLocal(w, p, dx, 0, dz, B.nightglass);
        setLocal(w, p, dx, -1, dz, B.deepstone);
      }
      if (r <= 2.65) {
        const diag = Math.abs(dx) === 2 && Math.abs(dz) === 2;
        const rim = r >= 1.9;
        setLocal(w, p, dx, 1, dz, diag ? B.gilded_bricks : rim ? B.nightglass : B.cairn_base);
      }
      if (r <= 1.25) {
        setLocal(w, p, dx, 2, dz, dx === 0 && dz === 0 ? B.cairn_base : B.nightglass);
      }
    }
  }
  // Central hearth brazier focus + 4 diagonal amber crystals on dais corners
  setLocal(w, p, 0, 3, 0, B.hearth_brazier);
  setLocal(w, p, -2, 2, -2, B.crystal_amber);
  setLocal(w, p, 2, 2, -2, B.crystal_amber);
  setLocal(w, p, -2, 2, 2, B.crystal_amber);
  setLocal(w, p, 2, 2, 2, B.crystal_amber);

  // Pass 6: Dual `hollow_obelisk` Treasure Chests on opposite raised alcoves, flanked by lanterns
  for (const [cx, cy, cz, table] of p.chests) {
    const cdx = cx - p.x;
    const cdz = cz - p.z;
    // Guaranteed solid floor beneath & clear air above
    setLocal(w, p, cdx, 1, cdz, B.gilded_bricks);
    setLocal(w, p, cdx, 1, cdz - 1, B.wardstone);
    setLocal(w, p, cdx, 1, cdz + 1, B.wardstone);
    for (let dy = 2; dy <= 7; dy++) {
      setLocal(w, p, cdx, dy, cdz, 0);
      setLocal(w, p, cdx, dy, cdz - 1, 0);
      setLocal(w, p, cdx, dy, cdz + 1, 0);
    }
    setChest(w, cx, cy, cz, table);
    setLocal(w, p, cdx, 2, cdz - 1, B.lantern);
    setLocal(w, p, cdx, 2, cdz + 1, B.lantern);
  }

  // Pass 7: Guarantee safe stand spot (standX, standY, standZ) = (x, y+1, z+7) & clear sightline
  setLocal(w, p, 0, -1, 7, B.deepstone);
  setLocal(w, p, 0, 0, 7, B.wardstone);
  for (let dy = 1; dy <= 14; dy++) {
    setLocal(w, p, 0, dy, 7, 0);
  }
}

// ---- 2. Rift: Astral Monolith Arena (dim 2) -----------------------------------------

const RIFT_PYLON_ANGLES: readonly number[] = [
  Math.PI / 8,
  (3 * Math.PI) / 8,
  (5 * Math.PI) / 8,
  (7 * Math.PI) / 8,
  (9 * Math.PI) / 8,
  (11 * Math.PI) / 8,
  (13 * Math.PI) / 8,
  (15 * Math.PI) / 8,
];

function isOnPylonAngle(dx: number, dz: number, tolRad: number): boolean {
  const ang = Math.atan2(dz, dx);
  for (let i = 0; i < RIFT_PYLON_ANGLES.length; i++) {
    if (angleDiff(ang, RIFT_PYLON_ANGLES[i]) <= tolRad) return true;
  }
  return false;
}

function buildAstralMonolithArena(w: ChunkWriter, p: MonolithPlacement, seed: number): void {
  const span = 22;
  const minDx = Math.max(-span, w.ox - p.x);
  const maxDx = Math.min(span, w.ox + 15 - p.x);
  const minDz = Math.max(-span, w.oz - p.z);
  const maxDz = Math.min(span, w.oz + 15 - p.z);

  // Pass 1: Clear open sky envelope, sculpt floating dark-slate hull, flat combat arena floor & fractured rim walkways
  for (let dz = minDz; dz <= maxDz; dz++) {
    for (let dx = minDx; dx <= maxDx; dx++) {
      const r = Math.hypot(dx, dz);
      if (r > 22) continue;

      const wx = p.x + dx;
      const wz = p.z + dz;

      // Clear open Rift sky above the arena (dy = 1 .. 26)
      for (let dy = 1; dy <= 26; dy++) {
        setLocal(w, p, dx, dy, dz, 0);
      }

      // Faceted octagonal-circular radius for sleek dark-slate underside hull
      const octR = Math.max(Math.abs(dx), Math.abs(dz), (Math.abs(dx) + Math.abs(dz)) * 0.70710678);
      const hullR = r * 0.65 + octR * 0.35;
      const onPylonRay = r > 2 && isOnPylonAngle(dx, dz, 0.085);

      // Tapered floating hull beneath (dy = -1 .. -8)
      const layerRadii = [17.5, 15.8, 13.6, 11.2, 8.6, 6.2, 4.0, 2.2];
      for (let k = 0; k < layerRadii.length; k++) {
        const dy = -(k + 1);
        const maxR = layerRadii[k];
        if (hullR <= maxR) {
          const isEdge = hullR > maxR - 1.3;
          let mat: number;
          if (isEdge && onPylonRay && k >= 1 && k <= 6) {
            mat = k % 2 === 0 ? B.crystal_violet : B.nightglass;
          } else if (isEdge) {
            mat = k % 2 === 0 ? B.nightglass : B.deepstone;
          } else if (k === 7) {
            mat = r <= 1.1 ? B.crystal_violet : B.nightglass;
          } else {
            const h = hash01(wx, p.y + dy, wz, seed);
            mat = h < 0.25 ? B.riftstone : h < 0.55 ? B.nightglass : B.deepstone;
          }
          setLocal(w, p, dx, dy, dz, mat);
        }
      }

      // Flat combat-ready arena floor at exact dy = 0 (r <= 17)
      if (r <= 17) {
        let floorBlock = B.deepstone;
        const onInnerStarRing = Math.abs(r - 8.0) <= 0.48;
        const onOuterStarRing = Math.abs(r - 12.5) <= 0.45;
        const onWardBand = (r >= 4.4 && r <= 5.2) || (r >= 13.7 && r <= 14.4);
        const onCardinal = (dx === 0 || dz === 0) && r >= 3.5 && r <= 16.5;

        if (onInnerStarRing) {
          if (Math.abs(dx) <= 1 || Math.abs(dz) <= 1) {
            floorBlock = B.prism_crystal;
          } else if (onPylonRay) {
            floorBlock = B.crystal_violet;
          } else {
            floorBlock = B.storm_block;
          }
        } else if (onOuterStarRing) {
          floorBlock = onPylonRay
            ? B.crystal_violet
            : ((Math.abs(dx) + Math.abs(dz)) & 1) === 0
              ? B.storm_block
              : B.nightglass;
        } else if (onCardinal) {
          const distInt = Math.max(Math.abs(dx), Math.abs(dz));
          floorBlock = distInt % 3 === 0 ? B.prism_crystal : B.wardstone;
        } else if (onWardBand) {
          floorBlock = onPylonRay ? B.nightglass : B.wardstone;
        } else if (r >= 16.0) {
          floorBlock = ((Math.abs(dx) + Math.abs(dz)) & 1) === 0 ? B.nightglass : B.wardstone;
        } else {
          // Geometric dark-slate & obsidian floor tessellation
          const checker = ((Math.floor(dx / 2) + Math.floor(dz / 2)) & 1) === 0;
          const h = hash01(wx, p.y, wz, seed);
          floorBlock = checker ? (h < 0.35 ? B.nightglass : B.deepstone) : (h < 0.12 ? B.wardstone : B.deepstone);
        }
        setLocal(w, p, dx, 0, dz, floorBlock);
      } else if (r <= 20.2) {
        // Fractured starlight rim walkways (17 < r <= 20) & cantilevered pylon/cardinal bastions
        const ang = Math.atan2(dz, dx);
        const nearCardinal =
          angleDiff(ang, 0) <= 0.18 ||
          angleDiff(ang, Math.PI) <= 0.18 ||
          angleDiff(ang, Math.PI / 2) <= 0.14 ||
          angleDiff(ang, -Math.PI / 2) <= 0.14;
        const nearPylon = isOnPylonAngle(dx, dz, 0.14);

        if (nearPylon || nearCardinal) {
          // Solid cantilevered rim bastion
          const rimOuter = r >= 19.1;
          const rimBlock = rimOuter
            ? (nearCardinal ? B.prism_crystal : B.crystal_cyan)
            : ((Math.abs(dx) + Math.abs(dz)) & 1) === 0
              ? B.nightglass
              : B.wardstone;
          setLocal(w, p, dx, 0, dz, rimBlock);
          if (r <= 19.3) setLocal(w, p, dx, -1, dz, B.nightglass);
          if (r <= 18.4) setLocal(w, p, dx, -2, dz, B.deepstone);
        } else {
          // Fractured luminous starlight walkway bridges between bastions
          const fractureHash = hash01(wx, p.y + 7, wz, seed);
          const onInnerWalk = r <= 18.2;
          const onStarBridge = r > 18.2 && r <= 19.4 && (Math.sin(ang * 16) > -0.15 || fractureHash < 0.45);
          if (onInnerWalk) {
            setLocal(w, p, dx, 0, dz, fractureHash < 0.25 ? B.crystal_cyan : B.wardstone);
            if (fractureHash < 0.55) setLocal(w, p, dx, -1, dz, B.nightglass);
          } else if (onStarBridge) {
            setLocal(w, p, dx, 0, dz, fractureHash < 0.35 ? B.prism_crystal : B.nightglass);
          }
        }
      }
    }
  }

  // Pass 2: Hanging central crystal keel spire (dy = -9 .. -11)
  setLocal(w, p, 0, -9, 0, B.prism_crystal);
  setLocal(w, p, 1, -9, 0, B.crystal_violet);
  setLocal(w, p, -1, -9, 0, B.crystal_violet);
  setLocal(w, p, 0, -9, 1, B.crystal_violet);
  setLocal(w, p, 0, -9, -1, B.crystal_violet);
  setLocal(w, p, 0, -10, 0, B.prism_crystal);
  setLocal(w, p, 0, -11, 0, B.crystal_violet);

  // Pass 3: 8 Towering Peripheral Obsidian-and-Prism Monolith Pylons (columnRadius = 16)
  for (let i = 0; i < p.columns.length; i++) {
    const col = p.columns[i];
    const cdx = col.x - p.x;
    const cdz = col.z - p.z;
    const h = col.height;
    // Inward-facing cardinal direction toward center (0, 0) for starlight core seam
    const inX = Math.abs(cdx) >= Math.abs(cdz) ? -Math.sign(cdx) : 0;
    const inZ = Math.abs(cdz) > Math.abs(cdx) ? -Math.sign(cdz) : 0;
    const outX = -inX;
    const outZ = -inZ;
    // Perpendicular tangent axis for flanking buttresses
    const tanX = inZ !== 0 ? 1 : 0;
    const tanZ = inX !== 0 ? 1 : 0;

    // Solid cantilevered base & hanging crystal tip beneath pylon
    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        setLocal(w, p, cdx + ox, 0, cdz + oz, B.nightglass);
        setLocal(w, p, cdx + ox, -1, cdz + oz, B.deepstone);
        if (Math.abs(ox) + Math.abs(oz) <= 1) {
          setLocal(w, p, cdx + ox, -2, cdz + oz, B.nightglass);
        }
        // Stepped 3x3 plinth at dy = 1
        const corner = Math.abs(ox) === 1 && Math.abs(oz) === 1;
        setLocal(w, p, cdx + ox, 1, cdz + oz, corner ? B.deepstone : B.nightglass);
      }
    }
    setLocal(w, p, cdx, -3, cdz, i % 2 === 0 ? B.crystal_violet : B.crystal_cyan);

    // Tapered monolith obelisk shaft (dy = 2 .. h - 2)
    const halfH = Math.floor(h / 2);
    for (let dy = 2; dy <= h - 2; dy++) {
      // Main obsidian spine
      setLocal(w, p, cdx, dy, cdz, dy <= 3 ? B.deepstone : B.nightglass);
      // Recessed vertical luminous starlight core seam on inward face
      const seamMat = dy % 2 === 0 ? B.crystal_violet : B.prism_crystal;
      setLocal(w, p, cdx + inX, dy, cdz + inZ, seamMat);
      // Outer backing rib up to 2/3 height
      if (dy <= h - 4) {
        setLocal(w, p, cdx + outX, dy, cdz + outZ, dy % 3 === 0 ? B.deepstone : B.nightglass);
      }
      // Flanking wing buttresses on lower half
      if (dy <= halfH) {
        setLocal(w, p, cdx + tanX, dy, cdz + tanZ, dy === halfH ? B.wardstone : B.deepstone);
        setLocal(w, p, cdx - tanX, dy, cdz - tanZ, dy === halfH ? B.wardstone : B.deepstone);
      }
    }

    // Stepped pinnacle (dy = h - 1 and dy = h)
    setLocal(w, p, cdx, h - 1, cdz, B.prism_crystal);
    setLocal(w, p, cdx + inX, h - 1, cdz + inZ, B.crystal_violet);
    setLocal(w, p, cdx, h, cdz, i % 2 === 1 ? B.prism_crystal : B.nightglass);
  }

  // Pass 4: Central Boss-Summon Dais (r <= 3)
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const r = Math.hypot(dx, dz);
      if (r <= 3.05) {
        const diagRune = Math.abs(dx) === 2 && Math.abs(dz) === 2;
        const rim = r >= 2.2;
        setLocal(w, p, dx, 1, dz, diagRune ? B.prism_crystal : rim ? B.nightglass : B.wardstone);
      }
      if (r <= 1.25) {
        setLocal(w, p, dx, 2, dz, dx === 0 && dz === 0 ? B.prism_crystal : B.wardstone);
      }
    }
  }
  // Subtle obsidian corner inlays around upper dais step
  setLocal(w, p, -1, 1, -1, B.nightglass);
  setLocal(w, p, 1, 1, -1, B.nightglass);
  setLocal(w, p, -1, 1, 1, B.nightglass);
  setLocal(w, p, 1, 1, 1, B.nightglass);

  // Pass 5: Dual `rift_monolith` Relic Chests on opposite outer cardinal rim shrines
  for (const [cx, cy, cz, table] of p.chests) {
    const cdx = cx - p.x;
    const cdz = cz - p.z;
    const sgn = Math.sign(cdx); // -1 or +1
    // Solid cantilevered shrine deck beneath chest
    for (let oz = -2; oz <= 2; oz++) {
      for (let ox = -1; ox <= 2; ox++) {
        const lx = cdx + ox * sgn;
        const lz = cdz + oz;
        setLocal(w, p, lx, 0, lz, ox === 0 && oz === 0 ? B.wardstone : B.nightglass);
        setLocal(w, p, lx, -1, lz, B.deepstone);
        if (Math.abs(oz) <= 1 && ox <= 1) {
          setLocal(w, p, lx, -2, lz, B.nightglass);
        }
      }
    }
    // Clear air above chest and place relic chest + entity
    for (let dy = 1; dy <= 8; dy++) {
      setLocal(w, p, cdx, dy, cdz, 0);
    }
    setChest(w, cx, cy, cz, table);

    // Flanking sleek crystal pillars at z - 2 and z + 2
    for (const fz of [-2, 2]) {
      setLocal(w, p, cdx, 1, cdz + fz, B.nightglass);
      setLocal(w, p, cdx, 2, cdz + fz, B.crystal_violet);
      setLocal(w, p, cdx, 3, cdz + fz, B.prism_crystal);
    }
    // Backstop monolith spire behind chest
    const bx = cdx + 2 * sgn;
    setLocal(w, p, bx, 1, cdz, B.nightglass);
    setLocal(w, p, bx, 2, cdz, B.nightglass);
    setLocal(w, p, bx, 3, cdz, B.crystal_violet);
    setLocal(w, p, bx, 4, cdz, B.prism_crystal);
  }

  // Pass 6: Guarantee safe stand spot (standX, standY, standZ) = (x, y+1, z+11) & unobstructed open sky
  setLocal(w, p, 0, -1, 11, B.deepstone);
  setLocal(w, p, 0, 0, 11, B.wardstone);
  for (let dy = 1; dy <= 20; dy++) {
    setLocal(w, p, 0, dy, 11, 0);
  }
}

// ---- Public chunk stamping entrypoints ----------------------------------------------

/** Build a single Hollow or Rift monolith arena placement into ChunkWriter `w`. */
export function buildMonolith(w: ChunkWriter, p: MonolithPlacement, seed: number): void {
  if (p.kind === 'brimstone_sanctuary') {
    buildBrimstoneSanctuary(w, p, seed);
  } else {
    buildAstralMonolithArena(w, p, seed);
  }
}

/** Stamp all Hollow (dim 1) or Rift (dim 2) monolith arenas overlapping chunk (cx, cz) into `w`. */
export function placeMonolithsInChunk(
  w: ChunkWriter,
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  gen: number = GEN,
): void {
  if ((dim !== 1 && dim !== 2) || gen < MONOLITH_SINCE_GEN) return;
  const placements = monolithsInRegion(seed, dim, cx, cz, cx, cz, gen);
  for (const p of placements) {
    buildMonolith(w, p, seed);
  }
}
