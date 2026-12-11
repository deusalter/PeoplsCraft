// Pure per-weapon Signature Heavy Attacks (RMB) data table + 10 new hero weapon specs across 6 weapon families.
// Shared cleanly by deterministic simulation (`src/sim/heavyArts.ts`) and client VFX / tooltips.
import type { IconSpec, ItemDef, Style } from './items';

export type HeavyArtKind =
  // 10 Brand-New Hero Weapon Signature Arts (6 new weapon families)
  | 'ember_draw'
  | 'dim_sheath'
  | 'spore_throw'
  | 'soul_guillotine'
  | 'vine_vault'
  | 'mirror_ambush'
  | 'bloom_ring'
  | 'constellation'
  | 'prism_rail'
  | 'meteor_joust'
  // 12 Existing Iconic / Boss / Vault / Apex Weapon Signature Arts
  | 'crescent_sunder'
  | 'tectonic_shatter'
  | 'briar_eruption'
  | 'solar_whirl'
  | 'abyssal_reel'
  | 'cinder_cluster'
  | 'arrow_rain'
  | 'comet_barrage'
  | 'tailwind_jump'
  | 'nova_collapse'
  | 'pack_execute'
  | 'shrapnel_spiral'
  // 3 Clean Style Fallbacks (so every weapon in the game has a working RMB Heavy Attack)
  | 'guard_lunge'
  | 'pierce_shot'
  | 'arcane_pulse';

export interface HeavyArtDef {
  readonly kind: HeavyArtKind;
  readonly key?: string;
  readonly cd: number;
  readonly mana: number;
  readonly dmgMul: number;
  readonly color: number;
  readonly scale: number;
  readonly range: number;
  readonly resGain: number;
  readonly sound: string;
}

export const HEAVY_ARTS: Readonly<Record<HeavyArtKind, HeavyArtDef>> = {
  // ---- 10 Brand-New Hero Weapon Heavy Arts ----
  ember_draw: {
    kind: 'ember_draw',
    cd: 4.5,
    mana: 12,
    dmgMul: 1.5,
    color: 0xff7a2a,
    scale: 1.25,
    range: 7,
    resGain: 12,
    sound: 'slash_finisher',
  },
  dim_sheath: {
    kind: 'dim_sheath',
    cd: 5.5,
    mana: 16,
    dmgMul: 1.75,
    color: 0xd86af6,
    scale: 1.45,
    range: 9,
    resGain: 14,
    sound: 'ult_judgment',
  },
  spore_throw: {
    kind: 'spore_throw',
    cd: 4.5,
    mana: 12,
    dmgMul: 1.45,
    color: 0x4ae6b8,
    scale: 1.2,
    range: 12,
    resGain: 11,
    sound: 'whip',
  },
  soul_guillotine: {
    kind: 'soul_guillotine',
    cd: 5.0,
    mana: 14,
    dmgMul: 1.8,
    color: 0x5ab8ff,
    scale: 1.4,
    range: 9,
    resGain: 13,
    sound: 'slash_finisher',
  },
  vine_vault: {
    kind: 'vine_vault',
    cd: 4.0,
    mana: 10,
    dmgMul: 1.35,
    color: 0x6ae05a,
    scale: 1.15,
    range: 4.2,
    resGain: 11,
    sound: 'whip',
  },
  mirror_ambush: {
    kind: 'mirror_ambush',
    cd: 4.5,
    mana: 14,
    dmgMul: 2.4,
    color: 0xc07bff,
    scale: 1.3,
    range: 11,
    resGain: 13,
    sound: 'teleport',
  },
  bloom_ring: {
    kind: 'bloom_ring',
    cd: 4.5,
    mana: 16,
    dmgMul: 1.4,
    color: 0x4ae6b8,
    scale: 1.2,
    range: 16,
    resGain: 11,
    sound: 'magic',
  },
  constellation: {
    kind: 'constellation',
    cd: 6.0,
    mana: 20,
    dmgMul: 1.65,
    color: 0x6ce8ff,
    scale: 1.5,
    range: 18,
    resGain: 14,
    sound: 'ult_starfall',
  },
  prism_rail: {
    kind: 'prism_rail',
    cd: 5.0,
    mana: 15,
    dmgMul: 1.9,
    color: 0xf6a0f0,
    scale: 1.5,
    range: 22,
    resGain: 13,
    sound: 'magic',
  },
  meteor_joust: {
    kind: 'meteor_joust',
    cd: 5.5,
    mana: 15,
    dmgMul: 1.85,
    color: 0xffd27a,
    scale: 1.45,
    range: 12,
    resGain: 14,
    sound: 'slam',
  },

  // ---- 12 Existing Iconic / Boss / Vault / Apex Weapon Heavy Arts ----
  crescent_sunder: {
    kind: 'crescent_sunder',
    cd: 5.5,
    mana: 16,
    dmgMul: 1.75,
    color: 0xff5ce0,
    scale: 1.55,
    range: 18,
    resGain: 14,
    sound: 'ult_judgment',
  },
  tectonic_shatter: {
    kind: 'tectonic_shatter',
    cd: 5.5,
    mana: 15,
    dmgMul: 1.8,
    color: 0xffd27a,
    scale: 1.5,
    range: 10,
    resGain: 13,
    sound: 'slam',
  },
  briar_eruption: {
    kind: 'briar_eruption',
    cd: 4.5,
    mana: 12,
    dmgMul: 1.5,
    color: 0x6ae05a,
    scale: 1.25,
    range: 11,
    resGain: 11,
    sound: 'slam',
  },
  solar_whirl: {
    kind: 'solar_whirl',
    cd: 5.0,
    mana: 14,
    dmgMul: 1.65,
    color: 0xffb84a,
    scale: 1.4,
    range: 6.5,
    resGain: 12,
    sound: 'slash_finisher',
  },
  abyssal_reel: {
    kind: 'abyssal_reel',
    cd: 5.0,
    mana: 12,
    dmgMul: 1.6,
    color: 0x4fe6e0,
    scale: 1.3,
    range: 16,
    resGain: 12,
    sound: 'zipline_latch',
  },
  cinder_cluster: {
    kind: 'cinder_cluster',
    cd: 4.5,
    mana: 14,
    dmgMul: 1.45,
    color: 0xff7a2a,
    scale: 1.3,
    range: 16,
    resGain: 11,
    sound: 'slam',
  },
  arrow_rain: {
    kind: 'arrow_rain',
    cd: 5.0,
    mana: 14,
    dmgMul: 1.5,
    color: 0xf6a0f0,
    scale: 1.35,
    range: 22,
    resGain: 12,
    sound: 'bow',
  },
  comet_barrage: {
    kind: 'comet_barrage',
    cd: 5.5,
    mana: 16,
    dmgMul: 1.75,
    color: 0x6ce8ff,
    scale: 1.45,
    range: 22,
    resGain: 13,
    sound: 'ult_starfall',
  },
  tailwind_jump: {
    kind: 'tailwind_jump',
    cd: 4.5,
    mana: 12,
    dmgMul: 1.35,
    color: 0x9ab6ff,
    scale: 1.25,
    range: 10,
    resGain: 11,
    sound: 'bow',
  },
  nova_collapse: {
    kind: 'nova_collapse',
    cd: 6.0,
    mana: 20,
    dmgMul: 1.9,
    color: 0xffd27a,
    scale: 1.55,
    range: 16,
    resGain: 14,
    sound: 'ult_singularity',
  },
  pack_execute: {
    kind: 'pack_execute',
    cd: 5.0,
    mana: 14,
    dmgMul: 1.6,
    color: 0xffd27a,
    scale: 1.35,
    range: 18,
    resGain: 12,
    sound: 'ult_stampede',
  },
  shrapnel_spiral: {
    kind: 'shrapnel_spiral',
    cd: 5.0,
    mana: 14,
    dmgMul: 1.5,
    color: 0xc07bff,
    scale: 1.35,
    range: 12,
    resGain: 12,
    sound: 'whip',
  },

  // ---- 3 Style Fallbacks ----
  guard_lunge: {
    kind: 'guard_lunge',
    cd: 3.5,
    mana: 8,
    dmgMul: 1.45,
    color: 0xffe27a,
    scale: 1.05,
    range: 5,
    resGain: 8,
    sound: 'slash_finisher',
  },
  pierce_shot: {
    kind: 'pierce_shot',
    cd: 3.5,
    mana: 8,
    dmgMul: 1.5,
    color: 0x9ad0ff,
    scale: 1.05,
    range: 20,
    resGain: 8,
    sound: 'bow',
  },
  arcane_pulse: {
    kind: 'arcane_pulse',
    cd: 3.8,
    mana: 12,
    dmgMul: 1.45,
    color: 0x9a8aff,
    scale: 1.1,
    range: 7,
    resGain: 9,
    sound: 'magic',
  },
};

export const HEAVY_ART_BY_ITEM: Readonly<Record<string, HeavyArtKind>> = {
  // 10 Brand-New Hero Weapons
  ashen_katana: 'ember_draw',
  veil_odachi: 'dim_sheath',
  hollow_scythe: 'spore_throw',
  seam_reaper: 'soul_guillotine',
  thorn_fangs: 'vine_vault',
  eclipse_fangs: 'mirror_ambush',
  spore_grimoire: 'bloom_ring',
  astral_codex: 'constellation',
  prism_raillance: 'prism_rail',
  solstice_lance: 'meteor_joust',

  // Existing Iconic / Boss / Vault / Apex Weapons
  eclipse_cleaver: 'crescent_sunder',
  cairn_edge: 'crescent_sunder',
  world_breaker: 'tectonic_shatter',
  seam_breaker: 'tectonic_shatter',
  woodland_cleaver: 'briar_eruption',
  solstice_halberd: 'solar_whirl',
  ward_aegis_blade: 'solar_whirl',
  void_harpoon: 'abyssal_reel',
  ember_flail: 'cinder_cluster',
  ash_cinder_bow: 'cinder_cluster',
  sky_weaver_bow: 'arrow_rain',
  lunar_longbow: 'arrow_rain',
  cairn_bow: 'arrow_rain',
  comet_bow: 'comet_barrage',
  starfall_blade: 'comet_barrage',
  gale_greatbow: 'tailwind_jump',
  prism_crossbow: 'tailwind_jump',
  nova_conduit: 'nova_collapse',
  halo_scepter: 'nova_collapse',
  cairn_staff: 'nova_collapse',
  sovereign_lash: 'pack_execute',
  prism_totem: 'pack_execute',
  thorn_lash: 'pack_execute',
  prism_lash: 'pack_execute',
  cairn_totem: 'pack_execute',
  splitter_glaive: 'shrapnel_spiral',
  sand_chakram: 'shrapnel_spiral',
  spore_well_staff: 'bloom_ring',
  seeker_harp: 'bloom_ring',
  tempest_arc_focus: 'prism_rail',
  tempest_halberd: 'prism_rail',
  prism_star_focus: 'constellation',
  long_pike: 'meteor_joust',

  // 6 Mythic Boss Signature Weapons
  glacial_halberd: 'soul_guillotine',
  crucible_maul: 'tectonic_shatter',
  vajra_stormspear: 'meteor_joust',
  seraph_prismbow: 'arrow_rain',
  abyssal_twinblades: 'mirror_ambush',
  arbiter_greatsword: 'crescent_sunder',

  // 2 Mythic Nightlord / Void-Rift Relics (Kāla-Nāsa)
  nightlord_greatsword: 'crescent_sunder',
  night_tear_orb: 'nova_collapse',
};

/** Resolve the Signature Heavy Attack definition for any item key, with clean style fallbacks. */
export function heavyArtForItem(itemKey: string, weaponStyle?: string): HeavyArtDef {
  const mapped = HEAVY_ART_BY_ITEM[itemKey];
  if (mapped) return { ...HEAVY_ARTS[mapped], key: itemKey };
  const fallback: HeavyArtKind =
    weaponStyle === 'ranged' ? 'pierce_shot'
    : weaponStyle === 'magic' || weaponStyle === 'summon' ? 'arcane_pulse'
    : 'guard_lunge';
  return { ...HEAVY_ARTS[fallback], key: itemKey };
}

export type HeroWeaponFamily = 'katana' | 'scythe' | 'fangs' | 'grimoire' | 'raillance' | 'lance';

export interface HeroWeaponSpec {
  readonly key: string;
  readonly family: HeroWeaponFamily;
  readonly tier: number;
  readonly rarity: number;
  readonly icon: IconSpec;
  readonly weapon: NonNullable<ItemDef['weapon']>;
  readonly heavyArt: HeavyArtKind;
}

/**
 * 10 Brand-New Hero Weapons across 6 new weapon families (Katana/Odachi, Scythe, Dual Fangs, Grimoire/Codex,
 * Rail-Lance, Jousting Lance) ready to paste straight into `src/data/items.ts` & text JSONs.
 */
export const NEW_HERO_WEAPON_SPECS: readonly HeroWeaponSpec[] = [
  {
    key: 'ashen_katana',
    family: 'katana',
    tier: 4,
    rarity: 3,
    icon: { t: 'katana', a: 0xff7a2a, b: 0x2a1a18, c: 0xffe06a },
    weapon: { style: 'melee' as Style, dmg: 32, rate: 2.7, knock: 4, reach: 4.3 },
    heavyArt: 'ember_draw',
  },
  {
    key: 'veil_odachi',
    family: 'katana',
    tier: 8,
    rarity: 5,
    icon: { t: 'odachi', a: 0xd86af6, b: 0x1b1526, c: 0xff5ce0 },
    weapon: { style: 'melee' as Style, dmg: 74, rate: 2.15, knock: 6.5, reach: 5.4 },
    heavyArt: 'dim_sheath',
  },
  {
    key: 'hollow_scythe',
    family: 'scythe',
    tier: 6,
    rarity: 4,
    icon: { t: 'scythe', a: 0x4ae6b8, b: 0x2f4a44, c: 0xb6ff8a },
    weapon: { style: 'melee' as Style, dmg: 46, rate: 1.9, knock: 5, reach: 5.0 },
    heavyArt: 'spore_throw',
  },
  {
    key: 'seam_reaper',
    family: 'scythe',
    tier: 9,
    rarity: 5,
    icon: { t: 'scythe', a: 0x5ab8ff, b: 0x2a1a40, c: 0xf6a0f0 },
    weapon: { style: 'melee' as Style, dmg: 86, rate: 2.05, knock: 6, reach: 5.5 },
    heavyArt: 'soul_guillotine',
  },
  {
    key: 'thorn_fangs',
    family: 'fangs',
    tier: 3,
    rarity: 2,
    icon: { t: 'fangs', a: 0x6ae05a, b: 0x5a3a1a, c: 0xb8ff98 },
    weapon: { style: 'melee' as Style, dmg: 22, rate: 3.1, knock: 3, reach: 3.6 },
    heavyArt: 'vine_vault',
  },
  {
    key: 'eclipse_fangs',
    family: 'fangs',
    tier: 9,
    rarity: 5,
    icon: { t: 'fangs', a: 0xc07bff, b: 0x1e1830, c: 0xffb45a },
    weapon: { style: 'melee' as Style, dmg: 68, rate: 3.3, knock: 4, reach: 3.9 },
    heavyArt: 'mirror_ambush',
  },
  {
    key: 'spore_grimoire',
    family: 'grimoire',
    tier: 5,
    rarity: 3,
    icon: { t: 'grimoire', a: 0x4ae6b8, b: 0x6a3f9a, c: 0xb8fff0 },
    weapon: { style: 'magic' as Style, dmg: 36, rate: 2.3, knock: 2, reach: 4.0, proj: 'sporebomb', mana: 11, projSpeed: 28 },
    heavyArt: 'bloom_ring',
  },
  {
    key: 'astral_codex',
    family: 'grimoire',
    tier: 8,
    rarity: 5,
    icon: { t: 'grimoire', a: 0x6ce8ff, b: 0x2a3a6a, c: 0xffe27a },
    weapon: { style: 'magic' as Style, dmg: 72, rate: 2.2, knock: 3, reach: 4.0, proj: 'aetherbolt', mana: 16, projSpeed: 36 },
    heavyArt: 'constellation',
  },
  {
    key: 'prism_raillance',
    family: 'raillance',
    tier: 8,
    rarity: 5,
    icon: { t: 'raillance', a: 0xf6a0f0, b: 0x5ab8ff, c: 0xffffff },
    weapon: { style: 'ranged' as Style, dmg: 68, rate: 1.55, knock: 5, reach: 4.5, proj: 'prismray', ammo: false, projSpeed: 64 },
    heavyArt: 'prism_rail',
  },
  {
    key: 'solstice_lance',
    family: 'lance',
    tier: 10,
    rarity: 6,
    icon: { t: 'lance', a: 0xffd27a, b: 0xff7a2a, c: 0xffffff },
    weapon: { style: 'melee' as Style, dmg: 96, rate: 1.85, knock: 8.5, reach: 5.6 },
    heavyArt: 'meteor_joust',
  },
];

const HERO_BY_KEY = new Map<string, HeroWeaponSpec>(NEW_HERO_WEAPON_SPECS.map((s) => [s.key, s]));

export const heroWeaponSpecOf = (key: string | undefined): HeroWeaponSpec | null =>
  key ? HERO_BY_KEY.get(key) ?? null : null;

