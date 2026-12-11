// Pure view-models and reactive module store for the Grand Citadel War-Monuments (4 sculpted
// oath cenotaphs/steles/obelisks/spires with honored/unclaimed progress, court labels, aura radii,
// filter tabs, and inspection focus) and the Execution Arts Grimoire (4 elemental finisher arts with
// element filters, blast radii, verdict tags, burst/finisher summaries, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const WAR_MONUMENT_IDS = [
  'dawn_paladin_cenotaph',
  'glacial_vanguard_stele',
  'tempest_valkyrie_obelisk',
  'nightlord_requiem_spire',
] as const;
export type WarMonumentKind = (typeof WAR_MONUMENT_IDS)[number];
export type WarMonumentId = WarMonumentKind;

export const MONUMENT_FILTERS = ['all', 'honored', 'unclaimed'] as const;
export type MonumentFilter = (typeof MONUMENT_FILTERS)[number];

export const EXECUTION_BURST_IDS = [
  'solar_verdict_cleave',
  'glacial_shatter_judgment',
  'tempest_thunder_verdict',
  'nightlord_destined_end',
] as const;
export type ExecutionBurstKind = (typeof EXECUTION_BURST_IDS)[number];
export type ExecutionBurstId = ExecutionBurstKind;

export const EXECUTION_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type ExecutionElementFilter = (typeof EXECUTION_ELEMENT_FILTERS)[number];

export type ExecutionElement = 'solar' | 'frost' | 'storm' | 'void';

export interface WarMonumentEntryModel {
  readonly id: WarMonumentKind;
  readonly name: string;
  readonly courtLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly honored: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface WarMonumentsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly honoredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: MonumentFilter;
  readonly selectedMonumentId?: WarMonumentKind | null;
  readonly onFilter?: (f: MonumentFilter) => void;
  readonly onSelectMonument?: (id: WarMonumentKind) => void;
}

export interface WarMonumentsModel {
  readonly filter
    : MonumentFilter;
  readonly all: readonly WarMonumentEntryModel[];
  readonly entries: readonly WarMonumentEntryModel[];
  readonly honoredCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedMonumentId: WarMonumentKind | null;
  readonly onFilter: (f: MonumentFilter) => void;
  readonly onSelectMonument: (id: WarMonumentKind) => void;
}

export interface ExecutionBurstEntryModel {
  readonly id: ExecutionBurstKind;
  readonly element: ExecutionElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly verdictTag: string;
  readonly burstSummary: string;
  readonly finisherSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface ExecutionBurstsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: ExecutionElementFilter;
  readonly selectedExecutionId?: ExecutionBurstKind | null;
  readonly onElementFilter?: (el: ExecutionElementFilter) => void;
  readonly onSelectExecution?: (id: ExecutionBurstKind) => void;
}

export interface ExecutionBurstsModel {
  readonly elementFilter: ExecutionElementFilter;
  readonly all: readonly ExecutionBurstEntryModel[];
  readonly entries: readonly ExecutionBurstEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedExecutionId: ExecutionBurstKind | null;
  readonly onElementFilter: (el: ExecutionElementFilter) => void;
  readonly onSelectExecution: (id: ExecutionBurstKind) => void;
}

export interface MonumentsExecutionsStoreState {
  readonly monumentFilter: MonumentFilter;
  readonly selectedMonumentId: WarMonumentKind | null;
  readonly executionFilter: ExecutionElementFilter;
  readonly selectedExecutionId: ExecutionBurstKind | null;
}

interface WarMonumentSpec {
  readonly id: WarMonumentKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly courtToken: string;
  readonly auraToken: string;
  readonly honoredFlags: readonly string[];
}

interface ExecutionBurstSpec {
  readonly id: ExecutionBurstKind;
  readonly element: ExecutionElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly burstToken: string;
  readonly finisherToken: string;
  readonly masteredFlags: readonly string[];
}

const WAR_MONUMENT_SPECS: readonly WarMonumentSpec[] = [
  {
    id: 'dawn_paladin_cenotaph',
    auraRadiusM: 22,
    accent: 'ember.hi',
    nameToken: 'dawn_cenotaph',
    courtToken: 'royal_court',
    auraToken: 'gilded_blade__valor_aura',
    honoredFlags: [
      'monument:dawn_paladin_cenotaph',
      'war_monument:dawn_paladin_cenotaph',
      'citadel_monument:dawn_paladin_cenotaph',
      'monument_honored:dawn_paladin_cenotaph',
      'monument_dawn_paladin_cenotaph',
      'war_monument_dawn',
      'citadel_monument_dawn',
      'dawn_paladin_cenotaph',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_vanguard_stele',
    auraRadiusM: 18,
    accent: 'cyan.lt',
    nameToken: 'vanguard_stele',
    courtToken: 'frost_bastion',
    auraToken: 'granite_shield__ice_ward',
    honoredFlags: [
      'monument:glacial_vanguard_stele',
      'war_monument:glacial_vanguard_stele',
      'citadel_monument:glacial_vanguard_stele',
      'monument_honored:glacial_vanguard_stele',
      'monument_glacial_vanguard_stele',
      'war_monument_glacial',
      'war_monument_frost',
      'citadel_monument_glacial',
      'citadel_monument_frost',
      'glacial_vanguard_stele',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_valkyrie_obelisk',
    auraRadiusM: 24,
    accent: 'arm.lt',
    nameToken: 'valkyrie_obelisk',
    courtToken: 'sky_plaza',
    auraToken: 'winged_spire__gale_oath',
    honoredFlags: [
      'monument:tempest_valkyrie_obelisk',
      'war_monument:tempest_valkyrie_obelisk',
      'citadel_monument:tempest_valkyrie_obelisk',
      'monument_honored:tempest_valkyrie_obelisk',
      'monument_tempest_valkyrie_obelisk',
      'war_monument_tempest',
      'war_monument_storm',
      'citadel_monument_tempest',
      'citadel_monument_storm',
      'tempest_valkyrie_obelisk',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_requiem_spire',
    auraRadiusM: 20,
    accent: 'violet.lt',
    nameToken: 'requiem_spire',
    courtToken: 'hollow_vault',
    auraToken: 'basalt_sword__dusk_vow',
    honoredFlags: [
      'monument:nightlord_requiem_spire',
      'war_monument:nightlord_requiem_spire',
      'citadel_monument:nightlord_requiem_spire',
      'monument_honored:nightlord_requiem_spire',
      'monument_nightlord_requiem_spire',
      'war_monument_nightlord',
      'war_monument_void',
      'citadel_monument_nightlord',
      'citadel_monument_void',
      'nightlord_requiem_spire',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EXECUTION_BURST_SPECS: readonly ExecutionBurstSpec[] = [
  {
    id: 'solar_verdict_cleave',
    element: 'solar',
    radiusM: 6.5,
    accent: 'ember.hi',
    nameToken: 'verdict_cleave',
    tagToken: 'solar_end',
    burstToken: 'gold_pillar_cross',
    finisherToken: 'posture-break_finisher',
    masteredFlags: [
      'execution:solar_verdict_cleave',
      'execution_burst:solar_verdict_cleave',
      'execution_mastered:solar_verdict_cleave',
      'finisher:solar_verdict_cleave',
      'execution_solar_verdict_cleave',
      'solar_verdict_cleave',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_shatter_judgment',
    element: 'frost',
    radiusM: 6,
    accent: 'cyan.lt',
    nameToken: 'shatter_judgment',
    tagToken: 'frost_end',
    burstToken: 'ice_prism_collapse',
    finisherToken: 'frost-rupture_finisher',
    masteredFlags: [
      'execution:glacial_shatter_judgment',
      'execution_burst:glacial_shatter_judgment',
      'execution_mastered:glacial_shatter_judgment',
      'finisher:glacial_shatter_judgment',
      'execution_glacial_shatter_judgment',
      'glacial_shatter_judgment',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_thunder_verdict',
    element: 'storm',
    radiusM: 7,
    accent: 'arm.lt',
    nameToken: 'thunder_verdict',
    tagToken: 'storm_end',
    burstToken: 'triple_storm_lance',
    finisherToken: 'chain_overdrive_finisher',
    masteredFlags: [
      'execution:tempest_thunder_verdict',
      'execution_burst:tempest_thunder_verdict',
      'execution_mastered:tempest_thunder_verdict',
      'finisher:tempest_thunder_verdict',
      'execution_tempest_thunder_verdict',
      'tempest_thunder_verdict',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_destined_end',
    element: 'void',
    radiusM: 7.5,
    accent: 'violet.lt',
    nameToken: 'eclipse_sever',
    tagToken: 'void_end',
    burstToken: 'dark_eclipse_sever',
    finisherToken: 'true_mortality_finisher',
    masteredFlags: [
      'execution:nightlord_destined_end',
      'execution_burst:nightlord_destined_end',
      'execution_mastered:nightlord_destined_end',
      'finisher:nightlord_destined_end',
      'execution_nightlord_destined_end',
      'nightlord_destined_end',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const WAR_MONUMENT_FLAG_PREFIXES = [
  'monument_honored:',
  'citadel_monument:',
  'citadel_monument_',
  'honored_monument:',
  'war_monument:',
  'war_monument_',
  'oath_monument:',
  'monument:',
  'monument_',
] as const;
const EXECUTION_BURST_FLAG_PREFIXES = [
  'execution_mastered:',
  'execution_burst:',
  'execution_art:',
  'finisher_mastered:',
  'execution:',
  'execution_',
  'finisher:',
  'finisher_',
  'verdict:',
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

/** Normalize canonical and alias war-monument IDs into a `WarMonumentKind` (or `null`). */
export function normalizeWarMonumentId(
  raw: string | null | undefined,
): WarMonumentKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'dawn_paladin_cenotaph':
    case 'dawn_paladin':
    case 'dawn_cenotaph':
    case 'paladin_cenotaph':
    case 'solar_cenotaph':
    case 'solar_monument':
    case 'dawn_monument':
    case 'sun_cenotaph':
    case 'paladin':
    case 'cenotaph':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'dawn_paladin_cenotaph';
    case 'glacial_vanguard_stele':
    case 'glacial_vanguard':
    case 'glacial_stele':
    case 'vanguard_stele':
    case 'frost_stele':
    case 'frost_monument':
    case 'glacial_monument':
    case 'ice_stele':
    case 'vanguard':
    case 'stele':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_vanguard_stele';
    case 'tempest_valkyrie_obelisk':
    case 'tempest_valkyrie':
    case 'tempest_obelisk':
    case 'valkyrie_obelisk':
    case 'storm_obelisk':
    case 'storm_monument':
    case 'tempest_monument':
    case 'gale_obelisk':
    case 'valkyrie':
    case 'obelisk':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'lightning':
    case 'vajra':
      return 'tempest_valkyrie_obelisk';
    case 'nightlord_requiem_spire':
    case 'nightlord_requiem':
    case 'nightlord_spire':
    case 'requiem_spire':
    case 'void_spire':
    case 'void_monument':
    case 'eclipse_spire':
    case 'nightlord_monument':
    case 'requiem':
    case 'spire':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_requiem_spire';
    default:
      return null;
  }
}

/** Normalize canonical and alias war-monument filter tokens into a `MonumentFilter` (or `null`). */
export function normalizeMonumentFilter(
  raw: string | null | undefined,
): MonumentFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'honored':
    case 'lit':
    case 'claimed':
    case 'active':
    case 'raised':
    case 'awake':
    case 'ready':
      return 'honored';
    case 'unclaimed':
    case 'locked':
    case 'dormant':
    case 'stilled':
    case 'inactive':
    case 'idle':
    case 'pending':
    case 'sealed':
      return 'unclaimed';
    default:
      return null;
  }
}

/** Normalize canonical and alias execution finisher IDs into an `ExecutionBurstKind` (or `null`). */
export function normalizeExecutionBurstId(
  raw: string | null | undefined,
): ExecutionBurstKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_verdict_cleave':
    case 'solar_verdict':
    case 'verdict_cleave':
    case 'solar_cleave':
    case 'solar_finisher':
    case 'solar_execution':
    case 'sun_cleave':
    case 'cleave':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_verdict_cleave';
    case 'glacial_shatter_judgment':
    case 'glacial_shatter':
    case 'shatter_judgment':
    case 'glacial_judgment':
    case 'frost_judgment':
    case 'frost_finisher':
    case 'frost_execution':
    case 'shatter':
    case 'judgment':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_shatter_judgment';
    case 'tempest_thunder_verdict':
    case 'tempest_thunder':
    case 'thunder_verdict':
    case 'tempest_verdict':
    case 'storm_verdict':
    case 'storm_finisher':
    case 'storm_execution':
    case 'thunder':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'lightning':
    case 'vajra':
      return 'tempest_thunder_verdict';
    case 'nightlord_destined_end':
    case 'nightlord_destined':
    case 'destined_end':
    case 'nightlord_end':
    case 'eclipse_sever':
    case 'void_sever':
    case 'void_finisher':
    case 'void_execution':
    case 'eclipse_end':
    case 'sever':
    case 'end':
    case 'destined':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_destined_end';
    default:
      return null;
  }
}

/** Normalize canonical and alias execution element filter tokens into an `ExecutionElementFilter` (or `null`). */
export function normalizeExecutionElementFilter(
  raw: string | null | undefined,
): ExecutionElementFilter | null {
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
    case 'cleave':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
    case 'shatter':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'thunder':
    case 'lightning':
    case 'arc':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'eclipse':
    case 'dusk':
    case 'shadow':
    case 'sever':
    case 'destined':
      return 'void';
    default:
      return null;
  }
}

function collectHonoredMonuments(
  honoredIds: WarMonumentsInput['honoredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<WarMonumentKind> {
  const result = new Set<WarMonumentKind>();
  if (honoredIds) {
    for (const raw of honoredIds) {
      const id = normalizeWarMonumentId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of WAR_MONUMENT_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of WAR_MONUMENT_IDS) result.add(id);
      } else {
        const id = normalizeWarMonumentId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isWarMonumentHonored(
  spec: WarMonumentSpec,
  flags: ReadonlySet<string>,
  explicitMonuments: ReadonlySet<WarMonumentKind>,
): boolean {
  if (explicitMonuments.has(spec.id)) return true;
  for (const f of spec.honoredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredExecutions(
  masteredIds: ExecutionBurstsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<ExecutionBurstKind> {
  const result = new Set<ExecutionBurstKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeExecutionBurstId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of EXECUTION_BURST_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of EXECUTION_BURST_IDS) result.add(id);
      } else {
        const id = normalizeExecutionBurstId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isExecutionBurstMastered(
  spec: ExecutionBurstSpec,
  flags: ReadonlySet<string>,
  explicitExecutions: ReadonlySet<ExecutionBurstKind>,
): boolean {
  if (explicitExecutions.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_MONUMENT_FILTER: MonumentFilter = 'all';
const DEFAULT_SELECTED_MONUMENT_ID: WarMonumentKind | null = null;
const DEFAULT_EXECUTION_FILTER: ExecutionElementFilter = 'all';
const DEFAULT_SELECTED_EXECUTION_ID: ExecutionBurstKind | null = null;

let storeMonumentFilter: MonumentFilter = DEFAULT_MONUMENT_FILTER;
let storeSelectedMonumentId: WarMonumentKind | null = DEFAULT_SELECTED_MONUMENT_ID;
let storeExecutionFilter: ExecutionElementFilter = DEFAULT_EXECUTION_FILTER;
let storeSelectedExecutionId: ExecutionBurstKind | null = DEFAULT_SELECTED_EXECUTION_ID;
let monumentsExecutionsRev = 0;

/** Snapshot of the current module-level War-Monuments & Execution Arts store state. */
export function getMonumentsExecutionsState(): MonumentsExecutionsStoreState {
  return {
    monumentFilter: storeMonumentFilter,
    selectedMonumentId: storeSelectedMonumentId,
    executionFilter: storeExecutionFilter,
    selectedExecutionId: storeSelectedExecutionId,
  };
}

/** Update the active war-monument honored/unclaimed filter in the module store. */
export function setMonumentFilter(f: MonumentFilter): void {
  const normalized = normalizeMonumentFilter(f);
  if (!normalized || storeMonumentFilter === normalized) return;
  storeMonumentFilter = normalized;
  monumentsExecutionsRev++;
}

/** Select a war-monument in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectWarMonument(id: WarMonumentKind | null): void {
  if (id === null) {
    if (storeSelectedMonumentId === null) return;
    storeSelectedMonumentId = null;
    monumentsExecutionsRev++;
    return;
  }
  const normalized = normalizeWarMonumentId(id);
  if (!normalized) return;
  storeSelectedMonumentId = storeSelectedMonumentId === normalized ? null : normalized;
  monumentsExecutionsRev++;
}

/** Update the active execution finisher element filter in the module store. */
export function setExecutionFilter(el: ExecutionElementFilter): void {
  const normalized = normalizeExecutionElementFilter(el);
  if (!normalized || storeExecutionFilter === normalized) return;
  storeExecutionFilter = normalized;
  monumentsExecutionsRev++;
}

/** Select an execution finisher art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectExecutionBurst(id: ExecutionBurstKind | null): void {
  if (id === null) {
    if (storeSelectedExecutionId === null) return;
    storeSelectedExecutionId = null;
    monumentsExecutionsRev++;
    return;
  }
  const normalized = normalizeExecutionBurstId(id);
  if (!normalized) return;
  storeSelectedExecutionId = storeSelectedExecutionId === normalized ? null : normalized;
  monumentsExecutionsRev++;
}

/** Reset the War-Monuments & Execution Arts module store back to initial defaults. */
export function resetMonumentsExecutionsState(): void {
  const changed =
    storeMonumentFilter !== DEFAULT_MONUMENT_FILTER ||
    storeSelectedMonumentId !== DEFAULT_SELECTED_MONUMENT_ID ||
    storeExecutionFilter !== DEFAULT_EXECUTION_FILTER ||
    storeSelectedExecutionId !== DEFAULT_SELECTED_EXECUTION_ID;
  storeMonumentFilter = DEFAULT_MONUMENT_FILTER;
  storeSelectedMonumentId = DEFAULT_SELECTED_MONUMENT_ID;
  storeExecutionFilter = DEFAULT_EXECUTION_FILTER;
  storeSelectedExecutionId = DEFAULT_SELECTED_EXECUTION_ID;
  if (changed) monumentsExecutionsRev++;
}

/** Monotonic revision counter bumped whenever monument filter, monument selection, execution filter, or execution selection changes. */
export function getMonumentsExecutionsRev(): number {
  return monumentsExecutionsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-monument Grand Citadel War-Monuments view-model. */
export function warMonumentsModel(input: WarMonumentsInput = {}): WarMonumentsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: MonumentFilter =
    input.filter !== undefined
      ? (normalizeMonumentFilter(input.filter) ?? DEFAULT_MONUMENT_FILTER)
      : storeMonumentFilter;
  const filter = activeFilter;
  const selectedMonumentId: WarMonumentKind | null =
    input.selectedMonumentId !== undefined
      ? normalizeWarMonumentId(input.selectedMonumentId)
      : storeSelectedMonumentId;

  const explicitMonuments = collectHonoredMonuments(input.honoredIds, flags);

  const honoredWord = t('ui.books:rq_mn_honor', capWord('honored'));
  const unclaimedWord = t('ui.books:rq_mn_uncl', capWord('unclaimed'));
  const selectedWord = t('ui.books:rq_mn_sel', capWord('focused'));
  const pickWord = t('ui.books:rq_mn_pick', capWord('select'));

  let honoredCount = 0;

  const all: readonly WarMonumentEntryModel[] = WAR_MONUMENT_SPECS.map((spec) => {
    const honored = isWarMonumentHonored(spec, flags, explicitMonuments);
    if (honored) honoredCount++;
    const selected = spec.id === selectedMonumentId;

    return {
      id: spec.id,
      name: t('ui.books:rq_mn_n.' + spec.id, titleWords(spec.nameToken)),
      courtLabel: t('ui.books:rq_mn_c.' + spec.id, titleWords(spec.courtToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:rq_mn_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:rq_mn_a.' + spec.id, phraseWords(spec.auraToken)),
      honored,
      statusLabel: honored ? honoredWord : unclaimedWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly WarMonumentEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'honored'
        ? all.filter((entry) => entry.honored)
        : all.filter((entry) => !entry.honored);

  const totalCount = WAR_MONUMENT_SPECS.length;
  const rawTally = `${honoredCount}/${totalCount}`;
  const shortTally = t('ui.books:rq_mn_short', rawTally, { n: honoredCount });
  const tallyText = t('ui.books:rq_mn_tally', rawTally, { n: honoredCount });

  const onFilter =
    input.onFilter ??
    ((f: MonumentFilter) => {
      setMonumentFilter(f);
    });

  const onSelectMonument =
    input.onSelectMonument ??
    ((id: WarMonumentKind) => {
      selectWarMonument(id);
    });

  return {
    filter,
    all,
    entries,
    honoredCount,
    totalCount,
    shortTally,
    tallyText,
    selectedMonumentId,
    onFilter,
    onSelectMonument,
  };
}

/** Build the pure 4-art Execution Finisher Arts Grimoire view-model. */
export function executionBurstsModel(input: ExecutionBurstsInput = {}): ExecutionBurstsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: ExecutionElementFilter =
    input.elementFilter !== undefined
      ? (normalizeExecutionElementFilter(input.elementFilter) ?? DEFAULT_EXECUTION_FILTER)
      : storeExecutionFilter;
  const selectedExecutionId: ExecutionBurstKind | null =
    input.selectedExecutionId !== undefined
      ? normalizeExecutionBurstId(input.selectedExecutionId)
      : storeSelectedExecutionId;

  const explicitExecutions = collectMasteredExecutions(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly ExecutionBurstEntryModel[] = EXECUTION_BURST_SPECS.map((spec) => {
    const mastered = isExecutionBurstMastered(spec, flags, explicitExecutions);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedExecutionId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:rq_ex_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:rq_ex_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      verdictTag: t('ui.books:rq_ex_t.' + spec.id, titleWords(spec.tagToken)),
      burstSummary: t('ui.books:rq_ex_b.' + spec.id, phraseWords(spec.burstToken)),
      finisherSummary: t('ui.books:rq_ex_f.' + spec.id, phraseWords(spec.finisherToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly ExecutionBurstEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = EXECUTION_BURST_SPECS.length;
  const tallyText = t('ui.books:rq_ex_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: ExecutionElementFilter) => {
      setExecutionFilter(el);
    });

  const onSelectExecution =
    input.onSelectExecution ??
    ((id: ExecutionBurstKind) => {
      selectExecutionBurst(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedExecutionId,
    onElementFilter,
    onSelectExecution,
  };
}
