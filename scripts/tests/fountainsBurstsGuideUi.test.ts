// Milestone C34 QA Tests:
// 1. sanctuaryFountainsModel & parryBurstsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sanctuary Fountains:
//    dawn_sunbasin_fountain, glacial_spring_basin, tempest_aether_geyser, nightlord_ichor_font;
//    exact mist radii 16m, 14m, 18m, 15m; all 4 Parry Bursts:
//    solar_aegis_clash, glacial_mirror_riposte, tempest_gale_deflect, nightlord_eclipse_parry;
//    exact shockwave radii 4.5m, 4.2m, 5m, 5.2m; exact elements solar, frost, storm, void).
// 2. Wellspring 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 flowing, 4/4 mastered, focused fountain + focused burst), starter empty
//    filter (flowing when 0/4 + solar filter), endgame empty filter (dry when 4/4 + void filter),
//    measure-based fit checks, horizontal gap >= 2px between right heading ("Parry Bursts") and
//    ws.right.tally, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    ws.* nodes (ws.tab.*, ws.ff.*, ws.fn.*, ws.bf.*, ws.pb.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.wellspring
//    (WELLS) with zero overlap/truncation, switches to 'wellspring', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across fountain filters, fountains, elemental
//    parry burst filters, parry bursts (select/toggle), and tab jumps (atlas / firmament / bastion)
//    across all 4 viewports.
// 4. Pixel-font safety & complete ui.books:ws_* catalog coverage:
//    every ws_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
//    double-spaces, zero [ui.books:...] fallback markers, and zero tofu in TEXT and SMALL faces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasText, textIds, tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import { measure } from '../../src/ui/kit/font/measure';
import { cut } from '../../src/ui/kit/font/wrap';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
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
  BURST_FILTER_KEYS,
  type BurstFilterKey,
  FOUNTAIN_FILTER_KEYS,
  type FountainFilterKey,
  PARRY_BURST_KEYS,
  type ParryBurstKey,
  SANCTUARY_FOUNTAIN_KEYS,
  type SanctuaryFountainKey,
  type WellspringSpreadView,
  type WellspringWords,
  wellspringFocusId,
  wellspringLeftPage,
  wellspringPages,
  wellspringRightFocusId,
  wellspringRightPage,
} from '../../src/ui/kit/screens/books/wellspring';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  BURST_ELEMENT_FILTERS,
  type BurstElementFilter,
  FOUNTAIN_FILTERS,
  type FountainFilter,
  PARRY_BURST_IDS,
  type ParryBurstId,
  type ParryBurstsModel,
  SANCTUARY_FOUNTAIN_IDS,
  type SanctuaryFountainId,
  type SanctuaryFountainsModel,
  getFountainsBurstsRev,
  getFountainsBurstsState,
  normalizeBurstElementFilter,
  normalizeFountainFilter,
  normalizeParryBurstId,
  normalizeSanctuaryFountainId,
  parryBurstsModel,
  resetFountainsBurstsState,
  sanctuaryFountainsModel,
  selectParryBurst,
  selectSanctuaryFountain,
  setBurstElementFilter,
  setFountainFilter,
} from '../../src/ui/models/fountainsBurstsGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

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

function keyEv(key: string): KeyEv {
  return { key, code: key, shift: false, ctrl: false, alt: false, repeat: false };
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

/**
 * Strict pixel-font safety check for Sanctuary Fountains & Parry Bursts display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (wellspring.ts folds macrons via NFD).
 */
function assertWellspringPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedFountainId',
  'elementFilter',
  'selectedBurstId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertWellspringPixelFontSafe(value, path, TEXT);
      assertWellspringPixelFontSafe(value, path, SMALL);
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
  renderedTexts: { nodeId: string; text: string; face: string; w: number; x: number; y: number }[];
  setActiveNodeId(id: string): void;
}

const ZERO_ELLIPSIS_NODE_PREFIXES = [
  'jr.atlas.standing',
  'jr.atlas.town',
  'jr.atlas.atlas',
  'jr.atlas.wellspring',
  'jr.atlas.g.',
  'ws.',
];

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any raw tofu glyph, forbidden ś/#/°/…/·, or ellipsis fails immediately.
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
  const renderedTexts: {
    nodeId: string;
    text: string;
    face: string;
    w: number;
    x: number;
    y: number;
  }[] = [];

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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('ws.'))) {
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

  return {
    surf,
    renderedTexts,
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
// 1. sanctuaryFountainsModel & parryBurstsModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('sanctuaryFountainsModel & parryBurstsModel cover fresh state, exact mist/shockwave radii & elements, alias normalization, flowing/dry & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetFountainsBurstsState();

  assert.deepEqual([...SANCTUARY_FOUNTAIN_IDS], [
    'dawn_sunbasin_fountain',
    'glacial_spring_basin',
    'tempest_aether_geyser',
    'nightlord_ichor_font',
  ]);
  assert.deepEqual([...SANCTUARY_FOUNTAIN_KEYS], [...SANCTUARY_FOUNTAIN_IDS]);
  assert.deepEqual([...FOUNTAIN_FILTERS], ['all', 'flowing', 'dry']);
  assert.deepEqual([...FOUNTAIN_FILTER_KEYS], [...FOUNTAIN_FILTERS]);

  assert.deepEqual([...PARRY_BURST_IDS], [
    'solar_aegis_clash',
    'glacial_mirror_riposte',
    'tempest_gale_deflect',
    'nightlord_eclipse_parry',
  ]);
  assert.deepEqual([...PARRY_BURST_KEYS], [...PARRY_BURST_IDS]);
  assert.deepEqual([...BURST_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...BURST_FILTER_KEYS], [...BURST_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 flowing fountains & 0/4 mastered bursts + exact stats
  const freshFountains: SanctuaryFountainsModel = sanctuaryFountainsModel({});
  assert.equal(freshFountains.filter, 'all');
  assert.equal(freshFountains.all.length, 4);
  assert.equal(freshFountains.entries.length, 4);
  assert.equal(freshFountains.flowingCount, 0);
  assert.equal(freshFountains.totalCount, 4);
  assert.equal(freshFountains.shortTally, tx('ui.books:ws_fn_short', { n: 0 }) || '0/4');
  assert.equal(freshFountains.tallyText, tx('ui.books:ws_fn_tally', { n: 0 }) || '0/4 flowing');
  assert.equal(freshFountains.selectedFountainId, null);

  const expectedFountains: readonly [SanctuaryFountainId, number, string][] = [
    ['dawn_sunbasin_fountain', 16, '16m'],
    ['glacial_spring_basin', 14, '14m'],
    ['tempest_aether_geyser', 18, '18m'],
    ['nightlord_ichor_font', 15, '15m'],
  ];
  for (let i = 0; i < expectedFountains.length; i++) {
    const [id, mistRadiusM, mistText] = expectedFountains[i];
    const fn = freshFountains.all[i];
    assert.equal(fn.id, id);
    assert.equal(fn.mistRadiusM, mistRadiusM);
    assert.equal(fn.mistText, mistText);
    assert.equal(fn.flowing, false);
    assert.equal(fn.selected, false);
    assert.equal(fn.statusLabel, tx('ui.books:ws_fn_dry') || 'Dry');
    assert.equal(fn.actionLabel, tx('ui.books:ws_fn_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshFountains, 'sanctuaryFountainsModel(fresh)');

  const freshBursts: ParryBurstsModel = parryBurstsModel({});
  assert.equal(freshBursts.elementFilter, 'all');
  assert.equal(freshBursts.all.length, 4);
  assert.equal(freshBursts.entries.length, 4);
  assert.equal(freshBursts.masteredCount, 0);
  assert.equal(freshBursts.totalCount, 4);
  assert.equal(freshBursts.tallyText, tx('ui.books:ws_pb_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshBursts.selectedBurstId, null);

  const expectedBursts: readonly [
    ParryBurstId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_aegis_clash', 'solar', 4.5, '4.5m'],
    ['glacial_mirror_riposte', 'frost', 4.2, '4.2m'],
    ['tempest_gale_deflect', 'storm', 5, '5m'],
    ['nightlord_eclipse_parry', 'void', 5.2, '5.2m'],
  ];
  for (let i = 0; i < expectedBursts.length; i++) {
    const [id, element, shockRadiusM, shockText] = expectedBursts[i];
    const entry = freshBursts.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.shockRadiusM, shockRadiusM);
    assert.equal(entry.shockText, shockText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshBursts, 'parryBurstsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const fountainAliases: readonly [string | null | undefined, SanctuaryFountainId | null][] = [
    ['dawn_sunbasin_fountain', 'dawn_sunbasin_fountain'],
    ['dawn_sunbasin', 'dawn_sunbasin_fountain'],
    ['dawn_fountain', 'dawn_sunbasin_fountain'],
    ['sunbasin_fountain', 'dawn_sunbasin_fountain'],
    ['solar_fountain', 'dawn_sunbasin_fountain'],
    ['sun_fountain', 'dawn_sunbasin_fountain'],
    ['dawn', 'dawn_sunbasin_fountain'],
    ['sunbasin', 'dawn_sunbasin_fountain'],
    ['fountain', 'dawn_sunbasin_fountain'],
    ['luminarch', 'dawn_sunbasin_fountain'],
    ['  DAWN-SUNBASIN  ', 'dawn_sunbasin_fountain'],
    ['glacial_spring_basin', 'glacial_spring_basin'],
    ['glacial_spring', 'glacial_spring_basin'],
    ['glacial_basin', 'glacial_spring_basin'],
    ['spring_basin', 'glacial_spring_basin'],
    ['frost_fountain', 'glacial_spring_basin'],
    ['frost_basin', 'glacial_spring_basin'],
    ['frost_spring', 'glacial_spring_basin'],
    ['spring', 'glacial_spring_basin'],
    ['basin', 'glacial_spring_basin'],
    ['glacies', 'glacial_spring_basin'],
    ['  Frost Spring ', 'glacial_spring_basin'],
    ['tempest_aether_geyser', 'tempest_aether_geyser'],
    ['tempest_aether', 'tempest_aether_geyser'],
    ['tempest_geyser', 'tempest_aether_geyser'],
    ['aether_geyser', 'tempest_aether_geyser'],
    ['storm_geyser', 'tempest_aether_geyser'],
    ['storm_fountain', 'tempest_aether_geyser'],
    ['tempest_fountain', 'tempest_aether_geyser'],
    ['geyser', 'tempest_aether_geyser'],
    ['  STORM-GEYSER  ', 'tempest_aether_geyser'],
    ['nightlord_ichor_font', 'nightlord_ichor_font'],
    ['nightlord_ichor', 'nightlord_ichor_font'],
    ['nightlord_font', 'nightlord_ichor_font'],
    ['ichor_font', 'nightlord_ichor_font'],
    ['void_font', 'nightlord_ichor_font'],
    ['void_fountain', 'nightlord_ichor_font'],
    ['eclipse_font', 'nightlord_ichor_font'],
    ['ichor', 'nightlord_ichor_font'],
    ['font', 'nightlord_ichor_font'],
    ['kalanasa', 'nightlord_ichor_font'],
    ['  Void Font ', 'nightlord_ichor_font'],
    ['', null],
    ['   ', null],
    ['unknown_fountain', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of fountainAliases) {
    assert.equal(
      normalizeSanctuaryFountainId(raw),
      expected,
      `normalizeSanctuaryFountainId(${JSON.stringify(raw)})`,
    );
  }

  const fountainFilterAliases: readonly [string | null | undefined, FountainFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['flowing', 'flowing'],
    ['active', 'flowing'],
    ['open', 'flowing'],
    ['running', 'flowing'],
    ['filled', 'flowing'],
    ['restored', 'flowing'],
    ['ready', 'flowing'],
    ['  FLOWING  ', 'flowing'],
    ['dry', 'dry'],
    ['empty', 'dry'],
    ['dormant', 'dry'],
    ['drained', 'dry'],
    ['inactive', 'dry'],
    ['closed', 'dry'],
    ['pending', 'dry'],
    ['  DORMANT  ', 'dry'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of fountainFilterAliases) {
    assert.equal(
      normalizeFountainFilter(raw),
      expected,
      `normalizeFountainFilter(${JSON.stringify(raw)})`,
    );
  }

  const burstAliases: readonly [string | null | undefined, ParryBurstId | null][] = [
    ['solar_aegis_clash', 'solar_aegis_clash'],
    ['solar_aegis', 'solar_aegis_clash'],
    ['solar_clash', 'solar_aegis_clash'],
    ['aegis_clash', 'solar_aegis_clash'],
    ['solar_parry', 'solar_aegis_clash'],
    ['solar_burst', 'solar_aegis_clash'],
    ['sun_clash', 'solar_aegis_clash'],
    ['aegis', 'solar_aegis_clash'],
    ['clash', 'solar_aegis_clash'],
    ['luminarch', 'solar_aegis_clash'],
    ['  SOLAR-CLASH  ', 'solar_aegis_clash'],
    ['glacial_mirror_riposte', 'glacial_mirror_riposte'],
    ['glacial_mirror', 'glacial_mirror_riposte'],
    ['glacial_riposte', 'glacial_mirror_riposte'],
    ['mirror_riposte', 'glacial_mirror_riposte'],
    ['frost_riposte', 'glacial_mirror_riposte'],
    ['frost_parry', 'glacial_mirror_riposte'],
    ['frost_burst', 'glacial_mirror_riposte'],
    ['glacial_parry', 'glacial_mirror_riposte'],
    ['mirror', 'glacial_mirror_riposte'],
    ['riposte', 'glacial_mirror_riposte'],
    ['glacies', 'glacial_mirror_riposte'],
    ['  Frost Riposte ', 'glacial_mirror_riposte'],
    ['tempest_gale_deflect', 'tempest_gale_deflect'],
    ['tempest_gale', 'tempest_gale_deflect'],
    ['tempest_deflect', 'tempest_gale_deflect'],
    ['gale_deflect', 'tempest_gale_deflect'],
    ['storm_deflect', 'tempest_gale_deflect'],
    ['storm_parry', 'tempest_gale_deflect'],
    ['storm_burst', 'tempest_gale_deflect'],
    ['tempest_parry', 'tempest_gale_deflect'],
    ['deflect', 'tempest_gale_deflect'],
    ['  STORM-DEFLECT  ', 'tempest_gale_deflect'],
    ['nightlord_eclipse_parry', 'nightlord_eclipse_parry'],
    ['nightlord_eclipse', 'nightlord_eclipse_parry'],
    ['nightlord_parry', 'nightlord_eclipse_parry'],
    ['eclipse_parry', 'nightlord_eclipse_parry'],
    ['void_parry', 'nightlord_eclipse_parry'],
    ['void_burst', 'nightlord_eclipse_parry'],
    ['eclipse_burst', 'nightlord_eclipse_parry'],
    ['parry', 'nightlord_eclipse_parry'],
    ['kalanasa', 'nightlord_eclipse_parry'],
    ['  Void Parry ', 'nightlord_eclipse_parry'],
    ['', null],
    ['   ', null],
    ['unknown_burst', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of burstAliases) {
    assert.equal(
      normalizeParryBurstId(raw),
      expected,
      `normalizeParryBurstId(${JSON.stringify(raw)})`,
    );
  }

  const burstFilterAliases: readonly [string | null | undefined, BurstElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['dawn', 'solar'],
    ['aegis', 'solar'],
    ['radiant', 'solar'],
    ['  AEGIS  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['mirror', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['deflect', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['parry', 'void'],
    ['  PARRY  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of burstFilterAliases) {
    assert.equal(
      normalizeBurstElementFilter(raw),
      expected,
      `normalizeBurstElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Flowing/dry filtering (all, flowing, dry) + empty filter states & progression sources
  const emptyFlowing = sanctuaryFountainsModel({ flags: new Set(), filter: 'flowing' });
  assert.equal(emptyFlowing.filter, 'flowing');
  assert.equal(emptyFlowing.all.length, 4);
  assert.equal(emptyFlowing.entries.length, 0, 'flowing filter returns 0 entries at 0/4 flowing');
  assert.equal(emptyFlowing.flowingCount, 0);

  const allDry = sanctuaryFountainsModel({ flags: new Set(), filter: 'dry' });
  assert.equal(allDry.entries.length, 4, 'dry filter returns all 4 at 0/4 flowing');

  // Partial 2/4 via boss/domain flags
  const midFlowing = sanctuaryFountainsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'flowing',
    selectedFountainId: 'tempest_aether_geyser',
  });
  assert.equal(midFlowing.flowingCount, 2);
  assert.equal(midFlowing.shortTally, '2/4');
  assert.deepEqual(
    midFlowing.entries.map((fn) => fn.id),
    ['dawn_sunbasin_fountain', 'tempest_aether_geyser'],
  );
  assert.equal(midFlowing.entries[1].selected, true);
  assert.equal(midFlowing.entries[1].actionLabel, tx('ui.books:ws_fn_sel') || 'Focused');
  assert.equal(midFlowing.entries[1].statusLabel, tx('ui.books:ws_fn_flow') || 'Flowing');

  const midDry = sanctuaryFountainsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'dry',
  });
  assert.deepEqual(
    midDry.entries.map((fn) => fn.id),
    ['glacial_spring_basin', 'nightlord_ichor_font'],
  );

  // Explicit flowingIds alias resolution
  const aliasFlowing = sanctuaryFountainsModel({
    flowingIds: ['sunbasin', 'ichor'],
  });
  assert.equal(aliasFlowing.flowingCount, 2);
  assert.deepEqual(
    aliasFlowing.all.map((fn) => fn.flowing),
    [true, false, false, true],
  );

  // Full 4/4 via fountain:all -> dry filter empty
  const fullFountains = sanctuaryFountainsModel({
    flags: new Set(['fountain:all']),
    selectedFountainId: 'nightlord_ichor_font',
  });
  assert.equal(fullFountains.flowingCount, 4);
  assert.equal(fullFountains.shortTally, '4/4');
  assert.equal(fullFountains.tallyText, tx('ui.books:ws_fn_tally', { n: 4 }) || '4/4 flowing');
  assert.ok(fullFountains.all.every((fn) => fn.flowing));
  assert.equal(fullFountains.all[3].selected, true);
  assertAllDisplayStringsSafe(fullFountains, 'sanctuaryFountainsModel(full)');

  const fullDryEmpty = sanctuaryFountainsModel({
    flags: new Set(['fountain:all']),
    filter: 'dry',
  });
  assert.equal(fullDryEmpty.entries.length, 0, 'dry filter returns 0 entries at 4/4 flowing');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<BurstElementFilter, readonly ParryBurstId[]>> = {
    all: PARRY_BURST_IDS,
    solar: ['solar_aegis_clash'],
    frost: ['glacial_mirror_riposte'],
    storm: ['tempest_gale_deflect'],
    void: ['nightlord_eclipse_parry'],
  };
  for (const el of BURST_ELEMENT_FILTERS) {
    const pb = parryBurstsModel({
      flags: new Set(['burst:all']),
      elementFilter: el,
    });
    assert.equal(pb.elementFilter, el);
    assert.equal(pb.all.length, 4);
    assert.equal(pb.masteredCount, 4);
    assert.deepEqual(
      pb.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching parry burst(s)`,
    );
    assertAllDisplayStringsSafe(pb, `parryBurstsModel(filter:${el})`);
  }

  // Partial burst mastery via boss flags and masteredIds aliases
  const midBursts = parryBurstsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedBurstId: 'glacial_mirror_riposte',
  });
  assert.equal(midBursts.masteredCount, 2);
  assert.equal(midBursts.tallyText, tx('ui.books:ws_pb_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midBursts.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midBursts.all[1].selected, true);

  const aliasBursts = parryBurstsModel({
    masteredIds: ['deflect', 'kalanasa'],
  });
  assert.equal(aliasBursts.masteredCount, 2);
  assert.deepEqual(
    aliasBursts.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const ffLog: FountainFilter[] = [];
  const fnLog: SanctuaryFountainId[] = [];
  const bfLog: BurstElementFilter[] = [];
  const pbLog: ParryBurstId[] = [];
  const revBeforeCustom = getFountainsBurstsRev();

  const customFountains = sanctuaryFountainsModel({
    filter: 'flowing',
    selectedFountainId: 'tempest_aether_geyser',
    onFilter: (f) => ffLog.push(f),
    onSelectFountain: (id) => fnLog.push(id),
  });
  customFountains.onFilter('dry');
  customFountains.onSelectFountain('nightlord_ichor_font');

  const customBursts = parryBurstsModel({
    elementFilter: 'storm',
    selectedBurstId: 'tempest_gale_deflect',
    onElementFilter: (el) => bfLog.push(el),
    onSelectBurst: (id) => pbLog.push(id),
  });
  customBursts.onElementFilter('void');
  customBursts.onSelectBurst('nightlord_eclipse_parry');

  assert.deepEqual(ffLog, ['dry']);
  assert.deepEqual(fnLog, ['nightlord_ichor_font']);
  assert.deepEqual(bfLog, ['void']);
  assert.deepEqual(pbLog, ['nightlord_eclipse_parry']);
  assert.equal(
    getFountainsBurstsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setFountainFilter, selectSanctuaryFountain toggle on/off,
  //     setBurstElementFilter, selectParryBurst toggle on/off, getFountainsBurstsRev bumps,
  //     resetFountainsBurstsState
  resetFountainsBurstsState();
  let rev = getFountainsBurstsRev();
  assert.deepEqual(getFountainsBurstsState(), {
    fountainFilter: 'all',
    selectedFountainId: null,
    burstFilter: 'all',
    selectedBurstId: null,
  });

  setFountainFilter('all');
  assert.equal(getFountainsBurstsRev(), rev, 'setting identical fountainFilter is a no-op');
  setFountainFilter('flowing');
  assert.equal(getFountainsBurstsRev(), ++rev, 'setFountainFilter bumps rev');
  assert.equal(getFountainsBurstsState().fountainFilter, 'flowing');

  selectSanctuaryFountain('dawn_sunbasin_fountain');
  assert.equal(getFountainsBurstsRev(), ++rev, 'selectSanctuaryFountain selects and bumps rev');
  assert.equal(getFountainsBurstsState().selectedFountainId, 'dawn_sunbasin_fountain');

  // Toggle off when selecting the already-selected sanctuary fountain
  selectSanctuaryFountain('dawn_sunbasin_fountain');
  assert.equal(
    getFountainsBurstsRev(),
    ++rev,
    'selectSanctuaryFountain toggles off when re-selected',
  );
  assert.equal(getFountainsBurstsState().selectedFountainId, null);

  selectSanctuaryFountain(null);
  assert.equal(
    getFountainsBurstsRev(),
    rev,
    'selectSanctuaryFountain(null) when already null is idempotent',
  );

  selectSanctuaryFountain('tempest_aether_geyser');
  assert.equal(getFountainsBurstsRev(), ++rev);
  selectSanctuaryFountain(null);
  assert.equal(
    getFountainsBurstsRev(),
    ++rev,
    'selectSanctuaryFountain(null) clears active selection',
  );
  assert.equal(getFountainsBurstsState().selectedFountainId, null);

  setBurstElementFilter('all');
  assert.equal(getFountainsBurstsRev(), rev, 'setting identical burstFilter is a no-op');
  setBurstElementFilter('frost');
  assert.equal(getFountainsBurstsRev(), ++rev, 'setBurstElementFilter bumps rev');
  assert.equal(getFountainsBurstsState().burstFilter, 'frost');

  selectParryBurst('nightlord_eclipse_parry');
  assert.equal(getFountainsBurstsRev(), ++rev, 'selectParryBurst selects and bumps rev');
  assert.equal(getFountainsBurstsState().selectedBurstId, 'nightlord_eclipse_parry');

  // Toggle off when selecting the already-selected parry burst
  selectParryBurst('nightlord_eclipse_parry');
  assert.equal(
    getFountainsBurstsRev(),
    ++rev,
    'selectParryBurst toggles off when re-selected',
  );
  assert.equal(getFountainsBurstsState().selectedBurstId, null);

  selectParryBurst(null);
  assert.equal(
    getFountainsBurstsRev(),
    rev,
    'selectParryBurst(null) when already null is idempotent',
  );

  selectParryBurst('solar_aegis_clash');
  assert.equal(getFountainsBurstsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeFountains = sanctuaryFountainsModel();
  assert.equal(storeFountains.filter, 'flowing');
  storeFountains.onFilter('dry');
  assert.equal(getFountainsBurstsRev(), ++rev);
  storeFountains.onSelectFountain('nightlord_ichor_font');
  assert.equal(getFountainsBurstsRev(), ++rev);
  assert.equal(getFountainsBurstsState().selectedFountainId, 'nightlord_ichor_font');

  const storeBursts = parryBurstsModel();
  assert.equal(storeBursts.elementFilter, 'frost');
  assert.equal(storeBursts.selectedBurstId, 'solar_aegis_clash');
  storeBursts.onElementFilter('void');
  assert.equal(getFountainsBurstsRev(), ++rev);
  storeBursts.onSelectBurst('tempest_gale_deflect');
  assert.equal(getFountainsBurstsRev(), ++rev);
  assert.equal(getFountainsBurstsState().selectedBurstId, 'tempest_gale_deflect');

  resetFountainsBurstsState();
  assert.equal(getFountainsBurstsRev(), ++rev, 'resetFountainsBurstsState bumps rev when dirty');
  assert.deepEqual(getFountainsBurstsState(), {
    fountainFilter: 'all',
    selectedFountainId: null,
    burstFilter: 'all',
    selectedBurstId: null,
  });
  resetFountainsBurstsState();
  assert.equal(getFountainsBurstsRev(), rev, 'second resetFountainsBurstsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Wellspring Interactive Harness for Tests 2 & 3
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

const WELLSPRING_WORDS: WellspringWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  firmamentTab: tx('ui.books:fm_tab') || 'STARS',
  bastionTab: tx('ui.books:bs_tab') || 'GATES',
  wellspringTab: tx('ui.books:ws_tab') || 'WELLS',
  leftTitle: tx('ui.books:ws_left_title') || 'Town Fountains',
  rightTitle: tx('ui.books:ws_right_title') || 'Parry Bursts',
  fountainFilters: {
    all: tx('ui.books:ws_ff_all') || 'ALL',
    flowing: tx('ui.books:ws_ff_flowing') || 'FLOWING',
    dry: tx('ui.books:ws_ff_dry') || 'DRY',
  },
  burstFilters: {
    all: tx('ui.books:ws_bf_all') || 'ALL',
    solar: tx('ui.books:ws_bf_solar') || 'SOLAR',
    frost: tx('ui.books:ws_bf_frost') || 'FROST',
    storm: tx('ui.books:ws_bf_storm') || 'STORM',
    void: tx('ui.books:ws_bf_void') || 'VOID',
  },
  emptyFountain: tx('ui.books:ws_fn_empty') || 'No fountains in this filter',
  emptyBurst: tx('ui.books:ws_pb_empty') || 'No bursts in this element',
};

function createInteractiveWellspringJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  flowingIds?: readonly string[];
  masteredIds?: readonly string[];
  fountainFilter?: FountainFilterKey;
  selectedFountainId?: SanctuaryFountainKey | null;
  burstFilter?: BurstFilterKey;
  selectedBurstId?: ParryBurstKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    fountainFilter: (opts.fountainFilter ?? 'all') as FountainFilterKey,
    selectedFountainId:
      opts.selectedFountainId !== undefined
        ? opts.selectedFountainId
        : (null as SanctuaryFountainKey | null),
    burstFilter: (opts.burstFilter ?? 'all') as BurstFilterKey,
    selectedBurstId:
      opts.selectedBurstId !== undefined
        ? opts.selectedBurstId
        : (null as ParryBurstKey | null),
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

    const fm = sanctuaryFountainsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      flowingIds: opts.flowingIds,
      filter: state.fountainFilter,
      selectedFountainId: state.selectedFountainId,
      onFilter: (f) => {
        state.fountainFilter = f;
      },
      onSelectFountain: (id) => {
        state.selectedFountainId =
          opts.toggleSelection && state.selectedFountainId === id ? null : id;
      },
    });

    const bm = parryBurstsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.burstFilter,
      selectedBurstId: state.selectedBurstId,
      onElementFilter: (el) => {
        state.burstFilter = el;
      },
      onSelectBurst: (id) => {
        state.selectedBurstId =
          opts.toggleSelection && state.selectedBurstId === id ? null : id;
      },
    });

    const wellspring: WellspringSpreadView = {
      fountainFilter: fm.filter,
      fountains: fm.entries.map((fn) => ({
        id: fn.id,
        name: fn.name,
        courtLabel: fn.courtLabel,
        mistRadiusM: fn.mistRadiusM,
        mistText: fn.mistText,
        basinSummary: fn.basinSummary,
        flowing: fn.flowing,
        statusLabel: fn.statusLabel,
        selected: fn.selected,
        actionLabel: fn.actionLabel,
        accent: fn.accent,
      })),
      fountainShortTally: fm.shortTally,
      fountainTally: fm.tallyText,
      selectedFountainId: fm.selectedFountainId,
      burstFilter: bm.elementFilter,
      bursts: bm.entries.map((pb) => ({
        id: pb.id,
        element: pb.element,
        name: pb.name,
        shockRadiusM: pb.shockRadiusM,
        shockText: pb.shockText,
        deflectTag: pb.deflectTag,
        waveSummary: pb.waveSummary,
        counterSummary: pb.counterSummary,
        mastered: pb.mastered,
        selected: pb.selected,
        accent: pb.accent,
      })),
      burstTally: bm.tallyText,
      selectedBurstId: bm.selectedBurstId,
      words: WELLSPRING_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onFirmamentMode: () => {
        state.standingMode = 'firmament';
      },
      onBastionMode: () => {
        state.standingMode = 'bastion';
      },
      onFountainFilter: (f) => fm.onFilter(f),
      onSelectFountain: (id) => fm.onSelectFountain(id),
      onBurstFilter: (el) => bm.onElementFilter(el),
      onSelectBurst: (id) => bm.onSelectBurst(id),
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
      wellspring,
      crew: [],
      member: 0,
      onSection() {},
      onPage() {},
      onChoose() {},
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
  renderedTexts: AuditingSurfaceHandle['renderedTexts'];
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
  return { screen, pages, nodes, renderedTexts: auditSurf.renderedTexts };
}

// ============================================================================
// 2. Wellspring 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('wellspring 2-page spread renders endgame (4/4 flowing, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof wellspringPages, 'function');
  assert.equal(typeof wellspringLeftPage, 'function');
  assert.equal(typeof wellspringRightPage, 'function');
  assert.equal(typeof wellspringFocusId, 'function');
  assert.equal(typeof wellspringRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(WELLSPRING_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(WELLSPRING_WORDS.firmamentTab, SMALL) <= 26, 'firmamentTab (STARS) fits 30px pill');
  assert.ok(measure(WELLSPRING_WORDS.bastionTab, SMALL) <= 26, 'bastionTab (GATES) fits 30px pill');
  assert.ok(measure(WELLSPRING_WORDS.wellspringTab, SMALL) <= 28, 'wellspringTab (WELLS) fits 32px pill');
  assert.ok(measure(WELLSPRING_WORDS.fountainFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(WELLSPRING_WORDS.fountainFilters.flowing, SMALL) <= 30, 'FLOWING fits 34px chip');
  assert.ok(measure(WELLSPRING_WORDS.fountainFilters.dry, SMALL) <= 18, 'DRY fits 22px chip');
  assert.ok(measure(WELLSPRING_WORDS.burstFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(WELLSPRING_WORDS.burstFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(WELLSPRING_WORDS.burstFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(WELLSPRING_WORDS.burstFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(WELLSPRING_WORDS.burstFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 flowing + 4/4 mastered + focused fountain & focused burst
    const endgameHarness = createInteractiveWellspringJournal({
      standingMode: 'wellspring',
      flags: new Set([
        'fountain:all',
        'burst:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      fountainFilter: 'all',
      selectedFountainId: 'nightlord_ichor_font',
      burstFilter: 'all',
      selectedBurstId: 'nightlord_eclipse_parry',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.wellspring!.fountainShortTally, '4/4');
    assert.equal(
      endgameView.wellspring!.fountainTally,
      tx('ui.books:ws_fn_tally', { n: 4 }) || '4/4 flowing',
    );
    assert.equal(
      endgameView.wellspring!.burstTally,
      tx('ui.books:ws_pb_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.wellspring!.fountains.filter((fn) => fn.flowing).length, 4);
    assert.equal(endgameView.wellspring!.bursts.filter((pb) => pb.mastered).length, 4);
    assert.equal(wellspringFocusId(endgameView.wellspring!), 'ws.fn.nightlord_ichor_font');
    assert.equal(wellspringRightFocusId(endgameView.wellspring!), 'ws.pb.nightlord_eclipse_parry');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `wellspring-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Parry Bursts") and ws.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'ws.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts ws.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before ws.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(WELLSPRING_WORDS.rightTitle, rightHeadingNode.w),
      WELLSPRING_WORDS.rightTitle,
      `${w}x${h}: right heading "${WELLSPRING_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(WELLSPRING_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'ws.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: ws.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and ws.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'ws.tab.atlas',
      'ws.tab.firmament',
      'ws.tab.bastion',
      'ws.tab.wellspring',
      'ws.ff.all',
      'ws.ff.flowing',
      'ws.ff.dry',
      'ws.left.tally',
      'ws.right.tally',
      'ws.bf.all',
      'ws.bf.solar',
      'ws.bf.frost',
      'ws.bf.storm',
      'ws.bf.void',
      'ws.fn.dawn_sunbasin_fountain',
      'ws.fn.glacial_spring_basin',
      'ws.fn.tempest_aether_geyser',
      'ws.fn.nightlord_ichor_font',
      'ws.pb.solar_aegis_clash',
      'ws.pb.glacial_mirror_riposte',
      'ws.pb.tempest_gale_deflect',
      'ws.pb.nightlord_eclipse_parry',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Wellspring mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'ws.tab.wellspring' && t.text === 'WELLS'),
      `${w}x${h}: ws.tab.wellspring renders "WELLS" without truncation`,
    );

    // 2b. Starter Empty Filter: flowing when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveWellspringJournal({
      standingMode: 'wellspring',
      flags: new Set(),
      dim: 0,
      fountainFilter: 'flowing',
      selectedFountainId: null,
      burstFilter: 'solar',
      selectedBurstId: 'solar_aegis_clash',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.wellspring!.fountainShortTally, '0/4');
    assert.equal(starterEmptyView.wellspring!.fountains.length, 0);
    assert.deepEqual(
      starterEmptyView.wellspring!.bursts.map((pb) => pb.id),
      ['solar_aegis_clash'],
    );
    assert.equal(wellspringFocusId(starterEmptyView.wellspring!), 'ws.ff.flowing');
    assert.equal(wellspringRightFocusId(starterEmptyView.wellspring!), 'ws.pb.solar_aegis_clash');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `wellspring-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ws.fn.empty'),
      `${w}x${h}: flowing filter at 0/4 mounts ws.fn.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ws.pb.solar_aegis_clash'),
      `${w}x${h}: solar filter mounts ws.pb.solar_aegis_clash`,
    );

    // 2c. Endgame Empty Filter: dry when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveWellspringJournal({
      standingMode: 'wellspring',
      flags: new Set(['fountain:all', 'burst:all']),
      dim: 3,
      fountainFilter: 'dry',
      selectedFountainId: null,
      burstFilter: 'void',
      selectedBurstId: 'nightlord_eclipse_parry',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.wellspring!.fountains.length, 0);
    assert.deepEqual(
      endgameEmptyView.wellspring!.bursts.map((pb) => pb.id),
      ['nightlord_eclipse_parry'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `wellspring-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ws.fn.empty'),
      `${w}x${h}: dry filter at 4/4 mounts ws.fn.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ws.pb.nightlord_eclipse_parry'),
      `${w}x${h}: void filter mounts ws.pb.nightlord_eclipse_parry`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Wellspring 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Wellspring (WELLS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveWellspringJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      fountainFilter: 'all',
      selectedFountainId: null,
      burstFilter: 'all',
      selectedBurstId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.wellspring (WELLS) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-wellspring/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.wellspring',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.wellspring' && t.text === 'WELLS'),
      `${w}x${h}: jr.atlas.wellspring renders "WELLS" with zero truncation`,
    );

    // Activate jr.atlas.wellspring -> switches to standingMode: 'wellspring'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.wellspring')!.node);
    assert.equal(
      harness.state.standingMode,
      'wellspring',
      `${w}x${h}: activating jr.atlas.wellspring enters wellspring mode`,
    );

    // 3b. Click every fountain filter chip (ws.ff.flowing / dry / all)
    for (const ffKey of ['flowing', 'dry', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ws-pre-ff-${ffKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ws.ff.${ffKey}`);
      assert.ok(chip, `${w}x${h}: fountain filter chip ws.ff.${ffKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.fountainFilter, ffKey);
      const nextView = harness.buildView();
      assert.equal(nextView.wellspring!.fountainFilter, ffKey);
      if (ffKey === 'flowing') assert.equal(nextView.wellspring!.fountains.length, 2);
      if (ffKey === 'dry') assert.equal(nextView.wellspring!.fountains.length, 2);
      if (ffKey === 'all') assert.equal(nextView.wellspring!.fountains.length, 4);
      auditBookSpread(nextView, ui, w, h, `ws-ff-${ffKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental parry burst filter chip (ws.bf.solar / frost / storm / void / all)
    for (const bfKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ws-pre-bf-${bfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ws.bf.${bfKey}`);
      assert.ok(chip, `${w}x${h}: burst filter chip ws.bf.${bfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.burstFilter, bfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.wellspring!.burstFilter, bfKey);
      assert.equal(nextView.wellspring!.bursts.length, bfKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `ws-bf-${bfKey}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary fountain card (select & toggle off)
    for (const fnId of SANCTUARY_FOUNTAIN_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ws-pre-fn-${fnId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ws.fn.${fnId}`);
      assert.ok(card, `${w}x${h}: fountain card ws.fn.${fnId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedFountainId, fnId);
      auditBookSpread(harness.buildView(), ui, w, h, `ws-fn-${fnId}/${w}x${h}`, violations);
    }
    // Re-click currently focused fountain to verify toggle-off
    const curFnCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ws-fn-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ws.fn.${harness.state.selectedFountainId}`)!;
    activateNode(curFnCard.node);
    assert.equal(
      harness.state.selectedFountainId,
      null,
      `${w}x${h}: re-clicking fountain toggles focus off`,
    );

    // 3e. Click every parry burst card (select & toggle off)
    for (const pbId of PARRY_BURST_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ws-pre-pb-${pbId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ws.pb.${pbId}`);
      assert.ok(card, `${w}x${h}: burst card ws.pb.${pbId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedBurstId, pbId);
      auditBookSpread(harness.buildView(), ui, w, h, `ws-pb-${pbId}/${w}x${h}`, violations);
    }
    const curPbCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ws-pb-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ws.pb.${harness.state.selectedBurstId}`)!;
    activateNode(curPbCard.node);
    assert.equal(
      harness.state.selectedBurstId,
      null,
      `${w}x${h}: re-clicking parry burst toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select sanctuary fountains 0..3 and focus ws.fn.*
    harness.state.selectedFountainId = null;
    for (let i = 0; i < SANCTUARY_FOUNTAIN_KEYS.length; i++) {
      const expectedFn = SANCTUARY_FOUNTAIN_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedFountainId, expectedFn);
      assert.equal(ui.focused(), `ws.fn.${expectedFn}`);
    }

    // Left-page focus (ws.fn.* / ws.ff.*): ArrowRight / ArrowLeft cycle fountain filter chips
    ui.focusOn('ws.ff.all');
    harness.state.fountainFilter = 'all';
    const kFfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-ffr1/${w}x${h}`, violations);
    kFfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.fountainFilter, 'flowing');
    assert.equal(ui.focused(), 'ws.ff.flowing');

    const kFfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-ffr2/${w}x${h}`, violations);
    kFfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.fountainFilter, 'dry');
    assert.equal(ui.focused(), 'ws.ff.dry');

    const kFfLeft = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-ffl1/${w}x${h}`, violations);
    kFfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.fountainFilter, 'flowing');
    assert.equal(ui.focused(), 'ws.ff.flowing');

    // Enter on focused ws.ff.all restores 'all'
    ui.focusOn('ws.ff.all');
    const kEnterFf = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-enter-ff/${w}x${h}`, violations);
    kEnterFf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.fountainFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through fountains & Enter selects focused fountain
    harness.state.selectedFountainId = 'dawn_sunbasin_fountain';
    ui.focusOn('ws.fn.dawn_sunbasin_fountain');
    const kFnDn = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-fndn/${w}x${h}`, violations);
    kFnDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedFountainId, 'glacial_spring_basin');
    assert.equal(ui.focused(), 'ws.fn.glacial_spring_basin');

    const kFnUp = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-fnup/${w}x${h}`, violations);
    kFnUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedFountainId, 'dawn_sunbasin_fountain');
    assert.equal(ui.focused(), 'ws.fn.dawn_sunbasin_fountain');

    // Enter on focused ws.fn.tempest_aether_geyser selects it
    ui.focusOn('ws.fn.tempest_aether_geyser');
    const kEnterFn = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-enter-fn/${w}x${h}`, violations);
    kEnterFn.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedFountainId, 'tempest_aether_geyser');

    // Right-page focus (ws.bf.* / ws.pb.*): ArrowRight / ArrowLeft cycle elemental burst filters
    ui.focusOn('ws.bf.all');
    harness.state.burstFilter = 'all';
    const kBfR1 = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-bfr1/${w}x${h}`, violations);
    kBfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.burstFilter, 'solar');
    assert.equal(ui.focused(), 'ws.bf.solar');

    const kBfR2 = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-bfr2/${w}x${h}`, violations);
    kBfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.burstFilter, 'frost');
    assert.equal(ui.focused(), 'ws.bf.frost');

    const kBfL1 = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-bfl1/${w}x${h}`, violations);
    kBfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.burstFilter, 'solar');

    // Enter on focused ws.bf.all restores 'all'
    ui.focusOn('ws.bf.all');
    const kEnterBf = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-enter-bf/${w}x${h}`, violations);
    kEnterBf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.burstFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through parry bursts & Enter selects/toggles focused burst
    harness.state.selectedBurstId = 'solar_aegis_clash';
    ui.focusOn('ws.pb.solar_aegis_clash');
    const kPbDn = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-pbdn/${w}x${h}`, violations);
    kPbDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedBurstId, 'glacial_mirror_riposte');
    assert.equal(ui.focused(), 'ws.pb.glacial_mirror_riposte');

    const kPbUp = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-pbup/${w}x${h}`, violations);
    kPbUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedBurstId, 'solar_aegis_clash');

    ui.focusOn('ws.pb.nightlord_eclipse_parry');
    const kEnterPb = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-enter-pb/${w}x${h}`, violations);
    kEnterPb.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBurstId, 'nightlord_eclipse_parry');

    // Enter again on already-selected burst toggles selection off
    const kEnterPbOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ws-k-enter-pb-off/${w}x${h}`,
      violations,
    );
    kEnterPbOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBurstId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: firmament, bastion, atlas -> round-trip to wellspring
    ui.focusOn('ws.tab.firmament');
    const kTabFirmament = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-tab-fm/${w}x${h}`, violations);
    kTabFirmament.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'firmament');

    harness.state.standingMode = 'wellspring';
    ui.focusOn('ws.tab.bastion');
    const kTabBastion = auditBookSpread(harness.buildView(), ui, w, h, `ws-k-tab-bs/${w}x${h}`, violations);
    kTabBastion.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'bastion');

    harness.state.standingMode = 'wellspring';
    const wsRound = auditBookSpread(harness.buildView(), ui, w, h, `ws-round/${w}x${h}`, violations);
    activateNode(wsRound.nodes.find((n) => n.id === 'ws.tab.firmament')!.node);
    assert.equal(harness.state.standingMode, 'firmament');
    activateNode(wsRound.nodes.find((n) => n.id === 'ws.tab.bastion')!.node);
    assert.equal(harness.state.standingMode, 'bastion');
    activateNode(wsRound.nodes.find((n) => n.id === 'ws.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.wellspring')!.node);
    assert.equal(
      harness.state.standingMode,
      'wellspring',
      `${w}x${h}: jr.atlas.wellspring round-trips back to wellspring`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Wellspring navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:ws_* Catalog Coverage
// ============================================================================

test('all ui.books:ws_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedWsKeys = [
    'ui.books:ws_tab',
    'ui.books:ws_left_title',
    'ui.books:ws_right_title',
    'ui.books:ws_ff_all',
    'ui.books:ws_ff_flowing',
    'ui.books:ws_ff_dry',
    'ui.books:ws_fn_short',
    'ui.books:ws_fn_tally',
    'ui.books:ws_fn_flow',
    'ui.books:ws_fn_dry',
    'ui.books:ws_fn_sel',
    'ui.books:ws_fn_pick',
    'ui.books:ws_fn_rad',
    'ui.books:ws_fn_empty',
    'ui.books:ws_fn_n.dawn_sunbasin_fountain',
    'ui.books:ws_fn_n.glacial_spring_basin',
    'ui.books:ws_fn_n.tempest_aether_geyser',
    'ui.books:ws_fn_n.nightlord_ichor_font',
    'ui.books:ws_fn_c.dawn_sunbasin_fountain',
    'ui.books:ws_fn_c.glacial_spring_basin',
    'ui.books:ws_fn_c.tempest_aether_geyser',
    'ui.books:ws_fn_c.nightlord_ichor_font',
    'ui.books:ws_fn_b.dawn_sunbasin_fountain',
    'ui.books:ws_fn_b.glacial_spring_basin',
    'ui.books:ws_fn_b.tempest_aether_geyser',
    'ui.books:ws_fn_b.nightlord_ichor_font',
    'ui.books:ws_bf_all',
    'ui.books:ws_bf_solar',
    'ui.books:ws_bf_frost',
    'ui.books:ws_bf_storm',
    'ui.books:ws_bf_void',
    'ui.books:ws_pb_tally',
    'ui.books:ws_pb_rad',
    'ui.books:ws_pb_empty',
    'ui.books:ws_pb_n.solar_aegis_clash',
    'ui.books:ws_pb_n.glacial_mirror_riposte',
    'ui.books:ws_pb_n.tempest_gale_deflect',
    'ui.books:ws_pb_n.nightlord_eclipse_parry',
    'ui.books:ws_pb_t.solar_aegis_clash',
    'ui.books:ws_pb_t.glacial_mirror_riposte',
    'ui.books:ws_pb_t.tempest_gale_deflect',
    'ui.books:ws_pb_t.nightlord_eclipse_parry',
    'ui.books:ws_pb_w.solar_aegis_clash',
    'ui.books:ws_pb_w.glacial_mirror_riposte',
    'ui.books:ws_pb_w.tempest_gale_deflect',
    'ui.books:ws_pb_w.nightlord_eclipse_parry',
    'ui.books:ws_pb_e.solar_aegis_clash',
    'ui.books:ws_pb_e.glacial_mirror_riposte',
    'ui.books:ws_pb_e.tempest_gale_deflect',
    'ui.books:ws_pb_e.nightlord_eclipse_parry',
  ] as const;

  // Verify every ui.books:ws_* key present in the catalog is covered and audited
  const catalogWsKeys = textIds().filter((id) => id.startsWith('ui.books:ws_'));
  assert.ok(catalogWsKeys.length >= expectedWsKeys.length, 'catalog includes all ui.books:ws_* keys');

  const allAuditKeys = Array.from(new Set([...expectedWsKeys, ...catalogWsKeys]));
  const sampleSlots = { n: 4, m: '5.2' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertWellspringPixelFontSafe(resolved, key, TEXT);
    assertWellspringPixelFontSafe(resolved, key, SMALL);
  }
});
