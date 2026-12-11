// Creature table: stats, AI archetype, box model, drops and spawn rules. Bosses carry a phase
// script built from reusable attack primitives, so a new boss is data only.
import { tx } from '../core/text';
import type { Drop } from './blocks';
import { colossus } from './models/boss-colossus'; import { harrier } from './models/boss-harrier';
import { hart } from './models/boss-hart'; import { seraph } from './models/boss-seraph';
import { luminarch } from './models/boss-luminarch'; import { abyssal } from './models/boss-abyssal';
import { maw, mawSeg } from './models/boss-maw'; import { arbiter } from './models/boss-arbiter';
import { regent } from './models/boss-regent';
import { sovereign } from './models/boss-sovereign';
import { sporemother } from './models/boss-sporemother';
import { warden } from './models/boss-warden';
import { buildElderModel, MINION_MODELS, NPC_MODELS } from './models/mobs-folk';
import { LIVING_MODELS } from './models/mobs-living';
import { REALM_MODELS } from './models/mobs-realms';
import { MAX_PARTS, type Part, rigOf } from './models/shared';

export { MAX_PARTS, type Part, rigOf };

export interface SpawnRule { dim: number; biomes?: string[]; where: 'surface' | 'cave' | 'water' | 'air'; time: 'day' | 'night' | 'any'; y?: [number, number]; weight: number; group: [number, number]; flag?: string; event?: string;
  /** Far kinds near gates (docs/rpg/DESIGN.md 7.2): a hollow (1) or island (2) gate frame on the living ground within `gateR`. */
  gate?: 1 | 2; gateR?: number }

export type Attack =
  | { t: 'charge'; speed: number; dmg: number; windup: number; dur: number; dashes?: number }
  | { t: 'slam'; radius: number; dmg: number; windup: number; ring?: [proj: string, n: number]; waves?: number; leap?: boolean; floorBurn?: number }
  | { t: 'volley'; proj: string; n: number; spread: number; dmg: number; bursts?: number; gap?: number }
  | { t: 'spiral'; proj: string; arms: number; dur: number; dmg: number; spin: number; counter?: boolean }
  | { t: 'rain'; proj: string; n: number; radius: number; dmg: number; floorBurn?: number }
  | { t: 'ring'; proj: string; n: number; dmg: number; waves?: number }
  | { t: 'summon'; mob: string; n: number }
  | { t: 'teleport'; ringAfter?: [proj: string, n: number] }
  | { t: 'beam'; proj: string; dmg: number; windup: number; dur: number; beams?: number }
  | { t: 'burrow'; dmg: number; ring?: [proj: string, n: number] }
  /** The Mahakaddam's stand-and-slam from sunk (docs/rpg/DESIGN.md 8.2); run by part 7's `runAttack`, plus 7 superboss primitives. */
  | { t: 'rise'; radius: number; dmg: number; windup: number } | { t: 'vortex'; proj: string; radius: number; pull: number; dur: number; dmg: number } | { t: 'lanceWall'; proj: string; n: number; dmg: number; waves?: number } | { t: 'crossGrid'; proj: string; spacing: number; dmg: number; waves?: number } | { t: 'gravityWell'; proj: string; radius: number; pull: number; dmg: number } | { t: 'voidRifts'; proj: string; count: number; dmg: number } | { t: 'judgementPillars'; proj: string; count: number; dmg: number } | { t: 'solarOrbital'; proj: string; count: number; dmg: number };
export interface Phase { below: number; speed: number; cd: [number, number]; attacks: Attack[]; enter?: Attack; say?: string }
/** A boss script. Optional model hooks: `seg` is the box list of one body segment (drawn `segments` times along the trail behind a
 *  burrower, tapering, each turned toward the link ahead; built round its own centre, facing +z); `cast` the height above the feet
 *  that shots leave from (default 0.6 of the height); `spin` the speed of 'halo' / 'seal' pieces as [base, extra at the last phase];
 *  `stomp` the camera shake of each footfall; `gallop` switches the legs to a bounding gait at speed; `castSound` plays at each cast;
 *  `head` is a second hit volume for a head carried outside the hw / h box: [distance ahead of the centre, bottom and top above the
 *  feet, half-width]. It only takes hits; movement and contact damage keep to the main box. */
export interface BossSpec {
  n: number; optional?: boolean; move: 'walk' | 'hover' | 'burrow' | 'fly'; phases: Phase[]; title: string; intro: string; segments?: number;
  seg?: Part[]; cast?: number; spin?: [number, number]; stomp?: number; gallop?: boolean; castSound?: string;
  head?: [fwd: number, y0: number, y1: number, r: number];
}

export interface MobDef {
  key: string; name: string; hp: number; dmg: number; def: number; speed: number; xp: number; coins: [number, number];
  hw: number; h: number; ai: 'passive' | 'melee' | 'ranged' | 'hopper' | 'flyer' | 'fish' | 'minion' | 'npc' | 'boss';
  hostile: boolean; parts: Part[]; drops: Drop[];
  aggro?: number; range?: number; proj?: string; rate?: number; knockRes?: number; voice?: number;
  spawn?: SpawnRule[]; boss?: BossSpec; glow?: boolean;
  /** An older animal (docs/rpg/DESIGN.md 8.3): not one of the eight, held to one site. */
  elder?: ElderSpec;
}
/** What makes a creature an older animal (8.3). The nine rows come with part 7. */
export interface ElderSpec {
  /** The ordinary kind it is an older one of. */
  kind: string;
  sites: ('ruinNest' | 'swampMud' | 'mudStore' | 'storeRoom' | 'vault' | 'columnTop' | 'oldStand' | 'roost' | 'raySpot' | 'stump')[];
  /** 1: grown old in one place, never returns; 2: a pack's strongest, back after 8 days. */
  sort: 1 | 2;
  need?: string;
  hours: 'any' | 'night' | 'rootedDay';
  attacks: Attack[];
  cd: [number, number];
  /** `roost`: how many of `mob` stand with it from the first, holding still with it while it holds (Mahajat's pack). */
  adds?: { mob: string; n: number; at?: number[]; stay?: boolean; roost?: number };
  /** Its raw remains item. */
  remains: string;
  target: 'striker' | 'coins';
  air?: boolean;
}

// ---- definitions ---------------------------------------------------------------------
const M: MobDef[] = [
  // passive
  { key: 'woolback', name: 'Sheep', hp: 12, dmg: 0, def: 0, speed: 1.6, xp: 2, coins: [0, 0], hw: 0.42, h: 1.1, ai: 'passive', hostile: false, voice: 0.8,
    parts: LIVING_MODELS.woolback,
    drops: [['raw_meat', 1, 1, 2], ['hide', 0.8, 1, 2]], spawn: [{ dim: 0, biomes: ['plains', 'forest', 'palewood', 'bloomvale', 'savanna'], where: 'surface', time: 'day', weight: 10, group: [2, 4] }] },
  { key: 'gobblet', name: 'Grouse', hp: 6, dmg: 0, def: 0, speed: 1.9, xp: 1, coins: [0, 0], hw: 0.25, h: 0.6, ai: 'passive', hostile: false, voice: 1.7,
    parts: LIVING_MODELS.gobblet,
    drops: [['raw_meat', 1, 1, 1], ['feather', 1, 1, 3]], spawn: [{ dim: 0, biomes: ['plains', 'forest', 'palewood', 'jungle', 'swamp'], where: 'surface', time: 'day', weight: 8, group: [2, 4] }] },
  { key: 'burrowhog', name: 'Boar', hp: 16, dmg: 0, def: 1, speed: 1.8, xp: 3, coins: [0, 0], hw: 0.4, h: 0.85, ai: 'passive', hostile: false, voice: 0.6,
    parts: LIVING_MODELS.burrowhog,
    drops: [['raw_meat', 1, 1, 3], ['hide', 1, 1, 2]], spawn: [{ dim: 0, biomes: ['taiga', 'forest', 'tundra', 'crags'], where: 'surface', time: 'day', weight: 7, group: [1, 3] }] },
  { key: 'dune_skipper', name: 'Hare', hp: 8, dmg: 0, def: 0, speed: 2.6, xp: 2, coins: [0, 0], hw: 0.3, h: 0.4, ai: 'passive', hostile: false, voice: 1.4,
    parts: LIVING_MODELS.dune_skipper,
    drops: [['hide', 0.7, 1, 1], ['raw_meat', 0.6, 1, 1]], spawn: [{ dim: 0, biomes: ['desert', 'savanna'], where: 'surface', time: 'day', weight: 8, group: [1, 3] }] },
  { key: 'glimmerfin', name: 'Fish', hp: 4, dmg: 0, def: 0, speed: 1.6, xp: 1, coins: [0, 0], hw: 0.2, h: 0.3, ai: 'fish', hostile: false,
    parts: LIVING_MODELS.glimmerfin, drops: [['raw_fish', 1, 1, 1]], spawn: [{ dim: 0, where: 'water', time: 'any', weight: 10, group: [2, 5] }] },

  // overworld hostiles
  { key: 'gloomshade', name: 'Tama', hp: 22, dmg: 9, def: 1, speed: 2.5, xp: 8, coins: [1, 4], hw: 0.3, h: 1.8, ai: 'melee', hostile: true, aggro: 22, voice: 0.5,
    parts: LIVING_MODELS.gloomshade,
    drops: [['shade_essence', 0.45, 1, 1], ['bone', 0.4, 1, 2]], spawn: [{ dim: 0, where: 'surface', time: 'night', weight: 12, group: [1, 3] }, { dim: 0, where: 'cave', time: 'any', y: [8, 70], weight: 5, group: [1, 2] }] },
  { key: 'thornling', name: 'Kantak', hp: 16, dmg: 7, def: 0, speed: 2.1, xp: 6, coins: [0, 3], hw: 0.3, h: 1.0, ai: 'melee', hostile: true, aggro: 14, voice: 1.2,
    parts: LIVING_MODELS.thornling,
    drops: [['thorn', 0.7, 1, 2], ['fiber', 0.8, 1, 3]], spawn: [{ dim: 0, biomes: ['forest', 'jungle', 'palewood', 'bloomvale', 'swamp'], where: 'surface', time: 'any', weight: 5, group: [1, 2] }] },
  { key: 'gelcap', name: 'Kinva', hp: 14, dmg: 6, def: 0, speed: 2.4, xp: 5, coins: [0, 3], hw: 0.4, h: 0.7, ai: 'hopper', hostile: true, aggro: 14, voice: 1.5,
    parts: LIVING_MODELS.gelcap,
    drops: [['gel', 0.9, 1, 2]], spawn: [{ dim: 0, biomes: ['plains', 'swamp', 'forest', 'bloomvale', 'savanna'], where: 'surface', time: 'any', weight: 6, group: [1, 3] }] },
  { key: 'bog_lurker', name: 'Kaddam', hp: 30, dmg: 12, def: 2, speed: 1.9, xp: 12, coins: [2, 6], hw: 0.4, h: 1.5, ai: 'melee', hostile: true, aggro: 16, voice: 0.4,
    parts: LIVING_MODELS.bog_lurker,
    drops: [['bog_pearl', 0.3, 1, 1], ['fiber', 0.8, 1, 3], ['bone', 0.3, 1, 1]], spawn: [{ dim: 0, biomes: ['swamp'], where: 'surface', time: 'any', weight: 8, group: [1, 2] }] },
  { key: 'frost_stalker', name: 'Vaka', hp: 26, dmg: 12, def: 1, speed: 3.2, xp: 12, coins: [2, 6], hw: 0.4, h: 0.9, ai: 'melee', hostile: true, aggro: 24, voice: 0.7,
    parts: LIVING_MODELS.frost_stalker,
    drops: [['frost_fang', 0.4, 1, 1], ['hide', 0.7, 1, 2]], spawn: [{ dim: 0, biomes: ['tundra', 'taiga', 'peaks'], where: 'surface', time: 'night', weight: 10, group: [1, 3] }] },
  { key: 'cinder_wisp', name: 'Angār', hp: 14, dmg: 10, def: 0, speed: 2.6, xp: 10, coins: [1, 5], hw: 0.25, h: 0.5, ai: 'flyer', hostile: true, aggro: 20, range: 10, proj: 'ember', rate: 2.4, glow: true, voice: 2,
    parts: LIVING_MODELS.cinder_wisp, drops: [['ember_dust', 0.7, 1, 2]],
    spawn: [{ dim: 0, biomes: ['desert', 'savanna'], where: 'surface', time: 'night', weight: 8, group: [1, 2] }, { dim: 0, where: 'cave', time: 'any', y: [3, 30], weight: 6, group: [1, 2] }] },
  { key: 'stonegnawer', name: 'Silahādak', hp: 28, dmg: 10, def: 4, speed: 1.9, xp: 10, coins: [1, 5], hw: 0.42, h: 0.6, ai: 'melee', hostile: true, aggro: 14, voice: 0.6,
    parts: LIVING_MODELS.stonegnawer,
    drops: [['chitin', 0.7, 1, 2], ['coal', 0.3, 1, 2]], spawn: [{ dim: 0, where: 'cave', time: 'any', y: [5, 90], weight: 10, group: [1, 2] }, { dim: 0, where: 'surface', time: 'night', weight: 6, group: [1, 2], flag: 'boss:8' }] },
  { key: 'cave_skitter', name: 'Lūta', hp: 10, dmg: 6, def: 0, speed: 3.6, xp: 6, coins: [0, 3], hw: 0.3, h: 0.4, ai: 'melee', hostile: true, aggro: 16, voice: 2.2,
    parts: LIVING_MODELS.cave_skitter,
    drops: [['fiber', 0.7, 1, 2]], spawn: [{ dim: 0, where: 'cave', time: 'any', y: [5, 100], weight: 8, group: [2, 4] }] },
  { key: 'crag_bat', name: 'Jatu', hp: 9, dmg: 6, def: 0, speed: 3.4, xp: 5, coins: [0, 2], hw: 0.25, h: 0.4, ai: 'flyer', hostile: true, aggro: 16, voice: 2.6,
    parts: LIVING_MODELS.crag_bat, drops: [['feather', 0.3, 1, 1], ['hide', 0.3, 1, 1]],
    spawn: [{ dim: 0, where: 'cave', time: 'any', y: [10, 110], weight: 7, group: [1, 3] }, { dim: 0, biomes: ['crags', 'peaks'], where: 'air', time: 'night', weight: 6, group: [1, 3] }, { dim: 0, where: 'air', time: 'night', weight: 4, group: [1, 2], flag: 'boss:5' }] },
  { key: 'rustbound', name: 'Nihirakka', hp: 40, dmg: 14, def: 5, speed: 1.5, xp: 20, coins: [4, 10], hw: 0.4, h: 1.9, ai: 'ranged', hostile: true, aggro: 20, range: 12, proj: 'rustbolt', rate: 2.2, voice: 0.3,
    parts: LIVING_MODELS.rustbound,
    drops: [['rust_core', 0.6, 1, 1], ['iron_bar', 0.5, 1, 2], ['barbed_arrow', 0.4, 2, 6]] },

  // Gloomroot Hollows
  { key: 'sporeling', name: 'Kavak', hp: 60, dmg: 22, def: 6, speed: 2.8, xp: 30, coins: [4, 10], hw: 0.4, h: 0.8, ai: 'hopper', hostile: true, aggro: 18, voice: 1.3,
    parts: REALM_MODELS.sporeling,
    drops: [['spore_sac', 0.6, 1, 2], ['glowshroom', 0.3, 1, 1]], spawn: [{ dim: 1, where: 'cave', time: 'any', weight: 10, group: [1, 3] }, { dim: 0, where: 'surface', time: 'night', weight: 6, group: [2, 4], flag: 'boss:4', gate: 1, gateR: 48 }, { dim: 0, where: 'cave', time: 'night', weight: 6, group: [2, 4], flag: 'boss:4', gate: 1, gateR: 48 }] },
  { key: 'mycelid_knight', name: 'Asikavak', hp: 110, dmg: 30, def: 12, speed: 2.2, xp: 50, coins: [8, 18], hw: 0.4, h: 2.0, ai: 'melee', hostile: true, aggro: 20, knockRes: 0.5, voice: 0.4,
    parts: REALM_MODELS.mycelid_knight,
    drops: [['spore_sac', 0.7, 1, 2], ['umbrite_ore', 0.3, 1, 2], ['bone', 0.5, 1, 3]], spawn: [{ dim: 1, where: 'cave', time: 'any', weight: 7, group: [1, 2] }, { dim: 0, where: 'surface', time: 'night', weight: 1, group: [1, 1], flag: 'boss:4', gate: 1, gateR: 48 }, { dim: 0, where: 'cave', time: 'night', weight: 1, group: [1, 1], flag: 'boss:4', gate: 1, gateR: 48 }] },
  { key: 'umbral_moth', name: 'Salaha', hp: 45, dmg: 20, def: 3, speed: 3.6, xp: 30, coins: [4, 10], hw: 0.3, h: 0.5, ai: 'flyer', hostile: true, aggro: 20, range: 9, proj: 'mothdust', rate: 2.6, voice: 2.2,
    parts: REALM_MODELS.umbral_moth, drops: [['moth_dust', 0.7, 1, 2]], spawn: [{ dim: 1, where: 'cave', time: 'any', weight: 8, group: [1, 3] }] },
  { key: 'glowmaw', name: 'Sagāl', hp: 80, dmg: 28, def: 8, speed: 3.8, xp: 40, coins: [6, 14], hw: 0.45, h: 1.0, ai: 'melee', hostile: true, aggro: 22, voice: 0.5,
    parts: REALM_MODELS.glowmaw,
    drops: [['spore_sac', 0.4, 1, 1], ['hide', 0.6, 1, 2], ['noctrium_ore', 0.15, 1, 1]], spawn: [{ dim: 1, where: 'cave', time: 'any', weight: 6, group: [1, 2] }, { dim: 0, where: 'surface', time: 'night', weight: 3, group: [1, 2], flag: 'boss:4', gate: 1, gateR: 48 }, { dim: 0, where: 'cave', time: 'night', weight: 3, group: [1, 2], flag: 'boss:4', gate: 1, gateR: 48 }] },

  // The Skyrift
  { key: 'rift_ray', name: 'Vihanga', hp: 130, dmg: 40, def: 12, speed: 4.2, xp: 80, coins: [10, 24], hw: 0.5, h: 0.5, ai: 'flyer', hostile: true, aggro: 28, voice: 0.9,
    parts: REALM_MODELS.rift_ray,
    drops: [['rift_scale', 0.8, 1, 2]], spawn: [{ dim: 2, where: 'air', time: 'any', weight: 9, group: [1, 2] }, { dim: 0, where: 'air', time: 'any', weight: 3, group: [1, 1], flag: 'boss:5', gate: 2, gateR: 64 }] },
  { key: 'shardling', name: 'Sakal', hp: 200, dmg: 46, def: 22, speed: 2.4, xp: 110, coins: [14, 30], hw: 0.45, h: 1.7, ai: 'melee', hostile: true, aggro: 20, knockRes: 0.6, voice: 1.9,
    parts: REALM_MODELS.shardling,
    drops: [['shard', 0.8, 1, 2], ['prismite_ore', 0.12, 1, 1]], spawn: [{ dim: 2, where: 'surface', time: 'any', weight: 8, group: [1, 2] }, { dim: 0, where: 'surface', time: 'night', weight: 2, group: [1, 1], flag: 'boss:6', gate: 2, gateR: 48 }] },
  { key: 'aether_wisp', name: 'Kajjot', hp: 90, dmg: 38, def: 6, speed: 3.4, xp: 70, coins: [10, 22], hw: 0.3, h: 0.6, ai: 'flyer', hostile: true, aggro: 24, range: 12, proj: 'aetherbolt', rate: 2, glow: true, voice: 2.4,
    parts: REALM_MODELS.aether_wisp, drops: [['rift_scale', 0.3, 1, 1], ['mana_crystal', 0.6, 1, 3]], spawn: [{ dim: 2, where: 'air', time: 'any', weight: 8, group: [1, 3] }, { dim: 0, where: 'air', time: 'night', weight: 3, group: [1, 2], flag: 'boss:6', gate: 2, gateR: 48 }] },

  // event creatures
  { key: 'ashen_raider', name: 'Shūra', hp: 34, dmg: 13, def: 3, speed: 2.9, xp: 14, coins: [3, 8], hw: 0.3, h: 1.8, ai: 'melee', hostile: true, aggro: 40, voice: 0.7,
    parts: REALM_MODELS.ashen_raider, drops: [['ash_token', 0.5, 1, 1], ['iron_bar', 0.2, 1, 1]] },
  { key: 'ashen_hexer', name: 'Dāhaga', hp: 26, dmg: 14, def: 1, speed: 2.2, xp: 16, coins: [3, 9], hw: 0.3, h: 1.8, ai: 'ranged', hostile: true, aggro: 40, range: 13, proj: 'hex', rate: 2.4, voice: 1.1,
    parts: REALM_MODELS.ashen_hexer, drops: [['ash_token', 0.6, 1, 2], ['mana_crystal', 0.3, 1, 1]] },
  { key: 'siege_brute', name: 'Bedaga', hp: 120, dmg: 24, def: 8, speed: 1.9, xp: 45, coins: [10, 22], hw: 0.4, h: 1.95, ai: 'melee', hostile: true, aggro: 40, knockRes: 0.8, voice: 0.3,
    parts: REALM_MODELS.siege_brute, drops: [['ash_token', 1, 2, 4], ['iron_bar', 0.6, 1, 3]] },
  { key: 'moonspawn', name: 'Chandasāvak', hp: 150, dmg: 44, def: 14, speed: 3.6, xp: 90, coins: [12, 26], hw: 0.3, h: 1.9, ai: 'melee', hostile: true, aggro: 40, voice: 0.6,
    parts: REALM_MODELS.moonspawn, drops: [['moon_sliver', 0.5, 1, 1], ['shade_essence', 0.6, 1, 2]],
    spawn: [{ dim: 0, where: 'surface', time: 'night', weight: 14, group: [1, 3], event: 'moon' }] },
  { key: 'lunar_howler', name: 'Ulūk', hp: 110, dmg: 40, def: 8, speed: 4.4, xp: 80, coins: [10, 24], hw: 0.35, h: 0.6, ai: 'flyer', hostile: true, aggro: 40, voice: 1.4,
    parts: REALM_MODELS.lunar_howler, drops: [['moon_sliver', 0.45, 1, 1]], spawn: [{ dim: 0, where: 'air', time: 'night', weight: 9, group: [1, 2], event: 'moon' }] },

  // boss adds
  { key: 'sproutling', name: 'Paroha', hp: 18, dmg: 9, def: 0, speed: 2.8, xp: 2, coins: [0, 0], hw: 0.25, h: 0.6, ai: 'melee', hostile: true, aggro: 40, voice: 1.8,
    parts: LIVING_MODELS.sproutling, drops: [] },
  { key: 'dune_mite', name: 'Kīta', hp: 30, dmg: 14, def: 2, speed: 3.6, xp: 3, coins: [0, 0], hw: 0.3, h: 0.4, ai: 'melee', hostile: true, aggro: 40, voice: 2,
    parts: LIVING_MODELS.dune_mite, drops: [] },
];

// ---- minions --------------------------------------------------------------------------
const minion = (key: string, name: string, speed: number): MobDef =>
  ({ key, name, hp: 1, dmg: 0, def: 0, speed, xp: 0, coins: [0, 0], hw: 0.25, h: 0.5, ai: 'minion', hostile: false, parts: MINION_MODELS[key], drops: [], glow: true });
M.push(
  minion('m_thornling', 'Sūlak', 7),
  minion('m_wisp', 'Kanik', 8),
  minion('m_brazier', 'Jālak', 8.5),
  minion('m_shade', 'Jatuk', 9),
  minion('m_mycelid', 'Chattak', 9.5),
  minion('m_zephyr', 'Setasalaha', 11),
  minion('m_shardling', 'Sakalak', 11),
  minion('m_moon', 'Harinak', 12),
  minion('m_cairn', 'Dīpik', 13),
);

// ---- townsfolk ---------------------------------------------------------------------------
const npc = (key: string, name: string): MobDef =>
  ({ key, name, hp: 250, dmg: 0, def: 10, speed: 1.3, xp: 0, coins: [0, 0], hw: 0.3, h: 1.8, ai: 'npc', hostile: false, parts: NPC_MODELS[key], drops: [], voice: 1 });
M.push(
  npc('n_wayfinder', 'Desik'), npc('n_provisioner', 'Vāhak'), npc('n_smith', 'Kammār'),
  npc('n_apothecary', 'Vejja'), npc('n_tinker', 'Kāru'), npc('n_runescribe', 'Rehakār'),
  npc('n_beastcaller', 'Posak'), npc('n_deserter', 'Deserter'), npc('n_walker', 'Householder'),
);

// ---- bosses --------------------------------------------------------------------------------
const boss = (key: string, name: string, hp: number, dmg: number, def: number, hw: number, h: number, xp: number, parts: Part[], drops: Drop[], spec: BossSpec): MobDef =>
  ({ key, name, hp, dmg, def, speed: spec.phases[0].speed, xp, coins: [hp / 12, hp / 8], hw, h, ai: 'boss', hostile: true, parts, drops, aggro: 90, knockRes: 1, boss: spec, voice: 0.25, glow: true });

M.push(
  boss('b_colossus', 'Vanahar', 420, 12, 4, 1.7, 5.8, 150, colossus, [['heartroot', 1, 6, 9], ['trophy_colossus', 1, 1, 1], ['mossheart_sprig', 0.33, 1, 1], ['salve', 1, 3, 5], ['iron_bar', 1, 4, 8]], {
    n: 1, move: 'walk', stomp: 0.12, cast: 4.05, title: '', intro: tx('eight.intro:b_colossus'), phases: [
      { below: 1, speed: 2.8, cd: [1.3, 2.0], attacks: [
        { t: 'slam', radius: 6, dmg: 14, windup: 0.92, leap: true },
        { t: 'charge', speed: 12, dmg: 12, windup: 0.82, dur: 1.15 },
        { t: 'volley', proj: 'rootspike', n: 5, spread: 0.45, dmg: 11, bursts: 2, gap: 0.34 },
      ] },
      { below: 0.5, speed: 3.8, cd: [0.95, 1.45], say: tx('eight.phase:b_colossus.1'), enter: { t: 'slam', radius: 7.5, dmg: 16, windup: 0.72, ring: ['rootspike', 12], waves: 2, leap: true },
        attacks: [
          { t: 'slam', radius: 7, dmg: 16, windup: 0.72, ring: ['rootspike', 12], waves: 2, leap: true },
          { t: 'charge', speed: 15, dmg: 14, windup: 0.62, dur: 1.0, dashes: 2 },
          { t: 'rain', proj: 'rootspike', n: 9, radius: 7.5, dmg: 12 },
          { t: 'ring', proj: 'rootspike', n: 12, dmg: 14, waves: 2 },
        ] },
    ] }),
  boss('b_maw', 'Maruhar', 900, 20, 8, 1.2, 2.2, 320, maw, [['scorched_core', 1, 6, 9], ['trophy_maw', 1, 1, 1], ['maw_fang', 0.33, 1, 1], ['gold_bar', 1, 5, 10], ['salve', 1, 3, 6]], {
    n: 2, move: 'burrow', segments: 12, seg: mawSeg, title: '', intro: tx('eight.intro:b_maw'), phases: [
      { below: 1, speed: 10, cd: [1.3, 2.0], attacks: [
        { t: 'burrow', dmg: 22 },
        { t: 'charge', speed: 19, dmg: 18, windup: 0.68, dur: 1.05 },
        { t: 'volley', proj: 'sandball', n: 5, spread: 0.6, dmg: 14, bursts: 2, gap: 0.3 },
      ] },
      { below: 0.45, speed: 13.5, cd: [0.85, 1.35], say: tx('eight.phase:b_maw.1'), enter: { t: 'summon', mob: 'dune_mite', n: 2 },
        attacks: [
          { t: 'burrow', dmg: 26, ring: ['sandball', 14] },
          { t: 'vortex', proj: 'sandball', radius: 13, pull: 10, dur: 2.5, dmg: 16 },
          { t: 'charge', speed: 22, dmg: 20, windup: 0.56, dur: 0.95, dashes: 2 },
          { t: 'volley', proj: 'sandball', n: 7, spread: 0.78, dmg: 16, bursts: 3, gap: 0.24 },
        ] },
    ] }),
  boss('b_warden', 'Kankāl', 1500, 26, 12, 1.3, 5.6, 600, warden, [['warden_sigil', 1, 6, 9], ['trophy_warden', 1, 1, 1], ['wardens_aegis', 0.33, 1, 1], ['lumenite', 1, 4, 8], ['greater_salve', 1, 2, 4]], {
    n: 3, move: 'hover', cast: 3.85, spin: [0.7, 1.1], castSound: 'bell', title: '', intro: tx('eight.intro:b_warden'), phases: [
      { below: 1, speed: 3.8, cd: [1.15, 1.8], attacks: [
        { t: 'teleport' },
        { t: 'crossGrid', proj: 'wardenorb', spacing: 4.4, dmg: 20, waves: 1 },
        { t: 'volley', proj: 'wardenorb', n: 3, spread: 0.32, dmg: 20, bursts: 2, gap: 0.32 },
      ] },
      { below: 0.6, speed: 4.5, cd: [0.85, 1.35], say: tx('eight.phase:b_warden.1'), attacks: [
        { t: 'lanceWall', proj: 'wardenorb', n: 7, dmg: 20, waves: 1 },
        { t: 'crossGrid', proj: 'wardenorb', spacing: 4.0, dmg: 21, waves: 2 },
        { t: 'spiral', proj: 'wardenorb', arms: 3, dur: 2.8, dmg: 18, spin: 1.7, counter: true },
        { t: 'teleport', ringAfter: ['wardenorb', 10] },
      ] },
      { below: 0.25, speed: 5.4, cd: [0.55, 0.95], say: tx('eight.phase:b_warden.2'), enter: { t: 'summon', mob: 'gloomshade', n: 2 },
        attacks: [
          { t: 'crossGrid', proj: 'wardenorb', spacing: 3.8, dmg: 22, waves: 2 },
          { t: 'lanceWall', proj: 'wardenorb', n: 9, dmg: 21, waves: 2 },
          { t: 'rain', proj: 'wardenorb', n: 12, radius: 8.5, dmg: 22 },
          { t: 'spiral', proj: 'wardenorb', arms: 4, dur: 2.8, dmg: 20, spin: -2.1, counter: true },
          { t: 'teleport', ringAfter: ['wardenorb', 14] },
        ] },
    ] }),
  boss('b_sporemother', 'Guhamāt', 2600, 34, 16, 2.3, 5.6, 1100, sporemother, [['queen_spore', 1, 6, 9], ['trophy_sporemother', 1, 1, 1], ['mycelial_crown', 0.33, 1, 1], ['umbrite_bar', 1, 6, 12], ['greater_salve', 1, 3, 5]], {
    n: 4, move: 'hover', cast: 2.55, spin: [0.8, 0.8], title: '', intro: tx('eight.intro:b_sporemother'), phases: [
      { below: 1, speed: 2.0, cd: [1.2, 1.85], attacks: [
        { t: 'rain', proj: 'sporebomb', n: 9, radius: 9, dmg: 28 },
        { t: 'summon', mob: 'sporeling', n: 2 },
        { t: 'ring', proj: 'sporebomb', n: 14, dmg: 24, waves: 2 },
      ] },
      { below: 0.55, speed: 2.8, cd: [0.85, 1.35], say: tx('eight.phase:b_sporemother.1'), attacks: [
        { t: 'gravityWell', proj: 'sporebomb', radius: 14, pull: 12, dmg: 30 },
        { t: 'slam', radius: 7.5, dmg: 32, windup: 0.68, ring: ['sporebomb', 12], leap: true },
        { t: 'spiral', proj: 'sporebomb', arms: 4, dur: 3.0, dmg: 26, spin: 1.4, counter: true },
        { t: 'rain', proj: 'sporebomb', n: 13, radius: 10, dmg: 30 },
      ] },
      { below: 0.2, speed: 6.2, cd: [0.6, 1.0], say: tx('eight.phase:b_sporemother.2'), attacks: [
        { t: 'charge', speed: 16, dmg: 38, windup: 0.6, dur: 1.05, dashes: 2 },
        { t: 'gravityWell', proj: 'sporebomb', radius: 16, pull: 14, dmg: 34 },
        { t: 'slam', radius: 8, dmg: 36, windup: 0.58, ring: ['sporebomb', 16], waves: 2, leap: true },
        { t: 'spiral', proj: 'sporebomb', arms: 5, dur: 2.8, dmg: 28, spin: -1.9, counter: true },
      ] },
    ] }),
  boss('b_regent', 'Jīmūt', 3800, 42, 18, 1.5, 3.0, 1800, regent, [['storm_plume', 1, 6, 9], ['trophy_regent', 1, 1, 1], ['tempest_feather', 0.33, 1, 1], ['noctrium_bar', 1, 6, 12], ['greater_salve', 1, 3, 6]], {
    n: 5, move: 'fly', cast: 2.6, title: '', intro: tx('eight.intro:b_regent'), phases: [
      { below: 1, speed: 8.8, cd: [1.15, 1.8], attacks: [
        { t: 'charge', speed: 24, dmg: 40, windup: 0.6, dur: 1.15 },
        { t: 'volley', proj: 'lightning', n: 5, spread: 0.5, dmg: 30, bursts: 2, gap: 0.26 },
        { t: 'vortex', proj: 'lightning', radius: 13, pull: 10, dur: 2.4, dmg: 30 },
      ] },
      { below: 0.6, speed: 10.5, cd: [0.85, 1.35], say: tx('eight.phase:b_regent.1'), attacks: [
        { t: 'vortex', proj: 'lightning', radius: 15, pull: 13, dur: 2.7, dmg: 34 },
        { t: 'charge', speed: 28, dmg: 44, windup: 0.5, dur: 1.0, dashes: 2 },
        { t: 'rain', proj: 'lightning', n: 14, radius: 10, dmg: 36 },
        { t: 'ring', proj: 'lightning', n: 16, dmg: 30, waves: 2 },
      ] },
      { below: 0.25, speed: 12.2, cd: [0.55, 0.95], say: tx('eight.phase:b_regent.2'), attacks: [
        { t: 'charge', speed: 32, dmg: 48, windup: 0.44, dur: 0.9, dashes: 3 },
        { t: 'vortex', proj: 'lightning', radius: 16, pull: 15, dur: 2.8, dmg: 38 },
        { t: 'spiral', proj: 'lightning', arms: 4, dur: 2.8, dmg: 32, spin: 2.4, counter: true },
        { t: 'rain', proj: 'lightning', n: 18, radius: 11, dmg: 38 },
      ] },
    ] }),
  boss('b_luminarch', 'Ratan', 5400, 50, 22, 1.7, 5.6, 2800, luminarch, [['prism_heart', 1, 6, 9], ['trophy_luminarch', 1, 1, 1], ['prism_core', 0.33, 1, 1], ['aether_bar', 1, 6, 12], ['greater_salve', 1, 4, 6]], {
    n: 6, move: 'hover', cast: 2.8, spin: [0.5, 2.5], title: '', intro: tx('eight.intro:b_luminarch'), phases: [
      { below: 1, speed: 5.0, cd: [1.1, 1.75], attacks: [
        { t: 'beam', proj: 'prismray', dmg: 40, windup: 0.8, dur: 1.7, beams: 1 },
        { t: 'lanceWall', proj: 'prismray', n: 7, dmg: 36, waves: 1 },
        { t: 'volley', proj: 'prismray', n: 5, spread: 0.45, dmg: 36, bursts: 3, gap: 0.22 },
        { t: 'teleport' },
      ] },
      { below: 0.6, speed: 6.2, cd: [0.8, 1.3], say: tx('eight.phase:b_luminarch.1'), attacks: [
        { t: 'beam', proj: 'prismray', dmg: 44, windup: 0.65, dur: 2.1, beams: 2 },
        { t: 'crossGrid', proj: 'prismray', spacing: 4.0, dmg: 38, waves: 2 },
        { t: 'lanceWall', proj: 'prismray', n: 9, dmg: 38, waves: 2 },
        { t: 'teleport', ringAfter: ['prismray', 12] },
      ] },
      { below: 0.25, speed: 7.4, cd: [0.55, 0.9], say: tx('eight.phase:b_luminarch.2'), enter: { t: 'summon', mob: 'shardling', n: 2 },
        attacks: [
          { t: 'beam', proj: 'prismray', dmg: 48, windup: 0.55, dur: 2.3, beams: 4 },
          { t: 'lanceWall', proj: 'prismray', n: 11, dmg: 40, waves: 2 },
          { t: 'crossGrid', proj: 'prismray', spacing: 3.6, dmg: 40, waves: 2 },
          { t: 'spiral', proj: 'prismray', arms: 5, dur: 2.8, dmg: 36, spin: -2.4, counter: true },
          { t: 'teleport', ringAfter: ['prismray', 16] },
        ] },
    ] }),
  boss('b_hart', 'Kuranga', 7200, 60, 26, 1.25, 3.9, 4000, hart, [['eclipse_ember', 1, 6, 9], ['trophy_hart', 1, 1, 1], ['eclipse_shard', 0.33, 1, 1], ['prism_bar', 1, 6, 12], ['moon_sliver', 1, 4, 8]], {
    n: 7, move: 'walk', gallop: true, cast: 4.3, head: [2.4, 2.2, 4.7, 0.9], title: '', intro: tx('eight.intro:b_hart'), phases: [
      { below: 1, speed: 7.8, cd: [1.05, 1.65], attacks: [
        { t: 'charge', speed: 26, dmg: 58, windup: 0.55, dur: 1.0 },
        { t: 'slam', radius: 7, dmg: 50, windup: 0.58, ring: ['moonblade', 14], leap: true },
        { t: 'volley', proj: 'moonblade', n: 5, spread: 0.5, dmg: 44, bursts: 2, gap: 0.24 },
      ] },
      { below: 0.6, speed: 9.5, cd: [0.8, 1.25], say: tx('eight.phase:b_hart.1'), enter: { t: 'charge', speed: 30, dmg: 62, windup: 0.45, dur: 0.9, dashes: 2 },
        attacks: [
          { t: 'voidRifts', proj: 'moonblade', count: 3, dmg: 48 },
          { t: 'teleport' },
          { t: 'charge', speed: 30, dmg: 62, windup: 0.44, dur: 0.9, dashes: 2 },
          { t: 'slam', radius: 8, dmg: 52, windup: 0.52, ring: ['moonblade', 14], waves: 2, leap: true },
          { t: 'rain', proj: 'moonblade', n: 14, radius: 9.5, dmg: 48 },
        ] },
      { below: 0.25, speed: 11.2, cd: [0.5, 0.9], say: tx('eight.phase:b_hart.2'), attacks: [
        { t: 'charge', speed: 34, dmg: 66, windup: 0.38, dur: 0.85, dashes: 3 },
        { t: 'voidRifts', proj: 'moonblade', count: 4, dmg: 52 },
        { t: 'teleport' },
        { t: 'slam', radius: 9, dmg: 56, windup: 0.5, ring: ['moonblade', 18], waves: 2, leap: true },
        { t: 'spiral', proj: 'moonblade', arms: 5, dur: 2.8, dmg: 44, spin: 2.6, counter: true },
      ] },
    ] }),
  boss('b_sovereign', 'Nihān', 11000, 72, 30, 1.9, 6.8, 8000, sovereign, [['cairn_heart', 1, 1, 1], ['trophy_sovereign', 1, 1, 1], ['sovereign_light', 1, 1, 1], ['cairn_edge', 0.5, 1, 1], ['cairn_bow', 0.5, 1, 1], ['cairn_staff', 0.5, 1, 1], ['cairn_totem', 0.5, 1, 1], ['eclipse_bar', 1, 8, 14]], {
    n: 8, move: 'hover', cast: 4.25, spin: [0.9, 1.4], title: '', intro: tx('eight.intro:b_sovereign'), phases: [
      { below: 1, speed: 4.8, cd: [1.1, 1.65], attacks: [
        { t: 'judgementPillars', proj: 'cairnstar', count: 3, dmg: 58 },
        { t: 'slam', radius: 8, dmg: 64, windup: 0.72, ring: ['cairnstar', 14], waves: 2, leap: true },
        { t: 'volley', proj: 'cairnstar', n: 5, spread: 0.5, dmg: 54, bursts: 3, gap: 0.24 },
      ] },
      { below: 0.66, speed: 6.0, cd: [0.8, 1.25], say: tx('eight.phase:b_sovereign.1'), attacks: [
        { t: 'beam', proj: 'cairnstar', dmg: 60, windup: 0.65, dur: 2.1, beams: 2 },
        { t: 'solarOrbital', proj: 'cairnstar', count: 3, dmg: 56 },
        { t: 'judgementPillars', proj: 'cairnstar', count: 4, dmg: 62 },
        { t: 'slam', radius: 8.5, dmg: 66, windup: 0.64, ring: ['cairnstar', 16], waves: 2, leap: true },
        { t: 'teleport', ringAfter: ['cairnstar', 14] },
      ] },
      { below: 0.33, speed: 7.5, cd: [0.5, 0.9], say: tx('eight.phase:b_sovereign.2'), enter: { t: 'summon', mob: 'moonspawn', n: 2 },
        attacks: [
          { t: 'beam', proj: 'cairnstar', dmg: 66, windup: 0.52, dur: 2.4, beams: 4 },
          { t: 'judgementPillars', proj: 'cairnstar', count: 5, dmg: 66 },
          { t: 'solarOrbital', proj: 'cairnstar', count: 4, dmg: 60 },
          { t: 'charge', speed: 26, dmg: 76, windup: 0.48, dur: 1.0, dashes: 2 },
          { t: 'slam', radius: 9, dmg: 68, windup: 0.6, ring: ['cairnstar', 16], waves: 2, leap: true, floorBurn: 4.2 },
          { t: 'teleport', ringAfter: ['cairnstar', 16] },
        ] },
    ] }),
);

// the old things the eight carry (docs/rpg/DESIGN.md 4.2), at 0.10 for each player paid
for (const [k, it] of [['b_maw', 'hunter_harness'], ['b_warden', 'hunter_harness'], ['b_sporemother', 'hunter_harness'], ['b_regent', 'long_pike'], ['b_luminarch', 'long_pike'], ['b_hart', 'long_pike']] as const) M.find((m) => m.key === k)!.drops.push([it, 0.1, 1, 1]);
// the nine older animals (docs/rpg/DESIGN.md 8.2, 8.3): each an older one of its kind, its kind's model grown by `scale`
const CD: [number, number] = [2.5, 4];
const elder = (key: string, name: string, kind: string, hp: number, dmg: number, def: number, speed: number, k: number, xp: number, coins: [number, number], drops: Drop[], spec: ElderSpec): MobDef => {
  const b = M.find((m) => m.key === kind)!;
  return { key, name, hp, dmg, def, speed, xp, coins, hw: b.hw * Math.min(k, 2), h: b.h * k, ai: b.ai === 'hopper' ? 'melee' : b.ai, hostile: true, aggro: Math.max(24, b.aggro ?? 16), knockRes: 0.9,
    voice: (b.voice ?? 1) * 0.6, parts: buildElderModel(key, b.parts, k), drops, elder: spec };
};
M.push(
  elder('elder_shade', 'Mahatam', 'gloomshade', 1700, 16, 2, 2.8, 1.6, 160, [40, 70], [['shade_essence', 1, 3, 5], ['bone', 1, 3, 6]],
    { kind: 'gloomshade', sites: ['ruinNest'], sort: 1, hours: 'night', attacks: [{ t: 'charge', speed: 9, dmg: 16, windup: 0.8, dur: 0.8 }], cd: CD, adds: { mob: 'gloomshade', n: 3, at: [0.66, 0.33] }, remains: 'elder_shade_remains', target: 'coins' }),
  elder('elder_lurker', 'Mahakaddam', 'bog_lurker', 3300, 20, 4, 1.6, 1.7, 220, [50, 80], [['fiber', 1, 4, 8], ['bone', 1, 3, 6], ['bog_pearl', 1, 1, 3]],
    { kind: 'bog_lurker', sites: ['swampMud', 'mudStore'], sort: 1, hours: 'any', attacks: [{ t: 'rise', radius: 4, dmg: 28, windup: 0.6 }, { t: 'slam', radius: 4, dmg: 24, windup: 1 }], cd: CD, remains: 'elder_lurker_remains', target: 'striker' }),
  elder('elder_gnawer', 'Store Silahādak', 'stonegnawer', 850, 18, 20, 1.8, 1.8, 240, [50, 90], [['chitin', 1, 4, 8], ['coal', 1, 4, 8], ['lumenite', 1, 1, 2]],
    { kind: 'stonegnawer', sites: ['storeRoom'], sort: 1, hours: 'any', attacks: [{ t: 'charge', speed: 10, dmg: 18, windup: 0.8, dur: 0.8 }, { t: 'burrow', dmg: 23.4, ring: ['sandball', 6] }], cd: CD,
      adds: { mob: 'stonegnawer', n: 2, at: [0.75, 0.5, 0.25] }, remains: 'elder_gnawer_remains', target: 'striker' }),
  elder('elder_knight', 'Vault Asikavak', 'mycelid_knight', 3450, 34, 14, 2.3, 1.3, 420, [80, 140], [['spore_sac', 1, 3, 6], ['umbrite_ore', 1, 4, 8], ['bone', 1, 2, 4]],
    { kind: 'mycelid_knight', sites: ['vault'], sort: 1, hours: 'any', attacks: [{ t: 'slam', radius: 3.5, dmg: 34, windup: 0.7 }, { t: 'charge', speed: 10, dmg: 34, windup: 0.8, dur: 0.8 }], cd: CD,
      adds: { mob: 'sporeling', n: 2, at: [0.5] }, remains: 'elder_knight_remains', target: 'striker' }),
  elder('elder_stalker', 'Mahavak', 'frost_stalker', 3400, 22, 3, 4.2, 1.5, 200, [40, 70], [['hide', 1, 4, 8], ['frost_fang', 1, 2, 4]],
    { kind: 'frost_stalker', sites: ['columnTop'], sort: 1, hours: 'any', attacks: [{ t: 'charge', speed: 14, dmg: 22, windup: 0.5, dur: 0.8 }], cd: CD, adds: { mob: 'frost_stalker', n: 2, stay: true }, remains: 'elder_stalker_remains', target: 'striker' }),
  elder('elder_thorn', 'Mahakantak', 'thornling', 4150, 18, 2, 1.8, 2.2, 260, [50, 90], [['thorn', 1, 6, 10], ['fiber', 1, 4, 8]],
    { kind: 'thornling', sites: ['oldStand'], sort: 2, need: 'boss:1', hours: 'rootedDay', attacks: [{ t: 'volley', proj: 'rootspike', n: 5, spread: 0.5, dmg: 14.4 }, { t: 'slam', radius: 3, dmg: 18, windup: 1 }], cd: CD,
      adds: { mob: 'sproutling', n: 3, stay: true }, remains: 'elder_thorn_remains', target: 'striker' }),
  elder('elder_bat', 'Mahajat', 'crag_bat', 4550, 24, 2, 4.6, 2.5, 340, [70, 110], [['feather', 1, 6, 10], ['hide', 1, 4, 6]],
    { kind: 'crag_bat', sites: ['roost'], sort: 2, need: 'boss:5', hours: 'any', attacks: [{ t: 'charge', speed: 12, dmg: 24, windup: 0.8, dur: 0.8 }], cd: CD, adds: { mob: 'crag_bat', n: 3, at: [0.66, 0.33], roost: 4 }, remains: 'elder_bat_remains', target: 'striker' }),
  elder('elder_ray', 'Rim Vihanga', 'rift_ray', 3300, 44, 12, 5.2, 3, 900, [160, 260], [['rift_scale', 1, 6, 10]],
    { kind: 'rift_ray', sites: ['raySpot'], sort: 2, need: 'boss:5', hours: 'any', attacks: [{ t: 'charge', speed: 12, dmg: 44, windup: 0.8, dur: 0.8 }, { t: 'rain', proj: 'lightning', n: 8, radius: 6, dmg: 30.8 }], cd: CD, remains: 'elder_ray_remains', target: 'striker', air: true }),
  elder('elder_shard', 'Spire Sakal', 'shardling', 4350, 50, 24, 2, 2.4, 1300, [220, 360], [['shard', 1, 6, 10], ['prismite_ore', 1, 3, 6]],
    { kind: 'shardling', sites: ['stump'], sort: 2, need: 'boss:6', hours: 'any', attacks: [{ t: 'slam', radius: 5, dmg: 60, windup: 1, ring: ['aetherbolt', 8] }], cd: CD, adds: { mob: 'shardling', n: 2, at: [0.5] }, remains: 'elder_shard_remains', target: 'striker' }),
);
export const MOBS = new Map<string, MobDef>(M.map((m) => [m.key, m]));
export const MOB_LIST = M;
export const BOSSES = M.filter((m) => m.boss && !m.boss.optional).sort((a, b) => a.boss!.n - b.boss!.n);
export const mob = (key: string): MobDef => { const d = MOBS.get(key); if (!d) throw new Error('unknown mob: ' + key); return d; };

// optional side-bosses & endgame superbosses: separate from the eight story great feeders
const sideBoss = (key: string, name: string, hp: number, dmg: number, def: number, hw: number, h: number, xp: number, parts: Part[], drops: Drop[], spec: Omit<BossSpec, 'optional' | 'intro'>): MobDef =>
  ({ key, name, hp, dmg, def, speed: spec.phases[0].speed, xp, coins: [hp / 12, hp / 8], hw, h, ai: 'boss', hostile: true, parts, drops, aggro: 90, knockRes: 1, boss: { ...spec, optional: true, intro: '' }, voice: 0.25, glow: true });
const SIDE: MobDef[] = [
  sideBoss('b_harrier', 'Vāyuha', 2800, 36, 15, 1.5, 3.0, 1100, harrier, [['harrier_pinion', 1, 1, 2], ['scorched_core', 1, 4, 6], ['gold_bar', 1, 6, 10], ['feather', 1, 8, 14], ['greater_salve', 1, 2, 4]], {
    n: 9, move: 'fly', cast: 2.5, title: '', phases: [
      { below: 1, speed: 10.5, cd: [0.95, 1.45], attacks: [
        { t: 'vortex', proj: 'sandball', radius: 14, pull: 12, dur: 2.8, dmg: 26 },
        { t: 'charge', speed: 28, dmg: 34, windup: 0.52, dur: 1.0, dashes: 2 },
        { t: 'volley', proj: 'sandball', n: 7, spread: 0.65, dmg: 26, bursts: 2, gap: 0.25 },
      ] },
      { below: 0.6, speed: 12.5, cd: [0.65, 1.05], enter: { t: 'vortex', proj: 'sandball', radius: 16, pull: 15, dur: 3.1, dmg: 30 }, attacks: [
        { t: 'vortex', proj: 'sandball', radius: 16, pull: 15, dur: 3.1, dmg: 30 },
        { t: 'charge', speed: 33, dmg: 38, windup: 0.44, dur: 0.92, dashes: 3 },
        { t: 'volley', proj: 'lightning', n: 7, spread: 0.72, dmg: 28, bursts: 3, gap: 0.22 },
      ] },
      { below: 0.28, speed: 14.2, cd: [0.42, 0.75], enter: { t: 'vortex', proj: 'lightning', radius: 18, pull: 18, dur: 3.4, dmg: 34 }, attacks: [
        { t: 'vortex', proj: 'lightning', radius: 18, pull: 18, dur: 3.4, dmg: 34 },
        { t: 'charge', speed: 38, dmg: 42, windup: 0.36, dur: 0.85, dashes: 4 },
        { t: 'volley', proj: 'lightning', n: 9, spread: 0.82, dmg: 30, bursts: 3, gap: 0.2 },
      ] },
    ] }),
  sideBoss('b_seraph', 'Marīci', 6800, 52, 22, 1.6, 5.6, 3600, seraph, [['seraph_vane', 1, 1, 2], ['seraph_prismbow', 1, 1, 1], ['prism_heart', 1, 4, 6], ['aether_bar', 1, 8, 12], ['feather', 1, 10, 16], ['greater_salve', 1, 3, 5]], {
    n: 10, move: 'hover', cast: 3.2, spin: [0.8, 2.2], title: '', phases: [
      { below: 1, speed: 6.4, cd: [0.85, 1.35], attacks: [
        { t: 'lanceWall', proj: 'prismray', n: 8, dmg: 42, waves: 1 },
        { t: 'crossGrid', proj: 'prismray', spacing: 4.2, dmg: 44, waves: 1 },
        { t: 'teleport', ringAfter: ['prismray', 12] },
      ] },
      { below: 0.6, speed: 7.8, cd: [0.58, 0.95], enter: { t: 'lanceWall', proj: 'prismray', n: 10, dmg: 46, waves: 2 }, attacks: [
        { t: 'lanceWall', proj: 'prismray', n: 10, dmg: 46, waves: 2 },
        { t: 'crossGrid', proj: 'prismray', spacing: 3.8, dmg: 48, waves: 2 },
        { t: 'teleport', ringAfter: ['prismray', 16] },
      ] },
      { below: 0.28, speed: 9.4, cd: [0.38, 0.68], enter: { t: 'crossGrid', proj: 'prismray', spacing: 3.4, dmg: 52, waves: 3 }, attacks: [
        { t: 'lanceWall', proj: 'prismray', n: 14, dmg: 50, waves: 2 },
        { t: 'crossGrid', proj: 'prismray', spacing: 3.4, dmg: 52, waves: 3 },
        { t: 'teleport', ringAfter: ['prismray', 18] },
        { t: 'spiral', proj: 'prismray', arms: 6, dur: 2.9, dmg: 42, spin: -2.4, counter: true },
      ] },
    ] }),
  sideBoss('b_abyssal', 'Kālarātri', 18500, 86, 36, 2.0, 6.4, 14000, abyssal, [['abyssal_heart', 1, 1, 2], ['abyssal_twinblades', 1, 1, 1], ['eclipse_ember', 1, 8, 12], ['eclipse_bar', 1, 8, 14], ['moon_sliver', 1, 6, 10], ['greater_salve', 1, 4, 6]], {
    n: 11, move: 'hover', cast: 3.6, spin: [1.0, 2.0], title: '', phases: [
      { below: 1, speed: 6.8, cd: [0.8, 1.25], attacks: [
        { t: 'gravityWell', proj: 'moonblade', radius: 16, pull: 16, dmg: 80 },
        { t: 'voidRifts', proj: 'moonblade', count: 3, dmg: 74 },
        { t: 'slam', radius: 9, dmg: 78, windup: 0.62, leap: true, waves: 2, floorBurn: 5.0, ring: ['moonblade', 16] },
        { t: 'charge', speed: 31, dmg: 80, windup: 0.48, dur: 0.95, dashes: 2 },
      ] },
      { below: 0.65, speed: 8.2, cd: [0.55, 0.92], enter: { t: 'gravityWell', proj: 'moonblade', radius: 19, pull: 20, dmg: 88 }, attacks: [
        { t: 'gravityWell', proj: 'moonblade', radius: 19, pull: 20, dmg: 88 },
        { t: 'voidRifts', proj: 'moonblade', count: 4, dmg: 80 },
        { t: 'slam', radius: 9.5, dmg: 84, windup: 0.56, leap: true, waves: 2, floorBurn: 5.8, ring: ['moonblade', 20] },
        { t: 'charge', speed: 35, dmg: 86, windup: 0.4, dur: 0.9, dashes: 3 },
      ] },
      { below: 0.30, speed: 9.8, cd: [0.36, 0.65], enter: { t: 'voidRifts', proj: 'moonblade', count: 5, dmg: 88 }, attacks: [
        { t: 'gravityWell', proj: 'moonblade', radius: 22, pull: 24, dmg: 96 },
        { t: 'voidRifts', proj: 'moonblade', count: 5, dmg: 88 },
        { t: 'slam', radius: 10.5, dmg: 92, windup: 0.5, leap: true, waves: 2, floorBurn: 6.5, ring: ['moonblade', 24] },
        { t: 'charge', speed: 39, dmg: 92, windup: 0.34, dur: 0.85, dashes: 3 },
      ] },
    ] }),
  sideBoss('b_arbiter', 'Sūryānt', 28000, 100, 40, 2.2, 7.8, 24000, arbiter, [['solar_pinion', 1, 1, 2], ['arbiter_greatsword', 1, 1, 1], ['cairn_heart', 1, 2, 3], ['eclipse_bar', 1, 12, 18], ['prism_bar', 1, 8, 14], ['greater_salve', 1, 5, 8]], {
    n: 12, move: 'hover', cast: 4.5, spin: [1.1, 2.4], title: '', phases: [
      { below: 1, speed: 6.5, cd: [0.75, 1.2], attacks: [
        { t: 'judgementPillars', proj: 'cairnstar', count: 4, dmg: 86 },
        { t: 'solarOrbital', proj: 'cairnstar', count: 3, dmg: 84 },
        { t: 'beam', proj: 'cairnstar', dmg: 84, windup: 0.62, dur: 2.2, beams: 4 },
        { t: 'slam', radius: 10, dmg: 92, windup: 0.62, leap: true, waves: 2, floorBurn: 5.0, ring: ['cairnstar', 18] },
      ] },
      { below: 0.66, speed: 8.0, cd: [0.52, 0.88], enter: { t: 'judgementPillars', proj: 'cairnstar', count: 5, dmg: 94 }, attacks: [
        { t: 'judgementPillars', proj: 'cairnstar', count: 5, dmg: 94 },
        { t: 'solarOrbital', proj: 'cairnstar', count: 4, dmg: 92 },
        { t: 'beam', proj: 'cairnstar', dmg: 90, windup: 0.54, dur: 2.5, beams: 4 },
        { t: 'slam', radius: 10.5, dmg: 96, windup: 0.56, leap: true, waves: 2, floorBurn: 6.0, ring: ['cairnstar', 22] },
        { t: 'charge', speed: 32, dmg: 96, windup: 0.44, dur: 0.92, dashes: 2 },
      ] },
      { below: 0.33, speed: 9.6, cd: [0.34, 0.62], enter: { t: 'solarOrbital', proj: 'cairnstar', count: 4, dmg: 100 }, attacks: [
        { t: 'judgementPillars', proj: 'cairnstar', count: 6, dmg: 102 },
        { t: 'solarOrbital', proj: 'cairnstar', count: 4, dmg: 100 },
        { t: 'beam', proj: 'cairnstar', dmg: 96, windup: 0.46, dur: 2.9, beams: 6 },
        { t: 'slam', radius: 11.5, dmg: 104, windup: 0.5, leap: true, waves: 2, floorBurn: 7.0, ring: ['cairnstar', 26] },
        { t: 'charge', speed: 38, dmg: 104, windup: 0.35, dur: 0.86, dashes: 3 },
      ] },
    ] }),
];
for (const sb of SIDE) { M.push(sb); MOBS.set(sb.key, sb); }
export const SIDE_BOSSES = M.filter((m) => m.boss?.optional).sort((a, b) => a.boss!.n - b.boss!.n);
export const ALL_BOSSES = M.filter((m) => m.boss).sort((a, b) => a.boss!.n - b.boss!.n);

// ---- projectiles ------------------------------------------------------------------------------
export interface ProjDef { color: number; size: number; speed: number; gravity: number; life: number; glow: number; trail?: number; pierce?: boolean }
export const PROJECTILES: Record<string, ProjDef> = {
  arrow: { color: 0xd8d0c0, size: 0.14, speed: 34, gravity: 14, life: 4, glow: 0 },
  ember: { color: 0xff8a2a, size: 0.22, speed: 13, gravity: 0, life: 4, glow: 1, trail: 0xffe06a },
  rustbolt: { color: 0xb8623a, size: 0.18, speed: 18, gravity: 2, life: 4, glow: 0.4 },
  mothdust: { color: 0xc8a0ff, size: 0.2, speed: 14, gravity: 0, life: 4, glow: 1, trail: 0xf0e0ff },
  aetherbolt: { color: 0x6fc0f0, size: 0.22, speed: 18, gravity: 0, life: 4, glow: 1, trail: 0xf4f8ff },
  hex: { color: 0xd86af6, size: 0.22, speed: 14, gravity: 0, life: 4, glow: 1, trail: 0x6a2a8a },
  rootspike: { color: 0x6ae05a, size: 0.3, speed: 15, gravity: 0, life: 4, glow: 0.7, trail: 0x4f9e33 },
  sandball: { color: 0xe4d39a, size: 0.34, speed: 16, gravity: 3, life: 5, glow: 0.3, trail: 0xcfae62 },
  wardenorb: { color: 0x6ab8f6, size: 0.3, speed: 15, gravity: 0, life: 6, glow: 1, trail: 0xd0e6ff },
  sporebomb: { color: 0x4ae6b8, size: 0.34, speed: 13, gravity: 0, life: 6, glow: 1, trail: 0x6a3f9a },
  lightning: { color: 0xfff0a0, size: 0.28, speed: 24, gravity: 0, life: 4, glow: 1, trail: 0x9ab6ff },
  prismray: { color: 0xf4f0ff, size: 0.28, speed: 23, gravity: 0, life: 5, glow: 1, trail: 0xf6a0f0 },
  moonblade: { color: 0xfff0d0, size: 0.32, speed: 21, gravity: 0, life: 5, glow: 1, trail: 0xd86af6 },
  cairnstar: { color: 0xffd27a, size: 0.34, speed: 20, gravity: 0, life: 6, glow: 1, trail: 0xffffff },
  // the Wire Net (docs/rpg/DESIGN.md 4.3)
  net: { color: 0xb8c8d8, size: 0.4, speed: 18, gravity: 8, life: 3, glow: 0 },
};
const BOLT = [0, 0, 0xfff0a0, 0x4fe6e0, 0xff7a2a, 0x9a5af0, 0x2ad6b0, 0x4fb6f6, 0xf6a0f0, 0xc06af6, 0xffd27a];
for (let i = 2; i <= 10; i++) PROJECTILES['bolt' + i] = { color: BOLT[i], size: 0.2 + i * 0.012, speed: 26, gravity: 0, life: 2.5, glow: 1, trail: 0xffffff, pierce: i >= 7 };
