// Milestone C47 QA & Visual Audit Tests:
// 1. sanctuaryReliquariesModel & glyphCascadesModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sanctuary Reliquary-Shrines:
//    solar_sun_reliquary, glacial_rime_reliquary, tempest_gale_reliquary, nightlord_dusk_reliquary;
//    exact aura radii 20m, 18m, 22m, 24m; exact accents ember.hi, cyan.lt, arm.lt, violet.lt;
//    all 4 Elemental Glyph-Cascade Arts:
//    solar_sigil_cascade, glacial_frost_cascade, tempest_arc_cascade, nightlord_dusk_cascade;
//    exact cascade radii 7.0m, 6.5m, 7.5m, 8.0m; exact elements solar, frost, storm, void).
// 2. Reliquarium 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/sealed (0/4 open, 0/4 mastered), full endgame (4/4 open, 4/4 mastered,
//    focused reliquary + focused glyph art), filtered single-item, starter empty filter
//    (consecrated when 0/4 + frost filter), endgame empty filter (sealed when 4/4 + void filter),
//    empty glyph list (jr.reliquarium.gl.empty), measure-based fit checks, horizontal gap >= 2px
//    between right heading ("Glyph Arts") and jr.reliquarium.right.tally, all 8 custom 7x7 pixmap
//    emblems verified non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu,
//    ZERO ellipsis across all jr.reliquarium.* nodes.
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts
//    jr.atlas.reliquarium (GLYPH) with zero overlap/truncation, switches to 'reliquarium',
//    clicks & keyboard navigates (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape)
//    across reliquary filters, reliquaries, elemental glyph filters, glyph-cascade arts, and tab jumps
//    (ATLAS / HALO / PRISM / GLYPH) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:rg_* catalog coverage:
//    every rg_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  GLYPH_CASCADE_KEYS,
  GLYPH_EMBLEMS,
  GLYPH_FILTER_KEYS,
  RELIQUARY_FILTER_KEYS as RELIQUARIUM_FILTER_KEYS,
  type ReliquariumSpreadView,
  type ReliquariumSpreadWords,
  SANCTUARY_RELIQUARY_KEYS,
  VESSEL_EMBLEMS,
  reliquariumFocusId,
  reliquariumLeftPage,
  reliquariumPages,
  reliquariumRightFocusId,
  reliquariumRightPage,
  reliquariumSpread,
} from '../../src/ui/kit/screens/books/reliquarium';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  GLYPH_CASCADE_IDS,
  GLYPH_CASCADE_META,
  GLYPH_ELEMENT_FILTER_KEYS,
  RELIQUARY_FILTER_KEYS,
  SANCTUARY_RELIQUARY_IDS,
  SANCTUARY_RELIQUARY_META,
  getReliquariesGlyphsRev,
  getReliquariesGlyphsState,
  glyphCascadesModel,
  normalizeGlyphCascadeId,
  normalizeGlyphElementFilter,
  normalizeReliquaryFilter,
  normalizeSanctuaryReliquaryId,
  resetReliquariesGlyphsStore,
  sanctuaryReliquariesModel,
  selectGlyphCascade,
  selectSanctuaryReliquary,
  setGlyphElementFilter,
  setReliquaryFilter,
} from '../../src/ui/models/reliquariesGlyphsGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type SanctuaryReliquaryId = (typeof SANCTUARY_RELIQUARY_IDS)[number];
type ReliquaryFilter = (typeof RELIQUARY_FILTER_KEYS)[number];
type GlyphCascadeId = (typeof GLYPH_CASCADE_IDS)[number];
type GlyphElementFilter = (typeof GLYPH_ELEMENT_FILTER_KEYS)[number];
type SanctuaryReliquaryKey = (typeof SANCTUARY_RELIQUARY_KEYS)[number];
type ReliquaryFilterKey = (typeof RELIQUARIUM_FILTER_KEYS)[number];
type GlyphCascadeKey = (typeof GLYPH_CASCADE_KEYS)[number];
type GlyphFilterKey = (typeof GLYPH_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Sanctuary Reliquary-Shrines & Elemental Glyph-Cascade Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (reliquarium.ts folds macrons via NFD).
 */
function assertReliquariumPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedReliquaryId',
  'selectedId',
  'elementFilter',
  'selectedGlyphId',
  'selectedCascadeId',
  'element',
  'accent',
  'darkAccent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertReliquariumPixelFontSafe(value, path, TEXT);
      assertReliquariumPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.reliquarium',
  'jr.atlas.g.',
  'jr.reliquarium.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('jr.reliquarium.'))) {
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
// 1. Pure sanctuaryReliquariesModel, glyphCascadesModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('sanctuaryReliquariesModel & glyphCascadesModel cover fresh/sealed state, exact aura & glyph radii, exact accents, alias normalization, consecrated/sealed & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetReliquariesGlyphsStore();

  assert.deepEqual([...SANCTUARY_RELIQUARY_IDS], [
    'solar_sun_reliquary',
    'glacial_rime_reliquary',
    'tempest_gale_reliquary',
    'nightlord_dusk_reliquary',
  ]);
  assert.deepEqual([...SANCTUARY_RELIQUARY_KEYS], [...SANCTUARY_RELIQUARY_IDS]);
  assert.deepEqual([...RELIQUARY_FILTER_KEYS], ['all', 'consecrated', 'sealed']);
  assert.deepEqual([...RELIQUARIUM_FILTER_KEYS], [...RELIQUARY_FILTER_KEYS]);

  assert.deepEqual([...GLYPH_CASCADE_IDS], [
    'solar_sigil_cascade',
    'glacial_frost_cascade',
    'tempest_arc_cascade',
    'nightlord_dusk_cascade',
  ]);
  assert.deepEqual([...GLYPH_CASCADE_KEYS], [...GLYPH_CASCADE_IDS]);
  assert.deepEqual([...GLYPH_ELEMENT_FILTER_KEYS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...GLYPH_FILTER_KEYS], [...GLYPH_ELEMENT_FILTER_KEYS]);

  const openStatusWord = tx('ui.books:rg_rq_open') || 'Open';
  const sealedStatusWord = tx('ui.books:rg_rq_sealed') || 'Sealed';
  const selectedWord = tx('ui.books:rg_rq_sel') || 'Focused';
  const pickWord = tx('ui.books:rg_rq_pick') || 'Select';

  // 1a. Fresh / sealed state {} -> 0/4 open reliquaries & 0/4 mastered glyph-cascade arts + exact stats & accents
  const freshReliquaries = sanctuaryReliquariesModel({ dim: 0 });
  assert.equal(freshReliquaries.filter, 'all');
  assert.equal(freshReliquaries.all.length, 4);
  assert.equal(freshReliquaries.entries.length, 4);
  assert.equal(freshReliquaries.consecratedCount, 0);
  assert.equal(freshReliquaries.totalCount, 4);
  assert.equal(freshReliquaries.shortTally, tx('ui.books:rg_rq_short', { n: 0 }) || '0/4');
  assert.equal(freshReliquaries.tallyText, tx('ui.books:rg_rq_tally', { n: 0 }) || '0/4 open');
  // Default selection falls back to first visible reliquary when none requested
  assert.equal(freshReliquaries.selectedReliquaryId, 'solar_sun_reliquary');
  assert.equal(freshReliquaries.selectedId, 'solar_sun_reliquary');

  const expectedReliquaries: readonly [SanctuaryReliquaryId, number, string, Colour][] = [
    ['solar_sun_reliquary', 20, '20m', 'ember.hi'],
    ['glacial_rime_reliquary', 18, '18m', 'cyan.lt'],
    ['tempest_gale_reliquary', 22, '22m', 'arm.lt'],
    ['nightlord_dusk_reliquary', 24, '24m', 'violet.lt'],
  ];
  for (let i = 0; i < expectedReliquaries.length; i++) {
    const [id, auraRadiusM, auraText, accent] = expectedReliquaries[i];
    const rq = freshReliquaries.all[i];
    assert.equal(rq.id, id);
    assert.equal(rq.auraRadiusM, auraRadiusM);
    assert.equal(rq.auraText, auraText);
    assert.equal(rq.accent, accent);
    assert.equal(SANCTUARY_RELIQUARY_META[id].auraRadiusM, auraRadiusM);
    assert.equal(SANCTUARY_RELIQUARY_META[id].accent, accent);
    assert.ok(rq.name.length > 0, `reliquary ${id} has non-empty name`);
    assert.ok(rq.siteLabel.length > 0, `reliquary ${id} has non-empty siteLabel`);
    assert.ok(rq.auraSummary.length > 0, `reliquary ${id} has non-empty auraSummary`);
    assert.equal(rq.consecrated, false);
    assert.equal(rq.selected, i === 0);
    assert.equal(rq.statusLabel, sealedStatusWord);
    assert.equal(rq.actionLabel, i === 0 ? selectedWord : pickWord);
  }
  assertAllDisplayStringsSafe(freshReliquaries, 'sanctuaryReliquariesModel(fresh)');

  const freshGlyphs = glyphCascadesModel({});
  assert.equal(freshGlyphs.elementFilter, 'all');
  assert.equal(freshGlyphs.all.length, 4);
  assert.equal(freshGlyphs.entries.length, 4);
  assert.equal(freshGlyphs.masteredCount, 0);
  assert.equal(freshGlyphs.totalCount, 4);
  assert.equal(freshGlyphs.tallyText, tx('ui.books:rg_gl_tally', { n: 0 }) || '0/4 mastered');
  // Default selection falls back to first visible glyph when none requested
  assert.equal(freshGlyphs.selectedGlyphId, 'solar_sigil_cascade');
  assert.equal(freshGlyphs.selectedCascadeId, 'solar_sigil_cascade');
  assert.equal(freshGlyphs.selectedId, 'solar_sigil_cascade');

  const expectedGlyphs: readonly [
    GlyphCascadeId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
    Colour,
  ][] = [
    ['solar_sigil_cascade', 'solar', 7.0, '7m', 'ember.hi'],
    ['glacial_frost_cascade', 'frost', 6.5, '6.5m', 'cyan.lt'],
    ['tempest_arc_cascade', 'storm', 7.5, '7.5m', 'arm.lt'],
    ['nightlord_dusk_cascade', 'void', 8.0, '8m', 'violet.lt'],
  ];
  for (let i = 0; i < expectedGlyphs.length; i++) {
    const [id, element, radiusM, radiusText, accent] = expectedGlyphs[i];
    const gl = freshGlyphs.all[i];
    assert.equal(gl.id, id);
    assert.equal(gl.element, element);
    assert.equal(gl.radiusM, radiusM);
    assert.equal(gl.radiusText, radiusText);
    assert.equal(gl.accent, accent);
    assert.equal(GLYPH_CASCADE_META[id].element, element);
    assert.equal(GLYPH_CASCADE_META[id].radiusM, radiusM);
    assert.equal(GLYPH_CASCADE_META[id].accent, accent);
    assert.ok(gl.name.length > 0, `glyph ${id} has non-empty name`);
    assert.ok(gl.glyphTag.length > 0, `glyph ${id} has non-empty glyphTag`);
    assert.ok(gl.chainSummary.length > 0, `glyph ${id} has non-empty chainSummary`);
    assert.equal(gl.castSummary, gl.chainSummary);
    assert.ok(gl.effectSummary.length > 0, `glyph ${id} has non-empty effectSummary`);
    assert.equal(gl.mastered, false);
    assert.equal(gl.selected, i === 0);
  }
  assertAllDisplayStringsSafe(freshGlyphs, 'glyphCascadesModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const reliquaryAliases: readonly [string | null | undefined, SanctuaryReliquaryId | null][] = [
    ['solar_sun_reliquary', 'solar_sun_reliquary'],
    ['sun_reliquary', 'solar_sun_reliquary'],
    ['sun_vessel', 'solar_sun_reliquary'],
    ['solar', 'solar_sun_reliquary'],
    ['ignis', 'solar_sun_reliquary'],
    ['luminarch', 'solar_sun_reliquary'],
    ['  SOLAR-SUN-RELIQUARY  ', 'solar_sun_reliquary'],
    ['glacial_rime_reliquary', 'glacial_rime_reliquary'],
    ['rime_reliquary', 'glacial_rime_reliquary'],
    ['rime_vessel', 'glacial_rime_reliquary'],
    ['glacial', 'glacial_rime_reliquary'],
    ['frost', 'glacial_rime_reliquary'],
    ['glacies', 'glacial_rime_reliquary'],
    ['  Glacial Rime Reliquary ', 'glacial_rime_reliquary'],
    ['tempest_gale_reliquary', 'tempest_gale_reliquary'],
    ['gale_reliquary', 'tempest_gale_reliquary'],
    ['gale_vessel', 'tempest_gale_reliquary'],
    ['tempest', 'tempest_gale_reliquary'],
    ['storm', 'tempest_gale_reliquary'],
    ['vajra', 'tempest_gale_reliquary'],
    ['  TEMPEST-GALE-RELIQUARY  ', 'tempest_gale_reliquary'],
    ['nightlord_dusk_reliquary', 'nightlord_dusk_reliquary'],
    ['dusk_reliquary', 'nightlord_dusk_reliquary'],
    ['dusk_vessel', 'nightlord_dusk_reliquary'],
    ['nightlord', 'nightlord_dusk_reliquary'],
    ['void', 'nightlord_dusk_reliquary'],
    ['kalanasa', 'nightlord_dusk_reliquary'],
    ['  Nightlord Dusk Reliquary ', 'nightlord_dusk_reliquary'],
    ['', null],
    ['   ', null],
    ['unknown_reliquary', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of reliquaryAliases) {
    assert.equal(
      normalizeSanctuaryReliquaryId(raw),
      expected,
      `normalizeSanctuaryReliquaryId(${JSON.stringify(raw)})`,
    );
  }

  const reliquaryFilterAliases: readonly [string | null | undefined, ReliquaryFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['consecrated', 'consecrated'],
    ['open', 'consecrated'],
    ['active', 'consecrated'],
    ['aligned', 'consecrated'],
    ['  CONSECRATED  ', 'consecrated'],
    ['  OPEN  ', 'consecrated'],
    ['sealed', 'sealed'],
    ['closed', 'sealed'],
    ['dormant', 'sealed'],
    ['locked', 'sealed'],
    ['  SEALED  ', 'sealed'],
    ['  DORMANT  ', 'sealed'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of reliquaryFilterAliases) {
    assert.equal(
      normalizeReliquaryFilter(raw),
      expected,
      `normalizeReliquaryFilter(${JSON.stringify(raw)})`,
    );
  }

  const glyphAliases: readonly [string | null | undefined, GlyphCascadeId | null][] = [
    ['solar_sigil_cascade', 'solar_sigil_cascade'],
    ['sigil_cascade', 'solar_sigil_cascade'],
    ['solar_cascade', 'solar_sigil_cascade'],
    ['solar_glyph', 'solar_sigil_cascade'],
    ['solar', 'solar_sigil_cascade'],
    ['ignis', 'solar_sigil_cascade'],
    ['luminarch', 'solar_sigil_cascade'],
    ['  SOLAR-SIGIL-CASCADE  ', 'solar_sigil_cascade'],
    ['glacial_frost_cascade', 'glacial_frost_cascade'],
    ['frost_cascade', 'glacial_frost_cascade'],
    ['frost_glyph', 'glacial_frost_cascade'],
    ['glacial', 'glacial_frost_cascade'],
    ['frost', 'glacial_frost_cascade'],
    ['glacies', 'glacial_frost_cascade'],
    ['  Frost Cascade ', 'glacial_frost_cascade'],
    ['tempest_arc_cascade', 'tempest_arc_cascade'],
    ['arc_cascade', 'tempest_arc_cascade'],
    ['storm_cascade', 'tempest_arc_cascade'],
    ['tempest', 'tempest_arc_cascade'],
    ['storm', 'tempest_arc_cascade'],
    ['vajra', 'tempest_arc_cascade'],
    ['  TEMPEST-ARC-CASCADE  ', 'tempest_arc_cascade'],
    ['nightlord_dusk_cascade', 'nightlord_dusk_cascade'],
    ['dusk_cascade', 'nightlord_dusk_cascade'],
    ['void_cascade', 'nightlord_dusk_cascade'],
    ['nightlord', 'nightlord_dusk_cascade'],
    ['void', 'nightlord_dusk_cascade'],
    ['kalanasa', 'nightlord_dusk_cascade'],
    ['  Dusk Cascade ', 'nightlord_dusk_cascade'],
    ['', null],
    ['   ', null],
    ['unknown_glyph', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of glyphAliases) {
    assert.equal(
      normalizeGlyphCascadeId(raw),
      expected,
      `normalizeGlyphCascadeId(${JSON.stringify(raw)})`,
    );
  }

  const glyphFilterAliases: readonly [string | null | undefined, GlyphElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['fire', 'solar'],
    ['dawn', 'solar'],
    ['sigil', 'solar'],
    ['  SOLAR  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['rime', 'frost'],
    ['  FROST  ', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['arc', 'storm'],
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
  for (const [raw, expected] of glyphFilterAliases) {
    assert.equal(
      normalizeGlyphElementFilter(raw),
      expected,
      `normalizeGlyphElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Consecrated/sealed filtering (all, consecrated, sealed), empty states, progression via flags & consecratedIds,
  //     selection preservation when visible & fallback to first visible / null when out-of-filter or empty
  const emptyOpen = sanctuaryReliquariesModel({
    flags: new Set(),
    dim: 0,
    filter: 'consecrated',
    selectedReliquaryId: 'solar_sun_reliquary',
  });
  assert.equal(emptyOpen.filter, 'consecrated');
  assert.equal(emptyOpen.all.length, 4);
  assert.equal(emptyOpen.entries.length, 0, 'consecrated filter returns 0 entries at 0/4 open');
  assert.equal(emptyOpen.consecratedCount, 0);
  assert.equal(
    emptyOpen.selectedReliquaryId,
    null,
    'empty visible list resolves selectedReliquaryId to null',
  );

  const allSealed = sanctuaryReliquariesModel({ flags: new Set(), dim: 0, filter: 'sealed' });
  assert.equal(allSealed.entries.length, 4, 'sealed filter returns all 4 at 0/4 open');
  assert.equal(allSealed.selectedReliquaryId, 'solar_sun_reliquary');

  // Partial 2/4 via boss/domain flags + dim
  const midOpen = sanctuaryReliquariesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'consecrated',
    selectedReliquaryId: 'tempest_gale_reliquary',
  });
  assert.equal(midOpen.consecratedCount, 2);
  assert.equal(midOpen.shortTally, '2/4');
  assert.deepEqual(
    midOpen.entries.map((rq) => rq.id),
    ['solar_sun_reliquary', 'tempest_gale_reliquary'],
  );
  assert.equal(midOpen.selectedReliquaryId, 'tempest_gale_reliquary', 'visible selection preserved');
  assert.equal(midOpen.entries[1].selected, true);
  assert.equal(midOpen.entries[1].actionLabel, selectedWord);
  assert.equal(midOpen.entries[1].statusLabel, openStatusWord);

  // Selection fallback to first visible entry when requested reliquary is filtered out
  const midSealedFallback = sanctuaryReliquariesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'sealed',
    selectedReliquaryId: 'tempest_gale_reliquary',
  });
  assert.deepEqual(
    midSealedFallback.entries.map((rq) => rq.id),
    ['glacial_rime_reliquary', 'nightlord_dusk_reliquary'],
  );
  assert.equal(
    midSealedFallback.selectedReliquaryId,
    'glacial_rime_reliquary',
    'out-of-filter selection falls back to first visible reliquary',
  );
  assert.equal(
    midSealedFallback.all.find((r) => r.id === 'glacial_rime_reliquary')?.selected,
    true,
  );

  // Explicit consecratedIds alias resolution
  const aliasOpen = sanctuaryReliquariesModel({
    consecratedIds: ['sun_vessel', 'dusk_reliquary'],
    dim: 1,
  });
  assert.equal(aliasOpen.consecratedCount, 2);
  assert.deepEqual(
    aliasOpen.all.map((rq) => rq.consecrated),
    [true, false, false, true],
  );

  // Full 4/4 via reliquary:all / reliquarium:all -> sealed filter empty
  const fullReliquaries = sanctuaryReliquariesModel({
    flags: new Set(['reliquary:all', 'reliquarium:all']),
    dim: 3,
    selectedReliquaryId: 'nightlord_dusk_reliquary',
  });
  assert.equal(fullReliquaries.consecratedCount, 4);
  assert.equal(fullReliquaries.shortTally, '4/4');
  assert.equal(fullReliquaries.tallyText, tx('ui.books:rg_rq_tally', { n: 4 }) || '4/4 open');
  assert.ok(fullReliquaries.all.every((rq) => rq.consecrated));
  assert.equal(fullReliquaries.all[3].selected, true);
  assertAllDisplayStringsSafe(fullReliquaries, 'sanctuaryReliquariesModel(full)');

  const fullSealedEmpty = sanctuaryReliquariesModel({
    flags: new Set(['reliquary:all', 'reliquarium:all']),
    dim: 3,
    filter: 'sealed',
  });
  assert.equal(fullSealedEmpty.entries.length, 0, 'sealed filter returns 0 entries at 4/4 open');
  assert.equal(fullSealedEmpty.selectedReliquaryId, null);

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression & fallback selection
  const expectedByElement: Readonly<Record<GlyphElementFilter, readonly GlyphCascadeId[]>> = {
    all: GLYPH_CASCADE_IDS,
    solar: ['solar_sigil_cascade'],
    frost: ['glacial_frost_cascade'],
    storm: ['tempest_arc_cascade'],
    void: ['nightlord_dusk_cascade'],
  };
  for (const el of GLYPH_ELEMENT_FILTER_KEYS) {
    const gl = glyphCascadesModel({
      flags: new Set(['glyph:all', 'reliquarium:all']),
      elementFilter: el,
      selectedGlyphId: 'solar_sigil_cascade',
    });
    assert.equal(gl.elementFilter, el);
    assert.equal(gl.all.length, 4);
    assert.equal(gl.masteredCount, 4);
    assert.deepEqual(
      gl.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching glyph-cascade art(s)`,
    );
    const expectedSel = el === 'all' ? 'solar_sigil_cascade' : expectedByElement[el][0];
    assert.equal(
      gl.selectedGlyphId,
      expectedSel,
      `elementFilter="${el}" preserves visible selection or falls back to visible entry`,
    );
    assertAllDisplayStringsSafe(gl, `glyphCascadesModel(filter:${el})`);
  }

  // Partial glyph-cascade mastery via boss/domain flags and masteredIds aliases
  const midGlyphs = glyphCascadesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedGlyphId: 'glacial_frost_cascade',
  });
  assert.equal(midGlyphs.masteredCount, 2);
  assert.equal(midGlyphs.tallyText, tx('ui.books:rg_gl_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midGlyphs.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midGlyphs.all[1].selected, true);

  const aliasGlyphs = glyphCascadesModel({
    masteredIds: ['arc_cascade', 'kalanasa'],
  });
  assert.equal(aliasGlyphs.masteredCount, 2);
  assert.deepEqual(
    aliasGlyphs.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const rfLog: ReliquaryFilter[] = [];
  const rqLog: SanctuaryReliquaryId[] = [];
  const efLog: GlyphElementFilter[] = [];
  const glLog: GlyphCascadeId[] = [];
  const revBeforeCustom = getReliquariesGlyphsRev();

  const customReliquaries = sanctuaryReliquariesModel({
    filter: 'consecrated',
    selectedReliquaryId: 'tempest_gale_reliquary',
    onFilter: (f) => rfLog.push(f),
    onSelectReliquary: (id) => rqLog.push(id),
  });
  customReliquaries.onFilter('sealed');
  customReliquaries.onSelectReliquary('nightlord_dusk_reliquary');

  const customGlyphs = glyphCascadesModel({
    elementFilter: 'storm',
    selectedGlyphId: 'tempest_arc_cascade',
    onElementFilter: (el) => efLog.push(el),
    onSelectGlyph: (id) => glLog.push(id),
  });
  customGlyphs.onElementFilter('void');
  customGlyphs.onSelectGlyph('nightlord_dusk_cascade');

  assert.deepEqual(rfLog, ['sealed']);
  assert.deepEqual(rqLog, ['nightlord_dusk_reliquary']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(glLog, ['nightlord_dusk_cascade']);
  assert.equal(
    getReliquariesGlyphsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setReliquaryFilter, selectSanctuaryReliquary, setGlyphElementFilter,
  //     selectGlyphCascade, getReliquariesGlyphsRev bumps, resetReliquariesGlyphsStore
  resetReliquariesGlyphsStore();
  let rev = getReliquariesGlyphsRev();
  assert.deepEqual(getReliquariesGlyphsState(), {
    reliquaryFilter: 'all',
    selectedReliquaryId: null,
    glyphElementFilter: 'all',
    selectedGlyphId: null,
  });

  setReliquaryFilter('all');
  assert.equal(getReliquariesGlyphsRev(), rev, 'setting identical reliquaryFilter is a no-op');
  setReliquaryFilter('consecrated');
  assert.equal(getReliquariesGlyphsRev(), ++rev, 'setReliquaryFilter bumps rev');
  assert.equal(getReliquariesGlyphsState().reliquaryFilter, 'consecrated');

  selectSanctuaryReliquary('solar_sun_reliquary');
  assert.equal(getReliquariesGlyphsRev(), ++rev, 'selectSanctuaryReliquary selects and bumps rev');
  assert.equal(getReliquariesGlyphsState().selectedReliquaryId, 'solar_sun_reliquary');

  // Re-selecting identical sanctuary reliquary is idempotent
  selectSanctuaryReliquary('solar_sun_reliquary');
  assert.equal(
    getReliquariesGlyphsRev(),
    rev,
    'selectSanctuaryReliquary with identical ID is idempotent',
  );
  assert.equal(getReliquariesGlyphsState().selectedReliquaryId, 'solar_sun_reliquary');

  selectSanctuaryReliquary(null);
  assert.equal(
    getReliquariesGlyphsRev(),
    ++rev,
    'selectSanctuaryReliquary(null) clears active selection and bumps rev',
  );
  assert.equal(getReliquariesGlyphsState().selectedReliquaryId, null);

  selectSanctuaryReliquary(null);
  assert.equal(
    getReliquariesGlyphsRev(),
    rev,
    'selectSanctuaryReliquary(null) when already null is idempotent',
  );

  selectSanctuaryReliquary('tempest_gale_reliquary');
  assert.equal(getReliquariesGlyphsRev(), ++rev);
  assert.equal(getReliquariesGlyphsState().selectedReliquaryId, 'tempest_gale_reliquary');

  setGlyphElementFilter('all');
  assert.equal(getReliquariesGlyphsRev(), rev, 'setting identical glyphElementFilter is a no-op');
  setGlyphElementFilter('frost');
  assert.equal(getReliquariesGlyphsRev(), ++rev, 'setGlyphElementFilter bumps rev');
  assert.equal(getReliquariesGlyphsState().glyphElementFilter, 'frost');

  selectGlyphCascade('nightlord_dusk_cascade');
  assert.equal(getReliquariesGlyphsRev(), ++rev, 'selectGlyphCascade selects and bumps rev');
  assert.equal(getReliquariesGlyphsState().selectedGlyphId, 'nightlord_dusk_cascade');

  // Re-selecting identical glyph cascade is idempotent
  selectGlyphCascade('nightlord_dusk_cascade');
  assert.equal(
    getReliquariesGlyphsRev(),
    rev,
    'selectGlyphCascade with identical ID is idempotent',
  );

  selectGlyphCascade(null);
  assert.equal(
    getReliquariesGlyphsRev(),
    ++rev,
    'selectGlyphCascade(null) clears active selection and bumps rev',
  );
  assert.equal(getReliquariesGlyphsState().selectedGlyphId, null);

  selectGlyphCascade(null);
  assert.equal(
    getReliquariesGlyphsRev(),
    rev,
    'selectGlyphCascade(null) when already null is idempotent',
  );

  selectGlyphCascade('solar_sigil_cascade');
  assert.equal(getReliquariesGlyphsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeReliquaries = sanctuaryReliquariesModel();
  assert.equal(storeReliquaries.filter, 'consecrated');
  storeReliquaries.onFilter('sealed');
  assert.equal(getReliquariesGlyphsRev(), ++rev);
  storeReliquaries.onSelectReliquary('nightlord_dusk_reliquary');
  assert.equal(getReliquariesGlyphsRev(), ++rev);
  assert.equal(getReliquariesGlyphsState().selectedReliquaryId, 'nightlord_dusk_reliquary');

  const storeGlyphs = glyphCascadesModel();
  assert.equal(storeGlyphs.elementFilter, 'frost');
  assert.equal(storeGlyphs.selectedGlyphId, 'glacial_frost_cascade');
  storeGlyphs.onElementFilter('void');
  assert.equal(getReliquariesGlyphsRev(), ++rev);
  storeGlyphs.onSelectGlyph('tempest_arc_cascade');
  assert.equal(getReliquariesGlyphsRev(), ++rev);
  assert.equal(getReliquariesGlyphsState().selectedGlyphId, 'tempest_arc_cascade');

  resetReliquariesGlyphsStore();
  assert.equal(getReliquariesGlyphsRev(), ++rev, 'resetReliquariesGlyphsStore bumps rev when dirty');
  assert.deepEqual(getReliquariesGlyphsState(), {
    reliquaryFilter: 'all',
    selectedReliquaryId: null,
    glyphElementFilter: 'all',
    selectedGlyphId: null,
  });
  resetReliquariesGlyphsStore();
  assert.equal(getReliquariesGlyphsRev(), rev, 'second resetReliquariesGlyphsStore is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Reliquarium Interactive Harness for Tests 2 & 3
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
  meridianTab: tx('ui.books:md_tab') || 'DIALS',
  astrolabeTab: tx('ui.books:as_tab') || 'HALO',
  prismariumTab: tx('ui.books:pm_tab') || 'PRISM',
  reliquariumTab: tx('ui.books:rg_tab') || 'GLYPH',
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

const RELIQUARIUM_WORDS: ReliquariumSpreadWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  astrolabeTab: tx('ui.books:as_tab') || 'HALO',
  prismariumTab: tx('ui.books:pm_tab') || 'PRISM',
  reliquariumTab: tx('ui.books:rg_tab') || 'GLYPH',
  leftTitle: tx('ui.books:rg_left_title') || 'Oath Vessels',
  rightTitle: tx('ui.books:rg_right_title') || 'Glyph Arts',
  reliquaryFilters: {
    all: tx('ui.books:rg_rf_all') || 'ALL',
    consecrated: tx('ui.books:rg_rf_consecrated') || 'OPEN',
    sealed: tx('ui.books:rg_rf_sealed') || 'SEALED',
  },
  glyphFilters: {
    all: tx('ui.books:rg_ef_all') || 'ALL',
    solar: tx('ui.books:rg_ef_solar') || 'SOLAR',
    frost: tx('ui.books:rg_ef_frost') || 'FROST',
    storm: tx('ui.books:rg_ef_storm') || 'STORM',
    void: tx('ui.books:rg_ef_void') || 'VOID',
  },
  emptyReliquary: tx('ui.books:rg_rq_empty') || 'No vessels in this filter',
  emptyGlyph: tx('ui.books:rg_gl_empty') || 'No glyphs in this element',
};

function createInteractiveReliquariumJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  consecratedIds?: readonly string[];
  masteredIds?: readonly string[];
  reliquaryFilter?: ReliquaryFilterKey;
  selectedReliquaryId?: SanctuaryReliquaryKey | null;
  glyphFilter?: GlyphFilterKey;
  selectedGlyphId?: GlyphCascadeKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    reliquaryFilter: (opts.reliquaryFilter ?? 'all') as ReliquaryFilterKey,
    selectedReliquaryId:
      opts.selectedReliquaryId !== undefined
        ? opts.selectedReliquaryId
        : (null as SanctuaryReliquaryKey | null),
    glyphFilter: (opts.glyphFilter ?? 'all') as GlyphFilterKey,
    selectedGlyphId:
      opts.selectedGlyphId !== undefined
        ? opts.selectedGlyphId
        : (null as GlyphCascadeKey | null),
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
      onMeridianMode: () => {
        state.standingMode = 'meridian';
      },
      onAstrolabeMode: () => {
        state.standingMode = 'astrolabe';
      },
      onPrismariumMode: () => {
        state.standingMode = 'prismarium';
      },
      onReliquariumMode: () => {
        state.standingMode = 'reliquarium';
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

    const rqLeft = sanctuaryReliquariesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      consecratedIds: opts.consecratedIds,
      filter: state.reliquaryFilter,
      selectedReliquaryId: state.selectedReliquaryId,
      onFilter: (f) => {
        state.reliquaryFilter = f;
      },
      onSelectReliquary: (id) => {
        state.selectedReliquaryId =
          opts.toggleSelection && state.selectedReliquaryId === id ? null : id;
      },
    });

    const glRight = glyphCascadesModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.glyphFilter,
      selectedGlyphId: state.selectedGlyphId,
      onElementFilter: (el) => {
        state.glyphFilter = el;
      },
      onSelectGlyph: (id) => {
        state.selectedGlyphId =
          opts.toggleSelection && state.selectedGlyphId === id ? null : id;
      },
    });

    const reliquarium: ReliquariumSpreadView = {
      reliquaryFilter: rqLeft.filter,
      reliquaries: rqLeft.entries.map((rq) => ({
        id: rq.id,
        name: rq.name,
        siteLabel: rq.siteLabel,
        auraRadiusM: rq.auraRadiusM,
        auraText: rq.auraText,
        auraSummary: rq.auraSummary,
        consecrated: rq.consecrated,
        statusLabel: rq.statusLabel,
        selected: rq.selected,
        actionLabel: rq.actionLabel,
        accent: rq.accent,
      })),
      reliquaryShortTally: rqLeft.shortTally,
      reliquaryTally: rqLeft.tallyText,
      selectedReliquaryId: rqLeft.selectedReliquaryId,
      glyphFilter: glRight.elementFilter,
      glyphs: glRight.entries.map((gl) => ({
        id: gl.id,
        element: gl.element,
        name: gl.name,
        radiusM: gl.radiusM,
        radiusText: gl.radiusText,
        chainTag: gl.glyphTag,
        castSummary: gl.castSummary,
        effectSummary: gl.effectSummary,
        mastered: gl.mastered,
        selected: gl.selected,
        accent: gl.accent,
      })),
      glyphTally: glRight.tallyText,
      selectedGlyphId: glRight.selectedGlyphId,
      words: RELIQUARIUM_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onAstrolabeMode: () => {
        state.standingMode = 'astrolabe';
      },
      onPrismariumMode: () => {
        state.standingMode = 'prismarium';
      },
      onReliquaryFilter: (f) => rqLeft.onFilter(f),
      onSelectReliquary: (id) => rqLeft.onSelectReliquary(id),
      onGlyphFilter: (el) => glRight.onElementFilter(el),
      onSelectGlyph: (id) => glRight.onSelectGlyph(id),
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
              hint: 'Consecrate the sanctuary reliquary shrine.',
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
          holds: 'Wardens of the sanctuary shrines.',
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
      reliquarium,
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
// 2. Reliquarium 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('reliquarium 2-page spread renders fresh, endgame (4/4 open, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof reliquariumSpread, 'function');
  assert.equal(typeof reliquariumPages, 'function');
  assert.equal(typeof reliquariumLeftPage, 'function');
  assert.equal(typeof reliquariumRightPage, 'function');
  assert.equal(typeof reliquariumFocusId, 'function');
  assert.equal(typeof reliquariumRightFocusId, 'function');

  // Verify all 8 exported 7x7 emblems have valid dimensions and non-zero solid pixels
  for (const id of SANCTUARY_RELIQUARY_KEYS) {
    const pm = VESSEL_EMBLEMS[id];
    assert.ok(pm, `VESSEL_EMBLEMS includes ${id}`);
    assert.equal(pm.w, 7);
    assert.equal(pm.h, 7);
    assert.ok(countSolidMapCells(pm) > 0, `VESSEL_EMBLEMS[${id}] has solid pixels`);
  }
  for (const id of GLYPH_CASCADE_KEYS) {
    const pm = GLYPH_EMBLEMS[id];
    assert.ok(pm, `GLYPH_EMBLEMS includes ${id}`);
    assert.equal(pm.w, 7);
    assert.equal(pm.h, 7);
    assert.ok(countSolidMapCells(pm) > 0, `GLYPH_EMBLEMS[${id}] has solid pixels`);
  }

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(RELIQUARIUM_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(RELIQUARIUM_WORDS.astrolabeTab, SMALL) <= 26, 'astrolabeTab (HALO) fits 30px pill');
  assert.ok(measure(RELIQUARIUM_WORDS.prismariumTab, SMALL) <= 26, 'prismariumTab (PRISM) fits 30px pill');
  assert.ok(measure(RELIQUARIUM_WORDS.reliquariumTab, SMALL) <= 28, 'reliquariumTab (GLYPH) fits 32px pill');
  assert.ok(measure(RELIQUARIUM_WORDS.glyphFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(RELIQUARIUM_WORDS.glyphFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(RELIQUARIUM_WORDS.glyphFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(RELIQUARIUM_WORDS.glyphFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(RELIQUARIUM_WORDS.glyphFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Sealed: 0/4 open + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveReliquariumJournal({
      standingMode: 'reliquarium',
      flags: new Set(),
      dim: 0,
      reliquaryFilter: 'all',
      selectedReliquaryId: null,
      glyphFilter: 'all',
      selectedGlyphId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.reliquarium!.reliquaryShortTally, '0/4');
    assert.equal(freshView.reliquarium!.reliquaries.length, 4);
    assert.equal(freshView.reliquarium!.glyphs.length, 4);
    assert.equal(reliquariumFocusId(freshView.reliquarium!), 'jr.reliquarium.rq.solar_sun_reliquary');
    assert.equal(reliquariumRightFocusId(freshView.reliquarium!), 'jr.reliquarium.gl.solar_sigil_cascade');
    auditBookSpread(freshView, ui, w, h, `reliquarium-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 open + 4/4 mastered + focused reliquary & focused glyph-cascade art
    const endgameHarness = createInteractiveReliquariumJournal({
      standingMode: 'reliquarium',
      flags: new Set([
        'reliquary:all',
        'glyph:all',
        'reliquarium:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      reliquaryFilter: 'all',
      selectedReliquaryId: 'nightlord_dusk_reliquary',
      glyphFilter: 'all',
      selectedGlyphId: 'nightlord_dusk_cascade',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.reliquarium!.reliquaryShortTally, '4/4');
    assert.equal(
      endgameView.reliquarium!.reliquaryTally,
      tx('ui.books:rg_rq_tally', { n: 4 }) || '4/4 open',
    );
    assert.equal(
      endgameView.reliquarium!.glyphTally,
      tx('ui.books:rg_gl_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.reliquarium!.reliquaries.filter((rq) => rq.consecrated).length, 4);
    assert.equal(endgameView.reliquarium!.glyphs.filter((gl) => gl.mastered).length, 4);
    assert.equal(
      reliquariumFocusId(endgameView.reliquarium!),
      'jr.reliquarium.rq.nightlord_dusk_reliquary',
    );
    assert.equal(
      reliquariumRightFocusId(endgameView.reliquarium!),
      'jr.reliquarium.gl.nightlord_dusk_cascade',
    );

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `reliquarium-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted reliquary filter chips
    for (const rfKey of RELIQUARIUM_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `jr.reliquarium.rf.${rfKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts jr.reliquarium.rf.${rfKey}`);
      assert.ok(
        measure(RELIQUARIUM_WORDS.reliquaryFilters[rfKey], SMALL) <= chip.w - 4,
        `${w}x${h}: jr.reliquarium.rf.${rfKey} label "${RELIQUARIUM_WORDS.reliquaryFilters[rfKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Glyph Arts") and jr.reliquarium.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'jr.reliquarium.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts jr.reliquarium.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before jr.reliquarium.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(RELIQUARIUM_WORDS.rightTitle, rightHeadingNode.w),
      RELIQUARIUM_WORDS.rightTitle,
      `${w}x${h}: right heading "${RELIQUARIUM_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(RELIQUARIUM_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find(
      (t) => t.nodeId === 'jr.reliquarium.right.tally',
    );
    assert.ok(tallyDraw, `${w}x${h}: jr.reliquarium.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and jr.reliquarium.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'jr.reliquarium.atlas',
      'jr.reliquarium.astrolabe',
      'jr.reliquarium.prismarium',
      'jr.reliquarium.reliquarium',
      'jr.reliquarium.rf.all',
      'jr.reliquarium.rf.consecrated',
      'jr.reliquarium.rf.sealed',
      'jr.reliquarium.left.tally',
      'jr.reliquarium.right.tally',
      'jr.reliquarium.ef.all',
      'jr.reliquarium.ef.solar',
      'jr.reliquarium.ef.frost',
      'jr.reliquarium.ef.storm',
      'jr.reliquarium.ef.void',
      'jr.reliquarium.rq.solar_sun_reliquary',
      'jr.reliquarium.rq.glacial_rime_reliquary',
      'jr.reliquarium.rq.tempest_gale_reliquary',
      'jr.reliquarium.rq.nightlord_dusk_reliquary',
      'jr.reliquarium.gl.solar_sigil_cascade',
      'jr.reliquarium.gl.glacial_frost_cascade',
      'jr.reliquarium.gl.tempest_arc_cascade',
      'jr.reliquarium.gl.nightlord_dusk_cascade',
    ];
    for (const rgId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === rgId),
        `${w}x${h}: endgame Reliquarium mounts ${rgId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some(
        (t) => t.nodeId === 'jr.reliquarium.reliquarium' && t.text === 'GLYPH',
      ),
      `${w}x${h}: jr.reliquarium.reliquarium renders "GLYPH" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Sanctuary Reliquary-Shrines + 4 Elemental Glyph-Cascade Arts) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...SANCTUARY_RELIQUARY_KEYS.map((id) => `jr.reliquarium.rq.${id}`),
      ...GLYPH_CASCADE_KEYS.map((id) => `jr.reliquarium.gl.${id}`),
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

    // 2c. Filtered single-item state: 1 open reliquary + solar glyph filter
    const singleItemHarness = createInteractiveReliquariumJournal({
      standingMode: 'reliquarium',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      reliquaryFilter: 'consecrated',
      selectedReliquaryId: 'solar_sun_reliquary',
      glyphFilter: 'solar',
      selectedGlyphId: 'solar_sigil_cascade',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.reliquarium!.reliquaries.map((r) => r.id),
      ['solar_sun_reliquary'],
    );
    assert.deepEqual(
      singleItemView.reliquarium!.glyphs.map((g) => g.id),
      ['solar_sigil_cascade'],
    );
    auditBookSpread(singleItemView, ui, w, h, `reliquarium-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: consecrated when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveReliquariumJournal({
      standingMode: 'reliquarium',
      flags: new Set(),
      dim: 0,
      reliquaryFilter: 'consecrated',
      selectedReliquaryId: 'solar_sun_reliquary',
      glyphFilter: 'frost',
      selectedGlyphId: 'glacial_frost_cascade',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.reliquarium!.reliquaryShortTally, '0/4');
    assert.equal(starterEmptyView.reliquarium!.reliquaries.length, 0);
    assert.deepEqual(
      starterEmptyView.reliquarium!.glyphs.map((gl) => gl.id),
      ['glacial_frost_cascade'],
    );
    assert.equal(reliquariumFocusId(starterEmptyView.reliquarium!), 'jr.reliquarium.rf.consecrated');
    assert.equal(
      reliquariumRightFocusId(starterEmptyView.reliquarium!),
      'jr.reliquarium.gl.glacial_frost_cascade',
    );

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `reliquarium-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'jr.reliquarium.rq.empty'),
      `${w}x${h}: consecrated filter at 0/4 mounts jr.reliquarium.rq.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'jr.reliquarium.gl.glacial_frost_cascade'),
      `${w}x${h}: frost filter mounts jr.reliquarium.gl.glacial_frost_cascade`,
    );

    // 2e. Endgame Empty Filter: sealed when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveReliquariumJournal({
      standingMode: 'reliquarium',
      flags: new Set(['reliquary:all', 'glyph:all', 'reliquarium:all']),
      dim: 3,
      reliquaryFilter: 'sealed',
      selectedReliquaryId: null,
      glyphFilter: 'void',
      selectedGlyphId: 'nightlord_dusk_cascade',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.reliquarium!.reliquaries.length, 0);
    assert.deepEqual(
      endgameEmptyView.reliquarium!.glyphs.map((gl) => gl.id),
      ['nightlord_dusk_cascade'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `reliquarium-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'jr.reliquarium.rq.empty'),
      `${w}x${h}: sealed filter at 4/4 mounts jr.reliquarium.rq.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'jr.reliquarium.gl.nightlord_dusk_cascade'),
      `${w}x${h}: void filter mounts jr.reliquarium.gl.nightlord_dusk_cascade`,
    );

    // 2f. Explicit empty right-page glyph state mounts jr.reliquarium.gl.empty and falls back focus to jr.reliquarium.ef.storm
    const emptyGlyphBase = freshHarness.buildView();
    const emptyGlyphSpread: ReliquariumSpreadView = {
      ...emptyGlyphBase.reliquarium!,
      glyphFilter: 'storm',
      glyphs: [],
      selectedGlyphId: null,
    };
    assert.equal(reliquariumRightFocusId(emptyGlyphSpread), 'jr.reliquarium.ef.storm');
    const emptyGlyphAudit = auditBookSpread(
      { ...emptyGlyphBase, reliquarium: emptyGlyphSpread },
      ui,
      w,
      h,
      `reliquarium-empty-glyph/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyGlyphAudit.nodes.some((n) => n.id === 'jr.reliquarium.gl.empty'),
      `${w}x${h}: empty glyph list mounts jr.reliquarium.gl.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Reliquarium 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Reliquarium (GLYPH) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips (ATLAS, HALO, PRISM, GLYPH) work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveReliquariumJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      reliquaryFilter: 'all',
      selectedReliquaryId: null,
      glyphFilter: 'all',
      selectedGlyphId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.reliquarium (GLYPH) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-reliquarium/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.reliquarium',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some(
        (t) => t.nodeId === 'jr.atlas.reliquarium' && t.text === 'GLYPH',
      ),
      `${w}x${h}: jr.atlas.reliquarium renders "GLYPH" with zero truncation`,
    );

    // Activate jr.atlas.reliquarium -> switches to standingMode: 'reliquarium'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.reliquarium')!.node);
    assert.equal(
      harness.state.standingMode,
      'reliquarium',
      `${w}x${h}: activating jr.atlas.reliquarium enters reliquarium mode`,
    );

    // 3b. Click every reliquary filter chip (jr.reliquarium.rf.consecrated / sealed / all)
    for (const rfKey of ['consecrated', 'sealed', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rg-pre-rf-${rfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `jr.reliquarium.rf.${rfKey}`);
      assert.ok(chip, `${w}x${h}: reliquary filter chip jr.reliquarium.rf.${rfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.reliquaryFilter, rfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.reliquarium!.reliquaryFilter, rfKey);
      if (rfKey === 'consecrated') assert.equal(nextView.reliquarium!.reliquaries.length, 2);
      if (rfKey === 'sealed') assert.equal(nextView.reliquarium!.reliquaries.length, 2);
      if (rfKey === 'all') assert.equal(nextView.reliquarium!.reliquaries.length, 4);
      auditBookSpread(nextView, ui, w, h, `rg-rf-${rfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental glyph filter chip (jr.reliquarium.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rg-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `jr.reliquarium.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: glyph filter chip jr.reliquarium.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.glyphFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.reliquarium!.glyphFilter, efKey);
      assert.equal(nextView.reliquarium!.glyphs.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `rg-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary reliquary-shrine card (select & toggle off)
    for (const rqId of SANCTUARY_RELIQUARY_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rg-pre-rq-${rqId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `jr.reliquarium.rq.${rqId}`);
      assert.ok(card, `${w}x${h}: reliquary card jr.reliquarium.rq.${rqId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedReliquaryId, rqId);
      auditBookSpread(harness.buildView(), ui, w, h, `rg-rq-${rqId}/${w}x${h}`, violations);
    }
    const curRqCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `rg-rq-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `jr.reliquarium.rq.${harness.state.selectedReliquaryId}`)!;
    activateNode(curRqCard.node);
    assert.equal(
      harness.state.selectedReliquaryId,
      null,
      `${w}x${h}: re-clicking sanctuary reliquary toggles focus off`,
    );

    // 3e. Click every glyph-cascade combat art card (select & toggle off)
    for (const glId of GLYPH_CASCADE_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `rg-pre-gl-${glId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `jr.reliquarium.gl.${glId}`);
      assert.ok(card, `${w}x${h}: glyph card jr.reliquarium.gl.${glId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedGlyphId, glId);
      auditBookSpread(harness.buildView(), ui, w, h, `rg-gl-${glId}/${w}x${h}`, violations);
    }
    const curGlCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `rg-gl-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `jr.reliquarium.gl.${harness.state.selectedGlyphId}`)!;
    activateNode(curGlCard.node);
    assert.equal(
      harness.state.selectedGlyphId,
      null,
      `${w}x${h}: re-clicking glyph-cascade art toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select reliquaries 0..3 and focus jr.reliquarium.rq.*
    harness.state.selectedReliquaryId = null;
    for (let i = 0; i < SANCTUARY_RELIQUARY_KEYS.length; i++) {
      const expectedRq = SANCTUARY_RELIQUARY_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedReliquaryId, expectedRq);
      assert.equal(ui.focused(), `jr.reliquarium.rq.${expectedRq}`);
    }

    // Left-page focus (jr.reliquarium.rq.* / jr.reliquarium.rf.*): ArrowRight / ArrowLeft cycle reliquary filter chips
    ui.focusOn('jr.reliquarium.rf.all');
    harness.state.reliquaryFilter = 'all';
    const kRfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-rfr1/${w}x${h}`, violations);
    kRfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.reliquaryFilter, 'consecrated');
    assert.equal(ui.focused(), 'jr.reliquarium.rf.consecrated');

    const kRfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-rfr2/${w}x${h}`, violations);
    kRfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.reliquaryFilter, 'sealed');
    assert.equal(ui.focused(), 'jr.reliquarium.rf.sealed');

    const kRfLeft = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-rfl1/${w}x${h}`, violations);
    kRfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.reliquaryFilter, 'consecrated');
    assert.equal(ui.focused(), 'jr.reliquarium.rf.consecrated');

    // Enter on focused jr.reliquarium.rf.all restores 'all'
    ui.focusOn('jr.reliquarium.rf.all');
    const kEnterRf = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-enter-rf/${w}x${h}`, violations);
    kEnterRf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.reliquaryFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through reliquaries & Enter selects focused reliquary
    harness.state.selectedReliquaryId = 'solar_sun_reliquary';
    ui.focusOn('jr.reliquarium.rq.solar_sun_reliquary');
    const kRqDn = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-rqdn/${w}x${h}`, violations);
    kRqDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedReliquaryId, 'glacial_rime_reliquary');
    assert.equal(ui.focused(), 'jr.reliquarium.rq.glacial_rime_reliquary');

    const kRqUp = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-rqup/${w}x${h}`, violations);
    kRqUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedReliquaryId, 'solar_sun_reliquary');
    assert.equal(ui.focused(), 'jr.reliquarium.rq.solar_sun_reliquary');

    // Enter on focused jr.reliquarium.rq.tempest_gale_reliquary selects it
    ui.focusOn('jr.reliquarium.rq.tempest_gale_reliquary');
    const kEnterRq = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-enter-rq/${w}x${h}`, violations);
    kEnterRq.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedReliquaryId, 'tempest_gale_reliquary');

    // Right-page focus (jr.reliquarium.ef.* / jr.reliquarium.gl.*): ArrowRight / ArrowLeft cycle elemental glyph filters
    ui.focusOn('jr.reliquarium.ef.all');
    harness.state.glyphFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.glyphFilter, 'solar');
    assert.equal(ui.focused(), 'jr.reliquarium.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.glyphFilter, 'frost');
    assert.equal(ui.focused(), 'jr.reliquarium.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.glyphFilter, 'solar');

    // Enter on focused jr.reliquarium.ef.all restores 'all'
    ui.focusOn('jr.reliquarium.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.glyphFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through glyphs & Enter selects/toggles focused glyph
    harness.state.selectedGlyphId = 'solar_sigil_cascade';
    ui.focusOn('jr.reliquarium.gl.solar_sigil_cascade');
    const kGlDn = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-gldn/${w}x${h}`, violations);
    kGlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedGlyphId, 'glacial_frost_cascade');
    assert.equal(ui.focused(), 'jr.reliquarium.gl.glacial_frost_cascade');

    const kGlUp = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-glup/${w}x${h}`, violations);
    kGlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedGlyphId, 'solar_sigil_cascade');

    ui.focusOn('jr.reliquarium.gl.nightlord_dusk_cascade');
    const kEnterGl = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-enter-gl/${w}x${h}`, violations);
    kEnterGl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedGlyphId, 'nightlord_dusk_cascade');

    // Enter again on already-selected glyph toggles selection off
    const kEnterGlOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `rg-k-enter-gl-off/${w}x${h}`,
      violations,
    );
    kEnterGlOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedGlyphId, null);

    // Tab switches focus cleanly between left page and right page
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-tab-nav/${w}x${h}`, violations);
    const focusableRgIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('jr.reliquarium.'))
      .map((n) => n.id);
    assert.ok(
      focusableRgIds.length >= 16,
      `${w}x${h}: Reliquarium exposes all focusable tabs, filter chips, and cards (got ${focusableRgIds.length})`,
    );
    ui.focusOn('jr.reliquarium.rq.solar_sun_reliquary');
    assert.equal(tabAudit.screen.on?.key?.(keyEv('Tab')), true);
    assert.ok(
      ui.focused()?.startsWith('jr.reliquarium.gl.') || ui.focused()?.startsWith('jr.reliquarium.ef.'),
      `${w}x${h}: Tab from left page moves focus to right page (got ${ui.focused()})`,
    );
    assert.equal(tabAudit.screen.on?.key?.(keyEv('Tab', true)), true);
    assert.ok(
      ui.focused()?.startsWith('jr.reliquarium.rq.') || ui.focused()?.startsWith('jr.reliquarium.rf.'),
      `${w}x${h}: Tab from right page moves focus back to left page (got ${ui.focused()})`,
    );

    // Escape closes the Journal cleanly via onClose
    const closesBefore = harness.state.closedCount;
    const escHandled = tabAudit.screen.on?.key?.(keyEv('Escape'));
    assert.equal(escHandled, true, `${w}x${h}: Escape handled by journalScreen`);
    assert.equal(
      harness.state.closedCount,
      closesBefore + 1,
      `${w}x${h}: Escape triggers journal onClose`,
    );

    // 3g. Tab jumps via keyboard Enter AND pointer click: astrolabe (HALO), prismarium (PRISM), reliquarium (GLYPH), atlas (ATLAS) -> round-trip to reliquarium
    ui.focusOn('jr.reliquarium.astrolabe');
    const kTabAstrolabe = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-tab-as/${w}x${h}`, violations);
    kTabAstrolabe.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'astrolabe');

    harness.state.standingMode = 'reliquarium';
    ui.focusOn('jr.reliquarium.prismarium');
    const kTabPrismarium = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-tab-pm/${w}x${h}`, violations);
    kTabPrismarium.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'prismarium');

    harness.state.standingMode = 'reliquarium';
    ui.focusOn('jr.reliquarium.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `rg-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'reliquarium';
    const rgRound = auditBookSpread(harness.buildView(), ui, w, h, `rg-round/${w}x${h}`, violations);
    activateNode(rgRound.nodes.find((n) => n.id === 'jr.reliquarium.reliquarium')!.node);
    assert.equal(harness.state.standingMode, 'reliquarium');
    activateNode(rgRound.nodes.find((n) => n.id === 'jr.reliquarium.astrolabe')!.node);
    assert.equal(harness.state.standingMode, 'astrolabe');
    activateNode(rgRound.nodes.find((n) => n.id === 'jr.reliquarium.prismarium')!.node);
    assert.equal(harness.state.standingMode, 'prismarium');
    activateNode(rgRound.nodes.find((n) => n.id === 'jr.reliquarium.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.reliquarium')!.node);
    assert.equal(
      harness.state.standingMode,
      'reliquarium',
      `${w}x${h}: jr.atlas.reliquarium round-trips back to reliquarium`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Reliquarium navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:rg_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:rg_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogRgKeys = textIds().filter((id) => id.startsWith('ui.books:rg_'));
  assert.equal(
    catalogRgKeys.length,
    50,
    `catalog must include all 50 ui.books:rg_* keys (found ${catalogRgKeys.length})`,
  );

  const expectedRgKeys = [
    'ui.books:rg_tab',
    'ui.books:rg_left_title',
    'ui.books:rg_right_title',
    'ui.books:rg_rf_all',
    'ui.books:rg_rf_consecrated',
    'ui.books:rg_rf_sealed',
    'ui.books:rg_rq_short',
    'ui.books:rg_rq_tally',
    'ui.books:rg_rq_open',
    'ui.books:rg_rq_sealed',
    'ui.books:rg_rq_sel',
    'ui.books:rg_rq_pick',
    'ui.books:rg_rq_rad',
    'ui.books:rg_rq_empty',
    'ui.books:rg_rq_n.solar_sun_reliquary',
    'ui.books:rg_rq_n.glacial_rime_reliquary',
    'ui.books:rg_rq_n.tempest_gale_reliquary',
    'ui.books:rg_rq_n.nightlord_dusk_reliquary',
    'ui.books:rg_rq_s.solar_sun_reliquary',
    'ui.books:rg_rq_s.glacial_rime_reliquary',
    'ui.books:rg_rq_s.tempest_gale_reliquary',
    'ui.books:rg_rq_s.nightlord_dusk_reliquary',
    'ui.books:rg_rq_a.solar_sun_reliquary',
    'ui.books:rg_rq_a.glacial_rime_reliquary',
    'ui.books:rg_rq_a.tempest_gale_reliquary',
    'ui.books:rg_rq_a.nightlord_dusk_reliquary',
    'ui.books:rg_ef_all',
    'ui.books:rg_ef_solar',
    'ui.books:rg_ef_frost',
    'ui.books:rg_ef_storm',
    'ui.books:rg_ef_void',
    'ui.books:rg_gl_tally',
    'ui.books:rg_gl_rad',
    'ui.books:rg_gl_empty',
    'ui.books:rg_gl_n.solar_sigil_cascade',
    'ui.books:rg_gl_n.glacial_frost_cascade',
    'ui.books:rg_gl_n.tempest_arc_cascade',
    'ui.books:rg_gl_n.nightlord_dusk_cascade',
    'ui.books:rg_gl_t.solar_sigil_cascade',
    'ui.books:rg_gl_t.glacial_frost_cascade',
    'ui.books:rg_gl_t.tempest_arc_cascade',
    'ui.books:rg_gl_t.nightlord_dusk_cascade',
    'ui.books:rg_gl_c.solar_sigil_cascade',
    'ui.books:rg_gl_c.glacial_frost_cascade',
    'ui.books:rg_gl_c.tempest_arc_cascade',
    'ui.books:rg_gl_c.nightlord_dusk_cascade',
    'ui.books:rg_gl_e.solar_sigil_cascade',
    'ui.books:rg_gl_e.glacial_frost_cascade',
    'ui.books:rg_gl_e.tempest_arc_cascade',
    'ui.books:rg_gl_e.nightlord_dusk_cascade',
  ] as const;

  assert.equal(expectedRgKeys.length, 50, 'expectedRgKeys enumerates all 50 ui.books:rg_* keys');

  const allAuditKeys = Array.from(new Set([...expectedRgKeys, ...catalogRgKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedRgKeys matches catalog ui.books:rg_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '20' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertReliquariumPixelFontSafe(resolved, key, TEXT);
    assertReliquariumPixelFontSafe(resolved, key, SMALL);
  }
});
