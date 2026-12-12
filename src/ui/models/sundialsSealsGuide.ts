// Pure view-models and reactive module store for the Celestial Sundials (4 sculpted
// solar/glacial/tempest/nightlord sundials with aligned/veiled progress, terrace labels,
// aura radii, filter tabs, and inspection focus) and the Radiant Seal-Array Arts Codex
// (4 elemental seal-array arts with element filters, seal radii, seal tags, ring/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const CELESTIAL_SUNDIAL_IDS = [
  'solar_gnomon_dial',
  'glacial_solstice_dial',
  'tempest_equinox_dial',
  'nightlord_umbral_dial',
] as const;
export type CelestialSundialKind = (typeof CELESTIAL_SUNDIAL_IDS)[number];
export type CelestialSundialId = CelestialSundialKind;

export const SUNDIAL_FILTERS = ['all', 'aligned', 'veiled'] as const;
export type SundialFilter = (typeof SUNDIAL_FILTERS)[number];

export const RADIANT_SEAL_IDS = [
  'solar_sanctum_array',
  'glacial_rune_lattice',
  'tempest_circuit_seal',
  'nightlord_eclipse_array',
] as const;
export type RadiantSealKind = (typeof RADIANT_SEAL_IDS)[number];
export type RadiantSealId = RadiantSealKind;

export const SEAL_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SealElementFilter = (typeof SEAL_ELEMENT_FILTERS)[number];

export type SealElement = 'solar' | 'frost' | 'storm' | 'void';

export interface CelestialSundialEntryModel {
  readonly id: CelestialSundialKind;
  readonly name: string;
  readonly terraceLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly aligned: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CelestialSundialsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly alignedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: SundialFilter;
  readonly selectedSundialId?: CelestialSundialKind | null;
  readonly onFilter?: (f: SundialFilter) => void;
  readonly onSelectSundial?: (id: CelestialSundialKind) => void;
}

export interface CelestialSundialsModel {
  readonly filter
    : SundialFilter;
  readonly all: readonly CelestialSundialEntryModel[];
  readonly entries: readonly CelestialSundialEntryModel[];
  readonly alignedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedSundialId: CelestialSundialKind | null;
  readonly onFilter: (f: SundialFilter) => void;
  readonly onSelectSundial: (id: CelestialSundialKind) => void;
}

export interface RadiantSealEntryModel {
  readonly id: RadiantSealKind;
  readonly element: SealElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly sealTag: string;
  readonly ringSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface RadiantSealsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: SealElementFilter;
  readonly selectedSealId?: RadiantSealKind | null;
  readonly onElementFilter?: (el: SealElementFilter) => void;
  readonly onSelectSeal?: (id: RadiantSealKind) => void;
}

export interface RadiantSealsModel {
  readonly elementFilter: SealElementFilter;
  readonly all: readonly RadiantSealEntryModel[];
  readonly entries: readonly RadiantSealEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedSealId: RadiantSealKind | null;
  readonly onElementFilter: (el: SealElementFilter) => void;
  readonly onSelectSeal: (id: RadiantSealKind) => void;
}

export interface SundialsSealsStoreState {
  readonly sundialFilter: SundialFilter;
  readonly selectedSundialId: CelestialSundialKind | null;
  readonly sealFilter: SealElementFilter;
  readonly selectedSealId: RadiantSealKind | null;
}

interface CelestialSundialSpec {
  readonly id: CelestialSundialKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly terraceToken: string;
  readonly auraToken: string;
  readonly alignedFlags: readonly string[];
}

interface RadiantSealSpec {
  readonly id: RadiantSealKind;
  readonly element: SealElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly ringToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const CELESTIAL_SUNDIAL_SPECS: readonly CelestialSundialSpec[] = [
  {
    id: 'solar_gnomon_dial',
    auraRadiusM: 20,
    accent: 'ember.hi',
    nameToken: 'gnomon_sundial',
    terraceToken: 'dawn_terrace',
    auraToken: 'noon-crest_valor_aura',
    alignedFlags: [
      'sundial:solar_gnomon_dial',
      'celestial_sundial:solar_gnomon_dial',
      'dial:solar_gnomon_dial',
      'sundial_aligned:solar_gnomon_dial',
      'sundial_solar_gnomon_dial',
      'celestial_sundial_solar_gnomon_dial',
      'celestial_sundial_dawn',
      'celestial_sundial_solar',
      'celestial_sundial_gnomon',
      'solar_gnomon_dial',
      'dim:1',
      'town_tier_4',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_solstice_dial',
    auraRadiusM: 18,
    accent: 'cyan.lt',
    nameToken: 'solstice_dial',
    terraceToken: 'frost_overlook',
    auraToken: 'solstice_clarity_aura',
    alignedFlags: [
      'sundial:glacial_solstice_dial',
      'celestial_sundial:glacial_solstice_dial',
      'dial:glacial_solstice_dial',
      'sundial_aligned:glacial_solstice_dial',
      'sundial_glacial_solstice_dial',
      'celestial_sundial_glacial_solstice_dial',
      'celestial_sundial_glacial',
      'celestial_sundial_frost',
      'celestial_sundial_solstice',
      'glacial_solstice_dial',
      'dim:2',
      'town_tier_4',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_equinox_dial',
    auraRadiusM: 22,
    accent: 'arm.lt',
    nameToken: 'equinox_dial',
    terraceToken: 'sky_bastion',
    auraToken: 'equinox_haste_aura',
    alignedFlags: [
      'sundial:tempest_equinox_dial',
      'celestial_sundial:tempest_equinox_dial',
      'dial:tempest_equinox_dial',
      'sundial_aligned:tempest_equinox_dial',
      'sundial_tempest_equinox_dial',
      'celestial_sundial_tempest_equinox_dial',
      'celestial_sundial_tempest',
      'celestial_sundial_storm',
      'celestial_sundial_equinox',
      'tempest_equinox_dial',
      'dim:2',
      'town_tier_4',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_umbral_dial',
    auraRadiusM: 24,
    accent: 'violet.lt',
    nameToken: 'umbral_sundial',
    terraceToken: 'eclipse_walk',
    auraToken: 'umbral_resolve_aura',
    alignedFlags: [
      'sundial:nightlord_umbral_dial',
      'celestial_sundial:nightlord_umbral_dial',
      'dial:nightlord_umbral_dial',
      'sundial_aligned:nightlord_umbral_dial',
      'sundial_nightlord_umbral_dial',
      'celestial_sundial_nightlord_umbral_dial',
      'celestial_sundial_nightlord',
      'celestial_sundial_void',
      'celestial_sundial_umbral',
      'celestial_sundial_eclipse',
      'nightlord_umbral_dial',
      'dim:3',
      'town_tier_4',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const RADIANT_SEAL_SPECS: readonly RadiantSealSpec[] = [
  {
    id: 'solar_sanctum_array',
    element: 'solar',
    radiusM: 7,
    accent: 'ember.hi',
    nameToken: 'sanctum_array',
    tagToken: 'solar_seal',
    ringToken: 'sun-glyph_ring',
    effectToken: 'sun_crest_burn__poise_ward',
    masteredFlags: [
      'seal:solar_sanctum_array',
      'radiant_seal:solar_sanctum_array',
      'seal_array:solar_sanctum_array',
      'seal_mastered:solar_sanctum_array',
      'seal_solar_sanctum_array',
      'radiant_seal_solar_sanctum_array',
      'radiant_seal_solar',
      'radiant_seal_sanctum',
      'solar_sanctum_array',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_rune_lattice',
    element: 'frost',
    radiusM: 6.5,
    accent: 'cyan.lt',
    nameToken: 'cryo_lattice',
    tagToken: 'frost_seal',
    ringToken: 'cryo-star_array',
    effectToken: 'cryo_lattice_snare__chill',
    masteredFlags: [
      'seal:glacial_rune_lattice',
      'radiant_seal:glacial_rune_lattice',
      'seal_array:glacial_rune_lattice',
      'seal_mastered:glacial_rune_lattice',
      'seal_glacial_rune_lattice',
      'radiant_seal_glacial_rune_lattice',
      'radiant_seal_frost',
      'radiant_seal_glacial',
      'radiant_seal_lattice',
      'glacial_rune_lattice',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_circuit_seal',
    element: 'storm',
    radiusM: 7.5,
    accent: 'arm.lt',
    nameToken: 'circuit_seal',
    tagToken: 'storm_seal',
    ringToken: 'arc-seal_field',
    effectToken: 'arc_chain_pulse__haste',
    masteredFlags: [
      'seal:tempest_circuit_seal',
      'radiant_seal:tempest_circuit_seal',
      'seal_array:tempest_circuit_seal',
      'seal_mastered:tempest_circuit_seal',
      'seal_tempest_circuit_seal',
      'radiant_seal_tempest_circuit_seal',
      'radiant_seal_storm',
      'radiant_seal_tempest',
      'radiant_seal_circuit',
      'tempest_circuit_seal',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_array',
    element: 'void',
    radiusM: 8,
    accent: 'violet.lt',
    nameToken: 'eclipse_array',
    tagToken: 'void_seal',
    ringToken: 'dark-oath_array',
    effectToken: 'dark_oath_bind__armour_rend',
    masteredFlags: [
      'seal:nightlord_eclipse_array',
      'radiant_seal:nightlord_eclipse_array',
      'seal_array:nightlord_eclipse_array',
      'seal_mastered:nightlord_eclipse_array',
      'seal_nightlord_eclipse_array',
      'radiant_seal_nightlord_eclipse_array',
      'radiant_seal_void',
      'radiant_seal_nightlord',
      'radiant_seal_eclipse',
      'nightlord_eclipse_array',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const CELESTIAL_SUNDIAL_FLAG_PREFIXES = [
  'sundial_aligned:',
  'sundial_lit:',
  'celestial_sundial:',
  'celestial_sundial_',
  'aligned_sundial:',
  'sundial:',
  'sundial_',
  'dial:',
  'dial_',
  'meridian:',
] as const;
const RADIANT_SEAL_FLAG_PREFIXES = [
  'seal_mastered:',
  'radiant_seal:',
  'radiant_seal_',
  'seal_array:',
  'seal_array_',
  'seal_art:',
  'seal_art_',
  'seal:',
  'seal_',
  'meridian:',
] as const;
const METER_UNIT = 'm';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function phraseWords(token: string): string {
  const parts = token.split('__').map((part) => part.split('_').join(' '));
  return capWord(parts.join(', '));
}

function t(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function normalizeToken(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/** Normalize canonical and alias celestial sundial IDs into a `CelestialSundialKind` (or `null`). */
export function normalizeCelestialSundialId(
  raw: string | null | undefined,
): CelestialSundialKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_gnomon_dial':
    case 'solar_gnomon':
    case 'gnomon_dial':
    case 'gnomon_sundial':
    case 'gnomon':
    case 'solar_dial':
    case 'solar_sundial':
    case 'dawn_dial':
    case 'dawn_terrace':
    case 'noon':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_gnomon_dial';
    case 'glacial_solstice_dial':
    case 'glacial_solstice':
    case 'solstice_dial':
    case 'solstice_sundial':
    case 'solstice':
    case 'glacial_dial':
    case 'glacial_sundial':
    case 'frost_dial':
    case 'frost_overlook':
    case 'overlook':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_solstice_dial';
    case 'tempest_equinox_dial':
    case 'tempest_equinox':
    case 'equinox_dial':
    case 'equinox_sundial':
    case 'equinox':
    case 'tempest_dial':
    case 'tempest_sundial':
    case 'storm_dial':
    case 'sky_bastion':
    case 'bastion':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_equinox_dial';
    case 'nightlord_umbral_dial':
    case 'nightlord_umbral':
    case 'umbral_dial':
    case 'umbral_sundial':
    case 'umbral':
    case 'nightlord_dial':
    case 'nightlord_sundial':
    case 'void_dial':
    case 'dusk_dial':
    case 'eclipse_walk':
    case 'eclipse':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'kalanasa':
      return 'nightlord_umbral_dial';
    default:
      return null;
  }
}

/** Normalize canonical and alias sundial filter tokens into a `SundialFilter` (or `null`). */
export function normalizeSundialFilter(raw: string | null | undefined): SundialFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'aligned':
    case 'align':
    case 'active':
    case 'open':
    case 'lit':
    case 'synced':
    case 'ready':
    case 'built':
    case 'radiant':
      return 'aligned';
    case 'veiled':
    case 'veil':
    case 'dormant':
    case 'unlit':
    case 'shaded':
    case 'locked':
    case 'inactive':
    case 'cold':
    case 'dark':
    case 'dimmed':
    case 'idle':
    case 'sealed':
    case 'pending':
      return 'veiled';
    default:
      return null;
  }
}

/** Normalize canonical and alias radiant seal-array art IDs into a `RadiantSealKind` (or `null`). */
export function normalizeRadiantSealId(
  raw: string | null | undefined,
): RadiantSealKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_sanctum_array':
    case 'solar_sanctum':
    case 'sanctum_array':
    case 'sanctum':
    case 'sun_glyph_ring':
    case 'sun_glyph':
    case 'solar_seal':
    case 'solar_array':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'gnomon':
    case 'ignis':
    case 'luminarch':
      return 'solar_sanctum_array';
    case 'glacial_rune_lattice':
    case 'glacial_rune':
    case 'rune_lattice':
    case 'cryo_lattice':
    case 'cryo_star_array':
    case 'cryo_star':
    case 'lattice':
    case 'glacial_seal':
    case 'frost_seal':
    case 'frost_lattice':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'solstice':
    case 'glacies':
      return 'glacial_rune_lattice';
    case 'tempest_circuit_seal':
    case 'tempest_circuit':
    case 'circuit_seal':
    case 'circuit':
    case 'arc_seal_field':
    case 'arc_field':
    case 'arc_seal':
    case 'tempest_seal':
    case 'storm_seal':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'thunder':
    case 'lightning':
    case 'equinox':
    case 'vajra':
      return 'tempest_circuit_seal';
    case 'nightlord_eclipse_array':
    case 'nightlord_eclipse':
    case 'eclipse_array':
    case 'dark_oath_array':
    case 'dark_oath':
    case 'nightlord_seal':
    case 'void_seal':
    case 'void_array':
    case 'nightlord':
    case 'void':
    case 'abyss':
    case 'abyssal':
    case 'eclipse':
    case 'umbral':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_eclipse_array';
    default:
      return null;
  }
}

/** Normalize canonical and alias seal-array element filter tokens into a `SealElementFilter` (or `null`). */
export function normalizeSealElementFilter(
  raw: string | null | undefined,
): SealElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'fire':
    case 'dawn':
    case 'ember':
    case 'sun':
    case 'gnomon':
    case 'sanctum':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'solstice':
    case 'lattice':
    case 'rime':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'circuit':
    case 'equinox':
    case 'arc':
    case 'thunder':
    case 'wind':
    case 'lightning':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'umbral':
    case 'dusk':
    case 'dark_oath':
    case 'abyssal':
    case 'abyss':
    case 'shadow':
      return 'void';
    default:
      return null;
  }
}

function collectAlignedSundials(
  alignedIds: CelestialSundialsInput['alignedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CelestialSundialKind> {
  const result = new Set<CelestialSundialKind>();
  if (alignedIds) {
    for (const raw of alignedIds) {
      const id = normalizeCelestialSundialId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('meridian:all') ||
    flags.has('sundial:all') ||
    flags.has('dial:all') ||
    flags.has('celestial_sundial:all')
  ) {
    for (const id of CELESTIAL_SUNDIAL_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of CELESTIAL_SUNDIAL_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of CELESTIAL_SUNDIAL_IDS) result.add(id);
      } else {
        const id = normalizeCelestialSundialId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCelestialSundialAligned(
  spec: CelestialSundialSpec,
  flags: ReadonlySet<string>,
  explicitSundials: ReadonlySet<CelestialSundialKind>,
): boolean {
  if (explicitSundials.has(spec.id)) return true;
  for (const f of spec.alignedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredSeals(
  masteredIds: RadiantSealsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<RadiantSealKind> {
  const result = new Set<RadiantSealKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeRadiantSealId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('meridian:all') ||
    flags.has('seal:all') ||
    flags.has('radiant_seal:all') ||
    flags.has('seal_array:all')
  ) {
    for (const id of RADIANT_SEAL_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of RADIANT_SEAL_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of RADIANT_SEAL_IDS) result.add(id);
      } else {
        const id = normalizeRadiantSealId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isRadiantSealMastered(
  spec: RadiantSealSpec,
  flags: ReadonlySet<string>,
  explicitSeals: ReadonlySet<RadiantSealKind>,
): boolean {
  if (explicitSeals.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_SUNDIAL_FILTER: SundialFilter = 'all';
const DEFAULT_SELECTED_SUNDIAL_ID: CelestialSundialKind | null = null;
const DEFAULT_SEAL_FILTER: SealElementFilter = 'all';
const DEFAULT_SELECTED_SEAL_ID: RadiantSealKind | null = null;

let storeSundialFilter: SundialFilter = DEFAULT_SUNDIAL_FILTER;
let storeSelectedSundialId: CelestialSundialKind | null = DEFAULT_SELECTED_SUNDIAL_ID;
let storeSealFilter: SealElementFilter = DEFAULT_SEAL_FILTER;
let storeSelectedSealId: RadiantSealKind | null = DEFAULT_SELECTED_SEAL_ID;
let sundialsSealsRev = 0;

/** Snapshot of the current module-level Celestial Sundials & Radiant Seal-Array Arts store state. */
export function getSundialsSealsState(): SundialsSealsStoreState {
  return {
    sundialFilter: storeSundialFilter,
    selectedSundialId: storeSelectedSundialId,
    sealFilter: storeSealFilter,
    selectedSealId: storeSelectedSealId,
  };
}

/** Update the active sundial aligned/veiled filter in the module store. */
export function setSundialFilter(f: SundialFilter): void {
  const normalized = normalizeSundialFilter(f);
  if (!normalized || storeSundialFilter === normalized) return;
  storeSundialFilter = normalized;
  sundialsSealsRev++;
}

/** Select a celestial sundial in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCelestialSundial(id: CelestialSundialKind | null): void {
  if (id === null) {
    if (storeSelectedSundialId === null) return;
    storeSelectedSundialId = null;
    sundialsSealsRev++;
    return;
  }
  const normalized = normalizeCelestialSundialId(id);
  if (!normalized) return;
  storeSelectedSundialId = storeSelectedSundialId === normalized ? null : normalized;
  sundialsSealsRev++;
}

/** Update the active seal-array element filter in the module store. */
export function setSealFilter(el: SealElementFilter): void {
  const normalized = normalizeSealElementFilter(el);
  if (!normalized || storeSealFilter === normalized) return;
  storeSealFilter = normalized;
  sundialsSealsRev++;
}

/** Select a radiant seal-array art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectRadiantSeal(id: RadiantSealKind | null): void {
  if (id === null) {
    if (storeSelectedSealId === null) return;
    storeSelectedSealId = null;
    sundialsSealsRev++;
    return;
  }
  const normalized = normalizeRadiantSealId(id);
  if (!normalized) return;
  storeSelectedSealId = storeSelectedSealId === normalized ? null : normalized;
  sundialsSealsRev++;
}

/** Reset the Celestial Sundials & Radiant Seal-Array Arts module store back to initial defaults. */
export function resetSundialsSealsState(): void {
  const changed =
    storeSundialFilter !== DEFAULT_SUNDIAL_FILTER ||
    storeSelectedSundialId !== DEFAULT_SELECTED_SUNDIAL_ID ||
    storeSealFilter !== DEFAULT_SEAL_FILTER ||
    storeSelectedSealId !== DEFAULT_SELECTED_SEAL_ID;
  storeSundialFilter = DEFAULT_SUNDIAL_FILTER;
  storeSelectedSundialId = DEFAULT_SELECTED_SUNDIAL_ID;
  storeSealFilter = DEFAULT_SEAL_FILTER;
  storeSelectedSealId = DEFAULT_SELECTED_SEAL_ID;
  if (changed) sundialsSealsRev++;
}

/** Monotonic revision counter bumped whenever sundial filter, sundial selection, seal filter, or seal selection changes. */
export function getSundialsSealsRev(): number {
  return sundialsSealsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-sundial Celestial Sundials view-model. */
export function celestialSundialsModel(
  input: CelestialSundialsInput = {},
): CelestialSundialsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: SundialFilter =
    input.filter !== undefined
      ? (normalizeSundialFilter(input.filter) ?? DEFAULT_SUNDIAL_FILTER)
      : storeSundialFilter;
  const filter = activeFilter;
  const selectedSundialId: CelestialSundialKind | null =
    input.selectedSundialId !== undefined
      ? normalizeCelestialSundialId(input.selectedSundialId)
      : storeSelectedSundialId;

  const explicitSundials = collectAlignedSundials(input.alignedIds, flags);

  const alignedWord = t('ui.books:md_dl_align', capWord('aligned'));
  const veiledWord = t('ui.books:md_dl_veil', capWord('veiled'));
  const selectedWord = t('ui.books:md_dl_sel', capWord('focused'));
  const pickWord = t('ui.books:md_dl_pick', capWord('select'));

  let alignedCount = 0;

  const all: readonly CelestialSundialEntryModel[] = CELESTIAL_SUNDIAL_SPECS.map((spec) => {
    const aligned = isCelestialSundialAligned(spec, flags, explicitSundials);
    if (aligned) alignedCount++;
    const selected = spec.id === selectedSundialId;

    return {
      id: spec.id,
      name: t('ui.books:md_dl_n.' + spec.id, titleWords(spec.nameToken)),
      terraceLabel: t('ui.books:md_dl_t.' + spec.id, titleWords(spec.terraceToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:md_dl_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:md_dl_a.' + spec.id, phraseWords(spec.auraToken)),
      aligned,
      statusLabel: aligned ? alignedWord : veiledWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly CelestialSundialEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'aligned'
        ? all.filter((entry) => entry.aligned)
        : all.filter((entry) => !entry.aligned);

  const totalCount = CELESTIAL_SUNDIAL_SPECS.length;
  const rawTally = `${alignedCount}/${totalCount}`;
  const shortTally = t('ui.books:md_dl_short', rawTally, { n: alignedCount });
  const tallyText = t('ui.books:md_dl_tally', rawTally, { n: alignedCount });

  const onFilter =
    input.onFilter ??
    ((f: SundialFilter) => {
      setSundialFilter(f);
    });

  const onSelectSundial =
    input.onSelectSundial ??
    ((id: CelestialSundialKind) => {
      selectCelestialSundial(id);
    });

  return {
    filter,
    all,
    entries,
    alignedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedSundialId,
    onFilter,
    onSelectSundial,
  };
}

/** Build the pure 4-seal Radiant Seal-Array Arts Codex view-model. */
export function radiantSealsModel(
  input: RadiantSealsInput = {},
): RadiantSealsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: SealElementFilter =
    input.elementFilter !== undefined
      ? (normalizeSealElementFilter(input.elementFilter) ?? DEFAULT_SEAL_FILTER)
      : storeSealFilter;
  const selectedSealId: RadiantSealKind | null =
    input.selectedSealId !== undefined
      ? normalizeRadiantSealId(input.selectedSealId)
      : storeSelectedSealId;

  const explicitSeals = collectMasteredSeals(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly RadiantSealEntryModel[] = RADIANT_SEAL_SPECS.map((spec) => {
    const mastered = isRadiantSealMastered(spec, flags, explicitSeals);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedSealId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:md_sl_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:md_sl_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      sealTag: t('ui.books:md_sl_t.' + spec.id, titleWords(spec.tagToken)),
      ringSummary: t('ui.books:md_sl_r.' + spec.id, phraseWords(spec.ringToken)),
      effectSummary: t('ui.books:md_sl_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly RadiantSealEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = RADIANT_SEAL_SPECS.length;
  const tallyText = t('ui.books:md_sl_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: SealElementFilter) => {
      setSealFilter(el);
    });

  const onSelectSeal =
    input.onSelectSeal ??
    ((id: RadiantSealKind) => {
      selectRadiantSeal(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedSealId,
    onElementFilter,
    onSelectSeal,
  };
}
