// Milestone C25 QA Tests:
// 1. campShrinesModel Pure Model & Filter/Store Verification (all 4 Rest Camps:
//    hearth_bonfire_shrine, frost_lantern_camp, sky_windchime_perch, eclipse_remembrance_altar;
//    normalizeCampShrineId aliases; starter 0/4 kindled, partial 2/4 via flags & kindledIds,
//    full 4/4 via camp:all; all 3 filters all/kindled/unkindled including empty filtered states;
//    custom onFilter/onTrackCamp callbacks & store helpers setCampFilter/trackCampShrine/
//    getCampArtsState/getCampArtsRev/resetCampArtsState; strict pixel-font safety: ASCII +
//    Ā ā ī ū, zero ś/#/°/…/·/emoji/tofu).
// 2. orbitalArtsModel Pure Model & Elemental Filter Verification (all 4 Orbital Judgment Arts:
//    solar_judgment_pillar, glacial_lance_barrage, tempest_sky_smite, nightlord_eclipse_beam;
//    normalizeOrbitalArtId aliases; anticipation windows 0.9s, 0.8s, 0.7s, 1.1s; source tags
//    Hero Ult vs Boss; all 5 elemental filters all/solar/frost/storm/void; mastery count
//    progression 0/4 -> 2/4 -> 4/4; custom onElementFilter/onSelectArt & store helpers
//    setOrbitalArtFilter/selectOrbitalArt; strict pixel-font safety).
// 3. Interactive Journal Atlas <-> Sanctum Spread Audit across 320x240, 400x240, 427x240, 480x270:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' with onSanctumMode +
//    sanctumTab (jr.atlas.standing/town/atlas/sanctum) -> standingMode: 'sanctum'
//    (sn.mode.atlas/expeditions/vaults/sanctum), all 3 camp filter chips (sn.cf.all/kindled/
//    unkindled), sn.left.tally, sn.right.tally, all 5 art filter chips (sn.af.all/solar/frost/
//    storm/void), all 4 camp cards (sn.camp.*), all 4 art cards (sn.art.*), clicking every camp
//    filter, art filter, camp card & art card, keyboard nav (1..4, ArrowLeft/Right, ArrowUp/Down,
//    Enter), round-tripping mode pills, ZERO overlaps, ZERO bounds violations, ZERO pill/chip
//    ellipsis, and ZERO tofu.
// 4. Active/Endgame (4/4 Kindled + 4/4 Mastered), Empty/Starter (0/4 Kindled + kindled empty
//    filter state), and Filtered (Frost art filter + Cold camp filter) Layout Audit across
//    320x240, 400x240, 427x240, and 480x270.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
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
  CAMP_FILTER_KEYS,
  CAMP_SHRINE_KEYS,
  type CampFilterKey,
  type CampShrineKey,
  ORBITAL_ART_KEYS,
  ORBITAL_FILTER_KEYS,
  type OrbitalArtKey,
  type OrbitalFilterKey,
  type SanctumSpreadView,
  type SanctumWords,
  sanctumPages,
} from '../../src/ui/kit/screens/books/sanctum';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  CAMP_FILTERS,
  CAMP_SHRINE_IDS,
  type CampFilter,
  type CampShrineId,
  type CampShrinesModel,
  ORBITAL_ART_IDS,
  ORBITAL_ELEMENT_FILTERS,
  type OrbitalArtId,
  type OrbitalArtsModel,
  type OrbitalElementFilter,
  campShrinesModel,
  getCampArtsRev,
  getCampArtsState,
  normalizeCampShrineId,
  normalizeOrbitalArtId,
  orbitalArtsModel,
  resetCampArtsState,
  selectOrbitalArt,
  setCampFilter,
  setOrbitalArtFilter,
  trackCampShrine,
} from '../../src/ui/models/campArtsGuide';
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
 * Strict pixel-font safety check for Camp Shrines & Orbital Arts display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertSanctumPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('#'), `${label}: forbidden hash glyph "#" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('°'), `${label}: forbidden degree glyph "°" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in ${JSON.stringify(text)}`);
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
  'trackedCampId',
  'elementFilter',
  'selectedArtId',
  'element',
  'source',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertSanctumPixelFontSafe(value, path, TEXT);
      assertSanctumPixelFontSafe(value, path, SMALL);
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
  setActiveNodeId(id: string): void;
}

const ZERO_ELLIPSIS_NODE_PREFIXES = [
  'jr.atlas.standing',
  'jr.atlas.town',
  'jr.atlas.atlas',
  'jr.atlas.sanctum',
  'jr.atlas.g.',
  'sn.mode.',
  'sn.cf.',
  'sn.af.',
];

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph, forbidden ś/#/°/…/·, or pill/chip ellipsis fails immediately.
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

  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('sn.'))) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden ellipsis glyph "…" rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    if (
      ZERO_ELLIPSIS_NODE_PREFIXES.some((prefix) => activeNodeId.startsWith(prefix)) &&
      (str.includes('...') || str.includes('…'))
    ) {
      violations.push(
        `${tag}/${activeNodeId}: pill/chip label truncated with ellipsis: ${JSON.stringify(str)}`,
      );
    }
    return origText(str, x, y, c, shadow, face);
  };

  return {
    surf,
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
}

// ============================================================================
// 1. campShrinesModel Pure Model & Filter/Store Verification
// ============================================================================

test('campShrinesModel covers all 4 Rest Camps, alias normalization, starter/partial/full progression, all 3 filters including empty states, custom callbacks & store helpers, and strict pixel-font safety', () => {
  resetCampArtsState();

  assert.deepEqual([...CAMP_SHRINE_IDS], [
    'hearth_bonfire_shrine',
    'frost_lantern_camp',
    'sky_windchime_perch',
    'eclipse_remembrance_altar',
  ]);
  assert.deepEqual([...CAMP_SHRINE_KEYS], [...CAMP_SHRINE_IDS]);
  assert.deepEqual([...CAMP_FILTERS], ['all', 'kindled', 'unkindled']);
  assert.deepEqual([...CAMP_FILTER_KEYS], [...CAMP_FILTERS]);

  // 1a. Alias normalization (normalizeCampShrineId)
  const campAliases: readonly [string | null | undefined, CampShrineId | null][] = [
    ['hearth_bonfire_shrine', 'hearth_bonfire_shrine'],
    ['hearth_bonfire', 'hearth_bonfire_shrine'],
    ['hearth_shrine', 'hearth_bonfire_shrine'],
    ['bonfire_shrine', 'hearth_bonfire_shrine'],
    ['hearth', 'hearth_bonfire_shrine'],
    ['bonfire', 'hearth_bonfire_shrine'],
    ['  HEARTH_BONFIRE  ', 'hearth_bonfire_shrine'],
    ['frost_lantern_camp', 'frost_lantern_camp'],
    ['frost_lantern', 'frost_lantern_camp'],
    ['lantern_camp', 'frost_lantern_camp'],
    ['frost_camp', 'frost_lantern_camp'],
    ['frost', 'frost_lantern_camp'],
    ['lantern', 'frost_lantern_camp'],
    ['sky_windchime_perch', 'sky_windchime_perch'],
    ['sky_windchime', 'sky_windchime_perch'],
    ['windchime_perch', 'sky_windchime_perch'],
    ['sky_perch', 'sky_windchime_perch'],
    ['sky', 'sky_windchime_perch'],
    ['windchime', 'sky_windchime_perch'],
    ['perch', 'sky_windchime_perch'],
    ['eclipse_remembrance_altar', 'eclipse_remembrance_altar'],
    ['eclipse_remembrance', 'eclipse_remembrance_altar'],
    ['remembrance_altar', 'eclipse_remembrance_altar'],
    ['eclipse_altar', 'eclipse_remembrance_altar'],
    ['eclipse', 'eclipse_remembrance_altar'],
    ['remembrance', 'eclipse_remembrance_altar'],
    ['altar', 'eclipse_remembrance_altar'],
    ['  ECLIPSE_ALTAR  ', 'eclipse_remembrance_altar'],
    ['', null],
    ['   ', null],
    ['unknown_camp', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of campAliases) {
    assert.equal(normalizeCampShrineId(raw), expected, `normalizeCampShrineId(${JSON.stringify(raw)})`);
  }

  // 1b. Starter (0/4 kindled, empty flags)
  const starter: CampShrinesModel = campShrinesModel({
    flags: new Set(),
    dim: 0,
  });
  assert.equal(starter.filter, 'all');
  assert.equal(starter.all.length, 4);
  assert.equal(starter.entries.length, 4);
  assert.equal(starter.kindledCount, 0);
  assert.equal(starter.totalCount, 4);
  assert.equal(starter.shortTally, '0/4');
  assert.equal(starter.tallyText, tx('ui.books:sn_camp_tally', { n: 0 }) || '0/4 Kindled');
  assert.equal(starter.trackedCampId, 'hearth_bonfire_shrine');
  assert.ok(starter.all.every((c) => !c.kindled && c.statusLabel === (tx('ui.books:sn_cold') || 'Cold')));
  assert.equal(starter.all[0].tracked, true);
  assert.equal(starter.all[0].trackLabel, tx('ui.books:sn_tracked') || 'Tracked');
  assert.ok(starter.all.slice(1).every((c) => !c.tracked && c.trackLabel === (tx('ui.books:sn_track') || 'Track')));
  assertAllDisplayStringsSafe(starter, 'campShrinesModel(starter)');

  // Empty filtered state: filter === 'kindled' when 0/4 kindled
  const starterKindledEmpty = campShrinesModel({
    flags: new Set(),
    dim: 0,
    filter: 'kindled',
  });
  assert.equal(starterKindledEmpty.filter, 'kindled');
  assert.equal(starterKindledEmpty.all.length, 4);
  assert.equal(starterKindledEmpty.entries.length, 0, 'kindled filter returns 0 entries at 0/4');
  assert.equal(starterKindledEmpty.kindledCount, 0);
  assert.equal(starterKindledEmpty.shortTally, '0/4');
  assertAllDisplayStringsSafe(starterKindledEmpty, 'campShrinesModel(starterKindledEmpty)');

  // Unkindled filter at 0/4 returns all 4
  const starterUnkindled = campShrinesModel({
    flags: new Set(),
    dim: 0,
    filter: 'unkindled',
  });
  assert.equal(starterUnkindled.entries.length, 4);

  // 1c. Partial (2/4 via flags AND via kindledIds)
  const partialFlags = campShrinesModel({
    flags: new Set(['spawn_set', 'dim:1']),
    trackedCampId: 'frost_lantern_camp',
  });
  assert.equal(partialFlags.kindledCount, 2);
  assert.equal(partialFlags.shortTally, '2/4');
  assert.equal(partialFlags.tallyText, tx('ui.books:sn_camp_tally', { n: 2 }) || '2/4 Kindled');
  assert.deepEqual(
    partialFlags.all.map((c) => c.kindled),
    [true, true, false, false],
  );
  assert.equal(partialFlags.all[0].statusLabel, tx('ui.books:sn_kindled') || 'Kindled');
  assert.equal(partialFlags.all[1].tracked, true);
  assert.equal(partialFlags.all[2].statusLabel, tx('ui.books:sn_cold') || 'Cold');
  assertAllDisplayStringsSafe(partialFlags, 'campShrinesModel(partialFlags)');

  const partialKindledFilter = campShrinesModel({
    flags: new Set(),
    kindledIds: ['hearth', 'frost_lantern'],
    filter: 'kindled',
  });
  assert.equal(partialKindledFilter.kindledCount, 2);
  assert.deepEqual(
    partialKindledFilter.entries.map((c) => c.id),
    ['hearth_bonfire_shrine', 'frost_lantern_camp'],
  );

  const partialColdFilter = campShrinesModel({
    flags: new Set(['camp:hearth_bonfire_shrine', 'camp:frost']),
    filter: 'unkindled',
  });
  assert.equal(partialColdFilter.kindledCount, 2);
  assert.deepEqual(
    partialColdFilter.entries.map((c) => c.id),
    ['sky_windchime_perch', 'eclipse_remembrance_altar'],
  );

  // 1d. Full (4/4 via camp:all) + empty unkindled filter state
  const fullAll = campShrinesModel({
    flags: new Set(['camp:all']),
    trackedCampId: 'eclipse_remembrance_altar',
  });
  assert.equal(fullAll.kindledCount, 4);
  assert.equal(fullAll.totalCount, 4);
  assert.equal(fullAll.shortTally, '4/4');
  assert.equal(fullAll.tallyText, tx('ui.books:sn_camp_tally', { n: 4 }) || '4/4 Kindled');
  assert.ok(fullAll.all.every((c) => c.kindled && c.statusLabel === (tx('ui.books:sn_kindled') || 'Kindled')));
  assert.equal(fullAll.entries.length, 4);
  assert.equal(fullAll.trackedCampId, 'eclipse_remembrance_altar');
  assert.equal(fullAll.all[3].tracked, true);
  assertAllDisplayStringsSafe(fullAll, 'campShrinesModel(fullAll)');

  const fullUnkindledEmpty = campShrinesModel({
    flags: new Set(['camp:all']),
    filter: 'unkindled',
  });
  assert.equal(fullUnkindledEmpty.filter, 'unkindled');
  assert.equal(fullUnkindledEmpty.all.length, 4);
  assert.equal(fullUnkindledEmpty.entries.length, 0, 'unkindled filter returns 0 entries at 4/4');
  assert.equal(fullUnkindledEmpty.kindledCount, 4);
  assertAllDisplayStringsSafe(fullUnkindledEmpty, 'campShrinesModel(fullUnkindledEmpty)');

  const clearedTracking = campShrinesModel({
    flags: new Set(['camp:all']),
    trackedCampId: null,
  });
  assert.equal(clearedTracking.trackedCampId, null);
  assert.ok(clearedTracking.all.every((c) => !c.tracked));

  // 1e. Custom onFilter / onTrackCamp callbacks do not mutate module store
  const filterLog: CampFilter[] = [];
  const trackLog: CampShrineId[] = [];
  const revBeforeCustom = getCampArtsRev();
  const customM = campShrinesModel({
    filter: 'kindled',
    trackedCampId: 'sky_windchime_perch',
    onFilter: (f) => filterLog.push(f),
    onTrackCamp: (id) => trackLog.push(id),
  });
  customM.onFilter('unkindled');
  customM.onTrackCamp('eclipse_remembrance_altar');
  assert.deepEqual(filterLog, ['unkindled']);
  assert.deepEqual(trackLog, ['eclipse_remembrance_altar']);
  assert.equal(getCampArtsRev(), revBeforeCustom, 'custom camp callbacks do not mutate store');

  // 1f. Store helpers: setCampFilter, trackCampShrine, getCampArtsState, getCampArtsRev, resetCampArtsState
  resetCampArtsState();
  let rev = getCampArtsRev();
  assert.deepEqual(getCampArtsState(), {
    campFilter: 'all',
    trackedCampId: 'hearth_bonfire_shrine',
    artFilter: 'all',
    selectedArtId: 'solar_judgment_pillar',
  });

  setCampFilter('all');
  assert.equal(getCampArtsRev(), rev, 'setting identical campFilter is a no-op');

  setCampFilter('kindled');
  assert.equal(getCampArtsRev(), ++rev, 'setCampFilter bumps rev');
  assert.equal(getCampArtsState().campFilter, 'kindled');

  trackCampShrine('hearth_bonfire_shrine');
  assert.equal(getCampArtsRev(), rev, 'tracking already-tracked camp is a no-op');

  trackCampShrine('sky_windchime_perch');
  assert.equal(getCampArtsRev(), ++rev, 'trackCampShrine bumps rev');
  assert.equal(getCampArtsState().trackedCampId, 'sky_windchime_perch');

  const storeBacked = campShrinesModel();
  assert.equal(storeBacked.filter, 'kindled');
  assert.equal(storeBacked.trackedCampId, 'sky_windchime_perch');
  storeBacked.onFilter('unkindled');
  assert.equal(getCampArtsRev(), ++rev, 'default onFilter mutates store');
  assert.equal(getCampArtsState().campFilter, 'unkindled');
  storeBacked.onTrackCamp('eclipse_remembrance_altar');
  assert.equal(getCampArtsRev(), ++rev, 'default onTrackCamp mutates store');
  assert.equal(getCampArtsState().trackedCampId, 'eclipse_remembrance_altar');

  trackCampShrine(null);
  assert.equal(getCampArtsRev(), ++rev, 'trackCampShrine(null) clears tracked camp and bumps rev');
  assert.equal(getCampArtsState().trackedCampId, null);
  trackCampShrine(null);
  assert.equal(getCampArtsRev(), rev, 'second trackCampShrine(null) is idempotent');

  resetCampArtsState();
  assert.equal(getCampArtsRev(), ++rev, 'resetCampArtsState bumps rev when dirty');
  assert.deepEqual(getCampArtsState(), {
    campFilter: 'all',
    trackedCampId: 'hearth_bonfire_shrine',
    artFilter: 'all',
    selectedArtId: 'solar_judgment_pillar',
  });
  resetCampArtsState();
  assert.equal(getCampArtsRev(), rev, 'second resetCampArtsState is idempotent');

  // 1g. Strict pixel-font safety on all ui.books:sn_* localization tokens (TEXT + SMALL)
  const sanctumTokens = [
    'ui.books:sn_tab',
    'ui.books:sn_left_title',
    'ui.books:sn_right_title',
    'ui.books:sn_cf.all',
    'ui.books:sn_cf.kindled',
    'ui.books:sn_cf.unkindled',
    'ui.books:sn_af.all',
    'ui.books:sn_af.solar',
    'ui.books:sn_af.frost',
    'ui.books:sn_af.storm',
    'ui.books:sn_af.void',
    'ui.books:sn_kindled',
    'ui.books:sn_cold',
    'ui.books:sn_track',
    'ui.books:sn_tracked',
    'ui.books:sn_src_boss',
    'ui.books:sn_src_hero',
    'ui.books:sn_empty_camp',
    'ui.books:sn_empty_art',
    'ui.books:sn_cp_n.hearth_bonfire_shrine',
    'ui.books:sn_cp_n.frost_lantern_camp',
    'ui.books:sn_cp_n.sky_windchime_perch',
    'ui.books:sn_cp_n.eclipse_remembrance_altar',
    'ui.books:sn_cp_z.hearth_bonfire_shrine',
    'ui.books:sn_cp_z.frost_lantern_camp',
    'ui.books:sn_cp_z.sky_windchime_perch',
    'ui.books:sn_cp_z.eclipse_remembrance_altar',
    'ui.books:sn_cp_b.hearth_bonfire_shrine',
    'ui.books:sn_cp_b.frost_lantern_camp',
    'ui.books:sn_cp_b.sky_windchime_perch',
    'ui.books:sn_cp_b.eclipse_remembrance_altar',
    'ui.books:sn_ar_n.solar_judgment_pillar',
    'ui.books:sn_ar_n.glacial_lance_barrage',
    'ui.books:sn_ar_n.tempest_sky_smite',
    'ui.books:sn_ar_n.nightlord_eclipse_beam',
    'ui.books:sn_ar_p.solar_judgment_pillar',
    'ui.books:sn_ar_p.glacial_lance_barrage',
    'ui.books:sn_ar_p.tempest_sky_smite',
    'ui.books:sn_ar_p.nightlord_eclipse_beam',
    'ui.books:sn_ar_c.solar_judgment_pillar',
    'ui.books:sn_ar_c.glacial_lance_barrage',
    'ui.books:sn_ar_c.tempest_sky_smite',
    'ui.books:sn_ar_c.nightlord_eclipse_beam',
  ];
  for (const key of sanctumTokens) {
    const val = tx(key);
    assert.ok(val.length > 0, `token ${key} resolves non-empty`);
    assertSanctumPixelFontSafe(val, key, TEXT);
    assertSanctumPixelFontSafe(val, key, SMALL);
  }
  assertSanctumPixelFontSafe(tx('ui.books:sn_camp_tally', { n: 4 }), 'sn_camp_tally', SMALL);
  assertSanctumPixelFontSafe(tx('ui.books:sn_art_tally', { n: 4 }), 'sn_art_tally', SMALL);
  assertSanctumPixelFontSafe(tx('ui.books:sn_ant', { s: '1.1' }), 'sn_ant', SMALL);
});

// ============================================================================
// 2. orbitalArtsModel Pure Model & Elemental Filter Verification
// ============================================================================

test('orbitalArtsModel covers all 4 Orbital Judgment Arts, alias normalization, exact anticipation windows (0.9s..1.1s), Hero Ult vs Boss tags, all 5 elemental filters, mastery progression 0/4 -> 2/4 -> 4/4, custom/store callbacks, and strict pixel-font safety', () => {
  resetCampArtsState();

  assert.deepEqual([...ORBITAL_ART_IDS], [
    'solar_judgment_pillar',
    'glacial_lance_barrage',
    'tempest_sky_smite',
    'nightlord_eclipse_beam',
  ]);
  assert.deepEqual([...ORBITAL_ART_KEYS], [...ORBITAL_ART_IDS]);
  assert.deepEqual([...ORBITAL_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...ORBITAL_FILTER_KEYS], [...ORBITAL_ELEMENT_FILTERS]);

  // 2a. Alias normalization (normalizeOrbitalArtId)
  const artAliases: readonly [string | null | undefined, OrbitalArtId | null][] = [
    ['solar_judgment_pillar', 'solar_judgment_pillar'],
    ['solar_judgment', 'solar_judgment_pillar'],
    ['solar_pillar', 'solar_judgment_pillar'],
    ['judgment_pillar', 'solar_judgment_pillar'],
    ['solar', 'solar_judgment_pillar'],
    ['pillar', 'solar_judgment_pillar'],
    ['judgment', 'solar_judgment_pillar'],
    ['  SOLAR_PILLAR  ', 'solar_judgment_pillar'],
    ['glacial_lance_barrage', 'glacial_lance_barrage'],
    ['glacial_lance', 'glacial_lance_barrage'],
    ['lance_barrage', 'glacial_lance_barrage'],
    ['glacial_barrage', 'glacial_lance_barrage'],
    ['glacial', 'glacial_lance_barrage'],
    ['barrage', 'glacial_lance_barrage'],
    ['lance', 'glacial_lance_barrage'],
    ['tempest_sky_smite', 'tempest_sky_smite'],
    ['tempest_smite', 'tempest_sky_smite'],
    ['tempest_sky', 'tempest_sky_smite'],
    ['sky_smite', 'tempest_sky_smite'],
    ['tempest', 'tempest_sky_smite'],
    ['smite', 'tempest_sky_smite'],
    ['nightlord_eclipse_beam', 'nightlord_eclipse_beam'],
    ['nightlord_eclipse', 'nightlord_eclipse_beam'],
    ['nightlord_beam', 'nightlord_eclipse_beam'],
    ['eclipse_beam', 'nightlord_eclipse_beam'],
    ['nightlord', 'nightlord_eclipse_beam'],
    ['eclipse', 'nightlord_eclipse_beam'],
    ['beam', 'nightlord_eclipse_beam'],
    ['  ECLIPSE_BEAM  ', 'nightlord_eclipse_beam'],
    ['', null],
    ['   ', null],
    ['unknown_art', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of artAliases) {
    assert.equal(normalizeOrbitalArtId(raw), expected, `normalizeOrbitalArtId(${JSON.stringify(raw)})`);
  }

  // 2b. Starter 0/4 mastered — exact table for anticipation windows & Hero Ult vs Boss tags
  const starter: OrbitalArtsModel = orbitalArtsModel({
    flags: new Set(),
    selectedArtId: 'solar_judgment_pillar',
  });
  assert.equal(starter.elementFilter, 'all');
  assert.equal(starter.all.length, 4);
  assert.equal(starter.entries.length, 4);
  assert.equal(starter.masteredCount, 0);
  assert.equal(starter.totalCount, 4);
  assert.equal(starter.tallyText, tx('ui.books:sn_art_tally', { n: 0 }) || '0/4 Mastered');
  assert.equal(starter.selectedArtId, 'solar_judgment_pillar');

  const heroTag = tx('ui.books:sn_src_hero') || 'Hero Ult';
  const bossTag = tx('ui.books:sn_src_boss') || 'Boss';
  const expectedArts: readonly [OrbitalArtId, 'solar' | 'frost' | 'storm' | 'void', 'hero' | 'boss', string, number, string][] = [
    ['solar_judgment_pillar', 'solar', 'hero', heroTag, 0.9, '0.9s'],
    ['glacial_lance_barrage', 'frost', 'hero', heroTag, 0.8, '0.8s'],
    ['tempest_sky_smite', 'storm', 'boss', bossTag, 0.7, '0.7s'],
    ['nightlord_eclipse_beam', 'void', 'boss', bossTag, 1.1, '1.1s'],
  ];
  for (let i = 0; i < expectedArts.length; i++) {
    const [id, element, source, sourceLabel, sec, secToken] = expectedArts[i];
    const entry = starter.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.source, source);
    assert.equal(entry.sourceLabel, sourceLabel);
    assert.equal(entry.anticipationSec, sec);
    assert.ok(
      entry.anticipationText.includes(secToken),
      `${id} anticipationText "${entry.anticipationText}" includes "${secToken}"`,
    );
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, id === 'solar_judgment_pillar');
  }
  assertAllDisplayStringsSafe(starter, 'orbitalArtsModel(starter)');

  // 2c. All 5 elemental filters (all, solar, frost, storm, void)
  const expectedByFilter: Readonly<Record<OrbitalElementFilter, readonly OrbitalArtId[]>> = {
    all: ORBITAL_ART_IDS,
    solar: ['solar_judgment_pillar'],
    frost: ['glacial_lance_barrage'],
    storm: ['tempest_sky_smite'],
    void: ['nightlord_eclipse_beam'],
  };
  for (const elFilter of ORBITAL_ELEMENT_FILTERS) {
    const fm = orbitalArtsModel({
      flags: new Set(['art:all']),
      elementFilter: elFilter,
    });
    assert.equal(fm.elementFilter, elFilter);
    assert.equal(fm.all.length, 4);
    assert.deepEqual(
      fm.entries.map((e) => e.id),
      [...expectedByFilter[elFilter]],
      `elementFilter="${elFilter}" returns exact matching orbital art(s)`,
    );
    assertAllDisplayStringsSafe(fm, `orbitalArtsModel(filter:${elFilter})`);
  }

  // 2d. Mastery count progression: 0/4 -> 2/4 -> 4/4
  const midFlags = orbitalArtsModel({
    flags: new Set(['boss:3', 'domain_boss:domain_frost']),
    selectedArtId: 'glacial_lance_barrage',
  });
  assert.equal(midFlags.masteredCount, 2);
  assert.equal(midFlags.tallyText, tx('ui.books:sn_art_tally', { n: 2 }) || '2/4 Mastered');
  assert.deepEqual(
    midFlags.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midFlags.all[1].selected, true);
  assertAllDisplayStringsSafe(midFlags, 'orbitalArtsModel(midFlags)');

  const midIds = orbitalArtsModel({
    flags: new Set(),
    masteredIds: ['tempest', 'eclipse_beam'],
  });
  assert.equal(midIds.masteredCount, 2);
  assert.deepEqual(
    midIds.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  const fullAll = orbitalArtsModel({
    flags: new Set(['art:all']),
    selectedArtId: 'nightlord_eclipse_beam',
  });
  assert.equal(fullAll.masteredCount, 4);
  assert.equal(fullAll.tallyText, tx('ui.books:sn_art_tally', { n: 4 }) || '4/4 Mastered');
  assert.ok(fullAll.all.every((e) => e.mastered));
  assert.equal(fullAll.all[3].selected, true);
  assertAllDisplayStringsSafe(fullAll, 'orbitalArtsModel(fullAll)');

  const clearedSelection = orbitalArtsModel({
    flags: new Set(['art:all']),
    selectedArtId: null,
  });
  assert.equal(clearedSelection.selectedArtId, null);
  assert.ok(clearedSelection.all.every((e) => !e.selected));

  // 2e. Custom onElementFilter / onSelectArt callbacks do not mutate module store
  const elLog: OrbitalElementFilter[] = [];
  const artLog: OrbitalArtId[] = [];
  const revBeforeCustom = getCampArtsRev();
  const customA = orbitalArtsModel({
    elementFilter: 'storm',
    selectedArtId: 'tempest_sky_smite',
    onElementFilter: (el) => elLog.push(el),
    onSelectArt: (id) => artLog.push(id),
  });
  customA.onElementFilter('void');
  customA.onSelectArt('nightlord_eclipse_beam');
  assert.deepEqual(elLog, ['void']);
  assert.deepEqual(artLog, ['nightlord_eclipse_beam']);
  assert.equal(getCampArtsRev(), revBeforeCustom, 'custom orbital callbacks do not mutate store');

  // 2f. Store helpers: setOrbitalArtFilter, selectOrbitalArt
  resetCampArtsState();
  let rev = getCampArtsRev();

  setOrbitalArtFilter('all');
  assert.equal(getCampArtsRev(), rev, 'setting identical artFilter is a no-op');

  setOrbitalArtFilter('frost');
  assert.equal(getCampArtsRev(), ++rev, 'setOrbitalArtFilter bumps rev');
  assert.equal(getCampArtsState().artFilter, 'frost');

  selectOrbitalArt('solar_judgment_pillar');
  assert.equal(getCampArtsRev(), rev, 'selecting already-selected art is a no-op');

  selectOrbitalArt('nightlord_eclipse_beam');
  assert.equal(getCampArtsRev(), ++rev, 'selectOrbitalArt bumps rev');
  assert.equal(getCampArtsState().selectedArtId, 'nightlord_eclipse_beam');

  const storeBacked = orbitalArtsModel();
  assert.equal(storeBacked.elementFilter, 'frost');
  assert.equal(storeBacked.selectedArtId, 'nightlord_eclipse_beam');
  storeBacked.onElementFilter('void');
  assert.equal(getCampArtsRev(), ++rev, 'default onElementFilter mutates store');
  assert.equal(getCampArtsState().artFilter, 'void');
  storeBacked.onSelectArt('tempest_sky_smite');
  assert.equal(getCampArtsRev(), ++rev, 'default onSelectArt mutates store');
  assert.equal(getCampArtsState().selectedArtId, 'tempest_sky_smite');

  selectOrbitalArt(null);
  assert.equal(getCampArtsRev(), ++rev, 'selectOrbitalArt(null) clears selection and bumps rev');
  assert.equal(getCampArtsState().selectedArtId, null);
  selectOrbitalArt(null);
  assert.equal(getCampArtsRev(), rev, 'second selectOrbitalArt(null) is idempotent');

  resetCampArtsState();
});

// ============================================================================
// Shared Journal Atlas <-> Sanctum Interactive Harness for Tests 3 & 4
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

const SANCTUM_WORDS: SanctumWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  expeditionsTab: tx('ui.books:ex_tab') || 'Ruins',
  vaultsTab: tx('ui.books:vt_tab') || 'Vaults',
  sanctumTab: tx('ui.books:sn_tab') || 'Hearth',
  leftTitle: tx('ui.books:sn_left_title') || 'Rest Camps',
  rightTitle: tx('ui.books:sn_right_title') || 'Orbital Arts',
  campFilters: {
    all: tx('ui.books:sn_cf.all') || 'All',
    kindled: tx('ui.books:sn_cf.kindled') || 'Kindled',
    unkindled: tx('ui.books:sn_cf.unkindled') || 'Cold',
  },
  artFilters: {
    all: tx('ui.books:sn_af.all') || 'All',
    solar: tx('ui.books:sn_af.solar') || 'Solar',
    frost: tx('ui.books:sn_af.frost') || 'Frost',
    storm: tx('ui.books:sn_af.storm') || 'Storm',
    void: tx('ui.books:sn_af.void') || 'Void',
  },
  emptyCamp: tx('ui.books:sn_empty_camp') || 'No camps match this filter',
  emptyArt: tx('ui.books:sn_empty_art') || 'No arts match this filter',
};

function createInteractiveSanctumJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  kindledIds?: readonly string[];
  masteredIds?: readonly string[];
  campFilter?: CampFilterKey;
  trackedCampId?: CampShrineKey | null;
  artFilter?: OrbitalFilterKey;
  selectedArtId?: OrbitalArtKey | null;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    campFilter: (opts.campFilter ?? 'all') as CampFilterKey,
    trackedCampId:
      opts.trackedCampId !== undefined
        ? opts.trackedCampId
        : ('hearth_bonfire_shrine' as CampShrineKey | null),
    artFilter: (opts.artFilter ?? 'all') as OrbitalFilterKey,
    selectedArtId:
      opts.selectedArtId !== undefined
        ? opts.selectedArtId
        : ('solar_judgment_pillar' as OrbitalArtKey | null),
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
      onExpeditionsMode: () => {
        state.standingMode = 'expeditions';
      },
      onVaultsMode: () => {
        state.standingMode = 'vaults';
      },
      onSanctumMode: () => {
        state.standingMode = 'sanctum';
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

    const cm = campShrinesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      kindledIds: opts.kindledIds,
      filter: state.campFilter,
      trackedCampId: state.trackedCampId,
      onFilter: (f) => {
        state.campFilter = f;
      },
      onTrackCamp: (id) => {
        state.trackedCampId = id;
      },
    });

    const am = orbitalArtsModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.artFilter,
      selectedArtId: state.selectedArtId,
      onElementFilter: (el) => {
        state.artFilter = el;
      },
      onSelectArt: (id) => {
        state.selectedArtId = id;
      },
    });

    const sanctum: SanctumSpreadView = {
      campFilter: cm.filter,
      camps: cm.entries.map((c) => ({
        id: c.id,
        name: c.name,
        biomeZone: c.biomeZone,
        boonSummary: c.boonSummary,
        kindled: c.kindled,
        statusLabel: c.statusLabel,
        tracked: c.tracked,
        trackLabel: c.trackLabel,
        accent: c.accent,
      })),
      campShortTally: cm.shortTally,
      campTally: cm.tallyText,
      trackedCampId: cm.trackedCampId,
      artFilter: am.elementFilter,
      arts: am.entries.map((a) => ({
        id: a.id,
        element: a.element,
        name: a.name,
        patternSummary: a.patternSummary,
        dodgeCue: a.dodgeCue,
        anticipationText: a.anticipationText,
        source: a.source,
        sourceLabel: a.sourceLabel,
        mastered: a.mastered,
        selected: a.selected,
        accent: a.accent,
      })),
      artTally: am.tallyText,
      selectedArtId: am.selectedArtId,
      words: SANCTUM_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onExpeditionsMode: () => {
        state.standingMode = 'expeditions';
      },
      onVaultsMode: () => {
        state.standingMode = 'vaults';
      },
      onCampFilter: (f) => cm.onFilter(f),
      onTrackCamp: (id) => cm.onTrackCamp(id),
      onArtFilter: (el) => am.onElementFilter(el),
      onSelectArt: (id) => am.onSelectArt(id),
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
      sanctum,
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
): { screen: Node; nodes: AbsNode[] } {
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
  return { screen, nodes };
}

// ============================================================================
// 3. Interactive Journal Atlas <-> Sanctum Spread Audit (4 Viewports)
// ============================================================================

test('Journal Atlas <-> Sanctum spread switches modes, clicks every camp filter, art filter, camp card & art card, runs keyboard nav (1..4, Arrows, Enter) & round-trips mode pills with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');
  assert.equal(typeof sanctumPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveSanctumJournal({
      standingMode: 'atlas',
      flags: new Set([
        'spawn_set',
        'dim:1',
        'boss:3',
        'domain_boss:domain_frost',
      ]),
      dim: 1,
      campFilter: 'all',
      trackedCampId: 'hearth_bonfire_shrine',
      artFilter: 'all',
      selectedArtId: 'solar_judgment_pillar',
    });

    // 1. Render standingMode: 'atlas' with 4-pill header (STANDING | TOWN | ATLAS | HEARTH) & click jr.atlas.sanctum
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-4pill/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.sanctum',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.sanctum')!.node);
    assert.equal(
      harness.state.standingMode,
      'sanctum',
      `${w}x${h}: clicking jr.atlas.sanctum enters sanctum mode`,
    );

    // 2. Render standingMode: 'sanctum' and verify all required node IDs exist
    const snInit = auditBookSpread(harness.buildView(), ui, w, h, `sn-init/${w}x${h}`, violations);
    const requiredIds = [
      'sn.mode.atlas',
      'sn.mode.expeditions',
      'sn.mode.vaults',
      'sn.mode.sanctum',
      'sn.cf.all',
      'sn.cf.kindled',
      'sn.cf.unkindled',
      'sn.left.tally',
      'sn.right.tally',
      'sn.af.all',
      'sn.af.solar',
      'sn.af.frost',
      'sn.af.storm',
      'sn.af.void',
      'sn.camp.hearth_bonfire_shrine',
      'sn.camp.frost_lantern_camp',
      'sn.camp.sky_windchime_perch',
      'sn.camp.eclipse_remembrance_altar',
      'sn.art.solar_judgment_pillar',
      'sn.art.glacial_lance_barrage',
      'sn.art.tempest_sky_smite',
      'sn.art.nightlord_eclipse_beam',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        snInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Sanctum spread mounts required node "${reqId}"`,
      );
    }

    // 3. Click every camp filter chip (sn.cf.all / kindled / unkindled) and return to all
    for (const cf of ['kindled', 'unkindled', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `sn-pre-cf-${cf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `sn.cf.${cf}`);
      assert.ok(chip, `${w}x${h}: camp filter chip sn.cf.${cf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.campFilter, cf, `${w}x${h}: clicking sn.cf.${cf} sets campFilter="${cf}"`);
      const nextView = harness.buildView();
      assert.equal(nextView.sanctum!.campFilter, cf);
      if (cf === 'kindled') assert.equal(nextView.sanctum!.camps.length, 2);
      if (cf === 'unkindled') assert.equal(nextView.sanctum!.camps.length, 2);
      if (cf === 'all') assert.equal(nextView.sanctum!.camps.length, 4);
      auditBookSpread(nextView, ui, w, h, `sn-cf-${cf}/${w}x${h}`, violations);
    }

    // 4. Click every elemental art filter chip (sn.af.solar / frost / storm / void / all)
    for (const af of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `sn-pre-af-${af}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `sn.af.${af}`);
      assert.ok(chip, `${w}x${h}: art filter chip sn.af.${af} present`);
      activateNode(chip.node);
      assert.equal(harness.state.artFilter, af, `${w}x${h}: clicking sn.af.${af} sets artFilter="${af}"`);
      const nextView = harness.buildView();
      assert.equal(nextView.sanctum!.artFilter, af);
      assert.equal(nextView.sanctum!.arts.length, af === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `sn-af-${af}/${w}x${h}`, violations);
    }

    // 5. Click every camp card (sn.camp.*) and verify trackedCampId updates
    for (const campId of CAMP_SHRINE_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `sn-pre-camp-${campId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `sn.camp.${campId}`);
      assert.ok(card, `${w}x${h}: camp card sn.camp.${campId} present`);
      activateNode(card.node);
      assert.equal(harness.state.trackedCampId, campId, `${w}x${h}: clicking sn.camp.${campId} tracks it`);
      const nextView = harness.buildView();
      assert.equal(nextView.sanctum!.trackedCampId, campId);
      assert.equal(nextView.sanctum!.camps.find((c) => c.id === campId)?.tracked, true);
      auditBookSpread(nextView, ui, w, h, `sn-camp-${campId}/${w}x${h}`, violations);
    }

    // 6. Click every orbital art card (sn.art.*) and verify selectedArtId updates
    for (const artId of ORBITAL_ART_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `sn-pre-art-${artId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `sn.art.${artId}`);
      assert.ok(card, `${w}x${h}: art card sn.art.${artId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedArtId, artId, `${w}x${h}: clicking sn.art.${artId} selects it`);
      const nextView = harness.buildView();
      assert.equal(nextView.sanctum!.selectedArtId, artId);
      assert.equal(nextView.sanctum!.arts.find((a) => a.id === artId)?.selected, true);
      auditBookSpread(nextView, ui, w, h, `sn-art-${artId}/${w}x${h}`, violations);
    }

    // 7. Keyboard nav: '1'..'4' track visible camps 0..3
    for (let i = 0; i < CAMP_SHRINE_KEYS.length; i++) {
      const expectedCamp = CAMP_SHRINE_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(
        harness.state.trackedCampId,
        expectedCamp,
        `${w}x${h}: key "${i + 1}" tracks ${expectedCamp}`,
      );
      assert.equal(ui.focused(), `sn.camp.${expectedCamp}`, `${w}x${h}: key "${i + 1}" focuses sn.camp.${expectedCamp}`);
    }

    // ArrowRight / ArrowLeft cycle orbital art element filter (all -> solar -> frost -> ... & wrap)
    harness.state.artFilter = 'all';
    const kRight1 = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-r1/${w}x${h}`, violations);
    kRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.artFilter, 'solar', `${w}x${h}: ArrowRight moves all -> solar`);
    assert.equal(ui.focused(), 'sn.af.solar');

    const kRight2 = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-r2/${w}x${h}`, violations);
    kRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.artFilter, 'frost', `${w}x${h}: ArrowRight moves solar -> frost`);
    assert.equal(ui.focused(), 'sn.af.frost');

    const kLeft1 = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-l1/${w}x${h}`, violations);
    kLeft1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.artFilter, 'solar', `${w}x${h}: ArrowLeft moves frost -> solar`);

    const kLeft2 = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-l2/${w}x${h}`, violations);
    kLeft2.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.artFilter, 'all', `${w}x${h}: ArrowLeft moves solar -> all`);

    const kLeftWrap = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-lwrap/${w}x${h}`, violations);
    kLeftWrap.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.artFilter, 'void', `${w}x${h}: ArrowLeft wraps all -> void`);

    // Restore artFilter to 'all' for ArrowDown / ArrowUp across all 4 arts
    harness.state.artFilter = 'all';
    harness.state.selectedArtId = 'solar_judgment_pillar';
    const kDn1 = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-dn1/${w}x${h}`, violations);
    kDn1.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.selectedArtId,
      'glacial_lance_barrage',
      `${w}x${h}: ArrowDown moves solar_judgment_pillar -> glacial_lance_barrage`,
    );
    assert.equal(ui.focused(), 'sn.art.glacial_lance_barrage');

    const kDn2 = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-dn2/${w}x${h}`, violations);
    kDn2.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.selectedArtId,
      'tempest_sky_smite',
      `${w}x${h}: ArrowDown moves glacial_lance_barrage -> tempest_sky_smite`,
    );

    const kUp1 = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-up1/${w}x${h}`, violations);
    kUp1.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(
      harness.state.selectedArtId,
      'glacial_lance_barrage',
      `${w}x${h}: ArrowUp moves tempest_sky_smite -> glacial_lance_barrage`,
    );

    // Enter on focused camp tracks that camp; Enter on focused art selects that art
    ui.focusOn('sn.camp.sky_windchime_perch');
    const kEnterCamp = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-enter-camp/${w}x${h}`, violations);
    kEnterCamp.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.trackedCampId,
      'sky_windchime_perch',
      `${w}x${h}: Enter on focused sn.camp.sky_windchime_perch tracks sky_windchime_perch`,
    );

    ui.focusOn('sn.art.nightlord_eclipse_beam');
    const kEnterArt = auditBookSpread(harness.buildView(), ui, w, h, `sn-k-enter-art/${w}x${h}`, violations);
    kEnterArt.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.selectedArtId,
      'nightlord_eclipse_beam',
      `${w}x${h}: Enter on focused sn.art.nightlord_eclipse_beam selects nightlord_eclipse_beam`,
    );

    // 8. Round-trip mode pills (sn.mode.expeditions, sn.mode.vaults, sn.mode.atlas -> jr.atlas.sanctum)
    const snRound = auditBookSpread(harness.buildView(), ui, w, h, `sn-round/${w}x${h}`, violations);
    activateNode(snRound.nodes.find((n) => n.id === 'sn.mode.expeditions')!.node);
    assert.equal(harness.state.standingMode, 'expeditions', `${w}x${h}: sn.mode.expeditions switches to expeditions`);
    activateNode(snRound.nodes.find((n) => n.id === 'sn.mode.vaults')!.node);
    assert.equal(harness.state.standingMode, 'vaults', `${w}x${h}: sn.mode.vaults switches to vaults`);
    activateNode(snRound.nodes.find((n) => n.id === 'sn.mode.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: sn.mode.atlas switches to atlas`);

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.sanctum')!.node);
    assert.equal(harness.state.standingMode, 'sanctum', `${w}x${h}: jr.atlas.sanctum round-trips back to sanctum`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas <-> Sanctum layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Active/Endgame (4/4 Kindled + 4/4 Mastered), Empty/Starter (0/4 Kindled
//    + kindled empty filter state), and Filtered (Frost + Cold) Audit
// ============================================================================

test('Active/Endgame (4/4 Kindled + 4/4 Mastered), Empty/Starter (0/4 Kindled + kindled empty filter state), and Filtered (Frost art filter + Cold camp filter) render with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Active / Endgame: 4/4 Kindled Camps (Eclipse Dais tracked) + 4/4 Mastered Orbital Arts (Eclipse Beam selected)
    const endgameHarness = createInteractiveSanctumJournal({
      standingMode: 'sanctum',
      flags: new Set([
        'camp:all',
        'art:all',
        'dim:1',
        'dim:2',
        'boss:3',
        'boss:5',
        'boss:6',
        'boss:8',
        'domain_boss:domain_frost',
        'domain_boss:domain_tempest',
        'domain_boss:domain_solar',
        'domain_boss:domain_void',
      ]),
      dim: 2,
      campFilter: 'all',
      trackedCampId: 'eclipse_remembrance_altar',
      artFilter: 'all',
      selectedArtId: 'nightlord_eclipse_beam',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.sanctum!.campShortTally, '4/4');
    assert.equal(endgameView.sanctum!.campTally, tx('ui.books:sn_camp_tally', { n: 4 }) || '4/4 Kindled');
    assert.equal(endgameView.sanctum!.artTally, tx('ui.books:sn_art_tally', { n: 4 }) || '4/4 Mastered');
    assert.equal(endgameView.sanctum!.camps.filter((c) => c.kindled).length, 4);
    assert.equal(endgameView.sanctum!.arts.filter((a) => a.mastered).length, 4);
    assert.equal(endgameView.sanctum!.trackedCampId, 'eclipse_remembrance_altar');
    assert.equal(endgameView.sanctum!.selectedArtId, 'nightlord_eclipse_beam');
    auditBookSpread(endgameView, ui, w, h, `endgame-4of4-sanctum/${w}x${h}`, violations);

    // 4b. Empty / Starter: 0/4 Kindled with 'kindled' filter -> clean empty camp card + 0/4 Mastered arts
    const emptyStarterHarness = createInteractiveSanctumJournal({
      standingMode: 'sanctum',
      flags: new Set(),
      dim: 0,
      campFilter: 'kindled',
      trackedCampId: 'hearth_bonfire_shrine',
      artFilter: 'all',
      selectedArtId: 'solar_judgment_pillar',
    });

    const emptyStarterView = emptyStarterHarness.buildView();
    assert.equal(emptyStarterView.sanctum!.campShortTally, '0/4');
    assert.equal(emptyStarterView.sanctum!.camps.length, 0);
    assert.equal(emptyStarterView.sanctum!.artTally, tx('ui.books:sn_art_tally', { n: 0 }) || '0/4 Mastered');
    const emptyAudit = auditBookSpread(
      emptyStarterView,
      ui,
      w,
      h,
      `starter-0of4-kindled-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      emptyAudit.nodes.some((n) => n.id === 'sn.camp.empty'),
      `${w}x${h}: empty camp filter mounts sn.camp.empty`,
    );

    // 4c. Filtered: Cold ('unkindled') camp filter (2 cold camps) + Frost art filter (Glacial Barrage)
    const filteredHarness = createInteractiveSanctumJournal({
      standingMode: 'sanctum',
      flags: new Set(['spawn_set', 'dim:1', 'domain_boss:domain_frost']),
      dim: 1,
      campFilter: 'unkindled',
      trackedCampId: 'sky_windchime_perch',
      artFilter: 'frost',
      selectedArtId: 'glacial_lance_barrage',
    });

    const filteredView = filteredHarness.buildView();
    assert.equal(filteredView.sanctum!.campShortTally, '2/4');
    assert.deepEqual(
      filteredView.sanctum!.camps.map((c) => c.id),
      ['sky_windchime_perch', 'eclipse_remembrance_altar'],
    );
    assert.deepEqual(
      filteredView.sanctum!.arts.map((a) => a.id),
      ['glacial_lance_barrage'],
    );
    const filteredAudit = auditBookSpread(
      filteredView,
      ui,
      w,
      h,
      `filtered-cold-frost/${w}x${h}`,
      violations,
    );
    assert.ok(
      filteredAudit.nodes.some((n) => n.id === 'sn.camp.sky_windchime_perch'),
      `${w}x${h}: Cold filter mounts sn.camp.sky_windchime_perch`,
    );
    assert.ok(
      filteredAudit.nodes.some((n) => n.id === 'sn.camp.eclipse_remembrance_altar'),
      `${w}x${h}: Cold filter mounts sn.camp.eclipse_remembrance_altar`,
    );
    assert.ok(
      filteredAudit.nodes.some((n) => n.id === 'sn.art.glacial_lance_barrage'),
      `${w}x${h}: Frost filter mounts sn.art.glacial_lance_barrage`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame, Empty/Starter & Filtered Sanctum layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
