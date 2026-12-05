// The tiles that may glow (docs/art/TEXTURES.md section 7): things that are light in the world. Every other tile is
// drawn without glow whatever its block's light value, which stays data the server reads.
export const GLOW_TILES: ReadonlySet<string> = new Set([
  'lava', 'torch', 'great_fire', 'lantern', 'furnace_front_lit', 'emberforge_front', 'voidkiln_front', 'crucible_front',
  'eclforge_front', 'mana_ore', 'lumenite_ore', 'lumenite_block', 'eclipsium_ore', 'crystal_cyan', 'crystal_violet',
  'crystal_amber', 'prism_crystal', 'glowshroom', 'lumen_frond', 'gloomcap_teal', 'gloomcap_violet', 'sporelamp',
  'star_leaves', 'hollow_portal', 'rift_portal',
]);
