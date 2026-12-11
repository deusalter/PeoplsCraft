// Multi-room procedural dungeon complexes across all three dimensions.
// Each complex uses a deterministic coarse region grid, clears spawn (>= 88 blocks),
// existing structures/sites, biome landmarks, and sibling dungeons, and builds three
// interconnected architectural chambers culminating in a puzzle-sealed treasure vault.
import { SEA } from '../../core/constants';
import { hash01 } from '../../core/noise';
import { B } from '../../data/blocks';
import { BIOME } from '../../data/biomes';
import type { Climate } from './climate';
import { isLandmarkNear } from './landmarks';
import { skyOf } from './sky';
import type { ChunkWriter } from './types';

export type DungeonKind =
  | 'seam_catacomb'
  | 'sun_reliquary'
  | 'ashen_sanctum'
  | 'celestial_citadel';

export const DUNGEON_KINDS: readonly DungeonKind[] = [
  'seam_catacomb',
  'sun_reliquary',
  'ashen_sanctum',
  'celestial_citadel',
] as const;

export interface DungeonRoomBounds {
  id: 'entry' | 'nave' | 'vault';
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  cx: number;
  cy: number;
  cz: number;
}

export interface DungeonSpec {
  kind: DungeonKind;
  dim: 0 | 1 | 2;
  cell: number;
  chance: number;
  reach: number;
  salt: number;
  vaultLoot: string;
  supplyLoot: string;
  biomes?: readonly number[];
  maxSlope?: number;
}

export interface DungeonPlacement {
  kind: DungeonKind;
  x: number;
  y: number;
  z: number;
  surfaceY: number;
  dim: 0 | 1 | 2;
  dir: 0 | 1 | 2 | 3;
  reach: number;
  vaultLoot: string;
  rooms: [DungeonRoomBounds, DungeonRoomBounds, DungeonRoomBounds];
  vaultDoor: [number, number, number];
  altarPos: [number, number, number];
  chests: [number, number, number, string][];
}

export type DungeonBlockCheck = (x: number, z: number, radius: number, dim: number) => boolean;

/** Minimum horizontal distance from overworld spawn to any dungeon complex. */
export const DUNGEON_SPAWN_CLEAR = 88;
/** Minimum generator version that stamps multi-room dungeon complexes. */
export const DUNGEON_SINCE_GEN = 3;

const CATACOMB_BIOMES: readonly number[] = [
  BIOME.crags,
  BIOME.peaks,
  BIOME.forest,
  BIOME.plains,
  BIOME.taiga,
  BIOME.swamp,
  BIOME.palewood,
  BIOME.bloomvale,
];

const RELIQUARY_BIOMES: readonly number[] = [BIOME.desert, BIOME.savanna];

export const DUNGEON_SPECS: Record<DungeonKind, DungeonSpec> = {
  seam_catacomb: {
    kind: 'seam_catacomb',
    dim: 0,
    cell: 26,
    chance: 0.65,
    reach: 28,
    salt: 701,
    vaultLoot: 'dungeon_catacomb',
    supplyLoot: 'dungeon',
    biomes: CATACOMB_BIOMES,
    maxSlope: 14,
  },
  sun_reliquary: {
    kind: 'sun_reliquary',
    dim: 0,
    cell: 26,
    chance: 0.8,
    reach: 28,
    salt: 709,
    vaultLoot: 'dungeon_reliquary',
    supplyLoot: 'sand',
    biomes: RELIQUARY_BIOMES,
    maxSlope: 14,
  },
  ashen_sanctum: {
    kind: 'ashen_sanctum',
    dim: 1,
    cell: 20,
    chance: 0.72,
    reach: 28,
    salt: 719,
    vaultLoot: 'dungeon_sanctum',
    supplyLoot: 'hollow',
  },
  celestial_citadel: {
    kind: 'celestial_citadel',
    dim: 2,
    cell: 20,
    chance: 0.76,
    reach: 28,
    salt: 727,
    vaultLoot: 'dungeon_citadel',
    supplyLoot: 'rift',
  },
};

// ---- Coordinate rotation & local writer ---------------------------------------------

function rotateXZ(lx: number, lz: number, dir: 0 | 1 | 2 | 3): [number, number] {
  switch (dir) {
    case 0: return [lx, lz];
    case 1: return [-lz, lx];
    case 2: return [-lx, -lz];
    case 3: return [lz, -lx];
  }
}

function toWorldPoint(
  ox: number,
  oy: number,
  oz: number,
  dir: 0 | 1 | 2 | 3,
  lx: number,
  ly: number,
  lz: number,
): [number, number, number] {
  const [dx, dz] = rotateXZ(lx, lz, dir);
  return [ox + dx, oy + ly, oz + dz];
}

function transformRoom(
  id: 'entry' | 'nave' | 'vault',
  ox: number,
  oy: number,
  oz: number,
  dir: 0 | 1 | 2 | 3,
  lx0: number,
  ly0: number,
  lz0: number,
  lx1: number,
  ly1: number,
  lz1: number,
): DungeonRoomBounds {
  const [ax, az] = rotateXZ(lx0, lz0, dir);
  const [bx, bz] = rotateXZ(lx1, lz1, dir);
  const x0 = ox + Math.min(ax, bx);
  const x1 = ox + Math.max(ax, bx);
  const z0 = oz + Math.min(az, bz);
  const z1 = oz + Math.max(az, bz);
  const y0 = oy + ly0;
  const y1 = oy + ly1;
  return {
    id,
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
    cx: Math.round((x0 + x1) * 0.5),
    cy: Math.round((y0 + y1) * 0.5),
    cz: Math.round((z0 + z1) * 0.5),
  };
}

interface LocalWriter {
  set(lx: number, ly: number, lz: number, id: number): void;
  fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number): void;
  chest(lx: number, ly: number, lz: number, table: string): void;
  crate(lx: number, ly: number, lz: number, table: string): void;
  nest(lx: number, ly: number, lz: number, mob: string): void;
}

function makeLocalWriter(w: ChunkWriter, ox: number, oy: number, oz: number, dir: 0 | 1 | 2 | 3): LocalWriter {
  const set = (lx: number, ly: number, lz: number, id: number): void => {
    const [dx, dz] = rotateXZ(lx, lz, dir);
    w.set(ox + dx, oy + ly, oz + dz, id);
  };
  const fill = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number): void => {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const [dx, dz] = rotateXZ(x, z, dir);
        const wx = ox + dx, wz = oz + dz;
        if (!w.inside(wx, oy + y0, wz) && !w.inside(wx, oy + y1, wz)) continue;
        for (let y = y0; y <= y1; y++) w.set(wx, oy + y, wz, id);
      }
    }
  };
  const chest = (lx: number, ly: number, lz: number, table: string): void => {
    const [dx, dz] = rotateXZ(lx, lz, dir);
    const wx = ox + dx, wy = oy + ly, wz = oz + dz;
    w.set(wx, wy, wz, B.chest);
    w.ent(wx, wy, wz, 'chest', table);
  };
  const crate = (lx: number, ly: number, lz: number, table: string): void => {
    const [dx, dz] = rotateXZ(lx, lz, dir);
    const wx = ox + dx, wy = oy + ly, wz = oz + dz;
    w.set(wx, wy, wz, B.crate);
    w.ent(wx, wy, wz, 'crate', table);
  };
  const nest = (lx: number, ly: number, lz: number, mob: string): void => {
    const [dx, dz] = rotateXZ(lx, lz, dir);
    const wx = ox + dx, wy = oy + ly, wz = oz + dz;
    w.set(wx, wy, wz, B.brood_nest);
    w.ent(wx, wy, wz, 'nest', mob);
  };
  return { set, fill, chest, crate, nest };
}

function buildPlacementMeta(
  kind: DungeonKind,
  x: number,
  y: number,
  z: number,
  surfaceY: number,
  dir: 0 | 1 | 2 | 3,
): DungeonPlacement {
  const spec = DUNGEON_SPECS[kind];
  const pt = (lx: number, ly: number, lz: number): [number, number, number] => toWorldPoint(x, y, z, dir, lx, ly, lz);
  const rm = (
    id: 'entry' | 'nave' | 'vault',
    lx0: number,
    ly0: number,
    lz0: number,
    lx1: number,
    ly1: number,
    lz1: number,
  ): DungeonRoomBounds => transformRoom(id, x, y, z, dir, lx0, ly0, lz0, lx1, ly1, lz1);

  if (kind === 'seam_catacomb') {
    const [c1x, c1y, c1z] = pt(-3, 2, 23);
    const [c2x, c2y, c2z] = pt(3, 2, 23);
    return {
      kind,
      x,
      y,
      z,
      surfaceY,
      dim: spec.dim,
      dir,
      reach: spec.reach,
      vaultLoot: spec.vaultLoot,
      rooms: [
        rm('entry', -6, 0, -18, 6, 7, -8),
        rm('nave', -8, -2, -4, 8, 8, 11),
        rm('vault', -7, 0, 15, 7, 9, 25),
      ],
      vaultDoor: pt(0, 2, 13),
      altarPos: pt(0, 2, 20),
      chests: [
        [c1x, c1y, c1z, spec.vaultLoot],
        [c2x, c2y, c2z, spec.vaultLoot],
      ],
    };
  }
  if (kind === 'sun_reliquary') {
    const [c1x, c1y, c1z] = pt(-4, -11, 23);
    const [c2x, c2y, c2z] = pt(4, -11, 23);
    return {
      kind,
      x,
      y,
      z,
      surfaceY,
      dim: spec.dim,
      dir,
      reach: spec.reach,
      vaultLoot: spec.vaultLoot,
      rooms: [
        rm('entry', -8, 0, -25, 8, 11, -9),
        rm('nave', -8, -13, -1, 8, -5, 12),
        rm('vault', -7, -13, 16, 7, -5, 25),
      ],
      vaultDoor: pt(0, -11, 14),
      altarPos: pt(0, -10, 21),
      chests: [
        [c1x, c1y, c1z, spec.vaultLoot],
        [c2x, c2y, c2z, spec.vaultLoot],
      ],
    };
  }
  if (kind === 'ashen_sanctum') {
    const [c1x, c1y, c1z] = pt(-4, 2, 23);
    const [c2x, c2y, c2z] = pt(4, 2, 23);
    return {
      kind,
      x,
      y,
      z,
      surfaceY,
      dim: spec.dim,
      dir,
      reach: spec.reach,
      vaultLoot: spec.vaultLoot,
      rooms: [
        rm('entry', -8, -4, -25, 8, 9, -10),
        rm('nave', -9, -2, -6, 9, 10, 10),
        rm('vault', -7, 0, 14, 7, 10, 25),
      ],
      vaultDoor: pt(0, 2, 12),
      altarPos: pt(0, 2, 19),
      chests: [
        [c1x, c1y, c1z, spec.vaultLoot],
        [c2x, c2y, c2z, spec.vaultLoot],
      ],
    };
  }
  const [c1x, c1y, c1z] = pt(-4, 2, 23);
  const [c2x, c2y, c2z] = pt(4, 2, 23);
  return {
    kind,
    x,
    y,
    z,
    surfaceY,
    dim: spec.dim,
    dir,
    reach: spec.reach,
    vaultLoot: spec.vaultLoot,
    rooms: [
      rm('entry', -8, 0, -25, 8, 10, -11),
      rm('nave', -9, 0, -5, 9, 13, 11),
      rm('vault', -7, 0, 15, 7, 18, 25),
    ],
    vaultDoor: pt(0, 2, 13),
    altarPos: pt(0, 2, 20),
    chests: [
      [c1x, c1y, c1z, spec.vaultLoot],
      [c2x, c2y, c2z, spec.vaultLoot],
    ],
  };
}

// ---- 1. Sunken Seam-Catacomb (Overworld deep stone / hills, dim 0) ------------------

const STAIR_RING: readonly [number, number][] = [
  [1, -20], [2, -20], [2, -21], [2, -22], [2, -23], [2, -24], [1, -24], [0, -24],
  [-1, -24], [-2, -24], [-2, -23], [-2, -22], [-2, -21], [-2, -20], [-1, -20], [0, -20],
];

function brickPick(x: number, y: number, z: number): number {
  const h = (x * 7 + y * 11 + z * 13) & 7;
  if (h === 0 || h === 3) return B.mossy_bricks;
  if (h === 5) return B.deepstone;
  return B.stone_bricks;
}

function buildSeamCatacomb(lw: LocalWriter, p: DungeonPlacement): void {
  const topY = Math.max(10, p.surfaceY - p.y);
  const startIdx = ((8 - topY) % 16 + 16) % 16;

  // --- Surface arched entry portal & descending spiral stairwell (lz = -27..-19) ---
  // Clear hillside front approach & portal headroom
  lw.fill(-5, topY + 1, -27, 5, topY + 7, -19, 0);
  // Deep blended stone foundation skirt beneath the surface portal so hillsides never leave floating edges
  for (let lz = -27; lz <= -19; lz++) {
    for (let lx = -4; lx <= 4; lx++) {
      for (let ly = topY - 6; ly <= topY; ly++) {
        lw.set(lx, ly, lz, ly === topY ? (Math.abs(lx) <= 1 ? B.wardstone : brickPick(lx, ly, lz)) : B.cobble);
      }
    }
  }
  // Stairwell shaft masonry walls & interior air from ly = -1 to topY + 5
  for (let ly = -1; ly <= topY + 5; ly++) {
    for (let lz = -25; lz <= -19; lz++) {
      for (let lx = -3; lx <= 3; lx++) {
        const wall = Math.abs(lx) === 3 || lz === -25 || lz === -19;
        if (wall) {
          lw.set(lx, ly, lz, (Math.abs(lx) === 3 && (lz === -25 || lz === -19)) ? B.wardstone : brickPick(lx, ly, lz));
        } else if (ly <= 0 || ly === topY + 5) {
          lw.set(lx, ly, lz, ly === 0 ? B.stone_bricks : B.deepstone);
        } else {
          lw.set(lx, ly, lz, 0);
        }
      }
    }
  }
  // Central wardstone newel column rising the full shaft
  for (let ly = 0; ly <= topY + 4; ly++) {
    lw.set(0, ly, -22, ly % 4 === 0 ? B.stone_bricks : B.wardstone);
  }
  // Spiral stone steps ascending from bottom floor up to surface threshold (0, topY, -24)
  for (let k = 1; k <= topY; k++) {
    const [sx, sz] = STAIR_RING[(startIdx + k - 1) % 16];
    lw.set(sx, k, sz, k % 4 === 0 ? B.wardstone : B.stone_bricks);
    if (k % 4 === 2) {
      const lx = sx === 0 ? 0 : sx > 0 ? 1 : -1;
      const lz = sz === -22 ? -22 : sz > -22 ? -21 : -23;
      if (lx !== 0 || lz !== -22) lw.set(lx, k + 2, lz, B.lantern);
    }
  }
  // Surface arched entrance facade at lz = -25..-26
  for (let ly = topY + 1; ly <= topY + 4; ly++) {
    for (let lx = -1; lx <= 1; lx++) {
      lw.set(lx, ly, -25, 0);
      lw.set(lx, ly, -26, 0);
    }
  }
  // Portal arch frame, stepped roof gable, and flanking lantern bollards
  for (let ly = topY + 1; ly <= topY + 4; ly++) {
    lw.set(-2, ly, -26, ly === topY + 4 ? B.wardstone : B.stone_bricks);
    lw.set(2, ly, -26, ly === topY + 4 ? B.wardstone : B.stone_bricks);
  }
  for (let lx = -2; lx <= 2; lx++) lw.set(lx, topY + 5, -26, Math.abs(lx) === 2 ? B.mossy_bricks : B.wardstone);
  lw.set(-1, topY + 6, -26, B.mossy_bricks);
  lw.set(0, topY + 6, -26, B.wardstone);
  lw.set(1, topY + 6, -26, B.mossy_bricks);
  lw.set(0, topY + 7, -26, B.lantern);
  // Roof capping over shaft
  for (let lz = -25; lz <= -19; lz++) {
    for (let lx = -3; lx <= 3; lx++) {
      if (Math.abs(lx) <= 2) lw.set(lx, topY + 6, lz, Math.abs(lx) === 0 ? B.wardstone : B.mossy_bricks);
    }
  }
  lw.set(-3, topY + 1, -27, B.wardstone); lw.set(-3, topY + 2, -27, B.lantern);
  lw.set(3, topY + 1, -27, B.wardstone); lw.set(3, topY + 2, -27, B.lantern);

  // Bottom doorway connecting stairwell into Room 1 (lz = -19)
  lw.fill(-1, 1, -19, 1, 4, -19, 0);
  lw.set(-2, 1, -19, B.wardstone); lw.set(2, 1, -19, B.wardstone);
  lw.set(-1, 4, -19, B.stone_bricks); lw.set(1, 4, -19, B.stone_bricks);

  // --- Room 1: Arched Entry Hall (lz = -18..-8, lx = -6..6, ly = 0..7) ---
  for (let lz = -18; lz <= -8; lz++) {
    for (let lx = -6; lx <= 6; lx++) {
      const ax = Math.abs(lx);
      const vault = ax <= 2 ? 7 : ax <= 4 ? 6 : 4;
      const wall = ax === 6 || lz === -18 || lz === -8;
      lw.set(lx, -1, lz, B.deepstone);
      lw.set(lx, 0, lz, ax <= 1 ? B.wardstone : ax === 5 ? B.mossy_bricks : B.stone_bricks);
      for (let ly = 1; ly <= 8; ly++) {
        if (wall) {
          if (ly <= vault + 1) lw.set(lx, ly, lz, brickPick(lx, ly, lz));
        } else if (ly <= vault) {
          lw.set(lx, ly, lz, 0);
        } else if (ly === vault + 1) {
          lw.set(lx, ly, lz, brickPick(lx, ly, lz));
        }
      }
    }
  }
  // Open stairwell entry wall at lz = -18 and connector exit wall at lz = -8
  lw.fill(-1, 1, -18, 1, 4, -18, 0);
  lw.fill(-1, 1, -8, 1, 4, -8, 0);
  // Vaulted transverse arches & hanging lanterns
  for (const rz of [-16, -12, -9]) {
    for (let ly = 1; ly <= 4; ly++) {
      lw.set(-5, ly, rz, B.wardstone);
      lw.set(5, ly, rz, B.wardstone);
    }
    lw.set(-4, 5, rz, B.stone_bricks); lw.set(4, 5, rz, B.stone_bricks);
    lw.set(-3, 6, rz, B.mossy_bricks); lw.set(3, 6, rz, B.mossy_bricks);
    for (let lx = -2; lx <= 2; lx++) lw.set(lx, 7, rz, lx === 0 ? B.wardstone : B.stone_bricks);
    lw.set(0, 6, rz, B.lantern);
  }
  // Weapon-crate alcoves framed in mossy brick & brazier
  for (const sx of [-5, 5]) {
    lw.set(sx, 1, -14, B.mossy_bricks);
    lw.set(sx, 1, -12, B.mossy_bricks);
    lw.set(sx, 2, -14, B.torch);
  }
  lw.set(-4, 1, -10, B.hearth_brazier);
  lw.set(4, 1, -10, B.hearth_brazier);

  // --- Connector 1 -> 2 (lz = -7..-5, lx = -2..2, ly = 0..4) ---
  for (let lz = -7; lz <= -5; lz++) {
    for (let lx = -2; lx <= 2; lx++) {
      const wall = Math.abs(lx) === 2;
      lw.set(lx, -1, lz, B.deepstone);
      lw.set(lx, 0, lz, lx === 0 ? B.wardstone : B.stone_bricks);
      for (let ly = 1; ly <= 5; ly++) {
        lw.set(lx, ly, lz, wall || ly === 5 ? (ly === 4 && wall ? B.wardstone : brickPick(lx, ly, lz)) : 0);
      }
    }
  }
  lw.set(-1, 3, -6, B.torch);
  lw.set(1, 3, -6, B.torch);

  // --- Room 2: Trapped Pillared Nave (lz = -4..11, lx = -8..8, ly = -2..8) ---
  for (let lz = -4; lz <= 11; lz++) {
    for (let lx = -8; lx <= 8; lx++) {
      const ax = Math.abs(lx);
      const vault = ax <= 3 ? 8 : ax <= 6 ? 7 : 5;
      const wall = ax === 8 || lz === -4 || lz === 11;
      lw.set(lx, -3, lz, B.deepstone);
      lw.set(lx, -2, lz, B.deepstone);
      lw.set(lx, -1, lz, B.deepstone);
      lw.set(lx, 0, lz, ax <= 1 ? B.wardstone : B.stone_bricks);
      for (let ly = 1; ly <= 9; ly++) {
        if (wall) {
          if (ly <= vault + 1) lw.set(lx, ly, lz, brickPick(lx, ly, lz));
        } else if (ly <= vault) {
          lw.set(lx, ly, lz, 0);
        } else if (ly === vault + 1) {
          lw.set(lx, ly, lz, brickPick(lx, ly, lz));
        }
      }
    }
  }
  // Open entry (lz = -4) and vault gate entry (lz = 11)
  lw.fill(-1, 1, -4, 1, 4, -4, 0);
  lw.fill(-1, 1, 11, 1, 4, 11, 0);

  // Sunken hazard pits flanking the central bridge (lx = -7..-3 and 3..7, lz = -2..9)
  for (let lz = -2; lz <= 9; lz++) {
    const crossBridge = lz === 0 || lz === 6;
    for (const side of [-1, 1]) {
      for (let o = 3; o <= 7; o++) {
        const lx = side * o;
        const nestLedge = (side === -1 && o >= 5 && lz >= 2 && lz <= 4) || (side === 1 && o >= 5 && lz >= 6 && lz <= 8) || (side === -1 && o >= 5 && lz >= 8 && lz <= 9);
        if (crossBridge || nestLedge) {
          lw.set(lx, 0, lz, o === 4 ? B.wardstone : B.stone_bricks);
        } else {
          lw.set(lx, 0, lz, 0);
          lw.set(lx, -1, lz, 0);
          lw.set(lx, -2, lz, o === 5 && (lz & 1) === 0 ? B.great_fire : B.lava);
        }
      }
    }
  }
  // Narrow central stone bridge & ash-mine floor traps
  for (let lz = -3; lz <= 10; lz++) {
    for (let lx = -2; lx <= 2; lx++) {
      lw.set(lx, -1, lz, B.deepstone);
      lw.set(lx, 0, lz, Math.abs(lx) === 2 ? B.deepstone : lx === 0 ? B.wardstone : B.stone_bricks);
    }
  }
  lw.set(-1, 1, -1, B.ash_mine);
  lw.set(1, 1, 3, B.ash_mine);
  lw.set(-1, 1, 7, B.ash_mine);
  lw.set(1, 1, 9, B.ash_mine);

  // Carved deepstone & wardstone colonnade columns with vaulted arches
  for (const pz of [-2, 2, 6, 10]) {
    for (const px of [-4, 4]) {
      lw.set(px, -2, pz, B.deepstone);
      lw.set(px, -1, pz, B.deepstone);
      lw.set(px, 0, pz, B.wardstone);
      for (let ly = 1; ly <= 6; ly++) {
        lw.set(px, ly, pz, ly === 1 || ly === 6 ? B.wardstone : B.deepstone);
      }
      lw.set(px + (px < 0 ? 1 : -1), 6, pz, B.stone_bricks);
      lw.set(px + (px < 0 ? 1 : -1), 5, pz, B.lantern);
    }
    for (let lx = -3; lx <= 3; lx++) lw.set(lx, 7, pz, Math.abs(lx) <= 1 ? B.wardstone : B.stone_bricks);
  }

  // --- Connector & Puzzle-Sealed Seam-Crystal Archway (lz = 12..14) ---
  for (let lz = 12; lz <= 14; lz++) {
    for (let lx = -3; lx <= 3; lx++) {
      const wall = Math.abs(lx) === 3;
      lw.set(lx, -1, lz, B.deepstone);
      lw.set(lx, 0, lz, Math.abs(lx) <= 1 ? B.wardstone : B.deepstone);
      for (let ly = 1; ly <= 6; ly++) {
        lw.set(lx, ly, lz, wall || ly === 6 ? B.deepstone : 0);
      }
    }
  }
  // Glowing cyan & violet crystal conduit columns framing the fitted-stone seal at lz = 13
  for (let ly = 1; ly <= 5; ly++) {
    lw.set(-2, ly, 13, ly % 2 === 0 ? B.crystal_cyan : B.wardstone);
    lw.set(2, ly, 13, ly % 2 === 0 ? B.crystal_violet : B.wardstone);
  }
  lw.set(-1, 4, 13, B.wardstone);
  lw.set(0, 4, 13, B.crystal_cyan);
  lw.set(1, 4, 13, B.wardstone);
  lw.set(-1, 5, 13, B.deepstone);
  lw.set(0, 5, 13, B.wardstone);
  lw.set(1, 5, 13, B.deepstone);
  // Sealed vault door in B.fitted_stone (lx = -1..1, ly = 1..3, lz = 13)
  lw.fill(-1, 1, 13, 1, 3, 13, B.fitted_stone);

  // --- Room 3: Puzzle-Sealed Seam-Crystal Vault (lz = 15..25, lx = -7..7, ly = 0..9) ---
  for (let lz = 15; lz <= 25; lz++) {
    for (let lx = -7; lx <= 7; lx++) {
      const ax = Math.abs(lx), az = Math.abs(lz - 20);
      const dome = Math.max(5, 9 - Math.floor((ax * ax + az * az) / 14));
      const wall = ax === 7 || lz === 15 || lz === 25;
      lw.set(lx, -1, lz, B.deepstone);
      lw.set(lx, 0, lz, (ax <= 2 && az <= 2) ? B.wardstone : (ax === 0 || az === 0) ? B.lumenite_block : B.stone_bricks);
      for (let ly = 1; ly <= 10; ly++) {
        if (wall) {
          if (ly <= dome + 1) lw.set(lx, ly, lz, (ly === 4 && (ax === 7 || lz === 25) && ((lx + lz) & 1) === 0) ? B.crystal_violet : B.deepstone);
        } else if (ly <= dome) {
          lw.set(lx, ly, lz, 0);
        } else if (ly === dome + 1) {
          lw.set(lx, ly, lz, (ax <= 1 && az <= 1) ? B.crystal_cyan : B.deepstone);
        }
      }
    }
  }
  // Open vault side of connector at lz = 15
  lw.fill(-1, 1, 15, 1, 3, 15, 0);

  // Crystal vault ribs rising from the four diagonal corners to apex
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let ly = 1; ly <= 5; ly++) {
        lw.set(sx * 5, ly, 20 + sz * 4, ly === 3 ? B.crystal_cyan : ly === 5 ? B.crystal_violet : B.wardstone);
      }
      lw.set(sx * 4, 6, 20 + sz * 3, B.wardstone);
      lw.set(sx * 3, 7, 20 + sz * 2, B.crystal_cyan);
      lw.set(sx * 2, 8, 20 + sz * 1, B.crystal_violet);
    }
  }
  lw.set(0, 8, 20, B.crystal_cyan);

  // Central trial altar dais (lx = -2..2, lz = 19..21)
  for (let lz = 19; lz <= 21; lz++) {
    for (let lx = -2; lx <= 2; lx++) {
      if (Math.abs(lx) + Math.abs(lz - 20) <= 2) {
        lw.set(lx, 1, lz, (lx === 0 && lz === 20) ? B.lumenite_block : B.wardstone);
      }
    }
  }
  lw.set(0, 2, 20, B.trial_altar);

  // Flanking treasure plinths & crystal spires behind the 2 vault chests
  for (const sx of [-3, 3]) {
    lw.set(sx, 1, 23, B.gilded_bricks);
    lw.set(sx, 1, 24, B.wardstone);
    lw.set(sx, 2, 24, sx < 0 ? B.crystal_cyan : B.crystal_violet);
    lw.set(sx, 3, 24, sx < 0 ? B.crystal_violet : B.crystal_cyan);
    lw.set(sx, 4, 24, B.lantern);
  }

  // --- Final Pass: Entities placed strictly AFTER all carving ---
  lw.crate(-5, 1, -13, 'dungeon');
  lw.crate(5, 1, -13, 'dungeon');
  lw.crate(-6, 1, 9, 'dungeon');
  lw.nest(0, 1, -13, 'stonegnawer');
  lw.nest(-6, 1, 3, 'rustbound');
  lw.nest(6, 1, 7, 'cave_skitter');
  lw.chest(-3, 2, 23, p.vaultLoot);
  lw.chest(3, 2, 23, p.vaultLoot);
}

// ---- 2. Sun-Scorched Reliquary (Sand Country, dim 0) --------------------------------

function buildSunReliquary(lw: LocalWriter, p: DungeonPlacement): void {
  // --- Room 1: Stepped Sandstone Pyramid Tomb (centered at (0, 0, -17), lz = -25..-9) ---
  // Clear volume above pyramid so dunes/cacti never clip the façade
  lw.fill(-9, 1, -26, 9, 13, -8, 0);
  // Deep buried sandstone foundation skirt (ly = -6..-1) preventing floating edges on dune slopes
  lw.fill(-8, -6, -25, 8, -1, -9, B.sandstone);

  // Stepped sandstone & gilded pyramid shell (ly = 0..11)
  for (let tier = 0; tier <= 8; tier++) {
    const r = 8 - tier;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const edge = Math.abs(dx) === r || Math.abs(dz) === r;
        const corner = Math.abs(dx) === r && Math.abs(dz) === r;
        const id = corner || (edge && tier % 3 === 1) ? B.gilded_bricks : edge ? B.sandstone_bricks : B.sandstone;
        lw.set(dx, tier, -17 + dz, id);
      }
    }
  }
  // Golden pyramidion capstone (ly = 9..11)
  lw.set(0, 9, -17, B.gold_block);
  lw.set(0, 10, -17, B.crystal_amber);
  lw.set(0, 11, -17, B.gold_block);

  // Hollow pyramid vestibule chamber (lx = -4..4, lz = -22..-14, ly = 1..5)
  for (let lz = -22; lz <= -14; lz++) {
    for (let lx = -4; lx <= 4; lx++) {
      const h = Math.max(3, 6 - Math.max(Math.abs(lx), Math.abs(lz + 17)));
      lw.set(lx, 0, lz, (lx === 0 || lz === -17) ? B.gilded_bricks : B.sandstone_bricks);
      for (let ly = 1; ly <= h; ly++) lw.set(lx, ly, lz, 0);
    }
  }
  // Recessed entrance portal on -Z face (lz = -26..-22, lx = -2..2)
  lw.fill(-1, 1, -25, 1, 3, -22, 0);
  lw.fill(-1, 0, -26, 1, 0, -25, B.gilded_bricks);
  for (let ly = 1; ly <= 4; ly++) {
    lw.set(-2, ly, -25, ly === 4 ? B.gilded_bricks : B.sandstone_bricks);
    lw.set(2, ly, -25, ly === 4 ? B.gilded_bricks : B.sandstone_bricks);
  }
  lw.set(-1, 4, -25, B.gilded_bricks);
  lw.set(0, 4, -25, B.crystal_amber);
  lw.set(1, 4, -25, B.gilded_bricks);
  // Flanking desert entry braziers & bollards
  lw.set(-3, 1, -26, B.gilded_bricks); lw.set(-3, 2, -26, B.hearth_brazier);
  lw.set(3, 1, -26, B.gilded_bricks); lw.set(3, 2, -26, B.hearth_brazier);
  // Interior vestibule braziers & corner lanterns
  lw.set(-3, 1, -21, B.hearth_brazier);
  lw.set(3, 1, -21, B.hearth_brazier);
  lw.set(-3, 1, -15, B.gilded_bricks); lw.set(-3, 2, -15, B.lantern);
  lw.set(3, 1, -15, B.gilded_bricks); lw.set(3, 2, -15, B.lantern);

  // --- Descending Stepped Stairwell (lz = -14..-2, dropping from ly = -1 down to ly = -13) ---
  for (let step = 0; step < 13; step++) {
    const lz = -14 + step;
    const floorY = -1 - step;
    for (let lx = -2; lx <= 2; lx++) {
      const wall = Math.abs(lx) === 2;
      lw.set(lx, floorY - 1, lz, B.sandstone);
      lw.set(lx, floorY, lz, wall ? B.gilded_bricks : lx === 0 ? B.gilded_bricks : B.sandstone_bricks);
      for (let dy = 1; dy <= 5; dy++) {
        lw.set(lx, floorY + dy, lz, wall || dy === 5 ? (dy === 4 && wall ? B.gilded_bricks : B.sandstone_bricks) : 0);
      }
    }
    if (step % 3 === 1) {
      lw.set(-1, floorY + 3, lz, B.torch);
      lw.set(1, floorY + 3, lz, B.torch);
    }
  }

  // --- Room 2: Twin Obelisk Chamber (lz = -1..12, lx = -8..8, floor = -13, roof = -5) ---
  for (let lz = -1; lz <= 12; lz++) {
    for (let lx = -8; lx <= 8; lx++) {
      const wall = Math.abs(lx) === 8 || lz === -1 || lz === 12;
      lw.set(lx, -15, lz, B.sandstone);
      lw.set(lx, -14, lz, B.sandstone);
      lw.set(lx, -13, lz, (Math.abs(lx) <= 1 || lz === 5) ? B.gilded_bricks : B.sandstone_bricks);
      for (let ly = -12; ly <= -4; ly++) {
        if (wall || ly >= -5) {
          const band = ly === -6 || ly === -9;
          lw.set(lx, ly, lz, ly === -4 ? B.sandstone : band ? B.gilded_bricks : B.sandstone_bricks);
        } else {
          lw.set(lx, ly, lz, 0);
        }
      }
    }
  }
  // Open stairwell arrival doorway at lz = -1 and golden portal doorway at lz = 12
  lw.fill(-1, -12, -1, 1, -9, -1, 0);
  lw.fill(-1, -12, 12, 1, -9, 12, 0);

  // Sunken ember channels along lx = -7..-6 and lx = 6..7 (lz = 1..10)
  for (let lz = 1; lz <= 10; lz++) {
    for (const sx of [-1, 1]) {
      lw.set(sx * 7, -13, lz, 0);
      lw.set(sx * 6, -13, lz, 0);
      lw.set(sx * 7, -14, lz, (lz & 1) === 0 ? B.great_fire : B.lava);
      lw.set(sx * 6, -14, lz, B.lava);
    }
  }
  // Ash-mine traps flanking the central avenue
  lw.set(-2, -12, 2, B.ash_mine);
  lw.set(2, -12, 2, B.ash_mine);
  lw.set(-2, -12, 8, B.ash_mine);
  lw.set(2, -12, 8, B.ash_mine);

  // Twin towering obelisks at (-4, -12..-6, 5) and (4, -12..-6, 5)
  for (const ox of [-4, 4]) {
    // 3x3 gilded plinth base
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        lw.set(ox + dx, -12, 5 + dz, (dx === 0 && dz === 0) ? B.gold_block : B.gilded_bricks);
      }
    }
    // Obelisk shaft with nightglass & amber crystal core
    for (let ly = -11; ly <= -6; ly++) {
      lw.set(ox, ly, 5, ly === -9 || ly === -7 ? B.crystal_amber : ly === -6 ? B.gold_block : B.nightglass);
      if (ly <= -10) {
        lw.set(ox - 1, ly, 5, B.gilded_bricks);
        lw.set(ox + 1, ly, 5, B.gilded_bricks);
        lw.set(ox, ly, 4, B.gilded_bricks);
        lw.set(ox, ly, 6, B.gilded_bricks);
      }
    }
    lw.set(ox, -11, 3, B.hearth_brazier);
    lw.set(ox, -11, 7, B.hearth_brazier);
  }
  // Wall sconces
  for (const lz of [1, 9]) {
    lw.set(-5, -10, lz, B.lantern);
    lw.set(5, -10, lz, B.lantern);
  }

  // --- Puzzle-Sealed Golden Portal (lz = 13..15) ---
  for (let lz = 13; lz <= 15; lz++) {
    for (let lx = -3; lx <= 3; lx++) {
      const wall = Math.abs(lx) === 3;
      lw.set(lx, -14, lz, B.sandstone);
      lw.set(lx, -13, lz, Math.abs(lx) <= 1 ? B.gilded_bricks : B.sandstone_bricks);
      for (let ly = -12; ly <= -7; ly++) {
        lw.set(lx, ly, lz, wall || ly === -7 ? B.gilded_bricks : 0);
      }
    }
  }
  // Gilded & nightglass portal jambs with amber crystals at lz = 14
  for (let ly = -12; ly <= -8; ly++) {
    lw.set(-2, ly, 14, ly === -10 ? B.crystal_amber : ly % 2 === 0 ? B.nightglass : B.gilded_bricks);
    lw.set(2, ly, 14, ly === -10 ? B.crystal_amber : ly % 2 === 0 ? B.nightglass : B.gilded_bricks);
  }
  lw.set(-1, -9, 14, B.gilded_bricks);
  lw.set(0, -9, 14, B.crystal_amber);
  lw.set(1, -9, 14, B.gilded_bricks);
  // Sealed B.fitted_stone gate across lx = -1..1, ly = -12..-10, lz = 14
  lw.fill(-1, -12, 14, 1, -10, 14, B.fitted_stone);

  // --- Room 3: Sealed Golden Sarcophagus Chamber (lz = 16..25, lx = -7..7, floor = -13, roof = -5) ---
  for (let lz = 16; lz <= 25; lz++) {
    for (let lx = -7; lx <= 7; lx++) {
      const wall = Math.abs(lx) === 7 || lz === 16 || lz === 25;
      lw.set(lx, -14, lz, B.sandstone);
      lw.set(lx, -13, lz, (Math.abs(lx) <= 2 && lz >= 19 && lz <= 22) ? B.gold_block : (lx === 0 || lz === 20) ? B.gilded_bricks : B.sandstone_bricks);
      for (let ly = -12; ly <= -4; ly++) {
        if (wall || ly >= -5) {
          lw.set(lx, ly, lz, ly === -4 ? B.sandstone : (ly === -8 || (Math.abs(lx) === 7 && lz % 3 === 0)) ? B.gilded_bricks : B.sandstone_bricks);
        } else {
          lw.set(lx, ly, lz, 0);
        }
      }
    }
  }
  // Open vault entry at lz = 16
  lw.fill(-1, -12, 16, 1, -10, 16, 0);

  // Corner nightglass pilasters & ember sconces
  for (const sx of [-6, 6]) {
    for (const sz of [17, 24]) {
      for (let ly = -12; ly <= -6; ly++) lw.set(sx, ly, sz, ly === -8 ? B.crystal_amber : B.nightglass);
    }
    lw.set(sx, -12, 20, B.gilded_bricks);
    lw.set(sx, -11, 20, B.hearth_brazier);
  }

  // Elevated golden sarcophagus dais at center (lx = -2..2, lz = 19..22)
  lw.fill(-2, -12, 19, 2, -12, 22, B.gilded_bricks);
  lw.fill(-1, -11, 20, 1, -11, 22, B.gold_block);
  lw.set(0, -11, 19, B.relic_pedestal);
  lw.set(0, -10, 21, B.trial_altar);
  lw.set(0, -11, 22, B.crystal_amber);
  lw.set(-2, -11, 19, B.lantern);
  lw.set(2, -11, 19, B.lantern);

  // Flanking treasure alcoves holding the 2 vault chests
  for (const sx of [-4, 4]) {
    lw.set(sx, -12, 23, B.gilded_bricks);
    lw.set(sx, -12, 24, B.nightglass);
    lw.set(sx, -11, 24, B.crystal_amber);
    lw.set(sx, -10, 24, B.lantern);
  }

  // --- Final Pass: Entities placed strictly AFTER all carving ---
  lw.crate(-3, 1, -16, 'sand');
  lw.crate(3, 1, -16, 'sand');
  lw.nest(-5, -12, 9, 'cinder_wisp');
  lw.nest(5, -12, 9, 'ashen_raider');
  lw.chest(-4, -11, 23, p.vaultLoot);
  lw.chest(4, -11, 23, p.vaultLoot);
}

// ---- 3. Ashen Hollows Sanctum (Hollows, dim 1) --------------------------------------

function buildAshenSanctum(lw: LocalWriter, p: DungeonPlacement): void {
  // --- Room 1: Basalt Bridge Gallery (lz = -25..-10, lx = -8..8, ly = -5..9) ---
  for (let lz = -26; lz <= -10; lz++) {
    for (let lx = -8; lx <= 8; lx++) {
      const ax = Math.abs(lx);
      const vault = ax <= 3 ? 9 : ax <= 6 ? 7 : 5;
      const wall = ax === 8 || lz === -26 || lz === -10;
      lw.set(lx, -5, lz, B.gloomstone);
      for (let ly = -4; ly <= 10; ly++) {
        if (wall) {
          if (ly <= vault + 1) lw.set(lx, ly, lz, ((lx + ly + lz) & 3) === 0 ? B.scoria : B.gloomstone);
        } else if (ly <= vault) {
          lw.set(lx, ly, lz, 0);
        } else if (ly === vault + 1) {
          lw.set(lx, ly, lz, ((lx + lz) & 3) === 0 ? B.scoria : B.gloomstone);
        }
      }
    }
  }
  // Grand sculpted entry portal opening out to Hollows cavern at lz = -26..-27
  lw.fill(-2, 1, -26, 2, 5, -26, 0);
  lw.fill(-3, -1, -27, 3, 0, -25, B.scoria);
  lw.fill(-2, 1, -27, 2, 5, -27, 0);
  lw.set(-3, 1, -27, B.nightglass); lw.set(-3, 2, -27, B.gloomcap_teal); lw.set(-3, 3, -27, B.sporelamp);
  lw.set(3, 1, -27, B.nightglass); lw.set(3, 2, -27, B.gloomcap_teal); lw.set(3, 3, -27, B.sporelamp);

  // Illuminated lava chasm floor & scoria ledges (ly = -4)
  for (let lz = -25; lz <= -11; lz++) {
    for (let lx = -7; lx <= 7; lx++) {
      lw.set(lx, -4, lz, Math.abs(lx) >= 6 ? B.scoria : B.lava);
    }
  }
  // Entry abutment (lz = -25..-23) & exit abutment (lz = -12..-11)
  for (const az of [-25, -24, -23, -12, -11]) {
    for (let lx = -4; lx <= 4; lx++) {
      lw.set(lx, -1, az, B.gloomstone);
      lw.set(lx, 0, az, Math.abs(lx) <= 1 ? B.nightglass : B.scoria);
    }
  }
  // Arched basalt & nightglass causeway bridge (lx = -2..2, lz = -22..-13)
  for (let lz = -22; lz <= -13; lz++) {
    for (let lx = -2; lx <= 2; lx++) {
      lw.set(lx, -1, lz, B.gloomstone);
      lw.set(lx, 0, lz, Math.abs(lx) === 2 ? B.nightglass : lx === 0 ? B.gloomstone : B.scoria);
    }
    if (lz === -20 || lz === -16 || lz === -13) {
      // Overhead gothic nightglass ribs spanning the bridge
      for (let ly = 1; ly <= 5; ly++) {
        lw.set(-2, ly, lz, ly === 5 ? B.gloomcap_teal : B.nightglass);
        lw.set(2, ly, lz, ly === 5 ? B.gloomcap_teal : B.nightglass);
      }
      lw.set(-1, 6, lz, B.scoria);
      lw.set(0, 6, lz, B.sporelamp);
      lw.set(1, 6, lz, B.scoria);
    }
  }
  // Glowing gloomcap_teal & sporelamp chasm pylons + updraft recovery ledges
  for (const pz of [-22, -16, -12]) {
    for (const px of [-6, 6]) {
      for (let ly = -3; ly <= 3; ly++) lw.set(px, ly, pz, ly === 2 ? B.gloomcap_teal : ly === 3 ? B.sporelamp : B.scoria);
    }
  }
  // Recovery ledges equipped with B.updraft_pad
  for (const [rx, rz] of [[-5, -18], [5, -14]] as const) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        lw.set(rx + dx, -3, rz + dz, B.gloomstone);
        lw.set(rx + dx, -2, rz + dz, B.scoria);
      }
    }
    lw.set(rx, -1, rz, B.updraft_pad);
    lw.set(rx, 0, rz, 0);
  }
  // Open gallery exit into connector at lz = -10
  lw.fill(-1, 1, -10, 1, 4, -10, 0);

  // --- Connector Arch 1 -> 2 (lz = -9..-7) ---
  for (let lz = -9; lz <= -7; lz++) {
    for (let lx = -2; lx <= 2; lx++) {
      const wall = Math.abs(lx) === 2;
      lw.set(lx, -1, lz, B.gloomstone);
      lw.set(lx, 0, lz, lx === 0 ? B.nightglass : B.scoria);
      for (let ly = 1; ly <= 5; ly++) {
        lw.set(lx, ly, lz, wall || ly === 5 ? (wall && ly === 3 ? B.nightglass : B.gloomstone) : 0);
      }
    }
  }
  lw.set(0, 4, -8, B.sporelamp);

  // --- Room 2: Rune-Lit Crucible Hall (octagonal, lz = -6..10, lx = -9..9, ly = -2..10) ---
  for (let lz = -6; lz <= 10; lz++) {
    for (let lx = -9; lx <= 9; lx++) {
      const ax = Math.abs(lx), az = Math.abs(lz - 2);
      const oct = ax + az;
      if (oct > 13) continue;
      const wall = ax === 9 || az === 8 || oct === 13;
      const dome = Math.max(6, 10 - Math.floor((ax * ax + az * az) / 24));
      lw.set(lx, -2, lz, B.gloomstone);
      lw.set(lx, -1, lz, B.gloomstone);
      lw.set(lx, 0, lz, (ax <= 3 && az <= 3) ? B.scoria : B.gloomstone);
      for (let ly = 1; ly <= 11; ly++) {
        if (wall) {
          if (ly <= dome + 1) lw.set(lx, ly, lz, ((lx + ly + lz) & 3) === 0 ? B.scoria : B.gloomstone);
        } else if (ly <= dome) {
          lw.set(lx, ly, lz, 0);
        } else if (ly === dome + 1) {
          lw.set(lx, ly, lz, (ax <= 1 && az <= 1) ? B.crystal_violet : B.gloomstone);
        }
      }
    }
  }
  // Open entry (lz = -6) & treasury gate entry (lz = 10)
  lw.fill(-1, 1, -6, 1, 4, -6, 0);
  lw.fill(-1, 1, 10, 1, 4, 10, 0);

  // Sunken lava crucible ring around the central arena (radius 5..6, crossed by 4 cardinal bridges)
  for (let lz = -4; lz <= 8; lz++) {
    for (let lx = -6; lx <= 6; lx++) {
      const ax = Math.abs(lx), az = Math.abs(lz - 2);
      const ring = Math.max(ax, az) === 5 && ax > 1 && az > 1;
      if (ring) {
        lw.set(lx, 0, lz, 0);
        lw.set(lx, -1, lz, B.lava);
      }
    }
  }
  // Cardinal nightglass bridge inlays & ash-mine traps
  for (let d = -5; d <= 5; d++) {
    lw.set(d, 0, 2, B.nightglass);
    lw.set(0, 0, 2 + d, B.nightglass);
  }
  lw.set(-3, 1, -1, B.ash_mine);
  lw.set(3, 1, -1, B.ash_mine);
  lw.set(-3, 1, 5, B.ash_mine);
  lw.set(3, 1, 5, B.ash_mine);

  // 8 Rune-lit columns ringed around the crucible hall
  const colPts: [number, number][] = [
    [-7, -2], [7, -2], [-7, 6], [7, 6],
    [-4, -4], [4, -4], [-4, 8], [4, 8],
  ];
  colPts.forEach(([cx, cz], idx) => {
    for (let ly = 1; ly <= 7; ly++) {
      const rune = ly === 3 || ly === 5 ? (idx % 2 === 0 ? B.crystal_violet : B.crystal_amber) : ly === 1 ? B.nightglass : B.scoria;
      lw.set(cx, ly, cz, rune);
    }
    lw.set(cx, 8, cz, B.sporelamp);
  });
  // Hanging sporelamp chandelier
  lw.set(0, 9, 2, B.nightglass);
  lw.set(0, 8, 2, B.sporelamp);

  // --- Puzzle-Sealed Gloomstone Gate (lz = 11..13) ---
  for (let lz = 11; lz <= 13; lz++) {
    for (let lx = -3; lx <= 3; lx++) {
      const wall = Math.abs(lx) === 3;
      lw.set(lx, -1, lz, B.gloomstone);
      lw.set(lx, 0, lz, Math.abs(lx) <= 1 ? B.nightglass : B.gloomstone);
      for (let ly = 1; ly <= 6; ly++) {
        lw.set(lx, ly, lz, wall || ly === 6 ? B.gloomstone : 0);
      }
    }
  }
  for (let ly = 1; ly <= 5; ly++) {
    lw.set(-2, ly, 12, ly % 2 === 0 ? B.crystal_violet : B.nightglass);
    lw.set(2, ly, 12, ly % 2 === 0 ? B.crystal_violet : B.nightglass);
  }
  lw.set(-1, 4, 12, B.gloomcap_violet);
  lw.set(0, 4, 12, B.crystal_amber);
  lw.set(1, 4, 12, B.gloomcap_violet);
  lw.fill(-1, 1, 12, 1, 3, 12, B.fitted_stone);

  // --- Room 3: Gloomstone Relic Treasury (lz = 14..25, lx = -7..7, ly = 0..10) ---
  for (let lz = 14; lz <= 25; lz++) {
    for (let lx = -7; lx <= 7; lx++) {
      const ax = Math.abs(lx), az = Math.abs(lz - 19);
      const dome = Math.max(5, 10 - Math.floor((ax * ax + az * az) / 14));
      const wall = ax === 7 || lz === 14 || lz === 25;
      lw.set(lx, -1, lz, B.gloomstone);
      lw.set(lx, 0, lz, (ax <= 2 && az <= 2) ? B.nightglass : (ax === 0 || az === 0) ? B.scoria : B.gloomstone);
      for (let ly = 1; ly <= 11; ly++) {
        if (wall) {
          if (ly <= dome + 1) lw.set(lx, ly, lz, B.gloomstone);
        } else if (ly <= dome) {
          lw.set(lx, ly, lz, 0);
        } else if (ly === dome + 1) {
          lw.set(lx, ly, lz, (ax <= 1 && az <= 1) ? B.crystal_violet : B.gloomstone);
        }
      }
    }
  }
  lw.fill(-1, 1, 14, 1, 3, 14, 0);

  // Violet crystal spires & glowing flora around the treasury dome
  for (const sz of [16, 20, 24]) {
    for (const sx of [-5, 5]) {
      lw.set(sx, 1, sz, B.nightglass);
      lw.set(sx, 2, sz, B.crystal_violet);
      lw.set(sx, 3, sz, B.crystal_violet);
      if (sz === 20) lw.set(sx, 4, sz, B.sporelamp);
    }
  }
  lw.set(-3, 1, 17, B.lumen_frond);
  lw.set(3, 1, 17, B.lumen_frond);

  // Central trial altar dais (lx = -2..2, lz = 18..21)
  for (let lz = 18; lz <= 21; lz++) {
    for (let lx = -2; lx <= 2; lx++) {
      if (Math.abs(lx) + Math.abs(lz - 19) <= 2) {
        lw.set(lx, 1, lz, (lx === 0 && lz === 19) ? B.lumenite_block : B.nightglass);
      }
    }
  }
  lw.set(0, 2, 19, B.trial_altar);

  // Treasury chest pedestals
  for (const sx of [-4, 4]) {
    lw.set(sx, 1, 23, B.gilded_bricks);
    lw.set(sx, 1, 24, B.nightglass);
    lw.set(sx, 2, 24, B.crystal_violet);
    lw.set(sx, 3, 24, B.sporelamp);
  }

  // --- Final Pass: Entities placed strictly AFTER all carving ---
  lw.crate(-3, 1, -24, 'hollow');
  lw.crate(3, 1, -24, 'hollow');
  lw.nest(-6, 1, 2, 'mycelid_knight');
  lw.nest(6, 1, 2, 'glowmaw');
  lw.chest(-4, 2, 23, p.vaultLoot);
  lw.chest(4, 2, 23, p.vaultLoot);
}

// ---- 4. Celestial Spire Citadel (Sky Islands, dim 2) --------------------------------

function stampTaperedKeel(lw: LocalWriter, cx: number, cz: number, rx: number, rz: number, depth: number): void {
  for (let d = 1; d <= depth; d++) {
    const t = 1 - d / (depth + 1);
    const sx = Math.max(0, Math.round(rx * t));
    const sz = Math.max(0, Math.round(rz * t));
    for (let dz = -sz; dz <= sz; dz++) {
      for (let dx = -sx; dx <= sx; dx++) {
        const nx = sx === 0 ? 0 : dx / (sx + 0.4);
        const nz = sz === 0 ? 0 : dz / (sz + 0.4);
        if (nx * nx + nz * nz > 1.05) continue;
        const tip = d === depth && dx === 0 && dz === 0;
        const rim = d === 1 && (Math.abs(dx) === sx || Math.abs(dz) === sz);
        lw.set(cx + dx, -d, cz + dz, tip ? B.prism_crystal : rim ? B.wardstone : B.riftstone);
      }
    }
  }
}

function buildCelestialCitadel(lw: LocalWriter, p: DungeonPlacement): void {
  // Clear open sky space across the entire citadel silhouette so passing islands never clip inside
  lw.fill(-9, 1, -26, 9, 19, 26, 0);

  // --- Room 1: Floating Wardstone Courtyard (lz = -25..-11, lx = -8..8) ---
  stampTaperedKeel(lw, 0, -18, 8, 7, 6);
  for (let lz = -25; lz <= -11; lz++) {
    for (let lx = -8; lx <= 8; lx++) {
      const ax = Math.abs(lx), az = Math.abs(lz + 18);
      if (ax + az > 13) continue;
      const border = ax === 8 || az === 7 || ax + az === 13;
      const axis = lx === 0 || lz === -18;
      lw.set(lx, 0, lz, border ? B.wardstone : axis ? B.gilded_bricks : B.riftstone);
      // Low open sky-balustrades around the perimeter (leaving +Z bridgeway open)
      if (border && !(lz === -11 && ax <= 2) && ((lx + lz) & 1) === 0) {
        lw.set(lx, 1, lz, B.wardstone);
      }
    }
  }
  // Four glowing prism_crystal corner beacons & four updraft_pad launch pads
  for (const sx of [-7, 7]) {
    for (const sz of [-24, -12]) {
      lw.set(sx, 0, sz, B.wardstone);
      for (let ly = 1; ly <= 4; ly++) lw.set(sx, ly, sz, ly === 3 ? B.gilded_bricks : B.wardstone);
      lw.set(sx, 5, sz, B.prism_crystal);
      lw.set(sx, 6, sz, B.lantern);
    }
  }
  for (const sx of [-4, 4]) {
    for (const sz of [-22, -14]) {
      lw.set(sx, 1, sz, B.updraft_pad);
    }
  }
  // Central courtyard star-compass plinth
  lw.fill(-1, 1, -19, 1, 1, -17, B.wardstone);
  lw.set(0, 1, -18, B.prism_crystal);
  lw.set(0, 2, -18, B.resonance_pylon);

  // --- Sky-Bridge 1 -> 2 (lz = -10..-6, lx = -3..3) ---
  for (let lz = -10; lz <= -6; lz++) {
    for (let lx = -3; lx <= 3; lx++) {
      const edge = Math.abs(lx) === 3;
      lw.set(lx, -1, lz, B.riftstone);
      lw.set(lx, 0, lz, edge ? B.wardstone : lx === 0 ? B.gilded_bricks : B.wardstone);
      if (edge && (lz & 1) === 0) lw.set(lx, 1, lz, B.wardstone);
    }
  }
  // Hovering prism sky-archway over the bridge midpoint (lz = -8)
  for (let ly = 1; ly <= 5; ly++) {
    lw.set(-3, ly, -8, ly === 4 ? B.prism_crystal : B.wardstone);
    lw.set(3, ly, -8, ly === 4 ? B.prism_crystal : B.wardstone);
  }
  lw.set(-2, 6, -8, B.gilded_bricks);
  lw.set(-1, 7, -8, B.prism_crystal);
  lw.set(0, 7, -8, B.gold_block);
  lw.set(1, 7, -8, B.prism_crystal);
  lw.set(2, 6, -8, B.gilded_bricks);

  // --- Room 2: Prism-Column Sanctuary (lz = -5..11, lx = -9..9) ---
  stampTaperedKeel(lw, 0, 3, 9, 8, 8);
  for (let lz = -5; lz <= 11; lz++) {
    for (let lx = -8; lx <= 8; lx++) {
      const ax = Math.abs(lx), az = Math.abs(lz - 3);
      if (ax + az > 14) continue;
      const border = ax === 8 || az === 8 || ax + az === 14;
      const aisle = ax <= 1 || az <= 1;
      lw.set(lx, 0, lz, border ? B.gilded_bricks : aisle ? B.wardstone : (ax + az) % 2 === 0 ? B.riftstone : B.star_planks);
    }
  }
  // Eight towering prism-crystal, wardstone & gilded-brick sanctuary columns with soaring hovering arches
  for (const pz of [-3, 1, 5, 9]) {
    for (const px of [-6, 6]) {
      lw.set(px, 1, pz, B.gilded_bricks);
      for (let ly = 2; ly <= 10; ly++) {
        lw.set(px, ly, pz, ly % 3 === 0 ? B.prism_crystal : ly % 2 === 0 ? B.wardstone : B.gilded_bricks);
      }
      lw.set(px, 11, pz, B.prism_crystal);
      lw.set(px + (px < 0 ? 1 : -1), 11, pz, B.gilded_bricks);
    }
    // Hovering sky-arch spanning across the sanctuary at ly = 12..13
    for (let lx = -4; lx <= 4; lx++) {
      const ay = Math.abs(lx) <= 1 ? 13 : 12;
      lw.set(lx, ay, pz, lx === 0 ? B.lumenite_block : Math.abs(lx) === 2 ? B.prism_crystal : B.gilded_bricks);
    }
  }
  // Side resonance pylons & aerial updraft pads
  lw.set(-7, 1, 3, B.updraft_pad);
  lw.set(7, 1, 3, B.updraft_pad);
  lw.set(-5, 1, -1, B.resonance_pylon);
  lw.set(5, 1, -1, B.resonance_pylon);
  lw.set(-5, 1, 7, B.resonance_pylon);
  lw.set(5, 1, 7, B.resonance_pylon);

  // --- Puzzle-Sealed Astral Portal (lz = 12..14) ---
  for (let lz = 12; lz <= 14; lz++) {
    for (let lx = -3; lx <= 3; lx++) {
      lw.set(lx, -1, lz, B.riftstone);
      lw.set(lx, 0, lz, Math.abs(lx) <= 1 ? B.gilded_bricks : B.wardstone);
    }
  }
  // Twin prism obelisk portal jambs at lz = 13
  for (let ly = 1; ly <= 7; ly++) {
    lw.set(-2, ly, 13, ly === 4 || ly === 7 ? B.prism_crystal : ly % 2 === 0 ? B.gilded_bricks : B.wardstone);
    lw.set(2, ly, 13, ly === 4 || ly === 7 ? B.prism_crystal : ly % 2 === 0 ? B.gilded_bricks : B.wardstone);
    lw.set(-3, ly, 13, ly <= 5 ? B.wardstone : 0);
    lw.set(3, ly, 13, ly <= 5 ? B.wardstone : 0);
  }
  lw.set(-1, 4, 13, B.gilded_bricks);
  lw.set(0, 4, 13, B.prism_crystal);
  lw.set(1, 4, 13, B.gilded_bricks);
  lw.set(-1, 5, 13, B.wardstone);
  lw.set(0, 5, 13, B.gold_block);
  lw.set(1, 5, 13, B.wardstone);
  // Sealed B.fitted_stone vault gate across lx = -1..1, ly = 1..3, lz = 13
  lw.fill(-1, 1, 13, 1, 3, 13, B.fitted_stone);

  // --- Room 3: Astral Vault beneath Crystalline Prism Spire Dome (lz = 15..25, lx = -7..7) ---
  stampTaperedKeel(lw, 0, 20, 7, 6, 7);
  for (let lz = 15; lz <= 25; lz++) {
    for (let lx = -7; lx <= 7; lx++) {
      const ax = Math.abs(lx), az = Math.abs(lz - 20);
      if (ax + az > 10) continue;
      const wall = ax === 7 || az === 5 || ax + az === 10;
      lw.set(lx, 0, lz, wall ? B.gilded_bricks : (ax <= 2 && az <= 2) ? B.lumenite_block : B.wardstone);
      if (wall) {
        for (let ly = 1; ly <= 6; ly++) {
          const openDoor = lz === 15 && ax <= 1 && ly <= 3;
          if (openDoor) {
            lw.set(lx, ly, lz, 0);
          } else {
            const win = ly === 3 && ((ax === 7 && az % 2 === 1) || (az === 5 && ax % 2 === 1));
            lw.set(lx, ly, lz, win ? B.prism_crystal : ly === 6 ? B.gilded_bricks : (ly === 1 ? B.nightglass : B.wardstone));
          }
        }
      }
    }
  }
  // Soaring crystalline prism spire dome (ly = 7..18)
  for (let ly = 7; ly <= 14; ly++) {
    const rad = Math.max(1, 7 - Math.floor((ly - 6) * 0.85));
    for (let lz = 15; lz <= 25; lz++) {
      for (let lx = -7; lx <= 7; lx++) {
        const ax = Math.abs(lx), az = Math.abs(lz - 20);
        const m = Math.max(ax, az);
        if (m === rad && ax + az <= rad + Math.max(1, Math.floor(rad * 0.6))) {
          const rib = lx === 0 || lz === 20 || ax === az;
          lw.set(lx, ly, lz, rib ? B.prism_crystal : ly % 2 === 0 ? B.gilded_bricks : B.wardstone);
        }
      }
    }
  }
  // Spire pinnacle (ly = 15..18)
  lw.set(0, 15, 20, B.gilded_bricks);
  lw.set(0, 16, 20, B.prism_crystal);
  lw.set(0, 17, 20, B.gold_block);
  lw.set(0, 18, 20, B.prism_crystal);

  // Central astral dais & trial altar (lx = -2..2, lz = 18..22)
  for (let lz = 18; lz <= 22; lz++) {
    for (let lx = -2; lx <= 2; lx++) {
      if (Math.abs(lx) + Math.abs(lz - 20) <= 2) {
        lw.set(lx, 1, lz, (lx === 0 && lz === 20) ? B.gold_block : B.gilded_bricks);
      }
    }
  }
  lw.set(0, 2, 20, B.trial_altar);

  // Flanking treasure pedestals & beacons
  for (const sx of [-4, 4]) {
    lw.set(sx, 1, 23, B.gilded_bricks);
    lw.set(sx, 1, 24, B.wardstone);
    lw.set(sx, 2, 24, B.prism_crystal);
    lw.set(sx, 3, 24, B.lantern);
  }

  // --- Final Pass: Entities placed strictly AFTER all carving ---
  lw.crate(-3, 1, -18, 'rift');
  lw.crate(3, 1, -18, 'rift');
  lw.nest(-4, 1, 3, 'shardling');
  lw.nest(4, 1, 3, 'aether_wisp');
  lw.chest(-4, 2, 23, p.vaultLoot);
  lw.chest(4, 2, 23, p.vaultLoot);
}

// ---- Public build entry point -------------------------------------------------------

export function buildDungeon(w: ChunkWriter, p: DungeonPlacement): void {
  const lw = makeLocalWriter(w, p.x, p.y, p.z, p.dir);
  switch (p.kind) {
    case 'seam_catacomb': buildSeamCatacomb(lw, p); break;
    case 'sun_reliquary': buildSunReliquary(lw, p); break;
    case 'ashen_sanctum': buildAshenSanctum(lw, p); break;
    case 'celestial_citadel': buildCelestialCitadel(lw, p); break;
  }
}

// ---- Deterministic region placement & chunk stamping --------------------------------

function rawDungeonAt(
  spec: DungeonSpec,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
): DungeonPlacement | null {
  if (gen < DUNGEON_SINCE_GEN) return null;
  if (hash01(rx, spec.salt, rz, seed) >= spec.chance) return null;
  const size = spec.cell * 16;
  const margin = spec.reach + 2;
  const x = rx * size + margin + Math.floor(hash01(rx, spec.salt + 1, rz, seed) * (size - margin * 2));
  const z = rz * size + margin + Math.floor(hash01(rx, spec.salt + 2, rz, seed) * (size - margin * 2));
  let dir = (Math.floor(hash01(rx, spec.salt + 4, rz, seed) * 4) & 3) as 0 | 1 | 2 | 3;

  let y = 0;
  let surfaceY = 0;

  if (spec.dim === 0) {
    if (cl) {
      const sp = cl.spawn;
      if ((x - sp[0]) ** 2 + (z - sp[1]) ** 2 < DUNGEON_SPAWN_CLEAR * DUNGEON_SPAWN_CLEAR) return null;
      if (spec.biomes && !spec.biomes.includes(cl.biomeAt(x, z))) return null;

      if (spec.kind === 'seam_catacomb') {
        let found = false;
        for (let rotTry = 0; rotTry < 4; rotTry++) {
          const candDir = ((dir + rotTry) & 3) as 0 | 1 | 2 | 3;
          const [pdx, pdz] = rotateXZ(0, -22, candDir);
          const px = x + pdx, pz = z + pdz;
          const portalH = cl.heightAt(px, pz);
          if (portalH < SEA + 3 || portalH > 205) continue;
          const h1 = cl.heightAt(px + 5, pz), h2 = cl.heightAt(px - 5, pz), h3 = cl.heightAt(px, pz + 5), h4 = cl.heightAt(px, pz - 5);
          const loP = Math.min(portalH, h1, h2, h3, h4), hiP = Math.max(portalH, h1, h2, h3, h4);
          if (loP < SEA + 1 || (spec.maxSlope !== undefined && hiP - loP > spec.maxSlope)) continue;

          // Verify underground chambers stay safely buried beneath solid dry terrain
          let minRoofGround = portalH;
          for (const sz of [-14, 2, 20]) {
            for (const sx of [-5, 0, 5]) {
              const [rdx, rdz] = rotateXZ(sx, sz, candDir);
              const gh = cl.heightAt(x + rdx, z + rdz);
              if (gh < minRoofGround) minRoofGround = gh;
            }
          }
          if (minRoofGround < SEA + 1) continue;
          let candY = Math.max(22, Math.min(portalH - 12, minRoofGround - 12));
          // Align spiral stairwell phase so bottom steps never obstruct the Room 1 doorway
          let topY = portalH - candY;
          const startIdx = ((8 - topY) % 16 + 16) % 16;
          if (startIdx >= 12) {
            const shift = startIdx - 11;
            candY -= shift;
            topY += shift;
          }
          if (candY < 18 || topY < 10 || topY > 28 || minRoofGround < candY + 10) continue;
          dir = candDir;
          y = candY;
          surfaceY = portalH;
          found = true;
          break;
        }
        if (!found) return null;
      } else {
        // sun_reliquary: stepped pyramid sits on dunes while Rooms 2 & 3 sit buried at y - 13..-5
        let found = false;
        for (let rotTry = 0; rotTry < 4; rotTry++) {
          const candDir = ((dir + rotTry) & 3) as 0 | 1 | 2 | 3;
          const [pdx, pdz] = rotateXZ(0, -17, candDir);
          const px = x + pdx, pz = z + pdz;
          const pyrH = cl.heightAt(px, pz);
          const h1 = cl.heightAt(px + 8, pz), h2 = cl.heightAt(px - 8, pz), h3 = cl.heightAt(px, pz + 8), h4 = cl.heightAt(px, pz - 8);
          const loP = Math.min(pyrH, h1, h2, h3, h4), hiP = Math.max(pyrH, h1, h2, h3, h4);
          if (loP < SEA + 2 || hiP > 205 || (spec.maxSlope !== undefined && hiP - loP > spec.maxSlope)) continue;
          const candY = Math.max(SEA + 2, pyrH);
          // Verify terrain over Rooms 2 & 3 stays at or above candY - 4 so underground chambers remain sealed
          let buried = true;
          for (const sz of [0, 8, 16, 23]) {
            for (const sx of [-6, 0, 6]) {
              const [rdx, rdz] = rotateXZ(sx, sz, candDir);
              if (cl.heightAt(x + rdx, z + rdz) < candY - 4) { buried = false; break; }
            }
            if (!buried) break;
          }
          if (!buried) continue;
          dir = candDir;
          y = candY;
          surfaceY = candY;
          found = true;
          break;
        }
        if (!found) return null;
      }
    } else {
      y = spec.kind === 'seam_catacomb' ? 46 : 78;
      surfaceY = spec.kind === 'seam_catacomb' ? 59 : 78;
    }
  } else if (spec.dim === 1) {
    // Hollows: safely nestled inside cavern band [52..81]
    y = 52 + Math.floor(hash01(rx, spec.salt + 3, rz, seed) * 30);
    surfaceY = y;
  } else {
    // Skyrift: harmoniously anchored near island layer within [136..154] with sculpted tapered keel
    const sky = skyOf(seed);
    let maxTop = -1;
    for (let dz = -12; dz <= 12; dz += 6) {
      for (let dx = -12; dx <= 12; dx += 6) {
        for (let layer = 0; layer < 2; layer++) {
          const l = sky.layer(x + dx, z + dz, layer);
          if (l && l[1] > maxTop) maxTop = l[1];
        }
      }
    }
    if (maxTop >= 118 && maxTop <= 146) {
      y = Math.max(136, Math.min(154, maxTop + 8));
    } else {
      y = 136 + Math.floor(hash01(rx, spec.salt + 3, rz, seed) * 19);
    }
    surfaceY = y;
  }

  return buildPlacementMeta(spec.kind, x, y, z, surfaceY, dir);
}

/** Check whether a candidate overlaps any earlier sibling dungeon kind in the same dimension. */
function overlapsEarlierDungeon(
  p: DungeonPlacement,
  spec: DungeonSpec,
  seed: number,
  cl: Climate | null,
  gen: number,
): boolean {
  for (const otherKind of DUNGEON_KINDS) {
    if (otherKind === spec.kind) break;
    const u = DUNGEON_SPECS[otherKind];
    if (u.dim !== spec.dim) continue;
    const minDist = spec.reach + u.reach + 24;
    const size = u.cell * 16;
    for (let rz = Math.floor((p.z - minDist) / size); rz <= Math.floor((p.z + minDist) / size); rz++) {
      for (let rx = Math.floor((p.x - minDist) / size); rx <= Math.floor((p.x + minDist) / size); rx++) {
        const q = rawDungeonAt(u, rx, rz, seed, cl, gen);
        if (q && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < minDist * minDist) return true;
      }
    }
  }
  return false;
}

/** Deterministic dungeon placement for a region, or null if skipped/blocked. */
export function dungeonAt(
  kind: DungeonKind,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: DungeonBlockCheck,
): DungeonPlacement | null {
  const spec = DUNGEON_SPECS[kind];
  const p = rawDungeonAt(spec, rx, rz, seed, cl, gen);
  if (!p) return null;
  if (overlapsEarlierDungeon(p, spec, seed, cl, gen)) return null;
  if (isLandmarkNear(p.x, p.z, spec.reach, spec.dim, seed, cl, gen)) return null;
  if (isBlocked && isBlocked(p.x, p.z, spec.reach, spec.dim)) return null;
  return p;
}

/** Nearest dungeon complex of a given kind to (x, z), searching outward ring by ring. */
export function locateDungeon(
  kind: DungeonKind,
  x: number,
  z: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: DungeonBlockCheck,
  maxRings = 10,
): DungeonPlacement | null {
  if (gen < DUNGEON_SINCE_GEN) return null;
  const spec = DUNGEON_SPECS[kind];
  const size = spec.cell * 16;
  const rx0 = Math.floor(x / size), rz0 = Math.floor(z / size);
  let best: DungeonPlacement | null = null;
  let bestDistSq = Infinity;
  for (let ring = 0; ring <= maxRings; ring++) {
    for (let dz = -ring; dz <= ring; dz++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const p = dungeonAt(kind, rx0 + dx, rz0 + dz, seed, cl, gen, isBlocked);
        if (!p) continue;
        const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d2 < bestDistSq) { bestDistSq = d2; best = p; }
      }
    }
    if (best && bestDistSq < (ring * size) ** 2) break;
  }
  return best;
}

/** Return all dungeon complexes whose footprint overlaps chunk (cx, cz) in `dim`. */
export function dungeonsNearChunk(
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: DungeonBlockCheck,
): DungeonPlacement[] {
  if (gen < DUNGEON_SINCE_GEN) return [];
  const x0 = cx * 16, z0 = cz * 16;
  const out: DungeonPlacement[] = [];
  for (const kind of DUNGEON_KINDS) {
    const spec = DUNGEON_SPECS[kind];
    if (spec.dim !== dim) continue;
    const rx = Math.floor(cx / spec.cell), rz = Math.floor(cz / spec.cell);
    // Cheap bounds rejection BEFORE running landmark & structure clearance checks
    const raw = rawDungeonAt(spec, rx, rz, seed, cl, gen);
    if (!raw) continue;
    if (raw.x + spec.reach < x0 || raw.x - spec.reach > x0 + 15 || raw.z + spec.reach < z0 || raw.z - spec.reach > z0 + 15) continue;
    if (overlapsEarlierDungeon(raw, spec, seed, cl, gen)) continue;
    if (isLandmarkNear(raw.x, raw.z, spec.reach, spec.dim, seed, cl, gen)) continue;
    if (isBlocked && isBlocked(raw.x, raw.z, spec.reach, spec.dim)) continue;
    out.push(raw);
  }
  return out;
}

/** Stamp any dungeon complexes overlapping chunk (cx, cz) into `w`. */
export function placeDungeonsInChunk(
  w: ChunkWriter,
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: DungeonBlockCheck,
): DungeonPlacement[] {
  const hits = dungeonsNearChunk(dim, cx, cz, seed, cl, gen, isBlocked);
  for (const p of hits) {
    buildDungeon(w, p);
  }
  return hits;
}
