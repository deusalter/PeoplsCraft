// Milestone C33 QA Tests:
// 1. citadelGatesModel & riftTearsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Citadel Gates:
//    dawn_triumphal_arch, frost_iron_portcullis, tempest_aether_pylon_gate, nightlord_obsidian_gate;
//    exact passage widths 14m, 12m, 16m, 14m; all 4 Rift Tears:
//    solar_corona_rent, glacial_mirror_fracture, tempest_void_slipstream, nightlord_destined_fissure;
//    exact slash lengths 6m, 5.5m, 7m, 7.5m; exact elements solar, frost, storm, void).
// 2. Bastion 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 unsealed, 4/4 mastered, focused gate + focused tear), starter empty
//    filter (unsealed when 0/4 + solar filter), endgame empty filter (locked when 4/4 + void filter),
//    measure-based fit checks, horizontal gap >= 2px between right heading ("Rift Tears") and
//    bs.right.tally, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    bs.* nodes (bs.tab.*, bs.gf.*, bs.gt.*, bs.rf.*, bs.rt.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.bastion
//    (GATES) with zero overlap/truncation, switches to 'bastion', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across gate filters, gates, elemental
//    rift tear filters, rift tears (select/toggle), and tab jumps (atlas / dominion / firmament)
//    across all 4 viewports.
// 4. Pixel-font safety & complete ui.books:bs_* catalog coverage:
//    every bs_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  type BastionSpreadView,
  type BastionWords,
  CITADEL_GATE_KEYS,
  type CitadelGateKey,
  GATE_FILTER_KEYS,
  type GateFilterKey,
  RIFT_FILTER_KEYS,
  RIFT_TEAR_KEYS,
  type RiftFilterKey,
  type RiftTearKey,
  bastionFocusId,
  bastionLeftPage,
  bastionPages,
  bastionRightFocusId,
  bastionRightPage,
} from '../../src/ui/kit/screens/books/bastion';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  CITADEL_GATE_IDS,
  type CitadelGateId,
  type CitadelGatesModel,
  GATE_FILTERS,
  type GateFilter,
  RIFT_ELEMENT_FILTERS,
  RIFT_TEAR_IDS,
  type RiftElementFilter,
  type RiftTearId,
  type RiftTearsModel,
  citadelGatesModel,
  getGatesRiftsRev,
  getGatesRiftsState,
  normalizeCitadelGateId,
  normalizeGateFilter,
  normalizeRiftElementFilter,
  normalizeRiftTearId,
  resetGatesRiftsState,
  riftTearsModel,
  selectCitadelGate,
  selectRiftTear,
  setGateFilter,
  setRiftElementFilter,
} from '../../src/ui/models/gatesRiftsGuide';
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
 * Strict pixel-font safety check for Citadel Gates & Rift Tears display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (bastion.ts folds macrons via NFD).
 */
function assertBastionPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedGateId',
  'elementFilter',
  'selectedTearId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertBastionPixelFontSafe(value, path, TEXT);
      assertBastionPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.bastion',
  'jr.atlas.g.',
  'bs.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('bs.'))) {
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
// 1. citadelGatesModel & riftTearsModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('citadelGatesModel & riftTearsModel cover fresh state, exact passage widths/slash lengths & elements, alias normalization, unsealed/locked & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetGatesRiftsState();

  assert.deepEqual([...CITADEL_GATE_IDS], [
    'dawn_triumphal_arch',
    'frost_iron_portcullis',
    'tempest_aether_pylon_gate',
    'nightlord_obsidian_gate',
  ]);
  assert.deepEqual([...CITADEL_GATE_KEYS], [...CITADEL_GATE_IDS]);
  assert.deepEqual([...GATE_FILTERS], ['all', 'unsealed', 'locked']);
  assert.deepEqual([...GATE_FILTER_KEYS], [...GATE_FILTERS]);

  assert.deepEqual([...RIFT_TEAR_IDS], [
    'solar_corona_rent',
    'glacial_mirror_fracture',
    'tempest_void_slipstream',
    'nightlord_destined_fissure',
  ]);
  assert.deepEqual([...RIFT_TEAR_KEYS], [...RIFT_TEAR_IDS]);
  assert.deepEqual([...RIFT_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...RIFT_FILTER_KEYS], [...RIFT_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 unsealed gates & 0/4 mastered tears + exact stats
  const freshGates: CitadelGatesModel = citadelGatesModel({});
  assert.equal(freshGates.filter, 'all');
  assert.equal(freshGates.all.length, 4);
  assert.equal(freshGates.entries.length, 4);
  assert.equal(freshGates.unsealedCount, 0);
  assert.equal(freshGates.totalCount, 4);
  assert.equal(freshGates.shortTally, tx('ui.books:bs_gt_short', { n: 0 }) || '0/4');
  assert.equal(freshGates.tallyText, tx('ui.books:bs_gt_tally', { n: 0 }) || '0/4 open');
  assert.equal(freshGates.selectedGateId, null);

  const expectedGates: readonly [CitadelGateId, number, string][] = [
    ['dawn_triumphal_arch', 14, '14m'],
    ['frost_iron_portcullis', 12, '12m'],
    ['tempest_aether_pylon_gate', 16, '16m'],
    ['nightlord_obsidian_gate', 14, '14m'],
  ];
  for (let i = 0; i < expectedGates.length; i++) {
    const [id, passageM, passageText] = expectedGates[i];
    const gt = freshGates.all[i];
    assert.equal(gt.id, id);
    assert.equal(gt.passageM, passageM);
    assert.equal(gt.passageText, passageText);
    assert.equal(gt.unsealed, false);
    assert.equal(gt.selected, false);
    assert.equal(gt.statusLabel, tx('ui.books:bs_gt_locked') || 'Locked');
    assert.equal(gt.actionLabel, tx('ui.books:bs_gt_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshGates, 'citadelGatesModel(fresh)');

  const freshTears: RiftTearsModel = riftTearsModel({});
  assert.equal(freshTears.elementFilter, 'all');
  assert.equal(freshTears.all.length, 4);
  assert.equal(freshTears.entries.length, 4);
  assert.equal(freshTears.masteredCount, 0);
  assert.equal(freshTears.totalCount, 4);
  assert.equal(freshTears.tallyText, tx('ui.books:bs_rt_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshTears.selectedTearId, null);

  const expectedTears: readonly [
    RiftTearId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_corona_rent', 'solar', 6, '6m'],
    ['glacial_mirror_fracture', 'frost', 5.5, '5.5m'],
    ['tempest_void_slipstream', 'storm', 7, '7m'],
    ['nightlord_destined_fissure', 'void', 7.5, '7.5m'],
  ];
  for (let i = 0; i < expectedTears.length; i++) {
    const [id, element, slashLenM, slashText] = expectedTears[i];
    const entry = freshTears.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.slashLenM, slashLenM);
    assert.equal(entry.slashText, slashText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshTears, 'riftTearsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const gateAliases: readonly [string | null | undefined, CitadelGateId | null][] = [
    ['dawn_triumphal_arch', 'dawn_triumphal_arch'],
    ['dawn_triumphal', 'dawn_triumphal_arch'],
    ['dawn_arch', 'dawn_triumphal_arch'],
    ['triumphal_arch', 'dawn_triumphal_arch'],
    ['dawn_gate', 'dawn_triumphal_arch'],
    ['solar_gate', 'dawn_triumphal_arch'],
    ['sun_gate', 'dawn_triumphal_arch'],
    ['dawn', 'dawn_triumphal_arch'],
    ['triumphal', 'dawn_triumphal_arch'],
    ['arch', 'dawn_triumphal_arch'],
    ['luminarch', 'dawn_triumphal_arch'],
    ['  DAWN-ARCH  ', 'dawn_triumphal_arch'],
    ['frost_iron_portcullis', 'frost_iron_portcullis'],
    ['frost_iron', 'frost_iron_portcullis'],
    ['frost_portcullis', 'frost_iron_portcullis'],
    ['iron_portcullis', 'frost_iron_portcullis'],
    ['frost_gate', 'frost_iron_portcullis'],
    ['iron_gate', 'frost_iron_portcullis'],
    ['glacial_gate', 'frost_iron_portcullis'],
    ['portcullis', 'frost_iron_portcullis'],
    ['glacies', 'frost_iron_portcullis'],
    ['  Frost Portcullis ', 'frost_iron_portcullis'],
    ['tempest_aether_pylon_gate', 'tempest_aether_pylon_gate'],
    ['tempest_aether_pylon', 'tempest_aether_pylon_gate'],
    ['tempest_pylon_gate', 'tempest_aether_pylon_gate'],
    ['aether_pylon_gate', 'tempest_aether_pylon_gate'],
    ['tempest_pylon', 'tempest_aether_pylon_gate'],
    ['storm_gate', 'tempest_aether_pylon_gate'],
    ['pylon_gate', 'tempest_aether_pylon_gate'],
    ['pylon', 'tempest_aether_pylon_gate'],
    ['  STORM-GATE  ', 'tempest_aether_pylon_gate'],
    ['nightlord_obsidian_gate', 'nightlord_obsidian_gate'],
    ['nightlord_obsidian', 'nightlord_obsidian_gate'],
    ['nightlord_gate', 'nightlord_obsidian_gate'],
    ['obsidian_gate', 'nightlord_obsidian_gate'],
    ['void_gate', 'nightlord_obsidian_gate'],
    ['eclipse_gate', 'nightlord_obsidian_gate'],
    ['obsidian', 'nightlord_obsidian_gate'],
    ['kalanasa', 'nightlord_obsidian_gate'],
    ['  Void Gate ', 'nightlord_obsidian_gate'],
    ['', null],
    ['   ', null],
    ['unknown_gate', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of gateAliases) {
    assert.equal(
      normalizeCitadelGateId(raw),
      expected,
      `normalizeCitadelGateId(${JSON.stringify(raw)})`,
    );
  }

  const gateFilterAliases: readonly [string | null | undefined, GateFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['unsealed', 'unsealed'],
    ['open', 'unsealed'],
    ['active', 'unsealed'],
    ['unlocked', 'unsealed'],
    ['opened', 'unsealed'],
    ['cleared', 'unsealed'],
    ['ready', 'unsealed'],
    ['  UNSEALED  ', 'unsealed'],
    ['locked', 'locked'],
    ['sealed', 'locked'],
    ['closed', 'locked'],
    ['barred', 'locked'],
    ['inactive', 'locked'],
    ['pending', 'locked'],
    ['  SEALED  ', 'locked'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of gateFilterAliases) {
    assert.equal(
      normalizeGateFilter(raw),
      expected,
      `normalizeGateFilter(${JSON.stringify(raw)})`,
    );
  }

  const tearAliases: readonly [string | null | undefined, RiftTearId | null][] = [
    ['solar_corona_rent', 'solar_corona_rent'],
    ['solar_corona', 'solar_corona_rent'],
    ['solar_rent', 'solar_corona_rent'],
    ['corona_rent', 'solar_corona_rent'],
    ['solar_tear', 'solar_corona_rent'],
    ['sun_tear', 'solar_corona_rent'],
    ['corona', 'solar_corona_rent'],
    ['rent', 'solar_corona_rent'],
    ['luminarch', 'solar_corona_rent'],
    ['  SOLAR-TEAR  ', 'solar_corona_rent'],
    ['glacial_mirror_fracture', 'glacial_mirror_fracture'],
    ['glacial_mirror', 'glacial_mirror_fracture'],
    ['glacial_fracture', 'glacial_mirror_fracture'],
    ['mirror_fracture', 'glacial_mirror_fracture'],
    ['frost_fracture', 'glacial_mirror_fracture'],
    ['frost_tear', 'glacial_mirror_fracture'],
    ['mirror', 'glacial_mirror_fracture'],
    ['fracture', 'glacial_mirror_fracture'],
    ['glacies', 'glacial_mirror_fracture'],
    ['  Frost Fracture ', 'glacial_mirror_fracture'],
    ['tempest_void_slipstream', 'tempest_void_slipstream'],
    ['tempest_slipstream', 'tempest_void_slipstream'],
    ['void_slipstream', 'tempest_void_slipstream'],
    ['storm_slipstream', 'tempest_void_slipstream'],
    ['storm_tear', 'tempest_void_slipstream'],
    ['tempest_tear', 'tempest_void_slipstream'],
    ['slipstream', 'tempest_void_slipstream'],
    ['  STORM-SLIPSTREAM  ', 'tempest_void_slipstream'],
    ['nightlord_destined_fissure', 'nightlord_destined_fissure'],
    ['nightlord_destined', 'nightlord_destined_fissure'],
    ['nightlord_fissure', 'nightlord_destined_fissure'],
    ['destined_fissure', 'nightlord_destined_fissure'],
    ['void_fissure', 'nightlord_destined_fissure'],
    ['void_tear', 'nightlord_destined_fissure'],
    ['eclipse_fissure', 'nightlord_destined_fissure'],
    ['fissure', 'nightlord_destined_fissure'],
    ['destined', 'nightlord_destined_fissure'],
    ['kalanasa', 'nightlord_destined_fissure'],
    ['  Void Fissure ', 'nightlord_destined_fissure'],
    ['', null],
    ['   ', null],
    ['unknown_tear', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of tearAliases) {
    assert.equal(
      normalizeRiftTearId(raw),
      expected,
      `normalizeRiftTearId(${JSON.stringify(raw)})`,
    );
  }

  const tearFilterAliases: readonly [string | null | undefined, RiftElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['dawn', 'solar'],
    ['corona', 'solar'],
    ['radiant', 'solar'],
    ['  CORONA  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['mirror', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['slipstream', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['fissure', 'void'],
    ['  FISSURE  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of tearFilterAliases) {
    assert.equal(
      normalizeRiftElementFilter(raw),
      expected,
      `normalizeRiftElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Unsealed/locked filtering (all, unsealed, locked) + empty filter states & progression sources
  const emptyUnsealed = citadelGatesModel({ flags: new Set(), filter: 'unsealed' });
  assert.equal(emptyUnsealed.filter, 'unsealed');
  assert.equal(emptyUnsealed.all.length, 4);
  assert.equal(emptyUnsealed.entries.length, 0, 'unsealed filter returns 0 entries at 0/4 unsealed');
  assert.equal(emptyUnsealed.unsealedCount, 0);

  const allLocked = citadelGatesModel({ flags: new Set(), filter: 'locked' });
  assert.equal(allLocked.entries.length, 4, 'locked filter returns all 4 at 0/4 unsealed');

  // Partial 2/4 via boss/domain flags
  const midUnsealed = citadelGatesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'unsealed',
    selectedGateId: 'tempest_aether_pylon_gate',
  });
  assert.equal(midUnsealed.unsealedCount, 2);
  assert.equal(midUnsealed.shortTally, '2/4');
  assert.deepEqual(
    midUnsealed.entries.map((gt) => gt.id),
    ['dawn_triumphal_arch', 'tempest_aether_pylon_gate'],
  );
  assert.equal(midUnsealed.entries[1].selected, true);
  assert.equal(midUnsealed.entries[1].actionLabel, tx('ui.books:bs_gt_sel') || 'Focused');
  assert.equal(midUnsealed.entries[1].statusLabel, tx('ui.books:bs_gt_open') || 'Open');

  const midLocked = citadelGatesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'locked',
  });
  assert.deepEqual(
    midLocked.entries.map((gt) => gt.id),
    ['frost_iron_portcullis', 'nightlord_obsidian_gate'],
  );

  // Explicit unsealedIds alias resolution
  const aliasUnsealed = citadelGatesModel({
    unsealedIds: ['triumphal', 'obsidian'],
  });
  assert.equal(aliasUnsealed.unsealedCount, 2);
  assert.deepEqual(
    aliasUnsealed.all.map((gt) => gt.unsealed),
    [true, false, false, true],
  );

  // Full 4/4 via gate:all -> locked filter empty
  const fullGates = citadelGatesModel({
    flags: new Set(['gate:all']),
    selectedGateId: 'nightlord_obsidian_gate',
  });
  assert.equal(fullGates.unsealedCount, 4);
  assert.equal(fullGates.shortTally, '4/4');
  assert.equal(fullGates.tallyText, tx('ui.books:bs_gt_tally', { n: 4 }) || '4/4 open');
  assert.ok(fullGates.all.every((gt) => gt.unsealed));
  assert.equal(fullGates.all[3].selected, true);
  assertAllDisplayStringsSafe(fullGates, 'citadelGatesModel(full)');

  const fullLockedEmpty = citadelGatesModel({
    flags: new Set(['gate:all']),
    filter: 'locked',
  });
  assert.equal(fullLockedEmpty.entries.length, 0, 'locked filter returns 0 entries at 4/4 unsealed');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<RiftElementFilter, readonly RiftTearId[]>> = {
    all: RIFT_TEAR_IDS,
    solar: ['solar_corona_rent'],
    frost: ['glacial_mirror_fracture'],
    storm: ['tempest_void_slipstream'],
    void: ['nightlord_destined_fissure'],
  };
  for (const el of RIFT_ELEMENT_FILTERS) {
    const rt = riftTearsModel({
      flags: new Set(['tear:all']),
      elementFilter: el,
    });
    assert.equal(rt.elementFilter, el);
    assert.equal(rt.all.length, 4);
    assert.equal(rt.masteredCount, 4);
    assert.deepEqual(
      rt.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching rift tear(s)`,
    );
    assertAllDisplayStringsSafe(rt, `riftTearsModel(filter:${el})`);
  }

  // Partial tear mastery via boss flags and masteredIds aliases
  const midTears = riftTearsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedTearId: 'glacial_mirror_fracture',
  });
  assert.equal(midTears.masteredCount, 2);
  assert.equal(midTears.tallyText, tx('ui.books:bs_rt_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midTears.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midTears.all[1].selected, true);

  const aliasTears = riftTearsModel({
    masteredIds: ['slipstream', 'kalanasa'],
  });
  assert.equal(aliasTears.masteredCount, 2);
  assert.deepEqual(
    aliasTears.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const gfLog: GateFilter[] = [];
  const gtLog: CitadelGateId[] = [];
  const rfLog: RiftElementFilter[] = [];
  const rtLog: RiftTearId[] = [];
  const revBeforeCustom = getGatesRiftsRev();

  const customGates = citadelGatesModel({
    filter: 'unsealed',
    selectedGateId: 'tempest_aether_pylon_gate',
    onFilter: (f) => gfLog.push(f),
    onSelectGate: (id) => gtLog.push(id),
  });
  customGates.onFilter('locked');
  customGates.onSelectGate('nightlord_obsidian_gate');

  const customTears = riftTearsModel({
    elementFilter: 'storm',
    selectedTearId: 'tempest_void_slipstream',
    onElementFilter: (el) => rfLog.push(el),
    onSelectTear: (id) => rtLog.push(id),
  });
  customTears.onElementFilter('void');
  customTears.onSelectTear('nightlord_destined_fissure');

  assert.deepEqual(gfLog, ['locked']);
  assert.deepEqual(gtLog, ['nightlord_obsidian_gate']);
  assert.deepEqual(rfLog, ['void']);
  assert.deepEqual(rtLog, ['nightlord_destined_fissure']);
  assert.equal(
    getGatesRiftsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setGateFilter, selectCitadelGate toggle on/off,
  //     setRiftElementFilter, selectRiftTear toggle on/off, getGatesRiftsRev bumps,
  //     resetGatesRiftsState
  resetGatesRiftsState();
  let rev = getGatesRiftsRev();
  assert.deepEqual(getGatesRiftsState(), {
    gateFilter: 'all',
    selectedGateId: null,
    tearFilter: 'all',
    selectedTearId: null,
  });

  setGateFilter('all');
  assert.equal(getGatesRiftsRev(), rev, 'setting identical gateFilter is a no-op');
  setGateFilter('unsealed');
  assert.equal(getGatesRiftsRev(), ++rev, 'setGateFilter bumps rev');
  assert.equal(getGatesRiftsState().gateFilter, 'unsealed');

  selectCitadelGate('dawn_triumphal_arch');
  assert.equal(getGatesRiftsRev(), ++rev, 'selectCitadelGate selects and bumps rev');
  assert.equal(getGatesRiftsState().selectedGateId, 'dawn_triumphal_arch');

  // Toggle off when selecting the already-selected citadel gate
  selectCitadelGate('dawn_triumphal_arch');
  assert.equal(
    getGatesRiftsRev(),
    ++rev,
    'selectCitadelGate toggles off when re-selected',
  );
  assert.equal(getGatesRiftsState().selectedGateId, null);

  selectCitadelGate(null);
  assert.equal(
    getGatesRiftsRev(),
    rev,
    'selectCitadelGate(null) when already null is idempotent',
  );

  selectCitadelGate('tempest_aether_pylon_gate');
  assert.equal(getGatesRiftsRev(), ++rev);
  selectCitadelGate(null);
  assert.equal(
    getGatesRiftsRev(),
    ++rev,
    'selectCitadelGate(null) clears active selection',
  );
  assert.equal(getGatesRiftsState().selectedGateId, null);

  setRiftElementFilter('all');
  assert.equal(getGatesRiftsRev(), rev, 'setting identical tearFilter is a no-op');
  setRiftElementFilter('frost');
  assert.equal(getGatesRiftsRev(), ++rev, 'setRiftElementFilter bumps rev');
  assert.equal(getGatesRiftsState().tearFilter, 'frost');

  selectRiftTear('nightlord_destined_fissure');
  assert.equal(getGatesRiftsRev(), ++rev, 'selectRiftTear selects and bumps rev');
  assert.equal(getGatesRiftsState().selectedTearId, 'nightlord_destined_fissure');

  // Toggle off when selecting the already-selected rift tear
  selectRiftTear('nightlord_destined_fissure');
  assert.equal(
    getGatesRiftsRev(),
    ++rev,
    'selectRiftTear toggles off when re-selected',
  );
  assert.equal(getGatesRiftsState().selectedTearId, null);

  selectRiftTear(null);
  assert.equal(
    getGatesRiftsRev(),
    rev,
    'selectRiftTear(null) when already null is idempotent',
  );

  selectRiftTear('solar_corona_rent');
  assert.equal(getGatesRiftsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeGates = citadelGatesModel();
  assert.equal(storeGates.filter, 'unsealed');
  storeGates.onFilter('locked');
  assert.equal(getGatesRiftsRev(), ++rev);
  storeGates.onSelectGate('nightlord_obsidian_gate');
  assert.equal(getGatesRiftsRev(), ++rev);
  assert.equal(getGatesRiftsState().selectedGateId, 'nightlord_obsidian_gate');

  const storeTears = riftTearsModel();
  assert.equal(storeTears.elementFilter, 'frost');
  assert.equal(storeTears.selectedTearId, 'solar_corona_rent');
  storeTears.onElementFilter('void');
  assert.equal(getGatesRiftsRev(), ++rev);
  storeTears.onSelectTear('tempest_void_slipstream');
  assert.equal(getGatesRiftsRev(), ++rev);
  assert.equal(getGatesRiftsState().selectedTearId, 'tempest_void_slipstream');

  resetGatesRiftsState();
  assert.equal(getGatesRiftsRev(), ++rev, 'resetGatesRiftsState bumps rev when dirty');
  assert.deepEqual(getGatesRiftsState(), {
    gateFilter: 'all',
    selectedGateId: null,
    tearFilter: 'all',
    selectedTearId: null,
  });
  resetGatesRiftsState();
  assert.equal(getGatesRiftsRev(), rev, 'second resetGatesRiftsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Bastion Interactive Harness for Tests 2 & 3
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

const BASTION_WORDS: BastionWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  dominionTab: tx('ui.books:dm_tab') || 'SPANS',
  firmamentTab: tx('ui.books:fm_tab') || 'STARS',
  bastionTab: tx('ui.books:bs_tab') || 'GATES',
  leftTitle: tx('ui.books:bs_left_title') || 'Citadel Gates',
  rightTitle: tx('ui.books:bs_right_title') || 'Rift Tears',
  gateFilters: {
    all: tx('ui.books:bs_gf_all') || 'ALL',
    unsealed: tx('ui.books:bs_gf_unsealed') || 'OPEN',
    locked: tx('ui.books:bs_gf_locked') || 'LOCKED',
  },
  riftFilters: {
    all: tx('ui.books:bs_rf_all') || 'ALL',
    solar: tx('ui.books:bs_rf_solar') || 'SOLAR',
    frost: tx('ui.books:bs_rf_frost') || 'FROST',
    storm: tx('ui.books:bs_rf_storm') || 'STORM',
    void: tx('ui.books:bs_rf_void') || 'VOID',
  },
  emptyGate: tx('ui.books:bs_gt_empty') || 'No gates in this filter',
  emptyTear: tx('ui.books:bs_rt_empty') || 'No tears in this element',
};

function createInteractiveBastionJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  unsealedIds?: readonly string[];
  masteredIds?: readonly string[];
  gateFilter?: GateFilterKey;
  selectedGateId?: CitadelGateKey | null;
  tearFilter?: RiftFilterKey;
  selectedTearId?: RiftTearKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    gateFilter: (opts.gateFilter ?? 'all') as GateFilterKey,
    selectedGateId:
      opts.selectedGateId !== undefined
        ? opts.selectedGateId
        : (null as CitadelGateKey | null),
    tearFilter: (opts.tearFilter ?? 'all') as RiftFilterKey,
    selectedTearId:
      opts.selectedTearId !== undefined
        ? opts.selectedTearId
        : (null as RiftTearKey | null),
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

    const gm = citadelGatesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      unsealedIds: opts.unsealedIds,
      filter: state.gateFilter,
      selectedGateId: state.selectedGateId,
      onFilter: (f) => {
        state.gateFilter = f;
      },
      onSelectGate: (id) => {
        state.selectedGateId =
          opts.toggleSelection && state.selectedGateId === id ? null : id;
      },
    });

    const rm = riftTearsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.tearFilter,
      selectedTearId: state.selectedTearId,
      onElementFilter: (el) => {
        state.tearFilter = el;
      },
      onSelectTear: (id) => {
        state.selectedTearId =
          opts.toggleSelection && state.selectedTearId === id ? null : id;
      },
    });

    const bastion: BastionSpreadView = {
      gateFilter: gm.filter,
      gates: gm.entries.map((gt) => ({
        id: gt.id,
        name: gt.name,
        roadLabel: gt.roadLabel,
        passageM: gt.passageM,
        passageText: gt.passageText,
        craftSummary: gt.craftSummary,
        unsealed: gt.unsealed,
        statusLabel: gt.statusLabel,
        selected: gt.selected,
        actionLabel: gt.actionLabel,
        accent: gt.accent,
      })),
      gateShortTally: gm.shortTally,
      gateTally: gm.tallyText,
      selectedGateId: gm.selectedGateId,
      tearFilter: rm.elementFilter,
      tears: rm.entries.map((rt) => ({
        id: rt.id,
        element: rt.element,
        name: rt.name,
        slashLenM: rt.slashLenM,
        slashText: rt.slashText,
        cutTag: rt.cutTag,
        seamSummary: rt.seamSummary,
        effectSummary: rt.effectSummary,
        mastered: rt.mastered,
        selected: rt.selected,
        accent: rt.accent,
      })),
      tearTally: rm.tallyText,
      selectedTearId: rm.selectedTearId,
      words: BASTION_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onDominionMode: () => {
        state.standingMode = 'dominion';
      },
      onFirmamentMode: () => {
        state.standingMode = 'firmament';
      },
      onGateFilter: (f) => gm.onFilter(f),
      onSelectGate: (id) => gm.onSelectGate(id),
      onTearFilter: (el) => rm.onElementFilter(el),
      onSelectTear: (id) => rm.onSelectTear(id),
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
      bastion,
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
// 2. Bastion 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('bastion 2-page spread renders endgame (4/4 unsealed, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof bastionPages, 'function');
  assert.equal(typeof bastionLeftPage, 'function');
  assert.equal(typeof bastionRightPage, 'function');
  assert.equal(typeof bastionFocusId, 'function');
  assert.equal(typeof bastionRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(BASTION_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(BASTION_WORDS.dominionTab, SMALL) <= 26, 'dominionTab (SPANS) fits 30px pill');
  assert.ok(measure(BASTION_WORDS.firmamentTab, SMALL) <= 26, 'firmamentTab (STARS) fits 30px pill');
  assert.ok(measure(BASTION_WORDS.bastionTab, SMALL) <= 28, 'bastionTab (GATES) fits 32px pill');
  assert.ok(measure(BASTION_WORDS.gateFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(BASTION_WORDS.gateFilters.unsealed, SMALL) <= 22, 'OPEN fits 26px chip');
  assert.ok(measure(BASTION_WORDS.gateFilters.locked, SMALL) <= 28, 'LOCKED fits 32px chip');
  assert.ok(measure(BASTION_WORDS.riftFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(BASTION_WORDS.riftFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(BASTION_WORDS.riftFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(BASTION_WORDS.riftFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(BASTION_WORDS.riftFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 unsealed + 4/4 mastered + focused gate & focused tear
    const endgameHarness = createInteractiveBastionJournal({
      standingMode: 'bastion',
      flags: new Set([
        'gate:all',
        'tear:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      gateFilter: 'all',
      selectedGateId: 'nightlord_obsidian_gate',
      tearFilter: 'all',
      selectedTearId: 'nightlord_destined_fissure',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.bastion!.gateShortTally, '4/4');
    assert.equal(
      endgameView.bastion!.gateTally,
      tx('ui.books:bs_gt_tally', { n: 4 }) || '4/4 open',
    );
    assert.equal(
      endgameView.bastion!.tearTally,
      tx('ui.books:bs_rt_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.bastion!.gates.filter((gt) => gt.unsealed).length, 4);
    assert.equal(endgameView.bastion!.tears.filter((rt) => rt.mastered).length, 4);
    assert.equal(bastionFocusId(endgameView.bastion!), 'bs.gt.nightlord_obsidian_gate');
    assert.equal(bastionRightFocusId(endgameView.bastion!), 'bs.rt.nightlord_destined_fissure');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `bastion-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Rift Tears") and bs.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'bs.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts bs.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before bs.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(BASTION_WORDS.rightTitle, rightHeadingNode.w),
      BASTION_WORDS.rightTitle,
      `${w}x${h}: right heading "${BASTION_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(BASTION_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'bs.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: bs.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and bs.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'bs.tab.atlas',
      'bs.tab.dominion',
      'bs.tab.firmament',
      'bs.tab.bastion',
      'bs.gf.all',
      'bs.gf.unsealed',
      'bs.gf.locked',
      'bs.left.tally',
      'bs.right.tally',
      'bs.rf.all',
      'bs.rf.solar',
      'bs.rf.frost',
      'bs.rf.storm',
      'bs.rf.void',
      'bs.gt.dawn_triumphal_arch',
      'bs.gt.frost_iron_portcullis',
      'bs.gt.tempest_aether_pylon_gate',
      'bs.gt.nightlord_obsidian_gate',
      'bs.rt.solar_corona_rent',
      'bs.rt.glacial_mirror_fracture',
      'bs.rt.tempest_void_slipstream',
      'bs.rt.nightlord_destined_fissure',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Bastion mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'bs.tab.bastion' && t.text === 'GATES'),
      `${w}x${h}: bs.tab.bastion renders "GATES" without truncation`,
    );

    // 2b. Starter Empty Filter: unsealed when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveBastionJournal({
      standingMode: 'bastion',
      flags: new Set(),
      dim: 0,
      gateFilter: 'unsealed',
      selectedGateId: null,
      tearFilter: 'solar',
      selectedTearId: 'solar_corona_rent',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.bastion!.gateShortTally, '0/4');
    assert.equal(starterEmptyView.bastion!.gates.length, 0);
    assert.deepEqual(
      starterEmptyView.bastion!.tears.map((rt) => rt.id),
      ['solar_corona_rent'],
    );
    assert.equal(bastionFocusId(starterEmptyView.bastion!), 'bs.gf.unsealed');
    assert.equal(bastionRightFocusId(starterEmptyView.bastion!), 'bs.rt.solar_corona_rent');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `bastion-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'bs.gt.empty'),
      `${w}x${h}: unsealed filter at 0/4 mounts bs.gt.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'bs.rt.solar_corona_rent'),
      `${w}x${h}: solar filter mounts bs.rt.solar_corona_rent`,
    );

    // 2c. Endgame Empty Filter: locked when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveBastionJournal({
      standingMode: 'bastion',
      flags: new Set(['gate:all', 'tear:all']),
      dim: 3,
      gateFilter: 'locked',
      selectedGateId: null,
      tearFilter: 'void',
      selectedTearId: 'nightlord_destined_fissure',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.bastion!.gates.length, 0);
    assert.deepEqual(
      endgameEmptyView.bastion!.tears.map((rt) => rt.id),
      ['nightlord_destined_fissure'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `bastion-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'bs.gt.empty'),
      `${w}x${h}: locked filter at 4/4 mounts bs.gt.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'bs.rt.nightlord_destined_fissure'),
      `${w}x${h}: void filter mounts bs.rt.nightlord_destined_fissure`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Bastion 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Bastion (GATES) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveBastionJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      gateFilter: 'all',
      selectedGateId: null,
      tearFilter: 'all',
      selectedTearId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.bastion (GATES) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-bastion/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.bastion',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.bastion' && t.text === 'GATES'),
      `${w}x${h}: jr.atlas.bastion renders "GATES" with zero truncation`,
    );

    // Activate jr.atlas.bastion -> switches to standingMode: 'bastion'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.bastion')!.node);
    assert.equal(
      harness.state.standingMode,
      'bastion',
      `${w}x${h}: activating jr.atlas.bastion enters bastion mode`,
    );

    // 3b. Click every gate filter chip (bs.gf.unsealed / locked / all)
    for (const gfKey of ['unsealed', 'locked', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bs-pre-gf-${gfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `bs.gf.${gfKey}`);
      assert.ok(chip, `${w}x${h}: gate filter chip bs.gf.${gfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.gateFilter, gfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.bastion!.gateFilter, gfKey);
      if (gfKey === 'unsealed') assert.equal(nextView.bastion!.gates.length, 2);
      if (gfKey === 'locked') assert.equal(nextView.bastion!.gates.length, 2);
      if (gfKey === 'all') assert.equal(nextView.bastion!.gates.length, 4);
      auditBookSpread(nextView, ui, w, h, `bs-gf-${gfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental rift tear filter chip (bs.rf.solar / frost / storm / void / all)
    for (const rfKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bs-pre-rf-${rfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `bs.rf.${rfKey}`);
      assert.ok(chip, `${w}x${h}: tear filter chip bs.rf.${rfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.tearFilter, rfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.bastion!.tearFilter, rfKey);
      assert.equal(nextView.bastion!.tears.length, rfKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `bs-rf-${rfKey}/${w}x${h}`, violations);
    }

    // 3d. Click every citadel gate card (select & toggle off)
    for (const gtId of CITADEL_GATE_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bs-pre-gt-${gtId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `bs.gt.${gtId}`);
      assert.ok(card, `${w}x${h}: gate card bs.gt.${gtId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedGateId, gtId);
      auditBookSpread(harness.buildView(), ui, w, h, `bs-gt-${gtId}/${w}x${h}`, violations);
    }
    // Re-click currently focused gate to verify toggle-off
    const curGtCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `bs-gt-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `bs.gt.${harness.state.selectedGateId}`)!;
    activateNode(curGtCard.node);
    assert.equal(
      harness.state.selectedGateId,
      null,
      `${w}x${h}: re-clicking gate toggles focus off`,
    );

    // 3e. Click every rift tear card (select & toggle off)
    for (const rtId of RIFT_TEAR_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `bs-pre-rt-${rtId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `bs.rt.${rtId}`);
      assert.ok(card, `${w}x${h}: tear card bs.rt.${rtId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedTearId, rtId);
      auditBookSpread(harness.buildView(), ui, w, h, `bs-rt-${rtId}/${w}x${h}`, violations);
    }
    const curRtCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `bs-rt-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `bs.rt.${harness.state.selectedTearId}`)!;
    activateNode(curRtCard.node);
    assert.equal(
      harness.state.selectedTearId,
      null,
      `${w}x${h}: re-clicking rift tear toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select citadel gates 0..3 and focus bs.gt.*
    harness.state.selectedGateId = null;
    for (let i = 0; i < CITADEL_GATE_KEYS.length; i++) {
      const expectedGt = CITADEL_GATE_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedGateId, expectedGt);
      assert.equal(ui.focused(), `bs.gt.${expectedGt}`);
    }

    // Left-page focus (bs.gt.* / bs.gf.*): ArrowRight / ArrowLeft cycle gate filter chips
    ui.focusOn('bs.gf.all');
    harness.state.gateFilter = 'all';
    const kGfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-gfr1/${w}x${h}`, violations);
    kGfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.gateFilter, 'unsealed');
    assert.equal(ui.focused(), 'bs.gf.unsealed');

    const kGfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-gfr2/${w}x${h}`, violations);
    kGfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.gateFilter, 'locked');
    assert.equal(ui.focused(), 'bs.gf.locked');

    const kGfLeft = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-gfl1/${w}x${h}`, violations);
    kGfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.gateFilter, 'unsealed');
    assert.equal(ui.focused(), 'bs.gf.unsealed');

    // Enter on focused bs.gf.all restores 'all'
    ui.focusOn('bs.gf.all');
    const kEnterGf = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-enter-gf/${w}x${h}`, violations);
    kEnterGf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.gateFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through gates & Enter selects focused gate
    harness.state.selectedGateId = 'dawn_triumphal_arch';
    ui.focusOn('bs.gt.dawn_triumphal_arch');
    const kGtDn = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-gtdn/${w}x${h}`, violations);
    kGtDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedGateId, 'frost_iron_portcullis');
    assert.equal(ui.focused(), 'bs.gt.frost_iron_portcullis');

    const kGtUp = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-gtup/${w}x${h}`, violations);
    kGtUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedGateId, 'dawn_triumphal_arch');
    assert.equal(ui.focused(), 'bs.gt.dawn_triumphal_arch');

    // Enter on focused bs.gt.tempest_aether_pylon_gate selects it
    ui.focusOn('bs.gt.tempest_aether_pylon_gate');
    const kEnterGt = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-enter-gt/${w}x${h}`, violations);
    kEnterGt.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedGateId, 'tempest_aether_pylon_gate');

    // Right-page focus (bs.rf.* / bs.rt.*): ArrowRight / ArrowLeft cycle elemental rift filters
    ui.focusOn('bs.rf.all');
    harness.state.tearFilter = 'all';
    const kRfR1 = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-rfr1/${w}x${h}`, violations);
    kRfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.tearFilter, 'solar');
    assert.equal(ui.focused(), 'bs.rf.solar');

    const kRfR2 = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-rfr2/${w}x${h}`, violations);
    kRfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.tearFilter, 'frost');
    assert.equal(ui.focused(), 'bs.rf.frost');

    const kRfL1 = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-rfl1/${w}x${h}`, violations);
    kRfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.tearFilter, 'solar');

    // Enter on focused bs.rf.all restores 'all'
    ui.focusOn('bs.rf.all');
    const kEnterRf = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-enter-rf/${w}x${h}`, violations);
    kEnterRf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.tearFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through rift tears & Enter selects/toggles focused tear
    harness.state.selectedTearId = 'solar_corona_rent';
    ui.focusOn('bs.rt.solar_corona_rent');
    const kRtDn = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-rtdn/${w}x${h}`, violations);
    kRtDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedTearId, 'glacial_mirror_fracture');
    assert.equal(ui.focused(), 'bs.rt.glacial_mirror_fracture');

    const kRtUp = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-rtup/${w}x${h}`, violations);
    kRtUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedTearId, 'solar_corona_rent');

    ui.focusOn('bs.rt.nightlord_destined_fissure');
    const kEnterRt = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-enter-rt/${w}x${h}`, violations);
    kEnterRt.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedTearId, 'nightlord_destined_fissure');

    // Enter again on already-selected tear toggles selection off
    const kEnterRtOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `bs-k-enter-rt-off/${w}x${h}`,
      violations,
    );
    kEnterRtOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedTearId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: dominion, firmament, atlas -> round-trip to bastion
    ui.focusOn('bs.tab.dominion');
    const kTabDominion = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-tab-dm/${w}x${h}`, violations);
    kTabDominion.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'dominion');

    harness.state.standingMode = 'bastion';
    ui.focusOn('bs.tab.firmament');
    const kTabFirmament = auditBookSpread(harness.buildView(), ui, w, h, `bs-k-tab-fm/${w}x${h}`, violations);
    kTabFirmament.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'firmament');

    harness.state.standingMode = 'bastion';
    const bsRound = auditBookSpread(harness.buildView(), ui, w, h, `bs-round/${w}x${h}`, violations);
    activateNode(bsRound.nodes.find((n) => n.id === 'bs.tab.dominion')!.node);
    assert.equal(harness.state.standingMode, 'dominion');
    activateNode(bsRound.nodes.find((n) => n.id === 'bs.tab.firmament')!.node);
    assert.equal(harness.state.standingMode, 'firmament');
    activateNode(bsRound.nodes.find((n) => n.id === 'bs.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.bastion')!.node);
    assert.equal(
      harness.state.standingMode,
      'bastion',
      `${w}x${h}: jr.atlas.bastion round-trips back to bastion`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Bastion navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:bs_* Catalog Coverage
// ============================================================================

test('all ui.books:bs_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedBsKeys = [
    'ui.books:bs_tab',
    'ui.books:bs_left_title',
    'ui.books:bs_right_title',
    'ui.books:bs_gf_all',
    'ui.books:bs_gf_unsealed',
    'ui.books:bs_gf_locked',
    'ui.books:bs_gt_short',
    'ui.books:bs_gt_tally',
    'ui.books:bs_gt_open',
    'ui.books:bs_gt_locked',
    'ui.books:bs_gt_sel',
    'ui.books:bs_gt_pick',
    'ui.books:bs_gt_span',
    'ui.books:bs_gt_empty',
    'ui.books:bs_gt_n.dawn_triumphal_arch',
    'ui.books:bs_gt_n.frost_iron_portcullis',
    'ui.books:bs_gt_n.tempest_aether_pylon_gate',
    'ui.books:bs_gt_n.nightlord_obsidian_gate',
    'ui.books:bs_gt_r.dawn_triumphal_arch',
    'ui.books:bs_gt_r.frost_iron_portcullis',
    'ui.books:bs_gt_r.tempest_aether_pylon_gate',
    'ui.books:bs_gt_r.nightlord_obsidian_gate',
    'ui.books:bs_gt_c.dawn_triumphal_arch',
    'ui.books:bs_gt_c.frost_iron_portcullis',
    'ui.books:bs_gt_c.tempest_aether_pylon_gate',
    'ui.books:bs_gt_c.nightlord_obsidian_gate',
    'ui.books:bs_rf_all',
    'ui.books:bs_rf_solar',
    'ui.books:bs_rf_frost',
    'ui.books:bs_rf_storm',
    'ui.books:bs_rf_void',
    'ui.books:bs_rt_tally',
    'ui.books:bs_rt_len',
    'ui.books:bs_rt_empty',
    'ui.books:bs_rt_n.solar_corona_rent',
    'ui.books:bs_rt_n.glacial_mirror_fracture',
    'ui.books:bs_rt_n.tempest_void_slipstream',
    'ui.books:bs_rt_n.nightlord_destined_fissure',
    'ui.books:bs_rt_t.solar_corona_rent',
    'ui.books:bs_rt_t.glacial_mirror_fracture',
    'ui.books:bs_rt_t.tempest_void_slipstream',
    'ui.books:bs_rt_t.nightlord_destined_fissure',
    'ui.books:bs_rt_s.solar_corona_rent',
    'ui.books:bs_rt_s.glacial_mirror_fracture',
    'ui.books:bs_rt_s.tempest_void_slipstream',
    'ui.books:bs_rt_s.nightlord_destined_fissure',
    'ui.books:bs_rt_e.solar_corona_rent',
    'ui.books:bs_rt_e.glacial_mirror_fracture',
    'ui.books:bs_rt_e.tempest_void_slipstream',
    'ui.books:bs_rt_e.nightlord_destined_fissure',
  ] as const;

  // Verify every ui.books:bs_* key present in the catalog is covered and audited
  const catalogBsKeys = textIds().filter((id) => id.startsWith('ui.books:bs_'));
  assert.ok(catalogBsKeys.length >= expectedBsKeys.length, 'catalog includes all ui.books:bs_* keys');

  const allAuditKeys = Array.from(new Set([...expectedBsKeys, ...catalogBsKeys]));
  const sampleSlots = { n: 4, m: '7.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertBastionPixelFontSafe(resolved, key, TEXT);
    assertBastionPixelFontSafe(resolved, key, SMALL);
  }
});
