// Milestone C14 QA Tests:
// 1. Craft Filter Model (`CRAFT_FILTER_KEYS`, `craftCategoryOf`, `craftFilterModel`):
//    all 7 filter modes (`all`, `ready`, `weapons`, `armor`, `mobility`, `consumables`, `materials`),
//    pinned recipe highlight (`isPinned`, `pinnedPresent`), search + filter + canMakeOnly composition,
//    exact deterministic default `'all'` ordering (`smoke.mjs golden` compatibility), and pixel-font safety.
// 2. Combat Readiness Model (`COMBAT_TOOL_KEYS`, `countCombatFlasks`, `combatReadyModel`, `hudModel`):
//    all 4 pips (`parry`, `flask`, `mount`, `echo`) across starter empty, active combat, cooldown,
//    and fully equipped ready states (`bestMountIn`, `bestEchoIn` with `cleft_moon_echo` T5, live flask count),
//    `hudModel` forwarding, and strict `SMALL`-font safety (zero `=`, zero emoji, zero `ś`, zero tofu).
// 3. Crafting Station & Pack Smart Filter Layout Audit (`320x240` & `480x270`):
//    `stationScreen` (Workbench narrow `side=1` & wide) and `packScreen` (wide Making tab & narrow Making tab
//    with `compareCard`), clicking through all 7 filter chips (`*.cf.all`..`*.cf.materials`), pinned recipe cell
//    highlight, strict zero overlaps, zero out-of-bounds, and zero tofu pixels.
// 4. Full-Load HUD Combat Readiness Strip Audit (`320x240`, `400x240`, `427x240`, `480x270`):
//    `combat-ready` (2x2 compact at `320x240`, 1x4 wide at `400x240`/`427x240`/`480x270`, ready/active & cooling)
//    alongside `Kāla-Nāsa` `P3 AWAKENED` + `BREAK` boss bar, World Event `W3/4`, Weather `RIFT SQUALL`,
//    Compass Pips, Pinned Craft, Active Buff Strip, Crew, Chat, Level `50`, Combat Callout, Victory Card,
//    Tracker, Feed, and Hotbar — strict zero overlaps, zero out-of-bounds, and zero tofu pixels.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { tx } from '../../src/core/text';
import { RECIPES, type Recipe, STATION_NAMES } from '../../src/data/recipes';
import type { WeatherKind } from '../../src/data/weather';
import { Inventory, type Slot, recipesFor } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { Live, Node, PointerEv, Tip, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { COMPASS_W, type CompassMark } from '../../src/ui/kit/parts/plates';
import { layout } from '../../src/ui/kit/scale';
import { Bench } from '../../src/ui/kit/screens/play/common';
import { BARE } from '../../src/ui/kit/screens/play/figure';
import {
  type BuffStripHud,
  type CombatCalloutHud,
  type CombatReadyHud,
  type HudBar,
  type HudView,
  type PinnedCraftHud,
  type VictoryCardHud,
  type WeatherHud,
  type WorldEventHud,
  hudParts,
  hudScreen,
} from '../../src/ui/kit/screens/play/hudview';
import type {
  CraftFilterChip,
  MakingSource,
  PanelState,
  PatternCell,
} from '../../src/ui/kit/screens/play/making';
import {
  type PackCompareCard,
  type PackLoadoutView,
  type PackView,
  type PackWords,
  packScreen,
} from '../../src/ui/kit/screens/play/packview';
import type { HandPort, Place, Stack } from '../../src/ui/kit/screens/play/port';
import {
  type StationView,
  type StationWords,
  stationScreen,
} from '../../src/ui/kit/screens/play/stationview';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import { type BuffStripModel, buffStripModel } from '../../src/ui/models/buffStrip';
import {
  COMBAT_TOOL_KEYS,
  type CombatReadyModel,
  combatReadyModel,
  countCombatFlasks,
} from '../../src/ui/models/combatReady';
import {
  CRAFT_FILTER_KEYS,
  type CraftFilterKey,
  type CraftItemCategory,
  craftCategoryOf,
  craftFilterModel,
} from '../../src/ui/models/craftFilter';
import { tacticalEncounterHudModel } from '../../src/ui/models/encounterGuide';
import { type GearCompareModel, gearCompareModel } from '../../src/ui/models/gearCompare';
import {
  COMBAT_TOOL_KEYS as HUD_COMBAT_TOOL_KEYS,
  combatCalloutModel,
  combatReadyModel as hudCombatReadyModel,
  countCombatFlasks as hudCountCombatFlasks,
  hudModel,
  weatherHudModel,
} from '../../src/ui/models/hud';
import { type PinnedCraftModel, pinnedCraftModel } from '../../src/ui/models/recipeCodex';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import { victoryCardModel } from '../../src/ui/models/victoryCard';
import { recipeTip } from '../../src/ui/play/stack';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const LIVE_HOVER: Live = { hover: true, down: false, focus: false, t: 1.5 };

const ALL_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [400, 240],
  [427, 240],
  [480, 270],
];

const PANEL_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [480, 270],
];

const ITEM_CATEGORIES: readonly CraftItemCategory[] = [
  'weapons',
  'armor',
  'mobility',
  'consumables',
  'materials',
] as const;

interface AbsNode {
  node: Node;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function lookupIcon(key: string): Icon | null {
  if (key.startsWith('mark:')) return TAB_MARKS[key.slice(5)] ?? null;
  return null;
}

function makeUi(w: number, h: number): Ui {
  const scrolls = new Map<string, number>();
  let focusedId: string | null = null;
  return {
    layout: layout(w, h, 1),
    w,
    h,
    t: 1.5,
    held: null,
    scroll: (id) => scrolls.get(id) ?? 0,
    setScroll: (id, v) => {
      scrolls.set(id, v);
    },
    field: () => undefined,
    focused: () => focusedId,
    focusOn(id) {
      focusedId = id;
    },
    refuse() {},
    cue() {},
    invalidate() {},
    wake() {},
  };
}

function pointerEv(x = 4, y = 4, button = 0): PointerEv {
  return { x, y, gx: x, gy: y, button, shift: false, ctrl: false, alt: false, double: false };
}

function activateNode(n: Node): void {
  const ev = pointerEv();
  if (n.on?.click) n.on.click(ev);
  else if (n.on?.down) n.on.down(ev);
}

function collectAbsNodes(node: Node, ox = 0, oy = 0, out: AbsNode[] = []): AbsNode[] {
  const x = ox + node.x;
  const y = oy + node.y;
  out.push({ node, id: node.id ?? '', x, y, w: node.w, h: node.h });
  for (const k of node.kids ?? []) collectAbsNodes(k, x, y, out);
  return out;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function paintTree(node: Node, surf: GridSurface, live: Live = LIVE_IDLE): void {
  surf.translate(node.x, node.y);
  node.paint?.(surf, live);
  if (node.kids?.length) {
    if (node.clip) surf.clip(0, 0, node.w, node.h);
    for (const k of node.kids) paintTree(k, surf, live);
    if (node.clip) surf.unclip();
  }
  surf.translate(-node.x, -node.y);
}

function countPaintedPixels(surf: GridSurface): number {
  let count = 0;
  for (let i = 0; i < surf.cells.length; i++) {
    if (surf.cells[i] !== WORLD) count++;
  }
  return count;
}

/**
 * Strict pixel-font safety check for model strings:
 * ASCII + Ā ā ī ū only, zero ś / … / · / emoji, zero tofu glyphs.
 */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in "${text}"`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in "${text}"`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in "${text}"`);
  if (face === SMALL) {
    assert.ok(!text.includes('='), `${label}: forbidden "=" in SMALL face string "${text}"`);
  }
  assert.ok(
    /^[\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in "${text}"`,
  );
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph or forbidden `ś` fails immediately.
 */
function makeAuditingSurface(w: number, h: number, tag: string, glyphErrors: string[]): GridSurface {
  const surf = new GridSurface(w, h);
  surf.strict = true;
  surf.setIcons(lookupIcon);
  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    const bad = tokens(str, f).filter((tk) => tk.g === f.tofu);
    if (bad.length > 0) {
      glyphErrors.push(
        `${tag}: tofu rendered in ${f.name} face [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('ś')) {
      glyphErrors.push(`${tag}: forbidden "ś" rendered in ${f.name} face for ${JSON.stringify(str)}`);
    }
    return origText(str, x, y, c, shadow, face);
  };
  return surf;
}

function assertTipNoTofu(tip: Tip | null, label: string, violations: string[]): void {
  if (!tip) return;
  for (const line of tip.lines) {
    if (!line.text) continue;
    const bad = tokens(line.text, TEXT).filter((tk) => tk.g === TEXT.tofu);
    if (bad.length > 0) {
      violations.push(
        `${label}: tooltip tofu [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(line.text)}`,
      );
    }
    if (line.text.includes('ś')) {
      violations.push(`${label}: forbidden "ś" in tooltip ${JSON.stringify(line.text)}`);
    }
  }
}

function makeStubHand(inv: Inventory): HandPort {
  return {
    held: null,
    onRefuse: null,
    get(p: Place): Stack | null {
      if (p.store === 'pack') {
        const s = inv.slots[9 + p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      if (p.store === 'bar') {
        const s = inv.slots[p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      if (p.store === 'wear') {
        const s = inv.armor[p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      if (p.store === 'trinket') {
        const s = inv.acc[p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      if (p.store === 'grid') {
        const s = inv.craft[p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      return null;
    },
    takes: () => true,
    left() {},
    right() {},
    pass() {},
    drop() {},
    swapWithBar() {},
    dropFrom() {},
    dropHeld() {},
    icon: (s) => s.key,
    tip: (s) => ({ lines: [{ text: s.key, c: 'salt' }], delay: 0.2 }),
  };
}

// ============================================================================
// 1. Craft Filter Model (all 7 filter modes, pinned highlight & smoke.mjs compat)
// ============================================================================

test('craftFilterModel covers all 7 filter modes, pinned recipe highlight, search/filter composition, and preserves smoke.mjs default ordering', () => {
  assert.deepEqual(
    [...CRAFT_FILTER_KEYS],
    ['all', 'ready', 'weapons', 'armor', 'mobility', 'consumables', 'materials'],
    'CRAFT_FILTER_KEYS defines exact 7 modes in order',
  );

  // Build an inventory that can craft several hand + workbench recipes across categories
  const inv = new Inventory();
  inv.add({ k: 'oak_log', n: 8 });
  inv.add({ k: 'oak_planks', n: 16 });
  inv.add({ k: 'stick', n: 12 });
  inv.add({ k: 'coal', n: 8 });
  inv.add({ k: 'fiber', n: 12 });
  inv.add({ k: 'feather', n: 10 });
  inv.add({ k: 'hide', n: 10 });
  inv.add({ k: 'berries', n: 6 });
  inv.add({ k: 'mushroom_red', n: 6 });
  inv.add({ k: 'mushroom_brown', n: 6 });
  inv.add({ k: 'cobble', n: 16 });
  inv.add({ k: 'iron_bar', n: 10 });
  inv.add({ k: 'mana_crystal', n: 6 });

  // 1a. Hand recipes (`recipesFor('hand', 2)`): exact deterministic ordering under default `'all'` (smoke.mjs golden compat!)
  const handRecipes = recipesFor('hand', 2);
  assert.ok(handRecipes.length > 0, 'recipesFor(hand, 2) is non-empty');

  const handDefault = craftFilterModel({ recipes: handRecipes, inv, pinnedRecipeId: 'workbench' });
  const handExplicitAll = craftFilterModel({
    recipes: handRecipes,
    inv,
    filter: 'all',
    pinnedRecipeId: 'workbench',
  });

  assert.equal(handDefault.activeFilter, 'all');
  assert.equal(handExplicitAll.activeFilter, 'all');
  assert.equal(handDefault.entries.length, handRecipes.length, 'default all preserves exact recipe count');
  assert.deepEqual(
    handDefault.entries.map((e) => e.recipe),
    handRecipes,
    'default filter preserves 1-to-1 exact recipe order of recipesFor(hand, 2)',
  );
  assert.deepEqual(
    handExplicitAll.entries.map((e) => e.recipeIndex),
    handRecipes.map((r) => RECIPES.indexOf(r)),
    'recipeIndex matches global RECIPES index 1-to-1',
  );

  // Specifically confirm smoke.mjs golden starter outputs stay in exact relative order
  const handOutKeys = handDefault.entries.map((e) => e.outKey);
  const idxPlanks = handOutKeys.indexOf('oak_planks');
  const idxStick = handOutKeys.indexOf('stick');
  const idxBench = handOutKeys.indexOf('workbench');
  const idxTorch = handOutKeys.indexOf('torch');
  assert.ok(idxPlanks >= 0, 'oak_planks present in hand recipes');
  assert.ok(idxStick > idxPlanks, 'stick follows oak_planks in hand recipes');
  assert.ok(idxBench > idxStick, 'workbench follows stick in hand recipes');
  assert.ok(idxTorch > idxBench, 'torch follows workbench in hand recipes');

  // Verify pinned recipe highlight on `workbench`
  assert.equal(handDefault.pinnedRecipeId, 'workbench');
  assert.equal(handDefault.pinnedPresent, true);
  assert.equal(handDefault.entries[idxBench].isPinned, true, 'workbench entry has isPinned === true');
  assert.equal(
    handDefault.entries.filter((e) => e.isPinned).length,
    1,
    'only pinned recipe has isPinned === true',
  );

  // 1b. Workbench recipes (`recipesFor('workbench', 3)`) & full `RECIPES`: verify all 7 modes & count invariants
  const workbenchRecipes = recipesFor('workbench', 3);
  const datasets: readonly [string, readonly Recipe[], string][] = [
    ['hand', handRecipes, 'workbench'],
    ['workbench', workbenchRecipes, 'leaf_glider'],
    ['all-RECIPES', RECIPES, 'starfall_blade'],
  ];

  for (const [label, list, pinId] of datasets) {
    const allM = craftFilterModel({ recipes: list, inv, filter: 'all', pinnedRecipeId: pinId });
    assert.equal(allM.counts.all, list.length, `${label}: counts.all === recipes.length`);
    assert.equal(allM.entries.length, list.length, `${label}: all returns every recipe`);
    assert.deepEqual(
      allM.entries.map((e) => e.recipe),
      list,
      `${label}: all preserves exact deterministic ordering`,
    );
    assert.equal(allM.pinnedRecipeId, pinId);
    assert.equal(allM.pinnedPresent, true, `${label}: pinned recipe "${pinId}" is present under all`);
    assert.ok(
      allM.entries.some((e) => e.outKey === pinId && e.isPinned),
      `${label}: entry "${pinId}" flagged isPinned === true`,
    );

    const catSum = ITEM_CATEGORIES.reduce((sum, cat) => sum + allM.counts[cat], 0);
    assert.equal(catSum, allM.counts.all, `${label}: 5 category counts sum exactly to counts.all`);

    // `'ready'` filter
    const readyM = craftFilterModel({ recipes: list, inv, filter: 'ready', pinnedRecipeId: pinId });
    assert.equal(readyM.activeFilter, 'ready');
    assert.equal(readyM.counts.ready, readyM.readyCount);
    assert.equal(readyM.entries.length, readyM.readyCount);
    assert.equal(readyM.readyCount, allM.readyCount);
    assert.ok(readyM.entries.length > 0, `${label}: seeded inventory makes >= 1 recipe ready`);
    assert.ok(
      readyM.entries.every((e) => e.makeable),
      `${label}: ready filter returns ONLY craftable recipes`,
    );

    // Every item category filter (`weapons`, `armor`, `mobility`, `consumables`, `materials`)
    for (const cat of ITEM_CATEGORIES) {
      const catM = craftFilterModel({ recipes: list, inv, filter: cat, pinnedRecipeId: pinId });
      assert.equal(catM.activeFilter, cat);
      assert.equal(catM.entries.length, allM.counts[cat], `${label}/${cat}: entry count matches counts.${cat}`);
      assert.ok(
        catM.entries.every((e) => e.category === cat && craftCategoryOf(e.recipe) === cat),
        `${label}/${cat}: every returned recipe belongs strictly to category "${cat}"`,
      );
    }
  }

  // Verify every 5 categories are populated across full `RECIPES`
  const fullAll = craftFilterModel({ recipes: RECIPES, inv, filter: 'all', pinnedRecipeId: 'starfall_blade' });
  for (const cat of ITEM_CATEGORIES) {
    assert.ok(fullAll.counts[cat] > 0, `RECIPES contains > 0 entries in category "${cat}"`);
  }

  // Spot-check representative item classifications across all 5 categories
  const expectCat = (outKey: string, expected: CraftItemCategory): void => {
    const rec = RECIPES.find((r) => r.out === outKey);
    assert.ok(rec, `RECIPES contains "${outKey}"`);
    assert.equal(craftCategoryOf(rec), expected, `${outKey} classifies as "${expected}"`);
  };
  expectCat('starfall_blade', 'weapons');
  expectCat('hide_1', 'armor');
  expectCat('leaf_glider', 'mobility');
  expectCat('solar_cairn_wings', 'mobility');
  expectCat('salve', 'consumables');
  expectCat('flask_crit', 'consumables');
  expectCat('oak_planks', 'materials');
  expectCat('workbench', 'materials');

  // 1c. `laidRecipe` marks an otherwise unaffordable recipe as makeable
  const starfallRec = RECIPES.find((r) => r.out === 'starfall_blade')!;
  const emptyInv = new Inventory();
  const laidM = craftFilterModel({
    recipes: [starfallRec],
    inv: emptyInv,
    laidRecipe: starfallRec,
    filter: 'ready',
    pinnedRecipeId: 'starfall_blade',
  });
  assert.equal(laidM.entries.length, 1);
  assert.equal(laidM.entries[0].makeable, true);
  assert.equal(laidM.entries[0].isPinned, true);
  assert.equal(laidM.pinnedPresent, true);

  // 1d. Search + category filter + canMakeOnly composition & pinnedPresent === false when filtered out
  const searchMob = craftFilterModel({
    recipes: RECIPES,
    inv,
    search: 'wing',
    filter: 'mobility',
    pinnedRecipeId: 'starfall_blade',
  });
  assert.ok(searchMob.entries.length > 0, 'search "wing" + mobility returns wing recipes');
  assert.ok(
    searchMob.entries.every((e) => e.category === 'mobility' && e.outName.toLowerCase().includes('wing')),
    'search + filter returns intersection only',
  );
  assert.equal(searchMob.pinnedPresent, false, 'starfall_blade not present under mobility+wing filter');

  const searchReadyMat = craftFilterModel({
    recipes: workbenchRecipes,
    inv,
    search: 'planks',
    filter: 'materials',
    canMakeOnly: true,
    pinnedRecipeId: 'oak_planks',
  });
  assert.ok(searchReadyMat.entries.length >= 1, 'oak_planks matches search+materials+canMakeOnly');
  assert.ok(searchReadyMat.entries.every((e) => e.makeable && e.category === 'materials'));
  assert.equal(searchReadyMat.pinnedPresent, true);

  // 1e. Pixel-font safety on filter chip labels/names & every recipe output name
  for (const key of CRAFT_FILTER_KEYS) {
    const shortLbl = tx(`ui.core:cf_s.${key}`);
    const fullLbl = tx(`ui.core:cf_n.${key}`);
    assert.ok(shortLbl.length > 0, `ui.core:cf_s.${key} is populated`);
    assert.ok(fullLbl.length > 0, `ui.core:cf_n.${key} is populated`);
    assertModelPixelFontSafe(shortLbl, `ui.core:cf_s.${key}`, SMALL);
    assertModelPixelFontSafe(fullLbl, `ui.core:cf_n.${key}`, TEXT);
  }
  for (const entry of fullAll.entries) {
    assertModelPixelFontSafe(entry.outName, `recipe(${entry.outKey}).outName`, TEXT);
  }
});

// ============================================================================
// 2. Combat Readiness Model (`combatReadyModel`, `countCombatFlasks`, `hudModel`)
// ============================================================================

function assertCombatReadyPixelSafe(m: CombatReadyModel, tag: string): void {
  assert.equal(m.pips.length, 4, `${tag}: always emits 4 pips`);
  assert.deepEqual(
    m.pips.map((p) => p.key),
    [...COMBAT_TOOL_KEYS],
    `${tag}: fixed pip order parry, flask, mount, echo`,
  );
  for (const pip of m.pips) {
    assert.ok(pip.tag.length > 0, `${tag}/${pip.key}: non-empty tag`);
    assert.ok(pip.badge.length > 0, `${tag}/${pip.key}: non-empty badge`);
    assert.ok(pip.label.length > 0, `${tag}/${pip.key}: non-empty label`);
    assert.ok(pip.frac >= 0 && pip.frac <= 1, `${tag}/${pip.key}: frac clamped 0..1`);
    assertModelPixelFontSafe(pip.tag, `${tag}/${pip.key}.tag`, SMALL);
    assertModelPixelFontSafe(pip.badge, `${tag}/${pip.key}.badge`, SMALL);
    if (pip.keyHint) assertModelPixelFontSafe(pip.keyHint, `${tag}/${pip.key}.keyHint`, SMALL);
    assertModelPixelFontSafe(pip.label, `${tag}/${pip.key}.label`, TEXT);
  }
}

test('combatReadyModel, countCombatFlasks, and hudModel cover starter, active, cooldown & equipped T5 states with strict SMALL-font safety', () => {
  // Verify re-exports from src/ui/models/hud.ts
  assert.deepEqual([...COMBAT_TOOL_KEYS], ['parry', 'flask', 'mount', 'echo']);
  assert.equal(HUD_COMBAT_TOOL_KEYS, COMBAT_TOOL_KEYS, 'hud.ts re-exports COMBAT_TOOL_KEYS');
  assert.equal(hudCombatReadyModel, combatReadyModel, 'hud.ts re-exports combatReadyModel');
  assert.equal(hudCountCombatFlasks, countCombatFlasks, 'hud.ts re-exports countCombatFlasks');

  // 2a. `countCombatFlasks` counts flasks, potions, salves, and non-food heals while excluding food & blocks
  assert.equal(countCombatFlasks(null), 0);
  assert.equal(countCombatFlasks(undefined), 0);
  const flaskInv = new Inventory();
  assert.equal(countCombatFlasks(flaskInv), 0);
  flaskInv.add({ k: 'oak_log', n: 10 });
  flaskInv.add({ k: 'berries', n: 8 }); // food -> excluded
  flaskInv.add({ k: 'stew', n: 3 }); // food -> excluded
  assert.equal(countCombatFlasks(flaskInv), 0, 'blocks and food do not count as combat flasks');
  flaskInv.add({ k: 'flask_crit', n: 3 });
  flaskInv.add({ k: 'flask_aegis', n: 2 });
  flaskInv.add({ k: 'salve', n: 4 });
  assert.equal(countCombatFlasks(flaskInv), 9, 'counts combat flasks + salves accurately');

  // 2b. Starter empty state (null / empty input)
  const starter = combatReadyModel(null);
  assertCombatReadyPixelSafe(starter, 'starter-null');
  assert.equal(starter.pips[0].state, 'ready');
  assert.equal(starter.pips[0].badge, 'V');
  assert.equal(starter.pips[0].keyHint, 'V');
  assert.equal(starter.pips[1].keyHint, 'H', 'the flask is the salve key');
  assert.equal(starter.pips[2].keyHint, 'Z', 'the mount key');
  assert.equal(starter.pips[0].frac, 1);

  assert.equal(starter.pips[1].state, 'empty');
  assert.equal(starter.pips[1].badge, '0');
  assert.equal(starter.pips[1].frac, 0);

  assert.equal(starter.pips[2].state, 'none');
  assert.equal(starter.pips[2].badge, '-');
  assert.equal(starter.pips[2].frac, 0);

  assert.equal(starter.pips[3].state, 'none');
  assert.equal(starter.pips[3].badge, '-');
  assert.equal(starter.pips[3].frac, 0);

  assert.equal(starter.anyEquipped, true, 'parry is always available');
  assert.equal(starter.readyCount, 1);

  // 2c. Active combat state (parry active, flask cooling, mount active ON, echo active HIT)
  const active = combatReadyModel({
    parryT: 0.28,
    parryCd: 0,
    parryMaxCd: 1.2,
    flaskCharges: 6,
    flaskCd: 3.4,
    flaskMaxCd: 9,
    mountKey: 'astral_hoverboard',
    mounted: true,
    echoKey: 'cleft_moon_echo',
    echoActive: true,
  });
  assertCombatReadyPixelSafe(active, 'active-combat');
  assert.equal(active.pips[0].state, 'active');
  assert.equal(active.pips[0].badge, 'ACT');
  assert.equal(active.pips[0].accent, 'ember.hi');
  assert.ok(active.pips[0].frac > 0.7 && active.pips[0].frac <= 1);

  assert.equal(active.pips[1].state, 'cooling');
  assert.equal(active.pips[1].badge, '4s');
  assert.equal(active.pips[1].accent, 'blood.lt');
  assert.ok(active.pips[1].frac > 0.5 && active.pips[1].frac < 0.7);

  assert.equal(active.pips[2].state, 'active');
  assert.equal(active.pips[2].badge, 'ON');
  assert.equal(active.pips[2].accent, 'ember.lt');
  assert.equal(active.pips[2].frac, 1);

  assert.equal(active.pips[3].state, 'active');
  assert.equal(active.pips[3].badge, 'HIT');
  assert.equal(active.pips[3].accent, 'violet.lt');
  assert.equal(active.pips[3].frac, 1);

  assert.equal(active.anyEquipped, true);
  assert.equal(active.readyCount, 3, 'parry/mount/echo active, flask cooling -> readyCount 3');

  // 2d. Cooldown & fully equipped ready state using real Inventory (`bestMountIn`, `bestEchoIn` with `cleft_moon_echo` T5)
  const equippedInv = new Inventory();
  equippedInv.add({ k: 'flask_resonance', n: 4 });
  equippedInv.add({ k: 'flask_crit', n: 3 });
  equippedInv.add({ k: 'ash_hound_whistle', n: 1 });
  equippedInv.add({ k: 'astral_hoverboard', n: 1 }); // tier 3 mount
  equippedInv.acc[0] = { k: 'wisp_lantern_echo', n: 1 }; // tier 1 echo
  equippedInv.acc[1] = { k: 'cleft_moon_echo', n: 1 }; // tier 5 echo -> bestEchoIn picks T5!

  const equippedReady = combatReadyModel({
    parryCd: 0.75,
    parryMaxCd: 1.2,
    inv: equippedInv,
  });
  assertCombatReadyPixelSafe(equippedReady, 'equipped-ready');
  assert.equal(equippedReady.pips[0].state, 'cooling');
  assert.equal(equippedReady.pips[0].badge, '1s');
  assert.ok(equippedReady.pips[0].frac > 0.3 && equippedReady.pips[0].frac < 0.45);

  assert.equal(equippedReady.pips[1].state, 'ready');
  assert.equal(equippedReady.pips[1].badge, '7', 'live countCombatFlasks(inv) = 4 + 3 = 7');
  assert.equal(equippedReady.pips[1].frac, 1);

  assert.equal(equippedReady.pips[2].state, 'ready');
  assert.equal(equippedReady.pips[2].badge, 'Z');
  assert.equal(equippedReady.pips[2].frac, 1);

  assert.equal(equippedReady.pips[3].state, 'ready');
  assert.equal(equippedReady.pips[3].badge, 'T5', 'bestEchoIn selects cleft_moon_echo Tier 5');
  assert.equal(equippedReady.pips[3].frac, 1);
  assert.equal(equippedReady.readyCount, 3);

  // Echo cooling & 99+ flask cap checks
  const echoCooling = combatReadyModel({
    flaskCharges: 140,
    echoCd: 1.5,
    echoInterval: 2.6,
    inv: equippedInv,
  });
  assertCombatReadyPixelSafe(echoCooling, 'echo-cooling');
  assert.equal(echoCooling.pips[1].badge, '99+', 'flask charges > 99 cap at 99+');
  assert.equal(echoCooling.pips[3].state, 'cooling');
  assert.equal(echoCooling.pips[3].badge, '2s');
  assert.equal(echoCooling.pips[3].accent, 'violet.dk');
  assert.ok(echoCooling.pips[3].frac > 0.4 && echoCooling.pips[3].frac < 0.45);

  // 2e. `hudModel(...)` computes and forwards `m.combatReady` from `inv` and `combatReady` input
  const rpg = new RpgMirror();
  const baseHudInput = {
    rpg,
    buffs: new Map<string, number>(),
    elders: [],
    x: 0,
    z: 0,
    now: 120,
    listen: {
      now: 120,
      mobs: [],
      world: { getBlock: () => 0 },
      x: 0,
      y: 0,
      z: 0,
      sneaking: false,
      held: null,
      stats: { sk: '' },
    } as never,
    dim: 2,
    boss: null,
  };

  const hmFromInv = hudModel({ ...baseHudInput, inv: equippedInv });
  assertCombatReadyPixelSafe(hmFromInv.combatReady, 'hudModel(inv-only)');
  assert.equal(hmFromInv.combatReady.pips[0].state, 'ready');
  assert.equal(hmFromInv.combatReady.pips[1].badge, '7');
  assert.equal(hmFromInv.combatReady.pips[2].state, 'ready');
  assert.equal(hmFromInv.combatReady.pips[3].badge, 'T5');
  assert.equal(hmFromInv.combatReady.readyCount, 4);

  const hmExplicit = hudModel({
    ...baseHudInput,
    inv: equippedInv,
    combatReady: {
      parryT: 0.22,
      flaskCd: 2.2,
      flaskMaxCd: 9,
      mounted: true,
      echoActive: true,
    },
  });
  assertCombatReadyPixelSafe(hmExplicit.combatReady, 'hudModel(explicit+inv)');
  assert.equal(hmExplicit.combatReady.pips[0].state, 'active');
  assert.equal(hmExplicit.combatReady.pips[0].badge, 'ACT');
  assert.equal(hmExplicit.combatReady.pips[1].state, 'cooling');
  assert.equal(hmExplicit.combatReady.pips[1].badge, '3s');
  assert.equal(hmExplicit.combatReady.pips[2].state, 'active');
  assert.equal(hmExplicit.combatReady.pips[2].badge, 'ON');
  assert.equal(hmExplicit.combatReady.pips[3].state, 'active');
  assert.equal(hmExplicit.combatReady.pips[3].badge, 'HIT');
});

// ============================================================================
// 3. Crafting Station & Pack Smart Filter Layout Audit (320x240 & 480x270)
// ============================================================================

const STATION_WORDS: StationWords = {
  pack: 'Pack',
  sortPack: 'Sort pack',
  patterns: 'Patterns',
  patternsTitle: 'Workbench: patterns',
};

const PACK_WORDS: PackWords = {
  pack: 'Pack',
  sort: 'Sort',
  body: 'Body',
  states: 'States',
  making: 'Making',
  skills: 'Skills',
  guide: 'Guide',
  known: 'Known',
  lees: 'Lees carried',
  trash: 'Trash',
  trashDoes: 'A thing put here is thrown away',
  trashKept: 'Gone when the next thing is put here',
};

function makeSmartMakingSource(opts: {
  station: string;
  gridW: number;
  inv: Inventory;
  stats: PlayerStats;
  flags: Set<string>;
  pinnedRecipeId: string;
  withTabs: boolean;
}): { src: MakingSource; st: PanelState } {
  const st: PanelState = { search: '', canMake: false, tab: 0, filter: 'all' };
  const baseList = recipesFor(opts.station, opts.gridW);
  if (opts.station !== 'hand') {
    baseList.sort((a, b) => (a.station === 'hand' ? 1 : 0) - (b.station === 'hand' ? 1 : 0));
  }
  const emptyGrid: Slot[] = [];

  const src: MakingSource = {
    words: {
      search: tx('win:search') || 'Search',
      canMake: tx('win:can_make') || 'Can make',
      layOut: tx('ui.core:lay_out') || 'Lay out',
      make: tx('ui.core:make') || 'Make',
      noneMatch: tx('win:none_match') || 'No matching pattern.',
      of: (n, total) => tx('ui.core:of', { n, of: total }) || `${n} of ${total}`,
    },
    tabs: opts.withTabs
      ? [
          { id: 'tab:hand', icon: 'mark:hand', name: STATION_NAMES.hand },
          { id: 'tab:workbench', icon: 'workbench', name: STATION_NAMES.workbench },
          { id: 'tab:anvil', icon: 'anvil', name: STATION_NAMES.anvil, off: true, why: 'Not read here' },
        ]
      : [],
    chosen: () => (opts.station === 'workbench' ? 1 : 0),
    choose: () => true,
    title: () => (opts.station === 'hand' ? 'By hand' : 'Patterns'),
    filters: (panelSt): readonly CraftFilterChip[] => {
      const countsM = craftFilterModel({
        recipes: baseList,
        inv: opts.inv,
        grid: emptyGrid,
        search: panelSt.search,
        filter: 'all',
        canMakeOnly: false,
        pinnedRecipeId: opts.pinnedRecipeId,
      });
      const activeKey: CraftFilterKey = panelSt.filter ?? 'all';
      return CRAFT_FILTER_KEYS.map((key) => ({
        key,
        label: tx(`ui.core:cf_s.${key}`),
        count: countsM.counts[key],
        active: activeKey === key,
        tip: `${tx(`ui.core:cf_n.${key}`)} (${countsM.counts[key]})`,
      }));
    },
    onFilter: (panelSt, key) => {
      panelSt.filter = key;
    },
    cells: (panelSt): PatternCell[] => {
      const filtered = craftFilterModel({
        recipes: baseList,
        inv: opts.inv,
        grid: emptyGrid,
        search: panelSt.search,
        filter: panelSt.filter ?? 'all',
        canMakeOnly: panelSt.canMake,
        pinnedRecipeId: opts.pinnedRecipeId,
      });
      return filtered.entries.map((entry): PatternCell => ({
        id: `pattern:${entry.recipeIndex}`,
        icon: entry.outKey,
        n: entry.recipe.n,
        makeable: entry.makeable,
        laid: false,
        pinned: entry.isPinned || undefined,
        tip: () => recipeTip(entry.recipe, opts.inv, opts.stats, opts.flags, true),
        press: () => true,
      }));
    },
  };
  return { src, st };
}

function makeSampleLoadout(): PackLoadoutView {
  const tip = (text: string): Tip => ({ lines: [{ text, c: 'salt' }], delay: 0.2 });
  return {
    set: { tag: 'Set', value: 'Solar Crucible', accent: 'ember', tone: 'ember.dk', tip: tip('Solar Crucible 3/3') },
    wing: { tag: 'Wing', value: 'T6 5.5s', accent: 'ember', tone: 'ember.dk', tip: tip('Solar Cairn Wings') },
    echo: { tag: 'Echo', value: 'Moon', accent: 'rose.dk', tone: 'rose.dk', tip: tip('Sundered-Moon Echo') },
    weapon: { tag: 'Art', value: 'Comet Cleave', accent: 'cyan.dk', tone: 'cyan.dk', tip: tip('Starfall Comet-Blade') },
  };
}

function toCompareCard(cmp: GearCompareModel): PackCompareCard {
  return {
    name: cmp.candidateName,
    verdict: cmp.verdictLabel,
    verdictTone: cmp.verdictTone,
    chips: cmp.deltas.map((d) => ({ label: d.label, formatted: d.formatted, sign: d.sign })),
  };
}

/** Audit a slab's direct kids for integer bounds, containment inside parent slab, and ZERO pairwise overlaps. */
function auditSlabKids(
  slabNode: Node,
  tag: string,
  violations: string[],
  ignoreOverlap?: (a: Node, b: Node) => boolean,
): void {
  const kids = slabNode.kids ?? [];
  for (let i = 0; i < kids.length; i++) {
    const a = kids[i];
    if (a.w <= 0 || a.h <= 0) continue;
    const aLabel = a.id || `kid[${i}]`;
    if (!Number.isInteger(a.x) || !Number.isInteger(a.y) || !Number.isInteger(a.w) || !Number.isInteger(a.h)) {
      violations.push(`${tag}/${aLabel}: non-integer bounds (${a.x},${a.y},${a.w}x${a.h})`);
    }
    if (a.x < 0 || a.y < 0 || a.x + a.w > slabNode.w || a.y + a.h > slabNode.h) {
      violations.push(
        `${tag}/${aLabel}: out of slab [0..${slabNode.w}]x[0..${slabNode.h}] -> (${a.x},${a.y},${a.w}x${a.h})`,
      );
    }
    for (let j = i + 1; j < kids.length; j++) {
      const b = kids[j];
      if (b.w <= 0 || b.h <= 0) continue;
      if (ignoreOverlap?.(a, b)) continue;
      if (rectsOverlap(a, b)) {
        const bLabel = b.id || `kid[${j}]`;
        violations.push(
          `${tag}: sibling overlap ${aLabel} (${a.x},${a.y},${a.w}x${a.h}) vs ${bLabel} (${b.x},${b.y},${b.w}x${b.h})`,
        );
      }
    }
  }
}

test('stationScreen (Workbench narrow & wide) and packScreen (Making + compareCard) pass smart filter click-through, pinned cell, bounds, overlap & zero-tofu audits at 320x240 and 480x270', () => {
  const inv = new Inventory();
  inv.slots[0] = { k: 'iron_sword', n: 1, t: 0 };
  inv.slots[9] = { k: 'starfall_blade', n: 1, t: 3 };
  inv.add({ k: 'oak_log', n: 8 });
  inv.add({ k: 'oak_planks', n: 16 });
  inv.add({ k: 'stick', n: 10 });
  inv.add({ k: 'coal', n: 8 });
  inv.add({ k: 'fiber', n: 12 });
  inv.add({ k: 'feather', n: 8 });
  inv.add({ k: 'hide', n: 10 });
  inv.add({ k: 'berries', n: 6 });
  inv.add({ k: 'mushroom_red', n: 6 });
  inv.add({ k: 'cobble', n: 16 });
  inv.add({ k: 'iron_bar', n: 8 });
  inv.sel = 0;

  const stats = new PlayerStats();
  stats.recompute(inv);
  const flags = new Set<string>();
  const violations: string[] = [];

  // ---- 3a. Workbench `stationScreen` (320x240 narrow side=1 & 480x270 wide) ----
  const stationMaking = makeSmartMakingSource({
    station: 'workbench',
    gridW: 3,
    inv,
    stats,
    flags,
    pinnedRecipeId: 'leaf_glider',
    withTabs: true,
  });

  const buildStation = (ui: Ui, side: number): Node => {
    const bench = new Bench(makeStubHand(inv), ui);
    const v: StationView = {
      b: bench,
      id: 'workbench',
      title: 'Workbench',
      icon: 'workbench',
      ramp: 'timber',
      arrow: 'ember',
      words: STATION_WORDS,
      grid: {
        store: 'grid',
        ghost: Array(9).fill(null),
        result: null,
        matched: false,
        resultTip: () => null,
        take: () => false,
      },
      why: null,
      joining: null,
      making: stationMaking,
      side,
      onSide() {},
      sortPack() {},
      outside() {},
    };
    return stationScreen(v, ui);
  };

  for (const [w, h] of PANEL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const panelId = 'workbench.recipes';
    stationMaking.st.filter = 'all';

    // Click through all 7 filter chips (`workbench.recipes.cf.all` .. `workbench.recipes.cf.materials`)
    for (const key of CRAFT_FILTER_KEYS) {
      const initial = buildStation(ui, 1);
      const chipId = `${panelId}.cf.${key}`;
      const chipNode = collectAbsNodes(initial).find((n) => n.id === chipId);
      assert.ok(chipNode, `station/${w}x${h}: filter chip ${chipId} must exist`);
      activateNode(chipNode.node);
      assert.equal(stationMaking.st.filter, key, `station/${w}x${h}: clicking ${chipId} selects "${key}"`);

      const screen = buildStation(ui, 1);
      const tag = `station/${w}x${h}/cf.${key}`;
      assert.equal(screen.w, w);
      assert.equal(screen.h, h);

      const allNodes = collectAbsNodes(screen);
      // Verify all 7 filter chips are mounted & inside viewport
      for (const fk of CRAFT_FILTER_KEYS) {
        const cn = allNodes.find((n) => n.id === `${panelId}.cf.${fk}`);
        assert.ok(cn, `${tag}: chip ${panelId}.cf.${fk} mounted`);
        if (cn.x < 0 || cn.y < 0 || cn.x + cn.w > w || cn.y + cn.h > h) {
          violations.push(`${tag}: chip ${cn.id} out of viewport ${w}x${h} -> (${cn.x},${cn.y},${cn.w}x${cn.h})`);
        }
        if (cn.node.tip) assertTipNoTofu(cn.node.tip(LIVE_HOVER), `${tag}/${cn.id}`, violations);
      }

      // Verify pinned recipe (`leaf_glider`) cell is present in `all`, `ready`, and `mobility`
      if (key === 'all' || key === 'ready' || key === 'mobility') {
        const gliderIdx = RECIPES.findIndex((r) => r.out === 'leaf_glider');
        const pinnedCell = allNodes.find((n) => n.id === `pattern:${gliderIdx}`);
        assert.ok(pinnedCell, `${tag}: pinned recipe leaf_glider cell (pattern:${gliderIdx}) present`);
      }

      // Audit slab kids bounds & zero overlaps
      const winLayer = screen.kids?.[1];
      assert.ok(winLayer?.kids?.length, `${tag}: window layer populated`);
      for (const topChild of winLayer.kids) {
        // tabbedSlab wraps its slab inside a container with tabs + slab; find the slab body node containing filter chips
        const containerWithChips = collectAbsNodes(topChild).find((n) =>
          (n.node.kids ?? []).some((k) => k.id === `${panelId}.cf.all`),
        );
        if (containerWithChips) {
          auditSlabKids(containerWithChips.node, tag, violations);
        }
      }

      // Paint onto auditing surface (zero tofu across TEXT & SMALL)
      const surf = makeAuditingSurface(w, h, tag, violations);
      paintTree(screen, surf);
      assert.ok(countPaintedPixels(surf) > 0, `${tag}: paints non-zero pixels`);
    }
  }

  // ---- 3b. `packScreen` Making tab with `compareCard` (`480x270` wide tab=2 & `320x240` narrow narrowTab=3) ----
  const packMaking = makeSmartMakingSource({
    station: 'hand',
    gridW: 2,
    inv,
    stats,
    flags,
    pinnedRecipeId: 'workbench',
    withTabs: false,
  });
  const cmpUp = gearCompareModel({ k: 'starfall_blade', n: 1, t: 3 }, inv, { light: true })!;
  const compareCard = toCompareCard(cmpUp);

  const buildPack = (ui: Ui): Node => {
    const bench = new Bench(makeStubHand(inv), ui);
    const v: PackView = {
      b: bench,
      words: PACK_WORDS,
      name: 'Wren',
      nameTip: { lines: [{ text: 'Wren', c: 'salt' }], delay: 0.2 },
      level: 'Lv 42',
      practice: { f: 0.72, figures: '720/1000', tip: { lines: [{ text: 'Practice', c: 'growth.lt' }], delay: 0.2 } },
      attrs: [
        { name: 'Strength', value: '18', next: null, tip: { lines: [{ text: 'Strength', c: 'salt' }], delay: 0.2 }, plus: null },
        { name: 'Agility', value: '14', next: null, tip: { lines: [{ text: 'Agility', c: 'salt' }], delay: 0.2 }, plus: null },
        { name: 'Vitality', value: '16', next: null, tip: { lines: [{ text: 'Vitality', c: 'salt' }], delay: 0.2 }, plus: null },
        { name: 'Arm', value: '12', next: null, tip: { lines: [{ text: 'Arm', c: 'salt' }], delay: 0.2 }, plus: null },
      ],
      toSpend: null,
      preview: null,
      setPreview() {},
      totals: [
        ['Defense', '52', '52'],
        ['Melee', '+48%', '+48%'],
        ['Ranged', '+12%', '+12%'],
        ['Crystal-work', '+10%', '+10%'],
        ['Totem', '+8%', '+8%'],
        ['Critical', '+26%', '+26%'],
        ['Speed', '+22%', '+22%'],
      ],
      totalTips: Array(7).fill(null),
      setBonus: '+8 DEF, +60 HP',
      setTip: { lines: [{ text: 'Solar Crucible', c: 'ember.lt' }], delay: 0.2 },
      openGuide() {},
      openKnown() {},
      worn: { head: BARE, body: BARE, legs: BARE },
      seat: 1,
      lees: '{lees} 2450',
      tab: 2,
      onTab() {},
      narrowTab: 3,
      onNarrowTab() {},
      statesTitle: 'States',
      states: [],
      noStates: 'No states active.',
      moreStates: (n) => `+${n} more`,
      grid: {
        store: 'craft',
        ghost: [null, null, null, null],
        result: null,
        matched: false,
        resultTip: () => null,
        take: () => false,
      },
      making: packMaking,
      outside() {},
      sort() {},
      loadout: makeSampleLoadout(),
      compareCard,
    };
    return packScreen(v, ui);
  };

  for (const [w, h] of PANEL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const panelId = 'pack.recipes';
    packMaking.st.filter = 'all';

    for (const key of CRAFT_FILTER_KEYS) {
      const initial = buildPack(ui);
      const chipId = `${panelId}.cf.${key}`;
      const chipNode = collectAbsNodes(initial).find((n) => n.id === chipId);
      assert.ok(chipNode, `pack/${w}x${h}: filter chip ${chipId} must exist`);
      activateNode(chipNode.node);
      assert.equal(packMaking.st.filter, key, `pack/${w}x${h}: clicking ${chipId} selects "${key}"`);

      const screen = buildPack(ui);
      const tag = `pack/${w}x${h}/cf.${key}`;
      const allNodes = collectAbsNodes(screen);

      // Verify `pack.compare` is mounted & clear of every top-level window sibling
      const cmpNode = allNodes.find((n) => n.id === 'pack.compare');
      assert.ok(cmpNode, `${tag}: pack.compare mounted`);
      if (cmpNode.x < 0 || cmpNode.y < 0 || cmpNode.x + cmpNode.w > w || cmpNode.y + cmpNode.h > h) {
        violations.push(`${tag}: pack.compare out of viewport ${w}x${h}`);
      }
      const winLayer = screen.kids?.[1];
      assert.ok(winLayer?.kids?.length, `${tag}: pack window layer populated`);
      for (const sib of winLayer.kids) {
        if (sib.id === 'pack.compare' || sib.w <= 0 || sib.h <= 0) continue;
        const sibAbs: Rect = { x: winLayer.x + sib.x, y: winLayer.y + sib.y, w: sib.w, h: sib.h };
        if (rectsOverlap(cmpNode, sibAbs)) {
          violations.push(`${tag}: pack.compare overlaps sibling ${sib.id || 'slab'}`);
        }
      }

      // Verify all 7 filter chips mounted & zero overlaps inside their slab container
      for (const fk of CRAFT_FILTER_KEYS) {
        const cn = allNodes.find((n) => n.id === `${panelId}.cf.${fk}`);
        assert.ok(cn, `${tag}: chip ${panelId}.cf.${fk} mounted`);
        if (cn.x < 0 || cn.y < 0 || cn.x + cn.w > w || cn.y + cn.h > h) {
          violations.push(`${tag}: chip ${cn.id} out of viewport ${w}x${h}`);
        }
      }

      const containerWithChips = allNodes.find((n) =>
        (n.node.kids ?? []).some((k) => k.id === `${panelId}.cf.all`),
      );
      assert.ok(containerWithChips, `${tag}: found slab container holding filter chips`);
      auditSlabKids(containerWithChips.node, tag, violations);

      // Verify pinned recipe (`workbench`) cell appears in `all`, `ready`, and `materials`
      if (key === 'all' || key === 'ready' || key === 'materials') {
        const wbIdx = RECIPES.findIndex((r) => r.out === 'workbench');
        const pinnedCell = allNodes.find((n) => n.id === `pattern:${wbIdx}`);
        assert.ok(pinnedCell, `${tag}: pinned recipe workbench cell (pattern:${wbIdx}) present`);
      }

      const surf = makeAuditingSurface(w, h, tag, violations);
      paintTree(screen, surf);
      assert.ok(countPaintedPixels(surf) > 0, `${tag}: packScreen paints non-zero pixels`);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Station / Pack smart filter layout or tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Full-Load HUD Combat Readiness Strip Audit (320x240, 400x240, 427x240, 480x270)
// ============================================================================

function toPinnedHud(m: PinnedCraftModel): PinnedCraftHud {
  return {
    outKey: m.outKey,
    outName: m.outName,
    stationName: m.stationName,
    canCraft: m.canCraft,
    metCount: m.metCount,
    totalCount: m.totalCount,
    ingredients: m.ingredients.map((i) => ({
      name: i.name,
      have: i.have,
      need: i.need,
      enough: i.enough,
    })),
    readyLabel: 'Ready to craft',
    headerLabel: 'PIN',
  };
}

function toBuffStripHud(m: BuffStripModel): BuffStripHud {
  return {
    badges: m.badges.map((b) => ({
      id: b.id,
      tag: b.tag,
      accent: b.accent,
      frac: b.frac,
      flashing: b.flashing,
      timeText: b.timeText,
    })),
    overflow: m.overflow,
  };
}

function toCombatReadyHud(m: CombatReadyModel): CombatReadyHud {
  return { pips: m.pips };
}

function buildFullC14HudView(opts: {
  combatReady: CombatReadyHud;
  bossBars: HudBar[];
  worldEvent: WorldEventHud | null;
  victoryCard: VictoryCardHud | null;
  weather: WeatherHud;
  pinnedCraft: PinnedCraftHud;
  buffStrip: BuffStripHud;
  combatCallout: CombatCalloutHud;
}): HudView {
  const marks: CompassMark[] = [
    { kind: 'boss', deg: 12 },
    { kind: 'event', deg: 342 },
    { kind: 'waystone', deg: 44 },
    { kind: 'waystone', deg: 318 },
    { kind: 'shrine', deg: 28 },
    { kind: 'shrine', deg: 332 },
    { kind: 'bed', deg: 58 },
    { kind: 'guide', deg: 356 },
    { kind: 'friend', seat: 1, deg: 304 },
  ];

  const states: HudView['states'] = FLASK_BUFF_KEYS.slice(0, 4).map((fk, idx) => ({
    icon: fk,
    good: true,
    seconds: idx === 3 ? 4 : 60 + idx * 24,
    accent: FLASK_META[fk].accent,
    tag: FLASK_META[fk].tag,
  }));

  return {
    hidden: false,
    compass: {
      heading: 0,
      marks,
      night: null,
      place: 'Sky-Rift Sanctum',
    },
    bars: opts.bossBars,
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    combatCallout: opts.combatCallout,
    victoryCard: opts.victoryCard,
    pinnedCraft: opts.pinnedCraft,
    buffStrip: opts.buffStrip,
    combatReady: opts.combatReady,
    look: null,
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 50, life: 0.94, place: 'Sky-Rift', bars: 3 },
      { seat: 2, name: 'Taro', level: 48, life: 0.82, place: 'Sky-Rift', bars: 3 },
    ],
    states,
    tracker: {
      step: 'Break Void Sovereign',
      have: '2 of 3',
      progress: { frac: 0.72, act: 4 },
    },
    toasts: [],
    banner: null,
    feed: [
      { text: '+2 Star Shard', c: 'cyan.lt', name: 'Star Shard', short: '+2 Star Shard' },
      { text: '+1 Eclipse Bar', c: 'violet.lt', name: 'Eclipse Bar', short: '+1 Eclipse Bar' },
    ],
    saved: null,
    chat: [
      { from: 'Wren', seat: 1, text: 'Phase 3 posture broken!' },
      { from: 'Taro', seat: 2, text: 'Popping Resonance burst now' },
    ],
    entry: false,
    hit: 'none',
    held: { text: 'Solstice Lance +5', c: 'ember.hi' },
    defence: '58',
    lees: '4820',
    life: { now: 214, max: 220 },
    hunger: { now: 18, max: 20 },
    arm: { now: 96, max: 100 },
    level: '50',
    practice: 0.88,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.88, dash: 0.72, res: 1, skill: 1, skillCount: 4, concerto: 0.94 },
    marks: [],
  };
}

test('Full-load HUD Combat Readiness Strip (combat-ready) renders with ZERO overlaps, bounds violations & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const rpg = new RpgMirror();
  rpg.town = {
    rank: 5,
    score: 30,
    housed: 8,
    bosses: 12,
    acts: 4,
    aura: 5,
    freeCharges: 4,
    hub: [0, 64, 0],
    bounties: [],
  };

  const buffs = new Map<string, number>([
    ['flask_crit', 3.5],
    ['flask_resonance', 162],
    ['flask_gale', 118],
    ['flask_aegis', 84],
    ['hearth', 52],
  ]);
  const buffStrip = toBuffStripHud(
    buffStripModel({
      buffs,
      rpg,
      trophyCount: 11,
      townAuraActive: true,
      wingEquipped: true,
      mountActive: true,
      relicCount: 3,
      maxVisible: 8,
    }),
  );

  const pinInv = new Inventory();
  pinInv.add({ k: 'star_shard', n: 3 });
  pinInv.add({ k: 'aether_bar', n: 4 });
  pinInv.add({ k: 'gold_bar', n: 2 });
  pinInv.add({ k: 'flask_crit', n: 5 });
  pinInv.add({ k: 'astral_hoverboard', n: 1 });
  pinInv.acc[0] = { k: 'cleft_moon_echo', n: 1 };
  const pinnedCraft = toPinnedHud(pinnedCraftModel(pinInv, 'starfall_blade')!);

  const readyActiveHud = toCombatReadyHud(
    combatReadyModel({
      parryT: 0.26,
      flaskCharges: 5,
      flaskCd: 0,
      mountKey: 'astral_hoverboard',
      mounted: true,
      echoKey: 'cleft_moon_echo',
      echoActive: false,
    }),
  );
  const coolingHud = toCombatReadyHud(
    combatReadyModel({
      parryCd: 0.85,
      parryMaxCd: 1.2,
      flaskCharges: 4,
      flaskCd: 4.2,
      flaskMaxCd: 9,
      mountKey: 'astral_hoverboard',
      mounted: false,
      echoKey: 'cleft_moon_echo',
      echoCd: 1.7,
      echoInterval: 2.6,
    }),
  );

  const tac = tacticalEncounterHudModel({
    boss: {
      key: 'b_void',
      name: 'Kāla-Nāsa',
      hpFrac: 0.21,
      phase: 2,
      phases: 3,
      posture: 1.0,
      staggered: true,
      domain: true,
    },
    worldEvent: { active: true, eventId: 'astral_convergence', progress: 0.54 },
    worldEventWave: 3,
    worldEventWaveTotal: 4,
  });
  assert.ok(tac.boss && tac.worldEvent);

  const bossBarEntry: HudBar = {
    name: tac.boss.bossName,
    f: tac.boss.hpFrac,
    was: 0.31,
    phase: tac.boss.phase,
    phases: tac.boss.phases,
    phaseStageLabel: 'P3 AWAKENED',
    rage: 0.95,
    posture: 1.0,
    staggered: true,
    staggerLabel: 'BREAK',
    domain: true,
    marks: [0.66, 0.33],
  };

  const worldEvent: WorldEventHud = {
    id: tac.worldEvent.id,
    name: tac.worldEvent.shortName,
    progress: tac.worldEvent.progress,
    remainingSec: tac.worldEvent.remainingSec,
    waveTag: 'W3/4',
    tag: tac.worldEvent.tag,
  };

  const wxM = weatherHudModel({ kind: 'rift_squall' as Exclude<WeatherKind, 'clear'>, intensity: 0.92 })!;
  const weather: WeatherHud = {
    kind: wxM.kind,
    label: wxM.label,
    shortLabel: wxM.shortLabel,
    intensity: wxM.intensity,
    severe: wxM.severe,
  };

  const callM = combatCalloutModel({ kind: 'stagger', remaining: 0.86, combo: 4 })!;
  const combatCallout: CombatCalloutHud = {
    kind: callM.kind,
    label: callM.label,
    shortLabel: callM.shortLabel,
    remaining: callM.remaining,
    combo: callM.combo,
  };

  const vcM = victoryCardModel({
    kind: 'boss',
    bossKey: 'b_void',
    kills: 2,
    durationSec: 128,
    remaining: 0.82,
  })!;
  const victoryCard: VictoryCardHud = {
    kind: vcM.kind,
    headerTag: vcM.headerTag,
    title: vcM.title,
    subtitle: vcM.subtitle,
    detailLine: vcM.detailLine,
    badge: vcM.badge,
    gradeLetter: vcM.gradeLetter,
    accent: vcM.accent,
    remaining: vcM.remaining,
  };

  const violations: string[] = [];

  const auditHudPass = (view: HudView, w: number, h: number, tag: string, expectAnim: boolean): void => {
    const ui = makeUi(w, h);
    const parts = hudParts(ui, view);
    const screen = hudScreen(view, ui);
    assert.equal(screen.w, w);
    assert.equal(screen.h, h);

    const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
    const crNode = byId('combat-ready');
    const levelNode = byId('level');
    const hotbarNode = byId('hotbar');
    const buffNode = byId('buff-strip');
    const pinNode = byId('pinned-craft');
    const crewNode = byId('crew');
    const weatherNode = byId('weather');
    const calloutNode = byId('combat-callout');
    const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w === COMPASS_W);

    assert.ok(crNode, `${tag}: combat-ready node must be mounted`);
    assert.equal(Boolean(crNode.anim), expectAnim, `${tag}: combat-ready anim reflects active pip state`);
    if (w === 320) {
      assert.equal(crNode.w, 59, `${tag}: 320x240 uses compact 2x2 width 59`);
      assert.equal(crNode.h, 17, `${tag}: 320x240 uses compact 2x2 height 17`);
    } else {
      assert.equal(crNode.h, 14, `${tag}: ${w}x${h} uses wide 1x4 height 14`);
      assert.ok(crNode.w >= 86 && crNode.w <= 118, `${tag}: wide 1x4 width (${crNode.w}) in [86..118]`);
    }

    assert.ok(levelNode, `${tag}: level 50 node mounted`);
    assert.ok(hotbarNode, `${tag}: hotbar mounted`);
    assert.ok(buffNode, `${tag}: buff-strip mounted`);
    assert.ok(pinNode, `${tag}: pinned-craft mounted`);
    assert.ok(crewNode, `${tag}: crew mounted`);
    assert.ok(weatherNode, `${tag}: weather mounted`);
    assert.ok(calloutNode, `${tag}: combat-callout mounted`);
    assert.ok(compassNode, `${tag}: compass mounted`);
    if (view.bars.length) assert.ok(byId('boss.0'), `${tag}: boss.0 mounted`);
    if (view.worldEvent) assert.ok(byId('world-event'), `${tag}: world-event mounted`);
    if (view.victoryCard) assert.ok(byId('victory-card'), `${tag}: victory-card mounted`);
    const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);
    assert.ok(statusNodes.length >= 4, `${tag}: status frames mounted`);

    // Integer & strictly on-stage bounds check for EVERY HUD node
    const nonWashParts: Node[] = [];
    for (const p of parts) {
      if (
        !Number.isInteger(p.x) ||
        !Number.isInteger(p.y) ||
        !Number.isInteger(p.w) ||
        !Number.isInteger(p.h)
      ) {
        violations.push(`${tag}: node ${p.id ?? '(anon)'} non-integer bounds (${p.x},${p.y},${p.w}x${p.h})`);
      }
      if (p.x < 0 || p.y < 0 || p.x + p.w > w || p.y + p.h > h) {
        violations.push(`${tag}: node ${p.id ?? '(anon)'} (${p.x},${p.y},${p.w}x${p.h}) out of stage ${w}x${h}`);
      }
      if (!(p.w === w && p.h === h)) nonWashParts.push(p);
    }

    // Strict ZERO overlaps for `combat-ready` against EVERY other HUD node (zero exceptions!)
    for (let i = 0; i < nonWashParts.length; i++) {
      const peer = nonWashParts[i];
      if (peer === crNode || peer.w <= 0 || peer.h <= 0) continue;
      if (rectsOverlap(crNode, peer)) {
        const peerLabel = peer.id || `anon#${i}(${peer.x},${peer.y},${peer.w}x${peer.h})`;
        violations.push(
          `${tag}: combat-ready (${crNode.x},${crNode.y},${crNode.w}x${crNode.h}) overlaps ${peerLabel} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
        );
      }
    }

    // Full pairwise overlap check across ALL HUD nodes
    for (let i = 0; i < nonWashParts.length; i++) {
      const a = nonWashParts[i];
      if (a.w <= 0 || a.h <= 0) continue;
      for (let j = i + 1; j < nonWashParts.length; j++) {
        const b = nonWashParts[j];
        if (b.w <= 0 || b.h <= 0) continue;
        // Pre-existing crew 68px pad touches boss.0 left edge at 320px (never exempts combat-ready, buff-strip, pinned-craft, etc.)
        const isPreExistingCrewPad =
          (a.id === 'crew' || b.id === 'crew') &&
          w === 320 &&
          (a.id === 'boss.0' || b.id === 'boss.0');
        if (isPreExistingCrewPad) continue;
        if (rectsOverlap(a, b)) {
          const aLabel = a.id || `anon#${i}(${a.x},${a.y},${a.w}x${a.h})`;
          const bLabel = b.id || `anon#${j}(${b.x},${b.y},${b.w}x${b.h})`;
          violations.push(
            `${tag}: HUD overlap ${aLabel} (${a.x},${a.y},${a.w}x${a.h}) vs ${bLabel} (${b.x},${b.y},${b.w}x${b.h})`,
          );
        }
      }
    }

    // Paint onto auditing surface across both animation phases (checks TEXT & SMALL zero-tofu + zero ś)
    for (const tPhase of [1.5, 1.25]) {
      const surf = makeAuditingSurface(w, h, `${tag}/t=${tPhase}`, violations);
      paintTree(screen, surf, { ...LIVE_IDLE, t: tPhase });
      assert.ok(countPaintedPixels(surf) > 0, `${tag}: HUD paints non-zero pixels`);
    }
  };

  for (const [w, h] of ALL_VIEWPORTS) {
    // Pass 1: Boss Fight (`Kāla-Nāsa P3 AWAKENED` + `BREAK` + World Event `W3/4` + `RIFT SQUALL` + ready/active combat-ready)
    auditHudPass(
      buildFullC14HudView({
        combatReady: readyActiveHud,
        bossBars: [bossBarEntry],
        worldEvent,
        victoryCard: null,
        weather,
        pinnedCraft,
        buffStrip,
        combatCallout,
      }),
      w,
      h,
      `${w}x${h}/boss-ready-active`,
      true,
    );

    // Pass 2: Boss Fight with all-cooling combat-ready pips
    auditHudPass(
      buildFullC14HudView({
        combatReady: coolingHud,
        bossBars: [bossBarEntry],
        worldEvent,
        victoryCard: null,
        weather,
        pinnedCraft,
        buffStrip,
        combatCallout,
      }),
      w,
      h,
      `${w}x${h}/boss-cooling`,
      false,
    );

    // Pass 3: Victory Card pass (verifies zero overlap between combat-ready and victory-card/chat/tracker)
    auditHudPass(
      buildFullC14HudView({
        combatReady: readyActiveHud,
        bossBars: [],
        worldEvent: null,
        victoryCard,
        weather,
        pinnedCraft,
        buffStrip,
        combatCallout,
      }),
      w,
      h,
      `${w}x${h}/victory-ready`,
      true,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Full-load HUD Combat Readiness Strip layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
