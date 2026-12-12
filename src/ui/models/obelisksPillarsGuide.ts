// Pure view-models and reactive module store for the Covenant Oath-Obelisks (4 sculpted
// solar/glacial/tempest/nightlord oath-obelisks with sworn/dormant progress, site labels,
// aura radii, filter tabs, and inspection focus) and the Elemental Nova-Pillar Combat Arts
// Codex (4 elemental nova pillars with element filters, pillar radii, nova tags, beam/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const COVENANT_OBELISK_IDS = [
  'solar_covenant_obelisk',
  'glacial_oath_pillar',
  'tempest_gale_monolith',
  'nightlord_eclipse_stele',
] as const;
export type CovenantObeliskKind = (typeof COVENANT_OBELISK_IDS)[number];
export type CovenantObeliskId = CovenantObeliskKind;

export const OBELISK_FILTERS = ['all', 'sworn', 'dormant'] as const;
export type ObeliskFilter = (typeof OBELISK_FILTERS)[number];

export const NOVA_PILLAR_IDS = [
  'solar_zenith_column',
  'glacial_spire_eruption',
  'tempest_fulmination_pillar',
  'nightlord_abyssal_pillar',
] as const;
export type NovaPillarKind = (typeof NOVA_PILLAR_IDS)[number];
export type NovaPillarId = NovaPillarKind;

export const PILLAR_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type PillarElementFilter = (typeof PILLAR_ELEMENT_FILTERS)[number];

export type PillarElement = 'solar' | 'frost' | 'storm' | 'void';

export interface CovenantObeliskEntryModel {
  readonly id: CovenantObeliskKind;
  readonly name: string;
  readonly siteLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly sworn: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CovenantObelisksInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly swornIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: ObeliskFilter;
  readonly selectedObeliskId?: CovenantObeliskKind | null;
  readonly onFilter?: (f: ObeliskFilter) => void;
  readonly onSelectObelisk?: (id: CovenantObeliskKind) => void;
}

export interface CovenantObelisksModel {
  readonly filter
    : ObeliskFilter;
  readonly all: readonly CovenantObeliskEntryModel[];
  readonly entries: readonly CovenantObeliskEntryModel[];
  readonly swornCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedObeliskId: CovenantObeliskKind | null;
  readonly onFilter: (f: ObeliskFilter) => void;
  readonly onSelectObelisk: (id: CovenantObeliskKind) => void;
}

export interface NovaPillarEntryModel {
  readonly id: NovaPillarKind;
  readonly element: PillarElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly novaTag: string;
  readonly beamSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface NovaPillarsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: PillarElementFilter;
  readonly selectedPillarId?: NovaPillarKind | null;
  readonly onElementFilter?: (el: PillarElementFilter) => void;
  readonly onSelectPillar?: (id: NovaPillarKind) => void;
}

export interface NovaPillarsModel {
  readonly elementFilter: PillarElementFilter;
  readonly all: readonly NovaPillarEntryModel[];
  readonly entries: readonly NovaPillarEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedPillarId: NovaPillarKind | null;
  readonly onElementFilter: (el: PillarElementFilter) => void;
  readonly onSelectPillar: (id: NovaPillarKind) => void;
}

export interface ObelisksPillarsStoreState {
  readonly obeliskFilter: ObeliskFilter;
  readonly selectedObeliskId: CovenantObeliskKind | null;
  readonly pillarFilter: PillarElementFilter;
  readonly selectedPillarId: NovaPillarKind | null;
}

interface CovenantObeliskSpec {
  readonly id: CovenantObeliskKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly siteToken: string;
  readonly auraToken: string;
  readonly swornFlags: readonly string[];
}

interface NovaPillarSpec {
  readonly id: NovaPillarKind;
  readonly element: PillarElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly beamToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const COVENANT_OBELISK_SPECS: readonly CovenantObeliskSpec[] = [
  {
    id: 'solar_covenant_obelisk',
    auraRadiusM: 22,
    accent: 'ember.hi',
    nameToken: 'solar_obelisk',
    siteToken: 'dawn_crossing',
    auraToken: 'sun-pact_steadfast_ward',
    swornFlags: [
      'obelisk:solar_covenant_obelisk',
      'covenant_obelisk:solar_covenant_obelisk',
      'oath_obelisk:solar_covenant_obelisk',
      'obelisk_sworn:solar_covenant_obelisk',
      'obelisk_solar_covenant_obelisk',
      'covenant_obelisk_solar_covenant_obelisk',
      'covenant_obelisk_dawn',
      'covenant_obelisk_solar',
      'covenant_obelisk_covenant',
      'solar_covenant_obelisk',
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
    id: 'glacial_oath_pillar',
    auraRadiusM: 18,
    accent: 'cyan.lt',
    nameToken: 'oath_pillar',
    siteToken: 'frost_reach',
    auraToken: 'rime-pact_poise_anchor',
    swornFlags: [
      'obelisk:glacial_oath_pillar',
      'covenant_obelisk:glacial_oath_pillar',
      'oath_obelisk:glacial_oath_pillar',
      'obelisk_sworn:glacial_oath_pillar',
      'obelisk_glacial_oath_pillar',
      'covenant_obelisk_glacial_oath_pillar',
      'covenant_obelisk_glacial',
      'covenant_obelisk_frost',
      'covenant_obelisk_oath',
      'glacial_oath_pillar',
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
    id: 'tempest_gale_monolith',
    auraRadiusM: 24,
    accent: 'arm.lt',
    nameToken: 'gale_monolith',
    siteToken: 'sky_crest',
    auraToken: 'gale-pact_stride_boost',
    swornFlags: [
      'obelisk:tempest_gale_monolith',
      'covenant_obelisk:tempest_gale_monolith',
      'oath_obelisk:tempest_gale_monolith',
      'obelisk_sworn:tempest_gale_monolith',
      'obelisk_tempest_gale_monolith',
      'covenant_obelisk_tempest_gale_monolith',
      'covenant_obelisk_tempest',
      'covenant_obelisk_storm',
      'covenant_obelisk_gale',
      'covenant_obelisk_monolith',
      'tempest_gale_monolith',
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
    id: 'nightlord_eclipse_stele',
    auraRadiusM: 20,
    accent: 'violet.lt',
    nameToken: 'eclipse_stele',
    siteToken: 'hollow_edge',
    auraToken: 'dusk-pact_focus_tether',
    swornFlags: [
      'obelisk:nightlord_eclipse_stele',
      'covenant_obelisk:nightlord_eclipse_stele',
      'oath_obelisk:nightlord_eclipse_stele',
      'obelisk_sworn:nightlord_eclipse_stele',
      'obelisk_nightlord_eclipse_stele',
      'covenant_obelisk_nightlord_eclipse_stele',
      'covenant_obelisk_nightlord',
      'covenant_obelisk_void',
      'covenant_obelisk_eclipse',
      'covenant_obelisk_stele',
      'covenant_obelisk_dusk',
      'nightlord_eclipse_stele',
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

const NOVA_PILLAR_SPECS: readonly NovaPillarSpec[] = [
  {
    id: 'solar_zenith_column',
    element: 'solar',
    radiusM: 6.5,
    accent: 'ember.hi',
    nameToken: 'zenith_column',
    tagToken: 'solar_nova',
    beamToken: 'sun-spire_beam',
    effectToken: 'solar_beam_burn__stagger',
    masteredFlags: [
      'pillar:solar_zenith_column',
      'nova:solar_zenith_column',
      'nova_pillar:solar_zenith_column',
      'pillar_mastered:solar_zenith_column',
      'pillar_solar_zenith_column',
      'nova_pillar_solar_zenith_column',
      'nova_pillar_solar',
      'nova_pillar_zenith',
      'solar_zenith_column',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_spire_eruption',
    element: 'frost',
    radiusM: 6,
    accent: 'cyan.lt',
    nameToken: 'spire_eruption',
    tagToken: 'frost_nova',
    beamToken: 'ice_column_thrust',
    effectToken: 'frost_erupt_lift__chill',
    masteredFlags: [
      'pillar:glacial_spire_eruption',
      'nova:glacial_spire_eruption',
      'nova_pillar:glacial_spire_eruption',
      'pillar_mastered:glacial_spire_eruption',
      'pillar_glacial_spire_eruption',
      'nova_pillar_glacial_spire_eruption',
      'nova_pillar_frost',
      'nova_pillar_glacial',
      'nova_pillar_spire',
      'glacial_spire_eruption',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_fulmination_pillar',
    element: 'storm',
    radiusM: 7.5,
    accent: 'arm.lt',
    nameToken: 'storm_pillar',
    tagToken: 'storm_nova',
    beamToken: 'storm-sky_lance',
    effectToken: 'sky_shock_lance__armour_rend',
    masteredFlags: [
      'pillar:tempest_fulmination_pillar',
      'nova:tempest_fulmination_pillar',
      'nova_pillar:tempest_fulmination_pillar',
      'pillar_mastered:tempest_fulmination_pillar',
      'pillar_tempest_fulmination_pillar',
      'nova_pillar_tempest_fulmination_pillar',
      'nova_pillar_storm',
      'nova_pillar_tempest',
      'nova_pillar_fulmination',
      'tempest_fulmination_pillar',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_abyssal_pillar',
    element: 'void',
    radiusM: 8,
    accent: 'violet.lt',
    nameToken: 'abyssal_pillar',
    tagToken: 'void_nova',
    beamToken: 'void-eclipse_arc',
    effectToken: 'void_gravity_crush__break',
    masteredFlags: [
      'pillar:nightlord_abyssal_pillar',
      'nova:nightlord_abyssal_pillar',
      'nova_pillar:nightlord_abyssal_pillar',
      'pillar_mastered:nightlord_abyssal_pillar',
      'pillar_nightlord_abyssal_pillar',
      'nova_pillar_nightlord_abyssal_pillar',
      'nova_pillar_void',
      'nova_pillar_nightlord',
      'nova_pillar_abyssal',
      'nightlord_abyssal_pillar',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const COVENANT_OBELISK_FLAG_PREFIXES = [
  'obelisk_sworn:',
  'obelisk_pledged:',
  'covenant_obelisk:',
  'covenant_obelisk_',
  'oath_obelisk:',
  'oath_obelisk_',
  'sworn_obelisk:',
  'obelisk:',
  'obelisk_',
  'pact:',
  'eclipse:',
] as const;
const NOVA_PILLAR_FLAG_PREFIXES = [
  'pillar_mastered:',
  'nova_pillar:',
  'nova_pillar_',
  'nova_art:',
  'nova_art_',
  'nova:',
  'nova_',
  'pillar:',
  'pillar_',
  'column:',
  'eclipse:',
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

/** Normalize canonical and alias covenant oath-obelisk IDs into a `CovenantObeliskKind` (or `null`). */
export function normalizeCovenantObeliskId(
  raw: string | null | undefined,
): CovenantObeliskKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_covenant_obelisk':
    case 'solar_covenant':
    case 'covenant_obelisk':
    case 'covenant':
    case 'solar_obelisk':
    case 'dawn_obelisk':
    case 'sun_obelisk':
    case 'dawn_crossing':
    case 'crossing':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_covenant_obelisk';
    case 'glacial_oath_pillar':
    case 'glacial_oath':
    case 'oath_pillar':
    case 'glacial_pillar':
    case 'frost_pillar':
    case 'glacial_obelisk':
    case 'frost_obelisk':
    case 'frost_reach':
    case 'reach':
    case 'oath':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_oath_pillar';
    case 'tempest_gale_monolith':
    case 'tempest_gale':
    case 'gale_monolith':
    case 'tempest_monolith':
    case 'storm_monolith':
    case 'monolith':
    case 'tempest_obelisk':
    case 'storm_obelisk':
    case 'sky_crest':
    case 'crest':
    case 'gale':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_gale_monolith';
    case 'nightlord_eclipse_stele':
    case 'nightlord_eclipse':
    case 'eclipse_stele':
    case 'nightlord_stele':
    case 'void_stele':
    case 'dusk_stele':
    case 'stele':
    case 'nightlord_obelisk':
    case 'void_obelisk':
    case 'eclipse_obelisk':
    case 'hollow_edge':
    case 'edge':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_eclipse_stele';
    default:
      return null;
  }
}

/** Normalize canonical and alias covenant obelisk filter tokens into an `ObeliskFilter` (or `null`). */
export function normalizeObeliskFilter(raw: string | null | undefined): ObeliskFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'sworn':
    case 'pledged':
    case 'bound':
    case 'active':
    case 'open':
    case 'lit':
    case 'awake':
    case 'ready':
    case 'built':
      return 'sworn';
    case 'dormant':
    case 'unsworn':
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
    case 'unbound':
      return 'dormant';
    default:
      return null;
  }
}

/** Normalize canonical and alias elemental nova-pillar combat art IDs into a `NovaPillarKind` (or `null`). */
export function normalizeNovaPillarId(
  raw: string | null | undefined,
): NovaPillarKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_zenith_column':
    case 'solar_zenith':
    case 'zenith_column':
    case 'sun_spire_beam':
    case 'sun_beam':
    case 'solar_beam':
    case 'solar_pillar':
    case 'solar_column':
    case 'solar_nova':
    case 'zenith':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_zenith_column';
    case 'glacial_spire_eruption':
    case 'glacial_spire':
    case 'spire_eruption':
    case 'cryo_column':
    case 'ice_column_thrust':
    case 'ice_column':
    case 'glacial_pillar_art':
    case 'glacial_column':
    case 'frost_pillar_art':
    case 'frost_nova':
    case 'eruption':
    case 'spire':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_spire_eruption';
    case 'tempest_fulmination_pillar':
    case 'tempest_fulmination':
    case 'fulmination_pillar':
    case 'storm_pillar':
    case 'thunder_lance':
    case 'storm_sky_lance':
    case 'tempest_pillar':
    case 'storm_nova':
    case 'fulmination':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_fulmination_pillar';
    case 'nightlord_abyssal_pillar':
    case 'nightlord_abyssal':
    case 'abyssal_pillar':
    case 'void_spire':
    case 'void_pillar':
    case 'void_eclipse_arc':
    case 'nightlord_pillar':
    case 'void_nova':
    case 'abyssal':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_abyssal_pillar';
    default:
      return null;
  }
}

/** Normalize canonical and alias nova-pillar element filter tokens into a `PillarElementFilter` (or `null`). */
export function normalizePillarElementFilter(
  raw: string | null | undefined,
): PillarElementFilter | null {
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
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
    case 'spire':
    case 'eruption':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'thunder':
    case 'fulmination':
    case 'wind':
    case 'lightning':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'abyssal':
    case 'eclipse':
    case 'dusk':
    case 'shadow':
      return 'void';
    default:
      return null;
  }
}

function collectSwornObelisks(
  swornIds: CovenantObelisksInput['swornIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CovenantObeliskKind> {
  const result = new Set<CovenantObeliskKind>();
  if (swornIds) {
    for (const raw of swornIds) {
      const id = normalizeCovenantObeliskId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('eclipse:all') || flags.has('obelisk:all')) {
    for (const id of COVENANT_OBELISK_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of COVENANT_OBELISK_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of COVENANT_OBELISK_IDS) result.add(id);
      } else {
        const id = normalizeCovenantObeliskId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCovenantObeliskSworn(
  spec: CovenantObeliskSpec,
  flags: ReadonlySet<string>,
  explicitObelisks: ReadonlySet<CovenantObeliskKind>,
): boolean {
  if (explicitObelisks.has(spec.id)) return true;
  for (const f of spec.swornFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredPillars(
  masteredIds: NovaPillarsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<NovaPillarKind> {
  const result = new Set<NovaPillarKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeNovaPillarId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('eclipse:all') || flags.has('pillar:all') || flags.has('nova:all')) {
    for (const id of NOVA_PILLAR_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of NOVA_PILLAR_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of NOVA_PILLAR_IDS) result.add(id);
      } else {
        const id = normalizeNovaPillarId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isNovaPillarMastered(
  spec: NovaPillarSpec,
  flags: ReadonlySet<string>,
  explicitPillars: ReadonlySet<NovaPillarKind>,
): boolean {
  if (explicitPillars.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_OBELISK_FILTER: ObeliskFilter = 'all';
const DEFAULT_SELECTED_OBELISK_ID: CovenantObeliskKind | null = null;
const DEFAULT_PILLAR_FILTER: PillarElementFilter = 'all';
const DEFAULT_SELECTED_PILLAR_ID: NovaPillarKind | null = null;

let storeObeliskFilter: ObeliskFilter = DEFAULT_OBELISK_FILTER;
let storeSelectedObeliskId: CovenantObeliskKind | null = DEFAULT_SELECTED_OBELISK_ID;
let storePillarFilter: PillarElementFilter = DEFAULT_PILLAR_FILTER;
let storeSelectedPillarId: NovaPillarKind | null = DEFAULT_SELECTED_PILLAR_ID;
let obelisksPillarsRev = 0;

/** Snapshot of the current module-level Covenant Oath-Obelisks & Elemental Nova-Pillar Combat Arts store state. */
export function getObelisksPillarsState(): ObelisksPillarsStoreState {
  return {
    obeliskFilter: storeObeliskFilter,
    selectedObeliskId: storeSelectedObeliskId,
    pillarFilter: storePillarFilter,
    selectedPillarId: storeSelectedPillarId,
  };
}

/** Update the active covenant obelisk sworn/dormant filter in the module store. */
export function setObeliskFilter(f: ObeliskFilter): void {
  const normalized = normalizeObeliskFilter(f);
  if (!normalized || storeObeliskFilter === normalized) return;
  storeObeliskFilter = normalized;
  obelisksPillarsRev++;
}

/** Select a covenant oath-obelisk in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCovenantObelisk(id: CovenantObeliskKind | null): void {
  if (id === null) {
    if (storeSelectedObeliskId === null) return;
    storeSelectedObeliskId = null;
    obelisksPillarsRev++;
    return;
  }
  const normalized = normalizeCovenantObeliskId(id);
  if (!normalized) return;
  storeSelectedObeliskId = storeSelectedObeliskId === normalized ? null : normalized;
  obelisksPillarsRev++;
}

/** Update the active nova-pillar element filter in the module store. */
export function setPillarFilter(el: PillarElementFilter): void {
  const normalized = normalizePillarElementFilter(el);
  if (!normalized || storePillarFilter === normalized) return;
  storePillarFilter = normalized;
  obelisksPillarsRev++;
}

/** Select an elemental nova-pillar combat art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectNovaPillar(id: NovaPillarKind | null): void {
  if (id === null) {
    if (storeSelectedPillarId === null) return;
    storeSelectedPillarId = null;
    obelisksPillarsRev++;
    return;
  }
  const normalized = normalizeNovaPillarId(id);
  if (!normalized) return;
  storeSelectedPillarId = storeSelectedPillarId === normalized ? null : normalized;
  obelisksPillarsRev++;
}

/** Reset the Covenant Oath-Obelisks & Elemental Nova-Pillar Combat Arts module store back to initial defaults. */
export function resetObelisksPillarsState(): void {
  const changed =
    storeObeliskFilter !== DEFAULT_OBELISK_FILTER ||
    storeSelectedObeliskId !== DEFAULT_SELECTED_OBELISK_ID ||
    storePillarFilter !== DEFAULT_PILLAR_FILTER ||
    storeSelectedPillarId !== DEFAULT_SELECTED_PILLAR_ID;
  storeObeliskFilter = DEFAULT_OBELISK_FILTER;
  storeSelectedObeliskId = DEFAULT_SELECTED_OBELISK_ID;
  storePillarFilter = DEFAULT_PILLAR_FILTER;
  storeSelectedPillarId = DEFAULT_SELECTED_PILLAR_ID;
  if (changed) obelisksPillarsRev++;
}

/** Monotonic revision counter bumped whenever obelisk filter, obelisk selection, pillar filter, or pillar selection changes. */
export function getObelisksPillarsRev(): number {
  return obelisksPillarsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-obelisk Covenant Oath-Obelisks view-model. */
export function covenantObelisksModel(
  input: CovenantObelisksInput = {},
): CovenantObelisksModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: ObeliskFilter =
    input.filter !== undefined
      ? (normalizeObeliskFilter(input.filter) ?? DEFAULT_OBELISK_FILTER)
      : storeObeliskFilter;
  const filter = activeFilter;
  const selectedObeliskId: CovenantObeliskKind | null =
    input.selectedObeliskId !== undefined
      ? normalizeCovenantObeliskId(input.selectedObeliskId)
      : storeSelectedObeliskId;

  const explicitObelisks = collectSwornObelisks(input.swornIds, flags);

  const swornWord = t('ui.books:ec_ob_sworn', capWord('sworn'));
  const dormantWord = t('ui.books:ec_ob_dorm', capWord('dormant'));
  const selectedWord = t('ui.books:ec_ob_sel', capWord('focused'));
  const pickWord = t('ui.books:ec_ob_pick', capWord('select'));

  let swornCount = 0;

  const all: readonly CovenantObeliskEntryModel[] = COVENANT_OBELISK_SPECS.map((spec) => {
    const sworn = isCovenantObeliskSworn(spec, flags, explicitObelisks);
    if (sworn) swornCount++;
    const selected = spec.id === selectedObeliskId;

    return {
      id: spec.id,
      name: t('ui.books:ec_ob_n.' + spec.id, titleWords(spec.nameToken)),
      siteLabel: t('ui.books:ec_ob_s.' + spec.id, titleWords(spec.siteToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:ec_ob_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:ec_ob_a.' + spec.id, phraseWords(spec.auraToken)),
      sworn,
      statusLabel: sworn ? swornWord : dormantWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly CovenantObeliskEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'sworn'
        ? all.filter((entry) => entry.sworn)
        : all.filter((entry) => !entry.sworn);

  const totalCount = COVENANT_OBELISK_SPECS.length;
  const rawTally = `${swornCount}/${totalCount}`;
  const shortTally = t('ui.books:ec_ob_short', rawTally, { n: swornCount });
  const tallyText = t('ui.books:ec_ob_tally', rawTally, { n: swornCount });

  const onFilter =
    input.onFilter ??
    ((f: ObeliskFilter) => {
      setObeliskFilter(f);
    });

  const onSelectObelisk =
    input.onSelectObelisk ??
    ((id: CovenantObeliskKind) => {
      selectCovenantObelisk(id);
    });

  return {
    filter,
    all,
    entries,
    swornCount,
    totalCount,
    shortTally,
    tallyText,
    selectedObeliskId,
    onFilter,
    onSelectObelisk,
  };
}

/** Build the pure 4-pillar Elemental Nova-Pillar Combat Arts Codex view-model. */
export function novaPillarsModel(input: NovaPillarsInput = {}): NovaPillarsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: PillarElementFilter =
    input.elementFilter !== undefined
      ? (normalizePillarElementFilter(input.elementFilter) ?? DEFAULT_PILLAR_FILTER)
      : storePillarFilter;
  const selectedPillarId: NovaPillarKind | null =
    input.selectedPillarId !== undefined
      ? normalizeNovaPillarId(input.selectedPillarId)
      : storeSelectedPillarId;

  const explicitPillars = collectMasteredPillars(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly NovaPillarEntryModel[] = NOVA_PILLAR_SPECS.map((spec) => {
    const mastered = isNovaPillarMastered(spec, flags, explicitPillars);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedPillarId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:ec_np_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:ec_np_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      novaTag: t('ui.books:ec_np_t.' + spec.id, titleWords(spec.tagToken)),
      beamSummary: t('ui.books:ec_np_b.' + spec.id, phraseWords(spec.beamToken)),
      effectSummary: t('ui.books:ec_np_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly NovaPillarEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = NOVA_PILLAR_SPECS.length;
  const tallyText = t('ui.books:ec_np_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: PillarElementFilter) => {
      setPillarFilter(el);
    });

  const onSelectPillar =
    input.onSelectPillar ??
    ((id: NovaPillarKind) => {
      selectNovaPillar(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedPillarId,
    onElementFilter,
    onSelectPillar,
  };
}
