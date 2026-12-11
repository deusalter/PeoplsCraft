// Sculpted 3D Boss Trophy Pedestals & Sanctuary Trophies catalog.
// Covers all 13 major PeoplsCraft bosses: The Eight Story Bosses (from src/data/mobs.ts)
// and the 5 Endgame Domain Bosses. Aura stats use strictly machine-keyed numeric data.

export type TrophyTier = 1 | 2 | 3 | 4 | 5 | 6;

export type TrophyCategory = 'story' | 'domain';

export type TrophyArchetype =
  | 'antler_crown'
  | 'serpent_fang'
  | 'obsidian_blade'
  | 'tempest_halberd'
  | 'frost_spire'
  | 'solar_halo'
  | 'shattered_night_crown'
  | 'iron_horn'
  | 'bone_crest'
  | 'tidal_trident'
  | 'prism_shard'
  | 'mire_skull'
  | 'ember_mask';

export type TrophyAuraStatKey =
  | 'max_hp'
  | 'armor'
  | 'crit_chance'
  | 'resonance_gain'
  | 'glide_speed'
  | 'melee_damage'
  | 'ranged_damage'
  | 'spell_damage'
  | 'stamina_regen'
  | 'move_speed'
  | 'posture_break'
  | 'life_leech'
  | 'all_damage';

export interface TrophyAuraStat {
  readonly stat: TrophyAuraStatKey;
  readonly value: number;
  readonly unit: 'flat' | 'pct';
}

export interface BossTrophyDef {
  readonly id: string;
  readonly mobKey: string;
  readonly aliases?: readonly string[];
  readonly title: string;
  readonly titleKey: string;
  readonly category: TrophyCategory;
  readonly order: number;
  readonly tier: TrophyTier;
  readonly archetype: TrophyArchetype;
  readonly accentHex: number;
  readonly coreHex: number;
  readonly auraStat: TrophyAuraStat;
}

export const TROPHY_ARCHETYPES: readonly TrophyArchetype[] = [
  'iron_horn',
  'serpent_fang',
  'bone_crest',
  'mire_skull',
  'tidal_trident',
  'prism_shard',
  'antler_crown',
  'ember_mask',
  'obsidian_blade',
  'tempest_halberd',
  'frost_spire',
  'solar_halo',
  'shattered_night_crown',
] as const;

export const BOSS_TROPHIES: readonly BossTrophyDef[] = [
  // ---- The Eight Story Bosses (src/data/mobs.ts) ----
  {
    id: 'trophy_colossus',
    mobKey: 'b_colossus',
    title: 'Vanahar',
    titleKey: 'trophy.title:b_colossus',
    category: 'story',
    order: 1,
    tier: 1,
    archetype: 'iron_horn',
    accentHex: 0x7fd66b,
    coreHex: 0x3b8c3c,
    auraStat: { stat: 'max_hp', value: 12, unit: 'flat' },
  },
  {
    id: 'trophy_maw',
    mobKey: 'b_maw',
    title: 'Maruhar',
    titleKey: 'trophy.title:b_maw',
    category: 'story',
    order: 2,
    tier: 1,
    archetype: 'serpent_fang',
    accentHex: 0xffa13c,
    coreHex: 0xe64818,
    auraStat: { stat: 'melee_damage', value: 4, unit: 'pct' },
  },
  {
    id: 'trophy_warden',
    mobKey: 'b_warden',
    title: 'Kankāl',
    titleKey: 'trophy.title:b_warden',
    category: 'story',
    order: 3,
    tier: 2,
    archetype: 'bone_crest',
    accentHex: 0x5aa9ff,
    coreHex: 0xd8b44a,
    auraStat: { stat: 'armor', value: 5, unit: 'flat' },
  },
  {
    id: 'trophy_sporemother',
    mobKey: 'b_sporemother',
    title: 'Guhamāt',
    titleKey: 'trophy.title:b_sporemother',
    category: 'story',
    order: 4,
    tier: 2,
    archetype: 'mire_skull',
    accentHex: 0x72f2c8,
    coreHex: 0xb86cff,
    auraStat: { stat: 'stamina_regen', value: 6, unit: 'pct' },
  },
  {
    id: 'trophy_regent',
    mobKey: 'b_regent',
    title: 'Jīmūt',
    titleKey: 'trophy.title:b_regent',
    category: 'story',
    order: 5,
    tier: 3,
    archetype: 'tidal_trident',
    accentHex: 0x74c8ff,
    coreHex: 0xfff0a0,
    auraStat: { stat: 'glide_speed', value: 5, unit: 'pct' },
  },
  {
    id: 'trophy_luminarch',
    mobKey: 'b_luminarch',
    title: 'Ratan',
    titleKey: 'trophy.title:b_luminarch',
    category: 'story',
    order: 6,
    tier: 3,
    archetype: 'prism_shard',
    accentHex: 0xf06ce4,
    coreHex: 0x5cc8ff,
    auraStat: { stat: 'spell_damage', value: 5, unit: 'pct' },
  },
  {
    id: 'trophy_hart',
    mobKey: 'b_hart',
    title: 'Kuranga',
    titleKey: 'trophy.title:b_hart',
    category: 'story',
    order: 7,
    tier: 4,
    archetype: 'antler_crown',
    accentHex: 0xc86aff,
    coreHex: 0xffe8c8,
    auraStat: { stat: 'move_speed', value: 5, unit: 'pct' },
  },
  {
    id: 'trophy_sovereign',
    mobKey: 'b_sovereign',
    title: 'Nihān',
    titleKey: 'trophy.title:b_sovereign',
    category: 'story',
    order: 8,
    tier: 4,
    archetype: 'ember_mask',
    accentHex: 0xffd86b,
    coreHex: 0xff8a38,
    auraStat: { stat: 'resonance_gain', value: 6, unit: 'pct' },
  },

  // ---- The 5 Endgame Domain Bosses ----
  {
    id: 'trophy_eclipse',
    mobKey: 'b_eclipse',
    aliases: ['b_moonsword'],
    title: 'Veiled Eclipse',
    titleKey: 'trophy.title:b_eclipse',
    category: 'domain',
    order: 9,
    tier: 5,
    archetype: 'obsidian_blade',
    accentHex: 0xd83a7c,
    coreHex: 0xffb848,
    auraStat: { stat: 'crit_chance', value: 4, unit: 'pct' },
  },
  {
    id: 'trophy_tempest',
    mobKey: 'b_tempest',
    title: 'Vajra-Jīmūt',
    titleKey: 'trophy.title:b_tempest',
    category: 'domain',
    order: 10,
    tier: 5,
    archetype: 'tempest_halberd',
    accentHex: 0x5ce0ff,
    coreHex: 0xc4f4ff,
    auraStat: { stat: 'ranged_damage', value: 6, unit: 'pct' },
  },
  {
    id: 'trophy_glacies',
    mobKey: 'b_glacies',
    title: 'Glacies Frost-Crown',
    titleKey: 'trophy.title:b_glacies',
    category: 'domain',
    order: 11,
    tier: 5,
    archetype: 'frost_spire',
    accentHex: 0x7eeeff,
    coreHex: 0x5898ff,
    auraStat: { stat: 'posture_break', value: 8, unit: 'pct' },
  },
  {
    id: 'trophy_ignis',
    mobKey: 'b_ignis',
    title: 'Ignis Solar-Forge',
    titleKey: 'trophy.title:b_ignis',
    category: 'domain',
    order: 12,
    tier: 6,
    archetype: 'solar_halo',
    accentHex: 0xff9830,
    coreHex: 0xffe478,
    auraStat: { stat: 'life_leech', value: 3, unit: 'pct' },
  },
  {
    id: 'trophy_void',
    mobKey: 'b_void',
    aliases: ['b_void_sovereign', 'void_sovereign'],
    title: 'Kāla-Nāsa',
    titleKey: 'trophy.title:b_void',
    category: 'domain',
    order: 13,
    tier: 6,
    archetype: 'shattered_night_crown',
    accentHex: 0x9c7eff,
    coreHex: 0x9ce2ff,
    auraStat: { stat: 'all_damage', value: 6, unit: 'pct' },
  },
] as const;

export const STORY_BOSS_TROPHIES: readonly BossTrophyDef[] = BOSS_TROPHIES.filter(
  (t) => t.category === 'story',
);

export const DOMAIN_BOSS_TROPHIES: readonly BossTrophyDef[] = BOSS_TROPHIES.filter(
  (t) => t.category === 'domain',
);

export const BOSS_TROPHY_BY_ID: ReadonlyMap<string, BossTrophyDef> = new Map(
  BOSS_TROPHIES.map((t) => [t.id, t]),
);

export const BOSS_TROPHY_BY_MOB: ReadonlyMap<string, BossTrophyDef> = new Map(
  BOSS_TROPHIES.map((t) => [t.mobKey, t]),
);

const BOSS_TROPHY_ALIAS_MAP: ReadonlyMap<string, BossTrophyDef> = (() => {
  const m = new Map<string, BossTrophyDef>();
  for (const t of BOSS_TROPHIES) {
    m.set(t.id, t);
    m.set(t.mobKey, t);
    if (t.aliases) {
      for (const a of t.aliases) m.set(a, t);
    }
  }
  return m;
})();

/** Resolve a trophy definition by canonical trophy id, canonical mobKey, or boss encounter alias. */
export function resolveBossTrophy(idOrMobKey: string): BossTrophyDef | undefined {
  return BOSS_TROPHY_ALIAS_MAP.get(idOrMobKey);
}
