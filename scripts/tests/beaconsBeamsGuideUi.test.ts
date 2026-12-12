// Milestone C46 QA & Visual Audit Tests:
// 1. sanctuaryBeaconsModel & prismaticBeamsModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Sanctuary Relay-Beacons:
//    solar_helios_beacon, glacial_prism_beacon, tempest_spire_beacon, nightlord_umbral_beacon;
//    exact aura radii 24m, 20m, 26m, 22m; exact accents ember.hi, cyan.lt, arm.lt, violet.lt;
//    all 4 Elemental Prismatic-Beam Arts:
//    solar_radiant_ray, glacial_refracted_ray, tempest_rail_arc, nightlord_void_lance;
//    exact beam ranges 18m, 16m, 20m, 22m; exact elements solar, frost, storm, void).
// 2. Prismarium 2-page spread layout & pixel-art audit across 320x240, 400x240, 427x240, and 480x270:
//    fresh/dormant (0/4 active, 0/4 mastered), full endgame (4/4 active, 4/4 mastered,
//    focused beacon + focused beam art), filtered single-item, starter empty filter
//    (lit when 0/4 + frost filter), endgame empty filter (unlit when 4/4 + void filter),
//    empty beam list (jr.prismarium.bm.empty), measure-based fit checks, horizontal gap >= 2px
//    between right heading ("Prism Beams") and jr.prismarium.right.tally, all 8 custom 7x7 pixmap
//    emblems verified non-zero painted, ZERO overlaps, ZERO bounds violations, ZERO tofu,
//    ZERO ellipsis across all jr.prismarium.* nodes.
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts
//    jr.atlas.prismarium (PRISM) with zero overlap/truncation, switches to 'prismarium',
//    clicks & keyboard navigates (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape)
//    across beacon filters, beacons, elemental beam filters, prismatic-beam arts, and tab jumps
//    (ATLAS / DIALS / HALO / PRISM) across all 4 viewports.
// 4. Pixel-font safety & complete 50-key ui.books:pm_* catalog coverage:
//    every pm_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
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
  BEACON_EMBLEMS,
  BEACON_FILTER_KEYS as PRISMARIUM_BEACON_FILTER_KEYS,
  BEAM_EMBLEMS,
  BEAM_FILTER_KEYS,
  PRISMATIC_BEAM_KEYS,
  type PrismariumSpreadView,
  type PrismariumSpreadWords,
  SANCTUARY_BEACON_KEYS,
  prismariumFocusId,
  prismariumLeftPage,
  prismariumPages,
  prismariumRightFocusId,
  prismariumRightPage,
  prismariumSpread,
} from '../../src/ui/kit/screens/books/prismarium';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  BEACON_FILTER_KEYS,
  BEAM_ELEMENT_FILTER_KEYS,
  PRISMATIC_BEAM_IDS,
  PRISMATIC_BEAM_META,
  SANCTUARY_BEACON_IDS,
  SANCTUARY_BEACON_META,
  getBeaconsBeamsRev,
  getBeaconsBeamsState,
  normalizeBeaconFilter,
  normalizeBeamElementFilter,
  normalizePrismaticBeamId,
  normalizeSanctuaryBeaconId,
  prismaticBeamsModel,
  resetBeaconsBeamsStore,
  sanctuaryBeaconsModel,
  selectPrismaticBeam,
  selectSanctuaryBeacon,
  setBeaconFilter,
  setBeamElementFilter,
} from '../../src/ui/models/beaconsBeamsGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

type SanctuaryBeaconId = (typeof SANCTUARY_BEACON_IDS)[number];
type BeaconFilter = (typeof BEACON_FILTER_KEYS)[number];
type PrismaticBeamId = (typeof PRISMATIC_BEAM_IDS)[number];
type BeamElementFilter = (typeof BEAM_ELEMENT_FILTER_KEYS)[number];
type SanctuaryBeaconKey = (typeof SANCTUARY_BEACON_KEYS)[number];
type BeaconFilterKey = (typeof PRISMARIUM_BEACON_FILTER_KEYS)[number];
type PrismaticBeamKey = (typeof PRISMATIC_BEAM_KEYS)[number];
type BeamFilterKey = (typeof BEAM_FILTER_KEYS)[number];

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

/**
 * Strict pixel-font safety check for Sanctuary Relay-Beacons & Elemental Prismatic-Beam Arts strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (prismarium.ts folds macrons via NFD).
 */
function assertPrismariumPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedBeaconId',
  'selectedId',
  'elementFilter',
  'selectedBeamId',
  'element',
  'accent',
  'darkAccent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertPrismariumPixelFontSafe(value, path, TEXT);
      assertPrismariumPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.prismarium',
  'jr.atlas.g.',
  'jr.prismarium.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('jr.prismarium.'))) {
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
// 1. Pure sanctuaryBeaconsModel, prismaticBeamsModel, Alias Normalizers,
//    Callbacks, and Reactive Module Store Verification
// ============================================================================

test('sanctuaryBeaconsModel & prismaticBeamsModel cover fresh/dormant state, exact aura radii & beam ranges, exact accents, alias normalization, lit/unlit & elemental filtering, empty states, selection preservation & fallback, custom callbacks, and reactive store transitions', () => {
  resetBeaconsBeamsStore();

  assert.deepEqual([...SANCTUARY_BEACON_IDS], [
    'solar_helios_beacon',
    'glacial_prism_beacon',
    'tempest_spire_beacon',
    'nightlord_umbral_beacon',
  ]);
  assert.deepEqual([...SANCTUARY_BEACON_KEYS], [...SANCTUARY_BEACON_IDS]);
  assert.deepEqual([...BEACON_FILTER_KEYS], ['all', 'lit', 'unlit']);
  assert.deepEqual([...PRISMARIUM_BEACON_FILTER_KEYS], [...BEACON_FILTER_KEYS]);

  assert.deepEqual([...PRISMATIC_BEAM_IDS], [
    'solar_radiant_ray',
    'glacial_refracted_ray',
    'tempest_rail_arc',
    'nightlord_void_lance',
  ]);
  assert.deepEqual([...PRISMATIC_BEAM_KEYS], [...PRISMATIC_BEAM_IDS]);
  assert.deepEqual([...BEAM_ELEMENT_FILTER_KEYS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...BEAM_FILTER_KEYS], [...BEAM_ELEMENT_FILTER_KEYS]);

  const litStatusWord = tx('ui.books:pm_bc_lit') || 'Active';
  const unlitStatusWord = tx('ui.books:pm_bc_unlit') || 'Dormant';
  const selectedWord = tx('ui.books:pm_bc_sel') || 'Focused';
  const pickWord = tx('ui.books:pm_bc_pick') || 'Select';

  // 1a. Fresh / dormant state {} -> 0/4 active beacons & 0/4 mastered prismatic-beam arts + exact stats & accents
  const freshBeacons = sanctuaryBeaconsModel({ dim: 0 });
  assert.equal(freshBeacons.filter, 'all');
  assert.equal(freshBeacons.all.length, 4);
  assert.equal(freshBeacons.entries.length, 4);
  assert.equal(freshBeacons.litCount, 0);
  assert.equal(freshBeacons.totalCount, 4);
  assert.equal(freshBeacons.shortTally, tx('ui.books:pm_bc_short', { n: 0 }) || '0/4');
  assert.equal(freshBeacons.tallyText, tx('ui.books:pm_bc_tally', { n: 0 }) || '0/4 active');
  // Default selection falls back to first visible beacon when none requested
  assert.equal(freshBeacons.selectedBeaconId, 'solar_helios_beacon');
  assert.equal(freshBeacons.selectedId, 'solar_helios_beacon');

  const expectedBeacons: readonly [SanctuaryBeaconId, number, string, Colour][] = [
    ['solar_helios_beacon', 24, '24m', 'ember.hi'],
    ['glacial_prism_beacon', 20, '20m', 'cyan.lt'],
    ['tempest_spire_beacon', 26, '26m', 'arm.lt'],
    ['nightlord_umbral_beacon', 22, '22m', 'violet.lt'],
  ];
  for (let i = 0; i < expectedBeacons.length; i++) {
    const [id, auraRadiusM, auraText, accent] = expectedBeacons[i];
    const bc = freshBeacons.all[i];
    assert.equal(bc.id, id);
    assert.equal(bc.auraRadiusM, auraRadiusM);
    assert.equal(bc.auraText, auraText);
    assert.equal(bc.accent, accent);
    assert.equal(SANCTUARY_BEACON_META[id].auraRadiusM, auraRadiusM);
    assert.equal(SANCTUARY_BEACON_META[id].accent, accent);
    assert.ok(bc.name.length > 0, `beacon ${id} has non-empty name`);
    assert.ok(bc.siteLabel.length > 0, `beacon ${id} has non-empty siteLabel`);
    assert.ok(bc.auraSummary.length > 0, `beacon ${id} has non-empty auraSummary`);
    assert.equal(bc.lit, false);
    assert.equal(bc.selected, i === 0);
    assert.equal(bc.statusLabel, unlitStatusWord);
    assert.equal(bc.actionLabel, i === 0 ? selectedWord : pickWord);
  }
  assertAllDisplayStringsSafe(freshBeacons, 'sanctuaryBeaconsModel(fresh)');

  const freshBeams = prismaticBeamsModel({});
  assert.equal(freshBeams.elementFilter, 'all');
  assert.equal(freshBeams.all.length, 4);
  assert.equal(freshBeams.entries.length, 4);
  assert.equal(freshBeams.masteredCount, 0);
  assert.equal(freshBeams.totalCount, 4);
  assert.equal(freshBeams.tallyText, tx('ui.books:pm_bm_tally', { n: 0 }) || '0/4 mastered');
  // Default selection falls back to first visible beam when none requested
  assert.equal(freshBeams.selectedBeamId, 'solar_radiant_ray');
  assert.equal(freshBeams.selectedId, 'solar_radiant_ray');

  const expectedBeams: readonly [
    PrismaticBeamId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
    Colour,
  ][] = [
    ['solar_radiant_ray', 'solar', 18, '18m', 'ember.hi'],
    ['glacial_refracted_ray', 'frost', 16, '16m', 'cyan.lt'],
    ['tempest_rail_arc', 'storm', 20, '20m', 'arm.lt'],
    ['nightlord_void_lance', 'void', 22, '22m', 'violet.lt'],
  ];
  for (let i = 0; i < expectedBeams.length; i++) {
    const [id, element, rangeM, rangeText, accent] = expectedBeams[i];
    const bm = freshBeams.all[i];
    assert.equal(bm.id, id);
    assert.equal(bm.element, element);
    assert.equal(bm.rangeM, rangeM);
    assert.equal(bm.rangeText, rangeText);
    assert.equal(bm.accent, accent);
    assert.equal(PRISMATIC_BEAM_META[id].element, element);
    assert.equal(PRISMATIC_BEAM_META[id].rangeM, rangeM);
    assert.equal(PRISMATIC_BEAM_META[id].accent, accent);
    assert.ok(bm.name.length > 0, `beam ${id} has non-empty name`);
    assert.ok(bm.beamTag.length > 0, `beam ${id} has non-empty beamTag`);
    assert.ok(bm.castSummary.length > 0, `beam ${id} has non-empty castSummary`);
    assert.ok(bm.effectSummary.length > 0, `beam ${id} has non-empty effectSummary`);
    assert.equal(bm.mastered, false);
    assert.equal(bm.selected, i === 0);
  }
  assertAllDisplayStringsSafe(freshBeams, 'prismaticBeamsModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace/hyphens, invalid -> null)
  const beaconAliases: readonly [string | null | undefined, SanctuaryBeaconId | null][] = [
    ['solar_helios_beacon', 'solar_helios_beacon'],
    ['helios_beacon', 'solar_helios_beacon'],
    ['solar', 'solar_helios_beacon'],
    ['ignis', 'solar_helios_beacon'],
    ['luminarch', 'solar_helios_beacon'],
    ['  SOLAR-HELIOS-BEACON  ', 'solar_helios_beacon'],
    ['glacial_prism_beacon', 'glacial_prism_beacon'],
    ['prism_beacon', 'glacial_prism_beacon'],
    ['glacial', 'glacial_prism_beacon'],
    ['frost', 'glacial_prism_beacon'],
    ['glacies', 'glacial_prism_beacon'],
    ['  Glacial Prism Beacon ', 'glacial_prism_beacon'],
    ['tempest_spire_beacon', 'tempest_spire_beacon'],
    ['spire_beacon', 'tempest_spire_beacon'],
    ['tempest', 'tempest_spire_beacon'],
    ['storm', 'tempest_spire_beacon'],
    ['vajra', 'tempest_spire_beacon'],
    ['  TEMPEST-SPIRE-BEACON  ', 'tempest_spire_beacon'],
    ['nightlord_umbral_beacon', 'nightlord_umbral_beacon'],
    ['umbral_beacon', 'nightlord_umbral_beacon'],
    ['nightlord', 'nightlord_umbral_beacon'],
    ['void', 'nightlord_umbral_beacon'],
    ['kalanasa', 'nightlord_umbral_beacon'],
    ['  Nightlord Umbral Beacon ', 'nightlord_umbral_beacon'],
    ['', null],
    ['   ', null],
    ['unknown_beacon', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of beaconAliases) {
    assert.equal(
      normalizeSanctuaryBeaconId(raw),
      expected,
      `normalizeSanctuaryBeaconId(${JSON.stringify(raw)})`,
    );
  }

  const beaconFilterAliases: readonly [string | null | undefined, BeaconFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['lit', 'lit'],
    ['active', 'lit'],
    ['aligned', 'lit'],
    ['  LIT  ', 'lit'],
    ['  ACTIVE  ', 'lit'],
    ['unlit', 'unlit'],
    ['dormant', 'unlit'],
    ['inactive', 'unlit'],
    ['  UNLIT  ', 'unlit'],
    ['  DORMANT  ', 'unlit'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of beaconFilterAliases) {
    assert.equal(
      normalizeBeaconFilter(raw),
      expected,
      `normalizeBeaconFilter(${JSON.stringify(raw)})`,
    );
  }

  const beamAliases: readonly [string | null | undefined, PrismaticBeamId | null][] = [
    ['solar_radiant_ray', 'solar_radiant_ray'],
    ['radiant_ray', 'solar_radiant_ray'],
    ['solar_ray', 'solar_radiant_ray'],
    ['solar', 'solar_radiant_ray'],
    ['ignis', 'solar_radiant_ray'],
    ['luminarch', 'solar_radiant_ray'],
    ['  SOLAR-RADIANT-RAY  ', 'solar_radiant_ray'],
    ['glacial_refracted_ray', 'glacial_refracted_ray'],
    ['refracted_ray', 'glacial_refracted_ray'],
    ['frost_ray', 'glacial_refracted_ray'],
    ['glacial', 'glacial_refracted_ray'],
    ['frost', 'glacial_refracted_ray'],
    ['glacies', 'glacial_refracted_ray'],
    ['  Refracted Ray ', 'glacial_refracted_ray'],
    ['tempest_rail_arc', 'tempest_rail_arc'],
    ['rail_arc', 'tempest_rail_arc'],
    ['storm_ray', 'tempest_rail_arc'],
    ['tempest', 'tempest_rail_arc'],
    ['storm', 'tempest_rail_arc'],
    ['vajra', 'tempest_rail_arc'],
    ['  TEMPEST-RAIL-ARC  ', 'tempest_rail_arc'],
    ['nightlord_void_lance', 'nightlord_void_lance'],
    ['void_lance', 'nightlord_void_lance'],
    ['void_ray', 'nightlord_void_lance'],
    ['nightlord', 'nightlord_void_lance'],
    ['void', 'nightlord_void_lance'],
    ['kalanasa', 'nightlord_void_lance'],
    ['  Void Lance ', 'nightlord_void_lance'],
    ['', null],
    ['   ', null],
    ['unknown_beam', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of beamAliases) {
    assert.equal(
      normalizePrismaticBeamId(raw),
      expected,
      `normalizePrismaticBeamId(${JSON.stringify(raw)})`,
    );
  }

  const beamFilterAliases: readonly [string | null | undefined, BeamElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['fire', 'solar'],
    ['dawn', 'solar'],
    ['radiant', 'solar'],
    ['  SOLAR  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['prism', 'frost'],
    ['  FROST  ', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['rail', 'storm'],
    ['thunder', 'storm'],
    ['  STORM  ', 'storm'],
    ['void', 'void'],
    ['nightlord', 'void'],
    ['eclipse', 'void'],
    ['lance', 'void'],
    ['  VOID  ', 'void'],
    ['', null],
    ['   ', null],
    ['earth_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of beamFilterAliases) {
    assert.equal(
      normalizeBeamElementFilter(raw),
      expected,
      `normalizeBeamElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Lit/unlit filtering (all, lit, unlit), empty states, progression via flags & litIds,
  //     selection preservation when visible & fallback to first visible / null when out-of-filter or empty
  const emptyLit = sanctuaryBeaconsModel({
    flags: new Set(),
    dim: 0,
    filter: 'lit',
    selectedBeaconId: 'solar_helios_beacon',
  });
  assert.equal(emptyLit.filter, 'lit');
  assert.equal(emptyLit.all.length, 4);
  assert.equal(emptyLit.entries.length, 0, 'lit filter returns 0 entries at 0/4 active');
  assert.equal(emptyLit.litCount, 0);
  assert.equal(emptyLit.selectedBeaconId, null, 'empty visible list resolves selectedBeaconId to null');

  const allUnlit = sanctuaryBeaconsModel({ flags: new Set(), dim: 0, filter: 'unlit' });
  assert.equal(allUnlit.entries.length, 4, 'unlit filter returns all 4 at 0/4 active');
  assert.equal(allUnlit.selectedBeaconId, 'solar_helios_beacon');

  // Partial 2/4 via boss/domain flags + dim
  const midLit = sanctuaryBeaconsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'lit',
    selectedBeaconId: 'tempest_spire_beacon',
  });
  assert.equal(midLit.litCount, 2);
  assert.equal(midLit.shortTally, '2/4');
  assert.deepEqual(
    midLit.entries.map((bc) => bc.id),
    ['solar_helios_beacon', 'tempest_spire_beacon'],
  );
  assert.equal(midLit.selectedBeaconId, 'tempest_spire_beacon', 'visible selection preserved');
  assert.equal(midLit.entries[1].selected, true);
  assert.equal(midLit.entries[1].actionLabel, selectedWord);
  assert.equal(midLit.entries[1].statusLabel, litStatusWord);

  // Selection fallback to first visible entry when requested beacon is filtered out
  const midUnlitFallback = sanctuaryBeaconsModel({
    flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
    dim: 2,
    filter: 'unlit',
    selectedBeaconId: 'tempest_spire_beacon',
  });
  assert.deepEqual(
    midUnlitFallback.entries.map((bc) => bc.id),
    ['glacial_prism_beacon', 'nightlord_umbral_beacon'],
  );
  assert.equal(
    midUnlitFallback.selectedBeaconId,
    'glacial_prism_beacon',
    'out-of-filter selection falls back to first visible beacon',
  );
  assert.equal(
    midUnlitFallback.all.find((b) => b.id === 'glacial_prism_beacon')?.selected,
    true,
  );

  // Explicit litIds alias resolution
  const aliasLit = sanctuaryBeaconsModel({
    litIds: ['helios_beacon', 'umbral_beacon'],
    dim: 1,
  });
  assert.equal(aliasLit.litCount, 2);
  assert.deepEqual(
    aliasLit.all.map((bc) => bc.lit),
    [true, false, false, true],
  );

  // Full 4/4 via beacon:all / prismarium:all -> unlit filter empty
  const fullBeacons = sanctuaryBeaconsModel({
    flags: new Set(['beacon:all', 'prismarium:all']),
    dim: 3,
    selectedBeaconId: 'nightlord_umbral_beacon',
  });
  assert.equal(fullBeacons.litCount, 4);
  assert.equal(fullBeacons.shortTally, '4/4');
  assert.equal(fullBeacons.tallyText, tx('ui.books:pm_bc_tally', { n: 4 }) || '4/4 active');
  assert.ok(fullBeacons.all.every((bc) => bc.lit));
  assert.equal(fullBeacons.all[3].selected, true);
  assertAllDisplayStringsSafe(fullBeacons, 'sanctuaryBeaconsModel(full)');

  const fullUnlitEmpty = sanctuaryBeaconsModel({
    flags: new Set(['beacon:all', 'prismarium:all']),
    dim: 3,
    filter: 'unlit',
  });
  assert.equal(fullUnlitEmpty.entries.length, 0, 'unlit filter returns 0 entries at 4/4 active');
  assert.equal(fullUnlitEmpty.selectedBeaconId, null);

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression & fallback selection
  const expectedByElement: Readonly<Record<BeamElementFilter, readonly PrismaticBeamId[]>> = {
    all: PRISMATIC_BEAM_IDS,
    solar: ['solar_radiant_ray'],
    frost: ['glacial_refracted_ray'],
    storm: ['tempest_rail_arc'],
    void: ['nightlord_void_lance'],
  };
  for (const el of BEAM_ELEMENT_FILTER_KEYS) {
    const bm = prismaticBeamsModel({
      flags: new Set(['beam:all', 'prismarium:all']),
      elementFilter: el,
      selectedBeamId: 'solar_radiant_ray',
    });
    assert.equal(bm.elementFilter, el);
    assert.equal(bm.all.length, 4);
    assert.equal(bm.masteredCount, 4);
    assert.deepEqual(
      bm.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching prismatic-beam art(s)`,
    );
    const expectedSel = el === 'all' ? 'solar_radiant_ray' : expectedByElement[el][0];
    assert.equal(
      bm.selectedBeamId,
      expectedSel,
      `elementFilter="${el}" preserves visible selection or falls back to visible entry`,
    );
    assertAllDisplayStringsSafe(bm, `prismaticBeamsModel(filter:${el})`);
  }

  // Partial prismatic-beam mastery via boss/domain flags and masteredIds aliases
  const midBeams = prismaticBeamsModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedBeamId: 'glacial_refracted_ray',
  });
  assert.equal(midBeams.masteredCount, 2);
  assert.equal(midBeams.tallyText, tx('ui.books:pm_bm_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midBeams.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midBeams.all[1].selected, true);

  const aliasBeams = prismaticBeamsModel({
    masteredIds: ['rail_arc', 'kalanasa'],
  });
  assert.equal(aliasBeams.masteredCount, 2);
  assert.deepEqual(
    aliasBeams.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const bfLog: BeaconFilter[] = [];
  const bcLog: SanctuaryBeaconId[] = [];
  const efLog: BeamElementFilter[] = [];
  const bmLog: PrismaticBeamId[] = [];
  const revBeforeCustom = getBeaconsBeamsRev();

  const customBeacons = sanctuaryBeaconsModel({
    filter: 'lit',
    selectedBeaconId: 'tempest_spire_beacon',
    onFilter: (f) => bfLog.push(f),
    onSelectBeacon: (id) => bcLog.push(id),
  });
  customBeacons.onFilter('unlit');
  customBeacons.onSelectBeacon('nightlord_umbral_beacon');

  const customBeams = prismaticBeamsModel({
    elementFilter: 'storm',
    selectedBeamId: 'tempest_rail_arc',
    onElementFilter: (el) => efLog.push(el),
    onSelectBeam: (id) => bmLog.push(id),
  });
  customBeams.onElementFilter('void');
  customBeams.onSelectBeam('nightlord_void_lance');

  assert.deepEqual(bfLog, ['unlit']);
  assert.deepEqual(bcLog, ['nightlord_umbral_beacon']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(bmLog, ['nightlord_void_lance']);
  assert.equal(
    getBeaconsBeamsRev(),
    revBeforeCustom,
    'custom callbacks do not mutate module store',
  );

  // 1f. Store transitions: setBeaconFilter, selectSanctuaryBeacon, setBeamElementFilter,
  //     selectPrismaticBeam, getBeaconsBeamsRev bumps, resetBeaconsBeamsStore
  resetBeaconsBeamsStore();
  let rev = getBeaconsBeamsRev();
  assert.deepEqual(getBeaconsBeamsState(), {
    beaconFilter: 'all',
    selectedBeaconId: null,
    beamElementFilter: 'all',
    selectedBeamId: null,
  });

  setBeaconFilter('all');
  assert.equal(getBeaconsBeamsRev(), rev, 'setting identical beaconFilter is a no-op');
  setBeaconFilter('lit');
  assert.equal(getBeaconsBeamsRev(), ++rev, 'setBeaconFilter bumps rev');
  assert.equal(getBeaconsBeamsState().beaconFilter, 'lit');

  selectSanctuaryBeacon('solar_helios_beacon');
  assert.equal(getBeaconsBeamsRev(), ++rev, 'selectSanctuaryBeacon selects and bumps rev');
  assert.equal(getBeaconsBeamsState().selectedBeaconId, 'solar_helios_beacon');

  // Re-selecting identical sanctuary beacon is idempotent
  selectSanctuaryBeacon('solar_helios_beacon');
  assert.equal(
    getBeaconsBeamsRev(),
    rev,
    'selectSanctuaryBeacon with identical ID is idempotent',
  );
  assert.equal(getBeaconsBeamsState().selectedBeaconId, 'solar_helios_beacon');

  selectSanctuaryBeacon(null);
  assert.equal(
    getBeaconsBeamsRev(),
    ++rev,
    'selectSanctuaryBeacon(null) clears active selection and bumps rev',
  );
  assert.equal(getBeaconsBeamsState().selectedBeaconId, null);

  selectSanctuaryBeacon(null);
  assert.equal(
    getBeaconsBeamsRev(),
    rev,
    'selectSanctuaryBeacon(null) when already null is idempotent',
  );

  selectSanctuaryBeacon('tempest_spire_beacon');
  assert.equal(getBeaconsBeamsRev(), ++rev);
  assert.equal(getBeaconsBeamsState().selectedBeaconId, 'tempest_spire_beacon');

  setBeamElementFilter('all');
  assert.equal(getBeaconsBeamsRev(), rev, 'setting identical beamElementFilter is a no-op');
  setBeamElementFilter('frost');
  assert.equal(getBeaconsBeamsRev(), ++rev, 'setBeamElementFilter bumps rev');
  assert.equal(getBeaconsBeamsState().beamElementFilter, 'frost');

  selectPrismaticBeam('nightlord_void_lance');
  assert.equal(getBeaconsBeamsRev(), ++rev, 'selectPrismaticBeam selects and bumps rev');
  assert.equal(getBeaconsBeamsState().selectedBeamId, 'nightlord_void_lance');

  // Re-selecting identical prismatic beam is idempotent
  selectPrismaticBeam('nightlord_void_lance');
  assert.equal(
    getBeaconsBeamsRev(),
    rev,
    'selectPrismaticBeam with identical ID is idempotent',
  );

  selectPrismaticBeam(null);
  assert.equal(
    getBeaconsBeamsRev(),
    ++rev,
    'selectPrismaticBeam(null) clears active selection and bumps rev',
  );
  assert.equal(getBeaconsBeamsState().selectedBeamId, null);

  selectPrismaticBeam(null);
  assert.equal(
    getBeaconsBeamsRev(),
    rev,
    'selectPrismaticBeam(null) when already null is idempotent',
  );

  selectPrismaticBeam('solar_radiant_ray');
  assert.equal(getBeaconsBeamsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeBeacons = sanctuaryBeaconsModel();
  assert.equal(storeBeacons.filter, 'lit');
  storeBeacons.onFilter('unlit');
  assert.equal(getBeaconsBeamsRev(), ++rev);
  storeBeacons.onSelectBeacon('nightlord_umbral_beacon');
  assert.equal(getBeaconsBeamsRev(), ++rev);
  assert.equal(getBeaconsBeamsState().selectedBeaconId, 'nightlord_umbral_beacon');

  const storeBeams = prismaticBeamsModel();
  assert.equal(storeBeams.elementFilter, 'frost');
  assert.equal(storeBeams.selectedBeamId, 'glacial_refracted_ray');
  storeBeams.onElementFilter('void');
  assert.equal(getBeaconsBeamsRev(), ++rev);
  storeBeams.onSelectBeam('tempest_rail_arc');
  assert.equal(getBeaconsBeamsRev(), ++rev);
  assert.equal(getBeaconsBeamsState().selectedBeamId, 'tempest_rail_arc');

  resetBeaconsBeamsStore();
  assert.equal(getBeaconsBeamsRev(), ++rev, 'resetBeaconsBeamsStore bumps rev when dirty');
  assert.deepEqual(getBeaconsBeamsState(), {
    beaconFilter: 'all',
    selectedBeaconId: null,
    beamElementFilter: 'all',
    selectedBeamId: null,
  });
  resetBeaconsBeamsStore();
  assert.equal(getBeaconsBeamsRev(), rev, 'second resetBeaconsBeamsStore is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Prismarium Interactive Harness for Tests 2 & 3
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
  eclipseTab: tx('ui.books:ec_tab') || 'PACTS',
  halcyonTab: tx('ui.books:hl_tab') || 'GROVE',
  solariumTab: tx('ui.books:sr_tab') || 'CAIRN',
  meridianTab: tx('ui.books:md_tab') || 'DIALS',
  astrolabeTab: tx('ui.books:as_tab') || 'HALO',
  prismariumTab: tx('ui.books:pm_tab') || 'PRISM',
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

const PRISMARIUM_WORDS: PrismariumSpreadWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  meridianTab: tx('ui.books:md_tab') || 'DIALS',
  astrolabeTab: tx('ui.books:as_tab') || 'HALO',
  prismariumTab: tx('ui.books:pm_tab') || 'PRISM',
  leftTitle: tx('ui.books:pm_left_title') || 'Relay Beacons',
  rightTitle: tx('ui.books:pm_right_title') || 'Prism Beams',
  beaconFilters: {
    all: tx('ui.books:pm_bf_all') || 'ALL',
    lit: tx('ui.books:pm_bf_lit') || 'ACTIVE',
    unlit: tx('ui.books:pm_bf_unlit') || 'DORMANT',
  },
  beamFilters: {
    all: tx('ui.books:pm_ef_all') || 'ALL',
    solar: tx('ui.books:pm_ef_solar') || 'SOLAR',
    frost: tx('ui.books:pm_ef_frost') || 'FROST',
    storm: tx('ui.books:pm_ef_storm') || 'STORM',
    void: tx('ui.books:pm_ef_void') || 'VOID',
  },
  emptyBeacon: tx('ui.books:pm_bc_empty') || 'No beacons in this filter',
  emptyBeam: tx('ui.books:pm_bm_empty') || 'No beams in this element',
};

function createInteractivePrismariumJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  litIds?: readonly string[];
  masteredIds?: readonly string[];
  beaconFilter?: BeaconFilterKey;
  selectedBeaconId?: SanctuaryBeaconKey | null;
  beamFilter?: BeamFilterKey;
  selectedBeamId?: PrismaticBeamKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    closedCount: 0,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    beaconFilter: (opts.beaconFilter ?? 'all') as BeaconFilterKey,
    selectedBeaconId:
      opts.selectedBeaconId !== undefined
        ? opts.selectedBeaconId
        : (null as SanctuaryBeaconKey | null),
    beamFilter: (opts.beamFilter ?? 'all') as BeamFilterKey,
    selectedBeamId:
      opts.selectedBeamId !== undefined
        ? opts.selectedBeamId
        : (null as PrismaticBeamKey | null),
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
      onEclipseMode: () => {
        state.standingMode = 'eclipse';
      },
      onHalcyonMode: () => {
        state.standingMode = 'halcyon';
      },
      onSolariumMode: () => {
        state.standingMode = 'solarium';
      },
      onMeridianMode: () => {
        state.standingMode = 'meridian';
      },
      onAstrolabeMode: () => {
        state.standingMode = 'astrolabe';
      },
      onPrismariumMode: () => {
        state.standingMode = 'prismarium';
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

    const bmLeft = sanctuaryBeaconsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      litIds: opts.litIds,
      filter: state.beaconFilter,
      selectedBeaconId: state.selectedBeaconId,
      onFilter: (f) => {
        state.beaconFilter = f;
      },
      onSelectBeacon: (id) => {
        state.selectedBeaconId =
          opts.toggleSelection && state.selectedBeaconId === id ? null : id;
      },
    });

    const bmRight = prismaticBeamsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.beamFilter,
      selectedBeamId: state.selectedBeamId,
      onElementFilter: (el) => {
        state.beamFilter = el;
      },
      onSelectBeam: (id) => {
        state.selectedBeamId =
          opts.toggleSelection && state.selectedBeamId === id ? null : id;
      },
    });

    const prismarium: PrismariumSpreadView = {
      beaconFilter: bmLeft.filter,
      beacons: bmLeft.entries.map((bc) => ({
        id: bc.id,
        name: bc.name,
        siteLabel: bc.siteLabel,
        auraRadiusM: bc.auraRadiusM,
        auraText: bc.auraText,
        auraSummary: bc.auraSummary,
        lit: bc.lit,
        statusLabel: bc.statusLabel,
        selected: bc.selected,
        actionLabel: bc.actionLabel,
        accent: bc.accent,
      })),
      beaconShortTally: bmLeft.shortTally,
      beaconTally: bmLeft.tallyText,
      selectedBeaconId: bmLeft.selectedBeaconId,
      beamFilter: bmRight.elementFilter,
      beams: bmRight.entries.map((bm) => ({
        id: bm.id,
        element: bm.element,
        name: bm.name,
        rangeM: bm.rangeM,
        rangeText: bm.rangeText,
        beamTag: bm.beamTag,
        castSummary: bm.castSummary,
        effectSummary: bm.effectSummary,
        mastered: bm.mastered,
        selected: bm.selected,
        accent: bm.accent,
      })),
      beamTally: bmRight.tallyText,
      selectedBeamId: bmRight.selectedBeamId,
      words: PRISMARIUM_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onMeridianMode: () => {
        state.standingMode = 'meridian';
      },
      onAstrolabeMode: () => {
        state.standingMode = 'astrolabe';
      },
      onBeaconFilter: (f) => bmLeft.onFilter(f),
      onSelectBeacon: (id) => bmLeft.onSelectBeacon(id),
      onBeamFilter: (el) => bmRight.onElementFilter(el),
      onSelectBeam: (id) => bmRight.onSelectBeam(id),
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
              hint: 'Kindle the sanctuary relay beacon.',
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
      prismarium,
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
// 2. Prismarium 2-Page Spread Layout & Pixel-Art Audit Across All 4 Viewports
//    (Fresh, Endgame, Filtered Single-Item, Empty States, & 8 Custom 7x7 Emblems)
// ============================================================================

test('prismarium 2-page spread renders fresh, endgame (4/4 active, 4/4 mastered), filtered single-item, and empty states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, all 8 custom 7x7 pixmap emblems painted, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof prismariumSpread, 'function');
  assert.equal(typeof prismariumPages, 'function');
  assert.equal(typeof prismariumLeftPage, 'function');
  assert.equal(typeof prismariumRightPage, 'function');
  assert.equal(typeof prismariumFocusId, 'function');
  assert.equal(typeof prismariumRightFocusId, 'function');

  // Verify all 8 exported 7x7 emblems have valid dimensions and non-zero solid pixels
  for (const id of SANCTUARY_BEACON_KEYS) {
    const pm = BEACON_EMBLEMS[id];
    assert.ok(pm, `BEACON_EMBLEMS includes ${id}`);
    assert.equal(pm.w, 7);
    assert.equal(pm.h, 7);
    assert.ok(countSolidMapCells(pm) > 0, `BEACON_EMBLEMS[${id}] has solid pixels`);
  }
  for (const id of PRISMATIC_BEAM_KEYS) {
    const pm = BEAM_EMBLEMS[id];
    assert.ok(pm, `BEAM_EMBLEMS includes ${id}`);
    assert.equal(pm.w, 7);
    assert.equal(pm.h, 7);
    assert.ok(countSolidMapCells(pm) > 0, `BEAM_EMBLEMS[${id}] has solid pixels`);
  }

  // Measure-based sanity checks for mode pills and elemental filter chips inside SMALL face
  assert.ok(measure(PRISMARIUM_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(PRISMARIUM_WORDS.meridianTab, SMALL) <= 26, 'meridianTab (DIALS) fits 30px pill');
  assert.ok(measure(PRISMARIUM_WORDS.astrolabeTab, SMALL) <= 26, 'astrolabeTab (HALO) fits 30px pill');
  assert.ok(measure(PRISMARIUM_WORDS.prismariumTab, SMALL) <= 28, 'prismariumTab (PRISM) fits 32px pill');
  assert.ok(measure(PRISMARIUM_WORDS.beamFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(PRISMARIUM_WORDS.beamFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(PRISMARIUM_WORDS.beamFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(PRISMARIUM_WORDS.beamFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(PRISMARIUM_WORDS.beamFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Fresh / Dormant: 0/4 active + 0/4 mastered + filter 'all'
    const freshHarness = createInteractivePrismariumJournal({
      standingMode: 'prismarium',
      flags: new Set(),
      dim: 0,
      beaconFilter: 'all',
      selectedBeaconId: null,
      beamFilter: 'all',
      selectedBeamId: null,
    });
    const freshView = freshHarness.buildView();
    assert.equal(freshView.prismarium!.beaconShortTally, '0/4');
    assert.equal(freshView.prismarium!.beacons.length, 4);
    assert.equal(freshView.prismarium!.beams.length, 4);
    assert.equal(prismariumFocusId(freshView.prismarium!), 'jr.prismarium.bc.solar_helios_beacon');
    assert.equal(prismariumRightFocusId(freshView.prismarium!), 'jr.prismarium.bm.solar_radiant_ray');
    auditBookSpread(freshView, ui, w, h, `prismarium-fresh/${w}x${h}`, violations);

    // 2b. Endgame: 4/4 active + 4/4 mastered + focused beacon & focused prismatic-beam art
    const endgameHarness = createInteractivePrismariumJournal({
      standingMode: 'prismarium',
      flags: new Set([
        'beacon:all',
        'beam:all',
        'prismarium:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      beaconFilter: 'all',
      selectedBeaconId: 'nightlord_umbral_beacon',
      beamFilter: 'all',
      selectedBeamId: 'nightlord_void_lance',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.prismarium!.beaconShortTally, '4/4');
    assert.equal(
      endgameView.prismarium!.beaconTally,
      tx('ui.books:pm_bc_tally', { n: 4 }) || '4/4 active',
    );
    assert.equal(
      endgameView.prismarium!.beamTally,
      tx('ui.books:pm_bm_tally', { n: 4 }) || '4/4 mastered',
    );
    assert.equal(endgameView.prismarium!.beacons.filter((bc) => bc.lit).length, 4);
    assert.equal(endgameView.prismarium!.beams.filter((bm) => bm.mastered).length, 4);
    assert.equal(
      prismariumFocusId(endgameView.prismarium!),
      'jr.prismarium.bc.nightlord_umbral_beacon',
    );
    assert.equal(
      prismariumRightFocusId(endgameView.prismarium!),
      'jr.prismarium.bm.nightlord_void_lance',
    );

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `prismarium-endgame/${w}x${h}`,
      violations,
    );

    // Measure-based fit check against actual mounted relay-beacon filter chips
    for (const bfKey of PRISMARIUM_BEACON_FILTER_KEYS) {
      const chip = endgameAudit.nodes.find((n) => n.id === `jr.prismarium.bf.${bfKey}`);
      assert.ok(chip, `${w}x${h}: left page mounts jr.prismarium.bf.${bfKey}`);
      assert.ok(
        measure(PRISMARIUM_WORDS.beaconFilters[bfKey], SMALL) <= chip.w - 4,
        `${w}x${h}: jr.prismarium.bf.${bfKey} label "${PRISMARIUM_WORDS.beaconFilters[bfKey]}" fits chip w=${chip.w}`,
      );
    }

    // Verify horizontal gap between right heading ("Prism Beams") and jr.prismarium.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'jr.prismarium.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts jr.prismarium.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before jr.prismarium.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(PRISMARIUM_WORDS.rightTitle, rightHeadingNode.w),
      PRISMARIUM_WORDS.rightTitle,
      `${w}x${h}: right heading "${PRISMARIUM_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(PRISMARIUM_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find(
      (t) => t.nodeId === 'jr.prismarium.right.tally',
    );
    assert.ok(tallyDraw, `${w}x${h}: jr.prismarium.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and jr.prismarium.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'jr.prismarium.atlas',
      'jr.prismarium.meridian',
      'jr.prismarium.astrolabe',
      'jr.prismarium.prismarium',
      'jr.prismarium.bf.all',
      'jr.prismarium.bf.lit',
      'jr.prismarium.bf.unlit',
      'jr.prismarium.left.tally',
      'jr.prismarium.right.tally',
      'jr.prismarium.ef.all',
      'jr.prismarium.ef.solar',
      'jr.prismarium.ef.frost',
      'jr.prismarium.ef.storm',
      'jr.prismarium.ef.void',
      'jr.prismarium.bc.solar_helios_beacon',
      'jr.prismarium.bc.glacial_prism_beacon',
      'jr.prismarium.bc.tempest_spire_beacon',
      'jr.prismarium.bc.nightlord_umbral_beacon',
      'jr.prismarium.bm.solar_radiant_ray',
      'jr.prismarium.bm.glacial_refracted_ray',
      'jr.prismarium.bm.tempest_rail_arc',
      'jr.prismarium.bm.nightlord_void_lance',
    ];
    for (const pmId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === pmId),
        `${w}x${h}: endgame Prismarium mounts ${pmId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some(
        (t) => t.nodeId === 'jr.prismarium.prismarium' && t.text === 'PRISM',
      ),
      `${w}x${h}: jr.prismarium.prismarium renders "PRISM" without truncation`,
    );

    // Verify all 8 custom 7x7 pixmap emblems (4 Sanctuary Relay-Beacons + 4 Elemental Prismatic-Beam Arts) paint non-zero pixels
    const expectedEmblemNodeIds = [
      ...SANCTUARY_BEACON_KEYS.map((id) => `jr.prismarium.bc.${id}`),
      ...PRISMATIC_BEAM_KEYS.map((id) => `jr.prismarium.bm.${id}`),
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

    // 2c. Filtered single-item state: 1 active beacon + solar beam filter
    const singleItemHarness = createInteractivePrismariumJournal({
      standingMode: 'prismarium',
      flags: new Set(['boss_luminarch']),
      dim: 1,
      beaconFilter: 'lit',
      selectedBeaconId: 'solar_helios_beacon',
      beamFilter: 'solar',
      selectedBeamId: 'solar_radiant_ray',
    });
    const singleItemView = singleItemHarness.buildView();
    assert.deepEqual(
      singleItemView.prismarium!.beacons.map((b) => b.id),
      ['solar_helios_beacon'],
    );
    assert.deepEqual(
      singleItemView.prismarium!.beams.map((b) => b.id),
      ['solar_radiant_ray'],
    );
    auditBookSpread(singleItemView, ui, w, h, `prismarium-single-item/${w}x${h}`, violations);

    // 2d. Starter Empty Filter: lit when 0/4 + frost elemental filter (and out-of-filter focus fallback)
    const starterEmptyHarness = createInteractivePrismariumJournal({
      standingMode: 'prismarium',
      flags: new Set(),
      dim: 0,
      beaconFilter: 'lit',
      selectedBeaconId: 'solar_helios_beacon',
      beamFilter: 'frost',
      selectedBeamId: 'glacial_refracted_ray',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.prismarium!.beaconShortTally, '0/4');
    assert.equal(starterEmptyView.prismarium!.beacons.length, 0);
    assert.deepEqual(
      starterEmptyView.prismarium!.beams.map((bm) => bm.id),
      ['glacial_refracted_ray'],
    );
    assert.equal(prismariumFocusId(starterEmptyView.prismarium!), 'jr.prismarium.bf.lit');
    assert.equal(
      prismariumRightFocusId(starterEmptyView.prismarium!),
      'jr.prismarium.bm.glacial_refracted_ray',
    );

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `prismarium-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'jr.prismarium.bc.empty'),
      `${w}x${h}: lit filter at 0/4 mounts jr.prismarium.bc.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'jr.prismarium.bm.glacial_refracted_ray'),
      `${w}x${h}: frost filter mounts jr.prismarium.bm.glacial_refracted_ray`,
    );

    // 2e. Endgame Empty Filter: unlit when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractivePrismariumJournal({
      standingMode: 'prismarium',
      flags: new Set(['beacon:all', 'beam:all', 'prismarium:all']),
      dim: 3,
      beaconFilter: 'unlit',
      selectedBeaconId: null,
      beamFilter: 'void',
      selectedBeamId: 'nightlord_void_lance',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.prismarium!.beacons.length, 0);
    assert.deepEqual(
      endgameEmptyView.prismarium!.beams.map((bm) => bm.id),
      ['nightlord_void_lance'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `prismarium-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'jr.prismarium.bc.empty'),
      `${w}x${h}: unlit filter at 4/4 mounts jr.prismarium.bc.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'jr.prismarium.bm.nightlord_void_lance'),
      `${w}x${h}: void filter mounts jr.prismarium.bm.nightlord_void_lance`,
    );

    // 2f. Explicit empty right-page beam state mounts jr.prismarium.bm.empty and falls back focus to jr.prismarium.ef.storm
    const emptyBeamBase = freshHarness.buildView();
    const emptyBeamSpread: PrismariumSpreadView = {
      ...emptyBeamBase.prismarium!,
      beamFilter: 'storm',
      beams: [],
      selectedBeamId: null,
    };
    assert.equal(prismariumRightFocusId(emptyBeamSpread), 'jr.prismarium.ef.storm');
    const emptyBeamAudit = auditBookSpread(
      { ...emptyBeamBase, prismarium: emptyBeamSpread },
      ui,
      w,
      h,
      `prismarium-empty-beam/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyBeamAudit.nodes.some((n) => n.id === 'jr.prismarium.bm.empty'),
      `${w}x${h}: empty beam list mounts jr.prismarium.bm.empty`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Prismarium 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Prismarium (PRISM) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Tab, Enter, Escape), and tab round-trips (ATLAS, DIALS, HALO, PRISM) work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractivePrismariumJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_storm_cleared']),
      dim: 1,
      beaconFilter: 'all',
      selectedBeaconId: null,
      beamFilter: 'all',
      selectedBeamId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.prismarium (PRISM) cleanly
    const atlasAudit = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `atlas-prismarium/${w}x${h}`,
      violations,
    );
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.prismarium',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some(
        (t) => t.nodeId === 'jr.atlas.prismarium' && t.text === 'PRISM',
      ),
      `${w}x${h}: jr.atlas.prismarium renders "PRISM" with zero truncation`,
    );

    // Activate jr.atlas.prismarium -> switches to standingMode: 'prismarium'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.prismarium')!.node);
    assert.equal(
      harness.state.standingMode,
      'prismarium',
      `${w}x${h}: activating jr.atlas.prismarium enters prismarium mode`,
    );

    // 3b. Click every beacon filter chip (jr.prismarium.bf.lit / unlit / all)
    for (const bfKey of ['lit', 'unlit', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `pm-pre-bf-${bfKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `jr.prismarium.bf.${bfKey}`);
      assert.ok(chip, `${w}x${h}: beacon filter chip jr.prismarium.bf.${bfKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.beaconFilter, bfKey);
      const nextView = harness.buildView();
      assert.equal(nextView.prismarium!.beaconFilter, bfKey);
      if (bfKey === 'lit') assert.equal(nextView.prismarium!.beacons.length, 2);
      if (bfKey === 'unlit') assert.equal(nextView.prismarium!.beacons.length, 2);
      if (bfKey === 'all') assert.equal(nextView.prismarium!.beacons.length, 4);
      auditBookSpread(nextView, ui, w, h, `pm-bf-${bfKey}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental beam filter chip (jr.prismarium.ef.solar / frost / storm / void / all)
    for (const efKey of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `pm-pre-ef-${efKey}/${w}x${h}`,
        violations,
      );
      const chip = pre.nodes.find((n) => n.id === `jr.prismarium.ef.${efKey}`);
      assert.ok(chip, `${w}x${h}: beam filter chip jr.prismarium.ef.${efKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.beamFilter, efKey);
      const nextView = harness.buildView();
      assert.equal(nextView.prismarium!.beamFilter, efKey);
      assert.equal(nextView.prismarium!.beams.length, efKey === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `pm-ef-${efKey}/${w}x${h}`, violations);
    }

    // 3d. Click every sanctuary relay-beacon card (select & toggle off)
    for (const bcId of SANCTUARY_BEACON_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `pm-pre-bc-${bcId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `jr.prismarium.bc.${bcId}`);
      assert.ok(card, `${w}x${h}: beacon card jr.prismarium.bc.${bcId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedBeaconId, bcId);
      auditBookSpread(harness.buildView(), ui, w, h, `pm-bc-${bcId}/${w}x${h}`, violations);
    }
    const curBcCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `pm-bc-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `jr.prismarium.bc.${harness.state.selectedBeaconId}`)!;
    activateNode(curBcCard.node);
    assert.equal(
      harness.state.selectedBeaconId,
      null,
      `${w}x${h}: re-clicking sanctuary relay-beacon toggles focus off`,
    );

    // 3e. Click every prismatic-beam combat art card (select & toggle off)
    for (const bmId of PRISMATIC_BEAM_KEYS) {
      const pre = auditBookSpread(
        harness.buildView(),
        ui,
        w,
        h,
        `pm-pre-bm-${bmId}/${w}x${h}`,
        violations,
      );
      const card = pre.nodes.find((n) => n.id === `jr.prismarium.bm.${bmId}`);
      assert.ok(card, `${w}x${h}: beam card jr.prismarium.bm.${bmId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedBeamId, bmId);
      auditBookSpread(harness.buildView(), ui, w, h, `pm-bm-${bmId}/${w}x${h}`, violations);
    }
    const curBmCard = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `pm-bm-toggle/${w}x${h}`,
      violations,
    ).nodes.find((n) => n.id === `jr.prismarium.bm.${harness.state.selectedBeamId}`)!;
    activateNode(curBmCard.node);
    assert.equal(
      harness.state.selectedBeamId,
      null,
      `${w}x${h}: re-clicking prismatic-beam art toggles selection off`,
    );

    // 3f. Keyboard navigation: '1'..'4' select beacons 0..3 and focus jr.prismarium.bc.*
    harness.state.selectedBeaconId = null;
    for (let i = 0; i < SANCTUARY_BEACON_KEYS.length; i++) {
      const expectedBc = SANCTUARY_BEACON_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedBeaconId, expectedBc);
      assert.equal(ui.focused(), `jr.prismarium.bc.${expectedBc}`);
    }

    // Left-page focus (jr.prismarium.bc.* / jr.prismarium.bf.*): ArrowRight / ArrowLeft cycle beacon filter chips
    ui.focusOn('jr.prismarium.bf.all');
    harness.state.beaconFilter = 'all';
    const kBfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-bfr1/${w}x${h}`, violations);
    kBfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.beaconFilter, 'lit');
    assert.equal(ui.focused(), 'jr.prismarium.bf.lit');

    const kBfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-bfr2/${w}x${h}`, violations);
    kBfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.beaconFilter, 'unlit');
    assert.equal(ui.focused(), 'jr.prismarium.bf.unlit');

    const kBfLeft = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-bfl1/${w}x${h}`, violations);
    kBfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.beaconFilter, 'lit');
    assert.equal(ui.focused(), 'jr.prismarium.bf.lit');

    // Enter on focused jr.prismarium.bf.all restores 'all'
    ui.focusOn('jr.prismarium.bf.all');
    const kEnterBf = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-enter-bf/${w}x${h}`, violations);
    kEnterBf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.beaconFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through beacons & Enter selects focused beacon
    harness.state.selectedBeaconId = 'solar_helios_beacon';
    ui.focusOn('jr.prismarium.bc.solar_helios_beacon');
    const kBcDn = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-bcdn/${w}x${h}`, violations);
    kBcDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedBeaconId, 'glacial_prism_beacon');
    assert.equal(ui.focused(), 'jr.prismarium.bc.glacial_prism_beacon');

    const kBcUp = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-bcup/${w}x${h}`, violations);
    kBcUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedBeaconId, 'solar_helios_beacon');
    assert.equal(ui.focused(), 'jr.prismarium.bc.solar_helios_beacon');

    // Enter on focused jr.prismarium.bc.tempest_spire_beacon selects it
    ui.focusOn('jr.prismarium.bc.tempest_spire_beacon');
    const kEnterBc = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-enter-bc/${w}x${h}`, violations);
    kEnterBc.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBeaconId, 'tempest_spire_beacon');

    // Right-page focus (jr.prismarium.ef.* / jr.prismarium.bm.*): ArrowRight / ArrowLeft cycle elemental beam filters
    ui.focusOn('jr.prismarium.ef.all');
    harness.state.beamFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.beamFilter, 'solar');
    assert.equal(ui.focused(), 'jr.prismarium.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.beamFilter, 'frost');
    assert.equal(ui.focused(), 'jr.prismarium.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.beamFilter, 'solar');

    // Enter on focused jr.prismarium.ef.all restores 'all'
    ui.focusOn('jr.prismarium.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.beamFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through beams & Enter selects/toggles focused beam
    harness.state.selectedBeamId = 'solar_radiant_ray';
    ui.focusOn('jr.prismarium.bm.solar_radiant_ray');
    const kBmDn = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-bmdn/${w}x${h}`, violations);
    kBmDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedBeamId, 'glacial_refracted_ray');
    assert.equal(ui.focused(), 'jr.prismarium.bm.glacial_refracted_ray');

    const kBmUp = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-bmup/${w}x${h}`, violations);
    kBmUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedBeamId, 'solar_radiant_ray');

    ui.focusOn('jr.prismarium.bm.nightlord_void_lance');
    const kEnterBm = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-enter-bm/${w}x${h}`, violations);
    kEnterBm.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBeamId, 'nightlord_void_lance');

    // Enter again on already-selected beam toggles selection off
    const kEnterBmOff = auditBookSpread(
      harness.buildView(),
      ui,
      w,
      h,
      `pm-k-enter-bm-off/${w}x${h}`,
      violations,
    );
    kEnterBmOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBeamId, null);

    // Tab switches focus cleanly between left page and right page
    const tabAudit = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-tab-nav/${w}x${h}`, violations);
    const focusablePmIds = tabAudit.nodes
      .filter((n) => n.node.focus && n.id.startsWith('jr.prismarium.'))
      .map((n) => n.id);
    assert.ok(
      focusablePmIds.length >= 16,
      `${w}x${h}: Prismarium exposes all focusable tabs, filter chips, and cards (got ${focusablePmIds.length})`,
    );
    ui.focusOn('jr.prismarium.bc.solar_helios_beacon');
    assert.equal(tabAudit.screen.on?.key?.(keyEv('Tab')), true);
    assert.ok(
      ui.focused()?.startsWith('jr.prismarium.bm.') || ui.focused()?.startsWith('jr.prismarium.ef.'),
      `${w}x${h}: Tab from left page moves focus to right page (got ${ui.focused()})`,
    );
    assert.equal(tabAudit.screen.on?.key?.(keyEv('Tab', true)), true);
    assert.ok(
      ui.focused()?.startsWith('jr.prismarium.bc.') || ui.focused()?.startsWith('jr.prismarium.bf.'),
      `${w}x${h}: Tab from right page moves focus back to left page (got ${ui.focused()})`,
    );

    // Escape closes the Journal cleanly via onClose
    const closesBefore = harness.state.closedCount;
    const escHandled = tabAudit.screen.on?.key?.(keyEv('Escape'));
    assert.equal(escHandled, true, `${w}x${h}: Escape handled by journalScreen`);
    assert.equal(
      harness.state.closedCount,
      closesBefore + 1,
      `${w}x${h}: Escape triggers journal onClose`,
    );

    // 3g. Tab jumps via keyboard Enter AND pointer click: meridian (DIALS), astrolabe (HALO), prismarium (PRISM), atlas (ATLAS) -> round-trip to prismarium
    ui.focusOn('jr.prismarium.meridian');
    const kTabMeridian = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-tab-md/${w}x${h}`, violations);
    kTabMeridian.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'meridian');

    harness.state.standingMode = 'prismarium';
    ui.focusOn('jr.prismarium.astrolabe');
    const kTabAstrolabe = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-tab-as/${w}x${h}`, violations);
    kTabAstrolabe.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'astrolabe');

    harness.state.standingMode = 'prismarium';
    ui.focusOn('jr.prismarium.atlas');
    const kTabAtlas = auditBookSpread(harness.buildView(), ui, w, h, `pm-k-tab-atl/${w}x${h}`, violations);
    kTabAtlas.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atlas');

    harness.state.standingMode = 'prismarium';
    const pmRound = auditBookSpread(harness.buildView(), ui, w, h, `pm-round/${w}x${h}`, violations);
    activateNode(pmRound.nodes.find((n) => n.id === 'jr.prismarium.prismarium')!.node);
    assert.equal(harness.state.standingMode, 'prismarium');
    activateNode(pmRound.nodes.find((n) => n.id === 'jr.prismarium.meridian')!.node);
    assert.equal(harness.state.standingMode, 'meridian');
    activateNode(pmRound.nodes.find((n) => n.id === 'jr.prismarium.astrolabe')!.node);
    assert.equal(harness.state.standingMode, 'astrolabe');
    activateNode(pmRound.nodes.find((n) => n.id === 'jr.prismarium.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.prismarium')!.node);
    assert.equal(
      harness.state.standingMode,
      'prismarium',
      `${w}x${h}: jr.atlas.prismarium round-trips back to prismarium`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Prismarium navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete 50-Key ui.books:pm_* Catalog Coverage
// ============================================================================

test('all 50 ui.books:pm_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const catalogPmKeys = textIds().filter((id) => id.startsWith('ui.books:pm_'));
  assert.equal(
    catalogPmKeys.length,
    50,
    `catalog must include all 50 ui.books:pm_* keys (found ${catalogPmKeys.length})`,
  );

  const expectedPmKeys = [
    'ui.books:pm_tab',
    'ui.books:pm_left_title',
    'ui.books:pm_right_title',
    'ui.books:pm_bf_all',
    'ui.books:pm_bf_lit',
    'ui.books:pm_bf_unlit',
    'ui.books:pm_bc_short',
    'ui.books:pm_bc_tally',
    'ui.books:pm_bc_lit',
    'ui.books:pm_bc_unlit',
    'ui.books:pm_bc_sel',
    'ui.books:pm_bc_pick',
    'ui.books:pm_bc_rad',
    'ui.books:pm_bc_empty',
    'ui.books:pm_bc_n.solar_helios_beacon',
    'ui.books:pm_bc_n.glacial_prism_beacon',
    'ui.books:pm_bc_n.tempest_spire_beacon',
    'ui.books:pm_bc_n.nightlord_umbral_beacon',
    'ui.books:pm_bc_s.solar_helios_beacon',
    'ui.books:pm_bc_s.glacial_prism_beacon',
    'ui.books:pm_bc_s.tempest_spire_beacon',
    'ui.books:pm_bc_s.nightlord_umbral_beacon',
    'ui.books:pm_bc_a.solar_helios_beacon',
    'ui.books:pm_bc_a.glacial_prism_beacon',
    'ui.books:pm_bc_a.tempest_spire_beacon',
    'ui.books:pm_bc_a.nightlord_umbral_beacon',
    'ui.books:pm_ef_all',
    'ui.books:pm_ef_solar',
    'ui.books:pm_ef_frost',
    'ui.books:pm_ef_storm',
    'ui.books:pm_ef_void',
    'ui.books:pm_bm_tally',
    'ui.books:pm_bm_rng',
    'ui.books:pm_bm_empty',
    'ui.books:pm_bm_n.solar_radiant_ray',
    'ui.books:pm_bm_n.glacial_refracted_ray',
    'ui.books:pm_bm_n.tempest_rail_arc',
    'ui.books:pm_bm_n.nightlord_void_lance',
    'ui.books:pm_bm_t.solar_radiant_ray',
    'ui.books:pm_bm_t.glacial_refracted_ray',
    'ui.books:pm_bm_t.tempest_rail_arc',
    'ui.books:pm_bm_t.nightlord_void_lance',
    'ui.books:pm_bm_c.solar_radiant_ray',
    'ui.books:pm_bm_c.glacial_refracted_ray',
    'ui.books:pm_bm_c.tempest_rail_arc',
    'ui.books:pm_bm_c.nightlord_void_lance',
    'ui.books:pm_bm_e.solar_radiant_ray',
    'ui.books:pm_bm_e.glacial_refracted_ray',
    'ui.books:pm_bm_e.tempest_rail_arc',
    'ui.books:pm_bm_e.nightlord_void_lance',
  ] as const;

  assert.equal(expectedPmKeys.length, 50, 'expectedPmKeys enumerates all 50 ui.books:pm_* keys');

  const allAuditKeys = Array.from(new Set([...expectedPmKeys, ...catalogPmKeys]));
  assert.equal(allAuditKeys.length, 50, 'expectedPmKeys matches catalog ui.books:pm_* keys 1-to-1');

  const sampleSlots = { n: 4, m: '24' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertPrismariumPixelFontSafe(resolved, key, TEXT);
    assertPrismariumPixelFontSafe(resolved, key, SMALL);
  }
});
