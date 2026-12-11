// Item table. Hand-written entries plus gear generated from the tier table, so a new
// material tier is one line in TIERS and every tool, weapon and armour piece follows.
import { tx } from '../core/text';
import { BLOCKS, ToolKind } from './blocks';

export type Style = 'melee' | 'ranged' | 'magic' | 'summon';
export type StatKey = 'melee' | 'ranged' | 'magic' | 'summon' | 'dmg' | 'crit' | 'def' | 'hp' | 'mana' | 'manaRegen' | 'regen' | 'speed' | 'jump'
  | 'minions' | 'mining' | 'atkSpeed' | 'knockRes' | 'pickup' | 'extraJump' | 'noFall' | 'thorns' | 'dodge' | 'luck' | 'swim' | 'reach';
export type Stats = Partial<Record<StatKey, number>>;

export interface IconSpec { t: string; a: number; b?: number; c?: number }
export interface ItemDef {
  key: string; name: string; stack: number; rarity: number; icon: IconSpec | null;
  block?: number;
  tool?: { kind: ToolKind; speed: number; power: number };
  weapon?: { style: Style; dmg: number; rate: number; knock: number; reach?: number; proj?: string; mana?: number; ammo?: boolean; minion?: string; projSpeed?: number };
  armor?: { slot: 0 | 1 | 2; set: string };
  acc?: boolean;
  stats?: Stats;
  food?: number; heal?: number; restoreMana?: number; buff?: [key: string, seconds: number];
  fuel?: number; ammoDmg?: number;
  use?: string;        // special right-click action
  tier?: number; desc?: string; tags?: string[];
}

export interface Tier { key: string; name: string; mat: string; color: number; speed: number; power: number; dmg: number; def: number; rar: number; station: string;
  names: [sword: string, bow: string, staff: string, totem: string]; minion: string;
  trim?: number }   // second colour for edges, guards and bands, so close-hued tiers stay distinguishable
export const TIERS: Tier[] = [
  { key: 'wood', name: 'Wooden', mat: '#planks', color: 0xb88a4e, speed: 2, power: 1, dmg: 4, def: 0, rar: 0, station: 'workbench', names: ['Wooden Sword', 'Wooden Bow', '', ''], minion: '' },
  { key: 'stone', name: 'Stone', mat: 'cobble', color: 0x8b8f96, speed: 4, power: 2, dmg: 6, def: 0, rar: 0, station: 'workbench', names: ['Stone Sword', 'Stone Bow', '', ''], minion: '' },
  { key: 'iron', name: 'Iron', mat: 'iron_bar', color: 0xd4d6dc, speed: 6, power: 3, dmg: 9, def: 2, rar: 1, station: 'anvil', names: ['Iron Sword', 'Iron Bow', 'Iron Staff', 'Iron Totem'], minion: 'm_thornling' },
  { key: 'lumenite', name: 'Hīrak', mat: 'lumenite', color: 0x4fe6e0, speed: 8, power: 4, dmg: 13, def: 3, rar: 2, station: 'anvil', names: ['Hīrak Sword', 'Hīrak Bow', 'Hīrak Staff', 'Hīrak Totem'], minion: 'm_wisp' },
  { key: 'cinder', name: 'Jalit', mat: 'cinder_bar', color: 0xff7a2a, speed: 10, power: 5, dmg: 18, def: 4, rar: 2, station: 'anvil', names: ['Jalit Sword', 'Jalit Bow', 'Jalit Staff', 'Jalit Totem'], minion: 'm_brazier' },
  { key: 'umbrite', name: 'Antar', mat: 'umbrite_bar', color: 0x9a5af0, speed: 12, power: 6, dmg: 24, def: 5, rar: 3, station: 'anvil', names: ['Antar Sword', 'Antar Bow', 'Antar Staff', 'Antar Totem'], minion: 'm_shade', trim: 0xd8a0ff },
  { key: 'noctrium', name: 'Tala', mat: 'noctrium_bar', color: 0x1f9e8a, speed: 14, power: 7, dmg: 31, def: 6, rar: 3, station: 'anvil', names: ['Tala Sword', 'Tala Bow', 'Tala Staff', 'Tala Totem'], minion: 'm_mycelid', trim: 0xb6ff8a },
  { key: 'aether', name: 'Ākās', mat: 'aether_bar', color: 0x4fb6f6, speed: 16, power: 8, dmg: 40, def: 8, rar: 4, station: 'anvil', names: ['Ākās Sword', 'Ākās Bow', 'Ākās Staff', 'Ākās Totem'], minion: 'm_zephyr', trim: 0xffffff },
  { key: 'prism', name: 'Patik', mat: 'prism_bar', color: 0xf6a0f0, speed: 19, power: 9, dmg: 51, def: 10, rar: 4, station: 'anvil', names: ['Patik Sword', 'Patik Bow', 'Patik Staff', 'Patik Totem'], minion: 'm_shardling' },
  { key: 'eclipse', name: 'Gahan', mat: 'eclipse_bar', color: 0x7a3ad0, speed: 23, power: 10, dmg: 66, def: 12, rar: 5, station: 'anvil', names: ['Gahan Sword', 'Gahan Bow', 'Gahan Staff', 'Gahan Totem'], minion: 'm_moon', trim: 0xffb45a },
];

export const STYLES: Style[] = ['melee', 'ranged', 'magic', 'summon'];
export const STYLE_INFO: Record<Style, { set: string; pieces: [string, string, string]; icons: [string, string, string]; accent: number; defMul: number; label: string }> = {
  melee: { set: 'Plate', pieces: ['Helm', 'Cuirass', 'Greaves'], icons: ['helm', 'chest', 'legs'], accent: 0x8a8e96, defMul: 1, label: 'Melee' },
  ranged: { set: 'Leather', pieces: ['Hood', 'Jerkin', 'Leggings'], icons: ['hood', 'jerkin', 'legs'], accent: 0x8a5f34, defMul: 0.8, label: 'Ranged' },
  magic: { set: 'Cloth', pieces: ['Circlet', 'Robe', 'Skirt'], icons: ['circlet', 'robe', 'skirt'], accent: 0x6a4ab8, defMul: 0.6, label: 'Crystal-work' },
  summon: { set: 'Harness', pieces: ['Mask', 'Mantle', 'Wraps'], icons: ['mask', 'mantle', 'wraps'], accent: 0x2f8a7a, defMul: 0.6, label: 'Totem' },
};
export const RARITY = [
  { name: 'Surface', color: '#e9e4d6' }, { name: 'Upper', color: '#7fd66b' }, { name: 'Deep', color: '#5aa9ff' }, { name: 'Hollow', color: '#c07bff' },
  { name: 'Island', color: '#ffa13c' }, { name: 'Floor', color: '#ff5f8a' }, { name: 'Old', color: '#ffe27a' },
];

const L: ItemDef[] = [];
const add = (key: string, name: string, icon: IconSpec, o: Partial<ItemDef> = {}): void => { L.push({ key, name, stack: 99, rarity: 0, icon, ...o }); };
const mat = (key: string, name: string, t: string, a: number, b: number | undefined, rarity = 0, c?: number): void => add(key, name, { t, a, b, c }, { rarity });

// ---- materials ----
mat('stick', 'Stick', 'stick', 0x9a6a3a, undefined);
L[L.length - 1].fuel = 5;
mat('coal', 'Coal', 'chunk', 0x2a2a32, 0x55555f); L[L.length - 1].fuel = 80;
mat('flint', 'Flint', 'chunk', 0x4a4e5a, 0x8a8e9a);
mat('fiber', 'Plant Fiber', 'fiber', 0x9ac86a, 0x5f8a3a);
mat('feather', 'Feather', 'feather', 0xf0f0f6, 0xb8b8c6);
mat('hide', 'Hide', 'hide', 0xa8703c, 0x6a4420);
mat('bone', 'Bone', 'bone', 0xece6d2, 0xb0a890);
mat('iron_bar', 'Iron Bar', 'ingot', 0xd4d6dc, undefined);
mat('gold_bar', 'Gold Bar', 'ingot', 0xf4cb3a, undefined, 1);
mat('lumenite', 'Hīrak', 'gem', 0x4fe6e0, undefined, 2);
mat('mana_crystal', 'Crystal', 'gem', 0x4f86f6, undefined, 1);
mat('cinder_bar', 'Jalit Bar', 'ingot', 0xff7a2a, undefined, 2);
mat('umbrite_bar', 'Antar Bar', 'ingot', 0x9a5af0, undefined, 3, 0xd8a0ff);
mat('noctrium_bar', 'Tala Bar', 'ingot', 0x1f9e8a, undefined, 3, 0xb6ff8a);
mat('aether_bar', 'Ākās Bar', 'ingot', 0x4fb6f6, undefined, 4, 0xffffff);
mat('prism_bar', 'Patik Bar', 'ingot', 0xf6a0f0, undefined, 4);
mat('eclipse_bar', 'Gahan Bar', 'ingot', 0x7a3ad0, undefined, 5, 0xffb45a);
mat('weave', 'Crystal Fiber', 'cloth', 0x6a4ab8, 0xc8a0ff, 1);
mat('effigy', 'Carved Bone', 'idol', 0xece6d2, 0x2f8a7a, 1);
// creature drops
mat('gel', 'Jelly', 'orb', 0x7ad6a0, 0x3f8a5a);
mat('thorn', 'Thorn', 'fang', 0x6a8a3a, 0x3a5a1a);
mat('shade_essence', 'Shade Flesh', 'orb', 0x5a4a8a, 0x1a1430, 1);
mat('ember_dust', 'Ember Dust', 'dust', 0xff8a2a, 0xffe06a, 1); L[L.length - 1].fuel = 160;
mat('chitin', 'Stone Scale', 'scale', 0x6a5a4a, 0x3a2e24);
mat('frost_fang', 'Vaka Tooth', 'fang', 0xcfeaff, 0x7ab0e0, 1);
mat('bog_pearl', 'Lees Lump', 'orb', 0x9ab86a, 0x4a6a3a, 1);
mat('rust_core', 'Rust Lump', 'gear', 0xb8623a, 0x5a3a2a, 1);
mat('spore_sac', 'Spore Sac', 'orb', 0x8af0d8, 0x3f8f86, 2);
mat('moth_dust', 'Moth Dust', 'dust', 0xc8a0ff, 0xf0e0ff, 2);
mat('rift_scale', 'Vihanga Scale', 'scale', 0x9ab6ff, 0x4a5ab0, 3);
mat('shard', 'Shard', 'gem', 0xf4f0ff, undefined, 3);
mat('ash_token', 'Mūda', 'coin', 0x8a8a92, 0x4a4a52, 1);
mat('moon_sliver', 'Moon Sliver', 'fang', 0xfff0d0, 0xd0b070, 3);
// boss drops
mat('heartroot', 'Vanahar Remains', 'root', 0x6ae05a, 0x8a5f3c, 2);
mat('scorched_core', 'Maruhar Remains', 'orb', 0xff7a2a, 0x5a1a0a, 3);
mat('warden_sigil', 'Kankāl Remains', 'sigil', 0x6ab8f6, 0x2a3a5a, 3);
mat('queen_spore', 'Guhamāt Remains', 'orb', 0x4ae6b8, 0x6a3f9a, 4);
mat('storm_plume', 'Jīmūt Remains', 'feather', 0x9ab6ff, 0xf4f8ff, 4);
mat('prism_heart', 'Ratan Remains', 'gem', 0xf4f0ff, undefined, 5);
mat('eclipse_ember', 'Kuranga Remains', 'dust', 0xd86af6, 0x2a0a3a, 5);
mat('cairn_heart', 'Nihān Remains', 'gem', 0xffd27a, undefined, 6);
// boss trophies (collectible sanctuary relics dropped by the 8 Story Bosses & 5 Endgame Domain Bosses)
mat('trophy_colossus', 'Vanahar Iron-Horn Trophy', 'helm', 0x7fd66b, 0x3b8c3c, 4);
mat('trophy_maw', 'Maruhar Serpent-Fang Trophy', 'fang', 0xffa13c, 0xe64818, 4);
mat('trophy_warden', 'Kankāl Bone-Crest Trophy', 'shield', 0x5aa9ff, 0xd8b44a, 4);
mat('trophy_sporemother', 'Guhamāt Mire-Skull Trophy', 'mask', 0x72f2c8, 0xb86cff, 4);
mat('trophy_regent', 'Jīmūt Tidal-Trident Trophy', 'lance', 0x74c8ff, 0xfff0a0, 4);
mat('trophy_luminarch', 'Ratan Prism-Shard Trophy', 'gem', 0xf06ce4, 0x5cc8ff, 5);
mat('trophy_hart', 'Kuranga Antler-Crown Trophy', 'crown', 0xc86aff, 0xffe8c8, 5);
mat('trophy_sovereign', 'Nihān Ember-Mask Trophy', 'mask', 0xffd86b, 0xff8a38, 5);
mat('trophy_eclipse', 'Cleft-Moon Blade Trophy', 'greatsword', 0xd83a7c, 0xffb848, 5);
mat('trophy_tempest', 'Vajra-Jīmūt Halberd Trophy', 'halberd', 0x5ce0ff, 0xc4f4ff, 5);
mat('trophy_glacies', 'Glacies Frost-Spire Trophy', 'focus', 0x7eeeff, 0x5898ff, 5);
mat('trophy_ignis', 'Ignis Solar-Halo Trophy', 'chakram', 0xff9830, 0xffe478, 6);
mat('trophy_void', 'Kāla-Nāsa Night-Crown Trophy', 'crown', 0x9c7eff, 0x9ce2ff, 6);
for (const i of L) if (i.key.startsWith('trophy_')) { i.stack = 1; i.tags = ['trophy', 'relic']; }
// optional side-boss & endgame wing cores
mat('harrier_pinion', 'Vāyuha Pinion', 'feather', 0xe6a842, 0xffd27a, 3);
mat('seraph_vane', 'Marīci Vane', 'feather', 0xf6a0f0, 0x5ab8ff, 5);
mat('abyssal_heart', 'Kālarātri Heart', 'orb', 0xe02868, 0x7a1aff, 6);
mat('solar_pinion', 'Sūryānt Pinion', 'feather', 0xffc83c, 0xfff8d6, 6);
// hardmode awakened essence (drops after boss:3 Kankāl is defeated)
mat('seam_essence', 'Seam Essence', 'gem', 0x5ab8ff, 0xc07bff, 4);
// found in old stores (docs/world/play/plan.md A.2)
mat('pot_crystal', 'Crystal Jar', 'jar', 0x4f86f6, 0xa8623c, 2);
mat('star_shard', 'Fallen Star Shard', 'gem', 0x6ce8ff, 0xffe27a, 4);
// the raw remains of the nine older animals (docs/rpg/DESIGN.md 8.3), and what a held night leaves in a great stone (11.3);
// part 1 adds them with no source, so the benches and fitted stones can take them before the animals and stones come
mat('elder_shade_remains', 'Mahatam Remains', 'orb', 0x3a2e5a, 0x120c20, 3);
mat('elder_lurker_remains', 'Mahakaddam Remains', 'root', 0x5a6a3a, 0x2a2014, 3);
mat('elder_gnawer_remains', 'Dressed Plate', 'scale', 0x9a9690, 0x4a463e, 3);
mat('elder_knight_remains', 'Grown Edge', 'fang', 0x8af0d8, 0x2a4a44, 4);
mat('elder_stalker_remains', 'Mahavak Remains', 'fang', 0xe6f4ff, 0x6a90b8, 3);
mat('elder_thorn_remains', 'Mahakantak Remains', 'root', 0x6ae05a, 0x3a5a1a, 4);
mat('elder_bat_remains', 'Mahajat Remains', 'feather', 0x8a4a3a, 0x3a1a14, 4);
mat('elder_ray_remains', 'Broad Scale', 'scale', 0xc8d6ff, 0x5a6ac0, 5);
mat('elder_shard_remains', 'Spire Crystal', 'gem', 0xf4f0ff, 0x9ab6ff, 5);
for (const i of L) if (i.key.startsWith('elder_') && i.key.endsWith('_remains')) { i.stack = 16; i.tags = ['remains', 'elder']; }
mat('spent_charge', 'Spent Charge', 'dust', 0xb8a890, 0x4a3a2a, 6); L[L.length - 1].stack = 1;
// raw feeder remains (1.3): a carrier draws feeders, and a bench takes them as a quench
for (const k of ['gel', 'thorn', 'shade_essence', 'chitin', 'frost_fang', 'bog_pearl', 'rust_core', 'spore_sac', 'moth_dust', 'rift_scale', 'shard', 'moon_sliver']) { const i = L.find((q) => q.key === k)!; i.tags = [...(i.tags ?? []), 'remains']; }

// ---- food and consumables ----
add('apple', 'Apple', { t: 'fruit', a: 0xd83a32, b: 0x4a9a3c }, { food: 4 });
add('berries', 'Wild Berries', { t: 'berries', a: 0xd8344a, b: 0x3f8a3a }, { food: 2 });
add('raw_meat', 'Raw Meat', { t: 'meat', a: 0xd86a6a, b: 0xf0d0c0 }, { food: 3 });
add('cooked_meat', 'Roast Meat', { t: 'meat', a: 0x9a5a2a, b: 0xe0c8a0 }, { food: 9 });
add('raw_fish', 'Raw Fish', { t: 'fish', a: 0x6ab8d8, b: 0xd0e8f0 }, { food: 2 });
add('cooked_fish', 'Roast Fish', { t: 'fish', a: 0xc8884a, b: 0xf0e0c0 }, { food: 7 });
add('stew', 'Mushroom Stew', { t: 'bowl', a: 0x9a6a44, b: 0x8a5f34 }, { food: 8, stack: 16 });
add('glow_broth', 'Fungus Broth', { t: 'bowl', a: 0x3fe6c8, b: 0x4a5a6a }, { food: 10, restoreMana: 30, stack: 16, rarity: 2 });
add('skyfruit', 'Island Fruit', { t: 'fruit', a: 0x9ab6ff, b: 0x6fd8c0 }, { food: 6, heal: 10, rarity: 3 });
add('salve', 'Healing Salve', { t: 'flask', a: 0xe5544b }, { heal: 40, stack: 20, rarity: 1 });
add('greater_salve', 'Greater Salve', { t: 'flask', a: 0xff8a6a }, { heal: 100, stack: 20, rarity: 3 });
add('tonic', 'Tonic', { t: 'flask', a: 0x5aa9ff }, { restoreMana: 60, stack: 20, rarity: 1 });
add('greater_tonic', 'Greater Tonic', { t: 'flask', a: 0x9ac8ff }, { restoreMana: 150, stack: 20, rarity: 3 });
add('ironbark', 'Bark Draught', { t: 'flask', a: 0x8a6a3a }, { buff: ['ironbark', 180], stack: 20, rarity: 1 });
add('swiftroot', 'Flower Tea', { t: 'flask', a: 0x7fd66b }, { buff: ['swift', 180], stack: 20, rarity: 1 });
add('recall_stone', 'Recall Stone', { t: 'rune', a: 0x6ab8f6, b: 0x8a8e96 }, { stack: 1, rarity: 2, use: 'recall' });
add('seam_elixir', 'Seam Elixir', { t: 'flask', a: 0x5ab8ff, b: 0xc07bff }, { buff: ['awakened', 240], stack: 20, rarity: 4 });
// 6 craftable endgame boss-prep combat flasks
add('flask_resonance', 'Resonance Draught', { t: 'flask', a: 0xc07bff, b: 0x6ce8ff }, { buff: ['flask_resonance', 180], stack: 20, rarity: 4 });
add('flask_gale', 'Gale-Wing Tonic', { t: 'flask', a: 0x6ce8ff, b: 0xe6f8ff }, { buff: ['flask_gale', 180], stack: 20, rarity: 3 });
add('flask_aegis', 'Aegis Ironflask', { t: 'flask', a: 0xffc85a, b: 0x9aa4b8 }, { buff: ['flask_aegis', 180], stack: 20, rarity: 4 });
add('flask_crit', 'Crit-Edge Elixir', { t: 'flask', a: 0xff4c78, b: 0xffd27a }, { buff: ['flask_crit', 180], stack: 20, rarity: 4 });
add('flask_starlight', 'Starlight Flask', { t: 'flask', a: 0x5ab8ff, b: 0xffe27a }, { buff: ['flask_starlight', 180], stack: 20, rarity: 5 });
add('flask_voidward', 'Void-Ward Draught', { t: 'flask', a: 0x7a3ad0, b: 0xff5ce0 }, { buff: ['flask_voidward', 180], stack: 20, rarity: 5 });
add('warband_horn', 'Warband Horn', { t: 'whistle', a: 0xff8a2a, b: 0xf4cb3a, c: 0xffe06a }, { stack: 1, rarity: 4, use: 'warband' });
add('sentry_totem_rod', 'Sentry Totem Rod', { t: 'totem', a: 0x6ce8ff, b: 0x4fe6e0, c: 0xffe27a }, { stack: 1, rarity: 3, use: 'sentry' });
// ammo
add('arrow', 'Arrow', { t: 'arrow', a: 0xb8b8c0, b: 0x9a6a3a }, { ammoDmg: 2, tags: ['arrow'] });
add('barbed_arrow', 'Barbed Arrow', { t: 'arrow', a: 0xd4d6dc, b: 0x5a5a62 }, { ammoDmg: 5, rarity: 1, tags: ['arrow'] });
add('ember_arrow', 'Jalit Arrow', { t: 'arrow', a: 0xff7a2a, b: 0x5a3a2a }, { ammoDmg: 9, rarity: 2, tags: ['arrow'] });
add('void_arrow', 'Antar Arrow', { t: 'arrow', a: 0x9a5af0, b: 0x2a2040 }, { ammoDmg: 14, rarity: 3, tags: ['arrow'] });
add('prism_arrow', 'Patik Arrow', { t: 'arrow', a: 0xf6a0f0, b: 0xd0d0f0 }, { ammoDmg: 22, rarity: 4, tags: ['arrow'] });
// placers and summoning items
add('door', 'Door', { t: 'door', a: 0xa77a44 }, { stack: 16, use: 'door' });
add('hollow_gate_kit', 'Hollow Gate', { t: 'gate', a: 0x8a4af0, b: 0x1e1830 }, { stack: 1, rarity: 3, use: 'gate1' });
add('rift_gate_kit', 'Island Gate', { t: 'gate', a: 0xf6c64a, b: 0x6a6078 }, { stack: 1, rarity: 4, use: 'gate2' });
const summon = (n: number, key: string, name: string, t: string, a: number, b: number, rarity: number): void =>
  add(key, name, { t, a, b }, { stack: 20, rarity, use: 'summon' + n });
summon(1, 'verdant_idol', 'Vanahar Likeness', 'idol', 0x6ae05a, 0x8a5f3c, 1);
summon(2, 'sunken_lure', 'Maruhar Lure', 'lure', 0xf6b83a, 0xdcc88c, 2);
summon(3, 'warden_bell', 'Kankāl Bell', 'bell', 0x6ab8f6, 0x5a6274, 2);
summon(4, 'spore_censer', 'Guhamāt Smoker', 'censer', 0x4ae6b8, 0x3f4f5c, 3);
summon(5, 'storm_kite', 'Jīmūt Kite', 'kite', 0x9ab6ff, 0x4a5a8a, 3);
summon(6, 'prism_lens', 'Ratan Lens', 'lens', 0xf4f0ff, 0xb9b0d6, 4);
summon(7, 'eclipse_mask', 'Kuranga Mask', 'mask', 0xd86af6, 0x1e1830, 4);
summon(8, 'cairn_key', 'Cairn Key', 'key', 0xffd27a, 0x5a6274, 5);

// ---- accessories ----
const acc = (key: string, name: string, t: string, a: number, b: number, rarity: number, stats: Stats): void =>
  add(key, name, { t, a, b }, { stack: 1, rarity, acc: true, stats });
acc('strider_boots', 'Walking Boots', 'boots', 0xa8703c, 0xf0f0f6, 1, { speed: 0.12 });
acc('spring_anklet', 'Anklet', 'ring', 0xf4cb3a, 0x7ad6a0, 1, { jump: 0.2 });
acc('cloud_bottle', 'Cloud Bottle', 'flask', 0xdfeeff, 0xffffff, 2, { extraJump: 1 });
acc('feather_charm', 'Feather Charm', 'charm', 0xf0f0f6, 0xf4cb3a, 1, { noFall: 1 });
acc('bounding_boots', 'Spring Boots', 'boots', 0x7ad6a0, 0xf4cb3a, 2, { speed: 0.14, jump: 0.22 });
acc('gale_emblem', 'Cloud Emblem', 'charm', 0xdfeeff, 0x9ab6ff, 3, { extraJump: 1, noFall: 1 });
acc('skyrunner_treads', 'Cloud Treads', 'boots', 0x9ab6ff, 0xffffff, 4, { speed: 0.18, jump: 0.25, extraJump: 1, noFall: 1 });
acc('iron_bracer', 'Arm Guard', 'bracer', 0xd4d6dc, 0x8a5f34, 1, { def: 3 });
acc('briar_bracer', 'Thorned Guard', 'bracer', 0x6a8a3a, 0xd4d6dc, 2, { def: 4, thorns: 0.4 });
acc('warriors_band', 'Arm Ring', 'ring', 0xe5544b, 0xd4d6dc, 1, { melee: 0.08 });
acc('marksman_lens', 'Eyeglass', 'lens', 0x7fd66b, 0xf4cb3a, 1, { ranged: 0.08, crit: 0.04 });
acc('sages_ring', 'Crystal Ring', 'ring', 0x5aa9ff, 0xf4cb3a, 1, { magic: 0.08, mana: 20 });
acc('binders_whistle', 'Whistle', 'whistle', 0x2f8a7a, 0xece6d2, 2, { minions: 1 });
acc('duelists_sigil', 'Knuckle Band', 'sigil', 0xffa13c, 0xd4d6dc, 3, { dmg: 0.09, crit: 0.05 });
acc('heart_locket', 'Locket', 'amulet', 0xe5544b, 0xf4cb3a, 1, { hp: 20 });
acc('mana_charm', 'Crystal Charm', 'amulet', 0x5aa9ff, 0xd4d6dc, 1, { mana: 40 });
acc('soul_reliquary', 'Crystal Pendant', 'amulet', 0xc07bff, 0xf4cb3a, 3, { hp: 30, mana: 50, regen: 0.5, manaRegen: 2 });
acc('delvers_charm', 'Wrist Scale', 'charm', 0xf2c14e, 0x8b8f96, 1, { mining: 0.25 });
acc('magnet_shell', 'Shell', 'shell', 0xb8623a, 0xd4d6dc, 1, { pickup: 4 });
acc('tide_fins', 'Fins', 'boots', 0x3a84dc, 0x6ab8d8, 1, { swim: 0.6 });
acc('lucky_coin', 'Worn Coin', 'coin', 0xf4cb3a, 0xb8862a, 2, { luck: 0.25 });
acc('shadow_cloak', 'Dark Cloak', 'cloak', 0x3a2a5a, 0x9a5af0, 3, { dodge: 0.1 });
acc('reach_gauntlet', 'Long Glove', 'bracer', 0xf2c14e, 0x4a4e5a, 2, { reach: 1.5, atkSpeed: 0.06 });
// boss trinkets
acc('mossheart_sprig', 'Vanahar Sprig', 'root', 0x6ae05a, 0xe5544b, 2, { regen: 1, hp: 15 });
acc('maw_fang', 'Maruhar Tooth', 'fang', 0xf6b83a, 0xdcc88c, 3, { crit: 0.1 });
acc('wardens_aegis', 'Kankāl Plate', 'shield', 0x6ab8f6, 0x5a6274, 3, { def: 8, knockRes: 0.6 });
acc('mycelial_crown', 'Guhamāt Cap', 'crown', 0x4ae6b8, 0x6a3f9a, 4, { minions: 1, summon: 0.12 });
acc('tempest_feather', 'Jīmūt Feather', 'feather', 0x9ab6ff, 0xfff0a0, 4, { speed: 0.22, noFall: 1, atkSpeed: 0.08 });
acc('prism_core', 'Ratan Crystal', 'gem', 0xf4f0ff, 0xf6a0f0, 5, { magic: 0.16, manaRegen: 4, mana: 40 });
acc('eclipse_shard', 'Kuranga Tine', 'fang', 0xd86af6, 0x1e1830, 5, { dmg: 0.14, crit: 0.06 });
acc('sovereign_light', 'Cairn Gem', 'crown', 0xffd27a, 0xffffff, 6, { dmg: 0.12, def: 8, hp: 40, mana: 40, speed: 0.1, regen: 1 });
// active mobility artifacts: 6 wing tiers, 2 dash sashes, 2 grapple tethers
acc('leaf_glider', 'Leaf Glider', 'wings', 0x62b84a, 0x9ae072, 1, { noFall: 1, speed: 0.04 });
acc('dune_wings', 'Dune Harrier Wings', 'wings', 0xe6a842, 0xffd27a, 2, { noFall: 1, speed: 0.08 });
acc('sporeveil_wings', 'Sporeveil Wings', 'wings', 0x4ae6b8, 0xc07bff, 3, { noFall: 1, speed: 0.1 });
acc('stormplume_wings', 'Stormplume Wings', 'wings', 0x9ab6ff, 0xfff3a8, 4, { noFall: 1, speed: 0.14 });
acc('prismglass_wings', 'Prismglass Wings', 'wings', 0xf6a0f0, 0x5ab8ff, 5, { noFall: 1, speed: 0.18 });
acc('solar_cairn_wings', 'Solar Cairn Wings', 'wings', 0xffd27a, 0xffffff, 6, { noFall: 1, speed: 0.22 });
acc('grit_sash', 'Sand-Runner Sash', 'sash', 0xf6b83a, 0xa8703c, 2, { speed: 0.08 });
acc('eclipse_veil', 'Eclipse Step Veil', 'sash', 0xc07bff, 0x2a1a40, 5, { speed: 0.14, dodge: 0.08 });
acc('prism_blink', 'Prism-Blink Veil', 'sash', 0xf6a0f0, 0x5ab8ff, 5, { speed: 0.18, dodge: 0.12 });
acc('root_tether', 'Root Tether', 'hook', 0x6ae05a, 0x8a5f3c, 2, { reach: 0.5 });
acc('prism_tether', 'Prism Tether', 'hook', 0x5ab8ff, 0xf6a0f0, 4, { reach: 1.0 });
// faction masterwork relics (Householders vs. Sand-Country)
acc('house_ward_charm', 'Settled Ward Seal', 'shield', 0x6ab8f6, 0xf4cb3a, 4, { def: 10, hp: 35, regen: 1.2, knockRes: 0.5 });
acc('ash_pyre_charm', 'Cinder-Glass Brand', 'sigil', 0xff7a2a, 0xffe06a, 4, { dmg: 0.16, crit: 0.1, atkSpeed: 0.12, def: -2 });
// mythic chase accessories (lifesteal & low-HP frenzy overdrive)
acc('vampire_fang', 'Blood-Thorn Ring', 'ring', 0xd8344a, 0x4a101c, 4, { crit: 0.08 });
acc('berserk_heart', 'Frenzy Heart-Stone', 'gem', 0xff5f8a, 0xffd27a, 5, { atkSpeed: 0.1 });
acc('blink_shard', 'Rift-Step Prism', 'gem', 0xf6a0f0, 0x5ab8ff, 6, { speed: 0.06 }); L[L.length - 1].use = 'blink';
// rideable 3D mount artifacts (`KeyM`)
acc('ash_hound_whistle', 'Cinder Hound Whistle', 'whistle', 0xff7a2a, 0x2e221e, 3, { speed: 0.06 });
acc('cloud_strider_bridle', 'Sky-Strider Bridle', 'charm', 0x6ce8ff, 0xf4f0ff, 4, { speed: 0.08, noFall: 1 });
acc('astral_hoverboard', 'Sundered Skiff', 'shield', 0xff5ce0, 0x6ce8ff, 6, { speed: 0.12, noFall: 1 });
// living 3D Echo Companions (orbiting autonomous spirits)
acc('wisp_lantern_echo', 'Hearth-Wisp Echo', 'amulet', 0xffd27a, 0xff7a2a, 2, { regen: 0.5 });
acc('spore_sprite_echo', 'Hollow Spore-Sprite', 'charm', 0x4ae6b8, 0xc07bff, 3, { manaRegen: 1.5 });
acc('storm_owl_echo', 'Tempest Owl Echo', 'feather', 0x6ce8ff, 0xfff0a0, 4, { crit: 0.12 });
acc('prism_seraph_echo', 'Prism Seraph Echo', 'crown', 0xf6a0f0, 0x6ce8ff, 5, { def: 6, mana: 30 });
acc('cleft_moon_echo', 'Sundered-Moon Echo', 'gem', 0xff5ce0, 0xfff0d0, 6, { dmg: 0.1, crit: 0.08 });
// 8 build-defining endgame relic accessories
acc('blood_chalice', 'Crimson Chalice', 'bowl', 0xd82444, 0xd8a83c, 4, { melee: 0.16, crit: 0.08, hp: 35 });
acc('storm_capacitor', 'Storm Capacitor', 'gear', 0x4ee0ff, 0xffe46b, 4, { atkSpeed: 0.14, speed: 0.14, crit: 0.08 });
acc('frost_lens', 'Glacial Prism Lens', 'lens', 0x70f0ff, 0xd8f8ff, 4, { magic: 0.16, crit: 0.09, manaRegen: 3.5 });
acc('rift_compass', 'Astral Way-Compass', 'coin', 0x5c7eff, 0xffe27a, 5, { summon: 0.18, speed: 0.14, mana: 45 });
acc('sun_sigil', 'Solar Crucible Sigil', 'sigil', 0xffd84a, 0xc84418, 5, { def: 12, hp: 45, dmg: 0.14 });
acc('nightlord_signet', 'Nightlord Signet', 'ring', 0x2c2448, 0xb068ff, 6, { dmg: 0.18, crit: 0.12, mana: 50, def: 10 });
acc('wind_band', 'Zephyr Stride Band', 'bracer', 0x78e8c8, 0xf4f8ff, 3, { speed: 0.12, ranged: 0.12, crit: 0.06 });
acc('seam_heart', 'Heart of the Seam', 'amulet', 0x5ab8ff, 0xc878ff, 5, { hp: 50, def: 10, dmg: 0.12, manaRegen: 3 });

// ---- generated gear ----
const TOOL: [string, ToolKind, string, number][] = [['pickaxe', 'pick', 'Pick', 0.5], ['axe', 'axe', 'Axe', 0.75], ['shovel', 'shovel', 'Shovel', 0.4]];
TIERS.forEach((t, ti) => {
  const handle = ti < 5 ? 0x8a5f34 : ti < 8 ? 0x4a4e5a : 0xdfe6f2;
  for (const [suffix, kind, label, dm] of TOOL) {
    add(`${t.key}_${suffix}`, `${t.name} ${label}`, { t: suffix, a: t.color, b: handle, c: t.trim }, {
      stack: 1, rarity: t.rar, tier: ti, tool: { kind, speed: t.speed, power: t.power },
      weapon: { style: 'melee', dmg: Math.round(t.dmg * dm) + 1, rate: 1.8, knock: 3 },
    });
  }
  add(`${t.key}_sword`, t.names[0], { t: 'sword', a: t.color, b: handle, c: t.trim }, { stack: 1, rarity: t.rar, tier: ti, weapon: { style: 'melee', dmg: t.dmg, rate: 2.3, knock: 5 } });
  add(`${t.key}_bow`, t.names[1], { t: 'bow', a: t.color, b: handle, c: t.trim }, { stack: 1, rarity: t.rar, tier: ti, weapon: { style: 'ranged', dmg: Math.round(t.dmg * 0.85), rate: 1.5, knock: 3, proj: 'arrow', ammo: true, projSpeed: 34 + ti * 2 } });
  if (ti >= 2) {
    add(`${t.key}_staff`, t.names[2], { t: 'staff', a: t.color, b: handle, c: t.trim }, { stack: 1, rarity: t.rar, tier: ti, weapon: { style: 'magic', dmg: Math.round(t.dmg * 1.05), rate: 2.2, knock: 2, proj: 'bolt' + ti, mana: 5 + ti, projSpeed: 26 } });
    add(`${t.key}_totem`, t.names[3], { t: 'totem', a: t.color, b: handle, c: t.trim }, { stack: 1, rarity: t.rar, tier: ti, weapon: { style: 'summon', dmg: Math.round(t.dmg * 0.55), rate: 1, knock: 2, minion: t.minion, mana: 20 } });
    for (const st of STYLES) {
      const info = STYLE_INFO[st];
      info.pieces.forEach((piece, slot) => {
        const def = Math.max(1, Math.round(t.def * [0.8, 1.3, 1][slot] * info.defMul));
        add(`${t.key}_${st}_${slot}`, `${t.name} ${piece}`, { t: info.icons[slot], a: t.color, b: info.accent, c: t.trim }, {
          stack: 1, rarity: t.rar, tier: ti, armor: { slot: slot as 0 | 1 | 2, set: `${t.key}_${st}` }, stats: { def, [st]: 0.02 + ti * 0.004 },
        });
      });
    }
  }
});
// final-boss weapons
add('cairn_edge', 'Cairn Sword', { t: 'sword', a: 0xffd27a, b: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 92, rate: 2.6, knock: 6, reach: 4.2 } });
add('cairn_bow', 'Cairn Bow', { t: 'bow', a: 0xffd27a, b: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'ranged', dmg: 78, rate: 2, knock: 4, proj: 'arrow', ammo: true, projSpeed: 60 } });
add('cairn_staff', 'Cairn Staff', { t: 'staff', a: 0xffd27a, b: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'magic', dmg: 96, rate: 2.6, knock: 3, proj: 'bolt10', mana: 12, projSpeed: 34 } });
add('cairn_totem', 'Cairn Lamp', { t: 'totem', a: 0xffd27a, b: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'summon', dmg: 52, rate: 1, knock: 3, minion: 'm_cairn', mana: 20 } });
// signature weapon archetypes & relic fusions
add('woodland_cleaver', 'Woodland Cleaver', { t: 'greatsword', a: 0x6ae05a, b: 0x8a5f3c, c: 0xb8ff98 }, { stack: 1, rarity: 2, tier: 3, weapon: { style: 'melee', dmg: 18, rate: 1.75, knock: 6, reach: 4.2 } });
add('seam_breaker', 'Seam-Breaker', { t: 'greatsword', a: 0x9a5af0, b: 0xff7a2a, c: 0x6ab8f6 }, { stack: 1, rarity: 4, tier: 6, weapon: { style: 'melee', dmg: 44, rate: 1.65, knock: 8, reach: 4.8 } });
add('solstice_halberd', 'Solstice Halberd', { t: 'halberd', a: 0xffd27a, b: 0x7a3ad0, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 88, rate: 1.85, knock: 9, reach: 5.2 } });
add('sand_chakram', 'Dune Chakram', { t: 'chakram', a: 0xf6b83a, b: 0xff7a2a, c: 0xfff0b0 }, { stack: 1, rarity: 3, tier: 4, weapon: { style: 'ranged', dmg: 24, rate: 1.9, knock: 4, proj: 'moonblade', ammo: false, projSpeed: 28 } });
add('gale_greatbow', 'Gale Greatbow', { t: 'greatbow', a: 0x9ab6ff, b: 0x1f9e8a, c: 0xffffff }, { stack: 1, rarity: 4, tier: 6, weapon: { style: 'ranged', dmg: 30, rate: 1.35, knock: 4, proj: 'arrow', ammo: true, projSpeed: 48 } });
add('prism_crossbow', 'Prism Crossbow', { t: 'crossbow', a: 0xf6a0f0, b: 0x5ab8ff, c: 0xffffff }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'ranged', dmg: 52, rate: 1.7, knock: 4, proj: 'prismray', ammo: true, projSpeed: 50 } });
add('lunar_longbow', 'Lunar Crescent Bow', { t: 'greatbow', a: 0xd86af6, b: 0x1e1830, c: 0xfff0d0 }, { stack: 1, rarity: 6, tier: 9, weapon: { style: 'ranged', dmg: 64, rate: 1.55, knock: 5, proj: 'moonblade', ammo: true, projSpeed: 54 } });
add('spore_well_staff', 'Spore Vortex Staff', { t: 'focus', a: 0x4ae6b8, b: 0x6a3f9a, c: 0xb8fff0 }, { stack: 1, rarity: 4, tier: 6, weapon: { style: 'magic', dmg: 34, rate: 1.5, knock: 2, proj: 'sporebomb', mana: 14, projSpeed: 22 } });
add('tempest_arc_focus', 'Tempest Arc Focus', { t: 'focus', a: 0x6a9cff, b: 0xfff8b8, c: 0xffffff }, { stack: 1, rarity: 4, tier: 7, weapon: { style: 'magic', dmg: 44, rate: 2.0, knock: 3, proj: 'lightning', mana: 13, projSpeed: 38 } });
add('prism_star_focus', 'Cairn Star Focus', { t: 'focus', a: 0xffd27a, b: 0xf6a0f0, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'magic', dmg: 74, rate: 2.0, knock: 4, proj: 'cairnstar', mana: 18, projSpeed: 34 } });
add('prism_refractor', 'Prism Refractor', { t: 'focus', a: 0x6ce8ff, b: 0xf6a0f0, c: 0xffffff }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'magic', dmg: 58, rate: 1.75, knock: 3, mana: 14 } });
add('thorn_lash', 'Thorn Lash', { t: 'whip', a: 0x6ae05a, b: 0x8a5f3c, c: 0x4fe6e0 }, { stack: 1, rarity: 2, tier: 3, weapon: { style: 'melee', dmg: 16, rate: 2.2, knock: 3, reach: 5.4 } });
add('prism_lash', 'Prism Lash', { t: 'whip', a: 0xf6a0f0, b: 0xd86af6, c: 0xffffff }, { stack: 1, rarity: 5, tier: 9, weapon: { style: 'melee', dmg: 54, rate: 2.4, knock: 4, reach: 6.4 } });
add('ward_aegis_blade', 'Wardkeeper Blade', { t: 'greatsword', a: 0x6ab8f6, b: 0xf4cb3a, c: 0xffffff }, { stack: 1, rarity: 4, tier: 6, weapon: { style: 'melee', dmg: 38, rate: 1.9, knock: 7, reach: 4.5 } });
add('ash_cinder_bow', 'Ash-Pyre Bow', { t: 'greatbow', a: 0xff7a2a, b: 0x3a241c, c: 0xffe06a }, { stack: 1, rarity: 4, tier: 6, weapon: { style: 'ranged', dmg: 34, rate: 1.55, knock: 4, proj: 'ember', ammo: true, projSpeed: 42 } });
// grand endgame apex fusion weapons
add('world_breaker', 'World-Seam Cleaver', { t: 'greatsword', a: 0xffd27a, b: 0x6ab8f6, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 108, rate: 1.95, knock: 10, reach: 5.8 } });
add('sky_weaver_bow', 'Sky-Weaver Greatbow', { t: 'crossbow', a: 0xf6a0f0, b: 0xffd27a, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'ranged', dmg: 76, rate: 1.75, knock: 5, proj: 'prismray', ammo: true, projSpeed: 58 } });
add('nova_conduit', 'Astral Nova Conduit', { t: 'focus', a: 0xffd27a, b: 0x4ae6b8, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'magic', dmg: 92, rate: 2.1, knock: 4, proj: 'cairnstar', mana: 20, projSpeed: 36 } });
add('sovereign_lash', 'Sovereign Lash', { t: 'whip', a: 0xffd27a, b: 0xf6a0f0, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 78, rate: 2.5, knock: 5, reach: 7.2 } });
// mythic deep-vault & hardmode chase weapons (Phase 11)
add('halo_scepter', 'Starlight Halo Scepter', { t: 'focus', a: 0x6ce8ff, b: 0xf4cb3a, c: 0xffffff }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'magic', dmg: 52, rate: 1.6, knock: 3, proj: 'prismray', mana: 18, projSpeed: 38 } });
add('seeker_harp', 'Tempest Seeker Harp', { t: 'greatbow', a: 0x6a9cff, b: 0xfff8b8, c: 0xffffff }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'magic', dmg: 48, rate: 2.1, knock: 2, proj: 'lightning', mana: 12, projSpeed: 32 } });
add('splitter_glaive', 'Shatter-Moon Glaive', { t: 'chakram', a: 0xc07bff, b: 0x5ab8ff, c: 0xffffff }, { stack: 1, rarity: 5, tier: 7, weapon: { style: 'ranged', dmg: 46, rate: 1.85, knock: 4, proj: 'moonblade', ammo: false, projSpeed: 32 } });
add('ember_flail', 'Cinder-Chain Meteor', { t: 'chakram', a: 0xff7a2a, b: 0xffe06a, c: 0xffffff }, { stack: 1, rarity: 4, tier: 5, weapon: { style: 'ranged', dmg: 38, rate: 1.4, knock: 6, proj: 'sandball', ammo: false, projSpeed: 24 } });
add('void_harpoon', 'Abyssal Harpoon', { t: 'crossbow', a: 0x4fe6e0, b: 0x2a3a5a, c: 0xffffff }, { stack: 1, rarity: 4, tier: 6, weapon: { style: 'ranged', dmg: 42, rate: 1.65, knock: 1, proj: 'prismray', ammo: false, projSpeed: 48 } });
add('eclipse_cleaver', 'Cleft-Moon Greatsword', { t: 'greatsword', a: 0xff5ce0, b: 0x1b1526, c: 0xfff0d0 }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 118, rate: 2.2, knock: 9.5, reach: 5.4 } });
add('starfall_blade', 'Starfall Comet-Blade', { t: 'greatsword', a: 0x6ce8ff, b: 0xffe27a, c: 0xffffff }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'melee', dmg: 68, rate: 2.35, knock: 6.5, reach: 4.8 } });
add('comet_bow', 'Astral Comet Bow', { t: 'greatbow', a: 0x6ce8ff, b: 0xffd27a, c: 0xffffff }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'ranged', dmg: 56, rate: 1.85, knock: 4, proj: 'aetherbolt', ammo: true, projSpeed: 54 } });
// 6 new sculpted 3D hero weapon families with bespoke RMB Heavy Arts
add('ashen_katana', 'Ashen Katana', { t: 'katana', a: 0xff7a2a, b: 0x2a1a18, c: 0xffe06a }, { stack: 1, rarity: 3, tier: 4, weapon: { style: 'melee', dmg: 32, rate: 2.7, knock: 4, reach: 4.3 } });
add('veil_odachi', 'Veil Odachi', { t: 'odachi', a: 0xd86af6, b: 0x1b1526, c: 0xff5ce0 }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'melee', dmg: 74, rate: 2.15, knock: 6.5, reach: 5.4 } });
add('hollow_scythe', 'Hollow Scythe', { t: 'scythe', a: 0x4ae6b8, b: 0x2f4a44, c: 0xb6ff8a }, { stack: 1, rarity: 4, tier: 6, weapon: { style: 'melee', dmg: 46, rate: 1.9, knock: 5, reach: 5.0 } });
add('seam_reaper', 'Seam Reaper', { t: 'scythe', a: 0x5ab8ff, b: 0x2a1a40, c: 0xf6a0f0 }, { stack: 1, rarity: 5, tier: 9, weapon: { style: 'melee', dmg: 86, rate: 2.05, knock: 6, reach: 5.5 } });
add('thorn_fangs', 'Thorn Fangs', { t: 'fangs', a: 0x6ae05a, b: 0x5a3a1a, c: 0xb8ff98 }, { stack: 1, rarity: 2, tier: 3, weapon: { style: 'melee', dmg: 22, rate: 3.1, knock: 3, reach: 3.6 } });
add('eclipse_fangs', 'Eclipse Fangs', { t: 'fangs', a: 0xc07bff, b: 0x1e1830, c: 0xffb45a }, { stack: 1, rarity: 5, tier: 9, weapon: { style: 'melee', dmg: 68, rate: 3.3, knock: 4, reach: 3.9 } });
add('spore_grimoire', 'Spore Folio', { t: 'grimoire', a: 0x4ae6b8, b: 0x6a3f9a, c: 0xb8fff0 }, { stack: 1, rarity: 3, tier: 5, weapon: { style: 'magic', dmg: 36, rate: 2.3, knock: 2, reach: 4.0, proj: 'sporebomb', mana: 11, projSpeed: 28 } });
add('astral_codex', 'Astral Star-Folio', { t: 'grimoire', a: 0x6ce8ff, b: 0x2a3a6a, c: 0xffe27a }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'magic', dmg: 72, rate: 2.2, knock: 3, reach: 4.0, proj: 'aetherbolt', mana: 16, projSpeed: 36 } });
add('prism_raillance', 'Prism Rail-Lance', { t: 'raillance', a: 0xf6a0f0, b: 0x5ab8ff, c: 0xffffff }, { stack: 1, rarity: 5, tier: 8, weapon: { style: 'ranged', dmg: 68, rate: 1.55, knock: 5, reach: 4.5, proj: 'prismray', ammo: false, projSpeed: 64 } });
add('solstice_lance', 'Solstice Lance', { t: 'lance', a: 0xffd27a, b: 0xff7a2a, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 96, rate: 1.85, knock: 8.5, reach: 5.6 } });
add('tempest_halberd', 'Vajra Storm-Halberd', { t: 'halberd', a: 0x68d4ff, b: 0x1e2b4a, c: 0xffe26a }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 112, rate: 2.0, knock: 8.5, reach: 5.5 } });
// 6 mythic boss signature sculpted weapons
add('glacial_halberd', 'Glacial Halberd', { t: 'halberd', a: 0x52f2ff, b: 0x162436, c: 0xdcfbff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 114, rate: 2.05, knock: 8.5, reach: 4.8 } });
add('crucible_maul', 'Crucible Maul', { t: 'axe', a: 0xff7824, b: 0x261a16, c: 0xffe066 }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 138, rate: 1.55, knock: 12, reach: 4.3 } });
add('vajra_stormspear', 'Vajra Stormspear', { t: 'lance', a: 0x42e8ff, b: 0x1b2442, c: 0xffe26a }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 106, rate: 2.35, knock: 8, reach: 5.0 } });
add('seraph_prismbow', 'Seraph Prismbow', { t: 'greatbow', a: 0xff62b6, b: 0x5ab8ff, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'ranged', dmg: 88, rate: 2.0, knock: 5, proj: 'prismray', ammo: false, projSpeed: 64 } });
add('abyssal_twinblades', 'Abyssal Twinblades', { t: 'fangs', a: 0xf02e84, b: 0x1a1226, c: 0xff9ad0 }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 86, rate: 3.55, knock: 4.5, reach: 4.0 } });
add('arbiter_greatsword', 'Arbiter Greatsword', { t: 'greatsword', a: 0xffd84a, b: 0x2b242c, c: 0xffffff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 132, rate: 1.95, knock: 10, reach: 4.8 } });
// 2 mythic Nightlord / Void-Rift relics (Kāla-Nāsa)
add('nightlord_greatsword', 'Night-Tear Greatsword', { t: 'greatsword', a: 0x7e5cff, b: 0x1b1d28, c: 0xb8dcff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'melee', dmg: 136, rate: 2.05, knock: 10.5, reach: 5.4 } });
add('night_tear_orb', 'Night-Tear Orb', { t: 'focus', a: 0x9858ff, b: 0x161224, c: 0xd088ff }, { stack: 1, rarity: 6, tier: 10, weapon: { style: 'magic', dmg: 102, rate: 2.35, knock: 4, reach: 4.2, proj: 'moonblade', mana: 18, projSpeed: 38 } });
// 36 discoverable weapon-independent Active Skill Scrolls
add('scroll_root_snare', 'Root-Snare Scroll', { t: 'scroll', a: 0x52e078, b: 0x6a4a2a, c: 0xb8ff98 }, { stack: 1, rarity: 2, use: 'skill_scroll' });
add('scroll_sand_step', 'Sand-Step Scroll', { t: 'scroll', a: 0xf2c056, b: 0x8a5f34, c: 0xfff0b0 }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_spore_nova', 'Spore-Nova Scroll', { t: 'scroll', a: 0x38f0d4, b: 0x4a346a, c: 0xb8fff0 }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_prism_clone', 'Prism-Clone Scroll', { t: 'scroll', a: 0x78e8ff, b: 0x5a4a9a, c: 0xffffff }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_tempest_spear', 'Tempest-Spear Scroll', { t: 'scroll', a: 0x68c4ff, b: 0x2a4a7a, c: 0xfff8b8 }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_astral_well', 'Astral-Well Scroll', { t: 'scroll', a: 0x9c7cff, b: 0x241a4a, c: 0x6ce8ff }, { stack: 1, rarity: 5, use: 'skill_scroll' });
add('scroll_lunar_rift', 'Lunar-Rift Scroll', { t: 'scroll', a: 0xe85aff, b: 0x1b1526, c: 0xff5ce0 }, { stack: 1, rarity: 6, use: 'skill_scroll' });
add('scroll_solar_aegis', 'Solar-Aegis Scroll', { t: 'scroll', a: 0xffaa38, b: 0x6a2e18, c: 0xffe27a }, { stack: 1, rarity: 5, use: 'skill_scroll' });
add('scroll_gale_vault', 'Gale-Vault Scroll', { t: 'scroll', a: 0x8ef0ff, b: 0x3a6a8a, c: 0xffffff }, { stack: 1, rarity: 1, use: 'skill_scroll' });
add('scroll_stone_bulwark', 'Basalt-Wall Scroll', { t: 'scroll', a: 0xb8a688, b: 0x5a5042, c: 0xffe0a0 }, { stack: 1, rarity: 1, use: 'skill_scroll' });
add('scroll_ember_brand', 'Ember-Brand Scroll', { t: 'scroll', a: 0xff6e28, b: 0x4a2214, c: 0xffe06a }, { stack: 1, rarity: 2, use: 'skill_scroll' });
add('scroll_briar_whip', 'Briar-Whip Scroll', { t: 'scroll', a: 0x4ee064, b: 0x4a3820, c: 0xb8ff98 }, { stack: 1, rarity: 2, use: 'skill_scroll' });
add('scroll_frost_ring', 'Rime-Nova Scroll', { t: 'scroll', a: 0x7ee4ff, b: 0x2a5878, c: 0xffffff }, { stack: 1, rarity: 2, use: 'skill_scroll' });
add('scroll_quicksand_sink', 'Sinkhole Scroll', { t: 'scroll', a: 0xe6b44c, b: 0x7a5422, c: 0xfff0b0 }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_tidal_surge', 'Tidal-Surge Scroll', { t: 'scroll', a: 0x34c8f0, b: 0x1e4a6a, c: 0xb8f4ff }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_bog_miasma', 'Bog-Miasma Scroll', { t: 'scroll', a: 0x5cf278, b: 0x284a30, c: 0xc8ff88 }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_iron_meteor', 'Anvil-Drop Scroll', { t: 'scroll', a: 0xd8c89c, b: 0x585c66, c: 0xffe27a }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_shadow_swap', 'Shade-Swap Scroll', { t: 'scroll', a: 0xa65eff, b: 0x241838, c: 0xf0a8ff }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_gloom_chains', 'Warden-Chain Scroll', { t: 'scroll', a: 0x8ac8ff, b: 0x2c3448, c: 0xffffff }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_moth_swarm', 'Moth-Swarm Scroll', { t: 'scroll', a: 0x6efce0, b: 0x2c4a46, c: 0xffffff }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_prism_beam', 'Prism-Beam Scroll', { t: 'scroll', a: 0xf688ff, b: 0x4a3878, c: 0xffffff }, { stack: 1, rarity: 5, use: 'skill_scroll' });
add('scroll_sky_breaker', 'Sky-Breaker Scroll', { t: 'scroll', a: 0x68d4ff, b: 0x284268, c: 0xffe27a }, { stack: 1, rarity: 5, use: 'skill_scroll' });
add('scroll_star_chorus', 'Star-Chorus Scroll', { t: 'scroll', a: 0xffe26a, b: 0x2a2c5a, c: 0xffffff }, { stack: 1, rarity: 6, use: 'skill_scroll' });
add('scroll_eclipse_domain', 'Eclipse-Field Scroll', { t: 'scroll', a: 0xff4ca8, b: 0x1b1526, c: 0xd86af6 }, { stack: 1, rarity: 6, use: 'skill_scroll' });
add('scroll_glacial_lance', 'Glacial-Lance Scroll', { t: 'scroll', a: 0x70e8ff, b: 0x1e4a6a, c: 0xe8fbff }, { stack: 1, rarity: 2, use: 'skill_scroll' });
add('scroll_aurora_shroud', 'Aurora-Shroud Scroll', { t: 'scroll', a: 0x64f4e8, b: 0x1e4a56, c: 0xffffff }, { stack: 1, rarity: 2, use: 'skill_scroll' });
add('scroll_volcanic_spire', 'Volcanic-Spire Scroll', { t: 'scroll', a: 0xff5a24, b: 0x4a2016, c: 0xffe06a }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_thunder_step', 'Thunder-Step Scroll', { t: 'scroll', a: 0x58d8ff, b: 0x1e3458, c: 0xfff0a0 }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_gravity_well', 'Gravity-Well Scroll', { t: 'scroll', a: 0x8c4eff, b: 0x22163c, c: 0xd8a8ff }, { stack: 1, rarity: 3, use: 'skill_scroll' });
add('scroll_crimson_blossom', 'Crimson-Bloom Scroll', { t: 'scroll', a: 0xff3868, b: 0x3a1222, c: 0xffa8c4 }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_jade_tempest', 'Jade-Tempest Scroll', { t: 'scroll', a: 0x34f0a8, b: 0x1a4a3c, c: 0xc8ffea }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_mirror_aegis', 'Mirror-Aegis Scroll', { t: 'scroll', a: 0x90f2ff, b: 0x364a6a, c: 0xffffff }, { stack: 1, rarity: 4, use: 'skill_scroll' });
add('scroll_solar_pillar', 'Solar-Pillar Scroll', { t: 'scroll', a: 0xff9424, b: 0x5a2814, c: 0xfff0a0 }, { stack: 1, rarity: 5, use: 'skill_scroll' });
add('scroll_void_rift_cut', 'Void-Rift Scroll', { t: 'scroll', a: 0xc83cff, b: 0x1e1232, c: 0xff8cff }, { stack: 1, rarity: 5, use: 'skill_scroll' });
add('scroll_comet_barrage', 'Comet-Barrage Scroll', { t: 'scroll', a: 0x5cc8ff, b: 0x24345a, c: 0xffe26a }, { stack: 1, rarity: 6, use: 'skill_scroll' });
add('scroll_abyssal_crown', 'Abyssal-Crown Scroll', { t: 'scroll', a: 0xe02858, b: 0x1e1024, c: 0xff80a8 }, { stack: 1, rarity: 6, use: 'skill_scroll' });
// 4 weapon-agnostic sculpted 3D Playstyle Hero Armor Sets
add('skydancer_0', 'Skydancer Helm', { t: 'helm', a: 0x68d8ff, b: 0xf4d26a, c: 0xffffff }, { stack: 1, rarity: 4, tier: 6, armor: { slot: 0, set: 'skydancer' }, stats: { def: 8, speed: 0.08, jump: 0.12 } });
add('skydancer_1', 'Skydancer Cuirass', { t: 'chest', a: 0x68d8ff, b: 0xf4d26a, c: 0xffffff }, { stack: 1, rarity: 4, tier: 6, armor: { slot: 1, set: 'skydancer' }, stats: { def: 12, dmg: 0.08, crit: 0.05 } });
add('skydancer_2', 'Skydancer Greaves', { t: 'legs', a: 0x68d8ff, b: 0xf4d26a, c: 0xffffff }, { stack: 1, rarity: 4, tier: 6, armor: { slot: 2, set: 'skydancer' }, stats: { def: 10, speed: 0.1, dodge: 0.06 } });
add('stormcaller_0', 'Storm-Caller Crown', { t: 'helm', a: 0x58a8ff, b: 0x222c4a, c: 0x9ef0ff }, { stack: 1, rarity: 5, tier: 7, armor: { slot: 0, set: 'stormcaller' }, stats: { def: 10, mana: 30, crit: 0.05 } });
add('stormcaller_1', 'Storm-Caller Mantle', { t: 'chest', a: 0x58a8ff, b: 0x222c4a, c: 0x9ef0ff }, { stack: 1, rarity: 5, tier: 7, armor: { slot: 1, set: 'stormcaller' }, stats: { def: 14, dmg: 0.1, manaRegen: 2.5 } });
add('stormcaller_2', 'Storm-Caller Greaves', { t: 'legs', a: 0x58a8ff, b: 0x222c4a, c: 0x9ef0ff }, { stack: 1, rarity: 5, tier: 7, armor: { slot: 2, set: 'stormcaller' }, stats: { def: 12, speed: 0.08, atkSpeed: 0.08 } });
add('duelist_0', 'Eclipse Duelist Horns', { t: 'helm', a: 0xe84aff, b: 0x1b1526, c: 0xff5ca8 }, { stack: 1, rarity: 5, tier: 8, armor: { slot: 0, set: 'duelist' }, stats: { def: 11, crit: 0.08, atkSpeed: 0.08 } });
add('duelist_1', 'Eclipse Duelist Coat', { t: 'chest', a: 0xe84aff, b: 0x1b1526, c: 0xff5ca8 }, { stack: 1, rarity: 5, tier: 8, armor: { slot: 1, set: 'duelist' }, stats: { def: 16, dmg: 0.14, dodge: 0.08 } });
add('duelist_2', 'Eclipse Duelist Greaves', { t: 'legs', a: 0xe84aff, b: 0x1b1526, c: 0xff5ca8 }, { stack: 1, rarity: 5, tier: 8, armor: { slot: 2, set: 'duelist' }, stats: { def: 13, speed: 0.12, crit: 0.06 } });
add('crucible_0', 'Solar Crucible Greathelm', { t: 'helm', a: 0xffaa38, b: 0x2a1c18, c: 0xfff0a0 }, { stack: 1, rarity: 6, tier: 9, armor: { slot: 0, set: 'crucible' }, stats: { def: 15, hp: 35, knockRes: 0.2 } });
add('crucible_1', 'Solar Crucible Plate', { t: 'chest', a: 0xffaa38, b: 0x2a1c18, c: 0xfff0a0 }, { stack: 1, rarity: 6, tier: 9, armor: { slot: 1, set: 'crucible' }, stats: { def: 21, hp: 50, dmg: 0.12 } });
add('crucible_2', 'Solar Crucible Sabatons', { t: 'legs', a: 0xffaa38, b: 0x2a1c18, c: 0xfff0a0 }, { stack: 1, rarity: 6, tier: 9, armor: { slot: 2, set: 'crucible' }, stats: { def: 17, hp: 30, regen: 1.5 } });
// found at the foot of a shaft (docs/world/play/plan.md A.2)
add('cutter_saw', 'Steel Saw', { t: 'saw', a: 0xc8ccd4, b: 0x6a4a2a }, {
  stack: 1, rarity: 2, tool: { kind: 'axe', speed: 30, power: 1 }, weapon: { style: 'melee', dmg: 5, rate: 1.8, knock: 3 } });
// the named old things of step 5 (docs/rpg/DESIGN.md 4.2, 4.3): fixed numbers, never a modifier (tag `old`)
add('hunter_harness', 'Heavy Harness', { t: 'chest', a: 0x4fe6e0, b: 0xff7a2a }, { stack: 1, rarity: 2, tier: 4, armor: { slot: 1, set: 'hunter' }, stats: { def: 9, knockRes: 0.4, speed: -0.12 }, tags: ['old', 'nosprint', 'planted'] });
add('long_pike', 'Long Pike', { t: 'pike', a: 0x4fb6f6, b: 0x6a4a2a }, { stack: 1, rarity: 4, tier: 7, weapon: { style: 'melee', dmg: 52, rate: 1.3, knock: 8, reach: 5.5 }, tags: ['old'] });
add('stone_staff', 'Stone Staff', { t: 'staff', a: 0x8b8f96, b: 0x4fe6e0 }, { stack: 1, rarity: 6, tier: 5, weapon: { style: 'magic', dmg: 30, rate: 1.3, knock: 2, proj: 'bolt3', mana: 3, projSpeed: 26 }, tags: ['old', 'slow10', 'loose2'] });
add('flier_net', 'Wire Net', { t: 'net', a: 0xb8c8d8, b: 0x6a6a72 }, { stack: 1, rarity: 6, use: 'net', tags: ['old'] });
add('lees_jar', 'Sealed Jar', { t: 'jar', a: 0xe6dcc0, b: 0x6a5a3a }, { stack: 1, rarity: 6, use: 'jar', tags: ['old'] });
for (const k of ['cairn_edge', 'cairn_bow', 'cairn_staff', 'cairn_totem', 'cutter_saw']) { const i = L.find((q) => q.key === k)!; i.tags = [...(i.tags ?? []), 'old']; }
// starter leather set (no playstyle)
['Cap', 'Vest', 'Trousers'].forEach((p, slot) => add(`hide_${slot}`, `Hide ${p}`, { t: ['helm', 'chest', 'legs'][slot], a: 0xa8703c, b: 0x6a4420 },
  { stack: 1, armor: { slot: slot as 0 | 1 | 2, set: 'hide' }, stats: { def: 1 } }));
mat('waystone_charge', 'Waystone Charge', 'gem', 0x58e6d9, 0x28488f, 2, 0xf7f2e3); L[L.length - 1].stack = 16;

// ---- block items ----
const FUEL: Record<string, number> = { oak_log: 15, pine_log: 15, pale_log: 15, kapok_log: 15, rose_log: 15, oak_planks: 12, pine_planks: 12, pale_planks: 12, kapok_planks: 12, rose_planks: 12, gloom_stem: 15, star_log: 15 };
const HIDDEN = new Set(['air', 'water7', 'water6', 'water5', 'water4', 'water3', 'water2', 'water1', 'furnace_lit', 'door_x', 'door_z', 'door_x_open', 'door_z_open', 'berry_bush_empty', 'hollow_portal', 'rift_portal', 'snow_prints', 'guest_bed_held', 'sealed_bench']);
for (const b of BLOCKS) {
  if (HIDDEN.has(b.key)) continue;
  const tags: string[] = [];
  if (b.key.endsWith('_planks')) tags.push('planks');
  if (b.key.endsWith('_log') || b.key === 'gloom_stem') tags.push('log');
  L.push({ key: b.key, name: b.name, stack: 99, rarity: b.power >= 5 ? 2 : b.power >= 3 ? 1 : 0, icon: null, block: b.id, fuel: FUEL[b.key], tags });
}

// a block's item reads the block's entry; gear and the rest read their own surface
for (const i of L) i.desc = tx(i.block !== undefined ? 'block.desc:' + i.key : i.tool || i.weapon || i.armor || i.ammoDmg ? 'gear.desc:' + i.key : 'item.desc:' + i.key);
export const ITEMS = new Map<string, ItemDef>(L.map((i) => [i.key, i]));
export const ITEM_LIST = L;
export const item = (key: string): ItemDef => {
  const d = ITEMS.get(key);
  if (!d) throw new Error('unknown item: ' + key);
  return d;
};
/** Items carrying a tag, e.g. every kind of planks. */
export const TAGGED = new Map<string, string[]>();
for (const i of L) for (const t of i.tags ?? []) { if (!TAGGED.has(t)) TAGGED.set(t, []); TAGGED.get(t)!.push(i.key); }
/** True if `key` satisfies ingredient `want` (an item key, or '#tag'). */
export const matches = (want: string, key: string): boolean => (want[0] === '#' ? !!ITEMS.get(key)?.tags?.includes(want.slice(1)) : want === key);

// ---- set bonuses ----
export function setBonus(set: string): { stats: Stats; text: string } | null {
  if (set === 'hide') return { stats: { def: 1, speed: 0.04 }, text: tx('tip:set.hide') };
  if (set === 'skydancer') return { stats: { speed: 0.12, jump: 0.18, crit: 0.08 }, text: tx('tip:set.skydancer') };
  if (set === 'stormcaller') return { stats: { dmg: 0.1, mana: 40, manaRegen: 2 }, text: tx('tip:set.stormcaller') };
  if (set === 'duelist') return { stats: { dmg: 0.12, crit: 0.1, speed: 0.1 }, text: tx('tip:set.duelist') };
  if (set === 'crucible') return { stats: { def: 8, hp: 60, regen: 2 }, text: tx('tip:set.crucible') };
  const [tk, st] = set.split('_');
  const ti = TIERS.findIndex((t) => t.key === tk);
  if (ti < 0) return null;
  const p = 0.06 + ti * 0.012, pct = Math.round(p * 100);
  switch (st as Style) {
    case 'melee': return { stats: { melee: p, def: 2 + ti }, text: tx('tip:set.melee', { pct, n: 2 + ti }) };
    case 'ranged': return { stats: { ranged: p, crit: 0.04 + ti * 0.005 }, text: tx('tip:set.ranged', { pct, crit: Math.round((0.04 + ti * 0.005) * 100) }) };
    case 'magic': return { stats: { magic: p, mana: 20 + ti * 10, manaRegen: 1 + ti * 0.3 }, text: tx('tip:set.magic', { pct, n: 20 + ti * 10 }) };
    case 'summon': return { stats: { summon: p, minions: ti >= 6 ? 2 : 1 }, text: tx('tip:set.summon', { pct, n: ti >= 6 ? 2 : 1 }) };
  }
  return null;
}

// ---- random modifiers ----
export interface Modifier { key: string; name: string; stats: Stats; weight: number; rar: number; on: 'weapon' | 'armor' | 'acc' | 'any' }
export const MODIFIERS: Modifier[] = [
  { key: 'keen', name: 'Keen', stats: { crit: 0.05 }, weight: 10, rar: 0, on: 'weapon' },
  { key: 'savage', name: 'Quenched', stats: { dmg: 0.12 }, weight: 7, rar: 1, on: 'weapon' },
  { key: 'swift', name: 'Lean', stats: { atkSpeed: 0.1 }, weight: 8, rar: 0, on: 'weapon' },
  { key: 'heavy', name: 'Heavy', stats: { dmg: 0.18, atkSpeed: -0.1 }, weight: 6, rar: 0, on: 'weapon' },
  { key: 'dull', name: 'Dull', stats: { dmg: -0.08 }, weight: 5, rar: -1, on: 'weapon' },
  { key: 'blessed', name: 'Favoured', stats: { dmg: 0.15, crit: 0.05, atkSpeed: 0.08 }, weight: 1.5, rar: 2, on: 'weapon' },
  { key: 'warding', name: 'Thick', stats: { def: 2 }, weight: 9, rar: 0, on: 'armor' },
  { key: 'stalwart', name: 'Dense', stats: { def: 4, speed: -0.03 }, weight: 5, rar: 1, on: 'armor' },
  { key: 'vital', name: 'Vital', stats: { hp: 15 }, weight: 8, rar: 0, on: 'any' },
  { key: 'arcane', name: 'True', stats: { mana: 20 }, weight: 7, rar: 0, on: 'any' },
  { key: 'fleet', name: 'Fleet', stats: { speed: 0.05 }, weight: 6, rar: 0, on: 'any' },
  { key: 'lucky', name: 'Lucky', stats: { luck: 0.1, crit: 0.02 }, weight: 4, rar: 1, on: 'acc' },
  { key: 'menacing', name: 'Flecked', stats: { dmg: 0.04 }, weight: 6, rar: 1, on: 'acc' },
  { key: 'brittle', name: 'Brittle', stats: { def: -1 }, weight: 4, rar: -1, on: 'armor' },
  { key: 'radiant', name: 'Glowing', stats: { dmg: 0.06, def: 2, hp: 10 }, weight: 1.2, rar: 2, on: 'any' },
];
export const MOD_BY_KEY = new Map(MODIFIERS.map((m) => [m.key, m]));

export interface Item { k: string; n: number; m?: string; t?: number }
/** 'a' or 'an' for a name, counting the marked vowels Ā Ī Ū as vowels. */
export const article = (name: string): string => (/^[AEIOUĀĪŪ]/i.test(name) ? 'an' : 'a');
export const itemName = (it: Item): string => (it.m ? MOD_BY_KEY.get(it.m)!.name + ' ' : '') + item(it.k).name + (it.t && it.t > 0 ? ` +${it.t}` : '');
export const itemRarity = (it: Item): number => Math.max(0, Math.min(6, item(it.k).rarity + (it.m ? MOD_BY_KEY.get(it.m)!.rar : 0)));
/** Roll a modifier for an item that can carry one. `chance` is the odds of getting any at all. */
export function rollModifier(key: string, rnd: () => number, chance: number): string | undefined {
  const d = item(key), kind = d.weapon && !d.tool ? 'weapon' : d.armor ? 'armor' : d.acc ? 'acc' : null;
  // an old thing has set for good (docs/rpg/DESIGN.md 4.2)
  if (!kind || d.tags?.includes('old') || rnd() > chance) return undefined;
  const pool = MODIFIERS.filter((m) => m.on === kind || m.on === 'any');
  let r = rnd() * pool.reduce((s, m) => s + m.weight, 0);
  for (const m of pool) { r -= m.weight; if (r <= 0) return m.key; }
  return undefined;
}
