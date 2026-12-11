// Pure view-models and reactive module store for the Great Bridges of Sanctuary (4 sculpted
// sanctuary crossings with open/sealed progress, crossing labels, span lengths, filter tabs, and
// inspection focus) and the Ground-Ward Sigil Fields Grimoire (4 elemental ground sigil fields
// with element filters, radii, durations, field/effect summaries, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SANCTUARY_BRIDGE_IDS = [
  'dawn_arch_viaduct',
  'frost_suspension_span',
  'sky_aether_causeway',
  'abyssal_chain_drawbridge',
] as const;
export type SanctuaryBridgeKind = (typeof SANCTUARY_BRIDGE_IDS)[number];
export type SanctuaryBridgeId = SanctuaryBridgeKind;

export const BRIDGE_FILTERS = ['all', 'open', 'sealed'] as const;
export type BridgeFilter = (typeof BRIDGE_FILTERS)[number];

export const SIGIL_FIELD_IDS = [
  'solar_sanctuary_sigil',
  'glacial_permafrost_field',
  'tempest_conduit_grid',
  'nightlord_eclipse_mire',
] as const;
export type SigilFieldKind = (typeof SIGIL_FIELD_IDS)[number];
export type SigilFieldId = SigilFieldKind;

export const SIGIL_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SigilElementFilter = (typeof SIGIL_ELEMENT_FILTERS)[number];

export type SigilElement = 'solar' | 'frost' | 'storm' | 'void';

export interface SanctuaryBridgeEntryModel {
  readonly id: SanctuaryBridgeKind;
  readonly name: string;
  readonly crossingLabel: string;
  readonly spanM: number;
  readonly spanText: string;
  readonly featureSummary: string;
  readonly open: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SanctuaryBridgesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly openIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: BridgeFilter;
  readonly selectedBridgeId?: SanctuaryBridgeKind | null;
  readonly onFilter?: (f: BridgeFilter) => void;
  readonly onSelectBridge?: (id: SanctuaryBridgeKind) => void;
}

export interface SanctuaryBridgesModel {
  readonly filter
    : BridgeFilter;
  readonly all: readonly SanctuaryBridgeEntryModel[];
  readonly entries: readonly SanctuaryBridgeEntryModel[];
  readonly openCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedBridgeId: SanctuaryBridgeKind | null;
  readonly onFilter: (f: BridgeFilter) => void;
  readonly onSelectBridge: (id: SanctuaryBridgeKind) => void;
}

export interface SigilFieldEntryModel {
  readonly id: SigilFieldKind;
  readonly element: SigilElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly durationSec: number;
  readonly durationText: string;
  readonly fieldSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface SigilFieldsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: SigilElementFilter;
  readonly selectedFieldId?: SigilFieldKind | null;
  readonly onElementFilter?: (el: SigilElementFilter) => void;
  readonly onSelectField?: (id: SigilFieldKind) => void;
}

export interface SigilFieldsModel {
  readonly elementFilter: SigilElementFilter;
  readonly all: readonly SigilFieldEntryModel[];
  readonly entries: readonly SigilFieldEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedFieldId: SigilFieldKind | null;
  readonly onElementFilter: (el: SigilElementFilter) => void;
  readonly onSelectField: (id: SigilFieldKind) => void;
}

export interface BridgesSigilsStoreState {
  readonly bridgeFilter: BridgeFilter;
  readonly selectedBridgeId: SanctuaryBridgeKind | null;
  readonly fieldFilter: SigilElementFilter;
  readonly selectedFieldId: SigilFieldKind | null;
}

interface SanctuaryBridgeSpec {
  readonly id: SanctuaryBridgeKind;
  readonly spanM: number;
  readonly accent: Colour;
  readonly crossingToken: string;
  readonly featureToken: string;
  readonly openFlags: readonly string[];
}

interface SigilFieldSpec {
  readonly id: SigilFieldKind;
  readonly element: SigilElement;
  readonly radiusM: number;
  readonly durationSec: number;
  readonly accent: Colour;
  readonly fieldToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const SANCTUARY_BRIDGE_SPECS: readonly SanctuaryBridgeSpec[] = [
  {
    id: 'dawn_arch_viaduct',
    spanM: 18,
    accent: 'ember.dk',
    crossingToken: 'sunlit_chasm',
    featureToken: 'radiant_arches',
    openFlags: [
      'bridge:dawn_arch_viaduct',
      'span:dawn_arch_viaduct',
      'bridge_open:dawn_arch_viaduct',
      'dawn_arch_viaduct',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'frost_suspension_span',
    spanM: 22,
    accent: 'cyan.dk',
    crossingToken: 'glacial_gorge',
    featureToken: 'frost_cables',
    openFlags: [
      'bridge:frost_suspension_span',
      'span:frost_suspension_span',
      'bridge_open:frost_suspension_span',
      'frost_suspension_span',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'sky_aether_causeway',
    spanM: 26,
    accent: 'arm.dk',
    crossingToken: 'cloud_rift',
    featureToken: 'aether_pylons',
    openFlags: [
      'bridge:sky_aether_causeway',
      'span:sky_aether_causeway',
      'bridge_open:sky_aether_causeway',
      'sky_aether_causeway',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'abyssal_chain_drawbridge',
    spanM: 16,
    accent: 'violet.dk',
    crossingToken: 'eclipse_trench',
    featureToken: 'iron_chains',
    openFlags: [
      'bridge:abyssal_chain_drawbridge',
      'span:abyssal_chain_drawbridge',
      'bridge_open:abyssal_chain_drawbridge',
      'abyssal_chain_drawbridge',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const SIGIL_FIELD_SPECS: readonly SigilFieldSpec[] = [
  {
    id: 'solar_sanctuary_sigil',
    element: 'solar',
    radiusM: 7,
    durationSec: 12,
    accent: 'ember.dk',
    fieldToken: 'radiant_ward',
    effectToken: 'solar_mend',
    masteredFlags: [
      'field:solar_sanctuary_sigil',
      'sigil:solar_sanctuary_sigil',
      'field_mastered:solar_sanctuary_sigil',
      'solar_sanctuary_sigil',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_permafrost_field',
    element: 'frost',
    radiusM: 6.5,
    durationSec: 10,
    accent: 'cyan.dk',
    fieldToken: 'rime_basin',
    effectToken: 'frost_snare',
    masteredFlags: [
      'field:glacial_permafrost_field',
      'sigil:glacial_permafrost_field',
      'field_mastered:glacial_permafrost_field',
      'glacial_permafrost_field',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_conduit_grid',
    element: 'storm',
    radiusM: 8,
    durationSec: 11,
    accent: 'arm.dk',
    fieldToken: 'arc_lattice',
    effectToken: 'chain_shock',
    masteredFlags: [
      'field:tempest_conduit_grid',
      'sigil:tempest_conduit_grid',
      'field_mastered:tempest_conduit_grid',
      'tempest_conduit_grid',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_mire',
    element: 'void',
    radiusM: 7.5,
    durationSec: 10,
    accent: 'violet.dk',
    fieldToken: 'umbral_well',
    effectToken: 'gravity_pull',
    masteredFlags: [
      'field:nightlord_eclipse_mire',
      'sigil:nightlord_eclipse_mire',
      'field_mastered:nightlord_eclipse_mire',
      'nightlord_eclipse_mire',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SANCTUARY_BRIDGE_FLAG_PREFIXES = ['bridge:', 'span:', 'bridge_open:'] as const;
const SIGIL_FIELD_FLAG_PREFIXES = ['field:', 'sigil:', 'field_mastered:'] as const;
const METER_UNIT = 'm';
const SEC_UNIT = 's';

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

/** Normalize canonical and alias sanctuary bridge IDs into a `SanctuaryBridgeKind` (or `null`). */
export function normalizeSanctuaryBridgeId(
  raw: string | null | undefined,
): SanctuaryBridgeKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'dawn_arch_viaduct':
    case 'dawn_arch':
    case 'dawn_viaduct':
    case 'arch_viaduct':
    case 'solar_viaduct':
    case 'dawn_bridge':
    case 'dawn':
    case 'viaduct':
    case 'arch':
    case 'solar':
    case 'sun':
    case 'luminarch':
      return 'dawn_arch_viaduct';
    case 'frost_suspension_span':
    case 'frost_suspension':
    case 'frost_span':
    case 'suspension_span':
    case 'gorge_span':
    case 'frost_bridge':
    case 'frost':
    case 'suspension':
    case 'gorge':
    case 'glacial':
    case 'ice':
    case 'glacies':
      return 'frost_suspension_span';
    case 'sky_aether_causeway':
    case 'sky_aether':
    case 'sky_causeway':
    case 'aether_causeway':
    case 'storm_causeway':
    case 'sky_bridge':
    case 'sky':
    case 'aether':
    case 'causeway':
    case 'storm':
    case 'tempest':
      return 'sky_aether_causeway';
    case 'abyssal_chain_drawbridge':
    case 'abyssal_chain':
    case 'abyssal_drawbridge':
    case 'chain_drawbridge':
    case 'chain_bridge':
    case 'void_drawbridge':
    case 'abyssal_bridge':
    case 'abyssal':
    case 'drawbridge':
    case 'chain':
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'kalanasa':
      return 'abyssal_chain_drawbridge';
    default:
      return null;
  }
}

/** Normalize canonical and alias bridge filter tokens into a `BridgeFilter` (or `null`). */
export function normalizeBridgeFilter(raw: string | null | undefined): BridgeFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'open':
    case 'active':
    case 'built':
    case 'unsealed':
    case 'ready':
    case 'passable':
      return 'open';
    case 'sealed':
    case 'closed':
    case 'locked':
    case 'inactive':
    case 'unbuilt':
    case 'pending':
      return 'sealed';
    default:
      return null;
  }
}

/** Normalize canonical and alias ground-ward sigil field IDs into a `SigilFieldKind` (or `null`). */
export function normalizeSigilFieldId(raw: string | null | undefined): SigilFieldKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_sanctuary_sigil':
    case 'solar_sanctuary':
    case 'solar_sigil':
    case 'sanctuary_sigil':
    case 'solar_field':
    case 'solar':
    case 'sanctuary':
    case 'sun':
    case 'dawn':
    case 'luminarch':
      return 'solar_sanctuary_sigil';
    case 'glacial_permafrost_field':
    case 'glacial_permafrost':
    case 'glacial_field':
    case 'permafrost_field':
    case 'frost_field':
    case 'frost':
    case 'glacial':
    case 'permafrost':
    case 'ice':
    case 'glacies':
      return 'glacial_permafrost_field';
    case 'tempest_conduit_grid':
    case 'tempest_conduit':
    case 'tempest_grid':
    case 'conduit_grid':
    case 'storm_grid':
    case 'storm_field':
    case 'storm':
    case 'tempest':
    case 'conduit':
    case 'grid':
    case 'lightning':
      return 'tempest_conduit_grid';
    case 'nightlord_eclipse_mire':
    case 'nightlord_eclipse':
    case 'nightlord_mire':
    case 'eclipse_mire':
    case 'void_mire':
    case 'void_field':
    case 'void':
    case 'nightlord':
    case 'eclipse':
    case 'mire':
    case 'kalanasa':
      return 'nightlord_eclipse_mire';
    default:
      return null;
  }
}

/** Normalize canonical and alias sigil element filter tokens into a `SigilElementFilter` (or `null`). */
export function normalizeSigilElementFilter(
  raw: string | null | undefined,
): SigilElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'dawn':
    case 'radiant':
    case 'sanctuary':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'permafrost':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'lightning':
    case 'thunder':
    case 'conduit':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
    case 'mire':
      return 'void';
    default:
      return null;
  }
}

function collectOpenBridges(
  openIds: SanctuaryBridgesInput['openIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SanctuaryBridgeKind> {
  const result = new Set<SanctuaryBridgeKind>();
  if (openIds) {
    for (const raw of openIds) {
      const id = normalizeSanctuaryBridgeId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of SANCTUARY_BRIDGE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SANCTUARY_BRIDGE_IDS) result.add(id);
      } else {
        const id = normalizeSanctuaryBridgeId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSanctuaryBridgeOpen(
  spec: SanctuaryBridgeSpec,
  flags: ReadonlySet<string>,
  explicitBridges: ReadonlySet<SanctuaryBridgeKind>,
): boolean {
  if (explicitBridges.has(spec.id)) return true;
  for (const f of spec.openFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredFields(
  masteredIds: SigilFieldsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SigilFieldKind> {
  const result = new Set<SigilFieldKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeSigilFieldId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of SIGIL_FIELD_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SIGIL_FIELD_IDS) result.add(id);
      } else {
        const id = normalizeSigilFieldId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSigilFieldMastered(
  spec: SigilFieldSpec,
  flags: ReadonlySet<string>,
  explicitFields: ReadonlySet<SigilFieldKind>,
): boolean {
  if (explicitFields.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_BRIDGE_FILTER: BridgeFilter = 'all';
const DEFAULT_SELECTED_BRIDGE_ID: SanctuaryBridgeKind | null = null;
const DEFAULT_FIELD_FILTER: SigilElementFilter = 'all';
const DEFAULT_SELECTED_FIELD_ID: SigilFieldKind | null = null;

let storeBridgeFilter: BridgeFilter = DEFAULT_BRIDGE_FILTER;
let storeSelectedBridgeId: SanctuaryBridgeKind | null = DEFAULT_SELECTED_BRIDGE_ID;
let storeFieldFilter: SigilElementFilter = DEFAULT_FIELD_FILTER;
let storeSelectedFieldId: SigilFieldKind | null = DEFAULT_SELECTED_FIELD_ID;
let bridgesSigilsRev = 0;

/** Snapshot of the current module-level Great Bridges & Ground-Ward Sigil Fields store state. */
export function getBridgesSigilsState(): BridgesSigilsStoreState {
  return {
    bridgeFilter: storeBridgeFilter,
    selectedBridgeId: storeSelectedBridgeId,
    fieldFilter: storeFieldFilter,
    selectedFieldId: storeSelectedFieldId,
  };
}

/** Update the active sanctuary bridge open/sealed filter in the module store. */
export function setBridgeFilter(f: BridgeFilter): void {
  const normalized = normalizeBridgeFilter(f);
  if (!normalized || storeBridgeFilter === normalized) return;
  storeBridgeFilter = normalized;
  bridgesSigilsRev++;
}

/** Select a sanctuary bridge in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSanctuaryBridge(id: SanctuaryBridgeKind | null): void {
  if (id === null) {
    if (storeSelectedBridgeId === null) return;
    storeSelectedBridgeId = null;
    bridgesSigilsRev++;
    return;
  }
  const normalized = normalizeSanctuaryBridgeId(id);
  if (!normalized) return;
  storeSelectedBridgeId = storeSelectedBridgeId === normalized ? null : normalized;
  bridgesSigilsRev++;
}

/** Update the active sigil field element filter in the module store. */
export function setSigilElementFilter(el: SigilElementFilter): void {
  const normalized = normalizeSigilElementFilter(el);
  if (!normalized || storeFieldFilter === normalized) return;
  storeFieldFilter = normalized;
  bridgesSigilsRev++;
}

/** Select a sigil field in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSigilField(id: SigilFieldKind | null): void {
  if (id === null) {
    if (storeSelectedFieldId === null) return;
    storeSelectedFieldId = null;
    bridgesSigilsRev++;
    return;
  }
  const normalized = normalizeSigilFieldId(id);
  if (!normalized) return;
  storeSelectedFieldId = storeSelectedFieldId === normalized ? null : normalized;
  bridgesSigilsRev++;
}

/** Reset the Great Bridges & Ground-Ward Sigil Fields module store back to initial defaults. */
export function resetBridgesSigilsState(): void {
  const changed =
    storeBridgeFilter !== DEFAULT_BRIDGE_FILTER ||
    storeSelectedBridgeId !== DEFAULT_SELECTED_BRIDGE_ID ||
    storeFieldFilter !== DEFAULT_FIELD_FILTER ||
    storeSelectedFieldId !== DEFAULT_SELECTED_FIELD_ID;
  storeBridgeFilter = DEFAULT_BRIDGE_FILTER;
  storeSelectedBridgeId = DEFAULT_SELECTED_BRIDGE_ID;
  storeFieldFilter = DEFAULT_FIELD_FILTER;
  storeSelectedFieldId = DEFAULT_SELECTED_FIELD_ID;
  if (changed) bridgesSigilsRev++;
}

/** Monotonic revision counter bumped whenever bridge filter, bridge selection, field filter, or field selection changes. */
export function getBridgesSigilsRev(): number {
  return bridgesSigilsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-crossing Great Bridges of Sanctuary view-model. */
export function sanctuaryBridgesModel(input: SanctuaryBridgesInput = {}): SanctuaryBridgesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: BridgeFilter =
    input.filter !== undefined
      ? (normalizeBridgeFilter(input.filter) ?? DEFAULT_BRIDGE_FILTER)
      : storeBridgeFilter;
  const filter = activeFilter;
  const selectedBridgeId: SanctuaryBridgeKind | null =
    input.selectedBridgeId !== undefined
      ? normalizeSanctuaryBridgeId(input.selectedBridgeId)
      : storeSelectedBridgeId;

  const explicitBridges = collectOpenBridges(input.openIds, flags);

  const openWord = textOr('ui.books:dm_br_open', capWord('open'));
  const sealedWord = textOr('ui.books:dm_br_sealed', capWord('sealed'));
  const selectedWord = textOr('ui.books:dm_br_sel', capWord('selected'));
  const pickWord = textOr('ui.books:dm_br_pick', capWord('inspect'));

  let openCount = 0;

  const all: readonly SanctuaryBridgeEntryModel[] = SANCTUARY_BRIDGE_SPECS.map((spec) => {
    const open = isSanctuaryBridgeOpen(spec, flags, explicitBridges);
    if (open) openCount++;
    const selected = spec.id === selectedBridgeId;

    return {
      id: spec.id,
      name: textOr('ui.books:dm_br_n.' + spec.id, titleWords(spec.id)),
      crossingLabel: textOr('ui.books:dm_br_c.' + spec.id, titleWords(spec.crossingToken)),
      spanM: spec.spanM,
      spanText: textOr('ui.books:dm_br_span', `${spec.spanM}${METER_UNIT}`, {
        m: spec.spanM,
      }),
      featureSummary: textOr('ui.books:dm_br_f.' + spec.id, titleWords(spec.featureToken)),
      open,
      statusLabel: open ? openWord : sealedWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly SanctuaryBridgeEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'open'
        ? all.filter((entry) => entry.open)
        : all.filter((entry) => !entry.open);

  const totalCount = SANCTUARY_BRIDGE_SPECS.length;
  const rawTally = `${openCount}/${totalCount}`;
  const shortTally = textOr('ui.books:dm_br_short', rawTally, { n: openCount });
  const tallyText = textOr('ui.books:dm_br_tally', rawTally, { n: openCount });

  const onFilter =
    input.onFilter ??
    ((f: BridgeFilter) => {
      setBridgeFilter(f);
    });

  const onSelectBridge =
    input.onSelectBridge ??
    ((id: SanctuaryBridgeKind) => {
      selectSanctuaryBridge(id);
    });

  return {
    filter,
    all,
    entries,
    openCount,
    totalCount,
    shortTally,
    tallyText,
    selectedBridgeId,
    onFilter,
    onSelectBridge,
  };
}

/** Build the pure 4-sigil Ground-Ward Sigil Fields Grimoire view-model. */
export function sigilFieldsModel(input: SigilFieldsInput = {}): SigilFieldsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: SigilElementFilter =
    input.elementFilter !== undefined
      ? (normalizeSigilElementFilter(input.elementFilter) ?? DEFAULT_FIELD_FILTER)
      : storeFieldFilter;
  const selectedFieldId: SigilFieldKind | null =
    input.selectedFieldId !== undefined
      ? normalizeSigilFieldId(input.selectedFieldId)
      : storeSelectedFieldId;

  const explicitFields = collectMasteredFields(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly SigilFieldEntryModel[] = SIGIL_FIELD_SPECS.map((spec) => {
    const mastered = isSigilFieldMastered(spec, flags, explicitFields);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedFieldId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:dm_fl_n.' + spec.id, titleWords(spec.id)),
      radiusM: spec.radiusM,
      radiusText: textOr('ui.books:dm_fl_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      durationSec: spec.durationSec,
      durationText: textOr('ui.books:dm_fl_dur', `${spec.durationSec}${SEC_UNIT}`, {
        s: spec.durationSec,
      }),
      fieldSummary: textOr('ui.books:dm_fl_s.' + spec.id, titleWords(spec.fieldToken)),
      effectSummary: textOr('ui.books:dm_fl_e.' + spec.id, titleWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly SigilFieldEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = SIGIL_FIELD_SPECS.length;
  const tallyText = textOr('ui.books:dm_fl_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: SigilElementFilter) => {
      setSigilElementFilter(el);
    });

  const onSelectField =
    input.onSelectField ??
    ((id: SigilFieldKind) => {
      selectSigilField(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedFieldId,
    onElementFilter,
    onSelectField,
  };
}
