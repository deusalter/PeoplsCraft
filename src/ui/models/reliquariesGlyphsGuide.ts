// Pure view-models and reactive module store for the Sanctuary Reliquary-Shrines (4 sculpted
// solar/glacial/tempest/nightlord reliquary shrines with consecrated/sealed progress, site labels,
// aura radii, filter tabs, and inspection focus) and the Elemental Glyph-Cascade Arts Codex
// (4 elemental glyph-cascade arts with element filters, cascade radii, glyph tags, chain/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_RELIQUARY_IDS = [
  'solar_sun_reliquary',
  'glacial_rime_reliquary',
  'tempest_gale_reliquary',
  'nightlord_dusk_reliquary',
] as const;
export type SanctuaryReliquaryKind = (typeof SANCTUARY_RELIQUARY_IDS)[number];
export type SanctuaryReliquaryId = SanctuaryReliquaryKind;

export const RELIQUARY_FILTER_KEYS = ['all', 'consecrated', 'sealed'] as const;
export const RELIQUARY_FILTERS = RELIQUARY_FILTER_KEYS;
export type ReliquaryFilter = (typeof RELIQUARY_FILTER_KEYS)[number];

export const GLYPH_CASCADE_IDS = [
  'solar_sigil_cascade',
  'glacial_frost_cascade',
  'tempest_arc_cascade',
  'nightlord_dusk_cascade',
] as const;
export type GlyphCascadeKind = (typeof GLYPH_CASCADE_IDS)[number];
export type GlyphCascadeId = GlyphCascadeKind;

export type GlyphElement = 'solar' | 'frost' | 'storm' | 'void';

export const GLYPH_ELEMENT_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export const GLYPH_ELEMENT_FILTERS = GLYPH_ELEMENT_FILTER_KEYS;
export type GlyphElementFilter = (typeof GLYPH_ELEMENT_FILTER_KEYS)[number];

export interface SanctuaryReliquaryMeta {
  readonly id: SanctuaryReliquaryKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}

export const SANCTUARY_RELIQUARY_META: Readonly<
  Record<SanctuaryReliquaryKind, SanctuaryReliquaryMeta>
> = {
  solar_sun_reliquary: {
    id: 'solar_sun_reliquary',
    auraRadiusM: 20,
    accent: 'ember.hi',
    darkAccent: 'ember.dk',
  },
  glacial_rime_reliquary: {
    id: 'glacial_rime_reliquary',
    auraRadiusM: 18,
    accent: 'cyan.lt',
    darkAccent: 'cyan.dk',
  },
  tempest_gale_reliquary: {
    id: 'tempest_gale_reliquary',
    auraRadiusM: 22,
    accent: 'arm.lt',
    darkAccent: 'arm.dk',
  },
  nightlord_dusk_reliquary: {
    id: 'nightlord_dusk_reliquary',
    auraRadiusM: 24,
    accent: 'violet.lt',
    darkAccent: 'violet.dk',
  },
};

export interface GlyphCascadeMeta {
  readonly id: GlyphCascadeKind;
  readonly element: GlyphElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}

export const GLYPH_CASCADE_META: Readonly<Record<GlyphCascadeKind, GlyphCascadeMeta>> = {
  solar_sigil_cascade: {
    id: 'solar_sigil_cascade',
    element: 'solar',
    radiusM: 7.0,
    accent: 'ember.hi',
    darkAccent: 'ember.dk',
  },
  glacial_frost_cascade: {
    id: 'glacial_frost_cascade',
    element: 'frost',
    radiusM: 6.5,
    accent: 'cyan.lt',
    darkAccent: 'cyan.dk',
  },
  tempest_arc_cascade: {
    id: 'tempest_arc_cascade',
    element: 'storm',
    radiusM: 7.5,
    accent: 'arm.lt',
    darkAccent: 'arm.dk',
  },
  nightlord_dusk_cascade: {
    id: 'nightlord_dusk_cascade',
    element: 'void',
    radiusM: 8.0,
    accent: 'violet.lt',
    darkAccent: 'violet.dk',
  },
};

export interface SanctuaryReliquaryRow {
  readonly id: SanctuaryReliquaryKind;
  readonly name: string;
  readonly siteLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly consecrated: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}
export type SanctuaryReliquaryEntryModel = SanctuaryReliquaryRow;

export interface SanctuaryReliquariesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly consecratedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: ReliquaryFilter;
  readonly selectedReliquaryId?: SanctuaryReliquaryKind | null;
  readonly selectedId?: SanctuaryReliquaryKind | null;
  readonly onFilter?: (f: ReliquaryFilter) => void;
  readonly onSelect?: (id: SanctuaryReliquaryKind) => void;
  readonly onSelectReliquary?: (id: SanctuaryReliquaryKind) => void;
}

export interface SanctuaryReliquariesModel {
  readonly filter
    : ReliquaryFilter;
  readonly all: readonly SanctuaryReliquaryRow[];
  readonly entries: readonly SanctuaryReliquaryRow[];
  readonly consecratedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedReliquaryId: SanctuaryReliquaryKind | null;
  readonly selectedId: SanctuaryReliquaryKind | null;
  readonly onFilter: (f: ReliquaryFilter) => void;
  readonly onSelect: (id: SanctuaryReliquaryKind) => void;
  readonly onSelectReliquary: (id: SanctuaryReliquaryKind) => void;
}

export interface GlyphCascadeRow {
  readonly id: GlyphCascadeKind;
  readonly element: GlyphElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly glyphTag: string;
  readonly chainSummary: string;
  readonly castSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
  readonly darkAccent: Colour;
}
export type GlyphCascadeEntryModel = GlyphCascadeRow;

export interface GlyphCascadesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: GlyphElementFilter;
  readonly selectedGlyphId?: GlyphCascadeKind | null;
  readonly selectedCascadeId?: GlyphCascadeKind | null;
  readonly selectedId?: GlyphCascadeKind | null;
  readonly onElementFilter?: (el: GlyphElementFilter) => void;
  readonly onSelect?: (id: GlyphCascadeKind) => void;
  readonly onSelectGlyph?: (id: GlyphCascadeKind) => void;
  readonly onSelectCascade?: (id: GlyphCascadeKind) => void;
}

export interface GlyphCascadesModel {
  readonly elementFilter: GlyphElementFilter;
  readonly all: readonly GlyphCascadeRow[];
  readonly entries: readonly GlyphCascadeRow[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedGlyphId: GlyphCascadeKind | null;
  readonly selectedCascadeId: GlyphCascadeKind | null;
  readonly selectedId: GlyphCascadeKind | null;
  readonly onElementFilter: (el: GlyphElementFilter) => void;
  readonly onSelect: (id: GlyphCascadeKind) => void;
  readonly onSelectGlyph: (id: GlyphCascadeKind) => void;
  readonly onSelectCascade: (id: GlyphCascadeKind) => void;
}

export interface ReliquariesGlyphsStoreState {
  readonly reliquaryFilter: ReliquaryFilter;
  readonly selectedReliquaryId: SanctuaryReliquaryKind | null;
  readonly glyphElementFilter: GlyphElementFilter;
  readonly selectedGlyphId: GlyphCascadeKind | null;
}

interface SanctuaryReliquarySpec {
  readonly meta: SanctuaryReliquaryMeta;
  readonly nameToken: string;
  readonly siteToken: string;
  readonly auraToken: string;
  readonly consecratedFlags: readonly string[];
}

interface GlyphCascadeSpec {
  readonly meta: GlyphCascadeMeta;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly chainToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_RELIQUARY_SPECS: readonly SanctuaryReliquarySpec[] = [
  {
    meta: SANCTUARY_RELIQUARY_META.solar_sun_reliquary,
    nameToken: 'sun_vessel',
    siteToken: 'dawn_crossing',
    auraToken: 'sun-vessel_grace',
    consecratedFlags: [
      'reliquary:solar_sun_reliquary',
      'sanctuary_reliquary:solar_sun_reliquary',
      'reliquary_shrine:solar_sun_reliquary',
      'reliquarium:solar_sun_reliquary',
      'reliquary_consecrated:solar_sun_reliquary',
      'reliquary_open:solar_sun_reliquary',
      'reliquary_solar_sun_reliquary',
      'sanctuary_reliquary_solar_sun_reliquary',
      'sanctuary_reliquary_dawn',
      'sanctuary_reliquary_solar',
      'sanctuary_reliquary_sun',
      'solar_sun_reliquary',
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
    meta: SANCTUARY_RELIQUARY_META.glacial_rime_reliquary,
    nameToken: 'rime_vessel',
    siteToken: 'frost_reach',
    auraToken: 'cryo-urn_calm',
    consecratedFlags: [
      'reliquary:glacial_rime_reliquary',
      'sanctuary_reliquary:glacial_rime_reliquary',
      'reliquary_shrine:glacial_rime_reliquary',
      'reliquarium:glacial_rime_reliquary',
      'reliquary_consecrated:glacial_rime_reliquary',
      'reliquary_open:glacial_rime_reliquary',
      'reliquary_glacial_rime_reliquary',
      'sanctuary_reliquary_glacial_rime_reliquary',
      'sanctuary_reliquary_glacial',
      'sanctuary_reliquary_frost',
      'sanctuary_reliquary_rime',
      'sanctuary_reliquary_reach',
      'glacial_rime_reliquary',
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
    meta: SANCTUARY_RELIQUARY_META.tempest_gale_reliquary,
    nameToken: 'gale_vessel',
    siteToken: 'sky_crest',
    auraToken: 'storm-ark_surge',
    consecratedFlags: [
      'reliquary:tempest_gale_reliquary',
      'sanctuary_reliquary:tempest_gale_reliquary',
      'reliquary_shrine:tempest_gale_reliquary',
      'reliquarium:tempest_gale_reliquary',
      'reliquary_consecrated:tempest_gale_reliquary',
      'reliquary_open:tempest_gale_reliquary',
      'reliquary_tempest_gale_reliquary',
      'sanctuary_reliquary_tempest_gale_reliquary',
      'sanctuary_reliquary_tempest',
      'sanctuary_reliquary_storm',
      'sanctuary_reliquary_gale',
      'tempest_gale_reliquary',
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
    meta: SANCTUARY_RELIQUARY_META.nightlord_dusk_reliquary,
    nameToken: 'dusk_vessel',
    siteToken: 'hollow_edge',
    auraToken: 'eclipse-casket_ward',
    consecratedFlags: [
      'reliquary:nightlord_dusk_reliquary',
      'sanctuary_reliquary:nightlord_dusk_reliquary',
      'reliquary_shrine:nightlord_dusk_reliquary',
      'reliquarium:nightlord_dusk_reliquary',
      'reliquary_consecrated:nightlord_dusk_reliquary',
      'reliquary_open:nightlord_dusk_reliquary',
      'reliquary_nightlord_dusk_reliquary',
      'sanctuary_reliquary_nightlord_dusk_reliquary',
      'sanctuary_reliquary_nightlord',
      'sanctuary_reliquary_void',
      'sanctuary_reliquary_dusk',
      'sanctuary_reliquary_eclipse',
      'nightlord_dusk_reliquary',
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

const GLYPH_CASCADE_SPECS: readonly GlyphCascadeSpec[] = [
  {
    meta: GLYPH_CASCADE_META.solar_sigil_cascade,
    nameToken: 'solar_glyph',
    tagToken: 'solar_chain',
    chainToken: 'sun-mark_chain',
    effectToken: 'sun_burn__sear_burst',
    masteredFlags: [
      'glyph:solar_sigil_cascade',
      'glyph_cascade:solar_sigil_cascade',
      'cascade:solar_sigil_cascade',
      'glyph_art:solar_sigil_cascade',
      'glyph_mastered:solar_sigil_cascade',
      'glyph_solar_sigil_cascade',
      'glyph_cascade_solar_sigil_cascade',
      'glyph_cascade_solar',
      'glyph_cascade_sigil',
      'solar_sigil_cascade',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    meta: GLYPH_CASCADE_META.glacial_frost_cascade,
    nameToken: 'frost_glyph',
    tagToken: 'frost_chain',
    chainToken: 'rime-seal_chain',
    effectToken: 'rime_chill__cryo_snap',
    masteredFlags: [
      'glyph:glacial_frost_cascade',
      'glyph_cascade:glacial_frost_cascade',
      'cascade:glacial_frost_cascade',
      'glyph_art:glacial_frost_cascade',
      'glyph_mastered:glacial_frost_cascade',
      'glyph_glacial_frost_cascade',
      'glyph_cascade_glacial_frost_cascade',
      'glyph_cascade_frost',
      'glyph_cascade_glacial',
      'glyph_cascade_rime',
      'glacial_frost_cascade',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    meta: GLYPH_CASCADE_META.tempest_arc_cascade,
    nameToken: 'storm_glyph',
    tagToken: 'storm_chain',
    chainToken: 'bolt-mark_chain',
    effectToken: 'arc_shock__bolt_leap',
    masteredFlags: [
      'glyph:tempest_arc_cascade',
      'glyph_cascade:tempest_arc_cascade',
      'cascade:tempest_arc_cascade',
      'glyph_art:tempest_arc_cascade',
      'glyph_mastered:tempest_arc_cascade',
      'glyph_tempest_arc_cascade',
      'glyph_cascade_tempest_arc_cascade',
      'glyph_cascade_storm',
      'glyph_cascade_tempest',
      'glyph_cascade_arc',
      'tempest_arc_cascade',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    meta: GLYPH_CASCADE_META.nightlord_dusk_cascade,
    nameToken: 'void_glyph',
    tagToken: 'void_chain',
    chainToken: 'eclipse-mark_chain',
    effectToken: 'void_rend__dusk_bind',
    masteredFlags: [
      'glyph:nightlord_dusk_cascade',
      'glyph_cascade:nightlord_dusk_cascade',
      'cascade:nightlord_dusk_cascade',
      'glyph_art:nightlord_dusk_cascade',
      'glyph_mastered:nightlord_dusk_cascade',
      'glyph_nightlord_dusk_cascade',
      'glyph_cascade_nightlord_dusk_cascade',
      'glyph_cascade_void',
      'glyph_cascade_nightlord',
      'glyph_cascade_dusk',
      'glyph_cascade_eclipse',
      'nightlord_dusk_cascade',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_RELIQUARY_FLAG_PREFIXES = [
  'reliquary_consecrated:',
  'reliquary_open:',
  'reliquary_active:',
  'sanctuary_reliquary:',
  'sanctuary_reliquary_',
  'reliquary_shrine:',
  'reliquary_shrine_',
  'consecrated_reliquary:',
  'reliquary:',
  'reliquary_',
  'reliquarium:',
] as const;
const GLYPH_CASCADE_FLAG_PREFIXES = [
  'glyph_mastered:',
  'glyph_cascade:',
  'glyph_cascade_',
  'cascade_art:',
  'cascade_art_',
  'glyph_art:',
  'glyph_art_',
  'cascade:',
  'cascade_',
  'glyph:',
  'glyph_',
  'reliquarium:',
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

/** Normalize canonical and alias sanctuary reliquary-shrine IDs into a `SanctuaryReliquaryKind` (or `null`). */
export function normalizeSanctuaryReliquaryId(
  raw: string | null | undefined,
): SanctuaryReliquaryKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_sun_reliquary':
    case 'solar_sun':
    case 'sun_reliquary':
    case 'solar_reliquary':
    case 'sun_vessel':
    case 'solar_vessel':
    case 'dawn_reliquary':
    case 'dawn_vessel':
    case 'dawn_crossing':
    case 'crossing':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_sun_reliquary';
    case 'glacial_rime_reliquary':
    case 'glacial_rime':
    case 'rime_reliquary':
    case 'glacial_reliquary':
    case 'frost_reliquary':
    case 'rime_vessel':
    case 'glacial_vessel':
    case 'frost_vessel':
    case 'cryo_urn':
    case 'frost_reach':
    case 'reach':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_rime_reliquary';
    case 'tempest_gale_reliquary':
    case 'tempest_gale':
    case 'gale_reliquary':
    case 'tempest_reliquary':
    case 'storm_reliquary':
    case 'gale_vessel':
    case 'tempest_vessel':
    case 'storm_vessel':
    case 'storm_ark':
    case 'sky_crest':
    case 'crest':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_gale_reliquary';
    case 'nightlord_dusk_reliquary':
    case 'nightlord_dusk':
    case 'dusk_reliquary':
    case 'nightlord_reliquary':
    case 'eclipse_casket':
    case 'eclipse_reliquary':
    case 'void_reliquary':
    case 'dusk_vessel':
    case 'nightlord_vessel':
    case 'void_vessel':
    case 'hollow_edge':
    case 'hollow':
    case 'edge':
    case 'umbral':
    case 'eclipse':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'kalanasa':
      return 'nightlord_dusk_reliquary';
    default:
      return null;
  }
}

/** Normalize canonical and alias reliquary filter tokens into a `ReliquaryFilter` (or `null`). */
export function normalizeReliquaryFilter(
  raw: string | null | undefined,
): ReliquaryFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'consecrated':
    case 'open':
    case 'active':
    case 'aligned':
    case 'lit':
    case 'unsealed':
    case 'unlocked':
    case 'blessed':
    case 'ready':
    case 'on':
      return 'consecrated';
    case 'sealed':
    case 'closed':
    case 'dormant':
    case 'inactive':
    case 'unlit':
    case 'locked':
    case 'veiled':
    case 'cold':
    case 'dark':
    case 'off':
    case 'idle':
    case 'pending':
      return 'sealed';
    default:
      return null;
  }
}

/** Normalize canonical and alias elemental glyph-cascade art IDs into a `GlyphCascadeKind` (or `null`). */
export function normalizeGlyphCascadeId(
  raw: string | null | undefined,
): GlyphCascadeKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_sigil_cascade':
    case 'solar_sigil':
    case 'solar_cascade':
    case 'solar_glyph':
    case 'sigil_cascade':
    case 'sun_chain':
    case 'solar_chain':
    case 'sun_mark_chain':
    case 'sun_mark':
    case 'solar':
    case 'sigil':
    case 'sun':
    case 'dawn':
    case 'ignis':
    case 'luminarch':
      return 'solar_sigil_cascade';
    case 'glacial_frost_cascade':
    case 'glacial_frost':
    case 'frost_cascade':
    case 'frost_glyph':
    case 'glacial_cascade':
    case 'glacial_glyph':
    case 'rime_chain':
    case 'frost_chain':
    case 'rime_seal_chain':
    case 'rime_seal':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_frost_cascade';
    case 'tempest_arc_cascade':
    case 'tempest_arc':
    case 'storm_cascade':
    case 'storm_glyph':
    case 'tempest_cascade':
    case 'tempest_glyph':
    case 'arc_cascade':
    case 'bolt_chain':
    case 'storm_chain':
    case 'bolt_mark_chain':
    case 'bolt_mark':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'arc':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_arc_cascade';
    case 'nightlord_dusk_cascade':
    case 'nightlord_dusk':
    case 'void_cascade':
    case 'void_glyph':
    case 'dusk_cascade':
    case 'dusk_glyph':
    case 'nightlord_cascade':
    case 'nightlord_glyph':
    case 'eclipse_chain':
    case 'void_chain':
    case 'eclipse_mark_chain':
    case 'eclipse_mark':
    case 'eclipse_cascade':
    case 'nightlord':
    case 'void':
    case 'dusk':
    case 'abyss':
    case 'abyssal':
    case 'umbral':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_dusk_cascade';
    default:
      return null;
  }
}

/** Normalize canonical and alias glyph-cascade element filter tokens into a `GlyphElementFilter` (or `null`). */
export function normalizeGlyphElementFilter(
  raw: string | null | undefined,
): GlyphElementFilter | null {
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
    case 'sigil':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'wind':
    case 'arc':
    case 'bolt':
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
      return 'void';
    default:
      return null;
  }
}

function collectConsecratedReliquaries(
  consecratedIds: SanctuaryReliquariesInput['consecratedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryReliquaryKind> {
  const result = new Set<SanctuaryReliquaryKind>();
  if (consecratedIds) {
    for (const raw of consecratedIds) {
      const id = normalizeSanctuaryReliquaryId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('reliquarium:all') ||
    flags.has('reliquary:all') ||
    flags.has('sanctuary_reliquary:all') ||
    flags.has('reliquary_shrine:all')
  ) {
    for (const id of SANCTUARY_RELIQUARY_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_RELIQUARY_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_RELIQUARY_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryReliquaryId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryReliquaryConsecrated(
  spec: SanctuaryReliquarySpec,
  flags: ReadonlySet<string>,
  explicitReliquaries: ReadonlySet<SanctuaryReliquaryKind>,
): boolean {
  if (explicitReliquaries.has(spec.meta.id)) return true;
  for (const f of spec.consecratedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredGlyphs(
  masteredIds: GlyphCascadesInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<GlyphCascadeKind> {
  const result = new Set<GlyphCascadeKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeGlyphCascadeId(raw);
      if (id) result.add(id);
    }
  }
  if (
    flags.has('reliquarium:all') ||
    flags.has('glyph:all') ||
    flags.has('glyph_cascade:all') ||
    flags.has('cascade:all') ||
    flags.has('glyph_art:all')
  ) {
    for (const id of GLYPH_CASCADE_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of GLYPH_CASCADE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of GLYPH_CASCADE_IDS) result.add(id);
      } else {
        const id = normalizeGlyphCascadeId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isGlyphCascadeMastered(
  spec: GlyphCascadeSpec,
  flags: ReadonlySet<string>,
  explicitGlyphs: ReadonlySet<GlyphCascadeKind>,
): boolean {
  if (explicitGlyphs.has(spec.meta.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_RELIQUARY_FILTER: ReliquaryFilter = 'all';
const DEFAULT_SELECTED_RELIQUARY_ID: SanctuaryReliquaryKind | null = null;
const DEFAULT_GLYPH_ELEMENT_FILTER: GlyphElementFilter = 'all';
const DEFAULT_SELECTED_GLYPH_ID: GlyphCascadeKind | null = null;

let storeReliquaryFilter: ReliquaryFilter = DEFAULT_RELIQUARY_FILTER;
let storeSelectedReliquaryId: SanctuaryReliquaryKind | null = DEFAULT_SELECTED_RELIQUARY_ID;
let storeGlyphElementFilter: GlyphElementFilter = DEFAULT_GLYPH_ELEMENT_FILTER;
let storeSelectedGlyphId: GlyphCascadeKind | null = DEFAULT_SELECTED_GLYPH_ID;
let reliquariesGlyphsRev = 0;

/** Snapshot of the current module-level Sanctuary Reliquary-Shrines & Glyph-Cascade Arts store state. */
export function getReliquariesGlyphsState(): ReliquariesGlyphsStoreState {
  return {
    reliquaryFilter: storeReliquaryFilter,
    selectedReliquaryId: storeSelectedReliquaryId,
    glyphElementFilter: storeGlyphElementFilter,
    selectedGlyphId: storeSelectedGlyphId,
  };
}

/** Update the active reliquary consecrated/sealed filter in the module store. */
export function setReliquaryFilter(f: ReliquaryFilter): void {
  const normalized = normalizeReliquaryFilter(f);
  if (!normalized || storeReliquaryFilter === normalized) return;
  storeReliquaryFilter = normalized;
  reliquariesGlyphsRev++;
}

/** Select a sanctuary reliquary-shrine in the module store (pass `null` to clear). */
export function selectSanctuaryReliquary(id: SanctuaryReliquaryKind | null): void {
  if (id === null) {
    if (storeSelectedReliquaryId === null) return;
    storeSelectedReliquaryId = null;
    reliquariesGlyphsRev++;
    return;
  }
  const normalized = normalizeSanctuaryReliquaryId(id);
  if (!normalized || storeSelectedReliquaryId === normalized) return;
  storeSelectedReliquaryId = normalized;
  reliquariesGlyphsRev++;
}

/** Update the active glyph-cascade element filter in the module store. */
export function setGlyphElementFilter(f: GlyphElementFilter): void {
  const normalized = normalizeGlyphElementFilter(f);
  if (!normalized || storeGlyphElementFilter === normalized) return;
  storeGlyphElementFilter = normalized;
  reliquariesGlyphsRev++;
}

/** Select an elemental glyph-cascade art in the module store (pass `null` to clear). */
export function selectGlyphCascade(id: GlyphCascadeKind | null): void {
  if (id === null) {
    if (storeSelectedGlyphId === null) return;
    storeSelectedGlyphId = null;
    reliquariesGlyphsRev++;
    return;
  }
  const normalized = normalizeGlyphCascadeId(id);
  if (!normalized || storeSelectedGlyphId === normalized) return;
  storeSelectedGlyphId = normalized;
  reliquariesGlyphsRev++;
}

/** Reset the Sanctuary Reliquary-Shrines & Glyph-Cascade Arts module store back to initial defaults. */
export function resetReliquariesGlyphsStore(): void {
  const changed =
    storeReliquaryFilter !== DEFAULT_RELIQUARY_FILTER ||
    storeSelectedReliquaryId !== DEFAULT_SELECTED_RELIQUARY_ID ||
    storeGlyphElementFilter !== DEFAULT_GLYPH_ELEMENT_FILTER ||
    storeSelectedGlyphId !== DEFAULT_SELECTED_GLYPH_ID;
  storeReliquaryFilter = DEFAULT_RELIQUARY_FILTER;
  storeSelectedReliquaryId = DEFAULT_SELECTED_RELIQUARY_ID;
  storeGlyphElementFilter = DEFAULT_GLYPH_ELEMENT_FILTER;
  storeSelectedGlyphId = DEFAULT_SELECTED_GLYPH_ID;
  if (changed) reliquariesGlyphsRev++;
}

/** Alias for `resetReliquariesGlyphsStore` matching sibling guide stores. */
export const resetReliquariesGlyphsState = resetReliquariesGlyphsStore;

/** Monotonic revision counter bumped whenever reliquary filter, reliquary selection, glyph element filter, or glyph selection changes. */
export function getReliquariesGlyphsRev(): number {
  return reliquariesGlyphsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-shrine Sanctuary Reliquary-Shrines view-model. */
export function sanctuaryReliquariesModel(
  input: SanctuaryReliquariesInput = {},
): SanctuaryReliquariesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: ReliquaryFilter =
    input.filter !== undefined
      ? (normalizeReliquaryFilter(input.filter) ?? DEFAULT_RELIQUARY_FILTER)
      : storeReliquaryFilter;
  const filter = activeFilter;

  const requestedSelected: SanctuaryReliquaryKind | null =
    input.selectedReliquaryId !== undefined
      ? normalizeSanctuaryReliquaryId(input.selectedReliquaryId)
      : input.selectedId !== undefined
        ? normalizeSanctuaryReliquaryId(input.selectedId)
        : storeSelectedReliquaryId;

  const explicitReliquaries = collectConsecratedReliquaries(input.consecratedIds, flags);

  const openWord = t('ui.books:rg_rq_open', capWord('open'));
  const sealedWord = t('ui.books:rg_rq_sealed', capWord('sealed'));
  const selectedWord = t('ui.books:rg_rq_sel', capWord('focused'));
  const pickWord = t('ui.books:rg_rq_pick', capWord('select'));

  let consecratedCount = 0;
  const consecratedBySpec = SANCTUARY_RELIQUARY_SPECS.map((spec) => {
    const consecrated = isSanctuaryReliquaryConsecrated(spec, flags, explicitReliquaries);
    if (consecrated) consecratedCount++;
    return { spec, consecrated };
  });

  const visibleIds: SanctuaryReliquaryKind[] = consecratedBySpec
    .filter(({ consecrated }) =>
      filter === 'all' ? true : filter === 'consecrated' ? consecrated : !consecrated,
    )
    .map(({ spec }) => spec.meta.id);

  const selectedReliquaryId: SanctuaryReliquaryKind | null =
    visibleIds.length === 0
      ? null
      : requestedSelected !== null && visibleIds.includes(requestedSelected)
        ? requestedSelected
        : visibleIds[0];

  const all: readonly SanctuaryReliquaryRow[] = consecratedBySpec.map(({ spec, consecrated }) => {
    const { id, auraRadiusM, accent, darkAccent } = spec.meta;
    const selected = id === selectedReliquaryId;
    return {
      id,
      name: t('ui.books:rg_rq_n.' + id, titleWords(spec.nameToken)),
      siteLabel: t('ui.books:rg_rq_s.' + id, titleWords(spec.siteToken)),
      auraRadiusM,
      auraText: t('ui.books:rg_rq_rad', `${auraRadiusM}${METER_UNIT}`, {
        m: auraRadiusM,
      }),
      auraSummary: t('ui.books:rg_rq_a.' + id, phraseWords(spec.auraToken)),
      consecrated,
      statusLabel: consecrated ? openWord : sealedWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent,
      darkAccent,
    };
  });

  const entries: readonly SanctuaryReliquaryRow[] =
    filter === 'all'
      ? all
      : filter === 'consecrated'
        ? all.filter((entry) => entry.consecrated)
        : all.filter((entry) => !entry.consecrated);

  const totalCount = SANCTUARY_RELIQUARY_SPECS.length;
  const rawTally = `${consecratedCount}/${totalCount}`;
  const shortTally = t('ui.books:rg_rq_short', rawTally, { n: consecratedCount });
  const tallyText = t('ui.books:rg_rq_tally', rawTally, { n: consecratedCount });

  const onFilter =
    input.onFilter ??
    ((f: ReliquaryFilter) => {
      setReliquaryFilter(f);
    });

  const onSelect =
    input.onSelect ??
    input.onSelectReliquary ??
    ((id: SanctuaryReliquaryKind) => {
      selectSanctuaryReliquary(id);
    });

  return {
    filter,
    all,
    entries,
    consecratedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedReliquaryId,
    selectedId: selectedReliquaryId,
    onFilter,
    onSelect,
    onSelectReliquary: onSelect,
  };
}

/** Build the pure 4-glyph Elemental Glyph-Cascade Arts Codex view-model. */
export function glyphCascadesModel(
  input: GlyphCascadesInput = {},
): GlyphCascadesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: GlyphElementFilter =
    input.elementFilter !== undefined
      ? (normalizeGlyphElementFilter(input.elementFilter) ?? DEFAULT_GLYPH_ELEMENT_FILTER)
      : storeGlyphElementFilter;

  const requestedSelected: GlyphCascadeKind | null =
    input.selectedGlyphId !== undefined
      ? normalizeGlyphCascadeId(input.selectedGlyphId)
      : input.selectedCascadeId !== undefined
        ? normalizeGlyphCascadeId(input.selectedCascadeId)
        : input.selectedId !== undefined
          ? normalizeGlyphCascadeId(input.selectedId)
          : storeSelectedGlyphId;

  const explicitGlyphs = collectMasteredGlyphs(input.masteredIds, flags);

  let masteredCount = 0;
  const masteredBySpec = GLYPH_CASCADE_SPECS.map((spec) => {
    const mastered = isGlyphCascadeMastered(spec, flags, explicitGlyphs);
    if (mastered) masteredCount++;
    return { spec, mastered };
  });

  const visibleIds: GlyphCascadeKind[] = masteredBySpec
    .filter(({ spec }) => (elementFilter === 'all' ? true : spec.meta.element === elementFilter))
    .map(({ spec }) => spec.meta.id);

  const selectedGlyphId: GlyphCascadeKind | null =
    visibleIds.length === 0
      ? null
      : requestedSelected !== null && visibleIds.includes(requestedSelected)
        ? requestedSelected
        : visibleIds[0];

  const all: readonly GlyphCascadeRow[] = masteredBySpec.map(({ spec, mastered }) => {
    const { id, element, radiusM, accent, darkAccent } = spec.meta;
    const selected = id === selectedGlyphId;
    const chainSummary = t('ui.books:rg_gl_c.' + id, phraseWords(spec.chainToken));
    return {
      id,
      element,
      name: t('ui.books:rg_gl_n.' + id, titleWords(spec.nameToken)),
      radiusM,
      radiusText: t('ui.books:rg_gl_rad', `${radiusM}${METER_UNIT}`, {
        m: radiusM,
      }),
      glyphTag: t('ui.books:rg_gl_t.' + id, titleWords(spec.tagToken)),
      chainSummary,
      castSummary: chainSummary,
      effectSummary: t('ui.books:rg_gl_e.' + id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent,
      darkAccent,
    };
  });

  const entries: readonly GlyphCascadeRow[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = GLYPH_CASCADE_SPECS.length;
  const tallyText = t('ui.books:rg_gl_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: GlyphElementFilter) => {
      setGlyphElementFilter(el);
    });

  const onSelect =
    input.onSelect ??
    input.onSelectGlyph ??
    input.onSelectCascade ??
    ((id: GlyphCascadeKind) => {
      selectGlyphCascade(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedGlyphId,
    selectedCascadeId: selectedGlyphId,
    selectedId: selectedGlyphId,
    onElementFilter,
    onSelect,
    onSelectGlyph: onSelect,
    onSelectCascade: onSelect,
  };
}
