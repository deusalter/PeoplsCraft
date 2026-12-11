// Milestone C37 QA & Visual Audit Tests:
// 1. sanctuaryPavilionsModel & resonancePulsesModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sanctuary Sun-Pavilions:
//    dawn_colonnade_gazebo, glacial_crystal_arbor, tempest_wind_pavilion, nightlord_veil_rotunda;
//    exact aura radii 18m, 16m, 20m, 18m; all 4 Resonance Pulse-Wave Arts:
//    solar_flare_ripple, glacial_frost_nova, tempest_sonic_boom, nightlord_abyssal_toll;
//    exact pulse radii 8m, 7.5m, 9m, 8.5m; exact elements solar, frost, storm, void).
// 2. Solstice 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/sheltered (0/4 warmed, 0/4 mastered), full endgame (4/4 warmed, 4/4 mastered,
//    focused pavilion + focused pulse), filtered single-item, starter empty filter
//    (warmed when 0/4 + frost filter), endgame empty filter (sheltered when 4/4 + void filter),
//    empty pulse list (sl.pw.empty), measure-based fit checks, horizontal gap >= 2px between
//    right heading ("Pulse Waves") and sl.right.tally, all 8 custom 7x7 pixmap emblems verified
//    non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    sl.* nodes (sl.tab.*, sl.pf.*, sl.pv.*, sl.ef.*, sl.pw.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.solstice
//    (ARBOR) with zero overlap/truncation, switches to 'solstice', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape) across pavilion filters, pavilions,
//    elemental pulse filters, resonance pulses (select/toggle), and tab jumps
//    (atlas / chronicle / requiem) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:sl_* catalog coverage:
//    every sl_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  PAVILION_FILTER_KEYS,
  PULSE_FILTER_KEYS,
  RESONANCE_PULSE_KEYS,
  SANCTUARY_PAVILION_KEYS,
  type SolsticeSpreadView,
  type SolsticeWords,
  solsticeFocusId,
  solsticeLeftPage,
  solsticePages,
  solsticeRightFocusId,
  solsticeRightPage,
} from '../../src/ui/kit/screens/books/solstice';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  PAVILION_FILTERS,
  PULSE_ELEMENT_FILTERS,
  RESONANCE_PULSE_IDS,
  SANCTUARY_PAVILION_IDS,
  getPavilionsPulsesRev,
  getPavilionsPulsesState,
  normalizePavilionFilter,
  normalizePulseElementFilter,
  normalizeResonancePulseId,
  normalizeSanctuaryPavilionId,
  resetPavilionsPulsesState,
  resonancePulsesModel,
  sanctuaryPavilionsModel,
  selectResonancePulse,
  selectSanctuaryPavilion,
  setPavilionFilter,
  setPulseFilter,
} from '../../src/ui/models/pavilionsPulsesGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type SanctuaryPavilionId = (typeof SANCTUARY_PAVILION_IDS)[number];
type PavilionFilter = (typeof PAVILION_FILTERS)[number];
type ResonancePulseId = (typeof RESONANCE_PULSE_IDS)[number];
type PulseElementFilter = (typeof PULSE_ELEMENT_FILTERS)[number];
type SanctuaryPavilionKey = (typeof SANCTUARY_PAVILION_KEYS)[number];
type PavilionFilterKey = (typeof PAVILION_FILTER_KEYS)[number];
type ResonancePulseKey = (typeof RESONANCE_PULSE_KEYS)[number];
type PulseFilterKey = (typeof PULSE_FILTER_KEYS)[number];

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
 * Strict pixel-font safety check for Sanctuary Sun-Pavilions & Resonance Pulse-Wave Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (solstice.ts folds macrons via NFD).
 */
function assertSolsticePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedPavilionId',
  'elementFilter',
  'selectedPulseId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertSolsticePixelFontSafe(value, path, TEXT);
      assertSolsticePixelFontSafe(value, path, SMALL);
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
  'jr.atlas.solstice',
  'jr.atlas.g.',
  'sl.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('sl.'))) {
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
// 1. Pure sanctuaryPavilionsModel, resonancePulsesModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('sanctuaryPavilionsModel & resonancePulsesModel cover fresh/sheltered state, exact aura & pulse radii, alias normalization, warmed/sheltered & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetPavilionsPulsesState();

  assert.deepEqual([...SANCTUARY_PAVILION_IDS], [
    'dawn_colonnade_gazebo',
    'glacial_crystal_arbor',
    'tempest_wind_pavilion',
    'nightlord_veil_rotunda',
  ]);
  assert.deepEqual([...SANCTUARY_PAVILION_KEYS], [...SANCTUARY_PAVILION_IDS]);
  assert.deepEqual([...PAVILION_FILTERS], ['all', 'warmed', 'sheltered']);
  assert.deepEqual([...PAVILION_FILTER_KEYS], [...PAVILION_FILTERS]);

  assert.deepEqual([...RESONANCE_PULSE_IDS], [
    'solar_flare_ripple',
    'glacial_frost_nova',
    'tempest_sonic_boom',
    'nightlord_abyssal_toll',
  ]);
  assert.deepEqual([...RESONANCE_PULSE_KEYS], [...RESONANCE_PULSE_IDS]);
  assert.deepEqual([...PULSE_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...PULSE_FILTER_KEYS], [...PULSE_ELEMENT_FILTERS]);

  const warmedStatusWord = firstCatalogText(
    ['ui.books:sl_pv_warm', 'ui.books:sl_pv_warmed'],
    'Warmed',
  );
  const shelteredStatusWord = firstCatalogText(
    ['ui.books:sl_pv_shelt', 'ui.books:sl_pv_sheltered', 'ui.books:sl_pv_shlt'],
    'Sheltered',
  );

  // 1a. Fresh / sheltered state {} -> 0/4 warmed pavilions & 0/4 mastered pulse waves + exact stats
  const freshPavilions = sanctuaryPavilionsModel({ dim: 0 });
  assert.equal(freshPavilions.filter, 'all');
  assert.equal(freshPavilions.all.length, 4);
  assert.equal(freshPavilions.entries.length, 4);
  assert.equal(freshPavilions.warmedCount, 0);
  assert.equal(freshPavilions.totalCount, 4);
  assert.equal(freshPavilions.shortTally, tx('ui.books:sl_pv_short', { n: 0 }) || '0/4');
  assert.equal(freshPavilions.tallyText, tx('ui.books:sl_pv_tally', { n: 0 }) || '0/4 warmed');
  assert.equal(freshPavilions.selectedPavilionId, null);

  const expectedPavilions: readonly [SanctuaryPavilionId, number, string][] = [
    ['dawn_colonnade_gazebo', 18, '18m'],
    ['glacial_crystal_arbor', 16, '16m'],
    ['tempest_wind_pavilion', 20, '20m'],
    ['nightlord_veil_rotunda', 18, '18m'],
  ];
  for (let i = 0; i < expectedPavilions.length; i++) {
    const [id, auraRadiusM, auraText] = expectedPavilions[i];
    const pv = freshPavilions.all[i];
    assert.equal(pv.id, id);
    assert.equal(pv.auraRadiusM, auraRadiusM);
    assert.equal(pv.auraText, auraText);
    assert.ok(pv.name.length > 0, `pavilion ${id} has non-empty name`);
    assert.ok(pv.courtLabel.length > 0, `pavilion ${id} has non-empty courtLabel`);
    assert.ok(pv.auraSummary.length > 0, `pavilion ${id} has non-empty auraSummary`);
    assert.ok(pv.accent.length > 0, `pavilion ${id} has accent`);
    assert.equal(pv.warmed, false);
    assert.equal(pv.selected, false);
    assert.equal(pv.statusLabel, shelteredStatusWord);
    assert.equal(pv.actionLabel, tx('ui.books:sl_pv_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshPavilions, 'sanctuaryPavilionsModel(fresh)');

  const freshPulses = resonancePulsesModel({});
  assert.equal(freshPulses.elementFilter, 'all');
  assert.equal(freshPulses.all.length, 4);
  assert.equal(freshPulses.entries.length, 4);
  assert.equal(freshPulses.masteredCount, 0);
  assert.equal(freshPulses.totalCount, 4);
  assert.equal(freshPulses.tallyText, tx('ui.books:sl_pw_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshPulses.selectedPulseId, null);

  const expectedPulses: readonly [
    ResonancePulseId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_flare_ripple', 'solar', 8, '8m'],
    ['glacial_frost_nova', 'frost', 7.5, '7.5m'],
    ['tempest_sonic_boom', 'storm', 9, '9m'],
    ['nightlord_abyssal_toll', 'void', 8.5, '8.5m'],
  ];
  for (let i = 0; i < expectedPulses.length; i++) {
    const [id, element, radiusM, radiusText] = expectedPulses[i];
    const pw = freshPulses.all[i];
    assert.equal(pw.id, id);
    assert.equal(pw.element, element);
    assert.equal(pw.radiusM, radiusM);
    assert.equal(pw.radiusText, radiusText);
    assert.ok(pw.name.length > 0, `pulse ${id} has non-empty name`);
    assert.ok(pw.pulseTag.length > 0, `pulse ${id} has non-empty pulseTag`);
    assert.ok(pw.waveSummary.length > 0, `pulse ${id} has non-empty waveSummary`);
    assert.ok(pw.effectSummary.length > 0, `pulse ${id} has non-empty effectSummary`);
    assert.ok(pw.accent.length > 0, `pulse ${id} has accent`);
    assert.equal(pw.mastered, false);
    assert.equal(pw.selected, false);
  }
  assertAllDisplayStringsSafe(freshPulses, 'resonancePulsesModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const pavilionAliases: readonly [string | null | undefined, SanctuaryPavilionId | null][] = [
    ['dawn_colonnade_gazebo', 'dawn_colonnade_gazebo'],
    ['dawn_colonnade', 'dawn_colonnade_gazebo'],
    ['colonnade_gazebo', 'dawn_colonnade_gazebo'],
    ['gazebo', 'dawn_colonnade_gazebo'],
    ['dawn', 'dawn_colonnade_gazebo'],
    ['solar', 'dawn_colonnade_gazebo'],
    ['ignis', 'dawn_colonnade_gazebo'],
    ['luminarch', 'dawn_colonnade_gazebo'],
    ['  DAWN-COLONNADE-GAZEBO  ', 'dawn_colonnade_gazebo'],
    ['glacial_crystal_arbor', 'glacial_crystal_arbor'],
    ['crystal_arbor', 'glacial_crystal_arbor'],
    ['arbor', 'glacial_crystal_arbor'],
    ['glacial', 'glacial_crystal_arbor'],
    ['frost', 'glacial_crystal_arbor'],
    ['glacies', 'glacial_crystal_arbor'],
    ['  Glacial Crystal Arbor ', 'glacial_crystal_arbor'],
    ['tempest_wind_pavilion', 'tempest_wind_pavilion'],
    ['wind_pavilion', 'tempest_wind_pavilion'],
    ['tempest', 'tempest_wind_pavilion'],
    ['storm', 'tempest_wind_pavilion'],
    ['vajra', 'tempest_wind_pavilion'],
    ['  TEMPEST-WIND-PAVILION  ', 'tempest_wind_pavilion'],
    ['nightlord_veil_rotunda', 'nightlord_veil_rotunda'],
    ['veil_rotunda', 'nightlord_veil_rotunda'],
    ['rotunda', 'nightlord_veil_rotunda'],
    ['nightlord', 'nightlord_veil_rotunda'],
    ['void', 'nightlord_veil_rotunda'],
    ['kalanasa', 'nightlord_veil_rotunda'],
    ['  Veil Rotunda ', 'nightlord_veil_rotunda'],
    ['', null],
    ['   ', null],
    ['unknown_pavilion', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of pavilionAliases) {
    assert.equal(
      normalizeSanctuaryPavilionId(raw),
      expected,
      `normalizeSanctuaryPavilionId(${JSON.stringify(raw)})`,
    );
  }

  const pavilionFilterAliases: readonly [string | null | undefined, PavilionFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['warmed', 'warmed'],
    ['lit', 'warmed'],
    ['active', 'warmed'],
    ['  WARMED  ', 'warmed'],
    ['  LIT  ', 'warmed'],
    ['sheltered', 'sheltered'],
    ['unlit', 'sheltered'],
    ['dormant', 'sheltered'],
    ['  SHELTERED  ', 'sheltered'],
    ['  UNLIT  ', 'sheltered'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of pavilionFilterAliases) {
    assert.equal(
      normalizePavilionFilter(raw),
      expected,
      `normalizePavilionFilter(${JSON.stringify(raw)})`,
    );
  }

  const pulseAliases: readonly [string | null | undefined, ResonancePulseId | null][] = [
    ['solar_flare_ripple', 'solar_flare_ripple'],
    ['solar_flare', 'solar_flare_ripple'],
    ['flare_ripple', 'solar_flare_ripple'],
    ['ripple', 'solar_flare_ripple'],
    ['solar', 'solar_flare_ripple'],
    ['ignis', 'solar_flare_ripple'],
    ['luminarch', 'solar_flare_ripple'],
    ['  SOLAR-FLARE-RIPPLE  ', 'solar_flare_ripple'],
    ['glacial_frost_nova', 'glacial_frost_nova'],
    ['frost_nova', 'glacial_frost_nova'],
    ['nova', 'glacial_frost_nova'],
    ['frost', 'glacial_frost_nova'],
    ['glacies', 'glacial_frost_nova'],
    ['  Frost Nova ', 'glacial_frost_nova'],
    ['tempest_sonic_boom', 'tempest_sonic_boom'],
    ['sonic_boom', 'tempest_sonic_boom'],
    ['sonic', 'tempest_sonic_boom'],
    ['storm', 'tempest_sonic_boom'],
    ['vajra', 'tempest_sonic_boom'],
    ['  SONIC-BOOM  ', 'tempest_sonic_boom'],
    ['nightlord_abyssal_toll', 'nightlord_abyssal_toll'],
    ['abyssal_toll', 'nightlord_abyssal_toll'],
    ['toll', 'nightlord_abyssal_toll'],
    ['void', 'nightlord_abyssal_toll'],
    ['kalanasa', 'nightlord_abyssal_toll'],
    ['  Abyssal Toll ', 'nightlord_abyssal_toll'],
    ['', null],
    ['   ', null],
    ['unknown_pulse', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of pulseAliases) {
    assert.equal(
      normalizeResonancePulseId(raw),
      expected,
      `normalizeResonancePulseId(${JSON.stringify(raw)})`,
    );
  }

  const pulseFilterAliases: readonly [string | null | undefined, PulseElementFilter | null][] = [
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
  for (const [raw, expected] of pulseFilterAliases) {
    assert.equal(
      normalizePulseElementFilter(raw),
      expected,
      `normalizePulseElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Warmed/sheltered filtering (all, warmed, sheltered), dim, empty states,
  //     progression via flags & warmedIds, selection preservation & fallback
  const emptyWarmed = sanctuaryPavilionsModel({ flags: new Set(), dim: 0, filter: 'warmed' });
  assert.equal(emptyWarmed.filter, 'warmed');
  assert.equal(emptyWarmed.all.length, 4);
  assert.equal(emptyWarmed.entries.length, 0, 'warmed filter returns 0 entries at 0/4 warmed');
  assert.equal(emptyWarmed.warmedCount, 0);

  const allSheltered = sanctuaryPavilionsModel({ flags: new Set(), dim: 0, filter: 'sheltered' });
  assert.equal(allSheltered.entries.length, 4, 'sheltered filter returns all 4 at 0/4 warmed');

  // Partial 2/4 via boss/domain flags + dim
  const midWarmed = sanctuaryPavilionsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'warmed',
    selectedPavilionId: 'tempest_wind_pavilion',
  });
  assert.equal(midWarmed.warmedCount, 2);
  assert.equal(midWarmed.shortTally, '2/4');
  assert.deepEqual(
    midWarmed.entries.map((pv) => pv.id),
    ['dawn_colonnade_gazebo', 'tempest_wind_pavilion'],
  );
  assert.equal(midWarmed.selectedPavilionId, 'tempest_wind_pavilion');
  assert.equal(midWarmed.entries[1].selected, true);
  assert.equal(midWarmed.entries[1].actionLabel, tx('ui.books:sl_pv_sel') || 'Focused');
  assert.equal(midWarmed.entries[1].statusLabel, warmedStatusWord);

  // Selection preservation in model when selected pavilion is outside visible filter
  const midShelteredWithOutOfFilterSel = sanctuaryPavilionsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'sheltered',
    selectedPavilionId: 'tempest_wind_pavilion',
  });
  assert.deepEqual(
    midShelteredWithOutOfFilterSel.entries.map((pv) => pv.id),
    ['glacial_crystal_arbor', 'nightlord_veil_rotunda'],
  );
  assert.equal(
    midShelteredWithOutOfFilterSel.selectedPavilionId,
    'tempest_wind_pavilion',
    'selectedPavilionId preserved across filter change',
  );
  assert.equal(
    midShelteredWithOutOfFilterSel.all.find((p) => p.id === 'tempest_wind_pavilion')?.selected,
    true,
  );

  // Explicit warmedIds alias resolution
  const aliasWarmed = sanctuaryPavilionsModel({
    warmedIds: ['gazebo', 'veil_rotunda'],
    dim: 1,
  });
  assert.equal(aliasWarmed.warmedCount, 2);
  assert.deepEqual(
    aliasWarmed.all.map((pv) => pv.warmed),
    [true, false, false, true],
  );

  // Full 4/4 via pavilion:all -> sheltered filter empty
  const fullPavilions = sanctuaryPavilionsModel({
    flags: new Set(['pavilion:all']),
    dim: 3,
    selectedPavilionId: 'nightlord_veil_rotunda',
  });
  assert.equal(fullPavilions.warmedCount, 4);
  assert.equal(fullPavilions.shortTally, '4/4');
  assert.equal(fullPavilions.tallyText, tx('ui.books:sl_pv_tally', { n: 4 }) || '4/4 warmed');
  assert.ok(fullPavilions.all.every((pv) => pv.warmed));
  assert.equal(fullPavilions.all[3].selected, true);
  assertAllDisplayStringsSafe(fullPavilions, 'sanctuaryPavilionsModel(full)');

  const fullShelteredEmpty = sanctuaryPavilionsModel({
    flags: new Set(['pavilion:all']),
    dim: 3,
    filter: 'sheltered',
  });
  assert.equal(
    fullShelteredEmpty.entries.length,
    0,
    'sheltered filter returns 0 entries at 4/4 warmed',
  );

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<PulseElementFilter, readonly ResonancePulseId[]>> = {
    all: RESONANCE_PULSE_IDS,
    solar: ['solar_flare_ripple'],
    frost: ['glacial_frost_nova'],
    storm: ['tempest_sonic_boom'],
    void: ['nightlord_abyssal_toll'],
  };
  for (const el of PULSE_ELEMENT_FILTERS) {
    const pw = resonancePulsesModel({
      flags: new Set(['pulse:all']),
      elementFilter: el,
    });
    assert.equal(pw.elementFilter, el);
    assert.equal(pw.all.length, 4);
    assert.equal(pw.masteredCount, 4);
    assert.deepEqual(
      pw.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching resonance pulse(s)`,
    );
    assertAllDisplayStringsSafe(pw, `resonancePulsesModel(filter:${el})`);
  }

  // Partial pulse mastery via boss/domain flags and masteredIds aliases
  const midPulses = resonancePulsesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedPulseId: 'glacial_frost_nova',
  });
  assert.equal(midPulses.masteredCount, 2);
  assert.equal(midPulses.tallyText, tx('ui.books:sl_pw_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midPulses.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midPulses.all[1].selected, true);

  const aliasPulses = resonancePulsesModel({
    masteredIds: ['sonic_boom', 'kalanasa'],
  });
  assert.equal(aliasPulses.masteredCount, 2);
  assert.deepEqual(
    aliasPulses.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const pfLog: PavilionFilter[] = [];
  const pvLog: SanctuaryPavilionId[] = [];
  const efLog: PulseElementFilter[] = [];
  const pwLog: ResonancePulseId[] = [];
  const revBeforeCustom = getPavilionsPulsesRev();

  const customPavilions = sanctuaryPavilionsModel({
    filter: 'warmed',
    selectedPavilionId: 'tempest_wind_pavilion',
    onFilter: (f) => pfLog.push(f),
    onSelectPavilion: (id) => pvLog.push(id),
  });
  customPavilions.onFilter('sheltered');
  customPavilions.onSelectPavilion('nightlord_veil_rotunda');

  const customPulses = resonancePulsesModel({
    elementFilter: 'storm',
    selectedPulseId: 'tempest_sonic_boom',
    onElementFilter: (el) => efLog.push(el),
    onSelectPulse: (id) => pwLog.push(id),
  });
  customPulses.onElementFilter('void');
  customPulses.onSelectPulse('nightlord_abyssal_toll');

  assert.deepEqual(pfLog, ['sheltered']);
  assert.deepEqual(pvLog, ['nightlord_veil_rotunda']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(pwLog, ['nightlord_abyssal_toll']);
  assert.equal(
    getPavilionsPulsesRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setPavilionFilter, selectSanctuaryPavilion toggle on/off,
  //     setPulseFilter, selectResonancePulse toggle on/off, getPavilionsPulsesRev bumps,
  //     resetPavilionsPulsesState
  resetPavilionsPulsesState();
  let rev = getPavilionsPulsesRev();
  assert.deepEqual(getPavilionsPulsesState(), {
    pavilionFilter: 'all',
    selectedPavilionId: null,
    pulseFilter: 'all',
    selectedPulseId: null,
  });

  setPavilionFilter('all');
  assert.equal(getPavilionsPulsesRev(), rev, 'setting identical pavilionFilter is a no-op');
  setPavilionFilter('warmed');
  assert.equal(getPavilionsPulsesRev(), ++rev, 'setPavilionFilter bumps rev');
  assert.equal(getPavilionsPulsesState().pavilionFilter, 'warmed');

  selectSanctuaryPavilion('dawn_colonnade_gazebo');
  assert.equal(getPavilionsPulsesRev(), ++rev, 'selectSanctuaryPavilion selects and bumps rev');
  assert.equal(getPavilionsPulsesState().selectedPavilionId, 'dawn_colonnade_gazebo');

  // Toggle off when selecting the already-selected sanctuary pavilion
  selectSanctuaryPavilion('dawn_colonnade_gazebo');
  assert.equal(
    getPavilionsPulsesRev(),
    ++rev,
    'selectSanctuaryPavilion toggles off when re-selected',
  );
  assert.equal(getPavilionsPulsesState().selectedPavilionId, null);

  selectSanctuaryPavilion(null);
  assert.equal(
    getPavilionsPulsesRev(),
    rev,
    'selectSanctuaryPavilion(null) when already null is idempotent',
  );

  selectSanctuaryPavilion('tempest_wind_pavilion');
  assert.equal(getPavilionsPulsesRev(), ++rev);
  selectSanctuaryPavilion(null);
  assert.equal(
    getPavilionsPulsesRev(),
    ++rev,
    'selectSanctuaryPavilion(null) clears active selection',
  );
  assert.equal(getPavilionsPulsesState().selectedPavilionId, null);

  setPulseFilter('all');
  assert.equal(getPavilionsPulsesRev(), rev, 'setting identical pulseFilter is a no-op');
  setPulseFilter('frost');
  assert.equal(getPavilionsPulsesRev(), ++rev, 'setPulseFilter bumps rev');
  assert.equal(getPavilionsPulsesState().pulseFilter, 'frost');

  selectResonancePulse('nightlord_abyssal_toll');
  assert.equal(getPavilionsPulsesRev(), ++rev, 'selectResonancePulse selects and bumps rev');
  assert.equal(getPavilionsPulsesState().selectedPulseId, 'nightlord_abyssal_toll');

  // Toggle off when selecting the already-selected resonance pulse
  selectResonancePulse('nightlord_abyssal_toll');
  assert.equal(
    getPavilionsPulsesRev(),
    ++rev,
    'selectResonancePulse toggles off when re-selected',
  );
  assert.equal(getPavilionsPulsesState().selectedPulseId, null);

  selectResonancePulse(null);
  assert.equal(
    getPavilionsPulsesRev(),
    rev,
    'selectResonancePulse(null) when already null is idempotent',
  );

  selectResonancePulse('solar_flare_ripple');
  assert.equal(getPavilionsPulsesRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storePavilions = sanctuaryPavilionsModel();
  assert.equal(storePavilions.filter, 'warmed');
  storePavilions.onFilter('sheltered');
  assert.equal(getPavilionsPulsesRev(), ++rev);
  storePavilions.onSelectPavilion('nightlord_veil_rotunda');
  assert.equal(getPavilionsPulsesRev(), ++rev);
  assert.equal(getPavilionsPulsesState().selectedPavilionId, 'nightlord_veil_rotunda');

  const storePulses = resonancePulsesModel();
  assert.equal(storePulses.elementFilter, 'frost');
  assert.equal(storePulses.selectedPulseId, 'solar_flare_ripple');
  storePulses.onElementFilter('void');
  assert.equal(getPavilionsPulsesRev(), ++rev);
  storePulses.onSelectPulse('tempest_sonic_boom');
  assert.equal(getPavilionsPulsesRev(), ++rev);
  assert.equal(getPavilionsPulsesState().selectedPulseId, 'tempest_sonic_boom');

  resetPavilionsPulsesState();
  assert.equal(getPavilionsPulsesRev(), ++rev, 'resetPavilionsPulsesState bumps rev when dirty');
  assert.deepEqual(getPavilionsPulsesState(), {
    pavilionFilter: 'all',
    selectedPavilionId: null,
    pulseFilter: 'all',
    selectedPulseId: null,
  });
  resetPavilionsPulsesState();
  assert.equal(getPavilionsPulsesRev(), rev, 'second resetPavilionsPulsesState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Solstice Interactive Harness for Tests 2 & 3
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

const SOLSTICE_WORDS: SolsticeWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  chronicleTab: tx('ui.books:ch_tab') || 'CHIME',
  requiemTab: tx('ui.books:rq_tab') || 'OATHS',
  solsticeTab: tx('ui.books:sl_tab') || 'ARBOR',
  leftTitle: tx('ui.books:sl_left_title') || 'Sun Pavilions',
  rightTitle: tx('ui.books:sl_right_title') || 'Pulse Waves',
  pavilionFilters: {
    all: tx('ui.books:sl_pf_all') || 'ALL',
    warmed: tx('ui.books:sl_pf_warmed') || 'WARMED',
    sheltered: tx('ui.books:sl_pf_sheltered') || 'SHELTERED',
  },
  pulseFilters: {
    all: tx('ui.books:sl_ef_all') || 'ALL',
    solar: tx('ui.books:sl_ef_solar') || 'SOLAR',
    frost: tx('ui.books:sl_ef_frost') || 'FROST',
    storm: tx('ui.books:sl_ef_storm') || 'STORM',
    void: tx('ui.books:sl_ef_void') || 'VOID',
  },
  emptyPavilion: tx('ui.books:sl_pv_empty') || 'No pavilions in this filter',
  emptyPulse: tx('ui.books:sl_pw_empty') || 'No pulse waves in this element',
};

function createInteractiveSolsticeJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  warmedIds?: readonly string[];
  masteredIds?: readonly string[];
  pavilionFilter?: PavilionFilterKey;
  selectedPavilionId?: SanctuaryPavilionKey | null;
  pulseFilter?: PulseFilterKey;
  selectedPulseId?: ResonancePulseKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    pavilionFilter: (opts.pavilionFilter ?? 'all') as PavilionFilterKey,
    selectedPavilionId:
      opts.selectedPavilionId !== undefined
        ? opts.selectedPavilionId
        : (null as SanctuaryPavilionKey | null),
    pulseFilter: (opts.pulseFilter ?? 'all') as PulseFilterKey,
    selectedPulseId:
      opts.selectedPulseId !== undefined
        ? opts.selectedPulseId
        : (null as ResonancePulseKey | null),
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

    const pm = sanctuaryPavilionsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      warmedIds: opts.warmedIds,
      filter: state.pavilionFilter,
      selectedPavilionId: state.selectedPavilionId,
      onFilter: (f) => {
        state.pavilionFilter = f;
      },
      onSelectPavilion: (id) => {
        state.selectedPavilionId =
          opts.toggleSelection && state.selectedPavilionId === id ? null : id;
      },
    });

    const wm = resonancePulsesModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.pulseFilter,
      selectedPulseId: state.selectedPulseId,
      onElementFilter: (el) => {
        state.pulseFilter = el;
      },
      onSelectPulse: (id) => {
        state.selectedPulseId =
          opts.toggleSelection && state.selectedPulseId === id ? null : id;
      },
    });

    const solstice: SolsticeSpreadView = {
      pavilionFilter: pm.filter,
      pavilions: pm.entries.map((pv) => ({
        id: pv.id,
        name: pv.name,
        courtLabel: pv.courtLabel,
        auraRadiusM: pv.auraRadiusM,
        auraText: pv.auraText,
        auraSummary: pv.auraSummary,
        warmed: pv.warmed,
        statusLabel: pv.statusLabel,
        selected: pv.selected,
        actionLabel: pv.actionLabel,
        accent: pv.accent,
      })),
      pavilionShortTally: pm.shortTally,
      pavilionTally: pm.tallyText,
      selectedPavilionId: pm.selectedPavilionId,
      pulseFilter: wm.elementFilter,
      pulses: wm.entries.map((pw) => ({
        id: pw.id,
        element: pw.element,
        name: pw.name,
        radiusM: pw.radiusM,
        radiusText: pw.radiusText,
        pulseTag: pw.pulseTag,
        waveSummary: pw.waveSummary,
        effectSummary: pw.effectSummary,
        mastered: pw.mastered,
        selected: pw.selected,
        accent: pw.accent,
      })),
      pulseTally: wm.tallyText,
      selectedPulseId: wm.selectedPulseId,
      words: SOLSTICE_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onChronicleMode: () => {
        state.standingMode = 'chronicle';
      },
      onRequiemMode: () => {
        state.standingMode = 'requiem';
      },
      onPavilionFilter: (f) => pm.onFilter(f),
      onSelectPavilion: (id) => pm.onSelectPavilion(id),
      onPulseFilter: (el) => wm.onElementFilter(el),
      onSelectPulse: (id) => wm.onSelectPulse(id),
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
      solstice,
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
// 2. Solstice 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('solstice 2-page spread renders fresh, endgame (4/4 warmed, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof solsticePages, 'function');
  assert.equal(typeof solsticeLeftPage, 'function');
  assert.equal(typeof solsticeRightPage, 'function');
  assert.equal(typeof solsticeFocusId, 'function');
  assert.equal(typeof solsticeRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(SOLSTICE_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(SOLSTICE_WORDS.chronicleTab, SMALL) <= 26, 'chronicleTab (CHIME) fits 30px pill');
  assert.ok(measure(SOLSTICE_WORDS.requiemTab, SMALL) <= 26, 'requiemTab (OATHS) fits 30px pill');
  assert.ok(measure(SOLSTICE_WORDS.solsticeTab, SMALL) <= 28, 'solsticeTab (ARBOR) fits 32px pill');
  assert.ok(measure(SOLSTICE_WORDS.pavilionFilters.all, SMALL) <= 13, 'ALL fits 17px chip');
  assert.ok(measure(SOLSTICE_WORDS.pavilionFilters.warmed, SMALL) <= 28, 'WARMED fits 32px chip');
  assert.ok(measure(SOLSTICE_WORDS.pavilionFilters.sheltered, SMALL) <= 40, 'SHELTERED fits 44px chip');
  assert.ok(measure(SOLSTICE_WORDS.pulseFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(SOLSTICE_WORDS.pulseFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(SOLSTICE_WORDS.pulseFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(SOLSTICE_WORDS.pulseFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(SOLSTICE_WORDS.pulseFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Sheltered: 0/4 warmed + 0/4 mastered + filter 'all'
    const freshHarness = createInteractiveSolsticeJournal({
      standingMode: 'solstice',
      flags: new Set(),
      dim: 0,
      pavilionFilter: 'all',
      selectedPavilionId: null,
      pulseFilter: 'all',
      selectedPulseId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.solstice!.pavilionShortTally, '0/4');
    assert.equal(freshView.solstice!.pavilions.length, 4);
    assert.equal(freshView.solstice!.pulses.length, 4);
    assert.equal(solsticeFocusId(freshView.solstice!), 'sl.pv.dawn_colonnade_gazebo');
    assert.equal(solsticeRightFocusId(freshView.solstice!), 'sl.pw.solar_flare_ripple');
    auditBookSpread(freshView, ui, w, h, `solstice-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 warmed + 4/4 mastered + focused pavilion & focused pulse
    const endgameHarness = createInteractiveSolsticeJournal({
      standingMode: 'solstice',
      flags: new Set([
        'pavilion:all',
        'pulse:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      pavilionFilter: 'all',
      selectedPavilionId: 'nightlord_veil_rotunda',
      pulseFilter: 'all',
      selectedPulseId: 'nightlord_abyssal_toll',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.solstice!.pavilionShortTally, '4/4');
    assert.equal(
      endgameView.solstice!.pavilionTally,
      tx('ui.books:sl_pv_tally', { n: 4 }) || '4/4 warmed',
    );
    assert.equal(
      endgameView.solstice!.pulseTally,
      tx('ui.books:sl_pw_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.solstice!.pavilions.filter((pv) => pv.warmed).length, 4);
    assert.equal(endgameView.solstice!.pulses.filter((pw) => pw.mastered).length, 4);
    assert.equal(solsticeFocusId(endgameView.solstice!), 'sl.pv.nightlord_veil_rotunda');
    assert.equal(solsticeRightFocusId(endgameView.solstice!), 'sl.pw.nightlord_abyssal_toll');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `solstice-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Pulse Waves") and sl.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'sl.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts sl.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before sl.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(SOLSTICE_WORDS.rightTitle, rightHeadingNode.w),
      SOLSTICE_WORDS.rightTitle,
      `${w}x${h}: right heading "${SOLSTICE_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(SOLSTICE_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'sl.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: sl.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and sl.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'sl.tab.atlas',
      'sl.tab.chronicle',
      'sl.tab.requiem',
      'sl.tab.solstice',
      'sl.pf.all',
      'sl.pf.warmed',
      'sl.pf.sheltered',
      'sl.left.tally',
      'sl.right.tally',
      'sl.ef.all',
      'sl.ef.solar',
      'sl.ef.frost',
      'sl.ef.storm',
      'sl.ef.void',
      'sl.pv.dawn_colonnade_gazebo',
      'sl.pv.glacial_crystal_arbor',
      'sl.pv.tempest_wind_pavilion',
      'sl.pv.nightlord_veil_rotunda',
      'sl.pw.solar_flare_ripple',
      'sl.pw.glacial_frost_nova',
      'sl.pw.tempest_sonic_boom',
      'sl.pw.nightlord_abyssal_toll',
    ];
    for (const slId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === slId),
        `${w}x${h}: endgame Solstice mounts ${slId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'sl.tab.solstice' && t.text === 'ARBOR'),
      `${w}x${h}: sl.tab.solstice renders "ARBOR" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Sun-Pavilions + 4 Resonance Pulses) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...SANCTUARY_PAVILION_KEYS.map((id) => `sl.pv.${id}`),
      ...RESONANCE_PULSE_KEYS.map((id) => `sl.pw.${id}`),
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

    // 2c. Filtered single-item state: 1 warmed pavilion + solar pulse filter
    const singleItemHarness = createInteractiveSolsticeJournal({
      standingMode: 'solstice',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      pavilionFilter: 'warmed',
      selectedPavilionId: 'dawn_colonnade_gazebo',
      pulseFilter: 'solar',
      selectedPulseId: 'solar_flare_ripple',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.solstice!.pavilions.map((p) => p.id),
      ['dawn_colonnade_gazebo'],
    );
    assert.deepEqual(
      singleItemView.solstice!.pulses.map((p) => p.id),
      ['solar_flare_ripple'],
    );
    auditBookSpread(singleItemView, ui, w, h, `solstice-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: warmed when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractiveSolsticeJournal({
      standingMode: 'solstice',
      flags: new Set(),
      dim: 0,
      pavilionFilter: 'warmed',
      selectedPavilionId: 'dawn_colonnade_gazebo',
      pulseFilter: 'frost',
      selectedPulseId: 'glacial_frost_nova',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.solstice!.pavilionShortTally, '0/4');
    assert.equal(starterEmptyView.solstice!.pavilions.length, 0);
    assert.deepEqual(
      starterEmptyView.solstice!.pulses.map((pw) => pw.id),
      ['glacial_frost_nova'],
    );
    assert.equal(solsticeFocusId(starterEmptyView.solstice!), 'sl.pf.warmed');
    assert.equal(solsticeRightFocusId(starterEmptyView.solstice!), 'sl.pw.glacial_frost_nova');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `solstice-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'sl.pv.empty'),
      `${w}x${h}: warmed filter at 0/4 mounts sl.pv.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'sl.pw.glacial_frost_nova'),
      `${w}x${h}: frost filter mounts sl.pw.glacial_frost_nova`,
    );

    // 2e. Endgame Empty Filter: sheltered when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveSolsticeJournal({
      standingMode: 'solstice',
      flags: new Set(['pavilion:all', 'pulse:all']),
      dim: 3,
      pavilionFilter: 'sheltered',
      selectedPavilionId: null,
      pulseFilter: 'void',
      selectedPulseId: 'nightlord_abyssal_toll',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.solstice!.pavilions.length, 0);
    assert.deepEqual(
      endgameEmptyView.solstice!.pulses.map((pw) => pw.id),
      ['nightlord_abyssal_toll'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `solstice-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'sl.pv.empty'),
      `${w}x${h}: sheltered filter at 4/4 mounts sl.pv.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'sl.pw.nightlord_abyssal_toll'),
      `${w}x${h}: void filter mounts sl.pw.nightlord_abyssal_toll`,
    );

    // 2f. Explicit empty right-page pulse state mounts sl.pw.empty and falls back focus to sl.ef.storm
    const emptyPulseBase = freshHarness.buildView();
    const emptyPulseSpread: SolsticeSpreadView = {
      ...emptyPulseBase.solstice!,
      pulseFilter: 'storm',
      pulses: [],
      selectedPulseId: null,
    };
    assert.equal(solsticeRightFocusId(emptyPulseSpread), 'sl.ef.storm');
    const emptyPulseAudit = auditBookSpread(
      { ...emptyPulseBase, solstice: emptyPulseSpread },
      ui,
      w,
      h,
      `solstice-empty-pulse/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyPulseAudit.nodes.some((n) => n.id === 'sl.pw.empty'),
      `${w}x${h}: empty pulse list mounts sl.pw.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Solstice 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Solstice (ARBOR) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveSolsticeJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      pavilionFilter: 'all',
      selectedPavilionId: null,
      pulseFilter: 'all',
      selectedPulseId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.solstice (ARBOR) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-solstice/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.solstice',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.solstice' && t.text === 'ARBOR'),
      `${w}x${h}: jr.atlas.solstice renders "ARBOR" with zero truncation`,
    );

    // Activate jr.atlas.solstice -> switches to standingMode: 'solstice'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.solstice')!.node);
    assert.equal(
      harness.state.standingMode,
      'solstice',
      `${w}x${h}: activating jr.atlas.solstice enters solstice mode`,
    );

    // 3b. Click every pavilion filter chip (sl.pf.warmed / sheltered / all)
    for (const pfKey of ['warmed', 'sheltered', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sl-pre-pf-${pfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `sl.pf.${pfKey}`);
      assert.ok(chip, `${w}x${h}: pavilion filter chip sl.pf.${pfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.pavilionFilter, pfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.solstice!.pavilionFilter, pfKey);
      if (pfKey === 'warmed') assert.equal(nextView.solstice!.pavilions.length, 2);
      if (pfKey === 'sheltered') assert.equal(nextView.solstice!.pavilions.length, 2);
      if (pfKey === 'all') assert.equal(nextView.solstice!.pavilions.length, 4);
      auditBookSpread(nextView, ui, w, h, `sl-pf-${pfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental pulse filter chip (sl.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sl-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `sl.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: pulse filter chip sl.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.pulseFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.solstice!.pulseFilter, efKey);
      assert.equal(nextView.solstice!.pulses.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `sl-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary pavilion card (select & toggle off)
    for (const pvId of SANCTUARY_PAVILION_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sl-pre-pv-${pvId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `sl.pv.${pvId}`);
      assert.ok(card, `${w}x${h}: pavilion card sl.pv.${pvId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedPavilionId, pvId);
      auditBookSpread(harness.buildView(), ui, w, h, `sl-pv-${pvId}/${w}x${h}`, violations);
    }
    const curPvCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `sl-pv-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `sl.pv.${harness.state.selectedPavilionId}`)!;
    activateNode(curPvCard.node);
    assert.equal(
      harness.state.selectedPavilionId,
      null,
      `${w}x${h}: re-clicking sanctuary pavilion toggles focus off`,
    );

    // 3e. Click every resonance pulse card (select & toggle off)
    for (const pwId of RESONANCE_PULSE_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `sl-pre-pw-${pwId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `sl.pw.${pwId}`);
      assert.ok(card, `${w}x${h}: pulse card sl.pw.${pwId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedPulseId, pwId);
      auditBookSpread(harness.buildView(), ui, w, h, `sl-pw-${pwId}/${w}x${h}`, violations);
    }
    const curPwCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `sl-pw-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `sl.pw.${harness.state.selectedPulseId}`)!;
    activateNode(curPwCard.node);
    assert.equal(
      harness.state.selectedPulseId,
      null,
      `${w}x${h}: re-clicking resonance pulse toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select pavilions 0..3 and focus sl.pv.*
    harness.state.selectedPavilionId = null;
    for (let i = 0; i < SANCTUARY_PAVILION_KEYS.length; i++) {
      const expectedPv = SANCTUARY_PAVILION_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedPavilionId, expectedPv);
      assert.equal(ui.focused(), `sl.pv.${expectedPv}`);
    }

    // Left-page focus (sl.pv.* / sl.pf.*): ArrowRight / ArrowLeft cycle pavilion filter chips
    ui.focusOn('sl.pf.all');
    harness.state.pavilionFilter = 'all';
    const kPfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-pfr1/${w}x${h}`, violations);
    kPfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.pavilionFilter, 'warmed');
    assert.equal(ui.focused(), 'sl.pf.warmed');

    const kPfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-pfr2/${w}x${h}`, violations);
    kPfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.pavilionFilter, 'sheltered');
    assert.equal(ui.focused(), 'sl.pf.sheltered');

    const kPfLeft = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-pfl1/${w}x${h}`, violations);
    kPfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.pavilionFilter, 'warmed');
    assert.equal(ui.focused(), 'sl.pf.warmed');

    // Enter on focused sl.pf.all restores 'all'
    ui.focusOn('sl.pf.all');
    const kEnterPf = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-enter-pf/${w}x${h}`, violations);
    kEnterPf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.pavilionFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through pavilions & Enter selects focused pavilion
    harness.state.selectedPavilionId = 'dawn_colonnade_gazebo';
    ui.focusOn('sl.pv.dawn_colonnade_gazebo');
    const kPvDn = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-pvdn/${w}x${h}`, violations);
    kPvDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedPavilionId, 'glacial_crystal_arbor');
    assert.equal(ui.focused(), 'sl.pv.glacial_crystal_arbor');

    const kPvUp = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-pvup/${w}x${h}`, violations);
    kPvUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedPavilionId, 'dawn_colonnade_gazebo');
    assert.equal(ui.focused(), 'sl.pv.dawn_colonnade_gazebo');

    // Enter on focused sl.pv.tempest_wind_pavilion selects it
    ui.focusOn('sl.pv.tempest_wind_pavilion');
    const kEnterPv = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-enter-pv/${w}x${h}`, violations);
    kEnterPv.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedPavilionId, 'tempest_wind_pavilion');

    // Right-page focus (sl.ef.* / sl.pw.*): ArrowRight / ArrowLeft cycle elemental pulse filters
    ui.focusOn('sl.ef.all');
    harness.state.pulseFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.pulseFilter, 'solar');
    assert.equal(ui.focused(), 'sl.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.pulseFilter, 'frost');
    assert.equal(ui.focused(), 'sl.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.pulseFilter, 'solar');

    // Enter on focused sl.ef.all restores 'all'
    ui.focusOn('sl.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.pulseFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through pulses & Enter selects/toggles focused pulse
    harness.state.selectedPulseId = 'solar_flare_ripple';
    ui.focusOn('sl.pw.solar_flare_ripple');
    const kPwDn = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-pwdn/${w}x${h}`, violations);
    kPwDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedPulseId, 'glacial_frost_nova');
    assert.equal(ui.focused(), 'sl.pw.glacial_frost_nova');

    const kPwUp = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-pwup/${w}x${h}`, violations);
    kPwUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedPulseId, 'solar_flare_ripple');

    ui.focusOn('sl.pw.nightlord_abyssal_toll');
    const kEnterPw = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-enter-pw/${w}x${h}`, violations);
    kEnterPw.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedPulseId, 'nightlord_abyssal_toll');

    // Enter again on already-selected pulse toggles selection off
    const kEnterPwOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `sl-k-enter-pw-off/${w}x${h}`,
      violations,
    );
    kEnterPwOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedPulseId, null);

    // Tab traversal across focusable nodes on the Solstice spread (does not swallow Tab/Shift+Tab unexpectedly)
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-tab-nav/${w}x${h}`, violations);
    const focusableSlIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('sl.'))
      .map((n) => n.id);
    assert.ok(
      focusableSlIds.length >= 16,
      `${w}x${h}: Solstice exposes all focusable tabs, filter chips, and cards for Tab cycling (got ${focusableSlIds.length})`,
    );
    ui.focusOn(focusableSlIds[0]);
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

    // 3g. Tab jumps via keyboard Enter AND pointer click: chronicle, requiem, atlas -> round-trip to solstice
    ui.focusOn('sl.tab.chronicle');
    const kTabChronicle = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-tab-ch/${w}x${h}`, violations);
    kTabChronicle.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'chronicle');

    harness.state.standingMode = 'solstice';
    ui.focusOn('sl.tab.requiem');
    const kTabRequiem = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-tab-rq/${w}x${h}`, violations);
    kTabRequiem.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'requiem');

    harness.state.standingMode = 'solstice';
    ui.focusOn('sl.tab.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `sl-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'solstice';
    const slRound = auditBookSpread(harness.buildView(), ui, w, h, `sl-round/${w}x${h}`, violations);
    activateNode(slRound.nodes.find((n) => n.id === 'sl.tab.chronicle')!.node);
    assert.equal(harness.state.standingMode, 'chronicle');
    activateNode(slRound.nodes.find((n) => n.id === 'sl.tab.requiem')!.node);
    assert.equal(harness.state.standingMode, 'requiem');
    activateNode(slRound.nodes.find((n) => n.id === 'sl.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.solstice')!.node);
    assert.equal(
      harness.state.standingMode,
      'solstice',
      `${w}x${h}: jr.atlas.solstice round-trips back to solstice`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Solstice navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:sl_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:sl_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogSlKeys = textIds().filter((id) => id.startsWith('ui.books:sl_'));
  assert.equal(
    catalogSlKeys.length,
    50,
    `catalog must include all 50 ui.books:sl_* keys (found ${catalogSlKeys.length})`,
  );

  const warmedStatusKey = ['ui.books:sl_pv_warm', 'ui.books:sl_pv_warmed'].find((k) => hasText(k));
  const shelteredStatusKey = [
    'ui.books:sl_pv_shelt',
    'ui.books:sl_pv_sheltered',
    'ui.books:sl_pv_shlt',
  ].find((k) => hasText(k));
  assert.ok(warmedStatusKey, 'catalog includes warmed pavilion status key (sl_pv_warm / sl_pv_warmed)');
  assert.ok(
    shelteredStatusKey,
    'catalog includes sheltered pavilion status key (sl_pv_shelt / sl_pv_sheltered)',
  );

  const expectedSlKeys = [
    'ui.books:sl_tab',
    'ui.books:sl_left_title',
    'ui.books:sl_right_title',
    'ui.books:sl_pf_all',
    'ui.books:sl_pf_warmed',
    'ui.books:sl_pf_sheltered',
    'ui.books:sl_pv_short',
    'ui.books:sl_pv_tally',
    warmedStatusKey,
    shelteredStatusKey,
    'ui.books:sl_pv_sel',
    'ui.books:sl_pv_pick',
    'ui.books:sl_pv_rad',
    'ui.books:sl_pv_empty',
    'ui.books:sl_pv_n.dawn_colonnade_gazebo',
    'ui.books:sl_pv_n.glacial_crystal_arbor',
    'ui.books:sl_pv_n.tempest_wind_pavilion',
    'ui.books:sl_pv_n.nightlord_veil_rotunda',
    'ui.books:sl_pv_c.dawn_colonnade_gazebo',
    'ui.books:sl_pv_c.glacial_crystal_arbor',
    'ui.books:sl_pv_c.tempest_wind_pavilion',
    'ui.books:sl_pv_c.nightlord_veil_rotunda',
    'ui.books:sl_pv_a.dawn_colonnade_gazebo',
    'ui.books:sl_pv_a.glacial_crystal_arbor',
    'ui.books:sl_pv_a.tempest_wind_pavilion',
    'ui.books:sl_pv_a.nightlord_veil_rotunda',
    'ui.books:sl_ef_all',
    'ui.books:sl_ef_solar',
    'ui.books:sl_ef_frost',
    'ui.books:sl_ef_storm',
    'ui.books:sl_ef_void',
    'ui.books:sl_pw_tally',
    'ui.books:sl_pw_rad',
    'ui.books:sl_pw_empty',
    'ui.books:sl_pw_n.solar_flare_ripple',
    'ui.books:sl_pw_n.glacial_frost_nova',
    'ui.books:sl_pw_n.tempest_sonic_boom',
    'ui.books:sl_pw_n.nightlord_abyssal_toll',
    'ui.books:sl_pw_t.solar_flare_ripple',
    'ui.books:sl_pw_t.glacial_frost_nova',
    'ui.books:sl_pw_t.tempest_sonic_boom',
    'ui.books:sl_pw_t.nightlord_abyssal_toll',
    'ui.books:sl_pw_w.solar_flare_ripple',
    'ui.books:sl_pw_w.glacial_frost_nova',
    'ui.books:sl_pw_w.tempest_sonic_boom',
    'ui.books:sl_pw_w.nightlord_abyssal_toll',
    'ui.books:sl_pw_e.solar_flare_ripple',
    'ui.books:sl_pw_e.glacial_frost_nova',
    'ui.books:sl_pw_e.tempest_sonic_boom',
    'ui.books:sl_pw_e.nightlord_abyssal_toll',
  ] as const;

  assert.equal(expectedSlKeys.length, 50, 'expectedSlKeys enumerates all 50 ui.books:sl_* keys');

  const allAuditKeys = Array.from(new Set([...expectedSlKeys, ...catalogSlKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedSlKeys matches catalog ui.books:sl_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '7.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertSolsticePixelFontSafe(resolved, key, TEXT);
    assertSolsticePixelFontSafe(resolved, key, SMALL);
  }
});
