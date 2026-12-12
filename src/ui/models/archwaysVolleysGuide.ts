// Pure view-models and reactive module store for the Sanctuary Memorial Archways (4 sculpted
// triumph/vault/gale/dusk memorial archways with raised/dormant progress, path labels,
// aura radii, filter tabs, and inspection focus) and the Starfall Volley Combat Arts Codex
// (4 elemental starfall volleys with element filters, salvo radii, volley tags, salvo/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_ARCHWAY_IDS = [
  'solar_triumph_archway',
  'glacial_vault_archway',
  'tempest_gale_archway',
  'nightlord_omen_archway',
] as const;
export type SanctuaryArchwayKind = (typeof SANCTUARY_ARCHWAY_IDS)[number];
export type SanctuaryArchwayId = SanctuaryArchwayKind;

export const ARCHWAY_FILTERS = ['all', 'consecrated', 'dormant'] as const;
export type ArchwayFilter = (typeof ARCHWAY_FILTERS)[number];

export const STARFALL_VOLLEY_IDS = [
  'solar_lance_rain',
  'glacial_icicle_hail',
  'tempest_bolt_barrage',
  'nightlord_comet_verdict',
] as const;
export type StarfallVolleyKind = (typeof STARFALL_VOLLEY_IDS)[number];
export type StarfallVolleyId = StarfallVolleyKind;

export const VOLLEY_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type VolleyElementFilter = (typeof VOLLEY_ELEMENT_FILTERS)[number];

export type VolleyElement = 'solar' | 'frost' | 'storm' | 'void';

export interface SanctuaryArchwayEntryModel {
  readonly id: SanctuaryArchwayKind;
  readonly name: string;
  readonly pathLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly consecrated: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SanctuaryArchwaysInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly consecratedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: ArchwayFilter;
  readonly selectedArchwayId?: SanctuaryArchwayKind | null;
  readonly onFilter?: (f: ArchwayFilter) => void;
  readonly onSelectArchway?: (id: SanctuaryArchwayKind) => void;
}

export interface SanctuaryArchwaysModel {
  readonly filter
    : ArchwayFilter;
  readonly all: readonly SanctuaryArchwayEntryModel[];
  readonly entries: readonly SanctuaryArchwayEntryModel[];
  readonly consecratedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedArchwayId: SanctuaryArchwayKind | null;
  readonly onFilter: (f: ArchwayFilter) => void;
  readonly onSelectArchway: (id: SanctuaryArchwayKind) => void;
}

export interface StarfallVolleyEntryModel {
  readonly id: StarfallVolleyKind;
  readonly element: VolleyElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly volleyTag: string;
  readonly salvoSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface StarfallVolleysInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: VolleyElementFilter;
  readonly selectedVolleyId?: StarfallVolleyKind | null;
  readonly onElementFilter?: (el: VolleyElementFilter) => void;
  readonly onSelectVolley?: (id: StarfallVolleyKind) => void;
}

export interface StarfallVolleysModel {
  readonly elementFilter: VolleyElementFilter;
  readonly all: readonly StarfallVolleyEntryModel[];
  readonly entries: readonly StarfallVolleyEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedVolleyId: StarfallVolleyKind | null;
  readonly onElementFilter: (el: VolleyElementFilter) => void;
  readonly onSelectVolley: (id: StarfallVolleyKind) => void;
}

export interface ArchwaysVolleysStoreState {
  readonly archwayFilter: ArchwayFilter;
  readonly selectedArchwayId: SanctuaryArchwayKind | null;
  readonly volleyFilter: VolleyElementFilter;
  readonly selectedVolleyId: StarfallVolleyKind | null;
}

interface SanctuaryArchwaySpec {
  readonly id: SanctuaryArchwayKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly pathToken: string;
  readonly auraToken: string;
  readonly consecratedFlags: readonly string[];
}

interface StarfallVolleySpec {
  readonly id: StarfallVolleyKind;
  readonly element: VolleyElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly salvoToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_ARCHWAY_SPECS: readonly SanctuaryArchwaySpec[] = [
  {
    id: 'solar_triumph_archway',
    auraRadiusM: 20,
    accent: 'ember.hi',
    nameToken: 'triumph_archway',
    pathToken: 'dawn_walk',
    auraToken: 'gilded_triumph_grace',
    consecratedFlags: [
      'archway:solar_triumph_archway',
      'sanctuary_archway:solar_triumph_archway',
      'memorial_archway:solar_triumph_archway',
      'archway_consecrated:solar_triumph_archway',
      'archway_solar_triumph_archway',
      'sanctuary_archway_solar_triumph_archway',
      'sanctuary_archway_dawn',
      'sanctuary_archway_solar',
      'sanctuary_archway_triumph',
      'solar_triumph_archway',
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
    id: 'glacial_vault_archway',
    auraRadiusM: 18,
    accent: 'cyan.lt',
    nameToken: 'vault_archway',
    pathToken: 'ice_causeway',
    auraToken: 'sapphire_vault_ward',
    consecratedFlags: [
      'archway:glacial_vault_archway',
      'sanctuary_archway:glacial_vault_archway',
      'memorial_archway:glacial_vault_archway',
      'archway_consecrated:glacial_vault_archway',
      'archway_glacial_vault_archway',
      'sanctuary_archway_glacial_vault_archway',
      'sanctuary_archway_glacial',
      'sanctuary_archway_frost',
      'sanctuary_archway_vault',
      'glacial_vault_archway',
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
    id: 'tempest_gale_archway',
    auraRadiusM: 22,
    accent: 'arm.lt',
    nameToken: 'gale_archway',
    pathToken: 'sky_span',
    auraToken: 'tempest_tailwind_stride',
    consecratedFlags: [
      'archway:tempest_gale_archway',
      'sanctuary_archway:tempest_gale_archway',
      'memorial_archway:tempest_gale_archway',
      'archway_consecrated:tempest_gale_archway',
      'archway_tempest_gale_archway',
      'sanctuary_archway_tempest_gale_archway',
      'sanctuary_archway_tempest',
      'sanctuary_archway_storm',
      'sanctuary_archway_gale',
      'tempest_gale_archway',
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
    id: 'nightlord_omen_archway',
    auraRadiusM: 24,
    accent: 'violet.lt',
    nameToken: 'dusk_archway',
    pathToken: 'dusk_approach',
    auraToken: 'obsidian_dusk_resolve',
    consecratedFlags: [
      'archway:nightlord_omen_archway',
      'sanctuary_archway:nightlord_omen_archway',
      'memorial_archway:nightlord_omen_archway',
      'archway_consecrated:nightlord_omen_archway',
      'archway_nightlord_omen_archway',
      'sanctuary_archway_nightlord_omen_archway',
      'sanctuary_archway_nightlord',
      'sanctuary_archway_void',
      'sanctuary_archway_omen',
      'sanctuary_archway_dusk',
      'nightlord_omen_archway',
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

const STARFALL_VOLLEY_SPECS: readonly StarfallVolleySpec[] = [
  {
    id: 'solar_lance_rain',
    element: 'solar',
    radiusM: 7.5,
    accent: 'ember.hi',
    nameToken: 'solar_lance_rain',
    tagToken: 'solar_fall',
    salvoToken: 'sun-spear_salvo',
    effectToken: 'piercing_sun_rain__sear',
    masteredFlags: [
      'volley:solar_lance_rain',
      'starfall:solar_lance_rain',
      'starfall_volley:solar_lance_rain',
      'volley_mastered:solar_lance_rain',
      'volley_solar_lance_rain',
      'starfall_volley_solar_lance_rain',
      'starfall_volley_solar',
      'starfall_volley_lance',
      'solar_lance_rain',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_icicle_hail',
    element: 'frost',
    radiusM: 7,
    accent: 'cyan.lt',
    nameToken: 'icicle_hail',
    tagToken: 'frost_fall',
    salvoToken: 'cryo-lance_volley',
    effectToken: 'freezing_lance_hail__chill',
    masteredFlags: [
      'volley:glacial_icicle_hail',
      'starfall:glacial_icicle_hail',
      'starfall_volley:glacial_icicle_hail',
      'volley_mastered:glacial_icicle_hail',
      'volley_glacial_icicle_hail',
      'starfall_volley_glacial_icicle_hail',
      'starfall_volley_frost',
      'starfall_volley_glacial',
      'starfall_volley_icicle',
      'glacial_icicle_hail',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_bolt_barrage',
    element: 'storm',
    radiusM: 8.5,
    accent: 'arm.lt',
    nameToken: 'bolt_barrage',
    tagToken: 'storm_fall',
    salvoToken: 'fulmination_salvo',
    effectToken: 'storm_bolt_volley__shock',
    masteredFlags: [
      'volley:tempest_bolt_barrage',
      'starfall:tempest_bolt_barrage',
      'starfall_volley:tempest_bolt_barrage',
      'volley_mastered:tempest_bolt_barrage',
      'volley_tempest_bolt_barrage',
      'starfall_volley_tempest_bolt_barrage',
      'starfall_volley_storm',
      'starfall_volley_tempest',
      'starfall_volley_bolt',
      'tempest_bolt_barrage',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_comet_verdict',
    element: 'void',
    radiusM: 9,
    accent: 'violet.lt',
    nameToken: 'comet_verdict',
    tagToken: 'void_fall',
    salvoToken: 'dusk-star_fall',
    effectToken: 'dark_comet_drop__stagger',
    masteredFlags: [
      'volley:nightlord_comet_verdict',
      'starfall:nightlord_comet_verdict',
      'starfall_volley:nightlord_comet_verdict',
      'volley_mastered:nightlord_comet_verdict',
      'volley_nightlord_comet_verdict',
      'starfall_volley_nightlord_comet_verdict',
      'starfall_volley_void',
      'starfall_volley_nightlord',
      'starfall_volley_comet',
      'nightlord_comet_verdict',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_ARCHWAY_FLAG_PREFIXES = [
  'archway_consecrated:',
  'archway_raised:',
  'sanctuary_archway:',
  'sanctuary_archway_',
  'memorial_archway:',
  'memorial_archway_',
  'consecrated_archway:',
  'archway:',
  'archway_',
  'arch:',
  'beacon:',
] as const;
const STARFALL_VOLLEY_FLAG_PREFIXES = [
  'volley_mastered:',
  'starfall_volley:',
  'starfall_volley_',
  'starfall_art:',
  'starfall_art_',
  'starfall:',
  'starfall_',
  'volley:',
  'volley_',
  'salvo:',
  'beacon:',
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

/** Normalize canonical and alias sanctuary memorial archway IDs into a `SanctuaryArchwayKind` (or `null`). */
export function normalizeSanctuaryArchwayId(
  raw: string | null | undefined,
): SanctuaryArchwayKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_triumph_archway':
    case 'solar_triumph':
    case 'triumph_archway':
    case 'triumph_arch':
    case 'solar_archway':
    case 'solar_arch':
    case 'dawn_archway':
    case 'dawn_arch':
    case 'sun_archway':
    case 'dawn_walk':
    case 'promenade':
    case 'triumph':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_triumph_archway';
    case 'glacial_vault_archway':
    case 'glacial_vault':
    case 'vault_archway':
    case 'vault_arch':
    case 'glacial_archway':
    case 'glacial_arch':
    case 'frost_archway':
    case 'frost_arch':
    case 'ice_causeway':
    case 'causeway':
    case 'vault':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_vault_archway';
    case 'tempest_gale_archway':
    case 'tempest_gale':
    case 'gale_archway':
    case 'gale_arch':
    case 'tempest_archway':
    case 'tempest_arch':
    case 'storm_archway':
    case 'storm_arch':
    case 'sky_span':
    case 'span':
    case 'gale':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_gale_archway';
    case 'nightlord_omen_archway':
    case 'nightlord_omen':
    case 'omen_archway':
    case 'omen_arch':
    case 'dusk_archway':
    case 'dusk_arch':
    case 'nightlord_archway':
    case 'nightlord_arch':
    case 'void_archway':
    case 'eclipse_archway':
    case 'dusk_approach':
    case 'approach':
    case 'omen':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_omen_archway';
    default:
      return null;
  }
}

/** Normalize canonical and alias sanctuary archway filter tokens into an `ArchwayFilter` (or `null`). */
export function normalizeArchwayFilter(raw: string | null | undefined): ArchwayFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'consecrated':
    case 'raised':
    case 'active':
    case 'open':
    case 'honored':
    case 'lit':
    case 'awake':
    case 'ready':
    case 'built':
      return 'consecrated';
    case 'dormant':
    case 'unlit':
    case 'locked':
    case 'inactive':
    case 'stilled':
    case 'cold':
    case 'dark':
    case 'dimmed':
    case 'quiet':
    case 'idle':
    case 'sealed':
    case 'pending':
    case 'unraised':
      return 'dormant';
    default:
      return null;
  }
}

/** Normalize canonical and alias starfall volley combat art IDs into a `StarfallVolleyKind` (or `null`). */
export function normalizeStarfallVolleyId(
  raw: string | null | undefined,
): StarfallVolleyKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_lance_rain':
    case 'solar_lance':
    case 'lance_rain':
    case 'spear_salvo':
    case 'sun_spear_salvo':
    case 'solar_volley':
    case 'solar_starfall':
    case 'solar_fall':
    case 'solar_salvo':
    case 'lance':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_lance_rain';
    case 'glacial_icicle_hail':
    case 'glacial_icicle':
    case 'icicle_hail':
    case 'cryo_volley':
    case 'cryo_lance_volley':
    case 'glacial_volley':
    case 'glacial_starfall':
    case 'frost_volley':
    case 'frost_fall':
    case 'icicle':
    case 'hail':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_icicle_hail';
    case 'tempest_bolt_barrage':
    case 'tempest_bolt':
    case 'bolt_barrage':
    case 'fulmination':
    case 'fulmination_salvo':
    case 'tempest_volley':
    case 'tempest_starfall':
    case 'storm_volley':
    case 'storm_fall':
    case 'barrage':
    case 'bolt':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_bolt_barrage';
    case 'nightlord_comet_verdict':
    case 'nightlord_comet':
    case 'comet_verdict':
    case 'dusk_star':
    case 'dusk_star_fall':
    case 'nightlord_volley':
    case 'nightlord_starfall':
    case 'void_volley':
    case 'void_fall':
    case 'comet':
    case 'verdict':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_comet_verdict';
    default:
      return null;
  }
}

/** Normalize canonical and alias starfall volley element filter tokens into a `VolleyElementFilter` (or `null`). */
export function normalizeVolleyElementFilter(
  raw: string | null | undefined,
): VolleyElementFilter | null {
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
    case 'lance':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'icicle':
    case 'hail':
    case 'rime':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'bolt':
    case 'wind':
    case 'thunder':
    case 'lightning':
    case 'barrage':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'comet':
    case 'eclipse':
    case 'dusk':
    case 'verdict':
    case 'shadow':
    case 'abyssal':
      return 'void';
    default:
      return null;
  }
}

function collectConsecratedArchways(
  consecratedIds: SanctuaryArchwaysInput['consecratedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryArchwayKind> {
  const result = new Set<SanctuaryArchwayKind>();
  if (consecratedIds) {
    for (const raw of consecratedIds) {
      const id = normalizeSanctuaryArchwayId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('beacon:all')) {
    for (const id of SANCTUARY_ARCHWAY_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_ARCHWAY_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_ARCHWAY_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryArchwayId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryArchwayConsecrated(
  spec: SanctuaryArchwaySpec,
  flags: ReadonlySet<string>,
  explicitArchways: ReadonlySet<SanctuaryArchwayKind>,
): boolean {
  if (explicitArchways.has(spec.id)) return true;
  for (const f of spec.consecratedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredVolleys(
  masteredIds: StarfallVolleysInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<StarfallVolleyKind> {
  const result = new Set<StarfallVolleyKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeStarfallVolleyId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('beacon:all')) {
    for (const id of STARFALL_VOLLEY_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of STARFALL_VOLLEY_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of STARFALL_VOLLEY_IDS) result.add(id);
      } else {
        const id = normalizeStarfallVolleyId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isStarfallVolleyMastered(
  spec: StarfallVolleySpec,
  flags: ReadonlySet<string>,
  explicitVolleys: ReadonlySet<StarfallVolleyKind>,
): boolean {
  if (explicitVolleys.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_ARCHWAY_FILTER: ArchwayFilter = 'all';
const DEFAULT_SELECTED_ARCHWAY_ID: SanctuaryArchwayKind | null = null;
const DEFAULT_VOLLEY_FILTER: VolleyElementFilter = 'all';
const DEFAULT_SELECTED_VOLLEY_ID: StarfallVolleyKind | null = null;

let storeArchwayFilter: ArchwayFilter = DEFAULT_ARCHWAY_FILTER;
let storeSelectedArchwayId: SanctuaryArchwayKind | null = DEFAULT_SELECTED_ARCHWAY_ID;
let storeVolleyFilter: VolleyElementFilter = DEFAULT_VOLLEY_FILTER;
let storeSelectedVolleyId: StarfallVolleyKind | null = DEFAULT_SELECTED_VOLLEY_ID;
let archwaysVolleysRev = 0;

/** Snapshot of the current module-level Sanctuary Memorial Archways & Starfall Volley Combat Arts store state. */
export function getArchwaysVolleysState(): ArchwaysVolleysStoreState {
  return {
    archwayFilter: storeArchwayFilter,
    selectedArchwayId: storeSelectedArchwayId,
    volleyFilter: storeVolleyFilter,
    selectedVolleyId: storeSelectedVolleyId,
  };
}

/** Update the active sanctuary archway raised/dormant filter in the module store. */
export function setArchwayFilter(f: ArchwayFilter): void {
  const normalized = normalizeArchwayFilter(f);
  if (!normalized || storeArchwayFilter === normalized) return;
  storeArchwayFilter = normalized;
  archwaysVolleysRev++;
}

/** Select a sanctuary memorial archway in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSanctuaryArchway(id: SanctuaryArchwayKind | null): void {
  if (id === null) {
    if (storeSelectedArchwayId === null) return;
    storeSelectedArchwayId = null;
    archwaysVolleysRev++;
    return;
  }
  const normalized = normalizeSanctuaryArchwayId(id);
  if (!normalized) return;
  storeSelectedArchwayId = storeSelectedArchwayId === normalized ? null : normalized;
  archwaysVolleysRev++;
}

/** Update the active starfall volley element filter in the module store. */
export function setVolleyFilter(el: VolleyElementFilter): void {
  const normalized = normalizeVolleyElementFilter(el);
  if (!normalized || storeVolleyFilter === normalized) return;
  storeVolleyFilter = normalized;
  archwaysVolleysRev++;
}

/** Select a starfall volley combat art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectStarfallVolley(id: StarfallVolleyKind | null): void {
  if (id === null) {
    if (storeSelectedVolleyId === null) return;
    storeSelectedVolleyId = null;
    archwaysVolleysRev++;
    return;
  }
  const normalized = normalizeStarfallVolleyId(id);
  if (!normalized) return;
  storeSelectedVolleyId = storeSelectedVolleyId === normalized ? null : normalized;
  archwaysVolleysRev++;
}

/** Reset the Sanctuary Memorial Archways & Starfall Volley Combat Arts module store back to initial defaults. */
export function resetArchwaysVolleysState(): void {
  const changed =
    storeArchwayFilter !== DEFAULT_ARCHWAY_FILTER ||
    storeSelectedArchwayId !== DEFAULT_SELECTED_ARCHWAY_ID ||
    storeVolleyFilter !== DEFAULT_VOLLEY_FILTER ||
    storeSelectedVolleyId !== DEFAULT_SELECTED_VOLLEY_ID;
  storeArchwayFilter = DEFAULT_ARCHWAY_FILTER;
  storeSelectedArchwayId = DEFAULT_SELECTED_ARCHWAY_ID;
  storeVolleyFilter = DEFAULT_VOLLEY_FILTER;
  storeSelectedVolleyId = DEFAULT_SELECTED_VOLLEY_ID;
  if (changed) archwaysVolleysRev++;
}

/** Monotonic revision counter bumped whenever archway filter, archway selection, volley filter, or volley selection changes. */
export function getArchwaysVolleysRev(): number {
  return archwaysVolleysRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-archway Sanctuary Memorial Archways view-model. */
export function sanctuaryArchwaysModel(
  input: SanctuaryArchwaysInput = {},
): SanctuaryArchwaysModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: ArchwayFilter =
    input.filter !== undefined
      ? (normalizeArchwayFilter(input.filter) ?? DEFAULT_ARCHWAY_FILTER)
      : storeArchwayFilter;
  const filter = activeFilter;
  const selectedArchwayId: SanctuaryArchwayKind | null =
    input.selectedArchwayId !== undefined
      ? normalizeSanctuaryArchwayId(input.selectedArchwayId)
      : storeSelectedArchwayId;

  const explicitArchways = collectConsecratedArchways(input.consecratedIds, flags);

  const consecratedWord = t('ui.books:bc_ar_cons', capWord('raised'));
  const dormantWord = t('ui.books:bc_ar_dorm', capWord('dormant'));
  const selectedWord = t('ui.books:bc_ar_sel', capWord('focused'));
  const pickWord = t('ui.books:bc_ar_pick', capWord('select'));

  let consecratedCount = 0;

  const all: readonly SanctuaryArchwayEntryModel[] = SANCTUARY_ARCHWAY_SPECS.map((spec) => {
    const consecrated = isSanctuaryArchwayConsecrated(spec, flags, explicitArchways);
    if (consecrated) consecratedCount++;
    const selected = spec.id === selectedArchwayId;

    return {
      id: spec.id,
      name: t('ui.books:bc_ar_n.' + spec.id, titleWords(spec.nameToken)),
      pathLabel: t('ui.books:bc_ar_p.' + spec.id, titleWords(spec.pathToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:bc_ar_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:bc_ar_a.' + spec.id, phraseWords(spec.auraToken)),
      consecrated,
      statusLabel: consecrated ? consecratedWord : dormantWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly SanctuaryArchwayEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'consecrated'
        ? all.filter((entry) => entry.consecrated)
        : all.filter((entry) => !entry.consecrated);

  const totalCount = SANCTUARY_ARCHWAY_SPECS.length;
  const rawTally = `${consecratedCount}/${totalCount}`;
  const shortTally = t('ui.books:bc_ar_short', rawTally, { n: consecratedCount });
  const tallyText = t('ui.books:bc_ar_tally', rawTally, { n: consecratedCount });

  const onFilter =
    input.onFilter ??
    ((f: ArchwayFilter) => {
      setArchwayFilter(f);
    });

  const onSelectArchway =
    input.onSelectArchway ??
    ((id: SanctuaryArchwayKind) => {
      selectSanctuaryArchway(id);
    });

  return {
    filter,
    all,
    entries,
    consecratedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedArchwayId,
    onFilter,
    onSelectArchway,
  };
}

/** Build the pure 4-volley Starfall Volley Combat Arts Codex view-model. */
export function starfallVolleysModel(input: StarfallVolleysInput = {}): StarfallVolleysModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: VolleyElementFilter =
    input.elementFilter !== undefined
      ? (normalizeVolleyElementFilter(input.elementFilter) ?? DEFAULT_VOLLEY_FILTER)
      : storeVolleyFilter;
  const selectedVolleyId: StarfallVolleyKind | null =
    input.selectedVolleyId !== undefined
      ? normalizeStarfallVolleyId(input.selectedVolleyId)
      : storeSelectedVolleyId;

  const explicitVolleys = collectMasteredVolleys(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly StarfallVolleyEntryModel[] = STARFALL_VOLLEY_SPECS.map((spec) => {
    const mastered = isStarfallVolleyMastered(spec, flags, explicitVolleys);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedVolleyId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:bc_vl_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:bc_vl_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      volleyTag: t('ui.books:bc_vl_t.' + spec.id, titleWords(spec.tagToken)),
      salvoSummary: t('ui.books:bc_vl_s.' + spec.id, phraseWords(spec.salvoToken)),
      effectSummary: t('ui.books:bc_vl_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly StarfallVolleyEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = STARFALL_VOLLEY_SPECS.length;
  const tallyText = t('ui.books:bc_vl_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: VolleyElementFilter) => {
      setVolleyFilter(el);
    });

  const onSelectVolley =
    input.onSelectVolley ??
    ((id: StarfallVolleyKind) => {
      selectStarfallVolley(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedVolleyId,
    onElementFilter,
    onSelectVolley,
  };
}
