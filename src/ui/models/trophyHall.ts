// Pure view-model for the 13-Boss Trophy Hall inside the Journal / Awakening Compendium.
// Reads canonical boss defeat & trophy unlock flags against src/data/trophies.ts, maps every
// TrophyArchetype to named 49-color kit palette tones, and aggregates active Sanctuary Auras.
import { tx } from '../../core/text';
import {
  BOSS_TROPHIES,
  type BossTrophyDef,
  type TrophyArchetype,
  type TrophyAuraStat,
  type TrophyAuraStatKey,
  type TrophyCategory,
  type TrophyTier,
} from '../../data/trophies';
import type { Colour } from '../kit/palette';

export type TrophyFilter = 'all' | 'story' | 'domain';

export interface TrophyPalettePair {
  readonly accent: Colour;
  readonly core: Colour;
}

export interface TrophyEntryModel {
  id: string;
  mobKey: string;
  title: string;
  category: TrophyCategory;
  order: number;
  tier: TrophyTier;
  archetype: TrophyArchetype;
  archetypeLabel: string;
  accentHex: number;
  coreHex: number;
  accentColour: Colour;
  coreColour: Colour;
  unlocked: boolean;
  auraStat: TrophyAuraStat;
  auraLabel: string;
  auraBonusText: string;
}

export interface SanctuaryAuraEntry {
  stat: TrophyAuraStatKey;
  value: number;
  unit: 'flat' | 'pct';
  text: string;
}

export interface TrophyHallModel {
  activeFilter: TrophyFilter;
  all: TrophyEntryModel[];
  items: TrophyEntryModel[];
  unlockedCount: number;
  total: number;
  storyUnlocked: number;
  storyTotal: number;
  domainUnlocked: number;
  domainTotal: number;
  activeAuras: SanctuaryAuraEntry[];
  auraSummaryText: string;
}

/** Named kit palette colour pairs for all 13 Boss Trophy archetypes (no raw hex literals). */
export const TROPHY_ARCHETYPE_COLOURS: Readonly<Record<TrophyArchetype, TrophyPalettePair>> = {
  iron_horn: { accent: 'growth', core: 'growth.dk' },
  serpent_fang: { accent: 'ember', core: 'blood' },
  bone_crest: { accent: 'arm', core: 'ember.lt' },
  mire_skull: { accent: 'cyan.lt', core: 'violet.dk' },
  tidal_trident: { accent: 'arm.lt', core: 'ember.hi' },
  prism_shard: { accent: 'rose.lt', core: 'arm.lt' },
  antler_crown: { accent: 'violet.lt', core: 'clay.lt' },
  ember_mask: { accent: 'ember.lt', core: 'ember' },
  obsidian_blade: { accent: 'rose.dk', core: 'ember.lt' },
  tempest_halberd: { accent: 'cyan.lt', core: 'arm.lt' },
  frost_spire: { accent: 'cyan.lt', core: 'arm.dk' },
  solar_halo: { accent: 'ember', core: 'ember.hi' },
  shattered_night_crown: { accent: 'violet.dk', core: 'cyan.lt' },
};

/** Canonical defeat flag(s) that unlock each of the 13 boss trophies. */
const BOSS_UNLOCK_FLAGS: Readonly<Record<string, readonly string[]>> = {
  b_colossus: ['boss:1'],
  b_maw: ['boss:2'],
  b_warden: ['boss:3'],
  b_sporemother: ['boss:4'],
  b_regent: ['boss:5'],
  b_luminarch: ['boss:6'],
  b_hart: ['boss:7'],
  b_sovereign: ['boss:8'],
  b_eclipse: ['domain:moonsword', 'domain:eclipse'],
  b_tempest: ['domain:tempest'],
  b_glacies: ['domain:frost', 'domain:glacies'],
  b_ignis: ['domain:solar', 'domain:ignis'],
  b_void: ['domain:void'],
};

/** Whether the trophy for `def` is unlocked by defeat flags or an explicit `trophy:<id>` flag. */
export function isTrophyUnlocked(def: BossTrophyDef, flags: ReadonlySet<string>): boolean {
  if (flags.has(`trophy:${def.id}`)) return true;
  const defeatFlags = BOSS_UNLOCK_FLAGS[def.mobKey];
  if (defeatFlags) {
    for (const f of defeatFlags) {
      if (flags.has(f)) return true;
    }
  }
  return false;
}

function formatAuraBonus(stat: TrophyAuraStatKey, value: number): string {
  return tx(`ui.books:trp_stat.${stat}`, { n: value });
}

/** Build the pure 13-Boss Trophy Hall view-model from world/player flags and an optional category filter. */
export function trophyHallModel(
  flags: ReadonlySet<string>,
  activeFilter: TrophyFilter = 'all',
): TrophyHallModel {
  const sorted = [...BOSS_TROPHIES].sort((a, b) => a.order - b.order);

  const all: TrophyEntryModel[] = sorted.map((def) => {
    const palette = TROPHY_ARCHETYPE_COLOURS[def.archetype];
    const unlocked = isTrophyUnlocked(def, flags);
    const auraBonusText = formatAuraBonus(def.auraStat.stat, def.auraStat.value);
    return {
      id: def.id,
      mobKey: def.mobKey,
      title: def.title,
      category: def.category,
      order: def.order,
      tier: def.tier,
      archetype: def.archetype,
      archetypeLabel: tx(`ui.books:trp_arch.${def.archetype}`),
      accentHex: def.accentHex,
      coreHex: def.coreHex,
      accentColour: palette.accent,
      coreColour: palette.core,
      unlocked,
      auraStat: def.auraStat,
      auraLabel: tx('ui.books:trp_aura_head', { bonus: auraBonusText }),
      auraBonusText,
    };
  });

  const items = activeFilter === 'all' ? all : all.filter((t) => t.category === activeFilter);

  let storyUnlocked = 0;
  let storyTotal = 0;
  let domainUnlocked = 0;
  let domainTotal = 0;
  const auraMap = new Map<TrophyAuraStatKey, { stat: TrophyAuraStatKey; value: number; unit: 'flat' | 'pct' }>();

  for (const t of all) {
    if (t.category === 'story') {
      storyTotal++;
      if (t.unlocked) storyUnlocked++;
    } else {
      domainTotal++;
      if (t.unlocked) domainUnlocked++;
    }
    if (t.unlocked) {
      const prev = auraMap.get(t.auraStat.stat);
      if (prev) prev.value += t.auraStat.value;
      else auraMap.set(t.auraStat.stat, { stat: t.auraStat.stat, value: t.auraStat.value, unit: t.auraStat.unit });
    }
  }

  const activeAuras: SanctuaryAuraEntry[] = [...auraMap.values()].map((a) => ({
    ...a,
    text: formatAuraBonus(a.stat, a.value),
  }));

  const auraSummaryText = activeAuras.length
    ? activeAuras.map((a) => a.text).join(', ')
    : tx('ui.books:trp_none');

  return {
    activeFilter,
    all,
    items,
    unlockedCount: storyUnlocked + domainUnlocked,
    total: all.length,
    storyUnlocked,
    storyTotal,
    domainUnlocked,
    domainTotal,
    activeAuras,
    auraSummaryText,
  };
}
