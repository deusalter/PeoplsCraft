// Milestone C38 QA & Visual Audit Tests:
// 1. celestialSpiresModel & phantomSlashesModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Celestial Lantern-Spires:
//    solar_lantern_spire, glacial_bell_shrine, tempest_beacon_minaret, nightlord_eclipse_belfry;
//    exact aura radii 20m, 18m, 22m, 24m; all 4 Phantom Judgement-Slash Arts:
//    solar_radiant_draw, glacial_mirror_sever, tempest_gale_judgement, nightlord_void_sever;
//    exact slash radii 7m, 6.5m, 8m, 8.5m; exact elements solar, frost, storm, void).
// 2. Vesper 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/unlit (0/4 lit, 0/4 mastered), full endgame (4/4 lit, 4/4 mastered,
//    focused spire + focused slash), filtered single-item, starter empty filter
//    (lit when 0/4 + frost filter), endgame empty filter (unlit when 4/4 + void filter),
//    empty slash list (vs.sl.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Slash Arts") and vs.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    vs.* nodes (vs.tab.*, vs.sf.*, vs.sp.*, vs.ef.*, vs.sl.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.vesper
//    (SPIRE) with zero overlap/truncation, switches to 'vesper', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across spire filters, spires,
//    elemental slash filters, phantom slashes (select/toggle), and tab jumps
//    (atlas / requiem / solstice) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:vs_* catalog coverage:
//    every vs_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  CELESTIAL_SPIRE_KEYS,
  PHANTOM_SLASH_KEYS,
  SLASH_FILTER_KEYS,
  SPIRE_FILTER_KEYS,
  type VesperSpreadView,
  type VesperWords,
  vesperFocusId,
  vesperLeftPage,
  vesperPages,
  vesperRightFocusId,
  vesperRightPage,
} from '../../src/ui/kit/screens/books/vesper';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  CELESTIAL_SPIRE_IDS,
  PHANTOM_SLASH_IDS,
  SLASH_ELEMENT_FILTERS,
  SPIRE_FILTERS,
  celestialSpiresModel,
  getSpiresSlashesRev,
  getSpiresSlashesState,
  normalizeCelestialSpireId,
  normalizePhantomSlashId,
  normalizeSlashElementFilter,
  normalizeSpireFilter,
  phantomSlashesModel,
  resetSpiresSlashesState,
  selectCelestialSpire,
  selectPhantomSlash,
  setSlashFilter,
  setSpireFilter,
} from '../../src/ui/models/spiresSlashesGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type CelestialSpireId = (typeof CELESTIAL_SPIRE_IDS)[number];
type SpireFilter = (typeof SPIRE_FILTERS)[number];
type PhantomSlashId = (typeof PHANTOM_SLASH_IDS)[number];
type SlashElementFilter = (typeof SLASH_ELEMENT_FILTERS)[number];
type CelestialSpireKey = (typeof CELESTIAL_SPIRE_KEYS)[number];
type SpireFilterKey = (typeof SPIRE_FILTER_KEYS)[number];
type PhantomSlashKey = (typeof PHANTOM_SLASH_KEYS)[number];
type SlashFilterKey = (typeof SLASH_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Celestial Lantern-Spires & Phantom Judgement-Slash Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (vesper.ts folds macrons via NFD).
 */
function assertVesperPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedSpireId',
  'elementFilter',
  'selectedSlashId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertVesperPixelFontSafe(value, path, TEXT);
      assertVesperPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.vesper',
  'jr.atlas.g.',
  'vs.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('vs.'))) {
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
// 1. Pure celestialSpiresModel, phantomSlashesModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('celestialSpiresModel & phantomSlashesModel cover fresh/unlit state, exact aura & slash radii, alias normalization, lit/unlit & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetSpiresSlashesState();

  assert.deepEqual([...CELESTIAL_SPIRE_IDS], [
    'solar_lantern_spire',
    'glacial_bell_shrine',
    'tempest_beacon_minaret',
    'nightlord_eclipse_belfry',
  ]);
  assert.deepEqual([...CELESTIAL_SPIRE_KEYS], [...CELESTIAL_SPIRE_IDS]);
  assert.deepEqual([...SPIRE_FILTERS], ['all', 'lit', 'unlit']);
  assert.deepEqual([...SPIRE_FILTER_KEYS], [...SPIRE_FILTERS]);

  assert.deepEqual([...PHANTOM_SLASH_IDS], [
    'solar_radiant_draw',
    'glacial_mirror_sever',
    'tempest_gale_judgement',
    'nightlord_void_sever',
  ]);
  assert.deepEqual([...PHANTOM_SLASH_KEYS], [...PHANTOM_SLASH_IDS]);
  assert.deepEqual([...SLASH_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...SLASH_FILTER_KEYS], [...SLASH_ELEMENT_FILTERS]);

  const litStatusWord = firstCatalogText(
    ['ui.books:vs_sp_lit', 'ui.books:vs_sp_aglow'],
    'Lit',
  );
  const unlitStatusWord = firstCatalogText(
    ['ui.books:vs_sp_unlit', 'ui.books:vs_sp_dimmed', 'ui.books:vs_sp_dim'],
    'Unlit',
  );

  // 1a. Fresh / unlit state {} -> 0/4 lit spires & 0/4 mastered phantom slashes + exact stats
  const freshSpires = celestialSpiresModel({ dim: 0 });
  assert.equal(freshSpires.filter, 'all');
  assert.equal(freshSpires.all.length, 4);
  assert.equal(freshSpires.entries.length, 4);
  assert.equal(freshSpires.litCount, 0);
  assert.equal(freshSpires.totalCount, 4);
  assert.equal(freshSpires.shortTally, tx('ui.books:vs_sp_short', { n: 0 }) || '0/4');
  assert.equal(freshSpires.tallyText, tx('ui.books:vs_sp_tally', { n: 0 }) || '0/4 lit');
  assert.equal(freshSpires.selectedSpireId, null);

  const expectedSpires: readonly [CelestialSpireId, number, string][] = [
    ['solar_lantern_spire', 20, '20m'],
    ['glacial_bell_shrine', 18, '18m'],
    ['tempest_beacon_minaret', 22, '22m'],
    ['nightlord_eclipse_belfry', 24, '24m'],
  ];
  for (let i = 0; i < expectedSpires.length; i++) {
    const [id, auraRadiusM, auraText] = expectedSpires[i];
    const sp = freshSpires.all[i];
    assert.equal(sp.id, id);
    assert.equal(sp.auraRadiusM, auraRadiusM);
    assert.equal(sp.auraText, auraText);
    assert.ok(sp.name.length > 0, `spire ${id} has non-empty name`);
    assert.ok(sp.cloisterLabel.length > 0, `spire ${id} has non-empty cloisterLabel`);
    assert.ok(sp.auraSummary.length > 0, `spire ${id} has non-empty auraSummary`);
    assert.ok(sp.accent.length > 0, `spire ${id} has accent`);
    assert.equal(sp.lit, false);
    assert.equal(sp.selected, false);
    assert.equal(sp.statusLabel, unlitStatusWord);
    assert.equal(sp.actionLabel, tx('ui.books:vs_sp_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshSpires, 'celestialSpiresModel(fresh)');

  const freshSlashes = phantomSlashesModel({});
  assert.equal(freshSlashes.elementFilter, 'all');
  assert.equal(freshSlashes.all.length, 4);
  assert.equal(freshSlashes.entries.length, 4);
  assert.equal(freshSlashes.masteredCount, 0);
  assert.equal(freshSlashes.totalCount, 4);
  assert.equal(freshSlashes.tallyText, tx('ui.books:vs_sl_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshSlashes.selectedSlashId, null);

  const expectedSlashes: readonly [
    PhantomSlashId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_radiant_draw', 'solar', 7, '7m'],
    ['glacial_mirror_sever', 'frost', 6.5, '6.5m'],
    ['tempest_gale_judgement', 'storm', 8, '8m'],
    ['nightlord_void_sever', 'void', 8.5, '8.5m'],
  ];
  for (let i = 0; i < expectedSlashes.length; i++) {
    const [id, element, radiusM, radiusText] = expectedSlashes[i];
    const sl = freshSlashes.all[i];
    assert.equal(sl.id, id);
    assert.equal(sl.element, element);
    assert.equal(sl.radiusM, radiusM);
    assert.equal(sl.radiusText, radiusText);
    assert.ok(sl.name.length > 0, `slash ${id} has non-empty name`);
    assert.ok(sl.cutTag.length > 0, `slash ${id} has non-empty cutTag`);
    assert.ok(sl.slashSummary.length > 0, `slash ${id} has non-empty slashSummary`);
    assert.ok(sl.effectSummary.length > 0, `slash ${id} has non-empty effectSummary`);
    assert.ok(sl.accent.length > 0, `slash ${id} has accent`);
    assert.equal(sl.mastered, false);
    assert.equal(sl.selected, false);
  }
  assertAllDisplayStringsSafe(freshSlashes, 'phantomSlashesModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const spireAliases: readonly [string | null | undefined, CelestialSpireId | null][] = [
    ['solar_lantern_spire', 'solar_lantern_spire'],
    ['lantern_spire', 'solar_lantern_spire'],
    ['lantern', 'solar_lantern_spire'],
    ['solar', 'solar_lantern_spire'],
    ['ignis', 'solar_lantern_spire'],
    ['luminarch', 'solar_lantern_spire'],
    ['  SOLAR-LANTERN-SPIRE  ', 'solar_lantern_spire'],
    ['glacial_bell_shrine', 'glacial_bell_shrine'],
    ['bell_shrine', 'glacial_bell_shrine'],
    ['glacial', 'glacial_bell_shrine'],
    ['frost', 'glacial_bell_shrine'],
    ['glacies', 'glacial_bell_shrine'],
    ['  Glacial Bell Shrine ', 'glacial_bell_shrine'],
    ['tempest_beacon_minaret', 'tempest_beacon_minaret'],
    ['beacon_minaret', 'tempest_beacon_minaret'],
    ['minaret', 'tempest_beacon_minaret'],
    ['tempest', 'tempest_beacon_minaret'],
    ['storm', 'tempest_beacon_minaret'],
    ['vajra', 'tempest_beacon_minaret'],
    ['  TEMPEST-BEACON-MINARET  ', 'tempest_beacon_minaret'],
    ['nightlord_eclipse_belfry', 'nightlord_eclipse_belfry'],
    ['eclipse_belfry', 'nightlord_eclipse_belfry'],
    ['belfry', 'nightlord_eclipse_belfry'],
    ['nightlord', 'nightlord_eclipse_belfry'],
    ['void', 'nightlord_eclipse_belfry'],
    ['kalanasa', 'nightlord_eclipse_belfry'],
    ['  Eclipse Belfry ', 'nightlord_eclipse_belfry'],
    ['', null],
    ['   ', null],
    ['unknown_spire', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of spireAliases) {
    assert.equal(
      normalizeCelestialSpireId(raw),
      expected,
      `normalizeCelestialSpireId(${JSON.stringify(raw)})`,
    );
  }

  const spireFilterAliases: readonly [string | null | undefined, SpireFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['lit', 'lit'],
    ['aglow', 'lit'],
    ['active', 'lit'],
    ['  LIT  ', 'lit'],
    ['  AGLOW  ', 'lit'],
    ['unlit', 'unlit'],
    ['dimmed', 'unlit'],
    ['dormant', 'unlit'],
    ['  UNLIT  ', 'unlit'],
    ['  DIMMED  ', 'unlit'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of spireFilterAliases) {
    assert.equal(
      normalizeSpireFilter(raw),
      expected,
      `normalizeSpireFilter(${JSON.stringify(raw)})`,
    );
  }

  const slashAliases: readonly [string | null | undefined, PhantomSlashId | null][] = [
    ['solar_radiant_draw', 'solar_radiant_draw'],
    ['radiant_draw', 'solar_radiant_draw'],
    ['solar', 'solar_radiant_draw'],
    ['ignis', 'solar_radiant_draw'],
    ['luminarch', 'solar_radiant_draw'],
    ['  SOLAR-RADIANT-DRAW  ', 'solar_radiant_draw'],
    ['glacial_mirror_sever', 'glacial_mirror_sever'],
    ['mirror_sever', 'glacial_mirror_sever'],
    ['glacial', 'glacial_mirror_sever'],
    ['frost', 'glacial_mirror_sever'],
    ['glacies', 'glacial_mirror_sever'],
    ['  Mirror Sever ', 'glacial_mirror_sever'],
    ['tempest_gale_judgement', 'tempest_gale_judgement'],
    ['gale_judgement', 'tempest_gale_judgement'],
    ['tempest', 'tempest_gale_judgement'],
    ['storm', 'tempest_gale_judgement'],
    ['vajra', 'tempest_gale_judgement'],
    ['  GALE-JUDGEMENT  ', 'tempest_gale_judgement'],
    ['nightlord_void_sever', 'nightlord_void_sever'],
    ['void_sever', 'nightlord_void_sever'],
    ['nightlord', 'nightlord_void_sever'],
    ['void', 'nightlord_void_sever'],
    ['kalanasa', 'nightlord_void_sever'],
    ['  Void Sever ', 'nightlord_void_sever'],
    ['', null],
    ['   ', null],
    ['unknown_slash', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of slashAliases) {
    assert.equal(
      normalizePhantomSlashId(raw),
      expected,
      `normalizePhantomSlashId(${JSON.stringify(raw)})`,
    );
  }

  const slashFilterAliases: readonly [string | null | undefined, SlashElementFilter | null][] = [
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
  for (const [raw, expected] of slashFilterAliases) {
    assert.equal(
      normalizeSlashElementFilter(raw),
      expected,
      `normalizeSlashElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Lit/unlit filtering (all, lit, unlit), dim, empty states,
  //     progression via flags & litIds, selection preservation & fallback
  const emptyLit = celestialSpiresModel({ flags: new Set(), dim: 0, filter: 'lit' });
  assert.equal(emptyLit.filter, 'lit');
  assert.equal(emptyLit.all.length, 4);
  assert.equal(emptyLit.entries.length, 0, 'lit filter returns 0 entries at 0/4 lit');
  assert.equal(emptyLit.litCount, 0);

  const allUnlit = celestialSpiresModel({ flags: new Set(), dim: 0, filter: 'unlit' });
  assert.equal(allUnlit.entries.length, 4, 'unlit filter returns all 4 at 0/4 lit');

  // Partial 2/4 via boss/domain flags + dim
  const midLit = celestialSpiresModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'lit',
    selectedSpireId: 'tempest_beacon_minaret',
  });
  assert.equal(midLit.litCount, 2);
  assert.equal(midLit.shortTally, '2/4');
  assert.deepEqual(
    midLit.entries.map((sp) => sp.id),
    ['solar_lantern_spire', 'tempest_beacon_minaret'],
  );
  assert.equal(midLit.selectedSpireId, 'tempest_beacon_minaret');
  assert.equal(midLit.entries[1].selected, true);
  assert.equal(midLit.entries[1].actionLabel, tx('ui.books:vs_sp_sel') || 'Focused');
  assert.equal(midLit.entries[1].statusLabel, litStatusWord);

  // Selection preservation in model when selected spire is outside visible filter
  const midUnlitWithOutOfFilterSel = celestialSpiresModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'unlit',
    selectedSpireId: 'tempest_beacon_minaret',
  });
  assert.deepEqual(
    midUnlitWithOutOfFilterSel.entries.map((sp) => sp.id),
    ['glacial_bell_shrine', 'nightlord_eclipse_belfry'],
  );
  assert.equal(
    midUnlitWithOutOfFilterSel.selectedSpireId,
    'tempest_beacon_minaret',
    'selectedSpireId preserved across filter change',
  );
  assert.equal(
    midUnlitWithOutOfFilterSel.all.find((s) => s.id === 'tempest_beacon_minaret')?.selected,
    true,
  );

  // Explicit litIds alias resolution
  const aliasLit = celestialSpiresModel({
    litIds: ['lantern', 'eclipse_belfry'],
    dim: 1,
  });
  assert.equal(aliasLit.litCount, 2);
  assert.deepEqual(
    aliasLit.all.map((sp) => sp.lit),
    [true, false, false, true],
  );

  // Full 4/4 via spire:all -> unlit filter empty
  const fullSpires = celestialSpiresModel({
    flags: new Set(['spire:all']),
    dim: 3,
    selectedSpireId: 'nightlord_eclipse_belfry',
  });
  assert.equal(fullSpires.litCount, 4);
  assert.equal(fullSpires.shortTally, '4/4');
  assert.equal(fullSpires.tallyText, tx('ui.books:vs_sp_tally', { n: 4 }) || '4/4 lit');
  assert.ok(fullSpires.all.every((sp) => sp.lit));
  assert.equal(fullSpires.all[3].selected, true);
  assertAllDisplayStringsSafe(fullSpires, 'celestialSpiresModel(full)');

  const fullUnlitEmpty = celestialSpiresModel({
    flags: new Set(['spire:all']),
    dim: 3,
    filter: 'unlit',
  });
  assert.equal(
    fullUnlitEmpty.entries.length,
    0,
    'unlit filter returns 0 entries at 4/4 lit',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<SlashElementFilter, readonly PhantomSlashId[]>> = {
    all: PHANTOM_SLASH_IDS,
    solar: ['solar_radiant_draw'],
    frost: ['glacial_mirror_sever'],
    storm: ['tempest_gale_judgement'],
    void: ['nightlord_void_sever'],
  };
  for (const el of SLASH_ELEMENT_FILTERS) {
    const sl = phantomSlashesModel({
      flags: new Set(['slash:all']),
      elementFilter: el,
    });
    assert.equal(sl.elementFilter, el);
    assert.equal(sl.all.length, 4);
    assert.equal(sl.masteredCount, 4);
    assert.deepEqual(
      sl.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching phantom slash(es)`,
    );
    assertAllDisplayStringsSafe(sl, `phantomSlashesModel(filter:${el})`);
  }

  // Partial slash mastery via boss/domain flags and masteredIds aliases
  const midSlashes = phantomSlashesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedSlashId: 'glacial_mirror_sever',
  });
  assert.equal(midSlashes.masteredCount, 2);
  assert.equal(midSlashes.tallyText, tx('ui.books:vs_sl_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midSlashes.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midSlashes.all[1].selected, true);

  const aliasSlashes = phantomSlashesModel({
    masteredIds: ['gale_judgement', 'kalanasa'],
  });
  assert.equal(aliasSlashes.masteredCount, 2);
  assert.deepEqual(
    aliasSlashes.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const sfLog: SpireFilter[] = [];
  const spLog: CelestialSpireId[] = [];
  const efLog: SlashElementFilter[] = [];
  const slLog: PhantomSlashId[] = [];
  const revBeforeCustom = getSpiresSlashesRev();

  const customSpires = celestialSpiresModel({
    filter: 'lit',
    selectedSpireId: 'tempest_beacon_minaret',
    onFilter: (f) => sfLog.push(f),
    onSelectSpire: (id) => spLog.push(id),
  });
  customSpires.onFilter('unlit');
  customSpires.onSelectSpire('nightlord_eclipse_belfry');

  const customSlashes = phantomSlashesModel({
    elementFilter: 'storm',
    selectedSlashId: 'tempest_gale_judgement',
    onElementFilter: (el) => efLog.push(el),
    onSelectSlash: (id) => slLog.push(id),
  });
  customSlashes.onElementFilter('void');
  customSlashes.onSelectSlash('nightlord_void_sever');

  assert.deepEqual(sfLog, ['unlit']);
  assert.deepEqual(spLog, ['nightlord_eclipse_belfry']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(slLog, ['nightlord_void_sever']);
  assert.equal(
    getSpiresSlashesRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setSpireFilter, selectCelestialSpire toggle on/off,
  //     setSlashFilter, selectPhantomSlash toggle on/off, getSpiresSlashesRev bumps,
  //     resetSpiresSlashesState
  resetSpiresSlashesState();
  let rev = getSpiresSlashesRev();
  assert.deepEqual(getSpiresSlashesState(), {
    spireFilter: 'all',
    selectedSpireId: null,
    slashFilter: 'all',
    selectedSlashId: null,
  });

  setSpireFilter('all');
  assert.equal(getSpiresSlashesRev(), rev, 'setting identical spireFilter is a no-op');
  setSpireFilter('lit');
  assert.equal(getSpiresSlashesRev(), ++rev, 'setSpireFilter bumps rev');
  assert.equal(getSpiresSlashesState().spireFilter, 'lit');

  selectCelestialSpire('solar_lantern_spire');
  assert.equal(getSpiresSlashesRev(), ++rev, 'selectCelestialSpire selects and bumps rev');
  assert.equal(getSpiresSlashesState().selectedSpireId, 'solar_lantern_spire');

  // Toggle off when selecting the already-selected celestial spire
  selectCelestialSpire('solar_lantern_spire');
  assert.equal(
    getSpiresSlashesRev(),
    ++rev,
    'selectCelestialSpire toggles off when re-selected',
  );
  assert.equal(getSpiresSlashesState().selectedSpireId, null);

  selectCelestialSpire(null);
  assert.equal(
    getSpiresSlashesRev(),
    rev,
    'selectCelestialSpire(null) when already null is idempotent',
  );

  selectCelestialSpire('tempest_beacon_minaret');
  assert.equal(getSpiresSlashesRev(), ++rev);
  selectCelestialSpire(null);
  assert.equal(
    getSpiresSlashesRev(),
    ++rev,
    'selectCelestialSpire(null) clears active selection',
  );
  assert.equal(getSpiresSlashesState().selectedSpireId, null);

  setSlashFilter('all');
  assert.equal(getSpiresSlashesRev(), rev, 'setting identical slashFilter is a no-op');
  setSlashFilter('frost');
  assert.equal(getSpiresSlashesRev(), ++rev, 'setSlashFilter bumps rev');
  assert.equal(getSpiresSlashesState().slashFilter, 'frost');

  selectPhantomSlash('nightlord_void_sever');
  assert.equal(getSpiresSlashesRev(), ++rev, 'selectPhantomSlash selects and bumps rev');
  assert.equal(getSpiresSlashesState().selectedSlashId, 'nightlord_void_sever');

  // Toggle off when selecting the already-selected phantom slash
  selectPhantomSlash('nightlord_void_sever');
  assert.equal(
    getSpiresSlashesRev(),
    ++rev,
    'selectPhantomSlash toggles off when re-selected',
  );
  assert.equal(getSpiresSlashesState().selectedSlashId, null);

  selectPhantomSlash(null);
  assert.equal(
    getSpiresSlashesRev(),
    rev,
    'selectPhantomSlash(null) when already null is idempotent',
  );

  selectPhantomSlash('solar_radiant_draw');
  assert.equal(getSpiresSlashesRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeSpires = celestialSpiresModel();
  assert.equal(storeSpires.filter, 'lit');
  storeSpires.onFilter('unlit');
  assert.equal(getSpiresSlashesRev(), ++rev);
  storeSpires.onSelectSpire('nightlord_eclipse_belfry');
  assert.equal(getSpiresSlashesRev(), ++rev);
  assert.equal(getSpiresSlashesState().selectedSpireId, 'nightlord_eclipse_belfry');

  const storeSlashes = phantomSlashesModel();
  assert.equal(storeSlashes.elementFilter, 'frost');
  assert.equal(storeSlashes.selectedSlashId, 'solar_radiant_draw');
  storeSlashes.onElementFilter('void');
  assert.equal(getSpiresSlashesRev(), ++rev);
  storeSlashes.onSelectSlash('tempest_gale_judgement');
  assert.equal(getSpiresSlashesRev(), ++rev);
  assert.equal(getSpiresSlashesState().selectedSlashId, 'tempest_gale_judgement');

  resetSpiresSlashesState();
  assert.equal(getSpiresSlashesRev(), ++rev, 'resetSpiresSlashesState bumps rev when dirty');
  assert.deepEqual(getSpiresSlashesState(), {
    spireFilter: 'all',
    selectedSpireId: null,
    slashFilter: 'all',
    selectedSlashId: null,
  });
  resetSpiresSlashesState();
  assert.equal(getSpiresSlashesRev(), rev, 'second resetSpiresSlashesState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Vesper Interactive Harness for Tests 2 & 3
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

const VESPER_WORDS: VesperWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  requiemTab: tx('ui.books:rq_tab') || 'OATHS',
  solsticeTab: tx('ui.books:sl_tab') || 'ARBOR',
  vesperTab: tx('ui.books:vs_tab') || 'SPIRE',
  leftTitle: tx('ui.books:vs_left_title') || 'Lantern Spires',
  rightTitle: tx('ui.books:vs_right_title') || 'Slash Arts',
  spireFilters: {
    all: tx('ui.books:vs_sf_all') || 'ALL',
    lit: tx('ui.books:vs_sf_lit') || 'LIT',
    unlit: tx('ui.books:vs_sf_unlit') || 'UNLIT',
  },
  slashFilters: {
    all: tx('ui.books:vs_ef_all') || 'ALL',
    solar: tx('ui.books:vs_ef_solar') || 'SOLAR',
    frost: tx('ui.books:vs_ef_frost') || 'FROST',
    storm: tx('ui.books:vs_ef_storm') || 'STORM',
    void: tx('ui.books:vs_ef_void') || 'VOID',
  },
  emptySpire: tx('ui.books:vs_sp_empty') || 'No spires in this filter',
  emptySlash: tx('ui.books:vs_sl_empty') || 'No slash arts in this element',
};

function createInteractiveVesperJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  litIds?: readonly string[];
  masteredIds?: readonly string[];
  spireFilter?: SpireFilterKey;
  selectedSpireId?: CelestialSpireKey | null;
  slashFilter?: SlashFilterKey;
  selectedSlashId?: PhantomSlashKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    spireFilter: (opts.spireFilter ?? 'all') as SpireFilterKey,
    selectedSpireId:
      opts.selectedSpireId !== undefined
        ? opts.selectedSpireId
        : (null as CelestialSpireKey | null),
    slashFilter: (opts.slashFilter ?? 'all') as SlashFilterKey,
    selectedSlashId:
      opts.selectedSlashId !== undefined
        ? opts.selectedSlashId
        : (null as PhantomSlashKey | null),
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

    const sm = celestialSpiresModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      litIds: opts.litIds,
      filter: state.spireFilter,
      selectedSpireId: state.selectedSpireId,
      onFilter: (f) => {
        state.spireFilter = f;
      },
      onSelectSpire: (id) => {
        state.selectedSpireId =
          opts.toggleSelection && state.selectedSpireId === id ? null : id;
      },
    });

    const pm = phantomSlashesModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.slashFilter,
      selectedSlashId: state.selectedSlashId,
      onElementFilter: (el) => {
        state.slashFilter = el;
      },
      onSelectSlash: (id) => {
        state.selectedSlashId =
          opts.toggleSelection && state.selectedSlashId === id ? null : id;
      },
    });

    const vesper: VesperSpreadView = {
      spireFilter: sm.filter,
      spires: sm.entries.map((sp) => ({
        id: sp.id,
        name: sp.name,
        cloisterLabel: sp.cloisterLabel,
        auraRadiusM: sp.auraRadiusM,
        auraText: sp.auraText,
        auraSummary: sp.auraSummary,
        lit: sp.lit,
        statusLabel: sp.statusLabel,
        selected: sp.selected,
        actionLabel: sp.actionLabel,
        accent: sp.accent,
      })),
      spireShortTally: sm.shortTally,
      spireTally: sm.tallyText,
      selectedSpireId: sm.selectedSpireId,
      slashFilter: pm.elementFilter,
      slashes: pm.entries.map((sl) => ({
        id: sl.id,
        element: sl.element,
        name: sl.name,
        radiusM: sl.radiusM,
        radiusText: sl.radiusText,
        cutTag: sl.cutTag,
        slashSummary: sl.slashSummary,
        effectSummary: sl.effectSummary,
        mastered: sl.mastered,
        selected: sl.selected,
        accent: sl.accent,
      })),
      slashTally: pm.tallyText,
      selectedSlashId: pm.selectedSlashId,
      words: VESPER_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onRequiemMode: () => {
        state.standingMode = 'requiem';
      },
      onSolsticeMode: () => {
        state.standingMode = 'solstice';
      },
      onSpireFilter: (f) => sm.onFilter(f),
      onSelectSpire: (id) => sm.onSelectSpire(id),
      onSlashFilter: (el) => pm.onElementFilter(el),
      onSelectSlash: (id) => pm.onSelectSlash(id),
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
      vesper,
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
// 2. Vesper 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('vesper 2-page spread renders fresh, endgame (4/4 lit, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof vesperPages, 'function');
  assert.equal(typeof vesperLeftPage, 'function');
  assert.equal(typeof vesperRightPage, 'function');
  assert.equal(typeof vesperFocusId, 'function');
  assert.equal(typeof vesperRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(VESPER_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(VESPER_WORDS.requiemTab, SMALL) <= 26, 'requiemTab (OATHS) fits 30px pill');
  assert.ok(measure(VESPER_WORDS.solsticeTab, SMALL) <= 26, 'solsticeTab (ARBOR) fits 30px pill');
  assert.ok(measure(VESPER_WORDS.vesperTab, SMALL) <= 28, 'vesperTab (SPIRE) fits 32px pill');
  assert.ok(measure(VESPER_WORDS.slashFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(VESPER_WORDS.slashFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(VESPER_WORDS.slashFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(VESPER_WORDS.slashFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(VESPER_WORDS.slashFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Unlit: 0/4 lit + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveVesperJournal({
      standingMode: 'vesper',
      flags: new Set(),
      dim: 0,
      spireFilter: 'all',
      selectedSpireId: null,
      slashFilter: 'all',
      selectedSlashId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.vesper!.spireShortTally, '0/4');
    assert.equal(freshView.vesper!.spires.length, 4);
    assert.equal(freshView.vesper!.slashes.length, 4);
    assert.equal(vesperFocusId(freshView.vesper!), 'vs.sp.solar_lantern_spire');
    assert.equal(vesperRightFocusId(freshView.vesper!), 'vs.sl.solar_radiant_draw');
    auditBookSpread(freshView, ui, w, h, `vesper-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 lit + 4/4 mastered + focused spire & focused slash
    const endgameHarness = createInteractiveVesperJournal({
      standingMode: 'vesper',
      flags: new Set([
        'spire:all',
        'slash:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      spireFilter: 'all',
      selectedSpireId: 'nightlord_eclipse_belfry',
      slashFilter: 'all',
      selectedSlashId: 'nightlord_void_sever',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.vesper!.spireShortTally, '4/4');
    assert.equal(
      endgameView.vesper!.spireTally,
      tx('ui.books:vs_sp_tally', { n: 4 }) || '4/4 lit',
    );
    assert.equal(
      endgameView.vesper!.slashTally,
      tx('ui.books:vs_sl_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.vesper!.spires.filter((sp) => sp.lit).length, 4);
    assert.equal(endgameView.vesper!.slashes.filter((sl) => sl.mastered).length, 4);
    assert.equal(vesperFocusId(endgameView.vesper!), 'vs.sp.nightlord_eclipse_belfry');
    assert.equal(vesperRightFocusId(endgameView.vesper!), 'vs.sl.nightlord_void_sever');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `vesper-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted spire filter chips
    for (const sfKey of SPIRE_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `vs.sf.${sfKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts vs.sf.${sfKey}`);
      assert.ok(
        measure(VESPER_WORDS.spireFilters[sfKey], SMALL) <= chip.w - 4,
        `${w}x${h}: vs.sf.${sfKey} label "${VESPER_WORDS.spireFilters[sfKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Slash Arts") and vs.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'vs.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts vs.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before vs.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(VESPER_WORDS.rightTitle, rightHeadingNode.w),
      VESPER_WORDS.rightTitle,
      `${w}x${h}: right heading "${VESPER_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(VESPER_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'vs.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: vs.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and vs.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'vs.tab.atlas',
      'vs.tab.requiem',
      'vs.tab.solstice',
      'vs.tab.vesper',
      'vs.sf.all',
      'vs.sf.lit',
      'vs.sf.unlit',
      'vs.left.tally',
      'vs.right.tally',
      'vs.ef.all',
      'vs.ef.solar',
      'vs.ef.frost',
      'vs.ef.storm',
      'vs.ef.void',
      'vs.sp.solar_lantern_spire',
      'vs.sp.glacial_bell_shrine',
      'vs.sp.tempest_beacon_minaret',
      'vs.sp.nightlord_eclipse_belfry',
      'vs.sl.solar_radiant_draw',
      'vs.sl.glacial_mirror_sever',
      'vs.sl.tempest_gale_judgement',
      'vs.sl.nightlord_void_sever',
    ];
    for (const vsId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === vsId),
        `${w}x${h}: endgame Vesper mounts ${vsId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'vs.tab.vesper' && t.text === 'SPIRE'),
      `${w}x${h}: vs.tab.vesper renders "SPIRE" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Celestial Spires + 4 Phantom Slashes) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...CELESTIAL_SPIRE_KEYS.map((id) => `vs.sp.${id}`),
      ...PHANTOM_SLASH_KEYS.map((id) => `vs.sl.${id}`),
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

    // 2c. Filtered single-item state: 1 lit spire + solar slash filter
    const singleItemHarness = createInteractiveVesperJournal({
      standingMode: 'vesper',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      spireFilter: 'lit',
      selectedSpireId: 'solar_lantern_spire',
      slashFilter: 'solar',
      selectedSlashId: 'solar_radiant_draw',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.vesper!.spires.map((s) => s.id),
      ['solar_lantern_spire'],
    );
    assert.deepEqual(
      singleItemView.vesper!.slashes.map((s) => s.id),
      ['solar_radiant_draw'],
    );
    auditBookSpread(singleItemView, ui, w, h, `vesper-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: lit when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveVesperJournal({
      standingMode: 'vesper',
      flags: new Set(),
      dim: 0,
      spireFilter: 'lit',
      selectedSpireId: 'solar_lantern_spire',
      slashFilter: 'frost',
      selectedSlashId: 'glacial_mirror_sever',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.vesper!.spireShortTally, '0/4');
    assert.equal(starterEmptyView.vesper!.spires.length, 0);
    assert.deepEqual(
      starterEmptyView.vesper!.slashes.map((sl) => sl.id),
      ['glacial_mirror_sever'],
    );
    assert.equal(vesperFocusId(starterEmptyView.vesper!), 'vs.sf.lit');
    assert.equal(vesperRightFocusId(starterEmptyView.vesper!), 'vs.sl.glacial_mirror_sever');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `vesper-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'vs.sp.empty'),
      `${w}x${h}: lit filter at 0/4 mounts vs.sp.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'vs.sl.glacial_mirror_sever'),
      `${w}x${h}: frost filter mounts vs.sl.glacial_mirror_sever`,
    );

    // 2e. Endgame Empty Filter: unlit when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveVesperJournal({
      standingMode: 'vesper',
      flags: new Set(['spire:all', 'slash:all']),
      dim: 3,
      spireFilter: 'unlit',
      selectedSpireId: null,
      slashFilter: 'void',
      selectedSlashId: 'nightlord_void_sever',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.vesper!.spires.length, 0);
    assert.deepEqual(
      endgameEmptyView.vesper!.slashes.map((sl) => sl.id),
      ['nightlord_void_sever'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `vesper-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'vs.sp.empty'),
      `${w}x${h}: unlit filter at 4/4 mounts vs.sp.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'vs.sl.nightlord_void_sever'),
      `${w}x${h}: void filter mounts vs.sl.nightlord_void_sever`,
    );

    // 2f. Explicit empty right-page slash state mounts vs.sl.empty and falls back focus to vs.ef.storm
    const emptySlashBase = freshHarness.buildView();
    const emptySlashSpread: VesperSpreadView = {
      ...emptySlashBase.vesper!,
      slashFilter: 'storm',
      slashes: [],
      selectedSlashId: null,
    };
    assert.equal(vesperRightFocusId(emptySlashSpread), 'vs.ef.storm');
    const emptySlashAudit = auditBookSpread(
      { ...emptySlashBase, vesper: emptySlashSpread },
      ui,
      w,
      h,
      `vesper-empty-slash/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptySlashAudit.nodes.some((n) => n.id === 'vs.sl.empty'),
      `${w}x${h}: empty slash list mounts vs.sl.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Vesper 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Vesper (SPIRE) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveVesperJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      spireFilter: 'all',
      selectedSpireId: null,
      slashFilter: 'all',
      selectedSlashId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.vesper (SPIRE) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-vesper/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.vesper',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.vesper' && t.text === 'SPIRE'),
      `${w}x${h}: jr.atlas.vesper renders "SPIRE" with zero truncation`,
    );

    // Activate jr.atlas.vesper -> switches to standingMode: 'vesper'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.vesper')!.node);
    assert.equal(
      harness.state.standingMode,
      'vesper',
      `${w}x${h}: activating jr.atlas.vesper enters vesper mode`,
    );

    // 3b. Click every spire filter chip (vs.sf.lit / unlit / all)
    for (const sfKey of ['lit', 'unlit', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `vs-pre-sf-${sfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `vs.sf.${sfKey}`);
      assert.ok(chip, `${w}x${h}: spire filter chip vs.sf.${sfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.spireFilter, sfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.vesper!.spireFilter, sfKey);
      if (sfKey === 'lit') assert.equal(nextView.vesper!.spires.length, 2);
      if (sfKey === 'unlit') assert.equal(nextView.vesper!.spires.length, 2);
      if (sfKey === 'all') assert.equal(nextView.vesper!.spires.length, 4);
      auditBookSpread(nextView, ui, w, h, `vs-sf-${sfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental slash filter chip (vs.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `vs-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `vs.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: slash filter chip vs.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.slashFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.vesper!.slashFilter, efKey);
      assert.equal(nextView.vesper!.slashes.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `vs-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every celestial spire card (select & toggle off)
    for (const spId of CELESTIAL_SPIRE_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `vs-pre-sp-${spId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `vs.sp.${spId}`);
      assert.ok(card, `${w}x${h}: spire card vs.sp.${spId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedSpireId, spId);
      auditBookSpread(harness.buildView(), ui, w, h, `vs-sp-${spId}/${w}x${h}`, violations);
    }
    const curSpCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `vs-sp-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `vs.sp.${harness.state.selectedSpireId}`)!;
    activateNode(curSpCard.node);
    assert.equal(
      harness.state.selectedSpireId,
      null,
      `${w}x${h}: re-clicking celestial spire toggles focus off`,
    );

    // 3e. Click every phantom slash card (select & toggle off)
    for (const slId of PHANTOM_SLASH_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `vs-pre-sl-${slId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `vs.sl.${slId}`);
      assert.ok(card, `${w}x${h}: slash card vs.sl.${slId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedSlashId, slId);
      auditBookSpread(harness.buildView(), ui, w, h, `vs-sl-${slId}/${w}x${h}`, violations);
    }
    const curSlCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `vs-sl-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `vs.sl.${harness.state.selectedSlashId}`)!;
    activateNode(curSlCard.node);
    assert.equal(
      harness.state.selectedSlashId,
      null,
      `${w}x${h}: re-clicking phantom slash toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select spires 0..3 and focus vs.sp.*
    harness.state.selectedSpireId = null;
    for (let i = 0; i < CELESTIAL_SPIRE_KEYS.length; i++) {
      const expectedSp = CELESTIAL_SPIRE_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedSpireId, expectedSp);
      assert.equal(ui.focused(), `vs.sp.${expectedSp}`);
    }

    // Left-page focus (vs.sp.* / vs.sf.*): ArrowRight / ArrowLeft cycle spire filter chips
    ui.focusOn('vs.sf.all');
    harness.state.spireFilter = 'all';
    const kSfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-sfr1/${w}x${h}`, violations);
    kSfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.spireFilter, 'lit');
    assert.equal(ui.focused(), 'vs.sf.lit');

    const kSfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-sfr2/${w}x${h}`, violations);
    kSfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.spireFilter, 'unlit');
    assert.equal(ui.focused(), 'vs.sf.unlit');

    const kSfLeft = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-sfl1/${w}x${h}`, violations);
    kSfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.spireFilter, 'lit');
    assert.equal(ui.focused(), 'vs.sf.lit');

    // Enter on focused vs.sf.all restores 'all'
    ui.focusOn('vs.sf.all');
    const kEnterSf = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-enter-sf/${w}x${h}`, violations);
    kEnterSf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.spireFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through spires & Enter selects focused spire
    harness.state.selectedSpireId = 'solar_lantern_spire';
    ui.focusOn('vs.sp.solar_lantern_spire');
    const kSpDn = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-spdn/${w}x${h}`, violations);
    kSpDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedSpireId, 'glacial_bell_shrine');
    assert.equal(ui.focused(), 'vs.sp.glacial_bell_shrine');

    const kSpUp = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-spup/${w}x${h}`, violations);
    kSpUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedSpireId, 'solar_lantern_spire');
    assert.equal(ui.focused(), 'vs.sp.solar_lantern_spire');

    // Enter on focused vs.sp.tempest_beacon_minaret selects it
    ui.focusOn('vs.sp.tempest_beacon_minaret');
    const kEnterSp = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-enter-sp/${w}x${h}`, violations);
    kEnterSp.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSpireId, 'tempest_beacon_minaret');

    // Right-page focus (vs.ef.* / vs.sl.*): ArrowRight / ArrowLeft cycle elemental slash filters
    ui.focusOn('vs.ef.all');
    harness.state.slashFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.slashFilter, 'solar');
    assert.equal(ui.focused(), 'vs.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.slashFilter, 'frost');
    assert.equal(ui.focused(), 'vs.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.slashFilter, 'solar');

    // Enter on focused vs.ef.all restores 'all'
    ui.focusOn('vs.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.slashFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through slashes & Enter selects/toggles focused slash
    harness.state.selectedSlashId = 'solar_radiant_draw';
    ui.focusOn('vs.sl.solar_radiant_draw');
    const kSlDn = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-sldn/${w}x${h}`, violations);
    kSlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedSlashId, 'glacial_mirror_sever');
    assert.equal(ui.focused(), 'vs.sl.glacial_mirror_sever');

    const kSlUp = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-slup/${w}x${h}`, violations);
    kSlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedSlashId, 'solar_radiant_draw');

    ui.focusOn('vs.sl.nightlord_void_sever');
    const kEnterSl = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-enter-sl/${w}x${h}`, violations);
    kEnterSl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSlashId, 'nightlord_void_sever');

    // Enter again on already-selected slash toggles selection off
    const kEnterSlOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `vs-k-enter-sl-off/${w}x${h}`,
      violations,
    );
    kEnterSlOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSlashId, null);

    // Tab traversal across focusable nodes on the Vesper spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-tab-nav/${w}x${h}`, violations);
    const focusableVsIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('vs.'))
      .map((n) => n.id);
    assert.ok(
      focusableVsIds.length >= 16,
      `${w}x${h}: Vesper exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableVsIds.length})`,
    );
    ui.focusOn(focusableVsIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: requiem, solstice, atlas -> round-trip to vesper
    ui.focusOn('vs.tab.requiem');
    const kTabRequiem = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-tab-rq/${w}x${h}`, violations);
    kTabRequiem.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'requiem');

    harness.state.standingMode = 'vesper';
    ui.focusOn('vs.tab.solstice');
    const kTabSolstice = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-tab-sl/${w}x${h}`, violations);
    kTabSolstice.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'solstice');

    harness.state.standingMode = 'vesper';
    ui.focusOn('vs.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `vs-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'vesper';
    const vsRound = auditBookSpread(harness.buildView(), ui, w, h, `vs-round/${w}x${h}`, violations);
    activateNode(vsRound.nodes.find((n) => n.id === 'vs.tab.requiem')!.node);
    assert.equal(harness.state.standingMode, 'requiem');
    activateNode(vsRound.nodes.find((n) => n.id === 'vs.tab.solstice')!.node);
    assert.equal(harness.state.standingMode, 'solstice');
    activateNode(vsRound.nodes.find((n) => n.id === 'vs.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.vesper')!.node);
    assert.equal(
      harness.state.standingMode,
      'vesper',
      `${w}x${h}: jr.atlas.vesper round-trips back to vesper`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Vesper navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:vs_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:vs_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogVsKeys = textIds().filter((id) => id.startsWith('ui.books:vs_'));
  assert.equal(
    catalogVsKeys.length,
    50,
    `catalog must include all 50 ui.books:vs_* keys (found ${catalogVsKeys.length})`,
  );

  const litStatusKey = ['ui.books:vs_sp_lit', 'ui.books:vs_sp_aglow'].find((k) => hasText(k));
  const unlitStatusKey = [
    'ui.books:vs_sp_unlit',
    'ui.books:vs_sp_dimmed',
    'ui.books:vs_sp_dim',
  ].find((k) => hasText(k));
  assert.ok(litStatusKey, 'catalog includes lit spire status key (vs_sp_lit / vs_sp_aglow)');
  assert.ok(
    unlitStatusKey,
    'catalog includes unlit spire status key (vs_sp_unlit / vs_sp_dimmed / vs_sp_dim)',
  );

  const expectedVsKeys = [
    'ui.books:vs_tab',
    'ui.books:vs_left_title',
    'ui.books:vs_right_title',
    'ui.books:vs_sf_all',
    'ui.books:vs_sf_lit',
    'ui.books:vs_sf_unlit',
    'ui.books:vs_sp_short',
    'ui.books:vs_sp_tally',
    litStatusKey,
    unlitStatusKey,
    'ui.books:vs_sp_sel',
    'ui.books:vs_sp_pick',
    'ui.books:vs_sp_rad',
    'ui.books:vs_sp_empty',
    'ui.books:vs_sp_n.solar_lantern_spire',
    'ui.books:vs_sp_n.glacial_bell_shrine',
    'ui.books:vs_sp_n.tempest_beacon_minaret',
    'ui.books:vs_sp_n.nightlord_eclipse_belfry',
    'ui.books:vs_sp_c.solar_lantern_spire',
    'ui.books:vs_sp_c.glacial_bell_shrine',
    'ui.books:vs_sp_c.tempest_beacon_minaret',
    'ui.books:vs_sp_c.nightlord_eclipse_belfry',
    'ui.books:vs_sp_a.solar_lantern_spire',
    'ui.books:vs_sp_a.glacial_bell_shrine',
    'ui.books:vs_sp_a.tempest_beacon_minaret',
    'ui.books:vs_sp_a.nightlord_eclipse_belfry',
    'ui.books:vs_ef_all',
    'ui.books:vs_ef_solar',
    'ui.books:vs_ef_frost',
    'ui.books:vs_ef_storm',
    'ui.books:vs_ef_void',
    'ui.books:vs_sl_tally',
    'ui.books:vs_sl_rad',
    'ui.books:vs_sl_empty',
    'ui.books:vs_sl_n.solar_radiant_draw',
    'ui.books:vs_sl_n.glacial_mirror_sever',
    'ui.books:vs_sl_n.tempest_gale_judgement',
    'ui.books:vs_sl_n.nightlord_void_sever',
    'ui.books:vs_sl_t.solar_radiant_draw',
    'ui.books:vs_sl_t.glacial_mirror_sever',
    'ui.books:vs_sl_t.tempest_gale_judgement',
    'ui.books:vs_sl_t.nightlord_void_sever',
    'ui.books:vs_sl_w.solar_radiant_draw',
    'ui.books:vs_sl_w.glacial_mirror_sever',
    'ui.books:vs_sl_w.tempest_gale_judgement',
    'ui.books:vs_sl_w.nightlord_void_sever',
    'ui.books:vs_sl_e.solar_radiant_draw',
    'ui.books:vs_sl_e.glacial_mirror_sever',
    'ui.books:vs_sl_e.tempest_gale_judgement',
    'ui.books:vs_sl_e.nightlord_void_sever',
  ] as const;

  assert.equal(expectedVsKeys.length, 50, 'expectedVsKeys enumerates all 50 ui.books:vs_* keys');

  const allAuditKeys = Array.from(new Set([...expectedVsKeys, ...catalogVsKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedVsKeys matches catalog ui.books:vs_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '6.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertVesperPixelFontSafe(resolved, key, TEXT);
    assertVesperPixelFontSafe(resolved, key, SMALL);
  }
});
