// Pure view-models and reactive module store for the Citadel Sanctuaries (4 sculpted citadel
// sanctuary seats with active/sealed progress, hall labels, aura radii, filter tabs, and inspection
// focus) and the Celestial Limit-Breaks Grimoire (4 elemental zenith avatars with element filters,
// blast radii, charge thresholds, strike summaries, cue summaries, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const CITADEL_RELIC_IDS = [
  'sunforged_sovereign_throne',
  'glacial_astrolabe_lectern',
  'tempest_spire_belltower',
  'nightlord_eclipse_cenotaph',
] as const;
export type CitadelRelicKind = (typeof CITADEL_RELIC_IDS)[number];
export type CitadelRelicId = CitadelRelicKind;

export const CITADEL_RELIC_FILTERS = ['all', 'active', 'sealed'] as const;
export type CitadelRelicFilter = (typeof CITADEL_RELIC_FILTERS)[number];

export const CELESTIAL_SUMMON_IDS = [
  'solar_phoenix_avatar',
  'glacial_leviathan_coil',
  'tempest_wyrm_spiral',
  'nightlord_astral_hand',
] as const;
export type CelestialSummonKind = (typeof CELESTIAL_SUMMON_IDS)[number];
export type CelestialSummonId = CelestialSummonKind;

export const SUMMON_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SummonElementFilter = (typeof SUMMON_ELEMENT_FILTERS)[number];

export type SummonElement = 'solar' | 'frost' | 'storm' | 'void';

export interface CitadelRelicEntryModel {
  readonly id: CitadelRelicKind;
  readonly name: string;
  readonly hallLabel: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly auraSummary: string;
  readonly active: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CitadelRelicsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly activeIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: CitadelRelicFilter;
  readonly selectedRelicId?: CitadelRelicKind | null;
  readonly onFilter?: (f: CitadelRelicFilter) => void;
  readonly onSelectRelic?: (id: CitadelRelicKind) => void;
}

export interface CitadelRelicsModel {
  readonly filter
    : CitadelRelicFilter;
  readonly all: readonly CitadelRelicEntryModel[];
  readonly entries: readonly CitadelRelicEntryModel[];
  readonly activeCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedRelicId: CitadelRelicKind | null;
  readonly onFilter: (f: CitadelRelicFilter) => void;
  readonly onSelectRelic: (id: CitadelRelicKind) => void;
}

export interface CelestialSummonEntryModel {
  readonly id: CelestialSummonKind;
  readonly element: SummonElement;
  readonly name: string;
  readonly blastRadiusM: number;
  readonly blastText: string;
  readonly chargePct: number;
  readonly chargeText: string;
  readonly strikeSummary: string;
  readonly cueSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface CelestialSummonsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: SummonElementFilter;
  readonly selectedSummonId?: CelestialSummonKind | null;
  readonly onElementFilter?: (el: SummonElementFilter) => void;
  readonly onSelectSummon?: (id: CelestialSummonKind) => void;
}

export interface CelestialSummonsModel {
  readonly elementFilter: SummonElementFilter;
  readonly all: readonly CelestialSummonEntryModel[];
  readonly entries: readonly CelestialSummonEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedSummonId: CelestialSummonKind | null;
  readonly onElementFilter: (el: SummonElementFilter) => void;
  readonly onSelectSummon: (id: CelestialSummonKind) => void;
}

export interface CitadelSummonsStoreState {
  readonly relicFilter: CitadelRelicFilter;
  readonly selectedRelicId: CitadelRelicKind | null;
  readonly summonFilter: SummonElementFilter;
  readonly selectedSummonId: CelestialSummonKind | null;
}

interface CitadelRelicSpec {
  readonly id: CitadelRelicKind;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly hallToken: string;
  readonly auraToken: string;
  readonly activeFlags: readonly string[];
}

interface CelestialSummonSpec {
  readonly id: CelestialSummonKind;
  readonly element: SummonElement;
  readonly blastRadiusM: number;
  readonly chargePct: number;
  readonly accent: Colour;
  readonly strikeToken: string;
  readonly cueToken: string;
  readonly masteredFlags: readonly string[];
}

const CITADEL_RELIC_SPECS: readonly CitadelRelicSpec[] = [
  {
    id: 'sunforged_sovereign_throne',
    radiusM: 28,
    accent: 'ember.dk',
    hallToken: 'solar_dais',
    auraToken: 'radiant_crown',
    activeFlags: [
      'citadel:sunforged_sovereign_throne',
      'sanctuary:sunforged_sovereign_throne',
      'citadel_active:sunforged_sovereign_throne',
      'sunforged_sovereign_throne',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_astrolabe_lectern',
    radiusM: 24,
    accent: 'cyan.dk',
    hallToken: 'frost_observatory',
    auraToken: 'rime_ward',
    activeFlags: [
      'citadel:glacial_astrolabe_lectern',
      'sanctuary:glacial_astrolabe_lectern',
      'citadel_active:glacial_astrolabe_lectern',
      'glacial_astrolabe_lectern',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_spire_belltower',
    radiusM: 32,
    accent: 'arm.dk',
    hallToken: 'storm_belfry',
    auraToken: 'gale_chime',
    activeFlags: [
      'citadel:tempest_spire_belltower',
      'sanctuary:tempest_spire_belltower',
      'citadel_active:tempest_spire_belltower',
      'tempest_spire_belltower',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_cenotaph',
    radiusM: 26,
    accent: 'violet.dk',
    hallToken: 'eclipse_nave',
    auraToken: 'umbral_vigil',
    activeFlags: [
      'citadel:nightlord_eclipse_cenotaph',
      'sanctuary:nightlord_eclipse_cenotaph',
      'citadel_active:nightlord_eclipse_cenotaph',
      'nightlord_eclipse_cenotaph',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const CELESTIAL_SUMMON_SPECS: readonly CelestialSummonSpec[] = [
  {
    id: 'solar_phoenix_avatar',
    element: 'solar',
    blastRadiusM: 14,
    chargePct: 100,
    accent: 'ember.dk',
    strikeToken: 'solar_dive',
    cueToken: 'plume_flare',
    masteredFlags: [
      'zenith:solar_phoenix_avatar',
      'avatar:solar_phoenix_avatar',
      'zenith_mastered:solar_phoenix_avatar',
      'solar_phoenix_avatar',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_leviathan_coil',
    element: 'frost',
    blastRadiusM: 12,
    chargePct: 100,
    accent: 'cyan.dk',
    strikeToken: 'frost_surge',
    cueToken: 'rime_crest',
    masteredFlags: [
      'zenith:glacial_leviathan_coil',
      'avatar:glacial_leviathan_coil',
      'zenith_mastered:glacial_leviathan_coil',
      'glacial_leviathan_coil',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_wyrm_spiral',
    element: 'storm',
    blastRadiusM: 15,
    chargePct: 100,
    accent: 'arm.dk',
    strikeToken: 'storm_vortex',
    cueToken: 'arc_coil',
    masteredFlags: [
      'zenith:tempest_wyrm_spiral',
      'avatar:tempest_wyrm_spiral',
      'zenith_mastered:tempest_wyrm_spiral',
      'tempest_wyrm_spiral',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_astral_hand',
    element: 'void',
    blastRadiusM: 16,
    chargePct: 100,
    accent: 'violet.dk',
    strikeToken: 'void_grasp',
    cueToken: 'eclipse_sigil',
    masteredFlags: [
      'zenith:nightlord_astral_hand',
      'avatar:nightlord_astral_hand',
      'zenith_mastered:nightlord_astral_hand',
      'nightlord_astral_hand',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const CITADEL_RELIC_FLAG_PREFIXES = ['citadel:', 'sanctuary:', 'citadel_active:'] as const;
const CELESTIAL_SUMMON_FLAG_PREFIXES = ['zenith:', 'avatar:', 'zenith_mastered:'] as const;
const METER_UNIT = 'm';
const PCT_UNIT = '%';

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

/** Normalize canonical and alias citadel sanctuary IDs into a `CitadelRelicKind` (or `null`). */
export function normalizeCitadelRelicId(raw: string | null | undefined): CitadelRelicKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'sunforged_sovereign_throne':
    case 'sunforged_sovereign':
    case 'sunforged_throne':
    case 'sovereign_throne':
    case 'sun_throne':
    case 'sunforged':
    case 'sovereign':
    case 'throne':
    case 'solar':
    case 'sun':
    case 'luminarch':
      return 'sunforged_sovereign_throne';
    case 'glacial_astrolabe_lectern':
    case 'glacial_astrolabe':
    case 'glacial_lectern':
    case 'astrolabe_lectern':
    case 'frost_lectern':
    case 'glacial':
    case 'astrolabe':
    case 'lectern':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_astrolabe_lectern';
    case 'tempest_spire_belltower':
    case 'tempest_spire':
    case 'tempest_belltower':
    case 'spire_belltower':
    case 'spire_bell':
    case 'tempest':
    case 'belltower':
    case 'bell':
    case 'spire':
    case 'storm':
      return 'tempest_spire_belltower';
    case 'nightlord_eclipse_cenotaph':
    case 'nightlord_eclipse':
    case 'nightlord_cenotaph':
    case 'eclipse_cenotaph':
    case 'void_cenotaph':
    case 'nightlord':
    case 'cenotaph':
    case 'eclipse':
    case 'void':
    case 'kalanasa':
      return 'nightlord_eclipse_cenotaph';
    default:
      return null;
  }
}

/** Normalize canonical and alias citadel sanctuary filter tokens into a `CitadelRelicFilter` (or `null`). */
export function normalizeCitadelRelicFilter(
  raw: string | null | undefined,
): CitadelRelicFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'active':
    case 'unsealed':
    case 'open':
    case 'ready':
    case 'lit':
    case 'online':
      return 'active';
    case 'sealed':
    case 'locked':
    case 'dormant':
    case 'inactive':
    case 'closed':
    case 'pending':
      return 'sealed';
    default:
      return null;
  }
}

/** Normalize canonical and alias celestial summon IDs into a `CelestialSummonKind` (or `null`). */
export function normalizeCelestialSummonId(
  raw: string | null | undefined,
): CelestialSummonKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_phoenix_avatar':
    case 'solar_phoenix':
    case 'solar_avatar':
    case 'phoenix_avatar':
    case 'solar':
    case 'phoenix':
    case 'sun':
    case 'dawn':
    case 'luminarch':
      return 'solar_phoenix_avatar';
    case 'glacial_leviathan_coil':
    case 'glacial_leviathan':
    case 'glacial_coil':
    case 'leviathan_coil':
    case 'frost_coil':
    case 'frost':
    case 'glacial':
    case 'leviathan':
    case 'coil':
    case 'ice':
    case 'glacies':
      return 'glacial_leviathan_coil';
    case 'tempest_wyrm_spiral':
    case 'tempest_wyrm':
    case 'tempest_spiral':
    case 'wyrm_spiral':
    case 'storm_wyrm':
    case 'storm':
    case 'tempest':
    case 'wyrm':
    case 'spiral':
    case 'lightning':
      return 'tempest_wyrm_spiral';
    case 'nightlord_astral_hand':
    case 'nightlord_astral':
    case 'nightlord_hand':
    case 'astral_hand':
    case 'void_hand':
    case 'void':
    case 'nightlord':
    case 'hand':
    case 'astral':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_astral_hand';
    default:
      return null;
  }
}

/** Normalize canonical and alias celestial summon element filter tokens into a `SummonElementFilter` (or `null`). */
export function normalizeSummonElementFilter(
  raw: string | null | undefined,
): SummonElementFilter | null {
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
    case 'phoenix':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'leviathan':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'lightning':
    case 'thunder':
    case 'wyrm':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
    case 'astral':
      return 'void';
    default:
      return null;
  }
}

function collectActiveCitadelRelics(
  activeIds: CitadelRelicsInput['activeIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CitadelRelicKind> {
  const result = new Set<CitadelRelicKind>();
  if (activeIds) {
    for (const raw of activeIds) {
      const id = normalizeCitadelRelicId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of CITADEL_RELIC_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of CITADEL_RELIC_IDS) result.add(id);
      } else {
        const id = normalizeCitadelRelicId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCitadelRelicActive(
  spec: CitadelRelicSpec,
  flags: ReadonlySet<string>,
  explicitRelics: ReadonlySet<CitadelRelicKind>,
): boolean {
  if (explicitRelics.has(spec.id)) return true;
  for (const f of spec.activeFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredSummons(
  masteredIds: CelestialSummonsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CelestialSummonKind> {
  const result = new Set<CelestialSummonKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeCelestialSummonId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of CELESTIAL_SUMMON_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of CELESTIAL_SUMMON_IDS) result.add(id);
      } else {
        const id = normalizeCelestialSummonId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCelestialSummonMastered(
  spec: CelestialSummonSpec,
  flags: ReadonlySet<string>,
  explicitSummons: ReadonlySet<CelestialSummonKind>,
): boolean {
  if (explicitSummons.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_RELIC_FILTER: CitadelRelicFilter = 'all';
const DEFAULT_SELECTED_RELIC_ID: CitadelRelicKind | null = null;
const DEFAULT_SUMMON_FILTER: SummonElementFilter = 'all';
const DEFAULT_SELECTED_SUMMON_ID: CelestialSummonKind | null = null;

let storeRelicFilter: CitadelRelicFilter = DEFAULT_RELIC_FILTER;
let storeSelectedRelicId: CitadelRelicKind | null = DEFAULT_SELECTED_RELIC_ID;
let storeSummonFilter: SummonElementFilter = DEFAULT_SUMMON_FILTER;
let storeSelectedSummonId: CelestialSummonKind | null = DEFAULT_SELECTED_SUMMON_ID;
let citadelSummonsRev = 0;

/** Snapshot of the current module-level Citadel Sanctuaries & Celestial Limit-Breaks store state. */
export function getCitadelSummonsState(): CitadelSummonsStoreState {
  return {
    relicFilter: storeRelicFilter,
    selectedRelicId: storeSelectedRelicId,
    summonFilter: storeSummonFilter,
    selectedSummonId: storeSelectedSummonId,
  };
}

/** Update the active citadel sanctuary active/sealed filter in the module store. */
export function setCitadelRelicFilter(f: CitadelRelicFilter): void {
  const normalized = normalizeCitadelRelicFilter(f);
  if (!normalized || storeRelicFilter === normalized) return;
  storeRelicFilter = normalized;
  citadelSummonsRev++;
}

/** Select a citadel sanctuary in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCitadelRelic(id: CitadelRelicKind | null): void {
  if (id === null) {
    if (storeSelectedRelicId === null) return;
    storeSelectedRelicId = null;
    citadelSummonsRev++;
    return;
  }
  const normalized = normalizeCitadelRelicId(id);
  if (!normalized) return;
  storeSelectedRelicId = storeSelectedRelicId === normalized ? null : normalized;
  citadelSummonsRev++;
}

/** Update the active celestial summon element filter in the module store. */
export function setSummonElementFilter(el: SummonElementFilter): void {
  const normalized = normalizeSummonElementFilter(el);
  if (!normalized || storeSummonFilter === normalized) return;
  storeSummonFilter = normalized;
  citadelSummonsRev++;
}

/** Select a celestial summon in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCelestialSummon(id: CelestialSummonKind | null): void {
  if (id === null) {
    if (storeSelectedSummonId === null) return;
    storeSelectedSummonId = null;
    citadelSummonsRev++;
    return;
  }
  const normalized = normalizeCelestialSummonId(id);
  if (!normalized) return;
  storeSelectedSummonId = storeSelectedSummonId === normalized ? null : normalized;
  citadelSummonsRev++;
}

/** Reset the Citadel Sanctuaries & Celestial Limit-Breaks module store back to initial defaults. */
export function resetCitadelSummonsState(): void {
  const changed =
    storeRelicFilter !== DEFAULT_RELIC_FILTER ||
    storeSelectedRelicId !== DEFAULT_SELECTED_RELIC_ID ||
    storeSummonFilter !== DEFAULT_SUMMON_FILTER ||
    storeSelectedSummonId !== DEFAULT_SELECTED_SUMMON_ID;
  storeRelicFilter = DEFAULT_RELIC_FILTER;
  storeSelectedRelicId = DEFAULT_SELECTED_RELIC_ID;
  storeSummonFilter = DEFAULT_SUMMON_FILTER;
  storeSelectedSummonId = DEFAULT_SELECTED_SUMMON_ID;
  if (changed) citadelSummonsRev++;
}

/** Monotonic revision counter bumped whenever relic filter, relic selection, summon filter, or summon selection changes. */
export function getCitadelSummonsRev(): number {
  return citadelSummonsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-seat Citadel Sanctuaries view-model. */
export function citadelRelicsModel(input: CitadelRelicsInput = {}): CitadelRelicsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: CitadelRelicFilter =
    input.filter !== undefined
      ? (normalizeCitadelRelicFilter(input.filter) ?? DEFAULT_RELIC_FILTER)
      : storeRelicFilter;
  const filter = activeFilter;
  const selectedRelicId: CitadelRelicKind | null =
    input.selectedRelicId !== undefined
      ? normalizeCitadelRelicId(input.selectedRelicId)
      : storeSelectedRelicId;

  const explicitRelics = collectActiveCitadelRelics(input.activeIds, flags);

  const activeWord = textOr('ui.books:zn_rl_active', capWord('active'));
  const sealedWord = textOr('ui.books:zn_rl_sealed', capWord('sealed'));
  const selectedWord = textOr('ui.books:zn_rl_sel', capWord('selected'));
  const pickWord = textOr('ui.books:zn_rl_pick', capWord('inspect'));

  let activeCount = 0;

  const all: readonly CitadelRelicEntryModel[] = CITADEL_RELIC_SPECS.map((spec) => {
    const active = isCitadelRelicActive(spec, flags, explicitRelics);
    if (active) activeCount++;
    const selected = spec.id === selectedRelicId;

    return {
      id: spec.id,
      name: textOr('ui.books:zn_rl_n.' + spec.id, titleWords(spec.id)),
      hallLabel: textOr('ui.books:zn_rl_h.' + spec.id, titleWords(spec.hallToken)),
      radiusM: spec.radiusM,
      radiusText: textOr('ui.books:zn_rl_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: spec.radiusM,
      }),
      auraSummary: textOr('ui.books:zn_rl_a.' + spec.id, titleWords(spec.auraToken)),
      active,
      statusLabel: active ? activeWord : sealedWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly CitadelRelicEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'active'
        ? all.filter((entry) => entry.active)
        : all.filter((entry) => !entry.active);

  const totalCount = CITADEL_RELIC_SPECS.length;
  const rawTally = `${activeCount}/${totalCount}`;
  const shortTally = textOr('ui.books:zn_rl_short', rawTally, { n: activeCount });
  const tallyText = textOr('ui.books:zn_rl_tally', rawTally, { n: activeCount });

  const onFilter =
    input.onFilter ??
    ((f: CitadelRelicFilter) => {
      setCitadelRelicFilter(f);
    });

  const onSelectRelic =
    input.onSelectRelic ??
    ((id: CitadelRelicKind) => {
      selectCitadelRelic(id);
    });

  return {
    filter,
    all,
    entries,
    activeCount,
    totalCount,
    shortTally,
    tallyText,
    selectedRelicId,
    onFilter,
    onSelectRelic,
  };
}

/** Build the pure 4-avatar Celestial Limit-Breaks Grimoire view-model. */
export function celestialSummonsModel(input: CelestialSummonsInput = {}): CelestialSummonsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: SummonElementFilter =
    input.elementFilter !== undefined
      ? (normalizeSummonElementFilter(input.elementFilter) ?? DEFAULT_SUMMON_FILTER)
      : storeSummonFilter;
  const selectedSummonId: CelestialSummonKind | null =
    input.selectedSummonId !== undefined
      ? normalizeCelestialSummonId(input.selectedSummonId)
      : storeSelectedSummonId;

  const explicitSummons = collectMasteredSummons(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly CelestialSummonEntryModel[] = CELESTIAL_SUMMON_SPECS.map((spec) => {
    const mastered = isCelestialSummonMastered(spec, flags, explicitSummons);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedSummonId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:zn_sm_n.' + spec.id, titleWords(spec.id)),
      blastRadiusM: spec.blastRadiusM,
      blastText: textOr('ui.books:zn_sm_rad', `${spec.blastRadiusM}${METER_UNIT}`, {
        m: spec.blastRadiusM,
      }),
      chargePct: spec.chargePct,
      chargeText: textOr('ui.books:zn_sm_chg', `${spec.chargePct}${PCT_UNIT}`, {
        p: spec.chargePct,
      }),
      strikeSummary: textOr('ui.books:zn_sm_s.' + spec.id, titleWords(spec.strikeToken)),
      cueSummary: textOr('ui.books:zn_sm_c.' + spec.id, titleWords(spec.cueToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly CelestialSummonEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = CELESTIAL_SUMMON_SPECS.length;
  const tallyText = textOr('ui.books:zn_sm_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: SummonElementFilter) => {
      setSummonElementFilter(el);
    });

  const onSelectSummon =
    input.onSelectSummon ??
    ((id: CelestialSummonKind) => {
      selectCelestialSummon(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedSummonId,
    onElementFilter,
    onSelectSummon,
  };
}
