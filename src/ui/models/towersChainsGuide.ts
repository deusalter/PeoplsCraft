// Pure view-models and reactive module store for the Clock-Towers (4 sculpted
// horologium spires with chiming/stilled progress, plaza labels, chime radii, filter tabs,
// and inspection focus) and the Astral Binding-Chains Grimoire (4 elemental tether seals with
// element filters, reach radii, lock durations, bind tags, link/seal summaries, mastery detection,
// and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const CLOCK_TOWER_IDS = [
  'dawn_horologium_tower',
  'glacial_pendulum_spire',
  'tempest_gearwork_belfry',
  'nightlord_hourglass_monolith',
] as const;
export type ClockTowerKind = (typeof CLOCK_TOWER_IDS)[number];
export type ClockTowerId = ClockTowerKind;

export const TOWER_FILTERS = ['all', 'chiming', 'stilled'] as const;
export type TowerFilter = (typeof TOWER_FILTERS)[number];

export const ASTRAL_CHAIN_IDS = [
  'solar_oath_shackles',
  'glacial_rime_fetters',
  'tempest_arc_tethers',
  'nightlord_destined_chains',
] as const;
export type AstralChainKind = (typeof ASTRAL_CHAIN_IDS)[number];
export type AstralChainId = AstralChainKind;

export const CHAIN_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type ChainElementFilter = (typeof CHAIN_ELEMENT_FILTERS)[number];

export type ChainElement = 'solar' | 'frost' | 'storm' | 'void';

export interface ClockTowerEntryModel {
  readonly id: ClockTowerKind;
  readonly name: string;
  readonly plazaLabel: string;
  readonly chimeRadiusM: number;
  readonly chimeText: string;
  readonly craftSummary: string;
  readonly chiming: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface ClockTowersInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly chimingIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: TowerFilter;
  readonly selectedTowerId?: ClockTowerKind | null;
  readonly onFilter?: (f: TowerFilter) => void;
  readonly onSelectTower?: (id: ClockTowerKind) => void;
}

export interface ClockTowersModel {
  readonly filter
    : TowerFilter;
  readonly all: readonly ClockTowerEntryModel[];
  readonly entries: readonly ClockTowerEntryModel[];
  readonly chimingCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedTowerId: ClockTowerKind | null;
  readonly onFilter: (f: TowerFilter) => void;
  readonly onSelectTower: (id: ClockTowerKind) => void;
}

export interface AstralChainEntryModel {
  readonly id: AstralChainKind;
  readonly element: ChainElement;
  readonly name: string;
  readonly reachM: number;
  readonly reachText: string;
  readonly lockSec: number;
  readonly lockText: string;
  readonly bindTag: string;
  readonly linkSummary: string;
  readonly sealSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface AstralChainsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: ChainElementFilter;
  readonly selectedChainId?: AstralChainKind | null;
  readonly onElementFilter?: (el: ChainElementFilter) => void;
  readonly onSelectChain?: (id: AstralChainKind) => void;
}

export interface AstralChainsModel {
  readonly elementFilter: ChainElementFilter;
  readonly all: readonly AstralChainEntryModel[];
  readonly entries: readonly AstralChainEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedChainId: AstralChainKind | null;
  readonly onElementFilter: (el: ChainElementFilter) => void;
  readonly onSelectChain: (id: AstralChainKind) => void;
}

export interface TowersChainsStoreState {
  readonly towerFilter: TowerFilter;
  readonly selectedTowerId: ClockTowerKind | null;
  readonly chainFilter: ChainElementFilter;
  readonly selectedChainId: AstralChainKind | null;
}

interface ClockTowerSpec {
  readonly id: ClockTowerKind;
  readonly chimeRadiusM: number;
  readonly accent: Colour;
  readonly plazaToken: string;
  readonly craftToken: string;
  readonly chimingFlags: readonly string[];
}

interface AstralChainSpec {
  readonly id: AstralChainKind;
  readonly element: ChainElement;
  readonly reachM: number;
  readonly lockSec: number;
  readonly accent: Colour;
  readonly bindToken: string;
  readonly linkToken: string;
  readonly sealToken: string;
  readonly masteredFlags: readonly string[];
}

const CLOCK_TOWER_SPECS: readonly ClockTowerSpec[] = [
  {
    id: 'dawn_horologium_tower',
    chimeRadiusM: 24,
    accent: 'ember.dk',
    plazaToken: 'sunward_square',
    craftToken: 'gilded_solar_dial',
    chimingFlags: [
      'tower:dawn_horologium_tower',
      'clock:dawn_horologium_tower',
      'tower_chiming:dawn_horologium_tower',
      'dawn_horologium_tower',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_pendulum_spire',
    chimeRadiusM: 20,
    accent: 'cyan.dk',
    plazaToken: 'frostglass_court',
    craftToken: 'rime_crystal_pendulum',
    chimingFlags: [
      'tower:glacial_pendulum_spire',
      'clock:glacial_pendulum_spire',
      'tower_chiming:glacial_pendulum_spire',
      'glacial_pendulum_spire',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_gearwork_belfry',
    chimeRadiusM: 26,
    accent: 'arm.dk',
    plazaToken: 'stormspire_plaza',
    craftToken: 'cobalt_cog_belfry',
    chimingFlags: [
      'tower:tempest_gearwork_belfry',
      'clock:tempest_gearwork_belfry',
      'tower_chiming:tempest_gearwork_belfry',
      'tempest_gearwork_belfry',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_hourglass_monolith',
    chimeRadiusM: 22,
    accent: 'violet.dk',
    plazaToken: 'eclipse_nave',
    craftToken: 'obsidian_sand_obelisk',
    chimingFlags: [
      'tower:nightlord_hourglass_monolith',
      'clock:nightlord_hourglass_monolith',
      'tower_chiming:nightlord_hourglass_monolith',
      'nightlord_hourglass_monolith',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const ASTRAL_CHAIN_SPECS: readonly AstralChainSpec[] = [
  {
    id: 'solar_oath_shackles',
    element: 'solar',
    reachM: 6,
    lockSec: 4,
    accent: 'ember.dk',
    bindToken: 'oath_bind',
    linkToken: 'sunforged_links',
    sealToken: 'radiant_lock',
    masteredFlags: [
      'chain:solar_oath_shackles',
      'astral_chain:solar_oath_shackles',
      'chain_mastered:solar_oath_shackles',
      'solar_oath_shackles',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_rime_fetters',
    element: 'frost',
    reachM: 5.5,
    lockSec: 4.5,
    accent: 'cyan.dk',
    bindToken: 'rime_snare',
    linkToken: 'hoarfrost_links',
    sealToken: 'glacier_pin',
    masteredFlags: [
      'chain:glacial_rime_fetters',
      'astral_chain:glacial_rime_fetters',
      'chain_mastered:glacial_rime_fetters',
      'glacial_rime_fetters',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_arc_tethers',
    element: 'storm',
    reachM: 6.5,
    lockSec: 3.5,
    accent: 'arm.dk',
    bindToken: 'arc_tether',
    linkToken: 'cobalt_arc_links',
    sealToken: 'thunder_clamp',
    masteredFlags: [
      'chain:tempest_arc_tethers',
      'astral_chain:tempest_arc_tethers',
      'chain_mastered:tempest_arc_tethers',
      'tempest_arc_tethers',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_destined_chains',
    element: 'void',
    reachM: 7,
    lockSec: 5,
    accent: 'violet.dk',
    bindToken: 'fate_shackle',
    linkToken: 'umbral_rune_links',
    sealToken: 'eclipse_seal',
    masteredFlags: [
      'chain:nightlord_destined_chains',
      'astral_chain:nightlord_destined_chains',
      'chain_mastered:nightlord_destined_chains',
      'nightlord_destined_chains',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const CLOCK_TOWER_FLAG_PREFIXES = ['tower:', 'clock:', 'tower_chiming:'] as const;
const ASTRAL_CHAIN_FLAG_PREFIXES = ['chain:', 'astral_chain:', 'chain_mastered:'] as const;
const METER_UNIT = 'm';
const SECOND_UNIT = 's';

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

/** Normalize canonical and alias clock-tower IDs into a `ClockTowerKind` (or `null`). */
export function normalizeClockTowerId(
  raw: string | null | undefined,
): ClockTowerKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'dawn_horologium_tower':
    case 'dawn_horologium':
    case 'dawn_tower':
    case 'horologium_tower':
    case 'clock_tower':
    case 'solar_tower':
    case 'sun_tower':
    case 'dawn':
    case 'horologium':
    case 'solar':
    case 'sun':
    case 'luminarch':
      return 'dawn_horologium_tower';
    case 'glacial_pendulum_spire':
    case 'glacial_pendulum':
    case 'glacial_spire':
    case 'pendulum_spire':
    case 'frost_tower':
    case 'frost_spire':
    case 'glacial_tower':
    case 'glacial':
    case 'pendulum':
    case 'spire':
    case 'frost':
    case 'ice':
    case 'glacies':
      return 'glacial_pendulum_spire';
    case 'tempest_gearwork_belfry':
    case 'tempest_gearwork':
    case 'tempest_belfry':
    case 'gearwork_belfry':
    case 'storm_tower':
    case 'storm_belfry':
    case 'tempest_tower':
    case 'tempest':
    case 'gearwork':
    case 'belfry':
    case 'storm':
    case 'gale':
    case 'lightning':
      return 'tempest_gearwork_belfry';
    case 'nightlord_hourglass_monolith':
    case 'nightlord_hourglass':
    case 'nightlord_monolith':
    case 'hourglass_monolith':
    case 'void_tower':
    case 'void_monolith':
    case 'eclipse_monolith':
    case 'nightlord_tower':
    case 'nightlord':
    case 'hourglass':
    case 'monolith':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_hourglass_monolith';
    default:
      return null;
  }
}

/** Normalize canonical and alias clock-tower filter tokens into a `TowerFilter` (or `null`). */
export function normalizeTowerFilter(
  raw: string | null | undefined,
): TowerFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'chiming':
    case 'active':
    case 'ringing':
    case 'tolling':
    case 'lit':
    case 'awake':
    case 'ready':
      return 'chiming';
    case 'stilled':
    case 'silent':
    case 'idle':
    case 'dormant':
    case 'stopped':
    case 'inactive':
    case 'quiet':
    case 'pending':
      return 'stilled';
    default:
      return null;
  }
}

/** Normalize canonical and alias astral binding-chain IDs into an `AstralChainKind` (or `null`). */
export function normalizeAstralChainId(
  raw: string | null | undefined,
): AstralChainKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_oath_shackles':
    case 'solar_oath':
    case 'solar_shackles':
    case 'oath_shackles':
    case 'solar_chain':
    case 'solar_chains':
    case 'sun_shackles':
    case 'solar':
    case 'oath':
    case 'shackles':
    case 'sun':
    case 'dawn':
    case 'luminarch':
      return 'solar_oath_shackles';
    case 'glacial_rime_fetters':
    case 'glacial_rime':
    case 'glacial_fetters':
    case 'rime_fetters':
    case 'frost_fetters':
    case 'frost_chain':
    case 'frost_chains':
    case 'glacial_chains':
    case 'frost':
    case 'glacial':
    case 'rime':
    case 'fetters':
    case 'ice':
    case 'glacies':
      return 'glacial_rime_fetters';
    case 'tempest_arc_tethers':
    case 'tempest_arc':
    case 'tempest_tethers':
    case 'arc_tethers':
    case 'storm_tethers':
    case 'storm_chain':
    case 'storm_chains':
    case 'tempest_chains':
    case 'storm':
    case 'tempest':
    case 'tethers':
    case 'arc':
    case 'lightning':
    case 'thunder':
      return 'tempest_arc_tethers';
    case 'nightlord_destined_chains':
    case 'nightlord_destined':
    case 'nightlord_chains':
    case 'destined_chains':
    case 'void_chains':
    case 'void_chain':
    case 'eclipse_chains':
    case 'void':
    case 'nightlord':
    case 'chains':
    case 'destined':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_destined_chains';
    default:
      return null;
  }
}

/** Normalize canonical and alias chain element filter tokens into a `ChainElementFilter` (or `null`). */
export function normalizeChainElementFilter(
  raw: string | null | undefined,
): ChainElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'dawn':
    case 'oath':
    case 'shackles':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'rime':
    case 'fetters':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'arc':
    case 'tethers':
    case 'lightning':
    case 'thunder':
    case 'gale':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
    case 'destined':
    case 'chains':
      return 'void';
    default:
      return null;
  }
}

function collectChimingTowers(
  chimingIds: ClockTowersInput['chimingIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<ClockTowerKind> {
  const result = new Set<ClockTowerKind>();
  if (chimingIds) {
    for (const raw of chimingIds) {
      const id = normalizeClockTowerId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of CLOCK_TOWER_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of CLOCK_TOWER_IDS) result.add(id);
      } else {
        const id = normalizeClockTowerId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isClockTowerChiming(
  spec: ClockTowerSpec,
  flags: ReadonlySet<string>,
  explicitTowers: ReadonlySet<ClockTowerKind>,
): boolean {
  if (explicitTowers.has(spec.id)) return true;
  for (const f of spec.chimingFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredChains(
  masteredIds: AstralChainsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<AstralChainKind> {
  const result = new Set<AstralChainKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeAstralChainId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of ASTRAL_CHAIN_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of ASTRAL_CHAIN_IDS) result.add(id);
      } else {
        const id = normalizeAstralChainId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isAstralChainMastered(
  spec: AstralChainSpec,
  flags: ReadonlySet<string>,
  explicitChains: ReadonlySet<AstralChainKind>,
): boolean {
  if (explicitChains.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_TOWER_FILTER: TowerFilter = 'all';
const DEFAULT_SELECTED_TOWER_ID: ClockTowerKind | null = null;
const DEFAULT_CHAIN_FILTER: ChainElementFilter = 'all';
const DEFAULT_SELECTED_CHAIN_ID: AstralChainKind | null = null;

let storeTowerFilter: TowerFilter = DEFAULT_TOWER_FILTER;
let storeSelectedTowerId: ClockTowerKind | null = DEFAULT_SELECTED_TOWER_ID;
let storeChainFilter: ChainElementFilter = DEFAULT_CHAIN_FILTER;
let storeSelectedChainId: AstralChainKind | null = DEFAULT_SELECTED_CHAIN_ID;
let towersChainsRev = 0;

/** Snapshot of the current module-level Clock-Towers & Astral Binding-Chains store state. */
export function getTowersChainsState(): TowersChainsStoreState {
  return {
    towerFilter: storeTowerFilter,
    selectedTowerId: storeSelectedTowerId,
    chainFilter: storeChainFilter,
    selectedChainId: storeSelectedChainId,
  };
}

/** Update the active clock-tower chiming/stilled filter in the module store. */
export function setTowerFilter(f: TowerFilter): void {
  const normalized = normalizeTowerFilter(f);
  if (!normalized || storeTowerFilter === normalized) return;
  storeTowerFilter = normalized;
  towersChainsRev++;
}

/** Select a clock-tower in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectClockTower(id: ClockTowerKind | null): void {
  if (id === null) {
    if (storeSelectedTowerId === null) return;
    storeSelectedTowerId = null;
    towersChainsRev++;
    return;
  }
  const normalized = normalizeClockTowerId(id);
  if (!normalized) return;
  storeSelectedTowerId = storeSelectedTowerId === normalized ? null : normalized;
  towersChainsRev++;
}

/** Update the active astral chain element filter in the module store. */
export function setChainElementFilter(el: ChainElementFilter): void {
  const normalized = normalizeChainElementFilter(el);
  if (!normalized || storeChainFilter === normalized) return;
  storeChainFilter = normalized;
  towersChainsRev++;
}

/** Select an astral binding-chain in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectAstralChain(id: AstralChainKind | null): void {
  if (id === null) {
    if (storeSelectedChainId === null) return;
    storeSelectedChainId = null;
    towersChainsRev++;
    return;
  }
  const normalized = normalizeAstralChainId(id);
  if (!normalized) return;
  storeSelectedChainId = storeSelectedChainId === normalized ? null : normalized;
  towersChainsRev++;
}

/** Reset the Clock-Towers & Astral Binding-Chains module store back to initial defaults. */
export function resetTowersChainsState(): void {
  const changed =
    storeTowerFilter !== DEFAULT_TOWER_FILTER ||
    storeSelectedTowerId !== DEFAULT_SELECTED_TOWER_ID ||
    storeChainFilter !== DEFAULT_CHAIN_FILTER ||
    storeSelectedChainId !== DEFAULT_SELECTED_CHAIN_ID;
  storeTowerFilter = DEFAULT_TOWER_FILTER;
  storeSelectedTowerId = DEFAULT_SELECTED_TOWER_ID;
  storeChainFilter = DEFAULT_CHAIN_FILTER;
  storeSelectedChainId = DEFAULT_SELECTED_CHAIN_ID;
  if (changed) towersChainsRev++;
}

/** Monotonic revision counter bumped whenever tower filter, tower selection, chain filter, or chain selection changes. */
export function getTowersChainsRev(): number {
  return towersChainsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-tower Clock-Towers view-model. */
export function clockTowersModel(input: ClockTowersInput = {}): ClockTowersModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: TowerFilter =
    input.filter !== undefined
      ? (normalizeTowerFilter(input.filter) ?? DEFAULT_TOWER_FILTER)
      : storeTowerFilter;
  const filter = activeFilter;
  const selectedTowerId: ClockTowerKind | null =
    input.selectedTowerId !== undefined
      ? normalizeClockTowerId(input.selectedTowerId)
      : storeSelectedTowerId;

  const explicitTowers = collectChimingTowers(input.chimingIds, flags);

  const chimingWord = textOr('ui.books:ch_tw_chime', capWord('chiming'));
  const stilledWord = textOr('ui.books:ch_tw_still', capWord('stilled'));
  const selectedWord = textOr('ui.books:ch_tw_sel', capWord('selected'));
  const pickWord = textOr('ui.books:ch_tw_pick', capWord('inspect'));

  let chimingCount = 0;

  const all: readonly ClockTowerEntryModel[] = CLOCK_TOWER_SPECS.map((spec) => {
    const chiming = isClockTowerChiming(spec, flags, explicitTowers);
    if (chiming) chimingCount++;
    const selected = spec.id === selectedTowerId;

    return {
      id: spec.id,
      name: textOr('ui.books:ch_tw_n.' + spec.id, titleWords(spec.id)),
      plazaLabel: textOr('ui.books:ch_tw_p.' + spec.id, titleWords(spec.plazaToken)),
      chimeRadiusM: spec.chimeRadiusM,
      chimeText: textOr('ui.books:ch_tw_rad', `${spec.chimeRadiusM}${METER_UNIT}`, {
        m: spec.chimeRadiusM,
      }),
      craftSummary: textOr('ui.books:ch_tw_c.' + spec.id, titleWords(spec.craftToken)),
      chiming,
      statusLabel: chiming ? chimingWord : stilledWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly ClockTowerEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'chiming'
        ? all.filter((entry) => entry.chiming)
        : all.filter((entry) => !entry.chiming);

  const totalCount = CLOCK_TOWER_SPECS.length;
  const rawTally = `${chimingCount}/${totalCount}`;
  const shortTally = textOr('ui.books:ch_tw_short', rawTally, { n: chimingCount });
  const tallyText = textOr('ui.books:ch_tw_tally', rawTally, { n: chimingCount });

  const onFilter =
    input.onFilter ??
    ((f: TowerFilter) => {
      setTowerFilter(f);
    });

  const onSelectTower =
    input.onSelectTower ??
    ((id: ClockTowerKind) => {
      selectClockTower(id);
    });

  return {
    filter,
    all,
    entries,
    chimingCount,
    totalCount,
    shortTally,
    tallyText,
    selectedTowerId,
    onFilter,
    onSelectTower,
  };
}

/** Build the pure 4-chain Astral Binding-Chains Grimoire view-model. */
export function astralChainsModel(input: AstralChainsInput = {}): AstralChainsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: ChainElementFilter =
    input.elementFilter !== undefined
      ? (normalizeChainElementFilter(input.elementFilter) ?? DEFAULT_CHAIN_FILTER)
      : storeChainFilter;
  const selectedChainId: AstralChainKind | null =
    input.selectedChainId !== undefined
      ? normalizeAstralChainId(input.selectedChainId)
      : storeSelectedChainId;

  const explicitChains = collectMasteredChains(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly AstralChainEntryModel[] = ASTRAL_CHAIN_SPECS.map((spec) => {
    const mastered = isAstralChainMastered(spec, flags, explicitChains);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedChainId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:ch_cn_n.' + spec.id, titleWords(spec.id)),
      reachM: spec.reachM,
      reachText: textOr('ui.books:ch_cn_rad', `${spec.reachM}${METER_UNIT}`, {
        m: String(spec.reachM),
      }),
      lockSec: spec.lockSec,
      lockText: textOr('ui.books:ch_cn_dur', `${spec.lockSec}${SECOND_UNIT}`, {
        s: String(spec.lockSec),
      }),
      bindTag: textOr('ui.books:ch_cn_t.' + spec.id, titleWords(spec.bindToken)),
      linkSummary: textOr('ui.books:ch_cn_l.' + spec.id, titleWords(spec.linkToken)),
      sealSummary: textOr('ui.books:ch_cn_e.' + spec.id, titleWords(spec.sealToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly AstralChainEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = ASTRAL_CHAIN_SPECS.length;
  const tallyText = textOr('ui.books:ch_cn_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: ChainElementFilter) => {
      setChainElementFilter(el);
    });

  const onSelectChain =
    input.onSelectChain ??
    ((id: AstralChainKind) => {
      selectAstralChain(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedChainId,
    onElementFilter,
    onSelectChain,
  };
}
