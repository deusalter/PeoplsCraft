// Milestone C35 QA Tests:
// 1. clockTowersModel & astralChainsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Clock-Towers:
//    dawn_horologium_tower, glacial_pendulum_spire, tempest_gearwork_belfry, nightlord_hourglass_monolith;
//    exact chime radii 24m, 20m, 26m, 22m; all 4 Astral Binding-Chains:
//    solar_oath_shackles, glacial_rime_fetters, tempest_arc_tethers, nightlord_destined_chains;
//    exact chain reach 6m, 5.5m, 6.5m, 7m; exact lock durations 4s, 4.5s, 3.5s, 5s;
//    exact elements solar, frost, storm, void).
// 2. Chronicle 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 chiming, 4/4 mastered, focused tower + focused chain), starter empty
//    filter (chiming when 0/4 + solar filter), endgame empty filter (stilled when 4/4 + void filter),
//    measure-based fit checks, horizontal gap >= 2px between right heading ("Bind Chains") and
//    ch.right.tally, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    ch.* nodes (ch.tab.*, ch.tf.*, ch.tw.*, ch.cf.*, ch.cn.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.chronicle
//    (CHIME) with zero overlap/truncation, switches to 'chronicle', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across tower filters, towers, elemental
//    chain filters, astral chains (select/toggle), and tab jumps (atlas / bastion / wellspring)
//    across all 4 viewports.
// 4. Pixel-font safety & complete ui.books:ch_* catalog coverage:
//    every ch_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  ASTRAL_CHAIN_KEYS,
  type AstralChainKey,
  CHAIN_FILTER_KEYS,
  CLOCK_TOWER_KEYS,
  type ChainFilterKey,
  type ChronicleSpreadView,
  type ChronicleWords,
  type ClockTowerKey,
  TOWER_FILTER_KEYS,
  type TowerFilterKey,
  chronicleFocusId,
  chronicleLeftPage,
  chroniclePages,
  chronicleRightFocusId,
  chronicleRightPage,
} from '../../src/ui/kit/screens/books/chronicle';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  ASTRAL_CHAIN_IDS,
  type AstralChainId,
  type AstralChainsModel,
  CHAIN_ELEMENT_FILTERS,
  CLOCK_TOWER_IDS,
  type ChainElementFilter,
  type ClockTowerId,
  type ClockTowersModel,
  TOWER_FILTERS,
  type TowerFilter,
  astralChainsModel,
  clockTowersModel,
  getTowersChainsRev,
  getTowersChainsState,
  normalizeAstralChainId,
  normalizeChainElementFilter,
  normalizeClockTowerId,
  normalizeTowerFilter,
  resetTowersChainsState,
  selectAstralChain,
  selectClockTower,
  setChainElementFilter,
  setTowerFilter,
} from '../../src/ui/models/towersChainsGuide';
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
 * Strict pixel-font safety check for Clock-Towers & Astral Binding-Chains display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (chronicle.ts folds macrons via NFD).
 */
function assertChroniclePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedTowerId',
  'elementFilter',
  'selectedChainId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertChroniclePixelFontSafe(value, path, TEXT);
      assertChroniclePixelFontSafe(value, path, SMALL);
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
  'jr.atlas.chronicle',
  'jr.atlas.g.',
  'ch.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('ch.'))) {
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
// 1. clockTowersModel & astralChainsModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('clockTowersModel & astralChainsModel cover fresh state, exact chime radii, reach, lock durations & elements, alias normalization, chiming/stilled & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetTowersChainsState();

  assert.deepEqual([...CLOCK_TOWER_IDS], [
    'dawn_horologium_tower',
    'glacial_pendulum_spire',
    'tempest_gearwork_belfry',
    'nightlord_hourglass_monolith',
  ]);
  assert.deepEqual([...CLOCK_TOWER_KEYS], [...CLOCK_TOWER_IDS]);
  assert.deepEqual([...TOWER_FILTERS], ['all', 'chiming', 'stilled']);
  assert.deepEqual([...TOWER_FILTER_KEYS], [...TOWER_FILTERS]);

  assert.deepEqual([...ASTRAL_CHAIN_IDS], [
    'solar_oath_shackles',
    'glacial_rime_fetters',
    'tempest_arc_tethers',
    'nightlord_destined_chains',
  ]);
  assert.deepEqual([...ASTRAL_CHAIN_KEYS], [...ASTRAL_CHAIN_IDS]);
  assert.deepEqual([...CHAIN_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...CHAIN_FILTER_KEYS], [...CHAIN_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 chiming towers & 0/4 mastered chains + exact stats
  const freshTowers: ClockTowersModel = clockTowersModel({});
  assert.equal(freshTowers.filter, 'all');
  assert.equal(freshTowers.all.length, 4);
  assert.equal(freshTowers.entries.length, 4);
  assert.equal(freshTowers.chimingCount, 0);
  assert.equal(freshTowers.totalCount, 4);
  assert.equal(freshTowers.shortTally, tx('ui.books:ch_tw_short', { n: 0 }) || '0/4');
  assert.equal(freshTowers.tallyText, tx('ui.books:ch_tw_tally', { n: 0 }) || '0/4 chiming');
  assert.equal(freshTowers.selectedTowerId, null);

  const expectedTowers: readonly [ClockTowerId, number, string][] = [
    ['dawn_horologium_tower', 24, '24m'],
    ['glacial_pendulum_spire', 20, '20m'],
    ['tempest_gearwork_belfry', 26, '26m'],
    ['nightlord_hourglass_monolith', 22, '22m'],
  ];
  for (let i = 0; i < expectedTowers.length; i++) {
    const [id, chimeRadiusM, chimeText] = expectedTowers[i];
    const tw = freshTowers.all[i];
    assert.equal(tw.id, id);
    assert.equal(tw.chimeRadiusM, chimeRadiusM);
    assert.equal(tw.chimeText, chimeText);
    assert.equal(tw.chiming, false);
    assert.equal(tw.selected, false);
    assert.equal(tw.statusLabel, tx('ui.books:ch_tw_still') || 'Stilled');
    assert.equal(tw.actionLabel, tx('ui.books:ch_tw_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshTowers, 'clockTowersModel(fresh)');

  const freshChains: AstralChainsModel = astralChainsModel({});
  assert.equal(freshChains.elementFilter, 'all');
  assert.equal(freshChains.all.length, 4);
  assert.equal(freshChains.entries.length, 4);
  assert.equal(freshChains.masteredCount, 0);
  assert.equal(freshChains.totalCount, 4);
  assert.equal(freshChains.tallyText, tx('ui.books:ch_cn_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshChains.selectedChainId, null);

  const expectedChains: readonly [
    AstralChainId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
    number,
    string,
  ][] = [
    ['solar_oath_shackles', 'solar', 6, '6m', 4, '4s'],
    ['glacial_rime_fetters', 'frost', 5.5, '5.5m', 4.5, '4.5s'],
    ['tempest_arc_tethers', 'storm', 6.5, '6.5m', 3.5, '3.5s'],
    ['nightlord_destined_chains', 'void', 7, '7m', 5, '5s'],
  ];
  for (let i = 0; i < expectedChains.length; i++) {
    const [id, element, reachM, reachText, lockSec, lockText] = expectedChains[i];
    const entry = freshChains.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.reachM, reachM);
    assert.equal(entry.reachText, reachText);
    assert.equal(entry.lockSec, lockSec);
    assert.equal(entry.lockText, lockText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshChains, 'astralChainsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const towerAliases: readonly [string | null | undefined, ClockTowerId | null][] = [
    ['dawn_horologium_tower', 'dawn_horologium_tower'],
    ['dawn_horologium', 'dawn_horologium_tower'],
    ['dawn_tower', 'dawn_horologium_tower'],
    ['horologium_tower', 'dawn_horologium_tower'],
    ['clock_tower', 'dawn_horologium_tower'],
    ['solar_tower', 'dawn_horologium_tower'],
    ['sun_tower', 'dawn_horologium_tower'],
    ['dawn', 'dawn_horologium_tower'],
    ['horologium', 'dawn_horologium_tower'],
    ['luminarch', 'dawn_horologium_tower'],
    ['  DAWN-HOROLOGIUM  ', 'dawn_horologium_tower'],
    ['glacial_pendulum_spire', 'glacial_pendulum_spire'],
    ['glacial_pendulum', 'glacial_pendulum_spire'],
    ['glacial_spire', 'glacial_pendulum_spire'],
    ['pendulum_spire', 'glacial_pendulum_spire'],
    ['frost_tower', 'glacial_pendulum_spire'],
    ['frost_spire', 'glacial_pendulum_spire'],
    ['glacial_tower', 'glacial_pendulum_spire'],
    ['pendulum', 'glacial_pendulum_spire'],
    ['spire', 'glacial_pendulum_spire'],
    ['glacies', 'glacial_pendulum_spire'],
    ['  Frost Spire ', 'glacial_pendulum_spire'],
    ['tempest_gearwork_belfry', 'tempest_gearwork_belfry'],
    ['tempest_gearwork', 'tempest_gearwork_belfry'],
    ['tempest_belfry', 'tempest_gearwork_belfry'],
    ['gearwork_belfry', 'tempest_gearwork_belfry'],
    ['storm_tower', 'tempest_gearwork_belfry'],
    ['storm_belfry', 'tempest_gearwork_belfry'],
    ['tempest_tower', 'tempest_gearwork_belfry'],
    ['gearwork', 'tempest_gearwork_belfry'],
    ['belfry', 'tempest_gearwork_belfry'],
    ['  STORM-BELFRY  ', 'tempest_gearwork_belfry'],
    ['nightlord_hourglass_monolith', 'nightlord_hourglass_monolith'],
    ['nightlord_hourglass', 'nightlord_hourglass_monolith'],
    ['nightlord_monolith', 'nightlord_hourglass_monolith'],
    ['hourglass_monolith', 'nightlord_hourglass_monolith'],
    ['void_tower', 'nightlord_hourglass_monolith'],
    ['void_monolith', 'nightlord_hourglass_monolith'],
    ['eclipse_monolith', 'nightlord_hourglass_monolith'],
    ['nightlord_tower', 'nightlord_hourglass_monolith'],
    ['hourglass', 'nightlord_hourglass_monolith'],
    ['monolith', 'nightlord_hourglass_monolith'],
    ['kalanasa', 'nightlord_hourglass_monolith'],
    ['  Void Monolith ', 'nightlord_hourglass_monolith'],
    ['', null],
    ['   ', null],
    ['unknown_tower', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of towerAliases) {
    assert.equal(
      normalizeClockTowerId(raw),
      expected,
      `normalizeClockTowerId(${JSON.stringify(raw)})`,
    );
  }

  const towerFilterAliases: readonly [string | null | undefined, TowerFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['chiming', 'chiming'],
    ['active', 'chiming'],
    ['ringing', 'chiming'],
    ['tolling', 'chiming'],
    ['lit', 'chiming'],
    ['awake', 'chiming'],
    ['ready', 'chiming'],
    ['  CHIMING  ', 'chiming'],
    ['stilled', 'stilled'],
    ['silent', 'stilled'],
    ['idle', 'stilled'],
    ['dormant', 'stilled'],
    ['stopped', 'stilled'],
    ['inactive', 'stilled'],
    ['quiet', 'stilled'],
    ['pending', 'stilled'],
    ['  SILENT  ', 'stilled'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of towerFilterAliases) {
    assert.equal(
      normalizeTowerFilter(raw),
      expected,
      `normalizeTowerFilter(${JSON.stringify(raw)})`,
    );
  }

  const chainAliases: readonly [string | null | undefined, AstralChainId | null][] = [
    ['solar_oath_shackles', 'solar_oath_shackles'],
    ['solar_oath', 'solar_oath_shackles'],
    ['solar_shackles', 'solar_oath_shackles'],
    ['oath_shackles', 'solar_oath_shackles'],
    ['solar_chain', 'solar_oath_shackles'],
    ['solar_chains', 'solar_oath_shackles'],
    ['sun_shackles', 'solar_oath_shackles'],
    ['oath', 'solar_oath_shackles'],
    ['shackles', 'solar_oath_shackles'],
    ['luminarch', 'solar_oath_shackles'],
    ['  SOLAR-SHACKLES  ', 'solar_oath_shackles'],
    ['glacial_rime_fetters', 'glacial_rime_fetters'],
    ['glacial_rime', 'glacial_rime_fetters'],
    ['glacial_fetters', 'glacial_rime_fetters'],
    ['rime_fetters', 'glacial_rime_fetters'],
    ['frost_fetters', 'glacial_rime_fetters'],
    ['frost_chain', 'glacial_rime_fetters'],
    ['frost_chains', 'glacial_rime_fetters'],
    ['glacial_chains', 'glacial_rime_fetters'],
    ['rime', 'glacial_rime_fetters'],
    ['fetters', 'glacial_rime_fetters'],
    ['glacies', 'glacial_rime_fetters'],
    ['  Frost Fetters ', 'glacial_rime_fetters'],
    ['tempest_arc_tethers', 'tempest_arc_tethers'],
    ['tempest_arc', 'tempest_arc_tethers'],
    ['tempest_tethers', 'tempest_arc_tethers'],
    ['arc_tethers', 'tempest_arc_tethers'],
    ['storm_tethers', 'tempest_arc_tethers'],
    ['storm_chain', 'tempest_arc_tethers'],
    ['storm_chains', 'tempest_arc_tethers'],
    ['tempest_chains', 'tempest_arc_tethers'],
    ['tethers', 'tempest_arc_tethers'],
    ['arc', 'tempest_arc_tethers'],
    ['  STORM-TETHERS  ', 'tempest_arc_tethers'],
    ['nightlord_destined_chains', 'nightlord_destined_chains'],
    ['nightlord_destined', 'nightlord_destined_chains'],
    ['nightlord_chains', 'nightlord_destined_chains'],
    ['destined_chains', 'nightlord_destined_chains'],
    ['void_chains', 'nightlord_destined_chains'],
    ['void_chain', 'nightlord_destined_chains'],
    ['eclipse_chains', 'nightlord_destined_chains'],
    ['destined', 'nightlord_destined_chains'],
    ['chains', 'nightlord_destined_chains'],
    ['kalanasa', 'nightlord_destined_chains'],
    ['  Void Chains ', 'nightlord_destined_chains'],
    ['', null],
    ['   ', null],
    ['unknown_chain', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of chainAliases) {
    assert.equal(
      normalizeAstralChainId(raw),
      expected,
      `normalizeAstralChainId(${JSON.stringify(raw)})`,
    );
  }

  const chainFilterAliases: readonly [string | null | undefined, ChainElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['dawn', 'solar'],
    ['oath', 'solar'],
    ['shackles', 'solar'],
    ['radiant', 'solar'],
    ['  OATH  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['rime', 'frost'],
    ['fetters', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['arc', 'storm'],
    ['tethers', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['gale', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['destined', 'void'],
    ['chains', 'void'],
    ['  DESTINED  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of chainFilterAliases) {
    assert.equal(
      normalizeChainElementFilter(raw),
      expected,
      `normalizeChainElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Chiming/stilled filtering (all, chiming, stilled) + empty filter states & progression sources
  const emptyChiming = clockTowersModel({ flags: new Set(), filter: 'chiming' });
  assert.equal(emptyChiming.filter, 'chiming');
  assert.equal(emptyChiming.all.length, 4);
  assert.equal(emptyChiming.entries.length, 0, 'chiming filter returns 0 entries at 0/4 chiming');
  assert.equal(emptyChiming.chimingCount, 0);

  const allStilled = clockTowersModel({ flags: new Set(), filter: 'stilled' });
  assert.equal(allStilled.entries.length, 4, 'stilled filter returns all 4 at 0/4 chiming');

  // Partial 2/4 via boss/domain flags
  const midChiming = clockTowersModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'chiming',
    selectedTowerId: 'tempest_gearwork_belfry',
  });
  assert.equal(midChiming.chimingCount, 2);
  assert.equal(midChiming.shortTally, '2/4');
  assert.deepEqual(
    midChiming.entries.map((tw) => tw.id),
    ['dawn_horologium_tower', 'tempest_gearwork_belfry'],
  );
  assert.equal(midChiming.entries[1].selected, true);
  assert.equal(midChiming.entries[1].actionLabel, tx('ui.books:ch_tw_sel') || 'Focused');
  assert.equal(midChiming.entries[1].statusLabel, tx('ui.books:ch_tw_chime') || 'Chiming');

  const midStilled = clockTowersModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'stilled',
  });
  assert.deepEqual(
    midStilled.entries.map((tw) => tw.id),
    ['glacial_pendulum_spire', 'nightlord_hourglass_monolith'],
  );

  // Explicit chimingIds alias resolution
  const aliasChiming = clockTowersModel({
    chimingIds: ['horologium', 'hourglass'],
  });
  assert.equal(aliasChiming.chimingCount, 2);
  assert.deepEqual(
    aliasChiming.all.map((tw) => tw.chiming),
    [true, false, false, true],
  );

  // Full 4/4 via tower:all -> stilled filter empty
  const fullTowers = clockTowersModel({
    flags: new Set(['tower:all']),
    selectedTowerId: 'nightlord_hourglass_monolith',
  });
  assert.equal(fullTowers.chimingCount, 4);
  assert.equal(fullTowers.shortTally, '4/4');
  assert.equal(fullTowers.tallyText, tx('ui.books:ch_tw_tally', { n: 4 }) || '4/4 chiming');
  assert.ok(fullTowers.all.every((tw) => tw.chiming));
  assert.equal(fullTowers.all[3].selected, true);
  assertAllDisplayStringsSafe(fullTowers, 'clockTowersModel(full)');

  const fullStilledEmpty = clockTowersModel({
    flags: new Set(['tower:all']),
    filter: 'stilled',
  });
  assert.equal(fullStilledEmpty.entries.length, 0, 'stilled filter returns 0 entries at 4/4 chiming');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<ChainElementFilter, readonly AstralChainId[]>> = {
    all: ASTRAL_CHAIN_IDS,
    solar: ['solar_oath_shackles'],
    frost: ['glacial_rime_fetters'],
    storm: ['tempest_arc_tethers'],
    void: ['nightlord_destined_chains'],
  };
  for (const el of CHAIN_ELEMENT_FILTERS) {
    const cn = astralChainsModel({
      flags: new Set(['chain:all']),
      elementFilter: el,
    });
    assert.equal(cn.elementFilter, el);
    assert.equal(cn.all.length, 4);
    assert.equal(cn.masteredCount, 4);
    assert.deepEqual(
      cn.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching astral chain(s)`,
    );
    assertAllDisplayStringsSafe(cn, `astralChainsModel(filter:${el})`);
  }

  // Partial chain mastery via boss flags and masteredIds aliases
  const midChains = astralChainsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedChainId: 'glacial_rime_fetters',
  });
  assert.equal(midChains.masteredCount, 2);
  assert.equal(midChains.tallyText, tx('ui.books:ch_cn_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midChains.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midChains.all[1].selected, true);

  const aliasChains = astralChainsModel({
    masteredIds: ['tethers', 'kalanasa'],
  });
  assert.equal(aliasChains.masteredCount, 2);
  assert.deepEqual(
    aliasChains.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const tfLog: TowerFilter[] = [];
  const twLog: ClockTowerId[] = [];
  const cfLog: ChainElementFilter[] = [];
  const cnLog: AstralChainId[] = [];
  const revBeforeCustom = getTowersChainsRev();

  const customTowers = clockTowersModel({
    filter: 'chiming',
    selectedTowerId: 'tempest_gearwork_belfry',
    onFilter: (f) => tfLog.push(f),
    onSelectTower: (id) => twLog.push(id),
  });
  customTowers.onFilter('stilled');
  customTowers.onSelectTower('nightlord_hourglass_monolith');

  const customChains = astralChainsModel({
    elementFilter: 'storm',
    selectedChainId: 'tempest_arc_tethers',
    onElementFilter: (el) => cfLog.push(el),
    onSelectChain: (id) => cnLog.push(id),
  });
  customChains.onElementFilter('void');
  customChains.onSelectChain('nightlord_destined_chains');

  assert.deepEqual(tfLog, ['stilled']);
  assert.deepEqual(twLog, ['nightlord_hourglass_monolith']);
  assert.deepEqual(cfLog, ['void']);
  assert.deepEqual(cnLog, ['nightlord_destined_chains']);
  assert.equal(
    getTowersChainsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setTowerFilter, selectClockTower toggle on/off,
  //     setChainElementFilter, selectAstralChain toggle on/off, getTowersChainsRev bumps,
  //     resetTowersChainsState
  resetTowersChainsState();
  let rev = getTowersChainsRev();
  assert.deepEqual(getTowersChainsState(), {
    towerFilter: 'all',
    selectedTowerId: null,
    chainFilter: 'all',
    selectedChainId: null,
  });

  setTowerFilter('all');
  assert.equal(getTowersChainsRev(), rev, 'setting identical towerFilter is a no-op');
  setTowerFilter('chiming');
  assert.equal(getTowersChainsRev(), ++rev, 'setTowerFilter bumps rev');
  assert.equal(getTowersChainsState().towerFilter, 'chiming');

  selectClockTower('dawn_horologium_tower');
  assert.equal(getTowersChainsRev(), ++rev, 'selectClockTower selects and bumps rev');
  assert.equal(getTowersChainsState().selectedTowerId, 'dawn_horologium_tower');

  // Toggle off when selecting the already-selected clock-tower
  selectClockTower('dawn_horologium_tower');
  assert.equal(
    getTowersChainsRev(),
    ++rev,
    'selectClockTower toggles off when re-selected',
  );
  assert.equal(getTowersChainsState().selectedTowerId, null);

  selectClockTower(null);
  assert.equal(
    getTowersChainsRev(),
    rev,
    'selectClockTower(null) when already null is idempotent',
  );

  selectClockTower('tempest_gearwork_belfry');
  assert.equal(getTowersChainsRev(), ++rev);
  selectClockTower(null);
  assert.equal(
    getTowersChainsRev(),
    ++rev,
    'selectClockTower(null) clears active selection',
  );
  assert.equal(getTowersChainsState().selectedTowerId, null);

  setChainElementFilter('all');
  assert.equal(getTowersChainsRev(), rev, 'setting identical chainFilter is a no-op');
  setChainElementFilter('frost');
  assert.equal(getTowersChainsRev(), ++rev, 'setChainElementFilter bumps rev');
  assert.equal(getTowersChainsState().chainFilter, 'frost');

  selectAstralChain('nightlord_destined_chains');
  assert.equal(getTowersChainsRev(), ++rev, 'selectAstralChain selects and bumps rev');
  assert.equal(getTowersChainsState().selectedChainId, 'nightlord_destined_chains');

  // Toggle off when selecting the already-selected astral chain
  selectAstralChain('nightlord_destined_chains');
  assert.equal(
    getTowersChainsRev(),
    ++rev,
    'selectAstralChain toggles off when re-selected',
  );
  assert.equal(getTowersChainsState().selectedChainId, null);

  selectAstralChain(null);
  assert.equal(
    getTowersChainsRev(),
    rev,
    'selectAstralChain(null) when already null is idempotent',
  );

  selectAstralChain('solar_oath_shackles');
  assert.equal(getTowersChainsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeTowers = clockTowersModel();
  assert.equal(storeTowers.filter, 'chiming');
  storeTowers.onFilter('stilled');
  assert.equal(getTowersChainsRev(), ++rev);
  storeTowers.onSelectTower('nightlord_hourglass_monolith');
  assert.equal(getTowersChainsRev(), ++rev);
  assert.equal(getTowersChainsState().selectedTowerId, 'nightlord_hourglass_monolith');

  const storeChains = astralChainsModel();
  assert.equal(storeChains.elementFilter, 'frost');
  assert.equal(storeChains.selectedChainId, 'solar_oath_shackles');
  storeChains.onElementFilter('void');
  assert.equal(getTowersChainsRev(), ++rev);
  storeChains.onSelectChain('tempest_arc_tethers');
  assert.equal(getTowersChainsRev(), ++rev);
  assert.equal(getTowersChainsState().selectedChainId, 'tempest_arc_tethers');

  resetTowersChainsState();
  assert.equal(getTowersChainsRev(), ++rev, 'resetTowersChainsState bumps rev when dirty');
  assert.deepEqual(getTowersChainsState(), {
    towerFilter: 'all',
    selectedTowerId: null,
    chainFilter: 'all',
    selectedChainId: null,
  });
  resetTowersChainsState();
  assert.equal(getTowersChainsRev(), rev, 'second resetTowersChainsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Chronicle Interactive Harness for Tests 2 & 3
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

const CHRONICLE_WORDS: ChronicleWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  bastionTab: tx('ui.books:bs_tab') || 'GATES',
  wellspringTab: tx('ui.books:ws_tab') || 'WELLS',
  chronicleTab: tx('ui.books:ch_tab') || 'CHIME',
  leftTitle: tx('ui.books:ch_left_title') || 'Clock Towers',
  rightTitle: tx('ui.books:ch_right_title') || 'Bind Chains',
  towerFilters: {
    all: tx('ui.books:ch_tf_all') || 'ALL',
    chiming: tx('ui.books:ch_tf_chiming') || 'CHIMING',
    stilled: tx('ui.books:ch_tf_stilled') || 'STILLED',
  },
  chainFilters: {
    all: tx('ui.books:ch_cf_all') || 'ALL',
    solar: tx('ui.books:ch_cf_solar') || 'SOLAR',
    frost: tx('ui.books:ch_cf_frost') || 'FROST',
    storm: tx('ui.books:ch_cf_storm') || 'STORM',
    void: tx('ui.books:ch_cf_void') || 'VOID',
  },
  emptyTower: tx('ui.books:ch_tw_empty') || 'No towers in this filter',
  emptyChain: tx('ui.books:ch_cn_empty') || 'No chains in this element',
};

function createInteractiveChronicleJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  chimingIds?: readonly string[];
  masteredIds?: readonly string[];
  towerFilter?: TowerFilterKey;
  selectedTowerId?: ClockTowerKey | null;
  chainFilter?: ChainFilterKey;
  selectedChainId?: AstralChainKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    towerFilter: (opts.towerFilter ?? 'all') as TowerFilterKey,
    selectedTowerId:
      opts.selectedTowerId !== undefined
        ? opts.selectedTowerId
        : (null as ClockTowerKey | null),
    chainFilter: (opts.chainFilter ?? 'all') as ChainFilterKey,
    selectedChainId:
      opts.selectedChainId !== undefined
        ? opts.selectedChainId
        : (null as AstralChainKey | null),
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

    const tm = clockTowersModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      chimingIds: opts.chimingIds,
      filter: state.towerFilter,
      selectedTowerId: state.selectedTowerId,
      onFilter: (f) => {
        state.towerFilter = f;
      },
      onSelectTower: (id) => {
        state.selectedTowerId =
          opts.toggleSelection && state.selectedTowerId === id ? null : id;
      },
    });

    const cm = astralChainsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.chainFilter,
      selectedChainId: state.selectedChainId,
      onElementFilter: (el) => {
        state.chainFilter = el;
      },
      onSelectChain: (id) => {
        state.selectedChainId =
          opts.toggleSelection && state.selectedChainId === id ? null : id;
      },
    });

    const chronicle: ChronicleSpreadView = {
      towerFilter: tm.filter,
      towers: tm.entries.map((tw) => ({
        id: tw.id,
        name: tw.name,
        plazaLabel: tw.plazaLabel,
        chimeRadiusM: tw.chimeRadiusM,
        chimeText: tw.chimeText,
        craftSummary: tw.craftSummary,
        chiming: tw.chiming,
        statusLabel: tw.statusLabel,
        selected: tw.selected,
        actionLabel: tw.actionLabel,
        accent: tw.accent,
      })),
      towerShortTally: tm.shortTally,
      towerTally: tm.tallyText,
      selectedTowerId: tm.selectedTowerId,
      chainFilter: cm.elementFilter,
      chains: cm.entries.map((cn) => ({
        id: cn.id,
        element: cn.element,
        name: cn.name,
        reachM: cn.reachM,
        reachText: cn.reachText,
        lockSec: cn.lockSec,
        lockText: cn.lockText,
        bindTag: cn.bindTag,
        linkSummary: cn.linkSummary,
        sealSummary: cn.sealSummary,
        mastered: cn.mastered,
        selected: cn.selected,
        accent: cn.accent,
      })),
      chainTally: cm.tallyText,
      selectedChainId: cm.selectedChainId,
      words: CHRONICLE_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onBastionMode: () => {
        state.standingMode = 'bastion';
      },
      onWellspringMode: () => {
        state.standingMode = 'wellspring';
      },
      onTowerFilter: (f) => tm.onFilter(f),
      onSelectTower: (id) => tm.onSelectTower(id),
      onChainFilter: (el) => cm.onElementFilter(el),
      onSelectChain: (id) => cm.onSelectChain(id),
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
      chronicle,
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
// 2. Chronicle 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('chronicle 2-page spread renders endgame (4/4 chiming, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof chroniclePages, 'function');
  assert.equal(typeof chronicleLeftPage, 'function');
  assert.equal(typeof chronicleRightPage, 'function');
  assert.equal(typeof chronicleFocusId, 'function');
  assert.equal(typeof chronicleRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(CHRONICLE_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(CHRONICLE_WORDS.bastionTab, SMALL) <= 26, 'bastionTab (GATES) fits 30px pill');
  assert.ok(measure(CHRONICLE_WORDS.wellspringTab, SMALL) <= 26, 'wellspringTab (WELLS) fits 30px pill');
  assert.ok(measure(CHRONICLE_WORDS.chronicleTab, SMALL) <= 28, 'chronicleTab (CHIME) fits 32px pill');
  assert.ok(measure(CHRONICLE_WORDS.towerFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(CHRONICLE_WORDS.towerFilters.chiming, SMALL) <= 30, 'CHIMING fits 34px chip');
  assert.ok(measure(CHRONICLE_WORDS.towerFilters.stilled, SMALL) <= 30, 'STILLED fits 34px chip');
  assert.ok(measure(CHRONICLE_WORDS.chainFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(CHRONICLE_WORDS.chainFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(CHRONICLE_WORDS.chainFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(CHRONICLE_WORDS.chainFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(CHRONICLE_WORDS.chainFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 chiming + 4/4 mastered + focused tower & focused chain
    const endgameHarness = createInteractiveChronicleJournal({
      standingMode: 'chronicle',
      flags: new Set([
        'tower:all',
        'chain:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      towerFilter: 'all',
      selectedTowerId: 'nightlord_hourglass_monolith',
      chainFilter: 'all',
      selectedChainId: 'nightlord_destined_chains',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.chronicle!.towerShortTally, '4/4');
    assert.equal(
      endgameView.chronicle!.towerTally,
      tx('ui.books:ch_tw_tally', { n: 4 }) || '4/4 chiming',
    );
    assert.equal(
      endgameView.chronicle!.chainTally,
      tx('ui.books:ch_cn_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.chronicle!.towers.filter((tw) => tw.chiming).length, 4);
    assert.equal(endgameView.chronicle!.chains.filter((cn) => cn.mastered).length, 4);
    assert.equal(chronicleFocusId(endgameView.chronicle!), 'ch.tw.nightlord_hourglass_monolith');
    assert.equal(chronicleRightFocusId(endgameView.chronicle!), 'ch.cn.nightlord_destined_chains');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `chronicle-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Bind Chains") and ch.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'ch.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts ch.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before ch.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(CHRONICLE_WORDS.rightTitle, rightHeadingNode.w),
      CHRONICLE_WORDS.rightTitle,
      `${w}x${h}: right heading "${CHRONICLE_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(CHRONICLE_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'ch.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: ch.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and ch.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'ch.tab.atlas',
      'ch.tab.bastion',
      'ch.tab.wellspring',
      'ch.tab.chronicle',
      'ch.tf.all',
      'ch.tf.chiming',
      'ch.tf.stilled',
      'ch.left.tally',
      'ch.right.tally',
      'ch.cf.all',
      'ch.cf.solar',
      'ch.cf.frost',
      'ch.cf.storm',
      'ch.cf.void',
      'ch.tw.dawn_horologium_tower',
      'ch.tw.glacial_pendulum_spire',
      'ch.tw.tempest_gearwork_belfry',
      'ch.tw.nightlord_hourglass_monolith',
      'ch.cn.solar_oath_shackles',
      'ch.cn.glacial_rime_fetters',
      'ch.cn.tempest_arc_tethers',
      'ch.cn.nightlord_destined_chains',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Chronicle mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'ch.tab.chronicle' && t.text === 'CHIME'),
      `${w}x${h}: ch.tab.chronicle renders "CHIME" without truncation`,
    );

    // 2b. Starter Empty Filter: chiming when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveChronicleJournal({
      standingMode: 'chronicle',
      flags: new Set(),
      dim: 0,
      towerFilter: 'chiming',
      selectedTowerId: null,
      chainFilter: 'solar',
      selectedChainId: 'solar_oath_shackles',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.chronicle!.towerShortTally, '0/4');
    assert.equal(starterEmptyView.chronicle!.towers.length, 0);
    assert.deepEqual(
      starterEmptyView.chronicle!.chains.map((cn) => cn.id),
      ['solar_oath_shackles'],
    );
    assert.equal(chronicleFocusId(starterEmptyView.chronicle!), 'ch.tf.chiming');
    assert.equal(chronicleRightFocusId(starterEmptyView.chronicle!), 'ch.cn.solar_oath_shackles');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `chronicle-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ch.tw.empty'),
      `${w}x${h}: chiming filter at 0/4 mounts ch.tw.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ch.cn.solar_oath_shackles'),
      `${w}x${h}: solar filter mounts ch.cn.solar_oath_shackles`,
    );

    // 2c. Endgame Empty Filter: stilled when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveChronicleJournal({
      standingMode: 'chronicle',
      flags: new Set(['tower:all', 'chain:all']),
      dim: 3,
      towerFilter: 'stilled',
      selectedTowerId: null,
      chainFilter: 'void',
      selectedChainId: 'nightlord_destined_chains',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.chronicle!.towers.length, 0);
    assert.deepEqual(
      endgameEmptyView.chronicle!.chains.map((cn) => cn.id),
      ['nightlord_destined_chains'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `chronicle-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ch.tw.empty'),
      `${w}x${h}: stilled filter at 4/4 mounts ch.tw.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ch.cn.nightlord_destined_chains'),
      `${w}x${h}: void filter mounts ch.cn.nightlord_destined_chains`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Chronicle 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Chronicle (CHIME) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveChronicleJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      towerFilter: 'all',
      selectedTowerId: null,
      chainFilter: 'all',
      selectedChainId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.chronicle (CHIME) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-chronicle/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.chronicle',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.chronicle' && t.text === 'CHIME'),
      `${w}x${h}: jr.atlas.chronicle renders "CHIME" with zero truncation`,
    );

    // Activate jr.atlas.chronicle -> switches to standingMode: 'chronicle'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.chronicle')!.node);
    assert.equal(
      harness.state.standingMode,
      'chronicle',
      `${w}x${h}: activating jr.atlas.chronicle enters chronicle mode`,
    );

    // 3b. Click every tower filter chip (ch.tf.chiming / stilled / all)
    for (const tfKey of ['chiming', 'stilled', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ch-pre-tf-${tfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ch.tf.${tfKey}`);
      assert.ok(chip, `${w}x${h}: tower filter chip ch.tf.${tfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.towerFilter, tfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.chronicle!.towerFilter, tfKey);
      if (tfKey === 'chiming') assert.equal(nextView.chronicle!.towers.length, 2);
      if (tfKey === 'stilled') assert.equal(nextView.chronicle!.towers.length, 2);
      if (tfKey === 'all') assert.equal(nextView.chronicle!.towers.length, 4);
      auditBookSpread(nextView, ui, w, h, `ch-tf-${tfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental astral chain filter chip (ch.cf.solar / frost / storm / void / all)
    for (const cfKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ch-pre-cf-${cfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `ch.cf.${cfKey}`);
      assert.ok(chip, `${w}x${h}: chain filter chip ch.cf.${cfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.chainFilter, cfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.chronicle!.chainFilter, cfKey);
      assert.equal(nextView.chronicle!.chains.length, cfKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `ch-cf-${cfKey}/${w}x${h}`, violations);
    }

    // 3d. Click every clock-tower card (select & toggle off)
    for (const twId of CLOCK_TOWER_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ch-pre-tw-${twId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ch.tw.${twId}`);
      assert.ok(card, `${w}x${h}: tower card ch.tw.${twId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedTowerId, twId);
      auditBookSpread(harness.buildView(), ui, w, h, `ch-tw-${twId}/${w}x${h}`, violations);
    }
    // Re-click currently focused tower to verify toggle-off
    const curTwCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ch-tw-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ch.tw.${harness.state.selectedTowerId}`)!;
    activateNode(curTwCard.node);
    assert.equal(
      harness.state.selectedTowerId,
      null,
      `${w}x${h}: re-clicking tower toggles focus off`,
    );

    // 3e. Click every astral chain card (select & toggle off)
    for (const cnId of ASTRAL_CHAIN_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `ch-pre-cn-${cnId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `ch.cn.${cnId}`);
      assert.ok(card, `${w}x${h}: chain card ch.cn.${cnId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedChainId, cnId);
      auditBookSpread(harness.buildView(), ui, w, h, `ch-cn-${cnId}/${w}x${h}`, violations);
    }
    const curCnCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ch-cn-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `ch.cn.${harness.state.selectedChainId}`)!;
    activateNode(curCnCard.node);
    assert.equal(
      harness.state.selectedChainId,
      null,
      `${w}x${h}: re-clicking astral chain toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select clock-towers 0..3 and focus ch.tw.*
    harness.state.selectedTowerId = null;
    for (let i = 0; i < CLOCK_TOWER_KEYS.length; i++) {
      const expectedTw = CLOCK_TOWER_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedTowerId, expectedTw);
      assert.equal(ui.focused(), `ch.tw.${expectedTw}`);
    }

    // Left-page focus (ch.tw.* / ch.tf.*): ArrowRight / ArrowLeft cycle tower filter chips
    ui.focusOn('ch.tf.all');
    harness.state.towerFilter = 'all';
    const kTfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-tfr1/${w}x${h}`, violations);
    kTfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.towerFilter, 'chiming');
    assert.equal(ui.focused(), 'ch.tf.chiming');

    const kTfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-tfr2/${w}x${h}`, violations);
    kTfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.towerFilter, 'stilled');
    assert.equal(ui.focused(), 'ch.tf.stilled');

    const kTfLeft = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-tfl1/${w}x${h}`, violations);
    kTfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.towerFilter, 'chiming');
    assert.equal(ui.focused(), 'ch.tf.chiming');

    // Enter on focused ch.tf.all restores 'all'
    ui.focusOn('ch.tf.all');
    const kEnterTf = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-enter-tf/${w}x${h}`, violations);
    kEnterTf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.towerFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through towers & Enter selects focused tower
    harness.state.selectedTowerId = 'dawn_horologium_tower';
    ui.focusOn('ch.tw.dawn_horologium_tower');
    const kTwDn = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-twdn/${w}x${h}`, violations);
    kTwDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedTowerId, 'glacial_pendulum_spire');
    assert.equal(ui.focused(), 'ch.tw.glacial_pendulum_spire');

    const kTwUp = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-twup/${w}x${h}`, violations);
    kTwUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedTowerId, 'dawn_horologium_tower');
    assert.equal(ui.focused(), 'ch.tw.dawn_horologium_tower');

    // Enter on focused ch.tw.tempest_gearwork_belfry selects it
    ui.focusOn('ch.tw.tempest_gearwork_belfry');
    const kEnterTw = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-enter-tw/${w}x${h}`, violations);
    kEnterTw.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedTowerId, 'tempest_gearwork_belfry');

    // Right-page focus (ch.cf.* / ch.cn.*): ArrowRight / ArrowLeft cycle elemental chain filters
    ui.focusOn('ch.cf.all');
    harness.state.chainFilter = 'all';
    const kCfR1 = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-cfr1/${w}x${h}`, violations);
    kCfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.chainFilter, 'solar');
    assert.equal(ui.focused(), 'ch.cf.solar');

    const kCfR2 = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-cfr2/${w}x${h}`, violations);
    kCfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.chainFilter, 'frost');
    assert.equal(ui.focused(), 'ch.cf.frost');

    const kCfL1 = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-cfl1/${w}x${h}`, violations);
    kCfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.chainFilter, 'solar');

    // Enter on focused ch.cf.all restores 'all'
    ui.focusOn('ch.cf.all');
    const kEnterCf = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-enter-cf/${w}x${h}`, violations);
    kEnterCf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.chainFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through astral chains & Enter selects/toggles focused chain
    harness.state.selectedChainId = 'solar_oath_shackles';
    ui.focusOn('ch.cn.solar_oath_shackles');
    const kCnDn = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-cndn/${w}x${h}`, violations);
    kCnDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedChainId, 'glacial_rime_fetters');
    assert.equal(ui.focused(), 'ch.cn.glacial_rime_fetters');

    const kCnUp = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-cnup/${w}x${h}`, violations);
    kCnUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedChainId, 'solar_oath_shackles');

    ui.focusOn('ch.cn.nightlord_destined_chains');
    const kEnterCn = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-enter-cn/${w}x${h}`, violations);
    kEnterCn.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedChainId, 'nightlord_destined_chains');

    // Enter again on already-selected chain toggles selection off
    const kEnterCnOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `ch-k-enter-cn-off/${w}x${h}`,
      violations,
    );
    kEnterCnOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedChainId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: bastion, wellspring, atlas -> round-trip to chronicle
    ui.focusOn('ch.tab.bastion');
    const kTabBastion = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-tab-bs/${w}x${h}`, violations);
    kTabBastion.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'bastion');

    harness.state.standingMode = 'chronicle';
    ui.focusOn('ch.tab.wellspring');
    const kTabWellspring = auditBookSpread(harness.buildView(), ui, w, h, `ch-k-tab-ws/${w}x${h}`, violations);
    kTabWellspring.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'wellspring');

    harness.state.standingMode = 'chronicle';
    const chRound = auditBookSpread(harness.buildView(), ui, w, h, `ch-round/${w}x${h}`, violations);
    activateNode(chRound.nodes.find((n) => n.id === 'ch.tab.bastion')!.node);
    assert.equal(harness.state.standingMode, 'bastion');
    activateNode(chRound.nodes.find((n) => n.id === 'ch.tab.wellspring')!.node);
    assert.equal(harness.state.standingMode, 'wellspring');
    activateNode(chRound.nodes.find((n) => n.id === 'ch.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.chronicle')!.node);
    assert.equal(
      harness.state.standingMode,
      'chronicle',
      `${w}x${h}: jr.atlas.chronicle round-trips back to chronicle`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Chronicle navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:ch_* Catalog Coverage
// ============================================================================

test('all ui.books:ch_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedChKeys = [
    'ui.books:ch_tab',
    'ui.books:ch_left_title',
    'ui.books:ch_right_title',
    'ui.books:ch_tf_all',
    'ui.books:ch_tf_chiming',
    'ui.books:ch_tf_stilled',
    'ui.books:ch_tw_short',
    'ui.books:ch_tw_tally',
    'ui.books:ch_tw_chime',
    'ui.books:ch_tw_still',
    'ui.books:ch_tw_sel',
    'ui.books:ch_tw_pick',
    'ui.books:ch_tw_rad',
    'ui.books:ch_tw_empty',
    'ui.books:ch_tw_n.dawn_horologium_tower',
    'ui.books:ch_tw_n.glacial_pendulum_spire',
    'ui.books:ch_tw_n.tempest_gearwork_belfry',
    'ui.books:ch_tw_n.nightlord_hourglass_monolith',
    'ui.books:ch_tw_p.dawn_horologium_tower',
    'ui.books:ch_tw_p.glacial_pendulum_spire',
    'ui.books:ch_tw_p.tempest_gearwork_belfry',
    'ui.books:ch_tw_p.nightlord_hourglass_monolith',
    'ui.books:ch_tw_c.dawn_horologium_tower',
    'ui.books:ch_tw_c.glacial_pendulum_spire',
    'ui.books:ch_tw_c.tempest_gearwork_belfry',
    'ui.books:ch_tw_c.nightlord_hourglass_monolith',
    'ui.books:ch_cf_all',
    'ui.books:ch_cf_solar',
    'ui.books:ch_cf_frost',
    'ui.books:ch_cf_storm',
    'ui.books:ch_cf_void',
    'ui.books:ch_cn_tally',
    'ui.books:ch_cn_rad',
    'ui.books:ch_cn_dur',
    'ui.books:ch_cn_empty',
    'ui.books:ch_cn_n.solar_oath_shackles',
    'ui.books:ch_cn_n.glacial_rime_fetters',
    'ui.books:ch_cn_n.tempest_arc_tethers',
    'ui.books:ch_cn_n.nightlord_destined_chains',
    'ui.books:ch_cn_t.solar_oath_shackles',
    'ui.books:ch_cn_t.glacial_rime_fetters',
    'ui.books:ch_cn_t.tempest_arc_tethers',
    'ui.books:ch_cn_t.nightlord_destined_chains',
    'ui.books:ch_cn_l.solar_oath_shackles',
    'ui.books:ch_cn_l.glacial_rime_fetters',
    'ui.books:ch_cn_l.tempest_arc_tethers',
    'ui.books:ch_cn_l.nightlord_destined_chains',
    'ui.books:ch_cn_e.solar_oath_shackles',
    'ui.books:ch_cn_e.glacial_rime_fetters',
    'ui.books:ch_cn_e.tempest_arc_tethers',
    'ui.books:ch_cn_e.nightlord_destined_chains',
  ] as const;

  // Verify every ui.books:ch_* key present in the catalog is covered and audited
  const catalogChKeys = textIds().filter((id) => id.startsWith('ui.books:ch_'));
  assert.ok(catalogChKeys.length >= expectedChKeys.length, 'catalog includes all ui.books:ch_* keys');

  const allAuditKeys = Array.from(new Set([...expectedChKeys, ...catalogChKeys]));
  const sampleSlots = { n: 4, m: '6.5', s: '4.5' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertChroniclePixelFontSafe(resolved, key, TEXT);
    assertChroniclePixelFontSafe(resolved, key, SMALL);
  }
});
