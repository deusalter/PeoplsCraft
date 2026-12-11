// Pure view-model for the Boss Bestiary & Loot Table inside the Awakening Compendium.
// Covers all 8 Story Bosses, 5 Endgame Domain Bosses, and 9 Elder Beasts with live
// defeat/sight/kill tracking, elemental matter & harm weaknesses, Sanctuary Aura readouts,
// and inventory-aware drop tables.
import type { RpgMirror } from '../../client/rpg';
import { hasText, tx } from '../../core/text';
import type { Drop } from '../../data/blocks';
import { cxFlag } from '../../data/codex';
import { type HarmKind, MULT, type Matter, creatureHarm } from '../../data/harm';
import { ITEMS } from '../../data/items';
import { MOBS, MOB_LIST } from '../../data/mobs';
import { DOMAIN_BOSS_TROPHIES, STORY_BOSS_TROPHIES, type BossTrophyDef } from '../../data/trophies';
import type { Inventory } from '../../sim/inventory';
import { isTrophyUnlocked } from './trophyHall';

export type BestiaryFilter = 'all' | 'story' | 'domain' | 'elders' | 'undefeated';
export const BESTIARY_FILTERS: readonly BestiaryFilter[] = [
  'all',
  'story',
  'domain',
  'elders',
  'undefeated',
] as const;

export type BestiaryCategory = 'story' | 'domain' | 'elder';

export interface BestiaryDropEntry {
  itemKey: string;
  name: string;
  rarity: number;
  chance: number;
  min: number;
  max: number;
  isTrophy: boolean;
  guaranteed: boolean;
  owned: number;
}

export interface BestiaryEntryModel {
  id: string;
  trophyId: string | null;
  name: string;
  category: BestiaryCategory;
  order: number;
  tier: number;
  hp: number;
  dmg: number;
  def: number;
  realmKey: string;
  realmLabel: string;
  summonKey: string;
  summonHint: string;
  matter: Matter;
  matterLabel: string;
  weaknesses: HarmKind[];
  weaknessLabels: string[];
  seen: boolean;
  defeated: boolean;
  kills: number;
  trophyUnlocked: boolean;
  auraLabel: string | null;
  auraBonusText: string | null;
  iconKey: string;
  drops: BestiaryDropEntry[];
}

export interface BestiaryCounts {
  all: number;
  story: number;
  domain: number;
  elders: number;
  undefeated: number;
  bossesTotal: number;
  bossesDefeated: number;
  storyTotal: number;
  storyDefeated: number;
  domainTotal: number;
  domainDefeated: number;
  eldersTotal: number;
  eldersDefeated: number;
}

export interface BestiaryModel {
  activeFilter: BestiaryFilter;
  all: BestiaryEntryModel[];
  entries: BestiaryEntryModel[];
  counts: BestiaryCounts;
}

const COMBAT_HARMS: readonly HarmKind[] = ['edge', 'weight', 'fire', 'loose'];

const STORY_REALM: Readonly<Record<string, string>> = {
  b_colossus: 'overworld',
  b_maw: 'overworld',
  b_warden: 'overworld',
  b_sporemother: 'hollow',
  b_regent: 'overworld',
  b_luminarch: 'islands',
  b_hart: 'overworld',
  b_sovereign: 'overworld',
};

interface DomainBossMeta {
  readonly realmKey: string;
  readonly matter: Matter;
  readonly hp: number;
  readonly dmg: number;
  readonly def: number;
  readonly drops: readonly Drop[];
}

const DOMAIN_META: Readonly<Record<string, DomainBossMeta>> = {
  b_eclipse: {
    realmKey: 'domain_moonsword',
    matter: 'shade',
    hp: 12000,
    dmg: 78,
    def: 30,
    drops: [
      ['trophy_eclipse', 1, 1, 1],
      ['eclipse_cleaver', 1, 1, 1],
      ['seam_essence', 1, 4, 7],
      ['cleft_moon_echo', 1, 1, 1],
      ['scroll_lunar_rift', 1, 1, 1],
    ],
  },
  b_tempest: {
    realmKey: 'domain_tempest',
    matter: 'pale',
    hp: 14000,
    dmg: 84,
    def: 32,
    drops: [
      ['trophy_tempest', 1, 1, 1],
      ['vajra_stormspear', 1, 1, 1],
      ['tempest_halberd', 1, 1, 1],
      ['seam_essence', 1, 4, 7],
      ['storm_owl_echo', 1, 1, 1],
    ],
  },
  b_glacies: {
    realmKey: 'domain_frost',
    matter: 'crystal',
    hp: 15000,
    dmg: 86,
    def: 34,
    drops: [
      ['trophy_glacies', 1, 1, 1],
      ['glacial_halberd', 1, 1, 1],
      ['eclipse_bar', 1, 3, 6],
      ['star_shard', 1, 2, 4],
      ['seam_essence', 1, 4, 7],
    ],
  },
  b_ignis: {
    realmKey: 'domain_solar',
    matter: 'stone',
    hp: 17500,
    dmg: 92,
    def: 36,
    drops: [
      ['trophy_ignis', 1, 1, 1],
      ['crucible_maul', 1, 1, 1],
      ['seam_essence', 1, 5, 8],
      ['cairn_heart', 0.5, 1, 1],
      ['eclipse_bar', 1, 4, 7],
    ],
  },
  b_void: {
    realmKey: 'domain_void',
    matter: 'lees',
    hp: 22000,
    dmg: 104,
    def: 40,
    drops: [
      ['trophy_void', 1, 1, 1],
      ['nightlord_greatsword', 1, 1, 1],
      ['night_tear_orb', 1, 1, 1],
      ['abyssal_heart', 1, 1, 2],
      ['eclipse_bar', 1, 5, 8],
      ['seam_essence', 1, 6, 10],
    ],
  },
};

const ELDER_SITE_REALM: Readonly<Record<string, string>> = {
  ruinNest: 'overworld',
  swampMud: 'overworld',
  mudStore: 'overworld',
  storeRoom: 'overworld',
  vault: 'hollow',
  columnTop: 'overworld',
  oldStand: 'overworld',
  roost: 'overworld',
  raySpot: 'islands',
  stump: 'islands',
};

function countOwned(inv: Inventory | null, itemKey: string): number {
  if (!inv) return 0;
  let total = inv.count(itemKey);
  if (Array.isArray(inv.armor)) {
    for (const s of inv.armor) if (s && s.k === itemKey) total += s.n;
  }
  if (Array.isArray(inv.acc)) {
    for (const s of inv.acc) if (s && s.k === itemKey) total += s.n;
  }
  return total;
}

function buildDrops(raw: readonly Drop[], inv: Inventory | null): BestiaryDropEntry[] {
  const out: BestiaryDropEntry[] = [];
  const seen = new Set<string>();
  for (const [itemKey, rawChance, min, max] of raw) {
    if (seen.has(itemKey) || !ITEMS.has(itemKey)) continue;
    const def = ITEMS.get(itemKey);
    if (!def) continue;
    seen.add(itemKey);
    const chance = Math.max(0, Math.min(1, rawChance));
    out.push({
      itemKey,
      name: def.name,
      rarity: def.rarity,
      chance,
      min,
      max,
      isTrophy: itemKey.startsWith('trophy_') || Boolean(def.tags?.includes('trophy')),
      guaranteed: chance >= 1,
      owned: countOwned(inv, itemKey),
    });
  }
  return out;
}

function weaknessesFor(matter: Matter): { weaknesses: HarmKind[]; weaknessLabels: string[] } {
  const weaknesses: HarmKind[] = [];
  const weaknessLabels: string[] = [];
  for (const h of COMBAT_HARMS) {
    if (MULT[h][matter] > 1) {
      weaknesses.push(h);
      const key = 'harm.name:' + h;
      weaknessLabels.push(hasText(key) ? tx(key) : h);
    }
  }
  return { weaknesses, weaknessLabels };
}

function matterLabelOf(matter: Matter): string {
  const key = 'matter.name:' + matter;
  return hasText(key) ? tx(key) : matter;
}

function auraFor(trophy: BossTrophyDef): { auraBonusText: string; auraLabel: string } {
  const auraBonusText = tx('ui.books:trp_stat.' + trophy.auraStat.stat, { n: trophy.auraStat.value });
  const auraLabel = tx('ui.books:trp_aura_head', { bonus: auraBonusText });
  return { auraBonusText, auraLabel };
}

function readKills(
  key: string,
  flags: ReadonlySet<string>,
  defeated: boolean,
  extra = 0,
): number {
  let kills = Math.max(extra, flags.has(cxFlag(key, 'habit')) ? 3 : defeated ? 1 : 0);
  const killPrefix = 'kill:' + key + ':';
  const bossKillsPrefix = 'boss_kills:' + key + ':';
  const bossKillsExact = 'boss_kills:' + key;
  if (flags.has(bossKillsExact)) kills = Math.max(kills, 1);
  for (const f of flags) {
    let tail: string | null = null;
    if (f.startsWith(killPrefix)) tail = f.slice(killPrefix.length);
    else if (f.startsWith(bossKillsPrefix)) tail = f.slice(bossKillsPrefix.length);
    if (tail !== null && /^\d+$/.test(tail)) {
      const n = Number.parseInt(tail, 10);
      if (Number.isFinite(n) && n > kills) kills = n;
    }
  }
  return kills;
}

function elderKillsInRpg(mobKey: string, sites: readonly string[], rpg: RpgMirror | null): number {
  if (!rpg) return 0;
  let count = 0;
  const matched = new Set<string>();
  for (const s of sites) {
    if (rpg.elders.has(s)) {
      matched.add(s);
      count++;
    }
  }
  const prefix = mobKey + '@';
  for (const k of rpg.elders.keys()) {
    if (k.startsWith(prefix) && !matched.has(k)) count++;
  }
  return count;
}

export function bossBestiaryModel(
  flags: ReadonlySet<string>,
  rpg: RpgMirror | null = null,
  inv: Inventory | null = null,
  activeFilter: BestiaryFilter = 'all',
): BestiaryModel {
  const all: BestiaryEntryModel[] = [];

  // 1. 8 Story Bosses (order 1..8)
  const storyTrophies = [...STORY_BOSS_TROPHIES].sort((a, b) => a.order - b.order);
  for (const trophy of storyTrophies) {
    const mobDef = MOBS.get(trophy.mobKey);
    if (!mobDef) continue;
    const bossN = mobDef.boss?.n ?? trophy.order;
    const realmKey = STORY_REALM[trophy.mobKey] ?? 'overworld';
    const summonKey = 'ui.books:bst_sum.' + trophy.mobKey;
    const matter = creatureHarm(trophy.mobKey).matter;
    const { weaknesses, weaknessLabels } = weaknessesFor(matter);
    const trophyUnlocked = isTrophyUnlocked(trophy, flags);
    const defeated =
      flags.has('boss:' + bossN) ||
      flags.has(cxFlag(trophy.mobKey, 'kill')) ||
      trophyUnlocked;
    const seen = defeated || flags.has(cxFlag(trophy.mobKey, 'sight'));
    const stoneGrowth = rpg?.stones.get(bossN) ?? 0;
    const kills = readKills(trophy.mobKey, flags, defeated, stoneGrowth);
    const { auraBonusText, auraLabel } = auraFor(trophy);

    all.push({
      id: trophy.mobKey,
      trophyId: trophy.id,
      name: mobDef.name,
      category: 'story',
      order: trophy.order,
      tier: trophy.tier,
      hp: mobDef.hp,
      dmg: mobDef.dmg,
      def: mobDef.def,
      realmKey,
      realmLabel: tx('ui.books:bst_realm.' + realmKey),
      summonKey,
      summonHint: tx(summonKey),
      matter,
      matterLabel: matterLabelOf(matter),
      weaknesses,
      weaknessLabels,
      seen,
      defeated,
      kills,
      trophyUnlocked,
      auraLabel,
      auraBonusText,
      iconKey: trophy.id,
      drops: buildDrops(mobDef.drops, inv),
    });
  }

  // 2. 5 Endgame Domain Bosses (order 9..13)
  const domainTrophies = [...DOMAIN_BOSS_TROPHIES].sort((a, b) => a.order - b.order);
  for (const trophy of domainTrophies) {
    const meta = DOMAIN_META[trophy.mobKey];
    if (!meta) continue;
    const summonKey = 'ui.books:bst_sum.' + trophy.mobKey;
    const { weaknesses, weaknessLabels } = weaknessesFor(meta.matter);
    const trophyUnlocked = isTrophyUnlocked(trophy, flags);
    const defeated = trophyUnlocked || flags.has(cxFlag(trophy.mobKey, 'kill'));
    const seen = defeated || flags.has(cxFlag(trophy.mobKey, 'sight'));
    const kills = readKills(trophy.mobKey, flags, defeated);
    const { auraBonusText, auraLabel } = auraFor(trophy);

    all.push({
      id: trophy.mobKey,
      trophyId: trophy.id,
      name: trophy.title,
      category: 'domain',
      order: trophy.order,
      tier: trophy.tier,
      hp: meta.hp,
      dmg: meta.dmg,
      def: meta.def,
      realmKey: meta.realmKey,
      realmLabel: tx('ui.books:bst_realm.' + meta.realmKey),
      summonKey,
      summonHint: tx(summonKey),
      matter: meta.matter,
      matterLabel: matterLabelOf(meta.matter),
      weaknesses,
      weaknessLabels,
      seen,
      defeated,
      kills,
      trophyUnlocked,
      auraLabel,
      auraBonusText,
      iconKey: trophy.id,
      drops: buildDrops(meta.drops, inv),
    });
  }

  // 3. 9 Elder Beasts (order 14..22)
  const elders = MOB_LIST.filter((m) => m.elder);
  elders.forEach((m, idx) => {
    const spec = m.elder!;
    const realmKey = ELDER_SITE_REALM[spec.sites[0]] ?? 'overworld';
    const summonKey = 'ui.books:bst_sum.' + m.key;
    const matter = creatureHarm(m.key).matter;
    const { weaknesses, weaknessLabels } = weaknessesFor(matter);
    const rpgKills = elderKillsInRpg(m.key, spec.sites, rpg);
    const defeated = flags.has(cxFlag(m.key, 'kill')) || rpgKills > 0;
    const seen = defeated || flags.has(cxFlag(m.key, 'sight'));
    const kills = readKills(m.key, flags, defeated, rpgKills);
    const tier = spec.sort === 2 ? (m.hp >= 4000 ? 4 : 3) : m.hp >= 3000 ? 2 : 1;
    const rawDrops: Drop[] = [[spec.remains, 1, 1, 1], ...m.drops];

    all.push({
      id: m.key,
      trophyId: null,
      name: m.name,
      category: 'elder',
      order: 14 + idx,
      tier,
      hp: m.hp,
      dmg: m.dmg,
      def: m.def,
      realmKey,
      realmLabel: tx('ui.books:bst_realm.' + realmKey),
      summonKey,
      summonHint: tx(summonKey),
      matter,
      matterLabel: matterLabelOf(matter),
      weaknesses,
      weaknessLabels,
      seen,
      defeated,
      kills,
      trophyUnlocked: false,
      auraLabel: null,
      auraBonusText: null,
      iconKey: spec.remains,
      drops: buildDrops(rawDrops, inv),
    });
  });

  let storyTotal = 0;
  let storyDefeated = 0;
  let domainTotal = 0;
  let domainDefeated = 0;
  let eldersTotal = 0;
  let eldersDefeated = 0;
  let undefeated = 0;

  for (const e of all) {
    if (!e.defeated) undefeated++;
    if (e.category === 'story') {
      storyTotal++;
      if (e.defeated) storyDefeated++;
    } else if (e.category === 'domain') {
      domainTotal++;
      if (e.defeated) domainDefeated++;
    } else {
      eldersTotal++;
      if (e.defeated) eldersDefeated++;
    }
  }

  const entries =
    activeFilter === 'all'
      ? all
      : activeFilter === 'story'
        ? all.filter((e) => e.category === 'story')
        : activeFilter === 'domain'
          ? all.filter((e) => e.category === 'domain')
          : activeFilter === 'elders'
            ? all.filter((e) => e.category === 'elder')
            : all.filter((e) => !e.defeated);

  const counts: BestiaryCounts = {
    all: all.length,
    story: storyTotal,
    domain: domainTotal,
    elders: eldersTotal,
    undefeated,
    bossesTotal: storyTotal + domainTotal,
    bossesDefeated: storyDefeated + domainDefeated,
    storyTotal,
    storyDefeated,
    domainTotal,
    domainDefeated,
    eldersTotal,
    eldersDefeated,
  };

  return {
    activeFilter,
    all,
    entries,
    counts,
  };
}
