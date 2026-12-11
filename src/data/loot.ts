// Loot tables for chests and crates. Entries: [item, weight, min, max]; `mod` is the chance a
// rolled piece of gear carries a random modifier. `always`: [item, min, max], given before the weighted rolls.
export interface LootTable { rolls: [number, number]; mod: number; coins: [number, number]; entries: [string, number, number, number][]; always?: [string, number, number][] }
export const LOOT: Record<string, LootTable> = {
  crate: { rolls: [2, 3], mod: 0, coins: [0, 6], entries: [['apple', 6, 1, 3], ['arrow', 5, 4, 10], ['torch', 6, 2, 6], ['fiber', 5, 2, 5], ['coal', 4, 1, 4], ['oak_planks', 4, 4, 10], ['cooked_meat', 3, 1, 2]] },
  village: { rolls: [3, 5], mod: 0.2, coins: [4, 18], entries: [['cooked_meat', 6, 1, 4], ['apple', 6, 2, 5], ['iron_bar', 5, 1, 4], ['torch', 6, 4, 10], ['arrow', 5, 6, 16], ['salve', 4, 1, 3], ['hide', 4, 1, 4],
    ['stone_pickaxe', 2, 1, 1], ['stone_sword', 2, 1, 1], ['wood_bow', 2, 1, 1], ['gold_bar', 2, 1, 2], ['strider_boots', 0.6, 1, 1], ['bedroll', 1.5, 1, 1]] },
  ruin: { rolls: [3, 5], mod: 0.35, coins: [6, 26], entries: [['iron_bar', 6, 1, 5], ['gold_bar', 3, 1, 3], ['coal', 5, 2, 8], ['arrow', 5, 6, 18], ['salve', 4, 1, 3], ['tonic', 3, 1, 2], ['mana_crystal', 3, 1, 3], ['bone', 4, 1, 4],
    ['iron_sword', 1.2, 1, 1], ['iron_bow', 1.2, 1, 1], ['iron_pickaxe', 1.2, 1, 1], ['cloud_bottle', 0.7, 1, 1], ['feather_charm', 0.7, 1, 1], ['heart_locket', 0.6, 1, 1], ['lucky_coin', 0.3, 1, 1], ['verdant_idol', 1, 1, 1], ['pot_crystal', 0.3, 1, 1],
    ['leaf_glider', 0.6, 1, 1], ['hearth_brazier', 0.5, 1, 1], ['thorn_fangs', 0.45, 1, 1], ['scroll_root_snare', 0.45, 1, 1], ['scroll_gale_vault', 0.5, 1, 1], ['scroll_stone_bulwark', 0.45, 1, 1], ['scroll_briar_whip', 0.45, 1, 1], ['scroll_glacial_lance', 0.4, 1, 1]] },
  dungeon: { rolls: [4, 6], mod: 0.5, coins: [15, 50], entries: [['iron_bar', 6, 2, 6], ['gold_bar', 5, 1, 4], ['lumenite', 2.5, 1, 2], ['mana_crystal', 4, 1, 4], ['barbed_arrow', 4, 8, 20], ['salve', 5, 2, 4], ['tonic', 4, 1, 3],
    ['shade_essence', 4, 1, 3], ['iron_staff', 1.4, 1, 1], ['iron_totem', 1.2, 1, 1], ['iron_melee_1', 1, 1, 1], ['iron_ranged_1', 1, 1, 1], ['iron_magic_1', 1, 1, 1], ['iron_summon_1', 1, 1, 1],
    ['cloud_bottle', 1, 1, 1], ['magnet_shell', 0.8, 1, 1], ['mana_charm', 0.8, 1, 1], ['iron_bracer', 0.8, 1, 1], ['shadow_cloak', 0.25, 1, 1], ['recall_stone', 0.6, 1, 1], ['warden_bell', 0.8, 1, 1], ['pot_crystal', 0.8, 1, 1],
    ['grit_sash', 0.5, 1, 1], ['woodland_cleaver', 0.4, 1, 1], ['whetstone_post', 0.4, 1, 1], ['vampire_fang', 0.3, 1, 1], ['wind_band', 0.35, 1, 1], ['void_harpoon', 0.3, 1, 1], ['ashen_katana', 0.35, 1, 1], ['flask_gale', 0.9, 1, 2], ['flask_aegis', 0.9, 1, 2], ['scroll_root_snare', 0.35, 1, 1], ['scroll_ember_brand', 0.45, 1, 1], ['scroll_frost_ring', 0.45, 1, 1], ['scroll_iron_meteor', 0.4, 1, 1], ['scroll_volcanic_spire', 0.4, 1, 1], ['scroll_thunder_step', 0.4, 1, 1]] },
  shaft: { rolls: [0, 0], mod: 0, coins: [0, 0], entries: [], always: [['cutter_saw', 1, 1], ['torch', 2, 4]] },
  hollow: { rolls: [4, 6], mod: 0.6, coins: [30, 90], entries: [['umbrite_bar', 5, 1, 4], ['cinder_bar', 5, 2, 5], ['spore_sac', 5, 1, 4], ['moth_dust', 4, 1, 3], ['greater_salve', 4, 1, 3], ['greater_tonic', 3, 1, 3], ['void_arrow', 4, 10, 24],
    ['glow_broth', 3, 1, 2], ['umbrite_sword', 1, 1, 1], ['umbrite_staff', 1, 1, 1], ['umbrite_bow', 1, 1, 1], ['umbrite_totem', 1, 1, 1], ['binders_whistle', 0.8, 1, 1], ['shadow_cloak', 0.6, 1, 1], ['spore_censer', 0.8, 1, 1],
    ['sporeveil_wings', 0.4, 1, 1], ['updraft_pad', 0.7, 2, 2], ['resonance_pylon', 0.5, 1, 1], ['splitter_glaive', 0.4, 1, 1], ['halo_scepter', 0.35, 1, 1], ['berserk_heart', 0.3, 1, 1], ['wind_band', 0.4, 1, 1], ['blood_chalice', 0.35, 1, 1], ['seam_heart', 0.3, 1, 1], ['hollow_scythe', 0.4, 1, 1], ['spore_grimoire', 0.4, 1, 1], ['flask_resonance', 1.1, 1, 2], ['flask_aegis', 1.0, 1, 2], ['flask_crit', 1.0, 1, 2], ['scroll_spore_nova', 0.45, 1, 1], ['scroll_shadow_swap', 0.45, 1, 1], ['scroll_gloom_chains', 0.45, 1, 1], ['scroll_moth_swarm', 0.45, 1, 1], ['scroll_gravity_well', 0.45, 1, 1], ['scroll_crimson_blossom', 0.45, 1, 1], ['scroll_void_rift_cut', 0.35, 1, 1]] },
  rift: { rolls: [4, 6], mod: 0.7, coins: [60, 160], entries: [['aether_bar', 5, 1, 4], ['noctrium_bar', 5, 2, 5], ['shard', 5, 1, 4], ['rift_scale', 5, 1, 4], ['skyfruit', 5, 1, 4], ['greater_salve', 4, 2, 4], ['prism_arrow', 3, 10, 24],
    ['aether_sword', 1, 1, 1], ['aether_staff', 1, 1, 1], ['aether_bow', 1, 1, 1], ['aether_totem', 1, 1, 1], ['gale_emblem', 0.6, 1, 1], ['duelists_sigil', 0.5, 1, 1], ['prism_lens', 0.8, 1, 1],
    ['prism_tether', 0.4, 1, 1], ['gale_greatbow', 0.4, 1, 1], ['town_pylon', 0.5, 1, 1], ['seeker_harp', 0.4, 1, 1], ['blink_shard', 0.3, 1, 1], ['storm_capacitor', 0.38, 1, 1], ['frost_lens', 0.35, 1, 1], ['rift_compass', 0.35, 1, 1], ['prism_raillance', 0.38, 1, 1], ['veil_odachi', 0.35, 1, 1], ['flask_gale', 1.2, 1, 2], ['flask_starlight', 1.1, 1, 2], ['flask_voidward', 1.0, 1, 2], ['scroll_prism_clone', 0.4, 1, 1], ['scroll_tempest_spear', 0.4, 1, 1], ['scroll_prism_beam', 0.45, 1, 1], ['scroll_sky_breaker', 0.45, 1, 1], ['scroll_thunder_step', 0.35, 1, 1], ['scroll_jade_tempest', 0.4, 1, 1], ['scroll_mirror_aegis', 0.4, 1, 1], ['scroll_comet_barrage', 0.35, 1, 1], ['skydancer_0', 0.25, 1, 1], ['skydancer_1', 0.25, 1, 1], ['skydancer_2', 0.25, 1, 1]] },
};
// the old things of step 5 found in vaults and island stores (docs/rpg/DESIGN.md 4.2, 4.3)
LOOT.hollow.entries.push(['stone_staff', 0.6, 1, 1]);
LOOT.rift.entries.push(['flier_net', 0.8, 1, 1]);

// the store chests of step 5 (docs/rpg/DESIGN.md 9.5): each opener rolls the small pieces once; the `always` rows and the
// coins go to the first opener alone. A `_jar` or `_net` variant is the table with a Sealed Jar or a Wire Net always in it.
const gear = (t: string): [string, number, number, number][] => ['sword', 'bow', 'staff', 'totem'].map((w) => [`${t}_${w}`, 1, 1, 1]);
Object.assign(LOOT, {
  store: { ...LOOT.dungeon, rolls: [4, 6], mod: 0.5, coins: [20, 60] },
  sealed: { rolls: [3, 4], mod: 0.6, coins: [30, 80], entries: [['lumenite', 4, 2, 4], ['pot_crystal', 3, 1, 1], ['recall_stone', 2, 1, 1], ['warden_bell', 2, 1, 1], ['mana_crystal', 4, 2, 5], ['greater_salve', 2, 1, 1], ['scroll_aurora_shroud', 0.4, 1, 1], ['scroll_thunder_step', 0.45, 1, 1], ['scroll_mirror_aegis', 0.45, 1, 1], ...gear('iron'), ...gear('lumenite')] },
  sea: { rolls: [5, 7], mod: 0.6, coins: [60, 140], entries: [['gold_bar', 5, 2, 5], ['lumenite', 4, 2, 4], ['cinder_bar', 3, 1, 3], ['pot_crystal', 2, 1, 1], ['recall_stone', 2, 1, 1], ['barbed_arrow', 4, 10, 24], ['greater_salve', 2, 1, 1], ['cloud_bottle', 1, 1, 1], ['scroll_glacial_lance', 0.45, 1, 1], ['scroll_aurora_shroud', 0.45, 1, 1], ...gear('lumenite')] },
  sea_inner: { rolls: [3, 4], mod: 0.7, coins: [80, 160], entries: [['lumenite', 4, 3, 6], ['pot_crystal', 3, 1, 1], ['mana_crystal', 4, 3, 6], ['shadow_cloak', 0.6, 1, 1], ['gale_emblem', 0.4, 1, 1], ['void_harpoon', 0.8, 1, 1], ['vampire_fang', 0.6, 1, 1], ['frost_lens', 0.55, 1, 1], ['scroll_tidal_surge', 0.7, 1, 1], ['scroll_frost_ring', 0.5, 1, 1], ['scroll_glacial_lance', 0.55, 1, 1], ['scroll_aurora_shroud', 0.55, 1, 1]] },
  mud: { rolls: [3, 5], mod: 0.4, coins: [20, 50], entries: [['bog_pearl', 5, 1, 3], ['salve', 4, 1, 1], ['tonic', 3, 1, 1], ['iron_bar', 4, 2, 5], ['lumenite', 2, 1, 1], ['scroll_bog_miasma', 0.7, 1, 1], ['scroll_briar_whip', 0.5, 1, 1], ['scroll_gravity_well', 0.55, 1, 1], ['scroll_jade_tempest', 0.5, 1, 1]], always: [['pot_crystal', 1, 1]] },
  quarry_inner: { rolls: [3, 5], mod: 0.5, coins: [40, 90], entries: [['lumenite', 6, 3, 6], ['rough_block', 3, 4, 8], ['gold_bar', 3, 1, 1], ['mana_crystal', 3, 1, 1], ['scroll_stone_bulwark', 0.65, 1, 1], ['scroll_iron_meteor', 0.65, 1, 1]] },
  sand: { rolls: [3, 5], mod: 0.5, coins: [80, 200], entries: [['cinder_bar', 4, 1, 4], ['ember_arrow', 4, 8, 20], ['greater_salve', 3, 1, 1], ['glass', 3, 4, 10], ['ember_dust', 3, 2, 5], ['dune_wings', 0.5, 1, 1], ['sun_sigil', 0.35, 1, 1], ['sand_chakram', 0.5, 1, 1], ['ember_flail', 0.6, 1, 1], ['ash_mine', 0.8, 2, 3], ['ashen_katana', 0.55, 1, 1], ['scroll_sand_step', 0.55, 1, 1], ['scroll_quicksand_sink', 0.6, 1, 1], ['scroll_ember_brand', 0.5, 1, 1], ['scroll_solar_aegis', 0.3, 1, 1], ['scroll_volcanic_spire', 0.55, 1, 1], ['scroll_crimson_blossom', 0.4, 1, 1], ['scroll_solar_pillar', 0.35, 1, 1]] },
  air: { ...LOOT.rift, rolls: [5, 7], mod: 0.7, coins: [80, 200] },
  air_inner: { rolls: [3, 4], mod: 0.8, coins: [120, 240], entries: [['aether_bar', 4, 2, 4], ['prism_arrow', 3, 10, 24], ['shard', 4, 2, 4], ['duelists_sigil', 0.6, 1, 1], ['gale_emblem', 0.6, 1, 1], ['blink_shard', 0.6, 1, 1], ['storm_capacitor', 0.45, 1, 1], ['rift_compass', 0.5, 1, 1], ['nightlord_signet', 0.4, 1, 1], ['halo_scepter', 0.7, 1, 1], ['seeker_harp', 0.7, 1, 1], ['astral_codex', 0.6, 1, 1], ['seam_reaper', 0.45, 1, 1], ['eclipse_fangs', 0.45, 1, 1], ['flask_starlight', 1.1, 1, 2], ['flask_voidward', 1.0, 1, 2], ['scroll_astral_well', 0.55, 1, 1], ['scroll_solar_aegis', 0.45, 1, 1], ['scroll_star_chorus', 0.55, 1, 1], ['scroll_eclipse_domain', 0.45, 1, 1], ['scroll_solar_pillar', 0.5, 1, 1], ['scroll_void_rift_cut', 0.5, 1, 1], ['scroll_comet_barrage', 0.5, 1, 1], ['scroll_abyssal_crown', 0.5, 1, 1], ['stormcaller_0', 0.3, 1, 1], ['stormcaller_1', 0.3, 1, 1], ['stormcaller_2', 0.3, 1, 1]] },
  dungeon_catacomb: {
    rolls: [5, 7], mod: 0.65, coins: [45, 110],
    always: [['scroll_iron_meteor', 1, 1], ['lumenite', 2, 4]],
    entries: [
      ['lumenite', 5, 2, 5], ['gold_bar', 4, 2, 5], ['iron_bar', 4, 3, 7], ['mana_crystal', 4, 2, 5],
      ['shade_essence', 3.5, 2, 4], ['rust_core', 3, 1, 3], ['seam_essence', 2, 1, 2],
      ['greater_salve', 4, 1, 3], ['tonic', 3.5, 2, 4], ['barbed_arrow', 3.5, 12, 24], ['flask_aegis', 1.4, 1, 2], ['flask_gale', 1.2, 1, 2],
      ['pot_crystal', 1.2, 1, 1], ['recall_stone', 1, 1, 1], ['warden_bell', 1, 1, 1],
      ...gear('lumenite'),
      ['lumenite_melee_1', 0.8, 1, 1], ['lumenite_ranged_1', 0.8, 1, 1], ['lumenite_magic_1', 0.8, 1, 1], ['lumenite_summon_1', 0.8, 1, 1],
      ['woodland_cleaver', 0.7, 1, 1], ['ashen_katana', 0.65, 1, 1], ['thorn_fangs', 0.7, 1, 1], ['void_harpoon', 0.55, 1, 1],
      ['vampire_fang', 0.55, 1, 1], ['wind_band', 0.55, 1, 1], ['frost_lens', 0.5, 1, 1], ['shadow_cloak', 0.55, 1, 1], ['soul_reliquary', 0.6, 1, 1], ['reach_gauntlet', 0.7, 1, 1], ['root_tether', 0.65, 1, 1],
      ['scroll_stone_bulwark', 1.6, 1, 1], ['scroll_frost_ring', 1.5, 1, 1], ['scroll_thunder_step', 1.5, 1, 1],
      ['scroll_glacial_lance', 1.4, 1, 1], ['scroll_gravity_well', 1.4, 1, 1], ['scroll_mirror_aegis', 1.3, 1, 1], ['scroll_aurora_shroud', 1.3, 1, 1],
    ],
  },
  dungeon_reliquary: {
    rolls: [5, 7], mod: 0.7, coins: [90, 220],
    always: [['scroll_ember_brand', 1, 1], ['cinder_bar', 2, 5]],
    entries: [
      ['cinder_bar', 5, 2, 5], ['gold_bar', 5, 3, 6], ['ember_dust', 4.5, 3, 6], ['ember_arrow', 4, 12, 28],
      ['greater_salve', 4, 2, 4], ['greater_tonic', 3.5, 1, 3], ['seam_essence', 2.5, 1, 3], ['flask_crit', 1.4, 1, 2], ['flask_resonance', 1.2, 1, 2],
      ['ash_mine', 1.4, 2, 4], ['sunken_lure', 1, 1, 1], ['warband_horn', 0.6, 1, 1],
      ...gear('cinder'),
      ['cinder_melee_1', 0.85, 1, 1], ['cinder_ranged_1', 0.85, 1, 1], ['cinder_magic_1', 0.85, 1, 1], ['cinder_summon_1', 0.85, 1, 1],
      ['sand_chakram', 0.75, 1, 1], ['ember_flail', 0.75, 1, 1], ['ashen_katana', 0.75, 1, 1], ['ash_cinder_bow', 0.65, 1, 1],
      ['dune_wings', 0.65, 1, 1], ['grit_sash', 0.7, 1, 1], ['ash_pyre_charm', 0.55, 1, 1], ['blood_chalice', 0.45, 1, 1], ['sun_sigil', 0.55, 1, 1], ['ash_hound_whistle', 0.5, 1, 1], ['wisp_lantern_echo', 0.55, 1, 1],
      ['scroll_sand_step', 1.8, 1, 1], ['scroll_quicksand_sink', 1.6, 1, 1], ['scroll_volcanic_spire', 1.7, 1, 1],
      ['scroll_solar_aegis', 1.4, 1, 1], ['scroll_solar_pillar', 1.4, 1, 1], ['scroll_crimson_blossom', 1.3, 1, 1],
    ],
  },
  dungeon_sanctum: {
    rolls: [6, 8], mod: 0.75, coins: [110, 260],
    always: [['scroll_spore_nova', 1, 1], ['umbrite_bar', 3, 6]],
    entries: [
      ['umbrite_bar', 5, 2, 6], ['noctrium_bar', 4.5, 2, 5], ['spore_sac', 4.5, 2, 5], ['moth_dust', 4, 2, 4],
      ['void_arrow', 4, 14, 28], ['greater_salve', 4, 2, 4], ['greater_tonic', 4, 2, 4], ['glow_broth', 3, 2, 3],
      ['seam_essence', 3, 1, 3], ['seam_elixir', 2, 1, 2], ['flask_resonance', 1.5, 1, 2], ['flask_crit', 1.4, 1, 2], ['flask_voidward', 1.3, 1, 2], ['spore_censer', 1, 1, 1], ['updraft_pad', 1.1, 2, 3], ['resonance_pylon', 0.9, 1, 2],
      ...gear('noctrium'),
      ['umbrite_melee_1', 0.8, 1, 1], ['umbrite_ranged_1', 0.8, 1, 1], ['umbrite_magic_1', 0.8, 1, 1], ['umbrite_summon_1', 0.8, 1, 1],
      ['hollow_scythe', 0.75, 1, 1], ['spore_grimoire', 0.75, 1, 1], ['spore_well_staff', 0.7, 1, 1], ['splitter_glaive', 0.65, 1, 1], ['seam_breaker', 0.6, 1, 1],
      ['sporeveil_wings', 0.65, 1, 1], ['berserk_heart', 0.55, 1, 1], ['blood_chalice', 0.55, 1, 1], ['seam_heart', 0.55, 1, 1], ['nightlord_signet', 0.3, 1, 1], ['shadow_cloak', 0.7, 1, 1], ['spore_sprite_echo', 0.55, 1, 1],
      ['duelist_0', 0.45, 1, 1], ['duelist_1', 0.45, 1, 1], ['duelist_2', 0.45, 1, 1],
      ['scroll_shadow_swap', 1.7, 1, 1], ['scroll_gloom_chains', 1.7, 1, 1], ['scroll_moth_swarm', 1.6, 1, 1],
      ['scroll_gravity_well', 1.5, 1, 1], ['scroll_crimson_blossom', 1.5, 1, 1], ['scroll_void_rift_cut', 1.4, 1, 1], ['scroll_jade_tempest', 1.4, 1, 1],
    ],
  },
  dungeon_citadel: {
    rolls: [6, 8], mod: 0.85, coins: [180, 380],
    always: [['scroll_prism_beam', 1, 1], ['aether_bar', 3, 6]],
    entries: [
      ['aether_bar', 5, 3, 6], ['prism_bar', 4.5, 2, 5], ['shard', 4.5, 2, 5], ['rift_scale', 4, 2, 5], ['star_shard', 3, 1, 3],
      ['skyfruit', 4, 2, 5], ['prism_arrow', 4, 14, 30], ['greater_salve', 4, 2, 5], ['greater_tonic', 4, 2, 5],
      ['seam_elixir', 2.5, 1, 2], ['flask_starlight', 1.6, 1, 2], ['flask_voidward', 1.5, 1, 2], ['flask_gale', 1.3, 1, 2], ['prism_lens', 1, 1, 1], ['town_pylon', 0.8, 1, 1],
      ...gear('aether'), ...gear('prism'),
      ['prism_raillance', 0.65, 1, 1], ['astral_codex', 0.65, 1, 1], ['veil_odachi', 0.6, 1, 1], ['seam_reaper', 0.55, 1, 1],
      ['eclipse_fangs', 0.55, 1, 1], ['starfall_blade', 0.6, 1, 1], ['comet_bow', 0.6, 1, 1], ['prism_crossbow', 0.55, 1, 1],
      ['halo_scepter', 0.65, 1, 1], ['seeker_harp', 0.65, 1, 1], ['prism_refractor', 0.6, 1, 1],
      ['blink_shard', 0.55, 1, 1], ['storm_capacitor', 0.5, 1, 1], ['rift_compass', 0.5, 1, 1], ['sun_sigil', 0.45, 1, 1], ['seam_heart', 0.45, 1, 1], ['nightlord_signet', 0.4, 1, 1], ['prism_tether', 0.6, 1, 1], ['stormplume_wings', 0.55, 1, 1], ['prismglass_wings', 0.45, 1, 1],
      ['prism_blink', 0.5, 1, 1], ['cloud_strider_bridle', 0.5, 1, 1], ['prism_seraph_echo', 0.45, 1, 1],
      ['skydancer_0', 0.45, 1, 1], ['skydancer_1', 0.45, 1, 1], ['skydancer_2', 0.45, 1, 1],
      ['stormcaller_0', 0.45, 1, 1], ['stormcaller_1', 0.45, 1, 1], ['stormcaller_2', 0.45, 1, 1],
      ['crucible_0', 0.35, 1, 1], ['crucible_1', 0.35, 1, 1], ['crucible_2', 0.35, 1, 1],
      ['scroll_prism_clone', 1.7, 1, 1], ['scroll_tempest_spear', 1.7, 1, 1], ['scroll_sky_breaker', 1.7, 1, 1],
      ['scroll_astral_well', 1.6, 1, 1], ['scroll_star_chorus', 1.5, 1, 1], ['scroll_comet_barrage', 1.5, 1, 1],
      ['scroll_eclipse_domain', 1.4, 1, 1], ['scroll_abyssal_crown', 1.3, 1, 1], ['scroll_lunar_rift', 1.2, 1, 1],
    ],
  },
  cavern_quartz: {
    rolls: [4, 6], mod: 0.55, coins: [35, 95],
    always: [['lumenite', 2, 4], ['mana_crystal', 2, 4]],
    entries: [
      ['lumenite', 5, 2, 5], ['mana_crystal', 5, 2, 5], ['prism_crystal', 4, 2, 6], ['gold_bar', 4, 2, 5],
      ['iron_bar', 3.5, 2, 6], ['pot_crystal', 1.4, 1, 1], ['recall_stone', 1.2, 1, 1],
      ['salve', 4, 2, 4], ['tonic', 4.5, 2, 4], ['greater_tonic', 3, 1, 2], ['barbed_arrow', 3, 10, 22],
      ['lumenite_pickaxe', 1.1, 1, 1], ...gear('lumenite'),
      ['delvers_charm', 0.9, 1, 1], ['mana_charm', 0.9, 1, 1], ['sages_ring', 0.9, 1, 1], ['soul_reliquary', 0.65, 1, 1],
      ['magnet_shell', 0.75, 1, 1], ['cloud_bottle', 0.7, 1, 1],
      ['scroll_aurora_shroud', 1.4, 1, 1], ['scroll_mirror_aegis', 1.4, 1, 1], ['scroll_glacial_lance', 1.3, 1, 1],
      ['scroll_frost_ring', 1.3, 1, 1], ['scroll_thunder_step', 1.2, 1, 1], ['scroll_gravity_well', 1.2, 1, 1], ['scroll_prism_beam', 1.0, 1, 1],
    ],
  },
  cavern_magma: {
    rolls: [4, 6], mod: 0.6, coins: [50, 130],
    always: [['cinder_bar', 2, 4], ['gold_bar', 2, 4]],
    entries: [
      ['cinder_bar', 5, 2, 5], ['gold_bar', 5, 2, 6], ['ember_dust', 4.5, 3, 6], ['iron_bar', 4, 3, 6], ['coal', 4, 4, 10],
      ['ember_arrow', 4, 12, 26], ['salve', 4, 2, 4], ['greater_salve', 3.5, 1, 3], ['ironbark', 3, 1, 3],
      ['ash_mine', 1.4, 2, 4], ['hearth_brazier', 1.1, 1, 2],
      ['cinder_pickaxe', 1.1, 1, 1], ...gear('cinder'),
      ['ember_flail', 0.75, 1, 1], ['ashen_katana', 0.75, 1, 1], ['ash_pyre_charm', 0.6, 1, 1], ['grit_sash', 0.7, 1, 1],
      ['wisp_lantern_echo', 0.6, 1, 1], ['vampire_fang', 0.5, 1, 1],
      ['scroll_ember_brand', 1.6, 1, 1], ['scroll_volcanic_spire', 1.5, 1, 1], ['scroll_iron_meteor', 1.4, 1, 1],
      ['scroll_stone_bulwark', 1.4, 1, 1], ['scroll_solar_aegis', 1.1, 1, 1], ['scroll_crimson_blossom', 1.2, 1, 1],
    ],
  },
  cavern_fungal: {
    rolls: [5, 7], mod: 0.55, coins: [40, 110],
    always: [['greater_salve', 1, 2], ['glow_broth', 1, 2]],
    entries: [
      ['greater_salve', 5, 1, 3], ['greater_tonic', 5, 1, 3], ['glow_broth', 4.5, 2, 4], ['seam_elixir', 2.8, 1, 2],
      ['salve', 4, 2, 4], ['tonic', 4, 2, 4], ['ironbark', 3, 1, 3], ['swiftroot', 3, 1, 3], ['stew', 3, 1, 3],
      ['spore_sac', 4, 2, 4], ['moth_dust', 3.5, 2, 4], ['mana_crystal', 3.5, 2, 4], ['glowshroom', 3, 3, 6], ['sporelamp', 2.5, 2, 4],
      ['spore_grimoire', 0.75, 1, 1], ['spore_well_staff', 0.65, 1, 1], ['spore_sprite_echo', 0.65, 1, 1],
      ['sporeveil_wings', 0.55, 1, 1], ['shadow_cloak', 0.6, 1, 1], ['root_tether', 0.7, 1, 1], ['binders_whistle', 0.7, 1, 1],
      ['scroll_spore_nova', 1.8, 1, 1], ['scroll_bog_miasma', 1.7, 1, 1], ['scroll_root_snare', 1.6, 1, 1],
      ['scroll_briar_whip', 1.6, 1, 1], ['scroll_moth_swarm', 1.5, 1, 1], ['scroll_gloom_chains', 1.5, 1, 1],
      ['scroll_jade_tempest', 1.4, 1, 1], ['scroll_shadow_swap', 1.4, 1, 1],
    ],
  },
} satisfies Record<string, LootTable>);
const JAR: [string, number, number] = ['lees_jar', 1, 1], NET: [string, number, number] = ['flier_net', 1, 1];
for (const [k, base, add] of [['sealed_jar', 'sealed', [JAR]], ['sea_inner_jar', 'sea_inner', [JAR]], ['quarry_inner_jar', 'quarry_inner', [JAR]],
  ['air_inner_jar', 'air_inner', [JAR]], ['air_inner_net', 'air_inner', [NET]], ['air_inner_jar_net', 'air_inner', [JAR, NET]]] as const) {
  LOOT[k] = { ...LOOT[base], always: [...(LOOT[base].always ?? []), ...add] };
}
