// Pure view-models and reactive module store for the Boss Trophies Gallery (4 sculpted domain
// boss trophy plinths with claimed/unclaimed progress, filter tabs, and inspection focus) and
// the Spirit Arsenal Codex (4 sculpted floating elemental weapon phalanxes with element filters,
// weapon counts, cadence summaries, cooldowns, mastery detection, and pinned quick-card). Zero
// DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const BOSS_TROPHY_IDS = [
  'solar_seraph_plinth',
  'glacial_sovereign_plinth',
  'tempest_dragon_plinth',
  'nightlord_eclipse_plinth',
] as const;
export type BossTrophyId = (typeof BOSS_TROPHY_IDS)[number];

export const TROPHY_FILTERS = ['all', 'claimed', 'unclaimed'] as const;
export type TrophyFilter = (typeof TROPHY_FILTERS)[number];

export const ARSENAL_FORM_IDS = [
  'solar_phalanx_blades',
  'glacial_crystal_swords',
  'tempest_arc_drones',
  'nightlord_eclipse_daggers',
] as const;
export type ArsenalFormId = (typeof ARSENAL_FORM_IDS)[number];

export const ARSENAL_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type ArsenalElementFilter = (typeof ARSENAL_ELEMENT_FILTERS)[number];

export type ArsenalElement = 'solar' | 'frost' | 'storm' | 'void';

export interface BossTrophyEntryModel {
  readonly id: BossTrophyId;
  readonly name: string;
  readonly emblemTitle: string;
  readonly auraBoon: string;
  readonly claimed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface BossTrophiesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly claimedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: TrophyFilter;
  readonly selectedTrophyId?: BossTrophyId | null;
  readonly onFilter?: (f: TrophyFilter) => void;
  readonly onSelectTrophy?: (id: BossTrophyId) => void;
}

export interface BossTrophiesModel {
  readonly filter
    : TrophyFilter;
  readonly all: readonly BossTrophyEntryModel[];
  readonly entries: readonly BossTrophyEntryModel[];
  readonly claimedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedTrophyId: BossTrophyId | null;
  readonly onFilter: (f: TrophyFilter) => void;
  readonly onSelectTrophy: (id: BossTrophyId) => void;
}

export interface ArsenalFormEntryModel {
  readonly id: ArsenalFormId;
  readonly element: ArsenalElement;
  readonly name: string;
  readonly weaponCount: number;
  readonly countLabel: string;
  readonly cadenceSummary: string;
  readonly cooldownSec: number;
  readonly cooldownText: string;
  readonly mastered: boolean;
  readonly pinned: boolean;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface SpiritArsenalInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: ArsenalElementFilter;
  readonly pinnedFormId?: ArsenalFormId | null;
  readonly onElementFilter?: (el: ArsenalElementFilter) => void;
  readonly onPinForm?: (id: ArsenalFormId) => void;
}

export interface SpiritArsenalModel {
  readonly elementFilter: ArsenalElementFilter;
  readonly all: readonly ArsenalFormEntryModel[];
  readonly entries: readonly ArsenalFormEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly pinnedFormId: ArsenalFormId | null;
  readonly onElementFilter: (el: ArsenalElementFilter) => void;
  readonly onPinForm: (id: ArsenalFormId) => void;
}

export interface TrophiesArsenalStoreState {
  readonly trophyFilter: TrophyFilter;
  readonly selectedTrophyId: BossTrophyId | null;
  readonly arsenalFilter: ArsenalElementFilter;
  readonly pinnedFormId: ArsenalFormId | null;
}

interface BossTrophySpec {
  readonly id: BossTrophyId;
  readonly accent: Colour;
  readonly emblemToken: string;
  readonly boonToken: string;
  readonly claimedFlags: readonly string[];
}

interface ArsenalFormSpec {
  readonly id: ArsenalFormId;
  readonly element: ArsenalElement;
  readonly weaponCount: number;
  readonly cooldownSec: number;
  readonly accent: Colour;
  readonly cadenceToken: string;
  readonly masteredFlags: readonly string[];
}

const BOSS_TROPHY_SPECS: readonly BossTrophySpec[] = [
  {
    id: 'solar_seraph_plinth',
    accent: 'ember.dk',
    emblemToken: 'sun_crest',
    boonToken: 'solar_valor',
    claimedFlags: [
      'trophy:solar_seraph_plinth',
      'trophy_claimed:solar_seraph_plinth',
      'plinth:solar_seraph_plinth',
      'solar_seraph_plinth',
      'trophy_solar',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_sovereign_plinth',
    accent: 'cyan.dk',
    emblemToken: 'ice_halberd',
    boonToken: 'frost_ward',
    claimedFlags: [
      'trophy:glacial_sovereign_plinth',
      'trophy_claimed:glacial_sovereign_plinth',
      'plinth:glacial_sovereign_plinth',
      'glacial_sovereign_plinth',
      'trophy_glacies',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_dragon_plinth',
    accent: 'arm.dk',
    emblemToken: 'storm_horn',
    boonToken: 'storm_haste',
    claimedFlags: [
      'trophy:tempest_dragon_plinth',
      'trophy_claimed:tempest_dragon_plinth',
      'plinth:tempest_dragon_plinth',
      'tempest_dragon_plinth',
      'trophy_tempest',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_plinth',
    accent: 'violet.dk',
    emblemToken: 'eclipse_crown',
    boonToken: 'void_might',
    claimedFlags: [
      'trophy:nightlord_eclipse_plinth',
      'trophy_claimed:nightlord_eclipse_plinth',
      'plinth:nightlord_eclipse_plinth',
      'nightlord_eclipse_plinth',
      'trophy_void',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const ARSENAL_FORM_SPECS: readonly ArsenalFormSpec[] = [
  {
    id: 'solar_phalanx_blades',
    element: 'solar',
    weaponCount: 5,
    cooldownSec: 12,
    accent: 'ember.dk',
    cadenceToken: 'radiant_volley',
    masteredFlags: [
      'arsenal:solar_phalanx_blades',
      'phalanx:solar_phalanx_blades',
      'arsenal_mastered:solar_phalanx_blades',
      'solar_phalanx_blades',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_crystal_swords',
    element: 'frost',
    weaponCount: 6,
    cooldownSec: 10,
    accent: 'cyan.dk',
    cadenceToken: 'frost_barrage',
    masteredFlags: [
      'arsenal:glacial_crystal_swords',
      'phalanx:glacial_crystal_swords',
      'arsenal_mastered:glacial_crystal_swords',
      'glacial_crystal_swords',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_arc_drones',
    element: 'storm',
    weaponCount: 4,
    cooldownSec: 14,
    accent: 'arm.dk',
    cadenceToken: 'storm_pulse',
    masteredFlags: [
      'arsenal:tempest_arc_drones',
      'phalanx:tempest_arc_drones',
      'arsenal_mastered:tempest_arc_drones',
      'tempest_arc_drones',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_eclipse_daggers',
    element: 'void',
    weaponCount: 7,
    cooldownSec: 15,
    accent: 'violet.dk',
    cadenceToken: 'eclipse_flurry',
    masteredFlags: [
      'arsenal:nightlord_eclipse_daggers',
      'phalanx:nightlord_eclipse_daggers',
      'arsenal_mastered:nightlord_eclipse_daggers',
      'nightlord_eclipse_daggers',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const TROPHY_FLAG_PREFIXES = ['trophy:', 'trophy_claimed:', 'plinth:'] as const;
const ARSENAL_FLAG_PREFIXES = ['arsenal:', 'phalanx:', 'arsenal_mastered:'] as const;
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

/** Normalize canonical and alias boss trophy plinth IDs into a `BossTrophyId` (or `null`). */
export function normalizeBossTrophyId(raw: string | null | undefined): BossTrophyId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_seraph_plinth':
    case 'solar_seraph':
    case 'solar_plinth':
    case 'seraph_plinth':
    case 'solar':
    case 'seraph':
    case 'sun_crest':
    case 'trophy_solar':
    case 'trophy_hollow':
    case 'luminarch':
    case 'sun':
      return 'solar_seraph_plinth';
    case 'glacial_sovereign_plinth':
    case 'glacial_sovereign':
    case 'glacial_plinth':
    case 'sovereign_plinth':
    case 'glacial':
    case 'sovereign':
    case 'ice_halberd':
    case 'trophy_glacies':
    case 'glacies':
    case 'frost':
    case 'ice':
      return 'glacial_sovereign_plinth';
    case 'tempest_dragon_plinth':
    case 'tempest_dragon':
    case 'tempest_plinth':
    case 'dragon_plinth':
    case 'tempest':
    case 'dragon':
    case 'storm_horn':
    case 'trophy_tempest':
    case 'storm':
    case 'lightning':
      return 'tempest_dragon_plinth';
    case 'nightlord_eclipse_plinth':
    case 'nightlord_eclipse':
    case 'nightlord_plinth':
    case 'eclipse_plinth':
    case 'nightlord':
    case 'eclipse':
    case 'kalanasa':
    case 'trophy_void':
    case 'void':
    case 'void_plinth':
      return 'nightlord_eclipse_plinth';
    default:
      return null;
  }
}

/** Normalize canonical and alias trophy filter tokens into a `TrophyFilter` (or `null`). */
export function normalizeTrophyFilter(raw: string | null | undefined): TrophyFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'claimed':
    case 'placed':
    case 'unlocked':
    case 'earned':
    case 'collected':
      return 'claimed';
    case 'unclaimed':
    case 'open':
    case 'locked':
    case 'missing':
    case 'unplaced':
      return 'unclaimed';
    default:
      return null;
  }
}

/** Normalize canonical and alias spirit arsenal form IDs into an `ArsenalFormId` (or `null`). */
export function normalizeArsenalFormId(raw: string | null | undefined): ArsenalFormId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_phalanx_blades':
    case 'solar_phalanx':
    case 'solar_blades':
    case 'phalanx_blades':
    case 'solar':
    case 'phalanx':
    case 'blades':
    case 'greatswords':
    case 'sun':
    case 'seraph':
      return 'solar_phalanx_blades';
    case 'glacial_crystal_swords':
    case 'glacial_crystal':
    case 'glacial_swords':
    case 'crystal_swords':
    case 'glacial':
    case 'frost':
    case 'crystal':
    case 'estocs':
    case 'ice':
    case 'swords':
      return 'glacial_crystal_swords';
    case 'tempest_arc_drones':
    case 'tempest_arc':
    case 'tempest_drones':
    case 'arc_drones':
    case 'tempest':
    case 'storm':
    case 'drones':
    case 'arc':
    case 'lightning':
      return 'tempest_arc_drones';
    case 'nightlord_eclipse_daggers':
    case 'nightlord_eclipse':
    case 'nightlord_daggers':
    case 'eclipse_daggers':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'daggers':
    case 'kalanasa':
      return 'nightlord_eclipse_daggers';
    default:
      return null;
  }
}

/** Normalize canonical and alias arsenal element filter tokens into an `ArsenalElementFilter` (or `null`). */
export function normalizeArsenalElementFilter(
  raw: string | null | undefined,
): ArsenalElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'radiant':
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

function collectClaimedTrophies(
  claimedIds: BossTrophiesInput['claimedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<BossTrophyId> {
  const result = new Set<BossTrophyId>();
  if (claimedIds) {
    for (const raw of claimedIds) {
      const id = normalizeBossTrophyId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of TROPHY_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of BOSS_TROPHY_IDS) result.add(id);
      } else {
        const id = normalizeBossTrophyId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isTrophyClaimed(
  spec: BossTrophySpec,
  flags: ReadonlySet<string>,
  explicitTrophies: ReadonlySet<BossTrophyId>,
): boolean {
  if (explicitTrophies.has(spec.id)) return true;
  for (const f of spec.claimedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredForms(
  masteredIds: SpiritArsenalInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<ArsenalFormId> {
  const result = new Set<ArsenalFormId>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeArsenalFormId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of ARSENAL_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of ARSENAL_FORM_IDS) result.add(id);
      } else {
        const id = normalizeArsenalFormId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isFormMastered(
  spec: ArsenalFormSpec,
  flags: ReadonlySet<string>,
  explicitForms: ReadonlySet<ArsenalFormId>,
): boolean {
  if (explicitForms.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_TROPHY_FILTER: TrophyFilter = 'all';
const DEFAULT_SELECTED_TROPHY_ID: BossTrophyId | null = null;
const DEFAULT_ARSENAL_FILTER: ArsenalElementFilter = 'all';
const DEFAULT_PINNED_FORM_ID: ArsenalFormId | null = null;

let storeTrophyFilter: TrophyFilter = DEFAULT_TROPHY_FILTER;
let storeSelectedTrophyId: BossTrophyId | null = DEFAULT_SELECTED_TROPHY_ID;
let storeArsenalFilter: ArsenalElementFilter = DEFAULT_ARSENAL_FILTER;
let storePinnedFormId: ArsenalFormId | null = DEFAULT_PINNED_FORM_ID;
let trophiesArsenalRev = 0;

/** Snapshot of the current module-level Boss Trophies & Spirit Arsenal store state. */
export function getTrophiesArsenalState(): TrophiesArsenalStoreState {
  return {
    trophyFilter: storeTrophyFilter,
    selectedTrophyId: storeSelectedTrophyId,
    arsenalFilter: storeArsenalFilter,
    pinnedFormId: storePinnedFormId,
  };
}

/** Update the active boss trophy claimed/unclaimed filter in the module store. */
export function setTrophyFilter(f: TrophyFilter): void {
  const normalized = normalizeTrophyFilter(f);
  if (!normalized || storeTrophyFilter === normalized) return;
  storeTrophyFilter = normalized;
  trophiesArsenalRev++;
}

/** Select a boss trophy plinth in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectBossTrophy(id: BossTrophyId | null): void {
  if (id === null) {
    if (storeSelectedTrophyId === null) return;
    storeSelectedTrophyId = null;
    trophiesArsenalRev++;
    return;
  }
  const normalized = normalizeBossTrophyId(id);
  if (!normalized) return;
  storeSelectedTrophyId = storeSelectedTrophyId === normalized ? null : normalized;
  trophiesArsenalRev++;
}

/** Update the active spirit arsenal element filter in the module store. */
export function setArsenalElementFilter(el: ArsenalElementFilter): void {
  const normalized = normalizeArsenalElementFilter(el);
  if (!normalized || storeArsenalFilter === normalized) return;
  storeArsenalFilter = normalized;
  trophiesArsenalRev++;
}

/** Pin a spirit arsenal form in the module store (toggles off if already pinned, or pass `null` to clear). */
export function pinArsenalForm(id: ArsenalFormId | null): void {
  if (id === null) {
    if (storePinnedFormId === null) return;
    storePinnedFormId = null;
    trophiesArsenalRev++;
    return;
  }
  const normalized = normalizeArsenalFormId(id);
  if (!normalized) return;
  storePinnedFormId = storePinnedFormId === normalized ? null : normalized;
  trophiesArsenalRev++;
}

/** Reset the Boss Trophies & Spirit Arsenal module store back to initial defaults. */
export function resetTrophiesArsenalState(): void {
  const changed =
    storeTrophyFilter !== DEFAULT_TROPHY_FILTER ||
    storeSelectedTrophyId !== DEFAULT_SELECTED_TROPHY_ID ||
    storeArsenalFilter !== DEFAULT_ARSENAL_FILTER ||
    storePinnedFormId !== DEFAULT_PINNED_FORM_ID;
  storeTrophyFilter = DEFAULT_TROPHY_FILTER;
  storeSelectedTrophyId = DEFAULT_SELECTED_TROPHY_ID;
  storeArsenalFilter = DEFAULT_ARSENAL_FILTER;
  storePinnedFormId = DEFAULT_PINNED_FORM_ID;
  if (changed) trophiesArsenalRev++;
}

/** Monotonic revision counter bumped whenever trophy filter, trophy selection, arsenal filter, or pinned form changes. */
export function getTrophiesArsenalRev(): number {
  return trophiesArsenalRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-plinth Boss Trophies Gallery view-model. */
export function bossTrophiesModel(input: BossTrophiesInput = {}): BossTrophiesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: TrophyFilter =
    input.filter !== undefined
      ? (normalizeTrophyFilter(input.filter) ?? DEFAULT_TROPHY_FILTER)
      : storeTrophyFilter;
  const filter = activeFilter;
  const selectedTrophyId: BossTrophyId | null =
    input.selectedTrophyId !== undefined
      ? normalizeBossTrophyId(input.selectedTrophyId)
      : storeSelectedTrophyId;

  const explicitTrophies = collectClaimedTrophies(input.claimedIds, flags);

  const claimedWord = textOr('ui.books:ar_tr_claimed', capWord('claimed'));
  const openWord = textOr('ui.books:ar_tr_open', capWord('unclaimed'));
  const selectedWord = textOr('ui.books:ar_tr_sel', capWord('selected'));
  const pickWord = textOr('ui.books:ar_tr_pick', capWord('inspect'));

  let claimedCount = 0;

  const all: readonly BossTrophyEntryModel[] = BOSS_TROPHY_SPECS.map((spec) => {
    const claimed = isTrophyClaimed(spec, flags, explicitTrophies);
    if (claimed) claimedCount++;
    const selected = spec.id === selectedTrophyId;

    return {
      id: spec.id,
      name: textOr('ui.books:ar_tr_n.' + spec.id, titleWords(spec.id)),
      emblemTitle: textOr('ui.books:ar_tr_e.' + spec.id, titleWords(spec.emblemToken)),
      auraBoon: textOr('ui.books:ar_tr_b.' + spec.id, titleWords(spec.boonToken)),
      claimed,
      statusLabel: claimed ? claimedWord : openWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly BossTrophyEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'claimed'
        ? all.filter((entry) => entry.claimed)
        : all.filter((entry) => !entry.claimed);

  const totalCount = BOSS_TROPHY_SPECS.length;
  const rawTally = `${claimedCount}/${totalCount}`;
  const shortTally = textOr('ui.books:ar_tr_short', rawTally, { n: claimedCount });
  const tallyText = textOr('ui.books:ar_tr_tally', rawTally, { n: claimedCount });

  const onFilter =
    input.onFilter ??
    ((f: TrophyFilter) => {
      setTrophyFilter(f);
    });

  const onSelectTrophy =
    input.onSelectTrophy ??
    ((id: BossTrophyId) => {
      selectBossTrophy(id);
    });

  return {
    filter,
    all,
    entries,
    claimedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedTrophyId,
    onFilter,
    onSelectTrophy,
  };
}

/** Build the pure 4-form Spirit Arsenal Codex view-model. */
export function spiritArsenalModel(input: SpiritArsenalInput = {}): SpiritArsenalModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: ArsenalElementFilter =
    input.elementFilter !== undefined
      ? (normalizeArsenalElementFilter(input.elementFilter) ?? DEFAULT_ARSENAL_FILTER)
      : storeArsenalFilter;
  const pinnedFormId: ArsenalFormId | null =
    input.pinnedFormId !== undefined
      ? normalizeArsenalFormId(input.pinnedFormId)
      : storePinnedFormId;

  const explicitForms = collectMasteredForms(input.masteredIds, flags);

  const pinnedWord = textOr('ui.books:ar_fm_pinned', capWord('pinned'));
  const pinWord = textOr('ui.books:ar_fm_pin', capWord('pin'));

  let masteredCount = 0;

  const all: readonly ArsenalFormEntryModel[] = ARSENAL_FORM_SPECS.map((spec) => {
    const mastered = isFormMastered(spec, flags, explicitForms);
    if (mastered) masteredCount++;
    const pinned = spec.id === pinnedFormId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:ar_fm_n.' + spec.id, titleWords(spec.id)),
      weaponCount: spec.weaponCount,
      countLabel: textOr('ui.books:ar_fm_q.' + spec.id, `${spec.weaponCount}`),
      cadenceSummary: textOr('ui.books:ar_fm_c.' + spec.id, titleWords(spec.cadenceToken)),
      cooldownSec: spec.cooldownSec,
      cooldownText: textOr('ui.books:ar_fm_cd', `${spec.cooldownSec}${SEC_UNIT}`, {
        s: spec.cooldownSec,
      }),
      mastered,
      pinned,
      pinLabel: pinned ? pinnedWord : pinWord,
      accent: spec.accent,
    };
  });

  const entries: readonly ArsenalFormEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = ARSENAL_FORM_SPECS.length;
  const tallyText = textOr('ui.books:ar_fm_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: ArsenalElementFilter) => {
      setArsenalElementFilter(el);
    });

  const onPinForm =
    input.onPinForm ??
    ((id: ArsenalFormId) => {
      pinArsenalForm(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    pinnedFormId,
    onElementFilter,
    onPinForm,
  };
}
