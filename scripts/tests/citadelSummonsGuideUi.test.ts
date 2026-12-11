// Milestone C30 QA Tests:
// 1. citadelRelicsModel & celestialSummonsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Citadel Sanctuaries:
//    sunforged_sovereign_throne, glacial_astrolabe_lectern, tempest_spire_belltower,
//    nightlord_eclipse_cenotaph; exact aura radii 28m, 24m, 32m, 26m; all 4 Celestial
//    Limit-Breaks: solar_phoenix_avatar, glacial_leviathan_coil, tempest_wyrm_spiral,
//    nightlord_astral_hand; exact blast radii 14m, 12m, 15m, 16m; 100% resonance charge;
//    exact elements solar, frost, storm, void).
// 2. Zenith 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 active, 4/4 mastered, focused seat + focused avatar), starter empty
//    filter (active when 0/4 + solar filter), endgame empty filter (sealed when 4/4 + void filter),
//    measure-based fit checks, horizontal gap >= 2px between right heading ("Star Avatars") and
//    zn.right.tally, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    zn.* nodes (zn.tab.*, zn.rf.*, zn.rl.*, zn.sf.*, zn.sm.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.zenith
//    (ZENITH) with zero overlap/truncation, switches to 'zenith', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across seat filters, seats, elemental avatar
//    filters, star avatars (select/toggle), and tab jumps (atlas / horizon / vanguard) across
//    all 4 viewports.
// 4. Pixel-font safety & complete ui.books:zn_* catalog coverage:
//    every zn_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  CELESTIAL_SUMMON_KEYS,
  CITADEL_FILTER_KEYS,
  CITADEL_RELIC_KEYS,
  type CelestialSummonKey,
  type CitadelFilterKey,
  type CitadelRelicKey,
  SUMMON_FILTER_KEYS,
  type SummonFilterKey,
  type ZenithSpreadView,
  type ZenithWords,
  zenithFocusId,
  zenithLeftPage,
  zenithPages,
  zenithRightFocusId,
  zenithRightPage,
} from '../../src/ui/kit/screens/books/zenith';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  CELESTIAL_SUMMON_IDS,
  CITADEL_RELIC_FILTERS,
  CITADEL_RELIC_IDS,
  type CelestialSummonId,
  type CelestialSummonsModel,
  type CitadelRelicFilter,
  type CitadelRelicId,
  type CitadelRelicsModel,
  SUMMON_ELEMENT_FILTERS,
  type SummonElementFilter,
  celestialSummonsModel,
  citadelRelicsModel,
  getCitadelSummonsRev,
  getCitadelSummonsState,
  normalizeCelestialSummonId,
  normalizeCitadelRelicFilter,
  normalizeCitadelRelicId,
  normalizeSummonElementFilter,
  resetCitadelSummonsState,
  selectCelestialSummon,
  selectCitadelRelic,
  setCitadelRelicFilter,
  setSummonElementFilter,
} from '../../src/ui/models/citadelSummonsGuide';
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
 * Strict pixel-font safety check for Citadel Sanctuaries & Celestial Limit-Breaks display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (zenith.ts folds macrons via NFD).
 */
function assertZenithPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedRelicId',
  'elementFilter',
  'selectedSummonId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertZenithPixelFontSafe(value, path, TEXT);
      assertZenithPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.zenith',
  'jr.atlas.g.',
  'zn.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('zn.'))) {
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
// 1. citadelRelicsModel & celestialSummonsModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('citadelRelicsModel & celestialSummonsModel cover fresh state, exact aura/blast radii, 100% charge, elements, alias normalization, active/sealed & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetCitadelSummonsState();

  assert.deepEqual([...CITADEL_RELIC_IDS], [
    'sunforged_sovereign_throne',
    'glacial_astrolabe_lectern',
    'tempest_spire_belltower',
    'nightlord_eclipse_cenotaph',
  ]);
  assert.deepEqual([...CITADEL_RELIC_KEYS], [...CITADEL_RELIC_IDS]);
  assert.deepEqual([...CITADEL_RELIC_FILTERS], ['all', 'active', 'sealed']);
  assert.deepEqual([...CITADEL_FILTER_KEYS], [...CITADEL_RELIC_FILTERS]);

  assert.deepEqual([...CELESTIAL_SUMMON_IDS], [
    'solar_phoenix_avatar',
    'glacial_leviathan_coil',
    'tempest_wyrm_spiral',
    'nightlord_astral_hand',
  ]);
  assert.deepEqual([...CELESTIAL_SUMMON_KEYS], [...CELESTIAL_SUMMON_IDS]);
  assert.deepEqual([...SUMMON_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...SUMMON_FILTER_KEYS], [...SUMMON_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 active seats & 0/4 mastered avatars + exact stats
  const freshRelics: CitadelRelicsModel = citadelRelicsModel({});
  assert.equal(freshRelics.filter, 'all');
  assert.equal(freshRelics.all.length, 4);
  assert.equal(freshRelics.entries.length, 4);
  assert.equal(freshRelics.activeCount, 0);
  assert.equal(freshRelics.totalCount, 4);
  assert.equal(freshRelics.shortTally, tx('ui.books:zn_rl_short', { n: 0 }) || '0/4');
  assert.equal(freshRelics.tallyText, tx('ui.books:zn_rl_tally', { n: 0 }) || '0/4 active');
  assert.equal(freshRelics.selectedRelicId, null);

  const expectedRelics: readonly [CitadelRelicId, number, string][] = [
    ['sunforged_sovereign_throne', 28, '28m'],
    ['glacial_astrolabe_lectern', 24, '24m'],
    ['tempest_spire_belltower', 32, '32m'],
    ['nightlord_eclipse_cenotaph', 26, '26m'],
  ];
  for (let i = 0; i < expectedRelics.length; i++) {
    const [id, radiusM, radiusText] = expectedRelics[i];
    const rl = freshRelics.all[i];
    assert.equal(rl.id, id);
    assert.equal(rl.radiusM, radiusM);
    assert.equal(rl.radiusText, radiusText);
    assert.equal(rl.active, false);
    assert.equal(rl.selected, false);
    assert.equal(rl.statusLabel, tx('ui.books:zn_rl_sealed') || 'Sealed');
    assert.equal(rl.actionLabel, tx('ui.books:zn_rl_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshRelics, 'citadelRelicsModel(fresh)');

  const freshSummons: CelestialSummonsModel = celestialSummonsModel({});
  assert.equal(freshSummons.elementFilter, 'all');
  assert.equal(freshSummons.all.length, 4);
  assert.equal(freshSummons.entries.length, 4);
  assert.equal(freshSummons.masteredCount, 0);
  assert.equal(freshSummons.totalCount, 4);
  assert.equal(freshSummons.tallyText, tx('ui.books:zn_sm_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshSummons.selectedSummonId, null);

  const expectedSummons: readonly [
    CelestialSummonId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
    number,
    string,
  ][] = [
    ['solar_phoenix_avatar', 'solar', 14, '14m', 100, '100%'],
    ['glacial_leviathan_coil', 'frost', 12, '12m', 100, '100%'],
    ['tempest_wyrm_spiral', 'storm', 15, '15m', 100, '100%'],
    ['nightlord_astral_hand', 'void', 16, '16m', 100, '100%'],
  ];
  for (let i = 0; i < expectedSummons.length; i++) {
    const [id, element, blastRadiusM, blastText, chargePct, chargeText] = expectedSummons[i];
    const entry = freshSummons.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.blastRadiusM, blastRadiusM);
    assert.equal(entry.blastText, blastText);
    assert.equal(entry.chargePct, chargePct);
    assert.equal(entry.chargeText, chargeText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshSummons, 'celestialSummonsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const relicAliases: readonly [string | null | undefined, CitadelRelicId | null][] = [
    ['sunforged_sovereign_throne', 'sunforged_sovereign_throne'],
    ['sunforged_sovereign', 'sunforged_sovereign_throne'],
    ['sunforged_throne', 'sunforged_sovereign_throne'],
    ['sovereign_throne', 'sunforged_sovereign_throne'],
    ['sun_throne', 'sunforged_sovereign_throne'],
    ['throne', 'sunforged_sovereign_throne'],
    ['luminarch', 'sunforged_sovereign_throne'],
    ['  SUNFORGED-THRONE  ', 'sunforged_sovereign_throne'],
    ['glacial_astrolabe_lectern', 'glacial_astrolabe_lectern'],
    ['glacial_astrolabe', 'glacial_astrolabe_lectern'],
    ['glacial_lectern', 'glacial_astrolabe_lectern'],
    ['astrolabe_lectern', 'glacial_astrolabe_lectern'],
    ['astrolabe', 'glacial_astrolabe_lectern'],
    ['lectern', 'glacial_astrolabe_lectern'],
    ['glacies', 'glacial_astrolabe_lectern'],
    ['  Frost Lectern ', 'glacial_astrolabe_lectern'],
    ['tempest_spire_belltower', 'tempest_spire_belltower'],
    ['tempest_spire', 'tempest_spire_belltower'],
    ['tempest_belltower', 'tempest_spire_belltower'],
    ['spire_belltower', 'tempest_spire_belltower'],
    ['spire_bell', 'tempest_spire_belltower'],
    ['belltower', 'tempest_spire_belltower'],
    ['spire', 'tempest_spire_belltower'],
    ['  TEMPEST-SPIRE  ', 'tempest_spire_belltower'],
    ['nightlord_eclipse_cenotaph', 'nightlord_eclipse_cenotaph'],
    ['nightlord_eclipse', 'nightlord_eclipse_cenotaph'],
    ['nightlord_cenotaph', 'nightlord_eclipse_cenotaph'],
    ['eclipse_cenotaph', 'nightlord_eclipse_cenotaph'],
    ['cenotaph', 'nightlord_eclipse_cenotaph'],
    ['kalanasa', 'nightlord_eclipse_cenotaph'],
    ['  Void Cenotaph ', 'nightlord_eclipse_cenotaph'],
    ['', null],
    ['   ', null],
    ['unknown_seat', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of relicAliases) {
    assert.equal(normalizeCitadelRelicId(raw), expected, `normalizeCitadelRelicId(${JSON.stringify(raw)})`);
  }

  const relicFilterAliases: readonly [string | null | undefined, CitadelRelicFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['active', 'active'],
    ['unsealed', 'active'],
    ['open', 'active'],
    ['ready', 'active'],
    ['lit', 'active'],
    ['online', 'active'],
    ['  UNSEALED  ', 'active'],
    ['sealed', 'sealed'],
    ['locked', 'sealed'],
    ['dormant', 'sealed'],
    ['inactive', 'sealed'],
    ['closed', 'sealed'],
    ['pending', 'sealed'],
    ['  DORMANT  ', 'sealed'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of relicFilterAliases) {
    assert.equal(
      normalizeCitadelRelicFilter(raw),
      expected,
      `normalizeCitadelRelicFilter(${JSON.stringify(raw)})`,
    );
  }

  const summonAliases: readonly [string | null | undefined, CelestialSummonId | null][] = [
    ['solar_phoenix_avatar', 'solar_phoenix_avatar'],
    ['solar_phoenix', 'solar_phoenix_avatar'],
    ['solar_avatar', 'solar_phoenix_avatar'],
    ['phoenix_avatar', 'solar_phoenix_avatar'],
    ['phoenix', 'solar_phoenix_avatar'],
    ['luminarch', 'solar_phoenix_avatar'],
    ['  SOLAR-PHOENIX  ', 'solar_phoenix_avatar'],
    ['glacial_leviathan_coil', 'glacial_leviathan_coil'],
    ['glacial_leviathan', 'glacial_leviathan_coil'],
    ['glacial_coil', 'glacial_leviathan_coil'],
    ['leviathan_coil', 'glacial_leviathan_coil'],
    ['leviathan', 'glacial_leviathan_coil'],
    ['glacies', 'glacial_leviathan_coil'],
    ['  Frost Coil ', 'glacial_leviathan_coil'],
    ['tempest_wyrm_spiral', 'tempest_wyrm_spiral'],
    ['tempest_wyrm', 'tempest_wyrm_spiral'],
    ['tempest_spiral', 'tempest_wyrm_spiral'],
    ['wyrm_spiral', 'tempest_wyrm_spiral'],
    ['wyrm', 'tempest_wyrm_spiral'],
    ['  STORM-WYRM  ', 'tempest_wyrm_spiral'],
    ['nightlord_astral_hand', 'nightlord_astral_hand'],
    ['nightlord_astral', 'nightlord_astral_hand'],
    ['nightlord_hand', 'nightlord_astral_hand'],
    ['astral_hand', 'nightlord_astral_hand'],
    ['astral', 'nightlord_astral_hand'],
    ['kalanasa', 'nightlord_astral_hand'],
    ['  Void Hand ', 'nightlord_astral_hand'],
    ['', null],
    ['   ', null],
    ['unknown_avatar', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of summonAliases) {
    assert.equal(normalizeCelestialSummonId(raw), expected, `normalizeCelestialSummonId(${JSON.stringify(raw)})`);
  }

  const summonFilterAliases: readonly [string | null | undefined, SummonElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['dawn', 'solar'],
    ['radiant', 'solar'],
    ['phoenix', 'solar'],
    ['  PHOENIX  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['leviathan', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['wyrm', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['astral', 'void'],
    ['  ASTRAL  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of summonFilterAliases) {
    assert.equal(
      normalizeSummonElementFilter(raw),
      expected,
      `normalizeSummonElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Active/sealed filtering (all, active, sealed) + empty filter states & progression sources
  const emptyActive = citadelRelicsModel({ flags: new Set(), filter: 'active' });
  assert.equal(emptyActive.filter, 'active');
  assert.equal(emptyActive.all.length, 4);
  assert.equal(emptyActive.entries.length, 0, 'active filter returns 0 entries at 0/4 active');
  assert.equal(emptyActive.activeCount, 0);

  const allSealed = citadelRelicsModel({ flags: new Set(), filter: 'sealed' });
  assert.equal(allSealed.entries.length, 4, 'sealed filter returns all 4 at 0/4 active');

  // Partial 2/4 via boss/domain flags
  const midActive = citadelRelicsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'active',
    selectedRelicId: 'tempest_spire_belltower',
  });
  assert.equal(midActive.activeCount, 2);
  assert.equal(midActive.shortTally, '2/4');
  assert.deepEqual(
    midActive.entries.map((rl) => rl.id),
    ['sunforged_sovereign_throne', 'tempest_spire_belltower'],
  );
  assert.equal(midActive.entries[1].selected, true);
  assert.equal(midActive.entries[1].actionLabel, tx('ui.books:zn_rl_sel') || 'Focused');
  assert.equal(midActive.entries[1].statusLabel, tx('ui.books:zn_rl_active') || 'Active');

  const midSealed = citadelRelicsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'sealed',
  });
  assert.deepEqual(
    midSealed.entries.map((rl) => rl.id),
    ['glacial_astrolabe_lectern', 'nightlord_eclipse_cenotaph'],
  );

  // Explicit activeIds alias resolution
  const aliasActive = citadelRelicsModel({
    activeIds: ['throne', 'cenotaph'],
  });
  assert.equal(aliasActive.activeCount, 2);
  assert.deepEqual(
    aliasActive.all.map((rl) => rl.active),
    [true, false, false, true],
  );

  // Full 4/4 via citadel:all -> sealed filter empty
  const fullRelics = citadelRelicsModel({
    flags: new Set(['citadel:all']),
    selectedRelicId: 'nightlord_eclipse_cenotaph',
  });
  assert.equal(fullRelics.activeCount, 4);
  assert.equal(fullRelics.shortTally, '4/4');
  assert.equal(fullRelics.tallyText, tx('ui.books:zn_rl_tally', { n: 4 }) || '4/4 active');
  assert.ok(fullRelics.all.every((rl) => rl.active));
  assert.equal(fullRelics.all[3].selected, true);
  assertAllDisplayStringsSafe(fullRelics, 'citadelRelicsModel(full)');

  const fullSealedEmpty = citadelRelicsModel({
    flags: new Set(['citadel:all']),
    filter: 'sealed',
  });
  assert.equal(fullSealedEmpty.entries.length, 0, 'sealed filter returns 0 entries at 4/4 active');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<SummonElementFilter, readonly CelestialSummonId[]>> = {
    all: CELESTIAL_SUMMON_IDS,
    solar: ['solar_phoenix_avatar'],
    frost: ['glacial_leviathan_coil'],
    storm: ['tempest_wyrm_spiral'],
    void: ['nightlord_astral_hand'],
  };
  for (const el of SUMMON_ELEMENT_FILTERS) {
    const sm = celestialSummonsModel({
      flags: new Set(['zenith:all']),
      elementFilter: el,
    });
    assert.equal(sm.elementFilter, el);
    assert.equal(sm.all.length, 4);
    assert.equal(sm.masteredCount, 4);
    assert.deepEqual(
      sm.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching star avatar(s)`,
    );
    assertAllDisplayStringsSafe(sm, `celestialSummonsModel(filter:${el})`);
  }

  // Partial summon mastery via boss flags and masteredIds aliases
  const midSummons = celestialSummonsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedSummonId: 'glacial_leviathan_coil',
  });
  assert.equal(midSummons.masteredCount, 2);
  assert.equal(midSummons.tallyText, tx('ui.books:zn_sm_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midSummons.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midSummons.all[1].selected, true);

  const aliasSummons = celestialSummonsModel({
    masteredIds: ['wyrm', 'kalanasa'],
  });
  assert.equal(aliasSummons.masteredCount, 2);
  assert.deepEqual(
    aliasSummons.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const rfLog: CitadelRelicFilter[] = [];
  const rlLog: CitadelRelicId[] = [];
  const sfLog: SummonElementFilter[] = [];
  const smLog: CelestialSummonId[] = [];
  const revBeforeCustom = getCitadelSummonsRev();

  const customRl = citadelRelicsModel({
    filter: 'active',
    selectedRelicId: 'tempest_spire_belltower',
    onFilter: (f) => rfLog.push(f),
    onSelectRelic: (id) => rlLog.push(id),
  });
  customRl.onFilter('sealed');
  customRl.onSelectRelic('nightlord_eclipse_cenotaph');

  const customSm = celestialSummonsModel({
    elementFilter: 'storm',
    selectedSummonId: 'tempest_wyrm_spiral',
    onElementFilter: (el) => sfLog.push(el),
    onSelectSummon: (id) => smLog.push(id),
  });
  customSm.onElementFilter('void');
  customSm.onSelectSummon('nightlord_astral_hand');

  assert.deepEqual(rfLog, ['sealed']);
  assert.deepEqual(rlLog, ['nightlord_eclipse_cenotaph']);
  assert.deepEqual(sfLog, ['void']);
  assert.deepEqual(smLog, ['nightlord_astral_hand']);
  assert.equal(getCitadelSummonsRev(), revBeforeCustom, 'custom callbacks do not mutate module store');

  // 1f. Store transitions: setCitadelRelicFilter, selectCitadelRelic toggle on/off,
  //     setSummonElementFilter, selectCelestialSummon toggle on/off, getCitadelSummonsRev bumps,
  //     resetCitadelSummonsState
  resetCitadelSummonsState();
  let rev = getCitadelSummonsRev();
  assert.deepEqual(getCitadelSummonsState(), {
    relicFilter: 'all',
    selectedRelicId: null,
    summonFilter: 'all',
    selectedSummonId: null,
  });

  setCitadelRelicFilter('all');
  assert.equal(getCitadelSummonsRev(), rev, 'setting identical relicFilter is a no-op');
  setCitadelRelicFilter('active');
  assert.equal(getCitadelSummonsRev(), ++rev, 'setCitadelRelicFilter bumps rev');
  assert.equal(getCitadelSummonsState().relicFilter, 'active');

  selectCitadelRelic('sunforged_sovereign_throne');
  assert.equal(getCitadelSummonsRev(), ++rev, 'selectCitadelRelic selects and bumps rev');
  assert.equal(getCitadelSummonsState().selectedRelicId, 'sunforged_sovereign_throne');

  // Toggle off when selecting the already-selected citadel seat
  selectCitadelRelic('sunforged_sovereign_throne');
  assert.equal(getCitadelSummonsRev(), ++rev, 'selectCitadelRelic toggles off when re-selected');
  assert.equal(getCitadelSummonsState().selectedRelicId, null);

  selectCitadelRelic(null);
  assert.equal(getCitadelSummonsRev(), rev, 'selectCitadelRelic(null) when already null is idempotent');

  selectCitadelRelic('tempest_spire_belltower');
  assert.equal(getCitadelSummonsRev(), ++rev);
  selectCitadelRelic(null);
  assert.equal(getCitadelSummonsRev(), ++rev, 'selectCitadelRelic(null) clears active selection');
  assert.equal(getCitadelSummonsState().selectedRelicId, null);

  setSummonElementFilter('all');
  assert.equal(getCitadelSummonsRev(), rev, 'setting identical summonFilter is a no-op');
  setSummonElementFilter('frost');
  assert.equal(getCitadelSummonsRev(), ++rev, 'setSummonElementFilter bumps rev');
  assert.equal(getCitadelSummonsState().summonFilter, 'frost');

  selectCelestialSummon('nightlord_astral_hand');
  assert.equal(getCitadelSummonsRev(), ++rev, 'selectCelestialSummon selects and bumps rev');
  assert.equal(getCitadelSummonsState().selectedSummonId, 'nightlord_astral_hand');

  // Toggle off when selecting the already-selected star avatar
  selectCelestialSummon('nightlord_astral_hand');
  assert.equal(getCitadelSummonsRev(), ++rev, 'selectCelestialSummon toggles off when re-selected');
  assert.equal(getCitadelSummonsState().selectedSummonId, null);

  selectCelestialSummon(null);
  assert.equal(getCitadelSummonsRev(), rev, 'selectCelestialSummon(null) when already null is idempotent');

  selectCelestialSummon('solar_phoenix_avatar');
  assert.equal(getCitadelSummonsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeRl = citadelRelicsModel();
  assert.equal(storeRl.filter, 'active');
  storeRl.onFilter('sealed');
  assert.equal(getCitadelSummonsRev(), ++rev);
  storeRl.onSelectRelic('nightlord_eclipse_cenotaph');
  assert.equal(getCitadelSummonsRev(), ++rev);
  assert.equal(getCitadelSummonsState().selectedRelicId, 'nightlord_eclipse_cenotaph');

  const storeSm = celestialSummonsModel();
  assert.equal(storeSm.elementFilter, 'frost');
  assert.equal(storeSm.selectedSummonId, 'solar_phoenix_avatar');
  storeSm.onElementFilter('void');
  assert.equal(getCitadelSummonsRev(), ++rev);
  storeSm.onSelectSummon('tempest_wyrm_spiral');
  assert.equal(getCitadelSummonsRev(), ++rev);
  assert.equal(getCitadelSummonsState().selectedSummonId, 'tempest_wyrm_spiral');

  resetCitadelSummonsState();
  assert.equal(getCitadelSummonsRev(), ++rev, 'resetCitadelSummonsState bumps rev when dirty');
  assert.deepEqual(getCitadelSummonsState(), {
    relicFilter: 'all',
    selectedRelicId: null,
    summonFilter: 'all',
    selectedSummonId: null,
  });
  resetCitadelSummonsState();
  assert.equal(getCitadelSummonsRev(), rev, 'second resetCitadelSummonsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Zenith Interactive Harness for Tests 2 & 3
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

const ZENITH_WORDS: ZenithWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  horizonTab: tx('ui.books:hz_tab') || 'HORIZON',
  vanguardTab: tx('ui.books:vg_tab') || 'DOCKS',
  zenithTab: tx('ui.books:zn_tab') || 'ZENITH',
  leftTitle: tx('ui.books:zn_left_title') || 'Citadel Seats',
  rightTitle: tx('ui.books:zn_right_title') || 'Star Avatars',
  relicFilters: {
    all: tx('ui.books:zn_rf_all') || 'ALL',
    active: tx('ui.books:zn_rf_active') || 'ACTIVE',
    sealed: tx('ui.books:zn_rf_sealed') || 'SEALED',
  },
  summonFilters: {
    all: tx('ui.books:zn_sf_all') || 'ALL',
    solar: tx('ui.books:zn_sf_solar') || 'SOLAR',
    frost: tx('ui.books:zn_sf_frost') || 'FROST',
    storm: tx('ui.books:zn_sf_storm') || 'STORM',
    void: tx('ui.books:zn_sf_void') || 'VOID',
  },
  emptyRelic: tx('ui.books:zn_rl_empty') || 'No seats in this filter',
  emptySummon: tx('ui.books:zn_sm_empty') || 'No avatars in this element',
};

function createInteractiveZenithJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  activeIds?: readonly string[];
  masteredIds?: readonly string[];
  relicFilter?: CitadelFilterKey;
  selectedRelicId?: CitadelRelicKey | null;
  summonFilter?: SummonFilterKey;
  selectedSummonId?: CelestialSummonKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    relicFilter: (opts.relicFilter ?? 'all') as CitadelFilterKey,
    selectedRelicId:
      opts.selectedRelicId !== undefined
        ? opts.selectedRelicId
        : (null as CitadelRelicKey | null),
    summonFilter: (opts.summonFilter ?? 'all') as SummonFilterKey,
    selectedSummonId:
      opts.selectedSummonId !== undefined
        ? opts.selectedSummonId
        : (null as CelestialSummonKey | null),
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

    const rm = citadelRelicsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      activeIds: opts.activeIds,
      filter: state.relicFilter,
      selectedRelicId: state.selectedRelicId,
      onFilter: (f) => {
        state.relicFilter = f;
      },
      onSelectRelic: (id) => {
        state.selectedRelicId =
          opts.toggleSelection && state.selectedRelicId === id ? null : id;
      },
    });

    const sm = celestialSummonsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.summonFilter,
      selectedSummonId: state.selectedSummonId,
      onElementFilter: (el) => {
        state.summonFilter = el;
      },
      onSelectSummon: (id) => {
        state.selectedSummonId =
          opts.toggleSelection && state.selectedSummonId === id ? null : id;
      },
    });

    const zenith: ZenithSpreadView = {
      relicFilter: rm.filter,
      relics: rm.entries.map((rl) => ({
        id: rl.id,
        name: rl.name,
        hallLabel: rl.hallLabel,
        radiusM: rl.radiusM,
        radiusText: rl.radiusText,
        auraSummary: rl.auraSummary,
        active: rl.active,
        statusLabel: rl.statusLabel,
        selected: rl.selected,
        actionLabel: rl.actionLabel,
        accent: rl.accent,
      })),
      relicShortTally: rm.shortTally,
      relicTally: rm.tallyText,
      selectedRelicId: rm.selectedRelicId,
      summonFilter: sm.elementFilter,
      summons: sm.entries.map((av) => ({
        id: av.id,
        element: av.element,
        name: av.name,
        blastRadiusM: av.blastRadiusM,
        blastText: av.blastText,
        chargePct: av.chargePct,
        chargeText: av.chargeText,
        strikeSummary: av.strikeSummary,
        cueSummary: av.cueSummary,
        mastered: av.mastered,
        selected: av.selected,
        accent: av.accent,
      })),
      summonTally: sm.tallyText,
      selectedSummonId: sm.selectedSummonId,
      words: ZENITH_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onHorizonMode: () => {
        state.standingMode = 'horizon';
      },
      onVanguardMode: () => {
        state.standingMode = 'vanguard';
      },
      onRelicFilter: (f) => rm.onFilter(f),
      onSelectRelic: (id) => rm.onSelectRelic(id),
      onSummonFilter: (el) => sm.onElementFilter(el),
      onSelectSummon: (id) => sm.onSelectSummon(id),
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
      zenith,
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
// 2. Zenith 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('zenith 2-page spread renders endgame (4/4 active, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof zenithPages, 'function');
  assert.equal(typeof zenithLeftPage, 'function');
  assert.equal(typeof zenithRightPage, 'function');
  assert.equal(typeof zenithFocusId, 'function');
  assert.equal(typeof zenithRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(ZENITH_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(ZENITH_WORDS.horizonTab, SMALL) <= 30, 'horizonTab (HORIZON) fits 34px pill');
  assert.ok(measure(ZENITH_WORDS.vanguardTab, SMALL) <= 24, 'vanguardTab (DOCKS) fits 28px pill');
  assert.ok(measure(ZENITH_WORDS.zenithTab, SMALL) <= 28, 'zenithTab (ZENITH) fits 32px pill');
  assert.ok(measure(ZENITH_WORDS.relicFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(ZENITH_WORDS.relicFilters.active, SMALL) <= 28, 'ACTIVE fits 32px chip');
  assert.ok(measure(ZENITH_WORDS.relicFilters.sealed, SMALL) <= 28, 'SEALED fits 32px chip');
  assert.ok(measure(ZENITH_WORDS.summonFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(ZENITH_WORDS.summonFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(ZENITH_WORDS.summonFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(ZENITH_WORDS.summonFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(ZENITH_WORDS.summonFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 active + 4/4 mastered + focused seat & focused avatar
    const endgameHarness = createInteractiveZenithJournal({
      standingMode: 'zenith',
      flags: new Set([
        'citadel:all',
        'zenith:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      relicFilter: 'all',
      selectedRelicId: 'nightlord_eclipse_cenotaph',
      summonFilter: 'all',
      selectedSummonId: 'nightlord_astral_hand',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.zenith!.relicShortTally, '4/4');
    assert.equal(endgameView.zenith!.relicTally, tx('ui.books:zn_rl_tally', { n: 4 }) || '4/4 active');
    assert.equal(endgameView.zenith!.summonTally, tx('ui.books:zn_sm_tally', { n: 4 }) || '4/4 mastered');
    assert.equal(endgameView.zenith!.relics.filter((rl) => rl.active).length, 4);
    assert.equal(endgameView.zenith!.summons.filter((sm) => sm.mastered).length, 4);
    assert.equal(zenithFocusId(endgameView.zenith!), 'zn.rl.nightlord_eclipse_cenotaph');
    assert.equal(zenithRightFocusId(endgameView.zenith!), 'zn.sm.nightlord_astral_hand');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `zenith-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Star Avatars") and zn.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'zn.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts zn.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before zn.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(ZENITH_WORDS.rightTitle, rightHeadingNode.w),
      ZENITH_WORDS.rightTitle,
      `${w}x${h}: right heading "${ZENITH_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(ZENITH_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'zn.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: zn.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and zn.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'zn.tab.atlas',
      'zn.tab.horizon',
      'zn.tab.vanguard',
      'zn.tab.zenith',
      'zn.rf.all',
      'zn.rf.active',
      'zn.rf.sealed',
      'zn.left.tally',
      'zn.right.tally',
      'zn.sf.all',
      'zn.sf.solar',
      'zn.sf.frost',
      'zn.sf.storm',
      'zn.sf.void',
      'zn.rl.sunforged_sovereign_throne',
      'zn.rl.glacial_astrolabe_lectern',
      'zn.rl.tempest_spire_belltower',
      'zn.rl.nightlord_eclipse_cenotaph',
      'zn.sm.solar_phoenix_avatar',
      'zn.sm.glacial_leviathan_coil',
      'zn.sm.tempest_wyrm_spiral',
      'zn.sm.nightlord_astral_hand',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Zenith mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'zn.tab.zenith' && t.text === 'ZENITH'),
      `${w}x${h}: zn.tab.zenith renders "ZENITH" without truncation`,
    );

    // 2b. Starter Empty Filter: active when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveZenithJournal({
      standingMode: 'zenith',
      flags: new Set(),
      dim: 0,
      relicFilter: 'active',
      selectedRelicId: null,
      summonFilter: 'solar',
      selectedSummonId: 'solar_phoenix_avatar',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.zenith!.relicShortTally, '0/4');
    assert.equal(starterEmptyView.zenith!.relics.length, 0);
    assert.deepEqual(
      starterEmptyView.zenith!.summons.map((sm) => sm.id),
      ['solar_phoenix_avatar'],
    );
    assert.equal(zenithFocusId(starterEmptyView.zenith!), 'zn.rf.active');
    assert.equal(zenithRightFocusId(starterEmptyView.zenith!), 'zn.sm.solar_phoenix_avatar');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `zenith-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'zn.rl.empty'),
      `${w}x${h}: active filter at 0/4 mounts zn.rl.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'zn.sm.solar_phoenix_avatar'),
      `${w}x${h}: solar filter mounts zn.sm.solar_phoenix_avatar`,
    );

    // 2c. Endgame Empty Filter: sealed when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveZenithJournal({
      standingMode: 'zenith',
      flags: new Set(['citadel:all', 'zenith:all']),
      dim: 3,
      relicFilter: 'sealed',
      selectedRelicId: null,
      summonFilter: 'void',
      selectedSummonId: 'nightlord_astral_hand',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.zenith!.relics.length, 0);
    assert.deepEqual(
      endgameEmptyView.zenith!.summons.map((sm) => sm.id),
      ['nightlord_astral_hand'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `zenith-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'zn.rl.empty'),
      `${w}x${h}: sealed filter at 4/4 mounts zn.rl.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'zn.sm.nightlord_astral_hand'),
      `${w}x${h}: void filter mounts zn.sm.nightlord_astral_hand`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Zenith 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Zenith (ZENITH) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveZenithJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      relicFilter: 'all',
      selectedRelicId: null,
      summonFilter: 'all',
      selectedSummonId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.zenith (ZENITH) cleanly
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-zenith/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.zenith',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.zenith' && t.text === 'ZENITH'),
      `${w}x${h}: jr.atlas.zenith renders "ZENITH" with zero truncation`,
    );

    // Activate jr.atlas.zenith -> switches to standingMode: 'zenith'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.zenith')!.node);
    assert.equal(
      harness.state.standingMode,
      'zenith',
      `${w}x${h}: activating jr.atlas.zenith enters zenith mode`,
    );

    // 3b. Click every citadel seat filter chip (zn.rf.active / sealed / all)
    for (const rf of ['active', 'sealed', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `zn-pre-rf-${rf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `zn.rf.${rf}`);
      assert.ok(chip, `${w}x${h}: relic filter chip zn.rf.${rf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.relicFilter, rf);
      const nextView = harness.buildView();
      assert.equal(nextView.zenith!.relicFilter, rf);
      if (rf === 'active') assert.equal(nextView.zenith!.relics.length, 2);
      if (rf === 'sealed') assert.equal(nextView.zenith!.relics.length, 2);
      if (rf === 'all') assert.equal(nextView.zenith!.relics.length, 4);
      auditBookSpread(nextView, ui, w, h, `zn-rf-${rf}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental summon filter chip (zn.sf.solar / frost / storm / void / all)
    for (const sf of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `zn-pre-sf-${sf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `zn.sf.${sf}`);
      assert.ok(chip, `${w}x${h}: summon filter chip zn.sf.${sf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.summonFilter, sf);
      const nextView = harness.buildView();
      assert.equal(nextView.zenith!.summonFilter, sf);
      assert.equal(nextView.zenith!.summons.length, sf === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `zn-sf-${sf}/${w}x${h}`, violations);
    }

    // 3d. Click every citadel seat card (select & toggle off)
    for (const rlId of CITADEL_RELIC_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `zn-pre-rl-${rlId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `zn.rl.${rlId}`);
      assert.ok(card, `${w}x${h}: seat card zn.rl.${rlId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedRelicId, rlId);
      auditBookSpread(harness.buildView(), ui, w, h, `zn-rl-${rlId}/${w}x${h}`, violations);
    }
    // Re-click currently focused seat to verify toggle-off
    const curRlCard = auditBookSpread(harness.buildView(), ui, w, h, `zn-rl-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `zn.rl.${harness.state.selectedRelicId}`)!;
    activateNode(curRlCard.node);
    assert.equal(harness.state.selectedRelicId, null, `${w}x${h}: re-clicking seat toggles focus off`);

    // 3e. Click every star avatar card (select & toggle off)
    for (const smId of CELESTIAL_SUMMON_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `zn-pre-sm-${smId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `zn.sm.${smId}`);
      assert.ok(card, `${w}x${h}: avatar card zn.sm.${smId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedSummonId, smId);
      auditBookSpread(harness.buildView(), ui, w, h, `zn-sm-${smId}/${w}x${h}`, violations);
    }
    const curSmCard = auditBookSpread(harness.buildView(), ui, w, h, `zn-sm-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `zn.sm.${harness.state.selectedSummonId}`)!;
    activateNode(curSmCard.node);
    assert.equal(harness.state.selectedSummonId, null, `${w}x${h}: re-clicking avatar toggles selection off`);

    // 3f. Keyboard navigation: '1'..'4' select citadel seats 0..3 and focus zn.rl.*
    harness.state.selectedRelicId = null;
    for (let i = 0; i < CITADEL_RELIC_KEYS.length; i++) {
      const expectedRl = CITADEL_RELIC_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedRelicId, expectedRl);
      assert.equal(ui.focused(), `zn.rl.${expectedRl}`);
    }

    // Left-page focus (zn.rl.* / zn.rf.*): ArrowRight / ArrowLeft cycle seat filter chips
    ui.focusOn('zn.rf.all');
    harness.state.relicFilter = 'all';
    const kRfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-rfr1/${w}x${h}`, violations);
    kRfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.relicFilter, 'active');
    assert.equal(ui.focused(), 'zn.rf.active');

    const kRfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-rfr2/${w}x${h}`, violations);
    kRfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.relicFilter, 'sealed');
    assert.equal(ui.focused(), 'zn.rf.sealed');

    const kRfLeft = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-rfl1/${w}x${h}`, violations);
    kRfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.relicFilter, 'active');
    assert.equal(ui.focused(), 'zn.rf.active');

    // Enter on focused zn.rf.all restores 'all'
    ui.focusOn('zn.rf.all');
    const kEnterRf = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-enter-rf/${w}x${h}`, violations);
    kEnterRf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.relicFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through seats & Enter selects focused seat
    harness.state.selectedRelicId = 'sunforged_sovereign_throne';
    ui.focusOn('zn.rl.sunforged_sovereign_throne');
    const kRlDn = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-rldn/${w}x${h}`, violations);
    kRlDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedRelicId, 'glacial_astrolabe_lectern');
    assert.equal(ui.focused(), 'zn.rl.glacial_astrolabe_lectern');

    const kRlUp = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-rlup/${w}x${h}`, violations);
    kRlUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedRelicId, 'sunforged_sovereign_throne');
    assert.equal(ui.focused(), 'zn.rl.sunforged_sovereign_throne');

    // Enter on focused zn.rl.tempest_spire_belltower selects it
    ui.focusOn('zn.rl.tempest_spire_belltower');
    const kEnterRl = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-enter-rl/${w}x${h}`, violations);
    kEnterRl.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedRelicId, 'tempest_spire_belltower');

    // Right-page focus (zn.sf.* / zn.sm.*): ArrowRight / ArrowLeft cycle elemental avatar filters
    ui.focusOn('zn.sf.all');
    harness.state.summonFilter = 'all';
    const kSfR1 = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-sfr1/${w}x${h}`, violations);
    kSfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.summonFilter, 'solar');
    assert.equal(ui.focused(), 'zn.sf.solar');

    const kSfR2 = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-sfr2/${w}x${h}`, violations);
    kSfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.summonFilter, 'frost');
    assert.equal(ui.focused(), 'zn.sf.frost');

    const kSfL1 = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-sfl1/${w}x${h}`, violations);
    kSfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.summonFilter, 'solar');

    // Enter on focused zn.sf.all restores 'all'
    ui.focusOn('zn.sf.all');
    const kEnterSf = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-enter-sf/${w}x${h}`, violations);
    kEnterSf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.summonFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through avatars & Enter selects/toggles focused avatar
    harness.state.selectedSummonId = 'solar_phoenix_avatar';
    ui.focusOn('zn.sm.solar_phoenix_avatar');
    const kSmDn = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-smdn/${w}x${h}`, violations);
    kSmDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedSummonId, 'glacial_leviathan_coil');
    assert.equal(ui.focused(), 'zn.sm.glacial_leviathan_coil');

    const kSmUp = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-smup/${w}x${h}`, violations);
    kSmUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedSummonId, 'solar_phoenix_avatar');

    ui.focusOn('zn.sm.nightlord_astral_hand');
    const kEnterSm = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-enter-sm/${w}x${h}`, violations);
    kEnterSm.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSummonId, 'nightlord_astral_hand');

    // Enter again on already-selected avatar toggles selection off
    const kEnterSmOff = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-enter-sm-off/${w}x${h}`, violations);
    kEnterSmOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedSummonId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: horizon, vanguard, atlas -> round-trip to zenith
    ui.focusOn('zn.tab.horizon');
    const kTabHorizon = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-tab-hz/${w}x${h}`, violations);
    kTabHorizon.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'horizon');

    harness.state.standingMode = 'zenith';
    ui.focusOn('zn.tab.vanguard');
    const kTabVanguard = auditBookSpread(harness.buildView(), ui, w, h, `zn-k-tab-vg/${w}x${h}`, violations);
    kTabVanguard.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'vanguard');

    harness.state.standingMode = 'zenith';
    const znRound = auditBookSpread(harness.buildView(), ui, w, h, `zn-round/${w}x${h}`, violations);
    activateNode(znRound.nodes.find((n) => n.id === 'zn.tab.horizon')!.node);
    assert.equal(harness.state.standingMode, 'horizon');
    activateNode(znRound.nodes.find((n) => n.id === 'zn.tab.vanguard')!.node);
    assert.equal(harness.state.standingMode, 'vanguard');
    activateNode(znRound.nodes.find((n) => n.id === 'zn.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.zenith')!.node);
    assert.equal(harness.state.standingMode, 'zenith', `${w}x${h}: jr.atlas.zenith round-trips back to zenith`);
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Zenith navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:zn_* Catalog Coverage
// ============================================================================

test('all ui.books:zn_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedZnKeys = [
    'ui.books:zn_tab',
    'ui.books:zn_left_title',
    'ui.books:zn_right_title',
    'ui.books:zn_rf_all',
    'ui.books:zn_rf_active',
    'ui.books:zn_rf_sealed',
    'ui.books:zn_rl_short',
    'ui.books:zn_rl_tally',
    'ui.books:zn_rl_active',
    'ui.books:zn_rl_sealed',
    'ui.books:zn_rl_sel',
    'ui.books:zn_rl_pick',
    'ui.books:zn_rl_rad',
    'ui.books:zn_rl_empty',
    'ui.books:zn_rl_n.sunforged_sovereign_throne',
    'ui.books:zn_rl_n.glacial_astrolabe_lectern',
    'ui.books:zn_rl_n.tempest_spire_belltower',
    'ui.books:zn_rl_n.nightlord_eclipse_cenotaph',
    'ui.books:zn_rl_h.sunforged_sovereign_throne',
    'ui.books:zn_rl_h.glacial_astrolabe_lectern',
    'ui.books:zn_rl_h.tempest_spire_belltower',
    'ui.books:zn_rl_h.nightlord_eclipse_cenotaph',
    'ui.books:zn_rl_a.sunforged_sovereign_throne',
    'ui.books:zn_rl_a.glacial_astrolabe_lectern',
    'ui.books:zn_rl_a.tempest_spire_belltower',
    'ui.books:zn_rl_a.nightlord_eclipse_cenotaph',
    'ui.books:zn_sf_all',
    'ui.books:zn_sf_solar',
    'ui.books:zn_sf_frost',
    'ui.books:zn_sf_storm',
    'ui.books:zn_sf_void',
    'ui.books:zn_sm_tally',
    'ui.books:zn_sm_chg',
    'ui.books:zn_sm_rad',
    'ui.books:zn_sm_empty',
    'ui.books:zn_sm_n.solar_phoenix_avatar',
    'ui.books:zn_sm_n.glacial_leviathan_coil',
    'ui.books:zn_sm_n.tempest_wyrm_spiral',
    'ui.books:zn_sm_n.nightlord_astral_hand',
    'ui.books:zn_sm_s.solar_phoenix_avatar',
    'ui.books:zn_sm_s.glacial_leviathan_coil',
    'ui.books:zn_sm_s.tempest_wyrm_spiral',
    'ui.books:zn_sm_s.nightlord_astral_hand',
    'ui.books:zn_sm_c.solar_phoenix_avatar',
    'ui.books:zn_sm_c.glacial_leviathan_coil',
    'ui.books:zn_sm_c.tempest_wyrm_spiral',
    'ui.books:zn_sm_c.nightlord_astral_hand',
  ] as const;

  // Verify every ui.books:zn_* key present in the catalog is covered and audited
  const catalogZnKeys = textIds().filter((id) => id.startsWith('ui.books:zn_'));
  assert.ok(catalogZnKeys.length >= expectedZnKeys.length, 'catalog includes all ui.books:zn_* keys');

  const allAuditKeys = Array.from(new Set([...expectedZnKeys, ...catalogZnKeys]));
  const sampleSlots = { n: 4, m: 32, p: 100 };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertZenithPixelFontSafe(resolved, key, TEXT);
    assertZenithPixelFontSafe(resolved, key, SMALL);
  }
});
