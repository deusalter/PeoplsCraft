// Milestone C32 QA Tests:
// 1. astralObservatoriesModel & meteorBarragesModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Astral Observatories:
//    solar_heliostat_dome, glacial_star_sextant, tempest_barometer_spire, nightlord_eclipse_orrery;
//    exact scan radii 36m, 30m, 38m, 32m; all 4 Sky Meteor Barrages:
//    solar_crucible_meteor, glacial_comet_hail, tempest_thunderbolt_lance, nightlord_eclipse_star;
//    exact crater radii 9m, 8m, 10m, 11m; exact elements solar, frost, storm, void).
// 2. Firmament 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 aligned, 4/4 mastered, focused observatory + focused meteor), starter empty
//    filter (aligned when 0/4 + solar filter), endgame empty filter (dormant when 4/4 + void filter),
//    measure-based fit checks, horizontal gap >= 2px between right heading ("Sky Meteors") and
//    fm.right.tally, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all
//    fm.* nodes (fm.tab.*, fm.of.*, fm.ob.*, fm.mf.*, fm.mt.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.firmament
//    (STARS) with zero overlap/truncation, switches to 'firmament', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across observatory filters, observatories, elemental
//    meteor filters, sky meteors (select/toggle), and tab jumps (atlas / zenith / dominion) across
//    all 4 viewports.
// 4. Pixel-font safety & complete ui.books:fm_* catalog coverage:
//    every fm_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  ASTRAL_OBSERVATORY_KEYS,
  type AstralObservatoryKey,
  type FirmamentSpreadView,
  type FirmamentWords,
  METEOR_BARRAGE_KEYS,
  METEOR_FILTER_KEYS,
  type MeteorBarrageKey,
  type MeteorFilterKey,
  OBSERVATORY_FILTER_KEYS,
  type ObservatoryFilterKey,
  firmamentFocusId,
  firmamentLeftPage,
  firmamentPages,
  firmamentRightFocusId,
  firmamentRightPage,
} from '../../src/ui/kit/screens/books/firmament';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  ASTRAL_OBSERVATORY_IDS,
  type AstralObservatoriesModel,
  type AstralObservatoryId,
  METEOR_BARRAGE_IDS,
  METEOR_ELEMENT_FILTERS,
  type MeteorBarrageId,
  type MeteorBarragesModel,
  type MeteorElementFilter,
  OBSERVATORY_FILTERS,
  type ObservatoryFilter,
  astralObservatoriesModel,
  getObservatoriesMeteorsRev,
  getObservatoriesMeteorsState,
  meteorBarragesModel,
  normalizeAstralObservatoryId,
  normalizeMeteorBarrageId,
  normalizeMeteorElementFilter,
  normalizeObservatoryFilter,
  resetObservatoriesMeteorsState,
  selectAstralObservatory,
  selectMeteorBarrage,
  setMeteorElementFilter,
  setObservatoryFilter,
} from '../../src/ui/models/observatoriesMeteorsGuide';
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
 * Strict pixel-font safety check for Astral Observatories & Sky Meteors display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (firmament.ts folds macrons via NFD).
 */
function assertFirmamentPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedObservatoryId',
  'elementFilter',
  'selectedMeteorId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertFirmamentPixelFontSafe(value, path, TEXT);
      assertFirmamentPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.firmament',
  'jr.atlas.g.',
  'fm.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('fm.'))) {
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
// 1. astralObservatoriesModel & meteorBarragesModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('astralObservatoriesModel & meteorBarragesModel cover fresh state, exact scan/crater radii & elements, alias normalization, aligned/dormant & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetObservatoriesMeteorsState();

  assert.deepEqual([...ASTRAL_OBSERVATORY_IDS], [
    'solar_heliostat_dome',
    'glacial_star_sextant',
    'tempest_barometer_spire',
    'nightlord_eclipse_orrery',
  ]);
  assert.deepEqual([...ASTRAL_OBSERVATORY_KEYS], [...ASTRAL_OBSERVATORY_IDS]);
  assert.deepEqual([...OBSERVATORY_FILTERS], ['all', 'aligned', 'dormant']);
  assert.deepEqual([...OBSERVATORY_FILTER_KEYS], [...OBSERVATORY_FILTERS]);

  assert.deepEqual([...METEOR_BARRAGE_IDS], [
    'solar_crucible_meteor',
    'glacial_comet_hail',
    'tempest_thunderbolt_lance',
    'nightlord_eclipse_star',
  ]);
  assert.deepEqual([...METEOR_BARRAGE_KEYS], [...METEOR_BARRAGE_IDS]);
  assert.deepEqual([...METEOR_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...METEOR_FILTER_KEYS], [...METEOR_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 aligned observatories & 0/4 mastered meteors + exact stats
  const freshObs: AstralObservatoriesModel = astralObservatoriesModel({});
  assert.equal(freshObs.filter, 'all');
  assert.equal(freshObs.all.length, 4);
  assert.equal(freshObs.entries.length, 4);
  assert.equal(freshObs.alignedCount, 0);
  assert.equal(freshObs.totalCount, 4);
  assert.equal(freshObs.shortTally, tx('ui.books:fm_ob_short', { n: 0 }) || '0/4');
  assert.equal(freshObs.tallyText, tx('ui.books:fm_ob_tally', { n: 0 }) || '0/4 aligned');
  assert.equal(freshObs.selectedObservatoryId, null);

  const expectedObservatories: readonly [AstralObservatoryId, number, string][] = [
    ['solar_heliostat_dome', 36, '36m'],
    ['glacial_star_sextant', 30, '30m'],
    ['tempest_barometer_spire', 38, '38m'],
    ['nightlord_eclipse_orrery', 32, '32m'],
  ];
  for (let i = 0; i < expectedObservatories.length; i++) {
    const [id, scanRadiusM, scanText] = expectedObservatories[i];
    const ob = freshObs.all[i];
    assert.equal(ob.id, id);
    assert.equal(ob.scanRadiusM, scanRadiusM);
    assert.equal(ob.scanText, scanText);
    assert.equal(ob.aligned, false);
    assert.equal(ob.selected, false);
    assert.equal(ob.statusLabel, tx('ui.books:fm_ob_dormant') || 'Dormant');
    assert.equal(ob.actionLabel, tx('ui.books:fm_ob_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshObs, 'astralObservatoriesModel(fresh)');

  const freshMeteors: MeteorBarragesModel = meteorBarragesModel({});
  assert.equal(freshMeteors.elementFilter, 'all');
  assert.equal(freshMeteors.all.length, 4);
  assert.equal(freshMeteors.entries.length, 4);
  assert.equal(freshMeteors.masteredCount, 0);
  assert.equal(freshMeteors.totalCount, 4);
  assert.equal(freshMeteors.tallyText, tx('ui.books:fm_mt_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshMeteors.selectedMeteorId, null);

  const expectedMeteors: readonly [
    MeteorBarrageId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
  ][] = [
    ['solar_crucible_meteor', 'solar', 9, '9m'],
    ['glacial_comet_hail', 'frost', 8, '8m'],
    ['tempest_thunderbolt_lance', 'storm', 10, '10m'],
    ['nightlord_eclipse_star', 'void', 11, '11m'],
  ];
  for (let i = 0; i < expectedMeteors.length; i++) {
    const [id, element, craterRadiusM, craterText] = expectedMeteors[i];
    const entry = freshMeteors.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.craterRadiusM, craterRadiusM);
    assert.equal(entry.craterText, craterText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshMeteors, 'meteorBarragesModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const observatoryAliases: readonly [string | null | undefined, AstralObservatoryId | null][] = [
    ['solar_heliostat_dome', 'solar_heliostat_dome'],
    ['solar_heliostat', 'solar_heliostat_dome'],
    ['solar_dome', 'solar_heliostat_dome'],
    ['heliostat_dome', 'solar_heliostat_dome'],
    ['solar_observatory', 'solar_heliostat_dome'],
    ['sun_dome', 'solar_heliostat_dome'],
    ['heliostat', 'solar_heliostat_dome'],
    ['dome', 'solar_heliostat_dome'],
    ['luminarch', 'solar_heliostat_dome'],
    ['  SOLAR-DOME  ', 'solar_heliostat_dome'],
    ['glacial_star_sextant', 'glacial_star_sextant'],
    ['glacial_star', 'glacial_star_sextant'],
    ['glacial_sextant', 'glacial_star_sextant'],
    ['star_sextant', 'glacial_star_sextant'],
    ['frost_sextant', 'glacial_star_sextant'],
    ['glacial_observatory', 'glacial_star_sextant'],
    ['sextant', 'glacial_star_sextant'],
    ['glacies', 'glacial_star_sextant'],
    ['  Frost Sextant ', 'glacial_star_sextant'],
    ['tempest_barometer_spire', 'tempest_barometer_spire'],
    ['tempest_barometer', 'tempest_barometer_spire'],
    ['tempest_spire', 'tempest_barometer_spire'],
    ['barometer_spire', 'tempest_barometer_spire'],
    ['storm_spire', 'tempest_barometer_spire'],
    ['tempest_observatory', 'tempest_barometer_spire'],
    ['barometer', 'tempest_barometer_spire'],
    ['spire', 'tempest_barometer_spire'],
    ['  STORM-SPIRE  ', 'tempest_barometer_spire'],
    ['nightlord_eclipse_orrery', 'nightlord_eclipse_orrery'],
    ['nightlord_eclipse', 'nightlord_eclipse_orrery'],
    ['nightlord_orrery', 'nightlord_eclipse_orrery'],
    ['eclipse_orrery', 'nightlord_eclipse_orrery'],
    ['void_orrery', 'nightlord_eclipse_orrery'],
    ['nightlord_observatory', 'nightlord_eclipse_orrery'],
    ['orrery', 'nightlord_eclipse_orrery'],
    ['kalanasa', 'nightlord_eclipse_orrery'],
    ['  Void Orrery ', 'nightlord_eclipse_orrery'],
    ['', null],
    ['   ', null],
    ['unknown_observatory', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of observatoryAliases) {
    assert.equal(
      normalizeAstralObservatoryId(raw),
      expected,
      `normalizeAstralObservatoryId(${JSON.stringify(raw)})`,
    );
  }

  const observatoryFilterAliases: readonly [string | null | undefined, ObservatoryFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['aligned', 'aligned'],
    ['active', 'aligned'],
    ['ready', 'aligned'],
    ['online', 'aligned'],
    ['calibrated', 'aligned'],
    ['open', 'aligned'],
    ['  CALIBRATED  ', 'aligned'],
    ['dormant', 'dormant'],
    ['idle', 'dormant'],
    ['sealed', 'dormant'],
    ['inactive', 'dormant'],
    ['offline', 'dormant'],
    ['unaligned', 'dormant'],
    ['pending', 'dormant'],
    ['  UNALIGNED  ', 'dormant'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of observatoryFilterAliases) {
    assert.equal(
      normalizeObservatoryFilter(raw),
      expected,
      `normalizeObservatoryFilter(${JSON.stringify(raw)})`,
    );
  }

  const meteorAliases: readonly [string | null | undefined, MeteorBarrageId | null][] = [
    ['solar_crucible_meteor', 'solar_crucible_meteor'],
    ['solar_crucible', 'solar_crucible_meteor'],
    ['solar_meteor', 'solar_crucible_meteor'],
    ['crucible_meteor', 'solar_crucible_meteor'],
    ['solar_barrage', 'solar_crucible_meteor'],
    ['crucible', 'solar_crucible_meteor'],
    ['luminarch', 'solar_crucible_meteor'],
    ['  SOLAR-METEOR  ', 'solar_crucible_meteor'],
    ['glacial_comet_hail', 'glacial_comet_hail'],
    ['glacial_comet', 'glacial_comet_hail'],
    ['glacial_hail', 'glacial_comet_hail'],
    ['comet_hail', 'glacial_comet_hail'],
    ['frost_comet', 'glacial_comet_hail'],
    ['frost_hail', 'glacial_comet_hail'],
    ['comet', 'glacial_comet_hail'],
    ['glacies', 'glacial_comet_hail'],
    ['  Frost Comet ', 'glacial_comet_hail'],
    ['tempest_thunderbolt_lance', 'tempest_thunderbolt_lance'],
    ['tempest_thunderbolt', 'tempest_thunderbolt_lance'],
    ['tempest_lance', 'tempest_thunderbolt_lance'],
    ['thunderbolt_lance', 'tempest_thunderbolt_lance'],
    ['storm_lance', 'tempest_thunderbolt_lance'],
    ['thunderbolt', 'tempest_thunderbolt_lance'],
    ['lance', 'tempest_thunderbolt_lance'],
    ['  STORM-LANCE  ', 'tempest_thunderbolt_lance'],
    ['nightlord_eclipse_star', 'nightlord_eclipse_star'],
    ['nightlord_eclipse', 'nightlord_eclipse_star'],
    ['nightlord_star', 'nightlord_eclipse_star'],
    ['eclipse_star', 'nightlord_eclipse_star'],
    ['void_star', 'nightlord_eclipse_star'],
    ['star', 'nightlord_eclipse_star'],
    ['kalanasa', 'nightlord_eclipse_star'],
    ['  Void Star ', 'nightlord_eclipse_star'],
    ['', null],
    ['   ', null],
    ['unknown_meteor', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of meteorAliases) {
    assert.equal(
      normalizeMeteorBarrageId(raw),
      expected,
      `normalizeMeteorBarrageId(${JSON.stringify(raw)})`,
    );
  }

  const meteorFilterAliases: readonly [string | null | undefined, MeteorElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['dawn', 'solar'],
    ['radiant', 'solar'],
    ['crucible', 'solar'],
    ['  CRUCIBLE  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['comet', 'frost'],
    ['hail', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['gale', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['thunderbolt', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['star', 'void'],
    ['  STAR  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of meteorFilterAliases) {
    assert.equal(
      normalizeMeteorElementFilter(raw),
      expected,
      `normalizeMeteorElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Aligned/dormant filtering (all, aligned, dormant) + empty filter states & progression sources
  const emptyAligned = astralObservatoriesModel({ flags: new Set(), filter: 'aligned' });
  assert.equal(emptyAligned.filter, 'aligned');
  assert.equal(emptyAligned.all.length, 4);
  assert.equal(emptyAligned.entries.length, 0, 'aligned filter returns 0 entries at 0/4 aligned');
  assert.equal(emptyAligned.alignedCount, 0);

  const allDormant = astralObservatoriesModel({ flags: new Set(), filter: 'dormant' });
  assert.equal(allDormant.entries.length, 4, 'dormant filter returns all 4 at 0/4 aligned');

  // Partial 2/4 via boss/domain flags
  const midAligned = astralObservatoriesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'aligned',
    selectedObservatoryId: 'tempest_barometer_spire',
  });
  assert.equal(midAligned.alignedCount, 2);
  assert.equal(midAligned.shortTally, '2/4');
  assert.deepEqual(
    midAligned.entries.map((ob) => ob.id),
    ['solar_heliostat_dome', 'tempest_barometer_spire'],
  );
  assert.equal(midAligned.entries[1].selected, true);
  assert.equal(midAligned.entries[1].actionLabel, tx('ui.books:fm_ob_sel') || 'Focused');
  assert.equal(midAligned.entries[1].statusLabel, tx('ui.books:fm_ob_aligned') || 'Aligned');

  const midDormant = astralObservatoriesModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    filter: 'dormant',
  });
  assert.deepEqual(
    midDormant.entries.map((ob) => ob.id),
    ['glacial_star_sextant', 'nightlord_eclipse_orrery'],
  );

  // Explicit alignedIds alias resolution
  const aliasAligned = astralObservatoriesModel({
    alignedIds: ['heliostat', 'orrery'],
  });
  assert.equal(aliasAligned.alignedCount, 2);
  assert.deepEqual(
    aliasAligned.all.map((ob) => ob.aligned),
    [true, false, false, true],
  );

  // Full 4/4 via observatory:all -> dormant filter empty
  const fullObs = astralObservatoriesModel({
    flags: new Set(['observatory:all']),
    selectedObservatoryId: 'nightlord_eclipse_orrery',
  });
  assert.equal(fullObs.alignedCount, 4);
  assert.equal(fullObs.shortTally, '4/4');
  assert.equal(fullObs.tallyText, tx('ui.books:fm_ob_tally', { n: 4 }) || '4/4 aligned');
  assert.ok(fullObs.all.every((ob) => ob.aligned));
  assert.equal(fullObs.all[3].selected, true);
  assertAllDisplayStringsSafe(fullObs, 'astralObservatoriesModel(full)');

  const fullDormantEmpty = astralObservatoriesModel({
    flags: new Set(['observatory:all']),
    filter: 'dormant',
  });
  assert.equal(fullDormantEmpty.entries.length, 0, 'dormant filter returns 0 entries at 4/4 aligned');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<MeteorElementFilter, readonly MeteorBarrageId[]>> = {
    all: METEOR_BARRAGE_IDS,
    solar: ['solar_crucible_meteor'],
    frost: ['glacial_comet_hail'],
    storm: ['tempest_thunderbolt_lance'],
    void: ['nightlord_eclipse_star'],
  };
  for (const el of METEOR_ELEMENT_FILTERS) {
    const mt = meteorBarragesModel({
      flags: new Set(['meteor:all']),
      elementFilter: el,
    });
    assert.equal(mt.elementFilter, el);
    assert.equal(mt.all.length, 4);
    assert.equal(mt.masteredCount, 4);
    assert.deepEqual(
      mt.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching meteor barrage(s)`,
    );
    assertAllDisplayStringsSafe(mt, `meteorBarragesModel(filter:${el})`);
  }

  // Partial meteor mastery via boss flags and masteredIds aliases
  const midMeteors = meteorBarragesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedMeteorId: 'glacial_comet_hail',
  });
  assert.equal(midMeteors.masteredCount, 2);
  assert.equal(midMeteors.tallyText, tx('ui.books:fm_mt_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midMeteors.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midMeteors.all[1].selected, true);

  const aliasMeteors = meteorBarragesModel({
    masteredIds: ['lance', 'kalanasa'],
  });
  assert.equal(aliasMeteors.masteredCount, 2);
  assert.deepEqual(
    aliasMeteors.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const ofLog: ObservatoryFilter[] = [];
  const obLog: AstralObservatoryId[] = [];
  const mfLog: MeteorElementFilter[] = [];
  const mtLog: MeteorBarrageId[] = [];
  const revBeforeCustom = getObservatoriesMeteorsRev();

  const customObs = astralObservatoriesModel({
    filter: 'aligned',
    selectedObservatoryId: 'tempest_barometer_spire',
    onFilter: (f) => ofLog.push(f),
    onSelectObservatory: (id) => obLog.push(id),
  });
  customObs.onFilter('dormant');
  customObs.onSelectObservatory('nightlord_eclipse_orrery');

  const customMt = meteorBarragesModel({
    elementFilter: 'storm',
    selectedMeteorId: 'tempest_thunderbolt_lance',
    onElementFilter: (el) => mfLog.push(el),
    onSelectMeteor: (id) => mtLog.push(id),
  });
  customMt.onElementFilter('void');
  customMt.onSelectMeteor('nightlord_eclipse_star');

  assert.deepEqual(ofLog, ['dormant']);
  assert.deepEqual(obLog, ['nightlord_eclipse_orrery']);
  assert.deepEqual(mfLog, ['void']);
  assert.deepEqual(mtLog, ['nightlord_eclipse_star']);
  assert.equal(
    getObservatoriesMeteorsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setObservatoryFilter, selectAstralObservatory toggle on/off,
  //     setMeteorElementFilter, selectMeteorBarrage toggle on/off, getObservatoriesMeteorsRev bumps,
  //     resetObservatoriesMeteorsState
  resetObservatoriesMeteorsState();
  let rev = getObservatoriesMeteorsRev();
  assert.deepEqual(getObservatoriesMeteorsState(), {
    observatoryFilter: 'all',
    selectedObservatoryId: null,
    meteorFilter: 'all',
    selectedMeteorId: null,
  });

  setObservatoryFilter('all');
  assert.equal(getObservatoriesMeteorsRev(), rev, 'setting identical observatoryFilter is a no-op');
  setObservatoryFilter('aligned');
  assert.equal(getObservatoriesMeteorsRev(), ++rev, 'setObservatoryFilter bumps rev');
  assert.equal(getObservatoriesMeteorsState().observatoryFilter, 'aligned');

  selectAstralObservatory('solar_heliostat_dome');
  assert.equal(getObservatoriesMeteorsRev(), ++rev, 'selectAstralObservatory selects and bumps rev');
  assert.equal(getObservatoriesMeteorsState().selectedObservatoryId, 'solar_heliostat_dome');

  // Toggle off when selecting the already-selected astral observatory
  selectAstralObservatory('solar_heliostat_dome');
  assert.equal(
    getObservatoriesMeteorsRev(),
    ++rev,
    'selectAstralObservatory toggles off when re-selected',
  );
  assert.equal(getObservatoriesMeteorsState().selectedObservatoryId, null);

  selectAstralObservatory(null);
  assert.equal(
    getObservatoriesMeteorsRev(),
    rev,
    'selectAstralObservatory(null) when already null is idempotent',
  );

  selectAstralObservatory('tempest_barometer_spire');
  assert.equal(getObservatoriesMeteorsRev(), ++rev);
  selectAstralObservatory(null);
  assert.equal(
    getObservatoriesMeteorsRev(),
    ++rev,
    'selectAstralObservatory(null) clears active selection',
  );
  assert.equal(getObservatoriesMeteorsState().selectedObservatoryId, null);

  setMeteorElementFilter('all');
  assert.equal(getObservatoriesMeteorsRev(), rev, 'setting identical meteorFilter is a no-op');
  setMeteorElementFilter('frost');
  assert.equal(getObservatoriesMeteorsRev(), ++rev, 'setMeteorElementFilter bumps rev');
  assert.equal(getObservatoriesMeteorsState().meteorFilter, 'frost');

  selectMeteorBarrage('nightlord_eclipse_star');
  assert.equal(getObservatoriesMeteorsRev(), ++rev, 'selectMeteorBarrage selects and bumps rev');
  assert.equal(getObservatoriesMeteorsState().selectedMeteorId, 'nightlord_eclipse_star');

  // Toggle off when selecting the already-selected meteor barrage
  selectMeteorBarrage('nightlord_eclipse_star');
  assert.equal(
    getObservatoriesMeteorsRev(),
    ++rev,
    'selectMeteorBarrage toggles off when re-selected',
  );
  assert.equal(getObservatoriesMeteorsState().selectedMeteorId, null);

  selectMeteorBarrage(null);
  assert.equal(
    getObservatoriesMeteorsRev(),
    rev,
    'selectMeteorBarrage(null) when already null is idempotent',
  );

  selectMeteorBarrage('solar_crucible_meteor');
  assert.equal(getObservatoriesMeteorsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeObs = astralObservatoriesModel();
  assert.equal(storeObs.filter, 'aligned');
  storeObs.onFilter('dormant');
  assert.equal(getObservatoriesMeteorsRev(), ++rev);
  storeObs.onSelectObservatory('nightlord_eclipse_orrery');
  assert.equal(getObservatoriesMeteorsRev(), ++rev);
  assert.equal(getObservatoriesMeteorsState().selectedObservatoryId, 'nightlord_eclipse_orrery');

  const storeMt = meteorBarragesModel();
  assert.equal(storeMt.elementFilter, 'frost');
  assert.equal(storeMt.selectedMeteorId, 'solar_crucible_meteor');
  storeMt.onElementFilter('void');
  assert.equal(getObservatoriesMeteorsRev(), ++rev);
  storeMt.onSelectMeteor('tempest_thunderbolt_lance');
  assert.equal(getObservatoriesMeteorsRev(), ++rev);
  assert.equal(getObservatoriesMeteorsState().selectedMeteorId, 'tempest_thunderbolt_lance');

  resetObservatoriesMeteorsState();
  assert.equal(getObservatoriesMeteorsRev(), ++rev, 'resetObservatoriesMeteorsState bumps rev when dirty');
  assert.deepEqual(getObservatoriesMeteorsState(), {
    observatoryFilter: 'all',
    selectedObservatoryId: null,
    meteorFilter: 'all',
    selectedMeteorId: null,
  });
  resetObservatoriesMeteorsState();
  assert.equal(getObservatoriesMeteorsRev(), rev, 'second resetObservatoriesMeteorsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Firmament Interactive Harness for Tests 2 & 3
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

const FIRMAMENT_WORDS: FirmamentWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  zenithTab: tx('ui.books:zn_tab') || 'ZENITH',
  dominionTab: tx('ui.books:dm_tab') || 'SPANS',
  firmamentTab: tx('ui.books:fm_tab') || 'STARS',
  leftTitle: tx('ui.books:fm_left_title') || 'Observatories',
  rightTitle: tx('ui.books:fm_right_title') || 'Sky Meteors',
  observatoryFilters: {
    all: tx('ui.books:fm_of_all') || 'ALL',
    aligned: tx('ui.books:fm_of_aligned') || 'ALIGNED',
    dormant: tx('ui.books:fm_of_dormant') || 'DORMANT',
  },
  meteorFilters: {
    all: tx('ui.books:fm_mf_all') || 'ALL',
    solar: tx('ui.books:fm_mf_solar') || 'SOLAR',
    frost: tx('ui.books:fm_mf_frost') || 'FROST',
    storm: tx('ui.books:fm_mf_storm') || 'STORM',
    void: tx('ui.books:fm_mf_void') || 'VOID',
  },
  emptyObservatory: tx('ui.books:fm_ob_empty') || 'No observatories in this filter',
  emptyMeteor: tx('ui.books:fm_mt_empty') || 'No meteors in this element',
};

function createInteractiveFirmamentJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  alignedIds?: readonly string[];
  masteredIds?: readonly string[];
  observatoryFilter?: ObservatoryFilterKey;
  selectedObservatoryId?: AstralObservatoryKey | null;
  meteorFilter?: MeteorFilterKey;
  selectedMeteorId?: MeteorBarrageKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    observatoryFilter: (opts.observatoryFilter ?? 'all') as ObservatoryFilterKey,
    selectedObservatoryId:
      opts.selectedObservatoryId !== undefined
        ? opts.selectedObservatoryId
        : (null as AstralObservatoryKey | null),
    meteorFilter: (opts.meteorFilter ?? 'all') as MeteorFilterKey,
    selectedMeteorId:
      opts.selectedMeteorId !== undefined
        ? opts.selectedMeteorId
        : (null as MeteorBarrageKey | null),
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

    const om = astralObservatoriesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      alignedIds: opts.alignedIds,
      filter: state.observatoryFilter,
      selectedObservatoryId: state.selectedObservatoryId,
      onFilter: (f) => {
        state.observatoryFilter = f;
      },
      onSelectObservatory: (id) => {
        state.selectedObservatoryId =
          opts.toggleSelection && state.selectedObservatoryId === id ? null : id;
      },
    });

    const mm = meteorBarragesModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.meteorFilter,
      selectedMeteorId: state.selectedMeteorId,
      onElementFilter: (el) => {
        state.meteorFilter = el;
      },
      onSelectMeteor: (id) => {
        state.selectedMeteorId =
          opts.toggleSelection && state.selectedMeteorId === id ? null : id;
      },
    });

    const firmament: FirmamentSpreadView = {
      observatoryFilter: om.filter,
      observatories: om.entries.map((ob) => ({
        id: ob.id,
        name: ob.name,
        peakLabel: ob.peakLabel,
        scanRadiusM: ob.scanRadiusM,
        scanText: ob.scanText,
        arraySummary: ob.arraySummary,
        aligned: ob.aligned,
        statusLabel: ob.statusLabel,
        selected: ob.selected,
        actionLabel: ob.actionLabel,
        accent: ob.accent,
      })),
      observatoryShortTally: om.shortTally,
      observatoryTally: om.tallyText,
      selectedObservatoryId: om.selectedObservatoryId,
      meteorFilter: mm.elementFilter,
      meteors: mm.entries.map((mt) => ({
        id: mt.id,
        element: mt.element,
        name: mt.name,
        craterRadiusM: mt.craterRadiusM,
        craterText: mt.craterText,
        skyTag: mt.skyTag,
        impactSummary: mt.impactSummary,
        counterCue: mt.counterCue,
        mastered: mt.mastered,
        selected: mt.selected,
        accent: mt.accent,
      })),
      meteorTally: mm.tallyText,
      selectedMeteorId: mm.selectedMeteorId,
      words: FIRMAMENT_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onZenithMode: () => {
        state.standingMode = 'zenith';
      },
      onDominionMode: () => {
        state.standingMode = 'dominion';
      },
      onObservatoryFilter: (f) => om.onFilter(f),
      onSelectObservatory: (id) => om.onSelectObservatory(id),
      onMeteorFilter: (el) => mm.onElementFilter(el),
      onSelectMeteor: (id) => mm.onSelectMeteor(id),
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
      firmament,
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
// 2. Firmament 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('firmament 2-page spread renders endgame (4/4 aligned, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof firmamentPages, 'function');
  assert.equal(typeof firmamentLeftPage, 'function');
  assert.equal(typeof firmamentRightPage, 'function');
  assert.equal(typeof firmamentFocusId, 'function');
  assert.equal(typeof firmamentRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(FIRMAMENT_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(FIRMAMENT_WORDS.zenithTab, SMALL) <= 28, 'zenithTab (ZENITH) fits 32px pill');
  assert.ok(measure(FIRMAMENT_WORDS.dominionTab, SMALL) <= 26, 'dominionTab (SPANS) fits 30px pill');
  assert.ok(measure(FIRMAMENT_WORDS.firmamentTab, SMALL) <= 28, 'firmamentTab (STARS) fits 32px pill');
  assert.ok(measure(FIRMAMENT_WORDS.observatoryFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(FIRMAMENT_WORDS.observatoryFilters.aligned, SMALL) <= 30, 'ALIGNED fits 34px chip');
  assert.ok(measure(FIRMAMENT_WORDS.observatoryFilters.dormant, SMALL) <= 32, 'DORMANT fits 36px chip');
  assert.ok(measure(FIRMAMENT_WORDS.meteorFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(FIRMAMENT_WORDS.meteorFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(FIRMAMENT_WORDS.meteorFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(FIRMAMENT_WORDS.meteorFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(FIRMAMENT_WORDS.meteorFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 aligned + 4/4 mastered + focused observatory & focused meteor
    const endgameHarness = createInteractiveFirmamentJournal({
      standingMode: 'firmament',
      flags: new Set([
        'observatory:all',
        'meteor:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      observatoryFilter: 'all',
      selectedObservatoryId: 'nightlord_eclipse_orrery',
      meteorFilter: 'all',
      selectedMeteorId: 'nightlord_eclipse_star',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.firmament!.observatoryShortTally, '4/4');
    assert.equal(
      endgameView.firmament!.observatoryTally,
      tx('ui.books:fm_ob_tally', { n: 4 }) || '4/4 aligned',
    );
    assert.equal(
      endgameView.firmament!.meteorTally,
      tx('ui.books:fm_mt_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.firmament!.observatories.filter((ob) => ob.aligned).length, 4);
    assert.equal(endgameView.firmament!.meteors.filter((mt) => mt.mastered).length, 4);
    assert.equal(firmamentFocusId(endgameView.firmament!), 'fm.ob.nightlord_eclipse_orrery');
    assert.equal(firmamentRightFocusId(endgameView.firmament!), 'fm.mt.nightlord_eclipse_star');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `firmament-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between right heading ("Sky Meteors") and fm.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'fm.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts fm.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before fm.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(FIRMAMENT_WORDS.rightTitle, rightHeadingNode.w),
      FIRMAMENT_WORDS.rightTitle,
      `${w}x${h}: right heading "${FIRMAMENT_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(FIRMAMENT_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'fm.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: fm.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and fm.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'fm.tab.atlas',
      'fm.tab.zenith',
      'fm.tab.dominion',
      'fm.tab.firmament',
      'fm.of.all',
      'fm.of.aligned',
      'fm.of.dormant',
      'fm.left.tally',
      'fm.right.tally',
      'fm.mf.all',
      'fm.mf.solar',
      'fm.mf.frost',
      'fm.mf.storm',
      'fm.mf.void',
      'fm.ob.solar_heliostat_dome',
      'fm.ob.glacial_star_sextant',
      'fm.ob.tempest_barometer_spire',
      'fm.ob.nightlord_eclipse_orrery',
      'fm.mt.solar_crucible_meteor',
      'fm.mt.glacial_comet_hail',
      'fm.mt.tempest_thunderbolt_lance',
      'fm.mt.nightlord_eclipse_star',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Firmament mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'fm.tab.firmament' && t.text === 'STARS'),
      `${w}x${h}: fm.tab.firmament renders "STARS" without truncation`,
    );

    // 2b. Starter Empty Filter: aligned when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveFirmamentJournal({
      standingMode: 'firmament',
      flags: new Set(),
      dim: 0,
      observatoryFilter: 'aligned',
      selectedObservatoryId: null,
      meteorFilter: 'solar',
      selectedMeteorId: 'solar_crucible_meteor',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.firmament!.observatoryShortTally, '0/4');
    assert.equal(starterEmptyView.firmament!.observatories.length, 0);
    assert.deepEqual(
      starterEmptyView.firmament!.meteors.map((mt) => mt.id),
      ['solar_crucible_meteor'],
    );
    assert.equal(firmamentFocusId(starterEmptyView.firmament!), 'fm.of.aligned');
    assert.equal(firmamentRightFocusId(starterEmptyView.firmament!), 'fm.mt.solar_crucible_meteor');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `firmament-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'fm.ob.empty'),
      `${w}x${h}: aligned filter at 0/4 mounts fm.ob.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'fm.mt.solar_crucible_meteor'),
      `${w}x${h}: solar filter mounts fm.mt.solar_crucible_meteor`,
    );

    // 2c. Endgame Empty Filter: dormant when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveFirmamentJournal({
      standingMode: 'firmament',
      flags: new Set(['observatory:all', 'meteor:all']),
      dim: 3,
      observatoryFilter: 'dormant',
      selectedObservatoryId: null,
      meteorFilter: 'void',
      selectedMeteorId: 'nightlord_eclipse_star',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.firmament!.observatories.length, 0);
    assert.deepEqual(
      endgameEmptyView.firmament!.meteors.map((mt) => mt.id),
      ['nightlord_eclipse_star'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `firmament-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'fm.ob.empty'),
      `${w}x${h}: dormant filter at 4/4 mounts fm.ob.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'fm.mt.nightlord_eclipse_star'),
      `${w}x${h}: void filter mounts fm.mt.nightlord_eclipse_star`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Firmament 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Firmament (STARS) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveFirmamentJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      observatoryFilter: 'all',
      selectedObservatoryId: null,
      meteorFilter: 'all',
      selectedMeteorId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.firmament (STARS) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-firmament/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.firmament',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.firmament' && t.text === 'STARS'),
      `${w}x${h}: jr.atlas.firmament renders "STARS" with zero truncation`,
    );

    // Activate jr.atlas.firmament -> switches to standingMode: 'firmament'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.firmament')!.node);
    assert.equal(
      harness.state.standingMode,
      'firmament',
      `${w}x${h}: activating jr.atlas.firmament enters firmament mode`,
    );

    // 3b. Click every observatory filter chip (fm.of.aligned / dormant / all)
    for (const ofKey of ['aligned', 'dormant', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `fm-pre-of-${ofKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `fm.of.${ofKey}`);
      assert.ok(chip, `${w}x${h}: observatory filter chip fm.of.${ofKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.observatoryFilter, ofKey);
      const nextView = harness.buildView();
      assert.equal(nextView.firmament!.observatoryFilter, ofKey);
      if (ofKey === 'aligned') assert.equal(nextView.firmament!.observatories.length, 2);
      if (ofKey === 'dormant') assert.equal(nextView.firmament!.observatories.length, 2);
      if (ofKey === 'all') assert.equal(nextView.firmament!.observatories.length, 4);
      auditBookSpread(nextView, ui, w, h, `fm-of-${ofKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental meteor filter chip (fm.mf.solar / frost / storm / void / all)
    for (const mfKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `fm-pre-mf-${mfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `fm.mf.${mfKey}`);
      assert.ok(chip, `${w}x${h}: meteor filter chip fm.mf.${mfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.meteorFilter, mfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.firmament!.meteorFilter, mfKey);
      assert.equal(nextView.firmament!.meteors.length, mfKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `fm-mf-${mfKey}/${w}x${h}`, violations);
    }

    // 3d. Click every astral observatory card (select & toggle off)
    for (const obId of ASTRAL_OBSERVATORY_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `fm-pre-ob-${obId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `fm.ob.${obId}`);
      assert.ok(card, `${w}x${h}: observatory card fm.ob.${obId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedObservatoryId, obId);
      auditBookSpread(harness.buildView(), ui, w, h, `fm-ob-${obId}/${w}x${h}`, violations);
    }
    // Re-click currently focused observatory to verify toggle-off
    const curObCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `fm-ob-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `fm.ob.${harness.state.selectedObservatoryId}`)!;
    activateNode(curObCard.node);
    assert.equal(
      harness.state.selectedObservatoryId,
      null,
      `${w}x${h}: re-clicking observatory toggles focus off`,
    );

    // 3e. Click every sky meteor card (select & toggle off)
    for (const mtId of METEOR_BARRAGE_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `fm-pre-mt-${mtId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `fm.mt.${mtId}`);
      assert.ok(card, `${w}x${h}: meteor card fm.mt.${mtId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedMeteorId, mtId);
      auditBookSpread(harness.buildView(), ui, w, h, `fm-mt-${mtId}/${w}x${h}`, violations);
    }
    const curMtCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `fm-mt-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `fm.mt.${harness.state.selectedMeteorId}`)!;
    activateNode(curMtCard.node);
    assert.equal(
      harness.state.selectedMeteorId,
      null,
      `${w}x${h}: re-clicking meteor toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select astral observatories 0..3 and focus fm.ob.*
    harness.state.selectedObservatoryId = null;
    for (let i = 0; i < ASTRAL_OBSERVATORY_KEYS.length; i++) {
      const expectedOb = ASTRAL_OBSERVATORY_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedObservatoryId, expectedOb);
      assert.equal(ui.focused(), `fm.ob.${expectedOb}`);
    }

    // Left-page focus (fm.ob.* / fm.of.*): ArrowRight / ArrowLeft cycle observatory filter chips
    ui.focusOn('fm.of.all');
    harness.state.observatoryFilter = 'all';
    const kOfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-ofr1/${w}x${h}`, violations);
    kOfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.observatoryFilter, 'aligned');
    assert.equal(ui.focused(), 'fm.of.aligned');

    const kOfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-ofr2/${w}x${h}`, violations);
    kOfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.observatoryFilter, 'dormant');
    assert.equal(ui.focused(), 'fm.of.dormant');

    const kOfLeft = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-ofl1/${w}x${h}`, violations);
    kOfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.observatoryFilter, 'aligned');
    assert.equal(ui.focused(), 'fm.of.aligned');

    // Enter on focused fm.of.all restores 'all'
    ui.focusOn('fm.of.all');
    const kEnterOf = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-enter-of/${w}x${h}`, violations);
    kEnterOf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.observatoryFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through observatories & Enter selects focused observatory
    harness.state.selectedObservatoryId = 'solar_heliostat_dome';
    ui.focusOn('fm.ob.solar_heliostat_dome');
    const kObDn = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-obdn/${w}x${h}`, violations);
    kObDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedObservatoryId, 'glacial_star_sextant');
    assert.equal(ui.focused(), 'fm.ob.glacial_star_sextant');

    const kObUp = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-obup/${w}x${h}`, violations);
    kObUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedObservatoryId, 'solar_heliostat_dome');
    assert.equal(ui.focused(), 'fm.ob.solar_heliostat_dome');

    // Enter on focused fm.ob.tempest_barometer_spire selects it
    ui.focusOn('fm.ob.tempest_barometer_spire');
    const kEnterOb = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-enter-ob/${w}x${h}`, violations);
    kEnterOb.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedObservatoryId, 'tempest_barometer_spire');

    // Right-page focus (fm.mf.* / fm.mt.*): ArrowRight / ArrowLeft cycle elemental meteor filters
    ui.focusOn('fm.mf.all');
    harness.state.meteorFilter = 'all';
    const kMfR1 = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-mfr1/${w}x${h}`, violations);
    kMfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.meteorFilter, 'solar');
    assert.equal(ui.focused(), 'fm.mf.solar');

    const kMfR2 = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-mfr2/${w}x${h}`, violations);
    kMfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.meteorFilter, 'frost');
    assert.equal(ui.focused(), 'fm.mf.frost');

    const kMfL1 = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-mfl1/${w}x${h}`, violations);
    kMfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.meteorFilter, 'solar');

    // Enter on focused fm.mf.all restores 'all'
    ui.focusOn('fm.mf.all');
    const kEnterMf = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-enter-mf/${w}x${h}`, violations);
    kEnterMf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.meteorFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through meteors & Enter selects/toggles focused meteor
    harness.state.selectedMeteorId = 'solar_crucible_meteor';
    ui.focusOn('fm.mt.solar_crucible_meteor');
    const kMtDn = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-mtdn/${w}x${h}`, violations);
    kMtDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedMeteorId, 'glacial_comet_hail');
    assert.equal(ui.focused(), 'fm.mt.glacial_comet_hail');

    const kMtUp = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-mtup/${w}x${h}`, violations);
    kMtUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedMeteorId, 'solar_crucible_meteor');

    ui.focusOn('fm.mt.nightlord_eclipse_star');
    const kEnterMt = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-enter-mt/${w}x${h}`, violations);
    kEnterMt.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedMeteorId, 'nightlord_eclipse_star');

    // Enter again on already-selected meteor toggles selection off
    const kEnterMtOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `fm-k-enter-mt-off/${w}x${h}`,
      violations,
    );
    kEnterMtOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedMeteorId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: zenith, dominion, atlas -> round-trip to firmament
    ui.focusOn('fm.tab.zenith');
    const kTabZenith = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-tab-zn/${w}x${h}`, violations);
    kTabZenith.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'zenith');

    harness.state.standingMode = 'firmament';
    ui.focusOn('fm.tab.dominion');
    const kTabDominion = auditBookSpread(harness.buildView(), ui, w, h, `fm-k-tab-dm/${w}x${h}`, violations);
    kTabDominion.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'dominion');

    harness.state.standingMode = 'firmament';
    const fmRound = auditBookSpread(harness.buildView(), ui, w, h, `fm-round/${w}x${h}`, violations);
    activateNode(fmRound.nodes.find((n) => n.id === 'fm.tab.zenith')!.node);
    assert.equal(harness.state.standingMode, 'zenith');
    activateNode(fmRound.nodes.find((n) => n.id === 'fm.tab.dominion')!.node);
    assert.equal(harness.state.standingMode, 'dominion');
    activateNode(fmRound.nodes.find((n) => n.id === 'fm.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.firmament')!.node);
    assert.equal(
      harness.state.standingMode,
      'firmament',
      `${w}x${h}: jr.atlas.firmament round-trips back to firmament`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Firmament navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:fm_* Catalog Coverage
// ============================================================================

test('all ui.books:fm_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedFmKeys = [
    'ui.books:fm_tab',
    'ui.books:fm_left_title',
    'ui.books:fm_right_title',
    'ui.books:fm_of_all',
    'ui.books:fm_of_aligned',
    'ui.books:fm_of_dormant',
    'ui.books:fm_ob_short',
    'ui.books:fm_ob_tally',
    'ui.books:fm_ob_aligned',
    'ui.books:fm_ob_dormant',
    'ui.books:fm_ob_sel',
    'ui.books:fm_ob_pick',
    'ui.books:fm_ob_scan',
    'ui.books:fm_ob_empty',
    'ui.books:fm_ob_n.solar_heliostat_dome',
    'ui.books:fm_ob_n.glacial_star_sextant',
    'ui.books:fm_ob_n.tempest_barometer_spire',
    'ui.books:fm_ob_n.nightlord_eclipse_orrery',
    'ui.books:fm_ob_p.solar_heliostat_dome',
    'ui.books:fm_ob_p.glacial_star_sextant',
    'ui.books:fm_ob_p.tempest_barometer_spire',
    'ui.books:fm_ob_p.nightlord_eclipse_orrery',
    'ui.books:fm_ob_a.solar_heliostat_dome',
    'ui.books:fm_ob_a.glacial_star_sextant',
    'ui.books:fm_ob_a.tempest_barometer_spire',
    'ui.books:fm_ob_a.nightlord_eclipse_orrery',
    'ui.books:fm_mf_all',
    'ui.books:fm_mf_solar',
    'ui.books:fm_mf_frost',
    'ui.books:fm_mf_storm',
    'ui.books:fm_mf_void',
    'ui.books:fm_mt_tally',
    'ui.books:fm_mt_rad',
    'ui.books:fm_mt_empty',
    'ui.books:fm_mt_n.solar_crucible_meteor',
    'ui.books:fm_mt_n.glacial_comet_hail',
    'ui.books:fm_mt_n.tempest_thunderbolt_lance',
    'ui.books:fm_mt_n.nightlord_eclipse_star',
    'ui.books:fm_mt_t.solar_crucible_meteor',
    'ui.books:fm_mt_t.glacial_comet_hail',
    'ui.books:fm_mt_t.tempest_thunderbolt_lance',
    'ui.books:fm_mt_t.nightlord_eclipse_star',
    'ui.books:fm_mt_i.solar_crucible_meteor',
    'ui.books:fm_mt_i.glacial_comet_hail',
    'ui.books:fm_mt_i.tempest_thunderbolt_lance',
    'ui.books:fm_mt_i.nightlord_eclipse_star',
    'ui.books:fm_mt_c.solar_crucible_meteor',
    'ui.books:fm_mt_c.glacial_comet_hail',
    'ui.books:fm_mt_c.tempest_thunderbolt_lance',
    'ui.books:fm_mt_c.nightlord_eclipse_star',
  ] as const;

  // Verify every ui.books:fm_* key present in the catalog is covered and audited
  const catalogFmKeys = textIds().filter((id) => id.startsWith('ui.books:fm_'));
  assert.ok(catalogFmKeys.length >= expectedFmKeys.length, 'catalog includes all ui.books:fm_* keys');

  const allAuditKeys = Array.from(new Set([...expectedFmKeys, ...catalogFmKeys]));
  const sampleSlots = { n: 4, m: 36 };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertFirmamentPixelFontSafe(resolved, key, TEXT);
    assertFirmamentPixelFontSafe(resolved, key, SMALL);
  }
});
