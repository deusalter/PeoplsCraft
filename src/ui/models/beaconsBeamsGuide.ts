// Pure view-models and reactive module store for the Sanctuary Relay-Beacons (4 sculpted
// solar/glacial/tempest/nightlord relay beacons with lit/unlit progress, site labels,
// aura radii, filter tabs, and inspection focus) and the Elemental Prismatic-Beam Arts Codex
// (4 elemental prismatic-beam arts with element filters, beam ranges, beam tags, cast/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_BEACON_IDS = [
  'solar_helios_beacon',
  'glacial_prism_beacon',
  'tempest_spire_beacon',
  'nightlord_umbral_beacon',
] as const;
export type SanctuaryBeaconKind = (typeof SANCTUARY_BEACON_IDS)[number];
export type SanctuaryBeaconId = SanctuaryBeaconKind;

export const BEACON_FILTER_KEYS = ['all', 'lit', 'unlit'] as const;
export const BEACON_FILTERS = BEACON_FILTER_KEYS;
export type BeaconFilter = (typeof BEACON_FILTER_KEYS)[number];

export const PRISMATIC_BEAM_IDS = [
  'solar_radiant_ray',
  'glacial_refracted_ray',
  'tempest_rail_arc',
  'nightlord_void_lance',
] as const;
export type PrismaticBeamKind = (typeof PRISMATIC_BEAM_IDS)[number];
export type PrismaticBeamId = PrismaticBeamKind;

export type BeamElement = 'solar' | 'frost' | 'storm' | 'void';

export const BEAM_ELEMENT_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export const BEAM_ELEMENT_FILTERS = BEAM_ELEMENT_FILTER_KEYS;
export type BeamElementFilter = (typeof BEAM_ELEMENT_FILTER_KEYS)[number];

export interface SanctuaryBeaconMeta {
  readonly id: SanctuaryBeaconKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}

export const SANCTUARY_BEACON_META: Readonly<Record<SanctuaryBeaconKind, SanctuaryBeaconMeta>> = {
  solar_helios_beacon: {
    id: 'solar_helios_beacon',
    auraRadiusM: 24,
    accent: 'ember.hi',
    darkAccent: 'ember.dk',
  },
  glacial_prism_beacon: {
    id: 'glacial_prism_beacon',
    auraRadiusM: 20,
    accent: 'cyan.lt',
    darkAccent: 'cyan.dk',
  },
  tempest_spire_beacon: {
    id: 'tempest_spire_beacon',
    auraRadiusM: 26,
    accent: 'arm.lt',
    darkAccent: 'arm.dk',
  },
  nightlord_umbral_beacon: {
    id: 'nightlord_umbral_beacon',
    auraRadiusM: 22,
    accent: 'violet.lt',
    darkAccent: 'violet.dk',
  },
};

export interface PrismaticBeamMeta {
  readonly id: PrismaticBeamKind;
  readonly element: BeamElement;
  readonly rangeM: number;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}

export const PRISMATIC_BEAM_META: Readonly<Record<PrismaticBeamKind, PrismaticBeamMeta>> = {
  solar_radiant_ray: {
    id: 'solar_radiant_ray',
    element: 'solar',
    rangeM: 18,
    accent: 'ember.hi',
    darkAccent: 'ember.dk',
  },
  glacial_refracted_ray: {
    id: 'glacial_refracted_ray',
    element: 'frost',
    rangeM: 16,
    accent: 'cyan.lt',
    darkAccent: 'cyan.dk',
  },
  tempest_rail_arc: {
    id: 'tempest_rail_arc',
    element: 'storm',
    rangeM: 20,
    accent: 'arm.lt',
    darkAccent: 'arm.dk',
  },
  nightlord_void_lance: {
    id: 'nightlord_void_lance',
    element: 'void',
    rangeM: 22,
    accent: 'violet.lt',
    darkAccent: 'violet.dk',
  },
};

export interface SanctuaryBeaconRow {
  readonly id: SanctuaryBeaconKind;
  readonly name: string;
  readonly siteLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly lit: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}
export type SanctuaryBeaconEntryModel = SanctuaryBeaconRow;

export interface SanctuaryBeaconsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly litIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: BeaconFilter;
  readonly selectedBeaconId?: SanctuaryBeaconKind | null;
  readonly selectedId?: SanctuaryBeaconKind | null;
  readonly onFilter?: (f: BeaconFilter) => void;
  readonly onSelect?: (id: SanctuaryBeaconKind) => void;
  readonly onSelectBeacon?: (id: SanctuaryBeaconKind) => void;
}

export interface SanctuaryBeaconsModel {
  readonly filter
    : BeaconFilter;
  readonly all: readonly SanctuaryBeaconRow[];
  readonly entries: readonly SanctuaryBeaconRow[];
  readonly litCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedBeaconId: SanctuaryBeaconKind | null;
  readonly selectedId: SanctuaryBeaconKind | null;
  readonly onFilter: (f: BeaconFilter) => void;
  readonly onSelect: (id: SanctuaryBeaconKind) => void;
  readonly onSelectBeacon: (id: SanctuaryBeaconKind) => void;
}

export interface PrismaticBeamRow {
  readonly id: PrismaticBeamKind;
  readonly element: BeamElement;
  readonly name: string;
  readonly rangeM: number;
  readonly rangeText: string;
  readonly beamTag: string;
  readonly castSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}
export type PrismaticBeamEntryModel = PrismaticBeamRow;

export interface PrismaticBeamsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: BeamElementFilter;
  readonly selectedBeamId?: PrismaticBeamKind | null;
  readonly selectedId?: PrismaticBeamKind | null;
  readonly onElementFilter?: (el: BeamElementFilter) => void;
  readonly onSelect?: (id: PrismaticBeamKind) => void;
  readonly onSelectBeam?: (id: PrismaticBeamKind) => void;
}

export interface PrismaticBeamsModel {
  readonly elementFilter: BeamElementFilter;
  readonly all: readonly PrismaticBeamRow[];
  readonly entries: readonly PrismaticBeamRow[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedBeamId: PrismaticBeamKind | null;
  readonly selectedId: PrismaticBeamKind | null;
  readonly onElementFilter: (el: BeamElementFilter) => void;
  readonly onSelect: (id: PrismaticBeamKind) => void;
  readonly onSelectBeam: (id: PrismaticBeamKind) => void;
}

export interface BeaconsBeamsStoreState {
  readonly beaconFilter: BeaconFilter;
  readonly selectedBeaconId: SanctuaryBeaconKind | null;
  readonly beamElementFilter: BeamElementFilter;
  readonly selectedBeamId: PrismaticBeamKind | null;
}

interface SanctuaryBeaconSpec {
  readonly meta: SanctuaryBeaconMeta;
  readonly nameToken: string;
  readonly siteToken: string;
  readonly auraToken: string;
  readonly litFlags: readonly string[];
}

interface PrismaticBeamSpec {
  readonly meta: PrismaticBeamMeta;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly castToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_BEACON_SPECS: readonly SanctuaryBeaconSpec[] = [
  {
    meta: SANCTUARY_BEACON_META.solar_helios_beacon,
    nameToken: 'helios_beacon',
    siteToken: 'dawn_crossing',
    auraToken: 'sun-lens_sightline',
    litFlags: [
      'beacon:solar_helios_beacon',
      'sanctuary_beacon:solar_helios_beacon',
      'relay_beacon:solar_helios_beacon',
      'prismarium:solar_helios_beacon',
      'beacon_lit:solar_helios_beacon',
      'beacon_solar_helios_beacon',
      'sanctuary_beacon_solar_helios_beacon',
      'sanctuary_beacon_dawn',
      'sanctuary_beacon_solar',
      'sanctuary_beacon_helios',
      'solar_helios_beacon',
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
    meta: SANCTUARY_BEACON_META.glacial_prism_beacon,
    nameToken: 'prism_beacon',
    siteToken: 'frost_reach',
    auraToken: 'cryo-mirror_ward',
    litFlags: [
      'beacon:glacial_prism_beacon',
      'sanctuary_beacon:glacial_prism_beacon',
      'relay_beacon:glacial_prism_beacon',
      'prismarium:glacial_prism_beacon',
      'beacon_lit:glacial_prism_beacon',
      'beacon_glacial_prism_beacon',
      'sanctuary_beacon_glacial_prism_beacon',
      'sanctuary_beacon_glacial',
      'sanctuary_beacon_frost',
      'sanctuary_beacon_prism',
      'sanctuary_beacon_reach',
      'glacial_prism_beacon',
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
    meta: SANCTUARY_BEACON_META.tempest_spire_beacon,
    nameToken: 'spire_beacon',
    siteToken: 'sky_crest',
    auraToken: 'storm-arc_relay',
    litFlags: [
      'beacon:tempest_spire_beacon',
      'sanctuary_beacon:tempest_spire_beacon',
      'relay_beacon:tempest_spire_beacon',
      'prismarium:tempest_spire_beacon',
      'beacon_lit:tempest_spire_beacon',
      'beacon_tempest_spire_beacon',
      'sanctuary_beacon_tempest_spire_beacon',
      'sanctuary_beacon_tempest',
      'sanctuary_beacon_storm',
      'sanctuary_beacon_spire',
      'tempest_spire_beacon',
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
    meta: SANCTUARY_BEACON_META.nightlord_umbral_beacon,
    nameToken: 'umbral_beacon',
    siteToken: 'hollow_edge',
    auraToken: 'eclipse-focus_link',
    litFlags: [
      'beacon:nightlord_umbral_beacon',
      'sanctuary_beacon:nightlord_umbral_beacon',
      'relay_beacon:nightlord_umbral_beacon',
      'prismarium:nightlord_umbral_beacon',
      'beacon_lit:nightlord_umbral_beacon',
      'beacon_nightlord_umbral_beacon',
      'sanctuary_beacon_nightlord_umbral_beacon',
      'sanctuary_beacon_nightlord',
      'sanctuary_beacon_void',
      'sanctuary_beacon_umbral',
      'sanctuary_beacon_eclipse',
      'nightlord_umbral_beacon',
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

const PRISMATIC_BEAM_SPECS: readonly PrismaticBeamSpec[] = [
  {
    meta: PRISMATIC_BEAM_META.solar_radiant_ray,
    nameToken: 'solar_ray',
    tagToken: 'solar_beam',
    castToken: 'sun-lance_sweep',
    effectToken: 'solar_sear__armour_melt',
    masteredFlags: [
      'beam:solar_radiant_ray',
      'prismatic_beam:solar_radiant_ray',
      'prism_beam:solar_radiant_ray',
      'beam_art:solar_radiant_ray',
      'beam_mastered:solar_radiant_ray',
      'beam_solar_radiant_ray',
      'prismatic_beam_solar_radiant_ray',
      'prismatic_beam_solar',
      'prismatic_beam_radiant',
      'solar_radiant_ray',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    meta: PRISMATIC_BEAM_META.glacial_refracted_ray,
    nameToken: 'frost_ray',
    tagToken: 'frost_beam',
    castToken: 'prism_frostbeam',
    effectToken: 'cryo_freeze__ice_shatter',
    masteredFlags: [
      'beam:glacial_refracted_ray',
      'prismatic_beam:glacial_refracted_ray',
      'prism_beam:glacial_refracted_ray',
      'beam_art:glacial_refracted_ray',
      'beam_mastered:glacial_refracted_ray',
      'beam_glacial_refracted_ray',
      'prismatic_beam_glacial_refracted_ray',
      'prismatic_beam_frost',
      'prismatic_beam_glacial',
      'prismatic_beam_refracted',
      'glacial_refracted_ray',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    meta: PRISMATIC_BEAM_META.tempest_rail_arc,
    nameToken: 'storm_ray',
    tagToken: 'storm_beam',
    castToken: 'arc-rail_bolt',
    effectToken: 'bolt_pierce__arc_shock',
    masteredFlags: [
      'beam:tempest_rail_arc',
      'prismatic_beam:tempest_rail_arc',
      'prism_beam:tempest_rail_arc',
      'beam_art:tempest_rail_arc',
      'beam_mastered:tempest_rail_arc',
      'beam_tempest_rail_arc',
      'prismatic_beam_tempest_rail_arc',
      'prismatic_beam_storm',
      'prismatic_beam_tempest',
      'prismatic_beam_rail',
      'tempest_rail_arc',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    meta: PRISMATIC_BEAM_META.nightlord_void_lance,
    nameToken: 'void_ray',
    tagToken: 'void_beam',
    castToken: 'abyssal_sightline',
    effectToken: 'void_rend__poise_drain',
    masteredFlags: [
      'beam:nightlord_void_lance',
      'prismatic_beam:nightlord_void_lance',
      'prism_beam:nightlord_void_lance',
      'beam_art:nightlord_void_lance',
      'beam_mastered:nightlord_void_lance',
      'beam_nightlord_void_lance',
      'prismatic_beam_nightlord_void_lance',
      'prismatic_beam_void',
      'prismatic_beam_nightlord',
      'prismatic_beam_lance',
      'prismatic_beam_eclipse',
      'nightlord_void_lance',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_BEACON_FLAG_PREFIXES = [
  'beacon_lit:',
  'beacon_active:',
  'sanctuary_beacon:',
  'sanctuary_beacon_',
  'relay_beacon:',
  'relay_beacon_',
  'lit_beacon:',
  'beacon:',
  'beacon_',
  'prismarium:',
] as const;
const PRISMATIC_BEAM_FLAG_PREFIXES = [
  'beam_mastered:',
  'prismatic_beam:',
  'prismatic_beam_',
  'prism_beam:',
  'prism_beam_',
  'beam_art:',
  'beam_art_',
  'beam:',
  'beam_',
  'prismarium:',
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

/** Normalize canonical and alias sanctuary relay-beacon IDs into a `SanctuaryBeaconKind` (or `null`). */
export function normalizeSanctuaryBeaconId(
  raw: string | null | undefined,
): SanctuaryBeaconKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_helios_beacon':
    case 'solar_helios':
    case 'helios_beacon':
    case 'helios':
    case 'solar_beacon':
    case 'dawn_beacon':
    case 'dawn_crossing':
    case 'crossing':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sun_lens':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_helios_beacon';
    case 'glacial_prism_beacon':
    case 'glacial_prism':
    case 'prism_beacon':
    case 'glacial_beacon':
    case 'frost_beacon':
    case 'frost_reach':
    case 'reach':
    case 'prism':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_prism_beacon';
    case 'tempest_spire_beacon':
    case 'tempest_spire':
    case 'spire_beacon':
    case 'tempest_beacon':
    case 'storm_beacon':
    case 'sky_crest':
    case 'crest':
    case 'spire':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_spire_beacon';
    case 'nightlord_umbral_beacon':
    case 'nightlord_umbral':
    case 'umbral_beacon':
    case 'nightlord_beacon':
    case 'eclipse_beacon':
    case 'void_beacon':
    case 'hollow_edge':
    case 'hollow':
    case 'edge':
    case 'umbral':
    case 'eclipse':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'kalanasa':
      return 'nightlord_umbral_beacon';
    default:
      return null;
  }
}

/** Normalize canonical and alias beacon filter tokens into a `BeaconFilter` (or `null`). */
export function normalizeBeaconFilter(raw: string | null | undefined): BeaconFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'lit':
    case 'active':
    case 'aligned':
    case 'open':
    case 'on':
    case 'kindled':
    case 'relay':
    case 'ready':
    case 'radiant':
      return 'lit';
    case 'unlit':
    case 'dormant':
    case 'inactive':
    case 'off':
    case 'cold':
    case 'dark':
    case 'dimmed':
    case 'locked':
    case 'sealed':
    case 'idle':
    case 'veiled':
    case 'pending':
      return 'unlit';
    default:
      return null;
  }
}

/** Normalize canonical and alias elemental prismatic-beam art IDs into a `PrismaticBeamKind` (or `null`). */
export function normalizePrismaticBeamId(
  raw: string | null | undefined,
): PrismaticBeamKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_radiant_ray':
    case 'solar_radiant':
    case 'solar_ray':
    case 'radiant_ray':
    case 'sun_lance':
    case 'sun_lance_sweep':
    case 'solar_beam':
    case 'solar':
    case 'radiant':
    case 'sun':
    case 'helios':
    case 'dawn':
    case 'ignis':
    case 'luminarch':
      return 'solar_radiant_ray';
    case 'glacial_refracted_ray':
    case 'glacial_refracted':
    case 'frost_ray':
    case 'refracted_ray':
    case 'frostbeam':
    case 'prism_frostbeam':
    case 'frost_beam':
    case 'glacial_ray':
    case 'glacial_beam':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_refracted_ray';
    case 'tempest_rail_arc':
    case 'tempest_rail':
    case 'storm_ray':
    case 'rail_arc':
    case 'arc_rail':
    case 'arc_rail_bolt':
    case 'storm_beam':
    case 'tempest_ray':
    case 'tempest_beam':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_rail_arc';
    case 'nightlord_void_lance':
    case 'nightlord_void':
    case 'void_ray':
    case 'void_lance':
    case 'abyssal_lance':
    case 'abyssal_sightline':
    case 'void_beam':
    case 'nightlord_ray':
    case 'nightlord_beam':
    case 'eclipse_ray':
    case 'eclipse_lance':
    case 'nightlord':
    case 'void':
    case 'abyss':
    case 'abyssal':
    case 'umbral':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_void_lance';
    default:
      return null;
  }
}

/** Normalize canonical and alias prismatic-beam element filter tokens into a `BeamElementFilter` (or `null`). */
export function normalizeBeamElementFilter(
  raw: string | null | undefined,
): BeamElementFilter | null {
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
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'prism':
    case 'rime':
    case 'refracted':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'wind':
    case 'arc':
    case 'rail':
    case 'thunder':
    case 'lightning':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'umbral':
    case 'dusk':
    case 'abyssal':
    case 'abyss':
    case 'shadow':
    case 'lance':
      return 'void';
    default:
      return null;
  }
}

function collectLitBeacons(
  litIds: SanctuaryBeaconsInput['litIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryBeaconKind> {
  const result = new Set<SanctuaryBeaconKind>();
  if (litIds) {
    for (const raw of litIds) {
      const id = normalizeSanctuaryBeaconId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('prismarium:all') ||
    flags.has('beacon:all') ||
    flags.has('sanctuary_beacon:all') ||
    flags.has('relay_beacon:all')
  ) {
    for (const id of SANCTUARY_BEACON_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_BEACON_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_BEACON_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryBeaconId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryBeaconLit(
  spec: SanctuaryBeaconSpec,
  flags: ReadonlySet<string>,
  explicitBeacons: ReadonlySet<SanctuaryBeaconKind>,
): boolean {
  if (explicitBeacons.has(spec.meta.id)) return true;
  for (const f of spec.litFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredBeams(
  masteredIds: PrismaticBeamsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<PrismaticBeamKind> {
  const result = new Set<PrismaticBeamKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizePrismaticBeamId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('prismarium:all') ||
    flags.has('beam:all') ||
    flags.has('prismatic_beam:all') ||
    flags.has('prism_beam:all') ||
    flags.has('beam_art:all')
  ) {
    for (const id of PRISMATIC_BEAM_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of PRISMATIC_BEAM_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of PRISMATIC_BEAM_IDS) result.add(id);
      } else {
        const id = normalizePrismaticBeamId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isPrismaticBeamMastered(
  spec: PrismaticBeamSpec,
  flags: ReadonlySet<string>,
  explicitBeams: ReadonlySet<PrismaticBeamKind>,
): boolean {
  if (explicitBeams.has(spec.meta.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_BEACON_FILTER: BeaconFilter = 'all';
const DEFAULT_SELECTED_BEACON_ID: SanctuaryBeaconKind | null = null;
const DEFAULT_BEAM_ELEMENT_FILTER: BeamElementFilter = 'all';
const DEFAULT_SELECTED_BEAM_ID: PrismaticBeamKind | null = null;

let storeBeaconFilter: BeaconFilter = DEFAULT_BEACON_FILTER;
let storeSelectedBeaconId: SanctuaryBeaconKind | null = DEFAULT_SELECTED_BEACON_ID;
let storeBeamElementFilter: BeamElementFilter = DEFAULT_BEAM_ELEMENT_FILTER;
let storeSelectedBeamId: PrismaticBeamKind | null = DEFAULT_SELECTED_BEAM_ID;
let beaconsBeamsRev = 0;

/** Snapshot of the current module-level Sanctuary Relay-Beacons & Prismatic-Beam Arts store state. */
export function getBeaconsBeamsState(): BeaconsBeamsStoreState {
  return {
    beaconFilter: storeBeaconFilter,
    selectedBeaconId: storeSelectedBeaconId,
    beamElementFilter: storeBeamElementFilter,
    selectedBeamId: storeSelectedBeamId,
  };
}

/** Update the active relay-beacon lit/unlit filter in the module store. */
export function setBeaconFilter(f: BeaconFilter): void {
  const normalized = normalizeBeaconFilter(f);
  if (!normalized || storeBeaconFilter === normalized) return;
  storeBeaconFilter = normalized;
  beaconsBeamsRev++;
}

/** Select a sanctuary relay-beacon in the module store (pass `null` to clear). */
export function selectSanctuaryBeacon(id: SanctuaryBeaconKind | null): void {
  if (id === null) {
    if (storeSelectedBeaconId === null) return;
    storeSelectedBeaconId = null;
    beaconsBeamsRev++;
    return;
  }
  const normalized = normalizeSanctuaryBeaconId(id);
  if (!normalized || storeSelectedBeaconId === normalized) return;
  storeSelectedBeaconId = normalized;
  beaconsBeamsRev++;
}

/** Update the active prismatic-beam element filter in the module store. */
export function setBeamElementFilter(f: BeamElementFilter): void {
  const normalized = normalizeBeamElementFilter(f);
  if (!normalized || storeBeamElementFilter === normalized) return;
  storeBeamElementFilter = normalized;
  beaconsBeamsRev++;
}

/** Select an elemental prismatic-beam art in the module store (pass `null` to clear). */
export function selectPrismaticBeam(id: PrismaticBeamKind | null): void {
  if (id === null) {
    if (storeSelectedBeamId === null) return;
    storeSelectedBeamId = null;
    beaconsBeamsRev++;
    return;
  }
  const normalized = normalizePrismaticBeamId(id);
  if (!normalized || storeSelectedBeamId === normalized) return;
  storeSelectedBeamId = normalized;
  beaconsBeamsRev++;
}

/** Reset the Sanctuary Relay-Beacons & Prismatic-Beam Arts module store back to initial defaults. */
export function resetBeaconsBeamsStore(): void {
  const changed =
    storeBeaconFilter !== DEFAULT_BEACON_FILTER ||
    storeSelectedBeaconId !== DEFAULT_SELECTED_BEACON_ID ||
    storeBeamElementFilter !== DEFAULT_BEAM_ELEMENT_FILTER ||
    storeSelectedBeamId !== DEFAULT_SELECTED_BEAM_ID;
  storeBeaconFilter = DEFAULT_BEACON_FILTER;
  storeSelectedBeaconId = DEFAULT_SELECTED_BEACON_ID;
  storeBeamElementFilter = DEFAULT_BEAM_ELEMENT_FILTER;
  storeSelectedBeamId = DEFAULT_SELECTED_BEAM_ID;
  if (changed) beaconsBeamsRev++;
}

/** Alias for `resetBeaconsBeamsStore` matching sibling guide stores. */
export const resetBeaconsBeamsState = resetBeaconsBeamsStore;

/** Monotonic revision counter bumped whenever beacon filter, beacon selection, beam element filter, or beam selection changes. */
export function getBeaconsBeamsRev(): number {
  return beaconsBeamsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-beacon Sanctuary Relay-Beacons view-model. */
export function sanctuaryBeaconsModel(
  input: SanctuaryBeaconsInput = {},
): SanctuaryBeaconsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: BeaconFilter =
    input.filter !== undefined
      ? (normalizeBeaconFilter(input.filter) ?? DEFAULT_BEACON_FILTER)
      : storeBeaconFilter;
  const filter = activeFilter;

  const requestedSelected: SanctuaryBeaconKind | null =
    input.selectedBeaconId !== undefined
      ? normalizeSanctuaryBeaconId(input.selectedBeaconId)
      : input.selectedId !== undefined
        ? normalizeSanctuaryBeaconId(input.selectedId)
        : storeSelectedBeaconId;

  const explicitBeacons = collectLitBeacons(input.litIds, flags);

  const litWord = t('ui.books:pm_bc_lit', capWord('active'));
  const unlitWord = t('ui.books:pm_bc_unlit', capWord('dormant'));
  const selectedWord = t('ui.books:pm_bc_sel', capWord('focused'));
  const pickWord = t('ui.books:pm_bc_pick', capWord('select'));

  let litCount = 0;
  const litBySpec = SANCTUARY_BEACON_SPECS.map((spec) => {
    const lit = isSanctuaryBeaconLit(spec, flags, explicitBeacons);
    if (lit) litCount++;
    return { spec, lit };
  });

  const visibleIds: SanctuaryBeaconKind[] = litBySpec
    .filter(({ lit }) => (filter === 'all' ? true : filter === 'lit' ? lit : !lit))
    .map(({ spec }) => spec.meta.id);

  const selectedBeaconId: SanctuaryBeaconKind | null =
    visibleIds.length === 0
      ? null
      : requestedSelected !== null && visibleIds.includes(requestedSelected)
        ? requestedSelected
        : visibleIds[0];

  const all: readonly SanctuaryBeaconRow[] = litBySpec.map(({ spec, lit }) => {
    const { id, auraRadiusM, accent, darkAccent } = spec.meta;
    const selected = id === selectedBeaconId;
    return {
      id,
      name: t('ui.books:pm_bc_n.' + id, titleWords(spec.nameToken)),
      siteLabel: t('ui.books:pm_bc_s.' + id, titleWords(spec.siteToken)),
      auraRadiusM,
      auraText: t('ui.books:pm_bc_rad', `${auraRadiusM}${METER_UNIT}`, {
        m: auraRadiusM,
      }),
      auraSummary: t('ui.books:pm_bc_a.' + id, phraseWords(spec.auraToken)),
      lit,
      statusLabel: lit ? litWord : unlitWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent,
      darkAccent,
    };
  });

  const entries: readonly SanctuaryBeaconRow[] =
    filter === 'all'
      ? all
      : filter === 'lit'
        ? all.filter((entry) => entry.lit)
        : all.filter((entry) => !entry.lit);

  const totalCount = SANCTUARY_BEACON_SPECS.length;
  const rawTally = `${litCount}/${totalCount}`;
  const shortTally = t('ui.books:pm_bc_short', rawTally, { n: litCount });
  const tallyText = t('ui.books:pm_bc_tally', rawTally, { n: litCount });

  const onFilter =
    input.onFilter ??
    ((f: BeaconFilter) => {
      setBeaconFilter(f);
    });

  const onSelect =
    input.onSelect ??
    input.onSelectBeacon ??
    ((id: SanctuaryBeaconKind) => {
      selectSanctuaryBeacon(id);
    });

  return {
    filter,
    all,
    entries,
    litCount,
    totalCount,
    shortTally,
    tallyText,
    selectedBeaconId,
    selectedId: selectedBeaconId,
    onFilter,
    onSelect,
    onSelectBeacon: onSelect,
  };
}

/** Build the pure 4-beam Elemental Prismatic-Beam Arts Codex view-model. */
export function prismaticBeamsModel(
  input: PrismaticBeamsInput = {},
): PrismaticBeamsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: BeamElementFilter =
    input.elementFilter !== undefined
      ? (normalizeBeamElementFilter(input.elementFilter) ?? DEFAULT_BEAM_ELEMENT_FILTER)
      : storeBeamElementFilter;

  const requestedSelected: PrismaticBeamKind | null =
    input.selectedBeamId !== undefined
      ? normalizePrismaticBeamId(input.selectedBeamId)
      : input.selectedId !== undefined
        ? normalizePrismaticBeamId(input.selectedId)
        : storeSelectedBeamId;

  const explicitBeams = collectMasteredBeams(input.masteredIds, flags);

  let masteredCount = 0;
  const masteredBySpec = PRISMATIC_BEAM_SPECS.map((spec) => {
    const mastered = isPrismaticBeamMastered(spec, flags, explicitBeams);
    if (mastered) masteredCount++;
    return { spec, mastered };
  });

  const visibleIds: PrismaticBeamKind[] = masteredBySpec
    .filter(({ spec }) => (elementFilter === 'all' ? true : spec.meta.element === elementFilter))
    .map(({ spec }) => spec.meta.id);

  const selectedBeamId: PrismaticBeamKind | null =
    visibleIds.length === 0
      ? null
      : requestedSelected !== null && visibleIds.includes(requestedSelected)
        ? requestedSelected
        : visibleIds[0];

  const all: readonly PrismaticBeamRow[] = masteredBySpec.map(({ spec, mastered }) => {
    const { id, element, rangeM, accent, darkAccent } = spec.meta;
    const selected = id === selectedBeamId;
    return {
      id,
      element,
      name: t('ui.books:pm_bm_n.' + id, titleWords(spec.nameToken)),
      rangeM,
      rangeText: t('ui.books:pm_bm_rng', `${rangeM}${METER_UNIT}`, {
        m: rangeM,
      }),
      beamTag: t('ui.books:pm_bm_t.' + id, titleWords(spec.tagToken)),
      castSummary: t('ui.books:pm_bm_c.' + id, phraseWords(spec.castToken)),
      effectSummary: t('ui.books:pm_bm_e.' + id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent,
      darkAccent,
    };
  });

  const entries: readonly PrismaticBeamRow[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = PRISMATIC_BEAM_SPECS.length;
  const tallyText = t('ui.books:pm_bm_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: BeamElementFilter) => {
      setBeamElementFilter(el);
    });

  const onSelect =
    input.onSelect ??
    input.onSelectBeam ??
    ((id: PrismaticBeamKind) => {
      selectPrismaticBeam(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedBeamId,
    selectedId: selectedBeamId,
    onElementFilter,
    onSelect,
    onSelectBeam: onSelect,
  };
}
