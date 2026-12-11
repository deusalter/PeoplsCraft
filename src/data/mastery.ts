// Weapon Tempering & Star-Forged Mastery (+1 to +5 Awakened) data catalog.
// Pure deterministic definitions — zero DOM/Three.js dependencies.
import type { Style } from './items';

export const MAX_TEMPER_LEVEL = 5 as const;

export type TemperLevel = 0 | 1 | 2 | 3 | 4 | 5;
export type TemperTierLevel = 1 | 2 | 3 | 4 | 5;

export type TemperTierKey = 'honed' | 'tempered' | 'resonant' | 'ascended' | 'star_forged';
export type CapstoneKey = 'sunder_edge' | 'astral_echo' | 'pierce_cascade' | 'twin_spirit';

export type TemperCostEntry = readonly [itemKey: string, count: number];

export interface TemperTierDef {
  readonly level: TemperTierLevel;
  readonly key: TemperTierKey;
  readonly name: string;
  /** Short badge prefix, e.g. '+1 Honed' .. '+5 Star-Forged'. */
  readonly label: string;
  /** Accent hex color for HUD, toasts, and forge VFX. */
  readonly color: number;
  /** Escalating material costs (all item keys exist in `ITEMS`). */
  readonly costs: readonly TemperCostEntry[];
  /** Additive weapon damage multiplier (0.08 = +8% .. 0.48 = +48%). */
  readonly damageMul: number;
  /** Additive Weapon Resonance gain multiplier (0.06 = +6% .. 0.35 = +35%). */
  readonly resonanceGainMul: number;
  /** Additive critical strike chance bonus (0.02 = +2% .. 0.12 = +12%). */
  readonly critBonus: number;
  /** True only at +5 Star-Forged, unlocking the weapon-style Awakened Capstone Perk. */
  readonly unlocksCapstone: boolean;
}

export interface CapstonePerkDef {
  readonly key: CapstoneKey;
  readonly name: string;
  readonly style: Style;
  readonly color: number;
  readonly summary: string;
  /** Style-specific deterministic tuning parameters consumed by combat systems. */
  readonly params: Readonly<Record<string, number>>;
}

/**
 * Five escalating Weapon Tempering tiers (+1 Honed through +5 Star-Forged).
 * Every material key in `costs` corresponds to a real craft/drop item in `src/data/items.ts`.
 */
export const TEMPER_TIERS: readonly TemperTierDef[] = [
  {
    level: 1,
    key: 'honed',
    name: 'Honed',
    label: '+1 Honed',
    color: 0xd4d6dc,
    costs: [
      ['iron_bar', 4],
      ['mana_crystal', 2],
    ],
    damageMul: 0.08,
    resonanceGainMul: 0.06,
    critBonus: 0.02,
    unlocksCapstone: false,
  },
  {
    level: 2,
    key: 'tempered',
    name: 'Tempered',
    label: '+2 Tempered',
    color: 0xff9a3c,
    costs: [
      ['cinder_bar', 4],
      ['lumenite', 3],
      ['ember_dust', 4],
    ],
    damageMul: 0.16,
    resonanceGainMul: 0.12,
    critBonus: 0.04,
    unlocksCapstone: false,
  },
  {
    level: 3,
    key: 'resonant',
    name: 'Resonant',
    label: '+3 Resonant',
    color: 0x6ce8ff,
    costs: [
      ['umbrite_bar', 4],
      ['seam_essence', 3],
      ['shard', 4],
    ],
    damageMul: 0.25,
    resonanceGainMul: 0.19,
    critBonus: 0.06,
    unlocksCapstone: false,
  },
  {
    level: 4,
    key: 'ascended',
    name: 'Ascended',
    label: '+4 Ascended',
    color: 0xc87aff,
    costs: [
      ['aether_bar', 4],
      ['prism_bar', 4],
      ['star_shard', 3],
    ],
    damageMul: 0.36,
    resonanceGainMul: 0.27,
    critBonus: 0.09,
    unlocksCapstone: false,
  },
  {
    level: 5,
    key: 'star_forged',
    name: 'Star-Forged',
    label: '+5 Star-Forged',
    color: 0xffe27a,
    costs: [
      ['eclipse_bar', 5],
      ['star_shard', 6],
      ['seam_essence', 6],
      ['moon_sliver', 4],
    ],
    damageMul: 0.48,
    resonanceGainMul: 0.35,
    critBonus: 0.12,
    unlocksCapstone: true,
  },
];

export const TEMPER_TIER_BY_LEVEL: ReadonlyMap<number, TemperTierDef> = new Map(
  TEMPER_TIERS.map((tier) => [tier.level, tier]),
);

/**
 * Awakened Capstone Perks unlocked exclusively at +5 Star-Forged, matched to weapon style.
 */
export const AWAKENED_CAPSTONES: Readonly<Record<Style, CapstonePerkDef>> = {
  melee: {
    key: 'sunder_edge',
    name: 'Sunder Edge',
    style: 'melee',
    color: 0xffb84a,
    summary: 'Critical and heavy melee strikes shred 25% armor and unleash a 35% crescent cleave shockwave.',
    params: { armorShred: 0.25, cleaveMul: 0.35, cleaveRadius: 3.5 },
  },
  magic: {
    key: 'astral_echo',
    name: 'Astral Echo',
    style: 'magic',
    color: 0x7ce8ff,
    summary: 'Spells weave a delayed Astral Echo bolt for 35% spell damage and refund 20% mana on critical hits.',
    params: { echoDmgMul: 0.35, manaRefundMul: 0.2 },
  },
  ranged: {
    key: 'pierce_cascade',
    name: 'Pierce Cascade',
    style: 'ranged',
    color: 0xf6a0f0,
    summary: 'Projectiles pierce +1 extra target and fracture on critical hits into 2 star-splinters for 30% damage.',
    params: { extraPierce: 1, cascadeCount: 2, cascadeDmgMul: 0.3 },
  },
  summon: {
    key: 'twin_spirit',
    name: 'Twin Spirit',
    style: 'summon',
    color: 0x62f2c8,
    summary: 'Grants +1 bonus minion slot and echoes summon strikes with a Twin Spirit lash (+25% summon haste).',
    params: { bonusMinions: 1, spiritHasteMul: 0.25, echoDmgMul: 0.25 },
  },
};

/** Look up a tempering tier by level (1..5), or null for 0 / out-of-range. */
export function temperTierOf(level: number): TemperTierDef | null {
  if (!Number.isInteger(level)) return null;
  return TEMPER_TIER_BY_LEVEL.get(level) ?? null;
}

/** Return the +5 Star-Forged Awakened Capstone Perk for a weapon style. */
export function capstoneForStyle(style: Style): CapstonePerkDef {
  return AWAKENED_CAPSTONES[style];
}
