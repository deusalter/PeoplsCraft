// Pure view-models for the World Lore Codex (26 entries across Sites, The Eight, and Realms)
// and the Adventure & Combat Ledger (9 progression rows + weighted Mastery Rank).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import type { RpgMirror } from '../../client/rpg';
import { type Slots, hasText, tx } from '../../core/text';
import { EIGHT_STEPS, SUBJECT, type Step, cxFlag } from '../../data/codex';
import { DIMS } from '../../data/dims';
import { BOSSES } from '../../data/mobs';
import { RECIPES } from '../../data/recipes';
import type { TrialGrade, TrialTierKey } from '../../data/trials';
import {
  BOSS_TROPHIES,
  BOSS_TROPHY_BY_MOB,
  type BossTrophyDef,
  resolveBossTrophy,
} from '../../data/trophies';
import type { Inventory, Slot } from '../../sim/inventory';
import type { TrialProgressLike } from './encounterGuide';
import { milestonesModel } from './milestones';
import { townRosterModel } from './townRoster';
import { isTrophyUnlocked } from './trophyHall';

export type LoreCategory = 'sites' | 'eight' | 'realms' | 'ledger';

export const LORE_CATEGORIES: readonly LoreCategory[] = [
  'sites',
  'eight',
  'realms',
  'ledger',
] as const;

export type LoreEntryCategory = Exclude<LoreCategory, 'ledger'>;

export type MasteryRank = 'novice' | 'wayfarer' | 'veteran' | 'champion' | 'ascendant';

export interface LoreEntryModel {
  readonly id: string;
  readonly category: LoreEntryCategory;
  readonly title: string;
  readonly veiledTitle: string;
  readonly subtitle: string;
  readonly discovered: boolean;
  readonly loreStepCount: number;
  readonly loreStepTotal: number;
  readonly bodyText: string;
  readonly veiledHint: string;
  readonly footerTag: string;
}

export interface LedgerRowModel {
  readonly id: string;
  readonly label: string;
  readonly valueText: string;
  readonly frac: number;
  readonly complete: boolean;
}

export interface AdventureLedgerModel {
  readonly storyBossesDefeated: number;
  readonly storyBossesTotal: number;
  readonly domainBossesDefeated: number;
  readonly domainBossesTotal: number;
  readonly townsfolkHoused: number;
  readonly townsfolkTotal: number;
  readonly waystonesAttuned: number;
  readonly milestonesDone: number;
  readonly milestonesTotal: number;
  readonly recipesUnlocked: number;
  readonly recipesTotal: number;
  readonly trialsCleared: number;
  readonly trialsTotal: number;
  readonly highestTemper: number;
  readonly loreDiscovered: number;
  readonly loreTotal: number;
  readonly loreCompletionPct: number;
  readonly masteryRank: MasteryRank;
  readonly masteryRankLabel: string;
  readonly masteryScorePct: number;
  readonly rows: readonly LedgerRowModel[];
}

export interface LoreCodexCounts {
  readonly sites: number;
  readonly eight: number;
  readonly realms: number;
  readonly sitesDiscovered: number;
  readonly eightDiscovered: number;
  readonly realmsDiscovered: number;
  readonly discovered: number;
  readonly total: number;
}

type RpgTrialsLike =
  | ReadonlyMap<string, TrialProgressLike>
  | Readonly<Record<string, TrialProgressLike>>
  | readonly (TrialProgressLike & { readonly key: string })[]
  | null;

type LoreCodexRpgLike = Omit<Partial<RpgMirror>, 'town'> & {
  readonly town?: RpgMirror['town'] | null;
  readonly trials?: RpgTrialsLike;
};

export interface LoreCodexInput {
  readonly flags: ReadonlySet<string>;
  readonly rpg?: RpgMirror | LoreCodexRpgLike | null;
  readonly inv?: Inventory | null;
  readonly dim?: number;
  readonly playerLevel?: number;
  readonly activeCategory?: LoreCategory;
}

export interface LoreCodexModel {
  readonly activeCategory: LoreCategory;
  readonly all: readonly LoreEntryModel[];
  readonly entries: readonly LoreEntryModel[];
  readonly counts: LoreCodexCounts;
  readonly completionPct: number;
  readonly ledger: AdventureLedgerModel;
}

const SITE_IDS: readonly string[] = [
  'site:village',
  'site:ruin',
  'site:dungeon',
  'site:hearth',
  'site:crossing',
  'site:pan',
  'site:fire_ring',
  'site:burned_hearths',
  'site:quarry',
  'site:stump',
  'site:cache1',
  'site:cache2',
] as const;

const TRIAL_TIER_KEYS: readonly TrialTierKey[] = [
  'meadow',
  'hollow',
  'rift',
  'mythic',
  'bossrush',
] as const;

const TRIAL_GRADES: readonly TrialGrade[] = ['mythic', 'gold', 'silver', 'bronze'] as const;
const TRIAL_LETTERS = ['S', 'A', 'B', 'C'] as const;
const WAYSTONE_GOAL = 5;

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(1, val));
}

function clampInt(val: number, lo: number, hi: number): number {
  if (!Number.isFinite(val)) return lo;
  return Math.max(lo, Math.min(hi, Math.floor(val)));
}

function isBossTrophyDefeated(def: BossTrophyDef, flags: ReadonlySet<string>): boolean {
  return isTrophyUnlocked(def, flags) || flags.has('boss:' + def.mobKey);
}

function isMobDefeatedByTrophy(mobKey: string, flags: ReadonlySet<string>): boolean {
  const def = BOSS_TROPHY_BY_MOB.get(mobKey) ?? resolveBossTrophy(mobKey);
  return def ? isBossTrophyDefeated(def, flags) : flags.has('boss:' + mobKey);
}

function lookupRpgTrial(
  trials: RpgTrialsLike | undefined,
  tierKey: TrialTierKey,
): TrialProgressLike | null {
  if (!trials) return null;
  if (trials instanceof Map) {
    return trials.get(tierKey) ?? null;
  }
  if (Array.isArray(trials)) {
    return trials.find((row) => row.key === tierKey) ?? null;
  }
  const rec = trials as Readonly<Record<string, TrialProgressLike>>;
  return rec[tierKey] ?? null;
}

function isTrialTierCleared(
  tierKey: TrialTierKey,
  flags: ReadonlySet<string>,
  trials: RpgTrialsLike | undefined,
): boolean {
  const rpgRow = lookupRpgTrial(trials, tierKey);
  if (rpgRow) {
    if (rpgRow.cleared) return true;
    const clears = rpgRow.clears ?? rpgRow.clearCount ?? 0;
    if (Number.isFinite(clears) && clears > 0) return true;
    if (rpgRow.gradeLetter || rpgRow.bestGrade) return true;
  }

  const trId = 'tr_' + tierKey;
  if (
    flags.has('trial:' + tierKey) ||
    flags.has('trial:clear:' + tierKey) ||
    flags.has('cleared:' + trId) ||
    flags.has('done:' + trId) ||
    flags.has('enc_clear:' + trId)
  ) {
    return true;
  }

  for (const g of TRIAL_GRADES) {
    if (
      flags.has('trial_grade:' + tierKey + ':' + g) ||
      flags.has('trial:grade:' + tierKey + ':' + g)
    ) {
      return true;
    }
  }
  for (const letter of TRIAL_LETTERS) {
    if (
      flags.has('trial_grade:' + tierKey + ':' + letter) ||
      flags.has('trial:grade:' + tierKey + ':' + letter)
    ) {
      return true;
    }
  }

  const clearsPrefix = 'trial_clears:' + tierKey + ':';
  for (const f of flags) {
    if (!f.startsWith(clearsPrefix)) continue;
    const parsed = Number.parseInt(f.slice(clearsPrefix.length), 10);
    if (Number.isFinite(parsed) && parsed > 0) return true;
  }

  return false;
}

function highestTemperOf(inv: Inventory | null | undefined, flags: ReadonlySet<string>): number {
  let best = 0;
  for (let lvl = 1; lvl <= 5; lvl++) {
    if (flags.has('temper:' + lvl)) best = Math.max(best, lvl);
  }
  if (!inv) return best;

  const inspect = (slots: readonly Slot[] | undefined): void => {
    if (!slots) return;
    for (const s of slots) {
      if (!s) continue;
      const rawT = s.t ?? 0;
      if (typeof rawT === 'number' && Number.isFinite(rawT)) {
        const clamped = Math.min(5, Math.max(0, Math.floor(rawT)));
        if (clamped > best) best = clamped;
      }
    }
  };

  inspect(inv.slots);
  inspect(inv.armor);
  inspect(inv.acc);
  if (inv.cursor) inspect([inv.cursor]);
  return best;
}

function countUnlockedRecipes(flags: ReadonlySet<string>): number {
  let count = 0;
  for (const r of RECIPES) {
    const unlocked =
      r.station === 'hand' ||
      flags.has('craft:' + r.out) ||
      flags.has('craft:' + r.station) ||
      (flags.has('craft:workbench') && r.station === 'workbench') ||
      (flags.has('craft:anvil') && r.station === 'anvil') ||
      (flags.has('craft:runeloom') && r.station === 'runeloom') ||
      (flags.has('craft:tinker_bench') && r.station === 'tinker');
    if (unlocked) count++;
  }
  return clampInt(count, 0, RECIPES.length);
}

function masteryRankFor(scorePct: number): MasteryRank {
  if (scorePct >= 90) return 'ascendant';
  if (scorePct >= 65) return 'champion';
  if (scorePct >= 40) return 'veteran';
  if (scorePct >= 18) return 'wayfarer';
  return 'novice';
}

function formatFooterTag(discovered: boolean, stepCount: number, stepTotal: number): string {
  const ratio = `${stepCount}/${stepTotal}`;
  if (!discovered) {
    return textOr('ui.books:lr_veiled_tag', ratio, { n: stepCount, of: stepTotal });
  }
  return textOr('ui.books:lr_steps', ratio, { n: stepCount, of: stepTotal });
}

function buildSiteEntries(
  flags: ReadonlySet<string>,
  landmarks: NonNullable<RpgMirror['landmarks']>,
): readonly LoreEntryModel[] {
  const defaultSub = textOr('ui.books:lr_cat.sites', textOr('ui.books:cx_sp.sites', capWord('sites')));
  const defaultVeiledTitle = textOr('ui.books:lr_unseen_site', '???');
  const defaultVeiledHint = textOr('ui.books:not_found', '???');

  return SITE_IDS.map((id) => {
    const shortKey = id.slice(5);
    const slug = 'site_' + shortKey;
    const sub = SUBJECT.get(id);
    const steps: readonly Step[] = sub?.steps ?? ['seen', 'read'];
    const unlockedSteps = steps.filter((st) => flags.has(cxFlag(id, st)));
    const landmarkHit = landmarks.some((l) => l[0] === shortKey || l[0] === id);
    const discovered =
      unlockedSteps.length > 0 ||
      flags.has(id) ||
      flags.has('seen:' + id) ||
      landmarkHit;

    const loreStepTotal = steps.length;
    const loreStepCount = discovered
      ? Math.min(loreStepTotal, Math.max(1, unlockedSteps.length))
      : 0;

    const title = textOr('ui.books:lr_t.' + slug, sub?.name ?? titleWords(shortKey));
    const veiledTitle = hasText('ui.books:lr_vt.' + slug)
      ? tx('ui.books:lr_vt.' + slug)
      : defaultVeiledTitle;
    const subtitle = textOr('ui.books:lr_sub.' + slug, defaultSub);
    const veiledHint = textOr('ui.books:lr_veil.' + slug, defaultVeiledHint);

    let bodyText = '';
    if (discovered) {
      const parts: string[] = [];
      for (const st of unlockedSteps) {
        const key = sub ? sub.text(st) : 'codex.' + st + ':' + id;
        if (hasText(key)) parts.push(tx(key));
      }
      if (parts.length > 0) {
        bodyText = parts.join('\n');
      } else if (hasText('site.sight:' + shortKey)) {
        bodyText = tx('site.sight:' + shortKey);
      } else if (hasText('codex.seen:' + id)) {
        bodyText = tx('codex.seen:' + id);
      } else if (hasText('ui.books:lr_body.' + slug)) {
        bodyText = tx('ui.books:lr_body.' + slug);
      }
    }

    return {
      id,
      category: 'sites',
      title,
      veiledTitle,
      subtitle,
      discovered,
      loreStepCount,
      loreStepTotal,
      bodyText,
      veiledHint,
      footerTag: formatFooterTag(discovered, loreStepCount, loreStepTotal),
    };
  });
}

function buildEightEntries(flags: ReadonlySet<string>): readonly LoreEntryModel[] {
  const defaultSub = textOr('ui.books:awk_eight_kind', textOr('ui.books:cx_sp.eight', capWord('eight')));
  const defaultVeiledTitle = textOr('ui.books:lr_unseen_eight', '???');
  const defaultVeiledHint = textOr('ui.books:not_met', '???');
  const loreStepTotal = EIGHT_STEPS.length;

  return BOSSES.map((b) => {
    const unlockedSteps = EIGHT_STEPS.filter((st) => flags.has(cxFlag(b.key, st)));
    const defeated =
      flags.has('boss:' + b.key) ||
      isMobDefeatedByTrophy(b.key, flags) ||
      flags.has(cxFlag(b.key, 'kill'));
    const seen =
      flags.has('seen:' + b.key) ||
      unlockedSteps.length > 0;
    const discovered = defeated || seen;

    const minSteps = defeated ? 2 : discovered ? 1 : 0;
    const loreStepCount = Math.min(loreStepTotal, Math.max(unlockedSteps.length, minSteps));

    const title = textOr('ui.books:lr_t.' + b.key, b.name);
    const veiledTitle = hasText('ui.books:lr_vt.' + b.key)
      ? tx('ui.books:lr_vt.' + b.key)
      : defaultVeiledTitle;
    const subtitle = textOr('ui.books:lr_sub.' + b.key, defaultSub);
    const veiledHint = textOr('ui.books:lr_veil.' + b.key, defaultVeiledHint);

    let bodyText = '';
    if (discovered) {
      const parts: string[] = [];
      if (defeated && hasText('eight.kill:' + b.key)) {
        parts.push(tx('eight.kill:' + b.key));
        if (flags.has(cxFlag(b.key, 'loss')) && hasText('eight.loss:' + b.key)) {
          parts.push(tx('eight.loss:' + b.key));
        } else if (flags.has(cxFlag(b.key, 'said')) && hasText('eight.said:' + b.key)) {
          parts.push(tx('eight.said:' + b.key));
        }
      } else if (hasText('eight.sight:' + b.key)) {
        parts.push(tx('eight.sight:' + b.key));
      } else if (hasText('eight.intro:' + b.key)) {
        parts.push(tx('eight.intro:' + b.key));
      } else if (hasText('ui.books:lr_body.' + b.key)) {
        parts.push(tx('ui.books:lr_body.' + b.key));
      }
      bodyText = parts.join('\n');
    }

    return {
      id: b.key,
      category: 'eight',
      title,
      veiledTitle,
      subtitle,
      discovered,
      loreStepCount,
      loreStepTotal,
      bodyText,
      veiledHint,
      footerTag: formatFooterTag(discovered, loreStepCount, loreStepTotal),
    };
  });
}

function buildRealmEntries(params: {
  readonly flags: ReadonlySet<string>;
  readonly dim: number;
  readonly domainBossesDefeated: number;
  readonly trialsCleared: number;
}): readonly LoreEntryModel[] {
  const { flags, dim, domainBossesDefeated, trialsCleared } = params;
  const defaultSub = textOr('ui.books:lr_cat.realms', textOr('ui.books:cx_sp.places', capWord('realms')));
  const defaultVeiledTitle = textOr('ui.books:lr_unseen_realm', '???');
  const defaultVeiledHint = textOr('ui.books:not_found', '???');

  const makePlace = (dimIndex: 0 | 1 | 2, discovered: boolean): LoreEntryModel => {
    const id = 'place:' + dimIndex;
    const slug = 'place_' + dimIndex;
    const sub = SUBJECT.get(id);
    const steps: readonly Step[] = sub?.steps ?? ['seen', 'read'];
    const unlockedSteps = steps.filter((st) => flags.has(cxFlag(id, st)));
    const loreStepTotal = steps.length;
    const loreStepCount = discovered
      ? Math.min(loreStepTotal, Math.max(1, unlockedSteps.length))
      : 0;

    const title = textOr('ui.books:lr_t.' + slug, sub?.name ?? DIMS[dimIndex]?.name ?? titleWords(slug));
    const veiledTitle = hasText('ui.books:lr_vt.' + slug)
      ? tx('ui.books:lr_vt.' + slug)
      : defaultVeiledTitle;
    const subtitle = textOr('ui.books:lr_sub.' + slug, defaultSub);
    const veiledHint = textOr('ui.books:lr_veil.' + slug, defaultVeiledHint);

    let bodyText = '';
    if (discovered) {
      const parts: string[] = [];
      for (const st of unlockedSteps) {
        const key = sub ? sub.text(st) : 'codex.' + st + ':' + id;
        if (hasText(key)) parts.push(tx(key));
      }
      if (parts.length > 0) {
        bodyText = parts.join('\n');
      } else if (hasText('codex.seen:' + id)) {
        bodyText = tx('codex.seen:' + id);
      } else if (hasText('ui.books:lr_body.' + slug)) {
        bodyText = tx('ui.books:lr_body.' + slug);
      }
    }

    return {
      id,
      category: 'realms',
      title,
      veiledTitle,
      subtitle,
      discovered,
      loreStepCount,
      loreStepTotal,
      bodyText,
      veiledHint,
      footerTag: formatFooterTag(discovered, loreStepCount, loreStepTotal),
    };
  };

  const makeRealm = (
    shortKey: string,
    discovered: boolean,
    fallbackTitleKey: string,
    fallbackBodyKey: string,
  ): LoreEntryModel => {
    const id = 'realm:' + shortKey;
    const slug = 'realm_' + shortKey;
    const loreStepTotal = 1;
    const loreStepCount = discovered ? 1 : 0;

    const title = textOr('ui.books:lr_t.' + slug, textOr(fallbackTitleKey, titleWords(shortKey)));
    const veiledTitle = hasText('ui.books:lr_vt.' + slug)
      ? tx('ui.books:lr_vt.' + slug)
      : defaultVeiledTitle;
    const subtitle = textOr('ui.books:lr_sub.' + slug, defaultSub);
    const veiledHint = textOr('ui.books:lr_veil.' + slug, defaultVeiledHint);
    const bodyText = discovered
      ? textOr('ui.books:lr_body.' + slug, textOr(fallbackBodyKey, ''))
      : '';

    return {
      id,
      category: 'realms',
      title,
      veiledTitle,
      subtitle,
      discovered,
      loreStepCount,
      loreStepTotal,
      bodyText,
      veiledHint,
      footerTag: formatFooterTag(discovered, loreStepCount, loreStepTotal),
    };
  };

  const place1Steps = SUBJECT.get('place:1')?.steps ?? ['seen', 'read', 'born'];
  const place2Steps = SUBJECT.get('place:2')?.steps ?? ['seen', 'read'];

  const place1Discovered =
    dim === 1 ||
    flags.has('dim:1') ||
    flags.has('dim1') ||
    flags.has('place:1') ||
    flags.has('hollow_entered') ||
    flags.has(cxFlag('place:1', 'seen')) ||
    place1Steps.some((st) => flags.has(cxFlag('place:1', st))) ||
    flags.has('boss:b_sporemother') ||
    isMobDefeatedByTrophy('b_sporemother', flags);

  const place2Discovered =
    dim === 2 ||
    flags.has('dim:2') ||
    flags.has('dim2') ||
    flags.has('place:2') ||
    flags.has('islands_entered') ||
    flags.has(cxFlag('place:2', 'seen')) ||
    place2Steps.some((st) => flags.has(cxFlag('place:2', st))) ||
    flags.has('boss:b_luminarch') ||
    isMobDefeatedByTrophy('b_luminarch', flags);

  const turningDiscovered =
    flags.has('turning') ||
    flags.has('boss:b_sovereign') ||
    isMobDefeatedByTrophy('b_sovereign', flags) ||
    flags.has('seen:turning') ||
    domainBossesDefeated > 0;

  const crucibleDiscovered =
    trialsCleared > 0 ||
    flags.has('seen:crucible') ||
    flags.has('trial:meadow');

  // Shattered Night (Kāla-Nāsa domain)
  const shatteredNightDiscovered =
    flags.has('boss:b_void') ||
    isMobDefeatedByTrophy('b_void', flags) ||
    flags.has('seen:shattered_night') ||
    flags.has('turning');

  return [
    makePlace(0, true),
    makePlace(1, place1Discovered),
    makePlace(2, place2Discovered),
    makeRealm('turning', turningDiscovered, 'ui.books:awk_act.2', 'codex.born:ground:hosts'),
    makeRealm('crucible', crucibleDiscovered, 'ui.books:enc_head.trials', 'ui.books:enc_tr.tr_meadow'),
    makeRealm('shattered_night', shatteredNightDiscovered, 'ui.books:atl_d.dom_void', 'ui.books:atl_s.dom_void'),
  ];
}

function makeLedgerRow(
  id: string,
  valueText: string,
  frac: number,
  complete: boolean,
): LedgerRowModel {
  return {
    id,
    label: textOr('ui.books:lr_lg.' + id, titleWords(id)),
    valueText,
    frac: clamp01(frac),
    complete,
  };
}

/** Build the pure 26-entry World Lore Codex and 9-row Adventure & Combat Ledger view-model. */
export function loreCodexModel(input: LoreCodexInput): LoreCodexModel {
  const flags = input.flags;
  const rpg = (input.rpg ?? null) as LoreCodexRpgLike | null;
  const inv = input.inv ?? null;
  const dim = input.dim ?? 0;
  const playerLevel =
    input.playerLevel !== undefined && Number.isFinite(input.playerLevel)
      ? Math.max(1, Math.floor(input.playerLevel))
      : 1;
  const activeCategory: LoreCategory =
    input.activeCategory && LORE_CATEGORIES.includes(input.activeCategory)
      ? input.activeCategory
      : 'sites';

  const landmarks = rpg?.landmarks ?? [];
  const rpgTrials = rpg?.trials;

  // Boss & Trial tallies needed by both Realms lore discovery and the Adventure Ledger
  const storyTrophies = BOSS_TROPHIES.filter((t) => t.category === 'story');
  const domainTrophies = BOSS_TROPHIES.filter((t) => t.category === 'domain');
  const storyBossesTotal = storyTrophies.length;
  const domainBossesTotal = domainTrophies.length;
  const storyBossesDefeated = storyTrophies.filter((t) => isBossTrophyDefeated(t, flags)).length;
  const domainBossesDefeated = domainTrophies.filter((t) => isBossTrophyDefeated(t, flags)).length;

  const trialsTotal = TRIAL_TIER_KEYS.length;
  let trialsCleared = 0;
  for (const tierKey of TRIAL_TIER_KEYS) {
    if (isTrialTierCleared(tierKey, flags, rpgTrials)) trialsCleared++;
  }

  // 26 Lore Entries across 3 categories (sites: 12, eight: 8, realms: 6)
  const siteEntries = buildSiteEntries(flags, landmarks);
  const eightEntries = buildEightEntries(flags);
  const realmEntries = buildRealmEntries({
    flags,
    dim,
    domainBossesDefeated,
    trialsCleared,
  });

  const all: readonly LoreEntryModel[] = [...siteEntries, ...eightEntries, ...realmEntries];

  let sitesDiscovered = 0;
  for (const e of siteEntries) if (e.discovered) sitesDiscovered++;
  let eightDiscovered = 0;
  for (const e of eightEntries) if (e.discovered) eightDiscovered++;
  let realmsDiscovered = 0;
  for (const e of realmEntries) if (e.discovered) realmsDiscovered++;

  const loreDiscovered = sitesDiscovered + eightDiscovered + realmsDiscovered;
  const loreTotal = all.length;
  const loreCompletionPct = Math.round((loreDiscovered / Math.max(1, loreTotal)) * 100);

  // Adventure & Combat Ledger metrics
  const roster = townRosterModel({ flags, rpg });
  const townsfolkTotal = roster.totalFolk;
  const townsfolkHoused = clampInt(roster.counts.housed, 0, townsfolkTotal);

  const waystonesAttuned =
    (rpg?.pylons?.length ?? 0) +
    (rpg?.town?.hub ? 1 : 0) +
    (flags.has('waystone:hearth') && !rpg?.town?.hub ? 1 : 0);

  const ms = milestonesModel({ flags, rpg, inv, playerLevel, dim });
  const milestonesDone = ms.completed;
  const milestonesTotal = ms.total;

  const recipesTotal = RECIPES.length;
  const recipesUnlocked = countUnlockedRecipes(flags);
  const highestTemper = highestTemperOf(inv, flags);

  const storyFrac = storyBossesTotal > 0 ? storyBossesDefeated / storyBossesTotal : 0;
  const domainFrac = domainBossesTotal > 0 ? domainBossesDefeated / domainBossesTotal : 0;
  const townFrac = townsfolkTotal > 0 ? townsfolkHoused / townsfolkTotal : 0;
  const milestoneFrac = milestonesTotal > 0 ? milestonesDone / milestonesTotal : 0;
  const trialFrac = trialsTotal > 0 ? trialsCleared / trialsTotal : 0;
  const temperFrac = highestTemper / 5;
  const loreFrac = loreTotal > 0 ? loreDiscovered / loreTotal : 0;
  const recipeFrac = recipesTotal > 0 ? recipesUnlocked / recipesTotal : 0;

  const masteryScorePct = clampInt(
    Math.round(
      storyFrac * 20 +
        domainFrac * 20 +
        townFrac * 10 +
        milestoneFrac * 20 +
        trialFrac * 10 +
        temperFrac * 5 +
        loreFrac * 15,
    ),
    0,
    100,
  );
  const masteryRank = masteryRankFor(masteryScorePct);
  const masteryRankLabel = textOr('ui.books:lr_rank.' + masteryRank, capWord(masteryRank));

  const rows: readonly LedgerRowModel[] = [
    makeLedgerRow(
      'story_bosses',
      `${storyBossesDefeated}/${storyBossesTotal}`,
      storyFrac,
      storyBossesTotal > 0 && storyBossesDefeated >= storyBossesTotal,
    ),
    makeLedgerRow(
      'domain_bosses',
      `${domainBossesDefeated}/${domainBossesTotal}`,
      domainFrac,
      domainBossesTotal > 0 && domainBossesDefeated >= domainBossesTotal,
    ),
    makeLedgerRow(
      'town_housed',
      `${townsfolkHoused}/${townsfolkTotal}`,
      townFrac,
      townsfolkTotal > 0 && townsfolkHoused >= townsfolkTotal,
    ),
    makeLedgerRow(
      'waystones',
      `${waystonesAttuned}`,
      waystonesAttuned / WAYSTONE_GOAL,
      waystonesAttuned >= WAYSTONE_GOAL,
    ),
    makeLedgerRow(
      'milestones',
      `${milestonesDone}/${milestonesTotal}`,
      milestoneFrac,
      milestonesTotal > 0 && milestonesDone >= milestonesTotal,
    ),
    makeLedgerRow(
      'recipes',
      `${recipesUnlocked}/${recipesTotal}`,
      recipeFrac,
      recipesTotal > 0 && recipesUnlocked >= recipesTotal,
    ),
    makeLedgerRow(
      'trials',
      `${trialsCleared}/${trialsTotal}`,
      trialFrac,
      trialsTotal > 0 && trialsCleared >= trialsTotal,
    ),
    makeLedgerRow(
      'temper',
      `+${highestTemper}`,
      temperFrac,
      highestTemper >= 5,
    ),
    makeLedgerRow(
      'lore',
      `${loreDiscovered}/${loreTotal}`,
      loreFrac,
      loreTotal > 0 && loreDiscovered >= loreTotal,
    ),
  ];

  const ledger: AdventureLedgerModel = {
    storyBossesDefeated,
    storyBossesTotal,
    domainBossesDefeated,
    domainBossesTotal,
    townsfolkHoused,
    townsfolkTotal,
    waystonesAttuned,
    milestonesDone,
    milestonesTotal,
    recipesUnlocked,
    recipesTotal,
    trialsCleared,
    trialsTotal,
    highestTemper,
    loreDiscovered,
    loreTotal,
    loreCompletionPct,
    masteryRank,
    masteryRankLabel,
    masteryScorePct,
    rows,
  };

  const counts: LoreCodexCounts = {
    sites: siteEntries.length,
    eight: eightEntries.length,
    realms: realmEntries.length,
    sitesDiscovered,
    eightDiscovered,
    realmsDiscovered,
    discovered: loreDiscovered,
    total: loreTotal,
  };

  const entries: readonly LoreEntryModel[] =
    activeCategory === 'ledger'
      ? []
      : all.filter((entry) => entry.category === activeCategory);

  return {
    activeCategory,
    all,
    entries,
    counts,
    completionPct: loreCompletionPct,
    ledger,
  };
}
