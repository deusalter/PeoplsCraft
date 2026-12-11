// Curated repeatable Town Bounty Board catalog: 16 tiered bounties across all 4 regions
// (Overworld, Sand Country, The Hollow, Sky Islands) spanning Tiers 1..5.
// Pure machine-keyed data with zero prose strings (player-facing copy lives in text JSONs).

export type BountyRegion = 'overworld' | 'sand' | 'hollow' | 'islands';
export type BountyKind = 'kill' | 'landmark' | 'store';

export interface BountyDef {
  readonly id: string;
  readonly tier: 1 | 2 | 3 | 4 | 5;
  readonly region: BountyRegion;
  readonly kind: BountyKind;
  readonly target: string;
  readonly targets?: readonly string[];
  readonly need: number;
  readonly minRank: 1 | 2 | 3 | 4 | 5;
  readonly reward: {
    readonly coins: number;
    readonly xp: number;
    readonly items?: readonly (readonly [string, number])[];
  };
}

export const BOUNTIES: readonly BountyDef[] = [
  // ---- Overworld (4 bounties: Tiers 1..2) ----
  {
    id: 'ow_woodland_cull',
    tier: 1,
    region: 'overworld',
    kind: 'kill',
    target: 'thornling',
    targets: ['thornling', 'gelcap', 'gloomshade'],
    need: 6,
    minRank: 1,
    reward: { coins: 45, xp: 60, items: [['waystone_charge', 1], ['iron_bar', 3]] },
  },
  {
    id: 'ow_briar_relic',
    tier: 1,
    region: 'overworld',
    kind: 'landmark',
    target: 'briar_shrine',
    targets: ['briar_shrine', 'whispering_barrows'],
    need: 1,
    minRank: 1,
    reward: { coins: 65, xp: 90, items: [['waystone_charge', 2], ['salve', 3]] },
  },
  {
    id: 'ow_marsh_hunt',
    tier: 2,
    region: 'overworld',
    kind: 'kill',
    target: 'bog_lurker',
    targets: ['bog_lurker', 'frost_stalker', 'stonegnawer'],
    need: 5,
    minRank: 1,
    reward: { coins: 75, xp: 100, items: [['waystone_charge', 1], ['lumenite', 2], ['scroll_briar_whip', 1]] },
  },
  {
    id: 'ow_tide_delve',
    tier: 2,
    region: 'overworld',
    kind: 'landmark',
    target: 'tide_temple',
    targets: ['tide_temple', 'frost_watchtower'],
    need: 1,
    minRank: 2,
    reward: { coins: 110, xp: 140, items: [['waystone_charge', 2], ['mana_crystal', 4], ['scroll_glacial_lance', 1]] },
  },

  // ---- Sand Country (4 bounties: Tiers 2..3) ----
  {
    id: 'sand_ember_patrol',
    tier: 2,
    region: 'sand',
    kind: 'kill',
    target: 'cinder_wisp',
    targets: ['cinder_wisp', 'ashen_raider', 'ashen_hexer'],
    need: 6,
    minRank: 1,
    reward: { coins: 95, xp: 130, items: [['waystone_charge', 1], ['cinder_bar', 2]] },
  },
  {
    id: 'sand_obelisk_survey',
    tier: 2,
    region: 'sand',
    kind: 'landmark',
    target: 'sun_obelisk',
    targets: ['sun_obelisk', 'cinder_foundry'],
    need: 1,
    minRank: 2,
    reward: { coins: 130, xp: 180, items: [['waystone_charge', 2], ['gold_bar', 4], ['scroll_volcanic_spire', 1]] },
  },
  {
    id: 'sand_ashen_vanguard',
    tier: 3,
    region: 'sand',
    kind: 'kill',
    target: 'ashen_raider',
    targets: ['ashen_raider', 'ashen_hexer', 'siege_brute', 'rustbound'],
    need: 8,
    minRank: 2,
    reward: { coins: 160, xp: 220, items: [['waystone_charge', 2], ['cinder_bar', 4], ['scroll_quicksand_sink', 1]] },
  },
  {
    id: 'sand_store_raid',
    tier: 3,
    region: 'sand',
    kind: 'store',
    target: 'sand_store',
    targets: ['sand_store', 'quarry_store'],
    need: 1,
    minRank: 2,
    reward: { coins: 185, xp: 250, items: [['waystone_charge', 2], ['lumenite', 4], ['cinder_bar', 3]] },
  },

  // ---- The Hollow (4 bounties: Tiers 3..4) ----
  {
    id: 'hollow_spore_purge',
    tier: 3,
    region: 'hollow',
    kind: 'kill',
    target: 'sporeling',
    targets: ['sporeling', 'umbral_moth', 'glowmaw'],
    need: 8,
    minRank: 2,
    reward: { coins: 190, xp: 280, items: [['waystone_charge', 2], ['umbrite_bar', 3], ['scroll_bog_miasma', 1]] },
  },
  {
    id: 'hollow_deep_stores',
    tier: 3,
    region: 'hollow',
    kind: 'store',
    target: 'mud_store',
    targets: ['mud_store', 'quarry_store', 'sea_store', 'dungeon'],
    need: 1,
    minRank: 3,
    reward: { coins: 230, xp: 340, items: [['waystone_charge', 2], ['umbrite_bar', 4], ['greater_salve', 2]] },
  },
  {
    id: 'hollow_knight_bounty',
    tier: 4,
    region: 'hollow',
    kind: 'kill',
    target: 'mycelid_knight',
    targets: ['mycelid_knight', 'glowmaw'],
    need: 6,
    minRank: 3,
    reward: { coins: 260, xp: 380, items: [['waystone_charge', 3], ['noctrium_bar', 3], ['scroll_spore_nova', 1]] },
  },
  {
    id: 'hollow_cathedral_sweep',
    tier: 4,
    region: 'hollow',
    kind: 'landmark',
    target: 'mycelial_cathedral',
    targets: ['mycelial_cathedral', 'crystal_sanctum'],
    need: 1,
    minRank: 3,
    reward: { coins: 280, xp: 400, items: [['waystone_charge', 3], ['seam_essence', 3], ['scroll_moth_swarm', 1]] },
  },

  // ---- Sky Islands (4 bounties: Tiers 4..5) ----
  {
    id: 'islands_skyrift_cull',
    tier: 4,
    region: 'islands',
    kind: 'kill',
    target: 'rift_ray',
    targets: ['rift_ray', 'aether_wisp', 'shardling'],
    need: 8,
    minRank: 4,
    reward: { coins: 340, xp: 520, items: [['waystone_charge', 3], ['aether_bar', 4], ['scroll_tempest_spear', 1]] },
  },
  {
    id: 'islands_astrolabe_pilgrim',
    tier: 4,
    region: 'islands',
    kind: 'landmark',
    target: 'skyrift_astrolabe',
    targets: ['skyrift_astrolabe', 'tempest_citadel', 'eclipse_monolith'],
    need: 1,
    minRank: 4,
    reward: { coins: 380, xp: 580, items: [['waystone_charge', 3], ['prism_crystal', 4], ['scroll_prism_beam', 1]] },
  },
  {
    id: 'islands_eclipse_watch',
    tier: 5,
    region: 'islands',
    kind: 'kill',
    target: 'shardling',
    targets: ['shardling', 'moonspawn', 'lunar_howler'],
    need: 8,
    minRank: 5,
    reward: { coins: 460, xp: 720, items: [['waystone_charge', 4], ['prism_bar', 4], ['eclipse_bar', 2], ['scroll_sky_breaker', 1]] },
  },
  {
    id: 'islands_air_vault',
    tier: 5,
    region: 'islands',
    kind: 'store',
    target: 'air_store',
    need: 1,
    minRank: 5,
    reward: { coins: 520, xp: 800, items: [['waystone_charge', 4], ['eclipse_bar', 3], ['star_shard', 2], ['scroll_solar_aegis', 1]] },
  },
] as const;

const BY_ID = new Map<string, BountyDef>(BOUNTIES.map((b) => [b.id, b]));

export function bountyOf(id: string): BountyDef | undefined {
  return BY_ID.get(id);
}

export function bountiesForRank(rank: number): readonly BountyDef[] {
  return BOUNTIES.filter((b) => b.minRank <= rank);
}
