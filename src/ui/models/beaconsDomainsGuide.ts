// Pure view-models and reactive module store for the Waybeacons Network (4 sculpted world
// waybeacons with lit/unlit progress, sight radii, zone perks, filter tabs, and inspection focus)
// and the Domain Novas Grimoire (4 elemental boss domain-nova telegraphs with element filters,
// charge timings, blast radii, phase summaries, counter cues, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const WAYBEACON_IDS = [
  'dawn_lighthouse_beacon',
  'frost_aurora_spire',
  'sky_citadel_orrery',
  'eclipse_omen_monolith',
] as const;
export type WaybeaconId = (typeof WAYBEACON_IDS)[number];

export const WAYBEACON_FILTERS = ['all', 'lit', 'unlit'] as const;
export type WaybeaconFilter = (typeof WAYBEACON_FILTERS)[number];

export const DOMAIN_NOVA_IDS = [
  'solar_corona_nova',
  'glacial_absolute_zero',
  'tempest_maelstrom_surge',
  'nightlord_eclipse_domain',
] as const;
export type DomainNovaId = (typeof DOMAIN_NOVA_IDS)[number];

export const NOVA_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type NovaElementFilter = (typeof NOVA_ELEMENT_FILTERS)[number];

export type NovaElement = 'solar' | 'frost' | 'storm' | 'void';

export interface WaybeaconEntryModel {
  readonly id: WaybeaconId;
  readonly name: string;
  readonly zoneLabel: string;
  readonly sightRadiusM: number;
  readonly radiusText: string;
  readonly perkSummary: string;
  readonly lit: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface WaybeaconsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly litIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: WaybeaconFilter;
  readonly selectedBeaconId?: WaybeaconId | null;
  readonly onFilter?: (f: WaybeaconFilter) => void;
  readonly onSelectBeacon?: (id: WaybeaconId) => void;
}

export interface WaybeaconsModel {
  readonly filter
    : WaybeaconFilter;
  readonly all: readonly WaybeaconEntryModel[];
  readonly entries: readonly WaybeaconEntryModel[];
  readonly litCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedBeaconId: WaybeaconId | null;
  readonly onFilter: (f: WaybeaconFilter) => void;
  readonly onSelectBeacon: (id: WaybeaconId) => void;
}

export interface DomainNovaEntryModel {
  readonly id: DomainNovaId;
  readonly element: NovaElement;
  readonly name: string;
  readonly chargeSec: number;
  readonly chargeText: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly phaseSummary: string;
  readonly counterCue: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface DomainNovasInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: NovaElementFilter;
  readonly selectedNovaId?: DomainNovaId | null;
  readonly onElementFilter?: (el: NovaElementFilter) => void;
  readonly onSelectNova?: (id: DomainNovaId) => void;
}

export interface DomainNovasModel {
  readonly elementFilter: NovaElementFilter;
  readonly all: readonly DomainNovaEntryModel[];
  readonly entries: readonly DomainNovaEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedNovaId: DomainNovaId | null;
  readonly onElementFilter: (el: NovaElementFilter) => void;
  readonly onSelectNova: (id: DomainNovaId) => void;
}

export interface BeaconsDomainsStoreState {
  readonly beaconFilter: WaybeaconFilter;
  readonly selectedBeaconId: WaybeaconId | null;
  readonly novaFilter: NovaElementFilter;
  readonly selectedNovaId: DomainNovaId | null;
}

interface WaybeaconSpec {
  readonly id: WaybeaconId;
  readonly sightRadiusM: number;
  readonly accent: Colour;
  readonly zoneToken: string;
  readonly perkToken: string;
  readonly litFlags: readonly string[];
}

interface DomainNovaSpec {
  readonly id: DomainNovaId;
  readonly element: NovaElement;
  readonly chargeSec: number;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly phaseToken: string;
  readonly counterToken: string;
  readonly masteredFlags: readonly string[];
}

const WAYBEACON_SPECS: readonly WaybeaconSpec[] = [
  {
    id: 'dawn_lighthouse_beacon',
    sightRadiusM: 240,
    accent: 'ember.dk',
    zoneToken: 'dawn_coast',
    perkToken: 'clear_fog',
    litFlags: [
      'beacon:dawn_lighthouse_beacon',
      'waybeacon:dawn_lighthouse_beacon',
      'beacon_lit:dawn_lighthouse_beacon',
      'dawn_lighthouse_beacon',
      'plains_beacon',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'frost_aurora_spire',
    sightRadiusM: 220,
    accent: 'cyan.dk',
    zoneToken: 'frost_peak',
    perkToken: 'cold_sight',
    litFlags: [
      'beacon:frost_aurora_spire',
      'waybeacon:frost_aurora_spire',
      'beacon_lit:frost_aurora_spire',
      'frost_aurora_spire',
      'frost_peak_cleared',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'sky_citadel_orrery',
    sightRadiusM: 260,
    accent: 'arm.dk',
    zoneToken: 'sky_citadel',
    perkToken: 'wind_chart',
    litFlags: [
      'beacon:sky_citadel_orrery',
      'waybeacon:sky_citadel_orrery',
      'beacon_lit:sky_citadel_orrery',
      'sky_citadel_orrery',
      'sky_citadel_cleared',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'eclipse_omen_monolith',
    sightRadiusM: 200,
    accent: 'violet.dk',
    zoneToken: 'hollow_abyss',
    perkToken: 'void_beacon',
    litFlags: [
      'beacon:eclipse_omen_monolith',
      'waybeacon:eclipse_omen_monolith',
      'beacon_lit:eclipse_omen_monolith',
      'eclipse_omen_monolith',
      'hollow_abyss_entered',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const DOMAIN_NOVA_SPECS: readonly DomainNovaSpec[] = [
  {
    id: 'solar_corona_nova',
    element: 'solar',
    chargeSec: 1.2,
    radiusM: 14,
    accent: 'ember.dk',
    phaseToken: 'solar_flare',
    counterToken: 'shade_dodge',
    masteredFlags: [
      'nova:solar_corona_nova',
      'domain_nova:solar_corona_nova',
      'nova_mastered:solar_corona_nova',
      'solar_corona_nova',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_absolute_zero',
    element: 'frost',
    chargeSec: 1.1,
    radiusM: 12,
    accent: 'cyan.dk',
    phaseToken: 'frost_ring',
    counterToken: 'shatter_break',
    masteredFlags: [
      'nova:glacial_absolute_zero',
      'domain_nova:glacial_absolute_zero',
      'nova_mastered:glacial_absolute_zero',
      'glacial_absolute_zero',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_maelstrom_surge',
    element: 'storm',
    chargeSec: 1.0,
    radiusM: 16,
    accent: 'arm.dk',
    phaseToken: 'storm_vortex',
    counterToken: 'ground_dash',
    masteredFlags: [
      'nova:tempest_maelstrom_surge',
      'domain_nova:tempest_maelstrom_surge',
      'nova_mastered:tempest_maelstrom_surge',
      'tempest_maelstrom_surge',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_domain',
    element: 'void',
    chargeSec: 1.4,
    radiusM: 18,
    accent: 'violet.dk',
    phaseToken: 'void_collapse',
    counterToken: 'parry_pulse',
    masteredFlags: [
      'nova:nightlord_eclipse_domain',
      'domain_nova:nightlord_eclipse_domain',
      'nova_mastered:nightlord_eclipse_domain',
      'nightlord_eclipse_domain',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const WAYBEACON_FLAG_PREFIXES = ['beacon:', 'waybeacon:', 'beacon_lit:'] as const;
const NOVA_FLAG_PREFIXES = ['nova:', 'domain_nova:', 'nova_mastered:'] as const;
const SEC_UNIT = 's';
const METER_UNIT = 'm';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function normalizeToken(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/** Normalize canonical and alias waybeacon IDs into a `WaybeaconId` (or `null`). */
export function normalizeWaybeaconId(raw: string | null | undefined): WaybeaconId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'dawn_lighthouse_beacon':
    case 'dawn_lighthouse':
    case 'dawn_beacon':
    case 'lighthouse_beacon':
    case 'dawn':
    case 'lighthouse':
    case 'coast':
    case 'plains_beacon':
    case 'solar':
    case 'sun':
      return 'dawn_lighthouse_beacon';
    case 'frost_aurora_spire':
    case 'frost_aurora':
    case 'frost_spire':
    case 'aurora_spire':
    case 'frost':
    case 'aurora':
    case 'spire':
    case 'frostpeak':
    case 'frost_peak':
    case 'ice':
      return 'frost_aurora_spire';
    case 'sky_citadel_orrery':
    case 'sky_citadel':
    case 'sky_orrery':
    case 'citadel_orrery':
    case 'sky':
    case 'citadel':
    case 'orrery':
    case 'storm':
    case 'tempest':
      return 'sky_citadel_orrery';
    case 'eclipse_omen_monolith':
    case 'eclipse_omen':
    case 'eclipse_monolith':
    case 'omen_monolith':
    case 'eclipse':
    case 'monolith':
    case 'abyss':
    case 'omen':
    case 'hollow_abyss':
    case 'void':
      return 'eclipse_omen_monolith';
    default:
      return null;
  }
}

/** Normalize canonical and alias waybeacon filter tokens into a `WaybeaconFilter` (or `null`). */
export function normalizeWaybeaconFilter(raw: string | null | undefined): WaybeaconFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'lit':
    case 'active':
    case 'on':
    case 'kindled':
    case 'burning':
      return 'lit';
    case 'unlit':
    case 'dark':
    case 'off':
    case 'extinguished':
    case 'cold':
      return 'unlit';
    default:
      return null;
  }
}

/** Normalize canonical and alias domain nova IDs into a `DomainNovaId` (or `null`). */
export function normalizeDomainNovaId(raw: string | null | undefined): DomainNovaId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_corona_nova':
    case 'solar_corona':
    case 'solar_nova':
    case 'corona_nova':
    case 'solar':
    case 'corona':
    case 'sun':
    case 'luminarch':
      return 'solar_corona_nova';
    case 'glacial_absolute_zero':
    case 'glacial_zero':
    case 'absolute_zero':
    case 'glacial':
    case 'frost':
    case 'zero':
    case 'ice':
    case 'glacies':
      return 'glacial_absolute_zero';
    case 'tempest_maelstrom_surge':
    case 'tempest_maelstrom':
    case 'tempest_surge':
    case 'maelstrom_surge':
    case 'storm':
    case 'tempest':
    case 'maelstrom':
    case 'surge':
    case 'lightning':
      return 'tempest_maelstrom_surge';
    case 'nightlord_eclipse_domain':
    case 'nightlord_eclipse':
    case 'nightlord_domain':
    case 'eclipse_domain':
    case 'void':
    case 'nightlord':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_eclipse_domain';
    default:
      return null;
  }
}

/** Normalize canonical and alias domain nova element filter tokens into a `NovaElementFilter` (or `null`). */
export function normalizeNovaElementFilter(
  raw: string | null | undefined,
): NovaElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'radiant':
    case 'corona':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'lightning':
    case 'thunder':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
      return 'void';
    default:
      return null;
  }
}

function collectLitWaybeacons(
  litIds: WaybeaconsInput['litIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<WaybeaconId> {
  const result = new Set<WaybeaconId>();
  if (litIds) {
    for (const raw of litIds) {
      const id = normalizeWaybeaconId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of WAYBEACON_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of WAYBEACON_IDS) result.add(id);
      } else {
        const id = normalizeWaybeaconId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isWaybeaconLit(
  spec: WaybeaconSpec,
  flags: ReadonlySet<string>,
  explicitBeacons: ReadonlySet<WaybeaconId>,
): boolean {
  if (explicitBeacons.has(spec.id)) return true;
  for (const f of spec.litFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredNovas(
  masteredIds: DomainNovasInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<DomainNovaId> {
  const result = new Set<DomainNovaId>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeDomainNovaId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of NOVA_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of DOMAIN_NOVA_IDS) result.add(id);
      } else {
        const id = normalizeDomainNovaId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isNovaMastered(
  spec: DomainNovaSpec,
  flags: ReadonlySet<string>,
  explicitNovas: ReadonlySet<DomainNovaId>,
): boolean {
  if (explicitNovas.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_BEACON_FILTER: WaybeaconFilter = 'all';
const DEFAULT_SELECTED_BEACON_ID: WaybeaconId | null = null;
const DEFAULT_NOVA_FILTER: NovaElementFilter = 'all';
const DEFAULT_SELECTED_NOVA_ID: DomainNovaId | null = null;

let storeBeaconFilter: WaybeaconFilter = DEFAULT_BEACON_FILTER;
let storeSelectedBeaconId: WaybeaconId | null = DEFAULT_SELECTED_BEACON_ID;
let storeNovaFilter: NovaElementFilter = DEFAULT_NOVA_FILTER;
let storeSelectedNovaId: DomainNovaId | null = DEFAULT_SELECTED_NOVA_ID;
let beaconsDomainsRev = 0;

/** Snapshot of the current module-level Waybeacons & Domain Novas store state. */
export function getBeaconsDomainsState(): BeaconsDomainsStoreState {
  return {
    beaconFilter: storeBeaconFilter,
    selectedBeaconId: storeSelectedBeaconId,
    novaFilter: storeNovaFilter,
    selectedNovaId: storeSelectedNovaId,
  };
}

/** Update the active waybeacon lit/unlit filter in the module store. */
export function setWaybeaconFilter(f: WaybeaconFilter): void {
  const normalized = normalizeWaybeaconFilter(f);
  if (!normalized || storeBeaconFilter === normalized) return;
  storeBeaconFilter = normalized;
  beaconsDomainsRev++;
}

/** Select a waybeacon in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectWaybeacon(id: WaybeaconId | null): void {
  if (id === null) {
    if (storeSelectedBeaconId === null) return;
    storeSelectedBeaconId = null;
    beaconsDomainsRev++;
    return;
  }
  const normalized = normalizeWaybeaconId(id);
  if (!normalized) return;
  storeSelectedBeaconId = storeSelectedBeaconId === normalized ? null : normalized;
  beaconsDomainsRev++;
}

/** Update the active domain nova element filter in the module store. */
export function setNovaElementFilter(el: NovaElementFilter): void {
  const normalized = normalizeNovaElementFilter(el);
  if (!normalized || storeNovaFilter === normalized) return;
  storeNovaFilter = normalized;
  beaconsDomainsRev++;
}

/** Select a domain nova in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectDomainNova(id: DomainNovaId | null): void {
  if (id === null) {
    if (storeSelectedNovaId === null) return;
    storeSelectedNovaId = null;
    beaconsDomainsRev++;
    return;
  }
  const normalized = normalizeDomainNovaId(id);
  if (!normalized) return;
  storeSelectedNovaId = storeSelectedNovaId === normalized ? null : normalized;
  beaconsDomainsRev++;
}

/** Reset the Waybeacons & Domain Novas module store back to initial defaults. */
export function resetBeaconsDomainsState(): void {
  const changed =
    storeBeaconFilter !== DEFAULT_BEACON_FILTER ||
    storeSelectedBeaconId !== DEFAULT_SELECTED_BEACON_ID ||
    storeNovaFilter !== DEFAULT_NOVA_FILTER ||
    storeSelectedNovaId !== DEFAULT_SELECTED_NOVA_ID;
  storeBeaconFilter = DEFAULT_BEACON_FILTER;
  storeSelectedBeaconId = DEFAULT_SELECTED_BEACON_ID;
  storeNovaFilter = DEFAULT_NOVA_FILTER;
  storeSelectedNovaId = DEFAULT_SELECTED_NOVA_ID;
  if (changed) beaconsDomainsRev++;
}

/** Monotonic revision counter bumped whenever beacon filter, beacon selection, nova filter, or nova selection changes. */
export function getBeaconsDomainsRev(): number {
  return beaconsDomainsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-beacon Waybeacons Network view-model. */
export function waybeaconsModel(input: WaybeaconsInput = {}): WaybeaconsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: WaybeaconFilter =
    input.filter !== undefined
      ? (normalizeWaybeaconFilter(input.filter) ?? DEFAULT_BEACON_FILTER)
      : storeBeaconFilter;
  const filter = activeFilter;
  const selectedBeaconId: WaybeaconId | null =
    input.selectedBeaconId !== undefined
      ? normalizeWaybeaconId(input.selectedBeaconId)
      : storeSelectedBeaconId;

  const explicitBeacons = collectLitWaybeacons(input.litIds, flags);

  const activeWord = textOr('ui.books:hz_bc_active', capWord('lit'));
  const darkWord = textOr('ui.books:hz_bc_dark', capWord('unlit'));
  const selectedWord = textOr('ui.books:hz_bc_sel', capWord('selected'));
  const pickWord = textOr('ui.books:hz_bc_pick', capWord('inspect'));

  let litCount = 0;

  const all: readonly WaybeaconEntryModel[] = WAYBEACON_SPECS.map((spec) => {
    const lit = isWaybeaconLit(spec, flags, explicitBeacons);
    if (lit) litCount++;
    const selected = spec.id === selectedBeaconId;

    return {
      id: spec.id,
      name: textOr('ui.books:hz_bc_n.' + spec.id, titleWords(spec.id)),
      zoneLabel: textOr('ui.books:hz_bc_z.' + spec.id, titleWords(spec.zoneToken)),
      sightRadiusM: spec.sightRadiusM,
      radiusText: textOr('ui.books:hz_bc_rad', `${spec.sightRadiusM}${METER_UNIT}`, {
        m: spec.sightRadiusM,
      }),
      perkSummary: textOr('ui.books:hz_bc_p.' + spec.id, titleWords(spec.perkToken)),
      lit,
      statusLabel: lit ? activeWord : darkWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly WaybeaconEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'lit'
        ? all.filter((entry) => entry.lit)
        : all.filter((entry) => !entry.lit);

  const totalCount = WAYBEACON_SPECS.length;
  const rawTally = `${litCount}/${totalCount}`;
  const shortTally = textOr('ui.books:hz_bc_short', rawTally, { n: litCount });
  const tallyText = textOr('ui.books:hz_bc_tally', rawTally, { n: litCount });

  const onFilter =
    input.onFilter ??
    ((f: WaybeaconFilter) => {
      setWaybeaconFilter(f);
    });

  const onSelectBeacon =
    input.onSelectBeacon ??
    ((id: WaybeaconId) => {
      selectWaybeacon(id);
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
    onFilter,
    onSelectBeacon,
  };
}

/** Build the pure 4-nova Domain Novas Grimoire view-model. */
export function domainNovasModel(input: DomainNovasInput = {}): DomainNovasModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: NovaElementFilter =
    input.elementFilter !== undefined
      ? (normalizeNovaElementFilter(input.elementFilter) ?? DEFAULT_NOVA_FILTER)
      : storeNovaFilter;
  const selectedNovaId: DomainNovaId | null =
    input.selectedNovaId !== undefined
      ? normalizeDomainNovaId(input.selectedNovaId)
      : storeSelectedNovaId;

  const explicitNovas = collectMasteredNovas(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly DomainNovaEntryModel[] = DOMAIN_NOVA_SPECS.map((spec) => {
    const mastered = isNovaMastered(spec, flags, explicitNovas);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedNovaId;
    const chargeFormatted = spec.chargeSec.toFixed(1);

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:hz_nv_n.' + spec.id, titleWords(spec.id)),
      chargeSec: spec.chargeSec,
      chargeText: textOr('ui.books:hz_nv_chg', `${chargeFormatted}${SEC_UNIT}`, {
        s: chargeFormatted,
      }),
      radiusM: spec.radiusM,
      radiusText: textOr('ui.books:hz_nv_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: spec.radiusM,
      }),
      phaseSummary: textOr('ui.books:hz_nv_p.' + spec.id, titleWords(spec.phaseToken)),
      counterCue: textOr('ui.books:hz_nv_c.' + spec.id, titleWords(spec.counterToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly DomainNovaEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = DOMAIN_NOVA_SPECS.length;
  const tallyText = textOr('ui.books:hz_nv_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: NovaElementFilter) => {
      setNovaElementFilter(el);
    });

  const onSelectNova =
    input.onSelectNova ??
    ((id: DomainNovaId) => {
      selectDomainNova(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedNovaId,
    onElementFilter,
    onSelectNova,
  };
}
