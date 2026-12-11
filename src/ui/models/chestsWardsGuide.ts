// Pure view-models and reactive module store for the Treasure Caches Ledger (4 sculpted
// overworld and realm caches with opened progress and tracking focus) and the Ward Barriers
// Field Guide (4 sculpted elemental ward barriers with absorption, counter elements, ripple
// cues, and pinned counter quick-card). Zero DOM or Three.js dependencies. All display copy
// resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const TREASURE_CACHE_IDS = [
  'oak_wayfarer_chest',
  'gilt_crucible_coffer',
  'frost_vault_strongbox',
  'nightlord_eclipse_casket',
] as const;
export type TreasureCacheId = (typeof TREASURE_CACHE_IDS)[number];

export const WARD_BARRIER_IDS = [
  'solar_aegis_dome',
  'frost_bastion_shell',
  'storm_deflect_lattice',
  'nightlord_eclipse_ward',
] as const;
export type WardBarrierId = (typeof WARD_BARRIER_IDS)[number];

export interface TreasureCacheEntryModel {
  readonly id: TreasureCacheId;
  readonly name: string;
  readonly realmLocation: string;
  readonly lootSummary: string;
  readonly rarityTier: 1 | 2 | 3 | 4;
  readonly tierLabel: string;
  readonly openedCount: number;
  readonly totalCount: number;
  readonly remainingCount: number;
  readonly complete: boolean;
  readonly progressText: string;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface TreasureCachesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly openedCounts?: Readonly<Partial<Record<TreasureCacheId, number>>> | null;
  readonly trackedCacheId?: TreasureCacheId | null;
  readonly onTrackCache?: (id: TreasureCacheId) => void;
}

export interface TreasureCachesModel {
  readonly caches: readonly TreasureCacheEntryModel[];
  readonly totalOpened: number;
  readonly totalCaches: number;
  readonly tallyText: string;
  readonly trackedCacheId: TreasureCacheId | null;
  readonly onTrackCache: (id: TreasureCacheId) => void;
}

export interface WardBarrierEntryModel {
  readonly id: WardBarrierId;
  readonly name: string;
  readonly absorbPct: number;
  readonly absorbLabel: string;
  readonly counterElementKey: string;
  readonly counterElement: string;
  readonly breakLabel: string;
  readonly rippleWindowMs: number;
  readonly rippleCue: string;
  readonly pinned: boolean;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface WardBarriersInput {
  readonly pinnedWardId?: WardBarrierId | null;
  readonly onPinWard?: (id: WardBarrierId) => void;
}

export interface WardBarriersModel {
  readonly wards: readonly WardBarrierEntryModel[];
  readonly pinnedWardId: WardBarrierId | null;
  readonly pinnedWard: WardBarrierEntryModel | null;
  readonly pinnedHeaderText: string;
  readonly pinnedCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly onPinWard: (id: WardBarrierId) => void;
}

export interface ChestsWardsStoreState {
  readonly trackedCacheId: TreasureCacheId | null;
  readonly pinnedWardId: WardBarrierId | null;
}

interface TreasureCacheSpec {
  readonly id: TreasureCacheId;
  readonly accent: Colour;
  readonly rarityTier: 1 | 2 | 3 | 4;
  readonly totalCount: number;
  readonly locationToken: string;
  readonly lootToken: string;
  readonly deriveFromFlags: (flags: ReadonlySet<string>) => number;
}

interface WardBarrierSpec {
  readonly id: WardBarrierId;
  readonly accent: Colour;
  readonly absorbPct: number;
  readonly counterElementKey: string;
  readonly rippleWindowMs: number;
  readonly rippleCueToken: string;
}

function hasFlagPrefix(flags: ReadonlySet<string>, prefix: string): boolean {
  for (const f of flags) {
    if (f.startsWith(prefix)) return true;
  }
  return false;
}

const TREASURE_CACHE_SPECS: readonly TreasureCacheSpec[] = [
  {
    id: 'oak_wayfarer_chest',
    accent: 'growth.dk',
    rarityTier: 1,
    totalCount: 4,
    locationToken: 'meadow_roads',
    lootToken: 'wayfarer_provisions',
    deriveFromFlags: (flags) =>
      (flags.has('boss:1') ? 1 : 0) +
      (flags.has('boss:2') ? 1 : 0) +
      (flags.has('dim:1') ? 2 : 0),
  },
  {
    id: 'gilt_crucible_coffer',
    accent: 'ember.dk',
    rarityTier: 2,
    totalCount: 3,
    locationToken: 'crucible_halls',
    lootToken: 'gilt_relics',
    deriveFromFlags: (flags) =>
      (flags.has('boss:3') ? 1 : 0) +
      (hasFlagPrefix(flags, 'trial_grade:') ? 1 : 0) +
      (flags.has('boss:4') ? 1 : 0),
  },
  {
    id: 'frost_vault_strongbox',
    accent: 'cyan.dk',
    rarityTier: 3,
    totalCount: 3,
    locationToken: 'glacial_vaults',
    lootToken: 'frost_prisms',
    deriveFromFlags: (flags) =>
      (flags.has('dim:2') ? 1 : 0) +
      (flags.has('domain_boss:domain_frost') ? 1 : 0) +
      (flags.has('boss:6') ? 1 : 0),
  },
  {
    id: 'nightlord_eclipse_casket',
    accent: 'violet.dk',
    rarityTier: 4,
    totalCount: 2,
    locationToken: 'eclipse_sanctum',
    lootToken: 'eclipse_regalia',
    deriveFromFlags: (flags) =>
      (flags.has('domain_boss:domain_void') ? 1 : 0) +
      (flags.has('boss:8') ? 1 : 0),
  },
] as const;

const WARD_BARRIER_SPECS: readonly WardBarrierSpec[] = [
  {
    id: 'solar_aegis_dome',
    accent: 'ember.dk',
    absorbPct: 55,
    counterElementKey: 'frost_rime',
    rippleWindowMs: 380,
    rippleCueToken: 'solar_flare_ring',
  },
  {
    id: 'frost_bastion_shell',
    accent: 'cyan.dk',
    absorbPct: 60,
    counterElementKey: 'ember_edge',
    rippleWindowMs: 340,
    rippleCueToken: 'rime_crackle_pulse',
  },
  {
    id: 'storm_deflect_lattice',
    accent: 'arm.dk',
    absorbPct: 65,
    counterElementKey: 'void_eclipse',
    rippleWindowMs: 290,
    rippleCueToken: 'arc_lattice_hum',
  },
  {
    id: 'nightlord_eclipse_ward',
    accent: 'rose.dk',
    absorbPct: 75,
    counterElementKey: 'solar_flare',
    rippleWindowMs: 240,
    rippleCueToken: 'void_shimmer_rift',
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const TIER_PREFIX = 'T';
const PCT_UNIT = '%';
const CACHE_PREFIX = 'cache:';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function clampCount(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  const floored = Math.floor(value);
  if (floored <= 0) return 0;
  return floored >= max ? max : floored;
}

/** Normalize canonical and alias treasure cache IDs into a `TreasureCacheId` (or `null`). */
export function normalizeTreasureCacheId(raw: string | null | undefined): TreasureCacheId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'oak_wayfarer_chest':
    case 'oak_wayfarer':
    case 'wayfarer_chest':
    case 'oak_chest':
    case 'wayfarer':
    case 'oak':
      return 'oak_wayfarer_chest';
    case 'gilt_crucible_coffer':
    case 'gilt_coffer':
    case 'crucible_coffer':
    case 'crucible':
    case 'coffer':
    case 'gilt':
      return 'gilt_crucible_coffer';
    case 'frost_vault_strongbox':
    case 'frost_strongbox':
    case 'vault_strongbox':
    case 'frost_vault':
    case 'strongbox':
    case 'frost':
      return 'frost_vault_strongbox';
    case 'nightlord_eclipse_casket':
    case 'nightlord_casket':
    case 'eclipse_casket':
    case 'nightlord':
    case 'eclipse':
    case 'casket':
      return 'nightlord_eclipse_casket';
    default:
      return null;
  }
}

/** Normalize canonical and alias ward barrier IDs into a `WardBarrierId` (or `null`). */
export function normalizeWardBarrierId(raw: string | null | undefined): WardBarrierId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'solar_aegis_dome':
    case 'solar_aegis':
    case 'aegis_dome':
    case 'solar_dome':
    case 'solar':
    case 'aegis':
      return 'solar_aegis_dome';
    case 'frost_bastion_shell':
    case 'frost_bastion':
    case 'bastion_shell':
    case 'frost_shell':
    case 'bastion':
    case 'frost':
      return 'frost_bastion_shell';
    case 'storm_deflect_lattice':
    case 'storm_deflect':
    case 'deflect_lattice':
    case 'storm_lattice':
    case 'deflect':
    case 'lattice':
    case 'storm':
      return 'storm_deflect_lattice';
    case 'nightlord_eclipse_ward':
    case 'nightlord_eclipse':
    case 'nightlord_ward':
    case 'eclipse_ward':
    case 'nightlord':
    case 'eclipse':
      return 'nightlord_eclipse_ward';
    default:
      return null;
  }
}

function collectCacheFlagCount(spec: TreasureCacheSpec, flags: ReadonlySet<string>): number {
  if (flags.has('cache:all')) return spec.totalCount;
  let maxNumeric = 0;
  let namedCount = 0;
  for (const raw of flags) {
    if (!raw.startsWith(CACHE_PREFIX)) continue;
    const rest = raw.slice(CACHE_PREFIX.length);
    const sep = rest.indexOf(':');
    const head = sep >= 0 ? rest.slice(0, sep) : rest;
    const normalized = normalizeTreasureCacheId(head);
    if (normalized !== spec.id) continue;
    if (sep < 0) {
      namedCount++;
      continue;
    }
    const suffix = rest.slice(sep + 1).trim().toLowerCase();
    if (!suffix) continue;
    if (suffix === 'all') return spec.totalCount;
    if (/^\d+$/.test(suffix)) {
      const parsed = Number.parseInt(suffix, 10);
      if (parsed > maxNumeric) maxNumeric = parsed;
    } else {
      namedCount++;
    }
  }
  return Math.max(maxNumeric, namedCount);
}

function resolveOpenedCount(
  spec: TreasureCacheSpec,
  flags: ReadonlySet<string>,
  openedCounts: TreasureCachesInput['openedCounts'],
): number {
  const explicit = openedCounts?.[spec.id];
  if (typeof explicit === 'number' && Number.isFinite(explicit)) {
    return clampCount(explicit, spec.totalCount);
  }
  const fromCacheFlags = collectCacheFlagCount(spec, flags);
  const fromHeuristic = spec.deriveFromFlags(flags);
  return clampCount(Math.max(fromCacheFlags, fromHeuristic), spec.totalCount);
}

// ---- Pure Reactive Module Store ----

const DEFAULT_TRACKED_CACHE_ID: TreasureCacheId = 'oak_wayfarer_chest';
const DEFAULT_PINNED_WARD_ID: WardBarrierId = 'solar_aegis_dome';

let storeTrackedCacheId: TreasureCacheId | null = DEFAULT_TRACKED_CACHE_ID;
let storePinnedWardId: WardBarrierId | null = DEFAULT_PINNED_WARD_ID;
let chestsWardsRev = 0;

/** Snapshot of the current module-level Treasure Caches & Ward Barriers store state. */
export function getChestsWardsState(): ChestsWardsStoreState {
  return {
    trackedCacheId: storeTrackedCacheId,
    pinnedWardId: storePinnedWardId,
  };
}

/** Track a treasure cache class in the module store (or pass `null` to clear tracking). */
export function trackTreasureCache(id: TreasureCacheId | null): void {
  if (id === null) {
    if (storeTrackedCacheId === null) return;
    storeTrackedCacheId = null;
    chestsWardsRev++;
    return;
  }
  const normalized = normalizeTreasureCacheId(id);
  if (!normalized || storeTrackedCacheId === normalized) return;
  storeTrackedCacheId = normalized;
  chestsWardsRev++;
}

/** Pin a ward barrier counter card in the module store (or pass `null` to clear). */
export function pinWardBarrier(id: WardBarrierId | null): void {
  if (id === null) {
    if (storePinnedWardId === null) return;
    storePinnedWardId = null;
    chestsWardsRev++;
    return;
  }
  const normalized = normalizeWardBarrierId(id);
  if (!normalized || storePinnedWardId === normalized) return;
  storePinnedWardId = normalized;
  chestsWardsRev++;
}

/** Reset the Treasure Caches & Ward Barriers module store back to initial defaults. */
export function resetChestsWardsState(): void {
  const changed =
    storeTrackedCacheId !== DEFAULT_TRACKED_CACHE_ID ||
    storePinnedWardId !== DEFAULT_PINNED_WARD_ID;
  storeTrackedCacheId = DEFAULT_TRACKED_CACHE_ID;
  storePinnedWardId = DEFAULT_PINNED_WARD_ID;
  if (changed) chestsWardsRev++;
}

/** Monotonic revision counter bumped whenever tracked cache or pinned ward state changes. */
export function getChestsWardsRev(): number {
  return chestsWardsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-class Treasure Caches Ledger view-model. */
export function treasureCachesModel(input: TreasureCachesInput = {}): TreasureCachesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const trackedCacheId: TreasureCacheId | null =
    input.trackedCacheId !== undefined
      ? normalizeTreasureCacheId(input.trackedCacheId)
      : storeTrackedCacheId;

  const trackedWord = textOr('ui.books:vt_tracked', capWord('tracked'));
  const trackWord = textOr('ui.books:vt_track', capWord('track'));

  let totalOpened = 0;
  let totalCaches = 0;

  const caches: readonly TreasureCacheEntryModel[] = TREASURE_CACHE_SPECS.map((spec) => {
    const openedCount = resolveOpenedCount(spec, flags, input.openedCounts);
    const remainingCount = spec.totalCount - openedCount;
    const complete = openedCount >= spec.totalCount;
    totalOpened += openedCount;
    totalCaches += spec.totalCount;
    const tracked = spec.id === trackedCacheId;

    return {
      id: spec.id,
      name: textOr('ui.books:vt_ch_n.' + spec.id, titleWords(spec.id)),
      realmLocation: textOr('ui.books:vt_ch_l.' + spec.id, titleWords(spec.locationToken)),
      lootSummary: textOr('ui.books:vt_ch_r.' + spec.id, titleWords(spec.lootToken)),
      rarityTier: spec.rarityTier,
      tierLabel: textOr('ui.books:vt_tier', `${TIER_PREFIX}${spec.rarityTier}`, {
        n: spec.rarityTier,
      }),
      openedCount,
      totalCount: spec.totalCount,
      remainingCount,
      complete,
      progressText: textOr('ui.books:vt_cache_prog', `${openedCount}/${spec.totalCount}`, {
        open: openedCount,
        tot: spec.totalCount,
      }),
      tracked,
      trackLabel: tracked ? trackedWord : trackWord,
      accent: spec.accent,
    };
  });

  const tallyText = textOr('ui.books:vt_caches_tally', `${totalOpened}/${totalCaches}`, {
    open: totalOpened,
    tot: totalCaches,
  });

  const onTrackCache =
    input.onTrackCache ??
    ((id: TreasureCacheId) => {
      trackTreasureCache(id);
    });

  return {
    caches,
    totalOpened,
    totalCaches,
    tallyText,
    trackedCacheId,
    onTrackCache,
  };
}

/** Build the pure 4-barrier Ward Barriers Field Guide view-model. */
export function wardBarriersModel(input: WardBarriersInput = {}): WardBarriersModel {
  const pinnedWardId: WardBarrierId | null =
    input.pinnedWardId !== undefined
      ? normalizeWardBarrierId(input.pinnedWardId)
      : storePinnedWardId;

  const pinnedWord = textOr('ui.books:vt_pinned', capWord('pinned'));
  const pinWord = textOr('ui.books:vt_pin', capWord('pin'));

  const wards: readonly WardBarrierEntryModel[] = WARD_BARRIER_SPECS.map((spec) => {
    const pinned = spec.id === pinnedWardId;
    const counterElement = textOr(
      'ui.books:vt_wd_e.' + spec.id,
      titleWords(spec.counterElementKey),
    );

    return {
      id: spec.id,
      name: textOr('ui.books:vt_wd_n.' + spec.id, titleWords(spec.id)),
      absorbPct: spec.absorbPct,
      absorbLabel: textOr('ui.books:vt_wd_a.' + spec.id, `${spec.absorbPct}${PCT_UNIT}`),
      counterElementKey: spec.counterElementKey,
      counterElement,
      breakLabel: textOr('ui.books:vt_break', counterElement, { el: counterElement }),
      rippleWindowMs: spec.rippleWindowMs,
      rippleCue: textOr('ui.books:vt_wd_t.' + spec.id, titleWords(spec.rippleCueToken)),
      pinned,
      pinLabel: pinned ? pinnedWord : pinWord,
      accent: spec.accent,
    };
  });

  const pinnedWard = wards.find((w) => w.pinned) ?? null;
  const pinnedCount = pinnedWard ? 1 : 0;
  const totalCount = WARD_BARRIER_SPECS.length;
  const pinnedHeaderText = pinnedWard
    ? textOr('ui.books:vt_pin_head', `${pinnedWard.name} - ${pinnedWard.counterElement}`, {
        name: pinnedWard.name,
        el: pinnedWard.counterElement,
      })
    : textOr('ui.books:vt_pin_none', capWord('none'));

  const tallyText = textOr('ui.books:vt_wards_tally', `${pinnedCount}/${totalCount}`, {
    n: pinnedCount,
  });

  const onPinWard =
    input.onPinWard ??
    ((id: WardBarrierId) => {
      pinWardBarrier(id);
    });

  return {
    wards,
    pinnedWardId,
    pinnedWard,
    pinnedHeaderText,
    pinnedCount,
    totalCount,
    tallyText,
    onPinWard,
  };
}
