// Milestone C9 QA Tests:
// 1. Realm Waystone Fast-Travel Atlas Model (21 destinations across all 6 filter groups, Hearth
//    Sanctuary default unlock, 4 procedural dungeons, Hollow & Sky-Islands progression unlocks,
//    all 5 Endgame Boss Domains including Kāla-Nāsa, travel charges, & strict pixel-font safety)
// 2. Boss Victory & Crucible Trial Clear Celebration Card Model (story & domain bosses, Kāla-Nāsa
//    alias resolution, duration M:SS formatting, all 4 Crucible grades S/A/B/C across all 5 tiers,
//    expired/invalid suppression, & hudModel forwarding)
// 3. Interactive Journal Standing <-> Atlas Spread Audit across 320x240 & 480x270 (SECTIONS===5,
//    AWAKENING_SPREADS===7, toggle pills, 6 realm chips, scroll arrows, selection, keyboard nav,
//    interactive jr.atlas.travel callback, zero overlaps, zero bounds violations, zero tofu glyphs)
// 4. HUD Victory Celebration Card Zero-Overlap Audit across ALL 4 viewports (320x240, 400x240,
//    427x240, 480x270) for both Boss Victory (Kāla-Nāsa) and Crucible Trial S-Grade Clear cards
//    alongside active Weather, World Event, Tracker, Flasks, Combat Callout, Held, Crew, Chat,
//    Feed, Mobility/Combat strips, and Toasts — strict zero overlaps & zero tofu glyphs!
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { TRIAL_TIERS, type TrialGrade, type TrialTierKey } from '../../src/data/trials';
import type { WeatherKind } from '../../src/data/weather';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { layout } from '../../src/ui/kit/scale';
import {
  ATLAS_GROUP_KEYS,
  ATLAS_LIST_VISIBLE,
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
  type CombatCalloutHud,
  type HudView,
  type ToastView,
  type VictoryCardHud,
  type WeatherHud,
  type WorldEventHud,
  hudParts,
  hudScreen,
} from '../../src/ui/kit/screens/play/hudview';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  combatCalloutModel,
  hudModel,
  weatherHudModel,
} from '../../src/ui/models/hud';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import {
  type VictoryCardModel,
  type VictoryGradeLetter,
  bossVictoryCardModel,
  formatClearDuration,
  normalizeVictoryGrade,
  trialVictoryCardModel,
  victoryCardModel,
} from '../../src/ui/models/victoryCard';
import {
  ATLAS_REALM_GROUPS,
  type AtlasDestinationModel,
  type AtlasRealmGroup,
  type WaystoneTravelInput,
  type WaystoneTravelModel,
  allAtlasDestinations,
  waystoneTravelModel,
} from '../../src/ui/models/waystoneTravel';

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

/** Strict pixel-font safety check for model strings (ASCII + Ā ā ī ū, zero ś / … / ·, zero tofu). */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in "${text}"`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in "${text}"`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in "${text}"`);
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'group',
  'kind',
  'bossKey',
  'activeGroup',
  'accent',
  'color',
  'colour',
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
// 1. Waystone Atlas Travel Model (waystoneTravelModel & allAtlasDestinations)
// ============================================================================

const EXPECTED_OVERWORLD_IDS = [
  'hearth_sanctuary',
  'altar_colossus',
  'altar_maw',
  'altar_warden',
  'altar_regent',
  'altar_cairn',
] as const;

const EXPECTED_DUNGEON_IDS = [
  'dng_seam_catacomb',
  'dng_sun_reliquary',
  'dng_ashen_sanctum',
  'dng_celestial_citadel',
] as const;

const EXPECTED_HOLLOW_IDS = [
  'hollow_gate',
  'hollow_sporemother',
  'hollow_brimstone',
] as const;

const EXPECTED_ISLANDS_IDS = [
  'islands_sky_citadel',
  'islands_luminarch',
  'islands_astral_monolith',
] as const;

const EXPECTED_DOMAIN_IDS = [
  'dom_moonsword',
  'dom_tempest',
  'dom_frost',
  'dom_solar',
  'dom_void',
] as const;

test('waystoneTravelModel exposes all 21 destinations across 6 realm groups, enforces progression unlocks & pixel-font safety', () => {
  assert.deepEqual([...ATLAS_REALM_GROUPS], ['all', 'overworld', 'dungeons', 'hollow', 'islands', 'domains']);
  assert.deepEqual([...ATLAS_GROUP_KEYS], [...ATLAS_REALM_GROUPS]);

  // 1a. Fresh level-1 Overworld starter state
  const starterInput: WaystoneTravelInput = {
    dim: 0,
    flags: new Set<string>(),
    rpg: null,
    playerLevel: 1,
    waystoneCharges: 0,
    recallStones: 0,
    activeGroup: 'all',
  };

  const allDests = allAtlasDestinations(starterInput);
  assert.equal(allDests.length, 21, 'allAtlasDestinations returns exactly 21 destinations');
  assert.equal(new Set(allDests.map((d) => d.id)).size, 21, 'all 21 destination IDs are unique');

  const starterModel: WaystoneTravelModel = waystoneTravelModel(starterInput);
  assert.equal(starterModel.activeGroup, 'all');
  assert.equal(starterModel.currentDim, 0);
  assert.equal(starterModel.all.length, 21);
  assert.equal(starterModel.entries.length, 21);
  assert.equal(starterModel.counts.all, 21);
  assert.equal(starterModel.counts.overworld, 6);
  assert.equal(starterModel.counts.dungeons, 4);
  assert.equal(starterModel.counts.hollow, 3);
  assert.equal(starterModel.counts.islands, 3);
  assert.equal(starterModel.counts.domains, 5);
  assert.equal(starterModel.counts.bossesDefeated, 0);
  assert.equal(starterModel.counts.bossesTotal, 12, '12 destinations guard bosses (5 OW altars + 1 hollow + 1 island + 5 domains)');

  // Verify exact destination IDs in every realm group filter
  const expectedByGroup: Record<Exclude<AtlasRealmGroup, 'all'>, readonly string[]> = {
    overworld: EXPECTED_OVERWORLD_IDS,
    dungeons: EXPECTED_DUNGEON_IDS,
    hollow: EXPECTED_HOLLOW_IDS,
    islands: EXPECTED_ISLANDS_IDS,
    domains: EXPECTED_DOMAIN_IDS,
  };
  for (const grp of ATLAS_REALM_GROUPS) {
    const m = waystoneTravelModel({ ...starterInput, activeGroup: grp });
    assert.equal(m.activeGroup, grp);
    if (grp === 'all') {
      assert.equal(m.entries.length, 21);
    } else {
      assert.deepEqual(
        m.entries.map((d) => d.id),
        [...expectedByGroup[grp]],
        `group "${grp}" returns exact expected destination IDs`,
      );
      assert.ok(m.entries.every((d) => d.group === grp), `all entries in "${grp}" have matching group`);
    }
  }

  const byId = new Map<string, AtlasDestinationModel>(starterModel.all.map((d) => [d.id, d]));

  // Hearth Sanctuary is ALWAYS discovered, unlocked, waystoneLinked, and travelReady
  const hearth = byId.get('hearth_sanctuary')!;
  assert.ok(hearth, 'hearth_sanctuary present');
  assert.equal(hearth.dim, 0);
  assert.equal(hearth.discovered, true, 'Hearth Sanctuary is always discovered');
  assert.equal(hearth.unlocked, true, 'Hearth Sanctuary is always unlocked');
  assert.equal(hearth.waystoneLinked, true, 'Hearth Sanctuary is always waystoneLinked');
  assert.equal(hearth.travelReady, true, 'Hearth Sanctuary is travelReady even with 0 charges');
  assert.equal(hearth.activeRealm, true, 'Hearth Sanctuary is in active dim 0');
  assert.ok(hearth.coords !== null, 'Hearth Sanctuary has hub coords');

  // All 4 procedural dungeons present with exact expected dimensions
  assert.equal(byId.get('dng_seam_catacomb')!.dim, 0);
  assert.equal(byId.get('dng_sun_reliquary')!.dim, 0);
  assert.equal(byId.get('dng_ashen_sanctum')!.dim, 1);
  assert.equal(byId.get('dng_celestial_citadel')!.dim, 2);

  // Hollow, Sky-Islands, and Endgame Domains start locked on fresh level-1 Overworld starter
  for (const id of [...EXPECTED_HOLLOW_IDS, ...EXPECTED_ISLANDS_IDS, ...EXPECTED_DOMAIN_IDS]) {
    const dest = byId.get(id)!;
    assert.equal(dest.unlocked, false, `starter: ${id} starts locked`);
    assert.equal(dest.travelReady, false, `starter: ${id} is not travelReady`);
  }

  // 1b. Hollow unlock progression via b_warden (boss:3), dim=1, or dim-1 pylon
  const hollowByWarden = waystoneTravelModel({
    dim: 0,
    flags: new Set(['boss:3']),
    waystoneCharges: 2,
    playerLevel: 24,
    activeGroup: 'hollow',
  });
  assert.ok(
    hollowByWarden.entries.every((d) => d.discovered && d.unlocked && d.travelReady),
    'defeating b_warden (boss:3) with charges unlocks all 3 Hollow sanctuaries',
  );
  assert.ok(hollowByWarden.entries.every((d) => !d.activeRealm), 'Hollow entries not activeRealm while dim=0');

  const hollowByDimAndPylon = waystoneTravelModel({
    dim: 1,
    flags: new Set<string>(),
    rpg: { town: undefined, pylons: [[1, 48, 62, -24]], landmarks: [['ashen_sanctum', 1, 120, -80]] },
    playerLevel: 26,
    recallStones: 1,
  });
  const hollowMap = new Map(hollowByDimAndPylon.all.map((d) => [d.id, d]));
  assert.equal(hollowMap.get('hollow_gate')!.activeRealm, true, 'dim=1 flags Hollow entries as activeRealm');
  assert.equal(hollowMap.get('hollow_gate')!.waystoneLinked, true, 'dim-1 pylon links Hollow waystones');
  assert.equal(hollowMap.get('hollow_gate')!.unlocked, true, 'dim-1 unlocks Hollow sanctuaries');
  assert.equal(hollowMap.get('dng_ashen_sanctum')!.discovered, true, 'landmark discovers dng_ashen_sanctum');
  assert.deepEqual(hollowMap.get('dng_ashen_sanctum')!.coords, [120, 64, -80], 'landmark supplies dungeon coords');
  assert.equal(hollowMap.get('hearth_sanctuary')!.activeRealm, false, 'Overworld not activeRealm while dim=1');

  // 1c. Sky-Islands unlock progression via b_regent (boss:5) or dim=2 / dim-2 pylon
  const islandsByRegent = waystoneTravelModel({
    dim: 2,
    flags: new Set(['boss:5']),
    rpg: { town: undefined, pylons: [[2, 16, 152, 44]], landmarks: [['celestial_citadel', 2, -64, 96]] },
    playerLevel: 38,
    waystoneCharges: 1,
    activeGroup: 'islands',
  });
  assert.ok(
    islandsByRegent.entries.every((d) => d.discovered && d.unlocked && d.activeRealm && d.waystoneLinked && d.travelReady),
    'b_regent + dim=2 + pylon unlocks and links all 3 Sky-Islands destinations',
  );
  const islAllMap = new Map(islandsByRegent.all.map((d) => [d.id, d]));
  assert.equal(islAllMap.get('dng_celestial_citadel')!.unlocked, true, 'celestial_citadel unlocks in dim=2');

  // 1d. Endgame Boss Domains (all 5 including dom_void / Kāla-Nāsa) + boss defeat badges + freeCharges
  const endgameFlags = new Set([
    'boss:1',
    'boss:2',
    'boss:3',
    'boss:4',
    'boss:5',
    'boss:6',
    'boss:8',
    'domain:moonsword',
    'domain:solar',
    'domain:void',
  ]);
  const endgameRpg = new RpgMirror();
  endgameRpg.town = {
    rank: 5,
    score: 1800,
    housed: 8,
    bosses: 10,
    acts: 4,
    aura: 5,
    freeCharges: 3,
    hub: [14, 65, -10],
    bounties: [],
  };
  endgameRpg.pylons = [
    [0, 14, 65, -10],
    [1, 40, 60, -20],
    [2, -10, 154, 30],
  ];

  const endgameModel = waystoneTravelModel({
    dim: 2,
    flags: endgameFlags,
    rpg: endgameRpg,
    playerLevel: 50,
    waystoneCharges: 0,
    recallStones: 0,
    activeGroup: 'domains',
  });

  assert.equal(endgameModel.freeCharges, 3, 'freeCharges forwarded from rpg.town');
  assert.equal(endgameModel.entries.length, 5, 'domains group has all 5 Endgame Boss Domains');
  assert.ok(
    endgameModel.entries.every((d) => d.discovered && d.unlocked && d.travelReady),
    'endgame state + town freeCharges makes all 5 Boss Domains travelReady',
  );
  assert.equal(endgameModel.counts.bossesDefeated, 10, 'tracks 10 defeated bosses across Atlas destinations');

  const domById = new Map(endgameModel.entries.map((d) => [d.id, d]));
  assert.equal(domById.get('dom_moonsword')!.bossDefeated, true);
  assert.equal(domById.get('dom_tempest')!.bossDefeated, false);
  assert.equal(domById.get('dom_frost')!.bossDefeated, false);
  assert.equal(domById.get('dom_solar')!.bossDefeated, true);

  const domVoid = domById.get('dom_void')!;
  assert.equal(domVoid.dim, 2, 'dom_void is in Sky-Islands / Rift (dim 2)');
  assert.equal(domVoid.tier, 6, 'dom_void is Tier 6');
  assert.equal(domVoid.recommendedLevel, 50, 'dom_void recommendedLevel is 50');
  assert.equal(domVoid.bossKey, 'b_void');
  assert.equal(domVoid.bossName, 'Kāla-Nāsa', 'dom_void uses pixel-font-safe spelling "Kāla-Nāsa"');
  assert.equal(domVoid.bossDefeated, true, 'dom_void reflects domain:void defeat badge');
  assert.equal(domVoid.activeRealm, true, 'dom_void activeRealm is true when dim=2');
  assert.ok(domVoid.powerLabel.length > 0, 'dom_void has non-empty powerLabel');

  // Strict pixel-font safety check across EVERY display string in starter & endgame models
  assertAllDisplayStringsSafe(starterModel, 'waystoneTravelModel(starter)');
  assertAllDisplayStringsSafe(endgameModel, 'waystoneTravelModel(endgame)');
  for (const d of endgameModel.all) {
    assertModelPixelFontSafe(d.name, `atlas.${d.id}.name`);
    assertModelPixelFontSafe(d.realmLabel, `atlas.${d.id}.realmLabel`);
    assertModelPixelFontSafe(d.summary, `atlas.${d.id}.summary`);
    assertModelPixelFontSafe(d.powerLabel, `atlas.${d.id}.powerLabel`);
    if (d.bossName) assertModelPixelFontSafe(d.bossName, `atlas.${d.id}.bossName`);
  }
});

// ============================================================================
// 2. Boss Victory & Crucible Trial Clear Celebration Model + hudModel Forwarding
// ============================================================================

test('victoryCardModel handles Story & Domain bosses (Kāla-Nāsa), all 4 Crucible grades across 5 tiers, expired suppression & hudModel forwarding', () => {
  // 2a. formatClearDuration
  assert.equal(formatClearDuration(0), '0:00');
  assert.equal(formatClearDuration(undefined), '0:00');
  assert.equal(formatClearDuration(-12), '0:00');
  assert.equal(formatClearDuration(Number.NaN), '0:00');
  assert.equal(formatClearDuration(7), '0:07');
  assert.equal(formatClearDuration(65), '1:05');
  assert.equal(formatClearDuration(164.9), '2:44');

  // 2b. normalizeVictoryGrade
  assert.equal(normalizeVictoryGrade('mythic'), 'S');
  assert.equal(normalizeVictoryGrade('S'), 'S');
  assert.equal(normalizeVictoryGrade('gold'), 'A');
  assert.equal(normalizeVictoryGrade('a'), 'A');
  assert.equal(normalizeVictoryGrade('silver'), 'B');
  assert.equal(normalizeVictoryGrade('B'), 'B');
  assert.equal(normalizeVictoryGrade('bronze'), 'C');
  assert.equal(normalizeVictoryGrade('c'), 'C');
  assert.equal(normalizeVictoryGrade('unknown'), 'C');

  // 2c. Story Boss Victory Card (b_colossus — Vanahar)
  const storyCard = bossVictoryCardModel({
    bossKey: 'b_colossus',
    kills: 2,
    durationSec: 83,
    remaining: 0.9,
  });
  assert.ok(storyCard, 'b_colossus produces boss victory card');
  assert.equal(storyCard.kind, 'boss');
  assert.equal(storyCard.title, 'Vanahar');
  assert.equal(storyCard.badge, 'T1');
  assert.equal(storyCard.gradeLetter, null);
  assert.equal(storyCard.kills, 2);
  assert.equal(storyCard.durationText, '1:23');
  assert.ok(storyCard.auraLabel && storyCard.auraLabel.length > 0, 'Vanahar exposes Trophy Aura unlocked label');
  assert.equal(storyCard.accent, 'growth');
  assert.equal(storyCard.remaining, 0.9);
  assertAllDisplayStringsSafe(storyCard, 'victoryCard(b_colossus)');

  // 2d. Endgame Domain Boss Victory Card (b_void AND alias b_void_sovereign — Kāla-Nāsa)
  for (const key of ['b_void', 'b_void_sovereign'] as const) {
    const voidCard: VictoryCardModel | null = victoryCardModel({
      kind: 'boss',
      bossKey: key,
      kills: 4,
      durationSec: 195,
      remaining: 0.85,
    });
    assert.ok(voidCard, `${key}: produces domain boss victory card`);
    assert.equal(voidCard.kind, 'boss');
    assert.equal(voidCard.title, 'Kāla-Nāsa', `${key}: uses pixel-font-safe "Kāla-Nāsa"`);
    assert.ok(!voidCard.title.includes('ś'), `${key}: never contains forbidden "ś"`);
    assert.equal(voidCard.badge, 'T6');
    assert.equal(voidCard.gradeLetter, null);
    assert.equal(voidCard.kills, 4);
    assert.equal(voidCard.durationText, '3:15');
    assert.ok(voidCard.auraLabel && voidCard.auraLabel.length > 0, `${key}: exposes Trophy Aura unlocked label`);
    assert.equal(voidCard.accent, 'violet.lt');
    assertAllDisplayStringsSafe(voidCard, `victoryCard(${key})`);
  }

  // Expired / invalid boss card suppression
  assert.equal(bossVictoryCardModel({ bossKey: 'b_void', remaining: 0 }), null, 'remaining: 0 suppresses boss card');
  assert.equal(bossVictoryCardModel({ bossKey: 'b_void', remaining: 0.005 }), null, 'remaining <= 0.01 suppresses boss card');
  assert.equal(bossVictoryCardModel({ bossKey: 'b_void', remaining: Number.NaN }), null, 'NaN remaining suppresses boss card');
  assert.equal(bossVictoryCardModel({ bossKey: 'b_not_a_boss', remaining: 0.8 }), null, 'unknown bossKey returns null');
  assert.equal(victoryCardModel(null), null);
  assert.equal(victoryCardModel(undefined), null);

  // 2e. All 4 Crucible Trial Grades (mythic -> S, gold -> A, silver -> B, bronze -> C) across all 5 tiers
  const gradeExpectations: readonly (readonly [TrialGrade, VictoryGradeLetter, Colour])[] = [
    ['mythic', 'S', 'violet.lt'],
    ['gold', 'A', 'ember'],
    ['silver', 'B', 'cyan.lt'],
    ['bronze', 'C', 'arm'],
  ];

  const tierKeys: readonly TrialTierKey[] = TRIAL_TIERS.map((t) => t.key);
  assert.deepEqual([...tierKeys], ['meadow', 'hollow', 'rift', 'mythic', 'bossrush']);

  for (const tierKey of tierKeys) {
    const tierDef = TRIAL_TIERS.find((t) => t.key === tierKey)!;
    for (const [grade, expectedLetter, expectedAccent] of gradeExpectations) {
      const card = trialVictoryCardModel({
        tierKey,
        grade,
        wavesCleared: tierDef.waves.length,
        durationSec: 127,
        coins: 350,
        xp: 780,
        itemCount: 3,
        remaining: 0.75,
      });
      assert.ok(card, `${tierKey}/${grade}: produces trial victory card`);
      assert.equal(card.kind, 'trial');
      assert.equal(card.gradeLetter, expectedLetter, `${tierKey}/${grade}: gradeLetter is ${expectedLetter}`);
      assert.equal(card.badge, expectedLetter, `${tierKey}/${grade}: badge is ${expectedLetter}`);
      assert.equal(card.accent, expectedAccent, `${tierKey}/${grade}: accent matches ${expectedAccent}`);
      assert.equal(card.durationText, '2:07');
      assert.equal(card.auraLabel, null);
      assert.ok(card.title.length > 0);
      assert.ok(card.subtitle.includes('2:07'), `${tierKey}/${grade}: subtitle includes formatted duration`);
      assert.ok(card.detailLine.includes('350') && card.detailLine.includes('780'), `${tierKey}/${grade}: detailLine includes coin/xp rewards`);
      assertAllDisplayStringsSafe(card, `trialVictoryCard(${tierKey}/${grade})`);
    }
  }

  // Trial card without items & expired/unknown suppression
  const noItemTrial = trialVictoryCardModel({
    tierKey: 'meadow',
    grade: 'gold',
    durationSec: 64,
    coins: 90,
    xp: 200,
    itemCount: 0,
    remaining: 0.5,
  });
  assert.ok(noItemTrial);
  assert.equal(noItemTrial.gradeLetter, 'A');
  assertAllDisplayStringsSafe(noItemTrial, 'trialVictoryCard(no-items)');

  assert.equal(trialVictoryCardModel({ tierKey: 'mythic', grade: 'mythic', remaining: 0 }), null);
  assert.equal(trialVictoryCardModel({ tierKey: 'unknown_tier', grade: 'mythic', remaining: 0.8 }), null);

  // 2f. hudModel forwards victoryCard cleanly
  const rpg = new RpgMirror();
  const baseHudInput = {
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
    dim: 2,
    boss: null,
  };

  assert.equal(hudModel({ ...baseHudInput, victoryCard: null }).victoryCard, null);
  assert.equal(
    hudModel({ ...baseHudInput, victoryCard: { kind: 'boss', bossKey: 'b_void', remaining: 0 } }).victoryCard,
    null,
  );

  const hudWithBoss = hudModel({
    ...baseHudInput,
    victoryCard: { kind: 'boss', bossKey: 'b_void', kills: 3, durationSec: 142, remaining: 0.8 },
  });
  assert.ok(hudWithBoss.victoryCard, 'hudModel forwards active boss victoryCard');
  assert.equal(hudWithBoss.victoryCard.kind, 'boss');
  assert.equal(hudWithBoss.victoryCard.title, 'Kāla-Nāsa');
  assert.equal(hudWithBoss.victoryCard.badge, 'T6');

  const hudWithTrial = hudModel({
    ...baseHudInput,
    victoryCard: {
      kind: 'trial',
      tierKey: 'bossrush',
      grade: 'mythic',
      wavesCleared: 4,
      durationSec: 215,
      coins: 900,
      xp: 2200,
      itemCount: 5,
      remaining: 0.9,
    },
  });
  assert.ok(hudWithTrial.victoryCard, 'hudModel forwards active trial victoryCard');
  assert.equal(hudWithTrial.victoryCard.kind, 'trial');
  assert.equal(hudWithTrial.victoryCard.gradeLetter, 'S');
});

// ============================================================================
// 3. Interactive Journal Standing <-> Atlas Spread Audit (320x240 & 480x270)
// ============================================================================

const ATLAS_WORDS: AtlasSpreadWords = {
  title: 'Atlas',
  standingTab: 'Standing',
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

function toAtlasRows(entries: readonly AtlasDestinationModel[]): AtlasRowView[] {
  return entries.map((d) => ({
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
}

function createInteractiveAtlasJournal(input: Omit<WaystoneTravelInput, 'activeGroup'>) {
  const state = {
    standingMode: 'standing' as StandingMode,
    activeGroup: 'all' as AtlasRealmGroup,
    rowIdx: 0,
    scroll: 0,
    travelCalls: [] as string[],
  };

  const buildView = (): JournalView => {
    const model = waystoneTravelModel({ ...input, activeGroup: state.activeGroup });
    const rows = toAtlasRows(model.entries);
    const maxScroll = Math.max(0, rows.length - ATLAS_LIST_VISIBLE);
    state.scroll = Math.max(0, Math.min(maxScroll, state.scroll));
    state.rowIdx = rows.length ? Math.max(0, Math.min(rows.length - 1, state.rowIdx)) : 0;

    const atlas: AtlasSpreadView = {
      activeGroup: model.activeGroup,
      rows,
      rowIdx: state.rowIdx,
      scroll: state.scroll,
      tallyText: `${model.counts.unlocked}/${model.counts.all} Open - ${model.counts.bossesDefeated}/${model.counts.bossesTotal} Bosses`,
      chargesText: `Charges: ${model.freeCharges + model.waystoneCharges} Free / ${model.recallStones} Recall`,
      words: ATLAS_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onGroup: (g) => {
        state.activeGroup = g;
        state.rowIdx = 0;
        state.scroll = 0;
      },
      onRow: (i) => {
        state.rowIdx = Math.max(0, Math.min(Math.max(0, rows.length - 1), i));
        if (state.rowIdx < state.scroll) state.scroll = state.rowIdx;
        else if (state.rowIdx >= state.scroll + ATLAS_LIST_VISIBLE) {
          state.scroll = state.rowIdx - ATLAS_LIST_VISIBLE + 1;
        }
      },
      onScroll: (d) => {
        state.scroll = Math.max(0, Math.min(maxScroll, state.scroll + d));
      },
      onTravel: (destId) => {
        state.travelCalls.push(destId);
      },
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
            { text: 'Domain Gate attunement', state: 'next' },
            { text: 'Master Forge blessing', state: 'later' },
          ],
        },
      ],
      people: 0,
      standingMode: state.standingMode,
      onStandingMode: (mode) => {
        state.standingMode = mode;
      },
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

test('Journal Standing <-> Atlas spread renders cleanly with 5 tabs, 7 Awakening spreads, interactive filters/scroll/travel & zero overlaps/tofu across 320x240 and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');

  const endgameFlags = new Set([
    'boss:1',
    'boss:3',
    'boss:5',
    'boss:8',
    'domain:moonsword',
    'domain:void',
  ]);
  const rpg = new RpgMirror();
  rpg.town = {
    rank: 4,
    score: 1200,
    housed: 6,
    bosses: 8,
    acts: 3,
    aura: 4,
    freeCharges: 2,
    hub: [12, 64, -8],
    bounties: [],
  };
  rpg.pylons = [
    [0, 12, 64, -8],
    [1, 32, 62, -16],
    [2, -8, 152, 24],
  ];

  const violations: string[] = [];

  const auditBook = (view: JournalView, ui: Ui, w: number, h: number, tag: string): { screen: Node; nodes: AbsNode[] } => {
    const screen = journalScreen(view, ui);
    assert.equal(screen.w, w, `${tag}: screen width matches ${w}`);
    assert.equal(screen.h, h, `${tag}: screen height matches ${h}`);

    const pages = extractBookPages(screen);
    assert.ok(pages.left.length > 0 && pages.right.length > 0, `${tag}: both book pages non-empty`);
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
    const harness = createInteractiveAtlasJournal({
      dim: 2,
      flags: endgameFlags,
      rpg,
      playerLevel: 50,
      waystoneCharges: 2,
      recallStones: 1,
    });

    // 1. Standing mode -> exposes jr.standing.atlas pill -> click toggles to Atlas mode
    const stAudit = auditBook(harness.buildView(), ui, w, h, `standing/${w}x${h}`);
    const openAtlasBtn = stAudit.nodes.find((n) => n.id === 'jr.standing.atlas');
    assert.ok(openAtlasBtn, `${w}x${h}: Standing page exposes jr.standing.atlas toggle`);
    activateNode(openAtlasBtn.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: clicking jr.standing.atlas enters atlas mode`);

    // 2. Atlas mode -> verify jr.atlas.standing round-trip back to Standing and back to Atlas
    const atlAudit0 = auditBook(harness.buildView(), ui, w, h, `atlas-all/${w}x${h}`);
    const backStandingBtn = atlAudit0.nodes.find((n) => n.id === 'jr.atlas.standing');
    assert.ok(backStandingBtn, `${w}x${h}: Atlas page exposes jr.atlas.standing toggle`);
    activateNode(backStandingBtn.node);
    assert.equal(harness.state.standingMode, 'standing', `${w}x${h}: jr.atlas.standing returns to standing mode`);
    const stBack = auditBook(harness.buildView(), ui, w, h, `standing-back/${w}x${h}`);
    activateNode(stBack.nodes.find((n) => n.id === 'jr.standing.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    // 3. Test scrolling down and back up on 'all' (21 rows > 5 visible)
    const atlAll = auditBook(harness.buildView(), ui, w, h, `atlas-all-scroll0/${w}x${h}`);
    const downBtn = atlAll.nodes.find((n) => n.id === 'jr.atlas.down');
    assert.ok(downBtn, `${w}x${h}: 'all' group exposes jr.atlas.down scroll arrow`);
    assert.equal(atlAll.nodes.some((n) => n.id === 'jr.atlas.up'), false, `${w}x${h}: jr.atlas.up hidden at scroll=0`);
    activateNode(downBtn.node);
    assert.equal(harness.state.scroll, 1, `${w}x${h}: jr.atlas.down increments scroll to 1`);

    const atlScrolled = auditBook(harness.buildView(), ui, w, h, `atlas-all-scroll1/${w}x${h}`);
    const upBtn = atlScrolled.nodes.find((n) => n.id === 'jr.atlas.up');
    assert.ok(upBtn, `${w}x${h}: jr.atlas.up appears when scroll > 0`);
    activateNode(upBtn.node);
    assert.equal(harness.state.scroll, 0, `${w}x${h}: jr.atlas.up decrements scroll back to 0`);

    // 4. Click jr.atlas.travel on Hearth Sanctuary (row 0 in 'all')
    const atlHearth = auditBook(harness.buildView(), ui, w, h, `atlas-hearth/${w}x${h}`);
    const travelHearth = atlHearth.nodes.find((n) => n.id === 'jr.atlas.travel');
    assert.ok(travelHearth, `${w}x${h}: jr.atlas.travel button mounted`);
    activateNode(travelHearth.node);
    assert.equal(harness.state.travelCalls.at(-1), 'hearth_sanctuary', `${w}x${h}: travel fires with hearth_sanctuary`);

    // 5. Click ALL 6 realm filter chips and audit every visible row
    for (const grp of ATLAS_GROUP_KEYS) {
      const cur = auditBook(harness.buildView(), ui, w, h, `atlas-pre-${grp}/${w}x${h}`);
      const chip = cur.nodes.find((n) => n.id === `jr.atlas.g.${grp}`);
      assert.ok(chip, `${w}x${h}: realm filter chip jr.atlas.g.${grp} exists`);
      activateNode(chip.node);
      assert.equal(harness.state.activeGroup, grp, `${w}x${h}: activeGroup switched to ${grp}`);

      const afterGrp = auditBook(harness.buildView(), ui, w, h, `atlas-grp-${grp}/${w}x${h}`);
      const rowNodes = afterGrp.nodes.filter((n) => n.id.startsWith('jr.atlas.row.'));
      assert.ok(rowNodes.length > 0 && rowNodes.length <= ATLAS_LIST_VISIBLE, `${w}x${h}/${grp}: 1..5 visible rows`);

      // Click the last visible row in this group and audit layout
      activateNode(rowNodes[rowNodes.length - 1].node);
      auditBook(harness.buildView(), ui, w, h, `atlas-grp-${grp}-last/${w}x${h}`);
    }

    // 6. On 'domains' group (5 rows), row 4 is dom_void (Kāla-Nāsa) -> click Fast Travel
    assert.equal(harness.state.activeGroup, 'domains');
    assert.equal(harness.state.rowIdx, 4, `${w}x${h}: last row of domains is index 4 (dom_void)`);
    const domVoidAudit = auditBook(harness.buildView(), ui, w, h, `atlas-dom-void/${w}x${h}`);
    const travelVoid = domVoidAudit.nodes.find((n) => n.id === 'jr.atlas.travel');
    assert.ok(travelVoid, `${w}x${h}: dom_void mounts jr.atlas.travel`);
    activateNode(travelVoid.node);
    assert.equal(harness.state.travelCalls.at(-1), 'dom_void', `${w}x${h}: Fast Travel fires with dom_void`);

    // 7. Keyboard navigation in Atlas mode (ArrowLeft / ArrowRight cycles realm groups; ArrowUp / ArrowDown moves row)
    domVoidAudit.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.activeGroup, 'all', `${w}x${h}: ArrowRight wraps from domains to all`);
    const keyScreen = auditBook(harness.buildView(), ui, w, h, `atlas-key-right/${w}x${h}`);
    keyScreen.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.rowIdx, 1, `${w}x${h}: ArrowDown advances Atlas row to 1`);
    auditBook(harness.buildView(), ui, w, h, `atlas-key-down/${w}x${h}`);

    // 8. Verify locked destination disables Fast Travel button (does NOT fire onTravel)
    const lockedHarness = createInteractiveAtlasJournal({
      dim: 0,
      flags: new Set<string>(),
      rpg: null,
      playerLevel: 1,
      waystoneCharges: 0,
      recallStones: 0,
    });
    lockedHarness.state.standingMode = 'atlas';
    lockedHarness.state.activeGroup = 'domains';
    lockedHarness.state.rowIdx = 4; // dom_void locked at level 1
    const lockedAudit = auditBook(lockedHarness.buildView(), ui, w, h, `atlas-locked-void/${w}x${h}`);
    const lockedTravelBtn = lockedAudit.nodes.find((n) => n.id === 'jr.atlas.travel');
    assert.ok(lockedTravelBtn, `${w}x${h}: locked destination still renders disabled jr.atlas.travel button`);
    activateNode(lockedTravelBtn.node);
    assert.equal(lockedHarness.state.travelCalls.length, 0, `${w}x${h}: disabled travel button does not invoke onTravel`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas spread layout/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. HUD Victory Celebration Card Zero-Overlap Audit (320x240, 400x240, 427x240, 480x270)
// ============================================================================

function buildVictoryStressHudView(opts: {
  victoryCard: VictoryCardHud;
  weather: WeatherHud;
  worldEvent: WorldEventHud;
  combatCallout: CombatCalloutHud;
  toasts: ToastView[];
  stateCount?: number;
}): HudView {
  const allStates: HudView['states'] = [
    ...FLASK_BUFF_KEYS.map((fk, idx) => ({
      icon: fk,
      good: true,
      seconds: 45 + idx * 15,
      accent: FLASK_META[fk].accent,
      tag: FLASK_META[fk].tag,
    })),
    {
      icon: 'state_burn',
      good: false,
      seconds: 9,
      stacks: 2,
    },
  ];
  const states = opts.stateCount !== undefined ? allStates.slice(0, opts.stateCount) : allStates;

  return {
    hidden: false,
    compass: {
      heading: 135,
      marks: [],
      night: { n: 5, of: 8 },
      place: 'The Islands',
    },
    bars: [],
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    combatCallout: opts.combatCallout,
    victoryCard: opts.victoryCard,
    look: null,
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 50, life: 0.94, place: 'The Islands', bars: 3 },
      { seat: 2, name: 'Taro', level: 48, life: 0.82, place: 'The Islands', bars: 3 },
    ],
    states,
    tracker: {
      step: 'Claim Rift Trophy',
      have: '4 of 5',
      progress: { frac: 0.8, act: 4 },
    },
    toasts: opts.toasts,
    banner: null,
    feed: [
      { text: '+1 Void Crown', c: 'violet.lt', name: 'Void Crown', short: '+1 Void Crown' },
      { text: '+3 Astral Shard', c: 'cyan.lt', name: 'Astral Shard', short: '+3 Astral Shard' },
    ],
    saved: null,
    chat: [
      { from: 'Wren', seat: 1, text: 'Domain cleared' },
    ],
    entry: false,
    hit: 'none',
    held: { text: 'Solstice Lance +5', c: 'ember.hi' },
    defence: '56',
    lees: '4280',
    life: { now: 210, max: 220 },
    hunger: { now: 18, max: 20 },
    arm: { now: 95, max: 100 },
    level: '50',
    practice: 0.84,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.88, dash: 0.72, res: 1, skill: 1, skillCount: 4, concerto: 0.94 },
    marks: [],
  };
}

test('HUD victory-card renders Boss Victory (Kāla-Nāsa) & Crucible Trial S-Grade Clear with ZERO overlaps & ZERO tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const bossModel = bossVictoryCardModel({
    bossKey: 'b_void',
    kills: 3,
    durationSec: 164,
    remaining: 0.86,
  })!;
  assert.ok(bossModel, 'Kāla-Nāsa boss victory model created');

  const trialModel = trialVictoryCardModel({
    tierKey: 'mythic',
    grade: 'mythic',
    wavesCleared: 5,
    durationSec: 138,
    coins: 420,
    xp: 950,
    itemCount: 4,
    remaining: 0.78,
  })!;
  assert.ok(trialModel, 'Mythic S-grade trial victory model created');

  const cards: readonly [string, VictoryCardHud][] = [
    ['boss-void', bossModel],
    ['trial-S', trialModel],
  ];

  const weatherKinds: readonly Exclude<WeatherKind, 'clear'>[] = ['storm', 'rift_squall'];
  const events: readonly WorldEventHud[] = [
    {
      id: 'blood_eclipse',
      name: 'Blood-Eclipse',
      progress: 0.35,
      remainingSec: 78,
      tag: '+16% Crit',
    },
    {
      id: 'astral_convergence',
      name: 'Astral Surge',
      progress: 0.5,
      remainingSec: 60,
      tag: '+25% Res',
    },
  ];

  const callM = combatCalloutModel({ kind: 'resonance', remaining: 0.82, combo: 4 })!;
  const callout: CombatCalloutHud = {
    kind: callM.kind,
    label: callM.label,
    shortLabel: callM.shortLabel,
    remaining: callM.remaining,
    combo: callM.combo,
  };

  const toasts: ToastView[] = [
    {
      frame: 'violet.lt',
      icon: 'mark:guide',
      title: 'Trophy Claimed',
      line: 'Shattered Night Crown',
    },
  ];

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    for (const [cardTag, victoryCard] of cards) {
      for (const wxKind of weatherKinds) {
        const wxM = weatherHudModel({ kind: wxKind, intensity: 0.92 })!;
        const weather: WeatherHud = {
          kind: wxM.kind,
          label: wxM.label,
          shortLabel: wxM.shortLabel,
          intensity: wxM.intensity,
          severe: wxM.severe,
        };

        for (const worldEvent of events) {
          for (const stateCount of [4, 7] as const) {
            const tag = `${w}x${h}/${cardTag}/${wxKind}/${worldEvent.id}/st${stateCount}`;
            const view = buildVictoryStressHudView({
              victoryCard,
              weather,
              worldEvent,
              combatCallout: callout,
              toasts,
              stateCount,
            });

            const parts = hudParts(ui, view);
            const screen = hudScreen(view, ui);
            assert.equal(screen.w, w);
            assert.equal(screen.h, h);

            // Every HUD part stays strictly on-stage with integer bounds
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
            }

            const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
            const vcNode = byId('victory-card');
            const weatherNode = byId('weather');
            const worldEventNode = byId('world-event');
            const calloutNode = byId('combat-callout');
            const heldNode = byId('held');
            const combatNode = byId('combat');
            const crewNode = byId('crew');
            const hotbarNode = byId('hotbar');
            const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w >= 182);
            const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);

            assert.ok(vcNode, `${tag}: victory-card node is mounted`);
            assert.equal(vcNode.h, 44, `${tag}: victory-card height is 44`);
            assert.ok(weatherNode, `${tag}: weather node mounted`);
            assert.ok(worldEventNode, `${tag}: world-event node mounted`);
            assert.ok(calloutNode, `${tag}: combat-callout node mounted`);
            assert.ok(heldNode, `${tag}: held node mounted`);
            assert.ok(combatNode, `${tag}: combat strip mounted`);
            assert.ok(crewNode, `${tag}: crew node mounted`);
            assert.ok(hotbarNode, `${tag}: hotbar node mounted`);
            assert.ok(compassNode, `${tag}: compass node mounted`);
            assert.ok(statusNodes.length >= 4, `${tag}: flask/status frames mounted`);

            // Paint victory-card solo onto auditing surface (catches any TEXT or SMALL tofu)
            const vcSurf = makeAuditingSurface(w, h, `${tag}/vc-solo`, violations);
            paintTree(vcNode, vcSurf);
            assert.ok(countPaintedPixels(vcSurf) > 0, `${tag}: victory-card paints non-zero pixels`);

            // ZERO bounding-box overlaps between victory-card and EVERY other HUD element
            for (let i = 0; i < parts.length; i++) {
              const peer = parts[i];
              if (peer === vcNode) continue;
              // Skip full-stage screen washes if any
              if (peer.w === w && peer.h === h) continue;
              if (rectsOverlap(vcNode, peer)) {
                const peerLabel = peer.id || `anon#${i}(${peer.x},${peer.y},${peer.w}x${peer.h})`;
                violations.push(
                  `${tag}: victory-card (${vcNode.x},${vcNode.y},${vcNode.w}x${vcNode.h}) overlaps ${peerLabel} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
                );
              }
            }

            // Paint full HUD screen onto auditing surface (zero tofu across entire HUD)
            const fullSurf = makeAuditingSurface(w, h, `${tag}/full-hud`, violations);
            paintTree(screen, fullSurf);
            assert.ok(countPaintedPixels(fullSurf) > 0, `${tag}: full HUD paints non-zero pixels`);
          }
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `HUD victory-card layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
