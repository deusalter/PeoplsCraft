// Milestone C41 QA & Visual Audit Tests:
// 1. covenantObelisksModel & novaPillarsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Covenant Oath-Obelisks:
//    solar_covenant_obelisk, glacial_oath_pillar, tempest_gale_monolith, nightlord_eclipse_stele;
//    exact aura radii 22m, 18m, 24m, 20m; all 4 Elemental Nova-Pillar Combat Arts:
//    solar_zenith_column, glacial_spire_eruption, tempest_fulmination_pillar, nightlord_abyssal_pillar;
//    exact nova radii 6.5m, 6m, 7.5m, 8m; exact elements solar, frost, storm, void).
// 2. Eclipse 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/dormant (0/4 sworn, 0/4 mastered), full endgame (4/4 sworn, 4/4 mastered,
//    focused obelisk + focused nova pillar), filtered single-item, starter empty filter
//    (sworn when 0/4 + frost filter), endgame empty filter (dormant when 4/4 + void filter),
//    empty pillar list (ec.np.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Nova Pillars") and ec.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    ec.* nodes (ec.tab.*, ec.of.*, ec.ob.*, ec.ef.*, ec.np.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.eclipse
//    (PACTS) with zero overlap/truncation, switches to 'eclipse', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across obelisk filters, obelisks,
//    elemental pillar filters, nova pillars (select/toggle), and tab jumps
//    (atlas / aegis / beacon / eclipse) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:ec_* catalog coverage:
//    every ec_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  COVENANT_OBELISK_KEYS,
  type EclipseSpreadView,
  type EclipseWords,
  NOVA_PILLAR_KEYS,
  OBELISK_FILTER_KEYS,
  PILLAR_FILTER_KEYS,
  eclipseFocusId,
  eclipseLeftPage,
  eclipsePages,
  eclipseRightFocusId,
  eclipseRightPage,
} from '../../src/ui/kit/screens/books/eclipse';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  COVENANT_OBELISK_IDS,
  NOVA_PILLAR_IDS,
  OBELISK_FILTERS,
  PILLAR_ELEMENT_FILTERS,
  covenantObelisksModel,
  getObelisksPillarsRev,
  getObelisksPillarsState,
  normalizeCovenantObeliskId,
  normalizeNovaPillarId,
  normalizeObeliskFilter,
  normalizePillarElementFilter,
  novaPillarsModel,
  resetObelisksPillarsState,
  selectCovenantObelisk,
  selectNovaPillar,
  setObeliskFilter,
  setPillarFilter,
} from '../../src/ui/models/obelisksPillarsGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type CovenantObeliskId = (typeof COVENANT_OBELISK_IDS)[number];
type ObeliskFilter = (typeof OBELISK_FILTERS)[number];
type NovaPillarId = (typeof NOVA_PILLAR_IDS)[number];
type PillarElementFilter = (typeof PILLAR_ELEMENT_FILTERS)[number];
type CovenantObeliskKey = (typeof COVENANT_OBELISK_KEYS)[number];
type ObeliskFilterKey = (typeof OBELISK_FILTER_KEYS)[number];
type NovaPillarKey = (typeof NOVA_PILLAR_KEYS)[number];
type PillarFilterKey = (typeof PILLAR_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Covenant Oath-Obelisks & Elemental Nova-Pillar Combat Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (eclipse.ts folds macrons via NFD).
 */
function assertEclipsePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedObeliskId',
  'elementFilter',
  'selectedPillarId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertEclipsePixelFontSafe(value, path, TEXT);
      assertEclipsePixelFontSafe(value, path, SMALL);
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
  'jr.atlas.eclipse',
  'jr.atlas.g.',
  'ec.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('ec.'))) {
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
// 1. Pure covenantObelisksModel, novaPillarsModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('covenantObelisksModel & novaPillarsModel cover fresh/dormant state, exact aura & nova radii, alias normalization, sworn/dormant & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetObelisksPillarsState();

  assert.deepEqual([...COVENANT_OBELISK_IDS], [
    'solar_covenant_obelisk',
    'glacial_oath_pillar',
    'tempest_gale_monolith',
    'nightlord_eclipse_stele',
  ]);
  assert.deepEqual([...COVENANT_OBELISK_KEYS], [...COVENANT_OBELISK_IDS]);
  assert.deepEqual([...OBELISK_FILTERS], ['all', 'sworn', 'dormant']);
  assert.deepEqual([...OBELISK_FILTER_KEYS], [...OBELISK_FILTERS]);

  assert.deepEqual([...NOVA_PILLAR_IDS], [
    'solar_zenith_column',
    'glacial_spire_eruption',
    'tempest_fulmination_pillar',
    'nightlord_abyssal_pillar',
  ]);
  assert.deepEqual([...NOVA_PILLAR_KEYS], [...NOVA_PILLAR_IDS]);
  assert.deepEqual([...PILLAR_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...PILLAR_FILTER_KEYS], [...PILLAR_ELEMENT_FILTERS]);

  const swornStatusWord = firstCatalogText(
    ['ui.books:ec_ob_sworn', 'ui.books:ec_ob_swrn', 'ui.books:ec_ob_pledged', 'ui.books:ec_ob_bound'],
    'Sworn',
  );
  const dormantStatusWord = firstCatalogText(
    ['ui.books:ec_ob_dorm', 'ui.books:ec_ob_dormant', 'ui.books:ec_ob_unsworn', 'ui.books:ec_ob_sealed'],
    'Dormant',
  );

  // 1a. Fresh / dormant state {} -> 0/4 sworn obelisks & 0/4 mastered nova pillars + exact stats
  const freshObelisks = covenantObelisksModel({ dim: 0 });
  assert.equal(freshObelisks.filter, 'all');
  assert.equal(freshObelisks.all.length, 4);
  assert.equal(freshObelisks.entries.length, 4);
  assert.equal(freshObelisks.swornCount, 0);
  assert.equal(freshObelisks.totalCount, 4);
  assert.equal(freshObelisks.shortTally, tx('ui.books:ec_ob_short', { n: 0 }) || '0/4');
  assert.equal(freshObelisks.tallyText, tx('ui.books:ec_ob_tally', { n: 0 }) || '0/4 sworn');
  assert.equal(freshObelisks.selectedObeliskId, null);

  const expectedObelisks: readonly [CovenantObeliskId, number, string][] = [
    ['solar_covenant_obelisk', 22, '22m'],
    ['glacial_oath_pillar', 18, '18m'],
    ['tempest_gale_monolith', 24, '24m'],
    ['nightlord_eclipse_stele', 20, '20m'],
  ];
  for (let i = 0; i < expectedObelisks.length; i++) {
    const [id, auraRadiusM, auraText] = expectedObelisks[i];
    const ob = freshObelisks.all[i];
    assert.equal(ob.id, id);
    assert.equal(ob.auraRadiusM, auraRadiusM);
    assert.equal(ob.auraText, auraText);
    assert.ok(ob.name.length > 0, `obelisk ${id} has non-empty name`);
    assert.ok(ob.siteLabel.length > 0, `obelisk ${id} has non-empty siteLabel`);
    assert.ok(ob.auraSummary.length > 0, `obelisk ${id} has non-empty auraSummary`);
    assert.ok(ob.accent.length > 0, `obelisk ${id} has accent`);
    assert.equal(ob.sworn, false);
    assert.equal(ob.selected, false);
    assert.equal(ob.statusLabel, dormantStatusWord);
    assert.equal(ob.actionLabel, tx('ui.books:ec_ob_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshObelisks, 'covenantObelisksModel(fresh)');

  const freshPillars = novaPillarsModel({});
  assert.equal(freshPillars.elementFilter, 'all');
  assert.equal(freshPillars.all.length, 4);
  assert.equal(freshPillars.entries.length, 4);
  assert.equal(freshPillars.masteredCount, 0);
  assert.equal(freshPillars.totalCount, 4);
  assert.equal(freshPillars.tallyText, tx('ui.books:ec_np_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshPillars.selectedPillarId, null);

  const expectedPillars: readonly [
    NovaPillarId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_zenith_column', 'solar', 6.5, '6.5m'],
    ['glacial_spire_eruption', 'frost', 6, '6m'],
    ['tempest_fulmination_pillar', 'storm', 7.5, '7.5m'],
    ['nightlord_abyssal_pillar', 'void', 8, '8m'],
  ];
  for (let i = 0; i < expectedPillars.length; i++) {
    const [id, element, radiusM, radiusText] = expectedPillars[i];
    const np = freshPillars.all[i];
    assert.equal(np.id, id);
    assert.equal(np.element, element);
    assert.equal(np.radiusM, radiusM);
    assert.equal(np.radiusText, radiusText);
    assert.ok(np.name.length > 0, `pillar ${id} has non-empty name`);
    assert.ok(np.novaTag.length > 0, `pillar ${id} has non-empty novaTag`);
    assert.ok(np.beamSummary.length > 0, `pillar ${id} has non-empty beamSummary`);
    assert.ok(np.effectSummary.length > 0, `pillar ${id} has non-empty effectSummary`);
    assert.ok(np.accent.length > 0, `pillar ${id} has accent`);
    assert.equal(np.mastered, false);
    assert.equal(np.selected, false);
  }
  assertAllDisplayStringsSafe(freshPillars, 'novaPillarsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const obeliskAliases: readonly [string | null | undefined, CovenantObeliskId | null][] = [
    ['solar_covenant_obelisk', 'solar_covenant_obelisk'],
    ['covenant_obelisk', 'solar_covenant_obelisk'],
    ['solar', 'solar_covenant_obelisk'],
    ['ignis', 'solar_covenant_obelisk'],
    ['luminarch', 'solar_covenant_obelisk'],
    ['  SOLAR-COVENANT-OBELISK  ', 'solar_covenant_obelisk'],
    ['glacial_oath_pillar', 'glacial_oath_pillar'],
    ['oath_pillar', 'glacial_oath_pillar'],
    ['glacial', 'glacial_oath_pillar'],
    ['frost', 'glacial_oath_pillar'],
    ['glacies', 'glacial_oath_pillar'],
    ['  Glacial Oath Pillar ', 'glacial_oath_pillar'],
    ['tempest_gale_monolith', 'tempest_gale_monolith'],
    ['gale_monolith', 'tempest_gale_monolith'],
    ['tempest', 'tempest_gale_monolith'],
    ['storm', 'tempest_gale_monolith'],
    ['vajra', 'tempest_gale_monolith'],
    ['  TEMPEST-GALE-MONOLITH  ', 'tempest_gale_monolith'],
    ['nightlord_eclipse_stele', 'nightlord_eclipse_stele'],
    ['eclipse_stele', 'nightlord_eclipse_stele'],
    ['nightlord', 'nightlord_eclipse_stele'],
    ['void', 'nightlord_eclipse_stele'],
    ['kalanasa', 'nightlord_eclipse_stele'],
    ['  Nightlord Eclipse Stele ', 'nightlord_eclipse_stele'],
    ['', null],
    ['   ', null],
    ['unknown_obelisk', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of obeliskAliases) {
    assert.equal(
      normalizeCovenantObeliskId(raw),
      expected,
      `normalizeCovenantObeliskId(${JSON.stringify(raw)})`,
    );
  }

  const obeliskFilterAliases: readonly [string | null | undefined, ObeliskFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['sworn', 'sworn'],
    ['pledged', 'sworn'],
    ['active', 'sworn'],
    ['  SWORN  ', 'sworn'],
    ['  PLEDGED  ', 'sworn'],
    ['dormant', 'dormant'],
    ['unsworn', 'dormant'],
    ['  DORMANT  ', 'dormant'],
    ['  UNSWORN  ', 'dormant'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of obeliskFilterAliases) {
    assert.equal(
      normalizeObeliskFilter(raw),
      expected,
      `normalizeObeliskFilter(${JSON.stringify(raw)})`,
    );
  }

  const pillarAliases: readonly [string | null | undefined, NovaPillarId | null][] = [
    ['solar_zenith_column', 'solar_zenith_column'],
    ['zenith_column', 'solar_zenith_column'],
    ['solar', 'solar_zenith_column'],
    ['ignis', 'solar_zenith_column'],
    ['luminarch', 'solar_zenith_column'],
    ['  SOLAR-ZENITH-COLUMN  ', 'solar_zenith_column'],
    ['glacial_spire_eruption', 'glacial_spire_eruption'],
    ['spire_eruption', 'glacial_spire_eruption'],
    ['glacial', 'glacial_spire_eruption'],
    ['frost', 'glacial_spire_eruption'],
    ['glacies', 'glacial_spire_eruption'],
    ['  Spire Eruption ', 'glacial_spire_eruption'],
    ['tempest_fulmination_pillar', 'tempest_fulmination_pillar'],
    ['fulmination_pillar', 'tempest_fulmination_pillar'],
    ['tempest', 'tempest_fulmination_pillar'],
    ['storm', 'tempest_fulmination_pillar'],
    ['vajra', 'tempest_fulmination_pillar'],
    ['  FULMINATION-PILLAR  ', 'tempest_fulmination_pillar'],
    ['nightlord_abyssal_pillar', 'nightlord_abyssal_pillar'],
    ['abyssal_pillar', 'nightlord_abyssal_pillar'],
    ['nightlord', 'nightlord_abyssal_pillar'],
    ['void', 'nightlord_abyssal_pillar'],
    ['kalanasa', 'nightlord_abyssal_pillar'],
    ['  Abyssal Pillar ', 'nightlord_abyssal_pillar'],
    ['', null],
    ['   ', null],
    ['unknown_pillar', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of pillarAliases) {
    assert.equal(
      normalizeNovaPillarId(raw),
      expected,
      `normalizeNovaPillarId(${JSON.stringify(raw)})`,
    );
  }

  const pillarFilterAliases: readonly [string | null | undefined, PillarElementFilter | null][] = [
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
  for (const [raw, expected] of pillarFilterAliases) {
    assert.equal(
      normalizePillarElementFilter(raw),
      expected,
      `normalizePillarElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Sworn/dormant filtering (all, sworn, dormant), dim, empty states,
  //     progression via flags & swornIds, selection preservation & fallback
  const emptySworn = covenantObelisksModel({
    flags: new Set(),
    dim: 0,
    filter: 'sworn',
  });
  assert.equal(emptySworn.filter, 'sworn');
  assert.equal(emptySworn.all.length, 4);
  assert.equal(
    emptySworn.entries.length,
    0,
    'sworn filter returns 0 entries at 0/4 sworn',
  );
  assert.equal(emptySworn.swornCount, 0);

  const allDormant = covenantObelisksModel({ flags: new Set(), dim: 0, filter: 'dormant' });
  assert.equal(allDormant.entries.length, 4, 'dormant filter returns all 4 at 0/4 sworn');

  // Partial 2/4 via boss/domain flags + dim
  const midSworn = covenantObelisksModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'sworn',
    selectedObeliskId: 'tempest_gale_monolith',
  });
  assert.equal(midSworn.swornCount, 2);
  assert.equal(midSworn.shortTally, '2/4');
  assert.deepEqual(
    midSworn.entries.map((ob) => ob.id),
    ['solar_covenant_obelisk', 'tempest_gale_monolith'],
  );
  assert.equal(midSworn.selectedObeliskId, 'tempest_gale_monolith');
  assert.equal(midSworn.entries[1].selected, true);
  assert.equal(midSworn.entries[1].actionLabel, tx('ui.books:ec_ob_sel') || 'Focused');
  assert.equal(midSworn.entries[1].statusLabel, swornStatusWord);

  // Selection preservation in model when selected obelisk is outside visible filter
  const midDormantWithOutOfFilterSel = covenantObelisksModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'dormant',
    selectedObeliskId: 'tempest_gale_monolith',
  });
  assert.deepEqual(
    midDormantWithOutOfFilterSel.entries.map((ob) => ob.id),
    ['glacial_oath_pillar', 'nightlord_eclipse_stele'],
  );
  assert.equal(
    midDormantWithOutOfFilterSel.selectedObeliskId,
    'tempest_gale_monolith',
    'selectedObeliskId preserved across filter change',
  );
  assert.equal(
    midDormantWithOutOfFilterSel.all.find((o) => o.id === 'tempest_gale_monolith')?.selected,
    true,
  );

  // Explicit swornIds alias resolution
  const aliasSworn = covenantObelisksModel({
    swornIds: ['covenant_obelisk', 'eclipse_stele'],
    dim: 1,
  });
  assert.equal(aliasSworn.swornCount, 2);
  assert.deepEqual(
    aliasSworn.all.map((ob) => ob.sworn),
    [true, false, false, true],
  );

  // Full 4/4 via obelisk:all / eclipse:all -> dormant filter empty
  const fullObelisks = covenantObelisksModel({
    flags: new Set(['obelisk:all', 'eclipse:all']),
    dim: 3,
    selectedObeliskId: 'nightlord_eclipse_stele',
  });
  assert.equal(fullObelisks.swornCount, 4);
  assert.equal(fullObelisks.shortTally, '4/4');
  assert.equal(fullObelisks.tallyText, tx('ui.books:ec_ob_tally', { n: 4 }) || '4/4 sworn');
  assert.ok(fullObelisks.all.every((ob) => ob.sworn));
  assert.equal(fullObelisks.all[3].selected, true);
  assertAllDisplayStringsSafe(fullObelisks, 'covenantObelisksModel(full)');

  const fullDormantEmpty = covenantObelisksModel({
    flags: new Set(['obelisk:all', 'eclipse:all']),
    dim: 3,
    filter: 'dormant',
  });
  assert.equal(
    fullDormantEmpty.entries.length,
    0,
    'dormant filter returns 0 entries at 4/4 sworn',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<PillarElementFilter, readonly NovaPillarId[]>> = {
    all: NOVA_PILLAR_IDS,
    solar: ['solar_zenith_column'],
    frost: ['glacial_spire_eruption'],
    storm: ['tempest_fulmination_pillar'],
    void: ['nightlord_abyssal_pillar'],
  };
  for (const el of PILLAR_ELEMENT_FILTERS) {
    const np = novaPillarsModel({
      flags: new Set(['pillar:all', 'eclipse:all']),
      elementFilter: el,
    });
    assert.equal(np.elementFilter, el);
    assert.equal(np.all.length, 4);
    assert.equal(np.masteredCount, 4);
    assert.deepEqual(
      np.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching nova pillar(s)`,
    );
    assertAllDisplayStringsSafe(np, `novaPillarsModel(filter:${el})`);
  }

  // Partial nova pillar mastery via boss/domain flags and masteredIds aliases
  const midPillars = novaPillarsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedPillarId: 'glacial_spire_eruption',
  });
  assert.equal(midPillars.masteredCount, 2);
  assert.equal(midPillars.tallyText, tx('ui.books:ec_np_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midPillars.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midPillars.all[1].selected, true);

  const aliasPillars = novaPillarsModel({
    masteredIds: ['fulmination_pillar', 'kalanasa'],
  });
  assert.equal(aliasPillars.masteredCount, 2);
  assert.deepEqual(
    aliasPillars.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const ofLog: ObeliskFilter[] = [];
  const obLog: CovenantObeliskId[] = [];
  const efLog: PillarElementFilter[] = [];
  const npLog: NovaPillarId[] = [];
  const revBeforeCustom = getObelisksPillarsRev();

  const customObelisks = covenantObelisksModel({
    filter: 'sworn',
    selectedObeliskId: 'tempest_gale_monolith',
    onFilter: (f) => ofLog.push(f),
    onSelectObelisk: (id) => obLog.push(id),
  });
  customObelisks.onFilter('dormant');
  customObelisks.onSelectObelisk('nightlord_eclipse_stele');

  const customPillars = novaPillarsModel({
    elementFilter: 'storm',
    selectedPillarId: 'tempest_fulmination_pillar',
    onElementFilter: (el) => efLog.push(el),
    onSelectPillar: (id) => npLog.push(id),
  });
  customPillars.onElementFilter('void');
  customPillars.onSelectPillar('nightlord_abyssal_pillar');

  assert.deepEqual(ofLog, ['dormant']);
  assert.deepEqual(obLog, ['nightlord_eclipse_stele']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(npLog, ['nightlord_abyssal_pillar']);
  assert.equal(
    getObelisksPillarsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setObeliskFilter, selectCovenantObelisk toggle on/off,
  //     setPillarFilter, selectNovaPillar toggle on/off, getObelisksPillarsRev bumps,
  //     resetObelisksPillarsState
  resetObelisksPillarsState();
  let rev = getObelisksPillarsRev();
  assert.deepEqual(getObelisksPillarsState(), {
    obeliskFilter: 'all',
    selectedObeliskId: null,
    pillarFilter: 'all',
    selectedPillarId: null,
  });

  setObeliskFilter('all');
  assert.equal(getObelisksPillarsRev(), rev, 'setting identical obeliskFilter is a no-op');
  setObeliskFilter('sworn');
  assert.equal(getObelisksPillarsRev(), ++rev, 'setObeliskFilter bumps rev');
  assert.equal(getObelisksPillarsState().obeliskFilter, 'sworn');

  selectCovenantObelisk('solar_covenant_obelisk');
  assert.equal(getObelisksPillarsRev(), ++rev, 'selectCovenantObelisk selects and bumps rev');
  assert.equal(getObelisksPillarsState().selectedObeliskId, 'solar_covenant_obelisk');

  // Toggle off when selecting the already-selected covenant obelisk
  selectCovenantObelisk('solar_covenant_obelisk');
  assert.equal(
    getObelisksPillarsRev(),
    ++rev,
    'selectCovenantObelisk toggles off when re-selected',
  );
  assert.equal(getObelisksPillarsState().selectedObeliskId, null);

  selectCovenantObelisk(null);
  assert.equal(
    getObelisksPillarsRev(),
    rev,
    'selectCovenantObelisk(null) when already null is idempotent',
  );

  selectCovenantObelisk('tempest_gale_monolith');
  assert.equal(getObelisksPillarsRev(), ++rev);
  selectCovenantObelisk(null);
  assert.equal(
    getObelisksPillarsRev(),
    ++rev,
    'selectCovenantObelisk(null) clears active selection',
  );
  assert.equal(getObelisksPillarsState().selectedObeliskId, null);

  setPillarFilter('all');
  assert.equal(getObelisksPillarsRev(), rev, 'setting identical pillarFilter is a no-op');
  setPillarFilter('frost');
  assert.equal(getObelisksPillarsRev(), ++rev, 'setPillarFilter bumps rev');
  assert.equal(getObelisksPillarsState().pillarFilter, 'frost');

  selectNovaPillar('nightlord_abyssal_pillar');
  assert.equal(getObelisksPillarsRev(), ++rev, 'selectNovaPillar selects and bumps rev');
  assert.equal(getObelisksPillarsState().selectedPillarId, 'nightlord_abyssal_pillar');

  // Toggle off when selecting the already-selected nova pillar
  selectNovaPillar('nightlord_abyssal_pillar');
  assert.equal(
    getObelisksPillarsRev(),
    ++rev,
    'selectNovaPillar toggles off when re-selected',
  );
  assert.equal(getObelisksPillarsState().selectedPillarId, null);

  selectNovaPillar(null);
  assert.equal(
    getObelisksPillarsRev(),
    rev,
    'selectNovaPillar(null) when already null is idempotent',
  );

  selectNovaPillar('solar_zenith_column');
  assert.equal(getObelisksPillarsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeObelisks = covenantObelisksModel();
  assert.equal(storeObelisks.filter, 'sworn');
  storeObelisks.onFilter('dormant');
  assert.equal(getObelisksPillarsRev(), ++rev);
  storeObelisks.onSelectObelisk('nightlord_eclipse_stele');
  assert.equal(getObelisksPillarsRev(), ++rev);
  assert.equal(getObelisksPillarsState().selectedObeliskId, 'nightlord_eclipse_stele');

  const storePillars = novaPillarsModel();
  assert.equal(storePillars.elementFilter, 'frost');
  assert.equal(storePillars.selectedPillarId, 'solar_zenith_column');
  storePillars.onElementFilter('void');
  assert.equal(getObelisksPillarsRev(), ++rev);
  storePillars.onSelectPillar('tempest_fulmination_pillar');
  assert.equal(getObelisksPillarsRev(), ++rev);
  assert.equal(getObelisksPillarsState().selectedPillarId, 'tempest_fulmination_pillar');

  resetObelisksPillarsState();
  assert.equal(getObelisksPillarsRev(), ++rev, 'resetObelisksPillarsState bumps rev when dirty');
  assert.deepEqual(getObelisksPillarsState(), {
    obeliskFilter: 'all',
    selectedObeliskId: null,
    pillarFilter: 'all',
    selectedPillarId: null,
  });
  resetObelisksPillarsState();
  assert.equal(getObelisksPillarsRev(), rev, 'second resetObelisksPillarsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Eclipse Interactive Harness for Tests 2 & 3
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

const ECLIPSE_WORDS: EclipseWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  aegisTab: tx('ui.books:ag_tab') || 'AEGIS',
  beaconTab: tx('ui.books:bc_tab') || 'ARCH',
  eclipseTab: tx('ui.books:ec_tab') || 'PACTS',
  leftTitle: tx('ui.books:ec_left_title') || 'Oath Obelisks',
  rightTitle: tx('ui.books:ec_right_title') || 'Nova Pillars',
  obeliskFilters: {
    all: tx('ui.books:ec_of_all') || 'ALL',
    sworn: tx('ui.books:ec_of_sworn') || 'SWORN',
    dormant: tx('ui.books:ec_of_dormant') || 'DORMANT',
  },
  pillarFilters: {
    all: tx('ui.books:ec_ef_all') || 'ALL',
    solar: tx('ui.books:ec_ef_solar') || 'SOLAR',
    frost: tx('ui.books:ec_ef_frost') || 'FROST',
    storm: tx('ui.books:ec_ef_storm') || 'STORM',
    void: tx('ui.books:ec_ef_void') || 'VOID',
  },
  emptyObelisk: tx('ui.books:ec_ob_empty') || 'No obelisks in this filter',
  emptyPillar: tx('ui.books:ec_np_empty') || 'No pillars in this element',
};

function createInteractiveEclipseJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  swornIds?: readonly string[];
  masteredIds?: readonly string[];
  obeliskFilter?: ObeliskFilterKey;
  selectedObeliskId?: CovenantObeliskKey | null;
  pillarFilter?: PillarFilterKey;
  selectedPillarId?: NovaPillarKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    obeliskFilter: (opts.obeliskFilter ?? 'all') as ObeliskFilterKey,
    selectedObeliskId:
      opts.selectedObeliskId !== undefined
        ? opts.selectedObeliskId
        : (null as CovenantObeliskKey | null),
    pillarFilter: (opts.pillarFilter ?? 'all') as PillarFilterKey,
    selectedPillarId:
      opts.selectedPillarId !== undefined
        ? opts.selectedPillarId
        : (null as NovaPillarKey | null),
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

    const om = covenantObelisksModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      swornIds: opts.swornIds,
      filter: state.obeliskFilter,
      selectedObeliskId: state.selectedObeliskId,
      onFilter: (f) => {
        state.obeliskFilter = f;
      },
      onSelectObelisk: (id) => {
        state.selectedObeliskId =
          opts.toggleSelection && state.selectedObeliskId === id ? null : id;
      },
    });

    const pm = novaPillarsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.pillarFilter,
      selectedPillarId: state.selectedPillarId,
      onElementFilter: (el) => {
        state.pillarFilter = el;
      },
      onSelectPillar: (id) => {
        state.selectedPillarId =
          opts.toggleSelection && state.selectedPillarId === id ? null : id;
      },
    });

    const eclipse: EclipseSpreadView = {
      obeliskFilter: om.filter,
      obelisks: om.entries.map((ob) => ({
        id: ob.id,
        name: ob.name,
        siteLabel: ob.siteLabel,
        auraRadiusM: ob.auraRadiusM,
        auraText: ob.auraText,
        auraSummary: ob.auraSummary,
        sworn: ob.sworn,
        statusLabel: ob.statusLabel,
        selected: ob.selected,
        actionLabel: ob.actionLabel,
        accent: ob.accent,
      })),
      obeliskShortTally: om.shortTally,
      obeliskTally: om.tallyText,
      selectedObeliskId: om.selectedObeliskId,
      pillarFilter: pm.elementFilter,
      pillars: pm.entries.map((np) => ({
        id: np.id,
        element: np.element,
        name: np.name,
        radiusM: np.radiusM,
        radiusText: np.radiusText,
        novaTag: np.novaTag,
        beamSummary: np.beamSummary,
        effectSummary: np.effectSummary,
        mastered: np.mastered,
        selected: np.selected,
        accent: np.accent,
      })),
      pillarTally: pm.tallyText,
      selectedPillarId: pm.selectedPillarId,
      words: ECLIPSE_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onAegisMode: () => {
        state.standingMode = 'aegis';
      },
      onBeaconMode: () => {
        state.standingMode = 'beacon';
      },
      onObeliskFilter: (f) => om.onFilter(f),
      onSelectObelisk: (id) => om.onSelectObelisk(id),
      onPillarFilter: (el) => pm.onElementFilter(el),
      onSelectPillar: (id) => pm.onSelectPillar(id),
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
      eclipse,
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
// 2. Eclipse 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('eclipse 2-page spread renders fresh, endgame (4/4 sworn, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof eclipsePages, 'function');
  assert.equal(typeof eclipseLeftPage, 'function');
  assert.equal(typeof eclipseRightPage, 'function');
  assert.equal(typeof eclipseFocusId, 'function');
  assert.equal(typeof eclipseRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(ECLIPSE_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(ECLIPSE_WORDS.aegisTab, SMALL) <= 26, 'aegisTab (AEGIS) fits 30px pill');
  assert.ok(measure(ECLIPSE_WORDS.beaconTab, SMALL) <= 26, 'beaconTab (ARCH) fits 30px pill');
  assert.ok(measure(ECLIPSE_WORDS.eclipseTab, SMALL) <= 28, 'eclipseTab (PACTS) fits 32px pill');
  assert.ok(measure(ECLIPSE_WORDS.pillarFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(ECLIPSE_WORDS.pillarFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(ECLIPSE_WORDS.pillarFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(ECLIPSE_WORDS.pillarFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(ECLIPSE_WORDS.pillarFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Dormant: 0/4 sworn + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveEclipseJournal({
      standingMode: 'eclipse',
      flags: new Set(),
      dim: 0,
      obeliskFilter: 'all',
      selectedObeliskId: null,
      pillarFilter: 'all',
      selectedPillarId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.eclipse!.obeliskShortTally, '0/4');
    assert.equal(freshView.eclipse!.obelisks.length, 4);
    assert.equal(freshView.eclipse!.pillars.length, 4);
    assert.equal(eclipseFocusId(freshView.eclipse!), 'ec.ob.solar_covenant_obelisk');
    assert.equal(eclipseRightFocusId(freshView.eclipse!), 'ec.np.solar_zenith_column');
    auditBookSpread(freshView, ui, w, h, `eclipse-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 sworn + 4/4 mastered + focused obelisk & focused nova pillar
    const endgameHarness = createInteractiveEclipseJournal({
      standingMode: 'eclipse',
      flags: new Set([
        'obelisk:all',
        'pillar:all',
        'eclipse:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      obeliskFilter: 'all',
      selectedObeliskId: 'nightlord_eclipse_stele',
      pillarFilter: 'all',
      selectedPillarId: 'nightlord_abyssal_pillar',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.eclipse!.obeliskShortTally, '4/4');
    assert.equal(
      endgameView.eclipse!.obeliskTally,
      tx('ui.books:ec_ob_tally', { n: 4 }) || '4/4 sworn',
    );
    assert.equal(
      endgameView.eclipse!.pillarTally,
      tx('ui.books:ec_np_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.eclipse!.obelisks.filter((ob) => ob.sworn).length, 4);
    assert.equal(endgameView.eclipse!.pillars.filter((np) => np.mastered).length, 4);
    assert.equal(eclipseFocusId(endgameView.eclipse!), 'ec.ob.nightlord_eclipse_stele');
    assert.equal(eclipseRightFocusId(endgameView.eclipse!), 'ec.np.nightlord_abyssal_pillar');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `eclipse-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted obelisk filter chips
    for (const ofKey of OBELISK_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `ec.of.${ofKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts ec.of.${ofKey}`);
      assert.ok(
        measure(ECLIPSE_WORDS.obeliskFilters[ofKey], SMALL) <= chip.w - 4,
        `${w}x${h}: ec.of.${ofKey} label "${ECLIPSE_WORDS.obeliskFilters[ofKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Nova Pillars") and ec.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'ec.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts ec.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before ec.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(ECLIPSE_WORDS.rightTitle, rightHeadingNode.w),
      ECLIPSE_WORDS.rightTitle,
      `${w}x${h}: right heading "${ECLIPSE_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(ECLIPSE_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'ec.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: ec.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and ec.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'ec.tab.atlas',
      'ec.tab.aegis',
      'ec.tab.beacon',
      'ec.tab.eclipse',
      'ec.of.all',
      'ec.of.sworn',
      'ec.of.dormant',
      'ec.left.tally',
      'ec.right.tally',
      'ec.ef.all',
      'ec.ef.solar',
      'ec.ef.frost',
      'ec.ef.storm',
      'ec.ef.void',
      'ec.ob.solar_covenant_obelisk',
      'ec.ob.glacial_oath_pillar',
      'ec.ob.tempest_gale_monolith',
      'ec.ob.nightlord_eclipse_stele',
      'ec.np.solar_zenith_column',
      'ec.np.glacial_spire_eruption',
      'ec.np.tempest_fulmination_pillar',
      'ec.np.nightlord_abyssal_pillar',
    ];
    for (const ecId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === ecId),
        `${w}x${h}: endgame Eclipse mounts ${ecId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'ec.tab.eclipse' && t.text === 'PACTS'),
      `${w}x${h}: ec.tab.eclipse renders "PACTS" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Covenant Obelisks + 4 Nova Pillars) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...COVENANT_OBELISK_KEYS.map((id) => `ec.ob.${id}`),
      ...NOVA_PILLAR_KEYS.map((id) => `ec.np.${id}`),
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

    // 2c. Filtered single-item state: 1 sworn obelisk + solar pillar filter
    const singleItemHarness = createInteractiveEclipseJournal({
      standingMode: 'eclipse',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      obeliskFilter: 'sworn',
      selectedObeliskId: 'solar_covenant_obelisk',
      pillarFilter: 'solar',
      selectedPillarId: 'solar_zenith_column',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.eclipse!.obelisks.map((o) => o.id),
      ['solar_covenant_obelisk'],
    );
    assert.deepEqual(
      singleItemView.eclipse!.pillars.map((p) => p.id),
      ['solar_zenith_column'],
    );
    auditBookSpread(singleItemView, ui, w, h, `eclipse-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: sworn when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveEclipseJournal({
      standingMode: 'eclipse',
      flags: new Set(),
      dim: 0,
      obeliskFilter: 'sworn',
      selectedObeliskId: 'solar_covenant_obelisk',
      pillarFilter: 'frost',
      selectedPillarId: 'glacial_spire_eruption',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.eclipse!.obeliskShortTally, '0/4');
    assert.equal(starterEmptyView.eclipse!.obelisks.length, 0);
    assert.deepEqual(
      starterEmptyView.eclipse!.pillars.map((np) => np.id),
      ['glacial_spire_eruption'],
    );
    assert.equal(eclipseFocusId(starterEmptyView.eclipse!), 'ec.of.sworn');
    assert.equal(eclipseRightFocusId(starterEmptyView.eclipse!), 'ec.np.glacial_spire_eruption');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `eclipse-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ec.ob.empty'),
      `${w}x${h}: sworn filter at 0/4 mounts ec.ob.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ec.np.glacial_spire_eruption'),
      `${w}x${h}: frost filter mounts ec.np.glacial_spire_eruption`,
    );

    // 2e. Endgame Empty Filter: dormant when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveEclipseJournal({
      standingMode: 'eclipse',
      flags: new Set(['obelisk:all', 'pillar:all', 'eclipse:all']),
      dim: 3,
      obeliskFilter: 'dormant',
      selectedObeliskId: null,
      pillarFilter: 'void',
      selectedPillarId: 'nightlord_abyssal_pillar',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.eclipse!.obelisks.length, 0);
    assert.deepEqual(
      endgameEmptyView.eclipse!.pillars.map((np) => np.id),
      ['nightlord_abyssal_pillar'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `eclipse-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ec.ob.empty'),
      `${w}x${h}: dormant filter at 4/4 mounts ec.ob.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ec.np.nightlord_abyssal_pillar'),
      `${w}x${h}: void filter mounts ec.np.nightlord_abyssal_pillar`,
    );

    // 2f. Explicit empty right-page pillar state mounts ec.np.empty and falls back focus to ec.ef.storm
    const emptyPillarBase = freshHarness.buildView();
    const emptyPillarSpread: EclipseSpreadView = {
      ...emptyPillarBase.eclipse!,
      pillarFilter: 'storm',
      pillars: [],
      selectedPillarId: null,
    };
    assert.equal(eclipseRightFocusId(emptyPillarSpread), 'ec.ef.storm');
    const emptyPillarAudit = auditBookSpread(
      { ...emptyPillarBase, eclipse: emptyPillarSpread },
      ui,
      w,
      h,
      `eclipse-empty-pillar/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyPillarAudit.nodes.some((n) => n.id === 'ec.np.empty'),
      `${w}x${h}: empty pillar list mounts ec.np.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Eclipse 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Eclipse (PACTS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveEclipseJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      obeliskFilter: 'all',
      selectedObeliskId: null,
      pillarFilter: 'all',
      selectedPillarId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.eclipse (PACTS) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-eclipse/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.eclipse',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.eclipse' && t.text === 'PACTS'),
      `${w}x${h}: jr.atlas.eclipse renders "PACTS" with zero truncation`,
    );

    // Activate jr.atlas.eclipse -> switches to standingMode: 'eclipse'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.eclipse')!.node);
    assert.equal(
      harness.state.standingMode,
      'eclipse',
      `${w}x${h}: activating jr.atlas.eclipse enters eclipse mode`,
    );

    // 3b. Click every obelisk filter chip (ec.of.sworn / dormant / all)
    for (const ofKey of ['sworn', 'dormant', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ec-pre-of-${ofKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ec.of.${ofKey}`);
      assert.ok(chip, `${w}x${h}: obelisk filter chip ec.of.${ofKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.obeliskFilter, ofKey);
      const nextView = harness.buildView();
      assert.equal(nextView.eclipse!.obeliskFilter, ofKey);
      if (ofKey === 'sworn') assert.equal(nextView.eclipse!.obelisks.length, 2);
      if (ofKey === 'dormant') assert.equal(nextView.eclipse!.obelisks.length, 2);
      if (ofKey === 'all') assert.equal(nextView.eclipse!.obelisks.length, 4);
      auditBookSpread(nextView, ui, w, h, `ec-of-${ofKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental pillar filter chip (ec.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ec-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ec.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: pillar filter chip ec.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.pillarFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.eclipse!.pillarFilter, efKey);
      assert.equal(nextView.eclipse!.pillars.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `ec-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every covenant obelisk card (select & toggle off)
    for (const obId of COVENANT_OBELISK_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ec-pre-ob-${obId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ec.ob.${obId}`);
      assert.ok(card, `${w}x${h}: obelisk card ec.ob.${obId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedObeliskId, obId);
      auditBookSpread(harness.buildView(), ui, w, h, `ec-ob-${obId}/${w}x${h}`, violations);
    }
    const curObCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ec-ob-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ec.ob.${harness.state.selectedObeliskId}`)!;
    activateNode(curObCard.node);
    assert.equal(
      harness.state.selectedObeliskId,
      null,
      `${w}x${h}: re-clicking covenant obelisk toggles focus off`,
    );

    // 3e. Click every nova pillar card (select & toggle off)
    for (const npId of NOVA_PILLAR_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ec-pre-np-${npId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ec.np.${npId}`);
      assert.ok(card, `${w}x${h}: pillar card ec.np.${npId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedPillarId, npId);
      auditBookSpread(harness.buildView(), ui, w, h, `ec-np-${npId}/${w}x${h}`, violations);
    }
    const curNpCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ec-np-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ec.np.${harness.state.selectedPillarId}`)!;
    activateNode(curNpCard.node);
    assert.equal(
      harness.state.selectedPillarId,
      null,
      `${w}x${h}: re-clicking nova pillar toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select obelisks 0..3 and focus ec.ob.*
    harness.state.selectedObeliskId = null;
    for (let i = 0; i < COVENANT_OBELISK_KEYS.length; i++) {
      const expectedOb = COVENANT_OBELISK_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedObeliskId, expectedOb);
      assert.equal(ui.focused(), `ec.ob.${expectedOb}`);
    }

    // Left-page focus (ec.ob.* / ec.of.*): ArrowRight / ArrowLeft cycle obelisk filter chips
    ui.focusOn('ec.of.all');
    harness.state.obeliskFilter = 'all';
    const kOfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-ofr1/${w}x${h}`, violations);
    kOfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.obeliskFilter, 'sworn');
    assert.equal(ui.focused(), 'ec.of.sworn');

    const kOfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-ofr2/${w}x${h}`, violations);
    kOfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.obeliskFilter, 'dormant');
    assert.equal(ui.focused(), 'ec.of.dormant');

    const kOfLeft = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-ofl1/${w}x${h}`, violations);
    kOfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.obeliskFilter, 'sworn');
    assert.equal(ui.focused(), 'ec.of.sworn');

    // Enter on focused ec.of.all restores 'all'
    ui.focusOn('ec.of.all');
    const kEnterOf = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-enter-of/${w}x${h}`, violations);
    kEnterOf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.obeliskFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through obelisks & Enter selects focused obelisk
    harness.state.selectedObeliskId = 'solar_covenant_obelisk';
    ui.focusOn('ec.ob.solar_covenant_obelisk');
    const kObDn = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-obdn/${w}x${h}`, violations);
    kObDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedObeliskId, 'glacial_oath_pillar');
    assert.equal(ui.focused(), 'ec.ob.glacial_oath_pillar');

    const kObUp = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-obup/${w}x${h}`, violations);
    kObUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedObeliskId, 'solar_covenant_obelisk');
    assert.equal(ui.focused(), 'ec.ob.solar_covenant_obelisk');

    // Enter on focused ec.ob.tempest_gale_monolith selects it
    ui.focusOn('ec.ob.tempest_gale_monolith');
    const kEnterOb = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-enter-ob/${w}x${h}`, violations);
    kEnterOb.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedObeliskId, 'tempest_gale_monolith');

    // Right-page focus (ec.ef.* / ec.np.*): ArrowRight / ArrowLeft cycle elemental pillar filters
    ui.focusOn('ec.ef.all');
    harness.state.pillarFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.pillarFilter, 'solar');
    assert.equal(ui.focused(), 'ec.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.pillarFilter, 'frost');
    assert.equal(ui.focused(), 'ec.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.pillarFilter, 'solar');

    // Enter on focused ec.ef.all restores 'all'
    ui.focusOn('ec.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.pillarFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through pillars & Enter selects/toggles focused pillar
    harness.state.selectedPillarId = 'solar_zenith_column';
    ui.focusOn('ec.np.solar_zenith_column');
    const kNpDn = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-npdn/${w}x${h}`, violations);
    kNpDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedPillarId, 'glacial_spire_eruption');
    assert.equal(ui.focused(), 'ec.np.glacial_spire_eruption');

    const kNpUp = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-npup/${w}x${h}`, violations);
    kNpUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedPillarId, 'solar_zenith_column');

    ui.focusOn('ec.np.nightlord_abyssal_pillar');
    const kEnterNp = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-enter-np/${w}x${h}`, violations);
    kEnterNp.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedPillarId, 'nightlord_abyssal_pillar');

    // Enter again on already-selected pillar toggles selection off
    const kEnterNpOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ec-k-enter-np-off/${w}x${h}`,
      violations,
    );
    kEnterNpOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedPillarId, null);

    // Tab traversal across focusable nodes on the Eclipse spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-tab-nav/${w}x${h}`, violations);
    const focusableEcIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('ec.'))
      .map((n) => n.id);
    assert.ok(
      focusableEcIds.length >= 16,
      `${w}x${h}: Eclipse exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableEcIds.length})`,
    );
    ui.focusOn(focusableEcIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: aegis, beacon, eclipse, atlas -> round-trip to eclipse
    ui.focusOn('ec.tab.aegis');
    const kTabAegis = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-tab-ag/${w}x${h}`, violations);
    kTabAegis.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'aegis');

    harness.state.standingMode = 'eclipse';
    ui.focusOn('ec.tab.beacon');
    const kTabBeacon = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-tab-bc/${w}x${h}`, violations);
    kTabBeacon.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'beacon');

    harness.state.standingMode = 'eclipse';
    ui.focusOn('ec.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `ec-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'eclipse';
    const ecRound = auditBookSpread(harness.buildView(), ui, w, h, `ec-round/${w}x${h}`, violations);
    activateNode(ecRound.nodes.find((n) => n.id === 'ec.tab.eclipse')!.node);
    assert.equal(harness.state.standingMode, 'eclipse');
    activateNode(ecRound.nodes.find((n) => n.id === 'ec.tab.aegis')!.node);
    assert.equal(harness.state.standingMode, 'aegis');
    activateNode(ecRound.nodes.find((n) => n.id === 'ec.tab.beacon')!.node);
    assert.equal(harness.state.standingMode, 'beacon');
    activateNode(ecRound.nodes.find((n) => n.id === 'ec.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.eclipse')!.node);
    assert.equal(
      harness.state.standingMode,
      'eclipse',
      `${w}x${h}: jr.atlas.eclipse round-trips back to eclipse`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Eclipse navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:ec_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:ec_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogEcKeys = textIds().filter((id) => id.startsWith('ui.books:ec_'));
  assert.equal(
    catalogEcKeys.length,
    50,
    `catalog must include all 50 ui.books:ec_* keys (found ${catalogEcKeys.length})`,
  );

  const swornStatusKey = [
    'ui.books:ec_ob_sworn',
    'ui.books:ec_ob_swrn',
    'ui.books:ec_ob_pledged',
    'ui.books:ec_ob_bound',
  ].find((k) => hasText(k));
  const dormantStatusKey = [
    'ui.books:ec_ob_dorm',
    'ui.books:ec_ob_dormant',
    'ui.books:ec_ob_unsworn',
    'ui.books:ec_ob_sealed',
  ].find((k) => hasText(k));
  const siteKeyPrefix = ['ui.books:ec_ob_s.', 'ui.books:ec_ob_c.', 'ui.books:ec_ob_p.'].find(
    (prefix) => hasText(`${prefix}solar_covenant_obelisk`),
  );
  const beamKeyPrefix = ['ui.books:ec_np_b.', 'ui.books:ec_np_s.'].find((prefix) =>
    hasText(`${prefix}solar_zenith_column`),
  );

  assert.ok(
    swornStatusKey,
    'catalog includes sworn obelisk status key (ec_ob_sworn / ec_ob_swrn / ec_ob_pledged)',
  );
  assert.ok(
    dormantStatusKey,
    'catalog includes dormant obelisk status key (ec_ob_dorm / ec_ob_dormant / ec_ob_unsworn)',
  );
  assert.ok(
    siteKeyPrefix,
    'catalog includes obelisk site label keys (ec_ob_s.* / ec_ob_c.* / ec_ob_p.*)',
  );
  assert.ok(
    beamKeyPrefix,
    'catalog includes nova pillar beam summary keys (ec_np_b.* / ec_np_s.*)',
  );

  const expectedEcKeys = [
    'ui.books:ec_tab',
    'ui.books:ec_left_title',
    'ui.books:ec_right_title',
    'ui.books:ec_of_all',
    'ui.books:ec_of_sworn',
    'ui.books:ec_of_dormant',
    'ui.books:ec_ob_short',
    'ui.books:ec_ob_tally',
    swornStatusKey,
    dormantStatusKey,
    'ui.books:ec_ob_sel',
    'ui.books:ec_ob_pick',
    'ui.books:ec_ob_rad',
    'ui.books:ec_ob_empty',
    'ui.books:ec_ob_n.solar_covenant_obelisk',
    'ui.books:ec_ob_n.glacial_oath_pillar',
    'ui.books:ec_ob_n.tempest_gale_monolith',
    'ui.books:ec_ob_n.nightlord_eclipse_stele',
    `${siteKeyPrefix}solar_covenant_obelisk`,
    `${siteKeyPrefix}glacial_oath_pillar`,
    `${siteKeyPrefix}tempest_gale_monolith`,
    `${siteKeyPrefix}nightlord_eclipse_stele`,
    'ui.books:ec_ob_a.solar_covenant_obelisk',
    'ui.books:ec_ob_a.glacial_oath_pillar',
    'ui.books:ec_ob_a.tempest_gale_monolith',
    'ui.books:ec_ob_a.nightlord_eclipse_stele',
    'ui.books:ec_ef_all',
    'ui.books:ec_ef_solar',
    'ui.books:ec_ef_frost',
    'ui.books:ec_ef_storm',
    'ui.books:ec_ef_void',
    'ui.books:ec_np_tally',
    'ui.books:ec_np_rad',
    'ui.books:ec_np_empty',
    'ui.books:ec_np_n.solar_zenith_column',
    'ui.books:ec_np_n.glacial_spire_eruption',
    'ui.books:ec_np_n.tempest_fulmination_pillar',
    'ui.books:ec_np_n.nightlord_abyssal_pillar',
    'ui.books:ec_np_t.solar_zenith_column',
    'ui.books:ec_np_t.glacial_spire_eruption',
    'ui.books:ec_np_t.tempest_fulmination_pillar',
    'ui.books:ec_np_t.nightlord_abyssal_pillar',
    `${beamKeyPrefix}solar_zenith_column`,
    `${beamKeyPrefix}glacial_spire_eruption`,
    `${beamKeyPrefix}tempest_fulmination_pillar`,
    `${beamKeyPrefix}nightlord_abyssal_pillar`,
    'ui.books:ec_np_e.solar_zenith_column',
    'ui.books:ec_np_e.glacial_spire_eruption',
    'ui.books:ec_np_e.tempest_fulmination_pillar',
    'ui.books:ec_np_e.nightlord_abyssal_pillar',
  ] as const;

  assert.equal(expectedEcKeys.length, 50, 'expectedEcKeys enumerates all 50 ui.books:ec_* keys');

  const allAuditKeys = Array.from(new Set([...expectedEcKeys, ...catalogEcKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedEcKeys matches catalog ui.books:ec_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '6.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertEclipsePixelFontSafe(resolved, key, TEXT);
    assertEclipsePixelFontSafe(resolved, key, SMALL);
  }
});
