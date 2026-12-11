// Pure view-model for Crafting Station category filters, search, affordability, and pinned recipe tracking.
// Zero DOM or Three.js dependencies. Preserves exact deterministic recipe order when unfiltered.
import { ITEMS, type ItemDef, item } from '../../data/items';
import { dashOf, grappleOf, wingOf } from '../../data/mobility';
import { mountOf } from '../../data/mounts';
import { RECIPES, type Recipe } from '../../data/recipes';
import { type Inventory, type Slot, canAfford } from '../../sim/inventory';
import { getPinnedRecipeId } from './recipeCodex';

export type CraftFilterKey =
  | 'all'
  | 'ready'
  | 'weapons'
  | 'armor'
  | 'mobility'
  | 'consumables'
  | 'materials';

export const CRAFT_FILTER_KEYS: readonly CraftFilterKey[] = [
  'all',
  'ready',
  'weapons',
  'armor',
  'mobility',
  'consumables',
  'materials',
] as const;

export type CraftItemCategory = Exclude<CraftFilterKey, 'all' | 'ready'>;

export interface CraftFilteredEntry {
  readonly recipe: Recipe;
  readonly recipeIndex: number;
  readonly outKey: string;
  readonly outName: string;
  readonly category: CraftItemCategory;
  readonly makeable: boolean;
  readonly isPinned: boolean;
}

export interface CraftFilterInput {
  readonly recipes: readonly Recipe[];
  readonly inv?: Inventory | null;
  readonly grid?: readonly Slot[];
  readonly laidRecipe?: Recipe | null;
  readonly search?: string;
  readonly filter?: CraftFilterKey;
  readonly canMakeOnly?: boolean;
  readonly pinnedRecipeId?: string | null;
}

export interface CraftFilterModel {
  readonly activeFilter: CraftFilterKey;
  readonly counts: Readonly<Record<CraftFilterKey, number>>;
  readonly readyCount: number;
  readonly pinnedRecipeId: string | null;
  readonly pinnedPresent: boolean;
  readonly entries: readonly CraftFilteredEntry[];
}

const EMPTY: readonly Slot[] = [];

const MOBILITY_KEY_RE =
  /(waystone|pylon|recall|wing|mount|whistle|bridle|hoverboard|grapple|glider|updraft|zipline)/;

const MOBILITY_ACC_KEY_RE = /(boots|treads|anklet|fins|cloud_bottle|feather_charm|gale_emblem)/;

const ARMOR_KEY_RE = /(shield|buckler|helm|chest|legs|boots|gauntlet)/;

const ARMOR_TAGS: readonly string[] = [
  'shield',
  'buckler',
  'helm',
  'chest',
  'legs',
  'boots',
  'gauntlet',
  'armor',
];

function hasMovementStats(it: ItemDef | undefined): boolean {
  const s = it?.stats;
  if (!s) return false;
  return Boolean(s.speed || s.jump || s.extraJump || s.noFall || s.swim);
}

function isArmorTagged(tags: readonly string[] | undefined): boolean {
  if (!tags || tags.length === 0) return false;
  for (const tag of tags) {
    if (ARMOR_TAGS.includes(tag)) return true;
  }
  return false;
}

/** Classify any crafting recipe output into one of the 5 station item categories. */
export function craftCategoryOf(recipe: Recipe): CraftItemCategory {
  const k = recipe.out;
  const it = ITEMS.has(k) ? item(k) : undefined;

  // 1. Mobility (wings, dashes, grapples, mounts, recall/blink, waystones/pylons, movement boots/charms)
  if (
    wingOf(k) ||
    dashOf(k) ||
    grappleOf(k) ||
    mountOf(k) ||
    it?.use === 'recall' ||
    it?.use === 'blink' ||
    MOBILITY_KEY_RE.test(k) ||
    (!it?.armor && !it?.weapon && !it?.tool && MOBILITY_ACC_KEY_RE.test(k) && hasMovementStats(it))
  ) {
    return 'mobility';
  }

  // 2. Weapons & Tools
  if (Boolean(it?.weapon) || Boolean(it?.tool)) {
    return 'weapons';
  }

  // 3. Armor & Defensive Gear (exclude placeable storage blocks such as 'chest')
  if (
    Boolean(it?.armor) ||
    (it?.block === undefined && (ARMOR_KEY_RE.test(k) || isArmorTagged(it?.tags)))
  ) {
    return 'armor';
  }

  // 4. Consumables (healing, food, buffs, mana tonics, flasks, potions, salves, scrolls, bait)
  if (
    Boolean(it?.heal || it?.food || it?.buff || it?.restoreMana) ||
    k.startsWith('flask_') ||
    k.startsWith('pot_') ||
    k.startsWith('salve') ||
    k.startsWith('scroll_') ||
    Boolean(
      it?.tags?.includes('bait') ||
        it?.tags?.includes('scroll') ||
        it?.tags?.includes('consumable'),
    )
  ) {
    return 'consumables';
  }

  // 5. Materials, blocks, stations, relics, gems, essences, chests, etc.
  return 'materials';
}

/** Build the pure Crafting Station filter model while preserving deterministic recipe order. */
export function craftFilterModel(input: CraftFilterInput): CraftFilterModel {
  const rawFilter = input.filter;
  const activeFilter: CraftFilterKey =
    rawFilter && CRAFT_FILTER_KEYS.includes(rawFilter) ? rawFilter : 'all';
  const query = (input.search ?? '').trim().toLowerCase();
  const canMakeOnly = Boolean(input.canMakeOnly);
  const inv = input.inv ?? null;
  const grid = (input.grid ?? EMPTY) as Slot[];
  const laidRecipe = input.laidRecipe ?? null;

  const rawPinned =
    input.pinnedRecipeId !== undefined ? input.pinnedRecipeId : getPinnedRecipeId();
  const pinnedRecipeId = rawPinned && rawPinned.trim().length > 0 ? rawPinned.trim() : null;

  const counts: Record<CraftFilterKey, number> = {
    all: 0,
    ready: 0,
    weapons: 0,
    armor: 0,
    mobility: 0,
    consumables: 0,
    materials: 0,
  };

  const entries: CraftFilteredEntry[] = [];
  let pinnedPresent = false;

  for (let i = 0; i < input.recipes.length; i++) {
    const r = input.recipes[i];
    const it = ITEMS.has(r.out) ? item(r.out) : undefined;
    const outName = it ? it.name : r.out;
    if (query.length > 0 && !outName.toLowerCase().includes(query)) continue;

    const category = craftCategoryOf(r);
    const makeable = Boolean((inv && canAfford(inv, r, grid)) || (laidRecipe && r === laidRecipe));

    counts.all++;
    counts[category]++;
    if (makeable) counts.ready++;

    if (activeFilter === 'ready') {
      if (!makeable) continue;
    } else if (activeFilter !== 'all') {
      if (category !== activeFilter) continue;
    }
    if (canMakeOnly && !makeable) continue;

    const globalIdx = RECIPES.indexOf(r);
    const recipeIndex = globalIdx >= 0 ? globalIdx : i;
    const isPinned = Boolean(pinnedRecipeId && r.out === pinnedRecipeId);
    if (isPinned) pinnedPresent = true;

    entries.push({
      recipe: r,
      recipeIndex,
      outKey: r.out,
      outName,
      category,
      makeable,
      isPinned,
    });
  }

  return {
    activeFilter,
    counts,
    readyCount: counts.ready,
    pinnedRecipeId,
    pinnedPresent,
    entries,
  };
}
