// Pure view-models and reactive module store for the Sanctuary Sun-Pavilions (4 sculpted
// rest rotundas/arbors/pavilions/gazebos with warmed/sheltered progress, court labels, aura radii,
// filter tabs, and inspection focus) and the Resonance Pulse-Wave Arts Grimoire (4 elemental pulse
// arts with element filters, wave radii, pulse tags, wave/effect summaries, mastery detection, and
// selection). Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token
// fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_PAVILION_IDS = [
  'dawn_colonnade_gazebo',
  'glacial_crystal_arbor',
  'tempest_wind_pavilion',
  'nightlord_veil_rotunda',
] as const;
export type SanctuaryPavilionKind = (typeof SANCTUARY_PAVILION_IDS)[number];
export type SanctuaryPavilionId = SanctuaryPavilionKind;

export const PAVILION_FILTERS = ['all', 'warmed', 'sheltered'] as const;
export type PavilionFilter = (typeof PAVILION_FILTERS)[number];

export const RESONANCE_PULSE_IDS = [
  'solar_flare_ripple',
  'glacial_frost_nova',
  'tempest_sonic_boom',
  'nightlord_abyssal_toll',
] as const;
export type ResonancePulseKind = (typeof RESONANCE_PULSE_IDS)[number];
export type ResonancePulseId = ResonancePulseKind;

export const PULSE_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type PulseElementFilter = (typeof PULSE_ELEMENT_FILTERS)[number];

export type PulseElement = 'solar' | 'frost' | 'storm' | 'void';

export interface SanctuaryPavilionEntryModel {
  readonly id: SanctuaryPavilionKind;
  readonly name: string;
  readonly courtLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly warmed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SanctuaryPavilionsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly warmedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: PavilionFilter;
  readonly selectedPavilionId?: SanctuaryPavilionKind | null;
  readonly onFilter?: (f: PavilionFilter) => void;
  readonly onSelectPavilion?: (id: SanctuaryPavilionKind) => void;
}

export interface SanctuaryPavilionsModel {
  readonly filter
    : PavilionFilter;
  readonly all: readonly SanctuaryPavilionEntryModel[];
  readonly entries: readonly SanctuaryPavilionEntryModel[];
  readonly warmedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedPavilionId: SanctuaryPavilionKind | null;
  readonly onFilter: (f: PavilionFilter) => void;
  readonly onSelectPavilion: (id: SanctuaryPavilionKind) => void;
}

export interface ResonancePulseEntryModel {
  readonly id: ResonancePulseKind;
  readonly element: PulseElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly pulseTag: string;
  readonly waveSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface ResonancePulsesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: PulseElementFilter;
  readonly selectedPulseId?: ResonancePulseKind | null;
  readonly onElementFilter?: (el: PulseElementFilter) => void;
  readonly onSelectPulse?: (id: ResonancePulseKind) => void;
}

export interface ResonancePulsesModel {
  readonly elementFilter: PulseElementFilter;
  readonly all: readonly ResonancePulseEntryModel[];
  readonly entries: readonly ResonancePulseEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedPulseId: ResonancePulseKind | null;
  readonly onElementFilter: (el: PulseElementFilter) => void;
  readonly onSelectPulse: (id: ResonancePulseKind) => void;
}

export interface PavilionsPulsesStoreState {
  readonly pavilionFilter: PavilionFilter;
  readonly selectedPavilionId: SanctuaryPavilionKind | null;
  readonly pulseFilter: PulseElementFilter;
  readonly selectedPulseId: ResonancePulseKind | null;
}

interface SanctuaryPavilionSpec {
  readonly id: SanctuaryPavilionKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly courtToken: string;
  readonly auraToken: string;
  readonly warmedFlags: readonly string[];
}

interface ResonancePulseSpec {
  readonly id: ResonancePulseKind;
  readonly element: PulseElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly waveToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_PAVILION_SPECS: readonly SanctuaryPavilionSpec[] = [
  {
    id: 'dawn_colonnade_gazebo',
    auraRadiusM: 18,
    accent: 'ember.hi',
    nameToken: 'dawn_gazebo',
    courtToken: 'garden_court',
    auraToken: 'ivory_rotunda__rest_aura',
    warmedFlags: [
      'pavilion:dawn_colonnade_gazebo',
      'sanctuary_pavilion:dawn_colonnade_gazebo',
      'sun_pavilion:dawn_colonnade_gazebo',
      'pavilion_warmed:dawn_colonnade_gazebo',
      'pavilion_dawn_colonnade_gazebo',
      'sanctuary_pavilion_dawn_colonnade_gazebo',
      'sanctuary_pavilion_dawn',
      'sanctuary_pavilion_solar',
      'dawn_colonnade_gazebo',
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
    id: 'glacial_crystal_arbor',
    auraRadiusM: 16,
    accent: 'cyan.lt',
    nameToken: 'crystal_arbor',
    courtToken: 'frost_ledge',
    auraToken: 'granite_ribs__clarity_ward',
    warmedFlags: [
      'pavilion:glacial_crystal_arbor',
      'sanctuary_pavilion:glacial_crystal_arbor',
      'sun_pavilion:glacial_crystal_arbor',
      'pavilion_warmed:glacial_crystal_arbor',
      'pavilion_glacial_crystal_arbor',
      'sanctuary_pavilion_glacial_crystal_arbor',
      'sanctuary_pavilion_glacial',
      'sanctuary_pavilion_frost',
      'glacial_crystal_arbor',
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
    id: 'tempest_wind_pavilion',
    auraRadiusM: 20,
    accent: 'arm.lt',
    nameToken: 'wind_pavilion',
    courtToken: 'sky_terrace',
    auraToken: 'bronze_eaves__gale_lift',
    warmedFlags: [
      'pavilion:tempest_wind_pavilion',
      'sanctuary_pavilion:tempest_wind_pavilion',
      'sun_pavilion:tempest_wind_pavilion',
      'pavilion_warmed:tempest_wind_pavilion',
      'pavilion_tempest_wind_pavilion',
      'sanctuary_pavilion_tempest_wind_pavilion',
      'sanctuary_pavilion_tempest',
      'sanctuary_pavilion_storm',
      'tempest_wind_pavilion',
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
    id: 'nightlord_veil_rotunda',
    auraRadiusM: 18,
    accent: 'violet.lt',
    nameToken: 'veil_rotunda',
    courtToken: 'hollow_court',
    auraToken: 'obsidian_ring__shade_calm',
    warmedFlags: [
      'pavilion:nightlord_veil_rotunda',
      'sanctuary_pavilion:nightlord_veil_rotunda',
      'sun_pavilion:nightlord_veil_rotunda',
      'pavilion_warmed:nightlord_veil_rotunda',
      'pavilion_nightlord_veil_rotunda',
      'sanctuary_pavilion_nightlord_veil_rotunda',
      'sanctuary_pavilion_nightlord',
      'sanctuary_pavilion_void',
      'nightlord_veil_rotunda',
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

const RESONANCE_PULSE_SPECS: readonly ResonancePulseSpec[] = [
  {
    id: 'solar_flare_ripple',
    element: 'solar',
    radiusM: 8,
    accent: 'ember.hi',
    nameToken: 'flare_ripple',
    tagToken: 'solar_pulse',
    waveToken: 'gold_shock_wave',
    effectToken: 'armour_sear__poise_stagger',
    masteredFlags: [
      'pulse:solar_flare_ripple',
      'resonance_pulse:solar_flare_ripple',
      'pulse_mastered:solar_flare_ripple',
      'pulse_wave:solar_flare_ripple',
      'pulse_solar_flare_ripple',
      'resonance_pulse_solar_flare_ripple',
      'resonance_pulse_solar',
      'solar_flare_ripple',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_frost_nova',
    element: 'frost',
    radiusM: 7.5,
    accent: 'cyan.lt',
    nameToken: 'frost_nova',
    tagToken: 'frost_pulse',
    waveToken: 'cryo_ice_ring',
    effectToken: 'deep_chill__frost_crack',
    masteredFlags: [
      'pulse:glacial_frost_nova',
      'resonance_pulse:glacial_frost_nova',
      'pulse_mastered:glacial_frost_nova',
      'pulse_wave:glacial_frost_nova',
      'pulse_glacial_frost_nova',
      'resonance_pulse_glacial_frost_nova',
      'resonance_pulse_frost',
      'resonance_pulse_glacial',
      'glacial_frost_nova',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_sonic_boom',
    element: 'storm',
    radiusM: 9,
    accent: 'arm.lt',
    nameToken: 'sonic_boom',
    tagToken: 'storm_pulse',
    waveToken: 'cobalt_gale_wave',
    effectToken: 'gale_knockback__haste_surge',
    masteredFlags: [
      'pulse:tempest_sonic_boom',
      'resonance_pulse:tempest_sonic_boom',
      'pulse_mastered:tempest_sonic_boom',
      'pulse_wave:tempest_sonic_boom',
      'pulse_tempest_sonic_boom',
      'resonance_pulse_tempest_sonic_boom',
      'resonance_pulse_storm',
      'resonance_pulse_tempest',
      'tempest_sonic_boom',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_abyssal_toll',
    element: 'void',
    radiusM: 8.5,
    accent: 'violet.lt',
    nameToken: 'abyssal_toll',
    tagToken: 'void_pulse',
    waveToken: 'dark_bell_wave',
    effectToken: 'poise_drain__void_silence',
    masteredFlags: [
      'pulse:nightlord_abyssal_toll',
      'resonance_pulse:nightlord_abyssal_toll',
      'pulse_mastered:nightlord_abyssal_toll',
      'pulse_wave:nightlord_abyssal_toll',
      'pulse_nightlord_abyssal_toll',
      'resonance_pulse_nightlord_abyssal_toll',
      'resonance_pulse_void',
      'resonance_pulse_nightlord',
      'nightlord_abyssal_toll',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_PAVILION_FLAG_PREFIXES = [
  'pavilion_warmed:',
  'sanctuary_pavilion:',
  'sanctuary_pavilion_',
  'warmed_pavilion:',
  'sun_pavilion:',
  'sun_pavilion_',
  'pavilion:',
  'pavilion_',
  'arbor:',
  'gazebo:',
  'rotunda:',
] as const;
const RESONANCE_PULSE_FLAG_PREFIXES = [
  'pulse_mastered:',
  'resonance_pulse:',
  'resonance_pulse_',
  'pulse_wave:',
  'pulse_wave_',
  'pulse_art:',
  'pulse:',
  'pulse_',
  'ripple:',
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

/** Normalize canonical and alias sanctuary pavilion IDs into a `SanctuaryPavilionKind` (or `null`). */
export function normalizeSanctuaryPavilionId(
  raw: string | null | undefined,
): SanctuaryPavilionKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'dawn_colonnade_gazebo':
    case 'dawn_colonnade':
    case 'dawn_gazebo':
    case 'colonnade_gazebo':
    case 'solar_gazebo':
    case 'solar_pavilion':
    case 'dawn_pavilion':
    case 'sun_pavilion':
    case 'sun_gazebo':
    case 'garden_gazebo':
    case 'gazebo':
    case 'colonnade':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'dawn_colonnade_gazebo';
    case 'glacial_crystal_arbor':
    case 'glacial_crystal':
    case 'glacial_arbor':
    case 'crystal_arbor':
    case 'frost_arbor':
    case 'frost_pavilion':
    case 'glacial_pavilion':
    case 'ice_arbor':
    case 'arbor':
    case 'crystal':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_crystal_arbor';
    case 'tempest_wind_pavilion':
    case 'tempest_wind':
    case 'tempest_pavilion':
    case 'wind_pavilion':
    case 'storm_pavilion':
    case 'gale_pavilion':
    case 'sky_pavilion':
    case 'wind_pagoda':
    case 'tempest_pagoda':
    case 'pavilion':
    case 'wind':
    case 'pagoda':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'lightning':
    case 'vajra':
      return 'tempest_wind_pavilion';
    case 'nightlord_veil_rotunda':
    case 'nightlord_veil':
    case 'nightlord_rotunda':
    case 'veil_rotunda':
    case 'void_rotunda':
    case 'void_pavilion':
    case 'eclipse_rotunda':
    case 'nightlord_pavilion':
    case 'hollow_rotunda':
    case 'rotunda':
    case 'veil':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_veil_rotunda';
    default:
      return null;
  }
}

/** Normalize canonical and alias sanctuary pavilion filter tokens into a `PavilionFilter` (or `null`). */
export function normalizePavilionFilter(
  raw: string | null | undefined,
): PavilionFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'warmed':
    case 'lit':
    case 'active':
    case 'open':
    case 'kindled':
    case 'built':
    case 'awake':
    case 'ready':
      return 'warmed';
    case 'sheltered':
    case 'unlit':
    case 'quiet':
    case 'dormant':
    case 'unbuilt':
    case 'resting':
    case 'locked':
    case 'inactive':
    case 'idle':
    case 'sealed':
    case 'pending':
      return 'sheltered';
    default:
      return null;
  }
}

/** Normalize canonical and alias resonance pulse IDs into a `ResonancePulseKind` (or `null`). */
export function normalizeResonancePulseId(
  raw: string | null | undefined,
): ResonancePulseKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_flare_ripple':
    case 'solar_flare':
    case 'flare_ripple':
    case 'solar_ripple':
    case 'solar_pulse':
    case 'sun_ripple':
    case 'dawn_ripple':
    case 'flare':
    case 'ripple':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_flare_ripple';
    case 'glacial_frost_nova':
    case 'glacial_frost':
    case 'frost_nova':
    case 'glacial_nova':
    case 'frost_pulse':
    case 'ice_nova':
    case 'cryo_nova':
    case 'nova':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'glacies':
      return 'glacial_frost_nova';
    case 'tempest_sonic_boom':
    case 'tempest_sonic':
    case 'sonic_boom':
    case 'tempest_boom':
    case 'storm_boom':
    case 'storm_pulse':
    case 'gale_boom':
    case 'sonic':
    case 'boom':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_sonic_boom';
    case 'nightlord_abyssal_toll':
    case 'nightlord_abyssal':
    case 'abyssal_toll':
    case 'nightlord_toll':
    case 'void_toll':
    case 'void_pulse':
    case 'eclipse_toll':
    case 'abyssal':
    case 'toll':
    case 'bell':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_abyssal_toll';
    default:
      return null;
  }
}

/** Normalize canonical and alias resonance pulse element filter tokens into a `PulseElementFilter` (or `null`). */
export function normalizePulseElementFilter(
  raw: string | null | undefined,
): PulseElementFilter | null {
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
    case 'flare':
    case 'ripple':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
    case 'nova':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'thunder':
    case 'lightning':
    case 'sonic':
    case 'boom':
    case 'arc':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'abyssal':
    case 'dusk':
    case 'shadow':
    case 'toll':
      return 'void';
    default:
      return null;
  }
}

function collectWarmedPavilions(
  warmedIds: SanctuaryPavilionsInput['warmedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryPavilionKind> {
  const result = new Set<SanctuaryPavilionKind>();
  if (warmedIds) {
    for (const raw of warmedIds) {
      const id = normalizeSanctuaryPavilionId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_PAVILION_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_PAVILION_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryPavilionId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryPavilionWarmed(
  spec: SanctuaryPavilionSpec,
  flags: ReadonlySet<string>,
  explicitPavilions: ReadonlySet<SanctuaryPavilionKind>,
): boolean {
  if (explicitPavilions.has(spec.id)) return true;
  for (const f of spec.warmedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredPulses(
  masteredIds: ResonancePulsesInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<ResonancePulseKind> {
  const result = new Set<ResonancePulseKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeResonancePulseId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of RESONANCE_PULSE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of RESONANCE_PULSE_IDS) result.add(id);
      } else {
        const id = normalizeResonancePulseId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isResonancePulseMastered(
  spec: ResonancePulseSpec,
  flags: ReadonlySet<string>,
  explicitPulses: ReadonlySet<ResonancePulseKind>,
): boolean {
  if (explicitPulses.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_PAVILION_FILTER: PavilionFilter = 'all';
const DEFAULT_SELECTED_PAVILION_ID: SanctuaryPavilionKind | null = null;
const DEFAULT_PULSE_FILTER: PulseElementFilter = 'all';
const DEFAULT_SELECTED_PULSE_ID: ResonancePulseKind | null = null;

let storePavilionFilter: PavilionFilter = DEFAULT_PAVILION_FILTER;
let storeSelectedPavilionId: SanctuaryPavilionKind | null = DEFAULT_SELECTED_PAVILION_ID;
let storePulseFilter: PulseElementFilter = DEFAULT_PULSE_FILTER;
let storeSelectedPulseId: ResonancePulseKind | null = DEFAULT_SELECTED_PULSE_ID;
let pavilionsPulsesRev = 0;

/** Snapshot of the current module-level Sanctuary Sun-Pavilions & Resonance Pulse-Wave Arts store state. */
export function getPavilionsPulsesState(): PavilionsPulsesStoreState {
  return {
    pavilionFilter: storePavilionFilter,
    selectedPavilionId: storeSelectedPavilionId,
    pulseFilter: storePulseFilter,
    selectedPulseId: storeSelectedPulseId,
  };
}

/** Update the active sanctuary pavilion warmed/sheltered filter in the module store. */
export function setPavilionFilter(f: PavilionFilter): void {
  const normalized = normalizePavilionFilter(f);
  if (!normalized || storePavilionFilter === normalized) return;
  storePavilionFilter = normalized;
  pavilionsPulsesRev++;
}

/** Select a sanctuary pavilion in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSanctuaryPavilion(id: SanctuaryPavilionKind | null): void {
  if (id === null) {
    if (storeSelectedPavilionId === null) return;
    storeSelectedPavilionId = null;
    pavilionsPulsesRev++;
    return;
  }
  const normalized = normalizeSanctuaryPavilionId(id);
  if (!normalized) return;
  storeSelectedPavilionId = storeSelectedPavilionId === normalized ? null : normalized;
  pavilionsPulsesRev++;
}

/** Update the active resonance pulse element filter in the module store. */
export function setPulseFilter(el: PulseElementFilter): void {
  const normalized = normalizePulseElementFilter(el);
  if (!normalized || storePulseFilter === normalized) return;
  storePulseFilter = normalized;
  pavilionsPulsesRev++;
}

/** Select a resonance pulse-wave art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectResonancePulse(id: ResonancePulseKind | null): void {
  if (id === null) {
    if (storeSelectedPulseId === null) return;
    storeSelectedPulseId = null;
    pavilionsPulsesRev++;
    return;
  }
  const normalized = normalizeResonancePulseId(id);
  if (!normalized) return;
  storeSelectedPulseId = storeSelectedPulseId === normalized ? null : normalized;
  pavilionsPulsesRev++;
}

/** Reset the Sanctuary Sun-Pavilions & Resonance Pulse-Wave Arts module store back to initial defaults. */
export function resetPavilionsPulsesState(): void {
  const changed =
    storePavilionFilter !== DEFAULT_PAVILION_FILTER ||
    storeSelectedPavilionId !== DEFAULT_SELECTED_PAVILION_ID ||
    storePulseFilter !== DEFAULT_PULSE_FILTER ||
    storeSelectedPulseId !== DEFAULT_SELECTED_PULSE_ID;
  storePavilionFilter = DEFAULT_PAVILION_FILTER;
  storeSelectedPavilionId = DEFAULT_SELECTED_PAVILION_ID;
  storePulseFilter = DEFAULT_PULSE_FILTER;
  storeSelectedPulseId = DEFAULT_SELECTED_PULSE_ID;
  if (changed) pavilionsPulsesRev++;
}

/** Monotonic revision counter bumped whenever pavilion filter, pavilion selection, pulse filter, or pulse selection changes. */
export function getPavilionsPulsesRev(): number {
  return pavilionsPulsesRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-pavilion Sanctuary Sun-Pavilions view-model. */
export function sanctuaryPavilionsModel(
  input: SanctuaryPavilionsInput = {},
): SanctuaryPavilionsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: PavilionFilter =
    input.filter !== undefined
      ? (normalizePavilionFilter(input.filter) ?? DEFAULT_PAVILION_FILTER)
      : storePavilionFilter;
  const filter = activeFilter;
  const selectedPavilionId: SanctuaryPavilionKind | null =
    input.selectedPavilionId !== undefined
      ? normalizeSanctuaryPavilionId(input.selectedPavilionId)
      : storeSelectedPavilionId;

  const explicitPavilions = collectWarmedPavilions(input.warmedIds, flags);

  const warmedWord = t('ui.books:sl_pv_warm', capWord('warmed'));
  const shelteredWord = t('ui.books:sl_pv_shelt', capWord('sheltered'));
  const selectedWord = t('ui.books:sl_pv_sel', capWord('focused'));
  const pickWord = t('ui.books:sl_pv_pick', capWord('select'));

  let warmedCount = 0;

  const all: readonly SanctuaryPavilionEntryModel[] = SANCTUARY_PAVILION_SPECS.map((spec) => {
    const warmed = isSanctuaryPavilionWarmed(spec, flags, explicitPavilions);
    if (warmed) warmedCount++;
    const selected = spec.id === selectedPavilionId;

    return {
      id: spec.id,
      name: t('ui.books:sl_pv_n.' + spec.id, titleWords(spec.nameToken)),
      courtLabel: t('ui.books:sl_pv_c.' + spec.id, titleWords(spec.courtToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:sl_pv_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:sl_pv_a.' + spec.id, phraseWords(spec.auraToken)),
      warmed,
      statusLabel: warmed ? warmedWord : shelteredWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly SanctuaryPavilionEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'warmed'
        ? all.filter((entry) => entry.warmed)
        : all.filter((entry) => !entry.warmed);

  const totalCount = SANCTUARY_PAVILION_SPECS.length;
  const rawTally = `${warmedCount}/${totalCount}`;
  const shortTally = t('ui.books:sl_pv_short', rawTally, { n: warmedCount });
  const tallyText = t('ui.books:sl_pv_tally', rawTally, { n: warmedCount });

  const onFilter =
    input.onFilter ??
    ((f: PavilionFilter) => {
      setPavilionFilter(f);
    });

  const onSelectPavilion =
    input.onSelectPavilion ??
    ((id: SanctuaryPavilionKind) => {
      selectSanctuaryPavilion(id);
    });

  return {
    filter,
    all,
    entries,
    warmedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedPavilionId,
    onFilter,
    onSelectPavilion,
  };
}

/** Build the pure 4-art Resonance Pulse-Wave Arts Grimoire view-model. */
export function resonancePulsesModel(input: ResonancePulsesInput = {}): ResonancePulsesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: PulseElementFilter =
    input.elementFilter !== undefined
      ? (normalizePulseElementFilter(input.elementFilter) ?? DEFAULT_PULSE_FILTER)
      : storePulseFilter;
  const selectedPulseId: ResonancePulseKind | null =
    input.selectedPulseId !== undefined
      ? normalizeResonancePulseId(input.selectedPulseId)
      : storeSelectedPulseId;

  const explicitPulses = collectMasteredPulses(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly ResonancePulseEntryModel[] = RESONANCE_PULSE_SPECS.map((spec) => {
    const mastered = isResonancePulseMastered(spec, flags, explicitPulses);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedPulseId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:sl_pw_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:sl_pw_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      pulseTag: t('ui.books:sl_pw_t.' + spec.id, titleWords(spec.tagToken)),
      waveSummary: t('ui.books:sl_pw_w.' + spec.id, phraseWords(spec.waveToken)),
      effectSummary: t('ui.books:sl_pw_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly ResonancePulseEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = RESONANCE_PULSE_SPECS.length;
  const tallyText = t('ui.books:sl_pw_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: PulseElementFilter) => {
      setPulseFilter(el);
    });

  const onSelectPulse =
    input.onSelectPulse ??
    ((id: ResonancePulseKind) => {
      selectResonancePulse(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedPulseId,
    onElementFilter,
    onSelectPulse,
  };
}
