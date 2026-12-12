// Milestone C45 QA & Visual Audit Tests:
// 1. sanctuaryOrreriesModel & sovereignHalosModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sanctuary Orreries:
//    solar_helios_orrery, glacial_frost_orrery, tempest_gale_orrery, nightlord_eclipse_orrery;
//    exact aura radii 22m, 20m, 24m, 26m; all 4 Elemental Sovereign-Halo Arts:
//    solar_corona_halo, glacial_borealis_halo, tempest_cyclone_halo, nightlord_umbral_halo;
//    exact halo radii 6m, 5.5m, 7m, 7.5m; exact elements solar, frost, storm, void).
// 2. Astrolabe 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/dormant (0/4 aligned, 0/4 mastered), full endgame (4/4 aligned, 4/4 mastered,
//    focused orrery + focused halo art), filtered single-item, starter empty filter
//    (aligned when 0/4 + frost filter), endgame empty filter (dormant when 4/4 + void filter),
//    empty halo list (as.hl.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Crown Halos") and as.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    as.* nodes (as.tab.*, as.of.*, as.or.*, as.ef.*, as.hl.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.astrolabe
//    (HALO) with zero overlap/truncation, switches to 'astrolabe', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across orrery filters, orreries,
//    elemental halo filters, sovereign-halo arts (select/toggle), and tab jumps
//    (atlas / solarium / meridian / astrolabe) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:as_* catalog coverage:
//    every as_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  type AstrolabeSpreadView,
  type AstrolabeWords,
  HALO_FILTER_KEYS,
  ORRERY_FILTER_KEYS,
  SANCTUARY_ORRERY_KEYS,
  SOVEREIGN_HALO_KEYS,
  astrolabeFocusId,
  astrolabeLeftPage,
  astrolabePages,
  astrolabeRightFocusId,
  astrolabeRightPage,
} from '../../src/ui/kit/screens/books/astrolabe';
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
  HALO_ELEMENT_FILTERS,
  ORRERY_FILTERS,
  SANCTUARY_ORRERY_IDS,
  SOVEREIGN_HALO_IDS,
  getOrreriesHalosRev,
  getOrreriesHalosState,
  normalizeHaloElementFilter,
  normalizeOrreryFilter,
  normalizeSanctuaryOrreryId,
  normalizeSovereignHaloId,
  resetOrreriesHalosState,
  sanctuaryOrreriesModel,
  selectSanctuaryOrrery,
  selectSovereignHalo,
  setHaloFilter,
  setOrreryFilter,
  sovereignHalosModel,
} from '../../src/ui/models/orreriesHalosGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type SanctuaryOrreryId = (typeof SANCTUARY_ORRERY_IDS)[number];
type OrreryFilter = (typeof ORRERY_FILTERS)[number];
type SovereignHaloId = (typeof SOVEREIGN_HALO_IDS)[number];
type HaloElementFilter = (typeof HALO_ELEMENT_FILTERS)[number];
type SanctuaryOrreryKey = (typeof SANCTUARY_ORRERY_KEYS)[number];
type OrreryFilterKey = (typeof ORRERY_FILTER_KEYS)[number];
type SovereignHaloKey = (typeof SOVEREIGN_HALO_KEYS)[number];
type HaloFilterKey = (typeof HALO_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Sanctuary Orreries & Elemental Sovereign-Halo Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (astrolabe.ts folds macrons via NFD).
 */
function assertAstrolabePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedOrreryId',
  'elementFilter',
  'selectedHaloId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertAstrolabePixelFontSafe(value, path, TEXT);
      assertAstrolabePixelFontSafe(value, path, SMALL);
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
  'jr.atlas.astrolabe',
  'jr.atlas.g.',
  'as.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('as.'))) {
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
// 1. Pure sanctuaryOrreriesModel, sovereignHalosModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('sanctuaryOrreriesModel & sovereignHalosModel cover fresh/dormant state, exact aura & halo radii, alias normalization, aligned/dormant & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetOrreriesHalosState();

  assert.deepEqual([...SANCTUARY_ORRERY_IDS], [
    'solar_helios_orrery',
    'glacial_frost_orrery',
    'tempest_gale_orrery',
    'nightlord_eclipse_orrery',
  ]);
  assert.deepEqual([...SANCTUARY_ORRERY_KEYS], [...SANCTUARY_ORRERY_IDS]);
  assert.deepEqual([...ORRERY_FILTERS], ['all', 'aligned', 'dormant']);
  assert.deepEqual([...ORRERY_FILTER_KEYS], [...ORRERY_FILTERS]);

  assert.deepEqual([...SOVEREIGN_HALO_IDS], [
    'solar_corona_halo',
    'glacial_borealis_halo',
    'tempest_cyclone_halo',
    'nightlord_umbral_halo',
  ]);
  assert.deepEqual([...SOVEREIGN_HALO_KEYS], [...SOVEREIGN_HALO_IDS]);
  assert.deepEqual([...HALO_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...HALO_FILTER_KEYS], [...HALO_ELEMENT_FILTERS]);

  const alignedStatusWord = firstCatalogText(
    ['ui.books:as_or_align', 'ui.books:as_or_aligned', 'ui.books:as_or_lit', 'ui.books:as_or_true'],
    'Aligned',
  );
  const dormantStatusWord = firstCatalogText(
    [
      'ui.books:as_or_dorm',
      'ui.books:as_or_dormant',
      'ui.books:as_or_unlit',
      'ui.books:as_or_veil',
      'ui.books:as_or_quiet',
    ],
    'Dormant',
  );

  // 1a. Fresh / dormant state {} -> 0/4 aligned orreries & 0/4 mastered sovereign-halo arts + exact stats
  const freshOrreries = sanctuaryOrreriesModel({ dim: 0 });
  assert.equal(freshOrreries.filter, 'all');
  assert.equal(freshOrreries.all.length, 4);
  assert.equal(freshOrreries.entries.length, 4);
  assert.equal(freshOrreries.alignedCount, 0);
  assert.equal(freshOrreries.totalCount, 4);
  assert.equal(freshOrreries.shortTally, tx('ui.books:as_or_short', { n: 0 }) || '0/4');
  assert.equal(freshOrreries.tallyText, tx('ui.books:as_or_tally', { n: 0 }) || '0/4 aligned');
  assert.equal(freshOrreries.selectedOrreryId, null);

  const expectedOrreries: readonly [SanctuaryOrreryId, number, string][] = [
    ['solar_helios_orrery', 22, '22m'],
    ['glacial_frost_orrery', 20, '20m'],
    ['tempest_gale_orrery', 24, '24m'],
    ['nightlord_eclipse_orrery', 26, '26m'],
  ];
  for (let i = 0; i < expectedOrreries.length; i++) {
    const [id, auraRadiusM, auraText] = expectedOrreries[i];
    const or = freshOrreries.all[i];
    assert.equal(or.id, id);
    assert.equal(or.auraRadiusM, auraRadiusM);
    assert.equal(or.auraText, auraText);
    assert.ok(or.name.length > 0, `orrery ${id} has non-empty name`);
    assert.ok(or.siteLabel.length > 0, `orrery ${id} has non-empty siteLabel`);
    assert.ok(or.auraSummary.length > 0, `orrery ${id} has non-empty auraSummary`);
    assert.ok(or.accent.length > 0, `orrery ${id} has accent`);
    assert.equal(or.aligned, false);
    assert.equal(or.selected, false);
    assert.equal(or.statusLabel, dormantStatusWord);
    assert.equal(or.actionLabel, tx('ui.books:as_or_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshOrreries, 'sanctuaryOrreriesModel(fresh)');

  const freshHalos = sovereignHalosModel({});
  assert.equal(freshHalos.elementFilter, 'all');
  assert.equal(freshHalos.all.length, 4);
  assert.equal(freshHalos.entries.length, 4);
  assert.equal(freshHalos.masteredCount, 0);
  assert.equal(freshHalos.totalCount, 4);
  assert.equal(freshHalos.tallyText, tx('ui.books:as_hl_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshHalos.selectedHaloId, null);

  const expectedHalos: readonly [
    SovereignHaloId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_corona_halo', 'solar', 6, '6m'],
    ['glacial_borealis_halo', 'frost', 5.5, '5.5m'],
    ['tempest_cyclone_halo', 'storm', 7, '7m'],
    ['nightlord_umbral_halo', 'void', 7.5, '7.5m'],
  ];
  for (let i = 0; i < expectedHalos.length; i++) {
    const [id, element, radiusM, radiusText] = expectedHalos[i];
    const hl = freshHalos.all[i];
    assert.equal(hl.id, id);
    assert.equal(hl.element, element);
    assert.equal(hl.radiusM, radiusM);
    assert.equal(hl.radiusText, radiusText);
    assert.ok(hl.name.length > 0, `halo ${id} has non-empty name`);
    assert.ok(hl.haloTag.length > 0, `halo ${id} has non-empty haloTag`);
    assert.ok(hl.crownSummary.length > 0, `halo ${id} has non-empty crownSummary`);
    assert.ok(hl.effectSummary.length > 0, `halo ${id} has non-empty effectSummary`);
    assert.ok(hl.accent.length > 0, `halo ${id} has accent`);
    assert.equal(hl.mastered, false);
    assert.equal(hl.selected, false);
  }
  assertAllDisplayStringsSafe(freshHalos, 'sovereignHalosModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const orreryAliases: readonly [string | null | undefined, SanctuaryOrreryId | null][] = [
    ['solar_helios_orrery', 'solar_helios_orrery'],
    ['helios_orrery', 'solar_helios_orrery'],
    ['solar', 'solar_helios_orrery'],
    ['ignis', 'solar_helios_orrery'],
    ['luminarch', 'solar_helios_orrery'],
    ['  SOLAR-HELIOS-ORRERY  ', 'solar_helios_orrery'],
    ['glacial_frost_orrery', 'glacial_frost_orrery'],
    ['frost_orrery', 'glacial_frost_orrery'],
    ['glacial', 'glacial_frost_orrery'],
    ['frost', 'glacial_frost_orrery'],
    ['glacies', 'glacial_frost_orrery'],
    ['  Glacial Frost Orrery ', 'glacial_frost_orrery'],
    ['tempest_gale_orrery', 'tempest_gale_orrery'],
    ['gale_orrery', 'tempest_gale_orrery'],
    ['tempest', 'tempest_gale_orrery'],
    ['storm', 'tempest_gale_orrery'],
    ['vajra', 'tempest_gale_orrery'],
    ['  TEMPEST-GALE-ORRERY  ', 'tempest_gale_orrery'],
    ['nightlord_eclipse_orrery', 'nightlord_eclipse_orrery'],
    ['eclipse_orrery', 'nightlord_eclipse_orrery'],
    ['nightlord', 'nightlord_eclipse_orrery'],
    ['void', 'nightlord_eclipse_orrery'],
    ['kalanasa', 'nightlord_eclipse_orrery'],
    ['  Nightlord Eclipse Orrery ', 'nightlord_eclipse_orrery'],
    ['', null],
    ['   ', null],
    ['unknown_orrery', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of orreryAliases) {
    assert.equal(
      normalizeSanctuaryOrreryId(raw),
      expected,
      `normalizeSanctuaryOrreryId(${JSON.stringify(raw)})`,
    );
  }

  const orreryFilterAliases: readonly [string | null | undefined, OrreryFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['aligned', 'aligned'],
    ['align', 'aligned'],
    ['  ALIGNED  ', 'aligned'],
    ['  ALIGN  ', 'aligned'],
    ['dormant', 'dormant'],
    ['unlit', 'dormant'],
    ['veiled', 'dormant'],
    ['  DORMANT  ', 'dormant'],
    ['  UNLIT  ', 'dormant'],
    ['  VEILED  ', 'dormant'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of orreryFilterAliases) {
    assert.equal(
      normalizeOrreryFilter(raw),
      expected,
      `normalizeOrreryFilter(${JSON.stringify(raw)})`,
    );
  }

  const haloAliases: readonly [string | null | undefined, SovereignHaloId | null][] = [
    ['solar_corona_halo', 'solar_corona_halo'],
    ['corona_halo', 'solar_corona_halo'],
    ['solar', 'solar_corona_halo'],
    ['ignis', 'solar_corona_halo'],
    ['luminarch', 'solar_corona_halo'],
    ['  SOLAR-CORONA-HALO  ', 'solar_corona_halo'],
    ['glacial_borealis_halo', 'glacial_borealis_halo'],
    ['borealis_halo', 'glacial_borealis_halo'],
    ['glacial', 'glacial_borealis_halo'],
    ['frost', 'glacial_borealis_halo'],
    ['glacies', 'glacial_borealis_halo'],
    ['  Borealis Halo ', 'glacial_borealis_halo'],
    ['tempest_cyclone_halo', 'tempest_cyclone_halo'],
    ['cyclone_halo', 'tempest_cyclone_halo'],
    ['tempest', 'tempest_cyclone_halo'],
    ['storm', 'tempest_cyclone_halo'],
    ['vajra', 'tempest_cyclone_halo'],
    ['  CYCLONE-HALO  ', 'tempest_cyclone_halo'],
    ['nightlord_umbral_halo', 'nightlord_umbral_halo'],
    ['umbral_halo', 'nightlord_umbral_halo'],
    ['nightlord', 'nightlord_umbral_halo'],
    ['void', 'nightlord_umbral_halo'],
    ['kalanasa', 'nightlord_umbral_halo'],
    ['  Umbral Halo ', 'nightlord_umbral_halo'],
    ['', null],
    ['   ', null],
    ['unknown_halo', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of haloAliases) {
    assert.equal(
      normalizeSovereignHaloId(raw),
      expected,
      `normalizeSovereignHaloId(${JSON.stringify(raw)})`,
    );
  }

  const haloFilterAliases: readonly [string | null | undefined, HaloElementFilter | null][] = [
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
  for (const [raw, expected] of haloFilterAliases) {
    assert.equal(
      normalizeHaloElementFilter(raw),
      expected,
      `normalizeHaloElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Aligned/dormant filtering (all, aligned, dormant), dim, empty states,
  //     progression via flags & alignedIds, selection preservation & fallback
  const emptyAligned = sanctuaryOrreriesModel({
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

  const allDormant = sanctuaryOrreriesModel({ flags: new Set(), dim: 0, filter: 'dormant' });
  assert.equal(allDormant.entries.length, 4, 'dormant filter returns all 4 at 0/4 aligned');

  // Partial 2/4 via boss/domain flags + dim
  const midAligned = sanctuaryOrreriesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'aligned',
    selectedOrreryId: 'tempest_gale_orrery',
  });
  assert.equal(midAligned.alignedCount, 2);
  assert.equal(midAligned.shortTally, '2/4');
  assert.deepEqual(
    midAligned.entries.map((or) => or.id),
    ['solar_helios_orrery', 'tempest_gale_orrery'],
  );
  assert.equal(midAligned.selectedOrreryId, 'tempest_gale_orrery');
  assert.equal(midAligned.entries[1].selected, true);
  assert.equal(midAligned.entries[1].actionLabel, tx('ui.books:as_or_sel') || 'Focused');
  assert.equal(midAligned.entries[1].statusLabel, alignedStatusWord);

  // Selection preservation in model when selected orrery is outside visible filter
  const midDormantWithOutOfFilterSel = sanctuaryOrreriesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'dormant',
    selectedOrreryId: 'tempest_gale_orrery',
  });
  assert.deepEqual(
    midDormantWithOutOfFilterSel.entries.map((or) => or.id),
    ['glacial_frost_orrery', 'nightlord_eclipse_orrery'],
  );
  assert.equal(
    midDormantWithOutOfFilterSel.selectedOrreryId,
    'tempest_gale_orrery',
    'selectedOrreryId preserved across filter change',
  );
  assert.equal(
    midDormantWithOutOfFilterSel.all.find((o) => o.id === 'tempest_gale_orrery')?.selected,
    true,
  );

  // Explicit alignedIds alias resolution
  const aliasAligned = sanctuaryOrreriesModel({
    alignedIds: ['helios_orrery', 'eclipse_orrery'],
    dim: 1,
  });
  assert.equal(aliasAligned.alignedCount, 2);
  assert.deepEqual(
    aliasAligned.all.map((or) => or.aligned),
    [true, false, false, true],
  );

  // Full 4/4 via orrery:all / astrolabe:all -> dormant filter empty
  const fullOrreries = sanctuaryOrreriesModel({
    flags: new Set(['orrery:all', 'astrolabe:all']),
    dim: 3,
    selectedOrreryId: 'nightlord_eclipse_orrery',
  });
  assert.equal(fullOrreries.alignedCount, 4);
  assert.equal(fullOrreries.shortTally, '4/4');
  assert.equal(fullOrreries.tallyText, tx('ui.books:as_or_tally', { n: 4 }) || '4/4 aligned');
  assert.ok(fullOrreries.all.every((or) => or.aligned));
  assert.equal(fullOrreries.all[3].selected, true);
  assertAllDisplayStringsSafe(fullOrreries, 'sanctuaryOrreriesModel(full)');

  const fullDormantEmpty = sanctuaryOrreriesModel({
    flags: new Set(['orrery:all', 'astrolabe:all']),
    dim: 3,
    filter: 'dormant',
  });
  assert.equal(
    fullDormantEmpty.entries.length,
    0,
    'dormant filter returns 0 entries at 4/4 aligned',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<HaloElementFilter, readonly SovereignHaloId[]>> = {
    all: SOVEREIGN_HALO_IDS,
    solar: ['solar_corona_halo'],
    frost: ['glacial_borealis_halo'],
    storm: ['tempest_cyclone_halo'],
    void: ['nightlord_umbral_halo'],
  };
  for (const el of HALO_ELEMENT_FILTERS) {
    const hl = sovereignHalosModel({
      flags: new Set(['halo:all', 'astrolabe:all']),
      elementFilter: el,
    });
    assert.equal(hl.elementFilter, el);
    assert.equal(hl.all.length, 4);
    assert.equal(hl.masteredCount, 4);
    assert.deepEqual(
      hl.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching sovereign-halo art(s)`,
    );
    assertAllDisplayStringsSafe(hl, `sovereignHalosModel(filter:${el})`);
  }

  // Partial sovereign-halo mastery via boss/domain flags and masteredIds aliases
  const midHalos = sovereignHalosModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedHaloId: 'glacial_borealis_halo',
  });
  assert.equal(midHalos.masteredCount, 2);
  assert.equal(midHalos.tallyText, tx('ui.books:as_hl_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midHalos.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midHalos.all[1].selected, true);

  const aliasHalos = sovereignHalosModel({
    masteredIds: ['cyclone_halo', 'kalanasa'],
  });
  assert.equal(aliasHalos.masteredCount, 2);
  assert.deepEqual(
    aliasHalos.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const ofLog: OrreryFilter[] = [];
  const orLog: SanctuaryOrreryId[] = [];
  const efLog: HaloElementFilter[] = [];
  const hlLog: SovereignHaloId[] = [];
  const revBeforeCustom = getOrreriesHalosRev();

  const customOrreries = sanctuaryOrreriesModel({
    filter: 'aligned',
    selectedOrreryId: 'tempest_gale_orrery',
    onFilter: (f) => ofLog.push(f),
    onSelectOrrery: (id) => orLog.push(id),
  });
  customOrreries.onFilter('dormant');
  customOrreries.onSelectOrrery('nightlord_eclipse_orrery');

  const customHalos = sovereignHalosModel({
    elementFilter: 'storm',
    selectedHaloId: 'tempest_cyclone_halo',
    onElementFilter: (el) => efLog.push(el),
    onSelectHalo: (id) => hlLog.push(id),
  });
  customHalos.onElementFilter('void');
  customHalos.onSelectHalo('nightlord_umbral_halo');

  assert.deepEqual(ofLog, ['dormant']);
  assert.deepEqual(orLog, ['nightlord_eclipse_orrery']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(hlLog, ['nightlord_umbral_halo']);
  assert.equal(
    getOrreriesHalosRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setOrreryFilter, selectSanctuaryOrrery toggle on/off,
  //     setHaloFilter, selectSovereignHalo toggle on/off, getOrreriesHalosRev bumps,
  //     resetOrreriesHalosState
  resetOrreriesHalosState();
  let rev = getOrreriesHalosRev();
  assert.deepEqual(getOrreriesHalosState(), {
    orreryFilter: 'all',
    selectedOrreryId: null,
    haloFilter: 'all',
    selectedHaloId: null,
  });

  setOrreryFilter('all');
  assert.equal(getOrreriesHalosRev(), rev, 'setting identical orreryFilter is a no-op');
  setOrreryFilter('aligned');
  assert.equal(getOrreriesHalosRev(), ++rev, 'setOrreryFilter bumps rev');
  assert.equal(getOrreriesHalosState().orreryFilter, 'aligned');

  selectSanctuaryOrrery('solar_helios_orrery');
  assert.equal(getOrreriesHalosRev(), ++rev, 'selectSanctuaryOrrery selects and bumps rev');
  assert.equal(getOrreriesHalosState().selectedOrreryId, 'solar_helios_orrery');

  // Toggle off when selecting the already-selected sanctuary orrery
  selectSanctuaryOrrery('solar_helios_orrery');
  assert.equal(
    getOrreriesHalosRev(),
    ++rev,
    'selectSanctuaryOrrery toggles off when re-selected',
  );
  assert.equal(getOrreriesHalosState().selectedOrreryId, null);

  selectSanctuaryOrrery(null);
  assert.equal(
    getOrreriesHalosRev(),
    rev,
    'selectSanctuaryOrrery(null) when already null is idempotent',
  );

  selectSanctuaryOrrery('tempest_gale_orrery');
  assert.equal(getOrreriesHalosRev(), ++rev);
  selectSanctuaryOrrery(null);
  assert.equal(
    getOrreriesHalosRev(),
    ++rev,
    'selectSanctuaryOrrery(null) clears active selection',
  );
  assert.equal(getOrreriesHalosState().selectedOrreryId, null);

  setHaloFilter('all');
  assert.equal(getOrreriesHalosRev(), rev, 'setting identical haloFilter is a no-op');
  setHaloFilter('frost');
  assert.equal(getOrreriesHalosRev(), ++rev, 'setHaloFilter bumps rev');
  assert.equal(getOrreriesHalosState().haloFilter, 'frost');

  selectSovereignHalo('nightlord_umbral_halo');
  assert.equal(getOrreriesHalosRev(), ++rev, 'selectSovereignHalo selects and bumps rev');
  assert.equal(getOrreriesHalosState().selectedHaloId, 'nightlord_umbral_halo');

  // Toggle off when selecting the already-selected sovereign-halo art
  selectSovereignHalo('nightlord_umbral_halo');
  assert.equal(
    getOrreriesHalosRev(),
    ++rev,
    'selectSovereignHalo toggles off when re-selected',
  );
  assert.equal(getOrreriesHalosState().selectedHaloId, null);

  selectSovereignHalo(null);
  assert.equal(
    getOrreriesHalosRev(),
    rev,
    'selectSovereignHalo(null) when already null is idempotent',
  );

  selectSovereignHalo('solar_corona_halo');
  assert.equal(getOrreriesHalosRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeOrreries = sanctuaryOrreriesModel();
  assert.equal(storeOrreries.filter, 'aligned');
  storeOrreries.onFilter('dormant');
  assert.equal(getOrreriesHalosRev(), ++rev);
  storeOrreries.onSelectOrrery('nightlord_eclipse_orrery');
  assert.equal(getOrreriesHalosRev(), ++rev);
  assert.equal(getOrreriesHalosState().selectedOrreryId, 'nightlord_eclipse_orrery');

  const storeHalos = sovereignHalosModel();
  assert.equal(storeHalos.elementFilter, 'frost');
  assert.equal(storeHalos.selectedHaloId, 'solar_corona_halo');
  storeHalos.onElementFilter('void');
  assert.equal(getOrreriesHalosRev(), ++rev);
  storeHalos.onSelectHalo('tempest_cyclone_halo');
  assert.equal(getOrreriesHalosRev(), ++rev);
  assert.equal(getOrreriesHalosState().selectedHaloId, 'tempest_cyclone_halo');

  resetOrreriesHalosState();
  assert.equal(getOrreriesHalosRev(), ++rev, 'resetOrreriesHalosState bumps rev when dirty');
  assert.deepEqual(getOrreriesHalosState(), {
    orreryFilter: 'all',
    selectedOrreryId: null,
    haloFilter: 'all',
    selectedHaloId: null,
  });
  resetOrreriesHalosState();
  assert.equal(getOrreriesHalosRev(), rev, 'second resetOrreriesHalosState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Astrolabe Interactive Harness for Tests 2 & 3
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

const ASTROLABE_WORDS: AstrolabeWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  solariumTab: tx('ui.books:sr_tab') || 'CAIRN',
  meridianTab: tx('ui.books:md_tab') || 'DIALS',
  astrolabeTab: tx('ui.books:as_tab') || 'HALO',
  leftTitle: tx('ui.books:as_left_title') || 'Orreries',
  rightTitle: tx('ui.books:as_right_title') || 'Crown Halos',
  orreryFilters: {
    all: tx('ui.books:as_of_all') || 'ALL',
    aligned: tx('ui.books:as_of_aligned') || 'ALIGNED',
    dormant: tx('ui.books:as_of_dormant') || 'DORMANT',
  },
  haloFilters: {
    all: tx('ui.books:as_ef_all') || 'ALL',
    solar: tx('ui.books:as_ef_solar') || 'SOLAR',
    frost: tx('ui.books:as_ef_frost') || 'FROST',
    storm: tx('ui.books:as_ef_storm') || 'STORM',
    void: tx('ui.books:as_ef_void') || 'VOID',
  },
  emptyOrrery: tx('ui.books:as_or_empty') || 'No orreries in this filter',
  emptyHalo: tx('ui.books:as_hl_empty') || 'No halos in this element',
};

function createInteractiveAstrolabeJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  alignedIds?: readonly string[];
  masteredIds?: readonly string[];
  orreryFilter?: OrreryFilterKey;
  selectedOrreryId?: SanctuaryOrreryKey | null;
  haloFilter?: HaloFilterKey;
  selectedHaloId?: SovereignHaloKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    orreryFilter: (opts.orreryFilter ?? 'all') as OrreryFilterKey,
    selectedOrreryId:
      opts.selectedOrreryId !== undefined
        ? opts.selectedOrreryId
        : (null as SanctuaryOrreryKey | null),
    haloFilter: (opts.haloFilter ?? 'all') as HaloFilterKey,
    selectedHaloId:
      opts.selectedHaloId !== undefined
        ? opts.selectedHaloId
        : (null as SovereignHaloKey | null),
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

    const om = sanctuaryOrreriesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      alignedIds: opts.alignedIds,
      filter: state.orreryFilter,
      selectedOrreryId: state.selectedOrreryId,
      onFilter: (f) => {
        state.orreryFilter = f;
      },
      onSelectOrrery: (id) => {
        state.selectedOrreryId =
          opts.toggleSelection && state.selectedOrreryId === id ? null : id;
      },
    });

    const hm = sovereignHalosModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.haloFilter,
      selectedHaloId: state.selectedHaloId,
      onElementFilter: (el) => {
        state.haloFilter = el;
      },
      onSelectHalo: (id) => {
        state.selectedHaloId =
          opts.toggleSelection && state.selectedHaloId === id ? null : id;
      },
    });

    const astrolabe: AstrolabeSpreadView = {
      orreryFilter: om.filter,
      orreries: om.entries.map((or) => ({
        id: or.id,
        name: or.name,
        siteLabel: or.siteLabel,
        auraRadiusM: or.auraRadiusM,
        auraText: or.auraText,
        auraSummary: or.auraSummary,
        aligned: or.aligned,
        statusLabel: or.statusLabel,
        selected: or.selected,
        actionLabel: or.actionLabel,
        accent: or.accent,
      })),
      orreryShortTally: om.shortTally,
      orreryTally: om.tallyText,
      selectedOrreryId: om.selectedOrreryId,
      haloFilter: hm.elementFilter,
      halos: hm.entries.map((hl) => ({
        id: hl.id,
        element: hl.element,
        name: hl.name,
        radiusM: hl.radiusM,
        radiusText: hl.radiusText,
        haloTag: hl.haloTag,
        crownSummary: hl.crownSummary,
        effectSummary: hl.effectSummary,
        mastered: hl.mastered,
        selected: hl.selected,
        accent: hl.accent,
      })),
      haloTally: hm.tallyText,
      selectedHaloId: hm.selectedHaloId,
      words: ASTROLABE_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onSolariumMode: () => {
        state.standingMode = 'solarium';
      },
      onMeridianMode: () => {
        state.standingMode = 'meridian';
      },
      onOrreryFilter: (f) => om.onFilter(f),
      onSelectOrrery: (id) => om.onSelectOrrery(id),
      onHaloFilter: (el) => hm.onElementFilter(el),
      onSelectHalo: (id) => hm.onSelectHalo(id),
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
              hint: 'Align the sanctuary orrery.',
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
      astrolabe,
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
// 2. Astrolabe 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('astrolabe 2-page spread renders fresh, endgame (4/4 aligned, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof astrolabePages, 'function');
  assert.equal(typeof astrolabeLeftPage, 'function');
  assert.equal(typeof astrolabeRightPage, 'function');
  assert.equal(typeof astrolabeFocusId, 'function');
  assert.equal(typeof astrolabeRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(ASTROLABE_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(ASTROLABE_WORDS.solariumTab, SMALL) <= 26, 'solariumTab (CAIRN) fits 30px pill');
  assert.ok(measure(ASTROLABE_WORDS.meridianTab, SMALL) <= 28, 'meridianTab (DIALS) fits 32px pill');
  assert.ok(measure(ASTROLABE_WORDS.astrolabeTab, SMALL) <= 28, 'astrolabeTab (HALO) fits 32px pill');
  assert.ok(measure(ASTROLABE_WORDS.haloFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(ASTROLABE_WORDS.haloFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(ASTROLABE_WORDS.haloFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(ASTROLABE_WORDS.haloFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(ASTROLABE_WORDS.haloFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Dormant: 0/4 aligned + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveAstrolabeJournal({
      standingMode: 'astrolabe',
      flags: new Set(),
      dim: 0,
      orreryFilter: 'all',
      selectedOrreryId: null,
      haloFilter: 'all',
      selectedHaloId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.astrolabe!.orreryShortTally, '0/4');
    assert.equal(freshView.astrolabe!.orreries.length, 4);
    assert.equal(freshView.astrolabe!.halos.length, 4);
    assert.equal(astrolabeFocusId(freshView.astrolabe!), 'as.or.solar_helios_orrery');
    assert.equal(astrolabeRightFocusId(freshView.astrolabe!), 'as.hl.solar_corona_halo');
    auditBookSpread(freshView, ui, w, h, `astrolabe-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 aligned + 4/4 mastered + focused orrery & focused sovereign-halo art
    const endgameHarness = createInteractiveAstrolabeJournal({
      standingMode: 'astrolabe',
      flags: new Set([
        'orrery:all',
        'halo:all',
        'astrolabe:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      orreryFilter: 'all',
      selectedOrreryId: 'nightlord_eclipse_orrery',
      haloFilter: 'all',
      selectedHaloId: 'nightlord_umbral_halo',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.astrolabe!.orreryShortTally, '4/4');
    assert.equal(
      endgameView.astrolabe!.orreryTally,
      tx('ui.books:as_or_tally', { n: 4 }) || '4/4 aligned',
    );
    assert.equal(
      endgameView.astrolabe!.haloTally,
      tx('ui.books:as_hl_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.astrolabe!.orreries.filter((or) => or.aligned).length, 4);
    assert.equal(endgameView.astrolabe!.halos.filter((hl) => hl.mastered).length, 4);
    assert.equal(astrolabeFocusId(endgameView.astrolabe!), 'as.or.nightlord_eclipse_orrery');
    assert.equal(astrolabeRightFocusId(endgameView.astrolabe!), 'as.hl.nightlord_umbral_halo');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `astrolabe-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted sanctuary orrery filter chips
    for (const ofKey of ORRERY_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `as.of.${ofKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts as.of.${ofKey}`);
      assert.ok(
        measure(ASTROLABE_WORDS.orreryFilters[ofKey], SMALL) <= chip.w - 4,
        `${w}x${h}: as.of.${ofKey} label "${ASTROLABE_WORDS.orreryFilters[ofKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Crown Halos") and as.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'as.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts as.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before as.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(ASTROLABE_WORDS.rightTitle, rightHeadingNode.w),
      ASTROLABE_WORDS.rightTitle,
      `${w}x${h}: right heading "${ASTROLABE_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(ASTROLABE_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'as.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: as.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and as.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'as.tab.atlas',
      'as.tab.solarium',
      'as.tab.meridian',
      'as.tab.astrolabe',
      'as.of.all',
      'as.of.aligned',
      'as.of.dormant',
      'as.left.tally',
      'as.right.tally',
      'as.ef.all',
      'as.ef.solar',
      'as.ef.frost',
      'as.ef.storm',
      'as.ef.void',
      'as.or.solar_helios_orrery',
      'as.or.glacial_frost_orrery',
      'as.or.tempest_gale_orrery',
      'as.or.nightlord_eclipse_orrery',
      'as.hl.solar_corona_halo',
      'as.hl.glacial_borealis_halo',
      'as.hl.tempest_cyclone_halo',
      'as.hl.nightlord_umbral_halo',
    ];
    for (const asId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === asId),
        `${w}x${h}: endgame Astrolabe mounts ${asId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'as.tab.astrolabe' && t.text === 'HALO'),
      `${w}x${h}: as.tab.astrolabe renders "HALO" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Sanctuary Orreries + 4 Elemental Sovereign-Halo Arts) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...SANCTUARY_ORRERY_KEYS.map((id) => `as.or.${id}`),
      ...SOVEREIGN_HALO_KEYS.map((id) => `as.hl.${id}`),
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

    // 2c. Filtered single-item state: 1 aligned orrery + solar halo filter
    const singleItemHarness = createInteractiveAstrolabeJournal({
      standingMode: 'astrolabe',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      orreryFilter: 'aligned',
      selectedOrreryId: 'solar_helios_orrery',
      haloFilter: 'solar',
      selectedHaloId: 'solar_corona_halo',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.astrolabe!.orreries.map((o) => o.id),
      ['solar_helios_orrery'],
    );
    assert.deepEqual(
      singleItemView.astrolabe!.halos.map((s) => s.id),
      ['solar_corona_halo'],
    );
    auditBookSpread(singleItemView, ui, w, h, `astrolabe-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: aligned when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveAstrolabeJournal({
      standingMode: 'astrolabe',
      flags: new Set(),
      dim: 0,
      orreryFilter: 'aligned',
      selectedOrreryId: 'solar_helios_orrery',
      haloFilter: 'frost',
      selectedHaloId: 'glacial_borealis_halo',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.astrolabe!.orreryShortTally, '0/4');
    assert.equal(starterEmptyView.astrolabe!.orreries.length, 0);
    assert.deepEqual(
      starterEmptyView.astrolabe!.halos.map((hl) => hl.id),
      ['glacial_borealis_halo'],
    );
    assert.equal(astrolabeFocusId(starterEmptyView.astrolabe!), 'as.of.aligned');
    assert.equal(astrolabeRightFocusId(starterEmptyView.astrolabe!), 'as.hl.glacial_borealis_halo');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `astrolabe-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'as.or.empty'),
      `${w}x${h}: aligned filter at 0/4 mounts as.or.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'as.hl.glacial_borealis_halo'),
      `${w}x${h}: frost filter mounts as.hl.glacial_borealis_halo`,
    );

    // 2e. Endgame Empty Filter: dormant when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveAstrolabeJournal({
      standingMode: 'astrolabe',
      flags: new Set(['orrery:all', 'halo:all', 'astrolabe:all']),
      dim: 3,
      orreryFilter: 'dormant',
      selectedOrreryId: null,
      haloFilter: 'void',
      selectedHaloId: 'nightlord_umbral_halo',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.astrolabe!.orreries.length, 0);
    assert.deepEqual(
      endgameEmptyView.astrolabe!.halos.map((hl) => hl.id),
      ['nightlord_umbral_halo'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `astrolabe-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'as.or.empty'),
      `${w}x${h}: dormant filter at 4/4 mounts as.or.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'as.hl.nightlord_umbral_halo'),
      `${w}x${h}: void filter mounts as.hl.nightlord_umbral_halo`,
    );

    // 2f. Explicit empty right-page halo state mounts as.hl.empty and falls back focus to as.ef.storm
    const emptyHaloBase = freshHarness.buildView();
    const emptyHaloSpread: AstrolabeSpreadView = {
      ...emptyHaloBase.astrolabe!,
      haloFilter: 'storm',
      halos: [],
      selectedHaloId: null,
    };
    assert.equal(astrolabeRightFocusId(emptyHaloSpread), 'as.ef.storm');
    const emptyHaloAudit = auditBookSpread(
      { ...emptyHaloBase, astrolabe: emptyHaloSpread },
      ui,
      w,
      h,
      `astrolabe-empty-halo/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyHaloAudit.nodes.some((n) => n.id === 'as.hl.empty'),
      `${w}x${h}: empty halo list mounts as.hl.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Astrolabe 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Astrolabe (HALO) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveAstrolabeJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      orreryFilter: 'all',
      selectedOrreryId: null,
      haloFilter: 'all',
      selectedHaloId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.astrolabe (HALO) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-astrolabe/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.astrolabe',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.astrolabe' && t.text === 'HALO'),
      `${w}x${h}: jr.atlas.astrolabe renders "HALO" with zero truncation`,
    );

    // Activate jr.atlas.astrolabe -> switches to standingMode: 'astrolabe'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.astrolabe')!.node);
    assert.equal(
      harness.state.standingMode,
      'astrolabe',
      `${w}x${h}: activating jr.atlas.astrolabe enters astrolabe mode`,
    );

    // 3b. Click every orrery filter chip (as.of.aligned / dormant / all)
    for (const ofKey of ['aligned', 'dormant', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `as-pre-of-${ofKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `as.of.${ofKey}`);
      assert.ok(chip, `${w}x${h}: orrery filter chip as.of.${ofKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.orreryFilter, ofKey);
      const nextView = harness.buildView();
      assert.equal(nextView.astrolabe!.orreryFilter, ofKey);
      if (ofKey === 'aligned') assert.equal(nextView.astrolabe!.orreries.length, 2);
      if (ofKey === 'dormant') assert.equal(nextView.astrolabe!.orreries.length, 2);
      if (ofKey === 'all') assert.equal(nextView.astrolabe!.orreries.length, 4);
      auditBookSpread(nextView, ui, w, h, `as-of-${ofKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental halo filter chip (as.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `as-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `as.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: halo filter chip as.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.haloFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.astrolabe!.haloFilter, efKey);
      assert.equal(nextView.astrolabe!.halos.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `as-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary orrery card (select & toggle off)
    for (const orId of SANCTUARY_ORRERY_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `as-pre-or-${orId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `as.or.${orId}`);
      assert.ok(card, `${w}x${h}: orrery card as.or.${orId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedOrreryId, orId);
      auditBookSpread(harness.buildView(), ui, w, h, `as-or-${orId}/${w}x${h}`, violations);
    }
    const curOrCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `as-or-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `as.or.${harness.state.selectedOrreryId}`)!;
    activateNode(curOrCard.node);
    assert.equal(
      harness.state.selectedOrreryId,
      null,
      `${w}x${h}: re-clicking sanctuary orrery toggles focus off`,
    );

    // 3e. Click every sovereign-halo combat art card (select & toggle off)
    for (const hlId of SOVEREIGN_HALO_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `as-pre-hl-${hlId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `as.hl.${hlId}`);
      assert.ok(card, `${w}x${h}: halo card as.hl.${hlId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedHaloId, hlId);
      auditBookSpread(harness.buildView(), ui, w, h, `as-hl-${hlId}/${w}x${h}`, violations);
    }
    const curHlCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `as-hl-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `as.hl.${harness.state.selectedHaloId}`)!;
    activateNode(curHlCard.node);
    assert.equal(
      harness.state.selectedHaloId,
      null,
      `${w}x${h}: re-clicking sovereign-halo art toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select orreries 0..3 and focus as.or.*
    harness.state.selectedOrreryId = null;
    for (let i = 0; i < SANCTUARY_ORRERY_KEYS.length; i++) {
      const expectedOr = SANCTUARY_ORRERY_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `as-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedOrreryId, expectedOr);
      assert.equal(ui.focused(), `as.or.${expectedOr}`);
    }

    // Left-page focus (as.or.* / as.of.*): ArrowRight / ArrowLeft cycle orrery filter chips
    ui.focusOn('as.of.all');
    harness.state.orreryFilter = 'all';
    const kOfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `as-k-ofr1/${w}x${h}`, violations);
    kOfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.orreryFilter, 'aligned');
    assert.equal(ui.focused(), 'as.of.aligned');

    const kOfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `as-k-ofr2/${w}x${h}`, violations);
    kOfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.orreryFilter, 'dormant');
    assert.equal(ui.focused(), 'as.of.dormant');

    const kOfLeft = auditBookSpread(harness.buildView(), ui, w, h, `as-k-ofl1/${w}x${h}`, violations);
    kOfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.orreryFilter, 'aligned');
    assert.equal(ui.focused(), 'as.of.aligned');

    // Enter on focused as.of.all restores 'all'
    ui.focusOn('as.of.all');
    const kEnterOf = auditBookSpread(harness.buildView(), ui, w, h, `as-k-enter-of/${w}x${h}`, violations);
    kEnterOf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.orreryFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through orreries & Enter selects focused orrery
    harness.state.selectedOrreryId = 'solar_helios_orrery';
    ui.focusOn('as.or.solar_helios_orrery');
    const kOrDn = auditBookSpread(harness.buildView(), ui, w, h, `as-k-ordn/${w}x${h}`, violations);
    kOrDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedOrreryId, 'glacial_frost_orrery');
    assert.equal(ui.focused(), 'as.or.glacial_frost_orrery');

    const kOrUp = auditBookSpread(harness.buildView(), ui, w, h, `as-k-orup/${w}x${h}`, violations);
    kOrUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedOrreryId, 'solar_helios_orrery');
    assert.equal(ui.focused(), 'as.or.solar_helios_orrery');

    // Enter on focused as.or.tempest_gale_orrery selects it
    ui.focusOn('as.or.tempest_gale_orrery');
    const kEnterOr = auditBookSpread(harness.buildView(), ui, w, h, `as-k-enter-or/${w}x${h}`, violations);
    kEnterOr.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedOrreryId, 'tempest_gale_orrery');

    // Right-page focus (as.ef.* / as.hl.*): ArrowRight / ArrowLeft cycle elemental halo filters
    ui.focusOn('as.ef.all');
    harness.state.haloFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `as-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.haloFilter, 'solar');
    assert.equal(ui.focused(), 'as.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `as-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.haloFilter, 'frost');
    assert.equal(ui.focused(), 'as.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `as-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.haloFilter, 'solar');

    // Enter on focused as.ef.all restores 'all'
    ui.focusOn('as.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `as-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.haloFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through halos & Enter selects/toggles focused halo
    harness.state.selectedHaloId = 'solar_corona_halo';
    ui.focusOn('as.hl.solar_corona_halo');
    const kHlDn = auditBookSpread(harness.buildView(), ui, w, h, `as-k-hldn/${w}x${h}`, violations);
    kHlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedHaloId, 'glacial_borealis_halo');
    assert.equal(ui.focused(), 'as.hl.glacial_borealis_halo');

    const kHlUp = auditBookSpread(harness.buildView(), ui, w, h, `as-k-hlup/${w}x${h}`, violations);
    kHlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedHaloId, 'solar_corona_halo');

    ui.focusOn('as.hl.nightlord_umbral_halo');
    const kEnterHl = auditBookSpread(harness.buildView(), ui, w, h, `as-k-enter-hl/${w}x${h}`, violations);
    kEnterHl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedHaloId, 'nightlord_umbral_halo');

    // Enter again on already-selected halo toggles selection off
    const kEnterHlOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `as-k-enter-hl-off/${w}x${h}`,
      violations,
    );
    kEnterHlOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedHaloId, null);

    // Tab traversal across focusable nodes on the Astrolabe spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `as-k-tab-nav/${w}x${h}`, violations);
    const focusableAsIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('as.'))
      .map((n) => n.id);
    assert.ok(
      focusableAsIds.length >= 16,
      `${w}x${h}: Astrolabe exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableAsIds.length})`,
    );
    ui.focusOn(focusableAsIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: solarium, meridian, astrolabe, atlas -> round-trip to astrolabe
    ui.focusOn('as.tab.solarium');
    const kTabSolarium = auditBookSpread(harness.buildView(), ui, w, h, `as-k-tab-sr/${w}x${h}`, violations);
    kTabSolarium.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'solarium');

    harness.state.standingMode = 'astrolabe';
    ui.focusOn('as.tab.meridian');
    const kTabMeridian = auditBookSpread(harness.buildView(), ui, w, h, `as-k-tab-md/${w}x${h}`, violations);
    kTabMeridian.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'meridian');

    harness.state.standingMode = 'astrolabe';
    ui.focusOn('as.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `as-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'astrolabe';
    const asRound = auditBookSpread(harness.buildView(), ui, w, h, `as-round/${w}x${h}`, violations);
    activateNode(asRound.nodes.find((n) => n.id === 'as.tab.astrolabe')!.node);
    assert.equal(harness.state.standingMode, 'astrolabe');
    activateNode(asRound.nodes.find((n) => n.id === 'as.tab.solarium')!.node);
    assert.equal(harness.state.standingMode, 'solarium');
    activateNode(asRound.nodes.find((n) => n.id === 'as.tab.meridian')!.node);
    assert.equal(harness.state.standingMode, 'meridian');
    activateNode(asRound.nodes.find((n) => n.id === 'as.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.astrolabe')!.node);
    assert.equal(
      harness.state.standingMode,
      'astrolabe',
      `${w}x${h}: jr.atlas.astrolabe round-trips back to astrolabe`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Astrolabe navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:as_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:as_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogAsKeys = textIds().filter((id) => id.startsWith('ui.books:as_'));
  assert.equal(
    catalogAsKeys.length,
    50,
    `catalog must include all 50 ui.books:as_* keys (found ${catalogAsKeys.length})`,
  );

  const alignedStatusKey = [
    'ui.books:as_or_align',
    'ui.books:as_or_aligned',
    'ui.books:as_or_lit',
    'ui.books:as_or_true',
  ].find((k) => hasText(k));
  const dormantStatusKey = [
    'ui.books:as_or_dorm',
    'ui.books:as_or_dormant',
    'ui.books:as_or_unlit',
    'ui.books:as_or_veil',
    'ui.books:as_or_quiet',
  ].find((k) => hasText(k));
  const siteKeyPrefix = [
    'ui.books:as_or_s.',
    'ui.books:as_or_l.',
    'ui.books:as_or_t.',
    'ui.books:as_or_r.',
    'ui.books:as_or_p.',
  ].find((prefix) => hasText(`${prefix}solar_helios_orrery`));
  const crownKeyPrefix = [
    'ui.books:as_hl_c.',
    'ui.books:as_hl_r.',
    'ui.books:as_hl_i.',
    'ui.books:as_hl_s.',
    'ui.books:as_hl_a.',
    'ui.books:as_hl_w.',
  ].find((prefix) => hasText(`${prefix}solar_corona_halo`));

  assert.ok(
    alignedStatusKey,
    'catalog includes aligned orrery status key (as_or_align / as_or_aligned / as_or_lit / as_or_true)',
  );
  assert.ok(
    dormantStatusKey,
    'catalog includes dormant orrery status key (as_or_dorm / as_or_dormant / as_or_unlit / as_or_veil / as_or_quiet)',
  );
  assert.ok(
    siteKeyPrefix,
    'catalog includes orrery site label keys (as_or_s.* / as_or_l.* / as_or_t.* / as_or_r.* / as_or_p.*)',
  );
  assert.ok(
    crownKeyPrefix,
    'catalog includes sovereign-halo crown summary keys (as_hl_c.* / as_hl_r.* / as_hl_i.* / as_hl_s.* / as_hl_a.* / as_hl_w.*)',
  );

  const expectedAsKeys = [
    'ui.books:as_tab',
    'ui.books:as_left_title',
    'ui.books:as_right_title',
    'ui.books:as_of_all',
    'ui.books:as_of_aligned',
    'ui.books:as_of_dormant',
    'ui.books:as_or_short',
    'ui.books:as_or_tally',
    alignedStatusKey,
    dormantStatusKey,
    'ui.books:as_or_sel',
    'ui.books:as_or_pick',
    'ui.books:as_or_rad',
    'ui.books:as_or_empty',
    'ui.books:as_or_n.solar_helios_orrery',
    'ui.books:as_or_n.glacial_frost_orrery',
    'ui.books:as_or_n.tempest_gale_orrery',
    'ui.books:as_or_n.nightlord_eclipse_orrery',
    `${siteKeyPrefix}solar_helios_orrery`,
    `${siteKeyPrefix}glacial_frost_orrery`,
    `${siteKeyPrefix}tempest_gale_orrery`,
    `${siteKeyPrefix}nightlord_eclipse_orrery`,
    'ui.books:as_or_a.solar_helios_orrery',
    'ui.books:as_or_a.glacial_frost_orrery',
    'ui.books:as_or_a.tempest_gale_orrery',
    'ui.books:as_or_a.nightlord_eclipse_orrery',
    'ui.books:as_ef_all',
    'ui.books:as_ef_solar',
    'ui.books:as_ef_frost',
    'ui.books:as_ef_storm',
    'ui.books:as_ef_void',
    'ui.books:as_hl_tally',
    'ui.books:as_hl_rad',
    'ui.books:as_hl_empty',
    'ui.books:as_hl_n.solar_corona_halo',
    'ui.books:as_hl_n.glacial_borealis_halo',
    'ui.books:as_hl_n.tempest_cyclone_halo',
    'ui.books:as_hl_n.nightlord_umbral_halo',
    'ui.books:as_hl_t.solar_corona_halo',
    'ui.books:as_hl_t.glacial_borealis_halo',
    'ui.books:as_hl_t.tempest_cyclone_halo',
    'ui.books:as_hl_t.nightlord_umbral_halo',
    `${crownKeyPrefix}solar_corona_halo`,
    `${crownKeyPrefix}glacial_borealis_halo`,
    `${crownKeyPrefix}tempest_cyclone_halo`,
    `${crownKeyPrefix}nightlord_umbral_halo`,
    'ui.books:as_hl_e.solar_corona_halo',
    'ui.books:as_hl_e.glacial_borealis_halo',
    'ui.books:as_hl_e.tempest_cyclone_halo',
    'ui.books:as_hl_e.nightlord_umbral_halo',
  ] as const;

  assert.equal(expectedAsKeys.length, 50, 'expectedAsKeys enumerates all 50 ui.books:as_* keys');

  const allAuditKeys = Array.from(new Set([...expectedAsKeys, ...catalogAsKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedAsKeys matches catalog ui.books:as_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '5.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertAstrolabePixelFontSafe(resolved, key, TEXT);
    assertAstrolabePixelFontSafe(resolved, key, SMALL);
  }
});
