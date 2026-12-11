// Milestone C5 QA Tests:
// 1. Recipe Codex View-Model: Complete 359-Recipe Coverage across 5 Progression Categories
// 2. Pack Ingredient Counting (`canCraft`) & `#tag` Matching (`#log`, `#planks`)
// 3. Terraria-Guide Material Source Lookup (`materialSourceOf` / `sourceOf`)
// 4. Journal Recipe Codex Spread UI Layout & Zero Overlaps (320x240 & 480x270)
// 5. Active Weather HUD Model & Collision-Free Layout (320x240, 400x240, 427x240, 480x270)
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { RECIPES, STATION_NAMES } from '../../src/data/recipes';
import { sourceOf } from '../../src/data/sources';
import type { WeatherKind } from '../../src/data/weather';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import type { Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { layout } from '../../src/ui/kit/scale';
import {
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  RECIPE_LIST_VISIBLE,
  recipeCodexPages,
} from '../../src/ui/kit/screens/books/recipes';
import {
  type HudBar,
  type HudView,
  type WeatherHud,
  type WorldEventHud,
  hudParts,
} from '../../src/ui/kit/screens/play/hudview';
import { GridSurface, WORLD } from '../../src/ui/kit/surface';
import { hudModel, weatherHudModel } from '../../src/ui/models/hud';
import {
  RECIPE_CATEGORIES,
  materialSourceOf,
  recipeCategoryOf,
  recipeCodexModel,
  recipeIngredientsOf,
} from '../../src/ui/models/recipeCodex';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import { journalView } from '../../src/ui/play/books';
import type { PlayGame } from '../../src/ui/play/game';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const PAGE_W = PAGE_TEXT.w;
const PAGE_H = PAGE_BOTTOM - PAGE_TEXT.top;

interface AbsNode {
  node: Node;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function makeUi(w: number, h: number): Ui {
  const scrolls = new Map<string, number>();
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
    focused: () => null,
    focusOn() {},
    refuse() {},
    cue() {},
    invalidate() {},
    wake() {},
  };
}

function collectAbsNodes(node: Node, ox = 0, oy = 0, out: AbsNode[] = []): AbsNode[] {
  const x = ox + node.x;
  const y = oy + node.y;
  out.push({ node, id: node.id ?? '', x, y, w: node.w, h: node.h });
  for (const k of node.kids ?? []) collectAbsNodes(k, x, y, out);
  return out;
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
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

function pointerEv(x = 4, y = 4, button = 0): PointerEv {
  return { x, y, gx: x, gy: y, button, shift: false, ctrl: false, alt: false, double: false };
}

function activateNode(n: Node): void {
  const ev = pointerEv();
  if (n.on?.click) n.on.click(ev);
  else if (n.on?.down) n.on.down(ev);
}

function makeFakeGame(inv: Inventory): PlayGame {
  const rpg = new RpgMirror();
  const stats = new PlayerStats();
  const flags = new Set<string>(['boss:1', 'boss:3', 'boss:5']);
  return {
    inv,
    stats,
    rpg,
    flags,
    clock: 0.35,
    dim: 0,
    player: { x: 12, y: 64, z: -8 },
    quests: {
      index: 8,
      target: null,
      tracker: () => ({ key: 'iron', title: 'Smelt iron', have: 2, need: 3, where: '' }),
    },
    social: {
      slot: 1,
      rosterRev: 1,
      list: () => [
        {
          slot: 1,
          name: 'Wren',
          self: true,
          lost: false,
          flags: 0,
          sk: stats.sk,
          level: 24,
          armor: ['', '', ''],
          placed: true,
          dim: 0,
          x: 12,
          z: -8,
        },
      ],
      state: () => 'ok',
    },
    session: { send() {} },
  } as unknown as PlayGame;
}

function checkPageNodesBoundsAndOverlaps(
  nodes: readonly Node[],
  tag: string,
  violations: string[],
): void {
  const checkSiblingGroup = (siblings: readonly Node[], scope: string, ox: number, oy: number) => {
    for (let i = 0; i < siblings.length; i++) {
      const a = siblings[i];
      const ax = ox + a.x;
      const ay = oy + a.y;
      const aLabel = a.id || `${scope}[${i}]`;

      if (
        !Number.isInteger(a.x) ||
        !Number.isInteger(a.y) ||
        !Number.isInteger(a.w) ||
        !Number.isInteger(a.h)
      ) {
        violations.push(`${tag}/${aLabel}: non-integer bounds (${a.x},${a.y},${a.w}x${a.h})`);
      }
      if (ax < 0 || ay < 0 || ax + a.w > PAGE_W || ay + a.h > PAGE_H) {
        violations.push(
          `${tag}/${aLabel}: out of page bounds [0..${PAGE_W}]x[0..${PAGE_H}] -> (${ax},${ay},${a.w}x${a.h})`,
        );
      }
      if (a.w <= 0 || a.h <= 0) continue;

      for (let j = i + 1; j < siblings.length; j++) {
        const b = siblings[j];
        if (b.w <= 0 || b.h <= 0) continue;
        const bx = ox + b.x;
        const by = oy + b.y;
        if (rectsOverlap({ x: ax, y: ay, w: a.w, h: a.h }, { x: bx, y: by, w: b.w, h: b.h })) {
          const bLabel = b.id || `${scope}[${j}]`;
          violations.push(
            `${tag}: sibling overlap ${aLabel} (${ax},${ay},${a.w}x${a.h}) vs ${bLabel} (${bx},${by},${b.w}x${b.h})`,
          );
        }
      }

      if (a.kids?.length) {
        checkSiblingGroup(a.kids, aLabel, ax, ay);
      }
    }
  };

  checkSiblingGroup(nodes, 'page', 0, 0);
}

// ============================================================================
// 1. Complete Recipe Coverage & All 5 Categories
// ============================================================================

test('recipeCodexModel indexes every recipe across all 5 categories with featured hero armor, wings, flasks, relics, stations & signature weapons', () => {
  assert.deepEqual(
    [...RECIPE_CATEGORIES],
    ['weapons', 'hero_armor', 'wings_mobility', 'flasks_alchemy', 'relics_stations'],
  );

  const model = recipeCodexModel(null);
  assert.equal(model.allCount, RECIPES.length, 'allCount matches total RECIPES length with zero dropped');
  assert.equal(model.entries.length, RECIPES.length, 'unfiltered entries list includes every recipe');

  // Category totals sum to RECIPES.length and every category is non-empty
  assert.equal(model.categories.length, 5);
  let catSum = 0;
  for (const cat of model.categories) {
    assert.ok(cat.total > 0, `category ${cat.id} must be non-empty`);
    catSum += cat.total;
    const filtered = recipeCodexModel(null, { category: cat.id });
    assert.equal(
      filtered.entries.length,
      cat.total,
      `filtered category ${cat.id} count matches summary total`,
    );
    assert.ok(
      filtered.entries.every((e) => e.category === cat.id),
      `filtered category ${cat.id} contains only matching entries`,
    );
  }
  assert.equal(catSum, RECIPES.length, 'sum of all 5 category totals equals RECIPES.length');

  // Verify every entry's metadata & stationName against RECIPES / STATION_NAMES
  const byOut = new Map<string, (typeof model.entries)[number][]>();
  for (const entry of model.entries) {
    assert.ok(entry.recipeIndex >= 0 && entry.recipeIndex < RECIPES.length);
    const raw = RECIPES[entry.recipeIndex];
    assert.equal(entry.outKey, raw.out);
    assert.equal(entry.outCount, raw.n);
    assert.equal(entry.station, raw.station);
    assert.ok(entry.outName.length > 0, `entry ${entry.outKey} has non-empty outName`);
    assert.ok(entry.stationName.length > 0, `entry ${entry.outKey} has non-empty stationName`);
    assert.equal(
      entry.stationName,
      STATION_NAMES[raw.station],
      `entry ${entry.outKey} stationName matches STATION_NAMES[${raw.station}]`,
    );
    assert.equal(entry.category, recipeCategoryOf(raw));
    assert.ok(entry.ingredients.length > 0, `entry ${entry.outKey} has >= 1 ingredient`);

    const list = byOut.get(entry.outKey) ?? [];
    list.push(entry);
    byOut.set(entry.outKey, list);
  }

  // All 4 Hero Armor sets (12 pieces) in hero_armor and marked featured
  const heroArmorPieces = [
    'skydancer_0', 'skydancer_1', 'skydancer_2',
    'stormcaller_0', 'stormcaller_1', 'stormcaller_2',
    'duelist_0', 'duelist_1', 'duelist_2',
    'crucible_0', 'crucible_1', 'crucible_2',
  ];
  for (const k of heroArmorPieces) {
    const entries = byOut.get(k);
    assert.ok(entries && entries.length > 0, `hero armor piece ${k} indexed`);
    for (const e of entries) {
      assert.equal(e.category, 'hero_armor', `${k} in hero_armor`);
      assert.equal(e.featured, true, `${k} marked featured`);
    }
  }

  // All 6 Wing tiers in wings_mobility
  const wingTiers = [
    'leaf_glider',
    'dune_wings',
    'sporeveil_wings',
    'stormplume_wings',
    'prismglass_wings',
    'solar_cairn_wings',
  ];
  for (const k of wingTiers) {
    const entries = byOut.get(k);
    assert.ok(entries && entries.length > 0, `wing tier ${k} indexed`);
    assert.ok(
      entries.every((e) => e.category === 'wings_mobility'),
      `${k} in wings_mobility`,
    );
  }

  // All 6 endgame combat flasks in flasks_alchemy
  const combatFlasks = [
    'flask_resonance',
    'flask_gale',
    'flask_aegis',
    'flask_crit',
    'flask_starlight',
    'flask_voidward',
  ];
  for (const k of combatFlasks) {
    const entries = byOut.get(k);
    assert.ok(entries && entries.length > 0, `combat flask ${k} indexed`);
    assert.ok(
      entries.every((e) => e.category === 'flasks_alchemy'),
      `${k} in flasks_alchemy`,
    );
  }

  // All 5 endgame relics
  const windBand = byOut.get('wind_band');
  assert.ok(windBand && windBand.length > 0, 'relic wind_band indexed');
  assert.ok(
    windBand.every((e) => e.category === 'wings_mobility' || e.category === 'relics_stations'),
    'wind_band categorized in wings_mobility or relics_stations',
  );
  for (const k of ['blood_chalice', 'storm_capacitor', 'frost_lens', 'seam_heart']) {
    const entries = byOut.get(k);
    assert.ok(entries && entries.length > 0, `endgame relic ${k} indexed`);
    assert.ok(
      entries.every((e) => e.category === 'relics_stations'),
      `${k} in relics_stations`,
    );
  }

  // Key crafting stations covered
  for (const k of ['workbench', 'anvil', 'runeloom', 'tinker_bench', 'eclipse_forge']) {
    const entries = byOut.get(k);
    assert.ok(entries && entries.length > 0, `crafting station ${k} indexed`);
    assert.ok(
      entries.every((e) => e.category === 'relics_stations'),
      `${k} in relics_stations`,
    );
  }

  // Signature/hero weapons in weapons
  for (const k of ['ashen_katana', 'veil_odachi', 'world_breaker', 'solstice_lance']) {
    const entries = byOut.get(k);
    assert.ok(entries && entries.length > 0, `hero weapon ${k} indexed`);
    assert.ok(
      entries.every((e) => e.category === 'weapons'),
      `${k} in weapons`,
    );
  }
});

// ============================================================================
// 2. Pack Ingredient Counting (`canCraft`) & `#tag` Matching
// ============================================================================

test('recipeCodexModel and recipeIngredientsOf count pack mats, match #log/#planks tags, and filter onlyCraftable accurately', () => {
  const emptyInv = new Inventory();
  const emptyModel = recipeCodexModel(emptyInv);
  assert.equal(emptyModel.craftableCount, 0, 'empty pack yields 0 craftable recipes');
  assert.ok(emptyModel.entries.every((e) => !e.canCraft), 'no recipe canCraft with empty pack');
  assert.ok(emptyModel.categories.every((c) => c.craftable === 0));
  assert.equal(recipeCodexModel(emptyInv, { onlyCraftable: true }).entries.length, 0);

  // Add tagged wood + exact ingredients for skydancer_0 & flask_resonance
  const inv = new Inventory();
  inv.add({ k: 'oak_log', n: 2 });
  inv.add({ k: 'oak_planks', n: 4 });
  // skydancer_0: storm_plume x1, aether_bar x4, feather x4
  inv.add({ k: 'storm_plume', n: 1 });
  inv.add({ k: 'aether_bar', n: 4 });
  inv.add({ k: 'feather', n: 4 });
  // flask_resonance: greater_tonic x1, moth_dust x2, lumenite x1, mana_crystal x2
  inv.add({ k: 'greater_tonic', n: 1 });
  inv.add({ k: 'moth_dust', n: 2 });
  inv.add({ k: 'lumenite', n: 1 });
  inv.add({ k: 'mana_crystal', n: 2 });

  // Direct #tag check via recipeIngredientsOf
  const wbRecipe = RECIPES.find((r) => r.out === 'workbench')!;
  const wbIngs = recipeIngredientsOf(wbRecipe, inv);
  assert.equal(wbIngs.length, 1);
  assert.equal(wbIngs[0].key, '#planks');
  assert.equal(wbIngs[0].need, 4);
  assert.equal(wbIngs[0].have, 4);
  assert.equal(wbIngs[0].enough, true);

  const gliderRecipe = RECIPES.find((r) => r.out === 'leaf_glider')!;
  const gliderIngs = recipeIngredientsOf(gliderRecipe, inv);
  const logIng = gliderIngs.find((g) => g.key === '#log')!;
  assert.ok(logIng, 'leaf_glider requires #log');
  assert.equal(logIng.have, 2, 'oak_log counts toward #log');
  assert.equal(logIng.enough, true);

  const full = recipeCodexModel(inv);
  assert.ok(full.craftableCount >= 5, `expected >= 5 craftable recipes, got ${full.craftableCount}`);

  const findEntry = (outKey: string) => full.entries.find((e) => e.outKey === outKey);

  const workbench = findEntry('workbench')!;
  assert.equal(workbench.canCraft, true, 'workbench craftable via oak_planks matching #planks');

  const skydancer0 = findEntry('skydancer_0')!;
  assert.equal(skydancer0.canCraft, true, 'skydancer_0 craftable with exact mats');
  assert.ok(
    skydancer0.ingredients.every((ing) => ing.have >= ing.need && ing.enough),
    'all skydancer_0 ingredients have >= need and enough === true',
  );

  const skydancer1 = findEntry('skydancer_1')!;
  assert.equal(skydancer1.canCraft, false, 'skydancer_1 remains uncraftable with partial mats');
  assert.equal(skydancer1.ingredients.find((g) => g.key === 'aether_bar')?.enough, false);

  const flaskRes = findEntry('flask_resonance')!;
  assert.equal(flaskRes.canCraft, true, 'flask_resonance craftable with exact mats');
  assert.ok(
    flaskRes.ingredients.every((ing) => ing.have >= ing.need && ing.enough),
    'all flask_resonance ingredients have >= need and enough === true',
  );

  // onlyCraftable filter returns strictly craftable entries
  const readyOnly = recipeCodexModel(inv, { onlyCraftable: true });
  assert.equal(readyOnly.entries.length, full.craftableCount);
  assert.ok(readyOnly.entries.every((e) => e.canCraft), 'onlyCraftable returns ONLY craftable entries');
  assert.ok(readyOnly.entries.some((e) => e.outKey === 'workbench'));
  assert.ok(readyOnly.entries.some((e) => e.outKey === 'skydancer_0'));
  assert.ok(readyOnly.entries.some((e) => e.outKey === 'flask_resonance'));
  assert.ok(!readyOnly.entries.some((e) => e.outKey === 'skydancer_1'));

  // Category + onlyCraftable combined
  const readyArmor = recipeCodexModel(inv, { category: 'hero_armor', onlyCraftable: true });
  assert.ok(readyArmor.entries.some((e) => e.outKey === 'skydancer_0'));
  assert.ok(readyArmor.entries.every((e) => e.category === 'hero_armor' && e.canCraft));
});

// ============================================================================
// 3. Terraria-Guide Material Source Lookup (`materialSourceOf` / `sourceOf`)
// ============================================================================

test('materialSourceOf resolves boss drops, ores, and #tag sources matching sourceOf with accurate usedIn outputs', () => {
  const cases: readonly { key: string; expectedOutputs: readonly string[] }[] = [
    { key: 'storm_plume', expectedOutputs: ['skydancer_0', 'stormplume_wings', 'storm_capacitor'] },
    { key: 'prism_heart', expectedOutputs: ['stormcaller_1', 'prismglass_wings', 'seam_heart'] },
    { key: 'seam_essence', expectedOutputs: ['duelist_0', 'flask_voidward', 'veil_odachi'] },
    { key: 'iron_bar', expectedOutputs: ['anvil', 'tinker_bench'] },
    { key: 'lumenite', expectedOutputs: ['flask_resonance', 'flask_aegis'] },
    { key: 'heartroot', expectedOutputs: ['tinker_bench', 'root_tether', 'thorn_fangs'] },
    { key: '#planks', expectedOutputs: ['workbench', 'stick', 'chest'] },
  ];

  for (const tc of cases) {
    const info = materialSourceOf(tc.key);
    assert.equal(info.key, tc.key);
    assert.ok(info.name.length > 0, `${tc.key}: non-empty material name`);
    const expectedSrc = sourceOf(tc.key);
    assert.ok(expectedSrc.length > 0, `${tc.key}: sourceOf returns non-empty string`);
    assert.equal(info.source, expectedSrc, `${tc.key}: materialSourceOf.source matches sourceOf`);
    assert.ok(info.usedInCount > 0, `${tc.key}: usedInCount > 0`);
    assert.equal(info.usedInOutputs.length, info.usedInCount, `${tc.key}: usedInOutputs length matches usedInCount`);
    for (const out of tc.expectedOutputs) {
      assert.ok(
        info.usedInOutputs.includes(out),
        `${tc.key}: expected "${out}" in usedInOutputs (${info.usedInOutputs.slice(0, 8).join(', ')})`,
      );
    }
  }
});

// ============================================================================
// 4. Journal Recipe Codex Spread UI Layout & Zero Overlaps (320x240 & 480x270)
// ============================================================================

test('Journal Recipe Codex spread renders all 5 categories, toggles, scrolling & material lookup with zero overlaps at 320x240 and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal keeps exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(RECIPE_LIST_VISIBLE, 8);

  const inv = new Inventory();
  inv.add({ k: 'oak_log', n: 4 });
  inv.add({ k: 'oak_planks', n: 8 });
  inv.add({ k: 'storm_plume', n: 2 });
  inv.add({ k: 'aether_bar', n: 5 });
  inv.add({ k: 'feather', n: 6 });
  inv.add({ k: 'greater_tonic', n: 1 });
  inv.add({ k: 'moth_dust', n: 2 });
  inv.add({ k: 'lumenite', n: 1 });
  inv.add({ k: 'mana_crystal', n: 2 });
  const game = makeFakeGame(inv);

  const violations: string[] = [];

  try {
    // Ensure we start in guide + tasks mode and verify jr.guide.recipes button switches to recipes mode
    const vInit = journalView(game, () => {});
    vInit.onSection('guide');
    vInit.onGuideMode?.('tasks');

    const uiTasks = makeUi(480, 270);
    const tasksTree = journalScreen(journalView(game, () => {}), uiTasks);
    const tasksNodes = collectAbsNodes(tasksTree);
    const openRecipesBtn = tasksNodes.find((n) => n.id === 'jr.guide.recipes');
    assert.ok(openRecipesBtn, 'Guide tasks mode exposes jr.guide.recipes switch button');
    activateNode(openRecipesBtn.node);

    const vAfterClick = journalView(game, () => {});
    assert.equal(vAfterClick.guideMode, 'recipes', 'clicking jr.guide.recipes switches guideMode to recipes');
    assert.ok(vAfterClick.recipes, 'recipes sub-view is populated on JournalView');

    for (const [w, h] of [[320, 240], [480, 270]] as const) {
      const ui = makeUi(w, h);

      const auditCurrentState = (stateTag: string): AbsNode[] => {
        const v = journalView(game, () => {});
        assert.equal(v.guideMode, 'recipes', `${stateTag}: guideMode stays recipes`);
        assert.ok(v.recipes, `${stateTag}: recipes view present`);

        // Audit direct page nodes from recipeCodexPages
        const pages = recipeCodexPages(v.recipes);
        assert.ok(pages.left.length > 0 && pages.right.length > 0, `${stateTag}: both pages non-empty`);
        checkPageNodesBoundsAndOverlaps(pages.left, `${stateTag}/left`, violations);
        checkPageNodesBoundsAndOverlaps(pages.right, `${stateTag}/right`, violations);

        // Audit full journalScreen render onto GridSurface
        const screen = journalScreen(v, ui);
        const surf = new GridSurface(w, h);
        paintTree(screen, surf);
        assert.ok(countPaintedPixels(surf) > 0, `${stateTag}: journalScreen paints non-zero pixels`);

        return collectAbsNodes(screen);
      };

      // Iterate across ALL 5 categories
      for (const cat of RECIPE_CATEGORIES) {
        const currentNodes = auditCurrentState(`${w}x${h}/pre-${cat}`);
        const catBtn = currentNodes.find((n) => n.id === `rcp.cat.${cat}`);
        assert.ok(catBtn, `${w}x${h}: category tab rcp.cat.${cat} exists`);
        activateNode(catBtn.node);

        const afterCat = auditCurrentState(`${w}x${h}/cat-${cat}`);

        // Verify left-page chrome node IDs exist
        assert.ok(afterCat.some((n) => n.id === 'rcp.mode.tasks'), `${w}x${h}/${cat}: rcp.mode.tasks exists`);
        assert.ok(afterCat.some((n) => n.id === 'rcp.only_ready'), `${w}x${h}/${cat}: rcp.only_ready exists`);
        assert.ok(afterCat.some((n) => n.id === 'rcp.row.0'), `${w}x${h}/${cat}: rcp.row.0 exists`);

        // Select second recipe row if present
        const row1 = afterCat.find((n) => n.id === 'rcp.row.1');
        if (row1) {
          activateNode(row1.node);
          const afterRow = auditCurrentState(`${w}x${h}/cat-${cat}/row1`);
          // Select ingredient rows 0 and 1 if present (triggers material source lookup card)
          const ing0 = afterRow.find((n) => n.id === 'rcp.ing.0');
          assert.ok(ing0, `${w}x${h}/${cat}: rcp.ing.0 exists on right page`);
          activateNode(ing0.node);
          auditCurrentState(`${w}x${h}/cat-${cat}/ing0`);

          const ing1 = afterRow.find((n) => n.id === 'rcp.ing.1');
          if (ing1) {
            activateNode(ing1.node);
            auditCurrentState(`${w}x${h}/cat-${cat}/ing1`);
          }
        }

        // Scroll down then back up if scroll controls are visible
        const downBtn = afterCat.find((n) => n.id === 'rcp.down');
        if (downBtn) {
          activateNode(downBtn.node);
          const scrolledNodes = auditCurrentState(`${w}x${h}/cat-${cat}/scrolled-down`);
          const upBtn = scrolledNodes.find((n) => n.id === 'rcp.up');
          if (upBtn) {
            activateNode(upBtn.node);
            auditCurrentState(`${w}x${h}/cat-${cat}/scrolled-up`);
          }
        }
      }

      // Toggle only_ready ON and OFF on hero_armor (which has 1 craftable: skydancer_0)
      const beforeReady = auditCurrentState(`${w}x${h}/before-ready`);
      const armorTab = beforeReady.find((n) => n.id === 'rcp.cat.hero_armor')!;
      activateNode(armorTab.node);
      const onArmor = auditCurrentState(`${w}x${h}/armor-before-ready`);
      const readyToggle = onArmor.find((n) => n.id === 'rcp.only_ready')!;
      activateNode(readyToggle.node);
      const readyOnNodes = auditCurrentState(`${w}x${h}/armor-ready-on`);
      assert.ok(readyOnNodes.some((n) => n.id === 'rcp.row.0'), `${w}x${h}: craftable hero armor row shown`);
      // Toggle back OFF
      const readyToggleOff = readyOnNodes.find((n) => n.id === 'rcp.only_ready')!;
      activateNode(readyToggleOff.node);
      auditCurrentState(`${w}x${h}/armor-ready-off`);
    }
  } finally {
    // Restore shared journal kept state so subsequent tests start cleanly
    const vClean = journalView(game, () => {});
    vClean.onGuideMode?.('tasks');
    vClean.onSection('guide');
  }

  assert.deepEqual(
    violations,
    [],
    `Recipe Codex page layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 5. Active Weather HUD Model & Collision-Free Layout (320x240..480x270)
// ============================================================================

test('weatherHudModel and hudModel map all 7 non-clear weather kinds accurately and suppress clear/low-intensity weather', () => {
  assert.equal(weatherHudModel(null), null);
  assert.equal(weatherHudModel(undefined), null);
  assert.equal(weatherHudModel({ kind: 'clear', intensity: 0 }), null);
  assert.equal(weatherHudModel({ kind: 'clear', intensity: 0.95 }), null);
  assert.equal(weatherHudModel({ kind: 'rain', intensity: 0 }), null);
  assert.equal(weatherHudModel({ kind: 'rain', intensity: 0.02 }), null);
  assert.equal(weatherHudModel({ kind: 'storm', intensity: -0.5 }), null);
  assert.equal(weatherHudModel({ kind: 'unknown_weather', intensity: 0.9 }), null);

  const expectedKinds: readonly { kind: Exclude<WeatherKind, 'clear'>; severe: boolean }[] = [
    { kind: 'rain', severe: false },
    { kind: 'storm', severe: true },
    { kind: 'blizzard', severe: true },
    { kind: 'ashfall', severe: false },
    { kind: 'rift_squall', severe: true },
    { kind: 'dust_squall', severe: true },
    { kind: 'petal_drift', severe: false },
  ];

  for (const exp of expectedKinds) {
    const m = weatherHudModel({ kind: exp.kind, intensity: 0.82 });
    assert.ok(m, `${exp.kind} produces a WeatherHudModel`);
    assert.equal(m.kind, exp.kind);
    assert.equal(m.severe, exp.severe, `${exp.kind} severe flag === ${exp.severe}`);
    assert.ok(m.label.length > 0, `${exp.kind} has non-empty label`);
    assert.ok(m.shortLabel.length > 0, `${exp.kind} has non-empty shortLabel`);
    assert.ok(m.intensity > 0.02 && m.intensity <= 1);
  }

  // Verify hudModel populates weather from input.weather
  const rpg = new RpgMirror();
  const baseInput = {
    rpg,
    buffs: new Map<string, number>(),
    elders: [],
    x: 0,
    z: 0,
    now: 100,
    listen: {
      now: 100,
      mobs: [],
      world: { getBlock: () => 0 },
      x: 0,
      y: 0,
      z: 0,
      sneaking: false,
      held: null,
      stats: { sk: '' },
    } as never,
    dim: 0,
    boss: null,
  };
  assert.equal(hudModel({ ...baseInput, weather: { kind: 'clear', intensity: 0 } }).weather, null);
  const stormHud = hudModel({ ...baseInput, weather: { kind: 'storm', intensity: 0.9 } });
  assert.ok(stormHud.weather, 'hudModel populates weather for active storm');
  assert.equal(stormHud.weather.kind, 'storm');
  assert.equal(stormHud.weather.severe, true);
});

function buildWeatherStressHudView(opts: {
  weather: WeatherHud;
  worldEvent: WorldEventHud;
  boss: HudBar;
}): HudView {
  const states: HudView['states'] = [
    ...FLASK_BUFF_KEYS.map((fk, idx) => ({
      icon: fk,
      good: true,
      seconds: 35 + idx * 20,
      accent: FLASK_META[fk].accent,
      tag: FLASK_META[fk].tag,
    })),
    {
      icon: 'state_burn',
      good: false,
      seconds: 11,
      stacks: 2,
    },
  ];

  return {
    hidden: false,
    compass: {
      heading: 115,
      marks: [],
      night: { n: 3, of: 8 },
      place: 'Living Ground',
    },
    bars: [opts.boss, { name: 'Dawn Stone', f: 0.65, event: 'arm', roads: { n: 2, here: false } }],
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    look: { icon: 'stone', name: 'Cinder Stalker', life: 0.64, hostile: true },
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 26, life: 0.88, place: 'Living Ground', bars: 3 },
      { seat: 2, name: 'Taro', level: 24, life: 0.72, place: 'Living Ground', bars: 3 },
    ],
    states,
    tracker: {
      step: 'Act III: Claim Eclipse Seal',
      have: '2 of 3',
      progress: { frac: 0.65, act: 3 },
    },
    toasts: [],
    banner: null,
    feed: [
      { text: '+2 Eclipse Bar', c: 'violet.lt', name: 'Eclipse Bar', short: '+2 Eclipse Bar' },
    ],
    saved: null,
    chat: null,
    entry: false,
    hit: 'none',
    held: { text: 'Solstice Lance', c: 'ember.hi' },
    defence: '38',
    lees: '1420',
    life: { now: 152, max: 180 },
    hunger: { now: 17, max: 20 },
    arm: { now: 76, max: 90 },
    level: '28',
    practice: 0.7,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.8, dash: 0.55, res: 0.9, skill: 1, skillCount: 4, concerto: 0.85 },
    marks: [],
  };
}

test('hudParts lays out active weather chip cleanly with zero overlaps against Boss+Posture, World Event, Tracker, Flasks, Night, Held & Crew across 320x240, 400x240, 427x240, and 480x270', () => {
  const stages = [
    [320, 240],
    [400, 240],
    [427, 240],
    [480, 270],
  ] as const;

  const weatherKinds: readonly Exclude<WeatherKind, 'clear'>[] = [
    'storm',
    'blizzard',
    'ashfall',
    'rift_squall',
  ];

  const events: readonly WorldEventHud[] = [
    { id: 'blood_eclipse', name: 'Blood-Eclipse', progress: 0.3, remainingSec: 84, tag: '+16% Crit' },
    { id: 'astral_convergence', name: 'Astral Rift', progress: 0.55, remainingSec: 52, tag: '+75% Res' },
  ];

  const boss: HudBar = {
    name: 'Cleft-Moon Sovereign',
    f: 0.52,
    marks: [0.5],
    phase: 1,
    phases: 2,
    posture: 0.76,
    staggered: false,
    domain: true,
    rage: 0.65,
  };

  const violations: string[] = [];

  for (const [w, h] of stages) {
    const ui = makeUi(w, h);
    for (const kind of weatherKinds) {
      const wxModel = weatherHudModel({ kind, intensity: 0.88 })!;
      const weather: WeatherHud = {
        kind: wxModel.kind,
        label: wxModel.label,
        shortLabel: wxModel.shortLabel,
        intensity: wxModel.intensity,
        severe: wxModel.severe,
      };
      for (const ev of events) {
        const tag = `${w}x${h}/${kind}/${ev.id}`;
        const view = buildWeatherStressHudView({ weather, worldEvent: ev, boss });
        const parts = hudParts(ui, view);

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
        }

        const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
        const weatherNode = byId('weather');
        const boss0 = byId('boss.0');
        const worldEvent = byId('world-event');
        const trackerNode = byId('tracker');
        const crewNode = byId('crew');
        const lookNode = byId('look');
        const heldChips = parts.filter((p) => p.id?.startsWith('held.'));
        const hotbarNode = byId('hotbar');
        const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w >= 182);
        const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);

        assert.ok(weatherNode, `${tag}: weather node exists`);
        assert.equal(weatherNode.h, 12, `${tag}: weather chip height is 12`);
        assert.ok(boss0, `${tag}: boss.0 node exists`);
        assert.ok(worldEvent, `${tag}: world-event node exists`);
        assert.ok(crewNode, `${tag}: crew node exists`);
        assert.ok(compassNode, `${tag}: compass node exists`);
        assert.ok(statusNodes.length >= 4, `${tag}: status frames exist`);

        // Weather chip must paint non-zero pixels on its own
        const wxSurf = new GridSurface(w, h);
        paintTree(weatherNode, wxSurf);
        assert.ok(countPaintedPixels(wxSurf) > 0, `${tag}: weather chip paints non-zero pixels`);

        // Weather chip has ZERO overlap with Boss Bar, World Event, Tracker, Crew, Compass, Held Chips, Look, Hotbar & Status Frames
        const peers: [string, Node | undefined][] = [
          ['boss.0', boss0],
          ['world-event', worldEvent],
          ['tracker', trackerNode],
          ['crew', crewNode],
          ['compass', compassNode],
          ['look', lookNode],
          ['hotbar', hotbarNode],
          ...heldChips.map((c, i): [string, Node] => [c.id || `held.${i}`, c]),
          ...statusNodes.map((s, i): [string, Node] => [`status.${i}`, s]),
        ];
        for (const [peerName, peer] of peers) {
          if (!peer) continue;
          if (rectsOverlap(weatherNode, peer)) {
            violations.push(
              `${tag}: weather (${weatherNode.x},${weatherNode.y},${weatherNode.w}x${weatherNode.h}) overlaps ${peerName} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
            );
          }
        }

        // Full HUD paints cleanly with non-zero pixels
        const fullSurf = new GridSurface(w, h);
        paintTree({ x: 0, y: 0, w, h, kids: parts }, fullSurf);
        assert.ok(countPaintedPixels(fullSurf) > 0, `${tag}: full HUD paints non-zero pixels`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Active Weather HUD layout violations found:\n${violations.join('\n')}`,
  );
});
