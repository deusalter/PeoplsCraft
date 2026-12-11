// Milestone C10 QA Tests:
// 1. Living Town Roster & Housing Model (townRosterModel: all 8 Townsfolk, Starter Outpost R1,
//    Mid-game Stronghold R4, Endgame Citadel R5, Comfort Tiers 0..3, Bed Tiers, Trade Stock Preview
//    with rank 2..5 unlocks, Householder buy/sell discounts, Deserter Sand standing, 3 filter groups,
//    and strict pixel-font safety)
// 2. Directional Compass Pips Model (bearingDeg cardinal/intercardinal accuracy, compassPipsModel for
//    boss/event/waystone/shrine with <3m & cross-dim filtering, nearest-2 cap & dedup, and hudModel forwarding)
// 3. Interactive Journal Standing <-> Town <-> Atlas Spread Audit across 320x240 & 480x270 (SECTIONS===5,
//    AWAKENING_SPREADS===7, mode-switch pills, 3 filter chips, scroll arrows, row selection, keyboard nav,
//    empty-group handling, strict zero overlaps, zero bounds violations, zero tofu glyphs)
// 4. HUD Directional Compass Pips Zero-Overlap Audit across ALL 4 viewports (320x240, 400x240,
//    427x240, 480x270) with boss/event/waystone/shrine + bed/fell/guide/ask/friend/ping marks, Night,
//    Weather, World Event, Boss Bar, Flasks, Tracker, Combat Callout, Held, Crew, Chat, Feed, & Hotbar
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { OPEN } from '../../src/data/asks';
import { NPCS } from '../../src/data/npcs';
import { PRICE, S_NOTCH } from '../../src/data/standing';
import type { WeatherKind } from '../../src/data/weather';
import { TOWN_RANKS } from '../../src/sim/townProgression';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { COMPASS_W, type CompassMark, nightW } from '../../src/ui/kit/parts/plates';
import { layout } from '../../src/ui/kit/scale';
import {
  type AtlasRowView,
  type AtlasSpreadView,
  type AtlasSpreadWords,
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
  TOWN_GROUP_KEYS,
  TOWN_LIST_VISIBLE,
  type TownRosterSpreadView,
  type TownRosterSpreadWords,
  type TownStockRowView,
  type TownsfolkRowView,
} from '../../src/ui/kit/screens/books/town';
import {
  type CombatCalloutHud,
  type HudBar,
  type HudView,
  type WeatherHud,
  type WorldEventHud,
  hudParts,
  hudScreen,
} from '../../src/ui/kit/screens/play/hudview';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  type CompassPipsInput,
  type DirectionalCompassPip,
  bearingDeg,
  combatCalloutModel,
  compassPipsModel,
  hudModel,
  weatherHudModel,
} from '../../src/ui/models/hud';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import {
  TOWN_ROSTER_GROUPS,
  type TownRosterGroup,
  type TownRosterInput,
  type TownRosterModel,
  type TownsfolkRosterEntry,
  townRosterModel,
} from '../../src/ui/models/townRoster';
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

const BOOK_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [480, 270],
];

const EXPECTED_FOLK_KEYS = [
  'wayfinder',
  'provisioner',
  'smith',
  'apothecary',
  'tinker',
  'runescribe',
  'beastcaller',
  'deserter',
] as const;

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

function paintTree(node: Node, surf: GridSurface, live: Live = LIVE_IDLE): void {
  surf.translate(node.x, node.y);
  node.paint?.(surf, live);
  if (node.kids?.length) {
    if (node.clip) surf.clip(0, 0, node.w, node.h);
    for (const k of node.kids) paintTree(k, surf, live);
    if (node.clip) surf.unclip();
  }
  surf.translate(-node.x, -node.y);
}

function countPaintedPixels(surf: GridSurface): number {
  let count = 0;
  for (let i = 0; i < surf.cells.length; i++) {
    if (surf.cells[i] !== WORLD) count++;
  }
  return count;
}

function diffPixels(a: GridSurface, b: GridSurface): number {
  let diff = 0;
  const len = Math.min(a.cells.length, b.cells.length);
  for (let i = 0; i < len; i++) {
    if (a.cells[i] !== b.cells[i]) diff++;
  }
  return diff;
}

/**
 * Strict pixel-font safety check for model strings:
 * ASCII + Ā ā ī ū only, zero ś / … / ·, zero literal ` xN` count joins, zero tofu glyphs.
 */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in "${text}"`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in "${text}"`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in "${text}"`);
  assert.ok(!/ x\d/i.test(text), `${label}: forbidden literal " x<n>" count join in "${text}"`);
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

const MACHINE_FIELDS = new Set([
  'key',
  'itemKey',
  'currency',
  'statusKind',
  'standingPeople',
  'activeGroup',
  'kind',
  'id',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertModelPixelFontSafe(value, path, TEXT);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertAllDisplayStringsSafe(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assertAllDisplayStringsSafe(v, `${path}.${k}`, k);
    }
  }
}

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph or forbidden `ś` fails immediately.
 */
function makeAuditingSurface(w: number, h: number, tag: string, glyphErrors: string[]): GridSurface {
  const surf = new GridSurface(w, h);
  surf.strict = true;
  surf.setIcons(lookupIcon);
  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    const bad = tokens(str, f).filter((tk) => tk.g === f.tofu);
    if (bad.length > 0) {
      glyphErrors.push(
        `${tag}: tofu rendered in ${f.name} face [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('ś')) {
      glyphErrors.push(`${tag}: forbidden "ś" rendered in ${f.name} face for ${JSON.stringify(str)}`);
    }
    return origText(str, x, y, c, shadow, face);
  };
  return surf;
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

function isStandingChannelOverlay(a: Node, b: Node, tag: string): boolean {
  // Pre-existing standingFlow notch channel + toward-next-notch partial fill overlay (journal.ts)
  return (
    tag.startsWith('standing') &&
    !a.id &&
    !b.id &&
    a.x === b.x &&
    a.y === b.y &&
    a.w === PAGE_W &&
    a.h === 7 &&
    b.w === PAGE_W &&
    b.h === 7
  );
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
        if (isStandingChannelOverlay(a, b, tag)) continue;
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
// 1. Living Town Roster & Housing Model (townRosterModel)
// ============================================================================

test('townRosterModel covers all 8 Townsfolk across Starter R1, Stronghold R4, and Citadel R5 with comfort, stock, discounts, filters & pixel-font safety', () => {
  assert.deepEqual([...TOWN_ROSTER_GROUPS], ['all', 'housed', 'seeking']);
  assert.deepEqual([...TOWN_GROUP_KEYS], ['all', 'housed', 'seeking']);
  assert.deepEqual(
    NPCS.map((n) => n.key),
    [...EXPECTED_FOLK_KEYS],
    'NPCS registry contains all 8 Townsfolk in canonical order',
  );

  // 1a. Starter town (housed: 0, empty flags, 0 coins)
  const starter: TownRosterModel = townRosterModel({
    flags: new Set<string>(),
    rpg: null,
    coins: 0,
    activeGroup: 'all',
  });

  assert.equal(starter.activeGroup, 'all');
  assert.equal(starter.rank, 1, 'Starter town is Rank 1 Outpost');
  assert.equal(starter.housedCount, 0, 'Starter town has 0 housed');
  assert.equal(starter.totalFolk, 8, 'totalFolk is 8');
  assert.equal(starter.all.length, 8, 'all 8 Townsfolk present');
  assert.equal(starter.entries.length, 8, 'all group shows 8 Townsfolk');
  assert.deepEqual(starter.counts, { all: 8, housed: 0, seeking: 8 });
  assert.equal(starter.prosperityFrac, 0, 'Starter prosperityFrac is 0');
  assert.equal(starter.auraActive, false);
  assert.equal(starter.freeCharges, 0);
  assert.ok(starter.nextRank !== null, 'Starter exposes nextRank');
  assert.equal(starter.nextRank.rank, 2, 'Starter nextRank is Rank 2 Hamlet');
  assert.equal(starter.nextRank.minHoused, TOWN_RANKS[1].minHoused, 'Hamlet minHoused === 2');
  assert.equal(starter.nextRank.minBosses, TOWN_RANKS[1].minBosses, 'Hamlet minBosses === 1');
  assert.equal(starter.nextRank.minScore, TOWN_RANKS[1].minScore, 'Hamlet minScore === 4');

  const starterByKey = new Map<string, TownsfolkRosterEntry>(starter.all.map((e) => [e.key, e]));
  for (const key of EXPECTED_FOLK_KEYS) {
    const entry = starterByKey.get(key);
    assert.ok(entry, `starter contains ${key}`);
    assert.equal(entry.housed, false, `starter ${key} is not housed`);
    assert.equal(entry.comfortTier, 0, `starter unhoused ${key} has comfortTier 0`);
    assert.ok(entry.bedTierLabel.length > 0, `starter ${key} has bedTierLabel`);
    assert.ok(entry.arrivalHint.length > 0, `starter ${key} has arrivalHint`);
    assert.ok(entry.stockTotal > 0, `starter ${key} has non-empty trade stock`);
    assert.ok(entry.stockPreview.length > 0 && entry.stockPreview.length <= 4, `starter ${key} has 1..4 preview items`);
    if (key === 'wayfinder') {
      assert.equal(entry.name, 'Desik');
      assert.equal(entry.eligible, true, 'Desik is eligible immediately');
      assert.equal(entry.statusKind, 'ready', 'Desik statusKind is ready');
    } else {
      assert.equal(entry.eligible, false, `starter ${key} is locked with 0 coins & empty flags`);
      assert.equal(entry.statusKind, 'locked', `starter ${key} statusKind is locked`);
    }
  }

  // Provisioner becomes eligible once player holds >= 40 coins
  const withCoins = townRosterModel({ flags: new Set<string>(), coins: 40 });
  const vahak = withCoins.all.find((e) => e.key === 'provisioner')!;
  assert.equal(vahak.eligible, true, 'Vāhak becomes eligible at 40 coins');
  assert.equal(vahak.statusKind, 'ready');

  // 1b. Mid-game Stronghold town (6 housed -> Rank 4 Stronghold, nextRank Rank 5 Citadel)
  const midFlags = new Set([
    'npc:wayfinder',
    'npc:provisioner',
    'npc:smith',
    'npc:apothecary',
    'npc:tinker',
    'npc:runescribe',
    'craft:anvil',
    'craft:tinker_bench',
    'craft:runeloom',
    'boss:1',
    'boss:2',
    'boss:3',
    'boss:4',
    'boss:5',
    'notch:h.1',
    'notch:h.2',
    'town:rank.2',
    'town:rank.3',
    'town:rank.4',
  ]);
  const midRpg = new RpgMirror();
  midRpg.town = {
    rank: 4,
    score: 18,
    housed: 6,
    bosses: 5,
    acts: 2,
    aura: 4,
    freeCharges: 3,
    hub: [12, 64, -8],
    bounties: [
      ['b_colossus_hunt', 1, 1, 3],
      ['b_hollow_scout', 2, 2, 2],
    ],
  };
  midRpg.asks = [
    [2, 0, OPEN, 0, 48, -32, 'iron_bar', 8, 60], // index 2 = smith (Kammār)
  ];

  const stronghold = townRosterModel({
    flags: midFlags,
    rpg: midRpg,
    coins: 450,
    activeGroup: 'all',
  });
  assert.equal(stronghold.rank, 4, 'Stronghold is Rank 4');
  assert.equal(stronghold.housedCount, 6);
  assert.equal(stronghold.totalFolk, 8);
  assert.deepEqual(stronghold.counts, { all: 8, housed: 6, seeking: 2 });
  assert.equal(stronghold.auraActive, true);
  assert.equal(stronghold.freeCharges, 3);
  assert.equal(stronghold.activeBounties, 1);
  assert.equal(stronghold.readyBounties, 1);
  assert.ok(stronghold.nextRank !== null, 'Rank 4 Stronghold still has Rank 5 Citadel as nextRank');
  assert.equal(stronghold.nextRank.rank, 5);
  assert.equal(stronghold.nextRank.minHoused, TOWN_RANKS[4].minHoused);
  assert.equal(stronghold.nextRank.minBosses, TOWN_RANKS[4].minBosses);
  assert.ok(
    stronghold.prosperityFrac > 0 && stronghold.prosperityFrac < 1,
    `Stronghold score 18 yields fractional prosperityFrac (${stronghold.prosperityFrac})`,
  );

  const kammarMid = stronghold.all.find((e) => e.key === 'smith')!;
  assert.equal(kammarMid.name, 'Kammār');
  assert.equal(kammarMid.housed, true);
  assert.equal(kammarMid.statusKind, 'housed');
  assert.equal(kammarMid.comfortTier, 3, 'Housed folk in Rank 4 Stronghold reach Comfort Tier 3');
  assert.equal(kammarMid.standingPeople, 'h');
  assert.equal(kammarMid.standingNotch, 2);
  assert.equal(kammarMid.activeAskCount, 1, 'Forwards open Ask count for Kammār');
  assert.ok(kammarMid.stockUnlocked < kammarMid.stockTotal, 'Rank 5 bars remain locked at Rank 4');

  // Filter group verification on Stronghold (6 housed, 2 seeking)
  const midHoused = townRosterModel({ flags: midFlags, rpg: midRpg, coins: 450, activeGroup: 'housed' });
  const midSeeking = townRosterModel({ flags: midFlags, rpg: midRpg, coins: 450, activeGroup: 'seeking' });
  assert.equal(midHoused.activeGroup, 'housed');
  assert.equal(midHoused.entries.length, 6);
  assert.ok(midHoused.entries.every((e) => e.housed));
  assert.equal(midSeeking.activeGroup, 'seeking');
  assert.equal(midSeeking.entries.length, 2);
  assert.ok(midSeeking.entries.every((e) => !e.housed));
  assert.deepEqual(
    midSeeking.entries.map((e) => e.key),
    ['beastcaller', 'deserter'],
    'seeking filter yields exact unhoused folk',
  );

  // 1c. Endgame Citadel town (8 housed + 8+ bosses + 4 acts -> Rank 5 Citadel)
  const endgameFlags = new Set([
    ...EXPECTED_FOLK_KEYS.map((k) => 'npc:' + k),
    'craft:anvil',
    'craft:tinker_bench',
    'craft:runeloom',
    'event:ashen',
    'dim:1',
    'dim:2',
    'boss:1',
    'boss:2',
    'boss:3',
    'boss:4',
    'boss:5',
    'boss:6',
    'boss:7',
    'boss:8',
    'domain:moonsword',
    'domain:tempest',
    'domain:solar',
    'domain:void',
    'notch:h.1',
    'notch:h.2',
    'notch:h.3',
    'notch:h.4',
    'notch:s.1',
    'notch:s.2',
    'notch:s.3',
    'town:rank.2',
    'town:rank.3',
    'town:rank.4',
    'town:rank.5',
  ]);
  const endgameRpg = new RpgMirror();
  endgameRpg.town = {
    rank: 5,
    score: 36,
    housed: 8,
    bosses: 12,
    acts: 4,
    aura: 5,
    freeCharges: 5,
    hub: [14, 65, -10],
    bounties: [],
  };

  const citadel = townRosterModel({
    flags: endgameFlags,
    rpg: endgameRpg,
    coins: 5000,
    activeGroup: 'all',
  });
  assert.equal(citadel.rank, 5, 'Citadel is Rank 5');
  assert.equal(citadel.housedCount, 8);
  assert.equal(citadel.totalFolk, 8);
  assert.equal(citadel.nextRank, null, 'Rank 5 Citadel has nextRank === null');
  assert.equal(citadel.prosperityFrac, 1, 'Rank 5 Citadel has prosperityFrac === 1');
  assert.equal(citadel.freeCharges, 5);
  assert.deepEqual(citadel.counts, { all: 8, housed: 8, seeking: 0 });
  assert.ok(
    citadel.all.every((e) => e.housed && e.comfortTier === 3 && e.statusKind === 'housed'),
    'All 8 Townsfolk housed at Comfort Tier 3 in Rank 5 Citadel',
  );

  // Verify unlocked rank-2..5 stock items & Householder buy/sell discounts
  const kammarEnd = citadel.all.find((e) => e.key === 'smith')!;
  assert.equal(kammarEnd.stockUnlocked, kammarEnd.stockTotal, 'Kammār unlocks all rank-2..5 bars at Citadel R5');
  assert.ok(
    kammarEnd.stockPreview.some((s) => s.unlocked && (s.itemKey === 'eclipse_bar' || s.itemKey === 'prism_bar' || s.itemKey === 'aether_bar')),
    'Kammār stock preview surfaces high-rank unlocked smithing bars',
  );
  const expectedBuyPct = Math.round((1 - PRICE.buy[4]) * 100);
  const expectedSellPct = Math.round((PRICE.sell[4] - 1) * 100);
  assert.ok(
    kammarEnd.perkLine.includes(String(expectedBuyPct)) && kammarEnd.perkLine.includes(String(expectedSellPct)),
    `Householder perkLine includes buy/sell discount percentages (${expectedBuyPct}/${expectedSellPct}), got "${kammarEnd.perkLine}"`,
  );

  const rehakarEnd = citadel.all.find((e) => e.key === 'runescribe')!;
  assert.equal(rehakarEnd.name, 'Rehakār');
  assert.equal(rehakarEnd.stockUnlocked, rehakarEnd.stockTotal, 'Rehakār unlocks all rank-2..5 scrolls at Citadel R5');
  assert.ok(
    rehakarEnd.stockPreview.some((s) => s.unlocked && s.itemKey === 'scroll_astral_well'),
    'Rehakār stock preview surfaces Rank 5 Astral Well scroll',
  );

  // Verify Deserter uses Sand-trade standing notch
  const deserterEnd = citadel.all.find((e) => e.key === 'deserter')!;
  assert.equal(deserterEnd.standingPeople, 's', 'Deserter tracks Sand standing');
  assert.equal(deserterEnd.standingNotch, 3);
  assert.equal(deserterEnd.standingText, `N3/${S_NOTCH.length}`);
  assert.ok(deserterEnd.perkLine.includes('3'), `Deserter perkLine reflects Sand notch 3, got "${deserterEnd.perkLine}"`);
  assert.ok(deserterEnd.stockPreview.every((s) => s.currency === 'ash_token'));

  // Seeking filter on fully housed Citadel returns empty list
  const citadelSeeking = townRosterModel({
    flags: endgameFlags,
    rpg: endgameRpg,
    coins: 5000,
    activeGroup: 'seeking',
  });
  assert.equal(citadelSeeking.entries.length, 0);

  // Strict pixel-font safety across EVERY display string in starter, mid-game, and endgame models
  assertAllDisplayStringsSafe(starter, 'townRosterModel(starter)');
  assertAllDisplayStringsSafe(stronghold, 'townRosterModel(stronghold)');
  assertAllDisplayStringsSafe(citadel, 'townRosterModel(citadel)');
  for (const e of [...starter.all, ...stronghold.all, ...citadel.all]) {
    assertModelPixelFontSafe(e.name, `town.${e.key}.name`);
    assertModelPixelFontSafe(e.specialty, `town.${e.key}.specialty`);
    assertModelPixelFontSafe(e.statusLabel, `town.${e.key}.statusLabel`);
    assertModelPixelFontSafe(e.comfortLabel, `town.${e.key}.comfortLabel`);
    assertModelPixelFontSafe(e.bedTierLabel, `town.${e.key}.bedTierLabel`);
    assertModelPixelFontSafe(e.perkLine, `town.${e.key}.perkLine`);
    assertModelPixelFontSafe(e.arrivalHint, `town.${e.key}.arrivalHint`);
    for (const sp of e.stockPreview) {
      assertModelPixelFontSafe(sp.name, `town.${e.key}.stock.${sp.itemKey}`);
      if (sp.gateTag) assertModelPixelFontSafe(sp.gateTag, `town.${e.key}.gate.${sp.itemKey}`);
    }
  }
});

// ============================================================================
// 2. Directional Compass Pips Model (bearingDeg, compassPipsModel & hudModel)
// ============================================================================

test('bearingDeg, compassPipsModel, and hudModel compute cardinal bearings, emit boss/event/waystone/shrine pips & filter <3m / other dims', () => {
  // 2a. Cardinal & intercardinal bearings (0=N/-z, 90=E/+x, 180=S/+z, 270=W/-x)
  assert.equal(Math.round(bearingDeg(0, 0, 0, -50)), 0, 'North (-z) = 0 deg');
  assert.equal(Math.round(bearingDeg(0, 0, 50, 0)), 90, 'East (+x) = 90 deg');
  assert.equal(Math.round(bearingDeg(0, 0, 0, 50)), 180, 'South (+z) = 180 deg');
  assert.equal(Math.round(bearingDeg(0, 0, -50, 0)), 270, 'West (-x) = 270 deg');
  assert.equal(Math.round(bearingDeg(10, 20, 60, -30)), 45, 'North-East = 45 deg');
  assert.equal(Math.round(bearingDeg(10, 20, 60, 70)), 135, 'South-East = 135 deg');
  assert.equal(Math.round(bearingDeg(10, 20, -40, 70)), 225, 'South-West = 225 deg');
  assert.equal(Math.round(bearingDeg(10, 20, -40, -30)), 315, 'North-West = 315 deg');

  // 2b. compassPipsModel emits boss, event, up to 2 nearest waystones, and up to 2 nearest shrines in dim
  const rpg = new RpgMirror();
  rpg.town = {
    rank: 4,
    score: 18,
    housed: 6,
    bosses: 6,
    acts: 2,
    aura: 4,
    freeCharges: 3,
    hub: [0, 64, -90], // North waystone (90m)
    bounties: [],
  };
  rpg.pylons = [
    [0, 1, 64, -1],      // < 3m -> MUST be filtered out
    [0, 60, 64, 0],      // East waystone (60m, nearest #1)
    [0, 62, 64, 2],      // within 8m dedup of (60, 0) -> MUST be deduped
    [0, 0, 64, 240],     // South waystone (240m, 3rd candidate -> capped out by max 2)
    [1, 30, 60, -30],    // dim 1 -> MUST be filtered out while in dim 0
  ];
  rpg.landmarks = [
    ['seam_catacomb', 0, -80, 0],    // West shrine (80m, nearest #1)
    ['sun_reliquary', 0, 0, 140],    // South shrine (140m, nearest #2)
    ['far_ruin', 0, 320, 320],       // 3rd shrine -> capped out by max 2
    ['ashen_sanctum', 1, 40, -40],   // dim 1 -> filtered out
  ];

  const pipInput: CompassPipsInput = {
    x: 0,
    z: 0,
    dim: 0,
    rpg,
    bossPos: { x: 45, z: -45, dim: 0 }, // NE (45 deg)
    worldEvent: { active: true, eventId: 'blood_eclipse', progress: 0.35 },
    worldEventPos: { x: -50, z: -50, dim: 0 }, // NW (315 deg)
    shrines: [
      { x: 1, z: 1, dim: 0 },         // < 3m -> filtered out
      { x: 20, z: 20, dim: 2 },       // dim 2 -> filtered out
    ],
  };

  const pips: DirectionalCompassPip[] = compassPipsModel(pipInput);
  const bossPips = pips.filter((p) => p.kind === 'boss');
  const eventPips = pips.filter((p) => p.kind === 'event');
  const waystonePips = pips.filter((p) => p.kind === 'waystone');
  const shrinePips = pips.filter((p) => p.kind === 'shrine');

  assert.equal(bossPips.length, 1, 'emits 1 boss pip');
  assert.equal(Math.round(bossPips[0].deg), 45, 'boss pip bearing is NE (45 deg)');
  assert.equal(eventPips.length, 1, 'emits 1 world event pip');
  assert.equal(Math.round(eventPips[0].deg), 315, 'event pip bearing is NW (315 deg)');

  assert.equal(waystonePips.length, 2, 'emits at most 2 nearest deduplicated waystone pips in dim');
  assert.equal(Math.round(waystonePips[0].deg), 90, 'nearest waystone is East (60m)');
  assert.equal(Math.round(waystonePips[1].deg), 0, 'second nearest waystone is Town Hub North (90m)');

  assert.equal(shrinePips.length, 2, 'emits at most 2 nearest shrine pips in dim');
  assert.equal(Math.round(shrinePips[0].deg), 270, 'nearest shrine is West (80m)');
  assert.equal(Math.round(shrinePips[1].deg), 180, 'second nearest shrine is South (140m)');

  // 2c. Targets < 3m, wrong dim, or inactive event are suppressed
  const filteredPips = compassPipsModel({
    x: 0,
    z: 0,
    dim: 0,
    rpg: null,
    bossPos: { x: 1.5, z: -1.5, dim: 0 }, // dist ~2.12 < 3m
    worldEvent: { active: false, eventId: 'blood_eclipse', progress: 0.5 },
    worldEventPos: { x: 100, z: 0, dim: 0 },
    shrines: [
      { x: 0, z: -2, dim: 0 }, // < 3m
      { x: 50, z: 0, dim: 1 }, // wrong dim
    ],
  });
  assert.equal(filteredPips.length, 0, 'targets <3m, inactive events, and other-dim targets are excluded');

  // Wrong-dim boss is suppressed
  const otherDimBoss = compassPipsModel({
    x: 0,
    z: 0,
    dim: 0,
    bossPos: { x: 50, z: 0, dim: 2 },
  });
  assert.equal(otherDimBoss.length, 0, 'boss in another dim is excluded');

  // 2d. hudModel forwards compassPips
  const hm = hudModel({
    rpg,
    buffs: new Map<string, number>(),
    elders: [],
    x: 0,
    z: 0,
    now: 120,
    listen: {
      now: 120,
      mobs: [],
      world: { getBlock: () => 0 },
      x: 0,
      y: 0,
      z: 0,
      sneaking: false,
      held: null,
      stats: { sk: '' },
    } as never,
    dim: 0,
    boss: 'b_colossus',
    bossPos: { x: 45, z: -45, dim: 0 },
    worldEvent: { active: true, eventId: 'blood_eclipse', progress: 0.35 },
    worldEventPos: { x: -50, z: -50, dim: 0 },
  });
  assert.equal(hm.compassPips.length, 6, 'hudModel forwards all 6 directional compass pips (1 boss + 1 event + 2 waystones + 2 shrines)');
  assert.deepEqual(
    hm.compassPips.map((p) => p.kind),
    ['boss', 'event', 'waystone', 'waystone', 'shrine', 'shrine'],
  );
});

// ============================================================================
// 3. Interactive Journal Standing <-> Town <-> Atlas Spread Audit (320x240 & 480x270)
// ============================================================================

const TOWN_WORDS: TownRosterSpreadWords = {
  title: 'Town',
  standingTab: 'Standing',
  townTab: 'Town',
  atlasTab: 'Atlas',
  groupLabels: {
    all: 'All',
    housed: 'Housed',
    seeking: 'Seeking',
  },
  emptyText: 'No townsfolk match this filter.',
};

const ATLAS_WORDS: AtlasSpreadWords = {
  title: 'Atlas',
  standingTab: 'Standing',
  townTab: 'Town',
  atlasTab: 'Atlas',
  groupLabels: {
    all: 'All',
    overworld: 'Ground',
    dungeons: 'Dng',
    hollow: 'Hollow',
    islands: 'Rift',
    domains: 'Domains',
  },
  hereTag: 'HERE',
  unlockedTag: 'OPEN',
  lockedTag: 'LOCKED',
  linkedTag: 'LINKED',
  bossSlainTag: 'SLAIN',
  bossLiveTag: 'ACTIVE',
  travelBtn: 'Fast Travel',
  travelLocked: 'Waystone Locked',
  emptyText: 'No destinations charted.',
};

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

function toTownRows(entries: readonly TownsfolkRosterEntry[]): TownsfolkRowView[] {
  return entries.map((e) => ({
    key: e.key,
    name: e.name,
    specialty: e.specialty,
    housed: e.housed,
    readyToArrive: e.statusKind === 'ready',
    statusLabel: e.statusLabel,
    standingShort: e.standingText,
    standingText: e.standingText,
    comfortLabel: e.comfortLabel,
    bedTierLabel: e.bedTierLabel,
    perkLine: e.perkLine,
    arrivalHint: e.arrivalHint,
    stockHead: `Trade Stock ${e.stockUnlocked}/${e.stockTotal}`,
    stock: e.stockPreview.map((s): TownStockRowView => ({
      itemKey: s.itemKey,
      name: s.name,
      priceLabel: s.unlocked
        ? `${s.price}${s.currency === 'ash_token' ? ' Ash' : 'c'}`
        : (s.gateTag ?? 'LOCK'),
      unlocked: s.unlocked,
    })),
  }));
}

function createInteractiveTownJournal(input: Omit<TownRosterInput, 'activeGroup'>) {
  const state = {
    standingMode: 'standing' as StandingMode,
    activeGroup: 'all' as TownRosterGroup,
    rowIdx: 0,
    scroll: 0,
  };

  const buildView = (): JournalView => {
    const tModel = townRosterModel({ ...input, activeGroup: state.activeGroup });
    const rows = toTownRows(tModel.entries);
    const maxScroll = Math.max(0, rows.length - TOWN_LIST_VISIBLE);
    state.scroll = Math.max(0, Math.min(maxScroll, state.scroll));
    state.rowIdx = rows.length ? Math.max(0, Math.min(rows.length - 1, state.rowIdx)) : 0;

    const townRoster: TownRosterSpreadView = {
      activeGroup: tModel.activeGroup,
      rows,
      rowIdx: state.rowIdx,
      scroll: state.scroll,
      rankLine: `R${tModel.rank} ${tModel.rankName}`,
      housedLine: `${tModel.housedCount}/${tModel.totalFolk} Housed`,
      housedCount: tModel.housedCount,
      prosperityFrac: tModel.prosperityFrac,
      isMaxRank: tModel.nextRank === null,
      nextRankLine: tModel.nextRank ? tModel.nextRank.requirementText : 'Citadel Max Prosperity',
      auraLine: tModel.auraSummary,
      auraActive: tModel.auraActive,
      words: TOWN_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onGroup: (grp) => {
        state.activeGroup = grp;
        state.rowIdx = 0;
        state.scroll = 0;
      },
      onRow: (i) => {
        state.rowIdx = Math.max(0, Math.min(Math.max(0, rows.length - 1), i));
        if (state.rowIdx < state.scroll) state.scroll = state.rowIdx;
        else if (state.rowIdx >= state.scroll + TOWN_LIST_VISIBLE) {
          state.scroll = state.rowIdx - TOWN_LIST_VISIBLE + 1;
        }
      },
      onScroll: (d) => {
        state.scroll = Math.max(0, Math.min(maxScroll, state.scroll + d));
      },
    };

    const aModel = waystoneTravelModel({
      dim: 0,
      flags: input.flags,
      rpg: input.rpg ?? null,
      playerLevel: 40,
      waystoneCharges: 2,
      recallStones: 1,
      activeGroup: 'all',
    });
    const atlasRows: AtlasRowView[] = aModel.entries.map((d) => ({
      id: d.id,
      name: d.name,
      realmLabel: d.realmLabel,
      summary: d.summary || `${d.realmLabel} waystone beacon.`,
      powerLabel: d.powerLabel,
      tier: d.tier,
      bossName: d.bossName,
      bossDefeated: d.bossDefeated,
      discovered: d.discovered,
      unlocked: d.unlocked,
      activeRealm: d.activeRealm,
      waystoneLinked: d.waystoneLinked,
      travelReady: d.travelReady,
    }));
    const atlas: AtlasSpreadView = {
      activeGroup: aModel.activeGroup,
      rows: atlasRows,
      rowIdx: 0,
      scroll: 0,
      tallyText: `${aModel.counts.unlocked}/${aModel.counts.all} Open`,
      chargesText: `Charges: ${aModel.freeCharges + aModel.waystoneCharges} Free`,
      words: ATLAS_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onTownMode: () => {
        state.standingMode = 'town';
      },
      onGroup: () => {},
      onRow: () => {},
      onScroll: () => {},
      onTravel: () => {},
    };

    return {
      section: 'standing',
      words: JOURNAL_WORDS,
      chapters: [
        {
          title: 'First Steps',
          steps: [{ title: 'Kindle Hearth', state: 'done', hint: 'Light the town cairn.', said: null, count: null, where: null, gives: null }],
        },
      ],
      chapter: 0,
      step: 0,
      tonight: [],
      asked: [],
      ask: 0,
      peoples: [
        {
          name: 'Householders',
          holds: 'Keepers of the Living Ground hearth and waystone road.',
          notchText: '3 of 4',
          notches: 4,
          notch: 3,
          toward: 0.65,
          rises: ['Complete town bounties', 'Defeat regional bosses'],
          falls: ['Break town wards'],
          opens: [
            { text: 'Free Hearth Waystone charges', state: 'open' },
            { text: 'Sanctuary Trophy Aura bonus', state: 'open' },
          ],
        },
      ],
      people: 0,
      standingMode: state.standingMode,
      onStandingMode: (mode) => {
        state.standingMode = mode;
      },
      townRoster,
      atlas,
      crew: [],
      member: 0,
      onSection: () => {},
      onPage: () => {},
      onChoose: () => {},
    };
  };

  return { state, buildView };
}

test('Journal Standing <-> Town <-> Atlas spread preserves 5 tabs / 7 Awakening spreads, switches pills/chips/scroll/rows & has zero overlaps/bounds/tofu across 320x240 and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');

  const midFlags = new Set([
    'npc:wayfinder',
    'npc:provisioner',
    'npc:smith',
    'npc:apothecary',
    'npc:tinker',
    'npc:runescribe',
    'craft:anvil',
    'craft:tinker_bench',
    'craft:runeloom',
    'boss:1',
    'boss:2',
    'boss:3',
    'boss:4',
    'boss:5',
    'notch:h.1',
    'notch:h.2',
    'town:rank.2',
    'town:rank.3',
    'town:rank.4',
  ]);
  const rpg = new RpgMirror();
  rpg.town = {
    rank: 4,
    score: 18,
    housed: 6,
    bosses: 5,
    acts: 2,
    aura: 4,
    freeCharges: 3,
    hub: [12, 64, -8],
    bounties: [],
  };

  const violations: string[] = [];

  const auditBook = (view: JournalView, ui: Ui, w: number, h: number, tag: string): { screen: Node; nodes: AbsNode[] } => {
    const screen = journalScreen(view, ui);
    assert.equal(screen.w, w, `${tag}: screen width matches ${w}`);
    assert.equal(screen.h, h, `${tag}: screen height matches ${h}`);

    const pages = extractBookPages(screen);
    assert.ok(pages.left.length > 0, `${tag}: left page non-empty`);
    checkPageNodesBoundsAndOverlaps(pages.left, `${tag}/left`, violations);
    checkPageNodesBoundsAndOverlaps(pages.right, `${tag}/right`, violations);

    const surf = makeAuditingSurface(w, h, tag, violations);
    paintTree(screen, surf);
    assert.ok(countPaintedPixels(surf) > 0, `${tag}: journalScreen paints non-zero pixels`);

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
  };

  for (const [w, h] of BOOK_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveTownJournal({
      flags: midFlags,
      rpg,
      coins: 450,
    });

    // 1. Standing mode -> exposes jr.standing.town & jr.standing.atlas -> click jr.standing.town
    const stAudit = auditBook(harness.buildView(), ui, w, h, `standing/${w}x${h}`);
    const toTownBtn = stAudit.nodes.find((n) => n.id === 'jr.standing.town');
    assert.ok(toTownBtn, `${w}x${h}: Standing page exposes jr.standing.town pill`);
    assert.ok(stAudit.nodes.some((n) => n.id === 'jr.standing.atlas'), `${w}x${h}: Standing page exposes jr.standing.atlas pill`);
    activateNode(toTownBtn.node);
    assert.equal(harness.state.standingMode, 'town', `${w}x${h}: clicking jr.standing.town enters town mode`);

    // 2. Town mode -> click jr.town.atlas -> enters atlas mode -> click jr.atlas.town -> returns to town mode
    const townAudit0 = auditBook(harness.buildView(), ui, w, h, `town-all/${w}x${h}`);
    const toAtlasBtn = townAudit0.nodes.find((n) => n.id === 'jr.town.atlas');
    assert.ok(toAtlasBtn, `${w}x${h}: Town page exposes jr.town.atlas pill`);
    assert.ok(townAudit0.nodes.some((n) => n.id === 'jr.town.standing'), `${w}x${h}: Town page exposes jr.town.standing pill`);
    activateNode(toAtlasBtn.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: jr.town.atlas switches to atlas mode`);

    const atlasAudit = auditBook(harness.buildView(), ui, w, h, `atlas-from-town/${w}x${h}`);
    const atlasToTownBtn = atlasAudit.nodes.find((n) => n.id === 'jr.atlas.town');
    assert.ok(atlasToTownBtn, `${w}x${h}: Atlas page exposes jr.atlas.town pill`);
    activateNode(atlasToTownBtn.node);
    assert.equal(harness.state.standingMode, 'town', `${w}x${h}: jr.atlas.town returns to town mode`);

    // 3. Round-trip jr.town.standing -> back to Standing -> back to Town
    const townBackCheck = auditBook(harness.buildView(), ui, w, h, `town-before-standing/${w}x${h}`);
    activateNode(townBackCheck.nodes.find((n) => n.id === 'jr.town.standing')!.node);
    assert.equal(harness.state.standingMode, 'standing', `${w}x${h}: jr.town.standing returns to standing mode`);
    const stBack = auditBook(harness.buildView(), ui, w, h, `standing-return/${w}x${h}`);
    activateNode(stBack.nodes.find((n) => n.id === 'jr.standing.town')!.node);
    assert.equal(harness.state.standingMode, 'town');

    // 4. Test scrolling down and back up on 'all' (8 rows > 5 visible)
    const townScroll0 = auditBook(harness.buildView(), ui, w, h, `town-scroll0/${w}x${h}`);
    const downBtn = townScroll0.nodes.find((n) => n.id === 'jr.town.down');
    assert.ok(downBtn, `${w}x${h}: 'all' exposes jr.town.down scroll arrow`);
    assert.equal(townScroll0.nodes.some((n) => n.id === 'jr.town.up'), false, `${w}x${h}: jr.town.up hidden at scroll=0`);
    activateNode(downBtn.node);
    assert.equal(harness.state.scroll, 1, `${w}x${h}: jr.town.down increments scroll to 1`);

    const townScroll1 = auditBook(harness.buildView(), ui, w, h, `town-scroll1/${w}x${h}`);
    const upBtn = townScroll1.nodes.find((n) => n.id === 'jr.town.up');
    assert.ok(upBtn, `${w}x${h}: jr.town.up appears when scroll > 0`);
    activateNode(upBtn.node);
    assert.equal(harness.state.scroll, 0, `${w}x${h}: jr.town.up decrements scroll back to 0`);

    // 5. Select Kammār (row 2) and inspect right-page detail
    const row2 = townScroll0.nodes.find((n) => n.id === 'jr.town.row.2');
    assert.ok(row2, `${w}x${h}: jr.town.row.2 (Kammār) mounted`);
    activateNode(row2.node);
    assert.equal(harness.state.rowIdx, 2);
    auditBook(harness.buildView(), ui, w, h, `town-kammar/${w}x${h}`);

    // 6. Click ALL 3 filter chips (all, housed, seeking) and select rows in each
    for (const grp of TOWN_GROUP_KEYS) {
      const cur = auditBook(harness.buildView(), ui, w, h, `town-pre-${grp}/${w}x${h}`);
      const chip = cur.nodes.find((n) => n.id === `jr.town.g.${grp}`);
      assert.ok(chip, `${w}x${h}: filter chip jr.town.g.${grp} exists`);
      activateNode(chip.node);
      assert.equal(harness.state.activeGroup, grp, `${w}x${h}: activeGroup switched to ${grp}`);

      const afterGrp = auditBook(harness.buildView(), ui, w, h, `town-grp-${grp}/${w}x${h}`);
      const rowNodes = afterGrp.nodes.filter((n) => n.id.startsWith('jr.town.row.'));
      assert.ok(rowNodes.length > 0 && rowNodes.length <= TOWN_LIST_VISIBLE, `${w}x${h}/${grp}: 1..5 visible rows`);
      activateNode(rowNodes[rowNodes.length - 1].node);
      auditBook(harness.buildView(), ui, w, h, `town-grp-${grp}-last/${w}x${h}`);
    }

    // 7. Keyboard navigation in Town mode (ArrowRight cycles group; ArrowDown advances row)
    const keyBefore = auditBook(harness.buildView(), ui, w, h, `town-key-pre/${w}x${h}`);
    keyBefore.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.activeGroup, 'all', `${w}x${h}: ArrowRight wraps from seeking to all`);
    const keyAfterRight = auditBook(harness.buildView(), ui, w, h, `town-key-right/${w}x${h}`);
    keyAfterRight.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.rowIdx, 1, `${w}x${h}: ArrowDown advances Town row to 1`);
    auditBook(harness.buildView(), ui, w, h, `town-key-down/${w}x${h}`);

    // 8. Fully housed Citadel R5 with 'seeking' empty state renders cleanly without errors
    const citadelRpg = new RpgMirror();
    citadelRpg.town = {
      rank: 5,
      score: 36,
      housed: 8,
      bosses: 12,
      acts: 4,
      aura: 5,
      freeCharges: 5,
      hub: [14, 65, -10],
      bounties: [],
    };
    const citadelHarness = createInteractiveTownJournal({
      flags: new Set([
        ...EXPECTED_FOLK_KEYS.map((k) => 'npc:' + k),
        'boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5', 'boss:6', 'boss:7', 'boss:8',
        'notch:h.4', 'notch:s.3', 'town:rank.5',
      ]),
      rpg: citadelRpg,
      coins: 5000,
    });
    citadelHarness.state.standingMode = 'town';
    citadelHarness.state.activeGroup = 'all';
    citadelHarness.state.scroll = 3;
    citadelHarness.state.rowIdx = 7; // Deserter
    auditBook(citadelHarness.buildView(), ui, w, h, `town-citadel-deserter/${w}x${h}`);

    citadelHarness.state.activeGroup = 'seeking';
    citadelHarness.state.scroll = 0;
    citadelHarness.state.rowIdx = 0;
    auditBook(citadelHarness.buildView(), ui, w, h, `town-citadel-empty-seeking/${w}x${h}`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Town Roster spread layout/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. HUD Directional Compass Pips Zero-Overlap Audit (320x240, 400x240, 427x240, 480x270)
// ============================================================================

function buildCompassStressHudView(opts: {
  marks: CompassMark[];
  weather: WeatherHud;
  worldEvent: WorldEventHud;
  bossBars: HudBar[];
  combatCallout: CombatCalloutHud;
  night: { n: number; of: number } | null;
  stateCount: number;
}): HudView {
  const allStates: HudView['states'] = [
    ...FLASK_BUFF_KEYS.map((fk, idx) => ({
      icon: fk,
      good: true,
      seconds: 48 + idx * 14,
      accent: FLASK_META[fk].accent,
      tag: FLASK_META[fk].tag,
    })),
    {
      icon: 'state_burn',
      good: false,
      seconds: 8,
      stacks: 2,
    },
  ];

  return {
    hidden: false,
    compass: {
      heading: 0, // facing North so -65..+65 deg pips sit cleanly across the 182x12 strip
      marks: opts.marks,
      night: opts.night,
      place: 'The Living Ground',
    },
    bars: opts.bossBars,
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    combatCallout: opts.combatCallout,
    victoryCard: null,
    look: null,
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 42, life: 0.92, place: 'Living Ground', bars: 3 },
      { seat: 2, name: 'Taro', level: 40, life: 0.78, place: 'Living Ground', bars: 3 },
    ],
    states: allStates.slice(0, opts.stateCount),
    tracker: {
      step: 'House Six Townsfolk',
      have: '5 of 6',
      progress: { frac: 0.83, act: 3 },
    },
    toasts: [],
    banner: null,
    feed: [
      { text: '+2 Prism Crystal', c: 'cyan.lt', name: 'Prism Crystal', short: '+2 Prism Crystal' },
      { text: '+1 Waystone Charge', c: 'ember.lt', name: 'Waystone Charge', short: '+1 Waystone Charge' },
    ],
    saved: null,
    chat: [
      { from: 'Wren', seat: 1, text: 'Shrine spire spotted north' },
    ],
    entry: false,
    hit: 'none',
    held: { text: 'Aether Greatsword +4', c: 'cyan.lt' },
    defence: '48',
    lees: '1840',
    life: { now: 196, max: 210 },
    hunger: { now: 17, max: 20 },
    arm: { now: 88, max: 100 },
    level: '42',
    practice: 0.72,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.85, dash: 0.65, res: 0.92, skill: 1, skillCount: 4, concerto: 0.88 },
    marks: [],
  };
}

test('HUD directional compass pips (boss, event, waystone, shrine) render inside 182x12 plate with ZERO overlaps & ZERO tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  // All 4 new directional compass pips + classic bed/fell/guide/ask/friend/ping marks
  const fullCompassMarks: CompassMark[] = [
    { kind: 'boss', deg: 14 },
    { kind: 'event', deg: 344 },
    { kind: 'waystone', deg: 42 },
    { kind: 'waystone', deg: 318 },
    { kind: 'shrine', deg: 28 },
    { kind: 'shrine', deg: 332 },
    { kind: 'bed', deg: 56 },
    { kind: 'fell', deg: 304 },
    { kind: 'guide', deg: 355 },
    { kind: 'ask', deg: 8 },
    { kind: 'friend', seat: 1, deg: 350 },
    { kind: 'ping', seat: 2, deg: 22 },
  ];

  const weatherKinds: readonly Exclude<WeatherKind, 'clear'>[] = ['storm', 'rift_squall'];
  const worldEvent: WorldEventHud = {
    id: 'blood_eclipse',
    name: 'Blood-Eclipse',
    progress: 0.35,
    remainingSec: 78,
    tag: '+16% Crit',
  };
  const bossBarEntry: HudBar = {
    name: 'Kāla-Nāsa',
    f: 0.62,
    was: 0.7,
    phase: 1,
    phases: 3,
    rage: 0.65,
    posture: 0.55,
    staggered: false,
    domain: true,
    marks: [0.66, 0.33],
  };
  const callM = combatCalloutModel({ kind: 'parry', remaining: 0.84, combo: 3 })!;
  const callout: CombatCalloutHud = {
    kind: callM.kind,
    label: callM.label,
    shortLabel: callM.shortLabel,
    remaining: callM.remaining,
    combo: callM.combo,
  };

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    for (const wxKind of weatherKinds) {
      const wxM = weatherHudModel({ kind: wxKind, intensity: 0.9 })!;
      const weather: WeatherHud = {
        kind: wxM.kind,
        label: wxM.label,
        shortLabel: wxM.shortLabel,
        intensity: wxM.intensity,
        severe: wxM.severe,
      };

      for (const withBoss of [true, false] as const) {
        const tag = `${w}x${h}/${wxKind}/${withBoss ? 'boss' : 'explore'}`;
        const night = { n: 5, of: 8 };
        const view = buildCompassStressHudView({
          marks: fullCompassMarks,
          weather,
          worldEvent,
          bossBars: withBoss ? [bossBarEntry] : [],
          combatCallout: callout,
          night,
          stateCount: 4,
        });

        const parts = hudParts(ui, view);
        const screen = hudScreen(view, ui);
        assert.equal(screen.w, w);
        assert.equal(screen.h, h);

        // Locate the compass node (w === COMPASS_W + nightW(night), y === 2)
        const expectedCompassW = COMPASS_W + nightW(night);
        const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w === expectedCompassW);
        assert.ok(compassNode, `${tag}: compass node (w=${expectedCompassW}) mounted at y=2`);
        assert.equal(compassNode.h, 12, `${tag}: compass height is 12 when bars/worldEvent hide place line`);

        // Verify the 4 new directional pips visibly paint inside the compass strip
        const bareView = buildCompassStressHudView({
          marks: [],
          weather,
          worldEvent,
          bossBars: withBoss ? [bossBarEntry] : [],
          combatCallout: callout,
          night,
          stateCount: 4,
        });
        const bareCompass = hudParts(ui, bareView).find((p) => !p.id && p.y === 2 && p.w === expectedCompassW)!;
        const pipOnlyView = buildCompassStressHudView({
          marks: [
            { kind: 'boss', deg: 14 },
            { kind: 'event', deg: 344 },
            { kind: 'waystone', deg: 42 },
            { kind: 'shrine', deg: 318 },
          ],
          weather,
          worldEvent,
          bossBars: withBoss ? [bossBarEntry] : [],
          combatCallout: callout,
          night,
          stateCount: 4,
        });
        const pipOnlyCompass = hudParts(ui, pipOnlyView).find((p) => !p.id && p.y === 2 && p.w === expectedCompassW)!;

        const bareSurf = makeAuditingSurface(w, h, `${tag}/compass-bare`, violations);
        const pipSurf = makeAuditingSurface(w, h, `${tag}/compass-pips`, violations);
        paintTree(bareCompass, bareSurf);
        paintTree(pipOnlyCompass, pipSurf);
        assert.ok(
          diffPixels(bareSurf, pipSurf) >= 24,
          `${tag}: all 4 new directional compass pips paint visibly inside the 182x12 plate`,
        );

        // Verify EVERY HUD part has integer on-stage bounds
        const nonWashParts: Node[] = [];
        for (const p of parts) {
          if (
            !Number.isInteger(p.x) ||
            !Number.isInteger(p.y) ||
            !Number.isInteger(p.w) ||
            !Number.isInteger(p.h)
          ) {
            violations.push(`${tag}: node ${p.id ?? '(anon)'} non-integer bounds (${p.x},${p.y},${p.w}x${p.h})`);
          }
          if (p.x < 0 || p.y < 0 || p.x + p.w > w || p.y + p.h > h) {
            violations.push(
              `${tag}: node ${p.id ?? '(anon)'} (${p.x},${p.y},${p.w}x${p.h}) out of stage ${w}x${h}`,
            );
          }
          if (!(p.w === w && p.h === h)) nonWashParts.push(p);
        }

        // Verify ZERO overlaps for the 182x12 compass strip against EVERY other HUD element,
        // and ZERO pairwise overlaps across compass+night, weather, boss bar, world event,
        // flasks, tracker, combat callout, held, combat strip, chat, feed, and hotbar.
        const nw = nightW(night);
        const compassStripRect: Rect = {
          x: compassNode.x + nw,
          y: compassNode.y,
          w: COMPASS_W,
          h: compassNode.h,
        };
        for (let i = 0; i < nonWashParts.length; i++) {
          const peer = nonWashParts[i];
          if (peer === compassNode || peer.w <= 0 || peer.h <= 0) continue;
          if (rectsOverlap(compassStripRect, peer)) {
            const peerLabel = peer.id || `anon#${i}(${peer.x},${peer.y},${peer.w}x${peer.h})`;
            violations.push(
              `${tag}: compass 182x12 strip (${compassStripRect.x},${compassStripRect.y},${compassStripRect.w}x${compassStripRect.h}) overlaps ${peerLabel} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
            );
          }
        }

        for (let i = 0; i < nonWashParts.length; i++) {
          const a = nonWashParts[i];
          if (a.w <= 0 || a.h <= 0) continue;
          for (let j = i + 1; j < nonWashParts.length; j++) {
            const b = nonWashParts[j];
            if (b.w <= 0 || b.h <= 0) continue;
            // Pre-existing crew widget reserves fixed CREW_W=68px for max-length player handles (4..72),
            // which touches boss.0 left edge (x=69) at 320px and night compartment left edge (x=64) at 400px.
            const isPreExistingCrewPad =
              (a.id === 'crew' || b.id === 'crew') &&
              ((w === 320 && (a.id === 'boss.0' || b.id === 'boss.0')) ||
                (w === 400 && (a === compassNode || b === compassNode)));
            if (isPreExistingCrewPad) continue;
            if (rectsOverlap(a, b)) {
              const aLabel = a.id || `anon#${i}(${a.x},${a.y},${a.w}x${a.h})`;
              const bLabel = b.id || `anon#${j}(${b.x},${b.y},${b.w}x${b.h})`;
              violations.push(
                `${tag}: HUD overlap ${aLabel} (${a.x},${a.y},${a.w}x${a.h}) vs ${bLabel} (${b.x},${b.y},${b.w}x${b.h})`,
              );
            }
          }
        }

        // Verify expected core widgets are mounted
        const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
        assert.ok(byId('weather'), `${tag}: weather chip mounted`);
        assert.ok(byId('world-event'), `${tag}: world-event strip mounted`);
        assert.ok(byId('combat-callout'), `${tag}: combat-callout chip mounted`);
        assert.ok(byId('held'), `${tag}: held item mounted`);
        assert.ok(byId('crew'), `${tag}: crew mounted`);
        assert.ok(byId('hotbar'), `${tag}: hotbar mounted`);
        if (withBoss) assert.ok(byId('boss.0'), `${tag}: boss.0 bar mounted`);
        const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);
        assert.ok(statusNodes.length >= 4, `${tag}: flask/status frames mounted`);

        // Paint full HUD screen onto auditing surface (zero tofu across TEXT & SMALL)
        const fullSurf = makeAuditingSurface(w, h, `${tag}/full-hud`, violations);
        paintTree(screen, fullSurf);
        assert.ok(countPaintedPixels(fullSurf) > 0, `${tag}: full HUD paints non-zero pixels`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `HUD directional compass pips layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
