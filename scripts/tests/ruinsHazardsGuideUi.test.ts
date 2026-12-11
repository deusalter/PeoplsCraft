// Milestone C23 QA Tests:
// 1. biomeRuinsCatalogModel Pure Model & Store Verification (all 4 Biome Ruins:
//    sunstone_aqueduct_arch, glacial_observatory_dome, basalt_forge_monolith, void_spire_obelisk;
//    normalizeBiomeRuinId aliases; starter 1/4 charted in Overworld, midgame 2/4-3/4 via
//    dim:1/dim:2/boss:2/boss:4, endgame 4/4 surveyed via ruin:all, individual ruin:* flags, and
//    surveyedIds overrides; custom onTrackRuin callback & store helpers trackBiomeRuin/
//    getRuinsHazardsState/getRuinsHazardsRev/resetRuinsHazardsState; strict pixel-font safety:
//    ASCII + Ā ā ī ū, zero ś/#/°/…/·/emoji/tofu).
// 2. dungeonTrapsGuideModel Pure Model & Counterplay Verification (all 4 Dungeon Vault Traps:
//    swinging_pendulum_arch, ember_brazier_jet, frost_spike_portcullis, eclipse_prism_turret;
//    normalizeDungeonTrapId aliases; exact danger tiers D2..D5, counter windows 420ms/360ms/300ms/
//    240ms, pinned quick-card header & counterplay summary, unpinned null fallback pinnedCount===0,
//    custom onPinCounter & store-backed pinTrapCounter, strict pixel-font safety).
// 3. Interactive Journal Atlas <-> Expeditions Spread Audit across 320x240, 400x240, 427x240,
//    480x270: SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' with
//    onExpeditionsMode + expeditionsTab (jr.atlas.standing/town/atlas/expeditions) ->
//    standingMode: 'expeditions' (ex.mode.atlas/reliquary/grimoire/expeditions), ex.left.head,
//    ex.right.tally, all 4 ruin cards (ex.ruin.*), all 4 trap cards (ex.trap.*), pinned counter
//    banner (ex.pin.card), clicking every ruin & trap card, keyboard nav (1..4, ArrowLeft/Right,
//    ArrowUp/Down, Enter), round-tripping mode pills, ZERO overlaps, ZERO bounds violations,
//    ZERO pill/chip ellipsis, and ZERO tofu.
// 4. Endgame (4/4 Surveyed Ruins + Eclipse Turret D5 Pinned) & Starter (1/4 Charted + 3 Uncharted +
//    Unpinned Trap Banner) Audit across 320x240, 400x240, 427x240, and 480x270.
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
  BIOME_RUIN_KEYS,
  type BiomeRuinKey,
  DUNGEON_TRAP_KEYS,
  type DungeonTrapKey,
  type ExpeditionsSpreadView,
  type ExpeditionsWords,
  expeditionsPages,
} from '../../src/ui/kit/screens/books/expeditions';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  BIOME_RUIN_IDS,
  type BiomeRuinId,
  type BiomeRuinsCatalogModel,
  DUNGEON_TRAP_IDS,
  type DungeonTrapId,
  type DungeonTrapsGuideModel,
  biomeRuinsCatalogModel,
  dungeonTrapsGuideModel,
  getRuinsHazardsRev,
  getRuinsHazardsState,
  normalizeBiomeRuinId,
  normalizeDungeonTrapId,
  pinTrapCounter,
  resetRuinsHazardsState,
  trackBiomeRuin,
} from '../../src/ui/models/ruinsHazardsGuide';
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
 * Strict pixel-font safety check for Biome Ruins & Vault Traps display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertExpeditionsPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'status',
  'trackedRuinId',
  'pinnedTrapId',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertExpeditionsPixelFontSafe(value, path, TEXT);
      assertExpeditionsPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.expeditions',
  'jr.atlas.g.',
  'ex.mode.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('ex.'))) {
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
// 1. biomeRuinsCatalogModel Pure Model & Store Verification
// ============================================================================

test('biomeRuinsCatalogModel covers all 4 Biome Ruins, alias normalization, starter/midgame/endgame progression, surveyedIds overrides, custom callback/store helpers, and strict pixel-font safety', () => {
  resetRuinsHazardsState();

  assert.deepEqual([...BIOME_RUIN_IDS], [
    'sunstone_aqueduct_arch',
    'glacial_observatory_dome',
    'basalt_forge_monolith',
    'void_spire_obelisk',
  ]);
  assert.deepEqual([...BIOME_RUIN_KEYS], [...BIOME_RUIN_IDS]);

  // 1a. Alias normalization (normalizeBiomeRuinId)
  const ruinAliases: readonly [string | null | undefined, BiomeRuinId | null][] = [
    ['sunstone_aqueduct_arch', 'sunstone_aqueduct_arch'],
    ['sunstone_aqueduct', 'sunstone_aqueduct_arch'],
    ['sunstone', 'sunstone_aqueduct_arch'],
    ['aqueduct', 'sunstone_aqueduct_arch'],
    ['  SUNSTONE  ', 'sunstone_aqueduct_arch'],
    ['glacial_observatory_dome', 'glacial_observatory_dome'],
    ['glacial_observatory', 'glacial_observatory_dome'],
    ['glacial', 'glacial_observatory_dome'],
    ['observatory', 'glacial_observatory_dome'],
    ['dome', 'glacial_observatory_dome'],
    ['basalt_forge_monolith', 'basalt_forge_monolith'],
    ['basalt_forge', 'basalt_forge_monolith'],
    ['basalt', 'basalt_forge_monolith'],
    ['monolith', 'basalt_forge_monolith'],
    ['caldera_monolith', 'basalt_forge_monolith'],
    ['void_spire_obelisk', 'void_spire_obelisk'],
    ['void_spire', 'void_spire_obelisk'],
    ['obelisk', 'void_spire_obelisk'],
    ['spire', 'void_spire_obelisk'],
    ['  VOID_SPIRE  ', 'void_spire_obelisk'],
    ['', null],
    ['   ', null],
    ['unknown_ruin', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of ruinAliases) {
    assert.equal(normalizeBiomeRuinId(raw), expected, `normalizeBiomeRuinId(${JSON.stringify(raw)})`);
  }

  // 1b. Starter (1/4 charted in Overworld, dim = 0, empty flags)
  const starter: BiomeRuinsCatalogModel = biomeRuinsCatalogModel({
    flags: new Set(),
    dim: 0,
  });
  assert.equal(starter.discoveredCount, 1);
  assert.equal(starter.surveyedCount, 0);
  assert.equal(starter.totalCount, 4);
  assert.equal(starter.ruins.length, 4);
  assert.equal(starter.tallyText, tx('ui.books:ex_ruins_tally', { n: 1 }) || '1/4 Found');
  assert.equal(starter.trackedRuinId, 'sunstone_aqueduct_arch');
  assert.deepEqual(
    starter.ruins.map((r) => r.status),
    ['charted', 'uncharted', 'uncharted', 'uncharted'],
    'starter charts only sunstone_aqueduct_arch in Overworld',
  );
  assert.deepEqual(
    starter.ruins.map((r) => r.discovered),
    [true, false, false, false],
  );
  assert.deepEqual(
    starter.ruins.map((r) => r.surveyed),
    [false, false, false, false],
  );
  assert.equal(starter.ruins[0].statusLabel, tx('ui.books:ex_charted') || 'Charted');
  assert.equal(starter.ruins[1].statusLabel, tx('ui.books:ex_unseen') || 'Uncharted');
  assert.equal(starter.ruins[0].tracked, true);
  assert.equal(starter.ruins[0].trackLabel, tx('ui.books:ex_tracked') || 'Tracked');
  assert.equal(starter.ruins[1].trackLabel, tx('ui.books:ex_track') || 'Track');
  assertAllDisplayStringsSafe(starter, 'biomeRuinsCatalogModel(starter)');

  // 1c. Midgame (2/4 and 3/4 via dim:1, dim:2, boss:2, boss:4)
  const mid2of4 = biomeRuinsCatalogModel({
    flags: new Set(['dim:1']),
    dim: 0,
    trackedRuinId: 'basalt_forge_monolith',
  });
  assert.equal(mid2of4.discoveredCount, 2);
  assert.equal(mid2of4.surveyedCount, 0);
  assert.equal(mid2of4.tallyText, tx('ui.books:ex_ruins_tally', { n: 2 }) || '2/4 Found');
  assert.deepEqual(
    mid2of4.ruins.map((r) => r.status),
    ['charted', 'uncharted', 'charted', 'uncharted'],
    'dim:1 charts basalt_forge_monolith alongside sunstone_aqueduct_arch',
  );
  assert.equal(mid2of4.trackedRuinId, 'basalt_forge_monolith');
  assert.equal(mid2of4.ruins[2].tracked, true);
  assertAllDisplayStringsSafe(mid2of4, 'biomeRuinsCatalogModel(mid2of4)');

  const mid3of4Overworld = biomeRuinsCatalogModel({
    flags: new Set(['dim:1', 'dim:2', 'boss:2']),
    dim: 0,
  });
  assert.equal(mid3of4Overworld.discoveredCount, 3);
  assert.equal(mid3of4Overworld.surveyedCount, 1);
  assert.equal(mid3of4Overworld.tallyText, tx('ui.books:ex_ruins_tally', { n: 3 }) || '3/4 Found');
  assert.deepEqual(
    mid3of4Overworld.ruins.map((r) => r.status),
    ['surveyed', 'charted', 'charted', 'uncharted'],
    'boss:2 surveys sunstone, dim:1 & dim:2 chart basalt & glacial (void spire requires dim >= 1)',
  );
  assert.equal(mid3of4Overworld.ruins[0].statusLabel, tx('ui.books:ex_surveyed') || 'Surveyed');
  assertAllDisplayStringsSafe(mid3of4Overworld, 'biomeRuinsCatalogModel(mid3of4Overworld)');

  const mid3of4Hollow = biomeRuinsCatalogModel({
    flags: new Set(['dim:1', 'boss:4']),
    dim: 1,
  });
  assert.equal(mid3of4Hollow.discoveredCount, 3);
  assert.equal(mid3of4Hollow.surveyedCount, 1);
  assert.deepEqual(
    mid3of4Hollow.ruins.map((r) => r.status),
    ['charted', 'uncharted', 'surveyed', 'charted'],
    'dim=1 + boss:4 surveys basalt_forge_monolith and charts void_spire_obelisk',
  );
  assertAllDisplayStringsSafe(mid3of4Hollow, 'biomeRuinsCatalogModel(mid3of4Hollow)');

  // 1d. Endgame (4/4 surveyed via ruin:all, individual ruin:* flags, and surveyedIds overrides)
  const viaRuinAll = biomeRuinsCatalogModel({
    flags: new Set(['ruin:all']),
    dim: 0,
    trackedRuinId: 'void_spire_obelisk',
  });
  assert.equal(viaRuinAll.discoveredCount, 4);
  assert.equal(viaRuinAll.surveyedCount, 4);
  assert.equal(viaRuinAll.tallyText, tx('ui.books:ex_ruins_tally', { n: 4 }) || '4/4 Found');
  assert.ok(viaRuinAll.ruins.every((r) => r.discovered && r.surveyed && r.status === 'surveyed'));
  assert.equal(viaRuinAll.ruins[3].tracked, true);
  assertAllDisplayStringsSafe(viaRuinAll, 'biomeRuinsCatalogModel(viaRuinAll)');

  const viaIndividualRuinFlags = biomeRuinsCatalogModel({
    flags: new Set([
      'ruin:sunstone_aqueduct_arch',
      'ruin:glacial',
      'ruin:basalt_forge',
      'ruin:spire',
    ]),
    dim: 0,
  });
  assert.equal(viaIndividualRuinFlags.discoveredCount, 4);
  assert.equal(viaIndividualRuinFlags.surveyedCount, 4);
  assert.ok(viaIndividualRuinFlags.ruins.every((r) => r.surveyed));

  const viaSurveyedIdsArr = biomeRuinsCatalogModel({
    flags: new Set(),
    dim: 0,
    surveyedIds: ['sunstone', 'dome', 'ruin:basalt_forge', 'site:void_spire'],
  });
  assert.equal(viaSurveyedIdsArr.discoveredCount, 4);
  assert.equal(viaSurveyedIdsArr.surveyedCount, 4);
  assert.ok(viaSurveyedIdsArr.ruins.every((r) => r.surveyed));

  const viaSurveyedIdsAll = biomeRuinsCatalogModel({
    flags: new Set(),
    dim: 0,
    surveyedIds: new Set(['ruin:all']),
  });
  assert.equal(viaSurveyedIdsAll.discoveredCount, 4);
  assert.equal(viaSurveyedIdsAll.surveyedCount, 4);

  const clearedTracking = biomeRuinsCatalogModel({
    flags: new Set(['ruin:all']),
    trackedRuinId: null,
  });
  assert.equal(clearedTracking.trackedRuinId, null);
  assert.ok(clearedTracking.ruins.every((r) => !r.tracked));

  // 1e. Custom onTrackRuin callback does not mutate module store
  const trackLog: BiomeRuinId[] = [];
  const revBeforeCustom = getRuinsHazardsRev();
  const customM = biomeRuinsCatalogModel({
    trackedRuinId: 'glacial_observatory_dome',
    onTrackRuin: (id) => trackLog.push(id),
  });
  customM.onTrackRuin('void_spire_obelisk');
  assert.deepEqual(trackLog, ['void_spire_obelisk']);
  assert.equal(getRuinsHazardsRev(), revBeforeCustom, 'custom onTrackRuin does not mutate store');

  // 1f. Store helpers: trackBiomeRuin, getRuinsHazardsState, getRuinsHazardsRev, resetRuinsHazardsState
  resetRuinsHazardsState();
  let rev = getRuinsHazardsRev();
  assert.deepEqual(getRuinsHazardsState(), {
    trackedRuinId: 'sunstone_aqueduct_arch',
    pinnedTrapId: 'swinging_pendulum_arch',
  });

  trackBiomeRuin('sunstone_aqueduct_arch');
  assert.equal(getRuinsHazardsRev(), rev, 'tracking already-tracked ruin is a no-op');

  trackBiomeRuin('glacial_observatory_dome');
  assert.equal(getRuinsHazardsRev(), ++rev, 'trackBiomeRuin bumps rev');
  assert.equal(getRuinsHazardsState().trackedRuinId, 'glacial_observatory_dome');

  const storeBacked = biomeRuinsCatalogModel();
  assert.equal(storeBacked.trackedRuinId, 'glacial_observatory_dome');
  storeBacked.onTrackRuin('void_spire_obelisk');
  assert.equal(getRuinsHazardsRev(), ++rev, 'default onTrackRuin mutates store');
  assert.equal(getRuinsHazardsState().trackedRuinId, 'void_spire_obelisk');

  trackBiomeRuin(null);
  assert.equal(getRuinsHazardsRev(), ++rev, 'trackBiomeRuin(null) clears tracked ruin and bumps rev');
  assert.equal(getRuinsHazardsState().trackedRuinId, null);
  trackBiomeRuin(null);
  assert.equal(getRuinsHazardsRev(), rev, 'second trackBiomeRuin(null) is idempotent');

  resetRuinsHazardsState();
  assert.equal(getRuinsHazardsRev(), ++rev, 'resetRuinsHazardsState bumps rev when dirty');
  assert.deepEqual(getRuinsHazardsState(), {
    trackedRuinId: 'sunstone_aqueduct_arch',
    pinnedTrapId: 'swinging_pendulum_arch',
  });
  resetRuinsHazardsState();
  assert.equal(getRuinsHazardsRev(), rev, 'second resetRuinsHazardsState is idempotent');

  // 1g. Strict pixel-font safety on all ui.books:ex_* localization tokens (TEXT + SMALL)
  const expeditionTokens = [
    'ui.books:ex_tab',
    'ui.books:ex_left_title',
    'ui.books:ex_right_title',
    'ui.books:ex_surveyed',
    'ui.books:ex_charted',
    'ui.books:ex_unseen',
    'ui.books:ex_track',
    'ui.books:ex_tracked',
    'ui.books:ex_pin',
    'ui.books:ex_pinned',
    'ui.books:ex_pin_none',
    'ui.books:ex_rn_n.sunstone_aqueduct_arch',
    'ui.books:ex_rn_n.glacial_observatory_dome',
    'ui.books:ex_rn_n.basalt_forge_monolith',
    'ui.books:ex_rn_n.void_spire_obelisk',
    'ui.books:ex_rn_b.sunstone_aqueduct_arch',
    'ui.books:ex_rn_b.glacial_observatory_dome',
    'ui.books:ex_rn_b.basalt_forge_monolith',
    'ui.books:ex_rn_b.void_spire_obelisk',
    'ui.books:ex_rn_t.sunstone_aqueduct_arch',
    'ui.books:ex_rn_t.glacial_observatory_dome',
    'ui.books:ex_rn_t.basalt_forge_monolith',
    'ui.books:ex_rn_t.void_spire_obelisk',
    'ui.books:ex_rn_r.sunstone_aqueduct_arch',
    'ui.books:ex_rn_r.glacial_observatory_dome',
    'ui.books:ex_rn_r.basalt_forge_monolith',
    'ui.books:ex_rn_r.void_spire_obelisk',
    'ui.books:ex_tr_n.swinging_pendulum_arch',
    'ui.books:ex_tr_n.ember_brazier_jet',
    'ui.books:ex_tr_n.frost_spike_portcullis',
    'ui.books:ex_tr_n.eclipse_prism_turret',
    'ui.books:ex_tr_c.swinging_pendulum_arch',
    'ui.books:ex_tr_c.ember_brazier_jet',
    'ui.books:ex_tr_c.frost_spike_portcullis',
    'ui.books:ex_tr_c.eclipse_prism_turret',
    'ui.books:ex_tr_w.swinging_pendulum_arch',
    'ui.books:ex_tr_w.ember_brazier_jet',
    'ui.books:ex_tr_w.frost_spike_portcullis',
    'ui.books:ex_tr_w.eclipse_prism_turret',
  ];
  for (const key of expeditionTokens) {
    const val = tx(key);
    assert.ok(val.length > 0, `token ${key} resolves non-empty`);
    assertExpeditionsPixelFontSafe(val, key, TEXT);
    assertExpeditionsPixelFontSafe(val, key, SMALL);
  }
  assertExpeditionsPixelFontSafe(tx('ui.books:ex_ruins_tally', { n: 4 }), 'ex_ruins_tally', SMALL);
  assertExpeditionsPixelFontSafe(tx('ui.books:ex_traps_tally', { n: 1 }), 'ex_traps_tally', SMALL);
  assertExpeditionsPixelFontSafe(tx('ui.books:ex_danger', { n: 5 }), 'ex_danger', SMALL);
  assertExpeditionsPixelFontSafe(tx('ui.books:ex_window', { ms: 240 }), 'ex_window', SMALL);
  assertExpeditionsPixelFontSafe(
    tx('ui.books:ex_pin_head', { name: 'Eclipse Turret', win: '240ms' }),
    'ex_pin_head',
    SMALL,
  );
});

// ============================================================================
// 2. dungeonTrapsGuideModel Pure Model & Counterplay Verification
// ============================================================================

test('dungeonTrapsGuideModel covers all 4 Dungeon Vault Traps, alias normalization, exact D2..D5 danger tiers & 420ms..240ms windows, pinned quick-card & unpinned null fallback, custom/store callbacks, and strict pixel-font safety', () => {
  resetRuinsHazardsState();

  assert.deepEqual([...DUNGEON_TRAP_IDS], [
    'swinging_pendulum_arch',
    'ember_brazier_jet',
    'frost_spike_portcullis',
    'eclipse_prism_turret',
  ]);
  assert.deepEqual([...DUNGEON_TRAP_KEYS], [...DUNGEON_TRAP_IDS]);

  // 2a. Alias normalization (normalizeDungeonTrapId)
  const trapAliases: readonly [string | null | undefined, DungeonTrapId | null][] = [
    ['swinging_pendulum_arch', 'swinging_pendulum_arch'],
    ['pendulum_arch', 'swinging_pendulum_arch'],
    ['pendulum', 'swinging_pendulum_arch'],
    ['guillotine', 'swinging_pendulum_arch'],
    ['  PENDULUM  ', 'swinging_pendulum_arch'],
    ['ember_brazier_jet', 'ember_brazier_jet'],
    ['brazier_jet', 'ember_brazier_jet'],
    ['ember_jet', 'ember_brazier_jet'],
    ['brazier', 'ember_brazier_jet'],
    ['frost_spike_portcullis', 'frost_spike_portcullis'],
    ['spike_portcullis', 'frost_spike_portcullis'],
    ['frost_spike', 'frost_spike_portcullis'],
    ['portcullis', 'frost_spike_portcullis'],
    ['eclipse_prism_turret', 'eclipse_prism_turret'],
    ['prism_turret', 'eclipse_prism_turret'],
    ['eclipse_turret', 'eclipse_prism_turret'],
    ['turret', 'eclipse_prism_turret'],
    ['  TURRET  ', 'eclipse_prism_turret'],
    ['', null],
    ['   ', null],
    ['unknown_trap', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of trapAliases) {
    assert.equal(normalizeDungeonTrapId(raw), expected, `normalizeDungeonTrapId(${JSON.stringify(raw)})`);
  }

  // 2b. Default / pinned Eclipse Turret D5 verification (all 4 traps exact danger tiers & windows)
  const eclipseModel: DungeonTrapsGuideModel = dungeonTrapsGuideModel({
    pinnedTrapId: 'eclipse_prism_turret',
  });
  assert.equal(eclipseModel.totalCount, 4);
  assert.equal(eclipseModel.traps.length, 4);
  assert.equal(eclipseModel.pinnedTrapId, 'eclipse_prism_turret');
  assert.equal(eclipseModel.pinnedCount, 1);
  assert.equal(eclipseModel.tallyText, tx('ui.books:ex_traps_tally', { n: 1 }) || '1/4 Pinned');
  assert.ok(eclipseModel.pinnedTrap, 'pinnedTrap is resolved when pinnedTrapId is set');
  assert.equal(eclipseModel.pinnedTrap!.id, 'eclipse_prism_turret');
  assert.equal(eclipseModel.pinnedTrap!.name, tx('ui.books:ex_tr_n.eclipse_prism_turret') || 'Eclipse Turret');
  assert.equal(eclipseModel.pinnedTrap!.dangerBadge, 'D5');
  assert.equal(eclipseModel.pinnedTrap!.windowText, '240ms');
  assert.equal(
    eclipseModel.pinnedTrap!.counterEdge,
    tx('ui.books:ex_tr_w.eclipse_prism_turret') || 'Perfect Deflect',
  );
  assert.equal(
    eclipseModel.pinnedHeaderText,
    tx('ui.books:ex_pin_head', { name: eclipseModel.pinnedTrap!.name, win: '240ms' }),
  );

  const expectedTraps: readonly [DungeonTrapId, 2 | 3 | 4 | 5, string, number, string][] = [
    ['swinging_pendulum_arch', 2, 'D2', 420, '420ms'],
    ['ember_brazier_jet', 3, 'D3', 360, '360ms'],
    ['frost_spike_portcullis', 4, 'D4', 300, '300ms'],
    ['eclipse_prism_turret', 5, 'D5', 240, '240ms'],
  ];
  for (let i = 0; i < expectedTraps.length; i++) {
    const [id, tier, badge, winMs, winTxt] = expectedTraps[i];
    const entry = eclipseModel.traps[i];
    assert.equal(entry.id, id);
    assert.equal(entry.dangerTier, tier);
    assert.equal(entry.dangerBadge, badge);
    assert.equal(entry.windowMs, winMs);
    assert.equal(entry.windowText, winTxt);
    assert.equal(entry.pinned, id === 'eclipse_prism_turret');
    assert.equal(
      entry.pinLabel,
      entry.pinned ? (tx('ui.books:ex_pinned') || 'Pinned') : (tx('ui.books:ex_pin') || 'Pin'),
    );
    assert.ok(entry.telegraphCue.length > 0, `${id} telegraphCue non-empty`);
    assert.ok(entry.counterEdge.length > 0, `${id} counterEdge non-empty`);
  }
  assertAllDisplayStringsSafe(eclipseModel, 'dungeonTrapsGuideModel(eclipsePinned)');

  // 2c. Unpinned null fallback (pinnedCount === 0, pinnedTrap === null)
  const unpinned: DungeonTrapsGuideModel = dungeonTrapsGuideModel({
    pinnedTrapId: null,
  });
  assert.equal(unpinned.pinnedTrapId, null);
  assert.equal(unpinned.pinnedTrap, null);
  assert.equal(unpinned.pinnedCount, 0);
  assert.equal(unpinned.tallyText, tx('ui.books:ex_traps_tally', { n: 0 }) || '0/4 Pinned');
  assert.equal(
    unpinned.pinnedHeaderText,
    tx('ui.books:ex_pin_none') || 'Pin any vault trap for counterplay',
  );
  assert.ok(unpinned.traps.every((t) => !t.pinned && t.pinLabel === (tx('ui.books:ex_pin') || 'Pin')));
  assertAllDisplayStringsSafe(unpinned, 'dungeonTrapsGuideModel(unpinned)');

  // 2d. Custom onPinCounter callback does not mutate module store
  const pinLog: DungeonTrapId[] = [];
  const revBeforeCustom = getRuinsHazardsRev();
  const customT = dungeonTrapsGuideModel({
    pinnedTrapId: 'ember_brazier_jet',
    onPinCounter: (id) => pinLog.push(id),
  });
  customT.onPinCounter('frost_spike_portcullis');
  assert.deepEqual(pinLog, ['frost_spike_portcullis']);
  assert.equal(getRuinsHazardsRev(), revBeforeCustom, 'custom onPinCounter does not mutate store');

  // 2e. Store-backed pinTrapCounter & reactive state
  resetRuinsHazardsState();
  let rev = getRuinsHazardsRev();

  pinTrapCounter('swinging_pendulum_arch');
  assert.equal(getRuinsHazardsRev(), rev, 'pinning already-pinned trap is a no-op');

  pinTrapCounter('frost_spike_portcullis');
  assert.equal(getRuinsHazardsRev(), ++rev, 'pinTrapCounter bumps rev');
  assert.equal(getRuinsHazardsState().pinnedTrapId, 'frost_spike_portcullis');

  const storeBacked = dungeonTrapsGuideModel();
  assert.equal(storeBacked.pinnedTrapId, 'frost_spike_portcullis');
  assert.equal(storeBacked.pinnedTrap?.dangerBadge, 'D4');
  assert.equal(storeBacked.pinnedTrap?.windowText, '300ms');

  storeBacked.onPinCounter('eclipse_prism_turret');
  assert.equal(getRuinsHazardsRev(), ++rev, 'default onPinCounter updates store');
  assert.equal(getRuinsHazardsState().pinnedTrapId, 'eclipse_prism_turret');

  pinTrapCounter(null);
  assert.equal(getRuinsHazardsRev(), ++rev, 'pinTrapCounter(null) clears pinned trap and bumps rev');
  assert.equal(getRuinsHazardsState().pinnedTrapId, null);
  assert.equal(dungeonTrapsGuideModel().pinnedCount, 0);

  pinTrapCounter(null);
  assert.equal(getRuinsHazardsRev(), rev, 'second pinTrapCounter(null) is idempotent');

  resetRuinsHazardsState();
});

// ============================================================================
// Shared Journal Atlas <-> Expeditions Interactive Harness for Tests 3 & 4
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

const EXPEDITIONS_WORDS: ExpeditionsWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  reliquaryTab: tx('ui.books:mr_tab') || 'Market',
  grimoireTab: tx('ui.books:gr_tab') || 'Echoes',
  expeditionsTab: tx('ui.books:ex_tab') || 'Ruins',
  leftTitle: tx('ui.books:ex_left_title') || 'Biome Ruins',
  rightTitle: tx('ui.books:ex_right_title') || 'Vault Traps',
};

function createInteractiveExpeditionsJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  surveyedIds?: readonly string[];
  trackedRuinId?: BiomeRuinKey | null;
  pinnedTrapId?: DungeonTrapKey | null;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    trackedRuinId:
      opts.trackedRuinId !== undefined
        ? opts.trackedRuinId
        : ('sunstone_aqueduct_arch' as BiomeRuinKey | null),
    pinnedTrapId:
      opts.pinnedTrapId !== undefined
        ? opts.pinnedTrapId
        : ('swinging_pendulum_arch' as DungeonTrapKey | null),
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
      onReliquaryMode: () => {
        state.standingMode = 'reliquary';
      },
      onGrimoireMode: () => {
        state.standingMode = 'grimoire';
      },
      onExpeditionsMode: () => {
        state.standingMode = 'expeditions';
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

    const rm = biomeRuinsCatalogModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      surveyedIds: opts.surveyedIds,
      trackedRuinId: state.trackedRuinId,
      onTrackRuin: (id) => {
        state.trackedRuinId = id;
      },
    });

    const tm = dungeonTrapsGuideModel({
      pinnedTrapId: state.pinnedTrapId,
      onPinCounter: (id) => {
        state.pinnedTrapId = id;
      },
    });

    const pinned = tm.pinnedTrap;
    const expeditions: ExpeditionsSpreadView = {
      ruins: rm.ruins.map((r) => ({
        id: r.id,
        name: r.name,
        bearingTag: r.bearingTag,
        traversalSkill: r.traversalSkill,
        rewardHint: r.rewardHint,
        discovered: r.discovered,
        surveyed: r.surveyed,
        statusLabel: r.statusLabel,
        tracked: r.tracked,
        trackLabel: r.trackLabel,
        accent: r.accent,
      })),
      ruinsTally: rm.tallyText,
      trackedRuinId: rm.trackedRuinId,
      traps: tm.traps.map((t) => ({
        id: t.id,
        name: t.name,
        telegraphCue: t.telegraphCue,
        counterEdge: t.counterEdge,
        dangerBadge: t.dangerBadge,
        windowText: t.windowText,
        pinned: t.pinned,
        pinLabel: t.pinLabel,
        accent: t.accent,
      })),
      trapsTally: tm.tallyText,
      pinnedTrapId: tm.pinnedTrapId,
      pinnedBanner: {
        headerText: tm.pinnedHeaderText,
        counterEdge: pinned ? pinned.counterEdge : '',
        dangerBadge: pinned ? pinned.dangerBadge : '',
        hasPin: pinned !== null,
        accent: pinned ? pinned.accent : 'clay.sh',
      },
      words: EXPEDITIONS_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onReliquaryMode: () => {
        state.standingMode = 'reliquary';
      },
      onGrimoireMode: () => {
        state.standingMode = 'grimoire';
      },
      onTrackRuin: (id) => rm.onTrackRuin(id),
      onPinCounter: (id) => tm.onPinCounter(id),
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
      expeditions,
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
// 3. Interactive Journal Atlas <-> Expeditions Spread Audit (4 Viewports)
// ============================================================================

test('Journal Atlas <-> Expeditions spread switches modes, clicks every ruin & trap card, runs keyboard nav (1..4, Arrows, Enter) & round-trips mode pills with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');
  assert.equal(typeof expeditionsPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveExpeditionsJournal({
      standingMode: 'atlas',
      flags: new Set([
        'dim:1',
        'dim:2',
        'boss:2',
        'boss:4',
        'boss:6',
        'boss:8',
        'domain_boss:domain_frost',
        'domain_boss:domain_void',
      ]),
      dim: 2,
      trackedRuinId: 'sunstone_aqueduct_arch',
      pinnedTrapId: 'swinging_pendulum_arch',
    });

    // 1. Render standingMode: 'atlas' with 4-pill header (STANDING | TOWN | ATLAS | RUINS) & click jr.atlas.expeditions
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-4pill/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.expeditions',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.expeditions')!.node);
    assert.equal(
      harness.state.standingMode,
      'expeditions',
      `${w}x${h}: clicking jr.atlas.expeditions enters expeditions mode`,
    );

    // 2. Render standingMode: 'expeditions' and verify all required node IDs exist
    const exInit = auditBookSpread(harness.buildView(), ui, w, h, `ex-init/${w}x${h}`, violations);
    const requiredIds = [
      'ex.mode.atlas',
      'ex.mode.reliquary',
      'ex.mode.grimoire',
      'ex.mode.expeditions',
      'ex.left.head',
      'ex.right.tally',
      'ex.ruin.sunstone_aqueduct_arch',
      'ex.ruin.glacial_observatory_dome',
      'ex.ruin.basalt_forge_monolith',
      'ex.ruin.void_spire_obelisk',
      'ex.trap.swinging_pendulum_arch',
      'ex.trap.ember_brazier_jet',
      'ex.trap.frost_spike_portcullis',
      'ex.trap.eclipse_prism_turret',
      'ex.pin.card',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        exInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Expeditions spread mounts required node "${reqId}"`,
      );
    }

    // 3. Click every ruin card (ex.ruin.*) and verify trackedRuinId updates
    for (const ruinId of BIOME_RUIN_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `ex-pre-ruin-${ruinId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `ex.ruin.${ruinId}`);
      assert.ok(card, `${w}x${h}: ruin card ex.ruin.${ruinId} present`);
      activateNode(card.node);
      assert.equal(harness.state.trackedRuinId, ruinId, `${w}x${h}: clicking ex.ruin.${ruinId} tracks it`);

      const nextView = harness.buildView();
      assert.equal(nextView.expeditions!.trackedRuinId, ruinId);
      assert.equal(
        nextView.expeditions!.ruins.find((r) => r.id === ruinId)?.tracked,
        true,
        `${w}x${h}: ruin ${ruinId} marked tracked in view`,
      );
      auditBookSpread(nextView, ui, w, h, `ex-ruin-${ruinId}/${w}x${h}`, violations);
    }

    // 4. Click every trap card (ex.trap.*) and verify pinned counter banner updates dynamically
    for (const trapId of DUNGEON_TRAP_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `ex-pre-trap-${trapId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `ex.trap.${trapId}`);
      assert.ok(card, `${w}x${h}: trap card ex.trap.${trapId} present`);
      activateNode(card.node);
      assert.equal(harness.state.pinnedTrapId, trapId, `${w}x${h}: clicking ex.trap.${trapId} pins it`);

      const nextView = harness.buildView();
      const trapView = nextView.expeditions!.traps.find((t) => t.id === trapId)!;
      assert.equal(nextView.expeditions!.pinnedTrapId, trapId);
      assert.equal(nextView.expeditions!.pinnedBanner.hasPin, true);
      assert.equal(nextView.expeditions!.pinnedBanner.dangerBadge, trapView.dangerBadge);
      assert.equal(nextView.expeditions!.pinnedBanner.counterEdge, trapView.counterEdge);

      const post = auditBookSpread(nextView, ui, w, h, `ex-trap-${trapId}/${w}x${h}`, violations);
      const pinNode = post.nodes.find((n) => n.id === 'ex.pin.card');
      assert.ok(pinNode, `${w}x${h}: ex.pin.card mounted after pinning ${trapId}`);
      assert.ok(
        pinNode.node.read?.text?.includes(trapView.counterEdge),
        `${w}x${h}: ex.pin.card read text includes ${trapView.counterEdge}`,
      );
    }

    // 5. Keyboard nav: '1'..'4' track ruins 0..3
    for (let i = 0; i < BIOME_RUIN_KEYS.length; i++) {
      const expectedRuin = BIOME_RUIN_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(
        harness.state.trackedRuinId,
        expectedRuin,
        `${w}x${h}: key "${i + 1}" tracks ${expectedRuin}`,
      );
      assert.equal(ui.focused(), `ex.ruin.${expectedRuin}`, `${w}x${h}: key "${i + 1}" focuses ex.ruin.${expectedRuin}`);
    }

    // ArrowRight / ArrowLeft cycle tracked ruins with wrap-around
    harness.state.trackedRuinId = 'sunstone_aqueduct_arch';
    const kRight1 = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-r1/${w}x${h}`, violations);
    kRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(
      harness.state.trackedRuinId,
      'glacial_observatory_dome',
      `${w}x${h}: ArrowRight moves sunstone_aqueduct_arch -> glacial_observatory_dome`,
    );

    const kRight2 = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-r2/${w}x${h}`, violations);
    kRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(
      harness.state.trackedRuinId,
      'basalt_forge_monolith',
      `${w}x${h}: ArrowRight moves glacial_observatory_dome -> basalt_forge_monolith`,
    );

    const kLeft1 = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-l1/${w}x${h}`, violations);
    kLeft1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(
      harness.state.trackedRuinId,
      'glacial_observatory_dome',
      `${w}x${h}: ArrowLeft moves basalt_forge_monolith -> glacial_observatory_dome`,
    );

    const kLeft2 = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-l2/${w}x${h}`, violations);
    kLeft2.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(
      harness.state.trackedRuinId,
      'sunstone_aqueduct_arch',
      `${w}x${h}: ArrowLeft moves glacial_observatory_dome -> sunstone_aqueduct_arch`,
    );

    const kLeftWrap = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-lwrap/${w}x${h}`, violations);
    kLeftWrap.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(
      harness.state.trackedRuinId,
      'void_spire_obelisk',
      `${w}x${h}: ArrowLeft wraps sunstone_aqueduct_arch -> void_spire_obelisk`,
    );

    // ArrowDown / ArrowUp move pinned Vault Trap
    harness.state.pinnedTrapId = 'swinging_pendulum_arch';
    const kDn1 = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-dn1/${w}x${h}`, violations);
    kDn1.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.pinnedTrapId,
      'ember_brazier_jet',
      `${w}x${h}: ArrowDown moves swinging_pendulum_arch -> ember_brazier_jet`,
    );
    assert.equal(ui.focused(), 'ex.trap.ember_brazier_jet');

    const kDn2 = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-dn2/${w}x${h}`, violations);
    kDn2.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.pinnedTrapId,
      'frost_spike_portcullis',
      `${w}x${h}: ArrowDown moves ember_brazier_jet -> frost_spike_portcullis`,
    );

    const kUp1 = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-up1/${w}x${h}`, violations);
    kUp1.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(
      harness.state.pinnedTrapId,
      'ember_brazier_jet',
      `${w}x${h}: ArrowUp moves frost_spike_portcullis -> ember_brazier_jet`,
    );

    // Enter on focused ruin tracks that ruin; Enter on focused trap pins that trap
    ui.focusOn('ex.ruin.basalt_forge_monolith');
    const kEnterRuin = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-enter-ruin/${w}x${h}`, violations);
    kEnterRuin.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.trackedRuinId,
      'basalt_forge_monolith',
      `${w}x${h}: Enter on focused ex.ruin.basalt_forge_monolith tracks basalt_forge_monolith`,
    );

    ui.focusOn('ex.trap.eclipse_prism_turret');
    const kEnterTrap = auditBookSpread(harness.buildView(), ui, w, h, `ex-k-enter-trap/${w}x${h}`, violations);
    kEnterTrap.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.pinnedTrapId,
      'eclipse_prism_turret',
      `${w}x${h}: Enter on focused ex.trap.eclipse_prism_turret pins eclipse_prism_turret`,
    );
    assert.equal(
      harness.buildView().expeditions!.pinnedBanner.dangerBadge,
      'D5',
      `${w}x${h}: pinning eclipse_prism_turret updates banner to D5`,
    );

    // 6. Round-trip mode pills (ex.mode.reliquary, ex.mode.grimoire, ex.mode.atlas -> jr.atlas.expeditions)
    const exRound = auditBookSpread(harness.buildView(), ui, w, h, `ex-round/${w}x${h}`, violations);
    activateNode(exRound.nodes.find((n) => n.id === 'ex.mode.reliquary')!.node);
    assert.equal(harness.state.standingMode, 'reliquary', `${w}x${h}: ex.mode.reliquary switches to reliquary`);
    activateNode(exRound.nodes.find((n) => n.id === 'ex.mode.grimoire')!.node);
    assert.equal(harness.state.standingMode, 'grimoire', `${w}x${h}: ex.mode.grimoire switches to grimoire`);
    activateNode(exRound.nodes.find((n) => n.id === 'ex.mode.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: ex.mode.atlas switches to atlas`);

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.expeditions')!.node);
    assert.equal(harness.state.standingMode, 'expeditions', `${w}x${h}: jr.atlas.expeditions round-trips back to expeditions`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas <-> Expeditions layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Endgame (4/4 Surveyed Ruins + Eclipse Turret D5 Pinned) &
//    Starter (1/4 Charted + 3 Uncharted + Unpinned Trap Banner) Audit (4 Viewports)
// ============================================================================

test('Endgame (4/4 Surveyed Ruins + Eclipse Turret D5 Pinned) and Starter (1/4 Charted + 3 Uncharted + Unpinned Trap Banner) render with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Endgame — 4/4 Surveyed Ruins, Void Spire Obelisk tracked + Eclipse Turret D5 Pinned
    const endgameHarness = createInteractiveExpeditionsJournal({
      standingMode: 'expeditions',
      flags: new Set(['ruin:all', 'dim:1', 'dim:2', 'boss:4', 'boss:8']),
      dim: 2,
      trackedRuinId: 'void_spire_obelisk',
      pinnedTrapId: 'eclipse_prism_turret',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.expeditions!.ruinsTally, tx('ui.books:ex_ruins_tally', { n: 4 }) || '4/4 Found');
    assert.equal(endgameView.expeditions!.trapsTally, tx('ui.books:ex_traps_tally', { n: 1 }) || '1/4 Pinned');
    assert.equal(endgameView.expeditions!.ruins.filter((r) => r.surveyed).length, 4);
    assert.equal(endgameView.expeditions!.trackedRuinId, 'void_spire_obelisk');
    assert.equal(endgameView.expeditions!.pinnedTrapId, 'eclipse_prism_turret');
    assert.equal(endgameView.expeditions!.pinnedBanner.hasPin, true);
    assert.equal(endgameView.expeditions!.pinnedBanner.dangerBadge, 'D5');
    assert.equal(
      endgameView.expeditions!.pinnedBanner.counterEdge,
      tx('ui.books:ex_tr_w.eclipse_prism_turret') || 'Perfect Deflect',
    );
    auditBookSpread(endgameView, ui, w, h, `endgame-4of4-eclipse/${w}x${h}`, violations);

    // 4b. Starter — 1/4 Charted Sunstone Aqueduct + 3 Uncharted + Unpinned Trap Banner
    const starterHarness = createInteractiveExpeditionsJournal({
      standingMode: 'expeditions',
      flags: new Set(),
      dim: 0,
      trackedRuinId: 'sunstone_aqueduct_arch',
      pinnedTrapId: null,
    });

    const starterView = starterHarness.buildView();
    assert.equal(starterView.expeditions!.ruinsTally, tx('ui.books:ex_ruins_tally', { n: 1 }) || '1/4 Found');
    assert.equal(starterView.expeditions!.trapsTally, tx('ui.books:ex_traps_tally', { n: 0 }) || '0/4 Pinned');
    assert.equal(starterView.expeditions!.ruins.filter((r) => r.discovered).length, 1);
    assert.equal(starterView.expeditions!.ruins.filter((r) => !r.discovered).length, 3);
    assert.equal(starterView.expeditions!.ruins[0].statusLabel, tx('ui.books:ex_charted') || 'Charted');
    assert.ok(
      starterView.expeditions!.ruins
        .slice(1)
        .every((r) => r.statusLabel === (tx('ui.books:ex_unseen') || 'Uncharted')),
    );
    assert.equal(starterView.expeditions!.pinnedTrapId, null);
    assert.equal(starterView.expeditions!.pinnedBanner.hasPin, false);
    assert.equal(
      starterView.expeditions!.pinnedBanner.headerText,
      tx('ui.books:ex_pin_none') || 'Pin any vault trap for counterplay',
    );
    auditBookSpread(starterView, ui, w, h, `starter-1of4-unpinned/${w}x${h}`, violations);
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame & Starter Expeditions layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
