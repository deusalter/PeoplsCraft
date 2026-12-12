// Milestone C43 QA & Visual Audit Tests:
// 1. realmCairnsModel & cometFallsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Realm Way-Cairns:
//    solar_sunstone_cairn, glacial_rime_cairn, tempest_gale_cairn, nightlord_basalt_cairn;
//    exact aura radii 19m, 17m, 21m, 23m; all 4 Elemental Comet-Fall Combat Arts:
//    solar_zenith_comet, glacial_glacier_meteor, tempest_fulmination_star, nightlord_eclipse_meteor;
//    exact comet radii 8m, 7.5m, 8.5m, 9.5m; exact elements solar, frost, storm, void).
// 2. Solarium 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/quiet (0/4 awakened, 0/4 mastered), full endgame (4/4 awakened, 4/4 mastered,
//    focused way-cairn + focused comet-fall art), filtered single-item, starter empty filter
//    (awakened when 0/4 + frost filter), endgame empty filter (quiet when 4/4 + void filter),
//    empty comet list (sr.cm.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Comet Arts") and sr.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    sr.* nodes (sr.tab.*, sr.cf.*, sr.cr.*, sr.ef.*, sr.cm.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.solarium
//    (CAIRN) with zero overlap/truncation, switches to 'solarium', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across cairn filters, way-cairns,
//    elemental comet filters, comet-fall arts (select/toggle), and tab jumps
//    (atlas / eclipse / halcyon / solarium) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:sr_* catalog coverage:
//    every sr_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  CAIRN_FILTER_KEYS,
  COMET_FALL_KEYS,
  COMET_FILTER_KEYS,
  REALM_CAIRN_KEYS,
  type SolariumSpreadView,
  type SolariumWords,
  solariumFocusId,
  solariumLeftPage,
  solariumPages,
  solariumRightFocusId,
  solariumRightPage,
} from '../../src/ui/kit/screens/books/solarium';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  CAIRN_FILTERS,
  COMET_ELEMENT_FILTERS,
  COMET_FALL_IDS,
  REALM_CAIRN_IDS,
  cometFallsModel,
  getCairnsCometsRev,
  getCairnsCometsState,
  normalizeCairnFilter,
  normalizeCometElementFilter,
  normalizeCometFallId,
  normalizeRealmCairnId,
  realmCairnsModel,
  resetCairnsCometsState,
  selectCometFall,
  selectRealmCairn,
  setCairnFilter,
  setCometFilter,
} from '../../src/ui/models/cairnsCometsGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type RealmCairnId = (typeof REALM_CAIRN_IDS)[number];
type CairnFilter = (typeof CAIRN_FILTERS)[number];
type CometFallId = (typeof COMET_FALL_IDS)[number];
type CometElementFilter = (typeof COMET_ELEMENT_FILTERS)[number];
type RealmCairnKey = (typeof REALM_CAIRN_KEYS)[number];
type CairnFilterKey = (typeof CAIRN_FILTER_KEYS)[number];
type CometFallKey = (typeof COMET_FALL_KEYS)[number];
type CometFilterKey = (typeof COMET_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Realm Way-Cairns & Elemental Comet-Fall Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (solarium.ts folds macrons via NFD).
 */
function assertSolariumPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedCairnId',
  'elementFilter',
  'selectedCometId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertSolariumPixelFontSafe(value, path, TEXT);
      assertSolariumPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.solarium',
  'jr.atlas.g.',
  'sr.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('sr.'))) {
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
// 1. Pure realmCairnsModel, cometFallsModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('realmCairnsModel & cometFallsModel cover fresh/quiet state, exact aura & comet radii, alias normalization, awakened/quiet & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetCairnsCometsState();

  assert.deepEqual([...REALM_CAIRN_IDS], [
    'solar_sunstone_cairn',
    'glacial_rime_cairn',
    'tempest_gale_cairn',
    'nightlord_basalt_cairn',
  ]);
  assert.deepEqual([...REALM_CAIRN_KEYS], [...REALM_CAIRN_IDS]);
  assert.deepEqual([...CAIRN_FILTERS], ['all', 'awakened', 'quiet']);
  assert.deepEqual([...CAIRN_FILTER_KEYS], [...CAIRN_FILTERS]);

  assert.deepEqual([...COMET_FALL_IDS], [
    'solar_zenith_comet',
    'glacial_glacier_meteor',
    'tempest_fulmination_star',
    'nightlord_eclipse_meteor',
  ]);
  assert.deepEqual([...COMET_FALL_KEYS], [...COMET_FALL_IDS]);
  assert.deepEqual([...COMET_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...COMET_FILTER_KEYS], [...COMET_ELEMENT_FILTERS]);

  const awakenedStatusWord = firstCatalogText(
    ['ui.books:sr_cr_awake', 'ui.books:sr_cr_awakened', 'ui.books:sr_cr_lit', 'ui.books:sr_cr_kindled'],
    'Awakened',
  );
  const quietStatusWord = firstCatalogText(
    ['ui.books:sr_cr_quiet', 'ui.books:sr_cr_dorm', 'ui.books:sr_cr_dormant', 'ui.books:sr_cr_still'],
    'Quiet',
  );

  // 1a. Fresh / quiet state {} -> 0/4 awakened way-cairns & 0/4 mastered comet-fall arts + exact stats
  const freshCairns = realmCairnsModel({ dim: 0 });
  assert.equal(freshCairns.filter, 'all');
  assert.equal(freshCairns.all.length, 4);
  assert.equal(freshCairns.entries.length, 4);
  assert.equal(freshCairns.awakenedCount, 0);
  assert.equal(freshCairns.totalCount, 4);
  assert.equal(freshCairns.shortTally, tx('ui.books:sr_cr_short', { n: 0 }) || '0/4');
  assert.equal(freshCairns.tallyText, tx('ui.books:sr_cr_tally', { n: 0 }) || '0/4 awakened');
  assert.equal(freshCairns.selectedCairnId, null);

  const expectedCairns: readonly [RealmCairnId, number, string][] = [
    ['solar_sunstone_cairn', 19, '19m'],
    ['glacial_rime_cairn', 17, '17m'],
    ['tempest_gale_cairn', 21, '21m'],
    ['nightlord_basalt_cairn', 23, '23m'],
  ];
  for (let i = 0; i < expectedCairns.length; i++) {
    const [id, auraRadiusM, auraText] = expectedCairns[i];
    const cr = freshCairns.all[i];
    assert.equal(cr.id, id);
    assert.equal(cr.auraRadiusM, auraRadiusM);
    assert.equal(cr.auraText, auraText);
    assert.ok(cr.name.length > 0, `cairn ${id} has non-empty name`);
    assert.ok(cr.ridgeLabel.length > 0, `cairn ${id} has non-empty ridgeLabel`);
    assert.ok(cr.auraSummary.length > 0, `cairn ${id} has non-empty auraSummary`);
    assert.ok(cr.accent.length > 0, `cairn ${id} has accent`);
    assert.equal(cr.awakened, false);
    assert.equal(cr.selected, false);
    assert.equal(cr.statusLabel, quietStatusWord);
    assert.equal(cr.actionLabel, tx('ui.books:sr_cr_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshCairns, 'realmCairnsModel(fresh)');

  const freshComets = cometFallsModel({});
  assert.equal(freshComets.elementFilter, 'all');
  assert.equal(freshComets.all.length, 4);
  assert.equal(freshComets.entries.length, 4);
  assert.equal(freshComets.masteredCount, 0);
  assert.equal(freshComets.totalCount, 4);
  assert.equal(freshComets.tallyText, tx('ui.books:sr_cm_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshComets.selectedCometId, null);

  const expectedComets: readonly [
    CometFallId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_zenith_comet', 'solar', 8, '8m'],
    ['glacial_glacier_meteor', 'frost', 7.5, '7.5m'],
    ['tempest_fulmination_star', 'storm', 8.5, '8.5m'],
    ['nightlord_eclipse_meteor', 'void', 9.5, '9.5m'],
  ];
  for (let i = 0; i < expectedComets.length; i++) {
    const [id, element, radiusM, radiusText] = expectedComets[i];
    const cm = freshComets.all[i];
    assert.equal(cm.id, id);
    assert.equal(cm.element, element);
    assert.equal(cm.radiusM, radiusM);
    assert.equal(cm.radiusText, radiusText);
    assert.ok(cm.name.length > 0, `comet ${id} has non-empty name`);
    assert.ok(cm.dropTag.length > 0, `comet ${id} has non-empty dropTag`);
    assert.ok(cm.impactSummary.length > 0, `comet ${id} has non-empty impactSummary`);
    assert.ok(cm.effectSummary.length > 0, `comet ${id} has non-empty effectSummary`);
    assert.ok(cm.accent.length > 0, `comet ${id} has accent`);
    assert.equal(cm.mastered, false);
    assert.equal(cm.selected, false);
  }
  assertAllDisplayStringsSafe(freshComets, 'cometFallsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const cairnAliases: readonly [string | null | undefined, RealmCairnId | null][] = [
    ['solar_sunstone_cairn', 'solar_sunstone_cairn'],
    ['sunstone_cairn', 'solar_sunstone_cairn'],
    ['solar', 'solar_sunstone_cairn'],
    ['ignis', 'solar_sunstone_cairn'],
    ['luminarch', 'solar_sunstone_cairn'],
    ['  SOLAR-SUNSTONE-CAIRN  ', 'solar_sunstone_cairn'],
    ['glacial_rime_cairn', 'glacial_rime_cairn'],
    ['rime_cairn', 'glacial_rime_cairn'],
    ['glacial', 'glacial_rime_cairn'],
    ['frost', 'glacial_rime_cairn'],
    ['glacies', 'glacial_rime_cairn'],
    ['  Glacial Rime Cairn ', 'glacial_rime_cairn'],
    ['tempest_gale_cairn', 'tempest_gale_cairn'],
    ['gale_cairn', 'tempest_gale_cairn'],
    ['tempest', 'tempest_gale_cairn'],
    ['storm', 'tempest_gale_cairn'],
    ['vajra', 'tempest_gale_cairn'],
    ['  TEMPEST-GALE-CAIRN  ', 'tempest_gale_cairn'],
    ['nightlord_basalt_cairn', 'nightlord_basalt_cairn'],
    ['basalt_cairn', 'nightlord_basalt_cairn'],
    ['nightlord', 'nightlord_basalt_cairn'],
    ['void', 'nightlord_basalt_cairn'],
    ['kalanasa', 'nightlord_basalt_cairn'],
    ['  Nightlord Basalt Cairn ', 'nightlord_basalt_cairn'],
    ['', null],
    ['   ', null],
    ['unknown_cairn', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of cairnAliases) {
    assert.equal(
      normalizeRealmCairnId(raw),
      expected,
      `normalizeRealmCairnId(${JSON.stringify(raw)})`,
    );
  }

  const cairnFilterAliases: readonly [string | null | undefined, CairnFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['awakened', 'awakened'],
    ['awake', 'awakened'],
    ['  AWAKENED  ', 'awakened'],
    ['  AWAKE  ', 'awakened'],
    ['quiet', 'quiet'],
    ['dormant', 'quiet'],
    ['  QUIET  ', 'quiet'],
    ['  DORMANT  ', 'quiet'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of cairnFilterAliases) {
    assert.equal(
      normalizeCairnFilter(raw),
      expected,
      `normalizeCairnFilter(${JSON.stringify(raw)})`,
    );
  }

  const cometAliases: readonly [string | null | undefined, CometFallId | null][] = [
    ['solar_zenith_comet', 'solar_zenith_comet'],
    ['zenith_comet', 'solar_zenith_comet'],
    ['solar', 'solar_zenith_comet'],
    ['ignis', 'solar_zenith_comet'],
    ['luminarch', 'solar_zenith_comet'],
    ['  SOLAR-ZENITH-COMET  ', 'solar_zenith_comet'],
    ['glacial_glacier_meteor', 'glacial_glacier_meteor'],
    ['glacier_meteor', 'glacial_glacier_meteor'],
    ['glacial', 'glacial_glacier_meteor'],
    ['frost', 'glacial_glacier_meteor'],
    ['glacies', 'glacial_glacier_meteor'],
    ['  Glacier Meteor ', 'glacial_glacier_meteor'],
    ['tempest_fulmination_star', 'tempest_fulmination_star'],
    ['fulmination_star', 'tempest_fulmination_star'],
    ['tempest', 'tempest_fulmination_star'],
    ['storm', 'tempest_fulmination_star'],
    ['vajra', 'tempest_fulmination_star'],
    ['  FULMINATION-STAR  ', 'tempest_fulmination_star'],
    ['nightlord_eclipse_meteor', 'nightlord_eclipse_meteor'],
    ['eclipse_meteor', 'nightlord_eclipse_meteor'],
    ['nightlord', 'nightlord_eclipse_meteor'],
    ['void', 'nightlord_eclipse_meteor'],
    ['kalanasa', 'nightlord_eclipse_meteor'],
    ['  Eclipse Meteor ', 'nightlord_eclipse_meteor'],
    ['', null],
    ['   ', null],
    ['unknown_comet', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of cometAliases) {
    assert.equal(
      normalizeCometFallId(raw),
      expected,
      `normalizeCometFallId(${JSON.stringify(raw)})`,
    );
  }

  const cometFilterAliases: readonly [string | null | undefined, CometElementFilter | null][] = [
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
  for (const [raw, expected] of cometFilterAliases) {
    assert.equal(
      normalizeCometElementFilter(raw),
      expected,
      `normalizeCometElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Awakened/quiet filtering (all, awakened, quiet), dim, empty states,
  //     progression via flags & awakenedIds, selection preservation & fallback
  const emptyAwakened = realmCairnsModel({
    flags: new Set(),
    dim: 0,
    filter: 'awakened',
  });
  assert.equal(emptyAwakened.filter, 'awakened');
  assert.equal(emptyAwakened.all.length, 4);
  assert.equal(
    emptyAwakened.entries.length,
    0,
    'awakened filter returns 0 entries at 0/4 awakened',
  );
  assert.equal(emptyAwakened.awakenedCount, 0);

  const allQuiet = realmCairnsModel({ flags: new Set(), dim: 0, filter: 'quiet' });
  assert.equal(allQuiet.entries.length, 4, 'quiet filter returns all 4 at 0/4 awakened');

  // Partial 2/4 via boss/domain flags + dim
  const midAwakened = realmCairnsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'awakened',
    selectedCairnId: 'tempest_gale_cairn',
  });
  assert.equal(midAwakened.awakenedCount, 2);
  assert.equal(midAwakened.shortTally, '2/4');
  assert.deepEqual(
    midAwakened.entries.map((cr) => cr.id),
    ['solar_sunstone_cairn', 'tempest_gale_cairn'],
  );
  assert.equal(midAwakened.selectedCairnId, 'tempest_gale_cairn');
  assert.equal(midAwakened.entries[1].selected, true);
  assert.equal(midAwakened.entries[1].actionLabel, tx('ui.books:sr_cr_sel') || 'Focused');
  assert.equal(midAwakened.entries[1].statusLabel, awakenedStatusWord);

  // Selection preservation in model when selected cairn is outside visible filter
  const midQuietWithOutOfFilterSel = realmCairnsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'quiet',
    selectedCairnId: 'tempest_gale_cairn',
  });
  assert.deepEqual(
    midQuietWithOutOfFilterSel.entries.map((cr) => cr.id),
    ['glacial_rime_cairn', 'nightlord_basalt_cairn'],
  );
  assert.equal(
    midQuietWithOutOfFilterSel.selectedCairnId,
    'tempest_gale_cairn',
    'selectedCairnId preserved across filter change',
  );
  assert.equal(
    midQuietWithOutOfFilterSel.all.find((c) => c.id === 'tempest_gale_cairn')?.selected,
    true,
  );

  // Explicit awakenedIds alias resolution
  const aliasAwakened = realmCairnsModel({
    awakenedIds: ['sunstone_cairn', 'basalt_cairn'],
    dim: 1,
  });
  assert.equal(aliasAwakened.awakenedCount, 2);
  assert.deepEqual(
    aliasAwakened.all.map((cr) => cr.awakened),
    [true, false, false, true],
  );

  // Full 4/4 via cairn:all / solarium:all -> quiet filter empty
  const fullCairns = realmCairnsModel({
    flags: new Set(['cairn:all', 'solarium:all']),
    dim: 3,
    selectedCairnId: 'nightlord_basalt_cairn',
  });
  assert.equal(fullCairns.awakenedCount, 4);
  assert.equal(fullCairns.shortTally, '4/4');
  assert.equal(fullCairns.tallyText, tx('ui.books:sr_cr_tally', { n: 4 }) || '4/4 awakened');
  assert.ok(fullCairns.all.every((cr) => cr.awakened));
  assert.equal(fullCairns.all[3].selected, true);
  assertAllDisplayStringsSafe(fullCairns, 'realmCairnsModel(full)');

  const fullQuietEmpty = realmCairnsModel({
    flags: new Set(['cairn:all', 'solarium:all']),
    dim: 3,
    filter: 'quiet',
  });
  assert.equal(
    fullQuietEmpty.entries.length,
    0,
    'quiet filter returns 0 entries at 4/4 awakened',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<CometElementFilter, readonly CometFallId[]>> = {
    all: COMET_FALL_IDS,
    solar: ['solar_zenith_comet'],
    frost: ['glacial_glacier_meteor'],
    storm: ['tempest_fulmination_star'],
    void: ['nightlord_eclipse_meteor'],
  };
  for (const el of COMET_ELEMENT_FILTERS) {
    const cm = cometFallsModel({
      flags: new Set(['comet:all', 'solarium:all']),
      elementFilter: el,
    });
    assert.equal(cm.elementFilter, el);
    assert.equal(cm.all.length, 4);
    assert.equal(cm.masteredCount, 4);
    assert.deepEqual(
      cm.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching comet-fall art(s)`,
    );
    assertAllDisplayStringsSafe(cm, `cometFallsModel(filter:${el})`);
  }

  // Partial comet-fall mastery via boss/domain flags and masteredIds aliases
  const midComets = cometFallsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedCometId: 'glacial_glacier_meteor',
  });
  assert.equal(midComets.masteredCount, 2);
  assert.equal(midComets.tallyText, tx('ui.books:sr_cm_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midComets.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midComets.all[1].selected, true);

  const aliasComets = cometFallsModel({
    masteredIds: ['fulmination_star', 'kalanasa'],
  });
  assert.equal(aliasComets.masteredCount, 2);
  assert.deepEqual(
    aliasComets.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const cfLog: CairnFilter[] = [];
  const crLog: RealmCairnId[] = [];
  const efLog: CometElementFilter[] = [];
  const cmLog: CometFallId[] = [];
  const revBeforeCustom = getCairnsCometsRev();

  const customCairns = realmCairnsModel({
    filter: 'awakened',
    selectedCairnId: 'tempest_gale_cairn',
    onFilter: (f) => cfLog.push(f),
    onSelectCairn: (id) => crLog.push(id),
  });
  customCairns.onFilter('quiet');
  customCairns.onSelectCairn('nightlord_basalt_cairn');

  const customComets = cometFallsModel({
    elementFilter: 'storm',
    selectedCometId: 'tempest_fulmination_star',
    onElementFilter: (el) => efLog.push(el),
    onSelectComet: (id) => cmLog.push(id),
  });
  customComets.onElementFilter('void');
  customComets.onSelectComet('nightlord_eclipse_meteor');

  assert.deepEqual(cfLog, ['quiet']);
  assert.deepEqual(crLog, ['nightlord_basalt_cairn']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(cmLog, ['nightlord_eclipse_meteor']);
  assert.equal(
    getCairnsCometsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setCairnFilter, selectRealmCairn toggle on/off,
  //     setCometFilter, selectCometFall toggle on/off, getCairnsCometsRev bumps,
  //     resetCairnsCometsState
  resetCairnsCometsState();
  let rev = getCairnsCometsRev();
  assert.deepEqual(getCairnsCometsState(), {
    cairnFilter: 'all',
    selectedCairnId: null,
    cometFilter: 'all',
    selectedCometId: null,
  });

  setCairnFilter('all');
  assert.equal(getCairnsCometsRev(), rev, 'setting identical cairnFilter is a no-op');
  setCairnFilter('awakened');
  assert.equal(getCairnsCometsRev(), ++rev, 'setCairnFilter bumps rev');
  assert.equal(getCairnsCometsState().cairnFilter, 'awakened');

  selectRealmCairn('solar_sunstone_cairn');
  assert.equal(getCairnsCometsRev(), ++rev, 'selectRealmCairn selects and bumps rev');
  assert.equal(getCairnsCometsState().selectedCairnId, 'solar_sunstone_cairn');

  // Toggle off when selecting the already-selected realm way-cairn
  selectRealmCairn('solar_sunstone_cairn');
  assert.equal(
    getCairnsCometsRev(),
    ++rev,
    'selectRealmCairn toggles off when re-selected',
  );
  assert.equal(getCairnsCometsState().selectedCairnId, null);

  selectRealmCairn(null);
  assert.equal(
    getCairnsCometsRev(),
    rev,
    'selectRealmCairn(null) when already null is idempotent',
  );

  selectRealmCairn('tempest_gale_cairn');
  assert.equal(getCairnsCometsRev(), ++rev);
  selectRealmCairn(null);
  assert.equal(
    getCairnsCometsRev(),
    ++rev,
    'selectRealmCairn(null) clears active selection',
  );
  assert.equal(getCairnsCometsState().selectedCairnId, null);

  setCometFilter('all');
  assert.equal(getCairnsCometsRev(), rev, 'setting identical cometFilter is a no-op');
  setCometFilter('frost');
  assert.equal(getCairnsCometsRev(), ++rev, 'setCometFilter bumps rev');
  assert.equal(getCairnsCometsState().cometFilter, 'frost');

  selectCometFall('nightlord_eclipse_meteor');
  assert.equal(getCairnsCometsRev(), ++rev, 'selectCometFall selects and bumps rev');
  assert.equal(getCairnsCometsState().selectedCometId, 'nightlord_eclipse_meteor');

  // Toggle off when selecting the already-selected comet-fall art
  selectCometFall('nightlord_eclipse_meteor');
  assert.equal(
    getCairnsCometsRev(),
    ++rev,
    'selectCometFall toggles off when re-selected',
  );
  assert.equal(getCairnsCometsState().selectedCometId, null);

  selectCometFall(null);
  assert.equal(
    getCairnsCometsRev(),
    rev,
    'selectCometFall(null) when already null is idempotent',
  );

  selectCometFall('solar_zenith_comet');
  assert.equal(getCairnsCometsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeCairns = realmCairnsModel();
  assert.equal(storeCairns.filter, 'awakened');
  storeCairns.onFilter('quiet');
  assert.equal(getCairnsCometsRev(), ++rev);
  storeCairns.onSelectCairn('nightlord_basalt_cairn');
  assert.equal(getCairnsCometsRev(), ++rev);
  assert.equal(getCairnsCometsState().selectedCairnId, 'nightlord_basalt_cairn');

  const storeComets = cometFallsModel();
  assert.equal(storeComets.elementFilter, 'frost');
  assert.equal(storeComets.selectedCometId, 'solar_zenith_comet');
  storeComets.onElementFilter('void');
  assert.equal(getCairnsCometsRev(), ++rev);
  storeComets.onSelectComet('tempest_fulmination_star');
  assert.equal(getCairnsCometsRev(), ++rev);
  assert.equal(getCairnsCometsState().selectedCometId, 'tempest_fulmination_star');

  resetCairnsCometsState();
  assert.equal(getCairnsCometsRev(), ++rev, 'resetCairnsCometsState bumps rev when dirty');
  assert.deepEqual(getCairnsCometsState(), {
    cairnFilter: 'all',
    selectedCairnId: null,
    cometFilter: 'all',
    selectedCometId: null,
  });
  resetCairnsCometsState();
  assert.equal(getCairnsCometsRev(), rev, 'second resetCairnsCometsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Solarium Interactive Harness for Tests 2 & 3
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
  solariumTab: tx('ui.books:sr_tab') || 'CAIRN',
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

const SOLARIUM_WORDS: SolariumWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  eclipseTab: tx('ui.books:ec_tab') || 'PACTS',
  halcyonTab: tx('ui.books:hl_tab') || 'GROVE',
  solariumTab: tx('ui.books:sr_tab') || 'CAIRN',
  leftTitle: tx('ui.books:sr_left_title') || 'Way-Cairns',
  rightTitle: tx('ui.books:sr_right_title') || 'Comet Arts',
  cairnFilters: {
    all: tx('ui.books:sr_cf_all') || 'ALL',
    awakened: tx('ui.books:sr_cf_awakened') || 'AWAKE',
    quiet: tx('ui.books:sr_cf_quiet') || 'QUIET',
  },
  cometFilters: {
    all: tx('ui.books:sr_ef_all') || 'ALL',
    solar: tx('ui.books:sr_ef_solar') || 'SOLAR',
    frost: tx('ui.books:sr_ef_frost') || 'FROST',
    storm: tx('ui.books:sr_ef_storm') || 'STORM',
    void: tx('ui.books:sr_ef_void') || 'VOID',
  },
  emptyCairn: tx('ui.books:sr_cr_empty') || 'No cairns in this filter',
  emptyComet: tx('ui.books:sr_cm_empty') || 'No comets in this element',
};

function createInteractiveSolariumJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  awakenedIds?: readonly string[];
  masteredIds?: readonly string[];
  cairnFilter?: CairnFilterKey;
  selectedCairnId?: RealmCairnKey | null;
  cometFilter?: CometFilterKey;
  selectedCometId?: CometFallKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    cairnFilter: (opts.cairnFilter ?? 'all') as CairnFilterKey,
    selectedCairnId:
      opts.selectedCairnId !== undefined
        ? opts.selectedCairnId
        : (null as RealmCairnKey | null),
    cometFilter: (opts.cometFilter ?? 'all') as CometFilterKey,
    selectedCometId:
      opts.selectedCometId !== undefined
        ? opts.selectedCometId
        : (null as CometFallKey | null),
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
      onSolariumMode: () => {
        state.standingMode = 'solarium';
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

    const cm = realmCairnsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      awakenedIds: opts.awakenedIds,
      filter: state.cairnFilter,
      selectedCairnId: state.selectedCairnId,
      onFilter: (f) => {
        state.cairnFilter = f;
      },
      onSelectCairn: (id) => {
        state.selectedCairnId =
          opts.toggleSelection && state.selectedCairnId === id ? null : id;
      },
    });

    const fm = cometFallsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.cometFilter,
      selectedCometId: state.selectedCometId,
      onElementFilter: (el) => {
        state.cometFilter = el;
      },
      onSelectComet: (id) => {
        state.selectedCometId =
          opts.toggleSelection && state.selectedCometId === id ? null : id;
      },
    });

    const solarium: SolariumSpreadView = {
      cairnFilter: cm.filter,
      cairns: cm.entries.map((cr) => ({
        id: cr.id,
        name: cr.name,
        ridgeLabel: cr.ridgeLabel,
        auraRadiusM: cr.auraRadiusM,
        auraText: cr.auraText,
        auraSummary: cr.auraSummary,
        awakened: cr.awakened,
        statusLabel: cr.statusLabel,
        selected: cr.selected,
        actionLabel: cr.actionLabel,
        accent: cr.accent,
      })),
      cairnShortTally: cm.shortTally,
      cairnTally: cm.tallyText,
      selectedCairnId: cm.selectedCairnId,
      cometFilter: fm.elementFilter,
      comets: fm.entries.map((co) => ({
        id: co.id,
        element: co.element,
        name: co.name,
        radiusM: co.radiusM,
        radiusText: co.radiusText,
        dropTag: co.dropTag,
        impactSummary: co.impactSummary,
        effectSummary: co.effectSummary,
        mastered: co.mastered,
        selected: co.selected,
        accent: co.accent,
      })),
      cometTally: fm.tallyText,
      selectedCometId: fm.selectedCometId,
      words: SOLARIUM_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onEclipseMode: () => {
        state.standingMode = 'eclipse';
      },
      onHalcyonMode: () => {
        state.standingMode = 'halcyon';
      },
      onCairnFilter: (f) => cm.onFilter(f),
      onSelectCairn: (id) => cm.onSelectCairn(id),
      onCometFilter: (el) => fm.onElementFilter(el),
      onSelectComet: (id) => fm.onSelectComet(id),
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
      solarium,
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
// 2. Solarium 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('solarium 2-page spread renders fresh, endgame (4/4 awakened, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof solariumPages, 'function');
  assert.equal(typeof solariumLeftPage, 'function');
  assert.equal(typeof solariumRightPage, 'function');
  assert.equal(typeof solariumFocusId, 'function');
  assert.equal(typeof solariumRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(SOLARIUM_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(SOLARIUM_WORDS.eclipseTab, SMALL) <= 26, 'eclipseTab (PACTS) fits 30px pill');
  assert.ok(measure(SOLARIUM_WORDS.halcyonTab, SMALL) <= 26, 'halcyonTab (GROVE) fits 30px pill');
  assert.ok(measure(SOLARIUM_WORDS.solariumTab, SMALL) <= 28, 'solariumTab (CAIRN) fits 32px pill');
  assert.ok(measure(SOLARIUM_WORDS.cometFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(SOLARIUM_WORDS.cometFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(SOLARIUM_WORDS.cometFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(SOLARIUM_WORDS.cometFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(SOLARIUM_WORDS.cometFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Quiet: 0/4 awakened + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveSolariumJournal({
      standingMode: 'solarium',
      flags: new Set(),
      dim: 0,
      cairnFilter: 'all',
      selectedCairnId: null,
      cometFilter: 'all',
      selectedCometId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.solarium!.cairnShortTally, '0/4');
    assert.equal(freshView.solarium!.cairns.length, 4);
    assert.equal(freshView.solarium!.comets.length, 4);
    assert.equal(solariumFocusId(freshView.solarium!), 'sr.cr.solar_sunstone_cairn');
    assert.equal(solariumRightFocusId(freshView.solarium!), 'sr.cm.solar_zenith_comet');
    auditBookSpread(freshView, ui, w, h, `solarium-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 awakened + 4/4 mastered + focused way-cairn & focused comet-fall art
    const endgameHarness = createInteractiveSolariumJournal({
      standingMode: 'solarium',
      flags: new Set([
        'cairn:all',
        'comet:all',
        'solarium:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      cairnFilter: 'all',
      selectedCairnId: 'nightlord_basalt_cairn',
      cometFilter: 'all',
      selectedCometId: 'nightlord_eclipse_meteor',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.solarium!.cairnShortTally, '4/4');
    assert.equal(
      endgameView.solarium!.cairnTally,
      tx('ui.books:sr_cr_tally', { n: 4 }) || '4/4 awakened',
    );
    assert.equal(
      endgameView.solarium!.cometTally,
      tx('ui.books:sr_cm_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.solarium!.cairns.filter((cr) => cr.awakened).length, 4);
    assert.equal(endgameView.solarium!.comets.filter((co) => co.mastered).length, 4);
    assert.equal(solariumFocusId(endgameView.solarium!), 'sr.cr.nightlord_basalt_cairn');
    assert.equal(solariumRightFocusId(endgameView.solarium!), 'sr.cm.nightlord_eclipse_meteor');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `solarium-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted way-cairn filter chips
    for (const cfKey of CAIRN_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `sr.cf.${cfKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts sr.cf.${cfKey}`);
      assert.ok(
        measure(SOLARIUM_WORDS.cairnFilters[cfKey], SMALL) <= chip.w - 4,
        `${w}x${h}: sr.cf.${cfKey} label "${SOLARIUM_WORDS.cairnFilters[cfKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Comet Arts") and sr.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'sr.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts sr.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before sr.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(SOLARIUM_WORDS.rightTitle, rightHeadingNode.w),
      SOLARIUM_WORDS.rightTitle,
      `${w}x${h}: right heading "${SOLARIUM_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(SOLARIUM_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'sr.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: sr.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and sr.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'sr.tab.atlas',
      'sr.tab.eclipse',
      'sr.tab.halcyon',
      'sr.tab.solarium',
      'sr.cf.all',
      'sr.cf.awakened',
      'sr.cf.quiet',
      'sr.left.tally',
      'sr.right.tally',
      'sr.ef.all',
      'sr.ef.solar',
      'sr.ef.frost',
      'sr.ef.storm',
      'sr.ef.void',
      'sr.cr.solar_sunstone_cairn',
      'sr.cr.glacial_rime_cairn',
      'sr.cr.tempest_gale_cairn',
      'sr.cr.nightlord_basalt_cairn',
      'sr.cm.solar_zenith_comet',
      'sr.cm.glacial_glacier_meteor',
      'sr.cm.tempest_fulmination_star',
      'sr.cm.nightlord_eclipse_meteor',
    ];
    for (const srId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === srId),
        `${w}x${h}: endgame Solarium mounts ${srId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'sr.tab.solarium' && t.text === 'CAIRN'),
      `${w}x${h}: sr.tab.solarium renders "CAIRN" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Realm Way-Cairns + 4 Comet-Fall Arts) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...REALM_CAIRN_KEYS.map((id) => `sr.cr.${id}`),
      ...COMET_FALL_KEYS.map((id) => `sr.cm.${id}`),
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

    // 2c. Filtered single-item state: 1 awakened cairn + solar comet filter
    const singleItemHarness = createInteractiveSolariumJournal({
      standingMode: 'solarium',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      cairnFilter: 'awakened',
      selectedCairnId: 'solar_sunstone_cairn',
      cometFilter: 'solar',
      selectedCometId: 'solar_zenith_comet',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.solarium!.cairns.map((c) => c.id),
      ['solar_sunstone_cairn'],
    );
    assert.deepEqual(
      singleItemView.solarium!.comets.map((c) => c.id),
      ['solar_zenith_comet'],
    );
    auditBookSpread(singleItemView, ui, w, h, `solarium-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: awakened when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveSolariumJournal({
      standingMode: 'solarium',
      flags: new Set(),
      dim: 0,
      cairnFilter: 'awakened',
      selectedCairnId: 'solar_sunstone_cairn',
      cometFilter: 'frost',
      selectedCometId: 'glacial_glacier_meteor',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.solarium!.cairnShortTally, '0/4');
    assert.equal(starterEmptyView.solarium!.cairns.length, 0);
    assert.deepEqual(
      starterEmptyView.solarium!.comets.map((co) => co.id),
      ['glacial_glacier_meteor'],
    );
    assert.equal(solariumFocusId(starterEmptyView.solarium!), 'sr.cf.awakened');
    assert.equal(solariumRightFocusId(starterEmptyView.solarium!), 'sr.cm.glacial_glacier_meteor');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `solarium-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'sr.cr.empty'),
      `${w}x${h}: awakened filter at 0/4 mounts sr.cr.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'sr.cm.glacial_glacier_meteor'),
      `${w}x${h}: frost filter mounts sr.cm.glacial_glacier_meteor`,
    );

    // 2e. Endgame Empty Filter: quiet when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveSolariumJournal({
      standingMode: 'solarium',
      flags: new Set(['cairn:all', 'comet:all', 'solarium:all']),
      dim: 3,
      cairnFilter: 'quiet',
      selectedCairnId: null,
      cometFilter: 'void',
      selectedCometId: 'nightlord_eclipse_meteor',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.solarium!.cairns.length, 0);
    assert.deepEqual(
      endgameEmptyView.solarium!.comets.map((co) => co.id),
      ['nightlord_eclipse_meteor'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `solarium-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'sr.cr.empty'),
      `${w}x${h}: quiet filter at 4/4 mounts sr.cr.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'sr.cm.nightlord_eclipse_meteor'),
      `${w}x${h}: void filter mounts sr.cm.nightlord_eclipse_meteor`,
    );

    // 2f. Explicit empty right-page comet state mounts sr.cm.empty and falls back focus to sr.ef.storm
    const emptyCometBase = freshHarness.buildView();
    const emptyCometSpread: SolariumSpreadView = {
      ...emptyCometBase.solarium!,
      cometFilter: 'storm',
      comets: [],
      selectedCometId: null,
    };
    assert.equal(solariumRightFocusId(emptyCometSpread), 'sr.ef.storm');
    const emptyCometAudit = auditBookSpread(
      { ...emptyCometBase, solarium: emptyCometSpread },
      ui,
      w,
      h,
      `solarium-empty-comet/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyCometAudit.nodes.some((n) => n.id === 'sr.cm.empty'),
      `${w}x${h}: empty comet list mounts sr.cm.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Solarium 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Solarium (CAIRN) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveSolariumJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      cairnFilter: 'all',
      selectedCairnId: null,
      cometFilter: 'all',
      selectedCometId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.solarium (CAIRN) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-solarium/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.solarium',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.solarium' && t.text === 'CAIRN'),
      `${w}x${h}: jr.atlas.solarium renders "CAIRN" with zero truncation`,
    );

    // Activate jr.atlas.solarium -> switches to standingMode: 'solarium'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.solarium')!.node);
    assert.equal(
      harness.state.standingMode,
      'solarium',
      `${w}x${h}: activating jr.atlas.solarium enters solarium mode`,
    );

    // 3b. Click every cairn filter chip (sr.cf.awakened / quiet / all)
    for (const cfKey of ['awakened', 'quiet', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sr-pre-cf-${cfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `sr.cf.${cfKey}`);
      assert.ok(chip, `${w}x${h}: cairn filter chip sr.cf.${cfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.cairnFilter, cfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.solarium!.cairnFilter, cfKey);
      if (cfKey === 'awakened') assert.equal(nextView.solarium!.cairns.length, 2);
      if (cfKey === 'quiet') assert.equal(nextView.solarium!.cairns.length, 2);
      if (cfKey === 'all') assert.equal(nextView.solarium!.cairns.length, 4);
      auditBookSpread(nextView, ui, w, h, `sr-cf-${cfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental comet filter chip (sr.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sr-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `sr.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: comet filter chip sr.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.cometFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.solarium!.cometFilter, efKey);
      assert.equal(nextView.solarium!.comets.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `sr-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every realm way-cairn card (select & toggle off)
    for (const crId of REALM_CAIRN_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sr-pre-cr-${crId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `sr.cr.${crId}`);
      assert.ok(card, `${w}x${h}: way-cairn card sr.cr.${crId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedCairnId, crId);
      auditBookSpread(harness.buildView(), ui, w, h, `sr-cr-${crId}/${w}x${h}`, violations);
    }
    const curCrCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `sr-cr-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `sr.cr.${harness.state.selectedCairnId}`)!;
    activateNode(curCrCard.node);
    assert.equal(
      harness.state.selectedCairnId,
      null,
      `${w}x${h}: re-clicking realm way-cairn toggles focus off`,
    );

    // 3e. Click every comet-fall combat art card (select & toggle off)
    for (const cmId of COMET_FALL_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sr-pre-cm-${cmId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `sr.cm.${cmId}`);
      assert.ok(card, `${w}x${h}: comet card sr.cm.${cmId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedCometId, cmId);
      auditBookSpread(harness.buildView(), ui, w, h, `sr-cm-${cmId}/${w}x${h}`, violations);
    }
    const curCmCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `sr-cm-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `sr.cm.${harness.state.selectedCometId}`)!;
    activateNode(curCmCard.node);
    assert.equal(
      harness.state.selectedCometId,
      null,
      `${w}x${h}: re-clicking comet-fall art toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select way-cairns 0..3 and focus sr.cr.*
    harness.state.selectedCairnId = null;
    for (let i = 0; i < REALM_CAIRN_KEYS.length; i++) {
      const expectedCr = REALM_CAIRN_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedCairnId, expectedCr);
      assert.equal(ui.focused(), `sr.cr.${expectedCr}`);
    }

    // Left-page focus (sr.cr.* / sr.cf.*): ArrowRight / ArrowLeft cycle cairn filter chips
    ui.focusOn('sr.cf.all');
    harness.state.cairnFilter = 'all';
    const kCfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-cfr1/${w}x${h}`, violations);
    kCfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.cairnFilter, 'awakened');
    assert.equal(ui.focused(), 'sr.cf.awakened');

    const kCfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-cfr2/${w}x${h}`, violations);
    kCfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.cairnFilter, 'quiet');
    assert.equal(ui.focused(), 'sr.cf.quiet');

    const kCfLeft = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-cfl1/${w}x${h}`, violations);
    kCfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.cairnFilter, 'awakened');
    assert.equal(ui.focused(), 'sr.cf.awakened');

    // Enter on focused sr.cf.all restores 'all'
    ui.focusOn('sr.cf.all');
    const kEnterCf = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-enter-cf/${w}x${h}`, violations);
    kEnterCf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.cairnFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through way-cairns & Enter selects focused cairn
    harness.state.selectedCairnId = 'solar_sunstone_cairn';
    ui.focusOn('sr.cr.solar_sunstone_cairn');
    const kCrDn = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-crdn/${w}x${h}`, violations);
    kCrDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedCairnId, 'glacial_rime_cairn');
    assert.equal(ui.focused(), 'sr.cr.glacial_rime_cairn');

    const kCrUp = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-crup/${w}x${h}`, violations);
    kCrUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedCairnId, 'solar_sunstone_cairn');
    assert.equal(ui.focused(), 'sr.cr.solar_sunstone_cairn');

    // Enter on focused sr.cr.tempest_gale_cairn selects it
    ui.focusOn('sr.cr.tempest_gale_cairn');
    const kEnterCr = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-enter-cr/${w}x${h}`, violations);
    kEnterCr.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedCairnId, 'tempest_gale_cairn');

    // Right-page focus (sr.ef.* / sr.cm.*): ArrowRight / ArrowLeft cycle elemental comet filters
    ui.focusOn('sr.ef.all');
    harness.state.cometFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.cometFilter, 'solar');
    assert.equal(ui.focused(), 'sr.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.cometFilter, 'frost');
    assert.equal(ui.focused(), 'sr.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.cometFilter, 'solar');

    // Enter on focused sr.ef.all restores 'all'
    ui.focusOn('sr.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.cometFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through comets & Enter selects/toggles focused comet
    harness.state.selectedCometId = 'solar_zenith_comet';
    ui.focusOn('sr.cm.solar_zenith_comet');
    const kCmDn = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-cmdn/${w}x${h}`, violations);
    kCmDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedCometId, 'glacial_glacier_meteor');
    assert.equal(ui.focused(), 'sr.cm.glacial_glacier_meteor');

    const kCmUp = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-cmup/${w}x${h}`, violations);
    kCmUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedCometId, 'solar_zenith_comet');

    ui.focusOn('sr.cm.nightlord_eclipse_meteor');
    const kEnterCm = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-enter-cm/${w}x${h}`, violations);
    kEnterCm.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedCometId, 'nightlord_eclipse_meteor');

    // Enter again on already-selected comet toggles selection off
    const kEnterCmOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `sr-k-enter-cm-off/${w}x${h}`,
      violations,
    );
    kEnterCmOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedCometId, null);

    // Tab traversal across focusable nodes on the Solarium spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-tab-nav/${w}x${h}`, violations);
    const focusableSrIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('sr.'))
      .map((n) => n.id);
    assert.ok(
      focusableSrIds.length >= 16,
      `${w}x${h}: Solarium exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableSrIds.length})`,
    );
    ui.focusOn(focusableSrIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: eclipse, halcyon, solarium, atlas -> round-trip to solarium
    ui.focusOn('sr.tab.eclipse');
    const kTabEclipse = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-tab-ec/${w}x${h}`, violations);
    kTabEclipse.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'eclipse');

    harness.state.standingMode = 'solarium';
    ui.focusOn('sr.tab.halcyon');
    const kTabHalcyon = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-tab-hl/${w}x${h}`, violations);
    kTabHalcyon.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'halcyon');

    harness.state.standingMode = 'solarium';
    ui.focusOn('sr.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `sr-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'solarium';
    const srRound = auditBookSpread(harness.buildView(), ui, w, h, `sr-round/${w}x${h}`, violations);
    activateNode(srRound.nodes.find((n) => n.id === 'sr.tab.solarium')!.node);
    assert.equal(harness.state.standingMode, 'solarium');
    activateNode(srRound.nodes.find((n) => n.id === 'sr.tab.eclipse')!.node);
    assert.equal(harness.state.standingMode, 'eclipse');
    activateNode(srRound.nodes.find((n) => n.id === 'sr.tab.halcyon')!.node);
    assert.equal(harness.state.standingMode, 'halcyon');
    activateNode(srRound.nodes.find((n) => n.id === 'sr.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.solarium')!.node);
    assert.equal(
      harness.state.standingMode,
      'solarium',
      `${w}x${h}: jr.atlas.solarium round-trips back to solarium`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Solarium navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:sr_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:sr_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogSrKeys = textIds().filter((id) => id.startsWith('ui.books:sr_'));
  assert.equal(
    catalogSrKeys.length,
    50,
    `catalog must include all 50 ui.books:sr_* keys (found ${catalogSrKeys.length})`,
  );

  const awakenedStatusKey = [
    'ui.books:sr_cr_awake',
    'ui.books:sr_cr_awakened',
    'ui.books:sr_cr_lit',
    'ui.books:sr_cr_kindled',
  ].find((k) => hasText(k));
  const quietStatusKey = [
    'ui.books:sr_cr_quiet',
    'ui.books:sr_cr_dorm',
    'ui.books:sr_cr_dormant',
    'ui.books:sr_cr_still',
  ].find((k) => hasText(k));
  const ridgeKeyPrefix = [
    'ui.books:sr_cr_r.',
    'ui.books:sr_cr_s.',
    'ui.books:sr_cr_g.',
    'ui.books:sr_cr_p.',
    'ui.books:sr_cr_l.',
  ].find((prefix) => hasText(`${prefix}solar_sunstone_cairn`));
  const impactKeyPrefix = [
    'ui.books:sr_cm_i.',
    'ui.books:sr_cm_d.',
    'ui.books:sr_cm_s.',
    'ui.books:sr_cm_b.',
    'ui.books:sr_cm_w.',
  ].find((prefix) => hasText(`${prefix}solar_zenith_comet`));

  assert.ok(
    awakenedStatusKey,
    'catalog includes awakened cairn status key (sr_cr_awake / sr_cr_awakened / sr_cr_lit / sr_cr_kindled)',
  );
  assert.ok(
    quietStatusKey,
    'catalog includes quiet cairn status key (sr_cr_quiet / sr_cr_dorm / sr_cr_dormant / sr_cr_still)',
  );
  assert.ok(
    ridgeKeyPrefix,
    'catalog includes way-cairn ridge label keys (sr_cr_r.* / sr_cr_s.* / sr_cr_g.* / sr_cr_p.* / sr_cr_l.*)',
  );
  assert.ok(
    impactKeyPrefix,
    'catalog includes comet-fall impact summary keys (sr_cm_i.* / sr_cm_d.* / sr_cm_s.* / sr_cm_b.* / sr_cm_w.*)',
  );

  const expectedSrKeys = [
    'ui.books:sr_tab',
    'ui.books:sr_left_title',
    'ui.books:sr_right_title',
    'ui.books:sr_cf_all',
    'ui.books:sr_cf_awakened',
    'ui.books:sr_cf_quiet',
    'ui.books:sr_cr_short',
    'ui.books:sr_cr_tally',
    awakenedStatusKey,
    quietStatusKey,
    'ui.books:sr_cr_sel',
    'ui.books:sr_cr_pick',
    'ui.books:sr_cr_rad',
    'ui.books:sr_cr_empty',
    'ui.books:sr_cr_n.solar_sunstone_cairn',
    'ui.books:sr_cr_n.glacial_rime_cairn',
    'ui.books:sr_cr_n.tempest_gale_cairn',
    'ui.books:sr_cr_n.nightlord_basalt_cairn',
    `${ridgeKeyPrefix}solar_sunstone_cairn`,
    `${ridgeKeyPrefix}glacial_rime_cairn`,
    `${ridgeKeyPrefix}tempest_gale_cairn`,
    `${ridgeKeyPrefix}nightlord_basalt_cairn`,
    'ui.books:sr_cr_a.solar_sunstone_cairn',
    'ui.books:sr_cr_a.glacial_rime_cairn',
    'ui.books:sr_cr_a.tempest_gale_cairn',
    'ui.books:sr_cr_a.nightlord_basalt_cairn',
    'ui.books:sr_ef_all',
    'ui.books:sr_ef_solar',
    'ui.books:sr_ef_frost',
    'ui.books:sr_ef_storm',
    'ui.books:sr_ef_void',
    'ui.books:sr_cm_tally',
    'ui.books:sr_cm_rad',
    'ui.books:sr_cm_empty',
    'ui.books:sr_cm_n.solar_zenith_comet',
    'ui.books:sr_cm_n.glacial_glacier_meteor',
    'ui.books:sr_cm_n.tempest_fulmination_star',
    'ui.books:sr_cm_n.nightlord_eclipse_meteor',
    'ui.books:sr_cm_t.solar_zenith_comet',
    'ui.books:sr_cm_t.glacial_glacier_meteor',
    'ui.books:sr_cm_t.tempest_fulmination_star',
    'ui.books:sr_cm_t.nightlord_eclipse_meteor',
    `${impactKeyPrefix}solar_zenith_comet`,
    `${impactKeyPrefix}glacial_glacier_meteor`,
    `${impactKeyPrefix}tempest_fulmination_star`,
    `${impactKeyPrefix}nightlord_eclipse_meteor`,
    'ui.books:sr_cm_e.solar_zenith_comet',
    'ui.books:sr_cm_e.glacial_glacier_meteor',
    'ui.books:sr_cm_e.tempest_fulmination_star',
    'ui.books:sr_cm_e.nightlord_eclipse_meteor',
  ] as const;

  assert.equal(expectedSrKeys.length, 50, 'expectedSrKeys enumerates all 50 ui.books:sr_* keys');

  const allAuditKeys = Array.from(new Set([...expectedSrKeys, ...catalogSrKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedSrKeys matches catalog ui.books:sr_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '7.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertSolariumPixelFontSafe(resolved, key, TEXT);
    assertSolariumPixelFontSafe(resolved, key, SMALL);
  }
});
