// Milestone C26 QA Tests:
// 1. guildWorkshopsModel & arcTethersModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Guild Workshops: runesmith_hearth_forge,
//    alchemist_distillery_bench, starweaver_loom_frame, void_transmuter_caldera; all 4 Arc Tethers:
//    solar_radiant_tether, glacial_frost_chain, tempest_chain_lightning, nightlord_void_siphon;
//    exact ranges 18m/14m/20m/22m, exact sources hero/boss/hero/boss, exact tiers T2/T2/T3/T4).
// 2. Atelier 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 built, 4/4 mastered, selected workshop + selected tether), filtered/empty
//    states (built with 0/4 built, blueprint with 4/4 built, solar/frost/storm/void filters),
//    measure-based fit checks, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis.
// 3. Interactive keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.atelier
//    (WORKS) with zero overlap/truncation, switches to 'atelier', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across workshop filters, workshops, tether
//    element filters, tethers, and tab jumps (atlas / vaults / sanctum) across all 4 viewports.
// 4. Pixel-font safety & complete ui.books:at_* catalog coverage:
//    every at_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
//    double-spaces, zero [ui.books:...] fallback markers, and zero tofu in TEXT and SMALL faces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasText, textIds, tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import { measure } from '../../src/ui/kit/font/measure';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import {
  ARC_TETHER_KEYS,
  type ArcTetherKey,
  type AtelierSpreadView,
  type AtelierWords,
  TETHER_FILTER_KEYS,
  type TetherFilterKey,
  WORKSHOP_FILTER_KEYS,
  WORKSHOP_KEYS,
  type WorkshopFilterKey,
  type WorkshopKey,
  atelierFocusId,
  atelierLeftPage,
  atelierPages,
  atelierRightFocusId,
  atelierRightPage,
} from '../../src/ui/kit/screens/books/atelier';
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
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';
import {
  ARC_TETHER_IDS,
  type ArcTetherId,
  type ArcTethersModel,
  type GuildWorkshopsModel,
  TETHER_ELEMENT_FILTERS,
  type TetherElementFilter,
  WORKSHOP_FILTERS,
  WORKSHOP_IDS,
  type WorkshopFilter,
  type WorkshopId,
  arcTethersModel,
  getWorkshopsTethersRev,
  getWorkshopsTethersState,
  guildWorkshopsModel,
  normalizeArcTetherId,
  normalizeTetherElementFilter,
  normalizeWorkshopFilter,
  normalizeWorkshopId,
  resetWorkshopsTethersState,
  selectArcTether,
  selectWorkshop,
  setTetherElementFilter,
  setWorkshopFilter,
} from '../../src/ui/models/workshopsTethersGuide';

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
 * Strict pixel-font safety check for Guild Workshops & Arc Tethers display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 */
function assertAtelierPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(text)}`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'filter',
  'selectedWorkshopId',
  'elementFilter',
  'selectedTetherId',
  'element',
  'source',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertAtelierPixelFontSafe(value, path, TEXT);
      assertAtelierPixelFontSafe(value, path, SMALL);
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
  renderedTexts: { nodeId: string; text: string; face: string; w: number }[];
  setActiveNodeId(id: string): void;
}

const ZERO_ELLIPSIS_NODE_PREFIXES = [
  'jr.atlas.standing',
  'jr.atlas.town',
  'jr.atlas.atlas',
  'jr.atlas.atelier',
  'jr.atlas.g.',
  'at.',
];

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph, forbidden ś/#/°/…/·, or ellipsis fails immediately.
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
  const renderedTexts: { nodeId: string; text: string; face: string; w: number }[] = [];

  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    renderedTexts.push({ nodeId: activeNodeId, text: str, face: f.name, w: measure(str, f) });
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('at.'))) {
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
// 1. guildWorkshopsModel & arcTethersModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('guildWorkshopsModel & arcTethersModel cover fresh state, exact tiers/ranges/sources, alias normalization, built & elemental filtering, empty filter states, custom callbacks, and store transitions', () => {
  resetWorkshopsTethersState();

  assert.deepEqual([...WORKSHOP_IDS], [
    'runesmith_hearth_forge',
    'alchemist_distillery_bench',
    'starweaver_loom_frame',
    'void_transmuter_caldera',
  ]);
  assert.deepEqual([...WORKSHOP_KEYS], [...WORKSHOP_IDS]);
  assert.deepEqual([...WORKSHOP_FILTERS], ['all', 'built', 'blueprint']);
  assert.deepEqual([...WORKSHOP_FILTER_KEYS], [...WORKSHOP_FILTERS]);

  assert.deepEqual([...ARC_TETHER_IDS], [
    'solar_radiant_tether',
    'glacial_frost_chain',
    'tempest_chain_lightning',
    'nightlord_void_siphon',
  ]);
  assert.deepEqual([...ARC_TETHER_KEYS], [...ARC_TETHER_IDS]);
  assert.deepEqual([...TETHER_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...TETHER_FILTER_KEYS], [...TETHER_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 4 workshops (0/4 built, T2/T2/T3/T4) & 4 tethers (0/4 mastered, 18m/14m/20m/22m, hero/boss/hero/boss)
  const freshWorkshops: GuildWorkshopsModel = guildWorkshopsModel({});
  assert.equal(freshWorkshops.filter, 'all');
  assert.equal(freshWorkshops.all.length, 4);
  assert.equal(freshWorkshops.entries.length, 4);
  assert.equal(freshWorkshops.builtCount, 0);
  assert.equal(freshWorkshops.totalCount, 4);
  assert.equal(freshWorkshops.shortTally, tx('ui.books:at_ws_short', { n: 0 }) || '0/4');
  assert.equal(freshWorkshops.tallyText, tx('ui.books:at_ws_tally', { n: 0 }) || '0/4 built');
  assert.equal(freshWorkshops.selectedWorkshopId, null);
  assert.deepEqual(
    freshWorkshops.all.map((w) => w.tierLevel),
    [2, 2, 3, 4],
    'exact workshop tier levels: 2, 2, 3, 4',
  );
  assert.deepEqual(
    freshWorkshops.all.map((w) => w.tierLabel),
    [
      tx('ui.books:at_ws_tier', { t: 2 }) || 'T2',
      tx('ui.books:at_ws_tier', { t: 2 }) || 'T2',
      tx('ui.books:at_ws_tier', { t: 3 }) || 'T3',
      tx('ui.books:at_ws_tier', { t: 4 }) || 'T4',
    ],
    'exact workshop tier labels include T2, T2, T3, T4',
  );
  assert.ok(freshWorkshops.all.every((w, i) => w.tierLabel.startsWith(`T${[2, 2, 3, 4][i]}`)));
  assert.ok(
    freshWorkshops.all.every(
      (w) =>
        !w.built &&
        !w.selected &&
        w.statusLabel === (tx('ui.books:at_ws_plan') || 'Plan') &&
        w.actionLabel === (tx('ui.books:at_ws_pick') || 'Select'),
    ),
  );
  assertAllDisplayStringsSafe(freshWorkshops, 'guildWorkshopsModel(fresh)');

  const freshTethers: ArcTethersModel = arcTethersModel({});
  assert.equal(freshTethers.elementFilter, 'all');
  assert.equal(freshTethers.all.length, 4);
  assert.equal(freshTethers.entries.length, 4);
  assert.equal(freshTethers.masteredCount, 0);
  assert.equal(freshTethers.totalCount, 4);
  assert.equal(freshTethers.tallyText, tx('ui.books:at_th_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshTethers.selectedTetherId, null);

  const heroLabel = tx('ui.books:at_src_hero') || 'Hero Art';
  const bossLabel = tx('ui.books:at_src_boss') || 'Boss Link';
  const expectedTethers: readonly [
    ArcTetherId,
    'solar' | 'frost' | 'storm' | 'void',
    'hero' | 'boss',
    string,
    number,
    string,
  ][] = [
    ['solar_radiant_tether', 'solar', 'hero', heroLabel, 18, '18m'],
    ['glacial_frost_chain', 'frost', 'boss', bossLabel, 14, '14m'],
    ['tempest_chain_lightning', 'storm', 'hero', heroLabel, 20, '20m'],
    ['nightlord_void_siphon', 'void', 'boss', bossLabel, 22, '22m'],
  ];
  for (let i = 0; i < expectedTethers.length; i++) {
    const [id, element, source, sourceLabel, maxRangeM, rangeText] = expectedTethers[i];
    const entry = freshTethers.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.source, source);
    assert.equal(entry.sourceLabel, sourceLabel);
    assert.equal(entry.maxRangeM, maxRangeM);
    assert.equal(entry.rangeText, rangeText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshTethers, 'arcTethersModel(fresh)');

  // 1b. Alias normalization (normalizeWorkshopId, normalizeWorkshopFilter, normalizeArcTetherId, normalizeTetherElementFilter)
  const workshopAliases: readonly [string | null | undefined, WorkshopId | null][] = [
    ['runesmith_hearth_forge', 'runesmith_hearth_forge'],
    ['runesmith_forge', 'runesmith_hearth_forge'],
    ['hearth_forge', 'runesmith_hearth_forge'],
    ['forge', 'runesmith_hearth_forge'],
    ['hearth', 'runesmith_hearth_forge'],
    ['anvil', 'runesmith_hearth_forge'],
    ['  RUNESMITH-FORGE  ', 'runesmith_hearth_forge'],
    ['alchemist_distillery_bench', 'alchemist_distillery_bench'],
    ['alchemist_bench', 'alchemist_distillery_bench'],
    ['alchemist', 'alchemist_distillery_bench'],
    ['alembic', 'alchemist_distillery_bench'],
    ['cauldron', 'alchemist_distillery_bench'],
    ['  Alchemist Bench ', 'alchemist_distillery_bench'],
    ['starweaver_loom_frame', 'starweaver_loom_frame'],
    ['starweaver_loom', 'starweaver_loom_frame'],
    ['loom', 'starweaver_loom_frame'],
    ['weaver', 'starweaver_loom_frame'],
    ['tapestry', 'starweaver_loom_frame'],
    ['  STARWEAVER-LOOM  ', 'starweaver_loom_frame'],
    ['void_transmuter_caldera', 'void_transmuter_caldera'],
    ['void_caldera', 'void_transmuter_caldera'],
    ['caldera', 'void_transmuter_caldera'],
    ['transmuter', 'void_transmuter_caldera'],
    ['void', 'void_transmuter_caldera'],
    ['  Void Caldera  ', 'void_transmuter_caldera'],
    ['', null],
    ['   ', null],
    ['unknown_workshop', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of workshopAliases) {
    assert.equal(normalizeWorkshopId(raw), expected, `normalizeWorkshopId(${JSON.stringify(raw)})`);
  }

  const workshopFilterAliases: readonly [string | null | undefined, WorkshopFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['built', 'built'],
    ['ready', 'built'],
    ['active', 'built'],
    ['completed', 'built'],
    ['  BUILT  ', 'built'],
    ['blueprint', 'blueprint'],
    ['blueprints', 'blueprint'],
    ['plan', 'blueprint'],
    ['unbuilt', 'blueprint'],
    ['locked', 'blueprint'],
    ['  PLAN  ', 'blueprint'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of workshopFilterAliases) {
    assert.equal(
      normalizeWorkshopFilter(raw),
      expected,
      `normalizeWorkshopFilter(${JSON.stringify(raw)})`,
    );
  }

  const tetherAliases: readonly [string | null | undefined, ArcTetherId | null][] = [
    ['solar_radiant_tether', 'solar_radiant_tether'],
    ['solar_tether', 'solar_radiant_tether'],
    ['sun_tether', 'solar_radiant_tether'],
    ['solar', 'solar_radiant_tether'],
    ['radiant', 'solar_radiant_tether'],
    ['  SOLAR-TETHER  ', 'solar_radiant_tether'],
    ['glacial_frost_chain', 'glacial_frost_chain'],
    ['frost_chain', 'glacial_frost_chain'],
    ['ice_chain', 'glacial_frost_chain'],
    ['glacial', 'glacial_frost_chain'],
    ['frost', 'glacial_frost_chain'],
    ['  Frost Chain ', 'glacial_frost_chain'],
    ['tempest_chain_lightning', 'tempest_chain_lightning'],
    ['chain_lightning', 'tempest_chain_lightning'],
    ['storm_chain', 'tempest_chain_lightning'],
    ['tempest', 'tempest_chain_lightning'],
    ['storm', 'tempest_chain_lightning'],
    ['lightning', 'tempest_chain_lightning'],
    ['  STORM-TETHER  ', 'tempest_chain_lightning'],
    ['nightlord_void_siphon', 'nightlord_void_siphon'],
    ['void_siphon', 'nightlord_void_siphon'],
    ['siphon', 'nightlord_void_siphon'],
    ['nightlord', 'nightlord_void_siphon'],
    ['void', 'nightlord_void_siphon'],
    ['  Void Siphon  ', 'nightlord_void_siphon'],
    ['', null],
    ['   ', null],
    ['unknown_tether', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of tetherAliases) {
    assert.equal(normalizeArcTetherId(raw), expected, `normalizeArcTetherId(${JSON.stringify(raw)})`);
  }

  const tetherFilterAliases: readonly [string | null | undefined, TetherElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['radiant', 'solar'],
    ['  SOLAR ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['void', 'void'],
    ['night', 'void'],
    ['nightlord', 'void'],
    ['eclipse', 'void'],
    ['  ECLIPSE  ', 'void'],
    ['', null],
    ['   ', null],
    ['fire_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of tetherFilterAliases) {
    assert.equal(
      normalizeTetherElementFilter(raw),
      expected,
      `normalizeTetherElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Built filtering (all, built, blueprint) + empty filter states & progression sources
  const emptyBuilt = guildWorkshopsModel({ flags: new Set(), filter: 'built' });
  assert.equal(emptyBuilt.filter, 'built');
  assert.equal(emptyBuilt.all.length, 4);
  assert.equal(emptyBuilt.entries.length, 0, 'built filter returns 0 entries at 0/4 built');
  assert.equal(emptyBuilt.builtCount, 0);

  const allBlueprints = guildWorkshopsModel({ flags: new Set(), filter: 'blueprint' });
  assert.equal(allBlueprints.entries.length, 4, 'blueprint filter returns all 4 at 0/4 built');

  // Partial 2/4 via townTier: 2 (unlocks both T2 stations)
  const tier2Built = guildWorkshopsModel({
    townTier: 2,
    filter: 'built',
    selectedWorkshopId: 'alchemist_distillery_bench',
  });
  assert.equal(tier2Built.builtCount, 2);
  assert.equal(tier2Built.shortTally, '2/4');
  assert.deepEqual(
    tier2Built.entries.map((w) => w.id),
    ['runesmith_hearth_forge', 'alchemist_distillery_bench'],
  );
  assert.equal(tier2Built.entries[1].selected, true);
  assert.equal(tier2Built.entries[1].actionLabel, tx('ui.books:at_ws_sel') || 'Tracked');
  assert.equal(tier2Built.entries[1].statusLabel, tx('ui.books:at_ws_built') || 'Built');

  const tier2Plan = guildWorkshopsModel({
    townTier: 2,
    filter: 'blueprint',
  });
  assert.deepEqual(
    tier2Plan.entries.map((w) => w.id),
    ['starweaver_loom_frame', 'void_transmuter_caldera'],
  );

  // Explicit builtIds alias resolution + dim:3 fallback
  const aliasBuilt = guildWorkshopsModel({
    builtIds: ['hearth', 'loom'],
    dim: 3,
  });
  assert.equal(aliasBuilt.builtCount, 3);
  assert.deepEqual(
    aliasBuilt.all.map((w) => w.built),
    [true, false, true, true],
  );

  // Full 4/4 via workshop:all -> blueprint filter empty
  const fullWorkshops = guildWorkshopsModel({
    flags: new Set(['workshop:all']),
    selectedWorkshopId: 'void_transmuter_caldera',
  });
  assert.equal(fullWorkshops.builtCount, 4);
  assert.equal(fullWorkshops.shortTally, '4/4');
  assert.equal(fullWorkshops.tallyText, tx('ui.books:at_ws_tally', { n: 4 }) || '4/4 built');
  assert.ok(fullWorkshops.all.every((w) => w.built));
  assert.equal(fullWorkshops.all[3].selected, true);
  assertAllDisplayStringsSafe(fullWorkshops, 'guildWorkshopsModel(full)');

  const fullBlueprintEmpty = guildWorkshopsModel({
    flags: new Set(['workshop:all']),
    filter: 'blueprint',
  });
  assert.equal(fullBlueprintEmpty.entries.length, 0, 'blueprint filter returns 0 entries at 4/4 built');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<TetherElementFilter, readonly ArcTetherId[]>> = {
    all: ARC_TETHER_IDS,
    solar: ['solar_radiant_tether'],
    frost: ['glacial_frost_chain'],
    storm: ['tempest_chain_lightning'],
    void: ['nightlord_void_siphon'],
  };
  for (const el of TETHER_ELEMENT_FILTERS) {
    const tm = arcTethersModel({
      flags: new Set(['tether:all']),
      elementFilter: el,
    });
    assert.equal(tm.elementFilter, el);
    assert.equal(tm.all.length, 4);
    assert.equal(tm.masteredCount, 4);
    assert.deepEqual(
      tm.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching tether(s)`,
    );
    assertAllDisplayStringsSafe(tm, `arcTethersModel(filter:${el})`);
  }

  // Partial tether mastery via boss flags and masteredIds aliases
  const midTethers = arcTethersModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedTetherId: 'glacial_frost_chain',
  });
  assert.equal(midTethers.masteredCount, 2);
  assert.equal(midTethers.tallyText, tx('ui.books:at_th_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midTethers.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midTethers.all[1].selected, true);

  const aliasTethers = arcTethersModel({
    masteredIds: ['storm', 'siphon'],
  });
  assert.equal(aliasTethers.masteredCount, 2);
  assert.deepEqual(
    aliasTethers.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const wfLog: WorkshopFilter[] = [];
  const wsLog: WorkshopId[] = [];
  const tfLog: TetherElementFilter[] = [];
  const thLog: ArcTetherId[] = [];
  const revBeforeCustom = getWorkshopsTethersRev();

  const customWs = guildWorkshopsModel({
    filter: 'built',
    selectedWorkshopId: 'starweaver_loom_frame',
    onFilter: (f) => wfLog.push(f),
    onSelectWorkshop: (id) => wsLog.push(id),
  });
  customWs.onFilter('blueprint');
  customWs.onSelectWorkshop('void_transmuter_caldera');

  const customTh = arcTethersModel({
    elementFilter: 'storm',
    selectedTetherId: 'tempest_chain_lightning',
    onElementFilter: (el) => tfLog.push(el),
    onSelectTether: (id) => thLog.push(id),
  });
  customTh.onElementFilter('void');
  customTh.onSelectTether('nightlord_void_siphon');

  assert.deepEqual(wfLog, ['blueprint']);
  assert.deepEqual(wsLog, ['void_transmuter_caldera']);
  assert.deepEqual(tfLog, ['void']);
  assert.deepEqual(thLog, ['nightlord_void_siphon']);
  assert.equal(getWorkshopsTethersRev(), revBeforeCustom, 'custom callbacks do not mutate module store');

  // 1f. Store transitions: setWorkshopFilter, selectWorkshop toggle on/off, setTetherElementFilter,
  //     selectArcTether toggle on/off, getWorkshopsTethersRev bumps, resetWorkshopsTethersState
  resetWorkshopsTethersState();
  let rev = getWorkshopsTethersRev();
  assert.deepEqual(getWorkshopsTethersState(), {
    workshopFilter: 'all',
    selectedWorkshopId: null,
    tetherFilter: 'all',
    selectedTetherId: null,
  });

  setWorkshopFilter('all');
  assert.equal(getWorkshopsTethersRev(), rev, 'setting identical workshopFilter is a no-op');
  setWorkshopFilter('built');
  assert.equal(getWorkshopsTethersRev(), ++rev, 'setWorkshopFilter bumps rev');
  assert.equal(getWorkshopsTethersState().workshopFilter, 'built');

  selectWorkshop('runesmith_hearth_forge');
  assert.equal(getWorkshopsTethersRev(), ++rev, 'selectWorkshop selects and bumps rev');
  assert.equal(getWorkshopsTethersState().selectedWorkshopId, 'runesmith_hearth_forge');

  // Toggle off when selecting the already-selected workshop
  selectWorkshop('runesmith_hearth_forge');
  assert.equal(getWorkshopsTethersRev(), ++rev, 'selectWorkshop toggles off when re-selected');
  assert.equal(getWorkshopsTethersState().selectedWorkshopId, null);

  selectWorkshop(null);
  assert.equal(getWorkshopsTethersRev(), rev, 'selectWorkshop(null) when already null is idempotent');

  selectWorkshop('starweaver_loom_frame');
  assert.equal(getWorkshopsTethersRev(), ++rev);
  selectWorkshop(null);
  assert.equal(getWorkshopsTethersRev(), ++rev, 'selectWorkshop(null) clears active selection');
  assert.equal(getWorkshopsTethersState().selectedWorkshopId, null);

  setTetherElementFilter('all');
  assert.equal(getWorkshopsTethersRev(), rev, 'setting identical tetherFilter is a no-op');
  setTetherElementFilter('frost');
  assert.equal(getWorkshopsTethersRev(), ++rev, 'setTetherElementFilter bumps rev');
  assert.equal(getWorkshopsTethersState().tetherFilter, 'frost');

  selectArcTether('nightlord_void_siphon');
  assert.equal(getWorkshopsTethersRev(), ++rev, 'selectArcTether selects and bumps rev');
  assert.equal(getWorkshopsTethersState().selectedTetherId, 'nightlord_void_siphon');

  // Toggle off when selecting the already-selected tether
  selectArcTether('nightlord_void_siphon');
  assert.equal(getWorkshopsTethersRev(), ++rev, 'selectArcTether toggles off when re-selected');
  assert.equal(getWorkshopsTethersState().selectedTetherId, null);

  selectArcTether(null);
  assert.equal(getWorkshopsTethersRev(), rev, 'selectArcTether(null) when already null is idempotent');

  selectArcTether('solar_radiant_tether');
  assert.equal(getWorkshopsTethersRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeWs = guildWorkshopsModel();
  assert.equal(storeWs.filter, 'built');
  storeWs.onFilter('blueprint');
  assert.equal(getWorkshopsTethersRev(), ++rev);
  storeWs.onSelectWorkshop('void_transmuter_caldera');
  assert.equal(getWorkshopsTethersRev(), ++rev);
  assert.equal(getWorkshopsTethersState().selectedWorkshopId, 'void_transmuter_caldera');

  const storeTh = arcTethersModel();
  assert.equal(storeTh.elementFilter, 'frost');
  assert.equal(storeTh.selectedTetherId, 'solar_radiant_tether');
  storeTh.onElementFilter('void');
  assert.equal(getWorkshopsTethersRev(), ++rev);
  storeTh.onSelectTether('tempest_chain_lightning');
  assert.equal(getWorkshopsTethersRev(), ++rev);
  assert.equal(getWorkshopsTethersState().selectedTetherId, 'tempest_chain_lightning');

  resetWorkshopsTethersState();
  assert.equal(getWorkshopsTethersRev(), ++rev, 'resetWorkshopsTethersState bumps rev when dirty');
  assert.deepEqual(getWorkshopsTethersState(), {
    workshopFilter: 'all',
    selectedWorkshopId: null,
    tetherFilter: 'all',
    selectedTetherId: null,
  });
  resetWorkshopsTethersState();
  assert.equal(getWorkshopsTethersRev(), rev, 'second resetWorkshopsTethersState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Atelier Interactive Harness for Tests 2 & 3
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

const ATELIER_WORDS: AtelierWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  vaultsTab: tx('ui.books:vt_tab') || 'Vaults',
  sanctumTab: tx('ui.books:at_tab_camps') || 'CAMPS',
  atelierTab: tx('ui.books:at_tab') || 'WORKS',
  leftTitle: tx('ui.books:at_left_title') || 'Master Workshops',
  rightTitle: tx('ui.books:at_right_title') || 'Tether Arts',
  workshopFilters: {
    all: tx('ui.books:at_wf_all') || 'ALL',
    built: tx('ui.books:at_wf_built') || 'BUILT',
    blueprint: tx('ui.books:at_wf_blueprint') || 'PLAN',
  },
  tetherFilters: {
    all: tx('ui.books:at_tf_all') || 'ALL',
    solar: tx('ui.books:at_tf_solar') || 'SOLAR',
    frost: tx('ui.books:at_tf_frost') || 'FROST',
    storm: tx('ui.books:at_tf_storm') || 'STORM',
    void: tx('ui.books:at_tf_void') || 'VOID',
  },
  emptyWorkshop: tx('ui.books:at_ws_empty') || 'No workshops in this filter',
  emptyTether: tx('ui.books:at_th_empty') || 'No tethers in this element',
};

function createInteractiveAtelierJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  townTier?: number;
  builtIds?: readonly string[];
  masteredIds?: readonly string[];
  workshopFilter?: WorkshopFilterKey;
  selectedWorkshopId?: WorkshopKey | null;
  tetherFilter?: TetherFilterKey;
  selectedTetherId?: ArcTetherKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    workshopFilter: (opts.workshopFilter ?? 'all') as WorkshopFilterKey,
    selectedWorkshopId:
      opts.selectedWorkshopId !== undefined
        ? opts.selectedWorkshopId
        : (null as WorkshopKey | null),
    tetherFilter: (opts.tetherFilter ?? 'all') as TetherFilterKey,
    selectedTetherId:
      opts.selectedTetherId !== undefined
        ? opts.selectedTetherId
        : (null as ArcTetherKey | null),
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
      onVaultsMode: () => {
        state.standingMode = 'vaults';
      },
      onSanctumMode: () => {
        state.standingMode = 'sanctum';
      },
      onAtelierMode: () => {
        state.standingMode = 'atelier';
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

    const wm = guildWorkshopsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      townTier: opts.townTier ?? 0,
      builtIds: opts.builtIds,
      filter: state.workshopFilter,
      selectedWorkshopId: state.selectedWorkshopId,
      onFilter: (f) => {
        state.workshopFilter = f;
      },
      onSelectWorkshop: (id) => {
        state.selectedWorkshopId =
          opts.toggleSelection && state.selectedWorkshopId === id ? null : id;
      },
    });

    const tm = arcTethersModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.tetherFilter,
      selectedTetherId: state.selectedTetherId,
      onElementFilter: (el) => {
        state.tetherFilter = el;
      },
      onSelectTether: (id) => {
        state.selectedTetherId =
          opts.toggleSelection && state.selectedTetherId === id ? null : id;
      },
    });

    const atelier: AtelierSpreadView = {
      workshopFilter: wm.filter,
      workshops: wm.entries.map((ws) => ({
        id: ws.id,
        name: ws.name,
        tierLevel: ws.tierLevel,
        tierLabel: ws.tierLabel,
        specialty: ws.specialty,
        built: ws.built,
        statusLabel: ws.statusLabel,
        selected: ws.selected,
        actionLabel: ws.actionLabel,
        accent: ws.accent,
      })),
      workshopShortTally: wm.shortTally,
      workshopTally: wm.tallyText,
      selectedWorkshopId: wm.selectedWorkshopId,
      tetherFilter: tm.elementFilter,
      tethers: tm.entries.map((th) => ({
        id: th.id,
        element: th.element,
        name: th.name,
        effectSummary: th.effectSummary,
        severRule: th.severRule,
        rangeText: th.rangeText,
        source: th.source,
        sourceLabel: th.sourceLabel,
        mastered: th.mastered,
        selected: th.selected,
        accent: th.accent,
      })),
      tetherTally: tm.tallyText,
      selectedTetherId: tm.selectedTetherId,
      words: ATELIER_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onVaultsMode: () => {
        state.standingMode = 'vaults';
      },
      onSanctumMode: () => {
        state.standingMode = 'sanctum';
      },
      onWorkshopFilter: (f) => wm.onFilter(f),
      onSelectWorkshop: (id) => wm.onSelectWorkshop(id),
      onTetherFilter: (el) => tm.onElementFilter(el),
      onSelectTether: (id) => tm.onSelectTether(id),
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
      atelier,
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
): { screen: Node; nodes: AbsNode[]; renderedTexts: AuditingSurfaceHandle['renderedTexts'] } {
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
  return { screen, nodes, renderedTexts: auditSurf.renderedTexts };
}

// ============================================================================
// 2. Atelier 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('atelier 2-page spread renders endgame (4/4 built, 4/4 mastered) and filtered/empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, and ZERO ellipsis across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof atelierPages, 'function');
  assert.equal(typeof atelierLeftPage, 'function');
  assert.equal(typeof atelierRightPage, 'function');
  assert.equal(typeof atelierFocusId, 'function');
  assert.equal(typeof atelierRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(ATELIER_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(ATELIER_WORDS.vaultsTab, SMALL) <= 26, 'vaultsTab fits 30px pill');
  assert.ok(measure(ATELIER_WORDS.sanctumTab, SMALL) <= 26, 'sanctumTab (CAMPS) fits 30px pill');
  assert.ok(measure(ATELIER_WORDS.atelierTab, SMALL) <= 30, 'atelierTab (WORKS) fits 34px pill');
  assert.ok(measure(ATELIER_WORDS.workshopFilters.all, SMALL) <= 18, 'ALL fits 22px chip');
  assert.ok(measure(ATELIER_WORDS.workshopFilters.built, SMALL) <= 26, 'BUILT fits 30px chip');
  assert.ok(measure(ATELIER_WORDS.workshopFilters.blueprint, SMALL) <= 22, 'PLAN fits 26px chip');
  assert.ok(measure(ATELIER_WORDS.tetherFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(ATELIER_WORDS.tetherFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(ATELIER_WORDS.tetherFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(ATELIER_WORDS.tetherFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(ATELIER_WORDS.tetherFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 built + 4/4 mastered + selected workshop & selected tether
    const endgameHarness = createInteractiveAtelierJournal({
      standingMode: 'atelier',
      flags: new Set([
        'workshop:all',
        'tether:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      townTier: 4,
      workshopFilter: 'all',
      selectedWorkshopId: 'void_transmuter_caldera',
      tetherFilter: 'all',
      selectedTetherId: 'nightlord_void_siphon',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.atelier!.workshopShortTally, '4/4');
    assert.equal(endgameView.atelier!.workshopTally, tx('ui.books:at_ws_tally', { n: 4 }) || '4/4 built');
    assert.equal(endgameView.atelier!.tetherTally, tx('ui.books:at_th_tally', { n: 4 }) || '4/4 mastered');
    assert.equal(endgameView.atelier!.workshops.filter((ws) => ws.built).length, 4);
    assert.equal(endgameView.atelier!.tethers.filter((th) => th.mastered).length, 4);
    assert.equal(atelierFocusId(endgameView.atelier!), 'at.ws.void_transmuter_caldera');
    assert.equal(atelierRightFocusId(endgameView.atelier!), 'at.th.nightlord_void_siphon');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `atelier-endgame/${w}x${h}`,
      violations,
    );

    const expectedEndgameIds = [
      'at.tab.atlas',
      'at.tab.vaults',
      'at.tab.sanctum',
      'at.tab.atelier',
      'at.wf.all',
      'at.wf.built',
      'at.wf.blueprint',
      'at.left.tally',
      'at.right.tally',
      'at.tf.all',
      'at.tf.solar',
      'at.tf.frost',
      'at.tf.storm',
      'at.tf.void',
      'at.ws.runesmith_hearth_forge',
      'at.ws.alchemist_distillery_bench',
      'at.ws.starweaver_loom_frame',
      'at.ws.void_transmuter_caldera',
      'at.th.solar_radiant_tether',
      'at.th.glacial_frost_chain',
      'at.th.tempest_chain_lightning',
      'at.th.nightlord_void_siphon',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Atelier mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'at.tab.atelier' && t.text === 'WORKS'),
      `${w}x${h}: at.tab.atelier renders "WORKS" without truncation`,
    );

    // 2b. Starter Filtered/Empty: 0/4 built with 'built' filter -> empty card + 'solar' tether filter
    const filteredEmptyHarness = createInteractiveAtelierJournal({
      standingMode: 'atelier',
      flags: new Set(),
      dim: 0,
      townTier: 0,
      workshopFilter: 'built',
      selectedWorkshopId: null,
      tetherFilter: 'solar',
      selectedTetherId: 'solar_radiant_tether',
    });

    const filteredEmptyView = filteredEmptyHarness.buildView();
    assert.equal(filteredEmptyView.atelier!.workshopShortTally, '0/4');
    assert.equal(filteredEmptyView.atelier!.workshops.length, 0);
    assert.deepEqual(
      filteredEmptyView.atelier!.tethers.map((t) => t.id),
      ['solar_radiant_tether'],
    );
    assert.equal(atelierFocusId(filteredEmptyView.atelier!), 'at.wf.built');
    assert.equal(atelierRightFocusId(filteredEmptyView.atelier!), 'at.th.solar_radiant_tether');

    const emptyAudit = auditBookSpread(
      filteredEmptyView,
      ui,
      w,
      h,
      `atelier-filtered-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyAudit.nodes.some((n) => n.id === 'at.ws.empty'),
      `${w}x${h}: built filter at 0/4 mounts at.ws.empty`,
    );
    assert.ok(
      emptyAudit.nodes.some((n) => n.id === 'at.th.solar_radiant_tether'),
      `${w}x${h}: solar filter mounts at.th.solar_radiant_tether`,
    );

    // 2c. Endgame Blueprint Empty (4/4 built + 'blueprint' filter) + 'void' tether filter
    const blueprintEmptyHarness = createInteractiveAtelierJournal({
      standingMode: 'atelier',
      flags: new Set(['workshop:all', 'tether:all']),
      townTier: 4,
      workshopFilter: 'blueprint',
      selectedWorkshopId: null,
      tetherFilter: 'void',
      selectedTetherId: 'nightlord_void_siphon',
    });

    const blueprintEmptyView = blueprintEmptyHarness.buildView();
    assert.equal(blueprintEmptyView.atelier!.workshops.length, 0);
    assert.deepEqual(
      blueprintEmptyView.atelier!.tethers.map((t) => t.id),
      ['nightlord_void_siphon'],
    );
    const bpAudit = auditBookSpread(
      blueprintEmptyView,
      ui,
      w,
      h,
      `atelier-blueprint-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      bpAudit.nodes.some((n) => n.id === 'at.ws.empty'),
      `${w}x${h}: blueprint filter at 4/4 mounts at.ws.empty`,
    );
    assert.ok(
      bpAudit.nodes.some((n) => n.id === 'at.th.nightlord_void_siphon'),
      `${w}x${h}: void filter mounts at.th.nightlord_void_siphon`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Atelier 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Atelier (WORKS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveAtelierJournal({
      standingMode: 'atlas',
      flags: new Set(['town_tier_2', 'boss_luminarch', 'domain_frost_cleared']),
      dim: 1,
      townTier: 2,
      workshopFilter: 'all',
      selectedWorkshopId: null,
      tetherFilter: 'all',
      selectedTetherId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.atelier (WORKS) cleanly
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-works/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.atelier',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.atelier' && t.text === 'WORKS'),
      `${w}x${h}: jr.atlas.atelier renders "WORKS" with zero truncation`,
    );

    // Activate jr.atlas.atelier -> switches to standingMode: 'atelier'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.atelier')!.node);
    assert.equal(
      harness.state.standingMode,
      'atelier',
      `${w}x${h}: activating jr.atlas.atelier enters atelier mode`,
    );

    // 3b. Click every workshop filter chip (at.wf.built / blueprint / all)
    for (const wf of ['built', 'blueprint', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `at-pre-wf-${wf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `at.wf.${wf}`);
      assert.ok(chip, `${w}x${h}: workshop filter chip at.wf.${wf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.workshopFilter, wf);
      const nextView = harness.buildView();
      assert.equal(nextView.atelier!.workshopFilter, wf);
      if (wf === 'built') assert.equal(nextView.atelier!.workshops.length, 2);
      if (wf === 'blueprint') assert.equal(nextView.atelier!.workshops.length, 2);
      if (wf === 'all') assert.equal(nextView.atelier!.workshops.length, 4);
      auditBookSpread(nextView, ui, w, h, `at-wf-${wf}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental tether filter chip (at.tf.solar / frost / storm / void / all)
    for (const tf of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `at-pre-tf-${tf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `at.tf.${tf}`);
      assert.ok(chip, `${w}x${h}: tether filter chip at.tf.${tf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.tetherFilter, tf);
      const nextView = harness.buildView();
      assert.equal(nextView.atelier!.tetherFilter, tf);
      assert.equal(nextView.atelier!.tethers.length, tf === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `at-tf-${tf}/${w}x${h}`, violations);
    }

    // 3d. Click every workshop card (select & toggle off)
    for (const wsId of WORKSHOP_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `at-pre-ws-${wsId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `at.ws.${wsId}`);
      assert.ok(card, `${w}x${h}: workshop card at.ws.${wsId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedWorkshopId, wsId);
      auditBookSpread(harness.buildView(), ui, w, h, `at-ws-${wsId}/${w}x${h}`, violations);
    }
    // Re-click currently selected workshop to verify toggle-off
    const curWsCard = auditBookSpread(harness.buildView(), ui, w, h, `at-ws-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `at.ws.${harness.state.selectedWorkshopId}`)!;
    activateNode(curWsCard.node);
    assert.equal(harness.state.selectedWorkshopId, null, `${w}x${h}: re-clicking workshop toggles it off`);

    // 3e. Click every tether card
    for (const thId of ARC_TETHER_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `at-pre-th-${thId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `at.th.${thId}`);
      assert.ok(card, `${w}x${h}: tether card at.th.${thId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedTetherId, thId);
      auditBookSpread(harness.buildView(), ui, w, h, `at-th-${thId}/${w}x${h}`, violations);
    }

    // 3f. Keyboard navigation: '1'..'4' select workshops 0..3 and focus at.ws.*
    harness.state.selectedWorkshopId = null;
    for (let i = 0; i < WORKSHOP_KEYS.length; i++) {
      const expectedWs = WORKSHOP_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `at-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedWorkshopId, expectedWs);
      assert.equal(ui.focused(), `at.ws.${expectedWs}`);
    }

    // Left-page focus (at.ws.* / at.wf.*): ArrowRight / ArrowLeft cycle workshop filter chips
    ui.focusOn('at.wf.all');
    harness.state.workshopFilter = 'all';
    const kWfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `at-k-wfr1/${w}x${h}`, violations);
    kWfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.workshopFilter, 'built');
    assert.equal(ui.focused(), 'at.wf.built');

    const kWfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `at-k-wfr2/${w}x${h}`, violations);
    kWfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.workshopFilter, 'blueprint');
    assert.equal(ui.focused(), 'at.wf.blueprint');

    const kWfLeft = auditBookSpread(harness.buildView(), ui, w, h, `at-k-wfl1/${w}x${h}`, violations);
    kWfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.workshopFilter, 'built');
    assert.equal(ui.focused(), 'at.wf.built');

    // Enter on focused at.wf.all restores 'all'
    ui.focusOn('at.wf.all');
    const kEnterWf = auditBookSpread(harness.buildView(), ui, w, h, `at-k-enter-wf/${w}x${h}`, violations);
    kEnterWf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.workshopFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through workshops & Enter toggles selection
    harness.state.selectedWorkshopId = 'runesmith_hearth_forge';
    ui.focusOn('at.ws.runesmith_hearth_forge');
    const kWsDn = auditBookSpread(harness.buildView(), ui, w, h, `at-k-wsdn/${w}x${h}`, violations);
    kWsDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedWorkshopId, 'alchemist_distillery_bench');
    assert.equal(ui.focused(), 'at.ws.alchemist_distillery_bench');

    const kWsUp = auditBookSpread(harness.buildView(), ui, w, h, `at-k-wsup/${w}x${h}`, violations);
    kWsUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedWorkshopId, 'runesmith_hearth_forge');
    assert.equal(ui.focused(), 'at.ws.runesmith_hearth_forge');

    // Enter on focused at.ws.starweaver_loom_frame selects it
    ui.focusOn('at.ws.starweaver_loom_frame');
    const kEnterWs = auditBookSpread(harness.buildView(), ui, w, h, `at-k-enter-ws/${w}x${h}`, violations);
    kEnterWs.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedWorkshopId, 'starweaver_loom_frame');

    // Right-page focus (at.tf.* / at.th.*): ArrowRight / ArrowLeft cycle elemental tether filters
    ui.focusOn('at.tf.all');
    harness.state.tetherFilter = 'all';
    const kTfR1 = auditBookSpread(harness.buildView(), ui, w, h, `at-k-tfr1/${w}x${h}`, violations);
    kTfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.tetherFilter, 'solar');
    assert.equal(ui.focused(), 'at.tf.solar');

    const kTfR2 = auditBookSpread(harness.buildView(), ui, w, h, `at-k-tfr2/${w}x${h}`, violations);
    kTfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.tetherFilter, 'frost');
    assert.equal(ui.focused(), 'at.tf.frost');

    const kTfL1 = auditBookSpread(harness.buildView(), ui, w, h, `at-k-tfl1/${w}x${h}`, violations);
    kTfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.tetherFilter, 'solar');

    // Enter on focused at.tf.all restores 'all'
    ui.focusOn('at.tf.all');
    const kEnterTf = auditBookSpread(harness.buildView(), ui, w, h, `at-k-enter-tf/${w}x${h}`, violations);
    kEnterTf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.tetherFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through tethers & Enter selects focused tether
    harness.state.selectedTetherId = 'solar_radiant_tether';
    ui.focusOn('at.th.solar_radiant_tether');
    const kThDn = auditBookSpread(harness.buildView(), ui, w, h, `at-k-thdn/${w}x${h}`, violations);
    kThDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedTetherId, 'glacial_frost_chain');
    assert.equal(ui.focused(), 'at.th.glacial_frost_chain');

    const kThUp = auditBookSpread(harness.buildView(), ui, w, h, `at-k-thup/${w}x${h}`, violations);
    kThUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedTetherId, 'solar_radiant_tether');

    ui.focusOn('at.th.nightlord_void_siphon');
    const kEnterTh = auditBookSpread(harness.buildView(), ui, w, h, `at-k-enter-th/${w}x${h}`, violations);
    kEnterTh.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedTetherId, 'nightlord_void_siphon');

    // 3g. Tab jumps via keyboard Enter AND pointer click: vaults, sanctum, atlas -> round-trip to atelier
    ui.focusOn('at.tab.vaults');
    const kTabVaults = auditBookSpread(harness.buildView(), ui, w, h, `at-k-tab-vt/${w}x${h}`, violations);
    kTabVaults.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'vaults');

    harness.state.standingMode = 'atelier';
    ui.focusOn('at.tab.sanctum');
    const kTabSanctum = auditBookSpread(harness.buildView(), ui, w, h, `at-k-tab-sn/${w}x${h}`, violations);
    kTabSanctum.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'sanctum');

    harness.state.standingMode = 'atelier';
    const atRound = auditBookSpread(harness.buildView(), ui, w, h, `at-round/${w}x${h}`, violations);
    activateNode(atRound.nodes.find((n) => n.id === 'at.tab.vaults')!.node);
    assert.equal(harness.state.standingMode, 'vaults');
    activateNode(atRound.nodes.find((n) => n.id === 'at.tab.sanctum')!.node);
    assert.equal(harness.state.standingMode, 'sanctum');
    activateNode(atRound.nodes.find((n) => n.id === 'at.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.atelier')!.node);
    assert.equal(harness.state.standingMode, 'atelier', `${w}x${h}: jr.atlas.atelier round-trips back to atelier`);
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Atelier navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:at_* Catalog Coverage
// ============================================================================

test('all ui.books:at_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedAtKeys = [
    'ui.books:at_tab',
    'ui.books:at_tab_camps',
    'ui.books:at_left_title',
    'ui.books:at_right_title',
    'ui.books:at_wf_all',
    'ui.books:at_wf_built',
    'ui.books:at_wf_blueprint',
    'ui.books:at_ws_short',
    'ui.books:at_ws_tally',
    'ui.books:at_ws_built',
    'ui.books:at_ws_plan',
    'ui.books:at_ws_sel',
    'ui.books:at_ws_pick',
    'ui.books:at_ws_tier',
    'ui.books:at_ws_empty',
    'ui.books:at_ws_n.runesmith_hearth_forge',
    'ui.books:at_ws_n.alchemist_distillery_bench',
    'ui.books:at_ws_n.starweaver_loom_frame',
    'ui.books:at_ws_n.void_transmuter_caldera',
    'ui.books:at_ws_s.runesmith_hearth_forge',
    'ui.books:at_ws_s.alchemist_distillery_bench',
    'ui.books:at_ws_s.starweaver_loom_frame',
    'ui.books:at_ws_s.void_transmuter_caldera',
    'ui.books:at_tf_all',
    'ui.books:at_tf_solar',
    'ui.books:at_tf_frost',
    'ui.books:at_tf_storm',
    'ui.books:at_tf_void',
    'ui.books:at_th_tally',
    'ui.books:at_th_range',
    'ui.books:at_src_hero',
    'ui.books:at_src_boss',
    'ui.books:at_th_empty',
    'ui.books:at_th_n.solar_radiant_tether',
    'ui.books:at_th_n.glacial_frost_chain',
    'ui.books:at_th_n.tempest_chain_lightning',
    'ui.books:at_th_n.nightlord_void_siphon',
    'ui.books:at_th_e.solar_radiant_tether',
    'ui.books:at_th_e.glacial_frost_chain',
    'ui.books:at_th_e.tempest_chain_lightning',
    'ui.books:at_th_e.nightlord_void_siphon',
    'ui.books:at_th_c.solar_radiant_tether',
    'ui.books:at_th_c.glacial_frost_chain',
    'ui.books:at_th_c.tempest_chain_lightning',
    'ui.books:at_th_c.nightlord_void_siphon',
  ] as const;

  // Verify every ui.books:at_* key present in the catalog is covered and audited
  const catalogAtKeys = textIds().filter((id) => id.startsWith('ui.books:at_'));
  assert.ok(catalogAtKeys.length >= expectedAtKeys.length, 'catalog includes all ui.books:at_* keys');

  const allAuditKeys = Array.from(new Set([...expectedAtKeys, ...catalogAtKeys]));
  const sampleSlots = { n: 4, t: 4, m: 22 };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(!resolved.includes('{'), `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`);
    assertAtelierPixelFontSafe(resolved, key, TEXT);
    assertAtelierPixelFontSafe(resolved, key, SMALL);
  }
});
