// Pure view-models and reactive module store for the Celestial Lantern-Spires (4 sculpted
// lantern-spire/bell-shrine/beacon-minaret/eclipse-belfry monuments with aglow/dimmed progress,
// cloister labels, aura radii, filter tabs, and inspection focus) and the Phantom Judgement-Slash
// Arts Grimoire (4 elemental slash arts with element filters, slash radii, cut tags, slash/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const CELESTIAL_SPIRE_IDS = [
  'solar_lantern_spire',
  'glacial_bell_shrine',
  'tempest_beacon_minaret',
  'nightlord_eclipse_belfry',
] as const;
export type CelestialSpireKind = (typeof CELESTIAL_SPIRE_IDS)[number];
export type CelestialSpireId = CelestialSpireKind;

export const SPIRE_FILTERS = ['all', 'lit', 'unlit'] as const;
export type SpireFilter = (typeof SPIRE_FILTERS)[number];

export const PHANTOM_SLASH_IDS = [
  'solar_radiant_draw',
  'glacial_mirror_sever',
  'tempest_gale_judgement',
  'nightlord_void_sever',
] as const;
export type PhantomSlashKind = (typeof PHANTOM_SLASH_IDS)[number];
export type PhantomSlashId = PhantomSlashKind;

export const SLASH_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SlashElementFilter = (typeof SLASH_ELEMENT_FILTERS)[number];

export type SlashElement = 'solar' | 'frost' | 'storm' | 'void';

export interface CelestialSpireEntryModel {
  readonly id: CelestialSpireKind;
  readonly name: string;
  readonly cloisterLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly lit: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CelestialSpiresInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly litIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: SpireFilter;
  readonly selectedSpireId?: CelestialSpireKind | null;
  readonly onFilter?: (f: SpireFilter) => void;
  readonly onSelectSpire?: (id: CelestialSpireKind) => void;
}

export interface CelestialSpiresModel {
  readonly filter
    : SpireFilter;
  readonly all: readonly CelestialSpireEntryModel[];
  readonly entries: readonly CelestialSpireEntryModel[];
  readonly litCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedSpireId: CelestialSpireKind | null;
  readonly onFilter: (f: SpireFilter) => void;
  readonly onSelectSpire: (id: CelestialSpireKind) => void;
}

export interface PhantomSlashEntryModel {
  readonly id: PhantomSlashKind;
  readonly element: SlashElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly cutTag: string;
  readonly slashSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface PhantomSlashesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: SlashElementFilter;
  readonly selectedSlashId?: PhantomSlashKind | null;
  readonly onElementFilter?: (el: SlashElementFilter) => void;
  readonly onSelectSlash?: (id: PhantomSlashKind) => void;
}

export interface PhantomSlashesModel {
  readonly elementFilter: SlashElementFilter;
  readonly all: readonly PhantomSlashEntryModel[];
  readonly entries: readonly PhantomSlashEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedSlashId: PhantomSlashKind | null;
  readonly onElementFilter: (el: SlashElementFilter) => void;
  readonly onSelectSlash: (id: PhantomSlashKind) => void;
}

export interface SpiresSlashesStoreState {
  readonly spireFilter: SpireFilter;
  readonly selectedSpireId: CelestialSpireKind | null;
  readonly slashFilter: SlashElementFilter;
  readonly selectedSlashId: PhantomSlashKind | null;
}

interface CelestialSpireSpec {
  readonly id: CelestialSpireKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly cloisterToken: string;
  readonly auraToken: string;
  readonly litFlags: readonly string[];
}

interface PhantomSlashSpec {
  readonly id: PhantomSlashKind;
  readonly element: SlashElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly slashToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const CELESTIAL_SPIRE_SPECS: readonly CelestialSpireSpec[] = [
  {
    id: 'solar_lantern_spire',
    auraRadiusM: 20,
    accent: 'ember.hi',
    nameToken: 'solar_spire',
    cloisterToken: 'dawn_cloister',
    auraToken: 'solar_flame_spire_aura',
    litFlags: [
      'spire:solar_lantern_spire',
      'celestial_spire:solar_lantern_spire',
      'lantern_spire:solar_lantern_spire',
      'spire_lit:solar_lantern_spire',
      'spire_solar_lantern_spire',
      'celestial_spire_solar_lantern_spire',
      'celestial_spire_dawn',
      'celestial_spire_solar',
      'solar_lantern_spire',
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
    id: 'glacial_bell_shrine',
    auraRadiusM: 18,
    accent: 'cyan.lt',
    nameToken: 'glacial_bell',
    cloisterToken: 'chime_terrace',
    auraToken: 'glacial_chime_ward_aura',
    litFlags: [
      'spire:glacial_bell_shrine',
      'celestial_spire:glacial_bell_shrine',
      'lantern_spire:glacial_bell_shrine',
      'spire_lit:glacial_bell_shrine',
      'spire_glacial_bell_shrine',
      'celestial_spire_glacial_bell_shrine',
      'celestial_spire_glacial',
      'celestial_spire_frost',
      'glacial_bell_shrine',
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
    id: 'tempest_beacon_minaret',
    auraRadiusM: 22,
    accent: 'arm.lt',
    nameToken: 'beacon_minaret',
    cloisterToken: 'gale_ridge',
    auraToken: 'tempest_gale_beacon_aura',
    litFlags: [
      'spire:tempest_beacon_minaret',
      'celestial_spire:tempest_beacon_minaret',
      'lantern_spire:tempest_beacon_minaret',
      'spire_lit:tempest_beacon_minaret',
      'spire_tempest_beacon_minaret',
      'celestial_spire_tempest_beacon_minaret',
      'celestial_spire_tempest',
      'celestial_spire_storm',
      'tempest_beacon_minaret',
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
    id: 'nightlord_eclipse_belfry',
    auraRadiusM: 24,
    accent: 'violet.lt',
    nameToken: 'eclipse_belfry',
    cloisterToken: 'dusk_sanctum',
    auraToken: 'nightlord_dusk_resonance',
    litFlags: [
      'spire:nightlord_eclipse_belfry',
      'celestial_spire:nightlord_eclipse_belfry',
      'lantern_spire:nightlord_eclipse_belfry',
      'spire_lit:nightlord_eclipse_belfry',
      'spire_nightlord_eclipse_belfry',
      'celestial_spire_nightlord_eclipse_belfry',
      'celestial_spire_nightlord',
      'celestial_spire_void',
      'nightlord_eclipse_belfry',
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

const PHANTOM_SLASH_SPECS: readonly PhantomSlashSpec[] = [
  {
    id: 'solar_radiant_draw',
    element: 'solar',
    radiusM: 7,
    accent: 'ember.hi',
    nameToken: 'solar_dawn_draw',
    tagToken: 'solar_cut',
    slashToken: 'dawn_iaido_cleave',
    effectToken: 'flash_draw__sear_stagger',
    masteredFlags: [
      'slash:solar_radiant_draw',
      'phantom_slash:solar_radiant_draw',
      'slash_mastered:solar_radiant_draw',
      'judgement_slash:solar_radiant_draw',
      'slash_solar_radiant_draw',
      'phantom_slash_solar_radiant_draw',
      'phantom_slash_solar',
      'solar_radiant_draw',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_mirror_sever',
    element: 'frost',
    radiusM: 6.5,
    accent: 'cyan.lt',
    nameToken: 'mirror_sever',
    tagToken: 'frost_cut',
    slashToken: 'frost_mirror_cut',
    effectToken: 'ice_cross-cut__rime_snap',
    masteredFlags: [
      'slash:glacial_mirror_sever',
      'phantom_slash:glacial_mirror_sever',
      'slash_mastered:glacial_mirror_sever',
      'judgement_slash:glacial_mirror_sever',
      'slash_glacial_mirror_sever',
      'phantom_slash_glacial_mirror_sever',
      'phantom_slash_frost',
      'phantom_slash_glacial',
      'glacial_mirror_sever',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_gale_judgement',
    element: 'storm',
    radiusM: 8,
    accent: 'arm.lt',
    nameToken: 'gale_judgement',
    tagToken: 'storm_cut',
    slashToken: 'gale_judgment_cut',
    effectToken: 'triple_arc_slash__haste',
    masteredFlags: [
      'slash:tempest_gale_judgement',
      'phantom_slash:tempest_gale_judgement',
      'slash_mastered:tempest_gale_judgement',
      'judgement_slash:tempest_gale_judgement',
      'slash_tempest_gale_judgement',
      'phantom_slash_tempest_gale_judgement',
      'phantom_slash_storm',
      'phantom_slash_tempest',
      'tempest_gale_judgement',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_void_sever',
    element: 'void',
    radiusM: 8.5,
    accent: 'violet.lt',
    nameToken: 'void_sever',
    tagToken: 'void_cut',
    slashToken: 'eclipse_void_cut',
    effectToken: 'phantom_rend__poise_break',
    masteredFlags: [
      'slash:nightlord_void_sever',
      'phantom_slash:nightlord_void_sever',
      'slash_mastered:nightlord_void_sever',
      'judgement_slash:nightlord_void_sever',
      'slash_nightlord_void_sever',
      'phantom_slash_nightlord_void_sever',
      'phantom_slash_void',
      'phantom_slash_nightlord',
      'nightlord_void_sever',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const CELESTIAL_SPIRE_FLAG_PREFIXES = [
  'spire_lit:',
  'celestial_spire:',
  'celestial_spire_',
  'lit_spire:',
  'lantern_spire:',
  'lantern_spire_',
  'spire:',
  'spire_',
  'minaret:',
  'belfry:',
] as const;
const PHANTOM_SLASH_FLAG_PREFIXES = [
  'slash_mastered:',
  'phantom_slash:',
  'phantom_slash_',
  'judgement_slash:',
  'judgement_slash_',
  'judgment_slash:',
  'slash_art:',
  'slash:',
  'slash_',
  'cut:',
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

/** Normalize canonical and alias celestial spire IDs into a `CelestialSpireKind` (or `null`). */
export function normalizeCelestialSpireId(
  raw: string | null | undefined,
): CelestialSpireKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_lantern_spire':
    case 'solar_lantern':
    case 'lantern_spire':
    case 'solar_spire':
    case 'dawn_spire':
    case 'sun_spire':
    case 'dawn_cloister':
    case 'lantern':
    case 'cloister':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_lantern_spire';
    case 'glacial_bell_shrine':
    case 'glacial_bell':
    case 'bell_shrine':
    case 'frost_bell_shrine':
    case 'frost_bell':
    case 'chime_terrace':
    case 'glacial_spire':
    case 'frost_spire':
    case 'bell':
    case 'chime':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_bell_shrine';
    case 'tempest_beacon_minaret':
    case 'tempest_beacon':
    case 'beacon_minaret':
    case 'tempest_minaret':
    case 'storm_minaret':
    case 'gale_minaret':
    case 'gale_ridge':
    case 'tempest_spire':
    case 'storm_spire':
    case 'minaret':
    case 'beacon':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'lightning':
    case 'vajra':
      return 'tempest_beacon_minaret';
    case 'nightlord_eclipse_belfry':
    case 'nightlord_eclipse':
    case 'eclipse_belfry':
    case 'nightlord_belfry':
    case 'void_belfry':
    case 'dusk_sanctum':
    case 'nightlord_spire':
    case 'void_spire':
    case 'eclipse_spire':
    case 'belfry':
    case 'sanctum':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_eclipse_belfry';
    default:
      return null;
  }
}

/** Normalize canonical and alias celestial spire filter tokens into a `SpireFilter` (or `null`). */
export function normalizeSpireFilter(raw: string | null | undefined): SpireFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'lit':
    case 'aglow':
    case 'active':
    case 'kindled':
    case 'open':
    case 'warmed':
    case 'built':
    case 'awake':
    case 'ready':
      return 'lit';
    case 'unlit':
    case 'dimmed':
    case 'dark':
    case 'dormant':
    case 'locked':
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

/** Normalize canonical and alias phantom judgement-slash IDs into a `PhantomSlashKind` (or `null`). */
export function normalizePhantomSlashId(
  raw: string | null | undefined,
): PhantomSlashKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_radiant_draw':
    case 'solar_radiant':
    case 'radiant_draw':
    case 'solar_dawn_draw':
    case 'dawn_draw':
    case 'solar_draw':
    case 'iaido':
    case 'solar_iaido':
    case 'solar_cut':
    case 'solar_slash':
    case 'radiant':
    case 'draw':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_radiant_draw';
    case 'glacial_mirror_sever':
    case 'glacial_mirror':
    case 'mirror_sever':
    case 'mirror_cut':
    case 'glacial_sever':
    case 'frost_sever':
    case 'frost_mirror':
    case 'frost_cut':
    case 'frost_slash':
    case 'mirror':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_mirror_sever';
    case 'tempest_gale_judgement':
    case 'tempest_gale_judgment':
    case 'tempest_gale':
    case 'gale_judgement':
    case 'gale_judgment':
    case 'storm_judgement':
    case 'storm_judgment':
    case 'tempest_judgement':
    case 'tempest_judgment':
    case 'storm_cut':
    case 'storm_slash':
    case 'judgement':
    case 'judgment':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_gale_judgement';
    case 'nightlord_void_sever':
    case 'nightlord_void':
    case 'void_sever':
    case 'nightlord_sever':
    case 'destined_cut':
    case 'destined_sever':
    case 'eclipse_sever':
    case 'eclipse_cut':
    case 'void_cut':
    case 'void_slash':
    case 'phantom_sever':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'phantom':
    case 'kalanasa':
      return 'nightlord_void_sever';
    default:
      return null;
  }
}

/** Normalize canonical and alias phantom slash element filter tokens into a `SlashElementFilter` (or `null`). */
export function normalizeSlashElementFilter(
  raw: string | null | undefined,
): SlashElementFilter | null {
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
    case 'radiant':
    case 'iaido':
    case 'draw':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
    case 'mirror':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'thunder':
    case 'wind':
    case 'lightning':
    case 'arc':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'dusk':
    case 'phantom':
    case 'shadow':
    case 'abyssal':
      return 'void';
    default:
      return null;
  }
}

function collectLitSpires(
  litIds: CelestialSpiresInput['litIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CelestialSpireKind> {
  const result = new Set<CelestialSpireKind>();
  if (litIds) {
    for (const raw of litIds) {
      const id = normalizeCelestialSpireId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of CELESTIAL_SPIRE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of CELESTIAL_SPIRE_IDS) result.add(id);
      } else {
        const id = normalizeCelestialSpireId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCelestialSpireLit(
  spec: CelestialSpireSpec,
  flags: ReadonlySet<string>,
  explicitSpires: ReadonlySet<CelestialSpireKind>,
): boolean {
  if (explicitSpires.has(spec.id)) return true;
  for (const f of spec.litFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredSlashes(
  masteredIds: PhantomSlashesInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<PhantomSlashKind> {
  const result = new Set<PhantomSlashKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizePhantomSlashId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of PHANTOM_SLASH_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of PHANTOM_SLASH_IDS) result.add(id);
      } else {
        const id = normalizePhantomSlashId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isPhantomSlashMastered(
  spec: PhantomSlashSpec,
  flags: ReadonlySet<string>,
  explicitSlashes: ReadonlySet<PhantomSlashKind>,
): boolean {
  if (explicitSlashes.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_SPIRE_FILTER: SpireFilter = 'all';
const DEFAULT_SELECTED_SPIRE_ID: CelestialSpireKind | null = null;
const DEFAULT_SLASH_FILTER: SlashElementFilter = 'all';
const DEFAULT_SELECTED_SLASH_ID: PhantomSlashKind | null = null;

let storeSpireFilter: SpireFilter = DEFAULT_SPIRE_FILTER;
let storeSelectedSpireId: CelestialSpireKind | null = DEFAULT_SELECTED_SPIRE_ID;
let storeSlashFilter: SlashElementFilter = DEFAULT_SLASH_FILTER;
let storeSelectedSlashId: PhantomSlashKind | null = DEFAULT_SELECTED_SLASH_ID;
let spiresSlashesRev = 0;

/** Snapshot of the current module-level Celestial Lantern-Spires & Phantom Judgement-Slash Arts store state. */
export function getSpiresSlashesState(): SpiresSlashesStoreState {
  return {
    spireFilter: storeSpireFilter,
    selectedSpireId: storeSelectedSpireId,
    slashFilter: storeSlashFilter,
    selectedSlashId: storeSelectedSlashId,
  };
}

/** Update the active celestial spire aglow/dimmed filter in the module store. */
export function setSpireFilter(f: SpireFilter): void {
  const normalized = normalizeSpireFilter(f);
  if (!normalized || storeSpireFilter === normalized) return;
  storeSpireFilter = normalized;
  spiresSlashesRev++;
}

/** Select a celestial spire in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCelestialSpire(id: CelestialSpireKind | null): void {
  if (id === null) {
    if (storeSelectedSpireId === null) return;
    storeSelectedSpireId = null;
    spiresSlashesRev++;
    return;
  }
  const normalized = normalizeCelestialSpireId(id);
  if (!normalized) return;
  storeSelectedSpireId = storeSelectedSpireId === normalized ? null : normalized;
  spiresSlashesRev++;
}

/** Update the active phantom slash element filter in the module store. */
export function setSlashFilter(el: SlashElementFilter): void {
  const normalized = normalizeSlashElementFilter(el);
  if (!normalized || storeSlashFilter === normalized) return;
  storeSlashFilter = normalized;
  spiresSlashesRev++;
}

/** Select a phantom judgement-slash art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectPhantomSlash(id: PhantomSlashKind | null): void {
  if (id === null) {
    if (storeSelectedSlashId === null) return;
    storeSelectedSlashId = null;
    spiresSlashesRev++;
    return;
  }
  const normalized = normalizePhantomSlashId(id);
  if (!normalized) return;
  storeSelectedSlashId = storeSelectedSlashId === normalized ? null : normalized;
  spiresSlashesRev++;
}

/** Reset the Celestial Lantern-Spires & Phantom Judgement-Slash Arts module store back to initial defaults. */
export function resetSpiresSlashesState(): void {
  const changed =
    storeSpireFilter !== DEFAULT_SPIRE_FILTER ||
    storeSelectedSpireId !== DEFAULT_SELECTED_SPIRE_ID ||
    storeSlashFilter !== DEFAULT_SLASH_FILTER ||
    storeSelectedSlashId !== DEFAULT_SELECTED_SLASH_ID;
  storeSpireFilter = DEFAULT_SPIRE_FILTER;
  storeSelectedSpireId = DEFAULT_SELECTED_SPIRE_ID;
  storeSlashFilter = DEFAULT_SLASH_FILTER;
  storeSelectedSlashId = DEFAULT_SELECTED_SLASH_ID;
  if (changed) spiresSlashesRev++;
}

/** Monotonic revision counter bumped whenever spire filter, spire selection, slash filter, or slash selection changes. */
export function getSpiresSlashesRev(): number {
  return spiresSlashesRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-spire Celestial Lantern-Spires view-model. */
export function celestialSpiresModel(input: CelestialSpiresInput = {}): CelestialSpiresModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: SpireFilter =
    input.filter !== undefined
      ? (normalizeSpireFilter(input.filter) ?? DEFAULT_SPIRE_FILTER)
      : storeSpireFilter;
  const filter = activeFilter;
  const selectedSpireId: CelestialSpireKind | null =
    input.selectedSpireId !== undefined
      ? normalizeCelestialSpireId(input.selectedSpireId)
      : storeSelectedSpireId;

  const explicitSpires = collectLitSpires(input.litIds, flags);

  const litWord = t('ui.books:vs_sp_lit', capWord('aglow'));
  const unlitWord = t('ui.books:vs_sp_unlit', capWord('dimmed'));
  const selectedWord = t('ui.books:vs_sp_sel', capWord('focused'));
  const pickWord = t('ui.books:vs_sp_pick', capWord('select'));

  let litCount = 0;

  const all: readonly CelestialSpireEntryModel[] = CELESTIAL_SPIRE_SPECS.map((spec) => {
    const lit = isCelestialSpireLit(spec, flags, explicitSpires);
    if (lit) litCount++;
    const selected = spec.id === selectedSpireId;

    return {
      id: spec.id,
      name: t('ui.books:vs_sp_n.' + spec.id, titleWords(spec.nameToken)),
      cloisterLabel: t('ui.books:vs_sp_c.' + spec.id, titleWords(spec.cloisterToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:vs_sp_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:vs_sp_a.' + spec.id, phraseWords(spec.auraToken)),
      lit,
      statusLabel: lit ? litWord : unlitWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly CelestialSpireEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'lit'
        ? all.filter((entry) => entry.lit)
        : all.filter((entry) => !entry.lit);

  const totalCount = CELESTIAL_SPIRE_SPECS.length;
  const rawTally = `${litCount}/${totalCount}`;
  const shortTally = t('ui.books:vs_sp_short', rawTally, { n: litCount });
  const tallyText = t('ui.books:vs_sp_tally', rawTally, { n: litCount });

  const onFilter =
    input.onFilter ??
    ((f: SpireFilter) => {
      setSpireFilter(f);
    });

  const onSelectSpire =
    input.onSelectSpire ??
    ((id: CelestialSpireKind) => {
      selectCelestialSpire(id);
    });

  return {
    filter,
    all,
    entries,
    litCount,
    totalCount,
    shortTally,
    tallyText,
    selectedSpireId,
    onFilter,
    onSelectSpire,
  };
}

/** Build the pure 4-art Phantom Judgement-Slash Arts Grimoire view-model. */
export function phantomSlashesModel(input: PhantomSlashesInput = {}): PhantomSlashesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: SlashElementFilter =
    input.elementFilter !== undefined
      ? (normalizeSlashElementFilter(input.elementFilter) ?? DEFAULT_SLASH_FILTER)
      : storeSlashFilter;
  const selectedSlashId: PhantomSlashKind | null =
    input.selectedSlashId !== undefined
      ? normalizePhantomSlashId(input.selectedSlashId)
      : storeSelectedSlashId;

  const explicitSlashes = collectMasteredSlashes(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly PhantomSlashEntryModel[] = PHANTOM_SLASH_SPECS.map((spec) => {
    const mastered = isPhantomSlashMastered(spec, flags, explicitSlashes);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedSlashId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:vs_sl_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:vs_sl_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      cutTag: t('ui.books:vs_sl_t.' + spec.id, titleWords(spec.tagToken)),
      slashSummary: t('ui.books:vs_sl_w.' + spec.id, phraseWords(spec.slashToken)),
      effectSummary: t('ui.books:vs_sl_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly PhantomSlashEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = PHANTOM_SLASH_SPECS.length;
  const tallyText = t('ui.books:vs_sl_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: SlashElementFilter) => {
      setSlashFilter(el);
    });

  const onSelectSlash =
    input.onSelectSlash ??
    ((id: PhantomSlashKind) => {
      selectPhantomSlash(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedSlashId,
    onElementFilter,
    onSelectSlash,
  };
}
