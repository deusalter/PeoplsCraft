// Pure view-models and reactive module store for the Sanctuary Fountains (4 sculpted
// sanctuary basins with flowing/dry progress, court labels, mist radii, filter tabs,
// and inspection focus) and the Parry Bursts Grimoire (4 elemental deflection shockwaves with
// element filters, shock radii, deflect tags, wave/counter summaries, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_FOUNTAIN_IDS = [
  'dawn_sunbasin_fountain',
  'glacial_spring_basin',
  'tempest_aether_geyser',
  'nightlord_ichor_font',
] as const;
export type SanctuaryFountainKind = (typeof SANCTUARY_FOUNTAIN_IDS)[number];
export type SanctuaryFountainId = SanctuaryFountainKind;

export const FOUNTAIN_FILTERS = ['all', 'flowing', 'dry'] as const;
export type FountainFilter = (typeof FOUNTAIN_FILTERS)[number];

export const PARRY_BURST_IDS = [
  'solar_aegis_clash',
  'glacial_mirror_riposte',
  'tempest_gale_deflect',
  'nightlord_eclipse_parry',
] as const;
export type ParryBurstKind = (typeof PARRY_BURST_IDS)[number];
export type ParryBurstId = ParryBurstKind;

export const BURST_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type BurstElementFilter = (typeof BURST_ELEMENT_FILTERS)[number];

export type BurstElement = 'solar' | 'frost' | 'storm' | 'void';

export interface SanctuaryFountainEntryModel {
  readonly id: SanctuaryFountainKind;
  readonly name: string;
  readonly courtLabel: string;
  readonly mistRadiusM: number;
  readonly mistText: string;
  readonly basinSummary: string;
  readonly flowing: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SanctuaryFountainsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly flowingIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: FountainFilter;
  readonly selectedFountainId?: SanctuaryFountainKind | null;
  readonly onFilter?: (f: FountainFilter) => void;
  readonly onSelectFountain?: (id: SanctuaryFountainKind) => void;
}

export interface SanctuaryFountainsModel {
  readonly filter
    : FountainFilter;
  readonly all: readonly SanctuaryFountainEntryModel[];
  readonly entries: readonly SanctuaryFountainEntryModel[];
  readonly flowingCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedFountainId: SanctuaryFountainKind | null;
  readonly onFilter: (f: FountainFilter) => void;
  readonly onSelectFountain: (id: SanctuaryFountainKind) => void;
}

export interface ParryBurstEntryModel {
  readonly id: ParryBurstKind;
  readonly element: BurstElement;
  readonly name: string;
  readonly shockRadiusM: number;
  readonly shockText: string;
  readonly deflectTag: string;
  readonly waveSummary: string;
  readonly counterSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface ParryBurstsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: BurstElementFilter;
  readonly selectedBurstId?: ParryBurstKind | null;
  readonly onElementFilter?: (el: BurstElementFilter) => void;
  readonly onSelectBurst?: (id: ParryBurstKind) => void;
}

export interface ParryBurstsModel {
  readonly elementFilter: BurstElementFilter;
  readonly all: readonly ParryBurstEntryModel[];
  readonly entries: readonly ParryBurstEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedBurstId: ParryBurstKind | null;
  readonly onElementFilter: (el: BurstElementFilter) => void;
  readonly onSelectBurst: (id: ParryBurstKind) => void;
}

export interface FountainsBurstsStoreState {
  readonly fountainFilter: FountainFilter;
  readonly selectedFountainId: SanctuaryFountainKind | null;
  readonly burstFilter: BurstElementFilter;
  readonly selectedBurstId: ParryBurstKind | null;
}

interface SanctuaryFountainSpec {
  readonly id: SanctuaryFountainKind;
  readonly mistRadiusM: number;
  readonly accent: Colour;
  readonly courtToken: string;
  readonly basinToken: string;
  readonly flowingFlags: readonly string[];
}

interface ParryBurstSpec {
  readonly id: ParryBurstKind;
  readonly element: BurstElement;
  readonly shockRadiusM: number;
  readonly accent: Colour;
  readonly deflectToken: string;
  readonly waveToken: string;
  readonly counterToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_FOUNTAIN_SPECS: readonly SanctuaryFountainSpec[] = [
  {
    id: 'dawn_sunbasin_fountain',
    mistRadiusM: 16,
    accent: 'ember.dk',
    courtToken: 'sunward_cloister',
    basinToken: 'gilded_sun_bowl',
    flowingFlags: [
      'fountain:dawn_sunbasin_fountain',
      'wellspring:dawn_sunbasin_fountain',
      'fountain_flowing:dawn_sunbasin_fountain',
      'dawn_sunbasin_fountain',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_spring_basin',
    mistRadiusM: 14,
    accent: 'cyan.dk',
    courtToken: 'frostglass_terrace',
    basinToken: 'hoarfrost_well_rim',
    flowingFlags: [
      'fountain:glacial_spring_basin',
      'wellspring:glacial_spring_basin',
      'fountain_flowing:glacial_spring_basin',
      'glacial_spring_basin',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_aether_geyser',
    mistRadiusM: 18,
    accent: 'arm.dk',
    courtToken: 'stormspire_plaza',
    basinToken: 'aether_vent_plinth',
    flowingFlags: [
      'fountain:tempest_aether_geyser',
      'wellspring:tempest_aether_geyser',
      'fountain_flowing:tempest_aether_geyser',
      'tempest_aether_geyser',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_ichor_font',
    mistRadiusM: 15,
    accent: 'violet.dk',
    courtToken: 'eclipse_nave',
    basinToken: 'obsidian_chalice_font',
    flowingFlags: [
      'fountain:nightlord_ichor_font',
      'wellspring:nightlord_ichor_font',
      'fountain_flowing:nightlord_ichor_font',
      'nightlord_ichor_font',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const PARRY_BURST_SPECS: readonly ParryBurstSpec[] = [
  {
    id: 'solar_aegis_clash',
    element: 'solar',
    shockRadiusM: 4.5,
    accent: 'ember.dk',
    deflectToken: 'aegis_guard',
    waveToken: 'sunflare_ring',
    counterToken: 'radiant_stagger',
    masteredFlags: [
      'burst:solar_aegis_clash',
      'parry_burst:solar_aegis_clash',
      'burst_mastered:solar_aegis_clash',
      'solar_aegis_clash',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_mirror_riposte',
    element: 'frost',
    shockRadiusM: 4.2,
    accent: 'cyan.dk',
    deflectToken: 'mirror_ward',
    waveToken: 'frostglass_pulse',
    counterToken: 'shatter_riposte',
    masteredFlags: [
      'burst:glacial_mirror_riposte',
      'parry_burst:glacial_mirror_riposte',
      'burst_mastered:glacial_mirror_riposte',
      'glacial_mirror_riposte',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_gale_deflect',
    element: 'storm',
    shockRadiusM: 5,
    accent: 'arm.dk',
    deflectToken: 'gale_parry',
    waveToken: 'cobalt_gust_arc',
    counterToken: 'thunder_rebound',
    masteredFlags: [
      'burst:tempest_gale_deflect',
      'parry_burst:tempest_gale_deflect',
      'burst_mastered:tempest_gale_deflect',
      'tempest_gale_deflect',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_parry',
    element: 'void',
    shockRadiusM: 5.2,
    accent: 'violet.dk',
    deflectToken: 'eclipse_counter',
    waveToken: 'umbral_shock_halo',
    counterToken: 'void_rupture',
    masteredFlags: [
      'burst:nightlord_eclipse_parry',
      'parry_burst:nightlord_eclipse_parry',
      'burst_mastered:nightlord_eclipse_parry',
      'nightlord_eclipse_parry',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_FOUNTAIN_FLAG_PREFIXES = ['fountain:', 'wellspring:', 'fountain_flowing:'] as const;
const PARRY_BURST_FLAG_PREFIXES = ['burst:', 'parry_burst:', 'burst_mastered:'] as const;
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

/** Normalize canonical and alias sanctuary fountain IDs into a `SanctuaryFountainKind` (or `null`). */
export function normalizeSanctuaryFountainId(
  raw: string | null | undefined,
): SanctuaryFountainKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'dawn_sunbasin_fountain':
    case 'dawn_sunbasin':
    case 'dawn_fountain':
    case 'sunbasin_fountain':
    case 'solar_fountain':
    case 'sun_fountain':
    case 'dawn':
    case 'sunbasin':
    case 'fountain':
    case 'solar':
    case 'sun':
    case 'luminarch':
      return 'dawn_sunbasin_fountain';
    case 'glacial_spring_basin':
    case 'glacial_spring':
    case 'glacial_basin':
    case 'spring_basin':
    case 'frost_fountain':
    case 'frost_basin':
    case 'frost_spring':
    case 'glacial':
    case 'spring':
    case 'basin':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_spring_basin';
    case 'tempest_aether_geyser':
    case 'tempest_aether':
    case 'tempest_geyser':
    case 'aether_geyser':
    case 'storm_geyser':
    case 'storm_fountain':
    case 'tempest_fountain':
    case 'tempest':
    case 'geyser':
    case 'storm':
    case 'gale':
    case 'lightning':
      return 'tempest_aether_geyser';
    case 'nightlord_ichor_font':
    case 'nightlord_ichor':
    case 'nightlord_font':
    case 'ichor_font':
    case 'void_font':
    case 'void_fountain':
    case 'eclipse_font':
    case 'nightlord':
    case 'ichor':
    case 'font':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_ichor_font';
    default:
      return null;
  }
}

/** Normalize canonical and alias sanctuary fountain filter tokens into a `FountainFilter` (or `null`). */
export function normalizeFountainFilter(
  raw: string | null | undefined,
): FountainFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'flowing':
    case 'active':
    case 'open':
    case 'running':
    case 'filled':
    case 'restored':
    case 'ready':
      return 'flowing';
    case 'dry':
    case 'empty':
    case 'dormant':
    case 'drained':
    case 'inactive':
    case 'closed':
    case 'pending':
      return 'dry';
    default:
      return null;
  }
}

/** Normalize canonical and alias parry burst IDs into a `ParryBurstKind` (or `null`). */
export function normalizeParryBurstId(
  raw: string | null | undefined,
): ParryBurstKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_aegis_clash':
    case 'solar_aegis':
    case 'solar_clash':
    case 'aegis_clash':
    case 'solar_parry':
    case 'solar_burst':
    case 'sun_clash':
    case 'solar':
    case 'aegis':
    case 'clash':
    case 'sun':
    case 'dawn':
    case 'luminarch':
      return 'solar_aegis_clash';
    case 'glacial_mirror_riposte':
    case 'glacial_mirror':
    case 'glacial_riposte':
    case 'mirror_riposte':
    case 'frost_riposte':
    case 'frost_parry':
    case 'frost_burst':
    case 'glacial_parry':
    case 'frost':
    case 'glacial':
    case 'mirror':
    case 'riposte':
    case 'ice':
    case 'glacies':
      return 'glacial_mirror_riposte';
    case 'tempest_gale_deflect':
    case 'tempest_gale':
    case 'tempest_deflect':
    case 'gale_deflect':
    case 'storm_deflect':
    case 'storm_parry':
    case 'storm_burst':
    case 'tempest_parry':
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'deflect':
    case 'lightning':
    case 'thunder':
      return 'tempest_gale_deflect';
    case 'nightlord_eclipse_parry':
    case 'nightlord_eclipse':
    case 'nightlord_parry':
    case 'eclipse_parry':
    case 'void_parry':
    case 'void_burst':
    case 'eclipse_burst':
    case 'void':
    case 'nightlord':
    case 'parry':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_eclipse_parry';
    default:
      return null;
  }
}

/** Normalize canonical and alias burst element filter tokens into a `BurstElementFilter` (or `null`). */
export function normalizeBurstElementFilter(
  raw: string | null | undefined,
): BurstElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'dawn':
    case 'aegis':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'mirror':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'lightning':
    case 'thunder':
    case 'deflect':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
    case 'parry':
      return 'void';
    default:
      return null;
  }
}

function collectFlowingFountains(
  flowingIds: SanctuaryFountainsInput['flowingIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryFountainKind> {
  const result = new Set<SanctuaryFountainKind>();
  if (flowingIds) {
    for (const raw of flowingIds) {
      const id = normalizeSanctuaryFountainId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_FOUNTAIN_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_FOUNTAIN_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryFountainId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryFountainFlowing(
  spec: SanctuaryFountainSpec,
  flags: ReadonlySet<string>,
  explicitFountains: ReadonlySet<SanctuaryFountainKind>,
): boolean {
  if (explicitFountains.has(spec.id)) return true;
  for (const f of spec.flowingFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredBursts(
  masteredIds: ParryBurstsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<ParryBurstKind> {
  const result = new Set<ParryBurstKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeParryBurstId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of PARRY_BURST_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of PARRY_BURST_IDS) result.add(id);
      } else {
        const id = normalizeParryBurstId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isParryBurstMastered(
  spec: ParryBurstSpec,
  flags: ReadonlySet<string>,
  explicitBursts: ReadonlySet<ParryBurstKind>,
): boolean {
  if (explicitBursts.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_FOUNTAIN_FILTER: FountainFilter = 'all';
const DEFAULT_SELECTED_FOUNTAIN_ID: SanctuaryFountainKind | null = null;
const DEFAULT_BURST_FILTER: BurstElementFilter = 'all';
const DEFAULT_SELECTED_BURST_ID: ParryBurstKind | null = null;

let storeFountainFilter: FountainFilter = DEFAULT_FOUNTAIN_FILTER;
let storeSelectedFountainId: SanctuaryFountainKind | null = DEFAULT_SELECTED_FOUNTAIN_ID;
let storeBurstFilter: BurstElementFilter = DEFAULT_BURST_FILTER;
let storeSelectedBurstId: ParryBurstKind | null = DEFAULT_SELECTED_BURST_ID;
let fountainsBurstsRev = 0;

/** Snapshot of the current module-level Sanctuary Fountains & Parry Bursts store state. */
export function getFountainsBurstsState(): FountainsBurstsStoreState {
  return {
    fountainFilter: storeFountainFilter,
    selectedFountainId: storeSelectedFountainId,
    burstFilter: storeBurstFilter,
    selectedBurstId: storeSelectedBurstId,
  };
}

/** Update the active sanctuary fountain flowing/dry filter in the module store. */
export function setFountainFilter(f: FountainFilter): void {
  const normalized = normalizeFountainFilter(f);
  if (!normalized || storeFountainFilter === normalized) return;
  storeFountainFilter = normalized;
  fountainsBurstsRev++;
}

/** Select a sanctuary fountain in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSanctuaryFountain(id: SanctuaryFountainKind | null): void {
  if (id === null) {
    if (storeSelectedFountainId === null) return;
    storeSelectedFountainId = null;
    fountainsBurstsRev++;
    return;
  }
  const normalized = normalizeSanctuaryFountainId(id);
  if (!normalized) return;
  storeSelectedFountainId = storeSelectedFountainId === normalized ? null : normalized;
  fountainsBurstsRev++;
}

/** Update the active parry burst element filter in the module store. */
export function setBurstElementFilter(el: BurstElementFilter): void {
  const normalized = normalizeBurstElementFilter(el);
  if (!normalized || storeBurstFilter === normalized) return;
  storeBurstFilter = normalized;
  fountainsBurstsRev++;
}

/** Select a parry burst in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectParryBurst(id: ParryBurstKind | null): void {
  if (id === null) {
    if (storeSelectedBurstId === null) return;
    storeSelectedBurstId = null;
    fountainsBurstsRev++;
    return;
  }
  const normalized = normalizeParryBurstId(id);
  if (!normalized) return;
  storeSelectedBurstId = storeSelectedBurstId === normalized ? null : normalized;
  fountainsBurstsRev++;
}

/** Reset the Sanctuary Fountains & Parry Bursts module store back to initial defaults. */
export function resetFountainsBurstsState(): void {
  const changed =
    storeFountainFilter !== DEFAULT_FOUNTAIN_FILTER ||
    storeSelectedFountainId !== DEFAULT_SELECTED_FOUNTAIN_ID ||
    storeBurstFilter !== DEFAULT_BURST_FILTER ||
    storeSelectedBurstId !== DEFAULT_SELECTED_BURST_ID;
  storeFountainFilter = DEFAULT_FOUNTAIN_FILTER;
  storeSelectedFountainId = DEFAULT_SELECTED_FOUNTAIN_ID;
  storeBurstFilter = DEFAULT_BURST_FILTER;
  storeSelectedBurstId = DEFAULT_SELECTED_BURST_ID;
  if (changed) fountainsBurstsRev++;
}

/** Monotonic revision counter bumped whenever fountain filter, fountain selection, burst filter, or burst selection changes. */
export function getFountainsBurstsRev(): number {
  return fountainsBurstsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-fountain Sanctuary Fountains view-model. */
export function sanctuaryFountainsModel(
  input: SanctuaryFountainsInput = {},
): SanctuaryFountainsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: FountainFilter =
    input.filter !== undefined
      ? (normalizeFountainFilter(input.filter) ?? DEFAULT_FOUNTAIN_FILTER)
      : storeFountainFilter;
  const filter = activeFilter;
  const selectedFountainId: SanctuaryFountainKind | null =
    input.selectedFountainId !== undefined
      ? normalizeSanctuaryFountainId(input.selectedFountainId)
      : storeSelectedFountainId;

  const explicitFountains = collectFlowingFountains(input.flowingIds, flags);

  const flowingWord = textOr('ui.books:ws_fn_flow', capWord('flowing'));
  const dryWord = textOr('ui.books:ws_fn_dry', capWord('dry'));
  const selectedWord = textOr('ui.books:ws_fn_sel', capWord('selected'));
  const pickWord = textOr('ui.books:ws_fn_pick', capWord('inspect'));

  let flowingCount = 0;

  const all: readonly SanctuaryFountainEntryModel[] = SANCTUARY_FOUNTAIN_SPECS.map((spec) => {
    const flowing = isSanctuaryFountainFlowing(spec, flags, explicitFountains);
    if (flowing) flowingCount++;
    const selected = spec.id === selectedFountainId;

    return {
      id: spec.id,
      name: textOr('ui.books:ws_fn_n.' + spec.id, titleWords(spec.id)),
      courtLabel: textOr('ui.books:ws_fn_c.' + spec.id, titleWords(spec.courtToken)),
      mistRadiusM: spec.mistRadiusM,
      mistText: textOr('ui.books:ws_fn_rad', `${spec.mistRadiusM}${METER_UNIT}`, {
        m: spec.mistRadiusM,
      }),
      basinSummary: textOr('ui.books:ws_fn_b.' + spec.id, titleWords(spec.basinToken)),
      flowing,
      statusLabel: flowing ? flowingWord : dryWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly SanctuaryFountainEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'flowing'
        ? all.filter((entry) => entry.flowing)
        : all.filter((entry) => !entry.flowing);

  const totalCount = SANCTUARY_FOUNTAIN_SPECS.length;
  const rawTally = `${flowingCount}/${totalCount}`;
  const shortTally = textOr('ui.books:ws_fn_short', rawTally, { n: flowingCount });
  const tallyText = textOr('ui.books:ws_fn_tally', rawTally, { n: flowingCount });

  const onFilter =
    input.onFilter ??
    ((f: FountainFilter) => {
      setFountainFilter(f);
    });

  const onSelectFountain =
    input.onSelectFountain ??
    ((id: SanctuaryFountainKind) => {
      selectSanctuaryFountain(id);
    });

  return {
    filter,
    all,
    entries,
    flowingCount,
    totalCount,
    shortTally,
    tallyText,
    selectedFountainId,
    onFilter,
    onSelectFountain,
  };
}

/** Build the pure 4-burst Parry Bursts Grimoire view-model. */
export function parryBurstsModel(input: ParryBurstsInput = {}): ParryBurstsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: BurstElementFilter =
    input.elementFilter !== undefined
      ? (normalizeBurstElementFilter(input.elementFilter) ?? DEFAULT_BURST_FILTER)
      : storeBurstFilter;
  const selectedBurstId: ParryBurstKind | null =
    input.selectedBurstId !== undefined
      ? normalizeParryBurstId(input.selectedBurstId)
      : storeSelectedBurstId;

  const explicitBursts = collectMasteredBursts(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly ParryBurstEntryModel[] = PARRY_BURST_SPECS.map((spec) => {
    const mastered = isParryBurstMastered(spec, flags, explicitBursts);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedBurstId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:ws_pb_n.' + spec.id, titleWords(spec.id)),
      shockRadiusM: spec.shockRadiusM,
      shockText: textOr('ui.books:ws_pb_rad', `${spec.shockRadiusM}${METER_UNIT}`, {
        m: String(spec.shockRadiusM),
      }),
      deflectTag: textOr('ui.books:ws_pb_t.' + spec.id, titleWords(spec.deflectToken)),
      waveSummary: textOr('ui.books:ws_pb_w.' + spec.id, titleWords(spec.waveToken)),
      counterSummary: textOr('ui.books:ws_pb_e.' + spec.id, titleWords(spec.counterToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly ParryBurstEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = PARRY_BURST_SPECS.length;
  const tallyText = textOr('ui.books:ws_pb_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: BurstElementFilter) => {
      setBurstElementFilter(el);
    });

  const onSelectBurst =
    input.onSelectBurst ??
    ((id: ParryBurstKind) => {
      selectParryBurst(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedBurstId,
    onElementFilter,
    onSelectBurst,
  };
}
