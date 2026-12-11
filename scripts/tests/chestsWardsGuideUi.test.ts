// Milestone C24 QA Tests:
// 1. treasureCachesModel Pure Model & Store Verification (all 4 Treasure Caches:
//    oak_wayfarer_chest, gilt_crucible_coffer, frost_vault_strongbox, nightlord_eclipse_casket;
//    normalizeTreasureCacheId aliases; starter 0/12 open, midgame 5/12 via flags & explicit
//    openedCounts, endgame 12/12 complete via cache:all, individual flags, and explicit counts
//    with exact rarity tiers T1..T4 and remaining counts; custom onTrackCache callback & store
//    helpers trackTreasureCache/getChestsWardsState/getChestsWardsRev/resetChestsWardsState;
//    strict pixel-font safety: ASCII + Ā ā ī ū, zero ś/#/°/…/·/emoji/tofu).
// 2. wardBarriersModel Pure Model & Counter-Shatter Verification (all 4 Active Ward Barriers:
//    solar_aegis_dome, frost_bastion_shell, storm_deflect_lattice, nightlord_eclipse_ward;
//    normalizeWardBarrierId aliases; exact absorption profiles 55% Fire, 60% Ice, 65% Arc,
//    75% All; counter-shatter elements Frost Rime, Ember Edge, Void Eclipse, Solar Flare;
//    parry-ripple timings 380ms, 340ms, 290ms, 240ms; pinned quick-card header & unpinned null
//    fallback pinnedCount===0; custom onPinWard & store-backed pinWardBarrier; strict pixel-font
//    safety).
// 3. Interactive Journal Atlas <-> Vaults Spread Audit across 320x240, 400x240, 427x240, 480x270:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' with onVaultsMode +
//    vaultsTab (jr.atlas.standing/town/atlas/vaults) -> standingMode: 'vaults'
//    (vt.mode.atlas/grimoire/expeditions/vaults), vt.left.head, vt.right.tally, all 4 cache cards
//    (vt.cache.*), all 4 ward cards (vt.ward.*), pinned shatter banner (vt.pin.card), clicking
//    every cache & ward card, keyboard nav (1..4, ArrowLeft/Right, ArrowUp/Down, Enter),
//    round-tripping mode pills, ZERO overlaps, ZERO bounds violations, ZERO pill/chip ellipsis,
//    and ZERO tofu.
// 4. Endgame (12/12 Open Caches + Eclipse Ward 75% All Pinned) & Starter (0/12 Open + Unpinned
//    Ward Banner) Audit across 320x240, 400x240, 427x240, and 480x270.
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
  TREASURE_CACHE_KEYS,
  type TreasureCacheKey,
  type VaultsWardsSpreadView,
  type VaultsWardsWords,
  WARD_BARRIER_KEYS,
  type WardBarrierKey,
  vaultsWardsPages,
} from '../../src/ui/kit/screens/books/vaults';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  TREASURE_CACHE_IDS,
  type TreasureCacheId,
  type TreasureCachesModel,
  WARD_BARRIER_IDS,
  type WardBarrierId,
  type WardBarriersModel,
  getChestsWardsRev,
  getChestsWardsState,
  normalizeTreasureCacheId,
  normalizeWardBarrierId,
  pinWardBarrier,
  resetChestsWardsState,
  trackTreasureCache,
  treasureCachesModel,
  wardBarriersModel,
} from '../../src/ui/models/chestsWardsGuide';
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
 * Strict pixel-font safety check for Treasure Caches & Ward Barriers display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertVaultsPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'trackedCacheId',
  'pinnedWardId',
  'counterElementKey',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertVaultsPixelFontSafe(value, path, TEXT);
      assertVaultsPixelFontSafe(value, path, SMALL);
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
  'jr.atlas.vaults',
  'jr.atlas.g.',
  'vt.mode.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('vt.'))) {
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
// 1. treasureCachesModel Pure Model & Store Verification
// ============================================================================

test('treasureCachesModel covers all 4 Treasure Caches, alias normalization, starter/midgame/endgame progression, T1..T4 tiers & remaining counts, custom callback/store helpers, and strict pixel-font safety', () => {
  resetChestsWardsState();

  assert.deepEqual([...TREASURE_CACHE_IDS], [
    'oak_wayfarer_chest',
    'gilt_crucible_coffer',
    'frost_vault_strongbox',
    'nightlord_eclipse_casket',
  ]);
  assert.deepEqual([...TREASURE_CACHE_KEYS], [...TREASURE_CACHE_IDS]);

  // 1a. Alias normalization (normalizeTreasureCacheId)
  const cacheAliases: readonly [string | null | undefined, TreasureCacheId | null][] = [
    ['oak_wayfarer_chest', 'oak_wayfarer_chest'],
    ['oak_wayfarer', 'oak_wayfarer_chest'],
    ['wayfarer_chest', 'oak_wayfarer_chest'],
    ['oak_chest', 'oak_wayfarer_chest'],
    ['wayfarer', 'oak_wayfarer_chest'],
    ['oak', 'oak_wayfarer_chest'],
    ['  OAK_CHEST  ', 'oak_wayfarer_chest'],
    ['gilt_crucible_coffer', 'gilt_crucible_coffer'],
    ['gilt_coffer', 'gilt_crucible_coffer'],
    ['crucible_coffer', 'gilt_crucible_coffer'],
    ['crucible', 'gilt_crucible_coffer'],
    ['coffer', 'gilt_crucible_coffer'],
    ['gilt', 'gilt_crucible_coffer'],
    ['frost_vault_strongbox', 'frost_vault_strongbox'],
    ['frost_strongbox', 'frost_vault_strongbox'],
    ['vault_strongbox', 'frost_vault_strongbox'],
    ['frost_vault', 'frost_vault_strongbox'],
    ['strongbox', 'frost_vault_strongbox'],
    ['frost', 'frost_vault_strongbox'],
    ['nightlord_eclipse_casket', 'nightlord_eclipse_casket'],
    ['nightlord_casket', 'nightlord_eclipse_casket'],
    ['eclipse_casket', 'nightlord_eclipse_casket'],
    ['nightlord', 'nightlord_eclipse_casket'],
    ['eclipse', 'nightlord_eclipse_casket'],
    ['casket', 'nightlord_eclipse_casket'],
    ['  ECLIPSE_CASKET  ', 'nightlord_eclipse_casket'],
    ['', null],
    ['   ', null],
    ['unknown_cache', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of cacheAliases) {
    assert.equal(normalizeTreasureCacheId(raw), expected, `normalizeTreasureCacheId(${JSON.stringify(raw)})`);
  }

  // 1b. Starter (0/12 open, empty flags)
  const starter: TreasureCachesModel = treasureCachesModel({
    flags: new Set(),
  });
  assert.equal(starter.totalOpened, 0);
  assert.equal(starter.totalCaches, 12);
  assert.equal(starter.caches.length, 4);
  assert.equal(starter.tallyText, tx('ui.books:vt_caches_tally', { open: 0, tot: 12 }) || '0/12 Open');
  assert.equal(starter.trackedCacheId, 'oak_wayfarer_chest');

  const expectedMeta: readonly [TreasureCacheId, 1 | 2 | 3 | 4, string, number][] = [
    ['oak_wayfarer_chest', 1, 'T1', 4],
    ['gilt_crucible_coffer', 2, 'T2', 3],
    ['frost_vault_strongbox', 3, 'T3', 3],
    ['nightlord_eclipse_casket', 4, 'T4', 2],
  ];
  for (let i = 0; i < expectedMeta.length; i++) {
    const [id, tier, tierLabel, totalCount] = expectedMeta[i];
    const c = starter.caches[i];
    assert.equal(c.id, id);
    assert.equal(c.rarityTier, tier);
    assert.equal(c.tierLabel, tierLabel);
    assert.equal(c.openedCount, 0);
    assert.equal(c.totalCount, totalCount);
    assert.equal(c.remainingCount, totalCount);
    assert.equal(c.complete, false);
    assert.equal(c.progressText, `0/${totalCount}`);
    assert.equal(c.tracked, id === 'oak_wayfarer_chest');
    assert.equal(
      c.trackLabel,
      c.tracked ? (tx('ui.books:vt_tracked') || 'Tracked') : (tx('ui.books:vt_track') || 'Track'),
    );
  }
  assertAllDisplayStringsSafe(starter, 'treasureCachesModel(starter)');

  // 1c. Midgame (5/12 via heuristic & cache flags, AND via explicit openedCounts)
  const midFlags = treasureCachesModel({
    flags: new Set(['boss:1', 'boss:2', 'boss:3', 'trial_grade:A', 'dim:2']),
    trackedCacheId: 'gilt_crucible_coffer',
  });
  assert.equal(midFlags.totalOpened, 5);
  assert.equal(midFlags.totalCaches, 12);
  assert.equal(midFlags.tallyText, tx('ui.books:vt_caches_tally', { open: 5, tot: 12 }) || '5/12 Open');
  assert.deepEqual(
    midFlags.caches.map((c) => c.openedCount),
    [2, 2, 1, 0],
    'flags boss:1+boss:2 (oak 2/4), boss:3+trial_grade:A (gilt 2/3), dim:2 (frost 1/3), eclipse 0/2 -> 5/12',
  );
  assert.deepEqual(
    midFlags.caches.map((c) => c.remainingCount),
    [2, 1, 2, 2],
  );
  assert.deepEqual(
    midFlags.caches.map((c) => c.complete),
    [false, false, false, false],
  );
  assert.equal(midFlags.trackedCacheId, 'gilt_crucible_coffer');
  assert.equal(midFlags.caches[1].tracked, true);
  assertAllDisplayStringsSafe(midFlags, 'treasureCachesModel(midFlags)');

  const midCacheFlags = treasureCachesModel({
    flags: new Set(['cache:oak:2', 'cache:gilt:2', 'cache:frost:1']),
  });
  assert.equal(midCacheFlags.totalOpened, 5);
  assert.deepEqual(
    midCacheFlags.caches.map((c) => c.openedCount),
    [2, 2, 1, 0],
  );
  assert.deepEqual(
    midCacheFlags.caches.map((c) => c.remainingCount),
    [2, 1, 2, 2],
  );

  const midExplicit = treasureCachesModel({
    flags: new Set(),
    openedCounts: {
      oak_wayfarer_chest: 3,
      gilt_crucible_coffer: 1,
      frost_vault_strongbox: 1,
      nightlord_eclipse_casket: 0,
    },
    trackedCacheId: 'frost_vault_strongbox',
  });
  assert.equal(midExplicit.totalOpened, 5);
  assert.equal(midExplicit.tallyText, tx('ui.books:vt_caches_tally', { open: 5, tot: 12 }) || '5/12 Open');
  assert.deepEqual(
    midExplicit.caches.map((c) => c.openedCount),
    [3, 1, 1, 0],
  );
  assert.deepEqual(
    midExplicit.caches.map((c) => c.remainingCount),
    [1, 2, 2, 2],
  );
  assert.deepEqual(
    midExplicit.caches.map((c) => c.progressText),
    ['3/4', '1/3', '1/3', '0/2'],
  );
  assertAllDisplayStringsSafe(midExplicit, 'treasureCachesModel(midExplicit)');

  // 1d. Endgame (12/12 complete via cache:all, via full boss/domain flags, and via explicit counts with clamping)
  const viaCacheAll = treasureCachesModel({
    flags: new Set(['cache:all']),
    trackedCacheId: 'nightlord_eclipse_casket',
  });
  assert.equal(viaCacheAll.totalOpened, 12);
  assert.equal(viaCacheAll.totalCaches, 12);
  assert.equal(viaCacheAll.tallyText, tx('ui.books:vt_caches_tally', { open: 12, tot: 12 }) || '12/12 Open');
  assert.ok(viaCacheAll.caches.every((c) => c.complete && c.remainingCount === 0 && c.openedCount === c.totalCount));
  assert.equal(viaCacheAll.caches[3].tracked, true);
  assert.deepEqual(
    viaCacheAll.caches.map((c) => c.tierLabel),
    ['T1', 'T2', 'T3', 'T4'],
  );
  assertAllDisplayStringsSafe(viaCacheAll, 'treasureCachesModel(viaCacheAll)');

  const viaFullBossFlags = treasureCachesModel({
    flags: new Set([
      'boss:1',
      'boss:2',
      'dim:1',
      'boss:3',
      'trial_grade:S',
      'boss:4',
      'dim:2',
      'domain_boss:domain_frost',
      'boss:6',
      'domain_boss:domain_void',
      'boss:8',
    ]),
  });
  assert.equal(viaFullBossFlags.totalOpened, 12);
  assert.ok(viaFullBossFlags.caches.every((c) => c.complete && c.remainingCount === 0));

  const viaExplicitAllClamped = treasureCachesModel({
    flags: new Set(),
    openedCounts: {
      oak_wayfarer_chest: 99,
      gilt_crucible_coffer: 3,
      frost_vault_strongbox: 5,
      nightlord_eclipse_casket: 2,
    },
  });
  assert.equal(viaExplicitAllClamped.totalOpened, 12);
  assert.deepEqual(
    viaExplicitAllClamped.caches.map((c) => c.openedCount),
    [4, 3, 3, 2],
    'explicit openedCounts clamp to each cache class totalCount',
  );
  assert.ok(viaExplicitAllClamped.caches.every((c) => c.complete && c.remainingCount === 0));

  const clampedNegative = treasureCachesModel({
    flags: new Set(['cache:all']),
    openedCounts: {
      oak_wayfarer_chest: -3,
      gilt_crucible_coffer: Number.NaN,
      frost_vault_strongbox: 0,
      nightlord_eclipse_casket: -1,
    },
  });
  assert.equal(clampedNegative.caches[0].openedCount, 0);
  assert.equal(clampedNegative.caches[0].remainingCount, 4);
  assert.equal(clampedNegative.caches[1].openedCount, 3, 'NaN explicit falls back to flags');
  assert.equal(clampedNegative.caches[2].openedCount, 0);
  assert.equal(clampedNegative.caches[3].openedCount, 0);

  const clearedTracking = treasureCachesModel({
    flags: new Set(['cache:all']),
    trackedCacheId: null,
  });
  assert.equal(clearedTracking.trackedCacheId, null);
  assert.ok(clearedTracking.caches.every((c) => !c.tracked));

  // 1e. Custom onTrackCache callback does not mutate module store
  const trackLog: TreasureCacheId[] = [];
  const revBeforeCustom = getChestsWardsRev();
  const customM = treasureCachesModel({
    trackedCacheId: 'frost_vault_strongbox',
    onTrackCache: (id) => trackLog.push(id),
  });
  customM.onTrackCache('nightlord_eclipse_casket');
  assert.deepEqual(trackLog, ['nightlord_eclipse_casket']);
  assert.equal(getChestsWardsRev(), revBeforeCustom, 'custom onTrackCache does not mutate store');

  // 1f. Store helpers: trackTreasureCache, getChestsWardsState, getChestsWardsRev, resetChestsWardsState
  resetChestsWardsState();
  let rev = getChestsWardsRev();
  assert.deepEqual(getChestsWardsState(), {
    trackedCacheId: 'oak_wayfarer_chest',
    pinnedWardId: 'solar_aegis_dome',
  });

  trackTreasureCache('oak_wayfarer_chest');
  assert.equal(getChestsWardsRev(), rev, 'tracking already-tracked cache is a no-op');

  trackTreasureCache('frost_vault_strongbox');
  assert.equal(getChestsWardsRev(), ++rev, 'trackTreasureCache bumps rev');
  assert.equal(getChestsWardsState().trackedCacheId, 'frost_vault_strongbox');

  const storeBacked = treasureCachesModel();
  assert.equal(storeBacked.trackedCacheId, 'frost_vault_strongbox');
  storeBacked.onTrackCache('nightlord_eclipse_casket');
  assert.equal(getChestsWardsRev(), ++rev, 'default onTrackCache mutates store');
  assert.equal(getChestsWardsState().trackedCacheId, 'nightlord_eclipse_casket');

  trackTreasureCache(null);
  assert.equal(getChestsWardsRev(), ++rev, 'trackTreasureCache(null) clears tracked cache and bumps rev');
  assert.equal(getChestsWardsState().trackedCacheId, null);
  trackTreasureCache(null);
  assert.equal(getChestsWardsRev(), rev, 'second trackTreasureCache(null) is idempotent');

  resetChestsWardsState();
  assert.equal(getChestsWardsRev(), ++rev, 'resetChestsWardsState bumps rev when dirty');
  assert.deepEqual(getChestsWardsState(), {
    trackedCacheId: 'oak_wayfarer_chest',
    pinnedWardId: 'solar_aegis_dome',
  });
  resetChestsWardsState();
  assert.equal(getChestsWardsRev(), rev, 'second resetChestsWardsState is idempotent');

  // 1g. Strict pixel-font safety on all ui.books:vt_* localization tokens (TEXT + SMALL)
  const vaultsTokens = [
    'ui.books:vt_tab',
    'ui.books:vt_left_title',
    'ui.books:vt_right_title',
    'ui.books:vt_track',
    'ui.books:vt_tracked',
    'ui.books:vt_pin',
    'ui.books:vt_pinned',
    'ui.books:vt_pin_none',
    'ui.books:vt_ch_n.oak_wayfarer_chest',
    'ui.books:vt_ch_n.gilt_crucible_coffer',
    'ui.books:vt_ch_n.frost_vault_strongbox',
    'ui.books:vt_ch_n.nightlord_eclipse_casket',
    'ui.books:vt_ch_l.oak_wayfarer_chest',
    'ui.books:vt_ch_l.gilt_crucible_coffer',
    'ui.books:vt_ch_l.frost_vault_strongbox',
    'ui.books:vt_ch_l.nightlord_eclipse_casket',
    'ui.books:vt_ch_r.oak_wayfarer_chest',
    'ui.books:vt_ch_r.gilt_crucible_coffer',
    'ui.books:vt_ch_r.frost_vault_strongbox',
    'ui.books:vt_ch_r.nightlord_eclipse_casket',
    'ui.books:vt_wd_n.solar_aegis_dome',
    'ui.books:vt_wd_n.frost_bastion_shell',
    'ui.books:vt_wd_n.storm_deflect_lattice',
    'ui.books:vt_wd_n.nightlord_eclipse_ward',
    'ui.books:vt_wd_a.solar_aegis_dome',
    'ui.books:vt_wd_a.frost_bastion_shell',
    'ui.books:vt_wd_a.storm_deflect_lattice',
    'ui.books:vt_wd_a.nightlord_eclipse_ward',
    'ui.books:vt_wd_e.solar_aegis_dome',
    'ui.books:vt_wd_e.frost_bastion_shell',
    'ui.books:vt_wd_e.storm_deflect_lattice',
    'ui.books:vt_wd_e.nightlord_eclipse_ward',
    'ui.books:vt_wd_t.solar_aegis_dome',
    'ui.books:vt_wd_t.frost_bastion_shell',
    'ui.books:vt_wd_t.storm_deflect_lattice',
    'ui.books:vt_wd_t.nightlord_eclipse_ward',
  ];
  for (const key of vaultsTokens) {
    const val = tx(key);
    assert.ok(val.length > 0, `token ${key} resolves non-empty`);
    assertVaultsPixelFontSafe(val, key, TEXT);
    assertVaultsPixelFontSafe(val, key, SMALL);
  }
  assertVaultsPixelFontSafe(tx('ui.books:vt_tier', { n: 4 }), 'vt_tier', SMALL);
  assertVaultsPixelFontSafe(tx('ui.books:vt_cache_prog', { open: 4, tot: 4 }), 'vt_cache_prog', SMALL);
  assertVaultsPixelFontSafe(tx('ui.books:vt_caches_tally', { open: 12, tot: 12 }), 'vt_caches_tally', SMALL);
  assertVaultsPixelFontSafe(tx('ui.books:vt_wards_tally', { n: 1 }), 'vt_wards_tally', SMALL);
  assertVaultsPixelFontSafe(tx('ui.books:vt_break', { el: 'Solar Flare' }), 'vt_break', SMALL);
  assertVaultsPixelFontSafe(
    tx('ui.books:vt_pin_head', { name: 'Eclipse Ward', el: 'Solar Flare' }),
    'vt_pin_head',
    SMALL,
  );
});

// ============================================================================
// 2. wardBarriersModel Pure Model & Counter-Shatter Verification
// ============================================================================

test('wardBarriersModel covers all 4 Active Ward Barriers, alias normalization, exact absorption profiles (55% Fire..75% All), counter-shatter elements, 380ms..240ms parry-ripple timings, pinned quick-card & unpinned null fallback, custom/store callbacks, and strict pixel-font safety', () => {
  resetChestsWardsState();

  assert.deepEqual([...WARD_BARRIER_IDS], [
    'solar_aegis_dome',
    'frost_bastion_shell',
    'storm_deflect_lattice',
    'nightlord_eclipse_ward',
  ]);
  assert.deepEqual([...WARD_BARRIER_KEYS], [...WARD_BARRIER_IDS]);

  // 2a. Alias normalization (normalizeWardBarrierId)
  const wardAliases: readonly [string | null | undefined, WardBarrierId | null][] = [
    ['solar_aegis_dome', 'solar_aegis_dome'],
    ['solar_aegis', 'solar_aegis_dome'],
    ['aegis_dome', 'solar_aegis_dome'],
    ['solar_dome', 'solar_aegis_dome'],
    ['solar', 'solar_aegis_dome'],
    ['aegis', 'solar_aegis_dome'],
    ['  SOLAR_AEGIS  ', 'solar_aegis_dome'],
    ['frost_bastion_shell', 'frost_bastion_shell'],
    ['frost_bastion', 'frost_bastion_shell'],
    ['bastion_shell', 'frost_bastion_shell'],
    ['frost_shell', 'frost_bastion_shell'],
    ['bastion', 'frost_bastion_shell'],
    ['frost', 'frost_bastion_shell'],
    ['storm_deflect_lattice', 'storm_deflect_lattice'],
    ['storm_deflect', 'storm_deflect_lattice'],
    ['deflect_lattice', 'storm_deflect_lattice'],
    ['storm_lattice', 'storm_deflect_lattice'],
    ['deflect', 'storm_deflect_lattice'],
    ['lattice', 'storm_deflect_lattice'],
    ['storm', 'storm_deflect_lattice'],
    ['nightlord_eclipse_ward', 'nightlord_eclipse_ward'],
    ['nightlord_eclipse', 'nightlord_eclipse_ward'],
    ['nightlord_ward', 'nightlord_eclipse_ward'],
    ['eclipse_ward', 'nightlord_eclipse_ward'],
    ['nightlord', 'nightlord_eclipse_ward'],
    ['eclipse', 'nightlord_eclipse_ward'],
    ['  ECLIPSE_WARD  ', 'nightlord_eclipse_ward'],
    ['', null],
    ['   ', null],
    ['unknown_ward', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of wardAliases) {
    assert.equal(normalizeWardBarrierId(raw), expected, `normalizeWardBarrierId(${JSON.stringify(raw)})`);
  }

  // 2b. Pinned Eclipse Ward (75% All) verification & exact table across all 4 wards
  const eclipseModel: WardBarriersModel = wardBarriersModel({
    pinnedWardId: 'nightlord_eclipse_ward',
  });
  assert.equal(eclipseModel.totalCount, 4);
  assert.equal(eclipseModel.wards.length, 4);
  assert.equal(eclipseModel.pinnedWardId, 'nightlord_eclipse_ward');
  assert.equal(eclipseModel.pinnedCount, 1);
  assert.equal(eclipseModel.tallyText, tx('ui.books:vt_wards_tally', { n: 1 }) || '1/4 Pinned');
  assert.ok(eclipseModel.pinnedWard, 'pinnedWard is resolved when pinnedWardId is set');
  assert.equal(eclipseModel.pinnedWard!.id, 'nightlord_eclipse_ward');
  assert.equal(eclipseModel.pinnedWard!.name, tx('ui.books:vt_wd_n.nightlord_eclipse_ward') || 'Eclipse Ward');
  assert.equal(eclipseModel.pinnedWard!.absorbPct, 75);
  assert.equal(eclipseModel.pinnedWard!.absorbLabel, '75% All');
  assert.equal(eclipseModel.pinnedWard!.counterElement, 'Solar Flare');
  assert.equal(eclipseModel.pinnedWard!.breakLabel, 'Break: Solar Flare');
  assert.equal(eclipseModel.pinnedWard!.rippleWindowMs, 240);
  assert.ok(eclipseModel.pinnedWard!.rippleCue.includes('240ms'));
  assert.equal(
    eclipseModel.pinnedHeaderText,
    tx('ui.books:vt_pin_head', {
      name: eclipseModel.pinnedWard!.name,
      el: eclipseModel.pinnedWard!.counterElement,
    }),
  );

  const expectedWards: readonly [WardBarrierId, number, string, string, number, string][] = [
    ['solar_aegis_dome', 55, '55% Fire', 'Frost Rime', 380, '380ms'],
    ['frost_bastion_shell', 60, '60% Ice', 'Ember Edge', 340, '340ms'],
    ['storm_deflect_lattice', 65, '65% Arc', 'Void Eclipse', 290, '290ms'],
    ['nightlord_eclipse_ward', 75, '75% All', 'Solar Flare', 240, '240ms'],
  ];
  for (let i = 0; i < expectedWards.length; i++) {
    const [id, pct, absorbLabel, counterEl, rippleMs, msToken] = expectedWards[i];
    const entry = eclipseModel.wards[i];
    assert.equal(entry.id, id);
    assert.equal(entry.absorbPct, pct);
    assert.equal(entry.absorbLabel, absorbLabel);
    assert.equal(entry.counterElement, counterEl);
    assert.equal(entry.breakLabel, tx('ui.books:vt_break', { el: counterEl }) || `Break: ${counterEl}`);
    assert.equal(entry.rippleWindowMs, rippleMs);
    assert.ok(
      entry.rippleCue.includes(msToken),
      `${id} rippleCue "${entry.rippleCue}" includes "${msToken}"`,
    );
    assert.equal(entry.pinned, id === 'nightlord_eclipse_ward');
    assert.equal(
      entry.pinLabel,
      entry.pinned ? (tx('ui.books:vt_pinned') || 'Pinned') : (tx('ui.books:vt_pin') || 'Pin'),
    );
  }
  assertAllDisplayStringsSafe(eclipseModel, 'wardBarriersModel(eclipsePinned)');

  // 2c. Unpinned null fallback (pinnedCount === 0, pinnedWard === null)
  const unpinned: WardBarriersModel = wardBarriersModel({
    pinnedWardId: null,
  });
  assert.equal(unpinned.pinnedWardId, null);
  assert.equal(unpinned.pinnedWard, null);
  assert.equal(unpinned.pinnedCount, 0);
  assert.equal(unpinned.tallyText, tx('ui.books:vt_wards_tally', { n: 0 }) || '0/4 Pinned');
  assert.equal(
    unpinned.pinnedHeaderText,
    tx('ui.books:vt_pin_none') || 'Pin a ward for shatter timing',
  );
  assert.ok(unpinned.wards.every((w) => !w.pinned && w.pinLabel === (tx('ui.books:vt_pin') || 'Pin')));
  assertAllDisplayStringsSafe(unpinned, 'wardBarriersModel(unpinned)');

  // 2d. Custom onPinWard callback does not mutate module store
  const pinLog: WardBarrierId[] = [];
  const revBeforeCustom = getChestsWardsRev();
  const customW = wardBarriersModel({
    pinnedWardId: 'frost_bastion_shell',
    onPinWard: (id) => pinLog.push(id),
  });
  customW.onPinWard('storm_deflect_lattice');
  assert.deepEqual(pinLog, ['storm_deflect_lattice']);
  assert.equal(getChestsWardsRev(), revBeforeCustom, 'custom onPinWard does not mutate store');

  // 2e. Store-backed pinWardBarrier & reactive state
  resetChestsWardsState();
  let rev = getChestsWardsRev();

  pinWardBarrier('solar_aegis_dome');
  assert.equal(getChestsWardsRev(), rev, 'pinning already-pinned ward is a no-op');

  pinWardBarrier('storm_deflect_lattice');
  assert.equal(getChestsWardsRev(), ++rev, 'pinWardBarrier bumps rev');
  assert.equal(getChestsWardsState().pinnedWardId, 'storm_deflect_lattice');

  const storeBacked = wardBarriersModel();
  assert.equal(storeBacked.pinnedWardId, 'storm_deflect_lattice');
  assert.equal(storeBacked.pinnedWard?.absorbLabel, '65% Arc');
  assert.equal(storeBacked.pinnedWard?.rippleWindowMs, 290);

  storeBacked.onPinWard('nightlord_eclipse_ward');
  assert.equal(getChestsWardsRev(), ++rev, 'default onPinWard updates store');
  assert.equal(getChestsWardsState().pinnedWardId, 'nightlord_eclipse_ward');

  pinWardBarrier(null);
  assert.equal(getChestsWardsRev(), ++rev, 'pinWardBarrier(null) clears pinned ward and bumps rev');
  assert.equal(getChestsWardsState().pinnedWardId, null);
  assert.equal(wardBarriersModel().pinnedCount, 0);

  pinWardBarrier(null);
  assert.equal(getChestsWardsRev(), rev, 'second pinWardBarrier(null) is idempotent');

  resetChestsWardsState();
});

// ============================================================================
// Shared Journal Atlas <-> Vaults Interactive Harness for Tests 3 & 4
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

const VAULTS_WORDS: VaultsWardsWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  grimoireTab: tx('ui.books:gr_tab') || 'Echoes',
  expeditionsTab: tx('ui.books:ex_tab') || 'Ruins',
  vaultsTab: tx('ui.books:vt_tab') || 'Vaults',
  leftTitle: tx('ui.books:vt_left_title') || 'Vault Caches',
  rightTitle: tx('ui.books:vt_right_title') || 'Ward Barriers',
};

function createInteractiveVaultsJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  openedCounts?: Readonly<Partial<Record<TreasureCacheId, number>>>;
  trackedCacheId?: TreasureCacheKey | null;
  pinnedWardId?: WardBarrierKey | null;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    trackedCacheId:
      opts.trackedCacheId !== undefined
        ? opts.trackedCacheId
        : ('oak_wayfarer_chest' as TreasureCacheKey | null),
    pinnedWardId:
      opts.pinnedWardId !== undefined
        ? opts.pinnedWardId
        : ('solar_aegis_dome' as WardBarrierKey | null),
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
      onGrimoireMode: () => {
        state.standingMode = 'grimoire';
      },
      onExpeditionsMode: () => {
        state.standingMode = 'expeditions';
      },
      onVaultsMode: () => {
        state.standingMode = 'vaults';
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

    const cm = treasureCachesModel({
      flags: opts.flags,
      openedCounts: opts.openedCounts,
      trackedCacheId: state.trackedCacheId,
      onTrackCache: (id) => {
        state.trackedCacheId = id;
      },
    });

    const wm = wardBarriersModel({
      pinnedWardId: state.pinnedWardId,
      onPinWard: (id) => {
        state.pinnedWardId = id;
      },
    });

    const pinned = wm.pinnedWard;
    const vaults: VaultsWardsSpreadView = {
      caches: cm.caches.map((c) => ({
        id: c.id,
        name: c.name,
        realmLocation: c.realmLocation,
        lootSummary: c.lootSummary,
        tierLabel: c.tierLabel,
        progressText: c.progressText,
        complete: c.complete,
        tracked: c.tracked,
        trackLabel: c.trackLabel,
        accent: c.accent,
      })),
      cachesTally: cm.tallyText,
      trackedCacheId: cm.trackedCacheId,
      wards: wm.wards.map((wd) => ({
        id: wd.id,
        name: wd.name,
        absorbLabel: wd.absorbLabel,
        breakLabel: wd.breakLabel,
        rippleCue: wd.rippleCue,
        pinned: wd.pinned,
        pinLabel: wd.pinLabel,
        accent: wd.accent,
      })),
      wardsTally: wm.tallyText,
      pinnedWardId: wm.pinnedWardId,
      pinnedBanner: {
        headerText: wm.pinnedHeaderText,
        rippleCue: pinned ? pinned.rippleCue : '',
        absorbLabel: pinned ? pinned.absorbLabel : '',
        hasPin: pinned !== null,
        accent: pinned ? pinned.accent : 'clay.sh',
      },
      words: VAULTS_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onGrimoireMode: () => {
        state.standingMode = 'grimoire';
      },
      onExpeditionsMode: () => {
        state.standingMode = 'expeditions';
      },
      onTrackCache: (id) => cm.onTrackCache(id),
      onPinWard: (id) => wm.onPinWard(id),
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
      vaults,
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
// 3. Interactive Journal Atlas <-> Vaults Spread Audit (4 Viewports)
// ============================================================================

test('Journal Atlas <-> Vaults spread switches modes, clicks every cache & ward card, runs keyboard nav (1..4, Arrows, Enter) & round-trips mode pills with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');
  assert.equal(typeof vaultsWardsPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveVaultsJournal({
      standingMode: 'atlas',
      flags: new Set([
        'boss:1',
        'boss:2',
        'boss:3',
        'trial_grade:A',
        'dim:1',
        'dim:2',
      ]),
      dim: 2,
      trackedCacheId: 'oak_wayfarer_chest',
      pinnedWardId: 'solar_aegis_dome',
    });

    // 1. Render standingMode: 'atlas' with 4-pill header (STANDING | TOWN | ATLAS | VAULTS) & click jr.atlas.vaults
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-4pill/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.vaults',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.vaults')!.node);
    assert.equal(
      harness.state.standingMode,
      'vaults',
      `${w}x${h}: clicking jr.atlas.vaults enters vaults mode`,
    );

    // 2. Render standingMode: 'vaults' and verify all required node IDs exist
    const vtInit = auditBookSpread(harness.buildView(), ui, w, h, `vt-init/${w}x${h}`, violations);
    const requiredIds = [
      'vt.mode.atlas',
      'vt.mode.grimoire',
      'vt.mode.expeditions',
      'vt.mode.vaults',
      'vt.left.head',
      'vt.right.tally',
      'vt.cache.oak_wayfarer_chest',
      'vt.cache.gilt_crucible_coffer',
      'vt.cache.frost_vault_strongbox',
      'vt.cache.nightlord_eclipse_casket',
      'vt.ward.solar_aegis_dome',
      'vt.ward.frost_bastion_shell',
      'vt.ward.storm_deflect_lattice',
      'vt.ward.nightlord_eclipse_ward',
      'vt.pin.card',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        vtInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Vaults spread mounts required node "${reqId}"`,
      );
    }

    // 3. Click every cache card (vt.cache.*) and verify trackedCacheId updates
    for (const cacheId of TREASURE_CACHE_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `vt-pre-cache-${cacheId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `vt.cache.${cacheId}`);
      assert.ok(card, `${w}x${h}: cache card vt.cache.${cacheId} present`);
      activateNode(card.node);
      assert.equal(harness.state.trackedCacheId, cacheId, `${w}x${h}: clicking vt.cache.${cacheId} tracks it`);

      const nextView = harness.buildView();
      assert.equal(nextView.vaults!.trackedCacheId, cacheId);
      assert.equal(
        nextView.vaults!.caches.find((c) => c.id === cacheId)?.tracked,
        true,
        `${w}x${h}: cache ${cacheId} marked tracked in view`,
      );
      auditBookSpread(nextView, ui, w, h, `vt-cache-${cacheId}/${w}x${h}`, violations);
    }

    // 4. Click every ward card (vt.ward.*) and verify pinned shatter banner updates dynamically
    for (const wardId of WARD_BARRIER_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `vt-pre-ward-${wardId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `vt.ward.${wardId}`);
      assert.ok(card, `${w}x${h}: ward card vt.ward.${wardId} present`);
      activateNode(card.node);
      assert.equal(harness.state.pinnedWardId, wardId, `${w}x${h}: clicking vt.ward.${wardId} pins it`);

      const nextView = harness.buildView();
      const wardView = nextView.vaults!.wards.find((wd) => wd.id === wardId)!;
      assert.equal(nextView.vaults!.pinnedWardId, wardId);
      assert.equal(nextView.vaults!.pinnedBanner.hasPin, true);
      assert.equal(nextView.vaults!.pinnedBanner.absorbLabel, wardView.absorbLabel);
      assert.equal(nextView.vaults!.pinnedBanner.rippleCue, wardView.rippleCue);

      const post = auditBookSpread(nextView, ui, w, h, `vt-ward-${wardId}/${w}x${h}`, violations);
      const pinNode = post.nodes.find((n) => n.id === 'vt.pin.card');
      assert.ok(pinNode, `${w}x${h}: vt.pin.card mounted after pinning ${wardId}`);
      assert.ok(
        pinNode.node.read?.text?.includes(wardView.absorbLabel),
        `${w}x${h}: vt.pin.card read text includes ${wardView.absorbLabel}`,
      );
      assert.ok(
        pinNode.node.read?.text?.includes(wardView.rippleCue),
        `${w}x${h}: vt.pin.card read text includes ${wardView.rippleCue}`,
      );
    }

    // 5. Keyboard nav: '1'..'4' track caches 0..3
    for (let i = 0; i < TREASURE_CACHE_KEYS.length; i++) {
      const expectedCache = TREASURE_CACHE_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(
        harness.state.trackedCacheId,
        expectedCache,
        `${w}x${h}: key "${i + 1}" tracks ${expectedCache}`,
      );
      assert.equal(ui.focused(), `vt.cache.${expectedCache}`, `${w}x${h}: key "${i + 1}" focuses vt.cache.${expectedCache}`);
    }

    // ArrowRight / ArrowLeft cycle tracked caches with wrap-around
    harness.state.trackedCacheId = 'oak_wayfarer_chest';
    const kRight1 = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-r1/${w}x${h}`, violations);
    kRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(
      harness.state.trackedCacheId,
      'gilt_crucible_coffer',
      `${w}x${h}: ArrowRight moves oak_wayfarer_chest -> gilt_crucible_coffer`,
    );

    const kRight2 = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-r2/${w}x${h}`, violations);
    kRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(
      harness.state.trackedCacheId,
      'frost_vault_strongbox',
      `${w}x${h}: ArrowRight moves gilt_crucible_coffer -> frost_vault_strongbox`,
    );

    const kLeft1 = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-l1/${w}x${h}`, violations);
    kLeft1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(
      harness.state.trackedCacheId,
      'gilt_crucible_coffer',
      `${w}x${h}: ArrowLeft moves frost_vault_strongbox -> gilt_crucible_coffer`,
    );

    const kLeft2 = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-l2/${w}x${h}`, violations);
    kLeft2.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(
      harness.state.trackedCacheId,
      'oak_wayfarer_chest',
      `${w}x${h}: ArrowLeft moves gilt_crucible_coffer -> oak_wayfarer_chest`,
    );

    const kLeftWrap = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-lwrap/${w}x${h}`, violations);
    kLeftWrap.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(
      harness.state.trackedCacheId,
      'nightlord_eclipse_casket',
      `${w}x${h}: ArrowLeft wraps oak_wayfarer_chest -> nightlord_eclipse_casket`,
    );

    // ArrowDown / ArrowUp move pinned Ward Barrier
    harness.state.pinnedWardId = 'solar_aegis_dome';
    const kDn1 = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-dn1/${w}x${h}`, violations);
    kDn1.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.pinnedWardId,
      'frost_bastion_shell',
      `${w}x${h}: ArrowDown moves solar_aegis_dome -> frost_bastion_shell`,
    );
    assert.equal(ui.focused(), 'vt.ward.frost_bastion_shell');

    const kDn2 = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-dn2/${w}x${h}`, violations);
    kDn2.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.pinnedWardId,
      'storm_deflect_lattice',
      `${w}x${h}: ArrowDown moves frost_bastion_shell -> storm_deflect_lattice`,
    );

    const kUp1 = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-up1/${w}x${h}`, violations);
    kUp1.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(
      harness.state.pinnedWardId,
      'frost_bastion_shell',
      `${w}x${h}: ArrowUp moves storm_deflect_lattice -> frost_bastion_shell`,
    );

    // Enter on focused cache tracks that cache; Enter on focused ward pins that ward
    ui.focusOn('vt.cache.frost_vault_strongbox');
    const kEnterCache = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-enter-cache/${w}x${h}`, violations);
    kEnterCache.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.trackedCacheId,
      'frost_vault_strongbox',
      `${w}x${h}: Enter on focused vt.cache.frost_vault_strongbox tracks frost_vault_strongbox`,
    );

    ui.focusOn('vt.ward.nightlord_eclipse_ward');
    const kEnterWard = auditBookSpread(harness.buildView(), ui, w, h, `vt-k-enter-ward/${w}x${h}`, violations);
    kEnterWard.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.pinnedWardId,
      'nightlord_eclipse_ward',
      `${w}x${h}: Enter on focused vt.ward.nightlord_eclipse_ward pins nightlord_eclipse_ward`,
    );
    assert.equal(
      harness.buildView().vaults!.pinnedBanner.absorbLabel,
      '75% All',
      `${w}x${h}: pinning nightlord_eclipse_ward updates banner to 75% All`,
    );

    // 6. Round-trip mode pills (vt.mode.grimoire, vt.mode.expeditions, vt.mode.atlas -> jr.atlas.vaults)
    const vtRound = auditBookSpread(harness.buildView(), ui, w, h, `vt-round/${w}x${h}`, violations);
    activateNode(vtRound.nodes.find((n) => n.id === 'vt.mode.grimoire')!.node);
    assert.equal(harness.state.standingMode, 'grimoire', `${w}x${h}: vt.mode.grimoire switches to grimoire`);
    activateNode(vtRound.nodes.find((n) => n.id === 'vt.mode.expeditions')!.node);
    assert.equal(harness.state.standingMode, 'expeditions', `${w}x${h}: vt.mode.expeditions switches to expeditions`);
    activateNode(vtRound.nodes.find((n) => n.id === 'vt.mode.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: vt.mode.atlas switches to atlas`);

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.vaults')!.node);
    assert.equal(harness.state.standingMode, 'vaults', `${w}x${h}: jr.atlas.vaults round-trips back to vaults`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas <-> Vaults layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Endgame (12/12 Open Caches + Eclipse Ward 75% All Pinned) &
//    Starter (0/12 Open + Unpinned Ward Banner) Audit (4 Viewports)
// ============================================================================

test('Endgame (12/12 Open Caches + Eclipse Ward 75% All Pinned) and Starter (0/12 Open + Unpinned Ward Banner) render with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Endgame — 12/12 Open Caches, Eclipse Casket tracked + Eclipse Ward 75% All Pinned
    const endgameHarness = createInteractiveVaultsJournal({
      standingMode: 'vaults',
      flags: new Set([
        'cache:all',
        'dim:1',
        'dim:2',
        'boss:4',
        'boss:6',
        'boss:8',
        'domain_boss:domain_frost',
        'domain_boss:domain_void',
      ]),
      dim: 2,
      trackedCacheId: 'nightlord_eclipse_casket',
      pinnedWardId: 'nightlord_eclipse_ward',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.vaults!.cachesTally, tx('ui.books:vt_caches_tally', { open: 12, tot: 12 }) || '12/12 Open');
    assert.equal(endgameView.vaults!.wardsTally, tx('ui.books:vt_wards_tally', { n: 1 }) || '1/4 Pinned');
    assert.equal(endgameView.vaults!.caches.filter((c) => c.complete).length, 4);
    assert.equal(endgameView.vaults!.trackedCacheId, 'nightlord_eclipse_casket');
    assert.equal(endgameView.vaults!.pinnedWardId, 'nightlord_eclipse_ward');
    assert.equal(endgameView.vaults!.pinnedBanner.hasPin, true);
    assert.equal(endgameView.vaults!.pinnedBanner.absorbLabel, '75% All');
    assert.equal(
      endgameView.vaults!.pinnedBanner.rippleCue,
      tx('ui.books:vt_wd_t.nightlord_eclipse_ward') || 'Ring Collapse 240ms',
    );
    auditBookSpread(endgameView, ui, w, h, `endgame-12of12-eclipse/${w}x${h}`, violations);

    // 4b. Starter — 0/12 Open Caches + Oak Wayfarer tracked + Unpinned Ward Banner
    const starterHarness = createInteractiveVaultsJournal({
      standingMode: 'vaults',
      flags: new Set(),
      dim: 0,
      trackedCacheId: 'oak_wayfarer_chest',
      pinnedWardId: null,
    });

    const starterView = starterHarness.buildView();
    assert.equal(starterView.vaults!.cachesTally, tx('ui.books:vt_caches_tally', { open: 0, tot: 12 }) || '0/12 Open');
    assert.equal(starterView.vaults!.wardsTally, tx('ui.books:vt_wards_tally', { n: 0 }) || '0/4 Pinned');
    assert.equal(starterView.vaults!.caches.filter((c) => c.complete).length, 0);
    assert.ok(starterView.vaults!.caches.every((c) => c.progressText.startsWith('0/')));
    assert.equal(starterView.vaults!.trackedCacheId, 'oak_wayfarer_chest');
    assert.equal(starterView.vaults!.pinnedWardId, null);
    assert.equal(starterView.vaults!.pinnedBanner.hasPin, false);
    assert.equal(
      starterView.vaults!.pinnedBanner.headerText,
      tx('ui.books:vt_pin_none') || 'Pin a ward for shatter timing',
    );
    auditBookSpread(starterView, ui, w, h, `starter-0of12-unpinned/${w}x${h}`, violations);
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame & Starter Vaults layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
