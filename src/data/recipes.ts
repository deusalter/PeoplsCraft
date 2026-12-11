// Crafting and smelting tables. Shaped recipes use MC-style patterns; shapeless ones list ingredients.
// Tier gear recipes are generated from the same TIERS table that generates the items.
import { STYLES, TIERS } from './items';

export interface Recipe { out: string; n: number; station: string; shape?: string[]; key?: Record<string, string>; in?: [string, number][] }
export interface Smelt { in: string; out: string; n: number; time: number; forge: number }

const R: Recipe[] = [];
const shaped = (out: string, n: number, station: string, shape: string[], key: Record<string, string>): void => { R.push({ out, n, station, shape, key }); };
const loose = (out: string, n: number, station: string, ...ing: [string, number][]): void => { R.push({ out, n, station, in: ing }); };

// ---- basics (2x2, craftable anywhere) ----
for (const w of ['oak', 'pine', 'pale', 'kapok', 'rose', 'star']) loose(`${w}_planks`, 4, 'hand', [`${w}_log`, 1]);
loose('gloom_planks', 4, 'hand', ['gloom_stem', 1]);
shaped('stick', 4, 'hand', ['P', 'P'], { P: '#planks' });
shaped('workbench', 1, 'hand', ['PP', 'PP'], { P: '#planks' });
shaped('torch', 4, 'hand', ['C', 'S'], { C: 'coal', S: 'stick' });
loose('stew', 1, 'hand', ['mushroom_brown', 1], ['mushroom_red', 1]);
loose('salve', 2, 'hand', ['berries', 1], ['mushroom_red', 1], ['fiber', 1]);
shaped('thatch', 4, 'hand', ['FF', 'FF'], { F: 'fiber' });
loose('iron_bar', 9, 'hand', ['iron_block', 1]);
loose('gold_bar', 9, 'hand', ['gold_block', 1]);
loose('lumenite', 9, 'hand', ['lumenite_block', 1]);
loose('mana_crystal', 8, 'hand', ['pot_crystal', 1]);

// ---- workbench ----
shaped('furnace', 1, 'workbench', ['CCC', 'C C', 'CCC'], { C: 'cobble' });
shaped('chest', 1, 'workbench', ['PPP', 'P P', 'PPP'], { P: '#planks' });
shaped('door', 1, 'workbench', ['PP', 'PP', 'PP'], { P: '#planks' });
shaped('bedroll', 1, 'workbench', ['FFF', 'PPP'], { F: 'fiber', P: '#planks' });
shaped('guest_bed', 1, 'workbench', ['HHH', 'PPP'], { H: 'hide', P: '#planks' });
shaped('anvil', 1, 'workbench', ['III', ' I ', 'III'], { I: 'iron_bar' });
shaped('arrow', 8, 'workbench', ['F', 'S', 'E'], { F: 'flint', S: 'stick', E: 'feather' });
shaped('stone_bricks', 4, 'workbench', ['SS', 'SS'], { S: 'stone' });
shaped('sandstone_bricks', 4, 'workbench', ['SS', 'SS'], { S: 'sandstone' });
shaped('mossy_bricks', 1, 'workbench', ['B', 'F'], { B: 'stone_bricks', F: 'fiber' });
shaped('lantern', 2, 'workbench', ['I', 'T'], { I: 'iron_bar', T: 'torch' });
shaped('hide_0', 1, 'workbench', ['HHH', 'H H'], { H: 'hide' });
shaped('hide_1', 1, 'workbench', ['H H', 'HHH', 'HHH'], { H: 'hide' });
shaped('hide_2', 1, 'workbench', ['HHH', 'H H', 'H H'], { H: 'hide' });
shaped('iron_block', 1, 'workbench', ['III', 'III', 'III'], { I: 'iron_bar' });
shaped('gold_block', 1, 'workbench', ['III', 'III', 'III'], { I: 'gold_bar' });
shaped('lumenite_block', 1, 'workbench', ['III', 'III', 'III'], { I: 'lumenite' });
shaped('runeloom', 1, 'workbench', ['FMF', 'PMP', 'PPP'], { F: 'fiber', M: 'mana_crystal', P: '#planks' });
shaped('tinker_bench', 1, 'workbench', ['IHI', 'PPP', 'P P'], { I: 'iron_bar', H: 'heartroot', P: '#planks' });
// the benches of step 5 (docs/rpg/DESIGN.md 3.2): the Joining Bench's shape round stronger remains, four iron bars
for (const [k, r] of [['bench2', 'scorched_core'], ['bench3', 'queen_spore'], ['bench4', 'prism_heart'], ['bench5', 'eclipse_ember']] as const) shaped(k, 1, 'workbench', ['IRI', 'IPI', 'P P'], { I: 'iron_bar', R: r, P: '#planks' });
shaped('emberforge', 1, 'workbench', ['DDD', 'DCD', 'DDD'], { D: 'deepstone', C: 'scorched_core' });
shaped('voidkiln', 1, 'workbench', ['GGG', 'GQG', 'GGG'], { G: 'gloomstone', Q: 'queen_spore' });
shaped('prism_crucible', 1, 'workbench', ['RRR', 'RPR', 'RRR'], { R: 'riftstone', P: 'prism_heart' });
shaped('eclipse_forge', 1, 'workbench', ['NNN', 'NEN', 'NNN'], { N: 'nightglass', E: 'eclipse_ember' });
loose('weave', 2, 'workbench', ['fiber', 2], ['mana_crystal', 1]);
loose('effigy', 2, 'workbench', ['bone', 2], ['shade_essence', 1]);
loose('tonic', 2, 'workbench', ['mana_crystal', 1], ['berries', 1]);
loose('ironbark', 2, 'workbench', ['#log', 1], ['mushroom_brown', 1], ['flint', 1]);
loose('swiftroot', 2, 'workbench', ['fiber', 1], ['flower_yellow', 1], ['berries', 1]);
loose('greater_salve', 2, 'workbench', ['salve', 1], ['spore_sac', 1], ['glowshroom', 1]);
loose('greater_tonic', 2, 'workbench', ['tonic', 1], ['moth_dust', 1]);
loose('glow_broth', 1, 'workbench', ['glowshroom', 2], ['lumen_frond', 1]);
loose('strider_boots', 1, 'workbench', ['hide', 3], ['feather', 2]);
loose('feather_charm', 1, 'workbench', ['feather', 4], ['gold_bar', 1]);
loose('tide_fins', 1, 'workbench', ['hide', 2], ['bog_pearl', 1], ['fiber', 2]);
loose('verdant_idol', 1, 'workbench', ['#log', 1], ['fiber', 2], ['gel', 2], ['flower_red', 1]);
loose('sunken_lure', 1, 'workbench', ['sandstone', 2], ['gold_bar', 1], ['raw_meat', 1], ['ember_dust', 1]);
loose('storm_kite', 1, 'workbench', ['weave', 2], ['feather', 3], ['noctrium_bar', 1], ['moth_dust', 1]);

// ---- anvil ----
shaped('barbed_arrow', 12, 'anvil', ['I', 'S', 'E'], { I: 'iron_bar', S: 'stick', E: 'feather' });
shaped('ember_arrow', 16, 'anvil', ['I', 'S', 'E'], { I: 'cinder_bar', S: 'stick', E: 'feather' });
shaped('void_arrow', 16, 'anvil', ['I', 'S', 'E'], { I: 'umbrite_bar', S: 'stick', E: 'moth_dust' });
shaped('prism_arrow', 20, 'anvil', ['I', 'S', 'E'], { I: 'prism_bar', S: 'stick', E: 'feather' });
shaped('hollow_gate_kit', 1, 'anvil', ['NNN', 'NWN', 'N N'], { N: 'nightglass', W: 'warden_sigil' });
shaped('rift_gate_kit', 1, 'anvil', ['UPU', 'U U', 'U U'], { U: 'noctrium_bar', P: 'storm_plume' });
loose('spring_anklet', 1, 'anvil', ['gold_bar', 2], ['gel', 3]);
loose('iron_bracer', 1, 'anvil', ['iron_bar', 3], ['hide', 1]);
loose('warriors_band', 1, 'anvil', ['gold_bar', 1], ['iron_bar', 2], ['thorn', 2]);
loose('marksman_lens', 1, 'anvil', ['gold_bar', 1], ['glass', 1], ['feather', 2]);
loose('heart_locket', 1, 'anvil', ['gold_bar', 2], ['salve', 2]);
loose('delvers_charm', 1, 'anvil', ['gold_bar', 1], ['coal', 3], ['chitin', 2]);
loose('magnet_shell', 1, 'anvil', ['iron_bar', 3], ['rust_core', 1]);
loose('lucky_coin', 1, 'anvil', ['gold_bar', 4], ['bog_pearl', 1]);
loose('reach_gauntlet', 1, 'anvil', ['cinder_bar', 4], ['hide', 2]);
loose('warden_bell', 1, 'anvil', ['iron_bar', 2], ['lumenite', 1], ['shade_essence', 2], ['bone', 2]);
loose('spore_censer', 1, 'anvil', ['umbrite_bar', 2], ['spore_sac', 3], ['glowshroom', 1]);
loose('prism_lens', 1, 'anvil', ['aether_bar', 2], ['shard', 3], ['glass', 1]);
loose('cairn_key', 1, 'anvil', ['eclipse_bar', 3], ['lumenite_block', 1], ['moon_sliver', 2], ['shard', 2]);

// ---- runeloom ----
loose('cloud_bottle', 1, 'runeloom', ['glass', 1], ['feather', 3], ['mana_crystal', 2]);
loose('sages_ring', 1, 'runeloom', ['gold_bar', 1], ['mana_crystal', 3]);
loose('binders_whistle', 1, 'runeloom', ['bone', 3], ['shade_essence', 2]);
loose('mana_charm', 1, 'runeloom', ['iron_bar', 1], ['mana_crystal', 4]);
loose('shadow_cloak', 1, 'runeloom', ['weave', 3], ['shade_essence', 4]);
loose('recall_stone', 1, 'runeloom', ['mana_crystal', 2], ['lumenite', 1], ['stone', 1]);
loose('eclipse_mask', 1, 'runeloom', ['prism_bar', 2], ['moon_sliver', 3], ['shade_essence', 2]);

// ---- tinker's bench: fuse trinkets ----
loose('bounding_boots', 1, 'tinker', ['strider_boots', 1], ['spring_anklet', 1]);
loose('gale_emblem', 1, 'tinker', ['cloud_bottle', 1], ['feather_charm', 1]);
loose('skyrunner_treads', 1, 'tinker', ['bounding_boots', 1], ['gale_emblem', 1]);
loose('briar_bracer', 1, 'tinker', ['iron_bracer', 1], ['thorn', 3]);
loose('duelists_sigil', 1, 'tinker', ['warriors_band', 1], ['marksman_lens', 1]);
loose('soul_reliquary', 1, 'tinker', ['heart_locket', 1], ['mana_charm', 1]);
// ---- active mobility artifacts: 6 wing tiers, dash sashes, grapple tethers ----
loose('leaf_glider', 1, 'workbench', ['#log', 2], ['fiber', 3], ['feather', 4]);
loose('dune_wings', 1, 'tinker', ['leaf_glider', 1], ['feather', 3], ['ember_dust', 3], ['gold_bar', 2]);
loose('dune_wings', 1, 'tinker', ['harrier_pinion', 1], ['ember_dust', 4], ['gold_bar', 2]);
loose('sporeveil_wings', 1, 'tinker', ['dune_wings', 1], ['spore_sac', 3], ['moth_dust', 3], ['umbrite_bar', 2]);
loose('stormplume_wings', 1, 'tinker', ['sporeveil_wings', 1], ['storm_plume', 1], ['noctrium_bar', 3], ['feather', 4]);
loose('prismglass_wings', 1, 'tinker', ['stormplume_wings', 1], ['prism_heart', 1], ['prism_bar', 3], ['shard', 4]);
loose('prismglass_wings', 1, 'tinker', ['seraph_vane', 1], ['prism_bar', 4], ['shard', 4]);
loose('solar_cairn_wings', 1, 'tinker', ['prismglass_wings', 1], ['cairn_heart', 1], ['eclipse_bar', 4], ['moon_sliver', 3]);
loose('solar_cairn_wings', 1, 'tinker', ['solar_pinion', 1], ['eclipse_bar', 4], ['moon_sliver', 4]);
loose('grit_sash', 1, 'tinker', ['hide', 3], ['ember_dust', 4], ['gold_bar', 2]);
loose('eclipse_veil', 1, 'tinker', ['grit_sash', 1], ['shadow_cloak', 1], ['eclipse_bar', 3], ['moon_sliver', 4]);
loose('eclipse_veil', 1, 'tinker', ['abyssal_heart', 1], ['eclipse_bar', 3], ['moon_sliver', 4]);
loose('prism_blink', 1, 'tinker', ['eclipse_veil', 1], ['prism_heart', 1], ['prism_bar', 3]);
loose('root_tether', 1, 'tinker', ['heartroot', 1], ['fiber', 5], ['iron_bar', 3]);
loose('prism_tether', 1, 'tinker', ['root_tether', 1], ['aether_bar', 3], ['shard', 3], ['weave', 2]);
// ---- signature weapon archetypes & relic fusions ----
loose('woodland_cleaver', 1, 'anvil', ['iron_sword', 1], ['heartroot', 1], ['thorn', 4]);
loose('seam_breaker', 1, 'tinker', ['woodland_cleaver', 1], ['scorched_core', 1], ['warden_sigil', 1], ['umbrite_bar', 4]);
loose('solstice_halberd', 1, 'tinker', ['seam_breaker', 1], ['cairn_heart', 1], ['eclipse_bar', 5]);
loose('sand_chakram', 1, 'tinker', ['scorched_core', 1], ['cinder_bar', 4], ['gold_bar', 3]);
loose('gale_greatbow', 1, 'tinker', ['noctrium_bow', 1], ['storm_plume', 1], ['feather', 6]);
loose('prism_crossbow', 1, 'tinker', ['prism_bow', 1], ['prism_heart', 1], ['shard', 6]);
loose('lunar_longbow', 1, 'tinker', ['gale_greatbow', 1], ['eclipse_ember', 1], ['eclipse_bar', 4], ['moon_sliver', 3]);
loose('spore_well_staff', 1, 'runeloom', ['umbrite_staff', 1], ['queen_spore', 1], ['spore_sac', 4]);
loose('tempest_arc_focus', 1, 'runeloom', ['aether_staff', 1], ['storm_plume', 1], ['rift_scale', 4]);
loose('prism_star_focus', 1, 'tinker', ['tempest_arc_focus', 1], ['prism_heart', 1], ['cairn_heart', 1]);
loose('thorn_lash', 1, 'tinker', ['heartroot', 1], ['fiber', 3], ['lumenite', 2], ['thorn', 3]);
loose('prism_lash', 1, 'tinker', ['thorn_lash', 1], ['prism_heart', 1], ['eclipse_ember', 1], ['weave', 4]);
// ---- diegetic 3D arena-craft structures ----
loose('hearth_brazier', 1, 'workbench', ['cobble', 4], ['coal', 2], ['iron_bar', 2]);
loose('whetstone_post', 1, 'anvil', ['iron_bar', 4], ['flint', 3], ['#log', 2]);
loose('resonance_pylon', 1, 'runeloom', ['mana_crystal', 3], ['lumenite', 2], ['stone_bricks', 4]);
loose('updraft_pad', 2, 'tinker', ['spore_sac', 2], ['gel', 2], ['feather', 3], ['iron_bar', 2]);
// ---- faction defense structures & masterwork gear (Householders vs. Sand-Country) ----
loose('ward_turret', 1, 'runeloom', ['lumenite', 3], ['stone_bricks', 3], ['warden_sigil', 1], ['mana_crystal', 2]);
loose('ash_mine', 3, 'tinker', ['ash_token', 2], ['ember_dust', 4], ['cinder_bar', 2]);
loose('house_ward_charm', 1, 'tinker', ['wardens_aegis', 1], ['soul_reliquary', 1], ['gold_bar', 4]);
loose('ash_pyre_charm', 1, 'tinker', ['maw_fang', 1], ['ash_token', 4], ['cinder_bar', 4]);
loose('ward_aegis_blade', 1, 'tinker', ['lumenite_sword', 1], ['warden_sigil', 1], ['gold_bar', 4]);
loose('ash_cinder_bow', 1, 'tinker', ['cinder_bow', 1], ['scorched_core', 1], ['ash_token', 4]);
loose('warband_horn', 1, 'tinker', ['ash_token', 4], ['ember_dust', 3], ['gold_bar', 2]);
loose('prism_refractor', 1, 'runeloom', ['prism_bar', 4], ['mana_crystal', 5]);
loose('sentry_totem_rod', 1, 'runeloom', ['lumenite', 4], ['star_shard', 2]);
loose('town_pylon', 1, 'tinker', ['lumenite_block', 1], ['gold_bar', 3], ['mana_crystal', 3], ['stone_bricks', 2]);
// ---- grand endgame apex fusion weapons ----
loose('world_breaker', 1, 'tinker', ['solstice_halberd', 1], ['ward_aegis_blade', 1], ['cairn_heart', 1], ['elder_knight_remains', 1]);
loose('sky_weaver_bow', 1, 'tinker', ['lunar_longbow', 1], ['prism_crossbow', 1], ['ash_cinder_bow', 1], ['cairn_heart', 1]);
loose('nova_conduit', 1, 'tinker', ['prism_star_focus', 1], ['spore_well_staff', 1], ['tempest_arc_focus', 1]);
loose('sovereign_lash', 1, 'tinker', ['prism_lash', 1], ['cairn_heart', 1], ['sovereign_light', 1]);
// ---- hardmode seam-forged mythic recipes (post-Kankāl seam_essence) ----
loose('seam_elixir', 2, 'runeloom', ['seam_essence', 2], ['greater_salve', 1], ['glow_broth', 1]);
loose('blink_shard', 1, 'tinker', ['recall_stone', 1], ['seam_essence', 6], ['prism_heart', 1]);
loose('blink_shard', 1, 'tinker', ['abyssal_heart', 1], ['seam_essence', 4], ['prism_bar', 2]);
loose('halo_scepter', 1, 'runeloom', ['seam_essence', 3], ['prism_bar', 3], ['gold_bar', 3]);
loose('seeker_harp', 1, 'runeloom', ['seam_essence', 4], ['storm_plume', 1], ['aether_bar', 4]);
loose('splitter_glaive', 1, 'tinker', ['sand_chakram', 1], ['seam_essence', 4], ['umbrite_bar', 4]);
loose('ember_flail', 1, 'anvil', ['scorched_core', 1], ['cinder_bar', 5], ['iron_bar', 3]);
loose('void_harpoon', 1, 'tinker', ['root_tether', 1], ['lumenite', 4], ['iron_bar', 4]);
loose('vampire_fang', 1, 'tinker', ['seam_essence', 4], ['frost_fang', 4], ['heart_locket', 1]);
loose('berserk_heart', 1, 'tinker', ['seam_essence', 6], ['scorched_core', 1], ['duelists_sigil', 1]);
loose('relic_pedestal', 1, 'tinker', ['gilded_bricks', 2], ['gold_bar', 2], ['mana_crystal', 2]);
loose('seam_beacon', 1, 'tinker', ['seam_essence', 3], ['gilded_bricks', 3], ['prism_crystal', 3]);
loose('trial_altar', 1, 'anvil', ['stone_bricks', 3], ['gold_bar', 2], ['mana_crystal', 2], ['lumenite', 2]);
loose('eclipse_cleaver', 1, 'tinker', ['seam_essence', 3], ['eclipse_bar', 3], ['moon_sliver', 2], ['eclipse_shard', 1]);
loose('eclipse_cleaver', 1, 'tinker', ['abyssal_heart', 1], ['eclipse_bar', 4], ['moon_sliver', 4]);
loose('ash_hound_whistle', 1, 'tinker', ['scorched_core', 1], ['cinder_bar', 4], ['hide', 4]);
loose('cloud_strider_bridle', 1, 'tinker', ['storm_plume', 1], ['aether_bar', 4], ['feather', 4]);
loose('astral_hoverboard', 1, 'tinker', ['seam_essence', 3], ['star_shard', 3], ['prism_bar', 3]);
loose('starfall_blade', 1, 'anvil', ['star_shard', 3], ['aether_bar', 4], ['gold_bar', 2]);
loose('comet_bow', 1, 'runeloom', ['star_shard', 3], ['aether_bar', 3], ['feather', 3]);
// ---- 3D Echo Companions & Sky-Cable Zipline Posts ----
loose('zipline_post', 2, 'anvil', ['iron_bar', 4], ['gold_bar', 2], ['mana_crystal', 2]);
loose('wisp_lantern_echo', 1, 'runeloom', ['torch', 4], ['gold_bar', 2], ['mana_crystal', 2]);
loose('spore_sprite_echo', 1, 'runeloom', ['spore_sac', 3], ['umbrite_bar', 2], ['moth_dust', 3]);
loose('storm_owl_echo', 1, 'runeloom', ['storm_plume', 1], ['aether_bar', 4], ['feather', 4]);
loose('prism_seraph_echo', 1, 'runeloom', ['prism_heart', 1], ['prism_bar', 4], ['star_shard', 2]);
loose('prism_seraph_echo', 1, 'runeloom', ['seraph_vane', 1], ['prism_bar', 3], ['star_shard', 2]);
loose('cleft_moon_echo', 1, 'tinker', ['seam_essence', 3], ['eclipse_bar', 2], ['moon_sliver', 2], ['star_shard', 2]);
loose('cleft_moon_echo', 1, 'tinker', ['abyssal_heart', 1], ['eclipse_bar', 3], ['star_shard', 2]);
// ---- 6 New Sculpted 3D Hero Weapon Families ----
loose('thorn_fangs', 1, 'anvil', ['heartroot', 1], ['iron_bar', 4], ['fiber', 4]);
loose('ashen_katana', 1, 'anvil', ['scorched_core', 1], ['cinder_bar', 5], ['gold_bar', 2]);
loose('spore_grimoire', 1, 'runeloom', ['spore_sac', 3], ['umbrite_bar', 3], ['moth_dust', 3]);
loose('hollow_scythe', 1, 'anvil', ['queen_spore', 1], ['umbrite_bar', 5], ['bone', 3]);
loose('veil_odachi', 1, 'tinker', ['ashen_katana', 1], ['seam_essence', 4], ['noctrium_bar', 4]);
loose('astral_codex', 1, 'runeloom', ['spore_grimoire', 1], ['star_shard', 4], ['aether_bar', 4]);
loose('prism_raillance', 1, 'tinker', ['prism_heart', 1], ['prism_bar', 4], ['mana_crystal', 4]);
loose('seam_reaper', 1, 'tinker', ['hollow_scythe', 1], ['seam_essence', 4], ['eclipse_bar', 4]);
loose('eclipse_fangs', 1, 'tinker', ['thorn_fangs', 1], ['eclipse_shard', 1], ['eclipse_bar', 6]);
loose('solstice_lance', 1, 'tinker', ['prism_raillance', 1], ['cairn_heart', 1], ['seam_essence', 6]);
loose('tempest_halberd', 1, 'tinker', ['solstice_halberd', 1], ['storm_plume', 2], ['seam_essence', 6]);
// ---- 4 Weapon-Agnostic Sculpted 3D Hero Armor Sets ----
loose('skydancer_0', 1, 'anvil', ['storm_plume', 1], ['aether_bar', 4], ['feather', 4]);
loose('skydancer_1', 1, 'anvil', ['storm_plume', 1], ['aether_bar', 5], ['gold_bar', 3]);
loose('skydancer_2', 1, 'anvil', ['aether_bar', 4], ['feather', 3], ['gold_bar', 2]);
loose('stormcaller_0', 1, 'runeloom', ['storm_plume', 1], ['prism_bar', 4], ['mana_crystal', 4]);
loose('stormcaller_1', 1, 'runeloom', ['prism_heart', 1], ['prism_bar', 5], ['mana_crystal', 3]);
loose('stormcaller_2', 1, 'runeloom', ['prism_bar', 4], ['aether_bar', 3], ['mana_crystal', 2]);
loose('duelist_0', 1, 'tinker', ['seam_essence', 2], ['eclipse_bar', 3], ['moon_sliver', 3]);
loose('duelist_1', 1, 'tinker', ['seam_essence', 3], ['eclipse_bar', 5], ['eclipse_shard', 1]);
loose('duelist_2', 1, 'tinker', ['seam_essence', 3], ['eclipse_bar', 4], ['moon_sliver', 2]);
loose('crucible_0', 1, 'tinker', ['seam_essence', 3], ['cinder_bar', 4], ['gold_bar', 2]);
loose('crucible_1', 1, 'tinker', ['cairn_heart', 1], ['cinder_bar', 5], ['seam_essence', 3]);
loose('crucible_2', 1, 'tinker', ['seam_essence', 3], ['cinder_bar', 4], ['eclipse_bar', 2]);
// ---- 5 build-defining endgame relic accessory recipes (<= 9 grid cells each) ----
loose('wind_band', 1, 'anvil', ['feather', 3], ['gold_bar', 2], ['umbrite_bar', 2], ['moth_dust', 1]);
loose('blood_chalice', 1, 'tinker', ['vampire_fang', 1], ['heart_locket', 1], ['seam_essence', 3], ['cinder_bar', 3]);
loose('storm_capacitor', 1, 'tinker', ['storm_plume', 1], ['aether_bar', 3], ['seam_essence', 3], ['mana_crystal', 2]);
loose('frost_lens', 1, 'runeloom', ['frost_fang', 2], ['lumenite', 2], ['prism_bar', 2], ['glass', 1], ['mana_crystal', 2]);
loose('seam_heart', 1, 'tinker', ['soul_reliquary', 1], ['seam_essence', 4], ['prism_heart', 1], ['eclipse_bar', 2]);
// ---- 6 endgame boss-prep combat flasks (<= 9 grid cells each) ----
loose('flask_resonance', 2, 'runeloom', ['greater_tonic', 1], ['moth_dust', 2], ['lumenite', 1], ['mana_crystal', 2]);
loose('flask_gale', 2, 'workbench', ['swiftroot', 1], ['feather', 3], ['rift_scale', 1], ['moth_dust', 1]);
loose('flask_aegis', 2, 'tinker', ['ironbark', 1], ['lumenite', 1], ['umbrite_bar', 1], ['chitin', 2]);
loose('flask_crit', 2, 'runeloom', ['ember_dust', 2], ['frost_fang', 2], ['shard', 2], ['seam_essence', 1]);
loose('flask_starlight', 2, 'runeloom', ['greater_tonic', 1], ['star_shard', 2], ['glow_broth', 1], ['aether_bar', 1]);
loose('flask_voidward', 2, 'tinker', ['greater_salve', 1], ['seam_essence', 2], ['moon_sliver', 2], ['spore_sac', 1]);

// ---- tier gear ----
const HELM = ['MMM', 'M M'], CHEST = ['M M', 'MMM', 'MMM'], LEGS = ['MMM', 'M M', 'M M'];
const HELM_X = ['XMX', 'M M'], CHEST_X = ['X X', 'MMM', 'MXM'], LEGS_X = ['MXM', 'M M', 'X X'];
const STYLE_X: Record<string, string> = { ranged: 'hide', magic: 'weave', summon: 'bone' };
TIERS.forEach((t, ti) => {
  const st = t.station, M = t.mat;
  shaped(`${t.key}_pickaxe`, 1, st, ['MMM', ' S ', ' S '], { M, S: 'stick' });
  shaped(`${t.key}_axe`, 1, st, ['MM', 'MS', ' S'], { M, S: 'stick' });
  shaped(`${t.key}_shovel`, 1, st, ['M', 'S', 'S'], { M, S: 'stick' });
  shaped(`${t.key}_sword`, 1, st, ['M', 'M', 'S'], { M, S: 'stick' });
  shaped(`${t.key}_bow`, 1, st, [' MF', 'S F', ' MF'], { M, S: 'stick', F: 'fiber' });
  if (ti < 2) return;
  shaped(`${t.key}_staff`, 1, 'runeloom', [' MC', ' SM', 'S  '], { M, S: 'stick', C: 'mana_crystal' });
  shaped(`${t.key}_totem`, 1, 'runeloom', ['EME', ' S ', ' S '], { M, S: 'stick', E: 'effigy' });
  for (const s of STYLES) {
    const station = s === 'melee' || s === 'ranged' ? 'anvil' : 'runeloom';
    if (s === 'melee') {
      shaped(`${t.key}_${s}_0`, 1, station, HELM, { M }); shaped(`${t.key}_${s}_1`, 1, station, CHEST, { M }); shaped(`${t.key}_${s}_2`, 1, station, LEGS, { M });
    } else {
      const X = STYLE_X[s];
      shaped(`${t.key}_${s}_0`, 1, station, HELM_X, { M, X }); shaped(`${t.key}_${s}_1`, 1, station, CHEST_X, { M, X }); shaped(`${t.key}_${s}_2`, 1, station, LEGS_X, { M, X });
    }
  }
});

export const RECIPES = R;

export const SMELTS: Smelt[] = [
  { in: 'iron_ore', out: 'iron_bar', n: 1, time: 8, forge: 1 }, { in: 'gold_ore', out: 'gold_bar', n: 1, time: 8, forge: 1 },
  { in: 'sand', out: 'glass', n: 1, time: 5, forge: 1 }, { in: 'cobble', out: 'stone', n: 1, time: 5, forge: 1 }, { in: 'clay', out: 'bricks', n: 1, time: 6, forge: 1 },
  { in: 'raw_meat', out: 'cooked_meat', n: 1, time: 5, forge: 1 }, { in: 'raw_fish', out: 'cooked_fish', n: 1, time: 4, forge: 1 },
  { in: '#log', out: 'coal', n: 1, time: 6, forge: 1 },
  { in: 'cindrite_ore', out: 'cinder_bar', n: 1, time: 10, forge: 2 }, { in: 'umbrite_ore', out: 'umbrite_bar', n: 1, time: 10, forge: 2 },
  { in: 'noctrium_ore', out: 'noctrium_bar', n: 1, time: 12, forge: 3 }, { in: 'aetherium_ore', out: 'aether_bar', n: 1, time: 12, forge: 3 },
  { in: 'prismite_ore', out: 'prism_bar', n: 1, time: 14, forge: 4 }, { in: 'eclipsium_ore', out: 'eclipse_bar', n: 1, time: 16, forge: 5 },
];
export const STATION_NAMES: Record<string, string> = { hand: 'Hand', workbench: 'Workbench', anvil: 'Anvil', runeloom: 'Line Frame', tinker: 'Joining Bench' };
