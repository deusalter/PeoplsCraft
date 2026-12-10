// Biome-integrated procedural loot landmarks across all three dimensions.
// Each landmark sits on its own deterministic spacing grid, clears spawn (>= 72 blocks)
// and existing structures/sites, and pairs handcrafted 3D voxel architecture with a guarded
// high-value loot chest.
import { SEA } from '../../core/constants';
import { hash01 } from '../../core/noise';
import { B } from '../../data/blocks';
import { BIOME } from '../../data/biomes';
import type { Climate } from './climate';
import { skyOf } from './sky';
import type { ChunkWriter } from './types';

export type LandmarkKind =
  | 'briar_shrine'
  | 'sun_obelisk'
  | 'frost_watchtower'
  | 'mycelial_cathedral'
  | 'skyrift_astrolabe'
  | 'seam_wayshrine';

export const LANDMARK_KINDS: readonly LandmarkKind[] = [
  'briar_shrine',
  'sun_obelisk',
  'frost_watchtower',
  'mycelial_cathedral',
  'skyrift_astrolabe',
  'seam_wayshrine',
] as const;

export interface LandmarkPlacement {
  kind: LandmarkKind;
  x: number;
  y: number;
  z: number;
  dim: 0 | 1 | 2;
  lootTable: string;
  guardMob: string;
  guardCount: number;
}

export interface LandmarkSpec {
  kind: LandmarkKind;
  dim: 0 | 1 | 2;
  cell: number;
  chance: number;
  radius: number;
  salt: number;
  lootTable: string;
  guardMob: string;
  guardCount: number;
  biomes?: readonly number[];
  maxSlope?: number;
}

export type BlockSetter = (x: number, y: number, z: number, id: number) => void;
export type ChestAdder = (x: number, y: number, z: number, table: string) => void;
export type LandmarkBlockCheck = (x: number, z: number, radius: number, dim: number) => boolean;

/** Minimum horizontal distance from overworld spawn to any landmark. */
export const LANDMARK_SPAWN_CLEAR = 72;
/** Minimum generator version that stamps biome landmarks (keeps v1 and v2 worlds unchanged). */
export const LANDMARK_SINCE_GEN = 3;

const SEAM_BIOMES: readonly number[] = [
  BIOME.crags, BIOME.swamp, BIOME.plains, BIOME.forest, BIOME.palewood,
  BIOME.bloomvale, BIOME.taiga, BIOME.tundra, BIOME.desert, BIOME.savanna, BIOME.jungle,
];

export const LANDMARK_SPECS: Record<LandmarkKind, LandmarkSpec> = {
  briar_shrine: {
    kind: 'briar_shrine', dim: 0, cell: 16, chance: 0.65, radius: 8, salt: 503,
    lootTable: 'ruin', guardMob: 'thornling', guardCount: 3,
    biomes: [BIOME.forest, BIOME.plains, BIOME.bloomvale, BIOME.palewood], maxSlope: 8,
  },
  sun_obelisk: {
    kind: 'sun_obelisk', dim: 0, cell: 16, chance: 0.72, radius: 9, salt: 509,
    lootTable: 'sand', guardMob: 'cinder_wisp', guardCount: 3,
    biomes: [BIOME.desert, BIOME.savanna], maxSlope: 10,
  },
  frost_watchtower: {
    kind: 'frost_watchtower', dim: 0, cell: 16, chance: 0.68, radius: 7, salt: 521,
    lootTable: 'dungeon', guardMob: 'frost_stalker', guardCount: 3,
    biomes: [BIOME.tundra, BIOME.taiga, BIOME.peaks], maxSlope: 10,
  },
  mycelial_cathedral: {
    kind: 'mycelial_cathedral', dim: 1, cell: 14, chance: 0.72, radius: 10, salt: 541,
    lootTable: 'hollow', guardMob: 'mycelid_knight', guardCount: 2,
  },
  skyrift_astrolabe: {
    kind: 'skyrift_astrolabe', dim: 2, cell: 14, chance: 0.72, radius: 11, salt: 547,
    lootTable: 'air_inner', guardMob: 'shardling', guardCount: 2,
  },
  seam_wayshrine: {
    kind: 'seam_wayshrine', dim: 0, cell: 24, chance: 0.45, radius: 11, salt: 563,
    lootTable: 'sea_inner', guardMob: 'rustbound', guardCount: 2,
    biomes: SEAM_BIOMES, maxSlope: 10,
  },
};

// ---- Architectural helpers ----------------------------------------------------------

function fillBox(set: BlockSetter, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number): void {
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) set(x, y, z, id);
}

function fillDisc(
  set: BlockSetter,
  ox: number,
  y: number,
  oz: number,
  R: number,
  pick: (dx: number, dz: number, distSq: number) => number,
): void {
  const lim = R * R + R;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dz * dz;
      if (d2 <= lim) set(ox + dx, y, oz + dz, pick(dx, dz, d2));
    }
}

function placeChest(set: BlockSetter, addChest: ChestAdder, x: number, y: number, z: number, table: string): void {
  set(x, y, z, B.chest);
  addChest(x, y, z, table);
}

// ---- 1. Briar Shrine (Forest / Meadow, dim 0, loot 'ruin') --------------------------

function buildBriarShrine(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  const mossOrBrick = (dx: number, dz: number, k = 0): number =>
    (((dx * 7 + dz * 13 + k * 5) & 3) === 0 ? B.stone_bricks : ((dx + dz + k) & 1) === 0 ? B.mossy_bricks : B.moss_stone);

  // Clear interior & canopy volume so hillsides/trees never clip through the shrine
  for (let dz = -6; dz <= 6; dz++) {
    for (let dx = -6; dx <= 6; dx++) {
      if (Math.abs(dx) + Math.abs(dz) > 9) continue;
      for (let dy = 1; dy <= 11; dy++) set(ox + dx, oy + dy, oz + dz, 0);
    }
  }

  // Grounded stone foundation skirt down to oy - 4 for natural hillside blending
  for (let dz = -5; dz <= 5; dz++) {
    for (let dx = -5; dx <= 5; dx++) {
      if (Math.abs(dx) + Math.abs(dz) > 8) continue;
      for (let dy = -4; dy <= -1; dy++) set(ox + dx, oy + dy, oz + dz, dy === -1 ? B.moss_stone : B.cobble);
      set(ox + dx, oy, oz + dz, mossOrBrick(dx, dz));
    }
  }

  // Raised inner sanctuary deck (dy = 1) with oak plank walkways and central dressed-stone mosaic
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
      const center = Math.abs(dx) <= 1 && Math.abs(dz) <= 1;
      const walkway = dx === 0 || dz === 0;
      set(ox + dx, oy + 1, oz + dz, center ? B.wardstone : edge ? mossOrBrick(dx, dz, 1) : walkway ? B.oak_planks : B.mossy_bricks);
    }
  }

  // Four cardinal stepped approaches with flanking lantern bollards and stepping stones
  const cardinals: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [sx, sz] of cardinals) {
    const px = -sz, pz = sx;
    // Wide step threshold at radius 4 and garden stepping stones at 5..6
    for (let side = -1; side <= 1; side++) {
      set(ox + sx * 4 + px * side, oy, oz + sz * 4 + pz * side, side === 0 ? B.stone_bricks : B.mossy_bricks);
    }
    set(ox + sx * 5, oy, oz + sz * 5, B.path);
    set(ox + sx * 6, oy, oz + sz * 6, B.moss_stone);
    // Flanking stone bollards topped with warm lanterns
    for (const side of [-2, 2]) {
      const bx = ox + sx * 4 + px * side, bz = oz + sz * 4 + pz * side;
      set(bx, oy + 1, bz, B.mossy_bricks);
      set(bx, oy + 2, bz, B.lantern);
    }
  }

  // Four living oak-log pillars at (+/-3, +/-3) wrapped in leaves, roots, and inward lantern brackets
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = ox + sx * 3, cz = oz + sz * 3;
      set(cx, oy + 1, cz, B.mossy_bricks);
      for (let dy = 2; dy <= 7; dy++) set(cx, oy + dy, cz, B.oak_log);
      // Exposed roots at pillar bases
      set(cx + sx, oy + 1, cz, B.oak_log);
      set(cx, oy + 1, cz + sz, B.oak_log);
      // Draped vine-like oak leaf canopy wrapping the upper columns
      for (let dy = 5; dy <= 8; dy++) {
        set(cx + sx, oy + dy, cz, B.oak_leaves);
        set(cx, oy + dy, cz + sz, B.oak_leaves);
        if (dy >= 6) set(cx + sx, oy + dy, cz + sz, B.oak_leaves);
      }
      set(cx + sx, oy + 4, cz, B.oak_leaves);
      set(cx, oy + 3, cz + sz, B.oak_leaves);
      // Inward timber bracket with perched lantern
      set(ox + sx * 2, oy + 5, oz + sz * 2, B.oak_planks);
      set(ox + sx * 2, oy + 6, oz + sz * 2, B.lantern);
    }
  }

  // Four sweeping open mossy archways spanning between the corner pillars (dy = 6..8)
  for (const s of [-3, 3]) {
    // Arch along X at z = s
    set(ox - 2, oy + 6, oz + s, B.mossy_bricks); set(ox + 2, oy + 6, oz + s, B.mossy_bricks);
    set(ox - 2, oy + 7, oz + s, B.stone_bricks); set(ox + 2, oy + 7, oz + s, B.stone_bricks);
    set(ox - 1, oy + 7, oz + s, B.mossy_bricks); set(ox + 1, oy + 7, oz + s, B.mossy_bricks);
    set(ox, oy + 8, oz + s, B.mossy_bricks);
    // Arch along Z at x = s
    set(ox + s, oy + 6, oz - 2, B.mossy_bricks); set(ox + s, oy + 6, oz + 2, B.mossy_bricks);
    set(ox + s, oy + 7, oz - 2, B.stone_bricks); set(ox + s, oy + 7, oz + 2, B.stone_bricks);
    set(ox + s, oy + 7, oz - 1, B.mossy_bricks); set(ox + s, oy + 7, oz + 1, B.mossy_bricks);
    set(ox + s, oy + 8, oz, B.mossy_bricks);
  }

  // Vaulted mossy hip roof (dy = 8..10) with weathered leaves and lantern finial
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (Math.abs(dx) === 3 || Math.abs(dz) === 3) {
        set(ox + dx, oy + 8, oz + dz, mossOrBrick(dx, dz, 2));
      }
    }
  }
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) === 2 || Math.abs(dz) === 2) {
        set(ox + dx, oy + 9, oz + dz, mossOrBrick(dx, dz, 3));
      }
    }
  }
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      set(ox + dx, oy + 10, oz + dz, dx === 0 && dz === 0 ? B.wardstone : mossOrBrick(dx, dz, 4));
    }
  }
  // Overgrown roof foliage tufts and crowning beacon lantern
  set(ox, oy + 11, oz, B.lantern);
  set(ox + 2, oy + 10, oz - 2, B.oak_leaves);
  set(ox - 2, oy + 10, oz + 2, B.oak_leaves);
  set(ox - 3, oy + 9, oz - 1, B.oak_leaves);
  set(ox + 3, oy + 9, oz + 1, B.flower_blue);
  set(ox - 1, oy + 9, oz + 3, B.flower_yellow);

  // Central glowing hearth pedestal, recessed altar chest niche, and woodland flora
  set(ox, oy + 2, oz, B.hearth_brazier);
  set(ox, oy + 2, oz + 2, B.relic_pedestal);
  set(ox - 2, oy + 2, oz, B.glowshroom);
  set(ox + 2, oy + 2, oz, B.glowshroom);

  // Recessed north treasure alcove framing the loot chest
  set(ox - 1, oy + 2, oz - 2, B.mossy_bricks);
  set(ox + 1, oy + 2, oz - 2, B.mossy_bricks);
  set(ox - 1, oy + 3, oz - 2, B.stone_bricks);
  set(ox + 1, oy + 3, oz - 2, B.stone_bricks);
  set(ox, oy + 4, oz - 2, B.mossy_bricks);
  set(ox, oy + 5, oz - 2, B.lantern);
  placeChest(set, addChest, ox, oy + 2, oz - 2, LANDMARK_SPECS.briar_shrine.lootTable);

  // Wildflowers and ferns tucked around outer terrace
  set(ox - 4, oy + 1, oz - 3, B.fern);
  set(ox + 4, oy + 1, oz + 3, B.fern);
  set(ox + 3, oy + 1, oz - 4, B.flower_yellow);
  set(ox - 3, oy + 1, oz + 4, B.flower_blue);
}

// ---- 2. Sun Obelisk (Desert / Savanna, dim 0, loot 'sand') --------------------------

function buildSunObelisk(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Clear volume above pyramid base
  fillBox(set, ox - 7, oy + 1, oz - 7, ox + 7, oy + 18, oz + 7, 0);

  // Deep sandstone foundation beneath pyramid + sunken vault
  fillBox(set, ox - 6, oy - 5, oz - 6, ox + 6, oy - 1, oz + 6, B.sandstone);

  // Half-sunken stepped sandstone pyramid base (dy = 0..3) with windblown sand drifts on outer rim
  for (let dz = -6; dz <= 6; dz++) {
    for (let dx = -6; dx <= 6; dx++) {
      const m = Math.max(Math.abs(dx), Math.abs(dz));
      const drifted = m === 6 && ((dx * 3 + dz * 5) & 3) === 0;
      set(ox + dx, oy, oz + dz, drifted ? B.sand : m === 6 ? B.sandstone : B.sandstone_bricks);
    }
  }
  for (let dz = -5; dz <= 5; dz++) {
    for (let dx = -5; dx <= 5; dx++) {
      const m = Math.max(Math.abs(dx), Math.abs(dz));
      set(ox + dx, oy + 1, oz + dz, m === 5 && (Math.abs(dx) <= 1 || Math.abs(dz) <= 1) ? B.gilded_bricks : B.sandstone_bricks);
    }
  }
  for (let dz = -4; dz <= 4; dz++) {
    for (let dx = -4; dx <= 4; dx++) {
      const m = Math.max(Math.abs(dx), Math.abs(dz));
      set(ox + dx, oy + 2, oz + dz, m === 4 ? B.gilded_bricks : B.sandstone_bricks);
    }
  }
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const m = Math.max(Math.abs(dx), Math.abs(dz));
      set(ox + dx, oy + 3, oz + dz, m === 3 || m === 1 ? B.gilded_bricks : B.sandstone_bricks);
    }
  }

  // Tall tapering gilded-brick & sandstone obelisk rising 14 blocks above podium (dy = 4..17)
  // Lower 3x3 shaft (dy = 4..7) with glowing amber/ember niches on all 4 cardinal faces
  for (let dy = 4; dy <= 7; dy++) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const corner = Math.abs(dx) === 1 && Math.abs(dz) === 1;
        const face = Math.abs(dx) + Math.abs(dz) === 1;
        if (dy === 5 && face) {
          set(ox + dx, oy + dy, oz + dz, 0); // recessed niche opening
        } else if (dy === 5 && dx === 0 && dz === 0) {
          set(ox + dx, oy + dy, oz + dz, B.crystal_amber); // glowing ember heart visible through niches
        } else {
          set(ox + dx, oy + dy, oz + dz, corner || dy === 7 ? B.gilded_bricks : B.sandstone_bricks);
        }
      }
    }
  }
  // Cardinal torch sconces on the podium ledges flanking the ember niches
  set(ox + 2, oy + 4, oz, B.torch);
  set(ox - 2, oy + 4, oz, B.torch);
  set(ox, oy + 4, oz - 2, B.torch);
  set(ox, oy + 4, oz + 2, B.torch);

  // Mid tapering cross-section (dy = 8..11) with solar crystal inlay and corner torches
  for (let dy = 8; dy <= 11; dy++) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > 1) continue;
        const isCore = dx === 0 && dz === 0;
        if (dy === 9 && !isCore) {
          set(ox + dx, oy + dy, oz + dz, B.crystal_amber);
        } else {
          set(ox + dx, oy + dy, oz + dz, dy % 2 === 0 ? B.gilded_bricks : B.sandstone_bricks);
        }
      }
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) set(ox + sx, oy + 8, oz + sz, B.torch);

  // Upper slender gilded obelisk spire (dy = 12..17)
  set(ox, oy + 12, oz, B.gilded_bricks);
  set(ox, oy + 13, oz, B.sandstone_bricks);
  set(ox, oy + 14, oz, B.gilded_bricks);
  set(ox, oy + 15, oz, B.gold_block);
  set(ox, oy + 16, oz, B.crystal_amber);
  set(ox, oy + 17, oz, B.gold_block);

  // 4 flanking gilded colonnade pillars at (+/-5, +/-5) with brazier crowns and broken lintels
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = ox + sx * 5, pz = oz + sz * 5;
      set(px, oy + 1, pz, B.gilded_bricks);
      for (let dy = 2; dy <= 5; dy++) set(px, oy + dy, pz, dy === 4 ? B.gilded_bricks : B.sandstone_bricks);
      set(px, oy + 6, pz, B.gilded_bricks);
      set(px, oy + 7, pz, B.hearth_brazier);
      // Weathered lintel stub reaching inward
      set(px - sx, oy + 6, pz, B.sandstone_bricks);
      set(px, oy + 6, pz - sz, B.sandstone_bricks);
    }
  }

  // Sunken vault chest chamber directly beneath the obelisk with stepped +Z descent
  // Carve descending sunlit corridor on +Z face (dz = 6 down to dz = 2)
  for (let dx = -1; dx <= 1; dx++) {
    // Open entryway stairs stepping down from oy -> oy - 3
    for (let dy = 1; dy <= 3; dy++) set(ox + dx, oy + dy, oz + 5, 0);
    set(ox + dx, oy, oz + 5, B.sandstone_bricks);
    for (let dy = 0; dy <= 3; dy++) set(ox + dx, oy + dy, oz + 4, 0);
    set(ox + dx, oy - 1, oz + 4, B.sandstone_bricks);
    for (let dy = -1; dy <= 2; dy++) set(ox + dx, oy + dy, oz + 3, 0);
    set(ox + dx, oy - 2, oz + 3, B.gilded_bricks);
    for (let dy = -2; dy <= 1; dy++) set(ox + dx, oy + dy, oz + 2, 0);
    set(ox + dx, oy - 3, oz + 2, B.sandstone_bricks);
  }
  // Portal arch frame above the sunken vault entrance at dz = 4
  set(ox - 2, oy + 2, oz + 4, B.gilded_bricks); set(ox + 2, oy + 2, oz + 4, B.gilded_bricks);
  set(ox - 2, oy + 3, oz + 4, B.sandstone_bricks); set(ox + 2, oy + 3, oz + 4, B.sandstone_bricks);
  set(ox - 1, oy + 3, oz + 4, B.gilded_bricks); set(ox, oy + 3, oz + 4, B.gilded_bricks); set(ox + 1, oy + 3, oz + 4, B.gilded_bricks);
  set(ox - 2, oy + 4, oz + 4, B.lantern); set(ox + 2, oy + 4, oz + 4, B.lantern);

  // Sunken vault chamber (dx = -2..2, dz = -2..1, dy = -3..-1)
  fillBox(set, ox - 2, oy - 3, oz - 2, ox + 2, oy - 1, oz + 1, 0);
  // Reinforced gilded floor and ceiling of vault
  for (let dz = -2; dz <= 1; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      set(ox + dx, oy - 4, oz + dz, (dx === 0 || dz === 0) ? B.gilded_bricks : B.sandstone_bricks);
      set(ox + dx, oy, oz + dz, B.sandstone_bricks);
    }
  }
  // Vault torches, solar back-wall crystal, and high-value sand loot chest
  set(ox - 2, oy - 3, oz - 2, B.gilded_bricks); set(ox - 2, oy - 2, oz - 2, B.torch);
  set(ox + 2, oy - 3, oz - 2, B.gilded_bricks); set(ox + 2, oy - 2, oz - 2, B.torch);
  set(ox, oy - 2, oz - 3, B.crystal_amber);
  set(ox - 1, oy - 3, oz - 1, B.gilded_bricks);
  set(ox + 1, oy - 3, oz - 1, B.gilded_bricks);
  placeChest(set, addChest, ox, oy - 3, oz - 1, LANDMARK_SPECS.sun_obelisk.lootTable);
}

// ---- 3. Frost Watchtower (Tundra / Snow / Taiga, dim 0, loot 'dungeon') -------------

function buildFrostWatchtower(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Clear volume around 9x9 buttress apron up to beacon summit
  fillBox(set, ox - 5, oy + 1, oz - 5, ox + 5, oy + 19, oz + 5, 0);

  // Solid foundation skirt down to oy - 5
  fillBox(set, ox - 4, oy - 5, oz - 4, ox + 4, oy - 1, oz + 4, B.cobble);

  // Snowy stone apron at oy (9x9)
  for (let dz = -4; dz <= 4; dz++) {
    for (let dx = -4; dx <= 4; dx++) {
      const inner = Math.abs(dx) <= 3 && Math.abs(dz) <= 3;
      set(ox + dx, oy, oz + dz, inner ? B.stone_bricks : ((dx + dz) & 1) === 0 ? B.cobble : B.snow);
    }
  }

  // Heavy tapered corner buttresses at base (dy = 1..3) capped with snow
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const [bx, bz] of [[sx * 4, sz * 3], [sx * 3, sz * 4]]) {
        set(ox + bx, oy + 1, oz + bz, B.stone_bricks);
        set(ox + bx, oy + 2, oz + bz, B.cobble);
        set(ox + bx, oy + 3, oz + bz, B.snow);
      }
    }
  }

  // Sturdy 7x7 stone-brick & pine-log tower shaft rising 13 blocks (dy = 1..13)
  for (let dy = 1; dy <= 13; dy++) {
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        const ax = Math.abs(dx), az = Math.abs(dz);
        if (ax !== 3 && az !== 3) continue;
        const corner = ax === 3 && az === 3;
        if (corner) {
          set(ox + dx, oy + dy, oz + dz, B.pine_log);
          continue;
        }
        // Arched doorway on +Z face (dx = 0, dy = 1..2; flanking pine frame)
        if (dz === 3 && dx === 0 && (dy === 1 || dy === 2)) {
          set(ox + dx, oy + dy, oz + dz, 0);
          continue;
        }
        if (dz === 3 && ax === 1 && dy <= 3) {
          set(ox + dx, oy + dy, oz + dz, dy === 3 ? B.wardstone : B.pine_log);
          continue;
        }
        // Tall arched window openings on all 4 walls at dy = 5..7 and dy = 10..11
        const centered = (ax === 3 && dz === 0) || (az === 3 && dx === 0);
        if (centered && (dy === 5 || dy === 6 || dy === 10 || dy === 11)) {
          set(ox + dx, oy + dy, oz + dz, 0);
          continue;
        }
        if (centered && (dy === 7 || dy === 12)) {
          set(ox + dx, oy + dy, oz + dz, B.wardstone); // arch keystone
          continue;
        }
        // Masonry banding at dy = 4, 8, 12
        const band = dy === 4 || dy === 8 || dy === 12;
        set(ox + dx, oy + dy, oz + dz, band ? B.wardstone : ((dx + dz + dy) & 3) === 0 ? B.cobble : B.stone_bricks);
      }
    }
  }

  // Warm entrance sconces and stepped snow threshold on +Z
  set(ox, oy, oz + 4, B.stone_bricks);
  set(ox - 2, oy + 1, oz + 4, B.stone_bricks); set(ox - 2, oy + 2, oz + 4, B.lantern);
  set(ox + 2, oy + 1, oz + 4, B.stone_bricks); set(ox + 2, oy + 2, oz + 4, B.lantern);

  // Mid landing deck (dy = 7) and top vault floor (dy = 12) in pine planks
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      set(ox + dx, oy + 12, oz + dz, (dx === 0 && dz === 0) ? B.wardstone : B.pine_planks);
    }
  }
  // Central pine spine rising to top floor
  for (let dy = 1; dy <= 11; dy++) set(ox, oy + dy, oz, B.pine_log);

  // Interior climbable spiral-step ledges winding along the inner walls from dy = 1 to dy = 12
  const spiral: [number, number, number][] = [
    [1, 1, 2], [2, 2, 2], [2, 3, 1], [2, 4, 0], [2, 5, -1], [2, 6, -2],
    [1, 7, -2], [0, 8, -2], [-1, 9, -2], [-2, 10, -2], [-2, 11, -1], [-2, 12, 0],
  ];
  for (const [sx, sy, sz] of spiral) {
    set(ox + sx, oy + sy, oz + sz, B.pine_planks);
    // Keep 2 blocks of headroom clear above every step so players climb smoothly
    set(ox + sx, oy + sy + 1, oz + sz, 0);
    set(ox + sx, oy + sy + 2, oz + sz, 0);
  }
  // Stairwell opening at (-2, 12, 1) and (-2, 12, 0) in top floor
  set(ox - 2, oy + 12, oz + 1, 0);
  set(ox - 2, oy + 12, oz - 1, 0);
  // Interior torches along the climb
  set(ox - 2, oy + 1, oz - 2, B.pine_log); set(ox - 2, oy + 2, oz - 2, B.torch);
  set(ox + 2, oy + 7, oz - 2, B.torch);

  // Overhanging crenellated battlements at dy = 13..15 (rising 15 blocks above base!)
  for (let dz = -4; dz <= 4; dz++) {
    for (let dx = -4; dx <= 4; dx++) {
      const ax = Math.abs(dx), az = Math.abs(dz);
      if (ax === 4 || az === 4) {
        // Corbel parapet floor ring at dy = 13
        set(ox + dx, oy + 13, oz + dz, (ax === 4 && az === 4) ? B.pine_log : B.stone_bricks);
        // Alternating merlons and embrasures at dy = 14..15
        const merlon = (ax === 4 && az === 4) || (ax === 4 && (dz & 1) === 0) || (az === 4 && (dx & 1) === 0);
        if (merlon) {
          set(ox + dx, oy + 14, oz + dz, B.stone_bricks);
          set(ox + dx, oy + 15, oz + dz, (ax === 4 && az === 4) ? B.lantern : B.snow);
        }
      }
    }
  }

  // Glowing prism/lantern beacon summit canopy (dy = 13..18) above the top floor
  for (const sx of [-2, 2]) {
    for (const sz of [-2, 2]) {
      for (let dy = 13; dy <= 15; dy++) set(ox + sx, oy + dy, oz + sz, B.pine_log);
    }
  }
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) === 2 || Math.abs(dz) === 2) set(ox + dx, oy + 16, oz + dz, B.pine_planks);
    }
  }
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      set(ox + dx, oy + 16, oz + dz, dx === 0 && dz === 0 ? B.crystal_cyan : B.ice);
    }
  }
  set(ox, oy + 17, oz, B.prism_crystal);
  set(ox, oy + 18, oz, B.lantern);

  // Top-floor glowing hearth brazier and high-value dungeon loot chest
  set(ox, oy + 13, oz + 1, B.hearth_brazier);
  placeChest(set, addChest, ox, oy + 13, oz - 1, LANDMARK_SPECS.frost_watchtower.lootTable);
}

// ---- 4. Mycelial Cathedral (The Hollow, dim 1, loot 'hollow') -----------------------

function buildMycelialCathedral(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Gothic pointed-arch cross-section height profile for |dx| = 0..7
  const vaultHeight = (adx: number): number => {
    if (adx <= 1) return 11;
    if (adx === 2) return 10;
    if (adx === 3) return 9;
    if (adx === 4) return 8;
    if (adx === 5) return 7;
    if (adx === 6) return 5;
    return 0;
  };

  // Solid deep-rock undercroft foundation (dy = -4..-1)
  fillBox(set, ox - 7, oy - 4, oz - 8, ox + 7, oy - 1, oz + 8, B.gloomstone);

  // Carve grand vaulted gothic cavern shell and interior air nave (dz = -8..8)
  for (let dz = -8; dz <= 8; dz++) {
    const endWall = Math.abs(dz) === 8;
    for (let dx = -7; dx <= 7; dx++) {
      const adx = Math.abs(dx);
      const vh = vaultHeight(adx);
      // Floor
      if (adx <= 6 && !endWall) {
        const aisle = adx <= 1;
        set(ox + dx, oy, oz + dz, aisle ? B.wardstone : adx === 2 ? B.deepstone : adx <= 4 ? B.mycel : B.gloomstone);
      } else {
        set(ox + dx, oy, oz + dz, B.gloomstone);
      }
      // Vault walls, outer rock enclosure, and interior air
      for (let dy = 1; dy <= 12; dy++) {
        if (endWall) {
          // Grand open gothic portal at +Z (entrance) and rose-window apse wall at -Z
          if (dz === 8 && adx <= 2 && dy <= 6 - adx) {
            set(ox + dx, oy + dy, oz + dz, 0);
          } else if (dy <= vh + 1) {
            set(ox + dx, oy + dy, oz + dz, adx === 3 && dy <= 5 ? B.stone_bricks : B.deepstone);
          }
        } else if (dy <= vh) {
          set(ox + dx, oy + dy, oz + dz, 0);
        } else if (dy === vh + 1 && adx <= 6) {
          const cap = ((dx + dz) & 3) === 0 ? B.gloomcap_teal : ((dx * 3 + dz) & 3) === 0 ? B.gloomcap_violet : B.deepstone;
          set(ox + dx, oy + dy, oz + dz, cap);
        } else if (adx === 7 && dy <= 6) {
          set(ox + dx, oy + dy, oz + dz, dy <= 2 ? B.deepstone : B.gloomstone);
        }
      }
    }
  }

  // Side wall buttresses and recessed glowing fungal alcoves along |dx| = 6
  for (let dz = -7; dz <= 7; dz++) {
    for (const sx of [-6, 6]) {
      set(ox + sx, oy + 1, oz + dz, B.deepstone);
      if (Math.abs(dz) % 4 === 0) {
        set(ox + sx, oy + 2, oz + dz, B.sporelamp);
      }
    }
  }

  // 4 pairs of soaring gloom-stem & deep-stone piers with 11-block bone-block vaulted ribs
  for (const rz of [-6, -2, 2, 6]) {
    for (const sx of [-1, 1]) {
      // Pier base & gloom-stem column at dx = +/-5
      set(ox + sx * 5, oy + 1, oz + rz, B.deepstone);
      set(ox + sx * 5, oy + 2, oz + rz, B.stone_bricks);
      for (let dy = 3; dy <= 6; dy++) set(ox + sx * 5, oy + dy, oz + rz, B.gloom_stem);
      set(ox + sx * 5, oy + 7, oz + rz, sx < 0 ? B.gloomcap_teal : B.gloomcap_violet);

      // Sweeping gothic bone-block arch rib rising to dy = 11
      set(ox + sx * 4, oy + 8, oz + rz, B.bone_block);
      set(ox + sx * 3, oy + 9, oz + rz, B.bone_block);
      set(ox + sx * 2, oy + 10, oz + rz, B.bone_block);
      set(ox + sx * 1, oy + 11, oz + rz, B.bone_block);
    }
    // Keystone boss at crown (0, oy + 11, rz)
    set(ox, oy + 11, oz + rz, B.bone_block);
    set(ox, oy + 10, oz + rz, B.gloomcap_violet);
  }

  // Spine rib running the length of the cathedral vault at dx = 0, dy = 11
  for (let dz = -7; dz <= 7; dz++) {
    set(ox, oy + 11, oz + dz, dz % 2 === 0 ? B.bone_block : B.deepstone);
  }

  // Hanging sporelamp chandeliers down the central nave and side aisles
  for (const lz of [-4, 0, 4]) {
    set(ox, oy + 10, oz + lz, B.gloom_stem);
    set(ox, oy + 9, oz + lz, B.gloom_stem);
    set(ox, oy + 8, oz + lz, B.sporelamp);
    // Side aisle hanging lamps
    set(ox - 3, oy + 8, oz + lz, B.gloom_stem); set(ox - 3, oy + 7, oz + lz, B.sporelamp);
    set(ox + 3, oy + 8, oz + lz, B.gloom_stem); set(ox + 3, oy + 7, oz + lz, B.sporelamp);
  }

  // Glowing gothic rose-window inlaid into the north apse wall (dz = -8)
  set(ox, oy + 7, oz - 8, B.crystal_violet);
  for (const [rx, ry] of [[-1, 7], [1, 7], [0, 6], [0, 8]]) set(ox + rx, oy + ry, oz - 8, B.gloomcap_teal);
  for (const [rx, ry] of [[-2, 7], [2, 7], [-1, 6], [1, 6], [-1, 8], [1, 8], [0, 5], [0, 9]]) {
    set(ox + rx, oy + ry, oz - 8, B.bone_block);
  }

  // Lush lumen_frond and glowshroom choir beds flanking the nave
  for (const fz of [-5, -3, -1, 1, 3, 5]) {
    set(ox - 4, oy + 1, oz + fz, fz % 4 === 1 ? B.glowshroom : B.lumen_frond);
    set(ox + 4, oy + 1, oz + fz, fz % 4 === -1 ? B.glowshroom : B.lumen_frond);
  }

  // Elevated sanctuary dais in the north apse (dz = -6..-2) with bone-block balustrade
  fillBox(set, ox - 3, oy + 1, oz - 6, ox + 3, oy + 1, oz - 2, B.deepstone);
  fillBox(set, ox - 2, oy + 2, oz - 5, ox + 2, oy + 2, oz - 3, B.wardstone);
  set(ox - 2, oy + 3, oz - 3, B.bone_block); set(ox - 2, oy + 4, oz - 3, B.sporelamp);
  set(ox + 2, oy + 3, oz - 3, B.bone_block); set(ox + 2, oy + 4, oz - 3, B.sporelamp);
  set(ox, oy + 1, oz + 1, B.relic_pedestal);

  // Central elevated Hollow loot chest
  placeChest(set, addChest, ox, oy + 3, oz - 4, LANDMARK_SPECS.mycelial_cathedral.lootTable);
}

// ---- 5. Skyrift Astrolabe (The Islands, dim 2, loot 'air_inner') --------------------

function buildSkyriftAstrolabe(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Clear surrounding open sky volume
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 90) continue;
      for (let dy = -5; dy <= 15; dy++) set(ox + dx, oy + dy, oz + dz, 0);
    }
  }

  // Tapered crystalline underside keel (dy = -5..-1)
  fillDisc(set, ox, oy - 1, oz, 7, (dx, dz, d2) => (d2 > 38 ? B.gilded_bricks : B.riftstone));
  fillDisc(set, ox, oy - 2, oz, 5, () => B.riftstone);
  fillDisc(set, ox, oy - 3, oz, 3, (dx, dz, d2) => (d2 <= 2 ? B.prism_crystal : B.riftstone));
  fillDisc(set, ox, oy - 4, oz, 1, () => B.gilded_bricks);
  set(ox, oy - 5, oz, B.prism_crystal);

  // Circular gilded-brick & star_planks pavilion deck (dy = 0, radius 8)
  fillDisc(set, ox, oy, oz, 8, (dx, dz, d2) => {
    if (d2 >= 50) return B.gilded_bricks; // outer bezel ring
    if (dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz)) {
      return d2 <= 9 ? B.prism_crystal : B.gilded_bricks; // celestial meridian spokes
    }
    if (d2 <= 10) return B.riftstone;
    return B.star_planks;
  });

  // 4 soaring prism_crystal-capped sky-pillars at (+/-6, 0) and (0, +/-6)
  const skyPillars: [number, number][] = [[6, 0], [-6, 0], [0, 6], [0, -6]];
  for (const [px, pz] of skyPillars) {
    set(ox + px, oy + 1, oz + pz, B.gilded_bricks);
    set(ox + px, oy + 2, oz + pz, B.gilded_bricks);
    for (let dy = 3; dy <= 9; dy++) set(ox + px, oy + dy, oz + pz, dy % 3 === 0 ? B.gilded_bricks : B.star_log);
    set(ox + px, oy + 10, oz + pz, B.gilded_bricks);
    set(ox + px, oy + 11, oz + pz, B.gold_block);
    set(ox + px, oy + 12, oz + pz, B.prism_crystal);
    set(ox + px, oy + 13, oz + pz, B.prism_crystal);
    // Flared capital corbels
    const ix = px === 0 ? 0 : -Math.sign(px), iz = pz === 0 ? 0 : -Math.sign(pz);
    set(ox + px + ix, oy + 10, oz + pz + iz, B.gilded_bricks);
  }

  // 4 diagonal starlight colonnade sub-pillars at (+/-4, +/-4)
  for (const sx of [-4, 4]) {
    for (const sz of [-4, 4]) {
      set(ox + sx, oy + 1, oz + sz, B.gilded_bricks);
      set(ox + sx, oy + 2, oz + sz, B.star_log);
      set(ox + sx, oy + 3, oz + sz, B.star_log);
      set(ox + sx, oy + 4, oz + sz, B.gilded_bricks);
      set(ox + sx, oy + 5, oz + sz, B.lantern);
    }
  }

  // Horizontal open starlight colonnade ring at dy = 8 (radius 6) connecting the 4 sky-pillars
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const rx = Math.round(Math.cos(a) * 6), rz = Math.round(Math.sin(a) * 6);
    set(ox + rx, oy + 8, oz + rz, i % 4 === 0 ? B.prism_crystal : B.gilded_bricks);
  }

  // Twin soaring astrolabe meridian arches overhead (E-W and N-S, dy = 9..13)
  const archOffsets: [number, number][] = [
    [-5, 9], [-4, 10], [-3, 11], [-2, 12], [-1, 13], [0, 13], [1, 13], [2, 12], [3, 11], [4, 10], [5, 9],
  ];
  for (const [d, h] of archOffsets) {
    const id = Math.abs(d) === 3 || d === 0 ? B.prism_crystal : Math.abs(d) % 2 === 0 ? B.gilded_bricks : B.gold_block;
    set(ox + d, oy + h, oz, id);
    set(ox, oy + h, oz + d, id);
  }

  // Floating central crystal crown suspended beneath the zenith (dy = 6..9)
  set(ox, oy + 6, oz, B.prism_crystal);
  set(ox, oy + 7, oz, B.lumenite_block);
  set(ox + 1, oy + 7, oz, B.prism_crystal);
  set(ox - 1, oy + 7, oz, B.prism_crystal);
  set(ox, oy + 7, oz + 1, B.prism_crystal);
  set(ox, oy + 7, oz - 1, B.prism_crystal);
  set(ox, oy + 8, oz, B.prism_crystal);

  // Raised central star-compass dais, resonance pylons, and air_inner treasure chest
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dz) > 2) continue;
      set(ox + dx, oy + 1, oz + dz, dx === 0 && dz === 0 ? B.gold_block : B.gilded_bricks);
    }
  }
  set(ox - 2, oy + 2, oz, B.resonance_pylon);
  set(ox + 2, oy + 2, oz, B.resonance_pylon);
  placeChest(set, addChest, ox, oy + 2, oz, LANDMARK_SPECS.skyrift_astrolabe.lootTable);
}

// ---- 6. Seam Wayshrine (Rare Overworld Deep Monolith, dim 0, loot 'sea_inner') ------

function buildSeamWayshrine(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Clear dramatic circular volume above plinth
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 90) continue;
      for (let dy = 1; dy <= 15; dy++) set(ox + dx, oy + dy, oz + dz, 0);
    }
  }

  // Deep-rock circular foundation anchoring into terrain (dy = -5..-1)
  for (let dy = -5; dy <= -1; dy++) {
    fillDisc(set, ox, oy + dy, oz, 8, () => B.deepstone);
  }

  // Outer obsidian & deep-rock circular plinth with glowing violet fracture seams (dy = 0)
  fillDisc(set, ox, oy, oz, 8, (dx, dz, d2) => {
    if (d2 >= 56) return B.deepstone;
    if ((dx === 0 || dz === 0) && d2 > 9) return B.crystal_violet; // radiant cardinal seams
    return ((dx * 5 + dz * 7) & 3) === 0 ? B.nightglass : B.deepstone;
  });

  // Raised inner ritual circle (dy = 1, radius 5) and central obsidian dais (dy = 2, radius 2)
  fillDisc(set, ox, oy + 1, oz, 5, (dx, dz, d2) => (d2 >= 20 ? B.nightglass : B.wardstone));
  fillDisc(set, ox, oy + 2, oz, 2, (dx, dz, d2) => (d2 === 0 ? B.cairn_base : B.nightglass));

  // Four stepped stone entries bridging the outer rim to the ritual circle
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    set(ox + sx * 6, oy, oz + sz * 6, B.wardstone);
    set(ox + sx * 5, oy + 1, oz + sz * 5, B.cairn_base);
  }

  // 6 jagged fractured ring-pillars arching inward around the levitating crystal core
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    const maxH = 10 + (i % 2) * 2; // alternating heights 10 and 12 for jagged silhouette
    for (let dy = 1; dy <= maxH; dy++) {
      // Curve inward smoothly from radius 7.2 at base to radius 3.8 at peak
      const r = dy <= 4 ? 7.2 : dy <= 7 ? 6.0 : dy <= 9 ? 5.0 : 4.0;
      const px = ox + Math.round(ca * r), pz = oz + Math.round(sa * r);
      const blk = dy === maxH
        ? (i % 2 === 0 ? B.crystal_violet : B.crystal_cyan)
        : dy === 6
          ? B.crystal_violet
          : dy >= 8 && (dy & 1) === 0
            ? B.ash_glass
            : dy <= 2
              ? B.deepstone
              : B.nightglass;
      set(px, oy + dy, pz, blk);
      // Thicken lower monolith base with flanking obsidian shard
      if (dy <= 4) {
        const tx = ox + Math.round(ca * (r - 0.9)), tz = oz + Math.round(sa * (r - 0.9));
        if (tx !== px || tz !== pz) set(tx, oy + dy, tz, dy === 4 ? B.ash_glass : B.nightglass);
      }
    }
  }

  // Levitating glowing crystal core suspended at dy = 6..10
  set(ox, oy + 6, oz, B.crystal_violet);
  set(ox, oy + 7, oz, B.crystal_cyan);
  set(ox + 1, oy + 7, oz, B.crystal_violet);
  set(ox - 1, oy + 7, oz, B.crystal_violet);
  set(ox, oy + 7, oz + 1, B.crystal_violet);
  set(ox, oy + 7, oz - 1, B.crystal_violet);
  set(ox, oy + 8, oz, B.seam_beacon);
  set(ox + 1, oy + 8, oz, B.crystal_cyan);
  set(ox - 1, oy + 8, oz, B.crystal_cyan);
  set(ox, oy + 8, oz + 1, B.crystal_cyan);
  set(ox, oy + 8, oz - 1, B.crystal_cyan);
  set(ox, oy + 9, oz, B.crystal_violet);
  set(ox, oy + 10, oz, B.prism_crystal);

  // Relic pedestals, glowing hearth braziers, and high-tier sea_inner loot chest
  set(ox - 2, oy + 3, oz, B.relic_pedestal);
  set(ox + 2, oy + 3, oz, B.relic_pedestal);
  set(ox, oy + 2, oz - 4, B.hearth_brazier);
  set(ox - 3, oy + 2, oz + 3, B.hearth_brazier);
  set(ox + 3, oy + 2, oz + 3, B.hearth_brazier);
  placeChest(set, addChest, ox, oy + 3, oz, LANDMARK_SPECS.seam_wayshrine.lootTable);
}

// ---- Public build entry point -------------------------------------------------------

export function buildLandmark(
  kind: LandmarkKind,
  set: BlockSetter,
  addChest: ChestAdder,
  ox: number,
  oy: number,
  oz: number,
): void {
  switch (kind) {
    case 'briar_shrine': buildBriarShrine(set, addChest, ox, oy, oz); break;
    case 'sun_obelisk': buildSunObelisk(set, addChest, ox, oy, oz); break;
    case 'frost_watchtower': buildFrostWatchtower(set, addChest, ox, oy, oz); break;
    case 'mycelial_cathedral': buildMycelialCathedral(set, addChest, ox, oy, oz); break;
    case 'skyrift_astrolabe': buildSkyriftAstrolabe(set, addChest, ox, oy, oz); break;
    case 'seam_wayshrine': buildSeamWayshrine(set, addChest, ox, oy, oz); break;
  }
}

// ---- Deterministic region placement & chunk stamping --------------------------------

/** Cheap raw candidate draw for a landmark region (before structure/sibling clearance). */
function rawLandmarkAt(
  spec: LandmarkSpec,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
): LandmarkPlacement | null {
  if (gen < LANDMARK_SINCE_GEN) return null;
  if (hash01(rx, spec.salt, rz, seed) >= spec.chance) return null;
  const size = spec.cell * 16;
  const margin = spec.radius + 2;
  const x = rx * size + margin + Math.floor(hash01(rx, spec.salt + 1, rz, seed) * (size - margin * 2));
  const z = rz * size + margin + Math.floor(hash01(rx, spec.salt + 2, rz, seed) * (size - margin * 2));

  let y: number;
  if (spec.dim === 0) {
    if (cl) {
      const sp = cl.spawn;
      if ((x - sp[0]) ** 2 + (z - sp[1]) ** 2 < LANDMARK_SPAWN_CLEAR * LANDMARK_SPAWN_CLEAR) return null;
      const h = cl.heightAt(x, z);
      if (h < SEA + 1) return null;
      if (spec.biomes && !spec.biomes.includes(cl.biomeAt(x, z))) return null;
      const r = Math.min(spec.radius, 8);
      const h1 = cl.heightAt(x + r, z), h2 = cl.heightAt(x - r, z), h3 = cl.heightAt(x, z + r), h4 = cl.heightAt(x, z - r);
      const lo = Math.min(h, h1, h2, h3, h4), hi = Math.max(h, h1, h2, h3, h4);
      if (lo < SEA || (spec.maxSlope !== undefined && hi - lo > spec.maxSlope)) return null;
      y = Math.max(SEA + 1, h);
    } else {
      y = 100;
    }
  } else if (spec.dim === 1) {
    y = 58 + Math.floor(hash01(rx, spec.salt + 3, rz, seed) * 34);
  } else {
    // Skyrift: hover cleanly above any nearby floating island layer so it never clips inside rock
    const sky = skyOf(seed);
    let maxTop = -1;
    for (let dz = -8; dz <= 8; dz += 4) {
      for (let dx = -8; dx <= 8; dx += 4) {
        for (let layer = 0; layer < 2; layer++) {
          const l = sky.layer(x + dx, z + dz, layer);
          if (l && l[1] > maxTop) maxTop = l[1];
        }
      }
    }
    y = maxTop >= 0 ? Math.min(188, maxTop + 14) : 146;
  }

  return {
    kind: spec.kind,
    x,
    y,
    z,
    dim: spec.dim,
    lootTable: spec.lootTable,
    guardMob: spec.guardMob,
    guardCount: spec.guardCount,
  };
}

/** Check whether a candidate overlaps any earlier landmark kind in the same dimension. */
function overlapsEarlierLandmark(
  p: LandmarkPlacement,
  spec: LandmarkSpec,
  seed: number,
  cl: Climate | null,
  gen: number,
): boolean {
  for (const otherKind of LANDMARK_KINDS) {
    if (otherKind === spec.kind) break;
    const u = LANDMARK_SPECS[otherKind];
    if (u.dim !== spec.dim) continue;
    const minDist = spec.radius + u.radius + 16;
    const size = u.cell * 16;
    for (let rz = Math.floor((p.z - minDist) / size); rz <= Math.floor((p.z + minDist) / size); rz++) {
      for (let rx = Math.floor((p.x - minDist) / size); rx <= Math.floor((p.x + minDist) / size); rx++) {
        const q = rawLandmarkAt(u, rx, rz, seed, cl, gen);
        if (q && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < minDist * minDist) return true;
      }
    }
  }
  return false;
}

/** Deterministic landmark placement for a region, or null if skipped/blocked. */
export function landmarkAt(
  kind: LandmarkKind,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: LandmarkBlockCheck,
): LandmarkPlacement | null {
  const spec = LANDMARK_SPECS[kind];
  const p = rawLandmarkAt(spec, rx, rz, seed, cl, gen);
  if (!p) return null;
  if (overlapsEarlierLandmark(p, spec, seed, cl, gen)) return null;
  if (isBlocked && isBlocked(p.x, p.z, spec.radius, spec.dim)) return null;
  return p;
}

/** Nearest landmark of a given kind to (x, z), searching outward ring by ring. */
export function locateLandmark(
  kind: LandmarkKind,
  x: number,
  z: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: LandmarkBlockCheck,
  maxRings = 8,
): LandmarkPlacement | null {
  if (gen < LANDMARK_SINCE_GEN) return null;
  const spec = LANDMARK_SPECS[kind];
  const size = spec.cell * 16;
  const rx0 = Math.floor(x / size), rz0 = Math.floor(z / size);
  let best: LandmarkPlacement | null = null;
  let bestDistSq = Infinity;
  for (let ring = 0; ring <= maxRings; ring++) {
    for (let dz = -ring; dz <= ring; dz++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const p = landmarkAt(kind, rx0 + dx, rz0 + dz, seed, cl, gen, isBlocked);
        if (!p) continue;
        const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d2 < bestDistSq) { bestDistSq = d2; best = p; }
      }
    }
    if (best && bestDistSq < (ring * size) ** 2) break;
  }
  return best;
}

/** Return all landmarks whose footprint overlaps chunk (cx, cz) in `dim`. */
export function landmarksNearChunk(
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: LandmarkBlockCheck,
): LandmarkPlacement[] {
  if (gen < LANDMARK_SINCE_GEN) return [];
  const x0 = cx * 16, z0 = cz * 16;
  const out: LandmarkPlacement[] = [];
  for (const kind of LANDMARK_KINDS) {
    const spec = LANDMARK_SPECS[kind];
    if (spec.dim !== dim) continue;
    const rx = Math.floor(cx / spec.cell), rz = Math.floor(cz / spec.cell);
    // Cheap bounds rejection BEFORE running structure clearance checks
    const raw = rawLandmarkAt(spec, rx, rz, seed, cl, gen);
    if (!raw) continue;
    if (raw.x + spec.radius < x0 || raw.x - spec.radius > x0 + 15 || raw.z + spec.radius < z0 || raw.z - spec.radius > z0 + 15) continue;
    if (overlapsEarlierLandmark(raw, spec, seed, cl, gen)) continue;
    if (isBlocked && isBlocked(raw.x, raw.z, spec.radius, spec.dim)) continue;
    out.push(raw);
  }
  return out;
}

/** Stamp any biome landmarks overlapping chunk (cx, cz) into `w`. */
export function placeLandmarksInChunk(
  w: ChunkWriter,
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: LandmarkBlockCheck,
): LandmarkPlacement[] {
  const hits = landmarksNearChunk(dim, cx, cz, seed, cl, gen, isBlocked);
  for (const p of hits) {
    buildLandmark(
      p.kind,
      (x, y, z, id) => w.set(x, y, z, id),
      (x, y, z, table) => { w.set(x, y, z, B.chest); w.ent(x, y, z, 'chest', table); },
      p.x,
      p.y,
      p.z,
    );
  }
  return hits;
}
