// Pure view-models and state store for the Crucible Trials Briefing (5 escalating tiers
// mapped to live TRIAL_TIERS, 4 toggleable risk/reward modifiers up to 2.5x, par-time targets,
// best grades & clears) and the World Events Tactical Briefing (5 sky/realm events with live
// status, tracking focus, recommended Gear Power, and key drops).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import { DIMS } from '../../data/dims';
import { ITEMS, itemName } from '../../data/items';
import { TRIAL_TIERS, type TrialGrade, type TrialTierKey, trialTierOf } from '../../data/trials';
import { WORLD_EVENTS, type WorldEventId, worldEventOf } from '../../data/worldEvents';
import type { Colour } from '../kit/palette';
import { trialGradeLetter } from './loadoutStats';

export type CrucibleTierId = 'ash' | 'stone' | 'gale' | 'rift' | 'night';

export const CRUCIBLE_TIER_IDS: readonly CrucibleTierId[] = [
  'ash',
  'stone',
  'gale',
  'rift',
  'night',
] as const;

export type CrucibleModId = 'fury_surge' | 'iron_posture' | 'void_eclipse' | 'dry_flask';

export const CRUCIBLE_MOD_IDS: readonly CrucibleModId[] = [
  'fury_surge',
  'iron_posture',
  'void_eclipse',
  'dry_flask',
] as const;

export type CrucibleGrade = 'S' | 'A' | 'B' | 'C' | null;

export interface CrucibleTierModel {
  readonly id: CrucibleTierId;
  readonly tierNum: 1 | 2 | 3 | 4 | 5;
  readonly roman: 'I' | 'II' | 'III' | 'IV' | 'V';
  readonly name: string;
  readonly shortLabel: string;
  readonly accent: Colour;
  readonly recommendedPower: number;
  readonly parS: number;
  readonly parA: number;
  readonly parB: number;
  readonly parC: number;
  readonly bestGrade: CrucibleGrade;
  readonly clears: number;
  readonly selected: boolean;
}

export interface CrucibleModModel {
  readonly id: CrucibleModId;
  readonly name: string;
  readonly shortTag: string;
  readonly effectLine: string;
  readonly multBonus: number;
  readonly multTag: string;
  readonly accent: Colour;
  readonly active: boolean;
}

export interface CrucibleBriefingInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly rpg?: { readonly trials?: unknown } | null;
  readonly selectedTier?: CrucibleTierId;
  readonly activeMods?: readonly CrucibleModId[] | ReadonlySet<CrucibleModId>;
  readonly onSelectTier?: (id: CrucibleTierId) => void;
  readonly onToggleMod?: (id: CrucibleModId) => void;
  readonly onBeginTrial?: (
    tier: CrucibleTierId,
    mods: readonly CrucibleModId[],
    mult: number,
  ) => void;
}

export interface CrucibleBriefingModel {
  readonly selectedTier: CrucibleTierId;
  readonly selected: CrucibleTierModel;
  readonly tiers: readonly CrucibleTierModel[];
  readonly mods: readonly CrucibleModModel[];
  readonly activeMods: readonly CrucibleModId[];
  readonly rewardMultiplier: number;
  readonly multiplierText: string;
  readonly parLine: string;
  readonly onSelectTier: (id: CrucibleTierId) => void;
  readonly onToggleMod: (id: CrucibleModId) => void;
  readonly onBeginTrial: (
    tier: CrucibleTierId,
    mods: readonly CrucibleModId[],
    mult: number,
  ) => void;
}

export type BriefingEventId =
  | 'blood_moon'
  | 'sky_storm'
  | 'gloom_march'
  | 'solar_eclipse'
  | 'night_wake';

export const BRIEFING_EVENT_IDS: readonly BriefingEventId[] = [
  'blood_moon',
  'sky_storm',
  'gloom_march',
  'solar_eclipse',
  'night_wake',
] as const;

export interface WorldEventBriefingRow {
  readonly id: BriefingEventId;
  readonly name: string;
  readonly locus: string;
  readonly recommendedPower: number;
  readonly powerTag: string;
  readonly dropsSummary: string;
  readonly active: boolean;
  readonly tracked: boolean;
  readonly statusTag: string;
  readonly accent: Colour;
}

export interface WorldEventsBriefingInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly activeEventId?: string | null;
  readonly activeEventIds?: readonly string[] | ReadonlySet<string>;
  readonly trackedEventId?: BriefingEventId | null;
  readonly onFocusEvent?: (id: BriefingEventId) => void;
}

export interface WorldEventsBriefingModel {
  readonly events: readonly WorldEventBriefingRow[];
  readonly activeCount: number;
  readonly trackedEventId: BriefingEventId | null;
  readonly onFocusEvent: (id: BriefingEventId) => void;
}

export interface CrucibleTrialLaunchRecord {
  readonly tier: CrucibleTierId;
  readonly mods: readonly CrucibleModId[];
  readonly multiplier: number;
}

export interface CrucibleBriefingStoreState {
  readonly selectedTier: CrucibleTierId;
  readonly activeMods: readonly CrucibleModId[];
  readonly trackedEventId: BriefingEventId | null;
  readonly launchCount: number;
  readonly lastLaunch: CrucibleTrialLaunchRecord | null;
}

interface CrucibleTierSpec {
  readonly id: CrucibleTierId;
  readonly tierNum: 1 | 2 | 3 | 4 | 5;
  readonly roman: 'I' | 'II' | 'III' | 'IV' | 'V';
  readonly trialKey: TrialTierKey;
  readonly accent: Colour;
  readonly recommendedPower: number;
  readonly parS: number;
  readonly parA: number;
  readonly parB: number;
  readonly parC: number;
}

interface CrucibleModSpec {
  readonly id: CrucibleModId;
  readonly shortToken: string;
  readonly effectToken: string;
  readonly effectValue: string;
  readonly multBonus: number;
  readonly accent: Colour;
}

interface BriefingEventSpec {
  readonly id: BriefingEventId;
  readonly recommendedPower: number;
  readonly accent: Colour;
  readonly dim: 0 | 1 | 2;
  readonly liveEventId: WorldEventId | null;
  readonly fallbackDropKeys: readonly string[];
}

interface TrialProgressRecord {
  readonly key?: unknown;
  readonly id?: unknown;
  readonly tier?: unknown;
  readonly clears?: unknown;
  readonly clearCount?: unknown;
  readonly bestGrade?: unknown;
  readonly gradeLetter?: unknown;
  readonly grade?: unknown;
  readonly cleared?: unknown;
}

const TIER_SPECS: readonly CrucibleTierSpec[] = [
  {
    id: 'ash',
    tierNum: 1,
    roman: 'I',
    trialKey: 'meadow',
    accent: 'growth.dk',
    recommendedPower: 180,
    parS: 75,
    parA: 95,
    parB: 120,
    parC: 150,
  },
  {
    id: 'stone',
    tierNum: 2,
    roman: 'II',
    trialKey: 'hollow',
    accent: 'ember.dk',
    recommendedPower: 320,
    parS: 95,
    parA: 120,
    parB: 150,
    parC: 185,
  },
  {
    id: 'gale',
    tierNum: 3,
    roman: 'III',
    trialKey: 'rift',
    accent: 'cyan.dk',
    recommendedPower: 480,
    parS: 110,
    parA: 135,
    parB: 170,
    parC: 210,
  },
  {
    id: 'rift',
    tierNum: 4,
    roman: 'IV',
    trialKey: 'mythic',
    accent: 'violet.dk',
    recommendedPower: 660,
    parS: 125,
    parA: 155,
    parB: 195,
    parC: 240,
  },
  {
    id: 'night',
    tierNum: 5,
    roman: 'V',
    trialKey: 'bossrush',
    accent: 'blood.dk',
    recommendedPower: 840,
    parS: 145,
    parA: 180,
    parB: 225,
    parC: 280,
  },
] as const;

const MOD_SPECS: readonly CrucibleModSpec[] = [
  {
    id: 'fury_surge',
    shortToken: 'fury',
    effectToken: 'foe_dmg',
    effectValue: '+25%',
    multBonus: 0.35,
    accent: 'blood.dk',
  },
  {
    id: 'iron_posture',
    shortToken: 'iron',
    effectToken: 'foe_posture',
    effectValue: '+40%',
    multBonus: 0.35,
    accent: 'ember.dk',
  },
  {
    id: 'void_eclipse',
    shortToken: 'void',
    effectToken: 'void_hazards',
    effectValue: '',
    multBonus: 0.45,
    accent: 'violet.dk',
  },
  {
    id: 'dry_flask',
    shortToken: 'dry',
    effectToken: 'no_flask_heal',
    effectValue: '',
    multBonus: 0.35,
    accent: 'cyan.dk',
  },
] as const;

const BRIEFING_EVENT_SPECS: readonly BriefingEventSpec[] = [
  {
    id: 'blood_moon',
    recommendedPower: 320,
    accent: 'blood.dk',
    dim: 0,
    liveEventId: 'blood_eclipse',
    fallbackDropKeys: ['moon_sliver', 'shade_essence', 'eclipse_bar'],
  },
  {
    id: 'sky_storm',
    recommendedPower: 460,
    accent: 'cyan.dk',
    dim: 2,
    liveEventId: null,
    fallbackDropKeys: ['aether_bar', 'star_shard', 'scroll_tempest_spear'],
  },
  {
    id: 'gloom_march',
    recommendedPower: 280,
    accent: 'ember.dk',
    dim: 0,
    liveEventId: null,
    fallbackDropKeys: ['shade_essence', 'umbrite_bar', 'scroll_gloom_chains'],
  },
  {
    id: 'solar_eclipse',
    recommendedPower: 540,
    accent: 'ember.hi',
    dim: 0,
    liveEventId: 'solar_flare',
    fallbackDropKeys: ['ember_dust', 'cinder_bar', 'star_shard'],
  },
  {
    id: 'night_wake',
    recommendedPower: 760,
    accent: 'violet.dk',
    dim: 2,
    liveEventId: 'astral_convergence',
    fallbackDropKeys: ['star_shard', 'seam_essence', 'prism_bar'],
  },
] as const;

const TRIAL_GRADE_ORDER: readonly TrialGrade[] = ['mythic', 'gold', 'silver', 'bronze'] as const;
const TRIAL_LETTERS = ['S', 'A', 'B', 'C'] as const;
const GRADE_RANK: Readonly<Record<'S' | 'A' | 'B' | 'C', number>> = {
  S: 4,
  A: 3,
  B: 2,
  C: 1,
};

const EMPTY_FLAGS: ReadonlySet<string> = new Set<string>();
const DEFAULT_TIER: CrucibleTierId = 'ash';
const GP_TAG = 'gp'.toUpperCase();

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function isCrucibleTierId(val: unknown): val is CrucibleTierId {
  return (
    val === 'ash' ||
    val === 'stone' ||
    val === 'gale' ||
    val === 'rift' ||
    val === 'night'
  );
}

function isCrucibleModId(val: unknown): val is CrucibleModId {
  return (
    val === 'fury_surge' ||
    val === 'iron_posture' ||
    val === 'void_eclipse' ||
    val === 'dry_flask'
  );
}

function canonicalizeMods(
  raw: readonly CrucibleModId[] | ReadonlySet<CrucibleModId> | null | undefined,
): CrucibleModId[] {
  if (!raw) return [];
  const chosen = new Set<CrucibleModId>();
  for (const id of raw) {
    if (isCrucibleModId(id)) chosen.add(id);
  }
  const ordered: CrucibleModId[] = [];
  for (const id of CRUCIBLE_MOD_IDS) {
    if (chosen.has(id)) ordered.push(id);
  }
  return ordered;
}

function sameModList(a: readonly CrucibleModId[], b: readonly CrucibleModId[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function computeRewardMultiplier(mods: readonly CrucibleModId[]): number {
  const active = new Set<CrucibleModId>(mods);
  let total = 1.0;
  for (const spec of MOD_SPECS) {
    if (active.has(spec.id)) total += spec.multBonus;
  }
  return Math.round(total * 100) / 100;
}

/** Format a Crucible reward multiplier with at least 1 decimal digit (e.g., `1.0x`, `1.35x`, `2.5x`). */
export function formatMultiplier(val: number): string {
  const safe = Number.isFinite(val) ? val : 1;
  return `${safe.toFixed(2).replace(/(\.\d)0$/, '$1')}x`;
}

/** Format a Crucible par-time duration in seconds as `M:SS` (e.g., `75 -> "1:15"`). */
export function formatParSec(sec: number): string {
  const safe = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

function normalizeGrade(raw: unknown): CrucibleGrade {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const low = trimmed.toLowerCase();
  if (low === 'mythic' || low === 'gold' || low === 'silver' || low === 'bronze') {
    return trialGradeLetter(low);
  }
  const up = trimmed.toUpperCase();
  if (up === 'S' || up === 'A' || up === 'B' || up === 'C') return up;
  return null;
}

function pickHigherGrade(a: CrucibleGrade, b: CrucibleGrade): CrucibleGrade {
  if (!a) return b;
  if (!b) return a;
  return GRADE_RANK[b] > GRADE_RANK[a] ? b : a;
}

function asProgressRecord(val: unknown): TrialProgressRecord | null {
  if (!val || typeof val !== 'object') return null;
  return val as TrialProgressRecord;
}

function lookupRpgTrial(
  trials: unknown,
  trialKey: TrialTierKey,
): TrialProgressRecord | null {
  if (!trials || typeof trials !== 'object') return null;
  const trKey = 'tr_' + trialKey;

  if (trials instanceof Map) {
    return asProgressRecord(trials.get(trialKey) ?? trials.get(trKey));
  }

  if (Array.isArray(trials)) {
    for (const entry of trials) {
      const rec = asProgressRecord(entry);
      if (!rec) continue;
      if (
        rec.key === trialKey ||
        rec.key === trKey ||
        rec.id === trialKey ||
        rec.id === trKey ||
        rec.tier === trialKey
      ) {
        return rec;
      }
    }
    return null;
  }

  const obj = trials as Record<string, unknown>;
  return asProgressRecord(obj[trialKey] ?? obj[trKey]);
}

function resolveTierProgress(
  spec: CrucibleTierSpec,
  flags: ReadonlySet<string>,
  rpgTrials: unknown,
): { readonly bestGrade: CrucibleGrade; readonly clears: number } {
  const k = spec.trialKey;
  let bestGrade: CrucibleGrade = null;
  let gradesFound = 0;

  for (const g of TRIAL_GRADE_ORDER) {
    if (flags.has('trial_grade:' + k + ':' + g) || flags.has('trial:grade:' + k + ':' + g)) {
      gradesFound++;
      bestGrade = pickHigherGrade(bestGrade, trialGradeLetter(g));
    }
  }
  for (const letter of TRIAL_LETTERS) {
    if (
      flags.has('trial_grade:' + k + ':' + letter) ||
      flags.has('trial:grade:' + k + ':' + letter)
    ) {
      gradesFound++;
      bestGrade = pickHigherGrade(bestGrade, letter);
    }
  }

  let explicitClears = 0;
  const clearsPrefix = 'trial_clears:' + k + ':';
  for (const f of flags) {
    if (!f.startsWith(clearsPrefix)) continue;
    const parsed = Number.parseInt(f.slice(clearsPrefix.length), 10);
    if (Number.isFinite(parsed) && parsed > explicitClears) explicitClears = parsed;
  }

  const rpgRow = lookupRpgTrial(rpgTrials, k);
  if (rpgRow) {
    const rawClears =
      typeof rpgRow.clears === 'number'
        ? rpgRow.clears
        : typeof rpgRow.clearCount === 'number'
          ? rpgRow.clearCount
          : 0;
    if (Number.isFinite(rawClears) && rawClears > explicitClears) {
      explicitClears = Math.floor(rawClears);
    }
    bestGrade = pickHigherGrade(
      bestGrade,
      normalizeGrade(rpgRow.gradeLetter ?? rpgRow.bestGrade ?? rpgRow.grade),
    );
  }

  const trSlug = 'tr_' + k;
  const flagCleared =
    flags.has('trial:' + k) ||
    flags.has('trial:clear:' + k) ||
    flags.has('cleared:' + trSlug) ||
    flags.has('done:' + trSlug) ||
    flags.has('enc_clear:' + trSlug) ||
    Boolean(rpgRow?.cleared);

  const cleared = explicitClears > 0 || bestGrade !== null || flagCleared;
  const clears = cleared ? Math.max(explicitClears, gradesFound, 1) : 0;
  if (cleared && bestGrade === null) {
    bestGrade = trialGradeLetter('bronze');
  }

  return { bestGrade, clears };
}

function resolveTierName(spec: CrucibleTierSpec): string {
  const bookKey = 'ui.books:cr_t.' + spec.id;
  if (hasText(bookKey)) return tx(bookKey);
  const liveDef = trialTierOf(spec.trialKey) ?? TRIAL_TIERS.find((t) => t.key === spec.trialKey);
  const trialKey = 'trial.tier:' + (liveDef?.key ?? spec.trialKey);
  if (hasText(trialKey)) return tx(trialKey);
  return titleWords(spec.id);
}

function resolveDimLabel(dim: 0 | 1 | 2): string {
  const key = 'ui.books:atl_dim.' + dim;
  return textOr(key, DIMS[dim]?.name ?? String(dim));
}

function resolveItemLabel(key: string): string {
  if (ITEMS.has(key)) return itemName({ k: key, n: 1 });
  const textKey = 'item:' + key;
  if (hasText(textKey)) return tx(textKey);
  return titleWords(key);
}

function resolveEventDropsSummary(spec: BriefingEventSpec): string {
  const bookKey = 'ui.books:cr_ev_d.' + spec.id;
  if (hasText(bookKey)) return tx(bookKey);

  const keys: string[] = [];
  if (spec.liveEventId) {
    const def =
      worldEventOf(spec.liveEventId) ?? WORLD_EVENTS.find((e) => e.id === spec.liveEventId);
    if (def) {
      for (const drop of def.materialDrops) {
        if (!drop.leaderOnly && keys.length < 2) keys.push(drop.key);
      }
      for (const drop of def.materialDrops) {
        if (drop.leaderOnly) {
          keys.push(drop.key);
          break;
        }
      }
    }
  }

  for (const fallbackKey of spec.fallbackDropKeys) {
    if (keys.length >= 3) break;
    if (!keys.includes(fallbackKey)) keys.push(fallbackKey);
  }

  const seen = new Set<string>();
  const names: string[] = [];
  for (const k of keys) {
    if (!k || seen.has(k)) continue;
    seen.add(k);
    names.push(resolveItemLabel(k));
    if (names.length >= 3) break;
  }
  return names.join(', ');
}

/** Normalize canonical and alias world-event IDs into a `BriefingEventId` (or `null`). */
export function normalizeBriefingEventId(raw: string | null | undefined): BriefingEventId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'blood_moon':
    case 'blood_eclipse':
      return 'blood_moon';
    case 'sky_storm':
    case 'storm':
    case 'tempest_front':
      return 'sky_storm';
    case 'gloom_march':
    case 'raid':
    case 'night_raid':
      return 'gloom_march';
    case 'solar_eclipse':
    case 'solar_flare':
      return 'solar_eclipse';
    case 'night_wake':
    case 'astral_convergence':
    case 'astral_starfall':
    case 'void_wake':
      return 'night_wake';
    default:
      return null;
  }
}

// ---- Pure Module Store ----

let storeSelectedTier: CrucibleTierId = DEFAULT_TIER;
let storeActiveMods: CrucibleModId[] = [];
let storeTrackedEventId: BriefingEventId | null = null;
let storeLaunchCount = 0;
let storeLastLaunch: CrucibleTrialLaunchRecord | null = null;
let crucibleBriefingRev = 0;

/** Snapshot of the current module-level Crucible Briefing & World Events store state. */
export function getCrucibleBriefingState(): CrucibleBriefingStoreState {
  return {
    selectedTier: storeSelectedTier,
    activeMods: [...storeActiveMods],
    trackedEventId: storeTrackedEventId,
    launchCount: storeLaunchCount,
    lastLaunch: storeLastLaunch
      ? {
          tier: storeLastLaunch.tier,
          mods: [...storeLastLaunch.mods],
          multiplier: storeLastLaunch.multiplier,
        }
      : null,
  };
}

/** Select the active Crucible tier (`ash`..`night`) in the module store. */
export function selectCrucibleTier(id: CrucibleTierId): void {
  if (!isCrucibleTierId(id) || storeSelectedTier === id) return;
  storeSelectedTier = id;
  crucibleBriefingRev++;
}

/** Toggle a Crucible risk/reward modifier in the module store and return its new active state. */
export function toggleCrucibleMod(id: CrucibleModId): boolean {
  if (!isCrucibleModId(id)) return false;
  const next = new Set<CrucibleModId>(storeActiveMods);
  const nowActive = !next.has(id);
  if (nowActive) next.add(id);
  else next.delete(id);
  storeActiveMods = canonicalizeMods(next);
  crucibleBriefingRev++;
  return nowActive;
}

/** Replace the active Crucible risk/reward modifiers in the module store. */
export function setCrucibleMods(
  ids: readonly CrucibleModId[] | ReadonlySet<CrucibleModId>,
): void {
  const next = canonicalizeMods(ids);
  if (sameModList(storeActiveMods, next)) return;
  storeActiveMods = next;
  crucibleBriefingRev++;
}

/** Record a Crucible trial launch from the current store tier & modifiers and return the launch record. */
export function triggerBeginCrucibleTrial(): CrucibleTrialLaunchRecord {
  const mods = [...storeActiveMods];
  const multiplier = computeRewardMultiplier(mods);
  const record: CrucibleTrialLaunchRecord = {
    tier: storeSelectedTier,
    mods,
    multiplier,
  };
  storeLaunchCount++;
  storeLastLaunch = record;
  crucibleBriefingRev++;
  return {
    tier: record.tier,
    mods: [...record.mods],
    multiplier: record.multiplier,
  };
}

/** Focus/track a World Event in the tactical briefing store (or pass `null` to clear focus). */
export function focusBriefingEvent(id: BriefingEventId | null): void {
  if (id === null) {
    if (storeTrackedEventId === null) return;
    storeTrackedEventId = null;
    crucibleBriefingRev++;
    return;
  }
  const normalized = normalizeBriefingEventId(id);
  if (!normalized || storeTrackedEventId === normalized) return;
  storeTrackedEventId = normalized;
  crucibleBriefingRev++;
}

/** Reset the Crucible Briefing & World Events module store back to defaults. */
export function resetCrucibleBriefingState(): void {
  const changed =
    storeSelectedTier !== DEFAULT_TIER ||
    storeActiveMods.length > 0 ||
    storeTrackedEventId !== null ||
    storeLaunchCount !== 0 ||
    storeLastLaunch !== null;
  storeSelectedTier = DEFAULT_TIER;
  storeActiveMods = [];
  storeTrackedEventId = null;
  storeLaunchCount = 0;
  storeLastLaunch = null;
  if (changed) crucibleBriefingRev++;
}

/** Monotonic revision counter bumped whenever Crucible Briefing or World Event focus state changes. */
export function getCrucibleBriefingRev(): number {
  return crucibleBriefingRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure Crucible Trials Briefing view-model (5 tiers, 4 modifiers, par times, and grades). */
export function crucibleBriefingModel(input?: CrucibleBriefingInput): CrucibleBriefingModel {
  const flags = input?.flags ?? EMPTY_FLAGS;
  const rpgTrials = input?.rpg?.trials;

  const selectedTier: CrucibleTierId = isCrucibleTierId(input?.selectedTier)
    ? input.selectedTier
    : storeSelectedTier;

  const activeMods: readonly CrucibleModId[] =
    input?.activeMods !== undefined
      ? canonicalizeMods(input.activeMods)
      : [...storeActiveMods];
  const activeModSet = new Set<CrucibleModId>(activeMods);

  const tiers: readonly CrucibleTierModel[] = TIER_SPECS.map((spec) => {
    const { bestGrade, clears } = resolveTierProgress(spec, flags, rpgTrials);
    return {
      id: spec.id,
      tierNum: spec.tierNum,
      roman: spec.roman,
      name: resolveTierName(spec),
      shortLabel: textOr('ui.books:cr_tier_s.' + spec.id, capWord(spec.id)),
      accent: spec.accent,
      recommendedPower: spec.recommendedPower,
      parS: spec.parS,
      parA: spec.parA,
      parB: spec.parB,
      parC: spec.parC,
      bestGrade,
      clears,
      selected: spec.id === selectedTier,
    };
  });

  const selected = tiers.find((t) => t.id === selectedTier) ?? tiers[0];

  const mods: readonly CrucibleModModel[] = MOD_SPECS.map((spec) => {
    const fallbackEffect = spec.effectValue
      ? `${titleWords(spec.effectToken)} ${spec.effectValue}`
      : titleWords(spec.effectToken);
    return {
      id: spec.id,
      name: textOr('ui.books:cr_m.' + spec.id, titleWords(spec.id)),
      shortTag: textOr('ui.books:cr_ms.' + spec.id, spec.shortToken.toUpperCase()),
      effectLine: textOr('ui.books:cr_me.' + spec.id, fallbackEffect),
      multBonus: spec.multBonus,
      multTag: `+${formatMultiplier(spec.multBonus)}`,
      accent: spec.accent,
      active: activeModSet.has(spec.id),
    };
  });

  const rewardMultiplier = computeRewardMultiplier(activeMods);
  const multiplierText = formatMultiplier(rewardMultiplier);

  const s = formatParSec(selected.parS);
  const a = formatParSec(selected.parA);
  const b = formatParSec(selected.parB);
  const parLine = textOr('ui.books:cr_par_line', `S ${s} A ${a} B ${b}`, { s, a, b });

  const onSelectTier =
    input?.onSelectTier ??
    ((id: CrucibleTierId) => {
      selectCrucibleTier(id);
    });

  const onToggleMod =
    input?.onToggleMod ??
    ((id: CrucibleModId) => {
      toggleCrucibleMod(id);
    });

  const onBeginTrial =
    input?.onBeginTrial ??
    ((tier: CrucibleTierId, launchMods: readonly CrucibleModId[], mult: number) => {
      const normalizedTier = isCrucibleTierId(tier) ? tier : storeSelectedTier;
      const normalizedMods = canonicalizeMods(launchMods);
      const safeMult =
        Number.isFinite(mult) && mult > 0
          ? Math.round(mult * 100) / 100
          : computeRewardMultiplier(normalizedMods);
      storeSelectedTier = normalizedTier;
      storeActiveMods = normalizedMods;
      storeLaunchCount++;
      storeLastLaunch = {
        tier: normalizedTier,
        mods: [...normalizedMods],
        multiplier: safeMult,
      };
      crucibleBriefingRev++;
    });

  return {
    selectedTier,
    selected,
    tiers,
    mods,
    activeMods,
    rewardMultiplier,
    multiplierText,
    parLine,
    onSelectTier,
    onToggleMod,
    onBeginTrial,
  };
}

/** Build the pure 5-event World Events Tactical Briefing view-model. */
export function worldEventsBriefingModel(
  input?: WorldEventsBriefingInput,
): WorldEventsBriefingModel {
  const flags = input?.flags ?? EMPTY_FLAGS;
  const activeSet = new Set<BriefingEventId>();

  const singleActive = normalizeBriefingEventId(input?.activeEventId);
  if (singleActive) activeSet.add(singleActive);

  if (input?.activeEventIds) {
    for (const raw of input.activeEventIds) {
      const norm = normalizeBriefingEventId(raw);
      if (norm) activeSet.add(norm);
    }
  }

  for (const f of flags) {
    if (f.startsWith('wev_live:')) {
      const norm = normalizeBriefingEventId(f.slice(9));
      if (norm) activeSet.add(norm);
    } else if (f.startsWith('event_live:')) {
      const norm = normalizeBriefingEventId(f.slice(11));
      if (norm) activeSet.add(norm);
    }
  }

  const trackedEventId: BriefingEventId | null =
    input?.trackedEventId !== undefined
      ? normalizeBriefingEventId(input.trackedEventId)
      : storeTrackedEventId;

  const liveTag = textOr('ui.books:cr_ev_live', capWord('live'));
  const trackTag = textOr('ui.books:cr_ev_track', capWord('tracked'));
  const dormantTag = textOr('ui.books:cr_ev_dormant', capWord('dormant'));

  let activeCount = 0;
  const events: readonly WorldEventBriefingRow[] = BRIEFING_EVENT_SPECS.map((spec) => {
    const active = activeSet.has(spec.id);
    const tracked = trackedEventId === spec.id;
    if (active) activeCount++;

    return {
      id: spec.id,
      name: textOr('ui.books:cr_ev_n.' + spec.id, titleWords(spec.id)),
      locus: textOr('ui.books:cr_ev_l.' + spec.id, resolveDimLabel(spec.dim)),
      recommendedPower: spec.recommendedPower,
      powerTag: textOr('ui.books:cr_gp', `${GP_TAG} ${spec.recommendedPower}`, {
        n: spec.recommendedPower,
      }),
      dropsSummary: resolveEventDropsSummary(spec),
      active,
      tracked,
      statusTag: active ? liveTag : tracked ? trackTag : dormantTag,
      accent: spec.accent,
    };
  });

  const onFocusEvent =
    input?.onFocusEvent ??
    ((id: BriefingEventId) => {
      focusBriefingEvent(id);
    });

  return {
    events,
    activeCount,
    trackedEventId,
    onFocusEvent,
  };
}
