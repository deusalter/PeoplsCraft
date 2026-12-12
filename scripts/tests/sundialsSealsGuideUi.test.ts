// Milestone C44 QA & Visual Audit Tests:
// 1. celestialSundialsModel & radiantSealsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Celestial Sundials:
//    solar_gnomon_dial, glacial_solstice_dial, tempest_equinox_dial, nightlord_umbral_dial;
//    exact aura radii 20m, 18m, 22m, 24m; all 4 Radiant Seal-Array Combat Arts:
//    solar_sanctum_array, glacial_rune_lattice, tempest_circuit_seal, nightlord_eclipse_array;
//    exact seal radii 7m, 6.5m, 7.5m, 8m; exact elements solar, frost, storm, void).
// 2. Meridian 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/veiled (0/4 aligned, 0/4 mastered), full endgame (4/4 aligned, 4/4 mastered,
//    focused sundial + focused seal-array art), filtered single-item, starter empty filter
//    (aligned when 0/4 + frost filter), endgame empty filter (veiled when 4/4 + void filter),
//    empty seal list (md.sl.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Seal Arrays") and md.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    md.* nodes (md.tab.*, md.df.*, md.dl.*, md.ef.*, md.sl.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.meridian
//    (DIALS) with zero overlap/truncation, switches to 'meridian', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across sundial filters, sundials,
//    elemental seal filters, seal-array arts (select/toggle), and tab jumps
//    (atlas / halcyon / solarium / meridian) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:md_* catalog coverage:
//    every md_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  CELESTIAL_SUNDIAL_KEYS,
  type MeridianSpreadView,
  type MeridianWords,
  RADIANT_SEAL_KEYS,
  SEAL_FILTER_KEYS,
  SUNDIAL_FILTER_KEYS,
  meridianFocusId,
  meridianLeftPage,
  meridianPages,
  meridianRightFocusId,
  meridianRightPage,
} from '../../src/ui/kit/screens/books/meridian';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  CELESTIAL_SUNDIAL_IDS,
  RADIANT_SEAL_IDS,
  SEAL_ELEMENT_FILTERS,
  SUNDIAL_FILTERS,
  celestialSundialsModel,
  getSundialsSealsRev,
  getSundialsSealsState,
  normalizeCelestialSundialId,
  normalizeRadiantSealId,
  normalizeSealElementFilter,
  normalizeSundialFilter,
  radiantSealsModel,
  resetSundialsSealsState,
  selectCelestialSundial,
  selectRadiantSeal,
  setSealFilter,
  setSundialFilter,
} from '../../src/ui/models/sundialsSealsGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type CelestialSundialId = (typeof CELESTIAL_SUNDIAL_IDS)[number];
type SundialFilter = (typeof SUNDIAL_FILTERS)[number];
type RadiantSealId = (typeof RADIANT_SEAL_IDS)[number];
type SealElementFilter = (typeof SEAL_ELEMENT_FILTERS)[number];
type CelestialSundialKey = (typeof CELESTIAL_SUNDIAL_KEYS)[number];
type SundialFilterKey = (typeof SUNDIAL_FILTER_KEYS)[number];
type RadiantSealKey = (typeof RADIANT_SEAL_KEYS)[number];
type SealFilterKey = (typeof SEAL_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Celestial Sundials & Radiant Seal-Array Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (meridian.ts folds macrons via NFD).
 */
function assertMeridianPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedSundialId',
  'elementFilter',
  'selectedSealId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertMeridianPixelFontSafe(value, path, TEXT);
      assertMeridianPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.meridian',
  'jr.atlas.g.',
  'md.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('md.'))) {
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
// 1. Pure celestialSundialsModel, radiantSealsModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('celestialSundialsModel & radiantSealsModel cover fresh/veiled state, exact aura & seal radii, alias normalization, aligned/veiled & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetSundialsSealsState();

  assert.deepEqual([...CELESTIAL_SUNDIAL_IDS], [
    'solar_gnomon_dial',
    'glacial_solstice_dial',
    'tempest_equinox_dial',
    'nightlord_umbral_dial',
  ]);
  assert.deepEqual([...CELESTIAL_SUNDIAL_KEYS], [...CELESTIAL_SUNDIAL_IDS]);
  assert.deepEqual([...SUNDIAL_FILTERS], ['all', 'aligned', 'veiled']);
  assert.deepEqual([...SUNDIAL_FILTER_KEYS], [...SUNDIAL_FILTERS]);

  assert.deepEqual([...RADIANT_SEAL_IDS], [
    'solar_sanctum_array',
    'glacial_rune_lattice',
    'tempest_circuit_seal',
    'nightlord_eclipse_array',
  ]);
  assert.deepEqual([...RADIANT_SEAL_KEYS], [...RADIANT_SEAL_IDS]);
  assert.deepEqual([...SEAL_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...SEAL_FILTER_KEYS], [...SEAL_ELEMENT_FILTERS]);

  const alignedStatusWord = firstCatalogText(
    ['ui.books:md_dl_align', 'ui.books:md_dl_aligned', 'ui.books:md_dl_lit', 'ui.books:md_dl_true'],
    'Aligned',
  );
  const veiledStatusWord = firstCatalogText(
    ['ui.books:md_dl_veil', 'ui.books:md_dl_veiled', 'ui.books:md_dl_dorm', 'ui.books:md_dl_dormant'],
    'Veiled',
  );

  // 1a. Fresh / veiled state {} -> 0/4 aligned sundials & 0/4 mastered seal-array arts + exact stats
  const freshSundials = celestialSundialsModel({ dim: 0 });
  assert.equal(freshSundials.filter, 'all');
  assert.equal(freshSundials.all.length, 4);
  assert.equal(freshSundials.entries.length, 4);
  assert.equal(freshSundials.alignedCount, 0);
  assert.equal(freshSundials.totalCount, 4);
  assert.equal(freshSundials.shortTally, tx('ui.books:md_dl_short', { n: 0 }) || '0/4');
  assert.equal(freshSundials.tallyText, tx('ui.books:md_dl_tally', { n: 0 }) || '0/4 aligned');
  assert.equal(freshSundials.selectedSundialId, null);

  const expectedSundials: readonly [CelestialSundialId, number, string][] = [
    ['solar_gnomon_dial', 20, '20m'],
    ['glacial_solstice_dial', 18, '18m'],
    ['tempest_equinox_dial', 22, '22m'],
    ['nightlord_umbral_dial', 24, '24m'],
  ];
  for (let i = 0; i < expectedSundials.length; i++) {
    const [id, auraRadiusM, auraText] = expectedSundials[i];
    const dl = freshSundials.all[i];
    assert.equal(dl.id, id);
    assert.equal(dl.auraRadiusM, auraRadiusM);
    assert.equal(dl.auraText, auraText);
    assert.ok(dl.name.length > 0, `sundial ${id} has non-empty name`);
    assert.ok(dl.terraceLabel.length > 0, `sundial ${id} has non-empty terraceLabel`);
    assert.ok(dl.auraSummary.length > 0, `sundial ${id} has non-empty auraSummary`);
    assert.ok(dl.accent.length > 0, `sundial ${id} has accent`);
    assert.equal(dl.aligned, false);
    assert.equal(dl.selected, false);
    assert.equal(dl.statusLabel, veiledStatusWord);
    assert.equal(dl.actionLabel, tx('ui.books:md_dl_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshSundials, 'celestialSundialsModel(fresh)');

  const freshSeals = radiantSealsModel({});
  assert.equal(freshSeals.elementFilter, 'all');
  assert.equal(freshSeals.all.length, 4);
  assert.equal(freshSeals.entries.length, 4);
  assert.equal(freshSeals.masteredCount, 0);
  assert.equal(freshSeals.totalCount, 4);
  assert.equal(freshSeals.tallyText, tx('ui.books:md_sl_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshSeals.selectedSealId, null);

  const expectedSeals: readonly [
    RadiantSealId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_sanctum_array', 'solar', 7, '7m'],
    ['glacial_rune_lattice', 'frost', 6.5, '6.5m'],
    ['tempest_circuit_seal', 'storm', 7.5, '7.5m'],
    ['nightlord_eclipse_array', 'void', 8, '8m'],
  ];
  for (let i = 0; i < expectedSeals.length; i++) {
    const [id, element, radiusM, radiusText] = expectedSeals[i];
    const sl = freshSeals.all[i];
    assert.equal(sl.id, id);
    assert.equal(sl.element, element);
    assert.equal(sl.radiusM, radiusM);
    assert.equal(sl.radiusText, radiusText);
    assert.ok(sl.name.length > 0, `seal ${id} has non-empty name`);
    assert.ok(sl.sealTag.length > 0, `seal ${id} has non-empty sealTag`);
    assert.ok(sl.ringSummary.length > 0, `seal ${id} has non-empty ringSummary`);
    assert.ok(sl.effectSummary.length > 0, `seal ${id} has non-empty effectSummary`);
    assert.ok(sl.accent.length > 0, `seal ${id} has accent`);
    assert.equal(sl.mastered, false);
    assert.equal(sl.selected, false);
  }
  assertAllDisplayStringsSafe(freshSeals, 'radiantSealsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const sundialAliases: readonly [string | null | undefined, CelestialSundialId | null][] = [
    ['solar_gnomon_dial', 'solar_gnomon_dial'],
    ['gnomon_dial', 'solar_gnomon_dial'],
    ['solar', 'solar_gnomon_dial'],
    ['ignis', 'solar_gnomon_dial'],
    ['luminarch', 'solar_gnomon_dial'],
    ['  SOLAR-GNOMON-DIAL  ', 'solar_gnomon_dial'],
    ['glacial_solstice_dial', 'glacial_solstice_dial'],
    ['solstice_dial', 'glacial_solstice_dial'],
    ['glacial', 'glacial_solstice_dial'],
    ['frost', 'glacial_solstice_dial'],
    ['glacies', 'glacial_solstice_dial'],
    ['  Glacial Solstice Dial ', 'glacial_solstice_dial'],
    ['tempest_equinox_dial', 'tempest_equinox_dial'],
    ['equinox_dial', 'tempest_equinox_dial'],
    ['tempest', 'tempest_equinox_dial'],
    ['storm', 'tempest_equinox_dial'],
    ['vajra', 'tempest_equinox_dial'],
    ['  TEMPEST-EQUINOX-DIAL  ', 'tempest_equinox_dial'],
    ['nightlord_umbral_dial', 'nightlord_umbral_dial'],
    ['umbral_dial', 'nightlord_umbral_dial'],
    ['nightlord', 'nightlord_umbral_dial'],
    ['void', 'nightlord_umbral_dial'],
    ['kalanasa', 'nightlord_umbral_dial'],
    ['  Nightlord Umbral Dial ', 'nightlord_umbral_dial'],
    ['', null],
    ['   ', null],
    ['unknown_sundial', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of sundialAliases) {
    assert.equal(
      normalizeCelestialSundialId(raw),
      expected,
      `normalizeCelestialSundialId(${JSON.stringify(raw)})`,
    );
  }

  const sundialFilterAliases: readonly [string | null | undefined, SundialFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['aligned', 'aligned'],
    ['align', 'aligned'],
    ['  ALIGNED  ', 'aligned'],
    ['  ALIGN  ', 'aligned'],
    ['veiled', 'veiled'],
    ['veil', 'veiled'],
    ['dormant', 'veiled'],
    ['  VEILED  ', 'veiled'],
    ['  VEIL  ', 'veiled'],
    ['  DORMANT  ', 'veiled'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of sundialFilterAliases) {
    assert.equal(
      normalizeSundialFilter(raw),
      expected,
      `normalizeSundialFilter(${JSON.stringify(raw)})`,
    );
  }

  const sealAliases: readonly [string | null | undefined, RadiantSealId | null][] = [
    ['solar_sanctum_array', 'solar_sanctum_array'],
    ['sanctum_array', 'solar_sanctum_array'],
    ['solar', 'solar_sanctum_array'],
    ['ignis', 'solar_sanctum_array'],
    ['luminarch', 'solar_sanctum_array'],
    ['  SOLAR-SANCTUM-ARRAY  ', 'solar_sanctum_array'],
    ['glacial_rune_lattice', 'glacial_rune_lattice'],
    ['rune_lattice', 'glacial_rune_lattice'],
    ['glacial', 'glacial_rune_lattice'],
    ['frost', 'glacial_rune_lattice'],
    ['glacies', 'glacial_rune_lattice'],
    ['  Rune Lattice ', 'glacial_rune_lattice'],
    ['tempest_circuit_seal', 'tempest_circuit_seal'],
    ['circuit_seal', 'tempest_circuit_seal'],
    ['tempest', 'tempest_circuit_seal'],
    ['storm', 'tempest_circuit_seal'],
    ['vajra', 'tempest_circuit_seal'],
    ['  CIRCUIT-SEAL  ', 'tempest_circuit_seal'],
    ['nightlord_eclipse_array', 'nightlord_eclipse_array'],
    ['eclipse_array', 'nightlord_eclipse_array'],
    ['nightlord', 'nightlord_eclipse_array'],
    ['void', 'nightlord_eclipse_array'],
    ['kalanasa', 'nightlord_eclipse_array'],
    ['  Eclipse Array ', 'nightlord_eclipse_array'],
    ['', null],
    ['   ', null],
    ['unknown_seal', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of sealAliases) {
    assert.equal(
      normalizeRadiantSealId(raw),
      expected,
      `normalizeRadiantSealId(${JSON.stringify(raw)})`,
    );
  }

  const sealFilterAliases: readonly [string | null | undefined, SealElementFilter | null][] = [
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
  for (const [raw, expected] of sealFilterAliases) {
    assert.equal(
      normalizeSealElementFilter(raw),
      expected,
      `normalizeSealElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Aligned/veiled filtering (all, aligned, veiled), dim, empty states,
  //     progression via flags & alignedIds, selection preservation & fallback
  const emptyAligned = celestialSundialsModel({
    flags: new Set(),
    dim: 0,
    filter: 'aligned',
  });
  assert.equal(emptyAligned.filter, 'aligned');
  assert.equal(emptyAligned.all.length, 4);
  assert.equal(
    emptyAligned.entries.length,
    0,
    'aligned filter returns 0 entries at 0/4 aligned',
  );
  assert.equal(emptyAligned.alignedCount, 0);

  const allVeiled = celestialSundialsModel({ flags: new Set(), dim: 0, filter: 'veiled' });
  assert.equal(allVeiled.entries.length, 4, 'veiled filter returns all 4 at 0/4 aligned');

  // Partial 2/4 via boss/domain flags + dim
  const midAligned = celestialSundialsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'aligned',
    selectedSundialId: 'tempest_equinox_dial',
  });
  assert.equal(midAligned.alignedCount, 2);
  assert.equal(midAligned.shortTally, '2/4');
  assert.deepEqual(
    midAligned.entries.map((dl) => dl.id),
    ['solar_gnomon_dial', 'tempest_equinox_dial'],
  );
  assert.equal(midAligned.selectedSundialId, 'tempest_equinox_dial');
  assert.equal(midAligned.entries[1].selected, true);
  assert.equal(midAligned.entries[1].actionLabel, tx('ui.books:md_dl_sel') || 'Focused');
  assert.equal(midAligned.entries[1].statusLabel, alignedStatusWord);

  // Selection preservation in model when selected sundial is outside visible filter
  const midVeiledWithOutOfFilterSel = celestialSundialsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'veiled',
    selectedSundialId: 'tempest_equinox_dial',
  });
  assert.deepEqual(
    midVeiledWithOutOfFilterSel.entries.map((dl) => dl.id),
    ['glacial_solstice_dial', 'nightlord_umbral_dial'],
  );
  assert.equal(
    midVeiledWithOutOfFilterSel.selectedSundialId,
    'tempest_equinox_dial',
    'selectedSundialId preserved across filter change',
  );
  assert.equal(
    midVeiledWithOutOfFilterSel.all.find((d) => d.id === 'tempest_equinox_dial')?.selected,
    true,
  );

  // Explicit alignedIds alias resolution
  const aliasAligned = celestialSundialsModel({
    alignedIds: ['gnomon_dial', 'umbral_dial'],
    dim: 1,
  });
  assert.equal(aliasAligned.alignedCount, 2);
  assert.deepEqual(
    aliasAligned.all.map((dl) => dl.aligned),
    [true, false, false, true],
  );

  // Full 4/4 via sundial:all / meridian:all -> veiled filter empty
  const fullSundials = celestialSundialsModel({
    flags: new Set(['sundial:all', 'meridian:all']),
    dim: 3,
    selectedSundialId: 'nightlord_umbral_dial',
  });
  assert.equal(fullSundials.alignedCount, 4);
  assert.equal(fullSundials.shortTally, '4/4');
  assert.equal(fullSundials.tallyText, tx('ui.books:md_dl_tally', { n: 4 }) || '4/4 aligned');
  assert.ok(fullSundials.all.every((dl) => dl.aligned));
  assert.equal(fullSundials.all[3].selected, true);
  assertAllDisplayStringsSafe(fullSundials, 'celestialSundialsModel(full)');

  const fullVeiledEmpty = celestialSundialsModel({
    flags: new Set(['sundial:all', 'meridian:all']),
    dim: 3,
    filter: 'veiled',
  });
  assert.equal(
    fullVeiledEmpty.entries.length,
    0,
    'veiled filter returns 0 entries at 4/4 aligned',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<SealElementFilter, readonly RadiantSealId[]>> = {
    all: RADIANT_SEAL_IDS,
    solar: ['solar_sanctum_array'],
    frost: ['glacial_rune_lattice'],
    storm: ['tempest_circuit_seal'],
    void: ['nightlord_eclipse_array'],
  };
  for (const el of SEAL_ELEMENT_FILTERS) {
    const sl = radiantSealsModel({
      flags: new Set(['seal:all', 'meridian:all']),
      elementFilter: el,
    });
    assert.equal(sl.elementFilter, el);
    assert.equal(sl.all.length, 4);
    assert.equal(sl.masteredCount, 4);
    assert.deepEqual(
      sl.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching seal-array art(s)`,
    );
    assertAllDisplayStringsSafe(sl, `radiantSealsModel(filter:${el})`);
  }

  // Partial seal-array mastery via boss/domain flags and masteredIds aliases
  const midSeals = radiantSealsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedSealId: 'glacial_rune_lattice',
  });
  assert.equal(midSeals.masteredCount, 2);
  assert.equal(midSeals.tallyText, tx('ui.books:md_sl_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midSeals.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midSeals.all[1].selected, true);

  const aliasSeals = radiantSealsModel({
    masteredIds: ['circuit_seal', 'kalanasa'],
  });
  assert.equal(aliasSeals.masteredCount, 2);
  assert.deepEqual(
    aliasSeals.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const dfLog: SundialFilter[] = [];
  const dlLog: CelestialSundialId[] = [];
  const efLog: SealElementFilter[] = [];
  const slLog: RadiantSealId[] = [];
  const revBeforeCustom = getSundialsSealsRev();

  const customSundials = celestialSundialsModel({
    filter: 'aligned',
    selectedSundialId: 'tempest_equinox_dial',
    onFilter: (f) => dfLog.push(f),
    onSelectSundial: (id) => dlLog.push(id),
  });
  customSundials.onFilter('veiled');
  customSundials.onSelectSundial('nightlord_umbral_dial');

  const customSeals = radiantSealsModel({
    elementFilter: 'storm',
    selectedSealId: 'tempest_circuit_seal',
    onElementFilter: (el) => efLog.push(el),
    onSelectSeal: (id) => slLog.push(id),
  });
  customSeals.onElementFilter('void');
  customSeals.onSelectSeal('nightlord_eclipse_array');

  assert.deepEqual(dfLog, ['veiled']);
  assert.deepEqual(dlLog, ['nightlord_umbral_dial']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(slLog, ['nightlord_eclipse_array']);
  assert.equal(
    getSundialsSealsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setSundialFilter, selectCelestialSundial toggle on/off,
  //     setSealFilter, selectRadiantSeal toggle on/off, getSundialsSealsRev bumps,
  //     resetSundialsSealsState
  resetSundialsSealsState();
  let rev = getSundialsSealsRev();
  assert.deepEqual(getSundialsSealsState(), {
    sundialFilter: 'all',
    selectedSundialId: null,
    sealFilter: 'all',
    selectedSealId: null,
  });

  setSundialFilter('all');
  assert.equal(getSundialsSealsRev(), rev, 'setting identical sundialFilter is a no-op');
  setSundialFilter('aligned');
  assert.equal(getSundialsSealsRev(), ++rev, 'setSundialFilter bumps rev');
  assert.equal(getSundialsSealsState().sundialFilter, 'aligned');

  selectCelestialSundial('solar_gnomon_dial');
  assert.equal(getSundialsSealsRev(), ++rev, 'selectCelestialSundial selects and bumps rev');
  assert.equal(getSundialsSealsState().selectedSundialId, 'solar_gnomon_dial');

  // Toggle off when selecting the already-selected celestial sundial
  selectCelestialSundial('solar_gnomon_dial');
  assert.equal(
    getSundialsSealsRev(),
    ++rev,
    'selectCelestialSundial toggles off when re-selected',
  );
  assert.equal(getSundialsSealsState().selectedSundialId, null);

  selectCelestialSundial(null);
  assert.equal(
    getSundialsSealsRev(),
    rev,
    'selectCelestialSundial(null) when already null is idempotent',
  );

  selectCelestialSundial('tempest_equinox_dial');
  assert.equal(getSundialsSealsRev(), ++rev);
  selectCelestialSundial(null);
  assert.equal(
    getSundialsSealsRev(),
    ++rev,
    'selectCelestialSundial(null) clears active selection',
  );
  assert.equal(getSundialsSealsState().selectedSundialId, null);

  setSealFilter('all');
  assert.equal(getSundialsSealsRev(), rev, 'setting identical sealFilter is a no-op');
  setSealFilter('frost');
  assert.equal(getSundialsSealsRev(), ++rev, 'setSealFilter bumps rev');
  assert.equal(getSundialsSealsState().sealFilter, 'frost');

  selectRadiantSeal('nightlord_eclipse_array');
  assert.equal(getSundialsSealsRev(), ++rev, 'selectRadiantSeal selects and bumps rev');
  assert.equal(getSundialsSealsState().selectedSealId, 'nightlord_eclipse_array');

  // Toggle off when selecting the already-selected radiant seal-array art
  selectRadiantSeal('nightlord_eclipse_array');
  assert.equal(
    getSundialsSealsRev(),
    ++rev,
    'selectRadiantSeal toggles off when re-selected',
  );
  assert.equal(getSundialsSealsState().selectedSealId, null);

  selectRadiantSeal(null);
  assert.equal(
    getSundialsSealsRev(),
    rev,
    'selectRadiantSeal(null) when already null is idempotent',
  );

  selectRadiantSeal('solar_sanctum_array');
  assert.equal(getSundialsSealsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeSundials = celestialSundialsModel();
  assert.equal(storeSundials.filter, 'aligned');
  storeSundials.onFilter('veiled');
  assert.equal(getSundialsSealsRev(), ++rev);
  storeSundials.onSelectSundial('nightlord_umbral_dial');
  assert.equal(getSundialsSealsRev(), ++rev);
  assert.equal(getSundialsSealsState().selectedSundialId, 'nightlord_umbral_dial');

  const storeSeals = radiantSealsModel();
  assert.equal(storeSeals.elementFilter, 'frost');
  assert.equal(storeSeals.selectedSealId, 'solar_sanctum_array');
  storeSeals.onElementFilter('void');
  assert.equal(getSundialsSealsRev(), ++rev);
  storeSeals.onSelectSeal('tempest_circuit_seal');
  assert.equal(getSundialsSealsRev(), ++rev);
  assert.equal(getSundialsSealsState().selectedSealId, 'tempest_circuit_seal');

  resetSundialsSealsState();
  assert.equal(getSundialsSealsRev(), ++rev, 'resetSundialsSealsState bumps rev when dirty');
  assert.deepEqual(getSundialsSealsState(), {
    sundialFilter: 'all',
    selectedSundialId: null,
    sealFilter: 'all',
    selectedSealId: null,
  });
  resetSundialsSealsState();
  assert.equal(getSundialsSealsRev(), rev, 'second resetSundialsSealsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Meridian Interactive Harness for Tests 2 & 3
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

const MERIDIAN_WORDS: MeridianWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  halcyonTab: tx('ui.books:hl_tab') || 'GROVE',
  solariumTab: tx('ui.books:sr_tab') || 'CAIRN',
  meridianTab: tx('ui.books:md_tab') || 'DIALS',
  leftTitle: tx('ui.books:md_left_title') || 'Sundials',
  rightTitle: tx('ui.books:md_right_title') || 'Seal Arrays',
  sundialFilters: {
    all: tx('ui.books:md_df_all') || 'ALL',
    aligned: tx('ui.books:md_df_aligned') || 'ALIGNED',
    veiled: tx('ui.books:md_df_veiled') || 'VEILED',
  },
  sealFilters: {
    all: tx('ui.books:md_ef_all') || 'ALL',
    solar: tx('ui.books:md_ef_solar') || 'SOLAR',
    frost: tx('ui.books:md_ef_frost') || 'FROST',
    storm: tx('ui.books:md_ef_storm') || 'STORM',
    void: tx('ui.books:md_ef_void') || 'VOID',
  },
  emptySundial: tx('ui.books:md_dl_empty') || 'No sundials in this filter',
  emptySeal: tx('ui.books:md_sl_empty') || 'No seals in this element',
};

function createInteractiveMeridianJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  alignedIds?: readonly string[];
  masteredIds?: readonly string[];
  sundialFilter?: SundialFilterKey;
  selectedSundialId?: CelestialSundialKey | null;
  sealFilter?: SealFilterKey;
  selectedSealId?: RadiantSealKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    sundialFilter: (opts.sundialFilter ?? 'all') as SundialFilterKey,
    selectedSundialId:
      opts.selectedSundialId !== undefined
        ? opts.selectedSundialId
        : (null as CelestialSundialKey | null),
    sealFilter: (opts.sealFilter ?? 'all') as SealFilterKey,
    selectedSealId:
      opts.selectedSealId !== undefined
        ? opts.selectedSealId
        : (null as RadiantSealKey | null),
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

    const dm = celestialSundialsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      alignedIds: opts.alignedIds,
      filter: state.sundialFilter,
      selectedSundialId: state.selectedSundialId,
      onFilter: (f) => {
        state.sundialFilter = f;
      },
      onSelectSundial: (id) => {
        state.selectedSundialId =
          opts.toggleSelection && state.selectedSundialId === id ? null : id;
      },
    });

    const sm = radiantSealsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.sealFilter,
      selectedSealId: state.selectedSealId,
      onElementFilter: (el) => {
        state.sealFilter = el;
      },
      onSelectSeal: (id) => {
        state.selectedSealId =
          opts.toggleSelection && state.selectedSealId === id ? null : id;
      },
    });

    const meridian: MeridianSpreadView = {
      sundialFilter: dm.filter,
      sundials: dm.entries.map((dl) => ({
        id: dl.id,
        name: dl.name,
        terraceLabel: dl.terraceLabel,
        auraRadiusM: dl.auraRadiusM,
        auraText: dl.auraText,
        auraSummary: dl.auraSummary,
        aligned: dl.aligned,
        statusLabel: dl.statusLabel,
        selected: dl.selected,
        actionLabel: dl.actionLabel,
        accent: dl.accent,
      })),
      sundialShortTally: dm.shortTally,
      sundialTally: dm.tallyText,
      selectedSundialId: dm.selectedSundialId,
      sealFilter: sm.elementFilter,
      seals: sm.entries.map((sl) => ({
        id: sl.id,
        element: sl.element,
        name: sl.name,
        radiusM: sl.radiusM,
        radiusText: sl.radiusText,
        sealTag: sl.sealTag,
        ringSummary: sl.ringSummary,
        effectSummary: sl.effectSummary,
        mastered: sl.mastered,
        selected: sl.selected,
        accent: sl.accent,
      })),
      sealTally: sm.tallyText,
      selectedSealId: sm.selectedSealId,
      words: MERIDIAN_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onHalcyonMode: () => {
        state.standingMode = 'halcyon';
      },
      onSolariumMode: () => {
        state.standingMode = 'solarium';
      },
      onSundialFilter: (f) => dm.onFilter(f),
      onSelectSundial: (id) => dm.onSelectSundial(id),
      onSealFilter: (el) => sm.onElementFilter(el),
      onSelectSeal: (id) => sm.onSelectSeal(id),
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
              hint: 'Align the town sundial.',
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
      meridian,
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
// 2. Meridian 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('meridian 2-page spread renders fresh, endgame (4/4 aligned, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof meridianPages, 'function');
  assert.equal(typeof meridianLeftPage, 'function');
  assert.equal(typeof meridianRightPage, 'function');
  assert.equal(typeof meridianFocusId, 'function');
  assert.equal(typeof meridianRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(MERIDIAN_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(MERIDIAN_WORDS.halcyonTab, SMALL) <= 26, 'halcyonTab (GROVE) fits 30px pill');
  assert.ok(measure(MERIDIAN_WORDS.solariumTab, SMALL) <= 26, 'solariumTab (CAIRN) fits 30px pill');
  assert.ok(measure(MERIDIAN_WORDS.meridianTab, SMALL) <= 28, 'meridianTab (DIALS) fits 32px pill');
  assert.ok(measure(MERIDIAN_WORDS.sealFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(MERIDIAN_WORDS.sealFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(MERIDIAN_WORDS.sealFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(MERIDIAN_WORDS.sealFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(MERIDIAN_WORDS.sealFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Veiled: 0/4 aligned + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveMeridianJournal({
      standingMode: 'meridian',
      flags: new Set(),
      dim: 0,
      sundialFilter: 'all',
      selectedSundialId: null,
      sealFilter: 'all',
      selectedSealId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.meridian!.sundialShortTally, '0/4');
    assert.equal(freshView.meridian!.sundials.length, 4);
    assert.equal(freshView.meridian!.seals.length, 4);
    assert.equal(meridianFocusId(freshView.meridian!), 'md.dl.solar_gnomon_dial');
    assert.equal(meridianRightFocusId(freshView.meridian!), 'md.sl.solar_sanctum_array');
    auditBookSpread(freshView, ui, w, h, `meridian-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 aligned + 4/4 mastered + focused sundial & focused seal-array art
    const endgameHarness = createInteractiveMeridianJournal({
      standingMode: 'meridian',
      flags: new Set([
        'sundial:all',
        'seal:all',
        'meridian:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      sundialFilter: 'all',
      selectedSundialId: 'nightlord_umbral_dial',
      sealFilter: 'all',
      selectedSealId: 'nightlord_eclipse_array',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.meridian!.sundialShortTally, '4/4');
    assert.equal(
      endgameView.meridian!.sundialTally,
      tx('ui.books:md_dl_tally', { n: 4 }) || '4/4 aligned',
    );
    assert.equal(
      endgameView.meridian!.sealTally,
      tx('ui.books:md_sl_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.meridian!.sundials.filter((dl) => dl.aligned).length, 4);
    assert.equal(endgameView.meridian!.seals.filter((sl) => sl.mastered).length, 4);
    assert.equal(meridianFocusId(endgameView.meridian!), 'md.dl.nightlord_umbral_dial');
    assert.equal(meridianRightFocusId(endgameView.meridian!), 'md.sl.nightlord_eclipse_array');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `meridian-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted celestial sundial filter chips
    for (const dfKey of SUNDIAL_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `md.df.${dfKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts md.df.${dfKey}`);
      assert.ok(
        measure(MERIDIAN_WORDS.sundialFilters[dfKey], SMALL) <= chip.w - 4,
        `${w}x${h}: md.df.${dfKey} label "${MERIDIAN_WORDS.sundialFilters[dfKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Seal Arrays") and md.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'md.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts md.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before md.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(MERIDIAN_WORDS.rightTitle, rightHeadingNode.w),
      MERIDIAN_WORDS.rightTitle,
      `${w}x${h}: right heading "${MERIDIAN_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(MERIDIAN_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'md.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: md.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and md.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'md.tab.atlas',
      'md.tab.halcyon',
      'md.tab.solarium',
      'md.tab.meridian',
      'md.df.all',
      'md.df.aligned',
      'md.df.veiled',
      'md.left.tally',
      'md.right.tally',
      'md.ef.all',
      'md.ef.solar',
      'md.ef.frost',
      'md.ef.storm',
      'md.ef.void',
      'md.dl.solar_gnomon_dial',
      'md.dl.glacial_solstice_dial',
      'md.dl.tempest_equinox_dial',
      'md.dl.nightlord_umbral_dial',
      'md.sl.solar_sanctum_array',
      'md.sl.glacial_rune_lattice',
      'md.sl.tempest_circuit_seal',
      'md.sl.nightlord_eclipse_array',
    ];
    for (const mdId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === mdId),
        `${w}x${h}: endgame Meridian mounts ${mdId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'md.tab.meridian' && t.text === 'DIALS'),
      `${w}x${h}: md.tab.meridian renders "DIALS" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Celestial Sundials + 4 Radiant Seal-Array Arts) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...CELESTIAL_SUNDIAL_KEYS.map((id) => `md.dl.${id}`),
      ...RADIANT_SEAL_KEYS.map((id) => `md.sl.${id}`),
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

    // 2c. Filtered single-item state: 1 aligned sundial + solar seal filter
    const singleItemHarness = createInteractiveMeridianJournal({
      standingMode: 'meridian',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      sundialFilter: 'aligned',
      selectedSundialId: 'solar_gnomon_dial',
      sealFilter: 'solar',
      selectedSealId: 'solar_sanctum_array',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.meridian!.sundials.map((d) => d.id),
      ['solar_gnomon_dial'],
    );
    assert.deepEqual(
      singleItemView.meridian!.seals.map((s) => s.id),
      ['solar_sanctum_array'],
    );
    auditBookSpread(singleItemView, ui, w, h, `meridian-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: aligned when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveMeridianJournal({
      standingMode: 'meridian',
      flags: new Set(),
      dim: 0,
      sundialFilter: 'aligned',
      selectedSundialId: 'solar_gnomon_dial',
      sealFilter: 'frost',
      selectedSealId: 'glacial_rune_lattice',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.meridian!.sundialShortTally, '0/4');
    assert.equal(starterEmptyView.meridian!.sundials.length, 0);
    assert.deepEqual(
      starterEmptyView.meridian!.seals.map((sl) => sl.id),
      ['glacial_rune_lattice'],
    );
    assert.equal(meridianFocusId(starterEmptyView.meridian!), 'md.df.aligned');
    assert.equal(meridianRightFocusId(starterEmptyView.meridian!), 'md.sl.glacial_rune_lattice');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `meridian-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'md.dl.empty'),
      `${w}x${h}: aligned filter at 0/4 mounts md.dl.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'md.sl.glacial_rune_lattice'),
      `${w}x${h}: frost filter mounts md.sl.glacial_rune_lattice`,
    );

    // 2e. Endgame Empty Filter: veiled when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveMeridianJournal({
      standingMode: 'meridian',
      flags: new Set(['sundial:all', 'seal:all', 'meridian:all']),
      dim: 3,
      sundialFilter: 'veiled',
      selectedSundialId: null,
      sealFilter: 'void',
      selectedSealId: 'nightlord_eclipse_array',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.meridian!.sundials.length, 0);
    assert.deepEqual(
      endgameEmptyView.meridian!.seals.map((sl) => sl.id),
      ['nightlord_eclipse_array'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `meridian-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'md.dl.empty'),
      `${w}x${h}: veiled filter at 4/4 mounts md.dl.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'md.sl.nightlord_eclipse_array'),
      `${w}x${h}: void filter mounts md.sl.nightlord_eclipse_array`,
    );

    // 2f. Explicit empty right-page seal state mounts md.sl.empty and falls back focus to md.ef.storm
    const emptySealBase = freshHarness.buildView();
    const emptySealSpread: MeridianSpreadView = {
      ...emptySealBase.meridian!,
      sealFilter: 'storm',
      seals: [],
      selectedSealId: null,
    };
    assert.equal(meridianRightFocusId(emptySealSpread), 'md.ef.storm');
    const emptySealAudit = auditBookSpread(
      { ...emptySealBase, meridian: emptySealSpread },
      ui,
      w,
      h,
      `meridian-empty-seal/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptySealAudit.nodes.some((n) => n.id === 'md.sl.empty'),
      `${w}x${h}: empty seal list mounts md.sl.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Meridian 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Meridian (DIALS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveMeridianJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      sundialFilter: 'all',
      selectedSundialId: null,
      sealFilter: 'all',
      selectedSealId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.meridian (DIALS) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-meridian/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.meridian',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.meridian' && t.text === 'DIALS'),
      `${w}x${h}: jr.atlas.meridian renders "DIALS" with zero truncation`,
    );

    // Activate jr.atlas.meridian -> switches to standingMode: 'meridian'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.meridian')!.node);
    assert.equal(
      harness.state.standingMode,
      'meridian',
      `${w}x${h}: activating jr.atlas.meridian enters meridian mode`,
    );

    // 3b. Click every sundial filter chip (md.df.aligned / veiled / all)
    for (const dfKey of ['aligned', 'veiled', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `md-pre-df-${dfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `md.df.${dfKey}`);
      assert.ok(chip, `${w}x${h}: sundial filter chip md.df.${dfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.sundialFilter, dfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.meridian!.sundialFilter, dfKey);
      if (dfKey === 'aligned') assert.equal(nextView.meridian!.sundials.length, 2);
      if (dfKey === 'veiled') assert.equal(nextView.meridian!.sundials.length, 2);
      if (dfKey === 'all') assert.equal(nextView.meridian!.sundials.length, 4);
      auditBookSpread(nextView, ui, w, h, `md-df-${dfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental seal filter chip (md.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `md-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `md.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: seal filter chip md.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.sealFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.meridian!.sealFilter, efKey);
      assert.equal(nextView.meridian!.seals.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `md-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every celestial sundial card (select & toggle off)
    for (const dlId of CELESTIAL_SUNDIAL_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `md-pre-dl-${dlId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `md.dl.${dlId}`);
      assert.ok(card, `${w}x${h}: sundial card md.dl.${dlId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedSundialId, dlId);
      auditBookSpread(harness.buildView(), ui, w, h, `md-dl-${dlId}/${w}x${h}`, violations);
    }
    const curDlCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `md-dl-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `md.dl.${harness.state.selectedSundialId}`)!;
    activateNode(curDlCard.node);
    assert.equal(
      harness.state.selectedSundialId,
      null,
      `${w}x${h}: re-clicking celestial sundial toggles focus off`,
    );

    // 3e. Click every radiant seal-array combat art card (select & toggle off)
    for (const slId of RADIANT_SEAL_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `md-pre-sl-${slId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `md.sl.${slId}`);
      assert.ok(card, `${w}x${h}: seal card md.sl.${slId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedSealId, slId);
      auditBookSpread(harness.buildView(), ui, w, h, `md-sl-${slId}/${w}x${h}`, violations);
    }
    const curSlCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `md-sl-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `md.sl.${harness.state.selectedSealId}`)!;
    activateNode(curSlCard.node);
    assert.equal(
      harness.state.selectedSealId,
      null,
      `${w}x${h}: re-clicking radiant seal-array art toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select sundials 0..3 and focus md.dl.*
    harness.state.selectedSundialId = null;
    for (let i = 0; i < CELESTIAL_SUNDIAL_KEYS.length; i++) {
      const expectedDl = CELESTIAL_SUNDIAL_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `md-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedSundialId, expectedDl);
      assert.equal(ui.focused(), `md.dl.${expectedDl}`);
    }

    // Left-page focus (md.dl.* / md.df.*): ArrowRight / ArrowLeft cycle sundial filter chips
    ui.focusOn('md.df.all');
    harness.state.sundialFilter = 'all';
    const kDfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `md-k-dfr1/${w}x${h}`, violations);
    kDfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.sundialFilter, 'aligned');
    assert.equal(ui.focused(), 'md.df.aligned');

    const kDfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `md-k-dfr2/${w}x${h}`, violations);
    kDfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.sundialFilter, 'veiled');
    assert.equal(ui.focused(), 'md.df.veiled');

    const kDfLeft = auditBookSpread(harness.buildView(), ui, w, h, `md-k-dfl1/${w}x${h}`, violations);
    kDfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.sundialFilter, 'aligned');
    assert.equal(ui.focused(), 'md.df.aligned');

    // Enter on focused md.df.all restores 'all'
    ui.focusOn('md.df.all');
    const kEnterDf = auditBookSpread(harness.buildView(), ui, w, h, `md-k-enter-df/${w}x${h}`, violations);
    kEnterDf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.sundialFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through sundials & Enter selects focused sundial
    harness.state.selectedSundialId = 'solar_gnomon_dial';
    ui.focusOn('md.dl.solar_gnomon_dial');
    const kDlDn = auditBookSpread(harness.buildView(), ui, w, h, `md-k-dldn/${w}x${h}`, violations);
    kDlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedSundialId, 'glacial_solstice_dial');
    assert.equal(ui.focused(), 'md.dl.glacial_solstice_dial');

    const kDlUp = auditBookSpread(harness.buildView(), ui, w, h, `md-k-dlup/${w}x${h}`, violations);
    kDlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedSundialId, 'solar_gnomon_dial');
    assert.equal(ui.focused(), 'md.dl.solar_gnomon_dial');

    // Enter on focused md.dl.tempest_equinox_dial selects it
    ui.focusOn('md.dl.tempest_equinox_dial');
    const kEnterDl = auditBookSpread(harness.buildView(), ui, w, h, `md-k-enter-dl/${w}x${h}`, violations);
    kEnterDl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSundialId, 'tempest_equinox_dial');

    // Right-page focus (md.ef.* / md.sl.*): ArrowRight / ArrowLeft cycle elemental seal filters
    ui.focusOn('md.ef.all');
    harness.state.sealFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `md-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.sealFilter, 'solar');
    assert.equal(ui.focused(), 'md.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `md-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.sealFilter, 'frost');
    assert.equal(ui.focused(), 'md.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `md-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.sealFilter, 'solar');

    // Enter on focused md.ef.all restores 'all'
    ui.focusOn('md.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `md-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.sealFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through seals & Enter selects/toggles focused seal
    harness.state.selectedSealId = 'solar_sanctum_array';
    ui.focusOn('md.sl.solar_sanctum_array');
    const kSlDn = auditBookSpread(harness.buildView(), ui, w, h, `md-k-sldn/${w}x${h}`, violations);
    kSlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedSealId, 'glacial_rune_lattice');
    assert.equal(ui.focused(), 'md.sl.glacial_rune_lattice');

    const kSlUp = auditBookSpread(harness.buildView(), ui, w, h, `md-k-slup/${w}x${h}`, violations);
    kSlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedSealId, 'solar_sanctum_array');

    ui.focusOn('md.sl.nightlord_eclipse_array');
    const kEnterSl = auditBookSpread(harness.buildView(), ui, w, h, `md-k-enter-sl/${w}x${h}`, violations);
    kEnterSl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSealId, 'nightlord_eclipse_array');

    // Enter again on already-selected seal toggles selection off
    const kEnterSlOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `md-k-enter-sl-off/${w}x${h}`,
      violations,
    );
    kEnterSlOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSealId, null);

    // Tab traversal across focusable nodes on the Meridian spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `md-k-tab-nav/${w}x${h}`, violations);
    const focusableMdIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('md.'))
      .map((n) => n.id);
    assert.ok(
      focusableMdIds.length >= 16,
      `${w}x${h}: Meridian exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableMdIds.length})`,
    );
    ui.focusOn(focusableMdIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: halcyon, solarium, meridian, atlas -> round-trip to meridian
    ui.focusOn('md.tab.halcyon');
    const kTabHalcyon = auditBookSpread(harness.buildView(), ui, w, h, `md-k-tab-hl/${w}x${h}`, violations);
    kTabHalcyon.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'halcyon');

    harness.state.standingMode = 'meridian';
    ui.focusOn('md.tab.solarium');
    const kTabSolarium = auditBookSpread(harness.buildView(), ui, w, h, `md-k-tab-sr/${w}x${h}`, violations);
    kTabSolarium.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'solarium');

    harness.state.standingMode = 'meridian';
    ui.focusOn('md.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `md-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'meridian';
    const mdRound = auditBookSpread(harness.buildView(), ui, w, h, `md-round/${w}x${h}`, violations);
    activateNode(mdRound.nodes.find((n) => n.id === 'md.tab.meridian')!.node);
    assert.equal(harness.state.standingMode, 'meridian');
    activateNode(mdRound.nodes.find((n) => n.id === 'md.tab.halcyon')!.node);
    assert.equal(harness.state.standingMode, 'halcyon');
    activateNode(mdRound.nodes.find((n) => n.id === 'md.tab.solarium')!.node);
    assert.equal(harness.state.standingMode, 'solarium');
    activateNode(mdRound.nodes.find((n) => n.id === 'md.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.meridian')!.node);
    assert.equal(
      harness.state.standingMode,
      'meridian',
      `${w}x${h}: jr.atlas.meridian round-trips back to meridian`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Meridian navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:md_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:md_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogMdKeys = textIds().filter((id) => id.startsWith('ui.books:md_'));
  assert.equal(
    catalogMdKeys.length,
    50,
    `catalog must include all 50 ui.books:md_* keys (found ${catalogMdKeys.length})`,
  );

  const alignedStatusKey = [
    'ui.books:md_dl_align',
    'ui.books:md_dl_aligned',
    'ui.books:md_dl_lit',
    'ui.books:md_dl_true',
  ].find((k) => hasText(k));
  const veiledStatusKey = [
    'ui.books:md_dl_veil',
    'ui.books:md_dl_veiled',
    'ui.books:md_dl_dorm',
    'ui.books:md_dl_dormant',
  ].find((k) => hasText(k));
  const terraceKeyPrefix = [
    'ui.books:md_dl_t.',
    'ui.books:md_dl_r.',
    'ui.books:md_dl_l.',
    'ui.books:md_dl_s.',
    'ui.books:md_dl_p.',
  ].find((prefix) => hasText(`${prefix}solar_gnomon_dial`));
  const ringKeyPrefix = [
    'ui.books:md_sl_r.',
    'ui.books:md_sl_i.',
    'ui.books:md_sl_s.',
    'ui.books:md_sl_a.',
    'ui.books:md_sl_w.',
  ].find((prefix) => hasText(`${prefix}solar_sanctum_array`));

  assert.ok(
    alignedStatusKey,
    'catalog includes aligned sundial status key (md_dl_align / md_dl_aligned / md_dl_lit / md_dl_true)',
  );
  assert.ok(
    veiledStatusKey,
    'catalog includes veiled sundial status key (md_dl_veil / md_dl_veiled / md_dl_dorm / md_dl_dormant)',
  );
  assert.ok(
    terraceKeyPrefix,
    'catalog includes sundial terrace label keys (md_dl_t.* / md_dl_r.* / md_dl_l.* / md_dl_s.* / md_dl_p.*)',
  );
  assert.ok(
    ringKeyPrefix,
    'catalog includes seal-array ring summary keys (md_sl_r.* / md_sl_i.* / md_sl_s.* / md_sl_a.* / md_sl_w.*)',
  );

  const expectedMdKeys = [
    'ui.books:md_tab',
    'ui.books:md_left_title',
    'ui.books:md_right_title',
    'ui.books:md_df_all',
    'ui.books:md_df_aligned',
    'ui.books:md_df_veiled',
    'ui.books:md_dl_short',
    'ui.books:md_dl_tally',
    alignedStatusKey,
    veiledStatusKey,
    'ui.books:md_dl_sel',
    'ui.books:md_dl_pick',
    'ui.books:md_dl_rad',
    'ui.books:md_dl_empty',
    'ui.books:md_dl_n.solar_gnomon_dial',
    'ui.books:md_dl_n.glacial_solstice_dial',
    'ui.books:md_dl_n.tempest_equinox_dial',
    'ui.books:md_dl_n.nightlord_umbral_dial',
    `${terraceKeyPrefix}solar_gnomon_dial`,
    `${terraceKeyPrefix}glacial_solstice_dial`,
    `${terraceKeyPrefix}tempest_equinox_dial`,
    `${terraceKeyPrefix}nightlord_umbral_dial`,
    'ui.books:md_dl_a.solar_gnomon_dial',
    'ui.books:md_dl_a.glacial_solstice_dial',
    'ui.books:md_dl_a.tempest_equinox_dial',
    'ui.books:md_dl_a.nightlord_umbral_dial',
    'ui.books:md_ef_all',
    'ui.books:md_ef_solar',
    'ui.books:md_ef_frost',
    'ui.books:md_ef_storm',
    'ui.books:md_ef_void',
    'ui.books:md_sl_tally',
    'ui.books:md_sl_rad',
    'ui.books:md_sl_empty',
    'ui.books:md_sl_n.solar_sanctum_array',
    'ui.books:md_sl_n.glacial_rune_lattice',
    'ui.books:md_sl_n.tempest_circuit_seal',
    'ui.books:md_sl_n.nightlord_eclipse_array',
    'ui.books:md_sl_t.solar_sanctum_array',
    'ui.books:md_sl_t.glacial_rune_lattice',
    'ui.books:md_sl_t.tempest_circuit_seal',
    'ui.books:md_sl_t.nightlord_eclipse_array',
    `${ringKeyPrefix}solar_sanctum_array`,
    `${ringKeyPrefix}glacial_rune_lattice`,
    `${ringKeyPrefix}tempest_circuit_seal`,
    `${ringKeyPrefix}nightlord_eclipse_array`,
    'ui.books:md_sl_e.solar_sanctum_array',
    'ui.books:md_sl_e.glacial_rune_lattice',
    'ui.books:md_sl_e.tempest_circuit_seal',
    'ui.books:md_sl_e.nightlord_eclipse_array',
  ] as const;

  assert.equal(expectedMdKeys.length, 50, 'expectedMdKeys enumerates all 50 ui.books:md_* keys');

  const allAuditKeys = Array.from(new Set([...expectedMdKeys, ...catalogMdKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedMdKeys matches catalog ui.books:md_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '6.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertMeridianPixelFontSafe(resolved, key, TEXT);
    assertMeridianPixelFontSafe(resolved, key, SMALL);
  }
});
