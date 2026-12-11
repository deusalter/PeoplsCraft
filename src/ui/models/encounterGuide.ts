// Pure view-models for the Encounter Guide (15 World Events, Dungeons, Crucible Trials, and
// Realm Thresholds) and the Tactical Encounter HUD (Boss Phase/Posture + World Event Pill).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import type { RpgMirror } from '../../client/rpg';
import { type Slots, hasText, tx } from '../../core/text';
import { cxFlag } from '../../data/codex';
import { DIMS } from '../../data/dims';
import { ITEMS, itemName } from '../../data/items';
import { LOOT } from '../../data/loot';
import { TRIAL_TIERS, type TrialGrade, type TrialTierKey, trialTierOf } from '../../data/trials';
import { WORLD_EVENTS, type WorldEventId, worldEventOf } from '../../data/worldEvents';
import { type TrialGradeLetter, trialGradeLetter } from './loadoutStats';

export type EncounterCategory = 'all' | 'events' | 'dungeons' | 'trials' | 'realms';

export const ENCOUNTER_CATEGORIES: readonly EncounterCategory[] = [
  'all',
  'events',
  'dungeons',
  'trials',
  'realms',
] as const;

export interface EncounterEntryModel {
  readonly id: string;
  readonly category: Exclude<EncounterCategory, 'all'>;
  readonly name: string;
  readonly realmLabel: string;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
  readonly tierTag: string;
  readonly recommendedLevel: number;
  readonly triggerHint: string;
  readonly rewards: readonly string[];
  readonly rewardSummary: string;
  readonly tacticalTip: string;
  readonly discovered: boolean;
  readonly cleared: boolean;
  readonly clearCount: number;
  readonly bestGrade: 'S' | 'A' | 'B' | 'C' | null;
  readonly activeNow: boolean;
  readonly statusTag: string;
}

export interface EncounterGuideCounts {
  readonly all: number;
  readonly events: number;
  readonly dungeons: number;
  readonly trials: number;
  readonly realms: number;
  readonly discovered: number;
  readonly cleared: number;
}

export interface TrialProgressLike {
  readonly clears?: number;
  readonly clearCount?: number;
  readonly bestGrade?: TrialGrade | 'S' | 'A' | 'B' | 'C' | string | null;
  readonly gradeLetter?: 'S' | 'A' | 'B' | 'C' | null;
  readonly cleared?: boolean;
}

export interface EncounterGuideInput {
  readonly flags: ReadonlySet<string>;
  readonly rpg?: {
    readonly landmarks?: RpgMirror['landmarks'];
    readonly pylons?: RpgMirror['pylons'];
    readonly trials?:
      | ReadonlyMap<string, TrialProgressLike>
      | Readonly<Record<string, TrialProgressLike>>
      | readonly (TrialProgressLike & { readonly key: string })[]
      | null;
  } | null;
  readonly dim?: number;
  readonly playerLevel?: number;
  readonly activeWorldEventId?: string | null;
  readonly activeCategory?: EncounterCategory;
}

export interface EncounterGuideModel {
  readonly activeCategory: EncounterCategory;
  readonly all: readonly EncounterEntryModel[];
  readonly entries: readonly EncounterEntryModel[];
  readonly counts: EncounterGuideCounts;
}

export type BossPhaseStage = 'p1' | 'p2_fury' | 'p3_awakened';

export interface BossTacticalHudModel {
  readonly bossKey: string;
  readonly bossName: string;
  readonly phase: number;
  readonly phases: number;
  readonly stage: BossPhaseStage;
  readonly phaseLabel: string;
  readonly posture: number;
  readonly staggered: boolean;
  readonly staggerLabel: string;
  readonly hpFrac: number;
  readonly domain: boolean;
  readonly accent: 'ember' | 'blood' | 'violet';
}

export interface WorldEventPillModel {
  readonly id: WorldEventId;
  readonly name: string;
  readonly shortName: string;
  readonly progress: number;
  readonly remainingSec: number;
  readonly wave: number;
  readonly waveTotal: number;
  readonly waveTag: string;
  readonly tag: string;
}

export interface TacticalEncounterHudInput {
  readonly boss?: {
    readonly key: string;
    readonly name: string;
    readonly hpFrac: number;
    readonly phase?: number;
    readonly phases?: number;
    readonly posture?: number;
    readonly staggered?: boolean;
    readonly domain?: boolean;
  } | null;
  readonly worldEvent?: {
    readonly active: boolean;
    readonly eventId: string;
    readonly progress: number;
  } | null;
  readonly worldEventWave?: number;
  readonly worldEventWaveTotal?: number;
}

export interface TacticalEncounterHudModel {
  readonly boss: BossTacticalHudModel | null;
  readonly worldEvent: WorldEventPillModel | null;
}

interface EventEncounterSpec {
  readonly id: string;
  readonly eventId: WorldEventId;
  readonly dim: 0 | 1 | 2;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
  readonly recommendedLevel: number;
}

interface DungeonEncounterSpec {
  readonly id: string;
  readonly kind: string;
  readonly lootTable: string;
  readonly dim: 0 | 1 | 2;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
  readonly recommendedLevel: number;
}

interface TrialEncounterSpec {
  readonly id: string;
  readonly tierKey: TrialTierKey;
  readonly dim: 0 | 1 | 2;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
  readonly recommendedLevel: number;
}

interface RealmEncounterSpec {
  readonly id: string;
  readonly dim: 0 | 1 | 2;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
  readonly recommendedLevel: number;
  readonly rewardKeys: readonly string[];
}

const EVENT_SPECS: readonly EventEncounterSpec[] = [
  { id: 'ev_blood_eclipse', eventId: 'blood_eclipse', dim: 0, tier: 3, recommendedLevel: 18 },
  { id: 'ev_solar_flare', eventId: 'solar_flare', dim: 0, tier: 4, recommendedLevel: 26 },
  { id: 'ev_astral_convergence', eventId: 'astral_convergence', dim: 2, tier: 5, recommendedLevel: 38 },
] as const;

const DUNGEON_SPECS: readonly DungeonEncounterSpec[] = [
  {
    id: 'dng_seam_catacomb',
    kind: 'seam_catacomb',
    lootTable: 'dungeon_catacomb',
    dim: 0,
    tier: 2,
    recommendedLevel: 12,
  },
  {
    id: 'dng_sun_reliquary',
    kind: 'sun_reliquary',
    lootTable: 'dungeon_reliquary',
    dim: 0,
    tier: 3,
    recommendedLevel: 18,
  },
  {
    id: 'dng_ashen_sanctum',
    kind: 'ashen_sanctum',
    lootTable: 'dungeon_sanctum',
    dim: 1,
    tier: 4,
    recommendedLevel: 28,
  },
  {
    id: 'dng_celestial_citadel',
    kind: 'celestial_citadel',
    lootTable: 'dungeon_citadel',
    dim: 2,
    tier: 5,
    recommendedLevel: 36,
  },
] as const;

const TRIAL_SPECS: readonly TrialEncounterSpec[] = [
  { id: 'tr_meadow', tierKey: 'meadow', dim: 0, tier: 1, recommendedLevel: 10 },
  { id: 'tr_hollow', tierKey: 'hollow', dim: 1, tier: 2, recommendedLevel: 20 },
  { id: 'tr_rift', tierKey: 'rift', dim: 2, tier: 3, recommendedLevel: 30 },
  { id: 'tr_mythic', tierKey: 'mythic', dim: 2, tier: 4, recommendedLevel: 40 },
  { id: 'tr_bossrush', tierKey: 'bossrush', dim: 2, tier: 5, recommendedLevel: 48 },
] as const;

const REALM_SPECS: readonly RealmEncounterSpec[] = [
  {
    id: 'rlm_sky_citadels',
    dim: 2,
    tier: 4,
    recommendedLevel: 30,
    rewardKeys: ['aether_bar', 'prism_bar', 'stormplume_wings', 'star_shard'],
  },
  {
    id: 'rlm_hollow_gate',
    dim: 1,
    tier: 3,
    recommendedLevel: 20,
    rewardKeys: ['umbrite_bar', 'noctrium_bar', 'sporeveil_wings', 'seam_essence'],
  },
  {
    id: 'rlm_skyrift_portal',
    dim: 2,
    tier: 6,
    recommendedLevel: 45,
    rewardKeys: ['eclipse_bar', 'prism_bar', 'solar_cairn_wings', 'cleft_moon_echo'],
  },
] as const;

const TRIAL_GRADE_ORDER: readonly TrialGrade[] = ['mythic', 'gold', 'silver', 'bronze'] as const;
const LETTER_RANK: Readonly<Record<'S' | 'A' | 'B' | 'C', number>> = {
  S: 4,
  A: 3,
  B: 2,
  C: 1,
};

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function clamp01(val: number | undefined, fallback = 0): number {
  if (val === undefined || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

function resolveDimLabel(dim: number): string {
  const clamped: 0 | 1 | 2 = dim === 1 ? 1 : dim === 2 ? 2 : 0;
  const key = 'ui.books:atl_dim.' + clamped;
  return textOr(key, DIMS[clamped]?.name ?? String(clamped));
}

function resolveItemName(key: string): string {
  if (ITEMS.has(key)) return itemName({ k: key, n: 1 });
  const textKey = 'item:' + key;
  if (hasText(textKey)) return tx(textKey);
  return titleWords(key);
}

function uniqueRewardNames(keys: readonly string[], limit = 4): readonly string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const k of keys) {
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(resolveItemName(k));
    if (out.length >= limit) break;
  }
  return out;
}

function eventRewardNames(eventId: WorldEventId): readonly string[] {
  const def = worldEventOf(eventId) ?? WORLD_EVENTS.find((e) => e.id === eventId);
  if (!def) return [];
  const keys: string[] = [];
  for (const drop of def.materialDrops) {
    if (!drop.leaderOnly && keys.length < 2) keys.push(drop.key);
  }
  for (const drop of def.materialDrops) {
    if (drop.leaderOnly) {
      keys.push(drop.key);
      break;
    }
  }
  if (def.scrollPool.length > 0) keys.push(def.scrollPool[0]);
  return uniqueRewardNames(keys, 4);
}

function dungeonRewardNames(lootTableKey: string): readonly string[] {
  const table = LOOT[lootTableKey];
  if (!table) return [];
  const keys: string[] = [];
  if (table.always) {
    for (const [k] of table.always) keys.push(k);
  }
  for (const [k] of table.entries) {
    if (keys.length >= 4) break;
    const def = ITEMS.get(k);
    if (def && def.rarity >= 2 && !keys.includes(k)) keys.push(k);
  }
  for (const [k] of table.entries) {
    if (keys.length >= 4) break;
    if (!keys.includes(k)) keys.push(k);
  }
  return uniqueRewardNames(keys, 4);
}

function trialRewardNames(tierKey: TrialTierKey): readonly string[] {
  const def = trialTierOf(tierKey) ?? TRIAL_TIERS.find((t) => t.key === tierKey);
  if (!def) return [];
  const keys: string[] = [];
  for (let i = 0; i < Math.min(2, def.materials.length); i++) keys.push(def.materials[i][0]);
  if (def.scrolls.length > 0) keys.push(def.scrolls[0]);
  if (def.rares.length > 0) keys.push(def.rares[0]);
  return uniqueRewardNames(keys, 4);
}

function normalizeGradeLetter(raw: string | null | undefined): TrialGradeLetter {
  if (!raw) return null;
  const low = raw.toLowerCase();
  if (low === 'mythic' || low === 'gold' || low === 'silver' || low === 'bronze') {
    return trialGradeLetter(low);
  }
  const up = raw.toUpperCase();
  if (up === 'S' || up === 'A' || up === 'B' || up === 'C') return up;
  return null;
}

function pickHigherGrade(a: TrialGradeLetter, b: TrialGradeLetter): TrialGradeLetter {
  if (!a) return b;
  if (!b) return a;
  return LETTER_RANK[b] > LETTER_RANK[a] ? b : a;
}

function lookupRpgTrial(
  trials: NonNullable<EncounterGuideInput['rpg']>['trials'],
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

function statusTagFor(activeNow: boolean, cleared: boolean, discovered: boolean): string {
  const token = activeNow ? 'live' : cleared ? 'clear' : discovered ? 'seen' : 'unseen';
  return textOr('ui.books:enc_st.' + token, token.toUpperCase());
}

function tierTagFor(tier: 1 | 2 | 3 | 4 | 5 | 6): string {
  return textOr('ui.books:enc_tier', `T${tier}`, { n: tier });
}

function buildEntry(params: {
  id: string;
  category: Exclude<EncounterCategory, 'all'>;
  fallbackName: string;
  dim: 0 | 1 | 2;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  recommendedLevel: number;
  rewards: readonly string[];
  discovered: boolean;
  cleared: boolean;
  clearCount: number;
  bestGrade: TrialGradeLetter;
  activeNow: boolean;
}): EncounterEntryModel {
  const { id, category, fallbackName, dim, tier, recommendedLevel, rewards, discovered, cleared, clearCount, bestGrade, activeNow } = params;
  return {
    id,
    category,
    name: textOr('ui.books:enc_n.' + id, fallbackName),
    realmLabel: textOr('ui.books:enc_r.' + id, resolveDimLabel(dim)),
    tier,
    tierTag: tierTagFor(tier),
    recommendedLevel,
    triggerHint: textOr('ui.books:enc_tr.' + id, ''),
    rewards,
    rewardSummary: textOr('ui.books:enc_rw.' + id, rewards.join(', ')),
    tacticalTip: textOr('ui.books:enc_tp.' + id, ''),
    discovered,
    cleared,
    clearCount,
    bestGrade,
    activeNow,
    statusTag: statusTagFor(activeNow, cleared, discovered),
  };
}

/** Normalize canonical and alias dynamic world-event IDs into a canonical `WorldEventId` (or `null`). */
export function normalizeWorldEventId(raw: string | null | undefined): WorldEventId | null {
  if (!raw) return null;
  switch (raw) {
    case 'blood_eclipse':
    case 'blood_moon':
      return 'blood_eclipse';
    case 'solar_flare':
    case 'solar_eclipse':
      return 'solar_flare';
    case 'astral_convergence':
    case 'astral_starfall':
      return 'astral_convergence';
    default:
      return null;
  }
}

/** Build the pure 15-entry Encounter Guide model across World Events, Dungeons, Crucible Trials, and Realms. */
export function encounterGuideModel(input: EncounterGuideInput): EncounterGuideModel {
  const flags = input.flags;
  const rpg = input.rpg ?? null;
  const landmarks = rpg?.landmarks ?? [];
  const pylons = rpg?.pylons ?? [];
  const dim = input.dim ?? 0;
  const playerLevel =
    input.playerLevel !== undefined && Number.isFinite(input.playerLevel)
      ? Math.max(1, Math.floor(input.playerLevel))
      : 1;
  const activeEventId = normalizeWorldEventId(input.activeWorldEventId);
  const activeCategory: EncounterCategory =
    input.activeCategory && ENCOUNTER_CATEGORIES.includes(input.activeCategory)
      ? input.activeCategory
      : 'all';

  const hasPylonInDim = (targetDim: number): boolean => pylons.some((p) => p[0] === targetDim);
  const all: EncounterEntryModel[] = [];

  // 1. Dynamic World Events (3)
  for (const spec of EVENT_SPECS) {
    const evId = spec.eventId;
    const def = worldEventOf(evId);
    const activeNow = activeEventId === evId;
    const cleared =
      flags.has('done:' + evId) ||
      flags.has('cleared:' + evId) ||
      flags.has('wev_done:' + evId) ||
      flags.has('enc_clear:' + spec.id) ||
      flags.has('cleared:' + spec.id) ||
      flags.has('done:' + spec.id);
    const discovered =
      activeNow ||
      cleared ||
      flags.has('wev:' + evId) ||
      flags.has('event:' + evId) ||
      flags.has('seen:' + evId) ||
      flags.has('enc:' + spec.id) ||
      flags.has('seen:' + spec.id);
    const fallbackName =
      def && hasText(def.bannerStartKey)
        ? tx(def.bannerStartKey)
        : hasText('ui.core:wev.' + evId)
          ? tx('ui.core:wev.' + evId)
          : titleWords(evId);
    all.push(
      buildEntry({
        id: spec.id,
        category: 'events',
        fallbackName,
        dim: spec.dim,
        tier: spec.tier,
        recommendedLevel: spec.recommendedLevel,
        rewards: eventRewardNames(evId),
        discovered,
        cleared,
        clearCount: cleared ? 1 : 0,
        bestGrade: null,
        activeNow,
      }),
    );
  }

  // 2. Realm Dungeons (4)
  for (const spec of DUNGEON_SPECS) {
    const hasLandmark = landmarks.some((lm) => lm[0] === spec.kind || lm[0] === spec.id);
    const cleared =
      flags.has('cleared:' + spec.id) ||
      flags.has('done:' + spec.id) ||
      flags.has('dng_clear:' + spec.kind) ||
      flags.has('enc_clear:' + spec.id) ||
      flags.has('cleared:' + spec.kind) ||
      flags.has('done:' + spec.kind);
    const discovered =
      cleared ||
      hasLandmark ||
      flags.has('site:' + spec.kind) ||
      flags.has('seen:' + spec.id) ||
      flags.has('seen:' + spec.kind) ||
      flags.has('enc:' + spec.id) ||
      flags.has('atlas:' + spec.id) ||
      flags.has('lm:' + spec.id) ||
      flags.has(cxFlag(spec.kind, 'seen')) ||
      flags.has(cxFlag(spec.id, 'seen')) ||
      flags.has(cxFlag(spec.kind, 'sight')) ||
      flags.has(cxFlag(spec.id, 'sight'));
    all.push(
      buildEntry({
        id: spec.id,
        category: 'dungeons',
        fallbackName: titleWords(spec.kind),
        dim: spec.dim,
        tier: spec.tier,
        recommendedLevel: spec.recommendedLevel,
        rewards: dungeonRewardNames(spec.lootTable),
        discovered,
        cleared,
        clearCount: cleared ? 1 : 0,
        bestGrade: null,
        activeNow: false,
      }),
    );
  }

  // 3. Crucible Trials (5)
  for (const spec of TRIAL_SPECS) {
    const tierDef = trialTierOf(spec.tierKey);
    const tierIdx = tierDef?.tierIdx ?? 0;

    let bestGrade: TrialGradeLetter = null;
    let gradesFound = 0;
    for (const g of TRIAL_GRADE_ORDER) {
      if (
        flags.has('trial_grade:' + spec.tierKey + ':' + g) ||
        flags.has('trial:grade:' + spec.tierKey + ':' + g)
      ) {
        gradesFound++;
        bestGrade = pickHigherGrade(bestGrade, trialGradeLetter(g));
      }
    }
    for (const letter of ['S', 'A', 'B', 'C'] as const) {
      if (
        flags.has('trial_grade:' + spec.tierKey + ':' + letter) ||
        flags.has('trial:grade:' + spec.tierKey + ':' + letter)
      ) {
        gradesFound++;
        bestGrade = pickHigherGrade(bestGrade, letter);
      }
    }

    const clearsPrefix = 'trial_clears:' + spec.tierKey + ':';
    let explicitClears = 0;
    for (const f of flags) {
      if (!f.startsWith(clearsPrefix)) continue;
      const parsed = Number.parseInt(f.slice(clearsPrefix.length), 10);
      if (Number.isFinite(parsed) && parsed > explicitClears) explicitClears = parsed;
    }

    const rpgRow = lookupRpgTrial(rpg?.trials, spec.tierKey);
    if (rpgRow) {
      const rpgClears = rpgRow.clears ?? rpgRow.clearCount ?? 0;
      if (Number.isFinite(rpgClears) && rpgClears > explicitClears) {
        explicitClears = Math.floor(rpgClears);
      }
      bestGrade = pickHigherGrade(bestGrade, normalizeGradeLetter(rpgRow.gradeLetter ?? rpgRow.bestGrade));
    }

    const flagCleared =
      flags.has('cleared:' + spec.id) ||
      flags.has('done:' + spec.id) ||
      flags.has('enc_clear:' + spec.id) ||
      flags.has('trial:' + spec.tierKey) ||
      flags.has('trial:clear:' + spec.tierKey) ||
      Boolean(rpgRow?.cleared);

    const cleared = explicitClears > 0 || bestGrade !== null || flagCleared;
    const clearCount = cleared ? Math.max(explicitClears, gradesFound, 1) : 0;
    const discovered =
      cleared ||
      flags.has('seen:' + spec.id) ||
      flags.has('enc:' + spec.id) ||
      playerLevel >= spec.recommendedLevel - 4 ||
      tierIdx === 0;

    const tierTextKey = 'trial.tier:' + spec.tierKey;
    const fallbackName = hasText(tierTextKey) ? tx(tierTextKey) : titleWords(spec.tierKey);

    all.push(
      buildEntry({
        id: spec.id,
        category: 'trials',
        fallbackName,
        dim: spec.dim,
        tier: spec.tier,
        recommendedLevel: spec.recommendedLevel,
        rewards: trialRewardNames(spec.tierKey),
        discovered,
        cleared,
        clearCount,
        bestGrade,
        activeNow: false,
      }),
    );
  }

  // 4. Realm Thresholds (3)
  for (const spec of REALM_SPECS) {
    let discovered = false;
    let cleared = false;

    if (spec.id === 'rlm_hollow_gate') {
      cleared =
        flags.has('boss:b_sporemother') ||
        flags.has('boss:4') ||
        flags.has(cxFlag('b_sporemother', 'kill')) ||
        flags.has('cleared:rlm_hollow_gate') ||
        flags.has('done:rlm_hollow_gate') ||
        flags.has('enc_clear:rlm_hollow_gate');
      discovered =
        cleared ||
        dim === 1 ||
        flags.has('dim:1') ||
        flags.has('dim1') ||
        flags.has('place:1') ||
        flags.has('hollow_entered') ||
        flags.has('boss:b_ignis') ||
        flags.has('domain:solar') ||
        flags.has('domain:ignis') ||
        flags.has('seen:rlm_hollow_gate') ||
        flags.has('enc:rlm_hollow_gate') ||
        hasPylonInDim(1);
    } else if (spec.id === 'rlm_sky_citadels') {
      cleared =
        flags.has('boss:b_luminarch') ||
        flags.has('boss:6') ||
        flags.has(cxFlag('b_luminarch', 'kill')) ||
        flags.has('cleared:rlm_sky_citadels') ||
        flags.has('done:rlm_sky_citadels') ||
        flags.has('enc_clear:rlm_sky_citadels');
      discovered =
        cleared ||
        dim === 2 ||
        flags.has('dim:2') ||
        flags.has('dim2') ||
        flags.has('place:2') ||
        flags.has('islands_entered') ||
        flags.has('seen:rlm_sky_citadels') ||
        flags.has('enc:rlm_sky_citadels') ||
        hasPylonInDim(2);
    } else {
      // rlm_skyrift_portal (Kāla-Nāsa threshold)
      cleared =
        flags.has('boss:b_void') ||
        flags.has('domain:void') ||
        flags.has(cxFlag('b_void', 'kill')) ||
        flags.has('cleared:rlm_skyrift_portal') ||
        flags.has('done:rlm_skyrift_portal') ||
        flags.has('enc_clear:rlm_skyrift_portal');
      discovered =
        cleared ||
        dim === 2 ||
        flags.has('turning') ||
        flags.has('boss:b_sovereign') ||
        flags.has('boss:8') ||
        flags.has(cxFlag('b_sovereign', 'kill')) ||
        flags.has('seen:rlm_skyrift_portal') ||
        flags.has('enc:rlm_skyrift_portal');
    }

    all.push(
      buildEntry({
        id: spec.id,
        category: 'realms',
        fallbackName: titleWords(spec.id.replace(/^rlm_/, '')),
        dim: spec.dim,
        tier: spec.tier,
        recommendedLevel: spec.recommendedLevel,
        rewards: uniqueRewardNames(spec.rewardKeys, 4),
        discovered,
        cleared,
        clearCount: cleared ? 1 : 0,
        bestGrade: null,
        activeNow: false,
      }),
    );
  }

  let events = 0;
  let dungeons = 0;
  let trials = 0;
  let realms = 0;
  let discovered = 0;
  let cleared = 0;
  for (const entry of all) {
    if (entry.category === 'events') events++;
    else if (entry.category === 'dungeons') dungeons++;
    else if (entry.category === 'trials') trials++;
    else if (entry.category === 'realms') realms++;
    if (entry.discovered) discovered++;
    if (entry.cleared) cleared++;
  }

  const entries =
    activeCategory === 'all' ? all : all.filter((entry) => entry.category === activeCategory);

  return {
    activeCategory,
    all,
    entries,
    counts: {
      all: all.length,
      events,
      dungeons,
      trials,
      realms,
      discovered,
      cleared,
    },
  };
}

/** Build the pure Tactical Encounter HUD model (boss phase/posture bar + active world-event pill). */
export function tacticalEncounterHudModel(
  input: TacticalEncounterHudInput | null | undefined,
): TacticalEncounterHudModel {
  let boss: BossTacticalHudModel | null = null;
  if (input?.boss) {
    const b = input.boss;
    const hpFrac = clamp01(b.hpFrac, 0);
    const domain = Boolean(b.domain);
    const rawPhases = b.phases !== undefined && Number.isFinite(b.phases) ? b.phases : domain ? 3 : 2;
    const phases = Math.max(1, Math.min(3, Math.floor(rawPhases)));
    const inferredPhase = hpFrac <= 0.33 && phases >= 3 ? 2 : hpFrac <= 0.65 && phases >= 2 ? 1 : 0;
    const rawPhase = b.phase !== undefined && Number.isFinite(b.phase) ? b.phase : inferredPhase;
    const phase = Math.max(0, Math.min(phases - 1, Math.floor(rawPhase)));
    const stage: BossPhaseStage = phase >= 2 ? 'p3_awakened' : phase === 1 ? 'p2_fury' : 'p1';
    const phaseKey =
      stage === 'p3_awakened'
        ? 'ui.core:tac_p3'
        : stage === 'p2_fury'
          ? 'ui.core:tac_p2'
          : 'ui.core:tac_p1';
    const phaseLabel = textOr(phaseKey, stage.replace('_', ' ').toUpperCase());
    const posture = clamp01(b.posture, 0);
    const staggered = Boolean(b.staggered);
    const staggerFallback = 'break'.toUpperCase();
    const staggerLabel = hasText('ui.core:tac_break')
      ? tx('ui.core:tac_break')
      : hasText('ui.core:boss_stagger')
        ? tx('ui.core:boss_stagger')
        : staggerFallback;
    const accent: 'ember' | 'blood' | 'violet' =
      stage === 'p3_awakened' || domain ? 'violet' : stage === 'p2_fury' ? 'blood' : 'ember';
    const bossName = b.name || textOr('mob:' + b.key, titleWords(b.key));

    boss = {
      bossKey: b.key,
      bossName,
      phase,
      phases,
      stage,
      phaseLabel,
      posture,
      staggered,
      staggerLabel,
      hpFrac,
      domain,
      accent,
    };
  }

  let worldEvent: WorldEventPillModel | null = null;
  if (input?.worldEvent?.active) {
    const id = normalizeWorldEventId(input.worldEvent.eventId);
    const def = id ? worldEventOf(id) : undefined;
    if (id && def) {
      const progress = clamp01(input.worldEvent.progress, 0);
      const remainingSec = Math.max(0, Math.ceil((1 - progress) * def.durationSec));
      const rawTotal =
        input.worldEventWaveTotal !== undefined && Number.isFinite(input.worldEventWaveTotal)
          ? input.worldEventWaveTotal
          : 4;
      const waveTotal = Math.max(1, Math.floor(rawTotal));
      const wave =
        input.worldEventWave !== undefined && Number.isFinite(input.worldEventWave)
          ? Math.max(1, Math.min(waveTotal, Math.floor(input.worldEventWave)))
          : Math.max(1, Math.min(waveTotal, Math.floor(progress * waveTotal) + 1));
      const waveTag = textOr('ui.core:tac_wave', `W${wave}/${waveTotal}`, {
        n: wave,
        of: waveTotal,
      });
      const startKey = 'banner:wev.' + id + '.start';
      const coreKey = 'ui.core:wev.' + id;
      const name = hasText(startKey)
        ? tx(startKey)
        : hasText(coreKey)
          ? tx(coreKey)
          : titleWords(id);
      const shortName = textOr('ui.core:tac_wev.' + id, titleWords(id));
      const tag = textOr('ui.core:wev.tag.' + id, '');

      worldEvent = {
        id,
        name,
        shortName,
        progress,
        remainingSec,
        wave,
        waveTotal,
        waveTag,
        tag,
      };
    }
  }

  return { boss, worldEvent };
}
