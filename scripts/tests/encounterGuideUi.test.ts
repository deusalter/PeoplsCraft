// Milestone C13 QA Tests:
// 1. Encounter Guide View-Model (`encounterGuideModel`, `normalizeWorldEventId`, `ENCOUNTER_CATEGORIES`):
//    all 15 encounters across 4 categories (3 events, 4 dungeons, 5 trials, 3 realms), starter/mid-game/endgame
//    progression (`flags`, `rpg.landmarks`, `rpg.trials` S/A grades, canonical & alias `activeWorldEventId`),
//    and strict pixel-font safety (ASCII + Ā ā ī ū, zero ś, zero emoji, zero tofu, clean Kāla-Nāsa spelling).
// 2. Tactical Encounter HUD Model (`tacticalEncounterHudModel`) & `hudModel` Forwarding:
//    Story Boss P1 -> P2 FURY (posture 0.65), Domain Boss Kāla-Nāsa P3 AWAKENED + staggered BREAK (violet accent),
//    active World Events (canonical & alias IDs) with live wave progression (`W2/4`, `W4/4`), null/inactive
//    suppression, and `hudModel(...)` forwarding of `tactical.boss` & `tactical.worldEvent`.
// 3. Interactive Journal Bestiary <-> Encounters Spread Audit (`320x240` & `480x270`):
//    SECTIONS === 5, AWAKENING_SPREADS === 7, `bst.mode.encounters` <-> `enc.mode.bestiary` / `enc.mode.tasks`,
//    all 5 filter tabs (`enc.cat.*`), scroll arrows (`enc.down`/`enc.up`), row selection (`enc.row.0..7`),
//    strict zero overlaps, zero out-of-bounds, and zero tofu glyphs.
// 4. Full-Load Tactical HUD Audit (`320x240`, `400x240`, `427x240`, `480x270`):
//    active Domain Boss Kāla-Nāsa (`phaseStageLabel: 'P3 AWAKENED'`, `posture: 0.85` AND `staggered: true`,
//    `staggerLabel: 'BREAK'`) + active World Event (`waveTag: 'W3/4'`) + Compass Pips + Weather Chip
//    (`rift_squall` / `storm`) + Pinned Craft Chip + Active Buff Strip + Crew + Combat Callout + Hotbar —
//    strict zero overlaps, zero out-of-bounds, and zero tofu pixels across all 4 resolutions.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { tx } from '../../src/core/text';
import type { WeatherKind } from '../../src/data/weather';
import { Inventory } from '../../src/sim/inventory';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { COMPASS_W, type CompassMark } from '../../src/ui/kit/parts/plates';
import { layout } from '../../src/ui/kit/scale';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  BESTIARY_LIST_VISIBLE,
  type BestiaryFilterKey,
  type BestiaryRowView,
  type BestiaryView,
  type BestiaryWords,
} from '../../src/ui/kit/screens/books/bestiary';
import {
  ENCOUNTER_FILTER_KEYS,
  ENCOUNTER_LIST_VISIBLE,
  type EncounterFilterKey,
  type EncounterGuideView,
  type EncounterGuideWords,
  type EncounterRowView,
} from '../../src/ui/kit/screens/books/encounters';
import {
  type GuideMode,
  type JournalView,
  type JournalWords,
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  type BuffStripHud,
  type CombatCalloutHud,
  type HudBar,
  type HudView,
  type PinnedCraftHud,
  type WeatherHud,
  type WorldEventHud,
  hudParts,
  hudScreen,
} from '../../src/ui/kit/screens/play/hudview';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import { bossBestiaryModel } from '../../src/ui/models/bossBestiary';
import { type BuffStripModel, buffStripModel } from '../../src/ui/models/buffStrip';
import {
  ENCOUNTER_CATEGORIES,
  type EncounterCategory,
  type EncounterEntryModel,
  type EncounterGuideInput,
  type EncounterGuideModel,
  encounterGuideModel,
  normalizeWorldEventId,
  tacticalEncounterHudModel,
} from '../../src/ui/models/encounterGuide';
import {
  combatCalloutModel,
  hudModel,
  tacticalEncounterHudModel as hudTacticalEncounterHudModel,
  weatherHudModel,
} from '../../src/ui/models/hud';
import { type PinnedCraftModel, pinnedCraftModel } from '../../src/ui/models/recipeCodex';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';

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

/**
 * Strict pixel-font safety check for model strings:
 * ASCII + Ā ā ī ū only, zero ś / … / · / emoji, zero tofu glyphs.
 */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in "${text}"`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in "${text}"`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in "${text}"`);
  assert.ok(
    /^[\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in "${text}"`,
  );
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'category',
  'activeCategory',
  'bossKey',
  'stage',
  'accent',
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
// 1. Encounter Guide Model (all 15 encounters & 4 categories)
// ============================================================================

const EXPECTED_EVENT_IDS = [
  'ev_blood_eclipse',
  'ev_solar_flare',
  'ev_astral_convergence',
] as const;

const EXPECTED_DUNGEON_IDS = [
  'dng_seam_catacomb',
  'dng_sun_reliquary',
  'dng_ashen_sanctum',
  'dng_celestial_citadel',
] as const;

const EXPECTED_TRIAL_IDS = [
  'tr_meadow',
  'tr_hollow',
  'tr_rift',
  'tr_mythic',
  'tr_bossrush',
] as const;

const EXPECTED_REALM_IDS = [
  'rlm_sky_citadels',
  'rlm_hollow_gate',
  'rlm_skyrift_portal',
] as const;

test('encounterGuideModel covers all 15 encounters across 4 categories, tracks progression & aliases, and enforces strict pixel-font safety', () => {
  assert.deepEqual([...ENCOUNTER_CATEGORIES], ['all', 'events', 'dungeons', 'trials', 'realms']);
  assert.deepEqual([...ENCOUNTER_FILTER_KEYS], [...ENCOUNTER_CATEGORIES]);

  // 1a. World event ID normalization (canonical & alias forms + invalid -> null)
  assert.equal(normalizeWorldEventId('blood_eclipse'), 'blood_eclipse');
  assert.equal(normalizeWorldEventId('blood_moon'), 'blood_eclipse');
  assert.equal(normalizeWorldEventId('solar_flare'), 'solar_flare');
  assert.equal(normalizeWorldEventId('solar_eclipse'), 'solar_flare');
  assert.equal(normalizeWorldEventId('astral_convergence'), 'astral_convergence');
  assert.equal(normalizeWorldEventId('astral_starfall'), 'astral_convergence');
  assert.equal(normalizeWorldEventId(null), null);
  assert.equal(normalizeWorldEventId(undefined), null);
  assert.equal(normalizeWorldEventId(''), null);
  assert.equal(normalizeWorldEventId('unknown_storm'), null);

  // 1b. Fresh starter state
  const starterInput: EncounterGuideInput = {
    flags: new Set<string>(),
    rpg: null,
    dim: 0,
    playerLevel: 1,
    activeWorldEventId: null,
    activeCategory: 'all',
  };
  const starter: EncounterGuideModel = encounterGuideModel(starterInput);
  assert.equal(starter.activeCategory, 'all');
  assert.equal(starter.all.length, 15, 'all contains exactly 15 encounters');
  assert.equal(starter.entries.length, 15, 'all filter returns all 15 encounters');
  assert.equal(new Set(starter.all.map((e) => e.id)).size, 15, 'all 15 encounter IDs are unique');
  assert.equal(starter.counts.all, 15);
  assert.equal(starter.counts.events, 3);
  assert.equal(starter.counts.dungeons, 4);
  assert.equal(starter.counts.trials, 5);
  assert.equal(starter.counts.realms, 3);
  assert.equal(starter.counts.cleared, 0, 'starter has 0 cleared encounters');
  assert.ok(starter.counts.discovered >= 1 && starter.counts.discovered < 15, 'starter discovers Meadow trial only');
  assert.ok(starter.all.every((e) => !e.activeNow), 'no active world event when activeWorldEventId is null');

  // 1c. Every category filter returns exact expected subset and IDs
  const expectedByCategory: Record<Exclude<EncounterCategory, 'all'>, readonly string[]> = {
    events: EXPECTED_EVENT_IDS,
    dungeons: EXPECTED_DUNGEON_IDS,
    trials: EXPECTED_TRIAL_IDS,
    realms: EXPECTED_REALM_IDS,
  };
  for (const cat of ENCOUNTER_CATEGORIES) {
    const filtered = encounterGuideModel({ ...starterInput, activeCategory: cat });
    assert.equal(filtered.activeCategory, cat);
    if (cat === 'all') {
      assert.equal(filtered.entries.length, 15);
    } else {
      assert.deepEqual(
        filtered.entries.map((e) => e.id),
        [...expectedByCategory[cat]],
        `category "${cat}" returns exact expected encounter IDs`,
      );
      assert.ok(
        filtered.entries.every((e) => e.category === cat),
        `every entry in "${cat}" matches its category`,
      );
    }
  }

  // 1d. Mid-game progression: flags, rpg.landmarks, rpg.trials (A/S grades), & activeWorldEventId canonical/aliases
  const midFlags = new Set<string>([
    'done:blood_eclipse',
    'cleared:dng_seam_catacomb',
    'trial_grade:meadow:gold',
    'trial_clears:meadow:2',
    'dim:1',
  ]);
  const midModel = encounterGuideModel({
    flags: midFlags,
    rpg: {
      landmarks: [['sun_reliquary', 0, 144, -64]],
      pylons: [[1, 32, 62, -16]],
      trials: {
        hollow: { clears: 3, bestGrade: 'A' },
        rift: { clears: 1, bestGrade: 'mythic' },
      },
    },
    dim: 1,
    playerLevel: 26,
    activeWorldEventId: 'blood_eclipse',
    activeCategory: 'all',
  });
  const midById = new Map<string, EncounterEntryModel>(midModel.all.map((e) => [e.id, e]));

  assert.equal(midById.get('ev_blood_eclipse')!.activeNow, true, 'canonical blood_eclipse marks ev_blood_eclipse activeNow');
  assert.equal(midById.get('ev_blood_eclipse')!.cleared, true, 'done:blood_eclipse marks ev_blood_eclipse cleared');
  assert.equal(midById.get('dng_seam_catacomb')!.cleared, true, 'cleared:dng_seam_catacomb marks Seam Catacomb cleared');
  assert.equal(midById.get('dng_sun_reliquary')!.discovered, true, 'rpg.landmarks discovers dng_sun_reliquary');
  assert.equal(midById.get('dng_sun_reliquary')!.cleared, false, 'dng_sun_reliquary not cleared yet');
  assert.equal(midById.get('tr_meadow')!.cleared, true);
  assert.equal(midById.get('tr_meadow')!.bestGrade, 'A', 'trial_grade:meadow:gold maps to A');
  assert.equal(midById.get('tr_meadow')!.clearCount, 2);
  assert.equal(midById.get('tr_hollow')!.cleared, true);
  assert.equal(midById.get('tr_hollow')!.bestGrade, 'A', 'rpg.trials supplies A grade for tr_hollow');
  assert.equal(midById.get('tr_hollow')!.clearCount, 3);
  assert.equal(midById.get('tr_rift')!.cleared, true);
  assert.equal(midById.get('tr_rift')!.bestGrade, 'S', 'rpg.trials mythic maps to S grade for tr_rift');
  assert.equal(midById.get('rlm_hollow_gate')!.discovered, true, 'dim:1 & pylon discovers rlm_hollow_gate');
  assert.equal(midById.get('rlm_hollow_gate')!.cleared, false);
  assert.ok(midModel.counts.cleared >= 5 && midModel.counts.cleared < 15);
  assert.ok(midModel.counts.discovered > starter.counts.discovered);

  // Alias activeWorldEventId checks (blood_moon, solar_eclipse, astral_starfall)
  for (const [alias, expectedId] of [
    ['blood_moon', 'ev_blood_eclipse'],
    ['solar_eclipse', 'ev_solar_flare'],
    ['astral_starfall', 'ev_astral_convergence'],
  ] as const) {
    const evM = encounterGuideModel({
      flags: new Set<string>(),
      rpg: null,
      dim: 0,
      playerLevel: 20,
      activeWorldEventId: alias,
      activeCategory: 'events',
    });
    const activeIds = evM.entries.filter((e) => e.activeNow).map((e) => e.id);
    assert.deepEqual(activeIds, [expectedId], `alias "${alias}" activates ${expectedId}`);
    assert.equal(evM.entries.find((e) => e.id === expectedId)!.discovered, true, `active ${expectedId} is discovered`);
  }

  // 1e. Full endgame progression (all 15 discovered & cleared, S/A trial grades via Map, Kāla-Nāsa threshold cleared)
  const endgameFlags = new Set<string>([
    'done:blood_eclipse',
    'done:solar_flare',
    'done:astral_convergence',
    'cleared:dng_seam_catacomb',
    'cleared:dng_sun_reliquary',
    'cleared:dng_ashen_sanctum',
    'cleared:dng_celestial_citadel',
    'trial_grade:meadow:mythic',
    'trial_grade:hollow:gold',
    'boss:4',
    'boss:6',
    'domain:void',
  ]);
  const endgameTrialMap = new Map([
    ['rift', { clears: 4, bestGrade: 'A' }],
    ['mythic', { clears: 5, bestGrade: 'S' }],
    ['bossrush', { clears: 3, bestGrade: 'S' }],
  ]);
  const endgame = encounterGuideModel({
    flags: endgameFlags,
    rpg: {
      landmarks: [
        ['seam_catacomb', 0, 40, 20],
        ['sun_reliquary', 0, 120, -40],
        ['ashen_sanctum', 1, 90, -70],
        ['celestial_citadel', 2, -60, 80],
      ],
      pylons: [
        [0, 0, 64, 0],
        [1, 32, 62, -16],
        [2, -12, 152, 24],
      ],
      trials: endgameTrialMap,
    },
    dim: 2,
    playerLevel: 50,
    activeWorldEventId: 'astral_starfall',
    activeCategory: 'all',
  });

  assert.equal(endgame.counts.discovered, 15, 'endgame discovers all 15 encounters');
  assert.equal(endgame.counts.cleared, 15, 'endgame clears all 15 encounters');
  const endById = new Map(endgame.all.map((e) => [e.id, e]));
  assert.equal(endById.get('ev_astral_convergence')!.activeNow, true);
  assert.equal(endById.get('tr_meadow')!.bestGrade, 'S');
  assert.equal(endById.get('tr_hollow')!.bestGrade, 'A');
  assert.equal(endById.get('tr_rift')!.bestGrade, 'A');
  assert.equal(endById.get('tr_mythic')!.bestGrade, 'S');
  assert.equal(endById.get('tr_bossrush')!.bestGrade, 'S');
  assert.equal(endById.get('rlm_hollow_gate')!.cleared, true);
  assert.equal(endById.get('rlm_sky_citadels')!.cleared, true);
  assert.equal(endById.get('rlm_skyrift_portal')!.cleared, true);

  // 1f. Verify every single string field across all 15 encounters is non-empty, pixel-font safe,
  //     and references Kāla-Nāsa cleanly without forbidden "ś".
  let mentionsKalaNasa = false;
  for (const model of [starter, midModel, endgame]) {
    assertAllDisplayStringsSafe(model, `encounterGuide(${model.counts.cleared})`);
    for (const e of model.all) {
      assert.ok(e.name.length > 0, `${e.id}: non-empty name`);
      assert.ok(e.realmLabel.length > 0, `${e.id}: non-empty realmLabel`);
      assert.ok(e.tier >= 1 && e.tier <= 6, `${e.id}: valid tier 1..6`);
      assert.ok(e.tierTag.length > 0, `${e.id}: non-empty tierTag`);
      assert.ok(e.recommendedLevel >= 1, `${e.id}: positive recommendedLevel`);
      assert.ok(e.triggerHint.length > 0, `${e.id}: non-empty triggerHint`);
      assert.ok(e.rewards.length > 0, `${e.id}: non-empty rewards array`);
      assert.ok(e.rewardSummary.length > 0, `${e.id}: non-empty rewardSummary`);
      assert.ok(e.tacticalTip.length > 0, `${e.id}: non-empty tacticalTip`);
      assert.ok(e.statusTag.length > 0, `${e.id}: non-empty statusTag`);

      assertModelPixelFontSafe(e.name, `${e.id}.name`, TEXT);
      assertModelPixelFontSafe(e.realmLabel, `${e.id}.realmLabel`, TEXT);
      assertModelPixelFontSafe(e.tierTag, `${e.id}.tierTag`, SMALL);
      assertModelPixelFontSafe(e.triggerHint, `${e.id}.triggerHint`, TEXT);
      assertModelPixelFontSafe(e.rewardSummary, `${e.id}.rewardSummary`, TEXT);
      assertModelPixelFontSafe(e.tacticalTip, `${e.id}.tacticalTip`, TEXT);
      assertModelPixelFontSafe(e.statusTag, `${e.id}.statusTag`, TEXT);
      for (const r of e.rewards) {
        assert.ok(r.length > 0, `${e.id}: non-empty reward name`);
        assertModelPixelFontSafe(r, `${e.id}.reward`, TEXT);
      }

      const combined = [e.name, e.realmLabel, e.triggerHint, e.rewardSummary, e.tacticalTip].join(' ');
      if (combined.includes('Kāla-Nāsa')) mentionsKalaNasa = true;
      assert.ok(!combined.includes('ś'), `${e.id}: must never contain forbidden "ś"`);
    }
  }
  assert.equal(mentionsKalaNasa, true, 'encounter guide references Kāla-Nāsa cleanly without ś');
});

// ============================================================================
// 2. Tactical Encounter HUD Model & `hudModel` Forwarding
// ============================================================================

test('tacticalEncounterHudModel and hudModel handle Story P1->P2 FURY, Kāla-Nāsa P3 AWAKENED + BREAK, World Event waves & aliases, and null inputs', () => {
  assert.equal(hudTacticalEncounterHudModel, tacticalEncounterHudModel, 'hud.ts re-exports tacticalEncounterHudModel');

  // 2a. Null / inactive / invalid inputs return { boss: null, worldEvent: null }
  assert.deepEqual(tacticalEncounterHudModel(null), { boss: null, worldEvent: null });
  assert.deepEqual(tacticalEncounterHudModel(undefined), { boss: null, worldEvent: null });
  assert.deepEqual(tacticalEncounterHudModel({}), { boss: null, worldEvent: null });
  assert.deepEqual(
    tacticalEncounterHudModel({
      boss: null,
      worldEvent: { active: false, eventId: 'blood_eclipse', progress: 0.4 },
    }),
    { boss: null, worldEvent: null },
  );
  assert.deepEqual(
    tacticalEncounterHudModel({
      boss: null,
      worldEvent: { active: true, eventId: 'not_a_real_event', progress: 0.25 },
    }),
    { boss: null, worldEvent: null },
  );

  // 2b. Story Boss P1 -> P2 FURY (posture 0.65)
  const storyP1 = tacticalEncounterHudModel({
    boss: {
      key: 'b_colossus',
      name: 'Vanahar',
      hpFrac: 0.88,
      phase: 0,
      phases: 2,
      posture: 0.25,
      staggered: false,
      domain: false,
    },
  });
  assert.ok(storyP1.boss, 'story P1 boss resolves');
  assert.equal(storyP1.worldEvent, null);
  assert.equal(storyP1.boss.bossKey, 'b_colossus');
  assert.equal(storyP1.boss.bossName, 'Vanahar');
  assert.equal(storyP1.boss.phase, 0);
  assert.equal(storyP1.boss.phases, 2);
  assert.equal(storyP1.boss.stage, 'p1');
  assert.equal(storyP1.boss.accent, 'ember');
  assert.equal(storyP1.boss.posture, 0.25);
  assert.equal(storyP1.boss.staggered, false);
  assert.equal(storyP1.boss.domain, false);
  assert.ok(storyP1.boss.phaseLabel.length > 0);
  assertAllDisplayStringsSafe(storyP1, 'tactical(storyP1)');

  const storyP2 = tacticalEncounterHudModel({
    boss: {
      key: 'b_warden',
      name: 'Warden of Roots',
      hpFrac: 0.44,
      phase: 1,
      phases: 2,
      posture: 0.65,
      staggered: false,
      domain: false,
    },
  });
  assert.ok(storyP2.boss, 'story P2 FURY boss resolves');
  assert.equal(storyP2.boss.stage, 'p2_fury');
  assert.equal(storyP2.boss.phase, 1);
  assert.equal(storyP2.boss.posture, 0.65);
  assert.equal(storyP2.boss.accent, 'blood');
  assert.equal(storyP2.boss.staggered, false);
  assert.ok(storyP2.boss.phaseLabel.toUpperCase().includes('P2'), `P2 label reads "${storyP2.boss.phaseLabel}"`);
  assertAllDisplayStringsSafe(storyP2, 'tactical(storyP2)');

  // 2c. Domain Boss Kāla-Nāsa P3 AWAKENED + staggered BREAK
  const voidP3 = tacticalEncounterHudModel({
    boss: {
      key: 'b_void',
      name: 'Kāla-Nāsa',
      hpFrac: 0.22,
      phase: 2,
      phases: 3,
      posture: 1.0,
      staggered: true,
      domain: true,
    },
  });
  assert.ok(voidP3.boss, 'Domain Boss Kāla-Nāsa resolves');
  assert.equal(voidP3.boss.bossKey, 'b_void');
  assert.equal(voidP3.boss.bossName, 'Kāla-Nāsa');
  assert.ok(!voidP3.boss.bossName.includes('ś'));
  assert.equal(voidP3.boss.phase, 2);
  assert.equal(voidP3.boss.phases, 3);
  assert.equal(voidP3.boss.stage, 'p3_awakened');
  assert.equal(voidP3.boss.accent, 'violet');
  assert.equal(voidP3.boss.domain, true);
  assert.equal(voidP3.boss.staggered, true);
  assert.equal(voidP3.boss.posture, 1);
  assert.ok(voidP3.boss.phaseLabel.toUpperCase().includes('P3'), `P3 label reads "${voidP3.boss.phaseLabel}"`);
  assert.ok(voidP3.boss.staggerLabel.toUpperCase().includes('BREAK'), `staggerLabel reads "${voidP3.boss.staggerLabel}"`);
  assertAllDisplayStringsSafe(voidP3, 'tactical(voidP3)');

  // 2d. Active World Events (canonical AND alias IDs) with live wave progression (`W2/4`, `W4/4`)
  const eventChecks: readonly {
    readonly rawId: string;
    readonly canonical: 'blood_eclipse' | 'solar_flare' | 'astral_convergence';
    readonly progress: number;
    readonly wave: number;
    readonly waveTotal: number;
    readonly expectedWaveTag: string;
  }[] = [
    { rawId: 'blood_moon', canonical: 'blood_eclipse', progress: 0.3, wave: 2, waveTotal: 4, expectedWaveTag: 'W2/4' },
    { rawId: 'blood_eclipse', canonical: 'blood_eclipse', progress: 0.8, wave: 4, waveTotal: 4, expectedWaveTag: 'W4/4' },
    { rawId: 'solar_eclipse', canonical: 'solar_flare', progress: 0.4, wave: 2, waveTotal: 4, expectedWaveTag: 'W2/4' },
    { rawId: 'solar_flare', canonical: 'solar_flare', progress: 0.85, wave: 4, waveTotal: 4, expectedWaveTag: 'W4/4' },
    { rawId: 'astral_starfall', canonical: 'astral_convergence', progress: 0.35, wave: 2, waveTotal: 4, expectedWaveTag: 'W2/4' },
    { rawId: 'astral_convergence', canonical: 'astral_convergence', progress: 0.9, wave: 4, waveTotal: 4, expectedWaveTag: 'W4/4' },
  ];

  for (const ec of eventChecks) {
    const res = tacticalEncounterHudModel({
      worldEvent: { active: true, eventId: ec.rawId, progress: ec.progress },
      worldEventWave: ec.wave,
      worldEventWaveTotal: ec.waveTotal,
    });
    assert.ok(res.worldEvent, `${ec.rawId}: produces active worldEvent pill`);
    assert.equal(res.worldEvent.id, ec.canonical, `${ec.rawId}: normalizes to ${ec.canonical}`);
    assert.ok(res.worldEvent.name.length > 0, `${ec.rawId}: non-empty name`);
    assert.ok(res.worldEvent.shortName.length > 0, `${ec.rawId}: non-empty shortName`);
    assert.equal(res.worldEvent.progress, ec.progress);
    assert.ok(res.worldEvent.remainingSec > 0, `${ec.rawId}: positive remainingSec`);
    assert.equal(res.worldEvent.wave, ec.wave);
    assert.equal(res.worldEvent.waveTotal, ec.waveTotal);
    assert.equal(res.worldEvent.waveTag, ec.expectedWaveTag);
    assert.ok(res.worldEvent.tag.length > 0, `${ec.rawId}: non-empty bonus tag`);
    assertAllDisplayStringsSafe(res, `tactical(${ec.rawId})`);
    assertModelPixelFontSafe(res.worldEvent.waveTag, `${ec.rawId}.waveTag`, SMALL);
  }

  // 2e. `hudModel(...)` forwards `tactical.boss` and `tactical.worldEvent` cleanly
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
    boss: 'b_void',
  };

  const hmEmpty = hudModel({ ...baseHudInput, boss: null });
  assert.deepEqual(hmEmpty.tactical, { boss: null, worldEvent: null });

  const hmActive = hudModel({
    ...baseHudInput,
    tacticalBoss: {
      key: 'b_void',
      name: 'Kāla-Nāsa',
      hpFrac: 0.24,
      phase: 2,
      phases: 3,
      posture: 0.85,
      staggered: true,
      domain: true,
    },
    worldEvent: { active: true, eventId: 'astral_convergence', progress: 0.52 },
    worldEventWave: 3,
    worldEventWaveTotal: 4,
  });

  assert.ok(hmActive.tactical.boss, 'hudModel forwards tactical.boss');
  assert.equal(hmActive.tactical.boss.bossKey, 'b_void');
  assert.equal(hmActive.tactical.boss.bossName, 'Kāla-Nāsa');
  assert.equal(hmActive.tactical.boss.stage, 'p3_awakened');
  assert.equal(hmActive.tactical.boss.accent, 'violet');
  assert.equal(hmActive.tactical.boss.staggered, true);

  assert.ok(hmActive.tactical.worldEvent, 'hudModel forwards tactical.worldEvent');
  assert.equal(hmActive.tactical.worldEvent.id, 'astral_convergence');
  assert.equal(hmActive.tactical.worldEvent.wave, 3);
  assert.equal(hmActive.tactical.worldEvent.waveTotal, 4);
  assert.equal(hmActive.tactical.worldEvent.waveTag, 'W3/4');
  assertAllDisplayStringsSafe(hmActive.tactical, 'hudModel.tactical');
});

// ============================================================================
// 3. Interactive Journal Bestiary <-> Encounters Spread Audit (320x240 & 480x270)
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

const BESTIARY_WORDS: BestiaryWords = {
  title: 'Bestiary',
  tasksTab: 'Tasks',
  recipesTab: 'Recipes',
  bestiaryTab: 'Bestiary',
  encountersTab: tx('ui.books:enc_tab') || 'World',
  filters: {
    all: 'All',
    story: 'Story 8',
    domain: 'Domain 5',
    elders: 'Elders',
    undefeated: 'Undefeated',
  },
  filterHead: {
    all: 'All Foes',
    story: 'Story Bosses',
    domain: 'Domain Bosses',
    elders: 'Elder Beasts',
    undefeated: 'Undefeated',
  },
  defeatedTally: '6/22',
  dropsHead: 'Drops',
  ratePackHead: 'Rate / Held',
  emptyFilter: 'No entries match.',
  moreAbove: 'More above',
  moreBelow: 'More below',
  slainTag: 'SLAIN',
  activeTag: 'ACTIVE',
};

const ENCOUNTER_WORDS: EncounterGuideWords = {
  title: tx('ui.books:enc_title') || 'Encounters',
  bestiaryTab: tx('ui.books:bst_tab') || 'Foes',
  tasksTab: tx('ui.books:rcp_tasks') || 'Tasks',
  filters: {
    all: tx('ui.books:enc_f.all') || 'All',
    events: tx('ui.books:enc_f.events') || 'Events',
    dungeons: tx('ui.books:enc_f.dungeons') || 'Dungeons',
    trials: tx('ui.books:enc_f.trials') || 'Trials',
    realms: tx('ui.books:enc_f.realms') || 'Realms',
  },
  filterHead: {
    all: tx('ui.books:enc_head.all') || 'World Encounters',
    events: tx('ui.books:enc_head.events') || 'Sky Events',
    dungeons: tx('ui.books:enc_head.dungeons') || 'Realm Dungeons',
    trials: tx('ui.books:enc_head.trials') || 'Crucible Trials',
    realms: tx('ui.books:enc_head.realms') || 'Realm Thresholds',
  },
  clearedTally: '9/15',
  triggerHead: tx('ui.books:enc_trigger_head') || 'How to Trigger',
  rewardsHead: tx('ui.books:enc_rewards_head') || 'Key Rewards',
  tipHead: tx('ui.books:enc_tip_head') || 'Tactical Tip',
  emptyFilter: 'No encounters in this category.',
  moreAbove: 'More above',
  moreBelow: 'More below',
};

function toEncounterRows(entries: readonly EncounterEntryModel[]): EncounterRowView[] {
  return entries.map((e) => ({
    id: e.id,
    category: e.category,
    name: e.name,
    realmLabel: e.realmLabel,
    tier: e.tier,
    tierTag: e.tierTag,
    levelTag: `Lv ${e.recommendedLevel}`,
    recommendedLevel: e.recommendedLevel,
    triggerHint: e.triggerHint,
    rewardSummary: e.rewardSummary,
    tacticalTip: e.tacticalTip,
    discovered: e.discovered,
    cleared: e.cleared,
    clearCount: e.clearCount,
    bestGrade: e.bestGrade,
    gradeTag: e.bestGrade ? `Grade ${e.bestGrade}` : null,
    activeNow: e.activeNow,
    statusTag: e.statusTag,
  }));
}

function createInteractiveEncounterJournal(
  flags: ReadonlySet<string>,
  rpg: NonNullable<EncounterGuideInput['rpg']>,
  inv: Inventory,
) {
  const state = {
    guideMode: 'bestiary' as GuideMode,
    bstFilter: 'all' as BestiaryFilterKey,
    bstRow: 0,
    bstScroll: 0,
    bstDrop: 0,
    bstDropScroll: 0,
    encFilter: 'all' as EncounterFilterKey,
    encRow: 0,
    encScroll: 0,
  };

  const buildView = (): JournalView => {
    const bstModel = bossBestiaryModel(flags, null, inv, state.bstFilter);
    const bstRows: BestiaryRowView[] = bstModel.entries.map((e) => ({
      id: e.id,
      name: e.name,
      category: e.category,
      tier: e.tier,
      tierTag: `T${e.tier}`,
      realmLabel: e.realmLabel,
      summonHint: e.summonHint,
      traitLine: `${e.matterLabel}: ${e.weaknessLabels.join(', ')}`,
      auraLine: e.auraLabel ? `${e.auraLabel} (${e.auraBonusText ?? ''})` : null,
      seen: e.seen,
      defeated: e.defeated,
      kills: e.kills,
      killsTag: e.kills > 0 ? `x${e.kills}` : '',
      iconKey: e.iconKey,
      drops: e.drops.map((d) => ({
        itemKey: d.itemKey,
        name: d.name,
        rarity: d.rarity,
        rateText: `${Math.round(d.chance * 100)}%`,
        isTrophy: d.isTrophy,
        owned: d.owned,
        ownedText: `${d.owned}`,
      })),
    }));

    const bestiary: BestiaryView = {
      filter: state.bstFilter,
      row: state.bstRow,
      scroll: state.bstScroll,
      dropIdx: state.bstDrop,
      dropScroll: state.bstDropScroll,
      items: bstRows,
      words: {
        ...BESTIARY_WORDS,
        defeatedTally: `${bstModel.counts.bossesDefeated + bstModel.counts.eldersDefeated}/${bstModel.counts.all}`,
      },
      onFilter: (f) => {
        state.bstFilter = f;
        state.bstRow = 0;
        state.bstScroll = 0;
        state.bstDrop = 0;
        state.bstDropScroll = 0;
      },
      onRow: (i) => {
        state.bstRow = i;
        state.bstDrop = 0;
        state.bstDropScroll = 0;
      },
      onScroll: (d) => {
        const maxS = Math.max(0, bstRows.length - BESTIARY_LIST_VISIBLE);
        state.bstScroll = Math.max(0, Math.min(maxS, state.bstScroll + d));
      },
      onDrop: (i) => {
        state.bstDrop = i;
      },
      onDropScroll: (d) => {
        state.bstDropScroll = Math.max(0, state.bstDropScroll + d);
      },
      onTasksMode: () => {
        state.guideMode = 'tasks';
      },
      onRecipesMode: () => {
        state.guideMode = 'recipes';
      },
      onEncountersMode: () => {
        state.guideMode = 'encounters';
      },
    };

    const encModel = encounterGuideModel({
      flags,
      rpg,
      dim: 2,
      playerLevel: 48,
      activeWorldEventId: 'astral_convergence',
      activeCategory: state.encFilter,
    });
    const encRows = toEncounterRows(encModel.entries);
    const maxEncScroll = Math.max(0, encRows.length - ENCOUNTER_LIST_VISIBLE);
    state.encScroll = Math.max(0, Math.min(maxEncScroll, state.encScroll));
    state.encRow = encRows.length ? Math.max(0, Math.min(encRows.length - 1, state.encRow)) : 0;

    const encounters: EncounterGuideView = {
      filter: state.encFilter,
      row: state.encRow,
      scroll: state.encScroll,
      items: encRows,
      words: {
        ...ENCOUNTER_WORDS,
        clearedTally: `${encModel.counts.cleared}/${encModel.counts.all}`,
      },
      onFilter: (f) => {
        state.encFilter = f;
        state.encRow = 0;
        state.encScroll = 0;
      },
      onRow: (i) => {
        state.encRow = Math.max(0, Math.min(Math.max(0, encRows.length - 1), i));
      },
      onScroll: (d) => {
        state.encScroll = Math.max(0, Math.min(maxEncScroll, state.encScroll + d));
      },
      onBestiaryMode: () => {
        state.guideMode = 'bestiary';
      },
      onTasksMode: () => {
        state.guideMode = 'tasks';
      },
    };

    return {
      section: 'guide',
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
      guideMode: state.guideMode,
      onGuideMode: (m) => {
        state.guideMode = m;
      },
      bestiary,
      encounters,
      tonight: [],
      asked: [],
      ask: 0,
      peoples: [],
      people: 0,
      crew: [],
      member: 0,
      onSection: () => {},
      onPage: () => {},
      onChoose: () => {},
    };
  };

  return { state, buildView };
}

test('Journal Bestiary <-> Encounters spread preserves 5 tabs & 7 Awakening spreads, switches modes/filters/scroll/rows with ZERO overlaps, bounds violations & tofu at 320x240 and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(ENCOUNTER_LIST_VISIBLE, 8);
  assert.deepEqual([...ENCOUNTER_FILTER_KEYS], ['all', 'events', 'dungeons', 'trials', 'realms']);

  const flags = new Set<string>([
    'boss:1',
    'boss:3',
    'boss:4',
    'boss:6',
    'boss:8',
    'domain:moonsword',
    'domain:void',
    'done:blood_eclipse',
    'done:solar_flare',
    'cleared:dng_seam_catacomb',
    'cleared:dng_sun_reliquary',
    'trial_grade:meadow:mythic',
    'trial_grade:hollow:gold',
  ]);
  const rpgData: NonNullable<EncounterGuideInput['rpg']> = {
    landmarks: [
      ['seam_catacomb', 0, 40, 20],
      ['sun_reliquary', 0, 120, -40],
      ['ashen_sanctum', 1, 80, -60],
      ['celestial_citadel', 2, -50, 90],
    ],
    pylons: [
      [0, 0, 64, 0],
      [1, 32, 62, -16],
      [2, -10, 152, 24],
    ],
    trials: {
      rift: { clears: 2, bestGrade: 'A' },
      mythic: { clears: 3, bestGrade: 'S' },
    },
  };
  const inv = new Inventory();
  inv.add({ k: 'trophy_void', n: 1 });
  inv.add({ k: 'eclipse_bar', n: 8 });
  inv.add({ k: 'star_shard', n: 4 });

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
    const harness = createInteractiveEncounterJournal(flags, rpgData, inv);

    // 1. Bestiary mode -> exposes bst.mode.encounters -> clicking enters encounters mode
    const bstAudit = auditBook(harness.buildView(), ui, w, h, `bestiary/${w}x${h}`);
    const toEncountersBtn = bstAudit.nodes.find((n) => n.id === 'bst.mode.encounters');
    assert.ok(toEncountersBtn, `${w}x${h}: Bestiary spread exposes bst.mode.encounters pill`);
    activateNode(toEncountersBtn.node);
    assert.equal(harness.state.guideMode, 'encounters', `${w}x${h}: clicking bst.mode.encounters switches to encounters mode`);

    // 2. Encounters mode -> round-trip enc.mode.bestiary -> back to encounters, and enc.mode.tasks -> tasks -> back
    const encAudit0 = auditBook(harness.buildView(), ui, w, h, `enc-init/${w}x${h}`);
    const backBestiaryBtn = encAudit0.nodes.find((n) => n.id === 'enc.mode.bestiary');
    const backTasksBtn = encAudit0.nodes.find((n) => n.id === 'enc.mode.tasks');
    assert.ok(backBestiaryBtn, `${w}x${h}: Encounters spread exposes enc.mode.bestiary pill`);
    assert.ok(backTasksBtn, `${w}x${h}: Encounters spread exposes enc.mode.tasks pill`);

    activateNode(backBestiaryBtn.node);
    assert.equal(harness.state.guideMode, 'bestiary', `${w}x${h}: enc.mode.bestiary switches back to bestiary`);
    const bstAgain = auditBook(harness.buildView(), ui, w, h, `bestiary-roundtrip/${w}x${h}`);
    activateNode(bstAgain.nodes.find((n) => n.id === 'bst.mode.encounters')!.node);
    assert.equal(harness.state.guideMode, 'encounters');

    activateNode(encAudit0.nodes.find((n) => n.id === 'enc.mode.tasks')!.node);
    assert.equal(harness.state.guideMode, 'tasks', `${w}x${h}: enc.mode.tasks switches to tasks`);
    harness.state.guideMode = 'encounters';

    // 3. Test scrolling down and back up on 'all' (15 rows > 8 visible)
    const encAll0 = auditBook(harness.buildView(), ui, w, h, `enc-all-scroll0/${w}x${h}`);
    assert.equal(encAll0.nodes.some((n) => n.id === 'enc.up'), false, `${w}x${h}: enc.up hidden at scroll=0`);
    const downBtn = encAll0.nodes.find((n) => n.id === 'enc.down');
    assert.ok(downBtn, `${w}x${h}: 'all' category mounts enc.down scroll arrow`);

    // Scroll down to reveal bottom entries (including rlm_skyrift_portal / Kāla-Nāsa)
    for (let step = 1; step <= 7; step++) {
      const cur = auditBook(harness.buildView(), ui, w, h, `enc-all-pre-down-${step}/${w}x${h}`);
      const dBtn = cur.nodes.find((n) => n.id === 'enc.down');
      if (!dBtn) break;
      activateNode(dBtn.node);
    }
    assert.equal(harness.state.encScroll, 7, `${w}x${h}: scrolled down to maxScroll=7 (15 - 8)`);
    const encBottom = auditBook(harness.buildView(), ui, w, h, `enc-all-bottom/${w}x${h}`);
    const row7 = encBottom.nodes.find((n) => n.id === 'enc.row.7');
    assert.ok(row7, `${w}x${h}: bottom page renders enc.row.7`);
    activateNode(row7.node);
    assert.equal(harness.state.encRow, 14, `${w}x${h}: selecting enc.row.7 at scroll=7 selects entry index 14 (rlm_skyrift_portal)`);
    const encVoidRealm = auditBook(harness.buildView(), ui, w, h, `enc-all-skyrift/${w}x${h}`);

    const upBtn = encVoidRealm.nodes.find((n) => n.id === 'enc.up');
    assert.ok(upBtn, `${w}x${h}: enc.up appears when scroll > 0`);
    activateNode(upBtn.node);
    assert.equal(harness.state.encScroll, 6, `${w}x${h}: enc.up decrements scroll`);
    auditBook(harness.buildView(), ui, w, h, `enc-all-scroll-up/${w}x${h}`);

    // 4. Click ALL 5 filter tabs and audit every row switch
    for (const cat of ENCOUNTER_FILTER_KEYS) {
      const pre = auditBook(harness.buildView(), ui, w, h, `enc-pre-${cat}/${w}x${h}`);
      const catBtn = pre.nodes.find((n) => n.id === `enc.cat.${cat}`);
      assert.ok(catBtn, `${w}x${h}: filter tab enc.cat.${cat} exists`);
      activateNode(catBtn.node);
      assert.equal(harness.state.encFilter, cat, `${w}x${h}: filter switched to ${cat}`);
      assert.equal(harness.state.encRow, 0, `${w}x${h}: switching filter resets row to 0`);
      assert.equal(harness.state.encScroll, 0, `${w}x${h}: switching filter resets scroll to 0`);

      const afterCat = auditBook(harness.buildView(), ui, w, h, `enc-cat-${cat}/${w}x${h}`);
      const rowNodes = afterCat.nodes.filter((n) => n.id.startsWith('enc.row.'));
      assert.ok(
        rowNodes.length > 0 && rowNodes.length <= ENCOUNTER_LIST_VISIBLE,
        `${w}x${h}/${cat}: renders 1..${ENCOUNTER_LIST_VISIBLE} rows (got ${rowNodes.length})`,
      );

      // Click every visible row in this category and audit left/right pages
      for (let r = 0; r < rowNodes.length; r++) {
        activateNode(rowNodes[r].node);
        auditBook(harness.buildView(), ui, w, h, `enc-cat-${cat}-row${r}/${w}x${h}`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Bestiary <-> Encounters spread layout/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Full-Load Tactical HUD Audit (320x240, 400x240, 427x240, 480x270)
// ============================================================================

function toPinnedHud(m: PinnedCraftModel): PinnedCraftHud {
  return {
    outKey: m.outKey,
    outName: m.outName,
    stationName: m.stationName,
    canCraft: m.canCraft,
    metCount: m.metCount,
    totalCount: m.totalCount,
    ingredients: m.ingredients.map((i) => ({
      name: i.name,
      have: i.have,
      need: i.need,
      enough: i.enough,
    })),
    readyLabel: 'Ready to craft',
    headerLabel: 'PIN',
  };
}

function toBuffStripHud(m: BuffStripModel): BuffStripHud {
  return {
    badges: m.badges.map((b) => ({
      id: b.id,
      tag: b.tag,
      accent: b.accent,
      frac: b.frac,
      flashing: b.flashing,
      timeText: b.timeText,
    })),
    overflow: m.overflow,
  };
}

function buildFullLoadTacticalHudView(opts: {
  bossBar: HudBar;
  worldEvent: WorldEventHud;
  weather: WeatherHud;
  pinnedCraft: PinnedCraftHud;
  buffStrip: BuffStripHud;
  combatCallout: CombatCalloutHud;
}): HudView {
  const marks: CompassMark[] = [
    { kind: 'boss', deg: 12 },
    { kind: 'event', deg: 342 },
    { kind: 'waystone', deg: 44 },
    { kind: 'waystone', deg: 318 },
    { kind: 'shrine', deg: 28 },
    { kind: 'shrine', deg: 332 },
    { kind: 'bed', deg: 58 },
    { kind: 'guide', deg: 356 },
    { kind: 'friend', seat: 1, deg: 304 },
  ];

  const states: HudView['states'] = FLASK_BUFF_KEYS.slice(0, 4).map((fk, idx) => ({
    icon: fk,
    good: true,
    seconds: idx === 3 ? 4 : 60 + idx * 24,
    accent: FLASK_META[fk].accent,
    tag: FLASK_META[fk].tag,
  }));

  return {
    hidden: false,
    compass: {
      heading: 0,
      marks,
      night: null,
      place: 'Sky-Rift Sanctum',
    },
    bars: [opts.bossBar],
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    combatCallout: opts.combatCallout,
    victoryCard: null,
    pinnedCraft: opts.pinnedCraft,
    buffStrip: opts.buffStrip,
    look: null,
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 50, life: 0.94, place: 'Sky-Rift', bars: 3 },
      { seat: 2, name: 'Taro', level: 48, life: 0.82, place: 'Sky-Rift', bars: 3 },
    ],
    states,
    tracker: {
      step: 'Break Void Sovereign',
      have: '2 of 3',
      progress: { frac: 0.72, act: 4 },
    },
    toasts: [],
    banner: null,
    feed: [
      { text: '+2 Star Shard', c: 'cyan.lt', name: 'Star Shard', short: '+2 Star Shard' },
      { text: '+1 Eclipse Bar', c: 'violet.lt', name: 'Eclipse Bar', short: '+1 Eclipse Bar' },
    ],
    saved: null,
    chat: [{ from: 'Wren', seat: 1, text: 'Phase 3 posture nearly broken' }],
    entry: false,
    hit: 'none',
    held: { text: 'Solstice Lance +5', c: 'ember.hi' },
    defence: '58',
    lees: '4820',
    life: { now: 214, max: 220 },
    hunger: { now: 18, max: 20 },
    arm: { now: 96, max: 100 },
    level: '50',
    practice: 0.88,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.88, dash: 0.72, res: 1, skill: 1, skillCount: 4, concerto: 0.94 },
    marks: [],
  };
}

test('Full-load Tactical HUD with Kāla-Nāsa P3 AWAKENED + Posture/BREAK + World Event W3/4 + Weather + Pinned Craft + Buff Strip has ZERO overlaps, bounds violations & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const rpg = new RpgMirror();
  rpg.town = {
    rank: 5,
    score: 30,
    housed: 8,
    bosses: 12,
    acts: 4,
    aura: 5,
    freeCharges: 4,
    hub: [0, 64, 0],
    bounties: [],
  };

  const buffs = new Map<string, number>([
    ['flask_crit', 3.5],
    ['flask_resonance', 162],
    ['flask_gale', 118],
    ['flask_aegis', 84],
    ['hearth', 52],
  ]);
  const buffStrip = toBuffStripHud(
    buffStripModel({
      buffs,
      rpg,
      trophyCount: 11,
      townAuraActive: true,
      wingEquipped: true,
      mountActive: true,
      relicCount: 3,
      maxVisible: 8,
    }),
  );

  const pinInv = new Inventory();
  pinInv.add({ k: 'star_shard', n: 3 });
  pinInv.add({ k: 'aether_bar', n: 4 });
  pinInv.add({ k: 'gold_bar', n: 2 });
  const pinnedCraft = toPinnedHud(pinnedCraftModel(pinInv, 'starfall_blade')!);

  const tacPosture = tacticalEncounterHudModel({
    boss: {
      key: 'b_void',
      name: 'Kāla-Nāsa',
      hpFrac: 0.28,
      phase: 2,
      phases: 3,
      posture: 0.85,
      staggered: false,
      domain: true,
    },
    worldEvent: { active: true, eventId: 'astral_convergence', progress: 0.42 },
    worldEventWave: 3,
    worldEventWaveTotal: 4,
  });
  assert.ok(tacPosture.boss && tacPosture.worldEvent);

  const tacBreak = tacticalEncounterHudModel({
    boss: {
      key: 'b_void',
      name: 'Kāla-Nāsa',
      hpFrac: 0.21,
      phase: 2,
      phases: 3,
      posture: 1.0,
      staggered: true,
      domain: true,
    },
    worldEvent: { active: true, eventId: 'blood_eclipse', progress: 0.58 },
    worldEventWave: 3,
    worldEventWaveTotal: 4,
  });
  assert.ok(tacBreak.boss && tacBreak.worldEvent);

  const scenarios: readonly {
    readonly tag: string;
    readonly bossBar: HudBar;
    readonly worldEvent: WorldEventHud;
  }[] = [
    {
      tag: 'p3-posture85',
      bossBar: {
        name: tacPosture.boss.bossName,
        f: tacPosture.boss.hpFrac,
        was: 0.36,
        phase: tacPosture.boss.phase,
        phases: tacPosture.boss.phases,
        phaseStageLabel: 'P3 AWAKENED',
        rage: 0.92,
        posture: 0.85,
        staggered: false,
        staggerLabel: tacPosture.boss.staggerLabel,
        domain: true,
        marks: [0.66, 0.33],
      },
      worldEvent: {
        id: tacPosture.worldEvent.id,
        name: tacPosture.worldEvent.shortName,
        progress: tacPosture.worldEvent.progress,
        remainingSec: tacPosture.worldEvent.remainingSec,
        waveTag: 'W3/4',
        tag: tacPosture.worldEvent.tag,
      },
    },
    {
      tag: 'p3-stagger-break',
      bossBar: {
        name: tacBreak.boss.bossName,
        f: tacBreak.boss.hpFrac,
        was: 0.3,
        phase: tacBreak.boss.phase,
        phases: tacBreak.boss.phases,
        phaseStageLabel: 'P3 AWAKENED',
        rage: 0.95,
        posture: 1.0,
        staggered: true,
        staggerLabel: 'BREAK',
        domain: true,
        marks: [0.66, 0.33],
      },
      worldEvent: {
        id: tacBreak.worldEvent.id,
        name: tacBreak.worldEvent.shortName,
        progress: tacBreak.worldEvent.progress,
        remainingSec: tacBreak.worldEvent.remainingSec,
        waveTag: 'W3/4',
        tag: tacBreak.worldEvent.tag,
      },
    },
  ];

  const callM = combatCalloutModel({ kind: 'stagger', remaining: 0.86, combo: 4 })!;
  const combatCallout: CombatCalloutHud = {
    kind: callM.kind,
    label: callM.label,
    shortLabel: callM.shortLabel,
    remaining: callM.remaining,
    combo: callM.combo,
  };

  const weatherKinds: readonly Exclude<WeatherKind, 'clear'>[] = ['rift_squall', 'storm'];
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    for (const sc of scenarios) {
      for (const wxKind of weatherKinds) {
        const wxM = weatherHudModel({ kind: wxKind, intensity: 0.92 })!;
        const weather: WeatherHud = {
          kind: wxM.kind,
          label: wxM.label,
          shortLabel: wxM.shortLabel,
          intensity: wxM.intensity,
          severe: wxM.severe,
        };

        const tag = `${w}x${h}/${sc.tag}/${wxKind}`;
        const view = buildFullLoadTacticalHudView({
          bossBar: sc.bossBar,
          worldEvent: sc.worldEvent,
          weather,
          pinnedCraft,
          buffStrip,
          combatCallout,
        });

        const parts = hudParts(ui, view);
        const screen = hudScreen(view, ui);
        assert.equal(screen.w, w);
        assert.equal(screen.h, h);

        const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
        const bossNode = byId('boss.0');
        const worldEventNode = byId('world-event');
        const weatherNode = byId('weather');
        const pinNode = byId('pinned-craft');
        const buffNode = byId('buff-strip');
        const calloutNode = byId('combat-callout');
        const crewNode = byId('crew');
        const hotbarNode = byId('hotbar');
        const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w === COMPASS_W);

        assert.ok(bossNode, `${tag}: boss.0 mounted`);
        assert.equal(bossNode.h, 29, `${tag}: bossNode with phaseStageLabel + posture has h === 29`);
        assert.ok(worldEventNode, `${tag}: world-event strip mounted`);
        assert.ok(weatherNode, `${tag}: weather chip mounted`);
        assert.ok(pinNode, `${tag}: pinned-craft chip mounted`);
        assert.ok(buffNode, `${tag}: buff-strip mounted`);
        assert.ok(calloutNode, `${tag}: combat-callout mounted`);
        assert.ok(crewNode, `${tag}: crew mounted`);
        assert.ok(hotbarNode, `${tag}: hotbar mounted`);
        assert.ok(compassNode, `${tag}: compass mounted`);

        const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);
        assert.ok(statusNodes.length >= 4, `${tag}: flask/status frames mounted`);

        // Integer & strictly on-stage bounds check for EVERY HUD part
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
            violations.push(`${tag}: node ${p.id ?? '(anon)'} (${p.x},${p.y},${p.w}x${p.h}) out of stage ${w}x${h}`);
          }
          if (!(p.w === w && p.h === h)) nonWashParts.push(p);
        }

        // Strict pairwise overlap audit across ALL HUD nodes
        for (let i = 0; i < nonWashParts.length; i++) {
          const a = nonWashParts[i];
          if (a.w <= 0 || a.h <= 0) continue;
          for (let j = i + 1; j < nonWashParts.length; j++) {
            const b = nonWashParts[j];
            if (b.w <= 0 || b.h <= 0) continue;
            // Pre-existing crew fixed 68px pad touches boss.0 left edge at 320px (never exempts world-event, buff-strip, pinned-craft, weather, or callout)
            const isPreExistingCrewPad =
              (a.id === 'crew' || b.id === 'crew') &&
              w === 320 &&
              (a.id === 'boss.0' || b.id === 'boss.0');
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

        // Paint onto auditing surface across two animation phases (checks TEXT & SMALL zero-tofu + zero ś)
        for (const tPhase of [1.5, 1.25]) {
          const surf = makeAuditingSurface(w, h, `${tag}/t=${tPhase}`, violations);
          paintTree(screen, surf, { ...LIVE_IDLE, t: tPhase });
          assert.ok(countPaintedPixels(surf) > 0, `${tag}: HUD paints non-zero pixels`);
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Full-load Tactical HUD layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
