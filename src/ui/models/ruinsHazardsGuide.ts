// Pure view-models and reactive module store for the Biome Ruins Atlas (4 sculpted overworld and
// realm ruin landmarks with charting/survey progression and tracking focus) and the Vault Hazards
// & Dungeon Traps Guide (4 sculpted vault mechanisms with danger tiers, counter windows, and
// pinned counter quick-card). Zero DOM or Three.js dependencies. All display copy resolves via
// tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const BIOME_RUIN_IDS = [
  'sunstone_aqueduct_arch',
  'glacial_observatory_dome',
  'basalt_forge_monolith',
  'void_spire_obelisk',
] as const;
export type BiomeRuinId = (typeof BIOME_RUIN_IDS)[number];

export type RuinSurveyStatus = 'uncharted' | 'charted' | 'surveyed';

export const DUNGEON_TRAP_IDS = [
  'swinging_pendulum_arch',
  'ember_brazier_jet',
  'frost_spike_portcullis',
  'eclipse_prism_turret',
] as const;
export type DungeonTrapId = (typeof DUNGEON_TRAP_IDS)[number];

export interface BiomeRuinEntryModel {
  readonly id: BiomeRuinId;
  readonly name: string;
  readonly bearingTag: string;
  readonly traversalSkill: string;
  readonly rewardHint: string;
  readonly dim: 0 | 1 | 2;
  readonly status: RuinSurveyStatus;
  readonly discovered: boolean;
  readonly surveyed: boolean;
  readonly statusLabel: string;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface BiomeRuinsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly surveyedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly trackedRuinId?: BiomeRuinId | null;
  readonly onTrackRuin?: (id: BiomeRuinId) => void;
}

export interface BiomeRuinsCatalogModel {
  readonly ruins: readonly BiomeRuinEntryModel[];
  readonly discoveredCount: number;
  readonly surveyedCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly trackedRuinId: BiomeRuinId | null;
  readonly onTrackRuin: (id: BiomeRuinId) => void;
}

export interface DungeonTrapEntryModel {
  readonly id: DungeonTrapId;
  readonly name: string;
  readonly telegraphCue: string;
  readonly counterEdge: string;
  readonly dangerTier: 2 | 3 | 4 | 5;
  readonly dangerBadge: string;
  readonly windowMs: number;
  readonly windowText: string;
  readonly pinned: boolean;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface DungeonTrapsInput {
  readonly pinnedTrapId?: DungeonTrapId | null;
  readonly onPinCounter?: (id: DungeonTrapId) => void;
}

export interface DungeonTrapsGuideModel {
  readonly traps: readonly DungeonTrapEntryModel[];
  readonly pinnedTrapId: DungeonTrapId | null;
  readonly pinnedTrap: DungeonTrapEntryModel | null;
  readonly pinnedHeaderText: string;
  readonly pinnedCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly onPinCounter: (id: DungeonTrapId) => void;
}

export interface RuinsHazardsStoreState {
  readonly trackedRuinId: BiomeRuinId | null;
  readonly pinnedTrapId: DungeonTrapId | null;
}

interface BiomeRuinSpec {
  readonly id: BiomeRuinId;
  readonly accent: Colour;
  readonly dim: 0 | 1 | 2;
  readonly bearingToken: string;
  readonly traversalToken: string;
  readonly rewardToken: string;
  readonly surveyFlags: readonly string[];
  readonly isCharted: (dim: number, flags: ReadonlySet<string>) => boolean;
}

interface DungeonTrapSpec {
  readonly id: DungeonTrapId;
  readonly accent: Colour;
  readonly dangerTier: 2 | 3 | 4 | 5;
  readonly windowMs: number;
  readonly telegraphToken: string;
  readonly counterToken: string;
}

const BIOME_RUIN_SPECS: readonly BiomeRuinSpec[] = [
  {
    id: 'sunstone_aqueduct_arch',
    accent: 'ember.dk',
    dim: 0,
    bearingToken: 'north_ridge',
    traversalToken: 'arch_vault',
    rewardToken: 'sunstone_cache',
    surveyFlags: ['ruin:sunstone_aqueduct_arch', 'site:sunstone_aqueduct', 'boss:2'],
    isCharted: (dim) => dim >= 0,
  },
  {
    id: 'glacial_observatory_dome',
    accent: 'cyan.dk',
    dim: 2,
    bearingToken: 'frost_peak',
    traversalToken: 'ice_glide',
    rewardToken: 'prism_lens',
    surveyFlags: ['ruin:glacial_observatory_dome', 'domain_boss:domain_frost', 'boss:6'],
    isCharted: (dim, flags) => dim >= 2 || flags.has('dim:2') || flags.has('boss:5'),
  },
  {
    id: 'basalt_forge_monolith',
    accent: 'blood.dk',
    dim: 1,
    bearingToken: 'caldera_rim',
    traversalToken: 'ember_leap',
    rewardToken: 'forge_ingot',
    surveyFlags: ['ruin:basalt_forge_monolith', 'boss:4', 'domain_boss:domain_solar'],
    isCharted: (dim, flags) => dim >= 1 || flags.has('dim:1') || flags.has('boss:3'),
  },
  {
    id: 'void_spire_obelisk',
    accent: 'violet.dk',
    dim: 1,
    bearingToken: 'abyss_spire',
    traversalToken: 'rift_step',
    rewardToken: 'void_shard',
    surveyFlags: ['ruin:void_spire_obelisk', 'domain_boss:domain_void', 'boss:8'],
    isCharted: (dim, flags) => dim >= 1 && (flags.has('boss:4') || flags.has('dim:2')),
  },
] as const;

const DUNGEON_TRAP_SPECS: readonly DungeonTrapSpec[] = [
  {
    id: 'swinging_pendulum_arch',
    accent: 'arm.dk',
    dangerTier: 2,
    windowMs: 420,
    telegraphToken: 'chain_groan',
    counterToken: 'dash_under',
  },
  {
    id: 'ember_brazier_jet',
    accent: 'ember.dk',
    dangerTier: 3,
    windowMs: 360,
    telegraphToken: 'valve_hiss',
    counterToken: 'side_roll',
  },
  {
    id: 'frost_spike_portcullis',
    accent: 'cyan.dk',
    dangerTier: 4,
    windowMs: 300,
    telegraphToken: 'frost_click',
    counterToken: 'timed_vault',
  },
  {
    id: 'eclipse_prism_turret',
    accent: 'rose.dk',
    dangerTier: 5,
    windowMs: 240,
    telegraphToken: 'prism_hum',
    counterToken: 'pillar_guard',
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const TIER_PREFIX = 'T';
const MS_UNIT = 'ms';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function hasAnyFlag(flags: ReadonlySet<string>, list: readonly string[]): boolean {
  for (const f of list) {
    if (flags.has(f)) return true;
  }
  return false;
}

/** Normalize canonical and alias biome ruin IDs into a `BiomeRuinId` (or `null`). */
export function normalizeBiomeRuinId(raw: string | null | undefined): BiomeRuinId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'sunstone_aqueduct_arch':
    case 'sunstone_aqueduct':
    case 'sunstone':
    case 'aqueduct':
      return 'sunstone_aqueduct_arch';
    case 'glacial_observatory_dome':
    case 'glacial_observatory':
    case 'glacial':
    case 'observatory':
    case 'dome':
      return 'glacial_observatory_dome';
    case 'basalt_forge_monolith':
    case 'basalt_forge':
    case 'basalt':
    case 'monolith':
    case 'caldera_monolith':
      return 'basalt_forge_monolith';
    case 'void_spire_obelisk':
    case 'void_spire':
    case 'obelisk':
    case 'spire':
      return 'void_spire_obelisk';
    default:
      return null;
  }
}

/** Normalize canonical and alias dungeon vault trap IDs into a `DungeonTrapId` (or `null`). */
export function normalizeDungeonTrapId(raw: string | null | undefined): DungeonTrapId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'swinging_pendulum_arch':
    case 'pendulum_arch':
    case 'pendulum':
    case 'guillotine':
      return 'swinging_pendulum_arch';
    case 'ember_brazier_jet':
    case 'brazier_jet':
    case 'ember_jet':
    case 'brazier':
      return 'ember_brazier_jet';
    case 'frost_spike_portcullis':
    case 'spike_portcullis':
    case 'frost_spike':
    case 'portcullis':
      return 'frost_spike_portcullis';
    case 'eclipse_prism_turret':
    case 'prism_turret':
    case 'eclipse_turret':
    case 'turret':
      return 'eclipse_prism_turret';
    default:
      return null;
  }
}

function stripRuinPrefix(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.startsWith('ruin:')) return trimmed.slice(5);
  if (trimmed.startsWith('site:')) return trimmed.slice(5);
  return trimmed;
}

function collectSurveyedRuins(
  surveyedIds: BiomeRuinsInput['surveyedIds'],
  flags: ReadonlySet<string>,
): { readonly all: boolean; readonly ids: ReadonlySet<BiomeRuinId> } {
  let all = false;
  const ids = new Set<BiomeRuinId>();
  if (surveyedIds) {
    for (const raw of surveyedIds) {
      const rest = stripRuinPrefix(raw);
      if (rest === 'all') {
        all = true;
        continue;
      }
      const id = normalizeBiomeRuinId(rest);
      if (id) ids.add(id);
    }
  }
  for (const f of flags) {
    if (!f.startsWith('ruin:') && !f.startsWith('site:')) continue;
    const rest = stripRuinPrefix(f);
    if (f.startsWith('ruin:') && rest === 'all') {
      all = true;
      continue;
    }
    const id = normalizeBiomeRuinId(rest);
    if (id) ids.add(id);
  }
  return { all, ids };
}

function resolveRuinStatus(
  spec: BiomeRuinSpec,
  dim: number,
  flags: ReadonlySet<string>,
  explicit: { readonly all: boolean; readonly ids: ReadonlySet<BiomeRuinId> },
): RuinSurveyStatus {
  if (explicit.all || explicit.ids.has(spec.id) || hasAnyFlag(flags, spec.surveyFlags)) {
    return 'surveyed';
  }
  return spec.isCharted(dim, flags) ? 'charted' : 'uncharted';
}

// ---- Pure Reactive Module Store ----

const DEFAULT_TRACKED_RUIN_ID: BiomeRuinId = 'sunstone_aqueduct_arch';
const DEFAULT_PINNED_TRAP_ID: DungeonTrapId = 'swinging_pendulum_arch';

let storeTrackedRuinId: BiomeRuinId | null = DEFAULT_TRACKED_RUIN_ID;
let storePinnedTrapId: DungeonTrapId | null = DEFAULT_PINNED_TRAP_ID;
let ruinsHazardsRev = 0;

/** Snapshot of the current module-level Biome Ruins & Vault Hazards store state. */
export function getRuinsHazardsState(): RuinsHazardsStoreState {
  return {
    trackedRuinId: storeTrackedRuinId,
    pinnedTrapId: storePinnedTrapId,
  };
}

/** Track a biome ruin landmark in the module store (or pass `null` to clear tracking). */
export function trackBiomeRuin(id: BiomeRuinId | null): void {
  if (id === null) {
    if (storeTrackedRuinId === null) return;
    storeTrackedRuinId = null;
    ruinsHazardsRev++;
    return;
  }
  const normalized = normalizeBiomeRuinId(id);
  if (!normalized || storeTrackedRuinId === normalized) return;
  storeTrackedRuinId = normalized;
  ruinsHazardsRev++;
}

/** Pin a dungeon vault trap counter card in the module store (or pass `null` to clear). */
export function pinTrapCounter(id: DungeonTrapId | null): void {
  if (id === null) {
    if (storePinnedTrapId === null) return;
    storePinnedTrapId = null;
    ruinsHazardsRev++;
    return;
  }
  const normalized = normalizeDungeonTrapId(id);
  if (!normalized || storePinnedTrapId === normalized) return;
  storePinnedTrapId = normalized;
  ruinsHazardsRev++;
}

/** Reset the Biome Ruins & Vault Hazards module store back to initial defaults. */
export function resetRuinsHazardsState(): void {
  const changed =
    storeTrackedRuinId !== DEFAULT_TRACKED_RUIN_ID ||
    storePinnedTrapId !== DEFAULT_PINNED_TRAP_ID;
  storeTrackedRuinId = DEFAULT_TRACKED_RUIN_ID;
  storePinnedTrapId = DEFAULT_PINNED_TRAP_ID;
  if (changed) ruinsHazardsRev++;
}

/** Monotonic revision counter bumped whenever tracked ruin or pinned trap state changes. */
export function getRuinsHazardsRev(): number {
  return ruinsHazardsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-landmark Biome Ruins Atlas view-model. */
export function biomeRuinsCatalogModel(input: BiomeRuinsInput = {}): BiomeRuinsCatalogModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const currentDim =
    typeof input.dim === 'number' && Number.isFinite(input.dim) ? input.dim : 0;
  const explicitSurveyed = collectSurveyedRuins(input.surveyedIds, flags);

  const trackedRuinId: BiomeRuinId | null =
    input.trackedRuinId !== undefined
      ? normalizeBiomeRuinId(input.trackedRuinId)
      : storeTrackedRuinId;

  const surveyedWord = textOr('ui.books:ex_surveyed', capWord('surveyed'));
  const chartedWord = textOr('ui.books:ex_charted', capWord('charted'));
  const unseenWord = textOr('ui.books:ex_unseen', capWord('unseen'));
  const trackedWord = textOr('ui.books:ex_tracked', capWord('tracked'));
  const trackWord = textOr('ui.books:ex_track', capWord('track'));

  let discoveredCount = 0;
  let surveyedCount = 0;

  const ruins: readonly BiomeRuinEntryModel[] = BIOME_RUIN_SPECS.map((spec) => {
    const status = resolveRuinStatus(spec, currentDim, flags, explicitSurveyed);
    const discovered = status !== 'uncharted';
    const surveyed = status === 'surveyed';
    if (discovered) discoveredCount++;
    if (surveyed) surveyedCount++;
    const tracked = spec.id === trackedRuinId;

    return {
      id: spec.id,
      name: textOr('ui.books:ex_rn_n.' + spec.id, titleWords(spec.id)),
      bearingTag: textOr('ui.books:ex_rn_b.' + spec.id, titleWords(spec.bearingToken)),
      traversalSkill: textOr('ui.books:ex_rn_t.' + spec.id, titleWords(spec.traversalToken)),
      rewardHint: textOr('ui.books:ex_rn_r.' + spec.id, titleWords(spec.rewardToken)),
      dim: spec.dim,
      status,
      discovered,
      surveyed,
      statusLabel: surveyed ? surveyedWord : discovered ? chartedWord : unseenWord,
      tracked,
      trackLabel: tracked ? trackedWord : trackWord,
      accent: spec.accent,
    };
  });

  const totalCount = BIOME_RUIN_SPECS.length;
  const tallyText = textOr('ui.books:ex_ruins_tally', `${discoveredCount}/${totalCount}`, {
    n: discoveredCount,
  });

  const onTrackRuin =
    input.onTrackRuin ??
    ((id: BiomeRuinId) => {
      trackBiomeRuin(id);
    });

  return {
    ruins,
    discoveredCount,
    surveyedCount,
    totalCount,
    tallyText,
    trackedRuinId,
    onTrackRuin,
  };
}

/** Build the pure 4-mechanism Dungeon Traps & Vault Hazards Guide view-model. */
export function dungeonTrapsGuideModel(input: DungeonTrapsInput = {}): DungeonTrapsGuideModel {
  const pinnedTrapId: DungeonTrapId | null =
    input.pinnedTrapId !== undefined
      ? normalizeDungeonTrapId(input.pinnedTrapId)
      : storePinnedTrapId;

  const pinnedWord = textOr('ui.books:ex_pinned', capWord('pinned'));
  const pinWord = textOr('ui.books:ex_pin', capWord('pin'));

  const traps: readonly DungeonTrapEntryModel[] = DUNGEON_TRAP_SPECS.map((spec) => {
    const pinned = spec.id === pinnedTrapId;
    return {
      id: spec.id,
      name: textOr('ui.books:ex_tr_n.' + spec.id, titleWords(spec.id)),
      telegraphCue: textOr('ui.books:ex_tr_c.' + spec.id, titleWords(spec.telegraphToken)),
      counterEdge: textOr('ui.books:ex_tr_w.' + spec.id, titleWords(spec.counterToken)),
      dangerTier: spec.dangerTier,
      dangerBadge: textOr('ui.books:ex_danger', `${TIER_PREFIX}${spec.dangerTier}`, {
        n: spec.dangerTier,
      }),
      windowMs: spec.windowMs,
      windowText: textOr('ui.books:ex_window', `${spec.windowMs}${MS_UNIT}`, {
        ms: spec.windowMs,
      }),
      pinned,
      pinLabel: pinned ? pinnedWord : pinWord,
      accent: spec.accent,
    };
  });

  const pinnedTrap = traps.find((t) => t.pinned) ?? null;
  const pinnedCount = pinnedTrap ? 1 : 0;
  const totalCount = DUNGEON_TRAP_SPECS.length;
  const pinnedHeaderText = pinnedTrap
    ? textOr('ui.books:ex_pin_head', `${pinnedTrap.name} - ${pinnedTrap.windowText}`, {
        name: pinnedTrap.name,
        win: pinnedTrap.windowText,
      })
    : textOr('ui.books:ex_pin_none', capWord('none'));

  const tallyText = textOr('ui.books:ex_traps_tally', `${pinnedCount}/${totalCount}`, {
    n: pinnedCount,
  });

  const onPinCounter =
    input.onPinCounter ??
    ((id: DungeonTrapId) => {
      pinTrapCounter(id);
    });

  return {
    traps,
    pinnedTrapId,
    pinnedTrap,
    pinnedHeaderText,
    pinnedCount,
    totalCount,
    tallyText,
    onPinCounter,
  };
}
