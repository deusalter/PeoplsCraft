// Pure view-models and reactive module store for the Realm Way-Cairns (4 sculpted
// solar/glacial/tempest/nightlord way-cairns with awakened/quiet progress, ridge labels,
// aura radii, filter tabs, and inspection focus) and the Elemental Comet-Fall Arts Codex
// (4 elemental comet-fall arts with element filters, impact radii, drop tags, impact/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const REALM_CAIRN_IDS = [
  'solar_sunstone_cairn',
  'glacial_rime_cairn',
  'tempest_gale_cairn',
  'nightlord_basalt_cairn',
] as const;
export type RealmCairnKind = (typeof REALM_CAIRN_IDS)[number];
export type RealmCairnId = RealmCairnKind;

export const CAIRN_FILTERS = ['all', 'awakened', 'quiet'] as const;
export type CairnFilter = (typeof CAIRN_FILTERS)[number];

export const COMET_FALL_IDS = [
  'solar_zenith_comet',
  'glacial_glacier_meteor',
  'tempest_fulmination_star',
  'nightlord_eclipse_meteor',
] as const;
export type CometFallKind = (typeof COMET_FALL_IDS)[number];
export type CometFallId = CometFallKind;

export const COMET_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type CometElementFilter = (typeof COMET_ELEMENT_FILTERS)[number];

export type CometElement = 'solar' | 'frost' | 'storm' | 'void';

export interface RealmCairnEntryModel {
  readonly id: RealmCairnKind;
  readonly name: string;
  readonly ridgeLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly awakened: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface RealmCairnsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly awakenedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: CairnFilter;
  readonly selectedCairnId?: RealmCairnKind | null;
  readonly onFilter?: (f: CairnFilter) => void;
  readonly onSelectCairn?: (id: RealmCairnKind) => void;
}

export interface RealmCairnsModel {
  readonly filter
    : CairnFilter;
  readonly all: readonly RealmCairnEntryModel[];
  readonly entries: readonly RealmCairnEntryModel[];
  readonly awakenedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedCairnId: RealmCairnKind | null;
  readonly onFilter: (f: CairnFilter) => void;
  readonly onSelectCairn: (id: RealmCairnKind) => void;
}

export interface CometFallEntryModel {
  readonly id: CometFallKind;
  readonly element: CometElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly dropTag: string;
  readonly impactSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface CometFallsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: CometElementFilter;
  readonly selectedCometId?: CometFallKind | null;
  readonly onElementFilter?: (el: CometElementFilter) => void;
  readonly onSelectComet?: (id: CometFallKind) => void;
}

export interface CometFallsModel {
  readonly elementFilter: CometElementFilter;
  readonly all: readonly CometFallEntryModel[];
  readonly entries: readonly CometFallEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedCometId: CometFallKind | null;
  readonly onElementFilter: (el: CometElementFilter) => void;
  readonly onSelectComet: (id: CometFallKind) => void;
}

export interface CairnsCometsStoreState {
  readonly cairnFilter: CairnFilter;
  readonly selectedCairnId: RealmCairnKind | null;
  readonly cometFilter: CometElementFilter;
  readonly selectedCometId: CometFallKind | null;
}

interface RealmCairnSpec {
  readonly id: RealmCairnKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly ridgeToken: string;
  readonly auraToken: string;
  readonly awakenedFlags: readonly string[];
}

interface CometFallSpec {
  readonly id: CometFallKind;
  readonly element: CometElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly impactToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const REALM_CAIRN_SPECS: readonly RealmCairnSpec[] = [
  {
    id: 'solar_sunstone_cairn',
    auraRadiusM: 19,
    accent: 'ember.hi',
    nameToken: 'sunstone_cairn',
    ridgeToken: 'dawn_ridge',
    auraToken: 'sun-stone_resilience_aura',
    awakenedFlags: [
      'cairn:solar_sunstone_cairn',
      'realm_cairn:solar_sunstone_cairn',
      'way_cairn:solar_sunstone_cairn',
      'cairn_awakened:solar_sunstone_cairn',
      'cairn_solar_sunstone_cairn',
      'realm_cairn_solar_sunstone_cairn',
      'realm_cairn_dawn',
      'realm_cairn_solar',
      'realm_cairn_sunstone',
      'solar_sunstone_cairn',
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
    id: 'glacial_rime_cairn',
    auraRadiusM: 17,
    accent: 'cyan.lt',
    nameToken: 'rime_cairn',
    ridgeToken: 'frost_pass',
    auraToken: 'rime-stone_poise_aura',
    awakenedFlags: [
      'cairn:glacial_rime_cairn',
      'realm_cairn:glacial_rime_cairn',
      'way_cairn:glacial_rime_cairn',
      'cairn_awakened:glacial_rime_cairn',
      'cairn_glacial_rime_cairn',
      'realm_cairn_glacial_rime_cairn',
      'realm_cairn_glacial',
      'realm_cairn_frost',
      'realm_cairn_rime',
      'glacial_rime_cairn',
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
    id: 'tempest_gale_cairn',
    auraRadiusM: 21,
    accent: 'arm.lt',
    nameToken: 'gale_cairn',
    ridgeToken: 'sky_crag',
    auraToken: 'gale-stone_stride_aura',
    awakenedFlags: [
      'cairn:tempest_gale_cairn',
      'realm_cairn:tempest_gale_cairn',
      'way_cairn:tempest_gale_cairn',
      'cairn_awakened:tempest_gale_cairn',
      'cairn_tempest_gale_cairn',
      'realm_cairn_tempest_gale_cairn',
      'realm_cairn_tempest',
      'realm_cairn_storm',
      'realm_cairn_gale',
      'tempest_gale_cairn',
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
    id: 'nightlord_basalt_cairn',
    auraRadiusM: 23,
    accent: 'violet.lt',
    nameToken: 'basalt_cairn',
    ridgeToken: 'hollow_verge',
    auraToken: 'dusk-stone_focus_aura',
    awakenedFlags: [
      'cairn:nightlord_basalt_cairn',
      'realm_cairn:nightlord_basalt_cairn',
      'way_cairn:nightlord_basalt_cairn',
      'cairn_awakened:nightlord_basalt_cairn',
      'cairn_nightlord_basalt_cairn',
      'realm_cairn_nightlord_basalt_cairn',
      'realm_cairn_nightlord',
      'realm_cairn_void',
      'realm_cairn_basalt',
      'realm_cairn_dusk',
      'nightlord_basalt_cairn',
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

const COMET_FALL_SPECS: readonly CometFallSpec[] = [
  {
    id: 'solar_zenith_comet',
    element: 'solar',
    radiusM: 8,
    accent: 'ember.hi',
    nameToken: 'zenith_comet',
    tagToken: 'solar_drop',
    impactToken: 'sun-core_impact',
    effectToken: 'molten_core_shock__sear',
    masteredFlags: [
      'comet:solar_zenith_comet',
      'comet_fall:solar_zenith_comet',
      'meteor:solar_zenith_comet',
      'comet_mastered:solar_zenith_comet',
      'comet_solar_zenith_comet',
      'comet_fall_solar_zenith_comet',
      'comet_fall_solar',
      'comet_fall_zenith',
      'solar_zenith_comet',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_glacier_meteor',
    element: 'frost',
    radiusM: 7.5,
    accent: 'cyan.lt',
    nameToken: 'glacier_meteor',
    tagToken: 'frost_drop',
    impactToken: 'cryo-crater_crash',
    effectToken: 'glacial_crater__frost_stun',
    masteredFlags: [
      'comet:glacial_glacier_meteor',
      'comet_fall:glacial_glacier_meteor',
      'meteor:glacial_glacier_meteor',
      'comet_mastered:glacial_glacier_meteor',
      'comet_glacial_glacier_meteor',
      'comet_fall_glacial_glacier_meteor',
      'comet_fall_frost',
      'comet_fall_glacial',
      'comet_fall_glacier',
      'glacial_glacier_meteor',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_fulmination_star',
    element: 'storm',
    radiusM: 8.5,
    accent: 'arm.lt',
    nameToken: 'storm_star',
    tagToken: 'storm_drop',
    impactToken: 'storm-star_drop',
    effectToken: 'sky_star_arc__poise_rend',
    masteredFlags: [
      'comet:tempest_fulmination_star',
      'comet_fall:tempest_fulmination_star',
      'meteor:tempest_fulmination_star',
      'comet_mastered:tempest_fulmination_star',
      'comet_tempest_fulmination_star',
      'comet_fall_tempest_fulmination_star',
      'comet_fall_storm',
      'comet_fall_tempest',
      'comet_fall_fulmination',
      'tempest_fulmination_star',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_meteor',
    element: 'void',
    radiusM: 9.5,
    accent: 'violet.lt',
    nameToken: 'eclipse_meteor',
    tagToken: 'void_drop',
    impactToken: 'dark-sun_impact',
    effectToken: 'dark_eclipse_crater__break',
    masteredFlags: [
      'comet:nightlord_eclipse_meteor',
      'comet_fall:nightlord_eclipse_meteor',
      'meteor:nightlord_eclipse_meteor',
      'comet_mastered:nightlord_eclipse_meteor',
      'comet_nightlord_eclipse_meteor',
      'comet_fall_nightlord_eclipse_meteor',
      'comet_fall_void',
      'comet_fall_nightlord',
      'comet_fall_eclipse',
      'nightlord_eclipse_meteor',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const REALM_CAIRN_FLAG_PREFIXES = [
  'cairn_awakened:',
  'cairn_lit:',
  'realm_cairn:',
  'realm_cairn_',
  'way_cairn:',
  'way_cairn_',
  'awakened_cairn:',
  'cairn:',
  'cairn_',
  'ridge:',
  'solarium:',
] as const;
const COMET_FALL_FLAG_PREFIXES = [
  'comet_mastered:',
  'comet_fall:',
  'comet_fall_',
  'meteor_fall:',
  'meteor_fall_',
  'comet_art:',
  'comet_art_',
  'comet:',
  'comet_',
  'meteor:',
  'solarium:',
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

/** Normalize canonical and alias realm way-cairn IDs into a `RealmCairnKind` (or `null`). */
export function normalizeRealmCairnId(
  raw: string | null | undefined,
): RealmCairnKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_sunstone_cairn':
    case 'solar_sunstone':
    case 'sunstone_cairn':
    case 'sunstone':
    case 'solar_cairn':
    case 'dawn_cairn':
    case 'sun_cairn':
    case 'dawn_ridge':
    case 'ridge':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_sunstone_cairn';
    case 'glacial_rime_cairn':
    case 'glacial_rime':
    case 'rime_cairn':
    case 'rime':
    case 'glacial_cairn':
    case 'frost_cairn':
    case 'frost_pass':
    case 'pass':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_rime_cairn';
    case 'tempest_gale_cairn':
    case 'tempest_gale':
    case 'gale_cairn':
    case 'gale':
    case 'tempest_cairn':
    case 'storm_cairn':
    case 'sky_crag':
    case 'crag':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_gale_cairn';
    case 'nightlord_basalt_cairn':
    case 'nightlord_basalt':
    case 'basalt_cairn':
    case 'basalt':
    case 'nightlord_cairn':
    case 'void_cairn':
    case 'dusk_cairn':
    case 'hollow_verge':
    case 'verge':
    case 'hollow':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_basalt_cairn';
    default:
      return null;
  }
}

/** Normalize canonical and alias way-cairn filter tokens into a `CairnFilter` (or `null`). */
export function normalizeCairnFilter(raw: string | null | undefined): CairnFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'awakened':
    case 'awake':
    case 'active':
    case 'open':
    case 'lit':
    case 'ready':
    case 'built':
    case 'radiant':
      return 'awakened';
    case 'quiet':
    case 'dormant':
    case 'stilled':
    case 'unlit':
    case 'locked':
    case 'inactive':
    case 'asleep':
    case 'cold':
    case 'dark':
    case 'dimmed':
    case 'idle':
    case 'sealed':
    case 'pending':
      return 'quiet';
    default:
      return null;
  }
}

/** Normalize canonical and alias elemental comet-fall art IDs into a `CometFallKind` (or `null`). */
export function normalizeCometFallId(
  raw: string | null | undefined,
): CometFallKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_zenith_comet':
    case 'solar_zenith':
    case 'zenith_comet':
    case 'zenith':
    case 'solar_comet':
    case 'sun_core_impact':
    case 'sun_core':
    case 'solar_drop':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_zenith_comet';
    case 'glacial_glacier_meteor':
    case 'glacial_glacier':
    case 'glacier_meteor':
    case 'glacier':
    case 'glacial_comet':
    case 'frost_comet':
    case 'frost_meteor':
    case 'cryo_crater_crash':
    case 'cryo_crater':
    case 'frost_drop':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_glacier_meteor';
    case 'tempest_fulmination_star':
    case 'tempest_fulmination':
    case 'fulmination_star':
    case 'fulmination':
    case 'storm_star':
    case 'storm_star_drop':
    case 'tempest_comet':
    case 'storm_comet':
    case 'storm_drop':
    case 'star':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_fulmination_star';
    case 'nightlord_eclipse_meteor':
    case 'nightlord_eclipse':
    case 'eclipse_meteor':
    case 'dark_sun_impact':
    case 'dark_sun':
    case 'nightlord_comet':
    case 'void_comet':
    case 'void_meteor':
    case 'void_drop':
    case 'nightlord':
    case 'void':
    case 'abyss':
    case 'abyssal':
    case 'eclipse':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_eclipse_meteor';
    default:
      return null;
  }
}

/** Normalize canonical and alias comet-fall element filter tokens into a `CometElementFilter` (or `null`). */
export function normalizeCometElementFilter(
  raw: string | null | undefined,
): CometElementFilter | null {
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
    case 'zenith':
    case 'sun_core':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
    case 'glacier':
    case 'cryo_crater':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'fulmination':
    case 'star':
    case 'thunder':
    case 'wind':
    case 'lightning':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'dark_sun':
    case 'dusk':
    case 'abyssal':
    case 'abyss':
    case 'shadow':
      return 'void';
    default:
      return null;
  }
}

function collectAwakenedCairns(
  awakenedIds: RealmCairnsInput['awakenedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<RealmCairnKind> {
  const result = new Set<RealmCairnKind>();
  if (awakenedIds) {
    for (const raw of awakenedIds) {
      const id = normalizeRealmCairnId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('solarium:all') || flags.has('cairn:all') || flags.has('realm_cairn:all')) {
    for (const id of REALM_CAIRN_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of REALM_CAIRN_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of REALM_CAIRN_IDS) result.add(id);
      } else {
        const id = normalizeRealmCairnId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isRealmCairnAwakened(
  spec: RealmCairnSpec,
  flags: ReadonlySet<string>,
  explicitCairns: ReadonlySet<RealmCairnKind>,
): boolean {
  if (explicitCairns.has(spec.id)) return true;
  for (const f of spec.awakenedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredComets(
  masteredIds: CometFallsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CometFallKind> {
  const result = new Set<CometFallKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeCometFallId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('solarium:all') || flags.has('comet:all') || flags.has('comet_fall:all')) {
    for (const id of COMET_FALL_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of COMET_FALL_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of COMET_FALL_IDS) result.add(id);
      } else {
        const id = normalizeCometFallId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCometFallMastered(
  spec: CometFallSpec,
  flags: ReadonlySet<string>,
  explicitComets: ReadonlySet<CometFallKind>,
): boolean {
  if (explicitComets.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_CAIRN_FILTER: CairnFilter = 'all';
const DEFAULT_SELECTED_CAIRN_ID: RealmCairnKind | null = null;
const DEFAULT_COMET_FILTER: CometElementFilter = 'all';
const DEFAULT_SELECTED_COMET_ID: CometFallKind | null = null;

let storeCairnFilter: CairnFilter = DEFAULT_CAIRN_FILTER;
let storeSelectedCairnId: RealmCairnKind | null = DEFAULT_SELECTED_CAIRN_ID;
let storeCometFilter: CometElementFilter = DEFAULT_COMET_FILTER;
let storeSelectedCometId: CometFallKind | null = DEFAULT_SELECTED_COMET_ID;
let cairnsCometsRev = 0;

/** Snapshot of the current module-level Realm Way-Cairns & Elemental Comet-Fall Arts store state. */
export function getCairnsCometsState(): CairnsCometsStoreState {
  return {
    cairnFilter: storeCairnFilter,
    selectedCairnId: storeSelectedCairnId,
    cometFilter: storeCometFilter,
    selectedCometId: storeSelectedCometId,
  };
}

/** Update the active way-cairn awakened/quiet filter in the module store. */
export function setCairnFilter(f: CairnFilter): void {
  const normalized = normalizeCairnFilter(f);
  if (!normalized || storeCairnFilter === normalized) return;
  storeCairnFilter = normalized;
  cairnsCometsRev++;
}

/** Select a realm way-cairn in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectRealmCairn(id: RealmCairnKind | null): void {
  if (id === null) {
    if (storeSelectedCairnId === null) return;
    storeSelectedCairnId = null;
    cairnsCometsRev++;
    return;
  }
  const normalized = normalizeRealmCairnId(id);
  if (!normalized) return;
  storeSelectedCairnId = storeSelectedCairnId === normalized ? null : normalized;
  cairnsCometsRev++;
}

/** Update the active comet-fall element filter in the module store. */
export function setCometFilter(el: CometElementFilter): void {
  const normalized = normalizeCometElementFilter(el);
  if (!normalized || storeCometFilter === normalized) return;
  storeCometFilter = normalized;
  cairnsCometsRev++;
}

/** Select an elemental comet-fall art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCometFall(id: CometFallKind | null): void {
  if (id === null) {
    if (storeSelectedCometId === null) return;
    storeSelectedCometId = null;
    cairnsCometsRev++;
    return;
  }
  const normalized = normalizeCometFallId(id);
  if (!normalized) return;
  storeSelectedCometId = storeSelectedCometId === normalized ? null : normalized;
  cairnsCometsRev++;
}

/** Reset the Realm Way-Cairns & Elemental Comet-Fall Arts module store back to initial defaults. */
export function resetCairnsCometsState(): void {
  const changed =
    storeCairnFilter !== DEFAULT_CAIRN_FILTER ||
    storeSelectedCairnId !== DEFAULT_SELECTED_CAIRN_ID ||
    storeCometFilter !== DEFAULT_COMET_FILTER ||
    storeSelectedCometId !== DEFAULT_SELECTED_COMET_ID;
  storeCairnFilter = DEFAULT_CAIRN_FILTER;
  storeSelectedCairnId = DEFAULT_SELECTED_CAIRN_ID;
  storeCometFilter = DEFAULT_COMET_FILTER;
  storeSelectedCometId = DEFAULT_SELECTED_COMET_ID;
  if (changed) cairnsCometsRev++;
}

/** Monotonic revision counter bumped whenever cairn filter, cairn selection, comet filter, or comet selection changes. */
export function getCairnsCometsRev(): number {
  return cairnsCometsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-cairn Realm Way-Cairns view-model. */
export function realmCairnsModel(
  input: RealmCairnsInput = {},
): RealmCairnsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: CairnFilter =
    input.filter !== undefined
      ? (normalizeCairnFilter(input.filter) ?? DEFAULT_CAIRN_FILTER)
      : storeCairnFilter;
  const filter = activeFilter;
  const selectedCairnId: RealmCairnKind | null =
    input.selectedCairnId !== undefined
      ? normalizeRealmCairnId(input.selectedCairnId)
      : storeSelectedCairnId;

  const explicitCairns = collectAwakenedCairns(input.awakenedIds, flags);

  const awakenedWord = t('ui.books:sr_cr_awake', capWord('awakened'));
  const quietWord = t('ui.books:sr_cr_quiet', capWord('quiet'));
  const selectedWord = t('ui.books:sr_cr_sel', capWord('focused'));
  const pickWord = t('ui.books:sr_cr_pick', capWord('select'));

  let awakenedCount = 0;

  const all: readonly RealmCairnEntryModel[] = REALM_CAIRN_SPECS.map((spec) => {
    const awakened = isRealmCairnAwakened(spec, flags, explicitCairns);
    if (awakened) awakenedCount++;
    const selected = spec.id === selectedCairnId;

    return {
      id: spec.id,
      name: t('ui.books:sr_cr_n.' + spec.id, titleWords(spec.nameToken)),
      ridgeLabel: t('ui.books:sr_cr_r.' + spec.id, titleWords(spec.ridgeToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:sr_cr_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:sr_cr_a.' + spec.id, phraseWords(spec.auraToken)),
      awakened,
      statusLabel: awakened ? awakenedWord : quietWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly RealmCairnEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'awakened'
        ? all.filter((entry) => entry.awakened)
        : all.filter((entry) => !entry.awakened);

  const totalCount = REALM_CAIRN_SPECS.length;
  const rawTally = `${awakenedCount}/${totalCount}`;
  const shortTally = t('ui.books:sr_cr_short', rawTally, { n: awakenedCount });
  const tallyText = t('ui.books:sr_cr_tally', rawTally, { n: awakenedCount });

  const onFilter =
    input.onFilter ??
    ((f: CairnFilter) => {
      setCairnFilter(f);
    });

  const onSelectCairn =
    input.onSelectCairn ??
    ((id: RealmCairnKind) => {
      selectRealmCairn(id);
    });

  return {
    filter,
    all,
    entries,
    awakenedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedCairnId,
    onFilter,
    onSelectCairn,
  };
}

/** Build the pure 4-comet Elemental Comet-Fall Arts Codex view-model. */
export function cometFallsModel(
  input: CometFallsInput = {},
): CometFallsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: CometElementFilter =
    input.elementFilter !== undefined
      ? (normalizeCometElementFilter(input.elementFilter) ?? DEFAULT_COMET_FILTER)
      : storeCometFilter;
  const selectedCometId: CometFallKind | null =
    input.selectedCometId !== undefined
      ? normalizeCometFallId(input.selectedCometId)
      : storeSelectedCometId;

  const explicitComets = collectMasteredComets(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly CometFallEntryModel[] = COMET_FALL_SPECS.map((spec) => {
    const mastered = isCometFallMastered(spec, flags, explicitComets);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedCometId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:sr_cm_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:sr_cm_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      dropTag: t('ui.books:sr_cm_t.' + spec.id, titleWords(spec.tagToken)),
      impactSummary: t('ui.books:sr_cm_i.' + spec.id, phraseWords(spec.impactToken)),
      effectSummary: t('ui.books:sr_cm_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly CometFallEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = COMET_FALL_SPECS.length;
  const tallyText = t('ui.books:sr_cm_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: CometElementFilter) => {
      setCometFilter(el);
    });

  const onSelectComet =
    input.onSelectComet ??
    ((id: CometFallKind) => {
      selectCometFall(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedCometId,
    onElementFilter,
    onSelectComet,
  };
}
