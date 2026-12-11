// Milestone C40 QA & Visual Audit Tests:
// 1. sanctuaryArchwaysModel & starfallVolleysModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sanctuary Memorial Archways:
//    solar_triumph_archway, glacial_vault_archway, tempest_gale_archway, nightlord_omen_archway;
//    exact aura radii 20m, 18m, 22m, 24m; all 4 Starfall Volley Combat Arts:
//    solar_lance_rain, glacial_icicle_hail, tempest_bolt_barrage, nightlord_comet_verdict;
//    exact volley radii 7.5m, 7m, 8.5m, 9m; exact elements solar, frost, storm, void).
// 2. Beacon 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/dormant (0/4 consecrated, 0/4 mastered), full endgame (4/4 consecrated, 4/4 mastered,
//    focused archway + focused volley), filtered single-item, starter empty filter
//    (consecrated when 0/4 + frost filter), endgame empty filter (dormant when 4/4 + void filter),
//    empty volley list (bc.vl.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Star Volleys") and bc.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    bc.* nodes (bc.tab.*, bc.af.*, bc.ar.*, bc.ef.*, bc.vl.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.beacon
//    (ARCH) with zero overlap/truncation, switches to 'beacon', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across archway filters, archways,
//    elemental volley filters, starfall volleys (select/toggle), and tab jumps
//    (atlas / vesper / aegis / beacon) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:bc_* catalog coverage:
//    every bc_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  ARCHWAY_FILTER_KEYS,
  type BeaconSpreadView,
  type BeaconWords,
  SANCTUARY_ARCHWAY_KEYS,
  STARFALL_VOLLEY_KEYS,
  VOLLEY_FILTER_KEYS,
  beaconFocusId,
  beaconLeftPage,
  beaconPages,
  beaconRightFocusId,
  beaconRightPage,
} from '../../src/ui/kit/screens/books/beacon';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  ARCHWAY_FILTERS,
  SANCTUARY_ARCHWAY_IDS,
  STARFALL_VOLLEY_IDS,
  VOLLEY_ELEMENT_FILTERS,
  getArchwaysVolleysRev,
  getArchwaysVolleysState,
  normalizeArchwayFilter,
  normalizeSanctuaryArchwayId,
  normalizeStarfallVolleyId,
  normalizeVolleyElementFilter,
  resetArchwaysVolleysState,
  sanctuaryArchwaysModel,
  selectSanctuaryArchway,
  selectStarfallVolley,
  setArchwayFilter,
  setVolleyFilter,
  starfallVolleysModel,
} from '../../src/ui/models/archwaysVolleysGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type SanctuaryArchwayId = (typeof SANCTUARY_ARCHWAY_IDS)[number];
type ArchwayFilter = (typeof ARCHWAY_FILTERS)[number];
type StarfallVolleyId = (typeof STARFALL_VOLLEY_IDS)[number];
type VolleyElementFilter = (typeof VOLLEY_ELEMENT_FILTERS)[number];
type SanctuaryArchwayKey = (typeof SANCTUARY_ARCHWAY_KEYS)[number];
type ArchwayFilterKey = (typeof ARCHWAY_FILTER_KEYS)[number];
type StarfallVolleyKey = (typeof STARFALL_VOLLEY_KEYS)[number];
type VolleyFilterKey = (typeof VOLLEY_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Sanctuary Memorial Archways & Starfall Volley Combat Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (beacon.ts folds macrons via NFD).
 */
function assertBeaconPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedArchwayId',
  'elementFilter',
  'selectedVolleyId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertBeaconPixelFontSafe(value, path, TEXT);
      assertBeaconPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.beacon',
  'jr.atlas.g.',
  'bc.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('bc.'))) {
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
// 1. Pure sanctuaryArchwaysModel, starfallVolleysModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('sanctuaryArchwaysModel & starfallVolleysModel cover fresh/dormant state, exact aura & volley radii, alias normalization, consecrated/dormant & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetArchwaysVolleysState();

  assert.deepEqual([...SANCTUARY_ARCHWAY_IDS], [
    'solar_triumph_archway',
    'glacial_vault_archway',
    'tempest_gale_archway',
    'nightlord_omen_archway',
  ]);
  assert.deepEqual([...SANCTUARY_ARCHWAY_KEYS], [...SANCTUARY_ARCHWAY_IDS]);
  assert.deepEqual([...ARCHWAY_FILTERS], ['all', 'consecrated', 'dormant']);
  assert.deepEqual([...ARCHWAY_FILTER_KEYS], [...ARCHWAY_FILTERS]);

  assert.deepEqual([...STARFALL_VOLLEY_IDS], [
    'solar_lance_rain',
    'glacial_icicle_hail',
    'tempest_bolt_barrage',
    'nightlord_comet_verdict',
  ]);
  assert.deepEqual([...STARFALL_VOLLEY_KEYS], [...STARFALL_VOLLEY_IDS]);
  assert.deepEqual([...VOLLEY_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...VOLLEY_FILTER_KEYS], [...VOLLEY_ELEMENT_FILTERS]);

  const consecratedStatusWord = firstCatalogText(
    ['ui.books:bc_ar_cons', 'ui.books:bc_ar_consecrated', 'ui.books:bc_ar_raised', 'ui.books:bc_ar_lit'],
    'Raised',
  );
  const dormantStatusWord = firstCatalogText(
    ['ui.books:bc_ar_dorm', 'ui.books:bc_ar_dormant', 'ui.books:bc_ar_unlit', 'ui.books:bc_ar_sealed'],
    'Dormant',
  );

  // 1a. Fresh / dormant state {} -> 0/4 consecrated archways & 0/4 mastered starfall volleys + exact stats
  const freshArchways = sanctuaryArchwaysModel({ dim: 0 });
  assert.equal(freshArchways.filter, 'all');
  assert.equal(freshArchways.all.length, 4);
  assert.equal(freshArchways.entries.length, 4);
  assert.equal(freshArchways.consecratedCount, 0);
  assert.equal(freshArchways.totalCount, 4);
  assert.equal(freshArchways.shortTally, tx('ui.books:bc_ar_short', { n: 0 }) || '0/4');
  assert.equal(freshArchways.tallyText, tx('ui.books:bc_ar_tally', { n: 0 }) || '0/4 raised');
  assert.equal(freshArchways.selectedArchwayId, null);

  const expectedArchways: readonly [SanctuaryArchwayId, number, string][] = [
    ['solar_triumph_archway', 20, '20m'],
    ['glacial_vault_archway', 18, '18m'],
    ['tempest_gale_archway', 22, '22m'],
    ['nightlord_omen_archway', 24, '24m'],
  ];
  for (let i = 0; i < expectedArchways.length; i++) {
    const [id, auraRadiusM, auraText] = expectedArchways[i];
    const ar = freshArchways.all[i];
    assert.equal(ar.id, id);
    assert.equal(ar.auraRadiusM, auraRadiusM);
    assert.equal(ar.auraText, auraText);
    assert.ok(ar.name.length > 0, `archway ${id} has non-empty name`);
    assert.ok(ar.pathLabel.length > 0, `archway ${id} has non-empty pathLabel`);
    assert.ok(ar.auraSummary.length > 0, `archway ${id} has non-empty auraSummary`);
    assert.ok(ar.accent.length > 0, `archway ${id} has accent`);
    assert.equal(ar.consecrated, false);
    assert.equal(ar.selected, false);
    assert.equal(ar.statusLabel, dormantStatusWord);
    assert.equal(ar.actionLabel, tx('ui.books:bc_ar_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshArchways, 'sanctuaryArchwaysModel(fresh)');

  const freshVolleys = starfallVolleysModel({});
  assert.equal(freshVolleys.elementFilter, 'all');
  assert.equal(freshVolleys.all.length, 4);
  assert.equal(freshVolleys.entries.length, 4);
  assert.equal(freshVolleys.masteredCount, 0);
  assert.equal(freshVolleys.totalCount, 4);
  assert.equal(freshVolleys.tallyText, tx('ui.books:bc_vl_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshVolleys.selectedVolleyId, null);

  const expectedVolleys: readonly [
    StarfallVolleyId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_lance_rain', 'solar', 7.5, '7.5m'],
    ['glacial_icicle_hail', 'frost', 7, '7m'],
    ['tempest_bolt_barrage', 'storm', 8.5, '8.5m'],
    ['nightlord_comet_verdict', 'void', 9, '9m'],
  ];
  for (let i = 0; i < expectedVolleys.length; i++) {
    const [id, element, radiusM, radiusText] = expectedVolleys[i];
    const vl = freshVolleys.all[i];
    assert.equal(vl.id, id);
    assert.equal(vl.element, element);
    assert.equal(vl.radiusM, radiusM);
    assert.equal(vl.radiusText, radiusText);
    assert.ok(vl.name.length > 0, `volley ${id} has non-empty name`);
    assert.ok(vl.volleyTag.length > 0, `volley ${id} has non-empty volleyTag`);
    assert.ok(vl.salvoSummary.length > 0, `volley ${id} has non-empty salvoSummary`);
    assert.ok(vl.effectSummary.length > 0, `volley ${id} has non-empty effectSummary`);
    assert.ok(vl.accent.length > 0, `volley ${id} has accent`);
    assert.equal(vl.mastered, false);
    assert.equal(vl.selected, false);
  }
  assertAllDisplayStringsSafe(freshVolleys, 'starfallVolleysModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const archwayAliases: readonly [string | null | undefined, SanctuaryArchwayId | null][] = [
    ['solar_triumph_archway', 'solar_triumph_archway'],
    ['triumph_archway', 'solar_triumph_archway'],
    ['solar', 'solar_triumph_archway'],
    ['ignis', 'solar_triumph_archway'],
    ['luminarch', 'solar_triumph_archway'],
    ['  SOLAR-TRIUMPH-ARCHWAY  ', 'solar_triumph_archway'],
    ['glacial_vault_archway', 'glacial_vault_archway'],
    ['vault_archway', 'glacial_vault_archway'],
    ['glacial', 'glacial_vault_archway'],
    ['frost', 'glacial_vault_archway'],
    ['glacies', 'glacial_vault_archway'],
    ['  Glacial Vault Archway ', 'glacial_vault_archway'],
    ['tempest_gale_archway', 'tempest_gale_archway'],
    ['gale_archway', 'tempest_gale_archway'],
    ['tempest', 'tempest_gale_archway'],
    ['storm', 'tempest_gale_archway'],
    ['vajra', 'tempest_gale_archway'],
    ['  TEMPEST-GALE-ARCHWAY  ', 'tempest_gale_archway'],
    ['nightlord_omen_archway', 'nightlord_omen_archway'],
    ['omen_archway', 'nightlord_omen_archway'],
    ['nightlord', 'nightlord_omen_archway'],
    ['void', 'nightlord_omen_archway'],
    ['kalanasa', 'nightlord_omen_archway'],
    ['  Nightlord Omen Archway ', 'nightlord_omen_archway'],
    ['', null],
    ['   ', null],
    ['unknown_archway', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of archwayAliases) {
    assert.equal(
      normalizeSanctuaryArchwayId(raw),
      expected,
      `normalizeSanctuaryArchwayId(${JSON.stringify(raw)})`,
    );
  }

  const archwayFilterAliases: readonly [string | null | undefined, ArchwayFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['consecrated', 'consecrated'],
    ['raised', 'consecrated'],
    ['lit', 'consecrated'],
    ['active', 'consecrated'],
    ['  CONSECRATED  ', 'consecrated'],
    ['  RAISED  ', 'consecrated'],
    ['dormant', 'dormant'],
    ['unlit', 'dormant'],
    ['  DORMANT  ', 'dormant'],
    ['  UNLIT  ', 'dormant'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of archwayFilterAliases) {
    assert.equal(
      normalizeArchwayFilter(raw),
      expected,
      `normalizeArchwayFilter(${JSON.stringify(raw)})`,
    );
  }

  const volleyAliases: readonly [string | null | undefined, StarfallVolleyId | null][] = [
    ['solar_lance_rain', 'solar_lance_rain'],
    ['lance_rain', 'solar_lance_rain'],
    ['solar', 'solar_lance_rain'],
    ['ignis', 'solar_lance_rain'],
    ['luminarch', 'solar_lance_rain'],
    ['  SOLAR-LANCE-RAIN  ', 'solar_lance_rain'],
    ['glacial_icicle_hail', 'glacial_icicle_hail'],
    ['icicle_hail', 'glacial_icicle_hail'],
    ['glacial', 'glacial_icicle_hail'],
    ['frost', 'glacial_icicle_hail'],
    ['glacies', 'glacial_icicle_hail'],
    ['  Icicle Hail ', 'glacial_icicle_hail'],
    ['tempest_bolt_barrage', 'tempest_bolt_barrage'],
    ['bolt_barrage', 'tempest_bolt_barrage'],
    ['tempest', 'tempest_bolt_barrage'],
    ['storm', 'tempest_bolt_barrage'],
    ['vajra', 'tempest_bolt_barrage'],
    ['  BOLT-BARRAGE  ', 'tempest_bolt_barrage'],
    ['nightlord_comet_verdict', 'nightlord_comet_verdict'],
    ['comet_verdict', 'nightlord_comet_verdict'],
    ['nightlord', 'nightlord_comet_verdict'],
    ['void', 'nightlord_comet_verdict'],
    ['kalanasa', 'nightlord_comet_verdict'],
    ['  Comet Verdict ', 'nightlord_comet_verdict'],
    ['', null],
    ['   ', null],
    ['unknown_volley', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of volleyAliases) {
    assert.equal(
      normalizeStarfallVolleyId(raw),
      expected,
      `normalizeStarfallVolleyId(${JSON.stringify(raw)})`,
    );
  }

  const volleyFilterAliases: readonly [string | null | undefined, VolleyElementFilter | null][] = [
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
  for (const [raw, expected] of volleyFilterAliases) {
    assert.equal(
      normalizeVolleyElementFilter(raw),
      expected,
      `normalizeVolleyElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Consecrated/dormant filtering (all, consecrated, dormant), dim, empty states,
  //     progression via flags & consecratedIds, selection preservation & fallback
  const emptyConsecrated = sanctuaryArchwaysModel({
    flags: new Set(),
    dim: 0,
    filter: 'consecrated',
  });
  assert.equal(emptyConsecrated.filter, 'consecrated');
  assert.equal(emptyConsecrated.all.length, 4);
  assert.equal(
    emptyConsecrated.entries.length,
    0,
    'consecrated filter returns 0 entries at 0/4 consecrated',
  );
  assert.equal(emptyConsecrated.consecratedCount, 0);

  const allDormant = sanctuaryArchwaysModel({ flags: new Set(), dim: 0, filter: 'dormant' });
  assert.equal(allDormant.entries.length, 4, 'dormant filter returns all 4 at 0/4 consecrated');

  // Partial 2/4 via boss/domain flags + dim
  const midConsecrated = sanctuaryArchwaysModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'consecrated',
    selectedArchwayId: 'tempest_gale_archway',
  });
  assert.equal(midConsecrated.consecratedCount, 2);
  assert.equal(midConsecrated.shortTally, '2/4');
  assert.deepEqual(
    midConsecrated.entries.map((ar) => ar.id),
    ['solar_triumph_archway', 'tempest_gale_archway'],
  );
  assert.equal(midConsecrated.selectedArchwayId, 'tempest_gale_archway');
  assert.equal(midConsecrated.entries[1].selected, true);
  assert.equal(midConsecrated.entries[1].actionLabel, tx('ui.books:bc_ar_sel') || 'Focused');
  assert.equal(midConsecrated.entries[1].statusLabel, consecratedStatusWord);

  // Selection preservation in model when selected archway is outside visible filter
  const midDormantWithOutOfFilterSel = sanctuaryArchwaysModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'dormant',
    selectedArchwayId: 'tempest_gale_archway',
  });
  assert.deepEqual(
    midDormantWithOutOfFilterSel.entries.map((ar) => ar.id),
    ['glacial_vault_archway', 'nightlord_omen_archway'],
  );
  assert.equal(
    midDormantWithOutOfFilterSel.selectedArchwayId,
    'tempest_gale_archway',
    'selectedArchwayId preserved across filter change',
  );
  assert.equal(
    midDormantWithOutOfFilterSel.all.find((a) => a.id === 'tempest_gale_archway')?.selected,
    true,
  );

  // Explicit consecratedIds alias resolution
  const aliasConsecrated = sanctuaryArchwaysModel({
    consecratedIds: ['triumph_archway', 'omen_archway'],
    dim: 1,
  });
  assert.equal(aliasConsecrated.consecratedCount, 2);
  assert.deepEqual(
    aliasConsecrated.all.map((ar) => ar.consecrated),
    [true, false, false, true],
  );

  // Full 4/4 via archway:all -> dormant filter empty
  const fullArchways = sanctuaryArchwaysModel({
    flags: new Set(['archway:all']),
    dim: 3,
    selectedArchwayId: 'nightlord_omen_archway',
  });
  assert.equal(fullArchways.consecratedCount, 4);
  assert.equal(fullArchways.shortTally, '4/4');
  assert.equal(fullArchways.tallyText, tx('ui.books:bc_ar_tally', { n: 4 }) || '4/4 raised');
  assert.ok(fullArchways.all.every((ar) => ar.consecrated));
  assert.equal(fullArchways.all[3].selected, true);
  assertAllDisplayStringsSafe(fullArchways, 'sanctuaryArchwaysModel(full)');

  const fullDormantEmpty = sanctuaryArchwaysModel({
    flags: new Set(['archway:all']),
    dim: 3,
    filter: 'dormant',
  });
  assert.equal(
    fullDormantEmpty.entries.length,
    0,
    'dormant filter returns 0 entries at 4/4 consecrated',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<VolleyElementFilter, readonly StarfallVolleyId[]>> = {
    all: STARFALL_VOLLEY_IDS,
    solar: ['solar_lance_rain'],
    frost: ['glacial_icicle_hail'],
    storm: ['tempest_bolt_barrage'],
    void: ['nightlord_comet_verdict'],
  };
  for (const el of VOLLEY_ELEMENT_FILTERS) {
    const vl = starfallVolleysModel({
      flags: new Set(['volley:all']),
      elementFilter: el,
    });
    assert.equal(vl.elementFilter, el);
    assert.equal(vl.all.length, 4);
    assert.equal(vl.masteredCount, 4);
    assert.deepEqual(
      vl.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching starfall volley(s)`,
    );
    assertAllDisplayStringsSafe(vl, `starfallVolleysModel(filter:${el})`);
  }

  // Partial volley mastery via boss/domain flags and masteredIds aliases
  const midVolleys = starfallVolleysModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedVolleyId: 'glacial_icicle_hail',
  });
  assert.equal(midVolleys.masteredCount, 2);
  assert.equal(midVolleys.tallyText, tx('ui.books:bc_vl_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midVolleys.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midVolleys.all[1].selected, true);

  const aliasVolleys = starfallVolleysModel({
    masteredIds: ['bolt_barrage', 'kalanasa'],
  });
  assert.equal(aliasVolleys.masteredCount, 2);
  assert.deepEqual(
    aliasVolleys.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const afLog: ArchwayFilter[] = [];
  const arLog: SanctuaryArchwayId[] = [];
  const efLog: VolleyElementFilter[] = [];
  const vlLog: StarfallVolleyId[] = [];
  const revBeforeCustom = getArchwaysVolleysRev();

  const customArchways = sanctuaryArchwaysModel({
    filter: 'consecrated',
    selectedArchwayId: 'tempest_gale_archway',
    onFilter: (f) => afLog.push(f),
    onSelectArchway: (id) => arLog.push(id),
  });
  customArchways.onFilter('dormant');
  customArchways.onSelectArchway('nightlord_omen_archway');

  const customVolleys = starfallVolleysModel({
    elementFilter: 'storm',
    selectedVolleyId: 'tempest_bolt_barrage',
    onElementFilter: (el) => efLog.push(el),
    onSelectVolley: (id) => vlLog.push(id),
  });
  customVolleys.onElementFilter('void');
  customVolleys.onSelectVolley('nightlord_comet_verdict');

  assert.deepEqual(afLog, ['dormant']);
  assert.deepEqual(arLog, ['nightlord_omen_archway']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(vlLog, ['nightlord_comet_verdict']);
  assert.equal(
    getArchwaysVolleysRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setArchwayFilter, selectSanctuaryArchway toggle on/off,
  //     setVolleyFilter, selectStarfallVolley toggle on/off, getArchwaysVolleysRev bumps,
  //     resetArchwaysVolleysState
  resetArchwaysVolleysState();
  let rev = getArchwaysVolleysRev();
  assert.deepEqual(getArchwaysVolleysState(), {
    archwayFilter: 'all',
    selectedArchwayId: null,
    volleyFilter: 'all',
    selectedVolleyId: null,
  });

  setArchwayFilter('all');
  assert.equal(getArchwaysVolleysRev(), rev, 'setting identical archwayFilter is a no-op');
  setArchwayFilter('consecrated');
  assert.equal(getArchwaysVolleysRev(), ++rev, 'setArchwayFilter bumps rev');
  assert.equal(getArchwaysVolleysState().archwayFilter, 'consecrated');

  selectSanctuaryArchway('solar_triumph_archway');
  assert.equal(getArchwaysVolleysRev(), ++rev, 'selectSanctuaryArchway selects and bumps rev');
  assert.equal(getArchwaysVolleysState().selectedArchwayId, 'solar_triumph_archway');

  // Toggle off when selecting the already-selected sanctuary archway
  selectSanctuaryArchway('solar_triumph_archway');
  assert.equal(
    getArchwaysVolleysRev(),
    ++rev,
    'selectSanctuaryArchway toggles off when re-selected',
  );
  assert.equal(getArchwaysVolleysState().selectedArchwayId, null);

  selectSanctuaryArchway(null);
  assert.equal(
    getArchwaysVolleysRev(),
    rev,
    'selectSanctuaryArchway(null) when already null is idempotent',
  );

  selectSanctuaryArchway('tempest_gale_archway');
  assert.equal(getArchwaysVolleysRev(), ++rev);
  selectSanctuaryArchway(null);
  assert.equal(
    getArchwaysVolleysRev(),
    ++rev,
    'selectSanctuaryArchway(null) clears active selection',
  );
  assert.equal(getArchwaysVolleysState().selectedArchwayId, null);

  setVolleyFilter('all');
  assert.equal(getArchwaysVolleysRev(), rev, 'setting identical volleyFilter is a no-op');
  setVolleyFilter('frost');
  assert.equal(getArchwaysVolleysRev(), ++rev, 'setVolleyFilter bumps rev');
  assert.equal(getArchwaysVolleysState().volleyFilter, 'frost');

  selectStarfallVolley('nightlord_comet_verdict');
  assert.equal(getArchwaysVolleysRev(), ++rev, 'selectStarfallVolley selects and bumps rev');
  assert.equal(getArchwaysVolleysState().selectedVolleyId, 'nightlord_comet_verdict');

  // Toggle off when selecting the already-selected starfall volley
  selectStarfallVolley('nightlord_comet_verdict');
  assert.equal(
    getArchwaysVolleysRev(),
    ++rev,
    'selectStarfallVolley toggles off when re-selected',
  );
  assert.equal(getArchwaysVolleysState().selectedVolleyId, null);

  selectStarfallVolley(null);
  assert.equal(
    getArchwaysVolleysRev(),
    rev,
    'selectStarfallVolley(null) when already null is idempotent',
  );

  selectStarfallVolley('solar_lance_rain');
  assert.equal(getArchwaysVolleysRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeArchways = sanctuaryArchwaysModel();
  assert.equal(storeArchways.filter, 'consecrated');
  storeArchways.onFilter('dormant');
  assert.equal(getArchwaysVolleysRev(), ++rev);
  storeArchways.onSelectArchway('nightlord_omen_archway');
  assert.equal(getArchwaysVolleysRev(), ++rev);
  assert.equal(getArchwaysVolleysState().selectedArchwayId, 'nightlord_omen_archway');

  const storeVolleys = starfallVolleysModel();
  assert.equal(storeVolleys.elementFilter, 'frost');
  assert.equal(storeVolleys.selectedVolleyId, 'solar_lance_rain');
  storeVolleys.onElementFilter('void');
  assert.equal(getArchwaysVolleysRev(), ++rev);
  storeVolleys.onSelectVolley('tempest_bolt_barrage');
  assert.equal(getArchwaysVolleysRev(), ++rev);
  assert.equal(getArchwaysVolleysState().selectedVolleyId, 'tempest_bolt_barrage');

  resetArchwaysVolleysState();
  assert.equal(getArchwaysVolleysRev(), ++rev, 'resetArchwaysVolleysState bumps rev when dirty');
  assert.deepEqual(getArchwaysVolleysState(), {
    archwayFilter: 'all',
    selectedArchwayId: null,
    volleyFilter: 'all',
    selectedVolleyId: null,
  });
  resetArchwaysVolleysState();
  assert.equal(getArchwaysVolleysRev(), rev, 'second resetArchwaysVolleysState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Beacon Interactive Harness for Tests 2 & 3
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

const BEACON_WORDS: BeaconWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  vesperTab: tx('ui.books:vs_tab') || 'SPIRE',
  aegisTab: tx('ui.books:ag_tab') || 'AEGIS',
  beaconTab: tx('ui.books:bc_tab') || 'ARCH',
  leftTitle: tx('ui.books:bc_left_title') || 'Memorial Arches',
  rightTitle: tx('ui.books:bc_right_title') || 'Star Volleys',
  archwayFilters: {
    all: tx('ui.books:bc_af_all') || 'ALL',
    consecrated: tx('ui.books:bc_af_consecrated') || 'RAISED',
    dormant: tx('ui.books:bc_af_dormant') || 'DORMANT',
  },
  volleyFilters: {
    all: tx('ui.books:bc_ef_all') || 'ALL',
    solar: tx('ui.books:bc_ef_solar') || 'SOLAR',
    frost: tx('ui.books:bc_ef_frost') || 'FROST',
    storm: tx('ui.books:bc_ef_storm') || 'STORM',
    void: tx('ui.books:bc_ef_void') || 'VOID',
  },
  emptyArchway: tx('ui.books:bc_ar_empty') || 'No archways in this filter',
  emptyVolley: tx('ui.books:bc_vl_empty') || 'No volleys in this element',
};

function createInteractiveBeaconJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  consecratedIds?: readonly string[];
  masteredIds?: readonly string[];
  archwayFilter?: ArchwayFilterKey;
  selectedArchwayId?: SanctuaryArchwayKey | null;
  volleyFilter?: VolleyFilterKey;
  selectedVolleyId?: StarfallVolleyKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    archwayFilter: (opts.archwayFilter ?? 'all') as ArchwayFilterKey,
    selectedArchwayId:
      opts.selectedArchwayId !== undefined
        ? opts.selectedArchwayId
        : (null as SanctuaryArchwayKey | null),
    volleyFilter: (opts.volleyFilter ?? 'all') as VolleyFilterKey,
    selectedVolleyId:
      opts.selectedVolleyId !== undefined
        ? opts.selectedVolleyId
        : (null as StarfallVolleyKey | null),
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

    const am = sanctuaryArchwaysModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      consecratedIds: opts.consecratedIds,
      filter: state.archwayFilter,
      selectedArchwayId: state.selectedArchwayId,
      onFilter: (f) => {
        state.archwayFilter = f;
      },
      onSelectArchway: (id) => {
        state.selectedArchwayId =
          opts.toggleSelection && state.selectedArchwayId === id ? null : id;
      },
    });

    const vm = starfallVolleysModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.volleyFilter,
      selectedVolleyId: state.selectedVolleyId,
      onElementFilter: (el) => {
        state.volleyFilter = el;
      },
      onSelectVolley: (id) => {
        state.selectedVolleyId =
          opts.toggleSelection && state.selectedVolleyId === id ? null : id;
      },
    });

    const beacon: BeaconSpreadView = {
      archwayFilter: am.filter,
      archways: am.entries.map((ar) => ({
        id: ar.id,
        name: ar.name,
        pathLabel: ar.pathLabel,
        auraRadiusM: ar.auraRadiusM,
        auraText: ar.auraText,
        auraSummary: ar.auraSummary,
        consecrated: ar.consecrated,
        statusLabel: ar.statusLabel,
        selected: ar.selected,
        actionLabel: ar.actionLabel,
        accent: ar.accent,
      })),
      archwayShortTally: am.shortTally,
      archwayTally: am.tallyText,
      selectedArchwayId: am.selectedArchwayId,
      volleyFilter: vm.elementFilter,
      volleys: vm.entries.map((vl) => ({
        id: vl.id,
        element: vl.element,
        name: vl.name,
        radiusM: vl.radiusM,
        radiusText: vl.radiusText,
        volleyTag: vl.volleyTag,
        salvoSummary: vl.salvoSummary,
        effectSummary: vl.effectSummary,
        mastered: vl.mastered,
        selected: vl.selected,
        accent: vl.accent,
      })),
      volleyTally: vm.tallyText,
      selectedVolleyId: vm.selectedVolleyId,
      words: BEACON_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onVesperMode: () => {
        state.standingMode = 'vesper';
      },
      onAegisMode: () => {
        state.standingMode = 'aegis';
      },
      onArchwayFilter: (f) => am.onFilter(f),
      onSelectArchway: (id) => am.onSelectArchway(id),
      onVolleyFilter: (el) => vm.onElementFilter(el),
      onSelectVolley: (id) => vm.onSelectVolley(id),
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
      beacon,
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
// 2. Beacon 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('beacon 2-page spread renders fresh, endgame (4/4 consecrated, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof beaconPages, 'function');
  assert.equal(typeof beaconLeftPage, 'function');
  assert.equal(typeof beaconRightPage, 'function');
  assert.equal(typeof beaconFocusId, 'function');
  assert.equal(typeof beaconRightFocusId, 'function');

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(BEACON_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(BEACON_WORDS.vesperTab, SMALL) <= 26, 'vesperTab (SPIRE) fits 30px pill');
  assert.ok(measure(BEACON_WORDS.aegisTab, SMALL) <= 26, 'aegisTab (AEGIS) fits 30px pill');
  assert.ok(measure(BEACON_WORDS.beaconTab, SMALL) <= 28, 'beaconTab (ARCH) fits 32px pill');
  assert.ok(measure(BEACON_WORDS.volleyFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(BEACON_WORDS.volleyFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(BEACON_WORDS.volleyFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(BEACON_WORDS.volleyFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(BEACON_WORDS.volleyFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Dormant: 0/4 consecrated + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveBeaconJournal({
      standingMode: 'beacon',
      flags: new Set(),
      dim: 0,
      archwayFilter: 'all',
      selectedArchwayId: null,
      volleyFilter: 'all',
      selectedVolleyId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.beacon!.archwayShortTally, '0/4');
    assert.equal(freshView.beacon!.archways.length, 4);
    assert.equal(freshView.beacon!.volleys.length, 4);
    assert.equal(beaconFocusId(freshView.beacon!), 'bc.ar.solar_triumph_archway');
    assert.equal(beaconRightFocusId(freshView.beacon!), 'bc.vl.solar_lance_rain');
    auditBookSpread(freshView, ui, w, h, `beacon-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 consecrated + 4/4 mastered + focused archway & focused volley
    const endgameHarness = createInteractiveBeaconJournal({
      standingMode: 'beacon',
      flags: new Set([
        'archway:all',
        'volley:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      archwayFilter: 'all',
      selectedArchwayId: 'nightlord_omen_archway',
      volleyFilter: 'all',
      selectedVolleyId: 'nightlord_comet_verdict',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.beacon!.archwayShortTally, '4/4');
    assert.equal(
      endgameView.beacon!.archwayTally,
      tx('ui.books:bc_ar_tally', { n: 4 }) || '4/4 raised',
    );
    assert.equal(
      endgameView.beacon!.volleyTally,
      tx('ui.books:bc_vl_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.beacon!.archways.filter((ar) => ar.consecrated).length, 4);
    assert.equal(endgameView.beacon!.volleys.filter((vl) => vl.mastered).length, 4);
    assert.equal(beaconFocusId(endgameView.beacon!), 'bc.ar.nightlord_omen_archway');
    assert.equal(beaconRightFocusId(endgameView.beacon!), 'bc.vl.nightlord_comet_verdict');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `beacon-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted archway filter chips
    for (const afKey of ARCHWAY_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `bc.af.${afKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts bc.af.${afKey}`);
      assert.ok(
        measure(BEACON_WORDS.archwayFilters[afKey], SMALL) <= chip.w - 4,
        `${w}x${h}: bc.af.${afKey} label "${BEACON_WORDS.archwayFilters[afKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Star Volleys") and bc.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'bc.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts bc.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before bc.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(BEACON_WORDS.rightTitle, rightHeadingNode.w),
      BEACON_WORDS.rightTitle,
      `${w}x${h}: right heading "${BEACON_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(BEACON_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'bc.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: bc.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and bc.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'bc.tab.atlas',
      'bc.tab.vesper',
      'bc.tab.aegis',
      'bc.tab.beacon',
      'bc.af.all',
      'bc.af.consecrated',
      'bc.af.dormant',
      'bc.left.tally',
      'bc.right.tally',
      'bc.ef.all',
      'bc.ef.solar',
      'bc.ef.frost',
      'bc.ef.storm',
      'bc.ef.void',
      'bc.ar.solar_triumph_archway',
      'bc.ar.glacial_vault_archway',
      'bc.ar.tempest_gale_archway',
      'bc.ar.nightlord_omen_archway',
      'bc.vl.solar_lance_rain',
      'bc.vl.glacial_icicle_hail',
      'bc.vl.tempest_bolt_barrage',
      'bc.vl.nightlord_comet_verdict',
    ];
    for (const bcId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === bcId),
        `${w}x${h}: endgame Beacon mounts ${bcId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'bc.tab.beacon' && t.text === 'ARCH'),
      `${w}x${h}: bc.tab.beacon renders "ARCH" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Sanctuary Archways + 4 Starfall Volleys) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...SANCTUARY_ARCHWAY_KEYS.map((id) => `bc.ar.${id}`),
      ...STARFALL_VOLLEY_KEYS.map((id) => `bc.vl.${id}`),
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

    // 2c. Filtered single-item state: 1 consecrated archway + solar volley filter
    const singleItemHarness = createInteractiveBeaconJournal({
      standingMode: 'beacon',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      archwayFilter: 'consecrated',
      selectedArchwayId: 'solar_triumph_archway',
      volleyFilter: 'solar',
      selectedVolleyId: 'solar_lance_rain',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.beacon!.archways.map((a) => a.id),
      ['solar_triumph_archway'],
    );
    assert.deepEqual(
      singleItemView.beacon!.volleys.map((v) => v.id),
      ['solar_lance_rain'],
    );
    auditBookSpread(singleItemView, ui, w, h, `beacon-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: consecrated when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveBeaconJournal({
      standingMode: 'beacon',
      flags: new Set(),
      dim: 0,
      archwayFilter: 'consecrated',
      selectedArchwayId: 'solar_triumph_archway',
      volleyFilter: 'frost',
      selectedVolleyId: 'glacial_icicle_hail',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.beacon!.archwayShortTally, '0/4');
    assert.equal(starterEmptyView.beacon!.archways.length, 0);
    assert.deepEqual(
      starterEmptyView.beacon!.volleys.map((vl) => vl.id),
      ['glacial_icicle_hail'],
    );
    assert.equal(beaconFocusId(starterEmptyView.beacon!), 'bc.af.consecrated');
    assert.equal(beaconRightFocusId(starterEmptyView.beacon!), 'bc.vl.glacial_icicle_hail');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `beacon-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'bc.ar.empty'),
      `${w}x${h}: consecrated filter at 0/4 mounts bc.ar.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'bc.vl.glacial_icicle_hail'),
      `${w}x${h}: frost filter mounts bc.vl.glacial_icicle_hail`,
    );

    // 2e. Endgame Empty Filter: dormant when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveBeaconJournal({
      standingMode: 'beacon',
      flags: new Set(['archway:all', 'volley:all']),
      dim: 3,
      archwayFilter: 'dormant',
      selectedArchwayId: null,
      volleyFilter: 'void',
      selectedVolleyId: 'nightlord_comet_verdict',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.beacon!.archways.length, 0);
    assert.deepEqual(
      endgameEmptyView.beacon!.volleys.map((vl) => vl.id),
      ['nightlord_comet_verdict'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `beacon-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'bc.ar.empty'),
      `${w}x${h}: dormant filter at 4/4 mounts bc.ar.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'bc.vl.nightlord_comet_verdict'),
      `${w}x${h}: void filter mounts bc.vl.nightlord_comet_verdict`,
    );

    // 2f. Explicit empty right-page volley state mounts bc.vl.empty and falls back focus to bc.ef.storm
    const emptyVolleyBase = freshHarness.buildView();
    const emptyVolleySpread: BeaconSpreadView = {
      ...emptyVolleyBase.beacon!,
      volleyFilter: 'storm',
      volleys: [],
      selectedVolleyId: null,
    };
    assert.equal(beaconRightFocusId(emptyVolleySpread), 'bc.ef.storm');
    const emptyVolleyAudit = auditBookSpread(
      { ...emptyVolleyBase, beacon: emptyVolleySpread },
      ui,
      w,
      h,
      `beacon-empty-volley/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyVolleyAudit.nodes.some((n) => n.id === 'bc.vl.empty'),
      `${w}x${h}: empty volley list mounts bc.vl.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Beacon 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Beacon (ARCH) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveBeaconJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      archwayFilter: 'all',
      selectedArchwayId: null,
      volleyFilter: 'all',
      selectedVolleyId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.beacon (ARCH) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-beacon/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.beacon',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.beacon' && t.text === 'ARCH'),
      `${w}x${h}: jr.atlas.beacon renders "ARCH" with zero truncation`,
    );

    // Activate jr.atlas.beacon -> switches to standingMode: 'beacon'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.beacon')!.node);
    assert.equal(
      harness.state.standingMode,
      'beacon',
      `${w}x${h}: activating jr.atlas.beacon enters beacon mode`,
    );

    // 3b. Click every archway filter chip (bc.af.consecrated / dormant / all)
    for (const afKey of ['consecrated', 'dormant', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bc-pre-af-${afKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `bc.af.${afKey}`);
      assert.ok(chip, `${w}x${h}: archway filter chip bc.af.${afKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.archwayFilter, afKey);
      const nextView = harness.buildView();
      assert.equal(nextView.beacon!.archwayFilter, afKey);
      if (afKey === 'consecrated') assert.equal(nextView.beacon!.archways.length, 2);
      if (afKey === 'dormant') assert.equal(nextView.beacon!.archways.length, 2);
      if (afKey === 'all') assert.equal(nextView.beacon!.archways.length, 4);
      auditBookSpread(nextView, ui, w, h, `bc-af-${afKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental volley filter chip (bc.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bc-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `bc.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: volley filter chip bc.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.volleyFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.beacon!.volleyFilter, efKey);
      assert.equal(nextView.beacon!.volleys.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `bc-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary archway card (select & toggle off)
    for (const arId of SANCTUARY_ARCHWAY_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bc-pre-ar-${arId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `bc.ar.${arId}`);
      assert.ok(card, `${w}x${h}: archway card bc.ar.${arId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedArchwayId, arId);
      auditBookSpread(harness.buildView(), ui, w, h, `bc-ar-${arId}/${w}x${h}`, violations);
    }
    const curArCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `bc-ar-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `bc.ar.${harness.state.selectedArchwayId}`)!;
    activateNode(curArCard.node);
    assert.equal(
      harness.state.selectedArchwayId,
      null,
      `${w}x${h}: re-clicking sanctuary archway toggles focus off`,
    );

    // 3e. Click every starfall volley card (select & toggle off)
    for (const vlId of STARFALL_VOLLEY_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bc-pre-vl-${vlId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `bc.vl.${vlId}`);
      assert.ok(card, `${w}x${h}: volley card bc.vl.${vlId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedVolleyId, vlId);
      auditBookSpread(harness.buildView(), ui, w, h, `bc-vl-${vlId}/${w}x${h}`, violations);
    }
    const curVlCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `bc-vl-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `bc.vl.${harness.state.selectedVolleyId}`)!;
    activateNode(curVlCard.node);
    assert.equal(
      harness.state.selectedVolleyId,
      null,
      `${w}x${h}: re-clicking starfall volley toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select archways 0..3 and focus bc.ar.*
    harness.state.selectedArchwayId = null;
    for (let i = 0; i < SANCTUARY_ARCHWAY_KEYS.length; i++) {
      const expectedAr = SANCTUARY_ARCHWAY_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedArchwayId, expectedAr);
      assert.equal(ui.focused(), `bc.ar.${expectedAr}`);
    }

    // Left-page focus (bc.ar.* / bc.af.*): ArrowRight / ArrowLeft cycle archway filter chips
    ui.focusOn('bc.af.all');
    harness.state.archwayFilter = 'all';
    const kAfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-afr1/${w}x${h}`, violations);
    kAfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.archwayFilter, 'consecrated');
    assert.equal(ui.focused(), 'bc.af.consecrated');

    const kAfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-afr2/${w}x${h}`, violations);
    kAfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.archwayFilter, 'dormant');
    assert.equal(ui.focused(), 'bc.af.dormant');

    const kAfLeft = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-afl1/${w}x${h}`, violations);
    kAfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.archwayFilter, 'consecrated');
    assert.equal(ui.focused(), 'bc.af.consecrated');

    // Enter on focused bc.af.all restores 'all'
    ui.focusOn('bc.af.all');
    const kEnterAf = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-enter-af/${w}x${h}`, violations);
    kEnterAf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.archwayFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through archways & Enter selects focused archway
    harness.state.selectedArchwayId = 'solar_triumph_archway';
    ui.focusOn('bc.ar.solar_triumph_archway');
    const kArDn = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-ardn/${w}x${h}`, violations);
    kArDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedArchwayId, 'glacial_vault_archway');
    assert.equal(ui.focused(), 'bc.ar.glacial_vault_archway');

    const kArUp = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-arup/${w}x${h}`, violations);
    kArUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedArchwayId, 'solar_triumph_archway');
    assert.equal(ui.focused(), 'bc.ar.solar_triumph_archway');

    // Enter on focused bc.ar.tempest_gale_archway selects it
    ui.focusOn('bc.ar.tempest_gale_archway');
    const kEnterAr = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-enter-ar/${w}x${h}`, violations);
    kEnterAr.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedArchwayId, 'tempest_gale_archway');

    // Right-page focus (bc.ef.* / bc.vl.*): ArrowRight / ArrowLeft cycle elemental volley filters
    ui.focusOn('bc.ef.all');
    harness.state.volleyFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.volleyFilter, 'solar');
    assert.equal(ui.focused(), 'bc.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.volleyFilter, 'frost');
    assert.equal(ui.focused(), 'bc.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.volleyFilter, 'solar');

    // Enter on focused bc.ef.all restores 'all'
    ui.focusOn('bc.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.volleyFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through volleys & Enter selects/toggles focused volley
    harness.state.selectedVolleyId = 'solar_lance_rain';
    ui.focusOn('bc.vl.solar_lance_rain');
    const kVlDn = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-vldn/${w}x${h}`, violations);
    kVlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedVolleyId, 'glacial_icicle_hail');
    assert.equal(ui.focused(), 'bc.vl.glacial_icicle_hail');

    const kVlUp = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-vlup/${w}x${h}`, violations);
    kVlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedVolleyId, 'solar_lance_rain');

    ui.focusOn('bc.vl.nightlord_comet_verdict');
    const kEnterVl = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-enter-vl/${w}x${h}`, violations);
    kEnterVl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedVolleyId, 'nightlord_comet_verdict');

    // Enter again on already-selected volley toggles selection off
    const kEnterVlOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `bc-k-enter-vl-off/${w}x${h}`,
      violations,
    );
    kEnterVlOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedVolleyId, null);

    // Tab traversal across focusable nodes on the Beacon spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-tab-nav/${w}x${h}`, violations);
    const focusableBcIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('bc.'))
      .map((n) => n.id);
    assert.ok(
      focusableBcIds.length >= 16,
      `${w}x${h}: Beacon exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableBcIds.length})`,
    );
    ui.focusOn(focusableBcIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: vesper, aegis, beacon, atlas -> round-trip to beacon
    ui.focusOn('bc.tab.vesper');
    const kTabVesper = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-tab-vs/${w}x${h}`, violations);
    kTabVesper.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'vesper');

    harness.state.standingMode = 'beacon';
    ui.focusOn('bc.tab.aegis');
    const kTabAegis = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-tab-ag/${w}x${h}`, violations);
    kTabAegis.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'aegis');

    harness.state.standingMode = 'beacon';
    ui.focusOn('bc.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `bc-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'beacon';
    const bcRound = auditBookSpread(harness.buildView(), ui, w, h, `bc-round/${w}x${h}`, violations);
    activateNode(bcRound.nodes.find((n) => n.id === 'bc.tab.beacon')!.node);
    assert.equal(harness.state.standingMode, 'beacon');
    activateNode(bcRound.nodes.find((n) => n.id === 'bc.tab.vesper')!.node);
    assert.equal(harness.state.standingMode, 'vesper');
    activateNode(bcRound.nodes.find((n) => n.id === 'bc.tab.aegis')!.node);
    assert.equal(harness.state.standingMode, 'aegis');
    activateNode(bcRound.nodes.find((n) => n.id === 'bc.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.beacon')!.node);
    assert.equal(
      harness.state.standingMode,
      'beacon',
      `${w}x${h}: jr.atlas.beacon round-trips back to beacon`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Beacon navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:bc_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:bc_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogBcKeys = textIds().filter((id) => id.startsWith('ui.books:bc_'));
  assert.equal(
    catalogBcKeys.length,
    50,
    `catalog must include all 50 ui.books:bc_* keys (found ${catalogBcKeys.length})`,
  );

  const consecratedStatusKey = [
    'ui.books:bc_ar_cons',
    'ui.books:bc_ar_consecrated',
    'ui.books:bc_ar_raised',
    'ui.books:bc_ar_lit',
  ].find((k) => hasText(k));
  const dormantStatusKey = [
    'ui.books:bc_ar_dorm',
    'ui.books:bc_ar_dormant',
    'ui.books:bc_ar_unlit',
    'ui.books:bc_ar_sealed',
  ].find((k) => hasText(k));
  const pathKeyPrefix = ['ui.books:bc_ar_p.', 'ui.books:bc_ar_c.'].find((prefix) =>
    hasText(`${prefix}solar_triumph_archway`),
  );

  assert.ok(
    consecratedStatusKey,
    'catalog includes consecrated archway status key (bc_ar_cons / bc_ar_consecrated / bc_ar_raised)',
  );
  assert.ok(
    dormantStatusKey,
    'catalog includes dormant archway status key (bc_ar_dorm / bc_ar_dormant / bc_ar_unlit)',
  );
  assert.ok(
    pathKeyPrefix,
    'catalog includes archway path label keys (bc_ar_p.* / bc_ar_c.*)',
  );

  const expectedBcKeys = [
    'ui.books:bc_tab',
    'ui.books:bc_left_title',
    'ui.books:bc_right_title',
    'ui.books:bc_af_all',
    'ui.books:bc_af_consecrated',
    'ui.books:bc_af_dormant',
    'ui.books:bc_ar_short',
    'ui.books:bc_ar_tally',
    consecratedStatusKey,
    dormantStatusKey,
    'ui.books:bc_ar_sel',
    'ui.books:bc_ar_pick',
    'ui.books:bc_ar_rad',
    'ui.books:bc_ar_empty',
    'ui.books:bc_ar_n.solar_triumph_archway',
    'ui.books:bc_ar_n.glacial_vault_archway',
    'ui.books:bc_ar_n.tempest_gale_archway',
    'ui.books:bc_ar_n.nightlord_omen_archway',
    `${pathKeyPrefix}solar_triumph_archway`,
    `${pathKeyPrefix}glacial_vault_archway`,
    `${pathKeyPrefix}tempest_gale_archway`,
    `${pathKeyPrefix}nightlord_omen_archway`,
    'ui.books:bc_ar_a.solar_triumph_archway',
    'ui.books:bc_ar_a.glacial_vault_archway',
    'ui.books:bc_ar_a.tempest_gale_archway',
    'ui.books:bc_ar_a.nightlord_omen_archway',
    'ui.books:bc_ef_all',
    'ui.books:bc_ef_solar',
    'ui.books:bc_ef_frost',
    'ui.books:bc_ef_storm',
    'ui.books:bc_ef_void',
    'ui.books:bc_vl_tally',
    'ui.books:bc_vl_rad',
    'ui.books:bc_vl_empty',
    'ui.books:bc_vl_n.solar_lance_rain',
    'ui.books:bc_vl_n.glacial_icicle_hail',
    'ui.books:bc_vl_n.tempest_bolt_barrage',
    'ui.books:bc_vl_n.nightlord_comet_verdict',
    'ui.books:bc_vl_t.solar_lance_rain',
    'ui.books:bc_vl_t.glacial_icicle_hail',
    'ui.books:bc_vl_t.tempest_bolt_barrage',
    'ui.books:bc_vl_t.nightlord_comet_verdict',
    'ui.books:bc_vl_s.solar_lance_rain',
    'ui.books:bc_vl_s.glacial_icicle_hail',
    'ui.books:bc_vl_s.tempest_bolt_barrage',
    'ui.books:bc_vl_s.nightlord_comet_verdict',
    'ui.books:bc_vl_e.solar_lance_rain',
    'ui.books:bc_vl_e.glacial_icicle_hail',
    'ui.books:bc_vl_e.tempest_bolt_barrage',
    'ui.books:bc_vl_e.nightlord_comet_verdict',
  ] as const;

  assert.equal(expectedBcKeys.length, 50, 'expectedBcKeys enumerates all 50 ui.books:bc_* keys');

  const allAuditKeys = Array.from(new Set([...expectedBcKeys, ...catalogBcKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedBcKeys matches catalog ui.books:bc_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '7.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertBeaconPixelFontSafe(resolved, key, TEXT);
    assertBeaconPixelFontSafe(resolved, key, SMALL);
  }
});
