// Milestone C42 QA & Visual Audit Tests:
// 1. lanternTreesModel & celestialVortexesModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Celestial Lantern-Trees:
//    solar_sunbough_tree, glacial_frostwillow_tree, tempest_galebanyan_tree, nightlord_ashyew_tree;
//    exact aura radii 20m, 18m, 22m, 24m; all 4 Elemental Gravity-Vortex Combat Arts:
//    solar_corona_maelstrom, glacial_blizzard_gyre, tempest_cyclone_eye, nightlord_event_horizon;
//    exact vortex radii 7m, 6.5m, 8m, 8.5m; exact elements solar, frost, storm, void).
// 2. Halcyon 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/slumbering (0/4 bloomed, 0/4 mastered), full endgame (4/4 bloomed, 4/4 mastered,
//    focused lantern-tree + focused gravity-vortex), filtered single-item, starter empty filter
//    (bloomed when 0/4 + frost filter), endgame empty filter (slumbering when 4/4 + void filter),
//    empty vortex list (hl.vx.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Vortex Arts") and hl.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    hl.* nodes (hl.tab.*, hl.tf.*, hl.tr.*, hl.ef.*, hl.vx.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.halcyon
//    (GROVE) with zero overlap/truncation, switches to 'halcyon', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across tree filters, lantern-trees,
//    elemental vortex filters, gravity-vortex arts (select/toggle), and tab jumps
//    (atlas / beacon / eclipse / halcyon) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:hl_* catalog coverage:
//    every hl_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
//    double-spaces, zero [ui.books:...] fallback markers, and zero tofu in TEXT and SMALL faces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasText, textIds, tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import { measure } from '../../src/ui/kit/font/measure';
import { cut } from '../../src/ui/kit/font/wrap';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour, Ramp } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { NONE, type PixelMap } from '../../src/ui/kit/pixmap';
import { layout } from '../../src/ui/kit/scale';
import {
  type AtlasRealmGroup,
  type AtlasSpreadView,
  type AtlasSpreadWords,
  atlasPages,
} from '../../src/ui/kit/screens/books/atlas';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  CELESTIAL_VORTEX_KEYS,
  type HalcyonSpreadView,
  type HalcyonWords,
  LANTERN_TREE_KEYS,
  TREE_FILTER_KEYS,
  VORTEX_FILTER_KEYS,
  halcyonFocusId,
  halcyonLeftPage,
  halcyonPages,
  halcyonRightFocusId,
  halcyonRightPage,
} from '../../src/ui/kit/screens/books/halcyon';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  CELESTIAL_VORTEX_IDS,
  LANTERN_TREE_IDS,
  TREE_FILTERS,
  VORTEX_ELEMENT_FILTERS,
  celestialVortexesModel,
  getTreesVortexesRev,
  getTreesVortexesState,
  lanternTreesModel,
  normalizeCelestialVortexId,
  normalizeLanternTreeId,
  normalizeTreeFilter,
  normalizeVortexElementFilter,
  resetTreesVortexesState,
  selectCelestialVortex,
  selectLanternTree,
  setTreeFilter,
  setVortexFilter,
} from '../../src/ui/models/treesVortexesGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type LanternTreeId = (typeof LANTERN_TREE_IDS)[number];
type TreeFilter = (typeof TREE_FILTERS)[number];
type CelestialVortexId = (typeof CELESTIAL_VORTEX_IDS)[number];
type VortexElementFilter = (typeof VORTEX_ELEMENT_FILTERS)[number];
type LanternTreeKey = (typeof LANTERN_TREE_KEYS)[number];
type TreeFilterKey = (typeof TREE_FILTER_KEYS)[number];
type CelestialVortexKey = (typeof CELESTIAL_VORTEX_KEYS)[number];
type VortexFilterKey = (typeof VORTEX_FILTER_KEYS)[number];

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

interface RenderedTextDraw {
  nodeId: string;
  text: string;
  face: string;
  w: number;
  x: number;
  y: number;
}

interface RenderedMapDraw {
  nodeId: string;
  mapName: string;
  w: number;
  h: number;
  solidPixels: number;
  x: number;
  y: number;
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

function keyEv(key: string, shift = false): KeyEv {
  return { key, code: key, shift, ctrl: false, alt: false, repeat: false };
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

function countPaintedPixels(surf: GridSurface): number {
  let count = 0;
  for (let i = 0; i < surf.cells.length; i++) {
    if (surf.cells[i] !== WORLD) count++;
  }
  return count;
}

function countSolidMapCells(pm: PixelMap): number {
  let count = 0;
  for (let i = 0; i < pm.cells.length; i++) {
    if (pm.cells[i] !== NONE) count++;
  }
  return count;
}

function firstCatalogText(keys: readonly string[], fallback: string): string {
  for (const key of keys) {
    if (hasText(key)) return tx(key);
  }
  return fallback;
}

/**
 * Strict pixel-font safety check for Celestial Lantern-Trees & Elemental Gravity-Vortex Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (halcyon.ts folds macrons via NFD).
 */
function assertHalcyonPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('#'), `${label}: forbidden hash glyph "#" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('°'), `${label}: forbidden degree glyph "°" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('!'), `${label}: forbidden exclamation glyph "!" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('  '), `${label}: forbidden double space in ${JSON.stringify(text)}`);
  assert.ok(
    !text.includes('[ui.books:'),
    `${label}: unresolved fallback marker in ${JSON.stringify(text)}`,
  );
  assert.ok(
    /^[\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in ${JSON.stringify(text)}`,
  );
  const checkStr =
    face === SMALL ? text.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : text;
  const bad = tokens(checkStr, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(text)}`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'filter',
  'selectedTreeId',
  'elementFilter',
  'selectedVortexId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertHalcyonPixelFontSafe(value, path, TEXT);
      assertHalcyonPixelFontSafe(value, path, SMALL);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertAllDisplayStringsSafe(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'function') continue;
      assertAllDisplayStringsSafe(v, `${path}.${k}`, k);
    }
  }
}

interface AuditingSurfaceHandle {
  surf: GridSurface;
  renderedTexts: RenderedTextDraw[];
  renderedMaps: RenderedMapDraw[];
  setActiveNodeId(id: string): void;
}

const ZERO_ELLIPSIS_NODE_PREFIXES = [
  'jr.atlas.standing',
  'jr.atlas.town',
  'jr.atlas.atlas',
  'jr.atlas.halcyon',
  'jr.atlas.g.',
  'hl.',
];

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` and `s.map(...)` draw call across both
 * `TEXT` and `SMALL` faces so any raw tofu glyph, forbidden ś/#/°/…/·, or ellipsis fails immediately,
 * and every custom 7x7 `pixmap` emblem draw is recorded with its solid pixel count.
 */
function makeAuditingSurface(
  w: number,
  h: number,
  tag: string,
  violations: string[],
): AuditingSurfaceHandle {
  const surf = new GridSurface(w, h);
  surf.strict = true;
  surf.setIcons(lookupIcon);
  let activeNodeId = '';
  const renderedTexts: RenderedTextDraw[] = [];
  const renderedMaps: RenderedMapDraw[] = [];

  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    renderedTexts.push({ nodeId: activeNodeId, text: str, face: f.name, w: measure(str, f), x, y });
    const bad = tokens(str, f).filter((tk) => tk.g === f.tofu);
    if (bad.length > 0) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: tofu rendered in ${f.name} face [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('ś') || str.includes('#') || str.includes('°') || str.includes('·')) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden glyph (ś/#/°/·) rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('hl.'))) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden ellipsis glyph "…" rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    if (
      ZERO_ELLIPSIS_NODE_PREFIXES.some((prefix) => activeNodeId.startsWith(prefix)) &&
      (str.includes('...') || str.includes('…'))
    ) {
      violations.push(
        `${tag}/${activeNodeId}: rendered text truncated with ellipsis: ${JSON.stringify(str)}`,
      );
    }
    return origText(str, x, y, c, shadow, face);
  };

  const origMap = surf.map.bind(surf);
  surf.map = (pm: PixelMap, x: number, y: number, ramp?: Ramp): void => {
    renderedMaps.push({
      nodeId: activeNodeId,
      mapName: pm.name,
      w: pm.w,
      h: pm.h,
      solidPixels: countSolidMapCells(pm),
      x,
      y,
    });
    origMap(pm, x, y, ramp);
  };

  return {
    surf,
    renderedTexts,
    renderedMaps,
    setActiveNodeId(id: string) {
      activeNodeId = id;
    },
  };
}

function paintTreeAudited(
  node: Node,
  handle: AuditingSurfaceHandle,
  live: Live = LIVE_IDLE,
): void {
  handle.surf.translate(node.x, node.y);
  handle.setActiveNodeId(node.id ?? '');
  node.paint?.(handle.surf, live);
  if (node.kids?.length) {
    if (node.clip) handle.surf.clip(0, 0, node.w, node.h);
    for (const k of node.kids) paintTreeAudited(k, handle, live);
    if (node.clip) handle.surf.unclip();
  }
  handle.surf.translate(-node.x, -node.y);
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

  // Explicit pairwise overlap & page-bounds check across ALL focusable hit-boxes on the page
  const focusables: AbsNode[] = [];
  for (const n of nodes) {
    for (const an of collectAbsNodes(n)) {
      if (an.node.focus || an.node.takes) focusables.push(an);
    }
  }
  for (let i = 0; i < focusables.length; i++) {
    const a = focusables[i];
    if (a.x < 0 || a.y < 0 || a.x + a.w > PAGE_W || a.y + a.h > PAGE_H) {
      violations.push(
        `${tag}/focusable ${a.id}: out of page bounds (${a.x},${a.y},${a.w}x${a.h})`,
      );
    }
    for (let j = i + 1; j < focusables.length; j++) {
      const b = focusables[j];
      if (rectsOverlap(a, b)) {
        violations.push(
          `${tag}: focusable overlap ${a.id} (${a.x},${a.y},${a.w}x${a.h}) vs ${b.id} (${b.x},${b.y},${b.w}x${b.h})`,
        );
      }
    }
  }
}

// ============================================================================
// 1. Pure lanternTreesModel, celestialVortexesModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('lanternTreesModel & celestialVortexesModel cover fresh/slumbering state, exact aura & vortex radii, alias normalization, bloomed/slumbering & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetTreesVortexesState();

  assert.deepEqual([...LANTERN_TREE_IDS], [
    'solar_sunbough_tree',
    'glacial_frostwillow_tree',
    'tempest_galebanyan_tree',
    'nightlord_ashyew_tree',
  ]);
  assert.deepEqual([...LANTERN_TREE_KEYS], [...LANTERN_TREE_IDS]);
  assert.deepEqual([...TREE_FILTERS], ['all', 'bloomed', 'slumbering']);
  assert.deepEqual([...TREE_FILTER_KEYS], [...TREE_FILTERS]);

  assert.deepEqual([...CELESTIAL_VORTEX_IDS], [
    'solar_corona_maelstrom',
    'glacial_blizzard_gyre',
    'tempest_cyclone_eye',
    'nightlord_event_horizon',
  ]);
  assert.deepEqual([...CELESTIAL_VORTEX_KEYS], [...CELESTIAL_VORTEX_IDS]);
  assert.deepEqual([...VORTEX_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...VORTEX_FILTER_KEYS], [...VORTEX_ELEMENT_FILTERS]);

  const bloomedStatusWord = firstCatalogText(
    ['ui.books:hl_tr_bloom', 'ui.books:hl_tr_bloomed', 'ui.books:hl_tr_lit', 'ui.books:hl_tr_aglow'],
    'Bloomed',
  );
  const slumberingStatusWord = firstCatalogText(
    [
      'ui.books:hl_tr_slum',
      'ui.books:hl_tr_slumb',
      'ui.books:hl_tr_slumber',
      'ui.books:hl_tr_slumbering',
      'ui.books:hl_tr_dorm',
      'ui.books:hl_tr_dormant',
    ],
    'Slumber',
  );

  // 1a. Fresh / slumbering state {} -> 0/4 bloomed lantern-trees & 0/4 mastered gravity-vortexes + exact stats
  const freshTrees = lanternTreesModel({ dim: 0 });
  assert.equal(freshTrees.filter, 'all');
  assert.equal(freshTrees.all.length, 4);
  assert.equal(freshTrees.entries.length, 4);
  assert.equal(freshTrees.bloomedCount, 0);
  assert.equal(freshTrees.totalCount, 4);
  assert.equal(freshTrees.shortTally, tx('ui.books:hl_tr_short', { n: 0 }) || '0/4');
  assert.equal(freshTrees.tallyText, tx('ui.books:hl_tr_tally', { n: 0 }) || '0/4 bloomed');
  assert.equal(freshTrees.selectedTreeId, null);

  const expectedTrees: readonly [LanternTreeId, number, string][] = [
    ['solar_sunbough_tree', 20, '20m'],
    ['glacial_frostwillow_tree', 18, '18m'],
    ['tempest_galebanyan_tree', 22, '22m'],
    ['nightlord_ashyew_tree', 24, '24m'],
  ];
  for (let i = 0; i < expectedTrees.length; i++) {
    const [id, auraRadiusM, auraText] = expectedTrees[i];
    const tr = freshTrees.all[i];
    assert.equal(tr.id, id);
    assert.equal(tr.auraRadiusM, auraRadiusM);
    assert.equal(tr.auraText, auraText);
    assert.ok(tr.name.length > 0, `tree ${id} has non-empty name`);
    assert.ok(tr.groveLabel.length > 0, `tree ${id} has non-empty groveLabel`);
    assert.ok(tr.auraSummary.length > 0, `tree ${id} has non-empty auraSummary`);
    assert.ok(tr.accent.length > 0, `tree ${id} has accent`);
    assert.equal(tr.bloomed, false);
    assert.equal(tr.selected, false);
    assert.equal(tr.statusLabel, slumberingStatusWord);
    assert.equal(tr.actionLabel, tx('ui.books:hl_tr_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshTrees, 'lanternTreesModel(fresh)');

  const freshVortexes = celestialVortexesModel({});
  assert.equal(freshVortexes.elementFilter, 'all');
  assert.equal(freshVortexes.all.length, 4);
  assert.equal(freshVortexes.entries.length, 4);
  assert.equal(freshVortexes.masteredCount, 0);
  assert.equal(freshVortexes.totalCount, 4);
  assert.equal(freshVortexes.tallyText, tx('ui.books:hl_vx_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshVortexes.selectedVortexId, null);

  const expectedVortexes: readonly [
    CelestialVortexId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_corona_maelstrom', 'solar', 7, '7m'],
    ['glacial_blizzard_gyre', 'frost', 6.5, '6.5m'],
    ['tempest_cyclone_eye', 'storm', 8, '8m'],
    ['nightlord_event_horizon', 'void', 8.5, '8.5m'],
  ];
  for (let i = 0; i < expectedVortexes.length; i++) {
    const [id, element, radiusM, radiusText] = expectedVortexes[i];
    const vx = freshVortexes.all[i];
    assert.equal(vx.id, id);
    assert.equal(vx.element, element);
    assert.equal(vx.radiusM, radiusM);
    assert.equal(vx.radiusText, radiusText);
    assert.ok(vx.name.length > 0, `vortex ${id} has non-empty name`);
    assert.ok(vx.pullTag.length > 0, `vortex ${id} has non-empty pullTag`);
    assert.ok(vx.wellSummary.length > 0, `vortex ${id} has non-empty wellSummary`);
    assert.ok(vx.effectSummary.length > 0, `vortex ${id} has non-empty effectSummary`);
    assert.ok(vx.accent.length > 0, `vortex ${id} has accent`);
    assert.equal(vx.mastered, false);
    assert.equal(vx.selected, false);
  }
  assertAllDisplayStringsSafe(freshVortexes, 'celestialVortexesModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const treeAliases: readonly [string | null | undefined, LanternTreeId | null][] = [
    ['solar_sunbough_tree', 'solar_sunbough_tree'],
    ['sunbough_tree', 'solar_sunbough_tree'],
    ['solar', 'solar_sunbough_tree'],
    ['ignis', 'solar_sunbough_tree'],
    ['luminarch', 'solar_sunbough_tree'],
    ['  SOLAR-SUNBOUGH-TREE  ', 'solar_sunbough_tree'],
    ['glacial_frostwillow_tree', 'glacial_frostwillow_tree'],
    ['frostwillow_tree', 'glacial_frostwillow_tree'],
    ['glacial', 'glacial_frostwillow_tree'],
    ['frost', 'glacial_frostwillow_tree'],
    ['glacies', 'glacial_frostwillow_tree'],
    ['  Glacial Frostwillow Tree ', 'glacial_frostwillow_tree'],
    ['tempest_galebanyan_tree', 'tempest_galebanyan_tree'],
    ['galebanyan_tree', 'tempest_galebanyan_tree'],
    ['tempest', 'tempest_galebanyan_tree'],
    ['storm', 'tempest_galebanyan_tree'],
    ['vajra', 'tempest_galebanyan_tree'],
    ['  TEMPEST-GALEBANYAN-TREE  ', 'tempest_galebanyan_tree'],
    ['nightlord_ashyew_tree', 'nightlord_ashyew_tree'],
    ['ashyew_tree', 'nightlord_ashyew_tree'],
    ['nightlord', 'nightlord_ashyew_tree'],
    ['void', 'nightlord_ashyew_tree'],
    ['kalanasa', 'nightlord_ashyew_tree'],
    ['  Nightlord Ashyew Tree ', 'nightlord_ashyew_tree'],
    ['', null],
    ['   ', null],
    ['unknown_tree', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of treeAliases) {
    assert.equal(
      normalizeLanternTreeId(raw),
      expected,
      `normalizeLanternTreeId(${JSON.stringify(raw)})`,
    );
  }

  const treeFilterAliases: readonly [string | null | undefined, TreeFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['bloomed', 'bloomed'],
    ['bloom', 'bloomed'],
    ['  BLOOMED  ', 'bloomed'],
    ['  BLOOM  ', 'bloomed'],
    ['slumbering', 'slumbering'],
    ['slumber', 'slumbering'],
    ['dormant', 'slumbering'],
    ['  SLUMBERING  ', 'slumbering'],
    ['  SLUMBER  ', 'slumbering'],
    ['  DORMANT  ', 'slumbering'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of treeFilterAliases) {
    assert.equal(
      normalizeTreeFilter(raw),
      expected,
      `normalizeTreeFilter(${JSON.stringify(raw)})`,
    );
  }

  const vortexAliases: readonly [string | null | undefined, CelestialVortexId | null][] = [
    ['solar_corona_maelstrom', 'solar_corona_maelstrom'],
    ['corona_maelstrom', 'solar_corona_maelstrom'],
    ['solar', 'solar_corona_maelstrom'],
    ['ignis', 'solar_corona_maelstrom'],
    ['luminarch', 'solar_corona_maelstrom'],
    ['  SOLAR-CORONA-MAELSTROM  ', 'solar_corona_maelstrom'],
    ['glacial_blizzard_gyre', 'glacial_blizzard_gyre'],
    ['blizzard_gyre', 'glacial_blizzard_gyre'],
    ['glacial', 'glacial_blizzard_gyre'],
    ['frost', 'glacial_blizzard_gyre'],
    ['glacies', 'glacial_blizzard_gyre'],
    ['  Blizzard Gyre ', 'glacial_blizzard_gyre'],
    ['tempest_cyclone_eye', 'tempest_cyclone_eye'],
    ['cyclone_eye', 'tempest_cyclone_eye'],
    ['tempest', 'tempest_cyclone_eye'],
    ['storm', 'tempest_cyclone_eye'],
    ['vajra', 'tempest_cyclone_eye'],
    ['  CYCLONE-EYE  ', 'tempest_cyclone_eye'],
    ['nightlord_event_horizon', 'nightlord_event_horizon'],
    ['event_horizon', 'nightlord_event_horizon'],
    ['nightlord', 'nightlord_event_horizon'],
    ['void', 'nightlord_event_horizon'],
    ['kalanasa', 'nightlord_event_horizon'],
    ['  Event Horizon ', 'nightlord_event_horizon'],
    ['', null],
    ['   ', null],
    ['unknown_vortex', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of vortexAliases) {
    assert.equal(
      normalizeCelestialVortexId(raw),
      expected,
      `normalizeCelestialVortexId(${JSON.stringify(raw)})`,
    );
  }

  const vortexFilterAliases: readonly [string | null | undefined, VortexElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['fire', 'solar'],
    ['dawn', 'solar'],
    ['sun', 'solar'],
    ['  SOLAR  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['rime', 'frost'],
    ['  FROST  ', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['thunder', 'storm'],
    ['  STORM  ', 'storm'],
    ['void', 'void'],
    ['nightlord', 'void'],
    ['eclipse', 'void'],
    ['dusk', 'void'],
    ['  VOID  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of vortexFilterAliases) {
    assert.equal(
      normalizeVortexElementFilter(raw),
      expected,
      `normalizeVortexElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Bloomed/slumbering filtering (all, bloomed, slumbering), dim, empty states,
  //     progression via flags & bloomedIds, selection preservation & fallback
  const emptyBloomed = lanternTreesModel({
    flags: new Set(),
    dim: 0,
    filter: 'bloomed',
  });
  assert.equal(emptyBloomed.filter, 'bloomed');
  assert.equal(emptyBloomed.all.length, 4);
  assert.equal(
    emptyBloomed.entries.length,
    0,
    'bloomed filter returns 0 entries at 0/4 bloomed',
  );
  assert.equal(emptyBloomed.bloomedCount, 0);

  const allSlumbering = lanternTreesModel({ flags: new Set(), dim: 0, filter: 'slumbering' });
  assert.equal(allSlumbering.entries.length, 4, 'slumbering filter returns all 4 at 0/4 bloomed');

  // Partial 2/4 via boss/domain flags + dim
  const midBloomed = lanternTreesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'bloomed',
    selectedTreeId: 'tempest_galebanyan_tree',
  });
  assert.equal(midBloomed.bloomedCount, 2);
  assert.equal(midBloomed.shortTally, '2/4');
  assert.deepEqual(
    midBloomed.entries.map((tr) => tr.id),
    ['solar_sunbough_tree', 'tempest_galebanyan_tree'],
  );
  assert.equal(midBloomed.selectedTreeId, 'tempest_galebanyan_tree');
  assert.equal(midBloomed.entries[1].selected, true);
  assert.equal(midBloomed.entries[1].actionLabel, tx('ui.books:hl_tr_sel') || 'Focused');
  assert.equal(midBloomed.entries[1].statusLabel, bloomedStatusWord);

  // Selection preservation in model when selected tree is outside visible filter
  const midSlumberingWithOutOfFilterSel = lanternTreesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'slumbering',
    selectedTreeId: 'tempest_galebanyan_tree',
  });
  assert.deepEqual(
    midSlumberingWithOutOfFilterSel.entries.map((tr) => tr.id),
    ['glacial_frostwillow_tree', 'nightlord_ashyew_tree'],
  );
  assert.equal(
    midSlumberingWithOutOfFilterSel.selectedTreeId,
    'tempest_galebanyan_tree',
    'selectedTreeId preserved across filter change',
  );
  assert.equal(
    midSlumberingWithOutOfFilterSel.all.find((t) => t.id === 'tempest_galebanyan_tree')?.selected,
    true,
  );

  // Explicit bloomedIds alias resolution
  const aliasBloomed = lanternTreesModel({
    bloomedIds: ['sunbough_tree', 'ashyew_tree'],
    dim: 1,
  });
  assert.equal(aliasBloomed.bloomedCount, 2);
  assert.deepEqual(
    aliasBloomed.all.map((tr) => tr.bloomed),
    [true, false, false, true],
  );

  // Full 4/4 via tree:all / halcyon:all -> slumbering filter empty
  const fullTrees = lanternTreesModel({
    flags: new Set(['tree:all', 'halcyon:all']),
    dim: 3,
    selectedTreeId: 'nightlord_ashyew_tree',
  });
  assert.equal(fullTrees.bloomedCount, 4);
  assert.equal(fullTrees.shortTally, '4/4');
  assert.equal(fullTrees.tallyText, tx('ui.books:hl_tr_tally', { n: 4 }) || '4/4 bloomed');
  assert.ok(fullTrees.all.every((tr) => tr.bloomed));
  assert.equal(fullTrees.all[3].selected, true);
  assertAllDisplayStringsSafe(fullTrees, 'lanternTreesModel(full)');

  const fullSlumberingEmpty = lanternTreesModel({
    flags: new Set(['tree:all', 'halcyon:all']),
    dim: 3,
    filter: 'slumbering',
  });
  assert.equal(
    fullSlumberingEmpty.entries.length,
    0,
    'slumbering filter returns 0 entries at 4/4 bloomed',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<VortexElementFilter, readonly CelestialVortexId[]>> = {
    all: CELESTIAL_VORTEX_IDS,
    solar: ['solar_corona_maelstrom'],
    frost: ['glacial_blizzard_gyre'],
    storm: ['tempest_cyclone_eye'],
    void: ['nightlord_event_horizon'],
  };
  for (const el of VORTEX_ELEMENT_FILTERS) {
    const vx = celestialVortexesModel({
      flags: new Set(['vortex:all', 'halcyon:all']),
      elementFilter: el,
    });
    assert.equal(vx.elementFilter, el);
    assert.equal(vx.all.length, 4);
    assert.equal(vx.masteredCount, 4);
    assert.deepEqual(
      vx.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching gravity-vortex art(s)`,
    );
    assertAllDisplayStringsSafe(vx, `celestialVortexesModel(filter:${el})`);
  }

  // Partial gravity-vortex mastery via boss/domain flags and masteredIds aliases
  const midVortexes = celestialVortexesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedVortexId: 'glacial_blizzard_gyre',
  });
  assert.equal(midVortexes.masteredCount, 2);
  assert.equal(midVortexes.tallyText, tx('ui.books:hl_vx_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midVortexes.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midVortexes.all[1].selected, true);

  const aliasVortexes = celestialVortexesModel({
    masteredIds: ['cyclone_eye', 'kalanasa'],
  });
  assert.equal(aliasVortexes.masteredCount, 2);
  assert.deepEqual(
    aliasVortexes.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const tfLog: TreeFilter[] = [];
  const trLog: LanternTreeId[] = [];
  const efLog: VortexElementFilter[] = [];
  const vxLog: CelestialVortexId[] = [];
  const revBeforeCustom = getTreesVortexesRev();

  const customTrees = lanternTreesModel({
    filter: 'bloomed',
    selectedTreeId: 'tempest_galebanyan_tree',
    onFilter: (f) => tfLog.push(f),
    onSelectTree: (id) => trLog.push(id),
  });
  customTrees.onFilter('slumbering');
  customTrees.onSelectTree('nightlord_ashyew_tree');

  const customVortexes = celestialVortexesModel({
    elementFilter: 'storm',
    selectedVortexId: 'tempest_cyclone_eye',
    onElementFilter: (el) => efLog.push(el),
    onSelectVortex: (id) => vxLog.push(id),
  });
  customVortexes.onElementFilter('void');
  customVortexes.onSelectVortex('nightlord_event_horizon');

  assert.deepEqual(tfLog, ['slumbering']);
  assert.deepEqual(trLog, ['nightlord_ashyew_tree']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(vxLog, ['nightlord_event_horizon']);
  assert.equal(
    getTreesVortexesRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setTreeFilter, selectLanternTree toggle on/off,
  //     setVortexFilter, selectCelestialVortex toggle on/off, getTreesVortexesRev bumps,
  //     resetTreesVortexesState
  resetTreesVortexesState();
  let rev = getTreesVortexesRev();
  assert.deepEqual(getTreesVortexesState(), {
    treeFilter: 'all',
    selectedTreeId: null,
    vortexFilter: 'all',
    selectedVortexId: null,
  });

  setTreeFilter('all');
  assert.equal(getTreesVortexesRev(), rev, 'setting identical treeFilter is a no-op');
  setTreeFilter('bloomed');
  assert.equal(getTreesVortexesRev(), ++rev, 'setTreeFilter bumps rev');
  assert.equal(getTreesVortexesState().treeFilter, 'bloomed');

  selectLanternTree('solar_sunbough_tree');
  assert.equal(getTreesVortexesRev(), ++rev, 'selectLanternTree selects and bumps rev');
  assert.equal(getTreesVortexesState().selectedTreeId, 'solar_sunbough_tree');

  // Toggle off when selecting the already-selected lantern-tree
  selectLanternTree('solar_sunbough_tree');
  assert.equal(
    getTreesVortexesRev(),
    ++rev,
    'selectLanternTree toggles off when re-selected',
  );
  assert.equal(getTreesVortexesState().selectedTreeId, null);

  selectLanternTree(null);
  assert.equal(
    getTreesVortexesRev(),
    rev,
    'selectLanternTree(null) when already null is idempotent',
  );

  selectLanternTree('tempest_galebanyan_tree');
  assert.equal(getTreesVortexesRev(), ++rev);
  selectLanternTree(null);
  assert.equal(
    getTreesVortexesRev(),
    ++rev,
    'selectLanternTree(null) clears active selection',
  );
  assert.equal(getTreesVortexesState().selectedTreeId, null);

  setVortexFilter('all');
  assert.equal(getTreesVortexesRev(), rev, 'setting identical vortexFilter is a no-op');
  setVortexFilter('frost');
  assert.equal(getTreesVortexesRev(), ++rev, 'setVortexFilter bumps rev');
  assert.equal(getTreesVortexesState().vortexFilter, 'frost');

  selectCelestialVortex('nightlord_event_horizon');
  assert.equal(getTreesVortexesRev(), ++rev, 'selectCelestialVortex selects and bumps rev');
  assert.equal(getTreesVortexesState().selectedVortexId, 'nightlord_event_horizon');

  // Toggle off when selecting the already-selected celestial vortex
  selectCelestialVortex('nightlord_event_horizon');
  assert.equal(
    getTreesVortexesRev(),
    ++rev,
    'selectCelestialVortex toggles off when re-selected',
  );
  assert.equal(getTreesVortexesState().selectedVortexId, null);

  selectCelestialVortex(null);
  assert.equal(
    getTreesVortexesRev(),
    rev,
    'selectCelestialVortex(null) when already null is idempotent',
  );

  selectCelestialVortex('solar_corona_maelstrom');
  assert.equal(getTreesVortexesRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeTrees = lanternTreesModel();
  assert.equal(storeTrees.filter, 'bloomed');
  storeTrees.onFilter('slumbering');
  assert.equal(getTreesVortexesRev(), ++rev);
  storeTrees.onSelectTree('nightlord_ashyew_tree');
  assert.equal(getTreesVortexesRev(), ++rev);
  assert.equal(getTreesVortexesState().selectedTreeId, 'nightlord_ashyew_tree');

  const storeVortexes = celestialVortexesModel();
  assert.equal(storeVortexes.elementFilter, 'frost');
  assert.equal(storeVortexes.selectedVortexId, 'solar_corona_maelstrom');
  storeVortexes.onElementFilter('void');
  assert.equal(getTreesVortexesRev(), ++rev);
  storeVortexes.onSelectVortex('tempest_cyclone_eye');
  assert.equal(getTreesVortexesRev(), ++rev);
  assert.equal(getTreesVortexesState().selectedVortexId, 'tempest_cyclone_eye');

  resetTreesVortexesState();
  assert.equal(getTreesVortexesRev(), ++rev, 'resetTreesVortexesState bumps rev when dirty');
  assert.deepEqual(getTreesVortexesState(), {
    treeFilter: 'all',
    selectedTreeId: null,
    vortexFilter: 'all',
    selectedVortexId: null,
  });
  resetTreesVortexesState();
  assert.equal(getTreesVortexesRev(), rev, 'second resetTreesVortexesState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Halcyon Interactive Harness for Tests 2 & 3
// ============================================================================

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

const ATLAS_WORDS: AtlasSpreadWords = {
  title: tx('ui.books:atl_title') || 'Realm Atlas',
  standingTab: tx('ui.books:atl_tab_standing') || 'Standing',
  townTab: tx('ui.books:twn_tab') || 'Town',
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  studioTab: tx('ui.books:jk_tab') || 'Music',
  shrinesTab: tx('ui.books:sh_tab') || 'Gates',
  reliquaryTab: tx('ui.books:mr_tab') || 'Market',
  grimoireTab: tx('ui.books:gr_tab') || 'Echoes',
  expeditionsTab: tx('ui.books:ex_tab') || 'Ruins',
  vaultsTab: tx('ui.books:vt_tab') || 'Vaults',
  sanctumTab: tx('ui.books:sn_tab') || 'Hearth',
  atelierTab: tx('ui.books:at_tab') || 'WORKS',
  armoryTab: tx('ui.books:ar_tab') || 'ARMORY',
  horizonTab: tx('ui.books:hz_tab') || 'HORIZON',
  vanguardTab: tx('ui.books:vg_tab') || 'DOCKS',
  zenithTab: tx('ui.books:zn_tab') || 'ZENITH',
  dominionTab: tx('ui.books:dm_tab') || 'SPANS',
  firmamentTab: tx('ui.books:fm_tab') || 'STARS',
  bastionTab: tx('ui.books:bs_tab') || 'GATES',
  wellspringTab: tx('ui.books:ws_tab') || 'WELLS',
  chronicleTab: tx('ui.books:ch_tab') || 'CHIME',
  requiemTab: tx('ui.books:rq_tab') || 'OATHS',
  solsticeTab: tx('ui.books:sl_tab') || 'ARBOR',
  vesperTab: tx('ui.books:vs_tab') || 'SPIRE',
  aegisTab: tx('ui.books:ag_tab') || 'AEGIS',
  beaconTab: tx('ui.books:bc_tab') || 'ARCH',
  eclipseTab: tx('ui.books:ec_tab') || 'PACTS',
  halcyonTab: tx('ui.books:hl_tab') || 'GROVE',
  groupLabels: {
    all: tx('ui.books:atl_g.all') || 'All',
    overworld: tx('ui.books:atl_g.overworld') || 'Ground',
    dungeons: tx('ui.books:atl_g.dungeons') || 'Vaults',
    hollow: tx('ui.books:atl_g.hollow') || 'Hollow',
    islands: tx('ui.books:atl_g.islands') || 'Islands',
    domains: tx('ui.books:atl_g.domains') || 'Domains',
  },
  hereTag: tx('ui.books:atl_here') || 'HERE',
  unlockedTag: tx('ui.books:atl_unlocked') || 'Waystone Open',
  lockedTag: tx('ui.books:atl_locked') || 'Uncharted',
  linkedTag: tx('ui.books:atl_linked') || 'Linked',
  bossSlainTag: tx('ui.books:atl_boss_slain') || 'Slain',
  bossLiveTag: tx('ui.books:atl_boss_live') || 'Active',
  travelBtn: tx('ui.books:atl_travel') || 'Fast Travel',
  travelLocked: tx('ui.books:atl_travel_locked') || 'Locked',
  emptyText: tx('ui.books:atl_empty') || 'No realms found',
};

const HALCYON_WORDS: HalcyonWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  beaconTab: tx('ui.books:bc_tab') || 'ARCH',
  eclipseTab: tx('ui.books:ec_tab') || 'PACTS',
  halcyonTab: tx('ui.books:hl_tab') || 'GROVE',
  leftTitle: tx('ui.books:hl_left_title') || 'Lantern Trees',
  rightTitle: tx('ui.books:hl_right_title') || 'Vortex Arts',
  treeFilters: {
    all: tx('ui.books:hl_tf_all') || 'ALL',
    bloomed: tx('ui.books:hl_tf_bloomed') || 'BLOOMED',
    slumbering: tx('ui.books:hl_tf_slumbering') || 'SLUMBER',
  },
  vortexFilters: {
    all: tx('ui.books:hl_ef_all') || 'ALL',
    solar: tx('ui.books:hl_ef_solar') || 'SOLAR',
    frost: tx('ui.books:hl_ef_frost') || 'FROST',
    storm: tx('ui.books:hl_ef_storm') || 'STORM',
    void: tx('ui.books:hl_ef_void') || 'VOID',
  },
  emptyTree: tx('ui.books:hl_tr_empty') || 'No trees in this filter',
  emptyVortex: tx('ui.books:hl_vx_empty') || 'No vortexes in this element',
};

function createInteractiveHalcyonJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  bloomedIds?: readonly string[];
  masteredIds?: readonly string[];
  treeFilter?: TreeFilterKey;
  selectedTreeId?: LanternTreeKey | null;
  vortexFilter?: VortexFilterKey;
  selectedVortexId?: CelestialVortexKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    treeFilter: (opts.treeFilter ?? 'all') as TreeFilterKey,
    selectedTreeId:
      opts.selectedTreeId !== undefined
        ? opts.selectedTreeId
        : (null as LanternTreeKey | null),
    vortexFilter: (opts.vortexFilter ?? 'all') as VortexFilterKey,
    selectedVortexId:
      opts.selectedVortexId !== undefined
        ? opts.selectedVortexId
        : (null as CelestialVortexKey | null),
  };

  const buildView = (): JournalView => {
    const wt = waystoneTravelModel({
      dim: opts.dim ?? 0,
      flags: opts.flags,
      activeGroup: state.atlasGroup,
      waystoneCharges: 3,
      recallStones: 2,
    });

    const atlas: AtlasSpreadView = {
      activeGroup: state.atlasGroup,
      rows: wt.entries.map((e) => ({
        id: e.id,
        name: e.name,
        realmLabel: e.realmLabel,
        summary: e.summary,
        powerLabel: e.powerLabel,
        tier: e.tier,
        bossName: e.bossName,
        bossDefeated: e.bossDefeated,
        discovered: e.discovered,
        unlocked: e.unlocked,
        activeRealm: e.activeRealm,
        waystoneLinked: e.waystoneLinked,
        travelReady: e.travelReady,
      })),
      rowIdx: state.atlasRow,
      scroll: state.atlasScroll,
      tallyText: `${wt.counts.unlocked}/${wt.counts.all} Open`,
      chargesText: `Waystone Charges: ${wt.waystoneCharges}`,
      words: ATLAS_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onTownMode: () => {
        state.standingMode = 'town';
      },
      onSanctumMode: () => {
        state.standingMode = 'sanctum';
      },
      onAtelierMode: () => {
        state.standingMode = 'atelier';
      },
      onArmoryMode: () => {
        state.standingMode = 'armory';
      },
      onHorizonMode: () => {
        state.standingMode = 'horizon';
      },
      onVanguardMode: () => {
        state.standingMode = 'vanguard';
      },
      onZenithMode: () => {
        state.standingMode = 'zenith';
      },
      onDominionMode: () => {
        state.standingMode = 'dominion';
      },
      onFirmamentMode: () => {
        state.standingMode = 'firmament';
      },
      onBastionMode: () => {
        state.standingMode = 'bastion';
      },
      onWellspringMode: () => {
        state.standingMode = 'wellspring';
      },
      onChronicleMode: () => {
        state.standingMode = 'chronicle';
      },
      onRequiemMode: () => {
        state.standingMode = 'requiem';
      },
      onSolsticeMode: () => {
        state.standingMode = 'solstice';
      },
      onVesperMode: () => {
        state.standingMode = 'vesper';
      },
      onAegisMode: () => {
        state.standingMode = 'aegis';
      },
      onBeaconMode: () => {
        state.standingMode = 'beacon';
      },
      onEclipseMode: () => {
        state.standingMode = 'eclipse';
      },
      onHalcyonMode: () => {
        state.standingMode = 'halcyon';
      },
      onGroup: (g) => {
        state.atlasGroup = g;
        state.atlasRow = 0;
        state.atlasScroll = 0;
      },
      onRow: (i) => {
        state.atlasRow = i;
      },
      onScroll: (d) => {
        state.atlasScroll = Math.max(0, state.atlasScroll + d);
      },
      onTravel() {},
    };

    const tm = lanternTreesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      bloomedIds: opts.bloomedIds,
      filter: state.treeFilter,
      selectedTreeId: state.selectedTreeId,
      onFilter: (f) => {
        state.treeFilter = f;
      },
      onSelectTree: (id) => {
        state.selectedTreeId =
          opts.toggleSelection && state.selectedTreeId === id ? null : id;
      },
    });

    const vm = celestialVortexesModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.vortexFilter,
      selectedVortexId: state.selectedVortexId,
      onElementFilter: (el) => {
        state.vortexFilter = el;
      },
      onSelectVortex: (id) => {
        state.selectedVortexId =
          opts.toggleSelection && state.selectedVortexId === id ? null : id;
      },
    });

    const halcyon: HalcyonSpreadView = {
      treeFilter: tm.filter,
      trees: tm.entries.map((tr) => ({
        id: tr.id,
        name: tr.name,
        groveLabel: tr.groveLabel,
        auraRadiusM: tr.auraRadiusM,
        auraText: tr.auraText,
        auraSummary: tr.auraSummary,
        bloomed: tr.bloomed,
        statusLabel: tr.statusLabel,
        selected: tr.selected,
        actionLabel: tr.actionLabel,
        accent: tr.accent,
      })),
      treeShortTally: tm.shortTally,
      treeTally: tm.tallyText,
      selectedTreeId: tm.selectedTreeId,
      vortexFilter: vm.elementFilter,
      vortexes: vm.entries.map((vx) => ({
        id: vx.id,
        element: vx.element,
        name: vx.name,
        radiusM: vx.radiusM,
        radiusText: vx.radiusText,
        pullTag: vx.pullTag,
        wellSummary: vx.wellSummary,
        effectSummary: vx.effectSummary,
        mastered: vx.mastered,
        selected: vx.selected,
        accent: vx.accent,
      })),
      vortexTally: vm.tallyText,
      selectedVortexId: vm.selectedVortexId,
      words: HALCYON_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onBeaconMode: () => {
        state.standingMode = 'beacon';
      },
      onEclipseMode: () => {
        state.standingMode = 'eclipse';
      },
      onTreeFilter: (f) => tm.onFilter(f),
      onSelectTree: (id) => tm.onSelectTree(id),
      onVortexFilter: (el) => vm.onElementFilter(el),
      onSelectVortex: (id) => vm.onSelectVortex(id),
    };

    return {
      section: 'standing',
      words: JOURNAL_WORDS,
      chapters: [
        {
          title: 'First Steps',
          steps: [
            {
              title: 'Kindle Hearth',
              state: 'done',
              hint: 'Light the town cairn.',
              said: null,
              count: null,
              where: null,
              gives: null,
            },
          ],
        },
      ],
      chapter: 0,
      step: 0,
      tonight: [],
      asked: [],
      ask: 0,
      peoples: [
        {
          name: 'Hearthfolk',
          holds: 'Wardens of the sanctuary fires.',
          notchText: '2 of 4',
          notches: 4,
          notch: 2,
          toward: 0.4,
          rises: ['Share crafted supplies.'],
          falls: ['Leave stalls unguarded.'],
          opens: [{ text: 'Sanctuary trade discounts.', state: 'open' }],
        },
      ],
      people: 0,
      standingMode: state.standingMode,
      onStandingMode: (m) => {
        state.standingMode = m;
      },
      atlas,
      halcyon,
      crew: [],
      member: 0,
      onSection() {},
      onPage() {},
      onChoose() {},
      onClose: () => {
        state.closedCount++;
      },
    };
  };

  return { state, buildView };
}

function auditBookSpread(
  view: JournalView,
  ui: Ui,
  w: number,
  h: number,
  tag: string,
  violations: string[],
): {
  screen: Node;
  pages: { left: Node[]; right: Node[] };
  nodes: AbsNode[];
  renderedTexts: RenderedTextDraw[];
  renderedMaps: RenderedMapDraw[];
} {
  const screen = journalScreen(view, ui);
  assert.equal(screen.w, w, `${tag}: screen width matches ${w}`);
  assert.equal(screen.h, h, `${tag}: screen height matches ${h}`);

  const pages = extractBookPages(screen);
  assert.ok(pages.left.length > 0 && pages.right.length > 0, `${tag}: both book pages non-empty`);
  checkPageNodesBoundsAndOverlaps(pages.left, `${tag}/left`, violations);
  checkPageNodesBoundsAndOverlaps(pages.right, `${tag}/right`, violations);

  const auditSurf = makeAuditingSurface(w, h, tag, violations);
  paintTreeAudited(screen, auditSurf);
  assert.ok(countPaintedPixels(auditSurf.surf) > 0, `${tag}: journalScreen paints non-zero pixels`);

  const nodes = collectAbsNodes(screen);
  for (const an of nodes) {
    if (an.node.tip) {
      const tip = an.node.tip(LIVE_HOVER);
      if (tip) {
        for (const line of tip.lines) {
          if (line.text) {
            const bad = tokens(line.text, TEXT).filter((tk) => tk.g === TEXT.tofu);
            if (bad.length > 0) {
              violations.push(
                `${tag}/${an.id || 'tip'}: tooltip tofu in ${JSON.stringify(line.text)}`,
              );
            }
          }
        }
      }
    }
  }
  return {
    screen,
    pages,
    nodes,
    renderedTexts: auditSurf.renderedTexts,
    renderedMaps: auditSurf.renderedMaps,
  };
}

// ============================================================================
// 2. Halcyon 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('halcyon 2-page spread renders fresh, endgame (4/4 bloomed, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof halcyonPages, 'function');
  assert.equal(typeof halcyonLeftPage, 'function');
  assert.equal(typeof halcyonRightPage, 'function');
  assert.equal(typeof halcyonFocusId, 'function');
  assert.equal(typeof halcyonRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(HALCYON_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(HALCYON_WORDS.beaconTab, SMALL) <= 26, 'beaconTab (ARCH) fits 30px pill');
  assert.ok(measure(HALCYON_WORDS.eclipseTab, SMALL) <= 28, 'eclipseTab (PACTS) fits 32px pill');
  assert.ok(measure(HALCYON_WORDS.halcyonTab, SMALL) <= 28, 'halcyonTab (GROVE) fits 32px pill');
  assert.ok(measure(HALCYON_WORDS.vortexFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(HALCYON_WORDS.vortexFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(HALCYON_WORDS.vortexFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(HALCYON_WORDS.vortexFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(HALCYON_WORDS.vortexFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Slumbering: 0/4 bloomed + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveHalcyonJournal({
      standingMode: 'halcyon',
      flags: new Set(),
      dim: 0,
      treeFilter: 'all',
      selectedTreeId: null,
      vortexFilter: 'all',
      selectedVortexId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.halcyon!.treeShortTally, '0/4');
    assert.equal(freshView.halcyon!.trees.length, 4);
    assert.equal(freshView.halcyon!.vortexes.length, 4);
    assert.equal(halcyonFocusId(freshView.halcyon!), 'hl.tr.solar_sunbough_tree');
    assert.equal(halcyonRightFocusId(freshView.halcyon!), 'hl.vx.solar_corona_maelstrom');
    auditBookSpread(freshView, ui, w, h, `halcyon-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 bloomed + 4/4 mastered + focused tree & focused gravity-vortex
    const endgameHarness = createInteractiveHalcyonJournal({
      standingMode: 'halcyon',
      flags: new Set([
        'tree:all',
        'vortex:all',
        'halcyon:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      treeFilter: 'all',
      selectedTreeId: 'nightlord_ashyew_tree',
      vortexFilter: 'all',
      selectedVortexId: 'nightlord_event_horizon',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.halcyon!.treeShortTally, '4/4');
    assert.equal(
      endgameView.halcyon!.treeTally,
      tx('ui.books:hl_tr_tally', { n: 4 }) || '4/4 bloomed',
    );
    assert.equal(
      endgameView.halcyon!.vortexTally,
      tx('ui.books:hl_vx_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.halcyon!.trees.filter((tr) => tr.bloomed).length, 4);
    assert.equal(endgameView.halcyon!.vortexes.filter((vx) => vx.mastered).length, 4);
    assert.equal(halcyonFocusId(endgameView.halcyon!), 'hl.tr.nightlord_ashyew_tree');
    assert.equal(halcyonRightFocusId(endgameView.halcyon!), 'hl.vx.nightlord_event_horizon');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `halcyon-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted lantern-tree filter chips
    for (const tfKey of TREE_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `hl.tf.${tfKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts hl.tf.${tfKey}`);
      assert.ok(
        measure(HALCYON_WORDS.treeFilters[tfKey], SMALL) <= chip.w - 4,
        `${w}x${h}: hl.tf.${tfKey} label "${HALCYON_WORDS.treeFilters[tfKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Vortex Arts") and hl.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'hl.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts hl.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before hl.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(HALCYON_WORDS.rightTitle, rightHeadingNode.w),
      HALCYON_WORDS.rightTitle,
      `${w}x${h}: right heading "${HALCYON_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(HALCYON_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'hl.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: hl.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and hl.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'hl.tab.atlas',
      'hl.tab.beacon',
      'hl.tab.eclipse',
      'hl.tab.halcyon',
      'hl.tf.all',
      'hl.tf.bloomed',
      'hl.tf.slumbering',
      'hl.left.tally',
      'hl.right.tally',
      'hl.ef.all',
      'hl.ef.solar',
      'hl.ef.frost',
      'hl.ef.storm',
      'hl.ef.void',
      'hl.tr.solar_sunbough_tree',
      'hl.tr.glacial_frostwillow_tree',
      'hl.tr.tempest_galebanyan_tree',
      'hl.tr.nightlord_ashyew_tree',
      'hl.vx.solar_corona_maelstrom',
      'hl.vx.glacial_blizzard_gyre',
      'hl.vx.tempest_cyclone_eye',
      'hl.vx.nightlord_event_horizon',
    ];
    for (const hlId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === hlId),
        `${w}x${h}: endgame Halcyon mounts ${hlId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'hl.tab.halcyon' && t.text === 'GROVE'),
      `${w}x${h}: hl.tab.halcyon renders "GROVE" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Celestial Lantern-Trees + 4 Gravity-Vortex Arts) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...LANTERN_TREE_KEYS.map((id) => `hl.tr.${id}`),
      ...CELESTIAL_VORTEX_KEYS.map((id) => `hl.vx.${id}`),
    ];
    for (const cardId of expectedEmblemNodeIds) {
      const emblem = endgameAudit.renderedMaps.find((m) => m.nodeId === cardId);
      assert.ok(emblem, `${w}x${h}: custom 7x7 pixmap emblem drawn for ${cardId}`);
      assert.equal(emblem.w, 7, `${w}x${h}: ${cardId} emblem width === 7`);
      assert.equal(emblem.h, 7, `${w}x${h}: ${cardId} emblem height === 7`);
      assert.ok(
        emblem.solidPixels > 0,
        `${w}x${h}: ${cardId} emblem paints non-zero solid pixels (got ${emblem.solidPixels})`,
      );
    }

    // 2c. Filtered single-item state: 1 bloomed tree + solar vortex filter
    const singleItemHarness = createInteractiveHalcyonJournal({
      standingMode: 'halcyon',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      treeFilter: 'bloomed',
      selectedTreeId: 'solar_sunbough_tree',
      vortexFilter: 'solar',
      selectedVortexId: 'solar_corona_maelstrom',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.halcyon!.trees.map((t) => t.id),
      ['solar_sunbough_tree'],
    );
    assert.deepEqual(
      singleItemView.halcyon!.vortexes.map((v) => v.id),
      ['solar_corona_maelstrom'],
    );
    auditBookSpread(singleItemView, ui, w, h, `halcyon-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: bloomed when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveHalcyonJournal({
      standingMode: 'halcyon',
      flags: new Set(),
      dim: 0,
      treeFilter: 'bloomed',
      selectedTreeId: 'solar_sunbough_tree',
      vortexFilter: 'frost',
      selectedVortexId: 'glacial_blizzard_gyre',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.halcyon!.treeShortTally, '0/4');
    assert.equal(starterEmptyView.halcyon!.trees.length, 0);
    assert.deepEqual(
      starterEmptyView.halcyon!.vortexes.map((vx) => vx.id),
      ['glacial_blizzard_gyre'],
    );
    assert.equal(halcyonFocusId(starterEmptyView.halcyon!), 'hl.tf.bloomed');
    assert.equal(halcyonRightFocusId(starterEmptyView.halcyon!), 'hl.vx.glacial_blizzard_gyre');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `halcyon-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'hl.tr.empty'),
      `${w}x${h}: bloomed filter at 0/4 mounts hl.tr.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'hl.vx.glacial_blizzard_gyre'),
      `${w}x${h}: frost filter mounts hl.vx.glacial_blizzard_gyre`,
    );

    // 2e. Endgame Empty Filter: slumbering when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveHalcyonJournal({
      standingMode: 'halcyon',
      flags: new Set(['tree:all', 'vortex:all', 'halcyon:all']),
      dim: 3,
      treeFilter: 'slumbering',
      selectedTreeId: null,
      vortexFilter: 'void',
      selectedVortexId: 'nightlord_event_horizon',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.halcyon!.trees.length, 0);
    assert.deepEqual(
      endgameEmptyView.halcyon!.vortexes.map((vx) => vx.id),
      ['nightlord_event_horizon'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `halcyon-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'hl.tr.empty'),
      `${w}x${h}: slumbering filter at 4/4 mounts hl.tr.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'hl.vx.nightlord_event_horizon'),
      `${w}x${h}: void filter mounts hl.vx.nightlord_event_horizon`,
    );

    // 2f. Explicit empty right-page vortex state mounts hl.vx.empty and falls back focus to hl.ef.storm
    const emptyVortexBase = freshHarness.buildView();
    const emptyVortexSpread: HalcyonSpreadView = {
      ...emptyVortexBase.halcyon!,
      vortexFilter: 'storm',
      vortexes: [],
      selectedVortexId: null,
    };
    assert.equal(halcyonRightFocusId(emptyVortexSpread), 'hl.ef.storm');
    const emptyVortexAudit = auditBookSpread(
      { ...emptyVortexBase, halcyon: emptyVortexSpread },
      ui,
      w,
      h,
      `halcyon-empty-vortex/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyVortexAudit.nodes.some((n) => n.id === 'hl.vx.empty'),
      `${w}x${h}: empty vortex list mounts hl.vx.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Halcyon 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Halcyon (GROVE) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveHalcyonJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      treeFilter: 'all',
      selectedTreeId: null,
      vortexFilter: 'all',
      selectedVortexId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.halcyon (GROVE) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-halcyon/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.halcyon',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.halcyon' && t.text === 'GROVE'),
      `${w}x${h}: jr.atlas.halcyon renders "GROVE" with zero truncation`,
    );

    // Activate jr.atlas.halcyon -> switches to standingMode: 'halcyon'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.halcyon')!.node);
    assert.equal(
      harness.state.standingMode,
      'halcyon',
      `${w}x${h}: activating jr.atlas.halcyon enters halcyon mode`,
    );

    // 3b. Click every tree filter chip (hl.tf.bloomed / slumbering / all)
    for (const tfKey of ['bloomed', 'slumbering', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `hl-pre-tf-${tfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `hl.tf.${tfKey}`);
      assert.ok(chip, `${w}x${h}: tree filter chip hl.tf.${tfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.treeFilter, tfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.halcyon!.treeFilter, tfKey);
      if (tfKey === 'bloomed') assert.equal(nextView.halcyon!.trees.length, 2);
      if (tfKey === 'slumbering') assert.equal(nextView.halcyon!.trees.length, 2);
      if (tfKey === 'all') assert.equal(nextView.halcyon!.trees.length, 4);
      auditBookSpread(nextView, ui, w, h, `hl-tf-${tfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental vortex filter chip (hl.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `hl-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `hl.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: vortex filter chip hl.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.vortexFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.halcyon!.vortexFilter, efKey);
      assert.equal(nextView.halcyon!.vortexes.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `hl-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every celestial lantern-tree card (select & toggle off)
    for (const trId of LANTERN_TREE_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `hl-pre-tr-${trId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `hl.tr.${trId}`);
      assert.ok(card, `${w}x${h}: lantern-tree card hl.tr.${trId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedTreeId, trId);
      auditBookSpread(harness.buildView(), ui, w, h, `hl-tr-${trId}/${w}x${h}`, violations);
    }
    const curTrCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `hl-tr-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `hl.tr.${harness.state.selectedTreeId}`)!;
    activateNode(curTrCard.node);
    assert.equal(
      harness.state.selectedTreeId,
      null,
      `${w}x${h}: re-clicking celestial lantern-tree toggles focus off`,
    );

    // 3e. Click every celestial gravity-vortex card (select & toggle off)
    for (const vxId of CELESTIAL_VORTEX_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `hl-pre-vx-${vxId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `hl.vx.${vxId}`);
      assert.ok(card, `${w}x${h}: vortex card hl.vx.${vxId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedVortexId, vxId);
      auditBookSpread(harness.buildView(), ui, w, h, `hl-vx-${vxId}/${w}x${h}`, violations);
    }
    const curVxCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `hl-vx-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `hl.vx.${harness.state.selectedVortexId}`)!;
    activateNode(curVxCard.node);
    assert.equal(
      harness.state.selectedVortexId,
      null,
      `${w}x${h}: re-clicking gravity-vortex toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select lantern-trees 0..3 and focus hl.tr.*
    harness.state.selectedTreeId = null;
    for (let i = 0; i < LANTERN_TREE_KEYS.length; i++) {
      const expectedTr = LANTERN_TREE_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedTreeId, expectedTr);
      assert.equal(ui.focused(), `hl.tr.${expectedTr}`);
    }

    // Left-page focus (hl.tr.* / hl.tf.*): ArrowRight / ArrowLeft cycle tree filter chips
    ui.focusOn('hl.tf.all');
    harness.state.treeFilter = 'all';
    const kTfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-tfr1/${w}x${h}`, violations);
    kTfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.treeFilter, 'bloomed');
    assert.equal(ui.focused(), 'hl.tf.bloomed');

    const kTfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-tfr2/${w}x${h}`, violations);
    kTfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.treeFilter, 'slumbering');
    assert.equal(ui.focused(), 'hl.tf.slumbering');

    const kTfLeft = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-tfl1/${w}x${h}`, violations);
    kTfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.treeFilter, 'bloomed');
    assert.equal(ui.focused(), 'hl.tf.bloomed');

    // Enter on focused hl.tf.all restores 'all'
    ui.focusOn('hl.tf.all');
    const kEnterTf = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-enter-tf/${w}x${h}`, violations);
    kEnterTf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.treeFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through lantern-trees & Enter selects focused tree
    harness.state.selectedTreeId = 'solar_sunbough_tree';
    ui.focusOn('hl.tr.solar_sunbough_tree');
    const kTrDn = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-trdn/${w}x${h}`, violations);
    kTrDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedTreeId, 'glacial_frostwillow_tree');
    assert.equal(ui.focused(), 'hl.tr.glacial_frostwillow_tree');

    const kTrUp = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-trup/${w}x${h}`, violations);
    kTrUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedTreeId, 'solar_sunbough_tree');
    assert.equal(ui.focused(), 'hl.tr.solar_sunbough_tree');

    // Enter on focused hl.tr.tempest_galebanyan_tree selects it
    ui.focusOn('hl.tr.tempest_galebanyan_tree');
    const kEnterTr = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-enter-tr/${w}x${h}`, violations);
    kEnterTr.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedTreeId, 'tempest_galebanyan_tree');

    // Right-page focus (hl.ef.* / hl.vx.*): ArrowRight / ArrowLeft cycle elemental vortex filters
    ui.focusOn('hl.ef.all');
    harness.state.vortexFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.vortexFilter, 'solar');
    assert.equal(ui.focused(), 'hl.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.vortexFilter, 'frost');
    assert.equal(ui.focused(), 'hl.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.vortexFilter, 'solar');

    // Enter on focused hl.ef.all restores 'all'
    ui.focusOn('hl.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.vortexFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through vortexes & Enter selects/toggles focused vortex
    harness.state.selectedVortexId = 'solar_corona_maelstrom';
    ui.focusOn('hl.vx.solar_corona_maelstrom');
    const kVxDn = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-vxdn/${w}x${h}`, violations);
    kVxDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedVortexId, 'glacial_blizzard_gyre');
    assert.equal(ui.focused(), 'hl.vx.glacial_blizzard_gyre');

    const kVxUp = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-vxup/${w}x${h}`, violations);
    kVxUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedVortexId, 'solar_corona_maelstrom');

    ui.focusOn('hl.vx.nightlord_event_horizon');
    const kEnterVx = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-enter-vx/${w}x${h}`, violations);
    kEnterVx.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedVortexId, 'nightlord_event_horizon');

    // Enter again on already-selected vortex toggles selection off
    const kEnterVxOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `hl-k-enter-vx-off/${w}x${h}`,
      violations,
    );
    kEnterVxOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedVortexId, null);

    // Tab traversal across focusable nodes on the Halcyon spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-tab-nav/${w}x${h}`, violations);
    const focusableHlIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('hl.'))
      .map((n) => n.id);
    assert.ok(
      focusableHlIds.length >= 16,
      `${w}x${h}: Halcyon exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableHlIds.length})`,
    );
    ui.focusOn(focusableHlIds[0]);
    tabAudit.screen.on?.key?.(keyEv('Tab'));
    tabAudit.screen.on?.key?.(keyEv('Tab', true));

    // Escape closes the Journal cleanly via onClose
    const closesBefore = harness.state.closedCount;
    const escHandled = tabAudit.screen.on?.key?.(keyEv('Escape'));
    assert.equal(escHandled, true, `${w}x${h}: Escape handled by journalScreen`);
    assert.equal(
      harness.state.closedCount,
      closesBefore + 1,
      `${w}x${h}: Escape triggers journal onClose`,
    );

    // 3g. Tab jumps via keyboard Enter AND pointer click: beacon, eclipse, halcyon, atlas -> round-trip to halcyon
    ui.focusOn('hl.tab.beacon');
    const kTabBeacon = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-tab-bc/${w}x${h}`, violations);
    kTabBeacon.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'beacon');

    harness.state.standingMode = 'halcyon';
    ui.focusOn('hl.tab.eclipse');
    const kTabEclipse = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-tab-ec/${w}x${h}`, violations);
    kTabEclipse.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'eclipse');

    harness.state.standingMode = 'halcyon';
    ui.focusOn('hl.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `hl-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'halcyon';
    const hlRound = auditBookSpread(harness.buildView(), ui, w, h, `hl-round/${w}x${h}`, violations);
    activateNode(hlRound.nodes.find((n) => n.id === 'hl.tab.halcyon')!.node);
    assert.equal(harness.state.standingMode, 'halcyon');
    activateNode(hlRound.nodes.find((n) => n.id === 'hl.tab.beacon')!.node);
    assert.equal(harness.state.standingMode, 'beacon');
    activateNode(hlRound.nodes.find((n) => n.id === 'hl.tab.eclipse')!.node);
    assert.equal(harness.state.standingMode, 'eclipse');
    activateNode(hlRound.nodes.find((n) => n.id === 'hl.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.halcyon')!.node);
    assert.equal(
      harness.state.standingMode,
      'halcyon',
      `${w}x${h}: jr.atlas.halcyon round-trips back to halcyon`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Halcyon navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:hl_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:hl_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogHlKeys = textIds().filter((id) => id.startsWith('ui.books:hl_'));
  assert.equal(
    catalogHlKeys.length,
    50,
    `catalog must include all 50 ui.books:hl_* keys (found ${catalogHlKeys.length})`,
  );

  const bloomedStatusKey = [
    'ui.books:hl_tr_bloom',
    'ui.books:hl_tr_bloomed',
    'ui.books:hl_tr_lit',
    'ui.books:hl_tr_aglow',
  ].find((k) => hasText(k));
  const slumberingStatusKey = [
    'ui.books:hl_tr_slum',
    'ui.books:hl_tr_slumb',
    'ui.books:hl_tr_slumber',
    'ui.books:hl_tr_slumbering',
    'ui.books:hl_tr_dorm',
    'ui.books:hl_tr_dormant',
  ].find((k) => hasText(k));
  const groveKeyPrefix = [
    'ui.books:hl_tr_g.',
    'ui.books:hl_tr_s.',
    'ui.books:hl_tr_c.',
    'ui.books:hl_tr_p.',
  ].find((prefix) => hasText(`${prefix}solar_sunbough_tree`));
  const wellKeyPrefix = [
    'ui.books:hl_vx_w.',
    'ui.books:hl_vx_s.',
    'ui.books:hl_vx_g.',
    'ui.books:hl_vx_b.',
  ].find((prefix) => hasText(`${prefix}solar_corona_maelstrom`));

  assert.ok(
    bloomedStatusKey,
    'catalog includes bloomed tree status key (hl_tr_bloom / hl_tr_bloomed)',
  );
  assert.ok(
    slumberingStatusKey,
    'catalog includes slumbering tree status key (hl_tr_slum / hl_tr_slumb / hl_tr_slumber / hl_tr_slumbering)',
  );
  assert.ok(
    groveKeyPrefix,
    'catalog includes lantern-tree grove label keys (hl_tr_g.* / hl_tr_s.* / hl_tr_c.* / hl_tr_p.*)',
  );
  assert.ok(
    wellKeyPrefix,
    'catalog includes gravity-vortex well summary keys (hl_vx_w.* / hl_vx_s.* / hl_vx_g.* / hl_vx_b.*)',
  );

  const expectedHlKeys = [
    'ui.books:hl_tab',
    'ui.books:hl_left_title',
    'ui.books:hl_right_title',
    'ui.books:hl_tf_all',
    'ui.books:hl_tf_bloomed',
    'ui.books:hl_tf_slumbering',
    'ui.books:hl_tr_short',
    'ui.books:hl_tr_tally',
    bloomedStatusKey,
    slumberingStatusKey,
    'ui.books:hl_tr_sel',
    'ui.books:hl_tr_pick',
    'ui.books:hl_tr_rad',
    'ui.books:hl_tr_empty',
    'ui.books:hl_tr_n.solar_sunbough_tree',
    'ui.books:hl_tr_n.glacial_frostwillow_tree',
    'ui.books:hl_tr_n.tempest_galebanyan_tree',
    'ui.books:hl_tr_n.nightlord_ashyew_tree',
    `${groveKeyPrefix}solar_sunbough_tree`,
    `${groveKeyPrefix}glacial_frostwillow_tree`,
    `${groveKeyPrefix}tempest_galebanyan_tree`,
    `${groveKeyPrefix}nightlord_ashyew_tree`,
    'ui.books:hl_tr_a.solar_sunbough_tree',
    'ui.books:hl_tr_a.glacial_frostwillow_tree',
    'ui.books:hl_tr_a.tempest_galebanyan_tree',
    'ui.books:hl_tr_a.nightlord_ashyew_tree',
    'ui.books:hl_ef_all',
    'ui.books:hl_ef_solar',
    'ui.books:hl_ef_frost',
    'ui.books:hl_ef_storm',
    'ui.books:hl_ef_void',
    'ui.books:hl_vx_tally',
    'ui.books:hl_vx_rad',
    'ui.books:hl_vx_empty',
    'ui.books:hl_vx_n.solar_corona_maelstrom',
    'ui.books:hl_vx_n.glacial_blizzard_gyre',
    'ui.books:hl_vx_n.tempest_cyclone_eye',
    'ui.books:hl_vx_n.nightlord_event_horizon',
    'ui.books:hl_vx_t.solar_corona_maelstrom',
    'ui.books:hl_vx_t.glacial_blizzard_gyre',
    'ui.books:hl_vx_t.tempest_cyclone_eye',
    'ui.books:hl_vx_t.nightlord_event_horizon',
    `${wellKeyPrefix}solar_corona_maelstrom`,
    `${wellKeyPrefix}glacial_blizzard_gyre`,
    `${wellKeyPrefix}tempest_cyclone_eye`,
    `${wellKeyPrefix}nightlord_event_horizon`,
    'ui.books:hl_vx_e.solar_corona_maelstrom',
    'ui.books:hl_vx_e.glacial_blizzard_gyre',
    'ui.books:hl_vx_e.tempest_cyclone_eye',
    'ui.books:hl_vx_e.nightlord_event_horizon',
  ] as const;

  assert.equal(expectedHlKeys.length, 50, 'expectedHlKeys enumerates all 50 ui.books:hl_* keys');

  const allAuditKeys = Array.from(new Set([...expectedHlKeys, ...catalogHlKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedHlKeys matches catalog ui.books:hl_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '6.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertHalcyonPixelFontSafe(resolved, key, TEXT);
    assertHalcyonPixelFontSafe(resolved, key, SMALL);
  }
});
