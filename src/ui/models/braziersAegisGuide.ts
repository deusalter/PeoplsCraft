// Pure view-models and reactive module store for the Sanctuary Oath-Braziers (4 sculpted
// hearth/cairn/arc/censer brazier sanctuaries with kindled/banked progress, terrace labels,
// aura radii, filter tabs, and inspection focus) and the Elemental Aegis-Ward Domes Codex
// (4 elemental ward domes with element filters, dome radii, dome tags, shell/effect summaries,
// mastery detection, and selection). Zero DOM or Three.js dependencies. All display copy
// resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_BRAZIER_IDS = [
  'solar_hearth_brazier',
  'glacial_cairn_brazier',
  'tempest_arc_brazier',
  'nightlord_censer_brazier',
] as const;
export type SanctuaryBrazierKind = (typeof SANCTUARY_BRAZIER_IDS)[number];
export type SanctuaryBrazierId = SanctuaryBrazierKind;

export const BRAZIER_FILTERS = ['all', 'kindled', 'unlit'] as const;
export type BrazierFilter = (typeof BRAZIER_FILTERS)[number];

export const AEGIS_DOME_IDS = [
  'solar_bastion_dome',
  'glacial_prism_aegis',
  'tempest_vortex_barrier',
  'nightlord_eclipse_sanctum',
] as const;
export type AegisDomeKind = (typeof AEGIS_DOME_IDS)[number];
export type AegisDomeId = AegisDomeKind;

export const DOME_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type DomeElementFilter = (typeof DOME_ELEMENT_FILTERS)[number];

export type DomeElement = 'solar' | 'frost' | 'storm' | 'void';

export interface SanctuaryBrazierEntryModel {
  readonly id: SanctuaryBrazierKind;
  readonly name: string;
  readonly terraceLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly kindled: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SanctuaryBraziersInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly kindledIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: BrazierFilter;
  readonly selectedBrazierId?: SanctuaryBrazierKind | null;
  readonly onFilter?: (f: BrazierFilter) => void;
  readonly onSelectBrazier?: (id: SanctuaryBrazierKind) => void;
}

export interface SanctuaryBraziersModel {
  readonly filter
    : BrazierFilter;
  readonly all: readonly SanctuaryBrazierEntryModel[];
  readonly entries: readonly SanctuaryBrazierEntryModel[];
  readonly kindledCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedBrazierId: SanctuaryBrazierKind | null;
  readonly onFilter: (f: BrazierFilter) => void;
  readonly onSelectBrazier: (id: SanctuaryBrazierKind) => void;
}

export interface AegisDomeEntryModel {
  readonly id: AegisDomeKind;
  readonly element: DomeElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly domeTag: string;
  readonly shellSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface AegisDomesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: DomeElementFilter;
  readonly selectedDomeId?: AegisDomeKind | null;
  readonly onElementFilter?: (el: DomeElementFilter) => void;
  readonly onSelectDome?: (id: AegisDomeKind) => void;
}

export interface AegisDomesModel {
  readonly elementFilter: DomeElementFilter;
  readonly all: readonly AegisDomeEntryModel[];
  readonly entries: readonly AegisDomeEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedDomeId: AegisDomeKind | null;
  readonly onElementFilter: (el: DomeElementFilter) => void;
  readonly onSelectDome: (id: AegisDomeKind) => void;
}

export interface BraziersAegisStoreState {
  readonly brazierFilter: BrazierFilter;
  readonly selectedBrazierId: SanctuaryBrazierKind | null;
  readonly domeFilter: DomeElementFilter;
  readonly selectedDomeId: AegisDomeKind | null;
}

interface SanctuaryBrazierSpec {
  readonly id: SanctuaryBrazierKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly terraceToken: string;
  readonly auraToken: string;
  readonly kindledFlags: readonly string[];
}

interface AegisDomeSpec {
  readonly id: AegisDomeKind;
  readonly element: DomeElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly shellToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_BRAZIER_SPECS: readonly SanctuaryBrazierSpec[] = [
  {
    id: 'solar_hearth_brazier',
    auraRadiusM: 18,
    accent: 'ember.hi',
    nameToken: 'hearth_brazier',
    terraceToken: 'dawn_terrace',
    auraToken: 'sunfire_hearth_warmth',
    kindledFlags: [
      'brazier:solar_hearth_brazier',
      'sanctuary_brazier:solar_hearth_brazier',
      'oath_brazier:solar_hearth_brazier',
      'brazier_kindled:solar_hearth_brazier',
      'brazier_solar_hearth_brazier',
      'sanctuary_brazier_solar_hearth_brazier',
      'sanctuary_brazier_dawn',
      'sanctuary_brazier_solar',
      'sanctuary_brazier_hearth',
      'solar_hearth_brazier',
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
    id: 'glacial_cairn_brazier',
    auraRadiusM: 16,
    accent: 'cyan.lt',
    nameToken: 'cairn_brazier',
    terraceToken: 'frost_court',
    auraToken: 'cryo-ember_ward_aura',
    kindledFlags: [
      'brazier:glacial_cairn_brazier',
      'sanctuary_brazier:glacial_cairn_brazier',
      'oath_brazier:glacial_cairn_brazier',
      'brazier_kindled:glacial_cairn_brazier',
      'brazier_glacial_cairn_brazier',
      'sanctuary_brazier_glacial_cairn_brazier',
      'sanctuary_brazier_glacial',
      'sanctuary_brazier_frost',
      'sanctuary_brazier_cairn',
      'glacial_cairn_brazier',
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
    id: 'tempest_arc_brazier',
    auraRadiusM: 20,
    accent: 'arm.lt',
    nameToken: 'arc_brazier',
    terraceToken: 'sky_walk',
    auraToken: 'storm-coil_vigor_aura',
    kindledFlags: [
      'brazier:tempest_arc_brazier',
      'sanctuary_brazier:tempest_arc_brazier',
      'oath_brazier:tempest_arc_brazier',
      'brazier_kindled:tempest_arc_brazier',
      'brazier_tempest_arc_brazier',
      'sanctuary_brazier_tempest_arc_brazier',
      'sanctuary_brazier_tempest',
      'sanctuary_brazier_storm',
      'sanctuary_brazier_arc',
      'tempest_arc_brazier',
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
    id: 'nightlord_censer_brazier',
    auraRadiusM: 22,
    accent: 'violet.lt',
    nameToken: 'censer_brazier',
    terraceToken: 'abyss_cloister',
    auraToken: 'dusk-incense_resolve',
    kindledFlags: [
      'brazier:nightlord_censer_brazier',
      'sanctuary_brazier:nightlord_censer_brazier',
      'oath_brazier:nightlord_censer_brazier',
      'brazier_kindled:nightlord_censer_brazier',
      'brazier_nightlord_censer_brazier',
      'sanctuary_brazier_nightlord_censer_brazier',
      'sanctuary_brazier_nightlord',
      'sanctuary_brazier_void',
      'sanctuary_brazier_censer',
      'nightlord_censer_brazier',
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

const AEGIS_DOME_SPECS: readonly AegisDomeSpec[] = [
  {
    id: 'solar_bastion_dome',
    element: 'solar',
    radiusM: 5.5,
    accent: 'ember.hi',
    nameToken: 'bastion_dome',
    tagToken: 'solar_dome',
    shellToken: 'gilded_ward_shell',
    effectToken: 'fire_soak__poise_guard',
    masteredFlags: [
      'dome:solar_bastion_dome',
      'aegis_dome:solar_bastion_dome',
      'dome_mastered:solar_bastion_dome',
      'aegis:solar_bastion_dome',
      'dome_solar_bastion_dome',
      'aegis_dome_solar_bastion_dome',
      'aegis_dome_solar',
      'aegis_dome_bastion',
      'solar_bastion_dome',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_prism_aegis',
    element: 'frost',
    radiusM: 5,
    accent: 'cyan.lt',
    nameToken: 'prism_aegis',
    tagToken: 'frost_dome',
    shellToken: 'faceted_ice_dome',
    effectToken: 'cryo_shield__chill_reflect',
    masteredFlags: [
      'dome:glacial_prism_aegis',
      'aegis_dome:glacial_prism_aegis',
      'dome_mastered:glacial_prism_aegis',
      'aegis:glacial_prism_aegis',
      'dome_glacial_prism_aegis',
      'aegis_dome_glacial_prism_aegis',
      'aegis_dome_frost',
      'aegis_dome_glacial',
      'aegis_dome_prism',
      'glacial_prism_aegis',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_vortex_barrier',
    element: 'storm',
    radiusM: 6,
    accent: 'arm.lt',
    nameToken: 'vortex_barrier',
    tagToken: 'storm_dome',
    shellToken: 'gale_deflect_cage',
    effectToken: 'missile_deflect__gale_dash',
    masteredFlags: [
      'dome:tempest_vortex_barrier',
      'aegis_dome:tempest_vortex_barrier',
      'dome_mastered:tempest_vortex_barrier',
      'aegis:tempest_vortex_barrier',
      'dome_tempest_vortex_barrier',
      'aegis_dome_tempest_vortex_barrier',
      'aegis_dome_storm',
      'aegis_dome_tempest',
      'aegis_dome_vortex',
      'tempest_vortex_barrier',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_sanctum',
    element: 'void',
    radiusM: 6.5,
    accent: 'violet.lt',
    nameToken: 'eclipse_sanctum',
    tagToken: 'void_dome',
    shellToken: 'dark_null_barrier',
    effectToken: 'void_absorb__dusk_ward',
    masteredFlags: [
      'dome:nightlord_eclipse_sanctum',
      'aegis_dome:nightlord_eclipse_sanctum',
      'dome_mastered:nightlord_eclipse_sanctum',
      'aegis:nightlord_eclipse_sanctum',
      'dome_nightlord_eclipse_sanctum',
      'aegis_dome_nightlord_eclipse_sanctum',
      'aegis_dome_void',
      'aegis_dome_nightlord',
      'aegis_dome_sanctum',
      'nightlord_eclipse_sanctum',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_BRAZIER_FLAG_PREFIXES = [
  'brazier_kindled:',
  'sanctuary_brazier:',
  'sanctuary_brazier_',
  'oath_brazier:',
  'oath_brazier_',
  'kindled_brazier:',
  'brazier:',
  'brazier_',
  'censer:',
  'hearth:',
] as const;
const AEGIS_DOME_FLAG_PREFIXES = [
  'dome_mastered:',
  'aegis_dome:',
  'aegis_dome_',
  'aegis_ward:',
  'aegis_ward_',
  'ward_dome:',
  'aegis:',
  'aegis_',
  'dome:',
  'dome_',
  'barrier:',
  'sanctum:',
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

/** Normalize canonical and alias sanctuary oath-brazier IDs into a `SanctuaryBrazierKind` (or `null`). */
export function normalizeSanctuaryBrazierId(
  raw: string | null | undefined,
): SanctuaryBrazierKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_hearth_brazier':
    case 'solar_hearth':
    case 'hearth_brazier':
    case 'solar_brazier':
    case 'dawn_brazier':
    case 'sun_brazier':
    case 'dawn_terrace':
    case 'hearth':
    case 'terrace':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_hearth_brazier';
    case 'glacial_cairn_brazier':
    case 'glacial_cairn':
    case 'cairn_brazier':
    case 'glacial_brazier':
    case 'frost_brazier':
    case 'frost_cairn':
    case 'frost_court':
    case 'cairn':
    case 'court':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_cairn_brazier';
    case 'tempest_arc_brazier':
    case 'tempest_arc':
    case 'arc_brazier':
    case 'tempest_brazier':
    case 'storm_brazier':
    case 'gale_brazier':
    case 'sky_walk':
    case 'arc':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'lightning':
    case 'vajra':
      return 'tempest_arc_brazier';
    case 'nightlord_censer_brazier':
    case 'nightlord_censer':
    case 'censer_brazier':
    case 'nightlord_brazier':
    case 'void_brazier':
    case 'eclipse_brazier':
    case 'abyssal_brazier':
    case 'abyss_cloister':
    case 'abyssal':
    case 'cloister':
    case 'censer':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_censer_brazier';
    default:
      return null;
  }
}

/** Normalize canonical and alias sanctuary brazier filter tokens into a `BrazierFilter` (or `null`). */
export function normalizeBrazierFilter(raw: string | null | undefined): BrazierFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'kindled':
    case 'lit':
    case 'active':
    case 'burning':
    case 'open':
    case 'aglow':
    case 'warmed':
    case 'awake':
    case 'ready':
      return 'kindled';
    case 'unlit':
    case 'banked':
    case 'cold':
    case 'dormant':
    case 'locked':
    case 'dark':
    case 'dimmed':
    case 'stilled':
    case 'quiet':
    case 'inactive':
    case 'idle':
    case 'sealed':
    case 'pending':
      return 'unlit';
    default:
      return null;
  }
}

/** Normalize canonical and alias elemental aegis-ward dome IDs into an `AegisDomeKind` (or `null`). */
export function normalizeAegisDomeId(
  raw: string | null | undefined,
): AegisDomeKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_bastion_dome':
    case 'solar_bastion':
    case 'bastion_dome':
    case 'solar_dome':
    case 'solar_aegis':
    case 'solar_ward':
    case 'bastion':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_bastion_dome';
    case 'glacial_prism_aegis':
    case 'glacial_prism':
    case 'prism_aegis':
    case 'prism_dome':
    case 'glacial_dome':
    case 'frost_dome':
    case 'frost_aegis':
    case 'frost_ward':
    case 'prism':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_prism_aegis';
    case 'tempest_vortex_barrier':
    case 'tempest_vortex':
    case 'vortex_barrier':
    case 'vortex_dome':
    case 'tempest_dome':
    case 'storm_dome':
    case 'tempest_barrier':
    case 'storm_barrier':
    case 'storm_aegis':
    case 'vortex':
    case 'barrier':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_vortex_barrier';
    case 'nightlord_eclipse_sanctum':
    case 'nightlord_eclipse':
    case 'eclipse_sanctum':
    case 'nightlord_sanctum':
    case 'nightlord_dome':
    case 'void_dome':
    case 'void_sanctum':
    case 'eclipse_dome':
    case 'void_aegis':
    case 'sanctum':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'dusk':
    case 'null':
    case 'kalanasa':
      return 'nightlord_eclipse_sanctum';
    default:
      return null;
  }
}

/** Normalize canonical and alias aegis-ward dome element filter tokens into a `DomeElementFilter` (or `null`). */
export function normalizeDomeElementFilter(
  raw: string | null | undefined,
): DomeElementFilter | null {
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
    case 'bastion':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
    case 'prism':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'vortex':
    case 'wind':
    case 'thunder':
    case 'lightning':
    case 'arc':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'dusk':
    case 'null':
    case 'sanctum':
    case 'shadow':
    case 'abyssal':
      return 'void';
    default:
      return null;
  }
}

function collectKindledBraziers(
  kindledIds: SanctuaryBraziersInput['kindledIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryBrazierKind> {
  const result = new Set<SanctuaryBrazierKind>();
  if (kindledIds) {
    for (const raw of kindledIds) {
      const id = normalizeSanctuaryBrazierId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('aegis:all')) {
    for (const id of SANCTUARY_BRAZIER_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_BRAZIER_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_BRAZIER_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryBrazierId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryBrazierKindled(
  spec: SanctuaryBrazierSpec,
  flags: ReadonlySet<string>,
  explicitBraziers: ReadonlySet<SanctuaryBrazierKind>,
): boolean {
  if (explicitBraziers.has(spec.id)) return true;
  for (const f of spec.kindledFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredDomes(
  masteredIds: AegisDomesInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<AegisDomeKind> {
  const result = new Set<AegisDomeKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeAegisDomeId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of AEGIS_DOME_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of AEGIS_DOME_IDS) result.add(id);
      } else {
        const id = normalizeAegisDomeId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isAegisDomeMastered(
  spec: AegisDomeSpec,
  flags: ReadonlySet<string>,
  explicitDomes: ReadonlySet<AegisDomeKind>,
): boolean {
  if (explicitDomes.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_BRAZIER_FILTER: BrazierFilter = 'all';
const DEFAULT_SELECTED_BRAZIER_ID: SanctuaryBrazierKind | null = null;
const DEFAULT_DOME_FILTER: DomeElementFilter = 'all';
const DEFAULT_SELECTED_DOME_ID: AegisDomeKind | null = null;

let storeBrazierFilter: BrazierFilter = DEFAULT_BRAZIER_FILTER;
let storeSelectedBrazierId: SanctuaryBrazierKind | null = DEFAULT_SELECTED_BRAZIER_ID;
let storeDomeFilter: DomeElementFilter = DEFAULT_DOME_FILTER;
let storeSelectedDomeId: AegisDomeKind | null = DEFAULT_SELECTED_DOME_ID;
let braziersAegisRev = 0;

/** Snapshot of the current module-level Sanctuary Oath-Braziers & Elemental Aegis-Ward Domes store state. */
export function getBraziersAegisState(): BraziersAegisStoreState {
  return {
    brazierFilter: storeBrazierFilter,
    selectedBrazierId: storeSelectedBrazierId,
    domeFilter: storeDomeFilter,
    selectedDomeId: storeSelectedDomeId,
  };
}

/** Update the active sanctuary brazier kindled/banked filter in the module store. */
export function setBrazierFilter(f: BrazierFilter): void {
  const normalized = normalizeBrazierFilter(f);
  if (!normalized || storeBrazierFilter === normalized) return;
  storeBrazierFilter = normalized;
  braziersAegisRev++;
}

/** Select a sanctuary oath-brazier in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSanctuaryBrazier(id: SanctuaryBrazierKind | null): void {
  if (id === null) {
    if (storeSelectedBrazierId === null) return;
    storeSelectedBrazierId = null;
    braziersAegisRev++;
    return;
  }
  const normalized = normalizeSanctuaryBrazierId(id);
  if (!normalized) return;
  storeSelectedBrazierId = storeSelectedBrazierId === normalized ? null : normalized;
  braziersAegisRev++;
}

/** Update the active aegis-ward dome element filter in the module store. */
export function setDomeFilter(el: DomeElementFilter): void {
  const normalized = normalizeDomeElementFilter(el);
  if (!normalized || storeDomeFilter === normalized) return;
  storeDomeFilter = normalized;
  braziersAegisRev++;
}

/** Select an elemental aegis-ward dome in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectAegisDome(id: AegisDomeKind | null): void {
  if (id === null) {
    if (storeSelectedDomeId === null) return;
    storeSelectedDomeId = null;
    braziersAegisRev++;
    return;
  }
  const normalized = normalizeAegisDomeId(id);
  if (!normalized) return;
  storeSelectedDomeId = storeSelectedDomeId === normalized ? null : normalized;
  braziersAegisRev++;
}

/** Reset the Sanctuary Oath-Braziers & Elemental Aegis-Ward Domes module store back to initial defaults. */
export function resetBraziersAegisState(): void {
  const changed =
    storeBrazierFilter !== DEFAULT_BRAZIER_FILTER ||
    storeSelectedBrazierId !== DEFAULT_SELECTED_BRAZIER_ID ||
    storeDomeFilter !== DEFAULT_DOME_FILTER ||
    storeSelectedDomeId !== DEFAULT_SELECTED_DOME_ID;
  storeBrazierFilter = DEFAULT_BRAZIER_FILTER;
  storeSelectedBrazierId = DEFAULT_SELECTED_BRAZIER_ID;
  storeDomeFilter = DEFAULT_DOME_FILTER;
  storeSelectedDomeId = DEFAULT_SELECTED_DOME_ID;
  if (changed) braziersAegisRev++;
}

/** Monotonic revision counter bumped whenever brazier filter, brazier selection, dome filter, or dome selection changes. */
export function getBraziersAegisRev(): number {
  return braziersAegisRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-brazier Sanctuary Oath-Braziers view-model. */
export function sanctuaryBraziersModel(
  input: SanctuaryBraziersInput = {},
): SanctuaryBraziersModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: BrazierFilter =
    input.filter !== undefined
      ? (normalizeBrazierFilter(input.filter) ?? DEFAULT_BRAZIER_FILTER)
      : storeBrazierFilter;
  const filter = activeFilter;
  const selectedBrazierId: SanctuaryBrazierKind | null =
    input.selectedBrazierId !== undefined
      ? normalizeSanctuaryBrazierId(input.selectedBrazierId)
      : storeSelectedBrazierId;

  const explicitBraziers = collectKindledBraziers(input.kindledIds, flags);

  const kindledWord = t('ui.books:ag_br_kind', capWord('kindled'));
  const unlitWord = t('ui.books:ag_br_unlit', capWord('banked'));
  const selectedWord = t('ui.books:ag_br_sel', capWord('focused'));
  const pickWord = t('ui.books:ag_br_pick', capWord('select'));

  let kindledCount = 0;

  const all: readonly SanctuaryBrazierEntryModel[] = SANCTUARY_BRAZIER_SPECS.map((spec) => {
    const kindled = isSanctuaryBrazierKindled(spec, flags, explicitBraziers);
    if (kindled) kindledCount++;
    const selected = spec.id === selectedBrazierId;

    return {
      id: spec.id,
      name: t('ui.books:ag_br_n.' + spec.id, titleWords(spec.nameToken)),
      terraceLabel: t('ui.books:ag_br_c.' + spec.id, titleWords(spec.terraceToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:ag_br_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:ag_br_a.' + spec.id, phraseWords(spec.auraToken)),
      kindled,
      statusLabel: kindled ? kindledWord : unlitWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly SanctuaryBrazierEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'kindled'
        ? all.filter((entry) => entry.kindled)
        : all.filter((entry) => !entry.kindled);

  const totalCount = SANCTUARY_BRAZIER_SPECS.length;
  const rawTally = `${kindledCount}/${totalCount}`;
  const shortTally = t('ui.books:ag_br_short', rawTally, { n: kindledCount });
  const tallyText = t('ui.books:ag_br_tally', rawTally, { n: kindledCount });

  const onFilter =
    input.onFilter ??
    ((f: BrazierFilter) => {
      setBrazierFilter(f);
    });

  const onSelectBrazier =
    input.onSelectBrazier ??
    ((id: SanctuaryBrazierKind) => {
      selectSanctuaryBrazier(id);
    });

  return {
    filter,
    all,
    entries,
    kindledCount,
    totalCount,
    shortTally,
    tallyText,
    selectedBrazierId,
    onFilter,
    onSelectBrazier,
  };
}

/** Build the pure 4-dome Elemental Aegis-Ward Domes Codex view-model. */
export function aegisDomesModel(input: AegisDomesInput = {}): AegisDomesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: DomeElementFilter =
    input.elementFilter !== undefined
      ? (normalizeDomeElementFilter(input.elementFilter) ?? DEFAULT_DOME_FILTER)
      : storeDomeFilter;
  const selectedDomeId: AegisDomeKind | null =
    input.selectedDomeId !== undefined
      ? normalizeAegisDomeId(input.selectedDomeId)
      : storeSelectedDomeId;

  const explicitDomes = collectMasteredDomes(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly AegisDomeEntryModel[] = AEGIS_DOME_SPECS.map((spec) => {
    const mastered = isAegisDomeMastered(spec, flags, explicitDomes);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedDomeId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:ag_dm_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:ag_dm_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      domeTag: t('ui.books:ag_dm_t.' + spec.id, titleWords(spec.tagToken)),
      shellSummary: t('ui.books:ag_dm_s.' + spec.id, phraseWords(spec.shellToken)),
      effectSummary: t('ui.books:ag_dm_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly AegisDomeEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = AEGIS_DOME_SPECS.length;
  const tallyText = t('ui.books:ag_dm_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: DomeElementFilter) => {
      setDomeFilter(el);
    });

  const onSelectDome =
    input.onSelectDome ??
    ((id: AegisDomeKind) => {
      selectAegisDome(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedDomeId,
    onElementFilter,
    onSelectDome,
  };
}
