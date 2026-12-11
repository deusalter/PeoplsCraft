// Biome-integrated procedural loot landmarks across all three dimensions.
// Each landmark sits on its own deterministic spacing grid, clears spawn (>= 72 blocks)
// and existing structures/sites, and pairs handcrafted 3D voxel architecture with a guarded
// high-value loot chest.
import { SEA } from '../../core/constants';
import { Simplex, fbm2, hash01 } from '../../core/noise';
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
  | 'seam_wayshrine'
  | 'tide_temple'
  | 'cinder_foundry'
  | 'whispering_barrows'
  | 'crystal_sanctum'
  | 'eclipse_monolith'
  | 'tempest_citadel';

export const LANDMARK_KINDS: readonly LandmarkKind[] = [
  'briar_shrine',
  'sun_obelisk',
  'frost_watchtower',
  'mycelial_cathedral',
  'skyrift_astrolabe',
  'seam_wayshrine',
  'tide_temple',
  'cinder_foundry',
  'whispering_barrows',
  'crystal_sanctum',
  'eclipse_monolith',
  'tempest_citadel',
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
  /** Allows placement on shallow coastal reefs & beaches (down to SEA - 8) with a deep submerged foundation skirt. */
  coastal?: boolean;
  /** Restricts dim 1 placement to Crystal Caverns (`hollows_crystal`) regions. */
  hollowsCrystal?: boolean;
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
  tide_temple: {
    kind: 'tide_temple', dim: 0, cell: 16, chance: 0.78, radius: 10, salt: 571,
    lootTable: 'sea', guardMob: 'bog_lurker', guardCount: 3,
    biomes: [BIOME.beach, BIOME.ocean], maxSlope: 10, coastal: true,
  },
  cinder_foundry: {
    kind: 'cinder_foundry', dim: 0, cell: 16, chance: 0.72, radius: 10, salt: 577,
    lootTable: 'store', guardMob: 'ashen_raider', guardCount: 3,
    biomes: [BIOME.crags, BIOME.savanna], maxSlope: 14,
  },
  whispering_barrows: {
    kind: 'whispering_barrows', dim: 0, cell: 16, chance: 0.72, radius: 10, salt: 587,
    lootTable: 'mud', guardMob: 'gloomshade', guardCount: 3,
    biomes: [BIOME.palewood, BIOME.swamp, BIOME.taiga], maxSlope: 10,
  },
  crystal_sanctum: {
    kind: 'crystal_sanctum', dim: 1, cell: 14, chance: 0.85, radius: 10, salt: 593,
    lootTable: 'hollow', guardMob: 'umbral_moth', guardCount: 3,
    hollowsCrystal: true,
  },
  eclipse_monolith: {
    kind: 'eclipse_monolith', dim: 0, cell: 22, chance: 0.55, radius: 11, salt: 599,
    lootTable: 'sealed', guardMob: 'moonspawn', guardCount: 2,
    biomes: [BIOME.plains, BIOME.bloomvale, BIOME.crags, BIOME.peaks], maxSlope: 12,
  },
  tempest_citadel: {
    kind: 'tempest_citadel', dim: 2, cell: 14, chance: 0.72, radius: 11, salt: 607,
    lootTable: 'air', guardMob: 'aether_wisp', guardCount: 3,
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

// ---- 7. Sunken Tide-Temple (Beach / Ocean coastal reefs, dim 0, loot 'sea') ---------

function buildTideTemple(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  const seaStone = (dx: number, dz: number, k = 0): number =>
    (((dx * 5 + dz * 11 + k * 3) & 3) === 0 ? B.wardstone : ((dx + dz + k) & 1) === 0 ? B.mossy_bricks : B.stone_bricks);

  // Clear upper temple airspace so coastal dunes/trees never clip the colonnade
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      if (Math.abs(dx) + Math.abs(dz) > 14) continue;
      for (let dy = 1; dy <= 12; dy++) set(ox + dx, oy + dy, oz + dz, 0);
    }
  }

  // Deep submerged foundation pier down to oy - 11 so the temple anchors solidly into coastal reefs
  for (let dz = -8; dz <= 8; dz++) {
    for (let dx = -8; dx <= 8; dx++) {
      const m = Math.abs(dx) + Math.abs(dz);
      if (m > 12) continue;
      for (let dy = -11; dy <= -2; dy++) {
        const outer = Math.abs(dx) === 8 || Math.abs(dz) === 8 || m === 12;
        set(ox + dx, oy + dy, oz + dz, outer ? (((dx + dz + dy) & 1) === 0 ? B.moss_stone : B.deepstone) : B.stone_bricks);
      }
      // Water-lapped reef apron at dy = -1 with recessed shallow tidal channels
      const ring = Math.max(Math.abs(dx), Math.abs(dz));
      const pool = ring === 7 && Math.abs(dx) >= 2 && Math.abs(dz) >= 2;
      set(ox + dx, oy - 1, oz + dz, pool ? B.water : ring >= 7 ? B.moss_stone : seaStone(dx, dz, 1));
    }
  }

  // Terraced prismarine/stone colonnade deck at dy = 0 (13x13 chamfered)
  for (let dz = -6; dz <= 6; dz++) {
    for (let dx = -6; dx <= 6; dx++) {
      if (Math.abs(dx) + Math.abs(dz) > 10) continue;
      const axis = dx === 0 || dz === 0;
      const rim = Math.abs(dx) === 6 || Math.abs(dz) === 6;
      set(ox + dx, oy, oz + dz, axis ? B.lumenite_block : rim ? B.wardstone : seaStone(dx, dz, 2));
    }
  }

  // Elevated inner sanctum deck at dy = 1 (7x7) with inlaid glowing sea-glass mosaic
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const rim = Math.abs(dx) === 3 || Math.abs(dz) === 3;
      const cross = (dx === 0 || dz === 0) && !rim;
      set(ox + dx, oy + 1, oz + dz, cross ? B.lumenite_block : rim ? B.wardstone : seaStone(dx, dz, 3));
    }
  }

  // Four cardinal grand stepped approaches rising out of the shallows
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
    const px = -sz, pz = sx;
    for (let side = -1; side <= 1; side++) {
      set(ox + sx * 7 + px * side, oy - 1, oz + sz * 7 + pz * side, side === 0 ? B.wardstone : B.mossy_bricks);
      set(ox + sx * 4 + px * side, oy + 1, oz + sz * 4 + pz * side, side === 0 ? B.lumenite_block : B.wardstone);
    }
    // Flanking coastal coral & lantern bollards at the waterline
    for (const side of [-2, 2]) {
      const bx = ox + sx * 7 + px * side, bz = oz + sz * 7 + pz * side;
      set(bx, oy, bz, B.mossy_bricks);
      set(bx, oy + 1, bz, B.lantern);
    }
  }

  // Vibrant reef coral clusters clinging to outer terrace corners
  const coralSpots: [number, number, number][] = [
    [-7, -5, B.gloomcap_teal], [-6, -6, B.gloomcap_violet], [-5, -7, B.crystal_cyan],
    [7, -5, B.gloomcap_violet], [6, -6, B.gloomcap_teal], [5, -7, B.crystal_cyan],
    [-7, 5, B.gloomcap_teal], [-6, 6, B.crystal_cyan], [7, 5, B.gloomcap_violet], [6, 6, B.gloomcap_teal],
  ];
  for (const [cx, cz, id] of coralSpots) {
    set(ox + cx, oy, oz + cz, id);
    if (Math.abs(cx) === 6 && Math.abs(cz) === 6) set(ox + cx, oy + 1, oz + cz, B.crystal_cyan);
  }

  // Terraced perimeter colonnade: 8 fluted columns + weathered architrave lintels
  const colPositions: [number, number, number][] = [
    [-5, -5, 6], [5, -5, 6], [-5, 5, 6], [5, 5, 6],
    [-5, 0, 7], [5, 0, 7], [-2, 5, 6], [2, 5, 6],
  ];
  for (const [cx, cz, h] of colPositions) {
    set(ox + cx, oy + 1, oz + cz, B.wardstone);
    for (let dy = 2; dy <= h - 1; dy++) {
      set(ox + cx, oy + dy, oz + cz, dy === 4 ? B.lumenite_block : seaStone(cx, cz, dy));
    }
    set(ox + cx, oy + h, oz + cz, B.wardstone);
    set(ox + cx, oy + h + 1, oz + cz, h === 7 ? B.crystal_cyan : B.lantern);
  }
  // Weathered side architrave beams spanning along X = +/-5
  for (const sx of [-5, 5]) {
    for (let dz = -4; dz <= 4; dz++) {
      if (dz === 0 || dz === 3) continue; // broken weathered gap for ruin silhouette
      set(ox + sx, oy + 6, oz + dz, Math.abs(dz) === 2 ? B.lumenite_block : B.mossy_bricks);
    }
  }

  // Soaring coral-framed sanctum arch along dz = -3 (dy = 2..11)
  for (const sx of [-1, 1]) {
    const px = ox + sx * 3, pz = oz - 3;
    for (let dy = 2; dy <= 7; dy++) set(px, oy + dy, pz, dy === 5 ? B.lumenite_block : B.wardstone);
    // Coral-encrusted arch buttress shoulders
    set(ox + sx * 4, oy + 2, pz, B.mossy_bricks);
    set(ox + sx * 4, oy + 3, pz, sx < 0 ? B.gloomcap_teal : B.gloomcap_violet);
    set(ox + sx * 4, oy + 4, pz, B.crystal_cyan);
    set(ox + sx * 4, oy + 5, pz, sx < 0 ? B.gloomcap_violet : B.gloomcap_teal);
    set(ox + sx * 3, oy + 8, pz, B.lumenite_block);
    set(ox + sx * 2, oy + 8, pz, B.wardstone);
    set(ox + sx * 2, oy + 9, pz, B.crystal_cyan);
    set(ox + sx * 1, oy + 9, pz, B.lumenite_block);
    set(ox + sx * 1, oy + 10, pz, B.wardstone);
  }
  // Arch keystone crown with glowing prism crest
  set(ox, oy + 10, oz - 3, B.lumenite_block);
  set(ox, oy + 11, oz - 3, B.prism_crystal);
  set(ox, oy + 9, oz - 3, B.crystal_cyan);

  // Central glowing sea-lantern altar dais, pylons, relic pedestal, and sea loot chest
  for (let dz = -2; dz <= 0; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      set(ox + dx, oy + 2, oz + dz, dx === 0 && dz === -1 ? B.lumenite_block : B.wardstone);
    }
  }
  set(ox - 2, oy + 2, oz - 1, B.resonance_pylon);
  set(ox + 2, oy + 2, oz - 1, B.resonance_pylon);
  set(ox, oy + 2, oz + 2, B.relic_pedestal);
  set(ox - 2, oy + 2, oz + 2, B.crystal_cyan);
  set(ox + 2, oy + 2, oz + 2, B.crystal_cyan);
  set(ox, oy + 3, oz - 2, B.crystal_cyan);
  set(ox, oy + 4, oz - 2, B.lantern);
  placeChest(set, addChest, ox, oy + 3, oz - 1, LANDMARK_SPECS.tide_temple.lootTable);
}

// ---- 8. Cinder-Forge Foundry (Crags / Savanna, dim 0, loot 'store') -----------------

function buildCinderFoundry(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  const basalt = (dx: number, dz: number, k = 0): number =>
    (((dx * 7 + dz * 5 + k * 3) & 3) === 0 ? B.deepstone : ((dx + dz + k) & 1) === 0 ? B.scoria : B.stone_bricks);

  // Clear hall and twin smokestack airspace
  fillBox(set, ox - 9, oy + 1, oz - 8, ox + 9, oy + 16, oz + 8, 0);

  // Deep solid basalt foundation skirt down to oy - 11 for crag & hillside blending
  fillBox(set, ox - 8, oy - 11, oz - 7, ox + 8, oy - 1, oz + 7, B.scoria);

  // Foundry floor deck (dy = 0) with iron trim apron
  for (let dz = -7; dz <= 7; dz++) {
    for (let dx = -8; dx <= 8; dx++) {
      const edge = Math.abs(dx) === 8 || Math.abs(dz) === 7;
      set(ox + dx, oy, oz + dz, edge ? B.deepstone : basalt(dx, dz));
    }
  }

  // Recessed glowing lava forge channels along dx = +/-4 and back trough dz = -5
  for (let dz = -5; dz <= 5; dz++) {
    for (const lx of [-4, 4]) {
      set(ox + lx, oy - 1, oz + dz, B.scoria);
      set(ox + lx, oy, oz + dz, B.lava);
    }
  }
  for (let dx = -4; dx <= 4; dx++) {
    set(ox + dx, oy - 1, oz - 5, B.scoria);
    set(ox + dx, oy, oz - 5, B.lava);
  }
  // Safe iron-grate walkways bridging the recessed lava channels
  for (const bz of [0, 4]) {
    for (const lx of [-4, 4]) set(ox + lx, oy, oz + bz, B.iron_block);
  }

  // Massive basalt crucible hall side walls (dx = +/-7) & north furnace wall (dz = -6)
  for (let dy = 1; dy <= 7; dy++) {
    for (let dz = -6; dz <= 6; dz++) {
      for (const sx of [-7, 7]) {
        const pillarCol = Math.abs(dz) === 6 || dz === 0 || Math.abs(dz) === 3;
        const vent = !pillarCol && (dy === 4 || dy === 5);
        if (vent) {
          set(ox + sx, oy + dy, oz + dz, 0);
        } else {
          set(ox + sx, oy + dy, oz + dz, pillarCol ? (dy === 7 ? B.iron_block : B.nightglass) : basalt(sx, dz, dy));
        }
      }
    }
    for (let dx = -6; dx <= 6; dx++) {
      const buttress = Math.abs(dx) === 3 || dx === 0;
      set(ox + dx, oy + dy, oz - 6, buttress && dy >= 5 ? B.nightglass : basalt(dx, -6, dy));
    }
  }

  // Front south gate wall (dz = +6) with wide arched foundry portal (dx = -2..2, dy = 1..5)
  for (let dy = 1; dy <= 7; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const adx = Math.abs(dx);
      if (adx <= 2 && dy <= (adx === 2 ? 4 : 5)) {
        set(ox + dx, oy + dy, oz + 6, 0);
        continue;
      }
      if (adx === 3 && dy <= 6) {
        set(ox + dx, oy + dy, oz + 6, B.nightglass);
        continue;
      }
      set(ox + dx, oy + dy, oz + 6, dy === 6 && adx <= 2 ? B.iron_block : basalt(dx, 6, dy));
    }
  }
  // South gate flanking hearth braziers and stepped threshold
  for (let dx = -2; dx <= 2; dx++) set(ox + dx, oy, oz + 7, B.stone_bricks);
  set(ox - 4, oy + 1, oz + 7, B.scoria); set(ox - 4, oy + 2, oz + 7, B.hearth_brazier);
  set(ox + 4, oy + 1, oz + 7, B.scoria); set(ox + 4, oy + 2, oz + 7, B.hearth_brazier);

  // Ribbed basalt roof trusses (dy = 8..9) with central smoke-vent oculus
  for (const rz of [-6, -3, 0, 3, 6]) {
    for (let dx = -7; dx <= 7; dx++) {
      const adx = Math.abs(dx);
      if (adx >= 5) set(ox + dx, oy + 8, oz + rz, B.scoria);
      else if (adx >= 2) set(ox + dx, oy + 9, oz + rz, adx === 2 ? B.iron_block : B.deepstone);
      else if (rz === -6 || rz === 6) set(ox + dx, oy + 9, oz + rz, B.nightglass);
    }
  }
  for (let dz = -6; dz <= 6; dz++) {
    set(ox - 6, oy + 8, oz + dz, B.deepstone);
    set(ox + 6, oy + 8, oz + dz, B.deepstone);
  }

  // Twin obsidian smokestack pillars at (-6, -5) and (+6, -5) rising to dy = 16
  for (const sx of [-1, 1]) {
    const cx = ox + sx * 6, cz = oz - 5;
    // Lower 3x3 heavy crucible flue (dy = 1..9)
    for (let dy = 1; dy <= 9; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const core = dx === 0 && dz === 0;
          if (core) {
            set(cx, oy + dy, cz, dy === 1 ? B.lava : 0);
          } else {
            const band = dy === 5 || dy === 9;
            set(cx + dx, oy + dy, cz + dz, band ? B.iron_block : (Math.abs(dx) === 1 && Math.abs(dz) === 1) ? B.nightglass : B.scoria);
          }
        }
      }
    }
    // Upper tapered obsidian chimney shaft (dy = 10..15) with glowing ember crown
    for (let dy = 10; dy <= 14; dy++) {
      set(cx, oy + dy, cz, dy === 14 ? B.crystal_amber : 0);
      for (const [ox2, oz2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        set(cx + ox2, oy + dy, cz + oz2, dy === 12 ? B.ash_glass : dy === 14 ? B.iron_block : B.nightglass);
      }
    }
    set(cx, oy + 15, cz, B.hearth_brazier);
  }

  // North crucible furnace bay with emberforge, lit furnaces, and molten spout
  set(ox, oy + 1, oz - 5, B.emberforge);
  set(ox - 2, oy + 1, oz - 5, B.furnace_lit);
  set(ox + 2, oy + 1, oz - 5, B.furnace_lit);
  set(ox - 1, oy + 1, oz - 5, B.nightglass); set(ox - 1, oy + 2, oz - 5, B.iron_block);
  set(ox + 1, oy + 1, oz - 5, B.nightglass); set(ox + 1, oy + 2, oz - 5, B.iron_block);
  set(ox, oy + 3, oz - 5, B.crystal_amber);
  set(ox, oy + 4, oz - 5, B.iron_block);

  // Raised central anvil dais (dx = -2..2, dz = -2..2, dy = 1) with forge tools & loot chest
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
      set(ox + dx, oy + 1, oz + dz, corner ? B.iron_block : B.deepstone);
    }
  }
  set(ox, oy + 2, oz + 1, B.anvil);
  set(ox - 2, oy + 2, oz, B.whetstone_post);
  set(ox + 2, oy + 2, oz, B.relic_pedestal);
  set(ox - 2, oy + 2, oz - 2, B.lantern);
  set(ox + 2, oy + 2, oz - 2, B.lantern);
  set(ox - 2, oy + 2, oz + 2, B.lantern);
  set(ox + 2, oy + 2, oz + 2, B.lantern);
  placeChest(set, addChest, ox, oy + 2, oz - 1, LANDMARK_SPECS.cinder_foundry.lootTable);
}

// ---- 9. Whispering Barrows (Palewood / Swamp / Taiga, dim 0, loot 'mud') ------------

function buildWhisperingBarrows(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  const barrowStone = (dx: number, dz: number, k = 0): number =>
    (((dx * 5 + dz * 13 + k) & 3) === 0 ? B.wardstone : ((dx + dz + k) & 1) === 0 ? B.mossy_bricks : B.moss_stone);

  // Clear circular airspace above burial mound and rune dolmens
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 90) continue;
      for (let dy = 1; dy <= 10; dy++) set(ox + dx, oy + dy, oz + dz, 0);
    }
  }

  // Deep solid foundation undercroft (dy = -10..-1) so sunken crypt never exposes on slopes
  for (let dy = -10; dy <= -1; dy++) {
    fillDisc(set, ox, oy + dy, oz, 8, (dx, dz, d2) => (d2 > 42 ? B.cobble : B.deepstone));
  }

  // Moss-draped stepped stone & turf burial mound (dy = 0..5)
  fillDisc(set, ox, oy, oz, 7, (dx, dz, d2) => (d2 >= 36 ? barrowStone(dx, dz) : B.moss_stone));
  fillDisc(set, ox, oy + 1, oz, 5, (dx, dz, d2) => (d2 >= 20 ? barrowStone(dx, dz, 1) : B.dirt));
  fillDisc(set, ox, oy + 2, oz, 4, (dx, dz, d2) => (d2 >= 12 ? barrowStone(dx, dz, 2) : B.grass));
  fillDisc(set, ox, oy + 3, oz, 3, (dx, dz, d2) => (d2 >= 6 ? barrowStone(dx, dz, 3) : B.grass));
  fillDisc(set, ox, oy + 4, oz, 2, (dx, dz, d2) => (d2 >= 2 ? B.moss_stone : B.grass));
  fillDisc(set, ox, oy + 5, oz, 1, (dx, dz, d2) => (d2 === 0 ? B.cairn_base : B.mossy_bricks));

  // Crowning barrow cairn lantern & windswept palewood boughs on the tumulus crest
  set(ox, oy + 6, oz, B.wardstone);
  set(ox, oy + 7, oz, B.lantern);
  set(ox - 2, oy + 4, oz - 1, B.pale_log);
  set(ox - 2, oy + 5, oz - 1, B.pale_log);
  set(ox - 2, oy + 6, oz - 1, B.pale_leaves);
  set(ox - 1, oy + 6, oz - 1, B.pale_leaves);
  set(ox - 3, oy + 5, oz - 1, B.pale_leaves);
  set(ox + 2, oy + 4, oz + 1, B.fern);
  set(ox + 3, oy + 3, oz - 2, B.glowshroom);
  set(ox - 3, oy + 3, oz + 2, B.glowshroom);

  // 4 megalithic glowing rune dolmens ringing the burial mound
  const dolmens: [number, number][] = [[-7, -5], [7, -5], [-7, 5], [7, 5]];
  for (const [dx0, dz0] of dolmens) {
    const sx = Math.sign(dx0), sz = Math.sign(dz0);
    // Grounded plinth under each dolmen down to oy - 10 so zero floating legs on hillsides
    for (let dy = -10; dy <= 0; dy++) {
      set(ox + dx0, oy + dy, oz + dz0, B.cobble);
      set(ox + dx0 - sx, oy + dy, oz + dz0, B.cobble);
      set(ox + dx0 - sx * 2, oy + dy, oz + dz0, B.cobble);
      set(ox + dx0, oy + dy, oz + dz0 - sz, B.cobble);
    }
    // Twin stone orthostats leaning subtly inward with glowing cyan rune inlays
    for (let dy = 1; dy <= 4; dy++) {
      set(ox + dx0, oy + dy, oz + dz0, dy === 3 ? B.crystal_cyan : barrowStone(dx0, dz0, dy));
      set(ox + dx0 - sx * 2, oy + dy, oz + dz0, dy === 2 ? B.wardstone : B.mossy_bricks);
    }
    // Heavy horizontal trilithon capstone spanning the orthostats at dy = 5
    set(ox + dx0, oy + 5, oz + dz0, B.cairn_base);
    set(ox + dx0 - sx, oy + 5, oz + dz0, B.wardstone);
    set(ox + dx0 - sx * 2, oy + 5, oz + dz0, B.cairn_base);
    set(ox + dx0 - sx, oy + 6, oz + dz0, B.lantern);
  }

  // Carved megalithic +Z barrow entrance descending cleanly into the sunken crypt
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = 1; dy <= 3; dy++) set(ox + dx, oy + dy, oz + 6, 0);
    set(ox + dx, oy, oz + 6, B.stone_bricks);
    for (let dy = 0; dy <= 2; dy++) set(ox + dx, oy + dy, oz + 5, 0);
    set(ox + dx, oy - 1, oz + 5, B.mossy_bricks);
    for (let dy = -1; dy <= 1; dy++) set(ox + dx, oy + dy, oz + 4, 0);
    set(ox + dx, oy - 2, oz + 4, B.wardstone);
    for (let dy = -2; dy <= 0; dy++) set(ox + dx, oy + dy, oz + 3, 0);
    set(ox + dx, oy - 3, oz + 3, B.stone_bricks);
  }
  // Portal lintel arch and flanking barrow braziers at dz = 6
  for (const sx of [-2, 2]) {
    set(ox + sx, oy + 1, oz + 6, B.wardstone);
    set(ox + sx, oy + 2, oz + 6, B.mossy_bricks);
    set(ox + sx, oy + 3, oz + 6, B.wardstone);
    set(ox + sx, oy + 1, oz + 7, B.moss_stone);
    set(ox + sx, oy + 2, oz + 7, B.hearth_brazier);
  }
  for (let dx = -2; dx <= 2; dx++) set(ox + dx, oy + 4, oz + 6, dx === 0 ? B.crystal_cyan : B.cairn_base);

  // Sunken crypt chamber (dx = -3..3, dz = -3..2, dy = -3..-1) with ossuary alcoves
  fillBox(set, ox - 3, oy - 3, oz - 3, ox + 3, oy - 1, oz + 2, 0);
  for (let dz = -3; dz <= 2; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      set(ox + dx, oy - 4, oz + dz, (dx === 0 || dz === -1) ? B.wardstone : B.deepstone);
      set(ox + dx, oy, oz + dz, Math.abs(dx) <= 1 ? B.wardstone : B.mossy_bricks);
    }
  }
  // Recessed bone-block ossuary niches along east & west walls
  for (const sx of [-3, 3]) {
    for (const nz of [-2, 0, 2]) {
      set(ox + sx, oy - 3, oz + nz, B.bone_block);
      set(ox + sx, oy - 2, oz + nz, nz === 0 ? B.glowshroom : B.bone_block);
    }
  }
  // Whispering rune altar, relic pedestal, crypt lamps, and relic/scroll loot chest
  set(ox - 2, oy - 3, oz - 2, B.runeloom);
  set(ox + 2, oy - 3, oz - 2, B.relic_pedestal);
  set(ox - 2, oy - 1, oz + 1, B.lantern);
  set(ox + 2, oy - 1, oz + 1, B.lantern);
  set(ox, oy - 2, oz - 4, B.crystal_cyan);
  set(ox - 1, oy - 3, oz - 2, B.wardstone);
  set(ox + 1, oy - 3, oz - 2, B.wardstone);
  placeChest(set, addChest, ox, oy - 3, oz - 2, LANDMARK_SPECS.whispering_barrows.lootTable);
}

// ---- 10. Crystal Spire Sanctum (Hollows Crystal, dim 1, loot 'hollow') --------------

function buildCrystalSanctum(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Solid deep undercroft foundation in Hollow rock (dy = -4..-1)
  for (let dy = -4; dy <= -1; dy++) {
    fillDisc(set, ox, oy + dy, oz, 9, (dx, dz, d2) => (d2 > 64 ? B.gloomstone : B.deepstone));
  }

  // Carve faceted crystal-geode cavern dome (radius 9, height 1..13) with crystal-studded shell
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      const d = Math.hypot(dx, dz);
      if (d > 9.4) continue;
      const maxH = d <= 2.5 ? 13 : d <= 5 ? 12 : d <= 7 ? 10 : d <= 8.2 ? 7 : 4;
      for (let dy = 1; dy <= maxH; dy++) set(ox + dx, oy + dy, oz + dz, 0);
      // Geode cavern shell directly over dome
      const shellId = ((dx * 5 + dz * 7) & 7) === 0 ? B.crystal_violet : ((dx * 3 + dz * 11) & 7) === 0 ? B.crystal_cyan : B.gloomstone;
      set(ox + dx, oy + maxH + 1, oz + dz, shellId);
    }
  }

  // Open grand crystal-framed entrances on +Z and -Z so Hollow explorers walk right in
  for (const sz of [-1, 1]) {
    for (let dx = -2; dx <= 2; dx++) {
      const h = 5 - Math.abs(dx);
      for (let dy = 1; dy <= h; dy++) {
        set(ox + dx, oy + dy, oz + sz * 8, 0);
        set(ox + dx, oy + dy, oz + sz * 9, 0);
      }
      set(ox + dx, oy, oz + sz * 9, B.wardstone);
    }
    set(ox - 3, oy + 1, oz + sz * 8, B.crystal_violet);
    set(ox + 3, oy + 1, oz + sz * 8, B.crystal_violet);
    set(ox - 3, oy + 2, oz + sz * 8, B.prism_crystal);
    set(ox + 3, oy + 2, oz + sz * 8, B.prism_crystal);
  }

  // Polished faceted sanctum floor (dy = 0) with inlaid radial amethyst star-rays
  fillDisc(set, ox, oy, oz, 8, (dx, dz, d2) => {
    if (d2 >= 56) return B.deepstone;
    if (dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz)) {
      return d2 <= 16 ? B.prism_crystal : B.crystal_violet;
    }
    return ((dx + dz) & 1) === 0 ? B.wardstone : B.deepstone;
  });

  // 6 soaring faceted amethyst & prism crystal ribs arching to the suspended zenith
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    const ribPoints: [number, number, number][] = [
      [7.6, 1, B.nightglass], [7.4, 2, B.nightglass], [7.0, 3, B.crystal_violet],
      [6.4, 4, B.crystal_violet], [5.8, 5, B.prism_crystal], [5.1, 6, B.crystal_violet],
      [4.4, 7, B.crystal_violet], [3.6, 8, B.prism_crystal], [2.8, 9, B.crystal_cyan],
      [2.0, 10, B.crystal_violet], [1.2, 11, B.prism_crystal],
    ];
    for (const [r, dy, id] of ribPoints) {
      const px = ox + Math.round(ca * r), pz = oz + Math.round(sa * r);
      set(px, oy + dy, pz, id);
      // Faceted outer buttress backing on lower arch
      if (dy <= 5) {
        const bx = ox + Math.round(ca * (r + 0.9)), bz = oz + Math.round(sa * (r + 0.9));
        if (bx !== px || bz !== pz) set(bx, oy + dy, bz, dy <= 2 ? B.deepstone : B.nightglass);
      }
    }
    // Glowing frond & sporelamp accents nestled at each rib plinth
    const fx = ox + Math.round(ca * 6.0), fz = oz + Math.round(sa * 6.0);
    set(fx, oy + 1, fz, i % 2 === 0 ? B.lumen_frond : B.sporelamp);
  }

  // Suspended central prism crystal chandelier crown at zenith (dy = 10..13)
  set(ox, oy + 10, oz, B.prism_crystal);
  set(ox, oy + 11, oz, B.lumenite_block);
  set(ox + 1, oy + 11, oz, B.crystal_violet);
  set(ox - 1, oy + 11, oz, B.crystal_violet);
  set(ox, oy + 11, oz + 1, B.crystal_violet);
  set(ox, oy + 11, oz - 1, B.crystal_violet);
  set(ox, oy + 12, oz, B.crystal_cyan);
  set(ox, oy + 13, oz, B.prism_crystal);

  // Raised 2-tier faceted crystal altar dais (dy = 1..2)
  fillDisc(set, ox, oy + 1, oz, 3, (dx, dz, d2) => (d2 >= 7 ? B.wardstone : B.deepstone));
  fillDisc(set, ox, oy + 2, oz, 2, (dx, dz, d2) => (d2 === 0 ? B.prism_crystal : B.nightglass));

  // Soaring faceted central crystal spire behind the altar chest (dz = -2, dy = 3..9)
  set(ox, oy + 3, oz - 2, B.crystal_violet);
  set(ox - 1, oy + 3, oz - 2, B.crystal_violet);
  set(ox + 1, oy + 3, oz - 2, B.crystal_violet);
  set(ox, oy + 4, oz - 2, B.lumenite_block);
  set(ox - 1, oy + 4, oz - 2, B.prism_crystal);
  set(ox + 1, oy + 4, oz - 2, B.prism_crystal);
  set(ox, oy + 5, oz - 2, B.crystal_violet);
  set(ox, oy + 6, oz - 2, B.prism_crystal);
  set(ox, oy + 7, oz - 2, B.crystal_cyan);
  set(ox, oy + 8, oz - 2, B.prism_crystal);
  set(ox, oy + 9, oz - 2, B.crystal_violet);

  // Resonance pylons, relic pedestal, and high-tier hollow chest
  set(ox - 2, oy + 3, oz, B.resonance_pylon);
  set(ox + 2, oy + 3, oz, B.resonance_pylon);
  set(ox, oy + 2, oz + 3, B.relic_pedestal);
  placeChest(set, addChest, ox, oy + 3, oz, LANDMARK_SPECS.crystal_sanctum.lootTable);
}

// ---- 11. Eclipse Monolith Ring (Highlands / Plains / Bloomvale rare, dim 0, 'sealed') -

function buildEclipseMonolith(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Clear circular sanctuary sky volume above the Stonehenge ring
  for (let dz = -10; dz <= 10; dz++) {
    for (let dx = -10; dx <= 10; dx++) {
      if (dx * dx + dz * dz > 110) continue;
      for (let dy = 1; dy <= 13; dy++) set(ox + dx, oy + dy, oz + dz, 0);
    }
  }

  // Deep circular deepstone foundation skirt (dy = -12..-1) for highlands & crags blending
  for (let dy = -12; dy <= -1; dy++) {
    fillDisc(set, ox, oy + dy, oz, 10, (dx, dz, d2) => (d2 >= 80 ? B.deepstone : B.stone_bricks));
  }

  // Outer raised obsidian-and-gilded monolith rim at dy = 0 (radius 10)
  fillDisc(set, ox, oy, oz, 10, (dx, dz, d2) => {
    if (d2 >= 85) return B.deepstone;
    if (d2 >= 72) return ((dx + dz) & 1) === 0 ? B.gilded_bricks : B.nightglass;
    if (d2 >= 36) return ((dx * 3 + dz * 5) & 3) === 0 ? B.nightglass : B.wardstone;
    return 0; // carved open for sunken lunar bowl
  });

  // Stepped sunken lunar amphitheater bowl (dy = -1 outer step, dy = -2 inner eclipse floor)
  for (let dz = -5; dz <= 5; dz++) {
    for (let dx = -5; dx <= 5; dx++) {
      const d2 = dx * dx + dz * dz;
      if (d2 > 30) continue;
      set(ox + dx, oy, oz + dz, 0);
      if (d2 >= 18) {
        set(ox + dx, oy - 1, oz + dz, ((dx + dz) & 1) === 0 ? B.gilded_bricks : B.wardstone);
      } else {
        set(ox + dx, oy - 1, oz + dz, 0);
        // Sunken lunar eclipse crescent floor mosaic at dy = -2
        const crescent = d2 >= 7 && d2 <= 14 && dx >= -1;
        set(ox + dx, oy - 2, oz + dz, crescent ? B.gold_block : d2 <= 4 ? B.gilded_bricks : ((dx + dz) & 1) === 0 ? B.nightglass : B.deepstone);
      }
    }
  }

  // Four cardinal stepped stone descents bridging the outer rim into the sunken bowl
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
    set(ox + sx * 6, oy, oz + sz * 6, B.gilded_bricks);
    set(ox + sx * 5, oy - 1, oz + sz * 5, B.wardstone);
    set(ox + sx * 4, oy - 1, oz + sz * 4, B.gilded_bricks);
  }

  // Stonehenge-like ring of 6 leaning obsidian-and-gold monoliths around radius 8.4
  const crowns: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    const tx = -sa, tz = ca; // tangent for chunky 2-wide standing-stone face
    const maxH = i % 2 === 0 ? 11 : 9;
    for (let dy = 1; dy <= maxH; dy++) {
      // Lean visibly inward as the monolith climbs
      const r = 8.4 - (dy / maxH) * 2.1;
      const px = ox + Math.round(ca * r), pz = oz + Math.round(sa * r);
      const sx2 = ox + Math.round(ca * r + tx * 1.05), sz2 = oz + Math.round(sa * r + tz * 1.05);
      const band = dy === 4 || dy === 8;
      const blk = dy === maxH
        ? B.gold_block
        : dy === 6
          ? (i % 2 === 0 ? B.crystal_violet : B.crystal_amber)
          : band
            ? B.gilded_bricks
            : dy <= 2
              ? B.deepstone
              : B.nightglass;
      set(px, oy + dy, pz, blk);
      if (sx2 !== px || sz2 !== pz) {
        set(sx2, oy + dy, sz2, band ? B.gold_block : dy >= maxH - 1 ? B.ash_glass : B.nightglass);
      }
    }
    const topR = 8.4 - 2.1;
    crowns.push([ox + Math.round(ca * topR), oy + maxH, oz + Math.round(sa * topR)]);
  }

  // Weathered trilithon lintel stones bridging paired monolith crowns
  for (let pair = 0; pair < 3; pair++) {
    const [x1, y1, z1] = crowns[pair * 2];
    const [x2, y2, z2] = crowns[pair * 2 + 1];
    const ly = Math.min(y1, y2) + 1;
    for (let t = 0; t <= 4; t++) {
      const lx = Math.round(x1 + ((x2 - x1) * t) / 4);
      const lz = Math.round(z1 + ((z2 - z1) * t) / 4);
      set(lx, ly, lz, t === 2 ? B.gold_block : B.gilded_bricks);
    }
  }

  // Central sunken lunar brazier plinth, seam beacon, relic pedestals, and sealed vault chest
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      set(ox + dx, oy - 1, oz + dz, dx === 0 && dz === 0 ? B.gold_block : B.nightglass);
    }
  }
  set(ox, oy, oz + 1, B.hearth_brazier);
  set(ox, oy, oz - 1, B.seam_beacon);
  set(ox - 2, oy - 1, oz, B.relic_pedestal);
  set(ox + 2, oy - 1, oz, B.relic_pedestal);
  for (const sx of [-3, 3]) {
    for (const sz of [-3, 3]) {
      set(ox + sx, oy - 1, oz + sz, B.gilded_bricks);
      set(ox + sx, oy, oz + sz, B.lantern);
    }
  }
  placeChest(set, addChest, ox, oy, oz, LANDMARK_SPECS.eclipse_monolith.lootTable);
}

// ---- 12. Tempest Sky-Citadel (Skyrift / Shards, dim 2, loot 'air') ------------------

function buildTempestCitadel(set: BlockSetter, addChest: ChestAdder, ox: number, oy: number, oz: number): void {
  // Clear surrounding open sky volume
  fillBox(set, ox - 10, oy - 5, oz - 10, ox + 10, oy + 14, oz + 10, 0);

  // Tapered floating obsidian & storm-stone underside keel (dy = -5..-1)
  for (let dy = -1; dy >= -4; dy--) {
    const r = dy === -1 ? 6 : dy === -2 ? 5 : dy === -3 ? 3 : 2;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > r * 2 - 1) continue;
        const rim = Math.abs(dx) === r || Math.abs(dz) === r;
        set(ox + dx, oy + dy, oz + dz, rim && dy === -1 ? B.gilded_bricks : (dx === 0 && dz === 0) ? B.storm_block : (Math.abs(dx) + Math.abs(dz)) % 2 === 0 ? B.nightglass : B.riftstone);
      }
    }
  }
  set(ox, oy - 5, oz, B.prism_crystal);

  // Stepped obsidian-and-gilded bastion outer deck (dy = 0, [-6..6])
  for (let dz = -6; dz <= 6; dz++) {
    for (let dx = -6; dx <= 6; dx++) {
      const edge = Math.abs(dx) === 6 || Math.abs(dz) === 6;
      const diag = Math.abs(dx) === Math.abs(dz);
      set(ox + dx, oy, oz + dz, edge ? B.gilded_bricks : diag ? B.storm_block : ((dx + dz) & 1) === 0 ? B.nightglass : B.riftstone);
    }
  }

  // Raised inner sky-keep deck (dy = 1, [-4..4]) and central mythic vault dais (dy = 2, [-2..2])
  for (let dz = -4; dz <= 4; dz++) {
    for (let dx = -4; dx <= 4; dx++) {
      const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
      set(ox + dx, oy + 1, oz + dz, edge ? B.gilded_bricks : (dx === 0 || dz === 0) ? B.storm_block : B.nightglass);
    }
  }
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
      set(ox + dx, oy + 2, oz + dz, corner ? B.gold_block : (dx === 0 && dz === 0) ? B.storm_block : B.gilded_bricks);
    }
  }

  // 4 soaring corner lightning spires at (+/-6, +/-6) rising to dy = 13
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = ox + sx * 6, pz = oz + sz * 6;
      // Buttressed base
      set(px, oy + 1, pz, B.gilded_bricks);
      set(px - sx, oy + 1, pz, B.nightglass);
      set(px, oy + 1, pz - sz, B.nightglass);
      set(px, oy + 2, pz, B.nightglass);
      for (let dy = 3; dy <= 10; dy++) {
        set(px, oy + dy, pz, dy % 3 === 0 ? B.storm_block : dy % 2 === 0 ? B.gilded_bricks : B.nightglass);
      }
      // Charged lightning-coil flare at dy = 8
      set(px - sx, oy + 8, pz, B.crystal_cyan);
      set(px, oy + 8, pz - sz, B.crystal_cyan);
      // Lightning-rod spire finial (dy = 11..13)
      set(px, oy + 11, pz, B.gold_block);
      set(px, oy + 12, pz, B.storm_block);
      set(px, oy + 13, pz, B.prism_crystal);
    }
  }

  // 4 cardinal wind-arched bridgeways extending out to radius 10 with updraft pads
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
    const px = -sz, pz = sx;
    for (let dist = 7; dist <= 10; dist++) {
      for (let side = -1; side <= 1; side++) {
        const bx = ox + sx * dist + px * side, bz = oz + sz * dist + pz * side;
        set(bx, oy, bz, side === 0 ? B.storm_block : B.gilded_bricks);
        if (Math.abs(side) === 1 && dist <= 9) {
          set(bx, oy + 1, bz, dist === 8 ? B.gilded_bricks : B.nightglass);
        }
      }
    }
    // Wind-arch soaring over each bridgeway at dist = 8 (dy = 2..5)
    for (const side of [-1, 1]) {
      const ax = ox + sx * 8 + px * side, az = oz + sz * 8 + pz * side;
      set(ax, oy + 2, az, B.nightglass);
      set(ax, oy + 3, az, B.storm_block);
      set(ax, oy + 4, az, B.gilded_bricks);
    }
    set(ox + sx * 8, oy + 5, oz + sz * 8, B.prism_crystal);
    set(ox + sx * 8, oy + 6, oz + sz * 8, B.lantern);
    // Updraft wind-launcher pad at the bridgehead
    set(ox + sx * 9, oy + 1, oz + sz * 9, B.updraft_pad);
  }

  // Central sky-vault pavilion arches (dy = 2..11) over the mythic chest
  for (const sx of [-3, 3]) {
    for (const sz of [-3, 3]) {
      for (let dy = 2; dy <= 7; dy++) {
        set(ox + sx, oy + dy, oz + sz, dy === 5 ? B.storm_block : dy % 2 === 0 ? B.gilded_bricks : B.nightglass);
      }
      set(ox + sx, oy + 8, oz + sz, B.gold_block);
    }
  }
  // Crossed diagonal storm-arches meeting at the levitating storm crown
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      set(ox + sx * 2, oy + 8, oz + sz * 2, B.gilded_bricks);
      set(ox + sx * 1, oy + 9, oz + sz * 1, B.storm_block);
    }
  }
  set(ox, oy + 9, oz, B.lumenite_block);
  set(ox, oy + 10, oz, B.prism_crystal);
  set(ox, oy + 11, oz, B.crystal_cyan);

  // Resonance pylons, relic pedestal, hearth brazier, and mythic sky-vault chest
  set(ox - 2, oy + 3, oz, B.resonance_pylon);
  set(ox + 2, oy + 3, oz, B.resonance_pylon);
  set(ox, oy + 3, oz + 2, B.relic_pedestal);
  set(ox, oy + 3, oz - 2, B.hearth_brazier);
  placeChest(set, addChest, ox, oy + 3, oz, LANDMARK_SPECS.tempest_citadel.lootTable);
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
    case 'tide_temple': buildTideTemple(set, addChest, ox, oy, oz); break;
    case 'cinder_foundry': buildCinderFoundry(set, addChest, ox, oy, oz); break;
    case 'whispering_barrows': buildWhisperingBarrows(set, addChest, ox, oy, oz); break;
    case 'crystal_sanctum': buildCrystalSanctum(set, addChest, ox, oy, oz); break;
    case 'eclipse_monolith': buildEclipseMonolith(set, addChest, ox, oy, oz); break;
    case 'tempest_citadel': buildTempestCitadel(set, addChest, ox, oy, oz); break;
  }
}

/** Alias for `/landmark <kind>` and external landmark builders. */
export const buildLandmarkByKind = buildLandmark;

// ---- Deterministic region placement & chunk stamping --------------------------------

const hollowCrystalNoise = new Map<number, Simplex>();

/** Pure mirror of HollowsGen's Crystal Caverns (`hollows_crystal`) biome predicate. */
function isHollowsCrystal(seed: number, x: number, z: number): boolean {
  let nB = hollowCrystalNoise.get(seed);
  if (!nB) {
    if (hollowCrystalNoise.size > 16) hollowCrystalNoise.clear();
    nB = new Simplex(seed + 509);
    hollowCrystalNoise.set(seed, nB);
  }
  return fbm2(nB, x / 180, z / 180, 2) > 0.22;
}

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
      if (spec.coastal) {
        if (h < SEA - 8 || h > SEA + 4) return null;
      } else {
        if (h < SEA + 1 || h > 228) return null;
      }
      if (spec.biomes && !spec.biomes.includes(cl.biomeAt(x, z))) return null;
      const r = Math.min(spec.radius, 8);
      const h1 = cl.heightAt(x + r, z), h2 = cl.heightAt(x - r, z), h3 = cl.heightAt(x, z + r), h4 = cl.heightAt(x, z - r);
      const lo = Math.min(h, h1, h2, h3, h4), hi = Math.max(h, h1, h2, h3, h4);
      const minFloor = spec.coastal ? SEA - 11 : SEA;
      if (lo < minFloor || (spec.maxSlope !== undefined && hi - lo > spec.maxSlope)) return null;
      y = Math.max(SEA + 1, h);
    } else {
      y = 100;
    }
  } else if (spec.dim === 1) {
    if (spec.hollowsCrystal && !isHollowsCrystal(seed, x, z)) return null;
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

/** Read-only check whether any biome landmark candidate lies within `radius + spec.radius + 16` of `(x, z)` in `dim`. */
export function isLandmarkNear(
  x: number,
  z: number,
  radius: number,
  dim: number,
  seed: number,
  cl: Climate | null,
  gen: number,
): boolean {
  if (gen < LANDMARK_SINCE_GEN) return false;
  for (const kind of LANDMARK_KINDS) {
    const spec = LANDMARK_SPECS[kind];
    if (spec.dim !== dim) continue;
    const minDist = radius + spec.radius + 16;
    const size = spec.cell * 16;
    for (let rz = Math.floor((z - minDist) / size); rz <= Math.floor((z + minDist) / size); rz++) {
      for (let rx = Math.floor((x - minDist) / size); rx <= Math.floor((x + minDist) / size); rx++) {
        const q = rawLandmarkAt(spec, rx, rz, seed, cl, gen);
        if (q && (q.x - x) ** 2 + (q.z - z) ** 2 < minDist * minDist) return true;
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
