// Milestone C11 QA Tests:
// 1. Milestones Progression Model (milestonesModel: 24 milestones across 4 categories, Starter 0/24 Bronze,
//    Mid-game Silver/Gold with partial cur/max progress, Endgame 24/24 Mythic including Kāla-Nāsa & 13 Trophies,
//    all 5 filter groups, and strict pixel-font safety)
// 2. Pinned Craft Model & Store (getPinnedRecipeId, setPinnedRecipeId, togglePinnedRecipeId, getPinnedRecipeRev,
//    pinnedCraftModel live inventory counting & #tag matching, and hudModel forwarding/override)
// 3. Interactive Journal Milestones Spread + Recipe Pin Toggle Audit across 320x240 & 480x270
//    (SECTIONS===5, AWAKENING_SPREADS===7, Crew <-> Build <-> Feats switching, 5 category chips, scroll,
//    row selection, keyboard nav, Recipe Codex rcp.pin toggle, zero overlaps, zero bounds violations, zero tofu)
// 4. HUD Pinned Craft Chip Zero-Overlap Audit across ALL 4 viewports (320x240, 400x240, 427x240, 480x270)
//    with missing-mats & Ready-to-craft states alongside Compass Pips, Weather, Boss Bar + Posture,
//    World Event, Victory Card, Crew, Chat, Tracker, Flasks, Combat Callout, Held, Feed, and Hotbar
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { NPCS } from '../../src/data/npcs';
import type { WeatherKind } from '../../src/data/weather';
import { Inventory } from '../../src/sim/inventory';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { COMPASS_W, type CompassMark, nightW } from '../../src/ui/kit/parts/plates';
import { layout } from '../../src/ui/kit/scale';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  type CrewMode,
  type CrewPageView,
  type GuideMode,
  type JournalView,
  type JournalWords,
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  type LoadoutSpreadView,
  type LoadoutSpreadWords,
} from '../../src/ui/kit/screens/books/loadout';
import {
  MILESTONE_GROUP_KEYS,
  MILESTONE_LIST_VISIBLE,
  type MilestoneRowView,
  type MilestonesSpreadView,
  type MilestonesSpreadWords,
} from '../../src/ui/kit/screens/books/milestones';
import {
  type RecipeCodexView,
  type RecipeGuideCategory,
  type RecipeGuideWords,
  RECIPE_LIST_VISIBLE,
} from '../../src/ui/kit/screens/books/recipes';
import {
  type CombatCalloutHud,
  type HudBar,
  type HudView,
  type PinnedCraftHud,
  type VictoryCardHud,
  type WeatherHud,
  type WorldEventHud,
  hudParts,
  hudScreen,
} from '../../src/ui/kit/screens/play/hudview';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  combatCalloutModel,
  hudModel,
  weatherHudModel,
} from '../../src/ui/models/hud';
import {
  MILESTONE_CATEGORIES,
  MILESTONE_GROUPS,
  type MilestoneCategory,
  type MilestoneEntry,
  type MilestoneGroup,
  type MilestonesInput,
  type MilestonesModel,
  milestonesModel,
} from '../../src/ui/models/milestones';
import {
  type PinnedCraftModel,
  getPinnedRecipeId,
  getPinnedRecipeRev,
  pinnedCraftModel,
  recipeCodexModel,
  setPinnedRecipeId,
  togglePinnedRecipeId,
} from '../../src/ui/models/recipeCodex';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import { victoryCardModel } from '../../src/ui/models/victoryCard';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const LIVE_HOVER: Live = { hover: true, down: false, focus: false, t: 1.5 };
const PAGE_W = PAGE_TEXT.w;
const PAGE_H = PAGE_BOTTOM - PAGE_TEXT.top;

const ALL_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [400, 240],
  [427, 240],
  [480, 270],
];

const BOOK_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [480, 270],
];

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

function keyEv(key: string): KeyEv {
  return { key, code: key, shift: false, ctrl: false, alt: false, repeat: false };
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
 * ASCII + Ā ā ī ū only, zero ś / … / ·, zero tofu glyphs.
 */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in "${text}"`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in "${text}"`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in "${text}"`);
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

const MACHINE_FIELDS = new Set([
  'id',
  'key',
  'outKey',
  'category',
  'activeGroup',
  'medal',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertModelPixelFontSafe(value, path, TEXT);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertAllDisplayStringsSafe(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assertAllDisplayStringsSafe(v, `${path}.${k}`, k);
    }
  }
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

function extractBookPages(screen: Node): { left: Node[]; right: Node[] } {
  const bk = screen.kids?.find((k) => k.id === 'jr.book');
  assert.ok(bk, 'journalScreen contains jr.book');
  const leftBox = bk.kids?.find(
    (k) => k.x === PAGE_TEXT.left && k.y === PAGE_TEXT.top && k.w === PAGE_W && k.h === PAGE_H,
  );
  const rightBox = bk.kids?.find(
    (k) => k.x === PAGE_TEXT.right && k.y === PAGE_TEXT.top && k.w === PAGE_W && k.h === PAGE_H,
  );
  assert.ok(leftBox, 'jr.book contains left page container');
  assert.ok(rightBox, 'jr.book contains right page container');
  return { left: leftBox.kids ?? [], right: rightBox.kids ?? [] };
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

function buildMidgameProfile(): MilestonesInput {
  const inv = new Inventory();
  inv.slots[0] = { k: 'ashen_katana', n: 1, t: 3 };
  inv.acc[0] = { k: 'dune_wings', n: 1 };
  inv.acc[1] = { k: 'duelists_sigil', n: 1 };

  const rpg = new RpgMirror();
  rpg.pylons = [[0, 24, 64, -12]];
  rpg.landmarks = [['seam_catacomb', 0, 120, -40]];
  rpg.town = {
    rank: 3,
    score: 12,
    housed: 4,
    bosses: 4,
    acts: 2,
    aura: 3,
    freeCharges: 2,
    hub: [12, 64, -8],
    bounties: [],
  };

  const flags = new Set([
    'bed:set',
    'dim:1',
    'dim:2',
    'dungeon:clear',
    'craft:anvil',
    'npc:wayfinder',
    'npc:provisioner',
    'npc:smith',
    'npc:apothecary',
    'notch:h.1',
    'notch:h.2',
    'town:rank.2',
    'town:rank.3',
    'boss:1',
    'boss:2',
    'boss:3',
    'boss:4',
    'cx:elder_shade.kill',
    'cx:elder_lurker.kill',
    'trial:clear:grove',
    'trial_grade:grove:gold',
  ]);

  return {
    flags,
    inv,
    rpg,
    playerLevel: 18,
    dim: 0,
    hasBed: true,
    activeGroup: 'all',
  };
}

function buildEndgameProfile(): MilestonesInput {
  const inv = new Inventory();
  inv.slots[0] = { k: 'solstice_lance', n: 1, t: 5 };
  inv.acc[0] = { k: 'solar_cairn_wings', n: 1 };
  inv.acc[1] = { k: 'blood_chalice', n: 1 };

  const rpg = new RpgMirror();
  rpg.pylons = [[0, 24, 64, -12], [2, 10, 90, 10]];
  rpg.landmarks = [['seam_catacomb', 0, 120, -40]];
  rpg.town = {
    rank: 5,
    score: 36,
    housed: 8,
    bosses: 13,
    acts: 4,
    aura: 5,
    freeCharges: 5,
    hub: [12, 64, -8],
    bounties: [],
  };

  const flags = new Set([
    'bed:set',
    'dim:1',
    'dim:2',
    'dungeon:clear',
    'craft:anvil',
    'craft:town_pylon',
    'craft:leaf_glider',
    'temper:5',
    ...NPCS.map((n) => 'npc:' + n.key),
    'notch:h.1',
    'notch:h.2',
    'notch:h.3',
    'notch:h.4',
    'town:rank.2',
    'town:rank.3',
    'town:rank.4',
    'town:rank.5',
    'boss:1',
    'boss:2',
    'boss:3',
    'boss:4',
    'boss:5',
    'boss:6',
    'boss:7',
    'boss:8',
    'domain:moonsword',
    'domain:tempest',
    'domain:glacies',
    'domain:solar',
    'domain:void',
    'cx:elder_shade.kill',
    'cx:elder_lurker.kill',
    'cx:elder_knight.kill',
    'trial:clear:grove',
    'trial_grade:pantheon:mythic',
    'act:1',
    'act:2',
    'act:3',
    'act:4',
  ]);

  return {
    flags,
    inv,
    rpg,
    playerLevel: 50,
    dim: 2,
    hasBed: true,
    activeGroup: 'all',
  };
}

// ============================================================================
// 1. Milestones Progression Model (milestonesModel)
// ============================================================================

test('milestonesModel evaluates all 24 milestones across Starter, Mid-game, and Endgame profiles with medals, filters & strict pixel-font safety', () => {
  assert.deepEqual([...MILESTONE_CATEGORIES], ['explorer', 'artisan', 'slayer', 'ascendant']);
  assert.deepEqual([...MILESTONE_GROUPS], ['all', 'explorer', 'artisan', 'slayer', 'ascendant']);
  assert.deepEqual([...MILESTONE_GROUP_KEYS], ['all', 'explorer', 'artisan', 'slayer', 'ascendant']);

  // 1a. Starter profile
  const starter: MilestonesModel = milestonesModel({
    flags: new Set<string>(),
    inv: new Inventory(),
    rpg: null,
    playerLevel: 1,
    dim: 0,
    hasBed: false,
    activeGroup: 'all',
  });

  assert.equal(starter.total, 24, 'total is 24 milestones');
  assert.equal(starter.all.length, 24, 'all contains 24 milestones');
  assert.equal(starter.entries.length, 24, 'all group shows 24 milestones');
  assert.equal(starter.completed, 0, 'starter has 0 completed milestones');
  assert.equal(starter.completionPct, 0, 'starter completionPct is 0');
  assert.equal(starter.medal, 'bronze', 'starter medal is bronze');
  assert.ok(starter.nextRecommended !== null, 'starter exposes nextRecommended');
  assert.equal(starter.nextRecommended.done, false);
  assert.equal(starter.categories.length, 4);
  for (const cat of starter.categories) {
    assert.equal(cat.total, 6, `category ${cat.id} has 6 milestones`);
    assert.equal(cat.done, 0, `starter category ${cat.id} has 0 done`);
  }

  // 1b. Mid-game profile (~50% complete -> silver; also verify gold tier >= 60%)
  const midInput = buildMidgameProfile();
  const mid: MilestonesModel = milestonesModel(midInput);
  const midById = new Map<string, MilestoneEntry>(mid.all.map((e) => [e.id, e]));

  assert.equal(mid.total, 24);
  assert.equal(mid.completed, 11, 'mid-game profile completes 11/24 milestones (46%)');
  assert.equal(mid.completionPct, Math.round((11 / 24) * 100));
  assert.equal(mid.medal, 'silver', '46% completion earns silver medal');
  assert.ok(mid.nextRecommended !== null, 'mid-game has nextRecommended');
  assert.equal(mid.nextRecommended.done, false);

  // Verify partial cur/max progress on multi-step milestones
  assert.deepEqual([midById.get('exp_all_townsfolk')?.cur, midById.get('exp_all_townsfolk')?.max], [4, 8]);
  assert.deepEqual([midById.get('art_temper_master')?.cur, midById.get('art_temper_master')?.max], [3, 5]);
  assert.deepEqual([midById.get('art_standing_peak')?.cur, midById.get('art_standing_peak')?.max], [2, 4]);
  assert.deepEqual([midById.get('art_town_citadel')?.cur, midById.get('art_town_citadel')?.max], [3, 5]);
  assert.deepEqual([midById.get('sly_story_four')?.cur, midById.get('sly_story_four')?.max], [4, 4]);
  assert.equal(midById.get('sly_story_four')?.done, true);
  assert.deepEqual([midById.get('sly_all_eight')?.cur, midById.get('sly_all_eight')?.max], [4, 8]);
  assert.equal(midById.get('sly_all_eight')?.done, false);
  assert.deepEqual([midById.get('sly_elder_hunter')?.cur, midById.get('sly_elder_hunter')?.max], [2, 3]);
  assert.deepEqual([midById.get('asc_level_30')?.cur, midById.get('asc_level_30')?.max], [18, 30]);

  // Verify Gold medal tier (>= 60%, < 90%): add 4 more completions -> 15/24 = 63%
  const goldFlags = new Set(midInput.flags);
  goldFlags.add('cx:elder_knight.kill');
  goldFlags.add('trial_grade:grove:mythic');
  goldFlags.add('notch:h.3');
  goldFlags.add('notch:h.4');
  const goldModel = milestonesModel({
    ...midInput,
    flags: goldFlags,
    playerLevel: 32,
  });
  assert.equal(goldModel.completed, 15);
  assert.equal(goldModel.completionPct, 63);
  assert.equal(goldModel.medal, 'gold', '63% completion earns gold medal');

  // 1c. Endgame profile (all 24 complete -> Mythic)
  const endgameInput = buildEndgameProfile();
  const endgame: MilestonesModel = milestonesModel(endgameInput);
  assert.equal(endgame.total, 24);
  assert.equal(endgame.completed, 24, 'endgame completes all 24 milestones');
  assert.equal(endgame.completionPct, 100, 'endgame completionPct is 100');
  assert.equal(endgame.medal, 'mythic', 'endgame medal is mythic');
  assert.equal(endgame.nextRecommended, null, 'endgame nextRecommended is null');
  for (const cat of endgame.categories) {
    assert.equal(cat.done, 6, `endgame category ${cat.id} has 6/6 done`);
    assert.equal(cat.total, 6);
  }
  const voidEntry = endgame.all.find((e) => e.id === 'asc_void_vanquished');
  assert.ok(voidEntry && voidEntry.done && voidEntry.cur === 1 && voidEntry.max === 1, 'Kāla-Nāsa vanquished milestone completed');
  const trophiesEntry = endgame.all.find((e) => e.id === 'asc_full_trophies');
  assert.ok(trophiesEntry && trophiesEntry.done && trophiesEntry.cur === 13 && trophiesEntry.max === 13, '13 Trophies milestone completed');

  // 1d. All 5 filter groups
  for (const grp of MILESTONE_GROUPS) {
    const filtered = milestonesModel({ ...midInput, activeGroup: grp });
    assert.equal(filtered.activeGroup, grp);
    if (grp === 'all') {
      assert.equal(filtered.entries.length, 24);
    } else {
      assert.equal(filtered.entries.length, 6, `group ${grp} has exactly 6 entries`);
      assert.ok(
        filtered.entries.every((e) => e.category === grp),
        `group ${grp} contains only matching entries`,
      );
    }
  }

  // 1e. Strict pixel-font safety across every display string
  assertAllDisplayStringsSafe(starter, 'milestonesModel(starter)');
  assertAllDisplayStringsSafe(mid, 'milestonesModel(mid)');
  assertAllDisplayStringsSafe(endgame, 'milestonesModel(endgame)');
  for (const m of [starter, mid, endgame]) {
    assertModelPixelFontSafe(m.medalLabel, `milestones.${m.medal}.medalLabel`);
    for (const e of m.all) {
      assertModelPixelFontSafe(e.title, `milestones.${e.id}.title`);
      assertModelPixelFontSafe(e.description, `milestones.${e.id}.description`);
      assertModelPixelFontSafe(e.tip, `milestones.${e.id}.tip`);
      assertModelPixelFontSafe(e.progressText, `milestones.${e.id}.progressText`);
      for (const st of e.steps) {
        assertModelPixelFontSafe(st.label, `milestones.${e.id}.step`);
      }
    }
  }
});

// ============================================================================
// 2. Pinned Craft Model & Store (pinnedCraftModel, togglePinnedRecipeId, hudModel)
// ============================================================================

test('pinnedCraftModel, pin store rev tracking, live inventory counting & hudModel forwarding', () => {
  // Ensure clean starting state
  setPinnedRecipeId(null);
  assert.equal(getPinnedRecipeId(), null);

  const rev0 = getPinnedRecipeRev();

  // Pinning increments rev
  setPinnedRecipeId('starfall_blade');
  assert.equal(getPinnedRecipeId(), 'starfall_blade');
  assert.equal(getPinnedRecipeRev(), rev0 + 1, 'setting new pin increments rev');

  // Re-setting the exact same pin does not increment rev
  setPinnedRecipeId('starfall_blade');
  assert.equal(getPinnedRecipeRev(), rev0 + 1, 'no-op setPinnedRecipeId preserves rev');

  // Switching pin via togglePinnedRecipeId
  const switched = togglePinnedRecipeId('solstice_lance');
  assert.equal(switched, 'solstice_lance');
  assert.equal(getPinnedRecipeId(), 'solstice_lance');
  assert.equal(getPinnedRecipeRev(), rev0 + 2, 'switching pin increments rev');

  // Toggling active pin clears it
  const cleared = togglePinnedRecipeId('solstice_lance');
  assert.equal(cleared, null);
  assert.equal(getPinnedRecipeId(), null);
  assert.equal(getPinnedRecipeRev(), rev0 + 3, 'unpinning increments rev');

  // Null / unknown recipe returns null
  assert.equal(pinnedCraftModel(null, null), null);
  assert.equal(pinnedCraftModel(null, 'nonexistent_item_xyz'), null);

  // Live inventory counting: starfall_blade needs star_shard x3, aether_bar x4, gold_bar x2
  const inv = new Inventory();
  inv.add({ k: 'star_shard', n: 1 });
  inv.add({ k: 'aether_bar', n: 4 });

  const missingModel: PinnedCraftModel | null = pinnedCraftModel(inv, 'starfall_blade');
  assert.ok(missingModel, 'pinnedCraftModel resolves starfall_blade');
  assert.equal(missingModel.outKey, 'starfall_blade');
  assert.equal(missingModel.canCraft, false, 'missing mats yields canCraft === false');
  assert.equal(missingModel.metCount, 1, '1 of 3 ingredients met (aether_bar)');
  assert.equal(missingModel.totalCount, 3, '3 total ingredients');
  assert.ok(missingModel.nextMissing !== null, 'nextMissing populated when incomplete');
  assert.equal(missingModel.nextMissing.key, 'star_shard');
  assert.equal(missingModel.nextMissing.have, 1);
  assert.equal(missingModel.nextMissing.need, 3);
  assert.equal(missingModel.nextMissing.enough, false);

  // Add remaining mats -> canCraft flips to true
  inv.add({ k: 'star_shard', n: 2 });
  inv.add({ k: 'gold_bar', n: 2 });

  const readyModel: PinnedCraftModel | null = pinnedCraftModel(inv, 'starfall_blade');
  assert.ok(readyModel);
  assert.equal(readyModel.canCraft, true, 'all mats present yields canCraft === true');
  assert.equal(readyModel.metCount, readyModel.totalCount);
  assert.equal(readyModel.nextMissing, null, 'nextMissing is null when ready to craft');

  // Tag-based recipe counting (#log in leaf_glider)
  const tagInv = new Inventory();
  tagInv.add({ k: 'oak_log', n: 2 });
  tagInv.add({ k: 'fiber', n: 3 });
  tagInv.add({ k: 'feather', n: 4 });
  const gliderPin = pinnedCraftModel(tagInv, 'leaf_glider');
  assert.ok(gliderPin && gliderPin.canCraft, 'tag ingredient #log counts oak_log for pinned craft');

  // Strict pixel-font safety on pinnedCraftModel strings
  assertAllDisplayStringsSafe(missingModel, 'pinnedCraftModel(missing)');
  assertAllDisplayStringsSafe(readyModel, 'pinnedCraftModel(ready)');

  // hudModel forwarding (computed from inv + pinnedRecipeId AND explicit override)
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
    dim: 0,
    boss: null,
  };

  const hmComputed = hudModel({
    ...baseHudInput,
    inv,
    pinnedRecipeId: 'starfall_blade',
  });
  assert.ok(hmComputed.pinnedCraft !== null, 'hudModel computes pinnedCraft from inv + pinnedRecipeId');
  assert.equal(hmComputed.pinnedCraft.outKey, 'starfall_blade');
  assert.equal(hmComputed.pinnedCraft.canCraft, true);

  const hmOverride = hudModel({
    ...baseHudInput,
    inv,
    pinnedRecipeId: 'starfall_blade',
    pinnedCraft: missingModel,
  });
  assert.equal(hmOverride.pinnedCraft, missingModel, 'hudModel honors explicit pinnedCraft override');

  const hmNullOverride = hudModel({
    ...baseHudInput,
    inv,
    pinnedRecipeId: 'starfall_blade',
    pinnedCraft: null,
  });
  assert.equal(hmNullOverride.pinnedCraft, null, 'hudModel honors explicit null pinnedCraft override');

  setPinnedRecipeId(null);
});

// ============================================================================
// 3. Interactive Journal Milestones Spread + Recipe Pin Toggle Audit
// ============================================================================

const CATEGORY_LABELS: Readonly<Record<MilestoneCategory, string>> = {
  explorer: 'Explorer',
  artisan: 'Artisan',
  slayer: 'Slayer',
  ascendant: 'Ascendant',
};

const MEDAL_LABELS: Readonly<Record<'bronze' | 'silver' | 'gold' | 'mythic', string>> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  mythic: 'Mythic',
};

const MILESTONES_WORDS: MilestonesSpreadWords = {
  title: 'Feats',
  crewTab: 'Crew',
  buildTab: 'Build',
  milestonesTab: 'Feats',
  groupLabels: {
    all: 'All',
    explorer: 'Explore',
    artisan: 'Artisan',
    slayer: 'Slayer',
    ascendant: 'Ascend',
  },
  reqHead: 'Requirements',
  nextHead: 'Next Goal',
  allDoneText: 'All 24 Milestones Completed!',
  emptyText: 'No milestones in this filter.',
};

const LOADOUT_WORDS: LoadoutSpreadWords = {
  title: 'Build',
  crewTab: 'Crew',
  buildTab: 'Build',
  milestonesTab: 'Feats',
  noWeapon: 'No Weapon',
  noArmor: 'No Armor Set',
  noWing: 'No Wings',
  noRelics: 'No Relics Equipped',
  relicsHead: 'Relics',
  statsHead: 'Combat Stats',
  flasksHead: 'Active Flasks',
  trophiesHead: 'Trophy Auras',
  noTrophies: 'No boss trophies yet.',
  trialsHead: 'Crucible Trials',
  atkLabel: 'ATK',
  defLabel: 'DEF',
  critLabel: 'CRIT',
  spdLabel: 'SPD',
  resLabel: 'RES',
  hpLabel: 'HP',
  levelTag: 'Lv',
};

const RECIPE_WORDS: RecipeGuideWords = {
  title: 'Recipes',
  tasksTab: 'Tasks',
  recipesTab: 'Recipes',
  bestiaryTab: 'Beasts',
  readyFilter: 'Ready',
  stationLabel: 'Station',
  readyTag: 'Ready',
  missingTag: 'Missing',
  ingredientsHead: 'Ingredients',
  packHead: 'Pack',
  sourceHead: 'Source: {item}',
  sourceFallback: 'Found across the realms.',
  emptyReady: 'No craftable recipes yet.',
  moreAbove: 'Scroll up',
  moreBelow: 'Scroll down',
  pinLabel: 'Pin',
  unpinLabel: 'Unpin',
  cats: {
    weapons: 'Weapons',
    hero_armor: 'Hero Armor',
    wings_mobility: 'Wings & Mobility',
    flasks_alchemy: 'Flasks & Alchemy',
    relics_stations: 'Relics & Stations',
  },
  catShort: {
    weapons: 'Weapons',
    hero_armor: 'Armor',
    wings_mobility: 'Wings',
    flasks_alchemy: 'Flasks',
    relics_stations: 'Relics',
  },
};

const JOURNAL_WORDS: JournalWords = {
  tabs: ['Guide', 'Awakening', 'Asked', 'Standing', 'Crew'],
  asked: 'Asked',
  open: null,
  none: 'Nothing asked yet.',
  tonight: 'Tonight',
  standing: 'Standing',
  raised: 'Raised by',
  lowered: 'Lowered by',
  opens: 'Opens',
  crew: 'Crew',
  level: 'Lv',
  away: 'away',
  worn: 'Worn',
  said: 'Said',
  skills: 'Skills',
};

const SAMPLE_CREW: CrewPageView[] = [
  {
    seat: 1,
    name: 'Wren',
    self: true,
    online: true,
    right: '36',
    lines: [
      { text: 'Lv 36 Warden', c: 'ink' },
      { text: 'The Living Ground', c: 'ink.faded' },
    ],
    where: 'Living Ground',
    worn: [null, null, null, null, null],
    wornNames: 'Eclipse Duelist Set',
    trees: [],
    body: {
      head: ['ember.lt', 'ember', 'ember.dk'],
      body: ['arm.lt', 'arm', 'arm.dk'],
      legs: ['clay.lt', 'clay.face', 'clay.sh'],
    },
  },
];

function toMilestoneRows(entries: readonly MilestoneEntry[]): MilestoneRowView[] {
  return entries.map((e) => ({
    id: e.id,
    category: e.category,
    categoryLabel: CATEGORY_LABELS[e.category],
    title: e.id === 'asc_void_vanquished' ? 'Kāla-Nāsa Vanquished' : e.title,
    description: e.description,
    tip: e.tip,
    current: e.cur,
    target: e.max,
    frac: e.frac,
    done: e.done,
    progressText: e.done ? 'DONE' : e.progressText,
    steps: e.steps.map((st) => ({ label: st.label, done: st.done })),
  }));
}

function createInteractiveC11Journal(input: MilestonesInput, inv: Inventory) {
  const state = {
    section: 'crew' as 'crew' | 'guide',
    crewMode: 'crew' as CrewMode,
    guideMode: 'recipes' as GuideMode,
    activeGroup: 'all' as MilestoneGroup,
    msRowIdx: 0,
    msScroll: 0,
    rcpCategory: 'weapons' as RecipeGuideCategory,
    rcpOnlyReady: false,
    rcpRow: 0,
    rcpScroll: 0,
    rcpIngIdx: 0,
  };

  const buildView = (): JournalView => {
    const msModel = milestonesModel({ ...input, activeGroup: state.activeGroup });
    const msRows = toMilestoneRows(msModel.entries);
    const maxMsScroll = Math.max(0, msRows.length - MILESTONE_LIST_VISIBLE);
    state.msScroll = Math.max(0, Math.min(maxMsScroll, state.msScroll));
    state.msRowIdx = msRows.length ? Math.max(0, Math.min(msRows.length - 1, state.msRowIdx)) : 0;

    const milestones: MilestonesSpreadView = {
      activeGroup: msModel.activeGroup,
      rows: msRows,
      rowIdx: state.msRowIdx,
      scroll: state.msScroll,
      tallyText: `${msModel.completed}/${msModel.total} (${msModel.completionPct}%)`,
      completionPct: msModel.completionPct,
      medal: msModel.medal,
      medalLabel: MEDAL_LABELS[msModel.medal],
      nextTitle: msModel.nextRecommended ? msModel.nextRecommended.title : '',
      nextProgress: msModel.nextRecommended ? msModel.nextRecommended.progressText : '',
      allDone: msModel.nextRecommended === null,
      words: MILESTONES_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onBuildMode: () => {
        state.crewMode = 'build';
      },
      onGroup: (grp) => {
        state.activeGroup = grp;
        state.msRowIdx = 0;
        state.msScroll = 0;
      },
      onRow: (i) => {
        state.msRowIdx = Math.max(0, Math.min(Math.max(0, msRows.length - 1), i));
        if (state.msRowIdx < state.msScroll) state.msScroll = state.msRowIdx;
        else if (state.msRowIdx >= state.msScroll + MILESTONE_LIST_VISIBLE) {
          state.msScroll = state.msRowIdx - MILESTONE_LIST_VISIBLE + 1;
        }
      },
      onScroll: (d) => {
        state.msScroll = Math.max(0, Math.min(maxMsScroll, state.msScroll + d));
      },
    };

    const loadout: LoadoutSpreadView = {
      weapon: { key: 'solstice_lance', name: 'Solstice Lance', temperTag: '+5', temperLevel: 5, subLine: 'Star-Forged Polearm' },
      armor: { iconKey: 'duelist_1', name: 'Eclipse Duelist', countText: '3/3', active: true, bonusLine: '+18% Crit + Parry' },
      wing: { key: 'solar_cairn_wings', name: 'Solar Cairn Wings', tierTag: 'T6', subLine: 'Apex Flight' },
      relics: [{ slot: 0, key: 'blood_chalice', name: 'Blood Chalice', rarity: 5 }],
      relicIdx: 0,
      onRelic: () => {},
      stats: { atk: '94', def: '56', crit: '34%', spd: '128%', res: '115%', hp: '220', levelText: 'Lv 50' },
      flasks: FLASK_BUFF_KEYS.map((fk) => ({
        key: fk,
        tag: FLASK_META[fk].tag,
        name: fk,
        accent: FLASK_META[fk].accent,
        active: true,
        timeText: '1:20',
      })),
      flaskTally: '6/6',
      trophies: { count: 10, total: 13, tallyText: '10/13', auraSummary: '+12% ATK, +10% DEF', hasAuras: true },
      trials: {
        rows: [
          { key: 'grove', name: 'Grove', bossRush: false, cleared: true, grade: 'S', clearsText: '3x', accent: 'growth' },
        ],
        tallyText: '1/5',
        selectedIdx: 0,
        onTrial: () => {},
      },
      words: LOADOUT_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onMilestonesMode: () => {
        state.crewMode = 'milestones';
      },
    };

    const codex = recipeCodexModel(inv, { category: state.rcpCategory, onlyCraftable: state.rcpOnlyReady });
    const counts = Object.fromEntries(
      codex.categories.map((c) => [c.id, { total: c.total, craftable: c.craftable }]),
    ) as Record<RecipeGuideCategory, { total: number; craftable: number }>;
    const maxRcpScroll = Math.max(0, codex.entries.length - RECIPE_LIST_VISIBLE);
    state.rcpScroll = Math.max(0, Math.min(maxRcpScroll, state.rcpScroll));
    state.rcpRow = codex.entries.length ? Math.max(0, Math.min(codex.entries.length - 1, state.rcpRow)) : 0;

    const recipes: RecipeCodexView = {
      category: state.rcpCategory,
      onlyReady: state.rcpOnlyReady,
      row: state.rcpRow,
      scroll: state.rcpScroll,
      ingIdx: state.rcpIngIdx,
      counts,
      items: codex.entries,
      words: RECIPE_WORDS,
      pinnedRecipeId: getPinnedRecipeId(),
      onCategory: (cat) => {
        state.rcpCategory = cat;
        state.rcpRow = 0;
        state.rcpScroll = 0;
        state.rcpIngIdx = 0;
      },
      onToggleReady: () => {
        state.rcpOnlyReady = !state.rcpOnlyReady;
        state.rcpRow = 0;
        state.rcpScroll = 0;
      },
      onRow: (i) => {
        state.rcpRow = Math.max(0, Math.min(Math.max(0, codex.entries.length - 1), i));
        state.rcpIngIdx = 0;
      },
      onScroll: (d) => {
        state.rcpScroll = Math.max(0, Math.min(maxRcpScroll, state.rcpScroll + d));
      },
      onIngredient: (i) => {
        state.rcpIngIdx = i;
      },
      onTasksMode: () => {
        state.guideMode = 'tasks';
      },
      onTogglePin: (outKey) => {
        togglePinnedRecipeId(outKey);
      },
    };

    return {
      section: state.section,
      words: JOURNAL_WORDS,
      chapters: [
        {
          title: 'First Steps',
          steps: [
            { title: 'Kindle Hearth', state: 'done', hint: 'Light the town cairn.', said: null, count: null, where: null, gives: null },
          ],
        },
      ],
      chapter: 0,
      step: 0,
      guideMode: state.guideMode,
      onGuideMode: (mode) => {
        state.guideMode = mode;
      },
      recipes,
      tonight: [],
      asked: [],
      ask: 0,
      peoples: [],
      people: 0,
      crew: SAMPLE_CREW,
      member: 0,
      crewMode: state.crewMode,
      onCrewMode: (mode) => {
        state.crewMode = mode;
      },
      loadout,
      milestones,
      onSection: (sec) => {
        if (sec === 'crew' || sec === 'guide') state.section = sec;
      },
      onPage: () => {},
      onChoose: () => {},
    };
  };

  return { state, buildView };
}

test('Journal Milestones spread (Crew <-> Build <-> Feats) & Recipe Codex rcp.pin toggle pass strict bounds/overlap/tofu audits across 320x240 and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');

  setPinnedRecipeId(null);
  const violations: string[] = [];

  const auditBook = (view: JournalView, ui: Ui, w: number, h: number, tag: string): { screen: Node; nodes: AbsNode[] } => {
    const screen = journalScreen(view, ui);
    assert.equal(screen.w, w, `${tag}: screen width matches ${w}`);
    assert.equal(screen.h, h, `${tag}: screen height matches ${h}`);

    const pages = extractBookPages(screen);
    assert.ok(pages.left.length > 0, `${tag}: left page non-empty`);
    checkPageNodesBoundsAndOverlaps(pages.left, `${tag}/left`, violations);
    checkPageNodesBoundsAndOverlaps(pages.right, `${tag}/right`, violations);

    const surf = makeAuditingSurface(w, h, tag, violations);
    paintTree(screen, surf);
    assert.ok(countPaintedPixels(surf) > 0, `${tag}: journalScreen paints non-zero pixels`);

    const nodes = collectAbsNodes(screen);
    for (const an of nodes) {
      if (an.node.tip) {
        const tip = an.node.tip(LIVE_HOVER);
        if (tip) {
          for (const line of tip.lines) {
            if (line.text) {
              const bad = tokens(line.text, TEXT).filter((tk) => tk.g === TEXT.tofu);
              if (bad.length > 0) {
                violations.push(`${tag}/${an.id || 'tip'}: tooltip tofu in ${JSON.stringify(line.text)}`);
              }
            }
          }
        }
      }
    }
    return { screen, nodes };
  };

  const midInput = buildMidgameProfile();
  const inv = new Inventory();
  inv.add({ k: 'star_shard', n: 2 });
  inv.add({ k: 'aether_bar', n: 4 });

  for (const [w, h] of BOOK_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveC11Journal(midInput, inv);

    // 1. Crew <-> Build <-> Feats mode switching
    const crewAudit = auditBook(harness.buildView(), ui, w, h, `crew/${w}x${h}`);
    assert.ok(crewAudit.nodes.some((n) => n.id === 'jr.crew.build'), `${w}x${h}: Crew exposes jr.crew.build`);
    const toFeats = crewAudit.nodes.find((n) => n.id === 'jr.crew.milestones');
    assert.ok(toFeats, `${w}x${h}: Crew exposes jr.crew.milestones`);
    activateNode(toFeats.node);
    assert.equal(harness.state.crewMode, 'milestones');

    const featsAudit0 = auditBook(harness.buildView(), ui, w, h, `ms-all/${w}x${h}`);
    const msToBuild = featsAudit0.nodes.find((n) => n.id === 'ms.mode.build');
    assert.ok(msToBuild, `${w}x${h}: Feats exposes ms.mode.build`);
    assert.ok(featsAudit0.nodes.some((n) => n.id === 'ms.mode.crew'), `${w}x${h}: Feats exposes ms.mode.crew`);
    activateNode(msToBuild.node);
    assert.equal(harness.state.crewMode, 'build');

    const buildAudit = auditBook(harness.buildView(), ui, w, h, `build/${w}x${h}`);
    assert.ok(buildAudit.nodes.some((n) => n.id === 'bld.mode.crew'), `${w}x${h}: Build exposes bld.mode.crew`);
    const bldToFeats = buildAudit.nodes.find((n) => n.id === 'bld.mode.milestones');
    assert.ok(bldToFeats, `${w}x${h}: Build exposes bld.mode.milestones`);
    activateNode(bldToFeats.node);
    assert.equal(harness.state.crewMode, 'milestones');

    // Return to crew via ms.mode.crew then back to milestones
    const msToCrew = auditBook(harness.buildView(), ui, w, h, `ms-before-crew/${w}x${h}`)
      .nodes.find((n) => n.id === 'ms.mode.crew');
    assert.ok(msToCrew);
    activateNode(msToCrew.node);
    assert.equal(harness.state.crewMode, 'crew');
    activateNode(auditBook(harness.buildView(), ui, w, h, `crew-return/${w}x${h}`).nodes.find((n) => n.id === 'jr.crew.milestones')!.node);
    assert.equal(harness.state.crewMode, 'milestones');

    // 2. Scroll down & up on 'all' (24 rows > 5 visible)
    const scroll0 = auditBook(harness.buildView(), ui, w, h, `ms-scroll0/${w}x${h}`);
    const downBtn = scroll0.nodes.find((n) => n.id === 'ms.down');
    assert.ok(downBtn, `${w}x${h}: ms.down visible at scroll=0`);
    assert.equal(scroll0.nodes.some((n) => n.id === 'ms.up'), false, `${w}x${h}: ms.up hidden at scroll=0`);
    activateNode(downBtn.node);
    assert.equal(harness.state.msScroll, 1);

    const scroll1 = auditBook(harness.buildView(), ui, w, h, `ms-scroll1/${w}x${h}`);
    const upBtn = scroll1.nodes.find((n) => n.id === 'ms.up');
    assert.ok(upBtn, `${w}x${h}: ms.up visible at scroll=1`);
    activateNode(upBtn.node);
    assert.equal(harness.state.msScroll, 0);

    // 3. Click all 5 category chips & select rows in each
    for (const grp of MILESTONE_GROUP_KEYS) {
      const pre = auditBook(harness.buildView(), ui, w, h, `ms-pre-${grp}/${w}x${h}`);
      const chip = pre.nodes.find((n) => n.id === `ms.g.${grp}`);
      assert.ok(chip, `${w}x${h}: category chip ms.g.${grp} exists`);
      activateNode(chip.node);
      assert.equal(harness.state.activeGroup, grp);

      const post = auditBook(harness.buildView(), ui, w, h, `ms-grp-${grp}/${w}x${h}`);
      const rowNodes = post.nodes.filter((n) => n.id.startsWith('ms.row.'));
      assert.equal(rowNodes.length, MILESTONE_LIST_VISIBLE, `${w}x${h}/${grp}: 5 visible rows`);
      activateNode(rowNodes[rowNodes.length - 1].node);
      auditBook(harness.buildView(), ui, w, h, `ms-grp-${grp}-row4/${w}x${h}`);
    }

    // 4. Keyboard navigation (ArrowRight wraps ascendant -> all; ArrowDown advances row)
    const keyPre = auditBook(harness.buildView(), ui, w, h, `ms-key-pre/${w}x${h}`);
    keyPre.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.activeGroup, 'all', `${w}x${h}: ArrowRight wraps ascendant -> all`);
    const keyAfterR = auditBook(harness.buildView(), ui, w, h, `ms-key-right/${w}x${h}`);
    keyAfterR.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.msRowIdx, 1, `${w}x${h}: ArrowDown advances row to 1`);
    auditBook(harness.buildView(), ui, w, h, `ms-key-down/${w}x${h}`);

    // 5. Endgame Mythic 24/24 state renders cleanly (highlighting Kāla-Nāsa Vanquished)
    const endHarness = createInteractiveC11Journal(buildEndgameProfile(), inv);
    endHarness.state.crewMode = 'milestones';
    endHarness.state.activeGroup = 'ascendant';
    endHarness.state.msRowIdx = 4; // asc_void_vanquished
    auditBook(endHarness.buildView(), ui, w, h, `ms-endgame-asc/${w}x${h}`);

    // 6. Recipe Codex rcp.pin toggle audit
    setPinnedRecipeId(null);
    harness.state.section = 'guide';
    harness.state.guideMode = 'recipes';
    harness.state.rcpCategory = 'weapons';
    harness.state.rcpRow = 0;

    const rcpPre = auditBook(harness.buildView(), ui, w, h, `rcp-unpinned/${w}x${h}`);
    const pinBtn = rcpPre.nodes.find((n) => n.id === 'rcp.pin');
    assert.ok(pinBtn, `${w}x${h}: Recipe Codex exposes rcp.pin button`);
    assert.equal(getPinnedRecipeId(), null);

    // Click to pin
    activateNode(pinBtn.node);
    const firstPinned = getPinnedRecipeId();
    assert.ok(firstPinned !== null, `${w}x${h}: clicking rcp.pin pins selected recipe`);
    const rcpPinned = auditBook(harness.buildView(), ui, w, h, `rcp-pinned/${w}x${h}`);
    const unpinBtn = rcpPinned.nodes.find((n) => n.id === 'rcp.pin');
    assert.ok(unpinBtn);

    // Click again to unpin
    activateNode(unpinBtn.node);
    assert.equal(getPinnedRecipeId(), null, `${w}x${h}: clicking rcp.pin again unpins recipe`);
    auditBook(harness.buildView(), ui, w, h, `rcp-unpinned-after/${w}x${h}`);
  }

  setPinnedRecipeId(null);
  assert.deepEqual(
    violations,
    [],
    `Journal Milestones & Recipe Pin layout/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. HUD Pinned Craft Chip Zero-Overlap Audit across ALL 4 viewports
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
    headerLabel: 'Pinned',
  };
}

function buildPinnedHudView(opts: {
  pinnedCraft: PinnedCraftHud;
  weather: WeatherHud;
  worldEvent: WorldEventHud | null;
  bossBars: HudBar[];
  victoryCard: VictoryCardHud | null;
  combatCallout: CombatCalloutHud;
  night: { n: number; of: number } | null;
  withChat: boolean;
}): HudView {
  const marks: CompassMark[] = [
    { kind: 'boss', deg: 14 },
    { kind: 'event', deg: 344 },
    { kind: 'waystone', deg: 40 },
    { kind: 'waystone', deg: 320 },
    { kind: 'shrine', deg: 26 },
    { kind: 'shrine', deg: 334 },
    { kind: 'bed', deg: 56 },
    { kind: 'guide', deg: 356 },
    { kind: 'friend', seat: 1, deg: 306 },
  ];

  const states: HudView['states'] = FLASK_BUFF_KEYS.slice(0, 4).map((fk, idx) => ({
    icon: fk,
    good: true,
    seconds: 50 + idx * 16,
    accent: FLASK_META[fk].accent,
    tag: FLASK_META[fk].tag,
  }));

  return {
    hidden: false,
    compass: {
      heading: 0,
      marks,
      night: opts.night,
      place: 'The Living Ground',
    },
    bars: opts.bossBars,
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    combatCallout: opts.combatCallout,
    victoryCard: opts.victoryCard,
    pinnedCraft: opts.pinnedCraft,
    look: null,
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 44, life: 0.94, place: 'Living Ground', bars: 3 },
      { seat: 2, name: 'Taro', level: 42, life: 0.81, place: 'Living Ground', bars: 3 },
    ],
    states,
    tracker: {
      step: 'House Eight Townsfolk',
      have: '6 of 8',
      progress: { frac: 0.75, act: 3 },
    },
    toasts: [],
    banner: null,
    feed: [
      { text: '+2 Star Shard', c: 'cyan.lt', name: 'Star Shard', short: '+2 Star Shard' },
      { text: '+1 Aether Bar', c: 'ember.lt', name: 'Aether Bar', short: '+1 Aether Bar' },
    ],
    saved: null,
    chat: opts.withChat
      ? [{ from: 'Wren', seat: 1, text: 'Shrine spire spotted north' }]
      : null,
    entry: false,
    hit: 'none',
    held: { text: 'Solstice Lance +5', c: 'ember.hi' },
    defence: '56',
    lees: '4280',
    life: { now: 210, max: 220 },
    hunger: { now: 18, max: 20 },
    arm: { now: 95, max: 100 },
    level: '50',
    practice: 0.84,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.88, dash: 0.72, res: 1, skill: 1, skillCount: 4, concerto: 0.94 },
    marks: [],
  };
}

test('HUD Pinned Craft chip (missing mats & Ready to craft) renders with ZERO overlaps & ZERO tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  // Missing mats pinned recipe
  const missingInv = new Inventory();
  missingInv.add({ k: 'star_shard', n: 1 });
  missingInv.add({ k: 'aether_bar', n: 4 });
  const pinMissing = toPinnedHud(pinnedCraftModel(missingInv, 'starfall_blade')!);

  // Ready-to-craft pinned recipe
  const readyInv = new Inventory();
  readyInv.add({ k: 'star_shard', n: 3 });
  readyInv.add({ k: 'aether_bar', n: 4 });
  readyInv.add({ k: 'gold_bar', n: 2 });
  const pinReady = toPinnedHud(pinnedCraftModel(readyInv, 'starfall_blade')!);

  assert.equal(pinMissing.canCraft, false);
  assert.equal(pinReady.canCraft, true);

  const weatherKinds: readonly Exclude<WeatherKind, 'clear'>[] = ['storm', 'rift_squall'];
  const worldEvent: WorldEventHud = {
    id: 'astral_convergence',
    name: 'Astral Surge',
    progress: 0.35,
    remainingSec: 78,
    tag: '+25% Res',
  };
  const bossBarEntry: HudBar = {
    name: 'Kāla-Nāsa',
    f: 0.62,
    was: 0.7,
    phase: 1,
    phases: 3,
    rage: 0.65,
    posture: 0.58,
    staggered: false,
    domain: true,
    marks: [0.66, 0.33],
  };
  const callM = combatCalloutModel({ kind: 'parry', remaining: 0.84, combo: 3 })!;
  const callout: CombatCalloutHud = {
    kind: callM.kind,
    label: callM.label,
    shortLabel: callM.shortLabel,
    remaining: callM.remaining,
    combo: callM.combo,
  };
  const bossVictoryM = victoryCardModel({
    kind: 'boss',
    bossKey: 'b_void',
    kills: 2,
    durationSec: 134,
    remaining: 0.8,
  })!;
  const victoryCard: VictoryCardHud = {
    kind: bossVictoryM.kind,
    headerTag: bossVictoryM.headerTag,
    title: bossVictoryM.title,
    subtitle: bossVictoryM.subtitle,
    detailLine: bossVictoryM.detailLine,
    badge: bossVictoryM.badge,
    gradeLetter: bossVictoryM.gradeLetter,
    accent: bossVictoryM.accent,
    remaining: bossVictoryM.remaining,
  };

  const violations: string[] = [];

  const auditHudPass = (view: HudView, w: number, h: number, tag: string, night: { n: number; of: number } | null): void => {
    const ui = makeUi(w, h);
    const parts = hudParts(ui, view);
    const screen = hudScreen(view, ui);
    assert.equal(screen.w, w);
    assert.equal(screen.h, h);

    const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
    const pinNode = byId('pinned-craft');
    assert.ok(pinNode, `${tag}: pinned-craft node must be mounted`);

    if (w < 400) {
      assert.equal(pinNode.h, 28, `${tag}: narrow viewport renders compact pinned-craft (h=28)`);
    } else {
      assert.ok(pinNode.h > 28 && pinNode.h <= 38, `${tag}: wide viewport renders full pinned-craft (h=${pinNode.h})`);
    }

    const expectedCompassW = COMPASS_W + (night ? nightW(night) : 0);
    const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w === expectedCompassW);
    assert.ok(compassNode, `${tag}: compass node mounted`);

    // Verify integer on-stage bounds for EVERY HUD part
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

    // Strict ZERO overlaps for pinned-craft against EVERY sibling HUD node (no exceptions!)
    for (let i = 0; i < nonWashParts.length; i++) {
      const peer = nonWashParts[i];
      if (peer === pinNode || peer.w <= 0 || peer.h <= 0) continue;
      if (rectsOverlap(pinNode, peer)) {
        const peerLabel = peer.id || `anon#${i}(${peer.x},${peer.y},${peer.w}x${peer.h})`;
        violations.push(
          `${tag}: pinned-craft (${pinNode.x},${pinNode.y},${pinNode.w}x${pinNode.h}) overlaps ${peerLabel} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
        );
      }
    }

    // Full pairwise overlap check across all HUD elements
    for (let i = 0; i < nonWashParts.length; i++) {
      const a = nonWashParts[i];
      if (a.w <= 0 || a.h <= 0) continue;
      for (let j = i + 1; j < nonWashParts.length; j++) {
        const b = nonWashParts[j];
        if (b.w <= 0 || b.h <= 0) continue;
        // Pre-existing crew fixed 68px pad touches boss.0 left edge at 320px or night compartment at 400px (never exempts pinned-craft)
        const isPreExistingCrewPad =
          (a.id === 'crew' || b.id === 'crew') &&
          ((w === 320 && (a.id === 'boss.0' || b.id === 'boss.0')) ||
            (w === 400 && (a === compassNode || b === compassNode)));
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

    // Core sibling widgets mounted
    assert.ok(byId('weather'), `${tag}: weather chip mounted`);
    assert.ok(byId('combat-callout'), `${tag}: combat-callout mounted`);
    assert.ok(byId('held'), `${tag}: held item mounted`);
    assert.ok(byId('crew'), `${tag}: crew mounted`);
    assert.ok(byId('hotbar'), `${tag}: hotbar mounted`);
    if (view.bars.length) assert.ok(byId('boss.0'), `${tag}: boss.0 mounted`);
    if (view.worldEvent) assert.ok(byId('world-event'), `${tag}: world-event mounted`);
    if (view.victoryCard) assert.ok(byId('victory-card'), `${tag}: victory-card mounted`);
    const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);
    assert.ok(statusNodes.length >= 4, `${tag}: flask/status frames mounted`);

    // Paint onto auditing surface (zero tofu across TEXT & SMALL)
    const surf = makeAuditingSurface(w, h, `${tag}/paint`, violations);
    paintTree(screen, surf);
    assert.ok(countPaintedPixels(surf) > 0, `${tag}: HUD paints non-zero pixels`);
  };

  for (const [w, h] of ALL_VIEWPORTS) {
    for (const [pinTag, pin] of [['missing', pinMissing], ['ready', pinReady]] as const) {
      for (const wxKind of weatherKinds) {
        const wxM = weatherHudModel({ kind: wxKind, intensity: 0.9 })!;
        const weather: WeatherHud = {
          kind: wxM.kind,
          label: wxM.label,
          shortLabel: wxM.shortLabel,
          intensity: wxM.intensity,
          severe: wxM.severe,
        };

        // Pass A1: Boss Fight + World Event + Chat + Weather + Compass Pips + Pinned Craft
        const night = { n: 5, of: 8 };
        auditHudPass(
          buildPinnedHudView({
            pinnedCraft: pin,
            weather,
            worldEvent,
            bossBars: [bossBarEntry],
            victoryCard: null,
            combatCallout: callout,
            night,
            withChat: true,
          }),
          w,
          h,
          `${w}x${h}/${pinTag}/${wxKind}/boss`,
          night,
        );

        // Pass A2: Exploration (no boss) + World Event + Chat + Weather + Compass Pips + Pinned Craft
        auditHudPass(
          buildPinnedHudView({
            pinnedCraft: pin,
            weather,
            worldEvent,
            bossBars: [],
            victoryCard: null,
            combatCallout: callout,
            night,
            withChat: true,
          }),
          w,
          h,
          `${w}x${h}/${pinTag}/${wxKind}/explore`,
          night,
        );
      }

      // Pass B: Separate Victory Card celebration pass with Pinned Craft + Compass Pips + Weather + Crew + Chat
      const wxStorm = weatherHudModel({ kind: 'storm', intensity: 0.85 })!;
      auditHudPass(
        buildPinnedHudView({
          pinnedCraft: pin,
          weather: {
            kind: wxStorm.kind,
            label: wxStorm.label,
            shortLabel: wxStorm.shortLabel,
            intensity: wxStorm.intensity,
            severe: wxStorm.severe,
          },
          worldEvent: null,
          bossBars: [],
          victoryCard,
          combatCallout: callout,
          night: null,
          withChat: true,
        }),
        w,
        h,
        `${w}x${h}/${pinTag}/victory`,
        null,
      );
    }
  }

  assert.deepEqual(
    violations,
    [],
    `HUD Pinned Craft chip layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
