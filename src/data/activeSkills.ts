// Discoverable Active Skills taught permanently by lootable Skill Scrolls.
// Castable with KeyB and cycleable with KeyN, independent of the held weapon.
// Pure machine-keyed data (player-facing titles & descriptions live in items.ts and text JSONs).

export type ActiveSkillKey =
  | 'root_snare'
  | 'sand_step'
  | 'spore_nova'
  | 'prism_clone'
  | 'tempest_spear'
  | 'astral_well'
  | 'lunar_rift'
  | 'solar_aegis'
  | 'gale_vault'
  | 'stone_bulwark'
  | 'ember_brand'
  | 'briar_whip'
  | 'frost_ring'
  | 'quicksand_sink'
  | 'tidal_surge'
  | 'bog_miasma'
  | 'iron_meteor'
  | 'shadow_swap'
  | 'gloom_chains'
  | 'moth_swarm'
  | 'prism_beam'
  | 'sky_breaker'
  | 'star_chorus'
  | 'eclipse_domain'
  | 'glacial_lance'
  | 'aurora_shroud'
  | 'volcanic_spire'
  | 'thunder_step'
  | 'gravity_well'
  | 'crimson_blossom'
  | 'jade_tempest'
  | 'mirror_aegis'
  | 'solar_pillar'
  | 'void_rift_cut'
  | 'comet_barrage'
  | 'abyssal_crown';

export interface ActiveSkillDef {
  readonly key: ActiveSkillKey;
  readonly scrollKey: string;
  readonly cd: number;
  readonly mana: number;
  readonly color: number;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
}

export const ACTIVE_SKILLS: readonly ActiveSkillDef[] = [
  /** Woodland Ruins / Vanahar: 7-block ring of thorny root spires that lift, strike, and loosen nearby foes. */
  { key: 'root_snare', scrollKey: 'scroll_root_snare', cd: 8, mana: 12, color: 0x52e078, tier: 1 },
  /** Desert Vaults / Maruhar: 9-block forward grit tunnel through foes with brief evasion and golden exit shockwave. */
  { key: 'sand_step', scrollKey: 'scroll_sand_step', cd: 6, mana: 10, color: 0xf2c056, tier: 2 },
  /** Hollow Vaults / Guhamat: 8.5-block glowing spore dome that strikes/loosens foes and restores life per foe hit. */
  { key: 'spore_nova', scrollKey: 'scroll_spore_nova', cd: 10, mana: 16, color: 0x38f0d4, tier: 3 },
  /** Islands Vaults / Ratan: leaves a crystalline mirage decoy that shatters after 2.4s into 8 prism blasts. */
  { key: 'prism_clone', scrollKey: 'scroll_prism_clone', cd: 11, mana: 18, color: 0x78e8ff, tier: 4 },
  /** Skyrift / Jimut: sky-to-ground lightning halberd onto aimed point up to 18 blocks, chaining across 5 foes. */
  { key: 'tempest_spear', scrollKey: 'scroll_tempest_spear', cd: 9, mana: 16, color: 0x68c4ff, tier: 4 },
  /** Starfall Meteorites / Deep Vaults: hurls a miniature gravity star that pulls foes for 2.2s before imploding. */
  { key: 'astral_well', scrollKey: 'scroll_astral_well', cd: 13, mana: 22, color: 0x9c7cff, tier: 5 },
  /** Khanda-Candra / Seam Beacons: 8-block blink-step leaving 3 suspended crescent rifts that cleave 0.45s later. */
  { key: 'lunar_rift', scrollKey: 'scroll_lunar_rift', cd: 12, mana: 24, color: 0xe85aff, tier: 6 },
  /** Cairn / Ashen Vaults: molten shield burst + 6s ward that negates and reflects the next hostile blow. */
  { key: 'solar_aegis', scrollKey: 'scroll_solar_aegis', cd: 14, mana: 20, color: 0xffaa38, tier: 5 },
  /** Uplands / Wind Shrines: launches caster 11 blocks skyward, resets fallPeak, refreshes wingFuel, and blasts foes underneath. */
  { key: 'gale_vault', scrollKey: 'scroll_gale_vault', cd: 7, mana: 10, color: 0x8ef0ff, tier: 1 },
  /** Crag Keeps / Stone Stores: slams an arc of stone spires knocking back foes within 6 blocks and granting 6s fortify. */
  { key: 'stone_bulwark', scrollKey: 'scroll_stone_bulwark', cd: 11, mana: 14, color: 0xb8a688, tier: 1 },
  /** Cinder Kilns / Ash Paths: brands the nearest aimed hostile up to 16 blocks for a 2.0s delayed 6-block fiery shockwave. */
  { key: 'ember_brand', scrollKey: 'scroll_ember_brand', cd: 8, mana: 12, color: 0xff6e28, tier: 2 },
  /** Overgrown Grottos / Old Stands: lashes a 15-block cone of vines forward, yanking up to 3 non-boss foes and pinning them. */
  { key: 'briar_whip', scrollKey: 'scroll_briar_whip', cd: 8, mana: 12, color: 0x4ee064, tier: 2 },
  /** Frost Barrens / Pale Peaks: erupts an 8-block crystalline rime nova applying 2.5s pin and loosen to every hostile in radius. */
  { key: 'frost_ring', scrollKey: 'scroll_frost_ring', cd: 10, mana: 14, color: 0x7ee4ff, tier: 2 },
  /** Shifting Dunes / Maruhar Basins: creates a 3.0s desert sinkhole 7 blocks ahead that pulls non-boss foes and ticks sand damage every 0.5s. */
  { key: 'quicksand_sink', scrollKey: 'scroll_quicksand_sink', cd: 11, mana: 15, color: 0xe6b44c, tier: 3 },
  /** Sunken Coasts / Biolume Shoals: unleashes a rolling 14-block wave pushing foes far back, extinguishing burn, and healing +14 HP. */
  { key: 'tidal_surge', scrollKey: 'scroll_tidal_surge', cd: 9, mana: 14, color: 0x34c8f0, tier: 3 },
  /** Mire Vaults / Fen Depths: drops a 4.0s lingering 7-block toxic cloud 6 blocks ahead pulsing loosen and damage every 0.5s. */
  { key: 'bog_miasma', scrollKey: 'scroll_bog_miasma', cd: 12, mana: 16, color: 0x5cf278, tier: 3 },
  /** Forges of the Old / Deep Mines: marks an aimed point up to 16 blocks and drops a gilded anvil monolith 0.4s later for heavy weight stagger. */
  { key: 'iron_meteor', scrollKey: 'scroll_iron_meteor', cd: 10, mana: 16, color: 0xd8c89c, tier: 3 },
  /** Gloom Sanctums / Shade Nests: swaps positions with the nearest aimed hostile up to 18 blocks, granting 0.6s i-frames and loosening it. */
  { key: 'shadow_swap', scrollKey: 'scroll_shadow_swap', cd: 9, mana: 14, color: 0xa65eff, tier: 4 },
  /** Pale Crypts / Umbral Halls: binds up to 4 hostiles within 10 blocks with immediate strike and pin, then snaps them together 1.2s later. */
  { key: 'gloom_chains', scrollKey: 'scroll_gloom_chains', cd: 12, mana: 18, color: 0x8ac8ff, tier: 4 },
  /** Hollow Canopies / Moth Roosts: releases 6 seeking hollow-moth bolts targeting nearby hostiles and restores +12 Arm on cast. */
  { key: 'moth_swarm', scrollKey: 'scroll_moth_swarm', cd: 10, mana: 15, color: 0x6efce0, tier: 4 },
  /** Ratan Spires / Crystal Vaults: channels a 24-block instant piercing crystal beam refracting 2 secondary bolts from every foe pierced. */
  { key: 'prism_beam', scrollKey: 'scroll_prism_beam', cd: 10, mana: 20, color: 0xf688ff, tier: 5 },
  /** Cloud Citadels / Rim Roosts: teleports caster 9 blocks above aimed foe with 0.7s i-frames and slams a 7.5-block crater 0.35s later. */
  { key: 'sky_breaker', scrollKey: 'scroll_sky_breaker', cd: 12, mana: 20, color: 0x68d4ff, tier: 5 },
  /** Astral Observatories / Starfall: summons a 6.0s orbiting star-blade chorus firing a piercing star strike every 0.6s within 11 blocks. */
  { key: 'star_chorus', scrollKey: 'scroll_star_chorus', cd: 14, mana: 22, color: 0xffe26a, tier: 6 },
  /** Eclipse Altars / Sovereign Sanctum: opens a 3.5s crimson-violet 9-block moon-cleave field slicing foes every 0.5s and granting +3 Resonance per pulse. */
  { key: 'eclipse_domain', scrollKey: 'scroll_eclipse_domain', cd: 15, mana: 24, color: 0xff4ca8, tier: 6 },
  /** Frost Crags / Rime Vaults: hurls a piercing 20-block crystalline frost lance that shatters into a 4.5-block permafrost ring on first hit. */
  { key: 'glacial_lance', scrollKey: 'scroll_glacial_lance', cd: 8, mana: 13, color: 0x70e8ff, tier: 2 },
  /** Polar Spires / Aurora Shrines: wraps the caster in a 4.0s glacial-aurora veil (+55% damage reduction & thorns chill retaliation). */
  { key: 'aurora_shroud', scrollKey: 'scroll_aurora_shroud', cd: 12, mana: 15, color: 0x64f4e8, tier: 2 },
  /** Magma Calderas / Basalt Kilns: erupts 3 staggered volcanic basalt-magma spires forward along aim line launching foes skyward. */
  { key: 'volcanic_spire', scrollKey: 'scroll_volcanic_spire', cd: 9, mana: 15, color: 0xff5a24, tier: 3 },
  /** Tempest Ridges / Arc Spires: blazing 11-block electric blink leaving a crackling chain-lightning arc across every foe between origin and destination. */
  { key: 'thunder_step', scrollKey: 'scroll_thunder_step', cd: 8, mana: 14, color: 0x58d8ff, tier: 3 },
  /** Umbral Faults / Seam Wells: opens a 3.5s dark-core gravitational vortex 7 blocks ahead that pulls foes inward and pulses rift damage every 0.6s. */
  { key: 'gravity_well', scrollKey: 'scroll_gravity_well', cd: 12, mana: 18, color: 0x8c4eff, tier: 3 },
  /** Blood-Ash Sanctums / Obsidian Gardens: unleashes a sweeping 6-petal crimson-obsidian razor bloom around the caster, healing 8% max HP per foe struck. */
  { key: 'crimson_blossom', scrollKey: 'scroll_crimson_blossom', cd: 10, mana: 17, color: 0xff3868, tier: 4 },
  /** Jade Cliffs / Cyclone Peaks: summons a forward-traveling 16-block twin-cyclone gale corridor that lifts and shreds enemies along its path. */
  { key: 'jade_tempest', scrollKey: 'scroll_jade_tempest', cd: 11, mana: 18, color: 0x34f0a8, tier: 4 },
  /** Prism Bastions / Mirror Vaults: manifests a 3.2s crystalline prism barrier that absorbs the next heavy hit and fires 5 refracted prism counter-bolts. */
  { key: 'mirror_aegis', scrollKey: 'scroll_mirror_aegis', cd: 13, mana: 18, color: 0x90f2ff, tier: 4 },
  /** Sun-Forge Citadels / Cairn Peaks: calls down a colossal 5.5-block molten sun-forge beam at aimed target dealing sustained searing ticks and heavy scorch. */
  { key: 'solar_pillar', scrollKey: 'scroll_solar_pillar', cd: 13, mana: 21, color: 0xff9424, tier: 5 },
  /** Seam Abyss / Eclipse Rifts: tears an 18-block dimensional rift slash across space, detonating 0.45s later in a high-crit eclipse rupture. */
  { key: 'void_rift_cut', scrollKey: 'scroll_void_rift_cut', cd: 12, mana: 22, color: 0xc83cff, tier: 5 },
  /** Starfall Spires / Astral Vaults: launches 6 homing azure-gold star-comets in rapid staggered salvos toward nearby hostiles within 18 blocks. */
  { key: 'comet_barrage', scrollKey: 'scroll_comet_barrage', cd: 13, mana: 23, color: 0x5cc8ff, tier: 6 },
  /** Sovereign Abyss / Crimson Throne: crowns the caster for 5.0s with 4 orbiting obsidian-crimson blades automatically lancing nearby foes & granting +4 Resonance per hit. */
  { key: 'abyssal_crown', scrollKey: 'scroll_abyssal_crown', cd: 15, mana: 24, color: 0xe02858, tier: 6 },
];

const BY_KEY = new Map<string, ActiveSkillDef>(ACTIVE_SKILLS.map((s) => [s.key, s]));
const BY_SCROLL = new Map<string, ActiveSkillDef>(ACTIVE_SKILLS.map((s) => [s.scrollKey, s]));

/** Look up an Active Skill definition by skill key. */
export function activeSkillOf(key: string): ActiveSkillDef | undefined {
  return BY_KEY.get(key);
}

/** Look up an Active Skill definition by its lootable scroll item key. */
export function activeSkillByScroll(scrollKey: string): ActiveSkillDef | undefined {
  return BY_SCROLL.get(scrollKey);
}
