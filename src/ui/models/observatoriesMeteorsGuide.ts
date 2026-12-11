// Pure view-models and reactive module store for the Astral Observatories (4 sculpted
// mountaintop observatories with aligned/dormant progress, peak labels, scan radii, filter tabs,
// and inspection focus) and the Meteor Bombardments Grimoire (4 elemental meteor barrages with
// element filters, crater radii, sky tags, impact/counter cues, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const ASTRAL_OBSERVATORY_IDS = [
  'solar_heliostat_dome',
  'glacial_star_sextant',
  'tempest_barometer_spire',
  'nightlord_eclipse_orrery',
] as const;
export type AstralObservatoryKind = (typeof ASTRAL_OBSERVATORY_IDS)[number];
export type AstralObservatoryId = AstralObservatoryKind;

export const OBSERVATORY_FILTERS = ['all', 'aligned', 'dormant'] as const;
export type ObservatoryFilter = (typeof OBSERVATORY_FILTERS)[number];

export const METEOR_BARRAGE_IDS = [
  'solar_crucible_meteor',
  'glacial_comet_hail',
  'tempest_thunderbolt_lance',
  'nightlord_eclipse_star',
] as const;
export type MeteorBarrageKind = (typeof METEOR_BARRAGE_IDS)[number];
export type MeteorBarrageId = MeteorBarrageKind;

export const METEOR_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type MeteorElementFilter = (typeof METEOR_ELEMENT_FILTERS)[number];

export type MeteorElement = 'solar' | 'frost' | 'storm' | 'void';

export interface AstralObservatoryEntryModel {
  readonly id: AstralObservatoryKind;
  readonly name: string;
  readonly peakLabel: string;
  readonly scanRadiusM: number;
  readonly scanText: string;
  readonly arraySummary: string;
  readonly aligned: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface AstralObservatoriesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly alignedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: ObservatoryFilter;
  readonly selectedObservatoryId?: AstralObservatoryKind | null;
  readonly onFilter?: (f: ObservatoryFilter) => void;
  readonly onSelectObservatory?: (id: AstralObservatoryKind) => void;
}

export interface AstralObservatoriesModel {
  readonly filter
    : ObservatoryFilter;
  readonly all: readonly AstralObservatoryEntryModel[];
  readonly entries: readonly AstralObservatoryEntryModel[];
  readonly alignedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedObservatoryId: AstralObservatoryKind | null;
  readonly onFilter: (f: ObservatoryFilter) => void;
  readonly onSelectObservatory: (id: AstralObservatoryKind) => void;
}

export interface MeteorBarrageEntryModel {
  readonly id: MeteorBarrageKind;
  readonly element: MeteorElement;
  readonly name: string;
  readonly craterRadiusM: number;
  readonly craterText: string;
  readonly skyTag: string;
  readonly impactSummary: string;
  readonly counterCue: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface MeteorBarragesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: MeteorElementFilter;
  readonly selectedMeteorId?: MeteorBarrageKind | null;
  readonly onElementFilter?: (el: MeteorElementFilter) => void;
  readonly onSelectMeteor?: (id: MeteorBarrageKind) => void;
}

export interface MeteorBarragesModel {
  readonly elementFilter: MeteorElementFilter;
  readonly all: readonly MeteorBarrageEntryModel[];
  readonly entries: readonly MeteorBarrageEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedMeteorId: MeteorBarrageKind | null;
  readonly onElementFilter: (el: MeteorElementFilter) => void;
  readonly onSelectMeteor: (id: MeteorBarrageKind) => void;
}

export interface ObservatoriesMeteorsStoreState {
  readonly observatoryFilter: ObservatoryFilter;
  readonly selectedObservatoryId: AstralObservatoryKind | null;
  readonly meteorFilter: MeteorElementFilter;
  readonly selectedMeteorId: MeteorBarrageKind | null;
}

interface AstralObservatorySpec {
  readonly id: AstralObservatoryKind;
  readonly scanRadiusM: number;
  readonly accent: Colour;
  readonly peakToken: string;
  readonly arrayToken: string;
  readonly alignedFlags: readonly string[];
}

interface MeteorBarrageSpec {
  readonly id: MeteorBarrageKind;
  readonly element: MeteorElement;
  readonly craterRadiusM: number;
  readonly accent: Colour;
  readonly skyToken: string;
  readonly impactToken: string;
  readonly counterToken: string;
  readonly masteredFlags: readonly string[];
}

const ASTRAL_OBSERVATORY_SPECS: readonly AstralObservatorySpec[] = [
  {
    id: 'solar_heliostat_dome',
    scanRadiusM: 36,
    accent: 'ember.dk',
    peakToken: 'suncrest_ridge',
    arrayToken: 'heliostat_mirrors',
    alignedFlags: [
      'observatory:solar_heliostat_dome',
      'dome:solar_heliostat_dome',
      'observatory_aligned:solar_heliostat_dome',
      'solar_heliostat_dome',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_star_sextant',
    scanRadiusM: 30,
    accent: 'cyan.dk',
    peakToken: 'frostveil_summit',
    arrayToken: 'crystal_sextant',
    alignedFlags: [
      'observatory:glacial_star_sextant',
      'dome:glacial_star_sextant',
      'observatory_aligned:glacial_star_sextant',
      'glacial_star_sextant',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_barometer_spire',
    scanRadiusM: 38,
    accent: 'arm.dk',
    peakToken: 'squall_pinnacle',
    arrayToken: 'aether_barometer',
    alignedFlags: [
      'observatory:tempest_barometer_spire',
      'dome:tempest_barometer_spire',
      'observatory_aligned:tempest_barometer_spire',
      'tempest_barometer_spire',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_orrery',
    scanRadiusM: 32,
    accent: 'violet.dk',
    peakToken: 'umbral_crag',
    arrayToken: 'eclipse_orrery',
    alignedFlags: [
      'observatory:nightlord_eclipse_orrery',
      'dome:nightlord_eclipse_orrery',
      'observatory_aligned:nightlord_eclipse_orrery',
      'nightlord_eclipse_orrery',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const METEOR_BARRAGE_SPECS: readonly MeteorBarrageSpec[] = [
  {
    id: 'solar_crucible_meteor',
    element: 'solar',
    craterRadiusM: 9,
    accent: 'ember.dk',
    skyToken: 'zenith_flare',
    impactToken: 'molten_shockwave',
    counterToken: 'sidestep_flare',
    masteredFlags: [
      'meteor:solar_crucible_meteor',
      'barrage:solar_crucible_meteor',
      'meteor_mastered:solar_crucible_meteor',
      'solar_crucible_meteor',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_comet_hail',
    element: 'frost',
    craterRadiusM: 8,
    accent: 'cyan.dk',
    skyToken: 'boreal_streaks',
    impactToken: 'shatter_glaze',
    counterToken: 'dash_perimeter',
    masteredFlags: [
      'meteor:glacial_comet_hail',
      'barrage:glacial_comet_hail',
      'meteor_mastered:glacial_comet_hail',
      'glacial_comet_hail',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_thunderbolt_lance',
    element: 'storm',
    craterRadiusM: 10,
    accent: 'arm.dk',
    skyToken: 'anvil_cloud',
    impactToken: 'arc_discharge',
    counterToken: 'guard_parry',
    masteredFlags: [
      'meteor:tempest_thunderbolt_lance',
      'barrage:tempest_thunderbolt_lance',
      'meteor_mastered:tempest_thunderbolt_lance',
      'tempest_thunderbolt_lance',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_star',
    element: 'void',
    craterRadiusM: 11,
    accent: 'violet.dk',
    skyToken: 'abyssal_corona',
    impactToken: 'gravity_collapse',
    counterToken: 'blink_clear',
    masteredFlags: [
      'meteor:nightlord_eclipse_star',
      'barrage:nightlord_eclipse_star',
      'meteor_mastered:nightlord_eclipse_star',
      'nightlord_eclipse_star',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const ASTRAL_OBSERVATORY_FLAG_PREFIXES = ['observatory:', 'dome:', 'observatory_aligned:'] as const;
const METEOR_BARRAGE_FLAG_PREFIXES = ['meteor:', 'barrage:', 'meteor_mastered:'] as const;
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

/** Normalize canonical and alias astral observatory IDs into an `AstralObservatoryKind` (or `null`). */
export function normalizeAstralObservatoryId(
  raw: string | null | undefined,
): AstralObservatoryKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_heliostat_dome':
    case 'solar_heliostat':
    case 'solar_dome':
    case 'heliostat_dome':
    case 'solar_observatory':
    case 'sun_dome':
    case 'solar':
    case 'heliostat':
    case 'dome':
    case 'sun':
    case 'dawn':
    case 'luminarch':
      return 'solar_heliostat_dome';
    case 'glacial_star_sextant':
    case 'glacial_star':
    case 'glacial_sextant':
    case 'star_sextant':
    case 'frost_sextant':
    case 'glacial_observatory':
    case 'glacial':
    case 'sextant':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_star_sextant';
    case 'tempest_barometer_spire':
    case 'tempest_barometer':
    case 'tempest_spire':
    case 'barometer_spire':
    case 'storm_spire':
    case 'tempest_observatory':
    case 'tempest':
    case 'barometer':
    case 'spire':
    case 'storm':
    case 'gale':
    case 'lightning':
      return 'tempest_barometer_spire';
    case 'nightlord_eclipse_orrery':
    case 'nightlord_eclipse':
    case 'nightlord_orrery':
    case 'eclipse_orrery':
    case 'void_orrery':
    case 'nightlord_observatory':
    case 'nightlord':
    case 'eclipse':
    case 'orrery':
    case 'void':
    case 'kalanasa':
      return 'nightlord_eclipse_orrery';
    default:
      return null;
  }
}

/** Normalize canonical and alias observatory filter tokens into an `ObservatoryFilter` (or `null`). */
export function normalizeObservatoryFilter(
  raw: string | null | undefined,
): ObservatoryFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'aligned':
    case 'active':
    case 'ready':
    case 'online':
    case 'calibrated':
    case 'open':
      return 'aligned';
    case 'dormant':
    case 'idle':
    case 'sealed':
    case 'inactive':
    case 'offline':
    case 'unaligned':
    case 'pending':
      return 'dormant';
    default:
      return null;
  }
}

/** Normalize canonical and alias meteor barrage IDs into a `MeteorBarrageKind` (or `null`). */
export function normalizeMeteorBarrageId(
  raw: string | null | undefined,
): MeteorBarrageKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_crucible_meteor':
    case 'solar_crucible':
    case 'solar_meteor':
    case 'crucible_meteor':
    case 'solar_barrage':
    case 'solar':
    case 'crucible':
    case 'meteor':
    case 'sun':
    case 'dawn':
    case 'luminarch':
      return 'solar_crucible_meteor';
    case 'glacial_comet_hail':
    case 'glacial_comet':
    case 'glacial_hail':
    case 'comet_hail':
    case 'frost_comet':
    case 'frost_hail':
    case 'frost_barrage':
    case 'frost':
    case 'glacial':
    case 'comet':
    case 'hail':
    case 'ice':
    case 'glacies':
      return 'glacial_comet_hail';
    case 'tempest_thunderbolt_lance':
    case 'tempest_thunderbolt':
    case 'tempest_lance':
    case 'thunderbolt_lance':
    case 'storm_lance':
    case 'storm_barrage':
    case 'storm':
    case 'tempest':
    case 'thunderbolt':
    case 'lance':
    case 'lightning':
    case 'thunder':
      return 'tempest_thunderbolt_lance';
    case 'nightlord_eclipse_star':
    case 'nightlord_eclipse':
    case 'nightlord_star':
    case 'eclipse_star':
    case 'void_star':
    case 'void_barrage':
    case 'void':
    case 'nightlord':
    case 'eclipse':
    case 'star':
    case 'kalanasa':
      return 'nightlord_eclipse_star';
    default:
      return null;
  }
}

/** Normalize canonical and alias meteor element filter tokens into a `MeteorElementFilter` (or `null`). */
export function normalizeMeteorElementFilter(
  raw: string | null | undefined,
): MeteorElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'dawn':
    case 'radiant':
    case 'crucible':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'comet':
    case 'hail':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'lightning':
    case 'thunder':
    case 'thunderbolt':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
    case 'star':
      return 'void';
    default:
      return null;
  }
}

function collectAlignedObservatories(
  alignedIds: AstralObservatoriesInput['alignedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<AstralObservatoryKind> {
  const result = new Set<AstralObservatoryKind>();
  if (alignedIds) {
    for (const raw of alignedIds) {
      const id = normalizeAstralObservatoryId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of ASTRAL_OBSERVATORY_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of ASTRAL_OBSERVATORY_IDS) result.add(id);
      } else {
        const id = normalizeAstralObservatoryId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isAstralObservatoryAligned(
  spec: AstralObservatorySpec,
  flags: ReadonlySet<string>,
  explicitObservatories: ReadonlySet<AstralObservatoryKind>,
): boolean {
  if (explicitObservatories.has(spec.id)) return true;
  for (const f of spec.alignedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredMeteors(
  masteredIds: MeteorBarragesInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<MeteorBarrageKind> {
  const result = new Set<MeteorBarrageKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeMeteorBarrageId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of METEOR_BARRAGE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of METEOR_BARRAGE_IDS) result.add(id);
      } else {
        const id = normalizeMeteorBarrageId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isMeteorBarrageMastered(
  spec: MeteorBarrageSpec,
  flags: ReadonlySet<string>,
  explicitMeteors: ReadonlySet<MeteorBarrageKind>,
): boolean {
  if (explicitMeteors.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_OBSERVATORY_FILTER: ObservatoryFilter = 'all';
const DEFAULT_SELECTED_OBSERVATORY_ID: AstralObservatoryKind | null = null;
const DEFAULT_METEOR_FILTER: MeteorElementFilter = 'all';
const DEFAULT_SELECTED_METEOR_ID: MeteorBarrageKind | null = null;

let storeObservatoryFilter: ObservatoryFilter = DEFAULT_OBSERVATORY_FILTER;
let storeSelectedObservatoryId: AstralObservatoryKind | null = DEFAULT_SELECTED_OBSERVATORY_ID;
let storeMeteorFilter: MeteorElementFilter = DEFAULT_METEOR_FILTER;
let storeSelectedMeteorId: MeteorBarrageKind | null = DEFAULT_SELECTED_METEOR_ID;
let observatoriesMeteorsRev = 0;

/** Snapshot of the current module-level Astral Observatories & Meteor Bombardments store state. */
export function getObservatoriesMeteorsState(): ObservatoriesMeteorsStoreState {
  return {
    observatoryFilter: storeObservatoryFilter,
    selectedObservatoryId: storeSelectedObservatoryId,
    meteorFilter: storeMeteorFilter,
    selectedMeteorId: storeSelectedMeteorId,
  };
}

/** Update the active astral observatory aligned/dormant filter in the module store. */
export function setObservatoryFilter(f: ObservatoryFilter): void {
  const normalized = normalizeObservatoryFilter(f);
  if (!normalized || storeObservatoryFilter === normalized) return;
  storeObservatoryFilter = normalized;
  observatoriesMeteorsRev++;
}

/** Select an astral observatory in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectAstralObservatory(id: AstralObservatoryKind | null): void {
  if (id === null) {
    if (storeSelectedObservatoryId === null) return;
    storeSelectedObservatoryId = null;
    observatoriesMeteorsRev++;
    return;
  }
  const normalized = normalizeAstralObservatoryId(id);
  if (!normalized) return;
  storeSelectedObservatoryId = storeSelectedObservatoryId === normalized ? null : normalized;
  observatoriesMeteorsRev++;
}

/** Update the active meteor barrage element filter in the module store. */
export function setMeteorElementFilter(el: MeteorElementFilter): void {
  const normalized = normalizeMeteorElementFilter(el);
  if (!normalized || storeMeteorFilter === normalized) return;
  storeMeteorFilter = normalized;
  observatoriesMeteorsRev++;
}

/** Select a meteor barrage in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectMeteorBarrage(id: MeteorBarrageKind | null): void {
  if (id === null) {
    if (storeSelectedMeteorId === null) return;
    storeSelectedMeteorId = null;
    observatoriesMeteorsRev++;
    return;
  }
  const normalized = normalizeMeteorBarrageId(id);
  if (!normalized) return;
  storeSelectedMeteorId = storeSelectedMeteorId === normalized ? null : normalized;
  observatoriesMeteorsRev++;
}

/** Reset the Astral Observatories & Meteor Bombardments module store back to initial defaults. */
export function resetObservatoriesMeteorsState(): void {
  const changed =
    storeObservatoryFilter !== DEFAULT_OBSERVATORY_FILTER ||
    storeSelectedObservatoryId !== DEFAULT_SELECTED_OBSERVATORY_ID ||
    storeMeteorFilter !== DEFAULT_METEOR_FILTER ||
    storeSelectedMeteorId !== DEFAULT_SELECTED_METEOR_ID;
  storeObservatoryFilter = DEFAULT_OBSERVATORY_FILTER;
  storeSelectedObservatoryId = DEFAULT_SELECTED_OBSERVATORY_ID;
  storeMeteorFilter = DEFAULT_METEOR_FILTER;
  storeSelectedMeteorId = DEFAULT_SELECTED_METEOR_ID;
  if (changed) observatoriesMeteorsRev++;
}

/** Monotonic revision counter bumped whenever observatory filter, observatory selection, meteor filter, or meteor selection changes. */
export function getObservatoriesMeteorsRev(): number {
  return observatoriesMeteorsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-dome Astral Observatories view-model. */
export function astralObservatoriesModel(
  input: AstralObservatoriesInput = {},
): AstralObservatoriesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: ObservatoryFilter =
    input.filter !== undefined
      ? (normalizeObservatoryFilter(input.filter) ?? DEFAULT_OBSERVATORY_FILTER)
      : storeObservatoryFilter;
  const filter = activeFilter;
  const selectedObservatoryId: AstralObservatoryKind | null =
    input.selectedObservatoryId !== undefined
      ? normalizeAstralObservatoryId(input.selectedObservatoryId)
      : storeSelectedObservatoryId;

  const explicitObservatories = collectAlignedObservatories(input.alignedIds, flags);

  const alignedWord = textOr('ui.books:fm_ob_aligned', capWord('aligned'));
  const dormantWord = textOr('ui.books:fm_ob_dormant', capWord('dormant'));
  const selectedWord = textOr('ui.books:fm_ob_sel', capWord('selected'));
  const pickWord = textOr('ui.books:fm_ob_pick', capWord('inspect'));

  let alignedCount = 0;

  const all: readonly AstralObservatoryEntryModel[] = ASTRAL_OBSERVATORY_SPECS.map((spec) => {
    const aligned = isAstralObservatoryAligned(spec, flags, explicitObservatories);
    if (aligned) alignedCount++;
    const selected = spec.id === selectedObservatoryId;

    return {
      id: spec.id,
      name: textOr('ui.books:fm_ob_n.' + spec.id, titleWords(spec.id)),
      peakLabel: textOr('ui.books:fm_ob_p.' + spec.id, titleWords(spec.peakToken)),
      scanRadiusM: spec.scanRadiusM,
      scanText: textOr('ui.books:fm_ob_scan', `${spec.scanRadiusM}${METER_UNIT}`, {
        m: spec.scanRadiusM,
      }),
      arraySummary: textOr('ui.books:fm_ob_a.' + spec.id, titleWords(spec.arrayToken)),
      aligned,
      statusLabel: aligned ? alignedWord : dormantWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly AstralObservatoryEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'aligned'
        ? all.filter((entry) => entry.aligned)
        : all.filter((entry) => !entry.aligned);

  const totalCount = ASTRAL_OBSERVATORY_SPECS.length;
  const rawTally = `${alignedCount}/${totalCount}`;
  const shortTally = textOr('ui.books:fm_ob_short', rawTally, { n: alignedCount });
  const tallyText = textOr('ui.books:fm_ob_tally', rawTally, { n: alignedCount });

  const onFilter =
    input.onFilter ??
    ((f: ObservatoryFilter) => {
      setObservatoryFilter(f);
    });

  const onSelectObservatory =
    input.onSelectObservatory ??
    ((id: AstralObservatoryKind) => {
      selectAstralObservatory(id);
    });

  return {
    filter,
    all,
    entries,
    alignedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedObservatoryId,
    onFilter,
    onSelectObservatory,
  };
}

/** Build the pure 4-barrage Meteor Bombardments Grimoire view-model. */
export function meteorBarragesModel(input: MeteorBarragesInput = {}): MeteorBarragesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: MeteorElementFilter =
    input.elementFilter !== undefined
      ? (normalizeMeteorElementFilter(input.elementFilter) ?? DEFAULT_METEOR_FILTER)
      : storeMeteorFilter;
  const selectedMeteorId: MeteorBarrageKind | null =
    input.selectedMeteorId !== undefined
      ? normalizeMeteorBarrageId(input.selectedMeteorId)
      : storeSelectedMeteorId;

  const explicitMeteors = collectMasteredMeteors(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly MeteorBarrageEntryModel[] = METEOR_BARRAGE_SPECS.map((spec) => {
    const mastered = isMeteorBarrageMastered(spec, flags, explicitMeteors);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedMeteorId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:fm_mt_n.' + spec.id, titleWords(spec.id)),
      craterRadiusM: spec.craterRadiusM,
      craterText: textOr('ui.books:fm_mt_rad', `${spec.craterRadiusM}${METER_UNIT}`, {
        m: spec.craterRadiusM,
      }),
      skyTag: textOr('ui.books:fm_mt_t.' + spec.id, titleWords(spec.skyToken)),
      impactSummary: textOr('ui.books:fm_mt_i.' + spec.id, titleWords(spec.impactToken)),
      counterCue: textOr('ui.books:fm_mt_c.' + spec.id, titleWords(spec.counterToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly MeteorBarrageEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = METEOR_BARRAGE_SPECS.length;
  const tallyText = textOr('ui.books:fm_mt_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: MeteorElementFilter) => {
      setMeteorElementFilter(el);
    });

  const onSelectMeteor =
    input.onSelectMeteor ??
    ((id: MeteorBarrageKind) => {
      selectMeteorBarrage(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedMeteorId,
    onElementFilter,
    onSelectMeteor,
  };
}
