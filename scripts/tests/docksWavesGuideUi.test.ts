// Milestone C29 QA Tests:
// 1. skyDocksModel & bladeWavesModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sky-Ship Docks: harbor_gondola_crane,
//    sky_skiff_mooring, siege_sun_ballista, rift_anchor_winch; all 4 Blade Waves:
//    solar_dawn_wave, glacial_moonlight_arc, tempest_gale_crescent, nightlord_destined_cleave;
//    exact travel speeds 22m/s, 20m/s, 26m/s, 24m/s; exact spans 6m, 5m, 7m, 8m;
//    exact elements solar, frost, storm, void).
// 2. Vanguard 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 active, 4/4 mastered, focused dock + focused wave), starter empty
//    filter (active when 0/4 + solar filter), endgame empty filter (unbuilt when 4/4 + void filter),
//    measure-based fit checks, horizontal gap >= 2px between right heading and vg.right.tally,
//    ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all vg.* nodes
//    (vg.tab.*, vg.df.*, vg.dk.*, vg.wf.*, vg.wv.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.vanguard
//    (DOCKS) with zero overlap/truncation, switches to 'vanguard', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across dock filters, docks, elemental wave
//    filters, blade waves (select/toggle), and tab jumps (atlas / armory / horizon) across
//    all 4 viewports.
// 4. Pixel-font safety & complete ui.books:vg_* catalog coverage:
//    every vg_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  BLADE_WAVE_KEYS,
  type BladeWaveKey,
  SKY_DOCK_FILTER_KEYS,
  SKY_DOCK_KEYS,
  type SkyDockFilterKey,
  type SkyDockKey,
  type VanguardSpreadView,
  type VanguardWords,
  WAVE_FILTER_KEYS,
  type WaveFilterKey,
  vanguardFocusId,
  vanguardLeftPage,
  vanguardPages,
  vanguardRightFocusId,
  vanguardRightPage,
} from '../../src/ui/kit/screens/books/vanguard';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  BLADE_WAVE_IDS,
  type BladeWaveId,
  type BladeWavesModel,
  SKY_DOCK_FILTERS,
  SKY_DOCK_IDS,
  type SkyDockFilter,
  type SkyDockId,
  type SkyDocksModel,
  WAVE_ELEMENT_FILTERS,
  type WaveElementFilter,
  bladeWavesModel,
  getDocksWavesRev,
  getDocksWavesState,
  normalizeBladeWaveId,
  normalizeSkyDockFilter,
  normalizeSkyDockId,
  normalizeWaveElementFilter,
  resetDocksWavesState,
  selectBladeWave,
  selectSkyDock,
  setSkyDockFilter,
  setWaveElementFilter,
  skyDocksModel,
} from '../../src/ui/models/docksWavesGuide';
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
 * Strict pixel-font safety check for Sky-Ship Docks & Blade Waves display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (vanguard.ts folds macrons via NFD).
 */
function assertVanguardPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedDockId',
  'elementFilter',
  'selectedWaveId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertVanguardPixelFontSafe(value, path, TEXT);
      assertVanguardPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.vanguard',
  'jr.atlas.g.',
  'vg.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('vg.'))) {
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
// 1. skyDocksModel & bladeWavesModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('skyDocksModel & bladeWavesModel cover fresh state, exact speeds/spans/elements, alias normalization, active/unbuilt & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetDocksWavesState();

  assert.deepEqual([...SKY_DOCK_IDS], [
    'harbor_gondola_crane',
    'sky_skiff_mooring',
    'siege_sun_ballista',
    'rift_anchor_winch',
  ]);
  assert.deepEqual([...SKY_DOCK_KEYS], [...SKY_DOCK_IDS]);
  assert.deepEqual([...SKY_DOCK_FILTERS], ['all', 'active', 'unbuilt']);
  assert.deepEqual([...SKY_DOCK_FILTER_KEYS], [...SKY_DOCK_FILTERS]);

  assert.deepEqual([...BLADE_WAVE_IDS], [
    'solar_dawn_wave',
    'glacial_moonlight_arc',
    'tempest_gale_crescent',
    'nightlord_destined_cleave',
  ]);
  assert.deepEqual([...BLADE_WAVE_KEYS], [...BLADE_WAVE_IDS]);
  assert.deepEqual([...WAVE_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...WAVE_FILTER_KEYS], [...WAVE_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 active docks & 0/4 mastered blade-waves + exact stats
  const freshDocks: SkyDocksModel = skyDocksModel({});
  assert.equal(freshDocks.filter, 'all');
  assert.equal(freshDocks.all.length, 4);
  assert.equal(freshDocks.entries.length, 4);
  assert.equal(freshDocks.activeCount, 0);
  assert.equal(freshDocks.totalCount, 4);
  assert.equal(freshDocks.shortTally, tx('ui.books:vg_dk_short', { n: 0 }) || '0/4');
  assert.equal(freshDocks.tallyText, tx('ui.books:vg_dk_tally', { n: 0 }) || '0/4 active');
  assert.equal(freshDocks.selectedDockId, null);

  for (let i = 0; i < SKY_DOCK_IDS.length; i++) {
    const dk = freshDocks.all[i];
    assert.equal(dk.id, SKY_DOCK_IDS[i]);
    assert.equal(dk.active, false);
    assert.equal(dk.selected, false);
    assert.equal(dk.statusLabel, tx('ui.books:vg_dk_plan') || 'Plan');
    assert.equal(dk.actionLabel, tx('ui.books:vg_dk_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshDocks, 'skyDocksModel(fresh)');

  const freshWaves: BladeWavesModel = bladeWavesModel({});
  assert.equal(freshWaves.elementFilter, 'all');
  assert.equal(freshWaves.all.length, 4);
  assert.equal(freshWaves.entries.length, 4);
  assert.equal(freshWaves.masteredCount, 0);
  assert.equal(freshWaves.totalCount, 4);
  assert.equal(freshWaves.tallyText, tx('ui.books:vg_wv_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshWaves.selectedWaveId, null);

  const expectedWaves: readonly [
    BladeWaveId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
    number,
    string,
  ][] = [
    ['solar_dawn_wave', 'solar', 22, '22m/s', 6, '6m'],
    ['glacial_moonlight_arc', 'frost', 20, '20m/s', 5, '5m'],
    ['tempest_gale_crescent', 'storm', 26, '26m/s', 7, '7m'],
    ['nightlord_destined_cleave', 'void', 24, '24m/s', 8, '8m'],
  ];
  for (let i = 0; i < expectedWaves.length; i++) {
    const [id, element, speedMps, speedText, spanM, spanText] = expectedWaves[i];
    const entry = freshWaves.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.speedMps, speedMps);
    assert.equal(entry.speedText, speedText);
    assert.equal(entry.spanM, spanM);
    assert.equal(entry.spanText, spanText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshWaves, 'bladeWavesModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const dockAliases: readonly [string | null | undefined, SkyDockId | null][] = [
    ['harbor_gondola_crane', 'harbor_gondola_crane'],
    ['harbor_gondola', 'harbor_gondola_crane'],
    ['harbor_crane', 'harbor_gondola_crane'],
    ['gondola_crane', 'harbor_gondola_crane'],
    ['harbor', 'harbor_gondola_crane'],
    ['gondola', 'harbor_gondola_crane'],
    ['crane', 'harbor_gondola_crane'],
    ['port', 'harbor_gondola_crane'],
    ['  HARBOR-CRANE  ', 'harbor_gondola_crane'],
    ['sky_skiff_mooring', 'sky_skiff_mooring'],
    ['sky_skiff', 'sky_skiff_mooring'],
    ['skiff_mooring', 'sky_skiff_mooring'],
    ['skiff', 'sky_skiff_mooring'],
    ['mooring', 'sky_skiff_mooring'],
    ['citadel', 'sky_skiff_mooring'],
    ['  Sky Mooring ', 'sky_skiff_mooring'],
    ['siege_sun_ballista', 'siege_sun_ballista'],
    ['siege_ballista', 'siege_sun_ballista'],
    ['sun_ballista', 'siege_sun_ballista'],
    ['ballista', 'siege_sun_ballista'],
    ['siege', 'siege_sun_ballista'],
    ['crucible', 'siege_sun_ballista'],
    ['  SUN-BALLISTA  ', 'siege_sun_ballista'],
    ['rift_anchor_winch', 'rift_anchor_winch'],
    ['rift_anchor', 'rift_anchor_winch'],
    ['anchor_winch', 'rift_anchor_winch'],
    ['winch', 'rift_anchor_winch'],
    ['anchor', 'rift_anchor_winch'],
    ['abyss', 'rift_anchor_winch'],
    ['  Rift Winch ', 'rift_anchor_winch'],
    ['', null],
    ['   ', null],
    ['unknown_dock', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of dockAliases) {
    assert.equal(normalizeSkyDockId(raw), expected, `normalizeSkyDockId(${JSON.stringify(raw)})`);
  }

  const dockFilterAliases: readonly [string | null | undefined, SkyDockFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['active', 'active'],
    ['built', 'active'],
    ['ready', 'active'],
    ['online', 'active'],
    ['rigged', 'active'],
    ['  BUILT  ', 'active'],
    ['unbuilt', 'unbuilt'],
    ['plan', 'unbuilt'],
    ['planned', 'unbuilt'],
    ['locked', 'unbuilt'],
    ['inactive', 'unbuilt'],
    ['pending', 'unbuilt'],
    ['  PLAN  ', 'unbuilt'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of dockFilterAliases) {
    assert.equal(
      normalizeSkyDockFilter(raw),
      expected,
      `normalizeSkyDockFilter(${JSON.stringify(raw)})`,
    );
  }

  const waveAliases: readonly [string | null | undefined, BladeWaveId | null][] = [
    ['solar_dawn_wave', 'solar_dawn_wave'],
    ['solar_dawn', 'solar_dawn_wave'],
    ['solar_wave', 'solar_dawn_wave'],
    ['dawn_wave', 'solar_dawn_wave'],
    ['dawn', 'solar_dawn_wave'],
    ['luminarch', 'solar_dawn_wave'],
    ['  SOLAR-DAWN  ', 'solar_dawn_wave'],
    ['glacial_moonlight_arc', 'glacial_moonlight_arc'],
    ['glacial_moonlight', 'glacial_moonlight_arc'],
    ['moonlight_arc', 'glacial_moonlight_arc'],
    ['moonlight', 'glacial_moonlight_arc'],
    ['glacies', 'glacial_moonlight_arc'],
    ['  Glacial Arc ', 'glacial_moonlight_arc'],
    ['tempest_gale_crescent', 'tempest_gale_crescent'],
    ['tempest_gale', 'tempest_gale_crescent'],
    ['gale_crescent', 'tempest_gale_crescent'],
    ['gale', 'tempest_gale_crescent'],
    ['crescent', 'tempest_gale_crescent'],
    ['  TEMPEST-CRESCENT  ', 'tempest_gale_crescent'],
    ['nightlord_destined_cleave', 'nightlord_destined_cleave'],
    ['nightlord_destined', 'nightlord_destined_cleave'],
    ['destined_cleave', 'nightlord_destined_cleave'],
    ['cleave', 'nightlord_destined_cleave'],
    ['scythe', 'nightlord_destined_cleave'],
    ['kalanasa', 'nightlord_destined_cleave'],
    ['  Destined Cleave ', 'nightlord_destined_cleave'],
    ['', null],
    ['   ', null],
    ['unknown_wave', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of waveAliases) {
    assert.equal(normalizeBladeWaveId(raw), expected, `normalizeBladeWaveId(${JSON.stringify(raw)})`);
  }

  const waveFilterAliases: readonly [string | null | undefined, WaveElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['dawn', 'solar'],
    ['radiant', 'solar'],
    ['  SOLAR  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['moonlight', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['scythe', 'void'],
    ['  SCYTHE  ', 'void'],
    ['', null],
    ['   ', null],
    ['fire_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of waveFilterAliases) {
    assert.equal(
      normalizeWaveElementFilter(raw),
      expected,
      `normalizeWaveElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Readiness filtering (all, active, unbuilt) + empty filter states & progression sources
  const emptyActive = skyDocksModel({ flags: new Set(), filter: 'active' });
  assert.equal(emptyActive.filter, 'active');
  assert.equal(emptyActive.all.length, 4);
  assert.equal(emptyActive.entries.length, 0, 'active filter returns 0 entries at 0/4 active');
  assert.equal(emptyActive.activeCount, 0);

  const allUnbuilt = skyDocksModel({ flags: new Set(), filter: 'unbuilt' });
  assert.equal(allUnbuilt.entries.length, 4, 'unbuilt filter returns all 4 at 0/4 active');

  // Partial 2/4 via world/boss flags
  const midActive = skyDocksModel({
    flags: new Set(['port_built', 'domain_frost_cleared']),
    filter: 'active',
    selectedDockId: 'siege_sun_ballista',
  });
  assert.equal(midActive.activeCount, 2);
  assert.equal(midActive.shortTally, '2/4');
  assert.deepEqual(
    midActive.entries.map((dk) => dk.id),
    ['harbor_gondola_crane', 'siege_sun_ballista'],
  );
  assert.equal(midActive.entries[1].selected, true);
  assert.equal(midActive.entries[1].actionLabel, tx('ui.books:vg_dk_sel') || 'Focused');
  assert.equal(midActive.entries[1].statusLabel, tx('ui.books:vg_dk_active') || 'Active');

  const midUnbuilt = skyDocksModel({
    flags: new Set(['port_built', 'domain_frost_cleared']),
    filter: 'unbuilt',
  });
  assert.deepEqual(
    midUnbuilt.entries.map((dk) => dk.id),
    ['sky_skiff_mooring', 'rift_anchor_winch'],
  );

  // Explicit activeIds alias resolution
  const aliasActive = skyDocksModel({
    activeIds: ['crane', 'winch'],
  });
  assert.equal(aliasActive.activeCount, 2);
  assert.deepEqual(
    aliasActive.all.map((dk) => dk.active),
    [true, false, false, true],
  );

  // Full 4/4 via dock:all -> unbuilt filter empty
  const fullDocks = skyDocksModel({
    flags: new Set(['dock:all']),
    selectedDockId: 'rift_anchor_winch',
  });
  assert.equal(fullDocks.activeCount, 4);
  assert.equal(fullDocks.shortTally, '4/4');
  assert.equal(fullDocks.tallyText, tx('ui.books:vg_dk_tally', { n: 4 }) || '4/4 active');
  assert.ok(fullDocks.all.every((dk) => dk.active));
  assert.equal(fullDocks.all[3].selected, true);
  assertAllDisplayStringsSafe(fullDocks, 'skyDocksModel(full)');

  const fullUnbuiltEmpty = skyDocksModel({
    flags: new Set(['dock:all']),
    filter: 'unbuilt',
  });
  assert.equal(fullUnbuiltEmpty.entries.length, 0, 'unbuilt filter returns 0 entries at 4/4 active');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<WaveElementFilter, readonly BladeWaveId[]>> = {
    all: BLADE_WAVE_IDS,
    solar: ['solar_dawn_wave'],
    frost: ['glacial_moonlight_arc'],
    storm: ['tempest_gale_crescent'],
    void: ['nightlord_destined_cleave'],
  };
  for (const el of WAVE_ELEMENT_FILTERS) {
    const wm = bladeWavesModel({
      flags: new Set(['wave:all']),
      elementFilter: el,
    });
    assert.equal(wm.elementFilter, el);
    assert.equal(wm.all.length, 4);
    assert.equal(wm.masteredCount, 4);
    assert.deepEqual(
      wm.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching blade wave(s)`,
    );
    assertAllDisplayStringsSafe(wm, `bladeWavesModel(filter:${el})`);
  }

  // Partial wave mastery via boss flags and masteredIds aliases
  const midWaves = bladeWavesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedWaveId: 'glacial_moonlight_arc',
  });
  assert.equal(midWaves.masteredCount, 2);
  assert.equal(midWaves.tallyText, tx('ui.books:vg_wv_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midWaves.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midWaves.all[1].selected, true);

  const aliasWaves = bladeWavesModel({
    masteredIds: ['gale', 'kalanasa'],
  });
  assert.equal(aliasWaves.masteredCount, 2);
  assert.deepEqual(
    aliasWaves.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const dfLog: SkyDockFilter[] = [];
  const dkLog: SkyDockId[] = [];
  const wfLog: WaveElementFilter[] = [];
  const wvLog: BladeWaveId[] = [];
  const revBeforeCustom = getDocksWavesRev();

  const customDk = skyDocksModel({
    filter: 'active',
    selectedDockId: 'siege_sun_ballista',
    onFilter: (f) => dfLog.push(f),
    onSelectDock: (id) => dkLog.push(id),
  });
  customDk.onFilter('unbuilt');
  customDk.onSelectDock('rift_anchor_winch');

  const customWv = bladeWavesModel({
    elementFilter: 'storm',
    selectedWaveId: 'tempest_gale_crescent',
    onElementFilter: (el) => wfLog.push(el),
    onSelectWave: (id) => wvLog.push(id),
  });
  customWv.onElementFilter('void');
  customWv.onSelectWave('nightlord_destined_cleave');

  assert.deepEqual(dfLog, ['unbuilt']);
  assert.deepEqual(dkLog, ['rift_anchor_winch']);
  assert.deepEqual(wfLog, ['void']);
  assert.deepEqual(wvLog, ['nightlord_destined_cleave']);
  assert.equal(getDocksWavesRev(), revBeforeCustom, 'custom callbacks do not mutate module store');

  // 1f. Store transitions: setSkyDockFilter, selectSkyDock toggle on/off, setWaveElementFilter,
  //     selectBladeWave toggle on/off, getDocksWavesRev bumps, resetDocksWavesState
  resetDocksWavesState();
  let rev = getDocksWavesRev();
  assert.deepEqual(getDocksWavesState(), {
    dockFilter: 'all',
    selectedDockId: null,
    waveFilter: 'all',
    selectedWaveId: null,
  });

  setSkyDockFilter('all');
  assert.equal(getDocksWavesRev(), rev, 'setting identical dockFilter is a no-op');
  setSkyDockFilter('active');
  assert.equal(getDocksWavesRev(), ++rev, 'setSkyDockFilter bumps rev');
  assert.equal(getDocksWavesState().dockFilter, 'active');

  selectSkyDock('harbor_gondola_crane');
  assert.equal(getDocksWavesRev(), ++rev, 'selectSkyDock selects and bumps rev');
  assert.equal(getDocksWavesState().selectedDockId, 'harbor_gondola_crane');

  // Toggle off when selecting the already-selected sky-dock
  selectSkyDock('harbor_gondola_crane');
  assert.equal(getDocksWavesRev(), ++rev, 'selectSkyDock toggles off when re-selected');
  assert.equal(getDocksWavesState().selectedDockId, null);

  selectSkyDock(null);
  assert.equal(getDocksWavesRev(), rev, 'selectSkyDock(null) when already null is idempotent');

  selectSkyDock('siege_sun_ballista');
  assert.equal(getDocksWavesRev(), ++rev);
  selectSkyDock(null);
  assert.equal(getDocksWavesRev(), ++rev, 'selectSkyDock(null) clears active selection');
  assert.equal(getDocksWavesState().selectedDockId, null);

  setWaveElementFilter('all');
  assert.equal(getDocksWavesRev(), rev, 'setting identical waveFilter is a no-op');
  setWaveElementFilter('frost');
  assert.equal(getDocksWavesRev(), ++rev, 'setWaveElementFilter bumps rev');
  assert.equal(getDocksWavesState().waveFilter, 'frost');

  selectBladeWave('nightlord_destined_cleave');
  assert.equal(getDocksWavesRev(), ++rev, 'selectBladeWave selects and bumps rev');
  assert.equal(getDocksWavesState().selectedWaveId, 'nightlord_destined_cleave');

  // Toggle off when selecting the already-selected blade wave
  selectBladeWave('nightlord_destined_cleave');
  assert.equal(getDocksWavesRev(), ++rev, 'selectBladeWave toggles off when re-selected');
  assert.equal(getDocksWavesState().selectedWaveId, null);

  selectBladeWave(null);
  assert.equal(getDocksWavesRev(), rev, 'selectBladeWave(null) when already null is idempotent');

  selectBladeWave('solar_dawn_wave');
  assert.equal(getDocksWavesRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeDk = skyDocksModel();
  assert.equal(storeDk.filter, 'active');
  storeDk.onFilter('unbuilt');
  assert.equal(getDocksWavesRev(), ++rev);
  storeDk.onSelectDock('rift_anchor_winch');
  assert.equal(getDocksWavesRev(), ++rev);
  assert.equal(getDocksWavesState().selectedDockId, 'rift_anchor_winch');

  const storeWv = bladeWavesModel();
  assert.equal(storeWv.elementFilter, 'frost');
  assert.equal(storeWv.selectedWaveId, 'solar_dawn_wave');
  storeWv.onElementFilter('void');
  assert.equal(getDocksWavesRev(), ++rev);
  storeWv.onSelectWave('tempest_gale_crescent');
  assert.equal(getDocksWavesRev(), ++rev);
  assert.equal(getDocksWavesState().selectedWaveId, 'tempest_gale_crescent');

  resetDocksWavesState();
  assert.equal(getDocksWavesRev(), ++rev, 'resetDocksWavesState bumps rev when dirty');
  assert.deepEqual(getDocksWavesState(), {
    dockFilter: 'all',
    selectedDockId: null,
    waveFilter: 'all',
    selectedWaveId: null,
  });
  resetDocksWavesState();
  assert.equal(getDocksWavesRev(), rev, 'second resetDocksWavesState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Vanguard Interactive Harness for Tests 2 & 3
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

const VANGUARD_WORDS: VanguardWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  armoryTab: tx('ui.books:ar_tab') || 'ARMORY',
  horizonTab: tx('ui.books:hz_tab') || 'HORIZON',
  vanguardTab: tx('ui.books:vg_tab') || 'DOCKS',
  leftTitle: tx('ui.books:vg_left_title') || 'Sky Docks',
  rightTitle: tx('ui.books:vg_right_title') || 'Blade Waves',
  dockFilters: {
    all: tx('ui.books:vg_df_all') || 'ALL',
    active: tx('ui.books:vg_df_active') || 'ACTIVE',
    unbuilt: tx('ui.books:vg_df_unbuilt') || 'PLAN',
  },
  waveFilters: {
    all: tx('ui.books:vg_wf_all') || 'ALL',
    solar: tx('ui.books:vg_wf_solar') || 'SOLAR',
    frost: tx('ui.books:vg_wf_frost') || 'FROST',
    storm: tx('ui.books:vg_wf_storm') || 'STORM',
    void: tx('ui.books:vg_wf_void') || 'VOID',
  },
  emptyDock: tx('ui.books:vg_dk_empty') || 'No docks in this filter',
  emptyWave: tx('ui.books:vg_wv_empty') || 'No waves in this element',
};

function createInteractiveVanguardJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  activeIds?: readonly string[];
  masteredIds?: readonly string[];
  dockFilter?: SkyDockFilterKey;
  selectedDockId?: SkyDockKey | null;
  waveFilter?: WaveFilterKey;
  selectedWaveId?: BladeWaveKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    dockFilter: (opts.dockFilter ?? 'all') as SkyDockFilterKey,
    selectedDockId:
      opts.selectedDockId !== undefined
        ? opts.selectedDockId
        : (null as SkyDockKey | null),
    waveFilter: (opts.waveFilter ?? 'all') as WaveFilterKey,
    selectedWaveId:
      opts.selectedWaveId !== undefined
        ? opts.selectedWaveId
        : (null as BladeWaveKey | null),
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

    const dm = skyDocksModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      activeIds: opts.activeIds,
      filter: state.dockFilter,
      selectedDockId: state.selectedDockId,
      onFilter: (f) => {
        state.dockFilter = f;
      },
      onSelectDock: (id) => {
        state.selectedDockId =
          opts.toggleSelection && state.selectedDockId === id ? null : id;
      },
    });

    const wm = bladeWavesModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.waveFilter,
      selectedWaveId: state.selectedWaveId,
      onElementFilter: (el) => {
        state.waveFilter = el;
      },
      onSelectWave: (id) => {
        state.selectedWaveId =
          opts.toggleSelection && state.selectedWaveId === id ? null : id;
      },
    });

    const vanguard: VanguardSpreadView = {
      dockFilter: dm.filter,
      docks: dm.entries.map((dk) => ({
        id: dk.id,
        name: dk.name,
        zoneLabel: dk.zoneLabel,
        perkSummary: dk.perkSummary,
        active: dk.active,
        statusLabel: dk.statusLabel,
        selected: dk.selected,
        actionLabel: dk.actionLabel,
        accent: dk.accent,
      })),
      dockShortTally: dm.shortTally,
      dockTally: dm.tallyText,
      selectedDockId: dm.selectedDockId,
      waveFilter: wm.elementFilter,
      waves: wm.entries.map((wv) => ({
        id: wv.id,
        element: wv.element,
        name: wv.name,
        speedMps: wv.speedMps,
        speedText: wv.speedText,
        spanM: wv.spanM,
        spanText: wv.spanText,
        arcSummary: wv.arcSummary,
        counterCue: wv.counterCue,
        mastered: wv.mastered,
        selected: wv.selected,
        accent: wv.accent,
      })),
      waveTally: wm.tallyText,
      selectedWaveId: wm.selectedWaveId,
      words: VANGUARD_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onArmoryMode: () => {
        state.standingMode = 'armory';
      },
      onHorizonMode: () => {
        state.standingMode = 'horizon';
      },
      onDockFilter: (f) => dm.onFilter(f),
      onSelectDock: (id) => dm.onSelectDock(id),
      onWaveFilter: (el) => wm.onElementFilter(el),
      onSelectWave: (id) => wm.onSelectWave(id),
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
      vanguard,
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
// 2. Vanguard 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('vanguard 2-page spread renders endgame (4/4 active, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof vanguardPages, 'function');
  assert.equal(typeof vanguardLeftPage, 'function');
  assert.equal(typeof vanguardRightPage, 'function');
  assert.equal(typeof vanguardFocusId, 'function');
  assert.equal(typeof vanguardRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(VANGUARD_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(VANGUARD_WORDS.armoryTab, SMALL) <= 26, 'armoryTab (ARMORY) fits 30px pill');
  assert.ok(measure(VANGUARD_WORDS.horizonTab, SMALL) <= 30, 'horizonTab (HORIZON) fits 34px pill');
  assert.ok(measure(VANGUARD_WORDS.vanguardTab, SMALL) <= 26, 'vanguardTab (DOCKS) fits 30px pill');
  assert.ok(measure(VANGUARD_WORDS.dockFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(VANGUARD_WORDS.dockFilters.active, SMALL) <= 28, 'ACTIVE fits 32px chip');
  assert.ok(measure(VANGUARD_WORDS.dockFilters.unbuilt, SMALL) <= 22, 'PLAN fits 26px chip');
  assert.ok(measure(VANGUARD_WORDS.waveFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(VANGUARD_WORDS.waveFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(VANGUARD_WORDS.waveFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(VANGUARD_WORDS.waveFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(VANGUARD_WORDS.waveFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 active + 4/4 mastered + focused dock & focused wave
    const endgameHarness = createInteractiveVanguardJournal({
      standingMode: 'vanguard',
      flags: new Set([
        'dock:all',
        'wave:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      dockFilter: 'all',
      selectedDockId: 'rift_anchor_winch',
      waveFilter: 'all',
      selectedWaveId: 'nightlord_destined_cleave',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.vanguard!.dockShortTally, '4/4');
    assert.equal(endgameView.vanguard!.dockTally, tx('ui.books:vg_dk_tally', { n: 4 }) || '4/4 active');
    assert.equal(endgameView.vanguard!.waveTally, tx('ui.books:vg_wv_tally', { n: 4 }) || '4/4 mastered');
    assert.equal(endgameView.vanguard!.docks.filter((dk) => dk.active).length, 4);
    assert.equal(endgameView.vanguard!.waves.filter((wv) => wv.mastered).length, 4);
    assert.equal(vanguardFocusId(endgameView.vanguard!), 'vg.dk.rift_anchor_winch');
    assert.equal(vanguardRightFocusId(endgameView.vanguard!), 'vg.wv.nightlord_destined_cleave');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `vanguard-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Blade Waves") and vg.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'vg.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts vg.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before vg.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(VANGUARD_WORDS.rightTitle, rightHeadingNode.w),
      VANGUARD_WORDS.rightTitle,
      `${w}x${h}: right heading "${VANGUARD_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(VANGUARD_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'vg.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: vg.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and vg.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'vg.tab.atlas',
      'vg.tab.armory',
      'vg.tab.horizon',
      'vg.tab.vanguard',
      'vg.df.all',
      'vg.df.active',
      'vg.df.unbuilt',
      'vg.left.tally',
      'vg.right.tally',
      'vg.wf.all',
      'vg.wf.solar',
      'vg.wf.frost',
      'vg.wf.storm',
      'vg.wf.void',
      'vg.dk.harbor_gondola_crane',
      'vg.dk.sky_skiff_mooring',
      'vg.dk.siege_sun_ballista',
      'vg.dk.rift_anchor_winch',
      'vg.wv.solar_dawn_wave',
      'vg.wv.glacial_moonlight_arc',
      'vg.wv.tempest_gale_crescent',
      'vg.wv.nightlord_destined_cleave',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Vanguard mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'vg.tab.vanguard' && t.text === 'DOCKS'),
      `${w}x${h}: vg.tab.vanguard renders "DOCKS" without truncation`,
    );

    // 2b. Starter Empty Filter: active when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveVanguardJournal({
      standingMode: 'vanguard',
      flags: new Set(),
      dim: 0,
      dockFilter: 'active',
      selectedDockId: null,
      waveFilter: 'solar',
      selectedWaveId: 'solar_dawn_wave',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.vanguard!.dockShortTally, '0/4');
    assert.equal(starterEmptyView.vanguard!.docks.length, 0);
    assert.deepEqual(
      starterEmptyView.vanguard!.waves.map((wv) => wv.id),
      ['solar_dawn_wave'],
    );
    assert.equal(vanguardFocusId(starterEmptyView.vanguard!), 'vg.df.active');
    assert.equal(vanguardRightFocusId(starterEmptyView.vanguard!), 'vg.wv.solar_dawn_wave');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `vanguard-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'vg.dk.empty'),
      `${w}x${h}: active filter at 0/4 mounts vg.dk.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'vg.wv.solar_dawn_wave'),
      `${w}x${h}: solar filter mounts vg.wv.solar_dawn_wave`,
    );

    // 2c. Endgame Empty Filter: unbuilt when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveVanguardJournal({
      standingMode: 'vanguard',
      flags: new Set(['dock:all', 'wave:all']),
      dim: 3,
      dockFilter: 'unbuilt',
      selectedDockId: null,
      waveFilter: 'void',
      selectedWaveId: 'nightlord_destined_cleave',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.vanguard!.docks.length, 0);
    assert.deepEqual(
      endgameEmptyView.vanguard!.waves.map((wv) => wv.id),
      ['nightlord_destined_cleave'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `vanguard-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'vg.dk.empty'),
      `${w}x${h}: unbuilt filter at 4/4 mounts vg.dk.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'vg.wv.nightlord_destined_cleave'),
      `${w}x${h}: void filter mounts vg.wv.nightlord_destined_cleave`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Vanguard 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Vanguard (DOCKS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveVanguardJournal({
      standingMode: 'atlas',
      flags: new Set(['port_built', 'domain_frost_cleared']),
      dim: 1,
      dockFilter: 'all',
      selectedDockId: null,
      waveFilter: 'all',
      selectedWaveId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.vanguard (DOCKS) cleanly
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-vanguard/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.vanguard',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.vanguard' && t.text === 'DOCKS'),
      `${w}x${h}: jr.atlas.vanguard renders "DOCKS" with zero truncation`,
    );

    // Activate jr.atlas.vanguard -> switches to standingMode: 'vanguard'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.vanguard')!.node);
    assert.equal(
      harness.state.standingMode,
      'vanguard',
      `${w}x${h}: activating jr.atlas.vanguard enters vanguard mode`,
    );

    // 3b. Click every sky-dock filter chip (vg.df.active / unbuilt / all)
    for (const df of ['active', 'unbuilt', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `vg-pre-df-${df}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `vg.df.${df}`);
      assert.ok(chip, `${w}x${h}: dock filter chip vg.df.${df} present`);
      activateNode(chip.node);
      assert.equal(harness.state.dockFilter, df);
      const nextView = harness.buildView();
      assert.equal(nextView.vanguard!.dockFilter, df);
      if (df === 'active') assert.equal(nextView.vanguard!.docks.length, 2);
      if (df === 'unbuilt') assert.equal(nextView.vanguard!.docks.length, 2);
      if (df === 'all') assert.equal(nextView.vanguard!.docks.length, 4);
      auditBookSpread(nextView, ui, w, h, `vg-df-${df}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental wave filter chip (vg.wf.solar / frost / storm / void / all)
    for (const wf of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `vg-pre-wf-${wf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `vg.wf.${wf}`);
      assert.ok(chip, `${w}x${h}: wave filter chip vg.wf.${wf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.waveFilter, wf);
      const nextView = harness.buildView();
      assert.equal(nextView.vanguard!.waveFilter, wf);
      assert.equal(nextView.vanguard!.waves.length, wf === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `vg-wf-${wf}/${w}x${h}`, violations);
    }

    // 3d. Click every sky-dock card (select & toggle off)
    for (const dkId of SKY_DOCK_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `vg-pre-dk-${dkId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `vg.dk.${dkId}`);
      assert.ok(card, `${w}x${h}: dock card vg.dk.${dkId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedDockId, dkId);
      auditBookSpread(harness.buildView(), ui, w, h, `vg-dk-${dkId}/${w}x${h}`, violations);
    }
    // Re-click currently focused dock to verify toggle-off
    const curDkCard = auditBookSpread(harness.buildView(), ui, w, h, `vg-dk-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `vg.dk.${harness.state.selectedDockId}`)!;
    activateNode(curDkCard.node);
    assert.equal(harness.state.selectedDockId, null, `${w}x${h}: re-clicking dock toggles focus off`);

    // 3e. Click every blade-wave card (select & toggle off)
    for (const wvId of BLADE_WAVE_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `vg-pre-wv-${wvId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `vg.wv.${wvId}`);
      assert.ok(card, `${w}x${h}: wave card vg.wv.${wvId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedWaveId, wvId);
      auditBookSpread(harness.buildView(), ui, w, h, `vg-wv-${wvId}/${w}x${h}`, violations);
    }
    const curWvCard = auditBookSpread(harness.buildView(), ui, w, h, `vg-wv-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `vg.wv.${harness.state.selectedWaveId}`)!;
    activateNode(curWvCard.node);
    assert.equal(harness.state.selectedWaveId, null, `${w}x${h}: re-clicking wave toggles selection off`);

    // 3f. Keyboard navigation: '1'..'4' select docks 0..3 and focus vg.dk.*
    harness.state.selectedDockId = null;
    for (let i = 0; i < SKY_DOCK_KEYS.length; i++) {
      const expectedDk = SKY_DOCK_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedDockId, expectedDk);
      assert.equal(ui.focused(), `vg.dk.${expectedDk}`);
    }

    // Left-page focus (vg.dk.* / vg.df.*): ArrowRight / ArrowLeft cycle dock filter chips
    ui.focusOn('vg.df.all');
    harness.state.dockFilter = 'all';
    const kDfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-dfr1/${w}x${h}`, violations);
    kDfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.dockFilter, 'active');
    assert.equal(ui.focused(), 'vg.df.active');

    const kDfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-dfr2/${w}x${h}`, violations);
    kDfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.dockFilter, 'unbuilt');
    assert.equal(ui.focused(), 'vg.df.unbuilt');

    const kDfLeft = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-dfl1/${w}x${h}`, violations);
    kDfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.dockFilter, 'active');
    assert.equal(ui.focused(), 'vg.df.active');

    // Enter on focused vg.df.all restores 'all'
    ui.focusOn('vg.df.all');
    const kEnterDf = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-enter-df/${w}x${h}`, violations);
    kEnterDf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.dockFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through docks & Enter selects/toggles focused dock
    harness.state.selectedDockId = 'harbor_gondola_crane';
    ui.focusOn('vg.dk.harbor_gondola_crane');
    const kDkDn = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-dkdn/${w}x${h}`, violations);
    kDkDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedDockId, 'sky_skiff_mooring');
    assert.equal(ui.focused(), 'vg.dk.sky_skiff_mooring');

    const kDkUp = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-dkup/${w}x${h}`, violations);
    kDkUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedDockId, 'harbor_gondola_crane');
    assert.equal(ui.focused(), 'vg.dk.harbor_gondola_crane');

    // Enter on focused vg.dk.siege_sun_ballista selects it
    ui.focusOn('vg.dk.siege_sun_ballista');
    const kEnterDk = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-enter-dk/${w}x${h}`, violations);
    kEnterDk.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedDockId, 'siege_sun_ballista');

    // Right-page focus (vg.wf.* / vg.wv.*): ArrowRight / ArrowLeft cycle elemental wave filters
    ui.focusOn('vg.wf.all');
    harness.state.waveFilter = 'all';
    const kWfR1 = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-wfr1/${w}x${h}`, violations);
    kWfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.waveFilter, 'solar');
    assert.equal(ui.focused(), 'vg.wf.solar');

    const kWfR2 = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-wfr2/${w}x${h}`, violations);
    kWfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.waveFilter, 'frost');
    assert.equal(ui.focused(), 'vg.wf.frost');

    const kWfL1 = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-wfl1/${w}x${h}`, violations);
    kWfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.waveFilter, 'solar');

    // Enter on focused vg.wf.all restores 'all'
    ui.focusOn('vg.wf.all');
    const kEnterWf = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-enter-wf/${w}x${h}`, violations);
    kEnterWf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.waveFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through waves & Enter selects/toggles focused wave
    harness.state.selectedWaveId = 'solar_dawn_wave';
    ui.focusOn('vg.wv.solar_dawn_wave');
    const kWvDn = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-wvdn/${w}x${h}`, violations);
    kWvDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedWaveId, 'glacial_moonlight_arc');
    assert.equal(ui.focused(), 'vg.wv.glacial_moonlight_arc');

    const kWvUp = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-wvup/${w}x${h}`, violations);
    kWvUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedWaveId, 'solar_dawn_wave');

    ui.focusOn('vg.wv.nightlord_destined_cleave');
    const kEnterWv = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-enter-wv/${w}x${h}`, violations);
    kEnterWv.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedWaveId, 'nightlord_destined_cleave');

    // Enter again on already-selected wave toggles selection off
    const kEnterWvOff = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-enter-wv-off/${w}x${h}`, violations);
    kEnterWvOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedWaveId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: armory, horizon, atlas -> round-trip to vanguard
    ui.focusOn('vg.tab.armory');
    const kTabArmory = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-tab-ar/${w}x${h}`, violations);
    kTabArmory.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'armory');

    harness.state.standingMode = 'vanguard';
    ui.focusOn('vg.tab.horizon');
    const kTabHorizon = auditBookSpread(harness.buildView(), ui, w, h, `vg-k-tab-hz/${w}x${h}`, violations);
    kTabHorizon.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'horizon');

    harness.state.standingMode = 'vanguard';
    const vgRound = auditBookSpread(harness.buildView(), ui, w, h, `vg-round/${w}x${h}`, violations);
    activateNode(vgRound.nodes.find((n) => n.id === 'vg.tab.armory')!.node);
    assert.equal(harness.state.standingMode, 'armory');
    activateNode(vgRound.nodes.find((n) => n.id === 'vg.tab.horizon')!.node);
    assert.equal(harness.state.standingMode, 'horizon');
    activateNode(vgRound.nodes.find((n) => n.id === 'vg.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.vanguard')!.node);
    assert.equal(harness.state.standingMode, 'vanguard', `${w}x${h}: jr.atlas.vanguard round-trips back to vanguard`);
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Vanguard navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:vg_* Catalog Coverage
// ============================================================================

test('all ui.books:vg_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedVgKeys = [
    'ui.books:vg_tab',
    'ui.books:vg_left_title',
    'ui.books:vg_right_title',
    'ui.books:vg_df_all',
    'ui.books:vg_df_active',
    'ui.books:vg_df_unbuilt',
    'ui.books:vg_dk_short',
    'ui.books:vg_dk_tally',
    'ui.books:vg_dk_active',
    'ui.books:vg_dk_plan',
    'ui.books:vg_dk_sel',
    'ui.books:vg_dk_pick',
    'ui.books:vg_dk_empty',
    'ui.books:vg_dk_n.harbor_gondola_crane',
    'ui.books:vg_dk_n.sky_skiff_mooring',
    'ui.books:vg_dk_n.siege_sun_ballista',
    'ui.books:vg_dk_n.rift_anchor_winch',
    'ui.books:vg_dk_z.harbor_gondola_crane',
    'ui.books:vg_dk_z.sky_skiff_mooring',
    'ui.books:vg_dk_z.siege_sun_ballista',
    'ui.books:vg_dk_z.rift_anchor_winch',
    'ui.books:vg_dk_p.harbor_gondola_crane',
    'ui.books:vg_dk_p.sky_skiff_mooring',
    'ui.books:vg_dk_p.siege_sun_ballista',
    'ui.books:vg_dk_p.rift_anchor_winch',
    'ui.books:vg_wf_all',
    'ui.books:vg_wf_solar',
    'ui.books:vg_wf_frost',
    'ui.books:vg_wf_storm',
    'ui.books:vg_wf_void',
    'ui.books:vg_wv_tally',
    'ui.books:vg_wv_spd',
    'ui.books:vg_wv_span',
    'ui.books:vg_wv_empty',
    'ui.books:vg_wv_n.solar_dawn_wave',
    'ui.books:vg_wv_n.glacial_moonlight_arc',
    'ui.books:vg_wv_n.tempest_gale_crescent',
    'ui.books:vg_wv_n.nightlord_destined_cleave',
    'ui.books:vg_wv_a.solar_dawn_wave',
    'ui.books:vg_wv_a.glacial_moonlight_arc',
    'ui.books:vg_wv_a.tempest_gale_crescent',
    'ui.books:vg_wv_a.nightlord_destined_cleave',
    'ui.books:vg_wv_c.solar_dawn_wave',
    'ui.books:vg_wv_c.glacial_moonlight_arc',
    'ui.books:vg_wv_c.tempest_gale_crescent',
    'ui.books:vg_wv_c.nightlord_destined_cleave',
  ] as const;

  // Verify every ui.books:vg_* key present in the catalog is covered and audited
  const catalogVgKeys = textIds().filter((id) => id.startsWith('ui.books:vg_'));
  assert.ok(catalogVgKeys.length >= expectedVgKeys.length, 'catalog includes all ui.books:vg_* keys');

  const allAuditKeys = Array.from(new Set([...expectedVgKeys, ...catalogVgKeys]));
  const sampleSlots = { n: 4, v: 26, m: 8 };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertVanguardPixelFontSafe(resolved, key, TEXT);
    assertVanguardPixelFontSafe(resolved, key, SMALL);
  }
});
