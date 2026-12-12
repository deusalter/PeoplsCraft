// Pure view-models and reactive module store for the Sanctuary Orreries (4 sculpted
// solar/glacial/tempest/nightlord orreries with aligned/dormant progress, site labels,
// aura radii, filter tabs, and inspection focus) and the Elemental Sovereign-Halo Arts Codex
// (4 elemental sovereign-halo arts with element filters, halo radii, halo tags, crown/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_ORRERY_IDS = [
  'solar_helios_orrery',
  'glacial_frost_orrery',
  'tempest_gale_orrery',
  'nightlord_eclipse_orrery',
] as const;
export type SanctuaryOrreryKind = (typeof SANCTUARY_ORRERY_IDS)[number];
export type SanctuaryOrreryId = SanctuaryOrreryKind;

export const ORRERY_FILTERS = ['all', 'aligned', 'dormant'] as const;
export type OrreryFilter = (typeof ORRERY_FILTERS)[number];

export const SOVEREIGN_HALO_IDS = [
  'solar_corona_halo',
  'glacial_borealis_halo',
  'tempest_cyclone_halo',
  'nightlord_umbral_halo',
] as const;
export type SovereignHaloKind = (typeof SOVEREIGN_HALO_IDS)[number];
export type SovereignHaloId = SovereignHaloKind;

export const HALO_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type HaloElementFilter = (typeof HALO_ELEMENT_FILTERS)[number];

export type HaloElement = 'solar' | 'frost' | 'storm' | 'void';

export interface SanctuaryOrreryEntryModel {
  readonly id: SanctuaryOrreryKind;
  readonly name: string;
  readonly siteLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly aligned: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SanctuaryOrreriesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly alignedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: OrreryFilter;
  readonly selectedOrreryId?: SanctuaryOrreryKind | null;
  readonly onFilter?: (f: OrreryFilter) => void;
  readonly onSelectOrrery?: (id: SanctuaryOrreryKind) => void;
}

export interface SanctuaryOrreriesModel {
  readonly filter
    : OrreryFilter;
  readonly all: readonly SanctuaryOrreryEntryModel[];
  readonly entries: readonly SanctuaryOrreryEntryModel[];
  readonly alignedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedOrreryId: SanctuaryOrreryKind | null;
  readonly onFilter: (f: OrreryFilter) => void;
  readonly onSelectOrrery: (id: SanctuaryOrreryKind) => void;
}

export interface SovereignHaloEntryModel {
  readonly id: SovereignHaloKind;
  readonly element: HaloElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly haloTag: string;
  readonly crownSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface SovereignHalosInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: HaloElementFilter;
  readonly selectedHaloId?: SovereignHaloKind | null;
  readonly onElementFilter?: (el: HaloElementFilter) => void;
  readonly onSelectHalo?: (id: SovereignHaloKind) => void;
}

export interface SovereignHalosModel {
  readonly elementFilter: HaloElementFilter;
  readonly all: readonly SovereignHaloEntryModel[];
  readonly entries: readonly SovereignHaloEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedHaloId: SovereignHaloKind | null;
  readonly onElementFilter: (el: HaloElementFilter) => void;
  readonly onSelectHalo: (id: SovereignHaloKind) => void;
}

export interface OrreriesHalosStoreState {
  readonly orreryFilter: OrreryFilter;
  readonly selectedOrreryId: SanctuaryOrreryKind | null;
  readonly haloFilter: HaloElementFilter;
  readonly selectedHaloId: SovereignHaloKind | null;
}

interface SanctuaryOrrerySpec {
  readonly id: SanctuaryOrreryKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly siteToken: string;
  readonly auraToken: string;
  readonly alignedFlags: readonly string[];
}

interface SovereignHaloSpec {
  readonly id: SovereignHaloKind;
  readonly element: HaloElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly crownToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_ORRERY_SPECS: readonly SanctuaryOrrerySpec[] = [
  {
    id: 'solar_helios_orrery',
    auraRadiusM: 22,
    accent: 'ember.hi',
    nameToken: 'helios_orrery',
    siteToken: 'dawn_crossing',
    auraToken: 'sun-sphere_ward_aura',
    alignedFlags: [
      'orrery:solar_helios_orrery',
      'sanctuary_orrery:solar_helios_orrery',
      'astrolabe:solar_helios_orrery',
      'orrery_aligned:solar_helios_orrery',
      'orrery_solar_helios_orrery',
      'sanctuary_orrery_solar_helios_orrery',
      'sanctuary_orrery_dawn',
      'sanctuary_orrery_solar',
      'sanctuary_orrery_helios',
      'solar_helios_orrery',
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
    id: 'glacial_frost_orrery',
    auraRadiusM: 20,
    accent: 'cyan.lt',
    nameToken: 'frost_orrery',
    siteToken: 'frost_reach',
    auraToken: 'rime-orbit_focus_aura',
    alignedFlags: [
      'orrery:glacial_frost_orrery',
      'sanctuary_orrery:glacial_frost_orrery',
      'astrolabe:glacial_frost_orrery',
      'orrery_aligned:glacial_frost_orrery',
      'orrery_glacial_frost_orrery',
      'sanctuary_orrery_glacial_frost_orrery',
      'sanctuary_orrery_glacial',
      'sanctuary_orrery_frost',
      'sanctuary_orrery_reach',
      'glacial_frost_orrery',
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
    id: 'tempest_gale_orrery',
    auraRadiusM: 24,
    accent: 'arm.lt',
    nameToken: 'gale_orrery',
    siteToken: 'sky_crest',
    auraToken: 'gale-ring_haste_aura',
    alignedFlags: [
      'orrery:tempest_gale_orrery',
      'sanctuary_orrery:tempest_gale_orrery',
      'astrolabe:tempest_gale_orrery',
      'orrery_aligned:tempest_gale_orrery',
      'orrery_tempest_gale_orrery',
      'sanctuary_orrery_tempest_gale_orrery',
      'sanctuary_orrery_tempest',
      'sanctuary_orrery_storm',
      'sanctuary_orrery_gale',
      'tempest_gale_orrery',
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
    id: 'nightlord_eclipse_orrery',
    auraRadiusM: 26,
    accent: 'violet.lt',
    nameToken: 'eclipse_orrery',
    siteToken: 'hollow_edge',
    auraToken: 'dusk-axis_anchor_aura',
    alignedFlags: [
      'orrery:nightlord_eclipse_orrery',
      'sanctuary_orrery:nightlord_eclipse_orrery',
      'astrolabe:nightlord_eclipse_orrery',
      'orrery_aligned:nightlord_eclipse_orrery',
      'orrery_nightlord_eclipse_orrery',
      'sanctuary_orrery_nightlord_eclipse_orrery',
      'sanctuary_orrery_nightlord',
      'sanctuary_orrery_void',
      'sanctuary_orrery_eclipse',
      'sanctuary_orrery_dusk',
      'nightlord_eclipse_orrery',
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

const SOVEREIGN_HALO_SPECS: readonly SovereignHaloSpec[] = [
  {
    id: 'solar_corona_halo',
    element: 'solar',
    radiusM: 6,
    accent: 'ember.hi',
    nameToken: 'corona_halo',
    tagToken: 'solar_halo',
    crownToken: 'sunfire_crown',
    effectToken: 'sun_burn__poise_bolster',
    masteredFlags: [
      'halo:solar_corona_halo',
      'sovereign_halo:solar_corona_halo',
      'halo_art:solar_corona_halo',
      'halo_mastered:solar_corona_halo',
      'halo_solar_corona_halo',
      'sovereign_halo_solar_corona_halo',
      'sovereign_halo_solar',
      'sovereign_halo_corona',
      'solar_corona_halo',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_borealis_halo',
    element: 'frost',
    radiusM: 5.5,
    accent: 'cyan.lt',
    nameToken: 'borealis_halo',
    tagToken: 'frost_halo',
    crownToken: 'prism_wreath',
    effectToken: 'cryo_chill__frost_ward',
    masteredFlags: [
      'halo:glacial_borealis_halo',
      'sovereign_halo:glacial_borealis_halo',
      'halo_art:glacial_borealis_halo',
      'halo_mastered:glacial_borealis_halo',
      'halo_glacial_borealis_halo',
      'sovereign_halo_glacial_borealis_halo',
      'sovereign_halo_frost',
      'sovereign_halo_glacial',
      'sovereign_halo_borealis',
      'glacial_borealis_halo',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_cyclone_halo',
    element: 'storm',
    radiusM: 7,
    accent: 'arm.lt',
    nameToken: 'cyclone_halo',
    tagToken: 'storm_halo',
    crownToken: 'arc_coronet',
    effectToken: 'arc_shock__gale_haste',
    masteredFlags: [
      'halo:tempest_cyclone_halo',
      'sovereign_halo:tempest_cyclone_halo',
      'halo_art:tempest_cyclone_halo',
      'halo_mastered:tempest_cyclone_halo',
      'halo_tempest_cyclone_halo',
      'sovereign_halo_tempest_cyclone_halo',
      'sovereign_halo_storm',
      'sovereign_halo_tempest',
      'sovereign_halo_cyclone',
      'tempest_cyclone_halo',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_umbral_halo',
    element: 'void',
    radiusM: 7.5,
    accent: 'violet.lt',
    nameToken: 'umbral_halo',
    tagToken: 'void_halo',
    crownToken: 'eclipse_diadem',
    effectToken: 'armour_rend__void_leech',
    masteredFlags: [
      'halo:nightlord_umbral_halo',
      'sovereign_halo:nightlord_umbral_halo',
      'halo_art:nightlord_umbral_halo',
      'halo_mastered:nightlord_umbral_halo',
      'halo_nightlord_umbral_halo',
      'sovereign_halo_nightlord_umbral_halo',
      'sovereign_halo_void',
      'sovereign_halo_nightlord',
      'sovereign_halo_umbral',
      'sovereign_halo_eclipse',
      'nightlord_umbral_halo',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_ORRERY_FLAG_PREFIXES = [
  'orrery_aligned:',
  'orrery_lit:',
  'sanctuary_orrery:',
  'sanctuary_orrery_',
  'aligned_orrery:',
  'orrery:',
  'orrery_',
  'astrolabe:',
] as const;
const SOVEREIGN_HALO_FLAG_PREFIXES = [
  'halo_mastered:',
  'sovereign_halo:',
  'sovereign_halo_',
  'halo_art:',
  'halo_art_',
  'halo:',
  'halo_',
  'astrolabe:',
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

/** Normalize canonical and alias sanctuary orrery IDs into a `SanctuaryOrreryKind` (or `null`). */
export function normalizeSanctuaryOrreryId(
  raw: string | null | undefined,
): SanctuaryOrreryKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_helios_orrery':
    case 'solar_helios':
    case 'helios_orrery':
    case 'helios':
    case 'solar_orrery':
    case 'dawn_orrery':
    case 'dawn_crossing':
    case 'crossing':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_helios_orrery';
    case 'glacial_frost_orrery':
    case 'glacial_frost':
    case 'frost_orrery':
    case 'glacial_orrery':
    case 'frost_reach':
    case 'reach':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_frost_orrery';
    case 'tempest_gale_orrery':
    case 'tempest_gale':
    case 'gale_orrery':
    case 'tempest_orrery':
    case 'storm_orrery':
    case 'sky_crest':
    case 'crest':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_gale_orrery';
    case 'nightlord_eclipse_orrery':
    case 'nightlord_eclipse':
    case 'eclipse_orrery':
    case 'nightlord_orrery':
    case 'void_orrery':
    case 'dusk_orrery':
    case 'hollow_edge':
    case 'hollow':
    case 'edge':
    case 'eclipse':
    case 'umbral':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'kalanasa':
      return 'nightlord_eclipse_orrery';
    default:
      return null;
  }
}

/** Normalize canonical and alias orrery filter tokens into an `OrreryFilter` (or `null`). */
export function normalizeOrreryFilter(raw: string | null | undefined): OrreryFilter | null {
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
    case 'dormant':
    case 'unlit':
    case 'stilled':
    case 'veiled':
    case 'locked':
    case 'inactive':
    case 'cold':
    case 'dark':
    case 'dimmed':
    case 'idle':
    case 'sealed':
    case 'pending':
      return 'dormant';
    default:
      return null;
  }
}

/** Normalize canonical and alias elemental sovereign-halo art IDs into a `SovereignHaloKind` (or `null`). */
export function normalizeSovereignHaloId(
  raw: string | null | undefined,
): SovereignHaloKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_corona_halo':
    case 'solar_corona':
    case 'corona_halo':
    case 'corona':
    case 'sunfire_crown':
    case 'sunfire':
    case 'solar_halo':
    case 'solar_crown':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'helios':
    case 'ignis':
    case 'luminarch':
      return 'solar_corona_halo';
    case 'glacial_borealis_halo':
    case 'glacial_borealis':
    case 'borealis_halo':
    case 'borealis':
    case 'prism_wreath':
    case 'wreath':
    case 'glacial_halo':
    case 'frost_halo':
    case 'glacial_crown':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_borealis_halo';
    case 'tempest_cyclone_halo':
    case 'tempest_cyclone':
    case 'cyclone_halo':
    case 'cyclone':
    case 'arc_coronet':
    case 'coronet':
    case 'tempest_halo':
    case 'storm_halo':
    case 'gale_halo':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_cyclone_halo';
    case 'nightlord_umbral_halo':
    case 'nightlord_umbral':
    case 'umbral_halo':
    case 'umbral':
    case 'eclipse_diadem':
    case 'diadem':
    case 'nightlord_halo':
    case 'void_halo':
    case 'eclipse_halo':
    case 'nightlord':
    case 'void':
    case 'abyss':
    case 'abyssal':
    case 'eclipse':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_umbral_halo';
    default:
      return null;
  }
}

/** Normalize canonical and alias sovereign-halo element filter tokens into a `HaloElementFilter` (or `null`). */
export function normalizeHaloElementFilter(
  raw: string | null | undefined,
): HaloElementFilter | null {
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
    case 'helios':
    case 'corona':
    case 'sunfire':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'borealis':
    case 'prism':
    case 'rime':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'cyclone':
    case 'wind':
    case 'arc':
    case 'thunder':
    case 'lightning':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'umbral':
    case 'dusk':
    case 'diadem':
    case 'abyssal':
    case 'abyss':
    case 'shadow':
      return 'void';
    default:
      return null;
  }
}

function collectAlignedOrreries(
  alignedIds: SanctuaryOrreriesInput['alignedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryOrreryKind> {
  const result = new Set<SanctuaryOrreryKind>();
  if (alignedIds) {
    for (const raw of alignedIds) {
      const id = normalizeSanctuaryOrreryId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('astrolabe:all') ||
    flags.has('orrery:all') ||
    flags.has('sanctuary_orrery:all')
  ) {
    for (const id of SANCTUARY_ORRERY_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_ORRERY_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_ORRERY_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryOrreryId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryOrreryAligned(
  spec: SanctuaryOrrerySpec,
  flags: ReadonlySet<string>,
  explicitOrreries: ReadonlySet<SanctuaryOrreryKind>,
): boolean {
  if (explicitOrreries.has(spec.id)) return true;
  for (const f of spec.alignedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredHalos(
  masteredIds: SovereignHalosInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SovereignHaloKind> {
  const result = new Set<SovereignHaloKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeSovereignHaloId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('astrolabe:all') ||
    flags.has('halo:all') ||
    flags.has('sovereign_halo:all') ||
    flags.has('halo_art:all')
  ) {
    for (const id of SOVEREIGN_HALO_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of SOVEREIGN_HALO_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SOVEREIGN_HALO_IDS) result.add(id);
      } else {
        const id = normalizeSovereignHaloId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSovereignHaloMastered(
  spec: SovereignHaloSpec,
  flags: ReadonlySet<string>,
  explicitHalos: ReadonlySet<SovereignHaloKind>,
): boolean {
  if (explicitHalos.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_ORRERY_FILTER: OrreryFilter = 'all';
const DEFAULT_SELECTED_ORRERY_ID: SanctuaryOrreryKind | null = null;
const DEFAULT_HALO_FILTER: HaloElementFilter = 'all';
const DEFAULT_SELECTED_HALO_ID: SovereignHaloKind | null = null;

let storeOrreryFilter: OrreryFilter = DEFAULT_ORRERY_FILTER;
let storeSelectedOrreryId: SanctuaryOrreryKind | null = DEFAULT_SELECTED_ORRERY_ID;
let storeHaloFilter: HaloElementFilter = DEFAULT_HALO_FILTER;
let storeSelectedHaloId: SovereignHaloKind | null = DEFAULT_SELECTED_HALO_ID;
let orreriesHalosRev = 0;

/** Snapshot of the current module-level Sanctuary Orreries & Sovereign-Halo Arts store state. */
export function getOrreriesHalosState(): OrreriesHalosStoreState {
  return {
    orreryFilter: storeOrreryFilter,
    selectedOrreryId: storeSelectedOrreryId,
    haloFilter: storeHaloFilter,
    selectedHaloId: storeSelectedHaloId,
  };
}

/** Update the active orrery aligned/dormant filter in the module store. */
export function setOrreryFilter(f: OrreryFilter): void {
  const normalized = normalizeOrreryFilter(f);
  if (!normalized || storeOrreryFilter === normalized) return;
  storeOrreryFilter = normalized;
  orreriesHalosRev++;
}

/** Select a sanctuary orrery in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSanctuaryOrrery(id: SanctuaryOrreryKind | null): void {
  if (id === null) {
    if (storeSelectedOrreryId === null) return;
    storeSelectedOrreryId = null;
    orreriesHalosRev++;
    return;
  }
  const normalized = normalizeSanctuaryOrreryId(id);
  if (!normalized) return;
  storeSelectedOrreryId = storeSelectedOrreryId === normalized ? null : normalized;
  orreriesHalosRev++;
}

/** Update the active sovereign-halo element filter in the module store. */
export function setHaloFilter(el: HaloElementFilter): void {
  const normalized = normalizeHaloElementFilter(el);
  if (!normalized || storeHaloFilter === normalized) return;
  storeHaloFilter = normalized;
  orreriesHalosRev++;
}

/** Select a sovereign-halo art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSovereignHalo(id: SovereignHaloKind | null): void {
  if (id === null) {
    if (storeSelectedHaloId === null) return;
    storeSelectedHaloId = null;
    orreriesHalosRev++;
    return;
  }
  const normalized = normalizeSovereignHaloId(id);
  if (!normalized) return;
  storeSelectedHaloId = storeSelectedHaloId === normalized ? null : normalized;
  orreriesHalosRev++;
}

/** Reset the Sanctuary Orreries & Sovereign-Halo Arts module store back to initial defaults. */
export function resetOrreriesHalosState(): void {
  const changed =
    storeOrreryFilter !== DEFAULT_ORRERY_FILTER ||
    storeSelectedOrreryId !== DEFAULT_SELECTED_ORRERY_ID ||
    storeHaloFilter !== DEFAULT_HALO_FILTER ||
    storeSelectedHaloId !== DEFAULT_SELECTED_HALO_ID;
  storeOrreryFilter = DEFAULT_ORRERY_FILTER;
  storeSelectedOrreryId = DEFAULT_SELECTED_ORRERY_ID;
  storeHaloFilter = DEFAULT_HALO_FILTER;
  storeSelectedHaloId = DEFAULT_SELECTED_HALO_ID;
  if (changed) orreriesHalosRev++;
}

/** Monotonic revision counter bumped whenever orrery filter, orrery selection, halo filter, or halo selection changes. */
export function getOrreriesHalosRev(): number {
  return orreriesHalosRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-orrery Sanctuary Orreries view-model. */
export function sanctuaryOrreriesModel(
  input: SanctuaryOrreriesInput = {},
): SanctuaryOrreriesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: OrreryFilter =
    input.filter !== undefined
      ? (normalizeOrreryFilter(input.filter) ?? DEFAULT_ORRERY_FILTER)
      : storeOrreryFilter;
  const filter = activeFilter;
  const selectedOrreryId: SanctuaryOrreryKind | null =
    input.selectedOrreryId !== undefined
      ? normalizeSanctuaryOrreryId(input.selectedOrreryId)
      : storeSelectedOrreryId;

  const explicitOrreries = collectAlignedOrreries(input.alignedIds, flags);

  const alignedWord = t('ui.books:as_or_align', capWord('aligned'));
  const dormantWord = t('ui.books:as_or_dorm', capWord('dormant'));
  const selectedWord = t('ui.books:as_or_sel', capWord('focused'));
  const pickWord = t('ui.books:as_or_pick', capWord('select'));

  let alignedCount = 0;

  const all: readonly SanctuaryOrreryEntryModel[] = SANCTUARY_ORRERY_SPECS.map((spec) => {
    const aligned = isSanctuaryOrreryAligned(spec, flags, explicitOrreries);
    if (aligned) alignedCount++;
    const selected = spec.id === selectedOrreryId;

    return {
      id: spec.id,
      name: t('ui.books:as_or_n.' + spec.id, titleWords(spec.nameToken)),
      siteLabel: t('ui.books:as_or_s.' + spec.id, titleWords(spec.siteToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:as_or_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:as_or_a.' + spec.id, phraseWords(spec.auraToken)),
      aligned,
      statusLabel: aligned ? alignedWord : dormantWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly SanctuaryOrreryEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'aligned'
        ? all.filter((entry) => entry.aligned)
        : all.filter((entry) => !entry.aligned);

  const totalCount = SANCTUARY_ORRERY_SPECS.length;
  const rawTally = `${alignedCount}/${totalCount}`;
  const shortTally = t('ui.books:as_or_short', rawTally, { n: alignedCount });
  const tallyText = t('ui.books:as_or_tally', rawTally, { n: alignedCount });

  const onFilter =
    input.onFilter ??
    ((f: OrreryFilter) => {
      setOrreryFilter(f);
    });

  const onSelectOrrery =
    input.onSelectOrrery ??
    ((id: SanctuaryOrreryKind) => {
      selectSanctuaryOrrery(id);
    });

  return {
    filter,
    all,
    entries,
    alignedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedOrreryId,
    onFilter,
    onSelectOrrery,
  };
}

/** Build the pure 4-halo Elemental Sovereign-Halo Arts Codex view-model. */
export function sovereignHalosModel(
  input: SovereignHalosInput = {},
): SovereignHalosModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: HaloElementFilter =
    input.elementFilter !== undefined
      ? (normalizeHaloElementFilter(input.elementFilter) ?? DEFAULT_HALO_FILTER)
      : storeHaloFilter;
  const selectedHaloId: SovereignHaloKind | null =
    input.selectedHaloId !== undefined
      ? normalizeSovereignHaloId(input.selectedHaloId)
      : storeSelectedHaloId;

  const explicitHalos = collectMasteredHalos(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly SovereignHaloEntryModel[] = SOVEREIGN_HALO_SPECS.map((spec) => {
    const mastered = isSovereignHaloMastered(spec, flags, explicitHalos);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedHaloId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:as_hl_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:as_hl_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      haloTag: t('ui.books:as_hl_t.' + spec.id, titleWords(spec.tagToken)),
      crownSummary: t('ui.books:as_hl_c.' + spec.id, phraseWords(spec.crownToken)),
      effectSummary: t('ui.books:as_hl_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly SovereignHaloEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = SOVEREIGN_HALO_SPECS.length;
  const tallyText = t('ui.books:as_hl_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: HaloElementFilter) => {
      setHaloFilter(el);
    });

  const onSelectHalo =
    input.onSelectHalo ??
    ((id: SovereignHaloKind) => {
      selectSovereignHalo(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedHaloId,
    onElementFilter,
    onSelectHalo,
  };
}
