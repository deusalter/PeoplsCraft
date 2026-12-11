// Milestone C39 QA & Visual Audit Tests:
// 1. sanctuaryBraziersModel & aegisDomesModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sanctuary Oath-Braziers:
//    solar_hearth_brazier, glacial_cairn_brazier, tempest_arc_brazier, nightlord_censer_brazier;
//    exact aura radii 18m, 16m, 20m, 22m; all 4 Elemental Aegis-Ward Domes:
//    solar_bastion_dome, glacial_prism_aegis, tempest_vortex_barrier, nightlord_eclipse_sanctum;
//    exact dome radii 5.5m, 5m, 6m, 6.5m; exact elements solar, frost, storm, void).
// 2. Aegis 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/unlit (0/4 kindled, 0/4 mastered), full endgame (4/4 kindled, 4/4 mastered,
//    focused brazier + focused dome), filtered single-item, starter empty filter
//    (kindled when 0/4 + frost filter), endgame empty filter (unlit when 4/4 + void filter),
//    empty dome list (ag.dm.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Aegis Domes") and ag.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    ag.* nodes (ag.tab.*, ag.bf.*, ag.br.*, ag.ef.*, ag.dm.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.aegis
//    (AEGIS) with zero overlap/truncation, switches to 'aegis', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across brazier filters, braziers,
//    elemental dome filters, aegis domes (select/toggle), and tab jumps
//    (atlas / solstice / vesper / aegis) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:ag_* catalog coverage:
//    every ag_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  AEGIS_DOME_KEYS,
  type AegisSpreadView,
  type AegisWords,
  BRAZIER_FILTER_KEYS,
  DOME_FILTER_KEYS,
  SANCTUARY_BRAZIER_KEYS,
  aegisFocusId,
  aegisLeftPage,
  aegisPages,
  aegisRightFocusId,
  aegisRightPage,
} from '../../src/ui/kit/screens/books/aegis';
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
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  AEGIS_DOME_IDS,
  BRAZIER_FILTERS,
  DOME_ELEMENT_FILTERS,
  SANCTUARY_BRAZIER_IDS,
  aegisDomesModel,
  getBraziersAegisRev,
  getBraziersAegisState,
  normalizeAegisDomeId,
  normalizeBrazierFilter,
  normalizeDomeElementFilter,
  normalizeSanctuaryBrazierId,
  resetBraziersAegisState,
  sanctuaryBraziersModel,
  selectAegisDome,
  selectSanctuaryBrazier,
  setBrazierFilter,
  setDomeFilter,
} from '../../src/ui/models/braziersAegisGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type SanctuaryBrazierId = (typeof SANCTUARY_BRAZIER_IDS)[number];
type BrazierFilter = (typeof BRAZIER_FILTERS)[number];
type AegisDomeId = (typeof AEGIS_DOME_IDS)[number];
type DomeElementFilter = (typeof DOME_ELEMENT_FILTERS)[number];
type SanctuaryBrazierKey = (typeof SANCTUARY_BRAZIER_KEYS)[number];
type BrazierFilterKey = (typeof BRAZIER_FILTER_KEYS)[number];
type AegisDomeKey = (typeof AEGIS_DOME_KEYS)[number];
type DomeFilterKey = (typeof DOME_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Sanctuary Oath-Braziers & Elemental Aegis-Ward Domes strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (aegis.ts folds macrons via NFD).
 */
function assertAegisPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedBrazierId',
  'elementFilter',
  'selectedDomeId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertAegisPixelFontSafe(value, path, TEXT);
      assertAegisPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.aegis',
  'jr.atlas.g.',
  'ag.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('ag.'))) {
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
// 1. Pure sanctuaryBraziersModel, aegisDomesModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('sanctuaryBraziersModel & aegisDomesModel cover fresh/unlit state, exact aura & dome radii, alias normalization, kindled/unlit & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetBraziersAegisState();

  assert.deepEqual([...SANCTUARY_BRAZIER_IDS], [
    'solar_hearth_brazier',
    'glacial_cairn_brazier',
    'tempest_arc_brazier',
    'nightlord_censer_brazier',
  ]);
  assert.deepEqual([...SANCTUARY_BRAZIER_KEYS], [...SANCTUARY_BRAZIER_IDS]);
  assert.deepEqual([...BRAZIER_FILTERS], ['all', 'kindled', 'unlit']);
  assert.deepEqual([...BRAZIER_FILTER_KEYS], [...BRAZIER_FILTERS]);

  assert.deepEqual([...AEGIS_DOME_IDS], [
    'solar_bastion_dome',
    'glacial_prism_aegis',
    'tempest_vortex_barrier',
    'nightlord_eclipse_sanctum',
  ]);
  assert.deepEqual([...AEGIS_DOME_KEYS], [...AEGIS_DOME_IDS]);
  assert.deepEqual([...DOME_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...DOME_FILTER_KEYS], [...DOME_ELEMENT_FILTERS]);

  const kindledStatusWord = firstCatalogText(
    ['ui.books:ag_br_kind', 'ui.books:ag_br_kindled', 'ui.books:ag_br_lit'],
    'Kindled',
  );
  const unlitStatusWord = firstCatalogText(
    ['ui.books:ag_br_unlit', 'ui.books:ag_br_banked', 'ui.books:ag_br_cold', 'ui.books:ag_br_dim'],
    'Banked',
  );

  // 1a. Fresh / unlit state {} -> 0/4 kindled braziers & 0/4 mastered aegis domes + exact stats
  const freshBraziers = sanctuaryBraziersModel({ dim: 0 });
  assert.equal(freshBraziers.filter, 'all');
  assert.equal(freshBraziers.all.length, 4);
  assert.equal(freshBraziers.entries.length, 4);
  assert.equal(freshBraziers.kindledCount, 0);
  assert.equal(freshBraziers.totalCount, 4);
  assert.equal(freshBraziers.shortTally, tx('ui.books:ag_br_short', { n: 0 }) || '0/4');
  assert.equal(freshBraziers.tallyText, tx('ui.books:ag_br_tally', { n: 0 }) || '0/4 kindled');
  assert.equal(freshBraziers.selectedBrazierId, null);

  const expectedBraziers: readonly [SanctuaryBrazierId, number, string][] = [
    ['solar_hearth_brazier', 18, '18m'],
    ['glacial_cairn_brazier', 16, '16m'],
    ['tempest_arc_brazier', 20, '20m'],
    ['nightlord_censer_brazier', 22, '22m'],
  ];
  for (let i = 0; i < expectedBraziers.length; i++) {
    const [id, auraRadiusM, auraText] = expectedBraziers[i];
    const br = freshBraziers.all[i];
    assert.equal(br.id, id);
    assert.equal(br.auraRadiusM, auraRadiusM);
    assert.equal(br.auraText, auraText);
    assert.ok(br.name.length > 0, `brazier ${id} has non-empty name`);
    assert.ok(br.terraceLabel.length > 0, `brazier ${id} has non-empty terraceLabel`);
    assert.ok(br.auraSummary.length > 0, `brazier ${id} has non-empty auraSummary`);
    assert.ok(br.accent.length > 0, `brazier ${id} has accent`);
    assert.equal(br.kindled, false);
    assert.equal(br.selected, false);
    assert.equal(br.statusLabel, unlitStatusWord);
    assert.equal(br.actionLabel, tx('ui.books:ag_br_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshBraziers, 'sanctuaryBraziersModel(fresh)');

  const freshDomes = aegisDomesModel({});
  assert.equal(freshDomes.elementFilter, 'all');
  assert.equal(freshDomes.all.length, 4);
  assert.equal(freshDomes.entries.length, 4);
  assert.equal(freshDomes.masteredCount, 0);
  assert.equal(freshDomes.totalCount, 4);
  assert.equal(freshDomes.tallyText, tx('ui.books:ag_dm_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshDomes.selectedDomeId, null);

  const expectedDomes: readonly [
    AegisDomeId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_bastion_dome', 'solar', 5.5, '5.5m'],
    ['glacial_prism_aegis', 'frost', 5, '5m'],
    ['tempest_vortex_barrier', 'storm', 6, '6m'],
    ['nightlord_eclipse_sanctum', 'void', 6.5, '6.5m'],
  ];
  for (let i = 0; i < expectedDomes.length; i++) {
    const [id, element, radiusM, radiusText] = expectedDomes[i];
    const dm = freshDomes.all[i];
    assert.equal(dm.id, id);
    assert.equal(dm.element, element);
    assert.equal(dm.radiusM, radiusM);
    assert.equal(dm.radiusText, radiusText);
    assert.ok(dm.name.length > 0, `dome ${id} has non-empty name`);
    assert.ok(dm.domeTag.length > 0, `dome ${id} has non-empty domeTag`);
    assert.ok(dm.shellSummary.length > 0, `dome ${id} has non-empty shellSummary`);
    assert.ok(dm.effectSummary.length > 0, `dome ${id} has non-empty effectSummary`);
    assert.ok(dm.accent.length > 0, `dome ${id} has accent`);
    assert.equal(dm.mastered, false);
    assert.equal(dm.selected, false);
  }
  assertAllDisplayStringsSafe(freshDomes, 'aegisDomesModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const brazierAliases: readonly [string | null | undefined, SanctuaryBrazierId | null][] = [
    ['solar_hearth_brazier', 'solar_hearth_brazier'],
    ['hearth_brazier', 'solar_hearth_brazier'],
    ['hearth', 'solar_hearth_brazier'],
    ['solar', 'solar_hearth_brazier'],
    ['ignis', 'solar_hearth_brazier'],
    ['luminarch', 'solar_hearth_brazier'],
    ['  SOLAR-HEARTH-BRAZIER  ', 'solar_hearth_brazier'],
    ['glacial_cairn_brazier', 'glacial_cairn_brazier'],
    ['cairn_brazier', 'glacial_cairn_brazier'],
    ['cairn', 'glacial_cairn_brazier'],
    ['glacial', 'glacial_cairn_brazier'],
    ['frost', 'glacial_cairn_brazier'],
    ['glacies', 'glacial_cairn_brazier'],
    ['  Glacial Cairn Brazier ', 'glacial_cairn_brazier'],
    ['tempest_arc_brazier', 'tempest_arc_brazier'],
    ['arc_brazier', 'tempest_arc_brazier'],
    ['tempest', 'tempest_arc_brazier'],
    ['storm', 'tempest_arc_brazier'],
    ['vajra', 'tempest_arc_brazier'],
    ['  TEMPEST-ARC-BRAZIER  ', 'tempest_arc_brazier'],
    ['nightlord_censer_brazier', 'nightlord_censer_brazier'],
    ['censer_brazier', 'nightlord_censer_brazier'],
    ['censer', 'nightlord_censer_brazier'],
    ['nightlord', 'nightlord_censer_brazier'],
    ['void', 'nightlord_censer_brazier'],
    ['kalanasa', 'nightlord_censer_brazier'],
    ['  Nightlord Censer Brazier ', 'nightlord_censer_brazier'],
    ['', null],
    ['   ', null],
    ['unknown_brazier', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of brazierAliases) {
    assert.equal(
      normalizeSanctuaryBrazierId(raw),
      expected,
      `normalizeSanctuaryBrazierId(${JSON.stringify(raw)})`,
    );
  }

  const brazierFilterAliases: readonly [string | null | undefined, BrazierFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['kindled', 'kindled'],
    ['lit', 'kindled'],
    ['active', 'kindled'],
    ['  KINDLED  ', 'kindled'],
    ['  LIT  ', 'kindled'],
    ['unlit', 'unlit'],
    ['banked', 'unlit'],
    ['dormant', 'unlit'],
    ['  UNLIT  ', 'unlit'],
    ['  BANKED  ', 'unlit'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of brazierFilterAliases) {
    assert.equal(
      normalizeBrazierFilter(raw),
      expected,
      `normalizeBrazierFilter(${JSON.stringify(raw)})`,
    );
  }

  const domeAliases: readonly [string | null | undefined, AegisDomeId | null][] = [
    ['solar_bastion_dome', 'solar_bastion_dome'],
    ['bastion_dome', 'solar_bastion_dome'],
    ['solar', 'solar_bastion_dome'],
    ['ignis', 'solar_bastion_dome'],
    ['luminarch', 'solar_bastion_dome'],
    ['  SOLAR-BASTION-DOME  ', 'solar_bastion_dome'],
    ['glacial_prism_aegis', 'glacial_prism_aegis'],
    ['prism_aegis', 'glacial_prism_aegis'],
    ['glacial', 'glacial_prism_aegis'],
    ['frost', 'glacial_prism_aegis'],
    ['glacies', 'glacial_prism_aegis'],
    ['  Prism Aegis ', 'glacial_prism_aegis'],
    ['tempest_vortex_barrier', 'tempest_vortex_barrier'],
    ['vortex_barrier', 'tempest_vortex_barrier'],
    ['tempest', 'tempest_vortex_barrier'],
    ['storm', 'tempest_vortex_barrier'],
    ['vajra', 'tempest_vortex_barrier'],
    ['  VORTEX-BARRIER  ', 'tempest_vortex_barrier'],
    ['nightlord_eclipse_sanctum', 'nightlord_eclipse_sanctum'],
    ['eclipse_sanctum', 'nightlord_eclipse_sanctum'],
    ['nightlord', 'nightlord_eclipse_sanctum'],
    ['void', 'nightlord_eclipse_sanctum'],
    ['kalanasa', 'nightlord_eclipse_sanctum'],
    ['  Eclipse Sanctum ', 'nightlord_eclipse_sanctum'],
    ['', null],
    ['   ', null],
    ['unknown_dome', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of domeAliases) {
    assert.equal(
      normalizeAegisDomeId(raw),
      expected,
      `normalizeAegisDomeId(${JSON.stringify(raw)})`,
    );
  }

  const domeFilterAliases: readonly [string | null | undefined, DomeElementFilter | null][] = [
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
  for (const [raw, expected] of domeFilterAliases) {
    assert.equal(
      normalizeDomeElementFilter(raw),
      expected,
      `normalizeDomeElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Kindled/unlit filtering (all, kindled, unlit), dim, empty states,
  //     progression via flags & kindledIds, selection preservation & fallback
  const emptyKindled = sanctuaryBraziersModel({ flags: new Set(), dim: 0, filter: 'kindled' });
  assert.equal(emptyKindled.filter, 'kindled');
  assert.equal(emptyKindled.all.length, 4);
  assert.equal(emptyKindled.entries.length, 0, 'kindled filter returns 0 entries at 0/4 kindled');
  assert.equal(emptyKindled.kindledCount, 0);

  const allUnlit = sanctuaryBraziersModel({ flags: new Set(), dim: 0, filter: 'unlit' });
  assert.equal(allUnlit.entries.length, 4, 'unlit filter returns all 4 at 0/4 kindled');

  // Partial 2/4 via boss/domain flags + dim
  const midKindled = sanctuaryBraziersModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'kindled',
    selectedBrazierId: 'tempest_arc_brazier',
  });
  assert.equal(midKindled.kindledCount, 2);
  assert.equal(midKindled.shortTally, '2/4');
  assert.deepEqual(
    midKindled.entries.map((br) => br.id),
    ['solar_hearth_brazier', 'tempest_arc_brazier'],
  );
  assert.equal(midKindled.selectedBrazierId, 'tempest_arc_brazier');
  assert.equal(midKindled.entries[1].selected, true);
  assert.equal(midKindled.entries[1].actionLabel, tx('ui.books:ag_br_sel') || 'Focused');
  assert.equal(midKindled.entries[1].statusLabel, kindledStatusWord);

  // Selection preservation in model when selected brazier is outside visible filter
  const midUnlitWithOutOfFilterSel = sanctuaryBraziersModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'unlit',
    selectedBrazierId: 'tempest_arc_brazier',
  });
  assert.deepEqual(
    midUnlitWithOutOfFilterSel.entries.map((br) => br.id),
    ['glacial_cairn_brazier', 'nightlord_censer_brazier'],
  );
  assert.equal(
    midUnlitWithOutOfFilterSel.selectedBrazierId,
    'tempest_arc_brazier',
    'selectedBrazierId preserved across filter change',
  );
  assert.equal(
    midUnlitWithOutOfFilterSel.all.find((b) => b.id === 'tempest_arc_brazier')?.selected,
    true,
  );

  // Explicit kindledIds alias resolution
  const aliasKindled = sanctuaryBraziersModel({
    kindledIds: ['hearth_brazier', 'censer_brazier'],
    dim: 1,
  });
  assert.equal(aliasKindled.kindledCount, 2);
  assert.deepEqual(
    aliasKindled.all.map((br) => br.kindled),
    [true, false, false, true],
  );

  // Full 4/4 via brazier:all -> unlit filter empty
  const fullBraziers = sanctuaryBraziersModel({
    flags: new Set(['brazier:all']),
    dim: 3,
    selectedBrazierId: 'nightlord_censer_brazier',
  });
  assert.equal(fullBraziers.kindledCount, 4);
  assert.equal(fullBraziers.shortTally, '4/4');
  assert.equal(fullBraziers.tallyText, tx('ui.books:ag_br_tally', { n: 4 }) || '4/4 kindled');
  assert.ok(fullBraziers.all.every((br) => br.kindled));
  assert.equal(fullBraziers.all[3].selected, true);
  assertAllDisplayStringsSafe(fullBraziers, 'sanctuaryBraziersModel(full)');

  const fullUnlitEmpty = sanctuaryBraziersModel({
    flags: new Set(['brazier:all']),
    dim: 3,
    filter: 'unlit',
  });
  assert.equal(
    fullUnlitEmpty.entries.length,
    0,
    'unlit filter returns 0 entries at 4/4 kindled',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<DomeElementFilter, readonly AegisDomeId[]>> = {
    all: AEGIS_DOME_IDS,
    solar: ['solar_bastion_dome'],
    frost: ['glacial_prism_aegis'],
    storm: ['tempest_vortex_barrier'],
    void: ['nightlord_eclipse_sanctum'],
  };
  for (const el of DOME_ELEMENT_FILTERS) {
    const dm = aegisDomesModel({
      flags: new Set(['dome:all']),
      elementFilter: el,
    });
    assert.equal(dm.elementFilter, el);
    assert.equal(dm.all.length, 4);
    assert.equal(dm.masteredCount, 4);
    assert.deepEqual(
      dm.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching aegis dome(s)`,
    );
    assertAllDisplayStringsSafe(dm, `aegisDomesModel(filter:${el})`);
  }

  // Partial dome mastery via boss/domain flags and masteredIds aliases
  const midDomes = aegisDomesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedDomeId: 'glacial_prism_aegis',
  });
  assert.equal(midDomes.masteredCount, 2);
  assert.equal(midDomes.tallyText, tx('ui.books:ag_dm_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midDomes.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midDomes.all[1].selected, true);

  const aliasDomes = aegisDomesModel({
    masteredIds: ['vortex_barrier', 'kalanasa'],
  });
  assert.equal(aliasDomes.masteredCount, 2);
  assert.deepEqual(
    aliasDomes.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const bfLog: BrazierFilter[] = [];
  const brLog: SanctuaryBrazierId[] = [];
  const efLog: DomeElementFilter[] = [];
  const dmLog: AegisDomeId[] = [];
  const revBeforeCustom = getBraziersAegisRev();

  const customBraziers = sanctuaryBraziersModel({
    filter: 'kindled',
    selectedBrazierId: 'tempest_arc_brazier',
    onFilter: (f) => bfLog.push(f),
    onSelectBrazier: (id) => brLog.push(id),
  });
  customBraziers.onFilter('unlit');
  customBraziers.onSelectBrazier('nightlord_censer_brazier');

  const customDomes = aegisDomesModel({
    elementFilter: 'storm',
    selectedDomeId: 'tempest_vortex_barrier',
    onElementFilter: (el) => efLog.push(el),
    onSelectDome: (id) => dmLog.push(id),
  });
  customDomes.onElementFilter('void');
  customDomes.onSelectDome('nightlord_eclipse_sanctum');

  assert.deepEqual(bfLog, ['unlit']);
  assert.deepEqual(brLog, ['nightlord_censer_brazier']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(dmLog, ['nightlord_eclipse_sanctum']);
  assert.equal(
    getBraziersAegisRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setBrazierFilter, selectSanctuaryBrazier toggle on/off,
  //     setDomeFilter, selectAegisDome toggle on/off, getBraziersAegisRev bumps,
  //     resetBraziersAegisState
  resetBraziersAegisState();
  let rev = getBraziersAegisRev();
  assert.deepEqual(getBraziersAegisState(), {
    brazierFilter: 'all',
    selectedBrazierId: null,
    domeFilter: 'all',
    selectedDomeId: null,
  });

  setBrazierFilter('all');
  assert.equal(getBraziersAegisRev(), rev, 'setting identical brazierFilter is a no-op');
  setBrazierFilter('kindled');
  assert.equal(getBraziersAegisRev(), ++rev, 'setBrazierFilter bumps rev');
  assert.equal(getBraziersAegisState().brazierFilter, 'kindled');

  selectSanctuaryBrazier('solar_hearth_brazier');
  assert.equal(getBraziersAegisRev(), ++rev, 'selectSanctuaryBrazier selects and bumps rev');
  assert.equal(getBraziersAegisState().selectedBrazierId, 'solar_hearth_brazier');

  // Toggle off when selecting the already-selected sanctuary brazier
  selectSanctuaryBrazier('solar_hearth_brazier');
  assert.equal(
    getBraziersAegisRev(),
    ++rev,
    'selectSanctuaryBrazier toggles off when re-selected',
  );
  assert.equal(getBraziersAegisState().selectedBrazierId, null);

  selectSanctuaryBrazier(null);
  assert.equal(
    getBraziersAegisRev(),
    rev,
    'selectSanctuaryBrazier(null) when already null is idempotent',
  );

  selectSanctuaryBrazier('tempest_arc_brazier');
  assert.equal(getBraziersAegisRev(), ++rev);
  selectSanctuaryBrazier(null);
  assert.equal(
    getBraziersAegisRev(),
    ++rev,
    'selectSanctuaryBrazier(null) clears active selection',
  );
  assert.equal(getBraziersAegisState().selectedBrazierId, null);

  setDomeFilter('all');
  assert.equal(getBraziersAegisRev(), rev, 'setting identical domeFilter is a no-op');
  setDomeFilter('frost');
  assert.equal(getBraziersAegisRev(), ++rev, 'setDomeFilter bumps rev');
  assert.equal(getBraziersAegisState().domeFilter, 'frost');

  selectAegisDome('nightlord_eclipse_sanctum');
  assert.equal(getBraziersAegisRev(), ++rev, 'selectAegisDome selects and bumps rev');
  assert.equal(getBraziersAegisState().selectedDomeId, 'nightlord_eclipse_sanctum');

  // Toggle off when selecting the already-selected aegis dome
  selectAegisDome('nightlord_eclipse_sanctum');
  assert.equal(
    getBraziersAegisRev(),
    ++rev,
    'selectAegisDome toggles off when re-selected',
  );
  assert.equal(getBraziersAegisState().selectedDomeId, null);

  selectAegisDome(null);
  assert.equal(
    getBraziersAegisRev(),
    rev,
    'selectAegisDome(null) when already null is idempotent',
  );

  selectAegisDome('solar_bastion_dome');
  assert.equal(getBraziersAegisRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeBraziers = sanctuaryBraziersModel();
  assert.equal(storeBraziers.filter, 'kindled');
  storeBraziers.onFilter('unlit');
  assert.equal(getBraziersAegisRev(), ++rev);
  storeBraziers.onSelectBrazier('nightlord_censer_brazier');
  assert.equal(getBraziersAegisRev(), ++rev);
  assert.equal(getBraziersAegisState().selectedBrazierId, 'nightlord_censer_brazier');

  const storeDomes = aegisDomesModel();
  assert.equal(storeDomes.elementFilter, 'frost');
  assert.equal(storeDomes.selectedDomeId, 'solar_bastion_dome');
  storeDomes.onElementFilter('void');
  assert.equal(getBraziersAegisRev(), ++rev);
  storeDomes.onSelectDome('tempest_vortex_barrier');
  assert.equal(getBraziersAegisRev(), ++rev);
  assert.equal(getBraziersAegisState().selectedDomeId, 'tempest_vortex_barrier');

  resetBraziersAegisState();
  assert.equal(getBraziersAegisRev(), ++rev, 'resetBraziersAegisState bumps rev when dirty');
  assert.deepEqual(getBraziersAegisState(), {
    brazierFilter: 'all',
    selectedBrazierId: null,
    domeFilter: 'all',
    selectedDomeId: null,
  });
  resetBraziersAegisState();
  assert.equal(getBraziersAegisRev(), rev, 'second resetBraziersAegisState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Aegis Interactive Harness for Tests 2 & 3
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

const AEGIS_WORDS: AegisWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  solsticeTab: tx('ui.books:sl_tab') || 'ARBOR',
  vesperTab: tx('ui.books:vs_tab') || 'SPIRE',
  aegisTab: tx('ui.books:ag_tab') || 'AEGIS',
  leftTitle: tx('ui.books:ag_left_title') || 'Oath Braziers',
  rightTitle: tx('ui.books:ag_right_title') || 'Aegis Domes',
  brazierFilters: {
    all: tx('ui.books:ag_bf_all') || 'ALL',
    kindled: tx('ui.books:ag_bf_kindled') || 'KINDLED',
    unlit: tx('ui.books:ag_bf_unlit') || 'UNLIT',
  },
  domeFilters: {
    all: tx('ui.books:ag_ef_all') || 'ALL',
    solar: tx('ui.books:ag_ef_solar') || 'SOLAR',
    frost: tx('ui.books:ag_ef_frost') || 'FROST',
    storm: tx('ui.books:ag_ef_storm') || 'STORM',
    void: tx('ui.books:ag_ef_void') || 'VOID',
  },
  emptyBrazier: tx('ui.books:ag_br_empty') || 'No braziers in this filter',
  emptyDome: tx('ui.books:ag_dm_empty') || 'No aegis domes in this element',
};

function createInteractiveAegisJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  kindledIds?: readonly string[];
  masteredIds?: readonly string[];
  brazierFilter?: BrazierFilterKey;
  selectedBrazierId?: SanctuaryBrazierKey | null;
  domeFilter?: DomeFilterKey;
  selectedDomeId?: AegisDomeKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    brazierFilter: (opts.brazierFilter ?? 'all') as BrazierFilterKey,
    selectedBrazierId:
      opts.selectedBrazierId !== undefined
        ? opts.selectedBrazierId
        : (null as SanctuaryBrazierKey | null),
    domeFilter: (opts.domeFilter ?? 'all') as DomeFilterKey,
    selectedDomeId:
      opts.selectedDomeId !== undefined
        ? opts.selectedDomeId
        : (null as AegisDomeKey | null),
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

    const bm = sanctuaryBraziersModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      kindledIds: opts.kindledIds,
      filter: state.brazierFilter,
      selectedBrazierId: state.selectedBrazierId,
      onFilter: (f) => {
        state.brazierFilter = f;
      },
      onSelectBrazier: (id) => {
        state.selectedBrazierId =
          opts.toggleSelection && state.selectedBrazierId === id ? null : id;
      },
    });

    const dm = aegisDomesModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.domeFilter,
      selectedDomeId: state.selectedDomeId,
      onElementFilter: (el) => {
        state.domeFilter = el;
      },
      onSelectDome: (id) => {
        state.selectedDomeId =
          opts.toggleSelection && state.selectedDomeId === id ? null : id;
      },
    });

    const aegis: AegisSpreadView = {
      brazierFilter: bm.filter,
      braziers: bm.entries.map((br) => ({
        id: br.id,
        name: br.name,
        terraceLabel: br.terraceLabel,
        auraRadiusM: br.auraRadiusM,
        auraText: br.auraText,
        auraSummary: br.auraSummary,
        kindled: br.kindled,
        statusLabel: br.statusLabel,
        selected: br.selected,
        actionLabel: br.actionLabel,
        accent: br.accent,
      })),
      brazierShortTally: bm.shortTally,
      brazierTally: bm.tallyText,
      selectedBrazierId: bm.selectedBrazierId,
      domeFilter: dm.elementFilter,
      domes: dm.entries.map((d) => ({
        id: d.id,
        element: d.element,
        name: d.name,
        radiusM: d.radiusM,
        radiusText: d.radiusText,
        domeTag: d.domeTag,
        shellSummary: d.shellSummary,
        effectSummary: d.effectSummary,
        mastered: d.mastered,
        selected: d.selected,
        accent: d.accent,
      })),
      domeTally: dm.tallyText,
      selectedDomeId: dm.selectedDomeId,
      words: AEGIS_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onSolsticeMode: () => {
        state.standingMode = 'solstice';
      },
      onVesperMode: () => {
        state.standingMode = 'vesper';
      },
      onBrazierFilter: (f) => bm.onFilter(f),
      onSelectBrazier: (id) => bm.onSelectBrazier(id),
      onDomeFilter: (el) => dm.onElementFilter(el),
      onSelectDome: (id) => dm.onSelectDome(id),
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
      aegis,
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
// 2. Aegis 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('aegis 2-page spread renders fresh, endgame (4/4 kindled, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof aegisPages, 'function');
  assert.equal(typeof aegisLeftPage, 'function');
  assert.equal(typeof aegisRightPage, 'function');
  assert.equal(typeof aegisFocusId, 'function');
  assert.equal(typeof aegisRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(AEGIS_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(AEGIS_WORDS.solsticeTab, SMALL) <= 26, 'solsticeTab (ARBOR) fits 30px pill');
  assert.ok(measure(AEGIS_WORDS.vesperTab, SMALL) <= 26, 'vesperTab (SPIRE) fits 30px pill');
  assert.ok(measure(AEGIS_WORDS.aegisTab, SMALL) <= 28, 'aegisTab (AEGIS) fits 32px pill');
  assert.ok(measure(AEGIS_WORDS.domeFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(AEGIS_WORDS.domeFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(AEGIS_WORDS.domeFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(AEGIS_WORDS.domeFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(AEGIS_WORDS.domeFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Unlit: 0/4 kindled + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveAegisJournal({
      standingMode: 'aegis',
      flags: new Set(),
      dim: 0,
      brazierFilter: 'all',
      selectedBrazierId: null,
      domeFilter: 'all',
      selectedDomeId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.aegis!.brazierShortTally, '0/4');
    assert.equal(freshView.aegis!.braziers.length, 4);
    assert.equal(freshView.aegis!.domes.length, 4);
    assert.equal(aegisFocusId(freshView.aegis!), 'ag.br.solar_hearth_brazier');
    assert.equal(aegisRightFocusId(freshView.aegis!), 'ag.dm.solar_bastion_dome');
    auditBookSpread(freshView, ui, w, h, `aegis-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 kindled + 4/4 mastered + focused brazier & focused dome
    const endgameHarness = createInteractiveAegisJournal({
      standingMode: 'aegis',
      flags: new Set([
        'brazier:all',
        'dome:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      brazierFilter: 'all',
      selectedBrazierId: 'nightlord_censer_brazier',
      domeFilter: 'all',
      selectedDomeId: 'nightlord_eclipse_sanctum',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.aegis!.brazierShortTally, '4/4');
    assert.equal(
      endgameView.aegis!.brazierTally,
      tx('ui.books:ag_br_tally', { n: 4 }) || '4/4 kindled',
    );
    assert.equal(
      endgameView.aegis!.domeTally,
      tx('ui.books:ag_dm_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.aegis!.braziers.filter((br) => br.kindled).length, 4);
    assert.equal(endgameView.aegis!.domes.filter((dm) => dm.mastered).length, 4);
    assert.equal(aegisFocusId(endgameView.aegis!), 'ag.br.nightlord_censer_brazier');
    assert.equal(aegisRightFocusId(endgameView.aegis!), 'ag.dm.nightlord_eclipse_sanctum');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `aegis-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted brazier filter chips
    for (const bfKey of BRAZIER_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `ag.bf.${bfKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts ag.bf.${bfKey}`);
      assert.ok(
        measure(AEGIS_WORDS.brazierFilters[bfKey], SMALL) <= chip.w - 4,
        `${w}x${h}: ag.bf.${bfKey} label "${AEGIS_WORDS.brazierFilters[bfKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Aegis Domes") and ag.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'ag.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts ag.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before ag.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(AEGIS_WORDS.rightTitle, rightHeadingNode.w),
      AEGIS_WORDS.rightTitle,
      `${w}x${h}: right heading "${AEGIS_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(AEGIS_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'ag.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: ag.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and ag.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'ag.tab.atlas',
      'ag.tab.solstice',
      'ag.tab.vesper',
      'ag.tab.aegis',
      'ag.bf.all',
      'ag.bf.kindled',
      'ag.bf.unlit',
      'ag.left.tally',
      'ag.right.tally',
      'ag.ef.all',
      'ag.ef.solar',
      'ag.ef.frost',
      'ag.ef.storm',
      'ag.ef.void',
      'ag.br.solar_hearth_brazier',
      'ag.br.glacial_cairn_brazier',
      'ag.br.tempest_arc_brazier',
      'ag.br.nightlord_censer_brazier',
      'ag.dm.solar_bastion_dome',
      'ag.dm.glacial_prism_aegis',
      'ag.dm.tempest_vortex_barrier',
      'ag.dm.nightlord_eclipse_sanctum',
    ];
    for (const agId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === agId),
        `${w}x${h}: endgame Aegis mounts ${agId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'ag.tab.aegis' && t.text === 'AEGIS'),
      `${w}x${h}: ag.tab.aegis renders "AEGIS" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Sanctuary Braziers + 4 Aegis Domes) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...SANCTUARY_BRAZIER_KEYS.map((id) => `ag.br.${id}`),
      ...AEGIS_DOME_KEYS.map((id) => `ag.dm.${id}`),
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

    // 2c. Filtered single-item state: 1 kindled brazier + solar dome filter
    const singleItemHarness = createInteractiveAegisJournal({
      standingMode: 'aegis',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      brazierFilter: 'kindled',
      selectedBrazierId: 'solar_hearth_brazier',
      domeFilter: 'solar',
      selectedDomeId: 'solar_bastion_dome',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.aegis!.braziers.map((b) => b.id),
      ['solar_hearth_brazier'],
    );
    assert.deepEqual(
      singleItemView.aegis!.domes.map((d) => d.id),
      ['solar_bastion_dome'],
    );
    auditBookSpread(singleItemView, ui, w, h, `aegis-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: kindled when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveAegisJournal({
      standingMode: 'aegis',
      flags: new Set(),
      dim: 0,
      brazierFilter: 'kindled',
      selectedBrazierId: 'solar_hearth_brazier',
      domeFilter: 'frost',
      selectedDomeId: 'glacial_prism_aegis',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.aegis!.brazierShortTally, '0/4');
    assert.equal(starterEmptyView.aegis!.braziers.length, 0);
    assert.deepEqual(
      starterEmptyView.aegis!.domes.map((dm) => dm.id),
      ['glacial_prism_aegis'],
    );
    assert.equal(aegisFocusId(starterEmptyView.aegis!), 'ag.bf.kindled');
    assert.equal(aegisRightFocusId(starterEmptyView.aegis!), 'ag.dm.glacial_prism_aegis');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `aegis-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ag.br.empty'),
      `${w}x${h}: kindled filter at 0/4 mounts ag.br.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ag.dm.glacial_prism_aegis'),
      `${w}x${h}: frost filter mounts ag.dm.glacial_prism_aegis`,
    );

    // 2e. Endgame Empty Filter: unlit when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveAegisJournal({
      standingMode: 'aegis',
      flags: new Set(['brazier:all', 'dome:all']),
      dim: 3,
      brazierFilter: 'unlit',
      selectedBrazierId: null,
      domeFilter: 'void',
      selectedDomeId: 'nightlord_eclipse_sanctum',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.aegis!.braziers.length, 0);
    assert.deepEqual(
      endgameEmptyView.aegis!.domes.map((dm) => dm.id),
      ['nightlord_eclipse_sanctum'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `aegis-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ag.br.empty'),
      `${w}x${h}: unlit filter at 4/4 mounts ag.br.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ag.dm.nightlord_eclipse_sanctum'),
      `${w}x${h}: void filter mounts ag.dm.nightlord_eclipse_sanctum`,
    );

    // 2f. Explicit empty right-page dome state mounts ag.dm.empty and falls back focus to ag.ef.storm
    const emptyDomeBase = freshHarness.buildView();
    const emptyDomeSpread: AegisSpreadView = {
      ...emptyDomeBase.aegis!,
      domeFilter: 'storm',
      domes: [],
      selectedDomeId: null,
    };
    assert.equal(aegisRightFocusId(emptyDomeSpread), 'ag.ef.storm');
    const emptyDomeAudit = auditBookSpread(
      { ...emptyDomeBase, aegis: emptyDomeSpread },
      ui,
      w,
      h,
      `aegis-empty-dome/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyDomeAudit.nodes.some((n) => n.id === 'ag.dm.empty'),
      `${w}x${h}: empty dome list mounts ag.dm.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Aegis 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Aegis (AEGIS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveAegisJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      brazierFilter: 'all',
      selectedBrazierId: null,
      domeFilter: 'all',
      selectedDomeId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.aegis (AEGIS) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-aegis/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.aegis',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.aegis' && t.text === 'AEGIS'),
      `${w}x${h}: jr.atlas.aegis renders "AEGIS" with zero truncation`,
    );

    // Activate jr.atlas.aegis -> switches to standingMode: 'aegis'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.aegis')!.node);
    assert.equal(
      harness.state.standingMode,
      'aegis',
      `${w}x${h}: activating jr.atlas.aegis enters aegis mode`,
    );

    // 3b. Click every brazier filter chip (ag.bf.kindled / unlit / all)
    for (const bfKey of ['kindled', 'unlit', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ag-pre-bf-${bfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ag.bf.${bfKey}`);
      assert.ok(chip, `${w}x${h}: brazier filter chip ag.bf.${bfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.brazierFilter, bfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.aegis!.brazierFilter, bfKey);
      if (bfKey === 'kindled') assert.equal(nextView.aegis!.braziers.length, 2);
      if (bfKey === 'unlit') assert.equal(nextView.aegis!.braziers.length, 2);
      if (bfKey === 'all') assert.equal(nextView.aegis!.braziers.length, 4);
      auditBookSpread(nextView, ui, w, h, `ag-bf-${bfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental dome filter chip (ag.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ag-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ag.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: dome filter chip ag.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.domeFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.aegis!.domeFilter, efKey);
      assert.equal(nextView.aegis!.domes.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `ag-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary brazier card (select & toggle off)
    for (const brId of SANCTUARY_BRAZIER_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ag-pre-br-${brId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ag.br.${brId}`);
      assert.ok(card, `${w}x${h}: brazier card ag.br.${brId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedBrazierId, brId);
      auditBookSpread(harness.buildView(), ui, w, h, `ag-br-${brId}/${w}x${h}`, violations);
    }
    const curBrCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ag-br-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ag.br.${harness.state.selectedBrazierId}`)!;
    activateNode(curBrCard.node);
    assert.equal(
      harness.state.selectedBrazierId,
      null,
      `${w}x${h}: re-clicking sanctuary brazier toggles focus off`,
    );

    // 3e. Click every elemental aegis dome card (select & toggle off)
    for (const dmId of AEGIS_DOME_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ag-pre-dm-${dmId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ag.dm.${dmId}`);
      assert.ok(card, `${w}x${h}: dome card ag.dm.${dmId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedDomeId, dmId);
      auditBookSpread(harness.buildView(), ui, w, h, `ag-dm-${dmId}/${w}x${h}`, violations);
    }
    const curDmCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ag-dm-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ag.dm.${harness.state.selectedDomeId}`)!;
    activateNode(curDmCard.node);
    assert.equal(
      harness.state.selectedDomeId,
      null,
      `${w}x${h}: re-clicking aegis dome toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select braziers 0..3 and focus ag.br.*
    harness.state.selectedBrazierId = null;
    for (let i = 0; i < SANCTUARY_BRAZIER_KEYS.length; i++) {
      const expectedBr = SANCTUARY_BRAZIER_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedBrazierId, expectedBr);
      assert.equal(ui.focused(), `ag.br.${expectedBr}`);
    }

    // Left-page focus (ag.br.* / ag.bf.*): ArrowRight / ArrowLeft cycle brazier filter chips
    ui.focusOn('ag.bf.all');
    harness.state.brazierFilter = 'all';
    const kBfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-bfr1/${w}x${h}`, violations);
    kBfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.brazierFilter, 'kindled');
    assert.equal(ui.focused(), 'ag.bf.kindled');

    const kBfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-bfr2/${w}x${h}`, violations);
    kBfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.brazierFilter, 'unlit');
    assert.equal(ui.focused(), 'ag.bf.unlit');

    const kBfLeft = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-bfl1/${w}x${h}`, violations);
    kBfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.brazierFilter, 'kindled');
    assert.equal(ui.focused(), 'ag.bf.kindled');

    // Enter on focused ag.bf.all restores 'all'
    ui.focusOn('ag.bf.all');
    const kEnterBf = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-enter-bf/${w}x${h}`, violations);
    kEnterBf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.brazierFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through braziers & Enter selects focused brazier
    harness.state.selectedBrazierId = 'solar_hearth_brazier';
    ui.focusOn('ag.br.solar_hearth_brazier');
    const kBrDn = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-brdn/${w}x${h}`, violations);
    kBrDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedBrazierId, 'glacial_cairn_brazier');
    assert.equal(ui.focused(), 'ag.br.glacial_cairn_brazier');

    const kBrUp = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-brup/${w}x${h}`, violations);
    kBrUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedBrazierId, 'solar_hearth_brazier');
    assert.equal(ui.focused(), 'ag.br.solar_hearth_brazier');

    // Enter on focused ag.br.tempest_arc_brazier selects it
    ui.focusOn('ag.br.tempest_arc_brazier');
    const kEnterBr = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-enter-br/${w}x${h}`, violations);
    kEnterBr.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBrazierId, 'tempest_arc_brazier');

    // Right-page focus (ag.ef.* / ag.dm.*): ArrowRight / ArrowLeft cycle elemental dome filters
    ui.focusOn('ag.ef.all');
    harness.state.domeFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.domeFilter, 'solar');
    assert.equal(ui.focused(), 'ag.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.domeFilter, 'frost');
    assert.equal(ui.focused(), 'ag.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.domeFilter, 'solar');

    // Enter on focused ag.ef.all restores 'all'
    ui.focusOn('ag.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.domeFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through domes & Enter selects/toggles focused dome
    harness.state.selectedDomeId = 'solar_bastion_dome';
    ui.focusOn('ag.dm.solar_bastion_dome');
    const kDmDn = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-dmdn/${w}x${h}`, violations);
    kDmDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedDomeId, 'glacial_prism_aegis');
    assert.equal(ui.focused(), 'ag.dm.glacial_prism_aegis');

    const kDmUp = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-dmup/${w}x${h}`, violations);
    kDmUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedDomeId, 'solar_bastion_dome');

    ui.focusOn('ag.dm.nightlord_eclipse_sanctum');
    const kEnterDm = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-enter-dm/${w}x${h}`, violations);
    kEnterDm.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedDomeId, 'nightlord_eclipse_sanctum');

    // Enter again on already-selected dome toggles selection off
    const kEnterDmOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ag-k-enter-dm-off/${w}x${h}`,
      violations,
    );
    kEnterDmOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedDomeId, null);

    // Tab traversal across focusable nodes on the Aegis spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-tab-nav/${w}x${h}`, violations);
    const focusableAgIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('ag.'))
      .map((n) => n.id);
    assert.ok(
      focusableAgIds.length >= 16,
      `${w}x${h}: Aegis exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableAgIds.length})`,
    );
    ui.focusOn(focusableAgIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: solstice, vesper, aegis, atlas -> round-trip to aegis
    ui.focusOn('ag.tab.solstice');
    const kTabSolstice = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-tab-sl/${w}x${h}`, violations);
    kTabSolstice.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'solstice');

    harness.state.standingMode = 'aegis';
    ui.focusOn('ag.tab.vesper');
    const kTabVesper = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-tab-vs/${w}x${h}`, violations);
    kTabVesper.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'vesper');

    harness.state.standingMode = 'aegis';
    ui.focusOn('ag.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `ag-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'aegis';
    const agRound = auditBookSpread(harness.buildView(), ui, w, h, `ag-round/${w}x${h}`, violations);
    activateNode(agRound.nodes.find((n) => n.id === 'ag.tab.aegis')!.node);
    assert.equal(harness.state.standingMode, 'aegis');
    activateNode(agRound.nodes.find((n) => n.id === 'ag.tab.solstice')!.node);
    assert.equal(harness.state.standingMode, 'solstice');
    activateNode(agRound.nodes.find((n) => n.id === 'ag.tab.vesper')!.node);
    assert.equal(harness.state.standingMode, 'vesper');
    activateNode(agRound.nodes.find((n) => n.id === 'ag.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.aegis')!.node);
    assert.equal(
      harness.state.standingMode,
      'aegis',
      `${w}x${h}: jr.atlas.aegis round-trips back to aegis`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Aegis navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:ag_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:ag_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogAgKeys = textIds().filter((id) => id.startsWith('ui.books:ag_'));
  assert.equal(
    catalogAgKeys.length,
    50,
    `catalog must include all 50 ui.books:ag_* keys (found ${catalogAgKeys.length})`,
  );

  const expectedAgKeys = [
    'ui.books:ag_tab',
    'ui.books:ag_left_title',
    'ui.books:ag_right_title',
    'ui.books:ag_bf_all',
    'ui.books:ag_bf_kindled',
    'ui.books:ag_bf_unlit',
    'ui.books:ag_br_short',
    'ui.books:ag_br_tally',
    'ui.books:ag_br_kind',
    'ui.books:ag_br_unlit',
    'ui.books:ag_br_sel',
    'ui.books:ag_br_pick',
    'ui.books:ag_br_rad',
    'ui.books:ag_br_empty',
    'ui.books:ag_br_n.solar_hearth_brazier',
    'ui.books:ag_br_n.glacial_cairn_brazier',
    'ui.books:ag_br_n.tempest_arc_brazier',
    'ui.books:ag_br_n.nightlord_censer_brazier',
    'ui.books:ag_br_c.solar_hearth_brazier',
    'ui.books:ag_br_c.glacial_cairn_brazier',
    'ui.books:ag_br_c.tempest_arc_brazier',
    'ui.books:ag_br_c.nightlord_censer_brazier',
    'ui.books:ag_br_a.solar_hearth_brazier',
    'ui.books:ag_br_a.glacial_cairn_brazier',
    'ui.books:ag_br_a.tempest_arc_brazier',
    'ui.books:ag_br_a.nightlord_censer_brazier',
    'ui.books:ag_ef_all',
    'ui.books:ag_ef_solar',
    'ui.books:ag_ef_frost',
    'ui.books:ag_ef_storm',
    'ui.books:ag_ef_void',
    'ui.books:ag_dm_tally',
    'ui.books:ag_dm_rad',
    'ui.books:ag_dm_empty',
    'ui.books:ag_dm_n.solar_bastion_dome',
    'ui.books:ag_dm_n.glacial_prism_aegis',
    'ui.books:ag_dm_n.tempest_vortex_barrier',
    'ui.books:ag_dm_n.nightlord_eclipse_sanctum',
    'ui.books:ag_dm_t.solar_bastion_dome',
    'ui.books:ag_dm_t.glacial_prism_aegis',
    'ui.books:ag_dm_t.tempest_vortex_barrier',
    'ui.books:ag_dm_t.nightlord_eclipse_sanctum',
    'ui.books:ag_dm_s.solar_bastion_dome',
    'ui.books:ag_dm_s.glacial_prism_aegis',
    'ui.books:ag_dm_s.tempest_vortex_barrier',
    'ui.books:ag_dm_s.nightlord_eclipse_sanctum',
    'ui.books:ag_dm_e.solar_bastion_dome',
    'ui.books:ag_dm_e.glacial_prism_aegis',
    'ui.books:ag_dm_e.tempest_vortex_barrier',
    'ui.books:ag_dm_e.nightlord_eclipse_sanctum',
  ] as const;

  assert.equal(expectedAgKeys.length, 50, 'expectedAgKeys enumerates all 50 ui.books:ag_* keys');

  const allAuditKeys = Array.from(new Set([...expectedAgKeys, ...catalogAgKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedAgKeys matches catalog ui.books:ag_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '5.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertAegisPixelFontSafe(resolved, key, TEXT);
    assertAegisPixelFontSafe(resolved, key, SMALL);
  }
});
