// Pure 24-Milestone Adventure Achievements view-model (6 per category: Explorer, Artisan, Slayer, Ascendant).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with short token fallbacks.
import type { RpgMirror } from '../../client/rpg';
import { type Slots, hasText, tx } from '../../core/text';
import { AWAKENING_ACTS } from '../../data/awakening';
import { cxFlag } from '../../data/codex';
import { ITEMS } from '../../data/items';
import { WINGS } from '../../data/mobility';
import { NPCS } from '../../data/npcs';
import { hNotch } from '../../data/standing';
import { TRIAL_TIERS, type TrialGrade } from '../../data/trials';
import { DOMAIN_BOSS_TROPHIES, STORY_BOSS_TROPHIES } from '../../data/trophies';
import type { Inventory, Slot } from '../../sim/inventory';
import { isTrophyUnlocked } from './trophyHall';

export type MilestoneCategory = 'explorer' | 'artisan' | 'slayer' | 'ascendant';
export type MilestoneGroup = 'all' | MilestoneCategory;

export const MILESTONE_CATEGORIES: readonly MilestoneCategory[] = [
  'explorer',
  'artisan',
  'slayer',
  'ascendant',
] as const;

export const MILESTONE_GROUPS: readonly MilestoneGroup[] = [
  'all',
  'explorer',
  'artisan',
  'slayer',
  'ascendant',
] as const;

export type MilestoneMedal = 'bronze' | 'silver' | 'gold' | 'mythic';

export interface MilestoneStepCheck {
  readonly label: string;
  readonly done: boolean;
}

export interface MilestoneEntry {
  readonly id: string;
  readonly category: MilestoneCategory;
  readonly title: string;
  readonly description: string;
  readonly tip: string;
  readonly cur: number;
  readonly max: number;
  readonly frac: number;
  readonly done: boolean;
  readonly progressText: string;
  readonly steps: readonly MilestoneStepCheck[];
}

export interface MilestoneCategoryCount {
  readonly id: MilestoneCategory;
  readonly done: number;
  readonly total: number;
}

export interface MilestonesInput {
  readonly flags: ReadonlySet<string>;
  readonly inv?: Inventory | null;
  readonly rpg?: {
    readonly town?: RpgMirror['town'] | null;
    readonly pylons?: RpgMirror['pylons'];
    readonly landmarks?: RpgMirror['landmarks'];
    readonly progress?: RpgMirror['progress'];
    readonly standing?: RpgMirror['standing'];
    readonly elders?: RpgMirror['elders'];
  } | null;
  readonly playerLevel?: number;
  readonly dim?: number;
  readonly hasBed?: boolean;
  readonly activeGroup?: MilestoneGroup;
}

export interface MilestonesModel {
  readonly activeGroup: MilestoneGroup;
  readonly total: number;
  readonly completed: number;
  readonly completionPct: number;
  readonly medal: MilestoneMedal;
  readonly medalLabel: string;
  readonly categories: readonly MilestoneCategoryCount[];
  readonly all: readonly MilestoneEntry[];
  readonly entries: readonly MilestoneEntry[];
  readonly nextRecommended: MilestoneEntry | null;
}

const ELDER_KEYS: readonly string[] = [
  'elder_shade',
  'elder_lurker',
  'elder_gnawer',
  'elder_knight',
  'elder_stalker',
  'elder_thorn',
  'elder_bat',
  'elder_ray',
  'elder_shard',
] as const;

const TRIAL_GRADES: readonly TrialGrade[] = ['mythic', 'gold', 'silver', 'bronze'] as const;

const FOUR_DOMAIN_MOBS: ReadonlySet<string> = new Set([
  'b_eclipse',
  'b_tempest',
  'b_glacies',
  'b_ignis',
]);

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function clampInt(val: number, lo: number, hi: number): number {
  if (!Number.isFinite(val)) return lo;
  return Math.max(lo, Math.min(hi, Math.floor(val)));
}

function allSlotsOf(inv: Inventory | null | undefined): Slot[] {
  if (!inv) return [];
  const out: Slot[] = [];
  if (inv.slots) for (const s of inv.slots) out.push(s);
  if (inv.armor) for (const s of inv.armor) out.push(s);
  if (inv.acc) for (const s of inv.acc) out.push(s);
  if (inv.cursor) out.push(inv.cursor);
  return out;
}

function hasItem(inv: Inventory | null | undefined, key: string): boolean {
  if (!inv) return false;
  if (typeof inv.count === 'function' && inv.count(key) > 0) return true;
  for (const s of allSlotsOf(inv)) {
    if (s && s.k === key && s.n > 0) return true;
  }
  return false;
}

function hasAnyWeaponOrArmor(inv: Inventory | null | undefined): boolean {
  if (!inv) return false;
  if (inv.armor) {
    for (const a of inv.armor) {
      if (a && a.n > 0) return true;
    }
  }
  for (const s of inv.slots ?? []) {
    if (!s || s.n <= 0) continue;
    const def = ITEMS.get(s.k);
    if (!def) continue;
    if ((def.weapon !== undefined && def.tool === undefined) || def.armor !== undefined) {
      return true;
    }
  }
  return false;
}

function equippedRelicCount(inv: Inventory | null | undefined): number {
  if (!inv?.acc) return 0;
  let count = 0;
  for (const s of inv.acc) {
    if (s && s.n > 0) count++;
  }
  return count;
}

function hasWing(inv: Inventory | null | undefined): boolean {
  for (const s of allSlotsOf(inv)) {
    if (s && s.n > 0 && WINGS.has(s.k)) return true;
  }
  return false;
}

function maxTemperLevel(inv: Inventory | null | undefined, flags: ReadonlySet<string>): number {
  let best = 0;
  for (let lvl = 1; lvl <= 5; lvl++) {
    if (flags.has('temper:' + lvl)) best = Math.max(best, lvl);
  }
  for (const s of allSlotsOf(inv)) {
    if (!s) continue;
    const rawT = (s as { t?: number }).t;
    if (typeof rawT === 'number' && Number.isFinite(rawT) && rawT > 0) {
      best = Math.max(best, clampInt(rawT, 0, 5));
    }
  }
  return best;
}

function countHousedTownsfolk(
  flags: ReadonlySet<string>,
  town: RpgMirror['town'] | null | undefined,
): number {
  let flagCount = 0;
  for (const npc of NPCS) {
    if (flags.has('npc:' + npc.key) || flags.has('housed:' + npc.key)) flagCount++;
  }
  const townHoused = town && Number.isFinite(town.housed) ? Math.floor(town.housed) : 0;
  return clampInt(Math.max(flagCount, townHoused), 0, NPCS.length);
}

function townRankOf(
  flags: ReadonlySet<string>,
  town: RpgMirror['town'] | null | undefined,
): number {
  let best = town && Number.isFinite(town.rank) ? Math.floor(town.rank) : 1;
  for (let r = 2; r <= 5; r++) {
    if (flags.has('town:rank.' + r)) best = Math.max(best, r);
  }
  return clampInt(best, 1, 5);
}

function hasDungeonCleared(
  flags: ReadonlySet<string>,
  landmarks: RpgMirror['landmarks'] | undefined,
): boolean {
  if ((landmarks?.length ?? 0) > 0) return true;
  if (flags.has('dungeon:clear') || flags.has('atlas:dng_seam_catacomb')) return true;
  for (const f of flags) {
    if (f.startsWith('atlas:dng_')) return true;
  }
  return false;
}

function countEldersDefeated(
  flags: ReadonlySet<string>,
  elders: RpgMirror['elders'] | undefined,
): number {
  const seen = new Set<string>();
  for (const key of ELDER_KEYS) {
    if (flags.has(cxFlag(key, 'kill'))) seen.add(key);
  }
  for (const f of flags) {
    if (f.startsWith('cx:elder_') && f.endsWith('.kill')) {
      seen.add(f.slice(3, -5));
    }
  }
  const mirrorCount = elders ? elders.size : 0;
  return Math.max(seen.size, mirrorCount);
}

function countTrialsCleared(flags: ReadonlySet<string>): number {
  let cleared = 0;
  for (const t of TRIAL_TIERS) {
    let tierCleared =
      flags.has('trial:' + t.key) || flags.has('trial:clear:' + t.key);
    if (!tierCleared) {
      for (const g of TRIAL_GRADES) {
        if (
          flags.has('trial_grade:' + t.key + ':' + g) ||
          flags.has('trial:grade:' + t.key + ':' + g)
        ) {
          tierCleared = true;
          break;
        }
      }
    }
    if (!tierCleared) {
      const clearsPrefix = 'trial_clears:' + t.key + ':';
      for (const f of flags) {
        if (f.startsWith(clearsPrefix)) {
          const parsed = Number.parseInt(f.slice(clearsPrefix.length), 10);
          if (Number.isFinite(parsed) && parsed > 0) {
            tierCleared = true;
            break;
          }
        }
      }
    }
    if (tierCleared) cleared++;
  }
  if (cleared === 0) {
    for (const f of flags) {
      if (f.startsWith('trial:clear:') || f.startsWith('trial_grade:') || f.startsWith('trial:grade:')) {
        cleared++;
        break;
      }
    }
  }
  return cleared;
}

function hasTrialSGrade(flags: ReadonlySet<string>): boolean {
  const mythic = 'mythic';
  const mythicSuffix = ':' + mythic;
  const sSuffix = ':' + 'S';
  for (const t of TRIAL_TIERS) {
    if (
      flags.has('trial_grade:' + t.key + mythicSuffix) ||
      flags.has('trial_grade:' + t.key + sSuffix) ||
      flags.has('trial:grade:' + t.key + mythicSuffix) ||
      flags.has('trial:grade:' + t.key + sSuffix)
    ) {
      return true;
    }
  }
  for (const f of flags) {
    if (
      (f.startsWith('trial_grade:') || f.startsWith('trial:grade:')) &&
      (f.endsWith(mythicSuffix) || f.endsWith(sSuffix))
    ) {
      return true;
    }
  }
  return false;
}

function countAwakeningActsCleared(
  flags: ReadonlySet<string>,
  town: RpgMirror['town'] | null | undefined,
  progress: RpgMirror['progress'] | undefined,
): number {
  let flagActs = 0;
  if (flags.has('boss:1') && flags.has('boss:2')) flagActs = 1;
  if (flagActs === 1 && flags.has('boss:3') && flags.has('boss:4')) flagActs = 2;
  if (flagActs === 2 && flags.has('boss:5') && flags.has('boss:6')) flagActs = 3;
  if (
    flagActs === 3 &&
    flags.has('boss:7') &&
    flags.has('boss:8') &&
    (flags.has('domain:moonsword') || flags.has('domain:eclipse')) &&
    flags.has('domain:tempest') &&
    (flags.has('domain:solar') || flags.has('domain:ignis'))
  ) {
    flagActs = 4;
  }
  for (let a = 1; a <= 4; a++) {
    if (flags.has('act:' + a)) flagActs = Math.max(flagActs, a);
  }

  let progActs = 0;
  if (progress) {
    const doneSet = new Set<string>(progress.done);
    for (const actDef of AWAKENING_ACTS) {
      if (actDef.milestoneKeys.every((k) => doneSet.has(k))) progActs++;
    }
    if (Number.isFinite(progress.act) && progress.act > 1) {
      progActs = Math.max(progActs, Math.floor(progress.act) - 1);
    }
  }

  const townActs = town && Number.isFinite(town.acts) ? Math.floor(town.acts) : 0;
  return clampInt(Math.max(flagActs, progActs, townActs), 0, 4);
}

function buildSteps(cur: number, max: number, done: boolean): readonly MilestoneStepCheck[] {
  const statusLabel = done
    ? textOr('ui.books:ms_step_done', 'ms_step_done')
    : textOr('ui.books:ms_step_open', 'ms_step_open');

  if (max <= 1) {
    return [
      {
        label: textOr('ui.books:ms_step_prog', `${cur}/${max}`, {
          cur: String(cur),
          max: String(max),
        }),
        done,
      },
      {
        label: statusLabel,
        done,
      },
    ];
  }

  const mid = Math.max(1, Math.floor(max / 2));
  const midCur = Math.min(cur, mid);
  return [
    {
      label: textOr('ui.books:ms_step_prog', `${midCur}/${mid}`, {
        cur: String(midCur),
        max: String(mid),
      }),
      done: cur >= mid,
    },
    {
      label: textOr('ui.books:ms_step_prog', `${cur}/${max}`, {
        cur: String(cur),
        max: String(max),
      }),
      done: cur >= max,
    },
    {
      label: statusLabel,
      done,
    },
  ];
}

function makeEntry(
  id: string,
  category: MilestoneCategory,
  rawCur: number,
  max: number,
): MilestoneEntry {
  const safeMax = Math.max(1, Math.floor(max));
  const cur = clampInt(rawCur, 0, safeMax);
  const done = cur >= safeMax;
  const frac = Math.max(0, Math.min(1, cur / safeMax));
  return {
    id,
    category,
    title: textOr('ui.books:ms_t.' + id, id),
    description: textOr('ui.books:ms_d.' + id, id),
    tip: textOr('ui.books:ms_h.' + id, id),
    cur,
    max: safeMax,
    frac,
    done,
    progressText: `${cur}/${safeMax}`,
    steps: buildSteps(cur, safeMax, done),
  };
}

function medalForPct(pct: number): MilestoneMedal {
  if (pct >= 90) return 'mythic';
  if (pct >= 60) return 'gold';
  if (pct >= 30) return 'silver';
  return 'bronze';
}

/** Build the pure 24-Milestone Adventure Achievements model across Explorer, Artisan, Slayer, and Ascendant. */
export function milestonesModel(input: MilestonesInput): MilestonesModel {
  const flags = input.flags;
  const inv = input.inv ?? null;
  const rpg = input.rpg ?? null;
  const town = rpg?.town ?? null;
  const dim = input.dim ?? 0;
  const hasBed = input.hasBed ?? false;
  const playerLevel = clampInt(input.playerLevel ?? 1, 1, 999);

  const activeGroup: MilestoneGroup =
    input.activeGroup && MILESTONE_GROUPS.includes(input.activeGroup) ? input.activeGroup : 'all';

  // Derived counters shared across milestones
  const housedCount = countHousedTownsfolk(flags, town);

  let storyBossesDefeated = 0;
  for (const def of STORY_BOSS_TROPHIES) {
    if (isTrophyUnlocked(def, flags)) storyBossesDefeated++;
  }

  let fourDomainsDefeated = 0;
  let voidDefeated = 0;
  let domainTrophiesUnlocked = 0;
  for (const def of DOMAIN_BOSS_TROPHIES) {
    const unlocked = isTrophyUnlocked(def, flags);
    if (!unlocked) continue;
    domainTrophiesUnlocked++;
    if (FOUR_DOMAIN_MOBS.has(def.mobKey)) fourDomainsDefeated++;
    if (def.mobKey === 'b_void') voidDefeated = 1;
  }

  const totalTrophies = storyBossesDefeated + domainTrophiesUnlocked;
  const eldersDefeated = countEldersDefeated(flags, rpg?.elders);
  const trialClears = countTrialsCleared(flags);
  const trialSGrade = hasTrialSGrade(flags);
  const actsCleared = countAwakeningActsCleared(flags, town, rpg?.progress);
  const houseNotch = clampInt(hNotch(flags), 0, 4);
  const townRank = townRankOf(flags, town);
  const temperMax = maxTemperLevel(inv, flags);

  const firstShelterDone =
    hasBed ||
    flags.has('bed:set') ||
    flags.has('craft:bedroll') ||
    hasItem(inv, 'bedroll') ||
    housedCount > 0;

  const waystoneDone =
    (rpg?.pylons?.length ?? 0) > 0 ||
    flags.has('craft:town_pylon') ||
    hasItem(inv, 'town_pylon');

  const hollowDone =
    dim === 1 || flags.has('dim1') || flags.has('dim:1') || flags.has('place:1');

  const skyIslandDone =
    dim === 2 || flags.has('dim2') || flags.has('dim:2') || flags.has('place:2');

  const firstDungeonDone = hasDungeonCleared(flags, rpg?.landmarks);

  const firstForgeDone =
    flags.has('craft:anvil') || hasItem(inv, 'anvil') || hasAnyWeaponOrArmor(inv);

  const relicEquippedDone = equippedRelicCount(inv) >= 1;

  const wingedDone = hasWing(inv) || flags.has('craft:leaf_glider');

  const all: readonly MilestoneEntry[] = [
    // ---- Explorer (6) ----
    makeEntry('exp_first_shelter', 'explorer', firstShelterDone ? 1 : 0, 1),
    makeEntry('exp_waystone_attuned', 'explorer', waystoneDone ? 1 : 0, 1),
    makeEntry('exp_hollow_crossing', 'explorer', hollowDone ? 1 : 0, 1),
    makeEntry('exp_sky_island', 'explorer', skyIslandDone ? 1 : 0, 1),
    makeEntry('exp_first_dungeon', 'explorer', firstDungeonDone ? 1 : 0, 1),
    makeEntry('exp_all_townsfolk', 'explorer', housedCount, 8),

    // ---- Artisan (6) ----
    makeEntry('art_first_forge', 'artisan', firstForgeDone ? 1 : 0, 1),
    makeEntry('art_relic_equipped', 'artisan', relicEquippedDone ? 1 : 0, 1),
    makeEntry('art_winged_ascension', 'artisan', wingedDone ? 1 : 0, 1),
    makeEntry('art_temper_master', 'artisan', temperMax, 5),
    makeEntry('art_standing_peak', 'artisan', houseNotch, 4),
    makeEntry('art_town_citadel', 'artisan', townRank, 5),

    // ---- Slayer (6) ----
    makeEntry('sly_first_boss', 'slayer', storyBossesDefeated >= 1 ? 1 : 0, 1),
    makeEntry('sly_elder_hunter', 'slayer', Math.min(3, eldersDefeated), 3),
    makeEntry('sly_story_four', 'slayer', Math.min(4, storyBossesDefeated), 4),
    makeEntry('sly_all_eight', 'slayer', Math.min(8, storyBossesDefeated), 8),
    makeEntry('sly_first_trial', 'slayer', trialClears >= 1 ? 1 : 0, 1),
    makeEntry('sly_trial_s_rank', 'slayer', trialSGrade ? 1 : 0, 1),

    // ---- Ascendant (6) ----
    makeEntry('asc_level_30', 'ascendant', Math.min(30, playerLevel), 30),
    makeEntry('asc_awakening_acts', 'ascendant', actsCleared, 4),
    makeEntry('asc_sanctuary_trophies', 'ascendant', Math.min(10, totalTrophies), 10),
    makeEntry('asc_four_domains', 'ascendant', Math.min(4, fourDomainsDefeated), 4),
    makeEntry('asc_void_vanquished', 'ascendant', voidDefeated, 1),
    makeEntry('asc_full_trophies', 'ascendant', Math.min(13, totalTrophies), 13),
  ];

  const catTotals = new Map<MilestoneCategory, { done: number; total: number }>();
  for (const cat of MILESTONE_CATEGORIES) catTotals.set(cat, { done: 0, total: 0 });

  let completed = 0;
  let nextRecommended: MilestoneEntry | null = null;
  for (const entry of all) {
    const bucket = catTotals.get(entry.category)!;
    bucket.total++;
    if (entry.done) {
      bucket.done++;
      completed++;
    } else if (nextRecommended === null || entry.frac > nextRecommended.frac) {
      nextRecommended = entry;
    }
  }

  const total = all.length;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const medal = medalForPct(completionPct);
  const medalLabel = textOr('ui.books:ms_med.' + medal, medal);

  const categories: readonly MilestoneCategoryCount[] = MILESTONE_CATEGORIES.map((id) => {
    const bucket = catTotals.get(id)!;
    return { id, done: bucket.done, total: bucket.total };
  });

  const entries =
    activeGroup === 'all' ? all : all.filter((entry) => entry.category === activeGroup);

  return {
    activeGroup,
    total,
    completed,
    completionPct,
    medal,
    medalLabel,
    categories,
    all,
    entries,
    nextRecommended,
  };
}
