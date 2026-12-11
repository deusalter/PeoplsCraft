// Milestone C21 QA Tests:
// 1. townMarketModel Pure Model & Store Verification (all 4 Sanctuary market stalls:
//    blacksmith_stall, apothecary_cart, cartographer_kiosk, relic_curio_stand; alias
//    normalization; starter 1/4 open 0 Lees, midgame 3/4 open 80 Lees with affordability toggle,
//    endgame 4/4 open 250 Lees with T1..T3 scaling; custom onSelectStall/onTrackStall & store
//    helpers selectMarketStall/trackMarketStall/getMarketReliquaryState/getMarketReliquaryRev/
//    resetMarketReliquaryState; strict pixel-font safety: ASCII + Ā ā ī ū, zero ś/#/°/…/·/emoji/tofu).
// 2. reliquaryGalleryModel Pure Model & Aura Synergy Verification (all 12 Reliquary entries:
//    4 Boss Trophies + 4 Awakening Orbs + 4 Guardian Statues; normalizeReliquaryItemId; category
//    filtering all/trophies/orbs/statues; starter 0/12 with zero aura, partial 6/12, full endgame
//    12/12 via flags, inventory counts & unlockedIds overrides with deterministic passive aura
//    totals; custom & store-backed onCategory/onSelectItem/onPinPedestal; strict pixel-font safety).
// 3. Interactive Journal Atlas <-> Market/Reliquary Spread Audit across 320x240, 400x240, 427x240,
//    480x270: SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' 4-pill header
//    (jr.atlas.standing/town/atlas/reliquary) -> standingMode: 'reliquary' (mr.mode.*), header/tally
//    nodes (mr.left.head, mr.right.tally), all 4 stall cards (mr.stall.*), all 4 category chips
//    (mr.cat.*), visible rows (mr.row.0..3), scroll arrows (mr.down/mr.up), inspector (mr.inspect),
//    pin button (mr.btn.pin), aura footer (mr.aura.foot), keyboard nav (1..4, ArrowLeft/ArrowRight,
//    ArrowUp/ArrowDown, Enter), round-trip pills, ZERO overlaps, ZERO bounds violations, ZERO
//    pill/chip ellipsis, and ZERO tofu.
// 4. Endgame (4/4 Open Stalls + 12/12 Placed Reliquary + Active Aura Summary) & Starter (1/4 Open
//    Stall + 0/12 Empty Reliquary) Audit across 320x240, 400x240, 427x240, and 480x270.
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
  MARKET_STALL_KEYS,
  type MarketReliquarySpreadView,
  type MarketReliquaryWords,
  type MarketStallKey,
  RELIQUARY_CATEGORY_KEYS,
  RELIQUARY_LIST_VISIBLE,
  type ReliquaryCategoryKey,
  marketReliquaryPages,
} from '../../src/ui/kit/screens/books/reliquary';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  MARKET_STALL_IDS,
  type MarketStallId,
  RELIQUARY_CATEGORIES,
  RELIQUARY_ITEM_IDS,
  type ReliquaryCategory,
  type ReliquaryGalleryModel,
  type ReliquaryItemId,
  type TownMarketModel,
  getMarketReliquaryRev,
  getMarketReliquaryState,
  normalizeMarketStallId,
  normalizeReliquaryItemId,
  pinReliquaryPedestal,
  reliquaryGalleryModel,
  resetMarketReliquaryState,
  selectMarketStall,
  selectReliquaryItem,
  setReliquaryCategory,
  townMarketModel,
  trackMarketStall,
} from '../../src/ui/models/marketReliquary';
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
 * Strict pixel-font safety check for Sanctuary Market & Reliquary display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertMarketPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedStallId',
  'trackedStallId',
  'category',
  'group',
  'pinnedItemId',
  'selectedItemId',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertMarketPixelFontSafe(value, path, TEXT);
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
  'jr.atlas.reliquary',
  'jr.atlas.g.',
  'mr.mode.',
  'mr.cat.',
  'mr.btn.pin',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('mr.'))) {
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
// 1. townMarketModel Pure Model & Store Verification
// ============================================================================

test('townMarketModel covers all 4 stalls, alias normalization, starter/midgame/endgame affordability & tier scaling, custom callbacks/store helpers, and strict pixel-font safety', () => {
  resetMarketReliquaryState();

  assert.deepEqual([...MARKET_STALL_IDS], [
    'blacksmith_stall',
    'apothecary_cart',
    'cartographer_kiosk',
    'relic_curio_stand',
  ]);
  assert.deepEqual([...MARKET_STALL_KEYS], [...MARKET_STALL_IDS]);

  // 1a. Alias normalization (normalizeMarketStallId)
  const stallAliases: readonly [string | null | undefined, MarketStallId | null][] = [
    ['blacksmith_stall', 'blacksmith_stall'],
    ['blacksmith', 'blacksmith_stall'],
    ['smith', 'blacksmith_stall'],
    ['forge', 'blacksmith_stall'],
    ['forge_stall', 'blacksmith_stall'],
    ['  FORGE  ', 'blacksmith_stall'],
    ['apothecary_cart', 'apothecary_cart'],
    ['apothecary', 'apothecary_cart'],
    ['healer', 'apothecary_cart'],
    ['herbalist', 'apothecary_cart'],
    ['alchemy', 'apothecary_cart'],
    ['potion_cart', 'apothecary_cart'],
    ['cartographer_kiosk', 'cartographer_kiosk'],
    ['cartographer', 'cartographer_kiosk'],
    ['map_kiosk', 'cartographer_kiosk'],
    ['atlas', 'cartographer_kiosk'],
    ['kiosk', 'cartographer_kiosk'],
    ['relic_curio_stand', 'relic_curio_stand'],
    ['relic_curio', 'relic_curio_stand'],
    ['curio', 'relic_curio_stand'],
    ['curio_stand', 'relic_curio_stand'],
    ['relic', 'relic_curio_stand'],
    ['relics', 'relic_curio_stand'],
    ['antiquarian', 'relic_curio_stand'],
    ['', null],
    ['   ', null],
    ['unknown_stall', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of stallAliases) {
    assert.equal(normalizeMarketStallId(raw), expected, `normalizeMarketStallId(${JSON.stringify(raw)})`);
  }

  // 1b. Starter (1/4 open, 0 Lees)
  const starter: TownMarketModel = townMarketModel({
    flags: new Set(),
    coins: 0,
    housedCount: 0,
  });
  assert.equal(starter.openCount, 1);
  assert.equal(starter.totalCount, 4);
  assert.equal(starter.stalls.length, 4);
  assert.equal(starter.tallyText, tx('ui.books:mr_stalls_tally', { n: 1 }) || '1/4 Open');
  assert.equal(starter.selectedStallId, 'blacksmith_stall');
  assert.equal(starter.trackedStallId, null);

  assert.equal(starter.stalls[0].id, 'blacksmith_stall');
  assert.equal(starter.stalls[0].unlocked, true);
  assert.equal(starter.stalls[0].tier, 1);
  assert.equal(starter.stalls[0].tierLabel, tx('ui.books:mr_tier', { n: 1 }) || 'T1');
  assert.equal(starter.stalls[0].featuredCost, 45);
  assert.equal(starter.stalls[0].costLabel, tx('ui.books:mr_cost', { n: 45 }) || '45 Lees');
  assert.equal(starter.stalls[0].affordable, false);
  assert.equal(starter.stalls[0].statusLabel, 'T1 Open');
  assert.equal(starter.stalls[0].selected, true);
  assert.equal(starter.stalls[0].tracked, false);
  assert.equal(starter.stalls[0].trackLabel, tx('ui.books:mr_track') || 'Track');

  for (let i = 1; i < 4; i++) {
    assert.equal(starter.stalls[i].unlocked, false);
    assert.equal(starter.stalls[i].affordable, false);
    assert.equal(starter.stalls[i].tier, 1);
    assert.equal(starter.stalls[i].statusLabel, tx('ui.books:mr_locked') || 'Locked');
  }
  assertAllDisplayStringsSafe(starter, 'townMarketModel(starter)');

  // 1c. Midgame (3/4 open, 80 Lees -> affordable toggles cleanly)
  const mid80: TownMarketModel = townMarketModel({
    flags: new Set(['dim:1', 'boss:2']),
    coins: 80,
    housedCount: 2,
    selectedStallId: 'cartographer_kiosk',
    trackedStallId: 'apothecary_cart',
  });
  assert.equal(mid80.openCount, 3);
  assert.equal(mid80.tallyText, tx('ui.books:mr_stalls_tally', { n: 3 }) || '3/4 Open');
  assert.deepEqual(
    mid80.stalls.map((s) => s.unlocked),
    [true, true, true, false],
    'midgame unlocks 3 of 4 stalls',
  );
  assert.deepEqual(
    mid80.stalls.map((s) => s.affordable),
    [true, true, true, false],
    '80 Lees affords 45/35/60 open stalls but not locked 120 stall',
  );
  assert.deepEqual(
    mid80.stalls.map((s) => s.tier),
    [2, 2, 1, 1],
    'midgame scales blacksmith & apothecary to T2 while cartographer stays T1',
  );
  assert.equal(mid80.stalls[0].statusLabel, 'T2 Ready');
  assert.equal(mid80.stalls[1].statusLabel, 'T2 Ready');
  assert.equal(mid80.stalls[1].tracked, true);
  assert.equal(mid80.stalls[1].trackLabel, tx('ui.books:mr_tracked') || 'Tracked');
  assert.equal(mid80.stalls[2].statusLabel, 'T1 Ready');
  assert.equal(mid80.stalls[2].selected, true);
  assert.equal(mid80.stalls[3].statusLabel, tx('ui.books:mr_locked') || 'Locked');
  assertAllDisplayStringsSafe(mid80, 'townMarketModel(mid80)');

  // Clean affordability boundary check at 40 Lees (affords 35 apothecary, not 45 blacksmith or 60 cartographer)
  const mid40 = townMarketModel({
    flags: new Set(['dim:1']),
    coins: 40,
    housedCount: 2,
  });
  assert.equal(mid40.openCount, 3);
  assert.deepEqual(
    mid40.stalls.map((s) => s.affordable),
    [false, true, false, false],
    '40 Lees toggles affordable cleanly on threshold',
  );
  assert.equal(mid40.stalls[0].statusLabel, 'T2 Open');
  assert.equal(mid40.stalls[1].statusLabel, 'T2 Ready');
  assert.equal(mid40.stalls[2].statusLabel, 'T1 Open');

  // 1d. Endgame (4/4 open, 250 Lees, tier scaling T1 -> T2 -> T3)
  const tier1Check = townMarketModel({ flags: new Set(), coins: 250, housedCount: 0 });
  assert.equal(tier1Check.stalls[0].tier, 1);
  const tier2Check = townMarketModel({ flags: new Set(['town_rank:3']), coins: 250 });
  assert.equal(tier2Check.openCount, 4);
  assert.equal(tier2Check.stalls[0].tier, 2);
  assert.equal(tier2Check.stalls[1].tier, 2);
  assert.equal(tier2Check.stalls[2].tier, 2);
  assert.equal(tier2Check.stalls[3].tier, 1);

  const endgame: TownMarketModel = townMarketModel({
    flags: new Set(['dim:1', 'dim:2', 'boss:8', 'domain:domain_void']),
    coins: 250,
    housedCount: 7,
    trackedStallId: 'blacksmith_stall',
  });
  assert.equal(endgame.openCount, 4);
  assert.equal(endgame.tallyText, tx('ui.books:mr_stalls_tally', { n: 4 }) || '4/4 Open');
  for (const s of endgame.stalls) {
    assert.equal(s.unlocked, true, `${s.id}: unlocked in endgame`);
    assert.equal(s.affordable, true, `${s.id}: affordable at 250 Lees`);
    assert.equal(s.tier, 3, `${s.id}: scaled to T3 in endgame`);
    assert.equal(s.tierLabel, 'T3');
    assert.equal(s.statusLabel, 'T3 Ready');
  }
  assert.equal(endgame.trackedStallId, 'blacksmith_stall');
  assert.equal(endgame.stalls[0].tracked, true);
  assertAllDisplayStringsSafe(endgame, 'townMarketModel(endgame)');

  // 1e. Custom onSelectStall / onTrackStall callbacks do not mutate store
  const selectedLog: MarketStallId[] = [];
  const trackedLog: MarketStallId[] = [];
  const revBeforeCustom = getMarketReliquaryRev();
  const customM = townMarketModel({
    selectedStallId: 'apothecary_cart',
    trackedStallId: 'cartographer_kiosk',
    onSelectStall: (id) => selectedLog.push(id),
    onTrackStall: (id) => trackedLog.push(id),
  });
  customM.onSelectStall('relic_curio_stand');
  customM.onTrackStall('blacksmith_stall');
  assert.deepEqual(selectedLog, ['relic_curio_stand']);
  assert.deepEqual(trackedLog, ['blacksmith_stall']);
  assert.equal(getMarketReliquaryRev(), revBeforeCustom, 'custom callbacks do not mutate store');

  // 1f. Store helpers: selectMarketStall, trackMarketStall, getMarketReliquaryState, getMarketReliquaryRev, resetMarketReliquaryState
  resetMarketReliquaryState();
  let rev = getMarketReliquaryRev();
  assert.deepEqual(getMarketReliquaryState(), {
    selectedStallId: 'blacksmith_stall',
    trackedStallId: null,
    category: 'all',
    selectedItemId: 'trophy_hollow',
    pinnedItemId: null,
  });

  selectMarketStall('blacksmith_stall');
  assert.equal(getMarketReliquaryRev(), rev, 'selecting already-selected stall is a no-op');
  trackMarketStall(null);
  assert.equal(getMarketReliquaryRev(), rev, 'clearing already-null trackedStallId is a no-op');

  selectMarketStall('cartographer_kiosk');
  assert.equal(getMarketReliquaryRev(), ++rev, 'selectMarketStall bumps rev');
  assert.equal(getMarketReliquaryState().selectedStallId, 'cartographer_kiosk');

  trackMarketStall('relic_curio_stand');
  assert.equal(getMarketReliquaryRev(), ++rev, 'trackMarketStall bumps rev');
  assert.equal(getMarketReliquaryState().trackedStallId, 'relic_curio_stand');

  trackMarketStall('relic_curio_stand');
  assert.equal(getMarketReliquaryRev(), rev, 'tracking identical stall is a no-op');

  const storeBacked = townMarketModel();
  assert.equal(storeBacked.selectedStallId, 'cartographer_kiosk');
  assert.equal(storeBacked.trackedStallId, 'relic_curio_stand');
  storeBacked.onSelectStall('apothecary_cart');
  assert.equal(getMarketReliquaryRev(), ++rev, 'default onSelectStall updates store');
  storeBacked.onTrackStall('blacksmith_stall');
  assert.equal(getMarketReliquaryRev(), ++rev, 'default onTrackStall updates store');
  assert.equal(getMarketReliquaryState().selectedStallId, 'apothecary_cart');
  assert.equal(getMarketReliquaryState().trackedStallId, 'blacksmith_stall');

  trackMarketStall(null);
  assert.equal(getMarketReliquaryRev(), ++rev, 'trackMarketStall(null) clears tracking');
  assert.equal(getMarketReliquaryState().trackedStallId, null);

  resetMarketReliquaryState();
  assert.equal(getMarketReliquaryRev(), ++rev, 'resetMarketReliquaryState bumps rev when dirty');
  resetMarketReliquaryState();
  assert.equal(getMarketReliquaryRev(), rev, 'second resetMarketReliquaryState is idempotent');

  // 1g. Strict pixel-font safety on all ui.books:mr_* localization tokens
  const marketReliquaryTokens = [
    'ui.books:mr_tab',
    'ui.books:mr_left_title',
    'ui.books:mr_right_title',
    'ui.books:mr_open',
    'ui.books:mr_ready',
    'ui.books:mr_locked',
    'ui.books:mr_track',
    'ui.books:mr_tracked',
    'ui.books:mr_pin',
    'ui.books:mr_pinned',
    'ui.books:mr_owned',
    'ui.books:mr_unseen',
    'ui.books:mr_cat.all',
    'ui.books:mr_cat.trophies',
    'ui.books:mr_cat.orbs',
    'ui.books:mr_cat.statues',
    'ui.books:mr_st_n.blacksmith_stall',
    'ui.books:mr_st_n.apothecary_cart',
    'ui.books:mr_st_n.cartographer_kiosk',
    'ui.books:mr_st_n.relic_curio_stand',
    'ui.books:mr_st_s.blacksmith_stall',
    'ui.books:mr_st_s.apothecary_cart',
    'ui.books:mr_st_s.cartographer_kiosk',
    'ui.books:mr_st_s.relic_curio_stand',
    'ui.books:mr_st_f.blacksmith_stall',
    'ui.books:mr_st_f.apothecary_cart',
    'ui.books:mr_st_f.cartographer_kiosk',
    'ui.books:mr_st_f.relic_curio_stand',
    'ui.books:mr_it_n.trophy_hollow',
    'ui.books:mr_it_n.trophy_tempest',
    'ui.books:mr_it_n.trophy_glacies',
    'ui.books:mr_it_n.trophy_void',
    'ui.books:mr_it_b.trophy_hollow',
    'ui.books:mr_it_b.trophy_tempest',
    'ui.books:mr_it_b.trophy_glacies',
    'ui.books:mr_it_b.trophy_void',
    'ui.books:mr_it_n.vitality_ember_orb',
    'ui.books:mr_it_n.stamina_gale_orb',
    'ui.books:mr_it_n.posture_gold_orb',
    'ui.books:mr_it_n.nightlord_soul_shard',
    'ui.books:mr_it_b.vitality_ember_orb',
    'ui.books:mr_it_b.stamina_gale_orb',
    'ui.books:mr_it_b.posture_gold_orb',
    'ui.books:mr_it_b.nightlord_soul_shard',
    'ui.books:mr_it_n.sentinel_knight',
    'ui.books:mr_it_n.seraph_watcher',
    'ui.books:mr_it_n.basalt_colossus_idol',
    'ui.books:mr_it_n.eclipse_owl_totem',
    'ui.books:mr_it_b.sentinel_knight',
    'ui.books:mr_it_b.seraph_watcher',
    'ui.books:mr_it_b.basalt_colossus_idol',
    'ui.books:mr_it_b.eclipse_owl_totem',
    'ui.books:mr_aura_none',
    'ui.books:mr_empty',
  ];
  for (const key of marketReliquaryTokens) {
    const val = tx(key);
    assert.ok(val.length > 0, `token ${key} resolves non-empty`);
    assertMarketPixelFontSafe(val, key, TEXT);
    if (!key.startsWith('ui.books:mr_it_n.trophy_')) {
      assertMarketPixelFontSafe(val, key, SMALL);
    }
  }
  assertMarketPixelFontSafe(tx('ui.books:mr_stalls_tally', { n: 4 }), 'mr_stalls_tally', SMALL);
  assertMarketPixelFontSafe(tx('ui.books:mr_coll_tally', { n: 12, t: 12 }), 'mr_coll_tally', SMALL);
  assertMarketPixelFontSafe(tx('ui.books:mr_tier', { n: 3 }), 'mr_tier', SMALL);
  assertMarketPixelFontSafe(tx('ui.books:mr_cost', { n: 120 }), 'mr_cost', SMALL);
  assertMarketPixelFontSafe(
    tx('ui.books:mr_aura_sum', { hp: 170, def: 38, pct: 28 }),
    'mr_aura_sum',
    SMALL,
  );
});

// ============================================================================
// 2. reliquaryGalleryModel Pure Model & Aura Synergy Verification
// ============================================================================

test('reliquaryGalleryModel covers all 12 items, alias normalization, category filtering, starter/partial/endgame unlock sources & deterministic aura totals, callbacks/store helpers, and strict pixel-font safety', () => {
  resetMarketReliquaryState();

  assert.equal(RELIQUARY_ITEM_IDS.length, 12);
  assert.deepEqual([...RELIQUARY_CATEGORIES], ['all', 'trophies', 'orbs', 'statues']);
  assert.deepEqual([...RELIQUARY_CATEGORY_KEYS], [...RELIQUARY_CATEGORIES]);

  // 2a. Alias normalization (normalizeReliquaryItemId)
  const itemAliases: readonly [string | null | undefined, ReliquaryItemId | null][] = [
    ['trophy_hollow', 'trophy_hollow'],
    ['hollow_trophy', 'trophy_hollow'],
    ['hollow', 'trophy_hollow'],
    ['trophy_tempest', 'trophy_tempest'],
    ['tempest_trophy', 'trophy_tempest'],
    ['tempest', 'trophy_tempest'],
    ['trophy_glacies', 'trophy_glacies'],
    ['frost_trophy', 'trophy_glacies'],
    ['trophy_void', 'trophy_void'],
    ['nightlord_trophy', 'trophy_void'],
    ['  VOID_TROPHY  ', 'trophy_void'],
    ['vitality_ember_orb', 'vitality_ember_orb'],
    ['vitality_orb', 'vitality_ember_orb'],
    ['ember_orb', 'vitality_ember_orb'],
    ['stamina_gale_orb', 'stamina_gale_orb'],
    ['gale_orb', 'stamina_gale_orb'],
    ['posture_gold_orb', 'posture_gold_orb'],
    ['gold_orb', 'posture_gold_orb'],
    ['nightlord_soul_shard', 'nightlord_soul_shard'],
    ['soul_shard', 'nightlord_soul_shard'],
    ['sentinel_knight', 'sentinel_knight'],
    ['knight_statue', 'sentinel_knight'],
    ['seraph_watcher', 'seraph_watcher'],
    ['watcher_statue', 'seraph_watcher'],
    ['basalt_colossus_idol', 'basalt_colossus_idol'],
    ['colossus_idol', 'basalt_colossus_idol'],
    ['eclipse_owl_totem', 'eclipse_owl_totem'],
    ['owl_totem', 'eclipse_owl_totem'],
    ['', null],
    ['   ', null],
    ['unknown_relic', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of itemAliases) {
    assert.equal(normalizeReliquaryItemId(raw), expected, `normalizeReliquaryItemId(${JSON.stringify(raw)})`);
  }

  // 2b. Starter (0/12, zero auras) + category filtering counts (all:12, trophies:4, orbs:4, statues:4)
  const starter: ReliquaryGalleryModel = reliquaryGalleryModel({ flags: new Set() });
  assert.equal(starter.category, 'all');
  assert.equal(starter.all.length, 12);
  assert.equal(starter.entries.length, 12);
  assert.equal(starter.unlockedCount, 0);
  assert.equal(starter.totalCount, 12);
  assert.equal(starter.tallyText, tx('ui.books:mr_coll_tally', { n: 0, t: 12 }) || '0/12 Placed');
  assert.equal(starter.auraHp, 0);
  assert.equal(starter.auraDef, 0);
  assert.equal(starter.auraCritPct, 0);
  assert.equal(starter.auraSummary, tx('ui.books:mr_aura_none') || 'Place pedestals to awaken auras');
  assert.equal(starter.pinnedItemId, null);
  assert.equal(starter.selectedItemId, 'trophy_hollow');
  for (const e of starter.all) {
    assert.equal(e.unlocked, false);
    assert.equal(e.pinned, false);
    assert.equal(e.statusLabel, tx('ui.books:mr_unseen') || 'Empty');
    assert.equal(e.pinLabel, tx('ui.books:mr_pin') || 'Pin');
  }
  assertAllDisplayStringsSafe(starter, 'reliquaryGalleryModel(starter)');

  const expectedCounts: readonly [ReliquaryCategory, number][] = [
    ['all', 12],
    ['trophies', 4],
    ['orbs', 4],
    ['statues', 4],
  ];
  for (const [cat, count] of expectedCounts) {
    const filtered = reliquaryGalleryModel({ flags: new Set(), category: cat });
    assert.equal(filtered.category, cat);
    assert.equal(filtered.entries.length, count, `category "${cat}" returns ${count} entries`);
    if (cat !== 'all') {
      assert.ok(filtered.entries.every((e) => e.group === cat), `all entries in "${cat}" match group`);
    }
  }

  // 2c. Partial (6/12) with deterministic aura totals:
  // trophy_hollow(10/2/2) + trophy_tempest(10/2/3) + vitality_ember_orb(25/0/0)
  // + stamina_gale_orb(10/0/2) + sentinel_knight(10/8/0) + seraph_watcher(15/4/1)
  // => HP 80, DEF 16, Crit 8%
  const partial = reliquaryGalleryModel({
    flags: new Set([
      'trophy:trophy_hollow',
      'domain_boss:domain_tempest',
      'orb:vitality_ember_orb',
      'orb:stamina_gale_orb',
      'town_rank:3',
    ]),
    pinnedItemId: 'vitality_ember_orb',
    selectedItemId: 'trophy_tempest',
  });
  assert.equal(partial.unlockedCount, 6);
  assert.equal(partial.tallyText, tx('ui.books:mr_coll_tally', { n: 6, t: 12 }) || '6/12 Placed');
  assert.equal(partial.auraHp, 80);
  assert.equal(partial.auraDef, 16);
  assert.equal(partial.auraCritPct, 8);
  assert.equal(
    partial.auraSummary,
    tx('ui.books:mr_aura_sum', { hp: 80, def: 16, pct: 8 }) || 'Aura +80 HP +16 DEF +8% Crit',
  );
  const pinnedOrb = partial.all.find((e) => e.id === 'vitality_ember_orb')!;
  assert.equal(pinnedOrb.pinned, true);
  assert.equal(pinnedOrb.statusLabel, tx('ui.books:mr_pinned') || 'Pinned');
  assert.equal(pinnedOrb.pinLabel, tx('ui.books:mr_pinned') || 'Pinned');
  const selectedTrophy = partial.all.find((e) => e.id === 'trophy_tempest')!;
  assert.equal(selectedTrophy.selected, true);
  assert.equal(selectedTrophy.statusLabel, tx('ui.books:mr_owned') || 'Placed');
  assertAllDisplayStringsSafe(partial, 'reliquaryGalleryModel(partial6of12)');

  // 2d. Full endgame (12/12) via mixed flags + inv counts + unlockedIds overrides
  const invCounts = new Map<string, number>([
    ['trophy_glacies', 1],
    ['stamina_gale_orb', 2],
    ['eclipse_owl_totem', 1],
  ]);
  const fullMixed = reliquaryGalleryModel({
    flags: new Set([
      'boss:4', // trophy_hollow + basalt_colossus_idol
      'domain_boss:domain_tempest', // trophy_tempest
      'domain_boss:domain_void', // trophy_void + nightlord_soul_shard
      'trial_grade:ash:S', // posture_gold_orb
      'town_rank:3', // sentinel_knight + seraph_watcher
    ]),
    inv: { count: (key) => invCounts.get(key) ?? 0 },
    unlockedIds: ['ember_orb'], // alias for vitality_ember_orb
    pinnedItemId: 'trophy_void',
  });
  assert.equal(fullMixed.unlockedCount, 12);
  assert.equal(fullMixed.tallyText, tx('ui.books:mr_coll_tally', { n: 12, t: 12 }) || '12/12 Placed');
  assert.equal(fullMixed.auraHp, 170);
  assert.equal(fullMixed.auraDef, 38);
  assert.equal(fullMixed.auraCritPct, 28);
  assert.equal(
    fullMixed.auraSummary,
    tx('ui.books:mr_aura_sum', { hp: 170, def: 38, pct: 28 }) || 'Aura +170 HP +38 DEF +28% Crit',
  );
  assert.ok(fullMixed.all.every((e) => e.unlocked), 'all 12 reliquary pieces unlocked');
  assertAllDisplayStringsSafe(fullMixed, 'reliquaryGalleryModel(full12of12)');

  // Also test unlockedIds as a Set with prefixed keys
  const fromSetOverride = reliquaryGalleryModel({
    flags: new Set(),
    unlockedIds: new Set(['reliquary:hollow', 'orb:gold_orb', 'statue:owl_totem']),
  });
  assert.equal(fromSetOverride.unlockedCount, 3);
  assert.equal(fromSetOverride.auraHp, 30);
  assert.equal(fromSetOverride.auraDef, 8);
  assert.equal(fromSetOverride.auraCritPct, 9);

  // 2e. Custom callbacks (onCategory, onSelectItem, onPinPedestal) do not mutate store
  const catLog: ReliquaryCategory[] = [];
  const selLog: ReliquaryItemId[] = [];
  const pinLog: ReliquaryItemId[] = [];
  const revBeforeCustom = getMarketReliquaryRev();
  const customR = reliquaryGalleryModel({
    category: 'trophies',
    selectedItemId: 'trophy_glacies',
    pinnedItemId: 'trophy_void',
    onCategory: (c) => catLog.push(c),
    onSelectItem: (id) => selLog.push(id),
    onPinPedestal: (id) => pinLog.push(id),
  });
  customR.onCategory('orbs');
  customR.onSelectItem('vitality_ember_orb');
  customR.onPinPedestal('sentinel_knight');
  assert.deepEqual(catLog, ['orbs']);
  assert.deepEqual(selLog, ['vitality_ember_orb']);
  assert.deepEqual(pinLog, ['sentinel_knight']);
  assert.equal(getMarketReliquaryRev(), revBeforeCustom, 'custom callbacks do not mutate store');

  // 2f. Store-backed helpers: setReliquaryCategory, selectReliquaryItem, pinReliquaryPedestal
  resetMarketReliquaryState();
  let rev = getMarketReliquaryRev();

  setReliquaryCategory('all');
  assert.equal(getMarketReliquaryRev(), rev, 'setting identical category is a no-op');
  selectReliquaryItem('trophy_hollow');
  assert.equal(getMarketReliquaryRev(), rev, 'selecting identical item is a no-op');
  pinReliquaryPedestal(null);
  assert.equal(getMarketReliquaryRev(), rev, 'clearing already-null pinnedItemId is a no-op');

  setReliquaryCategory('orbs');
  assert.equal(getMarketReliquaryRev(), ++rev);
  selectReliquaryItem('posture_gold_orb');
  assert.equal(getMarketReliquaryRev(), ++rev);
  pinReliquaryPedestal('trophy_void');
  assert.equal(getMarketReliquaryRev(), ++rev);

  const storeBacked = reliquaryGalleryModel();
  assert.equal(storeBacked.category, 'orbs');
  assert.equal(storeBacked.selectedItemId, 'posture_gold_orb');
  assert.equal(storeBacked.pinnedItemId, 'trophy_void');
  storeBacked.onCategory('statues');
  assert.equal(getMarketReliquaryRev(), ++rev);
  storeBacked.onSelectItem('seraph_watcher');
  assert.equal(getMarketReliquaryRev(), ++rev);
  storeBacked.onPinPedestal('eclipse_owl_totem');
  assert.equal(getMarketReliquaryRev(), ++rev);
  assert.equal(getMarketReliquaryState().category, 'statues');
  assert.equal(getMarketReliquaryState().selectedItemId, 'seraph_watcher');
  assert.equal(getMarketReliquaryState().pinnedItemId, 'eclipse_owl_totem');

  pinReliquaryPedestal(null);
  assert.equal(getMarketReliquaryRev(), ++rev);
  assert.equal(getMarketReliquaryState().pinnedItemId, null);

  resetMarketReliquaryState();
});

// ============================================================================
// Shared Journal Atlas <-> Market/Reliquary Interactive Harness for Tests 3 & 4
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
  groupLabels: {
    all: tx('ui.books:atl_g.all') || 'All',
    overworld: tx('ui.books:atl_g.overworld') || 'Overworld',
    dungeons: tx('ui.books:atl_g.dungeons') || 'Dungeons',
    hollow: tx('ui.books:atl_g.hollow') || 'Hollow',
    islands: tx('ui.books:atl_g.islands') || 'Islands',
    domains: tx('ui.books:atl_g.domains') || 'Domains',
  },
  hereTag: tx('ui.books:atl_here') || 'Here',
  unlockedTag: tx('ui.books:atl_open') || 'Open',
  lockedTag: tx('ui.books:atl_locked') || 'Sealed',
  linkedTag: tx('ui.books:atl_linked') || 'Waystone',
  bossSlainTag: tx('ui.books:atl_slain') || 'Slain',
  bossLiveTag: tx('ui.books:atl_live') || 'Active',
  travelBtn: tx('ui.books:atl_travel') || 'Travel',
  travelLocked: tx('ui.books:atl_travel_locked') || 'Sealed',
  emptyText: tx('ui.books:atl_empty') || 'No destinations found.',
};

const RELIQUARY_WORDS: MarketReliquaryWords = {
  townTab: tx('ui.books:twn_tab') || 'Town',
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  shrinesTab: tx('ui.books:sh_tab') || 'Gates',
  reliquaryTab: tx('ui.books:mr_tab') || 'Market',
  leftTitle: tx('ui.books:mr_left_title') || 'Town Market',
  rightTitle: tx('ui.books:mr_right_title') || 'Reliquary',
  catLabels: {
    all: tx('ui.books:mr_cat.all') || 'All',
    trophies: tx('ui.books:mr_cat.trophies') || 'Trophies',
    orbs: tx('ui.books:mr_cat.orbs') || 'Orbs',
    statues: tx('ui.books:mr_cat.statues') || 'Statues',
  },
  pinBtn: tx('ui.books:mr_pin') || 'Pin',
  pinnedBtn: tx('ui.books:mr_pinned') || 'Pinned',
  emptyText: tx('ui.books:mr_empty') || 'No pieces in this filter',
};

function createInteractiveMarketJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  coins: number;
  housedCount: number;
  unlockedIds?: readonly string[];
  selectedStallId?: MarketStallKey;
  trackedStallId?: MarketStallKey | null;
  activeCategory?: ReliquaryCategoryKey;
  rowIdx?: number;
  scroll?: number;
  pinnedItemId?: ReliquaryItemId | null;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    selectedStallId: (opts.selectedStallId ?? 'blacksmith_stall') as MarketStallKey,
    trackedStallId: (opts.trackedStallId ?? null) as MarketStallKey | null,
    activeCategory: (opts.activeCategory ?? 'all') as ReliquaryCategoryKey,
    rowIdx: opts.rowIdx ?? 0,
    scroll: opts.scroll ?? 0,
    pinnedItemId: (opts.pinnedItemId ?? null) as ReliquaryItemId | null,
  };

  const buildView = (): JournalView => {
    const wt = waystoneTravelModel({
      dim: 0,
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
      onShrinesMode: () => {
        state.standingMode = 'shrines';
      },
      onReliquaryMode: () => {
        state.standingMode = 'reliquary';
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

    const tm = townMarketModel({
      flags: opts.flags,
      coins: opts.coins,
      housedCount: opts.housedCount,
      selectedStallId: state.selectedStallId,
      trackedStallId: state.trackedStallId,
      onSelectStall: (id) => {
        state.selectedStallId = id;
      },
      onTrackStall: (id) => {
        state.trackedStallId = id;
      },
    });

    const rg = reliquaryGalleryModel({
      flags: opts.flags,
      unlockedIds: opts.unlockedIds,
      category: state.activeCategory,
      pinnedItemId: state.pinnedItemId,
      onCategory: (cat) => {
        state.activeCategory = cat;
        state.rowIdx = 0;
        state.scroll = 0;
      },
      onPinPedestal: (id) => {
        state.pinnedItemId = id;
      },
    });

    const maxScroll = Math.max(0, rg.entries.length - RELIQUARY_LIST_VISIBLE);
    state.scroll = Math.max(0, Math.min(maxScroll, state.scroll));
    state.rowIdx = rg.entries.length ? Math.max(0, Math.min(rg.entries.length - 1, state.rowIdx)) : 0;

    const reliquary: MarketReliquarySpreadView = {
      stalls: tm.stalls.map((s) => ({
        id: s.id,
        name: s.name,
        specialty: s.specialty,
        featuredStock: s.featuredStock,
        tierLabel: s.tierLabel,
        costLabel: s.costLabel,
        unlocked: s.unlocked,
        affordable: s.affordable,
        statusLabel: s.statusLabel,
        selected: s.selected,
        tracked: s.tracked,
        trackLabel: s.trackLabel,
        accent: s.accent,
      })),
      stallsTally: tm.tallyText,
      selectedStallId: tm.selectedStallId,
      trackedStallId: tm.trackedStallId,
      activeCategory: rg.category,
      rows: rg.entries.map((r) => ({
        id: r.id,
        groupLabel: r.groupLabel,
        name: r.name,
        auraText: r.auraText,
        unlocked: r.unlocked,
        pinned: r.pinned,
        statusLabel: r.statusLabel,
        pinLabel: r.pinLabel,
        accent: r.accent,
      })),
      rowIdx: state.rowIdx,
      scroll: state.scroll,
      collectionTally: rg.tallyText,
      unlockedCount: rg.unlockedCount,
      totalCount: rg.totalCount,
      auraSummary: rg.auraSummary,
      pinnedItemId: rg.pinnedItemId,
      words: RELIQUARY_WORDS,
      onTownMode: () => {
        state.standingMode = 'town';
      },
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onShrinesMode: () => {
        state.standingMode = 'shrines';
      },
      onSelectStall: (id) => tm.onSelectStall(id),
      onTrackStall: (id) => tm.onTrackStall(id),
      onCategory: (cat) => rg.onCategory(cat),
      onRow: (i) => {
        state.rowIdx = Math.max(0, Math.min(rg.entries.length - 1, i));
        if (state.rowIdx < state.scroll) state.scroll = state.rowIdx;
        else if (state.rowIdx >= state.scroll + RELIQUARY_LIST_VISIBLE) {
          state.scroll = state.rowIdx - RELIQUARY_LIST_VISIBLE + 1;
        }
      },
      onScroll: (d) => {
        state.scroll = Math.max(0, Math.min(maxScroll, state.scroll + d));
      },
      onPinPedestal: (id) => {
        const norm = normalizeReliquaryItemId(id);
        if (norm) rg.onPinPedestal(norm);
      },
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
      reliquary,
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
// 3. Interactive Journal Atlas <-> Market/Reliquary Spread Audit (4 Viewports)
// ============================================================================

test('Journal Atlas <-> Market/Reliquary spread switches modes, clicks stalls/categories/scroll/pin, runs keyboard nav (1..4, Arrows, Enter) & round-trips pills with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');
  assert.equal(typeof marketReliquaryPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveMarketJournal({
      standingMode: 'atlas',
      flags: new Set([
        'dim:1',
        'dim:2',
        'boss:4',
        'boss:8',
        'domain:domain_void',
        'domain_boss:domain_tempest',
        'domain_boss:domain_frost',
        'domain_boss:domain_void',
        'trial_grade:ash:S',
        'town_rank:4',
      ]),
      coins: 180,
      housedCount: 6,
      selectedStallId: 'blacksmith_stall',
      trackedStallId: 'blacksmith_stall',
      activeCategory: 'all',
      pinnedItemId: 'trophy_void',
    });

    // 1. Render standingMode: 'atlas' with 4-pill header (STANDING | TOWN | ATLAS | MARKET) & click jr.atlas.reliquary
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-4pill/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.reliquary',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.reliquary')!.node);
    assert.equal(
      harness.state.standingMode,
      'reliquary',
      `${w}x${h}: clicking jr.atlas.reliquary enters reliquary mode`,
    );

    // 2. Render standingMode: 'reliquary' and verify all required node IDs exist
    const mrInit = auditBookSpread(harness.buildView(), ui, w, h, `mr-init/${w}x${h}`, violations);
    const requiredIds = [
      'mr.mode.town',
      'mr.mode.atlas',
      'mr.mode.shrines',
      'mr.mode.reliquary',
      'mr.left.head',
      'mr.right.tally',
      'mr.stall.blacksmith_stall',
      'mr.stall.apothecary_cart',
      'mr.stall.cartographer_kiosk',
      'mr.stall.relic_curio_stand',
      'mr.cat.all',
      'mr.cat.trophies',
      'mr.cat.orbs',
      'mr.cat.statues',
      'mr.row.0',
      'mr.row.1',
      'mr.row.2',
      'mr.row.3',
      'mr.down',
      'mr.inspect',
      'mr.btn.pin',
      'mr.aura.foot',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        mrInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Market/Reliquary spread mounts required node "${reqId}"`,
      );
    }
    assert.equal(
      mrInit.nodes.some((n) => n.id === 'mr.up'),
      false,
      `${w}x${h}: mr.up hidden at scroll 0`,
    );

    // 3. Click every stall card (mr.stall.*) and audit each state
    for (const stallId of MARKET_STALL_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `mr-pre-stall-${stallId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `mr.stall.${stallId}`);
      assert.ok(card, `${w}x${h}: stall card mr.stall.${stallId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedStallId, stallId, `${w}x${h}: clicking mr.stall.${stallId} selects it`);
      assert.equal(harness.state.trackedStallId, stallId, `${w}x${h}: clicking mr.stall.${stallId} tracks it`);
      auditBookSpread(harness.buildView(), ui, w, h, `mr-stall-${stallId}/${w}x${h}`, violations);
    }

    // 4. Cycle every category chip (mr.cat.all/trophies/orbs/statues) and audit each state
    for (const catKey of ['trophies', 'orbs', 'statues', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `mr-pre-cat-${catKey}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `mr.cat.${catKey}`);
      assert.ok(chip, `${w}x${h}: category chip mr.cat.${catKey} present`);
      activateNode(chip.node);
      assert.equal(harness.state.activeCategory, catKey, `${w}x${h}: clicking mr.cat.${catKey} activates it`);
      const post = auditBookSpread(harness.buildView(), ui, w, h, `mr-cat-${catKey}/${w}x${h}`, violations);
      for (let r = 0; r < RELIQUARY_LIST_VISIBLE; r++) {
        assert.ok(post.nodes.some((n) => n.id === `mr.row.${r}`), `${w}x${h}/${catKey}: mr.row.${r} mounted`);
      }
      if (catKey === 'all') {
        assert.ok(post.nodes.some((n) => n.id === 'mr.down'), `${w}x${h}: mr.down mounted in "all" mode`);
      } else {
        assert.equal(post.nodes.some((n) => n.id === 'mr.down'), false, `${w}x${h}/${catKey}: no scroll arrows for 4-row category`);
      }
    }

    // 5. Scroll down & up in 'all' mode via mr.down and mr.up
    const preDown = auditBookSpread(harness.buildView(), ui, w, h, `mr-pre-down/${w}x${h}`, violations);
    activateNode(preDown.nodes.find((n) => n.id === 'mr.down')!.node);
    assert.equal(harness.state.scroll, 1, `${w}x${h}: clicking mr.down advances scroll to 1`);
    const midScroll = auditBookSpread(harness.buildView(), ui, w, h, `mr-scroll-1/${w}x${h}`, violations);
    assert.ok(midScroll.nodes.some((n) => n.id === 'mr.up'), `${w}x${h}: mr.up appears at scroll 1`);
    assert.ok(midScroll.nodes.some((n) => n.id === 'mr.down'), `${w}x${h}: mr.down still visible at scroll 1`);

    activateNode(midScroll.nodes.find((n) => n.id === 'mr.up')!.node);
    assert.equal(harness.state.scroll, 0, `${w}x${h}: clicking mr.up returns scroll to 0`);

    // 6. Click a reliquary row (mr.row.2 -> trophy_glacies) and click mr.btn.pin
    const preRow = auditBookSpread(harness.buildView(), ui, w, h, `mr-pre-row2/${w}x${h}`, violations);
    activateNode(preRow.nodes.find((n) => n.id === 'mr.row.2')!.node);
    assert.equal(harness.state.rowIdx, 2, `${w}x${h}: clicking mr.row.2 selects row index 2`);

    const prePin = auditBookSpread(harness.buildView(), ui, w, h, `mr-pre-pin/${w}x${h}`, violations);
    activateNode(prePin.nodes.find((n) => n.id === 'mr.btn.pin')!.node);
    assert.equal(harness.state.pinnedItemId, 'trophy_glacies', `${w}x${h}: clicking mr.btn.pin pins selected reliquary entry`);
    auditBookSpread(harness.buildView(), ui, w, h, `mr-pinned/${w}x${h}`, violations);

    // 7. Keyboard nav: '1'..'4' select & track stalls 0..3
    for (let i = 0; i < MARKET_STALL_KEYS.length; i++) {
      const expected = MARKET_STALL_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedStallId, expected, `${w}x${h}: key "${i + 1}" selects ${expected}`);
      assert.equal(harness.state.trackedStallId, expected, `${w}x${h}: key "${i + 1}" tracks ${expected}`);
    }

    // ArrowRight / ArrowLeft cycle categories: all -> trophies -> orbs -> trophies -> all -> statues
    harness.state.activeCategory = 'all';
    const kRight1 = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-r1/${w}x${h}`, violations);
    kRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.activeCategory, 'trophies', `${w}x${h}: ArrowRight moves all -> trophies`);

    const kRight2 = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-r2/${w}x${h}`, violations);
    kRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.activeCategory, 'orbs', `${w}x${h}: ArrowRight moves trophies -> orbs`);

    const kLeft1 = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-l1/${w}x${h}`, violations);
    kLeft1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.activeCategory, 'trophies', `${w}x${h}: ArrowLeft moves orbs -> trophies`);

    const kLeft2 = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-l2/${w}x${h}`, violations);
    kLeft2.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.activeCategory, 'all', `${w}x${h}: ArrowLeft moves trophies -> all`);

    const kLeftWrap = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-lwrap/${w}x${h}`, violations);
    kLeftWrap.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.activeCategory, 'statues', `${w}x${h}: ArrowLeft wraps all -> statues`);

    // ArrowDown / ArrowUp move row selection, and Enter pins selected pedestal
    harness.state.activeCategory = 'all';
    harness.state.rowIdx = 0;
    harness.state.scroll = 0;
    ui.focusOn('mr.row.0');

    const kDn = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-dn/${w}x${h}`, violations);
    kDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.rowIdx, 1, `${w}x${h}: ArrowDown moves rowIdx 0 -> 1`);

    const kEnterPin = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-enter-pin/${w}x${h}`, violations);
    kEnterPin.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.pinnedItemId, 'trophy_tempest', `${w}x${h}: Enter pins selected reliquary row`);

    const kUp = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-up/${w}x${h}`, violations);
    kUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.rowIdx, 0, `${w}x${h}: ArrowUp moves rowIdx 1 -> 0`);

    // Enter when focused on a stall tracks that stall
    ui.focusOn('mr.stall.apothecary_cart');
    const kEnterStall = auditBookSpread(harness.buildView(), ui, w, h, `mr-k-enter-stall/${w}x${h}`, violations);
    kEnterStall.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.trackedStallId, 'apothecary_cart', `${w}x${h}: Enter on focused stall tracks it`);

    // 8. Round-trip mode pills (mr.mode.town, mr.mode.shrines, mr.mode.atlas -> jr.atlas.reliquary)
    const mrRound = auditBookSpread(harness.buildView(), ui, w, h, `mr-round/${w}x${h}`, violations);
    activateNode(mrRound.nodes.find((n) => n.id === 'mr.mode.town')!.node);
    assert.equal(harness.state.standingMode, 'town', `${w}x${h}: mr.mode.town switches to town`);
    activateNode(mrRound.nodes.find((n) => n.id === 'mr.mode.shrines')!.node);
    assert.equal(harness.state.standingMode, 'shrines', `${w}x${h}: mr.mode.shrines switches to shrines`);
    activateNode(mrRound.nodes.find((n) => n.id === 'mr.mode.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: mr.mode.atlas switches to atlas`);

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.reliquary')!.node);
    assert.equal(harness.state.standingMode, 'reliquary', `${w}x${h}: jr.atlas.reliquary round-trips back to reliquary`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas <-> Market/Reliquary layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Endgame (4/4 Open Stalls + 12/12 Placed Reliquary + Active Aura Summary)
//    & Starter (1/4 Open Stall + 0/12 Empty Reliquary) Audit (4 Viewports)
// ============================================================================

test('Endgame (4/4 Open Stalls + 12/12 Placed Reliquary + Active Aura Summary) and Starter (1/4 Open Stall + 0/12 Empty Reliquary) render with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Endgame: 4/4 Open Stalls + 12/12 Placed Reliquary + Active Aura Summary
    const egHarness = createInteractiveMarketJournal({
      standingMode: 'reliquary',
      flags: new Set([
        'dim:1',
        'dim:2',
        'boss:4',
        'boss:5',
        'boss:6',
        'boss:7',
        'boss:8',
        'domain:domain_void',
        'domain_boss:domain_void',
        'trial_grade:night:S',
        'town_rank:5',
      ]),
      coins: 250,
      housedCount: 7,
      selectedStallId: 'blacksmith_stall',
      trackedStallId: 'blacksmith_stall',
      activeCategory: 'all',
      rowIdx: 3,
      scroll: 0,
      pinnedItemId: 'trophy_void',
    });

    const egView = egHarness.buildView();
    assert.equal(egView.reliquary!.stallsTally, tx('ui.books:mr_stalls_tally', { n: 4 }) || '4/4 Open');
    assert.equal(egView.reliquary!.collectionTally, tx('ui.books:mr_coll_tally', { n: 12, t: 12 }) || '12/12 Placed');
    assert.equal(egView.reliquary!.unlockedCount, 12);
    assert.equal(egView.reliquary!.totalCount, 12);
    assert.equal(egView.reliquary!.stalls.filter((s) => s.unlocked && s.affordable).length, 4);
    assert.equal(
      egView.reliquary!.auraSummary,
      tx('ui.books:mr_aura_sum', { hp: 170, def: 38, pct: 28 }) || 'Aura +170 HP +38 DEF +28% Crit',
    );
    auditBookSpread(egView, ui, w, h, `endgame-12of12/${w}x${h}`, violations);

    // Also audit endgame scrolled to bottom of 'all' list (scroll = 8) & unpinned/untracked
    egHarness.state.scroll = 8;
    egHarness.state.rowIdx = 11;
    egHarness.state.trackedStallId = null;
    egHarness.state.pinnedItemId = null;
    auditBookSpread(egHarness.buildView(), ui, w, h, `endgame-bottom-unpinned/${w}x${h}`, violations);

    // 4b. Starter: 1/4 Open Stall + 0/12 Empty Reliquary
    const stHarness = createInteractiveMarketJournal({
      standingMode: 'reliquary',
      flags: new Set(),
      coins: 0,
      housedCount: 0,
      selectedStallId: 'blacksmith_stall',
      trackedStallId: null,
      activeCategory: 'all',
      rowIdx: 0,
      scroll: 0,
      pinnedItemId: null,
    });

    const stView = stHarness.buildView();
    assert.equal(stView.reliquary!.stallsTally, tx('ui.books:mr_stalls_tally', { n: 1 }) || '1/4 Open');
    assert.equal(stView.reliquary!.collectionTally, tx('ui.books:mr_coll_tally', { n: 0, t: 12 }) || '0/12 Placed');
    assert.equal(stView.reliquary!.unlockedCount, 0);
    assert.equal(stView.reliquary!.stalls.filter((s) => s.unlocked).length, 1);
    assert.equal(stView.reliquary!.stalls.filter((s) => !s.unlocked).length, 3);
    assert.equal(
      stView.reliquary!.auraSummary,
      tx('ui.books:mr_aura_none') || 'Place pedestals to awaken auras',
    );
    auditBookSpread(stView, ui, w, h, `starter-1of4-0of12/${w}x${h}`, violations);

    // Also audit starter across category filters (trophies, orbs, statues)
    for (const cat of ['trophies', 'orbs', 'statues'] as const) {
      stHarness.state.activeCategory = cat;
      stHarness.state.rowIdx = 0;
      stHarness.state.scroll = 0;
      auditBookSpread(stHarness.buildView(), ui, w, h, `starter-${cat}/${w}x${h}`, violations);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame & Starter Market/Reliquary layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
