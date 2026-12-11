// Pure view-models and state store for the Sanctuary Town Market Stalls (4 tiered market stalls
// with unlock/affordability tracking and focus) and the Sanctuary Reliquary Gallery (12 collectible
// trophies, orbs, and statues with category filtering, passive aura totals, and pedestal pinning).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const MARKET_STALL_IDS = [
  'blacksmith_stall',
  'apothecary_cart',
  'cartographer_kiosk',
  'relic_curio_stand',
] as const;
export type MarketStallId = (typeof MARKET_STALL_IDS)[number];

export const RELIQUARY_CATEGORIES = ['all', 'trophies', 'orbs', 'statues'] as const;
export type ReliquaryCategory = (typeof RELIQUARY_CATEGORIES)[number];
export type ReliquaryItemGroup = 'trophies' | 'orbs' | 'statues';

export const RELIQUARY_ITEM_IDS = [
  'trophy_hollow',
  'trophy_tempest',
  'trophy_glacies',
  'trophy_void',
  'vitality_ember_orb',
  'stamina_gale_orb',
  'posture_gold_orb',
  'nightlord_soul_shard',
  'sentinel_knight',
  'seraph_watcher',
  'basalt_colossus_idol',
  'eclipse_owl_totem',
] as const;
export type ReliquaryItemId = (typeof RELIQUARY_ITEM_IDS)[number];

export interface MarketStallEntryModel {
  readonly id: MarketStallId;
  readonly name: string;
  readonly specialty: string;
  readonly featuredStock: string;
  readonly tier: 1 | 2 | 3;
  readonly tierLabel: string;
  readonly unlocked: boolean;
  readonly affordable: boolean;
  readonly featuredCost: number;
  readonly costLabel: string;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface TownMarketInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly coins?: number;
  readonly housedCount?: number;
  readonly selectedStallId?: MarketStallId;
  readonly trackedStallId?: MarketStallId | null;
  readonly onSelectStall?: (id: MarketStallId) => void;
  readonly onTrackStall?: (id: MarketStallId) => void;
}

export interface TownMarketModel {
  readonly stalls: readonly MarketStallEntryModel[];
  readonly openCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedStallId: MarketStallId;
  readonly trackedStallId: MarketStallId | null;
  readonly onSelectStall: (id: MarketStallId) => void;
  readonly onTrackStall: (id: MarketStallId) => void;
}

export interface ReliquaryEntryModel {
  readonly id: ReliquaryItemId;
  readonly group: ReliquaryItemGroup;
  readonly groupLabel: string;
  readonly name: string;
  readonly auraText: string;
  readonly unlocked: boolean;
  readonly pinned: boolean;
  readonly selected: boolean;
  readonly statusLabel: string;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface ReliquaryGalleryInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly inv?: { readonly count: (key: string) => number } | null;
  readonly unlockedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly category?: ReliquaryCategory;
  readonly pinnedItemId?: ReliquaryItemId | null;
  readonly selectedItemId?: ReliquaryItemId | null;
  readonly onCategory?: (cat: ReliquaryCategory) => void;
  readonly onSelectItem?: (id: ReliquaryItemId) => void;
  readonly onPinPedestal?: (id: ReliquaryItemId) => void;
}

export interface ReliquaryGalleryModel {
  readonly category: ReliquaryCategory;
  readonly all: readonly ReliquaryEntryModel[];
  readonly entries: readonly ReliquaryEntryModel[];
  readonly unlockedCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly auraHp: number;
  readonly auraDef: number;
  readonly auraCritPct: number;
  readonly auraSummary: string;
  readonly pinnedItemId: ReliquaryItemId | null;
  readonly selectedItemId: ReliquaryItemId;
  readonly onCategory: (cat: ReliquaryCategory) => void;
  readonly onSelectItem: (id: ReliquaryItemId) => void;
  readonly onPinPedestal: (id: ReliquaryItemId) => void;
}

export interface MarketReliquaryStoreState {
  readonly selectedStallId: MarketStallId;
  readonly trackedStallId: MarketStallId | null;
  readonly category: ReliquaryCategory;
  readonly selectedItemId: ReliquaryItemId;
  readonly pinnedItemId: ReliquaryItemId | null;
}

interface MarketStallSpec {
  readonly id: MarketStallId;
  readonly accent: Colour;
  readonly featuredCost: number;
  readonly baseTier: 1;
  readonly defaultUnlocked?: boolean;
  readonly minHoused?: number;
  readonly unlockFlags: readonly string[];
  readonly tier2MinHoused: number;
  readonly tier2Flags: readonly string[];
  readonly tier3MinHoused: number;
  readonly tier3Flags: readonly string[];
  readonly specialtyToken: string;
  readonly featuredToken: string;
}

interface ReliquaryItemSpec {
  readonly id: ReliquaryItemId;
  readonly group: ReliquaryItemGroup;
  readonly accent: Colour;
  readonly hp: number;
  readonly def: number;
  readonly critPct: number;
  readonly unlockFlags: readonly string[];
  readonly anyFlagPrefixes?: readonly string[];
  readonly minTownRank?: number;
}

const MARKET_STALL_SPECS: readonly MarketStallSpec[] = [
  {
    id: 'blacksmith_stall',
    accent: 'ember.dk',
    featuredCost: 45,
    baseTier: 1,
    defaultUnlocked: true,
    unlockFlags: ['stall:blacksmith_stall', 'stall:blacksmith_stall:2', 'stall:blacksmith_stall:3'],
    tier2MinHoused: 2,
    tier2Flags: ['boss:2', 'boss:3', 'boss:4', 'stall:blacksmith_stall', 'stall:blacksmith_stall:2'],
    tier3MinHoused: 5,
    tier3Flags: ['boss:5', 'boss:6', 'boss:8', 'stall:blacksmith_stall:3'],
    specialtyToken: 'forged_gear',
    featuredToken: 'tempered_ingot',
  },
  {
    id: 'apothecary_cart',
    accent: 'growth.dk',
    featuredCost: 35,
    baseTier: 1,
    minHoused: 1,
    unlockFlags: [
      'npc_housed:healer',
      'stall:apothecary_cart',
      'stall:apothecary_cart:2',
      'stall:apothecary_cart:3',
      'boss:1',
      'dim:1',
    ],
    tier2MinHoused: 3,
    tier2Flags: ['boss:3', 'dim:1', 'stall:apothecary_cart:2'],
    tier3MinHoused: 5,
    tier3Flags: ['boss:5', 'boss:7', 'dim:2', 'stall:apothecary_cart:3'],
    specialtyToken: 'tonic_brews',
    featuredToken: 'hearth_draught',
  },
  {
    id: 'cartographer_kiosk',
    accent: 'cyan.dk',
    featuredCost: 60,
    baseTier: 1,
    minHoused: 2,
    unlockFlags: [
      'dim:1',
      'dim:2',
      'stall:cartographer_kiosk',
      'stall:cartographer_kiosk:2',
      'stall:cartographer_kiosk:3',
      'boss:3',
      'waystone_attuned',
    ],
    tier2MinHoused: 4,
    tier2Flags: ['boss:4', 'boss:5', 'stall:cartographer_kiosk:2'],
    tier3MinHoused: 6,
    tier3Flags: ['dim:2', 'boss:6', 'boss:8', 'stall:cartographer_kiosk:3'],
    specialtyToken: 'realm_charts',
    featuredToken: 'waystone_scroll',
  },
  {
    id: 'relic_curio_stand',
    accent: 'violet.dk',
    featuredCost: 120,
    baseTier: 1,
    minHoused: 4,
    unlockFlags: [
      'boss:4',
      'boss:8',
      'domain:domain_void',
      'domain_boss:domain_void',
      'stall:relic_curio_stand',
      'stall:relic_curio_stand:2',
      'stall:relic_curio_stand:3',
    ],
    tier2MinHoused: 5,
    tier2Flags: ['boss:6', 'boss:7', 'dim:2', 'stall:relic_curio_stand:2'],
    tier3MinHoused: 7,
    tier3Flags: [
      'boss:8',
      'domain:domain_void',
      'domain_boss:domain_void',
      'stall:relic_curio_stand:3',
    ],
    specialtyToken: 'rare_curios',
    featuredToken: 'void_sigil',
  },
] as const;

const RELIQUARY_ITEM_SPECS: readonly ReliquaryItemSpec[] = [
  // Trophies (4)
  {
    id: 'trophy_hollow',
    group: 'trophies',
    accent: 'ember.dk',
    hp: 10,
    def: 2,
    critPct: 2,
    unlockFlags: ['boss:4', 'trophy:trophy_hollow', 'domain_boss:domain_hollow'],
  },
  {
    id: 'trophy_tempest',
    group: 'trophies',
    accent: 'ember.dk',
    hp: 10,
    def: 2,
    critPct: 3,
    unlockFlags: ['boss:5', 'domain_boss:domain_tempest', 'trophy:trophy_tempest'],
  },
  {
    id: 'trophy_glacies',
    group: 'trophies',
    accent: 'ember.dk',
    hp: 15,
    def: 4,
    critPct: 2,
    unlockFlags: ['boss:6', 'domain_boss:domain_frost', 'trophy:trophy_glacies'],
  },
  {
    id: 'trophy_void',
    group: 'trophies',
    accent: 'ember.dk',
    hp: 20,
    def: 4,
    critPct: 5,
    unlockFlags: ['boss:8', 'domain_boss:domain_void', 'trophy:trophy_void'],
  },
  // Orbs (4)
  {
    id: 'vitality_ember_orb',
    group: 'orbs',
    accent: 'cyan.dk',
    hp: 25,
    def: 0,
    critPct: 0,
    unlockFlags: ['orb:vitality_ember_orb', 'boss:2', 'dim:1'],
  },
  {
    id: 'stamina_gale_orb',
    group: 'orbs',
    accent: 'cyan.dk',
    hp: 10,
    def: 0,
    critPct: 2,
    unlockFlags: ['orb:stamina_gale_orb', 'dim:2', 'boss:5'],
  },
  {
    id: 'posture_gold_orb',
    group: 'orbs',
    accent: 'cyan.dk',
    hp: 10,
    def: 3,
    critPct: 3,
    unlockFlags: ['orb:posture_gold_orb', 'boss:6'],
    anyFlagPrefixes: ['trial_grade:'],
  },
  {
    id: 'nightlord_soul_shard',
    group: 'orbs',
    accent: 'cyan.dk',
    hp: 15,
    def: 2,
    critPct: 6,
    unlockFlags: ['orb:nightlord_soul_shard', 'domain_boss:domain_void', 'boss:8'],
  },
  // Statues (4)
  {
    id: 'sentinel_knight',
    group: 'statues',
    accent: 'violet.dk',
    hp: 10,
    def: 8,
    critPct: 0,
    unlockFlags: ['statue:sentinel_knight', 'boss:1', 'town_rank:2'],
    minTownRank: 2,
  },
  {
    id: 'seraph_watcher',
    group: 'statues',
    accent: 'violet.dk',
    hp: 15,
    def: 4,
    critPct: 1,
    unlockFlags: ['statue:seraph_watcher', 'boss:3', 'town_rank:3'],
    minTownRank: 3,
  },
  {
    id: 'basalt_colossus_idol',
    group: 'statues',
    accent: 'violet.dk',
    hp: 20,
    def: 6,
    critPct: 0,
    unlockFlags: ['statue:basalt_colossus_idol', 'boss:4', 'dim:1'],
  },
  {
    id: 'eclipse_owl_totem',
    group: 'statues',
    accent: 'violet.dk',
    hp: 10,
    def: 3,
    critPct: 4,
    unlockFlags: ['statue:eclipse_owl_totem', 'boss:7', 'dim:2'],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const HP_TAG = 'hp'.toUpperCase();
const DEF_TAG = 'def'.toUpperCase();
const CRIT_TAG = 'crit'.toUpperCase();

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function formatAuraFallback(hp: number, def: number, critPct: number): string {
  const parts: string[] = [];
  if (hp > 0) parts.push(`+${hp} ${HP_TAG}`);
  if (def > 0) parts.push(`+${def} ${DEF_TAG}`);
  if (critPct > 0) parts.push(`+${critPct}% ${CRIT_TAG}`);
  return parts.join(' ');
}

function nonNegInt(raw: number | undefined, fallback = 0): number {
  if (raw === undefined || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.floor(raw));
}

function normalizeReliquaryCategory(raw: string | null | undefined): ReliquaryCategory | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'all' || trimmed === 'trophies' || trimmed === 'orbs' || trimmed === 'statues') {
    return trimmed;
  }
  return null;
}

/** Normalize canonical and alias Sanctuary market stall IDs into a `MarketStallId` (or `null`). */
export function normalizeMarketStallId(raw: string | null | undefined): MarketStallId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'blacksmith_stall':
    case 'blacksmith':
    case 'smith':
    case 'forge':
    case 'forge_stall':
      return 'blacksmith_stall';
    case 'apothecary_cart':
    case 'apothecary':
    case 'healer':
    case 'herbalist':
    case 'alchemy':
    case 'potion_cart':
      return 'apothecary_cart';
    case 'cartographer_kiosk':
    case 'cartographer':
    case 'map_kiosk':
    case 'atlas':
    case 'kiosk':
      return 'cartographer_kiosk';
    case 'relic_curio_stand':
    case 'relic_curio':
    case 'curio':
    case 'curio_stand':
    case 'relic':
    case 'relics':
    case 'antiquarian':
      return 'relic_curio_stand';
    default:
      return null;
  }
}

/** Normalize canonical and alias Reliquary item IDs into a `ReliquaryItemId` (or `null`). */
export function normalizeReliquaryItemId(raw: string | null | undefined): ReliquaryItemId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'trophy_hollow':
    case 'hollow_trophy':
    case 'hollow':
      return 'trophy_hollow';
    case 'trophy_tempest':
    case 'tempest_trophy':
    case 'tempest':
      return 'trophy_tempest';
    case 'trophy_glacies':
    case 'glacies_trophy':
    case 'glacies':
    case 'frost_trophy':
      return 'trophy_glacies';
    case 'trophy_void':
    case 'void_trophy':
    case 'nightlord_trophy':
      return 'trophy_void';
    case 'vitality_ember_orb':
    case 'vitality_orb':
    case 'ember_orb':
    case 'vitality':
      return 'vitality_ember_orb';
    case 'stamina_gale_orb':
    case 'stamina_orb':
    case 'gale_orb':
    case 'stamina':
      return 'stamina_gale_orb';
    case 'posture_gold_orb':
    case 'posture_orb':
    case 'gold_orb':
    case 'posture':
      return 'posture_gold_orb';
    case 'nightlord_soul_shard':
    case 'soul_shard':
    case 'nightlord_shard':
      return 'nightlord_soul_shard';
    case 'sentinel_knight':
    case 'sentinel':
    case 'knight_statue':
      return 'sentinel_knight';
    case 'seraph_watcher':
    case 'seraph':
    case 'watcher_statue':
      return 'seraph_watcher';
    case 'basalt_colossus_idol':
    case 'basalt_colossus':
    case 'colossus_idol':
    case 'colossus':
      return 'basalt_colossus_idol';
    case 'eclipse_owl_totem':
    case 'eclipse_owl':
    case 'owl_totem':
    case 'eclipse_owl_statue':
      return 'eclipse_owl_totem';
    default:
      return null;
  }
}

function highestTownRank(flags: ReadonlySet<string>): number {
  let rank = 1;
  for (const f of flags) {
    if (!f.startsWith('town_rank:')) continue;
    const n = Number.parseInt(f.slice(10), 10);
    if (Number.isFinite(n) && n > rank) rank = n;
  }
  return rank;
}

function rankImpliedHoused(rank: number): number {
  if (rank >= 5) return 7;
  if (rank === 4) return 6;
  if (rank === 3) return 4;
  if (rank === 2) return 2;
  return 0;
}

function inferHousedCount(flags: ReadonlySet<string>, override: number | undefined): number {
  if (override !== undefined && Number.isFinite(override)) {
    return Math.max(0, Math.floor(override));
  }
  const residents = new Set<string>();
  for (const f of flags) {
    if (f.startsWith('npc_housed:')) {
      const id = f.slice(11).trim().toLowerCase();
      if (id) residents.add(id);
    } else if (f.startsWith('housed:')) {
      const id = f.slice(7).trim().toLowerCase();
      if (id) residents.add(id);
    }
  }
  const rankHoused = rankImpliedHoused(highestTownRank(flags));
  return Math.max(residents.size, rankHoused);
}

function hasAnyFlag(flags: ReadonlySet<string>, list: readonly string[]): boolean {
  for (const f of list) {
    if (flags.has(f)) return true;
  }
  return false;
}

function isStallUnlocked(
  spec: MarketStallSpec,
  flags: ReadonlySet<string>,
  housedCount: number,
  coins: number,
): boolean {
  if (spec.defaultUnlocked && coins >= 0) return true;
  if (spec.minHoused !== undefined && housedCount >= spec.minHoused) return true;
  return hasAnyFlag(flags, spec.unlockFlags);
}

function resolveStallTier(
  spec: MarketStallSpec,
  unlocked: boolean,
  flags: ReadonlySet<string>,
  housedCount: number,
): 1 | 2 | 3 {
  if (!unlocked) return spec.baseTier;
  if (housedCount >= spec.tier3MinHoused || hasAnyFlag(flags, spec.tier3Flags)) return 3;
  if (housedCount >= spec.tier2MinHoused || hasAnyFlag(flags, spec.tier2Flags)) return 2;
  return spec.baseTier;
}

function stripReliquaryPrefix(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.startsWith('trophy:')) return trimmed.slice(7);
  if (trimmed.startsWith('orb:')) return trimmed.slice(4);
  if (trimmed.startsWith('statue:')) return trimmed.slice(7);
  if (trimmed.startsWith('reliquary:')) return trimmed.slice(10);
  return trimmed;
}

function collectExplicitUnlockedItems(
  rawIds: ReliquaryGalleryInput['unlockedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<ReliquaryItemId> {
  const unlocked = new Set<ReliquaryItemId>();
  if (rawIds) {
    for (const raw of rawIds) {
      const id = normalizeReliquaryItemId(stripReliquaryPrefix(raw));
      if (id) unlocked.add(id);
    }
  }
  for (const f of flags) {
    if (
      f.startsWith('trophy:') ||
      f.startsWith('orb:') ||
      f.startsWith('statue:') ||
      f.startsWith('reliquary:')
    ) {
      const id = normalizeReliquaryItemId(stripReliquaryPrefix(f));
      if (id) unlocked.add(id);
    }
  }
  return unlocked;
}

function isReliquaryItemUnlocked(
  spec: ReliquaryItemSpec,
  flags: ReadonlySet<string>,
  townRank: number,
  inv: ReliquaryGalleryInput['inv'],
  explicitUnlocked: ReadonlySet<ReliquaryItemId>,
): boolean {
  if (explicitUnlocked.has(spec.id)) return true;
  if (inv && inv.count(spec.id) > 0) return true;
  if (spec.minTownRank !== undefined && townRank >= spec.minTownRank) return true;
  if (hasAnyFlag(flags, spec.unlockFlags)) return true;
  if (spec.anyFlagPrefixes && flags.size > 0) {
    for (const f of flags) {
      for (const prefix of spec.anyFlagPrefixes) {
        if (f.startsWith(prefix)) return true;
      }
    }
  }
  return false;
}

// ---- Pure Module Store ----

const DEFAULT_STALL_ID: MarketStallId = 'blacksmith_stall';
const DEFAULT_CATEGORY: ReliquaryCategory = 'all';
const DEFAULT_ITEM_ID: ReliquaryItemId = 'trophy_hollow';

let storeSelectedStallId: MarketStallId = DEFAULT_STALL_ID;
let storeTrackedStallId: MarketStallId | null = null;
let storeCategory: ReliquaryCategory = DEFAULT_CATEGORY;
let storeSelectedItemId: ReliquaryItemId = DEFAULT_ITEM_ID;
let storePinnedItemId: ReliquaryItemId | null = null;
let marketReliquaryRev = 0;

/** Snapshot of the current module-level Market & Reliquary store state. */
export function getMarketReliquaryState(): MarketReliquaryStoreState {
  return {
    selectedStallId: storeSelectedStallId,
    trackedStallId: storeTrackedStallId,
    category: storeCategory,
    selectedItemId: storeSelectedItemId,
    pinnedItemId: storePinnedItemId,
  };
}

/** Select a Sanctuary market stall in the module store. */
export function selectMarketStall(id: MarketStallId): void {
  const normalized = normalizeMarketStallId(id);
  if (!normalized || storeSelectedStallId === normalized) return;
  storeSelectedStallId = normalized;
  marketReliquaryRev++;
}

/** Track a Sanctuary market stall in the module store (or pass `null` to clear tracking). */
export function trackMarketStall(id: MarketStallId | null): void {
  if (id === null) {
    if (storeTrackedStallId === null) return;
    storeTrackedStallId = null;
    marketReliquaryRev++;
    return;
  }
  const normalized = normalizeMarketStallId(id);
  if (!normalized || storeTrackedStallId === normalized) return;
  storeTrackedStallId = normalized;
  marketReliquaryRev++;
}

/** Set the active Sanctuary Reliquary category filter in the module store. */
export function setReliquaryCategory(cat: ReliquaryCategory): void {
  const normalized = normalizeReliquaryCategory(cat);
  if (!normalized || storeCategory === normalized) return;
  storeCategory = normalized;
  marketReliquaryRev++;
}

/** Select a Sanctuary Reliquary item in the module store. */
export function selectReliquaryItem(id: ReliquaryItemId): void {
  const normalized = normalizeReliquaryItemId(id);
  if (!normalized || storeSelectedItemId === normalized) return;
  storeSelectedItemId = normalized;
  marketReliquaryRev++;
}

/** Pin a Sanctuary Reliquary item onto the featured pedestal (or pass `null` to clear). */
export function pinReliquaryPedestal(id: ReliquaryItemId | null): void {
  if (id === null) {
    if (storePinnedItemId === null) return;
    storePinnedItemId = null;
    marketReliquaryRev++;
    return;
  }
  const normalized = normalizeReliquaryItemId(id);
  if (!normalized || storePinnedItemId === normalized) return;
  storePinnedItemId = normalized;
  marketReliquaryRev++;
}

/** Reset the Market & Reliquary module store back to initial defaults. */
export function resetMarketReliquaryState(): void {
  const changed =
    storeSelectedStallId !== DEFAULT_STALL_ID ||
    storeTrackedStallId !== null ||
    storeCategory !== DEFAULT_CATEGORY ||
    storeSelectedItemId !== DEFAULT_ITEM_ID ||
    storePinnedItemId !== null;
  storeSelectedStallId = DEFAULT_STALL_ID;
  storeTrackedStallId = null;
  storeCategory = DEFAULT_CATEGORY;
  storeSelectedItemId = DEFAULT_ITEM_ID;
  storePinnedItemId = null;
  if (changed) marketReliquaryRev++;
}

/** Monotonic revision counter bumped whenever Market or Reliquary store state changes. */
export function getMarketReliquaryRev(): number {
  return marketReliquaryRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-stall Sanctuary Town Market view-model. */
export function townMarketModel(input: TownMarketInput = {}): TownMarketModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const coins = nonNegInt(input.coins, 0);
  const housedCount = inferHousedCount(flags, input.housedCount);

  const selectedStallId: MarketStallId =
    input.selectedStallId !== undefined
      ? (normalizeMarketStallId(input.selectedStallId) ?? storeSelectedStallId)
      : storeSelectedStallId;

  const trackedStallId: MarketStallId | null =
    input.trackedStallId !== undefined
      ? normalizeMarketStallId(input.trackedStallId)
      : storeTrackedStallId;

  const lockedWord = textOr('ui.books:mr_locked', capWord('locked'));
  const readyWord = textOr('ui.books:mr_ready', capWord('ready'));
  const openWord = textOr('ui.books:mr_open', capWord('open'));
  const trackWord = textOr('ui.books:mr_track', capWord('track'));
  const trackedWord = textOr('ui.books:mr_tracked', capWord('tracked'));
  const tierWord = capWord('tier');
  const leesWord = capWord('lees');

  let openCount = 0;
  const stalls: readonly MarketStallEntryModel[] = MARKET_STALL_SPECS.map((spec) => {
    const unlocked = isStallUnlocked(spec, flags, housedCount, coins);
    if (unlocked) openCount++;
    const tier = resolveStallTier(spec, unlocked, flags, housedCount);
    const affordable = unlocked && coins >= spec.featuredCost;
    const tierLabel = textOr('ui.books:mr_tier', `${tierWord} ${tier}`, { n: tier });
    const costLabel = textOr('ui.books:mr_cost', `${spec.featuredCost} ${leesWord}`, {
      n: spec.featuredCost,
    });
    const statusLabel = !unlocked
      ? lockedWord
      : affordable
        ? `${tierLabel} ${readyWord}`
        : `${tierLabel} ${openWord}`;
    const selected = spec.id === selectedStallId;
    const tracked = spec.id === trackedStallId;

    return {
      id: spec.id,
      name: textOr('ui.books:mr_st_n.' + spec.id, titleWords(spec.id)),
      specialty: textOr('ui.books:mr_st_s.' + spec.id, titleWords(spec.specialtyToken)),
      featuredStock: textOr('ui.books:mr_st_f.' + spec.id, titleWords(spec.featuredToken)),
      tier,
      tierLabel,
      unlocked,
      affordable,
      featuredCost: spec.featuredCost,
      costLabel,
      statusLabel,
      selected,
      tracked,
      trackLabel: tracked ? trackedWord : trackWord,
      accent: spec.accent,
    };
  });

  const totalCount = MARKET_STALL_SPECS.length;
  const tallyText = textOr('ui.books:mr_stalls_tally', `${openCount}/${totalCount}`, {
    n: openCount,
  });

  const onSelectStall =
    input.onSelectStall ??
    ((id: MarketStallId) => {
      selectMarketStall(id);
    });

  const onTrackStall =
    input.onTrackStall ??
    ((id: MarketStallId) => {
      trackMarketStall(id);
    });

  return {
    stalls,
    openCount,
    totalCount,
    tallyText,
    selectedStallId,
    trackedStallId,
    onSelectStall,
    onTrackStall,
  };
}

/** Build the pure 12-item Sanctuary Reliquary Gallery view-model. */
export function reliquaryGalleryModel(input: ReliquaryGalleryInput = {}): ReliquaryGalleryModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const townRank = highestTownRank(flags);
  const explicitUnlocked = collectExplicitUnlockedItems(input.unlockedIds, flags);

  const category: ReliquaryCategory =
    input.category !== undefined
      ? (normalizeReliquaryCategory(input.category) ?? storeCategory)
      : storeCategory;

  const pinnedItemId: ReliquaryItemId | null =
    input.pinnedItemId !== undefined
      ? normalizeReliquaryItemId(input.pinnedItemId)
      : storePinnedItemId;

  const selectedItemId: ReliquaryItemId =
    input.selectedItemId !== undefined
      ? (normalizeReliquaryItemId(input.selectedItemId) ?? DEFAULT_ITEM_ID)
      : storeSelectedItemId;

  const pinnedWord = textOr('ui.books:mr_pinned', capWord('pinned'));
  const ownedWord = textOr('ui.books:mr_owned', capWord('owned'));
  const unseenWord = textOr('ui.books:mr_unseen', capWord('unseen'));
  const pinWord = textOr('ui.books:mr_pin', capWord('pin'));

  let unlockedCount = 0;
  let auraHp = 0;
  let auraDef = 0;
  let auraCritPct = 0;

  const all: readonly ReliquaryEntryModel[] = RELIQUARY_ITEM_SPECS.map((spec) => {
    const unlocked = isReliquaryItemUnlocked(spec, flags, townRank, input.inv, explicitUnlocked);
    if (unlocked) {
      unlockedCount++;
      auraHp += spec.hp;
      auraDef += spec.def;
      auraCritPct += spec.critPct;
    }
    const pinned = spec.id === pinnedItemId;
    const selected = spec.id === selectedItemId;

    return {
      id: spec.id,
      group: spec.group,
      groupLabel: textOr('ui.books:mr_cat.' + spec.group, capWord(spec.group)),
      name: textOr('ui.books:mr_it_n.' + spec.id, titleWords(spec.id)),
      auraText: textOr(
        'ui.books:mr_it_b.' + spec.id,
        formatAuraFallback(spec.hp, spec.def, spec.critPct),
      ),
      unlocked,
      pinned,
      selected,
      statusLabel: pinned ? pinnedWord : unlocked ? ownedWord : unseenWord,
      pinLabel: pinned ? pinnedWord : pinWord,
      accent: spec.accent,
    };
  });

  const entries: readonly ReliquaryEntryModel[] =
    category === 'all' ? all : all.filter((entry) => entry.group === category);

  const totalCount = RELIQUARY_ITEM_SPECS.length;
  const tallyText = textOr('ui.books:mr_coll_tally', `${unlockedCount}/${totalCount}`, {
    n: unlockedCount,
    t: totalCount,
  });

  const auraSummary =
    unlockedCount === 0
      ? textOr('ui.books:mr_aura_none', titleWords('no_aura'))
      : textOr('ui.books:mr_aura_sum', formatAuraFallback(auraHp, auraDef, auraCritPct), {
          hp: auraHp,
          def: auraDef,
          pct: auraCritPct,
        });

  const onCategory =
    input.onCategory ??
    ((cat: ReliquaryCategory) => {
      setReliquaryCategory(cat);
    });

  const onSelectItem =
    input.onSelectItem ??
    ((id: ReliquaryItemId) => {
      selectReliquaryItem(id);
    });

  const onPinPedestal =
    input.onPinPedestal ??
    ((id: ReliquaryItemId) => {
      pinReliquaryPedestal(id);
    });

  return {
    category,
    all,
    entries,
    unlockedCount,
    totalCount,
    tallyText,
    auraHp,
    auraDef,
    auraCritPct,
    auraSummary,
    pinnedItemId,
    selectedItemId,
    onCategory,
    onSelectItem,
    onPinPedestal,
  };
}
