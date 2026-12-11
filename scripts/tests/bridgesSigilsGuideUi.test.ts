// Milestone C31 QA Tests:
// 1. sanctuaryBridgesModel & sigilFieldsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Great Bridges of Sanctuary:
//    dawn_arch_viaduct, frost_suspension_span, sky_aether_causeway, abyssal_chain_drawbridge;
//    exact bridge spans 18m, 22m, 26m, 16m; all 4 Ground-Ward Sigil Fields:
//    solar_sanctuary_sigil, glacial_permafrost_field, tempest_conduit_grid, nightlord_eclipse_mire;
//    exact radii 7m, 6.5m, 8m, 7.5m; exact durations 12s, 10s, 11s, 10s;
//    exact elements solar, frost, storm, void).
// 2. Dominion 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 open, 4/4 mastered, focused bridge + focused field), starter empty
//    filter (open when 0/4 + solar filter), endgame empty filter (sealed when 4/4 + void filter),
//    measure-based fit checks, horizontal gap >= 2px between right heading ("Ward Fields") and
//    dm.right.tally, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    dm.* nodes (dm.tab.*, dm.bf.*, dm.br.*, dm.sf.*, dm.fl.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.dominion
//    (SPANS) with zero overlap/truncation, switches to 'dominion', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across bridge filters, bridges, elemental field
//    filters, ward fields (select/toggle), and tab jumps (atlas / vanguard / zenith) across
//    all 4 viewports.
// 4. Pixel-font safety & complete ui.books:dm_* catalog coverage:
//    every dm_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  BRIDGE_FILTER_KEYS,
  type BridgeFilterKey,
  type DominionSpreadView,
  type DominionWords,
  SANCTUARY_BRIDGE_KEYS,
  SIGIL_FIELD_KEYS,
  SIGIL_FILTER_KEYS,
  type SanctuaryBridgeKey,
  type SigilFieldKey,
  type SigilFilterKey,
  dominionFocusId,
  dominionLeftPage,
  dominionPages,
  dominionRightFocusId,
  dominionRightPage,
} from '../../src/ui/kit/screens/books/dominion';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  BRIDGE_FILTERS,
  type BridgeFilter,
  SANCTUARY_BRIDGE_IDS,
  SIGIL_ELEMENT_FILTERS,
  SIGIL_FIELD_IDS,
  type SanctuaryBridgeId,
  type SanctuaryBridgesModel,
  type SigilElementFilter,
  type SigilFieldId,
  type SigilFieldsModel,
  getBridgesSigilsRev,
  getBridgesSigilsState,
  normalizeBridgeFilter,
  normalizeSanctuaryBridgeId,
  normalizeSigilElementFilter,
  normalizeSigilFieldId,
  resetBridgesSigilsState,
  sanctuaryBridgesModel,
  selectSanctuaryBridge,
  selectSigilField,
  setBridgeFilter,
  setSigilElementFilter,
  sigilFieldsModel,
} from '../../src/ui/models/bridgesSigilsGuide';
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
 * Strict pixel-font safety check for Great Bridges & Ground-Ward Sigil Fields display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (dominion.ts folds macrons via NFD).
 */
function assertDominionPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedBridgeId',
  'elementFilter',
  'selectedFieldId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertDominionPixelFontSafe(value, path, TEXT);
      assertDominionPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.dominion',
  'jr.atlas.g.',
  'dm.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('dm.'))) {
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
// 1. sanctuaryBridgesModel & sigilFieldsModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('sanctuaryBridgesModel & sigilFieldsModel cover fresh state, exact spans/radii/durations/elements, alias normalization, open/sealed & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetBridgesSigilsState();

  assert.deepEqual([...SANCTUARY_BRIDGE_IDS], [
    'dawn_arch_viaduct',
    'frost_suspension_span',
    'sky_aether_causeway',
    'abyssal_chain_drawbridge',
  ]);
  assert.deepEqual([...SANCTUARY_BRIDGE_KEYS], [...SANCTUARY_BRIDGE_IDS]);
  assert.deepEqual([...BRIDGE_FILTERS], ['all', 'open', 'sealed']);
  assert.deepEqual([...BRIDGE_FILTER_KEYS], [...BRIDGE_FILTERS]);

  assert.deepEqual([...SIGIL_FIELD_IDS], [
    'solar_sanctuary_sigil',
    'glacial_permafrost_field',
    'tempest_conduit_grid',
    'nightlord_eclipse_mire',
  ]);
  assert.deepEqual([...SIGIL_FIELD_KEYS], [...SIGIL_FIELD_IDS]);
  assert.deepEqual([...SIGIL_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...SIGIL_FILTER_KEYS], [...SIGIL_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 open bridges & 0/4 mastered fields + exact stats
  const freshBridges: SanctuaryBridgesModel = sanctuaryBridgesModel({});
  assert.equal(freshBridges.filter, 'all');
  assert.equal(freshBridges.all.length, 4);
  assert.equal(freshBridges.entries.length, 4);
  assert.equal(freshBridges.openCount, 0);
  assert.equal(freshBridges.totalCount, 4);
  assert.equal(freshBridges.shortTally, tx('ui.books:dm_br_short', { n: 0 }) || '0/4');
  assert.equal(freshBridges.tallyText, tx('ui.books:dm_br_tally', { n: 0 }) || '0/4 open');
  assert.equal(freshBridges.selectedBridgeId, null);

  const expectedBridges: readonly [SanctuaryBridgeId, number, string][] = [
    ['dawn_arch_viaduct', 18, '18m'],
    ['frost_suspension_span', 22, '22m'],
    ['sky_aether_causeway', 26, '26m'],
    ['abyssal_chain_drawbridge', 16, '16m'],
  ];
  for (let i = 0; i < expectedBridges.length; i++) {
    const [id, spanM, spanText] = expectedBridges[i];
    const br = freshBridges.all[i];
    assert.equal(br.id, id);
    assert.equal(br.spanM, spanM);
    assert.equal(br.spanText, spanText);
    assert.equal(br.open, false);
    assert.equal(br.selected, false);
    assert.equal(br.statusLabel, tx('ui.books:dm_br_sealed') || 'Sealed');
    assert.equal(br.actionLabel, tx('ui.books:dm_br_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshBridges, 'sanctuaryBridgesModel(fresh)');

  const freshFields: SigilFieldsModel = sigilFieldsModel({});
  assert.equal(freshFields.elementFilter, 'all');
  assert.equal(freshFields.all.length, 4);
  assert.equal(freshFields.entries.length, 4);
  assert.equal(freshFields.masteredCount, 0);
  assert.equal(freshFields.totalCount, 4);
  assert.equal(freshFields.tallyText, tx('ui.books:dm_fl_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshFields.selectedFieldId, null);

  const expectedFields: readonly [
    SigilFieldId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
    number,
    string,
  ][] = [
    ['solar_sanctuary_sigil', 'solar', 7, '7m', 12, '12s'],
    ['glacial_permafrost_field', 'frost', 6.5, '6.5m', 10, '10s'],
    ['tempest_conduit_grid', 'storm', 8, '8m', 11, '11s'],
    ['nightlord_eclipse_mire', 'void', 7.5, '7.5m', 10, '10s'],
  ];
  for (let i = 0; i < expectedFields.length; i++) {
    const [id, element, radiusM, radiusText, durationSec, durationText] = expectedFields[i];
    const entry = freshFields.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.radiusM, radiusM);
    assert.equal(entry.radiusText, radiusText);
    assert.equal(entry.durationSec, durationSec);
    assert.equal(entry.durationText, durationText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshFields, 'sigilFieldsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const bridgeAliases: readonly [string | null | undefined, SanctuaryBridgeId | null][] = [
    ['dawn_arch_viaduct', 'dawn_arch_viaduct'],
    ['dawn_arch', 'dawn_arch_viaduct'],
    ['dawn_viaduct', 'dawn_arch_viaduct'],
    ['arch_viaduct', 'dawn_arch_viaduct'],
    ['solar_viaduct', 'dawn_arch_viaduct'],
    ['dawn_bridge', 'dawn_arch_viaduct'],
    ['viaduct', 'dawn_arch_viaduct'],
    ['luminarch', 'dawn_arch_viaduct'],
    ['  DAWN-VIADUCT  ', 'dawn_arch_viaduct'],
    ['frost_suspension_span', 'frost_suspension_span'],
    ['frost_suspension', 'frost_suspension_span'],
    ['frost_span', 'frost_suspension_span'],
    ['suspension_span', 'frost_suspension_span'],
    ['gorge_span', 'frost_suspension_span'],
    ['frost_bridge', 'frost_suspension_span'],
    ['suspension', 'frost_suspension_span'],
    ['glacies', 'frost_suspension_span'],
    ['  Frost Span ', 'frost_suspension_span'],
    ['sky_aether_causeway', 'sky_aether_causeway'],
    ['sky_aether', 'sky_aether_causeway'],
    ['sky_causeway', 'sky_aether_causeway'],
    ['aether_causeway', 'sky_aether_causeway'],
    ['storm_causeway', 'sky_aether_causeway'],
    ['sky_bridge', 'sky_aether_causeway'],
    ['causeway', 'sky_aether_causeway'],
    ['  SKY-CAUSEWAY  ', 'sky_aether_causeway'],
    ['abyssal_chain_drawbridge', 'abyssal_chain_drawbridge'],
    ['abyssal_chain', 'abyssal_chain_drawbridge'],
    ['abyssal_drawbridge', 'abyssal_chain_drawbridge'],
    ['chain_drawbridge', 'abyssal_chain_drawbridge'],
    ['chain_bridge', 'abyssal_chain_drawbridge'],
    ['void_drawbridge', 'abyssal_chain_drawbridge'],
    ['drawbridge', 'abyssal_chain_drawbridge'],
    ['kalanasa', 'abyssal_chain_drawbridge'],
    ['  Void Drawbridge ', 'abyssal_chain_drawbridge'],
    ['', null],
    ['   ', null],
    ['unknown_bridge', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of bridgeAliases) {
    assert.equal(normalizeSanctuaryBridgeId(raw), expected, `normalizeSanctuaryBridgeId(${JSON.stringify(raw)})`);
  }

  const bridgeFilterAliases: readonly [string | null | undefined, BridgeFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['open', 'open'],
    ['active', 'open'],
    ['built', 'open'],
    ['unsealed', 'open'],
    ['ready', 'open'],
    ['passable', 'open'],
    ['  UNSEALED  ', 'open'],
    ['sealed', 'sealed'],
    ['closed', 'sealed'],
    ['locked', 'sealed'],
    ['inactive', 'sealed'],
    ['unbuilt', 'sealed'],
    ['pending', 'sealed'],
    ['  CLOSED  ', 'sealed'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of bridgeFilterAliases) {
    assert.equal(
      normalizeBridgeFilter(raw),
      expected,
      `normalizeBridgeFilter(${JSON.stringify(raw)})`,
    );
  }

  const fieldAliases: readonly [string | null | undefined, SigilFieldId | null][] = [
    ['solar_sanctuary_sigil', 'solar_sanctuary_sigil'],
    ['solar_sanctuary', 'solar_sanctuary_sigil'],
    ['solar_sigil', 'solar_sanctuary_sigil'],
    ['sanctuary_sigil', 'solar_sanctuary_sigil'],
    ['solar_field', 'solar_sanctuary_sigil'],
    ['sanctuary', 'solar_sanctuary_sigil'],
    ['luminarch', 'solar_sanctuary_sigil'],
    ['  SOLAR-SIGIL  ', 'solar_sanctuary_sigil'],
    ['glacial_permafrost_field', 'glacial_permafrost_field'],
    ['glacial_permafrost', 'glacial_permafrost_field'],
    ['glacial_field', 'glacial_permafrost_field'],
    ['permafrost_field', 'glacial_permafrost_field'],
    ['frost_field', 'glacial_permafrost_field'],
    ['permafrost', 'glacial_permafrost_field'],
    ['glacies', 'glacial_permafrost_field'],
    ['  Frost Field ', 'glacial_permafrost_field'],
    ['tempest_conduit_grid', 'tempest_conduit_grid'],
    ['tempest_conduit', 'tempest_conduit_grid'],
    ['tempest_grid', 'tempest_conduit_grid'],
    ['conduit_grid', 'tempest_conduit_grid'],
    ['storm_grid', 'tempest_conduit_grid'],
    ['conduit', 'tempest_conduit_grid'],
    ['  STORM-GRID  ', 'tempest_conduit_grid'],
    ['nightlord_eclipse_mire', 'nightlord_eclipse_mire'],
    ['nightlord_eclipse', 'nightlord_eclipse_mire'],
    ['nightlord_mire', 'nightlord_eclipse_mire'],
    ['eclipse_mire', 'nightlord_eclipse_mire'],
    ['void_mire', 'nightlord_eclipse_mire'],
    ['mire', 'nightlord_eclipse_mire'],
    ['kalanasa', 'nightlord_eclipse_mire'],
    ['  Void Mire ', 'nightlord_eclipse_mire'],
    ['', null],
    ['   ', null],
    ['unknown_field', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of fieldAliases) {
    assert.equal(normalizeSigilFieldId(raw), expected, `normalizeSigilFieldId(${JSON.stringify(raw)})`);
  }

  const fieldFilterAliases: readonly [string | null | undefined, SigilElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['dawn', 'solar'],
    ['radiant', 'solar'],
    ['sanctuary', 'solar'],
    ['  SANCTUARY  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['permafrost', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['conduit', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['mire', 'void'],
    ['  MIRE  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of fieldFilterAliases) {
    assert.equal(
      normalizeSigilElementFilter(raw),
      expected,
      `normalizeSigilElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Open/sealed filtering (all, open, sealed) + empty filter states & progression sources
  const emptyOpen = sanctuaryBridgesModel({ flags: new Set(), filter: 'open' });
  assert.equal(emptyOpen.filter, 'open');
  assert.equal(emptyOpen.all.length, 4);
  assert.equal(emptyOpen.entries.length, 0, 'open filter returns 0 entries at 0/4 open');
  assert.equal(emptyOpen.openCount, 0);

  const allSealed = sanctuaryBridgesModel({ flags: new Set(), filter: 'sealed' });
  assert.equal(allSealed.entries.length, 4, 'sealed filter returns all 4 at 0/4 open');

  // Partial 2/4 via boss/domain flags
  const midOpen = sanctuaryBridgesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'open',
    selectedBridgeId: 'sky_aether_causeway',
  });
  assert.equal(midOpen.openCount, 2);
  assert.equal(midOpen.shortTally, '2/4');
  assert.deepEqual(
    midOpen.entries.map((br) => br.id),
    ['dawn_arch_viaduct', 'sky_aether_causeway'],
  );
  assert.equal(midOpen.entries[1].selected, true);
  assert.equal(midOpen.entries[1].actionLabel, tx('ui.books:dm_br_sel') || 'Focused');
  assert.equal(midOpen.entries[1].statusLabel, tx('ui.books:dm_br_open') || 'Open');

  const midSealed = sanctuaryBridgesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'sealed',
  });
  assert.deepEqual(
    midSealed.entries.map((br) => br.id),
    ['frost_suspension_span', 'abyssal_chain_drawbridge'],
  );

  // Explicit openIds alias resolution
  const aliasOpen = sanctuaryBridgesModel({
    openIds: ['viaduct', 'drawbridge'],
  });
  assert.equal(aliasOpen.openCount, 2);
  assert.deepEqual(
    aliasOpen.all.map((br) => br.open),
    [true, false, false, true],
  );

  // Full 4/4 via bridge:all -> sealed filter empty
  const fullBridges = sanctuaryBridgesModel({
    flags: new Set(['bridge:all']),
    selectedBridgeId: 'abyssal_chain_drawbridge',
  });
  assert.equal(fullBridges.openCount, 4);
  assert.equal(fullBridges.shortTally, '4/4');
  assert.equal(fullBridges.tallyText, tx('ui.books:dm_br_tally', { n: 4 }) || '4/4 open');
  assert.ok(fullBridges.all.every((br) => br.open));
  assert.equal(fullBridges.all[3].selected, true);
  assertAllDisplayStringsSafe(fullBridges, 'sanctuaryBridgesModel(full)');

  const fullSealedEmpty = sanctuaryBridgesModel({
    flags: new Set(['bridge:all']),
    filter: 'sealed',
  });
  assert.equal(fullSealedEmpty.entries.length, 0, 'sealed filter returns 0 entries at 4/4 open');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<SigilElementFilter, readonly SigilFieldId[]>> = {
    all: SIGIL_FIELD_IDS,
    solar: ['solar_sanctuary_sigil'],
    frost: ['glacial_permafrost_field'],
    storm: ['tempest_conduit_grid'],
    void: ['nightlord_eclipse_mire'],
  };
  for (const el of SIGIL_ELEMENT_FILTERS) {
    const fl = sigilFieldsModel({
      flags: new Set(['field:all']),
      elementFilter: el,
    });
    assert.equal(fl.elementFilter, el);
    assert.equal(fl.all.length, 4);
    assert.equal(fl.masteredCount, 4);
    assert.deepEqual(
      fl.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching sigil field(s)`,
    );
    assertAllDisplayStringsSafe(fl, `sigilFieldsModel(filter:${el})`);
  }

  // Partial field mastery via boss flags and masteredIds aliases
  const midFields = sigilFieldsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedFieldId: 'glacial_permafrost_field',
  });
  assert.equal(midFields.masteredCount, 2);
  assert.equal(midFields.tallyText, tx('ui.books:dm_fl_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midFields.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midFields.all[1].selected, true);

  const aliasFields = sigilFieldsModel({
    masteredIds: ['conduit', 'kalanasa'],
  });
  assert.equal(aliasFields.masteredCount, 2);
  assert.deepEqual(
    aliasFields.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const bfLog: BridgeFilter[] = [];
  const brLog: SanctuaryBridgeId[] = [];
  const sfLog: SigilElementFilter[] = [];
  const flLog: SigilFieldId[] = [];
  const revBeforeCustom = getBridgesSigilsRev();

  const customBr = sanctuaryBridgesModel({
    filter: 'open',
    selectedBridgeId: 'sky_aether_causeway',
    onFilter: (f) => bfLog.push(f),
    onSelectBridge: (id) => brLog.push(id),
  });
  customBr.onFilter('sealed');
  customBr.onSelectBridge('abyssal_chain_drawbridge');

  const customFl = sigilFieldsModel({
    elementFilter: 'storm',
    selectedFieldId: 'tempest_conduit_grid',
    onElementFilter: (el) => sfLog.push(el),
    onSelectField: (id) => flLog.push(id),
  });
  customFl.onElementFilter('void');
  customFl.onSelectField('nightlord_eclipse_mire');

  assert.deepEqual(bfLog, ['sealed']);
  assert.deepEqual(brLog, ['abyssal_chain_drawbridge']);
  assert.deepEqual(sfLog, ['void']);
  assert.deepEqual(flLog, ['nightlord_eclipse_mire']);
  assert.equal(getBridgesSigilsRev(), revBeforeCustom, 'custom callbacks do not mutate module store');

  // 1f. Store transitions: setBridgeFilter, selectSanctuaryBridge toggle on/off,
  //     setSigilElementFilter, selectSigilField toggle on/off, getBridgesSigilsRev bumps,
  //     resetBridgesSigilsState
  resetBridgesSigilsState();
  let rev = getBridgesSigilsRev();
  assert.deepEqual(getBridgesSigilsState(), {
    bridgeFilter: 'all',
    selectedBridgeId: null,
    fieldFilter: 'all',
    selectedFieldId: null,
  });

  setBridgeFilter('all');
  assert.equal(getBridgesSigilsRev(), rev, 'setting identical bridgeFilter is a no-op');
  setBridgeFilter('open');
  assert.equal(getBridgesSigilsRev(), ++rev, 'setBridgeFilter bumps rev');
  assert.equal(getBridgesSigilsState().bridgeFilter, 'open');

  selectSanctuaryBridge('dawn_arch_viaduct');
  assert.equal(getBridgesSigilsRev(), ++rev, 'selectSanctuaryBridge selects and bumps rev');
  assert.equal(getBridgesSigilsState().selectedBridgeId, 'dawn_arch_viaduct');

  // Toggle off when selecting the already-selected sanctuary bridge
  selectSanctuaryBridge('dawn_arch_viaduct');
  assert.equal(getBridgesSigilsRev(), ++rev, 'selectSanctuaryBridge toggles off when re-selected');
  assert.equal(getBridgesSigilsState().selectedBridgeId, null);

  selectSanctuaryBridge(null);
  assert.equal(getBridgesSigilsRev(), rev, 'selectSanctuaryBridge(null) when already null is idempotent');

  selectSanctuaryBridge('sky_aether_causeway');
  assert.equal(getBridgesSigilsRev(), ++rev);
  selectSanctuaryBridge(null);
  assert.equal(getBridgesSigilsRev(), ++rev, 'selectSanctuaryBridge(null) clears active selection');
  assert.equal(getBridgesSigilsState().selectedBridgeId, null);

  setSigilElementFilter('all');
  assert.equal(getBridgesSigilsRev(), rev, 'setting identical fieldFilter is a no-op');
  setSigilElementFilter('frost');
  assert.equal(getBridgesSigilsRev(), ++rev, 'setSigilElementFilter bumps rev');
  assert.equal(getBridgesSigilsState().fieldFilter, 'frost');

  selectSigilField('nightlord_eclipse_mire');
  assert.equal(getBridgesSigilsRev(), ++rev, 'selectSigilField selects and bumps rev');
  assert.equal(getBridgesSigilsState().selectedFieldId, 'nightlord_eclipse_mire');

  // Toggle off when selecting the already-selected sigil field
  selectSigilField('nightlord_eclipse_mire');
  assert.equal(getBridgesSigilsRev(), ++rev, 'selectSigilField toggles off when re-selected');
  assert.equal(getBridgesSigilsState().selectedFieldId, null);

  selectSigilField(null);
  assert.equal(getBridgesSigilsRev(), rev, 'selectSigilField(null) when already null is idempotent');

  selectSigilField('solar_sanctuary_sigil');
  assert.equal(getBridgesSigilsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeBr = sanctuaryBridgesModel();
  assert.equal(storeBr.filter, 'open');
  storeBr.onFilter('sealed');
  assert.equal(getBridgesSigilsRev(), ++rev);
  storeBr.onSelectBridge('abyssal_chain_drawbridge');
  assert.equal(getBridgesSigilsRev(), ++rev);
  assert.equal(getBridgesSigilsState().selectedBridgeId, 'abyssal_chain_drawbridge');

  const storeFl = sigilFieldsModel();
  assert.equal(storeFl.elementFilter, 'frost');
  assert.equal(storeFl.selectedFieldId, 'solar_sanctuary_sigil');
  storeFl.onElementFilter('void');
  assert.equal(getBridgesSigilsRev(), ++rev);
  storeFl.onSelectField('tempest_conduit_grid');
  assert.equal(getBridgesSigilsRev(), ++rev);
  assert.equal(getBridgesSigilsState().selectedFieldId, 'tempest_conduit_grid');

  resetBridgesSigilsState();
  assert.equal(getBridgesSigilsRev(), ++rev, 'resetBridgesSigilsState bumps rev when dirty');
  assert.deepEqual(getBridgesSigilsState(), {
    bridgeFilter: 'all',
    selectedBridgeId: null,
    fieldFilter: 'all',
    selectedFieldId: null,
  });
  resetBridgesSigilsState();
  assert.equal(getBridgesSigilsRev(), rev, 'second resetBridgesSigilsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Dominion Interactive Harness for Tests 2 & 3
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

const DOMINION_WORDS: DominionWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  vanguardTab: tx('ui.books:vg_tab') || 'DOCKS',
  zenithTab: tx('ui.books:zn_tab') || 'ZENITH',
  dominionTab: tx('ui.books:dm_tab') || 'SPANS',
  leftTitle: tx('ui.books:dm_left_title') || 'Great Bridges',
  rightTitle: tx('ui.books:dm_right_title') || 'Ward Fields',
  bridgeFilters: {
    all: tx('ui.books:dm_bf_all') || 'ALL',
    open: tx('ui.books:dm_bf_open') || 'OPEN',
    sealed: tx('ui.books:dm_bf_sealed') || 'SEALED',
  },
  fieldFilters: {
    all: tx('ui.books:dm_sf_all') || 'ALL',
    solar: tx('ui.books:dm_sf_solar') || 'SOLAR',
    frost: tx('ui.books:dm_sf_frost') || 'FROST',
    storm: tx('ui.books:dm_sf_storm') || 'STORM',
    void: tx('ui.books:dm_sf_void') || 'VOID',
  },
  emptyBridge: tx('ui.books:dm_br_empty') || 'No bridges in this filter',
  emptyField: tx('ui.books:dm_fl_empty') || 'No fields in this element',
};

function createInteractiveDominionJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  openIds?: readonly string[];
  masteredIds?: readonly string[];
  bridgeFilter?: BridgeFilterKey;
  selectedBridgeId?: SanctuaryBridgeKey | null;
  fieldFilter?: SigilFilterKey;
  selectedFieldId?: SigilFieldKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    bridgeFilter: (opts.bridgeFilter ?? 'all') as BridgeFilterKey,
    selectedBridgeId:
      opts.selectedBridgeId !== undefined
        ? opts.selectedBridgeId
        : (null as SanctuaryBridgeKey | null),
    fieldFilter: (opts.fieldFilter ?? 'all') as SigilFilterKey,
    selectedFieldId:
      opts.selectedFieldId !== undefined
        ? opts.selectedFieldId
        : (null as SigilFieldKey | null),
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

    const bm = sanctuaryBridgesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      openIds: opts.openIds,
      filter: state.bridgeFilter,
      selectedBridgeId: state.selectedBridgeId,
      onFilter: (f) => {
        state.bridgeFilter = f;
      },
      onSelectBridge: (id) => {
        state.selectedBridgeId =
          opts.toggleSelection && state.selectedBridgeId === id ? null : id;
      },
    });

    const fm = sigilFieldsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.fieldFilter,
      selectedFieldId: state.selectedFieldId,
      onElementFilter: (el) => {
        state.fieldFilter = el;
      },
      onSelectField: (id) => {
        state.selectedFieldId =
          opts.toggleSelection && state.selectedFieldId === id ? null : id;
      },
    });

    const dominion: DominionSpreadView = {
      bridgeFilter: bm.filter,
      bridges: bm.entries.map((br) => ({
        id: br.id,
        name: br.name,
        crossingLabel: br.crossingLabel,
        spanM: br.spanM,
        spanText: br.spanText,
        featureSummary: br.featureSummary,
        open: br.open,
        statusLabel: br.statusLabel,
        selected: br.selected,
        actionLabel: br.actionLabel,
        accent: br.accent,
      })),
      bridgeShortTally: bm.shortTally,
      bridgeTally: bm.tallyText,
      selectedBridgeId: bm.selectedBridgeId,
      fieldFilter: fm.elementFilter,
      fields: fm.entries.map((fl) => ({
        id: fl.id,
        element: fl.element,
        name: fl.name,
        radiusM: fl.radiusM,
        radiusText: fl.radiusText,
        durationSec: fl.durationSec,
        durationText: fl.durationText,
        fieldSummary: fl.fieldSummary,
        effectSummary: fl.effectSummary,
        mastered: fl.mastered,
        selected: fl.selected,
        accent: fl.accent,
      })),
      fieldTally: fm.tallyText,
      selectedFieldId: fm.selectedFieldId,
      words: DOMINION_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onVanguardMode: () => {
        state.standingMode = 'vanguard';
      },
      onZenithMode: () => {
        state.standingMode = 'zenith';
      },
      onBridgeFilter: (f) => bm.onFilter(f),
      onSelectBridge: (id) => bm.onSelectBridge(id),
      onFieldFilter: (el) => fm.onElementFilter(el),
      onSelectField: (id) => fm.onSelectField(id),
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
      dominion,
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
              violations.push(`${tag}/${an.id || 'tip'}: tooltip tofu in ${JSON.stringify(line.text)}`);
            }
          }
        }
      }
    }
  }
  return { screen, pages, nodes, renderedTexts: auditSurf.renderedTexts };
}

// ============================================================================
// 2. Dominion 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('dominion 2-page spread renders endgame (4/4 open, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof dominionPages, 'function');
  assert.equal(typeof dominionLeftPage, 'function');
  assert.equal(typeof dominionRightPage, 'function');
  assert.equal(typeof dominionFocusId, 'function');
  assert.equal(typeof dominionRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(DOMINION_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(DOMINION_WORDS.vanguardTab, SMALL) <= 26, 'vanguardTab (DOCKS) fits 30px pill');
  assert.ok(measure(DOMINION_WORDS.zenithTab, SMALL) <= 28, 'zenithTab (ZENITH) fits 32px pill');
  assert.ok(measure(DOMINION_WORDS.dominionTab, SMALL) <= 28, 'dominionTab (SPANS) fits 32px pill');
  assert.ok(measure(DOMINION_WORDS.bridgeFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(DOMINION_WORDS.bridgeFilters.open, SMALL) <= 22, 'OPEN fits 26px chip');
  assert.ok(measure(DOMINION_WORDS.bridgeFilters.sealed, SMALL) <= 28, 'SEALED fits 32px chip');
  assert.ok(measure(DOMINION_WORDS.fieldFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(DOMINION_WORDS.fieldFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(DOMINION_WORDS.fieldFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(DOMINION_WORDS.fieldFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(DOMINION_WORDS.fieldFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 open + 4/4 mastered + focused bridge & focused field
    const endgameHarness = createInteractiveDominionJournal({
      standingMode: 'dominion',
      flags: new Set([
        'bridge:all',
        'field:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      bridgeFilter: 'all',
      selectedBridgeId: 'abyssal_chain_drawbridge',
      fieldFilter: 'all',
      selectedFieldId: 'nightlord_eclipse_mire',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.dominion!.bridgeShortTally, '4/4');
    assert.equal(endgameView.dominion!.bridgeTally, tx('ui.books:dm_br_tally', { n: 4 }) || '4/4 open');
    assert.equal(endgameView.dominion!.fieldTally, tx('ui.books:dm_fl_tally', { n: 4 }) || '4/4 mastered');
    assert.equal(endgameView.dominion!.bridges.filter((br) => br.open).length, 4);
    assert.equal(endgameView.dominion!.fields.filter((fl) => fl.mastered).length, 4);
    assert.equal(dominionFocusId(endgameView.dominion!), 'dm.br.abyssal_chain_drawbridge');
    assert.equal(dominionRightFocusId(endgameView.dominion!), 'dm.fl.nightlord_eclipse_mire');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `dominion-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Ward Fields") and dm.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'dm.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts dm.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before dm.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(DOMINION_WORDS.rightTitle, rightHeadingNode.w),
      DOMINION_WORDS.rightTitle,
      `${w}x${h}: right heading "${DOMINION_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(DOMINION_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'dm.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: dm.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and dm.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'dm.tab.atlas',
      'dm.tab.vanguard',
      'dm.tab.zenith',
      'dm.tab.dominion',
      'dm.bf.all',
      'dm.bf.open',
      'dm.bf.sealed',
      'dm.left.tally',
      'dm.right.tally',
      'dm.sf.all',
      'dm.sf.solar',
      'dm.sf.frost',
      'dm.sf.storm',
      'dm.sf.void',
      'dm.br.dawn_arch_viaduct',
      'dm.br.frost_suspension_span',
      'dm.br.sky_aether_causeway',
      'dm.br.abyssal_chain_drawbridge',
      'dm.fl.solar_sanctuary_sigil',
      'dm.fl.glacial_permafrost_field',
      'dm.fl.tempest_conduit_grid',
      'dm.fl.nightlord_eclipse_mire',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Dominion mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'dm.tab.dominion' && t.text === 'SPANS'),
      `${w}x${h}: dm.tab.dominion renders "SPANS" without truncation`,
    );

    // 2b. Starter Empty Filter: open when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveDominionJournal({
      standingMode: 'dominion',
      flags: new Set(),
      dim: 0,
      bridgeFilter: 'open',
      selectedBridgeId: null,
      fieldFilter: 'solar',
      selectedFieldId: 'solar_sanctuary_sigil',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.dominion!.bridgeShortTally, '0/4');
    assert.equal(starterEmptyView.dominion!.bridges.length, 0);
    assert.deepEqual(
      starterEmptyView.dominion!.fields.map((fl) => fl.id),
      ['solar_sanctuary_sigil'],
    );
    assert.equal(dominionFocusId(starterEmptyView.dominion!), 'dm.bf.open');
    assert.equal(dominionRightFocusId(starterEmptyView.dominion!), 'dm.fl.solar_sanctuary_sigil');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `dominion-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'dm.br.empty'),
      `${w}x${h}: open filter at 0/4 mounts dm.br.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'dm.fl.solar_sanctuary_sigil'),
      `${w}x${h}: solar filter mounts dm.fl.solar_sanctuary_sigil`,
    );

    // 2c. Endgame Empty Filter: sealed when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveDominionJournal({
      standingMode: 'dominion',
      flags: new Set(['bridge:all', 'field:all']),
      dim: 3,
      bridgeFilter: 'sealed',
      selectedBridgeId: null,
      fieldFilter: 'void',
      selectedFieldId: 'nightlord_eclipse_mire',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.dominion!.bridges.length, 0);
    assert.deepEqual(
      endgameEmptyView.dominion!.fields.map((fl) => fl.id),
      ['nightlord_eclipse_mire'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `dominion-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'dm.br.empty'),
      `${w}x${h}: sealed filter at 4/4 mounts dm.br.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'dm.fl.nightlord_eclipse_mire'),
      `${w}x${h}: void filter mounts dm.fl.nightlord_eclipse_mire`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Dominion 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Dominion (SPANS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveDominionJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      bridgeFilter: 'all',
      selectedBridgeId: null,
      fieldFilter: 'all',
      selectedFieldId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.dominion (SPANS) cleanly
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-dominion/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.dominion',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.dominion' && t.text === 'SPANS'),
      `${w}x${h}: jr.atlas.dominion renders "SPANS" with zero truncation`,
    );

    // Activate jr.atlas.dominion -> switches to standingMode: 'dominion'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.dominion')!.node);
    assert.equal(
      harness.state.standingMode,
      'dominion',
      `${w}x${h}: activating jr.atlas.dominion enters dominion mode`,
    );

    // 3b. Click every bridge filter chip (dm.bf.open / sealed / all)
    for (const bf of ['open', 'sealed', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `dm-pre-bf-${bf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `dm.bf.${bf}`);
      assert.ok(chip, `${w}x${h}: bridge filter chip dm.bf.${bf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.bridgeFilter, bf);
      const nextView = harness.buildView();
      assert.equal(nextView.dominion!.bridgeFilter, bf);
      if (bf === 'open') assert.equal(nextView.dominion!.bridges.length, 2);
      if (bf === 'sealed') assert.equal(nextView.dominion!.bridges.length, 2);
      if (bf === 'all') assert.equal(nextView.dominion!.bridges.length, 4);
      auditBookSpread(nextView, ui, w, h, `dm-bf-${bf}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental field filter chip (dm.sf.solar / frost / storm / void / all)
    for (const sf of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `dm-pre-sf-${sf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `dm.sf.${sf}`);
      assert.ok(chip, `${w}x${h}: field filter chip dm.sf.${sf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.fieldFilter, sf);
      const nextView = harness.buildView();
      assert.equal(nextView.dominion!.fieldFilter, sf);
      assert.equal(nextView.dominion!.fields.length, sf === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `dm-sf-${sf}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary bridge card (select & toggle off)
    for (const brId of SANCTUARY_BRIDGE_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `dm-pre-br-${brId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `dm.br.${brId}`);
      assert.ok(card, `${w}x${h}: bridge card dm.br.${brId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedBridgeId, brId);
      auditBookSpread(harness.buildView(), ui, w, h, `dm-br-${brId}/${w}x${h}`, violations);
    }
    // Re-click currently focused bridge to verify toggle-off
    const curBrCard = auditBookSpread(harness.buildView(), ui, w, h, `dm-br-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `dm.br.${harness.state.selectedBridgeId}`)!;
    activateNode(curBrCard.node);
    assert.equal(harness.state.selectedBridgeId, null, `${w}x${h}: re-clicking bridge toggles focus off`);

    // 3e. Click every ward field card (select & toggle off)
    for (const flId of SIGIL_FIELD_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `dm-pre-fl-${flId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `dm.fl.${flId}`);
      assert.ok(card, `${w}x${h}: field card dm.fl.${flId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedFieldId, flId);
      auditBookSpread(harness.buildView(), ui, w, h, `dm-fl-${flId}/${w}x${h}`, violations);
    }
    const curFlCard = auditBookSpread(harness.buildView(), ui, w, h, `dm-fl-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `dm.fl.${harness.state.selectedFieldId}`)!;
    activateNode(curFlCard.node);
    assert.equal(harness.state.selectedFieldId, null, `${w}x${h}: re-clicking field toggles selection off`);

    // 3f. Keyboard navigation: '1'..'4' select sanctuary bridges 0..3 and focus dm.br.*
    harness.state.selectedBridgeId = null;
    for (let i = 0; i < SANCTUARY_BRIDGE_KEYS.length; i++) {
      const expectedBr = SANCTUARY_BRIDGE_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedBridgeId, expectedBr);
      assert.equal(ui.focused(), `dm.br.${expectedBr}`);
    }

    // Left-page focus (dm.br.* / dm.bf.*): ArrowRight / ArrowLeft cycle bridge filter chips
    ui.focusOn('dm.bf.all');
    harness.state.bridgeFilter = 'all';
    const kBfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-bfr1/${w}x${h}`, violations);
    kBfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.bridgeFilter, 'open');
    assert.equal(ui.focused(), 'dm.bf.open');

    const kBfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-bfr2/${w}x${h}`, violations);
    kBfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.bridgeFilter, 'sealed');
    assert.equal(ui.focused(), 'dm.bf.sealed');

    const kBfLeft = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-bfl1/${w}x${h}`, violations);
    kBfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.bridgeFilter, 'open');
    assert.equal(ui.focused(), 'dm.bf.open');

    // Enter on focused dm.bf.all restores 'all'
    ui.focusOn('dm.bf.all');
    const kEnterBf = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-enter-bf/${w}x${h}`, violations);
    kEnterBf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.bridgeFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through bridges & Enter selects focused bridge
    harness.state.selectedBridgeId = 'dawn_arch_viaduct';
    ui.focusOn('dm.br.dawn_arch_viaduct');
    const kBrDn = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-brdn/${w}x${h}`, violations);
    kBrDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedBridgeId, 'frost_suspension_span');
    assert.equal(ui.focused(), 'dm.br.frost_suspension_span');

    const kBrUp = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-brup/${w}x${h}`, violations);
    kBrUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedBridgeId, 'dawn_arch_viaduct');
    assert.equal(ui.focused(), 'dm.br.dawn_arch_viaduct');

    // Enter on focused dm.br.sky_aether_causeway selects it
    ui.focusOn('dm.br.sky_aether_causeway');
    const kEnterBr = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-enter-br/${w}x${h}`, violations);
    kEnterBr.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBridgeId, 'sky_aether_causeway');

    // Right-page focus (dm.sf.* / dm.fl.*): ArrowRight / ArrowLeft cycle elemental field filters
    ui.focusOn('dm.sf.all');
    harness.state.fieldFilter = 'all';
    const kSfR1 = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-sfr1/${w}x${h}`, violations);
    kSfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.fieldFilter, 'solar');
    assert.equal(ui.focused(), 'dm.sf.solar');

    const kSfR2 = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-sfr2/${w}x${h}`, violations);
    kSfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.fieldFilter, 'frost');
    assert.equal(ui.focused(), 'dm.sf.frost');

    const kSfL1 = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-sfl1/${w}x${h}`, violations);
    kSfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.fieldFilter, 'solar');

    // Enter on focused dm.sf.all restores 'all'
    ui.focusOn('dm.sf.all');
    const kEnterSf = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-enter-sf/${w}x${h}`, violations);
    kEnterSf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.fieldFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through fields & Enter selects/toggles focused field
    harness.state.selectedFieldId = 'solar_sanctuary_sigil';
    ui.focusOn('dm.fl.solar_sanctuary_sigil');
    const kFlDn = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-fldn/${w}x${h}`, violations);
    kFlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedFieldId, 'glacial_permafrost_field');
    assert.equal(ui.focused(), 'dm.fl.glacial_permafrost_field');

    const kFlUp = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-flup/${w}x${h}`, violations);
    kFlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedFieldId, 'solar_sanctuary_sigil');

    ui.focusOn('dm.fl.nightlord_eclipse_mire');
    const kEnterFl = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-enter-fl/${w}x${h}`, violations);
    kEnterFl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedFieldId, 'nightlord_eclipse_mire');

    // Enter again on already-selected field toggles selection off
    const kEnterFlOff = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-enter-fl-off/${w}x${h}`, violations);
    kEnterFlOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedFieldId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: vanguard, zenith, atlas -> round-trip to dominion
    ui.focusOn('dm.tab.vanguard');
    const kTabVanguard = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-tab-vg/${w}x${h}`, violations);
    kTabVanguard.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'vanguard');

    harness.state.standingMode = 'dominion';
    ui.focusOn('dm.tab.zenith');
    const kTabZenith = auditBookSpread(harness.buildView(), ui, w, h, `dm-k-tab-zn/${w}x${h}`, violations);
    kTabZenith.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'zenith');

    harness.state.standingMode = 'dominion';
    const dmRound = auditBookSpread(harness.buildView(), ui, w, h, `dm-round/${w}x${h}`, violations);
    activateNode(dmRound.nodes.find((n) => n.id === 'dm.tab.vanguard')!.node);
    assert.equal(harness.state.standingMode, 'vanguard');
    activateNode(dmRound.nodes.find((n) => n.id === 'dm.tab.zenith')!.node);
    assert.equal(harness.state.standingMode, 'zenith');
    activateNode(dmRound.nodes.find((n) => n.id === 'dm.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.dominion')!.node);
    assert.equal(harness.state.standingMode, 'dominion', `${w}x${h}: jr.atlas.dominion round-trips back to dominion`);
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Dominion navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:dm_* Catalog Coverage
// ============================================================================

test('all ui.books:dm_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedDmKeys = [
    'ui.books:dm_tab',
    'ui.books:dm_left_title',
    'ui.books:dm_right_title',
    'ui.books:dm_bf_all',
    'ui.books:dm_bf_open',
    'ui.books:dm_bf_sealed',
    'ui.books:dm_br_short',
    'ui.books:dm_br_tally',
    'ui.books:dm_br_open',
    'ui.books:dm_br_sealed',
    'ui.books:dm_br_sel',
    'ui.books:dm_br_pick',
    'ui.books:dm_br_span',
    'ui.books:dm_br_empty',
    'ui.books:dm_br_n.dawn_arch_viaduct',
    'ui.books:dm_br_n.frost_suspension_span',
    'ui.books:dm_br_n.sky_aether_causeway',
    'ui.books:dm_br_n.abyssal_chain_drawbridge',
    'ui.books:dm_br_c.dawn_arch_viaduct',
    'ui.books:dm_br_c.frost_suspension_span',
    'ui.books:dm_br_c.sky_aether_causeway',
    'ui.books:dm_br_c.abyssal_chain_drawbridge',
    'ui.books:dm_br_f.dawn_arch_viaduct',
    'ui.books:dm_br_f.frost_suspension_span',
    'ui.books:dm_br_f.sky_aether_causeway',
    'ui.books:dm_br_f.abyssal_chain_drawbridge',
    'ui.books:dm_sf_all',
    'ui.books:dm_sf_solar',
    'ui.books:dm_sf_frost',
    'ui.books:dm_sf_storm',
    'ui.books:dm_sf_void',
    'ui.books:dm_fl_tally',
    'ui.books:dm_fl_dur',
    'ui.books:dm_fl_rad',
    'ui.books:dm_fl_empty',
    'ui.books:dm_fl_n.solar_sanctuary_sigil',
    'ui.books:dm_fl_n.glacial_permafrost_field',
    'ui.books:dm_fl_n.tempest_conduit_grid',
    'ui.books:dm_fl_n.nightlord_eclipse_mire',
    'ui.books:dm_fl_s.solar_sanctuary_sigil',
    'ui.books:dm_fl_s.glacial_permafrost_field',
    'ui.books:dm_fl_s.tempest_conduit_grid',
    'ui.books:dm_fl_s.nightlord_eclipse_mire',
    'ui.books:dm_fl_e.solar_sanctuary_sigil',
    'ui.books:dm_fl_e.glacial_permafrost_field',
    'ui.books:dm_fl_e.tempest_conduit_grid',
    'ui.books:dm_fl_e.nightlord_eclipse_mire',
  ] as const;

  // Verify every ui.books:dm_* key present in the catalog is covered and audited
  const catalogDmKeys = textIds().filter((id) => id.startsWith('ui.books:dm_'));
  assert.ok(catalogDmKeys.length >= expectedDmKeys.length, 'catalog includes all ui.books:dm_* keys');

  const allAuditKeys = Array.from(new Set([...expectedDmKeys, ...catalogDmKeys]));
  const sampleSlots = { n: 4, m: '7.5', s: 12 };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertDominionPixelFontSafe(resolved, key, TEXT);
    assertDominionPixelFontSafe(resolved, key, SMALL);
  }
});
