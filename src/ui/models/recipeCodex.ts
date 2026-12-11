// Pure view-model indexing all crafting recipes into 5 progression categories and exposing
// Terraria-Guide-style Material Source Lookup via sourceOf(itemKey).
import { ITEMS, matches } from '../../data/items';
import { RECIPES, type Recipe, STATION_NAMES } from '../../data/recipes';
import { sourceOf, tagName } from '../../data/sources';
import type { Inventory } from '../../sim/inventory';

export type RecipeCategory =
  | 'weapons'
  | 'hero_armor'
  | 'wings_mobility'
  | 'flasks_alchemy'
  | 'relics_stations';

export const RECIPE_CATEGORIES: readonly RecipeCategory[] = [
  'weapons',
  'hero_armor',
  'wings_mobility',
  'flasks_alchemy',
  'relics_stations',
] as const;

export interface RecipeIngredientView {
  key: string;
  name: string;
  need: number;
  have: number;
  enough: boolean;
  source: string;
}

export interface RecipeCodexEntry {
  recipeIndex: number;
  outKey: string;
  outName: string;
  outCount: number;
  rarity: number;
  category: RecipeCategory;
  station: string;
  stationName: string;
  ingredients: RecipeIngredientView[];
  canCraft: boolean;
  featured: boolean;
}

export interface RecipeCategorySummary {
  id: RecipeCategory;
  total: number;
  craftable: number;
}

export interface MaterialSourceInfo {
  key: string;
  name: string;
  source: string;
  usedInCount: number;
  usedInOutputs: string[];
}

export interface RecipeCodexFilter {
  category?: RecipeCategory | 'all';
  onlyCraftable?: boolean;
  search?: string;
}

export interface RecipeCodexModel {
  categories: RecipeCategorySummary[];
  entries: RecipeCodexEntry[];
  allCount: number;
  craftableCount: number;
}

const HERO_ARMOR_FEATURED: ReadonlySet<string> = new Set([
  'skydancer_0', 'skydancer_1', 'skydancer_2',
  'stormcaller_0', 'stormcaller_1', 'stormcaller_2',
  'duelist_0', 'duelist_1', 'duelist_2',
  'crucible_0', 'crucible_1', 'crucible_2',
]);

const WINGS_MOBILITY_FEATURED: ReadonlySet<string> = new Set([
  'leaf_glider', 'dune_wings', 'sporeveil_wings', 'stormplume_wings', 'prismglass_wings', 'solar_cairn_wings',
  'grit_sash', 'eclipse_veil', 'prism_blink',
  'root_tether', 'prism_tether',
  'ash_hound_whistle', 'cloud_strider_bridle', 'astral_hoverboard',
  'blink_shard',
]);

const WINGS_MOBILITY_OTHER: ReadonlySet<string> = new Set([
  'strider_boots', 'feather_charm', 'tide_fins', 'spring_anklet', 'cloud_bottle',
  'bounding_boots', 'gale_emblem', 'skyrunner_treads', 'wind_band',
  'updraft_pad', 'zipline_post',
]);

const FLASKS_FEATURED: ReadonlySet<string> = new Set([
  'flask_resonance', 'flask_gale', 'flask_aegis', 'flask_crit', 'flask_starlight', 'flask_voidward',
  'seam_elixir',
]);

const FLASKS_OTHER: ReadonlySet<string> = new Set([
  'salve', 'greater_salve', 'tonic', 'greater_tonic', 'stew', 'ironbark', 'swiftroot',
  'glow_broth', 'recall_stone', 'weave', 'effigy', 'mana_crystal',
]);

const WEAPONS_FEATURED: ReadonlySet<string> = new Set([
  'woodland_cleaver', 'seam_breaker', 'solstice_halberd', 'sand_chakram',
  'gale_greatbow', 'prism_crossbow', 'lunar_longbow', 'spore_well_staff',
  'tempest_arc_focus', 'prism_star_focus', 'thorn_lash', 'prism_lash',
  'ward_aegis_blade', 'ash_cinder_bow', 'world_breaker', 'sky_weaver_bow',
  'nova_conduit', 'sovereign_lash', 'halo_scepter', 'seeker_harp',
  'splitter_glaive', 'ember_flail', 'void_harpoon', 'eclipse_cleaver',
  'starfall_blade', 'comet_bow', 'thorn_fangs', 'ashen_katana',
  'spore_grimoire', 'hollow_scythe', 'veil_odachi', 'astral_codex',
  'prism_raillance', 'seam_reaper', 'eclipse_fangs', 'solstice_lance',
  'tempest_halberd', 'sentry_totem_rod', 'prism_refractor',
]);

const RELICS_STATIONS_FEATURED: ReadonlySet<string> = new Set([
  'blood_chalice', 'storm_capacitor', 'frost_lens', 'seam_heart',
  'vampire_fang', 'berserk_heart', 'duelists_sigil', 'soul_reliquary',
  'briar_bracer', 'house_ward_charm', 'ash_pyre_charm', 'warband_horn',
  'eclipse_mask',
  'workbench', 'furnace', 'anvil', 'runeloom', 'tinker_bench',
  'bench2', 'bench3', 'bench4', 'bench5',
  'emberforge', 'voidkiln', 'prism_crucible', 'eclipse_forge',
  'hollow_gate_kit', 'rift_gate_kit', 'relic_pedestal', 'seam_beacon',
  'trial_altar', 'town_pylon',
]);

const NEEDS_CACHE = new WeakMap<Recipe, readonly [string, number][]>();
const USED_IN_CACHE = new Map<string, readonly string[]>();

function titleWords(s: string): string {
  return s
    .split(/[\s_]+/)
    .filter((w) => w.length > 0)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

function ingredientNameOf(key: string): string {
  if (key.startsWith('#')) {
    const raw = key.slice(1);
    const tagged = tagName(raw);
    const label = titleWords(tagged || raw);
    const prefix = sourceOf(key).trim().split(/\s+/)[0] ?? '';
    return prefix ? `${prefix} ${label}` : label;
  }
  return ITEMS.get(key)?.name ?? key;
}

function recipeNeeds(recipe: Recipe): readonly [string, number][] {
  const cached = NEEDS_CACHE.get(recipe);
  if (cached) return cached;

  const totals = new Map<string, number>();
  if (recipe.in) {
    for (const [key, count] of recipe.in) {
      if (count > 0) totals.set(key, (totals.get(key) ?? 0) + count);
    }
  } else if (recipe.shape && recipe.key) {
    for (const row of recipe.shape) {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === ' ') continue;
        const key = recipe.key[ch];
        if (key) totals.set(key, (totals.get(key) ?? 0) + 1);
      }
    }
  }

  const out: [string, number][] = [...totals.entries()];
  NEEDS_CACHE.set(recipe, out);
  return out;
}

function isFeaturedRecipe(outKey: string, category: RecipeCategory): boolean {
  switch (category) {
    case 'hero_armor':
      return HERO_ARMOR_FEATURED.has(outKey);
    case 'wings_mobility':
      return WINGS_MOBILITY_FEATURED.has(outKey);
    case 'flasks_alchemy':
      return FLASKS_FEATURED.has(outKey);
    case 'weapons':
      return WEAPONS_FEATURED.has(outKey);
    case 'relics_stations':
      return RELICS_STATIONS_FEATURED.has(outKey) || outKey.endsWith('_echo');
  }
}

/** Map any crafting recipe to one of the 5 progression codex categories. */
export function recipeCategoryOf(recipe: Recipe): RecipeCategory {
  const out = recipe.out;
  const def = ITEMS.get(out);
  if (HERO_ARMOR_FEATURED.has(out) || def?.armor !== undefined) return 'hero_armor';
  if (WINGS_MOBILITY_FEATURED.has(out) || WINGS_MOBILITY_OTHER.has(out)) return 'wings_mobility';
  if (FLASKS_FEATURED.has(out) || FLASKS_OTHER.has(out)) return 'flasks_alchemy';
  if (WEAPONS_FEATURED.has(out) || (def?.weapon !== undefined && def.tool === undefined) || def?.ammoDmg !== undefined) {
    return 'weapons';
  }
  return 'relics_stations';
}

/** Extract summed ingredients with inventory counts and material sources for a recipe. */
export function recipeIngredientsOf(recipe: Recipe, inv: Inventory | null): RecipeIngredientView[] {
  const reqs = recipeNeeds(recipe);
  return reqs.map(([key, need]) => {
    const have = inv ? inv.count(key) : 0;
    return {
      key,
      name: ingredientNameOf(key),
      need,
      have,
      enough: have >= need,
      source: sourceOf(key),
    };
  });
}

/** Terraria-Guide-style material lookup: where to obtain `itemKey` and which recipe outputs use it. */
export function materialSourceOf(itemKey: string): MaterialSourceInfo {
  let outputs = USED_IN_CACHE.get(itemKey);
  if (!outputs) {
    const seen = new Set<string>();
    for (const r of RECIPES) {
      if (seen.has(r.out)) continue;
      for (const [want] of recipeNeeds(r)) {
        if (want === itemKey || matches(want, itemKey)) {
          seen.add(r.out);
          break;
        }
      }
    }
    outputs = [...seen];
    USED_IN_CACHE.set(itemKey, outputs);
  }

  return {
    key: itemKey,
    name: ingredientNameOf(itemKey),
    source: sourceOf(itemKey),
    usedInCount: outputs.length,
    usedInOutputs: [...outputs],
  };
}

function matchesSearch(entry: RecipeCodexEntry, query: string): boolean {
  if (entry.outName.toLowerCase().includes(query)) return true;
  if (entry.outKey.toLowerCase().includes(query)) return true;
  if (entry.stationName.toLowerCase().includes(query)) return true;
  if (entry.station.toLowerCase().includes(query)) return true;
  for (const ing of entry.ingredients) {
    if (ing.name.toLowerCase().includes(query) || ing.key.toLowerCase().includes(query)) return true;
  }
  return false;
}

/** Build the pure 5-category Recipe Codex view-model over all RECIPES. */
export function recipeCodexModel(
  inv: Inventory | null,
  filter?: RecipeCodexFilter,
): RecipeCodexModel {
  const totals = new Map<RecipeCategory, { total: number; craftable: number }>();
  for (const id of RECIPE_CATEGORIES) totals.set(id, { total: 0, craftable: 0 });

  let craftableCount = 0;
  const allEntries: RecipeCodexEntry[] = [];

  for (let i = 0; i < RECIPES.length; i++) {
    const r = RECIPES[i];
    const def = ITEMS.get(r.out);
    const category = recipeCategoryOf(r);
    const featured = isFeaturedRecipe(r.out, category);
    const ingredients = recipeIngredientsOf(r, inv);
    const canCraft = ingredients.length > 0 && ingredients.every((ing) => ing.enough);

    const bucket = totals.get(category)!;
    bucket.total++;
    if (canCraft) {
      bucket.craftable++;
      craftableCount++;
    }

    allEntries.push({
      recipeIndex: i,
      outKey: r.out,
      outName: def?.name ?? r.out,
      outCount: r.n,
      rarity: def?.rarity ?? 0,
      category,
      station: r.station,
      stationName: STATION_NAMES[r.station] ?? r.station,
      ingredients,
      canCraft,
      featured,
    });
  }

  const categoryFilter = filter?.category ?? 'all';
  const onlyCraftable = filter?.onlyCraftable ?? false;
  const query = (filter?.search ?? '').trim().toLowerCase();

  let entries = allEntries;
  if (categoryFilter !== 'all') {
    entries = entries.filter((e) => e.category === categoryFilter);
  }
  if (onlyCraftable) {
    entries = entries.filter((e) => e.canCraft);
  }
  if (query.length > 0) {
    entries = entries.filter((e) => matchesSearch(e, query));
  }

  entries.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (a.featured) return a.recipeIndex - b.recipeIndex;
    if (b.rarity !== a.rarity) return b.rarity - a.rarity;
    return a.recipeIndex - b.recipeIndex;
  });

  const categories: RecipeCategorySummary[] = RECIPE_CATEGORIES.map((id) => {
    const bucket = totals.get(id)!;
    return { id, total: bucket.total, craftable: bucket.craftable };
  });

  return {
    categories,
    entries,
    allCount: RECIPES.length,
    craftableCount,
  };
}

// ---- Pinned Craft Tracker (HUD / Recipe Codex shared pure store & model) ----

export interface PinnedCraftIngredient {
  readonly key: string;
  readonly name: string;
  readonly have: number;
  readonly need: number;
  readonly enough: boolean;
}

export interface PinnedCraftModel {
  readonly outKey: string;
  readonly outName: string;
  readonly outCount: number;
  readonly stationName: string;
  readonly ingredients: readonly PinnedCraftIngredient[];
  readonly metCount: number;
  readonly totalCount: number;
  readonly canCraft: boolean;
  readonly nextMissing: PinnedCraftIngredient | null;
}

let pinnedId: string | null = null;
let pinnedRev = 0;

function normalizeRecipeId(outKey: string | null | undefined): string | null {
  if (!outKey) return null;
  const trimmed = outKey.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Return the currently pinned recipe output key, or `null` when nothing is pinned. */
export function getPinnedRecipeId(): string | null {
  return pinnedId;
}

/** Set or clear the currently pinned recipe output key; increments revision only on real changes. */
export function setPinnedRecipeId(outKey: string | null): void {
  const next = normalizeRecipeId(outKey);
  if (next === pinnedId) return;
  pinnedId = next;
  pinnedRev++;
}

/** Toggle pinning for `outKey`: clears if already pinned, otherwise pins it, and returns the new pinned key. */
export function togglePinnedRecipeId(outKey: string): string | null {
  const next = normalizeRecipeId(outKey);
  if (!next || pinnedId === next) {
    setPinnedRecipeId(null);
  } else {
    setPinnedRecipeId(next);
  }
  return pinnedId;
}

/** Monotonic revision counter bumped whenever the pinned recipe changes. */
export function getPinnedRecipeRev(): number {
  return pinnedRev;
}

function countOwned(inv: Inventory | null | undefined, want: string): number {
  if (!inv) return 0;
  if (typeof inv.count === 'function') return inv.count(want);
  let total = 0;
  for (const s of inv.slots ?? []) {
    if (s && matches(want, s.k)) total += s.n;
  }
  return total;
}

function buildPinnedFromRecipe(
  recipe: Recipe,
  inv: Inventory | null | undefined,
): PinnedCraftModel {
  const reqs = recipeNeeds(recipe);
  const ingredients: PinnedCraftIngredient[] = [];
  let metCount = 0;
  let nextMissing: PinnedCraftIngredient | null = null;

  for (const [key, need] of reqs) {
    const have = countOwned(inv, key);
    const enough = have >= need;
    const ing: PinnedCraftIngredient = {
      key,
      name: ingredientNameOf(key),
      have,
      need,
      enough,
    };
    ingredients.push(ing);
    if (enough) {
      metCount++;
    } else if (nextMissing === null) {
      nextMissing = ing;
    }
  }

  const totalCount = ingredients.length;
  const canCraft = totalCount > 0 && metCount === totalCount;
  const def = ITEMS.get(recipe.out);

  return {
    outKey: recipe.out,
    outName: def?.name ?? recipe.out,
    outCount: recipe.n,
    stationName: STATION_NAMES[recipe.station] ?? recipe.station,
    ingredients,
    metCount,
    totalCount,
    canCraft,
    nextMissing: canCraft ? null : nextMissing,
  };
}

/** Build the pure live Pinned Craft Tracker model for `recipeId` against the current inventory. */
export function pinnedCraftModel(
  inv: Inventory | null | undefined,
  recipeId: string | null | undefined,
): PinnedCraftModel | null {
  const target = normalizeRecipeId(recipeId);
  if (!target) return null;

  let firstCandidate: PinnedCraftModel | null = null;
  for (const r of RECIPES) {
    if (r.out !== target) continue;
    const candidate = buildPinnedFromRecipe(r, inv);
    if (candidate.canCraft) return candidate;
    if (firstCandidate === null) firstCandidate = candidate;
  }

  return firstCandidate;
}
