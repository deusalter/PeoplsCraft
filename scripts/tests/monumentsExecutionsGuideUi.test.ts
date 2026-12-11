// Milestone C36 QA & Visual Audit Tests:
// 1. warMonumentsModel & executionBurstsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Grand Citadel War-Monuments:
//    dawn_paladin_cenotaph, glacial_vanguard_stele, tempest_valkyrie_obelisk, nightlord_requiem_spire;
//    exact aura radii 22m, 18m, 24m, 20m; all 4 Execution Finisher Arts:
//    solar_verdict_cleave, glacial_shatter_judgment, tempest_thunder_verdict, nightlord_destined_end;
//    exact blast radii 6.5m, 6m, 7m, 7.5m; exact elements solar, frost, storm, void).
// 2. Requiem 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/unclaimed (0/4 honored, 0/4 mastered), full endgame (4/4 honored, 4/4 mastered,
//    focused monument + focused execution), filtered single-item, starter empty filter
//    (honored when 0/4 + frost filter), endgame empty filter (unclaimed when 4/4 + void filter),
//    empty execution list (rq.ex.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Executions") and rq.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    rq.* nodes (rq.tab.*, rq.mf.*, rq.mn.*, rq.ef.*, rq.ex.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.requiem
//    (OATHS) with zero overlap/truncation, switches to 'requiem', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across monument filters, monuments,
//    elemental execution filters, execution bursts (select/toggle), and tab jumps
//    (atlas / wellspring / chronicle) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:rq_* catalog coverage:
//    every rq_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  EXECUTION_BURST_KEYS,
  EXECUTION_FILTER_KEYS,
  MONUMENT_FILTER_KEYS,
  type RequiemSpreadView,
  type RequiemWords,
  WAR_MONUMENT_KEYS,
  requiemFocusId,
  requiemLeftPage,
  requiemPages,
  requiemRightFocusId,
  requiemRightPage,
} from '../../src/ui/kit/screens/books/requiem';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  EXECUTION_BURST_IDS,
  EXECUTION_ELEMENT_FILTERS,
  MONUMENT_FILTERS,
  WAR_MONUMENT_IDS,
  executionBurstsModel,
  getMonumentsExecutionsRev,
  getMonumentsExecutionsState,
  normalizeExecutionBurstId,
  normalizeExecutionElementFilter,
  normalizeMonumentFilter,
  normalizeWarMonumentId,
  resetMonumentsExecutionsState,
  selectExecutionBurst,
  selectWarMonument,
  setExecutionFilter,
  setMonumentFilter,
  warMonumentsModel,
} from '../../src/ui/models/monumentsExecutionsGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type WarMonumentId = (typeof WAR_MONUMENT_IDS)[number];
type MonumentFilter = (typeof MONUMENT_FILTERS)[number];
type ExecutionBurstId = (typeof EXECUTION_BURST_IDS)[number];
type ExecutionElementFilter = (typeof EXECUTION_ELEMENT_FILTERS)[number];
type WarMonumentKey = (typeof WAR_MONUMENT_KEYS)[number];
type MonumentFilterKey = (typeof MONUMENT_FILTER_KEYS)[number];
type ExecutionBurstKey = (typeof EXECUTION_BURST_KEYS)[number];
type ExecutionFilterKey = (typeof EXECUTION_FILTER_KEYS)[number];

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

/**
 * Strict pixel-font safety check for Grand Citadel War-Monuments & Execution Arts display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (requiem.ts folds macrons via NFD).
 */
function assertRequiemPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedMonumentId',
  'elementFilter',
  'selectedExecutionId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertRequiemPixelFontSafe(value, path, TEXT);
      assertRequiemPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.requiem',
  'jr.atlas.g.',
  'rq.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('rq.'))) {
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
// 1. Pure warMonumentsModel, executionBurstsModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('warMonumentsModel & executionBurstsModel cover fresh/unclaimed state, exact aura & execution radii, alias normalization, honored/unclaimed & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetMonumentsExecutionsState();

  assert.deepEqual([...WAR_MONUMENT_IDS], [
    'dawn_paladin_cenotaph',
    'glacial_vanguard_stele',
    'tempest_valkyrie_obelisk',
    'nightlord_requiem_spire',
  ]);
  assert.deepEqual([...WAR_MONUMENT_KEYS], [...WAR_MONUMENT_IDS]);
  assert.deepEqual([...MONUMENT_FILTERS], ['all', 'honored', 'unclaimed']);
  assert.deepEqual([...MONUMENT_FILTER_KEYS], [...MONUMENT_FILTERS]);

  assert.deepEqual([...EXECUTION_BURST_IDS], [
    'solar_verdict_cleave',
    'glacial_shatter_judgment',
    'tempest_thunder_verdict',
    'nightlord_destined_end',
  ]);
  assert.deepEqual([...EXECUTION_BURST_KEYS], [...EXECUTION_BURST_IDS]);
  assert.deepEqual([...EXECUTION_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...EXECUTION_FILTER_KEYS], [...EXECUTION_ELEMENT_FILTERS]);

  // 1a. Fresh / unclaimed state {} -> 0/4 honored monuments & 0/4 mastered execution bursts + exact stats
  const freshMonuments = warMonumentsModel({ dim: 0 });
  assert.equal(freshMonuments.filter, 'all');
  assert.equal(freshMonuments.all.length, 4);
  assert.equal(freshMonuments.entries.length, 4);
  assert.equal(freshMonuments.honoredCount, 0);
  assert.equal(freshMonuments.totalCount, 4);
  assert.equal(freshMonuments.shortTally, tx('ui.books:rq_mn_short', { n: 0 }) || '0/4');
  assert.equal(freshMonuments.tallyText, tx('ui.books:rq_mn_tally', { n: 0 }) || '0/4 honored');
  assert.equal(freshMonuments.selectedMonumentId, null);

  const expectedMonuments: readonly [WarMonumentId, number, string][] = [
    ['dawn_paladin_cenotaph', 22, '22m'],
    ['glacial_vanguard_stele', 18, '18m'],
    ['tempest_valkyrie_obelisk', 24, '24m'],
    ['nightlord_requiem_spire', 20, '20m'],
  ];
  for (let i = 0; i < expectedMonuments.length; i++) {
    const [id, auraRadiusM, auraText] = expectedMonuments[i];
    const mn = freshMonuments.all[i];
    assert.equal(mn.id, id);
    assert.equal(mn.auraRadiusM, auraRadiusM);
    assert.equal(mn.auraText, auraText);
    assert.ok(mn.name.length > 0, `monument ${id} has non-empty name`);
    assert.ok(mn.courtLabel.length > 0, `monument ${id} has non-empty courtLabel`);
    assert.ok(mn.auraSummary.length > 0, `monument ${id} has non-empty auraSummary`);
    assert.ok(mn.accent.length > 0, `monument ${id} has accent`);
    assert.equal(mn.honored, false);
    assert.equal(mn.selected, false);
    assert.equal(mn.statusLabel, tx('ui.books:rq_mn_uncl') || 'Unclaimed');
    assert.equal(mn.actionLabel, tx('ui.books:rq_mn_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshMonuments, 'warMonumentsModel(fresh)');

  const freshExecutions = executionBurstsModel({});
  assert.equal(freshExecutions.elementFilter, 'all');
  assert.equal(freshExecutions.all.length, 4);
  assert.equal(freshExecutions.entries.length, 4);
  assert.equal(freshExecutions.masteredCount, 0);
  assert.equal(freshExecutions.totalCount, 4);
  assert.equal(freshExecutions.tallyText, tx('ui.books:rq_ex_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshExecutions.selectedExecutionId, null);

  const expectedExecutions: readonly [
    ExecutionBurstId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_verdict_cleave', 'solar', 6.5, '6.5m'],
    ['glacial_shatter_judgment', 'frost', 6, '6m'],
    ['tempest_thunder_verdict', 'storm', 7, '7m'],
    ['nightlord_destined_end', 'void', 7.5, '7.5m'],
  ];
  for (let i = 0; i < expectedExecutions.length; i++) {
    const [id, element, radiusM, radiusText] = expectedExecutions[i];
    const ex = freshExecutions.all[i];
    assert.equal(ex.id, id);
    assert.equal(ex.element, element);
    assert.equal(ex.radiusM, radiusM);
    assert.equal(ex.radiusText, radiusText);
    assert.ok(ex.name.length > 0, `execution ${id} has non-empty name`);
    assert.ok(ex.verdictTag.length > 0, `execution ${id} has non-empty verdictTag`);
    assert.ok(ex.burstSummary.length > 0, `execution ${id} has non-empty burstSummary`);
    assert.ok(ex.finisherSummary.length > 0, `execution ${id} has non-empty finisherSummary`);
    assert.ok(ex.accent.length > 0, `execution ${id} has accent`);
    assert.equal(ex.mastered, false);
    assert.equal(ex.selected, false);
  }
  assertAllDisplayStringsSafe(freshExecutions, 'executionBurstsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const monumentAliases: readonly [string | null | undefined, WarMonumentId | null][] = [
    ['dawn_paladin_cenotaph', 'dawn_paladin_cenotaph'],
    ['dawn_paladin', 'dawn_paladin_cenotaph'],
    ['dawn_cenotaph', 'dawn_paladin_cenotaph'],
    ['paladin_cenotaph', 'dawn_paladin_cenotaph'],
    ['solar_cenotaph', 'dawn_paladin_cenotaph'],
    ['cenotaph', 'dawn_paladin_cenotaph'],
    ['paladin', 'dawn_paladin_cenotaph'],
    ['ignis', 'dawn_paladin_cenotaph'],
    ['luminarch', 'dawn_paladin_cenotaph'],
    ['  DAWN-PALADIN-CENOTAPH  ', 'dawn_paladin_cenotaph'],
    ['glacial_vanguard_stele', 'glacial_vanguard_stele'],
    ['glacial_vanguard', 'glacial_vanguard_stele'],
    ['vanguard_stele', 'glacial_vanguard_stele'],
    ['frost_stele', 'glacial_vanguard_stele'],
    ['stele', 'glacial_vanguard_stele'],
    ['vanguard', 'glacial_vanguard_stele'],
    ['glacies', 'glacial_vanguard_stele'],
    ['  Frost Stele ', 'glacial_vanguard_stele'],
    ['tempest_valkyrie_obelisk', 'tempest_valkyrie_obelisk'],
    ['tempest_valkyrie', 'tempest_valkyrie_obelisk'],
    ['valkyrie_obelisk', 'tempest_valkyrie_obelisk'],
    ['storm_obelisk', 'tempest_valkyrie_obelisk'],
    ['obelisk', 'tempest_valkyrie_obelisk'],
    ['valkyrie', 'tempest_valkyrie_obelisk'],
    ['vajra', 'tempest_valkyrie_obelisk'],
    ['  STORM-OBELISK  ', 'tempest_valkyrie_obelisk'],
    ['nightlord_requiem_spire', 'nightlord_requiem_spire'],
    ['nightlord_requiem', 'nightlord_requiem_spire'],
    ['requiem_spire', 'nightlord_requiem_spire'],
    ['void_spire', 'nightlord_requiem_spire'],
    ['eclipse_spire', 'nightlord_requiem_spire'],
    ['requiem', 'nightlord_requiem_spire'],
    ['spire', 'nightlord_requiem_spire'],
    ['kalanasa', 'nightlord_requiem_spire'],
    ['  Void Spire ', 'nightlord_requiem_spire'],
    ['', null],
    ['   ', null],
    ['unknown_monument', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of monumentAliases) {
    assert.equal(
      normalizeWarMonumentId(raw),
      expected,
      `normalizeWarMonumentId(${JSON.stringify(raw)})`,
    );
  }

  const monumentFilterAliases: readonly [string | null | undefined, MonumentFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['honored', 'honored'],
    ['lit', 'honored'],
    ['claimed', 'honored'],
    ['active', 'honored'],
    ['raised', 'honored'],
    ['awake', 'honored'],
    ['ready', 'honored'],
    ['  HONORED  ', 'honored'],
    ['unclaimed', 'unclaimed'],
    ['locked', 'unclaimed'],
    ['dormant', 'unclaimed'],
    ['stilled', 'unclaimed'],
    ['inactive', 'unclaimed'],
    ['idle', 'unclaimed'],
    ['pending', 'unclaimed'],
    ['sealed', 'unclaimed'],
    ['  SEALED  ', 'unclaimed'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of monumentFilterAliases) {
    assert.equal(
      normalizeMonumentFilter(raw),
      expected,
      `normalizeMonumentFilter(${JSON.stringify(raw)})`,
    );
  }

  const executionAliases: readonly [string | null | undefined, ExecutionBurstId | null][] = [
    ['solar_verdict_cleave', 'solar_verdict_cleave'],
    ['solar_verdict', 'solar_verdict_cleave'],
    ['verdict_cleave', 'solar_verdict_cleave'],
    ['solar_cleave', 'solar_verdict_cleave'],
    ['cleave', 'solar_verdict_cleave'],
    ['ignis', 'solar_verdict_cleave'],
    ['luminarch', 'solar_verdict_cleave'],
    ['  SOLAR-VERDICT-CLEAVE  ', 'solar_verdict_cleave'],
    ['glacial_shatter_judgment', 'glacial_shatter_judgment'],
    ['glacial_shatter', 'glacial_shatter_judgment'],
    ['shatter_judgment', 'glacial_shatter_judgment'],
    ['frost_judgment', 'glacial_shatter_judgment'],
    ['shatter', 'glacial_shatter_judgment'],
    ['judgment', 'glacial_shatter_judgment'],
    ['glacies', 'glacial_shatter_judgment'],
    ['  Frost Judgment ', 'glacial_shatter_judgment'],
    ['tempest_thunder_verdict', 'tempest_thunder_verdict'],
    ['tempest_thunder', 'tempest_thunder_verdict'],
    ['thunder_verdict', 'tempest_thunder_verdict'],
    ['storm_verdict', 'tempest_thunder_verdict'],
    ['thunder', 'tempest_thunder_verdict'],
    ['vajra', 'tempest_thunder_verdict'],
    ['  STORM-VERDICT  ', 'tempest_thunder_verdict'],
    ['nightlord_destined_end', 'nightlord_destined_end'],
    ['nightlord_destined', 'nightlord_destined_end'],
    ['destined_end', 'nightlord_destined_end'],
    ['eclipse_sever', 'nightlord_destined_end'],
    ['void_sever', 'nightlord_destined_end'],
    ['sever', 'nightlord_destined_end'],
    ['destined', 'nightlord_destined_end'],
    ['kalanasa', 'nightlord_destined_end'],
    ['  Void Sever ', 'nightlord_destined_end'],
    ['', null],
    ['   ', null],
    ['unknown_execution', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of executionAliases) {
    assert.equal(
      normalizeExecutionBurstId(raw),
      expected,
      `normalizeExecutionBurstId(${JSON.stringify(raw)})`,
    );
  }

  const executionFilterAliases: readonly [
    string | null | undefined,
    ExecutionElementFilter | null,
  ][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['fire', 'solar'],
    ['dawn', 'solar'],
    ['ember', 'solar'],
    ['sun', 'solar'],
    ['radiant', 'solar'],
    ['cleave', 'solar'],
    ['  SOLAR  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['cryo', 'frost'],
    ['rime', 'frost'],
    ['shatter', 'frost'],
    ['  FROST  ', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['thunder', 'storm'],
    ['lightning', 'storm'],
    ['arc', 'storm'],
    ['  STORM  ', 'storm'],
    ['void', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['eclipse', 'void'],
    ['dusk', 'void'],
    ['shadow', 'void'],
    ['sever', 'void'],
    ['destined', 'void'],
    ['  DESTINED  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of executionFilterAliases) {
    assert.equal(
      normalizeExecutionElementFilter(raw),
      expected,
      `normalizeExecutionElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Honored/unclaimed filtering (all, honored, unclaimed), dim, empty states,
  //     progression via flags & honoredIds, selection preservation & auto-fallback
  const emptyHonored = warMonumentsModel({ flags: new Set(), dim: 0, filter: 'honored' });
  assert.equal(emptyHonored.filter, 'honored');
  assert.equal(emptyHonored.all.length, 4);
  assert.equal(emptyHonored.entries.length, 0, 'honored filter returns 0 entries at 0/4 honored');
  assert.equal(emptyHonored.honoredCount, 0);

  const allUnclaimed = warMonumentsModel({ flags: new Set(), dim: 0, filter: 'unclaimed' });
  assert.equal(allUnclaimed.entries.length, 4, 'unclaimed filter returns all 4 at 0/4 honored');

  // Partial 2/4 via boss/domain flags + dim
  const midHonored = warMonumentsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'honored',
    selectedMonumentId: 'tempest_valkyrie_obelisk',
  });
  assert.equal(midHonored.honoredCount, 2);
  assert.equal(midHonored.shortTally, '2/4');
  assert.deepEqual(
    midHonored.entries.map((mn) => mn.id),
    ['dawn_paladin_cenotaph', 'tempest_valkyrie_obelisk'],
  );
  assert.equal(midHonored.selectedMonumentId, 'tempest_valkyrie_obelisk');
  assert.equal(midHonored.entries[1].selected, true);
  assert.equal(midHonored.entries[1].actionLabel, tx('ui.books:rq_mn_sel') || 'Focused');
  assert.equal(midHonored.entries[1].statusLabel, tx('ui.books:rq_mn_honor') || 'Honored');

  // Selection preservation in model & focus fallback when selected monument is outside visible filter
  const midUnclaimedWithOutOfFilterSel = warMonumentsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'unclaimed',
    selectedMonumentId: 'tempest_valkyrie_obelisk',
  });
  assert.deepEqual(
    midUnclaimedWithOutOfFilterSel.entries.map((mn) => mn.id),
    ['glacial_vanguard_stele', 'nightlord_requiem_spire'],
  );
  assert.equal(
    midUnclaimedWithOutOfFilterSel.selectedMonumentId,
    'tempest_valkyrie_obelisk',
    'selectedMonumentId preserved across filter change',
  );
  assert.equal(
    midUnclaimedWithOutOfFilterSel.all.find((m) => m.id === 'tempest_valkyrie_obelisk')?.selected,
    true,
  );

  // Explicit honoredIds alias resolution
  const aliasHonored = warMonumentsModel({
    honoredIds: ['cenotaph', 'requiem_spire'],
    dim: 1,
  });
  assert.equal(aliasHonored.honoredCount, 2);
  assert.deepEqual(
    aliasHonored.all.map((mn) => mn.honored),
    [true, false, false, true],
  );

  // Full 4/4 via monument:all -> unclaimed filter empty
  const fullMonuments = warMonumentsModel({
    flags: new Set(['monument:all']),
    dim: 3,
    selectedMonumentId: 'nightlord_requiem_spire',
  });
  assert.equal(fullMonuments.honoredCount, 4);
  assert.equal(fullMonuments.shortTally, '4/4');
  assert.equal(fullMonuments.tallyText, tx('ui.books:rq_mn_tally', { n: 4 }) || '4/4 honored');
  assert.ok(fullMonuments.all.every((mn) => mn.honored));
  assert.equal(fullMonuments.all[3].selected, true);
  assertAllDisplayStringsSafe(fullMonuments, 'warMonumentsModel(full)');

  const fullUnclaimedEmpty = warMonumentsModel({
    flags: new Set(['monument:all']),
    dim: 3,
    filter: 'unclaimed',
  });
  assert.equal(
    fullUnclaimedEmpty.entries.length,
    0,
    'unclaimed filter returns 0 entries at 4/4 honored',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<ExecutionElementFilter, readonly ExecutionBurstId[]>> = {
    all: EXECUTION_BURST_IDS,
    solar: ['solar_verdict_cleave'],
    frost: ['glacial_shatter_judgment'],
    storm: ['tempest_thunder_verdict'],
    void: ['nightlord_destined_end'],
  };
  for (const el of EXECUTION_ELEMENT_FILTERS) {
    const ex = executionBurstsModel({
      flags: new Set(['execution:all']),
      elementFilter: el,
    });
    assert.equal(ex.elementFilter, el);
    assert.equal(ex.all.length, 4);
    assert.equal(ex.masteredCount, 4);
    assert.deepEqual(
      ex.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching execution burst(s)`,
    );
    assertAllDisplayStringsSafe(ex, `executionBurstsModel(filter:${el})`);
  }

  // Partial execution mastery via boss/domain flags and masteredIds aliases
  const midExecutions = executionBurstsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedExecutionId: 'glacial_shatter_judgment',
  });
  assert.equal(midExecutions.masteredCount, 2);
  assert.equal(midExecutions.tallyText, tx('ui.books:rq_ex_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midExecutions.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midExecutions.all[1].selected, true);

  const aliasExecutions = executionBurstsModel({
    masteredIds: ['thunder_verdict', 'kalanasa'],
  });
  assert.equal(aliasExecutions.masteredCount, 2);
  assert.deepEqual(
    aliasExecutions.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const mfLog: MonumentFilter[] = [];
  const mnLog: WarMonumentId[] = [];
  const efLog: ExecutionElementFilter[] = [];
  const exLog: ExecutionBurstId[] = [];
  const revBeforeCustom = getMonumentsExecutionsRev();

  const customMonuments = warMonumentsModel({
    filter: 'honored',
    selectedMonumentId: 'tempest_valkyrie_obelisk',
    onFilter: (f) => mfLog.push(f),
    onSelectMonument: (id) => mnLog.push(id),
  });
  customMonuments.onFilter('unclaimed');
  customMonuments.onSelectMonument('nightlord_requiem_spire');

  const customExecutions = executionBurstsModel({
    elementFilter: 'storm',
    selectedExecutionId: 'tempest_thunder_verdict',
    onElementFilter: (el) => efLog.push(el),
    onSelectExecution: (id) => exLog.push(id),
  });
  customExecutions.onElementFilter('void');
  customExecutions.onSelectExecution('nightlord_destined_end');

  assert.deepEqual(mfLog, ['unclaimed']);
  assert.deepEqual(mnLog, ['nightlord_requiem_spire']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(exLog, ['nightlord_destined_end']);
  assert.equal(
    getMonumentsExecutionsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setMonumentFilter, selectWarMonument toggle on/off,
  //     setExecutionFilter, selectExecutionBurst toggle on/off, getMonumentsExecutionsRev bumps,
  //     resetMonumentsExecutionsState
  resetMonumentsExecutionsState();
  let rev = getMonumentsExecutionsRev();
  assert.deepEqual(getMonumentsExecutionsState(), {
    monumentFilter: 'all',
    selectedMonumentId: null,
    executionFilter: 'all',
    selectedExecutionId: null,
  });

  setMonumentFilter('all');
  assert.equal(getMonumentsExecutionsRev(), rev, 'setting identical monumentFilter is a no-op');
  setMonumentFilter('honored');
  assert.equal(getMonumentsExecutionsRev(), ++rev, 'setMonumentFilter bumps rev');
  assert.equal(getMonumentsExecutionsState().monumentFilter, 'honored');

  selectWarMonument('dawn_paladin_cenotaph');
  assert.equal(getMonumentsExecutionsRev(), ++rev, 'selectWarMonument selects and bumps rev');
  assert.equal(getMonumentsExecutionsState().selectedMonumentId, 'dawn_paladin_cenotaph');

  // Toggle off when selecting the already-selected war-monument
  selectWarMonument('dawn_paladin_cenotaph');
  assert.equal(
    getMonumentsExecutionsRev(),
    ++rev,
    'selectWarMonument toggles off when re-selected',
  );
  assert.equal(getMonumentsExecutionsState().selectedMonumentId, null);

  selectWarMonument(null);
  assert.equal(
    getMonumentsExecutionsRev(),
    rev,
    'selectWarMonument(null) when already null is idempotent',
  );

  selectWarMonument('tempest_valkyrie_obelisk');
  assert.equal(getMonumentsExecutionsRev(), ++rev);
  selectWarMonument(null);
  assert.equal(
    getMonumentsExecutionsRev(),
    ++rev,
    'selectWarMonument(null) clears active selection',
  );
  assert.equal(getMonumentsExecutionsState().selectedMonumentId, null);

  setExecutionFilter('all');
  assert.equal(getMonumentsExecutionsRev(), rev, 'setting identical executionFilter is a no-op');
  setExecutionFilter('frost');
  assert.equal(getMonumentsExecutionsRev(), ++rev, 'setExecutionFilter bumps rev');
  assert.equal(getMonumentsExecutionsState().executionFilter, 'frost');

  selectExecutionBurst('nightlord_destined_end');
  assert.equal(getMonumentsExecutionsRev(), ++rev, 'selectExecutionBurst selects and bumps rev');
  assert.equal(getMonumentsExecutionsState().selectedExecutionId, 'nightlord_destined_end');

  // Toggle off when selecting the already-selected execution burst
  selectExecutionBurst('nightlord_destined_end');
  assert.equal(
    getMonumentsExecutionsRev(),
    ++rev,
    'selectExecutionBurst toggles off when re-selected',
  );
  assert.equal(getMonumentsExecutionsState().selectedExecutionId, null);

  selectExecutionBurst(null);
  assert.equal(
    getMonumentsExecutionsRev(),
    rev,
    'selectExecutionBurst(null) when already null is idempotent',
  );

  selectExecutionBurst('solar_verdict_cleave');
  assert.equal(getMonumentsExecutionsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeMonuments = warMonumentsModel();
  assert.equal(storeMonuments.filter, 'honored');
  storeMonuments.onFilter('unclaimed');
  assert.equal(getMonumentsExecutionsRev(), ++rev);
  storeMonuments.onSelectMonument('nightlord_requiem_spire');
  assert.equal(getMonumentsExecutionsRev(), ++rev);
  assert.equal(getMonumentsExecutionsState().selectedMonumentId, 'nightlord_requiem_spire');

  const storeExecutions = executionBurstsModel();
  assert.equal(storeExecutions.elementFilter, 'frost');
  assert.equal(storeExecutions.selectedExecutionId, 'solar_verdict_cleave');
  storeExecutions.onElementFilter('void');
  assert.equal(getMonumentsExecutionsRev(), ++rev);
  storeExecutions.onSelectExecution('tempest_thunder_verdict');
  assert.equal(getMonumentsExecutionsRev(), ++rev);
  assert.equal(getMonumentsExecutionsState().selectedExecutionId, 'tempest_thunder_verdict');

  resetMonumentsExecutionsState();
  assert.equal(getMonumentsExecutionsRev(), ++rev, 'resetMonumentsExecutionsState bumps rev when dirty');
  assert.deepEqual(getMonumentsExecutionsState(), {
    monumentFilter: 'all',
    selectedMonumentId: null,
    executionFilter: 'all',
    selectedExecutionId: null,
  });
  resetMonumentsExecutionsState();
  assert.equal(getMonumentsExecutionsRev(), rev, 'second resetMonumentsExecutionsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Requiem Interactive Harness for Tests 2 & 3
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

const REQUIEM_WORDS: RequiemWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  wellspringTab: tx('ui.books:ws_tab') || 'WELLS',
  chronicleTab: tx('ui.books:ch_tab') || 'CHIME',
  requiemTab: tx('ui.books:rq_tab') || 'OATHS',
  leftTitle: tx('ui.books:rq_left_title') || 'War Monuments',
  rightTitle: tx('ui.books:rq_right_title') || 'Executions',
  monumentFilters: {
    all: tx('ui.books:rq_mf_all') || 'ALL',
    honored: tx('ui.books:rq_mf_honored') || 'HONORED',
    unclaimed: tx('ui.books:rq_mf_unclaimed') || 'UNCLAIMED',
  },
  executionFilters: {
    all: tx('ui.books:rq_ef_all') || 'ALL',
    solar: tx('ui.books:rq_ef_solar') || 'SOLAR',
    frost: tx('ui.books:rq_ef_frost') || 'FROST',
    storm: tx('ui.books:rq_ef_storm') || 'STORM',
    void: tx('ui.books:rq_ef_void') || 'VOID',
  },
  emptyMonument: tx('ui.books:rq_mn_empty') || 'No monuments in this filter',
  emptyExecution: tx('ui.books:rq_ex_empty') || 'No finishers in this element',
};

function createInteractiveRequiemJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  honoredIds?: readonly string[];
  masteredIds?: readonly string[];
  monumentFilter?: MonumentFilterKey;
  selectedMonumentId?: WarMonumentKey | null;
  executionFilter?: ExecutionFilterKey;
  selectedExecutionId?: ExecutionBurstKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    monumentFilter: (opts.monumentFilter ?? 'all') as MonumentFilterKey,
    selectedMonumentId:
      opts.selectedMonumentId !== undefined
        ? opts.selectedMonumentId
        : (null as WarMonumentKey | null),
    executionFilter: (opts.executionFilter ?? 'all') as ExecutionFilterKey,
    selectedExecutionId:
      opts.selectedExecutionId !== undefined
        ? opts.selectedExecutionId
        : (null as ExecutionBurstKey | null),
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

    const mm = warMonumentsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      honoredIds: opts.honoredIds,
      filter: state.monumentFilter,
      selectedMonumentId: state.selectedMonumentId,
      onFilter: (f) => {
        state.monumentFilter = f;
      },
      onSelectMonument: (id) => {
        state.selectedMonumentId =
          opts.toggleSelection && state.selectedMonumentId === id ? null : id;
      },
    });

    const em = executionBurstsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.executionFilter,
      selectedExecutionId: state.selectedExecutionId,
      onElementFilter: (el) => {
        state.executionFilter = el;
      },
      onSelectExecution: (id) => {
        state.selectedExecutionId =
          opts.toggleSelection && state.selectedExecutionId === id ? null : id;
      },
    });

    const requiem: RequiemSpreadView = {
      monumentFilter: mm.filter,
      monuments: mm.entries.map((mn) => ({
        id: mn.id,
        name: mn.name,
        courtLabel: mn.courtLabel,
        auraRadiusM: mn.auraRadiusM,
        auraText: mn.auraText,
        auraSummary: mn.auraSummary,
        honored: mn.honored,
        statusLabel: mn.statusLabel,
        selected: mn.selected,
        actionLabel: mn.actionLabel,
        accent: mn.accent,
      })),
      monumentShortTally: mm.shortTally,
      monumentTally: mm.tallyText,
      selectedMonumentId: mm.selectedMonumentId,
      executionFilter: em.elementFilter,
      executions: em.entries.map((ex) => ({
        id: ex.id,
        element: ex.element,
        name: ex.name,
        radiusM: ex.radiusM,
        radiusText: ex.radiusText,
        verdictTag: ex.verdictTag,
        burstSummary: ex.burstSummary,
        finisherSummary: ex.finisherSummary,
        mastered: ex.mastered,
        selected: ex.selected,
        accent: ex.accent,
      })),
      executionTally: em.tallyText,
      selectedExecutionId: em.selectedExecutionId,
      words: REQUIEM_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onWellspringMode: () => {
        state.standingMode = 'wellspring';
      },
      onChronicleMode: () => {
        state.standingMode = 'chronicle';
      },
      onMonumentFilter: (f) => mm.onFilter(f),
      onSelectMonument: (id) => mm.onSelectMonument(id),
      onExecutionFilter: (el) => em.onElementFilter(el),
      onSelectExecution: (id) => em.onSelectExecution(id),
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
      requiem,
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
// 2. Requiem 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('requiem 2-page spread renders fresh, endgame (4/4 honored, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof requiemPages, 'function');
  assert.equal(typeof requiemLeftPage, 'function');
  assert.equal(typeof requiemRightPage, 'function');
  assert.equal(typeof requiemFocusId, 'function');
  assert.equal(typeof requiemRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(REQUIEM_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(REQUIEM_WORDS.wellspringTab, SMALL) <= 26, 'wellspringTab (WELLS) fits 30px pill');
  assert.ok(measure(REQUIEM_WORDS.chronicleTab, SMALL) <= 26, 'chronicleTab (CHIME) fits 30px pill');
  assert.ok(measure(REQUIEM_WORDS.requiemTab, SMALL) <= 28, 'requiemTab (OATHS) fits 32px pill');
  assert.ok(measure(REQUIEM_WORDS.monumentFilters.all, SMALL) <= 13, 'ALL fits 17px chip');
  assert.ok(measure(REQUIEM_WORDS.monumentFilters.honored, SMALL) <= 30, 'HONORED fits 34px chip');
  assert.ok(measure(REQUIEM_WORDS.monumentFilters.unclaimed, SMALL) <= 40, 'UNCLAIMED fits 44px chip');
  assert.ok(measure(REQUIEM_WORDS.executionFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(REQUIEM_WORDS.executionFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(REQUIEM_WORDS.executionFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(REQUIEM_WORDS.executionFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(REQUIEM_WORDS.executionFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Unclaimed: 0/4 honored + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveRequiemJournal({
      standingMode: 'requiem',
      flags: new Set(),
      dim: 0,
      monumentFilter: 'all',
      selectedMonumentId: null,
      executionFilter: 'all',
      selectedExecutionId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.requiem!.monumentShortTally, '0/4');
    assert.equal(freshView.requiem!.monuments.length, 4);
    assert.equal(freshView.requiem!.executions.length, 4);
    assert.equal(requiemFocusId(freshView.requiem!), 'rq.mn.dawn_paladin_cenotaph');
    assert.equal(requiemRightFocusId(freshView.requiem!), 'rq.ex.solar_verdict_cleave');
    auditBookSpread(freshView, ui, w, h, `requiem-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 honored + 4/4 mastered + focused monument & focused execution
    const endgameHarness = createInteractiveRequiemJournal({
      standingMode: 'requiem',
      flags: new Set([
        'monument:all',
        'execution:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      monumentFilter: 'all',
      selectedMonumentId: 'nightlord_requiem_spire',
      executionFilter: 'all',
      selectedExecutionId: 'nightlord_destined_end',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.requiem!.monumentShortTally, '4/4');
    assert.equal(
      endgameView.requiem!.monumentTally,
      tx('ui.books:rq_mn_tally', { n: 4 }) || '4/4 honored',
    );
    assert.equal(
      endgameView.requiem!.executionTally,
      tx('ui.books:rq_ex_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.requiem!.monuments.filter((mn) => mn.honored).length, 4);
    assert.equal(endgameView.requiem!.executions.filter((ex) => ex.mastered).length, 4);
    assert.equal(requiemFocusId(endgameView.requiem!), 'rq.mn.nightlord_requiem_spire');
    assert.equal(requiemRightFocusId(endgameView.requiem!), 'rq.ex.nightlord_destined_end');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `requiem-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Executions") and rq.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'rq.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts rq.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before rq.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(REQUIEM_WORDS.rightTitle, rightHeadingNode.w),
      REQUIEM_WORDS.rightTitle,
      `${w}x${h}: right heading "${REQUIEM_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(REQUIEM_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'rq.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: rq.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and rq.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'rq.tab.atlas',
      'rq.tab.wellspring',
      'rq.tab.chronicle',
      'rq.tab.requiem',
      'rq.mf.all',
      'rq.mf.honored',
      'rq.mf.unclaimed',
      'rq.left.tally',
      'rq.right.tally',
      'rq.ef.all',
      'rq.ef.solar',
      'rq.ef.frost',
      'rq.ef.storm',
      'rq.ef.void',
      'rq.mn.dawn_paladin_cenotaph',
      'rq.mn.glacial_vanguard_stele',
      'rq.mn.tempest_valkyrie_obelisk',
      'rq.mn.nightlord_requiem_spire',
      'rq.ex.solar_verdict_cleave',
      'rq.ex.glacial_shatter_judgment',
      'rq.ex.tempest_thunder_verdict',
      'rq.ex.nightlord_destined_end',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Requiem mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'rq.tab.requiem' && t.text === 'OATHS'),
      `${w}x${h}: rq.tab.requiem renders "OATHS" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 War-Monuments + 4 Execution Bursts) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...WAR_MONUMENT_KEYS.map((id) => `rq.mn.${id}`),
      ...EXECUTION_BURST_KEYS.map((id) => `rq.ex.${id}`),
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

    // 2c. Filtered single-item state: 1 honored monument + solar execution filter
    const singleItemHarness = createInteractiveRequiemJournal({
      standingMode: 'requiem',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      monumentFilter: 'honored',
      selectedMonumentId: 'dawn_paladin_cenotaph',
      executionFilter: 'solar',
      selectedExecutionId: 'solar_verdict_cleave',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.requiem!.monuments.map((m) => m.id),
      ['dawn_paladin_cenotaph'],
    );
    assert.deepEqual(
      singleItemView.requiem!.executions.map((e) => e.id),
      ['solar_verdict_cleave'],
    );
    auditBookSpread(singleItemView, ui, w, h, `requiem-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: honored when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveRequiemJournal({
      standingMode: 'requiem',
      flags: new Set(),
      dim: 0,
      monumentFilter: 'honored',
      selectedMonumentId: 'dawn_paladin_cenotaph',
      executionFilter: 'frost',
      selectedExecutionId: 'glacial_shatter_judgment',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.requiem!.monumentShortTally, '0/4');
    assert.equal(starterEmptyView.requiem!.monuments.length, 0);
    assert.deepEqual(
      starterEmptyView.requiem!.executions.map((ex) => ex.id),
      ['glacial_shatter_judgment'],
    );
    assert.equal(requiemFocusId(starterEmptyView.requiem!), 'rq.mf.honored');
    assert.equal(requiemRightFocusId(starterEmptyView.requiem!), 'rq.ex.glacial_shatter_judgment');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `requiem-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'rq.mn.empty'),
      `${w}x${h}: honored filter at 0/4 mounts rq.mn.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'rq.ex.glacial_shatter_judgment'),
      `${w}x${h}: frost filter mounts rq.ex.glacial_shatter_judgment`,
    );

    // 2e. Endgame Empty Filter: unclaimed when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveRequiemJournal({
      standingMode: 'requiem',
      flags: new Set(['monument:all', 'execution:all']),
      dim: 3,
      monumentFilter: 'unclaimed',
      selectedMonumentId: null,
      executionFilter: 'void',
      selectedExecutionId: 'nightlord_destined_end',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.requiem!.monuments.length, 0);
    assert.deepEqual(
      endgameEmptyView.requiem!.executions.map((ex) => ex.id),
      ['nightlord_destined_end'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `requiem-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'rq.mn.empty'),
      `${w}x${h}: unclaimed filter at 4/4 mounts rq.mn.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'rq.ex.nightlord_destined_end'),
      `${w}x${h}: void filter mounts rq.ex.nightlord_destined_end`,
    );

    // 2f. Explicit empty right-page execution state mounts rq.ex.empty and falls back focus to rq.ef.storm
    const emptyExecBase = freshHarness.buildView();
    const emptyExecSpread: RequiemSpreadView = {
      ...emptyExecBase.requiem!,
      executionFilter: 'storm',
      executions: [],
      selectedExecutionId: null,
    };
    assert.equal(requiemRightFocusId(emptyExecSpread), 'rq.ef.storm');
    const emptyExecAudit = auditBookSpread(
      { ...emptyExecBase, requiem: emptyExecSpread },
      ui,
      w,
      h,
      `requiem-empty-exec/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyExecAudit.nodes.some((n) => n.id === 'rq.ex.empty'),
      `${w}x${h}: empty execution list mounts rq.ex.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Requiem 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Requiem (OATHS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveRequiemJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      monumentFilter: 'all',
      selectedMonumentId: null,
      executionFilter: 'all',
      selectedExecutionId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.requiem (OATHS) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-requiem/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.requiem',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.requiem' && t.text === 'OATHS'),
      `${w}x${h}: jr.atlas.requiem renders "OATHS" with zero truncation`,
    );

    // Activate jr.atlas.requiem -> switches to standingMode: 'requiem'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.requiem')!.node);
    assert.equal(
      harness.state.standingMode,
      'requiem',
      `${w}x${h}: activating jr.atlas.requiem enters requiem mode`,
    );

    // 3b. Click every monument filter chip (rq.mf.honored / unclaimed / all)
    for (const mfKey of ['honored', 'unclaimed', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rq-pre-mf-${mfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `rq.mf.${mfKey}`);
      assert.ok(chip, `${w}x${h}: monument filter chip rq.mf.${mfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.monumentFilter, mfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.requiem!.monumentFilter, mfKey);
      if (mfKey === 'honored') assert.equal(nextView.requiem!.monuments.length, 2);
      if (mfKey === 'unclaimed') assert.equal(nextView.requiem!.monuments.length, 2);
      if (mfKey === 'all') assert.equal(nextView.requiem!.monuments.length, 4);
      auditBookSpread(nextView, ui, w, h, `rq-mf-${mfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental execution filter chip (rq.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rq-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `rq.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: execution filter chip rq.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.executionFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.requiem!.executionFilter, efKey);
      assert.equal(nextView.requiem!.executions.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `rq-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every war-monument card (select & toggle off)
    for (const mnId of WAR_MONUMENT_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rq-pre-mn-${mnId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `rq.mn.${mnId}`);
      assert.ok(card, `${w}x${h}: monument card rq.mn.${mnId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedMonumentId, mnId);
      auditBookSpread(harness.buildView(), ui, w, h, `rq-mn-${mnId}/${w}x${h}`, violations);
    }
    const curMnCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `rq-mn-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `rq.mn.${harness.state.selectedMonumentId}`)!;
    activateNode(curMnCard.node);
    assert.equal(
      harness.state.selectedMonumentId,
      null,
      `${w}x${h}: re-clicking war-monument toggles focus off`,
    );

    // 3e. Click every execution card (select & toggle off)
    for (const exId of EXECUTION_BURST_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rq-pre-ex-${exId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `rq.ex.${exId}`);
      assert.ok(card, `${w}x${h}: execution card rq.ex.${exId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedExecutionId, exId);
      auditBookSpread(harness.buildView(), ui, w, h, `rq-ex-${exId}/${w}x${h}`, violations);
    }
    const curExCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `rq-ex-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `rq.ex.${harness.state.selectedExecutionId}`)!;
    activateNode(curExCard.node);
    assert.equal(
      harness.state.selectedExecutionId,
      null,
      `${w}x${h}: re-clicking execution art toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select war-monuments 0..3 and focus rq.mn.*
    harness.state.selectedMonumentId = null;
    for (let i = 0; i < WAR_MONUMENT_KEYS.length; i++) {
      const expectedMn = WAR_MONUMENT_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedMonumentId, expectedMn);
      assert.equal(ui.focused(), `rq.mn.${expectedMn}`);
    }

    // Left-page focus (rq.mn.* / rq.mf.*): ArrowRight / ArrowLeft cycle monument filter chips
    ui.focusOn('rq.mf.all');
    harness.state.monumentFilter = 'all';
    const kMfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-mfr1/${w}x${h}`, violations);
    kMfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.monumentFilter, 'honored');
    assert.equal(ui.focused(), 'rq.mf.honored');

    const kMfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-mfr2/${w}x${h}`, violations);
    kMfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.monumentFilter, 'unclaimed');
    assert.equal(ui.focused(), 'rq.mf.unclaimed');

    const kMfLeft = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-mfl1/${w}x${h}`, violations);
    kMfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.monumentFilter, 'honored');
    assert.equal(ui.focused(), 'rq.mf.honored');

    // Enter on focused rq.mf.all restores 'all'
    ui.focusOn('rq.mf.all');
    const kEnterMf = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-enter-mf/${w}x${h}`, violations);
    kEnterMf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.monumentFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through monuments & Enter selects focused monument
    harness.state.selectedMonumentId = 'dawn_paladin_cenotaph';
    ui.focusOn('rq.mn.dawn_paladin_cenotaph');
    const kMnDn = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-mndn/${w}x${h}`, violations);
    kMnDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedMonumentId, 'glacial_vanguard_stele');
    assert.equal(ui.focused(), 'rq.mn.glacial_vanguard_stele');

    const kMnUp = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-mnup/${w}x${h}`, violations);
    kMnUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedMonumentId, 'dawn_paladin_cenotaph');
    assert.equal(ui.focused(), 'rq.mn.dawn_paladin_cenotaph');

    // Enter on focused rq.mn.tempest_valkyrie_obelisk selects it
    ui.focusOn('rq.mn.tempest_valkyrie_obelisk');
    const kEnterMn = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-enter-mn/${w}x${h}`, violations);
    kEnterMn.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedMonumentId, 'tempest_valkyrie_obelisk');

    // Right-page focus (rq.ef.* / rq.ex.*): ArrowRight / ArrowLeft cycle elemental execution filters
    ui.focusOn('rq.ef.all');
    harness.state.executionFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.executionFilter, 'solar');
    assert.equal(ui.focused(), 'rq.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.executionFilter, 'frost');
    assert.equal(ui.focused(), 'rq.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.executionFilter, 'solar');

    // Enter on focused rq.ef.all restores 'all'
    ui.focusOn('rq.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.executionFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through executions & Enter selects/toggles focused execution
    harness.state.selectedExecutionId = 'solar_verdict_cleave';
    ui.focusOn('rq.ex.solar_verdict_cleave');
    const kExDn = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-exdn/${w}x${h}`, violations);
    kExDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedExecutionId, 'glacial_shatter_judgment');
    assert.equal(ui.focused(), 'rq.ex.glacial_shatter_judgment');

    const kExUp = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-exup/${w}x${h}`, violations);
    kExUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedExecutionId, 'solar_verdict_cleave');

    ui.focusOn('rq.ex.nightlord_destined_end');
    const kEnterEx = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-enter-ex/${w}x${h}`, violations);
    kEnterEx.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedExecutionId, 'nightlord_destined_end');

    // Enter again on already-selected execution toggles selection off
    const kEnterExOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `rq-k-enter-ex-off/${w}x${h}`,
      violations,
    );
    kEnterExOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedExecutionId, null);

    // Tab traversal across focusable nodes on the Requiem spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-tab-nav/${w}x${h}`, violations);
    const focusableRqIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('rq.'))
      .map((n) => n.id);
    assert.ok(
      focusableRqIds.length >= 16,
      `${w}x${h}: Requiem exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableRqIds.length})`,
    );
    ui.focusOn(focusableRqIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: wellspring, chronicle, atlas -> round-trip to requiem
    ui.focusOn('rq.tab.wellspring');
    const kTabWellspring = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-tab-ws/${w}x${h}`, violations);
    kTabWellspring.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'wellspring');

    harness.state.standingMode = 'requiem';
    ui.focusOn('rq.tab.chronicle');
    const kTabChronicle = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-tab-ch/${w}x${h}`, violations);
    kTabChronicle.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'chronicle');

    harness.state.standingMode = 'requiem';
    ui.focusOn('rq.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `rq-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'requiem';
    const rqRound = auditBookSpread(harness.buildView(), ui, w, h, `rq-round/${w}x${h}`, violations);
    activateNode(rqRound.nodes.find((n) => n.id === 'rq.tab.wellspring')!.node);
    assert.equal(harness.state.standingMode, 'wellspring');
    activateNode(rqRound.nodes.find((n) => n.id === 'rq.tab.chronicle')!.node);
    assert.equal(harness.state.standingMode, 'chronicle');
    activateNode(rqRound.nodes.find((n) => n.id === 'rq.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.requiem')!.node);
    assert.equal(
      harness.state.standingMode,
      'requiem',
      `${w}x${h}: jr.atlas.requiem round-trips back to requiem`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Requiem navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:rq_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:rq_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedRqKeys = [
    'ui.books:rq_tab',
    'ui.books:rq_left_title',
    'ui.books:rq_right_title',
    'ui.books:rq_mf_all',
    'ui.books:rq_mf_honored',
    'ui.books:rq_mf_unclaimed',
    'ui.books:rq_mn_short',
    'ui.books:rq_mn_tally',
    'ui.books:rq_mn_honor',
    'ui.books:rq_mn_uncl',
    'ui.books:rq_mn_sel',
    'ui.books:rq_mn_pick',
    'ui.books:rq_mn_rad',
    'ui.books:rq_mn_empty',
    'ui.books:rq_mn_n.dawn_paladin_cenotaph',
    'ui.books:rq_mn_n.glacial_vanguard_stele',
    'ui.books:rq_mn_n.tempest_valkyrie_obelisk',
    'ui.books:rq_mn_n.nightlord_requiem_spire',
    'ui.books:rq_mn_c.dawn_paladin_cenotaph',
    'ui.books:rq_mn_c.glacial_vanguard_stele',
    'ui.books:rq_mn_c.tempest_valkyrie_obelisk',
    'ui.books:rq_mn_c.nightlord_requiem_spire',
    'ui.books:rq_mn_a.dawn_paladin_cenotaph',
    'ui.books:rq_mn_a.glacial_vanguard_stele',
    'ui.books:rq_mn_a.tempest_valkyrie_obelisk',
    'ui.books:rq_mn_a.nightlord_requiem_spire',
    'ui.books:rq_ef_all',
    'ui.books:rq_ef_solar',
    'ui.books:rq_ef_frost',
    'ui.books:rq_ef_storm',
    'ui.books:rq_ef_void',
    'ui.books:rq_ex_tally',
    'ui.books:rq_ex_rad',
    'ui.books:rq_ex_empty',
    'ui.books:rq_ex_n.solar_verdict_cleave',
    'ui.books:rq_ex_n.glacial_shatter_judgment',
    'ui.books:rq_ex_n.tempest_thunder_verdict',
    'ui.books:rq_ex_n.nightlord_destined_end',
    'ui.books:rq_ex_t.solar_verdict_cleave',
    'ui.books:rq_ex_t.glacial_shatter_judgment',
    'ui.books:rq_ex_t.tempest_thunder_verdict',
    'ui.books:rq_ex_t.nightlord_destined_end',
    'ui.books:rq_ex_b.solar_verdict_cleave',
    'ui.books:rq_ex_b.glacial_shatter_judgment',
    'ui.books:rq_ex_b.tempest_thunder_verdict',
    'ui.books:rq_ex_b.nightlord_destined_end',
    'ui.books:rq_ex_f.solar_verdict_cleave',
    'ui.books:rq_ex_f.glacial_shatter_judgment',
    'ui.books:rq_ex_f.tempest_thunder_verdict',
    'ui.books:rq_ex_f.nightlord_destined_end',
  ] as const;

  assert.equal(expectedRqKeys.length, 50, 'expectedRqKeys enumerates all 50 ui.books:rq_* keys');

  // Verify every ui.books:rq_* key present in the catalog is covered and audited
  const catalogRqKeys = textIds().filter((id) => id.startsWith('ui.books:rq_'));
  assert.equal(
    catalogRqKeys.length,
    expectedRqKeys.length,
    `catalog includes all ${expectedRqKeys.length} ui.books:rq_* keys`,
  );

  const allAuditKeys = Array.from(new Set([...expectedRqKeys, ...catalogRqKeys]));
  const sampleSlots = { n: 4, m: '6.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertRequiemPixelFontSafe(resolved, key, TEXT);
    assertRequiemPixelFontSafe(resolved, key, SMALL);
  }
});
