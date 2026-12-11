// Milestone C20 QA Tests:
// 1. shrineBlessingsModel Pure Model & Store Verification (all 4 elemental wayshrines: sunfire,
//    tideglass, gale, starfall; alias normalization; dormant 0/4, partial active via buffs Map/Record,
//    activeShrines durations/booleans/aliases, flag activation, and full 4/4 active state;
//    formatShrineDuration; custom onTrackShrine & store helpers trackWayshrine/getShrinePortalGuideState/
//    getShrinePortalGuideRev/resetShrinePortalGuideState; strict pixel-font safety: ASCII + Ā ā ī ū,
//    zero ś/#/°/…/·/emoji/tofu).
// 2. realmPortalsModel Pure Model & Progression Verification (all 4 monumental dimensional portals:
//    hollow_caldera, skyrift_citadel, crucible_trial, nightlord_rift; alias normalization; starter
//    0/4 sealed, midgame 2/4 attuned via dim:1/dim:2/boss:4, endgame 4/4 attuned via
//    trial_grade:*/domain:domain_void/boss:8 + explicit attunedPortals override; custom & store-backed
//    focusRealmPortal; recommended GP values 180/380/520/820; strict pixel-font safety).
// 3. Interactive Journal Atlas <-> Shrines/Gates Spread Audit across 320x240, 400x240, 427x240, 480x270:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' 4-pill header
//    (jr.atlas.standing/town/atlas/shrines) -> standingMode: 'shrines' (sh.mode.*), header nodes
//    (sh.left.head, sh.right.head), all 4 wayshrine cards (sh.card.*), all 4 portal cards (sh.portal.*),
//    clicking every card, keyboard nav (1..4, ArrowLeft/ArrowRight, ArrowUp/ArrowDown), round-trip pills,
//    ZERO overlaps, ZERO bounds violations, ZERO pill/chip ellipsis, and ZERO tofu.
// 4. Endgame (4/4 Active Wayshrines with timers + 4/4 Attuned Portals) & Starter (1/4 Active + 3 Dormant
//    + 0/4 Sealed Portals) Audit across 320x240, 400x240, 427x240, and 480x270.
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
  REALM_PORTAL_KEYS,
  type RealmPortalKey,
  type ShrinesPortalsSpreadView,
  type ShrinesPortalsWords,
  WAYSHRINE_KEYS,
  type WayshrineKey,
  shrinesPortalsPages,
} from '../../src/ui/kit/screens/books/shrines';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  REALM_PORTAL_IDS,
  type RealmPortalId,
  type RealmPortalsModel,
  type ShrineBlessingsModel,
  WAYSHRINE_IDS,
  type WayshrineId,
  focusRealmPortal,
  formatShrineDuration,
  getShrinePortalGuideRev,
  getShrinePortalGuideState,
  normalizeRealmPortalId,
  normalizeWayshrineId,
  realmPortalsModel,
  resetShrinePortalGuideState,
  shrineBlessingsModel,
  trackWayshrine,
} from '../../src/ui/models/shrinePortalGuide';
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
 * Strict pixel-font safety check for Wayshrine & Realm Portal Guide display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertShrinePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'trackedShrineId',
  'focusedPortalId',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertShrinePixelFontSafe(value, path, TEXT);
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
  'jr.atlas.shrines',
  'jr.atlas.g.',
  'sh.mode.',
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('sh.'))) {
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
// 1. shrineBlessingsModel Pure Model & Store Verification
// ============================================================================

test('shrineBlessingsModel covers all 4 wayshrines, alias normalization, dormant/partial/flag/4-of-4 states, durations, callbacks/store helpers, and strict pixel-font safety', () => {
  resetShrinePortalGuideState();

  assert.deepEqual([...WAYSHRINE_IDS], ['sunfire', 'tideglass', 'gale', 'starfall']);
  assert.deepEqual([...WAYSHRINE_KEYS], [...WAYSHRINE_IDS]);

  // 1a. Alias normalization (normalizeWayshrineId)
  const shrineAliases: readonly [string | null | undefined, WayshrineId | null][] = [
    ['sunfire', 'sunfire'],
    ['sunfire_wayshrine', 'sunfire'],
    ['solar', 'sunfire'],
    ['sun', 'sunfire'],
    ['  SUNFIRE  ', 'sunfire'],
    ['tideglass', 'tideglass'],
    ['tideglass_wayshrine', 'tideglass'],
    ['tidal', 'tideglass'],
    ['tide', 'tideglass'],
    ['gale', 'gale'],
    ['gale_wayshrine', 'gale'],
    ['tempest', 'gale'],
    ['wind', 'gale'],
    ['starfall', 'starfall'],
    ['starfall_wayshrine', 'starfall'],
    ['astral', 'starfall'],
    ['star', 'starfall'],
    ['', null],
    ['   ', null],
    ['unknown_shrine', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of shrineAliases) {
    assert.equal(normalizeWayshrineId(raw), expected, `normalizeWayshrineId(${JSON.stringify(raw)})`);
  }

  // 1b. Duration formatting (formatShrineDuration)
  assert.equal(formatShrineDuration(0), '');
  assert.equal(formatShrineDuration(-15), '');
  assert.equal(formatShrineDuration(Number.NaN), '');
  assert.equal(formatShrineDuration(Number.POSITIVE_INFINITY), '');
  assert.equal(formatShrineDuration(5), '0:05');
  assert.equal(formatShrineDuration(45), '0:45');
  assert.equal(formatShrineDuration(60), '1:00');
  assert.equal(formatShrineDuration(135), '2:15');
  assert.equal(formatShrineDuration(180), '3:00');
  assert.equal(formatShrineDuration(185.9), '3:05');

  // 1c. Dormant (0/4) default state
  const dormant: ShrineBlessingsModel = shrineBlessingsModel();
  assert.equal(dormant.activeCount, 0);
  assert.equal(dormant.totalCount, 4);
  assert.equal(dormant.shrines.length, 4);
  assert.equal(dormant.tallyText, tx('ui.books:sh_active_tally', { n: 0 }) || '0/4 Active');
  assert.equal(dormant.trackedShrineId, null);
  for (const s of dormant.shrines) {
    assert.equal(s.active, false);
    assert.equal(s.remainingSec, 0);
    assert.equal(s.durationText, '');
    assert.equal(s.statusLabel, tx('ui.books:sh_dormant') || 'Dormant');
    assert.equal(s.tracked, false);
    assert.equal(s.trackLabel, tx('ui.books:sh_track') || 'Track');
    assert.equal(s.defaultDurationSec, 180);
  }
  assertAllDisplayStringsSafe(dormant, 'shrineBlessingsModel(dormant)');

  // 1d. Partial active via buffs Map (prefixed & suffixed keys)
  const buffMap = new Map<string, number>([
    ['shrine_sunfire', 135],
    ['tidal_boon', 45],
    ['unrelated_buff', 99],
  ]);
  const fromMap = shrineBlessingsModel({ buffs: buffMap });
  assert.equal(fromMap.activeCount, 2);
  assert.equal(fromMap.tallyText, tx('ui.books:sh_active_tally', { n: 2 }) || '2/4 Active');
  assert.equal(fromMap.shrines[0].active, true);
  assert.equal(fromMap.shrines[0].remainingSec, 135);
  assert.equal(fromMap.shrines[0].durationText, '2:15');
  assert.equal(fromMap.shrines[0].statusLabel, `${tx('ui.books:sh_active') || 'Active'} 2:15`);
  assert.equal(fromMap.shrines[1].active, true);
  assert.equal(fromMap.shrines[1].remainingSec, 45);
  assert.equal(fromMap.shrines[1].durationText, '0:45');
  assert.equal(fromMap.shrines[1].statusLabel, `${tx('ui.books:sh_active') || 'Active'} 0:45`);
  assert.equal(fromMap.shrines[2].active, false);
  assert.equal(fromMap.shrines[3].active, false);
  assertAllDisplayStringsSafe(fromMap, 'shrineBlessingsModel(buffMap)');

  // 1e. Partial active via buffs plain Record
  const fromRecord = shrineBlessingsModel({
    buffs: {
      wayshrine_gale: 92,
      starfall_blessing: 180,
      sunfire: 0,
    },
  });
  assert.equal(fromRecord.activeCount, 2);
  assert.equal(fromRecord.shrines[0].active, false);
  assert.equal(fromRecord.shrines[1].active, false);
  assert.equal(fromRecord.shrines[2].active, true);
  assert.equal(fromRecord.shrines[2].durationText, '1:32');
  assert.equal(fromRecord.shrines[3].active, true);
  assert.equal(fromRecord.shrines[3].durationText, '3:00');
  assertAllDisplayStringsSafe(fromRecord, 'shrineBlessingsModel(buffRecord)');

  // 1f. activeShrines override (durations, booleans, explicit false overrides buff, alias array)
  const fromOverride = shrineBlessingsModel({
    buffs: { sunfire: 120, gale: 60 },
    activeShrines: {
      sunfire: 155,
      tideglass: true,
      gale: false,
      starfall: 0,
    },
  });
  assert.equal(fromOverride.activeCount, 2);
  assert.equal(fromOverride.shrines[0].remainingSec, 155);
  assert.equal(fromOverride.shrines[0].durationText, '2:35');
  assert.equal(fromOverride.shrines[1].active, true);
  assert.equal(fromOverride.shrines[1].remainingSec, 180);
  assert.equal(fromOverride.shrines[1].durationText, '3:00');
  assert.equal(fromOverride.shrines[2].active, false);
  assert.equal(fromOverride.shrines[3].active, false);

  const fromArray = shrineBlessingsModel({ activeShrines: ['solar', 'astral'] });
  assert.equal(fromArray.activeCount, 2);
  assert.equal(fromArray.shrines[0].active, true);
  assert.equal(fromArray.shrines[0].remainingSec, 180);
  assert.equal(fromArray.shrines[3].active, true);
  assert.equal(fromArray.shrines[3].remainingSec, 180);

  // 1g. Flag activation (wayshrine:*, shrine:*, boon:*)
  const fromFlags = shrineBlessingsModel({
    flags: new Set(['wayshrine:sunfire', 'shrine:tideglass', 'boon:wind']),
  });
  assert.equal(fromFlags.activeCount, 3);
  assert.equal(fromFlags.shrines[0].active, true);
  assert.equal(fromFlags.shrines[0].remainingSec, 0);
  assert.equal(fromFlags.shrines[0].durationText, '');
  assert.equal(fromFlags.shrines[0].statusLabel, tx('ui.books:sh_active') || 'Active');
  assert.equal(fromFlags.shrines[1].active, true);
  assert.equal(fromFlags.shrines[2].active, true);
  assert.equal(fromFlags.shrines[3].active, false);
  assertAllDisplayStringsSafe(fromFlags, 'shrineBlessingsModel(flags)');

  // 1h. Full 4/4 active state
  const fullActive = shrineBlessingsModel({
    activeShrines: { sunfire: 172, tideglass: 148, gale: 95, starfall: 180 },
    trackedShrineId: 'starfall',
  });
  assert.equal(fullActive.activeCount, 4);
  assert.equal(fullActive.tallyText, tx('ui.books:sh_active_tally', { n: 4 }) || '4/4 Active');
  assert.equal(fullActive.trackedShrineId, 'starfall');
  assert.equal(fullActive.shrines[3].tracked, true);
  assert.equal(fullActive.shrines[3].trackLabel, tx('ui.books:sh_tracked') || 'Tracked');
  for (const s of fullActive.shrines) {
    assert.equal(s.active, true);
    assert.ok(s.remainingSec > 0 && s.durationText.length > 0);
  }
  assertAllDisplayStringsSafe(fullActive, 'shrineBlessingsModel(full4of4)');

  // 1i. Custom onTrackShrine callback
  const trackedLog: WayshrineId[] = [];
  const customM = shrineBlessingsModel({
    trackedShrineId: 'gale',
    onTrackShrine: (id) => trackedLog.push(id),
  });
  const revBeforeCustom = getShrinePortalGuideRev();
  customM.onTrackShrine('sunfire');
  customM.onTrackShrine('tideglass');
  assert.deepEqual(trackedLog, ['sunfire', 'tideglass']);
  assert.equal(getShrinePortalGuideRev(), revBeforeCustom, 'custom callback does not mutate store');

  // 1j. Store helpers (trackWayshrine, getShrinePortalGuideState, getShrinePortalGuideRev, resetShrinePortalGuideState)
  resetShrinePortalGuideState();
  let rev = getShrinePortalGuideRev();
  assert.deepEqual(getShrinePortalGuideState(), { trackedShrineId: null, focusedPortalId: null });

  trackWayshrine(null);
  assert.equal(getShrinePortalGuideRev(), rev, 'clearing already-null trackedShrineId is a no-op');

  trackWayshrine('sunfire');
  assert.equal(getShrinePortalGuideRev(), ++rev, 'trackWayshrine(sunfire) bumps rev');
  assert.equal(getShrinePortalGuideState().trackedShrineId, 'sunfire');

  trackWayshrine('sunfire');
  assert.equal(getShrinePortalGuideRev(), rev, 'tracking identical wayshrine is a no-op');

  const storeBacked = shrineBlessingsModel();
  assert.equal(storeBacked.trackedShrineId, 'sunfire');
  assert.equal(storeBacked.shrines[0].tracked, true);
  storeBacked.onTrackShrine('gale');
  assert.equal(getShrinePortalGuideRev(), ++rev, 'default onTrackShrine updates store');
  assert.equal(getShrinePortalGuideState().trackedShrineId, 'gale');

  trackWayshrine(null);
  assert.equal(getShrinePortalGuideRev(), ++rev, 'trackWayshrine(null) clears trackedShrineId');
  assert.equal(getShrinePortalGuideState().trackedShrineId, null);

  trackWayshrine('tideglass');
  assert.equal(getShrinePortalGuideRev(), ++rev);
  resetShrinePortalGuideState();
  assert.equal(getShrinePortalGuideRev(), ++rev, 'resetShrinePortalGuideState bumps rev when dirty');
  assert.deepEqual(getShrinePortalGuideState(), { trackedShrineId: null, focusedPortalId: null });

  resetShrinePortalGuideState();
  assert.equal(getShrinePortalGuideRev(), rev, 'second resetShrinePortalGuideState is idempotent');

  // 1k. Strict pixel-font safety on all ui.books:sh_* localization tokens
  const shrineTokens = [
    'ui.books:sh_tab',
    'ui.books:sh_title',
    'ui.books:sh_portals_title',
    'ui.books:sh_active',
    'ui.books:sh_dormant',
    'ui.books:sh_track',
    'ui.books:sh_tracked',
    'ui.books:sh_attuned',
    'ui.books:sh_locked',
    'ui.books:sh_focus',
    'ui.books:sh_focused',
    'ui.books:sh_n.sunfire',
    'ui.books:sh_n.tideglass',
    'ui.books:sh_n.gale',
    'ui.books:sh_n.starfall',
    'ui.books:sh_b.sunfire',
    'ui.books:sh_b.tideglass',
    'ui.books:sh_b.gale',
    'ui.books:sh_b.starfall',
    'ui.books:sh_e.sunfire',
    'ui.books:sh_e.tideglass',
    'ui.books:sh_e.gale',
    'ui.books:sh_e.starfall',
    'ui.books:sh_l.sunfire',
    'ui.books:sh_l.tideglass',
    'ui.books:sh_l.gale',
    'ui.books:sh_l.starfall',
    'ui.books:sh_p_n.hollow_caldera',
    'ui.books:sh_p_n.skyrift_citadel',
    'ui.books:sh_p_n.crucible_trial',
    'ui.books:sh_p_n.nightlord_rift',
    'ui.books:sh_p_r.hollow_caldera',
    'ui.books:sh_p_r.skyrift_citadel',
    'ui.books:sh_p_r.crucible_trial',
    'ui.books:sh_p_r.nightlord_rift',
    'ui.books:sh_p_t.hollow_caldera',
    'ui.books:sh_p_t.skyrift_citadel',
    'ui.books:sh_p_t.crucible_trial',
    'ui.books:sh_p_t.nightlord_rift',
  ];
  for (const key of shrineTokens) {
    const val = tx(key);
    assert.ok(val.length > 0, `token ${key} resolves non-empty`);
    assertShrinePixelFontSafe(val, key, TEXT);
    if (!key.startsWith('ui.books:sh_p_t.')) {
      assertShrinePixelFontSafe(val, key, SMALL);
    }
  }
});

// ============================================================================
// 2. realmPortalsModel Pure Model & Progression Verification
// ============================================================================

test('realmPortalsModel covers all 4 portals, alias normalization, starter/midgame/endgame/override attunement, GP values (180/380/520/820), focus callbacks/store, and strict pixel-font safety', () => {
  resetShrinePortalGuideState();

  assert.deepEqual([...REALM_PORTAL_IDS], [
    'hollow_caldera',
    'skyrift_citadel',
    'crucible_trial',
    'nightlord_rift',
  ]);
  assert.deepEqual([...REALM_PORTAL_KEYS], [...REALM_PORTAL_IDS]);

  // 2a. Alias normalization (normalizeRealmPortalId)
  const portalAliases: readonly [string | null | undefined, RealmPortalId | null][] = [
    ['hollow_caldera', 'hollow_caldera'],
    ['hollow', 'hollow_caldera'],
    ['hollow_gate', 'hollow_caldera'],
    ['caldera', 'hollow_caldera'],
    ['  HOLLOW  ', 'hollow_caldera'],
    ['skyrift_citadel', 'skyrift_citadel'],
    ['skyrift', 'skyrift_citadel'],
    ['islands', 'skyrift_citadel'],
    ['citadel', 'skyrift_citadel'],
    ['crucible_trial', 'crucible_trial'],
    ['crucible', 'crucible_trial'],
    ['trial', 'crucible_trial'],
    ['arena', 'crucible_trial'],
    ['nightlord_rift', 'nightlord_rift'],
    ['nightlord', 'nightlord_rift'],
    ['void', 'nightlord_rift'],
    ['void_rift', 'nightlord_rift'],
    ['shattered_night', 'nightlord_rift'],
    ['', null],
    ['   ', null],
    ['unknown_portal', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of portalAliases) {
    assert.equal(normalizeRealmPortalId(raw), expected, `normalizeRealmPortalId(${JSON.stringify(raw)})`);
  }

  // 2b. Starter (0/4 sealed) & exact recommended GP values (180, 380, 520, 820)
  const expectedGp: readonly [RealmPortalId, number][] = [
    ['hollow_caldera', 180],
    ['skyrift_citadel', 380],
    ['crucible_trial', 520],
    ['nightlord_rift', 820],
  ];
  const starter: RealmPortalsModel = realmPortalsModel({ flags: new Set(), dim: 0 });
  assert.equal(starter.attunedCount, 0);
  assert.equal(starter.totalCount, 4);
  assert.equal(starter.portals.length, 4);
  assert.equal(starter.tallyText, tx('ui.books:sh_portal_tally', { n: 0 }) || '0/4 Attuned');
  assert.equal(starter.focusedPortalId, null);

  for (let i = 0; i < expectedGp.length; i++) {
    const [id, gp] = expectedGp[i];
    const p = starter.portals[i];
    assert.equal(p.id, id);
    assert.equal(p.recommendedPower, gp, `${id}: recommendedPower === ${gp}`);
    assert.equal(p.powerText, tx('ui.books:sh_gp', { n: gp }) || `GP ${gp}`);
    assert.equal(p.attuned, false);
    assert.equal(p.focused, false);
    assert.equal(p.statusLabel, tx('ui.books:sh_locked') || 'Sealed');
    assert.equal(p.focusLabel, tx('ui.books:sh_focus') || 'Focus');
  }
  assertAllDisplayStringsSafe(starter, 'realmPortalsModel(starter)');

  // 2c. Midgame (2/4 attuned) via dim:1 + dim:2
  const midDims = realmPortalsModel({ flags: new Set(['dim:1', 'dim:2']), dim: 0 });
  assert.equal(midDims.attunedCount, 2);
  assert.equal(midDims.tallyText, tx('ui.books:sh_portal_tally', { n: 2 }) || '2/4 Attuned');
  assert.deepEqual(
    midDims.portals.map((p) => p.attuned),
    [true, true, false, false],
    'dim:1 + dim:2 attunes hollow_caldera & skyrift_citadel',
  );
  assert.equal(midDims.portals[0].statusLabel, tx('ui.books:sh_attuned') || 'Attuned');
  assert.equal(midDims.portals[2].statusLabel, tx('ui.books:sh_locked') || 'Sealed');
  assertAllDisplayStringsSafe(midDims, 'realmPortalsModel(midDims)');

  // 2d. Midgame (2/4 attuned) via boss:4 (attunes hollow_caldera & crucible_trial)
  const midBoss4 = realmPortalsModel({ flags: new Set(['boss:4']), dim: 0 });
  assert.equal(midBoss4.attunedCount, 2);
  assert.deepEqual(
    midBoss4.portals.map((p) => p.attuned),
    [true, false, true, false],
    'boss:4 attunes hollow_caldera & crucible_trial',
  );

  // 2e. Endgame (4/4 attuned) via trial_grade:* + domain:domain_void + dim:1/dim:2
  const endgameTrialDomain = realmPortalsModel({
    flags: new Set(['dim:1', 'dim:2', 'trial_grade:ash:S', 'domain:domain_void']),
    dim: 0,
    focusedPortalId: 'nightlord_rift',
  });
  assert.equal(endgameTrialDomain.attunedCount, 4);
  assert.equal(endgameTrialDomain.tallyText, tx('ui.books:sh_portal_tally', { n: 4 }) || '4/4 Attuned');
  assert.deepEqual(
    endgameTrialDomain.portals.map((p) => p.attuned),
    [true, true, true, true],
  );
  assert.equal(endgameTrialDomain.focusedPortalId, 'nightlord_rift');
  assert.equal(endgameTrialDomain.portals[3].focused, true);
  assert.equal(endgameTrialDomain.portals[3].focusLabel, tx('ui.books:sh_focused') || 'Focused');
  assertAllDisplayStringsSafe(endgameTrialDomain, 'realmPortalsModel(endgameTrialDomain)');

  // 2f. Endgame (4/4 attuned) via dim: 2 + boss:8
  const endgameBoss8 = realmPortalsModel({
    flags: new Set(['boss:8']),
    dim: 2,
  });
  assert.equal(endgameBoss8.attunedCount, 4);
  assert.deepEqual(
    endgameBoss8.portals.map((p) => p.attuned),
    [true, true, true, true],
    'dim:2 + boss:8 attunes all 4 portals',
  );

  // 2g. Explicit attunedPortals override (array and Set with aliases)
  const fromArrayOverride = realmPortalsModel({
    flags: new Set(),
    dim: 0,
    attunedPortals: ['caldera', 'void_rift'],
  });
  assert.equal(fromArrayOverride.attunedCount, 2);
  assert.deepEqual(
    fromArrayOverride.portals.map((p) => p.attuned),
    [true, false, false, true],
  );

  const fromSetOverride = realmPortalsModel({
    flags: new Set(),
    dim: 0,
    attunedPortals: new Set(['skyrift', 'crucible']),
  });
  assert.equal(fromSetOverride.attunedCount, 2);
  assert.deepEqual(
    fromSetOverride.portals.map((p) => p.attuned),
    [false, true, true, false],
  );

  // 2h. Custom onFocusPortal callback & store-backed focusRealmPortal
  const focusLog: RealmPortalId[] = [];
  const customP = realmPortalsModel({
    focusedPortalId: 'hollow_caldera',
    onFocusPortal: (id) => focusLog.push(id),
  });
  const revBeforeCustom = getShrinePortalGuideRev();
  customP.onFocusPortal('skyrift_citadel');
  customP.onFocusPortal('crucible_trial');
  assert.deepEqual(focusLog, ['skyrift_citadel', 'crucible_trial']);
  assert.equal(getShrinePortalGuideRev(), revBeforeCustom, 'custom onFocusPortal does not mutate store');

  resetShrinePortalGuideState();
  let rev = getShrinePortalGuideRev();
  focusRealmPortal(null);
  assert.equal(getShrinePortalGuideRev(), rev, 'clearing already-null focusedPortalId is a no-op');

  focusRealmPortal('skyrift_citadel');
  assert.equal(getShrinePortalGuideRev(), ++rev, 'focusRealmPortal(skyrift_citadel) bumps rev');
  assert.equal(getShrinePortalGuideState().focusedPortalId, 'skyrift_citadel');

  focusRealmPortal('skyrift_citadel');
  assert.equal(getShrinePortalGuideRev(), rev, 'focusing identical portal is a no-op');

  const storeBacked = realmPortalsModel();
  assert.equal(storeBacked.focusedPortalId, 'skyrift_citadel');
  assert.equal(storeBacked.portals[1].focused, true);
  storeBacked.onFocusPortal('nightlord_rift');
  assert.equal(getShrinePortalGuideRev(), ++rev, 'default onFocusPortal updates store');
  assert.equal(getShrinePortalGuideState().focusedPortalId, 'nightlord_rift');

  focusRealmPortal(null);
  assert.equal(getShrinePortalGuideRev(), ++rev, 'focusRealmPortal(null) clears focus');
  assert.equal(getShrinePortalGuideState().focusedPortalId, null);

  resetShrinePortalGuideState();
});

// ============================================================================
// Shared Journal Atlas <-> Shrines/Gates Interactive Harness for Tests 3 & 4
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
  studioTab: tx('ui.books:jk_tab') || 'Studio',
  shrinesTab: tx('ui.books:sh_tab') || 'Gates',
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

const SHRINES_WORDS: ShrinesPortalsWords = {
  standingTab: tx('ui.books:atl_tab_standing') || 'Standing',
  townTab: tx('ui.books:twn_tab') || 'Town',
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  shrinesTab: tx('ui.books:sh_tab') || 'Gates',
  leftTitle: tx('ui.books:sh_title') || 'Wayshrines',
  rightTitle: tx('ui.books:sh_portals_title') || 'Realm Gateways',
};

function createInteractiveShrinesJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  activeShrines?: Readonly<Partial<Record<WayshrineId, number | boolean>>>;
  trackedShrineId?: WayshrineKey | null;
  focusedPortalId?: RealmPortalKey | null;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    trackedShrineId: (opts.trackedShrineId ?? null) as WayshrineKey | null,
    focusedPortalId: (opts.focusedPortalId ?? null) as RealmPortalKey | null,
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
      onStudioMode: () => {
        state.standingMode = 'studio';
      },
      onShrinesMode: () => {
        state.standingMode = 'shrines';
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

    const sm = shrineBlessingsModel({
      flags: opts.flags,
      activeShrines: opts.activeShrines,
      trackedShrineId: state.trackedShrineId,
      onTrackShrine: (id) => {
        state.trackedShrineId = id;
      },
    });

    const pm = realmPortalsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      focusedPortalId: state.focusedPortalId,
      onFocusPortal: (id) => {
        state.focusedPortalId = id;
      },
    });

    const shrines: ShrinesPortalsSpreadView = {
      shrines: sm.shrines.map((s) => ({
        id: s.id,
        name: s.name,
        boonTitle: s.boon,
        bonusText: s.bonus,
        locationHint: s.location,
        active: s.active,
        remainingSec: s.remainingSec,
        statusLabel: s.statusLabel,
        tracked: s.tracked,
        trackLabel: s.trackLabel,
        accent: s.accent,
      })),
      activeTally: sm.tallyText,
      trackedShrineId: sm.trackedShrineId,
      portals: pm.portals.map((p) => ({
        id: p.id,
        name: p.name,
        destinationRealm: p.destinationRealm,
        powerText: p.powerText,
        bossThreat: p.bossThreat,
        attuned: p.attuned,
        focused: p.focused,
        statusLabel: p.statusLabel,
        focusLabel: p.focusLabel,
        accent: p.accent,
      })),
      attunedTally: pm.tallyText,
      focusedPortalId: pm.focusedPortalId,
      words: SHRINES_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onTownMode: () => {
        state.standingMode = 'town';
      },
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onTrackShrine: (id) => sm.onTrackShrine(id),
      onFocusPortal: (id) => pm.onFocusPortal(id),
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
          falls: ['Leave shrines unattended.'],
          opens: [{ text: 'Sanctuary trade discounts.', state: 'open' }],
        },
      ],
      people: 0,
      standingMode: state.standingMode,
      onStandingMode: (m) => {
        state.standingMode = m;
      },
      atlas,
      shrines,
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
// 3. Interactive Journal Atlas <-> Shrines/Gates Spread Audit (4 Viewports)
// ============================================================================

test('Journal Atlas <-> Shrines/Gates spread switches modes, clicks all 4 wayshrines & 4 portals, runs keyboard nav (1..4, Arrows) & round-trips pills with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');
  assert.equal(typeof shrinesPortalsPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveShrinesJournal({
      standingMode: 'atlas',
      flags: new Set(['dim:1', 'dim:2', 'trial_grade:ash:A', 'domain:domain_void']),
      dim: 0,
      activeShrines: { sunfire: 145, tideglass: 88, gale: 170 },
      trackedShrineId: 'sunfire',
      focusedPortalId: 'hollow_caldera',
    });

    // 1. Render standingMode: 'atlas' with 4-pill header (STANDING | TOWN | ATLAS | GATES) & click jr.atlas.shrines
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-4pill/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.shrines',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.shrines')!.node);
    assert.equal(harness.state.standingMode, 'shrines', `${w}x${h}: clicking jr.atlas.shrines enters shrines mode`);

    // 2. Render standingMode: 'shrines' and verify all required node IDs exist
    const shInit = auditBookSpread(harness.buildView(), ui, w, h, `sh-init/${w}x${h}`, violations);
    const requiredIds = [
      'sh.mode.standing',
      'sh.mode.town',
      'sh.mode.atlas',
      'sh.mode.shrines',
      'sh.left.head',
      'sh.right.head',
      'sh.card.sunfire',
      'sh.card.tideglass',
      'sh.card.gale',
      'sh.card.starfall',
      'sh.portal.hollow_caldera',
      'sh.portal.skyrift_citadel',
      'sh.portal.crucible_trial',
      'sh.portal.nightlord_rift',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        shInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Shrines/Gates spread mounts required node "${reqId}"`,
      );
    }

    // 3. Click every wayshrine card (sh.card.*) and audit each state
    for (const shrineId of WAYSHRINE_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `sh-pre-card-${shrineId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `sh.card.${shrineId}`);
      assert.ok(card, `${w}x${h}: wayshrine card sh.card.${shrineId} present`);
      activateNode(card.node);
      assert.equal(harness.state.trackedShrineId, shrineId, `${w}x${h}: clicking sh.card.${shrineId} tracks it`);
      auditBookSpread(harness.buildView(), ui, w, h, `sh-card-${shrineId}/${w}x${h}`, violations);
    }

    // 4. Click every portal card (sh.portal.*) and audit each state
    for (const portalId of REALM_PORTAL_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `sh-pre-portal-${portalId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `sh.portal.${portalId}`);
      assert.ok(card, `${w}x${h}: portal card sh.portal.${portalId} present`);
      activateNode(card.node);
      assert.equal(harness.state.focusedPortalId, portalId, `${w}x${h}: clicking sh.portal.${portalId} focuses it`);
      auditBookSpread(harness.buildView(), ui, w, h, `sh-portal-${portalId}/${w}x${h}`, violations);
    }

    // 5. Keyboard navigation: '1'..'4' track wayshrines 0..3
    for (let i = 0; i < WAYSHRINE_KEYS.length; i++) {
      const expected = WAYSHRINE_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `sh-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.trackedShrineId, expected, `${w}x${h}: key "${i + 1}" tracks ${expected}`);
    }

    // ArrowRight wraps starfall -> sunfire, ArrowLeft wraps sunfire -> starfall, ArrowLeft steps starfall -> gale
    harness.state.trackedShrineId = 'starfall';
    const kR = auditBookSpread(harness.buildView(), ui, w, h, `sh-k-right/${w}x${h}`, violations);
    kR.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.trackedShrineId, 'sunfire', `${w}x${h}: ArrowRight wraps starfall -> sunfire`);

    const kL1 = auditBookSpread(harness.buildView(), ui, w, h, `sh-k-left1/${w}x${h}`, violations);
    kL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.trackedShrineId, 'starfall', `${w}x${h}: ArrowLeft wraps sunfire -> starfall`);

    const kL2 = auditBookSpread(harness.buildView(), ui, w, h, `sh-k-left2/${w}x${h}`, violations);
    kL2.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.trackedShrineId, 'gale', `${w}x${h}: ArrowLeft steps starfall -> gale`);

    // ArrowDown / ArrowUp steps focused portals: hollow_caldera -> skyrift_citadel -> hollow_caldera
    harness.state.focusedPortalId = 'hollow_caldera';
    const kDn = auditBookSpread(harness.buildView(), ui, w, h, `sh-k-dn/${w}x${h}`, violations);
    kDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.focusedPortalId, 'skyrift_citadel', `${w}x${h}: ArrowDown moves hollow_caldera -> skyrift_citadel`);

    const kUp = auditBookSpread(harness.buildView(), ui, w, h, `sh-k-up/${w}x${h}`, violations);
    kUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.focusedPortalId, 'hollow_caldera', `${w}x${h}: ArrowUp moves skyrift_citadel -> hollow_caldera`);

    // 6. Round-trip mode pills (sh.mode.standing, sh.mode.town, sh.mode.atlas -> jr.atlas.shrines)
    const shRound = auditBookSpread(harness.buildView(), ui, w, h, `sh-round/${w}x${h}`, violations);
    activateNode(shRound.nodes.find((n) => n.id === 'sh.mode.standing')!.node);
    assert.equal(harness.state.standingMode, 'standing', `${w}x${h}: sh.mode.standing switches to standing`);
    activateNode(shRound.nodes.find((n) => n.id === 'sh.mode.town')!.node);
    assert.equal(harness.state.standingMode, 'town', `${w}x${h}: sh.mode.town switches to town`);
    activateNode(shRound.nodes.find((n) => n.id === 'sh.mode.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: sh.mode.atlas switches to atlas`);

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.shrines')!.node);
    assert.equal(harness.state.standingMode, 'shrines', `${w}x${h}: jr.atlas.shrines round-trips back to shrines`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas <-> Shrines/Gates layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Endgame (4/4 Active Wayshrines with timers + 4/4 Attuned Portals) &
//    Starter (1/4 Active + 3 Dormant + 0/4 Sealed Portals) Audit (4 Viewports)
// ============================================================================

test('Endgame (4/4 Active Wayshrines with timers + 4/4 Attuned Portals) and Starter (1/4 Active + 3 Dormant + 0/4 Sealed Portals) render with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Endgame: 4/4 Active Wayshrines with live timers + 4/4 Attuned Portals
    const egHarness = createInteractiveShrinesJournal({
      standingMode: 'shrines',
      flags: new Set(['dim:1', 'dim:2', 'trial_grade:night:S', 'domain:domain_void']),
      dim: 2,
      activeShrines: {
        sunfire: 175,
        tideglass: 142,
        gale: 98,
        starfall: 164,
      },
      trackedShrineId: 'sunfire',
      focusedPortalId: 'nightlord_rift',
    });
    const egView = egHarness.buildView();
    assert.equal(egView.shrines!.activeTally, tx('ui.books:sh_active_tally', { n: 4 }) || '4/4 Active');
    assert.equal(egView.shrines!.attunedTally, tx('ui.books:sh_portal_tally', { n: 4 }) || '4/4 Attuned');
    assert.equal(egView.shrines!.shrines.filter((s) => s.active).length, 4);
    assert.equal(egView.shrines!.portals.filter((p) => p.attuned).length, 4);
    auditBookSpread(egView, ui, w, h, `endgame-4of4/${w}x${h}`, violations);

    // Also audit endgame with no selection (null tracked / null focused)
    egHarness.state.trackedShrineId = null;
    egHarness.state.focusedPortalId = null;
    auditBookSpread(egHarness.buildView(), ui, w, h, `endgame-unfocused/${w}x${h}`, violations);

    // 4b. Starter: 1/4 Active Wayshrine + 3 Dormant + 0/4 Sealed Portals
    const stHarness = createInteractiveShrinesJournal({
      standingMode: 'shrines',
      flags: new Set(),
      dim: 0,
      activeShrines: { tideglass: 112 },
      trackedShrineId: 'tideglass',
      focusedPortalId: 'hollow_caldera',
    });
    const stView = stHarness.buildView();
    assert.equal(stView.shrines!.activeTally, tx('ui.books:sh_active_tally', { n: 1 }) || '1/4 Active');
    assert.equal(stView.shrines!.attunedTally, tx('ui.books:sh_portal_tally', { n: 0 }) || '0/4 Attuned');
    assert.equal(stView.shrines!.shrines.filter((s) => s.active).length, 1);
    assert.equal(stView.shrines!.shrines.filter((s) => !s.active).length, 3);
    assert.equal(stView.shrines!.portals.filter((p) => p.attuned).length, 0);
    auditBookSpread(stView, ui, w, h, `starter-1of4-0of4/${w}x${h}`, violations);

    // Also audit starter with no selection
    stHarness.state.trackedShrineId = null;
    stHarness.state.focusedPortalId = null;
    auditBookSpread(stHarness.buildView(), ui, w, h, `starter-unfocused/${w}x${h}`, violations);
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame & Starter Shrines/Gates layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
