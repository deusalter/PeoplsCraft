// Pure view-models and reactive module store for the Guild Workshops Atlas (4 sculpted town
// artisan stations with built/blueprint progress, filter tabs, and inspection focus) and the
// Arc Tethers Codex (4 sculpted hero and boss elemental tether beams with element filters,
// range limits, sever cues, mastery detection, and detail focus). Zero DOM or Three.js
// dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const WORKSHOP_IDS = [
  'runesmith_hearth_forge',
  'alchemist_distillery_bench',
  'starweaver_loom_frame',
  'void_transmuter_caldera',
] as const;
export type WorkshopId = (typeof WORKSHOP_IDS)[number];

export const WORKSHOP_FILTERS = ['all', 'built', 'blueprint'] as const;
export type WorkshopFilter = (typeof WORKSHOP_FILTERS)[number];

export const ARC_TETHER_IDS = [
  'solar_radiant_tether',
  'glacial_frost_chain',
  'tempest_chain_lightning',
  'nightlord_void_siphon',
] as const;
export type ArcTetherId = (typeof ARC_TETHER_IDS)[number];

export const TETHER_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type TetherElementFilter = (typeof TETHER_ELEMENT_FILTERS)[number];

export type TetherElement = 'solar' | 'frost' | 'storm' | 'void';
export type TetherSource = 'hero' | 'boss';

export interface WorkshopEntryModel {
  readonly id: WorkshopId;
  readonly name: string;
  readonly tierLevel: number;
  readonly tierLabel: string;
  readonly specialty: string;
  readonly built: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface GuildWorkshopsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly townTier?: number;
  readonly builtIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter?: WorkshopFilter;
  readonly selectedWorkshopId?: WorkshopId | null;
  readonly onFilter?: (f: WorkshopFilter) => void;
  readonly onSelectWorkshop?: (id: WorkshopId) => void;
}

export interface GuildWorkshopsModel {
  readonly filter
    : WorkshopFilter;
  readonly all: readonly WorkshopEntryModel[];
  readonly entries: readonly WorkshopEntryModel[];
  readonly builtCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedWorkshopId: WorkshopId | null;
  readonly onFilter: (f: WorkshopFilter) => void;
  readonly onSelectWorkshop: (id: WorkshopId) => void;
}

export interface ArcTetherEntryModel {
  readonly id: ArcTetherId;
  readonly element: TetherElement;
  readonly source: TetherSource;
  readonly sourceLabel: string;
  readonly name: string;
  readonly effectSummary: string;
  readonly severRule: string;
  readonly maxRangeM: number;
  readonly rangeText: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface ArcTethersInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: TetherElementFilter;
  readonly selectedTetherId?: ArcTetherId | null;
  readonly onElementFilter?: (el: TetherElementFilter) => void;
  readonly onSelectTether?: (id: ArcTetherId) => void;
}

export interface ArcTethersModel {
  readonly elementFilter: TetherElementFilter;
  readonly all: readonly ArcTetherEntryModel[];
  readonly entries: readonly ArcTetherEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedTetherId: ArcTetherId | null;
  readonly onElementFilter: (el: TetherElementFilter) => void;
  readonly onSelectTether: (id: ArcTetherId) => void;
}

export interface WorkshopsTethersStoreState {
  readonly workshopFilter: WorkshopFilter;
  readonly selectedWorkshopId: WorkshopId | null;
  readonly tetherFilter: TetherElementFilter;
  readonly selectedTetherId: ArcTetherId | null;
}

interface WorkshopSpec {
  readonly id: WorkshopId;
  readonly tierLevel: number;
  readonly accent: Colour;
  readonly specialtyToken: string;
  readonly minDim?: number;
  readonly builtFlags: readonly string[];
}

interface ArcTetherSpec {
  readonly id: ArcTetherId;
  readonly element: TetherElement;
  readonly source: TetherSource;
  readonly maxRangeM: number;
  readonly accent: Colour;
  readonly effectToken: string;
  readonly severToken: string;
  readonly masteredFlags: readonly string[];
}

const WORKSHOP_SPECS: readonly WorkshopSpec[] = [
  {
    id: 'runesmith_hearth_forge',
    tierLevel: 2,
    accent: 'ember.dk',
    specialtyToken: 'runic_tempering',
    builtFlags: [
      'workshop:runesmith_hearth_forge',
      'workshop_built:runesmith_hearth_forge',
      'station:runesmith_hearth_forge',
      'built:runesmith_hearth_forge',
      'workshop:all',
      'forge2',
      'forge3',
      'forge4',
      'forge5',
      'town_tier_2',
      'town_tier_3',
      'town_tier_4',
      'hearth_forge_built',
    ],
  },
  {
    id: 'alchemist_distillery_bench',
    tierLevel: 2,
    accent: 'growth.dk',
    specialtyToken: 'elixir_distillation',
    builtFlags: [
      'workshop:alchemist_distillery_bench',
      'workshop_built:alchemist_distillery_bench',
      'station:alchemist_distillery_bench',
      'built:alchemist_distillery_bench',
      'workshop:all',
      'forge2',
      'forge3',
      'forge4',
      'forge5',
      'town_tier_2',
      'town_tier_3',
      'town_tier_4',
      'distillery_built',
      'alchemist_unlocked',
    ],
  },
  {
    id: 'starweaver_loom_frame',
    tierLevel: 3,
    accent: 'cyan.dk',
    specialtyToken: 'astral_weaving',
    builtFlags: [
      'workshop:starweaver_loom_frame',
      'workshop_built:starweaver_loom_frame',
      'station:starweaver_loom_frame',
      'built:starweaver_loom_frame',
      'workshop:all',
      'forge3',
      'forge4',
      'forge5',
      'town_tier_3',
      'town_tier_4',
      'loom_built',
      'starweaver_unlocked',
    ],
  },
  {
    id: 'void_transmuter_caldera',
    tierLevel: 4,
    accent: 'violet.dk',
    specialtyToken: 'void_transmutation',
    minDim: 3,
    builtFlags: [
      'workshop:void_transmuter_caldera',
      'workshop_built:void_transmuter_caldera',
      'station:void_transmuter_caldera',
      'built:void_transmuter_caldera',
      'workshop:all',
      'forge4',
      'forge5',
      'town_tier_4',
      'caldera_built',
      'void_transmuter_unlocked',
      'dim:3',
    ],
  },
] as const;

const ARC_TETHER_SPECS: readonly ArcTetherSpec[] = [
  {
    id: 'solar_radiant_tether',
    element: 'solar',
    source: 'hero',
    maxRangeM: 18,
    accent: 'ember.dk',
    effectToken: 'radiant_link',
    severToken: 'pillar_break',
    masteredFlags: [
      'tether:solar_radiant_tether',
      'tether_mastered:solar_radiant_tether',
      'solar_radiant_tether',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
      'endgame_awakened',
      'tether:all',
    ],
  },
  {
    id: 'glacial_frost_chain',
    element: 'frost',
    source: 'boss',
    maxRangeM: 14,
    accent: 'cyan.dk',
    effectToken: 'rime_shackle',
    severToken: 'dash_out',
    masteredFlags: [
      'tether:glacial_frost_chain',
      'tether_mastered:glacial_frost_chain',
      'glacial_frost_chain',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
      'frost_peak_cleared',
      'tether:all',
    ],
  },
  {
    id: 'tempest_chain_lightning',
    element: 'storm',
    source: 'hero',
    maxRangeM: 20,
    accent: 'arm.dk',
    effectToken: 'arc_conduit',
    severToken: 'ground_ward',
    masteredFlags: [
      'tether:tempest_chain_lightning',
      'tether_mastered:tempest_chain_lightning',
      'tempest_chain_lightning',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
      'sky_citadel_cleared',
      'tether:all',
    ],
  },
  {
    id: 'nightlord_void_siphon',
    element: 'void',
    source: 'boss',
    maxRangeM: 22,
    accent: 'violet.dk',
    effectToken: 'eclipse_drain',
    severToken: 'break_line',
    masteredFlags: [
      'tether:nightlord_void_siphon',
      'tether_mastered:nightlord_void_siphon',
      'nightlord_void_siphon',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
      'tether:all',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const WORKSHOP_FLAG_PREFIXES = ['workshop:', 'workshop_built:', 'station:', 'built:'] as const;
const TETHER_FLAG_PREFIXES = ['tether:', 'tether_mastered:'] as const;
const TIER_PREFIX = 'T';
const METER_UNIT = 'm';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function normalizeToken(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/** Normalize canonical and alias workshop IDs into a `WorkshopId` (or `null`). */
export function normalizeWorkshopId(raw: string | null | undefined): WorkshopId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'runesmith_hearth_forge':
    case 'runesmith_hearth':
    case 'runesmith_forge':
    case 'hearth_forge':
    case 'hearth':
    case 'forge':
    case 'runesmith':
    case 'smith':
    case 'anvil':
      return 'runesmith_hearth_forge';
    case 'alchemist_distillery_bench':
    case 'alchemist_distillery':
    case 'alchemist_bench':
    case 'distillery_bench':
    case 'alchemist':
    case 'distillery':
    case 'alembic':
    case 'alchemy':
    case 'bench':
    case 'cauldron':
      return 'alchemist_distillery_bench';
    case 'starweaver_loom_frame':
    case 'starweaver_loom':
    case 'starweaver_frame':
    case 'loom_frame':
    case 'starweaver':
    case 'loom':
    case 'weaver':
    case 'frame':
    case 'tapestry':
      return 'starweaver_loom_frame';
    case 'void_transmuter_caldera':
    case 'void_transmuter':
    case 'void_caldera':
    case 'transmuter_caldera':
    case 'caldera':
    case 'transmuter':
    case 'void_crucible':
    case 'void':
      return 'void_transmuter_caldera';
    default:
      return null;
  }
}

/** Normalize canonical and alias workshop filter tokens into a `WorkshopFilter` (or `null`). */
export function normalizeWorkshopFilter(raw: string | null | undefined): WorkshopFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'built':
    case 'ready':
    case 'active':
    case 'complete':
    case 'completed':
    case 'constructed':
      return 'built';
    case 'blueprint':
    case 'blueprints':
    case 'plan':
    case 'planned':
    case 'unbuilt':
    case 'locked':
      return 'blueprint';
    default:
      return null;
  }
}

/** Normalize canonical and alias arc tether IDs into an `ArcTetherId` (or `null`). */
export function normalizeArcTetherId(raw: string | null | undefined): ArcTetherId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_radiant_tether':
    case 'solar_radiant':
    case 'solar_tether':
    case 'radiant_tether':
    case 'sun_tether':
    case 'solar':
    case 'radiant':
    case 'sun':
      return 'solar_radiant_tether';
    case 'glacial_frost_chain':
    case 'glacial_frost':
    case 'glacial_chain':
    case 'frost_chain':
    case 'frost_tether':
    case 'ice_chain':
    case 'glacial':
    case 'frost':
    case 'ice':
      return 'glacial_frost_chain';
    case 'tempest_chain_lightning':
    case 'tempest_chain':
    case 'tempest_lightning':
    case 'chain_lightning':
    case 'storm_chain':
    case 'storm_tether':
    case 'tempest':
    case 'storm':
    case 'lightning':
      return 'tempest_chain_lightning';
    case 'nightlord_void_siphon':
    case 'nightlord_void':
    case 'nightlord_siphon':
    case 'void_siphon':
    case 'void_tether':
    case 'siphon':
    case 'nightlord':
    case 'void':
      return 'nightlord_void_siphon';
    default:
      return null;
  }
}

/** Normalize canonical and alias tether element filter tokens into a `TetherElementFilter` (or `null`). */
export function normalizeTetherElementFilter(
  raw: string | null | undefined,
): TetherElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'lightning':
    case 'thunder':
      return 'storm';
    case 'void':
    case 'night':
    case 'nightlord':
    case 'eclipse':
      return 'void';
    default:
      return null;
  }
}

function collectBuiltWorkshops(
  builtIds: GuildWorkshopsInput['builtIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<WorkshopId> {
  const result = new Set<WorkshopId>();
  if (builtIds) {
    for (const raw of builtIds) {
      const id = normalizeWorkshopId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of WORKSHOP_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of WORKSHOP_IDS) result.add(id);
      } else {
        const id = normalizeWorkshopId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isWorkshopBuilt(
  spec: WorkshopSpec,
  currentDim: number,
  currentTownTier: number,
  flags: ReadonlySet<string>,
  explicitWorkshops: ReadonlySet<WorkshopId>,
): boolean {
  if (explicitWorkshops.has(spec.id)) return true;
  if (currentTownTier > 0 && currentTownTier >= spec.tierLevel) return true;
  if (spec.minDim !== undefined && currentDim >= spec.minDim) return true;
  for (const f of spec.builtFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredTethers(
  masteredIds: ArcTethersInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<ArcTetherId> {
  const result = new Set<ArcTetherId>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeArcTetherId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of TETHER_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of ARC_TETHER_IDS) result.add(id);
      } else {
        const id = normalizeArcTetherId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isTetherMastered(
  spec: ArcTetherSpec,
  flags: ReadonlySet<string>,
  explicitTethers: ReadonlySet<ArcTetherId>,
): boolean {
  if (explicitTethers.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_WORKSHOP_FILTER: WorkshopFilter = 'all';
const DEFAULT_SELECTED_WORKSHOP_ID: WorkshopId | null = null;
const DEFAULT_TETHER_FILTER: TetherElementFilter = 'all';
const DEFAULT_SELECTED_TETHER_ID: ArcTetherId | null = null;

let storeWorkshopFilter: WorkshopFilter = DEFAULT_WORKSHOP_FILTER;
let storeSelectedWorkshopId: WorkshopId | null = DEFAULT_SELECTED_WORKSHOP_ID;
let storeTetherFilter: TetherElementFilter = DEFAULT_TETHER_FILTER;
let storeSelectedTetherId: ArcTetherId | null = DEFAULT_SELECTED_TETHER_ID;
let workshopsTethersRev = 0;

/** Snapshot of the current module-level Guild Workshops & Arc Tethers store state. */
export function getWorkshopsTethersState(): WorkshopsTethersStoreState {
  return {
    workshopFilter: storeWorkshopFilter,
    selectedWorkshopId: storeSelectedWorkshopId,
    tetherFilter: storeTetherFilter,
    selectedTetherId: storeSelectedTetherId,
  };
}

/** Update the active workshop built/blueprint filter in the module store. */
export function setWorkshopFilter(f: WorkshopFilter): void {
  const normalized = normalizeWorkshopFilter(f);
  if (!normalized || storeWorkshopFilter === normalized) return;
  storeWorkshopFilter = normalized;
  workshopsTethersRev++;
}

/** Select a workshop in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectWorkshop(id: WorkshopId | null): void {
  if (id === null) {
    if (storeSelectedWorkshopId === null) return;
    storeSelectedWorkshopId = null;
    workshopsTethersRev++;
    return;
  }
  const normalized = normalizeWorkshopId(id);
  if (!normalized) return;
  storeSelectedWorkshopId = storeSelectedWorkshopId === normalized ? null : normalized;
  workshopsTethersRev++;
}

/** Update the active arc tether element filter in the module store. */
export function setTetherElementFilter(el: TetherElementFilter): void {
  const normalized = normalizeTetherElementFilter(el);
  if (!normalized || storeTetherFilter === normalized) return;
  storeTetherFilter = normalized;
  workshopsTethersRev++;
}

/** Select an arc tether in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectArcTether(id: ArcTetherId | null): void {
  if (id === null) {
    if (storeSelectedTetherId === null) return;
    storeSelectedTetherId = null;
    workshopsTethersRev++;
    return;
  }
  const normalized = normalizeArcTetherId(id);
  if (!normalized) return;
  storeSelectedTetherId = storeSelectedTetherId === normalized ? null : normalized;
  workshopsTethersRev++;
}

/** Reset the Guild Workshops & Arc Tethers module store back to initial defaults. */
export function resetWorkshopsTethersState(): void {
  const changed =
    storeWorkshopFilter !== DEFAULT_WORKSHOP_FILTER ||
    storeSelectedWorkshopId !== DEFAULT_SELECTED_WORKSHOP_ID ||
    storeTetherFilter !== DEFAULT_TETHER_FILTER ||
    storeSelectedTetherId !== DEFAULT_SELECTED_TETHER_ID;
  storeWorkshopFilter = DEFAULT_WORKSHOP_FILTER;
  storeSelectedWorkshopId = DEFAULT_SELECTED_WORKSHOP_ID;
  storeTetherFilter = DEFAULT_TETHER_FILTER;
  storeSelectedTetherId = DEFAULT_SELECTED_TETHER_ID;
  if (changed) workshopsTethersRev++;
}

/** Monotonic revision counter bumped whenever workshop filter, workshop selection, tether filter, or tether selection changes. */
export function getWorkshopsTethersRev(): number {
  return workshopsTethersRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-station Guild Workshops Atlas view-model. */
export function guildWorkshopsModel(input: GuildWorkshopsInput = {}): GuildWorkshopsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const currentDim = typeof input.dim === 'number' && Number.isFinite(input.dim) ? input.dim : 0;
  const currentTownTier =
    typeof input.townTier === 'number' && Number.isFinite(input.townTier) ? input.townTier : 0;
  const activeFilter: WorkshopFilter =
    input.filter !== undefined
      ? (normalizeWorkshopFilter(input.filter) ?? DEFAULT_WORKSHOP_FILTER)
      : storeWorkshopFilter;
  const filter = activeFilter;
  const selectedWorkshopId: WorkshopId | null =
    input.selectedWorkshopId !== undefined
      ? normalizeWorkshopId(input.selectedWorkshopId)
      : storeSelectedWorkshopId;

  const explicitWorkshops = collectBuiltWorkshops(input.builtIds, flags);

  const builtWord = textOr('ui.books:at_ws_built', capWord('built'));
  const planWord = textOr('ui.books:at_ws_plan', capWord('blueprint'));
  const selectedWord = textOr('ui.books:at_ws_sel', capWord('selected'));
  const pickWord = textOr('ui.books:at_ws_pick', capWord('inspect'));

  let builtCount = 0;

  const all: readonly WorkshopEntryModel[] = WORKSHOP_SPECS.map((spec) => {
    const built = isWorkshopBuilt(spec, currentDim, currentTownTier, flags, explicitWorkshops);
    if (built) builtCount++;
    const selected = spec.id === selectedWorkshopId;

    return {
      id: spec.id,
      name: textOr('ui.books:at_ws_n.' + spec.id, titleWords(spec.id)),
      tierLevel: spec.tierLevel,
      tierLabel: textOr('ui.books:at_ws_tier', `${TIER_PREFIX}${spec.tierLevel}`, {
        t: spec.tierLevel,
      }),
      specialty: textOr('ui.books:at_ws_s.' + spec.id, titleWords(spec.specialtyToken)),
      built,
      statusLabel: built ? builtWord : planWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly WorkshopEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'built'
        ? all.filter((entry) => entry.built)
        : all.filter((entry) => !entry.built);

  const totalCount = WORKSHOP_SPECS.length;
  const rawTally = `${builtCount}/${totalCount}`;
  const shortTally = textOr('ui.books:at_ws_short', rawTally, { n: builtCount });
  const tallyText = textOr('ui.books:at_ws_tally', rawTally, { n: builtCount });

  const onFilter =
    input.onFilter ??
    ((f: WorkshopFilter) => {
      setWorkshopFilter(f);
    });

  const onSelectWorkshop =
    input.onSelectWorkshop ??
    ((id: WorkshopId) => {
      selectWorkshop(id);
    });

  return {
    filter,
    all,
    entries,
    builtCount,
    totalCount,
    shortTally,
    tallyText,
    selectedWorkshopId,
    onFilter,
    onSelectWorkshop,
  };
}

/** Build the pure 4-tether Arc Tethers Codex view-model. */
export function arcTethersModel(input: ArcTethersInput = {}): ArcTethersModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: TetherElementFilter =
    input.elementFilter !== undefined
      ? (normalizeTetherElementFilter(input.elementFilter) ?? DEFAULT_TETHER_FILTER)
      : storeTetherFilter;
  const selectedTetherId: ArcTetherId | null =
    input.selectedTetherId !== undefined
      ? normalizeArcTetherId(input.selectedTetherId)
      : storeSelectedTetherId;

  const explicitTethers = collectMasteredTethers(input.masteredIds, flags);

  const heroWord = textOr('ui.books:at_src_hero', capWord('hero'));
  const bossWord = textOr('ui.books:at_src_boss', capWord('boss'));

  let masteredCount = 0;

  const all: readonly ArcTetherEntryModel[] = ARC_TETHER_SPECS.map((spec) => {
    const mastered = isTetherMastered(spec, flags, explicitTethers);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedTetherId;

    return {
      id: spec.id,
      element: spec.element,
      source: spec.source,
      sourceLabel: spec.source === 'hero' ? heroWord : bossWord,
      name: textOr('ui.books:at_th_n.' + spec.id, titleWords(spec.id)),
      effectSummary: textOr('ui.books:at_th_e.' + spec.id, titleWords(spec.effectToken)),
      severRule: textOr('ui.books:at_th_c.' + spec.id, titleWords(spec.severToken)),
      maxRangeM: spec.maxRangeM,
      rangeText: textOr('ui.books:at_th_range', `${spec.maxRangeM}${METER_UNIT}`, {
        m: spec.maxRangeM,
      }),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly ArcTetherEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = ARC_TETHER_SPECS.length;
  const tallyText = textOr('ui.books:at_th_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: TetherElementFilter) => {
      setTetherElementFilter(el);
    });

  const onSelectTether =
    input.onSelectTether ??
    ((id: ArcTetherId) => {
      selectArcTether(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedTetherId,
    onElementFilter,
    onSelectTether,
  };
}
