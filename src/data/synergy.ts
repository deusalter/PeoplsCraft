// WuWa-inspired Cross-Weapon Combat Synergy data: 4 Elements, 6 Elemental Reactions, and 5 Intro Strike styles.
// 100% machine-keyed (zero raw English UI prose in runtime fields; player-facing copy lives in text JSONs).
import type { ActiveSkillKey } from './activeSkills';
import { heroWeaponSpecOf } from './heavyArts';
import { ITEMS } from './items';

/** The four elemental affinities carried by tier weapons, hero weapons, and active skills. */
export type ElementKind = 'ember' | 'storm' | 'rift' | 'frost';

/** Ordered list of all four elemental affinities. */
export const ELEMENTS: readonly ElementKind[] = ['ember', 'storm', 'rift', 'frost'];

/** Canonical HDR accent colors for each element (hex RGB). */
export const ELEMENT_COLORS: Readonly<Record<ElementKind, number>> = {
  /** Blazing solar-cinder flame. */
  ember: 0xff7a2a,
  /** Crackling skyrift arc lightning. */
  storm: 0x68d4ff,
  /** Void-eclipse dimensional rift. */
  rift: 0xc85eff,
  /** Crystalline rime prism frost. */
  frost: 0x8ceeff,
};

/** The six explosive cross-elemental combat reactions. */
export type ReactionKind =
  | 'eclipse_detonation'
  | 'gravity_arc'
  | 'overload_nova'
  | 'thermal_shatter'
  | 'superconduct'
  | 'crystal_collapse';

/** Machine-keyed definition of an elemental reaction. */
export interface ReactionDef {
  readonly kind: ReactionKind;
  readonly pair: readonly [ElementKind, ElementKind];
  readonly color: number;
  readonly radius: number;
  readonly dmgMul: number;
  readonly sound: string;
  readonly pitch: number;
}

/**
 * All 6 symmetric cross-elemental reactions:
 * - `eclipse_detonation` (`ember + rift`): huge implosion + `MS_LOOSE` + bonus burst.
 * - `gravity_arc` (`storm + rift`): pulls nearby foes together + chains lightning to up to 4 hostiles.
 * - `overload_nova` (`ember + storm`): fiery blast launching non-bosses skyward (`vy += 8.5`) + `MS_BURN`.
 * - `thermal_shatter` (`frost + ember`): massive 1.85x brittle crit shatter + heavy knockback.
 * - `superconduct` (`frost + storm`): arcs frost-lightning applying `MS_PIN` + `MS_LOOSE` across up to 4 foes.
 * - `crystal_collapse` (`frost + rift`): fires 4 radial piercing `prismray` splinters outward.
 */
export const REACTIONS: Readonly<Record<ReactionKind, ReactionDef>> = {
  /** Ember + Rift: violet-crimson void implosion that loosens armor and detonates for heavy burst damage. */
  eclipse_detonation: {
    kind: 'eclipse_detonation',
    pair: ['ember', 'rift'],
    color: 0xff3898,
    radius: 7,
    dmgMul: 1.7,
    sound: 'domain_shatter',
    pitch: 1.05,
  },
  /** Storm + Rift: spatial tether pull that clusters foes and chains storm-void arcs across up to 4 hostiles. */
  gravity_arc: {
    kind: 'gravity_arc',
    pair: ['storm', 'rift'],
    color: 0xa45eff,
    radius: 8.5,
    dmgMul: 1.25,
    sound: 'thunder',
    pitch: 1.25,
  },
  /** Ember + Storm: volatile thermal-arc blast launching non-boss foes skyward and igniting them. */
  overload_nova: {
    kind: 'overload_nova',
    pair: ['ember', 'storm'],
    color: 0xff8c28,
    radius: 7.5,
    dmgMul: 1.45,
    sound: 'meteor_impact',
    pitch: 1.08,
  },
  /** Frost + Ember: brittle crystal-heat fracture dealing a guaranteed 1.85x critical shatter with knockback. */
  thermal_shatter: {
    kind: 'thermal_shatter',
    pair: ['frost', 'ember'],
    color: 0xffcf6a,
    radius: 6.5,
    dmgMul: 1.85,
    sound: 'crit',
    pitch: 0.95,
  },
  /** Frost + Storm: cryo-conductive surge arcing across up to 4 hostiles to pin and loosen defenses. */
  superconduct: {
    kind: 'superconduct',
    pair: ['frost', 'storm'],
    color: 0x64dcff,
    radius: 8,
    dmgMul: 1.15,
    sound: 'thunder',
    pitch: 1.45,
  },
  /** Frost + Rift: collapsing prism singularity that hurls 4 radial piercing `prismray` splinters outward. */
  crystal_collapse: {
    kind: 'crystal_collapse',
    pair: ['frost', 'rift'],
    color: 0xd088ff,
    radius: 7,
    dmgMul: 1.3,
    sound: 'break_crystal',
    pitch: 1.1,
  },
};

const REACTION_BY_PAIR: Readonly<Record<string, ReactionDef>> = (() => {
  const map: Record<string, ReactionDef> = {};
  for (const def of Object.values(REACTIONS)) {
    const [a, b] = def.pair;
    map[`${a}:${b}`] = def;
    map[`${b}:${a}`] = def;
  }
  return map;
})();

/** Symmetric cross-elemental reaction lookup. Returns `null` when `a === b`. */
export function reactionFor(a: ElementKind, b: ElementKind): ReactionDef | null {
  if (a === b) return null;
  return REACTION_BY_PAIR[`${a}:${b}`] ?? null;
}

/** Explicit elemental mapping for iconic, boss, vault, apex, and hero weapons. */
export const WEAPON_ELEMENTS: Readonly<Record<string, ElementKind>> = {
  // Ember — molten, solar, ashen, cairn, and desert-heat armaments
  ashen_katana: 'ember',
  solstice_lance: 'ember',
  ember_flail: 'ember',
  solstice_halberd: 'ember',
  ash_cinder_bow: 'ember',
  sand_chakram: 'ember',
  ward_aegis_blade: 'ember',
  nova_conduit: 'ember',
  cairn_edge: 'ember',
  cairn_bow: 'ember',
  cairn_staff: 'ember',
  cairn_totem: 'ember',
  crucible_maul: 'ember',
  arbiter_greatsword: 'ember',

  // Storm — skyrift, gale, lightning, and wild-wind armaments
  tempest_arc_focus: 'storm',
  gale_greatbow: 'storm',
  seeker_harp: 'storm',
  sky_weaver_bow: 'storm',
  woodland_cleaver: 'storm',
  thorn_lash: 'storm',
  thorn_fangs: 'storm',
  splitter_glaive: 'storm',
  long_pike: 'storm',
  vajra_stormspear: 'storm',
  seraph_prismbow: 'storm',

  // Rift — eclipse, void, seam, lunar, and umbral armaments
  eclipse_cleaver: 'rift',
  eclipse_fangs: 'rift',
  veil_odachi: 'rift',
  seam_reaper: 'rift',
  seam_breaker: 'rift',
  void_harpoon: 'rift',
  world_breaker: 'rift',
  lunar_longbow: 'rift',
  sovereign_lash: 'rift',
  abyssal_twinblades: 'rift',
  nightlord_greatsword: 'rift',
  night_tear_orb: 'rift',

  // Frost — prism, crystal, hollow, astral, starfall, and lumen armaments
  hollow_scythe: 'frost',
  spore_grimoire: 'frost',
  spore_well_staff: 'frost',
  astral_codex: 'frost',
  starfall_blade: 'frost',
  comet_bow: 'frost',
  halo_scepter: 'frost',
  prism_raillance: 'frost',
  prism_crossbow: 'frost',
  prism_star_focus: 'frost',
  prism_lash: 'frost',
  glacial_halberd: 'frost',
};

const PREFIX_ELEMENTS: readonly (readonly [string, ElementKind])[] = [
  ['cinder_', 'ember'],
  ['ashen_', 'ember'],
  ['ash_', 'ember'],
  ['solstice_', 'ember'],
  ['ember_', 'ember'],
  ['cairn_', 'ember'],
  ['tempest_', 'storm'],
  ['gale_', 'storm'],
  ['aether_', 'storm'],
  ['sky_', 'storm'],
  ['eclipse_', 'rift'],
  ['seam_', 'rift'],
  ['void_', 'rift'],
  ['umbrite_', 'rift'],
  ['noctrium_', 'rift'],
  ['veil_', 'rift'],
  ['lunar_', 'rift'],
  ['prism_', 'frost'],
  ['spore_', 'frost'],
  ['astral_', 'frost'],
  ['starfall_', 'frost'],
  ['comet_', 'frost'],
  ['lumenite_', 'frost'],
  ['hollow_', 'frost'],
];

/** Map any weapon item key (iconic, hero, or biome tier) to its elemental affinity, or `null` if non-elemental. */
export function elementOfWeapon(itemKey: string): ElementKind | null {
  if (!itemKey) return null;
  const exact = WEAPON_ELEMENTS[itemKey];
  if (exact) return exact;
  for (const [prefix, el] of PREFIX_ELEMENTS) {
    if (itemKey.startsWith(prefix)) return el;
  }
  return null;
}

/** Explicit elemental mapping for all 36 discoverable Active Skills (9 per element). */
export const SKILL_ELEMENTS: Readonly<Record<ActiveSkillKey, ElementKind>> = {
  // Ember (9)
  solar_aegis: 'ember',
  ember_brand: 'ember',
  sand_step: 'ember',
  quicksand_sink: 'ember',
  stone_bulwark: 'ember',
  iron_meteor: 'ember',
  volcanic_spire: 'ember',
  crimson_blossom: 'ember',
  solar_pillar: 'ember',

  // Storm (9)
  tempest_spear: 'storm',
  gale_vault: 'storm',
  sky_breaker: 'storm',
  root_snare: 'storm',
  briar_whip: 'storm',
  bog_miasma: 'storm',
  thunder_step: 'storm',
  jade_tempest: 'storm',
  comet_barrage: 'storm',

  // Rift (9)
  lunar_rift: 'rift',
  astral_well: 'rift',
  shadow_swap: 'rift',
  gloom_chains: 'rift',
  eclipse_domain: 'rift',
  moth_swarm: 'rift',
  gravity_well: 'rift',
  void_rift_cut: 'rift',
  abyssal_crown: 'rift',

  // Frost (9)
  frost_ring: 'frost',
  tidal_surge: 'frost',
  prism_clone: 'frost',
  prism_beam: 'frost',
  spore_nova: 'frost',
  star_chorus: 'frost',
  glacial_lance: 'frost',
  aurora_shroud: 'frost',
  mirror_aegis: 'frost',
};

/** Map any discoverable Active Skill key to its elemental affinity, or `null` if unknown. */
export function elementOfSkill(skillKey: string): ElementKind | null {
  if (!skillKey) return null;
  return (SKILL_ELEMENTS as Readonly<Record<string, ElementKind | undefined>>)[skillKey] ?? null;
}

/** Five tailored WuWa Quick-Swap Intro Strike archetypes matched to the weapon swapped INTO. */
export type IntroStyle =
  | 'blade_plunge'
  | 'scythe_reap'
  | 'bow_volley'
  | 'lance_pierce'
  | 'grimoire_vortex';

/** Machine-keyed tuning parameters for each Quick-Swap Intro Strike style. */
export interface IntroStyleDef {
  readonly style: IntroStyle;
  readonly range: number;
  readonly radius: number;
  readonly dmgMul: number;
  readonly sound: string;
  readonly pitch: number;
}

/** Intro Strike tuning table across all 5 weapon-family styles. */
export const INTRO_STYLES: Readonly<Record<IntroStyle, IntroStyleDef>> = {
  /** Katana / Odachi / Sword / Greatsword / Fangs: forward flash-plunge cleave. */
  blade_plunge: {
    style: 'blade_plunge',
    range: 5.5,
    radius: 4.8,
    dmgMul: 1.45,
    sound: 'slash_finisher',
    pitch: 1.15,
  },
  /** Scythe / Whip / Glaive / Chakram / Flail: 360-degree reaping spiral that pulls and loosens foes. */
  scythe_reap: {
    style: 'scythe_reap',
    range: 6.0,
    radius: 6.0,
    dmgMul: 1.35,
    sound: 'whip',
    pitch: 0.9,
  },
  /** Bow / Crossbow / Greatbow / Harpoon / Harp: 5-shot fan volley plus instant aimed snap-strike. */
  bow_volley: {
    style: 'bow_volley',
    range: 16.0,
    radius: 3.5,
    dmgMul: 1.25,
    sound: 'bow',
    pitch: 1.25,
  },
  /** Lance / Rail-Lance / Halberd / Pike: piercing forward joust-lance beam corridor. */
  lance_pierce: {
    style: 'lance_pierce',
    range: 9.5,
    radius: 2.2,
    dmgMul: 1.55,
    sound: 'slam',
    pitch: 1.22,
  },
  /** Grimoire / Codex / Staff / Focus / Conduit / Scepter / Totem: arcane vortex implosion ahead. */
  grimoire_vortex: {
    style: 'grimoire_vortex',
    range: 14.0,
    radius: 6.5,
    dmgMul: 1.4,
    sound: 'ult_singularity',
    pitch: 1.2,
  },
};

const INTRO_STYLE_OVERRIDES: Readonly<Record<string, IntroStyle>> = {
  hollow_scythe: 'scythe_reap',
  seam_reaper: 'scythe_reap',
  thorn_lash: 'scythe_reap',
  prism_lash: 'scythe_reap',
  sovereign_lash: 'scythe_reap',
  splitter_glaive: 'scythe_reap',
  sand_chakram: 'scythe_reap',
  ember_flail: 'scythe_reap',

  solstice_lance: 'lance_pierce',
  prism_raillance: 'lance_pierce',
  solstice_halberd: 'lance_pierce',
  long_pike: 'lance_pierce',

  void_harpoon: 'bow_volley',
  seeker_harp: 'bow_volley',

  spore_grimoire: 'grimoire_vortex',
  astral_codex: 'grimoire_vortex',
  spore_well_staff: 'grimoire_vortex',
  tempest_arc_focus: 'grimoire_vortex',
  prism_star_focus: 'grimoire_vortex',
  nova_conduit: 'grimoire_vortex',
  halo_scepter: 'grimoire_vortex',
  night_tear_orb: 'grimoire_vortex',

  ashen_katana: 'blade_plunge',
  veil_odachi: 'blade_plunge',
  thorn_fangs: 'blade_plunge',
  eclipse_fangs: 'blade_plunge',
  nightlord_greatsword: 'blade_plunge',
};

/** Resolve the Intro Strike archetype for any weapon key, or `null` if the item is not a weapon. */
export function introStyleForWeapon(itemKey: string): IntroStyle | null {
  if (!itemKey) return null;
  const hero = heroWeaponSpecOf(itemKey);
  const def = ITEMS.get(itemKey);
  const wpn = def?.weapon ?? hero?.weapon;
  if (!wpn) return null;

  const exact = INTRO_STYLE_OVERRIDES[itemKey];
  if (exact) return exact;

  const iconType = def?.icon?.t ?? hero?.icon.t ?? '';
  if (iconType === 'scythe' || iconType === 'whip' || iconType === 'chakram') return 'scythe_reap';
  if (iconType === 'lance' || iconType === 'raillance' || iconType === 'halberd' || iconType === 'pike') {
    return 'lance_pierce';
  }
  if (iconType === 'bow' || iconType === 'greatbow' || iconType === 'crossbow') return 'bow_volley';
  if (iconType === 'grimoire' || iconType === 'staff' || iconType === 'focus' || iconType === 'totem') {
    return 'grimoire_vortex';
  }

  if (wpn.style === 'ranged') return 'bow_volley';
  if (wpn.style === 'magic' || wpn.style === 'summon') return 'grimoire_vortex';
  return 'blade_plunge';
}
