// Pure view-models and reactive module store for the Citadel Gates (4 sculpted
// bastion gateway arches with unsealed/locked progress, road labels, passage spans, filter tabs,
// and inspection focus) and the Rift Tears Grimoire (4 elemental spatial slashes with
// element filters, slash lengths, cut tags, seam/effect summaries, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const CITADEL_GATE_IDS = [
  'dawn_triumphal_arch',
  'frost_iron_portcullis',
  'tempest_aether_pylon_gate',
  'nightlord_obsidian_gate',
] as const;
export type CitadelGateKind = (typeof CITADEL_GATE_IDS)[number];
export type CitadelGateId = CitadelGateKind;

export const GATE_FILTERS = ['all', 'unsealed', 'locked'] as const;
export type GateFilter = (typeof GATE_FILTERS)[number];

export const RIFT_TEAR_IDS = [
  'solar_corona_rent',
  'glacial_mirror_fracture',
  'tempest_void_slipstream',
  'nightlord_destined_fissure',
] as const;
export type RiftTearKind = (typeof RIFT_TEAR_IDS)[number];
export type RiftTearId = RiftTearKind;

export const RIFT_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type RiftElementFilter = (typeof RIFT_ELEMENT_FILTERS)[number];

export type RiftElement = 'solar' | 'frost' | 'storm' | 'void';

export interface CitadelGateEntryModel {
  readonly id: CitadelGateKind;
  readonly name: string;
  readonly roadLabel: string;
  readonly passageM: number;
  readonly passageText: string;
  readonly craftSummary: string;
  readonly unsealed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CitadelGatesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly unsealedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: GateFilter;
  readonly selectedGateId?: CitadelGateKind | null;
  readonly onFilter?: (f: GateFilter) => void;
  readonly onSelectGate?: (id: CitadelGateKind) => void;
}

export interface CitadelGatesModel {
  readonly filter
    : GateFilter;
  readonly all: readonly CitadelGateEntryModel[];
  readonly entries: readonly CitadelGateEntryModel[];
  readonly unsealedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedGateId: CitadelGateKind | null;
  readonly onFilter: (f: GateFilter) => void;
  readonly onSelectGate: (id: CitadelGateKind) => void;
}

export interface RiftTearEntryModel {
  readonly id: RiftTearKind;
  readonly element: RiftElement;
  readonly name: string;
  readonly slashLenM: number;
  readonly slashText: string;
  readonly cutTag: string;
  readonly seamSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface RiftTearsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: RiftElementFilter;
  readonly selectedTearId?: RiftTearKind | null;
  readonly onElementFilter?: (el: RiftElementFilter) => void;
  readonly onSelectTear?: (id: RiftTearKind) => void;
}

export interface RiftTearsModel {
  readonly elementFilter: RiftElementFilter;
  readonly all: readonly RiftTearEntryModel[];
  readonly entries: readonly RiftTearEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedTearId: RiftTearKind | null;
  readonly onElementFilter: (el: RiftElementFilter) => void;
  readonly onSelectTear: (id: RiftTearKind) => void;
}

export interface GatesRiftsStoreState {
  readonly gateFilter: GateFilter;
  readonly selectedGateId: CitadelGateKind | null;
  readonly tearFilter: RiftElementFilter;
  readonly selectedTearId: RiftTearKind | null;
}

interface CitadelGateSpec {
  readonly id: CitadelGateKind;
  readonly passageM: number;
  readonly accent: Colour;
  readonly roadToken: string;
  readonly craftToken: string;
  readonly unsealedFlags: readonly string[];
}

interface RiftTearSpec {
  readonly id: RiftTearKind;
  readonly element: RiftElement;
  readonly slashLenM: number;
  readonly accent: Colour;
  readonly cutToken: string;
  readonly seamToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const CITADEL_GATE_SPECS: readonly CitadelGateSpec[] = [
  {
    id: 'dawn_triumphal_arch',
    passageM: 14,
    accent: 'ember.dk',
    roadToken: 'sunward_causeway',
    craftToken: 'gilded_architrave',
    unsealedFlags: [
      'gate:dawn_triumphal_arch',
      'bastion:dawn_triumphal_arch',
      'gate_unsealed:dawn_triumphal_arch',
      'dawn_triumphal_arch',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'frost_iron_portcullis',
    passageM: 12,
    accent: 'cyan.dk',
    roadToken: 'glacier_approach',
    craftToken: 'hoarfrost_grate',
    unsealedFlags: [
      'gate:frost_iron_portcullis',
      'bastion:frost_iron_portcullis',
      'gate_unsealed:frost_iron_portcullis',
      'frost_iron_portcullis',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_aether_pylon_gate',
    passageM: 16,
    accent: 'arm.dk',
    roadToken: 'stormwall_bridge',
    craftToken: 'twin_arc_pylons',
    unsealedFlags: [
      'gate:tempest_aether_pylon_gate',
      'bastion:tempest_aether_pylon_gate',
      'gate_unsealed:tempest_aether_pylon_gate',
      'tempest_aether_pylon_gate',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_obsidian_gate',
    passageM: 14,
    accent: 'violet.dk',
    roadToken: 'eclipse_processional',
    craftToken: 'obsidian_monoliths',
    unsealedFlags: [
      'gate:nightlord_obsidian_gate',
      'bastion:nightlord_obsidian_gate',
      'gate_unsealed:nightlord_obsidian_gate',
      'nightlord_obsidian_gate',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const RIFT_TEAR_SPECS: readonly RiftTearSpec[] = [
  {
    id: 'solar_corona_rent',
    element: 'solar',
    slashLenM: 6,
    accent: 'ember.dk',
    cutToken: 'corona_slash',
    seamToken: 'white_gold_scar',
    effectToken: 'radiant_backlash',
    masteredFlags: [
      'tear:solar_corona_rent',
      'rift_tear:solar_corona_rent',
      'tear_mastered:solar_corona_rent',
      'solar_corona_rent',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_mirror_fracture',
    element: 'frost',
    slashLenM: 5.5,
    accent: 'cyan.dk',
    cutToken: 'mirror_cleave',
    seamToken: 'prism_glass_seam',
    effectToken: 'frost_refraction',
    masteredFlags: [
      'tear:glacial_mirror_fracture',
      'rift_tear:glacial_mirror_fracture',
      'tear_mastered:glacial_mirror_fracture',
      'glacial_mirror_fracture',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_void_slipstream',
    element: 'storm',
    slashLenM: 7,
    accent: 'arm.dk',
    cutToken: 'slipstream_rip',
    seamToken: 'cobalt_arc_rent',
    effectToken: 'gale_undertow',
    masteredFlags: [
      'tear:tempest_void_slipstream',
      'rift_tear:tempest_void_slipstream',
      'tear_mastered:tempest_void_slipstream',
      'tempest_void_slipstream',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_destined_fissure',
    element: 'void',
    slashLenM: 7.5,
    accent: 'violet.dk',
    cutToken: 'destined_rend',
    seamToken: 'umbral_horizon_crack',
    effectToken: 'eclipse_collapse',
    masteredFlags: [
      'tear:nightlord_destined_fissure',
      'rift_tear:nightlord_destined_fissure',
      'tear_mastered:nightlord_destined_fissure',
      'nightlord_destined_fissure',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const CITADEL_GATE_FLAG_PREFIXES = ['gate:', 'bastion:', 'gate_unsealed:'] as const;
const RIFT_TEAR_FLAG_PREFIXES = ['tear:', 'rift_tear:', 'tear_mastered:'] as const;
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

/** Normalize canonical and alias citadel gate IDs into a `CitadelGateKind` (or `null`). */
export function normalizeCitadelGateId(
  raw: string | null | undefined,
): CitadelGateKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'dawn_triumphal_arch':
    case 'dawn_triumphal':
    case 'dawn_arch':
    case 'triumphal_arch':
    case 'dawn_gate':
    case 'solar_gate':
    case 'sun_gate':
    case 'dawn':
    case 'triumphal':
    case 'arch':
    case 'solar':
    case 'sun':
    case 'luminarch':
      return 'dawn_triumphal_arch';
    case 'frost_iron_portcullis':
    case 'frost_iron':
    case 'frost_portcullis':
    case 'iron_portcullis':
    case 'frost_gate':
    case 'iron_gate':
    case 'glacial_gate':
    case 'frost':
    case 'portcullis':
    case 'iron':
    case 'glacial':
    case 'ice':
    case 'glacies':
      return 'frost_iron_portcullis';
    case 'tempest_aether_pylon_gate':
    case 'tempest_aether_pylon':
    case 'tempest_pylon_gate':
    case 'aether_pylon_gate':
    case 'tempest_pylon':
    case 'tempest_gate':
    case 'storm_gate':
    case 'pylon_gate':
    case 'aether_pylon':
    case 'tempest':
    case 'pylon':
    case 'storm':
    case 'gale':
    case 'lightning':
      return 'tempest_aether_pylon_gate';
    case 'nightlord_obsidian_gate':
    case 'nightlord_obsidian':
    case 'nightlord_gate':
    case 'obsidian_gate':
    case 'void_gate':
    case 'eclipse_gate':
    case 'nightlord':
    case 'obsidian':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_obsidian_gate';
    default:
      return null;
  }
}

/** Normalize canonical and alias citadel gate filter tokens into a `GateFilter` (or `null`). */
export function normalizeGateFilter(
  raw: string | null | undefined,
): GateFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'unsealed':
    case 'open':
    case 'active':
    case 'unlocked':
    case 'opened':
    case 'cleared':
    case 'ready':
      return 'unsealed';
    case 'locked':
    case 'sealed':
    case 'closed':
    case 'barred':
    case 'inactive':
    case 'pending':
      return 'locked';
    default:
      return null;
  }
}

/** Normalize canonical and alias rift tear IDs into a `RiftTearKind` (or `null`). */
export function normalizeRiftTearId(
  raw: string | null | undefined,
): RiftTearKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_corona_rent':
    case 'solar_corona':
    case 'solar_rent':
    case 'corona_rent':
    case 'solar_tear':
    case 'sun_tear':
    case 'solar':
    case 'corona':
    case 'rent':
    case 'sun':
    case 'dawn':
    case 'luminarch':
      return 'solar_corona_rent';
    case 'glacial_mirror_fracture':
    case 'glacial_mirror':
    case 'glacial_fracture':
    case 'mirror_fracture':
    case 'frost_fracture':
    case 'frost_tear':
    case 'glacial_tear':
    case 'frost':
    case 'glacial':
    case 'mirror':
    case 'fracture':
    case 'ice':
    case 'glacies':
      return 'glacial_mirror_fracture';
    case 'tempest_void_slipstream':
    case 'tempest_slipstream':
    case 'void_slipstream':
    case 'storm_slipstream':
    case 'storm_tear':
    case 'tempest_tear':
    case 'storm':
    case 'tempest':
    case 'slipstream':
    case 'lightning':
    case 'thunder':
    case 'gale':
      return 'tempest_void_slipstream';
    case 'nightlord_destined_fissure':
    case 'nightlord_destined':
    case 'nightlord_fissure':
    case 'destined_fissure':
    case 'void_fissure':
    case 'void_tear':
    case 'eclipse_fissure':
    case 'void':
    case 'nightlord':
    case 'fissure':
    case 'eclipse':
    case 'destined':
    case 'kalanasa':
      return 'nightlord_destined_fissure';
    default:
      return null;
  }
}

/** Normalize canonical and alias rift element filter tokens into a `RiftElementFilter` (or `null`). */
export function normalizeRiftElementFilter(
  raw: string | null | undefined,
): RiftElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'dawn':
    case 'corona':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'mirror':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'lightning':
    case 'thunder':
    case 'slipstream':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
    case 'fissure':
      return 'void';
    default:
      return null;
  }
}

function collectUnsealedGates(
  unsealedIds: CitadelGatesInput['unsealedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CitadelGateKind> {
  const result = new Set<CitadelGateKind>();
  if (unsealedIds) {
    for (const raw of unsealedIds) {
      const id = normalizeCitadelGateId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of CITADEL_GATE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of CITADEL_GATE_IDS) result.add(id);
      } else {
        const id = normalizeCitadelGateId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCitadelGateUnsealed(
  spec: CitadelGateSpec,
  flags: ReadonlySet<string>,
  explicitGates: ReadonlySet<CitadelGateKind>,
): boolean {
  if (explicitGates.has(spec.id)) return true;
  for (const f of spec.unsealedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredTears(
  masteredIds: RiftTearsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<RiftTearKind> {
  const result = new Set<RiftTearKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeRiftTearId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of RIFT_TEAR_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of RIFT_TEAR_IDS) result.add(id);
      } else {
        const id = normalizeRiftTearId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isRiftTearMastered(
  spec: RiftTearSpec,
  flags: ReadonlySet<string>,
  explicitTears: ReadonlySet<RiftTearKind>,
): boolean {
  if (explicitTears.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_GATE_FILTER: GateFilter = 'all';
const DEFAULT_SELECTED_GATE_ID: CitadelGateKind | null = null;
const DEFAULT_TEAR_FILTER: RiftElementFilter = 'all';
const DEFAULT_SELECTED_TEAR_ID: RiftTearKind | null = null;

let storeGateFilter: GateFilter = DEFAULT_GATE_FILTER;
let storeSelectedGateId: CitadelGateKind | null = DEFAULT_SELECTED_GATE_ID;
let storeTearFilter: RiftElementFilter = DEFAULT_TEAR_FILTER;
let storeSelectedTearId: RiftTearKind | null = DEFAULT_SELECTED_TEAR_ID;
let gatesRiftsRev = 0;

/** Snapshot of the current module-level Citadel Gates & Rift Tears store state. */
export function getGatesRiftsState(): GatesRiftsStoreState {
  return {
    gateFilter: storeGateFilter,
    selectedGateId: storeSelectedGateId,
    tearFilter: storeTearFilter,
    selectedTearId: storeSelectedTearId,
  };
}

/** Update the active citadel gate unsealed/locked filter in the module store. */
export function setGateFilter(f: GateFilter): void {
  const normalized = normalizeGateFilter(f);
  if (!normalized || storeGateFilter === normalized) return;
  storeGateFilter = normalized;
  gatesRiftsRev++;
}

/** Select a citadel gate in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCitadelGate(id: CitadelGateKind | null): void {
  if (id === null) {
    if (storeSelectedGateId === null) return;
    storeSelectedGateId = null;
    gatesRiftsRev++;
    return;
  }
  const normalized = normalizeCitadelGateId(id);
  if (!normalized) return;
  storeSelectedGateId = storeSelectedGateId === normalized ? null : normalized;
  gatesRiftsRev++;
}

/** Update the active rift tear element filter in the module store. */
export function setRiftElementFilter(el: RiftElementFilter): void {
  const normalized = normalizeRiftElementFilter(el);
  if (!normalized || storeTearFilter === normalized) return;
  storeTearFilter = normalized;
  gatesRiftsRev++;
}

/** Select a rift tear in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectRiftTear(id: RiftTearKind | null): void {
  if (id === null) {
    if (storeSelectedTearId === null) return;
    storeSelectedTearId = null;
    gatesRiftsRev++;
    return;
  }
  const normalized = normalizeRiftTearId(id);
  if (!normalized) return;
  storeSelectedTearId = storeSelectedTearId === normalized ? null : normalized;
  gatesRiftsRev++;
}

/** Reset the Citadel Gates & Rift Tears module store back to initial defaults. */
export function resetGatesRiftsState(): void {
  const changed =
    storeGateFilter !== DEFAULT_GATE_FILTER ||
    storeSelectedGateId !== DEFAULT_SELECTED_GATE_ID ||
    storeTearFilter !== DEFAULT_TEAR_FILTER ||
    storeSelectedTearId !== DEFAULT_SELECTED_TEAR_ID;
  storeGateFilter = DEFAULT_GATE_FILTER;
  storeSelectedGateId = DEFAULT_SELECTED_GATE_ID;
  storeTearFilter = DEFAULT_TEAR_FILTER;
  storeSelectedTearId = DEFAULT_SELECTED_TEAR_ID;
  if (changed) gatesRiftsRev++;
}

/** Monotonic revision counter bumped whenever gate filter, gate selection, tear filter, or tear selection changes. */
export function getGatesRiftsRev(): number {
  return gatesRiftsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-gate Citadel Gates view-model. */
export function citadelGatesModel(
  input: CitadelGatesInput = {},
): CitadelGatesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: GateFilter =
    input.filter !== undefined
      ? (normalizeGateFilter(input.filter) ?? DEFAULT_GATE_FILTER)
      : storeGateFilter;
  const filter = activeFilter;
  const selectedGateId: CitadelGateKind | null =
    input.selectedGateId !== undefined
      ? normalizeCitadelGateId(input.selectedGateId)
      : storeSelectedGateId;

  const explicitGates = collectUnsealedGates(input.unsealedIds, flags);

  const openWord = textOr('ui.books:bs_gt_open', capWord('unsealed'));
  const lockedWord = textOr('ui.books:bs_gt_locked', capWord('locked'));
  const selectedWord = textOr('ui.books:bs_gt_sel', capWord('selected'));
  const pickWord = textOr('ui.books:bs_gt_pick', capWord('inspect'));

  let unsealedCount = 0;

  const all: readonly CitadelGateEntryModel[] = CITADEL_GATE_SPECS.map((spec) => {
    const unsealed = isCitadelGateUnsealed(spec, flags, explicitGates);
    if (unsealed) unsealedCount++;
    const selected = spec.id === selectedGateId;

    return {
      id: spec.id,
      name: textOr('ui.books:bs_gt_n.' + spec.id, titleWords(spec.id)),
      roadLabel: textOr('ui.books:bs_gt_r.' + spec.id, titleWords(spec.roadToken)),
      passageM: spec.passageM,
      passageText: textOr('ui.books:bs_gt_span', `${spec.passageM}${METER_UNIT}`, {
        m: spec.passageM,
      }),
      craftSummary: textOr('ui.books:bs_gt_c.' + spec.id, titleWords(spec.craftToken)),
      unsealed,
      statusLabel: unsealed ? openWord : lockedWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly CitadelGateEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'unsealed'
        ? all.filter((entry) => entry.unsealed)
        : all.filter((entry) => !entry.unsealed);

  const totalCount = CITADEL_GATE_SPECS.length;
  const rawTally = `${unsealedCount}/${totalCount}`;
  const shortTally = textOr('ui.books:bs_gt_short', rawTally, { n: unsealedCount });
  const tallyText = textOr('ui.books:bs_gt_tally', rawTally, { n: unsealedCount });

  const onFilter =
    input.onFilter ??
    ((f: GateFilter) => {
      setGateFilter(f);
    });

  const onSelectGate =
    input.onSelectGate ??
    ((id: CitadelGateKind) => {
      selectCitadelGate(id);
    });

  return {
    filter,
    all,
    entries,
    unsealedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedGateId,
    onFilter,
    onSelectGate,
  };
}

/** Build the pure 4-tear Rift Tears Grimoire view-model. */
export function riftTearsModel(input: RiftTearsInput = {}): RiftTearsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: RiftElementFilter =
    input.elementFilter !== undefined
      ? (normalizeRiftElementFilter(input.elementFilter) ?? DEFAULT_TEAR_FILTER)
      : storeTearFilter;
  const selectedTearId: RiftTearKind | null =
    input.selectedTearId !== undefined
      ? normalizeRiftTearId(input.selectedTearId)
      : storeSelectedTearId;

  const explicitTears = collectMasteredTears(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly RiftTearEntryModel[] = RIFT_TEAR_SPECS.map((spec) => {
    const mastered = isRiftTearMastered(spec, flags, explicitTears);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedTearId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:bs_rt_n.' + spec.id, titleWords(spec.id)),
      slashLenM: spec.slashLenM,
      slashText: textOr('ui.books:bs_rt_len', `${spec.slashLenM}${METER_UNIT}`, {
        m: String(spec.slashLenM),
      }),
      cutTag: textOr('ui.books:bs_rt_t.' + spec.id, titleWords(spec.cutToken)),
      seamSummary: textOr('ui.books:bs_rt_s.' + spec.id, titleWords(spec.seamToken)),
      effectSummary: textOr('ui.books:bs_rt_e.' + spec.id, titleWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly RiftTearEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = RIFT_TEAR_SPECS.length;
  const tallyText = textOr('ui.books:bs_rt_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: RiftElementFilter) => {
      setRiftElementFilter(el);
    });

  const onSelectTear =
    input.onSelectTear ??
    ((id: RiftTearKind) => {
      selectRiftTear(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedTearId,
    onElementFilter,
    onSelectTear,
  };
}
